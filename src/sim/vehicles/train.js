// 运营时间由公共交通传入。车辆拥有里程、速度、停靠位置与门位。
// open 只表示允许登乘。疏散时只提高 door，不接受新乘客。
const RailTrain=(()=>{
  const {dwell,accel}=RailService;
  const sideOf=t=>(t.stop?.island?-1:1)*(t.leg.turn?-t.dir:t.dir);
  function carAt(train,along){
    return train?.cars[1-Math.round(along/RailSection.profile.spacing)]||null;
  }
  function floorPoint(car,x,z,out){
    return world(car,x,RailSection.carriage.carFloor,z,out);
  }
  function runningTime(t,dt,clock,f){
    if(t.approachingGap&&!t.disabled)return t.stop?0:dt*.78;
    if(f)return t.stop?0:dt*clamp(1-(clock-f.at)/1.18,0,1);
    const a=t.slide;
    if(!a)return dt;
    const u=clamp((clock-a.start)/a.duration,0,1);
    return dt*(1-(a.severe ? .31*u : .24*Math.sin(Math.PI*u)));
  }
  function advance(t,dt,time,fault,occupied,physical,lastClock){
    const run=runningTime(t,dt,lastClock,fault);
    t.clock+=run;
    const now=(t.clock+t.phase)%t.period;
    t.cycle=Math.floor((t.clock+t.phase)/t.period);
    let leg=t.legs[0];
    for(const l of t.legs)if(now>=l.start)leg=l;
    const elapsed=now-leg.start;
    const f=clamp((elapsed-dwell)/leg.seconds,0,1), a=Math.min(.42,accel/leg.seconds);
    const progress=(f<a?f*f/(2*a):f>1-a?1-a-(1-f)*(1-f)/(2*a):f-a/2)/(1-a);
    t.leg=leg;t.dir=leg.dir;
    t.s=leg.st.s+progress*leg.distance*t.dir;
    t.speed=leg.distance/leg.seconds*Math.min(1,f/a,(1-f)/a)/(1-a);
    t.stop=elapsed<dwell?leg.platform:null;
    t.next=physical(leg.dest);
    t.left=dwell-elapsed;
    t.eta=dwell+leg.seconds-elapsed;
    t.door=clamp(Math.min(elapsed-.32,dwell-.32-elapsed)/.55,0,1);
    if(fault || t.slide)t.door=0;
    t.open=t.door>.999;
    // 停运时不再接受上车。已在别的列车中的玩家等车停稳后能从原车门疏散。
    const evacuate=fault && occupied;
    if(evacuate)t.door=clamp((time-fault.at-1.18)/.56,0,1);
    return run;
  }
  function car(name,fittings){
    return {name,fittings,position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},visible:false,derailed:false,door:0};
  }
  // 数值车厢使用 YXZ 旋转，纵轴沿局部 X。坐标转换不读取可见性或场景节点。
  const frame={},point={};
  function pose({position,rotation}){
    frame.x=position.x;frame.y=position.y;frame.z=position.z;
    frame.yaw=rotation.y;frame.slope=-rotation.x;frame.roll=rotation.z;
    return frame;
  }
  function world(car,x,y,z,out=point){
    return RigidSupport.point(pose(car),x,y,z,out);
  }
  function local(car,x,y,z,out){
    const {lx,h,lz}=RigidSupport.local(pose(car),x,y,z);
    out.x=lx;out.y=h;out.z=lz;
    return out;
  }
  function onTrack(t,s){
    return t.line.at(s,RailSection.pathOffset(t,s));
  }
  // 终点只交换驾驶端。车身航向和坡度由车厢前后各 2.5 米处的轨面确定。
  // 地下或远处列车也更新里程和位置，避免不可见的车厢留在上一个站台。
  function place(t){
    const {spacing}=RailSection.profile;
    const door=sideOf(t)*t.door;
    for(let i=0;i<t.cars.length;i++){
      const car=t.cars[i],s=t.s+(1-i)*spacing;
      const p=onTrack(t,s),a=onTrack(t,s+2.5),b=onTrack(t,s-2.5);
      const {position,rotation}=car;
      position.x=p.x;position.y=p.y+RailSection.carriage.carOrigin;position.z=p.z;
      rotation.x=0;
      rotation.y=-Math.atan2(a.z-b.z,a.x-b.x);
      rotation.z=Math.atan2(a.y-b.y,Math.hypot(a.x-b.x,a.z-b.z));
      car.door=door;
    }
  }
  function sway(a,u){
    const t=a.train;
    for(let i=0;i<t.cars.length;i++){
      const car=t.cars[i],lag=Math.abs(a.axle.car-i)*.115;
      const k=clamp((u-lag)/(1-lag),0,1);
      const phase=k*Math.PI;
      const swing=(a.severe?k*k:.32*Math.sin(phase))*a.side/(1+lag*2);
      const shift=.79*swing,angle=-car.rotation.y;
      car.position.x-=Math.sin(angle)*shift;
      car.position.z+=Math.cos(angle)*shift;
      car.rotation.y-=a.dir*(.146*swing+.033*Math.sin(phase*3)*Math.sin(phase));
      car.rotation.x+=.125*swing;
    }
  }
  function disable(t){
    t.disabled=true;t.open=false;t.door=0;t.stop=t.slide=t.approachingGap=null;
    for(const car of t.cars)car.door=0;
  }
  return {car,carAt,world,floorPoint,local,advance,sideOf,place,sway,disable};
})();
