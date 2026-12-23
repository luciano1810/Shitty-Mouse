// node tools/verify_wildlife.cjs tools/check_balance_destruction.js
// Comprehensive verification for:
// 1. Vehicle explosion balance (ordinary stall vs chain/high-speed ignition, dousing/rain extinguish,
//    hero-differentiated parked car destruction, traffic dash brake/skid by speed, fire heat accumulation, chain blasts)
// 2. Building collapse balance (outer load-bearing walls, hero concrete rule, 3/5/7-panel explosion tiers,
//    small house instant collapse on heavy blast, fire cannot burn through reinforced concrete)
// 3. Subway station destruction & collapse (entrance canopy/walls/4 bearing columns -> sealed ruins,
//    elevated station piers/canopies/walls -> whole-station collapse + viaduct gap + line halt,
//    cross-scope blast & hero concrete consistency, full reset & balanced ledger)
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  const scene=R3.scene;
  CITYDECK.build(CITY3D);
  const roadsGroup=CR3.build(scene,CITY3D);
  if(roadsGroup)scene.add(roadsGroup);
  const bayGroup=CBAY.build(scene,CITY3D);
  if(bayGroup)scene.add(bayGroup);
  const lifeGroup=CL3.build(scene,CITY3D);
  if(lifeGroup)scene.add(lifeGroup);
  CB3.build(CITY3D,scene);
  WRECK3.build(scene);
  CITYBREACH.build(scene);
  CITYPARTS.commit();

  function cleanRun(){
    G3.started=true;G3.paused=false;
    G.running=true;G.over=false;G.floor=0;G.inBuilding=null;G.fall=null;
    G.weather={type:'clear',wetness:0,wind:{x:1,y:0},grip:1,fireSpread:1};
    G.fires.length=0;G.poops.length=0;G.cars.length=0;
    rat.deck=null;rat.inv=99;rat.hero='rat';
    PURSUIT.reset();
    Evidence.reset();
    CITYDAMAGE.reset();
    BAYRAIL.reset(true);
    Response3.reset();
  }

  function assertBalanced(tag){
    const p=G.pursuit;
    const sum=Object.values(p.ledger).reduce((a,b)=>a+b.amount,0);
    assert.equal(p.loss,sum,'ledger sum mismatch: '+tag);
    assert.equal(p.loss,Evidence.report().accounted,'evidence accounted mismatch: '+tag);
  }

  // =========================================================================
  // 1. 车辆爆炸平衡验证
  // =========================================================================
  cleanRun();
  G.t=20;

  // 1a. 普通低速事故（撞路人/撞猫/低速蹭墙）只撞毁抛锚，不起火不爆炸，且只派平板拖车直接拖走（不派消防车喷水）
  const slowCar={kind:'sedan',x:40*TILE,y:40*TILE,w:96,h:48,deckY:0,dir:0,speed:4*TILE,vx:160,vy:0,ratCrash:true};
  rat.x=42*TILE;rat.y=42*TILE;
  crashCar(slowCar,'npc');
  assert.equal(slowCar.crashed,true,'撞人应撞毁抛锚');
  assert.equal(slowCar.burning,0,'普通撞人不应起火');
  assert.equal(slowCar.exploded,undefined,'普通撞人不应爆炸');
  assert.equal(Response3.stats().fireJobs,0,'无火小事故不应派出消防车');
  assert.equal(Response3.stats().flatbedJobs,1,'无火小事故应直接派出平板拖车');
  G.t+=14;Response3.update(.016);
  assert.ok(slowCar.tow && slowCar.tow.lift>.3 && slowCar.tow.align>.5 && Number.isFinite(slowCar.tow.yaw),'平板拖车应在跳过灭火后直接装车抬升并同步摆正朝向');
  G.t+=12;Response3.update(.016);
  assert.equal(slowCar.towed,true,'平板拖车应在约 25s 完成直接拖离');
  Response3.reset();

  // 1b. 已撞毁抛锚车辆遭遇连环撞击（car）应起火并具有合理预警时间
  const chainStall={kind:'sedan',x:40*TILE,y:40*TILE,w:96,h:48,deckY:0,dir:0,speed:4*TILE,ratCrash:true};
  crashCar(chainStall,'npc');
  crashCar(chainStall,'car');
  assert.ok(chainStall.burning>=2.3 && chainStall.burning<=3.6,'连环撞击应引燃并具备合理预警时间(2.4~3.5s): '+chainStall.burning);
  Response3.update(.016);
  assert.equal(Response3.stats().fireJobs,1,'二次起火事故应升级派出消防车灭火');

  // 1c. 消防水/消防栓/水桶 douseVehicles 应能浇灭正在燃烧的车辆保住不炸
  G.cars.push(chainStall);
  const doused=TideFire.douse(40,0,40,3,'street');
  assert.ok(doused>=1,'泼水应成功浇灭燃烧车辆');
  assert.equal(chainStall.burning,0,'浇灭后 burning 应归零');
  assert.equal(chainStall.extinguished,true,'应标记已灭火');
  G.cars.length=0;
  Response3.reset();

  // 1d. 常规城市主干道车速（>=6.2 m/s）打滑撞墙应直接起火
  const fastCar={kind:'sedan',x:42*TILE,y:40*TILE,w:96,h:48,deckY:0,dir:0,speed:6.6*TILE,ratCrash:true};
  crashCar(fastCar,'wall');
  assert.equal(fastCar.crashed,true);
  assert.ok(fastCar.burning>=2.3 && fastCar.burning<=3.6,'常规主干道速度撞墙应直接起火: '+fastCar.burning);

  // 1e. 停放车辆：耐久为 9。直接撞击只致报废，二次爆炸可引燃。
  const makeParkedCar=(x,z,type='sedan')=>{
    const o=CITYPARTS.asset(type,'works');
    o.scope='street';
    CITYPARTS.bounds(o,x,0,z,2.1,1.4,4.2);
    CITYPARTS.commit();
    return o;
  };
  const pRat=makeParkedCar(130,130,'sedan');
  rat.hero='rat';
  assert.equal(CITYDAMAGE.damage(pRat,4,false,true),false,'停放轿车耐久为 9，4 点伤害不应摧毁');
  assert.equal(CITYDAMAGE.damage(pRat,6,false,true),true,'累计 10 点伤害应撞毁停放轿车');
  assert.equal(CITYDAMAGE.stats().waiting,0,'直接撞击不自动引爆');

  const pHamster=makeParkedCar(136,130,'sedan');
  rat.hero='hamster';
  assert.equal(CITYDAMAGE.damage(pHamster,15,false,true),true);
  assert.equal(CITYDAMAGE.stats().waiting,0,'直接撞击不自动引爆');

  const pCapy=makeParkedCar(142,130,'sedan');
  rat.hero='capybara';
  assert.equal(CITYDAMAGE.damage(pCapy,15,false,true),true);
  assert.equal(CITYDAMAGE.stats().waiting,0,'直接撞击不自动引爆');

  assert.ok([pRat,pHamster,pCapy].every(o=>o.broken));
  for(const x of [130,136,142]) {
    const hit=makeParkedCar(x,135);
    assert.ok(CITYDAMAGE.damage(hit,15,true,true));
  }
  assert.equal(CITYDAMAGE.stats().waiting,3,'二次爆炸引燃三辆车');
  // 大雨或泼水也能浇灭排队的停放车起火
  const dousedDelayed=TideFire.douse(136,0,135,10,'street');
  assert.ok(dousedDelayed>=3,'泼水应取消正在预警的停放车起火');
  assert.equal(CITYDAMAGE.stats().waiting,0,'灭火后爆炸队列应清空');

  // 1f. 保留连环爆炸：爆炸冲击波命中邻近停放车应引爆连锁
  rat.hero='rat';
  const chainA=makeParkedCar(155,130,'sedan');
  const chainB=makeParkedCar(158,130,'sedan');
  CITYDAMAGE.area({x:155,z:130,y:.4,base:0,scope:'street'},4.7,true,{blast:1.68,cars:false});
  assert.equal(chainA.broken,true,'近心停放车应被炸毁');
  assert.equal(chainB.broken,true,'紧邻 3m 的停放车应被爆炸击穿并进入连环爆炸队列');
  assert.ok(CITYDAMAGE.stats().waiting>=2,'应保留停车场连环爆炸机制');

  // 1g. 冲刺碰行驶中车辆：极低速急刹稳住 vs 常规速度急刹打滑
  const mockMesh={len:4.2,wid:1.9};
  const lowTraffic={active:true,x:50,y:0,z:50,yaw:0,speed:2.2,scale:1,type:'sedan',highway:false,effect:null};
  CITYPLAY.nudgeTraffic(lowTraffic,mockMesh,true);
  assert.ok(lowTraffic.speed<1.2 && !lowTraffic.effect?.crashed && !(lowTraffic.effect?.slipT>0),'极低速车被冲撞应急刹稳住不直接出事故');
  const highTraffic={active:true,x:56,y:0,z:50,yaw:0,speed:9.6,scale:1,type:'sedan',highway:false,effect:null};
  CITYPLAY.nudgeTraffic(highTraffic,mockMesh,true);
  assert.ok(highTraffic.effect?.slipT>0,'高速车被冲撞应触发打滑失控');

  // 1h. 火焰烤车：约 2~3 秒（~3 次脉冲）引燃，不会一擦即爆
  const heatCar={kind:'sedan',x:60*TILE,y:60*TILE,w:96,h:48,deckY:0,dir:0,speed:0,ratCrash:true};
  G.cars.push(heatCar);
  CITYDAMAGE.heatCars({x:60,z:60,y:.3,base:0,scope:'street'},2,true,1.3);
  assert.ok(!heatCar.crashed && !(heatCar.burning>0),'单次火焰脉冲不应瞬间引爆车辆');
  for(let k=0;k<2;k++)CITYDAMAGE.heatCars({x:60,z:60,y:.3,base:0,scope:'street'},2,true,1.3);
  assert.ok(heatCar.crashed && heatCar.burning>0,'持续火烤累积达标(>=3.0)后引燃车辆');
  G.cars.length=0;

  // 1i. 物件的实际类型决定是否引爆、漏电、短路或只产生碎片。
  cleanRun();
  G.t=25;
  const makeProp=(x,z,type)=>{
    const o=CITYPARTS.asset(type,'props');
    o.scope='street';
    CITYPARTS.bounds(o,x,0,z,1.2,1.6,1.2);
    CITYPARTS.commit();
    return o;
  };
  function smash(x,type){
    const prop=makeProp(x,125,type);
    Evidence.within(Evidence.begin('dash','撞毁设施',prop,{x,z:125}),()=>{
      assert.ok(CITYDAMAGE.damage(prop,6,false,true),type+' 应可被破坏');
    });
  }
  smash(125,'foodStall');
  smash(145,'vendingMachine');
  assert.equal(CITYDAMAGE.stats().waiting,0,'摊位本身没有独立气罐');
  assert.equal(G.fires.length,0,'普通售货机破碎不自燃');
  const random=Math.random;
  try{
    Math.random=()=>.20;
    smash(135,'utilityCabinet');
    assert.equal(CITYDAMAGE.stats().electricZones,1,'配电柜漏电');
    assert.equal(G.fires.length,0,'短路不一定起火');
    Math.random=()=>.19;
    smash(155,'utilityCabinet');
    assert.equal(G.fires.length,1,'短路点燃局部小火');
  }finally{Math.random=random;}
  assert.equal(CITYDAMAGE.stats().waiting,0,'配电柜不进入爆炸队列');
  smash(165,'gasTank');
  assert.equal(CITYDAMAGE.stats().waiting,1,'独立气罐破坏后应引爆');
  assertBalanced('after street explosive and spark-fire props');

  // 1j. 辣椒屎打滑撞毁直接起火 + 辣椒屎贴着抛锚车烤燃 + 汽水气泡屎爆开引爆油桶与抛锚车
  cleanRun();
  G.t=28;
  G.poops.length=0;
  const chiliCar={kind:'sedan',x:45*TILE,y:45*TILE,w:96,h:48,deckY:0,dir:0,speed:3.8*TILE,vx:152,vy:0,ratCrash:true};
  const chiliRoad={x:45*TILE,y:45*TILE,type:'chili',r:26,life:0,fresh:1,grip:2,fromRat:true,floor:0,onRoad:true};
  Evidence.begin('drop','辣椒屎',chiliRoad,{x:45,z:45});
  carSlip(chiliCar,chiliRoad);
  crashCar(chiliCar,'npc');
  assert.ok(chiliCar.burning>0,'踩辣椒屎打滑后即便低速撞毁也应直接起火');

  // 辣椒屎拉在抛锚车旁持续灼烧引燃
  const stallForChili={kind:'sedan',x:52*TILE,y:52*TILE,w:96,h:48,deckY:0,dir:0,speed:0,crashed:true,burning:0,exploded:false,ratCrash:true};
  G.cars.push(stallForChili);
  const chiliGround={x:52.6*TILE,y:52*TILE,type:'chili',r:26,life:0,fresh:1,grip:2,fromRat:true,floor:0};
  Evidence.begin('drop','辣椒屎灼烧',chiliGround,{x:52.6,z:52});
  G.poops.push(chiliGround);
  for(let k=0;k<4;k++){G.t+=.35;CITYDAMAGE.update(.35);}
  assert.ok(stallForChili.burning>0,'辣椒屎落在抛锚车旁应迅速引燃漏油');
  G.cars.length=0;G.poops.length=0;

  // 汽水气泡屎 1.65s 爆开引爆邻近油桶 + 引燃旁边抛锚车
  const sodaBarrel=makeProp(150,150,'barrel');
  const stallForSoda={kind:'sedan',x:151.4*TILE,y:150*TILE,w:96,h:48,deckY:0,dir:0,speed:0,crashed:true,burning:0,exploded:false,ratCrash:true};
  G.cars.push(stallForSoda);
  const sodaPoo={x:150.5*TILE,y:150*TILE,type:'soda',r:24,life:1.7,fresh:.8,grip:2,fromRat:true,floor:0};
  Evidence.begin('drop','汽水气泡屎',sodaPoo,{x:150.5,z:150});
  G.poops.push(sodaPoo);
  G.t+=.1;CITYDAMAGE.update(.1);
  assert.equal(sodaBarrel.broken,true,'汽水气泡屎爆开应直接引爆邻近油桶');
  assert.ok(stallForSoda.burning>0,'汽水气泡屎爆开应引燃邻近抛锚车');
  G.cars.length=0;G.poops.length=0;
  assertBalanced('after chili and soda poop ignition');

  // 1k. 抛锚车补刀引燃：老鼠/金丝熊冲刺 3 次砸出火星引燃抛锚车，卡皮巴拉 2 次引燃
  cleanRun();
  G.t=29;
  rat.hero='rat';
  const stalledTraffic={active:true,x:58,y:0,z:58,yaw:0,speed:0,scale:1,type:'sedan',highway:false,
    effect:{kind:'sedan',x:58*TILE,y:58*TILE,w:96,h:48,deckY:0,dir:0,speed:0,crashed:true,burning:0,exploded:false,ratCrash:true}};
  for(let k=0;k<2;k++){
    CITYPLAY.nudgeTraffic(stalledTraffic,mockMesh,true);
    assert.equal(stalledTraffic.effect.burning,0,'老鼠前 2 次补刀撞抛锚车尚未引燃');
  }
  CITYPLAY.nudgeTraffic(stalledTraffic,mockMesh,true);
  assert.ok(stalledTraffic.effect.burning>0,'老鼠第 3 次补刀冲刺抛锚车应成功砸出火星引燃');

  rat.hero='capybara';
  const stalledCapy={active:true,x:64,y:0,z:58,yaw:0,speed:0,scale:1,type:'sedan',highway:false,
    effect:{kind:'sedan',x:64*TILE,y:58*TILE,w:96,h:48,deckY:0,dir:0,speed:0,crashed:true,burning:0,exploded:false,ratCrash:true}};
  for(let k=0;k<2;k++)CITYPLAY.nudgeTraffic(stalledCapy,mockMesh,true);
  assert.ok(stalledCapy.effect.burning>0,'卡皮巴拉 2 次补刀冲刺抛锚车应引燃');
  assertBalanced('after stalled-car bash ignition');

  // 1l. 屎让消防车打滑甩尾，使其无法喷水熄灭火势（含高度隔离与辣屎引燃）
  cleanRun();
  G.t=32;
  const burningCar={kind:'sedan',x:50*TILE,y:50*TILE,w:96,h:48,deckY:0,dir:0,yaw:0,speed:0,crashed:true,burning:12,exploded:false,ratCrash:true};
  G.cars.push(burningCar);
  rat.x=52*TILE;rat.y=46*TILE;
  const siteFire=TideFire.light({x:50,z:50,base:0,scope:'street'},25,true,0,true);
  Response3.crash(burningCar);
  assert.equal(Response3.stats().fireJobs,1,'起火车辆应派出消防车');
  // 高架上的屎不应绊倒地面消防车
  const highPoo={x:50*TILE,y:38*TILE,type:'normal',r:26,life:0,fresh:1,grip:2,fromRat:true,floor:0,deckY:6};
  G.poops.push(highPoo);
  G.t+=3;Response3.update(.1);
  assert.equal(Response3.stats().engineSkids,0,'高架桥上的屎不应让地面消防车打滑');
  // 消防车进场路线（yaw=0 时位于 z-10）放一坨辣椒屎
  const slipsBefore=G.carSlips||0;
  const ftTrap={x:50*TILE,y:40*TILE,type:'chili',r:26,life:0,fresh:1,grip:2,fromRat:true,floor:0};
  Evidence.begin('drop','拦消防车辣屎',ftTrap,{x:50,z:40});
  G.poops.push(ftTrap);
  for(let k=0;k<40;k++){G.t+=.15;Response3.update(.15);}
  assert.equal(Response3.stats().engineSkids,1,'消防车碾过进场路线上的屎应打滑甩尾');
  assert.equal(ftTrap.flat,true,'消防车碾过的屎应被压扁消耗');
  assert.equal(G.carSlips,slipsBefore+1,'消防车打滑应计入车辆打滑统计');
  assert.ok(siteFire.life>0,'打滑后的消防车不得喷水熄灭现场明火');
  assert.ok(burningCar.burning>0,'打滑后的消防车不得扑灭燃烧中的车辆');
  // 停下后辣屎应引燃消防车打滑落点
  assert.ok(G.fires.length>=2,'消防车踩辣屎打滑停下后应在落点起火');
  assertBalanced('after fire engine skid sabotage');

  // =========================================================================
  // 2. 房子承重墙与坍塌平衡验证
  // =========================================================================
  cleanRun();
  G.t=30;
  const bigB=CITY3D.allBuildings.find(b=>!b.airport && !b.marina && !b.infill && !b.fringe && (b.floorCount||1)>=8 && b.w>=8 && b.d>=8);
  const smallB=CITY3D.allBuildings.find(b=>!b.airport && !b.marina && b.infill && b.w>=4 && b.d>=4);
  assert.ok(bigB && smallB,'应找到现代大房子和老街屋小房子');

  // 2a. 花枝鼠/金丝熊/卡皮巴拉都能拆穿现代混凝土大楼外墙，卡皮巴拉拆得更快
  rat.hero='rat';
  const bigMidZ=Math.floor((bigB.y0+bigB.y1)/2);
  let ratBrokeBig=false;
  for(let k=0;k<12;k++)if(CITYBREACH.hit(bigB,bigB.x0,bigMidZ,2,false,true,0))ratBrokeBig=true;
  assert.equal(ratBrokeBig,true,'老鼠冲刺也能打穿现代混凝土大楼外墙');

  let ratBrokeSmall=false;
  const smallMidZ=Math.floor((smallB.y0+smallB.y1)/2);
  for(let k=0;k<6;k++)if(CITYBREACH.hit(smallB,smallB.x0,smallMidZ,2,false,true,0))ratBrokeSmall=true;
  assert.equal(ratBrokeSmall,true,'老鼠可以徒手打穿老街屋薄外墙');

  rat.hero='capybara';
  let capyBrokeBig=false;
  const capyZ=bigMidZ+1<=bigB.y1-1?bigMidZ+1:bigMidZ-1;
  for(let k=0;k<6;k++)if(CITYBREACH.hit(bigB,bigB.x0,capyZ,3,false,true,0))capyBrokeBig=true;
  assert.equal(capyBrokeBig,true,'卡皮巴拉可以更快打穿现代混凝土大楼外墙');

  // 2b. 火焰不能烧穿现代混凝土大楼外墙
  cleanRun();
  G.t=30;
  const heatPt={x:bigB.x0-.2,z:bigMidZ+.5,y:.4,base:0,scope:'street'};
  for(let k=0;k<25;k++)CITYBREACH.heat(heatPt,1.2,true,2);
  assert.equal(CITYBREACH.open(bigB.id,0,bigB.x0,bigMidZ),false,'火焰不能把现代混凝土外墙烧穿');
  assert.equal(CITYBREACH.ruined(bigB.id),false,'火焰不能单靠余火把大楼烧塌');

  // 2c. 爆炸波及格数分级：普通车爆不会一发秒拆大房子；大型爆炸命中大房子不秒塌，命中直接小房子立刻坍塌
  cleanRun();
  G.t=30;
  CITYBREACH.impact({x:bigB.x0-.3,z:bigMidZ+.5,y:.5,base:0,scope:'street'},4.7,true,2);
  G.t+=1;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(bigB.id),false,'单次普通车爆绝不应秒拆大房子');

  CITYBREACH.impact({x:bigB.x0-.3,z:bigMidZ+.5,y:.5,base:0,scope:'street'},5.4,true,3);
  G.t+=1;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(bigB.id),false,'单次大型爆炸只重创大房子单侧，剩余承重墙未毁前不坍塌');

  // 摧毁大房子前 3 个承重角仍不塌，摧毁全部 4 个承重角后触发坍塌
  cleanRun();
  G.t=30;
  const bs=CITYBREACH.bearingStatus(bigB);
  assert.equal(bs.total,4,'标准建筑应有 4 处外围承重角');
  for(let i=0;i<3;i++){
    const [,coord]=bs.zones[i].cells[0].split(':');
    const [tx,tz]=coord.split(',').map(Number);
    CITYBREACH.hit(bigB,tx,tz,30,true,true,0,true);
  }
  G.t+=1;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(bigB.id),false,'仅毁 3/4 承重墙时大楼仍应撑住不塌');
  const [,lastCoord]=bs.zones[3].cells[0].split(':');
  const [lx,lz]=lastCoord.split(',').map(Number);
  CITYBREACH.hit(bigB,lx,lz,30,true,true,0,true);
  G.t+=1;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(bigB.id),true,'全部 4/4 外围承重墙损毁后大楼应触发坍塌');

  // 大型爆炸（force=3）命中老街屋小房子直接触发坍塌
  cleanRun();
  G.t=30;
  CITYBREACH.impact({x:smallB.x0-.3,z:smallMidZ+.5,y:.5,base:0,scope:'street'},5.4,true,3);
  G.t+=1;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(smallB.id),true,'大型车爆/列车砸中老街屋小房子应直接触发坍塌');

  // 2d. 普通建筑外围任意一整面墙全部被破坏时，即使另外两处承重角完好也应坍塌
  cleanRun();
  G.t=30;
  const westCells=[];
  for(let tz=bigB.y0+1;tz<=bigB.y1-1;tz++){
    if(bigB.entrance && bigB.entrance.x===bigB.x0-1 && bigB.entrance.y===tz)continue;
    westCells.push([bigB.x0,tz]);
  }
  assert.ok(westCells.length>=3,'大房子西墙应有至少 3 格可破坏外墙');
  for(let i=0;i<westCells.length-1;i++){
    CITYBREACH.hit(bigB,westCells[i][0],westCells[i][1],30,true,true,0,true);
  }
  G.t+=1;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(bigB.id),false,'整面墙还剩最后 1 格完好时不应提前坍塌');
  CITYBREACH.hit(bigB,westCells.at(-1)[0],westCells.at(-1)[1],30,true,true,0,true);
  G.t+=1;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(bigB.id),true,'普通建筑一整面外墙全部被破坏后应直接触发坍塌');

  // 2e. 爆炸半径随机化（更大且有自然波动，同时保持档位分层）
  const rolls=Array.from({length:24},()=>CITYDAMAGE.blastRoll(5.5,1.68,1.54,1.82));
  const minR=Math.min(...rolls.map(x=>x.r)), maxR=Math.max(...rolls.map(x=>x.r));
  assert.ok(minR>=4.9 && maxR<=6.65 && maxR-minR>.35,
    '普通车辆爆炸半径应在 ~4.95–6.6m 内有自然随机波动: min='+minR.toFixed(2)+' max='+maxR.toFixed(2));
  assert.ok(rolls.every(x=>x.power>=1.54 && x.power<=1.82),'普通车辆爆炸威力随机波动应保持在档位范围内');

  // =========================================================================
  // 3. 地铁站可破坏与方案 B 整站坍塌验证
  // =========================================================================
  cleanRun();
  G.t=40;
  const counts=CITYPARTS.counts();
  assert.ok((counts['station/stationCanopy']||0)>20,'车站雨棚/屋盖应纳入 CITYPARTS: '+counts['station/stationCanopy']);
  assert.ok((counts['station/stationWall']||0)>20,'车站外墙应纳入 CITYPARTS: '+counts['station/stationWall']);
  assert.ok((counts['station/stationColumn']||0)>20,'车站承重柱应纳入 CITYPARTS: '+counts['station/stationColumn']);
  assert.ok((counts['station/stationPier']||0)>=4,'高架车站承重桥墩应解除免疫并纳入 CITYPARTS: '+counts['station/stationPier']);

  // 3a. 找到一座有承重桥墩的高架地铁站，测试主角差异化 + 全部承重桥墩炸断后整站坍塌
  const elevStop=CITY3D.railStops.find(st=>!st.underground && !st.atGrade && st.hubId!=='marina' &&
    st.id!==(typeof TIDE_SITE!=='undefined'&&TIDE_SITE.terminal?.station) &&
    BAYRAIL.stationStatus(st.id).bearings>=2);
  assert.ok(elevStop,'应找到具备多处承重结构的高架地铁站');
  const elevStatus0=BAYRAIL.stationStatus(elevStop.id);
  const elevBearings=elevStop._bearings;
  assert.ok(elevBearings.length>=2,'高架站应记录承重结构列表: '+elevBearings.length);

  // 花枝鼠反复冲刺也能打断高架站承重桥墩/柱，未全毁前不整站坍塌
  rat.hero='rat';
  const firstPier=elevBearings[0];
  const fpBox=firstPier.box;
  const fpAt={x:(fpBox.x0+fpBox.x1)/2,z:(fpBox.z0+fpBox.z1)/2,y:.5,base:0,scope:'street',directAnimal:true};
  for(let k=0;k<12;k++)CITYDAMAGE.damage(firstPier,2,false,true,fpAt);
  assert.equal(firstPier.broken,true,'花枝鼠持续冲刺也应能破坏高架站承重桥墩');
  assert.equal(BAYRAIL.stationStatus(elevStop.id).ruined,false,'仅毁首根桥墩时高架站不应提前整站坍塌');

  // 爆炸/卡皮巴拉逐个炸毁剩余高架站承重结构：全毁后整站坍塌+断桥+停运+账目平衡
  const causeSt=Evidence.begin('impact','爆破高架地铁站');
  Evidence.within(causeSt,()=>{
    for(let i=1;i<elevBearings.length-1;i++){
      const o=elevBearings[i],b=o.box;
      assert.equal(CITYDAMAGE.damage(o,30,true,true,{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,y:.5,base:0,scope:'street'}),true);
      assert.equal(BAYRAIL.stationStatus(elevStop.id).ruined,false,'承重结构未全毁前高架站不应整站坍塌');
    }
    const last=elevBearings.at(-1),lb=last.box;
    assert.equal(CITYDAMAGE.damage(last,30,true,true,{x:(lb.x0+lb.x1)/2,z:(lb.z0+lb.z1)/2,y:.5,base:0,scope:'street'}),true);
  });
  assert.equal(BAYRAIL.stationStatus(elevStop.id).ruined,true,'全部承重结构被毁后高架地铁站应整站坍塌废墟化');
  assert.ok(BAYTRACK.gapAt(CITY3D.railways.find(l=>l.id===elevStop.lineId),elevStop.s),'坍塌高架站应形成真实高架断口');
  assert.ok(BAYTRACK.hold(CITY3D.railways.find(l=>l.id===elevStop.lineId)),'坍塌高架站应触发该线路停运');
  assertBalanced('after elevated subway station collapse');

  // 3b. 地下地铁站地面出入口：4 根承重柱全毁 -> 入口坍塌封口不可进出
  cleanRun();
  G.t=40;
  const underHub=CITY3D.stations.find(h=>h.id!=='marina' && h._entryBearings?.length===4 &&
    CITY3D.railStops.some(s=>s.hubId===h.id && s.underground));
  assert.ok(underHub,'应找到地下站地面出入口及其 4 根承重柱');
  const causeEntry=Evidence.begin('impact','爆破地铁站口');
  Evidence.within(causeEntry,()=>{
    for(let i=0;i<3;i++){
      const o=underHub._entryBearings[i],b=o.box;
      assert.equal(CITYDAMAGE.damage(o,20,true,true,{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,y:1,base:0,scope:'street'}),true);
      assert.equal(underHub._entryRuined,false,'仅毁 3/4 站口承重柱时不应封口坍塌');
    }
    const o4=underHub._entryBearings[3],b4=o4.box;
    assert.equal(CITYDAMAGE.damage(o4,20,true,true,{x:(b4.x0+b4.x1)/2,z:(b4.z0+b4.z1)/2,y:1,base:0,scope:'street'}),true);
  });
  assert.equal(underHub._entryRuined,true,'4 根站口承重柱全毁后出入口应坍塌封口');
  rat.x=(underHub.entrance.x+.5)*TILE;rat.y=(underHub.entrance.y+.5)*TILE;
  assert.equal(BAYRAIL.nearby(rat).some(t=>t.ref===underHub),false,'封口后的地铁出入口不可再交互进入');
  assertBalanced('after underground station entrance collapse');

  // 3c. 重开局必须 100% 复原所有车站状态、轨道断口与出入口
  cleanRun();
  assert.equal(BAYRAIL.stationStatus(elevStop.id).ruined,false,'重开局后高架站坍塌状态应完全复原');
  assert.equal(BAYTRACK.gapAt(CITY3D.railways.find(l=>l.id===elevStop.lineId),elevStop.s),null,'重开局后高架站断口应完全复原');
  assert.equal(underHub._entryRuined,false,'重开局后地下站口应恢复开放');
  assert.equal(underHub._entryBearings.every(o=>!o.broken),true,'重开局后站口承重柱应全部复原');
})();
