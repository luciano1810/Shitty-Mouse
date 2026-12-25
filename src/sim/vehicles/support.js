// 道路车辆共用米制支撑点。车头朝局部 +Z，slope 为车头仰角。
// 轮胎在轮轴下方取圆弧接触，失去车轮后改用车架下缘。
const VehicleSupport=(()=>{

  // 悬架侧倾只传给车壳，轮轴绕路面法向转向。拖运姿态由承运车辆提供。
  function road(car){
    const p=car.roadPose??={};
    p.x=car.x;p.y=car.y;p.z=car.z;
    p.slope=car.slope||0;
    p.roll=Math.abs(car.roll)>.002?car.roll:0;
    p.yaw=car.yaw+(car.effect?.skid||0);
    return p;
  }
  function story(car){
    return {x:car.x/TILE,y:(car.deckY||0)+(car.launched?.z||0),z:car.y/TILE,yaw:carYaw(car),slope:0};
  }
  // 支撑点只记在原车的局部空间。道路行驶、绞盘牵引和绑牢后的姿态来自同一车身。
  function mounted(s){
    const {car,source,lx,lz,h}=s;
    const traffic=source==='traffic';
    if(traffic&&(!car.active||car.drop))return null;
    const body=traffic?car.effect:car;
    if(body?.towed||body?.lost||body?.dead||body?.exploded&&!s.exploded)return null;
    const p=body?.tow||body?.rest||(s.hinge?car.pose.ramp.hinge:
      source==='service'?car.pose:traffic?road(car):source==='story'?story(car):null);
    if(!p)return null;
    return {...RigidSupport.point(p,lx,h,lz),yaw:p.yaw};
  }
  function wreckRoof(w){
    if(w.chassis)return w.chassis.roof;
    const {kind,wid}=w.tow.from;
    return RoadFleet.carHeight(kind,wid);
  }
  function tires(wheel,scale=1){
    const points=[];
    const row=wheel.track?[-wheel.track,wheel.track]:[0];
    for(const axle of wheel.axles){
      for(const x of row)points.push({x:x*scale,y:wheel.R*scale,z:axle*scale,
        radius:wheel.R*scale,tire:wheel.tire*scale});
    }
    return points;
  }

  // 两轮车侧倾时以车身中心维持原来的道路占位。翻倒和扶正沿同一组外壳支点求高。
  function lean(p,x,z,yaw,roll,profile,points,surface){
    const lateral=Math.sin(roll)*profile.roof*.5;
    p.x=x+Math.cos(yaw)*lateral;p.z=z-Math.sin(yaw)*lateral;
    p.yaw=yaw;p.roll=roll;
    return RigidSupport.fit(p,points,surface);
  }
  return {road,story,tires,lean,mounted,wreckRoof};
})();
