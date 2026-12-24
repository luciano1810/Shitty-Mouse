// node tools/verify_wildlife.cjs tools/check_tank.js
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  WRECK3.build(R3.scene);
  CITYBREACH.build(R3.scene);
  TIDE_WRECKAGE.prepare(R3.scene);
  CB3.build(R3.scene,CITY3D,facadeQueue());
  CBAY.build(R3.scene,CITY3D);
  CITYPARTS.commit();

  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{
    t:30,livedTime:30,running:true,over:false,inBuilding:null,inPipe:false,inHole:false,
    floor:0,cats:[],poops:[],fires:[],washT:0,lives:1,broken:0,wallsBroken:0,carCrashes:0,
    deathBy:'',weather:{rain:0,wetness:0,type:'clear',wind:{x:1,y:0}}
  });
  PURSUIT.reset();Casebook.reset();Evidence.reset();CITYDAMAGE.reset();TideDynamics.reset();

  // 选一栋带街道相邻空地的老城/新城普通建筑旁作为测试点，验证炮击误炸墙体与街面。
  const targetB=CITY3D.allBuildings.find(b=>!b.airport && !b.marina && !b.landmark && (b.floorCount||2)<=4 && b.x0>105 && b.y0>20);
  assert.ok(targetB,'应找到邻街低层测试建筑');
  // 找建筑外侧邻近可通行街面/道路点
  let px=targetB.x0-2.5, pz=(targetB.y0+targetB.y1)*.5;
  for(const [cx,cz] of [
    [targetB.x0-2.5,(targetB.y0+targetB.y1)*.5],
    [targetB.x1+3.5,(targetB.y0+targetB.y1)*.5],
    [(targetB.x0+targetB.x1)*.5,targetB.y0-2.5],
    [(targetB.x0+targetB.x1)*.5,targetB.y1+3.5]
  ]){
    if(PATROL_POSTS.walkable(cx,cz) || onRoad(cx*TILE,cz*TILE)){px=cx;pz=cz;break;}
  }
  Object.assign(rat,{
    x:px*TILE,y:pz*TILE,vx:0,vy:0,ang:0,hidden:0,inv:0,dashT:0,
    deck:null,siteY:null,stairway:null,jetLift:0,gut:80,stamina:CFG.staminaMax
  });

  // 1. 低于 6 级不会解锁坦克；达到 6 级后立即解锁并可在街面调度。
  const p=G.pursuit;
  assert.ok(!PURSUIT.unlocked('tank'),'1 级不应解锁坦克');
  const tier6=PURSUIT.tiers[5];
  PursuitRegions.record(p,tier6.min,null,false,'broken');
  p.loss=tier6.min;
  assert.ok(PURSUIT.unlocked('tank'),'6 级应解锁围捕坦克');
  assert.equal(PURSUIT.label(tier6),'军队围捕·坦克');

  const dt=.03;
  function tick(n=1){
    while(n--){
      G.t+=dt;
      PURSUIT.update(dt,true);
      CITYDAMAGE.update(dt);
      hud();
    }
  }

  tick(120);
  const tank=p.units.find(u=>u.role==='tank');
  assert.ok(tank,'6 级街面应成功调派围捕坦克');
  assert.equal(tank.slot,6);
  assert.ok(p.tankAnnounced,'首次出现坦克应触发播报标记');

  // 2. 3D 坦克模型与骨骼/炮塔/炮管/激光/炮弹全部矩阵有限，无 NaN。
  const model=PURSUIT_ART.create(tank);
  assert.ok(model.group.getObjectByName('tank:chassis'),'坦克应含车体');
  assert.ok(model.group.getObjectByName('tank:turret'),'坦克应含独立炮塔');
  assert.ok(model.group.getObjectByName('tank:barrel'),'坦克应含主炮管');
  assert.ok(model.group.getObjectByName('tank:laser'),'坦克应含瞄准激光');
  assert.ok(model.group.getObjectByName('tank:shell'),'坦克应含飞行炮弹模型');
  assert.ok(model.group.getObjectByName('pursuit-warning'),'坦克应含地面预警圈');
  model.update(tank,dt);
  model.group.updateMatrixWorld(true);
  model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),'坦克节点矩阵必须有限'));

  // 3. 坦克踩到老鼠屎不会像行人一样滑倒。
  G.poops=[{x:tank.x,y:tank.y,floor:0,type:'normal',r:24,grip:3,fromRat:true}];
  const origRand=Math.random;
  try{Math.random=()=>.1;tick(3);}finally{Math.random=origRand;}
  assert.equal(tank.slipT,0,'主战坦克不应因踩屎滑倒');
  G.poops=[];

  // 4. 坦克瞄准开炮：隔离其他追兵，确保直视目标，待预警开始后立刻跑开，验证炮弹打偏并造成大量连带破坏与定损！
  p.units=[tank];
  if(Capture.state())Capture.rebel();
  rat.inv=0;rat.hidden=0;rat.dashT=0;
  tank.cooldown=0;tank.attack=null;tank.shell=null;
  // 找一个离玩家与建筑有清晰视线的位置摆放坦克（距离 7~10 格，确保开炮瞄准玩家但身后紧贴建筑）
  let tx=tank.x, ty=tank.y;
  const cxB=(targetB.x0+targetB.x1+1)/2, czB=(targetB.y0+targetB.y1+1)/2;
  const dx0=px-cxB, dz0=pz-czB, len0=Math.hypot(dx0,dz0)||1;
  for(const distTiles of [8,7,6,9,10]){
    const candX=(px+(dx0/len0)*distTiles)*TILE, candY=(pz+(dz0/len0)*distTiles)*TILE;
    if(lineOfSight(candX,candY,rat.x,rat.y)){tx=candX;ty=candY;break;}
  }
  tank.x=tx;tank.y=ty;
  tank.ang=tank.turretAng=Math.atan2(rat.y-tank.y,rat.x-tank.x);

  // 等待坦克进入瞄准蓄力（windup）
  for(let i=0;i<60 && !tank.attack;i++){
    tick(1);model.update(tank,dt);
  }
  assert.ok(tank.attack && tank.attack.phase==='windup','坦克应进入炮击瞄准预警');
  assert.equal(HUD.fields.notice[0],'坦克正在瞄准！快跑！');

  // 模拟蓄力中段：预警圈与激光线应可见
  tick(20);model.update(tank,dt);
  assert.ok(model.group.getObjectByName('pursuit-warning').visible,'瞄准期间地面红圈应可见');
  assert.ok(model.group.getObjectByName('tank:laser').visible,'瞄准期间激光线应可见');

  // 老鼠趁预警跑出爆心（垂直于射击线闪开 6 格），留下身后的建筑和街道挨炮！
  const sideAng=tank.turretAng+Math.PI/2;
  rat.x+=Math.cos(sideAng)*6*TILE;
  rat.y+=Math.sin(sideAng)*6*TILE;

  const lossBefore=p.loss, brokenBefore=G.broken+G.wallsBroken, firesBefore=G.fires.length;
  let sawShell=false, sawFlash=false;
  for(let i=0;i<120;i++){
    tick(1);model.update(tank,dt);
    model.group.updateMatrixWorld(true);
    model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),'开火与飞行期间矩阵必须有限'));
    if(tank.shell)sawShell=true;
    if(tank.muzzleT>0)sawFlash=true;
    if(sawShell && !tank.shell)break;
  }
  // 再推进 1 秒让结构失稳的建筑开始坍塌入账
  tick(35);
  assert.ok(sawFlash,'开炮瞬间应触发炮口火光与后坐力');
  assert.ok(sawShell,'开炮后应生成真实飞行的三维炮弹');
  assert.equal(G.over,false,'老鼠躲开红圈后不应被炸死');
  assert.ok(tank.shots>=1,'应记录坦克开火次数');
  assert.ok(p.loss>lossBefore || (G.broken+G.wallsBroken)>brokenBefore || G.fires.length>firesBefore || RoadDamage.count>0,
    '坦克炮弹落地应造成显著破坏、起火、弹坑或保险定损');

  // 5. 友军误伤与炮弹正中致死检查（在开阔街面直击测试，避免建筑挡住或友军先抓捕）
  rat.x=px*TILE; rat.y=pz*TILE; rat.vx=0; rat.vy=0; rat.inv=0; rat.dashT=0;
  tank.x=tx; tank.y=ty;
  tank.ang=tank.turretAng=Math.atan2(rat.y-tank.y,rat.x-tank.x);
  const ally={
    x:rat.x+Math.cos(sideAng)*90, y:rat.y+Math.sin(sideAng)*90,
    slot:5,seed:155,role:'army',name:'军队围捕',floor:0,vx:0,vy:0,ang:0,bob:0,
    state:'chase',path:[],pathT:0,stuck:0,slipT:0,cooldown:9,attack:null
  };
  // 第一发留下的火场会改变站位，先验证步兵避险，再清场复位测第二发的误伤。
  const infantry={...ally};
  p.units=[tank,infantry];
  tank.cooldown=5;
  tick(12);
  assert.ok(infantry.avoidingHazard && Math.hypot(infantry.x-ally.x,infantry.y-ally.y)>20,
    '步兵应主动离开第一发的火场');
  TideFire.douse(px,0,pz,10,'street');
  // 恢复静止目标，去掉上一发冲击遗留的速度，避免炮手提前量改变爆心。
  Object.assign(rat,{x:px*TILE,y:pz*TILE,vx:0,vy:0,inv:0,dashT:0});
  p.spawnIn=10;
  p.units=[tank];
  tank.x=tx;tank.y=ty;
  tank.ang=tank.turretAng=Math.atan2(rat.y-ty,rat.x-tx);
  tank.cooldown=0; tank.attack=null; tank.shell=null;
  for(let i=0;i<80 && !tank.shell;i++){
    tick(1);model.update(tank,dt);
  }
  assert.ok(tank.shell && Math.hypot(tank.shell.tx-rat.x,tank.shell.ty-rat.y)<40,'静止目标应在炮弹预警中心附近');
  // 炮弹离膛后步兵才进入冲击波范围，避免在蓄力时就从落点走开。
  p.units.push(ally);
  TideDynamics.snapshot();
  for(let i=0;i<30 && tank.shell;i++){
    tick(1);model.update(tank,dt);
  }
  assert.equal(TideDynamics.snapshot().effects.filter(e=>e[0]==='blast').length,1,'一发炮弹只应产生一次物理冲击');
  assert.equal(G.over,true,'原地吃满坦克炮弹核心应出局');
  assert.equal(G.deathBy,'tank','被坦克炸死应记录死因为 tank');
  assert.ok(ally.slipT>0,'爆心附近的军队步兵应被炮弹冲击波友军误伤掀翻');

  model.dispose();
})();
