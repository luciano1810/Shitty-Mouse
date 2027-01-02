// 出生屋实景碰撞。开门、靠栏、起跳和落地均通过玩法入口推进。
(()=>{
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  const T=TILE,dt=1/60;
  const table=MAP[0].objs.find(o=>o.src==='coffee');
  const tray=fixtureCenter(table),source=SOURCES.find(s=>s.obj===table);
  assert.equal(source.x,tray.x*T);
  assert.equal(source.y,tray.z*T);
  const fruit=TideDynamics.nearProps(tray.x,0,tray.z,.13,'street');
  for(const kind of ['apple','orange'])assert.ok(fruit.some(o=>o.kind===kind),kind);
  const free=(x,z,r=.33)=>assert.ok(!CONTACT3.blocked(x*T,z*T,r*T,0,.2),
    '通道被挡 '+[x-HOUSE.dx,z-HOUSE.dy]);
  free(rat.x/T,rat.y/T,.45);
  for(let z=12.2;z<=14.7;z+=.1)free(HX(19),HY(z));
  assert.equal(MAP[0].objs.find(o=>o.x===HX(15)&&o.y===HY(14)).floorCh,',');
  Pranks.update(dt);
  const {path}=Pranks.robot();
  for(const [i,a] of path.entries()){
    const b=path[(i+1)%path.length],n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(.08*T));
    for(let k=0;k<n;k++)free((a.x+(b.x-a.x)*k/n)/T,(a.y+(b.y-a.y)*k/n)/T);
  }

  // Every leaf shields the entire opening. Sliding it away must take its
  // shadow with it, including when the leaf sits outside the camera frustum.
  const groups=[];
  R3.scene.traverse(o=>{if(o.name?.startsWith('home-door-'))groups.push(o);});
  assert.equal(groups.length,HomeDoors.levels.flat().length);
  for(const g of groups){
    const [frame,...leaves]=g.children;
    assert.ok(frame.castShadow);
    for(const leaf of leaves){
      const shade=leaf.children.find(c=>c._shadowOnly);
      assert.ok(shade?.castShadow);
      shade.geometry.computeBoundingBox();
      const box=shade.geometry.boundingBox;
      assert.ok(box.max.x>=.5&&box.min.x<=-.5&&box.min.y+leaf.position.y<=0);
    }
  }
  // 从起居室经过南廊到楼梯和卧室，无需穿过卫浴。门洞按实际交互开启。
  function enter(x,z,u,v){
    Object.assign(rat,{x:HX(x)*T,y:HY(z)*T,ang:Math.atan2(v-z,u-x)});
    const t=HomeDoors.offer();
    assert.ok(t&&t.ref.x===HX(u)&&t.ref.z===HY(v),'门洞 '+[u,v]);
    assert.ok(CONTACT3.blocked(HX(u)*T,HY(v)*T,.23*T,0));
    assert.ok(HomeDoors.use(t));
    HomeDoors.advance(.4);
  }
  enter(13.7,14,12.5,14);
  enter(6,9.7,6,8.5);
  for(let x=6;x<=13.7;x+=.1)free(HX(x),HY(14),.39);
  for(let z=4.5;z<=14;z+=.1)free(HX(6),HY(z),.39);
  const stairs=OldStairs.shape(MAP[0].objs.find(o=>o.kind==='stairs'));
  for(let x=stairs.x;x<HX(6);x+=.1)free(x,stairs.z-.66,.36);
  assert.ok(stairs.rise/(2*stairs.flight)<.6&&stairs.width>1.25);
  // 用连续的水平速度走完整条折返路线。中间段保持半层高度，不能横穿中柱。
  function travel(dx,dz){
    const frames=Math.ceil(Math.hypot(dx,dz)/.046);
    rat.vx=dx*T/(frames*dt);rat.vy=dz*T/(frames*dt);
    rat.ang=Math.atan2(dz,dx);
    for(let i=0;i<frames;i++)OLDSTAIRS3.move(dt);
    rat.vx=rat.vy=0;
  }
  for(const {id} of HERO3.roster){
    const a=stairs;
    Object.assign(rat,{hero:id,x:a.x*T,y:(a.z-.08)*T});
    travel(0,1);
    assert.ok(rat.stairway?.y>0&&rat.stairway.y<a.rise/2);
    travel(-a.width,0);
    assert.ok(rat.x/T>a.mid,'不能从第一跑横穿到第二跑');
    travel(a.x-rat.x/T,0);
    travel(0,-1);
    assert.ok(!rat.stairway&&!G.floor,'中途折返');
    for(const floor of [0,1]){
      const from=floor?a.topX:a.x,to=floor?a.x:a.topX;
      Object.assign(rat,{x:from*T,y:(a.z-.08)*T});
      travel(0,a.flight+.08+a.radius);
      assert.equal(rat.stairway?.y,a.rise/2,id+' 到达半层平台');
      travel(to-from,0);
      assert.equal(rat.stairway?.y,a.rise/2,id+' 平台转弯');
      travel(0,-a.flight-.08-a.radius);
      assert.ok(!rat.stairway&&G.floor===1-floor&&Math.abs(rat.x/T-to)<.02,id+' 到达另一层');
    }
  }
  assert.ok(CONTACT3.blocked(HX(10)*T,HY(12.5)*T,.22*T,0));
  enter(6.2,11,7.5,11);
  for(let x=6;x<=10.5;x+=.1)free(HX(x),HY(11),.36);
  enter(18,9.7,18,8.5);
  for(let z=6.4;z<=11;z+=.1)free(HX(18),HY(z),.38);
  const pot=G.items.find(it=>it.id==='pot'&&!it.city);
  assert.ok(ActorModels.itemLift.get(pot)>.85,'汤锅留在岛台上');
  const edge=OldTownBuildings.home.x1;
  assert.equal(edge,HX(26));
  for(let x=edge;x<HX(33);x++)for(let z=HY(1);z<HY(18);z++){
    assert.notEqual(MAP[0].grid[z][x],'#');
    assert.equal(W3.ceilingAt(x+.5,z+.5,0),Infinity);
    assert.ok(!W3.roofAt(x+.5,z+.5)&&!loftSupports(x+.5,z+.5));
  }
  Object.assign(rat,{x:HX(24.55)*T,y:HY(11)*T,ang:0});
  const door=HomeDoors.offer();
  assert.equal(door.ref.x,edge-.5);
  assert.ok(CONTACT3.blocked(door.ref.x*T,rat.y,.25*T,0));
  assert.ok(HomeDoors.use(door));
  HomeDoors.advance(.4);
  for(let x=24.55;x<=33.5;x+=.1)free(HX(x),HY(11),.45);
  for(let z=11;z<=17;z+=.1)free(HX(27),HY(z),.45);

  switchFloor(1);
  // Reach both work rooms without opening the bedroom or crossing the terrace.
  for(const u of [6,14]){
    Object.assign(rat,{x:HX(u)*T,y:HY(9.5)*T,ang:-Math.PI/2});
    const t=HomeDoors.offer();
    assert.ok(t&&HomeDoors.use(t));
    HomeDoors.advance(.4);
    for(let z=7;z<=11.5;z+=.1)assert.ok(!CONTACT3.blocked(HX(u)*T,HY(z)*T,.42*T,1));
  }
  for(let x=5.5;x<=14;x+=.1)assert.ok(!CONTACT3.blocked(HX(x)*T,HY(11.5)*T,.42*T,1));
  assert.ok(CONTACT3.blocked(HX(15.5)*T,HY(12)*T,.24*T,1));
  assert.ok(ActorModels.itemLift.get(G.items.find(it=>it.id==='can2'&&!it.city))>FLOOR1_Y+.39);

  for(const {id} of HERO3.roster)for(const east of [true,false]){
    const side=id+(east?' 东栏':' 南栏');
    switchFloor(1);
    playerSupport();
    Object.assign(rat,{hero:id,x:(east?edge-2:HX(22.5))*T,y:(TERRACE.r0+.55)*T,
      ang:east?0:Math.PI/2,vx:0,vy:0,jumpY:0,jumpVy:0,stamina:90});
    PlayInput.movement=()=>east?{x:1,y:0}:{x:0,y:1};
    for(let i=0;i<24&&G.floor;i++)moveRat(dt);
    assert.ok(G.floor===1&&!G.fall,side+' 步行不能穿栏');
    assert.ok(tryJump(),side);
    for(let i=0;i<55&&G.floor;i++)moveRat(dt);
    assert.ok(G.floor===0&&G.fall?.height>FLOOR1_Y,side+' 跳出露台 '+[rat.x/T,rat.y/T,rat.jumpY]);
    for(let i=0;i<100&&G.fall;i++)updateFall(dt);
    assert.ok(!G.over&&!G.fall&&!rat.jumpY,side+' 正常落地');
    if(east){
      assert.ok(rat.x/T>edge&&rat.x/T<HX(29)&&rat.y/T<TERRACE.r1+1,side);
      free(rat.x/T,rat.y/T,.45);
    }else assert.ok(isRoadPoint(rat.x,rat.y),side);
  }
})();
