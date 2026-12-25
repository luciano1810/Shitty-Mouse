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
    rat.x=p.mainX*TILE;rat.y=p.mainZ*TILE;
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

  // 没有进楼时就打穿展台，实际剧情与任务本要选同一个剩余目标。
  reset();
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
  assert.ok(cbd.use(cbd.offer()));
  assert.ok(CITYGAME.enterBuilding(finance.id,1));advance();
  assert.match(cbd.activeMarker().label,/复印机/);
  rat.x=podium.subX*TILE;rat.y=podium.subZ*TILE;
  assert.ok(cbd.use(cbd.offer())&&cbd.financeDone);
  CITYGAME.leaveBuilding();advance();
  assert.ok(CITYGAME.enterBuilding(tower.id,2));advance();
  assert.ok(!cbd.indoorState&&!cbd.offer(),'上一层不能再生成导播室');
  CITYGAME.leaveBuilding();advance();
  assert.ok(CITYGAME.enterBuilding(tower.id,1));advance();
  assert.match(cbd.activeMarker().label,/总控台/);
  knock(tower,consoleDesk.x,consoleDesk.z);
  assert.ok(!CITYBREACH.ruined(tower.id)&&TideStory.state.interrupted.chapter===3);
  assert.ok(!cbd.offer()&&!cbd.activeMarker()&&!cbd.indoorState);
  reset();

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
  rat.x=booth.projX*TILE;rat.y=booth.projZ*TILE;
  assert.ok(Chapter2Arcade.use(Chapter2Arcade.offer())&&Chapter2Arcade.cinDone);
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
