// 出生屋的实际门轴、角色移动和按键分流。室内模板另外检查反向实例。
(()=>{
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  const dt=1/60,T=TILE;
  const cupboard=MAP[0].objs.find(o=>o.src==='cabinet');
  const wardrobe=MAP[0].objs.find(o=>o.kind==='wardrobe');
  const fridge=MAP[0].objs.find(o=>o.src==='fridge');
  const src=SOURCES.find(s=>s.obj===cupboard),stock=src.stock;
  function place(o,i=0,hero='rat'){
    const anim=OldFixtures.anim(o),pivot=anim.parts[i];
    anim.set(0);
    const box=new THREE.Box3().setFromObject(pivot);
    const x=(i?box.min.x+.05:box.max.x-.05)*T;
    Object.assign(rat,{hero,ang:-Math.PI/2,x,y:(box.max.z+HERO3.get(hero).body.front+.02)*T,vx:0,vy:0});
    CONTACT3.facing(null);C3.snap();C3.update(dt);
    return anim;
  }
  const key=(down,source='keyboard')=>Tide.command(['key','KeyE',down,source]);
  function hold(o,source){
    key(true,source);
    Tide.advanceTimers(.18);Bite.tick();
    assert.ok(rat.bite?.door?.leaf.owner===o,'咬取 '+o.kind);
    assert.ok(!Bite.spring()&&!I3.busy());
  }
  function walk(y,n){
    PlayInput.movement=()=>({x:0,y});
    for(let i=0;i<n;i++){Bite.tick();moveRat(dt);}
  }
  const anim=place(cupboard);
  hold(cupboard);
  walk(0,6);walk(-1,5);
  assert.equal(anim.state(),0,'站立和顶住关着的门都不会开门');
  walk(1,15);
  const part=anim.state(0);
  assert.ok(part>.1&&part<.8,'部分拉开 '+part);
  assert.ok(anim.parts[0].rotation.y<0&&anim.parts[1].rotation.y===0);
  FocusView.update();
  assert.ok(!Tide.focus&&!Tide.prompt&&!JSON.parse(tideSnapshot()).hud.slamHint);
  ActorModels.syncWorld();
  key(false);
  assert.ok(!rat.bite&&!src.searching&&src.stock===stock);
  assert.equal(anim.state(),part);
  hold(cupboard);
  walk(1,90);
  assert.equal(anim.state(0),1);
  assert.equal(anim.state(1),0);
  walk(-1,90);
  assert.equal(anim.state(0),0);
  key(false);

  // 轻点翻找，开过的门不被短动画重置，未开过的柜子仍能播放原动画。
  place(cupboard);
  key(true);key(false);
  assert.ok(I3.state()?.target.ref===src);
  I3.update(.05);
  assert.ok(anim.state(0)>0&&anim.state(1)>0);
  I3.cancel();
  assert.ok(src.searching>0&&anim.state()===0);
  anim.set(part,0);
  Interactions.use('click');I3.update(.05);I3.cancel();
  assert.equal(anim.state(0),part);
  assert.equal(anim.state(1),0);
  src.stock=0;
  place(cupboard,1,'hamster');
  hold(cupboard,'pad');walk(1,12);
  assert.ok(anim.state(1)>0&&anim.state(0)===0);
  Tide.command(['pad_release']);
  assert.ok(!rat.bite&&!rat.bitePending);

  const coat=place(wardrobe,1,'capybara');
  hold(wardrobe);walk(1,20);
  assert.ok(coat.state(1)>0&&coat.state(0)===0);
  const door=rat.bite.door.leaf,p=door.hinge;
  CONTACT3.doorLeaves(door.ax,door.az,2);
  assert.ok(Math.abs(door.s-Math.sin(coat.parts[1].rotation.y))<1e-6);
  assert.ok(Math.abs(door.z-(door.az-p.du*door.s+p.dv*door.c))<1e-6);
  wardrobe.broken=true;Bite.tick();
  assert.ok(!rat.bite);
  const cold=place(fridge);
  hold(fridge);walk(1,12);
  assert.ok(cold.state(0)>0&&cold.state(1)===0);
  G.floor=1;Bite.tick();
  assert.ok(!rat.bite);
  G.floor=0;
  place(fridge);
  rat.y-=T;
  assert.ok(!DoorPull.find(),'从背面不能咬住门');

  // 反向房间的铰链、材质实例与碰撞共用同一门角，其他同模板家具不跟转。
  const template=OldFixtures.template('wardrobe',2,1,false);
  template.updateMatrixWorld(true);
  const room=CONTACT3.room({}),instances=new FixtureInstances();
  const owners=[0,1].map(i=>({kind:'wardrobe',x:10+4*i,y:12,w:2,h:1,flip:!i,fragments:[]}));
  for(const o of owners){
    const m=new THREE.Matrix4().makeRotationY(o.flip?Math.PI:0).setPosition(o.x+1,0,12.5);
    room.object(o,template.userData.bake.collider,o.x+1,12.5,o.flip);
    template.traverse(g=>{if(g.isMesh)instances.add(g,o,m.clone().multiply(g.matrixWorld));});
  }
  instances.finish(new THREE.Group());
  for(const o of owners)OldFixtures.bindRoom(o);
  const [a,b]=owners.map(o=>OldFixtures.anim(o));
  a.set(.7,0);
  assert.equal(a.state(1),0);assert.equal(b.state(),0);
  const leaf=[...room.bins.values()].flat().find(v=>v.owner===owners[0]&&v.hinge?.joint.index===0);
  room.collect(9,10,14,14,0,2);
  assert.ok(leaf.ax>11&&leaf.az<12.5&&leaf.z<leaf.az);
  assert.ok(owners[0].fragments.some(f=>{
    const m=fragmentBuffer(f);
    return Math.abs(m[12]-leaf.ax)<.001&&Math.abs(m[14]-leaf.az)<.001&&Math.abs(m[8]-leaf.s)<.001;
  }));
})();
