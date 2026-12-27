// 车内仍由交通车辆承载。车顶跳跃和车厢过道使用各自的落脚点。
const BusRide=(()=>{
  const {edge,limit,atDoor,open}=BusCabin;
  const {clamp,dist2}=CityMath;
  const active=()=>!!rat.ride?.cabin;
  const allowed=()=>!G.inBuilding&&!G.floor&&!G.inHole&&!G.fall&&!rat.stairway&&!rat.bayTunnel&&
    !rat.onCar&&!rat.deck?.roof&&!TIDE_FERRY.riding()&&!BAYRAIL.active()&&!TideSewer.active();
  function offer(){
    if(active())return buttonOffer(rat.ride)||seatOffer(rat.ride);
    if(!allowed())return null;
    let best=null,d=1.45**2;
    const x=rat.x/TILE,z=rat.y/TILE,base=playerGround();
    for(const st of CL3.busNetwork().stops){
      const gap=dist2(x,z,st.x,st.z);
      if(gap>=d||AssetDamage.broken(st)||Math.abs(st.y-base)>.72)continue;
      d=gap;best=st;
    }
    return best&&{kind:'busSign',ref:best,x:best.x*TILE,y:best.z*TILE,
      anchor:{x:best.x,z:best.z,base:best.y,r:.51,h:1.94}};
  }
  function buttonOffer(s){
    const {car}=s,b=car.bus,k=car.scale;
    if(s.seat||!b.inService||b.run.line.closed||b.request||b.hold>1||rat.spray||rat.pushed||rat.dashT>0)return null;
    if(!BusCabin.besideDriver(s))return null;
    const q=BusCabin.button,p=BusCabin.point(car,q.x,q.h,q.z);
    return {kind:'busButton',ref:car,x:p.x*TILE,y:p.z*TILE,label:'按开门按钮',
      anchor:{x:p.x,z:p.z,base:p.y-.08*k,r:.065*k,h:.16*k}};
  }
  function pressButton(t){
    if(!active()||buttonOffer(rat.ride)?.ref!==t.ref||!busRequestStop(t.ref))return;
    sfx.click();
    UI3.toast(t.ref.bus.request?'已按开门按钮，停稳后可下车':'车门重新开启');
  }
  function seatOffer(s){
    const {car}=s,k=car.scale;
    if(!car.bus.inService||rat.spray||rat.pushed||rat.dashT>0)return null;
    let seat=s.seat;
    if(!seat){
      // 过道正中按朝向选边，贴近一侧时优先选身边的空座。
      const side=Math.abs(s.lx)>.025*k?Math.sign(s.lx):-Math.sign(Math.sin(C3.yaw-s.yaw));
      for(const q of BusCabin.seats){
        if(!q.priority||Math.abs(s.lz/k-q.z)>.46||!BusPassengers.vacant(car,q))continue;
        if(!seat||Math.sign(q.x)===side)seat=q;
      }
    }
    if(!seat)return null;
    const p=BusCabin.point(car,seat.x,BusCabin.seatTop,seat.z);
    const base=p.y+(s.seat?HERO3.active.eye+.08:0);
    return {kind:'busSeat',ref:seat,x:p.x*TILE,y:p.z*TILE,label:s.seat?'离开爱心专座':'坐上爱心专座',
      anchor:{x:p.x,z:p.z,base,r:.145*k,h:.25*k}};
  }
  function place(s){
    const q=VehicleSupport.mounted(s);
    rat.x=q.x*TILE;rat.y=q.z*TILE;s.y=q.y;
  }
  function stand(s){
    s.lx=s.aisle.lx;s.lz=s.aisle.lz;s.h=BusCabin.floor*s.car.scale;
    s.seat=s.aisle=null;
  }
  function toggleSeat(t){
    const s=rat.ride;
    if(!active()||seatOffer(s)?.ref!==t.ref)return;
    if(s.seat)stand(s);
    else{
      const k=s.car.scale;
      s.aisle={lx:s.lx,lz:s.lz};
      s.seat=t.ref;
      s.lx=t.ref.x*k;s.lz=(t.ref.z+.06)*k;s.h=BusCabin.seatTop*k;
      rat.ang=Math.PI/2-s.yaw;
    }
    rat.vx=rat.vy=0;
    place(s);
    sfx.click();
  }
  function read(st){
    if(!CITYUI.openMap(st.id))return;
    if(!AssetDamage.broken(st)&&G.t>=(st.rewardAt??0)){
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
      if(!open(car,1.1,local.lz)||!landing(pose,car,local.lz)){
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
    if(s.seat){
      if(!m.x&&!m.y&&!rat.pushed&&!(rat.dashT>0))return true;
      stand(s);
    }
    const n=transitWalkSteps(Math.hypot(rat.vx,rat.vy)*dt/TILE);
    const dx=(c*rat.vx-f*rat.vy)*dt/(n*TILE),dz=(f*rat.vx+c*rat.vy)*dt/(n*TILE);
    for(let i=0;i<n;i++)BusCabin.move(s,dx,dz);
    s.h=BusCabin.floor*car.scale;
    if(s.lx<limit(car)){
      const pose=VehicleSupport.road(car),p=landing(pose,car,s.lz);
      if(!p){
        s.lx=limit(car);
        if(!(s.blockedUntil>G.t)){
          UI3.toast('门外无法落脚，试试另一扇门或稍后再按','warn');
          s.blockedUntil=G.t+2;
        }
      }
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
    place(s);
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
    const hero=HERO3.active,pitch=clamp(C3.pitch,-.3,1.18);
    const pad=clamp(cam.near*Math.tan(cam.fov*Math.PI/360)*Math.hypot(1,cam.aspect)+.014,.06,.115);
    // 坐下后从过道一侧越肩看，避免把镜头架在自己椅背或后排乘客身上。
    const x=s.seat?Math.sign(s.lx)*.07*k:s.lx,z=s.lz;
    const eye=s.h+hero.eye+.105,grade=Math.tan(Math.max(0,pitch));
    let reach=C3.dist*.78*Math.cos(Math.max(0,pitch));
    if(grade>0)reach=Math.min(reach,(1.48*k-pad-eye)/grade);
    if(Math.abs(dz)>.001)reach=Math.min(reach,(2.34*k-pad-Math.sign(dz)*z)/Math.abs(dz));
    if(Math.abs(dx)>.001){
      const side=(.46*k-pad-Math.sign(dx)*x)/Math.abs(dx);
      // 门洞正对着镜头时允许跟拍越过敞开的门，关门后与侧壁同样处理。
      const door=dx<0&&BusCabin.clearDoor(car,z+dz*(BusCabin.doorX*k-x)/dx);
      const through=door?CityMath.smooth01((-x/k-.09)/.42):0;
      reach=Math.min(reach,Math.max(0,side)+through*reach);
    }
    reach=Math.max(0,reach);
    const free=reach*BusCabin.space.limit(x/k,z/k,dx*reach/k,dz*reach/k,
      (eye+grade*reach)/k,eye/k,pad/k);
    // 在同一条斜线上收放，俯仰只由玩家控制。贴到扶杆时也保留向前的视线。
    const arm=s.arm=Math.min(free,CityMath.lerp(s.arm??free,free,1-Math.exp(-8*dt)));
    const pose=VehicleSupport.road(car);
    const px=x+dx*arm,pz=z+dz*arm,h=eye+grade*arm;
    const p=RigidSupport.point(pose,px,h,pz);
    const aim=RigidSupport.point(pose,px-dx,h-Math.tan(pitch-.16*CityMath.smooth01(pitch/.42)),pz-dz);
    cam.position.set(p.x,p.y,p.z);
    cam.lookAt(aim.x,aim.y,aim.z);
  }
  return {active,offer,read,toggleSeat,pressButton,move,evacuate,camera,shelter};
})();
