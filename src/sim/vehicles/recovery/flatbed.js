// 平板车按作业地点的朝向进退。车身、车轮、车门和交通占道均从现场坐标换算。
const Flatbed = (() => {
  'use strict';
  function flatbedWindow(j){
    const arriveT=j.truckStartAt??(j.fire?13:1),extra=j.exitDelay||0;
    if(!j.fire)return {arriveT,loadT:arriveT+10,leaveT:arriveT+15,endT:arriveT+24+extra};
    return {arriveT,loadT:arriveT+11,leaveT:arriveT+17,endT:arriveT+26+extra};
  }
  const ease=t=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
  const truckLocalZ=(t,arriveT,leaveT,maxZ=31)=>3.4+(maxZ??31)*(1-ease((t-arriveT)/6)+ease((t-leaveT)/9));
  function jobWorld(j,lx,lz){
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    return {x:j.x+lx*c+lz*s,z:j.z-lx*s+lz*c};
  }
  const TRUCK_SPEC={
    centerZ:-.55,hl:3.45,hw:.96,len:7.0,wid:2.18,roof:2.35,slideX:3.6,slideZ:4.2,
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
  function pose(j,t=G.t-j.at){
    if(!j.road)return null;
    const {arriveT,leaveT,endT}=flatbedWindow(j);
    const sk=j.truckSkid;
    if(t>=endT||sk?.exploded||(!sk&&t<arriveT))return null;
    const lx=sk?sk.curLx:0;
    const lz=sk?sk.curLz:j.truckZ??truckLocalZ(t,arriveT,leaveT,j.truckMaxZ);
    const angle=sk?sk.curYaw:0;
    return {lx,lz,angle,roll:sk?sk.roll:0,center:serviceWorldCenter(j,lx,lz,angle,TRUCK_SPEC)};
  }
  function blocks(jobs,users){
    for(const j of jobs){
      if(!j.road||j.clearAt<G.t-1.7)continue;
      users.push({x:j.x*TILE,y:j.z*TILE,height:j.base,radius:1.34*TILE,vx:0,vy:0});
      const truck=pose(j);
      if(!truck)continue;
      const p=truck.center;
      if(j.truckSkid){
        users.push({x:p.x*TILE,y:p.z*TILE,height:j.base,radius:2.2*TILE,vx:0,vy:0});
      }else{
        const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
        for(const k of [1.6,-1.6])users.push({x:(p.x+s*k)*TILE,y:(p.z+c*k)*TILE,height:j.base,radius:1.55*TILE,vx:0,vy:0});
      }
    }
  }

  return {TRUCK_SPEC, ease, jobWorld, serviceWorldCenter, serviceHullPoints, flatbedWindow, truckLocalZ, pose, blocks};
})();
