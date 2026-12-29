// 站台、门槛、检修梯与断口的连续移动。玩家、角色姿态和相机共用接触空间。
function stationWalk({
  session,cabins,pos,place,stopMoving,stairPoint,cabin,arrival,hubFloor,lobby,ready,signal,bayLobby,
  stepInside,terminalOpen,toTerminal,inConcourse,enterBayPassage,walkBayPassage,walkWanxinli,reachLevel,entryMove,
  entries,entryHub,intoBranch,
  nearestGate,crossDoor,placeInCar,leaveOnTrack,carMove,leaveSeat,restOnSeat
}){
  const {trackEdge,platformEdge,platformEnd}=RailSection.profile;
  const {islandSpan,islandEdge,platformY,start,end,stairV,stringer,beamWidth}=RailSection.station;
  const {hubs,lines,levels,stops,hubOf,lineOf}=CITY3D.stationIndex;
  function nearDrain(){
    if(!session.active)return false;
    const door=TideSewer.railDoor,pt=lines.get(door.line).at(door.s);
    return Math.hypot(rat.x/TILE-pt.x,rat.y/TILE-pt.z)<48;
  }
  function fromDrain(along,offset){
    const door=TideSewer.railDoor,st=levels.get(door.station);
    if(session.active || !st || Math.abs(along)>door.half-.17)return false;
    const track=lineOf(st);
    session.active={st,track,mode:'track',mileage:door.s+along,offset:-offset,
      level:hubFloor(hubOf(st),st.id),preferred:st.lineId};
    session.previousView=null;
    place(BAYTRACK.walk(session.active,0,0));
    return true;
  }

  // 明挖槽和地面站的直线引道都能从街面跳入。站场的整格占位墙不代表轨面。
  const cut=CITY3D.railCut;
  const {bedDepth,fenceHeight}=CITY3D.railSection;
  const groundTracks=stops.filter(st=>st.atGrade).map(st=>{
    const track=lineOf(st);
    return {track,s:st.s,...track.at(st.s)};
  });
  function streetTrack(x,z){
    if(x>=cut.x0&&x<cut.x1&&z>cut.z0&&z<cut.z1){
      const track=lines.get(cut.lineId),mileage=track.portal+x-cut.x0;
      const offset=z-cut.z0-cut.half;
      // 坡口以东仍有一段道床在地形开口内，但不再允许从高护墙侧面穿入。
      if(mileage<cut.end||Math.abs(offset)<=platformEdge)return {track,mileage,offset};
    }
    for(const a of groundTracks){
      const dx=x-a.x,dz=z-a.z,offset=dz*a.dx-dx*a.dz;
      if(Math.abs(offset)>platformEdge)continue;
      const mileage=a.s+dx*a.dx+dz*a.dz;
      if(a.track.byGroundStation(mileage))return {track:a.track,mileage,offset};
    }
    return null;
  }
  function fromStreet(){
    const x=rat.x/TILE,z=rat.y/TILE;
    const hit=streetTrack(x,z);
    if(!hit||BAYTRACK.gapAt(hit.track,hit.mileage))return false;
    const base=playerGround(),feet=base+rat.jumpY;
    // 梁下仍可通行。只接住从上方越入的角色，或已经陷进贴地道床的角色。
    const railY=hit.track.at(hit.mileage).y;
    if(feet+HERO3.active.body.step<railY&&base<railY-bedDepth)return false;
    // 从屋顶飞越时，降到护栏高度才交接，避免在高空被限制在两轨之间。
    if(rat.deck?.air&&feet>Math.max(cut.guard,railY+fenceHeight))return false;
    const s={mode:'track',...hit,preferred:hit.track.id};
    const p=BAYTRACK.walk(s,0,0,feet);
    s.level=hubFloor(hubOf(s.st),s.st.id);
    session.active=s;session.previousView=null;
    rat.deck=null;
    playerSupport();
    rat.jumpY=Math.max(0,feet-p.y);
    if(!rat.jumpY&&rat.jumpVy<0)rat.jumpVy=0;
    place(p);
    return true;
  }

  // 轨道和站台分别按身体半径留边。腾空跨边时切换局部坐标，保留脚底世界高度。
  function jumpToPlatform(s,p,dx,dz){
    const island=s.st.island,across=RailSection.lateralStep(p,dx,dz)*s.offset;
    if(s.mode!=='track'||Math.abs(s.u)>platformEnd||!(rat.jumpY>0))return;
    if(island?Math.abs(s.offset)>3.83||across>=0:Math.abs(s.offset)<trackEdge||across<=0)return;
    const v=s.dir*(island?3.34:platformEdge),q=pos(s.st,s.u,v,platformY);
    if(p.y+rat.jumpY<q.y || BAYTRACK.trainAt(p.x,p.z,p.y,HERO3.active.body.waist,true))return;
    rat.jumpY+=p.y-q.y;
    s.mode='platform';s.v=v;s.grace=session.time+.23;
    s.level=hubFloor(hubOf(s.st),s.st.id);
    place(q);
  }

  function stationMove(s,dx,dz){
    const st=s.st,p=lineOf(st).at(st.s+s.u);
    const du=dx*p.dx+dz*p.dz,dv=RailSection.lateralStep(p,dx,dz);
    const lane=stringer-beamWidth/2-HERO3.active.body.waist-.004;
    let u=s.u+du,v=s.v+dv;
    if(s.mode==='trackSteps'){
      place(BAYTRACK.stair(s,du,dv));
      if(s.mode==='platform')s.level=hubFloor(hubOf(st),st.id);
      return;
    }
    // 换乘井四周共用站厅或站台的墙体和门扇，升降只改变支撑标高。
    const mode=s.bayOrigin||s.mode;
    if(mode==='hall'){
      if(st.island&&walkBayPassage(s,dx,dz))return;
      let left=st.hallLeft+(st.island?0:.55),low=-7.24,high=st.id==='central-b'?7.39:7.24;
      const west=st.hubId==='west';
      const branch=StationEntry.mouth(st,u,v,.31);
      if(branch&&!branch._entryRuined){
        if(branch.branch==='stadium')left=st.hallLeft-.08;
        else low=-7.91;
      }else if(st.branches){
        if(s.u<left){v=s.v;left=st.hallLeft;}
        if(s.v<low){u=s.u;low=-7.83;}
      }
      if(west){
        // 仅在开口范围内越过原栏杆线。位于门边时沿边滑动，不能横穿两端立柱。
        const {greenNorth,greenWest,redNorth,redWest}=StationEntry.wanxinli;
        const point=pos(st,u,v,0);
        if(st.id==='west-g'){
          if(greenNorth.spans(point.x,point.z)||s.u<left){
            if(!greenNorth.spans(point.x,point.z))v=s.v;
            left=st.hallLeft-.12;
          }
          if(greenWest.spans(point.x,point.z)||s.v>high){
            if(!greenWest.spans(point.x,point.z))u=s.u;
            high=7.82;
          }
        }else{
          const open=redNorth.spans(point.x,point.z)||point.x>=redWest.x&&point.x<redNorth.bridgeEnd;
          if(open||s.v<low){
            if(!open)u=s.u;
            low=-7.82;
          }
        }
      }
      u=clamp(u,left,st.hallRight);
      v=clamp(v,low,high);
      const q=st.hallSpace.clip(u,v,rat.ang-Math.atan2(p.dz,p.dx));
      u=q.x;v=q.z;
      const point=pos(st,u,v,0);
      if(west&&walkWanxinli(s,point.x,point.z,dx,dz))return;
      if(branch&&(branch.branch==='stadium'?u<=st.hallLeft&&du<0:v<=-7.83&&dv<0)&&
          intoBranch(s,branch,point.x,point.z))return;
      const bridge=st.id==='west'?
        point.z<=StationEntry.wanxinli.redNorth.z&&point.x>=StationEntry.wanxinli.redWest.x&&point.x<StationEntry.wanxinli.redNorth.bridgeEnd:
        v*st.side>=6.86&&StationEntry.layout(CITY3D,st).fromHall(u);
      if(dv*st.side>0 && bridge){
        const hub=hubOf(st),local=CITY3D.entryLocal(hub,point.x,point.z);
        s.level=hubFloor(hub,st.id);
        lobby(s,local.a,local.b);s.u=u;s.v=v;
        place({...point,y:st.hallHeight});
        signal(hub,s.level);return;
      }
      if((st.island?u<=st.hallLeft&&du<0:u>=start&&du>0) && Math.abs(Math.abs(v)-(st.island?0:stairV))<=lane){
        s.dir=Math.sign(v)||1;s.mode='stairs';
      }
    }else if(s.mode==='stairs'){
      v=st.island?clamp(v,-lane,lane):s.dir*clamp(v*s.dir,stairV-lane,stairV+lane);
      if(st.island?u>=st.hallLeft:u<=start)s.mode='hall';
      else if(st.island?u<=-end:u>=end)s.mode='platform';
    }else if(mode==='platform'&&st.island){
      u=clamp(u,-platformEnd,platformEnd);
      if(Math.abs(v)>.05)s.dir=Math.sign(v);
      if(Math.abs(v)>islandEdge && session.time>(s.grace||0) && Math.abs(u-nearestGate(u))<.68){
        const info=arrival(st,s.dir);
        if(info.open&&info.remaining>1.1){crossDoor(s,info.train,u,islandSpan-Math.abs(v));return;}
      }
      if(Math.abs(v)>islandEdge&&dv*s.dir>0){
        const line=lineOf(st),offset=s.dir*3.81;
        const h=RailSection.footing(offset,RailSection.spread(line,st.s+u)),q=pos(st,u,offset,h);
        if(!BAYTRACK.trainAt(q.x,q.z,q.y,HERO3.active.body.waist,true)){
          s.mode='track';s.track=s.line=line;s.mileage=st.s+u;s.u=u;s.offset=s.v=offset;
          place(q);return;
        }
      }
      if(s.u<=-end&&u>-end&&Math.abs(v)<=lane)s.mode='stairs';
      else{
        const q=st.platformSpace.clip(u,clamp(v,-islandEdge,islandEdge),rat.ang-Math.atan2(p.dz,p.dx));
        u=q.x;v=q.z;
      }
    }else if(s.mode==='platform'){
      u=clamp(u,-platformEnd,platformEnd);
      const w=v*s.dir;
      if(RailSection.serviceU(u)!=null && w<RailSection.serviceSteps.end){
        s.u=u;s.mode='trackSteps';place(BAYTRACK.stair(s,0,dv));return;
      }
      if(w<platformEdge && session.time>(s.grace||0) && Math.abs(u-nearestGate(u))<.68){
        const info=arrival(st,s.dir);
        if(info.open && info.remaining>1.10){
          crossDoor(s,info.train,u,w);return;
        }
      }
      if(w<platformEdge && dv*s.dir<0 && rat.jumpY>.02){
        const q=pos(st,u,s.dir*trackEdge,RailSection.footing(trackEdge));
        if(!BAYTRACK.trainAt(q.x,q.z,q.y,HERO3.active.body.waist,true)){
          s.mode='track';s.track=s.line=lineOf(st);s.mileage=st.s+u;s.u=u;
          s.offset=s.v=s.dir*trackEdge;
          place(q);return;
        }
      }
      const link=s.dir>0 && st.terminalLink;
      const {apron,clear}=TIDE_STATION_LINK;
      const atThreshold=link && w>apron &&
        (Math.abs(u)<=clear || s.v>apron && Math.abs(s.u)<=clear+.001);
      if(atThreshold)u=clamp(u,-clear,clear);
      const outer=atThreshold?link.end-(terminalOpen(link.centre+u)?0:.39):apron;
      v=s.dir*clamp(w,platformEdge,outer);
      // 只从梯脚迎面跨过第一级才上楼。站台层的净空由踏板、斜梁和立柱决定。
      if(s.u>=end && u<end && Math.abs(w-stairV)<=lane){
        s.mode='stairs';
      }else{
        const angle=Math.hypot(rat.vx,rat.vy)>18?Math.atan2(dv,du):rat.ang-Math.atan2(p.dz,p.dx);
        const q=st.platformSpace.clip(u,v,angle);
        u=q.x;v=q.z;
        if(atThreshold){
          u=clamp(u,-clear,clear);v=Math.min(v,outer);
          if(v>=link.end-.001 && dv>0){
            if(toTerminal(s,u))return;
            v=link.end-.21;
          }
        }
      }
    }
    s.u=u;s.v=v;
    let q=pos(st,u,v,platformY);
    if(s.bayOrigin)q.y=session.bayCab.y;
    else if(s.mode==='hall')q.y=st.hallHeight;
    else if(s.mode==='stairs')q=stairPoint(st,u,v);
    place(q);
  }
  // 走入缺口、原地断桥和从故障列车疏散，都按同一条轨面的脚底标高开始下落。
  function fallThroughGap(s,p){
    if(!BAYTRACK.gapAt(s.track,s.mileage))return false;
    if(!p){p=BAYTRACK.position(s);place(p);}
    session.active=null;session.reentry=session.time+.35;session.nearPerson=null;
    stopMoving();
    if(p.y>.35&&!G.fall)G.fall={height:p.y,speed:0};
    return true;
  }
  function move(r,dt){
    if(!session.active&&G.inBuilding?.id==='xinwancheng'&&[0,6].includes(G.inBuilding.level)){
      if(!enterBayPassage(r,dt))return false;
    }
    if(!session.active){
      if(TideSewer.active())return false;
      if(session.reentry>session.time || r.bayTunnel || G.inBuilding&&!bayLobby() || G.floor!==0 || r.deck || !hubs.size)return false;
      for(const st of entries){
        if(Math.abs(r.x/TILE-st.shaft.x)<6 && Math.abs(r.y/TILE-st.shaft.z)<6 && stepInside(st,r))break;
      }
      if(!session.active)return false;
    }
    if(session.active.bench){
      if(Math.hypot(r.vx,r.vy)<1&&!r.jumpY&&!(r.jumpVy>0))return true;
      leaveSeat(session.active);
    }
    if(session.active.mode==='choose'){stopMoving();return true;}
    const n=transitWalkSteps(Math.max(Math.hypot(r.vx,r.vy)/TILE,4.3)*dt);
    for(let i=0;session.active && i<n;i++){
      const s=session.active,step=dt/n;
      const dx=r.vx*step/TILE,dz=r.vy*step/TILE;
      if(s.mode==='track'){
        // 海角站南侧直线段沿 +Z，东侧为负横向。只有对准小洞才能越过道床。
        const door=TideSewer.railDoor;
        if(s.track.id===door.line && dx>0 && s.offset-dx<=-door.edge &&
           Math.abs(s.mileage+dz-door.s)<=door.half-.17 && TideSewer.fromTrack()){
          const p=s.track.at(s.mileage+dz,s.offset-dx);
          p.y+=RailSection.footing(s.offset-dx);
          place(p);
          session.active=null;session.previousView=null;session.nearPerson=null;session.reentry=session.time+.18;
          return true;
        }
        // 地面引道的实体围栏高于普通跳跃。只在贴栏向外起跳时借力翻越一次。
        if(!(rat.jumpY>0))s.vault=false;
        if(!s.vault&&rat.jumpVy>0&&Math.abs(s.offset)>=trackEdge-.45){
          const edge=BAYTRACK.openEdge(s);
          if(edge?.fenced&&s.offset*RailSection.lateralStep(s.track.at(s.mileage),dx,dz)>0){
            s.vault=true;
            const rise=Math.max(0,edge.top+.46-s.y-rat.jumpY);
            rat.jumpVy=Math.max(rat.jumpVy,Math.sqrt(2*16.2*rise));
          }
        }
        const feet=s.y+rat.jumpY;
        const tp=BAYTRACK.walk(s,dx,dz,rat.jumpY>0?feet:undefined);
        if(rat.jumpY>0)rat.jumpY=Math.max(0,feet-tp.y);
        place(tp);
        if(fallThroughGap(s,tp))return true;
        if(tp.streetExit){
          session.active=null;session.nearPerson=null;session.previousView=null;session.reentry=session.time+.18;
          rat.jumpY=Math.max(0,feet-playerGround());
          return true;
        }
        jumpToPlatform(s,tp,dx,dz);
      }
      else if(s.mode==='train')carMove(s,dx,dz,dt/n);
      else{
        const base=s.y,mode=s.mode;
        if(mode==='lobby'||mode==='flight'||mode==='lift'&&!s.bayOrigin)entryMove(s,dx,dz);
        else stationMove(s,dx,dz);
        if(session.active!==s || s.mode==='train')continue;
        // 空中沿用移动前的绝对脚高。横穿检修梯口或走下站台时先失去支撑，再由重力落地。
        const drop=mode==='platform' && (s.mode==='track' || s.mode==='trackSteps' && base-s.y>HERO3.active.body.step);
        if(r.jumpY>0 || drop){
          r.jumpY=Math.max(0,base+r.jumpY-s.y);
          if(!r.jumpY && r.jumpVy<0)r.jumpVy=0;
        }
      }
    }
    return true;
  }
  function animateTrip(dt){
    const s=session.active;
    if(s.bench){restOnSeat(s,dt);return;}
    if(s.mode==='lift'&&s.bayOrigin){
      // Keep the exact world footprint, heading and camera throughout travel.
      s.y=session.bayCab.y;
      if(!ready(session.bayCab,session.bayCab.goal))return;
      const {st,mode,badge,label}=session.bayCab.levels[session.bayCab.level];
      const {a,b}=CITY3D.entryLocal(session.bayCab.hub,rat.x/TILE,rat.y/TILE);
      Object.assign(s,{st,mode,level:hubFloor(hubOf(st),st.id),line:lineOf(st),preferred:st.lineId,
        u:st.bayU-(st.underground?b:a),v:st.underground?a:-b,dir:1});
      delete s.bayOrigin;session.nearPerson=null;sfx.click();
      UI3.toast(badge+' '+label+' · 已到达');return;
    }
    if(s.mode==='lift'){
      const hub=entryHub(s),cab=cabins.get(hub.id);
      // 保留轿厢内的落脚位置，只有真实的轿底标高在变化。
      place({...CITY3D.entryPoint(hub,s.a,s.b),y:cab.y});
      if(ready(cab,cab.goal))reachLevel(s,cab.level);
    }else if(s.mode==='track'){
      fallThroughGap(s);
    }else if(s.mode==='train'){
      if(s.train.disabled){
        // 脱轨车辆已交由事故模拟接管，不能让角色继续绑定随后会被回收的车厢。
        leaveOnTrack(s);
        fallThroughGap(s);
        if(G.pursuit && rat.inv<=0)ratDies('train');
      }else placeInCar(s);
    }
  }
  function contactFrame(root){
    const s=session.active;
    if(!s)return null;
    if(inConcourse(s)||s.entry&&s.mode==='lobby'&&s.level===0)
      return {space:s.entry?.space||session.marina.space,u:root?.x??rat.x/TILE,v:root?.z??rat.y/TILE,c:1,s:0,y:s.y,lift:0};
    const mode=s.bayOrigin||s.mode,train=mode==='train';
    const space=train?cabin:mode==='hall'?s.st.hallSpace:mode==='platform'?s.st.platformSpace:null;
    if(!space)return null;
    const a=train?null:lineOf(s.st).at(s.st.s+s.u);
    const c=train?Math.cos(s.tangent):a.dx,si=train?Math.sin(s.tangent):a.dz;
    const dx=root?root.x-rat.x/TILE:0,dz=root?root.z-rat.y/TILE:0;
    const u0=train?(s.priority?nearestGate(s.along)+s.priority.x:s.along):s.u;
    const v0=train?(s.priority?s.priority.z:s.cross):s.v;
    return {space,u:u0+dx*c+dz*si,v:v0+dz*c-dx*si,c,s:si,y:s.y,lift:train&&s.priority?.504:s.bench?.lift||0};
  }
  return {nearDrain,fromDrain,fromStreet,move,animateTrip,contactFrame};
}
