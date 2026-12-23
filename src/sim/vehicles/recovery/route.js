// 进退和打滑走同一条探路路径。车与车比较完整朝向包围盒，路面、护栏和接缝检查车身采样点。
function recoveryRoute(jobs,world,events){
  const {TRUCK_SPEC,ease,jobWorld,serviceWorldCenter,serviceHullPoints,flatbedWindow,truckLocalZ}=Flatbed;
  const {elevatedAt,building,water,blocked,road,bridge,nearCars,parkedWrecks,carYaw,visible}=world;
  const {hitActorsDuringSkid,stopSkidVehicle,tickSkidBurn,walkAway}=events;
  function bestApproachPath(x,z,base,fallbackYaw){
    const elevated=elevatedAt(x,z,base);
    if(elevated)return {yaw:fallbackYaw,maxZ:28};
    const cands=[fallbackYaw,fallbackYaw+Math.PI,0,Math.PI*.5,Math.PI,-Math.PI*.5];
    let bestYaw=fallbackYaw, bestClear=-1, bestMaxZ=10;
    for(const yaw of cands){
      const s=Math.sin(yaw),c=Math.cos(yaw);
      let clearDist=0, roadBonus=0;
      for(let d=4;d<=34;d+=2){
        const px=x+s*d, pz=z+c*d;
        if(building(px,pz)||water(px,pz)||blocked(px,pz,14,1.8))break;
        clearDist=d;
        if(road(px*TILE,pz*TILE))roadBonus+=1.5;
      }
      const score=clearDist+roadBonus+(yaw===fallbackYaw?2:0);
      if(score>bestClear){
        bestClear=score;
        bestYaw=yaw;
        bestMaxZ=Math.max(6,Math.min(31,clearDist-3.4));
      }
    }
    return {yaw:bestYaw,maxZ:bestMaxZ};
  }
  function probe(j,lx,lz,angle,elevated,mask){
    const {center:c,pts}=serviceHullPoints(j,lx,lz,angle,TRUCK_SPEC);
    function meets(x,z,len,wid,yaw){
      return ContactMath.overlap(c.x,c.z,TRUCK_SPEC.len,TRUCK_SPEC.wid,c.yaw,x,z,len,wid,yaw);
    }
    function hit(kind,x,z){
      const dx=x-c.x,dz=z-c.z,s=Math.sin(c.yaw),co=Math.cos(c.yaw);
      const u=clamp(co*dx-s*dz,-TRUCK_SPEC.wid/2,TRUCK_SPEC.wid/2);
      const v=clamp(s*dx+co*dz,-TRUCK_SPEC.len/2,TRUCK_SPEC.len/2);
      return {kind,x:c.x+co*u+s*v,z:c.z-s*u+co*v};
    }
    let trafficHit;
    nearCars(c.x,c.z,TRUCK_SPEC.hl+4.6,(car,mesh)=>{
      if(trafficHit||car.drop>0||Math.abs(car.y-j.base)>=1.15)return;
      if(car.effect&&j.cars.includes(car.effect))return;
      const k=car.scale||1;
      if(meets(car.x,car.z,mesh.len*k,mesh.wid*k,car.yaw+(car.effect?.skid||0)))
        trafficHit={...hit('car',car.x,car.z),traffic:car,mesh};
    });
    if(trafficHit)return trafficHit;
    for(const car of G.cars){
      if(car.dead||Math.abs((car.deckY||0)-j.base)>=1.15||j.cars.includes(car))continue;
      const x=car.x/TILE,z=car.y/TILE;
      if(meets(x,z,car.w/TILE,car.h/TILE,carYaw(car)))return {...hit('car',x,z),legacy:car};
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
    for(const other of jobs){
      if(other===j||Math.abs(other.base-j.base)>=1.15)continue;
      const p=Flatbed.pose(other)?.center;
      if(p&&meets(p.x,p.z,TRUCK_SPEC.len,TRUCK_SPEC.wid,p.yaw))return hit('service',p.x,p.z);
    }
    if(elevated){
      if(Math.abs(lx)>2.35)return {kind:'wall',x:c.x,z:c.z};
      for(const p of pts)if(!bridge(p.x,p.z))return {kind:'wall',...p};
    }else{
      for(let i=0;i<pts.length;i++){
        if(mask?.[i])continue;
        const {x,z}=pts[i];
        if(water(x,z))return {kind:'sea',x,z};
        if(building(x,z)||blocked(x,z,10,1.85))return {kind:'wall',x,z};
      }
    }
    return null;
  }
  function staticOverlapMask(j,lz,elevated){
    if(elevated)return null;
    const {pts}=serviceHullPoints(j,0,lz,0,TRUCK_SPEC);
    return pts.map(({x,z})=>!!(building(x,z)||blocked(x,z,10,1.85)));
  }
  function stepServiceSkid(j,sk,dt,spec){
    const dur=1.25;
    const prevT=sk.t;
    sk.t+=dt;
    if(!sk.stopped){
      const elevated=elevatedAt(j.x,j.z,j.base);
      const u0=ease(prevT/dur),u1=ease(sk.t/dur);
      const goalLx=sk.side*spec.slideX;
      const goalLz=sk.lz+sk.dirZ*spec.slideZ;
      const goalYaw=sk.side*sk.spinYaw;
      const dLx=goalLx*(u1-u0),dLz=(goalLz-sk.lz)*(u1-u0),dYaw=goalYaw*(u1-u0);
      const distMove=Math.hypot(dLx,dLz);
      const steps=Math.max(1,Math.ceil(distMove/.24+Math.abs(dYaw)*spec.hl/.24));
      let collided=null;
      for(let s=1;s<=steps;s++){
        const candLx=sk.curLx+dLx/steps;
        const candLz=sk.curLz+dLz/steps;
        const candYaw=sk.curYaw+dYaw/steps;
        const movedFromStart=Math.hypot(candLx,candLz-sk.lz);
        const mask=movedFromStart<.45 ? sk.startMask : null;
        const hit=probe(j,candLx,candLz,candYaw,elevated,mask);
        if(hit){
          collided=hit;
          break;
        }
        sk.curLx=candLx;
        sk.curLz=candLz;
        sk.curYaw=candYaw;
      }
      sk.roll=-sk.side*.09*Math.sin(u1*Math.PI);
      const epNow=jobWorld(j,sk.curLx,sk.curLz);
      sk.x=epNow.x*TILE;sk.y=epNow.z*TILE;
      const spd=dt>0?distMove/dt:0;
      if(spd>1.5)hitActorsDuringSkid(j,sk,spec,spd);
      if(collided){
        stopSkidVehicle(j,sk,spec,collided);
      }else if(sk.t>=1.05){
        stopSkidVehicle(j,sk,spec,null);
      }
    }else if(sk.roll){
      // 撞停后车身侧倾迅速阻尼回落，不再穿模滑动
      sk.roll*=Math.exp(-8*dt);
      if(Math.abs(sk.roll)<.002)sk.roll=0;
    }
    tickSkidBurn(j,sk,dt,spec.blastLabel,spec.burnLabel,spec.blastR,spec.blastPow);
  }
  function truckInView(j,z){
    const p=serviceWorldCenter(j,0,z,0,TRUCK_SPEC);
    return visible(p.x,p.z,j.base,4.2);
  }
  function stepTruck(j,dt){
    if(!j.road)return;
    const t=G.t-j.at;
    const {arriveT,leaveT,endT}=flatbedWindow(j);
    if(j.truckSkid){
      stepServiceSkid(j,j.truckSkid,dt,TRUCK_SPEC);
      return;
    }
    if(t>=endT && j.truckZ!=null && j.dockZ!=null){
      // Keep driving until the rear of the loaded truck leaves the camera.
      if(truckInView(j,j.truckZ)){
        j.exitDelay=(j.exitDelay||0)+t-endT+dt;
        j.clearAt=G.t+dt;j.end=Math.max(j.end,j.clearAt+1);
      }else{j.truckZ=null;return;}
    }else if(t<arriveT||t>=endT){j.truckZ=null;return;}
    let wantZ=truckLocalZ(t,arriveT,leaveT,j.truckMaxZ)+(j.dockZ==null?0:j.dockZ-3.4)+(j.exitDelay||0)*5;
    if(j.dockZ!=null && t<leaveT)wantZ=j.dockZ;
    if(j.dockZ==null && j.truckZ!=null)wantZ=Math.min(wantZ,j.truckZ);
    const prevZ=j.truckZ??wantZ;
    let curZ=wantZ;
    const elevated=elevatedAt(j.x,j.z,j.base);
    // 正常进出场时同样探测前方车辆与障碍，遇堵暂停等待而不是直接车穿车/穿墙
    if(Math.abs(wantZ-prevZ)>.02){
      let stepZ=prevZ+Math.sign(wantZ-prevZ)*Math.min(Math.abs(wantZ-prevZ),Math.max(.35,dt*10));
      // A long tick must not skip over the winching position into the wreck.
      if(prevZ>7 && stepZ<6.95)stepZ=6.95;
      const hit=probe(j,0,stepZ,0,elevated);
      if(hit && hit.kind!=='wreck')curZ=prevZ;
      else curZ=stepZ;
    }
    j.truckZ=curZ;
    if(!G.poops?.length||Math.abs(curZ-prevZ)<.02)return;
    const zMin=Math.min(prevZ,curZ)-3.0,zMax=Math.max(prevZ,curZ)+3.0;
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    for(const p of G.poops){
      if(!p||p.debris||p.expired||p.flat||p.leak||(p.grip??0)<=0||p.floor!==0||p.rail)continue;
      if(G.pursuit&&!p.fromRat)continue;
      if(elevated?(p.deckY==null||Math.abs(p.deckY-j.base)>.46):(p.deckY!=null))continue;
      const dx=p.x/TILE-j.x,dz=p.y/TILE-j.z;
      const lx=dx*c-dz*s,lz=dx*s+dz*c;
      const pr=poopRadius3(p);
      if(Math.abs(lx)>1.55+pr||lz<zMin-pr||lz>zMax+pr)continue;
      p.flat=true;p.slipChance=0;p.grip=0;p.r*=.66;
      p.smear=clamp((p.smear||0)+.35,0,1);
      const hitLz=clamp(lz,Math.min(prevZ,curZ),Math.max(prevZ,curZ));
      const wp=jobWorld(j,0,hitLz);
      const side=Math.random()<.5?-1:1;
      const chili=p.type==='chili'||p.type==='chilmilk'||p.type==='hotfish';
      const dirZ=curZ>=prevZ?1:-1;
      for(const car of j.cars)car.tow=null;
      const sk=j.truckSkid={
        kind:'flatbed',at:G.t,t:0,lz:hitLz,curLx:0,curLz:hitLz,curYaw:0,roll:0,dirZ,side,
        spinYaw:1.75+Math.random()*.8,
        startMask:staticOverlapMask(j,hitLz,elevated),
        x:wp.x*TILE,y:wp.z*TILE,deckY:j.base,
        chili,stopped:false,burning:0,exploded:false,ratCrash:!!p.fromRat
      };
      events.skid(j,sk,p,wp);
      break;
    }
  }
  // A blocked truck cannot winch a wreck from across the street. Re-dispatch
  // on the longest free stretch beside the incident instead of advancing load time.
  function retryApproach(j,t){
    // Let a visible truck wait in place and keep probing the same lane.
    // Only replace an approach when both ends of the change are out of view.
    const original=j.yaw;
    const keepTruck=()=>{
      j.yaw=original;
      j.truckStartAt=t-6;
      j.clearAt=j.at+flatbedWindow(j).endT;
      j.end=Math.max(j.end,j.clearAt+1);
    };
    if(j.truckZ!=null && truckInView(j,j.truckZ))return keepTruck();
    const elevated=elevatedAt(j.x,j.z,j.base);
    let best=0,yaw=original;
    for(const offset of elevated?[0,Math.PI]:[0,Math.PI,Math.PI/2,-Math.PI/2]){
      j.yaw=original+offset;
      for(let z=6.5;z<=24;z+=1.5){
        const hit=probe(j,0,z,0,elevated);
        if(hit&&hit.kind!=='wreck')break;
        if(z>best){best=z;yaw=j.yaw;}
      }
    }
    j.yaw=yaw;
    if(j.truckZ!=null && (!best || truckInView(j,best)))return keepTruck();
    walkAway(j);j.boarded=false;j.exitDelay=0;j.dockZ=null;
    j.truckZ=null;
    j.truckStartAt=t+1;
    j.truckMaxZ=best?best-3.4:j.truckMaxZ;
    j.clearAt=j.at+flatbedWindow(j).endT;
    j.end=Math.max(j.end,j.clearAt+1);
  }
  return {bestApproachPath,truckInView,stepTruck,retryApproach};
}
