// node tools/checks/verify_wildlife.cjs tools/checks/check_poop.js
(()=>{
  'use strict';
  const x=15*TILE,y=23.5*TILE;
  G3.started=true;
  Object.assign(G,{running:true,over:false,t:10,floor:0,inBuilding:null,inHole:false,
    poops:[],cats:[],npcs:[],owners:[],cars:[],foods:[],evt:null,quest:null,total:0,chain:0,weather:{rain:0}});
  PURSUIT.reset();Casebook.reset();Senses.reset();Stains.reset();
  FX3.init(new THREE.Scene(),new THREE.PerspectiveCamera());
  function prepare(hero='rat',gut=95){
    stopSpray();
    Object.assign(rat,{hero,x,y,ang:0,cd:0,inv:0,gut,gutTypes:['cheese'],slack:0,tired:0,vx:0,vy:0,
      deck:null,stairway:null,charging:false,charge:0,dashT:0,slipT:0,sprinting:false,hidden:0,pouch:0});
    G.poops=[];
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  function travel(dt){
    const m=sprayInput(dt,{}),old=rat.x;
    rat.x+=m.x*rat.spray.step;
    advanceSpray(dt,old,rat.y);
  }
  // 无论每帧行进多远，满蓄只结算一次，落点从鼠尾开始。
  prepare();
  assert.ok(doPoop(1));
  const first=G.poops[0];
  near(first.x,x-HERO3.active.body.back*TILE);near(first.y,y);
  assert.equal(ImpactFeedback.log().at(-1).name,'poopFull');
  const height=FX3.hitDebug().rings.at(-1).y;
  assert.ok(Number.isFinite(height)&&Math.abs(height)<.2);
  for(const dt of [.024,.064,.039,.12,.10])travel(dt);
  assert.equal(rat.spray,null);near(rat.x,x+4*TILE);
  assert.equal(G.poops.length,11);
  near(first.slipLife,15.6);
  for(const trail of G.poops.slice(1))near(trail.slipLife,13.2);
  assert.ok(G.poops.every(p=>p.trailGroup===first.trailGroup&&Evidence.of(p)===Evidence.of(first)));
  assert.equal(G.total,1);near(rat.gut,74.2);near(rat.slack,.125);
  assert.equal(G.pursuit.ledger.poops.count,1);
  const car={},second=G.poops[1],random=Math.random;
  try{Math.random=()=>.99;pooVsCar(car,first);}finally{Math.random=random;}
  assert.equal(canSkidOn(car,second),false);
  assert.equal(canSkidOn({},second),true);
  G.t+=2.01;assert.equal(canSkidOn(car,second),true);
  // 不满一坨的存量只能用于挣脱。正常排便、满蓄、自动释放各有明确边界。
  prepare('rat',11.99);
  assert.equal(doPoop(0),false);near(rat.gut,11.99);
  prepare('rat',12);
  assert.ok(startCharge('space'));
  for(let i=0;i<130;i++)updateGut(1/60,null);
  near(poopChargeInfo().cost,12);
  assert.ok(releaseCharge());near(rat.gut,0);
  assert.equal(rat.spray,null);assert.equal(ImpactFeedback.log().at(-1).name,'poopMid');
  prepare('rat',poopCostFor(1));
  assert.ok(startCharge('space'));
  for(let i=0;i<92;i++)updateGut(1/60,null);
  assert.ok(rat.charging&&poopChargeInfo().over>.95);
  updateGut(1/60,null);
  assert.ok(rat.spray&&!rat.charging);near(rat.gut,0);
  // 角色差异、短拖尾、低松弛不漏，合并滴漏不削弱已有大摊。
  prepare();rat.sprinting=true;
  assert.ok(doPoop(0));const cd=rat.cd,normal=G.poops[0];
  near(normal.slipLife,24);
  assert.ok(!rat.spray&&rat.poopTrail);
  rat.x+=32;advanceSpray(.11,x,y);
  assert.equal(G.poops.length,3);near(rat.slack,.078);
  prepare('capybara');assert.ok(doPoop(0));
  assert.ok(!normal.giant&&!G.poops[0].giant);
  assert.ok(rat.cd>cd&&G.poops[0].r>normal.r&&poopRadius3(G.poops[0])>poopRadius3(normal));
  prepare('hamster');assert.ok(doPoop(0));
  advanceSpray(.14,x,y);
  assert.equal(G.poops.length,3);assert.ok(G.poops.every(p=>p.pellet));
  prepare();rat.slack=.60;assert.ok(!canDribble());
  rat.slack=.61;assert.ok(canDribble());
  const big={...normal,r:76,grip:8,life:5};
  G.poops=[big];dribble();
  assert.equal(G.poops.length,1);assert.ok(big.r>=76&&big.grip===8&&big.life<5);near(rat.gut,94);
  recoverMouse(1,0);assert.ok(!canDribble());
  // 视觉边缘、椭圆喷迹与猫爪判定一致，不使用原始滑行强度当半径。
  const pile=()=>({x,y,floor:0,type:'normal',r:23,grip:2,slipLife:20,runny:0,fromRat:true});
  // 原本共 10 次的五坨普通污迹可滑 12 次，再次挂载、干涸和开新局都不能多给次数。
  Stains.reset();
  const batch=Array.from({length:5},()=>Stains.prepare(pile(),'asphalt'));
  let uses=0;
  for(const p of batch){
    Stains.prepare(p,'asphalt');near(p.slipLife,24);
    const dog=()=>stepOnPoop({x,y,floor:0,role:'dog'},[p]);
    for(let i=0;i<4;i++)if(dog())uses++;
    assert.equal(p.grip,0);
  }
  assert.equal(uses,12);
  const drip=()=>Stains.prepare({...pile(),drip:1,grip:1,slipLife:undefined},'asphalt');
  for(let i=0;i<4;i++)assert.equal(drip().grip,1);
  Stains.reset();
  assert.equal(drip().grip,1);
  const fresh=drip();Stains.age(fresh,23.99);
  assert.ok(fresh.fresh>0&&fresh.grip>0);
  Stains.age(fresh,.02);assert.ok(!fresh.fresh&&!fresh.grip);
  for(const type of Object.keys(RECIPES)){
    const p=Stains.prepare({...pile(),type,slipLife:undefined},'wood');
    near(p.slipLife,POO[type].life*1.2);
  }
  const edge={...pile(),r:110};
  assert.ok(!Stains.contact(edge,{x:x+42,y},9));
  assert.ok(Stains.contact(edge,{x:x+40,y},9));
  const trail={...edge,trail:true,trailAngle:0};
  assert.ok(Stains.contact(trail,{x:x+17,y},0)&&!Stains.contact(trail,{x,y:y+17},0));
  const carpet=Stains.prepare(pile(),'carpet'),tile=Stains.prepare(pile(),'tile');
  const wet=Stains.prepare(pile(),'puddle');
  near(carpet.slipLife,13.2);near(tile.slipLife,24);near(wet.slipLife,19.2);
  assert.ok(carpet.r<tile.r&&tile.r<wet.r&&carpet.grip<tile.grip);
  G.weather.rain=1;
  Stains.age(wet,9);Stains.age(tile,9);
  assert.ok(!wet.grip&&tile.grip>0);
  const step=pile();
  rat.stairway={s:{o:{},steps:12,rise:3.2},y:1.6};
  CITYGAME.dropInTransit(step);updatePoops(21);
  assert.ok(step.grip>0&&step.fresh>0);
  updatePoops(3);
  assert.ok(step.deckY>0&&!step.grip&&!step.fresh);
  for(let i=0;i<200;i++)CITYGAME.dropInTransit(pile());
  assert.strictEqual(CITYGAME.transitPiles()[0],step);
  rat.stairway=null;
  G.poops=[];
  const piles=Array.from({length:400},()=>Stains.add(pile()));
  updatePoops(300);
  assert.equal(G.poops.length,piles.length);
  piles.forEach((p,i)=>assert.ok(G.poops[i]===p&&!p.grip&&!p.expired));
  // 只有真正滑倒的猫才算补刀。家具和猫撞人都用同一事故来源。
  prepare();G.cats=[{floor:0,x,y,stun:2}];
  assert.ok(doPoop(0));assert.equal(G.chain,0);
  G.cats[0].slipClaimUntil=G.t+1;rat.cd=0;
  assert.ok(doPoop(0));assert.equal(G.chain,1);
  const sofa=MAP[0].objs.find(o=>o.kind==='sofa');
  const p={...pile(),x:(sofa.x+.5)*TILE,y:(sofa.y+sofa.h+.24)*TILE};
  const root=Evidence.begin('drop','test',p);
  Stains.prepare(p,'wood');
  Mischief.drop(p);Mischief.drop(p);
  assert.equal(G.pursuit.ledger.sofaWash.count,1);near(p.slipLife,36);
  const n=spawnNPC('walker',46,25);G.npcs=[n];
  const cat={x:n.x-4,y:n.y,slideVX:400,slideVY:0,floor:0};
  Evidence.attach(cat,p);Mischief.beginSlide(cat,p);
  Mischief.slideCat(cat,cat.x-9,cat.y);Mischief.slideCat(cat,cat.x-9,cat.y);
  assert.equal(n.state,'slip');assert.equal(G.pursuit.ledger.catTrip.count,1);
  assert.equal(Evidence.of(n),root);
  // 吃满后多存 20%，不改开局存量、单坨用料与主动排便门槛。
  G.cats=[];G.npcs=[];G.weather.rain=0;
  prepare('rat',CFG.gutStart);
  near(rat.gut,95);near(poopCostFor(0),6.5);near(poopCostFor(1),20.8);
  for(let i=0;i<2;i++)eatIngredient('cheese',CFG.eatGain);
  near(rat.gut,120*1.2);
  function fullShots(stock){
    prepare('rat',stock);
    let shots=0;
    while(availablePoopForce()===1&&shots<8){
      assert.ok(startCharge('space'));
      updateGut(CFG.chargeFull,null);
      assert.ok(releaseCharge()&&rat.spray);
      shots++;
      updateGut(rat.cd,null);
      stopSpray();rat.cd=0;
    }
    return shots;
  }
  const stock=rat.gut;
  assert.equal(fullShots(120),5);
  assert.equal(fullShots(stock),6);
  near(rat.gut,stock-6*poopCostFor(1));
  assert.ok(rat.gut>0&&rat.gut<poopCostFor(1));
  // 肚子里的料不会随时间自然下降。
  prepare('rat',80);
  for(let i=0;i<600;i++)updateGut(1/60,null);
  near(rat.gut,80);
  // 拉的屎大小随力度严格正比放大（含三维可见半径与模型包围盒），滴漏具备独立精细模型与高光层。
  for(const hero of ['rat','capybara','hamster']){
    const radii=[],raw=[];
    for(const f of [0,.25,.5,.75,1]){
      prepare(hero,95);
      assert.ok(doPoop(f));
      const dropped=G.poops[0];
      assert.ok(dropped);
      raw.push(dropped.r);
      radii.push(poopRadius3(dropped));
    }
    for(let i=1;i<radii.length;i++){
      assert.ok(raw[i]>raw[i-1],hero+' raw r should increase with force');
      assert.ok(radii[i]>radii[i-1],hero+' 3D radius should increase with force');
    }
    assert.ok(radii.at(-1)>radii[0]*3.2,hero+' full charge should be dramatically larger than tap');
  }
  prepare('rat',95);rat.slack=.8;rat.vx=120;rat.ang=.4;
  dribble();
  const droppedDrip=G.poops[0];
  assert.ok(droppedDrip&&droppedDrip.drip===1&&droppedDrip.moving);
  const dripModel=StainModel.createPoop(droppedDrip);
  assert.ok(dripModel.group.children.length>=2,'drip should include base mesh and wet gloss sheen');
  dripModel.update(droppedDrip,.016);
  droppedDrip.fresh=.2;dripModel.update(droppedDrip,.016);
  assert.equal(dripModel.group.children[1].visible,false,'wet sheen hides when drip dries');
  dripModel.dispose();
  // 高台不是腾空。窄台边缘收回脚下，离开后污迹仍留在台面。
  prepare();
  const support=TideStreetEcology.supportAt,nearCars=CL3.nearCars;
  const table={broken:false};
  try{
    Object.assign(rat,{onCar:true,onPlatform:true,jumpY:1.4,jumpVy:0,deck:{y:2}});
    TideStreetEcology.supportAt=u=>u===x/TILE?{top:1.4,platform:table}:null;
    assert.ok(doPoop(0));
    const raised=G.poops[0];
    near(raised.deckY,3.4);near(raised.x,x);
    assert.ok(!raised.airdrop&&!raised.onRoad&&samePoopSurface(raised));
    near(rat.jumpVy,0);
    playerSupport();rat.jumpY=0;
    ageStain(raised,.016);
    near(raised.deckY,3.4);assert.ok(!samePoopSurface(raised));
    table.broken=true;
    ageStain(raised,.016);
    assert.equal(raised.deckY,undefined);

    TideStreetEcology.supportAt=support;
    const car={active:true,x:15,z:23.5,y:2,yaw:0,type:'sedan'};
    CL3.nearCars=(wx,wz,r,visit)=>visit(car,{len:4.2,wid:1.8,roof:1.4});
    rat.jumpY=1.4;
    playerSupport(queryCarSupport(1.4,0));
    assert.equal(rat.ride?.car,car);
    dribble();
    const roof=G.poops.at(-1),offset=roof.x-x;
    assert.ok(offset<0,'滴漏在尾端，随车转向时保留偏移量');
    car.x++;car.y+=.5;car.yaw=Math.PI/2;
    ageStain(roof,.016);
    near(roof.x,16*TILE);near(roof.y,y-offset);near(roof.deckY,3.9);
    car.effect={exploded:true};
    ageStain(roof,.016);
    assert.ok(!roof.onSupport&&roof.deckY==null);
  }finally{
    TideStreetEcology.supportAt=support;
    CL3.nearCars=nearCars;
    playerSupport();rat.jumpY=0;rat.deck=null;
  }
  // 同一平面坐标下，桥面空投只命中桥上行人。桥下的行人、猫、脚印不随玩家上桥。
  prepare();
  const below=spawnNPC('walker',15,23),above=spawnNPC('walker',15,23);
  Object.assign(below,{x,y,state:'walk'});
  Object.assign(above,{x,y,state:'walk',deckY:6});
  G.npcs=[below,above];
  const streetCat={x,y,floor:0,stun:0};
  G.cats=[streetCat];
  Object.assign(rat,{deck:{y:6},jumpY:.4,jumpVy:1});
  const hits=()=>G.pursuit.ledger.airdropHit?.count||0;
  const beforeHit=hits();
  assert.ok(doPoop(0));
  const high=G.poops[0];
  near(high.deckY,6);
  assert.ok(high.airdrop&&above.state==='slip'&&below.state==='walk'&&!streetCat.stun);
  assert.ok(npcPoopAt(above,x,y,80)===high&&!npcPoopAt(below,x,y,80));
  assert.equal(hits(),beforeHit+1);
  const footprint=Stains.add({...pile(),trail:true,prank:true});
  assert.equal(footprint.deckY,undefined);
  assert.strictEqual(npcPoopAt(below,x,y,80),footprint);
  G.npcs=[below];rat.cd=0;
  assert.ok(doPoop(0));
  assert.equal(hits(),beforeHit+1,'桥下只有人和猫，不产生额外空投赔付');
  G.cats=[];G.npcs=[];rat.deck=null;rat.jumpY=rat.jumpVy=0;
  // 轨道积污到期只退出打滑判定，仍留在原地。
  BAYTRACK.build({root:new THREE.Group(),cube:new THREE.BoxGeometry(),body:new THREE.MeshBasicMaterial(),
    luminous:new THREE.MeshBasicMaterial()},[]);
  const track={track:{id:'blue',stations:[{s:0}]},offset:1,mileage:0};
  const marks=Array.from({length:100},()=>pile());
  for(const mark of marks)BAYTRACK.drop(track,mark,0);
  BAYTRACK.update(71.99,0);
  assert.equal(BAYTRACK.stats().stains,marks.length);
  BAYTRACK.update(72.01,0);
  assert.equal(BAYTRACK.stats().stains,0);
  assert.ok(marks.every(p=>!p.expired&&!p.grip));
})();
