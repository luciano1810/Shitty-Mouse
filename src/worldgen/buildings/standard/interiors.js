// 按 ID 绑定生产入口。缓存的模板只含空间与陈设，损毁及库存由本局持有。
const FloorPlans=(()=>{
  const PI = Math.PI;
  const CELL = 40;
  const FLOOR_H=CITY3D.FLOOR_H;

  /* =========================================================
     程序（program）定义
     ---------------------------------------------------------
     floor  = plan.grid 使用的地板字符
     light  = 该层主灯光颜色
     wall / outer / accent = 室内墙 / 外墙 / 点缀色
     required = 旧版用途物件目录，保留公开接口；摆放由房间实际用途决定
     ========================================================= */
  const PROGRAMS = {
    lobby: {
      label: '大堂', en: 'LOBBY', floor: '.', light: 0xffc078,
      wall: 0x6e5c48, outer: 0x93826a, accent: 0xb08a4a,
      required: ['reception', 'sofa', 'chair', 'table', 'rug', 'planter', 'bench', 'counter', 'luggage', 'barstool']
    },
    office: {
      label: '办公', en: 'OFFICE', floor: 'r', light: 0xd8e6ff,
      wall: 0x7a8492, outer: 0x9aa4b0, accent: 0x5f8aa8,
      required: ['desk', 'chair', 'meeting', 'whiteboard', 'shelf', 'planter', 'rug', 'counter', 'sofa', 'tv', 'boxes']
    },
    apartment: {
      label: '公寓', en: 'APARTMENT', floor: '.', light: 0xffc890,
      wall: 0x74604c, outer: 0x8e7660, accent: 0xa07850,
      required: ['bed', 'wardrobe', 'sofa', 'table', 'chair', 'rug', 'fridge', 'sink', 'tub', 'tv', 'planter']
    },
    hotel: {
      label: '酒店', en: 'HOTEL', floor: 'r', light: 0xffbf86,
      wall: 0x6a5646, outer: 0x8c745e, accent: 0xb08a52,
      required: ['bed', 'wardrobe', 'desk', 'chair', 'tv', 'minibar', 'rug', 'sink', 'tub', 'luggage', 'sofa']
    },
    retail: {
      label: '零售', en: 'RETAIL', floor: ',', light: 0xffe0b0,
      wall: 0x6c6a60, outer: 0x8e8a7c, accent: 0xa85a48,
      required: ['shelf', 'counter', 'fridge', 'freezer', 'crate', 'boxes', 'pallet', 'planter', 'bench', 'rug']
    },
    restaurant: {
      label: '餐饮', en: 'RESTAURANT', floor: '.', light: 0xffb46a,
      wall: 0x6a4e3e, outer: 0x8a6a50, accent: 0xb07040,
      required: ['table', 'chair', 'counter', 'barstool', 'hoststand', 'fridge', 'freezer', 'sink', 'shelf', 'planter', 'rug', 'tv']
    },
    gym: {
      label: '健身', en: 'GYM', floor: 'a', light: 0xcfe8ff,
      wall: 0x4e565c, outer: 0x6e7880, accent: 0x59b0a0,
      required: ['treadmill', 'weights', 'bench', 'locker', 'counter', 'shelf', 'sink', 'rug', 'planter', 'tv', 'barstool']
    },
    data: {
      label: '机房', en: 'DATA CENTER', floor: 'c', light: 0x9fd8ff,
      wall: 0x3e4856, outer: 0x5a6674, accent: 0x4a90b8,
      required: ['server', 'rack', 'counter', 'desk', 'chair', 'whiteboard', 'pipe', 'tank', 'boxes', 'crate', 'pallet', 'planter']
    },
    parking: {
      label: '停车', en: 'PARKING', floor: 'g', light: 0xc8d8e8,
      wall: 0x565a5e, outer: 0x74787a, accent: 0xc8b040,
      required: ['car', 'parkingline', 'pipe', 'tank', 'crate', 'boxes', 'locker', 'bench', 'counter', 'planter']
    },
    industrial: {
      label: '工业', en: 'INDUSTRIAL', floor: 'g', light: 0xd8e0e8,
      wall: 0x5a5c58, outer: 0x7a7c74, accent: 0xb07a38,
      required: ['crate', 'boxes', 'pallet', 'tank', 'pipe', 'shelf', 'locker', 'bench', 'counter', 'car', 'parkingline']
    },
    mechanical: {
      label: '设备层', en: 'MECHANICAL', floor: 'c', light: 0xb8d0e0,
      wall: 0x4e5458, outer: 0x6c7276, accent: 0x8a9a48,
      required: ['pipe', 'tank', 'rack', 'server', 'locker', 'crate', 'boxes', 'pallet', 'counter', 'shelf']
    },
    roof: {
      label: '屋顶', en: 'ROOFTOP', floor: 'g', light: 0x9fb4e0,
      wall: 0x5e6058, outer: 0x7e8076, accent: 0x5a8a5a,
      required: ['planter', 'bench', 'table', 'chair', 'tank', 'pipe', 'crate', 'boxes', 'shelf', 'parkingline']
    },
    medical: {
      label: '医疗', en: 'MEDICAL', floor: ',', light: 0xe8f4ff,
      wall: 0x6a7478, outer: 0x929ca0, accent: 0x5aa8a0,
      required: ['bed', 'sink', 'counter', 'shelf', 'chair', 'desk', 'tv', 'planter', 'bench', 'locker', 'tub']
    },
    school: {
      label: '学校', en: 'SCHOOL', floor: '.', light: 0xffe8c0,
      wall: 0x6e6250, outer: 0x94866c, accent: 0x4a7a9a,
      required: ['desk', 'chair', 'whiteboard', 'shelf', 'table', 'bench', 'locker', 'planter', 'boxes', 'tv']
    },
    club: {
      label: '俱乐部', en: 'CLUB', floor: 'r', light: 0xff9a7a,
      wall: 0x4c4048, outer: 0x6e5c64, accent: 0xc05a78,
      required: ['barstool', 'counter', 'sofa', 'table', 'chair', 'tv', 'rug', 'planter', 'shelf', 'fridge', 'minibar']
    },
    observatory: {
      label: '观景台', en: 'OBSERVATORY', floor: 'c', light: 0xbfd4ff,
      wall: 0x5a6068, outer: 0x808890, accent: 0x7a9ac0,
      required: ['bench', 'planter', 'table', 'chair', 'rug', 'shelf', 'counter', 'tv', 'crate', 'boxes', 'telescope']
    }
  };

  const PROGRAM_ALIASES = {
    'lobby': 'lobby', '大堂': 'lobby', 'entrance': 'lobby', 'reception': 'lobby',
    'office': 'office', '办公': 'office', 'finance': 'office', 'bank': 'office',
    'apartment': 'apartment', 'residential': 'apartment', '住宅': 'apartment', 'condo': 'apartment',
    'hotel': 'hotel', '酒店': 'hotel', 'hospitality': 'hotel',
    'retail': 'retail', 'shop': 'retail', 'store': 'retail', 'mall': 'retail', '零售': 'retail',
    'restaurant': 'restaurant', 'cafe': 'restaurant', 'bar': 'restaurant', 'food': 'restaurant', '餐饮': 'restaurant',
    'gym': 'gym', 'fitness': 'gym', '健身': 'gym',
    'data': 'data', 'data-center': 'data', 'datacenter': 'data', 'server': 'data', '机房': 'data',
    'parking': 'parking', 'garage': 'parking', '停车': 'parking',
    'industrial': 'industrial', 'factory': 'industrial', 'warehouse': 'industrial', '工业': 'industrial',
    'mechanical': 'mechanical', 'utility': 'mechanical', '设备': 'mechanical',
    'roof': 'roof', 'rooftop': 'roof', '屋顶': 'roof',
    'medical': 'medical', 'hospital': 'medical', 'clinic': 'medical', '医疗': 'medical',
    'school': 'school', 'classroom': 'school', '学校': 'school',
    'club': 'club', 'lounge': 'club', 'nightclub': 'club', '俱乐部': 'club',
    'observatory': 'observatory', 'observation': 'observatory', '观景': 'observatory'
  };

  const OPEN_PLANS = {
    lobby: true, retail: true, gym: true, data: true, parking: true,
    industrial: true, mechanical: true, roof: true, observatory: true,
    restaurant: true, club: true
  };

  // 只有铺在地面的物件可以与家具共格，椅子、花盆和行李也有实体碰撞。
  const SOFT_KINDS = { rug: 1, parkingline: 1 };

  const KIND_PROGRAM = {
    tower: 'office', office: 'office', hotel: 'hotel', apartment: 'apartment',
    house: 'apartment', shop: 'retail', mall: 'retail', factory: 'industrial',
    warehouse: 'industrial', civic: 'lobby', hospital: 'medical', school: 'school',
    parking: 'parking'
  };

  const DISTRICT_PROGRAM = {
    downtown: 'office', commercial: 'retail', residential: 'apartment',
    industrial: 'industrial', waterfront: 'industrial', civic: 'lobby',
    oldtown: 'apartment', park: 'roof'
  };

  /* =========================================================
     基础工具
     ========================================================= */
  function num(v, d){
    v = Number(v);
    return isFinite(v) ? v : d;
  }
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function ri(rng, a, b){ return a + Math.floor(rng() * (b - a + 1)); }
  function hashStr(s){
    s = String(s == null ? '' : s);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++){
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(a){
    a = a >>> 0;
    return function(){
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function lower(v){
    return String(v == null ? '' : v).trim().toLowerCase()
      .replace(/[\s_]+/g, '-');
  }
  function normProgram(v, building){
    let p = lower(v);
    if (PROGRAM_ALIASES[p]) return PROGRAM_ALIASES[p];
    if (PROGRAMS[p]) return p;
    /* 也接受 "data center" 这类被 lower 后仍带空格的值 */
    const compact = p.replace(/[^a-z]/g, '');
    if (PROGRAM_ALIASES[compact]) return PROGRAM_ALIASES[compact];
    const kind = lower(building && building.kind);
    if (KIND_PROGRAM[kind]) return KIND_PROGRAM[kind];
    const district = lower(building && (building.district && building.district.kind || building.district));
    if (DISTRICT_PROGRAM[district]) return DISTRICT_PROGRAM[district];
    return 'office';
  }
  function bboxOf(b){
    b = b || {};
    let x0 = num(b.x0, num(b.x, 0));
    let y0 = num(b.y0, num(b.y, 0));
    let x1 = (b.x1 !== undefined) ? num(b.x1, x0) : (b.w !== undefined ? x0 + num(b.w, 1) - 1 : x0);
    let y1 = (b.y1 !== undefined) ? num(b.y1, y0) : (b.d !== undefined ? y0 + num(b.d, 1) - 1 :
      (b.h !== undefined ? y0 + num(b.h, 1) - 1 : y0));
    if (b.rect){
      x0 = num(b.rect.x0, num(b.rect.x, x0));
      y0 = num(b.rect.y0, num(b.rect.y, y0));
      x1 = num(b.rect.x1, x1);
      y1 = num(b.rect.y1, y1);
    }
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    if (y1 < y0) { const t = y0; y0 = y1; y1 = t; }
    return { x0, y0, x1, y1 };
  }
  function floorRecOf(b, level){
    const arr = (b && (b.floors || b.levels)) || [];
    if (!arr.length) return { level: level };
    for (let i = 0; i < arr.length; i++){
      if (Number(arr[i] && arr[i].level) === level) return arr[i];
    }
    return arr[level] || {};
  }
  function floorLabelOf(level, program){
    if (program === 'roof') return 'ROOF';
    return level === 0 ? 'G' : String(level + 1);
  }
  function gridRow(w, ch){
    const row = new Array(w);
    for (let i = 0; i < w; i++) row[i] = ch;
    return row;
  }
  function newGrid(w, h, floorChar){
    const g = [];
    for (let y = 0; y < h; y++){
      const row = [];
      for (let x = 0; x < w; x++){
        row.push((x === 0 || y === 0 || x === w - 1 || y === h - 1) ? '#' : floorChar);
      }
      g.push(row);
    }
    return g;
  }
  function inRect(x, y, r){
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  }
  function rectsOverlap(a, b){
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  /* =========================================================
     plan(building, level)
     ========================================================= */
  const PLAN_CACHE = new Map();
  let count=0;
  const layouts=CITY3D.catalog.generators(CITY3D.allBuildings,standardLayout,{
    terminal:(p,b)=>TIDE_T1.layout(p,b,roomPoint,fitRoom,entranceInfo),
    marina:(p,b)=>TIDE_MARINA_LAYOUT.layout(p,b,roomPoint,fitRoom,entranceInfo),
    newBay:(p,b)=>newBayLayout(p,b,fitRoom,openRoom)
  });
  function standardLayout(plan,building,rec,rng){
    plan.kit=rec.publicKit||floorKit(plan,building.complex);
    if(building.thin||building.complex||plan.w<8||plan.h<8||building.floorCount===1){
      planOpenRoom(plan,building,rng);
    }else{
      buildLayout(plan,building,rec,rng);
      provideBaths(plan);
      buildOcc(plan);
      if(plan.work)fitWorkplace(plan);
      else fitSuite(plan,rng);
    }
  }
  function generate(building, level){
    level = Math.max(0, Math.round(num(level, 0)));
    const bb = bboxOf(building);
    if(building.newBay&&level===1)bb.y1=248;
    const w = Math.max(1, bb.x1 - bb.x0 + 1);
    const h = Math.max(1, bb.y1 - bb.y0 + 1);
    const rec = floorRecOf(building, level);
    const program = normProgram(rec.program || building.program, building);
    const tenant = rec.tenant || building.name || ('建筑 ' + (building.id || '?'));
    const id=building.id;
    const layoutSeed = num(rec.layout, 0);

    /* 不缓存完全一样的 plan 会被主控改坏；这里只缓存纯数据，主控拷格。 */
    const cacheKey = id + '|' + level + '|' + program + '|' + layoutSeed + '|' + w + 'x' + h;
    if (PLAN_CACHE.has(cacheKey)) return PLAN_CACHE.get(cacheKey);

    const seed = (hashStr(id + ':' + level + ':' + program) ^ (layoutSeed >>> 0) ^
      Math.imul(bb.x0 + 13, 73856093) ^ Math.imul(bb.y0 + 7, 19349663)) >>> 0;
    const rng = mulberry32(seed);
    const floorChar = PROGRAMS[program].floor;

    const plan = {
      buildingId:id,production:building.production,
      buildingName: building.name || '',
      kind: building.kind || '',
      use: building.use || '',
      district: building.district || null,
      x0: bb.x0, y0: bb.y0, x1: bb.x1, y1: bb.y1,
      w: w, h: h, level: level, storeys: building.floors?.length || building.floorCount || 1,
      program: program,
      work: rec.work,
      programLabel: rec.work?.theme || PROGRAMS[program].label,
      tenant: tenant,
      label: rec.label || (level === 0 ? 'F1' : 'F' + (level + 1)),
      floorLabel: rec.label || floorLabelOf(level, program),
      floorY: level * FLOOR_H,
      ceilY: level * FLOOR_H + 2.95,
      ceiling: program !== 'roof',
      seed: seed,
      grid: newGrid(w, h, floorChar),
      objs: [],
      doors: [],
      rooms: [],
      elevator: null,
      stairs: null,
      exit: null,
      entrance: null,
      spawn: null,
      meta: {}
    };

    if (w < 3 || h < 3){
      /* 极端小的 footprint：至少保证外层 '#'、可走中心、电梯与楼梯。
         正常城市不会走到这里，但接口不能抛错。 */
      plan.grid = newGrid(Math.max(1, w), Math.max(1, h), floorChar);
      const cx = Math.max(0, Math.floor(w / 2));
      const cy = Math.max(0, Math.floor(h / 2));
      plan.elevator = {
        x: bb.x0 + cx + 0.5, y: bb.y0 + cy + 0.5,
        wx: (bb.x0 + cx + 0.5) * CELL, wz: (bb.y0 + cy + 0.5) * CELL,
        gx: cx, gy: cy, w: 1, h: 1, front: 'S'
      };
      plan.stairs = {
        x: bb.x0 + cx + 0.5, y: bb.y0 + Math.min(h - 1, cy + 1) + 0.5,
        wx: (bb.x0 + cx + 0.5) * CELL, wz: (bb.y0 + Math.min(h - 1, cy + 1) + 0.5) * CELL,
        gx: cx, gy: Math.min(h - 1, cy + 1), w: 1, h: 1
      };
      plan.spawn = { x: (bb.x0 + cx + 0.5) * CELL, y: (bb.y0 + cy + 0.5) * CELL,
        gx: cx, gy: cy };
      plan.meta = { seed: seed, openPlan: true, kinds: 2, coverage: 1 };
      count++;
      PLAN_CACHE.set(cacheKey, plan);
      return plan;
    }
    layouts.get(id)(plan,building,rec,rng);
    if(plan.kit)fitActivities(plan);
    if(!building.airport)finishPlan(plan);
    placeLandings(plan);

    count++;
    if (PLAN_CACHE.size > 90) PLAN_CACHE.clear();
    PLAN_CACHE.set(cacheKey, plan);
    return plan;
  }

  // 紧凑楼和商场都采用薄外墙，地板边缘一圈可以走动。入口和井道跨层对齐。
  function roomPoint(p,gx,gy,extra){
    const x=p.x0+gx+.5,y=p.y0+gy+.5;
    return {x,y,wx:x*CELL,wz:y*CELL,gx,gy,...extra};
  }
  function fitRoom(p,kind,x,y,w=1,h=1,opts={}){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
      if(p.grid[j]?.[i]==null || /[#X]/.test(p.grid[j][i]))return false;
    }
    const obj={kind,x:p.x0+x,y:p.y0+y,w,h,floor:p.level,solid:true,
      seed:hashStr([p.seed,kind,x,y].join('/'))>>>0,...opts};
    p.objs.push(obj);
    if(obj.solid)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)p.grid[j][i]='X';
    return obj;
  }
  function openRoom(p,b){
    const {w,h}=p, mall=b.complex;
    const ent=p.entrance=entranceInfo(p,b);
    const dx=ent.insideX=clamp(ent.x-p.x0,0,w-1);
    const dy=ent.insideY=clamp(ent.y-p.y0,0,h-1);
    for(const row of p.grid)row.fill(PROGRAMS[p.program].floor);
    p.meta={compact:!mall,thinWalls:true,seed:p.seed,openPlan:true,roomCount:0};
    if(p.level===(b.streetLevel||0))p.exit=roomPoint(p,dx,dy,{side:ent.dir});
    const n=b.core?.stairs?.w||2;
    const front=b.core?b.core.stairs.gy+b.core.stairs.h:Math.floor(h/2);
    p._corridor={y0:front,y1:Math.min(h-1,front+1),walkY:front,walkY2:Math.min(h-1,front+1)};
    if(b.floorCount>1 || !b.floorCount){
      for(const kind of ['elevator','stairs']){
        const q=b.core?.[kind]||{gx:kind==='stairs'?w-n:0,gy:0,w:n,h:kind==='stairs'?Math.min(4,h-2):2};
        const x=p.x0+q.gx+q.w/2,y=p.y0+q.gy+q.h/2;
        p[kind]={...q,x,y,wx:x*CELL,wz:y*CELL,front:'S',name:kind.toUpperCase()};
        fitRoom(p,kind,q.gx,q.gy,q.w,q.h,{core:true});
      }
    }
    return {ent,dx,dy,front,n};
  }
  function planOpenRoom(p,b,rng){
    const {w,h}=p,mall=b.complex;
    const {ent,dx,dy,front,n}=openRoom(p,b);
    // Protect the entire door swing, both landings and the sightline along the
    // main aisle. These cells also stay clear of auxiliary interactive devices.
    const lanes=p.lanes=new Uint8Array(w*h);
    const eastWest=ent.dir==='W'||ent.dir==='E';
    const mx=Math.floor(w/2),my=Math.floor(h/2);
    function reserved(x,y){
      const vestibule=!p.level && (eastWest ? Math.abs(y-dy)<=1 && Math.abs(x-dx)<=2 :
        Math.abs(x-dx)<=1 && Math.abs(y-dy)<=2);
      const shaft=[p.elevator,p.stairs].some(q=>q && x>=q.gx && x<q.gx+q.w &&
        y>=q.gy+q.h && y<=q.gy+q.h+1);
      if(vestibule||shaft)return true;
      if(mall)return false;
      // 一条两米主通道连接两座井道，过厅与主通道相接，避免十字网格切碎房间。
      const transverse=p.stairs?front:my;
      if(p.stairs && (y===front || y===front+1) && x>0 && x<w-1)return true;
      if(!p.level){
        if(eastWest && (y===dy || y===dy-1) && Math.abs(x-dx)<=Math.ceil(w/2))return true;
        if(!eastWest && (x===dx || x===dx-1) && y>=Math.min(dy,transverse) && y<=Math.max(dy,transverse))return true;
        if(eastWest && (x===mx || x===mx-1) && y>=Math.min(dy,transverse) && y<=Math.max(dy,transverse))return true;
      }
      return false;
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(reserved(x,y))lanes[y*w+x]=1;
    if(p.work){buildOcc(p);fitWorkplace(p);return;}
    if(mall){
      const ax=Math.max(3,Math.floor(w*.32)),az=Math.max(3,Math.floor(h*.32));
      const a=p.atrium={x:ax,y:az,w:w-2*ax,h:h-2*az,levels:b.floorCount,stores:[]};
      p.shops=b.floors[p.level].shops;
      if(p.level){
        for(let y=az;y<h-az;y++)for(let x=ax;x<w-ax;x++)p.grid[y][x]='#';
      }else{
        // 首层的水景与周围的环廊呼应，楼上是空洞。
        const inset=a.w>=4?1:0;
        fitRoom(p,'fountain',ax+inset,az,a.w-inset*2,a.h,{fixture:true});
      }
      buildOcc(p);
      const goods={
        lobby:['reception','planter','counter'],retail:['shelf','counter','boxes'],
        restaurant:['counter','fridge','hoststand'],gym:['weights','locker','treadmill'],
        club:['counter','minibar','bench']
      };
      // 三间沿街店铺在同一竖向分区叠放。分开摆柜台，入口一侧不占门道。
      const faces=[
        {x:0,y:Math.floor(h/2),ix:1,iy:0},
        {x:Math.floor(w/2),y:h-1,ix:0,iy:-1},
        {x:w-1,y:Math.floor(h/2),ix:-1,iy:0},
        {x:Math.floor(w/2),y:0,ix:0,iy:1}
      ];
      faces.splice('WSEN'.indexOf(ent.dir),1);
      faces.forEach(({x,y,ix,iy},i)=>{
        const len=ix?h:w,span=Math.min(3,Math.floor(len/2)-n-1);
        const s={name:p.shops[i],x,y,ix,iy,span,kind:(goods[p.program]||goods.retail)[i]};
        a.stores.push(s);
        for(let k=-span;k<=span;k++){
          const tx=x+k*iy,ty=y-k*ix;
          if(reserved(tx,ty))continue;
          const kind=k===0?s.kind:Math.abs(k)===span?'planter':
            p.program==='club'&&i===2?'bench':p.program==='restaurant'?'counter':'shelf';
          const attrs=k===0 ? {store:s.name} : {};
          if(Math.abs(k)===1 && span>1 && kind!=='bench'){
            attrs.showcase={ix,iy,name:s.name,side:Math.sign(k)};
          }
          p._place(kind,tx,ty,1,1,{extra:attrs,access:[ix,iy]});
        }
      });
      if(w>=12 && h>=10){
        for(const y of [2,h-3]){
          for(const x of [1,w-2]){
            if(!reserved(x,y))p._place(p.program==='restaurant'?'table':'bench',x,y,1,1);
          }
        }
      }
      // 长边商廊的休息点位于各店之间，保留中庭一圈、柜前与进出口的完整净空。
      if(ax>=7&&az>=7){
        for(const x of [ax-3,w-ax])for(const y of [az-3,h-az+2]){
          if(p.program==='restaurant')p._place('diningtable',x,y-1,2,2);
          else p._group([{kind:'bench',x,y,w:2,h:1},{kind:'planter',x:x+2,y,w:1,h:1}]);
        }
      }
    }else{
      splitThinFloor(p,rng);
      provideBaths(p);
      buildOcc(p);
      fitSuite(p,rng);
    }
  }

  // 街铺的后场分成两个独立房间。南门正对后场时，中间留出直通前厅的通道。
  function splitRearRooms(p,gallery=false){
    const {w,h,grid,exit,lanes}=p;
    if(quayKits[p.buildingId]||w<11||h<11||w*h<144)return;
    const south=exit?.side==='S',side=exit&&['W','E'].includes(exit.side);
    const wallY=Math.max(p.stairs?p._corridor.walkY2+1:5,side?exit.gy+2:0,Math.floor(h*.48));
    const depth=h-wallY-1;
    if(depth<4)return;
    const reverse=exit?.side==='W'||(!side&&p.seed%2);
    // 合桌和阅读区需要更宽的客间，烘焙、裁剪则优先给工作台留空间。
    const bias=['早茶','火锅店','书屋','唱片行'].includes(p.kit)?1:
      ['披萨店','面包房','裁缝店'].includes(p.kit)?-1:0;
    const shift=bias*Math.min(2,Math.floor(w/12));
    const mid=clamp(Math.floor(w/2)+(reverse?-shift:shift),4,w-5);
    const left=south?exit.gx-2:mid,right=south?exit.gx+2:mid+1;
    if(left<4||w-right<4)return;
    const rooms=[{x:0,w:left},{x:right,w:w-right}];
    const walls=[];
    for(const [i,r] of rooms.entries()){
      r.y=wallY+1;r.h=depth;r.feature=true;
      if(gallery)r.kind='gallery';
      else r.shopRoom=true;
      const boundary=i?right-1:left;
      for(let x=r.x;x<r.x+r.w;x++)walls.push([x,wallY]);
      if(!i||south)for(let y=wallY;y<h;y++)walls.push([boundary,y]);
      // 窄间门洞保持居中，宽间可以贴近共用墙，腾出连续的陈列墙面。
      const offset=len=>clamp(Math.floor((len-2)/2)+((p.seed>>>10)%3-1)*Math.floor((len-4)/2),1,len-3);
      const inset=offset(r.w);
      r.opening=south?[boundary,r.y+offset(depth),'v']:[r.x+(i?r.w-2-inset:inset),wallY,'h'];
    }
    if(walls.some(([x,y])=>lanes[y*w+x]||grid[y][x]==='X'))return;
    for(const [x,y] of walls)grid[y][x]='#';
    for(const r of rooms){
      innerDoor(p,...r.opening,2,gallery?'gallery':'shop');
      p._featureRooms.push(r);
    }
    if(gallery)return;
    // 靠入口一侧放工作间，另一侧留给顾客。
    if(reverse)rooms.reverse();
    p.shopSuite={wallY,guest:rooms[0],service:rooms[1]};
  }

  function furnishShopSuite(p,rng){
    const {guest,service,wallY}=p.shopSuite;
    const hall=furnishing(p,{x:0,y:0,w:p.w,h:wallY},rng);
    const lounge=furnishing(p,guest,rng),back=furnishing(p,service,rng);
    const food=p.program==='restaurant'||['茶室','咖啡馆','面包房'].includes(p.kit);
    const quick=['面馆','铁板烧'].includes(p.kit);
    const style=(p.seed>>>15)%3;
    const bakery=['面包房','披萨店'].includes(p.kit);
    const guestName={早茶:'雅座厅',火锅店:'合桌厅',面馆:'快餐区',铁板烧:'铁板吧',茶室:'茶室',
      咖啡馆:'咖啡座',面包房:'试吃区',披萨店:'堂食区',冰室:'卡座区'};
    const prepName={面包房:'烘焙间',披萨店:'制饼间',火锅店:'配菜间',咖啡馆:'咖啡吧',面馆:'制面间',早茶:'点心间'};
    const reading=p.kit==='书屋',flowers=p.kit==='花店',music=['唱片行','放映厅'].includes(p.kit);
    const cold=['便利店','生鲜市场'].includes(p.kit);
    const near=service.x?1:0,far=1-near,north=[0,-1],south=[0,1];
    Object.assign(guest,{kind:'salon',finish:'r',label:food?(guestName[p.kit]||'包间'):
      reading?'阅览室':flowers?'花艺室':music?'试听室':'陈列室'});
    Object.assign(service,{kind:'prep',finish:food?',':'c',label:food?(prepName[p.kit]||'备餐间'):flowers?'包花间':
      p.kit==='裁缝店'?'缝纫间':cold?'备货间':'工作间'});

    // 每个分区先放核心设施，再从靠墙陈列、桌椅和小件中按剩余面积补齐。
    hall.put(food&&p.program==='restaurant'?'hoststand':'counter',near,.51,2);
    // 把易碰翻的花盆放在客区，柜台铃和后台设备分开，给主题物件另留操作面。
    if(!flowers){
      shopDevice(hall,'deskBell',near,.42);
      shopDevice(lounge,'plantPot',far,1,true);
    }
    if(p.w*p.h>=225)shopDevice(hall,food?'waterDispenser':'powerBank',far,.32);
    if(food){
      back.kitchen(bakery?near:style/2,0);
      const bar=(room,u,v,n)=>room.near(u,v,[
        {kind:'counter',x:0,y:0,w:n,h:1},
        ...[0,n-1].map(x=>({kind:'barstool',x,y:1,w:1,h:1,access:south}))
      ],true,3);
      if(bakery){
        back.put('counter',far,.58,3,1,south);
        hall.put('shelf',far,0,3,1,south);
        lounge.table(.5,.55,true);lounge.table(near,.5);
      }else if(quick){
        bar(lounge,.5,.35,p.kit==='铁板烧'?4:3)||lounge.table(.5,.5);
        if(p.kit==='面馆')bar(hall,far,0,3);
        lounge.table(far,.7);
      }else if(p.kit==='咖啡馆'||p.kit==='冰室'){
        lounge.seating(far,.6)||lounge.table(far,.55,true);
        lounge.table(near,.4);
        bar(hall,.5,0,3);
      }else if(p.kit==='火锅店'){
        lounge.table(0,.25,true);lounge.table(1,.78,true);
        lounge.put('sideboard',.5,1,2,1,north,true);
        hall.put('freezer',far,0);
      }else if(p.kit==='早茶'){
        for(const u of [0,1])lounge.table(u,.45,true);
        lounge.put('sideboard',.5,0,2,1,south);
        hall.put('counter',far,.15,3,1,south);
      }else{
        lounge.table(.22,.56,true);
        if(guest.w>=6)lounge.table(.94,.58,p.kit==='茶室'||style!==1);
      }
      back.put('sideboard',.48,1,2,1,north,true);
      back.put('shelf',near,.53,2);
      lounge.put('cabinet',far,1,2,1,north,true);
      lounge.put('plantbig',near,1);
      const row=[[.2,.76],[.32,.67],[.18,.58]][style];
      for(const u of row)hall.table(u,bakery?.56:.22,!quick&&p.kit!=='咖啡馆');
      if(quick)hall.table(.5,.28);
      hall.put('sideboard',.5,0,2);
      hall.waiting(far,.68);
      if(guest.w>=7)lounge.put('armchair',.55,1,1,1,north,true);
      back.put('freezer',far,1);back.put('crate',near,1);
      if(p.w*p.h>=220){
        hall.table(.5,.31,false);
        hall.put('plantbig',near,0);
        hall.put('bench',far,.97,2,1,north,true);
        lounge.put('bookshelf',.5,1,2,1,north,true);
        back.put('cabinet',near,.2);
      }
    }else{
      const goods=reading?'bookshelf':'shelf';
      if(p.kit==='裁缝店'){
        lounge.put('wardrobe',far,.35,2);lounge.put('bench',near,.7,2);
        back.put('counter',.5,1,3,1,north,true);
      }else if(p.kit==='文具店'){
        lounge.desk(far,.45);back.put('files',near,1,2);
      }else if(cold){
        for(const u of p.kit==='生鲜市场'?[0,.5,1]:[far])hall.put('freezer',u,0);
      }else if(reading)lounge.desk(far,.43);
      if(style===1)hall.put(goods,.5,.36,3,1,south);
      if(style===2)hall.put('counter',far,.65,2);
      if(reading||music){
        lounge.put(music?'tv':'bookshelf',.5,0,2);
        lounge.put('sofa',.5,1,2,1,north,true);
        lounge.put('coffee',.5,.55);
        lounge.put('armchair',far,.4);
      }else if(flowers){
        lounge.put('counter',.5,1,2,1,north,true);
        for(const x of [0,1]){
          shopDevice(lounge,'plantPot',x,.5,false,x?'rose':'daisy');
          lounge.put('plantbig',x,0);lounge.put('plantlittle',x,1);
        }
      }else{
        for(const x of [0,1])lounge.put('shelf',x,1,2,1,north,true);
        lounge.put('shelf',.5,.4,2);
      }
      if(cold){
        back.put('fridge',0,0);back.put('freezer',1,0);
        back.put('counter',.5,1,2,1,north,true);
      }else back.desk(.5,.26);
      back.put(p.kit==='裁缝店'?'wardrobe':goods,0,1,2,1,north,true);
      back.put('boxes',1,1);back.put('crate',near,.56);
      lounge.put('plantbig',near,.1);
      for(const x of [[.22,.7],[.06,.94],[.38,.8]][style]){
        hall.put(goods,x,0,3,1,south);
        hall.put(flowers?'plantbig':goods,x,.57,2);
      }
      hall.waiting(far,.95);
      hall.put('plantbig',near,.8);
      if(p.w*p.h>=200){
        back.put('cabinet',far,.45);
        lounge.put(goods,near,.68,2);
        hall.put('bench',.5,.8,2);
      }
    }
    // 大房间把零碎的空墙留给等候区和陈列，始终避开所有门前操作面。
    const extra=Math.floor((p.w*p.h-145)/65);
    for(let i=0;i<extra;i++){
      const u=(i+.5)/extra;
      if(food)hall.table(u,.78,i%2===1);
      else hall.put(reading?'bookshelf':'shelf',u,.42,2);
      (i%2?lounge:back).put(i%2?'plantbig':'boxes',u,.8);
    }
  }

  // 薄外墙也能围出完整卧室和独立卫浴。核心筒外至少留两米，再按真实剩余进深分隔。
  function splitThinFloor(p,rng){
    const {w,h,exit,grid:g,program}=p;
    p._rooms=[];p._featureRooms=[];
    if(program==='retail'||program==='restaurant')return splitRearRooms(p);
    if(program==='club'&&p.use==='museum')return splitRearRooms(p,true);
    if(!['apartment','hotel','medical','school','office'].includes(program))return;
    if(w<8||h<10)return;
    const north=exit?.side==='S';
    if(north&&p.stairs)return;
    const sideEntry=exit&&(exit.side==='E'||exit.side==='W');
    const hall=Math.max(p.stairs?p._corridor.walkY2+1:4,sideEntry?exit.gy+2:0);
    const depth=Math.min(h-hall-1,Math.max(5,Math.min(8,Math.round(h*.46))));
    if(depth<5)return;
    const wallY=north?depth:h-depth-1,y=north?0:wallY+1;
    const bath=program==='apartment'&&w>=10;
    const wetWidth=bath?(w>=14?4:3):0;
    const wetLeft=bath&&rng()<.5;
    const x=wetLeft?wetWidth+1:0,rw=w-(bath?wetWidth+1:0);
    const doorX=clamp(x+Math.floor(rw/2)-1+ri(rng,-1,1),x+2,x+rw-4);
    for(let i=0;i<w;i++)g[wallY][i]='#';
    if(bath){
      const wallX=wetLeft?wetWidth:rw,wetX=wetLeft?0:rw+1;
      for(let j=y;j<y+depth;j++)g[j][wallX]='#';
      const wetDoor=wetX+Math.floor((wetWidth-1)/2);
      innerDoor(p,wetDoor,wallY,'h',1,'bath');
      p._featureRooms.push({x:wetX,y,w:wetWidth,h:depth,doorX:wetDoor,feature:true,
        side:north?'N':'S',kind:'bath'});
    }
    const side=north?'N':'S';
    innerDoor(p,doorX,wallY,'h',2,side);
    p._rooms.push({x,y,w:rw,h:depth,side,index:0,doorX});
    p.meta.openPlan=false;
  }

  // 按用途成组试放，位置用房间可用范围的相对坐标表示。组内要留空的部分
  // （电视和沙发之间、桌椅间、床边）不能跨过隔断或被后来的家具挤占。
  function furnishing(p,r,rng){
    const item=(kind,x=0,y=0,w=1,h=1,access,flip=false)=>({kind,x,y,w,h,access,extra:flip?{flip}:null});
    const north=[0,-1],south=[0,1];
    function near(u,v,list,gap=false,limit=5){
      let rw=0,rh=0;
      for(const o of list){rw=Math.max(rw,o.x+o.w);rh=Math.max(rh,o.y+o.h);}
      if(rw>r.w||rh>r.h)return null;
      const x0=r.x+Math.round((r.w-rw)*u),y0=r.y+Math.round((r.h-rh)*v);
      // 从首选墙面向外逐圈找空位，不在整个楼层里随机散摆部件。
      for(let d=0;d<=limit;d++)for(let i=-d;i<=d;i++){
        const x=x0+i;
        if(x<r.x||x+rw>r.x+r.w)continue;
        const step=d-Math.abs(i);
        for(let j=-step;j<=step;j+=step*2||1){
          const y=y0+j;
          if(y<r.y||y+rh>r.y+r.h)continue;
          if(p._featureRooms?.some(f=>f!==r && f.feature && x<f.x+f.w&&x+rw>f.x&&y<f.y+f.h&&y+rh>f.y))continue;
          if(gap){
            let empty=true;
            for(let b=y;b<y+rh&&empty;b++)for(let a=x;a<x+rw;a++)
              if(p.grid[b][a]==='#'||p.grid[b][a]==='X'||(gap==='private' && p.lanes[b*p.w+a])){empty=false;break;}
            if(!empty)continue;
          }
          const result=p._group(list.map(o=>({...o,x:x+o.x,y:y+o.y})));
          if(!result)continue;
          if(gap)for(let b=y;b<y+rh;b++)for(let a=x;a<x+rw;a++)
            if(p.grid[b][a]!=='X')p.lanes[b*p.w+a]=1;
          return result;
        }
      }
      return null;
    }
    const put=(kind,u,v,w=1,h=1,access,flip=false)=>near(u,v,[item(kind,0,0,w,h,access,flip)])?.[0];
    function kitchen(u=0,v=0){
      const cook=[item('fridge',0,0,1,1,south),item('sink',1,0,1,1,south),
        item('counter',2,0,1,1,south),item('stove',3,0,1,1,south)];
      // If the door and lift share the first corner, try the opposite
      // wall before shortening the kitchen. Keep all work surfaces usable.
      let run;
      for(const line of [cook,[cook[0],cook[1],cook[3]],cook.slice(0,2)]){
        run=near(u,v,line)||near(1-u,v,line)||near(.5,.5,line,false,r.w+r.h);
        if(run)break;
      }
      if(run){
        const a=run[0];
        (p.finishes ||= []).push({x:a.x-p.x0,y:a.y-p.y0,w:run.length,h:2,finish:','});
        if(run.length===2)put('stove',1-u,0,1,1,south);
        if(run.length<4)put('counter',1-u,0,1,1,south);
      }
      return run;
    }
    function lounge(u,v,full=false){
      const size=full?3:2;
      for(const d of [4,3]){
        const pair=near(u,v,[item('tv',0,0,2,1,south),item('sofa',0,d,size,1,north,true),
          item('rug',0,1,size,d-1)],true);
        if(pair)return pair;
      }
      return put('sofa',u,v,size,1,v<.5?south:north,v>=.5);
    }
    function table(u,v,large=false){
      if(large && near(u,v,[item('diningtable',0,0,2,2)],true))return true;
      return near(u,v,[item('chair'),item('table',0,1),item('chair',0,2,1,1,null,true)],true,3);
    }
    function desk(u,v,width=2){
      const pair=near(u,v,[item('desk',0,0,width),item('chair',0,1,1,1,null,true)],true,3);
      if(pair && width===2)pair[1].seatX=pair[0].x+1;
      return pair;
    }
    // 整组提交，组内的净空也不能跨过门、主通道或已有物件的操作面。
    function seating(u,v,large=false){
      const seats=large?[item('sofa',0,0,3,1,south),item('coffee',0,2,2),
        item('armchair',0,4,1,1,north,true),item('armchair',2,4,1,1,north,true),
        item('planter',2,2)]:[item('sofa',0,0,2,1,south),item('coffee',0,2),
        item('armchair',1,3,1,1,north,true)];
      return near(u,v,seats,'private',2);
    }
    function waiting(u,v,wide=false){
      const length=wide?3:2;
      return near(u,v,[item('bench',0,0,length,1,south),item('planter',length,0)],true,2);
    }
    function conference(u,v,board=true){
      const table=[item('meeting',0,1,3),item('chair',0,0,1,1,north),
        item('chair',2,0,1,1,north),item('chair',0,2,1,1,south,true),item('chair',2,2,1,1,south,true)];
      if(board)table.push(item('whiteboard',0,4,3,1,north,true));
      return near(u,v,table,'private',2);
    }
    function deskPair(u,v,reverse=false){
      const deskY=reverse?1:0;
      const desks=[0,2].map(x=>({...item('workstation',x,deskY,2),extra:{front:reverse?-1:1}}));
      const chairs=[0,2].map(x=>item('chair',x,1-deskY,1,1,reverse?north:south,!reverse));
      const pair=near(u,v,[...desks,...chairs],'private',1);
      if(pair)for(let i=0;i<2;i++)pair[i+2].seatX=pair[i].x+1;
      return pair;
    }
    function bedroom(hotel=false,medical=false){
      const style=(p.seed+r.x+3*r.y)%3;
      const quiet=r.doorX==null?(rng()<.5?0:1):r.doorX-r.x<r.w/2?1:0;
      const far=r.side==='N'?0:1;
      const bedSide=style===1 && r.w>=8 && !medical?1-quiet:quiet;
      const double=!medical&&r.w*r.h>=37;
      let bed;
      if(double && r.w*r.h>=52)bed=put('bed',bedSide,far,3,2);
      bed ||= put('bed',bedSide,far,2,double?2:1)||put('bed',bedSide,far,2,1);
      if(!bed)return;
      const bedX=bed.x-p.x0;
      const besideRight=r.x+r.w-bedX-bed.w < bedX-r.x;
      bed.flip=besideRight;
      const headX=bedX+(bed.flip?bed.w-1:0),bedY=bed.y-p.y0;
      const freeSide=bed.flip?0:1;
      if(!medical)put('wardrobe',freeSide,0,r.w>=8?2:1,1,south);
      if(!medical||p.kit!=='门诊部')for(const y of [bedY-1,bedY+bed.h]){
        if(y>=r.y&&y<r.y+r.h&&p._place('nightstand',headX,y,1,1))break;
      }
      if(medical){
        put('sink',1-quiet,0,1,1,south);
        if(p.kit==='门诊部'){
          desk(1-quiet,.5);put('armchair',quiet,1-far);put('files',1-quiet,1);
        }else{
          if(r.w>=10||p.use==='emergency')put('bed',quiet,1-far,2,1);
          desk(1-quiet,.7,1);
          put('shelf',1-quiet,1,2);
        }
        return;
      }
      if(hotel){
        // 电视对床，行李架与小冰箱靠入口成组。床侧没有净空就不加茶座。
        const tvX=clamp((bedX-r.x+(bed.w-2)/2)/Math.max(1,r.w-2),0,1);
        near(tvX,1-far,[item('tv',0,0,2,1,far?south:north,!far)],false,1);
        desk(freeSide,style===2?far:.65,1);
        near(freeSide,1-far,[item('minibar',0,0,1,1,far?south:north,!far),item('luggage',1,0)],true,2);
        if(r.w*r.h>=48)near(freeSide,far,[item('armchair',0,0,1,1,south),item('coffee',1,0)],true,2);
      }else if(r.w*r.h>=52)desk(freeSide,.5);
      put('rug',1-freeSide,.55,Math.min(3,r.w-2),2);
    }
    function bathroom(){
      const back=r.side==='N'?0:1;
      (p.finishes ||= []).push({x:r.x,y:r.y,w:r.w,h:r.h,finish:','});
      // Two fittings share the wet wall, facing the open turning space.
      // Keep the centre free all the way from the door to the tub.
      const front=back?north:south;
      put('toilet',0,back,1,1,front,!!back)||put('toilet',0,back);
      put('basin',1,back,1,1,front,!!back)||put('basin',1,back);
      const tub=put('tub',0,1-back,2,1,back?south:north,!back);
      if(r.h>=6)put('washer',1,.5,1,1,south);
      if(tub)p._place('bathmat',tub.x-p.x0,tub.y-p.y0+(back?1:-1),2,1,{decal:true});
    }
    function classroom(subject=p.kit){
      put('whiteboard',.5,0,3,1,south);
      if(subject==='美术教室'){
        put('sink',0,0);put('cabinet',1,0,2);
        for(const u of [0,.5,1])near(u,.68,[item('easel'),item('barstool',0,1)],true,2);
        put('counter',.5,1,3,1,north,true);
        return;
      }
      if(subject==='幼儿活动室'){
        put('bookshelf',0,0,2);put('rug',.5,.6,3,2);
        put('boxes',1,0);put('bench',0,1,2);put('plantlittle',1,1);
        return;
      }
      if(['实验教室','科学教室'].includes(subject)&&r.w>=6){
        put('sink',0,0,1,1,south);put('cabinet',1,0,2);
        for(let j=1;j<=r.h-2;j+=3)for(const u of r.w>=9?[.08,.92]:[.5]){
          near(u,j/(r.h-2),[item('counter',0,0,3),item('barstool',0,1),item('barstool',2,1)],true,2)
            ||desk(u,j/(r.h-2));
        }
        put('locker',1,1);
        return;
      }
      if(['自习室','阅览教室'].includes(subject))for(const u of [0,1])put('bookshelf',u,1,2,1,north,true);
      const paired=(p.seed+r.x)%2 && r.w>=8;
      for(let j=1;j<=r.h-2;j+=3){
        for(let i=1;i<r.w-1;i++){
          if(paired?(i-1)%4>=2:(i-1)%3!==0)continue;
          if(r.doorX!=null && i+r.x>=r.doorX && i+r.x<=r.doorX+1)continue;
          near(i/(r.w-1),j/(r.h-2),[item('desk'),item('chair',0,1,1,1,null,true)],true,0);
        }
      }
      put('bookshelf',0,0,2);put('locker',1,0);
    }
    return {near,put,table,desk,bedroom,bathroom,lounge,kitchen,classroom,seating,waiting,conference,deskPair};
  }

  // 各类场所独立可用的设备，分布在不同区域。
  const floorKits={
    分区训练馆:'pulse sport bell air',校务厅:'bell chalk copy stamp',普通教室:'chalk bell books copy',美术教室:'paint clay chalk books',
    幼儿活动室:'blocks paint bell books',科学教室:'sample scope chalk bell',阅览教室:'books catalog copy chalk',
    挂号大厅:'ticket report stamp checkin',门诊部:'pulse report gauze sample',住院部:'pulse gauze tray report',
    检验科:'sample scope report gauze',急诊部:'pulse tray gauze report',护理站:'gauze report pulse tray',
    美术展厅:'paint frame clay stamp',自然展厅:'fossil scope sample stamp',音乐展厅:'record vinyl listen bell',
    海图展厅:'exhibit catalog stamp books',城市展厅:'blocks project stamp print',纪念展厅:'frame catalog project stamp',
    早点铺:'flour steam mill brew', 街角书店:'catalog stamp vinyl listen', 鲜花工坊:'spray wrap print stamp',
    茶楼:'mill brew flour steam', 茶楼雅座:'vinyl listen mill brew',
    街坊杂货:'weigh bag print stamp', 冰室:'shave syrup weigh bag', 海景冰室:'shave syrup vinyl listen',
    书屋:'catalog stamp', 唱片行:'vinyl listen', 花店:'spray wrap', 面包房:'flour bake',
    咖啡馆:'grind coffee', 茶室:'mill brew', 生鲜市场:'weigh bag', 便利店:'scan receipt',
    文具店:'print stamp', 裁缝店:'measure sew', 早茶:'flour steam', 面馆:'flour noodles',
    披萨店:'knead bake', 火锅店:'weigh boil', 铁板烧:'weigh grill', 家常菜:'chop grill',
    书香人家:'catalog print', 音乐之家:'vinyl listen', 园艺之家:'spray wrap', 烘焙之家:'knead bake',
    接待厅:'ticket stamp', 酒店大堂:'checkin key', 客房:'grind coffee', 自习室:'catalog print',
    图书馆:'catalog stamp', 博物馆:'exhibit print', 放映厅:'ticket project', 活动室:'vinyl listen',
    诊疗室:'pulse report', 健身房:'pulse sport', 实验教室:'sample scope', 车库:'ticket air',
    天台:'view print', 机电间:'test fan', 机房:'test reboot', 会议室:'print project',
    财务室:'count stamp', 传媒室:'record listen', 设计室:'sample print', 研发室:'test scope',
    档案室:'catalog copy', 文印室:'copy stamp', 茶水间:'grind coffee',
    物流仓:'scan bag', 冷库:'test chill', 质检室:'sample scope', 装配间:'measure drill',
    商场:'scan receipt', 服务大厅:'ticket print'
  };
  const quayKits={
    'arcade-112':['早点铺'],'arcade-113':['街角书店','书香人家'],'arcade-114':['鲜花工坊'],
    'arcade-115':['茶楼','茶楼雅座'],'arcade-116':['街坊杂货'],'arcade-117':['冰室','海景冰室','音乐之家']
  };
  function floorKit(p,mall){
    const quay=quayKits[p.buildingId]?.[p.level];
    if(quay)return quay;
    const t=p.tenant,use=p.use;
    if(mall&&p.program==='retail')return '商场';
    if(mall&&p.program==='restaurant')return '家常菜';
    if(p.work){
      const kit={archive:'档案室',meeting:'会议室',pantry:'茶水间',data:'机房',mechanical:'机电间',roof:'天台',lobby:'接待厅'}[p.work.type];
      if(kit)return kit;
    }
    switch(p.program){
      case 'retail':
        if(use==='cinema')return '放映厅';
        if(/书店|书屋|报刊/.test(t))return '书屋';
        if(/唱片|音像/.test(t))return '唱片行';
        if(/花店|花铺/.test(t))return '花店';
        if(/咖啡/.test(t))return '咖啡馆';
        if(/茶/.test(t))return '茶室';
        if(/烘焙|饼家|面包/.test(t))return '面包房';
        if(/裁缝|服装/.test(t))return '裁缝店';
        if(/文具|印刷/.test(t))return '文具店';
        return /集市|粮油|生鲜|水果/.test(t)?'生鲜市场':'便利店';
      case 'restaurant':
        if(/早茶|早点|点心/.test(t))return '早茶';
        if(/茶/.test(t))return '茶室';
        if(/冰室/.test(t))return '冰室';
        if(/咖啡/.test(t))return '咖啡馆';
        if(/饼家|烘焙|面包/.test(t))return '面包房';
        if(/面馆/.test(t))return '面馆';
        if(/披萨/.test(t))return '披萨店';
        if(/火锅/.test(t))return '火锅店';
        return /铁板/.test(t)?'铁板烧':'家常菜';
      case 'apartment':return ['书香人家','音乐之家','园艺之家','烘焙之家'][p.seed%4];
      case 'lobby':return ({hotel:'酒店大堂',hostel:'酒店大堂',library:'图书馆',museum:'博物馆',
        cinema:'放映厅',school:'自习室',clinic:'诊疗室',hospital:'诊疗室',ferry:'服务大厅'})[use]||'接待厅';
      case 'office':
        if(use==='archive')return '档案室';
        if(use==='finance'||/资本|银行/.test(t))return '财务室';
        if(use==='media'||/传媒/.test(t))return '传媒室';
        if(use==='creative'||/设计/.test(t))return '设计室';
        if(use==='tech'||/科技/.test(t))return '研发室';
        return '文印室';
      case 'industrial':
        if(use==='cold')return '冷库';
        if(/质检/.test(t))return '质检室';
        return use==='factory'||/机修|车间/.test(t)?'装配间':'物流仓';
      case 'club':return ({library:'图书馆',museum:'博物馆',theatre:'放映厅'})[use]||'活动室';
      case 'school':return use==='gym'?'分区训练馆':p.level%2?'实验教室':'自习室';
      default:return ({gym:'健身房',hotel:'客房',medical:'诊疗室',roof:'天台',parking:'车库',
        mechanical:'机电间',data:'机房',observatory:'天台'})[p.program];
    }
  }

  // 在已排好家具的区域优先选靠墙的空格。复用家具的连通检查和正面净空检查。
  function fitActivities(p){
    const kit=p.kit;
    if(!kit||!p._place)return;
    const {w,h,grid,lanes}=p,devices=p.activities=[];
    const prior=[...(p.shopDevices||[]),...(p.workDevice?[p.workDevice]:[])];
    // 公共设施把可捣乱的物件分散到房间内。保留门洞、通道和操作面。
    const spaces=['medical','school'].includes(p.program)?p._rooms:
      p.use==='museum'?p._featureRooms.filter(r=>r.kind==='gallery'):null;
    const spots=[];
    const wall=(x,y)=>grid[y]?.[x]==null||grid[y][x]==='#';
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(lanes[y*w+x]||wall(x,y)||grid[y][x]==='X')continue;
      if(!spaces?.some(r=>inRect(x,y,r))&&(p._rooms?.some(r=>inRect(x,y,r))||
        p._featureRooms?.some(r=>r.feature&&!r.shopRoom&&inRect(x,y,r))))continue;
      if(prior.some(d=>Math.hypot(x+.5-(d.cx??d.x+.5),y-d.y)<(d.type==='coffeeCounter'?2.4:1.8)))continue;
      const edge=wall(x,y-1)||wall(x,y+1)?0:wall(x-1,y)||wall(x+1,y)?1:3;
      spots.push({x,y,edge});
    }
    const keys=floorKits[kit].split(' ');
    const south=p.exit?.side!=='N',mirror=(p.seed>>5)&1;
    for(let i=0;i<keys.length;i++){
      const u=[.18,.82,.82,.18][i],v=[.12,.88,.12,.88][i];
      // 大楼层每间各放一件，小楼层把同类设备配对。
      const paired=spaces?.length===2&&['科学教室','门诊部'].includes(kit);
      const target=paired?Math.floor(i/2):i;
      const room=p.shopSuite?(i%2?p.shopSuite.guest:p.shopSuite.service):spaces?.[target];
      const tx=room?room.x+u*(room.w-1):(mirror?1-u:u)*(w-1);
      const ty=room?room.y+v*(room.h-1):(south?v:1-v)*(h-1);
      for(const s of spots)s.cost=s.edge+Math.hypot(s.x-tx,s.y-ty)+(spaces&&room&&!inRect(s.x,s.y,room)?w+h:0);
      spots.sort((a,b)=>a.cost-b.cost);
      for(const {x,y} of spots){
        if(devices.some(d=>Math.hypot(x-d.x,y-d.y)<2))continue;
        const flip=wall(x,y+1)||(!wall(x,y-1)&&y>=h/2);
        const place=f=>p._place('activity',x,y,1,1,{access:[0,f?-1:1],device:{type:'activity',theme:keys[i],flip:f}});
        if(place(flip)||place(!flip))break;
      }
    }
  }

  // 收银台和仓库共用，顾客区按店铺陈列方式分区。
  function fitShopFloor(p,room,left){
    const {put,table,desk}=room,right=1-left;
    switch(p.kit){
      case '书屋':
        for(const x of [0,.5,1])put('bookshelf',x,0,3,1,[0,1]);
        put('bookshelf',left,.58,3);put('armchair',right,.58);
        put('coffee',right,.8);put('plantbig',right,1);
        break;
      case '花店':
        for(const x of [0,1]){
          shopDevice(room,'plantPot',x,.33,false,x?'rose':'daisy');
          put('plantbig',x,0);put('plantlittle',x,.55);put('plantbig',x,1);
          put('shelf',x,.78,2);
        }
        put('sideboard',.5,0,2);
        break;
      case '放映厅':
      case '唱片行':
        put('tv',.5,0,2);put('sofa',.5,.58,3,1,[0,-1],true);
        if(p.kit==='放映厅')put('sofa',.5,.91,3,1,[0,-1],true);
        else{put('shelf',left,.32,3);put('sideboard',right,.32,2);}
        put('plantbig',right,1);
        break;
      case '茶室':case '咖啡馆':case '面包房':
        put('sink',left,0);put(p.kit==='面包房'?'stove':'sideboard',.5,0,2);
        put('cabinet',right,0,2);
        table(left,.55,true);table(right,.64,true);put('plantbig',right,1);
        break;
      case '裁缝店':case '文具店':
        desk(left,0);put(p.kit==='裁缝店'?'wardrobe':'bookshelf',right,0,2);
        put('shelf',right,.5,3);put('bench',left,.76,2);put('boxes',right,1);
        break;
      default:return false;
    }
    return true;
  }

  // 海角站街屋。互动设备和家具一起占格并预留操作面，模型和破坏状态归 CITYACT。
  function shopDevice(room,type,u,v,flip=false,theme){
    const w=type==='coffeeCounter'?2:1;
    room.near(u,v,[{kind:type,x:0,y:0,w,h:1,access:[0,flip?-1:1],device:{type,theme,flip}}]);
  }

  function fitHaijiao(p,room){
    const {put,table,kitchen}=room;
    const device=(...args)=>shopDevice(room,...args);
    const south=[0,1],north=[0,-1];
    switch(p.buildingId){
      case 'arcade-112': // 南门右边取餐，左边等候，后墙留给灶台。
        kitchen(.5,0);
        device('coffeeCounter',.88,1,true,'bao');
        device('deskBell',.64,1,true);
        put('hoststand',.27,1);
        table(.14,.45,true);table(.84,.45,true);
        put('bench',0,1,2,1,north,true);
        break;
      case 'arcade-113': // 北门两侧还书、翻报，南墙整排书架，中间留阅读岛。
        device('newsRack',.72,0);
        device('deskBell',.34,0);
        put('counter',.19,0,2,1,south);
        for(const u of [.04,.42,.94])put('bookshelf',u,1,3,1,north,true);
        put('bookshelf',0,.61,3,1,south);
        put('armchair',.57,.62);put('coffee',.71,.62);put('armchair',.86,.62);
        put('plantbig',1,.62);
        break;
      case 'arcade-114': // 北门花桶分列两边，南侧包花台与工具柜。
        device('plantPot',.18,0,false,'rose');
        device('plantPot',.85,0,false,'daisy');
        device('plantPot',0,.51,false,'daisy');
        device('plantPot',1,.51,false,'rose');
        device('drawerUnit',.77,1,true);
        put('counter',.39,1,3,1,north,true);
        put('shelf',0,.79,2);put('shelf',1,.79,2);
        for(const u of [.14,.88]){put('plantbig',u,.31);put('plantlittle',u,.51);}
        break;
      case 'arcade-115':
        device('coffeeCounter',p.level ? .38 : .88,p.level ? 0 : 1,!p.level,'tea');
        if(!p.level){
          kitchen(.5,0);
          device('deskBell',.32,1,true);
          put('hoststand',.16,1);
          table(.12,.68,true);table(.86,.69,true);
        }else{
          device('newsRack',.97,1,true);
          put('sideboard',.52,0,3);
          table(.13,.76,true);table(.65,.76,true);
          put('bookshelf',.35,.26,2);put('plantbig',0,1);
        }
        break;
      case 'arcade-116': // 进门左手结账，右手售货，两排货架之间留横向通路。
        device('deskBell',.32,1,true);
        device('vendingIndoor',.89,1,true);
        device('powerBank',.7,1,true);
        put('counter',.08,1,2,1,north,true);
        put('fridge',.83,0);put('freezer',1,0);
        for(const y of [.28,.6])for(const x of [.1,.9])put('shelf',x,y,3,1,south);
        put('crate',0,0);
        break;
      case 'arcade-117': // 东门迎宾，楼下制作、楼上海景卡座。
        if(!p.level){
          kitchen(.45,0);
          put('freezer',.7,0);put('hoststand',1,.73);
          device('deskBell',1,.9,true);
          device('coffeeCounter',.65,1,true,'ice');
          table(.08,.75,true);table(.4,.75,true);
          put('counter',.65,.7,2);
        }else{
          device('coffeeCounter',.35,0,false,'ice');
          device('vendingIndoor',.81,0);
          put('freezer',.59,0);put('sideboard',.29,.26,2);
          for(const u of [.07,.46,.88])table(u,.72,true);
          put('sofa',.48,1,3,1,north,true);
          put('plantbig',0,1);put('plantbig',1,1);
        }
        break;
      default:return false;
    }
    return true;
  }

  // 各房型共用米制物件和容量规则。入口一侧优先接待，远离入口的一侧优先静区。
  // 银幕朝北，座席朝南。后排仅抬高座椅底座，两列之间始终留出两米通道。
  function fitAuditorium(p,area,rng){
    const top=p._corridor.walkY2+1,bottom=area.y+area.h-1;
    let left=area.x,right=area.x+area.w;
    for(const r of p._featureRooms){
      if(r.y>=top){
        if(r.x<p.w/2)left=r.x+r.w+1;
        else right=r.x-1;
      }
    }
    const mid=Math.floor((left+right)/2),width=Math.min(5,mid-left-2);
    if(width<2||bottom-top<4)return false;
    const screen=p._place('cinemaScreen',mid-width,bottom,width*2,1,{access:[0,-1]});
    if(!screen)return false;
    for(let y=top;y<bottom;y++)for(const x of [mid-1,mid])p.lanes[y*p.w+x]=1;
    for(let y=bottom-3;y>=top;y-=2){
      for(const x of [mid-width-1,mid+1]){
        p._place('cinemaBank',x,y,width,1,{access:[0,1],extra:{tier:(bottom-3-y)/2}});
      }
    }
    const foyer=furnishing(p,{...area,h:p._corridor.walkY-area.y},rng);
    foyer.put('counter',.5,.65,3,1,[0,1]);foyer.waiting(0,.8);foyer.waiting(1,.8);
    foyer.put('shelf',.5,0,3);foyer.put('plantbig',0,1);
    for(const r of p._featureRooms)if(r.kind==='stock'){
      const stock=furnishing(p,r,rng);
      stock.put('shelf',.5,0,3);stock.put('boxes',1,1);
    }
    return true;
  }

  function fitSuite(p,rng){
    if(p.shopSuite)return furnishShopSuite(p,rng);
    const {program,w,h}=p,margin=p.meta.thinWalls?0:1;
    const whole={x:margin,y:margin,w:w-2*margin,h:h-2*margin};
    const rooms=p._rooms||[],features=p._featureRooms ||= [];
    if(p.kit==='放映厅'&&program!=='lobby'&&fitAuditorium(p,whole,rng))return;
    const publicArea={...whole};
    for(const r of rooms){
      if(r.side==='N'){
        const a=r.y+r.h+1;
        publicArea.h-=Math.max(0,a-publicArea.y);publicArea.y=a;
      }else publicArea.h=Math.min(publicArea.h,r.y-1-publicArea.y);
    }
    const main=furnishing(p,publicArea,rng),all=furnishing(p,whole,rng);
    const left=rng()<.5?0:1;
    const style=(p.seed>>>8)%3;
    const arrival=p.exit || (p.elevator && {gx:p.elevator.gx,gy:p.elevator.gy+p.elevator.h});
    const entry=arrival?clamp((arrival.gy-margin)/Math.max(1,whole.h-1),0,1):1;
    const receive=arrival?clamp((arrival.gx-margin)/Math.max(1,whole.w-1),0,1):left;
    for(const bath of features)if(bath.kind==='bath')furnishing(p,bath,rng).bathroom();
    if((program==='retail'||program==='restaurant')&&fitHaijiao(p,main))return;
    if(program==='apartment'||program==='hotel'||program==='medical'){
      const medical=program==='medical',hotel=program==='hotel';
      for(const r of rooms){
        if(r.study){
          const study=furnishing(p,r,rng);
          study.desk(0,0);study.put('bookshelf',1,0,2);study.put('armchair',1,1,1,1,[0,-1],true);
          study.put('plantbig',0,1);study.put('rug',.5,.5,2,2);
          features.push({...r,kind:'study',label:'书房',finish:'r'});
          continue;
        }
        if(medical){
          const roles={门诊部:['诊室','配药间','检查室','诊室'],检验科:['检验室','样品间','采样室','检验室'],
            住院部:['病房','护士站','病房','病房'],急诊部:['急诊室','处置室','观察室','急诊室'],
            护理站:['护理室','护士站','观察室','护理室']};
          r.label=roles[p.kit]?.[rooms.indexOf(r)]||'诊室';
          const bay=furnishing(p,r,rng);
          if(['检验室','样品间','配药间','护士站'].includes(r.label)){
            bay.put('sink',0,0);bay.put('counter',.5,0,3,1,[0,1]);
            if(r.label==='护士站'){bay.desk(0,.6);bay.put('files',1,1,2);}
            else{bay.put('fridge',1,0);bay.put('shelf',0,1,2,1,[0,-1],true);bay.desk(1,.65);}
            bay.put('cabinet',.5,1,2);
          }else{
            bay.bedroom(false,true);
            bay.put('ivStand',0,.5);bay.put('locker',1,1);
            if(r.h>=8)bay.waiting(.5,.5);
          }
        }else furnishing(p,r,rng).bedroom(hotel,false);
        features.push({...r,kind:medical?'ward':hotel?'guest':'bedroom',label:medical?r.label:hotel?'客房':'卧室',
          finish:medical?',':hotel?'r':'.'});
      }
      if(!rooms.length&&(p.level||p.storeys===1||hotel||medical))all.bedroom(hotel,medical);
      if(medical){
        main.put('counter',.5,0,3,1,[0,1]);
        main.waiting(.5,1,true);main.put('locker',1-receive,0);
      }else if(hotel){
        // 客房层只在电梯厅一侧设等候区，房门之间不摆成排沙发。
        const liftSide=p.elevator?.gx<w/2?0:1;
        main.waiting(liftSide,.5);
        if(publicArea.w>=14)main.seating(1-liftSide,.5);
      }else{
        const kitchen=main.kitchen(left,0);
        const cookSide=kitchen?Number(kitchen[0].x-p.x0>=w/2):left;
        if(p.buildingId==='arcade-113')shopDevice(main,'newsRack',.95,.64,true);
        if(p.buildingId==='arcade-117')shopDevice(main,'waterDispenser',.69,.44);
        main.lounge(1-cookSide,style===2?1:0,publicArea.w>=12);
        if(!main.table(cookSide,publicArea.h>=8?.5:1,publicArea.w*publicArea.h>=70)){
          const dining=[{kind:'table',x:0,y:0,w:1,h:1},{kind:'chair',x:0,y:1,w:1,h:1,extra:{flip:true}}];
          main.near(cookSide,1,dining,true,w+h);
        }
        for(const r of features.filter(f=>f.kind==='utility')){
          const wash=furnishing(p,r,rng),back=r.side==='N'?0:1;
          wash.put('washer',0,back,1,1,back?[0,-1]:[0,1],!!back);
          wash.put('laundrybasket',1,back);
          if(r.h>=3)wash.put('cabinet',1,.5);
        }
        if(!rooms.length)main.desk(1-left,1);
        if(publicArea.w*publicArea.h>=80 && rooms.length && style===1)main.desk(.5,0);
        main.near(1-cookSide,style===2?0:1,[{kind:'bookshelf',x:0,y:0,w:2,h:1,access:[0,1]},
          {kind:'armchair',x:0,y:2,w:1,h:1,access:[0,-1],extra:{flip:true}}],'private',2);
        main.put('cabinet',cookSide,0,2);
        if(publicArea.h>=5)features.push({...publicArea,kind:'living'});
      }
    }else if(program==='school'){
      if(p.use==='gym'){
        for(const [i,r] of rooms.entries()){
          const bay=furnishing(p,r,rng);
          r.label=i%2?'力量区':'有氧区';
          for(const u of [.1,.5,.9]){
            if(i%2)bay.put('weights',u,.24,1,2);
            else bay.put('treadmill',u,.24,2,1,[0,1]);
          }
          bay.put('bench',0,1,2);bay.put('locker',1,1,2);
        }
        main.waiting(left,.5,true);main.put('counter',1-left,0,3);
        return;
      }
      const companion={科学教室:'普通教室',普通教室:'阅览教室',阅览教室:'美术教室',美术教室:'阅览教室',幼儿活动室:'美术教室'};
      for(const [i,r] of rooms.entries()){
        r.label=i%2?(companion[p.kit]||p.kit):p.kit;
        furnishing(p,r,rng).classroom(r.label);
        features.push({...r,kind:'classroom'});
      }
      main.put('bookshelf',left,1,3,1,[0,-1],true);
      main.put('whiteboard',1-left,0,3);
      if(!rooms.length)all.classroom();
      main.near(left,0,[{kind:'locker',x:0,y:0,w:2,h:1,access:[0,1]},
        {kind:'locker',x:2,y:0,w:2,h:1,access:[0,1]}],true,2);
      main.waiting(1-left,0);
    }else if(program==='office'){
      fitSpecialist(p,main,left);
      for(const [i,r] of rooms.entries()){
        const room=furnishing(p,r,rng);
        if(i===style%rooms.length){
          if(room.conference(.5,.5)||room.conference(.5,.5,false))features.push({...r,kind:'meeting'});
          else room.desk(.5,0);
        }else{room.desk(0,0);room.desk(1,0);room.put('files',0,1);}
      }
      main.desk(.2,0);main.desk(.8,0);main.put('files',1,0);
      if(!rooms.length)main.conference(1-left,1);
      if(publicArea.w>=14)main.deskPair(left,1);
      main.put('bookshelf',0,0,2);
    }else if(program==='lobby'){
      fitLobby(p,publicArea,rng);
    }else if(program==='restaurant'){
      const kitchen=features.find(o=>o.kind==='kitchen');
      const line=kitchen?furnishing(p,kitchen,rng):all;
      const run=line.kitchen(.5,0);
      // 后厨的冷柜和出餐台紧邻备餐线。开放式后厨让出门厅与就餐区。
      if(kitchen){
        line.put('shelf',0,1,2);line.put('freezer',1,1);
        main.put('counter',kitchen.x<w/2?0:1,kitchen.y<h/2?.28:.72,2);
      }else if(run){
        const x=run[0].x-p.x0,y=run[0].y-p.y0;
        for(const i of [x-1,x+run.length]){
          if(p._place('freezer',i,y,1,1,{access:[0,1]}))break;
        }
      }
      main.put('hoststand',receive,entry);
      // 快餐用双人桌，火锅和早茶以合桌为主。
      const shared=['火锅店','早茶','茶室'].includes(p.kit);
      const quick=['面馆','铁板烧'].includes(p.kit);
      // 餐桌沿两侧排列，中央留出送餐通道。大桌模型自带座椅。
      const cols=Math.max(1,Math.floor((whole.w-2)/4)),rows=Math.max(1,Math.floor((whole.h-2)/5));
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const zone=bayRect(whole,i,j,cols,rows);
        const large=shared||(!quick&&(style===0 || (style===1?i===0:i===cols-1)));
        furnishing(p,zone,rng).table(i<cols/2?.25:.75,.5,large);
      }
      if(!p.objs.some(o=>o.kind==='table'||o.kind==='diningtable'))main.table(.5,.5,true);
    }else if(program==='retail'){
      const store=features.find(o=>o.kind==='stock');
      if(store){
        const stock=furnishing(p,store,rng);
        stock.put('shelf',0,0,3);stock.put('crate',0,1);stock.put('pallet',1,1,2);
      }
      main.put('counter',receive,entry,2);
      if(fitShopFloor(p,main,left))return;
      if(p.kit==='生鲜市场'||['market','restaurant','retail'].includes(p.use)){
        main.near(left,0,['fridge','freezer'].map((kind,x)=>({kind,x,y:0,w:1,h:1,access:[0,1]})),true,2);
      }
      const span=2+p.seed%3;
      for(let y=margin+2;y<h-margin-1;y+=3)for(let x=margin+1;x<w-margin-2;x+=span+2){
        const length=Math.min(span,w-margin-x-1);
        if(store && y>=store.y && y<store.y+store.h && x<store.x+store.w && x+length>store.x)continue;
        p._place('shelf',x,y,length,1,{access:[0,1]});
      }
      main.waiting(1-receive,entry);
    }else{
      // 工业、设备、车库、屋面等保留专用模型和成排布置，同样走连通校核。
      specialFloor(p,rng,whole,features);
    }
  }

  // 前台设在入门通道侧面，留出工作人员、访客和服务铃的操作位。
  function fitLobby(p,area,rng){
    const room=furnishing(p,area,rng),door=p.exit||p.entrance;
    const ex=door.gx??door.insideX,ey=door.gy??door.insideY;
    const hotel=p.kind==='hotel'||p.use==='hotel';
    const clinic=p.kind==='hospital'||p.use==='clinic'||p.use==='health';
    const school=p.kind==='school',residential=p.kind==='apartment';
    const side=door.side==='W'?0:door.side==='E'?1:Number(p.elevator?.gx>=p.w/2);
    const positions=[];
    const wide=area.w>=15?3:2;
    for(let y=area.y+1;y<area.y+area.h-1;y++)for(let x=area.x;x+wide<area.x+area.w;x++){
      const distance=Math.hypot(x+wide/2-ex,y-ey);
      if(distance<3)continue;
      const score=Math.abs(distance-4.5)+Math.abs(x+wide/2-(side?area.w:0))*.12;
      positions.push({x,y,score});
    }
    positions.sort((a,b)=>a.score-b.score);
    let desk;
    for(const {x,y} of positions){
      let clear=true;
      for(let j=y-1;j<=y+1;j++)for(let i=x;i<=x+wide;i++){
        if('#XV~'.includes(p.grid[j][i]) || (j===y && p.lanes[j*p.w+i]))clear=false;
      }
      if(!clear)continue;
      desk=p._place('reception',x,y,wide,1,{access:[0,1]});
      if(!desk)continue;
      for(let j=y-1;j<=y+1;j++)for(let i=x;i<=x+wide;i++)p.lanes[j*p.w+i]=1;
      if(p.work)p.workDevice={type:'deskBell',x:x+wide,y,rot:PI};
      break;
    }
    if(!desk){
      if(p.work)return false;
      desk=room.put('reception',side,.5,2,1,[0,1]);
      if(!desk)return false;
    }
    const counterSide=desk.x-p.x0+desk.w/2<p.w/2?0:1;
    const front=desk.y-p.y0<p.h/2?0:1;
    const large=area.w*area.h>=240;
    if(hotel){
      // 寄存柜靠近前台；接待、行李与客人休息区各自成组。
      const u=(desk.x-p.x0-area.x)/Math.max(1,area.w-wide);
      const v=(desk.y-p.y0-area.y)/Math.max(1,area.h-1);
      room.near(u,v,[{kind:'counter',x:0,y:0,w:2,h:1,access:[0,1]},
        {kind:'luggage',x:2,y:0,w:1,h:1},{kind:'luggage',x:3,y:0,w:1,h:1}],true,3);
    }else if(p.use==='museum'){
      room.put(({美术展厅:'easel',音乐展厅:'tv',海图展厅:'bookshelf',自然展厅:'fossilStand'})[p.kit]||'displayCase',counterSide,1-front,p.kit==='美术展厅'?1:2);
      room.put('sideboard',1-counterSide,1-front,3);
    }else if(p.use==='school'){
      room.put('whiteboard',.5,0,3);room.put('bookshelf',counterSide,1,3);
      room.desk(1-counterSide,.4);
    }else if(p.kit==='挂号大厅'){
      room.put('counter',counterSide,1-front,3);
      room.put('cabinet',counterSide,1-front,2);room.put('files',.5,0,2);
    }else if(p.use==='cinema'){
      room.put('counter',counterSide,1-front,3,1,[0,1]);
      room.put('shelf',counterSide,1-front,2);
    }else if(school||residential||clinic){
      room.near(counterSide,front,[{kind:'locker',x:0,y:0,w:2,h:1,access:[0,1]},
        {kind:residential?'cabinet':'locker',x:2,y:0,w:2,h:1,access:[0,1]}],true,2);
    }
    room.waiting(1-counterSide,front,large);
    if(school||clinic){
      for(const u of [0,1])room.waiting(u,1-front,true);
      if(clinic && large)room.waiting(.5,1-front,true);
    }else{
      for(const u of large?[0,1]:[1-counterSide]){
        if(!large || !room.seating(u,1-front,true))room.seating(u,1-front);
      }
      if(large){
        const liftSide=p.elevator?.gx<p.w/2?0:1;
        room.waiting(liftSide,.5);
        if(p.work){
          room.conference(.5,1-front,false);
          room.deskPair(1-liftSide,.5);
        }else if(hotel)room.seating(.5,1-front,true);
        room.seating(1-counterSide,front ? .75 : .25);
      }
    }
    return true;
  }

  function bayRect(area,i,j,cols,rows){
    const x=Math.floor(area.w*i/cols),y=Math.floor(area.h*j/rows);
    return {x:area.x+x,y:area.y+y,w:Math.floor(area.w*(i+1)/cols)-x,h:Math.floor(area.h*(j+1)/rows)-y};
  }

  // 面向走廊布置工作区。设备只保留一个位置，模型和碰撞交给 CITYACT。
  const workRooms={
    lobby:     ['deskBell',      'reception','sofa','planter','bench','planter'],
    desks:     ['drawerUnit',    'workstation','workstation','workstation'],
    meeting:   ['waterDispenser','meeting','whiteboard'],
    pantry:    ['coffeeCounter'],
    archive:   ['drawerUnit',    'files','files','workstation','files','bookshelf'],
    data:      ['powerBank',     'server','server','rack','workstation','server'],
    mechanical:['drawerUnit',    'rack','tank','locker','pipe','rack'],
    roof:      ['vendingIndoor', 'bench','planter','bench','planter','telescope']
  };
  function fitWorkplace(p){
    const [device,...furniture]=workRooms[p.work.type];
    const x0=p.meta.thinWalls?0:1,x1=p.w-1-x0,back=p.h-1-x0;
    const mid=Math.floor(p.w/2),door=p.exit;
    const zone={x:x0,y:x0,w:x1-x0+1,h:back-x0+1},rng=mulberry32(p.seed);
    if(p.work.type==='lobby' && fitLobby(p,zone,rng))return;
    const inDoorway=(x,y)=>door && (door.side==='N'||door.side==='S'?
      (x===door.gx || x===mid):y===door.gy);
    // 保持设备正前方可站立，尤其是带高脚凳的咖啡台。
    const right=door && door.gx>mid;
    const isFree=(x,y)=>p.grid[y]?.[x]!=null&&!['X','#'].includes(p.grid[y][x]) &&
      !p.lanes?.[y*p.w+x]&&!inDoorway(x,y);
    const slotsForDevice=[];
    for(let x=x0+1;x<x1;x++)if(isFree(x,back)&&isFree(x,back-1))slotsForDevice.push(x);
    const dx=(right?slotsForDevice[0]:slotsForDevice.at(-1))??(right?x0+1:x1-1);
    p.workDevice={type:device,x:dx,y:back,rot:PI};
    const width=device==='coffeeCounter'?1:0;
    for(let x=dx-width;x<=dx+width;x++)for(let y=back-1;y<=back;y++)p.lanes[y*p.w+x]=1;
    if(p.work.type==='pantry'){
      // 咖啡柜台旁只设一条备餐线，水池、台面和冰箱共用操作通道。
      const room=furnishing(p,zone,rng);
      const line=['sink','counter','fridge'].map((kind,x)=>({kind,x,y:0,w:1,h:1,
        access:[0,-1],extra:{flip:true}}));
      const end=dx>mid?1:0;
      room.near(end,1,line,true,4)||room.near(end,1,[line[0],{...line[2],x:1}],true,5);
      room.table(1-end,.75)||room.table(.5,.5);
    }
    const sy=p.stairs?p.stairs.gy+p.stairs.h-1:x0;
    const slots=[];
    // 会议桌后方留出主持人与白板的位置，桌前职员起身后不会落在另一排座椅上。
    const meeting=p.work.type==='meeting';
    if(meeting && back-sy>=7)slots.push([mid-1,back-2]);
    if(p.work.type==='desks' && back-sy>=7){
      for(const x of [x0+2,mid-1,x1-4])slots.push([x,back-2]);
    }
    const mirror=(p.seed>>>5)&1;
    for(const y of new Set([back,x0,sy]))for(let x=x0;x<=x1;x++)slots.push([mirror?x1+x0-x:x,y]);
    for(const kind of furniture){
      if(kind==='whiteboard'){
        const table=p.objs.find(o=>o.kind==='meeting');
        if(table){
          const x=table.x-p.x0,y=table.y-p.y0;
          if(p._place('whiteboard',x,y+2,table.w,1,{access:[0,-1],extra:{flip:true}}))continue;
        }
      }
      const wide=['workstation','reception','meeting','sofa','whiteboard','bench'].includes(kind);
      const seated=kind==='workstation'||kind==='meeting';
      const length=kind==='meeting'?3:wide?2:1;
      let placed=false;
      for(let pass=0;pass<=(seated?1:0)&&!placed;pass++){
        for(let w=length;!placed&&w>=(wide?2:1);w--){
          for(const [x,y] of slots){
            if(x+w-1>x1 || inDoorway(x,y))continue;
            const rear=y>=back-2;
            const set=[{kind,x,y,w,h:1,extra:{front:rear?-1:1,flip:rear}}];
            if(seated&&!pass){
              if(y<back-2||y-2<x0)continue;
              for(let i=0;i<w;i+=2)set.push({kind:'chair',x:x+i,y:y-1,w:1,h:1,access:[0,-1]});
            }
            const group=p._group(set);
            if(!group)continue;
            const desk=group[0];
            for(const seat of group.slice(1)){
              seat.desk=desk.seed;
              seat.seatX=kind==='meeting'?seat.x+.5:desk.x+w/2;
              seat.seatZ=desk.y-.19;
              // 工作椅的中心在两格交界，实际起身的位置在其后方，不放置第二排物品。
              if(kind==='workstation')p.lanes[(y-2)*p.w+x+1]=1;
            }
            placed=true;break;
          }
        }
      }
      // OFFICE3 的主持人以实际会议桌为朝向目标。非标准小开间仍需保留这张桌子。
      if(!placed&&kind==='meeting'){
        const room=furnishing(p,zone,rng);
        room.put('meeting',.5,.75,2)||room.put('meeting',.5,.75);
      }
    }
    fitWorkBays(p,zone,rng);
  }

  function fitSpecialist(p,room,side){
    switch(p.kit){
      case '财务室':case '档案室':
        for(const u of [side,.5])room.put('files',u,1,2,1,[0,-1],true);
        break;
      case '设计室':
        room.put('easel',side,.6);room.put('counter',side,1,3,1,[0,-1],true);break;
      case '传媒室':
        room.put('tv',side,0,2);room.seating(side,.45);break;
      case '研发室':
        room.put('server',side,0);room.put('counter',side,.32,3,1,[0,1]);break;
    }
  }

  function fitWorkBays(p,area,rng){
    const {type,sector}=p.work;
    const room=furnishing(p,area,rng);
    const side=(p.seed>>>9)&1;
    if(type==='roof'){
      // 留出中央观景面，长凳与花箱沿女儿墙排列。
      room.waiting(.15,0,true);room.waiting(.85,0,true);
      return;
    }
    if(type==='lobby')return;
    if(type==='desks'){
      fitSpecialist(p,room,side);
      // 资料密集型部门用文件柜，设计、媒体和技术团队在工位旁留讨论区。
      const records=['shipping','finance','insurance','law','civic'].includes(sector);
      const kind=records?'files':'bookshelf';
      room.near(side,0,[0,2].map(x=>({kind,x,y:0,w:2,h:1,access:[0,1]})),true,2);
      if(area.w>=14)room.conference(1-side,0,!records);
    }
    if(area.w*area.h<140)return;
    const {walkY,walkY2}=p._corridor;
    const zones=[{...area,h:walkY-area.y},
      {...area,y:walkY2+1,h:area.y+area.h-walkY2-1}];
    const storage={archive:'files',data:'server',mechanical:'rack'}[type];
    for(const zone of zones){
      if(zone.h<3)continue;
      if(storage){
        // 柜列之间留检修通道，柜子正面统一朝向通道。
        const spacing=type==='mechanical'?5:4;
        for(let y=zone.y+1;y<zone.y+zone.h-1;y+=spacing){
          for(let x=zone.x+1;x+4<=zone.x+zone.w-1;x+=6){
            p._group([x,x+2].map(i=>({kind:storage,x:i,y,w:2,h:1,access:[0,1]})));
          }
        }
      }else if(type==='desks'){
        // 同排工位共用走道，椅子紧贴对应的桌子，不在余下的角落单放空椅。
        const cols=Math.max(1,Math.floor(zone.w/6));
        const across=sector==='tech'||sector==='creative'||sector==='media';
        for(let y=zone.y+1;y+2<zone.y+zone.h;y+=4){
          const reverse=across && (y-zone.y)%8===1;
          for(let i=0;i<cols;i++){
            const bay=bayRect(zone,i,0,cols,1);
            furnishing(p,{...bay,y,h:3},rng).deskPair(.5,reverse?1:0,reverse);
          }
        }
      }else if(type==='meeting'){
        // 主讲区在南侧；北侧是完整的小组讨论桌，侧边留给会前等候。
        if(zone.y===area.y){
          const cols=Math.min(3,Math.floor(zone.w/6));
          for(let i=0;i<cols;i++){
            const group=furnishing(p,bayRect(zone,i,0,cols,1),rng);
            group.conference(.5,.2)||group.conference(.5,.2,false);
          }
        }else{
          const waiting=furnishing(p,zone,rng);
          waiting.seating(side,0);waiting.waiting(1-side,0);
        }
      }else if(type==='pantry'){
        // 靠近吧台是餐桌，主通道对面是休息区。
        const seats=furnishing(p,zone,rng);
        if(zone.y===area.y){
          seats.seating(0,0,true);seats.seating(1,0,true);
          if(zone.w>=16)seats.seating(.5,0);
        }else{
          const cols=Math.max(1,Math.floor(zone.w/5));
          for(let i=0;i<cols;i++)furnishing(p,bayRect(zone,i,0,cols,1),rng).table(.5,.2,true);
        }
      }
    }
  }

  // 门扇前预留的是可站立的格子，和井道本身分开。楼梯的上行、下行分列左右。
  function placeLandings(p){
    for(const k of [p.elevator,p.stairs,p.arrivalStairs]){
      if(!k)continue;
      const gx=k.gx,gy=k.gy+k.h;
      k.approach={gx,gy,x:k.wx,y:(p.y0+gy+.5)*CELL};
    }
    const origin=p.exit || p.elevator?.approach;
    p.spawn={gx:origin.gx,gy:origin.gy,x:origin.wx??origin.x,y:origin.wz??origin.y};
    const kinds=Array.from(new Set(p.objs.map(o=>o.kind))).sort();
    Object.assign(p.meta,{kinds:kinds.length,kindList:kinds,objects:p.objs.length,
      coverage:1,gridCount:p.w*p.h,corridor:{y0:p._corridor.y0,y1:p._corridor.y1}});
  }

  /* ---------- 布局：走廊、核心筒、房间、特征房间 ---------- */
  function buildLayout(plan, building, rec, rng){
    const w = plan.w, h = plan.h, g = plan.grid;
    const floorChar = PROGRAMS[plan.program].floor;
    /* 入口位置先算出来：核心筒要避开西/东入口的内侧格。 */
    const ent = entranceInfo(plan, building);
    plan.entrance = ent;

    // 两座井道分居走廊两端，门前通道正对东西入口，中央通道贯通南北。
    const cy0=building.core?.stairs?.gy ?? clamp(Math.floor(h/2)-4,1,h-7);
    // 两跑楼梯比电梯多用两米，门外并排留出两米通行带。
    const stairH=building.core?.stairs?.h??4;
    const corridorBottom = Math.min(h - 2, cy0 + stairH + 1);
    plan._corridor = {
      y0: cy0, y1: corridorBottom,
      walkY: Math.max(cy0, corridorBottom - 1),
      walkY2: corridorBottom
    };

    for (let y = cy0; y <= corridorBottom; y++){
      for (let x = 1; x <= w - 2; x++) g[y][x] = 'c';
    }

    const ew=2,sh=2,stairW=2;
    const ex=building.core?.elevator?.gx ?? w-3,sx=building.core?.stairs?.gx ?? 1,ey=cy0,sy=cy0;
    plan._core={ex,ey};

    for (let y = ey; y < ey + sh; y++)
      for (let x = ex; x < ex + ew; x++) if (g[y] && g[y][x] !== undefined) g[y][x] = 'c';
    for (let y = sy; y < sy + stairH; y++)
      for (let x = sx; x < sx + stairW; x++) if (g[y] && g[y][x] !== undefined) g[y][x] = 'c';

    plan.elevator = {
      x: plan.x0 + ex + ew / 2, y: plan.y0 + ey + sh / 2,
      wx: (plan.x0 + ex + ew / 2) * CELL, wz: (plan.y0 + ey + sh / 2) * CELL,
      gx: ex, gy: ey, w: ew, h: sh, front: 'S',
      name: 'ELEVATOR'
    };
    plan.stairs = {
      x: plan.x0 + sx + stairW / 2, y: plan.y0 + sy + stairH / 2,
      wx: (plan.x0 + sx + stairW / 2) * CELL, wz: (plan.y0 + sy + stairH / 2) * CELL,
      gx: sx, gy: sy, w: stairW, h: stairH
    };
    const coreMinX = Math.min(ex, sx) - 1;
    const coreMaxX = Math.max(ex + ew, sx + stairW) + 1;
    plan._coreRect = { x: coreMinX, y: ey - 1, w: coreMaxX - coreMinX, h: stairH + 3 };
    plan.objs.push({
      kind: 'elevator', x: plan.x0 + ex, y: plan.y0 + ey, w: ew, h: sh,
      floor: plan.level, solid: true, core: true, seed: 1
    });
    plan.objs.push({
      kind: 'stairs', x: plan.x0 + sx, y: plan.y0 + sy, w: stairW, h: stairH,
      floor: plan.level, solid: true, core: true, seed: 2
    });

    /* 南/北房间：仅住宅化 program；开敞 program 用家具岛和局部房间。 */
    plan._rooms = [];plan._featureRooms=[];
    if (!plan.work && !OPEN_PLANS[plan.program]){
      const north = roomRow(plan, 'N', 1, cy0 - 2, cy0 - 1, rng);
      for (const r of north) plan._rooms.push(r);
      const southTop = corridorBottom + 2;
      const south = roomRow(plan, 'S', southTop, h - 2, corridorBottom + 1, rng);
      for (const r of south) plan._rooms.push(r);
    }

    /* 特征房间：厨房、库房、更衣室、NOC、门卫亭…… */
    if(!plan.work)addFeatureRooms(plan, rng);

    /* 停车层结构柱：不挡核心筒和主通道，但让空间像车库。 */
    if (plan.program === 'parking'){
      for (let y = 2; y <= h - 3; y += 6){
        for (let x = 3; x <= w - 4; x += 5){
          if (Math.abs(y - cy0) <= 2) continue;
          if (x >= ex - 2 && x <= ex + 4 && y >= ey - 1 && y <= ey + sh + 1) continue;
          if (g[y][x] === '.') g[y][x] = '#';
        }
      }
    }

    /* 地面层入口：把入口内侧到走廊之间清成门厅，并记录 exit。 */
    if (plan.level === 0){
      carveEntrance(plan, ent);
      plan.exit = {
        x: plan.x0 + ent.insideX + 0.5, y: plan.y0 + ent.insideY + 0.5,
        wx: (plan.x0 + ent.insideX + 0.5) * CELL,
        wz: (plan.y0 + ent.insideY + 0.5) * CELL,
        gx: ent.insideX, gy: ent.insideY, side: ent.dir
      };
    }

    plan.meta.openPlan = !!plan.work || !!OPEN_PLANS[plan.program];
    plan.meta.roomCount = plan._rooms.length;
    plan.meta.seed = plan.seed;
  }

  function innerDoor(plan,x,y,axis,span,side){
    const w=axis==='h'?span:1,h=axis==='v'?span:1;
    const d=roomPoint(plan,x,y,{axis,side,w,h});
    d.x+=(w-1)/2;d.y+=(h-1)/2;d.wx=d.x*CELL;d.wz=d.y*CELL;
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)plan.grid[j][i]=PROGRAMS[plan.program].floor;
    plan.doors.push(d);
    return d;
  }

  // A guest room gets its own bathroom just inside the suite door. Ground
  // floors without bedrooms use the end of a side wall, away from the foyer.
  // Pick a corner with three usable metres on each axis and a sliding door.
  function bathroomCorner(p,r,left,north,guest){
    const x=left?r.x:r.x+r.w-3,y=north?r.y:r.y+r.h-3;
    const wallX=left?x+3:x-1,wallY=north?y+3:y-1;
    const enterX=wallX+(left?1:-1);
    const x0=Math.min(x,wallX),y0=Math.min(y,wallY);
    const avoid=(i,j)=>p.lanes?.[j*p.w+i] || p._entryPath?.some(([a,b])=>a===i&&b===j) ||
      p.grid[j]?.[i]==='#'||p.grid[j]?.[i]==='X' ||
      [p.stairs,p.elevator].some(q=>q&&i>=q.gx&&i<q.gx+q.w&&j>=q.gy&&j<q.gy+q.h+2);
    for(let j=y0;j<y0+4;j++)for(let i=x0;i<x0+4;i++)if(avoid(i,j))return false;
    if(p.grid[y+1]?.[enterX]==='#'||p.grid[y+1]?.[enterX]==='X')return false;
    for(let j=y0;j<y0+4;j++)p.grid[j][wallX]='#';
    for(let i=x0;i<x0+4;i++)p.grid[wallY][i]='#';
    innerDoor(p,wallX,y+1,'v',1,'bath');
    p._featureRooms.push({x,y,w:3,h:3,feature:true,kind:'bath',side:north?'N':'S',guest});
    if(guest)r.enSuite=true;
    return true;
  }

  function provideBaths(p){
    if(p.program!=='hotel' && p.program!=='apartment')return;
    if(p.program==='hotel' && p._rooms.length){
      for(const r of p._rooms){
        const left=r.doorX-r.x>=4;
        // Enclose only the entry corner. Opposite the desk and bed there
        // is still room for a chair and a suitcase by the window.
        bathroomCorner(p,r,left,r.side==='S',true);
      }
      return;
    }
    refineDwelling(p);
    if(p._featureRooms.some(r=>r.kind==='bath'))return;
    const m=p.meta.thinWalls?0:1;
    const whole={x:m,y:m,w:p.w-2*m,h:p.h-2*m};
    const west=p.exit?.side!=='W';
    for(const north of [false,true])for(const left of [west,!west]){
      if(bathroomCorner(p,whole,left,north,false))return;
    }
  }

  function refineDwelling(p){
    // A bedroom should be comparable to the large room in the old home.
    // Only divide a deep bay when both sides can have their own hall door.
    for(const r of p._rooms.slice()){
      if(r.w<13||r.w*r.h<=84)continue;
      const north=r.side==='N',wall=north?r.y+r.h:r.y-1;
      const old=p.doors.find(d=>d.gx===r.doorX&&d.gy===wall&&d.side===r.side);
      if(!old)continue;
      const split=r.x+Math.floor((r.w-1)/2);
      const halves=[{...r,w:split-r.x},{...r,x:split+1,w:r.x+r.w-split-1}];
      for(const a of halves){
        const lo=Math.max(a.x+1,north&&p.stairs?p.stairs.gx+p.stairs.w:0);
        const hi=Math.min(a.x+a.w-3,north&&p.elevator?p.elevator.gx-2:p.w);
        a.doorX=lo>hi?null:clamp(a.x+Math.floor(a.w/2)-1,lo,hi);
      }
      if(halves.some(a=>a.doorX==null||a.w<6))continue;
      p.doors.splice(p.doors.indexOf(old),1);
      for(let i=0;i<old.w;i++)p.grid[wall][old.gx+i]='#';
      for(let y=r.y;y<r.y+r.h;y++)p.grid[y][split]='#';
      for(const a of halves)innerDoor(p,a.doorX,wall,'h',2,a.side);
      halves[0].study=(p.seed%3!==0||p._rooms.length>1);
      p._rooms.splice(p._rooms.indexOf(r),1,...halves);
    }
    // Use the far end of a deep wet room as a utility area. The original
    // doorway stays in the hall and there is one metre clear to the washer.
    for(const bath of p._featureRooms.slice()){
      if(bath.kind!=='bath'||bath.h<7)continue;
      const north=bath.side==='N',depth=bath.h-5;
      const y=north?bath.y:bath.y+5,wall=north?y+depth:y-1;
      for(let x=bath.x;x<bath.x+bath.w;x++)p.grid[wall][x]='#';
      const doorX=bath.x+Math.floor((bath.w-1)/2);
      innerDoor(p,doorX,wall,'h',1,'utility');
      p._featureRooms.push({x:bath.x,y,w:bath.w,h:depth,doorX,kind:'utility',feature:true,side:bath.side,finish:','});
      bath.y=north?wall+1:bath.y;bath.h=4;
    }
  }

  function roomRow(plan, side, top, bot, wallY, rng){
    const {w,grid:g,entrance:ent}=plan,depth=bot-top+1;
    if(depth<5||wallY<1||wallY>plan.h-2)return [];
    // 住宅和教室优先保留更宽的开间，不为增加房间数把一个可用大房间劈成狭长小间。
    const minimum=plan.program==='hotel'?7:plan.program==='school'?9:8;
    const splitPair=side==='S'&&w>=15&&w<=20&&['school','medical'].includes(plan.program);
    const n=splitPair?2:plan.program==='apartment'&&w<27?1:Math.max(1,Math.min(Math.floor((w-1)/(minimum+1)),
      Math.round((w-1)/(minimum+1+rng()*1.8))));
    const rooms=[];
    for(let i=0;i<n;i++){
      const a=1+Math.floor(i*(w-1)/n),b=Math.floor((i+1)*(w-1)/n)-1;
      // 入户一侧保留门厅。外门直接通公共区，不再从卧室中间切出一条通道。
      if(!plan.level && (ent.dir===side && ent.insideX>=a-1 && ent.insideX<=b+1 ||
        (ent.dir==='E'||ent.dir==='W') && ent.insideY>=top-1 && ent.insideY<=bot+1))continue;
      const wet=plan.program==='apartment' && b-a+1>=12;
      const wetW=wet?(b-a+1>=14?4:3):0;
      const end=wet?b-wetW-1:b;
      const lo=side==='N'?Math.max(a+1,plan.stairs.gx+plan.stairs.w):a+1;
      const hi=side==='N'?Math.min(end-2,plan.elevator.gx-2):end-2;
      if(lo>hi)continue;
      let doorX=clamp(Math.round((a+end-1)/2)+ri(rng,-1,1),lo,hi);
      if(plan.program==='hotel'){
        // Allow a 3 m wet room plus its partition clear of the 2 m door.
        if(hi>=a+4 && (lo>end-5||i%2===0))doorX=Math.max(a+4,doorX);
        else doorX=Math.min(end-5,doorX);
      }
      for(let x=Math.max(1,a-1);x<=Math.min(w-2,b+1);x++)g[wallY][x]='#';
      for(let y=top;y<=bot;y++){
        if(a>1)g[y][a-1]='#';
        if(b<w-2)g[y][b+1]='#';
      }
      innerDoor(plan,doorX,wallY,'h',2,side);
      if(wet){
        for(let y=top;y<=bot;y++)g[y][end+1]='#';
        const wetDoor=Math.min(end+3,side==='N'?plan.elevator.gx-1:b);
        innerDoor(plan,wetDoor,wallY,'h',1,'bath');
        plan._featureRooms.push({x:end+2,y:top,w:wetW,h:depth,kind:'bath',feature:true,side});
      }
      rooms.push({x:a,y:top,w:end-a+1,h:depth,side,index:i,doorX});
    }
    return rooms;
  }

  function addFeatureRooms(plan, rng){
    const specs = {
      restaurant: [{ w: 5, h: 4, pos: 'TR', door: 'S', kind: 'kitchen' }],
      retail: [{ w: 5, h: 4, pos: 'TR', door: 'S', kind: 'stock' }],
      gym: [
        { w: 5, h: 4, pos: 'TL', door: 'S', kind: 'locker' },
        { w: 5, h: 4, pos: 'BR', door: 'N', kind: 'studio' }
      ],
      data: [{ w: 5, h: 4, pos: 'TR', door: 'S', kind: 'noc' }],
      industrial: [{ w: 5, h: 4, pos: 'TL', door: 'S', kind: 'office' }],
      parking: [{ w: 3, h: 3, pos: 'TL', door: 'S', kind: 'booth' }],
      club: [{ w: 5, h: 4, pos: 'TR', door: 'W', kind: 'vip' }],
      mechanical: [{ w: 4, h: 3, pos: 'TR', door: 'S', kind: 'control' }]
    };
    const list=plan.use==='museum'&&plan.program==='club'?
      [{w:6,h:5,pos:plan.level%2?'TR':'TL',kind:'gallery'},
       {w:6,h:5,pos:plan.level%2?'BL':'BR',kind:'gallery'}]:specs[plan.program];
    if (!list) return;
    for (const s of list){
      const r = addFeatureRoom(plan, s, rng);
      if (r) plan._featureRooms.push(r);
    }
  }

  function addFeatureRoom(plan,spec,rng){
    const {w,h,grid:g,_corridor:c,entrance:ent}=plan;
    // 库房、后厨和更衣间借用两面外墙，避免四周留下不能使用的一格夹道。
    const left=spec.pos.endsWith('L'),north=spec.pos.startsWith('T');
    const rw=Math.min(spec.w,Math.floor((w-4)/2));
    if(rw<3)return null;
    for(const top of [north,!north]){
      const rh=Math.min(spec.h,top?c.y0-2:h-c.walkY2-3);
      if(rh<Math.min(4,spec.h))continue;
      for(const west of [left,!left]){
        const x=west?1:w-1-rw,y=top?1:h-1-rh;
        const wallX=west?x+rw:x-1,wallY=top?y+rh:y-1;
        const rect={x:Math.min(x,wallX),y:Math.min(y,wallY),w:rw+1,h:rh+1};
        if(!plan.level){
          const vertical=ent.dir==='N'||ent.dir==='S';
          if(vertical && ent.dir===(top?'N':'S') &&
            ent.insideX>=rect.x-1&&ent.insideX<=rect.x+rect.w)continue;
          if(!vertical && ent.dir===(west?'W':'E') &&
            ent.insideY>=rect.y-1&&ent.insideY<=rect.y+rect.h)continue;
        }
        if(plan._featureRooms.some(f=>rectsOverlap(rect,{x:f.x-1,y:f.y-1,w:f.w+2,h:f.h+2})))continue;
        // 北排的门只能朝向两井道之间的开间。
        const span=rw>=5?2:1;
        const lo=top?Math.max(x,plan.stairs.gx+plan.stairs.w):x;
        const hi=top?Math.min(x+rw-span,plan.elevator.gx-span):x+rw-span;
        if(lo>hi)continue;
        const doorX=clamp(x+Math.floor((rw-span)/2),lo,hi);
        for(let i=rect.x;i<rect.x+rect.w;i++)g[wallY][i]='#';
        for(let j=rect.y;j<rect.y+rect.h;j++)g[j][wallX]='#';
        innerDoor(plan,doorX,wallY,'h',span,spec.kind);
        const label={stock:'库房',locker:'更衣室',studio:'健身房',noc:'监控室',office:'办公室',
          booth:'值班室',vip:'包间',control:'控制室'}[spec.kind];
        return {x,y,w:rw,h:rh,kind:spec.kind,feature:true,label,side:top?'N':'S',doorX};
      }
    }
    return null;
  }

  function entranceInfo(plan, building){
    const ent = building && building.entrance ? building.entrance : {};
    let dir = String(ent.dir || '').toUpperCase().charAt(0);
    let ex = num(ent.x, NaN), ey = num(ent.y, NaN);
    if (!isFinite(ex) && isFinite(ent.wx)) ex = ent.wx / CELL;
    if (!isFinite(ey) && isFinite(ent.wz)) ey = ent.wz / CELL;
    if (!isFinite(ex)) ex = plan.x0 + Math.floor(plan.w / 2) + 0.5;
    if (!isFinite(ey)) ey = plan.y0 + plan.h;
    if (!dir || 'NSEW'.indexOf(dir) < 0){
      if (ey < plan.y0) dir = 'N';
      else if (ey > plan.y1 + 0.01) dir = 'S';
      else if (ex < plan.x0) dir = 'W';
      else if (ex > plan.x1 + 0.01) dir = 'E';
      else {
        const dS = Math.abs(ey - (plan.y1 + 1));
        const dN = Math.abs(ey - plan.y0);
        const dE = Math.abs(ex - (plan.x1 + 1));
        const dW = Math.abs(ex - plan.x0);
        const m = Math.min(dS, dN, dE, dW);
        dir = m === dS ? 'S' : m === dN ? 'N' : m === dE ? 'E' : 'W';
      }
    }
    /* entrance.x/y 是 footprint 外的贴墙人行道格。反向第一格是外墙
       （footprint 边界仍是 '#'），第二格才是室内可走地板。 */
    let ix = Math.round(ex - plan.x0);
    let iy = Math.round(ey - plan.y0);
    const outside = (ex < plan.x0 || ex > plan.x1 || ey < plan.y0 || ey > plan.y1);
    const step = outside ? 2 : 1;
    if (dir === 'S') iy -= step;
    else if (dir === 'N') iy += step;
    else if (dir === 'E') ix -= step;
    else if (dir === 'W') ix += step;
    ix = clamp(ix, 1, plan.w - 2);
    iy = clamp(iy, 1, plan.h - 2);
    return {
      x: ex, y: ey, dir: dir,
      wx: (ex + 0.5) * CELL, wz: (ey + 0.5) * CELL,
      insideX: ix, insideY: iy
    };
  }

  function carveEntrance(plan,ent){
    const {w,h,grid:g,_corridor:c}=plan;
    const ix=ent.insideX,iy=ent.insideY;
    const side=ent.dir==='E'||ent.dir==='W';
    const nx=ent.dir==='E'?-1:ent.dir==='W'?1:0;
    const ny=ent.dir==='S'?-1:ent.dir==='N'?1:0;
    const path=plan._entryPath=[];
    function clear(x,y){
      if(x<=0||x>=w-1||y<=0||y>=h-1)return;
      if(g[y][x]!=='#')path.push([x,y]);
    }
    // 门厅的进深朝室内，四个朝向共用同一尺寸。保留侧面的完整隔墙。
    for(let t=0;t<3;t++)for(let s=-1;s<=1;s++)clear(ix+t*nx+s*ny,iy+t*ny+s*nx);
    plan._entryHall={x:Math.max(1,ix+Math.min(0,2*nx)-Math.abs(ny)),
      y:Math.max(1,iy+Math.min(0,2*ny)-Math.abs(nx)),w:3,h:3};
    const mx=side?Math.floor(w/2):ix;
    const end=c.walkY;
    for(let x=Math.min(mx,ix);x<=Math.max(mx,ix);x++){
      clear(x,iy);clear(x,iy===c.walkY?iy+1:iy-1);
    }
    for(let y=Math.min(end,iy);y<=Math.max(end,iy);y++){
      clear(mx,y);clear(mx>1?mx-1:mx+1,y);
    }
  }

  /* =========================================================
     占用表 / 家具放置
     ========================================================= */
  function buildOcc(plan){
    const {w,h,grid:g}=plan, thin=plan.meta.thinWalls;
    const lanes=plan.lanes ||= new Uint8Array(w*h);
    const margin=thin?0:1;
    const at=(x,y)=>x+y*w;
    const protect=(x,y)=>{
      if(x>=0&&x<w&&y>=0&&y<h)lanes[at(x,y)]=1;
    };
    const rooms=plan._rooms||[];
    for(const o of plan.objs){
      if(!o.solid)continue;
      const x=o.x-plan.x0,y=o.y-plan.y0;
      for(let j=y;j<y+o.h;j++)for(let i=x;i<x+o.w;i++)g[j][i]='X';
    }
    for(const q of [plan.stairs,plan.elevator]){
      if(!q)continue;
      for(let y=q.gy+q.h;y<=q.gy+q.h+1;y++)
        for(let x=q.gx;x<q.gx+q.w;x++)protect(x,y);
    }
    if(!thin){
      const {walkY,walkY2}=plan._corridor;
      for(let y=walkY;y<=walkY2;y++)for(let x=1;x<w-1;x++)protect(x,y);
      for(const [x,y] of plan._entryPath||[])protect(x,y);
      // 从北排房门到走廊的短支路。两井道之间的剩余区域仍可作起居厅或接待处。
      for(const d of plan.doors)if(d.side==='N'){
        for(let y=d.gy;y<walkY;y++)for(let i=0;i<d.w;i++)protect(d.gx+i,y);
      }
    }
    if(plan.exit)protect(plan.exit.gx,plan.exit.gy);
    if(plan.atrium){
      const {x,y,w:aw,h:ah}=plan.atrium;
      for(let j=y-1;j<=y+ah;j++)for(let i=x-1;i<=x+aw;i++)protect(i,j);
    }

    // 共用带一圈哨兵的寻路缓存。一次提交整组家具，拒绝隔断任意一块可走地板的方案。
    // 先修复建筑骨架，再保持连通性，不用在最终网格中涂掉孤立的地板格。
    const pitch=w+2, open=new Uint8Array(pitch*(h+2));
    const queue=new Int32Array(w*h),seen=new Uint8Array(open.length);
    const cell=(x,y)=>x+1+(y+1)*pitch;
    const origin=plan.exit||{gx:plan.elevator.gx,gy:plan.elevator.gy+plan.elevator.h};
    const start=cell(origin.gx,origin.gy);
    let free=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const ch=g[y][x];
      if(ch!=='#'&&ch!=='X'&&ch!=='V'&&ch!=='~'){open[cell(x,y)]=1;free++;}
    }
    function reached(){
      if(!open[start])return 0;
      seen.fill(0);
      let count=1;
      queue[0]=start;seen[start]=1;
      for(let i=0;i<count;i++){
        const n=queue[i];
        if(open[n-1]&&!seen[n-1]){seen[n-1]=1;queue[count++]=n-1;}
        if(open[n+1]&&!seen[n+1]){seen[n+1]=1;queue[count++]=n+1;}
        if(open[n-pitch]&&!seen[n-pitch]){seen[n-pitch]=1;queue[count++]=n-pitch;}
        if(open[n+pitch]&&!seen[n+pitch]){seen[n+pitch]=1;queue[count++]=n+pitch;}
      }
      return count;
    }
    if(!thin){
      while(reached()<free){
        let door=null;
        for(let y=1;!door&&y<h-1;y++)for(let x=1;x<w-1;x++){
          if(g[y][x]!=='#')continue;
          const n=cell(x,y);
          for(const step of [pitch,1]){
            if(open[n-step]&&open[n+step]&&seen[n-step]!==seen[n+step]){
              door={x,y,axis:step===pitch?'h':'v'};break;
            }
          }
          if(door)break;
        }
        if(!door)break;
        const {x,y,axis}=door;
        open[cell(x,y)]=1;free++;
        g[y][x]=PROGRAMS[plan.program].floor;
        plan.doors.push(roomPoint(plan,x,y,{axis,w:1,h:1,side:'passage'}));
      }
    }
    // 每扇门两侧保留完整的开口和转身位置，包含两米门洞的第二列。
    for(const d of plan.doors){
      const dx=d.axis==='v'?1:0,dy=1-dx;
      for(let i=0;i<(dx?d.h:d.w);i++)for(let step=-1;step<=1;step++)
        protect(d.gx+dy*i+dx*step,d.gy+dx*i+dy*step);
    }

    const decal=new Uint8Array(w*h);
    const caps=rooms.map(r=>Math.max(6,Math.floor(.25*(r.w*r.h-(r.enSuite?16:0)))+(r.enSuite?4:0)));
    const ratio={apartment:.21,hotel:.22,restaurant:.21,school:.21,
      medical:.19,lobby:.16,industrial:.17,parking:.29,observatory:.15,roof:.15};
    let capacity=plan.work||plan.atrium?free:Math.ceil(free*(plan.shopSuite ? .26 : ratio[plan.program]||.20));
    // 单独记住每件实物的一个操作面，未指定时优先共享已有走道。
    // 不把冰箱或桌椅转向墙壁，也不让后放的小件占住唯一可用的那一面。
    function accessOf(item){
      const {x,y,w:ow,h:oh,access}=item;
      let best=-1;
      const edge=(dx,dy)=>{
        const len=dy?ow:oh;
        for(let i=0;i<len;i++){
          const x1=x+(dx<0?-1:dx>0?ow:i),y1=y+(dy<0?-1:dy>0?oh:i);
          if(!open[cell(x1,y1)])continue;
          const k=at(x1,y1);
          if(lanes[k])return k;
          if(best<0)best=k;
        }
        return -1;
      };
      if(access){
        const k=edge(access[0],access[1]);
        return k>=0?k:best;
      }
      for(const dir of accessDirs){
        const k=edge(dir[0],dir[1]);
        if(k>=0)return k;
      }
      return best;
    }
    const accessDirs=[[0,1],[0,-1],[1,0],[-1,0]];
    plan._group=function(list){
      let area=0;
      const claims=[];
      for(const item of list){
        const {x,y,w:ow,h:oh,kind}=item;
        if(x<margin||y<margin||x+ow>w-margin||y+oh>h-margin)return null;
        const flat=SOFT_KINDS[kind]||item.decal;
        if(!flat){
          area+=ow*oh;
          // 补充设备最后放置，数量由楼层模板限定，仍须通过所有净空与寻路检查。
          if(area>capacity&&kind!=='activity')return null;
        }
        for(let j=y;j<y+oh;j++)for(let i=x;i<x+ow;i++){
          const k=at(i,j);
          if(!open[cell(i,j)]||decal[k]||(!flat&&lanes[k]))return null;
        }
        if(flat)continue;
        const id=rooms.findIndex(r=>inRect(x,y,r));
        if(id>=0){
          claims[id]=(claims[id]||0)+ow*oh;
          // 房间的家具配额用满后仍可容纳主题物件，所有碰撞和通行检查照常执行。
          if(claims[id]>caps[id]&&kind!=='activity')return null;
        }
      }
      const changed=[];
      for(const item of list){
        if(SOFT_KINDS[item.kind]||item.decal)continue;
        for(let j=item.y;j<item.y+item.h;j++)for(let i=item.x;i<item.x+item.w;i++){
          const n=cell(i,j);
          if(open[n]){open[n]=0;changed.push(n);}
        }
      }
      const clear=[];
      let valid=changed.length===area;
      if(valid)for(const item of list){
        if(SOFT_KINDS[item.kind]||item.decal)continue;
        const k=accessOf(item);
        if(k<0){valid=false;break;}
        clear.push(k);
      }
      if(!valid || (area && reached()!==free-area)){
        for(const n of changed)open[n]=1;
        return null;
      }
      free-=area;capacity-=area;
      for(const k of clear)lanes[k]=1;
      for(let i=0;i<claims.length;i++)if(claims[i])caps[i]-=claims[i];
      const added=[];
      for(const item of list){
        const {kind,x,y,w:ow,h:oh}=item;
        const solid=!SOFT_KINDS[kind]&&!item.decal;
        const o={kind,x:plan.x0+x,y:plan.y0+y,w:ow,h:oh,floor:plan.level,solid,front:1,
          seed:hashStr([plan.seed,kind,x,y].join('/'))>>>0,...item.extra};
        if(item.device){
          const {type,theme,flip}=item.device;
          const devices=type==='activity'?plan.activities:(plan.shopDevices ||= []);
          devices.push({type,theme,x,y,w:ow,cx:x+ow/2,cy:y+.5,rot:flip?PI:0});
        }else plan.objs.push(o);
        added.push(o);
        for(let j=y;j<y+oh;j++)for(let i=x;i<x+ow;i++){
          // 设备只在排布时占用 open，运行时由 CONTACT3 管碰撞，破坏后不留隐形墙。
          if(item.device)protect(i,j);
          else if(solid)g[j][i]='X';
          else decal[at(i,j)]=1;
        }
      }
      return added;
    };
    plan._place=function(kind,x,y,ow,oh,opts={}){
      return plan._group([{kind,x,y,w:ow,h:oh,...opts}])?.[0]||null;
    };
  }

  function specialFloor(p,rng,zone,features){
    switch(p.program){
      case 'gym':decorateGym(p,rng,features,zone);break;
      case 'data':decorateData(p,rng,features,zone);break;
      case 'parking':decorateParking(p,rng,features,zone);break;
      case 'industrial':decorateIndustrial(p,rng,features,zone);break;
      case 'mechanical':decorateMechanical(p,rng,features,zone);break;
      case 'roof':decorateRoof(p,rng,zone);break;
      case 'club':decorateClub(p,rng,features,zone);break;
      case 'observatory':decorateObservatory(p,rng,zone);break;
    }
  }

  function decorateGym(plan,rng,features,zone){
    const locker=features.find(f=>f.kind==='locker'),studio=features.find(f=>f.kind==='studio');
    const changing=furnishing(plan,locker||zone,rng),gym=furnishing(plan,zone,rng);
    changing.put('locker',0,0,3,1,[0,1]);
    changing.put('bench',0,locker?1:.2,2);
    if(locker)changing.put('sink',1,0,1,1,[0,1]);
    if(studio){
      const room=furnishing(plan,studio,rng);
      room.put('tv',.5,0,2,1,[0,1]);room.put('rug',.5,.65,3,2);
    }
    // 有氧器械沿窗同向排放，力量训练区在另一侧，长凳靠器械。
    const cols=Math.max(2,Math.floor(zone.w/4));
    for(let i=0;i<cols;i++){
      const bay=furnishing(plan,bayRect(zone,i,0,cols,1),rng);
      bay.near(.5,.15,[{kind:'treadmill',x:0,y:0,w:2,h:1,access:[0,1]}],true,2);
      bay.near(.5,.85,[{kind:'weights',x:0,y:0,w:1,h:2},
        {kind:'bench',x:1,y:0,w:2,h:1,access:[0,1]}],true,2);
    }
    gym.put('counter',1,0,2);
  }

  function decorateData(plan,rng,features,zone){
    const noc=features.find(f=>f.kind==='noc');
    const admin=furnishing(plan,noc||zone,rng);
    admin.desk(0,0);admin.put('whiteboard',1,0,2);
    for(let y=zone.y+1;y<zone.y+zone.h-2;y+=4){
      for(let x=zone.x+1;x<zone.x+zone.w-3;x+=4){
        const bay={x,y,w:3,h:2};
        if(noc&&rectsOverlap(bay,noc))continue;
        plan._group([{kind:'rack',x,y,w:1,h:2,access:[1,0]},
          {kind:'server',x:x+2,y,w:1,h:2,access:[-1,0]}]);
      }
    }
  }

  function decorateParking(plan,rng,features,zone){
    const booth=features.find(f=>f.kind==='booth');
    const guard=furnishing(plan,booth||zone,rng);
    guard.desk(0,0,1);guard.put('locker',1,0);
    for(let y=zone.y+1;y+4<=zone.y+zone.h;y+=6){
      for(let x=zone.x+1;x+3<=zone.x+zone.w;x+=4){
        if(booth&&rectsOverlap({x,y,w:3,h:4},booth))continue;
        plan._group([{kind:'parkingline',x,y,w:1,h:4},{kind:'car',x:x+1,y,w:2,h:4}]);
      }
    }
  }

  function decorateIndustrial(plan, rng, features, zone){
    const office=features.find(f=>f.kind==='office');
    if(office){
      const admin=furnishing(plan,office,rng);
      admin.desk(.5,0);admin.put('whiteboard',.5,1,2);
      admin.put('locker',0,.5);admin.put('counter',1,.5);
    }
    // Longitudinal loading aisles, with the two-metre cross aisle between
    // shafts still reserved by buildOcc. Avoid random boxes in the office.
    const bay=furnishing(plan,zone,rng),reverse=rng()<.5;
    const edge=reverse?1:0;
    bay.put('shelf',edge,0,3,1,[0,1]);
    bay.put('locker',1-edge,0,1,2);bay.put('bench',1-edge,.1,2);
    bay.put('counter',.5,0,2,1,[0,1]);
    if(plan.kit==='冷库'){
      for(const u of [0,.33,.67,1])bay.put('freezer',u,1,1,1,[0,-1],true);
    }else if(plan.kit==='物流仓'){
      bay.put('pallet',edge,1,2);bay.put('boxes',1-edge,1,2);
    }else{
      bay.put('tank',edge,1,2,2);
      bay.put('pipe',edge,.9,1,Math.min(4,zone.h-2));
    }
    if(plan.kit==='质检室'){
      bay.desk(edge,.4);bay.put('sink',edge,.2);bay.put('counter',.5,.45,3,1,[0,1]);
    }else if(plan.kit==='装配间'){
      for(const u of [.2,.75])bay.near(u,.5,[{kind:'counter',x:0,y:0,w:3,h:1,access:[0,1]},
        {kind:'rack',x:3,y:0,w:1,h:1,access:[0,1]}],true,3);
    }
    // Work in short rows that face a common picking aisle. Each bay has
    // its own reachable face. The forklift lane never becomes a dead end.
    const stock=[['pallet',2],['crate',1],['boxes',2]];
    const columns=Math.floor((zone.w+1)/4);
    for(let i=0;i<columns;i++){
      const u=columns===1 ? .5 : i/(columns-1);
      for(let j=0;j<zone.h-2;j+=4){
        const v=(j+1)/(zone.h-1);
        const [kind,w]=stock[(i+j)%stock.length];
        const x=Math.round(zone.x+u*(zone.w-3)),z=zone.y+j+1;
        if(features.some(f=>f.feature&&rectsOverlap({x,y:z,w:3,h:2},f)))continue;
        const items=[{kind,x:0,y:0,w,h:1,access:[0,1]}];
        if(w===2)items.push({kind:'crate',x:2,y:0,w:1,h:1,access:[0,1]});
        else items.push({kind:'boxes',x:1,y:0,w:2,h:1,access:[0,1]});
        bay.near(u,v,items,false,1);
      }
    }
    bay.put('shelf',1-edge,1,3);
    if(zone.w>=20&&plan.level===0)bay.put('car',1-edge,1,2,4);
    bay.put('parkingline',.5,.5,1,4);
  }

  function decorateMechanical(plan,rng,features,zone){
    const ctrl=features.find(f=>f.kind==='control');
    const admin=furnishing(plan,ctrl||zone,rng);
    admin.desk(0,0,1);admin.put('locker',1,0);
    const room=furnishing(plan,zone,rng);
    for(const u of [0,.5,1]){
      room.near(u,1,[{kind:'tank',x:0,y:0,w:2,h:2},{kind:'pipe',x:2,y:0,w:1,h:3}],true,2);
      room.near(u,0,[{kind:'rack',x:0,y:0,w:1,h:2},{kind:'server',x:1,y:0,w:1,h:2}],true,2);
    }
  }

  function decorateRoof(plan,rng,zone){
    const room=furnishing(plan,zone,rng);
    for(const u of [0,.5,1])room.waiting(u,0);
    room.near(0,1,[{kind:'tank',x:0,y:0,w:2,h:2},{kind:'pipe',x:2,y:0,w:1,h:3}],true,2);
    room.seating(1,1);
  }

  function decorateClub(plan,rng,features,zone){
    const vip=features.find(f=>f.kind==='vip');
    const room=furnishing(plan,zone,rng);
    if(vip){
      const quiet=furnishing(plan,vip,rng);
      quiet.seating(.5,.5)||quiet.desk(.5,0);
    }
    if(plan.use==='library'){
      for(const u of [0,.5,1]){
        room.put('bookshelf',u,0,3,1,[0,1]);room.desk(u,.7);
      }
      room.seating(0,1);
    }else if(plan.use==='museum'){
      const art=plan.kit==='美术展厅',music=plan.kit==='音乐展厅',archive=plan.kit==='海图展厅';
      const exhibit=art?'easel':music?'tv':archive?'bookshelf':plan.kit==='自然展厅'?'fossilStand':'displayCase';
      const width=art?1:2;
      for(const [i,r] of features.filter(f=>f.kind==='gallery').entries()){
        const gallery=furnishing(plan,r,rng);
        r.label=i?(art?'画室':music?'试听室':archive?'阅图室':'研究室'):plan.kit;
        if(i){
          if(music){gallery.put('tv',.5,0,2);gallery.put('sofa',.5,1,2,1,[0,-1],true);}
          else{gallery.desk(0,.45);gallery.put(art?'easel':'bookshelf',1,.6,art?1:2);}
          gallery.put('cabinet',.5,0,2);
        }else{
          gallery.put(exhibit,0,.25,width);gallery.put(exhibit,1,.75,width);
          gallery.put('bench',.5,.5,2);
        }
      }
      for(const u of plan.level%2?[.12,.45,.85]:[.24,.58,.94]){
        room.put(exhibit,u,.22,width);room.put('bench',u,.72,2);
        room.put(art?'easel':archive?'files':music?'sofa':'displayCase',u,1,width,1,[0,-1],true);
      }
      room.put('reception',.5,0,2);
    }else if(plan.kind==='civic'){
      room.put('counter',.5,0,3);
      room.waiting(0,.5);room.waiting(1,.5);
      room.conference(.5,1,false);
    }else{
      room.near(.5,0,[{kind:'counter',x:0,y:0,w:4,h:1},
        {kind:'barstool',x:0,y:1,w:1,h:1},{kind:'barstool',x:2,y:1,w:1,h:1}],true,2);
      room.seating(0,1);room.seating(1,1);room.table(.5,.5);
    }
  }

  function decorateObservatory(plan,rng,zone){
    const room=furnishing(plan,zone,rng);
    for(const u of [0,.5,1]){
      room.put('telescope',u,0,2,2);room.waiting(u,1);
    }
  }

  // The plan keeps a one-metre reservation per partition, but its visible
  // face is only 10–17 cm from the centre line. Align the back of a cabinet
  // with that face. Keep grid coordinates stable for paths and saved damage.
  const wallDepth={fridge:.32,stove:.32,counter:.32,sink:.31,washer:.4,
    wardrobe:.4,cabinet:.4,bookshelf:.42,tv:.44,basin:.31};
  function alignBacks(p){
    const g=p.grid;
    for(const o of p.objs){
      if(o.core||o.fixture||o.showcase||p.work||p.atrium)continue;
      const x=o.x-p.x0,y=o.y-p.y0;
      if(o.kind==='bed'||o.kind==='nightstand'){
        const edge=o.kind==='bed'?(o.flip?1:-1):g[y][x-1]==='#'?-1:g[y][x+o.w]==='#'?1:0;
        if(!edge)continue;
        let flush=true;
        for(let j=y;j<y+o.h;j++)if(g[j][edge>0?x+o.w:x-1]!=='#')flush=false;
        if(flush)o.centerX=o.x+o.w*.5+edge*.29;
        continue;
      }
      const inset=wallDepth[o.kind];
      if(!inset||o.h!==1)continue;
      const dz=o.flip?1:-1;
      if(o.kind==='bookshelf'&&g[y-1]?.[x]!=='#'&&g[y+1]?.[x]==='#')o.flip=true;
      const back=o.flip?1:dz;
      let flush=true;
      for(let i=x;i<x+o.w;i++)if(g[y+back]?.[i]!=='#')flush=false;
      if(flush)o.centerZ=o.y+.5+back*inset;
    }
  }

  function finishPlan(p){
    alignBacks(p);
    // 家具与通行网格在同一笔布局提交里更新。缓存只保留楼层数据，不持有寻路工作区。
    delete p._place;delete p._group;
    const core=q=>({x:q.gx,y:q.gy,w:q.w,h:q.h});
    p.meta.core=p.elevator?{elevator:core(p.elevator),stairs:core(p.stairs)}:null;
    p.rooms=[...(p._rooms||[]),...(p._featureRooms||[]).filter(r=>r.feature)];
    p.meta.roomCount=p.rooms.length;
    p.meta.openPlan=!p.rooms.length;
  }

  return {generate,PROGRAMS,FLOOR_H,clamp,num,hashStr,get count(){return count;}};
})();
if(typeof module!=='undefined')module.exports=FloorPlans;
