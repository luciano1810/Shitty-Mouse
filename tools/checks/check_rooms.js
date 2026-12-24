// 同一局内实际装卸楼层。旧模型必须已释放，原来的乘客、库存和损毁仍属于本层。
(()=>{
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  CityTime.setHour(10);
  const van=DistrictPlay.props().find(o=>o.kind==='newsVan');
  const reporter=van.npcs[0];
  const enter=(id,level=0)=>{
    assert.ok(CITYGAME.enterBuilding(id,level),id+' '+level);
    return CITYGAME.current();
  };
  const houses=CITY3D.allBuildings.filter(b=>b.kind==='house'&&b.floorCount===2);
  let room;
  for(const h of houses){
    for(const f of h.floors){
      if(f.program!=='apartment')continue;
      const current=enter(h.id,f.level);
      if(G.cats.length&&current.citySources.length>=2){room=current;break;}
    }
    if(room)break;
  }
  assert.ok(room,'有家猫和两处库存的住宅');
  const {building,level}=room,cat=G.cats[0],owner=G.owner;
  const [stock,remove]=room.citySources;
  const before=stock.stock;
  const pos=nearestFreeSpot(stock.x,stock.y,0);
  rat.x=pos.x;rat.y=pos.y;
  for(let i=0;i<8&&stock.stock===before;i++)finishSearch(stock);
  assert.equal(stock.stock,before-1);
  const food=G.foods.at(-1);
  const stain=Stains.add({x:pos.x,y:pos.y,floor:0,type:'normal',r:23,grip:2,slipLife:20,runny:0,fromRat:true});
  assert.ok(CITYDAMAGE.damage(remove.obj,99,false,true));
  const fire=TideFire.light({x:pos.x/TILE,z:pos.y/TILE,base:CITYGAME.floorBaseY(),scope:WorldManager.layer()},14,false);
  assert.ok(fire);
  const terminal=TIDE_SITE.terminal.id;
  const t1=enter(terminal,1);
  const traveler=G.npcs.find(n=>n.tripT1?.seat);
  const trip=traveler.tripT1;
  const aircraft=TIDE_STRUCTURE.airframe(trip.gate);
  Passengers.board(traveler,aircraft,trip.seat);
  traveler.post={type:'sit',seat:trip.seat};
  trip.index=trip.path.length;trip.seat.occupied=true;
  const marina=TIDE_MARINA_FORM.id;
  const port=enter(marina);
  const [paneKey,pane]=[...port.plan.panels].find(([,p])=>p.fragments.some(f=>f.geometry?.name==='glider'));
  const atPane=plan=>CONTACT3.roomBlocked(plan,pane.tx+.5,pane.tz+.5,.08);
  assert.ok(atPane(port.plan)&&CITYDAMAGE.roomWall(pane.tx,pane.tz,9));
  assert.ok(!atPane(port.plan)&&pane.fragments.every(f=>!fragmentBuffer(f).some(Boolean)),
    '橱窗、把手和玻璃隔断跟着同一格退场');
  Encounters.update(.016);
  const gathering=WorldEncounters.debugSpawn('indoor_boss_ppt',{x:rat.x+6*TILE,y:rat.y});
  const audience=G.npcs;
  assert.ok(gathering.mesh.parent&&gathering.npcs.length&&gathering.npcs.every(n=>audience.includes(n)));
  const passenger=G.npcs.find(n=>n.dailyRole==='passenger'&&n.post?.seat?.marina);
  assert.ok(passenger,'帆影汇候船旅客');
  assert.ok(CITYDAMAGE.damage(port.citySources[0].obj,99,false,true));
  const revisit=()=>enter(building.id,level);
  assert.ok(revisit().built===room.built,'别栋家具损坏不会清空住宅缓存');
  assert.ok(!gathering.mesh.parent&&gathering.npcs.every(n=>!audience.includes(n)),'换层前清理临时角色和模型');
  assert.ok(!ItemStore.registered(remove)&&stock.stock===before-1);
  const others=houses.filter(b=>b!==building).slice(0,13);
  for(const h of others)enter(h.id);
  const fresh=revisit();
  assert.ok(fresh.built!==room.built&&fresh.plan!==room.plan,'超过十二层必须重建模型');
  assert.ok(G.cats.length===1&&G.cats[0]===cat&&G.owner===owner,'原住户和猫只恢复一次');
  assert.ok(G.foods.includes(food)&&G.fires.includes(fire)&&G.poops.includes(stain),'现场掉落、火焰及污迹');
  assert.ok(fresh.plan.objs.includes(stock.obj)&&stock.obj!==room.plan.slots[stock.slot]&&
    ItemStore.searchable(stock)&&stock.stock===before-1&&SOURCES.filter(s=>s.key===stock.key).length===1);
  assert.ok(fresh.plan.slots[remove.slot].broken&&!SOURCES.some(s=>s.key===remove.key));
  const hall=enter(marina);
  assert.ok(!hall.plan.panels.has(paneKey)&&!atPane(hall.plan),'重建后橱窗和碰撞体不得重生');
  assert.ok(hall.built!==port.built&&G.npcs.filter(n=>n===passenger).length===1);
  const bench=passenger.post.seat.obj;
  assert.ok(hall.plan.objs.includes(bench)&&!npcSeatBroken(passenger));
  assert.ok(CITYDAMAGE.damage(bench,99,false,true)&&npcSeatBroken(passenger),'同一名乘客响应重建后的长椅损毁');
  const departure=enter(terminal,1);
  assert.ok(departure.built!==t1.built&&G.npcs.filter(n=>n===traveler).length===1);
  const car=departure.built.group.getObjectByName('ci3:lift-shell');
  assert.ok(car&&!car.visible&&departure.built.group.getObjectByName('T1 · 交通核心').visible,
    '机场活动轿厢应替换固定层门，保留两座楼梯');
  assert.ok([trip.desk,trip.reader,trip.seat].every(o=>departure.plan.objs.includes(o)));
  assert.ok(trip.seat.occupied&&traveler.post.seat===trip.seat&&traveler.vehicleSeat.seat===trip.seat&&
    Passengers.riding(traveler)===aircraft,'旅客的岗位、行程与车辆共用新座椅');
  TIDE_PASSENGERS.leave(traveler);
  assert.ok(!traveler.vehicleSeat&&!trip.seat.occupied);
  CITYGAME.leaveBuilding();
  Encounters.update(.016);
  assert.ok(DistrictPlay.props().includes(van)&&G.npcs.filter(n=>n===reporter).length===1,
    '来回换层后同一辆直播车、同一位记者留在原街区');
})();
