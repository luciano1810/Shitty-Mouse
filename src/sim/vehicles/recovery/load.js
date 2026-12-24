// 装载物沿当前路面、斜板、车板连续换支撑。绑好后只随载具的刚体变换，
// 世界坐标不再叠加出事位置的高度或拖车位移。
const RecoveryLoad=(()=>{
  const {bed}=Flatbed.TRUCK_SPEC;
  const {cos,sin,max,min}=Math;

  function chassis(owner,shape,geometry,points){
    const sx=shape.wid/geometry.wid,sy=sx*(shape.exploded?.66:.91);
    const sz=shape.len/geometry.len*(shape.exploded?.91:1);
    const floor=points.map(p=>({x:p.x*sx,y:p.y*sy,z:p.z*sz}));
    owner.chassis={sx,sy,sz,floor,roll:(shape.exploded?.17:.085)*(shape.side||1)};
  }
  function connect(car){
    const p=car.z==null?trafficWreckPose(car):car;
    const {len,wid,x,z,yaw,kind,base}=p;
    const wheels=p.wheel||{axles:[-.308*len,.308*len],R:.171*wid,tire:.125*wid,track:.435*wid};
    const shape=car.chassis;
    const floor=shape?.floor||VehicleSupport.tires(wheels,p.wheel?p.scale:1);
    const stop=min((bed.rear+bed.front)*.5,bed.stop-len*.5);
    let bottom=Infinity;
    for(const q of floor){
      if(stop+q.z>=bed.rear&&stop+q.z<=bed.front&&Math.abs(q.x)<=bed.half)
        bottom=min(bottom,q.y-(q.radius||0));
    }
    // 长车的车轴可能跨过整块托盘，此时车架落在托盘上。
    if(bottom===Infinity)bottom=0;
    return {from:{x,z,yaw,kind,base,len,wid},stop,floor,bottom,align:0};
  }
  function load(j,car,progress){
    const p=car.tow??=connect(car);
    const {from,stop,bottom,floor}=p;
    const a=p.align=max(progress,p.align),truck=j.truck;
    const dest=VehicleSupport.point(truck,0,bed.top-bottom,stop);
    if(a===1){
      p.x=dest.x;p.y=dest.y;p.z=dest.z;
      p.yaw=truck.yaw;p.slope=truck.slope;p.roll=0;
      return;
    }
    const delta=truck.yaw-from.yaw;
    const turn=Flatbed.ease(a/.56);
    p.yaw=from.yaw+Math.atan2(sin(delta),cos(delta))*turn;
    p.roll=(car.chassis?.roll||car.restRoll||0)*(1-turn);
    p.x=from.x+(dest.x-from.x)*a;
    p.z=from.z+(dest.z-from.z)*a;
    const {hinge,run,drop}=truck.ramp;
    const s=sin(truck.yaw),c=cos(truck.yaw);
    function height(x,z){
      const ground=j.surface(x,z);
      const dx=x-hinge.x,dz=z-hinge.z;
      const side=dx*c-dz*s,d=dx*s+dz*c;
      if(Math.abs(side)>bed.half||d< -run||d>(bed.front-bed.rear)*cos(truck.slope))return ground;
      return max(ground,d<0?hinge.y+drop*d/run:VehicleSupport.top(truck,x,z,bed.top));
    }
    VehicleSupport.fit(p,floor,height,.55);
  }
  return {load,chassis};
})();
