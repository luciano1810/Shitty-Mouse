// 站台、门廊和过道共用小步长，冲刺或斜走时也要经过门框和座椅的边界。
function transitWalkSteps(distance){
  return Math.max(1,Math.ceil(distance/Math.min(.078,CONTACT3.mouse.snout*.87)));
}

// 玩家走进车门后采用车厢局部坐标，站立、优先座与车内破坏使用同一节车厢。
function carriageRide({session,pos,place,cabin,localPoint,hubFloor,terminalOpen}){
  const {sideOf}=RailTrain;
  const {spacing}=RailSection.profile;
  const {platformY}=RailSection.station;
  const {carFloor,seatU,seatV,poleU,poleV}=RailSection.carriage;
  const {hubOf}=CITY3D.stationIndex;
  const nearestGate=u=>spacing*clamp(Math.round(u/spacing),-1,1);
  const exitOnly=t=>!t.disabled && t.door>.999 && BAYTRACK.hold(t.line);
  const atDoor=s=>Math.abs(s.u-nearestGate(s.u))<1.16 && (s.st.island?Math.abs(s.v)>2:Math.abs(s.v)<4.87);
  const walkTo=(x,y,step)=>x+clamp(y-x,-step,step);
  function crossDoor(s,t,u,w){
    // 列车的纵向以线路里程为正。共站的两条线按相反的里程方向使用同一座站台。
    s.train=t;s.mode='train';
    s.along=u*t.leg.st.orient;
    s.cross=(w-1.36)*sideOf(t);s.entering=true;
    s.tangent=null;
    placeInCar(s);
  }
  function placeInCar(s){
    // 按每节刚性车厢的实际姿态求落脚点，弯道上不在两座车之间漂移。
    const car=currentCar(s);
    if(s.priority&&car.fittings[s.priority.slot]?.broken)s.priority=null;
    const delta=s.priority?.x??(s.along-nearestGate(s.along)),cross=s.priority?.z??s.cross;
    const a=-car.rotation.y;
    if(s.tangent!=null){
      const angle=s.tangent-a;
      C3.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle));
    }
    s.tangent=a;
    place(RailTrain.world(car,delta,carFloor+(s.priority?.504:0),cross,localPoint));
  }
  function leaveOnTrack(s){
    const t=s.train;
    s.priority=null;s.scenic=null;
    s.mode='track';s.track=t.line;s.mileage=t.s+s.along;
    s.offset=RailSection.pathOffset(t,s.mileage)+s.cross;
    s.entering=false;s.train=null;s.tangent=null;
    place(BAYTRACK.walk(s,0,0));
  }
  function alight(s){
    const t=s.train;
    if(t && exitOnly(t) && !t.stop){leaveOnTrack(s);return;}
    if(!t?.stop || !t.open && !exitOnly(t))return;
    if(t.stop.hubId!==s.st.hubId)Assignments.tick('citytrip',1);
    s.st=t.stop;s.line=t.line;s.preferred=t.line.id;
    s.level=hubFloor(hubOf(s.st),s.st.id);
    s.mode='platform';s.dir=t.leg.side;s.tangent=null;
    s.u=s.along*t.leg.st.orient;
    s.v=s.dir*(s.st.island?3.2:1.36+Math.abs(s.cross));
    s.train=null;s.scenic=null;s.grace=session.time+.35;
    place(pos(s.st,s.u,s.v,platformY));
    if(s.dir===1 && s.st.terminalLink){
      if(terminalOpen())UI3.toast('沿黄色箭头直行至站台中部，过闸即到 T1 出发厅','info',4);
      else UI3.toast('T1 直达闸口已关闭，请从站厅下楼绕行','warn',4);
    }
  }
  function carMove(s,dx,dz,dt){
    const t=s.train,bearing=s.tangent||0,ux=Math.cos(bearing),uz=Math.sin(bearing);
    if(s.priority){
      if(Math.hypot(dx,dz)<.0001){placeInCar(s);return;}
      s.priority=null;
    }
    if(s.scenic){
      if(Math.hypot(dx,dz)<.0001){placeInCar(s);return;}
      s.scenic=null;
    }
    const step=dt*4.3,side=sideOf(t),unlocked=t.open && t.left>1 || exitOnly(t);
    let u=s.along+dx*ux+dz*uz,v=s.cross+dz*ux-dx*uz;
    if(s.entering){
      // 只有从站台走过门槛后才向过道收步，避免在门槛上反复切换站台和车厢。
      u=s.along;v=walkTo(s.cross,0,step);
      if(Math.abs(v)<.035)s.entering=false;
    }
    u=clamp(u,-10.22,10.22);
    const offset=Math.abs(u-nearestGate(u));
    const canExit=unlocked && offset<.68 && !s.entering;
    if(!s.entering){
      const q=cabin.clip(u,v,rat.ang-bearing);
      u=q.x;v=q.z;
    }
    const slot='seat:'+Math.sign(u-nearestGate(u))+':'+Math.sign(v);
    const car=RailTrain.carAt(t,u);
    const width=offset<.74?.79:offset>3.10?.356:car?.fittings[slot]?.broken?.76:.362;
    if(s.entering || canExit && v*side>0){
      s.cross=v;
    }else s.cross=clamp(v,-width,width);
    s.along=u;
    if(canExit && s.cross*side>=1.31){
      alight(s);return;
    }
    placeInCar(s);
  }
  function currentCar(s){
    return RailTrain.carAt(s.train,s.along);
  }
  function cabinHit(at,amount){
    const s=session.active;
    if(s?.mode!=='train'||s.entering)return false;
    const car=currentCar(s);
    if(!car)return false;
    const tip=RailTrain.local(car,at.x,at.y,at.z,localPoint);
    const k=Math.sign(tip.x),side=Math.sign(tip.z);
    for(const type of ['pole','seat']){
      const o=car.fittings[type+':'+k+':'+side];
      if(!o || o.broken)continue;
      const d=type==='pole'?Math.hypot(tip.x-k*poleU,tip.z-side*poleV):
        Math.hypot(Math.max(0,Math.abs(tip.x-k*seatU)-1.07),Math.max(0,Math.abs(tip.z-side*seatV)-.196));
      if(d>.16)continue;
      CITYDAMAGE.damage(o,amount,false,true,{...at,car});
      return true;
    }
    return false;
  }
  return {nearestGate,atDoor,crossDoor,placeInCar,leaveOnTrack,carMove,currentCar,cabinHit};
}
