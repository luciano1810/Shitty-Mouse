// 城市道路车流和街道实例。远近人物共用动态人口与身份，远处只取姿态绘制。
// 车流按道路权重及日程调节，入场前预热，运行时避开玩家和当前视野。
const CL3 = (function(){
  'use strict';

  const VERSION = '2.0.0';
  const PI = Math.PI;
  const TAU = PI * 2;

  /* ---------------- 规模 / 半径 ---------------- */
  // 全域统一车流：车辆在全城路网持续随机行驶，数量与分布随城市时段/早晚高峰变化。
  const STREET_CARS = 560;
  const HIGHWAY_CARS = 220;
  const MAX_CARS = STREET_CARS + HIGHWAY_CARS;
  const WARM_PED_SLOTS = 58;
  // 远景复用同一套模型，额外槽位只绘制有独立模拟对象的市民。
  const PED_CAPACITY = WARM_PED_SLOTS + 384;
  const MAX_PETS = 14;
  const MAX_BENCH = 48;
  const MAX_STOPS = 14;

  /* ---------------- 统一车流规划 ---------------- */
  const TRAFFIC_PLAN_INTERVAL = 0.22;
  const TRAFFIC_SPAWN_BATCH = 4;
  const TRAFFIC_RETIRE_BATCH = 4;
  const TRAFFIC_MIN_SPAWN_DIST = 68;
  const TRAFFIC_SPAWN_VIEW_PAD = 8.5;
  // 远景车辆分桶降频更新阈值（覆盖全部可见地面车 195 格 + 缓冲）
  const NEAR_SIM_R2 = 225 * 225;
  const FAR_BUCKETS = 4;
  // 按城市作息（早高峰前期/峰值、白天平峰、晚高峰前期/后期、晚间、深夜）分配片区权重
  const PHASE_DENSITY = {
    'morning-early': { downtown: 2.8, commercial: 2.2, civic: 1.8, waterfront: 1.2, residential: 3.1, industrial: 2.0, oldtown: 2.5, energy: 0.7, sanctuary: 0.25 },
    'morning-peak':  { downtown: 4.8, commercial: 3.6, civic: 2.8, waterfront: 1.4, residential: 2.0, industrial: 2.4, oldtown: 1.7, energy: 0.7, sanctuary: 0.25 },
    'day':           { downtown: 2.9, commercial: 2.7, civic: 1.9, waterfront: 1.9, residential: 1.35, industrial: 1.5, oldtown: 1.65, energy: 0.55, sanctuary: 0.3 },
    'evening-early': { downtown: 4.5, commercial: 4.0, civic: 2.4, waterfront: 2.1, residential: 2.1, industrial: 2.2, oldtown: 1.8, energy: 0.6, sanctuary: 0.25 },
    'evening-late':  { downtown: 3.1, commercial: 3.8, civic: 1.8, waterfront: 2.4, residential: 3.2, industrial: 1.3, oldtown: 2.5, energy: 0.45, sanctuary: 0.25 },
    'night-early':   { downtown: 2.4, commercial: 2.9, civic: 1.2, waterfront: 2.1, residential: 1.25, industrial: 0.9, oldtown: 1.4, energy: 0.35, sanctuary: 0.2 },
    'night-late':    { downtown: 2.0, commercial: 1.7, civic: 0.8, waterfront: 1.0, residential: 0.75, industrial: 1.2, oldtown: 0.8, energy: 0.4, sanctuary: 0.15 }
  };
  const PHASE_TARGET = {
    'morning-early': 420,
    'morning-peak':  470,
    'day':           340,
    'evening-early': 470,
    'evening-late':  430,
    'night-early':   265,
    'night-late':    175
  };
  const REGION_DENSITY = { mainland: 1, sail: 0.9, cape: 0.72, 'cat-island': 0.28 };
  const CLASS_DENSITY = { arterial: 1.85, street: 1.05, local: 0.62, ramp: 0.35, highway: 1.3, expressway: 1.4 };

  const NEAR_R = 100;       // 近处统计半径
  const CLOSE_R = 80;       // “近处”统计半径
  const AIRPORT_SPAWN_CLEARANCE = 10;

  const LANE_OFF = 0.75;

  const STREET_Y = 0.045;
  const WALK_Y = 0.152;
  const OPEN_Y = 0.055;
  let S = null;

  const {clamp, dist, dist2, hashStr, lerp, mulberry32, num, wrap} = CityMath;
  const {ROAD_CLASS_INFO, buildHighwayLoops, buildPolyNetwork, buildWalkPaths, highwayAt, laneOf, lanePos, polyAt, projectOnLine} = LaneGraph;
  function pick(arr, rng){
    if (!arr || !arr.length) return null;
    return arr[(rng() * arr.length) | 0];
  }
  function angleDiff(a, b){
    let d = (b - a + PI) % TAU;
    if (d < 0) d += TAU;
    return d - PI;
  }
  function angleLerp(a, b, t){
    return a + angleDiff(a, b) * t;
  }
  const _pA = { x: 0, z: 0, y: 0, dx: 0, dz: 1, yaw: 0, seg: 0 };
  const _pB = { x: 0, z: 0, y: 0, dx: 0, dz: 1, yaw: 0, seg: 0 };
  const _pC = { x: 0, z: 0, y: 0, dx: 0, dz: 1, yaw: 0, seg: 0 };
  const _pD = { x: 0, z: 0, y: 0, dx: 0, dz: 1, yaw: 0, seg: 0 };

  /* ---------------- 临时对象（build 时初始化） ---------------- */
  let Y_AXIS = null, X_AXIS = null, Z_AXIS = null;
  let _qYaw, _qSwing, _qTmp, _qHead, _v, _sv, _m, _frustum, _proj, _sphere, _dir;
  function ensureMath(){
    if (Y_AXIS) return;
    Y_AXIS = new THREE.Vector3(0, 1, 0);
    X_AXIS = new THREE.Vector3(1, 0, 0);
    Z_AXIS = new THREE.Vector3(0, 0, 1);
    _qYaw = new THREE.Quaternion();
    _qSwing = new THREE.Quaternion();
    _qTmp = new THREE.Quaternion();
    _qHead = new THREE.Quaternion();
    _v = new THREE.Vector3();
    _sv = new THREE.Vector3();
    _m = new THREE.Matrix4();
    _frustum = new THREE.Frustum();
    _proj = new THREE.Matrix4();
    _sphere = new THREE.Sphere(new THREE.Vector3(), 1);
    _dir = new THREE.Vector3();
  }

  /* ---------------- 程序化贴图 ---------------- */
  function busSignTexture(){
    const c = document.createElement('canvas');
    c.width = 256; c.height = 112;
    const g = c.getContext('2d');
    g.fillStyle = '#122838'; g.fillRect(0, 0, 256, 112);
    g.strokeStyle = '#ffd68a'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 102);
    /* 公交车图标 */
    g.fillStyle = '#ffd68a';
    g.fillRect(26, 26, 92, 52);
    g.fillStyle = '#122838';
    g.fillRect(34, 34, 32, 22);
    g.fillRect(72, 34, 38, 22);
    g.fillStyle = '#ffd68a';
    g.fillRect(34, 60, 70, 8);
    g.beginPath(); g.arc(48, 82, 9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(96, 82, 9, 0, Math.PI * 2); g.fill();
    /* 文字 */
    g.fillStyle = '#f4fbff';
    g.font = '600 34px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textBaseline = 'middle';
    g.fillText('BUS', 136, 46);
    g.fillStyle = '#8fe3ff';
    g.font = '600 20px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText('公交站', 136, 78);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 2;
    return tex;
  }

  function radialTex(size, center, edge){
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, center);
    grd.addColorStop(0.55, center.replace(/[\d.]+\)$/, '0.45)'));
    grd.addColorStop(1, edge);
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(cv);
    t.needsUpdate = true;
    return t;
  }

  /* ---------------- 几何工具 ---------------- */
  function paintGeo(g, color){
    const c = (color && color.isColor) ? color : new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++){
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }
  function boxGeo(w, h, d, color, x, y, z){
    let g=Math.min(w,h,d)>.018&&Math.max(w,h,d)>.065
      ? FORM3.bevel(w,h,d).clone() : new THREE.BoxGeometry(w,h,d);
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    g = g.toNonIndexed();
    return paintGeo(g, color);
  }
  function cylGeo(r, h, seg, color, x, y, z, axisX){
    let g = new THREE.CylinderGeometry(r, r, h, seg);
    if (axisX) g.rotateZ(PI / 2);
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    g = g.toNonIndexed();
    return paintGeo(g, color);
  }
  function sphereGeo(r, ws, hs, color, x, y, z){
    let g = new THREE.SphereGeometry(r, ws, hs);
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    g = g.toNonIndexed();
    return paintGeo(g, color);
  }
  const mergeGeos=list=>MeshKit.merge(list,{withColor:true,dispose:true});

  /* =========================================================
     1. 车身与车轮（局部 +Z 向前，原点在轮胎接地面）
     ========================================================= */
  function buildBusGeo(){
    const L=5.15,W=1.08,paint=[],trim=[],lights=[];
    const shell='#ffffff',rubber='#20262f',dark='#2b424b',chrome='#a2abb3';
    const box=(set,c,x,y,z,w,h,d)=>RIG.addPart(set,RIG.boxG(w,h,d),c,x,y,z);
    const wheel={R:.218,tire:.133,track:.466,axles:[-L*.34,L*.26]};
    // 车身侧裙只覆盖轴间以及前后悬，轮胎背后留出暗色轮舱。
    box(trim,rubber,0,.343,0,.789,.301,L*.949);
    RIG.addPart(paint,FORM3.loft('z',[
      [-2.527,.453,.558,0,1.053],[-2.49,.515,.608,0,1.069],[-2.414,.534,.642,0,1.075],
      [2.376,.534,.642,0,1.075],[2.467,.52,.628,0,1.073],[2.525,.455,.571,0,1.061]
    ],24,.218,(i,x,y)=>{
      const k=.94+.175*y;
      return [k,k,k];
    }),shell);
    box(paint,shell,0,1.708,-.048,.96,.104,4.87);
    box(trim,'#cbd0d0',0,1.811,-.609,.793,.191,1.43);
    for(let j=-4;j<=4;j++)box(trim,rubber,0,1.905,-.61+j*.133,.676,.019,.048);
    const [rear,front]=wheel.axles;
    for(const s of [-1,1]){
      for(const [a,b] of [[-2.397,rear-.236],[rear+.236,front-.236],[front+.236,2.392]]){
        box(paint,'#e9e9e9',s*.479,.351,(a+b)/2,.103,.251,b-a);
        box(trim,rubber,s*.494,.249,(a+b)/2,.078,.056,b-a);
      }
      // 同一批次内为每块侧玻璃单独压条，折门两扇带独立下窗和防夹胶条。
      box(trim,rubber,s*.525,1.24,-.012,.033,.814,4.799);
      box(trim,'#dad7c9',s*.526,.711,0,.028,.115,4.811);
      for(let i=0;i<8;i++){
        const z=-2.105+i*.595;
        if(s===1&&(i===3||i===7)){
          box(trim,rubber,s*.534,.954,z,.032,1.381,.574);
          for(const d of [-1,1]){
            box(trim,dark,.55,1.214,z+d*.134,.015,.714,.224);
            box(trim,dark,.55,.591,z+d*.134,.015,.418,.224);
          }
          box(trim,'#e9b050',.55,.308,z,.019,.033,.551);
        }else{
          box(trim,dark,s*.54,1.22,z,.014,.676,.55);
          box(trim,'#6b8791',s*.547,1.443,z,.01,.011,.548);
        }
      }
      box(trim,rubber,s*.491,1.548,2.397,.151,.027,.109);
      box(trim,rubber,s*.549,1.411,2.402,.041,.278,.092);
      box(trim,chrome,s*.548,1.421,2.353,.036,.187,.015);
      box(trim,rubber,0,.347,s*2.496,1.016,.134,.125);
      box(trim,'#e8e1cc',0,.399,s*2.561,.226,.057,.017);
      box(lights,'#ffe5bf',s*.368,.521,2.518,.198,.074,.041);
      box(lights,'#f0482c',s*.411,.637,-2.523,.074,.238,.034);
      box(lights,'#f8b656',s*.468,1.597,2.46,.049,.026,.051);
      box(lights,'#f8b656',s*.532,.46,-1.65,.018,.032,.09);
      box(lights,'#f8b656',s*.532,.46,.55,.018,.032,.09);
      box(lights,'#ff3828',s*.468,1.62,-2.48,.055,.032,.03);
      box(trim,rubber,s*.251,1.056,2.544,.388,.018,.016);
      RIG.addSeg(trim,new THREE.Vector3(s*.184,.922,2.544),
        new THREE.Vector3(s*.276,1.056,2.544),.008,.006,rubber,6);
    }
    for(let i=-1;i<=1;i++)box(trim,chrome,0,.52+i*.055,2.536,.42,.014,.014);
    box(lights,'#ff3828',0,1.625,-2.528,.36,.032,.022);
    box(trim,dark,0,1.177,2.517,.946,.846,.035);
    box(trim,rubber,0,1.524,2.535,.939,.158,.018);
    box(lights,'#ffbf68',0,1.514,2.546,.587,.048,.011);
    box(trim,dark,0,1.279,-2.519,.883,.548,.035);
    for(let j=0;j<5;j++)box(trim,rubber,0,.55+j*.069,-2.53,.654,.039,.027);
    for(const part of trim){
      if(part.c===dark)part.finish=SURFACE3.codes.glass;
      else if(part.c===rubber)part.finish=SURFACE3.codes.rubber;
    }
    return {paint:RIG.bake(paint),trim:A3.bakeTrim(trim),lights:RIG.bake(lights),len:L,wid:W,mount:{side:.368,y:.521,nose:2.541},roof:1.91,wheel};
  }

  function buildCarGeos(){
    const types={bus:buildBusGeo(),container:A3.carGeometry('container',4.15,1.04,true)};
    for(const [k,g] of Object.entries(A3.fleet))types[k]=A3.carGeometry(k,g.len,g.wid,true);
    return types;
  }

  /* =========================================================
     2. 低多边形行人（各部件共用实例化；腿/臂几何以关节为原点）
     ========================================================= */
  function buildPedGeos(){
    const WHITE = 0xffffff;
    const form=(axis,rows,n,p,c=WHITE)=>paintGeo(FORM3.loft(axis,rows,n,p).toNonIndexed(),c);
    const torsoParts=[
      form('y',[[.812,.161,.103],[.89,.176,.114],[1.019,.158,.104],[1.21,.188,.121],
        [1.317,.204,.114],[1.372,.176,.099],[1.415,.084,.071]],10,.66),
      cylGeo(.051,.103,9,WHITE,0,1.428,0,false)
    ];
    const thigh=form('y',[[-.5,.403,.428],[-.29,.44,.454],[.21,.515,.527],[.5,.518,.52]],8,.83);
    const legParts=[
      form('y',[[-.753,.052,.06],[-.695,.055,.064],[-.66,.05,.058,0,.008],[-.413,.055,.065,0,.019],
        [-.22,.062,.071,0,.016],[.018,.061,.069]],8,.82),
      form('z',[[-.086,.043,.051,0,-.778],[-.053,.06,.081,0,-.747],
        [.023,.058,.076,0,-.754],[.088,.06,.047,0,-.784],[.135,.061,.041,0,-.798],
        [.174,.037,.028,0,-.802]],8,.71,0x686260),
      form('z',[[-.088,.046,.021,0,-.827],[-.052,.063,.022,0,-.832],[.093,.063,.022,0,-.832],
        [.153,.06,.021,0,-.826],[.177,.034,.016,0,-.819]],8,.54,0x393637)
    ];
    const armParts=[
      form('y',[[-.559,.036,.039,0,-.066],[-.417,.042,.044,0,-.032],
        [-.28,.046,.049],[-.149,.05,.054],[-.011,.061,.066],[.044,.043,.048]],8,.91),
      form('y',[[-.641,.019,.016,0,-.081],[-.612,.036,.021,0,-.072],
        [-.578,.039,.026,0,-.066],[-.55,.029,.027,0,-.062]],8,.86)
    ];
    const head=mergeGeos([
      form('y',[[1.434,.048,.068,0,-.019],[1.465,.078,.087,0,-.013],
        [1.511,.093,.096,0,-.006],[1.56,.102,.106],[1.603,.098,.098],
        [1.645,.069,.076],[1.67,.025,.039]],10,.87),
      sphereGeo(.008,6,4,0x271e1a,-.037,1.558,.099),
      sphereGeo(.008,6,4,0x271e1a,.037,1.558,.099),
      form('y',[[1.518,.012,.011,0,-.104],[1.53,.014,.013,0,-.109],
        [1.566,.007,.008,0,-.101]],7,1),
      form('y',[[1.49,.013,.004,0,-.099],[1.495,.022,.005,0,-.099],
        [1.498,.012,.004,0,-.099]],6,1,0x995755)
    ]);
    const scalp=FORM3.loft('y',[[1.571,.104,.105,0,.006],[1.617,.109,.111],
      [1.652,.087,.094],[1.676,.04,.049]],12,.9);
    const hairPos=scalp.attributes.position;
    for(let i=0;i<hairPos.count;i++){
      if(hairPos.getY(i)<1.58){
        const front=hairPos.getZ(i)/.11;
        hairPos.setY(i,1.558+.045*front-.03*Math.max(0,-front)+.085*hairPos.getX(i));
      }
    }
    scalp.computeVertexNormals();
    const hair=paintGeo(scalp.toNonIndexed(),WHITE);
    const hatParts = [];
    (function(){
      let g = new THREE.SphereGeometry(0.142, 8, 4, 0, TAU, 0, PI * 0.5);
      g.translate(0, 1.636, 0);
      g = g.toNonIndexed();
      hatParts.push(paintGeo(g, WHITE));
    })();
    hatParts.push(cylGeo(0.188, 0.022, 10, 0xd8d8d8, 0, 1.636, 0, false));
    /* 宠物狗：全部顶点色，不参与实例换色 */
    const dogParts=[
      RIG.trunk([[-.238,.033,.052,0,.314],[-.196,.095,.107,0,.318],
        [-.092,.084,.093,0,.342],[-.036,.088,.104,0,.325],[.105,.103,.123,0,.321],
        [.164,.098,.121,0,.36],[.21,.066,.088,0,.407]],14,1,(i,x,y)=>{
          const k=1-.42*Math.max(0,y)+.51*Math.max(0,-y);
          return [.29*k,.128*k,.059*k];
        }).toNonIndexed(),
      form('z',[[.153,.045,.048,0,.442],[.209,.089,.089,0,.464],
        [.267,.081,.073,0,.466],[.312,.047,.039,0,.43],[.372,.033,.03,0,.429]],10,1,0x69391c),
      form('z',[[.25,.041,.024,0,.409],[.316,.045,.019,0,.4],
        [.363,.031,.014,0,.403]],10,1,0x855739),
      form('z',[[.344,.018,.014,0,.441],[.368,.031,.022,0,.445],
        [.385,.024,.015,0,.445]],10,.8,0x110c0a),
      cylGeo(.099,.031,12,0x952319,0,.396,.163,false),
      paintGeo(FORM3.tube([new THREE.Vector3(0,.36,-.199),new THREE.Vector3(.017,.402,-.295),
        new THREE.Vector3(.029,.486,-.345),new THREE.Vector3(.02,.53,-.304)],[.025,.023,.019,.006],7).toNonIndexed(),0x381908)
    ];
    for(const s of [-1,1]){
      dogParts.push(sphereGeo(.013,8,5,0x0c0806,s*.049,.483,.296));
      dogParts.push(sphereGeo(.0034,5,4,0xe2d4bc,s*.047,.488,.307));
      dogParts.push(sphereGeo(.005,6,4,0x030203,s*.013,.447,.384));
      dogParts.push(paintGeo(FORM3.tube([new THREE.Vector3(s*.042,.41,.305),new THREE.Vector3(s*.037,.406,.336),
        new THREE.Vector3(s*.024,.409,.37)],[.002,.003,.0018],5).toNonIndexed(),0x190c0b));
      dogParts.push(form('y',[[.39,.011,.026,s*.089,-.215],[.46,.024,.047,s*.083,-.209],
        [.523,.023,.043,s*.062,-.221]],8,.94,0x28140c));
      for(const f of [-1,1]){
        const z=f*.15;
        dogParts.push(form('y',[[.021,.02,.024,s*.062,-z],[.068,.016,.019,s*.062,-z+.009],
          [.112,.022,.023,s*.067,-z+(f<0?.038:.016)],[.174,.024,.028,s*.069,-z+.016],
          [.237,.036,.045,s*.065,-z+(f<0?-.025:.018)],[.307,.041,.058,s*.062,-z]],10,1,0x482314));
        dogParts.push(form('z',[[z-.022,.017,.016,s*.062,.026],[z+.005,.026,.021,s*.062,.023],
          [z+.037,.029,.017,s*.062,.019],[z+.052,.021,.012,s*.062,.014]],8,.8,0x6c3920));
      }
    }
    const dog=mergeGeos(dogParts);
    const ucone=FORM3.loft('y',[[1.929,.484,.484],[1.97,.454,.454],[2.052,.334,.334],
      [2.106,.139,.139],[2.132,.017,.017]],16).toNonIndexed();
    const umbrella = mergeGeos([
      paintGeo(ucone, 0xffffff),
      cylGeo(0.012, 0.60, 4, 0x2a2c30, 0, 1.72, 0, false),
      cylGeo(0.018, 0.04, 4, 0x2a2c30, 0.14, 1.76, 0, true)
    ]);
    /* 公园长椅：木条 + 铸铁腿，顶点色合并后 1 个 draw call */
    // 座面、靠背、四条支脚及扶手的局部尺寸也供接触系统使用。
    const rails=[];
    function rail(w,h,d,color,x,y,z){rails.push({w,h,d,color,x,y,z});}
    for(let i=0;i<4;i++)rail(1.62,.048,.091,i%2?0x835d3c:0x795238,0,.458,-.139+i*.106);
    for(let i=0;i<3;i++)rail(1.62,.082,.042,0x805b40,0,.618+i*.102,-.195-i*.021);
    for(const side of [-.676,.676]){
      rail(.054,.46,.063,0x363a40,side,.23,.129);
      rail(.054,.835,.063,0x363a40,side,.4175,-.185);
      rail(.062,.057,.418,0x383a40,side,.408,.006);
      rail(.051,.226,.051,0x41454a,side,.554,.129);
      rail(.071,.045,.421,0x383a40,side,.666,.004);
      for(const z of [-.185,.129])rail(.1,.022,.098,0x252931,side,.011,z);
    }
    const bench=mergeGeos(rails.map(p=>paintGeo(FORM3.bevel(p.w,p.h,p.d,.009)
      .clone().translate(p.x,p.y,p.z).toNonIndexed(),p.color)));
    return {
      torso: mergeGeos(torsoParts),
      head: head,
      hair: hair,
      hat: mergeGeos(hatParts),
      thigh,bag:FORM3.bevel(1,1,1,.105).clone(),
      leg: mergeGeos(legParts),
      arm: mergeGeos(armParts),
      acc: boxGeo(1, 1, 1, WHITE, 0, 0, 0),
      band: boxGeo(1, 1, 1, WHITE, 0, 0, 0),
      phone: boxGeo(1, 1, 1, 0xd9fbff, 0, 0, 0),
      dog: dog,
      bench,benchParts:rails,
      umbrella: umbrella
    };
  }

  /* =========================================================
     3. 配色 / 身份
     ========================================================= */
  const DISTRICT_CAR_COLORS = {
    downtown: [0x1b2430, 0x263442, 0x38465a, 0x7a2020, 0x1d3a5c, 0xb8bcc2, 0x2e2f36, 0x5c6270],
    commercial: [0x8a2a4a, 0x2a6a8a, 0xc85a2a, 0xe0d8c8, 0x32323c, 0x5a2a6a, 0x2a8a6a],
    residential: [0x6a7a8a, 0x8a5a4a, 0x4a6a5a, 0xc8c0b0, 0x3a4a5a, 0x9a8a6a],
    industrial: [0x8a6a3a, 0x5a6a7a, 0xc8c8c0, 0x3a4a5a, 0x8a3a32, 0x6a6a62],
    waterfront: [0x2a5a7a, 0x8a3a3a, 0xd8d8d0, 0x3a5a5a, 0x8a7a4a],
    civic: [0x3a4a5a, 0x6a7a8a, 0xb8b0a0, 0x4a5a4a, 0x8a5a3a],
    oldtown: [0x8a8a80, 0x6a5a4a, 0x4a5a6a, 0x9a8a6a, 0x5a4a42, 0xb8b0a0]
  };

  const CAR_TYPE_WEIGHTS = {
    downtown: [['sedan', 0.32], ['taxi', 0.28], ['z4', 0.08], ['van', 0.12], ['bus', 0.06], ['truck', 0.07], ['pickup', 0.04], ['container', 0.03]],
    commercial: [['sedan', 0.18], ['taxi', 0.10], ['z4', 0.05], ['van', 0.29], ['truck', 0.22], ['bus', 0.08], ['pickup', 0.06], ['container', 0.02]],
    residential: [['sedan', 0.35], ['taxi', 0.04], ['z4', 0.03], ['van', 0.24], ['truck', 0.08], ['bus', 0.10], ['pickup', 0.14], ['container', 0.02]],
    industrial: [['sedan', 0.08], ['taxi', 0.02], ['van', 0.18], ['truck', 0.28], ['bus', 0.04], ['pickup', 0.10], ['container', 0.30]],
    waterfront: [['sedan', 0.07], ['taxi', 0.03], ['z4', 0.07], ['van', 0.22], ['truck', 0.16], ['bus', 0.04], ['pickup', 0.31], ['container', 0.10]],
    civic: [['sedan', 0.27], ['taxi', 0.12], ['z4', 0.04], ['van', 0.17], ['truck', 0.06], ['bus', 0.24], ['pickup', 0.06], ['container', 0.04]],
    oldtown: [['sedan', 0.38], ['taxi', 0.08], ['z4', 0.02], ['van', 0.24], ['truck', 0.08], ['bus', 0.08], ['pickup', 0.10], ['container', 0.02]]
  };

  const Z4_COLORS = [0xf0f2f4, 0xd44f1a, 0x1e4c8a, 0xb52424, 0x22262e, 0xb2b8be];

  const CONTAINER_COLORS = [0x8a3a32, 0x2a6a72, 0xc07a3a, 0x3a5a7a, 0x6a7a5a, 0x9a8a6a, 0xb84a3a];

  const SKIN_TONES = ['#d8ae8e', '#c8a184', '#b58a68', '#e0c0a4', '#9c7350', '#e6c8ac'];
  const HAIR_COLORS = ['#241d1a', '#3a2a22', '#5a4436', '#8a6a4a', '#1a1a1e', '#6a5a50'];

  const IDENTITY_LABEL = {
    office: '上班族', tourist: '游客', worker: '工人', runner: '夜跑者',
    fisher: '渔民', child: '儿童+宠物', resident: '居民', shopper: '购物者'
  };

  function makePath(pts){
    const n = pts.length;
    const cum = [0];
    let total = 0;
    for (let i = 0; i < n; i++){
      const a = pts[i], b = pts[(i + 1) % n];
      total += Math.hypot(b.x - a.x, b.z - a.z);
      cum.push(total);
    }
    return { pts: pts, cum: cum, total: total, n: n };
  }

  function groundCharAt(x, z){
    const cols = S.cols, rws = S.rows;
    const tx = Math.floor(x), tz = Math.floor(z);
    if (tx<0 || tz<0)return S.city.fringe?.cell(tx,tz)||null;
    if (tx >= cols || tz >= rws) return null;
    if(tx<=S.city.LEGACY?.x1 && tz<=S.city.LEGACY?.y1)return MAP.ground.grid?.[tz]?.[tx]||null;
    const row = S.groundRows[tz];
    if (row == null) return null;
    return typeof row === 'string' ? row.charAt(tx) : row[tx];
  }

  /* =========================================================
     6b. 场所锚点：市场 / 公园长椅 / 公交站 / 工地 / 码头
     ---------------------------------------------------------
     只读 CITY3D.fillers，把「人应该在哪」变成锚点；
     运行时人物仍然走 CL3 的人行道折线，不从锚点凭空出现。
     ========================================================= */
  /* 东港鱼市临水步道由 CWATER 独占布景，任何本模块落点都避开 */
  const inMarketApron=STREET_SPACE.inMarket;
  function standingRoom(x,z,r=.32){
    if(S.city.site&&typeof newBayRoads!=='undefined'&&newBayRoads.noFoot(x,z))return false;
    if(inMarketApron(x,z)||STREET_SPACE.clearway(x,z))return false;
    if(S.city.worksite?.contains(x,z,1)||S.city.worksite?.access(x,z))return false;
    return window.CG3?.roomFor?.(x,z,r)??true;
  }
  function districtKindAt(x, z){
    const d = S.city && S.city.districtAt ? S.city.districtAt(x, z) : null;
    return (d && d.kind) || 'downtown';
  }
  function openAt(x, z){
    if (!standingRoom(x,z)) return false;
    const ch = groundCharAt(x, z);
    return ch === 'c' || ch === 'z' || ch === 'y';
  }
  function workAt(x, z){
    if (!standingRoom(x,z)) return false;
    const ch = groundCharAt(x, z);
    return ch === 'c' || ch === 'z' || ch === 'y' || ch === 'g' || ch === 'a';
  }
  function segClear(x0, z0, x1, z1, fn){
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(d / 1.2));
    for (let i = 0; i <= steps; i++){
      const t = i / steps;
      if (!fn(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
    }
    return true;
  }
  function insetLoop(x0, y0, x1, y1, inset, closed){
    const ax0 = x0 + inset, ax1 = x1 - inset, az0 = y0 + inset, az1 = y1 - inset;
    if (ax1 - ax0 < 0.7 || az1 - az0 < 0.7) return null;
    const pts = [
      { x: ax0, z: az0 }, { x: ax1, z: az0 },
      { x: ax1, z: az1 }, { x: ax0, z: az1 }
    ];
    for (let i = 0; i < pts.length; i++){
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (!segClear(a.x, a.z, b.x, b.z, openAt)) return null;
    }
    const p = makePath(pts);
    p.closed = true;
    return p;
  }
  function lineLoop(x0, z0, x1, z1){
    if (!segClear(x0, z0, x1, z1, openAt)) return null;
    const p = makePath([{ x: x0, z: z0 }, { x: x1, z: z1 }]);
    p.closed = false;
    return p;
  }
  function lineLoopWork(x0, z0, x1, z1){
    if (!segClear(x0, z0, x1, z1, workAt)) return null;
    const p = makePath([{ x: x0, z: z0 }, { x: x1, z: z1 }]);
    p.closed = false;
    return p;
  }

  function buildPlaceAnchors(city){
    const out = [];
    const fillers = (city && city.fillers) || [];
    let n = 0;
    function push(a){
      if (!standingRoom(a.x,a.z,a.bench?1.1:.34)) return;
      a.id = a.id || ('pa-' + (++n));
      a.district = a.district || districtKindAt(a.x, a.z);
      if (a.y == null){
        a.y = city && city.walkHeightAt ? (city.walkHeightAt(a.x, a.z) || OPEN_Y) : OPEN_Y;
        if (!(a.y > 0.02)) a.y = OPEN_Y;
      }
      out.push(a);
    }

    for (let fi = 0; fi < fillers.length; fi++){
      const f = fillers[fi];
      if (!f || f.under || f.kind === 'pier' || STREET_SPACE.reservedLot(f)) continue;
      const x0 = f.x0, y0 = f.y0, x1 = f.x1, y1 = f.y1;
      const cx = (x0 + x1) * 0.5, cz = (y0 + y1) * 0.5;
      const kind = f.kind;

      if (kind === 'market' || kind === 'nightmarket' || kind === 'tempmarket' || kind === 'fishmarket'){
        const ax0 = x0 + 1.05, ax1 = x1 - 1.05, az0 = y0 + 1.05, az1 = y1 - 1.05;
        if (ax1 - ax0 < 1.0 || az1 - az0 < 1.0) continue;
        const alongX = (ax1 - ax0) >= (az1 - az0);
        const count = kind === 'nightmarket' ? 4 : (kind === 'fishmarket' ? 4 : 3);
        for (let i = 0; i < count; i++){
          const t = (i + 0.5) / count;
          const edge = i % 2 ? 0.18 : 0.82;
          const x = alongX ? lerp(ax0, ax1, t) : lerp(ax0, ax1, edge);
          const z = alongX ? lerp(az0, az1, edge) : lerp(az0, az1, t);
          if (!openAt(x, z)) continue;
          const faceX = alongX ? 0 : (edge < 0.5 ? 1 : -1);
          const faceZ = alongX ? (edge < 0.5 ? 1 : -1) : 0;
          push({
            type: kind === 'fishmarket' ? 'fish' : (kind === 'nightmarket' ? 'night' : 'market'),
            postType: i === 0 ? 'vendor' : 'browse',
            identity: kind === 'fishmarket' ? (i < 2 ? 'fisher' : 'shopper') : (i === 0 ? 'shopper' : (i === 1 ? 'tourist' : 'resident')),
            x: x, z: z, yaw: Math.atan2(faceX, faceZ),
            phone: i === count - 1 && kind !== 'fishmarket',
            crate: kind === 'fishmarket' && i < 2,
            pose: 'stand', fillerId: f.id, loop: null
          });
        }
        /* 店前人行道上站 4 个顾客：从街上看过去就是市场人流，且不会藏进摊位 */
        const wp = nearestWalkPathTo(cx, cz, 28);
        if (wp){
          const rp = polyAt(wp.path.pts, wp.path.cum, wp.s);
          const tx = rp.dx || 0, tz = rp.dz || 1;
          for (let i = 0; i < 4; i++){
            const off = (i - 1.5) * 1.05;
            const x = rp.x + tx * off;
            const z = rp.z + tz * off;
            if (!openAt(x, z)) continue;
            push({
              type: kind === 'fishmarket' ? 'fish' : (kind === 'nightmarket' ? 'night' : 'market'),
              postType: 'browse', identity: i === 3 ? 'child' : (i === 1 ? 'tourist' : 'shopper'),
              x: x, z: z, yaw: Math.atan2(cx - x, cz - z), pose: 'stand',
              phone: i === 2, pet: i === 3, crate: false, fillerId: f.id, loop: null,
              front: true
            });
          }
        }
        /* 摊位前的空地再放 4 个人：从高处/街上看都是真实的人流 */
        if (wp){
          const rp0 = polyAt(wp.path.pts, wp.path.cum, wp.s);
          const baseAng = Math.atan2(rp0.z - cz, rp0.x - cx);
          const BAD = { cafe: 1, newsstands: 1, bikeshare: 1, art: 1, fountain: 1, pool: 1, playground: 1, dogpark: 1, parking: 1, loading: 1 };
          const picked = [];
          for (let k = 0; k < 4; k++){
            const ang = baseAng + (-1.25 + k * 0.83);
            const rad = 4.2;
            const x = cx + Math.cos(ang) * rad;
            const z = cz + Math.sin(ang) * rad;
            if (!openAt(x, z)) continue;
            if (x >= x0 && x <= x1 + 1 && z >= y0 && z <= y1 + 1) continue;
            const fl = city.fillAt ? city.fillAt(Math.floor(x), Math.floor(z)) : null;
            if (fl && BAD[fl.kind]) continue;
            let tooClose = false;
            for (let q = 0; q < picked.length; q++) if (dist2(picked[q].x, picked[q].z, x, z) < 1.2 * 1.2) tooClose = true;
            if (tooClose) continue;
            picked.push({ x: x, z: z });
            push({
              type: kind === 'fishmarket' ? 'fish' : (kind === 'nightmarket' ? 'night' : 'market'),
              postType: 'browse', identity: k === 2 ? 'child' : (k === 1 ? 'tourist' : 'shopper'),
              x: x, z: z, yaw: Math.atan2(cx - x, cz - z), pose: 'stand',
              phone: k === 3, pet: k === 2, crate: false, fillerId: f.id, loop: null,
              front: true
            });
          }
        }
        if (kind === 'fishmarket' && alongX && ax1 - ax0 > 5){
          const p = lineLoop(ax0 + 0.6, cz + 0.9, ax1 - 0.6, cz + 0.9);
          if (p) push({
            type: 'wharf', postType: 'carry', identity: 'fisher',
            x: p.pts[0].x, z: p.pts[0].z, yaw: 0, pose: 'carry', crate: true,
            fillerId: f.id, loop: p
          });
        }
        continue;
      }

      if (kind === 'busterminal'){
        const ax0 = x0 + 1.0, ax1 = x1 - 1.0, az0 = y0 + 1.0, az1 = y1 - 1.0;
        if (ax1 - ax0 < 1.6 || az1 - az0 < 1.2) continue;
        const alongX = (ax1 - ax0) >= (az1 - az0);
        for (let i = 0; i < 4; i++){
          const t = (i + 0.5) / 4;
          const x = alongX ? lerp(ax0, ax1, t) : cx;
          const z = alongX ? cz : lerp(az0, az1, t);
          if (!workAt(x, z)) continue;
          push({
            type: 'bus', postType: 'queue', identity: i % 2 ? 'office' : 'shopper',
            x: x, z: z, yaw: alongX ? 0 : PI * 0.5, phone: true, pose: 'stand',
            fillerId: f.id, loop: null
          });
        }
        continue;
      }

      if (kind === 'construction'){
        const ax0 = x0 + 0.8, ax1 = x1 - 0.8, az0 = y0 + 0.8, az1 = y1 - 0.8;
        const mx = (ax0 + ax1) * 0.5, mz = (az0 + az1) * 0.5;
        for (let i = 0; i < 3; i++){
          const x = clamp(mx + (i - 1) * 0.95, ax0, ax1);
          const z = clamp(az1 - 0.4, az0, az1);
          if (!workAt(x, z)) continue;
          const loop = i === 1 ? lineLoopWork(clamp(x - 1.2, ax0, ax1), z, clamp(x + 1.2, ax0, ax1), z) : null;
          push({
            type: 'site', postType: i === 2 ? 'vendor' : (i === 1 ? 'carry' : 'work'),
            identity: 'worker', x: x, z: z, yaw: PI, pose: 'stand',
            crate: i === 1, phone: i === 2, fillerId: f.id, loop: loop
          });
        }
        continue;
      }

      if (kind === 'containeryard' || kind === 'loading' || kind === 'wastetransfer'){
        const ax0 = x0 + 0.9, ax1 = x1 - 0.9, az0 = y0 + 0.9, az1 = y1 - 0.9;
        if (ax1 - ax0 < 1.0 || az1 - az0 < 0.9) continue;
        const mx = (ax0 + ax1) * 0.5, mz = (az0 + az1) * 0.5;
        const loop = lineLoopWork(clamp(mx - 1.1, ax0, ax1), mz, clamp(mx + 1.1, ax0, ax1), mz);
        for (let i = 0; i < 2; i++){
          const x = clamp(mx + (i ? 0.55 : -0.55), ax0, ax1);
          const z = clamp(az1 - 0.3, az0, az1);
          if (!workAt(x, z)) continue;
          push({
            type: 'site', postType: i === 0 ? 'work' : (loop ? 'carry' : 'vendor'),
            identity: 'worker', x: x, z: z, yaw: PI, pose: 'stand',
            crate: i === 1, phone: i === 1 && !loop, fillerId: f.id,
            loop: i === 1 ? loop : null
          });
        }
        continue;
      }

      if (kind === 'dock' || kind === 'boardwalk' || kind === 'openstorage'){
        const ax0 = x0 + 1.0, ax1 = x1 - 1.0, az0 = y0 + 1.0, az1 = y1 - 1.0;
        if (ax1 - ax0 < 1.4 || az1 - az0 < 1.0) continue;
        const alongX = (ax1 - ax0) >= (az1 - az0);
        const cx2 = (ax0 + ax1) * 0.5, cz2 = (az0 + az1) * 0.5;
        const loop = alongX
          ? lineLoopWork(ax0 + 0.6, cz2, ax1 - 0.6, cz2)
          : lineLoopWork(cx2, az0 + 0.6, cx2, az1 - 0.6);
        if (!loop) continue;
        push({
          type: kind === 'boardwalk' ? 'boardwalk' : 'wharf',
          postType: 'carry', identity: 'fisher', x: loop.pts[0].x, z: loop.pts[0].z,
          yaw: 0, pose: 'carry', crate: true, fillerId: f.id, loop: loop
        });
        continue;
      }

      if (kind === 'pocketpark' || kind === 'setbackgarden' || kind === 'courtyard'){
        if (x1 - x0 < 3.2 || y1 - y0 < 3.2) continue;
        const sx = clamp(cx, x0 + 1.2, x1 - 1.2);
        const sz = y0 + 0.82;
        if (openAt(sx, sz)){
          push({
            type: 'park', postType: 'sit', identity: S.rng() < 0.55 ? 'resident' : 'office',
            x: sx, z: sz, yaw: 0, pose: 'sit', phone: S.rng() < 0.45,
            fillerId: f.id, loop: null,
            bench: { x: sx, z: sz + 0.02, yaw: 0 }
          });
        }
        const loop = insetLoop(x0, y0, x1, y1, 1.15, true);
        if (loop && (x1 - x0) * (y1 - y0) > 26){
          push({
            type: 'park', postType: 'stroll', identity: S.rng() < 0.5 ? 'resident' : 'tourist',
            x: loop.pts[0].x, z: loop.pts[0].z, yaw: 0, pose: 'stand',
            fillerId: f.id, loop: loop
          });
        }
        continue;
      }

      if (kind === 'playground' || kind === 'dogpark'){
        const loop = insetLoop(x0, y0, x1, y1, 1.2, true);
        if (!loop) continue;
        push({
          type: kind === 'playground' ? 'playground' : 'dogpark',
          postType: 'play', identity: 'child',
          x: loop.pts[0].x, z: loop.pts[0].z, yaw: 0, pose: 'stand',
          pet: true, fillerId: f.id, loop: loop
        });
        if (kind === 'playground' && x1 - x0 > 5 && y1 - y0 > 5){
          const px = clamp(cx + (x1 - x0) * 0.28, x0 + 0.8, x1 - 0.8);
          const pz = clamp(y1 - 0.85, y0 + 0.8, y1 - 0.8);
          if (openAt(px, pz)){
            push({
              type: 'playground', postType: 'parent', identity: 'resident',
              x: px, z: pz,
              yaw: PI, pose: 'stand', phone: true, fillerId: f.id, loop: null
            });
          }
        }
      }
    }
    return out;
  }

  function buildBusStops(city){
    const out = [];
    const paths = S.walkPaths || [];
    function farEnough(x, z){ return out.every(function(s){ return dist2(s.x, s.z, x, z) > 52 * 52; }); }
    for (let i = 0; i < paths.length && out.length < 14; i++){
      const path = paths[i];
      if (!path || path.cls !== 'arterial' || path.total < 36) continue;
      for (let k = 0; k < 2 && out.length < 14; k++){
        const s = path.total * (k === 0 ? 0.30 : 0.66);
        const p = polyAt(path.pts, path.cum, s);
        if (!openAt(p.x, p.z) || !farEnough(p.x, p.z)) continue;
        const dx = p.dx * (path.side || 1), dz = p.dz * (path.side || 1);
        out.push({
          id: 'bs-' + (out.length + 1), x: p.x, z: p.z, y: p.y != null ? p.y : WALK_Y,
          yaw: Math.atan2(dz, -dx), side: path.side || 1, path: path, s: s,
          roadId: path.roadId, district: districtKindAt(p.x, p.z),
          glow: 0, arrival: 0, cooldown: 0
        });
      }
    }
    if (!out.length){
      const f = (city.fillers || []).filter(function(q){ return q.kind === 'busterminal'; })[0];
      if (f && standingRoom((f.x0+f.x1)*.5,f.y1+.7)) out.push({
        id: 'bs-1', x: (f.x0 + f.x1) * 0.5, z: f.y1 + 0.7, y: WALK_Y,
        yaw: PI, side: 1, path: null, s: 0, roadId: null,
        district: districtKindAt(f.x0, f.y0), glow: 0, arrival: 0, cooldown: 0
      });
    }
    // 预索引每条边附近的公交站，避免公交车每帧遍历全城站点
    if (S.net && S.net.edges && out.length){
      for (let i = 0; i < S.net.edges.length; i++){
        const e = S.net.edges[i];
        let near = null;
        for (let k = 0; k < out.length; k++){
          const st = out[k];
          if (st.roadId && e.roadId && st.roadId === e.roadId){
            if (dist2(e.midX, e.midZ, st.x, st.z) <= (e.len * 0.5 + 10) ** 2){
              if (!near) near = [];
              near.push(st);
            }
          } else if (dist2(e.midX, e.midZ, st.x, st.z) <= (e.len * 0.5 + 8) ** 2){
            if (!near) near = [];
            near.push(st);
          }
        }
        e._busStops = near;
      }
    }
    return out;
  }

  function busQueueAnchors(){
    const out = [];
    const stops = (S.busStops || []).slice();
    for (let i = 0; i < stops.length; i++){
      const st = stops[i];
      if (!st.path || stopBroken(st)) continue;
      const tx = Math.sin(st.yaw + PI * 0.5), tz = Math.cos(st.yaw + PI * 0.5);
      for (let k = 0; k < 3; k++){
        const off = (k - 1) * 1.0;
        const x = st.x + tx * off, z = st.z + tz * off;
        if (!openAt(x, z)) continue;
        out.push({
          id: st.id + '-' + k, type: 'bus', postType: 'queue',
          identity: k === 1 ? 'shopper' : (k === 2 ? 'office' : 'tourist'),
          x: x, z: z, y: st.y, yaw: st.yaw, pose: 'stand', phone: true,
          district: st.district, loop: null, stop: st
        });
      }
    }
    return out;
  }

  function nearestWalkPathTo(x, z, maxD){
    let best = null, bestD = maxD * maxD;
    const paths = S.walkPaths || [];
    for (let i = 0; i < paths.length; i++){
      const path = paths[i];
      const pts = path.pts;
      for (let k = 0; k < pts.length; k += 1){
        const d = dist2(pts[k].x, pts[k].z, x, z);
        if (d < bestD){ bestD = d; best = { path: path, s: path.cum[k], dist: Math.sqrt(d) }; }
      }
    }
    return best;
  }

  /* =========================================================
     7. 生成 / 回收
     ========================================================= */
  function prepareView(camera){
    S.camera = camera || null;
    S.viewValid = false;
    S.camYaw = null;
    if (!camera || !camera.isCamera) return;
    try {
      camera.updateMatrixWorld(true);
      _proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_proj);
      const d = camera.getWorldDirection(_dir);
      S.camYaw = Math.atan2(d.x, d.z);
      S.viewValid = true;
    } catch (e){ S.viewValid = false; S.camYaw = null; }
  }
  function inView(x, z, radius, y){
    if (!S.viewValid) return false;
    _sphere.center.set(x, y == null ? 1.1 : y, z);
    _sphere.radius = radius || 2;
    return _frustum.intersectsSphere(_sphere);
  }

  function recordCar(x,z,player,y){
    if(S.seeding)return;
    const av=S.audit;
    av.carSpawns++;
    av.carMinDist=Math.min(av.carMinDist,dist(x,z,player.x,player.z));
    if(S.viewValid&&inView(x,z,2.4,y))av.carInView++;
  }

  function pickCarType(dkind, cls){
    const dk = normDistrict(dkind);
    // 特殊功能车辆（油罐车/水泥搅拌车/洒水车）按道路等级和区特征自然出现（约 6%~9%）
    if (cls !== 'local'){
      const spRoll = S.rng();
      const spChance = (dk === 'industrial' || dk === 'waterfront') ? 0.09 : cls === 'arterial' || cls === 'highway' ? 0.075 : 0.055;
      if (spRoll < spChance){
        const k = spRoll / spChance;
        if (k < 0.36) return 'fuelTruck';
        if (k < 0.68) return 'concreteMixer';
        return 'waterTruck';
      }
    }
    /* 区特征优先：保证一眼能认出这是哪个区的车 */
    const pick = S.rng();
    if (dk === 'industrial' && cls !== 'local'){
      if (pick < 0.34) return 'container';
      if (pick < 0.62) return 'truck';
    } else if (dk === 'waterfront'){
      if (pick < 0.30) return 'pickup';
      if (pick < 0.52) return 'van';
    } else if (dk === 'downtown'){
      if (pick < 0.30) return 'taxi';
      if (pick < 0.58) return 'sedan';
    } else if (dk === 'commercial'){
      if (pick < 0.28) return 'van';
      if (pick < 0.48) return 'truck';
    } else if (dk === 'civic'){
      if (pick < 0.20) return 'bus';
      if (pick < 0.42) return 'sedan';
    }
    const table = CAR_TYPE_WEIGHTS[dk] || CAR_TYPE_WEIGHTS.downtown;
    const w = { sedan: 0, taxi: 0, van: 0, truck: 0, bus: 0, pickup: 0, container: 0 };
    for (let i = 0; i < table.length; i++) w[table[i][0]] = table[i][1];

    /* 道路等级决定车型：高架多箱货/卡车，支路多皮卡/面包，主干多公交/出租 */
    if (cls === 'highway' || cls === 'expressway'){
      w.container += 0.15; w.truck += 0.08; w.van += 0.04;
      w.taxi *= 0.18; w.bus *= 0.22; w.sedan *= 0.55; w.pickup *= 0.4;
    } else if (cls === 'arterial'){
      w.bus += 0.06; w.taxi += 0.04; w.container *= 1.1;
    } else if (cls === 'local'){
      w.pickup += 0.07; w.van += 0.05; w.truck *= 0.55; w.container *= 0.35; w.bus *= 0.7;
    } else if (cls === 'street'){
      w.van += 0.03; w.container *= 0.75;
    }
    /* 区特征硬约束：工业一定有大车，滨水一定有皮卡，市中心一定有出租 */
    if (dk === 'industrial'){ w.container += 0.10; w.truck += 0.06; w.sedan *= 0.6; }
    if (dk === 'waterfront'){ w.pickup += 0.10; w.truck *= 0.8; w.container *= 0.8; }
    if (dk === 'downtown'){ w.taxi += 0.08; w.container *= 0.3; w.pickup *= 0.3; }
    if (dk === 'civic'){ w.bus += 0.10; w.container *= 0.4; }
    if (dk === 'commercial'){ w.van += 0.05; w.truck += 0.03; }
    if (dk === 'residential'){ w.sedan += 0.06; w.bus += 0.03; w.container *= 0.25; }

    for (const k in w) if (w[k] < 0) w[k] = 0;
    let sum = 0;
    for (const k in w) sum += w[k];
    if (sum <= 0) return 'sedan';
    let r = S.rng() * sum;
    for (const k in w){
      r -= w[k];
      if (r <= 0) return k;
    }
    return 'sedan';
  }

  function pickCarColor(dkind, type){
    if (type === 'ambulance') return 0xf6f8fa;
    if (type === 'fireTruck') return 0xd6261d;
    if (type === 'z4') return Z4_COLORS[(S.rng() * Z4_COLORS.length) | 0];
    if (type === 'fuelTruck') return 0xd84632;
    if (type === 'concreteMixer') return 0xe39b28;
    if (type === 'waterTruck') return 0x2f8cc4;
    if (type === 'taxi') return 0xd8a83a;
    if (type === 'container') return CONTAINER_COLORS[(S.rng() * CONTAINER_COLORS.length) | 0];
    if (type === 'bus'){
      return ({ downtown: 0x2a6a8a, commercial: 0xd07a2a, residential: 0x4a7a5a, industrial: 0x6a6a62, waterfront: 0x2a7a8a, civic: 0x3a6aa8, oldtown: 0x7a5a3a }[normDistrict(dkind)] || 0x3a6aa8);
    }
    if (type === 'pickup'){
      return ({ waterfront: 0xd8d8d0, industrial: 0x8a6a3a, residential: 0x6a7a8a, commercial: 0xc8c0b0 }[normDistrict(dkind)] || 0xd8d8d0);
    }
    const arr = DISTRICT_CAR_COLORS[normDistrict(dkind)] || DISTRICT_CAR_COLORS.downtown;
    return arr[(S.rng() * arr.length) | 0];
  }

  function edgeY(edge){ return edge && isFinite(edge.y) ? edge.y : 0; }

  function laneClearance(edge){
    return edge?.laneOff ? 2*Math.min(edge.laneOff,edge.width*.5-edge.laneOff):2*LANE_OFF;
  }
  function sizeTraffic(car,edge,variation,maxClearance=null){
    // 每次重新出车都换一份定损记录。打滑动画结束、碰撞体被回收时仍属于同辆车。
    car.claimAsset={kind:car.type};
    const g=S.meshes?.carGeo?.[car.type]||A3.fleet[car.type]||
      (car.type==='bus'?{len:5.15,wid:1.08}:{len:4.15,wid:1.04});
    // 首次出车就固定比例，不随行驶中的路宽变化。后视镜也要留会车余量。
    const clr=maxClearance!=null?Math.min(laneClearance(edge),maxClearance):laneClearance(edge);
    const wide=car.highway||clr>=1.74;
    const special=car.type==='bus'||car.type==='container'||car.type==='fuelTruck'||car.type==='concreteMixer'||car.type==='waterTruck'||car.type==='ambulance'||car.type==='fireTruck';
    const nominal=special?(wide?1.457:1.205):car.highway?1.34:wide?1.19:1;
    const maxWidth=car.highway?1.84:(clr-.065)/1.062;
    car.scale=Math.min(variation*nominal,maxWidth/g.wid);
    car.length3=g.len*car.scale;
    car.width3=g.wid*car.scale;
  }

  function polySpawnClear(edge, dir, s, self){
    // A car park is a destination. Keep moving traffic out of the lift crossing.
    if(edge.roadId==='bay-park')return false;
    const p = lanePos(edge, dir, s, _pD);
    const airport = edge.a.airportSignal || edge.b.airportSignal;
    if (airport){
      const lane = laneOf(edge, dir);
      if ((dir > 0 ? edge.a : edge.b).airportSignal && s < AIRPORT_SPAWN_CLEARANCE ||
         (dir > 0 ? edge.b : edge.a).airportSignal && lane.total - s < AIRPORT_SPAWN_CLEARANCE) return false;
      if (!highwaySpace(self, p, STREET_Y)) return false;
    }
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (!c.active || c === self || c.highway) continue;
      if (c.edge === edge && c.dir === dir && Math.abs((c.s || 0) - s) < .5 * (c.length3 || 3) + 6.8) return false;
      const d2 = dist2(c.x, c.z, p.x, p.z);
      if (d2 < 5.2 * 5.2) return false;
    }
    return true;
  }

  /* =========================================================
     7a. 全城统一车流：按城市早晚高峰分布生成，持续随机行驶（不传送）
     ========================================================= */
  function trafficPhase(){
    const h = (typeof DAY3 !== 'undefined' && isFinite(DAY3.hour)) ? DAY3.hour : 12;
    if (h >= 7.0 && h < 8.1) return 'morning-early';
    if (h >= 8.1 && h < 9.5) return 'morning-peak';
    if (h >= 9.5 && h < 17.0) return 'day';
    if (h >= 17.0 && h < 18.25) return 'evening-early';
    if (h >= 18.25 && h < 19.5) return 'evening-late';
    if (h >= 19.5 && h < 22.5) return 'night-early';
    return 'night-late';
  }
  function trafficRush(phase){
    const ph = phase || trafficPhase();
    return ph === 'morning-early' || ph === 'morning-peak' || ph === 'evening-early' || ph === 'evening-late';
  }
  function densityOfLine(b, phase){
    const table = PHASE_DENSITY[phase] || PHASE_DENSITY.day;
    const dens = table[b.kind] || 1;
    const reg = REGION_DENSITY[b.region] || 1;
    let cls = CLASS_DENSITY[b.cls] || 1;
    // 早晚高峰主干道和枢纽连接线承担通勤集散，额外加权
    const isRush = trafficRush(phase);
    if (isRush && b.cls === 'arterial') cls *= 1.38;
    const hotBoost = b.hot ? (phase === 'morning-peak' || phase === 'evening-early' ? 1.85 : (isRush ? 1.35 : 1.12)) : 1;
    return dens * reg * cls * (b.hub || 1) * hotBoost;
  }
  function buildLineBuckets(city){
    const byId = new Map();
    for (const e of S.net.edges){
      const id = e.roadId || ('edge-' + e.id);
      let b = byId.get(id);
      if (!b){
        const line = (S.net.lines || []).find(l => l.id === id);
        b = {
          id, cls: e.cls || 'street', dkind: e.dkind || 'downtown', kind: normDensityKind(e.dkind),
          district: e.district || null, region: e.region || 'mainland',
          edges: [], spawnEdges: [], length: 0, pts: line ? line.pts : null, cx: 0, cz: 0
        };
        b.zone = b.district || ('zone-' + b.kind);
        b.core = b.region === 'mainland' && (b.kind === 'downtown' || b.kind === 'commercial' || b.kind === 'civic');
        byId.set(id, b);
      }
      b.edges.push(e);
      const isDeadStub = (e.a.edges.length <= 1 || e.b.edges.length <= 1) && e.len < 8.5;
      if (!isDeadStub && e.laneF && e.laneF.total >= 7.5 && e.laneB && e.laneB.total >= 7.5) b.spawnEdges.push(e);
      b.length += e.len;
      b.cx += e.midX * e.len;
      b.cz += e.midZ * e.len;
      e._line = b; e._zone = b.zone; e._core = b.core;
    }
    const hubs = (city.stations || []).map(s => ({ x: s.x, z: s.z, interchange: ((s.lines && s.lines.length) || 0) > 1 }));
    const central = (city.stations || []).find(s => s.id === 'central');
    const dt = (city.districts || []).find(d => d.id === 'downtown');
    const hotAnchors = [central ? { x: central.x, z: central.z } : { x: 619, z: 217 },
      { x: dt && dt.labelX != null ? dt.labelX : 640, z: dt && dt.labelY != null ? dt.labelY : 120 }];
    const HOT_R2 = 85 * 85;
    for (const b of byId.values()){
      if (b.length > 0){ b.cx /= b.length; b.cz /= b.length; }
      let hub = 1;
      if (b.pts){
        for (const s of hubs){
          let near = false;
          for (let i = 0; i < b.pts.length && !near; i++){
            const p = b.pts[i];
            if ((p.x - s.x) * (p.x - s.x) + (p.z - s.z) * (p.z - s.z) < 28 * 28) near = true;
          }
          if (near) hub = Math.max(hub, s.interchange ? 1.45 : 1.2);
        }
      }
      b.hub = hub;
      let hot = false;
      if (b.core && b.pts){
        for (const a of hotAnchors){
          for (let i = 0; i < b.pts.length && !hot; i++){
            const p = b.pts[i];
            if ((p.x - a.x) * (p.x - a.x) + (p.z - a.z) * (p.z - a.z) < HOT_R2) hot = true;
          }
        }
      }
      b.hot = hot;
      for (const e of b.edges) e._hot = hot;
      b.weights = {};
      for (const ph in PHASE_DENSITY){
        b.weights[ph] = Math.max(4, Math.pow(b.length, 0.85)) * densityOfLine(b, ph);
      }
    }
    S.lines = Array.from(byId.values());
    const zones = new Map();
    for (const b of S.lines){
      let z = zones.get(b.zone);
      if (!z){
        z = { id: b.zone, kind: b.kind, region: b.region, lines: [], weights: {}, target: 0, cx: 0, cz: 0, len: 0 };
        for (const ph in PHASE_DENSITY) z.weights[ph] = 0;
        zones.set(b.zone, z);
      }
      z.lines.push(b);
      z.cx += b.cx * b.length; z.cz += b.cz * b.length; z.len += b.length;
      for (const ph in PHASE_DENSITY) z.weights[ph] += b.weights[ph];
    }
    for (const z of zones.values()){
      if (z.len > 0){ z.cx /= z.len; z.cz /= z.len; }
    }
    S.zones = Array.from(zones.values());
  }
  function recomputeTrafficTargets(phase){
    S.planPhase = phase;
    S.planRush = trafficRush(phase);
    if (!S.zones || !S.lines) return;
    const totalGoal = Math.min(STREET_CARS, PHASE_TARGET[phase] || PHASE_TARGET.day);
    // 每个区先保留与道路数相称的最低活跃基数，其余完全按早晚高峰片区规律分配
    let baseSum = 0;
    let wsum = 0;
    const minShare = phase === 'night-late' ? 0.35 : 0.65;
    for (const z of S.zones){
      z.base = Math.max(1, Math.round(z.lines.length * minShare));
      baseSum += z.base;
      z.w = z.weights[phase] || 1;
      wsum += z.w;
    }
    const extra = Math.max(0, totalGoal - baseSum);
    const remainders = [];
    let given = 0;
    for (const z of S.zones){
      const raw = extra * (z.w / (wsum || 1));
      const fl = Math.floor(raw);
      z.target = z.base + fl;
      given += fl;
      remainders.push({ z, frac: raw - fl });
    }
    remainders.sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < extra - given; i++) remainders[i % remainders.length].z.target++;
    S.targetStreet = S.zones.reduce((n, z) => n + z.target, 0);
  }
  function placeStreetCar(car, edge, dir, s, p, line, dispatched=false, maxClearance=null){
    releaseNode(car);
    car.active = true;
    car.effect = null;
    car.highway = false;
    car.edge = edge;
    car.dir = dir;
    car.sign = dir;
    car.s = s;
    car.mode = 'drive';
    car.next = null;
    car.conn = null;
    car.connS = 0;
    car.x = p.x;
    car.z = p.z;
    car.y = STREET_Y + (p.y != null ? p.y : edgeY(edge));
    car.yaw = p.yaw;
    car.yawRate = 0;
    car.steer = 0;
    car.roll = 0;
    car._paveX = NaN;
    car._paveZ = NaN;
    car._paveY = NaN;
    car._paveSlope = NaN;
    car.dkind = edge.dkind;
    car.cls = edge.cls || 'street';
    car.lineId = edge.roadId;
    car.zone = edge._zone || (line && line.zone) || edge.district || null;
    const dispType = typeof dispatched === 'string' ? dispatched : (dispatched ? 'ambulance' : null);
    car.type = dispType || pickCarType(edge.dkind, edge.cls);
    car.colorHex = pickCarColor(edge.dkind, car.type);
    if (!car.color) car.color = new THREE.Color(car.colorHex); else car.color.setHex(car.colorHex);
    sizeTraffic(car, edge, dispType ? 1 : .962 + S.rng() * .076, maxClearance);
    // 固定的生成间距不足以覆盖长车，车型确定后再核对实际轮廓。
    for(const o of S.cars){
      if(o===car || !o.active || Math.abs(o.y-car.y)>1.75 || dist2(o.x,o.z,car.x,car.z)>14*14)continue;
      if(bodyDepth(car,car.x,car.z,car.yaw,o)>-.025){
        car.active=false;
        return false;
      }
    }
    const mod = ({ downtown: 1.05, commercial: 1.0, residential: .88, industrial: .93, waterfront: .96, civic: .9, oldtown: .82 }[normDistrict(edge.dkind)] || 1);
    const clsSpeed = (ROAD_CLASS_INFO[edge.cls] || ROAD_CLASS_INFO.street).speed;
    car.cruise = clsSpeed * mod * (0.88 + S.rng() * 0.24);
    if (car.type === 'truck' || car.type === 'fuelTruck' || car.type === 'concreteMixer' || car.type === 'waterTruck') car.cruise *= 0.80;
    if (car.type === 'fireTruck') car.cruise *= 0.86;
    if (car.type === 'container') car.cruise *= 0.76;
    if (car.type === 'bus') car.cruise *= 0.68;
    if (car.type === 'pickup') car.cruise *= 0.94;
    if (car.type === 'taxi') car.cruise *= 1.08;
    car.wait = 0;
    car.park = 0;
    car.grace = .8;
    car.outOfSight = 0;
    car.speed = Math.max(1.8, car.cruise * (.45 + S.rng() * .42));
    car.deckY = null;
    car.busHold = 0;
    car.busCooldown = 0;
    car.busStop = null;
    car.ambJob = null;
    car.fireJob = null;
    car.fireLeave = null;
    car.stuckT = 0;
    recordCar(p.x,p.z,S.playerRef||p,car.y);
    return true;
  }
  function spawnOnLine(car, b, player, initialSeed){
    const edges = b && b.spawnEdges && b.spawnEdges.length ? b.spawnEdges : (b && b.edges);
    if (!edges || !edges.length) return false;
    for (let k = 0; k < 10; k++){
      const e = edges[(S.rng() * edges.length) | 0];
      if (e._blocked) continue;
      let dir = S.rng() < .5 ? -1 : 1;
      const lane0 = laneOf(e, dir);
      if (lane0.total < 6.5) continue;
      // 在玩家附近 220 格内出车时，优先选择朝向玩家区域驶来的车道，让车自然开进视野
      const toPx = player.x - e.midX, toPz = player.z - e.midZ;
      const dMid2 = toPx * toPx + toPz * toPz;
      if (dMid2 > 28 * 28 && dMid2 < 230 * 230 && S.rng() < 0.76){
        const pm = polyAt(lane0.pts, lane0.cum, lane0.total * 0.5, _pC);
        if (pm.dx * toPx + pm.dz * toPz < 0) dir = -dir;
      }
      const lane = laneOf(e, dir);
      const startNode = dir > 0 ? e.a : e.b;
      const endNode = dir > 0 ? e.b : e.a;
      const m0 = (startNode.clearR || 3.05) + 2.2;
      const m1 = (endNode.clearR || 3.05) + 2.6;
      if (lane.total - m0 - m1 < 1.2) continue;
      const s = m0 + S.rng() * (lane.total - m0 - m1);
      const p = polyAt(lane.pts, lane.cum, s, _pA);
      const d = dist(p.x, p.z, player.x, player.z);
      const py = (p.y != null ? p.y : edgeY(e)) + 1.3;
      if (initialSeed){
        if (d < 16) continue;
        if (d < 46 && S.viewValid && inView(p.x, p.z, TRAFFIC_SPAWN_VIEW_PAD, py)) continue;
      } else {
        if (d < TRAFFIC_MIN_SPAWN_DIST) continue;
        if (!S.viewValid ? d < TRAFFIC_MIN_SPAWN_DIST + 42 : inView(p.x, p.z, TRAFFIC_SPAWN_VIEW_PAD, py)) continue;
      }
      if (!polySpawnClear(e, dir, s, car)) continue;
      return placeStreetCar(car, e, dir, s, p, b);
    }
    return false;
  }
  function playerProxBoost(cx, cz, player, initialSeed){
    if (!player) return 1;
    const d = dist(cx, cz, player.x, player.z);
    if (initialSeed){
      // 开局铺车：提高玩家周边 25–170 格的初始出车概率
      if (d < 170) return 3.8 - 1.8 * clamp(d / 170, 0, 1);
      if (d < 300) return 1.5;
      return 1;
    }
    // 运行时补车：强烈偏向玩家周边 70–210 格（视锥外，自然驶入玩家附近）
    if (d < TRAFFIC_MIN_SPAWN_DIST * 0.75) return 0.25;
    if (d < 190) return 4.6;
    if (d < 300) return 2.2;
    return 1;
  }
  function pickLineInZone(z, lineCounts, failed, phase, player, initialSeed){
    let totalW = 0;
    const cands = [];
    for (let i = 0; i < z.lines.length; i++){
      const b = z.lines[i];
      if ((failed && failed.has(b.id)) || !b.spawnEdges.length) continue;
      const baseW = (b.weights && b.weights[phase]) || 1;
      if (baseW <= 0) continue;
      const n = lineCounts.get(b.id) || 0;
      const prox = playerProxBoost(b.cx, b.cz, player, initialSeed);
      // 尚未有车的道路略微优先，但绝不移动已存在的车辆
      const emptyBoost = n === 0 ? 1.55 : 1 / (1 + n * 0.14);
      const w = baseW * prox * emptyBoost;
      cands.push({ w, b });
      totalW += w;
    }
    if (!cands.length || totalW <= 0) return null;
    let r = S.rng() * totalW;
    for (let i = 0; i < cands.length; i++){
      r -= cands[i].w;
      if (r <= 0) return cands[i].b;
    }
    return cands[cands.length - 1].b;
  }
  function allocateHighwayQuota(){
    const loops = S.highways || [];
    const q = new Array(loops.length).fill(0);
    if (!loops.length) return q;
    let left = HIGHWAY_CARS;
    for (let i = 0; i < loops.length && left > 0; i++){ q[i] = 2; left -= 2; }
    if (left < 0) left = 0;
    if (left > 0){
      const wsum = loops.reduce((s, l) => s + l.total * (l.airport ? 1.25 : 1), 0) || 1;
      const rem = [];
      let given = 0;
      for (let i = 0; i < loops.length; i++){
        const raw = left * (loops[i].total * (loops[i].airport ? 1.25 : 1)) / wsum;
        const fl = Math.floor(raw);
        q[i] += fl; given += fl; rem.push({ i, frac: raw - fl });
      }
      rem.sort((a, b) => b.frac - a.frac);
      for (let i = 0; i < left - given; i++) q[rem[i % rem.length].i]++;
    }
    return q;
  }
  function placeHighwayOnLoop(car, loop, player, initialSeed, slotIndex, slotCount){
    if (!loop) return false;
    // 开局均匀错开铺满整条高速/机场环路，避免扎堆与长空档
    if (initialSeed && slotCount > 0){
      const baseS = ((slotIndex + 0.5 + (S.rng() - 0.5) * 0.35) / slotCount) * loop.total;
      for (let k = 0; k < 10; k++){
        const s = wrap(baseS + k * 28, loop.total);
        const p = highwayAt(loop, s, _pA);
        const y = loop.through ? p.y : loop.y;
        if (dist(p.x, p.z, player.x, player.z) < 20) continue;
        if (!highwaySpace(car, p, y)) continue;
        return placeHighwayCar(car, loop, s);
      }
    }
    // 运行时补车优先挑玩家周边 85–260 格且驶向玩家一侧的视锥外位置
    let bestS = -1, bestScore = 1e9;
    const maxS = loop.open ? Math.max(10, loop.total - 35) : loop.total;
    for (let k = 0; k < 28; k++){
      const s = (loop.open && k < 6) ? (k * 16) : (S.rng() * maxS);
      const p = highwayAt(loop, s, _pA);
      const y = loop.through ? p.y : loop.y;
      const d = dist(p.x, p.z, player.x, player.z);
      if (d < TRAFFIC_MIN_SPAWN_DIST) continue;
      if (!S.viewValid ? d < TRAFFIC_MIN_SPAWN_DIST + 42 : inView(p.x, p.z, TRAFFIC_SPAWN_VIEW_PAD + .5, y + 1.4)) continue;
      if (!highwaySpace(car, p, y)) continue;
      const toward = (player.x - p.x) * p.dx + (player.z - p.z) * p.dz;
      const sc = d - toward * 0.45;
      if (sc < bestScore){ bestScore = sc; bestS = s; }
    }
    if (bestS >= 0) return placeHighwayCar(car, loop, bestS);
    return false;
  }
  function planHighwayTraffic(player, initialSeed){
    if (!S.highways || !S.highways.length) return;
    if (!S.hwQuota || S.hwQuota.length !== S.highways.length) S.hwQuota = allocateHighwayQuota();
    const cars = S.cars;
    // 回收已经驶下高速、在城市街面跑远且不在视野内的高速池槽位，保证高速配额持续充足
    if (!initialSeed){
      for (let i = STREET_CARS; i < cars.length; i++){
        const car = cars[i];
        if (!car.active || car.highway || !car._exitedHw || car.effect) continue;
        if (typeof rat !== 'undefined' && rat.rideCar === car) continue;
        const d2 = dist2(car.x, car.z, player.x, player.z);
        if (d2 > 110 * 110 && (!S.viewValid || !inView(car.x, car.z, TRAFFIC_SPAWN_VIEW_PAD, (car.y || 0) + 1))){
          releaseNode(car);
          car.active = false;
          car._exitedHw = false;
          car.highway = true;
          car.edge = null; car.conn = null; car.next = null;
          car.speed = 0; car.stuckT = 0;
        }
      }
    }
    const activeByLoop = new Array(S.highways.length).fill(0);
    for (let i = STREET_CARS; i < cars.length; i++){
      const car = cars[i];
      if (!car.active || !car.highway || !car.loop) continue;
      const li = S.highways.indexOf(car.loop);
      if (li >= 0) activeByLoop[li]++;
    }
    let made = 0;
    const limit = initialSeed ? HIGHWAY_CARS : 8;
    for (let i = 0; i < S.highways.length && made < limit; i++){
      const loop = S.highways[i];
      const quota = S.hwQuota[i];
      for (let k = activeByLoop[i]; k < quota && made < limit; k++){
        let slot = null;
        for (let j = STREET_CARS; j < cars.length; j++){
          if (!cars[j].active){ slot = cars[j]; break; }
        }
        if (!slot) return;
        if (placeHighwayOnLoop(slot, loop, player, initialSeed, k, quota)) made++;
        else break;
      }
    }
  }
  function planTraffic(dt, player, initialSeed){
    if (!S || !S.net || !S.lines || !S.lines.length) return;
    const phase = trafficPhase();
    S.planT = (S.planT == null ? 0 : S.planT) - dt;
    if (!initialSeed && S.planT > 0) return;
    S.planT = TRAFFIC_PLAN_INTERVAL;
    const flip = phase !== S.planPhase;
    if (flip || !S.planReady){ recomputeTrafficTargets(phase); S.planReady = true; }
    const lineCounts = new Map(), zoneCounts = new Map(), inactive = [];
    let activeTotal = 0;
    for (let i = 0; i < STREET_CARS; i++){
      const car = S.cars[i];
      if (!car || car.highway) continue;
      if (!car.active){ inactive.push(car); continue; }
      if (car.effect?.crashed) continue;
      activeTotal++;
      const e = car.edge;
      const zone = e ? e._zone : (car.zone || null);
      if (zone) zoneCounts.set(zone, (zoneCounts.get(zone) || 0) + 1);
      const lid = e ? e.roadId : car.lineId;
      if (lid) lineCounts.set(lid, (lineCounts.get(lid) || 0) + 1);
    }
    const targetTotal = S.targetStreet || 0;
    const batch = initialSeed ? STREET_CARS : (flip ? 8 : TRAFFIC_SPAWN_BATCH);
    const maxAttempts = initialSeed ? 1e9 : 14;
    let made = 0, retired = 0, attempts = 0;

    // 1. 仅在总数或分区低于配额时从空闲槽位自然生成（绝不传送已存在的车辆）
    if (initialSeed){
      // 开局铺车：先按片区配额与玩家周边加权在全城生成，并额外把一部分配额向玩家邻近区微倾
      const zoneOrder = S.zones.slice().sort((a, b) =>
        dist2(a.cx, a.cz, player.x, player.z) - dist2(b.cx, b.cz, player.x, player.z));
      for (let zi = 0; zi < zoneOrder.length && made < batch && inactive.length; zi++){
        const z = zoneOrder[zi];
        let def = z.target - (zoneCounts.get(z.id) || 0);
        // 玩家所在的最近片区开局略微多铺几辆，保证出门即见车流
        if (zi === 0 && activeTotal + made + 8 < STREET_CARS) def += 6;
        const failed = new Set();
        while (def > 0 && made < batch && inactive.length){
          const b = pickLineInZone(z, lineCounts, failed, phase, player, true);
          if (!b) break;
          const slot = inactive[inactive.length - 1];
          if (spawnOnLine(slot, b, player, true)){
            inactive.pop(); made++; activeTotal++;
            lineCounts.set(b.id, (lineCounts.get(b.id) || 0) + 1);
            zoneCounts.set(z.id, (zoneCounts.get(z.id) || 0) + 1);
            def--;
          } else failed.add(b.id);
        }
      }
    } else if (activeTotal < targetTotal && inactive.length){
      // 运行时补车（车祸清理或进入高峰增车）：按「缺口 × 玩家周边权重」抽区，不传送已有车
      const failedZones = new Set();
      while (activeTotal < targetTotal && made < batch && attempts < maxAttempts && inactive.length){
        let wSum = 0;
        const zCands = [];
        for (let zi = 0; zi < S.zones.length; zi++){
          const z = S.zones[zi];
          if (failedZones.has(z.id)) continue;
          const def = Math.max(0, z.target - (zoneCounts.get(z.id) || 0));
          const prox = playerProxBoost(z.cx, z.cz, player, false);
          // 即使某邻近区恰好满编，只要全城还缺车，仍给予温和权重让玩家周边有概率补进新车
          const w = (def > 0 ? (def + 1.5) : (prox > 2 ? 0.6 : 0)) * prox;
          if (w > 0){ zCands.push({ w, z }); wSum += w; }
        }
        if (!zCands.length || wSum <= 0) break;
        let r = S.rng() * wSum, picked = zCands[zCands.length - 1].z;
        for (let i = 0; i < zCands.length; i++){ r -= zCands[i].w; if (r <= 0){ picked = zCands[i].z; break; } }
        const failedLines = new Set();
        let spawned = false;
        while (attempts < maxAttempts){
          const b = pickLineInZone(picked, lineCounts, failedLines, phase, player, false);
          if (!b) break;
          attempts++;
          const slot = inactive[inactive.length - 1];
          if (spawnOnLine(slot, b, player, false)){
            inactive.pop(); made++; activeTotal++;
            lineCounts.set(b.id, (lineCounts.get(b.id) || 0) + 1);
            zoneCounts.set(picked.id, (zoneCounts.get(picked.id) || 0) + 1);
            spawned = true;
            break;
          } else failedLines.add(b.id);
        }
        if (!spawned) failedZones.add(picked.id);
      }
    }

    // 2. 高峰结束或深夜缩量时，只从距玩家最远且不在视野内的车辆中平滑退场
    if (!initialSeed && activeTotal > targetTotal + 6){
      const needRetire = Math.min(TRAFFIC_RETIRE_BATCH, activeTotal - targetTotal);
      for (let r = 0; r < needRetire; r++){
        let farCar = null, farD2 = -1;
        for (let i = 0; i < STREET_CARS; i++){
          const car = S.cars[i];
          if (!car.active || car.highway || car.effect || car.ambJob || car.fireJob) continue;
          const d2 = dist2(car.x, car.z, player.x, player.z);
          if (d2 <= farD2 || d2 < TRAFFIC_MIN_SPAWN_DIST * TRAFFIC_MIN_SPAWN_DIST) continue;
          if (!S.viewValid ? d2 < (TRAFFIC_MIN_SPAWN_DIST + 42) ** 2 : inView(car.x, car.z, TRAFFIC_SPAWN_VIEW_PAD, car.y + 1)) continue;
          farCar = car; farD2 = d2;
        }
        if (!farCar) break;
        const e = farCar.edge;
        releaseNode(farCar);
        farCar.active = false; farCar.speed = 0; farCar.stuckT = 0;
        activeTotal--; retired++;
        if (e){
          lineCounts.set(e.roadId, Math.max(0, (lineCounts.get(e.roadId) || 1) - 1));
          if (e._zone) zoneCounts.set(e._zone, Math.max(0, (zoneCounts.get(e._zone) || 1) - 1));
        }
      }
    }

    planHighwayTraffic(player, initialSeed);
    S.trafficAudit = {
      phase, rush: S.planRush, made, retired, moved: 0, lines: S.lines.length,
      covered: S.lines.reduce((n, b) => n + ((lineCounts.get(b.id) || 0) > 0 ? 1 : 0), 0)
    };
  }
  function initTraffic(player){
    if (S.net && S.net.nodes) for (let i = 0; i < S.net.nodes.length; i++) if (S.net.nodes[i]._occ) S.net.nodes[i]._occ.length = 0;
    for (const car of S.cars){
      car.active = false; car.effect = null; car.edge = null; car.conn = null; car.next = null;
      car._inNode = null; car._nodeTurn = null; car._nodeYaw = 0;
      car.gap = 999; car.speed = 0; car.loop = null; car.loopId = null;
      car.yawRate = 0; car.steer = 0; car.roll = 0;
    }
    S.planReady = false; S.planT = 0; S.planRush = null; S.planPhase = null;
    S.hwQuota = allocateHighwayQuota();
    planTraffic(0.016, player, true);
  }

  function placeHighwayCar(car, loop, s){
    if (!loop) return false;
    s = wrap(s, loop.total);
    const p = highwayAt(loop, s, _pA);
    const dk = districtKindAt(p.x, p.z);
    car.active = true;
    car.effect = null;
    car.highway = true;
    car._exitedHw = false;
    car._exitRollAt = 0;
    car.edge = null; car.conn = null; car.next = null; car.mode = 'drive';
    car._inNode = null; car._nodeTurn = null;
    car.loop = loop;
    car.loopId = loop.id;
    car.lineId = loop.id;
    car.zone = null;
    car.s = s;
    car.x = p.x;
    car.z = p.z;
    car.y = loop.through ? p.y : loop.y;
    car.deckY = loop.through && p.y != null ? p.y : loop.y;
    if (loop.through){
      const next = loop.pts[(p.seg + 1) % loop.n], cur = loop.pts[p.seg];
      car.slope = Math.atan2((next.y || 0) - (cur.y || 0), Math.hypot(next.x - cur.x, next.z - cur.z));
    }
    car.yaw = p.yaw;
    car.yawRate = 0;
    car.steer = 0;
    car.roll = 0;
    car.dkind = dk;
    car.cls = 'highway';
    car.type = loop.airport ? (S.rng() < .65 ? 'taxi' : 'sedan') : pickCarType(dk, 'highway');
    car.colorHex = pickCarColor(dk, car.type);
    if (!car.color) car.color = new THREE.Color(car.colorHex); else car.color.setHex(car.colorHex);
    sizeTraffic(car, null, .973 + S.rng() * .072);
    // 高速路车速显著高于地面：轿车/出租 40–47 格/秒，皮卡/面包 34–41，卡车/箱货/公交 27–35。
    const base = car.type === 'container' ? 29.0 : (car.type === 'truck' || car.type === 'fuelTruck' || car.type === 'concreteMixer' || car.type === 'waterTruck') ? 31.0 :
      car.type === 'bus' ? 30.0 : car.type === 'van' ? 36.0 : car.type === 'pickup' ? 38.0 : 43.0;
    car.cruise = base * (0.93 + S.rng() * 0.16);
    car.speed = car.cruise * (0.85 + S.rng() * 0.14);
    if (loop.gates && p.y < 2.7) car.speed = 6.5;
    car.gap = 999;
    car.grace = .8; car.outOfSight = 0;
    car.busHold = 0; car.busCooldown = 0; car.busStop = null;
    car.curbPassed = false;
    car.stuckT = 0;
    recordCar(p.x,p.z,S.playerRef||p,car.y);
    return true;
  }

  function normDistrict(k){
    k = String(k || '').toLowerCase();
    if (k.indexOf('residential') === 0) return 'residential';
    if (k.indexOf('downtown') === 0) return 'downtown';
    if (k.indexOf('commercial') === 0) return 'commercial';
    if (k.indexOf('industrial') === 0) return 'industrial';
    if (k.indexOf('waterfront') === 0) return 'waterfront';
    if (k.indexOf('civic') === 0) return 'civic';
    if (k.indexOf('oldtown') === 0) return 'oldtown';
    if (k.indexOf('energy') === 0) return 'industrial';
    if (k.indexOf('sanctuary') === 0) return 'civic';
    return 'downtown';
  }
  function normDensityKind(k){
    k = String(k || '').toLowerCase();
    if (k.indexOf('residential') === 0) return 'residential';
    if (k.indexOf('downtown') === 0) return 'downtown';
    if (k.indexOf('commercial') === 0) return 'commercial';
    if (k.indexOf('industrial') === 0) return 'industrial';
    if (k.indexOf('waterfront') === 0) return 'waterfront';
    if (k.indexOf('civic') === 0) return 'civic';
    if (k.indexOf('oldtown') === 0) return 'oldtown';
    if (k.indexOf('energy') === 0) return 'energy';
    if (k.indexOf('sanctuary') === 0) return 'sanctuary';
    return 'downtown';
  }

  function benchKeyOf(b){ return 'bench:' + b.x.toFixed(3) + ':' + b.z.toFixed(3); }
  function benchBroken(b){
    if (!b) return false;
    if (b.broken) return true;
    const key = b.wreckKey || benchKeyOf(b);
    return typeof CITYDAMAGE !== 'undefined' && !!CITYDAMAGE.destroyed?.(key);
  }
  function stopKeyOf(st){ return 'busstop:' + st.x.toFixed(3) + ':' + st.z.toFixed(3); }
  function stopBroken(st){
    if (!st) return false;
    if (st.broken) return true;
    const key = st.wreckKey || stopKeyOf(st);
    return typeof CITYDAMAGE !== 'undefined' && !!CITYDAMAGE.destroyed?.(key);
  }

  function syncBenches(player){
    S.benchOrigin={x:player.x,z:player.z};
    const cand = [];
    for (let i = 0; i < S.anchors.length; i++){
      const a = S.anchors[i];
      if (!a.bench || benchBroken(a.bench)) continue;
      const d2 = dist2(a.bench.x, a.bench.z, player.x, player.z);
      if (d2 <= 95 * 95) cand.push({ b: a.bench, y: a.y, d2 });
    }
    cand.sort((a, b) => a.d2 - b.d2);
    const next = [];
    for (let i = 0; i < cand.length && next.length < MAX_BENCH; i++){
      const { b, y } = cand[i];
      if (next.some(q => Math.abs(q.x - b.x) < 0.35 && Math.abs(q.z - b.z) < 0.35)) continue;
      next.push({ x: b.x, z: b.z, yaw: b.yaw || 0, y: y == null ? OPEN_Y : y });
    }
    const sig = next.map(q => q.x.toFixed(1) + ',' + q.z.toFixed(1)).join('|');
    if (sig !== S._benchSig){
      S._benchSig = sig;
      S.benches = next;
      S._benchGen = (S._benchGen || 0) + 1;
    }
  }

  const _crateCol = new THREE.Color(0x8a6a3a);
  const _umbCols = [new THREE.Color(0x2a4a6a), new THREE.Color(0x6a2a3a), new THREE.Color(0x2a5a4a), new THREE.Color(0x4a4a5a)];
  // 预热常用实例的颜色属性。保留原居民的色板和抽取顺序，后续车辆沿用同一随机序列。
  function primePedColors(rng){
    const shirts=['#6a7a5a','#8a6a5a','#5a6a8a','#7a5a6a','#8a8a6a'];
    const pants=['#3a465a','#333c48','#4a443a'];
    const hats=['#5a5a62','#7a4a4a','#4a5a6a'];
    const color=palette=>new THREE.Color(pick(palette,rng));
    for(let i=0;i<WARM_PED_SLOTS;i++){
      setPedColors({shirt:color(shirts),pants:color(pants),skin:color(SKIN_TONES),hair:color(HAIR_COLORS),
        accColor:rng()<.5?color(hats):new THREE.Color(0x3a3430)},i);
    }
  }
  function setPedColors(look,i){
    const m=S.meshes;
    m.pedTorso.setColorAt(i, look.shirt);
    m.pedHead.setColorAt(i, look.skin);
    m.pedHair.setColorAt(i, look.hair);
    m.pedThigh.setColorAt(i*2,look.pants);m.pedThigh.setColorAt(i*2+1,look.pants);
    m.pedLegs.setColorAt(i * 2, look.pants);
    m.pedLegs.setColorAt(i * 2 + 1, look.pants);
    m.pedArms.setColorAt(i * 2, look.shirt);
    m.pedArms.setColorAt(i * 2 + 1, look.shirt);
    m.pedAcc.setColorAt(i, look.accColor);
    S._pedColorDirty = true;
  }

  /* =========================================================
     8. 车流更新
     ========================================================= */

  // 两套车流共享停止线。已越线的车辆先清空路口，换相后再放横向车辆，
  // 也避免左转车与同相位直行车抢占同一块路面。只锁定已经到线的车辆。
  function airportStop(car,node,axis,rem,dt){
    const stop=rem-4.25-car.length3*.5;
    if(stop<-.01 || stop>14)return Infinity;
    if(node.clearing===car)return Infinity;
    if(node.clearing || !RoadSignals.green(S.simTime, node, axis === 'y'))return Math.max(0,stop);
    if(!car.highway && car.next && !exitLaneClear(car,car.next))return Math.max(0,stop);
    if(stop<=(car.speed+5.6*dt)*dt+.025 && (car.gap==null || car.gap>1.1)){
      node.clearing=car;
      node.clearingAt=S ? S.simTime : 0;
      node.clearingStallAt=null;
    }
    return Infinity;
  }

  function releaseNode(car){
    const n = car._inNode;
    if (!n) return;
    const occ = n._occ;
    if (occ){
      const idx = occ.indexOf(car);
      if (idx >= 0) occ.splice(idx, 1);
    }
    car._inNode = null;
    car._nodeTurn = null;
    car._claimEdge = null;
    car._claimDir = 0;
  }

  function hasExitedNode(c, node){
    if (c.mode !== 'drive') return false;
    // 只有已完成过弯并进入出口边（或掉头进入反向车道）才算离开路口；入弯前绝不能因距离提前删锁！
    const exited = c.edge !== c._claimEdge || c.dir !== c._claimDir;
    if (!exited) return false;
    const clear = (node.crossR || 1.8) + (c.length3 || 3.8) * 0.46;
    if (dist2(c.x, c.z, node.x, node.z) > clear * clear) return true;
    if (c.s > (node.crossR || 1.8) + 0.45 && c.speed < 0.25) return true;
    return false;
  }

  function pruneNodeOcc(node){
    const occ = node._occ;
    if (!occ || !occ.length) return;
    const now = S ? S.simTime : 0;
    for (let i = occ.length - 1; i >= 0; i--){
      const c = occ[i];
      if (!c.active || c.effect?.crashed || c._inNode !== node){
        occ.splice(i, 1);
        continue;
      }
      if (hasExitedNode(c, node)){
        releaseNode(c);
        continue;
      }
      // 仅当车辆在路口外彻底停死超时或转弯彻底卡死超时，才释放路口锁，并给 2.5s 冷却避免立刻抢回锁饿死其他方向
      const approaching = c.mode === 'drive' && c.edge === c._claimEdge && c.dir === c._claimDir;
      if (approaching && c.speed < 0.12 && now - (c._claimTime || 0) > 3.2){
        c._reclaimAfter = now + 2.5;
        releaseNode(c);
      } else if (!approaching && c.mode === 'drive' && c.speed < 0.12 && now - (c._claimTime || 0) > 6.5){
        c._reclaimAfter = now + 2.5;
        releaseNode(c);
      } else if (c.mode === 'turn' && (c.stuckT || 0) > 4.5 && now - (c._claimTime || 0) > 6.5){
        c._reclaimAfter = now + 2.5;
        releaseNode(c);
      }
    }
  }

  function claimNode(car, node, turn, inYaw){
    if (car._inNode === node) return;
    if (car._inNode) releaseNode(car);
    if (!node._occ) node._occ = [];
    node._occ.push(car);
    car._inNode = node;
    car._nodeTurn = turn;
    car._nodeYaw = inYaw;
    car._claimEdge = car.edge;
    car._claimDir = car.dir;
    car._claimTime = S ? S.simTime : 0;
  }

  function exitLaneClear(car, next){
    if (!next || !next.edge) return true;
    const nextLane = laneOf(next.edge, next.dir);
    const carLen = car.length3 || 3.8;
    const entryS = Math.min(nextLane.total, next.trimOut || 1.5);
    const p3 = polyAt(nextLane.pts, nextLane.cum, entryS, _pD);
    const isShort = nextLane.total < carLen + 4.5;
    const isTight = nextLane.total < 24;
    // 极短连接段（如 2.5m/2.9m/4m/6m 衔接段）：
    // 直行通过时要求远端同轴绿灯；但右转/左转进入垂直短段时，因远端路口与本路口相位同步（NS/EW 互斥），
    // 绝不可要求远端同时绿灯（否则转弯永远 0% 绿灯死锁），只需确保短段内无滞留车即可。
    if (isShort){
      const farNode = next.dir > 0 ? next.edge.b : next.edge.a;
      if (farNode && farNode.edges && farNode.edges.length >= 3 && !farNode.signalBroken){
        const fitLen = carLen + (farNode.clearR || 2.5) + 0.5;
        if (nextLane.total < fitLen){
          if (next.turn === 'S' && !signalGreenPoly(farNode, next.edge, next.dir)) return false;
          pruneNodeOcc(farNode);
          if (farNode._occ && farNode._occ.length > 0) return false;
        }
      }
    }
    const needS = isShort ? nextLane.total + 1 : Math.min(nextLane.total * 0.68, entryS + carLen + 0.85);
    const gcx = Math.floor(p3.x / 20), gcz = Math.floor(p3.z / 20);
    for (let ix = gcx - 1; ix <= gcx + 1; ix++){
      const row = (ix + 2048) * 4096;
      for (let iz = gcz - 1; iz <= gcz + 1; iz++){
        const list = _gapGrid.get(row + (iz + 2048));
        if (!list || !list.length) continue;
        for (let k = 0; k < list.length; k++){
          const o = list[k];
          if (o === car || !o.active || o.highway) continue;
          if (Math.abs((o.y || 0) - (car.y || 0)) > 1.6) continue;
          if (o.edge === next.edge && o.dir === next.dir && o.mode === 'drive'){
            if (isShort) return false;
            const oRear = o.s - (o.length3 || 3.8) * 0.5;
            if (oRear < entryS + carLen * 0.5 + 0.85 && (isTight || o.speed < 2.2)) return false;
            if (o.s < needS && o.speed < 1.4) return false;
          } else if (o.mode === 'turn' && o.conn && o.conn.toEdge === next.edge && o.conn.toDir === next.dir){
            if (isShort) return false;
            if (dist2(o.x, o.z, p3.x, p3.z) < (carLen * 0.5 + (o.length3 || 3.8) * 0.5 + 0.9) ** 2) return false;
          }
        }
      }
    }
    return true;
  }

  function canEnterNode(car, node, next, inYaw){
    if (car._inNode === node) return true;
    if (car._reclaimAfter && (S ? S.simTime : 0) < car._reclaimAfter) return false;
    pruneNodeOcc(node);
    if (node.signalBroken){
      // 红绿灯失灵时失去信号灯互斥保护，只保留出口防死锁，交叉方向车辆会同时抢行酿成车祸
      return exitLaneClear(car, next);
    }
    const occ = node._occ;
    if (occ && occ.length){
      for (let i = 0; i < occ.length; i++){
        const o = occ[i];
        if (o === car) continue;
        // 仅允许互不交叉的同向跟驰或对向平行直行同时过路口，任何转向/横穿均等待清空
        const bothStraight = next.turn === 'S' && o._nodeTurn === 'S';
        const sameStream = bothStraight && o.edge === car.edge && o.dir === car.dir;
        const oppParallel = bothStraight && Math.cos(inYaw - o._nodeYaw) < -0.82;
        if (!sameStream && !oppParallel) return false;
      }
    }
    // 检查路口交叉核心区是否有正在穿行/滞留的跨向或转弯车辆（如礼让行人停在路口中央的车）
    const boxR = (node.crossR || 1.8) + (next.turn === 'U' ? 1.35 : 0.75);
    const turnBoxR = (node.crossR || 1.8) + 2.3;
    const boxR2 = boxR * boxR, turnBoxR2 = turnBoxR * turnBoxR;
    const gcx = Math.floor(node.x / 20), gcz = Math.floor(node.z / 20);
    for (let ix = gcx - 1; ix <= gcx + 1; ix++){
      const row = (ix + 2048) * 4096;
      for (let iz = gcz - 1; iz <= gcz + 1; iz++){
        const list = _gapGrid.get(row + (iz + 2048));
        if (!list || !list.length) continue;
        for (let k = 0; k < list.length; k++){
          const o = list[k];
          if (o === car || !o.active || o.highway) continue;
          if (Math.abs((o.y || 0) - (car.y || 0)) > 1.6) continue;
          const d2 = dist2(o.x, o.z, node.x, node.z);
          const lim2 = o.mode === 'turn' ? turnBoxR2 : boxR2;
          if (d2 > lim2) continue;
          if (o.edge === car.edge && o.dir === car.dir) continue;
          // 1. 已经驶离本路口（正在出口车道或同边对向车道远去）的直行车不阻挡进路口（目标出口由 exitLaneClear 单独检查）
          // 2. 停在其它进口道停止线外等待本路口的未持锁车（o._inNode !== node）位于核心区外，不得与本车互相死锁
          if (o.mode === 'drive'){
            const oFromNode = o.dir > 0 ? o.edge.a : o.edge.b;
            const oToNode = o.dir > 0 ? o.edge.b : o.edge.a;
            if (oFromNode === node && (o.s > 1.8 || (o.edge === car.edge && o.dir === -car.dir && o.s > 1.0))) continue;
            if (oToNode === node && o._inNode !== node){
              const oLane = laneOf(o.edge, o.dir);
              if (oLane.total - o.s > (node.crossR || 1.8) * 0.65) continue;
              // 若本车已在短衔接段或绿灯前久等且路口无持锁车，不被未持锁的静止车互相堵死在核心区边缘
              if ((!occ || !occ.length) && (o.speed || 0) < 0.22 && ((car._jWait || 0) > 3.0 || (car.edge?.len || 99) < 12)) continue;
            }
          }
          const oppStraight = next.turn === 'S' && o.mode === 'drive' && Math.cos(inYaw - o.yaw) < -0.82;
          if (oppStraight) continue;
          return false;
        }
      }
    }
    if (!exitLaneClear(car, next)) return false;
    return true;
  }

  // 两辆车各自的纵横轴都要检查。正值为最小穿入深度，负值表示仍有间隔。
  function bodyDepth(car,x,z,yaw,o){
    const dx=o.x-x,dz=o.z-z;
    const a=o.yaw+(o.effect?.skid||0);
    const fx=Math.sin(yaw),fz=Math.cos(yaw),ox=Math.sin(a),oz=Math.cos(a);
    const c=Math.abs(fx*ox+fz*oz),s=Math.abs(fx*oz-fz*ox);
    const l=car.length3*.5,w=car.width3*.5,ol=o.length3*.5,ow=o.width3*.5;
    return Math.min(
      l+c*ol+s*ow-Math.abs(dx*fx+dz*fz),
      w+s*ol+c*ow-Math.abs(dx*fz-dz*fx),
      ol+c*l+s*w-Math.abs(dx*ox+dz*oz),
      ow+s*l+c*w-Math.abs(dx*oz-dz*ox));
  }

  // A car changes edges at every junction. Its original spawn line is
  // not authoritative once it has turned onto a ramp.
  function tunnelHeight(car,x,z){
    if(typeof newBayRoads==='undefined'||x<544||x>675||z<142||z>269)return null;
    if(!newBayRoads.routes[car.edge?.roadId]&&!newBayRoads.routes[car.conn?.toEdge?.roadId])return null;
    return newBayRoads.grade(x,z);
  }
  function stepStreetTraffic(car,dt,player){
    const nearby=car._nearBodies;
    if(!nearby.length || car.effect?.brakeFailed || car.effect?.slipT>0){
      stepPolyCar(car,dt,player,car._near);
      car.stuckT = (car.speed || 0) < 0.18 && (car.mode === 'turn' || car._inNode) ? (car.stuckT || 0) + dt : 0;
      return;
    }
    const {x,y,z,yaw,s,edge,dir,mode,conn,connS,next}=car;
    stepPolyCar(car,dt,player,car._near);
    if((x===car.x && z===car.z && yaw===car.yaw) || car._inNode?.signalBroken){
      if (car.mode === 'turn' || car._inNode) car.stuckT = (car.stuckT || 0) + dt;
      return;
    }
    // 前车间距只用于预判。提交转弯和直行位移前再用同帧实际车身检查，含横向车和车尾。
    for(let i=0;i<nearby.length;i++){
      const o=nearby[i];
      if(!o.active || o.drop || Math.abs(o.y-car.y)>1.75)continue;
      const reach=(car.length3+o.length3+car.width3+o.width3)*.5+.04;
      if(dist2(car.x,car.z,o.x,o.z)>reach*reach)continue;
      const depth=bodyDepth(car,car.x,car.z,car.yaw,o);
      const prevDepth=bodyDepth(car,x,z,yaw,o);
      if(depth<=-.025 || depth<=prevDepth)continue;
      const sameLaneAhead = o.mode === 'drive' && mode === 'drive' && o.edge === edge && o.dir === dir && o.s > s;
      // 1. 同边对向直行车辆（窄路/弯道大车会车轻微擦边）：允许平滑错车通过，绝不对头永久僵死
      if(mode==='drive' && o.mode==='drive' && edge===o.edge && dir===-o.dir && Math.cos(yaw-o.yaw)<-0.25 &&
         (depth<0.55 || (car.stuckT||0)>0.6))continue;
      // 2. 已在路口转弯的车被停止线外静止车角擦边卡死（如老城窄路公交右转 vs 等待面包车）：超时后让转弯车清空路口
      if(mode==='turn' && conn && (car.stuckT||0)>1.4 && (o.speed||0)<0.25 &&
         !(o.mode==='drive' && o.edge===conn.toEdge && o.dir===conn.toDir))continue;
      // 3. 通用双向卡死破局：与 leaderGap 使用完全一致的优先级（弯内 > 正在驶离路口 > 持锁 > id大），避免两处决胜不一致导致永久僵持
      if(!sameLaneAhead && (o.speed||0)<0.25 && (car.stuckT||0)>1.8){
        const cPri = (mode === 'turn' ? 8 : 0) + (mode === 'drive' && !next && s < 18 ? 4 : 0) + (car._inNode ? 2 : 0);
        const oPri = (o.mode === 'turn' ? 8 : 0) + (o.mode === 'drive' && !o.next && o.s < 18 ? 4 : 0) + (o._inNode ? 2 : 0);
        if (cPri > oPri || (cPri === oPri && car.id > o.id) || (car.stuckT || 0) > 4.5) continue;
      }
      if(prevDepth>-.025 && (o.speed||0)<.35 && Math.abs(Math.cos(yaw-o.yaw))<.72 &&
         dist2(car.x,car.z,o.x,o.z)>dist2(x,z,o.x,o.z)+.0004 &&
         ((car._inNode && !o._inNode) || (!o._inNode && car.id>o.id)))continue;
      // 同步退回车道或弯道进度，保留已选出口和路口通行权，下一帧从原地起步。
      car.x=x;car.y=y;car.z=z;car.yaw=yaw;car.s=s;
      car.edge=edge;car.dir=car.sign=dir;car.mode=mode;
      car.conn=conn;car.connS=connS;car.next=next||car.next;
      car.speed=0;car.yawRate=0;car.steer=0;car.roll=0;
      car.stuckT=(car.stuckT||0)+dt;
      return;
    }
    // 仅当车辆真正恢复流畅行驶（速度 >= 0.85 且有实质前进）才清零 stuckT，防止 2cm 微蠕动反复重置死锁计时器
    const moved2 = dist2(car.x, car.z, x, z);
    if ((car.speed || 0) >= 0.85 && moved2 > (0.55 * dt) * (0.55 * dt)){
      car.stuckT = 0;
    } else if (car.mode === 'turn' || car._inNode || moved2 < (0.15 * dt) * (0.15 * dt)){
      car.stuckT = (car.stuckT || 0) + dt;
    }
  }

  function leaderGap(car, list){
    const fx = car._fx !== undefined ? car._fx : Math.sin(car.yaw);
    const fz = car._fz !== undefined ? car._fz : Math.cos(car.yaw);
    const inTurn = car.mode === 'turn' && car.conn;
    let best = 999;
    for (let i = 0; i < list.length; i++){
      const o = list[i];
      if (o === car || !o.active) continue;
      if (car.highway && car.loop === o.loop){
        const ds = Math.abs(car.s - o.s);
        const loopLen = car.loop?.total || 0;
        // 机场地面环线存在自交路口：仅同一顺行段内跳过，跨分支交叉仍需 2D 礼让
        if (!car.loop?.airport || ds < 25 || ds > loopLen - 25) continue;
      }
      if (Math.abs((o.y || 0) - (car.y || 0)) > 1.75) continue;
      const dx = o.x - car.x, dz = o.z - car.z;
      if (dx * dx + dz * dz > 19 * 19) continue;
      if (!car.highway && dx*dx+dz*dz < 14*14) car._nearBodies.push(o);
      const a = o.yaw - car.yaw;
      const cosA = Math.cos(a);
      const groundAirport = (car.loop?.airport || o.loop?.airport) && (car.y || 0) < 1.8 && (o.y || 0) < 1.8;
      if ((car.highway || o.highway) && !groundAirport){
        if (cosA < .78) continue;
      } else if (inTurn){
        // 已进入路口转弯的车跟驰目标出口同向车及路口内其他转弯车，忽略停止线外对向等待车；
        // 掉头时 conn.toDir === -car.dir，绝不能跳过目标车道来车！
        const toEdge = car.conn.toEdge, toDir = car.conn.toDir;
        if (o.edge === toEdge && o.dir === -toDir && o.mode === 'drive') continue;
        if (car.conn.turn !== 'U' && o.edge === car.edge && o.dir === -car.dir && o.mode === 'drive') continue;
        if ((car.stuckT || 0) > 1.4 && (o.speed || 0) < 0.25 && !(o.edge === toEdge && o.dir === toDir && o.mode === 'drive')) continue;
        if (cosA < 0.35 && o.mode !== 'turn' && !(o.edge === toEdge && o.dir === toDir)) continue;
      } else {
        // 同一条道路的对向直行车辆各走半幅（含弯道），不互相拦停；不同道路的锐角 Y 岔仍保留碰撞判断
        if (o.mode === 'drive' && car.edge === o.edge && car.dir === -o.dir && cosA < -0.25) continue;
        if (o.mode === 'drive' && cosA < -0.92){
          if (car.edge && o.edge && car.edge.roadId && car.edge.roadId === o.edge.roadId){
            const latCheck = Math.abs(dx * -fz + dz * fx);
            if (latCheck > 0.42 * (car.width3 + o.width3)) continue;
          }
        }
      }
      const fwd = dx * fx + dz * fz;
      const sameStream = !car.highway && !o.highway && o.mode === 'drive' && car.mode === 'drive' && o.edge === car.edge && o.dir === car.dir;
      const minFwd = sameStream ? 0.05 : Math.min(-0.15, -((o.length3 || 3.8) * 0.16));
      if (fwd <= minFwd || fwd > 17) continue;
      const lat = Math.abs(dx * -fz + dz * fx);
      const s = Math.abs(Math.sin(a)), c = Math.abs(cosA);
      const oHalfLat = 0.5 * (c * o.width3 + s * o.length3);
      const oHalfFwd = 0.5 * (c * o.length3 + s * o.width3);
      if (lat > 0.5 * car.width3 + oHalfLat + 0.10) continue;
      const gap = fwd - 0.5 * car.length3 - oHalfFwd;
      if (car.highway || o.highway){
        // 高速合流/匝道汇入优先级：当两车同时落入彼此前方判定区（并排或斜向重叠）时，
        // 严格反对称判定领先者先驶离、后车让行；齐平时主线优先，其次按稳定 id 决胜，杜绝高速路口互锁。
        const oFx = o._fx !== undefined ? o._fx : Math.sin(o.yaw);
        const oFz = o._fz !== undefined ? o._fz : Math.cos(o.yaw);
        const oFwd = -dx * oFx - dz * oFz;
        if (oFwd > -0.25){
          const leadDiff = oFwd - fwd;
          if (leadDiff > 0.15) continue;
          if (leadDiff >= -0.15){
            const cPri = car.highway ? (!car.loop?.local && !car.loop?.airport ? 2 : 1) : 0;
            const oPri = o.highway ? (!o.loop?.local && !o.loop?.airport ? 2 : 1) : 0;
            if (cPri > oPri || (cPri === oPri && car.id > o.id)) continue;
          }
        }
      } else if (!sameStream){
        // 非同车道交叉/汇流/并排破局：
        // 1. 对方已经落在己方车头之后（fwd <= 0.2 且 oFwd > 0.25）时己方先走；
        // 2. 正在驶离路口且前方无目标路口的直行车，绝不因斜岔/邻边停在路口前的车（o.speed < 0.35 && o.next）而卡死；
        // 3. 双方都进入彼此前方或卡死停住时，按严格反对称优先级（弯内 > 正在离路口 > 持锁 > 领先 > id大）放行一方。
        const oFx = o._fx !== undefined ? o._fx : Math.sin(o.yaw);
        const oFz = o._fz !== undefined ? o._fz : Math.cos(o.yaw);
        const oFwd = -dx * oFx - dz * oFz;
        if (fwd <= 0.2 && oFwd > 0.25) continue;
        const carExiting = car.mode === 'drive' && !car.next && car.s < 18;
        const oWaiting = o.mode === 'drive' && !!o.next && !o._inNode && (o.speed || 0) < 0.35;
        if (carExiting && oWaiting && (cosA < -0.25 || gap < 0.5)) continue;
        if (cosA < 0.55 && car._inNode && !o._inNode && (gap > 0.35 || ((car.speed || 0) < 0.35 && (o.speed || 0) < 0.35))) continue;
        if (oFwd > minFwd && (gap > 0.35 || ((car.speed || 0) < 0.35 && (o.speed || 0) < 0.35))){
          const cPri = (car.mode === 'turn' ? 8 : 0) + (carExiting ? 4 : 0) + (car._inNode ? 2 : 0);
          const oPri = (o.mode === 'turn' ? 8 : 0) + (o.mode === 'drive' && !o.next && o.s < 18 ? 4 : 0) + (o._inNode ? 2 : 0);
          if (cPri > oPri) continue;
          if (cPri === oPri){
            if (oFwd > fwd + 0.20) continue;
            if (Math.abs(oFwd - fwd) <= 0.20 && car.id > o.id) continue;
          }
        }
      }
      if (gap < best) best = gap;
    }
    return best;
  }

  // 路口转弯期间也要能刹停，且单帧位移绝不超过剩余净距。
  function turnSpeed(car,dt,desired){
    let gap = car.gap == null ? 999 : car.gap;
    // 礼让剧情/宣传直播车（_storyCar），防止普通城市车流从后方或侧方穿模穿过直播车！
    if (!car.highway && car.y < 1.8 && typeof G !== 'undefined' && G.cars?.length){
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const halfLen = (car.length3 || 4.0) * 0.5;
      for (let si = 0; si < G.cars.length; si++){
        const sc = G.cars[si];
        if (!sc || !sc._storyCar) continue;
        const dx = sc.x / 40 - car.x, dz = sc.y / 40 - car.z;
        if (dx * dx + dz * dz > 225) continue;
        const ahead = dx * fx + dz * fz;
        const side = Math.abs(dx * fz - dz * fx);
        const scYaw = sc.turnYaw ?? (Math.PI / 2 - (sc.dir || 0) * Math.PI / 2);
        const scCos = Math.abs(Math.cos(scYaw - car.yaw)), scSin = Math.abs(Math.sin(scYaw - car.yaw));
        const scLen = (sc.w || 166) / 40, scWid = (sc.h || 72) / 40;
        const scHalfLat = 0.5 * (scCos * scWid + scSin * scLen);
        const scHalfFwd = 0.5 * (scCos * scLen + scSin * scWid);
        if (ahead > 0.2 && side < (car.width3 || 1.7) * 0.5 + scHalfLat + 0.28){
          const gStory = ahead - halfLen - scHalfFwd;
          if (gStory < gap) gap = Math.max(0, gStory);
        }
      }
    }
    let limit = Math.max(0, (gap - .34) * 2.2);
    if (dt > 0) limit = Math.min(limit, Math.max(0, gap - .20) / dt);
    const want = car.speed > desired ? Math.max(desired, car.speed - 13.5 * dt) : Math.min(desired, car.speed + 5.6 * dt);
    return Math.min(want, limit);
  }


  /* =========================================================
     8b. 折线路网车流（事故爆炸绕行 + 解析三次贝塞尔过弯 + 丝滑转向/侧倾）
     ========================================================= */
  function clearHazards(){
    if (!S) return;
    if (S.hazards) S.hazards.length = 0;
    if (S.brokenSignalNodes) S.brokenSignalNodes.length = 0;
    if (S.ambCalls) S.ambCalls.length = 0;
    if (S.fireCalls) S.fireCalls.length = 0;
    if (S.net && S.net.edges){
      for (let i = 0; i < S.net.edges.length; i++){
        S.net.edges[i]._blocked = false;
        S.net.edges[i]._hazards = null;
      }
    }
    if (S.net && S.net.nodes){
      for (let i = 0; i < S.net.nodes.length; i++){
        const n = S.net.nodes[i];
        n._hazard = false;
        n.signalBroken = false;
        n.signalFromRat = false;
        n.signalCause = null;
      }
    }
    if (S.cars){
      let dirtyCars = false;
      for (let i = 0; i < S.cars.length; i++){
        const c = S.cars[i];
        if (!c) continue;
        if (c.effect || c.drop || c.ambJob || c.fireJob || c.fireLeave){
          releaseNode(c);
          c.active = false;
          c.effect = null;
          c.drop = 0;
          c.ambJob = null;
          c.fireJob = null;
          c.fireLeave = null;
          c.speed = 0;
          c.grace = 0;
          if (c.color && c.colorHex != null) c.color.setHex(c.colorHex);
          dirtyCars = true;
        }
      }
      if (dirtyCars && S.meshes) writeCars();
    }
  }

  function breakSignal(x, z, fromRat = true, radius = 15){
    if (!S || !S.net || !S.net.nodes) return 0;
    if (!S.brokenSignalNodes) S.brokenSignalNodes = [];
    const r2 = radius * radius;
    const cause = (typeof Evidence !== 'undefined' && Evidence.active) || null;
    let hit = 0;
    for (let i = 0; i < S.net.nodes.length; i++){
      const n = S.net.nodes[i];
      if (!n.airportSignal && (!n.edges || n.edges.length < 3)) continue;
      if (dist2(n.x, n.z, x, z) > r2) continue;
      if (!n.signalBroken){
        n.signalBroken = true;
        S.brokenSignalNodes.push(n);
      }
      n.signalFromRat = !!(n.signalFromRat || fromRat);
      if (cause && !n.signalCause) n.signalCause = cause;
      hit++;
    }
    return hit;
  }

  function restoreSignal(x, z, radius = 15){
    if (!S || !S.brokenSignalNodes || !S.brokenSignalNodes.length) return 0;
    const r2 = radius * radius;
    let fixed = 0;
    for (let i = S.brokenSignalNodes.length - 1; i >= 0; i--){
      const n = S.brokenSignalNodes[i];
      if (dist2(n.x, n.z, x, z) > r2) continue;
      n.signalBroken = false;
      n.signalFromRat = false;
      n.signalCause = null;
      S.brokenSignalNodes.splice(i, 1);
      fixed++;
    }
    return fixed;
  }

  function markHazard(x, z, r = 5.2, y = 0){
    if (!S || !S.net || !S.net.edges || Math.abs(y) > 2.0) return;
    if (!S.hazards) S.hazards = [];
    let rec = null;
    for (let i = 0; i < S.hazards.length; i++){
      const h = S.hazards[i];
      if (dist2(h.x, h.z, x, z) < 2.8 * 2.8){
        h.r = Math.max(h.r, r);
        rec = h;
        break;
      }
    }
    if (!rec){
      rec = { x, z, r, y };
      S.hazards.push(rec);
    }
    const edges = S.net.edges;
    for (let i = 0; i < edges.length; i++){
      const e = edges[i];
      if (Math.abs((e.y || 0) - y) > 1.6) continue;
      const reach = e.len * 0.5 + rec.r + (e.width || 4) + 2;
      if (dist2(e.midX, e.midZ, x, z) > reach * reach) continue;
      const pF = projectOnLine(e.laneF, x, z);
      const pB = projectOnLine(e.laneB, x, z);
      const thresh = rec.r + (e.width || 4) * 0.42;
      if ((pF && pF.dist <= thresh) || (pB && pB.dist <= thresh)){
        e._blocked = true;
        if (!e._hazards) e._hazards = [];
        let found = false;
        for (let k = 0; k < e._hazards.length; k++){
          if (e._hazards[k].ref === rec){
            e._hazards[k].r = rec.r;
            found = true;
            break;
          }
        }
        if (!found){
          e._hazards.push({
            ref: rec, x, z, r: rec.r,
            sF: pF ? pF.t : e.laneF.total * 0.5,
            sB: pB ? pB.t : e.laneB.total * 0.5
          });
        }
      }
    }
    const nodes = S.net.nodes;
    if (nodes){
      for (let i = 0; i < nodes.length; i++){
        const n = nodes[i];
        const nr = rec.r + (n.clearR || 3.0) * 0.55;
        if (dist2(n.x, n.z, x, z) <= nr * nr) n._hazard = true;
      }
    }
    // 已规划进入事故路段的车辆立刻重新选路
    for (let i = 0; i < STREET_CARS; i++){
      const c = S.cars[i];
      if (!c || !c.active || c.highway || c.mode !== 'drive') continue;
      if (c.next && (c.next.edge._blocked || (c.dir > 0 ? c.edge.b : c.edge.a)._hazard || (c.next.dir > 0 ? c.next.edge.b : c.next.edge.a)._hazard)){
        c.next = null;
      }
    }
  }

  function hazardAheadOnLane(edge, dir, s, carLen = 3.8){
    const hs = edge._hazards;
    if (!hs || !hs.length) return null;
    const halfLen = (carLen || 3.8) * 0.5;
    let best = null, bestDist = Infinity;
    for (let i = 0; i < hs.length; i++){
      const h = hs[i];
      const hsPos = dir > 0 ? h.sF : h.sB;
      const distAhead = hsPos - h.r - halfLen - s;
      // 尚未越过事故区且前方即将进入
      if (hsPos + h.r * 0.4 > s && distAhead < 20 && distAhead < bestDist){
        bestDist = distAhead;
        best = { dist: distAhead, stopS: Math.max(0.4, hsPos - h.r - halfLen - 0.8), r: h.r, x: h.x, z: h.z };
      }
    }
    return best;
  }

  function makeMidEdgeUturn(car, maxForward = 3.6){
    const edge = car.edge, dir = car.dir;
    const fromLane = laneOf(edge, dir);
    const toLane = laneOf(edge, -dir);
    const p0 = polyAt(fromLane.pts, fromLane.cum, car.s, _pA);
    const oppS = clamp(toLane.total - car.s, 0.4, Math.max(0.4, toLane.total - 0.4));
    const p3 = polyAt(toLane.pts, toLane.cum, oppS, _pB);
    const chord = dist(p0.x, p0.z, p3.x, p3.z);
    const h = clamp(Math.min(chord * 1.15, maxForward), 1.0, 3.6);
    const x1 = p0.x + p0.dx * h, z1 = p0.z + p0.dz * h;
    const x2 = p3.x - p3.dx * h, z2 = p3.z - p3.dz * h;
    const lut = car._turnLut || (car._turnLut = new Float32Array(9));
    lut[0] = 0;
    let px = p0.x, pz = p0.z, total = 0;
    for (let i = 1; i <= 8; i++){
      const u = i * 0.125, m = 1 - u, m2 = m * m, u2 = u * u;
      const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
      const nx = b0 * p0.x + b1 * x1 + b2 * x2 + b3 * p3.x;
      const nz = b0 * p0.z + b1 * z1 + b2 * z2 + b3 * p3.z;
      total += Math.hypot(nx - px, nz - pz);
      lut[i] = total;
      px = nx; pz = nz;
    }
    const conn = car._conn || (car._conn = {});
    conn.x0 = p0.x; conn.z0 = p0.z;
    conn.x1 = x1; conn.z1 = z1;
    conn.x2 = x2; conn.z2 = z2;
    conn.x3 = p3.x; conn.z3 = p3.z;
    conn.lut = lut; conn.total = Math.max(0.5, total);
    conn.toEdge = edge; conn.toDir = -dir;
    conn.trimOut = oppS;
    conn.y0 = p0.y; conn.y1 = p3.y;
    conn.turn = 'U';
    conn.maxSpeed = clamp(Math.min(Math.sqrt(total * 2.0), 1.25 * total / PI), 1.5, 3.6);
    releaseNode(car);
    car.mode = 'turn';
    car.fromY = edgeY(edge);
    car.toY = edgeY(edge);
    car.conn = conn;
    car.connS = 0;
    car.next = null;
    car.stuckT = 0;
  }

  function isFireTargetEdge(e, job){
    if (!e || !job) return false;
    if (e === job.targetEdge) return true;
    if (e._hazards && e._hazards.some(h => dist2(h.x, h.z, job.tx, job.tz) < 12 * 12)) return true;
    const reach = (e.len || 0) * 0.5 + 12;
    return dist2(e.midX, e.midZ, job.tx, job.tz) <= reach * reach;
  }

  const _turnOpts = [];
  function chooseNextPoly(car, player){
    const edge = car.edge, dir = car.dir;
    const node = dir > 0 ? edge.b : edge.a;
    const lane = laneOf(edge, dir);
    const ip = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pA);
    const inX = ip.dx, inZ = ip.dz;
    const phase = S.planPhase || 'day';
    const phaseTbl = PHASE_DENSITY[phase] || PHASE_DENSITY.day;
    let toPx = 0, toPz = 0, useNearBias = false, ambBias = false;
    const fireEnroute = !!(car.fireJob && car.fireJob.state === 'enroute');
    const ambEnroute = !!(car.ambJob && car.ambJob.state === 'enroute');
    let chosenEdge = edge, chosenDir = -dir, chosenTurn = 'U', chosenAng = PI;
    let routePicked = false;
    const activeRoute = fireEnroute ? car.fireJob : (ambEnroute ? car.ambJob : null);
    if (activeRoute && activeRoute.nextMap && activeRoute.nextMap.has(node.id)){
      const planned = activeRoute.nextMap.get(node.id);
      if (planned && planned.edge && (planned.dir > 0 ? planned.edge.a === node : planned.edge.b === node) &&
          laneClearance(planned.edge) >= car.width3 * 1.062 + .064 &&
          (!planned.edge._blocked || (fireEnroute && isFireTargetEdge(planned.edge, car.fireJob)))){
        chosenEdge = planned.edge;
        chosenDir = planned.dir;
        if (chosenEdge === edge && chosenDir === -dir){
          chosenTurn = 'U'; chosenAng = PI;
        } else {
          const ol = laneOf(chosenEdge, chosenDir);
          const op = polyAt(ol.pts, ol.cum, 0.02, _pB);
          const cross = inX * op.dz - inZ * op.dx;
          const dot = inX * op.dx + inZ * op.dz;
          chosenAng = Math.atan2(cross, dot);
          chosenTurn = Math.abs(chosenAng) < 0.42 ? 'S' : (cross > 0 ? 'R' : 'L');
        }
        routePicked = true;
      }
    }
    if (!routePicked){
      if (fireEnroute){
        toPx = car.fireJob.tx - node.x;
        toPz = car.fireJob.tz - node.z;
        const d2 = toPx * toPx + toPz * toPz;
        if (d2 > 1){
          const inv = 1 / Math.sqrt(d2);
          toPx *= inv; toPz *= inv;
          ambBias = true;
        }
      } else if (car.ambJob && car.ambJob.state === 'enroute'){
        toPx = car.ambJob.tx - node.x;
        toPz = car.ambJob.tz - node.z;
        const d2 = toPx * toPx + toPz * toPz;
        if (d2 > 1){
          const inv = 1 / Math.sqrt(d2);
          toPx *= inv; toPz *= inv;
          ambBias = true;
        }
      } else if (player){
        toPx = player.x - node.x;
        toPz = player.z - node.z;
        const d2 = toPx * toPx + toPz * toPz;
        if (d2 > 42 * 42 && d2 < 195 * 195){
          const inv = 1 / Math.sqrt(d2);
          toPx *= inv; toPz *= inv;
          useNearBias = true;
        }
      }
      let optCount = 0, wSum = 0;
      const allowHazardNode = fireEnroute && dist2(node.x, node.z, car.fireJob.tx, car.fireJob.tz) < 24 * 24;
      if (!node._hazard || allowHazardNode){
        for (let i = 0; i < node.edges.length; i++){
          const e = node.edges[i];
          if (e.roadId==='bay-park'&&!activeRoute)continue;
          if (e === edge || (e._blocked && !(fireEnroute && isFireTargetEdge(e, car.fireJob))) ||
              laneClearance(e) < car.width3 * 1.062 + .064) continue;
          let od = 0;
          if (e.a === node) od = 1;
          else if (e.b === node) od = -1;
          else continue;
          const farNode = od > 0 ? e.b : e.a;
          // 绝不拐进 2.5m–7m 的断头短支路（否则只能立刻掉头反冲回四岔路口）
          if (farNode.edges.length <= 1 && e.len < 7.5) continue;
          const ol = laneOf(e, od);
          const op = polyAt(ol.pts, ol.cum, 0.02, _pB);
          const cross = inX * op.dz - inZ * op.dx;
          const dot = inX * op.dx + inZ * op.dz;
          const ang = Math.atan2(cross, dot);
          const turn = Math.abs(ang) < 0.42 ? 'S' : (cross > 0 ? 'R' : 'L');
          let w = turn === 'S' ? 0.56 : (turn === 'R' ? 0.25 : 0.19);
          w *= (ROAD_CLASS_INFO[e.cls] || ROAD_CLASS_INFO.street).weight;
          // 提前一跳规避：若该边终点路口是事故点或出口全被事故封死，大幅降权实现提前绕路
          const ownTarget = fireEnroute && isFireTargetEdge(e, car.fireJob);
          if (!ownTarget){
            if (farNode._hazard){
              w *= 0.04;
            } else if (farNode.edges.length > 1){
              let openNext = 0;
              for (let k = 0; k < farNode.edges.length; k++){
                const ne = farNode.edges[k];
                if (ne !== e && !ne._blocked) openNext++;
              }
              if (openNext === 0) w *= 0.06;
            }
          }
          // 温和的高峰片区偏好（不强制锁死或掉头，车流始终自由随机行驶）
          const dk = normDensityKind(e.dkind);
          const pd = phaseTbl[dk] || 1;
          w *= 0.72 + 0.14 * pd;
          // 中距离环带轻度偏向朝向玩家区域的出口，自然提升玩家周边遇车概率
          if (ambBias){
            // 出车赶往现场的应急车辆在路口优先拐向目标方向
            const align = op.dx * toPx + op.dz * toPz;
            w *= 0.15 + 7.5 * Math.max(0, align);
            if (ownTarget) w *= 4.0;
          } else if (useNearBias){
            const align = op.dx * toPx + op.dz * toPz;
            w *= 1.15 + 0.45 * align;
          }
          if (w < 0.02) w = 0.02;
          let slot = _turnOpts[optCount];
          if (!slot) slot = _turnOpts[optCount] = { edge: null, dir: 1, turn: 'S', ang: 0, w: 0 };
          slot.edge = e; slot.dir = od; slot.turn = turn; slot.ang = ang; slot.w = w;
          optCount++;
          wSum += w;
        }
      }
      if (optCount > 0){
        let r = S.rng() * wSum;
        let pickIdx = optCount - 1;
        for (let i = 0; i < optCount; i++){
          r -= _turnOpts[i].w;
          if (r <= 0){ pickIdx = i; break; }
        }
        const c = _turnOpts[pickIdx];
        chosenEdge = c.edge; chosenDir = c.dir; chosenTurn = c.turn; chosenAng = c.ang;
      }
    }
    const nextLane = laneOf(chosenEdge, chosenDir);
    let trimIn = 0, trimOut = 0;
    if (node.airportSignal && chosenTurn !== 'S'){
      trimIn = trimOut = Math.min(4.25, lane.total * .25, nextLane.total * .25);
    } else if (chosenTurn === 'U'){
      trimIn = trimOut = Math.min(1.5, lane.total * .22);
    } else if (chosenTurn !== 'S'){
      const wAvg = ((edge.width || 4) + (chosenEdge.width || 4)) * 0.5;
      const maxTrim = Math.max(1.5, (node.clearR || 3.85) - 0.72);
      // 紧凑转向起止点，确保出弯车身在到达对向停车线 clearR 之前已完全摆正，不扫刮等待车
      const baseTrim = chosenTurn === 'R' ? Math.max(1.65, wAvg * 0.46) : Math.max(1.95, wAvg * 0.52);
      trimIn = Math.min(baseTrim, maxTrim, lane.total * 0.36);
      trimOut = Math.min(baseTrim, maxTrim, nextLane.total * 0.36);
    } else {
      const tS = Math.min(1.25, lane.total * 0.20, nextLane.total * 0.20);
      trimIn = tS; trimOut = tS;
    }
    const res = car._nextBuf || (car._nextBuf = { edge: null, dir: 1, turn: 'S', ang: 0, trim: 0, trimOut: 0 });
    res.edge = chosenEdge; res.dir = chosenDir; res.turn = chosenTurn; res.ang = chosenAng;
    res.trim = trimIn; res.trimOut = trimOut;
    return res;
  }

  function signalGreenPoly(node, edge, dir){
    if (edge.cls === 'highway' || edge.cls === 'expressway') return true;
    if (!node.edges || node.edges.length <= 2) return true;
    const lane = laneOf(edge, dir);
    const p = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pC);
    const ns = Math.abs(p.dz) >= Math.abs(p.dx);
    const hotRush = S.planRush && node.edges.some(e => e._hot);
    return RoadSignals.green(S.simTime, node, ns, hotRush);
  }

  function evalBezierTurn(conn, s, out){
    const lut = conn.lut;
    const clamped = clamp(s, 0, conn.total);
    let idx = 0;
    while (idx < 7 && lut[idx + 1] < clamped) idx++;
    const segLen = lut[idx + 1] - lut[idx];
    const frac = segLen > 1e-5 ? (clamped - lut[idx]) / segLen : 0;
    const u = (idx + frac) * 0.125;
    const m = 1 - u, m2 = m * m, u2 = u * u;
    const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
    out.x = b0 * conn.x0 + b1 * conn.x1 + b2 * conn.x2 + b3 * conn.x3;
    out.z = b0 * conn.z0 + b1 * conn.z1 + b2 * conn.z2 + b3 * conn.z3;
    const dx = 3 * m2 * (conn.x1 - conn.x0) + 6 * m * u * (conn.x2 - conn.x1) + 3 * u2 * (conn.x3 - conn.x2);
    const dz = 3 * m2 * (conn.z1 - conn.z0) + 6 * m * u * (conn.z2 - conn.z1) + 3 * u2 * (conn.z3 - conn.z2);
    const l = Math.hypot(dx, dz) || 1;
    out.dx = dx / l; out.dz = dz / l;
    out.yaw = Math.atan2(out.dx, out.dz);
    return out;
  }

  function makeConnectorPoly(car, next){
    const edge = car.edge, dir = car.dir;
    const trimIn = next.trim || 0;
    const trimOut = next.trimOut != null ? next.trimOut : trimIn;
    const fromLane = laneOf(edge, dir);
    const p0 = polyAt(fromLane.pts, fromLane.cum, Math.max(0, fromLane.total - trimIn), _pA);
    const toLane = laneOf(next.edge, next.dir);
    const p3 = polyAt(toLane.pts, toLane.cum, Math.min(toLane.total, trimOut), _pB);
    const dx = p3.x - p0.x, dz = p3.z - p0.z;
    const chord = Math.hypot(dx, dz);
    if (chord < 0.08 && next.turn !== 'U'){
      car.edge = next.edge;
      car.dir = next.dir;
      car.sign = next.dir;
      car.s = trimOut;
      car.mode = 'drive';
      car.next = null;
      return;
    }
    let h0, h3;
    if (next.turn === 'U'){
      // 紧凑前探掉头弧线，严格落在路口净空半径内不扫撞横街等待车
      const h = clamp(chord * 0.86, 1.35, 2.35);
      h0 = h; h3 = h;
    } else {
      const det = p0.dx * p3.dz - p0.dz * p3.dx;
      let solved = false;
      if (Math.abs(det) > 0.16){
        const s0 = (dx * p3.dz - dz * p3.dx) / det;
        const s3 = (p0.dx * dz - p0.dz * dx) / det;
        if (s0 > 0.32 && s3 > 0.32 && s0 < chord * 2.2 && s3 < chord * 2.2){
          // 右转略前倾收弯、出弯更早摆正车身；长车拐进窄路时进一步提早摆正，减少前悬扫刮对向等待车
          const longTight = (car.length3 || 3.8) > 5.2 && (next.edge?.width || 4) <= 3.5;
          const k0 = next.turn === 'R' ? (longTight ? 0.44 : 0.50) : 0.58;
          const k3 = next.turn === 'R' ? (longTight ? 0.76 : 0.68) : (longTight ? 0.66 : 0.58);
          h0 = clamp(s0 * k0, 0.32, chord * 0.62);
          h3 = clamp(s3 * k3, 0.38, chord * 0.76);
          solved = true;
        }
      }
      if (!solved){
        const h = clamp(chord * 0.42, 0.32, 4.4);
        h0 = h; h3 = h;
      }
    }
    const x1 = p0.x + p0.dx * h0, z1 = p0.z + p0.dz * h0;
    const x2 = p3.x - p3.dx * h3, z2 = p3.z - p3.dz * h3;
    const lut = car._turnLut || (car._turnLut = new Float32Array(9));
    lut[0] = 0;
    let px = p0.x, pz = p0.z, total = 0;
    for (let i = 1; i <= 8; i++){
      const u = i * 0.125, m = 1 - u, m2 = m * m, u2 = u * u;
      const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
      const nx = b0 * p0.x + b1 * x1 + b2 * x2 + b3 * p3.x;
      const nz = b0 * p0.z + b1 * z1 + b2 * z2 + b3 * p3.z;
      total += Math.hypot(nx - px, nz - pz);
      lut[i] = total;
      px = nx; pz = nz;
    }
    if (total < 0.18){
      car.edge = next.edge;
      car.dir = next.dir;
      car.sign = next.dir;
      car.s = trimOut;
      car.mode = 'drive';
      car.next = null;
      return;
    }
    const conn = car._conn || (car._conn = {});
    conn.x0 = p0.x; conn.z0 = p0.z;
    conn.x1 = x1; conn.z1 = z1;
    conn.x2 = x2; conn.z2 = z2;
    conn.x3 = p3.x; conn.z3 = p3.z;
    conn.lut = lut; conn.total = total;
    conn.toEdge = next.edge; conn.toDir = next.dir;
    conn.trimOut = trimOut;
    conn.y0 = p0.y; conn.y1 = p3.y;
    conn.turn = next.turn;
    const turnAngle = next.turn === 'U' ? PI : Math.abs(angleDiff(p0.yaw, p3.yaw));
    // 按弯道弧长与真实最大角速度（~1.25 rad/s）限速，窄街急弯柔和慢过、宽路大弯顺畅通过
    const maxByOmega = turnAngle > 0.15 ? (1.25 * total / turnAngle) : car.cruise;
    conn.maxSpeed = next.turn === 'S' ? Math.min(car.cruise, maxByOmega) :
      (next.turn === 'U' ? clamp(Math.min(Math.sqrt(total * 2.1), maxByOmega), 1.4, 4.0) :
        clamp(Math.min(Math.sqrt(total * 3.4), maxByOmega), 1.6, Math.min(car.cruise * 0.80, 7.6)));
    car.mode = 'turn';
    car.fromY = edgeY(edge);
    car.toY = edgeY(next.edge);
    car.conn = conn;
    car.connS = 0;
    car.s = Math.max(0, fromLane.total - trimIn);
  }

  function updateSteerAndRoll(car, prevYaw, dt, near){
    if (!near || dt <= 0){
      car.yawRate = 0; car.steer = 0; car.roll = 0;
      return;
    }
    const rawRate = clamp(angleDiff(prevYaw, car.yaw) / dt, -2.8, 2.8);
    const k = Math.min(1, dt * 10);
    const rate = car.yawRate = lerp(car.yawRate || 0, Math.abs(rawRate) < 0.03 ? 0 : rawRate, k);
    const v = car.speed || 0;
    const effRate = Math.abs(rate) < 0.035 ? 0 : rate;
    const targetSteer = v > 0.25 && effRate ? clamp(Math.atan(effRate * 2.35 / Math.max(v, 2.2)), -0.44, 0.44) : 0;
    car.steer = lerp(car.steer || 0, targetSteer, Math.min(1, dt * 12));
    const targetRoll = effRate ? clamp(effRate * Math.min(v, 14) * 0.0056, -0.068, 0.068) : 0;
    car.roll = lerp(car.roll || 0, targetRoll, Math.min(1, dt * 9));
  }

  function stepPolyCar(car, dt, player, near){
    if (!car.active || car.highway) return;
    const prevYaw = car.yaw;
    if (car.mode === 'turn' && car.conn){
      const conn = car.conn;
      const targetTurn = conn.maxSpeed * (S.wf || 1);
      let speed = turnSpeed(car, dt, Math.max(1.2, targetTurn));
      if ((car.stuckT || 0) > 2.2 && (car.gap == null || car.gap > 0.35)) speed = Math.max(speed, 1.15);
      car.connS += speed * dt;
      if (car.connS >= conn.total){
        const over = car.connS - conn.total;
        car.edge = conn.toEdge;
        car.dir = conn.toDir;
        car.sign = conn.toDir;
        const nextLane = laneOf(car.edge, car.dir);
        car.s = Math.min(nextLane.total, conn.trimOut + over);
        car.mode = 'drive';
        car.conn = null;
        car.next = null;
        car.speed = Math.min(car.cruise, speed);
        const p = lanePos(car.edge, car.dir, car.s, _pA);
        car.x = p.x; car.z = p.z;
        car.y = STREET_Y + (p.y != null ? p.y : edgeY(car.edge));
        car.yaw = angleLerp(car.yaw, p.yaw, Math.min(1, dt * 24));
      } else {
        const p = evalBezierTurn(conn, car.connS, _pA);
        car.x = p.x; car.z = p.z;
        const frac = clamp(car.connS / conn.total, 0, 1);
        const yy = (conn.y0 != null && conn.y1 != null) ? lerp(conn.y0, conn.y1, frac) : lerp(car.fromY || 0, car.toY || 0, frac);
        car.y = STREET_Y + yy;
        // C1 解析切线严格无滞后，避免出弯斜角扫刮对向等待车
        car.yaw = frac > 0.12 ? p.yaw : angleLerp(car.yaw, p.yaw, Math.min(1, dt * 36));
        car.speed = speed;
      }
      const turnLat = car.effect?.latOff || 0;
      if (turnLat){
        car.x += Math.cos(car.yaw) * turnLat;
        car.z -= Math.sin(car.yaw) * turnLat;
      }
      updateSteerAndRoll(car, prevYaw, dt, near);
      return;
    }

    if (car._inNode && hasExitedNode(car, car._inNode)){
      releaseNode(car);
    }

    const clearSight = (ax, az, bx, bz) => {
      const steps = Math.max(2, Math.ceil(dist(ax, az, bx, bz) / 1.5));
      for (let k = 1; k < steps; k++){
        const u = k / steps;
        const b = S.city?.buildingAt?.(Math.floor(ax + (bx - ax) * u), Math.floor(az + (bz - az) * u));
        if (b && !(typeof CITYBREACH !== 'undefined' && CITYBREACH.ruined?.(b.id))) return false;
      }
      return true;
    };

    // 救护车调度状态：使用完全正常的道路车流逻辑行驶，到达同高且视线无遮挡的晕倒路人附近时平稳刹停施救，随后重新并入车流驶离。
    let emergencyStopping = false;
    if (car.ambJob){
      const job = car.ambJob;
      if (car.effect?.crashed){
        if (job.state !== 'crashed'){
          job.state = 'crashed';
          if (typeof addText === 'function') addText(car.x * 40, car.z * 40 - 64, '救护车出事故了！救不了人了！', '#ff8e66', 16);
        }
      } else if (job.state === 'enroute'){
        const dTo = dist(car.x, car.z, job.tx, job.tz);
        const sameLevel = Math.abs((car.y || 0) - (job.base || 0)) < 2.2;
        if (sameLevel && dTo < job.minD) job.minD = dTo;
        if (sameLevel && !car.effect?.slipT && (dTo < 7.5 || (job.minD < 11.5 && dTo > job.minD + 0.35)) &&
            clearSight(car.x, car.z, job.tx, job.tz)){
          job.state = 'treating';
          job.stopT = 0;
          if (typeof sfx !== 'undefined' && sfx.horn) sfx.horn();
          if (typeof addText === 'function') addText(car.x * 40, car.z * 40 - 52, '救护车到了，让一让！', '#9fd8ff', 15);
        } else if (typeof G !== 'undefined' && G.t - job.born > 36){
          car.ambJob = null;
        }
      } else if (job.state === 'treating'){
        if (car.speed > 0.35){
          emergencyStopping = true;
        } else {
          car.speed = 0;
          job.stopT += dt;
          if (job.stopT >= 2.2 && !job.helped){
            job.helped = true;
            const v = job.victim;
            if (v && !v.dead && (v.state === 'poopFaint' || v.state === 'poopBuried')){
              v.poopCoat = 0; v.headBuried = false; v.poopHits = 0; v.headPoopHits = 0;
              v.poopWillFaint = false; v.state = 'walk'; v.t = 0; v.fear = 0.2;
              v.bubble = { txt: '谢谢医生，差点被熏死了……', life: 2.6, max: 2.6 };
              if (typeof addText === 'function') addText(v.x, v.y - 42, '急救醒过来了！', '#9cf0b8', 16);
            } else if (typeof addText === 'function'){
              addText(car.x * 40, car.z * 40 - 48, '人呢？白跑一趟！', '#d8d0b8', 13);
            }
          }
          if (job.stopT >= 4.2) car.ambJob = null;
          updateSteerAndRoll(car, prevYaw, dt, near);
          return;
        }
      }
    }

    // 消防车调度状态：完全复用普通道路车流逻辑，沿路网正向驶抵火场、平稳停靠后高压水炮灭火（不隔楼穿墙喷水），随后正向驶离或沿马路掉头并入车流。
    if (car.fireJob){
      const job = car.fireJob;
      if (car.effect?.crashed){
        if (job.state !== 'crashed'){
          job.state = 'crashed';
          job.spraying = false;
          if (job.onCrash) job.onCrash(car);
          if (typeof addText === 'function') addText(car.x * 40, car.z * 40 - 64, '消防车出事故了！没法灭火了！', '#ff8e66', 16);
        }
      } else if (job.state === 'enroute'){
        const dTo = dist(car.x, car.z, job.tx, job.tz);
        if (dTo < job.minD) job.minD = dTo;
        if (car.speed < 0.35) job.stuckT = (job.stuckT || 0) + dt;
        else job.stuckT = 0;
        const onTarget = car.edge === job.targetEdge;
        const passedClosest = job.minD < 12.5 && dTo > job.minD + 0.25;
        const closeEnough = dTo <= 7.8 || (onTarget && dTo <= 9.6) || (dTo <= 12.2 && (car.speed < 0.9 || passedClosest));
        if (!car.effect?.slipT && closeEnough && Math.abs(car.y - (job.base || 0)) < 3.2 &&
            clearSight(car.x, car.z, job.tx, job.tz)){
          job.state = 'spraying';
          job.sprayT = 0;
          job.spraying = false;
          if (typeof sfx !== 'undefined' && sfx.horn) sfx.horn();
          if (typeof addText === 'function') addText(car.x * 40, car.z * 40 - 52, '消防车到位，开始高压灭火！', '#8ee6ff', 15);
        } else if ((typeof G !== 'undefined' && G.t - job.born > 42) || job.stuckT > 12){
          job.state = 'timeout';
          job.spraying = false;
          if (job.onCrash) job.onCrash(car);
          car.fireJob = null;
        }
      } else if (job.state === 'spraying'){
        if (car.effect?.slipT > 0){
          job.spraying = false;
          job.state = 'crashed';
          if (job.onCrash) job.onCrash(car);
        } else if (car.speed > 0.35 && job.sprayT === 0){
          emergencyStopping = true;
        } else {
          car.speed = 0;
          job.sprayT += dt;
          job.spraying = job.sprayT >= 0.25 && job.sprayT < 5.5;
          if (job.sprayT >= 1.3 && !job.wet){
            job.wet = true;
            if (typeof TideFire !== 'undefined' && TideFire.douse){
              TideFire.douse(job.tx, job.base || 0, job.tz, 2.8, 'street');
            }
          }
          if (job.sprayT >= 4.0 && !job.safe){
            job.safe = true;
            if (typeof TideFire !== 'undefined' && TideFire.douse){
              TideFire.douse(job.tx, job.base || 0, job.tz, 5.4, 'street');
            }
          }
          if (job.sprayT >= 5.5){
            job.spraying = false;
            job.state = 'done';
            if (job.onDone) job.onDone(car);
            car.fireJob = null;
            car.fireLeave = { tx: job.tx, tz: job.tz, until: (typeof G !== 'undefined' ? (G.t || 0) : 0) + 35 };
          } else {
            updateSteerAndRoll(car, prevYaw, dt, near);
            return;
          }
        }
      }
    }

    const edge = car.edge;
    const dir = car.dir;
    const lane = laneOf(edge, dir);
    let target = car.cruise * (S.wf || 1);
    if (S.planRush && edge._hot) target *= 0.78;
    if (car.fireJob && car.fireJob.state === 'enroute'){
      const dFire = dist(car.x, car.z, car.fireJob.tx, car.fireJob.tz);
      if (dFire < 18){
        const approachV = Math.max(1.8, (dFire - 6.5) * 0.85);
        if (approachV < target) target = approachV;
      }
    }
    const rem = lane.total - car.s;

    // 路面前方有车祸爆炸焦痕/事故点/脱轨列车：提前减速并平稳掉头绕路，不碾压也不死等
    const haz = edge._hazards ? hazardAheadOnLane(edge, dir, car.s, car.length3) : null;
    let stopS = null;
    const ownFireHaz = !!(haz && car.fireJob && car.fireJob.state === 'enroute' &&
      dist2(haz.x, haz.z, car.fireJob.tx, car.fireJob.tz) < 12 * 12);
    const checkOppBusy = () => {
      const oppLane = laneOf(edge, -dir);
      const oppS = oppLane ? oppLane.total - car.s : 0;
      const gcx = Math.floor(car.x / 20), gcz = Math.floor(car.z / 20);
      for (let ix = gcx - 1; ix <= gcx + 1; ix++){
        const row = (ix + 2048) * 4096;
        for (let iz = gcz - 1; iz <= gcz + 1; iz++){
          const list = _gapGrid.get(row + (iz + 2048));
          if (!list) continue;
          for (let k = 0; k < list.length; k++){
            const o = list[k];
            if (o === car || !o.active || o.highway) continue;
            if (Math.abs((o.y || 0) - (car.y || 0)) > 1.75) continue;
            const d2 = dist2(o.x, o.z, car.x, car.z);
            if (o.edge === edge && o.dir === -dir && d2 < 16 * 16){
              const dsOpp = o.s - oppS;
              if (dsOpp > -14 && dsOpp < 6.5 && (dsOpp > -5.5 || (o.speed || 0) > 0.5)) return true;
            }
            if (o.mode === 'turn' && o.conn && o.conn.toEdge === edge && o.conn.toDir === -dir && d2 < 11 * 11) return true;
          }
        }
      }
      return false;
    };
    const canMidUturn = (car.length3 || 3.8) <= 5.2 || laneClearance(edge) >= 2.0;
    if (haz){
      if (!ownFireHaz && haz.dist <= 13 && haz.dist > 7.5){
        target = Math.min(target, Math.max(2.6, (haz.dist - 5.5) * 1.1));
      }
      if (!ownFireHaz && canMidUturn && haz.dist <= 7.5 && haz.dist >= 0.1 && car.s > 0.6 && lane.total - car.s > 0.8){
        // 确认对向车道足够空旷后平滑掉头绕行，且掉头弧线前探不超过事故距离
        if (!checkOppBusy()){
          makeMidEdgeUturn(car, Math.max(1.1, Math.min(3.2, haz.dist + 0.75)));
          car.fireLeave = null;
          updateSteerAndRoll(car, prevYaw, dt, near);
          return;
        }
      }
      stopS = Math.min(stopS ?? Infinity, car.s <= haz.stopS + 0.35 ? haz.stopS : car.s);
    } else if (car.fireLeave){
      const nowT = typeof G !== 'undefined' ? (G.t || 0) : 0;
      const dxL = car.fireLeave.tx - car.x, dzL = car.fireLeave.tz - car.z;
      const dL2 = dxL * dxL + dzL * dzL;
      if (nowT > car.fireLeave.until || dL2 > 15 * 15){
        car.fireLeave = null;
      } else if (canMidUturn && car.gap != null && car.gap < 3.4 && car.s > 0.6 && lane.total - car.s > 0.8){
        const dL = Math.sqrt(dL2) || 1;
        const fx = car._fx ?? Math.sin(car.yaw), fz = car._fz ?? Math.cos(car.yaw);
        if ((fx * dxL + fz * dzL) > 0.45 * dL && dL < 12 && !checkOppBusy()){
          makeMidEdgeUturn(car, Math.max(1.4, Math.min(2.6, car.gap + 0.6)));
          car.fireLeave = null;
          updateSteerAndRoll(car, prevYaw, dt, near);
          return;
        }
      }
    }

    if (!car.next && rem < 16) car.next = chooseNextPoly(car, player);

    const node = dir > 0 ? edge.b : edge.a;
    const isJunction = node.edges && node.edges.length >= 3;
    const emergencyEnroute = !!((car.fireJob && car.fireJob.state === 'enroute') || (car.ambJob && car.ambJob.state === 'enroute'));
    let junctionBlocked = false;
    if (car.next && node.airportSignal){
      const p = polyAt(lane.pts, lane.cum, lane.total, _pB);
      const gap = airportStop(car, node, Math.abs(p.dz) > Math.abs(p.dx) ? 'y' : 'x', rem, dt);
      if (isFinite(gap)) stopS = Math.min(stopS ?? Infinity, car.s + gap);
    } else if (car.next && (isJunction || car.next.turn === 'U')){
      const rawClearR = node.clearR || 4.45;
      const clearR = Math.min(rawClearR, Math.max((node.crossR || 1.8) + 0.4, lane.total * 0.35));
      const trim = car.next.trim || 0;
      const lineS = Math.min(lane.total - trim - 0.12, Math.max(0.25, lane.total - clearR - (car.length3 || 3.8) * 0.5));
      // 尚未认领路口：无论所在位置如何，都必须通过信号灯与路口互斥检查，绝不无锁强闯路口
      if (car._inNode !== node){
        const red = isJunction && !emergencyEnroute && !signalGreenPoly(node, edge, dir);
        const inYaw = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pB).yaw;
        if (red || !canEnterNode(car, node, car.next, inYaw)){
          junctionBlocked = true;
          stopS = Math.min(stopS ?? Infinity, car.s <= lineS + 0.35 ? lineS : car.s);
          // 长时间绿灯却因所选出口受堵停在路口前，重新择路换一条畅通出口，避免一条堵死拖垮整条街
          if (!red && car.speed < 0.25){
            car._jWait = (car._jWait || 0) + dt;
            if (car._jWait > 6.0 && node.edges.length >= 3 && !car.fireJob && !car.ambJob){
              car._jWait = 0;
              car.next = null;
            }
          } else {
            car._jWait = 0;
          }
        } else if (car.s >= lineS - Math.max(0.95, car.speed * dt + 0.4) && (car.gap == null || car.gap > 1.1)){
          car._jWait = 0;
          claimNode(car, node, car.next.turn, inYaw);
        }
      }
    } else if (car.next && node.edges && node.edges.length === 2){
      // 2-边衔接节点（如老城外缘 2.5m 短接缝或 2.9m 衔接段）：若前方紧邻短段+真路口，提前在此节点外等待
      const nl = laneOf(car.next.edge, car.next.dir);
      if (nl.total < (car.length3 || 3.8) + 4.5 && !exitLaneClear(car, car.next)){
        const trim = car.next.trim || 0;
        const seamStop = Math.min(lane.total - trim - 0.15, Math.max(0.25, lane.total - (car.length3 || 3.8) * 0.5 - 1.1));
        junctionBlocked = true;
        stopS = Math.min(stopS ?? Infinity, car.s <= seamStop + 0.35 ? seamStop : car.s);
      }
    }

    if (car.next && car.next.turn !== 'S'){
      const distToTurn = Math.max(0, rem - (car.next.trim || 0));
      if (distToTurn < 12){
        const cornerV = car.next.turn === 'U' ? 3.2 : 4.8;
        const preV = Math.sqrt(cornerV * cornerV + 2 * 3.8 * distToTurn);
        if (preV < target) target = preV;
      }
    }

    const evtCar = G.floor === 0 && car.y < 1.8 && (G.evt?.traffic || G.evt?.spacing) &&
      dist2(car.x, car.z, rat.x / 40, rat.y / 40) < 196 ? G.evt : null;
    if (evtCar?.traffic) target *= evtCar.traffic;
    let gap = car.gap == null ? 999 : car.gap;
    // 礼让剧情/宣传直播车（_storyCar），防止普通城市车流从后方或侧方穿模穿过直播车！
    if (!car.highway && car.y < 1.8 && typeof G !== 'undefined' && G.cars?.length){
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const halfLen = (car.length3 || 4.0) * 0.5;
      for (let si = 0; si < G.cars.length; si++){
        const sc = G.cars[si];
        if (!sc || !sc._storyCar) continue;
        const dx = sc.x / 40 - car.x, dz = sc.y / 40 - car.z;
        if (dx * dx + dz * dz > 225) continue;
        const ahead = dx * fx + dz * fz;
        const side = Math.abs(dx * fz - dz * fx);
        const scYaw = sc.turnYaw ?? (Math.PI / 2 - (sc.dir || 0) * Math.PI / 2);
        const scCos = Math.abs(Math.cos(scYaw - car.yaw)), scSin = Math.abs(Math.sin(scYaw - car.yaw));
        const scLen = (sc.w || 166) / 40, scWid = (sc.h || 72) / 40;
        const scHalfLat = 0.5 * (scCos * scWid + scSin * scLen);
        const scHalfFwd = 0.5 * (scCos * scLen + scSin * scWid);
        if (ahead > 0.2 && side < (car.width3 || 1.7) * 0.5 + scHalfLat + 0.28){
          const gStory = ahead - halfLen - scHalfFwd;
          if (gStory < gap) gap = Math.max(0, gStory);
        }
      }
    }
    if (gap < 18){
      const damp = Math.min(1, (G.weather?.wetness || 0) + (G.weather?.snow || 0));
      const spK = evtCar?.spacing || 1;
      const lim = Math.max(0, (gap - 1.08 * spK - .47 * damp) / (0.86 + .44 * damp));
      if (lim < target) target = lim;
    }
    /* 公交到站：提前平滑减速进站，再靠边停稳 */
    if (car.type === 'bus'){
      car.busCooldown = Math.max(0, (car.busCooldown || 0) - dt);
      if (car.busHold > 0){
        car.busHold -= dt;
        target = 0;
        if (car.busHold <= 0){
          car.busHold = 0;
          car.busCooldown = 11;
          car.busStop = null;
        }
      } else if (car.busCooldown <= 0 && edge._busStops){
        const stops = edge._busStops;
        const bfx = car._fx ?? Math.sin(car.yaw), bfz = car._fz ?? Math.cos(car.yaw);
        let nearSt = null, nd = 13.0;
        for (let si = 0; si < stops.length; si++){
          const st = stops[si];
          if (st.cooldown > 0 || stopBroken(st)) continue;
          const dx = st.x - car.x, dz = st.z - car.z;
          const fwd = dx * bfx + dz * bfz;
          const lat = Math.abs(dx * -bfz + dz * bfx);
          if (fwd > -1.5 && fwd < nd && lat < 5.5){ nd = fwd; nearSt = st; }
        }
        if (nearSt){
          if (nd <= 3.6 && car.speed <= 4.5){
            car.busHold = 1.5;
            car.busStop = nearSt;
            nearSt.arrival = 1.8;
            nearSt.cooldown = 16;
            target = 0;
          } else if (nd > 0){
            target = Math.min(target, Math.max(1.6, Math.sqrt(5.2 * nd)));
          }
        }
      }
    }
    if (emergencyStopping) target = 0;
    // The raised track and expressway cross here as well. Only the street
    // lanes yield to pedestrians on the ground-level station crossing.
    if (near && edge.roadId === 'sail-loop' && !G.inBuilding && !G.floor && !rat.deck && !BAYRAIL.active() &&
        Math.abs(player.x - TIDE_MARINA_FORM.streetX) < 3.65 && Math.abs(player.z - 604.75) < 5.4 &&
        Math.abs(car.z - 604.75) < 5.8 && Math.abs(car.x - TIDE_MARINA_FORM.streetX) < 25){
      const tangent = polyAt(lane.pts, lane.cum, car.s, _pB).dx;
      const distance = (TIDE_MARINA_FORM.streetX - car.x) * Math.sign(tangent) - 4.28 - .5 * car.length3;
      if (distance >= -.25) stopS = Math.min(stopS ?? Infinity, car.s + Math.max(0, distance));
    }
    const skidding = !!(car.effect?.slipT > 0 && car.effect?.spinout);
    const outOfControl = !!(car.effect?.brakeFailed || skidding);
    if (car.effect?.brakeFailed){
      stopS = null;
      target = Math.max(target, (car.cruise || 7) * 1.35);
    } else if (skidding){
      // 踩屎/水滑失控期间失去精准刹车：不再自动停在红灯/前车后方，保留惯性滑行
      stopS = null;
    } else if (stopS != null && car.s + car.speed * dt > stopS) target = 0;
    else if (stopS != null){
      const lim = Math.max(0, (stopS - car.s) * 1.9);
      if (lim < target) target = lim;
    }

    if (!skidding || car.effect?.brakeFailed){
      const accel = car.effect?.brakeFailed ? 9.5 : 5.8, brake = car.effect?.brakeFailed ? 0.5 : 13.5;
      if (car.speed < target) car.speed = Math.min(target, car.speed + accel * dt);
      else car.speed = Math.max(target, car.speed - brake * dt);
    }

    if (dt > 0 && !outOfControl) car.speed = Math.min(car.speed, Math.max(0, gap - .178) / dt);
    // 停止线或短接缝已在车后时只刹停，不倒退到上一帧之前。
    const startS=car.s;
    car.s += car.speed * dt;
    if (stopS != null && !outOfControl && car.s > stopS){
      car.s = Math.max(startS,stopS);
      car.speed = 0;
    }

    const trim = car.next ? (car.next.trim || 0) : 0;
    if (!junctionBlocked && car.s >= lane.total - trim - 0.02){
      const n = car.next || chooseNextPoly(car, player);
      if (!outOfControl && (isJunction || n.turn === 'U') && !node.airportSignal && car._inNode !== node){
        const inYaw = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pB).yaw;
        if ((isJunction && !emergencyEnroute && !signalGreenPoly(node, edge, dir)) || !canEnterNode(car, node, n, inYaw)){
          car.next = n;
          car.s = Math.max(startS,Math.min(car.s, lane.total - trim - 0.05));
          car.speed = 0;
          junctionBlocked = true;
        } else {
          claimNode(car, node, n.turn, inYaw);
        }
      }
      if (!junctionBlocked){
        car.next = null;
        car.fromY = edgeY(edge);
        car.toY = edgeY(n.edge);
        makeConnectorPoly(car, n);
        if (car.mode === 'turn'){
          updateSteerAndRoll(car, prevYaw, dt, near);
          return;
        }
      }
    }

    const p = lanePos(car.edge, car.dir, car.s, _pA);
    car.x = p.x;
    car.z = p.z;
    car.y = STREET_Y + (p.y != null ? p.y : edgeY(car.edge));
    // 按前后轴中心差分求航向，在折线弯道上严格 C1 连续，消除过顶点抖动
    let wantYaw = p.yaw;
    if (near && lane.total > 2.4){
      const half = Math.min(1.15, (car.length3 || 3.6) * 0.32);
      const s0 = Math.max(0, car.s - half), s1 = Math.min(lane.total, car.s + half);
      if (s1 - s0 > 0.4){
        const p0 = lanePos(car.edge, car.dir, s0, _pB);
        const p1 = lanePos(car.edge, car.dir, s1, _pC);
        wantYaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      }
    }
    car.yaw = angleLerp(car.yaw, wantYaw, Math.min(1, dt * (near ? 14 : 16)));
    const latOff = car.effect?.latOff || 0;
    if (latOff){
      car.x += Math.cos(car.yaw) * latOff;
      car.z -= Math.sin(car.yaw) * latOff;
    }
    updateSteerAndRoll(car, prevYaw, dt, near);
  }

  // 高速车辆驶抵下匝道/落地衔接处时，无缝切入地面城市路网（保留位置、朝向、车速与车顶骑乘状态，零瞬移消失）
  function handoffHighwayToStreet(car){
    if (!S || !S.net || !S.net.edges || !S.net.edges.length) return false;
    const cx = car.x, cz = car.z;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    const carW = car.width3 || 1.6, carL = car.length3 || 4.0;
    const edges = S.net.edges;
    const cands = [];
    for (let i = 0; i < edges.length; i++){
      const e = edges[i];
      if (e._blocked || e.elevated) continue;
      if (laneClearance(e) < Math.min(carW, 1.55) * 0.90) continue;
      // 快速包围盒过滤
      const minX = Math.min(e.a.x, e.b.x) - 10, maxX = Math.max(e.a.x, e.b.x) + 10;
      const minZ = Math.min(e.a.z, e.b.z) - 10, maxZ = Math.max(e.a.z, e.b.z) + 10;
      if (cx < minX || cx > maxX || cz < minZ || cz > maxZ) continue;
      for (const dir of [1, -1]){
        const lane = laneOf(e, dir);
        if (!lane || lane.total < 6.0) continue;
        // 在车道折线上找离当前位置最近的点
        let bestS = -1, bestD2 = 8.5 * 8.5;
        const pts = lane.pts, cum = lane.cum;
        for (let k = 0; k < pts.length - 1; k++){
          const a = pts[k], b = pts[k + 1];
          const abx = b.x - a.x, abz = b.z - a.z;
          const ab2 = abx * abx + abz * abz || 1;
          const t = clamp(((cx - a.x) * abx + (cz - a.z) * abz) / ab2, 0, 1);
          const px = a.x + abx * t, pz = a.z + abz * t;
          const d2 = (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
          if (d2 < bestD2){
            bestD2 = d2;
            bestS = cum[k] + (cum[k + 1] - cum[k]) * t;
          }
        }
        if (bestS < 0 || lane.total - bestS < 4.5) continue;
        const p = polyAt(lane.pts, lane.cum, bestS, _pB);
        const dot = fx * p.dx + fz * p.dz;
        if (dot < -0.35) continue;
        const d = Math.sqrt(bestD2);
        cands.push({ edge: e, dir, lane, s: bestS, x: p.x, z: p.z, y: p.y, dx: p.dx, dz: p.dz, yaw: p.yaw, d, dot });
      }
    }
    if (!cands.length) return false;
    // 优先选方向最顺且距离最近的落地车道；横街双方向分数相近时随机左右分流
    cands.sort((a, b) => (a.d - a.dot * 4.2) - (b.d - b.dot * 4.2));
    let pick = null;
    const topScore = cands[0].d - cands[0].dot * 4.2;
    const pool = cands.filter(c => (c.d - c.dot * 4.2) <= topScore + 1.4);
    const startIdx = pool.length > 1 ? Math.floor(S.rng() * pool.length) : 0;
    for (let k = 0; k < pool.length; k++){
      const c = pool[(startIdx + k) % pool.length];
      // 检查目标汇入点是否被已有街面车辆占据
      const targetS = Math.min(c.lane.total - 0.8, c.s + (c.dot > 0.75 && c.d < 1.2 ? 0.5 : 4.2));
      const tp = polyAt(c.lane.pts, c.lane.cum, targetS, _pC);
      let clear = true;
      const gcx = Math.floor(tp.x / 20), gcz = Math.floor(tp.z / 20);
      for (let ix = gcx - 1; ix <= gcx + 1 && clear; ix++){
        const row = (ix + 2048) * 4096;
        for (let iz = gcz - 1; iz <= gcz + 1 && clear; iz++){
          const list = _gapGrid.get(row + (iz + 2048));
          if (!list) continue;
          for (let j = 0; j < list.length; j++){
            const o = list[j];
            if (o === car || !o.active || o.highway) continue;
            if (Math.abs((o.y || 0) - STREET_Y) > 1.6) continue;
            const minSep = (carL + (o.length3 || 3.8)) * 0.5 + 1.0;
            if (dist2(o.x, o.z, tp.x, tp.z) < minSep * minSep){ clear = false; break; }
          }
        }
      }
      if (clear){ pick = { ...c, targetS, tp }; break; }
    }
    if (!pick) return false;

    const info = ROAD_CLASS_INFO[pick.edge.cls] || ROAD_CLASS_INFO.street;
    car.highway = false;
    car.loop = null;
    car.loopId = null;
    car._exitedHw = true;
    car.edge = pick.edge;
    car.dir = pick.dir;
    car.sign = pick.dir;
    car.lineId = pick.edge.roadId || null;
    car.zone = pick.edge._zone || null;
    car.cls = pick.edge.cls || 'street';
    car.dkind = pick.edge.dkind || car.dkind || 'downtown';
    car.deckY = 0;
    car.slope = 0;
    car.next = null;
    car._inNode = null;
    car._nodeTurn = null;
    car.stuckT = 0;
    car._jWait = 0;
    car.cruise = clamp(info.speed * (0.9 + S.rng() * 0.2), 5.5, 13.5);
    car.speed = clamp(car.speed || 7.5, 2.8, car.cruise);

    const chord = Math.hypot(pick.tp.x - cx, pick.tp.z - cz);
    if (pick.d < 0.7 && pick.dot > 0.88){
      car.mode = 'drive';
      car.conn = null;
      car.s = clamp(pick.s, 0.2, pick.lane.total - 0.8);
      car.x = pick.x; car.z = pick.z;
      car.y = STREET_Y + (pick.y != null ? pick.y : edgeY(pick.edge));
      car.yaw = pick.yaw;
      return true;
    }
    // 用 C1 三次贝塞尔曲线从下匝道当前位姿平滑拐入目标街面车道，无跳变无瞬移
    const h = clamp(chord * 0.45, 0.8, 4.2);
    const x1 = cx + fx * h, z1 = cz + fz * h;
    const x2 = pick.tp.x - pick.tp.dx * h, z2 = pick.tp.z - pick.tp.dz * h;
    const lut = car._turnLut || (car._turnLut = new Float32Array(9));
    lut[0] = 0;
    let px = cx, pz = cz, total = 0;
    for (let i = 1; i <= 8; i++){
      const u = i * 0.125, m = 1 - u, m2 = m * m, u2 = u * u;
      const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
      const nx = b0 * cx + b1 * x1 + b2 * x2 + b3 * pick.tp.x;
      const nz = b0 * cz + b1 * z1 + b2 * z2 + b3 * pick.tp.z;
      total += Math.hypot(nx - px, nz - pz);
      lut[i] = total;
      px = nx; pz = nz;
    }
    const conn = car._conn || (car._conn = {});
    conn.x0 = cx; conn.z0 = cz;
    conn.x1 = x1; conn.z1 = z1;
    conn.x2 = x2; conn.z2 = z2;
    conn.x3 = pick.tp.x; conn.z3 = pick.tp.z;
    conn.lut = lut; conn.total = Math.max(0.5, total);
    conn.toEdge = pick.edge; conn.toDir = pick.dir;
    conn.trimOut = pick.targetS;
    conn.y0 = Math.max(0, (car.y || 0) - STREET_Y);
    conn.y1 = pick.tp.y != null ? pick.tp.y : edgeY(pick.edge);
    conn.turn = pick.dot > 0.72 ? 'S' : ((fx * pick.tp.dz - fz * pick.tp.dx) > 0 ? 'R' : 'L');
    conn.maxSpeed = clamp(Math.min(car.cruise, Math.sqrt(total * 3.4)), 2.5, 7.6);
    car.mode = 'turn';
    car.fromY = conn.y0;
    car.toY = conn.y1;
    car.conn = conn;
    car.connS = 0;
    car.s = pick.s;
    return true;
  }

  function stepHighwayCar(car, dt, near){
    const loop = car.loop;
    if (!loop) return;
    const prevYaw = car.yaw;
    let target = car.cruise * (S.wf || 1);
    const s = car.s;
    let stop = Infinity;
    if (loop.airport){
      if (loop.gates) for (const {node, s: gs, axis} of loop.gates){
        const rem = wrap(gs - s, loop.total);
        const lookAhead = Math.max(24, car.speed * car.speed / 22 + 8);
        if (rem < lookAhead){
          if (rem < 24) stop = Math.min(stop, airportStop(car, node, axis, rem, dt));
          else if (node.clearing || !RoadSignals.green(S.simTime, node, axis === 'y')) stop = Math.min(stop, Math.max(0, rem - 4.25 - car.length3 * .5));
        }
      }
      if (isFinite(stop)) target = Math.min(target, Math.sqrt(7.5 * stop), 1.9 * stop);
      const ahead = wrap(loop.curbS - s, loop.total);
      const nearCurb = Math.min(ahead, loop.total - ahead);
      if (nearCurb < 80) target = Math.min(target, 5.2 + Math.max(0, nearCurb - 27) * .12);
      if (nearCurb > 46) car.curbPassed = false;
      if (!car.curbPassed && ahead < 22){
        target = Math.min(target, Math.sqrt(5.4 * ahead));
        if (ahead < .35 || car.speed * dt >= ahead){
          car.busHold = 2.6 + S.rng() * 2.0;
          car.curbPassed = true;
          car.speed = 0;
        }
      }
      if (car.busHold > 0){
        car.busHold = Math.max(0, car.busHold - dt);
        target = 0;
      }
    }
    if (loop.through){
      const p = highwayAt(loop, s, _pA), q = highwayAt(loop, loop.open ? Math.min(loop.total, s + 14) : s + 14, _pB);
      const dot = p.dx * q.dx + p.dz * q.dz;
      // 高速车整体大幅提速，只在急弯或落地接驳段减速
      if (dot < .92) target = Math.min(target, dot < .75 ? 19 : 29);
      if ((loop.airport || loop.open) && Math.min(p.y, q.y) < 2.7) target = Math.min(target, 12);
    } else if ((s > loop.total - 12) || (s < 12)) target = Math.min(target, 12);
    if (S.hazards && S.hazards.length && (car.y || 0) < 2.0){
      const fx = car._fx !== undefined ? car._fx : Math.sin(car.yaw);
      const fz = car._fz !== undefined ? car._fz : Math.cos(car.yaw);
      const halfLen = (car.length3 || 4.2) * 0.5;
      const halfWid = (car.width3 || 1.6) * 0.5;
      for (let hi = 0; hi < S.hazards.length; hi++){
        const h = S.hazards[hi];
        if (Math.abs((car.y || 0) - (h.y || 0)) > 1.8) continue;
        const dx = h.x - car.x, dz = h.z - car.z;
        const fwd = dx * fx + dz * fz;
        if (fwd <= -h.r * 0.3 || fwd > 28) continue;
        const lat = Math.abs(dx * -fz + dz * fx);
        if (lat > h.r + halfWid) continue;
        const clear = Math.max(0, fwd - h.r - halfLen - 0.8);
        if (clear < stop) stop = clear;
      }
      if (isFinite(stop)) target = Math.min(target, Math.sqrt(7.5 * stop), 1.9 * stop);
    }
    const hSkidding = !!(car.effect?.slipT > 0 && car.effect?.spinout);
    const hOut = !!(car.effect?.brakeFailed || hSkidding);
    if (!hOut && car.gap != null){
      const brakeDist = Math.max(26, car.speed * car.speed / 24 + 8);
      if (car.gap < brakeDist){
        const safeGap = Math.max(0, car.gap - 2.6);
        target = Math.min(target, Math.sqrt(20 * safeGap), safeGap * 1.45);
      }
    }
    if (!hSkidding || car.effect?.brakeFailed){
      if (car.speed < target) car.speed = Math.min(target, car.speed + 11.5 * dt);
      else car.speed = Math.max(target, car.speed - 17 * dt);
    }
    if (dt > 0 && !hOut) car.speed = Math.min(car.speed, Math.max(0, car.gap - .35) / dt, stop / dt);
    if (loop.open){
      car.s += car.speed * dt;
      // 港城高架西口 / 西港接线落地时无缝汇入地面街道（不再凭空消失），仅在出口长期被堵死且视锥外才回收
      if (car.s >= loop.total - 5.0){
        if (handoffHighwayToStreet(car)) return;
        if (car.s >= loop.total - 1.2){
          car.s = loop.total - 1.2;
          car.speed = 0;
          car.stuckT = (car.stuckT || 0) + dt;
          const riding = typeof rat !== 'undefined' && rat.rideCar === car;
          if (!riding && car.stuckT > 2.5 && (!S.viewValid || !inView(car.x, car.z, 6, (car.y || 0) + 1))){
            car.active = false;
            car.stuckT = 0;
          }
          return;
        }
      }
    } else {
      car.s = wrap(car.s + car.speed * dt, loop.total);
    }
    const p = highwayAt(loop, car.s, _pA);
    car.x = p.x;
    car.z = p.z;
    car.y = loop.through ? p.y : loop.y;
    car.deckY = loop.through && p.y != null ? p.y : loop.y;
    // 辅路/立交出口下匝道落地（新城北、白帆、望潮街、鹭湾、镜湖南）：约半数车辆及玩家骑乘的车辆真正驶下高速进入地面路网！
    if (loop.local && !loop.open && !loop.airport && (car.y || 0) < 0.35 && !car.effect){
      const nowT = S ? S.simTime : 0;
      if (nowT >= (car._exitRollAt || 0)){
        car._exitRollAt = nowT + 10;
        const riding = typeof rat !== 'undefined' && rat.rideCar === car;
        if ((riding || S.rng() < 0.55) && handoffHighwayToStreet(car)) return;
      }
    }
    let wantYaw = p.yaw;
    if (loop.through){
      const half = Math.min(1.4, (car.length3 || 4.2) * 0.34);
      const p0 = highwayAt(loop, car.s - half, _pB);
      const p1 = highwayAt(loop, car.s + half, _pC);
      const hdx = p1.x - p0.x, hdz = p1.z - p0.z, hl = Math.hypot(hdx, hdz);
      if (hl > 0.3){
        wantYaw = Math.atan2(hdx, hdz);
        const wantSlope = Math.atan2((p1.y || 0) - (p0.y || 0), hl);
        car.slope = lerp(car.slope || 0, wantSlope, Math.min(1, dt * 12));
      }
    }
    car.yaw = angleLerp(car.yaw, wantYaw, Math.min(1, dt * 14));
    const hLat = car.effect?.latOff || 0;
    if (hLat){
      car.x += Math.cos(car.yaw) * hLat;
      car.z -= Math.sin(car.yaw) * hLat;
    }
    updateSteerAndRoll(car, prevYaw, dt, near);
  }

  // 呼叫救护车：延迟从视野外道路出车，沿正常路网驶来（不原地刷新，同样走普通车流打滑与碰撞逻辑）。
  function callAmbulance(tx, tz, victim){
    if (!S || !S.net || !S.net.edges || !S.net.edges.length) return false;
    const now = typeof G !== 'undefined' ? (G.t || 0) : 0;
    const base = victim?.deckY ?? (S.city?.walkHeightAt?.(tx, tz) || 0);
    const calls = S.ambCalls || (S.ambCalls = []);
    if (calls.some(c => !c.spawned && dist(c.tx, c.tz, tx, tz) < 18)) return false;
    if (S.cars.some(c => c.active && c.ambJob && c.ambJob.state !== 'crashed' && dist(c.ambJob.tx, c.ambJob.tz, tx, tz) < 18)) return false;
    calls.push({ tx, tz, base, victim: victim || null, spawnAt: now + 2.8, spawned: false });
    return true;
  }
  function spawnDispatchedAmbulance(job, player){
    if (!S || !S.net || !S.net.edges || !S.net.edges.length) return false;
    const plan = planFireRoute(job.tx, job.tz, job.base || 0);
    let slot = null;
    for (let i = 0; i < STREET_CARS && i < S.cars.length; i++){
      if (!S.cars[i].active){ slot = S.cars[i]; break; }
    }
    if (!slot){
      // 车位满时回收一辆最远且在视野外的普通轿车，绝不在镜头内替换
      let bestD2 = -1;
      const px = player ? player.x : job.tx, pz = player ? player.z : job.tz;
      for (let i = 0; i < STREET_CARS && i < S.cars.length; i++){
        const c = S.cars[i];
        if (!c.active || c.effect || c.ambJob || c.fireJob || c.type === 'ambulance' || c.type === 'fireTruck') continue;
        const d2 = dist2(c.x, c.z, px, pz);
        if (d2 > 55 * 55 && d2 > bestD2 && (!S.viewValid || !inView(c.x, c.z, 4, (c.y || 0) + 1.3))){
          bestD2 = d2; slot = c;
        }
      }
      if (slot){ releaseNode(slot); slot.active = false; slot.effect = null; }
    }
    if (!slot) return false;
    let best = null, bestScore = -1e9;
    const edges = S.net.edges;
    const tryRange = (minD, maxD, checkView) => {
      for (let i = 0; i < edges.length; i++){
        const e = edges[i];
        if (e._blocked || laneClearance(e) < 1.55) continue;
        if (Math.abs(edgeY(e) - (job.base || 0)) > 3.2) continue;
        const dMid = dist(e.midX, e.midZ, job.tx, job.tz);
        if (dMid < minD - 14 || dMid > maxD + 14) continue;
        for (const dir of [1, -1]){
          const lane = laneOf(e, dir);
          if (lane.total < 6.5) continue;
          const startNode = dir > 0 ? e.a : e.b, endNode = dir > 0 ? e.b : e.a;
          const m0 = (startNode.clearR || 3.05) + 2.0, m1 = (endNode.clearR || 3.05) + 2.4;
          if (lane.total - m0 - m1 < 1.0) continue;
          const s = m0 + (lane.total - m0 - m1) * 0.5;
          const p = polyAt(lane.pts, lane.cum, s, _pA);
          const d = dist(p.x, p.z, job.tx, job.tz);
          if (d < minD || d > maxD) continue;
          const py = (p.y != null ? p.y : edgeY(e)) + 1.3;
          if (checkView && S.viewValid && inView(p.x, p.z, 4, py)) continue;
          if (!polySpawnClear(e, dir, s, slot)) continue;
          const onPlan = plan && (e === plan.targetEdge || plan.distMap.has(endNode.id));
          const align = (p.dx * (job.tx - p.x) + p.dz * (job.tz - p.z)) / (d || 1);
          const sc = align * 38 - Math.abs(d - 44) * 0.75 + (onPlan ? 28 : 0);
          if (sc > bestScore){
            bestScore = sc;
            best = { e, dir, s, p: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, dx: p.dx, dz: p.dz } };
          }
        }
      }
    };
    tryRange(26, 85, true);
    if (!best) tryRange(20, 128, true);
    if (!best) tryRange(58, 128, false);
    if (!best) return false;
    if(!placeStreetCar(slot, best.e, best.dir, best.s, best.p, null, true))return false;
    slot.colorHex = 0xf6f8fa;
    if (!slot.color) slot.color = new THREE.Color(0xf6f8fa); else slot.color.setHex(0xf6f8fa);
    slot.cruise *= 1.24;
    slot.speed = Math.max(slot.speed, slot.cruise * 0.8);
    slot.grace = 0.25;
    slot.ambJob = { tx: job.tx, tz: job.tz, base: job.base || 0, targetEdge: plan?.targetEdge || null, nextMap: plan?.nextMap || null, victim: job.victim, state: 'enroute', stopT: 0, born: typeof G !== 'undefined' ? (G.t || 0) : 0, minD: Infinity };
    if (typeof addText === 'function') addText(job.tx * 40, job.tz * 40 - 66, '救护车已出车，正从远处赶来！', '#9fd8ff', 15);
    return true;
  }
  function stepAmbulanceCalls(player){
    const calls = S.ambCalls;
    if (!calls || !calls.length) return;
    const now = typeof G !== 'undefined' ? (G.t || 0) : 0;
    for (let i = calls.length - 1; i >= 0; i--){
      const job = calls[i];
      if (now < job.spawnAt) continue;
      if (spawnDispatchedAmbulance(job, player) || now > job.spawnAt + 8){
        calls.splice(i, 1);
      }
    }
  }

  // 呼叫消防车：基于真实路网反向最短路从视野外道路出车，沿马路正向行驶至火场灭火后正向/掉头驶离，走普通车辆行驶与碰撞逻辑。
  function planFireRoute(tx, tz, base = 0){
    const edges = S?.net?.edges;
    if (!edges || !edges.length) return null;
    let targetEdge = null, bestProj = null, bestDist = 26;
    for (let i = 0; i < edges.length; i++){
      const e = edges[i];
      if (laneClearance(e) < 1.55) continue;
      if (Math.abs(edgeY(e) - base) > 2.2) continue;
      if (!e.laneF || !e.laneB || e.laneF.total < 6.5 || e.laneB.total < 6.5) continue;
      const isDeadStub = (e.a.edges.length <= 1 || e.b.edges.length <= 1) && e.len < 8.5;
      if (isDeadStub) continue;
      const reach = e.len * 0.5 + bestDist + 4;
      if (dist2(e.midX, e.midZ, tx, tz) > reach * reach) continue;
      const pF = projectOnLine(e.laneF, tx, tz);
      const pB = projectOnLine(e.laneB, tx, tz);
      const useF = pF && (!pB || pF.dist <= pB.dist);
      const chosenP = useF ? pF : pB;
      if (!chosenP || chosenP.dist >= bestDist) continue;
      const sampleLane = useF ? e.laneF : e.laneB;
      const sp = polyAt(sampleLane.pts, sampleLane.cum, chosenP.t, _pA);
      const projY = sp.y != null ? sp.y : edgeY(e);
      if (Math.abs(projY - base) > 2.6) continue;
      bestDist = chosenP.dist;
      targetEdge = e;
      bestProj = { pF, pB };
    }
    if (!targetEdge) return null;
    const distMap = new Map();
    const nextMap = new Map();
    const clearMap = new Map();
    const targetClr = laneClearance(targetEdge);
    const frontier = [];
    const pushNode = (node, cost, step, minClr) => {
      if (!node || cost > 115) return;
      const prev = distMap.get(node.id);
      if (prev != null && prev <= cost) return;
      distMap.set(node.id, cost);
      nextMap.set(node.id, step);
      clearMap.set(node.id, minClr);
      frontier.push({ node, cost });
    };
    const sF = bestProj.pF ? bestProj.pF.t : targetEdge.laneF.total * 0.5;
    const sB = bestProj.pB ? bestProj.pB.t : targetEdge.laneB.total * 0.5;
    pushNode(targetEdge.a, Math.max(0, sF), { edge: targetEdge, dir: 1 }, targetClr);
    pushNode(targetEdge.b, Math.max(0, sB), { edge: targetEdge, dir: -1 }, targetClr);
    while (frontier.length){
      let bestI = 0;
      for (let i = 1; i < frontier.length; i++){
        if (frontier[i].cost < frontier[bestI].cost) bestI = i;
      }
      const cur = frontier[bestI];
      frontier[bestI] = frontier[frontier.length - 1];
      frontier.pop();
      if (cur.cost > distMap.get(cur.node.id) + 1e-4) continue;
      const curClr = clearMap.get(cur.node.id) || targetClr;
      const nEdges = cur.node.edges || [];
      for (let i = 0; i < nEdges.length; i++){
        const e = nEdges[i];
        if (e === targetEdge) continue;
        const eClr = laneClearance(e);
        if (eClr < 1.55) continue;
        if (Math.abs(edgeY(e) - base) > 3.5) continue;
        const nearTarget = dist2(e.midX, e.midZ, tx, tz) < (e.len * 0.5 + 12) ** 2;
        if (e._blocked && !nearTarget) continue;
        const dir = e.b === cur.node ? 1 : (e.a === cur.node ? -1 : 0);
        if (!dir) continue;
        const prevNode = dir > 0 ? e.a : e.b;
        const lane = laneOf(e, dir);
        if (!lane || lane.total < 5.5) continue;
        const nextCost = cur.cost + lane.total;
        if (nextCost <= 115){
          pushNode(prevNode, nextCost, { edge: e, dir }, Math.min(curClr, eClr));
        }
      }
    }
    return { targetEdge, sF, sB, distMap, nextMap, clearMap };
  }

  function chainCb(prev, next){
    if (!next) return prev;
    if (!prev) return next;
    return function(...args){ prev(...args); next(...args); };
  }
  function callFireTruck(tx, tz, base = 0, opts = {}){
    if (!S || !S.net || !S.net.edges || !S.net.edges.length) return false;
    // 高架/无法沿普通街网到达的火场提前返回 false，交给 Response3 兜底，避免空等 8s 丢单
    if (!planFireRoute(tx, tz, base || 0)) return false;
    const now = typeof G !== 'undefined' ? (G.t || 0) : 0;
    const calls = S.fireCalls || (S.fireCalls = []);
    const existingCar = S.cars.find(c => c.active && c.fireJob && c.fireJob.state !== 'crashed' &&
      c.fireJob.state !== 'done' && c.fireJob.state !== 'timeout' &&
      Math.abs((c.fireJob.base || 0) - base) < 2.2 && dist(c.fireJob.tx, c.fireJob.tz, tx, tz) < 16);
    if (existingCar){
      if (opts.onSpawn) opts.onSpawn(existingCar);
      existingCar.fireJob.onDone = chainCb(existingCar.fireJob.onDone, opts.onDone);
      existingCar.fireJob.onCrash = chainCb(existingCar.fireJob.onCrash, opts.onCrash);
      return true;
    }
    const pending = calls.find(c => !c.spawned && Math.abs((c.base || 0) - base) < 2.2 && dist(c.tx, c.tz, tx, tz) < 16);
    if (pending){
      pending.onSpawn = chainCb(pending.onSpawn, opts.onSpawn);
      pending.onDone = chainCb(pending.onDone, opts.onDone);
      pending.onCrash = chainCb(pending.onCrash, opts.onCrash);
      return true;
    }
    calls.push({
      tx, tz, base: base || 0,
      onSpawn: opts.onSpawn || null,
      onDone: opts.onDone || null,
      onCrash: opts.onCrash || null,
      spawnAt: now + (opts.immediate ? 0 : 0.6),
      spawned: false
    });
    return true;
  }

  function spawnDispatchedFireTruck(job, player){
    if (!S || !S.net || !S.net.edges || !S.net.edges.length) return false;
    const plan = planFireRoute(job.tx, job.tz, job.base);
    if (!plan) return false;
    let slot = null;
    for (let i = 0; i < STREET_CARS && i < S.cars.length; i++){
      if (!S.cars[i].active){ slot = S.cars[i]; break; }
    }
    if (!slot){
      let bestD2 = -1;
      const px = player ? player.x : job.tx, pz = player ? player.z : job.tz;
      for (let i = 0; i < STREET_CARS && i < S.cars.length; i++){
        const c = S.cars[i];
        if (!c.active || c.effect || c.ambJob || c.fireJob || c.type === 'ambulance' || c.type === 'fireTruck') continue;
        const d2 = dist2(c.x, c.z, px, pz);
        if (d2 > 55 * 55 && d2 > bestD2 && (!S.viewValid || !inView(c.x, c.z, 4, (c.y || 0) + 1.3))){
          bestD2 = d2; slot = c;
        }
      }
      if (slot){ releaseNode(slot); slot.active = false; slot.effect = null; }
    }
    if (!slot) return false;
    let best = null, bestScore = -1e9;
    const edges = S.net.edges;
    const { targetEdge, sF, sB, distMap, nextMap, clearMap } = plan;
    const targetClr = laneClearance(targetEdge);
    const tryRange = (minD, maxD, checkView) => {
      for (let i = 0; i < edges.length; i++){
        const e = edges[i];
        const eClr = laneClearance(e);
        if (eClr < 1.55) continue;
        if (Math.abs(edgeY(e) - job.base) > 3.5) continue;
        const nearTarget = e === targetEdge || dist2(e.midX, e.midZ, job.tx, job.tz) < (e.len * 0.5 + 12) ** 2;
        if (e._blocked && !nearTarget) continue;
        for (const dir of [1, -1]){
          const lane = laneOf(e, dir);
          if (!lane || lane.total < 6.5) continue;
          const startNode = dir > 0 ? e.a : e.b, endNode = dir > 0 ? e.b : e.a;
          const m0 = (startNode.clearR || 3.05) + 2.0, m1 = (endNode.clearR || 3.05) + 2.4;
          if (lane.total - m0 - m1 < 1.0) continue;
          let s, roadDist, minClr;
          if (e === targetEdge){
            const stopPos = dir > 0 ? sF : sB;
            const maxS = Math.min(lane.total - m1, stopPos - 14);
            if (maxS < m0) continue;
            s = Math.max(m0, Math.min(maxS, stopPos - 34));
            roadDist = Math.max(0, stopPos - s);
            minClr = targetClr;
          } else {
            const nodeDist = distMap.get(endNode.id);
            if (nodeDist == null) continue;
            // 若起点正好反向离开目标则跳过
            const plannedFromEnd = nextMap.get(endNode.id);
            if (plannedFromEnd && plannedFromEnd.edge === e && plannedFromEnd.dir === -dir) continue;
            s = m0 + (lane.total - m0 - m1) * 0.5;
            roadDist = (lane.total - s) + nodeDist;
            minClr = Math.min(eClr, clearMap.get(endNode.id) || targetClr, targetClr);
          }
          if (roadDist < minD || roadDist > maxD) continue;
          const p = polyAt(lane.pts, lane.cum, s, _pA);
          const euclid = dist(p.x, p.z, job.tx, job.tz);
          if (euclid < Math.min(14, minD * 0.7)) continue;
          const py = (p.y != null ? p.y : edgeY(e)) + 1.3;
          if (checkView && S.viewValid && inView(p.x, p.z, 4, py)) continue;
          if (!polySpawnClear(e, dir, s, slot)) continue;
          const align = (p.dx * (job.tx - p.x) + p.dz * (job.tz - p.z)) / (euclid || 1);
          const sc = align * 22 - Math.abs(roadDist - 40) * 0.9 + (e === targetEdge ? 8 : 0);
          if (sc > bestScore){
            bestScore = sc;
            best = { e, dir, s, minClr, p: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, dx: p.dx, dz: p.dz } };
          }
        }
      }
    };
    tryRange(24, 82, true);
    if (!best) tryRange(18, 120, true);
    if (!best) tryRange(55, 120, false);
    if (!best) return false;
    if (!placeStreetCar(slot, best.e, best.dir, best.s, best.p, null, 'fireTruck', best.minClr)) return false;
    slot.colorHex = 0xd6261d;
    if (!slot.color) slot.color = new THREE.Color(0xd6261d); else slot.color.setHex(0xd6261d);
    slot.cruise *= 1.28;
    slot.speed = Math.max(slot.speed, slot.cruise * 0.82);
    slot.grace = 0.20;
    slot.fireJob = {
      tx: job.tx, tz: job.tz, base: job.base || 0,
      targetEdge, nextMap,
      state: 'enroute', sprayT: 0, spraying: false, wet: false, safe: false,
      born: typeof G !== 'undefined' ? (G.t || 0) : 0, minD: Infinity, stuckT: 0,
      onDone: job.onDone || null, onCrash: job.onCrash || null
    };
    if (job.onSpawn) job.onSpawn(slot);
    if (typeof addText === 'function' && (!player || dist(player.x, player.z, job.tx, job.tz) < 42)){
      addText(job.tx * 40, job.tz * 40 - 66, '消防车已出车，正沿道路赶往火场！', '#ff8c66', 15);
    }
    return true;
  }

  function stepFireCalls(player){
    const calls = S.fireCalls;
    if (!calls || !calls.length) return;
    const now = typeof G !== 'undefined' ? (G.t || 0) : 0;
    for (let i = calls.length - 1; i >= 0; i--){
      const job = calls[i];
      if (now < job.spawnAt) continue;
      if (spawnDispatchedFireTruck(job, player)){
        calls.splice(i, 1);
      } else if (now > job.spawnAt + 8){
        if (job.onCrash) job.onCrash(null);
        calls.splice(i, 1);
      }
    }
  }

  const _gapGrid = new Map(), _gapUsed = [];
  const _userGrid = new Map(), _userUsed = [];
  function updateCars(dt, player, camera, warm){
    const cars = S.cars;
    if (!warm && !S.seeding){
      stepAmbulanceCalls(player);
      stepFireCalls(player);
    }
    const px = player ? player.x : 49, pz = player ? player.z : 47;
    const tick = (S._carTick = ((S._carTick || 0) + 1));
    const bucket = tick % FAR_BUCKETS;
    const fullStep = !!(warm || S.seeding);

    /* 前车间距（用上一帧位置）：复用整数键空间桶，远景及视野外车分桶降频节省大量 CPU */
    const GAP_CELL = 20;
    for (let i = 0; i < _gapUsed.length; i++) _gapUsed[i].length = 0;
    _gapUsed.length = 0;
    let crashedCount = 0;
    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active) continue;
      if (car.effect?.crashed && !car.effect.exploded) crashedCount++;
      const dx = car.x - px, dz = car.z - pz;
      const d2 = dx * dx + dz * dz;
      const visCar = !S.viewValid || inView(car.x, car.z, car.highway ? 10 : 6, (car.y || 0) + 1.5);
      const isNear = d2 <= 65 * 65 || (visCar && (d2 <= NEAR_SIM_R2 || (car.highway && d2 <= 290 * 290)));
      car._near = isNear;
      car._d2 = d2;
      if (fullStep || isNear || car.highway || car.effect || car.drop || car.ambJob || car.fireJob){
        car._stepNow = true;
        car._stepDt = dt + (car._farDt || 0);
        car._farDt = 0;
      } else {
        car._farDt = (car._farDt || 0) + dt;
        if ((i & (FAR_BUCKETS - 1)) === bucket){
          car._stepNow = true;
          car._stepDt = Math.min(0.16, car._farDt);
          car._farDt = 0;
        } else {
          car._stepNow = false;
        }
      }
      const cx = Math.floor(car.x / GAP_CELL), cz = Math.floor(car.z / GAP_CELL);
      car._gcx = cx; car._gcz = cz;
      if (car._yawCached !== car.yaw){
        car._fx = Math.sin(car.yaw);
        car._fz = Math.cos(car.yaw);
        car._yawCached = car.yaw;
      }
      const k = ((cx + 2048) * 4096) + (cz + 2048);
      let a = _gapGrid.get(k);
      if (!a){ a = []; _gapGrid.set(k, a); }
      if (a.length === 0) _gapUsed.push(a);
      a.push(car);
    }
    S._crashedCount = crashedCount;
    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active || !car._stepNow) continue;
      let best = 999;
      if (!car.highway) (car._nearBodies || (car._nearBodies=[])).length=0;
      const cx = car._gcx, cz = car._gcz;
      for (let ix = cx - 1; ix <= cx + 1; ix++){
        const row = (ix + 2048) * 4096;
        for (let iz = cz - 1; iz <= cz + 1; iz++){
          const list = _gapGrid.get(row + (iz + 2048));
          if (!list || !list.length) continue;
          const g = leaderGap(car, list);
          if (g < best) best = g;
        }
      }
      car.gap = best;
    }

    /* 高架前车间距（沿闭环顺序，复用排序数组零 GC） */
    for (let i = 0; i < S.highways.length; i++){
      const loop = S.highways[i];
      if (loop.gates) for (const {node} of loop.gates){
        const c = node.clearing;
        if (!c) continue;
        const now = S ? S.simTime : 0;
        const cFx = c._fx !== undefined ? c._fx : Math.sin(c.yaw);
        const cFz = c._fz !== undefined ? c._fz : Math.cos(c.yaw);
        const past = (c.x - node.x) * cFx + (c.z - node.z) * cFz;
        if ((c.speed || 0) < 0.25){
          if (node.clearingStallAt == null) node.clearingStallAt = now;
        } else {
          node.clearingStallAt = null;
        }
        const stalled = node.clearingStallAt != null && now - node.clearingStallAt > 3.2;
        const expired = node.clearingAt != null && now - node.clearingAt > 12;
        if (!c.active || c.effect?.crashed || Math.abs(c.y) > 1.9 ||
            past > 3.6 + c.length3 * .5 || stalled || expired ||
            dist2(c.x, c.z, node.x, node.z) > (7.8 + c.length3 * .5) ** 2){
          node.clearing = null;
          node.clearingAt = null;
          node.clearingStallAt = null;
        }
      }
      const list = loop._cars || (loop._cars = []);
      list.length = 0;
      for (let k = STREET_CARS; k < cars.length; k++){
        const c = cars[k];
        if (c.active && c.highway && c.loop === loop) list.push(c);
      }
      if (list.length > 1){
        list.sort(function(a, b){ return a.s - b.s; });
        const lastIdx = loop.open ? list.length - 1 : list.length;
        for (let k = 0; k < lastIdx; k++){
          const a = list[k], b = list[(k + 1) % list.length];
          let gap = b.s - a.s;
          if (!loop.open && k === list.length - 1) gap += loop.total;
          a.gap = Math.min(a.gap, gap - .5 * (a.length3 + b.length3));
        }
      }
    }

    // 近景与远景从同一份动态人口查询过街者。预热车流时没有活动的行人。
    const users=warm||S.seeding?null:roadUsers();
    const hasUsers=users&&users.length>0;
    const USER_CELL = 24;
    if (hasUsers){
      for (let i = 0; i < _userUsed.length; i++) _userUsed[i].length = 0;
      _userUsed.length = 0;
      for (let i = 0; i < users.length; i++){
        const u = users[i];
        const ux = Math.floor(u.x / (USER_CELL * 40)), uz = Math.floor(u.y / (USER_CELL * 40));
        const k = ((ux + 2048) * 4096) + (uz + 2048);
        let a = _userGrid.get(k);
        if (!a){ a = []; _userGrid.set(k, a); }
        if (a.length === 0) _userUsed.push(a);
        a.push(u);
      }
    }
    const hasDamage = RoadDamage.count > 0;
    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active || !car._stepNow) continue;
      const stepDt = car._stepDt;
      if (car.effect?.crashed && (G.inBuilding || BAYRAIL.active() || G.inPipe)) continue;
      if (hasDamage){
        const hole = RoadDamage.gap(car.x, car.z, car.y);
        if (hole){
          const mesh = S.meshes?.carGeo && (S.meshes.carGeo[car.type] || S.meshes.carGeo.sedan);
          if (!warm && !S.seeding && car.y > 1.8 && mesh && typeof CITYIMPACT !== 'undefined' && CITYIMPACT.dropCar(car, mesh, hole)) continue;
          car.drop = (car.drop || 0) + stepDt;
          if (car.drop > 1.65){ releaseNode(car); if (car.effect) car.effect.lost = true; car.active = false; car.drop = 0; car.effect = null; }
          continue;
        }
        car.drop = 0;
        const reach = car.length3 * .5 + .65;
        const farReach = reach + Math.min(18, Math.max(4, car.speed * 0.9));
        const aheadHole = !car.effect?.crashed && RoadDamage.gap(car.x + car._fx * reach, car.z + car._fz * reach, car.y);
        const warnHole = !aheadHole && !car.effect?.crashed && RoadDamage.gap(car.x + car._fx * farReach, car.z + car._fz * farReach, car.y);
        if (aheadHole){
          const fresh = typeof G !== 'undefined' && aheadHole.born != null && G.t - aheadHole.born < 1.05 && car.speed > 9.5;
          if (!fresh) car.gap = Math.min(car.gap ?? 999, 0.15);
        } else if (warnHole){
          car.gap = Math.min(car.gap ?? 999, Math.max(0.5, farReach - reach));
        }
      }
      if (hasUsers && car._d2 < 140 * 140 && !car.effect?.slipT){
        const ux = Math.floor(car.x / USER_CELL), uz = Math.floor(car.z / USER_CELL);
        const cx40 = car.x * 40, cz40 = car.z * 40, cl40 = car.length3 * 40, cw40 = car.width3 * 40, cs40 = car.speed * 40;
        for (let ix = ux - 1; ix <= ux + 1; ix++){
          const row = (ix + 2048) * 4096;
          for (let iz = uz - 1; iz <= uz + 1; iz++){
            const ulist = _userGrid.get(row + (iz + 2048));
            if (!ulist || !ulist.length) continue;
            const gap = trafficGap(ulist, cx40, cz40, car.y, car._fx, car._fz, cl40, cw40, cs40) / 40;
            if (gap < car.gap) car.gap = gap;
          }
        }
      }
      const carMesh = S.meshes && S.meshes.carGeo && (S.meshes.carGeo[car.type] || S.meshes.carGeo.sedan);
      const ridingThis = !warm && !S.seeding && typeof rat !== 'undefined' && rat.rideCar === car;
      const oldRideX = ridingThis ? car.x : 0, oldRideZ = ridingThis ? car.z : 0;
      const oldRideYaw = ridingThis ? car.yaw + (car.effect?.skid || 0) : 0;
      if (!warm && !S.seeding && (car._d2 < 24 * 24 || car.effect || ridingThis || car.fireJob || car.ambJob) && carMesh &&
          TrafficContact.traffic(car, carMesh, stepDt)){
        if (ridingThis) TrafficContact.carryRider(car, oldRideX, oldRideZ, oldRideYaw, carMesh);
        continue;
      }
      if (!warm && !S.seeding && car._d2 < 32 * 32)
        window.CONTACT3?.remember(car, car.x * 40, car.z * 40, car.yaw + (car.effect?.skid || 0));
      if (car.highway){
        stepHighwayCar(car, stepDt, car._near);
        car.grace = Math.max(0, (car.grace || 0) - stepDt);
        if (ridingThis)
          TrafficContact.carryRider(car, oldRideX, oldRideZ, oldRideYaw, carMesh);
        continue;
      }
      stepStreetTraffic(car, stepDt, player);
      const tunnelY=tunnelHeight(car,car.x,car.z);
      if(tunnelY!=null)car.y=tunnelY+.0015;
      car.grace = Math.max(0, (car.grace || 0) - stepDt);
      if (ridingThis)
        TrafficContact.carryRider(car, oldRideX, oldRideZ, oldRideYaw, carMesh);
    }
    // 红绿灯失灵路口：检测交叉抢行车辆并触发连环碰撞
    if (!warm && !S.seeding && S.brokenSignalNodes && S.brokenSignalNodes.length && S.meshes && S.meshes.carGeo &&
        !(typeof G !== 'undefined' && (G.over || G.inBuilding || G.floor || G.inPipe))){
      for (let bi = 0; bi < S.brokenSignalNodes.length; bi++){
        const bn = S.brokenSignalNodes[bi];
        if (!bn.signalBroken || !bn.signalFromRat) continue;
        const zoneR = (bn.clearR || 3.4) + 2.2;
        const zoneR2 = zoneR * zoneR;
        const near = [];
        const gcx = Math.floor(bn.x / GAP_CELL), gcz = Math.floor(bn.z / GAP_CELL);
        for (let ix = gcx - 1; ix <= gcx + 1; ix++){
          const row = (ix + 2048) * 4096;
          for (let iz = gcz - 1; iz <= gcz + 1; iz++){
            const list = _gapGrid.get(row + (iz + 2048));
            if (!list) continue;
            for (let k = 0; k < list.length; k++){
              const c = list[k];
              if (!c.active || (c.highway && Math.abs(c.y || 0) >= 1.8)) continue;
              if (dist2(c.x, c.z, bn.x, bn.z) <= zoneR2) near.push(c);
            }
          }
        }
        for (let a = 0; a < near.length; a++){
          const c1 = near[a];
          for (let b = a + 1; b < near.length; b++){
            const c2 = near[b];
            if (c1.effect?.crashed && c2.effect?.crashed) continue;
            if ((c1.speed || 0) < 0.5 && (c2.speed || 0) < 0.5) continue;
            if (Math.abs((c1.y || 0) - (c2.y || 0)) > 1.2) continue;
            const cosYaw = Math.cos(c1.yaw - c2.yaw);
            if (cosYaw > 0.72 && !c1.effect?.crashed && !c2.effect?.crashed) continue;
            if (bodyDepth(c1, c1.x, c1.z, c1.yaw, c2) <= 0.05) continue;
            const m1 = S.meshes.carGeo[c1.type] || S.meshes.carGeo.sedan;
            const m2 = S.meshes.carGeo[c2.type] || S.meshes.carGeo.sedan;
            const runCrash = () => {
              TrafficContact.crashTraffic(c1, m1, !!bn.signalFromRat, 'car');
              TrafficContact.crashTraffic(c2, m2, !!bn.signalFromRat, 'car');
            };
            if (typeof Evidence !== 'undefined') Evidence.within(bn.signalCause || (bn.signalFromRat && typeof rat !== 'undefined' ? rat : null), runCrash);
            else runCrash();
            if (typeof addText === 'function' && typeof rat !== 'undefined' && dist2(bn.x, bn.z, rat.x / 40, rat.y / 40) < 35 * 35){
              addText(bn.x * 40, bn.z * 40 - 44, '信号失灵连环撞车！', '#ff9b52', 17);
            }
            break;
          }
        }
      }
    }
  }

  function highwaySpace(car,p,y){
    return !S.cars.some(c=>c!==car && c.active && Math.abs(c.y-y)<1.9 &&
      dist2(c.x,c.z,p.x,p.z)<90 && Math.abs((c.x-p.x)*p.dz-(c.z-p.z)*p.dx)<2.05);
  }

  /* =========================================================
     10. 实例矩阵写入（原生桥接可用时走跨平台 C++ TRS/车轮批量展开）
     ========================================================= */
  const _useNativeTrs = typeof __bridge === 'function';
  function trsBuf(mesh, cap){
    let a = mesh._tideTrs;
    if (!a || a.length < cap * 9) a = mesh._tideTrs = new Float32Array(cap * 9);
    return a;
  }
  function setTrs(a, idx, px, py, pz, yaw, rx, rz, sx, sy, sz){
    const o = idx * 9;
    a[o] = px; a[o+1] = py; a[o+2] = pz;
    a[o+3] = yaw; a[o+4] = rx; a[o+5] = rz;
    a[o+6] = sx; a[o+7] = sy; a[o+8] = sz;
  }
  function zeroTrs(a, idx){
    const o = idx * 9;
    a[o+6] = 0; a[o+7] = 0; a[o+8] = 0;
  }
  function bumpTrs(mesh){ mesh._tideTrsVer = (mesh._tideTrsVer || 0) + 1; }
  function lieTrs(a, idx, ox, oy, oz, destY, sinY, cosY){
    const o = idx * 9;
    const dx = a[o] - ox, dy = a[o+1] - oy, dz = a[o+2] - oz;
    const lx = cosY * dx - sinY * dz;
    const lz = sinY * dx + cosY * dz;
    a[o] = ox + cosY * lx - sinY * dy;
    a[o+1] = destY + lz;
    a[o+2] = oz - sinY * lx - cosY * dy;
    a[o+4] -= PI * 0.5;
  }

  function writeCars(dt=0){
    window.CONTACT3?.beginCars();
    const m = S.meshes;
    const cars = S.cars;
    const counts = {};
    const lit={};
    for (const t in m.carGeo) counts[t] = lit[t] = 0;
    let shadowCount = 0, wheelCount = 0, wheelCars = 0;
    let headCount = 0, tailCount = 0;
    let wBuf = null, tCarShadow = null, tHeadPool = null, tTailPool = null;
    if (_useNativeTrs){
      wBuf = m.roadWheels._tideWheels || (m.roadWheels._tideWheels = new Float32Array(MAX_CARS * 16));
      tCarShadow = trsBuf(m.carShadow, MAX_CARS);
      tHeadPool = trsBuf(m.headPool, MAX_CARS);
      tTailPool = trsBuf(m.tailPool, MAX_CARS);
    }

    for (let i = 0; i < S.highways.length; i++) S.highways[i]._n = 0;

    const px = S.playerRef ? S.playerRef.x : null, pz = S.playerRef ? S.playerRef.z : null;
    const paveReady = !!(window.CR3 && CR3.pavingReady && CR3.pavingReady());
    const hasBridge = !paveReady && !!S.city.bridgeAt;
    const hasContact = !!window.CONTACT3;
    const STREET_MAX_D2 = 195 * 195, HIGH_MAX_D2 = 278 * 278, SLOPE_D2 = 72 * 72, STEER_D2 = 82 * 82;
    const carFrame = (S._carFrame = ((S._carFrame || 0) + 1) & 1023);
    const lamps = globalThis.DAY3?.view.lamps ?? 1;
    const lampsOn = lamps > .005;

    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active) continue;
      const type = m.carGeo[car.type] ? car.type : 'sedan';
      if (counts[type] >= MAX_CARS) continue;
      const set = m.carGeo[type];
      if (!set) continue;
      const d2 = px == null ? 0 : ((car.x - px) * (car.x - px) + (car.z - pz) * (car.z - pz));
      const maxD2 = (car.highway || (car.y || 0) > 1.6) ? HIGH_MAX_D2 : STREET_MAX_D2;
      const inRange = px == null || d2 <= maxD2;
      const vis = inRange && (!S.viewValid || inView(car.x, car.z, 3.8 + set.len * car.scale * .55, car.y + .75));
      const nearP = px != null && Math.abs(car.x - px) < 14 && Math.abs(car.z - pz) < 14;
      // 全球车流里大部分车不在镜头中；远处的车只计数，不做贴地采样和实例矩阵写入。
      if (!vis && !nearP){
        if (car.highway && car.loop) car.loop._n++;
        continue;
      }

      if (car.drop){
        car.slope = -car.drop * .86;
      } else if (!car.highway && tunnelHeight(car,car.x,car.z)!=null){
        const dx=Math.sin(car.yaw),dz=Math.cos(car.yaw);
        const h=tunnelHeight(car,car.x,car.z);
        const a=tunnelHeight(car,car.x-dx,car.z-dz)??h,b=tunnelHeight(car,car.x+dx,car.z+dz)??h;
        car.y=h+.0015;car.slope=Math.atan((b-a)*.5);car._paveY=NaN;
      } else if (!car.highway && paveReady){
        // 仅完全静止或微移车辆复用贴地缓存；中远距离车辆（>26m）隔帧采样双轴坡度并用 lerp 平滑过渡
        const moved2 = isFinite(car._paveX) ? ((car.x - car._paveX) ** 2 + (car.z - car._paveZ) ** 2) : 99;
        const needSlope = !isFinite(car._paveY) || moved2 > (d2 > 676 ? 0.04 : 0.0025);
        if (needSlope && (d2 <= 676 || !isFinite(car._paveY) || ((i + carFrame) & 1) === 0)){
          car._paveX = car.x; car._paveZ = car.z;
          const sample=(x,z)=>tunnelHeight(car,x,z)??CR3.pavingYAt(x,z);
          const mid = sample(car.x,car.z) ?? (car.x >= 0 && car.z >= 0 && car.x < 99 && car.z < 94 ? 0 : .013);
          if (px != null && d2 > SLOPE_D2){
            car._paveSlope = 0;
            car._paveY = mid + .0015;
          } else {
            const axles = set.wheel.axles, back = axles[0] * car.scale, front = axles[axles.length - 1] * car.scale;
            const dx = car._fx ?? Math.sin(car.yaw), dz = car._fz ?? Math.cos(car.yaw);
            const a = sample(car.x + dx * back, car.z + dz * back) ?? mid;
            const b = sample(car.x + dx * front, car.z + dz * front) ?? mid;
            const grade = Math.abs(b - a) < (front - back) * .22 ? (b - a) / (front - back) : 0;
            const targetSlope = Math.atan(grade);
            car._paveSlope = isFinite(car._paveSlope) && dt > 0 ? lerp(car._paveSlope, targetSlope, Math.min(1, dt * 14)) : targetSlope;
            car._paveY = (grade ? a - grade * back : mid) + .0015;
          }
        }
        car.y = car._paveY;
        car.slope = car._paveSlope || 0;
      } else if (!car.highway && hasBridge){
        const b = S.city.bridgeAt(car.x, car.z);
        car.slope = 0;
        if (b){
          const t = b.along(car.x, car.z);
          car.y = b.height(t) + .018;
          const sign = Math.sin(car.yaw) * b.dx + Math.cos(car.yaw) * b.dz;
          car.slope = Math.atan((b.height(t + .5) - b.height(t - .5)) * sign);
        }
      }
      const tow = car.effect?.tow;
      let heading = car.yaw + (car.effect && car.effect.skid || 0);
      if (tow && tow.align > 0 && tow.yaw != null){
        // 装上平板拖车时按最短转角将偏斜车身平滑摆正，与板车同向。
        const delta = Math.atan2(Math.sin(tow.yaw - heading), Math.cos(tow.yaw - heading));
        heading += delta * tow.align;
      }
      if (hasContact && d2 < 52 * 52 && !(tow?.lift > .35)) CONTACT3.car(car, set, heading);
      if (car.highway && car.loop) car.loop._n++;
      car.lightIndex=-1;
      if (!vis || car.effect?.exploded) continue; // WRECK3 owns the burned body until tow completion.
      const idx = counts[type]++;
      const slopeScale = tow ? (1 - (tow.align || 0)) : 1;
      const slopeEff = (car.slope && slopeScale > 0.001) ? (car.slope * slopeScale) : 0;
      const baseX = car.x + (tow ? tow.x : 0);
      const baseY = car.y - 4.9 * (car.drop || 0) ** 2 + (tow ? tow.lift : 0);
      const baseZ = car.z + (tow ? tow.z : 0);
      if (!car.effect?.crashed) car.wheelRoll = ((car.wheelRoll || 0) + car.speed * dt / (set.wheel.R * car.scale)) % TAU;

      if (_useNativeTrs){
        const steer = d2 < STEER_D2 ? (car.steer || 0) : 0;
        const wh = set.wheel, ax = wh.axles, nAx = ax.length;
        const wo = wheelCars * 16;
        wBuf[wo] = baseX; wBuf[wo+1] = baseY; wBuf[wo+2] = baseZ;
        wBuf[wo+3] = heading; wBuf[wo+4] = slopeEff; wBuf[wo+5] = car.scale;
        wBuf[wo+6] = car.wheelRoll || 0; wBuf[wo+7] = steer;
        wBuf[wo+8] = wh.track; wBuf[wo+9] = wh.R; wBuf[wo+10] = wh.tire;
        wBuf[wo+11] = nAx;
        wBuf[wo+12] = nAx > 0 ? ax[0] : 0;
        wBuf[wo+13] = nAx > 1 ? ax[1] : 0;
        wBuf[wo+14] = nAx > 2 ? ax[2] : 0;
        wBuf[wo+15] = nAx > 3 ? ax[3] : 0;
        wheelCars++;
        wheelCount += nAx * 2;
        let bRoll = 0;
        if (car.roll && Math.abs(car.roll) > 0.002 && d2 < STEER_D2 && slopeScale > 0.001){
          bRoll = car.roll * slopeScale;
        }
        setTrs(trsBuf(set.paintMesh, MAX_CARS), idx, baseX, baseY, baseZ, heading, -slopeEff, bRoll, car.scale, car.scale, car.scale);
        setTrs(trsBuf(set.trimMesh, MAX_CARS), idx, baseX, baseY, baseZ, heading, -slopeEff, bRoll, car.scale, car.scale, car.scale);
        car.lightIndex = lit[type]++;
        setTrs(trsBuf(set.lightMesh, MAX_CARS), car.lightIndex, baseX, baseY, baseZ, heading, -slopeEff, bRoll, car.scale, car.scale, car.scale);
        set.paintMesh.setColorAt(idx, car.color);
        if (!tow){
          setTrs(tCarShadow, shadowCount++, car.x, car.y + .0018, car.z, heading, -slopeEff, 0, set.wid * car.scale * 1.32, 1, set.len * car.scale * 1.02);
        }
        if (tow) continue;
        const fx = heading === car.yaw && car._fx !== undefined ? car._fx : Math.sin(heading);
        const fz = heading === car.yaw && car._fz !== undefined ? car._fz : Math.cos(heading);
        const front = car.length3 * .5 + 1.16, rear = car.length3 * .5 + .214;
        if (lampsOn){
          setTrs(tHeadPool, headCount++, car.x + fx * front, car.y + .008, car.z + fz * front, heading, -slopeEff, 0, car.width3 * 1.22, 1, 2.85);
        }
        if (lampsOn || d2 < 95 * 95){
          setTrs(tTailPool, tailCount++, car.x - fx * rear, car.y + .007, car.z - fz * rear, heading, -slopeEff, 0, car.width3 * 1.12, 1, 1.45);
        }
        continue;
      }

      _qYaw.setFromAxisAngle(Y_AXIS, heading);
      if (slopeEff) _qYaw.multiply(_qTmp.setFromAxisAngle(X_AXIS, -slopeEff));
      _v.set(baseX, baseY, baseZ);
      _sv.set(car.scale, car.scale, car.scale);
      // 车轮与阴影保持贴地矩阵，车身叠加柔和的过弯悬架侧倾
      _m.compose(_v, _qYaw, _sv);
      const steer = d2 < STEER_D2 ? (car.steer || 0) : 0;
      wheelCount = A3.writeWheels(m.roadWheels, set.wheel, wheelCount, car.wheelRoll || 0, _m, steer);

      if (car.roll && Math.abs(car.roll) > 0.002 && d2 < STEER_D2 && slopeScale > 0.001){
        _qSwing.copy(_qYaw).multiply(_qTmp.setFromAxisAngle(Z_AXIS, car.roll * slopeScale));
        _m.compose(_v, _qSwing, _sv);
      }
      set.paintMesh.setMatrixAt(idx, _m);
      set.trimMesh.setMatrixAt(idx, _m);
      car.lightIndex=lit[type]++;
      set.lightMesh.setMatrixAt(car.lightIndex,_m);
      set.paintMesh.setColorAt(idx, car.color);

      /* 影子 */
      if (!tow){
        _v.set(car.x, car.y + .0018, car.z);
        _sv.set(set.wid * car.scale * 1.32, 1, set.len * car.scale * 1.02);
        _m.compose(_v, _qYaw, _sv);
        m.carShadow.setMatrixAt(shadowCount++, _m);
      }

      if (tow) continue;
      /* 车头 / 车尾地面光池 */
      const fx = heading === car.yaw && car._fx !== undefined ? car._fx : Math.sin(heading);
      const fz = heading === car.yaw && car._fz !== undefined ? car._fz : Math.cos(heading);
      const front = car.length3 * .5 + 1.16, rear = car.length3 * .5 + .214;
      if (lampsOn){
        _v.set(car.x + fx * front, car.y + .008, car.z + fz * front);
        _sv.set(car.width3 * 1.22, 1, 2.85);
        _m.compose(_v, _qYaw, _sv);
        m.headPool.setMatrixAt(headCount++, _m);
      }
      if (lampsOn || d2 < 95 * 95){
        _v.set(car.x - fx * rear, car.y + .007, car.z - fz * rear);
        _sv.set(car.width3 * 1.12, 1, 1.45);
        _m.compose(_v, _qYaw, _sv);
        m.tailPool.setMatrixAt(tailCount++, _m);
      }
    }

    for (let t in m.carGeo){
      const set = m.carGeo[t];
      const n = counts[t] || 0;
      const had = set._prevN || 0;
      set.paintMesh.count = n;
      set.trimMesh.count = n;
      set.lightMesh.count = lit[t];
      set.paintMesh.visible = n > 0;
      set.trimMesh.visible = n > 0;
      set.lightMesh.visible = lit[t] > 0;
      if (n > 0 || had > 0){
        set.lightMesh.material.color.setScalar(.49+.72*lamps);
        if (_useNativeTrs){
          bumpTrs(set.paintMesh); bumpTrs(set.trimMesh);
          if (lit[t] > 0 || (set._prevLit || 0) > 0) bumpTrs(set.lightMesh);
        } else {
          set.paintMesh.instanceMatrix.needsUpdate = true;
          set.trimMesh.instanceMatrix.needsUpdate = true;
          if (lit[t] > 0 || (set._prevLit || 0) > 0) set.lightMesh.instanceMatrix.needsUpdate = true;
        }
        if (set.paintMesh.instanceColor) set.paintMesh.instanceColor.needsUpdate = true;
      }
      set._prevN = n; set._prevLit = lit[t];
    }
    m.roadWheels.count=wheelCount;
    m.roadWheels.visible=wheelCount>0;
    if (_useNativeTrs){
      m.roadWheels._tideWheelCars = wheelCars;
      if (wheelCount > 0 || S._prevWheels > 0) m.roadWheels._tideWheelsVer = (m.roadWheels._tideWheelsVer || 0) + 1;
    } else if(wheelCount>0 || S._prevWheels>0)m.roadWheels.instanceMatrix.needsUpdate=true;
    S._prevWheels=wheelCount;
    m.carShadow.count = shadowCount;
    m.carShadow.visible = shadowCount > 0;
    if(shadowCount>0 || S._prevCarShadow>0){ if (_useNativeTrs) bumpTrs(m.carShadow); else m.carShadow.instanceMatrix.needsUpdate = true; }
    S._prevCarShadow=shadowCount;
    m.headPool.count = headCount;
    m.headPool.material.opacity=.34*lamps;
    m.tailPool.material.opacity=.019+.30*lamps;
    m.headPool.visible = headCount > 0 && lamps>.005;
    if((headCount>0 && lamps>.005) || S._prevHead>0){ if (_useNativeTrs) bumpTrs(m.headPool); else m.headPool.instanceMatrix.needsUpdate = true; }
    S._prevHead=m.headPool.visible?headCount:0;
    m.tailPool.count = tailCount;
    m.tailPool.visible = tailCount > 0;
    if(tailCount>0 || S._prevTail>0){ if (_useNativeTrs) bumpTrs(m.tailPool); else m.tailPool.instanceMatrix.needsUpdate = true; }
    S._prevTail=tailCount;
  }

  function peopleToDraw(){
    const list=S.drawList;
    list.length=0;
    if(!S.models)return list;
    const actors=WorldManager.streetActors();
    for(const kind of ['npcs','owners'])for(const n of actors[kind]){
      if(n.floor===1 || n.state==='sleep' || S.models[kind].get(n)?.group.visible)continue;
      const x=n.x/40,z=n.y/40;
      if(dist2(x,z,S.playerRef.x,S.playerRef.z)>160*160)continue;
      let y;
      if(n._clWhY!=null && Math.abs(x-n._clWhX)<.35 && Math.abs(z-n._clWhZ)<.35){
        y=n._clWhY;
      }else{
        y=S.city.walkHeightAt?.(x,z)||0;
        n._clWhX=x;n._clWhZ=z;n._clWhY=y;
      }
      if(S.viewValid && !inView(x,z,1.65,y+1))continue;
      if(list.length>=PED_CAPACITY)break;
      let p=S.proxies.get(n);
      if(!p){
        const l=n.look||{};
        const hat=l.hatKind==='helmet'?'helmet':(l.hatKind==='cap'||l.hatKind==='guardcap'?'cap':null);
        const acc=hat||(l.prop==='briefcase'?'briefcase':l.prop==='camera'?'camera':l.bag?'bag':null);
        p={active:true,id:n.seed||0,scale:l.scale||1,pose:'stand',idleSeed:n.bob||0,
          look:{shirt:new THREE.Color(l.shirt||0x95634e),pants:new THREE.Color(l.pants||0x394554),
            hair:new THREE.Color(l.hair||0x382d28),skin:new THREE.Color(l.skin||0xe1b28b),
            accColor:new THREE.Color(hat?(l.hatColor||l.hat||0xf2c94c):(l.bagColor||0x4a362e)),acc,
            band:l.top==='reflective'?'vest':null,bandColor:new THREE.Color(0xd8e030)}};
        S.proxies.set(n,p);
      }
      p.x=x;p.z=z;p.y=y+(n.prankLift||0)+(n.launched?.z||0);
      p.source=n;
      p.yaw=PI/2-(n.ang||0);p.phase=n.stepPhase||0;
      p.moving=(n.walkSpeed??Math.hypot(n.vx,n.vy))>8;
      p.swing=p.moving?Math.cos(p.phase-.19)*.39:0;p.bob=p.moving?.015*Math.sin(p.phase*2):0;
      p.seatMix=n.seatMix||0;p.pose=p.seatMix>.5?'sit':'stand';
      p.crate=!n.dropped && n.look?.prop==='crate';
      p.phone=n.activity==='phoneCheck';p.gesture=n.activity==='greet' || n.activity==='explain' || n.activity==='browse';
      p.lying=n.dead || n.state==='downed' || n.state==='slip' || n.state==='poopBuried' || n.state==='poopFaint';
      p.umbrella=n.umb>.35;
      setPedColors(p.look,list.length);
      list.push(p);
    }
    return list;
  }

  const farLeft={},farRight={};
  function writePeds(){
    const m = S.meshes;
    const peds = peopleToDraw();
    let bandCount = 0;
    let hatCount = 0;
    let phoneCount = 0;
    let dogCount = 0;
    let umbCount = 0;
    let sitting = 0;
    let maxVisSlot = 0;
    let tTorso = null, tHead = null, tHair = null, tThigh = null, tLegs = null, tArms = null;
    let tAcc = null, tShadow = null, tBand = null, tHat = null, tPhone = null, tDog = null, tUmb = null;
    if (_useNativeTrs){
      const pCap = Math.max(peds.length, WARM_PED_SLOTS);
      tTorso = trsBuf(m.pedTorso, pCap);
      tHead = trsBuf(m.pedHead, pCap);
      tHair = trsBuf(m.pedHair, pCap);
      tThigh = trsBuf(m.pedThigh, pCap * 2);
      tLegs = trsBuf(m.pedLegs, pCap * 2);
      tArms = trsBuf(m.pedArms, pCap * 2);
      tAcc = trsBuf(m.pedAcc, pCap);
      tShadow = trsBuf(m.pedShadow, pCap);
      tBand = trsBuf(m.pedBand, pCap);
      tHat = trsBuf(m.pedHat, pCap);
      tPhone = trsBuf(m.pedPhone, pCap);
      tDog = trsBuf(m.pedDog, MAX_PETS);
      tUmb = trsBuf(m.pedUmbrella, pCap);
    }

    // 宠物狗跟随带狗的真实 G.npcs（近景骨骼与远景简模统一渲染）。
    {
      const actors = WorldManager.streetActors();
      for (const n of actors.npcs){
        if (dogCount >= MAX_PETS) break;
        if (!n.pet || n.dead || n.floor === 1) continue;
        const px = n.x / 40, pz = n.y / 40;
        if (dist2(px, pz, S.playerRef.x, S.playerRef.z) > 120 * 120) continue;
        const py = S.city.walkHeightAt?.(px, pz) || 0;
        if (S.viewValid && !inView(px, pz, 2.4, py + 0.6)) continue;
        const s = n.look?.scale || 1;
        let yaw = PI / 2 - (n.ang || 0);
        const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
        const ds = 0.78 * (0.85 + s * 0.15);
        let bx = px - sinY * 0.62 * s + cosY * 0.30 * s;
        let bz = pz - cosY * 0.62 * s - sinY * 0.30 * s;
        let hop = Math.abs(Math.sin((n.stepPhase || 0) * 1.4)) * 0.02;
        if (n.dogReact && n.dogReact.until > G.t){
          const rdx = n.dogReact.x / 40 - bx, rdz = n.dogReact.y / 40 - bz;
          const rd = Math.hypot(rdx, rdz) || 1;
          yaw = Math.atan2(rdx, rdz);
          bx += (rdx / rd) * 0.22;
          bz += (rdz / rd) * 0.22;
          hop = Math.abs(Math.sin(G.t * 14)) * 0.055;
        }
        const dogBlocked = (gx, gz) => !!(S.city?.isSea?.(gx, gz) ||
          (CONTACT3.ready && CONTACT3.blocked(gx * 40, gz * 40, 8, 0, 0.5)));
        if (dogBlocked(bx, bz)){
          const altX = px - sinY * 0.56 * s - cosY * 0.30 * s;
          const altZ = pz - cosY * 0.56 * s + sinY * 0.30 * s;
          if (!dogBlocked(altX, altZ)){ bx = altX; bz = altZ; }
          else { bx = lerp(px, bx, 0.25); bz = lerp(pz, bz, 0.25); }
        }
        const by = S.city.walkHeightAt?.(bx, bz) ?? py;
        if (_useNativeTrs){
          setTrs(tDog, dogCount++, bx, by + hop, bz, yaw, 0, 0, ds, ds, ds);
        } else {
          _v.set(bx, by + hop, bz);
          _sv.set(ds, ds, ds);
          _qTmp.setFromAxisAngle(Y_AXIS, yaw);
          _m.compose(_v, _qTmp, _sv);
          m.pedDog.setMatrixAt(dogCount++, _m);
        }
      }
    }

    const pedTick = (S._pedTick = ((S._pedTick || 0) + 1));
    const prx = S.playerRef.x, prz = S.playerRef.z;
    for (let i = 0; i < peds.length; i++){
      const p = peds[i];
      const vis = p.active && (!S.viewValid || inView(p.x, p.z, 3.6, (p.y || 0) + 1.2));
      if (vis && S.city.walkHeightAt && p.pathKind==='walk') {
        if (p._wHX === undefined || Math.abs(p.x - p._wHX) > 0.35 || Math.abs(p.z - p._wHZ) > 0.35){
          const y=S.city.walkHeightAt(p.x,p.z);
          p._wHY=(y??(p.x>=0&&p.z>=0&&p.x<99&&p.z<94?0:.013))+.002;
          p._wHX=p.x;p._wHZ=p.z;
        }
        p.y=p._wHY;
      }

      if (!vis){
        if (p.active && p.pose === 'sit') sitting++;
        if (!p._zeroed){
          if (_useNativeTrs){
            zeroTrs(tTorso, i); zeroTrs(tHead, i); zeroTrs(tHair, i);
            zeroTrs(tThigh, i * 2); zeroTrs(tThigh, i * 2 + 1);
            zeroTrs(tLegs, i * 2); zeroTrs(tLegs, i * 2 + 1);
            zeroTrs(tArms, i * 2); zeroTrs(tArms, i * 2 + 1);
            zeroTrs(tAcc, i); zeroTrs(tShadow, i);
          } else {
            _m.makeScale(0, 0, 0);
            m.pedTorso.setMatrixAt(i, _m);
            m.pedHead.setMatrixAt(i, _m);
            m.pedHair.setMatrixAt(i, _m);
            m.pedThigh.setMatrixAt(i*2,_m);m.pedThigh.setMatrixAt(i*2+1,_m);
            m.pedLegs.setMatrixAt(i * 2, _m);
            m.pedLegs.setMatrixAt(i * 2 + 1, _m);
            m.pedArms.setMatrixAt(i * 2, _m);
            m.pedArms.setMatrixAt(i * 2 + 1, _m);
            m.pedAcc.setMatrixAt(i, _m);
            m.pedShadow.setMatrixAt(i, _m);
          }
          p._zeroed = true;
          p._skipSafe = false;
        }
        continue;
      }
      const prevSlots = S._prevSlotSrc || (S._prevSlotSrc = []);
      const sameSlot = prevSlots[i] === p.source;
      prevSlots[i] = p.source;
      if (sameSlot && !p._zeroed && p._skipSafe && !S.wet && !p.lying && ((i & 1) !== (pedTick & 1))){
        const pdx = p.x - prx, pdz = p.z - prz;
        if (pdx * pdx + pdz * pdz > 42 * 42){
          maxVisSlot = i + 1;
          continue;
        }
      }
      p._zeroed = false;
      maxVisSlot = i + 1;
      const _b0 = bandCount, _h0 = hatCount, _ph0 = phoneCount, _u0 = umbCount;
      const s = p.scale;
      const isSit = p.pose === 'sit';
      const n=p.source||p;
      const hip=RIGHUMAN.gaitPose(farLeft,farRight,p.phase,n.stepLength||.54,
        n.runMix||0,n.stepWeight||0,0,0);
      const baseY=p.y+lerp((hip-.832)*s+(p.moving?0:p.bob),.46-.86*s,p.seatMix||0);
      const sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);

      /* 头：等待时左右张望，坐下时略低头看手机 */
      let headYaw = 0, headPitch = 0;
      if (isSit){
        headYaw = Math.sin(S.simTime * 0.55 + p.idleSeed) * 0.22;
        headPitch = p.phone ? 0.34 : 0.08;
      } else if (!p.moving){
        headYaw = Math.sin(S.simTime * 0.9 + p.idleSeed) * 0.55;
        if (p.phone) headPitch = 0.30;
      } else {
        headYaw = Math.sin(p.phase * 0.5 + p.idleSeed) * 0.08;
      }
      if(p.survey>0)headYaw=.76*Math.sin(p.survey*5);
      if(n.attention>0){
        const a=n.ang-n.lookAngle;
        headYaw=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.93,.93);
        headPitch=n.lookDown;
      }else if(n.lookBoth)headYaw=n.lookBoth*.78;

      const hipY = baseY + 0.86 * s;
      const swing = p.swing;
      const legOff = .093 * s;
      const shY = baseY + 1.335 * s;
      const armOff = .224 * s;
      const acc = p.look && p.look.acc;
      const takingPhoto = acc === 'camera' && !p.moving && !p.lying && !p.phone &&
        (n.activity === 'photo' || n.state === 'watch' && n.flash > 0 ||
         n === p && p.routine?.action === 'photo' && (S.simTime + p.idleSeed) % 6 < 1.5);
      const accOn = p.lying ? null : acc;

      if (_useNativeTrs){
        /* 上身 */
        setTrs(tTorso, i, p.x, baseY, p.z, p.yaw, 0, 0, s, s, s);
        /* 头与发 */
        const hYaw = p.yaw + headYaw;
        const neckH = 1.447 * s;
        const shP = headPitch ? Math.sin(headPitch) : 0;
        const chP = headPitch ? Math.cos(headPitch) : 1;
        const hx = p.x - (shP ? Math.sin(hYaw) * shP * neckH : 0);
        const hy = baseY + neckH * (1 - chP);
        const hz = p.z - (shP ? Math.cos(hYaw) * shP * neckH : 0);
        setTrs(tHead, i, hx, hy, hz, hYaw, headPitch, 0, s, s, s);
        setTrs(tHair, i, hx, hy, hz, hYaw, headPitch, 0, s, s, s);
        /* 腿 */
        const sit = p.seatMix || 0;
        for (let side = 0; side < 2; side++){
          const sign = side === 0 ? -1 : 1;
          const foot = side === 0 ? farLeft : farRight;
          const ang = lerp(foot.thigh, -1.48, sit);
          const lx = p.x + cosY * legOff * sign, lz = p.z - sinY * legOff * sign;
          const shift = -.409 * s * Math.sin(ang), drop = .409 * s * Math.cos(ang);
          setTrs(tThigh, i * 2 + side, lx + sinY * shift * .5, hipY - drop * .5, lz + cosY * shift * .5, p.yaw, ang, 0, .15 * s, .441 * s, .17 * s);
          const bend = lerp(foot.thigh + foot.knee + .18 * foot.ankle, .114, sit);
          setTrs(tLegs, i * 2 + side, lx + sinY * shift, hipY - drop, lz + cosY * shift, p.yaw, bend, 0, s, .524 * s, s);
        }
        /* 臂 */
        for (let side = 0; side < 2; side++){
          const sign = side === 0 ? -1 : 1;
          let ang = -sign * swing * 0.72;
          let zRot = sign * 0.10;
          if (isSit){ ang = -0.55 + sign * 0.06; zRot = sign * 0.10; }
          if (p.crate){ ang = -1.28; zRot = sign * 0.18; }
          else if (p.phone && side === 1){ ang = -1.10; zRot = -0.30; }
          else if (takingPhoto){ ang = -1.38; zRot = -sign * .22; }
          else if (acc === 'briefcase' && side === 1){ ang = 0.10; zRot = 0.16; }
          else if (p.gesture && side === 1){ ang = -0.85 + Math.sin(S.simTime * 2.4 + p.idleSeed) * 0.38; zRot = -0.48; }
          setTrs(tArms, i * 2 + side, p.x + cosY * armOff * sign, shY, p.z - sinY * armOff * sign, p.yaw, ang, zRot, s, s, s);
        }
        /* 配件 */
        if (accOn === 'helmet' || accOn === 'cap' || accOn === 'sou'){
          setTrs(tHat, hatCount, hx, hy, hz, hYaw, headPitch, 0, s, s, s);
          m.pedHat.setColorAt(hatCount, p.look.accColor);
          hatCount++;
          zeroTrs(tAcc, i);
        } else if (accOn){
          let ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0;
          if (accOn === 'bag'){ ax = 0.275; ay = 1.02; az = -0.02; sx = 0.20; sy = 0.30; sz = 0.13; }
          else if (accOn === 'briefcase'){ ax = 0.305; ay = 0.92; az = 0.02; sx = 0.24; sy = 0.22; sz = 0.10; }
          else if (accOn === 'camera'){ ax = 0; ay = takingPhoto ? 1.31 : 1.14; az = takingPhoto ? .554 : .172; sx = 0.19; sy = 0.12; sz = 0.10; }
          else if (accOn === 'backpack'){ ax = 0; ay = 1.16; az = -0.24; sx = 0.29; sy = 0.34; sz = 0.15; }
          else if (accOn === 'headband'){ ay = 1.625; sx = 0.245; sy = 0.04; sz = 0.245; }
          else if (accOn === 'beanie'){ ay = 1.66; sx = 0.245; sy = 0.10; sz = 0.245; }
          setTrs(tAcc, i, p.x + cosY * ax * s + sinY * az * s, baseY + ay * s, p.z - sinY * ax * s + cosY * az * s, p.yaw, 0, 0, sx * s, sy * s, sz * s);
        } else {
          zeroTrs(tAcc, i);
        }
        /* 渔民搬箱 / 背心 */
        if (p.crate && !p.lying){
          setTrs(tBand, bandCount, p.x + sinY * 0.30 * s, baseY + 1.02 * s, p.z + cosY * 0.30 * s, p.yaw, 0, 0, 0.40 * s, 0.27 * s, 0.27 * s);
          m.pedBand.setColorAt(bandCount, _crateCol);
          bandCount++;
        } else if (p.look && p.look.band && !p.lying){
          const by = p.look.band === 'vest' ? 1.18 : 0.96;
          setTrs(tBand, bandCount, p.x, baseY + by * s, p.z, p.yaw, 0, 0, 0.43 * s, (p.look.band === 'vest' ? 0.032 : 0.045) * s, 0.245 * s);
          m.pedBand.setColorAt(bandCount, p.look.bandColor);
          bandCount++;
        }
        /* 手机屏 */
        if (p.phone && !p.crate && !p.lying){
          setTrs(tPhone, phoneCount++, p.x + sinY * 0.24 * s + cosY * 0.17 * s, baseY + 1.24 * s, p.z + cosY * 0.24 * s - sinY * 0.17 * s, p.yaw, -0.25, 0, 0.075 * s, 0.135 * s, 0.012 * s);
        }
        /* 雨伞 */
        if (!p.lying && (p.umbrella ?? S.wet) &&
            !(typeof TIDE_MARINA !== 'undefined' && TIDE_MARINA.inHall(p.x, p.z))){
          setTrs(tUmb, umbCount, p.x, baseY, p.z, p.yaw, 0, 0, s, s, s);
          m.pedUmbrella.setColorAt(umbCount, _umbCols[p.id & 3]);
          umbCount++;
        }
        p._skipSafe = !p.lying && !isSit && _b0 === bandCount && _h0 === hatCount && _ph0 === phoneCount && _u0 === umbCount;
        if (p.lying){
          const oy = p.y + .86 * s, dy = p.y + .19 * s;
          lieTrs(tTorso, i, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tHead, i, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tHair, i, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tArms, i * 2, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tArms, i * 2 + 1, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tLegs, i * 2, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tLegs, i * 2 + 1, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tThigh, i * 2, p.x, oy, p.z, dy, sinY, cosY);
          lieTrs(tThigh, i * 2 + 1, p.x, oy, p.z, dy, sinY, cosY);
        }
        /* 影子 */
        const shS = (isSit ? 0.72 : 0.62) * s;
        setTrs(tShadow, i, p.x, p.y + 0.004, p.z, p.yaw, 0, 0, shS, 1, shS);
        if (isSit) sitting++;
        continue;
      }

      _qYaw.setFromAxisAngle(Y_AXIS, p.yaw);

      /* 上身 */
      _v.set(p.x, baseY, p.z);
      _sv.set(s, s, s);
      _m.compose(_v, _qYaw, _sv);
      m.pedTorso.setMatrixAt(i, _m);

      _qTmp.setFromAxisAngle(Y_AXIS, headYaw);
      _qHead.setFromAxisAngle(X_AXIS, headPitch);
      _qSwing.copy(_qYaw).multiply(_qTmp).multiply(_qHead);
      // 绕颈根俯仰，保持低头看手机时头、头发和帽子仍在肩上。
      _v.set(0,1.447*s,0).applyQuaternion(_qSwing);
      _v.set(p.x-_v.x,baseY+1.447*s-_v.y,p.z-_v.z);
      _m.compose(_v,_qSwing,_sv);
      m.pedHead.setMatrixAt(i,_m);m.pedHair.setMatrixAt(i,_m);

      /* 腿：站立反相摆动；坐下时大腿前伸 */
      for (let side = 0; side < 2; side++){
        const sign = side === 0 ? -1 : 1;
        const foot=side===0?farLeft:farRight;
        const sit=p.seatMix||0,ang=lerp(foot.thigh,-1.48,sit);
        const x=p.x+cosY*legOff*sign,z=p.z-sinY*legOff*sign;
        const shift=-.409*s*Math.sin(ang),drop=.409*s*Math.cos(ang);
        _qTmp.copy(_qYaw).multiply(_qSwing.setFromAxisAngle(X_AXIS,ang));
        _v.set(x+sinY*shift*.5,hipY-drop*.5,z+cosY*shift*.5);
        _m.compose(_v,_qTmp,_sv.set(.15*s,.441*s,.17*s));
        m.pedThigh.setMatrixAt(i*2+side,_m);
        const bend=lerp(foot.thigh+foot.knee+.18*foot.ankle,.114,sit);
        _qTmp.copy(_qYaw).multiply(_qSwing.setFromAxisAngle(X_AXIS,bend));
        _v.set(x+sinY*shift,hipY-drop,z+cosY*shift);
        _m.compose(_v,_qTmp,_sv.set(s,.524*s,s));
        m.pedLegs.setMatrixAt(i*2+side,_m);
      }

      /* 臂：行走反相；手机 / 相机 / 货箱 / 公文包各有姿势 */
      _sv.setScalar(s);
      for (let side = 0; side < 2; side++){
        const sign = side === 0 ? -1 : 1;
        let ang = -sign * swing * 0.72;
        let zRot = sign * 0.10;
        if (isSit){
          ang = -0.55 + sign * 0.06;
          zRot = sign * 0.10;
        }
        if (p.crate){
          ang = -1.28; zRot = sign * 0.18;
        } else if (p.phone && side === 1){
          ang = -1.10; zRot = -0.30;
        } else if (takingPhoto){
          ang = -1.38; zRot = -sign * .22;
        } else if (acc === 'briefcase' && side === 1){
          ang = 0.10; zRot = 0.16;
        } else if (p.gesture && side === 1){
          ang = -0.85 + Math.sin(S.simTime * 2.4 + p.idleSeed) * 0.38;
          zRot = -0.48;
        }
        _qSwing.setFromAxisAngle(X_AXIS, ang);
        _qHead.setFromAxisAngle(Z_AXIS, zRot);
        _qTmp.copy(_qYaw).multiply(_qSwing).multiply(_qHead);
        _v.set(p.x + cosY * armOff * sign, shY, p.z - sinY * armOff * sign);
        _m.compose(_v, _qTmp, _sv);
        m.pedArms.setMatrixAt(i * 2 + side, _m);
      }

      /* 配件：安全帽 / 棒球帽 / 渔民雨帽用专用帽型 */
      if (accOn === 'helmet' || accOn === 'cap' || accOn === 'sou'){
        m.pedHead.getMatrixAt(i,_m);
        m.pedHat.setMatrixAt(hatCount,_m);
        m.pedHat.setColorAt(hatCount, p.look.accColor);
        hatCount++;
        _m.makeScale(0, 0, 0);
        m.pedAcc.setMatrixAt(i, _m);
      } else if (accOn){
        let ax = 0, ay = 0, az = 0, sx = 0, sy = 0, sz = 0;
        if (accOn === 'bag'){
          ax = 0.275; ay = 1.02; az = -0.02;
          sx = 0.20; sy = 0.30; sz = 0.13;
        } else if (accOn === 'briefcase'){
          ax = 0.305; ay = 0.92; az = 0.02;
          sx = 0.24; sy = 0.22; sz = 0.10;
        } else if (accOn === 'camera'){
          ax = 0; ay = takingPhoto?1.31:1.14; az = takingPhoto?.554:.172;
          sx = 0.19; sy = 0.12; sz = 0.10;
        } else if (accOn === 'backpack'){
          ax = 0; ay = 1.16; az = -0.24;
          sx = 0.29; sy = 0.34; sz = 0.15;
        } else if (accOn === 'headband'){
          ay = 1.625; sx = 0.245; sy = 0.04; sz = 0.245;
        } else if (accOn === 'beanie'){
          ay = 1.66; sx = 0.245; sy = 0.10; sz = 0.245;
        }
        _v.set(p.x + cosY * ax * s + sinY * az * s, baseY + ay * s, p.z - sinY * ax * s + cosY * az * s);
        _sv.set(sx * s, sy * s, sz * s);
        _m.compose(_v, _qYaw, _sv);
        m.pedAcc.setMatrixAt(i, _m);
      } else {
        _m.makeScale(0, 0, 0);
        m.pedAcc.setMatrixAt(i, _m);
      }

      /* 渔民搬箱：独立的木箱，置于胸前；没有箱时画反光背心 / 腰灯 */
      if (p.crate && !p.lying){
        _v.set(p.x + sinY * 0.30 * s, baseY + 1.02 * s, p.z + cosY * 0.30 * s);
        _sv.set(0.40 * s, 0.27 * s, 0.27 * s);
        _m.compose(_v, _qYaw, _sv);
        m.pedBand.setMatrixAt(bandCount, _m);
        m.pedBand.setColorAt(bandCount, _crateCol);
        bandCount++;
      } else if (p.look && p.look.band && !p.lying){
        let by = p.look.band === 'vest' ? 1.18 : 0.96;
        _v.set(p.x, baseY + by * s, p.z);
        _sv.set(0.43 * s, (p.look.band === 'vest' ? 0.032 : 0.045) * s, 0.245 * s);
        _m.compose(_v, _qYaw, _sv);
        m.pedBand.setMatrixAt(bandCount, _m);
        m.pedBand.setColorAt(bandCount, p.look.bandColor);
        bandCount++;
      }

      /* 手机屏：等待 / 排队 / 坐着时的一块冷光小面片 */
      if (p.phone && !p.crate && !p.lying){
        const py = baseY + 1.24 * s;
        _v.set(p.x + sinY * 0.24 * s + cosY * 0.17 * s, py, p.z + cosY * 0.24 * s - sinY * 0.17 * s);
        _sv.set(0.075 * s, 0.135 * s, 0.012 * s);
        _qHead.setFromAxisAngle(X_AXIS, -0.25);
        _qTmp.copy(_qYaw).multiply(_qHead);
        _m.compose(_v, _qTmp, _sv);
        m.pedPhone.setMatrixAt(phoneCount++, _m);
      }

      /* 雨伞：雨雪天统一复用同一把程序化伞 */
      if (!p.lying && (p.umbrella ?? S.wet) &&
          !(typeof TIDE_MARINA!=='undefined' && TIDE_MARINA.inHall(p.x,p.z))){
        _v.set(p.x, baseY, p.z);
        _sv.set(s, s, s);
        _qTmp.copy(_qYaw);
        _m.compose(_v, _qTmp, _sv);
        m.pedUmbrella.setMatrixAt(umbCount, _m);
        m.pedUmbrella.setColorAt(umbCount, _umbCols[p.id & 3]);
        umbCount++;
      }

      p._skipSafe = !p.lying && !isSit && _b0 === bandCount && _h0 === hatCount && _ph0 === phoneCount && _u0 === umbCount;
      // 倒地的人离开骨骼细节范围后仍保持平躺，不能在远景中突然站起。
      if(p.lying){
        const transform=S.fallen||(S.fallen=new THREE.Matrix4());
        const axis=_v.set(cosY,0,-sinY);
        transform.makeRotationAxis(axis,-PI/2);
        _v.set(p.x,p.y+.86*s,p.z).applyMatrix4(transform);
        transform.setPosition(p.x-_v.x,p.y+.19*s-_v.y,p.z-_v.z);
        for(const part of [m.pedTorso,m.pedHead,m.pedHair,m.pedArms,m.pedLegs,m.pedThigh]){
          const count=part===m.pedArms || part===m.pedLegs || part===m.pedThigh?2:1;
          for(let j=0;j<count;j++){
            const id=i*count+j;
            part.getMatrixAt(id,_m);part.setMatrixAt(id,_m.premultiply(transform));
          }
        }
      }
      /* 影子 */
      _v.set(p.x, p.y + 0.004, p.z);
      _sv.set((isSit ? 0.72 : 0.62) * s, 1, (isSit ? 0.72 : 0.62) * s);
      _m.compose(_v, _qYaw, _sv);
      m.pedShadow.setMatrixAt(i, _m);
      if (isSit) sitting++;
    }

    const syncSub=(mesh,cnt,key,hasCol)=>{
      const prev=S[key]||0;
      mesh.count=cnt;mesh.visible=cnt>0;
      if(cnt>0||prev>0){
        if(_useNativeTrs)bumpTrs(mesh);
        else mesh.instanceMatrix.needsUpdate=true;
        if(hasCol&&mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
      S[key]=cnt;
    };
    syncSub(m.pedBand,bandCount,'_prevBand',true);
    syncSub(m.pedHat,hatCount,'_prevHat',true);
    syncSub(m.pedPhone,phoneCount,'_prevPhone',false);
    syncSub(m.pedDog,dogCount,'_prevDog',false);
    syncSub(m.pedUmbrella,umbCount,'_prevUmb',true);

    const prevSlots = S._prevPedSlots || 0;
    const flushColors = !!S._pedColorDirty;
    S._pedColorDirty = false;
    for (let k in m.pedParts){
      const mesh = m.pedParts[k];
      mesh.count = (k === 'pedLegs' || k === 'pedArms' || k==='pedThigh') ? maxVisSlot * 2 : maxVisSlot;
      mesh.visible = maxVisSlot > 0;
      if (maxVisSlot > 0 || prevSlots > 0){ if (_useNativeTrs) bumpTrs(mesh); else mesh.instanceMatrix.needsUpdate = true; }
      if (flushColors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    m.pedShadow.count = maxVisSlot;
    m.pedShadow.visible = maxVisSlot > 0;
    if (maxVisSlot > 0 || prevSlots > 0){ if (_useNativeTrs) bumpTrs(m.pedShadow); else m.pedShadow.instanceMatrix.needsUpdate = true; }
    S._prevPedSlots = maxVisSlot;
    S._sitting = sitting;
  }

  const _colArrival = () => (_colArrival._c ??= new THREE.Color(0x8fffe0));
  const _colIdleSign = () => (_colIdleSign._c ??= new THREE.Color(0xffd68a));
  const _colIdlePool = () => (_colIdlePool._c ??= new THREE.Color(0x5a8aa8));
  function writeStreetFurniture(forceStatic){
    const m = S.meshes;
    let brokenBench = 0, brokenStop = 0, anyArrival = false;
    for (let i = 0; i < S.benches.length && i < MAX_BENCH; i++) if (S.benches[i].broken) brokenBench++;
    for (let i = 0; i < S.busStops.length && i < MAX_STOPS; i++){
      if (S.busStops[i].broken) brokenStop++;
      else if (S.busStops[i].arrival > 0) anyArrival = true;
    }
    const staticKey = (S._benchGen || 0) + ':' + S.benches.length + ':' + brokenBench + ':' + S.busStops.length + ':' + brokenStop;
    const rebuildStatic = forceStatic || S._furnKey !== staticKey;
    if (rebuildStatic){
      S._furnKey = staticKey;
      window.CONTACT3?.streetFurniture(S.benches,m.pedGeo.benchParts,S.busStops,MAX_BENCH,MAX_STOPS,WALK_Y);
      let bi = 0;
      for (let i = 0; i < S.benches.length && bi < MAX_BENCH; i++){
        const b = S.benches[i];
        if(b.broken)continue;
        _qYaw.setFromAxisAngle(Y_AXIS, b.yaw || 0);
        _v.set(b.x, b.y != null ? b.y : 0.15, b.z);
        _sv.set(1, 1, 1);
        _m.compose(_v, _qYaw, _sv);
        m.benchMesh.setMatrixAt(bi++, _m);
      }
      m.benchMesh.count = bi;
      m.benchMesh.visible = bi > 0;
      m.benchMesh.instanceMatrix.needsUpdate = true;

      let si = 0;
      for (let i = 0; i < S.busStops.length && si < MAX_STOPS; i++){
        const st = S.busStops[i];
        if(st.broken)continue;
        _qYaw.setFromAxisAngle(Y_AXIS, st.yaw || 0);
        _v.set(st.x, st.y || WALK_Y, st.z);
        _sv.set(1, 1, 1);
        _m.compose(_v, _qYaw, _sv);
        m.busPoleMesh.setMatrixAt(si, _m);
        m.busSignMesh.setMatrixAt(si, _m);
        m.busSignFace.setMatrixAt(si, _m);
        si++;
      }
      m.busPoleMesh.count = si; m.busPoleMesh.visible = si > 0;
      m.busSignMesh.count = si; m.busSignMesh.visible = si > 0;
      m.busSignFace.count = si; m.busSignFace.visible = si > 0;
      m.busPoleMesh.instanceMatrix.needsUpdate = true;
      m.busSignMesh.instanceMatrix.needsUpdate = true;
      m.busSignFace.instanceMatrix.needsUpdate = true;
    }

    S._furnTick = (S._furnTick || 0) + 1;
    if (!rebuildStatic && !anyArrival && (S._furnTick & 7) !== 1) return;
    let si = 0;
    for (let i = 0; i < S.busStops.length && si < MAX_STOPS; i++){
      const st = S.busStops[i];
      if(st.broken)continue;
      if (st.arrival > 0){
        m.busSignMesh.setColorAt(si, _colArrival());
        m.busPoolMesh.setColorAt(si, _colArrival());
      } else {
        m.busSignMesh.setColorAt(si, _colIdleSign());
        m.busPoolMesh.setColorAt(si, _colIdlePool());
      }
      const pulse = 1.4 + (st.arrival > 0 ? Math.min(1, st.arrival) * 1.8 : Math.sin(S.simTime * 1.6 + i) * 0.08);
      _qYaw.setFromAxisAngle(Y_AXIS, st.yaw || 0);
      _v.set(st.x, (st.y || WALK_Y) + 0.006, st.z);
      _sv.set(pulse, 1, pulse);
      _m.compose(_v, _qYaw, _sv);
      m.busPoolMesh.setMatrixAt(si, _m);
      si++;
    }
    m.busPoolMesh.count = si; m.busPoolMesh.visible = si > 0;
    if (m.busSignMesh.instanceColor) m.busSignMesh.instanceColor.needsUpdate = true;
    m.busPoolMesh.instanceMatrix.needsUpdate = true;
    if (m.busPoolMesh.instanceColor) m.busPoolMesh.instanceColor.needsUpdate = true;
  }

  /* =========================================================
     11. 构建 / 状态
     ========================================================= */
  function makeGroup(){
    const group = new THREE.Group();
    group.name = 'city20:life';
    return group;
  }

  function buildCarMeshes(group){
    const geos = buildCarGeos();
    const wheels=S.meshes.roadWheels=new THREE.InstancedMesh(A3.roadWheel(),A3.vehicleFinish(),MAX_CARS*6);
    wheels.name='cars-wheels';wheels.frustumCulled=false;
    wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    wheels.count=0;group.add(wheels);
    const paintMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.265,metalness:.17});
    const trimMat=A3.vehicleFinish();
    window.SURFACE3?.apply(paintMat,'gloss',true);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false, fog: true });
    const carGeo = {};
    for (let t in geos){
      const g = geos[t];
      const paintMesh = new THREE.InstancedMesh(g.paint, paintMat, MAX_CARS);
      const trimMesh = new THREE.InstancedMesh(g.trim, trimMat, MAX_CARS);
      const lightMesh = new THREE.InstancedMesh(g.lights, lightMat, MAX_CARS);
      paintMesh.name = 'cars-' + t + '-paint';
      trimMesh.name = 'cars-' + t + '-trim';
      lightMesh.name = 'cars-' + t + '-lights';
      paintMesh.frustumCulled = false;
      trimMesh.frustumCulled = false;
      lightMesh.frustumCulled = false;
      paintMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      trimMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      lightMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      paintMesh.count = 0; trimMesh.count = 0; lightMesh.count = 0;
      paintMesh.visible = false; trimMesh.visible = false; lightMesh.visible = false;
      group.add(paintMesh, trimMesh, lightMesh);
      carGeo[t] = {paintMesh,trimMesh,lightMesh,mount:g.mount,len:g.len,wid:g.wid,roof:g.roof,wheel:g.wheel};
    }
    return carGeo;
  }

  function buildPedMeshes(group){
    const geos = buildPedGeos();
    const lambert = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const lambertVC = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    window.SURFACE3?.group({lambert,lambertVC},{lambert:'cloth',lambertVC:'plaster'},true);
    const basic = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: true });
    const partDefs = [
      ['pedTorso', geos.torso, PED_CAPACITY],
      ['pedHead', geos.head, PED_CAPACITY],
      ['pedHair', geos.hair, PED_CAPACITY],
      ['pedThigh',geos.thigh,PED_CAPACITY*2],
      ['pedLegs', geos.leg, PED_CAPACITY * 2],
      ['pedArms', geos.arm, PED_CAPACITY * 2],
      ['pedAcc', geos.acc, PED_CAPACITY]
    ];
    const parts = {};
    const meshes = {};
    for (let i = 0; i < partDefs.length; i++){
      const name = partDefs[i][0];
      const mat=name==='pedAcc'?basic:(name==='pedHead'||name==='pedLegs'?lambertVC:lambert);
      const mesh = new THREE.InstancedMesh(partDefs[i][1], mat, partDefs[i][2]);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      group.add(mesh);
      parts[name] = mesh;
      meshes[name] = mesh;
    }
    const hatMesh = new THREE.InstancedMesh(geos.hat, lambertVC, PED_CAPACITY);
    hatMesh.name = 'pedHat';
    hatMesh.frustumCulled = false;
    hatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    hatMesh.count = 0;
    group.add(hatMesh);

    const bandMesh = new THREE.InstancedMesh(geos.band, basic, PED_CAPACITY);
    bandMesh.name = 'pedBand';
    bandMesh.frustumCulled = false;
    bandMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bandMesh.count = 0;
    group.add(bandMesh);
    meshes.pedBand = bandMesh;
    meshes.pedHat = hatMesh;

    /* 手机屏：加色小面片，只在等待/排队时出现 */
    const phoneMat = new THREE.MeshBasicMaterial({
      color: 0xd9fbff, toneMapped: false, fog: true, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const phoneMesh = new THREE.InstancedMesh(geos.phone, phoneMat, PED_CAPACITY);
    phoneMesh.name = 'pedPhone';
    phoneMesh.frustumCulled = false;
    phoneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    phoneMesh.count = 0;
    phoneMesh.renderOrder = 3;
    group.add(phoneMesh);
    meshes.pedPhone = phoneMesh;

    /* 宠物狗：顶点色，1 个 draw call */
    const dogMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91});
    window.SURFACE3?.apply(dogMat,'fur',true);
    const dogMesh = new THREE.InstancedMesh(geos.dog, dogMat, MAX_PETS);
    dogMesh.name = 'pedDog';
    dogMesh.castShadow=dogMesh.receiveShadow=true;
    dogMesh.frustumCulled = false;
    dogMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dogMesh.count = 0;
    group.add(dogMesh);
    meshes.pedDog = dogMesh;

    const umbMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const umbMesh = new THREE.InstancedMesh(geos.umbrella, umbMat, PED_CAPACITY);
    umbMesh.name = 'pedUmbrella';
    umbMesh.frustumCulled = false;
    umbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    umbMesh.count = 0;
    group.add(umbMesh);
    meshes.pedUmbrella = umbMesh;

    meshes.pedParts = parts;
    meshes.pedGeo = geos;
    return meshes;
  }

  function buildStreetFurniture(group){
    const geos = S.meshes.pedGeo;
    const benchMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.075});
    window.SURFACE3?.apply(benchMat,'wood',true);
    const benchMesh = new THREE.InstancedMesh(geos.bench, benchMat, MAX_BENCH);
    benchMesh.name = 'life-bench';
    benchMesh.frustumCulled = false;
    benchMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    benchMesh.count = 0;
    group.add(benchMesh);

    const poleParts = [
      cylGeo(.042,2.55,12,0x41474d,0,1.275,0,false),
      cylGeo(.062,.173,12,0x343943,0,.0865,0,false),
      cylGeo(.08,.034,12,0x32363f,0,.017,0,false),
      cylGeo(.044,.065,12,0xd0ac51,0,.87,0,false),
      boxGeo(0.62, 0.38, 0.06, 0xd8d4c8, 0, 2.34, 0),
      boxGeo(0.10, 0.10, 0.10, 0x2c2e33, 0, 0.05, 0),
      boxGeo(0.34, 0.05, 0.06, 0x2c2e33, 0, 2.12, 0)
    ];
    const poleGeo = mergeGeos(poleParts);
    const poleMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.41});
    window.SURFACE3?.apply(poleMat,'metal',true);
    const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, MAX_STOPS);
    poleMesh.name = 'busstop-pole';
    poleMesh.frustumCulled = false;
    poleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    poleMesh.count = 0;
    group.add(poleMesh);

    const signGeo = boxGeo(0.50, 0.22, 0.022, 0xffd68a, 0, 2.34, 0.042);
    const signMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, vertexColors: true, toneMapped: false, fog: true,
      transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const signMesh = new THREE.InstancedMesh(signGeo, signMat, MAX_STOPS);
    signMesh.name = 'busstop-sign';
    signMesh.frustumCulled = false;
    signMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    signMesh.count = 0;
    signMesh.renderOrder = 3;
    group.add(signMesh);

    const signTex = busSignTexture();
    S.textures.push(signTex);
    const faceMat = new THREE.MeshBasicMaterial({
      map: signTex, transparent: true, depthWrite: false, toneMapped: false, fog: true
    });
    const faceGeo = new THREE.PlaneGeometry(0.50, 0.22);
    faceGeo.translate(0, 2.34, 0.057);
    const faceMesh = new THREE.InstancedMesh(faceGeo, faceMat, MAX_STOPS);
    faceMesh.name = 'busstop-signface';
    faceMesh.frustumCulled = false;
    faceMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    faceMesh.count = 0;
    faceMesh.renderOrder = 4;
    group.add(faceMesh);

    const glowTex = S.textures && S.textures[1];
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0.32, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0x8fe3ff, toneMapped: false, fog: true
    });
    const poolMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), poolMat, MAX_STOPS);
    poolMesh.geometry.rotateX(-PI / 2);
    poolMesh.name = 'busstop-pool';
    poolMesh.frustumCulled = false;
    poolMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    poolMesh.count = 0;
    poolMesh.renderOrder = 2;
    group.add(poolMesh);

    return { benchMesh: benchMesh, busPoleMesh: poleMesh, busSignMesh: signMesh, busSignFace: faceMesh, busPoolMesh: poolMesh };
  }

  function buildShadowPools(group){
    const shadowTex = radialTex(64, 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
    const glowTex = radialTex(64, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');
    S.textures = [shadowTex, glowTex];

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex, transparent: true, depthWrite: false, color: 0x000000, fog: true
    });
    const carShadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), shadowMat, MAX_CARS);
    carShadow.geometry.rotateX(-PI / 2);
    carShadow.name = 'car-shadow';
    carShadow.frustumCulled = false;
    carShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    carShadow.count = 0;
    carShadow.renderOrder = 1;
    group.add(carShadow);

    const pedShadow = new THREE.InstancedMesh(carShadow.geometry, shadowMat, PED_CAPACITY);
    pedShadow.name = 'ped-shadow';
    pedShadow.frustumCulled = false;
    pedShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pedShadow.count = 0;
    pedShadow.renderOrder = 1;
    group.add(pedShadow);

    const headMat = new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0.34, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xffe2b0, toneMapped: false, fog: true
    });
    const headPool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), headMat, MAX_CARS);
    headPool.geometry.rotateX(-PI / 2);
    headPool.name = 'headlight-pool';
    headPool.frustumCulled = false;
    headPool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    headPool.count = 0;
    headPool.renderOrder = 2;
    group.add(headPool);

    const tailMat = new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0.32, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xff2418, toneMapped: false, fog: true
    });
    const tailPool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), tailMat, MAX_CARS);
    tailPool.geometry.rotateX(-PI / 2);
    tailPool.name = 'taillight-pool';
    tailPool.frustumCulled = false;
    tailPool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    tailPool.count = 0;
    tailPool.renderOrder = 2;
    group.add(tailPool);

    return { carShadow: carShadow, pedShadow: pedShadow, headPool: headPool, tailPool: tailPool };
  }

  function dispose(){
    if (!S) return;
    const g = S.group;
    if (g && g.parent) g.parent.remove(g);
    if (g){
      g.traverse(function(o){
        if (o.geometry) o.geometry.dispose();
        if (o.material){
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (let i = 0; i < mats.length; i++) if (mats[i] && mats[i].dispose) mats[i].dispose();
        }
      });
    }
    if (S.textures) for (let i = 0; i < S.textures.length; i++) S.textures[i].dispose();
    S = null;
  }

  function build(scene, city){
    if (typeof THREE === 'undefined') return null;
    dispose();
    ensureMath();
    if (!city && typeof CITY3D !== 'undefined') city = CITY3D;
    if (!city) return null;

    const rows = city._ground || city.minimapData?.()?.groundRows || [];
    const cols = city.COLS || 495, rws = city.ROWS || 376;

    S = {
      group: makeGroup(),
      city: city,
      cols: cols,
      rows: rws,
      groundRows: rows,
      rng: mulberry32(hashStr('citylife|' + (city.stats ? JSON.stringify(city.stats().seed || 0) : '') + '|2.0') || 0x9e3779b9),
      simTime: 0,
      wf: 1,
      ready: false,
      inited: false,
      paused: false,
      lastPlayer: null,
      camera: null,
      viewValid: false,
      cars: [],
      highways: [],
      meshes: {},
      textures: [],
      audit: newTrafficAudit(),
      seeding: false,
      anchors: [],
      busStops: [],
      benches: [],
      hazards: []
    };

    S.net = buildPolyNetwork(city);
    buildLineBuckets(city);
    S.walkPaths = buildWalkPaths(city, S.net.lines, groundCharAt, S.cols, MAP.ground.objs);
    S.highways = buildHighwayLoops(city, S.net.nodes);
    S.anchors = buildPlaceAnchors(city);
    S.busStops = buildBusStops(city);

    const group = S.group;
    S.meshes.carGeo = buildCarMeshes(group);
    const pedMeshes = buildPedMeshes(group);
    for (let k in pedMeshes) S.meshes[k] = pedMeshes[k];
    const pools = buildShadowPools(group);
    S.meshes.carShadow = pools.carShadow;
    S.meshes.pedShadow = pools.pedShadow;
    S.meshes.headPool = pools.headPool;
    S.meshes.tailPool = pools.tailPool;
    const furniture = buildStreetFurniture(group);
    S.meshes.benchMesh = furniture.benchMesh;
    S.meshes.busPoleMesh = furniture.busPoleMesh;
    S.meshes.busSignMesh = furniture.busSignMesh;
    S.meshes.busSignFace = furniture.busSignFace;
    S.meshes.busPoolMesh = furniture.busPoolMesh;

    for (let i = 0; i < STREET_CARS; i++){
      S.cars.push({
        id: i, active: false, highway: false, type: 'sedan', color: new THREE.Color(0xffffff),
        x: 0, z: 0, y: STREET_Y, yaw: 0, speed: 0, cruise: 8, scale: 1, gap: 999,
        lineId: null, zone: null, stuckT: 0,
        busHold: 0, busCooldown: 0, busStop: null
      });
    }
    for (let i = 0; i < HIGHWAY_CARS; i++){
      S.cars.push({
        id: STREET_CARS + i, active: false, highway: true, type: 'sedan', color: new THREE.Color(0xffffff),
        x: 0, z: 0, y: 6, yaw: 0, speed: 0, cruise: 20, scale: 1, gap: 999,
        loop: null, loopId: null, stuckT: 0
      });
    }
    S.proxies=new WeakMap();
    S.drawList=[];
    primePedColors(S.rng);
    S.ready = true;
    return group;
  }

  function newTrafficAudit(){
    return {carSpawns:0,carInView:0,carMinDist:999,carRecycle:0,carRecycleMin:999};
  }

  function respawnAll(player, camera){
    prepareView(camera);
    S.audit=newTrafficAudit();
    S.playerRef=player;
    S.seeding = true;
    S.benches = []; S._benchSig = ''; S._benchGen = (S._benchGen || 0) + 1;
    S.ambCalls = [];
    S.fireCalls = [];
    clearHazards();
    for(const loop of S.highways)if(loop.gates)for(const g of loop.gates){g.node.clearing=null;g.node.clearingAt=null;g.node.clearingStallAt=null;}
    for (let i = 0; i < S.cars.length; i++){
      S.cars[i].active = false;
      S.cars[i].effect = null;
      S.cars[i].ambJob = null;
      S.cars[i].fireJob = null;
      S.cars[i].fireLeave = null;
    }
    initTraffic(player);
    S.lastPlayer = { x: player.x, z: player.z };
    warmup(14, player, camera);
    S.planT = TRAFFIC_PLAN_INTERVAL;
    S.seeding = false;
    syncBenches(player);
    writeCars();
    writePeds();
    writeStreetFurniture(true);
  }

  function warmup(seconds, player, camera){
    const steps = clamp(Math.ceil(seconds / 0.08), 80, 260);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++){
      S.simTime += dt;
      updateCars(dt, player, camera, true);
      for (let k = 0; k < S.busStops.length; k++){
        const st = S.busStops[k];
        if (st.arrival > 0) st.arrival = Math.max(0, st.arrival - dt);
        if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
      }
    }
    writeCars();
    writePeds();
    writeStreetFurniture(true);
  }

  function initLife(player, camera){
    respawnAll(player, camera);
    S.inited = true;
  }

  /* =========================================================
     12. 每帧 update
     ========================================================= */
  function weatherFactor(st){
    let w = st && st.weather;
    if (!w && typeof G !== 'undefined' && G.weather) w = G.weather;
    const type = typeof w === 'string' ? w : (w && (w.type || w.kind));
    S.weatherType = type || 'clear';
    S.wet = (type === 'rain' || type === 'storm' || type === 'snow');
    if (type === 'rain' || type === 'storm') return 0.86;
    if (type === 'snow') return 0.80;
    if (type === 'fog') return 0.90;
    if (type === 'gale') return 0.82;
    return 1;
  }

  function update(dt, camera, st){
    if (!S || !S.group) return;
    st = st || {};
    const indoor = !!st.indoor;
    if (indoor){
      S.group.visible = false;
      S.paused = true;
      S.indoor = true;
      return;
    }
    S.group.visible = true;
    S.indoor = false;
    if(S.inited && (st.paused || typeof G3!=='undefined' && G3.paused ||
        typeof G!=='undefined' && (!G.running || G.over))){
      S.paused = true;
      return;
    }
    S.paused = false;
    dt = clamp(num(dt, 0.016), 0, 0.06);
    if (dt <= 0) return;

    let player = st.player;
    if (!player || !isFinite(player.x) || !isFinite(player.z)){
      player = S.lastPlayer || { x: 49, z: 47 };
    }
    S.playerRef = player;
    S.wf = weatherFactor(st);

    prepareView(camera);

    if (!S.inited){
      initLife(player, camera);
      return;
    }

    // 全域统一车流：玩家瞬移/跨区不会重置车流，车辆继续在全城各条道路上行驶。
    if (S.lastPlayer){
      S.lastPlayer.x = player.x; S.lastPlayer.z = player.z;
    } else {
      S.lastPlayer = { x: player.x, z: player.z };
    }

    S.simTime += dt;
    for (let i = 0; i < S.busStops.length; i++){
      const st = S.busStops[i];
      if (st.arrival > 0) st.arrival = Math.max(0, st.arrival - dt);
      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
    }
    if (!S.benchOrigin || dist(player.x, player.z, S.benchOrigin.x, S.benchOrigin.z) > 18){
      syncBenches(player);
    }
    if (!S.seeding) planTraffic(dt, player, false);
    updateCars(dt, player, camera, false);
    writeCars(dt);
    writePeds();
    writeStreetFurniture();
  }

  /* =========================================================
     13. 统计
     ========================================================= */
  function countDrawCalls(){
    if (!S || !S.group || !S.group.visible) return 0;
    let n = 0;
    S.group.traverse(function(o){
      if (o.isMesh && o.visible && o.count !== 0) n++;
    });
    return n;
  }

  function stats(){
    const out = {
      version: VERSION,
      built: !!(S && S.group),
      visible: !!(S && S.group && S.group.visible),
      paused: S ? !!S.paused : true,
      indoor: S ? !!S.indoor : false,
      cars: 0, streetCars: 0, highwayCars: 0,
      pedestrians: 0, peds: 0,
      nearCars: 0, closeCars: 0,
      nearPeds: 0, closePeds: 0,
      carBands: { r40: 0, r60: 0, r80: 0, r100: 0 },
      pedBands: { r40: 0, r60: 0, r80: 0, r100: 0 },
      nearRadius: NEAR_R, closeRadius: CLOSE_R,
      carTypes: { sedan: 0, taxi: 0, van: 0, truck: 0, bus: 0, container: 0, pickup: 0 },
      byClass: { highway: 0, expressway: 0, arterial: 0, street: 0, local: 0, ramp: 0 },
      avgSpeedByClass: {},
      carTypesByDistrict: {},
      roadClasses: {},
      identities: { office: 0, tourist: 0, worker: 0, runner: 0, fisher: 0, child: 0, resident: 0, shopper: 0 },
      identitiesByDistrict: {},
      identityLabels: IDENTITY_LABEL,
      pedPaths: { walk: 0, open: 0, post: 0, ring: 0 },
      byDistrict: {},
      anchorPeds: 0, streetPeds: 0, sitting: 0, queueing: 0, browsing: 0,
      carrying: 0, playing: 0, pets: 0, phones: 0,
      benches: 0, busStops: 0, anchorSites: 0,
      deck: { cars: 0, maxDeviation: 0, minY: 0, maxY: 0 },
      drawCalls: countDrawCalls(),
      netMode: S && S.net ? S.net.mode : 'none',
      edges: S && S.net ? S.net.edges.length : 0,
      nodes: S && S.net ? S.net.nodes.length : 0,
      roadLines: S && S.net && S.net.lines ? S.net.lines.length : 0,
      intersections: S && S.net ? (S.net.intersections || 0) : 0,
      walkPaths: S && S.walkPaths ? S.walkPaths.length : 0,
      highways: S ? S.highways.length : 0,
      maxCars: MAX_CARS, maxPeds: PED_CAPACITY,
      simTime: S ? +S.simTime.toFixed(2) : 0,
      spawn: null
    };
    if (!S) return out;
    if (S.net && S.net.lines){
      for (let i = 0; i < S.net.lines.length; i++){
        const c = S.net.lines[i].cls || 'street';
        out.roadClasses[c] = (out.roadClasses[c] || 0) + 1;
      }
    }
    const p = S.playerRef || S.lastPlayer || { x: 49, z: 47 };
    const speedSum = {}, speedN = {};
    out.deck.minY = 999; out.deck.maxY = -999;
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (!c.active) continue;
      out.cars++;
      if (c.highway) out.highwayCars++; else out.streetCars++;
      if (out.carTypes[c.type] != null) out.carTypes[c.type]++;
      const dk = normDistrict(c.dkind);
      if (!out.carTypesByDistrict[dk]) out.carTypesByDistrict[dk] = { sedan: 0, taxi: 0, van: 0, truck: 0, bus: 0, container: 0, pickup: 0 };
      out.carTypesByDistrict[dk][c.type] = (out.carTypesByDistrict[dk][c.type] || 0) + 1;
      const cc = c.cls || 'street';
      if (out.byClass[cc] != null) out.byClass[cc]++;
      speedSum[cc] = (speedSum[cc] || 0) + (c.cruise || c.speed || 0);
      speedN[cc] = (speedN[cc] || 0) + 1;
      if (c.highway){
        out.deck.cars++;
        const dy = c.deckY != null ? c.deckY : (c.loop ? c.loop.y : c.y);
        const dev = Math.abs(c.y - dy);
        if (dev > out.deck.maxDeviation) out.deck.maxDeviation = dev;
        if (c.y < out.deck.minY) out.deck.minY = c.y;
        if (c.y > out.deck.maxY) out.deck.maxY = c.y;
      }
      const d = dist(c.x, c.z, p.x, p.z);
      if (d <= NEAR_R) out.nearCars++;
      if (d <= CLOSE_R) out.closeCars++;
      if (d <= 40) out.carBands.r40++;
      if (d <= 60) out.carBands.r60++;
      if (d <= 80) out.carBands.r80++;
      if (d <= 100) out.carBands.r100++;
    }
    for (const k in speedSum) out.avgSpeedByClass[k] = +(speedSum[k] / speedN[k]).toFixed(2);
    if (out.deck.cars === 0){ out.deck.minY = 0; out.deck.maxY = 0; }
    out.deck.maxDeviation = +out.deck.maxDeviation.toFixed(3);
    out.deck.minY = +out.deck.minY.toFixed(2);
    out.deck.maxY = +out.deck.maxY.toFixed(2);

    const liveNpcs = WorldManager.streetActors().npcs;
    for (let i = 0; i < liveNpcs.length; i++){
      const n = liveNpcs[i];
      if (!n || n.dead || n.floor === 1) continue;
      const nx = n.x / 40, nz = n.y / 40;
      const dkind = districtKindAt(nx, nz);
      const qdk = normDistrict(dkind);
      const ident = n.kind || 'walker';
      out.pedestrians++;
      out.peds++;
      if (out.identities[ident] != null) out.identities[ident]++;
      if (!out.identitiesByDistrict[qdk]) out.identitiesByDistrict[qdk] = {};
      out.identitiesByDistrict[qdk][ident] = (out.identitiesByDistrict[qdk][ident] || 0) + 1;
      out.byDistrict[dkind] = (out.byDistrict[dkind] || 0) + 1;
      if (n.post) out.anchorPeds++; else out.streetPeds++;
      if ((n.seatMix || 0) > .5) out.sitting++;
      if (n.post && n.post.type === 'queue') out.queueing++;
      if (n.post && n.post.type === 'browse') out.browsing++;
      if (!n.dropped && n.look?.prop === 'crate') out.carrying++;
      if (n.post && n.post.type === 'play') out.playing++;
      if (n.pet) out.pets++;
      if (n.activity === 'phoneCheck') out.phones++;
      const d = dist(nx, nz, p.x, p.z);
      if (d <= NEAR_R) out.nearPeds++;
      if (d <= CLOSE_R) out.closePeds++;
      if (d <= 40) out.pedBands.r40++;
      if (d <= 60) out.pedBands.r60++;
      if (d <= 80) out.pedBands.r80++;
      if (d <= 100) out.pedBands.r100++;
    }
    out.benches = S.benches.length;
    out.busStops = S.busStops.length;
    out.anchorSites = S.anchors.length;
    out.drawn = {
      dogs: S.meshes.pedDog ? S.meshes.pedDog.count : 0,
      phones: S.meshes.pedPhone ? S.meshes.pedPhone.count : 0,
      umbrellas: S.meshes.pedUmbrella ? S.meshes.pedUmbrella.count : 0,
      benches: S.meshes.benchMesh ? S.meshes.benchMesh.count : 0,
      busSigns: S.meshes.busSignFace ? S.meshes.busSignFace.count : 0
    };
    out.spawn = {
      carSpawns: S.audit.carSpawns, carInView: S.audit.carInView,
      carMinDist: +S.audit.carMinDist.toFixed(1),
      carRecycle: S.audit.carRecycle, carRecycleMin: +S.audit.carRecycleMin.toFixed(1),
    };
    const lineCovered = new Set();
    let slowStreet = 0, movingStreet = 0, streetSpeedSum = 0, hwSpeedSum = 0, hwMoving = 0;
    let hotLines = 0, hotCars = 0, hotSlow = 0;
    if (S.lines) for (const b of S.lines) if (b.hot) hotLines++;
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (!c.active) continue;
      if (c.highway){ hwSpeedSum += c.speed || 0; hwMoving++; continue; }
      if (c.effect?.crashed) continue;
      const lid = c.edge ? c.edge.roadId : c.lineId;
      if (lid) lineCovered.add(lid);
      movingStreet++; streetSpeedSum += c.speed || 0;
      if ((c.speed || 0) < 1.2) slowStreet++;
      if (c.edge && c.edge._hot){ hotCars++; if ((c.speed || 0) < 1.2) hotSlow++; }
    }
    out.traffic = {
      phase: S.planPhase || 'day',
      rush: !!S.planRush, lines: S.lines ? S.lines.length : 0, coveredLines: lineCovered.size,
      hotLines, hotCars, hotSlow,
      targetStreet: S.zones ? S.zones.reduce(function(n, z){ return n + z.target; }, 0) : 0,
      activeStreet: out.streetCars, activeHighway: out.highwayCars,
      avgStreetSpeed: movingStreet ? +(streetSpeedSum / movingStreet).toFixed(2) : 0,
      avgHighwaySpeed: hwMoving ? +(hwSpeedSum / hwMoving).toFixed(2) : 0,
      slowStreet: slowStreet, audit: S.trafficAudit || null,
      zoneTargets: S.zones ? Object.fromEntries(S.zones.map(function(z){ return [z.id, z.target]; })) : {}
    };
    return out;
  }

  function debug(){
    const out = {
      stats: stats(),
      highways: S ? S.highways.map(function(h){ return { id: h.id, total: +h.total.toFixed(1), points: h.n, cars: h._n || 0 }; }) : [],
      player: S && S.playerRef ? { x: +S.playerRef.x.toFixed(2), z: +S.playerRef.z.toFixed(2) } : null,
      anchors: S ? S.anchors.map(function(a){ return { id: a.id, type: a.type, post: a.postType, identity: a.identity, x: +a.x.toFixed(1), z: +a.z.toFixed(1), yaw: +(a.yaw || 0).toFixed(2), filler: a.fillerId, district: a.district, bench: !!a.bench }; }) : [],
      busStops: S ? S.busStops.map(function(s){ return { id: s.id, x: +s.x.toFixed(1), z: +s.z.toFixed(1), yaw: +s.yaw.toFixed(2), district: s.district, arrival: +(s.arrival||0).toFixed(2) }; }) : [],
      cars: [], highwayCars: [], peds: [], carDists: [], pedDists: [], carAll: [], pedAll: []
    };
    if (S){
      for (let i = 0; i < S.cars.length; i++){
        const c = S.cars[i];
        if (!c.active) continue;
        const rec = { id: c.id, x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2), type: c.type, highway: !!c.highway, deck: c.loop ? c.loop.id : null, s: +(c.s || 0).toFixed(1) };
        if (c.highway){ if (out.highwayCars.length < 40) out.highwayCars.push(rec); }
        else if (out.cars.length < 12) out.cars.push(rec);
      }
      const pp = S.playerRef || { x: 49, z: 47 };
      for (let i = 0; i < S.cars.length; i++){
        const c = S.cars[i];
        if (!c.active) continue;
        out.carDists.push(+dist(c.x, c.z, pp.x, pp.z).toFixed(1));
        let nd = 0;
        if (!c.highway && c.edge && c.dir){
          const ln = laneOf(c.edge, c.dir);
          nd = Math.min(c.s || 0, ln.total - (c.s || 0));
        }
        out.carAll.push({ id: c.id, x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2), deckY: c.deckY != null ? +c.deckY.toFixed(2) : (c.loop ? +c.loop.y.toFixed(2) : null), yaw: +c.yaw.toFixed(3), speed: +(c.speed || 0).toFixed(2), cruise: +(c.cruise || 0).toFixed(2), mode: c.mode || '', type: c.type, color: c.colorHex || 0, dkind: c.dkind || '', zone: c.edge ? c.edge._zone : (c.zone || null), lineId: c.edge ? c.edge.roadId : (c.lineId || null), homeDistrict: c.homeDistrict || null, cls: c.cls || '', nodeDist: +nd.toFixed(1), highway: !!c.highway, deck: c.loop ? c.loop.id : null, active: !!c.active, busHold: +(c.busHold || 0).toFixed(2) });
      }
      out.carDists.sort(function(a, b){ return a - b; });
      const liveNpcs = WorldManager.streetActors().npcs;
      for (let i = 0; i < liveNpcs.length; i++){
        const n = liveNpcs[i];
        if (!n || n.dead || n.floor === 1) continue;
        const nx = n.x / 40, nz = n.y / 40, ny = S.city.walkHeightAt?.(nx, nz) || 0;
        out.pedDists.push(+dist(nx, nz, pp.x, pp.z).toFixed(1));
        const rec = { id: n.id, x: +nx.toFixed(2), y: +ny.toFixed(2), z: +nz.toFixed(2), yaw: +(PI / 2 - (n.ang || 0)).toFixed(3), identity: n.kind, kind: districtKindAt(nx, nz), open: !!n.post?.points, wait: +(n.restT || 0).toFixed(2), postType: n.post ? n.post.type : null, routine: n.routine?.id, pose: (n.seatMix || 0) > .5 ? 'sit' : 'stand', phone: n.activity === 'phoneCheck', pet: !!n.pet, crate: !n.dropped && n.look?.prop === 'crate', arrived: true, anchorId: n.anchorId || null };
        out.pedAll.push(rec);
        if (out.peds.length < 12) out.peds.push({ id: rec.id, x: rec.x, y: rec.y, z: rec.z, yaw: rec.yaw, identity: rec.identity, kind: rec.kind, open: rec.open, wait: rec.wait });
      }
      out.pedDists.sort(function(a, b){ return a - b; });
    }
    return out;
  }

  /* ---------------- 导出 ---------------- */
  function focus(player){
    if (!S || !player) return;
    S.lastPlayer = { x: player.x, z: player.z };
    S.playerRef = player;
    syncBenches(player);
  }

  return {
    build: build,
    update: update,
    stats: stats,
    debug: debug,
    placeAnchors: ()=>S ? S.anchors.concat(busQueueAnchors()) : [],
    peopleGeometry: ()=>S?.meshes?.pedGeo,
    inView: (x,z,y=0,radius=1.6)=>!!S && inView(x,z,radius,y+1),
    setActorModels(models){ if(S)S.models=models; },
    crossingBusy(conflict, ox, oz, rad, height = 0){
      if(!S)return false;
      for(const c of S.cars){
        if(!c.active || Math.abs((c.y || 0) - height) > 1.25)continue;
        if(ox != null && rad != null && (Math.abs(c.x-ox)>rad || Math.abs(c.z-oz)>rad))continue;
        const g=S.meshes.carGeo[c.type]||S.meshes.carGeo.sedan;
        if(conflict(c.x*40,c.z*40,Math.sin(c.yaw),Math.cos(c.yaw),c.speed*40,
            g.len*(c.scale||1)*40,g.wid*(c.scale||1)*40))return true;
      }
      return false;
    },
    // 供音效/光效/事件等只读消费方遍历附近统一车辆。
    eachCarNear(x, z, r, fn){
      if(!S || !fn)return;
      const r2=r*r;
      for(const c of S.cars){
        if(!c.active)continue;
        const dx=c.x-x, dz=c.z-z;
        if(dx*dx+dz*dz>r2)continue;
        const p = c._api || (c._api = { ref:c });
        p.x=c.x*40; p.y=c.z*40; p.speed=(c.speed||0)*40; p.kind=c.type;
        p.crashed=!!(c.effect?.crashed); p.exploded=!!(c.effect?.exploded);
        fn(p);
      }
    },
    anyCarNear(x, z, r){
      if(!S)return false;
      const r2=r*r;
      for(const c of S.cars){
        if(!c.active || c.effect?.crashed)continue;
        const dx=c.x-x, dz=c.z-z;
        if(dx*dx+dz*dz<=r2)return true;
      }
      return false;
    },
    countBurning(){
      if(!S)return 0;
      let n=0;
      for(const c of S.cars) if(c.active && c.effect?.crashed && !c.effect.exploded && c.effect.burning>0) n++;
      return n;
    },
    vehicleModel: kind=>S?.meshes?.carGeo?.[kind],
    hasCrashedCars: ()=>!!(S && S._crashedCount > 0),
    // 供跳跃踩车顶、车底破坏等实时读取附近统一车流车辆与对应网格参数。
    nearCars(x, z, r, fn){
      if(!S || !fn || !S.meshes?.carGeo)return;
      const r2=r*r;
      for(const c of S.cars){
        if(!c.active)continue;
        const dx=c.x-x, dz=c.z-z;
        if(dx*dx+dz*dz>r2)continue;
        fn(c, S.meshes.carGeo[c.type] || S.meshes.carGeo.sedan);
      }
    },
    // 只取与落点同层的车辆。飞出车道的车辆交由坠落模拟单独绘制。
    impactCars(x,y,z,r,hit){
      if(!S)return;
      for(const c of S.cars){
        if(c.active && Math.abs(c.y-y)<1.12 && Math.hypot(c.x-x,c.z-z)<r+.55)
          hit(c,S.meshes.carGeo[c.type] || S.meshes.carGeo.sedan);
      }
    },
    markHazard: markHazard,
    clearHazards: clearHazards,
    callAmbulance: callAmbulance,
    callFireTruck: callFireTruck,
    hasNet: ()=>!!(S && S.net && S.net.edges && S.net.edges.length),
    breakSignal: breakSignal,
    restoreSignal: restoreSignal,
    brokenSignals: ()=>S?.brokenSignalNodes ? S.brokenSignalNodes.slice() : [],
    hazards: ()=>S?.hazards ? S.hazards.slice() : [],
    respawn: respawnAll,
    focus: focus,
    dispose: dispose,
    VERSION: VERSION,
    MAX_CARS: MAX_CARS,
    MAX_PEDS: PED_CAPACITY
  };
})();

if (typeof window !== 'undefined') window.CL3 = CL3;
if (typeof module !== 'undefined' && module.exports) module.exports = CL3;
