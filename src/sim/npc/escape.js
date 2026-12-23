function pedestrianEscape({fireNear,npcPassable,npcMakeRoom,npcEndMeeting}){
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
        const angle=away+a,dx=Math.cos(angle),dy=Math.sin(angle);
        let room=0,firePen=0;
        for(let t=12;t<=144;t+=12){
          const x=n.x+dx*t,y=n.y+dy*t;
          if((onRoad||n.fleeGoal)?isBlockedAt(x,y,11):!npcPassable(x,y))break;
          if(!firePen&&fireNear(n,x,y,76))firePen=170;
          room=t;
        }
        if(!room)continue;
        let score=room+34*Math.cos(a)+13*Math.cos(angle-n.ang)-firePen;
        if(stalled)score+=44*Math.abs(Math.sin(a))+(Math.sign(a)===prefSide?14:0);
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
    const u=speed?npcMakeRoom(n,Math.cos(n.escapeAngle),Math.sin(n.escapeAngle),speed):null;
    const k=1-Math.exp(-dt*10);
    n.vx+=((u?u.x*speed:0)-n.vx)*k;n.vy+=((u?u.y*speed:0)-n.vy)*k;
  }

  // 追捕警车/警犬/坦克逼近时，沿街普通路人主动靠边让路避险。
  function npcAvoidPursuit(n,dt){
    if(!G.pursuit || G.pursuit.level<2 || G.floor!==0 || G.inBuilding)return false;
    if(!n || n.dead || n.rail || n.airportStaff || n.burning || n.launched)return false;
    const units=G.pursuit.units;
    if(!units || !units.length)return false;
    let rx=0,ry=0,closest=null,minD=Infinity,hits=0;
    for(const u of units){
      if(u.dead || u.altitude)continue;
      if(!u.engaged && Math.hypot(u.vx||0,u.vy||0)<=35)continue;
      const hr=u.role==='tank'?240:155;
      const dx=n.x-u.x,dy=n.y-u.y,d=Math.hypot(dx,dy);
      if(d>=hr)continue;
      const w=1/Math.max(20,d);
      rx+=(d>1?dx/d:-Math.cos(n.ang))*w;
      ry+=(d>1?dy/d:-Math.sin(n.ang))*w;
      hits++;
      if(d<minD){minD=d;closest=u;}
    }
    if(!hits || !closest)return false;
    n.avoidingHazard=true;
    if(n.meeting)npcEndMeeting(n);
    if(n.state==='watch'||n.state==='curious'||n.state==='notice'){
      n.state='walk';n.t=0;n.watchPt=n.watchSource=null;n.cameraman=false;
    }
    n.restT=0;n.activity=null;n.path=[];n.pathT=0;
    if((n._pursuitSayCd||0)<G.t){
      n._pursuitSayCd=G.t+7;
      const txt=closest.role==='tank'?'坦克开过来了，快跑！':
        pick(['警车来了，快让路！','有追捕，大家靠边！','快闪开，别挡道！']);
      n.bubble={txt,life:2.0,max:2.0};
    }
    if(n.seatMix>0){
      n.seatMix=Math.max(0,n.seatMix-6.5*dt);
      if(n.seatMix>.38){n.vx*=Math.exp(-16*dt);n.vy*=Math.exp(-16*dt);return true;}
    }
    const baseAng=Math.hypot(rx,ry)>1e-4?Math.atan2(ry,rx):(n.ang+Math.PI);
    let bestAng=null,bestScore=-1e9;
    for(const off of [0,.45,-.45,.9,-.9,1.35,-1.35,2.0,-2.0,Math.PI]){
      const a=baseAng+off,tx=n.x+Math.cos(a)*24,ty=n.y+Math.sin(a)*24;
      if(!npcPassable(tx,ty,11))continue;
      const sc=Math.hypot(tx-closest.x,ty-closest.y)-Math.abs(off)*14;
      if(sc>bestScore){bestScore=sc;bestAng=a;}
    }
    const k=1-Math.exp(-dt*18);
    if(bestAng==null){n.vx*=1-k;n.vy*=1-k;return true;}
    const sp=clamp(n.def.speed*1.55,108,158);
    n.vx+=(Math.cos(bestAng)*sp-n.vx)*k;
    n.vy+=(Math.sin(bestAng)*sp-n.vy)*k;
    return true;
  }
  return {npcFlee,npcAvoidPursuit};
}
