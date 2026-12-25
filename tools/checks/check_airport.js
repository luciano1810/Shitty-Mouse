(()=>{
  'use strict';
  const dt=.03;
  G.npcs=[];G.cats=[];G.owners=[];G.running=true;G.over=false;G.t=10;
  PURSUIT.reset();
  Casebook.reset();
  Object.assign(rat,{deck:null,hidden:0,inv:0,dashT:0});
  // Use a real runway-side duty post, with no room or station model required.
  const [x,z]=TIDE_SITE.axis(12,17);
  const group={i:Math.floor(x/18),j:Math.floor(z/18),npcs:[]};
  TIDE_STAFF.outside(group,18);
  const [n]=group.npcs;
  assert.ok(n?.airportStaff);
  rat.x=n.x+2.5*TILE;rat.y=n.y;
  CITYCATS.update();
  npcIndexPeople();
  TIDE_STAFF.assign();
  assert.ok(n.intercept);
  TIDE_STAFF.move(n,dt,false);
  assert.equal(n.x,n.duty.x,'先提醒，再起跑');
  G3.started=true;
  for(let i=0;i<100 && !Capture.state();i++)TIDE_STAFF.move(n,dt,false);
  assert.equal(Capture.state()?.by,'airportStaff','地勤应能在一级发起抓捕');
  Capture.releaseCaptor(n);
  G.fires.push({x:n.x+78,y:n.y,base:NpcSafety.heightAt(n),scope:'street',life:2,r:18});
  TIDE_STAFF.move(n,dt,false);
  assert.ok(n.intercept&&n.avoidingHazard,'地勤正在拦截时也应先响应同层火场');
  G.fires.pop();
  rat.hidden=1;
  TIDE_STAFF.assign();
  assert.ok(!n.intercept,'躲藏时停止追击');
  rat.hidden=0;

  // Use the real shared batches to check that only the affected flight vanishes.
  const scene=new THREE.Scene();
  TIDE_TERMINAL.build(scene,CITY3D);
  CITYPARTS.commit();
  // Match city3d's scene startup before any parked aircraft can break.
  WRECK3.build(scene);
  TIDE_WRECKAGE.prepare(scene);
  const g=TIDE_T1.gates[0],[a,b]=TIDE_SITE.world(g.axis,69);
  const [{matrix,owner},{owner:other}]=TIDE_JET.parked;
  const hasBody=o=>o.fragments.some(f=>f.attr.array.subarray(f.first,f.end).some(x=>x!==0));
  const support=gate=>{
    const [x,z]=TIDE_SITE.world(gate.x,50.45);
    return CITYPARTS.query(x,.25,z,.085,1).find(o=>o.type==='jetbridge');
  };
  const [bridge,otherBridge]=TIDE_T1.gates.map(support);
  assert.ok(bridge && otherBridge && bridge!==otherBridge && hasBody(bridge) && hasBody(otherBridge));
  const terminal=CITY3D.getBuilding(TIDE_SITE.terminal.id);
  const template=FloorPlans.generate(terminal,1);
  assert.ok(hasBody(owner) && hasBody(other));
  const at=(o,d,lateral=-4.745)=>{
    const [u,v]=TIDE_SITE.world(g.axis+lateral,67.035-d);
    o.x=u*TILE;o.y=v*TILE;
  };
  const tick=()=>{TIDE_JET_HAZARD.update(dt);return TIDE_JET_HAZARD.warning();};
  at(rat,7);
  const distant=tick();
  assert.ok(!distant.pulling && Math.abs(distant.distance-7)<.001);
  at(rat,7,4.745);
  assert.ok(Math.abs(tick().distance-7)<.001);
  for(const [d,offset] of [[-2,-4.745],[1,0],[10,-4.745]]){
    at(rat,d,offset);
    assert.equal(tick(),null,'机尾、机腹或远处不应触发');
  }
  at(rat,2);
  owner.broken=true;
  assert.equal(tick(),null);
  owner.broken=false;G.inBuilding={id:TIDE_SITE.terminal.id};
  assert.equal(tick(),null,'客舱和廊桥不受地面吸力影响');
  G.inBuilding=null;
  const close=tick();
  assert.ok(close.pulling && close.danger>distant.danger && tick().distance<close.distance);

  // The same approach at taxi speed gets earlier warning, but no extra pull.
  const groundJets=TIDE_AIRFIELD.groundJets;
  owner.broken=true;
  TIDE_AIRFIELD.groundJets=visit=>visit(matrix,12);
  at(rat,12);
  const moving=tick();
  assert.ok(moving.moving && !moving.pulling);
  TIDE_AIRFIELD.groundJets=groundJets;owner.broken=false;
  at(rat,7);at(n,.6);
  const effects=[],emit=TideDynamics.emit;
  TideDynamics.emit=(...args)=>{effects.push(args);emit(...args);};
  const impulses=()=>effects.filter(([kind])=>kind==='blast');
  tick();
  at(rat,.55,4.745);tick();
  assert.ok(rat.jetLift>0,'另一侧进气口应开始吸入主角');
  for(let i=0;i<15;i++)tick();
  assert.ok(n.dead && n.deathKind==='engine' && !n.onFire && !n.launched);
  assert.ok(Number.isFinite(n.x+n.y),'吸入后工作人员坐标应有效');
  assert.equal(impulses().length,1,'多段火球只应产生一次物理冲击');
  assert.ok(impulses()[0][1].shockRadius>=22 && impulses()[0][3]>6);
  assert.ok(!G.over && !rat.jetLift && !tick(),'飞机消失后应立即解除两侧引擎吸力');
  assert.ok(owner.broken && !hasBody(owner) && !TIDE_STRUCTURE.available('01'));
  assert.ok(hasBody(other) && TIDE_STRUCTURE.available('02'));
  assert.deepEqual(TIDE_STRUCTURE.emptyStands(),[g.axis]);
  assert.ok(bridge.broken && !hasBody(bridge) && !support(g),'廊桥和支撑碰撞应同时移除');
  assert.ok(!otherBridge.broken && hasBody(otherBridge));
  assert.deepEqual(TIDE_STRUCTURE.missingBridges(),[g.axis]);
  const plan=CITYDAMAGE.roomPlan(template);
  assert.ok(plan.grid[70][Math.floor(g.axis)]==='#' && template.grid[70][Math.floor(g.axis)]!== '#');
  assert.ok(!plan.objs.some(o=>o.service==='seat' && o.gate==='01'));
  assert.ok(plan.objs.some(o=>o.service==='seat' && o.gate==='02'));
  WRECK3.update(.29);
  const fire=scene.getObjectByName('wreck:fireballs'),pose=new THREE.Matrix4();
  let radius=0;
  for(let i=0;i<fire.count;i++){
    fire.getMatrixAt(i,pose);
    radius=Math.max(radius,Math.hypot(pose.elements[12]-a,pose.elements[14]-b));
  }
  assert.ok(fire.visible && radius>22,'爆炸范围应越过两侧翼尖');
  WRECK3.update(3.7);
  assert.ok(!fire.visible);
  const [bx,bz]=TIDE_SITE.world(g.x,51.25);
  const burning=(x,z)=>G.fires.some(f=>f.scope==='street' && f.base<.1 && f.life>0 &&
    Math.hypot(f.x/TILE-x,f.y/TILE-z)<1);
  const wetness=G.weather.wetness,startTime=G.t;
  G.weather.wetness=0;
  for(let i=0;i<8;i++){G.t+=.5;TideFire.tick(.5);}
  G.weather.wetness=wetness;G.t=startTime;
  assert.ok(burning(bx,bz) && burning(a+matrix.elements[8]*2,b+matrix.elements[10]*2),
    '瞬时爆炸结束后廊桥下方和机身原位应继续燃烧');
  assert.ok(TideFire.nearby().length>=8 && G.fires.every(f=>f.sceneryOnly && !f.fromRat));
  assert.ok(TideFire.douse(bx,0,bz,1)>0 && !burning(bx,bz),'廊桥下方的火应能被水扑灭');

  // Destroy one real taxiing flight and advance the timetable past the event.
  const field=TIDE_AIRFIELD.build(scene,CITY3D);
  TIDE_AIRFIELD.update(0,{x:a,z:b},false);
  const taxi=field.getObjectByName('白帆航空 / CW 321');
  let motion;
  TIDE_AIRFIELD.groundJets((frame,speed,jet)=>{motion??={frame,jet};},dt);
  const staff=spawnNPC('guard',0,0,{seed:82});
  staff.airportStaff=true;G.npcs.push(staff);
  const place=(o,d)=>{
    const v=new THREE.Vector3(-4.745,-1.349,-1.965-d).applyMatrix4(motion.frame);
    o.x=v.x*TILE;o.y=v.z*TILE;
  };
  place(rat,10);place(staff,.5);
  const eye={x:rat.x/TILE,z:rat.y/TILE};
  const fireCount=G.fireCount;
  for(let i=0;i<15;i++){tick();TIDE_AIRFIELD.update(dt,eye,false);}
  assert.ok(staff.dead && motion.jet.broken && !taxi.visible);
  // The atlas keeps a wreck marker (slot 4) for both destroyed aircraft.
  const markers=TIDE_AIRFIELD.mapAircraft(true);
  assert.equal(markers.filter(p=>!p[4]).length,1,'滑行机损毁后地图上应只剩一架正常飞机');
  assert.equal(markers.filter(p=>p[4]).length,2,'停场机与滑行机的残骸应各有一个标记');
  assert.equal(impulses().length,2,'两架飞机各引爆一次');
  assert.ok(G.fireCount>fireCount && !otherBridge.broken,'滑行机应起火但不能拆除其他廊桥');
  TIDE_AIRFIELD.groundJets((frame,speed,jet)=>assert.notStrictEqual(jet,motion.jet));
  G.fires.length=0;G.fireGlow=G.fireCount=0;
  CITYDAMAGE.reset();TIDE_AIRFIELD.reset();
  TIDE_AIRFIELD.update(0,eye,false);
  assert.ok(taxi.visible && hasBody(owner) && TIDE_STRUCTURE.available('01') && !fire.visible);
  assert.ok(support(g)===bridge && hasBody(bridge) && !TIDE_STRUCTURE.missingBridges());
  assert.equal(TIDE_AIRFIELD.mapAircraft(true).length,2);
  assert.ok(TIDE_AIRFIELD.mapAircraft(true).every(p=>!p[4]),'重置后地图上不应保留残骸标记');
  TideDynamics.emit=emit;
  at(rat,.5);tick();
  assert.ok(rat.jetLift>0 && Number.isFinite(rat.x+rat.y) && !G.over);
  for(let i=0;i<10;i++)tick();
  assert.equal(G.deathBy,'engine');
  TIDE_JET_HAZARD.reset();
  assert.ok(!rat.jetLift && !TIDE_JET_HAZARD.warning());
})();
