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

  // Two trains traverse the same location, once with a recoverable skid and once
  // with a broken rail. Only an axle crossing can start a skid, even off camera.
  line.at=(s,v)=>({x:s,y:s*.05,z:v,dx:1,dz:0});
  const {lane,location}=railRightOfWay(null,[],()=>clock.elapsed);
  for(const severe of [false,true]){
    const score={slips:0,recovered:0},stains=[],slides=[];
    let now=0;
    const skids=railSkids({clock:()=>now,stains,slides,score,hold:service.hold,lanes:[-1,1],lane,location,
      causeOf:p=>p,onSlip(){},onRecover(){},onDerail:a=>service.suspend(a.train.line,now)});
    const t={line,leg:next.leg,dir:1,prevS:47,s:47.5,cars:[0,1,2].map(i=>RailTrain.car('car'+i,{}))};
    const d=58,offset=RailSection.pathOffset(t,d),dt=1/30;
    for(let i=0;i<skids.limit;i++)skids.drop({track:line,offset},{},d);
    assert.equal(service.hold(line),false);
    RailTrain.place(t);
    skids.slideTrains([t],dt);
    assert.equal(score.slips,0,'nose over stain, front wheel still short');
    const random=Math.random;
    Math.random=()=>severe?.1:.9;
    t.prevS=t.s;t.s+=1;
    RailTrain.place(t);
    skids.slideTrains([t],dt);
    Math.random=random;
    assert.equal(score.slips,1);
    assert.equal(stains.length,0);
    assert.equal(service.hold(line),false);
    for(let i=0;i<30;i++){
      now+=dt;
      t.prevS=t.s;t.s+=.4;
      RailTrain.place(t);
      skids.slideTrains([t],dt);
      if(i===10){
        const car=t.cars[0],p=RailTrain.world(car,2,.6,0);
        assert.ok(car.position.z>offset&&p.y>car.position.y+.65,'sway and grade before any draw');
      }
    }
    assert.equal(score.recovered,severe?0:1);
    assert.equal(service.hold(line),severe);
  }
  // A slab spanning a crater lands on the rim. An equally high, narrower
  // fragment reaches the bottom. Both land exactly once.
  let impacts=0;
  const advance=fallingPanels({gravity:12,sea:()=>false,ground:x=>Math.abs(x)<1?-.9:0,
    duration:()=>3,land(){impacts++;}});
  for(const w of [4,.7]){
    const slab={x:0,y:3,z:0,w,h:.4,d:1,age:0,delay:0,vx:0,vy:0,vz:0,
      yaw:0,roll:0,pitch:0,spin:0,pitchSpin:0};
    for(let i=0;i<60;i++)advance(slab,1/30);
    assert.ok(Math.abs(slab.y-(w>2?.2:-.7))<1e-6);
  }
  assert.equal(impacts,2);

  // The same collapsing tower must hit the same sites exactly once when simulated
  // across frames or settled off camera. Only people on the struck level are thrown.
  const tower={w:12,d:18,height:48,floors:Array(15)};
  function corridor(dt){
    const block=CollapseMotion.begin(tower,{x:32,z:20},{nx:-1,nz:0});
    const hits=[];
    const record=(_,at)=>hits.push(at);
    if(dt)for(let pose;(pose=CollapseMotion.advance(block,dt));)
      CollapseMotion.corridor(block,pose.progress,record);
    CollapseMotion.corridor(block,1,record);
    return hits;
  }
  const path=corridor(1/30);
  assert.deepEqual(path,corridor(0));
  assert.ok(path.length>=4&&path.every((p,i)=>Math.abs(p.z-20)<1e-9&&p.x<(i?path[i-1].x:26)));
  const spot=path[0];
  const walker={x:(spot.x+1)*TILE,y:spot.z*TILE,deckY:0};
  const passenger={...walker,vehicleSeat:{}},above={...walker,deckY:7};
  G.npcs=[walker,passenger,above];
  G.cats=G.owners=[];
  const sameLevel=(n,p,r)=>sameSurface(p,'street',n.deckY,r);
  CollapseMotion.shock(spot,3,0,7,sameLevel);
  const first=walker.launched;
  first.z=1.2;
  const speed=first.vx;
  CollapseMotion.shock(spot,3,0,7,sameLevel);
  assert.ok(walker.launched.vx>speed&&walker.launched.z===1.2);
  assert.ok(!passenger.launched&&!above.launched);
}
vm.runInContext('('+simulate.toString()+')()',context,{filename:'simulation'});
console.log('PASS standalone simulation, frame clocks, suspended rail service, evacuation and restart');
