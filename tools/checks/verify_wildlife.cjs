// Each script mutates city, player, and module-local state. Start each in a
// fresh game. A child process also bounds the live mesh heap during long runs.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const cases = fs.readdirSync(__dirname)
  .filter(file => /^check_\w+\.js$/.test(file))
  .sort().map(file => 'tools/checks/' + file);
if (!cases.length) throw new Error('No gameplay checks found in ' + __dirname);

function runCase(file) {
  const {open} = require('./replay.cjs');
  const {run} = open(root);
  run('buildGround();buildAttic();G.npcs=[];G.owners=[];PURSUIT.reset();','setup');
  if (/\/check_(cars|recovery)\.js$/.test(file)) {
    run(fs.readFileSync(path.join(__dirname,'vehicle_scene.js'),'utf8'),'vehicle_scene.js');
  }
  const result=run(fs.readFileSync(path.join(root,file),'utf8'),file);
  // Pass actual model dimensions to the native joint/impact check when requested.
  if(file==='tools/checks/check_stunts.js'&&process.env.TIDE_STUNT_FIXTURE)
    fs.writeFileSync(process.env.TIDE_STUNT_FIXTURE,result);
}

const args = process.argv.slice(2);
if (args[0] === '--case' && args.length === 2 && cases.includes(args[1])) {
  runCase(args[1]);
} else {
  require('../build/scripts.cjs').check();
  const requested = new Set(args.length ? args : cases);
  for (const file of requested) {
    if (!cases.includes(file)) throw new Error('Unknown game check: ' + file);
  }
  let passed = 0;
  for (const file of requested) {
    const result = spawnSync(process.execPath,[__filename,'--case',file],{stdio:'inherit'});
    if (result.error) throw result.error;
    if (result.status === 0) {
      console.log('PASS',file);
      passed++;
    } else {
      console.error('FAIL',file,result.signal || result.status);
      process.exitCode = 1;
    }
  }
  console.log(passed+'/'+requested.size+' checks passed');
}
