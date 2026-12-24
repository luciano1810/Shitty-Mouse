// 作业地点决定所在的道路层。之后每个接触点都在该层取高，避免把坑底当作整条路的标高。
const VehicleRoad=(()=>{
  const elevatedAt=(x,z,h)=>h>(CR3.rawPaving(x,z)??0)+1.1;
  function surface({x,z,base,scope}){
    if(scope&&scope!=='street')return ()=>base;
    if(elevatedAt(x,z,base)){
      const deck=CITYDECK.below(x,z,base+1.2);
      const bridge=CITY3D.bridgeAt(x,z);
      if(deck)return (u,v)=>CR3.deckYAt(deck.h,u,v)??CITYDECK.below(u,v,base+2)?.y??base;
      if(bridge)return (u,v)=>bridge.roadY(bridge.along(u,v));
      return ()=>base;
    }
    if(base<-1.1&&newBayRoads.grade(x,z)!=null)return (u,v)=>newBayRoads.grade(u,v)??base;
    return street;
  }
  function tunnelHeight(car,x,z){
    if(x<544||x>675||z<142||z>269)return null;
    if(!newBayRoads.routes[car.edge?.roadId]&&!newBayRoads.routes[car.conn?.toEdge?.roadId])return null;
    return newBayRoads.grade(x,z);
  }

  // 轮轴也会驶离铺面。路肩、广场和人行道沿用同一层的地表高度。
  const street=(u,v)=>CITYGAME.groundYAt(u*TILE,v*TILE);
  function update(S,dt){
    CONTACT3.vehicles.beginCars();
    const {lerp}=CityMath;
    const SLOPE_D2=72*72;
    const carFrame=S._carFrame=((S._carFrame||0)+1)&1023;
    const paveReady = CR3.pavingReady();
    const hasBridge = !paveReady && !!S.city.bridgeAt;
    for(let i=0;i<S.cars.length;i++){
      const car=S.cars[i];
      if(!car.active||car.effect?.tow)continue;
      const d2=car._d2??0;
      if(d2>195*195&&!car.highway&&!car.effect)continue;
      const set=S.meshes.carGeo[car.type]||S.meshes.carGeo.sedan;
      const yaw=car.yaw+(car.effect?.skid||0);
      if (car.drop){
        car.slope = -car.drop * .86;
      } else if (!car.highway && tunnelHeight(car,car.x,car.z)!=null){
        const dx=Math.sin(car.yaw),dz=Math.cos(car.yaw);
        const h=tunnelHeight(car,car.x,car.z);
        const a=tunnelHeight(car,car.x-dx,car.z-dz)??h,b=tunnelHeight(car,car.x+dx,car.z+dz)??h;
        car.y=h+.0015;car.slope=Math.atan((b-a)*.5);car._paveY=NaN;
      } else if(!car.highway&&RoadCuts.near(car.x,car.z,set.len*car.scale*.6)){
        // 坑沿会随爆炸推进，静止车辆也要按当前轮轴重算，不能沿用上一帧缓存。
        if(car._supportModel!==set||car._supportScale!==car.scale){
          car._supportModel=set;car._supportScale=car.scale;
          car._supports=vehicleFootprint(set,VehicleSupport.tires(set.wheel,car.scale),car.scale);
        }
        const p=RigidSupport.fit({x:car.x,z:car.z,yaw},car._supports,street);
        car.y=p.y;car.slope=p.slope;car._paveY=NaN;
      } else if (!car.highway && paveReady){
        // 仅完全静止或微移车辆复用贴地缓存；中远距离车辆（>26m）隔帧采样双轴坡度并用 lerp 平滑过渡
        const moved2 = isFinite(car._paveX) ? ((car.x - car._paveX) ** 2 + (car.z - car._paveZ) ** 2) : 99;
        const needSlope = !isFinite(car._paveY) || moved2 > (d2 > 676 ? 0.04 : 0.0025);
        if (needSlope && (d2 <= 676 || !isFinite(car._paveY) || ((i + carFrame) & 1) === 0)){
          car._paveX = car.x; car._paveZ = car.z;
          const sample=(x,z)=>tunnelHeight(car,x,z)??CR3.rawPaving(x,z);
          const mid = sample(car.x,car.z) ?? (car.x >= 0 && car.z >= 0 && car.x < 99 && car.z < 94 ? 0 : .013);
          if (d2 > SLOPE_D2){
            car._paveSlope = 0;
            car._paveY = mid + .0015;
          } else {
            const axles = set.wheel.axles, back = axles[0] * car.scale, front = axles[axles.length - 1] * car.scale;
            const dx = car._fx ?? Math.sin(car.yaw), dz = car._fz ?? Math.cos(car.yaw);
            const a = sample(car.x + dx * back, car.z + dz * back) ?? mid;
            const b = sample(car.x + dx * front, car.z + dz * front) ?? mid;
            const grade = Math.abs(b - a) < (front - back) * .22 ? (b - a) / (front - back) : 0;
            const targetSlope = Math.atan(grade);
            car._paveSlope = isFinite(car._paveSlope) && dt > 0 ? lerp(car._paveSlope, targetSlope, Math.min(1, dt * 14)) : targetSlope;
            car._paveY = (grade ? a - grade * back : mid) + .0015;
          }
        }
        car.y = car._paveY;
        car.slope = car._paveSlope || 0;
      } else if (!car.highway && hasBridge){
        const b = S.city.bridgeAt(car.x, car.z);
        car.slope = 0;
        if (b){
          const t = b.along(car.x, car.z);
          car.y = b.height(t) + .018;
          const sign = Math.sin(car.yaw) * b.dx + Math.cos(car.yaw) * b.dz;
          car.slope = Math.atan((b.height(t + .5) - b.height(t - .5)) * sign);
        }
      }
      if(d2<52*52)CONTACT3.vehicles.car(car,set,yaw);
    }
  }
  return {surface,street,elevatedAt,tunnelHeight,update};
})();
