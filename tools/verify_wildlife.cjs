// Each script mutates city, player, and module-local state. Start each in a
// fresh game. A child process also bounds the live mesh heap during long runs.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const cases = [
  'tools/check_input.js',
  'tools/check_story_routes.js',
  'tools/check_cats.js',
  'tools/check_airport.js',
  'tools/check_humans.js',
  'tools/check_balance.js',
  'tools/check_slips.js',
  'tools/check_rail_falls.js',
  'tools/check_patrol.js',
  'tools/check_pursuit_regions.js',
  'tools/check_poop.js',
  'tools/check_comedy.js',
  'tools/check_antics.js',
  'tools/check_satire.js',
  'tools/check_channel.js',
  'tools/check_pranks.js',
  'tools/check_attitude.js',
  'tools/check_viaduct.js',
  'tools/check_roofs.js',
  'tools/check_destruction.js',
  'tools/check_balance_destruction.js',
  'tools/check_sections.js',
  'tools/check_rooms.js',
  'tools/check_ruins.js',
  'tools/check_enhanced_destruction.js',
  'tools/check_districts.js',
  'tools/check_tank.js',
  'tools/check_cars.js',
  'tools/check_delivery.js',
  'tools/check_phases123.js'
];

function runCase(file) {
  const {open} = require('./checks/replay.cjs');
  const {run} = open(root);
  run('buildGround();buildAttic();G.npcs=[];G.owners=[];PURSUIT.reset();','setup');
  run(fs.readFileSync(path.join(root,file),'utf8'),file);
}

const args = process.argv.slice(2);
if (args[0] === '--case' && args.length === 2 && cases.includes(args[1])) {
  runCase(args[1]);
} else {
  require('./build/scripts.cjs').check();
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
