// node tools/checks/verify_wildlife.cjs tools/checks/check_enhanced_destruction.js
// Comprehensive verification for all 6 enhanced destructibility mechanics:
// 1. High-rise directional topple, crush corridor, non-lethal blast-wave knockback, 4-level domino cap
// 2. Municipal utility chains (broken traffic lights, utility cabinet/transformer trip + wet conduction, 12s hydrant geyser)
// 3. Tall prop topple roadblocks & South Harbour 24m tower crane collapse
// 4. Sea bridge cable/tower collapse & seawall railing breach
// 5. Fuel spill fuse propagation & 3 special vehicles (fuelTruck, concreteMixer, waterTruck)
// 6. Indoor 2F+ floor breach drop, substation wide blackout, corner gas station chain explosion
// + Full reset() cleanliness & strict insurance ledger balance invariant
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  const scene=R3.scene;
  CITYGAME.build(scene);

  function cleanRun(){
    G3.started=true;G3.paused=false;
    G.running=true;G.over=false;G.floor=0;G.inBuilding=null;G.fall=null;
    G.weather={type:'clear',wetness:0,wind:{x:1,y:0},grip:1,fireSpread:1};
    G.npcs=[];G.cats=[];G.owners=[];G.fires=[];G.cars=[];
    rat.deck=null;rat.inv=0;rat.dazed=0;rat.vx=0;rat.vy=0;rat.hero='capybara';rat.dropCool=0;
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
  // 1. 高楼倒塌砸落带、气浪掀飞玩家（非秒杀）与 4 级多米诺上限
  // =========================================================================
  cleanRun();
  G.t=20;
  const tallB=CITY3D.allBuildings.find(b=>{
    if(b.production!=='standard' || b.airport || b.marina || b.infill || b.fringe || (b.floorCount||1)<7 || b.w<8 || b.d<8)return false;
    const cx=(b.x0+b.x1+1)/2, cz=(b.y0+b.y1+1)/2;
    return [0,1,2,3].some(k=>{
      const a=k*Math.PI/2;
      for(let d=3;d<=14;d+=3)if(CR3.carriageAt(cx+Math.cos(a)*(b.w*.5+d),cz+Math.sin(a)*(b.d*.5+d)))return true;
      return false;
    });
  });
  assert.ok(tallB,'应存在临街的 >=7 层高层现代建筑');
  const tcx=(tallB.x0+tallB.x1+1)/2, tcz=(tallB.y0+tallB.y1+1)/2;
  // 找到朝向马路的方位，把对应的承重角留在最后拆，验证大楼精准向受损临街侧倾倒并砸裂马路
  let roadDir={nx:1,nz:0};
  for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    let hitRoad=false;
    for(let d=3;d<=14;d+=3)if(CR3.carriageAt(tcx+nx*(tallB.w*.5+d),tcz+nz*(tallB.d*.5+d))){hitRoad=true;break;}
    if(hitRoad){roadDir={nx,nz};break;}
  }
  // 把玩家放在大楼临街砸落带附近，确认气浪掀飞而非秒杀
  rat.x=(tcx+roadDir.nx*(tallB.w*.5+4.5))*TILE;
  rat.y=(tcz+roadDir.nz*(tallB.d*.5+4.5))*TILE;
  rat.inv=0;
  Evidence.within(Evidence.begin('test','高楼倒塌测试',null,{x:tcx,z:tcz}),()=>{
    const st=CITYBREACH.bearingStatus(tallB);
    assert.ok(st && st.zones.length>=4,'高层大楼应有 4 个外围承重区');
    // 按与 roadDir 的点积升序拆解，确保最后一击落在临街面
    const ordered=st.zones.slice().sort((a,b)=>{
      const pa=a.cells[0].split(':')[1].split(',').map(Number);
      const pb=b.cells[0].split(':')[1].split(',').map(Number);
      const da=(pa[0]-tcx)*roadDir.nx+(pa[1]-tcz)*roadDir.nz;
      const db=(pb[0]-tcx)*roadDir.nx+(pb[1]-tcz)*roadDir.nz;
      return da-db;
    });
    for(const z of ordered){
      const [lvStr,coord]=z.cells[0].split(':');
      const [tx,tz]=coord.split(',').map(Number);
      CITYBREACH.hit(tallB,tx,tz,30,true,true,Number(lvStr),true);
    }
  });
  G.t+=.72;CITYDAMAGE.update(.05);
  assert.equal(CITYBREACH.ruined(tallB.id),true,'拆毁承重区后高楼应开始倾覆倒塌');
  for(let k=0;k<45;k++){G.t+=.06;CITYDAMAGE.update(.06);}
  assert.equal(G.over,false,'高楼倒塌气浪不应直接秒杀玩家');
  assert.ok(CITYBREACH.stats().ruins>=1,'高楼应完成坍塌并计入废墟');
  assert.ok(RoadDamage.count>=1,'高楼倾覆砸落带应在周边路面砸出弹坑');
  assertBalanced('highrise-topple');

  // =========================================================================
  // 2. 市政设施连锁：红绿灯失灵 + 配电柜跳闸与积水导电 + 消防栓 12 秒水柱
  // =========================================================================
  cleanRun();
  G.t=30;
  // 选接入行车路网的实景灯，确认路口和灯柱共用失灵状态，修复恢复原来的实例区间。
  const tl=CP3.items.find(it=>it.type==='trafficlight'&&
    (CL3.signal(it,true)===2||CL3.signal(it,false)===2));
  assert.ok(tl&&tl.indexed,'城市中应有受控路口');
  const sigPos={x:tl.x,z:tl.z};
  const lamps=tl.fragments.find(f=>f.attr.itemSize===16&&f.end-f.first>=4*16);
  const poses=lamps.attr.array.slice(lamps.first,lamps.end);
  const state=[CL3.signal(tl,true),CL3.signal(tl,false)];
  assert.equal(state[0]+state[1],2,'一方通行时另一方应亮红灯');

  const mkPart=(type,x,z,h=4.2)=>{
    const o=CITYPARTS.asset(type,'props');
    o.scope='street';
    CITYPARTS.bounds(o,x,0,z,.8,h,.8);
    CITYPARTS.commit();
    return o;
  };
  Evidence.within(Evidence.begin('test','撞毁红绿灯',tl,sigPos),()=>{
    assert.equal(CITYDAMAGE.damage(tl,10,false,true),true,'红绿灯应可被撞毁');
  });
  assert.ok(CL3.brokenSignals().length>=1,'红绿灯撞毁后路口信号应进入失灵状态');
  assert.equal(CL3.signal(tl,true),-1);
  assert.equal(CL3.signal(tl,false),-1);
  assert.ok(lamps.attr.array.subarray(lamps.first,lamps.end).every(v=>!v));
  assert.ok(CITYPARTS.repair(tl));
  CL3.restoreSignal(sigPos.x,sigPos.z,15);
  assert.deepEqual(lamps.attr.array.slice(lamps.first,lamps.end),poses);
  assert.deepEqual([CL3.signal(tl,true),CL3.signal(tl,false)],state);
  assert.equal(CL3.brokenSignals().length,0,'抢修恢复后信号失灵应解除');

  // 配电柜跳闸漏电 + 消防栓 12s 高压水柱 + 积水扩大导电半径
  const cab=mkPart('utilityCabinet',sigPos.x+1,sigPos.z,1.5);
  Evidence.within(Evidence.begin('test','撞毁配电柜',cab,sigPos),()=>{
    assert.equal(CITYDAMAGE.damage(cab,10,false,true),true,'配电柜应可被撞毁');
  });
  assert.equal(CITYDAMAGE.utilities().electricZones.length,1,'配电柜损毁应生成漏电区');
  assert.ok(CL3.brokenSignals().length>=1,'配电柜跳闸应连带周边红绿灯失灵');
  const ez=CITYDAMAGE.utilities().electricZones[0];
  const dryR=CITYDAMAGE.electricRadius(ez);

  const hyd=mkPart('hydrant',sigPos.x+3,sigPos.z,1.0);
  Evidence.within(Evidence.begin('test','撞毁消防栓',hyd,sigPos),()=>{
    assert.equal(CITYDAMAGE.damage(hyd,10,false,true),true,'消防栓应可被撞毁');
  });
  assert.equal(CITYDAMAGE.utilities().geysers.length,1,'消防栓损毁应生成 12 秒水柱');
  assert.ok(CITYDAMAGE.utilities().geysers[0].life>=11.5,'消防栓喷水持续时间应约为 12 秒');
  assert.ok(CITYDAMAGE.wetAt(sigPos.x+3,sigPos.z,0)>.5,'消防栓水柱范围应报告湿润度');
  const wetR=CITYDAMAGE.electricRadius(ez);
  assert.ok(wetR>dryR*1.5,'漏电区遇到消防栓积水应大幅扩大导电半径: '+dryR+' -> '+wetR);

  // 确认漏电区对玩家只电麻击退，不秒杀
  rat.x=sigPos.x*TILE;rat.y=sigPos.z*TILE;rat.inv=0;
  G.t+=.3;CITYDAMAGE.update(.3);
  assert.equal(G.over,false,'漏电区不应秒杀玩家');
  assertBalanced('utilities');

  // =========================================================================
  // 3. 高大物体倒伏路障 + 南港工地 24 米塔吊倾倒
  // =========================================================================
  cleanRun();
  G.t=40;
  const lamp=mkPart('streetlamp',110,110,5.2);
  Evidence.within(Evidence.begin('test','撞倒路灯',lamp,{x:110,z:110}),()=>{
    assert.equal(CITYDAMAGE.damage(lamp,10,false,true,{x:110,z:110,base:0,y:.4,dx:1,dz:0,scope:'street'}),true);
  });
  assert.ok(WRECK3.fallenCount()>=1,'路灯折断后应进入 3D 倒伏动画');
  for(let k=0;k<25;k++){G.t+=.06;CITYDAMAGE.update(.06);}
  assert.ok(CITYDAMAGE.utilities().fallenObstacles.length>=1,'路灯落地后应形成路面倒伏路障');

  // 花枝鼠与卡皮巴拉都能拆龙门架/塔吊，卡皮巴拉带 1.8 倍拆迁加成
  const gantry=mkPart('gantry',120,120,6.5);
  rat.hero='rat';
  assert.equal(CITYDAMAGE.damage(gantry,20,false,true,{x:120,z:120,base:0,y:.4,scope:'street',directAnimal:true}),true,'花枝鼠强力冲撞可拆毁钢结构龙门架');
  const gantry2=mkPart('gantry',124,120,6.5);
  rat.hero='capybara';
  assert.equal(CITYDAMAGE.damage(gantry2,12,false,true,{x:124,z:120,base:0,y:.4,scope:'street',directAnimal:true}),true,'卡皮巴拉拆龙门架具备高倍伤害加成');

  // 南港工地 24 米塔吊倾倒
  const siteState=SITE3.state();
  assert.ok(siteState && siteState.mast,'南港工地应存在 24 米塔吊');
  const beforeFallen=WRECK3.fallenCount();
  Evidence.within(Evidence.begin('test','炸倒南港塔吊',siteState.mast,{x:95,z:415}),()=>{
    assert.equal(CITYDAMAGE.damage(siteState.mast,24,true,true),true,'强力爆炸应能炸毁南港塔吊');
  });
  assert.ok(WRECK3.fallenCount()>beforeFallen,'塔吊破坏后应触发 24 米倾倒动画');
  for(let k=0;k<36;k++){G.t+=.06;CITYDAMAGE.update(.06);}
  assert.equal(G.over,false,'塔吊砸落不应秒杀玩家');
  assertBalanced('fallen-and-crane');

  // =========================================================================
  // 4. 跨海大桥断索塌塔 + 海堤缺口落海
  // =========================================================================
  cleanRun();
  G.t=50;
  const bridges=CBAY.seaBridges;
  assert.ok(bridges.length>=1,'城市应存在可破坏跨海斜拉桥/拱桥');
  const br=bridges[0];
  assert.ok(br.towers.length>=1 && br.cables.length>=4,'跨海大桥应包含桥塔与多组拉索');
  const tw=br.towers[0];
  Evidence.within(Evidence.begin('test','炸塌跨海大桥桥塔',tw,{x:tw.box.x0,z:tw.box.z0}),()=>{
    assert.equal(CITYDAMAGE.damage(tw,30,true,true),true,'重型爆炸应摧毁桥塔');
  });
  assert.equal(br.collapsed,true,'桥塔倒塌后跨海大桥主跨应坍塌');
  const b=br.bridge,cut=b.point(tw.bridgeS);
  assert.ok(RoadDamage.gap(cut.x,cut.z,b.roadY(tw.bridgeS)),'倒塔位置高速桥面断开');
  assert.ok(RoadDamage.gap(cut.x,cut.z,b.height(tw.bridgeS)),'下层慢行桥面也断开');
  assert.ok(BAYTRACK.gapAt(CITY3D.stationIndex.lines.get(b.railLine),b.railAt(tw.bridgeS)),'承轨梁与断口里程一致');
  assert.deepEqual(BAYTRACK.stats().outages,[b.railLine],'只停运共用该桥跨的线路');

  // 海堤护栏缺口
  let seaPoint=null;
  for(let x=10;x<CITY3D.COLS-10 && !seaPoint;x+=4){
    for(let z=10;z<CITY3D.ROWS-10 && !seaPoint;z+=4){
      if(!CITY3D.isSea(x,z) && CITY3D.isSea(x+2,z))seaPoint={x,z};
    }
  }
  assert.ok(seaPoint,'应找到临海海堤边界点');
  const rail=mkPart('railing',seaPoint.x,seaPoint.z,1.0);
  Evidence.within(Evidence.begin('test','撞破海堤护栏',rail,seaPoint),()=>{
    assert.equal(CITYDAMAGE.damage(rail,8,false,true),true,'海堤护栏应可被撞破');
  });
  assert.ok(CITYDAMAGE.utilities().seawallGaps.length>=1,'撞破临海栏杆应记录海堤缺口');
  assert.ok(CITYDAMAGE.seawallGapNear(seaPoint.x,seaPoint.z,2.5),'海堤缺口查询应命中');
  assertBalanced('bridge-and-seawall');

  // =========================================================================
  // 5. 燃油导火索传播 + 三种特殊功能车辆（油罐车 / 搅拌车 / 洒水车）
  // =========================================================================
  cleanRun();
  G.t=60;
  // 同一平面坐标，角色所在的桥面和玩家所在的桥面都不能重定向另一人的火场。
  const beforeFire={x:rat.x,y:rat.y};
  rat.x=140*TILE;rat.y=140*TILE;rat.deck={y:6};
  const lower={x:rat.x,y:rat.y,floor:0},upper={...lower,deckY:6};
  G.npcs.push(lower,upper);
  const fire=TideFire.light({x:140,z:140,base:0,scope:'street'},20,true,0,true);
  assert.ok(NpcSafety.localFire(lower,fire)&&!NpcSafety.localFire(upper,fire),'地面人物与桥面人物按各自的高度检测火场');
  const dice=Math.random;
  try{Math.random=()=>.1;G.fireContactT=0;CX.update(.03);CX.update(.05);CX.update(.05);CX.update(.05);}finally{Math.random=dice;}
  assert.ok(lower.onFire&&!upper.onFire,'玩家在桥上时，桥下地面人物正常触火');
  TideFire.douse(140,6,140,3,'street');
  assert.ok(TideFire.hotAt(140,0,140,'street')&&!TideFire.hotAt(140,6,140,'street'),'桥上灭火不影响桥下');
  const spill=CITYDAMAGE.addOilZone({x:140,z:140,base:6,scope:'street'},true,{flammable:true});
  const floorNpc=Object.assign(spawnNPC('walker',140,140),{x:rat.x,y:rat.y,floor:0,vx:70,vy:0});
  const bridgeNpc=Object.assign(spawnNPC('walker',140,140),{x:rat.x,y:rat.y,floor:0,deckY:6,vx:70,vy:0,slipVx:-20,slipVy:100});
  G.npcs=[floorNpc,bridgeNpc];
  CITYDAMAGE.update(.03);
  assert.ok(!spill.lit&&floorNpc.state!=='slip','油污与点火源、行人应按实际高度接触');
  assert.ok(bridgeNpc.state==='slip'&&bridgeNpc.slipVx>0&&bridgeNpc.slipVy===0&&bridgeNpc.vx===0,'新击退接管滑行动量，不重复积分旧速度');
  CITYDAMAGE.detonate({x:140,z:140,base:0,scope:'street',fromRat:false},2.5,1.2);
  assert.ok(floorNpc.dead&&!bridgeNpc.dead&&!G.over,'桥下引爆时仅桥下人物受伤，桥上玩家和行人安全');
  Object.assign(rat,beforeFire);
  cleanRun();
  G.t=60;
  // 同一投影连续引爆。上层和室内的油池留在原地，地面燃油只能顺同层传播。
  const overhead=TideFire.spillFuel(142.2,6,140,'street',1.6,true);
  const indoors=TideFire.spillFuel(142.2,0,140,'bld-commercial-061:0',1.6,true);
  // 连续 3 摊油迹作为导火索
  TideFire.spillFuel(140,0,140,'street',1.6,true);
  TideFire.spillFuel(142.2,0,140,'street',1.6,true);
  TideFire.spillFuel(144.4,0,140,'street',1.6,true);
  assert.equal(TideFire.fuelCount(),5,'三处同层油迹与两个隔层对照组');
  const endCar={kind:'sedan',x:145*TILE,y:140*TILE,w:96,h:48,deckY:0,dir:0,speed:0,ratCrash:true};
  G.cars.push(endCar);
  Evidence.within(Evidence.begin('test','点燃燃油导火索',null,{x:140,z:140}),()=>{
    TideFire.igniteFuelAt(140,0,140,1.5,'street',true);
    for(let k=0;k<25;k++){G.t+=.08;TideFire.tick(.08);}
  });
  assert.equal(TideFire.fuelCount(),2,'燃油导火索应逐节烧完同层油迹');
  assert.ok(endCar.crashed && endCar.burning>0,'燃油火蛇烧到尽头应引燃停在末端的车辆');
  G.cars.length=0;
  CITYDAMAGE.detonate({x:142.2,z:140,base:0,scope:'street',fromRat:true},3,1.3);
  assert.ok(!overhead.lit&&!indoors.lit&&!TideFire.hotAt(142.2,6,140,'street'));
  TideFire.douse(142.2,0,140,6,'street');
  assert.equal(TideFire.fuelCount(),2,'灭火也不能冲掉其他层的燃油');
  TideFire.douse(142.2,6,140,3,'street');
  TideFire.douse(142.2,0,140,3,indoors.scope);
  assert.equal(TideFire.fuelCount(),0);

  // 三种特殊车型几何注册检查
  assert.ok(RoadFleet.fleet.fuelTruck && RoadFleet.fleet.concreteMixer && RoadFleet.fleet.waterTruck,'RoadFleet.fleet 应注册油罐车、搅拌车、洒水车');

  // 油罐车：撞击即起火且泄漏燃油，爆炸为重型大爆
  const ft={kind:'fuelTruck',x:70*TILE,y:70*TILE,w:170,h:54,deckY:0,dir:0,yaw:0,speed:4*TILE,ratCrash:true};
  crashCar(ft,'npc');
  assert.ok(ft.burning>0,'油罐车事故应直接起火');
  assert.ok(TideFire.fuelCount()>=1,'油罐车事故应沿车身漏油');
  explodeCar(ft);
  assert.equal(ft.exploded,true,'油罐车应正常触发重型爆炸');

  // 水泥搅拌车：撞毁后倾泻 25 秒湿水泥区
  const cm={kind:'concreteMixer',x:80*TILE,y:70*TILE,w:168,h:54,deckY:0,dir:0,yaw:0,speed:4*TILE,ratCrash:true};
  crashCar(cm,'npc');
  assert.ok(CITYDAMAGE.utilities().cementZones.length>=1,'水泥搅拌车撞毁后应产生湿水泥滞留区');

  // 洒水车：撞毁不起火，爆裂水幕扑灭周边明火并生成湿润区
  TideFire.light({x:90,z:70,base:0,scope:'street'},24,true,0,true);
  assert.ok(G.fires.some(f=>Math.hypot(f.x/TILE-90,f.y/TILE-70)<2),'洒水车旁应先有明火');
  const wt={kind:'waterTruck',x:90*TILE,y:70*TILE,w:166,h:54,deckY:0,dir:0,yaw:0,speed:11*TILE,ratCrash:true};
  crashCar(wt,'wall');
  assert.equal(wt.burning,0,'洒水车撞毁不应起火');
  assert.ok(CITYDAMAGE.utilities().wetZones.length>=1,'洒水车爆裂应生成地面湿润区');
  assert.equal(G.fires.some(f=>Math.hypot(f.x/TILE-90,f.y/TILE-70)<4),false,'洒水车水幕应立即扑灭周边明火');
  assertBalanced('fuel-and-special-vehicles');

  // =========================================================================
  // 6. 室内 2F+ 跨层楼板破洞 + 变电站大跳闸 + 街角加油站微地标
  // =========================================================================
  cleanRun();
  G.t=70;
  // 6a. 变电站主变压器大跳闸
  const subTr=mkPart('transformer',sigPos.x,sigPos.z,2.4);
  Evidence.within(Evidence.begin('test','炸毁变电站主变',subTr,sigPos),()=>{
    assert.equal(CITYDAMAGE.damage(subTr,14,true,true),true,'变电站主变压器应可炸毁');
  });
  assert.ok(CITYDAMAGE.utilities().electricZones.some(z=>z.r>=5.0),'变电站主变损毁应形成大型漏电区');
  assert.ok(CL3.brokenSignals().length>=1,'变电站主变损毁应触发全区大跳闸（信号失灵）');

  // 6b. 街角加油站微地标
  const gasStations=CW3.gasStations();
  assert.ok(gasStations.length>=1,'城市中应存在街角加油站微地标');
  const gs=gasStations[0];
  assert.ok(gs.pumps && gs.pumps.length>=2,'加油站应有至少 2 台加油机');
  const pump=gs.pumps[0];
  Evidence.within(Evidence.begin('test','引爆加油机',pump,{x:gs.x,z:gs.z}),()=>{
    assert.equal(CITYDAMAGE.damage(pump,8,false,true),true,'加油机应可被摧毁');
  });
  assert.ok(TideFire.fuelCount()>=1,'加油机破坏应泄漏燃油');
  assert.ok(CITYDAMAGE.stats().waiting>=1,'加油机破坏应排入地下油罐大爆炸队列');

  // 6c. 室内 2F+ 爆炸炸穿楼板并安全跌落至 1F
  const multiB=CITY3D.allBuildings.find(b=>b.enterable!==false && !b.airport && !b.marina && b.floors && b.floors.length>=2 && !CITYBREACH.ruined(b.id));
  assert.ok(multiB,'应找到可进入的多层建筑');
  assert.equal(CITYGAME.enterBuilding(multiB.id,1),true,'应成功进入多层建筑 2F');
  assert.equal(G.inBuilding.level,1,'当前应处于 2F (level=1)');
  const ix=rat.x/TILE, iz=rat.y/TILE, iBase=CITYGAME.floorBaseY();
  Evidence.within(Evidence.begin('test','2F室内爆炸炸穿楼板',null,{x:ix,z:iz}),()=>{
    CITYDAMAGE.detonate({x:ix,z:iz,base:iBase,y:iBase+.4,scope:multiB.id+':1',fromRat:true},4.2,1.65,{ratCrash:true});
  });
  assert.ok(CITYDAMAGE.utilities().floorBreaches.length>=1,'2F 室内爆炸应炸穿楼板形成破洞');
  assert.equal(CITYGAME.dropFloor(),true,'穿过楼板破洞应安全跌落至 1F');
  assert.equal(G.inBuilding.level,0,'跌落后当前应处于 1F (level=0)');
  assert.equal(G.over,false,'跨层跌落不应导致玩家死亡或软锁');
  CITYGAME.leaveBuilding();
  assertBalanced('indoor-substation-gas');

  // =========================================================================
  // 7. 全量 reset() 无损复位校验
  // =========================================================================
  CITYDAMAGE.reset();
  BAYRAIL.reset(true);
  Response3.reset();
  const u=CITYDAMAGE.utilities();
  assert.equal(u.electricZones.length,0,'reset 应清空漏电区');
  assert.equal(u.geysers.length,0,'reset 应清空消防栓水柱');
  assert.equal(u.wetZones.length,0,'reset 应清空湿润区');
  assert.equal(u.cementZones.length,0,'reset 应清空湿水泥区');
  assert.equal(u.fallenObstacles.length,0,'reset 应清空倒伏路障');
  assert.equal(u.seawallGaps.length,0,'reset 应清空海堤缺口');
  assert.equal(u.floorBreaches.length,0,'reset 应清空室内楼板破洞');
  assert.equal(TideFire.fuelCount(),0,'reset 应清空燃油油迹');
  assert.equal(CL3.brokenSignals().length,0,'reset 应恢复全部信号灯');
  assert.equal(CBAY.seaBridges.every(b=>!b.collapsed),true,'reset 应恢复全部跨海大桥状态');
  assert.equal(RoadDamage.count,0,'reset 应恢复全部桥面断口与弹坑');
  assert.equal(WRECK3.fallenCount(),0,'reset 应清空所有 3D 倒伏物体');
})();
