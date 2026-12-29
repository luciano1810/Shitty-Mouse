// 一帧只收集一次车辆位置。让行、路口占用和失灵信号区都使用这组位置。
function trafficStep(S,gapGrid,world){
  const {dist2}=CityMath;
  const {bodyDepth}=RoadFlow;
  const {STREET_CARS}=StreetCapacity;
  const pedestrians=trafficCells(24);
  const scheduled=[];
  // 远景车辆分桶降频更新阈值（覆盖全部可见地面车 195 格 + 缓冲）
  const NEAR_SIM_R2 = 225 * 225;
  const FAR_BUCKETS = 4;

  function prepare(dt,player){
    const {cars}=S;
    const px=player.x,pz=player.z;
    const tick = (S._carTick = ((S._carTick || 0) + 1));
    const bucket = tick % FAR_BUCKETS;
    gapGrid.clear();
    // 与路口邻车索引共用一次扫描，环线内的初始顺序仍是车池顺序。
    for(const loop of S.highways)(loop._cars??=[]).length=0;
    let crashedCount = 0, count=0;
    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active) continue;
      if(car.effect?.tow){
        if(car.effect.towed){car.active=false;car.effect=null;}
        car._stepNow=false;
        continue;
      }
      if (car.effect?.crashed && !car.effect.exploded) crashedCount++;
      const dx = car.x - px, dz = car.z - pz;
      const d2 = dx * dx + dz * dz;
      const isNear = d2 <= 65 * 65 ||
        (d2 <= NEAR_SIM_R2 || car.highway && d2 <= 290 * 290) &&
        (!S.viewValid || world.inView(car.x,car.z,car.highway ? 10 : 6,(car.y || 0) + 1.5));
      car._near = isNear;
      car._d2 = d2;
      if (S.seeding || isNear || car.highway || car.effect || car.drop || car.ambJob || car.fireJob){
        car._stepNow = true;
        car._stepDt = dt + (car._farDt || 0);
        car._farDt = 0;
      } else {
        car._farDt = (car._farDt || 0) + dt;
        if ((i & (FAR_BUCKETS - 1)) === bucket){
          car._stepNow = true;
          car._stepDt = Math.min(0.16, car._farDt);
          car._farDt = 0;
        } else {
          car._stepNow = false;
        }
      }
      // Preserve pool order. Only the spacing and motion passes use this
      // compact list. All active cars still contribute to both spatial grids.
      if(car._stepNow)scheduled[count++]=car;
      if (car._yawCached !== car.yaw){
        car._fx = Math.sin(car.yaw);
        car._fz = Math.cos(car.yaw);
        car._yawCached = car.yaw;
      }
      gapGrid.add(car.x,car.z,car);
      if(i>=STREET_CARS && car.highway && car.loop)car.loop._cars.push(car);
    }
    if(!S.seeding)for(const body of world.streetCars()){
      const lane=body.lane;
      if(lane&&!body.crashed)gapGrid.add(lane.x,lane.z,lane);
    }
    S._crashedCount = crashedCount;
    scheduled.length=count;
    for(let i=0;i<count;i++)spacing(scheduled[i]);
  }
  function spacing(car){
    let best = 999;
    if (!car.highway) (car._nearBodies || (car._nearBodies=[])).length=0;
    for(const list of gapGrid.around(car.x,car.z)){
      best=Math.min(best,S.junctions.leaderGap(car,list));
    }
    car.gap=best;
  }
  // 断刹后巡游和普通车都释放路口，沿惯性方向前进，直到扫掠命中。
  function drift(car,body,dt){
    S.junctions.releaseNode(car);
    const heading=car.yaw+body.skid*.62;
    car.x+=Math.sin(heading)*car.speed*dt;
    car.z+=Math.cos(heading)*car.speed*dt;
  }
  function follow(car,dt){
    if(car.body.brakeFailed){
      const {x,y,z,body}=car;
      advanceRoadSkid(car,body,dt);
      drift(car,body,dt);
      world.finishSlide(car,x,y,z,body.yaw);
      return false;
    }
    car._fx=Math.sin(car.yaw);car._fz=Math.cos(car.yaw);
    spacing(car);
    gapAhead(car);
    S.driving.stepStreetTraffic(car,dt,S.playerRef);
    return car.mode==='drive'&&car.edge===car.trip.targetEdge&&car.trip.skipDir!==car.dir&&
      car.s>=(car.dir>0?car.trip.sF:car.trip.sB)-.1;
  }
  function highwayGaps(){
    /* 高架前车间距（沿闭环顺序，复用排序数组零 GC） */
    for (let i = 0; i < S.highways.length; i++){
      const loop = S.highways[i];
      if (loop.gates) for (const {node} of loop.gates){
        const c = node.clearing;
        if (!c) continue;
        const now = S.simTime;
        const cFx = c._fx !== undefined ? c._fx : Math.sin(c.yaw);
        const cFz = c._fz !== undefined ? c._fz : Math.cos(c.yaw);
        const past = (c.x - node.x) * cFx + (c.z - node.z) * cFz;
        if ((c.speed || 0) < 0.25){
          if (node.clearingStallAt == null) node.clearingStallAt = now;
        } else {
          node.clearingStallAt = null;
        }
        const stalled = node.clearingStallAt != null && now - node.clearingStallAt > 3.2;
        const expired = node.clearingAt != null && now - node.clearingAt > 12;
        if (!c.active || c.effect?.crashed || Math.abs(c.y) > 1.9 ||
            past > 3.6 + c.length3 * .5 || stalled || expired ||
            dist2(c.x, c.z, node.x, node.z) > (7.8 + c.length3 * .5) ** 2){
          node.clearing = null;
          node.clearingAt = null;
          node.clearingStallAt = null;
        }
      }
      const list=loop._cars;
      if (list.length > 1){
        list.sort(function(a, b){ return a.s - b.s; });
        const lastIdx = loop.open ? list.length - 1 : list.length;
        for (let k = 0; k < lastIdx; k++){
          const a = list[k], b = list[(k + 1) % list.length];
          let gap = b.s - a.s;
          if (!loop.open && k === list.length - 1) gap += loop.total;
          a.gap = Math.min(a.gap, gap - .5 * (a.length3 + b.length3));
        }
      }
    }
  }
  function gapAhead(car){
    const {x,z,y,length3,width3,speed}=car;
    for(const group of pedestrians.around(x,z)){
      const gap=trafficGap(group,x*TILE,z*TILE,y,car._fx,car._fz,length3*TILE,width3*TILE,speed*TILE);
      car.gap=Math.min(car.gap,gap/TILE);
    }
  }
  function move(car,stepDt,player){
    const live=!S.seeding;
    const riding=live&&rat.ride?.car===car;
    const x=car.x,y=car.y,z=car.z,yaw=car.yaw+(car.effect?.skid||0);
    const slide=car.effect?.slipT>0||car.effect?.latOff;
    const interact=live&&(car._d2<24*24||car.effect||riding||car.fireJob||car.ambJob);
    if(!interact||!world.contact(car,stepDt)){
      if(live&&car._d2<32*32)world.remember(car,x*TILE,z*TILE,yaw);
      if(car.effect?.brakeFailed)drift(car,car.effect,stepDt);
      else if(car.highway)S.driving.stepHighwayCar(car,stepDt,car._near);
      else{
        S.driving.stepStreetTraffic(car,stepDt,player);
        const tunnelY=world.tunnelHeight(car,car.x,car.z);
        if(tunnelY!=null)car.y=tunnelY+.0015;
      }
      if(car.active&&car.effect&&(slide||car.effect.slipT>0||car.effect.latOff||car.effect.skid||
         car.effect.brakeFailed||car.yaw+(car.effect.skid||0)!==yaw))world.finishSlide(car,x,y,z,yaw);
      car.grace=Math.max(0,(car.grace||0)-stepDt);
    }
  }
  function advance(dt,player){
    if(!S.seeding)S.dispatch.step(player);
    prepare(dt,player);
    highwayGaps();
    pedestrians.clear();
    const users=S.seeding?null:world.users();
    if(users)for(const u of users)pedestrians.add(u.x/TILE,u.y/TILE,u);
    const hasDamage=RoadCuts.sites.length>0;
    for (let i = 0; i < scheduled.length; i++){
      const car = scheduled[i];
      if (!car.active) continue;
      const stepDt = car._stepDt;
      if ((car.effect?.crashed || car.effect?.park || car.effect?.slipT>0 || car.effect?.latOff) && (G.inBuilding || G.floor || world.inRail())) continue;
      if (hasDamage && RoadCuts.hasBridge){
        const hole = RoadCuts.gap(car.x, car.z, car.y);
        if (hole){
          if(!S.seeding&&car.y>1.8&&world.drop(car,hole))continue;
          car.drop = (car.drop || 0) + stepDt;
          if (car.drop > 1.65){ S.junctions.releaseNode(car); if (car.effect) car.effect.lost = true; car.active = false; car.drop = 0; car.effect = null; }
          continue;
        }
        car.drop = 0;
        const reach = car.length3 * .5 + .65;
        const farReach = reach + Math.min(18, Math.max(4, car.speed * 0.9));
        const aheadHole = !car.effect?.crashed && RoadCuts.gap(car.x + car._fx * reach, car.z + car._fz * reach, car.y);
        const warnHole = !aheadHole && !car.effect?.crashed && RoadCuts.gap(car.x + car._fx * farReach, car.z + car._fz * farReach, car.y);
        if (aheadHole){
          const fresh = aheadHole.born != null && G.t - aheadHole.born < 1.05 && car.speed > 9.5;
          if (!fresh) car.gap = Math.min(car.gap ?? 999, 0.15);
        } else if (warnHole){
          car.gap = Math.min(car.gap ?? 999, Math.max(0.5, farReach - reach));
        }
      }else if(hasDamage)car.drop=0;
      if(users?.length&&car._d2<140*140&&!car.effect?.slipT)gapAhead(car);
      move(car,stepDt,player);
    }
    if(!S.seeding&&S.brokenSignalNodes?.length&&!(G.over||G.inBuilding||G.floor))crossTraffic();
  }
  // 红绿灯失灵路口：检测交叉抢行车辆并触发连环碰撞
  function crossTraffic(){
    for (let bi = 0; bi < S.brokenSignalNodes.length; bi++){
      const bn = S.brokenSignalNodes[bi];
      if (!bn.signalBroken || !bn.signalFromRat) continue;
      const zoneR = (bn.clearR || 3.4) + 2.2;
      const zoneR2 = zoneR * zoneR;
      const near = [];
      for(const group of gapGrid.around(bn.x,bn.z)){
        for(const c of group){
          if(!c.active||c.highway&&Math.abs(c.y)>=1.8)continue;
          if(dist2(c.x,c.z,bn.x,bn.z)<=zoneR2)near.push(c);
        }
      }
      for (let a = 0; a < near.length; a++){
        const c1 = near[a];
        for (let b = a + 1; b < near.length; b++){
          const c2 = near[b];
          if (c1.effect?.crashed && c2.effect?.crashed) continue;
          if ((c1.speed || 0) < 0.5 && (c2.speed || 0) < 0.5) continue;
          if (Math.abs((c1.y || 0) - (c2.y || 0)) > 1.2) continue;
          const cosYaw = Math.cos(c1.yaw - c2.yaw);
          if (cosYaw > 0.72 && !c1.effect?.crashed && !c2.effect?.crashed) continue;
          if (bodyDepth(c1, c1.x, c1.z, c1.yaw, c2) <= 0.05) continue;
          world.crossCrash(bn,c1,c2);
          break;
        }
      }
    }
  }
  return {advance,follow};
}
