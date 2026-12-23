// Run the same classic scripts as TideRuntime with an isolated, in-memory game.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const ctx=vm.createContext({assert:require('node:assert/strict'),__bridge:()=>0,__ink:()=>0});
const run=(source,filename)=>vm.runInContext(source,ctx,{filename});
for(const file of read('runtime/scripts.lst').trim().split(/\s+/))run(read(file),file);
run('buildGround();buildAttic();G.npcs=[];G.owners=[];PURSUIT.reset();','setup');
for(const file of ['tools/check_cats.js','tools/check_airport.js','tools/check_humans.js','tools/check_balance.js','tools/check_slips.js','tools/check_patrol.js','tools/check_pursuit_regions.js','tools/check_poop.js',
                   'tools/check_comedy.js','tools/check_antics.js','tools/check_satire.js','tools/check_channel.js','tools/check_pranks.js',
                   'tools/check_attitude.js','tools/check_viaduct.js','tools/check_roofs.js','tools/check_destruction.js','tools/check_balance_destruction.js','tools/check_enhanced_destruction.js','tools/check_districts.js','tools/check_tank.js','tools/check_cars.js','tools/check_phases123.js']){
  if(process.argv[2] && !process.argv.slice(2).includes(file))continue;
  try{
    run(read(file),file);
    console.log('PASS',file);
  }catch(e){
    console.error(e);
    process.exitCode=1;
  }
}
