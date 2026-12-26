/* 方向：0=东 1=南 2=西 3=北 */
const DIRV = [[1,0],[0,1],[-1,0],[0,-1]];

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
  const dimensions={...fleet,
    ebike:{
      len:1.76,wid:.78,roof:1.3,axles:[.64,-.52],R:.24,tire:.12,
      // 手掌落在握把的上缘，脚底落在踏板表面。
      saddle:{hip:.855,z:-.105,grip:{x:.314,y:1.064,z:.557},foot:{y:.439,z:.12}},
      // 车架、鞍座、转向柱、车把、保温箱。每件按局部 z、宽、深、下沿、上沿定义。
      parts:[[.068,.41,.687,.30,.45],[-.22,.414,.69,.38,.77],
        [.55,.439,.337,.36,1.07],[.557,.78,.09,.994,1.064],[-.54,.52,.50,.721,1.30]]
    },
    bus:{len:5.15,wid:1.08},container:{len:4.15,wid:1.04}};
  const variants={
    drivingSchool:{kind:'sedan',len:3.65,wid:1.58,roof:1.3},
    water:{kind:'waterTruck',len:4.6,wid:1.68,roof:2.3},
    wedding:{kind:'z4',len:3.65,wid:1.60,roof:1.22,trailers:[
      {kind:'sedan',back:4.4,len:3.45,wid:1.54,roof:1.3},
      {kind:'sedan',back:8.5,len:3.45,wid:1.54,roof:1.3}
    ]},
    deliveryBot:{kind:'deliveryBot',len:1.18,wid:.8,roof:1.03},
    botPair:{kind:'deliveryBot',len:3.08,wid:.8,roof:1.03},
    campaign:{kind:'van',len:3.75,wid:1.62,roof:1.72},
    cheque:{kind:'pickup',len:4.05,wid:1.66,roof:1.65},
    sweeper:{kind:'sweeper',len:2.08,wid:1.26,roof:1.77},
    fruit:{kind:'pickup',len:4.0,wid:1.64,roof:1.65}
  };
  return {fleet,dimensions,variants,carHeight,heavyScale:1.457};
})();
