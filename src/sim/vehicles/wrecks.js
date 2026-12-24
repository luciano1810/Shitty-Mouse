// 坠落、停放和路网车辆统一以车架最低点落地。静置后只在路面或车身变化时重算。
// 载运期间车架由承运车控制，车壳和碰撞体仍引用同一个实体。
function vehicleWrecks(surface,prepare){
  const carWrecks=[];
  function buildChassis(w){
    const {geometry,points}=prepare(w);
    RecoveryLoad.chassis(w.body||w,w,geometry,points);
  }
  function parkCarWreck(w,landed=false){
    buildChassis(w);
    const owner=w.body||w;
    owner.rest={x:w.x,z:w.z,yaw:w.yaw};
    w.surface=surface(w);
    w._blastAge=w.exploded?(landed?1:0):null;
    w._jolt=.72;
    settle(w,owner);
    if(!carWrecks.includes(w))carWrecks.push(w);
    return w;
  }
  function trafficWreck(body){
    parkCarWreck({body,scope:'street',exploded:true,...trafficWreckPose(body)});
  }
  function explodeCarWreck(w){
    buildChassis(w);
    w._blastAge=0;w._jolt=.9;
  }
  function joltCarWreck(w){w._jolt=1;}
  function settle(w,owner){
    const p=owner.rest;
    const t=w._blastAge??1;
    const kick=w.exploded&&t<1?.31*Math.exp(-3*t)*Math.sin(10*t)*(w.side||1):0;
    const jolt=w._jolt>0?Math.sin(w._jolt*24)*.065*w._jolt:0;
    const roll=owner.chassis.roll+kick+jolt;
    if(p.roll===roll&&p.revision===RoadCuts.revision&&t>=1)return;
    p.roll=roll;p.revision=RoadCuts.revision;
    VehicleSupport.fit(p,owner.chassis.floor,w.surface,.42);
    if(w.exploded)p.y+=Math.max(0,t*(5.7-8.6*t));
  }
  function update(dt){
    for(let i=carWrecks.length-1;i>=0;i--){
      const w=carWrecks[i],owner=w.body||w;
      if(owner.towed||owner.lost){carWrecks.splice(i,1);continue;}
      if(w._blastAge!=null)w._blastAge+=dt;
      if(w._jolt>0)w._jolt=Math.max(0,w._jolt-dt*4.4);
      if(!owner.tow)settle(w,owner);
    }
  }
  // Only shrink persistent flame sprites near a burned shell. Fire spread,
  // damage, extinguishing and the initial explosion keep their full radii.
  function flameExtent(x,z,base,scope,extent){
    for(const w of carWrecks){
      const owner=w.body||w;
      if(!w.exploded||owner.lost||owner.towed||owner.tow||
         w.scope!==scope||Math.abs(w.base-base)>.86)continue;
      const {x:cx,z:cz,yaw}=owner.rest;
      const dx=x-cx,dz=z-cz;
      if(Math.abs(dx)+Math.abs(dz)>w.len+8)continue;
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      const end=Math.max(0,Math.abs(dx*sin+dz*cos)-w.len*.5);
      const side=Math.max(0,Math.abs(dx*cos-dz*sin)-w.wid*.5);
      extent=Math.min(extent,.42+.32*Math.hypot(end,side));
    }
    return extent;
  }
  return {list:carWrecks,update,reset(){carWrecks.length=0;},trafficWreck,parkCarWreck,
    explodeCarWreck,joltCarWreck,flameExtent};
}
