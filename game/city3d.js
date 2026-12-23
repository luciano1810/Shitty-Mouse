/* =========================================================
   city3d —— 滨海城市核心
   ---------------------------------------------------------
   · 旧城（99×94）完整保留；新城由 CITY3D 提供数据
   · 建筑入口进入后，把 MAP[0] 换成室内碰撞网格
   · 高楼电梯：门关 → 构建目标层 → 换层 → 门开
     全程没有 loading 页、没有黑幕、不改 G.floor
   ========================================================= */

const CITYGAME = (function(){
  const api = {
    ready: false,
    mode: 'outdoor',
    baseY: 0
  };

  const FLOOR_H = (typeof CITY3D !== 'undefined' && CITY3D && CITY3D.FLOOR_H)
    ? CITY3D.FLOOR_H : 3.2;
  const TILE = 40;

  let city = null, totalFloors=0;
  let scene = null;
  let isolatedCar=null;
  function showCarOnly(car){
    if(isolatedCar===car)return;
    if(isolatedCar)groups.bay.add(isolatedCar);
    isolatedCar=car;
    if(car)scene.add(car);
    root.visible=!car;
  }
  let root = null;              // 室外城市根组
  let indoorRoot = null;        // 室内根组
  let standbyLights = null;
  let groups = {};              // CR3/CB3/CP3/CL3 返回的组
  let current = null;           // { building, level, plan, grid, built }
  let saved = null;             // 进入建筑前的室外状态
  let elevatorRig = null;
  let ride = null, lift = null;
  const liftStops = new Map();
  // 楼梯进度只由脚下位置决定。到达另一跑的出口才交接楼层。
  let climb = null;
  let climbLift = 0;
  let uiMounted = false;
  let lastOccluderT = -9;

  /* 临近入口共用一副实体滑门。每户的开合状态与破坏记录按建筑 ID 隔离。 */
  let doorRig = null;
  let doorState = {
    building: null, entrance: null, insideX: 0, insideY: 0,
    k: 0, target: 0, near: false
  };

  /* 新城可交互内容：室内容器 + 街上售货机/小吃摊/垃圾桶/货箱。
     都复用模拟层现有的 SOURCES/searchSource/finishSearch，所以会真的掉食物。 */
  const CITY_SRC_KINDS = {
    workstation:{label:'工位抽屉',loot:['coffee','cheese','glow'],stock:2,noise:6},
    meeting:   {label:'会议茶点',loot:['rice','coffee','milk','cheese'],stock:3,noise:5},
    files:     {label:'档案柜',loot:['glow','cheese'],stock:2,noise:11},
    fridge:    { label: '冰箱',     loot: ['milk','cheese','fish','chili','soda','ice','durian'], stock: 6, noise: 9 },
    freezer:   { label: '冷柜',     loot: ['ice','fish','cheese','glow','milk','soda'], stock: 6, noise: 9 },
    shelf:     { label: '货架',     loot: ['cheese','milk','chili','glow','coffee','rice','fish','banana','rainbow','soda'], stock: 7, noise: 9 },
    counter:   { label: '柜台',     loot: ['rice','milk','cheese','banana','ice'], stock: 5, noise: 8 },
    minibar:   { label: '迷你吧',   loot: ['coffee','chili','milk','soda','ice'], stock: 5, noise: 7 },
    locker:    { label: '储物柜',   loot: ['cheese','glow','milk'], stock: 5, noise: 10 },
    reception: { label: '前台',     loot: ['cheese','milk','glow'], stock: 5, noise: 8 },
    hoststand: { label: '迎宾台',   loot: ['cheese','milk'], stock: 4, noise: 7 },
    server:    { label: '服务器机柜', loot: ['glow','glow','cheese'], stock: 4, noise: 14 },
    rack:      { label: '机架',     loot: ['glow','cheese','milk'], stock: 4, noise: 13 },
    crate:     { label: '货箱',     loot: ['cheese','milk','chili','glow'], stock: 5, noise: 12 },
    boxes:     { label: '纸箱',     loot: ['cheese','milk','glow'], stock: 4, noise: 10 },
    pallet:    { label: '货盘',     loot: ['cheese','milk','chili'], stock: 5, noise: 11 },
    tank:      { label: '储罐',     loot: ['glow','milk','glow'], stock: 3, noise: 15 },
    luggage:   { label: '行李',     loot: ['rice','milk','glow'], stock: 3, noise: 9 },
    desk:      { label: '办公桌',   loot: ['cheese','glow','milk'], stock: 4, noise: 8 },
    wardrobe:  { label: '衣柜',     loot: ['cheese','milk'], stock: 4, noise: 9 }
  };

  // 普通绿植、座椅等仍按原用途交互。只有店面正中的货品会带独立库存。
  const SHOP_SRC_KINDS = {
    planter:   { label:'花篮', loot:['milk','glow','cheese'],stock:3,noise:5 },
    weights:   { label:'健身包',loot:['milk','chili','cheese'],stock:3,noise:9 },
    treadmill: { label:'置物托盘',loot:['milk','glow'],stock:3,noise:6 },
    bench:     { label:'遗落的零食',loot:['cheese','milk','chili'],stock:4,noise:7 }
  };
  const STREET_SRC_KINDS = {
    utilityCabinet: { label:'配电柜',loot:['glow','cheese'],stock:2,noise:15 },
    parcelLocker: { label:'快递柜',loot:['chili','cheese','milk'],stock:3,noise:9 },
    drawerUnit: { label:'抽屉柜',loot:['cheese','milk'],stock:2,noise:5 },
    vendingMachine: { label: '自动售货机', loot: ['coffee','milk','rice','cheese','soda','ice'], stock: 4, noise: 8 },
    foodStall:      { label: '小吃摊',     loot: ['fish','rice','chili','cheese','milk','banana','durian','rainbow','ice'], stock: 5, noise: 10 },
    dumpsterBin:    { label: '大型垃圾箱', loot: ['cheese','milk','chili','fish','banana','durian'], stock: 6, noise: 16 },
    trash:          { label: '垃圾桶',     loot: ['cheese','milk','chili'], stock: 3, noise: 13 },
    newspaperBox:   { label: '报箱',       loot: ['cheese','glow'], stock: 2, noise: 8 },
    crate:          { label: '货箱',       loot: ['cheese','milk','glow'], stock: 4, noise: 12 },
    barrel:         { label: '油桶',       loot: ['cheese','milk'], stock: 3, noise: 12 },
    container:      { label: '集装箱',     loot: ['fish','milk','glow','chili','rice','coffee'], stock: 6, noise: 14 }
  };

  const streetSources = [];
  const floorSources = new Map();

  const BLOCK_CHARS = (typeof BLOCK !== 'undefined' && BLOCK)
    ? BLOCK : new Set(['#', 'X', 'V', '~']);

  function warn(msg, e){
    try { console.warn('[city3d] ' + msg, e || ''); } catch (_){}
  }

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

  // 室内保留门牌的全局坐标，包括海角里位于原点以西、以北的街屋。
  // 只复制这间房的行，其他行保持只读墙体。寻路用局部下标，避免全图扫描。
  function buildInteriorGrid(building, plan){
    const {w,h,x0,y0}=plan;
    const wall='#'.repeat(COLS);
    const grid=new Array(ROWS).fill(wall);
    for(let y=0;y<h;y++){
      const row=grid[y+y0]=new Array(COLS).fill('#');
      for(let x=0;x<w;x++)row[x+x0]=plan.grid[y][x];
    }
    if(plan.marina&&plan.level===3){
      // 四楼温室沿斜向站台伸到裙楼矩形外。只扩展真实可走地面，
      // 随机出生点和商场职员的巡回仍使用原有楼层范围。
      const f=TIDE_MARINA_FORM;
      for(let z=Math.floor(f.garden[0][1]);z<y0;z++){
        const row=grid[z]=new Array(COLS).fill('#');
        for(let x=Math.floor(f.garden.at(-1)[0]);x<Math.ceil(f.garden.at(-2)[0]);x++)
          if(f.inGarden(x+.5,z+.5))row[x]='c';
      }
    }
    const free=[], seen=new Uint8Array(w*h);
    function visit(x,y){
      if(x<0 || y<0 || x>=w || y>=h || seen[x+y*w] || BLOCK_CHARS.has(plan.grid[y][x]))return;
      seen[x+y*w]=1;
      free.push({x:x+x0,y:y+y0});
    }
    const sx=plan.spawn.gx,sy=plan.spawn.gy;
    visit(sx,sy);
    if(!free.length){
      for(let r=1;r<Math.max(w,h) && !free.length;r++){
        for(let y=sy-r;y<=sy+r && !free.length;y++)
          for(let x=sx-r;x<=sx+r && !free.length;x++)visit(x,y);
      }
    }
    for(let i=0;i<free.length;i++){
      const x=free[i].x-x0,y=free[i].y-y0;
      visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1);
    }
    const p=free[0];
    const spawn=!p || (p.x===sx+x0 && p.y===sy+y0)?plan.spawn:{x:(p.x+.5)*TILE,y:(p.y+.5)*TILE};
    return {grid,free,spawn};
  }

  function disposeBuilt(built){
    if (!built) return;
    try {
      if (built.dispose) built.dispose();
      else if (built.group && built.group.parent) built.group.parent.remove(built.group);
    } catch (e){ warn('dispose interior 失败', e); }
  }

  function fallbackRoom(building, level, plan){
    const g = new THREE.Group();
    const w = building.x1 - building.x0 + 1;
    const h = building.y1 - building.y0 + 1;
    const y = level * FLOOR_H;
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.8, 0.12, h - 0.8),
      new THREE.MeshStandardMaterial({ color: 0x4c4740, roughness: 0.92 })
    );
    floor.position.set(building.x0 + w / 2, y - 0.06, building.y0 + h / 2);
    floor.receiveShadow = true;
    g.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6a6258, roughness: 0.95 });
    const wh = 2.6;
    const walls = [
      [building.x0 + w / 2, y + wh / 2, building.y0 + 0.45, w - 0.8, wh, 0.18],
      [building.x0 + w / 2, y + wh / 2, building.y1 - 0.45, w - 0.8, wh, 0.18],
      [building.x0 + 0.45, y + wh / 2, building.y0 + h / 2, 0.18, wh, h - 0.8],
      [building.x1 - 0.45, y + wh / 2, building.y0 + h / 2, 0.18, wh, h - 0.8]
    ];
    for (const a of walls){
      const m = new THREE.Mesh(new THREE.BoxGeometry(a[3], a[4], a[5]), wallMat);
      m.position.set(a[0], a[1], a[2]);
      g.add(m);
    }
    return { group: g, update(){}, setVisible(v){ g.visible = !!v; }, dispose(){ g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } };
  }

  function makeIndoorRoot(){
    if (!scene) return;
    if (!indoorRoot){
      indoorRoot = new THREE.Group();
      indoorRoot.name = 'city20:interior';
      // Three 按可见灯数生成整套着色器。大堂收起时给 CI3 的两盏灯留位，
      // 占位灯强度为零，开门时换回楼层自带的两盏灯。
      standbyLights = new THREE.Group();
      standbyLights.name = 'city20:standby-lights';
      standbyLights.position.y = -1000;
      standbyLights.add(new THREE.PointLight(0xffffff,0,1),new THREE.PointLight(0xffffff,0,1));
      scene.add(indoorRoot,standbyLights);
      setIndoorVisible(false);
    }
  }

  function setIndoorVisible(visible){
    if(!indoorRoot)return;
    indoorRoot.visible=visible;
    standbyLights.visible=!visible;
  }

  /* ---------- 一层入口（8 种建筑门型，启动时一次性建好，切换零分配） ---------- */
  function buildDoorRig(){
    if (doorRig) return;
    const g = new THREE.Group();
    g.name = 'city20:sliding-door';
    const W = 1.10, H = 2.36;
    const HX = W * 0.47;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.40, metalness: 0.56 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x7b5334, roughness: 0.68, metalness: 0.12 });
    const leafAltMat = new THREE.MeshStandardMaterial({ color: 0x5f3f26, roughness: 0.72, metalness: 0.10 });
    const metalLeafMat = new THREE.MeshStandardMaterial({ color: 0x62707a, roughness: 0.42, metalness: 0.62 });
    const metalAltMat = new THREE.MeshStandardMaterial({ color: 0x4b565e, roughness: 0.46, metalness: 0.58 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xc8b07a, roughness: 0.28, metalness: 0.78 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.45, metalness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x8fd4e4, roughness: 0.12, metalness: 0.22,
      transparent: true, opacity: 0.44, emissive: 0x1c5260, emissiveIntensity: 0.35,
      side: THREE.DoubleSide, depthWrite: false
    });
    const warmGlassMat = new THREE.MeshStandardMaterial({
      color: 0xf4d8a0, roughness: 0.26, metalness: 0.08,
      transparent: true, opacity: 0.66, emissive: 0x7a5724, emissiveIntensity: 0.38,
      side: THREE.DoubleSide, depthWrite: false
    });
    const frostMat = new THREE.MeshStandardMaterial({
      color: 0xdce8ee, roughness: 0.35, metalness: 0.12,
      transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false
    });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc478, transparent: true, opacity: 0.85 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x7ef5b4 });
    const signMat = new THREE.MeshStandardMaterial({ color: 0xeae0c8, roughness: 0.72, metalness: 0.05 });

    const box = (w, h, d, mat, x, y, z, parent) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const addSurround = (parent, opts = {}) => {
      const solidSide = !!opts.solidSide;
      const sMat = opts.sideMat || (solidSide ? leafAltMat : glassMat);
      const fMat = opts.frameMat || frameMat;
      for (const s of [-1, 1]){
        box(0.318, H - 0.17, solidSide ? 0.085 : 0.049, sMat, s * 0.71, H / 2, 0, parent);
        box(0.057, H, 0.099, fMat, s * 0.891, H / 2, 0, parent);
        box(0.10, H, 0.12, fMat, s * (W / 2 - 0.05), H / 2, 0, parent);
      }
      box(1.84, 0.12, 0.14, fMat, 0, H - 0.02, 0, parent);
      box(1.84, 0.045, 0.20, fMat, 0, 0.025, 0, parent);
    };

    const variants = {};

    // 1. glass_auto: 现代自动玻璃滑门（感应横梁 + 防撞腰带 + 双面竖拉手）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: false });
      box(0.36, 0.065, 0.09, darkTrimMat, 0, H - 0.02, 0.065, v);
      const lamp = box(W * 0.58, 0.045, 0.05, lampMat, 0, H + 0.06, 0.05, v);
      const lw = W * 0.47, lh = H - 0.22;
      const makeLeaf = (side) => {
        const leaf = new THREE.Group();
        leaf.position.set(side * W * 0.235, H / 2 - 0.02, 0.035);
        box(lw, lh, 0.055, glassMat, 0, 0, 0, leaf);
        box(lw, 0.05, 0.064, frameMat, 0, lh * 0.5 - 0.025, 0, leaf);
        box(lw, 0.06, 0.064, frameMat, 0, -lh * 0.5 + 0.03, 0, leaf);
        box(lw - 0.02, 0.072, 0.06, frostMat, 0, -0.02, 0, leaf);
        const hx = -side * (W * 0.235 - 0.08);
        for (const zf of [-0.048, 0.048]) box(0.032, 0.72, 0.032, accentMat, hx, 1.08 - (H / 2 - 0.02), zf, leaf);
        v.add(leaf);
        return leaf;
      };
      const left = makeLeaf(-1), right = makeLeaf(1);
      v.visible = false; g.add(v);
      variants.glass_auto = { group: v, mode: 'slide', left, right, lamp };
    }

    // 2. hotel_brass: 酒店/地标黄铜红木对开门（双面铜框格窗 + 铜踢脚 + 暖灯饰带）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: false, sideMat: warmGlassMat });
      box(1.90, 0.14, 0.20, accentMat, 0, H + 0.04, 0.02, v);
      const lamp = box(W * 0.86, 0.05, 0.07, lampMat, 0, H + 0.11, 0.07, v);
      const lw = W * 0.47, lh = H - 0.18;
      const makeLeaf = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * HX, 0, 0.035);
        const cx = -side * lw * 0.5;
        // 门扇外框、下踢脚板与玻璃格栅
        box(lw, 0.62, 0.062, leafMat, cx, 0.35, 0, pivot);
        box(lw - 0.02, 0.14, 0.068, accentMat, cx, 0.11, 0, pivot);
        box(0.065, lh, 0.064, leafMat, cx - lw * 0.5 + 0.032, H / 2 - 0.02, 0, pivot);
        box(0.065, lh, 0.064, leafMat, cx + lw * 0.5 - 0.032, H / 2 - 0.02, 0, pivot);
        box(lw, 0.08, 0.064, leafMat, cx, H - 0.13, 0, pivot);
        box(lw - 0.11, 1.50, 0.036, warmGlassMat, cx, 1.41, 0, pivot);
        for (const my of [1.14, 1.66]) box(lw - 0.10, 0.034, 0.052, accentMat, cx, my, 0, pivot);
        box(0.03, 1.50, 0.052, accentMat, cx, 1.41, 0, pivot);
        const hx = -side * (lw - 0.09);
        for (const zf of [-0.052, 0.052]) box(0.036, 0.60, 0.036, accentMat, hx, 1.08, zf, pivot);
        v.add(pivot);
        return pivot;
      };
      const left = makeLeaf(-1), right = makeLeaf(1);
      v.visible = false; g.add(v);
      variants.hotel_brass = { group: v, mode: 'swing2', left, right, lamp, leafW: lw };
    }

    // 3. wood_home: 民居实木单开门（木套侧板 + 嵌线板 + 暖色十字小窗 + 黄铜球把手 + 门廊壁灯）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: true, sideMat: frameMat });
      box(0.32, 0.16, 0.14, frameMat, 0, H + 0.08, 0.06, v);
      const lamp = box(0.24, 0.10, 0.10, lampMat, 0, H + 0.08, 0.11, v);
      const lw = W * 0.94, lh = H - 0.16;
      const pivot = new THREE.Group();
      pivot.position.set(-HX, 0, 0.035);
      const cx = lw * 0.5;
      box(lw, lh, 0.06, leafMat, cx, lh * 0.5 + 0.04, 0, pivot);
      // 上下立体嵌线门板（双面）
      for (const zf of [-0.034, 0.034]){
        box(lw * 0.68, 0.68, 0.016, leafAltMat, cx, 0.56, zf, pivot);
        box(lw * 0.68, 0.72, 0.016, leafAltMat, cx, 1.58, zf, pivot);
        box(0.22, 0.05, 0.018, accentMat, cx, 0.96, zf, pivot); // 信箱投递口
        box(0.082, 0.082, 0.055, accentMat, lw - 0.11, 1.02, zf * 1.45, pivot); // 球形把手
      }
      // 顶部十字格亮窗
      box(0.46, 0.38, 0.068, warmGlassMat, cx, 1.72, 0, pivot);
      box(0.48, 0.034, 0.074, frameMat, cx, 1.72, 0, pivot);
      box(0.034, 0.40, 0.074, frameMat, cx, 1.72, 0, pivot);
      v.add(pivot);
      v.visible = false; g.add(v);
      variants.wood_home = { group: v, mode: 'swing1', left: pivot, right: null, lamp, leafW: lw };
    }

    // 4. apt_security: 公寓/校园/诊所单元防盗门（钢框 + 竖向观察玻璃 + 门禁键盘 + 不锈钢推拉杆）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: true, sideMat: metalAltMat });
      // 右门框门禁对讲机
      box(0.13, 0.24, 0.055, darkTrimMat, 0.66, 1.24, 0.08, v);
      box(0.05, 0.03, 0.02, ledMat, 0.66, 1.31, 0.105, v);
      const lamp = box(W * 0.52, 0.04, 0.06, lampMat, 0, H + 0.05, 0.05, v);
      const lw = W * 0.94, lh = H - 0.16;
      const pivot = new THREE.Group();
      pivot.position.set(-HX, 0, 0.035);
      const cx = lw * 0.5;
      // 左右钢门柱 + 底部踢脚 + 竖窗
      box(0.28, lh, 0.064, metalLeafMat, 0.14, lh * 0.5 + 0.04, 0, pivot);
      box(0.32, lh, 0.064, metalLeafMat, lw - 0.16, lh * 0.5 + 0.04, 0, pivot);
      box(lw, 0.56, 0.064, metalLeafMat, cx, 0.32, 0, pivot);
      box(lw, 0.24, 0.064, metalLeafMat, cx, lh - 0.08, 0, pivot);
      box(lw - 0.04, 0.22, 0.07, accentMat, cx, 0.15, 0, pivot);
      box(lw - 0.58, lh - 0.78, 0.04, glassMat, cx - 0.02, 1.32, 0, pivot);
      box(lw - 0.56, 0.035, 0.06, accentMat, cx - 0.02, 1.08, 0, pivot);
      for (const zf of [-0.05, 0.05]) box(0.036, 0.58, 0.036, accentMat, lw - 0.14, 1.08, zf, pivot);
      v.add(pivot);
      v.visible = false; g.add(v);
      variants.apt_security = { group: v, mode: 'swing1', left: pivot, right: null, lamp, leafW: lw };
    }

    // 5. qilou_lattice: 骑楼/老街木格栅推拉门（雕木下裙 + 2x3 木格子暖窗 + 铜环拉手）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: true, sideMat: leafAltMat });
      // 传统花格横楣
      box(1.84, 0.18, 0.16, frameMat, 0, H + 0.03, 0.01, v);
      const lamp = box(W * 0.72, 0.055, 0.06, lampMat, 0, H + 0.03, 0.085, v);
      const lw = W * 0.47, lh = H - 0.20;
      const makeLeaf = (side) => {
        const leaf = new THREE.Group();
        leaf.position.set(side * W * 0.235, H / 2 - 0.02, 0.035);
        // 实木下裙板 + 外框
        box(lw, 0.74, 0.058, leafMat, 0, -lh * 0.5 + 0.37, 0, leaf);
        box(lw - 0.08, 0.52, 0.066, leafAltMat, 0, -lh * 0.5 + 0.37, 0, leaf);
        box(0.055, lh, 0.06, leafMat, -lw * 0.5 + 0.028, 0, 0, leaf);
        box(0.055, lh, 0.06, leafMat, lw * 0.5 - 0.028, 0, 0, leaf);
        box(lw, 0.07, 0.06, leafMat, 0, lh * 0.5 - 0.035, 0, leaf);
        // 暖色纸窗/磨砂玻璃 + 格栅木条
        const gH = lh - 0.80, gY = 0.34;
        box(lw - 0.09, gH, 0.032, warmGlassMat, 0, gY, 0, leaf);
        box(0.032, gH, 0.056, frameMat, 0, gY, 0, leaf);
        for (const ry of [-0.42, 0, 0.42]) box(lw - 0.08, 0.032, 0.056, frameMat, 0, gY + ry, 0, leaf);
        const hx = -side * (W * 0.235 - 0.085);
        for (const zf of [-0.045, 0.045]) box(0.048, 0.22, 0.034, accentMat, hx, -0.10, zf, leaf);
        v.add(leaf);
        return leaf;
      };
      const left = makeLeaf(-1), right = makeLeaf(1);
      v.visible = false; g.add(v);
      variants.qilou_lattice = { group: v, mode: 'slide', left, right, lamp };
    }

    // 6. cafe_french: 街铺/餐馆彩漆法式对开门（分格玻璃 + 营业中挂牌 + 铜拉手）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: false, sideMat: glassMat });
      const lamp = box(W * 0.70, 0.045, 0.06, lampMat, 0, H + 0.055, 0.06, v);
      const lw = W * 0.47, lh = H - 0.18;
      const makeLeaf = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * HX, 0, 0.035);
        const cx = -side * lw * 0.5;
        box(lw, 0.68, 0.058, leafMat, cx, 0.38, 0, pivot);
        for (const zf of [-0.032, 0.032]) box(lw - 0.11, 0.46, 0.014, leafAltMat, cx, 0.38, zf, pivot);
        box(0.06, lh, 0.058, leafMat, cx - lw * 0.5 + 0.03, H / 2 - 0.02, 0, pivot);
        box(0.06, lh, 0.058, leafMat, cx + lw * 0.5 - 0.03, H / 2 - 0.02, 0, pivot);
        box(lw, 0.075, 0.058, leafMat, cx, H - 0.13, 0, pivot);
        box(lw - 0.10, 1.44, 0.032, glassMat, cx, 1.44, 0, pivot);
        for (const my of [1.20, 1.70]) box(lw - 0.09, 0.034, 0.05, leafMat, cx, my, 0, pivot);
        if (side < 0){
          // 左侧玻璃上的小营业牌
          box(0.22, 0.12, 0.022, signMat, cx, 1.46, 0.025, pivot);
        }
        const hx = -side * (lw - 0.08);
        for (const zf of [-0.046, 0.046]) box(0.032, 0.42, 0.034, accentMat, hx, 1.06, zf, pivot);
        v.add(pivot);
        return pivot;
      };
      const left = makeLeaf(-1), right = makeLeaf(1);
      v.visible = false; g.add(v);
      variants.cafe_french = { group: v, mode: 'swing2', left, right, lamp, leafW: lw };
    }

    // 7. shutter_roll: 仓库/五金铺/停车库瓦楞金属卷帘门（顶部卷盒 + 逐片向上卷收的金属条）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: true, sideMat: metalAltMat });
      // 顶部厚重卷帘门盒
      box(1.88, 0.26, 0.26, frameMat, 0, H + 0.07, 0.07, v);
      const lamp = box(0.14, 0.08, 0.06, lampMat, 0.72, H + 0.07, 0.19, v);
      const curtain = new THREE.Group();
      curtain.position.set(0, 0, 0.035);
      const slats = [];
      const slW = W * 0.96;
      for (let i = 0; i < 12; i++){
        const sy = 0.18 + i * 0.18;
        const m = box(slW, 0.172, 0.046, i % 2 ? metalAltMat : metalLeafMat, 0, sy, 0, curtain);
        m.userData.baseY = sy;
        slats.push(m);
      }
      const bottomBar = new THREE.Group();
      bottomBar.position.set(0, 0.065, 0);
      box(slW + 0.02, 0.095, 0.072, darkTrimMat, 0, 0, 0, bottomBar);
      for (const zf of [-0.042, 0.042]) box(0.18, 0.045, 0.024, accentMat, 0, 0.01, zf, bottomBar);
      curtain.add(bottomBar);
      v.add(curtain);
      v.visible = false; g.add(v);
      variants.shutter_roll = { group: v, mode: 'roller', left: curtain, right: null, slats, bottomBar, lamp };
    }

    // 8. industrial_steel: 工厂/物流重型防火钢门（钢框 + 高位视窗 + 黄黑警示带 + 横向逃生推杆 + 工业防爆灯）
    {
      const v = new THREE.Group();
      addSurround(v, { solidSide: true, sideMat: frameMat });
      box(0.36, 0.14, 0.14, darkTrimMat, 0, H + 0.07, 0.05, v);
      const lamp = box(0.26, 0.08, 0.08, lampMat, 0, H + 0.07, 0.10, v);
      const lw = W * 0.94, lh = H - 0.16;
      const pivot = new THREE.Group();
      pivot.position.set(-HX, 0, 0.035);
      const cx = lw * 0.5;
      box(lw, lh, 0.066, metalLeafMat, cx, lh * 0.5 + 0.04, 0, pivot);
      // 眼平高位小钢框视窗
      box(0.40, 0.36, 0.078, darkTrimMat, cx, 1.72, 0, pivot);
      box(0.30, 0.26, 0.084, glassMat, cx, 1.72, 0, pivot);
      // 底部黄黑警示带（双面）
      for (const zf of [-0.038, 0.038]){
        box(lw - 0.06, 0.14, 0.012, accentMat, cx, 0.24, zf, pivot);
        for (let k = -2; k <= 2; k++){
          box(0.085, 0.142, 0.015, darkTrimMat, cx + k * 0.19, 0.24, zf, pivot);
        }
        // 横向金属逃生推杆
        box(lw * 0.78, 0.052, 0.045, frostMat, cx, 1.04, zf * 1.4, pivot);
      }
      v.add(pivot);
      v.visible = false; g.add(v);
      variants.industrial_steel = { group: v, mode: 'swing1', left: pivot, right: null, lamp, leafW: lw };
    }

    g.visible = false;
    if (root) root.add(g); else if (scene) scene.add(g);
    const active = variants.glass_auto;
    active.group.visible = true;
    doorRig = {
      group: g,
      variants,
      active,
      style: 'glass_auto',
      mode: 'slide',
      left: active.left,
      right: active.right,
      lamp: active.lamp,
      lampBase: 0xffc478,
      mats: { frameMat, leafMat, leafAltMat, metalLeafMat, metalAltMat, accentMat, glassMat, warmGlassMat, lampMat },
      colliders: [
        { lx: 0, lz: 0.035, w: W * 0.47, d: 0.055, low: 0.04, high: 2.26, dyaw: 0, visible: true },
        { lx: 0, lz: 0.035, w: W * 0.47, d: 0.055, low: 0.04, high: 2.26, dyaw: 0, visible: true }
      ],
      W, H, HX,
      swingSign: 1
    };
  }

  function doorInsideTile(b){
    const e = b && b.entrance;
    if (!e) return null;
    const d = String(e.dir || '').toUpperCase().charAt(0);
    if (d === 'W') return { x: b.x0, y: e.y, dir: d };
    if (d === 'E') return { x: b.x1, y: e.y, dir: d };
    if (d === 'N') return { x: e.x, y: b.y0, dir: d };
    if (d === 'S') return { x: e.x, y: b.y1, dir: d };
    return null;
  }

  // 门外和首层使用同一套世界坐标。预览就是实际首层，过门时不再生成新房间。
  let preview=null,staged=null;
  const opened=new Set();
  const roomCache=new Map(), ROOM_CACHE_MAX=12;
  const roomDamageSig=b=>{
    const st=CITYDAMAGE.stats();
    let s=(st.roomDamage||0)+':'+(st.destroyed||0)+':'+CITYBREACH.entrances(b.id).length;
    if(b.airport&&typeof TIDE_STRUCTURE!=='undefined'&&typeof TIDE_T1!=='undefined'){
      for(let i=0;i<TIDE_T1.gates.length;i++)s+=TIDE_STRUCTURE.available(TIDE_T1.gates[i].id)?'1':'0';
    }
    return s;
  };
  function cacheRoom(b,level,plan,built,grid){
    if(!built)return;
    if(!b||!plan||!built.group||CITYBREACH.ruined(b.id)){
      disposeBuilt(built);return;
    }
    const key=b.id+':'+level;
    built.group.removeFromParent();
    const prev=roomCache.get(key);
    if(prev&&prev.built!==built)disposeBuilt(prev.built);
    roomCache.delete(key);
    roomCache.set(key,{building:b,level,plan,built,grid:grid||null,sig:roomDamageSig(b)});
    while(roomCache.size>ROOM_CACHE_MAX){
      const oldest=roomCache.keys().next().value;
      const entry=roomCache.get(oldest);
      roomCache.delete(oldest);
      if(entry?.built)disposeBuilt(entry.built);
    }
  }
  function takeCachedRoom(b,level){
    if(!b)return null;
    const key=b.id+':'+level;
    const entry=roomCache.get(key);
    if(!entry)return null;
    roomCache.delete(key);
    if(CITYBREACH.ruined(b.id)||entry.sig!==roomDamageSig(b)){
      disposeBuilt(entry.built);return null;
    }
    return entry;
  }
  api.warmLandmarks=function(){
    if(!api.ready||typeof CI3==='undefined'||!CI3.plan||!CI3.build)return;
    const targets=[['bld-downtown-016',0],['marina-tod',0],['marina-tod',3]];
    if(typeof TIDE_SITE!=='undefined'&&TIDE_SITE.terminal?.id)targets.push([TIDE_SITE.terminal.id,1]);
    for(const [id,lv] of targets){
      const b=findBuilding(id);
      if(!b||!b.floors?.[lv]||CITYBREACH.ruined(b.id))continue;
      const key=b.id+':'+lv;
      if(roomCache.has(key))continue;
      try{
        const plan=CITYDAMAGE.roomPlan(CI3.plan(b,lv));
        if(!plan)continue;
        const grid=buildInteriorGrid(b,plan);
        const built=CI3.build(scene,b,lv,plan);
        if(!built?.group)continue;
        if(typeof Tide!=='undefined'&&Tide.prewarmGpu)Tide.prewarmGpu(built.group);
        cacheRoom(b,lv,plan,built,grid);
      }catch(e){}
    }
  };
  function clearRoomCache(){
    for(const entry of roomCache.values())if(entry?.built)disposeBuilt(entry.built);
    roomCache.clear();
  }
  api.previewPlan=()=>preview?.plan;
  api.previewCats=function(){
    if(!G.pursuit || G.floor)return [];
    // 一楼回望门外仍能看见街上的猫，不把它们加入本层的活动列表。
    if(G.inBuilding)return current&&current.level===(current.building.streetLevel||0) && !current.building.airport &&
      !climb && ride?.phase!=='move' && CITYPLAY.inside() ? CITYPLAY.streetActors().cats : [];
    if(!preview)return [];
    const {building,plan}=preview;
    if(!preview.cats){
      if(!preview.grid)preview.grid=buildInteriorGrid(building,plan);
      preview.cats=CITYPLAY.previewCats(building,plan.level,plan,()=>
        CITYCATS.preview(building,plan.level,plan,preview.grid));
    }
    return preview.cats;
  };
  const doorGap=(h,x=rat.x/TILE,z=rat.y/TILE)=>(x-h.cx)*h.nx+(z-h.cz)*h.nz;
  const doorSide=(h,x=rat.x/TILE,z=rat.y/TILE)=>(x-h.cx)*h.nz-(z-h.cz)*h.nx;
  function shadeHex(hex,k){
    const r=clamp(Math.round(((hex>>16)&255)*k),0,255);
    const g=clamp(Math.round(((hex>>8)&255)*k),0,255);
    const b=clamp(Math.round((hex&255)*k),0,255);
    return (r<<16)|(g<<8)|b;
  }
  function applyDoorStyle(b){
    const spec=(typeof CB3!=='undefined'&&CB3.doorSpec)?CB3.doorSpec(b):null;
    const key=(spec&&doorRig.variants[spec.style])?spec.style:'glass_auto';
    if(doorRig.style!==key){
      if(doorRig.active)doorRig.active.group.visible=false;
      doorRig.active=doorRig.variants[key];
      doorRig.active.group.visible=true;
      doorRig.style=key;
      doorRig.mode=doorRig.active.mode;
      doorRig.left=doorRig.active.left;
      doorRig.right=doorRig.active.right;
      doorRig.lamp=doorRig.active.lamp;
    }
    const m=doorRig.mats;
    const frame=spec?spec.frame:0x2a3038;
    const leaf=spec?spec.leaf:0x8fd4e4;
    const accent=spec?spec.accent:0xc8b07a;
    const glass=spec?spec.glass:0x8fd4e4;
    const lamp=spec?spec.lamp:0xffc478;
    m.frameMat.color.setHex(frame);
    m.leafMat.color.setHex(leaf);
    m.leafAltMat.color.setHex(shadeHex(leaf,0.78));
    m.metalLeafMat.color.setHex(leaf);
    m.metalAltMat.color.setHex(shadeHex(leaf,0.80));
    m.accentMat.color.setHex(accent);
    m.glassMat.color.setHex(glass);
    m.warmGlassMat.color.setHex(glass);
    doorRig.lampBase=lamp;
  }
  function placeDoor(b){
    const e=b?.entrance,cell=doorInsideTile(b);
    if(!doorRig || !e || !cell)return;
    const {dir:d,x,y}=cell,nx=(d==='E')-(d==='W'),nz=(d==='S')-(d==='N');
    const cx=x+.5+nx*.5,cz=y+.5+nz*.5;
    const inset=b.thin || b.infill || b.fringe || b.complex;
    const px=cx+nx*(inset?.045:.157),pz=cz+nz*(inset?.045:.157);
    applyDoorStyle(b);
    doorRig.group.position.set(px,0,pz);
    doorRig.group.rotation.y=Math.atan2(nx,nz);
    doorRig.group.visible=true;
    doorRig.swingSign=1;
    const wreckKey='door:'+b.id;
    const broken=CITYDAMAGE.destroyed(wreckKey);
    doorRig.leafOwner={x:px,z:pz,family:'entry',type:'glassDoor',wreckKey,broken};
    const target=opened.has(b.id)||broken?1:0;
    Object.assign(doorState,{building:b,entrance:e,insideX:x,insideY:y,target,k:target,
      opening:{id:b.id,x,z:y,cx,cz,nx,nz,main:true},breaches:[]});
  }
  function releasePreview(keepNearby=false){
    if(preview){
      if(keepNearby){
        // 原地反复开关时，复用这一间已上传的大堂。离开入口或重开游戏即释放。
        preview.built.group.removeFromParent();
        staged={building:preview.building,plan:preview.plan,grid:preview.grid||null,advance:null,built:preview.built,warm:null,warmed:true};
      }else cacheRoom(preview.building,preview.plan.level,preview.plan,preview.built);
      preview=null;
      if(!current)setIndoorVisible(false);
    }
    CITYBREACH.setPortal(null);
    CONTACT3.threshold(null);
  }
  // 只准备当前入口的一层，尚未开门时不挂入场景，也不启用门槛碰撞。
  function prepareLobby(b,finish){
    if(staged && staged.building!==b)discardLobby();
    if(!staged){
      const cached=takeCachedRoom(b,b.streetLevel||0);
      if(cached){
        staged={building:b,plan:cached.plan,grid:null,advance:null,built:cached.built,warm:null,warmed:true};
      }else{
        const plan=CITYDAMAGE.roomPlan(CI3.plan(b,b.streetLevel||0));
        staged={building:b,plan,grid:null,advance:CI3.prepare(b,plan.level,plan),built:null,warm:null,warmed:false};
      }
    }
    if(!staged.built && staged.advance)staged.built=staged.advance(finish);
    if(staged.built && !finish){
      if(!staged.warmed){
        if(!staged.warm && typeof Tide!=='undefined' && Tide.createPrewarmer)
          staged.warm=Tide.createPrewarmer(staged.built.group);
        staged.warmed=staged.warm?staged.warm(2.2):true;
      }else if(!staged.grid){
        staged.grid=buildInteriorGrid(b,staged.plan);
      }
    }
  }
  function discardLobby(){
    if(staged?.built)cacheRoom(staged.building,staged.plan.level,staged.plan,staged.built);
    staged=null;
  }
  function showLobby(b){
    if(!b || CITYBREACH.ruined(b.id))return false;
    if(!G.inBuilding && preview?.building!==b){
      releasePreview();
      prepareLobby(b,true);
      const {plan,built,grid}=staged;
      staged=null;
      // 准备期间外墙可能被撞破，激活同一份户型前同步最新的缺口。
      CITYBREACH.applyRoom(plan);
      addInteriorGroup(b,plan.level,plan,built);
      setIndoorVisible(true);
      preview={building:b,built,plan,grid:grid||null};
    }
    if(!b.newBay)CITYBREACH.setPortal(b,doorState.opening);
    return true;
  }
  function updateApertures(){
    const d=doorState;
    const p=current&&current.level===(current.building.streetLevel||0)?current.plan:preview?.plan;
    if(!p || !d.opening || p.buildingId!==d.building?.id || ride || climb){
      CONTACT3.threshold(null);
      return;
    }
    const openings=CITYBREACH.entrances(d.building.id);
    d.breaches=openings;
    CONTACT3.threshold(p,d.k>.035?[d.opening,...openings]:openings);
  }
  function poseDoor(){
    const k=doorState.k;
    const broken=!!doorRig.leafOwner?.broken;
    const v=doorRig.active;
    const cols=doorRig.colliders;
    const W=doorRig.W, H=doorRig.H, HX=doorRig.HX;
    if(v.mode==='slide'){
      const slide=k*W*.4;
      v.left.position.x=-W*.235-slide;
      v.right.position.x=W*.235+slide;
      v.left.visible=v.right.visible=!broken;
      cols[0].lx=v.left.position.x; cols[0].lz=.035; cols[0].w=W*.47; cols[0].d=.055; cols[0].low=.04; cols[0].high=2.26; cols[0].dyaw=0; cols[0].visible=!broken;
      cols[1].lx=v.right.position.x; cols[1].lz=.035; cols[1].w=W*.47; cols[1].d=.055; cols[1].low=.04; cols[1].high=2.26; cols[1].dyaw=0; cols[1].visible=!broken;
    }else if(v.mode==='swing2'){
      const aL=doorRig.swingSign*k*1.60, aR=-doorRig.swingSign*k*1.60;
      const hw=v.leafW*.5;
      v.left.rotation.y=aL; v.right.rotation.y=aR;
      v.left.visible=v.right.visible=!broken;
      cols[0].lx=-HX+hw*Math.cos(aL); cols[0].lz=.035-hw*Math.sin(aL); cols[0].w=v.leafW; cols[0].d=.062; cols[0].low=.04; cols[0].high=2.26; cols[0].dyaw=aL; cols[0].visible=!broken;
      cols[1].lx=HX-hw*Math.cos(aR); cols[1].lz=.035+hw*Math.sin(aR); cols[1].w=v.leafW; cols[1].d=.062; cols[1].low=.04; cols[1].high=2.26; cols[1].dyaw=aR; cols[1].visible=!broken;
    }else if(v.mode==='swing1'){
      const aL=doorRig.swingSign*k*1.62;
      const hw=v.leafW*.5;
      v.left.rotation.y=aL;
      v.left.visible=!broken;
      cols[0].lx=-HX+hw*Math.cos(aL); cols[0].lz=.035-hw*Math.sin(aL); cols[0].w=v.leafW; cols[0].d=.064; cols[0].low=.04; cols[0].high=2.26; cols[0].dyaw=aL; cols[0].visible=!broken;
      cols[1].visible=false;
    }else if(v.mode==='roller'){
      const lift=k*(H-.24);
      v.left.visible=!broken;
      v.bottomBar.position.y=.065+lift;
      for(let i=0;i<v.slats.length;i++){
        const sl=v.slats[i], sy=sl.userData.baseY+lift;
        sl.position.y=sy;
        sl.visible=!broken && sy<H-.10;
      }
      const low=.04+lift;
      cols[0].lx=0; cols[0].lz=.035; cols[0].w=W*.96; cols[0].d=.064; cols[0].low=low; cols[0].high=H-.10; cols[0].dyaw=0; cols[0].visible=!broken && low<H-.18;
      cols[1].visible=false;
    }
    doorRig.mats.lampMat.opacity=.69+k*.25;
    doorRig.mats.lampMat.color.setHex(k>.6?0xa7f5cd:doorRig.lampBase);
    CONTACT3.door(doorRig);
    updateApertures();
  }
  api.shatterDoor=function(o){
    if(o!==doorRig?.leafOwner || !doorState.building)return;
    opened.add(doorState.building.id);
    doorState.k=doorState.target=1;
    showLobby(doorState.building);
    poseDoor();
  };
  function forgetDoor(){
    doorState.followers=null;
    discardLobby();
    releasePreview();
    Object.assign(doorState,{k:0,target:0,near:false,building:null,entrance:null,opening:null,breaches:[]});
    if(doorRig){
      doorRig.group.visible=false;
      doorRig.leafOwner=null;
      CONTACT3.door(doorRig);
    }
  }
  // The north and south arcades stay open. Crossing changes only the active
  // collision map. The same built lobby is retained on both sides of the sill.
  function bayPassage(){
    if(ride||climb||G.floor||G.inPipe||rat.deck||BAYRAIL.active())return;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(rat.bayTunnel){
      if(!newBayRoads.project(x,z)){rat.bayTunnel=false;return;}
      if(x>613&&x<614&&Math.abs(z-241)<2.5&&!CITYBREACH.ruined('xinwancheng')){
        rat.bayTunnel=false;
        api.enterBuilding('xinwancheng',1,{passage:true});
      }
    }else if(current?.plan.newBay&&current.level===1&&x<613&&x>612&&Math.abs(z-241)<2.5){
      api.leaveBuilding({curb:true});rat.bayTunnel=true;
    }
  }
  function bayDoor(){
    const inside=current?.plan.newBay;
    if(rat.bayTunnel||ride||climb||G.floor||G.inPipe||rat.deck||BAYRAIL.active()||G.inBuilding&&(!inside||current.level!==2))return false;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!inside&&(x<578||x>661||z<193||z>249))return false;
    const b=findBuilding('xinwancheng');
    if(!b||CITYBREACH.ruined(b.id))return false;
    const gates=[...CITYBREACH.entrances(b.id)];
    for(const porch of newBayArcades)gates.push(...porch.openings);
    if(!inside&&!gates.some(h=>Math.hypot(x-h.cx,z-h.cz)<8))return false;
    if(doorState.building)forgetDoor();
    if(!inside&&!showLobby(b))return false;
    const threshold=()=>CONTACT3.threshold(current?.plan||preview?.plan,gates);
    threshold();
    const crossed=gates.some(h=>{
      const gap=doorGap(h);
      // Stepping sideways out of the station can land behind the north sill.
      const depth=h.nz===-1&&h.cz===203?1.7:.8;
      return Math.abs(doorSide(h))<.53&&(inside?gap>.001&&gap<.8:gap<-.001&&gap> -depth);
    });
    if(crossed){
      if(inside)api.leaveBuilding({walk:true});
      else api.enterBuilding(b.id,2,{walk:true});
      threshold();
    }
    return true;
  }
  function updateDoor(dt){
    if(bayDoor())return;
    if(!doorRig || !city)return;
    const d=doorState;
    // 首层仍在视野内时，保留大堂对街面外壳的开孔。提前清除开孔会让
    // 商场的橱窗背板重新盖住平台。通行时由 updateApertures 单独停用门槛。
    if(rat.bayTunnel || G.floor || G.inBuilding?.level || TIDE_FRAME.inside() || rat.deck || G.inPipe || BAYRAIL.active()){
      if(d.building||preview)forgetDoor();
      return;
    }
    let b=current?.building;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!b){
      // 贴门转身时仍跟随这副门，防止相邻两户轮流抢占入口。
      const hole=CITYBREACH.nearby(x,z);
      const keep=d.building && !CITYBREACH.ruined(d.building.id) &&
        Math.abs(doorGap(d.opening))<1.29 && Math.abs(doorSide(d.opening))<.96;
      if(keep)b=d.building;
      else if(hole && Math.hypot(x-hole.cx,z-hole.cz)<1.62)b=findBuilding(hole.id);
      else{
        const e=city.entrancesNear(rat.x,rat.y,16*TILE)?.find(e=>e.buildingId!==TIDE_SITE.terminal.id&&!CITYBREACH.ruined(e.buildingId));
        if(e)b=e.building||findBuilding(e.buildingId);
        if(hole && (!b || Math.hypot(x-hole.cx,z-hole.cz)<Math.hypot(x-b.entrance.x-.5,z-b.entrance.y-.5)))
          b=findBuilding(hole.id);
      }
    }
    if(!b || b.airport || b.marina || b.newBay || CITYBREACH.ruined(b.id)){
      if(d.building||preview)forgetDoor();
      return;
    }
    if(d.building!==b){
      if(d.building && !doorRig.leafOwner?.broken)opened.delete(d.building.id);
      forgetDoor();
      placeDoor(b);
    }
    const gap=doorGap(d.opening),side=doorSide(d.opening);
    const dist=Math.hypot(gap,side);
    d.near=dist<1.82 && Math.abs(side)<1.07;
    if(!G.inBuilding && dist>5.25 && !doorRig.leafOwner.broken){
      opened.delete(b.id);d.target=0;
    }
    if(doorRig.leafOwner.broken)d.target=1;
    // 防夹：玻璃滑门不能在鼠身或尾部穿过门线时合拢。
    if(d.k>.31 && !d.target && Math.abs(gap)<.67 && Math.abs(side)<.83){
      d.target=1;opened.add(b.id);
    }
    const openSpeed=doorRig.mode==='roller'?2.65:doorRig.mode==='swing1'?3.65:3.35;
    d.k=clamp(d.k+dt*(d.target?openSpeed:-2.62),0,1);
    const breachRange=preview?.building===b?7.5:6.0;
    const needsView=G.inBuilding || d.k>0 && dist<6 ||
      CITYBREACH.entrances(b.id).some(h=>Math.hypot(x-h.cx,z-h.cz)<breachRange);
    if(needsView)showLobby(b);
    else if(preview)releasePreview(d.k===0 && dist<=5.25);
    else if(dist<(b.complex?16:13) && gap>-.6)prepareLobby(b,false);
    else if(staged && dist>17.5)discardLobby();
    if(preview)preview.built.update(dt);
    doorRig.group.visible=dist<7.9 || !!G.inBuilding || preview?.building===b;
    poseDoor();
  }
  api.doorTarget=function(){
    const d=doorState,b=d.building;
    if(!b || !d.near || !doorRig?.group.visible || doorRig.leafOwner?.broken ||
       G.floor || rat.deck || G.inPipe || BAYRAIL.active() || ride || climb ||
       G.inBuilding && (G.inBuilding.id!==b.id || G.inBuilding.level) || CITYBREACH.ruined(b.id))return null;
    const h=d.opening,gap=doorGap(h);
    if(Math.abs(gap)>1.82||Math.abs(doorSide(h))>1.07||d.target&&Math.abs(gap)<.69)return null;
    const facing=Math.cos(rat.ang)*h.nx+Math.sin(rat.ang)*h.nz;
    if(G.inBuilding && (d.target || Math.abs(gap)>.75) && facing<.28)return null;
    // 对准关闭的门时，路人经过门口不应抢走开门键。背向门或已开门仍按距离选择。
    // 视线检测落在玩家这一侧的拉手前，避免玻璃门板本身挡住目标。
    const offset=clamp(gap,-.31,.31),lateral=clamp(doorSide(h),-.34,.34);
    return {kind:G.inBuilding?'exit':'building',ref:{building:b},x:h.cx*TILE,y:h.cz*TILE,
      doorFocus:!d.target && (G.inBuilding?facing:-facing)>.42,
      handle:{x:(h.cx+h.nx*offset+h.nz*lateral)*TILE,y:(h.cz+h.nz*offset-h.nx*lateral)*TILE},
      r:34,label:b.name||'街屋',verb:d.target?'关门':'开门',
      hint:d.target?'门已打开，直接走过门槛':'门开后可自由进出'};
  };
  function toggleDoor(t){
    const focus=api.doorTarget();
    if(!focus || t.ref?.building?.id!==focus.ref.building.id || t.kind!==focus.kind)return false;
    const b=focus.ref.building,d=doorState;
    if(!d.target){
      if(!showLobby(b))return false;
      if(d.opening && d.k<.05)doorRig.swingSign=doorGap(d.opening)>=0?1:-1;
      opened.add(b.id);d.target=1;
    }else{opened.delete(b.id);d.target=0;}
    AU.playEvent('door',Object.assign(auXY(),{style:doorRig?.style||'glass_auto',open:!!d.target}));
    return true;
  }
  api.openLobbyDoor=function(){
    if(!G.inBuilding || G.inBuilding.level || ride || climb || !doorState.building)return false;
    const wasShut=!doorState.target;
    opened.add(doorState.building.id);doorState.target=1;
    return wasShut;
  };
  // 门两边共享世界坐标。跟在身后的猫自己走过门槛后才交给另一侧。
  function followThroughDoor(dt){
    const d=doorState,t=d.followers;
    if(!t || !dt)return;
    const {h,from,sign}=t;
    if((h.main && d.k<.43) || ride || climb || from===G.cats || !current && !preview){
      d.followers=null;return;
    }
    for(const c of t.cats){
      const i=from.indexOf(c);
      if(i<0 || !CITYCATS.chasing(c))continue;
      const dx=(h.cx+sign*h.nx*.25)*TILE-c.x,dy=(h.cz+sign*h.nz*.25)*TILE-c.y;
      const k=Math.min(1,c.def.speed*dt/(Math.hypot(dx,dy)||1));
      c.ang=Math.atan2(dy,dx);
      CONTACT3.move(c,dx*k,dy*k,13);
      c.safeX=c.x;c.safeY=c.y;
      if(sign*doorGap(h,c.x/TILE,c.y/TILE)<=0)continue;
      from.splice(i,1);
      CITYCATS.arrive(c);
    }
    if((t.left-=dt)<=0)d.followers=null;
  }
  function tryCross(){
    const d=doorState,b=d.building;
    if(!b || ride || climb || G.inBuilding?.level || !preview && !current || CITYBREACH.ruined(b.id))return;
    const inside=!!G.inBuilding;
    function crossed(h){
      const gap=doorGap(h);
      return Math.abs(doorSide(h))<.51 && (inside?gap>.002 && gap<.9:gap<-.002 && gap>-.9);
    }
    const h=d.k>=.43 && crossed(d.opening)?d.opening:d.breaches.find(crossed);
    if(!h)return;
    if(G.pursuit){
      const cats=G.cats.filter(c=>CITYCATS.chasing(c) &&
        Math.abs(doorGap(h,c.x/TILE,c.y/TILE))<.84 && Math.abs(doorSide(h,c.x/TILE,c.y/TILE))<.43 &&
        CITYCATS.direct(c,h.cx*TILE,h.cz*TILE));
      d.followers=cats.length?{cats,h,from:G.cats,sign:inside?1:-1,left:1}:null;
    }
    if(inside)api.leaveBuilding({walk:true});
    else api.enterBuilding(b.id,0,{walk:true});
  }

  /* ---------- 可交互内容 ---------- */
  function removeCitySources(){
    if (!current || !current.citySources) return;
    for (const src of current.citySources){
      const i = (typeof SOURCES !== 'undefined') ? SOURCES.indexOf(src) : -1;
      if (i >= 0) SOURCES.splice(i, 1);
    }
    current.citySources = [];
  }

  function installCitySources(plan, building, level){
    if (!current || !plan || !plan.objs) return;
    const key = building.id+':'+level;
    if (floorSources.has(key)){
      current.citySources=floorSources.get(key).filter(s=>!CITYDAMAGE.destroyed(s.wreckKey));
      SOURCES.push(...current.citySources);
      return;
    }
    const list = [];
    let n = 0;
    for (const o of plan.objs){
      if(o.broken||plan.bayPoints?.some(a=>a.key&&a.object===o))continue;
      if(plan.work && ['server','tank','rack'].includes(o.kind))continue;
      const m = (o.store && SHOP_SRC_KINDS[o.kind]) || CITY_SRC_KINDS[o.kind];
      if (!m) continue;
      if (n++ >= 18) break;
      const x = (o.centerX ?? o.x + Math.max(1, o.w || 1) / 2) * TILE;
      const y = (o.centerZ ?? o.y + Math.max(1, o.h || 1) / 2) * TILE;
      const src = {
        key: 'city-' + (building.id || 'b') + '-' + level + '-' + o.kind + '-' + n,
        store: o.store, label: o.store ? o.store+' · '+m.label : m.label,
        floor: 0,
        tx: Math.floor(x / TILE), ty: Math.floor(y / TILE),
        x: x, y: y,
        stock: m.stock,
        per: m.loot.slice(),
        loot: m.loot.slice(),
        searchTime: 0.55,
        noise: m.noise,
        open: 0, searching: 0,
        city: true, buildingId: building.id, level: level, wreckKey:o.wreckKey,
        box:window.CONTACT3?.sourceBox(o) || { x0:o.x*TILE, y0:o.y*TILE, x1:(o.x+(o.w||1))*TILE, y1:(o.y+(o.h||1))*TILE }
      };
      list.push(src);
    }
    if (typeof SOURCES !== 'undefined'){
      for (const src of list) SOURCES.push(src);
    }
    floorSources.set(key,list);
    current.citySources = list;
  }

  function buildStreetSources(){
    if (streetSources.length) return;
    if (typeof CP3 === 'undefined' || !CP3._debug || !CP3._debug.items) return;
    // 街具中心用于高亮，可接近的位置由摆放时的占地和朝向决定。
    // 对有明确动作的物件全部登记，货场里的成堆货箱每堆保留一个翻找点。
    const anchors=CP3.interactables();
    const positions=anchors.filter(a=>STREET_SRC_KINDS[a.type]);
    // 公园和车站的桶按材质合批，直接用成品模型的边界选取和寻路。
    for(const owner of CITYPARTS.searchable){
      const b=owner.box,x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2;
      positions.push({owner,id:owner.type+'-'+x+','+z,type:owner.sourceKind,
        x,z,cx:x,cz:z,width:b.x1-b.x0,depth:b.z1-b.z0});
    }
    const cargo=new Set();
    for(const it of CP3._debug.items){
      if(!['crate','barrel','container'].includes(it.type))continue;
      const key=it.type+'|'+Math.floor(it.x/5)+','+Math.floor(it.z/5);
      if(cargo.has(key))continue;
      const turn=Math.abs(Math.cos(it.rot||0))<.5;
      const hx=(turn?it.fd:it.fw)/2, hz=(turn?it.fw:it.fd)/2;
      for(const [u,v] of [[hx+.5,0],[0,hz+.5],[-hx-.5,0],[0,-hz-.5]]){
        const x=it.x+u,z=it.z+v;
        const cell=(city._ground[Math.floor(z)]||[])[Math.floor(x)];
        if(!['y','c','g','z','a'].includes(cell))continue;
        positions.push({owner:it,id:key,type:it.type,x,z,cx:it.x,cz:it.z,width:it.fw,depth:it.fd,rot:it.rot});
        cargo.add(key);
        break;
      }
    }
    for(const it of positions){
      const m=it.owner?.marketStock||STREET_SRC_KINDS[it.type];
      const turn=Math.abs(Math.cos(it.rot||0))<.5;
      const hx=(turn?it.depth:it.width)/2, hz=(turn?it.width:it.depth)/2;
      streetSources.push({
        key:'street-'+it.id, owner:it.owner, label:m.label, floor:0,
        tx:Math.floor(it.x),ty:Math.floor(it.z), x:it.x*TILE,y:it.z*TILE,
        box:{x0:(it.cx-hx)*TILE,y0:(it.cz-hz)*TILE,x1:(it.cx+hx)*TILE,y1:(it.cz+hz)*TILE},
        capacity:m.stock, stock:m.stock, per:m.loot.slice(), loot:m.loot.slice(),
        searchTime:.5, noise:m.noise, open:0, searching:0, city:true
      });
    }
    ensureStreetSources();
  }

  function ensureStreetSources(){
    if (typeof SOURCES === 'undefined') return;
    const savedSources=new Set(SOURCES);
    for (const src of streetSources){
      if (src.owner?.broken || savedSources.has(src)) continue;
      src.stock=src.capacity; src.loot=src.per.slice(); src.open=src.searching=0;
      SOURCES.push(src);
    }
  }

  function pitchY(){return current?.building?.floorHeight||FLOOR_H;}
  function floorAt(level){
    if(!current?.plan.newBay)return (level-(current?.building.streetLevel||0))*pitchY();
    // Tail joints and following cats sample fractional storeys on a flight.
    const floors=current.building.floors,lo=Math.floor(level),hi=Math.ceil(level);
    return floors[lo].y+(floors[hi].y-floors[lo].y)*(level-lo);
  }
  function floorLabel(level){return current?.building.newBay?current.building.floors[level]?.label:(level+1)+'F';}
  function currentFloorY(){
    return current ? floorAt(current.level) : 0;
  }

  api.floorBaseY = function(){
    return ride && ride.phase==='move'?ride.y:currentFloorY()+climbLift;
  };

  // 统一按世界坐标查实铺路面。街边留空和草地都不能凭地块字母抬高。
  api.groundYAt = function(px, py){
    if(px===rat.x && py===rat.y && TIDE_FERRY.riding())return TIDE_FERRY.height();
    if(rat.deck && px===rat.x && py===rat.y)return rat.deck.y;
    if(typeof BAYRAIL!=='undefined' && BAYRAIL.active() && px===rat.x && py===rat.y)return BAYRAIL.height();
    if (G.inBuilding) return 0;
    if(typeof SITE3!=='undefined' && city?.worksite?.contains(px/TILE,py/TILE,2.1)){
      const y=SITE3.ground(px,py);
      if(y!=null)return y;
    }
    const x=px/TILE,z=py/TILE;
    if(rat.bayTunnel||x>544&&x<675&&z>142&&z<269){
      const road=newBayRoads.ground(x,z,rat.bayTunnel&&px===rat.x&&py===rat.y);
      if(road!=null)return road;
    }
    const y=city?.walkHeightAt?.(x,z);
    const tread=typeof TIDE_ISLES!=='undefined'?TIDE_ISLES.ground(x,z):null;
    if(tread!=null)return Math.max(y??tread,tread);
    if(y!=null)return y;
    return x>=0&&z>=0&&x<99&&z<94?0:.013;
  };
  api.ratGroundY = function(){
    if (G.inBuilding) return 0;
    return api.groundYAt(rat.x, rat.y);
  };

  function addInteriorGroup(building, level, plan, built){
    makeIndoorRoot();
    if (built && built.group && !built.group.parent) {
      indoorRoot.add(built.group);
      built.group.updateMatrixWorld(true);
      built.group.matrixWorldNeedsUpdate = true;
    }
    if (built && built.group) built.group.visible = true;
    return built;
  }

  function buildElevator(building, plan){
    if (elevatorRig) {
      try { elevatorRig.dispose(); } catch (e){}
      elevatorRig = null;
    }
    if (!plan?.elevator || typeof CI3 === 'undefined' || !CI3.buildElevatorRig) return;
    try {
      const rig = CI3.buildElevatorRig(scene, building, plan);
      if (rig && rig.group){
        if (!rig.group.parent) indoorRoot.add(rig.group);
        rig.group.visible = false;
        elevatorRig = rig;
      }
    } catch (e){ warn('电梯轿厢构建失败', e); }
  }

  function applyFloorState(building, level, plan, grid, built, opts){
    const old = current;
    if(root)TIDE_FRAME.street(root,!!building.airport);
    removeCitySources();
    if (old && old.built && old.built !== built) cacheRoom(old.building, old.level, old.plan, old.built, old.grid);
    MAP[0] = {
      grid: (grid && grid.grid) ? grid.grid : grid,
      objs: (plan && plan.objs) || [],
      free: (grid && grid.free) ? grid.free : []
    };
    G.floor = 0;
    G.inBuilding = {
      id: building.id,
      level: level,
      building: building,
      entrance: building.entrance,
      riding: !!(opts && opts.riding)
    };
    current = {
      building: building,
      level: level,
      plan: plan,
      grid: grid,
      built: built || null,
      citySources: []
    };
    window.CONTACT3?.setRoom(plan);
    if(!ride)parkLift();
    installCitySources(plan, building, level);
    if (built && built.group) built.group.visible = true;
    if (built && built.setVisible) { try { built.setVisible(true); } catch (e){} }
    // 旧层已经释放，灯光数保持不变，沿用相同的材质着色程序。
    const model=built?.group?.userData;
    for (const light of model?.lights || []) light.visible = true;
    if (model?.gallery) model.gallery.group.visible=true;
    api.mode = 'indoor';
    api.baseY = floorAt(level);

    if(!opts?.walk){
      const sp=opts?.spawn || grid?.spawn || plan?.spawn || grid;
      rat.x=sp.x;rat.y=sp.y;rat.vx=rat.vy=0;
      if(level===0 && !opts?.riding)
        rat.ang=({N:Math.PI/2,S:-Math.PI/2,W:0,E:Math.PI})[building.entrance.dir] ?? rat.ang;
      rat.path=[];
    }
    if(typeof CITYPLAY!=='undefined') CITYPLAY.enter(building,level,plan);

    if (typeof C3 !== 'undefined'){
      try {
        C3.setIndoor(true);
        C3.setCityOccluders([]);
        C3.setOccluders([built && built.group], [built && built.group]);
        if(!opts?.walk)C3.snap();
      } catch (e){}
    }
    if (typeof W3 !== 'undefined' && W3.setVisible) { try { W3.setVisible(false); } catch (e){} }
    if (typeof CBAY!=='undefined') CBAY.setIndoor(level?building.id:null);
    if (typeof CB3 !== 'undefined' && CB3.setIndoor) { try { CB3.setIndoor(level?building.id:null); } catch (e){} }
    if (uiMounted && typeof CITYUI !== 'undefined'){
      try {
        CITYUI.setIndoor({ building: building, level: level, plan: plan });
        CITYUI.setVisible(true);
      } catch (e){}
    }
  }

  function showInterior(building, level, plan, grid, opts){
    let built = null;
    if (typeof CI3 !== 'undefined' && CI3.build){
      try { built = CI3.build(scene, building, level, plan); }
      catch (e){ warn('室内构建失败，退回简易房间', e); }
    }
    if (!built) built = fallbackRoom(building, level, plan);
    addInteriorGroup(building, level, plan, built);
    showOutdoorGroups(false);
    applyFloorState(building, level, plan, grid, built, opts);
    return built;
  }

  /* 填充物遮挡：CG3/CW3/CWATER 的体块也要进镜头碰撞。
     它们按 32×32 分块合并，一块通常 5-20 个 mesh；只取玩家 40 格内的块，
     按包围盒高度过滤掉纯地贴（h<1），否则镜头会被一张地面薄片顶住。 */
  const fillOccBox = new WeakMap();
  function fillOccludersNear(px, pz, r){
    const out = [];
    const r2 = r * r;
    ['green', 'works', 'water'].forEach(function (k) {
      const g = groups[k];
      if (!g || !g.children) return;
      for (let i = 0; i < g.children.length; i++){
        const ch = g.children[i];
        if (!ch || ch.visible === false) continue;
        let c = fillOccBox.get(ch);
        if (c === undefined){
          try {
            const box = new THREE.Box3().setFromObject(ch);
            c = isFinite(box.min.x)
              ? { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, h: box.max.y - box.min.y }
              : null;
          } catch (e){ c = null; }
          fillOccBox.set(ch, c);
        }
        if (!c || c.h < 1.0) continue;
        const dx = c.x - px, dz = c.z - pz;
        if (dx * dx + dz * dz > r2) continue;
        out.push(ch);
      }
    });
    return out;
  }

  function showOutdoorGroups(show){
    /* 进楼不关城市：窗外要看到街道、车流和其他楼。 */
    if (root) root.visible = true;
    setIndoorVisible(!show);
  }

  api.enterBuilding = function(id, level, opts){
    if (typeof BAYRAIL!=='undefined' && BAYRAIL.active()) BAYRAIL.reset();
    if (!api.ready) return false;
    if (G.inBuilding) api.leaveBuilding();
    const b = findBuilding(id);
    if (!b || !b.floors || !b.floors.length || CITYBREACH.ruined(b.id)) return false;
    if(rat.stairway){disembark(rat.stairway);rat.stairway=null;}
    if(rat.deck?.roof)rat.deck=null;
    const walk=!!opts?.walk && level===(b.streetLevel||0) && preview?.building===b;
    if(!walk)forgetDoor();
    let lv = (level === undefined) ? (b.streetLevel||0) : (level | 0);
    lv = clamp(lv, 0, b.floors.length - 1);
    if (typeof CI3 === 'undefined' || !CI3.plan){
      warn('CI3 未就绪，无法进入建筑');
      return false;
    }
    const cached=(!opts?.curb && !walk)?takeCachedRoom(b,lv):null;
    let plan = null;
    try { plan = opts?.curb?.plan || (walk?preview.plan:cached?cached.plan:CITYDAMAGE.roomPlan(CI3.plan(b, lv))); } catch (e){ warn('plan 失败', e); }
    if (!plan){
      if(cached?.built)disposeBuilt(cached.built);
      return false;
    }

    const grid = (walk && preview?.grid) || (cached && cached.grid) || buildInteriorGrid(b, plan);
    if (!saved){
      saved = {
        map: MAP[0],
        floor: G.floor,
        x: rat.x,
        y: rat.y,
        ang: rat.ang
      };
    }
    // buildInteriorGrid 已经把 spawn 吸到最近的可行走格

    makeIndoorRoot();
    buildElevator(b, plan);

    api.mode = 'indoor';
    if(opts?.passage&&b.newBay){
      const built=cached?.built||CI3.build(scene,b,lv,plan);
      addInteriorGroup(b,lv,plan,built);
      setIndoorVisible(true);
      applyFloorState(b,lv,plan,grid,built,{walk:true});
    }else if(opts?.curb){
      const {built}=opts.curb;
      addInteriorGroup(b,lv,plan,built);
      setIndoorVisible(true);
      applyFloorState(b,lv,plan,grid,built,{walk:true});
    }else if(walk){
      const {built}=preview;
      preview=null;
      applyFloorState(b,lv,plan,grid,built,{walk:true});
      updateApertures();
    }else if(cached){
      CITYBREACH.applyRoom(plan);
      if(plan.marina&&(lv===0||lv===2)&&typeof TIDE_MARINA_FERRY!=='undefined')
        TIDE_MARINA_FERRY.attach(cached.built.group,plan);
      addInteriorGroup(b,lv,plan,cached.built);
      showOutdoorGroups(false);
      applyFloorState(b,lv,plan,grid,cached.built,{riding:false});
      if(!lv)updateDoor(0);
    }else{
      showInterior(b,lv,plan,grid,{riding:false});
      if(!lv)updateDoor(0);
    }
    api.ready = true;
    return true;
  };

  // 室内 2F+ 爆炸炸穿楼板或翻越碎裂中庭护栏时，安全跌落至下一层对应位置
  api.dropFloor = function(wx, wz){
    if (!G.inBuilding || !current || current.level <= 0 || ride || climb) return false;
    const b = current.building, to = current.level - 1;
    if (!b?.floors?.[to]) return false;
    let plan = null;
    try { plan = CITYDAMAGE.roomPlan(CI3.plan(b, to)); } catch (e){ return false; }
    if (!plan) return false;
    const grid = buildInteriorGrid(b, plan);
    showInterior(b, to, plan, grid, { riding: false });
    if (!to) updateDoor(0);
    const tx = Math.floor(wx), tz = Math.floor(wz);
    let best = null, bestD = Infinity;
    for (const f of MAP[0].free || []){
      const d = (f.x - tx) * (f.x - tx) + (f.y - tz) * (f.y - tz);
      if (d < bestD){ bestD = d; best = f; }
    }
    if (best){ rat.x = (best.x + .5) * TILE; rat.y = (best.y + .5) * TILE; }
    rat.vx *= .35; rat.vy *= .35;
    rat.inv = Math.max(rat.inv || 0, .9);
    rat.dazed = Math.max(rat.dazed || 0, .4);
    G.shake = Math.max(G.shake, .85); G.shakeT = .22;
    const baseY = api.floorBaseY();
    if (typeof WRECK3 !== 'undefined'){
      WRECK3.plume({x: rat.x / TILE, z: rat.y / TILE, base: baseY, y: baseY + .45, scope: b.id + ':' + to}, 'dust', 1.6, 1.8);
      WRECK3.scatter({x: rat.x / TILE, z: rat.y / TILE, base: baseY, y: baseY + .55, scope: b.id + ':' + to}, 'stone', 18, 1.35);
    }
    if (typeof addText === 'function') addText(rat.x, rat.y - 36, '砸穿楼板掉到 ' + (to + 1) + 'F！', '#ffd58a', 17);
    return true;
  };

  // Keep world position and downward velocity through each open gallery.
  // Only switch collision layers when the feet actually cross the slab.
  api.dropThroughAtrium=function(){
    if(!current?.plan.newBay||current.level<3||current.level>4||ride||climb||
       rat.jumpVy>0||rat.jumpY>.2||!newBayAtrium.contains(rat.x/TILE,rat.y/TILE))return false;
    const b=current.building,to=current.level-1,height=currentFloorY()+(rat.jumpY||0);
    const cached=takeCachedRoom(b,to);
    // The collision layer is keyed by the exact plan used by CI3.build.
    const plan=cached?.plan||CITYDAMAGE.roomPlan(CI3.plan(b,to));
    if(cached)CITYBREACH.applyRoom(plan);
    const grid=cached?.grid||buildInteriorGrid(b,plan),built=cached?.built||CI3.build(scene,b,to,plan);
    addInteriorGroup(b,to,plan,built);
    applyFloorState(b,to,plan,grid,built,{walk:true});
    rat.jumpY=height-currentFloorY()-(plan.surfaceY||0);
    rat.coyoteT=0;
    return true;
  };

  // 天台与街道使用同一平面坐标。只有越过矮墙且外侧有落脚空间时才切回街景。
  api.jumpOffRoof = function(){
    const p=current?.plan;
    if(p?.program!=='roof' || ride || climb || !saved || !(rat.jumpY>0))return false;
    const x=rat.x/TILE,z=rat.y/TILE,inset=p.meta.thinWalls?0:.5;
    const dx=x<p.x0+inset?-1:x>p.x1+1-inset?1:0;
    const dz=z<p.y0+inset?-1:z>p.y1+1-inset?1:0;
    if(!dx&&!dz)return false;
    const i=clamp(Math.floor(x),p.x0,p.x1),j=clamp(Math.floor(z),p.y0,p.y1);
    const panel=p.panels.get(i+','+j);
    const cell=saved.map.grid[j+dz]?.[i+dx];
    if(!panel?.parapet || !cell || BLOCK_CHARS.has(cell)){
      const margin=inset+.18+HERO3.active.body.reach;
      if(dx)rat.x=(dx<0?p.x0+margin:p.x1+1-margin)*TILE;
      if(dz)rat.y=(dz<0?p.y0+margin:p.y1+1-margin)*TILE;
      return false;
    }
    const height=api.floorBaseY()+rat.jumpY,speed=-(rat.jumpVy||0);
    api.leaveBuilding({curb:true});
    if(dx)rat.x=(i+dx+.5)*TILE;
    if(dz)rat.y=(j+dz+.5)*TILE;
    rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.coyoteT=rat.dashT=0;
    G.fall={height,speed};
    return true;
  };

  api.leaveBuilding = function(opts){
    if (!G.inBuilding && !current) return false;
    const leavingBuilding=current?.building;
    const walk=opts?.walk && current?.level===(leavingBuilding?.streetLevel||0) && !ride && !climb && !CITYBREACH.ruined(leavingBuilding.id);
    const exitAt = (current && current.building && current.building.entrance)
      ? { x: current.building.entrance.wx??(current.building.entrance.x+.5)*TILE,
          y: current.building.entrance.wz??(current.building.entrance.y+.5)*TILE }
      : null;
    removeCitySources();
    if (climb){
      for(const layer of climb.proxies||[])layer.visible=true;
      if(climb.preview)climb.preview.visible=true;
      if(current?.built?.group?.userData?.stairLabel)current.built.group.userData.stairLabel.visible=true;
    }
    if(walk){
      Casebook.outside(leavingBuilding);
      landingDoors(true);
      current.plan.aperture=0;
      preview={building:leavingBuilding,built:current.built,plan:current.plan};
    }else if(current?.built)cacheRoom(leavingBuilding,current.level,current.plan,current.built,current.grid);
    lift=null;
    if (ride?.built && ride.built!==current?.built) disposeBuilt(ride.built);
    if (climb?.built && climb.built!==current?.built) disposeBuilt(climb.built);
    climb=null;climbLift=0;
    current = null;
    ride = null;
    if (elevatorRig){
      try { elevatorRig.dispose(); } catch (e){}
      elevatorRig = null;
    }
    if (saved){
      MAP[0] = saved.map;
      if (!walk && !opts?.curb && !opts?.collapse && exitAt && isFinite(exitAt.x) && isFinite(exitAt.y)){
        rat.x = exitAt.x; rat.y = exitAt.y;
      } else if(!walk&&!opts?.curb&&!opts?.collapse){
        rat.x = saved.x; rat.y = saved.y;
      }
      if(!walk&&!opts?.curb&&!opts?.collapse)rat.ang=saved.ang;
      G.floor = saved.floor || 0;
    }
    if(typeof CITYPLAY!=='undefined') CITYPLAY.leave();
    G.inBuilding = null;
    window.CONTACT3?.setRoom(null);
    api.mode = 'outdoor';
    api.baseY = 0;
    saved = null;
    if(root)TIDE_FRAME.street(root,false);
    showOutdoorGroups(!walk);
    if (typeof W3 !== 'undefined' && W3.setVisible) { try { W3.setVisible(true); } catch (e){} }
    if (typeof CBAY!=='undefined') CBAY.setIndoor(null);
    if (typeof CB3 !== 'undefined' && CB3.setIndoor) { try { CB3.setIndoor(null); } catch (e){} }
    if(!walk){opened.delete(leavingBuilding?.id);forgetDoor();}
    else updateApertures();
    if (typeof C3 !== 'undefined'){
      try {
        C3.setIndoor(false);
        C3.setCityOccluders([]);
        C3.setOccluders([], []);
        if(!walk&&!opts?.curb&&!opts?.collapse)C3.snap();
      } catch (e){}
    }
    if (uiMounted && typeof CITYUI !== 'undefined'){
      try { CITYUI.setIndoor(null); CITYUI.setVisible(true); } catch (e){}
    }
    return true;
  };

  function landingDoors(visible){
    const doors=current?.built?.group?.getObjectByName('ci3:lift-shell');
    if(doors)doors.visible=visible;
  }

  function easeInOut(k){ return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }

  // 换层时，轿厢和楼梯上的实体独立于两端房间。轿厢内的污迹随轿底升降。
  const passagePiles=new Map();
  api.transitPiles=function(){
    if(rat.stairway)return passagePiles.get(rat.stairway.s.o)||[];
    if(!current)return [];
    const list=passagePiles.get(current.building.id);
    if(!list)return [];
    if(climb)return list.filter(p=>!p.lift && p.storey===Math.min(climb.from,climb.to));
    const present=!!ride || lift?.level===current.level;
    const result=list.filter(p=>p.lift?present:!ride &&
      (p.storey===current.level || p.storey===current.level-1));
    for(const p of result)if(p.lift)p.deckY=api.floorBaseY()+.025;
    return result;
  };
  api.onCarFloor=()=>!!lift && !climb && lift.level===current.level &&
    Math.abs(rat.x/TILE-current.plan.lift.x)<current.plan.lift.inner &&
    rat.y/TILE>current.plan.lift.rear && rat.y/TILE<current.plan.lift.door;
  api.dropInTransit=function(p){
    const id=rat.stairway?.s.o??current.building.id;
    if(!passagePiles.has(id))passagePiles.set(id,[]);
    const list=passagePiles.get(id);
    p.lift=!rat.stairway && !climb;
    p.storey=climb && Math.min(climb.from,climb.to);
    if(p.lift)p.deckY=api.floorBaseY()+.025;
    else if(rat.stairway){
      const {y,s}=rat.stairway;
      p.deckY=Math.ceil(y*s.steps/s.rise-.00001)*s.rise/s.steps+.01;
    }else{
      const step=climb.gallery ? .18 : Math.abs(floorAt(climb.to)-floorAt(climb.from))/(2*climb.s.count);
      p.deckY=Math.ceil(api.floorBaseY()/step-.00001)*step+.016;
    }
    Stains.prepare(p,'metal');
    Stains.park(p);
    list.push(p);
    if(list.length>POOP_MAX)Stains.resume(list.shift());
  };
  api.transitCats=()=> (ride || climb || rat.stairway)?.cats || [];
  // 关门时仍能看见出发层，换层后再随开门看见目标层。
  api.arrivalCats=()=>climb ? G.cats.concat(climb.residents) :
    ride && ride.phase!=='move' ? G.cats : [];
  api.landingCatY=c=>c.deckY ?? floorAt(climb?.residents.includes(c)?climb.to:current.level);
  function boarding(radius,filter){
    const cats=G.pursuit ? CITYCATS.take(radius,filter) : [];
    for(const c of cats){
      c.entry={x:c.x,y:c.y,delay:Math.hypot(c.x-rat.x,c.y-rat.y)/c.def.speed};
      c.deckY=api.floorBaseY();
    }
    return cats;
  }
  function follow(c,x,y,h,dt){
    const dx=x-c.x,dy=y-c.y;
    if(Math.hypot(dx,dy)>.01)c.ang=Math.atan2(dy,dx);
    c.vx=dx/(dt||1);c.vy=dy/(dt||1);
    c.x=x;c.y=y;c.deckY=h;
    c.stun=Math.max(0,c.stun-dt);c.slideT=Math.max(0,c.slideT-dt);
    if(c.stun || !dt || G3.catchState())return;
    for(const p of api.transitPiles()){
      if(p.grip<=0 || p.cool?.[c.idx]>G.t || Math.abs(p.deckY-h)>.31)continue;
      if(!Stains.contact(p,c,9,false))continue;
      startSlide(c,p,c.ang);c.stun=transitSlipTime(p);return;
    }
    c.state='chase';
    if(rat.inv<=0 && Math.abs((rat.stairway?.y??api.floorBaseY())-h)<.34 &&
        Math.hypot(x-rat.x,y-rat.y)<HERO3.catchRange(c,19))G3.catchCat(c);
  }
  function disembark(t){
    for(const c of t.cats){
      delete c.entry;c.floor=G.floor;
      unstick(c,13);CITYCATS.arrive(c);
    }
  }

  // 呼梯不接管玩家。只有轿厢停妥、门完全打开且全身已入内，才允许选层。
  function aperture(k){
    current.plan.aperture=k;
    elevatorRig.setDoor(k,true);
  }
  function parkLift(){
    const g=current.plan.lift;
    if(!elevatorRig || !g){lift=null;return;}
    const level=liftStops.get(current.building.id)??0;
    lift={level,phase:'closed',time:0};
    elevatorRig.group.visible=true;
    elevatorRig.setLevel(level);
    elevatorRig.setCarY(currentFloorY());
    landingDoors(false);
    aperture(0);
  }
  function inCar(){
    return !!lift && !climb && lift.level===current.level &&
      LANDING3.aboard(current.plan.lift,rat.x/TILE,rat.y/TILE,rat.ang,HERO3.active.body);
  }
  function canChoose(){
    return !ride && lift?.phase==='open' && current.plan.aperture===1 && inCar();
  }
  function byLift(){
    return !!lift && !climb && !ride && LANDING3.atDoor(current.plan.lift,rat.x/TILE,rat.y/TILE);
  }
  function callLift(){
    if(!lift || ride || climb)return false;
    if(lift.phase==='closed'){
      lift.time=0;
      lift.wait=.35+Math.min(2.65,Math.abs(lift.level-current.level)*.145);
      lift.phase=lift.level===current.level?'opening':'calling';
    }else if(lift.phase==='closing')lift.phase='opening';
    else if(lift.phase==='open')lift.time=0;
    return true;
  }
  api.callLift=function(button){
    if(!button || button.type!=='elevatorButton' || !current || button.broken ||
       !button.planKey?.startsWith(current.building.id+'|'+current.level+'|') ||
       Math.hypot(button.px-rat.x,button.py-rat.y)>72)return false;
    return callLift();
  };
  function tickLift(dt){
    if(lift.phase==='closed')return;
    const g=current.plan.lift;
    lift.time+=dt;
    if(lift.phase==='calling'){
      const t=Math.min(1,lift.time/lift.wait);
      const n=Math.round(lift.level+(current.level-lift.level)*easeInOut(t));
      if(elevatorRig.level!==n)elevatorRig.setLevel(n);
      if(t<1)return;
      lift.level=current.level;
      liftStops.set(current.building.id,current.level);
      lift.phase='opening';
    }
    if(lift.phase==='opening'){
      aperture(Math.min(1,current.plan.aperture+dt*1.95));
      if(current.plan.aperture===1){lift.phase='open';lift.time=0;}
      return;
    }
    // 有人站在门线或留在轿内就保持开启。已经关到一半也会回开。
    const beam=(p,r)=>Math.abs(p.x/TILE-g.x)<g.gap+r && p.y/TILE<g.front+r+.096 && p.y/TILE>g.back;
    const occupied=beam(rat,HERO3.active.body.reach) ||
      G.cats.some(c=>!c.dead && beam(c,.37)) || G.npcs.some(n=>!n.dead && beam(n,.22));
    if(occupied || CITYUI.isPickerOpen()){
      lift.time=0;
      if(lift.phase==='closing')lift.phase='opening';
    }else if(lift.phase==='open' && lift.time>(byLift()?5:1.45))lift.phase='closing';
    if(lift.phase==='closing'){
      aperture(Math.max(0,current.plan.aperture-dt*1.67));
      if(current.plan.aperture===0)lift.phase='closed';
    }
  }
  api.liftState=function(){
    return lift && {phase:ride?.phase||lift.phase,level:lift.level,open:current.plan.aperture,
      inside:inCar(),canChoose:canChoose(),near:byLift()};
  };
  // 门正在打开或角色跨在门线上时，避免按 E 误触墙后的容器或路过的住户。
  api.atLiftGate=function(){
    if(!lift || ride || climb || !['calling','opening','open'].includes(lift.phase))return false;
    const g=current.plan.lift;
    return Math.abs(rat.x/TILE-g.x)<g.gap+.06 && rat.y/TILE>g.back && rat.y/TILE<g.front+.65 &&
      !api.doorTarget()?.doorFocus;
  };
  api.liftTarget=function(){
    if(!lift || ride || climb)return null;
    const inside=canChoose();
    if(!inside && (!byLift() || !['closed','closing'].includes(lift.phase) || api.doorTarget()?.doorFocus))return null;
    const g=current.plan.lift;
    const label=inside?'选择楼层':lift.level===current.level?'打开电梯门':'呼叫电梯';
    return {kind:'elevator',label,ref:{building:current.building,plan:current.plan},
      x:inside?rat.x:g.x*TILE,y:inside?rat.y:(g.front+.34)*TILE,r:52,
      anchor:{x:g.x,z:inside?g.z:g.front,base:currentFloorY(),r:g.gap,h:1.33}};
  };
  api.useLift=function(){
    if(!lift || ride || climb)return false;
    if(!canChoose()){
      if(byLift())return callLift();
      UI3.toast('走到电梯前按 E 开门，走进轿厢后按 E 选层');
      return false;
    }
    if(!uiMounted || typeof CITYUI==='undefined')return false;
    const {building,level,plan}=current;
    G3.clearInput(true);
    rat.vx=rat.vy=rat.dashT=0;
    return CITYUI.showFloorPicker(building,level,lv=>{
      if(current?.plan!==plan)return;
      if(lv===building.floors.length)ROOFS3.visit(building);
      else api.enterFloor(lv);
    });
  };
  api.enterFloor=function(to){
    if(!G.inBuilding || !canChoose() || !Number.isInteger(to) || !current.building.floors[to])return false;
    if(to===current.level)return true;
    const {building,level}=current;
    let plan;
    try{plan=CITYDAMAGE.roomPlan(CI3.plan(building,to));}
    catch(e){warn('目标层 plan 失败',e);return false;}
    const e=plan?.elevator,g=current.plan.lift;
    if(!e || e.x!==g.x || e.y!==g.z || e.w!==current.plan.elevator.w || e.h!==current.plan.elevator.h)return false;
    G3.clearInput(true);
    rat.vx=rat.vy=rat.dashT=0;
    // 不把厅外的猫吸进来。只有追到门线的猫才可能随行。
    const cats=boarding(2.5,c=>c.y/TILE<g.front+.045 && c.y/TILE>g.rear &&
      Math.abs(c.x/TILE-g.x)<g.inner);
    ride={cats,from:level,to,t:0,phase:'close',y:currentFloorY(),fromY:currentFloorY(),
      toY:floorAt(to),duration:.56+Math.min(3.6,Math.abs(to-level)*.145),
      plan,grid:buildInteriorGrid(building,plan),built:null};
    G.inBuilding.riding=true;
    api.mode='riding';
    return true;
  };

  function prepareFloor(t){
    let built;
    try{built=CI3.build(scene,current.building,t.to,t.plan);}
    catch(e){warn('目标层构建失败',e);}
    if(!built)built=fallbackRoom(current.building,t.to,t.plan);
    addInteriorGroup(current.building,t.to,t.plan,built);
    t.built=built;
    return built;
  }
  function updateRide(dt){
    const rig=elevatorRig;
    ride.t+=dt;
    if(ride.phase==='close'){
      const k=Math.min(1,ride.t/.54);
      aperture(1-easeInOut(k));
      const g=current.plan.lift;
      for(const c of ride.cats){
        const z=Math.min(c.entry.y,(g.door-.39)*TILE);
        follow(c,c.x,c.entry.y+(z-c.entry.y)*Math.min(k*2,1),ride.y,dt);
      }
      if(k<1)return;
      prepareFloor(ride).group.visible=false;
      ride.phase='move';ride.t=0;
    }else if(ride.phase==='move'){
      const k=easeInOut(Math.min(1,ride.t/ride.duration));
      ride.y=ride.fromY+(ride.toY-ride.fromY)*k;
      rig.setCarY(ride.y);
      const number=current.plan.newBay?current.building.floors.reduce((n,f,i)=>Math.abs(f.y-ride.y)<Math.abs(floorAt(n)-ride.y)?i:n,0):Math.round(ride.y/pitchY())+(current.building.streetLevel||0);
      if(number!==rig.level)rig.setLevel(number);
      for(const c of ride.cats)follow(c,c.x,c.y,ride.y,dt);
      if(k<1)return;
      // 楼层更替只更新环境，保持玩家进厢时的偏移、朝向和镜头。
      applyFloorState(current.building,ride.to,ride.plan,ride.grid,ride.built,{riding:true,walk:true});
      api.mode='riding';
      lift.level=ride.to;
      liftStops.set(current.building.id,lift.level);
      landingDoors(false);
      ride.phase='open';ride.t=0;
    }else{
      const k=Math.min(1,ride.t/.51);
      aperture(easeInOut(k));
      for(const c of ride.cats)follow(c,c.x,c.y,ride.y,dt);
      if(k<1)return;
      lift.time=0;lift.phase='open';
      G.inBuilding.riding=false;
      api.mode='indoor';
      disembark(ride);
      ride=null;
    }
  }

  function findBuilding(id){
    if (!city || !city.buildings) return null;
    if (typeof id === 'object' && id) return id;
    if (typeof id === 'number') return city.buildings[id] || null;
    const s = String(id);
    const byId=city.getBuilding?.(s);
    if(byId)return byId;
    for (const b of city.allBuildings||city.buildings){
      if (b.id === s || b.name === s) return b;
    }
    return null;
  }

  function addGroup(name, fn){
    try {
      const g = fn(scene, city);
      if (g){
        groups[name] = g;
        root.add(g);
        // 这些层的变动只涉及可见性、材质、顶点或实例缓冲。
        // 门、电梯、列车、喷泉和船保留逐帧变换。
        if (name === 'roads' || name === 'works' || name === 'props' || name === 'buildings'){
          g.updateMatrixWorld(true);
          g.matrixWorldAutoUpdate = false;
        }
      }
    } catch (e){ warn(name + ' 构建失败', e); }
  }

  function prewarmInterior(){
    // r149 的 compile 会遍历隐藏网格，但只统计可见灯。空几何不参与绘制，
    // 这些常驻的材质引用让关门释放楼层时不用连带删除最后一份着色程序。
    const samples=new THREE.Group();
    samples.name='city20:door-materials';
    samples.visible=false;
    scene.add(samples);
    CITYBREACH.prepareMaterials(samples);
    // 样本只需相同的材质特征。楼层的碰撞、几何和招牌画布均可回收。
    const plain=new Map(),instanced=new Map(),sign=new THREE.Texture();
    sign.encoding=THREE.sRGBEncoding;
    function collect(o){
      if(!o.isMesh)return;
      const set=o.isInstancedMesh?instanced:plain;
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(set.has(mat))continue;
        const copy=mat.clone();
        copy.onBeforeCompile=mat.onBeforeCompile;
        copy.customProgramCacheKey=mat.customProgramCacheKey;
        if(copy.map?.isCanvasTexture)copy.map=sign;
        set.set(mat,copy);
      }
    }
    const buildings=city.buildings||[];
    const tower=buildings.find(b=>b.enterable!==false && b.floors?.length>2);
    const mall=buildings.find(b=>b.complex);
    const house=city.infill?.find(b=>b.w===3 && b.floors?.length>1);
    for(const [b,level] of [[tower,1],[tower,0],[mall,0],[house,0]]){
      if(!b)continue;
      let built;
      try{
        const plan=CITYDAMAGE.roomPlan(CI3.plan(b,level));
        built=CI3.build(scene,b,level,plan);
        built.group.traverse(collect);
      }catch(e){warn('室内预热失败',e);}
      finally{disposeBuilt(built);}
    }
    const geo=new THREE.BufferGeometry();
    samples.add(new THREE.Mesh(geo,[...plain.values()]),
      new THREE.InstancedMesh(geo,[...instanced.values()],1));
  }

  api.build = function(sc){
    if (api.ready) return true;
    scene = sc || (typeof R3 !== 'undefined' && R3.scene);
    if (!scene) return false;
    if (!city){
      city = (typeof CITY3D !== 'undefined') ? CITY3D : null;
    }
    if (!city){
      warn('CITY3D 不存在，城市层留空');
      api.ready = true;
      return false;
    }
    totalFloors=(city.allBuildings||city.buildings).reduce((n,b)=>n+b.floors.length,0);
    root = new THREE.Group();
    root.name = 'city20:outdoor';
    root.matrixAutoUpdate = false;
    scene.add(root);
    makeIndoorRoot();
    buildDoorRig();

    // 护栏开口和角色通行共用同一份桥面索引。
    if(typeof CITYDECK!=='undefined' && city.highways)CITYDECK.build(city);
    if(Tide.loading)__bridge(8,10);
    addGroup('roads', (s, c) => (typeof CR3 !== 'undefined' && CR3.build) ? CR3.build(s, c) : null);
    if(Tide.loading)__bridge(8,18);
    addGroup('buildings', (s, c) => (typeof CB3 !== 'undefined' && CB3.build) ? CB3.build(s, c) : null);
    if(Tide.loading)__bridge(8,35);
    addGroup('props', (s, c) => (typeof CP3 !== 'undefined' && CP3.build) ? CP3.build(s, c) : null);
    if(Tide.loading)__bridge(8,51);
    addGroup('water', (s, c) => (typeof CWATER !== 'undefined' && CWATER.build) ? CWATER.build(s, c) : null);
    if(Tide.loading)__bridge(8,56);
    addGroup('green', (s, c) => (typeof CG3 !== 'undefined' && CG3.build) ? CG3.build(s, c) : null);
    if(Tide.loading)__bridge(8,60);
    addGroup('works', (s, c) => (typeof CW3 !== 'undefined' && CW3.build) ? CW3.build(s, c) : null);
    if(Tide.loading)__bridge(8,68);
    addGroup('bay', (s, c) => typeof CBAY !== 'undefined' ? CBAY.build(s,c) : null);
    addGroup('terminal',TIDE_TERMINAL.build);
    addGroup('airfield',TIDE_AIRFIELD.build);
    addGroup('islands',TIDE_ISLES.build);
    addGroup('marina',TIDE_MARINA.build);
    addGroup('newBay',NEWBAY.build);
    addGroup('quay',TIDE_MARINA_FERRY.build);
    if(Tide.loading)__bridge(8,78);
    addGroup('life', (s, c) => (typeof CL3 !== 'undefined' && CL3.build) ? CL3.build(s, c) : null);
    if (typeof CITYACT !== 'undefined' && CITYACT.init){
      try { CITYACT.init(scene, city); } catch (e){ warn('CITYACT 初始化失败', e); }
    }
    // 远处桥面和侧壁由 CR3 的常驻网格补全，栏杆和标线随近景分块加载。
    if (typeof CR3 !== 'undefined' && CR3.setViewDistance){
      try { CR3.setViewDistance(66); } catch (e){}
    }
    if (typeof CG3 !== 'undefined' && CG3.setDetail){
      try { CG3.setDetail(46); } catch (e){}
    }
    if (typeof CW3 !== 'undefined' && CW3.setDetailRadius){
      try { CW3.setDetailRadius(72); } catch (e){}
    }
    if (typeof CR3 !== 'undefined' && CR3.setBridgeDistance){
      try { CR3.setBridgeDistance(172); } catch (e){}
    }
    CITYPARTS.commit();
    buildStreetSources();
    WRECK3.build(scene);
    TIDE_WRECKAGE.prepare(scene);
    CITYBREACH.build(scene);
    prewarmInterior();
    if(typeof CITYPLAY!=='undefined') CITYPLAY.register();

    if (typeof CITYUI !== 'undefined' && CITYUI.mount){
      try {
        CITYUI.mount(city);
        uiMounted = true;
        CITYUI.setVisible(false);
      } catch (e){ warn('CITYUI 挂载失败', e); }
    }

    api.ready = true;
    return true;
  };

  api.onStart = function(){
    if (uiMounted && typeof CITYUI !== 'undefined'){
      try { CITYUI.setVisible(true); } catch (e){}
    }
  };

  // The terminal has a second, airside stair. Select the shaft at the
  // threshold once, then retain that same flight through both turns.
  function flightAt(plan,x,z){
    if(climb)return climb.s;
    const a=plan.arrivalFlight;
    return a&&Math.abs(x-a.x)<a.half+1.5&&z>a.back-1&&z<a.front+2?a:plan.flight;
  }
  function overlapFlight(group,from,to,visible){
    const name=to>from?'ci3:stairs-down':'ci3:stairs-up';
    for(const suffix of ['',':arrivals']){
      const mesh=group.getObjectByName(name+suffix);
      if(mesh)mesh.visible=visible;
    }
  }
  api.passageHint=function(){
    if(!current)return OLDSTAIRS3.hint();
    const {plan,level}=current,x=rat.x/TILE,z=rat.y/TILE;
    if(ride){
      const dest=floorLabel(ride.to);
      if(ride.phase==='open')return dest+' 到达 · 正在开门';
      if(ride.phase==='close')return '正在关门 · 前往 '+dest;
      return (ride.to>ride.from?'↑ ':'↓ ')+floorLabel(elevatorRig.level)+'  ·  前往 '+dest;
    }
    if(climb?.gallery)return '中庭步梯 · '+floorLabel(climb.to);
    const s=flightAt(plan,x,z);
    if(climb){
      if(z<=s.turn-HERO3.active.body.waist)
        return '半层平台 · 横穿平台，沿另一侧折返';
      return (climb.to>level?'上楼':'下楼')+' · '+floorLabel(level)+' → '+floorLabel(climb.to);
    }
    if(s && z>s.front-.04 && z<s.front+.94 && Math.abs(x-s.x)<s.half+.15){
      if(s.arrivals)return level?'到达旅客 · 右侧下楼到行李提取厅':'到达单向出口 · 出发请走公共大厅';
      const up=level<plan.storeys-1;
      return '楼梯 · '+(up?'左侧上楼':'')+(up && level?'，':'')+(level?'右侧下楼':'');
    }
    const g=plan.lift;
    if(g && (byLift() || Math.abs(x-g.x)<g.inner && z>g.rear && z<g.front)){
      if(lift?.phase==='calling')return '已呼梯 · 电梯在 '+floorLabel(elevatorRig.level);
      if(lift?.phase==='opening')return '电梯开门中';
      if(lift?.phase==='open' && !canChoose())return '走进轿厢后按 E 选层';
    }
    return '';
  };
  // u 从敞开的楼梯口指向半层平台，v 横跨两跑。入口外也留出镜头过渡距离。
  api.passageView=function(x,z){
    if(!current)return null;
    const s=flightAt(current.plan,x,z);
    if(s && !ride && (!s.arrivals||current.level||climb)){
      const u=s.front-z,v=x-s.x;
      if(climb)return {s,u,v};
      if(u<=0 && u>-1.2 && Math.abs(v)<s.lane+.15 &&
          (v<0?current.level<current.plan.storeys-1:current.level>0))return {s,u,v,gap:-u};
    }
    const g=current.plan.lift;
    if(!g || x<g.left || x>g.right || z<g.rear || z>g.front+.84)return null;
    const out=Math.max(0,z-g.front),opening=current.plan.aperture;
    const edge=clamp((g.inner-Math.abs(x-g.x))/.14,0,1);
    const approach=out>0?opening*edge*(1-out/.84):1;
    if(approach<=0)return null;
    return {left:g.left,right:g.right,rear:g.rear,front:g.door,above:g.half<.6?1.24:1.68,
      opening:g.gap*opening,blend:approach*approach*(3-2*approach)};
  };
  api.stairHeading=function(p,yaw,prev){
    return climb&&!climb.gallery?LANDING3.heading(climb.s,p.x,p.z,yaw,prev,HERO3.active.body):yaw;
  };
  api.fitStairTurn=function(p,yaw){
    if(!climb)return;
    if(!climb.gallery)LANDING3.fitTurn(climb.s,p,yaw,HERO3.active.body);
    if(!current.plan.newBay)return;
    // Ease over the nosing instead of burying the forefeet in each riser.
    const n=climb.gallery?newBayGallery.steps:2*climb.s.count;
    const rise=climb.gallery?climb.rise:Math.abs(floorAt(climb.to)-floorAt(climb.from));
    const step=(climb.to>climb.from?climb.k:1-climb.k)*n;
    const t=step-Math.floor(step),ramp=clamp(t/.55,0,1);
    p.y+=(ramp*ramp*(3-2*ramp)-t)*rise/n;
  };
  api.stairSlope=function(x,z){
    if(climb?.gallery){
      const {toe,top}=newBayGallery;
      return climb.rise/(top-toe)*clamp(Math.min(z-toe,top-z)/.22,0,1);
    }
    if(!climb)return 0;
    const {s}=climb;
    const fading=clamp(Math.min(z-s.turn,s.front-z)/.121,0,1);
    return Math.sign(x-s.x)*fading*Math.abs(floorAt(climb.to)-floorAt(climb.from))*.5/s.run;
  };
  api.stairTail=function(p,r){
    if(!climb)return;
    if(climb.gallery){
      const {toe,top,steps,rail}=newBayGallery;
      const t=clamp((p.z-toe)/(top-toe),0,1);
      p.y=Math.max(p.y,climb.base+Math.ceil(t*steps-.00001)*climb.rise/steps+r+.008);
      if(t>0&&t<1)p.x=clamp(p.x,climb.axis-rail+.05+r,climb.axis+rail-.05-r);
      return;
    }
    const {s,from,to}=climb;
    p.x=clamp(p.x,s.x-s.lane+r,s.x+s.lane-r);
    p.z=Math.max(p.z,s.back+s.side+r);
    if(p.z>s.turn-r && rat.y/TILE>s.turn-r){
      p.x=rat.x/TILE<s.x?Math.min(p.x,s.x-s.center-r):Math.max(p.x,s.x+s.center+r);
    }
    const tick=2*s.count;
    const k=Math.ceil(LANDING3.height(s,p.x,p.z)*tick-.00001)/tick;
    p.y=Math.max(p.y,floorAt(Math.min(from,to)+k)+r+.018);
  };
  api.onStairs=()=>!!climb;
  api.stairPlan=()=>climb?.plan;
  api.climbFloor=function(to){
    if(!current || ride || climb || !G.inBuilding || !current.building.floors[to])return false;
    const s=flightAt(current.plan,rat.x/TILE,rat.y/TILE),from=current.level;
    if(s?.arrivals && !from)return false;
    if(!s || rat.vy>=0 || rat.y/TILE>s.front || rat.y/TILE<s.front-.061 ||
       to-from!==LANDING3.laneAt(s,rat.x/TILE,HERO3.active.body) || to===from)return false;
    let plan;
    try{plan=CITYDAMAGE.roomPlan(CI3.plan(current.building,to));}
    catch(e){warn('楼梯目标层 plan 失败',e);return false;}
    const shaft=s.arrivals?'arrivalStairs':'stairs';
    if(!plan?.[shaft] || plan[shaft].x!==s.x || plan[shaft].y!==current.plan[shaft].y)return false;
    const cats=boarding(2.7);
    // The destination has no built flight yet on a first visit. Compute
    // the lower run from the same pitch the renderer uses for descent.
    const flight=current.plan.newBay&&to<from?
      LANDING3.flight({...current.plan.stairs,rise:floorAt(from)-floorAt(to)}):s;
    climb={from,to,s:flight,plan,cats,k:0,grid:buildInteriorGrid(current.building,plan)};
    for(const c of cats)c.entry.travel=0;
    const group=prepareFloor(climb).group;
    const b=current.building;
    climb.residents=G.pursuit?CITYPLAY.previewCats(b,to,plan,()=>
      CITYCATS.preview(b,to,plan,climb.grid)):[];
    // 楼梯门楣的导视在出发层和到达层可能恰好贴住镜头，离开梯段后再显示。
    for(const layer of [group,current.built?.group]){
      if(layer?.userData.stairLabel)layer.userData.stairLabel.visible=false;
    }
    // 共享梯段只保留一份，两层共用出发层灯光，防止爬梯中重新编译着色器。
    overlapFlight(group,from,to,false);
    const previewName=to>from?'ci3:landing-preview':'ci3:lower-preview';
    climb.preview=current.built?.group?.getObjectByName(previewName);
    if(climb.preview)climb.preview.visible=false;
    for(const l of group.userData.lights||[])l.visible=false;
    const curGal=current.built?.group?.userData?.gallery;
    const dstGal=group.userData.gallery;
    climb.proxies=[];
    if(curGal){
      if(dstGal)dstGal.group.visible=false;
      for(const layer of [curGal.levels?.[to],curGal.slabs?.[to+1]]){
        if(layer && layer.visible){
          layer.visible=false;
          climb.proxies.push(layer);
        }
      }
    }
    G.inBuilding.riding=true;
    api.mode='climbing';
    rat.dashT=0;
    return true;
  };
  function leaveStairs(arrived){
    const t=climb;
    for(const layer of t.proxies||[])layer.visible=true;
    if(t.preview)t.preview.visible=true;
    const prevSign=current.built?.group?.userData?.stairLabel;
    if(prevSign)prevSign.visible=true;
    if(arrived){
      if(!t.gallery)overlapFlight(t.built.group,t.from,t.to,true);
      applyFloorState(current.building,t.to,t.plan,t.grid,t.built,{walk:true});
      auEmit('floor',{from:t.from,to:t.to});
    }else{
      disposeBuilt(t.built);
    }
    const sign=current.built?.group?.userData.stairLabel;
    if(sign)sign.visible=true;
    climb=null;climbLift=0;
    G.inBuilding.riding=false;
    api.mode='indoor';
    disembark(t);
  }
  // These two straight flights have open landings, unlike the return
  // stair in the service core. Both directions use the model's eight metre run.
  function galleryFlight(dt,input){
    const x=rat.x/TILE,z=rat.y/TILE,l=current.level;
    const {toe,top,offset,rail}=newBayGallery,center=newBayTree.x;
    const axis=center+Math.sign(x-center)*offset;
    const limit=rail-.055-HERO3.active.body.waist;
    if(!climb){
      if(l<2||l>4||Math.abs(x-axis)>limit||rat.jumpY>.04)return false;
      const up=z>=toe-.38&&z<=toe+.49&&input.y>0&&l<4;
      const down=z<=top+.38&&z>=top-.49&&input.y<0&&l>2;
      if(!up&&!down)return false;
      const to=l+(up?1:-1),b=current.building,plan=CITYDAMAGE.roomPlan(CI3.plan(b,to));
      const lower=Math.min(l,to),base=floorAt(lower)+(lower===2?.038:0);
      climb={gallery:true,residents:[],proxies:[],s:null,from:l,to,axis,plan,grid:buildInteriorGrid(b,plan),
        cats:[],k:0,base,rise:floorAt(lower+1)-base};
      // The opposite landing remains visible through the stair opening.
      const destination=prepareFloor(climb).group;
      for(const light of destination.userData.lights||[])light.visible=false;
      rat.dashT=0;
      G.inBuilding.riding=true;api.mode='climbing';
    }
    if(!climb.gallery)return false;
    const speed=(input.run?3.3:2.35)*dt/Math.max(1,Math.hypot(input.x,input.y));
    const next=z+input.y*speed;
    rat.x=clamp(x+input.x*speed,climb.axis-limit,climb.axis+limit)*TILE;
    rat.y=next*TILE;
    rat.vx=(rat.x-x*TILE)/dt;rat.vy=(next-z)*TILE/dt;
    const t=clamp((next-toe)/(top-toe),0,1);
    climb.k=climb.to>climb.from?t:1-t;
    climbLift=climb.base+climb.rise*t-floorAt(climb.from);
    if(next>=top&&input.y>0||next<=toe&&input.y<0)leaveStairs(climb.k>.5);
    return true;
  }
  function stepStairs(dx,dz){
    const {s,from,to}=climb;
    const p=LANDING3.walk(s,rat.x/TILE,rat.y/TILE,dx,dz,HERO3.active.body);
    rat.x=p.x*TILE;rat.y=p.z*TILE;
    const h=LANDING3.height(s,p.x,p.z);
    climb.k=to>from?h:1-h;
    climbLift=(floorAt(to)-floorAt(from))*climb.k;
    if(p.z>=s.front && dz>0)leaveStairs(climb.k>.5);
  }
  // 入口前的最后一步仍检查房间的墙、门和人物。将高速冲刺分段，不能从
  // 一侧穿过中间扶手，或一步冲过狭小楼梯口。松开方向就留在当前踏步。
  api.moveVertical=function(dt,input){
    if(!current)return false;
    if(ride || CITYUI.isPickerOpen()){
      rat.vx=rat.vy=rat.dashT=0;
      return true;
    }
    if(current.plan.newBay&&dt>0&&galleryFlight(dt,input))return true;
    const s=flightAt(current.plan,rat.x/TILE,rat.y/TILE);
    if(!s)return false;
    if(climb){
      rat.dashT=0;
      const v=Math.hypot(input.x,input.y);
      const grade=rat.y/TILE>s.turn?Math.abs(floorAt(climb.to)-floorAt(climb.from))*.5/s.run:0;
      const speed=(input.run?3.35:2.17)*CFG.stairSpeedScale/Math.max(1,v);
      const dx=input.x*speed,dz=input.y*speed/Math.hypot(1,grade);
      rat.vx=dx*TILE;rat.vy=dz*TILE;
      if(!v)return true;
      const parts=Math.max(1,Math.ceil(Math.hypot(dx,dz)*dt/.043));
      for(let i=0;i<parts && climb;i++)stepStairs(dx*dt/parts,dz*dt/parts);
      return true;
    }
    const x=rat.x/TILE,z=rat.y/TILE,dx=rat.vx*dt/TILE,dz=rat.vy*dt/TILE;
    if(dz>=0 || z+dz>s.front+.014 || z<s.front-.061 || Math.abs(x-s.x)>s.half+Math.abs(dx))return false;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.042));
    for(let i=0;i<steps;i++){
      const px=rat.x,pz=rat.y;
      CONTACT3.move(rat,dx*TILE/steps,dz*TILE/steps,11);
      if(rat.y/TILE>s.front || rat.y>=pz)continue;
      const lane=LANDING3.laneAt(s,rat.x/TILE,HERO3.active.body);
      if(!lane || !api.climbFloor(current.level+lane)){
        rat.x=px;rat.y=pz;
      }else stepStairs(0,0);
      break;
    }
    return true;
  };

  function updateClimb(dt){
    // 追击猫按路程追到同一踏步。玩家停下或折返时，猫也不会靠计时器换层。
    const {s,from,to,cats}=climb;
    const up=to>from,progress=LANDING3.progress(s,rat.x/TILE,rat.y/TILE);
    const length=2*(Math.hypot(s.run,Math.abs(floorAt(to)-floorAt(from))*.5)+s.mid+(s.turn-s.back)*.5);
    const first=LANDING3.onPath(s,up?0:1);
    for(const c of cats){
      const e=c.entry;
      const dist=Math.hypot(c.x-first.x*TILE,c.y-first.z*TILE);
      if(!e.travel && dist>1.5){
        const step=c.stun?0:Math.min(1,dt*c.def.speed/dist);
        follow(c,c.x+(first.x*TILE-c.x)*step,c.y+(first.z*TILE-c.y)*step,floorAt(from),dt);
        continue;
      }
      const pace=c.stun?0:c.def.speed*dt/(length*TILE);
      e.travel+=clamp((up?progress:1-progress)-e.travel,-pace,pace);
      const p=LANDING3.onPath(s,up?e.travel:1-e.travel);
      follow(c,p.x*TILE,p.z*TILE,floorAt(Math.min(from,to)+p.fraction),dt);
    }
  }

  api.footwayCats=function(){
    const cats=boarding(2.7);
    for(const c of cats)c.deckY=G.floor?FLOOR1_Y:0;
    return cats;
  };
  api.finishFootway=disembark;
  function followFootway(a,dt){
    const {s,u,v}=a;
    for(const c of a.cats){
      const e=c.entry;
      const span=c.stun?0:dt*c.def.speed/TILE;
      if(e.u==null){
        const start=a.from?s.run:0,p=OLDSTAIRS3.point(s,start,0);
        const d=Math.hypot(p.x-c.x/TILE,p.z-c.y/TILE);
        if(d>span){
          const t=span/d;
          follow(c,c.x+(p.x*TILE-c.x)*t,c.y+(p.z*TILE-c.y)*t,p.y,dt);
          continue;
        }
        e.u=start;e.v=0;
      }
      const speed=e.u>=s.run && u>=s.run?span:span/Math.hypot(1,s.rise/s.run);
      e.u+=clamp(u-e.u,-speed,speed);
      const offset=e.u>s.run+.19?v:clamp(v,-s.side+.17,s.side-.17);
      e.v+=clamp(offset-e.v,-span,span);
      const p=OLDSTAIRS3.point(s,e.u,e.v);
      follow(c,p.x*TILE,p.z*TILE,p.y,dt);
    }
  }
  api.updateVertical=function(dt){
    if(!dt)return;
    if(rat.stairway)return followFootway(rat.stairway,dt);
    if(!current)return;
    if(climb&&!climb.gallery)updateClimb(dt);
    else if(ride)updateRide(dt);
    else if(lift)tickLift(dt);
  };
  api.update = function(dt, opts){
    if (!api.ready) return;
    const _bp=typeof Tide!=='undefined'&&Tide.benchMode;
    let _bt=_bp?performance.now():0;
    CITYDAMAGE.update(dt);
    if(!opts?.verticalDone)api.updateVertical(dt);
    bayPassage();
    updateDoor(dt);
    followThroughDoor(dt);
    tryCross();
    if(_bp){const _n=performance.now();Tide.prof.add('c.dmg_door',_n-_bt);_bt=_n;}
    TIDE_AIRPORT.step(dt);
    TIDE_MARINA.step(dt);

    const previewing = typeof Tide !== 'undefined' && Tide.editorPreview && Tide.inspectionCamera;
    const camera = previewing ? Tide.inspectionCamera : ((typeof R3 !== 'undefined') ? R3.camera : null);
    const p = (typeof rat !== 'undefined') ? rat : { x: 0, y: 0 };
    const inT1 = !previewing && !!current?.plan.airport;
    const eye = inT1 && camera ? TIDE_FRAME.camera(camera.position) : camera?.position || { x: p.x / TILE, z: p.y / TILE };
    const streetXY = previewing ? [eye.x, eye.z] : (inT1 ? TIDE_FRAME.at(p.x / TILE, p.y / TILE) : [p.x / TILE, p.y / TILE]);
    TIDE_TERMINAL.update(eye, previewing ? null : current?.plan);
    TIDE_AIRFIELD.update(dt, eye, !previewing && !!G.inBuilding);
    if(groups.islands)TIDE_ISLES.draw(eye);
    TIDE_MARINA.update(eye);
    if(groups.newBay)groups.newBay.visible=(!G.inBuilding||current?.plan.newBay) &&
      Math.abs(eye.x-628)<360 && Math.abs(eye.z-215)<360;
    if(groups.newBay?.userData.mall)groups.newBay.userData.mall.visible=!CITYBREACH.ruined('xinwancheng');
    if(groups.quay)TIDE_MARINA_FERRY.update(dt,eye);
    if(_bp){const _n=performance.now();Tide.prof.add('c.air_marina',_n-_bt);_bt=_n;}
    const state = {
      player: { x:streetXY[0], z:streetXY[1] },
      // 角色留在南门。街区的可见范围要跟随冲击波镜头，不能改动角色坐标。
      wave: previewing || TIDE_DISTRICT.show(),
      rat: p,
      camera: camera,
      cameraYaw: (typeof C3 !== 'undefined') ? C3.yaw : 0,
      indoor: !!G.inBuilding,
      building: current ? current.building : null,
      level: current ? current.level : null,
      plan: current ? current.plan : null,
      paused: (typeof G !== 'undefined') ? !!G.paused : false,
      mode: api.mode,
      climb: climb ? { from: climb.from, to: climb.to, k: +climb.k.toFixed(3), y: +api.floorBaseY().toFixed(3) } : null
    };

    if(groups.bay && typeof CBAY!=='undefined'){
      CBAY.update(dt,state);
      showCarOnly(BAYRAIL.rideFrame());
    }
    if(_bp){const _n=performance.now();Tide.prof.add('c.cbay',_n-_bt);_bt=_n;}
    if (!G.inBuilding){
      if (groups.roads && typeof CR3 !== 'undefined' && CR3.update){
        try { CR3.update(dt, camera ? camera.position : null, state); } catch (e){}
      }
      if(_bp){const _n=performance.now();Tide.prof.add('c.cr3',_n-_bt);_bt=_n;}
      if (groups.buildings && typeof CB3 !== 'undefined' && CB3.update){
        try { CB3.update(dt, camera ? camera.position : null, state); } catch (e){}
      }
      if(_bp){const _n=performance.now();Tide.prof.add('c.cb3',_n-_bt);_bt=_n;}
      if (groups.props && typeof CP3 !== 'undefined' && CP3.update){
        try { CP3.update(dt, camera ? camera.position : null, state); } catch (e){}
      }
      if(_bp){const _n=performance.now();Tide.prof.add('c.cp3',_n-_bt);_bt=_n;}
      if (groups.life && typeof CL3 !== 'undefined' && CL3.update){
        const inOldHouse = !previewing && !rat.deck && !BAYRAIL.active() &&
          typeof W3 !== 'undefined' && W3.ceilingAt && Number.isFinite(W3.ceilingAt(p.x / TILE, p.y / TILE, G.floor));
        api._outLifeTick = (api._outLifeTick || 0) + 1;
        if (!inOldHouse || (api._outLifeTick & 1) === 1){
          try { CL3.update(inOldHouse ? dt * 2 : dt, camera, state); } catch (e){}
        }
      }
      if(_bp){const _n=performance.now();Tide.prof.add('c.cl3',_n-_bt);_bt=_n;}
      if (groups.water && typeof CWATER !== 'undefined' && CWATER.update){
        try { CWATER.update(dt, camera, state); } catch (e){}
      }
      if (groups.green && typeof CG3 !== 'undefined' && CG3.update){
        try { CG3.update(dt, eye, state); } catch (e){}
      }
      if(_bp){const _n=performance.now();Tide.prof.add('c.water_green',_n-_bt);_bt=_n;}
      if (groups.works && typeof CW3 !== 'undefined' && CW3.update){
        try { CW3.update(dt, camera, state); } catch (e){}
      }
      if (typeof CITYACT !== 'undefined' && CITYACT.update){
        try { CITYACT.update(dt, { player: { x: p.x, y: p.y }, indoor: false, mode: api.mode, level: null }); } catch (e){}
      }
      if (groups.buildings && typeof CB3 !== 'undefined' && CB3.occludersNear && typeof C3 !== 'undefined'){
        const now = (typeof G !== 'undefined') ? G.t : 0;
        if (now < lastOccluderT || now - lastOccluderT > 0.36){
          lastOccluderT = now;
          try {
            const list = (CB3.occludersNear(p.x / TILE, p.y / TILE, 46) || [])
              .concat(fillOccludersNear(p.x / TILE, p.y / TILE, 40));
            if(groups.terminal)list.push(...TIDE_TERMINAL.nearby());
            if (groups.bay && typeof CBAY !== 'undefined') list.push(...CBAY.occludersNear(p.x/TILE,p.y/TILE,16));
            if (C3.setCityOccluders) C3.setCityOccluders(list || []);
            /* 老城家具（furn0/furn1）的远距隐藏统一由 game3d.js 的 syncIndoorView() 控制，
               避免此处每 0.36s 覆写可见性造成二楼栏杆及阴影周期性闪烁。 */
          } catch (e){}
        }
      }
    } else {
      if (current && current.built && current.built.update){
        try { current.built.update(dt); } catch (e){}
      }
      if (elevatorRig && elevatorRig.update){
        try { elevatorRig.update(dt); } catch (e){}
      }
      /* 窗外仍然是一座活城市：用“室外”状态更新道路/建筑/街景/车流，
         但室内根组独立；当前建筑外壳由 CB3.setIndoor 隐藏。 */
      const outState = Object.assign({}, state, { indoor: false, mode: 'indoor-view' });
      if (groups.roads && typeof CR3 !== 'undefined' && CR3.update){
        try { CR3.update(dt, camera ? camera.position : null, outState); } catch (e){}
      }
      // Keep the same street detail on both sides of the open arcade.
      const arcade=current?.plan.newBay&&current.level===current.building.streetLevel;
      if(arcade&&groups.buildings)CB3.update(dt,eye,outState);
      if (groups.props && typeof CP3 !== 'undefined' && CP3.update){
        try { CP3.update(dt, camera ? camera.position : null, outState); } catch (e){}
      }
      if (groups.life && typeof CL3 !== 'undefined' && CL3.update){
        api._inLifeTick = (api._inLifeTick || 0) + 1;
        const fullGlass = !!(arcade || current?.plan?.airport || current?.plan?.marina ||
          (current?.building && typeof CITYBREACH !== 'undefined' && CITYBREACH.entrances?.(current.building.id).length));
        if (fullGlass || (api._inLifeTick & 1) === 1){
          try { CL3.update(fullGlass ? dt : dt * 2, camera, outState); } catch (e){}
        }
      }
      if (groups.water && typeof CWATER !== 'undefined' && CWATER.update){
        try { CWATER.update(dt, camera, outState); } catch (e){}
      }
      if (groups.green && typeof CG3 !== 'undefined' && CG3.update){
        try { CG3.update(dt, eye, outState); } catch (e){}
      }
      if (groups.works && typeof CW3 !== 'undefined' && CW3.update){
        try { CW3.update(dt, camera, outState); } catch (e){}
      }
      if (typeof CITYACT !== 'undefined' && CITYACT.update){
        try { CITYACT.update(dt, { player: { x: p.x, y: p.y }, indoor: true, mode: api.mode, level: current ? current.level : null }); } catch (e){}
      }
    }

    if (uiMounted && typeof CITYUI !== 'undefined' && CITYUI.update){
      try { CITYUI.update(dt, state); } catch (e){}
    }
  };

  /* 天气系统每帧最后写入雾；这里再放宽一次，保证高楼可见但近处仍有夜雾 */
  api.applyAtmosphere = function(){
    if (!city) return;
    if (typeof R3 === 'undefined' || !R3.scene || !R3.camera) return;
    const indoor = !!G.inBuilding;
    const fog = R3.scene.fog;
    if (fog && typeof fog.density === 'number'){
      const obscured=THREE.MathUtils.smoothstep(G.weather?.fogDensity||0,.022,.065);
      const cap = indoor ? .0045 : .010+.015*obscured;
      if (fog.density > cap) fog.density = cap;
    }
    if (R3.camera.far < 460){
      R3.camera.far = 460;
      R3.camera.updateProjectionMatrix();
    }
  };

  api.interactables = function(){
    if (!api.ready || !city) return [];
    if (G.inBuilding && G.inBuilding.riding) return [];
    const p = (typeof rat !== 'undefined') ? rat : { x: 0, y: 0 };
    if (!G.inBuilding){
      /* 街头可交互物（CITYACT）：自动售货机、食摊、垃圾桶、井盖…… */
      if(rat.deck || typeof BAYRAIL!=='undefined' && BAYRAIL.active())return [];
      const transit=groups.bay && typeof BAYRAIL!=='undefined'?BAYRAIL.nearby(p):[];
      const door=api.doorTarget();
      if(door)transit.push(door);
      if(typeof SITE3!=='undefined')transit.push(...SITE3.nearby());
      if(typeof TIDE_DISTRICT!=='undefined')transit.push(...TIDE_DISTRICT.nearby());
      transit.push(...NEWBAY.nearby(null));
      transit.push(...TIDE_AIRPORT.nearby(null));
      const hall=TIDE_MARINA_FERRY.nearby();
      if(hall)transit.push(hall);
      if(typeof CITYPLAY!=='undefined') transit.push(...CITYPLAY.nearby());
      if (typeof CITYACT !== 'undefined'){
        if (CITYACT.pushNearbyOutdoor){
          try { return CITYACT.pushNearbyOutdoor(p.x, p.y, 540, transit); } catch (e){}
        } else if (CITYACT.listOutdoor){
          try { return transit.concat(CITYACT.listOutdoor().filter(t=>Math.abs(t.x-p.x)<540 && Math.abs(t.y-p.y)<540)); } catch (e){}
        }
      }
      return transit;
    }
    if (!current) return [];
    const plan = current.plan;
    const out = plan.newBay?NEWBAY.nearby(plan):plan.airport?TIDE_AIRPORT.nearby(plan):[];
    if(plan.newBay&&plan.level===2)out.push(...BAYRAIL.nearby(p));
    if(plan.marina){
      const desk=TIDE_MARINA_FERRY.nearby();
      if(desk)out.push(desk);
    }
    const liftAction=api.liftTarget();
    if(liftAction)out.push(liftAction);
    const door=api.doorTarget();
    if(door)out.push(door);
    /* 室内可翻的冰箱/货架/柜台/储物柜/机柜/行李…… */
    if (current.citySources){
      for (const src of current.citySources){
        if (src.stock <= 0) continue;
        if (Math.hypot(src.x - rat.x, src.y - rat.y) > 300) continue;
        out.push({
          kind: 'source', ref: src,
          x: src.x, y: src.y, r: 34,
          label:src.label
        });
      }
    }
    /* 室内可交互物（咖啡柜台 / 报刊架 / 充电宝 / 前台铃……） */
    if (typeof CITYACT !== 'undefined' && CITYACT.listIndoor){
      try {
        const extra = CITYACT.listIndoor(plan) || [];
        for (let i = 0; i < extra.length; i++) out.push(extra[i]);
      } catch (e){}
    }
    return out;
  };

  api.isVirtualTarget = function(t){
    return !!t && (t.kind === 'building' || t.kind === 'elevator' ||
      t.kind === 'exit' || t.kind === 'marinaService' || t.kind === 'station' || t.kind === 'street' || t.kind === 'cityact');
  };

  api.useTarget = function(t){
    if (!t) return false;
    if(t.kind==='marinaService'){
      const message=TIDE_MARINA_FERRY.use(t);
      if(message)UI3.toast(message,'info',4);
      return !!message;
    }
    if(t.ref?.newBay)return NEWBAY.use(t.ref.newBay);
    if(t.ref?.airport)return TIDE_AIRPORT.use(t.ref);
    if(t.kind==='street' && t.ref?.machine)return SITE3.operate(t.ref.machine);
    if(t.kind==='street' && t.ref?.column)return SITE3.smashColumn(t.ref.column);
    if(t.kind==='street' && t.ref?.plant)return TIDE_DISTRICT.use(t.ref);
    if(t.kind==='street' && typeof CITYPLAY!=='undefined')return CITYPLAY.use(t);
    if(t.kind==='station' && typeof BAYRAIL!=='undefined')return BAYRAIL.enter(t.ref);
    if (t.kind === 'cityact'){
      if (typeof CITYACT !== 'undefined' && CITYACT.use){
        try { return !!CITYACT.use(t); } catch (e){ return false; }
      }
      return false;
    }
    if(t.kind==='building' || t.kind==='exit')return toggleDoor(t);
    if(!G.inBuilding)return false;
    if(t.kind==='elevator' && t.ref?.plan===current?.plan)return api.useLift();
    return false;
  };

  api.goto = function(tx, tz){
    rat.bayTunnel=false;
    if(rat.stairway){disembark(rat.stairway);rat.stairway=null;}
    rat.deck=null;
    if(typeof SITE3!=='undefined')SITE3.clear(rat);
    if (typeof BAYRAIL!=='undefined') BAYRAIL.reset();
    if (G.inBuilding) api.leaveBuilding();
    let x = clamp(tx, city && city.fringe ? city.fringe.left+1 : 2, ((typeof COLS !== 'undefined' ? COLS : 495) - 3));
    let y = clamp(tz, city && city.fringe ? city.fringe.top+1 : 2, ((typeof ROWS !== 'undefined' ? ROWS : 376) - 3));
    let px = (x + 0.5) * TILE, py = (y + 0.5) * TILE;
    try {
      if (typeof isBlockedAt === 'function' && isBlockedAt(px, py, 10)){
        const sp = (typeof nearestFreeSpot === 'function') ? nearestFreeSpot(px, py, 0) : null;
        if (sp){ px = sp.x; py = sp.y; }
      }
    } catch (e){}
    rat.x = px; rat.y = py; rat.vx = 0; rat.vy = 0;
    climb = null; climbLift = 0;
    lastOccluderT=-9;
    try { if (typeof C3 !== 'undefined' && C3.snap) C3.snap(); } catch (e){}
    return true;
  };

  api.afterReset = function(){
    if(root)TIDE_FRAME.street(root,false);
    rat.deck=null;
    floorSources.clear();
    forgetDoor();opened.clear();clearRoomCache();
    if (typeof CITYUI !== 'undefined'){
      CITYUI.setIndoor(null);
      if (CITYUI.getWaypoint()) CITYUI.clearWaypoint();
    }
    if(typeof CITYACT!=='undefined') CITYACT.reset();
    showCarOnly(null);
    if (typeof BAYRAIL!=='undefined') BAYRAIL.reset(true);
    passagePiles.clear();
    lift=null;liftStops.clear();
    if (G.inBuilding || current){
      removeCitySources();
      if (current && current.built) disposeBuilt(current.built);
      if (ride?.built && ride.built!==current?.built) disposeBuilt(ride.built);
      if (climb?.built && climb.built!==current?.built) disposeBuilt(climb.built);
      climb=null;climbLift=0;
      window.CONTACT3?.setRoom(null);
      current = null;
      ride = null;
      if (elevatorRig){ try { elevatorRig.dispose(); } catch (e){} elevatorRig = null; }
      setIndoorVisible(false);
      // reset 里 buildGround 已经把 MAP.ground 换成新地图
      MAP[0] = (typeof MAP !== 'undefined' && MAP.ground) ? MAP.ground : MAP[0];
      G.inBuilding = null;
      saved = null;
      api.mode = 'outdoor';
      api.baseY = 0;
      if (root) root.visible = true;
      if (typeof W3 !== 'undefined' && W3.setVisible) { try { W3.setVisible(true); } catch (e){} }
      if (typeof CBAY!=='undefined') CBAY.setIndoor(null);
      if (typeof CB3 !== 'undefined' && CB3.setIndoor) { try { CB3.setIndoor(null); } catch (e){} }
    }
    CITYDAMAGE.reset();TIDE_AIRPORT.reset();TIDE_ISLES.reset();TIDE_MARINA.reset();G.newBay=null;

    ensureStreetSources();
  };

  api.listBuildings = function(){
    if (!city || !city.buildings) return [];
    return (city.allBuildings||city.buildings).map(b => ({
      id: b.id, name: b.name, kind: b.kind, district: b.district,
      floors: b.floors ? b.floors.length : 0,
      x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1,
      ruined:CITYBREACH.ruined(b.id), landmark: !!b.landmark, complex:!!b.complex, infill:!!b.infill, entrance:b.entrance && {...b.entrance}
    }));
  };

  api.state = function(){
    return {
      ready: api.ready,
      mode: api.mode,
      indoor: G.inBuilding ? {
        id: G.inBuilding.id,
        level: G.inBuilding.level,
        name: G.inBuilding.building ? G.inBuilding.building.name : '',
        riding: !!G.inBuilding.riding
      } : null,
      current: current ? {
        id: current.building.id,
        level: current.level,
        program: (current.plan && current.plan.program) ? current.plan.program : '',
        tenant: current.plan && current.plan.tenant ? current.plan.tenant : '',
        elevator: current.plan && current.plan.elevator ? current.plan.elevator : null
      } : null,
      baseY: api.baseY,
      buildings: city && city.buildings ? city.buildings.length : 0,
      totalBuildings: city?.allBuildings?.length || city?.buildings?.length || 0,
      allFloors: totalFloors,
      towers: city && city.buildings ? city.buildings.filter(b => b.kind === 'tower' || (b.floors && b.floors.length >= 12)).length : 0,
      floors: city && city.buildings ? city.buildings.reduce((n, b) => n + (b.floors ? b.floors.length : 0), 0) : 0,
      areaRatio: (typeof COLS !== 'undefined' && typeof ROWS !== 'undefined')
        ? +((COLS * ROWS) / (99 * 94)).toFixed(3) : null,
      drawCalls: (typeof R3 !== 'undefined' && R3.renderer && R3.renderer.info)
        ? R3.renderer.info.render.calls : 0,
      climb: climb ? { from: climb.from, to: climb.to, k: +climb.k.toFixed(3), y: +api.floorBaseY().toFixed(3) } : null
    };
  };

  api.debug = api.state;

  api.stats = function(){
    const s = api.state();
    const out = {
      areaRatio: s.areaRatio,
      buildings: s.buildings,
      towers: s.towers,
      floors: s.floors,
      mode: s.mode,
      indoor: s.indoor,
      drawCalls: s.drawCalls
    };
    try {
      if (typeof CR3 !== 'undefined' && CR3.stats) out.roads = CR3.stats();
      if (typeof CB3 !== 'undefined' && CB3.stats) out.buildingsStats = CB3.stats();
      if (typeof CP3 !== 'undefined' && CP3.stats) out.props = CP3.stats();
      if (typeof CL3 !== 'undefined' && CL3.stats) out.life = CL3.stats();
      if (typeof CITYUI !== 'undefined' && CITYUI.state) out.ui = CITYUI.state();
    } catch (e){}
    return out;
  };

  api.city = function(){ return city; };
  api.groups = function(){ return groups; };
  api.current = function(){ return current; };
  api.elevatorRig = function(){ return elevatorRig; };
  api.ride = function(){ return ride ? { from: ride.from, to: ride.to, phase: ride.phase, t: +ride.t.toFixed(3) } : null; };
  api.isRiding = function(){ return !!ride; };
  api.doorState = function(){
    return {
      building: doorState.building ? doorState.building.id : null,
      name: doorState.building ? doorState.building.name : '',
      k: +doorState.k.toFixed(3),
      target: doorState.target,
      near: doorState.near,
      preview:preview?.building.id??null,broken:!!doorRig?.leafOwner?.broken,
      inside: { x: doorState.insideX, y: doorState.insideY },
      style: doorRig ? doorRig.style : null,
      mode: doorRig ? doorRig.mode : null,
      visible: !!(doorRig && doorRig.group.visible)
    };
  };
  api.enter = api.enterBuilding;
  api.leave = api.leaveBuilding;
  api.teleport = api.goto;
  api.getBuilding = findBuilding;
  api.setMode = function(m){
    if (m === 'outdoor') return api.leaveBuilding();
    if (m === 'indoor'){
      if (G.inBuilding) return true;
      const b = city && city.buildings && city.buildings[0];
      return b ? api.enterBuilding(b.id, 0) : false;
    }
    return false;
  };

  return api;
})();

if (typeof window !== 'undefined') window.CITYGAME = CITYGAME;
