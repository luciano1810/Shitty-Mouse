// 道路载具的实心车身。普通车按底盘、车窗和车轮分件，受独立控制的车辆
// 直接读取原对象的姿态。探路只排除同一辆车，模型合批、隐藏与切换精度不改变判定。
function roadBodies(unit,measurements,terrain,player){
  const {abs,min,max}=Math;
  const {updateBox}=ContactMath;
  const {CAR_SAFE_SPEED,carUnderClearance,carBeltHeight,carCabinSpan,carWheelSpec,carHit}=measurements;
  const parked=[],serviceBoxes=[],storyBoxes=[],controlled=new Map();
  let carCount=0,serviceCount=0;
  function far(x,z){
    const p=player();
    return abs(x-p.x/unit)>36||abs(z-p.y/unit)>36;
  }
  // 车壳破坏、吊装、脱落共用一个朝向包围盒，按实际倾角扩展垂直范围。
  function bodyBox(boxes,n,p,x,z,w,d,low,high,ref){
    const base=VehicleSupport.point(p,x,low,z);
    const rise=abs(Math.sin(p.slope))*d*.5+abs(Math.sin(p.roll||0))*w*.5;
    const b=updateBox(boxes,n,base.x,base.z,w,d,p.yaw,base.y-rise,base.y+(high-low)+rise);
    b.carRef=ref;
    b.wheel=false;
    return b;
  }
  function wreckBox(boxes,n,w,ref=w){
    const p=w.tow||w.rest;
    const {len,wid,kind}=w.tow?.from??w.chassis;
    const low=w.chassis?.bottom??p.bottom;
    const high=RoadFleet.carHeight(kind,wid)*(w.exploded?.66:1);
    return bodyBox(boxes,n,p,0,0,wid,len,low,high,ref);
  }
  function car(car,mesh,yaw){
    if(!car.effect?.crashed && car.speed>CAR_SAFE_SPEED)return;
    if(far(car.x,car.z))return;
    const sc=car.scale||1,W=mesh.wid*sc,L=mesh.len*sc,roof=(mesh.roof||1.32)*sc;
    const exploded=!!car.effect?.exploded;
    if(exploded){
      const body=car.effect;
      if(body.rest)wreckBox(parked,carCount++,body,car);
      else updateBox(parked,carCount++,car.x,car.z,W,L,yaw,car.y+.05,car.y+max(.36,roof*.63)).carRef=car;
      return;
    }
    const underY=carUnderClearance(mesh.wid,sc,false);
    const beltY=carBeltHeight(car.type,mesh.wid,sc,false);
    const c=Math.cos(yaw),s=Math.sin(yaw);
    // 车底留出花枝鼠/金丝熊可钻行的净空，卡皮巴拉（身高 0.448m）会被底盘挡住。
    const lowBody=updateBox(parked,carCount++,car.x,car.z,W,L,yaw,car.y+underY,car.y+min(roof,beltY));
    lowBody.carRef=car;
    if(car.type!=='bus' && roof>beltY+.05){
      const sp=carCabinSpan(car.type,mesh.len,mesh.wid,sc);
      if(sp.cargo){
        const cLen=sp.cargoFront-sp.cargoBack,cMid=(sp.cargoFront+sp.cargoBack)*.5;
        const cb=updateBox(parked,carCount++,car.x+s*cMid,car.z+c*cMid,W*.95,cLen,yaw,car.y+beltY,car.y+roof);
        cb.carRef=car;
        const fLen=sp.front-sp.back,fMid=(sp.front+sp.back)*.5;
        const fb=updateBox(parked,carCount++,car.x+s*fMid,car.z+c*fMid,W*.9,fLen,yaw,car.y+beltY,car.y+min(roof,1.14*W));
        fb.carRef=car;
      }else{
        const cLen=sp.front-sp.back,cMid=(sp.front+sp.back)*.5;
        const cb=updateBox(parked,carCount++,car.x+s*cMid,car.z+c*cMid,W*.86,cLen,yaw,car.y+beltY,car.y+roof);
        cb.carRef=car;
      }
    }
    // 单独登记车轮：静止/低速车辆的车轮实心阻挡，轴间车底仍可穿行。
    const ws=carWheelSpec(mesh.wid,mesh.len,mesh.wheel,sc);
    for(const a of ws.axles){
      const az=a*(ws.scale||1);
      for(const side of [-1,1]){
        const ax=side*ws.track;
        const wb=updateBox(parked,carCount++,car.x+c*ax+s*az,car.z-s*ax+c*az,ws.tire,ws.R*2,yaw,car.y,car.y+ws.R*2);
        wb.carRef=car;wb.wheel=true;
      }
    }
  }
  function serviceVehicle(truck,spec,cargo){
    if(cargo&&!far(cargo.tow.x,cargo.tow.z))wreckBox(serviceBoxes,serviceCount++,cargo);
    if(!truck||far(truck.x,truck.z))return;
    const box=(x,z,w,d,low,high)=>bodyBox(serviceBoxes,serviceCount++,truck,x,z,w,d,low,high);
    const {bed,wheels}=spec;
    box(0,2.1,spec.wid,1.88,.34,spec.roof);
    box(0,(bed.front+bed.rear)*.5,2*bed.half,bed.front-bed.rear,.3,bed.top);
    for(const w of wheels)box(w.x,w.z,w.tire,w.radius*2,0,2*w.radius);
    const {hinge,run,drop}=truck.ramp;
    // 斜板窄条共用模型铰链，允许从斜板足端接近。
    const d=run/6,s=Math.sin(truck.yaw),c=Math.cos(truck.yaw);
    for(let i=0;i<6;i++){
      const v=(i+.5)*d,y=hinge.y-drop*(i+.5)/6,dh=abs(drop)/12;
      const b=updateBox(serviceBoxes,serviceCount++,hinge.x-v*s,hinge.z-v*c,2*bed.half,d,truck.yaw,y-dh-bed.thickness,y+dh);
      b.carRef=null;
    }
  }
  function attach(vehicle,profile,onHit){
    controlled.set(vehicle,{profile,onHit,parts:[]});
  }
  function detach(vehicle){controlled.delete(vehicle);}
  function pose(v,body){
    const {profile,parts}=body;
    const yaw=v.heading??v.yaw,dx=Math.sin(yaw),dz=Math.cos(yaw);
    const fallen=v.crashed&&!v.righted&&profile.fallen;
    const shape=fallen||profile;
    const x=v.x/unit,z=v.y/unit,h=v.baseY;
    const w=shape.wid,l=shape.len;
    const b=updateBox(parts,0,x,z,w,l,yaw,h,h+shape.roof);
    b.carRef=v;
    if(profile.trailers){
      for(let i=0;i<profile.trailers.length;i++){
        const trailer=profile.trailers[i],d=v.crashed?trailer.crash:trailer.back;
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
    for(let i=0;i<carCount;i++)if(!parked[i].carRef.effect?.tow)include(parked[i]);
    if(!ignoreService)for(let i=0;i<serviceCount;i++)include(serviceBoxes[i]);
    for(const [v,body] of controlled){
      if(v===ignoreCar||!present(v))continue;
      for(const b of pose(v,body))include(b);
    }
    let n=0;
    for(const c of story){
      if(c.tow||c.towed)continue;
      if(!c._storyCar && ((!c.crashed && (c.speed>10||c.park&&c.park.arrived==null)) || c.launched?.z>.29))continue;
      const x=c.x/unit,z=c.y/unit;
      if(x<x0-3||x>x1+3||z<z0-3||z>z1+3)continue;
      const y=terrain(x,z,0)+(c.launched?.z||0);
      const b=updateBox(storyBoxes,n++,x,z,c.h/unit,c.w/unit,carYaw(c),y+.055,y+RoadFleet.carHeight(c.kind,c.h/unit));
      b.owner=c._storyCar?{_carPose:true}:null;
      b.carRef=c;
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
      if(v===source||!present(v)||abs(v.baseY-at.base)>1.25)continue;
      for(const b of pose(v,body)){
        if(!carHit(at.x-b.x,at.z-b.z,b.hd*2,b.hw*2,v.heading??v.yaw,r))continue;
        if(body.onHit(v,fromRat,blast,amount))n++;
        break;
      }
      if(single&&n)break;
    }
    return n;
  }
  return {attach,detach,supported,impact,collect,car,wreckBox,serviceVehicle,
    beginCars(){carCount=0;},beginService(){serviceCount=0;}};
}
