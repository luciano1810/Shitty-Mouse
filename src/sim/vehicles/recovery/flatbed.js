// 平板车按作业地点的朝向进退。车身、车轮、车门和交通占道均从现场坐标换算。
const Flatbed = (() => {
  'use strict';
  function flatbedWindow(j){
    const arriveT=j.truckStartAt??(j.fire?13:1),extra=j.exitDelay||0;
    if(!j.fire)return {arriveT,loadT:arriveT+10,leaveT:arriveT+15,endT:arriveT+24+extra};
    return {arriveT,loadT:arriveT+11,leaveT:arriveT+17,endT:arriveT+26+extra};
  }
  const ease=t=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
  // 板面取防滑筋上沿，前端留出绞盘。后铰链是斜板、装载面与模型的共同基准。
  const bed={rear:-3.51,front:1.07,stop:.74,half:1.07,top:.713,reach:1.7,toe:.24,thickness:.084};
  const wheels=[
    ...VehicleSupport.tires({axles:[2.24],track:.88,R:.36,tire:.26}),
    ...[.94,.68].flatMap(track=>VehicleSupport.tires({axles:[-1.24,-2.26],track,R:.31,tire:.22}))
  ];
  const truckLocalZ=(t,arriveT,leaveT,j)=>(j.dockZ??j.stopZ)+j.truckMaxZ*(1-ease((t-arriveT)/6)+ease((t-leaveT)/9));
  function jobWorld(j,lx,lz){
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    return {x:j.x+lx*c+lz*s,z:j.z-lx*s+lz*c};
  }
  const TRUCK_SPEC={
    centerZ:-.55,hl:3.45,hw:.96,len:7.0,wid:2.18,roof:2.35,slideX:3.6,slideZ:4.2,
    wheels,bed,
    burnLabel:'板车马上要炸了！',fireLabel:'板车液压油起火！要炸了！',
    crashLabel:'板车撞墙起火！要炸了！',carCrashLabel:'板车打滑撞车了！要炸了！',
    blastLabel:'板车爆炸',blastR:6.0,blastPow:1.9
  };
  function serviceWorldCenter(j,lx,lz,localYaw,spec){
    const ap=jobWorld(j,lx,lz),wy=(j.yaw||0)+localYaw;
    return {x:ap.x+Math.sin(wy)*spec.centerZ,z:ap.z+Math.cos(wy)*spec.centerZ,yaw:wy};
  }
  function serviceHullPoints(j,lx,lz,localYaw,spec){
    const c=serviceWorldCenter(j,lx,lz,localYaw,spec);
    const s=Math.sin(c.yaw),co=Math.cos(c.yaw);
    const hl=spec.hl-.22,hw=spec.hw-.14;
    const pts=[];
    for(const v of [-hl,0,hl]){
      for(const u of [-hw,0,hw]){
        pts.push({x:c.x+co*u+s*v,z:c.z-s*u+co*v});
      }
    }
    for(const v of [-hl*.5,hl*.5]){
      for(const u of [-hw,hw]){
        pts.push({x:c.x+co*u+s*v,z:c.z-s*u+co*v});
      }
    }
    return {center:c,pts};
  }
  // 停车位置保证展开后的斜板落在车头外，长轴距车和横停残骸按各自投影计。
  function stopDistance(j){
    let extent=0;
    for(const car of j.cars){
      const p=car.z==null?trafficWreckPose(car):car;
      const delta=p.yaw-j.yaw;
      const front=(p.x-j.x)*Math.sin(j.yaw)+(p.z-j.z)*Math.cos(j.yaw);
      extent=Math.max(extent,front+Math.max(p.len,p.len*Math.abs(Math.cos(delta))+p.wid*Math.abs(Math.sin(delta)))*.5);
    }
    return bed.reach-bed.rear+extent+.15;
  }
  function place(j,t,footprint){
    const sk=j.truckSkid;
    if(j.truckZ==null||sk?.exploded)return null;
    const lx=sk?sk.curLx:0,lz=sk?sk.curLz:j.truckZ;
    const angle=sk?sk.curYaw:0;
    const truck={...jobWorld(j,lx,lz),yaw:j.yaw+angle,lx,lz,angle,roll:sk?sk.roll:0};
    const rough=RoadCuts.near(truck.x,truck.z,bed.reach-bed.rear);
    VehicleSupport.fit(truck,rough?footprint():wheels,j.surface);
    truck.center=VehicleSupport.point(truck,0,0,TRUCK_SPEC.centerZ);
    truck.center.yaw=truck.yaw;

    const {loadT,leaveT}=flatbedWindow(j);
    const unfold=sk?0:ease(t-loadT+1)*ease(leaveT-t);
    const hinge=VehicleSupport.point(truck,0,bed.top,bed.rear);
    const run=.9+(bed.reach-.9)*unfold;
    const s=Math.sin(truck.yaw),c=Math.cos(truck.yaw);
    // 同一块硬板沿铰链落下，接触到第一处坑沿就停止。板底厚度在足端收成楔形。
    // 只需解下降角，不重复搜索前后轮坡度。
    let drop=Infinity;
    const cuts=rough?12:2,widthSteps=rough?6:1;
    const camber=Math.sin(truck.roll)*Math.cos(truck.slope);
    for(let i=1;i<=cuts;i++){
      const u=i/cuts,d=u*run;
      const x=hinge.x-d*s,z=hinge.z-d*c;
      const thickness=bed.thickness*Math.min(1,(1-u)/bed.toe);
      for(let k=-widthSteps;k<=widthSteps;k++){
        const offset=bed.half*k/widthSteps;
        const y=j.surface(x+c*offset,z-s*offset);
        drop=Math.min(drop,(hinge.y+offset*camber-y-thickness)/u);
      }
    }
    drop=Math.min(drop,.48+(drop-.48)*unfold);
    truck.ramp={hinge,run,drop};
    return truck;
  }
  function blocks(jobs,users){
    for(const j of jobs){
      if(!j.road||j.clearAt<G.t-1.7)continue;
      if(!j.boarded||j.cars.some(c=>!c.tow&&!c.towed)){
        users.push({x:j.x*TILE,y:j.z*TILE,height:j.base,radius:1.34*TILE,vx:0,vy:0});
      }
      const truck=j.truck;
      if(!truck)continue;
      const p=truck.center;
      if(j.truckSkid){
        users.push({x:p.x*TILE,y:p.z*TILE,height:p.y,radius:2.2*TILE,vx:0,vy:0});
      }else{
        const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
        for(const k of [1.6,-1.6])users.push({x:(p.x+s*k)*TILE,y:(p.z+c*k)*TILE,height:p.y,radius:1.55*TILE,vx:0,vy:0});
      }
    }
  }

  return {TRUCK_SPEC, ease, jobWorld, serviceWorldCenter, serviceHullPoints, flatbedWindow, truckLocalZ, stopDistance, place, blocks};
})();
