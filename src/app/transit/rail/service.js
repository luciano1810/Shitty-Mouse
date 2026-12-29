/* 潮湾轨道交通。u 为沿轨里程，v 为横向距离。站台、楼梯、车门、换乘
   通道都在城市的真实坐标中。线站与实体站场分开，望潮街红绿线同层换乘。 */
const BAYRAIL = (function(){
  'use strict';
  const {headway,dwell,countdown}=RailService;
  const {spacing}=RailSection.profile;
  const {platformY,start,end}=RailSection.station;
  const {hubs,lines,stops,levels,hubOf,lineOf,physical}=CITY3D.stationIndex;
  const session={env:null,active:null,previousView:null,marina:null,marinaPreview:false,
    time:0,reentry:0,lastBoard:-1,bayCab:null,commuters:null,nearPerson:null};
  const trains=[],services=new Map(),cabins=new Map(),farPeople=[];
  const pendingPiers=new Map(), stationRestores=[];
  let announcement=0;
  function announce(){
    if(session.time<announcement)return;
    announcement=session.time+6;
    UI3.toast('车站广播　请注意脚下安全','info',2.6);
    const t=AU.now();
    for(const [offset,note] of [[0,659.25],[.19,523.25]])AU.tone(t+offset,note,note,.55,'sine',.071);
  }
  const number=side=>side>0?'1':'2';
  const service=(st,side)=>services.get(st.id+':'+side);
  const ink=(st,side)=>service(st,side)?.line.color||'#98a5ad';
  const routeTitle=s=>s?s.terminal.name+'方向':'对侧站台候车';
  function floorName(st){
    if(st.underground)return '地下站厅';
    if(st.atGrade)return '地面站 · 夹层站厅';
    const hub=hubOf(st);
    const upper=hub.accessLevels.filter(v=>v.id && v.id!=='street' && !v.marina && v.y>0);
    if(upper.length>1)return st.id===upper.at(-1).id?'上层站厅':'下层站厅';
    return hub.lines.length>1?'高架站厅':'站厅';
  }
  const lineNames=st=>st.platforms.map(k=>lines.get(levels.get(k).lineId).name).join(' · ');
  const pos=(st,u,v,h)=>{const p=lineOf(st).at(st.s+u,v);p.y+=h;return p;};
  function place(p){rat.x=p.x*TILE;rat.y=p.z*TILE;session.active.y=p.y;}
  function stopMoving(){rat.vx=rat.vy=rat.dashT=0;}
  function stationCode(st){return st.platforms.map(k=>levels.get(k).code).join(' / ');}
  const {hubRuined}=BAYTRACK.directions;
  function stairPoint(st,u,v){
    const p=pos(st,u,v,0);
    const foot=st.island?-end:end,top=st.island?st.hallLeft:start;
    p.y=st.hallHeight+(pos(st,foot,v,platformY).y-st.hallHeight)*clamp((u-top)/(foot-top),0,1);
    return p;
  }

  const cabin=CONTACT3.localSpace();
  for(const mid of [-spacing,0,spacing]){
    RailCabin.install(cabin,mid,()=>session.active?.train?.cars[1-mid/spacing]);
  }
  // 同一时刻表驱动列车、电子屏、站台乘降与驾驶室窗口。
  function makeTrains(carriage){
    for(const line of lines.values()){
      const {count,period,legs}=RailService.schedule(line,physical);
      for(const leg of legs)services.set(leg.platform.id+':'+leg.side,leg);
      for(let i=0;i<count;i++){
        const cars=[];
        for(let k=0;k<3;k++){
          const car=carriage(k===0,k===2,line.color);
          session.env.root.add(car);cars.push(TrainModels.bind(car,'rail:'+line.id+':'+i+':'+k));
        }
        trains.push({line,period,legs,cars,clock:0,s:0,phase:i*headway+(line.number-1)*6.5,stop:null});
      }
    }
  }
  function drawTrain(t,player){
    const underground=(session.active?.y??1)<1;
    const hidden=session.active?.train!==t&&!t.stop&&t.line.underground&&!underground;
    // 列车一端进入明挖段就显示整列。隧道内的部分仍由实体顶板遮住。
    const exposed=t.line.cut && t.s+spacing+RailSection.carriage.length*.5>=t.line.portal;
    for(const car of t.cars){
      const p=car.position,d2=(player.x-p.x)**2+(player.z-p.z)**2;
      car.visible=!hidden&&(p.y>=-2||underground||exposed)&&d2<226*226&&
        (d2<42*42||CL3.inView(p.x,p.z,p.y,12));
      TrainModels.draw(car);
    }
    for(let i=1;i<t.cars.length;i++)TrainModels.join(t.cars[i-1],t.cars[i]);
  }
  function arrival(st,side){
    return RailService.arrival(service(st,side),trains,BAYTRACK.hold);
  }

  // Use the actual boarding side, including a terminal's turnback. Map
  // directions refer to the line, whereas signs refer to the physical stop.
  function departure(st,dir){
    if(!st)return null;
    const platform=physical(st);
    for(const side of [-1,1]){
      const leg=service(platform,side);
      if(leg?.st!==st||leg.dir!==dir)continue;
      const info=arrival(platform,side);
      return {blocked:!!info.blocked,side:side*st.orient,platform:number(side),destination:leg.terminal.name,
        label:leg.line.code+' '+routeTitle(leg)+' · '+number(side)+' 站台 · '+countdown(info)};
    }
    return null;
  }
  // 站内的人、掉落物和污迹有各自所在的楼层或车厢。不把它们加入
  // 地面碰撞表，否则车开过房屋时会隔着楼板触发拾取和围观。
  const transit={people:[],foods:[],poops:[]};
  const localPoint={};
  const supplies=new Map();
  const {registerStationPier,collapseHubEntry,onEntryBearingBroken,collapseStation,onStationBearingBroken}=stationFailures({
    session,cabins,pendingPiers,stationRestores,stopMoving
  });
  const {board,updateBoards}=stationBoards({
    session,service,number,routeTitle,ink,arrival,visibleFromStreet:CL3.inView
  });
  const access=stationAccess({
    session,cabins,service,number,pos,place,stopMoving,hubRuined,floorName,departure
  });
  const {
    ready,enter,terminalOpen,fromTerminal,inConcourse,marinaBridgeOpen,previewMarina,marinaBridge,wanxinliBridge,
    entries,entryHub,jinghuBridge,jinghuOpen,nearby,interior,buildBayCab,bayInside,newBayTimes,choose,keydown
  }=access;
  const ride=carriageRide({session,pos,place,cabin,localPoint,...access});
  const {atDoor,cabinHit,currentCar}=ride;
  const {liftAt}=access;
  const {sameSpace,reachable}=railSpace({pos,liftAt,currentCar});
  const {dropFood,drop,moveBelongings}=railBelongings({
    session,announce,transit,localPoint,currentCar,liftAt,reachable
  });
  const seating=stationSeating({session,pos,place,...ride});
  const crowd=railPeople({
    session,trains,service,announce,pos,stairPoint,cabin,transit,farPeople,sameSpace,reachable,moveBelongings,...ride,
    ...seating
  });
  const {witness,renderCrowd,updateCrowd}=crowd;
  const actions=railActions({
    session,cabins,pos,stopMoving,localPoint,supplies,...access,...ride,...seating,...crowd
  });
  const {target,interact}=actions;
  const {catZone,catLiftExit}=railCatZone({session,pos,...access,currentCar});
  const {nearDrain,fromDrain,fromStreet,move,animateTrip,contactFrame}=stationWalk({
    session,cabins,pos,place,stopMoving,stairPoint,cabin,arrival,...access,...ride,...seating
  });
  const {frame}=railCamera({session,pos,...access,...ride,...actions,contactFrame,city:CITY3D});
  const {stationLights,updateLights}=railLights();
  function camera(cam,dt){frame(cam,dt,C3,UI3.toast);}
  // 多目的地电梯只在玩家操作时显示选层菜单。
  Object.assign(Tide,{selectRail:choose,railState:()=>session.active});
  function reset(newRun){
    METRO_CATS.clear();
    previewMarina(false);
    session.active=null;session.reentry=0;session.previousView=null;
    if(newRun){
      for(let i=stationRestores.length-1;i>=0;i--)stationRestores[i]();
      stationRestores.length=0;
      for(const st of stops){st._ruined=false;st._brokenBearings?.clear();}
      for(const hub of entries){hub._entryRuined=false;hub._entryBrokenBearings?.clear();}
      announcement=0;
      supplies.clear();session.time=0;session.lastBoard=-1;
      transit.foods.length=transit.poops.length=0;
      session.commuters?.reset();
      BAYTRACK.reset();
      session.bayCab?.reset();
      for(const cab of cabins.values())cab.reset();
      for(const t of trains){t.clock=0;t.disabled=false;t.slide=null;t.justReset=true;}
    }
    farPeople.length=transit.people.length=0;session.nearPerson=null;if(session.commuters)session.commuters.group.visible=false;
  }
  function build(env){
    env.stationLights=stationLights;
    env.localSpace=CONTACT3.localSpace;
    session.env=env;
    BAYTRACK.build(env,trains);
    session.marina=TIDE_MARINA_STATION.build(env,hubs.get('marina'));
    for(const hub of entries){
      cabins.set(hub.id,StationEntryModel.build(hub,env,onEntryBearingBroken));
      if(hub.branch)buildJinghuPassage(hub,env,CONTACT3.localSpace);
    }
    buildBayCab(env);
    makeTrains(trainCarModel(env));
    buildStationPlatforms(env,{
      localSpace:CONTACT3.localSpace,stationInterior:TIDE_MARINA_STATION.stationInterior,parts:CITYPARTS,
      buildTerminalLink:TIDE_STATION_LINK.build,marina:session.marina,bayCab:session.bayCab,board,
      pendingPiers,onStationBearingBroken,
      queueRepair:(...args)=>TideWorldSystems.queueStationRepair(...args),
      stationFault:BAYTRACK.stationFault,stairPoint,pos,ink,service,ready,number,routeTitle,lineNames,stationCode});
    update(0,{player:{x:0,z:0},paused:true});
  }
  function update(dt,state){
    const elapsed=state.paused || G3.paused || !G.running || G.over ? 0 : clamp(dt||0,0,.15);
    session.time+=elapsed;
    if(!session.env)return;
    if(session.env.stationHands){
      const minute=CityTime.minute();
      if(minute!==session.env.stationMinute){
        session.env.stationMinute=minute;
        for(const hand of session.env.stationHands)hand.set(minute);
      }
    }
    if(session.bayCab){
      const {x,z}=session.bayCab.hub.shaft;
      session.bayCab.tick(elapsed,!!session.active?.bayOrigin||Math.hypot(state.player.x-x,state.player.z-z)<80);
    }
    for(const cab of cabins.values()){
      const near=Math.hypot(state.player.x-cab.hub.shaft.x,state.player.z-cab.hub.shaft.z)<68;
      cab.tick(elapsed,near);
      if(!near && cab.level!==cab.ground)cab.go(cab.ground);
    }
    for(const t of trains){
      if(t.disabled)continue;
      t.prevS=t.leg && !t.justReset?t.s:NaN;
      t.justReset=false;
      const run=RailTrain.advance(t,elapsed,session.time,BAYTRACK.fault(t.line),session.active?.train===t,physical,BAYTRACK.clock);
      RailTrain.place(t);
      if(elapsed)t.speed*=run/elapsed;
    }
    BAYTRACK.update(session.time,elapsed);
    for(const t of trains)if(!t.disabled)drawTrain(t,state.player);
    if(session.active && elapsed)animateTrip(elapsed);
    // 奇遇逻辑先于列车运行，镜头投影前用本帧车厢姿态重新定位推车和交互点。
    if(session.active?.mode==='train')DistrictPlay.syncMetroCar();
    const camPos=R3.camera?R3.camera.position:state.player;
    updateLights(Tide.inspectionCamera?.position||camPos,state.player);
    const market=G.inBuilding?.building?.newBay&&G.inBuilding.level===0&&!G.inBuilding.riding;
    const under=(session.active?.y??1)<1;
    for(const st of stops){
      const dp=(state.player.x-st.x)**2+(state.player.z-st.z)**2;
      const dc=(camPos.x-st.x)**2+(camPos.z-st.z)**2;
      const isActiveSt=!!(session.active && (session.active.st===st || session.active.st?.hubId===st.hubId) ||
        market&&st.id==='central-b');
      st._near=isActiveSt || ((dp<135*135 || dc<155*155) && (!st.underground || under) &&
        (dp<58*58 || CL3.inView(st.x,st.z,st.hallHeight||8,38)));
      st._farVis=st._near && !isActiveSt && dp>45*45 && dc>45*45;
      const shellVis=!!(state.wave || dp<225*225 || dc<225*225);
      if(st.terminalLink?.group)st.terminalLink.group.visible=shellVis;
      if(st.marinaInterior)st.marinaInterior.visible=shellVis;
    }
    updateCrowd(elapsed);
    if(elapsed && G.pursuit && !G.over){
      const struck=(session.active?.mode==='track' || session.active?.mode==='trackSteps') && (rat.inv<=0 || Capture.active()) &&
        BAYTRACK.trainAt(rat.x/TILE,rat.y/TILE,session.active.y+rat.jumpY,HERO3.active.body.waist);
      METRO_CATS.retreat(elapsed,catLiftExit);
      TRANSIT_CATS.hitTrain();
      if(struck)ratDies('train');
    }
    TIDE_STATION_LINK.sync();
    const northHall=!!session.active && inConcourse(session.active);
    const marinaNear=!!(!session.marina || state.wave ||
      (state.player.x-session.marina.x)**2+(state.player.z-session.marina.z)**2<228*228 ||
      (camPos.x-session.marina.x)**2+(camPos.z-session.marina.z)**2<228*228);
    session.marina?.sync(northHall,marinaNear);
    previewMarina(northHall && marinaBridgeOpen());
    updateBoards();
  }
  function state(){
    const s=session.active;
    const r={time:session.time,mode:s?s.mode:'street',headway,dwell,people:farPeople.length+transit.people.length,near:session.nearPerson?.name||null};
    if(s){
      Object.assign(r,{station:s.st.name,id:s.st.id,hub:s.st.hubId,line:s.train?.line.id||(s.mode==='platform' && service(s.st,s.dir)?.line.id)||s.line?.id||s.st.lineId,
        u:s.u,v:s.v,y:s.y,dir:s.dir,a:s.a,b:s.b,level:s.level,along:s.along,cross:s.cross});
      if(s.entry)r.entry=s.entry.id;
      if(s.bayOrigin||s.st.island&&['hall','platform'].includes(s.mode)){
        r.transfer={level:session.bayCab.level,goal:session.bayCab.goal,phase:session.bayCab.phase,open:session.bayCab.open,inside:bayInside(s),y:session.bayCab.y};
        if(s.bayOrigin)r.lift=r.transfer;
      }else if(['lobby','flight','lift','choose'].includes(s.mode)){
        const c=cabins.get(entryHub(s).id);
        r.lift={level:c.level,phase:c.phase,open:c.open,inside:interior(s)};
      }
      if(s.mode==='choose'){r.options=s.options.map(o=>o.key);r.selected=s.options[s.index].key;}
      if(s.mode==='train')Object.assign(r,{stop:s.train.stop?.name||null,open:s.train.open,remaining:s.train.left,next:s.train.next.name,eta:s.train.eta,priority:!!s.priority,scenic:!!s.scenic});
      if(s.mode==='track'){
        const a=BAYTRACK.status(s);
        Object.assign(r,{mileage:s.mileage,offset:s.offset,piles:a.piles,chance:a.chance,slipping:a.slipping,halted:a.halted,line:a.line.id});
      }
      if(s.mode==='platform'){
        const a=arrival(s.st,s.dir);
        Object.assign(r,{open:a.open,halted:!!a.blocked,eta:a.eta,atDoor:atDoor(s),remaining:a.remaining});
      }
    }
    return r;
  }
  // Outside surfaces (including the street deck) cannot be seen through
  // closed car doors. Keep the moving car in world space during that pass.
  function rideFrame(){
    return session.active?.bayOrigin&&session.active.mode==='lift'&&session.bayCab.phase==='travel'?session.bayCab.frame:null;
  }
  return {rideFrame,resting:()=>session.active?.bench?.t===1,newBayTimes,build,update,reset,nearby,enter,move,interact,keydown,camera,state,departure,catZone,contactFrame,cabinHit,active:()=>!!session.active,
    registerStationPier,onStationBearingBroken,onEntryBearingBroken,collapseStation,collapseHubEntry,
    stationStatus:id=>{
      const st=levels.get(id),hub=hubs.get(id)||st&&hubOf(st);
      return {ruined:!!st?._ruined,entryRuined:!!hub?._entryRuined,
        bearings:st?._bearings?.length||0,brokenBearings:st?._brokenBearings?.size||0,
        entryBearings:hub?._entryBearings?.length||0,entryBroken:hub?._entryBrokenBearings?.size||0};
    },
    fromDrain,nearDrain,fromStreet,fromTerminal,terminalOpen,marinaBridge,marinaBridgeOpen,wanxinliBridge,jinghuBridge,jinghuOpen,
    jinghuLens:access.jinghuLens,
    prepareCover:view=>session.marina?.prepareCover(view),
    renderCrowd,actors:()=>transit,target,dropFood,sameSpace,reachable,witness,
    somePassenger:test=>transit.people.some(test)||farPeople.some(p=>test(p.actor)),
    stationSpot:(u,v)=>{
      const s=session.active;
      if(!s||!s.st)return null;
      const l=lineOf(s.st);
      if(!l)return null;
      const p=l.at(s.st.s+u,v);
      // 站台高度相对轨道，站厅地板是绝对标高，和 stationMove、升降机落点一致。
      return {x:p.x,z:p.z,y:s.mode==='platform'?p.y+platformY:s.st.hallHeight,dx:p.dx,dz:p.dz};
    },
    passengers:()=>session.commuters?.people.map(p=>({id:p.id,stage:p.stage,car:p.car?.name||null,
      x:p.x,y:p.y,z:p.z,yaw:p.yaw,sit:p.sit,visible:p.visible,detail:p.detail,state:p.actor.state,routine:p.actor.routine?.id,activity:p.actor.activity,name:p.actor.name,carry:p.actor.carries}))||[],
    onTrack:()=>session.active?.mode==='track',
    canDrop:()=>!!session.active,drop,
    height:()=>session.active?session.active.y:null,trains:()=>trains.filter(t=>!t.disabled).map(t=>({line:t.line.id,s:t.s,dir:t.dir,side:t.leg.side,
      stop:t.stop?.id||null,next:t.next.id,open:t.open,eta:t.eta,halted:BAYTRACK.hold(t.line),
      slipping:!!t.slide,speed:t.speed}))};

})();
