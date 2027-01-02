// node tools/checks/verify_wildlife.cjs tools/checks/check_patrol.js
(()=>{
  'use strict';
  Object.assign(G,{t:10,running:true,over:false,inBuilding:null,inHole:false,floor:0,
    cats:[],poops:[],washT:0,lives:1});
  G3.started=true;
  const dt=.03,roles=['police','dog','drone'],near=PATROL_POSTS.near;
  const posts=new Map();
  for(let z=CITY3D.fringe.top;z<ROWS+50;z+=50){
    for(let x=CITY3D.fringe.left;x<COLS+50;x+=50){
      for(const q of near(x,z)){
        if(posts.has(q.id))assert.equal(posts.get(q.id),q,'从相邻区域查询时应复用同一岗位');
        posts.set(q.id,q);
      }
    }
  }
  for(const q of posts.values()){
    const {x,z,role}=q;
    assert.ok(PATROL_POSTS.allowed(role,x,z),q.id);
    assert.ok(!TIDE_SITE.airfield(x,z) && !CITY3D.bridgeAt(x,z) && !CITY3D.railBedAt(x,z) &&
      !STREET_SPACE.clearway(x,z) && !CITY3D.overheadAt(x,z) && !CATPLACES.hard(x,z),q.id);
    assert.ok(!CITY3D.buildingAt(Math.floor(x),Math.floor(z)),q.id);
    assert.ok(!isBlockedAt(x*TILE,z*TILE,12),q.id);
    if(role==='drone')continue;
    assert.ok(q.route.length>=2,q.id);
    let prev={x:x*TILE,y:z*TILE};
    for(const point of q.route){
      assert.ok(PATROL_POSTS.allowed(role,point.x/TILE,point.y/TILE),q.id);
      assert.equal(Math.hypot(point.x-prev.x,point.y-prev.y),point===q.route[0]?0:TILE,q.id);
      prev=point;
    }
  }
  for(const [x,z] of [[22,16],[15,32],TIDE_SITE.axis(194,34),TIDE_SITE.world(18,69)]){
    assert.ok(!PATROL_POSTS.walkable(x,z) && !PATROL_POSTS.flyable(x,z),[x,z].join(','));
  }
  const setLevel=(p,n)=>{
    const tier=PURSUIT.tiers[n-1];
    PursuitRegions.record(p,tier.min,null,false,"poops");
    p.loss=tier.min;
  };
  function tick(n=1,street=true){
    while(n--){
      G.t+=dt;PURSUIT.update(dt,street);hud();
      const p=G.pursuit;
      assert.ok(p.units.length<=PATROL3.capacity(p));
      const shown=PATROL3.visible(p);
      assert.equal(new Set(shown).size,shown.length);
    }
  }
  for(const role of roles){
    const def=PATROL3.roles[role];
    const candidates=[...posts.values()].filter(q=>q.role===role);
    assert.ok(candidates.some(q=>q.x>99 || q.z>94),'新城缺少'+role);
    const q=near(49,40).find(p=>p.role===role);
    assert.ok(q,'老城缺少'+role);
    // 取岗位旁一格真实的公共空间。单独验证这一岗，避免其他角色先抓住主角。
    const [dx,dz]=[[0,1],[0,-1],[1,0],[-1,0]].find(([i,j])=>
      PATROL_POSTS.walkable(q.x+i,q.z+j) && !isBlockedAt((q.x+i)*TILE,(q.z+j)*TILE,11));
    PATROL_POSTS.near=(x,z)=>near(x,z).filter(post=>post===q);
    Object.assign(rat,{x:(q.x+dx)*TILE,y:(q.z+dz)*TILE,hidden:0,inv:0,siteY:null,deck:null,
      dashT:0,gut:80,vx:0,vy:0,ang:0,jetLift:0,stamina:CFG.staminaMax});
    G.poops=[];G.washT=0;PURSUIT.reset();
    const p=G.pursuit;
    tick(38);
    const [u]=PATROL3.visible(p);
    assert.equal(u?.duty,q);
    assert.equal(p.units.length,0);
    if(role!=='drone'){
      assert.ok(u.state==='patrol' && u.walkSpeed>0);
      const fires=G.fires;
      G.fires=[{x:u.x-45,y:u.y,floor:0,scope:'street',base:0,r:18,life:3}];
      npcIndexPeople();
      const fleeing={...u,vx:0,vy:0};
      assert.ok(npcAvoidFire(fleeing,dt),role+' must avoid a vehicle fire');
      assert.ok(Math.hypot(fleeing.vx,fleeing.vy)>0,role+' needs a finite escape velocity');
      G.fires=fires;
      npcIndexPeople();
      // 无警报时连续两次走到同一终点，再沿原路返回。
      for(let lap=0;lap<2;lap++){
        for(let i=0;i<300 && u.direction===1;i++)tick();
        const end=q.route[q.route.length-1];
        assert.ok(u.direction===-1 && Math.hypot(u.x-end.x,u.y-end.y)<4,role);
        for(let i=0;i<300 && u.direction===-1;i++)tick();
        assert.ok(u.direction===1 && Math.hypot(u.x-u.home.x,u.y-u.home.y)<4,role);
        assert.equal(p.units.length,0);
      }
    }
    setLevel(p,def.level);
    p.region.heat--;assert.ok(!PURSUIT.unlocked(role));
    p.region.heat++;assert.ok(PURSUIT.unlocked(role));
    const m=PURSUIT_ART.create(u);
    const warning=m.group.getObjectByName('pursuit-warning');
    m.update(u,dt);assert.ok(!warning.visible);
    for(let i=0;i<70 && !u.attack;i++){
      const {x,y,engaged}=u;
      tick();
      if(!engaged && u.engaged){
        const speed=role==='dog'?78:role==='police'?55:105;
        assert.ok(Math.hypot(u.x-x,u.y-y)<=speed*dt+1e-6,role+' 执勤交接帧不能再追一步');
      }
    }
    assert.equal(p.units[0],u);
    assert.equal(u.attack?.phase,'windup');
    assert.equal(HUD.fields.notice[0],def.warning);
    m.update(u,dt);
    assert.ok(warning.visible);
    assert.equal(warning.scale.x,(def.radius||def.range)/TILE);
    // 从预警起到实际命中之间逐帧检查模型和预警数据。
    for(let k=0;k<70 && !u.attack?.hit;k++){
      tick();m.update(u,dt);m.group.updateMatrixWorld(true);
      m.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),role));
    }
    assert.ok(u.attack?.hit,role);
    assert.ok(!warning.visible);
    if(role==='drone'){
      assert.equal(Capture.state(),null);
      assert.equal(p.markUntil,G.t+4);
      assert.match(HUD.fields.notice[0],/位置已暴露/);
      assert.ok(m.group.getObjectByName('patrol:searchlight').visible);
    }else{
      assert.equal(Capture.state()?.by,role);
      tick();assert.ok(u.attack.hit);
      for(const hero of HERO3.roster)assert.ok(m.holdPoint(new THREE.Vector3(),hero.id).toArray().every(Number.isFinite));
      assert.ok(Capture.rebel() && !Capture.state() && u.slipT>0);
    }
    m.dispose();
    rat.hidden=1;tick();assert.equal(p.markUntil,0);
    assert.equal(p.units.length,0);
    assert.equal(p.watch.trail.length,0);
    tick(1,false);
    G.floor=1;tick();assert.equal(PATROL3.visible(p).length,0);
    G.floor=0;tick();
    assert.equal(PATROL3.visible(p)[0],u,'切换楼层不能复制或重置执勤者');

    if(role==='drone')continue;
    // 一级时站岗也能踩滑。另开一局检查没踩中时的贴脸反应与实际抓捕。
    const resetPost=()=>{
      PURSUIT.reset();G.poops=[];
      Object.assign(rat,{hidden:0,inv:0,dashT:0,x:(q.x+dx)*TILE,y:(q.z+dz)*TILE});
      tick();
      return PATROL3.visible(G.pursuit)[0];
    };
    const pile=n=>({x:n.x,y:n.y,floor:0,type:'normal',r:20,grip:2,fromRat:true});
    const idle=resetPost();
    G.poops=[pile(idle)];
    const random=Math.random;
    try{Math.random=()=>.25;tick();}finally{Math.random=random;}
    assert.ok(idle.slipT>0 && !idle.engaged);
    assert.equal(G.poops[0].grip,1);

    const local=resetPost(),fresh=pile(local);
    poopLandedAtFeet({...fresh,drip:true});
    assert.ok(!local.provokedUntil);
    poopLandedAtFeet(fresh);
    const model=PURSUIT_ART.create(local);
    tick();model.update(local,dt);
    assert.ok(local.engaged && !PURSUIT.unlocked(role));
    assert.equal(local.recoilUntil>G.t,role==='dog','巡警立即追，警犬保留后退反应');
    assert.equal(G.pursuit.level,1);
    rat.inv=9;tick(240);
    assert.ok(!local.engaged && !G.pursuit.units.length);
    for(let i=0;i<150 && local.waypoint===0;i++)tick();
    assert.ok(local.state==='patrol' && local.waypoint===1 && local.walkSpeed>0);
    rat.inv=0;
    poopLandedAtFeet(pile(local));
    for(let k=0;k<100 && !Capture.state();k++){tick();model.update(local,dt);}
    assert.equal(Capture.state()?.by,role);
    assert.ok(Capture.rebel());
    model.dispose();
  }
  PATROL_POSTS.near=near;
  // 警察提前拦截，警犬能沿可见的气味点寻找失去视线的主角。用直路隔离寻路误差。
  PURSUIT.reset();
  const p=G.pursuit;
  Object.assign(rat,{x:58.5*TILE,y:31.5*TILE,hidden:0,inv:0,vy:0,vx:90});
  tick();
  const probe=role=>({role,x:58.5*TILE,y:26.5*TILE,home:{x:58.5*TILE,y:26.5*TILE},
    path:[],pathT:0,engaged:true,stuck:0,seed:5,vx:0,vy:0,ang:0});
  const cop=probe('police'),dog=probe('dog');
  assert.ok(PATROL3.chase(cop,p,dt,true,5*TILE) && cop.vx>0,'警察应预判横向移动');
  p.watch.trail=[{x:dog.x,y:dog.y+TILE,time:G.t}];
  assert.ok(PATROL3.chase(dog,p,dt,false,5*TILE) && dog.vy>0 && dog.state==='search');
  G.washT=6;tick();
  assert.equal(p.watch.trail.length,0);
  assert.ok(!PATROL3.chase(dog,p,dt,false,5*TILE));
  p.markUntil=G.t+4;
  assert.ok(PATROL3.chase(dog,p,dt,false,5*TILE),'报点应让附近警犬继续追踪');
  setLevel(p,6);
  const [x,z]=TIDE_SITE.axis(194,34);
  Object.assign(rat,{x:x*TILE,y:z*TILE});
  tick(75);
  assert.equal(p.units.length,0,'跑道不能因高等级召来普通增援');
  assert.equal(p.markUntil,0);

  // 警察接入 NPC 逻辑：爆炸直接炸死/脱战/尸体可见/计时重生、外圈抛飞着火倒地、起火烧死、倒地被屎埋。
  {
    const pq=near(49,40).find(post=>post.role==='police');
    assert.ok(pq,'需要一名巡逻警察岗位');
    const [dx,dz]=[[0,1],[0,-1],[1,0],[-1,0]].find(([i,j])=>
      PATROL_POSTS.walkable(pq.x+i,pq.z+j) && !isBlockedAt((pq.x+i)*TILE,(pq.z+j)*TILE,11));
    PATROL_POSTS.near=(px,pz)=>near(px,pz).filter(post=>post===pq);
    try{
      PURSUIT.reset();
      G.poops=[];G.fires=[];G.npcs=[];G.cats=[];G.owners=[];G.weather={type:'clear',wetness:0,wind:{x:0,y:0}};
      Object.assign(rat,{x:(pq.x+dx*4)*TILE,y:(pq.z+dz*4)*TILE,hidden:0,inv:9,dashT:0,
        siteY:null,deck:null,jetLift:0,vx:0,vy:0,ang:0});
      const bp=G.pursuit;
      setLevel(bp,2);
      tick(2);
      const officer=PATROL3.policeList()[0];
      assert.ok(officer && officer.role==='police','应能列出执勤警察');
      // 1. 追捕中遭遇近距爆炸 → 直接炸死、脱战、移出 units、尸体仍可见并关闭预警、到期后复活回岗
      officer.engaged=true;officer.state='chase';
      officer.attack={phase:'windup',progress:.5,x:rat.x,y:rat.y,range:51,radius:0,halfAngle:.93};
      bp.units.push(officer);
      const pm=PURSUIT_ART.create(officer);
      CX.blast(officer.x,officer.y,0,{R:120,power:1.4,ignite:false});
      assert.equal(officer.dead,true,'近距爆炸应直接炸死警察');
      assert.equal(officer.state,'dead','炸死后状态应为 dead');
      assert.equal(officer.deathKind,'blast','死因应标记为 blast');
      assert.equal(officer.engaged,false,'炸死后应立即脱战');
      assert.equal(officer.attack,null,'炸死后应取消攻击预警');
      assert.ok(!bp.units.includes(officer),'炸死后应从追捕列表移除');
      assert.ok(PATROL3.visible(bp).includes(officer),'炸死后尸体应保持可见而非瞬间消失');
      pm.update(officer,dt);
      assert.ok(!pm.group.getObjectByName('pursuit-warning').visible,'死亡警察不应显示抓捕预警圈');
      // 推进尸体冷却直至重生
      officer.deadT=.05;
      tick(4);
      assert.equal(officer.dead,false,'尸体冷却结束后警察应自动重生回岗');
      assert.equal(officer.state,'patrol','重生后应恢复巡逻');
      assert.equal(officer.deathKind,'','重生后死因标记应清空');

      // 2. 爆炸外圈冲击波 → 抛飞脱战
      officer.x=officer.home.x;officer.y=officer.home.y;
      CX.blast(officer.x+95,officer.y,0,{R:110,power:1.1,ignite:false});
      assert.ok(!!officer.launched && officer.state==='launched','爆炸外圈应把警察炸飞');
      assert.equal(officer.engaged,false,'被炸飞后不应继续追捕');
      officer.launched=null;officer.onFire=null;officer.burning=0;officer.state='patrol';officer.t=0;

      // 3. 着火 → 脱战乱跑并烧成焦尸
      assert.ok(CX.ignite(officer,{dur:0.25,src:'fire'}),'警察应能被火焰点燃');
      for(let k=0;k<15;k++){CX.update(dt);tick();}
      assert.equal(officer.dead,true,'持续燃烧后警察应被烧死');
      assert.equal(officer.deathKind,'fire','烧死后死因应为 fire');
      assert.equal(officer.charred,true,'烧死后应呈焦黑态');
      pm.update(officer,dt);
      pm.dispose();

      // 岗位仍在燃烧时，冷却到期也不能复岗。
      officer.deadT=0;
      tick();
      assert.ok(officer.dead && officer.deadT>0,'岗位还在火中，警员应推迟复岗');
      TideFire.douse(officer.home.x/TILE,0,officer.home.y/TILE,4,'street');
      officer.deadT=.01;
      tick();
      assert.ok(!officer.dead && officer.state==='patrol','灭火后应恢复巡逻');

      // 4. 滑倒后继续拉屎 → 触发屎埋状态并脱战
      officer.state='slip';officer.slipT=2.2;officer.poopHits=3;officer.headPoopHits=2;
      poopLandedAtFeet({x:officer.x,y:officer.y,floor:0,type:'normal',r:22,grip:2,fromRat:true});
      assert.equal(officer.state,'poopBuried','滑倒警察被持续拉屎应进入 poopBuried');
      assert.equal(officer.poopCoat,1,'被屎埋后应满身沾屎');
      assert.equal(officer.engaged,false,'被屎埋期间应脱离追捕');
      // 推进屎埋动画至起身（若未熏晕则愤怒起身，若熏晕则进入 poopFaint）
      officer.poopWillFaint=false;
      for(let k=0;k<130;k++)tick();
      assert.equal(officer.state,'patrol','屎埋结束后警察应重新起身');
      assert.ok(officer.provokedUntil>G.t,'屎埋起身后警察应愤怒追击');
    }finally{
      PATROL_POSTS.near=near;
    }
  }

  // 玩家跳上静止车辆车顶时，警察与无人机能透过眼高/高空视线看到玩家并守在车旁，不因贴地射线或卡车体脱战；
  // 躲到车底或车后地面时仍应被车身遮挡。
  {
    const hadContact=CONTACT3.ready;
    if(!hadContact)CONTACT3.bindLegacy();
    try{
      PURSUIT.reset();
      G.poops=[];G.fires=[];G.npcs=[];G.cats=[];G.owners=[];G.cars=[];
      const set={len:3.06,wid:1.27,roof:1.03};
      const car={active:true,type:'sedan',x:39.5,z:30.5,y:0,yaw:0,scale:1,speed:0,_d2:1,highway:false,effect:null};
      Object.assign(rat,{x:39.5*TILE,y:30.5*TILE,jumpY:set.roof,onCar:true,ride:null,
        hidden:0,inv:0,dashT:0,siteY:null,deck:null,bayTunnel:false,jetLift:0,vx:0,vy:0,ang:0});
      CONTACT3.vehicles.beginCars();
      CONTACT3.vehicles.car(car,set,0);
      const cop={role:'police',x:37.5*TILE,y:30.5*TILE,home:{x:37.5*TILE,y:30.5*TILE},
        ang:0,altitude:0,floor:0,path:[],pathT:0,engaged:true,stuck:0,seed:7,vx:0,vy:0,cooldown:0,slipT:0,attack:null,
        duty:{id:'test:car',role:'police',route:[{x:37.5*TILE,y:30.5*TILE}]}};
      const drone={role:'drone',x:37.5*TILE,y:30.5*TILE,ang:0,altitude:3.15,floor:0};
      assert.ok(PATROL3.sees(cop),'玩家站在车顶时警察应能看见');
      assert.ok(Senses.sees(cop,2*TILE,true),'增援人类追兵也应能看见车顶玩家');
      assert.ok(PATROL3.sees(drone),'无人机应能看见车顶玩家');
      const bp=G.pursuit;
      setLevel(bp,2);
      bp.map=MAP[0];
      bp.units.push(cop);
      for(let k=0;k<90;k++){
        G.t+=dt;
        CONTACT3.vehicles.beginCars();
        CONTACT3.vehicles.car(car,set,0);
        PURSUIT.update(dt,true);
      }
      assert.ok(bp.units.includes(cop),'警察看见车顶玩家并守在车旁时不应因卡车体放弃追捕');
      assert.equal(cop.state,'chase','警察守在车旁时应保持追击态');
      assert.equal(cop.attack,null,'玩家在车顶高度超过抓捕上限时不应反复空挥抓捕');
      assert.ok(bp.region.seen,'车顶玩家被警察目视时应维持区域目击状态');

      // 躲到车底地面：应被车身遮挡。
      rat.jumpY=0;rat.onCar=false;
      cop.x=37.5*TILE;cop.y=30.5*TILE;
      assert.ok(!PATROL3.sees(cop),'玩家躲在车底地面时警察视线应被车身遮挡');
      bp.watch.local=[cop];
      poopLandedAtFeet({x:cop.x,y:cop.y,floor:0,type:'normal',r:20,grip:2,fromRat:true});
      assert.ok(!cop.provokedUntil,'两米内看不见主角，即使粪便落在脚下也不能算目击');
      const victim={x:rat.x,y:rat.y};
      G.npcs=[victim];rat.bite={n:victim};
      PATROL3.witnessBite();
      assert.ok(!cop.provokedUntil,'车身遮挡时不能目击咬人');
      CONTACT3.vehicles.beginCars();
      PATROL3.witnessBite();
      assert.ok(cop.provokedUntil>G.t,'视线恢复后无需松口重咬');
      rat.bite=null;G.npcs=[];
    }finally{
      CONTACT3.vehicles.beginCars();
      rat.jumpY=0;rat.onCar=false;
      if(!hadContact)CONTACT3.clearLegacy();
    }
  }
  // 在直路上实际排便，覆盖正对、背对、侧对和三米边界。
  {
    const x=58.5*TILE,y=28.5*TILE;
    const post={id:'test:witness',role:'police',x:x/TILE,z:y/TILE,route:[{x,y},{x,y:y+TILE}]};
    Object.assign(G,{news:[],killfeed:[],foods:[],items:[],quest:null,evt:null,total:0,chain:0,hitStop:0,washT:0});
    Casebook.reset();Evidence.reset();Senses.reset();
    FX3.init(new THREE.Scene(),new THREE.PerspectiveCamera());
    PATROL_POSTS.near=()=>[post];
    try{
      for(const d of [.9,3,3.01])for(const ang of [-Math.PI/2,Math.PI/2,0]){
        PURSUIT.reset();Stains.reset();G.poops=[];resetPlayer();
        Object.assign(rat,{hero:'rat',x,y:y+d*TILE,ang,gut:80,siteY:null});
        tick();
        const [officer]=PATROL3.policeList();
        officer.x=x;officer.y=y;
        assert.ok(PATROL3.sees(officer));
        assert.ok(releasePile(0));
        assert.equal(officer.engaged,d<=3,'目击距离 '+d+' 米，主角朝向 '+ang);
        assert.equal(G.pursuit.level,1);
        tick();
        if(d<=3)assert.ok(officer.state==='chase' && officer.y>y,'目击后第一步就向主角移动');
        else assert.ok(!officer.engaged && !officer.provokedUntil);
      }
      // 同一次咬住跨过三米边界，距离按主角而非被拖的路人计算。
      G3.paused=false;
      for(const mode of ['near','drag','down','released']){
        PURSUIT.reset();Stains.reset();G.poops=[];resetPlayer();
        const victim=Object.assign(spawnNPC('walker',58,31),{floor:0,x,state:mode==='down'?'downed':'walk',
          carries:false,post:null,seatMix:0,eventNpc:null,vehicleSeat:null});
        G.npcs=[victim];
        const place=d=>{rat.x=x;rat.y=y+d*TILE;victim.y=rat.y+22;};
        place(mode==='near'?2:4);
        tick();
        const [officer]=PATROL3.policeList();
        officer.x=x;officer.y=y;
        Bite.press({kind:'npc',ref:victim},'click');
        assert.equal(rat.bite?.n,victim);
        assert.equal(officer.engaged,mode==='near','当面咬住立即追，远处咬住不追');
        if(mode!=='near'){
          if(mode==='released')Bite.drop();
          place(3.01);Bite.tick();tick();
          assert.ok(!officer.engaged);
          officer.y=y;
          place(3);Bite.tick();tick();
          if(mode==='released'){
            assert.ok(!officer.engaged,'进入视野前松口不追');
            continue;
          }
          assert.equal(rat.bite?.n,victim);
          assert.ok(officer.engaged && officer.y>y,'拖入三米时马上追捕 '+mode);
        }
        tick(3);
        assert.equal(G.pursuit.units.filter(u=>u===officer).length,1);
        Bite.drop();tick();
        assert.ok(officer.engaged && G.pursuit.level===1,'目击后松口仍会追捕');
      }
    }finally{PATROL_POSTS.near=near;}
  }
})();
