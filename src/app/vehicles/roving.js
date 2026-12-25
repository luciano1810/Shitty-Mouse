function rovingTraffic(api){
  'use strict';
  const P=Math.PI, T=TILE;
  const {groundAt, knockPerson, nearbyCats, nearbyPeople, nearbyPursuers, now, openSpot, slowPursuer, sound, stunCat, tell, triggerImpact} = api;
  // 路面车辆和配送机器人各有运动轨迹。失控期间沿途只命中同一个人一次。
  function runawayContacts(v,x,y,opts,bot=false){
    const hit=v.hitSet??=new WeakSet();
    function first(actor){
      if(hit.has(actor))return false;
      hit.add(actor);
      return true;
    }
    for(const n of nearbyPeople(x,y,(bot?1.35:1.8)*T)){
      if(!first(n))continue;
      knockPerson(n,v,opts.hitNpcMsg||'车失控了快躲开！！',2.8);
      sound(v,'crash');
    }
    const range=(bot?1.4:1.85)*T;
    for(const u of nearbyPursuers(x,y,range)){
      if(!first(u))continue;
      slowPursuer(u,bot?3.8:4,opts.hitPurMsg||'被失控车辆顶飞！');
      sound(v,'crash');
    }
    for(const c of nearbyCats(x,y,range)){
      if(!first(c))continue;
      stunCat(c,bot?4:4.2,opts.hitCatMsg||'被失控车辆铲飞！');
      sound(v,'crash');
    }
    let hitCar=null,hitMesh=null;
    CL3.impactCars(x/T,v.baseY,y/T,bot?1.15:1.5,(car,mesh)=>{
      if(hitCar||car.effect?.exploded)return;
      hitCar=car;hitMesh=mesh;
    });
    // 对独立行程的车也检查实际车身范围。
    if(!hitCar){
      for(const car of G.cars){
        if(!car.crashed&&!car.floor&&Math.abs(car.deckY-v.baseY)<1.15&&
           carOverPoint(car,x,y,(bot?.55:.9)*T)){hitCar=car;break;}
      }
    }
    return {hitCar,hitMesh};
  }
  function updateWreck(v,t,bot=false){
    EncounterFleet.place(v);
    if(v.towWreck.towed||v.towWreck.tow||t-v.crashAt>=4.5||t<v.smokeT)return;
    v.smokeT=t+(bot?.65:.68);
    const at={x:v.x/T,y:v.baseY+(bot?.55:.65),z:v.y/T,base:v.baseY,scope:'street'};
    WRECK3.plume(at,'dust',bot?.55:.6,bot?.85:.9);
  }
  function tickRovingVehicle(ev,dt,opts={}){
    const m=ev.mesh;
    if(!m)return;
    const t=now();
    if(ev.crashed)return updateWreck(ev,t);
    if(!ev.disrupted){
      // 巡航前先看前方有没有真实车辆，避免穿模
      let blockedAhead=false;
      const fx=Math.sin(ev.yaw),fz=Math.cos(ev.yaw);
      const lookX=ev.x/T+fx*2.9,lookZ=ev.y/T+fz*2.9;
      CL3.impactCars(lookX,ev.baseY,lookZ,1.4,()=>{blockedAhead=true;});
      if(!blockedAhead){
        const spd=opts.cruiseSpeed!=null?opts.cruiseSpeed:ev.speed;
        const change=ev.entry&&LaneChange.step(ev.entry,spd*dt);
        const front=change?change.front:spd*dt,side=change?change.side:0;
        const nx=ev.x+(fx*front+fz*side)*T,ny=ev.y+(fz*front-fx*side)*T;
        const vehClear=(wx,wy)=>openSpot(wx,wy,22,ev,1.65);
        if(vehClear(nx,ny)){
          ev.x=nx;ev.y=ny;ev._turnGoal=null;
          if(change){
            ev.entry.progress=change.next;
            if(change.next>=ev.entry.length)ev.entry=null;
          }
        }else{
          if(change)return;
          // 平滑寻找畅通航向转向，不再原地瞬间 90° 甩头穿楼
          if(ev._turnGoal==null){
            let pickYaw=ev.yaw+P;
            for(const off of [.45,-.45,.9,-.9,1.4,-1.4,P]){
              const a=ev.yaw+off;
              if(vehClear(ev.x+Math.sin(a)*2.6*T,ev.y+Math.cos(a)*2.6*T)){pickYaw=a;break;}
            }
            ev._turnGoal=pickYaw;
          }
          const diff=CityMath.angleDiff(ev.yaw,ev._turnGoal);
          const stepYaw=Math.max(-3.0*dt,Math.min(3.0*dt,diff));
          ev.yaw+=stepYaw;
          if(Math.abs(diff)<.08)ev._turnGoal=null;
        }
        ev.baseY=groundAt(ev.x,ev.y);
        m.position.set(ev.x/T,ev.baseY,ev.y/T);
        ev.heading=ev.yaw+(change?change.steer:0);
        m.rotation.y=ev.heading;
      }
      return;
    }
    // 失控盲冲物理阶段
    ev.runLife=(ev.runLife||0)+dt;
    ev.yaw+=(ev.runDrift||.28)*dt;
    ev.heading=ev.yaw;
    const runSpd=opts.runSpeed||9.2;
    const step=runSpd*dt*T;
    const nx=ev.x+Math.sin(ev.yaw)*step,ny=ev.y+Math.cos(ev.yaw)*step;
    const {hitCar,hitMesh}=runawayContacts(ev,nx,ny,opts);
    const hitWall=!openSpot(nx,ny,19,ev);
    if(hitCar||hitWall||ev.runLife>=(opts.maxRun||2.4)){
      ev.crashed=true;ev.crashAt=t;ev.smokeT=t+.4;
      if(hitWall||hitCar){ev.x-=Math.sin(ev.yaw)*.35*T;ev.y-=Math.cos(ev.yaw)*.35*T;}
      ev.baseY=groundAt(ev.x,ev.y);
      triggerImpact(ev,nx,ny,{
        r:opts.radius||2.5,amount:opts.amount||14,blast:true,glass:true,shake:.55,
        hitCar,hitMesh,label:opts.label||ev.name
      });
      if(opts.crashMsg)tell(ev,opts.crashMsg,'#ff9c5a',17);
      EncounterFleet.wreck(ev,ev.vehicle,(ev.runDrift>=0?1:-1)*.32);
      if(opts.onCrash)opts.onCrash(ev);
      return;
    }
    ev.x=nx;ev.y=ny;ev.baseY=groundAt(ev.x,ev.y);
    m.position.set(ev.x/T,ev.baseY,ev.y/T);
    m.rotation.set(0,ev.yaw,Math.sin(t*16)*.05);
  }
  return {tickRovingVehicle,runawayContacts,updateWreck};
}
