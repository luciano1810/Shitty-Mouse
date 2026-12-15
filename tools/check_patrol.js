// node tools/verify_wildlife.cjs tools/check_patrol.js
(()=>{
  'use strict';
  Object.assign(G,{t:10,running:true,over:false,inBuilding:null,inPipe:false,inHole:false,floor:0,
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
  }
  for(const [x,z] of [[22,16],[15,32],TIDE_SITE.axis(194,34),TIDE_SITE.world(18,69)]){
    assert.ok(!PATROL_POSTS.walkable(x,z) && !PATROL_POSTS.flyable(x,z),[x,z].join(','));
  }
  const setLevel=(p,n)=>{
    const tier=PURSUIT.tiers[n-1];
    Object.assign(p,{tier,level:n,loss:tier.min,next:PURSUIT.tiers[n]});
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
    setLevel(p,def.level);
    p.loss--;assert.ok(!PURSUIT.unlocked(role));
    p.loss++;assert.ok(PURSUIT.unlocked(role));
    const m=PURSUIT_ART.create(u);
    const warning=m.group.getObjectByName('pursuit-warning');
    m.update(u,dt);assert.ok(!warning.visible);
    for(let i=0;i<70 && !u.attack;i++)tick();
    assert.equal(p.units[0],u);
    assert.equal(u.attack?.phase,'windup');
    assert.equal(el('pursuitNotice').firstElementChild.textContent,def.warning);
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
      assert.equal(G3.catchState(),null);
      assert.equal(p.markUntil,G.t+4);
      assert.match(el('pursuitNotice').firstElementChild.textContent,/位置已暴露/);
      assert.ok(m.group.getObjectByName('patrol:searchlight').visible);
    }else{
      assert.equal(G3.catchState()?.by,role);
      tick();assert.ok(u.attack.hit);
      for(const hero of HERO3.roster)assert.ok(m.holdPoint(new THREE.Vector3(),hero.id).toArray().every(Number.isFinite));
      assert.ok(G3.rebel() && !G3.catchState() && u.slipT>0);
    }
    m.dispose();
    rat.hidden=1;tick();assert.equal(p.markUntil,0);
    assert.equal(p.units.length,0);
    assert.equal(p.watch.trail.length,0);
    tick(1,false);
    G.floor=1;tick();assert.equal(PATROL3.visible(p).length,0);
    G.floor=0;tick();
    assert.equal(PATROL3.visible(p)[0],u,'切换楼层不能复制或重置执勤者');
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
})();
