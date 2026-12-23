// 场馆来客由所属区域持有。G.npcs 与班次乘客不会再推进同一人。
function venueVisitors(safety,destroyed,move){
  const PI=Math.PI,east=PI/2;
  function create(p,seed,prop,phone){
    const a=p.actor=spawnNPC(p.kind,0,0,{seed});
    Object.assign(a.look,{hasUmb:false,prop,bag:false,phone,scale:Math.min(1.045,a.look.scale)});
    return a;
  }
  function watching(dx,dz,yaw){
    return dx*dx+dz*dz<5.4&&dx*Math.sin(yaw)+dz*Math.cos(yaw)>0;
  }
  function intact(o){
    return o&&!o.broken&&!o._hidden&&!o.destroyed&&(!o.wreckKey||!destroyed(o.wreckKey));
  }
  function waitAtStation(p,occupied,now,dt){
    const actor=p.actor,dx=rat.x/TILE-p.X,dz=rat.y/TILE-p.Z;
    const watches=occupied&&watching(dx,dz,p.yaw);
    actor.state=watches?'curious':'idle';
    actor.lookDown=watches?.72:.102+.077*Math.sin(now*.76+p.phase);
    actor.lookAngle=watches?Math.atan2(dz,dx):actor.ang+.26*Math.sin(now*.7+p.phase);
    actor.attention=watches?.23:0;
    actor.seatMix=clamp(actor.seatMix+(intact(p.seat)?1:-1)*dt*2.2,0,1);
  }
  function hazardAt(p,level,x,z){
    const px=x*TILE,py=z*TILE;
    const alert=safety.escape(p.actor,'visitor',px,py);
    if(alert)return {kind:'fire',x:alert.closest.x/TILE,z:alert.closest.y/TILE,dx:alert.dx,dz:alert.dy};
    if(G.poops.length){
      for(const q of G.poops){
        if(q.debris || q.expired || q.rail || (q.floor||0)!==0 || q.deckY!=null)continue;
        if(level===3 && !G.inBuilding)continue;
        if(Math.hypot(q.x-px,q.y-py)<106)return {kind:'poop',x:q.x/TILE,z:q.y/TILE};
      }
    }
    return null;
  }
  function pose(p,now,dt,owner,first,level){
    let x=p.x,z=p.z,yaw=p.yaw;
    // 人到达等候区后，原岗位仍有危险就继续等。
    const haz=hazardAt(p,level,p.px??x,p.pz??z)||(p.depart!=null&&hazardAt(p,level,x,z));
    const damaged=p.wait&&!intact(owner);
    if(p.end){
      // 两头各留一秒转身，起步和停步各用半秒变速。
      const len=p.end-p.z,ramp=.5,travel=len/p.speed+ramp,leg=travel+1;
      const phase=(now+p.phase)%(2*leg),back=phase>=leg,t=phase%leg;
      const u=Math.min(t,travel),d=u<ramp?p.speed*.5*u*u/ramp:
        u>travel-ramp?len-p.speed*.5*(travel-u)**2/ramp:p.speed*(u-.5*ramp);
      z+=back?len-d:d;
      yaw=(back?PI:0)+PI*CityMath.smooth01(t-travel);
    }else if(damaged || (haz && p.wait)){
      if(p.depart==null||p.depart>now)p.depart=first?now-10:now;
      const dx=p.wait[0]-x,dz=p.wait[1]-z;
      const t=Math.min(1,(now-p.depart)*(haz?1.45:1.03)/Math.max(.1,Math.hypot(dx,dz)));
      x+=dx*t;z+=dz*t;
      yaw=Math.atan2(dx,dz);
    }else p.depart=null;
    // 无预设退避点或仍在危险范围内时，按碰撞探测选择可达的侧退位置（绝不穿柜台/穿墙/穿长椅）。
    const tile=TILE;
    const canStand=(tx,tz)=>safety.passable(p.actor,tx*tile,tz*tile,'visitor');
    let pushX=0,pushZ=0;
    if(haz){
      const rx=x-haz.x,rz=z-haz.z,rd=Math.hypot(rx,rz)||1;
      const want=Math.max(0,(haz.kind==='fire'?3.8:2.7)-rd);
      if(want>0&&haz.kind==='fire'){
        const d=Math.min(2.4,want);
        pushX=haz.dx*d;pushZ=haz.dz*d;
      }else if(want>0){
        const baseA=Math.atan2(rz,rx), distTry=Math.min(2.4,want);
        for(const off of [0,.55,-.55,1.1,-1.1,1.65,-1.65]){
          const a=baseA+off;
          const cx=x+Math.cos(a)*distTry, cz=z+Math.sin(a)*distTry;
          if(canStand(cx,cz)){pushX=cx-x;pushZ=cz-z;break;}
        }
      }
    }
    p.evadeX=(p.evadeX||0)+(pushX-(p.evadeX||0))*Math.min(1,dt*6);
    p.evadeZ=(p.evadeZ||0)+(pushZ-(p.evadeZ||0))*Math.min(1,dt*6);
    if(Math.abs(p.evadeX)+Math.abs(p.evadeZ)>.02){
      const nx=x+p.evadeX, nz=z+p.evadeZ;
      if(canStand(nx,nz)){
        x=nx;z=nz;
        if(haz)yaw=Math.atan2(p.evadeX,p.evadeZ);
      }else{
        p.evadeX*=0.4;p.evadeZ*=0.4;
      }
    }
    const a=p.actor;
    if(haz){
      if(haz.kind==='poop'){
        a.stinkUntil=Math.max(a.stinkUntil||0,now+1.2);
        a.stinkFrom={x:haz.x*tile,y:haz.z*tile};
      }
      if((p.hazSayCd||0)<now){
        p.hazSayCd=now+6;
        a.bubble={txt:haz.kind==='fire'?'着火了！快离开！':'好臭，离远点！',life:2.0,max:2.0};
      }
    }
    if(!first&&(x!==p.px||z!==p.pz)){
      // 离座时只让开本人坐过的家具。对所有中间位置做常规扫掠，退避和返回都不能跨墙。
      const dx=x-p.px,dz=z-p.pz;
      const k=Math.min(1,dt*(haz?3.8:1.65)/Math.hypot(dx,dz));
      move(a,dx*k*tile,dz*k*tile,11,p.seat?owner:null);
      safety.finishStep(a,p.px*tile,p.pz*tile);
      x=a.x/tile;z=a.y/tile;
    }
    const dx=first?0:x-p.px,dz=first?0:z-p.pz,delta=Math.hypot(dx,dz);
    a.x=x*tile;a.y=z*tile;a.ang=east-yaw;
    a.vx=dx*tile/dt;a.vy=dz*tile/dt;
    humanStride(a,delta,dt);
    a.walkSpeed=delta*tile/dt;
    const seated=p.seat&&!damaged&&!haz&&Math.hypot(x-p.x,z-p.z)<.025,moving=a.walkSpeed>4;
    a.seatMix=seated?1:0;
    const rx=rat.x/tile-x,rz=rat.y/tile-z;
    const watch=!haz&&!moving&&watching(rx,rz,yaw);
    a.state=moving?'walk':watch?'curious':'routine';
    a.attention=watch?.23:0;
    a.lookDown=watch?.72:.103+.068*Math.sin(now*.76+p.phase);
    a.lookAngle=watch?Math.atan2(rz,rx):a.ang+.24*Math.sin(now*.67+p.phase);
    const cue=(now+p.phase)%(8.3+(p.seed%33)*.11);
    a.activity=!watch&&!moving&&!haz&&cue<3.6?(damaged?'survey':p.action):null;
    a.activityPhase=a.activity?cue/3.6:0;
    // 骨架的持杯层只在常规 walk 状态启用，坐姿与步速仍由 seatMix、walkSpeed 控制。
    a.cup=seated&&p.action==='sip';
    if(a.cup&&!watch)a.state='walk';
    p.px=x;p.pz=z;p.last=now;
    p.angle=yaw;
  }
  return {pose,create,intact,waitAtStation};
}
