// 同一位乘客在站厅、站台、车内保留身份和动作。站台滑倒时保留本人原有行程。
function railPeople({
  session,trains,service,announce,pos,stairPoint,cabin,transit,farPeople,nearestGate,atDoor,sameSpace,
  reachable,moveBelongings,amenity
}){
  const {headway,dwell}=RailService;
  const {sideOf}=RailTrain;
  const {spacing}=RailSection.profile;
  const {platformY,start,end,stairV}=RailSection.station;
  const {poleU,poleV}=RailSection.carriage;
  const {stops}=CITY3D.stationIndex;
  const branchStops=stops.filter(st=>st.branches).map(st=>({st,exits:Object.values(st.branches)}));
  function witness(n){
    for(const other of transit.people){
      if(other===n || other.state!=='walk' || !sameSpace(n,other))continue;
      if(!other.railCanSee || other.alarm || Math.hypot(other.x-n.x,other.y-n.y)>136)continue;
      npcWitness(other,n);
    }
  }
  // 车门附近保留点按互动，避免进出车厢时误触乘客。
  function passengerKey(s,n){
    if(!n || s.entering)return false;
    // 上车后默认站在过道中央，走到乘客跟前才切换为与人互动。
    if(s.mode==='train'){
      const center=Math.abs(s.along-nearestGate(s.along))<.26 && Math.abs(s.cross)<.2;
      return !center && !s.train.open &&
        Math.hypot(n.x-rat.x,n.y-rat.y)<.72*TILE;
    }
    if(s.mode==='platform' && atDoor(s))return false;
    return (s.mode==='hall' || s.mode==='platform' || s.mode==='stairs') && (n.carries || !amenity(s));
  }
  function passengerTarget(){
    const n=session.nearPerson;
    if(!n || !n.railCanSee || n.reactCd>0 || !reachable(session.active,n) ||
       Math.hypot(n.x-rat.x,n.y-rat.y)>1.32*TILE)return null;
    return {kind:'npc',ref:n,x:n.x,y:n.y,r:22,button:passengerKey(session.active,n)?'E':'点按',
      label:n.name+' · '+n.persona.label,verb:n.carries?'顺走'+FOOD[n.carry].name:'吓唬',
      hint:n.carries?'靠近时可以抢走手里的食物':'会惊动周围的乘客'};
  }
  function passengerAction(s){
    const n=session.nearPerson;
    if(!n || n.state==='slip' || n.state==='downed')return false;
    const t=passengerTarget();
    if(!t)return false;
    if(!I3.busy())I3.play('npc',t,null);
    const taken=npcSteal(n);
    if(taken){n.stolen=6;rat.stamina=CFG.staminaMax;}
    n.reactCd=.7;
    witness(n);
    if(taken)UI3.toast('拿到'+FOOD[n.carry].name,'good');
    return true;
  }
  function passengerSight(s,p){
    // 使用所在层的局部坐标检查视线，站厅的闸机、售货机和车厢挡板不能被看穿。
    const eye=(p.sit>.5?1.11:1.54)*p.actor.look.scale;
    if(s.train)return cabin.limit(s.along,s.cross,p.localX+nearestGate(s.along)-s.along,
      p.localZ-s.cross,eye,.23)>.99;
    if(s.entry&&s.mode==='lobby'&&s.level===0){
      const x=rat.x/TILE,z=rat.y/TILE;
      return s.entry.space.limit(x,z,p.x-x,p.z-z,eye,.23)>.99;
    }
    const space=s.mode==='hall'?s.st.hallSpace:s.mode==='platform'?s.st.platformSpace:null;
    if(!space)return true;
    const q=pos(s.st,s.u,s.v,0),dx=p.x-q.x,dz=p.z-q.z;
    return space.limit(s.u,s.v,dx*q.dx+dz*q.dz,dz*q.dx-dx*q.dz,eye,.23)>.99;
  }
  function passengerActivity(n,p){
    const routine=DAILY3.rail(n);
    n.activity=null;
    if(n.state!=='walk' || n.attention || n.aisle && !p.sit || p.idleTime<.52 || n.doorway)return;
    // 排队时偶尔看一眼进站方向，坐稳后才拿出手机。相位属于乘客本人。
    const u=(p.idleTime-.52+(p.id*7%17)*.41)%(8.1+p.id%6);
    if(p.atMachine){n.activity='browse';n.activityPhase=Math.min(1,(p.idleTime-.52)/2.8);}
    else if(routine.id==='late' && u<5.5){
      n.activity=p.sit?'doze':'yawnStretch';n.activityPhase=u/5.5;
    }else if((routine.id==='rush'||routine.id==='orient') && u<3.2 && !p.sit){
      n.activity='survey';n.activityPhase=u/3.2;
    }else if(routine.id==='break' && p.sit && u<4.2){
      n.activity='phoneCheck';n.activityPhase=u/4.2;
    }else if(u<3.6 && !n.carries && (n.persona.oblivious || n.kind==='commuter' || p.id%5===0)){
      n.activity='phoneCheck';n.activityPhase=u/3.6;
    }else if(u>4 && u<6.7 && p.stage==='waiting'){
      n.activity='survey';n.activityPhase=(u-4)/2.7;
    }
  }
  // 只让同一候车队列的邻座或同一车厢里相向的乘客搭话。列车到站、队伍移动
  // 或注意到玩家时立即让路。始终由通勤路线掌管身体位置。
  function passengerConversations(dt){
    const people=transit.people;
    for(const n of people){
      if(n.meeting){npcTalk(n,dt);continue;}
      if(!n.canChat || n.socialCd || n.attention || n.activity || n.persona.oblivious)continue;
      const p=session.commuters.people[n.railId];
      for(const o of people){
        if(n===o || !o.canChat || o.meeting || o.socialCd || o.attention || o.activity ||
            o.persona.oblivious || !sameSpace(n,o))continue;
        const q=session.commuters.people[o.railId];
        const x=o.x-n.x,y=o.y-n.y,d=Math.hypot(x,y);
        if(d<26 || d>81)continue;
        if(n.railCar){
          if(x*Math.cos(n.ang)+y*Math.sin(n.ang)<d*.3 || x*Math.cos(o.ang)+y*Math.sin(o.ang)>-d*.3)continue;
          if(cabin.limit(p.localX,p.localZ,q.localX-p.localX,q.localZ-p.localZ,
              o.seatMix?1.13:1.5,n.seatMix?1.13:1.5)<.99)continue;
        }else if(!p.flow || p.flow!==q.flow || d>46)continue;
        npcBeginMeeting(n,o,2.7+(n.seed%9)*.12);
        npcTalk(n,dt);
        break;
      }
    }
  }
  function tickPassenger(p,dt,visible){
    const n=p.actor;
    if(!p.car&&BAYFALL.update(p,dt))return;
    BAYCOMMUTERS.locateActor(p);
    n.railCanSee=visible && reachable(session.active,n) &&
      (!session.active?.entry||passengerSight(session.active,p));
    const seat=session.active?.priority;
    n.sideEye=seat&&p.car===seat.car&&p.sit>.5&&Math.abs(p.localX-seat.x)<1.27?
      Math.max(0,seat.until-session.time):0;
    if(n.sideEye&&!seat.spoken){
      seat.spoken=true;
      n.bubble={txt:'这位……呃……您坐。',life:2.2,max:2.2};
      TideSpeech.npc(n,n.bubble.txt,'chat');
    }
    n.grade=p.grade;
    n.surge=p.car?p.surge*Math.cos(p.yaw-p.car.rotation.y):0;
    n.brace=p.brace;
    // 门框位于车厢中心线外约一米，接近时收臂、屈膝，跨过去再直起身。
    n.aisle=!!p.car || p.stage==='alighting';
    n.doorway=clamp(Math.min((p.threshold-.14)/.48,(1.83-p.threshold)/.5),0,1);
    // 运动速度取自步行路线或相对车厢的位移。车速不应让座位上的人奔跑。
    n.walkSpeed=p.pace*TILE;n.vx=Math.sin(p.yaw)*n.walkSpeed;n.vy=Math.cos(p.yaw)*n.walkSpeed;
    if(!n.placed){n.ang=Math.PI/2-p.yaw;n.placed=true;}
    if(p.brace && dt<=0)alignHandhold(n,p);
    if(dt<=0)return;
    if(n.state!=='walk' || n.railCanSee || n.meeting || n.bubble || n.noticeCd || n.reactCd || n.culpritT>0 || n.fear>0 ||
        n.alarm || n.attention || n.gazeOffset || n.listening || n.seenT || n.evidence)npcTickEmotion(n,dt);
    if(n.railFall){
      n.ang=Math.PI/2-p.yaw;n.canChat=false;
      if(p.brace)alignHandhold(n,p);
      return;
    }
    const d=n.railCanSee?Math.hypot(n.x-rat.x,n.y-rat.y):Infinity;
    const free=n.state!=='slip' && n.state!=='downed' && !session.active?.entering;
    if(n.railCanSee || n.seesRat || n.familiar || n.evidence)npcObserve(n,d,dt,free && d<244 && passengerSight(session.active,p));
    if(n.alarm)npcAlarm(n,dt);
    if(free && d<23 && rat.dashT>0 && !(rat.smashCool>0)){
      rat.smashCool=.4;rat.dashT=0;
      npcKnockDown(n,Math.atan2(n.y-rat.y,n.x-rat.x));
    }else if(free && d<19 && n.carries && n.stolen<=0 && Math.hypot(rat.vx,rat.vy)>120){
      if(npcSteal(n)){n.stolen=6;witness(n);}
    }else if(n.state==='walk' && n.railCanSee && !session.active.entering){
      npcReactToRat(n,d,dt);
    }else if(n.state==='notice' && n.t>n.noticeTime)npcAfterNotice(n);
    else if(n.state==='rage' && n.seesRat && d<24 && n.kickCd<=0)npcKickRat(n);
    else if(n.state==='slip' || n.state==='downed'){
      const key=n.state==='slip'?'slipT':'downT';
      n[key]-=dt;
      if(n[key]<=0){n.state='flee';n.t=0;n.fear=.9;}
    }else if(n.state!=='walk' && n.t>(n.state==='curious'?3.1:n.state==='rage'?3:1.65)){
      n.state='walk';n.t=0;n.noticeCd=2.2;
    }
    if(free && visible && !p.sit && p.stage!=='boarding' && transit.poops.length && n.state!=='downed'){
      npcSlipCheck(n,dt,transit.poops);
      if(n.state==='slip')announce();
    }
    if(beginRailFall(p))return;
    passengerActivity(n,p);
    n.canChat=!['late','rush'].includes(n.routine.id) && n.railCanSee && n.state==='walk' && !n.fear && !n.seesRat && !n.alarm &&
      !n.listening && p.idleTime>1 && (p.stage==='waiting' || p.stage==='riding' && !session.active.train?.stop);
    let face=Math.PI/2-p.yaw;
    if(!n.seatMix && !n.doorway && n.walkSpeed<9 && n.attention &&
        (n.meeting && !n.aisle || d<155 && (n.listening || n.state==='notice' || n.state==='curious' || n.state==='rage'))){
      const delta=n.lookAngle-face;
      face=p.brace?face+clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.43,.43):n.lookAngle;
    }
    n.ang+=Math.atan2(Math.sin(face-n.ang),Math.cos(face-n.ang))*(1-Math.exp(-dt*10));
    if(p.brace)alignHandhold(n,p);
  }
  function alignHandhold(n,p){
    // 按本帧更新后的朝向反算扶杆位置，转弯和回头时手掌都能留在原处。
    const a=Math.PI/2-n.ang-p.car.rotation.y,dx=poleU-p.localX,dz=-poleV-p.localZ;
    n.poleX=dx*Math.cos(a)-dz*Math.sin(a);
    n.poleZ=dx*Math.sin(a)+dz*Math.cos(a);
  }
  function createCrowd(){
    const geo=CL3.peopleGeometry();
    if(!geo)return;
    const crowd=BAYCOMMUTERS.create({city:CITY3D,trains,stops,service,sideOf,pos,stairPoint,
      spacing,platformY,stairV,start,end,dwell,headway,poops:transit.poops});
    return {...crowd,...railCrowdModels(crowd,geo,session.env)};
  }
  function renderCrowd(view){
    if(session.commuters)session.commuters.render(view,farPeople,session.time);
  }
  function updateCrowd(dt){
    farPeople.length=0;
    const previous=session.nearPerson;
    session.nearPerson=null;transit.people.length=0;
    if(!session.commuters)session.commuters=createCrowd();
    if(!session.commuters)return;
    const {people}=session.commuters;
    const x=rat.x/TILE,z=rat.y/TILE;
    // 地下站中心离两座馆很远。客流的近景更新还要跟随街面、场馆内的真实门口，
    // 否则一出站，步行中的乘客会整体消失或退回每十二帧一次的远景步进。
    const near=branchStops.find(({exits})=>exits.some(({shaft})=>
      (shaft.x-x)**2+(shaft.z-z)**2<42*42))?.st;
    session.commuters.update(dt,near);
    moveBelongings(dt);
    let nearest=1.31;
    const room=G.inBuilding;
    const market=room?.building?.newBay&&room.level===0&&!room.riding;
    const gallery=room&&!room.riding&&(room.building?.wanxinli&&[3,4].includes(room.level)||
      room.building?.newBay&&[0,6].includes(room.level)||
      room.building?.musicHall&&room.level===0||room.building?.stadium&&room.level===StationEntry.jinghu.venue.level);
    const base=gallery?CITYGAME.floorBaseY():(session.active?.y??0);
    for(const p of people){
      // A shared stop can have the reverse line's mileage while its floor
      // and canopy belong to another physical stop. Never display waiting
      // passengers in mid-air during the service shutdown. Riders stay on
      // the moving cars and follow their own accident state.
      const n=p.actor;
      const car=!p.gone&&Passengers.riding(n);
      if(p.gone||!car&&p.st&&CITY3D.stationIndex.physical(p.st)?._ruined){
        p.visible=false;p.detail=false;
        n.railCanSee=false;
        continue;
      }
      const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz;
      const localExit=p.st===near&&p.flow?.path.branch;
      p.visible=car?(!car.derailed && car.visible && d2<210*210):
        (!p.st || p.st._near || localExit) && (p.y>=-2 || localExit&&p.y>=-4.5 || market&&p.st?.id==='central-b' || (session.active?.y??1)<1) && d2<185*185 && ((session.active && d2<42*42) || d2<24*24 || CL3.inView(p.x,p.z,p.y,4.5));
      if(!p.visible && !n.railFall && n.state==='walk' && !n.meeting && !n.bubble &&
         !n.alarm && !n.seesRat && !n.evidence && !(n.fear>0) && !n.attention && !n.noticeCd && !n.reactCd){
        BAYCOMMUTERS.locateActor(p);
        n.railCanSee=false;
        p.detail=false;
        continue;
      }
      tickPassenger(p,dt,p.visible);
      // 同一帧只用一个模型。近景和地面 NPC 使用同一套服装、骨架和动作。
      const h=base-p.y;
      // 商街一侧仍能看到站厅乘客，互动仍由铁路的 reachable 判断。
      p.detail=!!(p.visible && (G.inBuilding?
        gallery&&Math.abs(h)<1.6&&d2<(p.detail?11*11:9*9):
        n.railFall||d2+h*h<(p.detail?15*15:12*12)));
      if(!p.detail && n.meeting)npcEndMeeting(n);
      if(!p.visible)continue;
      if(p.detail)transit.people.push(n);
      else farPeople.push(p);
      if(!n.railCanSee || n.reactCd>0 || d2>1.31**2 || n.state==='downed' || n.state==='slip')continue;
      const d=Math.sqrt(d2)-(previous===n ? .1 : 0);
      if(d<nearest){nearest=d;session.nearPerson=n;}
    }
    if(dt>0)passengerConversations(dt);
    EventNPCs.syncRail(dt,transit.people);
  }
  return {witness,passengerKey,passengerTarget,passengerAction,renderCrowd,updateCrowd};
}
