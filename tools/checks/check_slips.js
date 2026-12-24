// node tools/checks/verify_wildlife.cjs tools/checks/check_slips.js
(()=>{
  'use strict';
  const dt=1/60;
  Object.assign(G,{running:true,over:false,t:10,floor:0,inBuilding:null,inHole:false,npcs:[],cars:[],
    npcSlips:0,foods:[],poops:[],quest:null});
  G3.started=true;
  PURSUIT.reset();
  const person=()=>spawnNPC('walker',46,25);
  const n=person(), x=n.x, y=n.y;
  const pile=()=>({x,y,type:'normal',r:POO.normal.slip*.95,floor:0,grip:2,fromRat:true});
  Object.assign(rat,{x:x-300,y,hidden:1,vx:0,vy:0,dashT:0});
  const tick=()=>{G.t+=dt;updateNPCs(dt);};
  function withRoll(value,fn){
    const rand=Math.random;
    try{Math.random=()=>value;return fn();}finally{Math.random=rand;}
  }

  // 门口摊位堵住所有退路。首次逃跑没有可用朝向，解围后仍应正常起步。
  const trapped=Object.assign(person(),{state:'flee',t:0,vx:0,vy:0,ang:0,fleeGoal:{x:x+80,y}});
  const blocked=isBlockedAt;
  try{
    isBlockedAt=()=>true;
    npcFlee(trapped,dt);
    assert.equal(trapped.escapeFree,0);
    assert.equal(Math.hypot(trapped.vx,trapped.vy),0);
    isBlockedAt=()=>false;
    npcFlee(trapped,dt);
    assert.ok(trapped.vx>0 && Number.isFinite(trapped.vy));
  }finally{isBlockedAt=blocked;}
  const invalid={x:NaN,y,floor:0};
  assert.equal(Stains.contact(pile(),invalid,9,false),false);
  assert.equal(lineOfSight(x,y,invalid.x,y),false);
  assert.equal(withRoll(0,()=>stepOnPoop(invalid,[pile()])),null);

  // 均匀覆盖 [0,1) 的 100 个取值，避免随机抽样造成误报。
  let slips=0;
  for(let i=0;i<100;i++){
    const actor={x,y,floor:0};
    if(withRoll(i/100,()=>stepOnPoop(actor,[pile()])))slips++;
  }
  assert.equal(slips,60);
  const dog={x,y,floor:0,role:'dog'};
  assert.ok(withRoll(.99,()=>stepOnPoop(dog,[pile()])),'人物的滑倒概率不影响警犬');

  // 第一次站稳后，即使再过 240 帧也不能重抽或扣滑度。离开再踩才重新判定。
  const p=pile();
  G.poops=[p];G.npcs=[n];
  withRoll(.60,()=>npcSlipCheck(n,dt));
  withRoll(0,()=>{for(let j=0;j<240;j++)npcSlipCheck(n,1/120);});
  assert.equal(n.state,'walk');
  assert.ok(n.carries && p.grip===2 && G.npcSlips===0 && !G.pursuit.ledger.npcSlips);
  n.x=x-TILE;
  npcSlipCheck(n,dt);

  // 从污迹外跑进来，低于 60% 的取值应触发摔倒。
  Object.assign(n,{state:'flee',fear:1.4,ang:0,vx:160,x:x-22});
  withRoll(.59999,tick);
  assert.equal(n.state,'slip');
  assert.ok(n.slipVx>0 && n.vx===0 && n.dropped && n.ratIncidentUntil>G.t);
  assert.equal(G.foods.length,1);
  assert.equal(p.grip,1);
  npcStartle(n,1);
  assert.equal(n.state,'slip','新惊吓不能打断摔倒');

  // 同一帧后一个人也能踩滑，滑度耗尽后再来的人可以通过。
  const next=person(), last=person();
  withRoll(.5,()=>npcSlipCheck(next,1/120));
  withRoll(.5,()=>npcSlipCheck(last,1/30));
  assert.equal(next.state,'slip');
  assert.equal(last.state,'walk');
  assert.equal(p.grip,0);
  assert.equal(G.pursuit.ledger.npcSlips.count,2);

  const model=RIGHUMAN.create(n.look);
  const onPath={...pile(),x:x+24};
  G.poops.push(onPath);
  for(let j=0;j<40;j++){tick();model.update(n,dt);}
  assert.ok(n.x>x && model.info().poseX < -1.15,'应向前滑出，身体向后倒地');
  for(let j=0;j<90;j++){tick();model.update(n,dt);}
  assert.ok(n.state!=='slip' && model.info().poseX>-.8,'滑行结束应起身');
  assert.equal(onPath.grip,2,'滑行途中不能再消耗另一摊污迹');
  assert.equal(G.npcSlips,2);
  assert.equal(G.pursuit.ledger.npcSlips.count,2);
  model.dispose();

  // 不隔车厢，不让坐着的人滑倒。站在原地不会反复摔。
  G.npcs=[];
  const car={}, rider=Object.assign(person(),{rail:true,railCar:car,carries:false});
  const stain={...pile(),railCar:{},deckY:9};
  const check=()=>withRoll(.5,()=>npcSlipCheck(rider,dt,[stain]));
  check();assert.equal(rider.state,'walk');
  stain.railCar=car;rider.seatMix=1;
  check();assert.equal(rider.state,'walk');
  rider.seatMix=0;
  check();assert.equal(rider.state,'slip');
  rider.state='walk';G.t+=6;
  check();assert.equal(stain.grip,1);
  rider.x+=2*TILE;check();rider.x=x;
  check();assert.equal(stain.grip,0);
  const wide={...pile(),r:100,runny:1};
  G.poops=[{...pile(),floor:1},{...pile(),deckY:3},{...pile(),debris:true},{...wide,x:x+50}];
  withRoll(.5,()=>npcSlipCheck(last,dt));
  assert.equal(last.state,'walk','不应隔层、踩碎片或远离污迹时滑倒');

  // 清扫者在大摊污迹外沿收步，能顺利完成清扫。
  const edge=x-humanSlipRadius(wide)-5;
  const cleaner=Object.assign(person(),{state:'mop',mopTarget:wide,x:edge,vx:60});
  G.npcs=[cleaner];G.poops=[wide];
  // 作业者在完好的一侧，只有目标位于坑内。返回安全地面后同一人可以继续清理。
  const base=CITYGAME.groundYAt(x,y);
  RoadCuts.insert(RoadCuts.crater(x/TILE,base,y/TILE,.56,.4));
  RoadCuts.settle(.52);
  withRoll(0,tick);
  assert.ok(!Stains.contact(wide,cleaner,6),'清扫者从鞋底判定范围外停步');
  assert.ok(!cleaner.mopTarget&&G.poops.includes(wide),'不能站在坑外隔空清扫坑里的目标');
  RoadDamage.reset();
  Object.assign(cleaner,{state:'mop',mopTarget:wide,x:edge,y,vx:60});
  withRoll(0,()=>{for(let j=0;j<95 && G.poops.length;j++)tick();});
  assert.equal(G.poops.length,0);
  assert.equal(wide.grip,2);
  const guard=Object.assign(person(),{duty:{x,y},airportStaff:true});
  G.poops=[pile()];G.npcs=[guard];
  withRoll(.5,()=>TIDE_STAFF.move(guard,dt,false));
  assert.equal(guard.state,'slip','值守中的地勤脚下也会打滑');

  // 住户和追兵先后踩中同一摊，睡着时不触发，醒来后各计一次。
  const resident=makeOwner(x,y,1);
  G.poops=[pile()];
  withRoll(.5,()=>ownerSlipCheck(resident));
  assert.equal(resident.state,'sleep');
  resident.state='patrol';
  withRoll(.5,()=>ownerSlipCheck(resident));
  assert.equal(resident.state,'slip');
  const pursuer={x,y,floor:0,role:'broom',slot:1,path:[],stuck:0,slipT:0,cooldown:1};
  const tier=PURSUIT.tiers[1];
  PursuitRegions.record(G.pursuit,tier.min,null,false,'poops');
  Object.assign(G.pursuit,{loss:tier.min,
    map:MAP[0],units:[pursuer],spawnIn:1});
  rat.hidden=0;
  withRoll(.5,()=>PURSUIT.update(dt,true));
  assert.equal(pursuer.state,'slip');
  assert.equal(G.poops[0].grip,0);
  assert.equal(G.pursuit.ledger.ownerSlips.count,2);

  // 站在没滑倒的旧污迹上，脚下再落一摊新的仍要独立判定，不能被旧污迹挡住。
  const stuck=person(), sx=stuck.x, sy=stuck.y;
  const oldPile={...pile(),x:sx,y:sy,trailGroup:901};
  const newPile={...pile(),x:sx,y:sy,trailGroup:902};
  G.npcs=[stuck];G.poops=[oldPile];
  withRoll(.8,()=>npcSlipCheck(stuck,dt));
  assert.equal(stuck.state,'walk');assert.equal(oldPile.grip,2);
  G.poops.push(newPile);
  withRoll(0,()=>npcSlipCheck(stuck,dt));
  assert.equal(stuck.state,'slip','脚下新落的污迹不能被旧污迹挡住');
  assert.equal(newPile.grip,1);assert.equal(oldPile.grip,2);

  // 污迹落在脚边：40% 没滑倒也要有反应。花枝鼠拉的会把人吓跑，卡皮巴拉和金丝熊
  // 拉的只让人捂鼻、跳开半步、低头瞪；坐着的人不滑倒但也有反应。
  G.npcs=[];G.poops=[];
  const hero=rat.hero;
  const target=person();target.x=x;target.y=y;target.state='walk';
  G.npcs=[target];
  const landed={...pile(),trailGroup:903};
  withRoll(.99,()=>poopLandedAtFeet(landed,null));
  assert.ok(target.stinkUntil>G.t && target.stinkFrom.x===x && target.stinkFrom.y===y);
  assert.ok(['flee','rage'].includes(target.state),'花枝鼠拉在脚边应把人吓开');
  assert.ok(target.bubble&&target.bubble.txt,'脚下落屎要有台词');
  rat.hero='capybara';
  const calm=Object.assign(person(),{x,y,state:'walk'});
  G.npcs=[calm];
  withRoll(.99,()=>poopLandedAtFeet({...pile(),trailGroup:905},null));
  assert.equal(calm.annoyedAt,G.t);assert.equal(calm.state,'walk');
  assert.ok(calm.stinkUntil>G.t && calm.bubble?.txt);
  const sitter=Object.assign(person(),{x,y,seatMix:1});
  G.npcs=[sitter];G.poops=[{...pile(),trailGroup:904}];
  withRoll(0,()=>poopLandedAtFeet(G.poops[0],null));
  assert.ok(sitter.stinkUntil>G.t);assert.equal(sitter.annoyedAt,G.t);
  withRoll(0,()=>npcSlipCheck(sitter,dt));
  assert.equal(sitter.state,'walk','坐着的人不滑倒');
  rat.hero=hero;
})();
