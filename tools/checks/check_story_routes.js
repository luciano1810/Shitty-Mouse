// 同一套可达性供章节、任务本和地图使用。真实进楼和整栋损毁会触发场景退出与重建。
(()=>{
  tideBoot();
  const step=(...commands)=>JSON.parse(tideTick(.016,JSON.stringify(commands)));
  step(['start','home']);
  const ch=Chapter45MirrorMetro;
  const reset=()=>{
    gameOver('cat');
    assert.equal(step(['again',false]).mode,'play');
    assert.ok(!TideStory.state.interrupted&&!G.pursuit.loss&&TideStory.chapter===1);
  };
  const advance=()=>StoryKit.update(.016);
  const mirror=()=>{
    TideStory.state.chapter=4;
    TideStory.state.ch3AdFlipped=true;
    advance();
  };
  const destroy=site=>CITYBREACH.sweep(CITY3D.getBuilding(site.id));
  function visit(site){
    assert.ok(CITYGAME.enterBuilding(site.id,1));
    advance();
    const p=ch.indoorState;
    rat.x=p.mainX*TILE;rat.y=(p.mainZ+1.3)*TILE;
    assert.ok(ch.use(ch.offer()));
    CITYGAME.leaveBuilding();
    advance();
  }
  const {museum,archive,concert}=ch.SITES;
  destroy(museum);
  mirror();
  assert.deepEqual(TideStory.questList().map(q=>q.id),['ch4_archive','ch4_concert']);
  visit(archive);
  destroy(archive);
  advance();
  assert.ok(!TideStory.state.interrupted,'已完成现场不因其后损毁而撤销');
  visit(concert);
  assert.equal(ch.stage,2);
  TideStory.pinQuest('ch5_metro');
  const line=CITY3D.stationIndex.lines.get('blue');
  const repair=BAYTRACK.stationFault(line,line.stations[0]);
  repair();
  advance();
  const [goal]=TideStory.questList();
  assert.ok(BAYTRACK.hold(line)&&goal.desc.includes('地面'));
  assert.ok(BAYTRACK.served(line.stations.find(st=>st.id==='central-b')),'海湾中央站仍可换乘未停运的线路');
  assert.ok(!BAYTRACK.served(line.stations.find(st=>st.id==='north')),'新城北站只服务已停运的蓝线');
  assert.equal(CITYUI.getWaypoint().x,ch.CENTRAL_ST.x);
  assert.equal(TideStory.activeMarker().x,ch.CENTRAL_ST.x);
  CITYGAME.goto(ch.CENTRAL_ST.x-10,ch.CENTRAL_ST.z);
  advance();
  assert.ok(!ch.metroBoarded&&TideStory.pressOpen&&!TideStory.state.interrupted);
  reset();
  assert.ok(!BAYTRACK.hold(line)&&StoryRoutes.canVisit(museum));

  mirror();
  TideStory.pinQuest('ch4_archive');
  destroy(archive);advance();
  assert.ok(!TideStory.state.interrupted&&!CITYUI.getWaypoint());
  TideStory.pinQuest('ch4_concert');
  const manual=CITYUI.setWaypoint(203,118,'我的目的地');
  destroy(museum);
  const {loss,level}=G.pursuit;
  advance();
  assert.ok(TideStory.state.interrupted.reason.includes('镜湖'));
  assert.equal(TideStory.questList().length,0);
  assert.ok(!TideStory.activeMarker()&&!StoryKit.prompt()&&!TideStory.mapNote().spot);
  assert.equal(CITYUI.getWaypoint(),manual);
  assert.equal(G.pursuit.loss,loss);
  assert.equal(G.pursuit.level,level);
  assert.ok(CITYBREACH.ruined(museum.id)&&!G.over);
  const start=G.t;
  const result=step(['key','KeyW',true]);
  step(['key','KeyW',false]);
  assert.ok(result.mode==='play'&&G.t>start&&!TideStory.pressOpen);
  reset();
  destroy(Chapter3CBD.SITES.tower);
  assert.ok(!TideStory.state.interrupted,'后续章节的必需目标提前被毁，不影响当前章');
  TideStory.state.chapter=3;
  advance();
  assert.equal(TideStory.state.interrupted.chapter,3);
  reset();

  // 提前引发高额事故可以播报戒严，不能替玩家完成老城到董事会的主线。
  CITYGAME.goto(1266,316);
  Claims.record('satire','artSwap',{asset:{quote:[510000,'美术馆藏品受损']}});
  TideStory.onAction('artSwap',rat.x,rat.y,0,{camera:true,forcedWitness:true});
  G.t+=12;
  advance();
  assert.ok(TideStory.state.martialActive&&TideStory.state.timeline.some(entry=>entry.text.includes('最高级别戒严')));
  assert.ok(TideStory.chapter===1&&Chapter910SailFinale.activeStage===0&&StoryArchive.loadArchive().bestChapter<10);
  reset();

  // 没有进楼时就打穿展台，实际剧情与任务本要选同一个剩余目标。
  const cbd=Chapter3CBD,{finance,tower}=cbd.SITES;
  const knock=(site,x,z)=>{
    assert.ok(CITYDAMAGE.addFloorBreach(site.id,site.targetLevel,x,z,1.2));
    advance();
  };
  const podium=StoryRoutes.position(finance),consoleDesk=StoryRoutes.position(tower);
  knock(finance,podium.x,podium.z);
  knock(tower,consoleDesk.subX,consoleDesk.subZ);
  TideStory.state.chapter=3;
  CITYGAME.goto(cbd.PLAZA.x,cbd.PLAZA.z);
  advance();
  const host=G.npcs.find(n=>n.name==='潮湾公关副总裁');
  assert.ok(host&&cbd.use(cbd.offer()));
  assert.ok(CITYGAME.enterBuilding(finance.id,1));advance();
  assert.match(cbd.activeMarker().label,/复印机/);
  rat.x=podium.subX*TILE;rat.y=(podium.subZ+1.25)*TILE;
  assert.ok(cbd.use(cbd.offer())&&cbd.financeDone);
  CITYGAME.leaveBuilding();advance();
  const returning=G.npcs.filter(n=>n.name===host.name);
  assert.ok(returning.length===1&&returning[0]===host,'回到街面仍是同一位剪彩演员');
  assert.ok(CITYGAME.enterBuilding(tower.id,2));advance();
  assert.ok(!cbd.indoorState&&!cbd.offer(),'上一层不能再生成导播室');
  CITYGAME.leaveBuilding();advance();
  assert.ok(CITYGAME.enterBuilding(tower.id,1));advance();
  assert.match(cbd.activeMarker().label,/总控台/);
  knock(tower,consoleDesk.x,consoleDesk.z);
  assert.ok(!CITYBREACH.ruined(tower.id)&&TideStory.state.interrupted.chapter===3);
  assert.ok(!cbd.offer()&&!cbd.activeMarker()&&!cbd.indoorState);
  assert.ok(!host.eventNpc&&!WorldManager.streetActors().npcs.includes(host),'在楼里中断也从原街面移除演员');
  reset();

  // 楼板完好，舞台道具单独受损。重访保留凹陷，主台损毁仍可用复印机。
  const stageAsset=site=>CITYPARTS.dynamicSolids().find(o=>o.wreckKey===StoryRoutes.equipmentKey(site,'main'));
  TideStory.state.chapter=3;
  CITYGAME.goto(cbd.PLAZA.x,cbd.PLAZA.z);
  advance();
  assert.ok(cbd.use(cbd.offer()));
  assert.ok(CITYGAME.enterBuilding(finance.id,1));advance();
  const first=stageAsset(finance);
  assert.ok(CONTACT3.nearOwners(podium.x,0,podium.z-1.2,.12,.5).has(first),'舞台讲台在本层有实体');
  assert.ok(!CONTACT3.nearOwners(podium.x,0,podium.z+.65,.12,.5).has(first),'地毯不扩大讲台占地');
  assert.equal(CITYDAMAGE.damage(first,1,false,true),false);
  CITYGAME.leaveBuilding();advance();
  assert.ok(!CITYPARTS.dynamicSolids().includes(first));
  assert.ok(CITYGAME.enterBuilding(finance.id,1));advance();
  const again=stageAsset(finance);
  assert.ok(again!==first&&again._dented===first._dented&&Math.abs(again.box.x0-first.box.x0)<.001);
  assert.ok(CITYDAMAGE.damage(again,99,false,true));advance();
  assert.ok(!StoryRoutes.mainReady(finance)&&StoryRoutes.copyReady(finance)&&!TideStory.state.interrupted);
  assert.match(cbd.activeMarker().label,/复印机/);
  CITYGAME.leaveBuilding();advance();
  assert.ok(CITYGAME.enterBuilding(finance.id,1));advance();
  assert.ok(!stageAsset(finance),'退场再入不补造已毁设备');
  rat.x=podium.subX*TILE;rat.y=(podium.subZ+1.25)*TILE;
  assert.ok(cbd.use(cbd.offer())&&cbd.financeDone);
  assert.ok(CITYGAME.enterBuilding(tower.id,1));advance();
  assert.ok(CITYDAMAGE.damage(stageAsset(tower),99,false,true));advance();
  assert.ok(TideStory.state.interrupted.chapter===3&&!G.over&&StoryRoutes.copyReady(tower),
    '选做复印机不能代替已被毁的导播台');
  reset();
  assert.ok(StoryRoutes.mainReady(finance)&&StoryRoutes.mainReady(tower));

  // 一次真实的茶铺空投带出巡游车。旧陷阱不能替玩家完成车辆伏击。
  const arcade=Chapter2Arcade;
  function launchTour(){
    TideStory.state.chapter=2;
    arcade.startFromEastPlaza(null);
    const drop={fromRat:true,floor:0,r:20,runny:0,type:'normal',smear:0};
    const atTea={...drop,x:arcade.TEA.x*TILE,y:arcade.TEA.z*TILE};
    Stains.add({...drop,x:148*TILE,y:21.5*TILE});
    Stains.add({...atTea,airdrop:true,deckY:6});
    Stains.add({...atTea,trail:true});
    arcade.update(.016);
    assert.ok(arcade.stage===2&&!StoryKit.hasPoopNear(arcade.TEA.x,arcade.TEA.z,3.4),
      '上层空投和附属拖痕不能直接完成街面主线');
    Stains.add({...atTea,airdrop:true});
    arcade.update(.016);
    assert.equal(arcade.stage,3);
    return arcade.van;
  }
  const van=launchTour();
  const speaker=G.npcs.find(n=>n.eventNpc?.owner===van);
  assert.ok(speaker&&G.cars.includes(van));
  const following={x:van.x/TILE-6,z:van.y/TILE,y:van.deckY,yaw:van.yaw,length3:4,width3:1.7};
  const road=intersections(null,{lanes:LaneGraph,state:G});
  assert.ok(road.vehicleGap(following)<2,'路网车辆按宣传车车尾保留车距');
  const roof=TrafficContact.carSupportAt(van.x/TILE,van.y/TILE,van.deckY,2.5,-1);
  assert.equal(roof.car,van);
  const {lx,lz}=RigidSupport.local(VehicleSupport.story(van),speaker.x/TILE,speaker.deckY,speaker.y/TILE);
  assert.ok(Math.abs(lx)<.001&&Math.abs(lz+1.14)<.001,'广播员保持在移动中的货斗上');
  rat.x=van.x;rat.y=van.y+1.5*TILE;
  const initial=G.pursuit.ledger.satire.amount;
  const sabotage=arcade.offer();
  assert.ok(arcade.use(sabotage)&&!arcade.use(sabotage));
  const trap=G.poops.at(-1);
  updateMess();
  assert.ok(trap.type==='banana'&&trap.grip>0&&trap.stainSurface&&Number.isFinite(G.mess),
    '车轮下的陷阱可踩踏并参与本局环境脏污计算');
  for(let i=0;i<25;i++)arcade.update(.05);
  assert.ok(arcade.stage===4&&van.responding&&van.rest.roll>1&&speaker.deckY==null);
  assert.equal(G.pursuit.ledger.satire.amount-initial,11800);
  const box=CONTACT3.vehicles.wreckBox([],0,van);
  const stand=TrafficContact.carSupportAt(box.x,box.z,van.deckY,4,-1);
  assert.ok(stand.car===van&&Math.abs(stand.absTop-ContactMath.upperSide(box,box.x,box.z))<.001);
  reset();

  const hit=launchTour();
  const before=G.pursuit.ledger.satire.amount,x0=hit.x;
  CX.blast(hit.x-TILE,hit.y,0,{R:2*TILE,power:1,base:hit.deckY,source:{ratCrash:true}});
  assert.ok(hit.launched&&hit.crashed&&hit.burning>0);
  for(let i=0;i<40;i++){
    landVehicles(.05,crashCar);
    arcade.update(.05);
  }
  assert.ok(arcade.stage===4&&hit.x>x0&&hit.exploded&&hit.responding);
  assert.ok(Math.abs(hit.rest.x-hit.x/TILE)<.001,'残骸停在实际落点，巡游脚本不再写回');
  assert.equal(G.pursuit.ledger.satire.amount,before,'车辆事故不重复结算剧情伏击');
  assert.ok(FX3.chaosStats().blasts>0);
  reset();
  assert.ok(!G.cars.length&&!arcade.van&&!G.npcs.includes(speaker));
  const fresh=FX3.chaosStats();
  assert.equal(fresh.blasts+fresh.shock+fresh.scorch+fresh.booms+fresh.fireball,0,'重开不残留上一局爆炸、冲击波、焦痕及漫画字');

  const screen=StoryRoutes.starlight;
  assert.ok(CITYGAME.enterBuilding(screen.id,1));advance();
  const canvas=CITYGAME.current().plan.objs.find(o=>o.kind==='cinemaScreen');
  assert.ok(Chapter2Arcade.cinHallPos&&CITYDAMAGE.damage(canvas,canvas.maxHp,true,true));
  advance();
  assert.ok(!Chapter2Arcade.cinHallPos&&!Chapter2Arcade.offer());
  assert.equal(screen.hall.level,2,'首个放映厅银幕已毁，另一放映厅仍有效');
  CITYGAME.leaveBuilding();advance();
  assert.ok(CITYGAME.enterBuilding(screen.id,2));advance();
  const booth=Chapter2Arcade.cinHallPos;
  const projector=Array.from(CONTACT3.nearOwners(booth.projX,0,booth.projZ,.12,.5))
    .find(o=>o.group?.name==='story:ch2_cinema_projector');
  assert.ok(projector&&projector.box.y0>=booth.baseY-.001&&projector.contacts[0].low<.001,
    '放映机机座按室内层高碰撞，破坏保留正确的世界高度');
  rat.x=booth.projX*TILE;rat.y=(booth.projZ+1.32)*TILE;
  assert.ok(Chapter2Arcade.offer()&&CITYDAMAGE.damage(projector,99,false,true)&&Chapter2Arcade.cinDone);
  CITYGAME.leaveBuilding();advance();
  assert.ok(CITYGAME.enterBuilding(screen.id,2));advance();
  assert.ok(!Chapter2Arcade.cinHallPos&&!StoryRoutes.screenReady(booth),'破坏机台仍触发剧情，离场再进不补造');

  reset();

  const {hubs,lines}=CITY3D.stationIndex;
  const suspend=id=>{
    const l=lines.get(id);
    BAYTRACK.stationFault(l,l.stations[0])(); // 修复设备，但停运保持到下一局
  };
  const hints=()=>[TideStory.mapNote().note,TideStory.storyJournal().story,...TideStory.questList().map(q=>q.desc)].join(' ');
  const port=Chapter78PortCape.port;
  Object.assign(TideStory.state,{chapter:7,revealed:true,ch3AdFlipped:true});
  advance();
  assert.match(hints(),/海湾线.*东埠港站/);
  suspend('red');
  assert.match(hints(),/沿地面前往东埠港/);
  assert.doesNotMatch(hints(),/海湾线|红线/);
  assert.ok(BAYTRACK.served(hubs.get('tide'))&&!BAYTRACK.served(hubs.get('docks')));
  assert.match(RailGuide.airport(),/机场快线/);
  assert.doesNotMatch(RailGuide.airport(),/海湾线/);
  reset();

  Object.assign(TideStory.state,{chapter:7,revealed:true,ch3AdFlipped:true});
  advance();
  assert.ok(CITYGAME.enterBuilding(port.hotel.id,1));advance();
  const banquet=Chapter78PortCape.activeMarker();
  const view=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.035,340);
  view.position.set(banquet.x,CITYGAME.floorBaseY()+1.9,banquet.z+4);
  view.updateMatrixWorld(true);
  const mark=storyTarget(view);
  assert.ok(mark.destroy&&Math.abs(mark.sy-innerHeight*.5)<.1,'东港酒店二楼目标只加一次楼层高度');
  CITYGAME.leaveBuilding();advance();
  for(const site of [port.crab,port.cryo]){
    assert.ok(CITYGAME.enterBuilding(site.id,0));advance();
    const target=Chapter78PortCape.activeMarker();
    rat.x=target.x*TILE;rat.y=target.z*TILE;
    assert.ok(Chapter78PortCape.use(Chapter78PortCape.offer()));
    CITYGAME.leaveBuilding();advance();
  }
  assert.match(hints(),/换乘 B 中央线到青岬站/);
  suspend('blue');
  assert.match(hints(),/沿地面前往清岬湿地公园/);
  assert.doesNotMatch(hints(),/南北线|中央线/);
  assert.match(StoryRoutes.trips.central.text,/G 南北线到西关站，换乘 R 海湾线到海湾中央站/);
  reset();

  Object.assign(TideStory.state,{chapter:10,ch3AdFlipped:true});
  Chapter910SailFinale.update(.016);
  assert.match(hints(),/换乘 R 海湾线到白帆站/);
  suspend('red');
  assert.match(hints(),/沿地面前往白帆岛/);
  assert.doesNotMatch(hints(),/海湾线|红线/);
  // 直接抵达导播室时，室外现场还没创建，也能通过备用路线完成直播。
  const finale=Chapter910SailFinale;
  assert.ok(CITYGAME.enterBuilding(finale.sites.starbank.id,1));
  finale.update(.016);
  const broadcast=finale.activeMarker();
  rat.x=broadcast.x*TILE;rat.y=broadcast.z*TILE;
  assert.ok(finale.use(finale.offer())&&finale.tankDone);
  reset();

  TideStory.state.chapter=11;
  const airport=()=>TideStory.questList().find(q=>q.id==='ch10_airport').desc;
  assert.match(airport(),/海湾线到帆影码头站，换乘 A 机场快线到白帆机场站/);
  assert.match(TideStory.mapNote().note,/换乘 A 机场快线/);
  suspend('airport');
  assert.match(airport(),/沿地面前往白帆机场/);
  assert.doesNotMatch(hints(),/机场快线/);
  assert.match(TideStory.questList().find(q=>q.id==='ch10_marina').desc,/从白帆站乘 R 海湾线 1 站到帆影码头站/);
  assert.equal(RailGuide.board('marina'),'R');
  reset();
  assert.match(StoryRoutes.trips.airport.text,/换乘 A 机场快线/);
  BAYRAIL.collapseHubEntry(hubs.get('mirror'));
  assert.ok(!BAYTRACK.hold(line)&&ch.groundRoute()&&!BAYTRACK.served(hubs.get('mirror')));
  assert.match(StoryRoutes.trips.central.text,/中央线 2 站到海湾中央站/);

})();
