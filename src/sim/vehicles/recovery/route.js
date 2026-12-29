// 清障任务沿可通行的道路进退。只有整辆车在视野外、落点和进场路段畅通时才开进来。
function recoveryRoute(world,events){
  const {TRUCK_SPEC:spec,ease,serviceWorldCenter,serviceHullPoints,flatbedWindow,truckLocalZ}=Flatbed;
  const {elevatedAt,water,carriage,visible}=world;
  const {hitActorsDuringSkid,stopSkidVehicle,walkAway,leaveTruck}=events;
  function inView(j,c){
    const y=j.surface(c.x,c.z);
    if(Math.hypot(c.x-rat.x/TILE,c.z-rat.y/TILE)<12)return true;
    const s=Math.sin(c.yaw||0),co=Math.cos(c.yaw||0);
    if(visible(c.x,c.z,y,4.55)||
       visible(c.x+s*spec.hl,c.z+co*spec.hl,y,2.2)||
       visible(c.x-s*spec.hl,c.z-co*spec.hl,y,2.2))return true;
    const r=Math.abs(s)*spec.hl+Math.abs(co)*spec.hw+.6;
    const rz=Math.abs(co)*spec.hl+Math.abs(s)*spec.hw+.6;
    return world.recentVisible({x0:c.x-r,x1:c.x+r,z0:c.z-rz,z1:c.z+rz,top:spec.roof+.5},y);
  }
  function probe(j,lx,lz,angle,elevated,staticOnly=false,stayOnRoad=true){
    const {center:c,pts}=serviceHullPoints(j,lx,lz,angle,spec);
    c.y=j.surface(c.x,c.z);
    const v=j.truck;
    let last=c;
    if(v){
      last=serviceWorldCenter(j,v.lx,v.lz,v.angle,spec);
      last.y=j.surface(last.x,last.z);
    }
    const impact=world.travel(v,last,c,spec.len,spec.wid,spec.roof,!staticOnly,j.cars);
    if(impact){
      const {first,firstMesh,x,z}=impact;
      if(!first)return {kind:'wall',x:c.x,z:c.z};
      const dx=x-c.x,dz=z-c.z,s=Math.sin(c.yaw),co=Math.cos(c.yaw);
      const u=clamp(co*dx-s*dz,-spec.wid/2,spec.wid/2);
      const along=clamp(s*dx+co*dz,-spec.len/2,spec.len/2);
      const hit={x:c.x+co*u+s*along,z:c.z-s*u+co*along};
      if(firstMesh)return {...hit,kind:'car',traffic:first,mesh:firstMesh};
      if(j.cars.includes(first))return {...hit,kind:'wreck',wreck:first};
      return {...hit,kind:first.kind==='flatbed'?'service':'car',vehicle:first};
    }
    for(const p of pts){
      if(stayOnRoad||elevated){
        if(!carriage(p.x,p.z,j.base))return {kind:elevated?'wall':'curb',...p};
      }else{
        if(world.gap(p.x,p.z,j.surface(p.x,p.z)))return {kind:'gap',...p};
        if(water(p.x,p.z))return {kind:'sea',...p};
      }
    }
    return null;
  }
  // 直接投影既有路网中线和切向，使窄路居中、宽路靠原车道、斜路/弯道对齐真实车行道。
  function candidates(j,elevated){
    const list=[],seen=[];
    const add=(yaw,lxs)=>{
      for(const lx of lxs){
        if(Math.abs(lx)>5.5)continue;
        if(seen.some(s=>Math.abs(Math.sin(s.yaw-yaw))<.12&&Math.cos(s.yaw-yaw)>.9&&Math.abs(s.lx-lx)<.25))continue;
        seen.push({yaw,lx});
        list.push({yaw,lx});
      }
    };
    const axes=world.roadAxes?.(j.x,j.z,j.base)||[];
    const halfTruck=spec.wid*.5;
    for(const axis of axes){
      const dirs=Math.cos(axis.yaw-j.yaw)>=0?[axis.yaw,axis.yaw+Math.PI]:[axis.yaw+Math.PI,axis.yaw];
      const room=Math.max(0,(axis.width||3)*.5-halfTruck-.14);
      for(const yaw of dirs){
        const s=Math.sin(yaw),c=Math.cos(yaw);
        const center=(axis.x-j.x)*c-(axis.z-j.z)*s;
        const lxs=[clamp(0,center-room,center+room),center];
        if(room>.35){
          const off=Math.min(room,axis.laneOff||room);
          lxs.push(center-off,center+off);
        }
        add(yaw,lxs);
      }
    }
    if(!list.length){
      const dirs=new Set([j.yaw,j.yaw+Math.PI]);
      if(!elevated)for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])dirs.add(yaw);
      const lxs=elevated?[0]:[0,.5,-.5,1,-1,1.5,-1.5,2,-2,3,-3,4,-4,5,-5];
      for(const yaw of dirs)add(yaw,lxs);
    }
    return list;
  }
  function approach(j,elevated){
    const preferred=j.yaw;
    let best=null,score=-Infinity;
    for(const {yaw,lx} of candidates(j,elevated)){
      j.yaw=yaw;
      const stopZ=Flatbed.stopDistance(j);
      const bias=Math.cos(yaw-preferred)*2-Math.abs(lx);
      let checked=stopZ,last=0;
      for(let z=stopZ+4;z<=56;z+=4){
        if(z+bias<=score)continue;
        const p=serviceWorldCenter(j,lx,z,0,spec);
        if(inView(j,p)||!carriage(p.x,p.z,j.base))continue;
        while(checked<=z){
          // 首次派车仍沿用静态路面筛选。若刚因堵车退回，再查途中排队车辆，
          // 防止只看起点空位便反复派到同一条进不来的车道。
          if(probe(j,lx,checked,0,elevated,!j.retryTraffic))break;
          checked+=2;
        }
        if(checked<=z)break;
        if(!probe(j,lx,z,0,elevated))last=z;
      }
      if(last&&last+bias>score){best={yaw,lx,lz:last,stopZ};score=last+bias;}
      if(best&&last>=48&&Math.abs(lx)<=2)break;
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
      hit=probe(j,lx,lz,angle,elevated,false,false);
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
      j.retryTraffic=false;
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
    if(v.reversingOut){
      if(!inView(j,v.pose.center)){retryApproach(j,t);return;}
      const prev=v.lz,dz=dt*6;
      if(!probe(j,v.lx,prev+dz,0,elevated))v.lz+=dz;
      Flatbed.locate(j,v,(v.lz-prev)/dt);
      events.damage(v,dt);
      if(v.slipT>0){beginSkid(j,v);return;}
      return;
    }
    let target=truckLocalZ(t,arriveT,leaveT,j)+(j.exitDelay||0)*5;
    if(j.dockZ!=null&&t<leaveT)target=j.dockZ;
    if(j.dockZ==null)target=Math.min(target,v.lz);
    const prev=v.lz,dz=clamp(target-prev,-dt*10,dt*10);
    if(dz&&!probe(j,v.lx,prev+dz,0,elevated)){
      v.lz+=dz;
      v.blockedT=0;
    }else if(dz<0&&j.dockZ==null){
      v.blockedT=(v.blockedT||0)+dt;
      if(v.blockedT>3.5){
        if(v.lz<=j.stopZ+2.5){j.dockZ=v.lz;v.blockedT=0;}
        else if(!inView(j,v.pose.center)){retryApproach(j,t);return;}
        else{v.reversingOut=true;v.blockedT=0;return;}
      }
    }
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
      if(!rollVehicleSkid(v,p,v)){
        events.squash?.(p);
        continue;
      }
      beginSkid(j,v,p);
      break;
    }
  }
  // 堵车时冻结装载时钟。原车退出视野后才允许重新选路。
  function retryApproach(j,t){
    if(inView(j,j.truck.pose.center)){schedule(j,t-6);return;}
    walkAway(j);j.boarded=false;j.exitDelay=0;j.dockZ=null;
    j.retryTraffic=true;
    leaveTruck(j);
    schedule(j,t+1);
  }
  return {stepTruck,retryApproach};
}
