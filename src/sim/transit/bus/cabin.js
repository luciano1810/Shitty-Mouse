// 车身局部 +Z 朝前，右侧开门。尺寸、座位、乘客和玩家共用同一套车厢坐标。
const BusCabin=(()=>{
  const floor=.265,front=2.06,rear=-.32,doorWidth=.56;
  const seats=[];
  for(let row=0;row<6;row++)for(const side of [-1,1]){
    if(side<0&&row===3)continue;
    seats.push({x:side*.341,z:-2.135+row*.591});
  }
  const driver={x:.32,z:1.77},reader={x:-.27,z:1.68},dash={x:.333,z:2.306,w:.322,d:.327};
  const poles=[-1.51,.086,1.191];
  // 和轨道车厢共用局部碰撞查询。按模型原始尺寸登记一次，镜头射线按车身比例换算。
  const space=localContactSpace(()=>null);
  for(const seat of [...seats,driver])space.box(seat.x,seat.z,.292,.37,.34,.90);
  for(const side of [-1,1]){
    space.box(side*.207,0,.02,4.9,1.49,1.54);
    for(const z of poles)space.box(side*.209,z,.038,.038,floor,1.607,true);
    for(const z of [front,rear])space.box(-.475,z+side*(doorWidth*.5+.012),.148,.048,floor,1.56);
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
  function open(car,remaining){
    const b=car.bus;
    return b.inService&&b.call&&!b.run.line.closed&&!b.call.stop.broken&&
      b.door>.94&&b.hold>remaining&&car.speed<.22&&!car.effect?.crashed&&!car.effect?.brakeFailed;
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
    const aisle=.087*k;
    let z=CityMath.clamp(s.lz+dz,-2.153*k,2.185*k);
    const inDoor=s.lx < -aisle;
    if(inDoor){
      const center=gate(s.lz/k)*k;
      z=CityMath.clamp(z,center-clear*k,center+clear*k);
    }
    const through=s.lx<limit(car)||open(car,1);
    const left=(inDoor||atDoor(car,z))?(through?edge(car):limit(car)):-aisle;
    s.lx=CityMath.clamp(s.lx+dx,left,aisle);
    s.lz=z;
  }
  return {floor,front,rear,step,doorWidth,seats,driver,reader,dash,poles,space,
    point,berth,passage,open,edge,limit,atDoor,move};
})();
