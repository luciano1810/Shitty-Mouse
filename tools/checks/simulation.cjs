// Load the actual simulation scripts in release order, without the host, THREE or a scene.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {gunzipSync}=require('node:zlib');
const root=path.resolve(__dirname,'../..');
const manifest=require('../build/manifest.json');
const frames=JSON.parse(gunzipSync(fs.readFileSync(path.join(root,'tests/fixtures/p0/trace.json.gz'))));
const context=vm.createContext({assert,frames});
for(const {path:file} of manifest.scripts){
  if(!/^src\/(core|sim)\//.test(file)||file===manifest.bootstrap)continue;
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
}

function simulate(){
  Math.random=rng3(73591);
  const weather=createWeather(G,rat,{TILE,COLS:99,ROWS:94,outdoorAt:()=>false});
  const burrow=burrowMotion({entrances:()=>[]});
  const clock=createCityClock({start:13.75,cycle:24});
  const service=RailService.interruptions();
  const line={id:'A',stations:[{s:0,orient:1},{s:125,orient:1}]},platform=s=>s;
  const scheduled=RailService.schedule(line,platform);
  function start(){
    resetSimulation(burrow,weather);
    placeHouseholds();
    resetPlayer();
    rat.hero='hamster';
    buildSources();
    Equipment.reset();
    clock.reset();
    service.newRun();
    return {...scheduled,line,phase:2,clock:0};
  }
  const train=start();
  let chargingAt;
  const systems={fatal:()=>false,weather:weather.update,events(){},record(){},gut:chargeGut};
  const step=dt=>{
    const startTime=clock.elapsed;
    clock.advance(dt);
    const scaled=advanceSimulation(dt,systems);
    RailTrain.advance(train,dt,clock.elapsed,service.fault(line),true,platform,startTime);
    ItemStore.tickItems(scaled);
    ageTrails(scaled);
  };
  // Match the title's grace period. Replay the press, hold and release before
  // each simulation step so spending and cooldown must match the real input.
  rat.inv=frames[0].state.player[9];
  for(const f of frames){
    if(f.i===4)rat.charging=true;
    if(f.i===6){
      const {force}=poopChargeInfo();
      rat.charging=false;rat.charge=0;
      createDrop(force,false,false,false,null,rat);
    }
    if(f.i===13){
      G.hitStop=.075;
      rat.charging=true;
      chargingAt=clock.elapsed;
    }
    if(f.mode==='play')step(Math.min(.033,f.dt));
    assert.equal(G.t,f.time,'simulation time at frame '+f.i);
    assert.equal(G.hitStop,f.state.hitStop,'hit stop at frame '+f.i);
    assert.equal(rat.inv,f.state.player[9],'invulnerability at frame '+f.i);
    assert.equal(rat.gut,f.state.player[5],'digestion at frame '+f.i);
    assert.equal(rat.stamina,f.state.player[6],'stamina at frame '+f.i);
    assert.equal(rat.cd,f.state.player[7],'drop cooldown at frame '+f.i);
  }
  assert.ok(Math.abs(rat.charge-(clock.elapsed-chargingAt))<1e-9);
  assert.ok(clock.elapsed>G.livedTime);
  // A fault closes boarding immediately. The evacuation door can open at the
  // stopped train without reopening the route, until the next round.
  assert.ok(train.open);
  const stopAt=train.clock;
  service.suspend(line,clock.elapsed);
  for(let i=0;i<120;i++)step(1/60);
  assert.equal(train.clock,stopAt);
  assert.equal(train.door,1);
  assert.equal(train.open,false);
  assert.equal(RailService.arrival(train.leg,[train],service.hold).blocked,true);
  G.items[0].broken=true;
  const next=start();
  RailTrain.advance(next,0,0,service.fault(line),true,platform,0);
  assert.ok(next.open&&!G.items[0].broken&&G.t===0);
}
vm.runInContext('('+simulate.toString()+')()',context,{filename:'simulation'});
console.log('PASS standalone simulation, frame clocks, suspended rail service, evacuation and restart');
