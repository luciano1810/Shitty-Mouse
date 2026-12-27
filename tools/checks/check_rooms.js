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
  // 真实 T1 行程在安检和入座时遇火。
  {
    const passenger=G.npcs.find(p=>p.tripT1?.seat);
    assert.ok(passenger,'T1 应有带座位行程的旅客');
    const q=passenger.tripT1,seat=q.seat,base=CITYGAME.floorBaseY();
    // 1. 闸口放行检查：火点在旅客脚下同帧出现时拒绝放行
    q.ticket=q.gate;q.screened=true;q.verified=true;
    const gx=TIDE_SITE.terminal.x0+q.lane,gz=TIDE_SITE.terminal.y0+21.5;
    passenger.x=gx*TILE;passenger.y=gz*TILE;passenger.state='walk';
    assert.ok(TIDE_PASSENGERS.request(null,q.lane,21.5),'未起火时闸口应能放行');
    const f1={x:passenger.x,y:passenger.y,base,scope:WorldManager.layer(),r:24,life:5};
    G.fires.push(f1);
    assert.equal(TIDE_PASSENGERS.request(null,q.lane,21.5),false,'脚下起火的旅客不能触发安检闸口');
    G.fires.pop();
    // 2. 正在入座中途同帧起火：应立即离开座位并清零 seatMix
    const sx=TILE*TIDE_T1.aisleSeat(seat),sy=TILE*(seat.y+.499);
    passenger.x=sx;passenger.y=sy;passenger.seatMix=.6;
    q.index=q.path.length;
    Passengers.board(passenger,TIDE_STRUCTURE.airframe(q.gate),seat);
    passenger.post={type:'sit',seat};
    seat.occupied=true;
    const f2={x:sx,y:sy,base,scope:WorldManager.layer(),r:24,life:5};
    G.fires.push(f2);
    const keep=TIDE_PASSENGERS.move(passenger,.03,false);
    G.fires.pop();
    assert.equal(keep,false,'入座途中起火应撤出旅客行程');
    assert.equal(passenger.seatMix,0,'撤出后 seatMix 应清零');
    assert.equal(seat.occupied,false,'撤出后原座位应释放');
    assert.ok(!passenger.vehicleSeat&&!passenger.tripT1);
  }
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
  const passenger=G.npcs.find(n=>n.dailyRole==='passenger'&&n.post?.seat?.publicSeat&&n.post.seat.obj?.marinaService==='wait');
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

  // C05: 新湾城 4F 办公层工位/座椅/库存/火源/破损物同时变化并在超过 12 份缓存淘汰后重入仍保持关联。
  {
    const nb=enter('xinwancheng',5);
    const nbSrc=nb.citySources[0];
    assert.ok(nbSrc,'新湾城 4F 应有可翻找工位库存');
    const nbBefore=nbSrc.stock;
    const nbSpot=nearestFreeSpot(nbSrc.x,nbSrc.y,0);
    rat.x=nbSpot.x;rat.y=nbSpot.y;
    for(let i=0;i<8&&nbSrc.stock===nbBefore;i++)finishSearch(nbSrc);
    assert.equal(nbSrc.stock,nbBefore-1);
    const nbBreak=nb.citySources[1]?.obj;
    assert.ok(nbBreak&&CITYDAMAGE.damage(nbBreak,99,false,true));
    const nbFire=TideFire.light({x:nbSpot.x/TILE,z:nbSpot.y/TILE,base:CITYGAME.floorBaseY(),scope:WorldManager.layer()},14,false);
    assert.ok(nbFire);
    const nbStaff=G.npcs.slice();
    assert.ok(nbStaff.length,'办公层应有常驻人员');
    // 淘汰缓存（含新湾城 4F）
    for(const h of houses.slice(0,13))enter(h.id);
    const nbAgain=enter('xinwancheng',5);
    assert.ok(nbAgain.built!==nb.built,'新湾城缓存应已淘汰重建');
    assert.ok(G.fires.includes(nbFire),'新湾城重入后火焰保留');
    assert.equal(nbAgain.citySources.find(s=>s.key===nbSrc.key)?.stock,nbBefore-1,'新湾城重入后库存保留');
    assert.ok(!nbAgain.citySources.some(s=>s.slot===nbBreak.roomSlot),'新湾城重入后已毁工位不恢复为可翻找源');
    assert.equal(G.npcs.length,nbStaff.length);
    for(const n of nbStaff){
      assert.ok(G.npcs.includes(n),'新湾城重入后应保留原来的人员');
      for(const obj of [n.post?.ref,n.post?.fixture,n.post?.seat?.obj,n.post?.home?.ref]){
        if(obj?.roomSlot!=null)assert.strictEqual(obj,nbAgain.plan.slots[obj.roomSlot]);
      }
    }
    CITYGAME.leaveBuilding();
  }

  // 用实际房间、摄像机和调度时钟等待自然出现，避免只验证强制布置的现场。
  const sites=CITY3D.allBuildings.filter(b=>b.production==='standard'&&b.enterable!==false&&
    b.floors?.length&&indoorRoomKind({building:b,level:0})&&!StoryRoutes.reserved(b))
    .sort((a,b)=>b.w*b.d-a.w*a.d);
  let seen=0;
  for(const site of sites.slice(0,16)){
    enter(site.id);
    C3.snap();
    const start=G.t;
    for(let i=0;i<100;i++){
      G.t+=.2;
      Encounters.update(.2);
      const ev=WorldEncounters.active();
      if(!ev)continue;
      assert.ok(ev.born>=start+6&&ev.mesh.parent,'入室等待时间不可跳过');
      const cast=G.npcs;
      assert.ok(ev.npcs.every(n=>cast.includes(n)));
      CITYGAME.leaveBuilding();
      assert.ok(ev._removed&&!ev.mesh.parent&&ev.npcs.every(n=>!cast.includes(n)));
      assert.ok(!Interactions.valid({kind:'worldEncounter',ref:ev}));
      assert.ok(!ev.part||!CITYPARTS.dynamicSolids().includes(ev.part));
      seen++;
      break;
    }
    if(G.inBuilding)CITYGAME.leaveBuilding();
    if(seen===2)break;
  }
  assert.equal(seen,2,'自然调度至少两个不同室内现场');

  // 直接进楼也要移交已在门外显示的模型，否则同层会留下两套家具和碰撞。
  const waiting=enter(marina);
  CITYGAME.goto(1289,623);
  TIDE_MARINA.step(1/60);
  assert.equal(TIDE_MARINA.stats().preview,0);
  assert.ok(enter(marina).built===waiting.built&&TIDE_MARINA.stats().preview==null,'帆影汇移交首层');
  TIDE_FRAME.start();
  TIDE_AIRPORT.step(1/60);
  const outside=TIDE_AIRPORT.preview();
  assert.ok(outside,'T1 入口预览');
  assert.ok(enter(terminal,outside.level).built===outside.built&&!TIDE_AIRPORT.preview(),'T1 移交同一层');
  assert.ok(!outside.wrap.parent,'T1 室外坐标架已卸下');
})();
