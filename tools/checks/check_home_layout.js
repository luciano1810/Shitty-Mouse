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
