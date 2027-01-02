// 用同一批街面实体反复进出普通楼，检查整个父节点链和送往物理宿主的名单。
(()=>{
  'use strict';
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  Tide.strictVerify=true;
  const b=CITY3D.getBuilding('bld-downtown-008');
  CITYGAME.goto(b.entrance.x,b.entrance.y);
  const {cx,cz,nx,nz}=BuildingDoors.threshold(b);
  const x=cx+1.6*nx,z=cz+1.6*nz;
  const bike=DeliveryTraffic.spawn({x:x*TILE,y:z*TILE,yaw:Math.atan2(nz,-nx),brand:'yellow'});
  const van=DistrictPlay.props().find(p=>p.kind==='newsVan');
  const trolley=TideDynamics.spawn('street-view/trolley','trolley',x+.6,0,z,'street');
  const food=ItemStore.dropFood({x:bike.x,y:bike.y,type:'cheese',floor:0,deckY:.72});
  function visible(node){
    while(node?.visible&&node!==R3.scene)node=node.parent;
    return node===R3.scene;
  }
  function refresh(){
    DeliveryTraffic.update(.016);
    Encounters.update(.016);
    ActorModels.syncWorld();
  }
  function lobby(){
    assert.ok(CITYGAME.enterBuilding(b,0));
    rat.x=(cx-.65*nx)*TILE;
    rat.y=(cz-.65*nz)*TILE;
    CITYGAME.openLobbyDoor();
    refresh();
    assert.ok(visible(bike.mesh)&&visible(ActorModels.tracked.npcs.get(bike.rider)?.group),'门外骑手和车应同时可见');
    assert.equal(Passengers.riding(bike.rider),bike);
    assert.ok(!DeliveryTraffic.offer()&&!G.npcs.includes(bike.rider),'门外骑手不进入室内互动名单');
    assert.ok(visible(van.mesh),'常驻采访车不应因进楼被隐藏');
    const group=ActorModels.tracked.foods.get(food)?.group;
    assert.ok(visible(group)&&!G.foods.includes(food),'门外食物仅供绘制');
    assert.ok(Math.abs(group.position.y-food.deckY)<.001,'附着物保留街面承载高度');
    const msg=TideDynamics.snapshot();
    assert.ok(msg.cargoViews.some(row=>row[0]===trolley.id)&&!msg.dynamic.some(row=>row[0]===trolley.id),
      '门外手推车只提交外观，不在室内求解');
  }
  lobby();
  assert.ok(CITYGAME.enterBuilding(b,1));
  refresh();
  assert.ok(!visible(bike.mesh)&&!visible(van.mesh)&&!visible(ActorModels.tracked.foods.get(food)?.group));
  assert.ok(!TideDynamics.snapshot().cargoViews?.some(row=>row[0]===trolley.id));
  lobby();
  CITYGAME.leaveBuilding();
  DeliveryTraffic.update(0);
  assert.ok(visible(bike.mesh)&&G.npcs.includes(bike.rider)&&G.foods.includes(food),'出楼仍是原来的街面实体');

  // 腾空的角色离玩家超过 10 米。镜头暂时转开不能销毁关节、回来再撞一次。
  const actor=Object.assign(spawnNPC('walker',15,23),{
    x:rat.x+11*TILE,y:rat.y,floor:0,deckY:WorldManager.playerBase(),state:'launched',
    launched:{z:4,vx:0,vy:0,vz:0,rot:0,spin:4,t:.5},seatMix:0,vehicleSeat:null
  });
  G.npcs.push(actor);
  ActorModels.syncWorld();
  for(const [n,m] of ActorModels.tracked.npcs)if(n.vehicleSeat?.vehicle?.bus&&m.group.visible)
    assert.ok(Number.isFinite(m.group.position.y)&&Number.isFinite(m.group.quaternion.w),'出楼首帧的公交乘客应已有车身姿态');
  const model=ActorModels.tracked.npcs.get(actor);
  const packet=TideDynamics.snapshot().dolls.find(row=>row.id===model.doll.id);
  const hip=new THREE.Vector3(...packet.origin);
  hip.y+=packet.parts[0][5];
  const frame=[...hip.toArray(),...packet.parts.flatMap(()=>[0,0,0,1])];
  Tide.strictVerify=false;
  const inView=CL3.inView;
  try{
    CL3.inView=()=>false;
    for(let i=0;i<6;i++){
      Tide.command(['jolt',[],[],'street',[[packet.id,frame]]]);
      ActorModels.syncWorld();
      assert.ok(visible(model.group)&&model.doll.id===packet.id,'转开镜头时仍应沿用同一个布娃娃');
      assert.ok(TideDynamics.snapshot().dolls.some(row=>row.id===packet.id&&!row.parts));
    }
    assert.ok(model.group._cullSphere.center.distanceTo(hip)<.01,'高空翻滚时裁剪中心应跟随髋部');
  }finally{CL3.inView=inView;}

  function focusOnPlayer(){
    const h=WorldManager.groundAt(rat.x,rat.y);
    R3.camera.position.set(rat.x/TILE,h+1.5,rat.y/TILE+3);
    R3.camera.lookAt(rat.x/TILE,h+.25,rat.y/TILE);
    R3.camera.updateMatrixWorld(true);
  }
  focusOnPlayer();
  const casualty={x:rat.x,y:rat.y,dead:true,deadT:0,reserve:true};
  PATROL3.respawn(casualty);
  assert.ok(casualty.deadT>0,'镜头内的增援警察不能直接移除');
  assert.ok(CITYGAME.enterBuilding(b,0));
  focusOnPlayer();
  Object.assign(casualty,{x:rat.x,y:rat.y,deadT:0,eventTemp:true});
  npcRespawn(casualty);
  assert.ok(casualty.deadT>0,'室内也应等到镜头移开再回收');
})();
