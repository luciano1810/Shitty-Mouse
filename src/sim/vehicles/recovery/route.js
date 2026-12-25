// 清障任务沿可通行的道路进退。只有整辆车在视野外、落点和进场路段畅通时才开进来。
function recoveryRoute(world,events){
  const {TRUCK_SPEC:spec,ease,serviceWorldCenter,serviceHullPoints,flatbedWindow,truckLocalZ}=Flatbed;
  const {elevatedAt,water,road,nearCars,parkedWrecks,visible}=world;
  const {hitActorsDuringSkid,stopSkidVehicle,walkAway,leaveTruck}=events;
  function inView(j,c){
    return visible(c.x,c.z,j.surface(c.x,c.z),4.55)||
      Math.hypot(c.x-rat.x/TILE,c.z-rat.y/TILE)<6;
  }
  function probe(j,lx,lz,angle,elevated,staticOnly=false){
    const {center:c,pts}=serviceHullPoints(j,lx,lz,angle,spec);
    c.y=j.surface(c.x,c.z);
    const v=j.truck;
    let last=c;
    if(v){
      last=serviceWorldCenter(j,v.lx,v.lz,v.angle,spec);
      last.y=j.surface(last.x,last.z);
    }
    if(world.travel(last,c,spec.len,spec.wid,spec.roof,v)<1)return {kind:'wall',x:c.x,z:c.z};
    if(elevated){
      if(Math.abs(lx)>2.35)return {kind:'wall',x:c.x,z:c.z};
      for(const p of pts)if(!world.hasDeck(p.x,p.z,j.base))return {kind:'wall',...p};
    }else{
      for(const p of pts){
        if(world.gap(p.x,p.z,j.surface(p.x,p.z)))return {kind:'gap',...p};
        if(water(p.x,p.z))return {kind:'sea',...p};
      }
    }
    if(staticOnly)return null;
    function meets(x,z,len,wid,yaw){
      return ContactMath.overlap(c.x,c.z,spec.len,spec.wid,c.yaw,x,z,len,wid,yaw);
    }
    function hit(kind,x,z){
      const dx=x-c.x,dz=z-c.z,s=Math.sin(c.yaw),co=Math.cos(c.yaw);
      const u=clamp(co*dx-s*dz,-spec.wid/2,spec.wid/2);
      const v=clamp(s*dx+co*dz,-spec.len/2,spec.len/2);
      return {kind,x:c.x+co*u+s*v,z:c.z-s*u+co*v};
    }
    let trafficHit;
    nearCars(c.x,c.z,spec.hl+4.6,(car,mesh)=>{
      if(trafficHit||car.effect?.tow||car.drop>0||Math.abs(car.y-j.base)>=1.15)return;
      if(car.effect&&j.cars.includes(car.effect))return;
      const k=car.scale||1;
      if(meets(car.x,car.z,mesh.len*k,mesh.wid*k,car.yaw+(car.effect?.skid||0)))
        trafficHit={...hit('car',car.x,car.z),traffic:car,mesh};
    });
    if(trafficHit)return trafficHit;
    for(const car of G.cars){
      if(car===v||car.dead||car.tow||car.towed||Math.abs((car.deckY||0)-j.base)>=1.15||j.cars.includes(car))continue;
      const x=car.x/TILE,z=car.y/TILE;
      if(meets(x,z,car.w/TILE,car.h/TILE,carYaw(car)))return {...hit(car.kind==='flatbed'?'service':'car',x,z),vehicle:car};
    }
    for(const w of j.cars){
      if(w.towed||w.tow||w.lost||Math.abs((w.deckY??w.base??0)-j.base)>=1.15)continue;
      const px=w.w!=null&&w.h!=null;
      const x=px?w.x/TILE:w.x,z=px?w.y/TILE:w.z;
      if(meets(x,z,px?w.w/TILE:w.len||3.2,px?w.h/TILE:w.wid||1.4,(w.yaw||0)+(w.skid||0)))
        return {...hit('wreck',x,z),wreck:w};
    }
    for(const w of parkedWrecks()){
      if(w.towed||w.tow||w.scope!=='street'||Math.abs(w.base-j.base)>=1.15)continue;
      if(meets(w.x,w.z,w.len||3.2,w.wid||1.4,w.yaw||0))return hit('parked',w.x,w.z);
    }
    return null;
  }
  function approach(j,elevated){
    const preferred=j.yaw;
    const dirs=new Set([preferred,preferred+Math.PI]);
    if(!elevated)for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])dirs.add(yaw);
    let best=null,score=0;
    for(const yaw of dirs){
      j.yaw=yaw;
      const stopZ=Flatbed.stopDistance(j);
      // 路边事故车一般不在车道中央。允许绞盘横向牵引，不能让宽车身刮着墙倒车。
      for(const lx of elevated?[0]:[0,1,-1,2,-2]){
        const bias=(yaw===preferred?2:0)-Math.abs(lx);
        let checked=stopZ,last=0;
        // 先排除镜头内和不在道路上的候选，避免堵车时反复对整条路线做碰撞查询。
        for(let z=stopZ+4;z<=35;z+=4){
          if(z+bias<=score)continue;
          const p=serviceWorldCenter(j,lx,z,0,spec);
          if(inView(j,p)||!elevated&&!road(p.x*TILE,p.z*TILE))continue;
          while(checked<=z&&!probe(j,lx,checked,0,elevated,true))checked+=4;
          if(checked<=z)break;
          if(!probe(j,lx,z,0,elevated))last=z;
        }
        if(last){best={yaw,lx,lz:last,stopZ};score=last+bias;}
        if(last>=31)break;
      }
      if(score>=32)break;
    }
    j.yaw=preferred;
    return best;
  }
  function schedule(j,start){
    j.truckStartAt=start;
    j.clearAt=j.at+flatbedWindow(j).endT;
    j.end=Math.max(j.end,j.clearAt+1);
  }
  function beginSkid(j,v,p){
    v.sliding=true;v.t=0;
    v.ratIncidentUntil=G.t+1.25;
    v.side=v.turn??(Math.random()<.5?-1:1);
    v.dirZ=Math.sign(v.vx*Math.sin(j.yaw)+v.vy*Math.cos(j.yaw))||-1;
    v.spinYaw=1.75+Math.random()*.8;
    if(p){
      flattenSkidStain(p);
      v.chiliSlip=spicyStain(p);
      v.ratCrash||=!!p.fromRat;
      v.slipT=1.25;
    }
    events.skid(j,v,p,{x:v.x/TILE,z:v.y/TILE});
  }
  function stepServiceSkid(j,v,dt,elevated){
    const dur=1.25,prev=ease(v.t/dur);
    v.t+=dt;
    // 断刹后继续沿失控轨迹滑出，不能按一般打滑的时长自动收车。
    const u=ease(v.t/dur),delta=v.brakeFailed?dt/dur:u-prev;
    const dx=v.side*spec.slideX*delta,dz=v.dirZ*spec.slideZ*delta,da=v.side*v.spinYaw*delta;
    const steps=Math.max(1,Math.ceil((Math.hypot(dx,dz)+Math.abs(da)*spec.hl)/.24));
    let hit;
    for(let i=0;i<steps;i++){
      const lx=v.lx+dx/steps,lz=v.lz+dz/steps,angle=v.angle+da/steps;
      hit=probe(j,lx,lz,angle,elevated);
      if(hit)break;
      v.lx=lx;v.lz=lz;v.angle=angle;
    }
    v.roll=-v.side*.09*Math.sin(u*Math.PI);
    const speed=Math.hypot(dx,dz)/dt;
    Flatbed.locate(j,v,v.dirZ*speed);
    if(speed>1.5)hitActorsDuringSkid(v);
    if(!v.crashed&&(hit||!v.brakeFailed&&v.t>=1.05)){
      v.hitKind=hit?.kind;
      stopSkidVehicle(v,hit);
    }
  }
  function stepTruck(j,dt){
    const t=G.t-j.at;
    const {arriveT,leaveT,endT}=flatbedWindow(j);
    if(t<arriveT)return;
    const elevated=elevatedAt(j.x,j.z,j.base);
    const v=j.truck;
    if(!v){
      const path=approach(j,elevated);
      if(!path){schedule(j,t+1);return;}
      j.yaw=path.yaw;j.stopZ=path.stopZ;j.truckMaxZ=path.lz-path.stopZ;
      schedule(j,t);
      j.truck=world.addVehicle(Flatbed.create(j,path.lx,path.lz));
      return;
    }
    if(v.crashed){
      v.speed=v.vx=v.vy=0;
      v.roll*=Math.exp(-8*dt);
      if(Math.abs(v.roll)<.002)v.roll=0;
      return;
    }
    world.remember(v,v.x,v.y,v.yaw);
    if(v.slipT>0&&!v.sliding)beginSkid(j,v);
    if(v.sliding){stepServiceSkid(j,v,dt,elevated);return;}
    if(t>=endT&&j.dockZ!=null){
      if(!inView(j,v.pose.center)){
        leaveTruck(j);
        return;
      }
      j.exitDelay=(j.exitDelay||0)+t-endT+dt;
      j.clearAt=G.t+dt;j.end=Math.max(j.end,j.clearAt+1);
    }
    let target=truckLocalZ(t,arriveT,leaveT,j)+(j.exitDelay||0)*5;
    if(j.dockZ!=null&&t<leaveT)target=j.dockZ;
    if(j.dockZ==null)target=Math.min(target,v.lz);
    const prev=v.lz,dz=clamp(target-prev,-dt*10,dt*10);
    if(dz&&!probe(j,v.lx,prev+dz,0,elevated))v.lz+=dz;
    Flatbed.locate(j,v,(v.lz-prev)/dt);
    events.damage(v,dt);
    if(v.slipT>0){beginSkid(j,v);return;}
    if(v.lz===prev)return;
    const zMin=Math.min(prev,v.lz)+spec.centerZ-spec.hl,zMax=Math.max(prev,v.lz)+spec.centerZ+spec.hl;
    const s=Math.sin(j.yaw),c=Math.cos(j.yaw);
    for(const p of G.poops){
      if(p.floor||p.rail||p.onSupport||!canSkidOn(v,p))continue;
      const dx=p.x/TILE-j.x,dz=p.y/TILE-j.z;
      const lx=dx*c-dz*s,lz=dx*s+dz*c;
      const pr=poopRadius3(p);
      if(Math.abs(lx-v.lx)>spec.wid*.5+pr||lz<zMin-pr||lz>zMax+pr)continue;
      if(Math.abs((p.deckY??0)-j.surface(p.x/TILE,p.y/TILE))>.46)continue;
      beginSkid(j,v,p);
      break;
    }
  }
  // 堵车时冻结装载时钟。原车退出视野后才允许重新选路。
  function retryApproach(j,t){
    if(inView(j,j.truck.pose.center)){schedule(j,t-6);return;}
    walkAway(j);j.boarded=false;j.exitDelay=0;j.dockZ=null;
    leaveTruck(j);
    schedule(j,t+1);
  }
  return {stepTruck,retryApproach};
}
