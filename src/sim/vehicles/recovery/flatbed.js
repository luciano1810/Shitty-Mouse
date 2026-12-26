// 平板车按作业地点的朝向进退。车身、车轮、车门和交通占道均从现场坐标换算。
const Flatbed = (() => {
  'use strict';
  function flatbedWindow(j){
    const arriveT=j.truckStartAt??(j.fire?13:1),extra=j.exitDelay||0;
    if(!j.fire)return {arriveT,loadT:arriveT+10,leaveT:arriveT+15,endT:arriveT+24+extra};
    return {arriveT,loadT:arriveT+11,leaveT:arriveT+17,endT:arriveT+26+extra};
  }
  const {smooth01:ease}=CityMath;
  // 板面取防滑筋上沿，前端留出绞盘。后铰链是斜板、装载面与模型的共同基准。
  const bed={rear:-3.51,front:1.07,stop:.74,half:1.07,top:.713,reach:1.7,toe:.24,thickness:.084};
  const wheels=[
    ...VehicleSupport.tires({axles:[2.24],track:.88,R:.36,tire:.26}),
    ...[.94,.68].flatMap(track=>VehicleSupport.tires({axles:[-1.24,-2.26],track,R:.31,tire:.22}))
  ];
  const trackHalf=Math.max(...wheels.map(w=>Math.abs(w.x)+w.tire*.5));
  const truckLocalZ=(t,arriveT,leaveT,j)=>(j.dockZ??j.stopZ)+j.truckMaxZ*(1-ease((t-arriveT)/6)+ease((t-leaveT)/9));
  function jobWorld(j,lx,lz){
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    return {x:j.x+lx*c+lz*s,z:j.z-lx*s+lz*c};
  }
  const centerZ=-.55;
  const TRUCK_SPEC={
    centerZ,hl:3.45,hw:.96,trackHalf,len:7.0,wid:2.18,roof:2.35,slideX:3.6,slideZ:4.2,
    // 车架以模型原点定位，行人接触以碰撞盒中心定位。
    wheels,tires:wheels.map(w=>({...w,z:w.z-centerZ})),bed,
    cab:{z:2.1,depth:1.88,bottom:.34}
  };
  function serviceWorldCenter(j,lx,lz,localYaw,spec){
    const ap=jobWorld(j,lx,lz),wy=(j.yaw||0)+localYaw;
    return {x:ap.x+Math.sin(wy)*spec.centerZ,z:ap.z+Math.cos(wy)*spec.centerZ,yaw:wy};
  }
  function serviceHullPoints(j,lx,lz,localYaw,spec){
    const c=serviceWorldCenter(j,lx,lz,localYaw,spec);
    const s=Math.sin(c.yaw),co=Math.cos(c.yaw);
    // 横向按实际外侧胎缘采样，保证正常进退不压人行道或悬出桥边。
    const hl=spec.hl-.22,hw=spec.trackHalf;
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
  // 任务只记录进退计划。活动车身从进场到退场保持同一身份，碰撞、搭乘和破坏不引用渲染对象。
  function create(j,lx,lz){
    const {len,wid}=TRUCK_SPEC;
    const truck={kind:'flatbed',w:len*TILE,h:wid*TILE,lx,lz,angle:0,roll:0,
      speed:0,yaw:j.yaw,deckY:j.base,slipT:0,burning:0,parts:[]};
    locate(j,truck,0);
    return truck;
  }
  function locate(j,v,speed){
    const center=serviceWorldCenter(j,v.lx,v.lz,v.angle,TRUCK_SPEC);
    v.x=center.x*TILE;v.y=center.z*TILE;v.yaw=center.yaw;
    v.speed=Math.abs(speed)*TILE;
    v.vx=Math.sin(v.yaw)*speed*TILE;v.vy=Math.cos(v.yaw)*speed*TILE;
  }
  function place(j,t,footprint){
    const v=j.truck;
    const truck=v.pose={...jobWorld(j,v.lx,v.lz),yaw:v.yaw,roll:v.roll};
    const rough=RoadCuts.near(truck.x,truck.z,bed.reach-bed.rear);
    RigidSupport.fit(truck,rough?footprint():wheels,j.surface);
    truck.center=RigidSupport.point(truck,0,0,TRUCK_SPEC.centerZ);
    truck.center.yaw=truck.yaw;
    v.x=truck.center.x*TILE;v.y=truck.center.z*TILE;v.deckY=truck.center.y;

    const {loadT,leaveT}=flatbedWindow(j);
    const unfold=v.sliding||v.crashed?0:ease(t-loadT+1)*ease(leaveT-t);
    const hinge=RigidSupport.point(truck,0,bed.top,bed.rear);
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
    Object.assign(hinge,{yaw:truck.yaw,slope:Math.atan2(drop,run),roll:truck.roll});
    truck.ramp={hinge,run,drop};
  }
  function blocks(jobs,users){
    for(const j of jobs){
      if(!j.road||j.clearAt<G.t-1.7)continue;
      if(!j.boarded||j.cars.some(c=>!c.tow&&!c.towed)){
        users.push({x:j.x*TILE,y:j.z*TILE,height:j.base,radius:1.34*TILE,vx:0,vy:0});
      }
      const v=j.truck;
      if(!v||v.lost)continue;
      const p=v.pose.center;
      if(v.sliding||v.crashed){
        users.push({x:p.x*TILE,y:p.z*TILE,height:p.y,radius:2.2*TILE,vx:0,vy:0});
      }else{
        const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
        for(const k of [1.6,-1.6])users.push({x:(p.x+s*k)*TILE,y:(p.z+c*k)*TILE,height:p.y,radius:1.55*TILE,vx:0,vy:0});
      }
    }
  }

  return {TRUCK_SPEC, ease, jobWorld, serviceWorldCenter, serviceHullPoints, flatbedWindow, truckLocalZ, stopDistance, create, locate, place, blocks};
})();
