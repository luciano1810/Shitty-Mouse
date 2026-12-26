// 道路载具的实心车身。普通车按底盘、车窗和车轮分件，受独立控制的车辆
// 直接读取原对象的姿态。探路只排除同一辆车，模型合批、隐藏与切换精度不改变判定。
function roadBodies(unit,measurements,player){
  const {abs,min,max}=Math;
  const {updateBox}=ContactMath;
  const {bodyBox}=VehicleSupport;
  const {CAR_SAFE_SPEED,carUnderClearance,carBeltHeight,carCabinSpan,carWheelSpec,carHit}=measurements;
  const parked=[],shells=[],serviceBoxes=[],storyBoxes=[],controlled=new Map();
  let carCount=0;
  function far(x,z){
    const p=player();
    return abs(x-p.x/unit)>36||abs(z-p.y/unit)>36;
  }
  // 车顶、底盘和轮胎都在模型的米制局部空间定义，再用同一个姿态放到地面上。
  function car(car,mesh,yaw){
    if(!car.effect?.crashed && car.speed>CAR_SAFE_SPEED)return;
    if(far(car.x,car.z))return;
    const sc=car.scale||1,W=mesh.wid*sc,L=mesh.len*sc,roof=(mesh.roof||1.32)*sc;
    const body=car.effect;
    if(body?.exploded&&body.rest){
      shells.push(...VehicleSupport.wreckParts(body,body.parts??=[],car));
      return;
    }
    const p=VehicleSupport.road(car);
    p.yaw=yaw;
    const box=(z,w,d,low,high)=>bodyBox(parked,carCount++,p,0,z,w,d,low,high,car);
    if(body?.exploded){
      box(0,W,L,.05,max(.36,roof*.63));
      return;
    }
    const underY=carUnderClearance(mesh.wid,sc,false);
    const beltY=carBeltHeight(car.type,mesh.wid,sc,false);
    box(0,W,L,underY,min(roof,beltY));
    if(car.type!=='bus'&&roof>beltY+.05){
      const sp=carCabinSpan(car.type,mesh.len,mesh.wid,sc);
      if(sp.cargo){
        box((sp.cargoFront+sp.cargoBack)*.5,W*.95,sp.cargoFront-sp.cargoBack,beltY,roof);
        box((sp.front+sp.back)*.5,W*.9,sp.front-sp.back,beltY,min(roof,1.14*W));
      }else box((sp.front+sp.back)*.5,W*.86,sp.front-sp.back,beltY,roof);
    }
    const ws=carWheelSpec(mesh.wid,mesh.len,mesh.wheel,sc);
    const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(p.slope),sp=Math.sin(p.slope);
    for(const a of ws.axles){
      const z=a*ws.scale,v=z*cp-ws.R*sp,cy=p.y+z*sp+ws.R*cp;
      for(const side of [-1,1]){
        const u=side*ws.track;
        const wb=updateBox(parked,carCount++,p.x+c*u+s*v,p.z-s*u+c*v,
          ws.tire,ws.R*2,yaw,cy-ws.R,cy+ws.R);
        wb.carRef=car;
      }
    }
  }
  function serviceVehicle(vehicle,spec,cargo){
    const p0=player(),px=p0.x/unit,pz=p0.y/unit;
    const farService=(x,z)=>abs(x-px)>64||abs(z-pz)>64;
    if(cargo&&!farService(cargo.tow.x,cargo.tow.z)){
      serviceBoxes.push(...VehicleSupport.wreckParts(cargo,cargo.tow.parts??=[]));
    }
    if(!vehicle)return;
    const {pose:p,parts}=vehicle;
    if(farService(p.x,p.z))return;
    let i=0;
    const box=(x,z,w,d,low,high)=>bodyBox(parts,i++,p,x,z,w,d,low,high,vehicle);
    const {bed,wheels,cab}=spec;
    box(0,cab.z,spec.wid,cab.depth,cab.bottom,spec.roof);
    const bedFront=bed.front+.12;
    box(0,(bedFront+bed.rear)*.5,2*bed.half,bedFront-bed.rear,.3,bed.top);
    const {hinge,run,drop}=p.ramp;
    const length=Math.hypot(run,drop);
    const ramp=bodyBox(parts,i++,hinge,0,-length*.5,2*bed.half,length,-bed.thickness,0,vehicle);
    ramp.hinge=true;
    for(const w of wheels)box(w.x,w.z,w.tire,w.radius*2,0,2*w.radius);
    serviceBoxes.push(...parts);
  }
  function overturned(car,pose){
    let body=controlled.get(car);
    if(!body){
      body={parts:[]};
      controlled.set(car,body);
    }
    const {length,width,belly,roof}=RailSection.carriage;
    return bodyBox(body.parts,0,pose,0,0,length,width,belly,roof,car);
  }
  function attach(vehicle,profile,onHit){
    controlled.set(vehicle,{profile,onHit,parts:[]});
  }
  function detach(vehicle){controlled.delete(vehicle);}
  function pose(v,body){
    const {profile,parts}=body;
    if(!profile)return parts;
    if(v.towWreck){
      return VehicleSupport.wreckParts(v.towWreck,parts,v);
    }
    // 同一姿态会被寻路、角色移动和冲击波反复查询。按实际姿态复用，
    // 车辆在一帧中途转向、侧倾或被拖起时也立即使用新截面。
    const p=profile.parts?v.roadPose:null;
    const x=p?p.x:v.x/unit,z=p?p.z:v.y/unit,h=p?p.y:v.baseY;
    const yaw=p?p.yaw:v.heading??v.yaw;
    if(body.x===x&&body.z===z&&body.h===h&&body.yaw===yaw&&
       body.slope===p?.slope&&body.roll===p?.roll)return parts;
    body.x=x;body.z=z;body.h=h;body.yaw=yaw;body.slope=p?.slope;body.roll=p?.roll;
    if(profile.parts){
      let index=0;
      for(const [z,w,d,lo,hi] of profile.parts)bodyBox(parts,index++,v.roadPose,0,z,w,d,lo,hi,v);
      for(const axle of profile.axles)bodyBox(parts,index++,v.roadPose,0,axle,profile.tire,profile.R*2,0,profile.R*2,v);
      return parts;
    }
    const b=updateBox(parts,0,x,z,profile.wid,profile.len,yaw,h,h+profile.roof);
    b.carRef=v;
    if(profile.trailers){
      const dx=Math.sin(yaw),dz=Math.cos(yaw);
      for(let i=0;i<profile.trailers.length;i++){
        const trailer=profile.trailers[i],d=trailer.back;
        const part=updateBox(parts,i+1,x-dx*d,z-dz*d,trailer.wid,trailer.len,yaw,h,h+trailer.roof);
        part.carRef=v;
      }
    }
    return parts;
  }
  function present(v){return !v.towWreck?.towed&&!v.towWreck?.tow;}
  function collect(candidates,story,x0,z0,x1,z1,low,high,ignoreCar,ignoreService){
    function include(b){
      if(ignoreCar&&b.carRef===ignoreCar)return;
      const r=b.hw+b.hd;
      if(b.high>low&&b.low<high&&b.x>=x0-r&&b.x<=x1+r&&b.z>=z0-r&&b.z<=z1+r)candidates.push(b);
    }
    // 车体扫掠由车流提供实时姿态，不用上一帧给行人留的静止车代理。
    if(story){
      for(let i=0;i<carCount;i++)if(!parked[i].carRef.effect?.tow)include(parked[i]);
      for(const b of shells)if(!b.carRef.effect?.tow)include(b);
    }
    if(!ignoreService)for(const b of serviceBoxes)if(story||b.carRef.tow)include(b);
    for(const [v,body] of controlled){
      if(v===ignoreCar||!present(v))continue;
      for(const b of pose(v,body))include(b);
    }
    if(!story)return;
    let n=0;
    for(const c of story){
      if(c.kind==='flatbed'||c.tow||c.towed||c===ignoreCar)continue;
      if(!c._storyCar&&(!c.crashed&&c.speed>10||c.launched?.z>.29))continue;
      const x=c.x/unit,z=c.y/unit;
      if(x<x0-3||x>x1+3||z<z0-3||z>z1+3)continue;
      if(c.rest){
        for(const b of VehicleSupport.wreckParts(c,c.parts??=[]))include(b);
        continue;
      }
      const p=VehicleSupport.story(c);
      const b=bodyBox(storyBoxes,n++,p,0,0,c.h/unit,c.w/unit,.055,RoadFleet.carHeight(c.kind,c.h/unit),c);
      include(b);
    }
  }
  function supported(v,clear){
    const {profile}=controlled.get(v);
    const x=v.x/unit,z=v.y/unit,yaw=v.heading??v.yaw;
    if(!clear(x,z,v.baseY,'street'))return false;
    if(profile.axles)for(const offset of profile.axles){
      if(!clear(x+Math.sin(yaw)*offset,z+Math.cos(yaw)*offset,v.baseY,'street'))return false;
    }
    return true;
  }
  function impact(at,r,fromRat,single,source,blast,amount){
    let n=0;
    for(const [v,body] of controlled){
      if(!body.onHit||v===source||!present(v)||abs(v.baseY-at.base)>1.25)continue;
      for(const b of pose(v,body)){
        if(!carHit(at.x-b.x,at.z-b.z,b.hd*2,b.hw*2,v.heading??v.yaw,r))continue;
        if(body.onHit(v,fromRat,blast,amount))n++;
        break;
      }
      if(single&&n)break;
    }
    return n;
  }
  return {attach,overturned,detach,supported,impact,collect,car,serviceVehicle,
    beginCars(){carCount=shells.length=0;},beginService(){serviceBoxes.length=0;}};
}
