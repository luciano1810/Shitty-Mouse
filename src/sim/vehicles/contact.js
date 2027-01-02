function carYaw(o){
  return (o.turnYaw ?? o.yaw ?? (Math.PI/2-(o.dir||0)*Math.PI/2))+(o.slipT>0?Math.sin((o.slipSpin||0)*1.6)*.28:0);
}

// 倒车时车头与行进方向相反，行人和相邻车辆都按实际速度判断来车。
function vehicleHeading(c){
  return c.vx||c.vy?Math.atan2(c.vx,c.vy):carYaw(c);
}

// 车身、底盘、轮胎和上一帧轨迹。传入像素比例、本局时钟和玩家体型，不持有模型。
function vehicleContacts(unit,now,playerActor,playerBody){
  const min=Math.min,max=Math.max,abs=Math.abs,clamp=(t,a,b)=>min(b,max(a,t));
  const CAR_SAFE_SPEED=2.2;
  function carUnderClearance(wid,scale=1,exploded=false){
    if(exploded)return .06;
    return clamp(wid*scale*.22,.28,.34);
  }
  function carBeltHeight(kind,wid,scale=1,exploded=false){
    const w=wid*scale;
    if(exploded)return max(.34,w*.38);
    if(kind==='bus')return 1.76*scale;
    if(kind==='z4')return w*.43;
    const spec=RoadFleet.fleet[kind];
    if(spec?.belt)return w*spec.belt;
    if(spec?.cargo||kind==='truck'||kind==='container'||kind==='fuelTruck'||kind==='concreteMixer'||kind==='waterTruck'||kind==='fireTruck')return w*.62;
    if(kind==='van'||kind==='ambulance')return w*.57;
    if(kind==='pickup')return w*.564;
    return w*.518;
  }
  function carCabinSpan(kind,len,wid,scale=1){
    const L=len*scale,W=wid*scale;
    if(kind==='bus')return {back:-.49*L,front:.49*L,topBack:-.48*L,topFront:.48*L,halfW:.48*W,cargo:false};
    if(kind==='z4')return {back:-.32*L,front:.14*L,topBack:-.22*L,topFront:.04*L,halfW:.40*W,cargo:false};
    if(RoadFleet.fleet[kind]?.cargo||kind==='truck'||kind==='container'||kind==='fuelTruck'||kind==='concreteMixer'||kind==='waterTruck'||kind==='fireTruck')
      return {back:.157*L,front:.458*L,topBack:.165*L,topFront:.421*L,halfW:.443*W,cargo:true,cargoBack:-.48*L,cargoFront:.14*L};
    const profile=RoadFleet.fleet[kind];
    if(profile?.belt)return {back:L*profile.back,front:L*profile.front,topBack:L*profile.topBack,
      topFront:L*profile.topFront,halfW:W*profile.half,cargo:false};
    if(kind==='pickup')return {back:-.086*L,front:.312*L,topBack:-.059*L,topFront:.184*L,halfW:.39*W,cargo:false};
    if(kind==='van'||kind==='ambulance')return {back:-.453*L,front:.355*L,topBack:-.434*L,topFront:.266*L,halfW:.422*W,cargo:false};
    return {back:-.34*L,front:.273*L,topBack:-.211*L,topFront:.145*L,halfW:.369*W,cargo:false};
  }
  function carSurfaceHeight(kind,len,wid,roof,scale=1,lx=0,lz=0,exploded=false){
    const L=len*scale,W=wid*scale;
    const rawRoof=(roof||RoadFleet.carHeight(kind,wid))*scale;
    if(exploded)return max(.36,rawRoof*.63+.04);
    if(kind==='bus')return rawRoof;
    const belt=carBeltHeight(kind,wid,scale,false);
    const sp=carCabinSpan(kind,len,wid,scale);
    const ax=abs(lx);
    if(sp.cargo){
      if(lz<=sp.cargoFront && lz>=sp.cargoBack)return rawRoof;
      if(lz>sp.cargoFront && lz<=sp.front)return min(rawRoof,1.14*W);
      return belt;
    }
    const hoodY=lz>sp.front ? belt-max(0,(lz/L-.255)*.098)*W : belt;
    if(lz<=sp.back || lz>=sp.front)return hoodY;
    let tZ=1;
    if(lz<sp.topBack && sp.topBack>sp.back)tZ=(lz-sp.back)/(sp.topBack-sp.back);
    else if(lz>sp.topFront && sp.front>sp.topFront)tZ=(sp.front-lz)/(sp.front-sp.topFront);
    const edgeW=W*.475;
    const tX=ax<=sp.halfW?1:clamp((edgeW-ax)/max(.04,edgeW-sp.halfW),0,1);
    const k=clamp(tZ*tX,0,1);
    return belt+(rawRoof-belt)*k;
  }
  // 从世界坐标竖直落到车壳。倾斜时顶面相对于底盘有水平位移，
  // 按实际着点修正发动机盖、车窗斜面与车顶的分界。
  function roofPoint(p,x,z,kind,mesh,scale,exploded){
    const {len,wid,roof}=mesh;
    let y=p.y,local;
    if(!p.slope&&!p.roll){
      const {lx,lz}=RigidSupport.local(p,x,y,z);
      const h=carSurfaceHeight(kind,len,wid,roof,scale,lx,lz,exploded);
      return {lx,lz,h,y:y+h};
    }
    for(let i=0;i<4;i++){
      local=RigidSupport.local(p,x,y,z);
      const h=carSurfaceHeight(kind,len,wid,roof,scale,local.lx,local.lz,exploded);
      const top=RigidSupport.top(p,x,z,h);
      if(Math.abs(y-top)<.0001)return {...local,y:top,h};
      y=top;
    }
    return {...RigidSupport.local(p,x,y,z),y};
  }
  function carWheelSpec(wid,len,wheel,scale=1){
    if(wheel)return {axles:wheel.axles,R:wheel.R*scale,tire:wheel.tire*scale,track:wheel.track*scale,scale};
    const w=wid*scale,l=len*scale;
    return {axles:[-.308*l,.308*l],R:w*.171,tire:w*.125,track:w*.435,scale:1};
  }
  // 碰撞、爆炸残件与车身共用车轴、驾驶室侧面和朝向，输出米制尺寸。
  function wreckParts(pose){
    const {len,wid,yaw=0,kind,wheel,scale=1}=pose;
    const cab=carCabinSpan(kind,len,wid);
    const tires=carWheelSpec(wid,len,wheel,wheel?scale:1);
    return {yaw,spoked:/^(bike|bicycle|tricycle)$/i.test(kind),side:cab.halfW,front:cab.front,door:clamp((cab.front-cab.back)*.55,.58,1.36),
      height:clamp(RoadFleet.carHeight(kind,wid)*.74,.58,1.53),
      axles:tires.axles.map(x=>x*tires.scale),track:tires.track,radius:tires.R,tire:tires.tire,
      open:/^(scooter|motorbike|motorcycle|ebike|bike|bicycle|tricycle|trolley|cart|rickshaw|beltLoader)$/i.test(kind)};
  }
  function carHit(dx,dz,len,wid,yaw,pad){
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const u=max(0,abs(dx*s+dz*c)-len*.5),v=max(0,abs(dx*c-dz*s)-wid*.5);
    return u*u+v*v<=pad*pad;
  }
  // 旧城与曲线路网共用相对运动检测。上一帧位置只用于短距离运动，
  // 换楼、重生、回收车辆等位置跳变不连成一条跨地图的路径。
  const previous=new WeakMap();
  function remember(o,x,y,yaw=0){
    let p=previous.get(o);
    if(!p)previous.set(o,p={});
    p.x=x;p.y=y;p.yaw=yaw;p.t=now();
  }
  // 车身看相对轨迹，轮胎还要区分是车压过来，还是玩家追上车。
  const sweep={};
  function relativeMotion(car,a,x,y,yaw){
    const time=now();
    const old=previous.get(car),actor=previous.get(a);
    const from=old && time>=old.t && time-old.t<=.13 && Math.hypot(old.x-x,old.y-y)<unit*3;
    const moved=actor && time>=actor.t && time-actor.t<.08 && Math.hypot(actor.x-a.x,actor.y-a.y)<unit*2;
    sweep.travelX=from?x-old.x:0;
    sweep.travelZ=from?y-old.y:0;
    sweep.mx=(moved?a.x-actor.x:0)-sweep.travelX;
    sweep.mz=(moved?a.y-actor.y:0)-sweep.travelZ;
    sweep.turn=from?Math.atan2(Math.sin(old.yaw-yaw),Math.cos(old.yaw-yaw)):0;
    sweep.hasCarPose=from;
    return sweep;
  }
  function carActor(car,a,x,y,len,wid,yaw,pad){
    const dx=a.x-x,dz=a.y-y,range=(len+wid)*.5+pad+unit*4;
    if(abs(dx)>range||abs(dz)>range)return false;
    const {mx,mz,turn}=relativeMotion(car,a,x,y,yaw);
    const steps=Math.ceil((Math.hypot(mx,mz)+abs(turn)*len*.5)/(.104*unit));
    const player=a===playerActor(),cat=!player && a.def?.eye!=null,mouse=playerBody();
    const ux=Math.cos(a.ang||0)*unit,uz=Math.sin(a.ang||0)*unit;
    const s=cat ? (a.id==='fat'?1.14:a.id==='kitten'?.82:1) : 1;
    for(let i=0;i<=steps;i++){
      const t=steps?i/steps:0,cx=dx-t*mx,cz=dz-t*mz,rot=yaw+turn*t;
      if(player){
        if(carHit(cx,cz,len,wid,rot,unit*mouse.waist) ||
           carHit(cx+mouse.neck*ux,cz+mouse.neck*uz,len,wid,rot,unit*mouse.shoulder) ||
           carHit(cx+mouse.head*ux,cz+mouse.head*uz,len,wid,rot,unit*mouse.snout) ||
           carHit(cx-mouse.hip*ux,cz-mouse.hip*uz,len,wid,rot,unit*mouse.rump))return true;
      }else if(cat){
        // 猫奔跑时前爪和后腿会伸出躯干，给车身接触留约 2.4 像素余量。
        const r=.206*unit*s,head=.265*s,back=.158*s;
        if(carHit(cx,cz,len,wid,rot,r) ||
           carHit(cx+head*ux,cz+head*uz,len,wid,rot,r*.846) ||
           carHit(cx-back*ux,cz-back*uz,len,wid,rot,r*.875))return true;
      }else if(carHit(cx,cz,len,wid,rot,pad))return true;
    }
    return false;
  }
  // 低速只检测接触以便推开。高速时轮胎必须沿行进方向追上玩家，
  // 且接触点仍在轮轴迎向玩家的一侧，避免追尾后松开方向键又被判碾压。
  function carWheelHit(car,a,x,y,len,wid,yaw,wheel,scale=1,speed=car.speed){
    const dx=a.x-x,dz=a.y-y,range=(len+wid)*.5+unit*4;
    if(abs(dx)>range||abs(dz)>range)return false;
    const {mx,mz,turn,travelX,travelZ,hasCarPose}=relativeMotion(car,a,x,y,yaw);
    const steps=Math.ceil((Math.hypot(mx,mz)+abs(turn)*len*.5)/(.09*unit));
    const mouse=playerBody();
    const ux=Math.cos(a.ang||0)*unit,uz=Math.sin(a.ang||0)*unit;
    const tires=Array.isArray(wheel)?wheel:VehicleSupport.tires(wheel||carWheelSpec(wid/unit,len/unit),wheel?scale:1);
    const pts=[
      [0,0,unit*mouse.waist],
      [mouse.neck*ux,mouse.neck*uz,unit*mouse.shoulder],
      [mouse.head*ux,mouse.head*uz,unit*mouse.snout],
      [-mouse.hip*ux,-mouse.hip*uz,unit*mouse.rump]
    ];
    for(let i=0;i<=steps;i++){
      const t=steps?i/steps:0,cx=dx-t*mx,cz=dz-t*mz,rot=yaw+turn*t;
      const s=Math.sin(rot),c=Math.cos(rot);
      for(let p=0;p<pts.length;p++){
        const px=cx+pts[p][0],pz=cz+pts[p][1],r=pts[p][2];
        const lx=px*c-pz*s,lz=px*s+pz*c;
        for(const w of tires){
          const wx=lx-w.x*unit,wz=lz-w.z*unit;
          const dzW=max(0,abs(wz)-w.radius*unit*.92);
          if(dzW>r)continue;
          const dxW=max(0,abs(wx)-w.tire*unit*.5);
          if(dxW*dxW+dzW*dzW>r*r)continue;
          if(speed<=CAR_SAFE_SPEED)return true;
          // 转向和甩尾时每个轮子的运动方向不同。没有上一帧姿态时按车速和朝向判断。
          if(!hasCarPose){
            if(wz>=-1e-6 && (a.vx||0)*s+(a.vy||0)*c<speed*unit)return true;
            continue;
          }
          const spinX=-turn*w.z*unit,spinZ=turn*w.x*unit;
          const vx=travelX*c-travelZ*s+spinX,vz=travelX*s+travelZ*c+spinZ;
          const relX=spinX-mx*c+mz*s,relZ=spinZ-mx*s-mz*c;
          if(wx*vx+wz*vz>=-1e-6 && vx*relX+vz*relZ>1e-6)return true;
        }
      }
    }
    return false;
  }
  return {CAR_SAFE_SPEED,wreckParts,carUnderClearance,carBeltHeight,carCabinSpan,carSurfaceHeight,roofPoint,carWheelSpec,carHit,remember,carActor,carWheelHit};
}

// 路网车体使用像素尺寸。事故时只冻结一份米制姿态供车壳和脱落部件使用。
function trafficWreckPose(body){
  const kind=body.kind||body.type||'sedan';
  const spec=RoadFleet.dimensions[kind]||RoadFleet.fleet.sedan;
  return {kind,x:body.x/TILE,z:body.y/TILE,base:body.deckY||0,
    yaw:(body.yaw??carYaw(body))+(body.skid||0),
    len:body.w/TILE||spec.len,wid:body.h/TILE||spec.wid,wheel:body.wheel,scale:body.scale};
}

// 先收集整段行程内的障碍，再按车角的最大行程细分。平移、甩尾和原地转向
// 用同一条轨迹。返回实际可提交的比例，碰撞后不再用已经穿过墙的终点。
function sweepVehicle(boxes,from,to,length,width,height){
  const hl=length*.5,hw=width*.5;
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  const turn=CityMath.angleDiff(from.yaw,to.yaw);
  const reach=Math.hypot(dx,dz)+Math.abs(turn)*Math.hypot(hl,hw);
  const steps=Math.max(1,Math.ceil(reach/.09));
  let limit=1;
  for(const b of boxes){
    if(!limit)break;
    if(b.owner?.cameraOnly)continue;
    const depth=t=>{
      const y=from.y+dy*t;
      if(b.high<=y+.098||b.low>=y+height)return -Infinity;
      const yaw=from.yaw+turn*t;
      return ContactMath.footprintDepth(from.x+dx*t,from.z+dz*t,hl,hw,Math.sin(yaw),Math.cos(yaw),b);
    };
    const start=depth(0);
    if(start===-Infinity?dy===0:start < -reach)continue;
    if(!reach&&!dy&&start>0)return 0;
    // 已贴住障碍时允许脱离，禁止继续挤入。装卸车辆起步也走这里。
    let allowed=Math.max(0,start),lo=0;
    for(let i=1;lo<limit;i++){
      let hi=Math.min(limit,i/steps);
      const pen=depth(hi);
      const maxPen=allowed>.002?allowed-1e-4:allowed+1e-7;
      if(pen>maxPen){
        for(let j=0;j<7;j++){
          const mid=(lo+hi)*.5;
          if(depth(mid)>maxPen)hi=mid;
          else lo=mid;
        }
        limit=lo;
        break;
      }
      lo=hi;allowed=Math.max(0,pen);
    }
  }
  if(limit<1){
    to.x=from.x+dx*limit;to.y=from.y+dy*limit;to.z=from.z+dz*limit;
    to.yaw=from.yaw+turn*limit;
  }
  return limit;
}
