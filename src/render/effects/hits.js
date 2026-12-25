function hitEffects(frame,kit){
  const {_col, _dummy, canvas2, col3, counts, ensureWhiteColors, makePoints, smokeTexture} = kit;
  const MAX_RING   = 24;
  /* 命中辉光贴图：中心实、边缘收得快，读起来是一颗颗水珠 / 火星 */
  let _hitDotTex = null;
  function hitDotTexture(){
    if (_hitDotTex) return _hitDotTex;
    const c = canvas2(64, 64), g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(.34, 'rgba(255,255,255,.98)');
    gr.addColorStop(.55, 'rgba(255,255,255,.42)');
    gr.addColorStop(.78, 'rgba(255,255,255,.10)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    _hitDotTex = new THREE.CanvasTexture(c);
    return _hitDotTex;
  }

  /* =========================================================
     命中特效：FX3.hit(x, z, opts)
     ---------------------------------------------------------
     统一入口：按 surface 选材质，按 kind 给形态，按 power 分级。

     落点精确（硬约束）：
       · 所有粒子出生位置就是传入的 (x, z)，内部不做任何位置抖动，
         随机只作用于初速方向；
       · y 一律从 groundY + 0.02 起（街道 0 / 阁楼 3.20，可由
         opts.y 或 opts.floor 指定，缺省取当前楼层）；
       · 另有一颗「冲击核心」粒子速度恒为 0，永远停在精确落点上，
         是肉眼与脚本都能量的对位锚点。

     池子（全部复用，不逐帧 new，容量固定不会溢出）：
       辉光点  ≤ 300（加法混合：水花 / 火星 / 玻璃亮点 / 冲击核心）
       柔粒子  ≤ 240（普通混合：烟尘 / 绒毛 / 泥点 / 黏稠飞溅）
       碎片    ≤ 100（一个 InstancedMesh：木屑 / 玻璃碴 / 草叶 / 纤维）
     地面圈复用现有 ringMesh —— 新增 draw call 最多 3 个。

     低端降级：quality ≤ 0.62 时仍保留「环 + 冲击核心 + 4~5 颗粒子」。
     ========================================================= */
  const MAX_HIT_GLOW = 480;
  const MAX_HIT_SOFT = 360;
  const MAX_HIT_CHIP = 160;
  const TAU = Math.PI * 2;

  const HIT_KINDS = ['poop', 'dash', 'crash', 'flip', 'land', 'scare', 'slip'];
  const HIT_SURFACES = ['wet', 'wood', 'glass', 'metal', 'carpet', 'grass'];
  /* 模拟层的 surfaceAt 词表 → 特效词表；不认识的一律回退 wet，
     不允许因为一个陌生字符串就吞掉整次命中。 */
  const SURF_ALIAS = { asphalt: 'wet', tile: 'wet', water: 'wet', street: 'wet', concrete: 'wet' };
  function normSurface(s){
    if (typeof s !== 'string') return 'wet';
    const v = SURF_ALIAS[s] || s;
    return HIT_SURFACES.indexOf(v) >= 0 ? v : 'wet';
  }

  /* 材质表：颜色 + 配比 + 物理手感（重力 / 阻尼 / 尺寸 / 寿命倍率） */
  const SURF_DEF = {
    wet: {
      label: '湿沥青',
      chipShare: 0, glowShare: 0.86,
      speed: 1.00, life: 1.00, size: 0.92, grav: 14, drag: 0.85,
      ring: '#5f9fe0', ringScale: 1.00,
      colGlow: ['#d8efff', '#9cc8f2', '#6fa8dd', '#ffffff'],
      colSoft: ['#9fb8cf', '#7d97ad'],
      chipCol: ['#b9c8d4']
    },
    wood: {
      label: '木屑',
      chipShare: 0.38, glowShare: 0.34,
      speed: 0.94, life: 1.02, size: 1.12, grav: 16, drag: 0.55,
      ring: '#c8863a', ringScale: 0.92,
      colGlow: ['#e8c088', '#cfa066'],
      colSoft: ['#b59a76', '#9a8464', '#7d6a50'],
      chipCol: ['#7a5330', '#96683c', '#513821', '#a97b48']
    },
    glass: {
      label: '玻璃碎片',
      chipShare: 0.34, glowShare: 0.56,
      speed: 1.10, life: 1.08, size: 0.80, grav: 15, drag: 0.45,
      ring: '#8fd8f0', ringScale: 1.10,
      colGlow: ['#f2ffff', '#cdeeff', '#ffffff', '#a8dcf0'],
      colSoft: ['#c3dde6', '#9fbcc8'],
      chipCol: ['#e6fbff', '#c2e8f4', '#9fd0e0', '#ffffff']
    },
    metal: {
      label: '金属火花',
      chipShare: 0.12, glowShare: 0.82,
      speed: 1.18, life: 1.10, size: 0.66, grav: 12, drag: 0.30,
      ring: '#e08a30', ringScale: 0.95,
      colGlow: ['#ffcf6e', '#ff9a2e', '#ff6410', '#ffe6a8'],
      colSoft: ['#7c8189', '#5f646c'],
      chipCol: ['#b8bcc4', '#8f949c']
    },
    carpet: {
      label: '地毯绒毛',
      chipShare: 0.28, glowShare: 0.10,
      speed: 0.74, life: 1.36, size: 1.30, grav: 3.2, drag: 2.6,
      ring: '#b09a70', ringScale: 0.90,
      colGlow: ['#efe0c4', '#d8c4a0'],
      colSoft: ['#a08a68', '#8c7658', '#bda684'],
      softA: 1.0,
      chipCol: ['#c0a47c', '#a68b64', '#d4b990']
    },
    grass: {
      label: '草地泥点',
      chipShare: 0.30, glowShare: 0.08,
      speed: 1.00, life: 1.00, size: 1.10, grav: 14, drag: 0.65,
      ring: '#7f9a40', ringScale: 0.95,
      colGlow: ['#d8e4a8', '#b6c882'],
      colSoft: ['#7d6a42', '#6b5a36', '#8a7650', '#54492c'],
      softA: 1.35,
      chipCol: ['#577a36', '#43602a', '#6d8a44', '#7d6a3a']
    }
  }

  /* 形态表：数量 / 初速 / 寿命 / 尺寸倍率 + 抛物线仰角 + 专属附加 */
  const KIND_DEF = {
    poop:  { count: 0.68, speed: 0.52, life: 1.24, size: 1.46, grav: 0.68,
             cone: 0.85, elev: [0.24, 0.92], ring: 0.72, ringCol: '#8a5a28',
             coreCol: '#553a1c', sticky: 1, blob: 1, glowBias: 0.08,
             colGlow: ['#a87a42', '#8a6234'],
             colSoft: ['#6b4a24', '#7d5a30', '#543818'] },
    dash:  { count: 0.86, speed: 1.16, life: 0.80, size: 0.94, grav: 0.72,
             cone: 0.50, elev: [0.05, 0.42], ring: 1.10,
             coreCol: '#dff0ff', dirs: 1, sheet: 1 },
    crash: { count: 1.16, speed: 1.22, life: 1.10, size: 1.00, grav: 1.00,
             cone: Math.PI, elev: [0.24, 1.22], ring: 1.50,
             coreCol: '#fff0c8', smoke: 1 },
    flip:  { count: 0.80, speed: 0.64, life: 1.06, size: 1.20, grav: 0.34,
             cone: Math.PI, elev: [0.03, 0.38], ring: 0.42,
             coreCol: '#d8cbb4', dust: 2 },
    land:  { count: 0.96, speed: 0.90, life: 1.00, size: 1.00, grav: 0.80,
             cone: Math.PI, elev: [0.04, 0.46], ring: 1.38,
             coreCol: '#e2d6c0', dust: 1 },
    scare: { count: 0.56, speed: 1.06, life: 0.56, size: 0.90, grav: 0.80,
             cone: 1.15, elev: [0.34, 1.18], ring: 0.86,
             coreCol: '#efe6d2' },
    slip:  { count: 0.86, speed: 1.00, life: 0.92, size: 1.16, grav: 0.55,
             cone: 0.42, elev: [0.04, 0.32], ring: 1.22,
             coreCol: '#d6eef8', dirs: 1, sheet: 1 }
  }

  /* 碎片形状（单位：格）：木屑细长、玻璃薄片、草叶更细更长 */
  const CHIP_SHAPE = {
    wet:    [0.040, 0.014, 0.026],
    wood:   [0.080, 0.016, 0.024],
    glass:  [0.066, 0.058, 0.006],
    metal:  [0.042, 0.015, 0.030],
    carpet: [0.070, 0.010, 0.010],
    grass:  [0.086, 0.009, 0.019]
  }

  /* ---------- 池子（固定容量 + 峰值统计） ---------- */
  function hitRecord(){
    return {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      life: 0, max: 1, size: 0, size1: 0, a: 1,
      grav: 0, drag: 0, r: 1, g: 1, b: 1,
      sticky: 0, ground: 0, core: 0,
      sx: 1, sy: 1, sz: 1, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0,
      settled: 0
    };
  }
  function makeHitPool(cap){
    const items = [];
    for (let i = 0; i < cap; i++) items.push(hitRecord());
    return { items: items, n: 0, peak: 0, cap: cap, dropped: 0 };
  }
  const poolGlow = makeHitPool(MAX_HIT_GLOW);
  const poolSoft = makeHitPool(MAX_HIT_SOFT);
  const poolChip = makeHitPool(MAX_HIT_CHIP);

  let hitGlowSys = null, hitSoftSys = null, chipMesh = null;
  let ringPeak = 0;
  let hitTotal = 0;

  /* 预建颜色表，避免发射时查表 / 新建 */
  const SURF_COL = {};
  const CORE_COL = {};
  const KIND_COL = {};
  function buildHitColors(){
    for (let i = 0; i < HIT_SURFACES.length; i++){
      const key = HIT_SURFACES[i], s = SURF_DEF[key];
      SURF_COL[key] = {
        glow: s.colGlow.map(function(c){ return new THREE.Color(c); }),
        soft: s.colSoft.map(function(c){ return new THREE.Color(c); }),
        chip: s.chipCol.map(function(c){ return new THREE.Color(c); })
      };
    }
    for (let i = 0; i < HIT_KINDS.length; i++){
      const key = HIT_KINDS[i], kd = KIND_DEF[key];
      CORE_COL[key] = new THREE.Color(kd.coreCol || '#ffffff');
      KIND_COL[key] = {
        glow: kd.colGlow ? kd.colGlow.map(function(c){ return new THREE.Color(c); }) : null,
        soft: kd.colSoft ? kd.colSoft.map(function(c){ return new THREE.Color(c); }) : null
      };
    }
  }

  /* 取一个空槽；满了就丢（绝不覆盖正在飞的粒子，也绝不扩容） */
  function takeHit(pool){
    if (pool.n >= pool.cap){ pool.dropped++; return null; }
    const rec = pool.items[pool.n++];
    if (pool.n > pool.peak) pool.peak = pool.n;
    return rec;
  }

  /* ---------- 参数规划（纯计算，验收脚本可直接读） ---------- */
  const _spec = {
    count: 0, glow: 0, soft: 0, chips: 0, speed: 0, size: 0, life: 0,
    grav: 12, ringR: 0.6, ringDur: 0.4, ringCol: '#ffffff'
  };
  function hitSpecFor(kind, surface, power){
    const k = KIND_DEF[kind] || KIND_DEF.land;
    const s = SURF_DEF[surface] || SURF_DEF.wet;
    const p = clamp(power, 0, 1);
    /* 数量只由 power（4→40）和形态决定，保证线性可读 */
    const n = Math.round(clamp((4 + 36 * p) * k.count, 4, 40));
    _spec.count = n;
    _spec.speed = (0.9 + 1.8 * p) * s.speed * k.speed;
    _spec.size = (0.062 + 0.098 * p) * s.size * k.size;
    _spec.life = (0.34 + 0.56 * p) * s.life * k.life;
    _spec.grav = s.grav * k.grav;
    _spec.ringR = Math.min(0.46, (0.09 + 0.16 * p) * s.ringScale * k.ring);
    _spec.ringDur = 0.20 + 0.13 * p;   /* 一次性冲击波，最长 0.33s */
    _spec.ringCol = k.ringCol || s.ring;
    _spec.chips = Math.round(n * s.chipShare);
    const rest = n - _spec.chips;
    _spec.glow = Math.max(1, Math.round(rest * s.glowShare * (k.glowBias === undefined ? 1 : k.glowBias)));
    if (_spec.glow > rest) _spec.glow = rest;
    _spec.soft = rest - _spec.glow;
    return _spec;
  }

  /* ---------- 出生模板（复用，避免每次 new） ---------- */
  const _pt = {
    life: 0.5, size: 0.06, size1: 0.03, col: null,
    a: 0.9, grav: 12, drag: 0.4, sticky: 0, ground: 0, core: 0
  };
  function spawnPoint(pool, x, y, z, vx, vy, vz, t){
    const r = takeHit(pool);
    if (!r) return null;
    r.x = x; r.y = y; r.z = z;
    r.vx = vx; r.vy = vy; r.vz = vz;
    r.life = t.life; r.max = t.life;
    r.size = t.size; r.size1 = t.size1;
    r.r = t.col.r; r.g = t.col.g; r.b = t.col.b;
    r.a = t.a; r.grav = t.grav; r.drag = t.drag;
    r.sticky = t.sticky; r.ground = t.ground; r.core = t.core;
    return r;
  }

  /* ---------- 方向：随机只在初速方向上 ---------- */
  const _dir = { x: 1, z: 0, ok: false };
  function readHitDir(d){
    if (d && typeof d.x === 'number' && typeof d.z === 'number' &&
        isFinite(d.x) && isFinite(d.z)){
      const len = Math.sqrt(d.x * d.x + d.z * d.z);
      if (len > 1e-4){
        _dir.x = d.x / len; _dir.z = d.z / len; _dir.ok = true;
        return _dir;
      }
    }
    _dir.x = 1; _dir.z = 0; _dir.ok = false;
    return _dir;
  }

  /* 落地高度：opts.y 视为该次命中的地面高度；opts.floor 0/1 兜底 */
  function hitGroundY(o){
    if (o && typeof o.y === 'number' && isFinite(o.y)) return o.y;
    if (o && o.floor === 1) return FLOOR1_Y;
    if (o && o.floor === 0) return 0;
    return frame.floorY;
  }

  /* ---------- 发射 ---------- */
  const _hitOut = {
    kind: 'land', surface: 'wet', power: 0, count: 0, chips: 0, glow: 0, soft: 0,
    speed: 0, life: 0, size: 0, ringR: 0, x: 0, z: 0, y: 0
  };
  const emptyHit = {
    x: 0, z: 0, y: 0, kind: 'land', surface: 'wet', power: 0,
    count: 0, chips: 0, speed: 0, life: 0, size: 0, ringR: 0, at: 0
  };
  const _hitLast={...emptyHit};

  function emitHit(x, z, o){
    const kind = HIT_KINDS.indexOf(o.kind) >= 0 ? o.kind : 'land';
    const surfKey = normSurface(o.surface);
    const power = clamp((typeof o.power === 'number' && isFinite(o.power)) ? o.power : 0.7, 0, 1);
    const lowEnd = frame.quality <= 0.62;

    const gy = hitGroundY(o);
    const sx = x, sz = z, sy = gy + 0.02;

    const s = SURF_DEF[surfKey];
    const k = KIND_DEF[kind];
    const sc = SURF_COL[surfKey];
    /* 形态可以覆盖材质配色（比如 poop 永远是褐色，不会变成蓝色水花） */
    const glowCols = KIND_COL[kind].glow || sc.glow;
    const softCols = KIND_COL[kind].soft || sc.soft;
    const spec = hitSpecFor(kind, surfKey, power);

    /* 黏稠形态（poop）不产生碎片：它只会糊住，不会崩碎 */
    if (k.sticky) spec.chips = 0;

    /* 低端：只留环 + 核心 + 少量粒子，命中依然看得见 */
    if (lowEnd){
      spec.count = Math.min(spec.count, 5);
      spec.chips = 0;
      spec.glow = Math.min(3, spec.count - 1);
      spec.soft = spec.count - 1 - spec.glow;
    }

    const d = readHitDir(o.dir);
    const useDir = !!k.dirs && d.ok;
    /* 方向性形态（dash / slip）把水线甩在身后：沿 -dir 展开 */
    const baseAng = useDir ? Math.atan2(d.z, d.x) + Math.PI : 0;
    const cone = useDir ? k.cone : Math.PI;

    /* --- 冲击核心：速度 0，永远钉在精确落点上 --- */
    const core = takeHit(poolGlow);
    if (core){
      const cc = CORE_COL[kind];
      core.x = sx; core.y = sy; core.z = sz;
      core.vx = core.vy = core.vz = 0;
      core.life = core.max = 0.09 + 0.11 * power;
      core.size = 0.065 + 0.095 * power;
      core.size1 = core.size * 1.55;
      core.r = cc.r; core.g = cc.g; core.b = cc.b;
      core.a = 0.68; core.grav = 0; core.drag = 0;
      core.sticky = 0; core.ground = gy; core.core = 1;
    }

    /* --- 冲击闪光：贴地的一团短命亮斑，静止帧也能看出「打到了这里」 --- */
    const nFlash = lowEnd ? 1 : 2;
    for (let i = 0; i < nFlash; i++){
      _pt.life = 0.08 + 0.05 * power;
      _pt.size = (0.085 + 0.105 * power) * (i === 0 ? 1 : 0.60);
      _pt.size1 = _pt.size * 1.6;
      _pt.col = glowCols[0];
      _pt.a = 0.26;
      _pt.grav = 0; _pt.drag = 0;
      _pt.sticky = 0; _pt.ground = gy; _pt.core = 0;
      spawnPoint(poolGlow, sx, sy, sz, 0, 0, 0, _pt);
    }

    /* --- 地面扩散圈：复用 ringMesh，中心就是落点 --- */
    pushRing(sx, sz, spec.ringCol, 0.05, spec.ringR, spec.ringDur, gy);

    /* --- 辉光粒子：水花 / 火星 / 玻璃亮点 --- */
    for (let i = 0; i < spec.glow; i++){
      const a = baseAng + (Math.random() * 2 - 1) * cone;
      const el = k.elev[0] + Math.random() * (k.elev[1] - k.elev[0]);
      const ce = Math.cos(el), se = Math.sin(el);
      const spd = spec.speed * (0.5 + Math.random() * 0.9);
      const size = spec.size * (0.65 + Math.random() * 0.7);
      _pt.life = spec.life * (0.72 + Math.random() * 0.55);
      _pt.size = size;
      _pt.size1 = size * 0.28;
      _pt.col = glowCols[(Math.random() * glowCols.length) | 0];
      _pt.a = 0.95;
      _pt.grav = spec.grav * (0.85 + Math.random() * 0.4);
      _pt.drag = s.drag * 0.6;
      _pt.sticky = 0;
      _pt.ground = gy + 0.008;
      _pt.core = 0;
      spawnPoint(poolGlow, sx, sy, sz,
        Math.cos(a) * ce * spd, se * spd, Math.sin(a) * ce * spd, _pt);
    }

    /* --- 柔粒子：烟尘 / 绒毛 / 泥点 / 黏稠飞溅 --- */
    for (let i = 0; i < spec.soft; i++){
      const a = baseAng + (Math.random() * 2 - 1) * cone;
      const el = k.elev[0] + Math.random() * (k.elev[1] - k.elev[0]);
      const ce = Math.cos(el), se = Math.sin(el);
      const spd = spec.speed * (0.45 + Math.random() * 0.75) * 0.62;
      const size = spec.size * (0.9 + Math.random() * 0.8) * 1.0;
      _pt.life = spec.life * (0.8 + Math.random() * 0.6);
      _pt.size = size;
      _pt.size1 = size * (1.5 + Math.random() * 0.6);
      _pt.col = softCols[(Math.random() * softCols.length) | 0];
      _pt.a = (0.32 + Math.random() * 0.16) * (s.softA || 1);
      _pt.grav = spec.grav * (0.7 + Math.random() * 0.5);
      _pt.drag = s.drag * 1.6;
      _pt.sticky = k.sticky ? 1 : 0;
      _pt.ground = gy + 0.006;
      _pt.core = 0;
      spawnPoint(poolSoft, sx, sy, sz,
        Math.cos(a) * ce * spd, se * spd + 0.25, Math.sin(a) * ce * spd, _pt);
    }

    /* --- 碎片：一个 InstancedMesh 装所有材质 --- */
    if (spec.chips > 0){
      const shape = CHIP_SHAPE[surfKey] || CHIP_SHAPE.glass;
      for (let i = 0; i < spec.chips; i++){
        const rec = takeHit(poolChip);
        if (!rec) break;
        const a = baseAng + (Math.random() * 2 - 1) * cone;
        const el = Math.min(1.25, k.elev[0] + 0.28 + Math.random() * 0.55);
        const ce = Math.cos(el), se = Math.sin(el);
        const spd = spec.speed * (0.40 + Math.random() * 0.6);
        const col = sc.chip[(Math.random() * sc.chip.length) | 0];
        rec.x = sx; rec.y = sy; rec.z = sz;
        rec.vx = Math.cos(a) * ce * spd;
        rec.vy = se * spd + 0.2;
        rec.vz = Math.sin(a) * ce * spd;
        rec.life = rec.max = spec.life * (0.75 + Math.random() * 0.6);
        rec.size = spec.size; rec.size1 = spec.size;
        rec.a = 1; rec.grav = spec.grav * 1.05; rec.drag = 0.9;
        rec.r = col.r; rec.g = col.g; rec.b = col.b;
        rec.sx = shape[0] * (0.7 + Math.random() * 0.8);
        rec.sy = shape[1] * (0.6 + Math.random() * 0.9);
        rec.sz = shape[2] * (0.7 + Math.random() * 0.8);
        rec.rx = Math.random() * TAU;
        rec.ry = Math.random() * TAU;
        rec.rz = Math.random() * TAU;
        rec.wx = (Math.random() - 0.5) * 22;
        rec.wy = (Math.random() - 0.5) * 22;
        rec.wz = (Math.random() - 0.5) * 22;
        rec.sticky = k.sticky ? 1 : 0;
        rec.ground = gy;
        rec.core = 0;
        rec.settled = 0;
      }
    }

    /* --- 形态附加：让每种事件的「样子」一眼能分出来 --- */

    /* poop：黏稠，落点先糊一团，飞出去的也很快粘住 */
    if (k.blob){
      const nB = lowEnd ? 1 : 3 + Math.round(power * 3);
      for (let i = 0; i < nB; i++){
        const col = softCols[(Math.random() * softCols.length) | 0];
        _pt.life = 0.55 + power * 0.45;
        _pt.size = (0.105 + power * 0.105) * (0.8 + Math.random() * 0.5);
        _pt.size1 = _pt.size * 1.35;
        _pt.col = col;
        _pt.a = 0.78;
        _pt.grav = 6; _pt.drag = 5.5;
        _pt.sticky = 1; _pt.ground = gy; _pt.core = 0;
        spawnPoint(poolSoft, sx, sy, sz,
          (Math.random() - 0.5) * 0.9, 0.2 + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.9, _pt);
      }
      /* 黏稠的坨：少量深色小碎块，落地就停 */
      if (!lowEnd){
        const nC = 2 + Math.round(power * 2);
        for (let i = 0; i < nC; i++){
          const rec = takeHit(poolChip);
          if (!rec) break;
          const col = softCols[(Math.random() * softCols.length) | 0];
          rec.x = sx; rec.y = sy; rec.z = sz;
          rec.vx = (Math.random() - 0.5) * 1.6;
          rec.vy = 0.6 + Math.random() * 1.3;
          rec.vz = (Math.random() - 0.5) * 1.6;
          rec.life = rec.max = 0.6 + power * 0.5;
          rec.size = spec.size; rec.size1 = spec.size;
          rec.a = 1; rec.grav = 9; rec.drag = 0;
          rec.r = col.r; rec.g = col.g; rec.b = col.b;
          rec.sx = 0.045 * (0.7 + Math.random() * 0.7);
          rec.sy = 0.030 * (0.7 + Math.random() * 0.7);
          rec.sz = 0.045 * (0.7 + Math.random() * 0.7);
          rec.rx = Math.random() * TAU; rec.ry = Math.random() * TAU; rec.rz = Math.random() * TAU;
          rec.wx = rec.wy = rec.wz = 0;
          rec.sticky = 1; rec.ground = gy; rec.core = 0; rec.settled = 0;
        }
      }
    }

    /* crash：火花之外补几团上升的烟 */
    if (k.smoke){
      const nS = lowEnd ? 1 : 3 + Math.round(power * 4);
      for (let i = 0; i < nS; i++){
        const col = SURF_COL.metal.soft[(Math.random() * SURF_COL.metal.soft.length) | 0];
        _pt.life = 0.55 + Math.random() * 0.55;
        _pt.size = (0.10 + power * 0.10) * (0.8 + Math.random() * 0.6);
        _pt.size1 = _pt.size * 3.4;
        _pt.col = col;
        _pt.a = 0.26;
        _pt.grav = -0.7; _pt.drag = 2.2;
        _pt.sticky = 0; _pt.ground = gy; _pt.core = 0;
        spawnPoint(poolSoft, sx, sy, sz,
          (Math.random() - 0.5) * 1.1, 0.45 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.1, _pt);
      }
    }

    /* flip / land：贴地铺开的一圈尘 */
    if (k.dust){
      const nD = lowEnd ? 1 : (2 + Math.round(power * 3)) * (k.dust || 1);
      for (let i = 0; i < nD; i++){
        const a = Math.random() * TAU;
        const spd = spec.speed * (0.5 + Math.random() * 0.5);
        const col = softCols[(Math.random() * softCols.length) | 0];
        _pt.life = spec.life * (0.7 + Math.random() * 0.5);
        _pt.size = spec.size * (1.25 + Math.random() * 0.7);
        _pt.size1 = _pt.size * 2.2;
        _pt.col = col;
        _pt.a = 0.42;
        _pt.grav = 1.1; _pt.drag = 2.6;
        _pt.sticky = 0; _pt.ground = gy; _pt.core = 0;
        spawnPoint(poolSoft, sx, sy, sz,
          Math.cos(a) * spd, 0.15 + Math.random() * 0.35,
          Math.sin(a) * spd, _pt);
      }
    }

    /* dash / slip：贴地掠过的一层水膜，拉出水线 / 水痕 */
    if (k.sheet && useDir){
      const nW = lowEnd ? 1 : 4 + Math.round(power * 3);
      for (let i = 0; i < nW; i++){
        const bx = -d.x, bz = -d.z;
        const spread = useDir ? k.cone * 0.8 : 0;
        const a = baseAng + (Math.random() * 2 - 1) * spread;
        const spd = spec.speed * (1.05 + Math.random() * 0.7);
        _pt.life = 0.26 + Math.random() * 0.2;
        _pt.size = (0.14 + 0.14 * power) * (0.75 + Math.random() * 0.5);
        _pt.size1 = _pt.size * 2.1;
        _pt.col = sc.glow[1] || glowCols[0];
        _pt.a = 0.30;
        _pt.grav = 0; _pt.drag = 2.4;
        _pt.sticky = 0; _pt.ground = gy + 0.004; _pt.core = 0;
        spawnPoint(poolGlow, sx, sy, sz,
          Math.cos(a) * spd + bx * 0.5, 0.12,
          Math.sin(a) * spd + bz * 0.5, _pt);
      }
    }

    /* --- 记录本次命中（验收可读） --- */
    hitTotal++;
    _hitOut.kind = kind; _hitOut.surface = surfKey; _hitOut.power = power;
    _hitOut.count = spec.count; _hitOut.chips = spec.chips;
    _hitOut.glow = spec.glow; _hitOut.soft = spec.soft;
    _hitOut.speed = spec.speed; _hitOut.life = spec.life; _hitOut.size = spec.size;
    _hitOut.ringR = spec.ringR; _hitOut.x = sx; _hitOut.z = sz; _hitOut.y = sy;

    _hitLast.x = sx; _hitLast.z = sz; _hitLast.y = sy;
    _hitLast.kind = kind; _hitLast.surface = surfKey; _hitLast.power = power;
    _hitLast.count = spec.count; _hitLast.chips = spec.chips;
    _hitLast.speed = spec.speed; _hitLast.life = spec.life; _hitLast.size = spec.size;
    _hitLast.ringR = spec.ringR;
    _hitLast.at = +frame.time.toFixed(3);
  }

  /* ---------- 每帧推进：先画后积分，出生帧就画在精确落点上 ---------- */
  function updateHitPoints(pool, sys, dt){
    sys.begin();
    const it = pool.items;
    for (let i = 0; i < pool.n; i++){
      const p = it[i];
      p.life -= dt;
      if (p.life <= 0){
        pool.n--;
        it[i] = it[pool.n];
        it[pool.n] = p;
        i--;
        continue;
      }
      const f = p.life / p.max;
      const a = p.a * Math.pow(f, 0.8);
      const sz = p.size + (p.size1 - p.size) * (1 - f);
      sys.push(p.x, p.y, p.z, p.r, p.g, p.b, a, sz);

      p.vy -= p.grav * dt;
      if (p.drag > 0){
        const k = 1 / (1 + p.drag * dt);
        p.vx *= k; p.vz *= k;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;

      if (p.y < p.ground){
        p.y = p.ground;
        if (p.sticky){
          p.vy = 0; p.vx *= 0.12; p.vz *= 0.12;
          if (p.life > 0.45) p.life = 0.45;
        } else {
          p.vy = -p.vy * 0.22;
          p.vx *= 0.62; p.vz *= 0.62;
          if (Math.abs(p.vy) < 0.35){ p.vy = 0; if (p.life > 0.4) p.life = 0.4; }
        }
      }
    }
    sys.end();
  }

  function updateHitChips(dt){
    const pool = poolChip;
    const it = pool.items;
    let n = 0;
    for (let i = 0; i < pool.n; i++){
      const p = it[i];
      p.life -= dt;
      if (p.life <= 0){
        pool.n--;
        it[i] = it[pool.n];
        it[pool.n] = p;
        i--;
        continue;
      }
      const f = p.life / p.max;
      const dim = 0.55 + 0.45 * f;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      const g = 0.5 + 0.5 * f;
      _dummy.scale.set(p.sx * g, p.sy * g, p.sz * g);
      _dummy.updateMatrix();
      chipMesh.setMatrixAt(n, _dummy.matrix);
      chipMesh.setColorAt(n, _col.setRGB(p.r * dim, p.g * dim, p.b * dim));
      n++;

      p.vy -= p.grav * dt;
      if (p.drag > 0){
        const kd = 1 / (1 + p.drag * dt);
        p.vx *= kd; p.vz *= kd;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;

      const bottom = p.ground + p.sy * 0.5;
      if (p.y <= bottom){
        p.y = bottom;
        if (p.vy < -0.45 && p.settled < 2 && !p.sticky){
          p.vy = -p.vy * 0.30;
          p.vx *= 0.55; p.vz *= 0.55;
          p.wx *= 0.45; p.wy *= 0.45; p.wz *= 0.45;
          p.settled++;
        } else {
          p.vy = 0; p.vx *= 0.5; p.vz *= 0.5;
          p.wx = p.wy = p.wz = 0;
        }
      }
    }
    chipMesh.count = n;
    chipMesh.visible = n > 0;
    chipMesh.instanceMatrix.needsUpdate = true;
    if (chipMesh.instanceColor) chipMesh.instanceColor.needsUpdate = true;
  }

  function updateHits(dt){
    if (!hitGlowSys) return;
    updateHitPoints(poolGlow, hitGlowSys, dt);
    updateHitPoints(poolSoft, hitSoftSys, dt);
    updateHitChips(dt);
  }
  function buildHits(){
    buildHitColors();
    hitGlowSys = makePoints(MAX_HIT_GLOW, THREE.AdditiveBlending, hitDotTexture(), 6);
    hitSoftSys = makePoints(MAX_HIT_SOFT, THREE.NormalBlending, smokeTexture(), 3);

    const geo = ensureWhiteColors(new THREE.BoxGeometry(1, 1, 1));
    /* 同样需要 vertexColors，否则木屑 / 玻璃碴全是白的 */
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.55, metalness: 0.20, flatShading: true,
      vertexColors: true, emissive: 0x1c1c1c, emissiveIntensity: 1.0
    });
    chipMesh = new THREE.InstancedMesh(geo, mat, MAX_HIT_CHIP);
    chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    chipMesh.frustumCulled = false;
    chipMesh.count = 0;
    chipMesh.visible = false;
    chipMesh.castShadow = false;
    chipMesh.receiveShadow = false;
    chipMesh.renderOrder = 5;
    for (let i = 0; i < MAX_HIT_CHIP; i++) chipMesh.setColorAt(i, _col.setRGB(0, 0, 0));
    chipMesh.instanceColor.needsUpdate = true;
    frame.scene.add(chipMesh);
  }
  /* =========================================================
     地面扩散圈：一个 InstancedMesh
     ========================================================= */
  let ringMesh = null;
  const apiRings = [];

  function buildRings(){
    const geo = ensureWhiteColors(new THREE.RingGeometry(0.90, 1.0, 44));
    geo.rotateX(-Math.PI / 2);
    /* 单面即可：圈永远贴地朝上，镜头不会钻到地板下面。
       双面 + 半透明在 r149 会拆成两次绘制，白白多 1 个 draw call。 */
    /* vertexColors 必须为 true：r149 里 InstancedMesh 的 instanceColor
       只有在 USE_COLOR 打开时才会进片元，否则整圈退化成白色。 */
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.34, vertexColors: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.FrontSide, fog: true
    });
    ringMesh = new THREE.InstancedMesh(geo, mat, MAX_RING);
    ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ringMesh.frustumCulled = false;
    ringMesh.count = 0;
    /* 先初始化 instanceColor */
    for (let i = 0; i < MAX_RING; i++) ringMesh.setColorAt(i, _col.setRGB(0, 0, 0));
    ringMesh.instanceColor.needsUpdate = true;
    frame.scene.add(ringMesh);
  }

  function updateRings(state, dt){
    const list = state.rings;
    let n = 0;

    for (let i = apiRings.length - 1; i >= 0; i--){
      apiRings[i].life -= dt;
      if (apiRings[i].life <= 0) apiRings.splice(i, 1);
    }

    const total = Math.min(MAX_RING, list.length + apiRings.length);
    for (let i = 0; i < list.length && n < total; i++){
      const r = list[i];
      if (!r) continue;
      const k = clamp(1 - r.life / (r.max || 0.4), 0, 1);
      const rad = (r.r0 + (r.r1 - r.r0) * k) / 40;
      placeRing(n++, w3x(r.x), w3z(r.y), r.color, rad, 1 - k);
    }
    for (let i = 0; i < apiRings.length && n < total; i++){
      const r = apiRings[i];
      const k = clamp(1 - r.life / r.max, 0, 1);
      placeRing(n++, r.x, r.z, r.color, r.r0 + (r.r1 - r.r0) * k, 1 - k, r.gy);
    }

    if (n > ringPeak) ringPeak = n;
    ringMesh.count = n;
    ringMesh.visible = n > 0;
    ringMesh.instanceMatrix.needsUpdate = true;
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  }

  function placeRing(idx, x, z, color, radius, fade, gy){
    const baseY = (typeof gy === 'number' && isFinite(gy)) ? gy : frame.floorY;
    _dummy.position.set(x, baseY + 0.024, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(Math.max(0.02, radius), 1, Math.max(0.02, radius));
    _dummy.updateMatrix();
    ringMesh.setMatrixAt(idx, _dummy.matrix);
    const c = col3(color, 0xffffff);
    ringMesh.setColorAt(idx, _col.setRGB(c.r * fade, c.g * fade, c.b * fade));
  }
  /* 地面圈统一入口：hit() 与 api.ring 共用，gy 让阁楼上的命中也能贴对地板 */
  function pushRing(x, z, color, r0, r1, dur, gy){
    apiRings.push({
      x: x, z: z, color: color || '#ffffff',
      r0: Math.max(0.02, r0 || 0.1), r1: Math.max(0.05, r1 || 1),
      life: dur || 0.5, max: dur || 0.5,
      gy: (typeof gy === 'number' && isFinite(gy)) ? gy : null
    });
    while (apiRings.length > MAX_RING) apiRings.shift();
  }

  function ring(x, z, color, r0, r1, dur){
    if (!frame.ready) return;
    pushRing(x, z, color, r0, r1, dur);
  }

  /* =========================================================
     FX3.hit(x, z, opts)
     opts = { kind, power, surface, dir:{x,z}, y, floor }
     ---------------------------------------------------------
     x / z 是世界坐标（格），不做任何位置修正。返回本次实际
     发射的参数（复用对象，可直接读，勿长期持有）。
     ========================================================= */
  function hit(x, z, opts){
    if (!frame.ready) return _hitOut;
    const px = (typeof x === 'number' && isFinite(x)) ? x : 0;
    const pz = (typeof z === 'number' && isFinite(z)) ? z : 0;
    const o = (opts && typeof opts === 'object') ? opts : {};
    emitHit(px, pz, o);
    return _hitOut;
  }

  /* 纯参数规划：不发射、不建对象，验收脚本可直接对比 power 分级 */
  function hitSpec(opts){
    const o = (opts && typeof opts === 'object') ? opts : {};
    const kind = HIT_KINDS.indexOf(o.kind) >= 0 ? o.kind : 'land';
    const surface = normSurface(o.surface);
    const power = clamp((typeof o.power === 'number' && isFinite(o.power)) ? o.power : 0.7, 0, 1);
    const s = hitSpecFor(kind, surface, power);
    return {
      kind: kind, surface: surface, power: power,
      count: s.count, chips: s.chips, glow: s.glow, soft: s.soft,
      speed: +s.speed.toFixed(3), size: +s.size.toFixed(4), life: +s.life.toFixed(3),
      ringR: +s.ringR.toFixed(3), ringDur: +s.ringDur.toFixed(3)
    };
  };
  /* 调试快照：只在验收脚本里用，正常运行不调用 */
  function hitDebug(){
    function snap(pool){
      const out = [];
      for (let i = 0; i < pool.n; i++){
        const p = pool.items[i];
        out.push({ x: p.x, y: p.y, z: p.z, life: +p.life.toFixed(3), core: p.core, size: +p.size.toFixed(4) });
      }
      return out;
    }
    const rings = [];
    for (let i = 0; i < apiRings.length; i++){
      const r = apiRings[i];
      rings.push({ x: r.x, z: r.z, y: r.gy, r1: +r.r1.toFixed(3), life: +r.life.toFixed(3) });
    }
    return { glow: snap(poolGlow), soft: snap(poolSoft), chip: snap(poolChip), rings: rings };
  }

  function resetStats(){
    poolGlow.peak = poolGlow.n;
    poolSoft.peak = poolSoft.n;
    poolChip.peak = poolChip.n;
    poolGlow.dropped = poolSoft.dropped = poolChip.dropped = 0;
    hitTotal = 0;
    ringPeak = ringMesh ? ringMesh.count : 0;
  }
  function reset(){
    apiRings.length=0;
    Object.assign(_hitLast,emptyHit);
    poolGlow.n = 0; poolSoft.n = 0; poolChip.n = 0;
    if (chipMesh){ chipMesh.count = 0; chipMesh.visible = false; }
    if (ringMesh){ ringMesh.count = 0; ringMesh.visible = false; }
    resetStats();
  }
  function stats(){
    return {
      glow:   counts(poolGlow),
      soft:   counts(poolSoft),
      chip:   counts(poolChip),
      rings:  { n: ringMesh ? ringMesh.count : 0, peak: ringPeak, cap: MAX_RING },
      total: hitTotal,
      lowEnd: frame.quality <= 0.62,
      last: { x: _hitLast.x, z: _hitLast.z, y: _hitLast.y,
              kind: _hitLast.kind, surface: _hitLast.surface, power: _hitLast.power,
              count: _hitLast.count, chips: _hitLast.chips,
              speed: +_hitLast.speed.toFixed(3), life: +_hitLast.life.toFixed(3),
              size: +_hitLast.size.toFixed(4), ringR: +_hitLast.ringR.toFixed(3) }
    };
  }
  const caps={hitGlow:MAX_HIT_GLOW,hitSoft:MAX_HIT_SOFT,hitChip:MAX_HIT_CHIP};
  return {buildHits,buildRings,updateHits,updateRings,ring,hit,hitDebug,hitSpec,resetStats,reset,stats,caps};
}
