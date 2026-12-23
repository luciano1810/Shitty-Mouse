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
})();
