// node tools/checks/verify_wildlife.cjs tools/checks/check_antics.js
(()=>{
  'use strict';
  const dt=1/60;
  const time=t=>{G.t+=t;G.livedTime+=t;};
  const finite=model=>{
    model.group.updateMatrixWorld(true);
    model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name||o.type));
  };
  const shown=(model,name)=>!!model.group.getObjectByName(name)?.visible;
  const x=HX(6.5)*TILE,y=HY(4.5)*TILE;
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:10,livedTime:10,floor:0,inBuilding:null,inHole:false,
    news:[],killfeed:[],fires:[],foods:[],cars:[],npcs:[],cats:[],owners:[],poops:[],items:[],quest:null});
  Object.assign(rat,{x,y,hero:'rat',deck:null,hidden:0,inv:2,dashT:0});
  PURSUIT.reset();Casebook.reset();
  const cat=()=>makeCat('orange',x/TILE,y/TILE,0);
  const p={x:x+22,y,floor:0,fromRat:true,type:'normal',fresh:1,grip:2,runny:0,r:14};
  Evidence.begin('drop','试验',p);
  const c=cat(),b=cat(),third=cat();
  const cm=RIGCAT.create(c);
  b.x+=10;third.x+=18;G.cats=[c,b,third];
  Object.assign(c,{slideT:.46,slideVX:250,slideVY:0});
  Evidence.attach(c,p);
  Antics.bowling(c,c.x-6,c.y);
  assert.ok(b.slideT>.2&&c.rival===b&&b.rival===c);
  assert.equal(Evidence.of(b),Evidence.of(p));
  Antics.bowling(b,b.x-6,b.y);
  assert.ok(third.slideT>.2,'猫咪保龄球应能连续撞飞第三只猫');
  third._catBowlCount=4;
  const fourth=cat();fourth.x=third.x+10;G.cats.push(fourth);
  Antics.bowling(third,third.x-6,third.y);
  assert.equal(fourth.slideT,0,'达到保龄球上限后停止继续传递');
  time(.81);Antics.catStep(c,dt);Antics.catStep(b,dt);
  assert.ok(c.hissed&&b.hissed);
  time(1);Antics.catStep(c,dt);
  assert.equal(c.rival,null);
  Antics.hit(c,false);cm.update(c,dt);
  assert.ok(shown(cm,'cat:fish'));
  c.glassAt=G.t-.46;cm.update(c,dt);
  assert.ok(cm.joints.headPivot.scale.z<.46);
  finite(cm);
  time(1.55);
  G.items=[{id:'box',x,y,floor:0}];
  Antics.bowling(c,c.x-6,c.y);cm.update(c,dt);
  assert.ok(shown(cm,'cat:carton')&&!cm.joints.legMesh.visible&&!cm.joints.headPivot.visible);
  assert.ok(c.boxStill>G.t&&c.boxUntil>c.boxStill);
  time(2.3);c.x=HX(12.5)*TILE;Antics.catStep(c,dt);
  assert.ok(!c.boxCounted,'门槛不能算第二个房间');
  c.x=HX(14.5)*TILE;Antics.catStep(c,dt);
  assert.ok(c.boxCounted);
  const boxedCat=cat(),boxEnd=c.boxUntil;
  Object.assign(boxedCat,{boxUntil:boxEnd,hunt:true,state:'chase',strikeAt:G.t-.05,misses:2});
  rat.dashT=.2;Antics.catStep(boxedCat,dt);rat.dashT=0;
  cm.update(boxedCat,dt);finite(cm);
  assert.ok(shown(cm,'cat:carton')&&shown(cm,'cat:wrong-catch')&&cm.joints.headPivot.visible);
  assert.ok(!cm.joints.legMesh.visible&&cm.joints.headPivot.position.z>.31);
  time(1.5);cm.update(boxedCat,dt);
  assert.ok(shown(cm,'cat:carton')&&!shown(cm,'cat:wrong-catch')&&!cm.joints.headPivot.visible);
  cm.playOnce('bite',1.2);cm.update(boxedCat,dt);
  assert.ok(shown(cm,'cat:carton')&&cm.joints.headPivot.visible&&!cm.joints.legMesh.visible);
  assert.equal(boxedCat.boxUntil,boxEnd);
  for(let i=0;i<75;i++)cm.update(boxedCat,dt);
  time(14);Object.assign(c,{x,y,stun:0,slideT:0,hunt:true,state:'chase'});
  for(let i=0;i<60;i++)cm.update(c,dt);
  rat.dashT=.2;
  for(const prop of ['slipper','sock','wrong-catch']){
    time(2);c.strikeAt=G.t-.05;Antics.catStep(c,dt);
    cm.update(c,dt);finite(cm);
    assert.ok(shown(cm,'cat:'+prop),'猫扑空应叼住 '+prop);
  }
  rat.dashT=0;assert.equal(c.huffs,3);
  assert.ok(shown(cm,'cat:ruffled'));
  assert.ok(shown(cm,'cat:wrong-catch')&&!shown(cm,'cat:carton')&&!shown(cm,'cat:fish'));
  time(1.7);c.cleanPaw=true;c.state='patrol';
  Antics.catStep(c,dt);time(.69);cm.update(c,dt);
  assert.ok(shown(cm,'cat:tongue')&&!shown(cm,'cat:wrong-catch'));
  G.poops=[p];c.state='search';Antics.catStep(c,dt);
  assert.equal(c.sniffedPile,p);
  assert.equal(p.grip,2,'嗅闻不扣滑度');
  c.state='chase';c.vx=148;c.ang=0;
  Antics.turn(c,0,170);assert.equal(c.driftAt,G.t);
  cm.dispose();

  const n=spawnNPC('commuter',x/TILE,y/TILE);
  Object.assign(n,{x,y,ang:0,state:'walk',carries:true,dropped:false});
  Object.assign(n.look,{phone:true,top:'suit',takeaway:false,prop:'none'});
  G.npcs=[n];Antics.humanSlip(n,p);n.state='slip';
  const human=RIGHUMAN.create(n.look);
  for(let i=0;i<50;i++){time(dt);human.update(n,dt);}
  assert.ok(shown(human,'witness:phone')&&shown(human,'witness:shoe'));
  assert.ok(human.info().poseX< -1.15);
  finite(human);
  n.state='walk';Antics.hop(n);human.update(n,dt);
  assert.ok(n.hopUntil>G.t&&n.cleanSpot);
  human.dispose();
  const drinker=spawnNPC('commuter',x/TILE,y/TILE);
  Object.assign(drinker.look,{phone:false,prop:'none',takeaway:true});
  Object.assign(drinker,{x,y,carries:true,dropped:false});
  const cupModel=RIGHUMAN.create(drinker.look);
  Antics.humanSlip(drinker,p);drinker.state='slip';
  for(let i=0;i<50;i++){time(dt);cupModel.update(drinker,dt);}
  const cup=cupModel.group.getObjectByName('office:coffee');
  const up=new THREE.Vector3(0,1,0).applyQuaternion(cup.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(cup.visible&&up.y>.99,'倒地时杯口仍然朝上');
  cupModel.dispose();
  Antics.meal(n);Antics.meal(n);
  assert.equal(G.foods.length,1);
  assert.ok(G.foods[0].sandwich&&G.foods[0].type==='cheese');
  const bread=sandwichModel(G.foods[0]);bread.update();finite(bread);bread.dispose();
  Antics.mopped(n,p);Antics.dropped(p);assert.equal(n.annoyedAt,G.t);

  const u={role:'agent',floor:0,x,y,ang:0,slipT:0,state:'chase',vx:0,vy:0,path:[]};
  G.pursuit.units=[u];
  const agent=PURSUIT_ART.create(u);
  const inspect=()=>{assert.ok(Antics.inspect(u,dt));agent.update(u,dt);finite(agent);};
  inspect();assert.ok(shown(agent,'claims:tape')&&n.complain?.agent===u);
  time(1.63);inspect();
  assert.ok(shown(agent,'claims:tweezers')&&shown(agent,'claims:glove-R')&&shown(agent,'claims:sample'));
  assert.ok(!shown(agent,'claims:tape')&&p.grip===2);
  Antics.incident('broken','building',50000,{x:x/TILE,z:y/TILE});
  inspect();assert.equal(u.inquest.type,'protect');
  assert.equal(n.hushAt,G.t);
  time(.61);inspect();assert.ok(shown(agent,'claims:rubble'));
  time(.6);inspect();assert.ok(shown(agent,'claims:form')&&shown(agent,'claims:pen'));
  Antics.humanSlip(u,p);u.state='slip';u.slipT=1.5;
  time(.71);agent.update(u,dt);Antics.update(dt);
  assert.ok(shown(agent,'witness:phone')&&u.flop.shot&&!shown(agent,'claims:form'));
  const expectedAnticsLoss=200+Satire.priceOf('cat')[0]+Satire.priceOf('suit')[0];
  assert.equal(G.pursuit.loss,expectedAnticsLoss,'连环撞猫与吐槽报价应正常记账，其余纯演出不乱加账');
  agent.dispose();

  // 用真实乘客调度器及两节独立的车厢，省去城市和渲染器的初始化。
  const cars=[new THREE.Group(),new THREE.Group()];
  cars.forEach(car=>car.fittings={});
  const leg={st:{orient:1},side:1},t={line:{id:'fixture'},leg,legs:[leg],cars,cycle:0,eta:18,dir:1,speed:10};
  const pass=BAYCOMMUTERS.create({stops:[],trains:[t],sideOf:()=>1,dwell:10});
  const trip=frames=>{for(let i=0;i<frames;i++){time(dt);pass.update(dt);}};
  trip(1);const [a,d,e,other]=pass.people;
  cars[0].spill={p,side:-1,at:G.t,until:G.t+16};
  trip(26);assert.ok(a.sit<.99&&d.sit>.999,'乘客依次离座');
  trip(300);
  assert.ok([a,d,e].every(q=>q.localX< -1.5&&Math.abs(q.localZ)<.2&&!q.sit));
  assert.ok(other.sit>.999,'污物不会隔着车厢赶人');
  t.slide={};trip(12);
  assert.ok(a.actor.brakeLean>.8&&pass.people.every(q=>q.actor.brakeLean===a.actor.brakeLean));
  t.slide=null;t.eta=6;trip(220);
  assert.ok(d.sit>.999,'下一站下车的乘客需提前归位');
  assert.equal(a.actor.brakeLean,0);
  pass.reset();trip(1);
  assert.ok(!cars[0].spill&&a.sit>.999&&d.sit>.999&&!a.actor.brakeLean);

  // 同一只街猫沿连续脚印走到站台。末端车门已闭，留在站台而非瞬移入车。
  const oldZone=BAYRAIL.catZone,oldTake=CITYCATS.take;
  const follower=cat();follower.state='chase';follower.hunt=true;
  let zone={mode:'lobby',key:'test:lobby',y:.13};
  try{
    CITYCATS.take=()=>[follower];BAYRAIL.catZone=()=>zone;
    METRO_CATS.update(.04);
    zone={mode:'platform',key:'test:platform',y:.13};
    METRO_CATS.update(.04);
    const car=cars[0];
    zone={mode:'train',key:'test:train',y:.13,train:{stop:{},open:false},car};
    rat.x+=.42*TILE;METRO_CATS.update(.04);
    assert.ok(follower.waiting&&!follower.railCar&&rat.windowCat?.until>G.t);
  }finally{
    CITYCATS.take=oldTake;BAYRAIL.catZone=oldZone;
    PURSUIT.reset();METRO_CATS.clear();Casebook.reset();
  }
})();
