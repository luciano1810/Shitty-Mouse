// 装载物沿当前路面、斜板、车板连续换支撑。绑好后只随载具的刚体变换，
// 世界坐标不再叠加出事位置的高度或拖车位移。
const RecoveryLoad=(()=>{
  const {bed}=Flatbed.TRUCK_SPEC;
  const {cos,sin,max,min}=Math;

  function chassis(owner,shape,{geometry,points,roof,sections}){
    const sx=shape.wid/geometry.wid,sy=sx*(shape.exploded?.66:.91);
    const sz=shape.len/geometry.len*(shape.exploded?.91:1);
    const floor=points.map(p=>({x:p.x*sx,y:p.y*sy,z:p.z*sz}));
    const roll=(shape.exploded?.17:.085)*(shape.side||1);
    frame(owner,shape,floor,roll,sx,sy,sz,roof*sy);
    owner.chassis.sections=sections.map(b=>({
      x:(b.left+b.right)*sx*.5,z:(b.start+b.end)*sz*.5,
      w:(b.right-b.left)*sx,d:(b.end-b.start)*sz,low:b.low*sy,high:b.high*sy,faces:b.faces
    }));
  }
  function frame(owner,shape,floor,roll,sx=1,sy=1,sz=1,roof=shape.roof){
    let bottom=Infinity;
    for(const q of floor)bottom=min(bottom,q.y);
    owner.chassis={sx,sy,sz,floor,bottom,len:shape.len,wid:shape.wid,kind:shape.kind,roll,roof};
  }
  // 承载关系只从上向下查询。先按支点贴合坡度，再处理仅边缘相交、支点未采到的接触。
  const upper=[],lower=[];
  function fitWreck(owner,p,surface,limit=.42){
    const floor=p.floor||owner.chassis.floor;
    const base=owner.underWreck;
    if(!base||base.towed||base.lost){
      owner.underWreck=null;
      RigidSupport.fit(p,floor,surface,limit);
      return;
    }
    VehicleSupport.wreckParts(base,lower);
    RigidSupport.fit(p,floor,(x,z)=>{
      let y=surface(x,z);
      for(const b of lower){
        if(b.high<=y)continue;
        const dy=b.low-b.high,t=ContactMath.ray(b,x,b.high,z,0,dy,0,0);
        if(t!==Infinity)y=max(y,b.high+t*dy);
      }
      return y;
    },limit);
    // 斜率由车轮、车架和承托物共同确定。高度从地面重新起算，外包盒不能撑住空隙。
    RigidSupport.seat(p,floor,surface);
    separate(owner,p);
  }
  function separate(owner,p){
    const lift=ContactMath.stackLift(VehicleSupport.wreckParts(owner,upper),lower);
    if(lift===-Infinity)owner.underWreck=null;
    // 物理用双精度，实例矩阵为单精度。在城市远端也为两个矩阵的舍入保留余量。
    else p.y+=max(0,lift+Math.max(1,Math.abs(p.x),Math.abs(p.z))*2**-22);
  }
  function fall(p,y,dt){
    const vy=(p.vy||0)-IMPACT_GRAVITY*dt;
    if(p.y<y+vy*dt){
      p.vy=vy;p.y=y+vy*dt;
      return true;
    }
    p.vy=0;
    return false;
  }
  function settle(owner,surface,roll=owner.chassis.roll,falling=false,dt=0){
    const p=owner.rest,base=owner.underWreck;
    const support=base&&!base.towed&&!base.lost?base.rest.version:null;
    if(!falling&&!base?.tow&&!p.vy&&p.roll===roll&&p.revision===RoadCuts.revision&&p.supportRevision===support)return;
    p.roll=roll;p.revision=RoadCuts.revision;p.supportRevision=support;
    const y=p.y;
    fitWreck(owner,p,surface);
    if(dt&&(base||p.vy))fall(p,y,dt);
    p.version=(p.version||0)+1;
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
    const {from,stop,bottom}=p;
    const a=p.align=max(progress,p.align),truck=j.truck.pose;
    const dest=RigidSupport.point(truck,0,bed.top-bottom,stop);
    if(a===1){
      car.underWreck=null;
      p.x=dest.x;p.y=dest.y;p.z=dest.z;
      p.yaw=truck.yaw;p.slope=truck.slope;p.roll=truck.roll;
      return;
    }
    const delta=truck.yaw-from.yaw;
    const turn=Flatbed.ease(a/.56);
    p.yaw=from.yaw+Math.atan2(sin(delta),cos(delta))*turn;
    p.roll=(car.chassis?.roll||0)*(1-turn);
    p.x=from.x+(dest.x-from.x)*a;
    p.z=from.z+(dest.z-from.z)*a;
    fit(j,car,p);
  }
  function fit(j,car,p){
    const truck=j.truck?.pose;
    if(!truck)return fitWreck(car,p,j.surface);
    const {hinge,run,drop}=truck.ramp;
    const s=sin(truck.yaw),c=cos(truck.yaw);
    function height(x,z){
      const ground=j.surface(x,z);
      const dx=x-hinge.x,dz=z-hinge.z;
      const side=dx*c-dz*s,d=dx*s+dz*c;
      if(Math.abs(side)>bed.half||d< -run||d>(bed.front-bed.rear)*cos(truck.slope))return ground;
      return max(ground,d<0?hinge.y+drop*d/run+side*sin(truck.roll):RigidSupport.top(truck,x,z,bed.top));
    }
    fitWreck(car,p,height,.55);
  }
  function restOnWreck(car){
    VehicleSupport.wreckParts(car.underWreck,lower);
    separate(car,car.tow);
    if(car.tow.parts)VehicleSupport.wreckParts(car,car.tow.parts);
  }
  // 绑带松开后车体留在失稳处，由车板或地面继续提供支撑。板车滑出后才开始下落。
  function release(j,car,dt){
    const p=car.tow;
    const y=p.y;
    const roll=car.chassis?.roll||0;
    p.roll+=(roll-p.roll)*min(1,dt*6);
    fit(j,car,p);
    if(fall(p,y,dt))return false;
    if(j.truck){
      const {x,z,yaw}=j.truck.pose.center;
      const {len,wid}=p.from;
      const spec=Flatbed.TRUCK_SPEC;
      if(ContactMath.overlap(x,z,spec.len,spec.wid,yaw,p.x,p.z,len,wid,p.yaw))return false;
    }
    return true;
  }
  function detach(car,surface){
    const p=car.tow;
    const {x,z,yaw}=p,base=surface(x,z);
    if(car.z==null){
      car.x=x*TILE;car.y=z*TILE;car.deckY=base;
      car.skid=0;car.yaw=yaw;
      if(car.turnYaw!=null)car.turnYaw=yaw;
    }else{
      car.x=x;car.z=z;car.y=car.base=base;car.yaw=yaw;
    }
    if(car.rest)Object.assign(car.rest,{x,y:p.y,z,yaw,slope:p.slope,roll:p.roll,revision:-1});
    car.tow=null;
  }
  return {load,chassis,frame,settle,restOnWreck,release,detach};
})();
