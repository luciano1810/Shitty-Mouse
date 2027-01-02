/* 方向：0=东 1=南 2=西 3=北 */
const DIRV = [[1,0],[0,1],[-1,0],[0,-1]];

// 道路车型原始尺寸（米）。碰撞和外观按同一比例缩放。
const RoadFleet=(()=>{
  // 老城每车道 1.5 格，含后视镜留出会车间隙。更宽的市区道路按车道放大。
  const fleet={
    // 车窗纵向位置按车长归一，腰线、车顶、半宽与轮径按车宽归一。
    compact:{len:2.32,wid:1.18,belt:.526,roof:.913,back:-.433,front:.326,topBack:-.332,topFront:.161,half:.386,radius:.161},
    classic:{len:3.19,wid:1.288,belt:.533,roof:.862,back:-.318,front:.207,topBack:-.218,topFront:.099,half:.356,radius:.177},
    fastback:{len:3.34,wid:1.416,belt:.49,roof:.762,back:-.426,front:.256,topBack:-.177,topFront:.073,half:.352,radius:.176},
    wagon:{len:3.56,wid:1.337,belt:.524,roof:.844,back:-.448,front:.247,topBack:-.364,topFront:.117,half:.382,radius:.171},
    offroad:{len:3.42,wid:1.402,belt:.595,roof:1.018,back:-.412,front:.234,topBack:-.369,topFront:.162,half:.391,radius:.203},
    camper:{len:3.94,wid:1.375,belt:.581,roof:1.173,back:-.456,front:.387,topBack:-.418,topFront:.287,half:.403,radius:.183},
    tipper:{len:4.24,wid:1.372,cargo:true,roof:1.36},
    refuse:{len:4.37,wid:1.36,cargo:true,roof:1.432},
    sedan:{len:3.06,wid:1.27},taxi:{len:3.15,wid:1.28},z4:{len:3.16,wid:1.44},
    van:{len:3.54,wid:1.317},ambulance:{len:3.88,wid:1.34},truck:{len:4.13,wid:1.346},pickup:{len:3.82,wid:1.329},
    fuelTruck:{len:4.25,wid:1.36},concreteMixer:{len:4.22,wid:1.36},waterTruck:{len:4.18,wid:1.35},fireTruck:{len:4.42,wid:1.36}
  };
  // 清岬的两部车只由警局调度，不参加普通道路随机选车。
  const patrol={len:4.66,wid:1.947,belt:.546,roof:.865,back:-.372,front:.273,topBack:-.236,topFront:.115,
    half:.369,color:0xbac7cd,wheel:{R:.382,tire:.255,track:.858,axles:[-1.43,1.408]}};
  function carHeight(kind,W){
    if(kind==='patrol')return W*patrol.roof;
    if(fleet[kind]?.roof)return W*fleet[kind].roof;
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
  // 车窗、座椅和人物共用同一组座舱截面。跑车内饰已烘焙在原模型里。
  function cabin(kind,L,W){
    if(kind==='z4')return {belt:.465*W,roof:.701*W,cabBack:-.21*L,topFront:.062*L};
    const spec=kind==='patrol'?patrol:fleet[kind];
    if(spec?.belt){
      const topFront=L*spec.topFront,topBack=L*spec.topBack;
      // 长后舱不拉长前排，座椅、方向盘和乘员锚点沿用同一段纵深。
      return {belt:W*spec.belt,roof:W*spec.roof,paneBack:L*spec.back,paneFront:L*spec.front,
        topBack,topFront,glassZ:(topBack+topFront)/2,cabBack:Math.max(topBack,topFront-W*.83)};
    }
    const van=kind==='van'||kind==='ambulance',pickup=kind==='pickup';
    const truck=!van&&!pickup&&kind!=='sedan'&&kind!=='taxi';
    const belt=W*(truck?.62:van?.57:pickup?.564:.518);
    const roof=W*(truck?1.137:van?1.041:pickup?.93:.812);
    const paneBack=L*(truck?.157:pickup?-.086:van?-.453:-.34);
    const paneFront=L*(truck?.458:van?.355:pickup?.312:.273);
    const topBack=paneBack+L*(truck?.022:pickup?.048:van?.043:.129);
    const topFront=paneFront-L*(truck?.037:van?.089:.128);
    const glassZ=(topBack+topFront)*.5;
    const cabBack=van?glassZ+L*.081:topBack;
    return {belt,roof,paneBack,paneFront,topBack,topFront,glassZ,cabBack};
  }
  // 按窗高收小低顶车的轮圈。手势和驾驶舱都在车身局部空间读取同一圆心。
  function steering(w,h,back,front,kind){
    const fixed=kind==='z4';
    return {x:-.209*w,y:(fixed?.292:.256)*h,z:back+.714*(front-back),
      radius:fixed?.083*w:Math.min(.083*w,.277*h),tilt:.48};
  }
  const frontSeats={};
  for(const [kind,{len,wid}] of Object.entries(dimensions)){
    if(kind==='bus'||kind==='ebike')continue;
    const {belt,roof,cabBack,topFront}=cabin(kind,len,wid);
    const depth=topFront-cabBack,height=roof-.06*wid-belt;
    const wheel=steering(wid,height,cabBack,topFront,kind);
    frontSeats[kind]=[-1,1].map(side=>({
      driver:side<0,x:side*.2*wid,z:cabBack+.29*depth+.135*wid,
      belt,height,wid,wheel
    }));
  }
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
  return {fleet,patrol,dimensions,variants,cabin,steering,frontSeats,carHeight,heavyScale:1.457};
})();
