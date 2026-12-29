function pedestrianEscape({safety,npcPassable,npcSteer,npcEndMeeting}){
  function npcFlee(n,dt){
    if(n.fleeWait){
      n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);
      npcFaceRat(n,dt);
      return;
    }
    n.escapeT=(n.escapeT||0)-dt;
    n.fleeStall=n.walkSpeed<12?(n.fleeStall||0)+dt:0;
    if(n.t<=dt || n.escapeT<=0 || n.fleeStall>.25 || !Number.isFinite(n.escapeAngle)){
      const away=n.fleeGoal
        ?Math.atan2(n.fleeGoal.y-n.y,n.fleeGoal.x-n.x)
        :(n.seenT?Math.atan2(n.y-n.lastY,n.x-n.lastX):n.ang);
      const onRoad=isRoadPoint(n.x,n.y);
      const stalled=n.fleeStall>.25;
      const prefSide=(n.seed&1)?1:-1;
      n.escapeT=.24+(n.seed%13)*.01;
      if(stalled)n.fleeStall=0;
      let best=-Infinity;
      n.escapeFree=0;
      for(const a of [0,.52,-.52,1.05,-1.05,1.57,-1.57,2.2,-2.2,Math.PI]){
        const angle=away+a;
        const forward=34*Math.cos(a),turn=13*Math.cos(angle-n.ang);
        const side=stalled?44*Math.abs(Math.sin(a))+(Math.sign(a)===prefSide?14:0):0;
        // Compare the best possible score in the original arithmetic order.
        // Room can reach 144, fire can only reduce it and ties keep the first ray.
        if(144+forward+turn+side<=best)continue;
        const dx=Math.cos(angle),dy=Math.sin(angle);
        let room=0,firePen=0;
        for(let t=12;t<=144;t+=12){
          const x=n.x+dx*t,y=n.y+dy*t;
          if((onRoad||n.fleeGoal)?isBlockedAt(x,y,11):!npcPassable(x,y))break;
          if(!firePen&&safety.fireNear(n,x,y,76)){
            firePen=170;
            if(144+forward+turn-firePen+side<=best)break;
          }
          room=t;
        }
        if(!room)continue;
        const score=room+forward+turn-firePen+side;
        if(score>best){best=score;n.escapeAngle=angle;n.escapeFree=room;}
      }
    }
    const ratWalk=CFG.ratSpeed;
    const ratSprint=CFG.runSpeed;
    const dRatNow=Math.hypot(n.x-rat.x,n.y-rat.y);
    const playerGear=(rat.sprinting)?ratSprint:ratWalk;
    // 贴近(<=5格)时仅比玩家当前挡位快约 6%；拉开到 5~11 格时自然降速让玩家稳稳跟住，绝不甩丢！
    const guidedSpeed=dRatNow<=5*TILE?playerGear*1.06:dRatNow<=9*TILE?ratWalk*0.86:ratWalk*0.62;
    const baseFlee=n.fleeGoal?guidedSpeed:n.def.speed*(n.persona.speedK||1)*1.95;
    // 所有方向都被挡住时可能还没有逃跑角度。先减速，下一次探路再起步。
    const freeCap=n.escapeFree>0 && Number.isFinite(n.escapeAngle)
      ? Math.sqrt(n.fleeGoal ? 3200*Math.max(n.escapeFree,16) : 700*Math.max(n.escapeFree,14))
      : 0;
    const speed=Math.min(baseFlee,freeCap);
    npcSteer(n,Math.cos(n.escapeAngle),Math.sin(n.escapeAngle),speed,1-Math.exp(-dt*10));
  }

  function npcLeaveActivity(n,urgent=false){
    if(n.meeting)npcEndMeeting(n);
    if(n.state==='watch'||n.state==='curious'||n.state==='notice'||
       urgent&&(n.state==='mop'||n.state==='petgo'||n.state==='pet'||n.state==='shelter')){
      n.state='walk';n.t=0;n.watchPt=n.watchSource=null;n.cameraman=false;
      if(urgent)n.mopTarget=n.shelter=null;
    }
    n.restT=0;n.activity=null;n.path=[];n.pathT=0;
  }
  function npcWithdraw(n,dt,direction,speed,rate=22,urgent=false){
    if(n.seatMix>0){
      n.seatMix=Math.max(0,n.seatMix-(urgent?7.5:6.5)*dt);
      if(n.seatMix>(urgent ? .35 : .38)){
        n.vx*=Math.exp(-16*dt);n.vy*=Math.exp(-16*dt);
        return true;
      }
    }
    const k=1-Math.exp(-dt*rate);
    n.vx+=(direction.dx*speed-n.vx)*k;
    n.vy+=(direction.dy*speed-n.vy)*k;
    return true;
  }

  const pursuitTurns=[0,.45,-.45,.9,-.9,1.35,-1.35,2.0,-2.0,Math.PI];
  // 追捕警车/警犬/坦克逼近时，沿街普通路人主动靠边让路避险。
  function npcAvoidPursuit(n,dt){
    if(!G.pursuit || G.pursuit.level<2 || G.floor!==0 || G.inBuilding)return false;
    if(!n || n.dead || n.rail || n.airportStaff || n.burning || n.launched)return false;
    const units=G.pursuit.units;
    if(!units || !units.length)return false;
    let rx=0,ry=0,closest=null,minD=Infinity;
    for(const u of units){
      if(u.dead || u.altitude)continue;
      if(!u.engaged && Math.hypot(u.vx||0,u.vy||0)<=35)continue;
      const hr=u.role==='tank'?240:155;
      const dx=n.x-u.x,dy=n.y-u.y,d=Math.hypot(dx,dy);
      if(d>=hr)continue;
      const w=1/Math.max(20,d);
      rx+=(d>1?dx/d:-Math.cos(n.ang))*w;
      ry+=(d>1?dy/d:-Math.sin(n.ang))*w;
      if(d<minD){minD=d;closest=u;}
    }
    if(!closest)return false;
    n.avoidingHazard=true;
    npcLeaveActivity(n);
    if((n._pursuitSayCd||0)<G.t){
      n._pursuitSayCd=G.t+7;
      const txt=closest.role==='tank'?'坦克开过来了，快跑！':
        pick(['警车来了，快让路！','有追捕，大家靠边！','快闪开，别挡道！']);
      n.bubble={txt,life:2.0,max:2.0};
    }
    const direction=safety.direction(n,{closest,rx,ry,offsets:pursuitTurns});
    return npcWithdraw(n,dt,direction,clamp(n.def.speed*1.55,108,158),18);
  }
  return {npcFlee,npcAvoidPursuit,npcLeaveActivity,npcWithdraw};
}
