// 车身局部 +Z 朝前，右侧开门。尺寸、座位、乘客和玩家共用同一套车厢坐标。
const BusCabin=(()=>{
  const floor=.265,front=2.06,rear=-.32,doorWidth=.56;
  const doorX=-.543,doorZ=[front,rear],foldAngle=1.47;
  const seats=[],seatTop=.561;
  for(let row=0;row<6;row++)for(const side of [-1,1]){
    if(side<0&&row===3)continue;
    seats.push({x:side*.341,z:-2.135+row*.591,priority:row===5});
  }
  const driver={x:.32,z:1.77},reader={x:-.27,z:1.68},dash={x:.333,z:2.306,w:.322,d:.327};
  const aisle=.087,button={x:dash.x-dash.w*.5,h:.709,z:driver.z+.17};
  const besideDriver=s=>Math.abs(s.lx)<=aisle*s.car.scale&&Math.abs(s.lz/s.car.scale-driver.z)<=.24;
  const poles=[-1.51,.086,1.191];
  // 和轨道车厢共用局部碰撞查询。按模型原始尺寸登记一次，镜头射线按车身比例换算。
  const space=localContactSpace(()=>null);
  // 靠背只占坐垫的后沿，坐下后视线可以从坐垫上方穿过。
  for(const seat of [...seats,driver]){
    space.box(seat.x,seat.z,.292,.34,floor,seatTop);
    space.box(seat.x,seat.z-.15,.292,.104,.51,.90);
  }
  for(const side of [-1,1]){
    space.box(side*.207,0,.02,4.9,1.49,1.54);
    for(const z of poles)space.box(side*.209,z,.038,.038,floor,1.607,true);
    for(const z of doorZ)space.box(-.475,z+side*(doorWidth*.5+.012),.148,.048,floor,1.56);
  }
  space.box(reader.x,reader.z,.139,.154,floor,1.064);
  space.box(dash.x,dash.z,dash.w,dash.d,.31,.94);
  function point(car,x,h,z,out){
    const k=car.scale;
    return RigidSupport.point(VehicleSupport.road(car),x*k,h*k,z*k,out);
  }
  function berth(st,along,away=0){
    const s=Math.sin(st.yaw),c=Math.cos(st.yaw);
    return {x:st.x+c*along-s*away,z:st.z-s*along-c*away,y:st.y};
  }
  // 从路侧先沿车身对准门洞，再穿过门槛，避免从座椅或侧窗斜穿进车厢。
  function passage(car,z,outside){
    const k=car.scale,x=outside.lx/k,l=outside.lz/k,h=outside.h/k;
    const steps=[];
    if(x<-.72){
      const curb=Math.max(x,-.99);
      steps.push([curb,l,h],[curb,z,h]);
    }
    steps.push([-.56,z,floor],[0,z,floor]);
    return steps;
  }
  const doorAt=(car,lz)=>car.bus.doors[gate(lz/car.scale)===front?0:1];
  const clearDoor=(car,lz)=>atDoor(car,lz)&&(car.bus.door>.94||AssetDamage.broken(doorAt(car,lz)));
  // 受力点跟随车架。门扇折向两侧后，中间的开口不再受击。
  function doorPoint(o,at){
    const car=o.vehicle,k=car.scale,a=car.bus.door*foldAngle,w=doorWidth/2;
    const tip=at?RigidSupport.local(VehicleSupport.road(car),at.x,at.base??car.y,at.z):null;
    const d=tip?tip.lz/k-o.z:0;
    const z=o.z+(Math.sign(d)||1)*CityMath.clamp(Math.abs(d),w*(1-Math.cos(a)),w);
    const p=point(car,doorX-w*.25*Math.sin(a),floor,z);
    return {...p,base:p.y,y:p.y+.32,scope:'street',car,dx:at?.dx||0,dz:at?.dz||0};
  }
  function struckDoor(car,at,inside){
    const pose=VehicleSupport.road(car),tip=RigidSupport.local(pose,at.x,at.base,at.z);
    const face=at.dx*Math.cos(pose.yaw)-at.dz*Math.sin(pose.yaw);
    if((inside?-face:face)<.2||Math.abs(tip.h-floor*car.scale)>.77)return null;
    const o=doorAt(car,tip.lz);
    if(AssetDamage.broken(o))return null;
    const p=doorPoint(o,at);
    // 鼻尖可能已越过薄玻璃，沿本次冲刺方向回溯到接触面。
    const back=CityMath.clamp((at.x-p.x)*at.dx+(at.z-p.z)*at.dz,0,.35);
    return Math.hypot(at.x-p.x-back*at.dx,at.z-p.z-back*at.dz)<.14?o:null;
  }
  function open(car,remaining,lz){
    const b=car.bus;
    return b.inService&&!b.run.line.closed&&(!b.call||busStopOpen(b.call.stop,b.run.line))&&
      clearDoor(car,lz)&&car.speed<.22&&!car.effect?.slipT&&!car.effect?.crashed&&!car.effect?.brakeFailed&&
      (b.hold>remaining||AssetDamage.broken(doorAt(car,lz)));
  }
  // 车门外侧与路面交接，内侧留出折叠门空间。车外距离按米，车内尺寸随车型缩放。
  const step=.34;
  const edge=car=>-car.width3*.5-step;
  const limit=car=>-.36*car.scale;
  const gate=z=>Math.abs(z-front)<Math.abs(z-rear)?front:rear;
  const clear=doorWidth*.5-.1;
  const atDoor=(car,lz)=>Math.abs(lz/car.scale-gate(lz/car.scale))<=clear;
  function move(s,dx,dz){
    const {car}=s,k=car.scale;
    const side=aisle*k;
    let z=CityMath.clamp(s.lz+dz,-2.153*k,2.185*k);
    const inDoor=s.lx < -side;
    if(inDoor){
      const center=gate(s.lz/k)*k;
      z=CityMath.clamp(z,center-clear*k,center+clear*k);
    }
    const through=s.lx<limit(car)||open(car,1,z);
    const left=(inDoor||atDoor(car,z))?(through?edge(car):limit(car)):-side;
    s.lx=CityMath.clamp(s.lx+dx,left,side);
    s.lz=z;
  }
  return {floor,front,rear,step,doorWidth,seats,seatTop,driver,reader,dash,poles,space,
    doorX,doorZ,foldAngle,button,besideDriver,doorAt,doorPoint,struckDoor,clearDoor,
    point,berth,passage,open,edge,limit,atDoor,move};
})();
