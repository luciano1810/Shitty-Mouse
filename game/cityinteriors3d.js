/* =========================================================
   cityinteriors3d.js —— 可进入楼层 / 程序化室内 / 无缝电梯
   ---------------------------------------------------------
   接口：
     CI3.plan(building, level)  -> { w,h,grid,objs,spawn,elevator,
                                     stairs,exit,program,tenant,floorLabel }
     CI3.build(scene,building,level,plan)
                                -> { group, update, dispose, setVisible }
     CI3.prepare(building,level,plan) -> advance(finish) 分段准备同一份楼层
     CI3.buildElevatorRig(scene,building,plan)
                                -> { group, setDoor, setCarY, setLevel,
                                     update, dispose }
     CI3.stats()

   约定：
     · plan.grid 是 building footprint 的局部网格（w×d，外层 '#'），
       地板只用 . , r c a g；主控把它拷进全尺寸碰撞网格。
     · plan.objs 的 x/y 是世界格左上角；elevator/stairs/exit 的
       x/y 是世界格中心，wx/wz 是 40px 模拟坐标。
     · plan.spawn 是 40px 世界坐标，落在电梯/入口旁的可走格。
     · build 的 group 使用绝对世界 X/Z，group.y = level*3.2；
       不弹加载层/黑幕，不依赖网络图片。
     · 家具优先复用 F3.furnitureMesh（共享材质），缺失的在本文件
       用程序化低模补齐；同一层所有自建家具合并成 5 个大网格。
   ========================================================= */

const CI3 = (function(){
  'use strict';

  const api = {};
  const PI = Math.PI;
  const CELL = 40;
  const FLOOR_H = (typeof CITY3D !== 'undefined' && CITY3D && CITY3D.FLOOR_H)
    ? CITY3D.FLOOR_H : 3.2;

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
  function nowMs(){
    return (typeof performance !== 'undefined' && performance && performance.now)
      ? performance.now() : Date.now();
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
  const STATS = {
    plans: 0, builds: 0, lastBuildMs: 0, maxBuildMs: 0, totalBuildMs: 0,
    objects: 0, meshes: 0, tris: 0, elevators: 0, lastKinds: 0
  };

  api.plan = function(building, level){
    building = building || {};
    level = Math.max(0, Math.round(num(level, 0)));
    const bb = bboxOf(building);
    if(building.newBay&&level===1)bb.y1=248;
    const w = Math.max(1, bb.x1 - bb.x0 + 1);
    const h = Math.max(1, bb.y1 - bb.y0 + 1);
    const rec = floorRecOf(building, level);
    const program = normProgram(rec.program || building.program, building);
    const tenant = rec.tenant || building.name || ('建筑 ' + (building.id || '?'));
    const id = building.id || building.name || (bb.x0 + ',' + bb.y0);
    const layoutSeed = num(rec.layout, 0);

    /* 不缓存完全一样的 plan 会被主控改坏；这里只缓存纯数据，主控拷格。 */
    const cacheKey = id + '|' + level + '|' + program + '|' + layoutSeed + '|' + w + 'x' + h;
    if (PLAN_CACHE.has(cacheKey)) return PLAN_CACHE.get(cacheKey);

    const seed = (hashStr(id + ':' + level + ':' + program) ^ (layoutSeed >>> 0) ^
      Math.imul(bb.x0 + 13, 73856093) ^ Math.imul(bb.y0 + 7, 19349663)) >>> 0;
    const rng = mulberry32(seed);
    const floorChar = PROGRAMS[program].floor;

    const plan = {
      buildingId: building.id || id,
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
      STATS.plans++;
      PLAN_CACHE.set(cacheKey, plan);
      return plan;
    }

    if(!building.airport&&!building.marina&&!building.newBay)plan.kit=rec.publicKit||floorKit(plan,building.complex);
    if(building.airport){
      TIDE_T1.layout(plan,building,roomPoint,fitRoom,entranceInfo);
    }else if(building.newBay){
      plan.newBay=true;
      plan.directoryLabels=building.floors.map(f=>f.label);
      plan.floorY=rec.y;
      plan.ceilY=rec.y+[3.18,3.18,3.3,3.3,3.855,4.13,3.05][level];
      plan.programLabel=rec.theme;
      planOpenRoom(plan,building,rng);
    }else if(building.marina){
      TIDE_MARINA_LAYOUT.layout(plan,building,roomPoint,fitRoom,entranceInfo);
    }else if (building.thin || building.complex || w < 8 || h < 8 || building.floorCount===1){
      planOpenRoom(plan,building,rng);
    } else {
      buildLayout(plan, building, rec, rng);
      provideBaths(plan);
      buildOcc(plan);
      if(plan.work)fitWorkplace(plan);
      else fitSuite(plan,rng);
    }
    if(plan.kit)fitActivities(plan);
    if(!building.airport)finishPlan(plan);
    placeLandings(plan);

    STATS.plans++;
    if (PLAN_CACHE.size > 90) PLAN_CACHE.clear();
    PLAN_CACHE.set(cacheKey, plan);
    return plan;
  };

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
  function newBayLayout(p){
    // Service points follow the model galleries. Coordinates below are world metres.
    // Points on the aisle side double as map destinations and interaction anchors.
    const suites=[
      [['冷链取货','fridge','cold'],['蔬果称重','crate','weigh'],['干货铺','shelf','spice']],
      [['旧版地图','shelf','map'],['旅行用品','boxes','ticket'],['装帧工作室','desk','bind'],['行李寄存','locker','bag']],
      [['失物招领','reception','lost'],['城市花房','planter','water'],['候车客厅','sofa','departures'],['新湾问讯','counter','guide']],
      [['录音间','desk','sound'],['唱片试听','shelf','listen'],['器材租借','locker','sample'],['混音台','tv','mix']],
      [['备餐台','sink','prep'],['焗饭厨房','counter','cook'],['食客长桌','table','snack'],['取餐窗口','hoststand','meal']],
      [['杯测吧','counter','brew'],['共享工位','desk','draft'],['洽谈区','sofa','pause'],['图纸室','whiteboard','print']],
      [['设备间','server','sync'],['调度席','desk','dispatch'],['评审室','meeting','review']]
    ][p.level];
    p._featureRooms=[];p.bayPoints=[];p.lanes=new Uint8Array(p.w*p.h);
    const l=p.level;
    const retail=l>=2&&l<=4,entry=retail&&newBayEntry();
    if(retail)p.bayReserved=[];
    const stations=l<2?[[598,226],[609,226],[637,226],[632,224]]:
      l===4?[[610,213],[630,213],[610,231],[631,231]]:
      l<4?[[610,211],[630,211],[610,231],[631,231]]:
      [[605,228],[612,232],[635,232],[616,227]];
    const put=(kind,x,z,w=1,h=1,opts={})=>fitRoom(p,kind,x-p.x0,z-p.y0,w,h,opts);
    for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
      const x=p.x0+i+.5,z=p.y0+j+.5,a=x-newBayTree.x,b=z-221;
      let wall=false;
      if(l<2){
        const {left,right,north,south}=newBayRoads.basement;
        wall=x<left||x>=right||z<north||z>=(l?south:newBayRoads.basement.marketSouth);
        if(!l){
          const m=newBayMarketSteps;
          if(Math.abs(x-m.x)<m.half&&z>=m.top-m.run-.4&&z<m.top-1)wall=true;
        }
      }
      else if(l>=5){
        // Keep the tile mask outside the wall. Precise contact is provided by
        // the same angled panels as the visible perimeter.
        const edge=newBayOffice[l-5];
        wall=x<597||x>642||z<224;
        if(!wall){
          const i=edge.findIndex(pt=>pt[0]>x),[u,v]=edge[i-1],[r,t]=edge[i];
          wall=z>v+(t-v)*(x-u)/(r-u)+1;
        }
      }
      else{
        // Upper levels have an open void. At grade the seat, soil and
        // trunk are separate solids, with a reserved footprint for pathfinding.
        wall=l===2?a*a+b*b<newBayTree.seat**2:newBayAtrium.contains(x,z);
        if(Math.abs(x-entry.x)<entry.w/2&&Math.abs(z-entry.z)<entry.d/2)wall=true;
        const g=newBayGallery;
        if(Math.abs(Math.abs(a)-g.offset)<g.half&&z>=g.toe&&z<g.top)wall=true;
        if(Math.abs(x-629.15)<1.39&&Math.abs(z-216.5)<1.39)wall=true;
        const porch=l===2&&Math.abs(a)<(b<0?7.5:5.5);
        if(!porch&&!newBayShell.inside(x,z))wall=true;
        for(const side of [-1,1])for(const offset of [-8,0,8]){
          const u=a*side-(offset?19:25),v=Math.abs(b-offset);
          if(Math.abs(u)<4.55&&v<3.5&&(v>2.85||u>2&&u<3.45&&v<2.18||u>4.1||u< -3.8&&v>1.3))wall=true;
          if(l<4&&Math.abs(u+1)<1.7&&Math.abs(v-1.48)<.52)wall=true;
        }
      }
      if(BAY_INTERIORS.bayCell(l,x,z))wall=true;
      if(l===1&&z>=newBayRoads.basement.south){
        const {garageLeft,garageRight}=newBayRoads.basement;
        wall=z<233?x<garageLeft||x>=garageRight:x<613||x>=643;
        if(z<237&&z>=233&&(Math.abs(x-621.25)<.4||Math.abs(x-625.75)<.4))wall=true;
        if(!wall&&newBayRoads.parked.some(([a,b])=>Math.abs(x-a)<.95&&Math.abs(z-b)<2.16))wall=true;
      }
      if(wall&&p.grid[j][i]!=='X'){
        p.grid[j][i]='#';
        if(retail)p.bayReserved.push([p.x0+i,p.y0+j]);
      }
      else p.lanes[j*p.w+i]=1;
    }
    p.surfaceY=l===2?.038:0;
    if(l>0)p.stairs.downRise=p.floorY-CITY3D.getBuilding(p.buildingId).floors[l-1].y;
    p.stairs.rise=[3.6,3.6,3.6,3.6,4.155,4.895,4.895][l];
    suites.forEach(([label,kind,key],i)=>{
      const [x,z]=stations[i],front=z>228?-1:1;
      const o=put(kind,x,z,1,1,{front,flip:front<0,store:label,bayKey:key});
      p._featureRooms.push({feature:true,kind:'bay',label,x:x-p.x0-2,y:z-p.y0-1,w:5,h:3});
      p.bayPoints.push({label,key,gx:x-p.x0+.5,gz:z-p.y0+.5,front,object:o});
    });
    if(l>=2&&l<=4)p.shopDevices=BAY_INTERIORS.devices(p);
    if(l===2){
      // Two seating bays beside the lift. Leave the south entrance axis open.
      for(const x of [606,633]){
        put('sofa',x,233,2,1,{front:-1,flip:true});
        put('planter',x+2,233);
        put('bench',x,230,2,1,{front:1});
      }
    }
    if(p.work){
      p.workDevice={type:l===5?'drawerUnit':'waterDispenser',x:615-p.x0,y:232-p.y0,rot:Math.PI};
      for(const x of [604,608,632,638]){
        const desk=put('workstation',x,231,2,1,{front:-1}),chair=put('chair',x,230);
        if(desk&&chair)Object.assign(chair,{desk:desk.seed,seatX:desk.x+1,seatZ:desk.y-.24});
      }
      for(const x of [603,607,611,631,637,640])if(l!==6||x>604&&x<640)put('files',x,232,1,1,{front:-1});
      for(const x of [600,614,636])put('planter',x,228);
      if(l===6)put('whiteboard',620,233,3,1,{front:-1,flip:true});
    }
  }

  function planOpenRoom(p,b,rng){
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
    if(b.newBay)return newBayLayout(p);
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

  /* =========================================================
     3D 构建（下半部分继续）
     ========================================================= */

  /* =========================================================
     材质 / 几何 / 合批
     ========================================================= */
  const C = {
    wood: 0x7a5836, woodL: 0x9c7a4e, woodD: 0x4a3520,
    metal: 0x7a7e86, metalL: 0xa8b0b8, metalD: 0x3a3d44,
    steel: 0x8e98a2, rust: 0x8a4f34, brick: 0x8e5a48,
    concrete: 0x8a8880, concreteD: 0x5e5c56, concreteL: 0xaaa69a,
    black: 0x1a1c20, plastic: 0x2e323a, glass: 0x7a95a8,
    white: 0xd8d6cc, cream: 0xc8b89a, ceramic: 0xe2dfd4,
    cloth: 0x6a5a62, clothD: 0x4a3f48, clothR: 0x80453e,
    blue: 0x3f5a7a, red: 0x9a342e, green: 0x35592f, greenL: 0x4a6c36,
    gold: 0xb08a4a, cardboard: 0x8a6a44, sand: 0xa89468,
    warm: 0xffc07a, cold: 0xbfe0ff, neonPink: 0xff5f7a, neonTeal: 0x59e0c0,
    seam: 0x14100c
  };

  const GEO = {};
  function ensureGeo(){
    if (!GEO.box){
      GEO.box = new THREE.BoxGeometry(1, 1, 1);
      GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
      GEO.cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
      GEO.plane = new THREE.PlaneGeometry(1, 1);
      GEO.ico = new THREE.IcosahedronGeometry(1, 1);
    }
    return GEO;
  }

  const MATS = {};
  function ensureMats(){
    if (MATS.rough) return MATS;
    MATS.rough = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .84, metalness: .04
    });
    MATS.metal = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .36, metalness: .72
    });
    MATS.gloss = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .20, metalness: .22
    });
    MATS.glass = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .10, metalness: .12,
      transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
    });
    MATS.emit = new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false
    });
    window.SURFACE3?.group(MATS,{rough:'mixedProp',metal:'metal',gloss:'gloss',glass:'glass'});
    return MATS;
  }

  const _v = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _m4 = new THREE.Matrix4();
  const _m3 = new THREE.Matrix3();
  const _c = new THREE.Color();

  function Batch(){
    this.b = {
      rough: { pos: [], nor: [], uv: [], col: [] },
      metal: { pos: [], nor: [], uv: [], col: [] },
      gloss: { pos: [], nor: [], uv: [], col: [] },
      glass: { pos: [], nor: [], uv: [], col: [] },
      emit:  { pos: [], nor: [], uv: [], col: [] }
    };
    this.tris = 0;
  }
  Batch.prototype.add = function(geo, color, fin, x, y, z, rx, ry, rz, sx, sy, sz, decorative=false){
    const key = this.b[fin] ? fin : 'rough';
    const surface=key==='rough' ? P3.kit.partFinish(fin,color,SURFACE3.codes.plaster) : 0;
    const b = this.b[key];
    const M = _m4.compose(
      _v.set(x || 0, y || 0, z || 0),
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)),
      _s.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz)
    );
    if(!decorative && this.collider && fin!=='emit' && geo!==GEO.plane && geo!==GEO.ico){
      window.CONTACT3?.capture(this.collider,M,geo===GEO.box?0:1);
    }
    if(!decorative && this.shellPlan && geo===GEO.box && fin!=='emit'){
      window.CONTACT3?.wall(this.shellPlan,x,y,z,sx,sy,sz,ry,this.partition);
    } else if(fin!=='emit' && geo===GEO.box && Math.min(sx,sy,sz)>=.048 && Math.max(sx,sy,sz)>.14 && Math.max(sx,sy,sz)<3.5){
      geo=FORM3.bevel(sx,sy,sz);
      M.compose(_v,_q,_s.set(1,1,1));
    }
    _m3.getNormalMatrix(M);
    const pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv;
    const idx = geo.index;
    const total = idx ? idx.count : pa.count;
    if(this.partition || this.collider){
      const start=b.pos.length;
      (b.cuts??=[]).push({panel:this.partition,o:this.collider,start,end:start+total*3});
    }
    _c.setHex(color === undefined ? 0xffffff : color).convertSRGBToLinear();
    const cr = _c.r, cg = _c.g, cb = _c.b;
    const pos = b.pos, nor = b.nor, uv = b.uv, col = b.col;
    const me = M.elements, ne = _m3.elements;
    const m00 = me[0], m01 = me[4], m02 = me[8],  m03 = me[12];
    const m10 = me[1], m11 = me[5], m12 = me[9],  m13 = me[13];
    const m20 = me[2], m21 = me[6], m22 = me[10], m23 = me[14];
    const n00 = ne[0], n01 = ne[3], n02 = ne[6];
    const n10 = ne[1], n11 = ne[4], n12 = ne[7];
    const n20 = ne[2], n21 = ne[5], n22 = ne[8];
    const pArr = pa.array, nArr = na ? na.array : null, uArr = ua ? ua.array : null;
    const iArr = idx ? idx.array : null;
    const doShade = !!(nArr && key !== 'emit' && key !== 'floor' && key !== 'glass');
    for (let i = 0; i < total; i++){
      const j = iArr ? iArr[i] : i;
      const j3 = j * 3;
      const px = pArr[j3], py = pArr[j3 + 1], pz = pArr[j3 + 2];
      const vx = m00 * px + m01 * py + m02 * pz + m03;
      const vy = m10 * px + m11 * py + m12 * pz + m13;
      const vz = m20 * px + m21 * py + m22 * pz + m23;
      pos.push(vx, vy, vz);
      let ny = 1;
      if (nArr){
        const nx0 = nArr[j3], ny0 = nArr[j3 + 1], nz0 = nArr[j3 + 2];
        let nx = n00 * nx0 + n01 * ny0 + n02 * nz0;
        ny = n10 * nx0 + n11 * ny0 + n12 * nz0;
        let nz = n20 * nx0 + n21 * ny0 + n22 * nz0;
        const il = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        nx *= il; ny *= il; nz *= il;
        nor.push(nx, ny, nz);
      } else nor.push(0, 1, 0);
      if (surface) uv.push(surface, 0);
      else if (uArr) uv.push(uArr[j * 2], uArr[j * 2 + 1]); else uv.push(0, 0);
      // 接近地面和朝下的侧边减少一点反光，保留门厅灯和窗景亮度。
      const shade = doShade ?
        1 - .105 * (ny < 0 ? -ny : 0) - .13 * Math.max(0, 1 - Math.abs(vy) * 5) : 1;
      col.push(cr * shade, cg * shade, cb * shade);
    }
    this.tris += total / 3;
  };
  Batch.prototype.box = function(color, bw, bh, bd, x, y, z, fin, ry, rx, rz){
    this.add(ensureGeo().box, color, fin || 'rough', x, y, z, rx || 0, ry || 0, rz || 0, bw, bh, bd);
  };
  Batch.prototype.cyl = function(color, rad, h, x, y, z, fin, seg){
    this.add(seg === 6 ? ensureGeo().cyl6 : ensureGeo().cyl, color, fin || 'rough',
      x, y, z, 0, 0, 0, rad, h, rad);
  };
  Batch.prototype.plane = function(color, pw, ph, x, y, z, rx, ry, fin){
    this.add(ensureGeo().plane, color, fin || 'rough', x, y, z, rx || 0, ry || 0, 0, pw, ph, 1);
  };

  function finishBatch(batch, name, owned){
    const mats = ensureMats();
    const group = new THREE.Group();
    group.name = name;
    let meshes = 0, tris = 0;
    for (const k in batch.b){
      const b = batch.b[k];
      if (!b.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.computeBoundingSphere();
      if(b.cuts)for(const cut of b.cuts){
        const {panel,start,end}=cut;
        if(cut.o)CITYPARTS.bind(cut.o,geo.attributes.position,start,end,geo.attributes.color);
        else panel.ranges.push({positions:geo.attributes.position,start,end});
      }
      const mat = k==='floor' ? batch.floorMat : mats[k];
      if(k==='floor')owned.mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name + ':' + k;
      mesh.castShadow = (k !== 'glass' && k !== 'emit');
      mesh.receiveShadow = (k !== 'glass' && k !== 'emit');
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      owned.geos.push(geo);
      meshes++;
      tris += b.pos.length / 9;
    }
    group.userData.meshes = meshes;
    group.userData.tris = tris;
    return group;
  }

  function appendGeo(bucket, geo, matrix, colorFill){
    const pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv;
    const ca = geo.attributes.color;
    const idx = geo.index;
    const total = idx ? idx.count : pa.count;
    if (!total) return;
    _m3.getNormalMatrix(matrix);
    _c.setHex(colorFill === undefined ? 0xffffff : colorFill).convertSRGBToLinear();
    const fr = _c.r, fg = _c.g, fb = _c.b;
    const pos = bucket.pos, nor = bucket.nor, uv = bucket.uv, col = bucket.col;
    const me = matrix.elements, ne = _m3.elements;
    const m00 = me[0], m01 = me[4], m02 = me[8],  m03 = me[12];
    const m10 = me[1], m11 = me[5], m12 = me[9],  m13 = me[13];
    const m20 = me[2], m21 = me[6], m22 = me[10], m23 = me[14];
    const n00 = ne[0], n01 = ne[3], n02 = ne[6];
    const n10 = ne[1], n11 = ne[4], n12 = ne[7];
    const n20 = ne[2], n21 = ne[5], n22 = ne[8];
    const pArr = pa.array, nArr = na ? na.array : null, uArr = ua ? ua.array : null, cArr = ca ? ca.array : null;
    const iArr = idx ? idx.array : null;
    for (let i = 0; i < total; i++){
      const j = iArr ? iArr[i] : i;
      const j3 = j * 3;
      const px = pArr[j3], py = pArr[j3 + 1], pz = pArr[j3 + 2];
      pos.push(
        m00 * px + m01 * py + m02 * pz + m03,
        m10 * px + m11 * py + m12 * pz + m13,
        m20 * px + m21 * py + m22 * pz + m23
      );
      if (nArr){
        const nx0 = nArr[j3], ny0 = nArr[j3 + 1], nz0 = nArr[j3 + 2];
        let nx = n00 * nx0 + n01 * ny0 + n02 * nz0;
        let ny = n10 * nx0 + n11 * ny0 + n12 * nz0;
        let nz = n20 * nx0 + n21 * ny0 + n22 * nz0;
        const il = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        nor.push(nx * il, ny * il, nz * il);
      } else nor.push(0, 1, 0);
      if (uArr) uv.push(uArr[j * 2], uArr[j * 2 + 1]); else uv.push(0, 0);
      if (cArr) col.push(cArr[j3], cArr[j3 + 1], cArr[j3 + 2]);
      else col.push(fr, fg, fb);
    }
  }

  /* 把 F3.furnitureMesh 的若干零件按共享材质合并，避免每件家具一次 draw call。 */
  function mergeFurnitureRoots(roots, owned, keepGeoms){
    const group = new THREE.Group();
    group.name = 'ci3:furniture';
    const buckets = new Map();
    const extras = [];
    for (const root of roots){
      root.position.y = 0;
      root.updateMatrixWorld(true);
      root.traverse(obj => {
        if (!obj.isMesh || !obj.geometry) return;
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (!mat) return;
        if (mat.map || mat.transparent && mat.opacity < 0.05){
          extras.push(obj);
          return;
        }
        const key = mat.uuid;
        let bucket = buckets.get(key);
        if (!bucket){
          bucket = { mat: mat, pos: [], nor: [], uv: [], col: [] };
          buckets.set(key, bucket);
        }
        appendGeo(bucket, obj.geometry, obj.matrixWorld,
          mat.color ? mat.color.getHex() : 0xffffff);
      });
    }
    for (const bucket of buckets.values()){
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(bucket.col, 3));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, bucket.mat);
      mesh.name = 'ci3:furn';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      owned.geos.push(geo);
    }
    /* 极少数带贴图的零件不合并，直接克隆到场景（家具里基本没有）。 */
    for (const obj of extras){
      const clone = obj.clone(true);
      clone.matrixAutoUpdate = false;
      clone.matrix.copy(obj.matrixWorld);
      group.add(clone);
    }
    /* 原 F3 几何只用于合并，合并完释放；共享材质留给全局。 */
    if (!keepGeoms && !extras.length){
      for (const root of roots){
        root.traverse(obj => {
          if (obj.isMesh && obj.geometry) try { obj.geometry.dispose(); } catch (e){}
        });
      }
    }
    group.userData.merged = buckets.size;
    return group;
  }

  /* =========================================================
     build(scene, building, level, plan)
     ========================================================= */
  api.build = function(scene, building, level, plan){
    return api.prepare(building, level, plan)(true);
  };

  // 临近入口可逐帧推进，直接进楼和提前按键则一次完成剩余步骤。
  // 在独立的 plan 上操作，挂到场景和启用碰撞仍由 CITYGAME 负责。
  api.prepare = function(building, level, plan){
    let elapsed=0,start;
    const steps=assemble(building,level,plan,()=>elapsed+(nowMs()-start));
    return function advance(finish=false){
      start=nowMs();
      let result;
      do { result=steps.next(); } while(finish && !result.done);
      elapsed+=nowMs()-start;
      return result.value;
    };
  };

  function* assemble(building, level, plan, buildTime){
    ensureMats();
    building = building || {};
    level = Math.max(0, Math.round(num(level, 0)));
    if (!plan || !plan.grid) plan = api.plan(building, level);
    const owned = { geos: [], texs: [], mats: [] };
    const group = new THREE.Group();
    group.name = 'ci3:' + (plan.buildingId || 'b') + ':f' + plan.level;
    group.position.set(0, plan.floorY, 0);
    if(plan.airport){
      CONTACT3.beginRoom(plan);
      LANDING3.setup(plan);
      plan.panels=new Map();plan.slabs=[];
      yield;
      const landing=new Batch();
      buildLanding(plan.lift,landing);
      buildStairs(plan,group,landing,owned);
      buildStairs(plan,group,landing,owned,plan.arrivalFlight);
      group.add(finishBatch(landing,'T1 · 交通核心',owned));
      yield;
      const animate=TIDE_LOBBY.build(group,plan);
      const lights=addLights(plan,group);
      group.userData={lights,plan};
      STATS.builds++;STATS.lastBuildMs=buildTime();
      let disposed=false;
      return {group,plan,update(dt){if(!disposed)animate(dt);},
        setVisible(v){group.visible=!!v;},
        dispose(){
          if(disposed)return;
          disposed=true;
          group.removeFromParent();
          for(const v of [...owned.texs,...owned.mats,...owned.geos])v.dispose();
        }};
    }

    const batch = new Batch();
    if(!plan.newBay)buildFloor(plan, group, batch);
    yield;
    window.CONTACT3?.beginRoom(plan);
    LANDING3.setup(plan);
    plan.panels=new Map();
    batch.shellPlan=plan;
    let updateMarina;
    if(plan.newBay){
      NEWBAY.contacts(plan);
      if(plan.level>=2&&plan.level<=4){
        for(let x=plan.x0+1;x<plan.x1;x++)for(const z of [plan.y0,plan.y1]){
          if(plan.exit&&Math.abs(x-(z===plan.y0?624:619))<2)continue;
          recordPanel(plan,x,z,true);
        }
        for(let z=plan.y0+1;z<plan.y1;z++)for(const x of [plan.x0,plan.x1])recordPanel(plan,x,z,true);
      }
    }else if(plan.marina){
      updateMarina=TIDE_MARINA.innerShell(group,building,plan.level,plan,owned);
      TIDE_MARINA_LAYOUT.shell(plan,batch,recordPanel);
    }else{
      if(plan.meta.thinWalls&&!plan.newBay)buildThinEnvelope(plan,batch);
      if(!plan.meta.thinWalls || (!plan.atrium&&plan.doors.length)){
        buildWalls(plan,group,batch);
        batch.partition=null;
        buildDoorFrames(plan,group,batch);
      }
    }
    batch.shellPlan=null;
    yield;
    plan.slabs=[];
    if(plan.newBay&&plan.level>=5){
      const top=plan.ceilY;
      slabPanels3(597,224.2,642,236.45,plan.level===5?newBayCore:[],(l,t,r,b)=>
        plan.slabs.push(slabBox3(l,t,r,b,top,top+.12)));
    }
    if(plan.newBay&&plan.level===4){
      slabPanels3(595.64,209.88,643.29,223.12,[[627.91,215.26,630.39,217.74]],
        (l,t,r,b)=>plan.slabs.push(slabBox3(l,t,r,b,9.814,9.878)));
    }
    if(plan.newBay&&plan.level<2){
      const {left,right,north,south}=newBayRoads.basement;
      slabPanels3(left,north,right,plan.level?south:newBayRoads.basement.marketSouth,verticalOpenings(plan,true),(l,t,r,b)=>
        plan.slabs.push(slabBox3(l,t,r,b,plan.floorY+3.18,plan.floorY+3.6)));
      if(plan.level===1)plan.slabs.push(slabBox3(613,south,643,249,-.41,-.21));
    }
    if(plan.marina)yield* TIDE_MARINA_LAYOUT.fitOut(plan,group,batch,owned,
      {Batch,finishBatch,mallFountain,verticalOpenings,makeCanvas});
    else if(plan.atrium)yield* buildAtrium(plan,group,batch,owned);
    else if(!plan.newBay)buildCeiling(plan,batch);
    if(plan.elevator){
      const doors=new Batch();
      buildLanding(plan.lift,doors);
      group.add(finishBatch(doors,'ci3:lift-shell',owned));
      if(plan.ceiling)buildLiftTransom(plan,batch);
    }
    if(plan.flight)buildStairs(plan,group,batch,owned);
    // 无电梯小楼在顶层留检修标记，避开出入口、家具和楼梯。
    plan.roofAccess=null;
    if(!plan.elevator && plan.level===plan.storeys-1 && typeof ROOFS3!=='undefined' &&
       ROOFS3.roof(building)?.items.some(o=>o.kind==='hatch')){
      outer:for(let j=0;j<plan.h;j++)for(let i=0;i<plan.w;i++){
        if('#XV~'.includes(plan.grid[j][i])||plan.exit?.gx===i&&plan.exit?.gy===j)continue;
        const x=plan.x0+i+.5,z=plan.y0+j+.5;
        if(CONTACT3.roomBlocked(plan,x,z,.35))continue;
        plan.roofAccess={x,z};
        batch.box(0x323b43,.62,.016,.64,x,.015,z,'metal');
        for(const s of [-1,1])batch.box(0xffc553,.06,.012,.52,x+s*.21,.03,z,'emit');
        for(let k=-1;k<=1;k++)batch.box(0xffc553,.41,.012,.045,x,.03,z+k*.16,'emit');
        break outer;
      }
    }
    yield;
    const shell = finishBatch(batch, 'ci3:shell', owned);
    group.add(shell);
    yield;

    const furniture = yield* buildFurnitureSteps(plan, owned);
    if (furniture) group.add(furniture);
    yield;

    const updateBay=plan.newBay&&NEWBAY.decorate(group,plan);
    const sign = plan.marina || plan.newBay ? null : buildSign(plan, owned);
    if (sign) group.add(sign);

    const lights = addLights(plan, group);
    group.userData.lights = lights;
    group.userData.plan = plan;

    const dtMs = buildTime();
    STATS.builds++;
    STATS.lastBuildMs = dtMs;
    STATS.maxBuildMs = Math.max(STATS.maxBuildMs, dtMs);
    STATS.totalBuildMs += dtMs;
    STATS.lastKinds = plan.meta ? plan.meta.kinds : 0;
    let meshCount = 0, triCount = 0;
    group.traverse(o => {
      if (o.isMesh && o.geometry){
        meshCount++;
        const g = o.geometry;
        triCount += (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3;
      }
    });
    STATS.meshes = meshCount;
    STATS.tris = triCount;
    STATS.objects = plan.objs ? plan.objs.length : 0;

    let t = 0, disposed = false;
    const built = {
      group: group,
      plan: plan,
      update: function(dt){
        if (disposed) return;
        t += dt || 0.016;
        if(typeof updateMarina==='function')updateMarina(dt);
        if(updateBay)updateBay(t);
        const atrium=group.userData.gallery?.group;
        if(atrium?.visible)atrium.userData.ripples?.(t);
      },
      dispose: function(){
        if (disposed) return;
        disposed = true;
        if (group.parent) group.parent.remove(group);
        // 家具模板的网格和材质复用，但每次进楼都会分配本层的实例矩阵。
        if(furniture)for(const mesh of furniture.children)if(mesh.isInstancedMesh)mesh.dispose();
        for (const tex of owned.texs) try { tex.dispose(); } catch (e){}
        for (const mat of owned.mats) try { mat.dispose(); } catch (e){}
        for (const geo of owned.geos) try { geo.dispose(); } catch (e){}
        for (const l of lights) try { if (l.parent) l.parent.remove(l); } catch (e){}
      },
      setVisible: function(v){ group.visible = !!v; },
      stats: function(){
        return { meshes: meshCount, tris: triCount, ms: dtMs, objs: plan.objs.length };
      }
    };
    return built;
  }

  function floorColor(plan, ch, x, y){
    const p = plan.program;
    const base = {
      '.': 0x6e5438, ',': 0x8a8a80, 'r': 0x665660,
      'c': 0x707876, 'a': 0x3e464a, 'g': 0x5c5e54
    }[ch] !== undefined ? {
      '.': 0x6e5438, ',': 0x8a8a80, 'r': 0x665660,
      'c': 0x707876, 'a': 0x3e464a, 'g': 0x5c5e54
    }[ch] : 0x6e5438;
    let tint = 0;
    if (p === 'office') tint = 0x181c20;
    else if (p === 'hotel' || p === 'apartment' || p === 'lobby') tint = 0x140e08;
    else if (p === 'data' || p === 'mechanical') tint = 0x0c1820;
    else if (p === 'parking' || p === 'industrial') tint = 0x0a0c0c;
    else if (p === 'roof') tint = 0x101408;
    else if (p === 'gym') tint = 0x0c1414;
    const n = ((hashStr(x + ':' + y + ':' + plan.seed) >>> 0) & 7) / 7;
    const f = ch==='.' ? .97+n*.05 : .94+n*.10;
    return shade(mixHex(base, tint, 0.22), f);
  }

  function mixHex(a, b, t){
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return ((Math.round(ar + (br - ar) * t) & 255) << 16) |
      ((Math.round(ag + (bg - ag) * t) & 255) << 8) |
      (Math.round(ab + (bb - ab) * t) & 255);
  }
  function shade(hex, f){
    let r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
    r = clamp(Math.round(r * f), 0, 255);
    g = clamp(Math.round(g * f), 0, 255);
    b = clamp(Math.round(b * f), 0, 255);
    return (r << 16) | (g << 8) | b;
  }

  // 街屋墙线沿真实地块边缘收口，不再用一整格厚的墙挤占小户型。
  function recordPanel(p,x,z,outer){
    const panel={tx:x,tz:z,outer,ranges:[]};
    p.panels.set(x+','+z,panel);
    return panel;
  }
  function buildThinEnvelope(p,batch,put){
    const {x0,y0,w,h,exit:e}=p;
    const mall=!!p.atrium, oak=mall?0x9c6038:0x805d47,edge=mall?0xb89155:0x605246;
    const pal=PROGRAMS[p.program],wall=mall?0xd9cbb5:mixHex(pal.wall,0xe6d7c3,.43);
    for(const [side,x,z,dx,dz,len] of [
      ['S',x0,y0+h,1,0,w],['N',x0,y0,1,0,w],
      ['W',x0,y0,0,1,h],['E',x0+w,y0,0,1,h]
    ]){
      const inward=(side==='W'||side==='N')?1:-1;
      function pane(u,off,y,l,d,ht,col,mat){
        batch?.box(col,dx?l:d,ht,dx?d:l,x+dx*u+dz*off*inward,y,z+dz*u+dx*off*inward,mat);
      }
      // 玻璃、压条和帘片跟随所在墙板破坏，不扩大窗台或影响通行。
      const yaw=Math.atan2(dz*inward,dx*inward);
      function finish(u,off,y,w,h,col,mat='rough',tilt=0){
        batch.plane(col,w,h,x+dx*u+dz*off*inward,y,z+dz*u+dx*off*inward,0,yaw+tilt,mat);
      }
      const fabric=p.program==='hotel'||p.program==='apartment';
      const opening=e?.side===side?(dx?e.gx:e.gy):-1;
      const inShaft=(tx,tz)=>[p.stairs,p.elevator].some(k=>k &&
        tx>=x0+k.gx && tx<x0+k.gx+k.w && tz>=y0+k.gy && tz<y0+k.gy+k.h);
      const tileAt=i=>[x+dx*i-(side==='E'?1:0),z+dz*i-(side==='S'?1:0)];
      const solidRuns=[];
      let runStart=-1;
      for(let i=0;i<len;i++){
        const u=i+.5;
        if(batch)batch.partition=null;
        const [tx,tz]=tileAt(i);
        const shaft=inShaft(tx,tz);
        if(!shaft){
          if(runStart<0)runStart=i;
        }else if(runStart>=0){
          solidRuns.push([runStart,i]);
          runStart=-1;
        }
        if(!batch)continue;
        if(p.program==='roof' && !shaft){
          if(i && i<len-1){
            if(CITYBREACH.open(p.buildingId,p.level,tx,tz))continue;
            batch.partition=recordPanel(p,tx,tz,true);
          }
          buildParapet(p,batch,tx-x0,tz-y0,x+dx*u,z+dz*u,!!dx);
          continue;
        }
        if(i===opening){
          pane(u,0,2.76,1,.12,.68,wall);
          for(const j of [-1,1])pane(u+j*.47,.052,1.19,.06,.10,2.4,edge,'metal');
          pane(u,.052,2.39,1,.115,.085,edge,'metal');
          pane(u,.084,2.57,.53,.04,.116,0x55be8b,'emit');
          pane(u,.102,2.57,.34,.012,.029,0xf5ffe2,'emit');
          continue;
        }
        if(i && i<len-1){
          if(CITYBREACH.open(p.buildingId,p.level,tx,tz))continue;
          batch.partition=recordPanel(p,tx,tz,true);
        }
        if(p.newBay){
          pane(u,0,1.48,1,.11,2.96,wall);
          continue;
        }
        if(shaft){
          // 井道贴外墙时只保留退到围板之外的外墙皮，避免踢脚线、窗台和灯槽穿进楼梯间或电梯井。
          pane(u,-.018,1.56,1,.056,3.12,wall);
          continue;
        }
        // 井道紧贴外墙时留平整的出口，凸窗台会挡住镜头并误触钻桌底的低视角。
        const s=p.stairs;
        const landing=s && tz===y0+s.gy+s.h && tx>=x0+s.gx && tx<x0+s.gx+s.w;
        const win=!mall && !landing && i>0 && i<len-1 && (side==='W'||side==='E'||i%3===1);
        pane(u,.0,1.56,1,.092,3.12,wall);
        pane(u,.052,.071,1,.054,.135,oak,'wood');
        if(mall || fabric){
          const panel=mall?mixHex(wall,0xb99f82,.31):mixHex(oak,wall,.63);
          finish(u,.048,.478,.988,.687,panel,mall?'stone':'wood');
          finish(u,.05,.798,.988,.018,edge,'metal');
          if(mall){
            finish(u,.049,1.821,.989,1.984,mixHex(wall,0xf1e5d5,.12));
            finish(i+.008,.052,1.49,.016,2.692,edge,'metal');
          }
        }
        if(win){
          pane(u,.061,1.58,.92,.066,1.43,edge,'metal');
          // 大气远景与沿街楼顶分层，窗口朝向和楼层决定各栋的相对高度。
          finish(u,.108,1.58,.832,1.33,0x597b90,'emit');
          finish(u,.115,1.289,.831,.742,0x45586a,'emit');
          const seed=hashStr(p.buildingId+side+i);
          for(let j=0;j<4;j++){
            const t=u+(j-1.5)*.205;
            const ht=.19+.062*((seed>>>(j*3))&7)-Math.min(p.level,4)*.031;
            finish(t,.121,.919+ht*.5,.207,ht,0x263847,'emit');
            if(ht>.24)finish(t,.132,.849+ht,.093,.024,0xd9ab78,'emit');
          }
          finish(u,.14,1.58,.833,1.331,0xa8c9cf,'glass');
          pane(u,.163,1.58,.036,.052,1.39,edge);
          pane(u,.127,.87,1,.185,.068,oak,'wood');
          if(fabric){
            const fabricColor=p.program==='hotel'?0xa5896b:0xc1b397;
            for(const side of [-1,1]){
              for(let k=0;k<5;k++)finish(u+side*(.29+k*.038),.183,1.598,.048,1.388,
                shade(fabricColor,k%2?.88:1),'cloth',k%2?.64:-.64);
            }
          }else{
            const n=2+(seed&3);
            for(let j=0;j<n;j++)finish(u,.192,2.218-j*.047,.842,.041,
              j===n-1?0x71695a:0xd4d0bd);
          }
        }
      }
      if(runStart>=0)solidRuns.push([runStart,len]);
      if(batch)batch.partition=null;
      if(p.program==='roof')continue;
      for(const [a,b] of solidRuns){
        let start=a,end=b;
        if(dz){
          const cx=side==='E'?x0+w-1:x0;
          if(start===0 && !inShaft(cx,y0))start+=.184;
          if(end===len && !inShaft(cx,y0+h-1))end-=.184;
        }
        const span=end-start;
        if(span<=.02)continue;
        const mid=(start+end)/2;
        pane(mid,.089,2.95,span,.19,.165,edge,'metal');
        if(span>.12){
          const length=span-.10,off=.18;
          pane(mid,off,2.87,length,.05,.042,0xffe0a6,'emit');
          put?.(x-x0+dx*mid+dz*off*inward,z-y0+dz*mid+dx*off*inward,
            2.83,4.6,.38,null,null,false,dx*length,dz*length);
        }
      }
    }
  }

  function storeSigns(p,group,owned){
    const canvas=makeCanvas(1024,512),g=canvas.getContext('2d');
    if(!g)return;
    const pos=[],uv=[],idx=[];
    function plaque(title,sub,x,z,y,dx,dz,w,h,bg,fg){
      const index=pos.length/12,u=(index%2)*512,v=(index>>1)*256;
      g.save();g.translate(u,v);g.fillStyle=bg;g.fillRect(0,0,512,256);
      g.fillStyle=fg;
      g.fillRect(26,53,80,4);g.fillRect(406,53,80,4);
      g.textAlign='center';g.textBaseline='middle';
      g.font='500 31px sans-serif';g.fillText(p.label+'   •   0'+(index+1),256,48,275);
      g.font='bold 80px "PingFang SC","Microsoft YaHei",sans-serif';g.fillText(title,256,126,468);
      g.font='500 36px "PingFang SC",sans-serif';g.fillText(sub,256,210,474);
      g.restore();
      const n=pos.length/3;
      for(const b of [-1,1])for(const a of [-1,1]){
        pos.push(x+a*dz*w*.5,y+b*h*.5,z-a*dx*w*.5);
        uv.push((u+256+a*253)/1024,1-(v+128-b*126)/512);
      }
      idx.push(n,n+1,n+2,n+1,n+3,n+2);
    }
    const palette=[['#21423f','#ffe8b0'],['#7c322d','#ffe4b7'],['#192e47','#f2d596']];
    p.atrium.stores.forEach((s,i)=>{
      const {x,y,ix,iy,name}=s;
      plaque(name,p.tenant,p.x0+x+.5+.64*ix,p.y0+y+.5+.64*iy,2.22,ix,iy,
        Math.min(s.span*2+.15,2.74),.87,...palette[i]);
    });
    const tex=new THREE.CanvasTexture(canvas);
    tex.encoding=THREE.sRGBEncoding;tex.anisotropy=4;
    const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='ci3:store-directory';group.add(mesh);
    owned.texs.push(tex);owned.geos.push(geo);owned.mats.push(mat);
  }

  // 弧形水柱与池面共用同一组落点。水面使用顶点色，整池只需要一个动态网格。
  function mallFountain(p,X,Z,bottom,group,batch,owned){
    const {w,h}=p.atrium, width=w>=4?w-2:w;
    const brass=0xd3a867,porcelain=0xe8d5b4,water=0x4c9b99;
    const fw=width-.33,fd=h-.33,r=Math.min(fw,fd)*.223;
    batch.box(0x755344,width,.244,h,X,bottom+.125,Z,'gloss');
    for(const k of [-1,1]){
      for(const [t,sz,y,inset,c,mat] of [[.16,.13,.282,.063,porcelain,'gloss'],[.016,.113,.201,.05,brass,'metal'],[.019,.065,.14,.028,0xffda8e,'emit']]){
        // 金边比石材外挑几毫米，灯槽留在石沿下方。
        batch.box(c,width-2*inset+sz,t,sz,X,bottom+y,Z+k*(h/2-inset),mat);
        batch.box(c,sz,t,h-2*inset-sz,X+k*(width/2-inset),bottom+y,Z,mat);
      }
    }
    const cyl=new THREE.CylinderGeometry(1,1,1,48);
    const bowl=(y,rad,height,c,mat)=>batch.add(cyl,c,mat,X,bottom+y,Z,0,0,0,rad,height,rad);
    bowl(.337,r,.115,0x927651,'metal');
    bowl(.409,r*1.07,.043,porcelain,'gloss');
    bowl(.436,r*.918,.032,water,'emit');
    bowl(.604,r*.38,.35,brass,'metal');
    bowl(.769,r*.675,.08,porcelain,'gloss');
    bowl(.827,r*.693,.037,brass,'metal');
    bowl(.852,r*.609,.024,0x71c4bd,'emit');
    bowl(.91,r*.125,.15,brass,'metal');
    cyl.dispose();

    const falls=[], path=new THREE.QuadraticBezierCurve3();
    const ripple=new THREE.TorusGeometry(1,.045,4,24);
    const base=bottom+.269;
    for(let i=0;i<8;i++){
      const phi=(i+.5)*PI/4,dx=Math.cos(phi),dz=Math.sin(phi);
      const x=dx*fw*.388,z=dz*fd*.388;
      const t=i%2?.39:.28;
      path.v0.set(dx*r*t,.855,dz*r*t);
      path.v1.set(x*.44,i%2?1.84:2.13,z*.44);
      path.v2.set(x,.27,z);
      const stream=new THREE.TubeGeometry(path,16,.0115,5,false);
      batch.add(stream,0xace5e0,'emit',X,bottom,Z);
      stream.dispose();
      const reach=Math.min(.165,r*.23);
      for (const f of [1,.59]) {
        const size=reach*f;
        batch.add(ripple,f===1?0x7dccca:0xb3eeeb,'emit',X+x,base+.014,Z+z,PI/2,0,0,size,size,size);
      }
      falls.push({x,z});
    }
    ripple.dispose();
    const pool=new THREE.PlaneGeometry(width-.22,h-.22,30,30);
    pool.rotateX(-PI*.5);
    const v=pool.attributes.position;
    const color=new THREE.BufferAttribute(new Float32Array(v.count*3),3);
    pool.setAttribute('color',color);
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    const surface=new THREE.Mesh(pool,mat);
    surface.position.set(X,base,Z);
    surface.name='ci3:pool';
    group.add(surface);owned.geos.push(pool);owned.mats.push(mat);
    if(batch.collider)batch.collider.group=surface;
    const dist=[],edge=[];
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),z=v.getZ(i);
      dist.push(Math.min(...falls.map(f=>Math.hypot(x-f.x,z-f.z))));
      edge.push(Math.max(0,Math.min(1,Math.min(fw/2-Math.abs(x),fd/2-Math.abs(z))*2.8)));
    }
    let last=-1;
    group.userData.ripples=function(time){
      if(!surface.visible || time-last<1/24)return;
      last=time;
      for(let i=0;i<v.count;i++){
        const a=Math.sin(dist[i]*18-time*4.15);
        const b=Math.sin(v.getX(i)*7.64-v.getZ(i)*8.4+time*2.32);
        const c=.52+.44*edge[i]+a*.092+b*.045;
        const high=Math.max(0,a+b-1.47)*.18+Math.max(0,.24-dist[i])*.66;
        v.setY(i,(a+b)*.005);
        color.setXYZ(i,.038*c+high,.306*c+high,.325*c+high);
      }
      color.needsUpdate=v.needsUpdate=true;
    };
    group.userData.ripples(0);
  }

  // 远层只画可以从中庭看见的楼板、店面和栏杆；物品与碰撞只存在于玩家所在层。
  function* buildAtrium(p,group,front,owned){
    const a=p.atrium,X=p.x0+p.w/2,Z=p.y0+p.h/2;
    const brass=0xd2aa61,stone=0xd1b996,pine=0x234440,glow=0xffd78b;
    const shades=[0x214746,0x843426,0x29364e];
    const Y=l=>(l-p.level)*FLOOR_H;
    // 挑空和远层店面与本层分批绘制，楼梯过渡时用真实目标层替换对应的简模。
    const gallery=new THREE.Group();
    gallery.name='ci3:atrium';
    group.add(gallery);
    const backdrops=[],slabs=[];
    group.userData.gallery={group:gallery,levels:backdrops,slabs:slabs};
    let batch=new Batch();
    function emitSlab(dst,l){
      const y=Y(l);
      // 地表也有铺装，首层的浅色瓷砖要与实际站立时的地板在同一高度。
      const holes=l && l<a.levels?verticalOpenings(p,true):[];
      const pad=(x,z,w,d)=>slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,holes,(left,t,r,b)=>{
        const cx=(left+r)/2,cz=(t+b)/2;
        dst.box(stone,r-left,.2,b-t,cx,y-.096,cz);
        if(l===p.level+1)p.slabs.push(slabBox3(left,t,r,b,p.floorY+y-.196,p.floorY+y+.004));
      });
      if(!l)pad(X,Z,p.w,p.h);
      else for(const i of [-1,1]){
        pad(X,Z+i*(p.h-a.y)*.5,p.w,a.y);
        pad(X+i*(p.w-a.x)*.5,Z,a.x,a.h);
      }
    }
    // 本层天花板直接并入本层主体网格，爬梯隐藏目标层简模时不会透视消失。
    emitSlab(front,p.level+1);
    function backdrop(l){
      const y=Y(l);
      if(l!==p.level+1){
        const sb=new Batch();
        emitSlab(sb,l);
        const sm=finishBatch(sb,'ci3:gallery-slab-f'+l,owned);
        slabs[l]=sm;
        gallery.add(sm);
      }
      if(l>=a.levels)return;
      const bg=new Batch();
      const holes=l && l<a.levels?verticalOpenings(p,true):[];
      const pad=(x,z,w,d)=>slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,holes,(left,t,r,b)=>{
        const cx=(left+r)/2,cz=(t+b)/2;
        bg.box(l===0?0xb69d83:0xb8a38b,r-left,.009,b-t,cx,y+.008,cz,'emit');
      });
      if(!l)pad(X,Z,p.w,p.h);
      else for(const i of [-1,1]){
        pad(X,Z+i*(p.h-a.y)*.5,p.w,a.y);
        pad(X+i*(p.w-a.x)*.5,Z,a.x,a.h);
      }
      for(const side of [-1,1]){
        bg.box(0xaa9075,p.w,3.12,.18,X,y+1.55,Z+side*(p.h/2-.1),'emit');
        bg.box(0xae977f,.18,3.12,p.h,X+side*(p.w/2-.1),y+1.55,Z,'emit');
      }
      a.stores.forEach(({x,ix,iy,span,y:sy},index)=>{
        const len=2*span+.91;
        const panel=(u,v,h,w,t,d,c)=>bg.box(c,ix?d:w,t,ix?w:d,
          p.x0+x+.5+u*iy+v*ix,y+h,p.y0+sy+.5-u*ix+v*iy,'emit');
        const ink=shades[(index+l)%shades.length];
        panel(0,.22,1.4,len,2.75,.39,ink);
        panel(0,.46,2.2,len*.39,.093,.032,0xffedc8);
        panel(0,.47,1.81,len,.048,.096,glow);
        for(let k=-span;k<=span;k++){
          panel(k,.45,.96,.92,1.55,.16,(k+index+l)%2?0xf3c18c:0xe19d68);
          panel(k,.556,.415,.84,.38,.11,0x71513e);
          panel(k-.18,.571,.76,.233,.39,.067,ink);
          panel(k+.12,.563,.87,.239,.51,.085,0xb65738);
          panel(k+.25,.568,.714,.20,.23,.092,0xefd899);
        }
      });
      const g=finishBatch(bg,'ci3:gallery-f'+l,owned);
      backdrops[l]=g;
      gallery.add(g);
    }

    function ring(y,t,depth,inset,c,mat){
      const w=a.w+2*inset,d=a.h+2*inset;
      for(const dir of [-1,1]){
        batch.box(c,w+depth,t,depth,X,y,Z+dir*d/2,mat);
        batch.box(c,depth,t,d-depth,X+dir*w/2,y,Z,mat);
      }
    }
    const deck=(l,ceil)=>{
      const y=Y(l);
      if(l!==p.level)backdrop(l);
      ring(y-.072,.215,.105,0,0x674733);
      ring(y-.165,.036,.113,0,glow,'emit');
      if(l>0 && !ceil){
        ring(y+.48,.84,.052,0,0x90bfb8,'glass');
        ring(y+.945,.054,.083,0,brass,'metal');
        for(let i=0;i<=a.w;i++)for(const k of [-1,1])
          batch.box(brass,.042,.96,.042,X-a.w/2+i,y+.47,Z+k*a.h/2,'metal');
        for(let i=1;i<a.h;i++)for(const k of [-1,1])
          batch.box(brass,.042,.96,.042,X+k*a.w/2,y+.47,Z-a.h/2+i,'metal');
      }
      if(!ceil){
        ring(y+.031,.018,.066,.4,brass,'metal');
        ring(y+.036,.017,.028,.5,0x79452b);
      }
    };
    for(let j=0;j<=a.levels;j++){
      const y=Y(j);
      deck(j,j===a.levels);
      yield;
      if(j===a.levels)continue;
      // 连续的回廊檐边、暗槽与圆柱。
      ring(y+2.914,.12,.23,.43,0xe1c8a2);
      ring(y+2.84,.025,.092,.43,0xffedc7,'emit');
      for(const i of [-1,1])for(const k of [-1,1]){
        batch.cyl(brass,.094,3.18,X+i*(a.w/2-.13),y+1.52,Z+k*(a.h/2-.13),'metal');
      }
    }
    const top=Y(a.levels);
    batch.box(0x78949e,a.w,.075,a.h,X,top+.21,Z,'emit');
    for(let i=0;i<=a.w;i++)
      batch.box(pine,.16,.11,a.h,X-a.w/2+i,top+.093,Z,'metal');
    for(let i=0;i<=a.h;i++)
      batch.box(pine,a.w,.18,.10,X,top+.093,Z-a.h/2+i,'metal');

    // 水景池与高低错落的环形吊灯都位于正中央，在底层和顶层仍是同一套高度。
    if(!CITYDAMAGE.destroyed(p.buildingId+':pool')){
      const basin=p.objs.find(o=>o.fixture && o.kind==='fountain');
      if(basin){
        basin.fragments=[];
        batch.collider=basin;
        window.CONTACT3?.resetParts(basin);
      }
      mallFountain(p,X,Z,Y(0),gallery,batch,owned);
      if(basin){
        batch.collider=null;
        window.CONTACT3?.room(p).object(basin);
      }
    }
    yield;
    const rad=Math.min(a.w,a.h)*.315;
    for(let j=0;j<a.levels+1;j++){
      const y=top-1.45-j*2.14,ang=j*1.27;
      const cx=X+Math.cos(ang)*rad*.36,cz=Z+Math.sin(ang)*rad*.36,r=rad*(.52+.2*Math.cos(j));
      for(let i=0;i<32;i++){
        const t=i*PI/16,x=cx+r*Math.cos(t),z=cz+r*Math.sin(t);
        batch.box(i%8?0xffdc90:brass,.201*r,.06,.058,x,y,z,i%8?'emit':'metal',-t-PI/2);
        if(i%16===0)batch.cyl(brass,.009,top-y,x,(top+y)/2,z,'metal');
      }
    }
    gallery.add(finishBatch(batch,'ci3:atrium-trim',owned));
    yield;
    batch=front;
    p.atrium.stores.forEach(({x,y,ix,iy,span},i)=>{
      const sx=p.x0+x+.5,sz=p.y0+y+.5,len=2*span+.91;
      function bar(u,v,h,w,t,d,c,m){
        batch.box(c,ix?d:w,t,ix?w:d,sx+u*iy+v*ix,h,sz-u*ix+v*iy,m);
      }
      bar(0,.37,2.27,len,1.02,.47,shades[i]);
      bar(0,.55,1.78,len,.046,.175,glow,'emit');
      bar(0,.55,2.78,len,.08,.175,brass,'metal');
      for(const k of [-1,1]){
        bar(k*(len/2-.1),.45,1.36,.13,2.72,.22,brass,'metal');
        bar(k*(len/2-.1),.57,1.36,.044,2.68,.036,glow,'emit');
      }
    });
    storeSigns(p,group,owned);
  }

  function buildFloor(plan, group, batch){
    const g = plan.grid, w = plan.w, h = plan.h;
    // 首层铺装略高于室外简化底图（.013），门槛和地毯仍铺在地面之上。
    const baseY = plan.level ? .012 : .016;
    plan.surfaceY=baseY;
    const floorChar = PROGRAMS[plan.program].floor;
    batch.b.floor={pos:[],nor:[],uv:[],col:[]};
    batch.floorMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.025});
    const code=plan.atrium?',':floorChar==='g'?'c':floorChar;
    // 内墙是薄墙，地板经过整格，遮蔽只沿外沿添加。
    const mask=Array.from({length:h},()=>Array(w).fill(code));
    // 材料只改变铺装，不影响通行、破坏后的底图或商场中庭。仍共用同一批地板网格。
    const finishes={bath:',',kitchen:',',locker:',',stock:'c',office:'r',studio:'a',meeting:'r'};
    for(const r of [...(plan._featureRooms||[]),...(plan.finishes||[])]){
      const finish=r.finish||finishes[r.kind];
      if(!finish)continue;
      for(let y=r.y;y<Math.min(r.y+r.h,h);y++)for(let x=r.x;x<Math.min(r.x+r.w,w);x++)
        mask[y][x]=finish;
    }
    window.SURFACE3?.ground(batch.floorMat,mask,0,0,w,h,plan.x0,plan.y0);
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        const a=plan.atrium,s=plan.stairs,e=plan.elevator;
        if(plan.marina && TIDE_MARINA_LAYOUT.isVoid(plan.level,x,y))continue;
        if(plan.level && ((a && x>=a.x && x<a.x+a.w && y>=a.y && y<a.y+a.h) ||
          (s && x>=s.gx && x<s.gx+s.w && y>=s.gy && y<s.gy+s.h) ||
          (e && x>=e.gx && x<e.gx+e.w && y>=e.gy && y<e.gy+e.h))) continue;
        // 薄隔墙两侧现在可通行，地板在墙底连续铺设。
        const wx = plan.x0 + x + 0.5, wz = plan.y0 + y + 0.5;
        const color=plan.marina ? TIDE_MARINA_LAYOUT.floorColor(plan,x,y,mask[y][x]) :
          a?((x+y)%2?0xd7c7b1:0xcab9a8):floorColor(plan,mask[y][x]===code?floorChar:mask[y][x],x,y);
        if(plan.marina && TIDE_MARINA_LAYOUT.trimTile(plan,batch,x,y,color))continue;
        batch.add(ensureGeo().plane, color, 'floor', wx, baseY, wz, -PI / 2, 0, 0, 1, 1, 1);
      }
    }
    /* 入口脚垫随门方向旋转，橡胶收边、嵌条与防滑肋合批。 */
    if (plan.exit && !plan.marina){
      const ex = plan.exit.x, ez = plan.exit.y;
      const vertical=/[WE]/.test(plan.exit.side||plan.entrance?.dir||'');
      const col=mixHex(PROGRAMS[plan.program].accent,0x48382b,.41);
      function strip(width,depth,height,off,y,tint,finish){
        batch.box(tint,vertical?depth:width,height,vertical?width:depth,
          ex+(vertical?off:0),y,ez+(vertical?0:off),finish);
      }
      strip(1.25,.78,.011,0,.022,0x302e2c,'rubber');
      strip(1.168,.694,.005,0,.029,col,'cloth');
      for(const s of [-1,1])strip(1.19,.013,.005,s*.351,.029,0x8b806e,'metal');
      for(let i=-6;i<=6;i++)strip(1.138,.023,.004,i*.05,.033,shade(col,.76),'cloth');
    }
  }

  function isOuterWall(plan, x, y){
    return x === 0 || y === 0 || x === plan.w - 1 || y === plan.h - 1;
  }

  function entranceWallTile(plan, x, y){
    if (!plan.entrance || !plan.exit) return false;
    const d = plan.entrance.dir;
    if (d === 'S') return y === plan.h - 1 && x === plan.exit.gx;
    if (d === 'N') return y === 0 && x === plan.exit.gx;
    if (d === 'E') return x === plan.w - 1 && y === plan.exit.gy;
    if (d === 'W') return x === 0 && y === plan.exit.gy;
    return false;
  }

  function buildWalls(plan, group, batch){
    const g = plan.grid, w = plan.w, h = plan.h;
    const pal = PROGRAMS[plan.program];
    const roof = plan.program === 'roof';
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        if (g[y][x] !== '#') continue;
        batch.partition=null;
        const edge=isOuterWall(plan,x,y);
        const outer = edge && !plan.meta.thinWalls;
        const wx = plan.x0 + x + 0.5;
        const wz = plan.y0 + y + 0.5;
        if (outer && entranceWallTile(plan, x, y) && !roof){
          buildEntranceWall(plan, batch, x, y, wx, wz);
          continue;
        }
        if (!outer){
          /* 内墙按邻接方向拉通：直墙 1.0×0.20，丁字口两根薄墙交叉，
             既没有柱缝，也不会变成 1 格厚的碉堡墙。 */
          // 薄外墙与隔断端部同格时共享墙板破坏记录，不能覆盖可从街面穿入的外墙。
          if(edge && CITYBREACH.open(plan.buildingId,plan.level,plan.x0+x,plan.y0+y))continue;
          batch.partition=(edge&&plan.panels.get((plan.x0+x)+','+(plan.y0+y)))||
            recordPanel(plan,plan.x0+x,plan.y0+y,false);
          const col = shade(mixHex(pal.wall,0xe7dfd2,.43), 1.00 + ((x * 7 + y * 3) % 5) * 0.009);
          const lw=g[y][x-1]==='#'||plan.doors.some(d=>d.axis==='h'&&d.gy===y&&d.gx+d.w===x);
          const rw=g[y][x+1]==='#'||plan.doors.some(d=>d.axis==='h'&&d.gy===y&&d.gx===x+1);
          const uw=g[y-1]?.[x]==='#'||plan.doors.some(d=>d.axis==='v'&&d.gx===x&&d.gy+d.h===y);
          const dw=g[y+1]?.[x]==='#'||plan.doors.some(d=>d.axis==='v'&&d.gx===x&&d.gy===y+1);
          const H = 2.95;
          const isolated = !lw && !rw && !uw && !dw;
          if (isolated){
            batch.box(col, 0.28, H, 0.28, wx, H / 2, wz, 'rough');
          } else {
            // Stop the short arm at the plaster face of a T intersection.
            // A door frame or the outer skin still needs the entire half span.
            if(lw||rw){
              const l=lw||x===0 ? .5 : .10,r=rw||x===w-1 ? .5 : .10,px=wx+(r-l)/2;
              batch.box(col,l+r,H,.20,px,H/2,wz,'rough');
              batch.box(shade(col,.70),l+r,.09,.24,px,.045,wz,'rough');
            }
            if(uw||dw){
              const a=uw||y===0 ? .5 : .10,b=dw||y===h-1 ? .5 : .10,pz=wz+(b-a)/2;
              batch.box(col,.20,H,a+b,wx,H/2,pz,'rough');
              batch.box(shade(col,.70),.24,.09,a+b,wx,.045,pz,'rough');
            }
          }
          batch.partition=null;
          continue;
        }
        const cornerPost=(x===0||x===w-1)&&(y===0||y===h-1);
        if(!cornerPost){
          if(CITYBREACH.open(plan.buildingId,plan.level,plan.x0+x,plan.y0+y))continue;
          batch.partition=recordPanel(plan,plan.x0+x,plan.y0+y,true);
        }
        if (roof){
          buildParapet(plan, batch, x, y, wx, wz);
          continue;
        }
        const horizontal = (y === 0 || y === h - 1);
        const corner = (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
        if (corner){
          const col = shade(pal.outer, 0.92);
          batch.box(col, 0.34, 2.95, 0.34, wx, 1.475, wz, 'rough');
          // 角柱到两面外墙各有 .33 格间隙，补齐至墙顶。
          batch.box(col,.34,2.95,.3,wx+(x===0?.33:-.33),1.475,wz,'rough');
          batch.box(col,.3,2.95,.34,wx,1.475,wz+(y===0?.33:-.33),'rough');
          continue;
        }
        /* 外墙：入口面做真正能看穿城市的冲孔窗，其余三面是实墙 +
           内嵌蓝玻璃窗。这样从街上能看到城市，室内又不会出现一圈
           栅栏式的柱子。 */
        const wallCol = shade(pal.outer, 0.92 + ((x + y) % 4) * 0.02);
        const glassCol = 0x9fc4d8;
        const entranceSide = plan.entrance && plan.entrance.dir ? plan.entrance.dir : 'S';
        const side = (y === 0) ? 'N' : (y === h - 1) ? 'S' : (x === 0) ? 'W' : 'E';
        if (side !== entranceSide){
          batch.box(wallCol, horizontal ? 1.0 : 0.30, 2.95, horizontal ? 0.30 : 1.0,
            wx, 1.475, wz, 'rough');
          /* 每 4 格才嵌一扇窗，其余是连续实墙，避免“一圈柱子”的错觉。 */
          if (((horizontal ? x : y) % 4) === 0){
            const ix = (side === 'W') ? 0.17 : (side === 'E') ? -0.17 : 0;
            const iz = (side === 'N') ? 0.17 : (side === 'S') ? -0.17 : 0;
            if (horizontal){
              batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.62, wz + iz,
                0, 0, 0, 0.86, 1.40, 0.03);
              batch.box(shade(wallCol, 0.78), 0.94, 0.06, 0.36, wx, 0.92, wz, 'metal');
              batch.box(shade(wallCol, 0.78), 0.94, 0.05, 0.36, wx, 2.32, wz, 'metal');
            } else {
              batch.add(ensureGeo().box, glassCol, 'glass', wx + ix, 1.62, wz,
                0, 0, 0, 0.03, 1.40, 0.86);
              batch.box(shade(wallCol, 0.78), 0.36, 0.06, 0.94, wx, 0.92, wz, 'metal');
              batch.box(shade(wallCol, 0.78), 0.36, 0.05, 0.94, wx, 2.32, wz, 'metal');
            }
          }
          continue;
        }
        /* 入口面只开一条连续的大窗带（6 格/5 格），不在每格之间
           留柱子；其余位置是连续实墙。 */
        let inBand = false, bandStart = 1, bandEnd = 0;
        if (side === 'S' || side === 'N'){
          const c = plan.exit ? plan.exit.gx : Math.floor(w / 2);
          bandStart = clamp(c - 3, 1, Math.max(1, w - 7));
          bandEnd = Math.min(w - 2, bandStart + 5);
          inBand = x >= bandStart && x <= bandEnd;
        } else {
          const c = plan.exit ? plan.exit.gy : Math.floor(h / 2);
          bandStart = clamp(c - 2, 1, Math.max(1, h - 6));
          bandEnd = Math.min(h - 2, bandStart + 4);
          inBand = y >= bandStart && y <= bandEnd;
        }
        if (!inBand){
          batch.box(wallCol, horizontal ? 1.0 : 0.30, 2.95, horizontal ? 0.30 : 1.0,
            wx, 1.475, wz, 'rough');
          continue;
        }
        if (horizontal){
          batch.box(wallCol, 1.0, 0.72, 0.30, wx, 0.36, wz, 'rough');
          batch.box(wallCol, 1.0, 0.40, 0.30, wx, 2.75, wz, 'rough');
          batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.66, wz, 0, 0, 0, 0.98, 1.70, 0.05);
          batch.box(shade(wallCol, 0.78), 1.0, 0.06, 0.36, wx, 0.76, wz, 'metal');
          batch.box(shade(wallCol, 0.78), 1.0, 0.05, 0.36, wx, 2.56, wz, 'metal');
          if (x === bandStart) batch.box(wallCol, 0.12, 1.72, 0.32, wx - 0.46, 1.66, wz, 'rough');
          if (x === bandEnd) batch.box(wallCol, 0.12, 1.72, 0.32, wx + 0.46, 1.66, wz, 'rough');
        } else {
          batch.box(wallCol, 0.30, 0.72, 1.0, wx, 0.36, wz, 'rough');
          batch.box(wallCol, 0.30, 0.40, 1.0, wx, 2.75, wz, 'rough');
          batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.66, wz, 0, 0, 0, 0.05, 1.70, 0.98);
          batch.box(shade(wallCol, 0.78), 0.36, 0.06, 1.0, wx, 0.76, wz, 'metal');
          batch.box(shade(wallCol, 0.78), 0.36, 0.05, 1.0, wx, 2.56, wz, 'metal');
          if (y === bandStart) batch.box(wallCol, 0.32, 1.72, 0.12, wx, 1.66, wz - 0.46, 'rough');
          if (y === bandEnd) batch.box(wallCol, 0.32, 1.72, 0.12, wx, 1.66, wz + 0.46, 'rough');
        }
      }
    }
  }

  function buildParapet(plan, batch, x, y, wx, wz, horizontal = y===0 || y===plan.h-1){
    const pal = PROGRAMS[plan.program];
    if(batch.partition)batch.partition.parapet=true;
    batch.box(shade(pal.outer, 0.9), horizontal ? 1.0 : 0.28, 0.92, horizontal ? 0.28 : 1.0,
      wx, 0.46, wz, 'rough');
    batch.box(shade(pal.outer, 0.72), horizontal ? 1.02 : 0.34, 0.08, horizontal ? 0.34 : 1.02,
      wx, 0.95, wz, 'rough');
    if ((x + y) % 2 === 0){
      batch.add(ensureGeo().box, 0x8fb4c8, 'glass', wx, 0.5, wz, 0, 0, 0,
        horizontal ? 0.72 : 0.04, 0.62, horizontal ? 0.04 : 0.72);
    }
  }

  function buildEntranceWall(plan, batch, x, y, wx, wz){
    const pal = PROGRAMS[plan.program];
    const horizontal = (y === 0 || y === plan.h - 1);
    const col = shade(pal.outer, 0.9);
    const prog = plan.program || '';
    const isWood = prog === 'apartment' || prog === 'hotel' || prog === 'restaurant' || prog === 'retail';
    const isInd = prog === 'factory' || prog === 'warehouse' || prog === 'parking';
    const jambCol = isInd ? 0x353c42 : isWood ? mixHex(0x6b452a, pal.accent, 0.25) : shade(col, 0.7);
    const jambFin = isWood ? 'rough' : 'metal';
    const headerCol = isInd ? 0xd4aa3a : shade(pal.accent, 1.0);
    if (horizontal){
      batch.box(col, 1.0, 0.55, 0.30, wx, 2.67, wz, 'rough');
      batch.box(jambCol, 0.12, 2.25, 0.34, wx - 0.46, 1.125, wz, jambFin);
      batch.box(jambCol, 0.12, 2.25, 0.34, wx + 0.46, 1.125, wz, jambFin);
      batch.box(headerCol, 1.0, 0.10, 0.40, wx, 2.34, wz, jambFin);
    } else {
      batch.box(col, 0.30, 0.55, 1.0, wx, 2.67, wz, 'rough');
      batch.box(jambCol, 0.34, 2.25, 0.12, wx, 1.125, wz - 0.46, jambFin);
      batch.box(jambCol, 0.34, 2.25, 0.12, wx, 1.125, wz + 0.46, jambFin);
      batch.box(headerCol, 0.40, 0.10, 1.0, wx, 2.34, wz, jambFin);
    }
  }

  // 和轿厢、楼梯共用净口尺寸。楼梯洞口退入围板中线，既避免楼板切面与井壁内侧共面闪烁，也不留边缝。
  function verticalOpenings(plan,up){
    const holes=[],g=plan.lift,s=plan.flight;
    if(g)holes.push([g.left,g.rear,g.right,g.door]);
    if(s && up){
      const inset=s.side*.5;
      holes.push([s.x-s.lane-inset,s.back+inset,s.x+s.lane+inset,s.front]);
    }
    return holes;
  }

  function buildCeiling(plan,batch){
    if(!plan.ceiling)return;
    const {w,h,x0,y0,lift:g}=plan;
    const border=plan.meta.thinWalls?0:.5;
    const up=plan.level+1<plan.storeys;
    const holes=verticalOpenings(plan,up);
    const bottom=plan.ceilY-plan.floorY-.005;
    const thick=FLOOR_H-bottom;
    const pal=PROGRAMS[plan.program];
    const plaster=plan.work?0xb4bec6:mixHex(0xeeeae0,pal.wall,.19);
    // 实心板从外墙顶接到上一层地面。首层预览也用这份模型，不随相机朝向剖切。
    slabPanels3(x0+border,y0+border,x0+w-border,y0+h-border,holes,(l,t,r,b)=>{
      batch.box(plaster,r-l,thick,b-t,(l+r)/2,bottom+thick/2,(t+b)/2);
      plan.slabs.push(slabBox3(l,t,r,b,plan.floorY+bottom,plan.floorY+FLOOR_H));
    });

    ceilingPanels(plan,batch);
  }

  // 轿厢顶高 2.45 米，厅门上方封边，井内仍可自由升降。所有带电梯的楼宇共用。
  function buildLiftTransom(plan,batch){
    const g=plan.lift;
    if(!g)return;
    const bottom=plan.ceilY-plan.floorY-.005,d=bottom-2.44;
    if(d<=.01)return;
    const y=(2.44+bottom)/2;
    for(const x of [g.left,g.right])batch.box(C.metalD,.045,d,2*g.deep,x,y,g.z,'metal');
    for(const z of [g.rear,g.door])batch.box(C.metalD,2*g.half,d,.045,g.x,y,z,'metal');
  }

  // Geometry and layout share the same mask, including the stair and lift cores.
  function ceilingPanels(plan,batch,put){
    const {w,h,x0,y0}=plan,border=plan.meta.thinWalls?0:.5;
    const bottom=plan.ceilY-plan.floorY-.005,pal=PROGRAMS[plan.program];
    const plaster=plan.work?0xb4bec6:mixHex(0xeeeae0,pal.wall,.19);
    const inCore=(x,z)=>[plan.stairs,plan.elevator].some(k=>k &&
      x>=k.gx && x<k.gx+k.w && z>=k.gy && z<k.gy+k.h);
    if(plan.work){
      for(let z=0;z<h;z++)for(let x=0;x<w;x++){
        if(inCore(x,z))continue;
        const l=Math.max(x,border),r=Math.min(x+1,w-border);
        const t=Math.max(z,border),b=Math.min(z+1,h-border);
        const cx=x0+(l+r)/2,cz=y0+(t+b)/2;
        batch?.plane(0xdde2e2,r-l-.014,b-t-.014,cx,bottom-.007,cz,PI/2,0,'rough');
        if(x%3===2 && z%3===2 && x<w-1 && z<h-1){
          batch?.plane(pal.light,.82,.48,cx,bottom-.016,cz,PI/2,0,'emit');
          put?.(cx-x0,cz-y0,bottom-.07,5.2,1.13,null,null,false,.82,0);
        }
      }
      return;
    }
    const industrial=plan.program==='industrial';
    const trim=industrial?C.metalD:mixHex(plaster,0x7e7563,.4);
    const clear=(x,z)=>x>=0&&z>=0&&x<w&&z<h&&!inCore(x,z)&&
      !['#','V','~'].includes(plan.grid[Math.floor(z)][Math.floor(x)]);
    function lamp(x,z,dx,dz,power){
      const drop=industrial?.20:0,y=bottom-drop;
      const width=industrial?.24:.17;
      const rods=drop?Math.max(2,Math.ceil((dx+dz)/3)):0;
      for(let i=0;i<rods;i++){
        const t=(i+.5)/rods-.5;
        batch?.box(trim,.025,drop,.025,x0+x+t*dx,y+drop/2,y0+z+t*dz,'metal');
      }
      batch?.box(trim,(dx||width)+.07,.06,(dz||width)+.07,x0+x,y-.03,y0+z,'metal');
      batch?.box(pal.light,dx||width,.022,dz||width,x0+x,y-.071,y0+z,'emit');
      put?.(x,z,y-.10,5.6,power,null,null,false,dx,dz);
    }

    // Short fittings follow dining tables and rooms. Fill the remaining open space.
    if(['restaurant','apartment','hotel'].includes(plan.program)){
      const placed=[];
      function panel(x,z,gap){
        if(placed.some(([u,v])=>(u-x)**2+(v-z)**2<gap*gap))return;
        for(const len of [1.6,.76])for(const dx of [len,0]){
          const dz=len-dx;
          if(![-1,0,1].every(i=>[-1,0,1].every(j=>clear(x+i*(dx||.24)/2,z+j*(dz||.24)/2))))continue;
          lamp(x,z,dx,dz,1.95);
          placed.push([x,z]);
          return;
        }
      }
      for(const o of plan.objs)if(o.kind==='diningtable')
        panel(o.x-x0+o.w/2,o.y-y0+o.h/2,2);
      for(const r of plan.rooms)panel(r.x+r.w/2,r.y+r.h/2,2.5);
      const cols=Math.ceil(w/4.5),rows=Math.ceil(h/4.5);
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
        panel((i+.5)*w/cols,(j+.5)*h/rows,3.1);
      return;
    }

    // Keep continuous runs parallel to shelf fronts or across parking bays.
    const shelves=plan.objs.filter(o=>o.kind==='shelf');
    const horizontal=plan.program==='parking'||(shelves.length?
      shelves.reduce((sum,o)=>sum+o.w-o.h,0)>=0:w>=h);
    const across=horizontal?h:w,along=horizontal?w:h;
    const lanes=Math.max(1,Math.round(across/4));
    const overShelf=v=>shelves.some(o=>horizontal?
      v>=o.y-y0&&v<o.y-y0+o.h:v>=o.x-x0&&v<o.x-x0+o.w);
    for(let i=0;i<lanes;i++){
      const center=(i+.5)*across/lanes;
      const v=[center,center-1,center+1].find(t=>t>=1&&t<=across-1&&!overShelf(t))??center;
      let start=-1;
      for(let u=0;u<=along;u++){
        if(u<along&&[-.13,.13].every(d=>horizontal?clear(u+.5,v+d):clear(v+d,u+.5))){
          if(start<0)start=u;
        }else if(start>=0){
          const mid=(start+u)/2,len=u-start-Math.min(1.2,(u-start)*.35);
          lamp(horizontal?mid:v,horizontal?v:mid,horizontal?len:0,horizontal?0:len,industrial?1.35:1.2);
          start=-1;
        }
      }
    }
  }

  // 预览挂在梯段下。下行梯段已整体下移一层，围墙使用梯段本地坐标。
  // 踏入楼梯后，CITYGAME 用完整楼层接替这段围护，再从原路退回时复原。
  function landingPreview(s,owned,up){
    const batch=new Batch(),h=s.rise,y=up?h*1.5:h/2;
    const z=(s.front+s.back)/2,d=s.front-s.back,w=s.half*2;
    for(const side of [-1,1]){
      batch.box(0xb4a699,s.side,h,d,s.x+side*(s.half-s.side/2),y,z);
      batch.box(0xb4a699,s.lane*2,h,s.side,s.x,y,z+side*(d-s.side)/2);
    }
    batch.box(0xddd6c9,w,.09,d,s.x,up?2*h-.045:-.045,z);
    if(up)batch.box(0xffe4b8,w*.55,.03,.21,s.x,2*h-.101,z,'emit');
    return finishBatch(batch,up?'ci3:landing-preview':'ci3:lower-preview',owned);
  }

  function buildDoorFrames(plan, group, batch){
    const pal = PROGRAMS[plan.program];
    const prog = plan.program || '';
    const isWood = prog === 'apartment' || prog === 'hotel' || prog === 'restaurant';
    const isInd = prog === 'factory' || prog === 'warehouse' || prog === 'parking';
    const isClinic = prog === 'hospital' || prog === 'clinic';
    const isLuxury = prog === 'hotel' || prog === 'lobby' || prog === 'mall' || prog === 'gallery';
    const frame = isWood ? 0x6b462b : isInd ? 0x353c42 : isClinic ? 0x8ea8b0 : shade(pal.wall, 0.68);
    const fin = isWood ? 'rough' : 'metal';
    const headerAccent = isInd ? 0xd4aa3a : isLuxury ? 0xc8a862 : shade(frame, 0.85);
    for (const d of plan.doors){
      const across=d.axis==='h',span=(across?d.w:d.h)||1;
      const trim=(col,t,y,width,height,depth,finish='rough')=>batch.box(col,across?width:depth,
        height,across?depth:width,d.x+(across?t:0),y,d.y+(across?0:t),finish);
      if (isLuxury && span >= 1.5){
        // 高挑玻璃亮窗门楣 + 黄铜细压条
        trim(mixHex(pal.wall,0xe7dfd2,.43),0,2.76,span,.38,.20);
        trim(0x9fc4d8,0,2.39,span-.14,.34,.04,'glass');
        trim(headerAccent,0,2.56,span,.05,.28,'metal');
        trim(headerAccent,0,2.19,span,.07,.28,'metal');
      } else {
        trim(mixHex(pal.wall,0xe7dfd2,.43),0,2.57,span,.76,.20);
        trim(frame,0,2.19,span,.085,.27,fin);
        if (isWood) trim(shade(frame,1.14),0,2.27,span+.08,.055,.30,'rough');
        else if (isInd) trim(headerAccent,0,2.26,span-.08,.05,.29,'metal');
      }
      for(const s of [-1,1]){
        trim(shade(frame,isWood?1.08:1.18),s*(span/2-.034),1.08,.072,2.16,.27,fin);
        if (isWood || isLuxury) trim(headerAccent,s*(span/2-.034),.08,.082,.16,.29,isLuxury?'metal':'rough');
      }
    }
  }

  // 从街面看进大堂，或从另一层的楼梯向下看时，井道仍有一副关闭的厅门。
  function buildLanding(g,batch){
    batch.box(0x364044,g.half*2,2.45,g.deep*2,g.x,1.225,g.z,'metal');
    for(const sign of [-1,1]){
      batch.box(0x858d8c,g.gap-.006,2.24,.038,g.x+sign*g.gap/2,1.13,g.front+.016,'metal');
      batch.box(0xb19a71,.022,2.27,.025,g.x+sign*g.gap,1.14,g.front+.035,'metal');
    }
    batch.box(0x2e4545,g.gap*1.8,.19,.06,g.x,2.346,g.front+.038,'metal');
    batch.box(0xffd180,.17,.023,.065,g.x,2.346,g.front+.045,'emit');
  }

  function buildStairs(plan,group,batch,owned,s=plan.flight){
    const stone=plan.atrium?0xb39879:0x928e83,steel=0x474e4f,trim=0xc7a86b;
    const low=plan.level>0,high=plan.level<plan.storeys-1;
    const {front,back,turn,run,width,lane,mid,side,half}=s;
    // 导视独立于商铺牌，按两侧实际连通的楼层标示去向。窄楼里也能读到层号。
    const canvas=makeCanvas(512,108),ink=canvas.getContext('2d');
    ink.fillStyle='#1c3033';ink.fillRect(0,0,512,108);
    ink.strokeStyle='#86775f';ink.lineWidth=3;ink.strokeRect(3,3,506,102);
    ink.fillStyle='#64736b';ink.fillRect(255,17,2,74);
    ink.font='600 44px "PingFang SC","Microsoft YaHei",sans-serif';
    ink.textAlign='center';ink.textBaseline='middle';
    ink.fillStyle=high?'#94e6ce':'#a1a7a1';
    ink.fillText(s.arrivals?(high?'只出':'到达'):high?'↑  '+(plan.directoryLabels?.[plan.level+1]||((plan.level+2)+'F')):'顶层',128,57);
    ink.fillStyle=low?'#ffda8f':'#a1a7a1';
    ink.fillText(low?'↓  '+(plan.directoryLabels?.[plan.level-1]||(plan.level+'F')):s.arrivals?'出口':plan.newBay?'底层':'首层',384,57);
    const map=new THREE.CanvasTexture(canvas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
    const geometry=new THREE.PlaneGeometry(half*2,half*.422);
    const placard=new THREE.Mesh(geometry,material);
    placard.name='ci3:stair-directory';placard.position.set(s.x,2.66,front+.022);
    group.add(placard);group.userData.stairLabel=placard;
    owned.texs.push(map);owned.geos.push(geometry);owned.mats.push(material);
    // 侧板和后壁围住井道，面前两道入口与中间平台保持敞开。
    const depth=front-back;
    for(const sign of [-1,1]){
      const x=s.x+sign*(half-side/2);
      batch.box(0x807e72,side,s.rise,depth,x,s.rise*.5,front-depth/2,'rough');
      batch.box(trim,side+.005,s.rise,.027,x,s.rise*.5,front,'metal');
      const cx=s.x+sign*mid,open=sign<0?high:low;
      if(!open){
        batch.box(steel,width,.83,.066,cx,.425,front-.035,'metal');
        batch.box(trim,width,.046,.076,cx,.864,front-.035,'metal');
        batch.box(0xd4ceba,width*.55,.026,.015,cx,.51,front+.003,'rough');
      }else{
        const light=sign<0?0x78dac6:0xffc971;
        batch.box(light,width-.03,.012,.027,cx,.022,front+.022,'emit');
        for(const k of [-1,1]){
          batch.box(light,.021,.007,.143,cx+k*.042,.019,front+.157,'emit',k*.69);
        }
      }
    }
    batch.box(0x827b70,2*lane,s.rise,side,s.x,s.rise/2,back+side/2,'rough');
    // 地板按整格挖洞，井壁向内缩进了少量距离。补齐条止于围板中线，避免内壁共面闪烁。
    if(low && !plan.airport){
      const edge=plan.stairs.w/2,d=plan.stairs.h,wallMid=half-side*.5,rear=back+side*.5-(front-d);
      for(const sign of [-1,1])batch.box(stone,edge-wallMid,.04,d,
        s.x+sign*(edge+wallMid)/2,plan.surfaceY-.02,front-d/2,'rough');
      batch.box(stone,2*wallMid,.04,rear,s.x,plan.surfaceY-.02,front-d+rear/2,'rough');
    }
    if(!low || !high)batch.box(steel,2*s.center,.89,.066,s.x,.445,front-.035,'metal');
    if(!low)batch.box(stone,2*lane,.08,depth,s.x,-.029,(front+back)*.5,'rough');
    // 每段只画一次。上层俯视能看见下行踏步，楼顶不会多出一跑通往空中。
    function between(up){
      const pitch=up?s.rise:(plan.stairs.downRise??s.rise);
      const count=plan.newBay&&!up?LANDING3.flight({...plan.stairs,rise:pitch}).count:s.count;
      const flight=new Batch(),rise=pitch*.5,dh=rise/count,dz=run/count;
      const angle=Math.atan2(rise,run),length=Math.hypot(rise,run);
      for(const sign of [-1,1]){
        const x=s.x+sign*mid;
        const start=sign<0?0:rise;
        for(let i=0;i<count;i++){
          const y=start+(i+1)*dh,z=(sign<0?front:turn)+sign*(i+.5)*dz;
          flight.box(stone,width,dh+.013,dz+.003,x,y-dh*.5,z,'rough');
          flight.box(0xdec385,width,.014,Math.min(.032,dz*.3),x,y+.006,z-sign*dz*.36,'metal');
        }
        // 两侧封边、扶手和扶手柱都沿踏步的实际斜度摆放，扶手止于转角前。
        for(const k of [-1,1]){
          const a=x+k*width*.5,center=(turn+front)*.5;
          flight.box(steel,.027,.118,length,a,start+rise*.5-.046,center,'metal',0,-sign*angle);
          flight.box(trim,.033,.039,length,a,start+rise*.5+.72,center,'metal',0,-sign*angle);
          for(const f of [.025,.5,.975]){
            flight.box(steel,.027,.73,.029,a,start+f*rise+.35,
              (sign<0?front:turn)+sign*run*f,'metal');
          }
        }
      }
      flight.box(stone,lane*2,.112,turn-back,s.x,rise-.056,(turn+back)/2,'rough');
      flight.box(0xffefd3,lane*1.57,.059,.026,s.x,rise+.25,back+side+.012,'emit');
      const mesh=finishBatch(flight,up?'ci3:stairs-up':'ci3:stairs-down',owned);
      if(s.arrivals)mesh.name+=':arrivals';
      if(!plan.airport&&!plan.newBay)mesh.add(landingPreview({...s,rise:pitch},owned,up));
      mesh.position.y=up?0:-pitch;
      group.add(mesh);
    }
    if(high)between(true);
    if(low)between(false);
  }

  // Shared floor-local fixture positions. The renderer chooses power and budget.
  api.lightLayout = function(p){
    const out=[];
    function put(x,z,height,range,power,gate,owner,outdoor=false,dx=0,dz=0){
      out.push({x,z,height,range,power,gate,owner,outdoor,dx,dz});
    }
    if(p.airport){
      const {rows,centers,ceiling}=TIDE_T1.hallLights;
      // Clear the underside of each diffuser. The cone reaches the midpoint
      // of the widest aisle even on the lower arrivals ceiling.
      const height=ceiling(p.level)-.32;
      for(const z of rows)for(const x of centers){
        out.push({x,z,height,range:12,power:p.level?.86:.68,downBeam:1.26,stripLength:TIDE_T1.hallLights.length});
      }
      if(p.level)for(const g of TIDE_T1.gates){
        const {hall,landing,drop}=TIDE_T1;
        for(const t of [.16,.5,.84])
          put(g.x,hall+(landing-1.6-hall)*t,2.39-drop*t,5,.52,g.id);
        const rampX=g.x-TIDE_T1.ramp.offset;
        for(const z of [51,57,60.5])put(rampX,z,TIDE_T1.deck(z,rampX)+2.1,4.8,.42,g.id);
        put(g.x+2,landing,2.33-drop,5,.51,g.id);
        for(const z of [59.5,65,71,77,82.5])put(g.axis,z,1.96-drop,4.3,.42,g.id);
      }
    }else if(p.marina){
      TIDE_MARINA_LAYOUT.lighting(p,put);
    }else if(p.atrium){
      const w=p.atrium.w+.86,d=p.atrium.h+.86;
      for(const sign of [-1,1]){
        put(p.w/2,p.h/2+sign*d/2,2.80,5.2,.82,null,null,false,w+.092,0);
        put(p.w/2+sign*w/2,p.h/2,2.80,5.2,.82,null,null,false,0,d-.092);
      }
    }else if(p.ceiling){
      ceilingPanels(p,null,put);
      if(p.meta.thinWalls&&!p.newBay)buildThinEnvelope(p,null,put);
    }
    if(!p.airport&&out.length){
      // Tighten overlapping ranges while retaining the nearest light at every
      // accessible tile. A margin keeps the floor out of the attenuation tail.
      for(let z=0;z<p.h;z++)for(let x=0;x<p.w;x++){
        if(['#','X','V','~'].includes(p.grid[z][x]))continue;
        const terrace=p.terrace&&!TIDE_MARINA_FORM.inside(p.level,x+.5,z+.5,0);
        let best,d2=Infinity;
        for(const l of out){
          if(p.terrace&&terrace!==l.outdoor)continue;
          const d=Math.max(0,Math.abs(l.x-x-.5)-l.dx/2)**2+
            Math.max(0,Math.abs(l.z-z-.5)-l.dz/2)**2+l.height**2;
          if(d<d2){best=l;d2=d;}
        }
        if(best)best.range=Math.max(best.range,Math.sqrt(d2)+1.6);
      }
    }
    return out;
  };

  function addLights(plan, group){
    const list = [];
    const color = PROGRAMS[plan.program].light;
    for(const fixture of api.lightLayout(plan)){
      if(fixture.dx||fixture.dz){
        LIGHT3.bar(group,plan.x0+fixture.x,fixture.height,plan.y0+fixture.z,fixture.dx,fixture.dz,fixture.power);
        continue;
      }
      const l = new THREE.PointLight(color,fixture.power,fixture.range,2);
      l.position.set(plan.x0+fixture.x,fixture.height,plan.y0+fixture.z);
      if(fixture.downBeam)l.userData.downBeam=fixture.downBeam;
      else if(!plan.airport&&(!fixture.outdoor||['bar','cafe'].includes(fixture.owner?.gardenRole)))
        l.userData.downBeam=1.32;
      l.floorFixture=fixture;
      group.add(l);
      list.push(l);
    }
    return list;
  }

  /* =========================================================
     广告牌 / 楼层牌（canvas 程序化）
     ========================================================= */
  function makeCanvas(w, h){
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function buildSign(plan, owned){
    // 住宅只有外墙门牌。商铺楼上的住家也不展示租户和房间说明。
    if(plan.program==='apartment'||plan.kind==='house'||plan.kind==='apartment')return null;
    if (typeof document === 'undefined') return null;
    const c = makeCanvas(512, 128);
    const g = c.getContext('2d');
    const pal = PROGRAMS[plan.program];
    const accent = '#' + ('000000' + pal.accent.toString(16)).slice(-6);
    const light = '#' + ('000000' + pal.light.toString(16)).slice(-6);
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, 'rgba(12,14,20,.96)');
    grd.addColorStop(1, 'rgba(24,20,16,.96)');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(3, 3, 506, 122);
    g.fillStyle = accent; g.fillRect(18, 22, 7, 84);
    g.fillStyle = '#f2e8d8';
    g.font = 'bold 42px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    g.textBaseline = 'middle';
    let name = plan.buildingName || plan.tenant || 'CITY';
    if (g.measureText(name).width > 410){
      g.font = 'bold 30px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    }
    g.fillText(name, 40, 48);
    g.fillStyle = light;
    g.font = 'bold 24px "SF Mono",Menlo,Consolas,monospace';
    g.fillText((plan.floorLabel || '') + '  ·  ' + plan.programLabel + '  ·  ' + plan.tenant, 40, 92, 446);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
    const geo = new THREE.PlaneGeometry(2.6, 0.65);
    const mesh = new THREE.Mesh(geo, mat);
    const e = plan.elevator;
    if(e){
      const ew=Number.isFinite(e.w)?e.w:2, eh=Number.isFinite(e.h)?e.h:2;
      const width=Math.min(2.42,ew+.52);
      mesh.scale.setScalar(width/2.6);
      mesh.position.set(e.x,2.72,e.y+eh*.5+.135);
    }else{
      mesh.scale.setScalar(.72);
      mesh.position.set(plan.x0+plan.w/2,2.5,plan.y0+.225);
    }
    mesh.name = 'ci3:sign';
    mesh.renderOrder = 5;
    owned.texs.push(tex);
    owned.mats.push(mat);
    owned.geos.push(geo);
    return mesh;
  }

  /* =========================================================
     家具：优先 F3，缺失/特殊件用本文件的低模
     ========================================================= */
  // 楼层模板和旧城区使用同一套家具尺寸、材质和零件碰撞，保留车库管线等专用模型。
  const OWN_KINDS={ivStand:1,fossilStand:1,cinemaScreen:1,cinemaBank:1,displayCase:1,rug:1,pipe:1,stairs:1,elevator:1};
  const streetModels={car:'parkedcar',bench:'bench',crate:'crate'};
  const F3_TEMPLATE_CACHE = new Map();

  /* 把最常用的 F3 室内家具在模块加载/后台准备阶段预热模板，
     避免首次开门时在主线程临时构建常见家具几何而卡顿。 */
  (function prewarmF3Furniture(){
    if (typeof F3 === 'undefined' || !F3 || !F3.furnitureMesh) return;
    const specs = [
      ['bed', 2, 2], ['wardrobe', 1, 1], ['sofa', 2, 1], ['sofa', 1, 2], ['tub', 2, 1],
      ['desk', 2, 1], ['desk', 1, 2], ['chair', 1, 1], ['table', 2, 2], ['table', 2, 1],
      ['counter', 2, 1], ['counter', 1, 2], ['shelf', 2, 1], ['shelf', 1, 2],
      ['fridge', 1, 1], ['cabinet', 1, 1], ['sink', 1, 1], ['tv', 2, 1],
      ['plantbig', 1, 1], ['boxes', 1, 1]
    ];
    for (const s of specs){
      if (F3.FURN && !F3.FURN[s[0]]) continue;
      const key = s[0] + '|' + s[1] + '|' + s[2];
      if (F3_TEMPLATE_CACHE.has(key)) continue;
      try {
        const t = F3.furnitureMesh(s[0], s[1], s[2], { x: 0, y: 0 });
        t.updateMatrixWorld(true);
        F3_TEMPLATE_CACHE.set(key, { template: t });
      } catch (e){}
    }
  })();

  const NEWBAY_WORKBENCH=new Set(['weigh','sound','listen','mix','print','review','draft','dispatch','bind','map','brew','cook','meal','prep']);
  function* buildFurnitureSteps(plan, owned){
    const batch = new Batch();
    const used = new Map();
    let f3Count = 0, ownCount = 0, processed = 0;
    for (const o of plan.objs){
      if (!o || !o.kind) continue;
      if (o.broken || o.core || o.fixture || o.kind === 'elevator' || o.kind === 'stairs') continue;
      o.fragments=[];
      const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
      let done = false;
      const streetModel=streetModels[o.kind],kind=o.kind==='planter'?'plantbig':o.kind;
      if(!o.showcase && !NEWBAY_WORKBENCH.has(o.bayKey) && !OWN_KINDS[kind] && (streetModel || F3.FURN[kind])){
        try {
          /* F3 家具按 kind+尺寸缓存模板，再用 InstancedMesh 批量画。
             使用本地 used 映射收集实例，允许跨帧分段让出主线程而不互相干扰。 */
          const key = o.kind + '|' + w + '|' + h;
          let rec = F3_TEMPLATE_CACHE.get(key);
          if (!rec){
            const template=streetModel?P3.propMesh(streetModel,w,h):F3.furnitureMesh(kind,w,h);
            template.updateMatrixWorld(true);
            rec = { template: template };
            F3_TEMPLATE_CACHE.set(key, rec);
          }
          const x=o.seatX??o.centerX??o.x+w/2,z=o.seatZ??o.centerZ??o.y+h/2;
          const model=rec.template.userData.bake.collider;
          F3.placeEmitter(o,model,x,z);
          window.CONTACT3?.room(plan).object(o,model,x,z,!!o.flip);
          let list = used.get(rec);
          if (!list){ list = []; used.set(rec, list); }
          list.push({o,x,z});
          f3Count++;
          done=true;
        } catch(e){ console.warn('家具模板生成失败',o.kind,e); }
      }
      if (!done){
        batch.collider=o;
        window.CONTACT3?.resetParts(o);
        try {
          buildOwnFurniture(o, batch); ownCount++;
          window.CONTACT3?.room(plan).object(o);
        } catch(e){ console.warn('家具生成失败',o.kind,e); }
        finally { batch.collider=null; }
      }
      if (++processed % 8 === 0) yield;
    }
    const group = new THREE.Group();
    group.name = 'ci3:furniture-group';
    if (ownCount){
      const own = finishBatch(batch, 'ci3:own-furniture', owned);
      group.add(own);
      yield;
    }
    let instMeshCount = 0, instStepT = nowMs();
    for (const [rec, items] of used){
      if (!items.length) continue;
      rec.template.updateMatrixWorld(true);
      rec.template.traverse(obj => {
        if (!obj.isMesh || !obj.geometry) return;
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (!mat) return;
        const im = new THREE.InstancedMesh(obj.geometry, mat, items.length);
        for (let i = 0; i < items.length; i++){
          const it = items[i];
          if(it.o.flip)_m4.makeRotationY(PI).setPosition(it.x,0,it.z);
          else _m4.makeTranslation(it.x,0,it.z);
          _m4.multiply(obj.matrixWorld);
          im.setMatrixAt(i, _m4);
          CITYPARTS.bind(it.o,im.instanceMatrix,i*16,i*16+16);
        }
        im.instanceMatrix.needsUpdate = true;
        im.castShadow=obj.castShadow;
        im.receiveShadow=obj.receiveShadow;
        im.frustumCulled = false;
        group.add(im);
        instMeshCount++;
      });
      if (nowMs() - instStepT >= 2.5){ yield; instStepT = nowMs(); }
    }
    group.userData.f3 = f3Count;
    group.userData.own = ownCount;
    group.userData.instanced = instMeshCount;
    return group;
  }

  // 临中庭一侧的玻璃展柜。面向店口建模，以便在不同朝向的店铺里拿到同一件货。
  function buildShowcase(o,b){
    const {ix,iy,name,side}=o.showcase, x=o.x+.5,z=o.y+.5;
    const gold=0xc99d5c,teak=0x693e2c,linen=0xfae6bf,ink=0x273439;
    const box=(u,v,y,w,d,h,c,m)=>b.box(c,ix?d:w,h,ix?w:d,x+u*iy+v*ix,y,z-u*ix+v*iy,m);
    const orb=(u,v,y,w,d,h,c)=>b.add(ensureGeo().ico,c,'gloss',x+u*iy+v*ix,y,z-u*ix+v*iy,
      0,0,0,ix?d:w,h,ix?w:d);
    box(0,-.02,.171,.966,.82,.334,teak);
    box(0,-.02,.345,.976,.835,.04,gold,'metal');
    box(0,-.382,1.018,.95,.074,1.345,ink);
    box(0,-.34,1.04,.848,.019,1.21,side>0?0x85543b:0x3e615e,'emit');
    box(0,-.025,1.698,.97,.86,.082,teak);
    box(0,.19,1.644,.84,.19,.02,0xffebbc,'emit');
    for(const i of [-1,1])box(i*.47,.367,1.02,.032,.042,1.34,gold,'metal');
    if(/服饰|运动装备|户外/.test(name)){
      const suit=side>0?0xc95536:0x568581;
      box(0,0,.398,.43,.41,.055,linen);
      box(0,0,.66,.044,.044,.5,gold,'metal');
      // 衣服沿颈、肩、腰和下摆收放。物品留在玻璃展柜碰撞范围内。
      const geo=ensureGeo(),rot=Math.atan2(ix,iy);
      geo.tunic??=FORM3.loft('y',[[.705,.189,.118],[.739,.19,.12],[.92,.137,.09],
        [1.118,.188,.125],[1.202,.196,.104],[1.255,.092,.078],[1.278,.078,.069]],12,.76);
      geo.sleeve??=FORM3.loft('y',[[.953,.069,.075,.265],[.987,.074,.082,.261],
        [1.156,.074,.09,.212],[1.21,.063,.066,.163]],9);
      const garment=(shape,turn,tint)=>b.add(shape,tint,'rough',x,0,z,0,turn,0,1,1,1,true);
      garment(geo.tunic,rot,suit);
      for(const i of [-1,1])garment(geo.sleeve,rot+(i<0?PI:0),suit);
      box(0,.121,1.125,.01,.011,.164,linen);
      orb(0,0,1.297,.066,.066,.103,linen);
      orb(0,0,1.439,.095,.1,.139,linen);
    }else if(/书局|数码|香氛|灯饰|家居/.test(name)){
      const chips=[0xd2b260,0x668aa5,0x80aa95,0xc85e44,0xf3deba];
      for(let row=0;row<3;row++){
        const y=.4+row*.4,books=name.includes('书局'),n=books?8:3;
        box(0,0,y,.88,.6,.032,linen);
        for(let i=0;i<n;i++){
          const h=.18+(i+row*3)%4*.042, u=((i+.5)/n-.5)*.86;
          box(u,.087,y+.018+h/2,.72/n,.157,h,chips[(i+row*2)%5]);
          box(u,.173,y+h-.042,.57/n,.011,.021,linen,'emit');
        }
      }
    }else if(/花房/.test(name)){
      for(let i=-1;i<=1;i++){
        const u=i*.24,y=i===0?1.42:1.12;
        box(u,0,.588,.192,.221,.437,linen,'gloss');
        box(u,0,(y+.8)*.5,.017,.019,y-.8,0x50834f);
        for(let k=0;k<5;k++){
          const phi=PI*.4*k;
          orb(u+.076*Math.cos(phi),.078*Math.sin(phi),y+.047*(k%2),.08,.077,.097,
            [0xf5ce75,0xf88a74,0xb87da4][i+1]);
        }
        orb(u,.02,y-.18,.113,.09,.055,0x50834f);
      }
    }else if(/咖啡|烘焙|餐厅|爆米花/.test(name)){
      for(let i=0;i<3;i++){
        const y=.427+.373*i;
        box(0,0,y,.844,.54,.044,linen);
        for(let k=-1;k<=1;k++)orb(k*.252,.03,y+.103,.117,.145,.09,
          [0xfbb954,0xbd6739,0xeaa16c][i]);
      }
    }else{
      for(let i=-1;i<=1;i++){
        const y=i===0?.99:.75,u=i*.266;
        box(u,0,(y+.37)/2,.222,.278,y-.37,0xdac6a3);
        box(u,0,y,.236,.291,.052,gold,'metal');
        orb(u,0,y+.149,.114,.095,.139,i?0x579688:0xd57664);
        box(u,.187,y-.065,.161,.024,.069,linen,'emit');
      }
    }
    box(0,.379,1.01,.903,.019,1.263,0xb4d2d0,'glass');
  }

  function buildOwnFurniture(o, batch){
    if(o.showcase)return buildShowcase(o,batch);
    const G = ensureGeo();
    const w = Math.max(1, o.w || 1), h = Math.max(1, o.h || 1);
    const wx = o.x + w / 2, wz = o.y + h / 2;
    const W = Math.max(0.7, w - 0.14), D = Math.max(0.6, h - 0.14);
    const kind = o.kind;
    const bx = (color, bw, bh, bd, ox, oy, oz, fin, ry) =>
      batch.add(G.box, color, fin || 'rough', wx + ox, oy + bh / 2, wz + oz,
        0, ry || 0, 0, bw, bh, bd);
    const cy = (color, rad, bh, ox, oy, oz, fin, seg) =>
      batch.add(seg === 6 ? G.cyl6 : G.cyl, color, fin || 'rough',
        wx + ox, oy + bh / 2, wz + oz, 0, 0, 0, rad, bh, rad);
    const pl = (color, pw, ph, ox, oy, oz, rx, ry, fin) =>
      batch.add(G.plane, color, fin || 'rough', wx + ox, oy, wz + oz,
        rx || 0, ry || 0, 0, pw, ph, 1);

    if(NEWBAY_WORKBENCH.has(o.bayKey))return NEWBAY.workbench(o,bx,cy);
    if(kind==='ivStand'){
      cy(0x516568,.28,.07,0,0,0);cy(0x9cb8bd,.028,1.85,0,.04,0);
      bx(0x80999f,.49,.04,.04,0,1.86,0);bx(0xbbe1e6,.23,.38,.13,.16,1.48,0);
      bx(0xf5fbec,.17,.14,.02,.16,1.59,.07);cy(0x58a6b7,.012,.83,.16,.65,0);
    }else if(kind==='fossilStand'){
      bx(0x425753,W,.64,D,0,0,0);bx(0xc39e6a,W,.09,D,0,.64,0);
      for(const x of [-.5,.5])cy(0x594538,.024,.43,x,.73,0);
      for(let i=-4;i<=4;i++){
        const y=1.22-i*i*.011;
        bx(0xedd8ad,.17,.12,.12,i*.16,y,0);
        if(Math.abs(i)<4)for(const sign of [-1,1])bx(0xe6cf9c,.064,.27,.08,i*.16,y-.18,sign*.15);
      }
      bx(0xf9e9c3,.33,.24,.36,.72,1.01,0);
    }else if(kind==='cinemaScreen'){
      bx(0x252735,W,2.5,.24,0,0,0);
      bx(0xfff6dc,W-.5,1.9,.045,0,.37,-.145);
      for(const sign of [-1,1])bx(0x802936,.21,2.52,.42,sign*(W/2-.11),0,0);
    }else if(kind==='cinemaBank'){
      const rise=.1+.12*(o.tier||0);
      bx(0x383346,W,rise,D,0,0,0);
      for(let i=0;i<w;i++){
        const x=i-(w-1)/2;
        bx(0x582b39,.76,.28,.65,x,rise,0);
        bx(0xc53f42,.76,.16,.62,x,rise+.28,.07);
        bx(0x982d3e,.77,.79,.18,x,rise+.21,-.3);
        for(const sign of [-1,1])bx(0x372d3a,.08,.48,.59,x+sign*.4,rise+.12,0);
      }
    }else if(kind==='displayCase'){
      bx(0x355056,W,.72,D,0,0,0);bx(0xf6dfae,W,.09,D,0,.72,0);
      for(const sign of [-1,1]){
        cy(0xbd753e,.2,.21,sign*.43,.81,0);
        cy(0x348481,.13,.19,sign*.43,1.02,0);
      }
    }else if (kind === 'rug'){
      const col = o.color || (o.seed % 3 === 0 ? 0x6a4a44 : o.seed % 3 === 1 ? 0x46586a : 0x6a5a3a);
      bx(col,W,.023,D,0,0,0);
      for(const sign of [-1,1]){
        bx(shade(col,.65),W-.043,.003,.037,0,.023,sign*(D/2-.052));
        bx(shade(col,.65),.037,.003,D-.14,sign*(W/2-.052),.023,0);
      }
    } else if (kind === 'parkingline'){
      const col = 0xd8c85a;
      if (w >= h){
        /* 沿长边画两条细线，而不是两块大方块 */
        pl(col, W * 0.94, 0.08, 0, 0.04, -D * 0.32, -PI / 2, 0, 'rough');
        pl(col, W * 0.94, 0.08, 0, 0.04, D * 0.32, -PI / 2, 0, 'rough');
        bx(col, 0.08, 0.012, D * 0.72, -W * 0.42, 0.041, 0);
      } else {
        pl(col, 0.08, D * 0.94, -W * 0.32, 0.04, 0, -PI / 2, 0, 'rough');
        pl(col, 0.08, D * 0.94, W * 0.32, 0.04, 0, -PI / 2, 0, 'rough');
        bx(col, W * 0.72, 0.012, 0.08, 0, 0.041, -D * 0.42);
      }
    } else if (kind === 'planter'){
      const pot = o.seed % 2 ? 0x8a5a3a : 0x6a6a68;
      cy(pot, W * 0.30, 0.48, 0, 0, 0, 'rough', 10);
      cy(shade(pot, 1.18), W * 0.32, 0.08, 0, 0.47, 0, 'rough', 10);
      cy(0x3a2a1a, W * 0.25, 0.04, 0, 0.50, 0, 'rough', 10);
      batch.add(G.ico, C.green, 'rough', wx, 0.75, wz, 0, 0, 0, W * 0.40, 0.50, W * 0.40);
      batch.add(G.ico, C.greenL, 'rough', wx + W * 0.18, 0.88, wz - W * 0.08,
        0.3, 0.5, 0.2, W * 0.25, 0.40, W * 0.25);
    } else if (kind === 'bench'){
      const col = C.wood;
      bx(col, W, 0.10, D * 0.7, 0, 0.40, 0);
      bx(shade(col, 0.8), W, 0.48, 0.08, 0, 0.48, -D * 0.30);
      bx(C.metalD, 0.08, 0.40, 0.08, -W * 0.38, 0, -D * 0.22, 'metal');
      bx(C.metalD, 0.08, 0.40, 0.08, W * 0.38, 0, -D * 0.22, 'metal');
      bx(C.metalD, 0.08, 0.40, 0.08, -W * 0.38, 0, D * 0.22, 'metal');
      bx(C.metalD, 0.08, 0.40, 0.08, W * 0.38, 0, D * 0.22, 'metal');
    } else if (kind === 'locker'){
      const n = w >= 2 ? 2 : 1;
      const lw = W / n;
      for (let i = 0; i < n; i++){
        const ox = -W / 2 + lw * (i + 0.5);
        bx(0x6a7480, lw * 0.96, 1.92, D * 0.85, ox, 0, 0, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.98, D * 0.44, 'metal');
        bx(0x4a525c, lw * 0.82, 0.82, 0.03, ox, 0.10, D * 0.44, 'metal');
        bx(C.metalL, 0.04, 0.24, 0.04, ox + lw * 0.28, 0.62, D * 0.46, 'metal');
        for (let k = 0; k < 3; k++) bx(0x2e343a, lw * 0.56, 0.025, 0.01, ox, 1.55 + k * 0.065, D * 0.45);
      }
    } else if (kind === 'pallet'){
      for (let i = 0; i < 3; i++) bx(C.woodL, W, 0.06, D * 0.24, 0, 0.02 + i * 0.10, 0);
      for (let i = 0; i < 3; i++) bx(C.woodD, 0.10, 0.09, D, -W * 0.40 + i * W * 0.40, 0, 0);
    } else if (kind === 'tank'){
      cy(0x8a9298, W * 0.42, 1.35, 0, 0.18, 0, 'metal', 12);
      batch.add(G.ico, 0x9aa2a8, 'metal', wx, 1.53, wz, 0, 0, 0, W * 0.40, 0.20, W * 0.40);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.10, 0.22, 0.10, sx * W * 0.28, 0, sz * D * 0.28, 'metal');
      cy(C.metalD, 0.06, 1.2, W * 0.44, 0.25, 0, 'metal', 6);
      bx(C.rust, W * 0.82, 0.06, 0.06, 0, 0.55, D * 0.42, 'metal');
    } else if (kind === 'server'){
      bx(0x2a3038, W * 0.82, 1.92, D * 0.82, 0, 0, 0, 'metal');
      bx(0x141820, W * 0.70, 1.72, 0.03, 0, 0.08, D * 0.42, 'metal');
      for (let i = 0; i < 8; i++){
        bx(0x1e242c, W * 0.66, 0.10, 0.04, 0, 0.16 + i * 0.19, D * 0.44, 'metal');
        bx(i % 3 === 0 ? 0x59e0c0 : i % 3 === 1 ? 0x5fa8ff : 0xffb45e,
          W * 0.05, 0.03, 0.02, -W * 0.24, 0.20 + i * 0.19, D * 0.47, 'emit');
      }
      bx(0x3a4450, W * 0.86, 0.06, D * 0.86, 0, 1.94, 0, 'metal');
    } else if (kind === 'rack'){
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.07, 1.90, 0.07, sx * W * 0.40, 0, sz * D * 0.36, 'metal');
      for (let i = 0; i < 3; i++){
        bx(0x343c46, W * 0.82, 0.05, D * 0.72, 0, 0.32 + i * 0.50, 0, 'metal');
        bx(0x1c222a, W * 0.74, 0.28, D * 0.62, 0, 0.37 + i * 0.50, 0, 'metal');
        for (let k = 0; k < 4; k++)
          bx(k % 2 ? 0x59e0c0 : 0xffb45e, 0.03, 0.025, 0.02,
            -W * 0.28 + k * W * 0.18, 0.42 + i * 0.50, D * 0.33, 'emit');
      }
    } else if (kind === 'treadmill'){
      bx(0x2a2e34, W * 0.86, 0.18, D * 0.90, 0, 0, 0, 'metal');
      bx(0x101316, W * 0.62, 0.06, D * 0.72, 0, 0.18, 0, 'metal');
      for (const sx of [-1, 1]) bx(C.metal, 0.06, 0.06, D * 0.86, sx * W * 0.38, 0.18, 0, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, -W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(C.metalD, 0.06, 1.05, 0.06, W * 0.34, 0.18, -D * 0.36, 'metal');
      bx(0x1a1e22, W * 0.64, 0.30, 0.10, 0, 1.06, -D * 0.38, 'metal');
      bx(0x59e0c0, W * 0.50, 0.20, 0.02, 0, 1.11, -D * 0.43, 'emit');
    } else if (kind === 'weights'){
      bx(C.metalD, W * 0.90, 0.10, D * 0.30, 0, 0.02, -D * 0.30, 'metal');
      for (const sx of [-1, 1]) bx(C.metalD, 0.08, 1.0, 0.08, sx * W * 0.40, 0, -D * 0.30, 'metal');
      for (let i = 0; i < 3; i++){
        batch.add(G.cyl, 0x22262a, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, PI / 2, 0.26, 0.12, 0.26);
        batch.add(G.cyl, 0x3a3e44, 'metal', wx - W * 0.28 + i * W * 0.28, 0.45, wz + D * 0.12,
          0, 0, PI / 2, 0.10, 0.16, 0.10);
      }
    } else if (kind === 'barstool'){
      cy(0x7a4a3a, W * 0.30, 0.08, 0, 0.68, 0, 'rough', 10);
      cy(C.metalD, 0.035, 0.68, 0, 0, 0, 'metal', 6);
      cy(C.metalD, W * 0.26, 0.05, 0, 0.01, 0, 'metal', 10);
      batch.add(G.cyl, C.metalD, 'metal', wx, 0.30, wz, 0, 0, 0, W * 0.24, 0.03, W * 0.24);
    } else if (kind === 'hoststand'){
      bx(C.woodD, W * 0.62, 1.02, D * 0.62, 0, 0, 0);
      bx(C.woodL, W * 0.72, 0.07, D * 0.72, 0, 1.02, 0);
      bx(0xd8d0c0, W * 0.36, 0.26, 0.03, 0, 0.78, D * 0.34);
      bx(C.gold, W * 0.20, 0.05, 0.03, 0, 1.10, D * 0.20, 'metal');
    } else if(kind==='workstation'){
      const f=o.front;
      bx(0xd5b18a,W,.045,.72,0,.72,0);
      for(const s of [-1,1]){
        bx(0x414f59,.052,.72,.61,s*(W/2-.07),0,0,'metal');
        bx(0x556d7c,.035,.24,.7,s*(W/2-.025),.765,0);
      }
      bx(0x465d6d,W,.34,.04,0,.765,-f*.34);
      // 显示器底座、窗口、键盘和鼠标。
      bx(0x303944,.25,.018,.17,0,.765,-f*.14);
      bx(0x303944,.05,.25,.05,0,.78,-f*.17);
      bx(0x172432,.59,.35,.04,0,.94,-f*.15);
      bx(0x294966,.55,.31,.008,0,.96,-f*.126);
      for(let i=0;i<5;i++)bx(i===0?0x79d8d2:0xa3c5dc,.31-i*.032,.012,.006,
        -.065,1.204-i*.044,-f*.12,'emit');
      bx(0x323a40,.39,.024,.14,0,.765,f*.17);
      bx(0x465868,.066,.033,.095,.29,.765,f*.17);
      if(w>1){
        bx(0x586775,.39,.65,.55,.58,.04,0,'metal');
        for(let i=0;i<3;i++)bx(0xbac6c8,.14,.025,.03,.58,.19+i*.2,f*.28,'metal');
        cy(0xe8ded1,.047,.105,-.55,.765,.08);
      }
    } else if(kind==='files'){
      bx(0x546474,W,.075,.46,0,0,0,'metal');
      bx(0x435869,W,1.79,.04,0,.075,-o.front*.2);
      for(const side of [-1,1])bx(0x718493,.035,1.79,.46,side*(W/2-.02),.075,0,'metal');
      for(let i=0;i<5;i++){
        const y=.075+i*.44;
        bx(0x98a7ad,W,.03,.46,0,y,0,'metal');
        if(i===4)break;
        for(let j=0;j<8;j++){
          const x=-.33+j*.09;
          bx([0x295575,0xa96545,0x396d72][(i+j+o.seed)%3],.082,.348,.31,x,y+.03,0);
          bx(0xe6deb8,.056,.093,.01,x,y+.226,o.front*.157);
        }
      }
    } else if (kind === 'meeting'){
      bx(C.woodL, W * 0.92, 0.08, D * 0.70, 0, 0.72, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.08, 0.72, 0.08, sx * W * 0.38, 0, sz * D * 0.26, 'metal');
      bx(0xd8d0c0, 0.26, 0.02, 0.20, -W * 0.18, 0.80, 0);
      bx(0xd8d0c0, 0.24, 0.02, 0.18, W * 0.15, 0.80, 0.04);
      cy(0xd8d0c0, 0.05, 0.08, 0, 0.80, -D * 0.20, 'rough', 8);
    } else if (kind === 'reception'){
      bx(C.woodD, W * 0.90, 0.98, D * 0.55, 0, 0, D * 0.12);
      bx(C.woodL, W * 0.96, 0.07, D * 0.62, 0, 0.98, D * 0.12);
      bx(0xb08a4a, W * 0.90, 0.05, 0.04, 0, 0.72, D * 0.42, 'metal');
      bx(0x1a1c20, W * 0.24, 0.30, 0.05, -W * 0.18, 1.05, D * 0.05);
      bx(0x59e0c0, W * 0.19, 0.23, 0.01, -W * 0.18, 1.08, D * 0.03, 'emit');
      bx(0xd8d0c0, W * 0.16, 0.02, 0.12, W * 0.20, 1.00, D * 0.10);
    } else if (kind === 'luggage'){
      bx(0x8a3a32, W * 0.58, 0.32, D * 0.42, 0, 0.06, 0, 'gloss');
      bx(0x6a2a24, W * 0.54, 0.04, D * 0.38, 0, 0.38, 0, 'gloss');
      bx(C.metalL, 0.05, 0.28, 0.04, -W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, 0.05, 0.28, 0.04, W * 0.16, 0.30, -D * 0.18, 'metal');
      bx(C.metalL, W * 0.36, 0.04, 0.04, 0, 0.57, -D * 0.18, 'metal');
      for (const sx of [-1, 1]) bx(0x1a1c20, 0.07, 0.07, 0.07, sx * W * 0.20, 0, D * 0.14, 'metal');
    } else if (kind === 'minibar'){
      bx(C.woodD, W * 0.70, 0.92, D * 0.52, 0, 0, 0);
      bx(0x24303a, W * 0.58, 0.68, 0.03, 0, 0.10, D * 0.28, 'glass');
      for (let i = 0; i < 3; i++)
        cy(i === 0 ? 0x8a4a2a : i === 1 ? 0x4a6a3a : 0x5a7a9a, 0.035, 0.22,
          -W * 0.16 + i * W * 0.16, 0.18, D * 0.18, 'glass', 8);
      bx(0xb08a4a, 0.03, 0.12, 0.03, W * 0.24, 0.42, D * 0.30, 'metal');
    } else if (kind === 'car'){
      const body = 0x8a3a3a;
      bx(body, W * 0.88, 0.34, D * 0.82, 0, 0.18, 0, 'gloss');
      bx(body, W * 0.62, 0.30, D * 0.42, 0, 0.52, -D * 0.04, 'gloss');
      bx(0x1a2630, W * 0.56, 0.22, D * 0.40, 0, 0.56, -D * 0.04, 'glass');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]){
        batch.add(G.cyl, 0x141618, 'metal', wx + sx * W * 0.40, 0.17, wz + sz * D * 0.26,
          0, 0, PI / 2, 0.16, 0.10, 0.16);
      }
      bx(0xffe0a0, W * 0.12, 0.10, 0.04, -W * 0.30, 0.30, D * 0.42, 'emit');
      bx(0xffe0a0, W * 0.12, 0.10, 0.04, W * 0.30, 0.30, D * 0.42, 'emit');
      bx(0x9a2a2a, W * 0.12, 0.08, 0.04, -W * 0.30, 0.30, -D * 0.42, 'emit');
      bx(0x9a2a2a, W * 0.12, 0.08, 0.04, W * 0.30, 0.30, -D * 0.42, 'emit');
    } else if (kind === 'pipe'){
      const alongX = w >= h;
      const len = (alongX ? W : D) * 0.94;
      batch.add(G.cyl, 0x8a7a5a, 'metal',
        wx,.34,wz,alongX?0:PI/2,0,alongX?PI/2:0,.13,len,.13);
      for (const t of [-0.36, 0.36]){
        batch.add(G.cyl, 0x6a5a44, 'metal',
          wx + (alongX ? len * t : 0), 0.34, wz + (alongX ? 0 : len * t),
          alongX?0:PI/2,0,alongX?PI/2:0,.18,.10,.18);
        bx(C.metalD,alongX?.081:.23,.182,alongX?.23:.081,alongX?len*t:0,0,alongX?0:len*t,'metal');
      }
      bx(C.metalD, alongX ? len : 0.10, 0.10, alongX ? 0.10 : len, 0, 0, 0, 'metal');
    } else if (kind === 'crate'){
      bx(C.wood, W * 0.80, 0.78, D * 0.80, 0, 0, 0);
      bx(C.woodD, W * 0.84, 0.07, D * 0.84, 0, 0.72, 0);
      bx(C.woodD, W * 0.84, 0.07, D * 0.84, 0, 0.02, 0);
      bx(C.woodL, W * 0.84, 0.06, 0.06, 0, 0.36, D * 0.41);
      bx(C.woodL, 0.06, 0.06, D * 0.84, W * 0.41, 0.36, 0);
    } else if (kind === 'boxes'){
      bx(C.cardboard, W * 0.56, 0.36, D * 0.52, -W * 0.16, 0, D * 0.10);
      bx(shade(C.cardboard, 1.12), W * 0.48, 0.30, D * 0.44, W * 0.16, 0, -D * 0.12);
      bx(shade(C.cardboard, 0.86), W * 0.40, 0.24, D * 0.36, -W * 0.06, 0.36, 0.02);
      bx(0xa89060, W * 0.10, 0.02, D * 0.52, -W * 0.16, 0.37, D * 0.10);
      bx(0xa89060, W * 0.48, 0.02, 0.10, W * 0.16, 0.31, -D * 0.12);
    } else if (kind === 'shelf'){
      const shelves = 3;
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.06, 1.82, 0.06, sx * W * 0.44, 0, sz * D * 0.38, 'metal');
      for (let i = 0; i < shelves; i++){
        bx(C.woodL, W * 0.90, 0.05, D * 0.80, 0, 0.12 + i * 0.56, 0);
        for (let k = 0; k < 4; k++){
          if ((i + k) % 3 === 0) continue;
          bx([0x8a4a3a, 0x4a6a7a, 0x7a6a3a, 0x5a7a5a][(i + k) % 4],
            W * 0.16, 0.24, D * 0.42, -W * 0.32 + k * W * 0.21, 0.17 + i * 0.56, 0);
        }
      }
    } else if (kind === 'counter'){
      bx(C.woodD, W * 0.90, 0.88, D * 0.68, 0, 0, 0);
      bx(0xcfc8b8, W * 0.96, 0.07, D * 0.76, 0, 0.88, 0, 'gloss');
      bx(shade(C.woodD, 0.8), W * 0.82, 0.04, 0.02, 0, 0.55, D * 0.35);
      bx(C.metalL, W * 0.10, 0.035, 0.03, 0, 0.62, D * 0.36, 'metal');
      if (h >= 2) bx(C.woodD, W * 0.40, 0.88, D * 0.60, -W * 0.22, 0, -D * 0.36);
    } else if (kind === 'fridge'){
      bx(0xb8bcc0, W * 0.76, 1.88, D * 0.66, 0, 0, 0, 'gloss');
      bx(0x8a8e92, W * 0.70, 0.88, 0.03, 0, 0.94, D * 0.34, 'gloss');
      bx(0x8a8e92, W * 0.70, 0.82, 0.03, 0, 0.06, D * 0.34, 'gloss');
      bx(C.metalL, 0.03, 0.28, 0.04, W * 0.28, 1.12, D * 0.36, 'metal');
      bx(C.metalL, 0.03, 0.24, 0.04, W * 0.28, 0.36, D * 0.36, 'metal');
      bx(0x2a2e32, W * 0.50, 0.03, 0.02, 0, 0.84, D * 0.35);
    } else if (kind === 'freezer'){
      bx(0xc8ccd0, W * 0.82, 0.78, D * 0.72, 0, 0, 0, 'gloss');
      bx(0xa8acb0, W * 0.84, 0.07, D * 0.74, 0, 0.78, 0, 'gloss');
      bx(C.metalL, W * 0.34, 0.04, 0.05, 0, 0.86, D * 0.30, 'metal');
      bx(0x59e0c0, W * 0.10, 0.04, 0.02, -W * 0.28, 0.58, D * 0.37, 'emit');
    } else if (kind === 'tub'){
      bx(C.ceramic, W * 0.86, 0.54, D * 0.78, 0, 0, 0, 'gloss');
      bx(0x8a9898, W * 0.70, 0.38, D * 0.60, 0, 0.16, 0, 'gloss');
      bx(0x4a5a5a, W * 0.62, 0.30, D * 0.52, 0, 0.18, 0, 'gloss');
      cy(C.metalL, 0.03, 0.22, -W * 0.30, 0.54, -D * 0.24, 'metal', 6);
    } else if (kind === 'sink'){
      bx(C.woodD, W * 0.66, 0.76, D * 0.52, 0, 0, 0);
      bx(C.ceramic, W * 0.70, 0.10, D * 0.56, 0, 0.76, 0, 'gloss');
      bx(0x7a8a8a, W * 0.44, 0.07, D * 0.34, 0, 0.82, 0, 'gloss');
      cy(C.metalL, 0.025, 0.20, 0, 0.82, -D * 0.20, 'metal', 6);
      bx(C.glass, W * 0.58, 0.52, 0.03, 0, 1.15, -D * 0.26, 'glass');
    } else if (kind === 'tv'){
      bx(C.black, W * 0.60, 0.06, D * 0.40, 0, 0, 0);
      bx(C.metalD, 0.08, 0.28, 0.08, 0, 0.06, 0, 'metal');
      bx(0x14171c, W * 0.86, 0.46, 0.06, 0, 0.38, 0);
      bx(0x22303a, W * 0.78, 0.38, 0.02, 0, 0.42, D * 0.04);
      bx(0x59a8d8, W * 0.30, 0.04, 0.01, -W * 0.20, 0.58, D * 0.06, 'emit');
    } else if (kind === 'desk'){
      bx(C.woodL, W * 0.86, 0.06, D * 0.52, 0, 0.72, 0);
      bx(C.woodD, 0.06, 0.72, 0.06, -W * 0.36, 0, -D * 0.20, 'metal');
      bx(C.woodD, 0.06, 0.72, 0.06, W * 0.36, 0, -D * 0.20, 'metal');
      bx(C.woodD, 0.06, 0.72, 0.06, -W * 0.36, 0, D * 0.20, 'metal');
      bx(C.woodD, 0.06, 0.72, 0.06, W * 0.36, 0, D * 0.20, 'metal');
      bx(C.woodD, W * 0.30, 0.38, D * 0.36, W * 0.24, 0.10, 0);
      bx(0x1a1c20, W * 0.30, 0.22, 0.03, -W * 0.10, 0.86, -D * 0.04);
      bx(0x59a8d8, W * 0.25, 0.16, 0.01, -W * 0.10, 0.89, -D * 0.02, 'emit');
      bx(0xd8d0c0, 0.24, 0.02, 0.18, W * 0.05, 0.79, D * 0.10);
    } else if (kind === 'chair'){
      bx(C.wood, W * 0.42, 0.06, D * 0.42, 0, 0.40, 0);
      bx(C.woodD, W * 0.42, 0.42, 0.05, 0, 0.46, -D * 0.18);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.metalD, 0.045, 0.40, 0.045, sx * W * 0.18, 0, sz * D * 0.18, 'metal');
    } else if (kind === 'table'){
      bx(C.woodL, W * 0.82, 0.07, D * 0.74, 0, 0.70, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.woodD, 0.07, 0.70, 0.07, sx * W * 0.33, 0, sz * D * 0.28, 'metal');
      bx(0xd8d0c0, 0.20, 0.02, 0.16, 0, 0.77, 0);
      cy(0xd8d0c0, 0.045, 0.09, 0.16, 0.77, 0.10, 'gloss', 8);
    } else if (kind === 'sofa'){
      bx(C.clothD, W * 0.86, 0.24, D * 0.72, 0, 0.10, 0);
      bx(C.cloth, W * 0.84, 0.32, D * 0.28, 0, 0.34, -D * 0.20);
      bx(C.cloth, W * 0.16, 0.42, D * 0.70, -W * 0.36, 0.22, 0);
      bx(C.cloth, W * 0.16, 0.42, D * 0.70, W * 0.36, 0.22, 0);
      for (let i = 0; i < 2; i++)
        bx(i ? C.clothR : C.cream, W * 0.32, 0.10, D * 0.42, -W * 0.18 + i * W * 0.34, 0.40, 0.02);
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        bx(C.woodD, 0.06, 0.10, 0.06, sx * W * 0.38, 0, sz * D * 0.28);
    } else if (kind === 'bed'){
      bx(C.woodD, W * 0.88, 0.26, D * 0.88, 0, 0, 0);
      bx(C.cream, W * 0.82, 0.24, D * 0.82, 0, 0.26, 0.02);
      bx(C.clothR, W * 0.62, 0.08, D * 0.78, W * 0.10, 0.48, 0.02);
      bx(C.white, W * 0.30, 0.14, D * 0.32, -W * 0.26, 0.50, D * 0.18);
      bx(C.cream, W * 0.30, 0.13, D * 0.30, -W * 0.26, 0.50, -D * 0.20);
      bx(C.wood, W * 0.92, 0.70, 0.12, 0, 0.20, -D * 0.46);
      bx(C.woodL, W * 0.92, 0.06, 0.16, 0, 0.92, -D * 0.46);
    } else if (kind === 'wardrobe'){
      bx(C.woodD, W * 0.78, 2.02, D * 0.58, 0, 0, 0);
      bx(C.wood, W * 0.36, 1.86, 0.04, -W * 0.19, 0.08, D * 0.30);
      bx(C.wood, W * 0.36, 1.86, 0.04, W * 0.19, 0.08, D * 0.30);
      bx(C.metalL, 0.03, 0.22, 0.03, -W * 0.03, 0.92, D * 0.33, 'metal');
      bx(C.metalL, 0.03, 0.22, 0.03, W * 0.03, 0.92, D * 0.33, 'metal');
      bx(C.woodL, W * 0.82, 0.06, D * 0.62, 0, 2.02, 0);
    } else if (kind === 'whiteboard'){
      bx(C.metalL, W * 0.90, 0.78, 0.05, 0, 0.82, 0, 'gloss');
      bx(0xe8e8e0, W * 0.84, 0.70, 0.02, 0, 0.86, 0.035, 'gloss');
      bx(C.metalD, W * 0.90, 0.04, 0.10, 0, 0.80, 0.03, 'metal');
      bx(0x9a342e, 0.10, 0.03, 0.03, -W * 0.18, 0.815, 0.08);
      bx(0x3f5a7a, 0.10, 0.03, 0.03, -W * 0.04, 0.815, 0.08);
    } else if (kind === 'telescope'){
      for (let i = 0; i < 3; i++){
        const a = i * PI * 2 / 3;
        batch.add(G.cyl, C.metalD, 'metal', wx + Math.cos(a) * W * 0.22, 0.35,
          wz + Math.sin(a) * W * 0.22, Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25,
          0.035, 0.75, 0.035);
      }
      batch.add(G.cyl, 0x6a7a8a, 'gloss', wx, 0.92, wz, PI / 2.6, 0, 0.2, 0.28, 1.15, 0.28);
      bx(C.metalD, 0.08, 0.30, 0.08, 0, 0.66, 0, 'metal');
    } else {
      /* 未知 kind 的兜底：矮柜 + 台面，不能抛错。 */
      bx(C.woodD, W * 0.78, 0.72, D * 0.70, 0, 0, 0);
      bx(C.woodL, W * 0.84, 0.06, D * 0.76, 0, 0.72, 0);
      bx(shade(C.woodL, 0.8), W * 0.34, 0.05, 0.02, 0, 0.48, D * 0.36);
    }
  }

  /* =========================================================
     无缝电梯：轿厢 / 双开门 / 楼层数码牌
     ---------------------------------------------------------
     rig.group 放在 plan.elevator 的世界格中心，y 基准 0；
     主控在门关后调用 setCarY(level*3.2) + setLevel(n)，再开门。
     不弹加载层、不黑幕。
     ========================================================= */
  const SEG7 = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
    '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd',
    '-': 'g', ' ': ''
  };

  function drawSevenSeg(g, str, x0, y0, dw, dh, color){
    const t = Math.max(2, Math.round(dw * 0.16));
    const gap = Math.max(2, Math.round(dw * 0.10));
    const chars = String(str);
    for (let ci = 0; ci < chars.length; ci++){
      const ox = x0 + ci * (dw + gap);
      const seg = {
        a: [ox + t, y0, dw - 2 * t, t],
        b: [ox + dw - t, y0 + t, t, dh / 2 - t - gap / 2],
        c: [ox + dw - t, y0 + dh / 2 + gap / 2, t, dh / 2 - t - gap / 2],
        d: [ox + t, y0 + dh - t, dw - 2 * t, t],
        e: [ox, y0 + dh / 2 + gap / 2, t, dh / 2 - t - gap / 2],
        f: [ox, y0 + t, t, dh / 2 - t - gap / 2],
        g: [ox + t, y0 + dh / 2 - t / 2, dw - 2 * t, t]
      };
      const ch = chars[ci];
      if (ch === '1'){
        /* 1 画成一根通高竖条，小尺寸下不会被误读成两个点 */
        g.fillStyle = color;
        g.fillRect(ox + dw - t, y0 + t, t, dh - 2 * t);
        continue;
      }
      const on = SEG7[ch] || '';
      for (const k in seg){
        if (on.indexOf(k) < 0) continue;
        g.fillStyle = color;
        const s = seg[k];
        g.fillRect(s[0], s[1], s[2], s[3]);
      }
    }
  }

  api.buildElevatorRig = function(scene, building, plan){
    if (!plan || !plan.elevator) plan = api.plan(building || {}, 0);
    if(!plan.elevator)return null;
    ensureMats();
    const e = plan.elevator;
    const owned = { geos: [], texs: [], mats: [] };
    const group = new THREE.Group();
    group.name = 'ci3:elevator';
    group.position.set(e.x, 0, e.y);

    const shape=plan.lift||LANDING3.lift(e);
    const {half,deep,wall,gap,inner}=shape,carH=2.45,carW=2*half,carD=2*deep;
    const frontZ=deep,doorZ=shape.door-shape.z;
    const batch=new Batch(),G=ensureGeo();
    // 地坎与室内地坪齐平，避免走进轿厢时脚底陷入踢脚板。
    batch.box(0x4e5757,carW,.067,carD,0,-.018,0,'metal');
    batch.box(0x917d64,inner*2-.024,.006,carD-.112,0,.017,-.005,'rough');
    batch.box(0x2e3739,carW,.058,carD,0,carH-.029,0,'metal');
    batch.box(0x6b7477,carW,carH,wall,0,carH/2,-deep+wall/2,'metal');
    for(const sign of [-1,1]){
      const x=sign*(half-wall*.5);
      batch.box(0x7c8586,wall,carH,carD,x,carH/2,0,'metal');
      batch.box(0x354445,.016,.111,carD-wall,sign*(inner-.008),.068,0,'metal');
      batch.box(0x4a5457,half-gap,carH,.105,sign*(half+gap)*.5,carH/2,deep,'metal');
      batch.box(0xd6b880,.016,2.258,.012,sign*(gap+.013),1.14,deep+.055,'metal');
      batch.add(G.cyl,0xbda16d,'metal',sign*(inner-.046),.914,0,PI/2,0,0,.024,carD-.24,.024);
      for(const k of [-1,0,1]){
        batch.box(0x515958,.008,2.3,.011,sign*inner,1.224,k*deep*.59,'metal');
      }
      batch.box(0xfff1d6,.031,2.038,.016,sign*(inner-.028),1.252,-deep+wall+.009,'emit');
    }
    const rear=-deep+wall;
    batch.box(0x354445,2*inner,.112,.014,0,.068,rear+.007,'metal');
    batch.add(G.cyl,0xbda16d,'metal',0,.914,rear+.051,0,0,PI/2,.024,carW-.246,.024);
    for(const k of [-1,0,1])batch.box(0x4b5252,.009,2.28,.009,k*inner*.61,1.231,rear+.004,'metal');
    batch.box(0xffefd9,inner*1.37,.04,deep*1.22,0,carH-.067,0,'emit');
    batch.box(0x303a3e,carW,.191,.114,0,2.355,frontZ,'metal');
    batch.box(0x95876d,gap*2,.022,.147,0,.012,frontZ,'metal');
    for(const k of [-1,1])batch.box(0x4b4c48,gap*2,.004,.011,0,.025,frontZ+k*.039,'rough');
    // 呼梯键、轿内选层板与低位地灯。
    const buttonX=(half+gap)*.5;
    batch.box(0x1b292d,.092,.272,.024,buttonX,.879,frontZ+.063,'metal');
    for(const dy of [-1,1])batch.box(0xffce83,.047,.045,.012,buttonX,.879+dy*.05,frontZ+.079,'emit');
    batch.box(0x263236,.017,.522,.139,inner-.008,1.158,deep*.55,'metal');
    for(let i=0;i<5;i++)for(const k of [-1,1])
      batch.box(0xe1d3ab,.008,.032,.032,inner-.019,1.01+.068*i,deep*.55+k*.031,'emit');
    batch.box(0x7cd9bb,2*gap,.006,.024,0,.018,frontZ+.118,'emit');
    const carBody=finishBatch(batch,'ci3:elevator-body',owned);
    group.add(carBody);
    // 电梯沿用楼层井道灯，打开厅门无需重新编译全场材质。

    const doorMat=new THREE.MeshStandardMaterial({color:0x959d9e,roughness:.36,metalness:.59});
    window.SURFACE3?.apply(doorMat,'metal',true);
    const seamMat=new THREE.MeshBasicMaterial({color:0x4b4841});
    owned.mats.push(doorMat,seamMat);
    const doorGeo=new THREE.BoxGeometry(1,1,1);
    owned.geos.push(doorGeo);
    const doorL=new THREE.Mesh(doorGeo,doorMat);
    const doorR=new THREE.Mesh(doorGeo,doorMat);
    for(const [i,leaf] of [doorL,doorR].entries()){
      leaf.scale.set(gap,2.24,.044);
      leaf.position.set((i*2-1)*gap/2,1.143,doorZ);
      leaf.name=i?'ci3:lift-right':'ci3:lift-left';
      const seam=new THREE.Mesh(doorGeo,seamMat);
      seam.scale.set(.013,1,1.07);seam.position.x=i?-.492:.492;
      leaf.add(seam);
      group.add(leaf);
    }

    /* 楼层数码牌：canvas 7 段数字 */
    const cv = makeCanvas(128, 40);
    const cx2 = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    const indMat = new THREE.MeshBasicMaterial({ map: tex, transparent: false, toneMapped: false });
    const indGeo = new THREE.PlaneGeometry(.514,.162);
    const indicator = new THREE.Mesh(indGeo, indMat);
    indicator.position.set(0,2.354,frontZ+.062);
    indicator.renderOrder = 6;
    group.add(indicator);
    const innerDisplay=indicator.clone();
    innerDisplay.position.set(0,1.53,rear+.01);
    group.add(innerDisplay);

    let level = 0;
    function paintLevel(){
      cx2.clearRect(0, 0, 128, 40);
      cx2.fillStyle = '#0b0d10';
      cx2.fillRect(0, 0, 128, 40);
      cx2.strokeStyle = '#3a3020';
      cx2.lineWidth = 2;
      cx2.strokeRect(1, 1, 126, 38);
      const txt = String(Math.max(1, Math.min(99, Math.round(level)+1)));
      if(building.newBay){
        cx2.fillStyle='#ffb45e';cx2.font='bold 30px sans-serif';
        cx2.fillText(building.floors[level]?.label||'',24,31);
      }else drawSevenSeg(cx2, txt, txt.length > 1 ? 12 : 32, 6, 32, 28, '#ffb45e');
      /* 方向小三角 */
      cx2.fillStyle = '#59e0c0';
      cx2.beginPath();
      cx2.moveTo(105, 13); cx2.lineTo(113, 13); cx2.lineTo(109, 6);
      cx2.closePath(); cx2.fill();
      cx2.fillStyle = '#7a5a3a';
      cx2.beginPath();
      cx2.moveTo(105, 27); cx2.lineTo(113, 27); cx2.lineTo(109, 34);
      cx2.closePath(); cx2.fill();
      tex.needsUpdate = true;
    }
    paintLevel();

    let doorTarget = 0, doorK = 0;
    function applyDoor(){
      const p=LANDING3.panels(shape,doorK);
      doorL.scale.x=doorR.scale.x=p.width;
      doorL.position.x=-p.center;doorR.position.x=p.center;
      doorL.visible=doorR.visible=doorK<1;
    }
    applyDoor();

    let t = 0, disposed = false;
    const rig = {
      group: group,
      car: carBody,
      doors: [doorL, doorR],
      indicator: indicator,
      setDoor: function(v, snap){
        doorTarget = clamp(num(v, 0), 0, 1);
        if (snap){ doorK = doorTarget; applyDoor(); }
      },
      setCarY: function(y){
        group.position.y = num(y, 0);
      },
      setLevel: function(n){
        level = num(n, 0);
        rig.level = level;
        paintLevel();
      },
      update: function(dt){
        if (disposed) return;
        t += dt || 0.016;
        doorK += (doorTarget - doorK) * Math.min(1, (dt || 0.016) * 8.5);
        if (Math.abs(doorTarget - doorK) < 0.001) doorK = doorTarget;
        applyDoor();
        /* 顶灯轻呼吸 + 门缝/数码牌不闪 */
        carBody.userData.flicker = 0.98 + 0.02 * Math.sin(t * 4.2);
      },
      getDoor: function(){ return doorK; },
      dispose: function(){
        if (disposed) return;
        disposed = true;
        if (group.parent) group.parent.remove(group);
        for (const tex2 of owned.texs) try { tex2.dispose(); } catch (e){}
        for (const mat of owned.mats) try { mat.dispose(); } catch (e){}
        for (const geo of owned.geos) try { geo.dispose(); } catch (e){}
        try { tex.dispose(); } catch (e){}
        try { indMat.dispose(); } catch (e){}
        try { indGeo.dispose(); } catch (e){}
      }
    };
    rig.level = level;
    STATS.elevators++;
    if (scene && scene.add) scene.add(group);
    return rig;
  };

  /* =========================================================
     stats / 暴露
     ========================================================= */
  api.stats = function(){
    return {
      plans: STATS.plans,
      builds: STATS.builds,
      lastBuildMs: Math.round(STATS.lastBuildMs * 100) / 100,
      maxBuildMs: Math.round(STATS.maxBuildMs * 100) / 100,
      avgBuildMs: STATS.builds ? Math.round(STATS.totalBuildMs / STATS.builds * 100) / 100 : 0,
      objects: STATS.objects,
      meshes: STATS.meshes,
      tris: STATS.tris,
      elevators: STATS.elevators,
      lastKinds: STATS.lastKinds,
      programs: Object.keys(PROGRAMS)
    };
  };
  api.PROGRAMS = PROGRAMS;
  api.FLOOR_H = FLOOR_H;
  api.clearCache = function(){ PLAN_CACHE.clear(); };
  api._gridWalk = function(plan){
    /* 调试用：返回从 spawn 出发能走到的格子比例。 */
    const w = plan.w, h = plan.h, g = plan.grid;
    const seen = new Uint8Array(w * h);
    const q = [[plan.spawn.gx, plan.spawn.gy]];
    seen[plan.spawn.gy * w + plan.spawn.gx] = 1;
    let n = 1;
    for (let qi = 0; qi < q.length; qi++){
      const x = q[qi][0], y = q[qi][1];
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
        const nx = x + d[0], ny = y + d[1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = ny * w + nx;
        if (seen[k]) continue;
        if (g[ny][nx] === '#' || g[ny][nx] === 'X') continue;
        seen[k] = 1; n++; q.push([nx, ny]);
      }
    }
    let floor = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (g[y][x] !== '#' && g[y][x] !== 'X') floor++;
    return { reachable: n, floor: floor, ratio: floor ? n / floor : 0 };
  };

  return api;
})();

window.CI3 = CI3;
