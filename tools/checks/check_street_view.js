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
})();
