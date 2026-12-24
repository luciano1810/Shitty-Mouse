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
    return {x:car.x/TILE,y:car.deckY||0,z:car.y/TILE,yaw:carYaw(car),slope:0};
  }
  function tires(wheel,scale=1){
    const points=[];
    for(const axle of wheel.axles){
      for(const side of [-1,1])points.push({x:side*wheel.track*scale,y:wheel.R*scale,z:axle*scale,
        radius:wheel.R*scale,tire:wheel.tire*scale});
    }
    return points;
  }

  return {road,story,tires};
})();
