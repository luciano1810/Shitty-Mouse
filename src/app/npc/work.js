function npcObjGone(o){
  if(!o)return false;
  return !!(o._hidden || o.destroyed || AssetDamage.broken(o));
}

function npcSeatBroken(n){
  const j=n.post;
  if(j?.benchKey && CITYDAMAGE.destroyed(j.benchKey))return true;
  if(j?.table && (npcObjGone(j.table)||n.skyline&&j.table.thrown))return true;
  const s=j?.seat || (n.tripT1 && n.tripT1.index===n.tripT1.path.length ? n.tripT1.seat : null);
  if(s){
    if(npcObjGone(s) || s.obj?.thrown || (s.obj && npcObjGone(s.obj)))return true;
    const objects=G.inBuilding ? CITYGAME.current()?.plan?.objs : null;
    if(objects && s.seed!=null){
      let found=false;
      for(let i=0;i<objects.length;i++){
        const o=objects[i];
        if(o.seed===s.seed){found=true;if(npcObjGone(o))return true;}
        if(s.desk!=null && o.seed===s.desk && npcObjGone(o))return true;
      }
      if(!found)return true;
    }
  }
  return false;
}

// 椅子/长椅/餐桌被破坏后立刻解除就座状态；原本正坐着的人会惊呼弹起并离开破损点，绝不悬空坐着。
function npcLoseSeat(n,background){
  const wasSeated=(n.seatMix||0)>.25;
  const j=n.post;
  if(n.tripT1)TIDE_PASSENGERS.leave(n);
  else if(j?.seat?.occupied)j.seat.occupied=false;
  if(j?.seat?.sip)n.cup=false;
  n.seatMix=0;
  n.activity=null;n.activityPhase=0;n.restT=0;n.path=[];n.pathT=0;
  if(j?.office && !j.seat?.publicSeat){
    j.type='work';j.seat=null;j.table=null;j.docked=false;j.undock=false;j.returning=true;
  }else if(j?.type==='sit' || j?.benchKey || j?.seat || j?.table){
    n.post=null;
  }
  if(!wasSeated || n.dead || n.burning || n.launched ||
     ['slip','downed','poopBuried','poopFaint'].includes(n.state))return;
  if(background){
    if(n.state==='notice'||n.state==='curious'){n.state='walk';n.t=0;}
    return;
  }
  if(!n.bubble){
    const txt=pick(['我的椅子！！','哎呀坐空了！！','谁把椅子拆了？！','差点摔个屁股墩！']);
    n.bubble={txt,life:2.2,max:2.2};
  }
  n.fear=Math.max(n.fear||0,.95);
  n.state='flee';n.t=0;
}

// 站牌或柜台/服务台被破坏后解除值守或等车岗位，避免对着空气排队或叫卖。
function npcPostBroken(n){
  const j=n.post;
  if(!j)return null;
  if(j.stopIndex!=null){
    const stop=CL3.busNetwork().stops[j.stopIndex];
    if(!busStopOpen(stop))return stop&&AssetDamage.broken(stop)?'stop':'suspended';
  }
  if(j.fixture && (npcObjGone(j.fixture)||(j.care||n.skyline)&&j.fixture.thrown))return 'fixture';
  return null;
}

function npcLosePost(n,kind,background){
  npcLeaveActivity(n);
  n.post=null;
  n.interest=null;n.activityPhase=n.restDuration=0;
  if(background || n.dead || n.burning || n.launched ||
     ['slip','downed','poopBuried','poopFaint'].includes(n.state))return;
  if(!n.bubble)npcSay(n,kind);
  if(kind==='fixture'){
    n.fear=Math.max(n.fear||0,.78);
    n.state='flee';n.t=0;
  }
}

// 近景接管摊位、公园和排队者时保留原来的目的地。受惊逃离后沿可走路径回去。
function npcAtPost(n,dt,job=n.post){
  if(job.type==='sit' && npcSeatBroken(n)){npcLoseSeat(n,false);return;}
  const goneKind=job===n.post?npcPostBroken(n):null;
  if(goneKind){npcLosePost(n,goneKind,false);return;}
  n.activity=null;
  job.clock+=dt;
  const target=job.points?job.points[job.index]:job;
  if(target.entryDoorId){
    const door=CITYGAME.doorState();
    if(door.building!==target.entryDoorId||door.k<.94){
      n.vx*=Math.exp(-14*dt);n.vy*=Math.exp(-14*dt);
      return;
    }
  }
  // 岗位或工位被明火/事故车或污迹威胁时，停在安全距离外暂不回去。
  if(job!==n.shiftExit && NpcSafety.unsafeGoal(n,target.x,target.y,12)){
    n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
    return;
  }
  if(!isCleaningPoop(n) && job!==n.shiftExit && npcPoopAt(n,target.x,target.y,106)){
    n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
    n.stinkUntil=Math.max(n.stinkUntil||0,G.t+.45);
    return;
  }
  if(job.office && OFFICE3.dock(n,dt))return;
  const gap=Math.hypot(n.x-target.x,n.y-target.y);
  if(n.restT>0){
    const stop=job.pause;
    if(stop&&!n.seesRat&&!n.alarm){
      n.activity=stop.action;n.activityPhase=1-n.restT/stop.wait;
      if(Number.isFinite(stop.ang))npcLook(n,n.x+Math.cos(stop.ang),n.y+Math.sin(stop.ang),.16,n.restT);
    }
    n.restT-=dt;n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);return;
  }
  if(job.pause)job.pause=null;
  // 途经点允许沿净空切弯。宽门按门洞净宽离场，普通岗位仍须精确到达。
  const radius=job.points?11*pedestrianScale(n):11;
  const pass=target.passRadius&&(job.points?.[job.index+1]||(job===n.shiftExit&&target));
  if(gap>7&&!(pass&&gap<=target.passRadius&&npcClearPath(n,pass,radius))){
    if(n.seatMix>0){n.seatMix=Math.max(0,n.seatMix-2.2*dt);return;}
    if(job.returning){n.path=[];job.returning=false;}
    if(!n.path.length || n.pathT<=0){
      const previous=job.followRoute&&job.points[job.index-1];
      if(npcClearPath(n,target,radius)){
        n.path=[{x:target.x,y:target.y}];
        n.pathT=1;n.stalled=0;
      }else if(previous&&Math.hypot(previous.x-n.x,previous.y-n.y)>7&&npcClearPath(n,previous,radius)){
        // 避让时可能绕到隔栏另一侧，先回到仍可见的拐角，再接着走下一段。
        n.path=[{x:previous.x,y:previous.y}];
        n.pathT=.36;n.stalled=0;
      }else{
        const pending=walkBudget.paths<=0;
        n.path=npcFindPath(n,target.x,target.y,n.floor,1);
        if(pending&&!n.path.length)return;
        if(!pending)n.stalled=0;
      }
      if(!n.path.length){
        // 电视塔员工须真正抵达交班点。通道暂时被堵时保留路线，稍后再试。
        if((job.retry=(job.retry||0)+1)>=3 && !job.office && !job.shiftVisible){
          if(job===n.shiftExit)n.shiftDone=true;
          else n.post=null;
        }
        n.restT=.65;return;
      }
    }
    npcFollowPath(n,dt,job.points?job.pace*(n.routine?.speed||1):Math.min(n.def.speed,70));
    return;
  }
  n.vx*=Math.exp(-14*dt);n.vy*=Math.exp(-14*dt);
  n.path.length=0;job.retry=0;
  if(job===n.shiftExit){
    if(job.points&&job.index+1<job.points.length)job.index++;
    else n.shiftDone=true;
    return;
  }
  if(job.points){
    if(target.wait!=null){
      job.index=(job.index+1)%job.points.length;
      if(target.wait>0){job.pause=target;n.restT=target.wait;}
      return;
    }
    if(n.routine && ['break','standby','report','home','study','eat'].includes(n.routine.id)){
      DAILY3.atPost(n);return;
    }
    job.index=(job.index+1)%job.points.length;
    n.restT=job.type==='play'?.09:job.type==='carry'?1.8:.66;
    return;
  }
  if(job.care){
    n.ang=job.ang;
    const attending=HospitalCare.attending(n);
    n.activity=attending?job.type:'prepare';
    if(job.patient)job.reply=attending?n.floorRole[2]:'请先让开床边，我去看看情况。';
    return;
  }
  if(job.office){OFFICE3.arrive(n,dt);return;}
  if(job.type==='sit')n.seatMix=Math.min(1,(n.seatMix||0)+dt*1.85);
  if(n.seesRat || n.alarm)return;
  if(job.type==='vendor' && (n.wxType==='rain' || n.wxType==='storm')){
    n.activity='browse';
    n.activityPhase=(job.clock%3.5)/3.5;
    if((n._vendorRainCd||0)<G.t && dist(n.x,n.y,rat.x,rat.y)<340){
      n._vendorRainCd=G.t+14;
      n.bubble={txt:pick(['下雨了，快把货盖好！','别把摊子淋湿了！']),life:2.2,max:2.2};
    }
    return;
  }
  if(n.routine && DAILY3.atPost(n))return;
  const u=job.clock%job.duration;
  if(job.type==='parent'){
    let child=job._child;
    if(!child || child.dead || child.post?.group!==job.group){
      child=null;
      for(let i=0;i<G.npcs.length;i++){
        const c=G.npcs[i];
        if(c.post?.type==='play' && c.post.group===job.group && !c.dead){child=c;break;}
      }
      job._child=child;
    }
    if(child && Math.hypot(child.x-n.x,child.y-n.y)<310 && lineOfSight(n.x,n.y,child.x,child.y))
      npcLook(n,child.x,child.y,.14,.4);
    if(u<2)n.activity='greet';
  }else if(job.type==='browse' || job.type==='work'){
    if(u<3.5)n.activity='browse';
    else if(u>job.duration-2.2)n.activity='survey';
  }else if(job.type==='vendor'){
    if(u<2.8)n.activity='explain';
  }else if(job.phone && u<3.7)n.activity='phoneCheck';
  else if(u>job.duration-2.2)n.activity='survey';
  n.activityPhase=n.activity==='survey'?(u-job.duration+2.2)/2.2:
    u/(n.activity==='browse'?3.5:n.activity==='phoneCheck'?3.7:n.activity==='explain'?2.8:2);
}

function npcLeaveRoom(n,state){
  RoomShifts.release(n,state);
  if(n.tripT1)TIDE_PASSENGERS.leave(n);
  else if(n.post?.seat)n.post.seat.occupied=false;
  if(n.post?.seat?.sip)n.cup=false;
  if(n.meeting)npcEndMeeting(n,state.npcs);
  n.terminalDesk=null;
  if(n.skyline){n.skyline=n.shiftDoor=n.dutyHours=null;n.skyGuide=false;}
  n.post=n.shiftExit=n.cityHome=n.interest=n.activity=n.routine=null;
  n.seatMix=n.restT=0;
}
