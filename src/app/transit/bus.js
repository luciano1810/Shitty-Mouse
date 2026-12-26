// 车内仍由交通车辆承载。车顶跳跃和车厢过道使用各自的落脚点。
const BusRide=(()=>{
  const {edge,limit,atDoor,open}=BusCabin;
  const {clamp,dist2}=CityMath;
  const active=()=>!!rat.ride?.cabin;
  const allowed=()=>!G.inBuilding&&!G.floor&&!G.inHole&&!G.fall&&!rat.stairway&&!rat.bayTunnel&&
    !rat.onCar&&!rat.deck?.roof&&!TIDE_FERRY.riding()&&!BAYRAIL.active()&&!TideSewer.active();
  function offer(){
    if(!allowed())return null;
    let best=null,d=1.45**2;
    const x=rat.x/TILE,z=rat.y/TILE,base=playerGround();
    for(const st of CL3.busNetwork().stops){
      const gap=dist2(x,z,st.x,st.z);
      if(gap>=d||st.broken||Math.abs(st.y-base)>.72)continue;
      d=gap;best=st;
    }
    return best&&{kind:'busSign',ref:best,x:best.x*TILE,y:best.z*TILE,
      anchor:{x:best.x,z:best.z,base:best.y,r:.51,h:1.94}};
  }
  function read(st){
    if(!CITYUI.openMap(st.id))return;
    if(!st.broken&&G.t>=(st.rewardAt??0)){
      st.rewardAt=G.t+42;
      G.quietT=Math.max(G.quietT,5);
      Assignments.tick('cityact',1);
    }
  }
  // 只接受从站台走向实际门洞的这一步。按车身坐标求过门位置，保留余下的位移和视角。
  function enter(dt,m){
    if(!(m.x||m.y)||!allowed()||rat.jumpY>0||rat.jumpVy>0||rat.pushed||rat.carFling||rat.spray)return;
    const x=rat.x/TILE,z=rat.y/TILE;
    for(const run of CL3.busNetwork().runs)for(const car of run.cars){
      if(!car.active||!car.bus.call||dist2(x,z,car.x,car.z)>25)continue;
      const y=playerGround(),pose=VehicleSupport.road(car);
      const local=RigidSupport.local(pose,x,y,z);
      if(Math.abs(local.h)>.48||local.lx>-.5*car.width3)continue;
      const c=Math.cos(pose.yaw),f=Math.sin(pose.yaw);
      const dx=(c*rat.vx-f*rat.vy)*dt/TILE;
      if(c*m.x-f*m.y<=.01||dx<=0||local.lx+dx<=edge(car))continue;
      const t=Math.max(0,(edge(car)-local.lx)/dx);
      local.lx+=t*dx;
      local.lz+=t*(f*rat.vx+c*rat.vy)*dt/TILE;
      if(!atDoor(car,local.lz))continue;
      // 车门未开或正在关门时挡住朝内的位移，仍能沿站台侧移。
      if(!open(car,1.1)||!landing(pose,car,local.lz)){
        const blocked=(1-t)*dx*TILE/dt;
        rat.vx-=c*blocked;rat.vy+=f*blocked;
        return;
      }
      rat.underCar=rat.deck=null;
      rat.jumpBuf=0;
      playerSupport({car,source:'traffic',moving:true,cabin:true,yaw:pose.yaw,...local,y});
      return dt*(1-t);
    }
  }
  function landing(pose,car,lz){
    const p=RigidSupport.point(pose,edge(car),0,lz);
    return BusPassengers.surface(p.x,p.z,p.y);
  }
  function move(dt,m){
    if(!active()){
      dt=enter(dt,m);
      if(dt==null)return false;
    }
    const s=rat.ride,{car}=s,c=Math.cos(s.yaw),f=Math.sin(s.yaw);
    const n=transitWalkSteps(Math.hypot(rat.vx,rat.vy)*dt/TILE);
    const dx=(c*rat.vx-f*rat.vy)*dt/(n*TILE),dz=(f*rat.vx+c*rat.vy)*dt/(n*TILE);
    for(let i=0;i<n;i++)BusCabin.move(s,dx,dz);
    s.h=BusCabin.floor*car.scale;
    if(s.lx<limit(car)){
      const pose=VehicleSupport.road(car),p=landing(pose,car,s.lz);
      if(!p)s.lx=limit(car);
      else if(s.lx<=edge(car)){
        leave(p);
        return true;
      }else{
        // 身体在门槛上时，和上下车的乘客一样延迟关门。反向走可直接退回原侧。
        car.bus.hold=Math.max(car.bus.hold,.87);
        const h=RigidSupport.local(pose,p.x,p.y,p.z).h;
        s.h=CityMath.lerp(h,s.h,Math.min(1,(s.lx-edge(car))/BusCabin.step));
      }
    }
    const q=VehicleSupport.mounted(s);
    rat.x=q.x*TILE;rat.y=q.z*TILE;s.y=q.y;
    return true;
  }
  function leave(p){
    playerSupport();
    rat.x=p.x*TILE;rat.y=p.z*TILE;
    rat.deck=p.deck;
    C3.snap();
  }
  function evacuate(car){
    if(!active()||rat.ride.car!==car)return;
    leave(BusPassengers.roadside(car,0));
    rat.vx=rat.vy=0;
    rat.inv=Math.max(rat.inv||0,.7);
    UI3.toast(car.bus.run.line.closed?'线路中断，已疏散下车':'车辆故障，已疏散下车','warn');
  }
  const inside=()=>active()&&rat.ride.lx>=-.52*rat.ride.car.scale;
  function shelter(){
    if(!inside())return null;
    const s=rat.ride,{car}=s,k=car.scale;
    return VehicleSupport.bodyBox(s.cover??=[],0,VehicleSupport.road(car),0,0,car.width3,car.length3,
      BusCabin.floor*k,CL3.vehicleModel(car.type).roof*k,car);
  }
  function camera(cam,dt){
    const s=rat.ride,{car}=s,k=car.scale;
    const yaw=C3.yaw-s.yaw,dx=Math.sin(yaw),dz=Math.cos(yaw);
    const pitch=clamp(C3.pitch,-.22,.7);
    const reach=Math.min(1.23,Math.max(.05,(.44*k-Math.sign(dx)*s.lx)/(Math.abs(dx)+.001)),
      Math.max(.05,(2.32*k-Math.sign(dz)*s.lz)/(Math.abs(dz)+.001)));
    const target=.53+pitch*.42,eye=HERO3.active.body.height*.79;
    const free=reach*BusCabin.space.limit(s.lx/k,s.lz/k,dx*reach/k,dz*reach/k,
      (s.h+target)/k,(s.h+eye)/k,.061/k);
    // 触到门框或排椅立即收近并俯视脚下，回到过道再平滑拉远。移动方向始终跟随玩家视角。
    const arm=s.arm=Math.min(free,(s.arm??free)+dt*6);
    const close=CityMath.smooth01((.96-arm)/.82);
    const height=CityMath.lerp(target,1.02,close);
    const lead=CityMath.lerp(.62,.055,close);
    const aimY=CityMath.lerp(.32-pitch*.64,eye,close);
    const pose=VehicleSupport.road(car);
    const p=RigidSupport.point(pose,s.lx+dx*arm,s.h+height,s.lz+dz*arm);
    const aim=RigidSupport.point(pose,s.lx-dx*lead,s.h+aimY,s.lz-dz*lead);
    cam.position.set(p.x,p.y,p.z);
    cam.lookAt(aim.x,aim.y,aim.z);
  }
  return {active,offer,read,move,evacuate,camera,shelter};
})();
