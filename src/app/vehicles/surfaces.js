// 作业地点决定所在的道路层。之后每个接触点都在该层取高，避免把坑底当作整条路的标高。
const VehicleRoad=(()=>{
  const elevatedAt=(x,z,h)=>h>(CR3.rawPaving(x,z)??0)+1.1;
  function surface({x,z,base,scope}){
    if(scope&&scope!=='street')return ()=>base;
    if(elevatedAt(x,z,base)){
      const deck=CITYDECK.below(x,z,base+1.2);
      const bridge=CITY3D.bridgeAt(x,z);
      if(deck)return (u,v)=>{
        const h=CR3.deckYAt(deck.h,u,v)??CITYDECK.below(u,v,base+2)?.y;
        if(h!=null&&!RoadCuts.gap(u,v,h))return h;
        const below=CITYDECK.below(u,v,(h??base)-.8);
        if(below&&!RoadCuts.gap(u,v,below.y))return below.y;
        return street(u,v);
      };
      if(bridge)return (u,v)=>{
        const h=bridge.roadY(bridge.along(u,v));
        return RoadCuts.gap(u,v,h)?street(u,v):h;
      };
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
  // 履带、巡游车和车载乘员用相同的道路标高。成对接触点估计横坡，
  // 再由已有刚体求解前后俯仰。坡口旁的隧道顶或桥下路面不能撑起车身。
  function align(p,x,z,yaw,base,points){
    const floor=surface({x,z,base});
    const sample=(u,v)=>{
      const h=floor(u,v);
      return h!=null&&Math.abs(h-base)<.92?h:base;
    };
    const s=Math.sin(yaw),c=Math.cos(yaw);
    let dh=0,span=0;
    for(const q of points){
      const y=sample(x+c*q.x+s*q.z,z-s*q.x+c*q.z);
      dh+=Math.sign(q.x)*(y-base);
      span+=Math.abs(q.x);
    }
    p.x=x;p.z=z;p.yaw=yaw;
    p.roll=span?Math.atan(clamp(dh/span,-.22,.22)):0;
    return RigidSupport.fit(p,points,sample);
  }
  // 统一判断某点是否位于当前层的车行道内，排除人行道、海域和断桥缺口。
  function carriage(x,z,base=0){
    if(elevatedAt(x,z,base)){
      const deck=CITYDECK.below(x,z,base+2);
      if(deck)return !RoadCuts.gap(x,z,deck.y);
      const bridge=CITY3D.bridgeAt(x,z);
      if(!bridge||Math.abs(bridge.across(x,z))>bridge.roadWidth*.5)return false;
      const y=bridge.roadY(bridge.along(x,z));
      return y!=null&&!RoadCuts.gap(x,z,y);
    }
    const y=base<-1.1?newBayRoads.grade(x,z):null;
    if(y!=null)return !RoadCuts.gap(x,z,y);
    if(CITY3D.isSea(x,z))return false;
    const onRoad=RoadDesign.inOldCity(x,z)
      ?(isRoadCell(Math.floor(x),Math.floor(z))||CR3.carriageAt(x,z))
      :(CR3.pavingReady()?CR3.carriageAt(x,z):isRoadCell(Math.floor(x),Math.floor(z)));
    if(!onRoad)return false;
    const bridge=CITY3D.bridgeAt(x,z);
    if(bridge&&Math.abs(bridge.across(x,z))>bridge.roadWidth*.5)return false;
    return !RoadCuts.gap(x,z,street(x,z));
  }
  function elevatedAxes(x,z,base){
    const deck=CITYDECK.below(x,z,base+2);
    if(deck)return [{x:x+deck.tz*deck.lateral,z:z-deck.tx*deck.lateral,
      yaw:Math.atan2(deck.tx,deck.tz),width:(deck.w-CITYDECK.margin)*2,laneOff:0,dist:Math.abs(deck.lateral)}];
    const bridge=CITY3D.bridgeAt(x,z);
    if(bridge){
      const c=bridge.point(bridge.along(x,z),0);
      return [{x:c.x,z:c.z,yaw:Math.atan2(bridge.dx,bridge.dz),width:bridge.roadWidth,laneOff:0,dist:Math.abs(bridge.across(x,z))}];
    }
    return [];
  }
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
      } else if(car.edge?.guided&&!car.effect?.crashed){
        const lane=car.edge.laneF;
        const behind=LaneGraph.polyAt(lane.pts,lane.cum,car.s-1.4);
        const ahead=LaneGraph.polyAt(lane.pts,lane.cum,car.s+1.4);
        car.slope=Math.atan2(ahead.y-behind.y,Math.hypot(ahead.x-behind.x,ahead.z-behind.z));
        car._paveY=NaN;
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
          const mid = sample(car.x,car.z) ?? RoadDesign.terrainY(car.x,car.z);
          if (d2 > SLOPE_D2){
            car._paveSlope = 0;
            car._paveY = mid + .0015;
          } else {
            const axles = set.wheel.axles, back = axles[0] * car.scale, front = axles[axles.length - 1] * car.scale;
            const dx=Math.sin(yaw),dz=Math.cos(yaw);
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
  return {surface,street,align,elevatedAt,tunnelHeight,carriage,elevatedAxes,update};
})();
