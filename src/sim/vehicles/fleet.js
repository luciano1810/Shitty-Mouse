// 道路车型原始尺寸（米）。碰撞和外观按同一比例缩放。
const RoadFleet=(()=>{
  // 老城每车道 1.5 格，含后视镜留出会车间隙。更宽的市区道路按车道放大。
  const fleet={
    sedan:{len:3.06,wid:1.27},taxi:{len:3.15,wid:1.28},z4:{len:3.16,wid:1.44},
    van:{len:3.54,wid:1.317},ambulance:{len:3.88,wid:1.34},truck:{len:4.13,wid:1.346},pickup:{len:3.82,wid:1.329},
    fuelTruck:{len:4.25,wid:1.36},concreteMixer:{len:4.22,wid:1.36},waterTruck:{len:4.18,wid:1.35},fireTruck:{len:4.42,wid:1.36}
  };
  function carHeight(kind,W){
    return W*({sedan:.812,taxi:.901,z4:.701,van:1.041,ambulance:1.12,truck:1.45,pickup:.93,fuelTruck:1.45,concreteMixer:1.48,waterTruck:1.42,fireTruck:1.48}[kind]||.812);
  }
  const dimensions={...fleet, bus:{len:5.15,wid:1.08},container:{len:4.15,wid:1.04}};
  return {fleet,dimensions,carHeight};
})();
