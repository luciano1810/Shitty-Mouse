// Two real rounds with different venues. Skip travel between venues, not interactions, queues, stage updates or media delays.
(()=>{
  let count=0,shot='',finished=false,alternate=false;
  const errors=[];
  function check(ok,reason){
    if(!ok)throw new Error('Chapter '+TideStory.chapter+' · '+reason);
    count++;
  }
  function* waitFor(ready,label){
    const limit=G.t+14;
    while(!ready()){
      if(G.t>=limit)throw new Error('Timed out at '+label+' in chapter '+TideStory.chapter);
      yield;
    }
  }
  function standNear(kind,{x,z},side=0){
    // 从道具外的可站立位置操作。保留同一楼层的墙体、家具和实际交互距离。
    rat.vx=rat.vy=0;
    for(const d of [1.63,1.35,1.1]){
      for(const offset of [0,1,-1,2,-2,3,-3,4]){
        const yaw=side+offset*Math.PI/4;
        const px=(x+Math.sin(yaw)*d)*TILE,py=(z+Math.cos(yaw)*d)*TILE;
        if(isBlockedAt(px,py,11))continue;
        rat.x=px;rat.y=py;rat.ang=-Math.PI/2-yaw;
        const focus=Interactions.scan();
        if(!focus?.reach||focus.t.kind!==kind)continue;
        C3.yaw=yaw;C3.pitch=.27;C3.snap();
        return true;
      }
    }
    return false;
  }
  function use(kind,point,side){
    check(standNear(kind,point,side),'no walkable approach to '+kind+' at '+point.x+','+point.z);
    Interactions.use();
  }
  function* street(kind,point,side){
    CITYGAME.goto(point.x,point.z);
    yield;
    use(kind,point,side);
    yield kind;
  }
  function* room(kind,site){
    check(CITYGAME.enterBuilding(site.id,site.targetLevel),'enter '+site.id);
    yield;
    const pos=StoryRoutes.position(site);
    if(site.copier==='optional'&&!alternate){
      use('ch3TowerCopy',{x:pos.subX,z:pos.subZ});
      yield;
    }
    use(kind,pos);
    yield kind;
    CITYGAME.leaveBuilding();
    yield;
  }
  function* chapter(n){
    yield* waitFor(()=>TideStory.chapter>=n,'media for chapter '+n);
    const journal=TideStory.storyJournal();
    check(TideStory.chapter===n&&TideStory.mapNote().chapter===n&&journal.chapter===n,
      'expected '+n+', journal '+journal.title);
    check(StoryArchive.loadArchive().bestChapter===(alternate?11:n),'historic chapter must never go backwards at '+n);
  }
  function* route(){
    const first=OpeningScene,market=Chapter2Arcade,cbd=Chapter3CBD,metro=Chapter45MirrorMetro;
    const cape=Chapter78PortCape,finale=Chapter910SailFinale;
    yield* chapter(1);
    yield* waitFor(()=>G.t>=1.2,'first morning at home');
    check(StoryKit.prompt().includes('左键拉屎')&&TideStory.questList().some(q=>q.id==='ch1_home_poop'),'opening home prompt and first journal goal');
    yield 'home';
    check(doPoop(0),'carpet drop');
    yield* waitFor(()=>first.home.ownerStormed||first.home.ownerInRoom,'landlord response');
    check(StoryKit.prompt().includes('房东')&&TideStory.questList().some(q=>q.id==='ch1_home_exit'),'prompt and journal follow the landlord');
    yield* street('openingBooth',first.BOOTH);
    yield* street('openingPlaza',first.EAST_PLAZA);
    yield* chapter(2);
    yield* street('ch2Tea',market.TEA);
    check(doPoop(0),'tea broadcast drop');
    yield* waitFor(()=>market.van&&!I3.busy(),'street tour');
    const van=market.van;
    CITYGAME.goto(van.x/TILE,van.y/TILE);
    use('ch2Van',{x:van.x/TILE,z:van.y/TILE},van.yaw+Math.PI/2);
    yield 'ch2Van';
    check(market.vanDone,'tour stopped');
    const cinema=StoryRoutes.starlight;
    check(CITYGAME.enterBuilding(cinema.id,cinema.hall.level),'cinema');
    yield;
    use('ch2Cinema',market.activeMarker());
    yield 'ch2Cinema';
    check(market.cinDone,'projector');
    CITYGAME.leaveBuilding();
    yield* chapter(3);
    yield* street('ch3Ribbon',cbd.PLAZA);
    yield* room('ch3Finance',cbd.SITES.finance);
    if(alternate)yield* room('ch3Hotel',cbd.SITES.hotel);
    else yield* room('ch3Mall',cbd.SITES.mall);
    check(cbd.indoorCount===2,'two CBD sites');
    yield* room('ch3Tower',cbd.SITES.tower);
    yield* chapter(4);
    check(!cbd.indoorState&&!cbd.plazaBuilt,'completed stage released after leaving tower');
    if(alternate)yield* room('ch4Concert',metro.SITES.concert);
    else yield* room('ch4Museum',metro.SITES.museum);
    yield* room('ch4Archive',metro.SITES.archive);
    yield* chapter(5);
    if(alternate){
      const blue=CITY3D.stationIndex.lines.get('blue');
      BAYTRACK.stationFault(blue,blue.stations[0]);
      check(!BAYTRACK.running(blue.id)&&metro.groundRoute(),'damaged blue line stays out of service');
    }
    CITYGAME.goto(metro.MIRROR_ST.x,metro.MIRROR_ST.z);
    yield;
    check(metro.metroBoarded===!alternate&&!TideStory.pressOpen,'station approach respects the current service');
    CITYGAME.goto(metro.CENTRAL_ST.x,metro.CENTRAL_ST.z);
    yield;
    yield* chapter(6);
    const podium=PressConference.site();
    yield* street('pressConference',{x:podium.podiumX,z:podium.podiumZ});
    yield* chapter(7);
    yield* waitFor(()=>!G.hitStop&&!TideStory.state.cinema&&rat.jumpY<=.01,'landing after the press broadcast');
    check(TideStory.revealed&&StoryArchive.loadArchive().pressReveals===(alternate?2:1),'live microphone once');
    if(alternate)yield* room('ch7Cryo',cape.port.cryo);
    else yield* room('ch7Crab',cape.port.crab);
    yield* room('ch7Contract',cape.port.hotel);
    yield* chapter(8);
    const [x,z]=cape.currentSpot();
    yield* street('ch8Wetland',{x,z});
    yield* room('ch8Award',cape.cape.theatre);
    yield* room('ch8Hotpot',cape.cape.hotpot);
    yield* chapter(9);
    yield* room('ch9Art',finale.sites.art);
    yield* chapter(10);
    if(alternate)yield* room('ch9Broadcast',finale.sites.starbank);
    else{
      const [tx,tz]=finale.currentSpot();
      yield* street('ch9Tank',{x:tx,z:tz},Math.PI/2);
    }
    check(finale.tankDone,'tank or control room');
    yield* room('ch9Board',finale.sites.gate);
    yield* chapter(11);
    const ids=TideStory.questList().map(q=>q.id);
    check(['marina','airport','plant'].every(id=>ids.includes('ch10_'+id)),'available finales '+ids);
    check(G.pursuit.loss===Evidence.report().accounted,'story settlement');
    gameOver('cat');
  }
  let play=route();
  Tide.inspect=()=>{
    // Keep the route independent of the active pursuit while following dialogue and announcements.
    rat.inv=3;
    try{
      if(TideStory.state.interrupted)throw new Error(TideStory.state.interrupted.reason);
      if(finished){
        alternate=true;
        play=route();
      }
      const result=play.next();
      shot=result.value||'';
      finished=result.done;
    }catch(e){
      errors.push(e.message+' '+String(e.stack).slice(0,480));
    }
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished,chapter:TideStory.chapter});
})();
