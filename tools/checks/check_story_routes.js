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
  assert.match(TideStory.questList().find(q=>q.id==='ch4_concert').desc,/音乐厅口/);
  visit(archive);
  destroy(archive);
  advance();
  assert.ok(!TideStory.state.interrupted,'已完成现场不因其后损毁而撤销');
  visit(concert);
  assert.equal(ch.stage,2);
  TideStory.pinQuest('ch5_metro');
  const music=CITY3D.stationIndex.hubs.get('mirror').branches.music;
  assert.equal(CITYUI.getWaypoint().x,music.entrance.x+.5,'音乐厅散场后指向最近开放的镜湖站入口');
  const line=CITY3D.stationIndex.lines.get('blue');
  BAYTRACK.stationFault(line,line.stations[0]);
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
  const knock=(site,x,z,radius=1.2)=>{
    assert.ok(CITYDAMAGE.addFloorBreach(site.id,site.targetLevel,x,z,radius));
    advance();
  };
  const podium=StoryRoutes.position(finance),consoleDesk=StoryRoutes.position(tower);
  knock(finance,podium.x,podium.z);
  // 只击穿复印机所在格，保留紧邻的导播室西门。
  knock(tower,consoleDesk.subX,consoleDesk.subZ,.6);
  assert.ok(!StoryRoutes.copyReady(tower)&&StoryRoutes.mainReady(tower));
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
  const stageAsset=site=>{
    const key=StoryRoutes.equipmentKey(site,'main');
    return (site===finance?CITYGAME.current().plan.objs:CITYPARTS.dynamicSolids()).find(o=>o.wreckKey===key&&!o.broken);
  };
  TideStory.state.chapter=3;
  CITYGAME.goto(cbd.PLAZA.x,cbd.PLAZA.z);
  advance();
  assert.ok(cbd.use(cbd.offer()));
  assert.ok(CITYGAME.enterBuilding(finance.id,1));advance();
  const first=stageAsset(finance);
  assert.ok(CONTACT3.nearOwners(podium.x,.5,podium.z-.4,.12,.5).has(first),'舞台讲台在本层有实体');
  assert.ok(!CONTACT3.nearOwners(podium.x,.5,podium.z+.65,.12,.5).has(first),'地台不扩大讲台占地');
  assert.equal(first.kind,'stage');
  assert.ok(!CITYPARTS.dynamicSolids().some(o=>o.wreckKey===first.wreckKey),'常设讲台上不重复搭建活动展台');
  assert.equal(CITYDAMAGE.damage(first,1,false,true),false);
  CITYGAME.leaveBuilding();advance();
  assert.ok(!CITYPARTS.dynamicSolids().includes(first));
  assert.ok(CITYGAME.enterBuilding(finance.id,1));advance();
  const again=stageAsset(finance);
  assert.ok(again.hp===again.maxHp-1&&again.centerX===first.centerX&&again.centerZ===first.centerZ);
  assert.deepEqual(again.dent,AssetDamage.wound(first.wreckKey).dent);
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
  const following={x:van.x/TILE-6,z:van.y/TILE,y:van.deckY,yaw:van.yaw,length3:4.4,width3:1.7,_nearBodies:[],mode:"drive",edge:van.lane.edge,dir:van.lane.dir};
  const road=intersections(null,{lanes:LaneGraph,state:G});
  assert.ok(road.leaderGap(following,[van.lane])<2,'路网车辆按宣传车车尾保留车距');
  const roof=TrafficContact.carSupportAt(van.x/TILE,van.y/TILE,van.deckY,2.5,-1);
  assert.equal(roof.car,van);
  const {lx,lz}=RigidSupport.local(VehicleSupport.story(van),speaker.x/TILE,speaker.deckY,speaker.y/TILE);
  assert.ok(Math.abs(lx)<.001&&Math.abs(lz+van.w/TILE*.275)<.001,'广播员保持在移动中的货斗上');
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
  const [box]=VehicleSupport.wreckParts(van,[]);
  const stand=TrafficContact.carSupportAt(box.x,box.z,van.deckY,4,-1);
  assert.ok(stand.car===van&&Math.abs(stand.absTop-ContactMath.upperSide(box,box.x,box.z))<.001);
  reset();

  // 只下达行程，让真实车流、路口信号和车身接触决定能否前进。
  const tour=launchTour(),lane=tour.lane;
  const player={x:tour.x/TILE,z:tour.y/TILE};
  function drive(){
    G.t+=.05;
    CL3.update(.05,null,{player});
    const from=VehicleSupport.story(tour);
    arcade.update(.05);
    const to=VehicleSupport.story(tour);
    assert.ok(Math.hypot(to.x-from.x,to.z-from.z)<.75,'不得跳到下一个路点 '+[from.x,from.z,to.x,to.z,lane.mode]);
    assert.equal(CONTACT3.vehicleTravel(from,to,lane.length3,lane.width3,lane.height3,tour),1,
      '转向期间不得穿过路边实体');
    player.x=to.x;player.z=to.z;
  }
  const wall={family:'site'},wx=player.x+6;
  CONTACT3.cityPart(wx,player.z,.06,4,0,3,0,false,wall);
  for(let i=0;i<60;i++)drive();
  assert.ok(lane.x<wx-lane.length3/2&&lane.x>wx-2.5&&!lane.speed,'薄墙前整车停住 '+[wx,lane.x,lane.speed]);
  CONTACT3.remove(wall);
  const cross=ScriptedTraffic.enter({kind:'sedan',w:3*TILE,h:1.3*TILE,x:(wx+3)*TILE,y:tour.y,ang:Math.PI/2});
  for(let i=0;i<150;i++){
    drive();
    assert.ok(ContactMath.boxDepth(lane.x,lane.z,lane.length3,lane.width3,lane.yaw,
      cross.x/TILE,cross.y/TILE,cross.w/TILE,cross.h/TILE,cross.yaw)<=0,'横车阻挡时不得相交');
  }
  assert.ok(lane.x>wx-1&&lane.speed<.001,'应在横车前减速至静止 '+[wx,lane.x,lane.speed]);
  ScriptedTraffic.remove(cross);
  let dwell=0,turns=0;
  for(let i=0;i<3600&&!tour.arrivedCinema;i++){
    drive();
    if(tour.holdT>0&&!lane.speed)dwell++;
    if(lane.mode==='turn')turns++;
  }
  assert.ok(tour.arrivedCinema&&dwell>=60&&turns&&Math.hypot(lane.x-356,lane.z-95.5)<2,
    '经广场停靠后应到影城，实际位置 '+[lane.x,lane.z,lane.edge.roadId,lane.s,lane.mode,lane.gap,dwell,turns]);
  reset();
  assert.ok(!lane.active&&!lane._inNode);

  // 宣传车经由车底交互断刹。先在空路上滑行，再撞上横在前方的薄墙。
  const cut=launchTour(),startX=cut.x/TILE,stop={family:'site'};
  cut.lane.speed=6;cut.speed=6*TILE;
  rat.x=cut.x;rat.y=cut.y;
  const brakes=TrafficContact.underCarOffer();
  assert.ok(brakes?.ref.car===cut&&TrafficContact.sabotageUnderCar(brakes.ref)&&cut.brakeFailed);
  rat.y+=5*TILE;
  CONTACT3.cityPart(startX+5,cut.y/TILE,.06,10,0,3,0,false,stop);
  let free=0;
  for(let i=0;i<90&&!cut.crashed;i++){
    G.t+=1/60;
    arcade.update(1/60);
    if(!cut.crashed){
      assert.ok(!cut.burning&&!cut.exploded&&cut.slipT>0&&arcade.stage===3);
      free++;
    }
  }
  assert.ok(free>8&&cut.x/TILE>startX+1&&cut.x/TILE<startX+5,'断刹只失控，撞墙前不能结算');
  assert.ok(cut.crashed&&cut.burning>0&&arcade.stage===4&&!cut.lane,'宣传车实际撞墙后才起火并交接剧情');
  CONTACT3.remove(stop);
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
    BAYTRACK.stationFault(l,l.stations[0]); // 故障未解除，任务应提示替代路线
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

  // 高警戒在第八章提前触发坦克消息。第九章画展完成时同一则新闻仍在队列中。
  {
    const s=TideStory.state;
    Object.assign(s,{chapter:8,revealed:true,ch3AdFlipped:true});
    G.pursuit.level=5;
    const {x,y}=finale.sites.art.entrance;
    const report=action=>TideStory.onAction(action,x*TILE,y*TILE,0,{camera:true});
    const jobs=()=>s.pending.filter(j=>j.dedupeKey==='ch10_tanks');
    report('wetlandProtected');
    assert.equal(jobs().length,1);
    const media=jobs()[0];
    TideStory.advanceTo(9);
    report('artSwap');
    assert.equal(jobs().length,1);
    assert.equal(jobs()[0],media);
    assert.equal(TideStory.chapter,9);
    G.t=media.at+.01;
    TideStory.update(.016);
    assert.ok(TideStory.chapter===10&&s.martialActive,'先到的警戒预告不能吞掉后续主线进度');
    reset();
  }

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
  const mirrorHub=hubs.get('mirror');
  assert.ok(!BAYTRACK.hold(line)&&!ch.groundRoute()&&BAYTRACK.served(mirrorHub),
    '镜湖站南口坍塌后，仍能经独立通道乘车');
  assert.notEqual(RailGuide.entrance('mirror').x,mirrorHub.entrance.x+.5);
  assert.match(StoryRoutes.trips.central.text,/中央线 2 站到海湾中央站/);

  // 关停不等于断路。先炸断直达双层桥，再切断绕行道路，最后切断仍可步行的轨道。
  reset();
  {
    const sail=CITY3D.bridges.find(b=>b.id==='bridge-sail');
    const strait=CITY3D.bridges.find(b=>b.id==='bridge-strait');
    const routes=()=>RailGuide.islands.path(sail.from,sail.to);
    const gate=finale.sites.gate;
    Object.assign(TideStory.state,{chapter:10,ch3AdFlipped:true});
    finale.update(.016);
    assert.equal(routes()[0].bridge,sail);
    const cut=(b,upper,along=(b.start+b.end)/2)=>{
      assert.ok(RoadDamage.severDeck(RoadCuts.bridgeCut(b,along,upper,5,true)));
    };
    cut(sail,false);
    assert.ok(routes()[0].upper&&StoryRoutes.canVisit(gate),'下层断开仍可走上层高速');
    cut(sail,true);
    assert.ok(routes().length===2&&routes().every(s=>s.bridge)&&StoryRoutes.canVisit(gate),'直达中断后经青岬绕行');
    assert.ok(BAYTRACK.hold(lines.get(sail.railLine)));
    cut(strait,false);
    // 双岛大桥南段轨道与高速分离，炸断此处公路不会同时毁掉轨道。
    const fork=(strait.start+strait.railMin)/2;
    assert.ok(!strait.carriesRail(fork,5));
    cut(strait,true,fork);
    assert.ok(routes().some(s=>s.line)&&StoryRoutes.canVisit(gate),'停运线路尚有可步行的完整区间');
    assert.match(StoryRoutes.trips.sail.text,/沿完整轨道步行/);
    const line=lines.get(strait.railLine);
    assert.ok(BAYTRACK.collapseSpan(line,strait.railAt((strait.railMin+strait.railMax)/2),6));
    assert.ok(!routes()&&!StoryRoutes.canVisit(gate)&&!StoryRoutes.flightPossible(),'海峡断开，终点设备虽完好但不可达');
    assert.match(StoryRoutes.trips.sail.text,/跨海通道已断/);
    advance();
    assert.ok(TideStory.state.interrupted&&!G.over,'主线中断仍可自由探索');
    reset();
    assert.ok(routes()[0].bridge===sail&&StoryRoutes.canVisit(gate),'重开不沿用上局群岛断路');
  }

  // A01: 目标设备和所在楼板完好，但所有垂直通路或水平通路被切断时，必须动态判为不可达。
  reset();
  {
    const finSite=Chapter3CBD.SITES.finance;
    const finB=CITY3D.getBuilding(finSite.id);
    const finPos=StoryRoutes.position(finSite);
    const finP0=FloorPlans.generate(finB,0);
    assert.ok(StoryRoutes.mainReady(finSite)&&StoryRoutes.canVisit(finSite),'完好时财务室可达');
    // 实际炸穿梯口外的承重板。井道本身受保护，不能用井道被直接挖空代替。
    const p1=FloorPlans.generate(finB,1);
    const stairs=BuildingDamage.landing(p1,'stairs',-1);
    const lift=BuildingDamage.landing(p1,'elevator');
    const blow=(x,z,r)=>assert.ok(StructuralDamage.addFloorBreach(finB.id,1,x,z+.5,r));
    blow(stairs.left+.5,stairs.z,.45);
    assert.ok(!BuildingDamage.landing(p1,'stairs',-1)&&StoryRoutes.mainReady(finSite),'楼梯到达端损毁时改乘电梯');
    if(lift.left<lift.right){
      blow(lift.left+.25,lift.z,.46);
      assert.equal(BuildingDamage.landing(p1,'elevator').left,lift.right,'电梯仅一侧损毁时仍可出入');
      assert.ok(StoryRoutes.mainReady(finSite));
    }
    blow(lift.right+.6,lift.z,.46);
    assert.ok(!BuildingDamage.landing(p1,'elevator')&&BuildingDamage.landing(p1,'stairs',1));
    assert.ok(StoryRoutes.canVisit(finSite),'可以先乘电梯到三楼，再沿另一跑楼梯下到二楼');
    // 相邻的小爆点会并入原洞。扩大原洞，实际切掉相距一格的另一侧。
    blow(stairs.left+.5,stairs.z,1.05);
    assert.ok(!BuildingDamage.landing(p1,'stairs',1),'上方来梯的落脚点也已被切断');
    assert.ok(!StoryRoutes.canVisit(finSite),'梯口两侧和电梯门前都已毁，不能通过完好的井道传入');
    reset();

    // 1. 仅炸断楼梯，电梯完好 -> 仍可达
    const origFloor=BuildingDamage.floor;
    const cutCores=(plan,...cores)=>{
      const cells=new Set();
      for(const core of cores){
        for(let j=0;j<core.h;j++)for(let i=0;i<core.w;i++)
          cells.add((plan.x0+core.gx+i)+','+(plan.y0+core.gy+j));
      }
      const gap=(x,z)=>cells.has(Math.floor(x)+','+Math.floor(z));
      return {removed:cells.size,gap,lost:gap,cleared:()=>false};
    };
    const bumpRev=()=>{const r=BuildingDamage.state(finB);r.revision=(r.revision||0)+1;};
    try{
      let cut=cutCores(finP0,finP0.stairs);
      BuildingDamage.floor=(id,lv)=>id===finB.id&&lv===0?cut:origFloor(id,lv);
      bumpRev();
      assert.ok(StoryRoutes.mainReady(finSite),'仅楼梯断开、电梯完好时目标仍可达');
      // 2. 同时炸断楼梯与电梯 -> 目标完好但所有通路断开，财务室不可达，但第三章仍有其他地点
      cut=cutCores(finP0,finP0.stairs,finP0.elevator);
      bumpRev();
      assert.equal(StoryRoutes.mainReady(finSite),false,'所有垂直通路断开后，完好的主目标不可达');
      assert.equal(StoryRoutes.canVisit(finSite),false,'所有垂直通路断开后，财务室站点不可访问');
      // 3. 玩家已身处目标层目标旁 -> 仍可达
      G.inBuilding={id:finB.id,level:1,building:finB};
      rat.x=finPos.x*TILE;rat.y=(finPos.z+1)*TILE;
      assert.equal(StoryRoutes.mainReady(finSite),true,'玩家已站在二楼目标旁时仍可完成');
      G.inBuilding=null;
      // 4. 目标仍可从缺口外空投，扩大到超过投掷范围才不可达。
      let radius=2;
      BuildingDamage.floor=(id,lv)=>{
        if(id!==finB.id||lv!==1)return origFloor(id,lv);
        const gx=Math.floor(finPos.x),gz=Math.floor(finPos.z);
        return {removed:1,
          gap:(x,z)=>Math.abs(Math.floor(x)-gx)<=radius&&Math.abs(Math.floor(z)-gz)<=radius&&
            !(Math.floor(x)===gx&&Math.floor(z)===gz),
          lost:()=>false,cleared:()=>false};
      };
      bumpRev();
      assert.ok(StoryRoutes.mainReady(finSite),'完好设备仍在章节允许的空投距离内');
      radius=4;
      bumpRev();
      assert.equal(StoryRoutes.mainReady(finSite),false,'目标周围断口超过空投距离后不可达');
      // 5. 白帆机场 T1 登机口完好但 1F 所有入口与通道均被切断 -> flightPossible 为 false
      const term=CITY3D.getBuilding(TIDE_SITE.terminal.id);
      assert.ok(StoryRoutes.flightPossible(),'完好的 T1 至少应有一条可用登机路线');
      const tRev=BuildingDamage.state(term);
      BuildingDamage.floor=(id,lv)=>id===term.id&&lv===1?{
        removed:1,
        gap:(x,z)=>Math.floor(z)>=term.y0+30&&Math.floor(z)<=term.y0+32,
        lost:()=>false,cleared:()=>false
      }:origFloor(id,lv);
      tRev.revision=(tRev.revision||0)+1;
      assert.equal(StoryRoutes.flightPossible(),false,'T1 通往所有登机口的通道被切断时应判无法登机');
      // 一楼和落客平台入口失效时，同局闸机状态变化也必须使上一次连通结果失效。
      const terminalOpen=BAYRAIL.terminalOpen;
      const upperCut={removed:1,gap:(x,z)=>x<term.x0+4,lost:()=>false,cleared:()=>false};
      const groundCut={removed:1,gap:()=>true,lost:()=>false,cleared:()=>false};
      BuildingDamage.floor=(id,lv)=>id===term.id?(lv===0?groundCut:upperCut):origFloor(id,lv);
      tRev.revision++;
      try{
        BAYRAIL.terminalOpen=()=>true;
        assert.ok(StoryRoutes.flightPossible(),'仅剩车站连廊仍能进入出发厅');
        BAYRAIL.terminalOpen=()=>false;
        assert.equal(StoryRoutes.flightPossible(),false,'连廊闸机失效后不能沿用先前的结果');
        BuildingDamage.floor=(id,lv)=>id===term.id&&lv===0?groundCut:origFloor(id,lv);
        tRev.revision++;
        assert.ok(StoryRoutes.flightPossible(),'落客平台可以绕过一楼和损坏的站口');
      }finally{BAYRAIL.terminalOpen=terminalOpen;}
    }finally{
      BuildingDamage.floor=origFloor;
      G.inBuilding=null;
    }

    // 两次真实重开。总控台、受损楼层、损毁数和版本号完全一致，仅断口位置不同。
    const b=CITY3D.getBuilding(tower.id),base=FloorPlans.generate(b,0);
    const blocked=cutCores(base,base.stairs,base.elevator);
    const open=cutCores(base,base.stairs,{...base.elevator,gx:base.elevator.gx-base.elevator.w});
    assert.equal(blocked.removed,open.removed);
    let priorRun;
    for(const cut of [blocked,open]){
      reset();
      assert.notEqual(G.pursuit,priorRun);
      priorRun=G.pursuit;
      const record=BuildingDamage.state(b);
      assert.equal(record.revision,0);
      record.revision++;
      BuildingDamage.floor=(id,lv)=>id===b.id&&lv===0?cut:origFloor(id,lv);
      try{
        assert.equal(StoryRoutes.mainReady(tower),cut===open,'断口位置必须取自本局');
        TideStory.state.chapter=3;
        CITYGAME.goto(cbd.PLAZA.x,cbd.PLAZA.z);
        advance();
        assert.ok(!G.over);
        assert.equal(!!TideStory.state.interrupted,cut===blocked,'只有所有总控台通路失效的一局中断');
      }finally{
        BuildingDamage.floor=origFloor;
      }
    }
  }
})();
