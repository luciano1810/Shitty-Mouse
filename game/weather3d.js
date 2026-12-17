/* =========================================================
   weather3d —— 天气的 3D 表现（自绘降水 / 雷电 / 雾 / 雪）
   ---------------------------------------------------------
   渲染顺序由主控接线：FX3.update → WX3.update → R3.render。
   WX3 最后写 fog / 灯光 / 天空，避免和 FX3 的雨雾打架。

   固定粒子池（不每帧 new 几何/材质）：
     斜雨   ≤ 1400 条线段（1 个 LineSegments）
     雪     ≤  900 点
     灰烬   ≤  600 点（灰烬天 / 大风天共用）
     雾团   ≤   36 点（软 Sprite 点）
     水花   ≤  160 个实例（1 个 InstancedMesh）
     雪印   ≤   56 个实例（1 个 InstancedMesh）
     闪电   ≤  420 段折线（1 个 LineSegments，带分叉）
   另有一张地面积雪覆盖层、两层雷暴云、0.35 秒地面预警光环、
   全屏闪电补光。全部程序化贴图，无外部资源。

   坐标：x3 = px/40，z3 = py/40，y 向上；二楼 y=3.20。
   室内不淋雨：玩家在室内时所有降水 / 水花 / 雪印 / 积雪层隐藏。
   ========================================================= */

const WX3 = (function(){
  const api = {};

  const MAX_RAIN = 1400;
  const MAX_SNOW = 900;
  const MAX_ASH = 600;
  const MAX_FOG = 24;
  const MAX_SPLASH = 160;
  const MAX_PRINT = 56;
  const MAX_BOLT_SEG = 420;
  const MAX_BOLT_VIS = 4;

  const OUT = {
    '=': 1, 'y': 1, 'c': 1, 'a': 1, 'z': 1,
    'g': 1, 'o': 1, 't': 1, 'w2': 1, 'pit': 1
  };

  /* 每种天气的灯光/雾/天空基调；WX2 的 fogColor/fogDensity/sky 优先 */
  const MOODS = {
    clear: {
      fogColor: 0x0b101c, fogDensity: 0.009,
      hemiSky: 0x3f4f78, hemiGround: 0x0b0b12, hemiIntensity: 0.30,
      ambientColor: 0x22304e, ambientIntensity: 0.18,
      moonColor: 0xb4c8f0, moonIntensity: 0.45,
      exposure: 0.82, skyTint: 0x9fb0cc,
      stars: 0.95, moonOpacity: 0.95, moonHaloOpacity: 0.24,
      cloudColor: 0x2a3346
    },
    rain: {
      fogColor: 0x11161f, fogDensity: 0.022,
      hemiSky: 0x46547a, hemiGround: 0x0c0c10, hemiIntensity: 0.72,
      ambientColor: 0x28324a, ambientIntensity: 0.50,
      moonColor: 0x9fb4e0, moonIntensity: 0.80,
      exposure: 1.00, skyTint: 0xaab8d0,
      stars: 0.12, moonOpacity: 0.35, moonHaloOpacity: 0.08,
      cloudColor: 0x38404e
    },
    storm: {
      fogColor: 0x0a0e16, fogDensity: 0.032,
      hemiSky: 0x2c3550, hemiGround: 0x08080d, hemiIntensity: 0.48,
      ambientColor: 0x1a2338, ambientIntensity: 0.35,
      moonColor: 0x7f95c8, moonIntensity: 0.42,
      exposure: 0.90, skyTint: 0x5a6884,
      stars: 0.00, moonOpacity: 0.08, moonHaloOpacity: 0.00,
      cloudColor: 0x2a3040
    },
    fog: {
      fogColor: 0x424a54, fogDensity: 0.065,
      hemiSky: 0x6a7286, hemiGround: 0x22262e, hemiIntensity: 0.86,
      ambientColor: 0x465066, ambientIntensity: 0.76,
      moonColor: 0xaebbd0, moonIntensity: 0.30,
      exposure: 1.02, skyTint: 0x4a5058,
      stars: 0.00, moonOpacity: 0.08, moonHaloOpacity: 0.00,
      cloudColor: 0x4a525e
    },
    snow: {
      fogColor: 0x2a3442, fogDensity: 0.0135,
      hemiSky: 0x5a6a8a, hemiGround: 0x101218, hemiIntensity: 0.85,
      ambientColor: 0x323e56, ambientIntensity: 0.66,
      moonColor: 0xc8d8ff, moonIntensity: 0.88,
      exposure: 1.03, skyTint: 0x2e3a4a,
      stars: 0.22, moonOpacity: 0.55, moonHaloOpacity: 0.14,
      cloudColor: 0x5a6478
    },
    ash: {
      fogColor: 0x3a2418, fogDensity: 0.060,
      hemiSky: 0x5a3a2a, hemiGround: 0x160b06, hemiIntensity: 0.78,
      ambientColor: 0x4a2a1e, ambientIntensity: 0.68,
      moonColor: 0xd08a5a, moonIntensity: 0.60,
      exposure: 1.06, skyTint: 0x7a3a24,
      stars: 0.00, moonOpacity: 0.30, moonHaloOpacity: 0.08,
      cloudColor: 0x5a3020
    },
    gale: {
      fogColor: 0x10151d, fogDensity: 0.016,
      hemiSky: 0x3c4a68, hemiGround: 0x0b0b10, hemiIntensity: 0.66,
      ambientColor: 0x242e44, ambientIntensity: 0.46,
      moonColor: 0xa8bce8, moonIntensity: 0.90,
      exposure: 1.04, skyTint: 0xb0bccc,
      stars: 0.50, moonOpacity: 0.75, moonHaloOpacity: 0.18,
      cloudColor: 0x343c4a
    }
  };

  const TYPE_FALLBACK = {
    clear:  { rain: 0, snow: 0, ash: 0, fog: 0.03, cloud: 0.08, intensity: 0.12 },
    rain:   { rain: 0.80, snow: 0, ash: 0, fog: 0.22, cloud: 0.58, intensity: 0.72 },
    storm:  { rain: 1.00, snow: 0, ash: 0, fog: 0.35, cloud: 1.00, intensity: 1.00 },
    fog:    { rain: 0, snow: 0, ash: 0, fog: 1.00, cloud: 0.45, intensity: 0.85 },
    snow:   { rain: 0, snow: 1, ash: 0, fog: 0.38, cloud: 0.82, intensity: 0.92 },
    ash:    { rain: 0, snow: 0, ash: 1, fog: 0.48, cloud: 0.90, intensity: 0.95 },
    gale:   { rain: 0, snow: 0, ash: 0, fog: 0.30, cloud: 0.70, intensity: 0.90 }
  };

  let scene = null, camera = null;
  let ready = false, failed = false, initTries = 0;
  let quality = 1, userQuality = 1;
  let time = 0;
  let floorNow = 0;
  let indoor = false;

  let curType = 'clear';
  let lastType = '';
  let rainAmt = 0, snowAmt = 0, ashAmt = 0, fogAmt = 0;
  let cloudAmt = 0, stormAmt = 0, snowCover = 0;
  let windX = 0, windZ = 0, windSpeed = 0;
  let flashAmt = 0;
  let lightningCount = 0;

  let activeRain = 0, activeSnow = 0, activeAsh = 0, activeFog = 0;
  let activeRainNear = 0;
  let activeSplash = 0, activePrint = 0, activeBolts = 0, activeFogSprites = 0;
  let warningOn = false;

  /* ---------- 纹理 ---------- */
  let texDot = null, texSnow = null, texFog = null, texSplash = null;
  let texPrint = null, texCover = null, texCloud = null, texAsh = null, texAshFlake = null, texLeaf = null;
  let texRainDrop = null;

  /* ---------- 雨 ---------- */
  let rainMesh = null, rainMat = null, rainAttr = null, rainColorAttr = null;
  let nearRainMesh = null, nearRainMat = null, nearRainAttr = null;
  const nearRainDrops = [];
  const MAX_RAIN_NEAR = 220;
  let screenRainMesh = null, screenRainMat = null, screenRainAttr = null;
  const screenRainDrops = [];
  const MAX_SCREEN_RAIN = 150;
  let activeScreenRain = 0;
  const rainDrops = [];
  const RAIN_R = 10;

  /* ---------- 雪 ---------- */
  let snowMesh = null, snowMat = null, snowAttr = null;
  const snowFlakes = [];
  const SNOW_R = 8;

  /* ---------- 灰烬 ---------- */
  const ASH_DARK = 380;
  const ASH_EMBER = 220;
  let ashDarkMesh = null, ashDarkMat = null, ashDarkPos = null;
  let ashEmberMesh = null, ashEmberMat = null, ashEmberPos = null;
  const ashDarkBits = [];
  const ashEmberBits = [];
  let ashGlow = null, ashGlowMat = null;
  let ashSmokeMat = null;
  const ashSmoke = [];
  const ASH_R = 6;

  /* ---------- 大风风线（和灰烬分开计数，gale 截图才看得出来） ---------- */
  let gustMesh = null, gustMat = null, gustAttr = null;
  const gustBits = [];
  const MAX_GUST = 30;
  let activeGust = 0;

  /* ---------- 大风：真正的落叶 / 纸屑 ---------- */
  const LEAF_MAX = 470;
  let leafMesh = null, leafMat = null;
  const leaves = [];
  let activeLeaves = 0;
  const LEAF_COLORS = [0x8a9a3a, 0x6a8a4a, 0xa87a3a, 0xb0703a, 0x9a9282, 0x8a8272, 0xd8d0b8, 0xc08040];

  /* ---------- 雾团 ---------- */
  let fogMesh = null, fogMat = null, fogAttr = null;
  const fogBits = [];
  const FOG_R = 20;

  /* Sprite 雾团：真正的 Sprite 层，负责近景大团雾 */
  const FOG_SPRITES = 5;
  let fogSpriteMat = null;
  const fogSprites = [];

  /* ---------- 水花 ---------- */
  let splashMesh = null, splashMat = null;
  const splashes = [];
  let splashAcc = 0;

  /* ---------- 雪印 ---------- */
  let printMesh = null, printMat = null;
  const prints = [];
  let printAcc = 0;
  let printSide = 1;

  /* ---------- 积雪 ---------- */
  let coverMesh = null, coverMat = null, coverTexObj = null;

  /* ---------- 雷暴云 ---------- */
  let cloud1 = null, cloud2 = null, cloudMat1 = null, cloudMat2 = null;
  let cloudTexObj = null;
  const cloudColor = new THREE.Color(0x38404e);
  const cloudTargetColor = new THREE.Color(0x38404e);

  /* ---------- 闪电 ---------- */
  let boltMesh = null, boltMat = null, boltPos = null, boltCol = null;
  const boltVisuals = [];
  const seenBolts = {};

  /* 屏幕空间雷柱：第三人称俯视时，世界里的雷柱上半截常在画面外。
     这里再画一条贴着镜头的分叉折线，保证任何机位都能看到闪电。 */
  let sboltMesh = null, sboltMat = null, sboltPos = null, sboltCol = null;
  const sboltVisuals = [];
  const MAX_SBOLT_SEG = 120;
  let activeScreenBolts = 0;
  const _rng = { s: 1 };
  const _dummy = new THREE.Object3D();
  const _fwd = new THREE.Vector3();
  const ANCHOR = { x: 0, z: 0 };

  /* ---------- 预警 / 补光 ---------- */
  let warnRing = null, warnMat = null;
  let warnDisc = null, warnDiscMat = null;
  let warnLight = null;
  let flashPlate = null, flashMat = null;

  /* =========================================================
     小工具
     ========================================================= */
  function num(v, d){ return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function clamp01(v){ return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function smoothTo(cur, target, dt, rate){
    const k = 1 - Math.exp(-Math.max(0, dt) * (rate || 4));
    return cur + (target - cur) * k;
  }
  function tileCharAt(x, y, floor){
    try{
      if (typeof tileFloorKind === 'function'){
        return tileFloorKind(Math.floor(x), Math.floor(y));
      }
      const m = (typeof MAP !== 'undefined') ? MAP[floor || 0] : null;
      if (!m || !m.grid) return '#';
      const cx = Math.floor(x), cy = Math.floor(y);
      if (cy < 0 || cy >= m.grid.length) return '#';
      const row = m.grid[cy];
      if (!row || cx < 0 || cx >= row.length) return '#';
      return row[cx];
    }catch(e){ return '#'; }
  }
  function outdoorWorld(x, z, floor){
    return !!OUT[tileCharAt(x, z, floor)];
  }
  function computeIndoor(s){
    if (typeof G === 'undefined') return false;
    if(typeof TIDE_MARINA!=='undefined'&&typeof rat!=='undefined'){
      const cover=TIDE_MARINA.shelter(rat.x/TILE,rat.y/TILE);
      if(cover!==null)return cover;
    }
    /* 20× 城市的室内楼层用 'c' 等与室外广场相同的字符；
       不能只靠地格判断，主控的 G.inBuilding 才是权威。 */
    if (G.inBuilding || (typeof BAYRAIL!=='undefined' && BAYRAIL.active())) return true;
    const f = (s && typeof s.floor === 'number') ? s.floor : (G.floor || 0);
    floorNow = f;
    const r = (s && s.rat) ? s.rat : ((typeof rat !== 'undefined') ? rat : null);
    if (!r) return false;
    // 地砖会被家具和破口改变，老商场中庭还沿用了街道地砖。按屋盖判断室内。
    if(typeof W3!=='undefined' && r.x>=0 && r.y>=0 && r.x<WORLD_W*TILE && r.y<WORLD_H*TILE)
      return !r.deck && Number.isFinite(W3.ceilingAt(r.x/TILE,r.y/TILE,floorNow));
    if(floorNow===1)return true;
    try{
      const ch = tileCharAt(r.x / 40, r.y / 40, 0);
      return !OUT[ch];
    }catch(e){ return false; }
  }
  function rngSeed(seed){
    _rng.s = (seed >>> 0) || 1;
  }
  /* 降水体积对准镜头前方：否则 1400 条雨有一半在身后，截图只剩几根 */
  function updateAnchor(){
    if (!camera) return;
    camera.getWorldDirection(_fwd);
    _fwd.y = 0;
    const l = Math.hypot(_fwd.x, _fwd.z);
    if (l < 0.001){ _fwd.x = 0; _fwd.z = -1; }
    else { _fwd.x /= l; _fwd.z /= l; }
    ANCHOR.x = camera.position.x + _fwd.x * 8;
    ANCHOR.z = camera.position.z + _fwd.z * 8;
  }
  function rng(){
    _rng.s = (_rng.s * 1664525 + 1013904223) >>> 0;
    return _rng.s / 4294967296;
  }
  function canvasTex(w, h, draw){
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function softDotTexture(size){
    return canvasTex(size || 64, size || 64, (g, w, h) => {
      const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.75)');
      gr.addColorStop(0.75, 'rgba(255,255,255,0.20)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  }

  function buildTextures(){
    texDot = softDotTexture(64);
    texSnow = canvasTex(48, 48, (g, w, h) => {
      const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.26, 'rgba(240,248,255,0.96)');
      gr.addColorStop(0.62, 'rgba(205,226,255,0.48)');
      gr.addColorStop(0.86, 'rgba(150,180,225,0.16)');
      gr.addColorStop(1, 'rgba(140,175,225,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.translate(w/2, h/2);
      g.strokeStyle = 'rgba(155,185,230,0.70)';
      g.lineWidth = 2.4;
      for (let i = 0; i < 6; i++){
        g.rotate(Math.PI / 3);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -w * 0.33); g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.95)';
      g.lineWidth = 1.1;
      for (let i = 0; i < 6; i++){
        g.rotate(Math.PI / 3);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -w * 0.30); g.stroke();
      }
    });
    texAsh = canvasTex(32, 32, (g, w, h) => {
      const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.55)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
    texAshFlake = canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      /* 不规则暗灰碎片：多个偏移小多边形叠在一起 */
      for (let k = 0; k < 5; k++){
        g.save();
        g.translate(w/2 + (Math.random() - 0.5) * 12, h/2 + (Math.random() - 0.5) * 12);
        g.rotate(Math.random() * Math.PI * 2);
        g.beginPath();
        const n = 5 + ((Math.random() * 3) | 0);
        for (let i = 0; i < n; i++){
          const a = i / n * Math.PI * 2;
          const r = w * (0.10 + Math.random() * 0.18);
          const px = Math.cos(a) * r, py = Math.sin(a) * r;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.fillStyle = 'rgba(255,255,255,' + (0.22 + Math.random() * 0.30).toFixed(3) + ')';
        g.fill();
        g.restore();
      }
    });
    texFog = canvasTex(128, 128, (g, w, h) => {
      for (let i = 0; i < 9; i++){
        const x = w * (0.25 + Math.random() * 0.5);
        const y = h * (0.25 + Math.random() * 0.5);
        const r = w * (0.18 + Math.random() * 0.26);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.30)');
        gr.addColorStop(0.55, 'rgba(255,255,255,0.13)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    });
    texSplash = canvasTex(64, 64, (g, w, h) => {
      g.strokeStyle = 'rgba(255,255,255,0.90)';
      g.lineWidth = 2.4;
      /* 不规则的水花环：半径抖动，不是完美圆 */
      for (let i = 0; i < 11; i++){
        const a0 = i / 11 * Math.PI * 2;
        const a1 = a0 + 0.38 + Math.random() * 0.32;
        const r = w * (0.25 + Math.random() * 0.10);
        g.beginPath(); g.arc(w/2, h/2, r, a0, a1); g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(w/2, h/2, w*0.40, 0, Math.PI*2); g.stroke();
      /* 溅起的小水珠 */
      g.fillStyle = 'rgba(255,255,255,0.65)';
      for (let i = 0; i < 7; i++){
        const a = Math.random() * Math.PI * 2;
        const r = w * (0.28 + Math.random() * 0.18);
        g.beginPath(); g.arc(w/2 + Math.cos(a)*r, h/2 + Math.sin(a)*r, 1 + Math.random()*2, 0, Math.PI*2); g.fill();
      }
      const gr = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w*0.22);
      gr.addColorStop(0, 'rgba(255,255,255,0.30)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(w/2, h/2, w*0.22, 0, Math.PI*2); g.fill();
    });
    texRainDrop = canvasTex(16, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(210,235,255,0)');
      gr.addColorStop(0.18, 'rgba(225,242,255,0.55)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.98)');
      gr.addColorStop(0.9, 'rgba(190,225,255,0.75)');
      gr.addColorStop(1, 'rgba(170,210,255,0)');
      g.fillStyle = gr;
      g.fillRect(w * 0.32, 0, w * 0.36, h);
    });
    texPrint = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = 'rgba(255,255,255,0.92)';
      /* 老鼠脚印：一个掌垫 + 三个脚趾 */
      g.beginPath(); g.ellipse(w*0.50, h*0.62, w*0.20, h*0.13, 0, 0, Math.PI*2); g.fill();
      g.beginPath(); g.ellipse(w*0.30, h*0.30, w*0.075, h*0.10, -0.5, 0, Math.PI*2); g.fill();
      g.beginPath(); g.ellipse(w*0.50, h*0.24, w*0.075, h*0.10, 0, 0, Math.PI*2); g.fill();
      g.beginPath(); g.ellipse(w*0.70, h*0.30, w*0.075, h*0.10, 0.5, 0, Math.PI*2); g.fill();
    });
    texLeaf = canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.96)';
      g.beginPath();
      g.moveTo(w * 0.50, h * 0.06);
      g.bezierCurveTo(w * 0.94, h * 0.24, w * 0.82, h * 0.72, w * 0.50, h * 0.94);
      g.bezierCurveTo(w * 0.18, h * 0.72, w * 0.06, h * 0.24, w * 0.50, h * 0.06);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.20)';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(w * 0.50, h * 0.14); g.lineTo(w * 0.50, h * 0.92); g.stroke();
      g.lineWidth = 0.8;
      for (let i = 0; i < 4; i++){
        const y = h * (0.30 + i * 0.14);
        g.beginPath(); g.moveTo(w * 0.50, y); g.lineTo(w * (0.30 - i * 0.02), y + h * 0.05); g.stroke();
        g.beginPath(); g.moveTo(w * 0.50, y); g.lineTo(w * (0.70 + i * 0.02), y + h * 0.05); g.stroke();
      }
    });
    texCover = canvasTex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 60; i++){
        const x = Math.random() * w, y = Math.random() * h;
        const r = 8 + Math.random() * 22;
        const a = 0.08 + Math.random() * 0.16;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(220,232,248,' + a.toFixed(3) + ')');
        gr.addColorStop(0.55, 'rgba(200,215,235,' + (a * 0.5).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 120; i++){
        g.fillStyle = 'rgba(230,240,255,' + (0.04 + Math.random() * 0.10).toFixed(3) + ')';
        g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3);
      }
    });
    texCloud = canvasTex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 90; i++){
        const x = Math.random() * w, y = Math.random() * h;
        const r = 16 + Math.random() * 60;
        const a = 0.05 + Math.random() * 0.20;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
        gr.addColorStop(0.5, 'rgba(255,255,255,' + (a * 0.55).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    });
  }

  /* =========================================================
     构建
     ========================================================= */
  function buildRain(){
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_RAIN * 2 * 3);
    const col = new Float32Array(MAX_RAIN * 2 * 3);
    rainAttr = new THREE.BufferAttribute(pos, 3);
    rainAttr.setUsage(THREE.DynamicDrawUsage);
    rainColorAttr = new THREE.BufferAttribute(col, 3);
    rainColorAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', rainAttr);
    geo.setAttribute('color', rainColorAttr);
    geo.setDrawRange(0, 0);
    rainMat = new THREE.LineBasicMaterial({
      color: 0xbcdcff, transparent: true, opacity: 0.36,
      vertexColors: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    rainMesh = new THREE.LineSegments(geo, rainMat);
    rainMesh.frustumCulled = false;
    rainMesh.renderOrder = 8;
    rainMesh.visible = false;
    scene.add(rainMesh);

    for (let i = 0; i < MAX_RAIN; i++){
      rainDrops.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 13 + Math.random() * 9,
        seed: Math.random()
      });
    }

    /* 近景雨滴：真正的粗水滴（点精灵），让近处雨不只是一根 1px 线 */
    const ngeo = new THREE.BufferGeometry();
    nearRainAttr = new THREE.BufferAttribute(new Float32Array(MAX_RAIN_NEAR * 3), 3);
    nearRainAttr.setUsage(THREE.DynamicDrawUsage);
    ngeo.setAttribute('position', nearRainAttr);
    const nSizes = new Float32Array(MAX_RAIN_NEAR);
    const nAlphas = new Float32Array(MAX_RAIN_NEAR);
    ngeo.setAttribute('aSize', new THREE.BufferAttribute(nSizes, 1));
    ngeo.setAttribute('aAlpha', new THREE.BufferAttribute(nAlphas, 1));
    ngeo.setDrawRange(0, 0);
    nearRainMat = ashPointMat(texRainDrop, 0xd8ecff, 5, 12, THREE.AdditiveBlending, 0.82);
    nearRainMesh = new THREE.Points(ngeo, nearRainMat);
    nearRainMesh.frustumCulled = false;
    nearRainMesh.renderOrder = 9;
    nearRainMesh.visible = false;
    scene.add(nearRainMesh);

    for (let i = 0; i < MAX_RAIN_NEAR; i++){
      nSizes[i] = 0.018 + Math.random() * 0.016;
      nAlphas[i] = 0.34 + Math.random() * 0.24;
      nearRainDrops.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 14 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2
      });
    }

    /* 屏幕空间雨幕：树冠/雨棚再厚也能看见雨，保证玩家视角的雨感 */
    const sgeo = new THREE.BufferGeometry();
    screenRainAttr = new THREE.BufferAttribute(new Float32Array(MAX_SCREEN_RAIN * 4 * 3), 3);
    screenRainAttr.setUsage(THREE.DynamicDrawUsage);
    sgeo.setAttribute('position', screenRainAttr);
    sgeo.setDrawRange(0, 0);
    screenRainMat = new THREE.LineBasicMaterial({
      color: 0xcfe6ff, transparent: true, opacity: 0.38,
      depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    screenRainMesh = new THREE.LineSegments(sgeo, screenRainMat);
    screenRainMesh.frustumCulled = false;
    screenRainMesh.renderOrder = 1000;
    screenRainMesh.visible = false;
    scene.add(screenRainMesh);
    for (let i = 0; i < MAX_SCREEN_RAIN; i++){
      screenRainDrops.push({
        x: Math.random() * 2 - 1,
        y: Math.random() * 2 - 1,
        speed: 1.6 + Math.random() * 1.8,
        len: 0.016 + Math.random() * 0.045,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildSnow(){
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_SNOW * 3);
    const sizes = new Float32Array(MAX_SNOW);
    const alphas = new Float32Array(MAX_SNOW);
    const phases = new Float32Array(MAX_SNOW);
    snowAttr = new THREE.BufferAttribute(pos, 3);
    snowAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', snowAttr);
    const sizeAttr = new THREE.BufferAttribute(sizes, 1);
    const alphaAttr = new THREE.BufferAttribute(alphas, 1);
    const phaseAttr = new THREE.BufferAttribute(phases, 1);
    geo.setAttribute('aSize', sizeAttr);
    geo.setAttribute('aAlpha', alphaAttr);
    geo.setAttribute('aPhase', phaseAttr);
    geo.setDrawRange(0, 0);

    snowMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texSnow },
        uColor: { value: new THREE.Color(0xe8f2ff) },
        uOpacity: { value: 0.85 },
        uScale: { value: 800 },
        uMin: { value: 2 },
        uMax: { value: 8 },
        uTime: { value: 0 }
      },
      vertexShader: [
        'attribute float aSize;',
        'attribute float aAlpha;',
        'attribute float aPhase;',
        'uniform float uScale;',
        'uniform float uMin;',
        'uniform float uMax;',
        'uniform float uTime;',
        'varying float vA;',
        'void main(){',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  gl_PointSize = clamp(aSize * uScale / max(0.5, -mv.z), uMin, uMax);',
        '  gl_Position = projectionMatrix * mv;',
        '  vA = aAlpha * (0.85 + 0.15 * sin(uTime * 2.0 + aPhase));',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uMap;',
        'uniform vec3 uColor;',
        'uniform float uOpacity;',
        'varying float vA;',
        'void main(){',
        '  vec4 t = texture2D(uMap, gl_PointCoord);',
        '  float a = t.a * uOpacity * vA;',
        '  if (a < 0.02) discard;',
        '  gl_FragColor = vec4(uColor * (0.88 + 0.12 * t.r), a);',
        '}'
      ].join('\n'),
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.NormalBlending, fog: false
    });
    snowMesh = new THREE.Points(geo, snowMat);
    snowMesh.frustumCulled = false;
    snowMesh.renderOrder = 9;
    snowMesh.visible = false;
    scene.add(snowMesh);

    for (let i = 0; i < MAX_SNOW; i++){
      const sz = 0.045 + Math.random() * 0.075;
      const al = 0.70 + Math.random() * 0.25;
      const ph = Math.random() * Math.PI * 2;
      sizes[i] = sz;
      alphas[i] = al;
      phases[i] = ph;
      snowFlakes.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 1.5 + Math.random() * 1.8,
        phase: ph,
        swirl: 0.35 + Math.random() * 0.75
      });
    }
  }

  function ashPointMat(map, color, minPx, maxPx, blending, opacity){
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
        uScale: { value: 800 },
        uMin: { value: minPx },
        uMax: { value: maxPx }
      },
      vertexShader: [
        'attribute float aSize;',
        'attribute float aAlpha;',
        'uniform float uScale;',
        'uniform float uMin;',
        'uniform float uMax;',
        'varying float vA;',
        'void main(){',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  gl_PointSize = clamp(aSize * uScale / max(0.5, -mv.z), uMin, uMax);',
        '  gl_Position = projectionMatrix * mv;',
        '  vA = aAlpha;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uMap;',
        'uniform vec3 uColor;',
        'uniform float uOpacity;',
        'varying float vA;',
        'void main(){',
        '  vec4 t = texture2D(uMap, gl_PointCoord);',
        '  float a = t.a * uOpacity * vA;',
        '  if (a < 0.02) discard;',
        '  gl_FragColor = vec4(uColor * (0.85 + 0.15 * t.r), a);',
        '}'
      ].join('\n'),
      transparent: true, depthWrite: false, depthTest: true,
      blending: blending, fog: false
    });
  }

  function buildAsh(){
    /* 暗灰碎片：NormalBlending，黑底上也能看到形状 */
    const dgeo = new THREE.BufferGeometry();
    ashDarkPos = new Float32Array(ASH_DARK * 3);
    const dSizes = new Float32Array(ASH_DARK);
    const dAlphas = new Float32Array(ASH_DARK);
    const dPosAttr = new THREE.BufferAttribute(ashDarkPos, 3);
    dPosAttr.setUsage(THREE.DynamicDrawUsage);
    dgeo.setAttribute('position', dPosAttr);
    dgeo.setAttribute('aSize', new THREE.BufferAttribute(dSizes, 1));
    dgeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlphas, 1));
    dgeo.setDrawRange(0, 0);
    ashDarkMat = ashPointMat(texAshFlake, 0x9a9084, 6, 13, THREE.NormalBlending, 1.0);
    ashDarkMesh = new THREE.Points(dgeo, ashDarkMat);
    ashDarkMesh.frustumCulled = false;
    ashDarkMesh.renderOrder = 11;
    ashDarkMesh.visible = false;
    scene.add(ashDarkMesh);

    for (let i = 0; i < ASH_DARK; i++){
      const sz = 0.085 + Math.random() * 0.075;
      const al = 0.50 + Math.random() * 0.35;
      dSizes[i] = sz;
      dAlphas[i] = al;
      ashDarkBits.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 0.28 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2
      });
    }

    /* 亮橙火星：AdditiveBlending，上升后受重力飘落 */
    const egeo = new THREE.BufferGeometry();
    ashEmberPos = new Float32Array(ASH_EMBER * 3);
    const eSizes = new Float32Array(ASH_EMBER);
    const eAlphas = new Float32Array(ASH_EMBER);
    const ePosAttr = new THREE.BufferAttribute(ashEmberPos, 3);
    ePosAttr.setUsage(THREE.DynamicDrawUsage);
    egeo.setAttribute('position', ePosAttr);
    egeo.setAttribute('aSize', new THREE.BufferAttribute(eSizes, 1));
    egeo.setAttribute('aAlpha', new THREE.BufferAttribute(eAlphas, 1));
    egeo.setDrawRange(0, 0);
    ashEmberMat = ashPointMat(texAsh, 0xff6a10, 5, 14, THREE.AdditiveBlending, 1.0);
    ashEmberMesh = new THREE.Points(egeo, ashEmberMat);
    ashEmberMesh.frustumCulled = false;
    ashEmberMesh.renderOrder = 12;
    ashEmberMesh.visible = false;
    scene.add(ashEmberMesh);

    for (let i = 0; i < ASH_EMBER; i++){
      const sz = 0.060 + Math.random() * 0.050;
      const al = 0.70 + Math.random() * 0.30;
      eSizes[i] = sz;
      eAlphas[i] = al;
      ashEmberBits.push({
        x: 0, y: 0, z: 0, init: false,
        vy: 0.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2
      });
    }

    /* 整条街的暗红天光 / 余烬背光 */
    ashGlowMat = new THREE.SpriteMaterial({
      map: texFog, color: 0x9a3a18, transparent: true, opacity: 0,
      depthWrite: false, depthTest: true, fog: false
    });
    ashGlow = new THREE.Sprite(ashGlowMat);
    ashGlow.visible = false;
    ashGlow.scale.set(22, 8, 1);
    ashGlow.renderOrder = 5;
    scene.add(ashGlow);

    /* 4 团低空灰烟，让整条街像在冒灰 */
    ashSmokeMat = new THREE.SpriteMaterial({
      map: texFog, color: 0x6a5a50, transparent: true, opacity: 0,
      depthWrite: false, depthTest: true, fog: false
    });
    for (let i = 0; i < 3; i++){
      const s = new THREE.Sprite(ashSmokeMat);
      s.visible = false;
      s.scale.set(14 + i * 2.5, 6 + i * 1.2, 1);
      s.renderOrder = 6;
      scene.add(s);
      ashSmoke.push({
        obj: s,
        ox: (i - 1.0) * 7,
        oz: (Math.random() * 2 - 1) * 10,
        y: 1.6 + i * 0.7,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildGust(){
    /* 地面扬尘条：只保留少量 LineSegments，主体交给落叶 InstancedMesh */
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_GUST * 2 * 3);
    gustAttr = new THREE.BufferAttribute(pos, 3);
    gustAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', gustAttr);
    geo.setDrawRange(0, 0);
    gustMat = new THREE.LineBasicMaterial({
      color: 0xd2c0a0, transparent: true, opacity: 0.20,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    gustMesh = new THREE.LineSegments(geo, gustMat);
    gustMesh.frustumCulled = false;
    gustMesh.renderOrder = 8;
    gustMesh.visible = false;
    scene.add(gustMesh);

    for (let i = 0; i < MAX_GUST; i++){
      gustBits.push({
        x: 0, y: 0, z: 0, init: false,
        phase: Math.random() * Math.PI * 2,
        len: 2.4 + Math.random() * 3.0
      });
    }

    /* 480 片落叶/纸屑：小平面 + 每实例颜色 + 翻滚 */
    const lgeo = new THREE.PlaneGeometry(1, 1);
    leafMat = new THREE.MeshBasicMaterial({
      map: texLeaf, color: 0xffffff, transparent: true, opacity: 0.94,
      side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.04, fog: false
    });
    leafMesh = new THREE.InstancedMesh(lgeo, leafMat, LEAF_MAX);
    leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    leafMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LEAF_MAX * 3), 3);
    leafMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    leafMesh.count = 0;
    leafMesh.frustumCulled = false;
    leafMesh.renderOrder = 9;
    leafMesh.visible = false;
    scene.add(leafMesh);

    const col = new THREE.Color();
    const colArr = leafMesh.instanceColor.array;
    for (let i = 0; i < LEAF_MAX; i++){
      col.setHex(LEAF_COLORS[i % LEAF_COLORS.length]);
      colArr[i * 3] = col.r * (0.85 + Math.random() * 0.25);
      colArr[i * 3 + 1] = col.g * (0.85 + Math.random() * 0.25);
      colArr[i * 3 + 2] = col.b * (0.85 + Math.random() * 0.25);
      leaves.push({
        x: 0, y: 0, z: 0, init: false,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 6,
        vry: (Math.random() - 0.5) * 7,
        vrz: (Math.random() - 0.5) * 5,
        sx: 0.16 + Math.random() * 0.12,
        sy: 0.09 + Math.random() * 0.05,
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 0.7
      });
    }
    leafMesh.instanceColor.needsUpdate = true;
  }

  function buildFog(){
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_FOG * 3);
    fogAttr = new THREE.BufferAttribute(pos, 3);
    fogAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', fogAttr);
    geo.setDrawRange(0, 0);
    fogMat = new THREE.PointsMaterial({
      color: 0x8a94a4, size: 11, map: texFog,
      transparent: true, opacity: 0.08, depthWrite: false,
      sizeAttenuation: true, alphaTest: 0.001, fog: false
    });
    fogMesh = new THREE.Points(geo, fogMat);
    fogMesh.frustumCulled = false;
    fogMesh.renderOrder = 6;
    fogMesh.visible = false;
    scene.add(fogMesh);

    for (let i = 0; i < MAX_FOG; i++){
      fogBits.push({
        x: 0, y: 0, z: 0, init: false,
        phase: Math.random() * Math.PI * 2,
        drift: 0.10 + Math.random() * 0.25
      });
    }

    /* 6 个大雾团 Sprite，贴着镜头前方慢慢漂 */
    fogSpriteMat = new THREE.SpriteMaterial({
      map: texFog, color: 0x9aa4b4, transparent: true, opacity: 0,
      depthWrite: false, fog: false
    });
    for (let i = 0; i < FOG_SPRITES; i++){
      const s = new THREE.Sprite(fogSpriteMat);
      s.visible = false;
      s.scale.set(15, 7, 1);
      s.renderOrder = 6;
      scene.add(s);
      fogSprites.push({
        obj: s,
        ox: (Math.random() * 2 - 1) * 12,
        oz: (Math.random() * 2 - 1) * 12,
        y: 1.8 + Math.random() * 3.6,
        phase: Math.random() * Math.PI * 2,
        drift: 0.05 + Math.random() * 0.15,
        scale: 12 + Math.random() * 10
      });
    }
  }

  function buildSplashes(){
    const geo = new THREE.PlaneGeometry(1, 1);
    splashMat = new THREE.MeshBasicMaterial({
      map: texSplash, color: 0xffffff, transparent: true, opacity: 0.36,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    splashMesh = new THREE.InstancedMesh(geo, splashMat, MAX_SPLASH);
    splashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    splashMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPLASH * 3), 3);
    splashMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    splashMesh.count = 0;
    splashMesh.frustumCulled = false;
    splashMesh.renderOrder = 7;
    scene.add(splashMesh);

    for (let i = 0; i < MAX_SPLASH; i++) splashes.push({ x: 0, z: 0, life: 0, max: 1, scale: 1 });
  }

  function buildPrints(){
    const geo = new THREE.PlaneGeometry(0.19, 0.15);
    printMat = new THREE.MeshBasicMaterial({
      map: texPrint, color: 0xffffff, transparent: true, opacity: 0.55,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    printMesh = new THREE.InstancedMesh(geo, printMat, MAX_PRINT);
    printMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    printMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PRINT * 3), 3);
    printMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    printMesh.count = 0;
    printMesh.frustumCulled = false;
    printMesh.renderOrder = 5;
    scene.add(printMesh);

    for (let i = 0; i < MAX_PRINT; i++) prints.push({ x: 0, z: 0, rot: 0, life: 0, max: 1 });
  }

  function buildCover(){
    coverTexObj = texCover;
    coverTexObj.wrapS = THREE.RepeatWrapping;
    coverTexObj.wrapT = THREE.RepeatWrapping;
    coverTexObj.repeat.set(2, 2);
    coverMat = new THREE.MeshBasicMaterial({
      map: coverTexObj, color: 0x9fb4cc, transparent: true, opacity: 0,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
      polygonOffsetUnits: -3, side: THREE.DoubleSide
    });
    coverMesh = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), coverMat);
    coverMesh.rotation.x = -Math.PI / 2;
    coverMesh.position.y = 0.022;
    coverMesh.renderOrder = 4;
    coverMesh.visible = false;
    scene.add(coverMesh);
  }

  function buildClouds(){
    cloudTexObj = texCloud;
    cloudTexObj.wrapS = THREE.RepeatWrapping;
    cloudTexObj.wrapT = THREE.RepeatWrapping;
    cloudTexObj.repeat.set(2.5, 2.5);

    cloudMat1 = new THREE.MeshBasicMaterial({
      map: cloudTexObj, color: cloudColor.getHex(), transparent: true, opacity: 0,
      depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    cloud1 = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), cloudMat1);
    cloud1.rotation.x = Math.PI / 2;
    cloud1.position.y = 28;
    cloud1.renderOrder = -7;
    cloud1.visible = false;
    scene.add(cloud1);

    cloudMat2 = new THREE.MeshBasicMaterial({
      map: cloudTexObj, color: cloudTargetColor.getHex(), transparent: true, opacity: 0,
      depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    cloud2 = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), cloudMat2);
    cloud2.rotation.x = Math.PI / 2;
    cloud2.position.y = 22;
    cloud2.renderOrder = -6;
    cloud2.visible = false;
    scene.add(cloud2);
  }

  function buildBolts(){
    const geo = new THREE.BufferGeometry();
    boltPos = new Float32Array(MAX_BOLT_SEG * 2 * 3);
    boltCol = new Float32Array(MAX_BOLT_SEG * 2 * 3);
    const pa = new THREE.BufferAttribute(boltPos, 3);
    const ca = new THREE.BufferAttribute(boltCol, 3);
    pa.setUsage(THREE.DynamicDrawUsage);
    ca.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pa);
    geo.setAttribute('color', ca);
    geo.setDrawRange(0, 0);
    boltMat = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.95,
      depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    boltMesh = new THREE.LineSegments(geo, boltMat);
    boltMesh.frustumCulled = false;
    boltMesh.renderOrder = 30;
    boltMesh.visible = false;
    scene.add(boltMesh);

    /* 屏幕空间闪电 */
    const sgeo = new THREE.BufferGeometry();
    sboltPos = new Float32Array(MAX_SBOLT_SEG * 2 * 3);
    sboltCol = new Float32Array(MAX_SBOLT_SEG * 2 * 3);
    const spa = new THREE.BufferAttribute(sboltPos, 3);
    const sca = new THREE.BufferAttribute(sboltCol, 3);
    spa.setUsage(THREE.DynamicDrawUsage);
    sca.setUsage(THREE.DynamicDrawUsage);
    sgeo.setAttribute('position', spa);
    sgeo.setAttribute('color', sca);
    sgeo.setDrawRange(0, 0);
    sboltMat = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.98,
      depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    sboltMesh = new THREE.LineSegments(sgeo, sboltMat);
    sboltMesh.frustumCulled = false;
    sboltMesh.renderOrder = 1002;
    sboltMesh.visible = false;
    scene.add(sboltMesh);
  }

  function buildWarning(){
    warnMat = new THREE.MeshBasicMaterial({
      color: 0xffd9a0, transparent: true, opacity: 0.7,
      depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    warnRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 28), warnMat);
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.renderOrder = 25;
    warnRing.visible = false;
    scene.add(warnRing);

    warnDiscMat = new THREE.MeshBasicMaterial({
      map: texDot, color: 0xffc878, transparent: true, opacity: 0.28,
      depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    warnDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), warnDiscMat);
    warnDisc.rotation.x = -Math.PI / 2;
    warnDisc.renderOrder = 24;
    warnDisc.visible = false;
    scene.add(warnDisc);

    warnLight = new THREE.PointLight(0xffcf88, 0, 12, 2);
    warnLight.userData.downBeam=1.33;
    scene.add(warnLight);
  }

  function buildFlash(){
    flashMat = new THREE.MeshBasicMaterial({
      color: 0xdfeaff, transparent: true, opacity: 0,
      depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    flashPlate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flashMat);
    flashPlate.renderOrder = 999;
    flashPlate.visible = false;
    flashPlate.frustumCulled = false;
    scene.add(flashPlate);
  }

  function buildAll(){
    buildTextures();
    buildRain();
    buildSnow();
    buildAsh();
    buildGust();
    buildFog();
    buildSplashes();
    buildPrints();
    buildCover();
    buildClouds();
    buildBolts();
    buildWarning();
    buildFlash();
  }

  /* =========================================================
     状态读取
     ========================================================= */
  function readState(s, dt){
    const raw = s || {};
    /* 主控传的是 { rat, floor, weather, ... }；也兼容直接传 G.weather */
    const st = (raw.weather && typeof raw.weather === 'object')
      ? raw.weather
      : (raw.type ? raw : ((typeof G !== 'undefined' && G.weather) ? G.weather : {}));
    curType = (typeof st.type === 'string' && MOODS[st.type]) ? st.type : 'clear';
    const fb = TYPE_FALLBACK[curType] || TYPE_FALLBACK.clear;

    const targetRain = clamp01(num(st.rain, fb.rain));
    const targetSnow = clamp01(num(st.snow, fb.snow));
    const targetAsh = clamp01(num(st.ash, fb.ash));
    const targetFog = clamp01(num(st.fogAmt, fb.fog));
    const targetCloud = clamp01(num(st.cloud, fb.cloud));

    const typeChanged = curType !== lastType;
    const blend = num(st.blend, 1);
    const snap = typeChanged && (lastType === '' || blend >= 0.999);

    const rate = 4.2;
    if (snap){
      rainAmt = targetRain; snowAmt = targetSnow; ashAmt = targetAsh;
      fogAmt = targetFog; cloudAmt = targetCloud;
    } else {
      rainAmt = smoothTo(rainAmt, targetRain, dt, rate);
      snowAmt = smoothTo(snowAmt, targetSnow, dt, rate);
      ashAmt = smoothTo(ashAmt, targetAsh, dt, rate);
      fogAmt = smoothTo(fogAmt, targetFog, dt, rate);
      cloudAmt = smoothTo(cloudAmt, targetCloud, dt, rate);
    }
    const targetStorm = (curType === 'storm') ? clamp01(num(st.intensity, 1)) : 0;
    stormAmt = snap ? targetStorm : smoothTo(stormAmt, targetStorm, dt, 3.2);

    snowCover = clamp01(num(st.snowCover, 0));
    const w = st.wind;
    if (w && isFinite(w.x) && isFinite(w.y)){
      windX = w.x; windZ = w.y;
    } else {
      windX = 0; windZ = 0;
    }
    windSpeed = num(st.windSpeed, Math.hypot(windX, windZ));

    /* 室内：所有降水归零 */
    if (indoor){
      rainAmt = 0; snowAmt = 0; ashAmt = 0;
      fogAmt *= 0.2;
    }

    return { st, snap, typeChanged };
  }

  /* =========================================================
     雨
     ========================================================= */
  function spawnRain(d, cx, cz){
    d.x = cx + (Math.random() * 2 - 1) * RAIN_R;
    d.z = cz + (Math.random() * 2 - 1) * RAIN_R;
    d.y = 2 + Math.random() * 15;
    d.init = true;
  }

  function screenRainCount(){
    return indoor ? 0 : Math.round(MAX_SCREEN_RAIN * clamp01(rainAmt) * (curType === 'storm' ? 1 : 0.95) * quality);
  }

  function updateRain(dt){
    /* 世界雨线 + 屏幕雨线合计不超过 1400 段；近景雨幕负责可读性 */
    const baseTarget = indoor ? 0 : Math.round(MAX_RAIN * clamp01(rainAmt) * quality);
    const target = Math.max(0, baseTarget - screenRainCount() * 2);
    activeRain = target;
    if (!target || !camera){
      rainMesh.visible = false;
      rainMesh.geometry.setDrawRange(0, 0);
      return;
    }
    rainMesh.visible = true;
    rainMat.opacity = 0.28 + 0.10 * rainAmt;

    const cx = ANCHOR.x, cz = ANCHOR.z;
    const storm = (curType === 'storm');
    const speedK = storm ? 1.22 : 1.0;
    const vx = windX * (storm ? 1.05 : 0.85);
    const vz = windZ * (storm ? 1.05 : 0.85);
    const arr = rainAttr.array;
    const carr = rainColorAttr.array;
    let n = 0;

    for (let i = 0; i < MAX_RAIN; i++){
      const d = rainDrops[i];
      if (!d.init) spawnRain(d, cx, cz);

      d.x += vx * dt;
      d.z += vz * dt;
      d.y -= d.fall * speedK * dt;

      /* 跟着镜头卷动，保证镜头附近始终有雨 */
      if (d.x - cx > RAIN_R) d.x -= RAIN_R * 2;
      else if (d.x - cx < -RAIN_R) d.x += RAIN_R * 2;
      if (d.z - cz > RAIN_R) d.z -= RAIN_R * 2;
      else if (d.z - cz < -RAIN_R) d.z += RAIN_R * 2;

      if (d.y < 0.05){
        d.y = 8 + Math.random() * 5;
        d.x = cx + (Math.random() * 2 - 1) * RAIN_R;
        d.z = cz + (Math.random() * 2 - 1) * RAIN_R;
      }

      /* 离镜头太近的雨线会拉成横跨屏幕的长线，看起来像闪电 */
      const rdx = d.x - camera.position.x, rdz = d.z - camera.position.z;
      if (rdx * rdx + rdz * rdz < 9){
        d.x = cx + (Math.random() * 2 - 1) * RAIN_R;
        d.z = cz + (Math.random() * 2 - 1) * RAIN_R;
      }

      if (i < target){
        const vy = -d.fall * speedK;
        const near = Math.max(0, 1.25 - Math.hypot(d.x - camera.position.x, d.z - camera.position.z) / 22);
        const len = (0.85 + d.seed * 1.10) * (1 + near * 0.35);
        const vl = Math.sqrt(vx*vx + vy*vy + vz*vz) || 1;
        const k = len / vl;
        const j = n * 6;
        arr[j]     = d.x;
        arr[j + 1] = d.y;
        arr[j + 2] = d.z;
        arr[j + 3] = d.x - vx * k;
        arr[j + 4] = d.y - vy * k;
        arr[j + 5] = d.z - vz * k;
        const br = 0.68 + near * 0.38;
        carr[j] = br; carr[j + 1] = br * 1.04; carr[j + 2] = br * 1.12;
        carr[j + 3] = br * 0.26; carr[j + 4] = br * 0.30; carr[j + 5] = br * 0.36;
        n++;
      }
    }
    rainAttr.needsUpdate = true;
    rainColorAttr.needsUpdate = true;
    rainMesh.geometry.setDrawRange(0, n * 2);
  }

  function updateNearRain(dt){
    const target = indoor ? 0 : Math.round(MAX_RAIN_NEAR * clamp01(rainAmt) * quality);
    activeRainNear = target;
    if (!target || !camera){
      nearRainMesh.visible = false;
      nearRainMesh.geometry.setDrawRange(0, 0);
      return;
    }
    nearRainMesh.visible = true;
    const dpr = (typeof R3 !== 'undefined' && R3 && R3.pixelRatio) ? R3.pixelRatio : 1;
    const fov = camera.fov * Math.PI / 180;
    const pxScale = (R3.renderer && R3.renderer.domElement)
      ? R3.renderer.domElement.height / (2 * Math.tan(fov / 2))
      : 800;
    nearRainMat.uniforms.uScale.value = pxScale;
    nearRainMat.uniforms.uMin.value = 4 * dpr;
    nearRainMat.uniforms.uMax.value = 9 * dpr;
    nearRainMat.uniforms.uOpacity.value = 0.38 + 0.14 * rainAmt;

    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const storm = (curType === 'storm');
    const speedK = storm ? 1.20 : 1.0;
    const vx = windX * (storm ? 0.95 : 0.75);
    const vz = windZ * (storm ? 0.95 : 0.75);
    const arr = nearRainAttr.array;
    const R = 6.5;
    let n = 0;
    for (let i = 0; i < MAX_RAIN_NEAR; i++){
      const d = nearRainDrops[i];
      if (!d.init){
        d.x = cx + (Math.random() * 2 - 1) * R;
        d.z = cz + (Math.random() * 2 - 1) * R;
        d.y = 0.25 + Math.random() * 5.2;
        d.init = true;
      }
      d.x += vx * dt;
      d.z += vz * dt;
      d.y -= d.fall * speedK * dt;
      if (d.x - cx > R) d.x -= R * 2;
      else if (d.x - cx < -R) d.x += R * 2;
      if (d.z - cz > R) d.z -= R * 2;
      else if (d.z - cz < -R) d.z += R * 2;
      if (d.y < 0.05){
        d.y = 5 + Math.random() * 3;
        d.x = cx + (Math.random() * 2 - 1) * R;
        d.z = cz + (Math.random() * 2 - 1) * R;
      }
      if (i < target){
        const dx = d.x - cx, dy = d.y - cy, dz = d.z - cz;
        if (dx * dx + dy * dy + dz * dz < 5.29) continue;
        const j = n * 3;
        arr[j] = d.x; arr[j + 1] = d.y; arr[j + 2] = d.z;
        n++;
      }
    }
    nearRainAttr.needsUpdate = true;
    nearRainMesh.geometry.setDrawRange(0, n);
  }

  function updateScreenRain(dt){
    const target = screenRainCount();
    activeScreenRain = target;
    if (!target || !camera){
      screenRainMesh.visible = false;
      screenRainMesh.geometry.setDrawRange(0, 0);
      return;
    }
    screenRainMesh.visible = true;
    screenRainMat.opacity = 0.18 + 0.08 * rainAmt;
    const storm = (curType === 'storm');
    const windSkew = Math.max(-0.12, Math.min(0.12, windX * (storm ? 0.010 : 0.006)));
    const arr = screenRainAttr.array;
    let n = 0;
    for (let i = 0; i < MAX_SCREEN_RAIN; i++){
      const d = screenRainDrops[i];
      d.y -= d.speed * (storm ? 1.22 : 1.0) * dt;
      d.x += windSkew * d.speed * dt;
      if (d.y < -1.12){
        d.y = 1.12 + Math.random() * 0.2;
        d.x = Math.random() * 2 - 1;
      }
      if (d.x > 1.15) d.x -= 2.3;
      else if (d.x < -1.15) d.x += 2.3;
      if (i < target){
        const j = n * 6;
        const L = d.len * (storm ? 1.25 : 1.0);
        arr[j] = d.x;
        arr[j + 1] = d.y;
        arr[j + 2] = 0;
        arr[j + 3] = d.x + windSkew * L * 2.2;
        arr[j + 4] = d.y + L;
        arr[j + 5] = 0;
        /* 第二根微偏移线，雨丝更粗 */
        const k = (n + 1) * 6;
        arr[k] = d.x + 0.0022;
        arr[k + 1] = d.y;
        arr[k + 2] = 0;
        arr[k + 3] = d.x + windSkew * L * 2.2 + 0.0022;
        arr[k + 4] = d.y + L;
        arr[k + 5] = 0;
        n += 2;
        if (n >= MAX_SCREEN_RAIN * 2) break;
      }
    }
    screenRainAttr.needsUpdate = true;
    screenRainMesh.geometry.setDrawRange(0, n * 2);

    screenRainMesh.position.copy(camera.position);
    screenRainMesh.quaternion.copy(camera.quaternion);
    screenRainMesh.translateZ(-0.95);
    const fov = camera.fov * Math.PI / 180;
    const h = 2 * Math.tan(fov / 2) * 0.95;
    screenRainMesh.scale.set(Math.max(0.1, h * camera.aspect * 0.5), Math.max(0.1, h * 0.5), 1);
  }

  /* =========================================================
     雪
     ========================================================= */
  function spawnSnow(s, cx, cz){
    s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
    s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
    s.y = 0.25 + Math.random() * 4.6;
    s.init = true;
  }

  function updateSnow(dt){
    const target = indoor ? 0 : Math.round(MAX_SNOW * clamp01(snowAmt) * quality);
    activeSnow = target;
    if (!target || !camera){
      snowMesh.visible = false;
      snowMesh.geometry.setDrawRange(0, 0);
      return;
    }
    snowMesh.visible = true;
    const dpr = (typeof R3 !== 'undefined' && R3 && R3.pixelRatio) ? R3.pixelRatio : 1;
    const fov = camera.fov * Math.PI / 180;
    const pxScale = (R3.renderer && R3.renderer.domElement)
      ? R3.renderer.domElement.height / (2 * Math.tan(fov / 2))
      : 800;
    snowMat.uniforms.uScale.value = pxScale;
    snowMat.uniforms.uMin.value = 2 * dpr;
    snowMat.uniforms.uMax.value = 10 * dpr;
    snowMat.uniforms.uOpacity.value = 0.78 + 0.18 * snowAmt;
    snowMat.uniforms.uTime.value = time;

    const cx = ANCHOR.x, cz = ANCHOR.z;
    const arr = snowAttr.array;
    let n = 0;
    for (let i = 0; i < MAX_SNOW; i++){
      const s = snowFlakes[i];
      if (!s.init) spawnSnow(s, cx, cz);

      s.y -= s.fall * dt;
      s.x += (Math.sin(time * 1.35 + s.phase) * s.swirl * 0.65 + windX * 0.18) * dt;
      s.z += (Math.cos(time * 1.10 + s.phase) * s.swirl * 0.65 + windZ * 0.18) * dt;

      if (s.x - cx > SNOW_R) s.x -= SNOW_R * 2;
      else if (s.x - cx < -SNOW_R) s.x += SNOW_R * 2;
      if (s.z - cz > SNOW_R) s.z -= SNOW_R * 2;
      else if (s.z - cz < -SNOW_R) s.z += SNOW_R * 2;

      /* 离镜头太近的雪片会变成巨大白斑：推回远处 */
      const ndx = s.x - cx, ndz = s.z - cz;
      if (ndx * ndx + ndz * ndz < 4){
        s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
        s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
        s.y = 4 + Math.random() * 10;
      }

      if (s.y < 0.04){
        s.y = 3.2 + Math.random() * 3.0;
        s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
        s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
      }

      if (i < target){
        const j = n * 3;
        arr[j] = s.x; arr[j + 1] = s.y; arr[j + 2] = s.z;
        n++;
      }
    }
    snowAttr.needsUpdate = true;
    snowMesh.geometry.setDrawRange(0, n);
  }

  /* =========================================================
     灰烬 / 风尘
     ========================================================= */
  function updateAsh(dt){
    const on = !indoor && curType === 'ash';
    const td = on ? Math.round(ASH_DARK * clamp01(ashAmt) * quality) : 0;
    const te = on ? Math.round(ASH_EMBER * clamp01(ashAmt) * quality) : 0;
    activeAsh = td + te;

    if (!camera || activeAsh <= 0){
      ashDarkMesh.visible = false;
      ashEmberMesh.visible = false;
      ashDarkMesh.geometry.setDrawRange(0, 0);
      ashEmberMesh.geometry.setDrawRange(0, 0);
      if (ashGlow) ashGlow.visible = false;
      if (ashSmokeMat) ashSmokeMat.opacity = 0;
      for (const s of ashSmoke) s.obj.visible = false;
      return;
    }

    const dpr = (typeof R3 !== 'undefined' && R3 && R3.pixelRatio) ? R3.pixelRatio : 1;
    const fov = camera.fov * Math.PI / 180;
    const pxScale = (R3.renderer && R3.renderer.domElement)
      ? R3.renderer.domElement.height / (2 * Math.tan(fov / 2))
      : 800;
    ashDarkMat.uniforms.uScale.value = pxScale;
    ashDarkMat.uniforms.uMin.value = 6 * dpr;
    ashDarkMat.uniforms.uMax.value = 13 * dpr;
    ashDarkMat.uniforms.uOpacity.value = 0.92;
    ashEmberMat.uniforms.uScale.value = pxScale;
    ashEmberMat.uniforms.uMin.value = 5 * dpr;
    ashEmberMat.uniforms.uMax.value = 14 * dpr;
    ashEmberMat.uniforms.uOpacity.value = 0.96;

    const cx = ANCHOR.x, cz = ANCHOR.z;
    ashDarkMesh.visible = td > 0;
    let dn = 0;
    const darr = ashDarkPos;
    for (let i = 0; i < ASH_DARK; i++){
      const a = ashDarkBits[i];
      if (!a.init){
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
        a.y = 0.10 + Math.random() * 1.5;
        a.init = true;
      }
      a.y -= a.fall * dt;
      a.x += (windX * 0.55 + Math.sin(time * 1.1 + a.phase) * 0.40) * dt;
      a.z += (windZ * 0.55 + Math.cos(time * 1.3 + a.phase) * 0.40) * dt;
      if (a.x - cx > ASH_R) a.x -= ASH_R * 2;
      else if (a.x - cx < -ASH_R) a.x += ASH_R * 2;
      if (a.z - cz > ASH_R) a.z -= ASH_R * 2;
      else if (a.z - cz < -ASH_R) a.z += ASH_R * 2;
      if (a.y < 0.08){
        a.y = 1.4 + Math.random() * 1.2;
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
      }
      if (i < td){
        const j = dn * 3;
        darr[j] = a.x; darr[j + 1] = a.y; darr[j + 2] = a.z;
        dn++;
      }
    }
    ashDarkMesh.geometry.attributes.position.needsUpdate = true;
    ashDarkMesh.geometry.setDrawRange(0, dn);

    ashEmberMesh.visible = te > 0;
    let en = 0;
    const earr = ashEmberPos;
    for (let i = 0; i < ASH_EMBER; i++){
      const a = ashEmberBits[i];
      if (!a.init){
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
        a.y = 0.08 + Math.random() * 0.8;
        a.init = true;
      }
      a.vy -= 0.40 * dt;
      a.y += a.vy * dt;
      a.x += (windX * 0.38 + Math.sin(time * 1.8 + a.phase) * 0.55) * dt;
      a.z += (windZ * 0.38 + Math.cos(time * 1.5 + a.phase) * 0.55) * dt;
      if (a.x - cx > ASH_R) a.x -= ASH_R * 2;
      else if (a.x - cx < -ASH_R) a.x += ASH_R * 2;
      if (a.z - cz > ASH_R) a.z -= ASH_R * 2;
      else if (a.z - cz < -ASH_R) a.z += ASH_R * 2;
      if (a.y < 0.05 || a.y > 4.2){
        a.y = 0.15 + Math.random() * 1.0;
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
        a.vy = 0.7 + Math.random() * 1.1;
      }
      if (i < te){
        const j = en * 3;
        earr[j] = a.x; earr[j + 1] = a.y; earr[j + 2] = a.z;
        en++;
      }
    }
    ashEmberMesh.geometry.attributes.position.needsUpdate = true;
    ashEmberMesh.geometry.setDrawRange(0, en);

    if (ashGlow){
      ashGlow.visible = true;
      ashGlow.position.set(ANCHOR.x, 2.2, ANCHOR.z);
      ashGlowMat.opacity = 0.10 + 0.06 * clamp01(ashAmt);
    }
    if (ashSmokeMat){
      ashSmokeMat.opacity = 0.11 + 0.08 * clamp01(ashAmt);
      for (let i = 0; i < ashSmoke.length; i++){
        const s = ashSmoke[i];
        s.obj.visible = true;
        s.obj.position.set(
          ANCHOR.x + s.ox + Math.sin(time * 0.18 + s.phase) * 2.0,
          s.y,
          ANCHOR.z + s.oz + Math.cos(time * 0.15 + s.phase) * 1.8
        );
      }
    }
  }

  /* =========================================================
     大风：落叶/纸屑 + 地面扬尘条
     ========================================================= */
  function updateGust(dt){
    const target = (!indoor && curType === 'gale')
      ? Math.round(MAX_GUST * quality) : 0;
    activeGust = target;
    if (!target || !camera){
      gustMesh.visible = false;
      gustMesh.geometry.setDrawRange(0, 0);
      return;
    }
    gustMesh.visible = true;
    gustMat.opacity = 0.22 + 0.10 * Math.min(1, windSpeed / 22);

    const cx = ANCHOR.x, cz = ANCHOR.z;
    const arr = gustAttr.array;
    const vx = windX * 1.35;
    const vz = windZ * 1.35;
    const vl = Math.hypot(vx, vz) || 1;
    let n = 0;
    for (let i = 0; i < MAX_GUST; i++){
      const g = gustBits[i];
      if (!g.init){
        g.x = cx + (Math.random() * 2 - 1) * 14;
        g.z = cz + (Math.random() * 2 - 1) * 14;
        g.y = 0.05 + Math.random() * 0.30;
        g.init = true;
      }
      g.x += vx * dt;
      g.z += vz * dt;
      g.y += Math.sin(time * 2.0 + g.phase) * 0.06 * dt;

      if (g.x - cx > 14) g.x -= 28;
      else if (g.x - cx < -14) g.x += 28;
      if (g.z - cz > 14) g.z -= 28;
      else if (g.z - cz < -14) g.z += 28;
      if (g.y < 0.04) g.y = 0.06 + Math.random() * 0.4;

      if (i < target){
        const j = n * 6;
        const len = g.len * (0.7 + windSpeed / 28);
        arr[j] = g.x;
        arr[j + 1] = g.y;
        arr[j + 2] = g.z;
        arr[j + 3] = g.x - (vx / vl) * len;
        arr[j + 4] = g.y + 0.02;
        arr[j + 5] = g.z - (vz / vl) * len;
        n++;
      }
    }
    gustAttr.needsUpdate = true;
    gustMesh.geometry.setDrawRange(0, n * 2);
  }

  function updateLeaves(dt){
    const target = (!indoor && curType === 'gale')
      ? Math.round(LEAF_MAX * quality) : 0;
    activeLeaves = target;
    if (!target || !camera){
      leafMesh.visible = false;
      leafMesh.count = 0;
      return;
    }
    leafMesh.visible = true;

    const cx = ANCHOR.x, cz = ANCHOR.z;
    for (let i = 0; i < LEAF_MAX; i++){
      const f = leaves[i];
      if (!f.init){
        f.x = cx + (Math.random() * 2 - 1) * 9;
        f.z = cz + (Math.random() * 2 - 1) * 9;
        f.y = 0.25 + Math.random() * 3.4;
        f.init = true;
      }
      const sp = f.speed;
      f.x += windX * (0.95 * sp + 0.25) * dt + Math.sin(time * 1.7 + f.phase) * 0.65 * dt;
      f.z += windZ * (0.95 * sp + 0.25) * dt + Math.cos(time * 1.4 + f.phase) * 0.65 * dt;
      f.y += (Math.sin(time * 2.6 + f.phase) * 0.55 - 0.20) * dt;
      f.rx += f.vrx * dt;
      f.ry += f.vry * dt;
      f.rz += f.vrz * dt;

      if (f.x - cx > 9) f.x -= 18;
      else if (f.x - cx < -9) f.x += 18;
      if (f.z - cz > 9) f.z -= 18;
      else if (f.z - cz < -9) f.z += 18;
      /* 别让叶子贴到镜头上变成一块大色块 */
      const ldx = f.x - camera.position.x, ldz = f.z - camera.position.z;
      if (ldx * ldx + ldz * ldz < 9){
        f.x = cx + (Math.random() * 2 - 1) * 9;
        f.z = cz + (Math.random() * 2 - 1) * 9;
        f.y = 0.4 + Math.random() * 2.8;
      }
      if (f.y < 0.10 || f.y > 5.2){
        f.y = 0.3 + Math.random() * 3.2;
        f.x = cx + (Math.random() * 2 - 1) * 9;
        f.z = cz + (Math.random() * 2 - 1) * 9;
      }

      if (i < target){
        _dummy.position.set(f.x, f.y, f.z);
        _dummy.rotation.set(f.rx, f.ry, f.rz);
        _dummy.scale.set(f.sx, f.sy, 1);
        _dummy.updateMatrix();
        leafMesh.setMatrixAt(i, _dummy.matrix);
      }
    }
    leafMesh.count = target;
    leafMesh.instanceMatrix.needsUpdate = true;
  }

  /* =========================================================
     雾团
     ========================================================= */
  function updateFogPuffs(dt){
    const target = indoor ? 0 : Math.round(MAX_FOG * clamp01(fogAmt) * Math.max(0.35, quality));
    activeFog = target;
    if (!camera){
      fogMesh.visible = false;
      fogMesh.geometry.setDrawRange(0, 0);
      return;
    }

    /* Sprite 雾团：按雾量决定显示几团，避免小雨/大风也铺 5 张大半透明面 */
    const spriteOn = !indoor && fogAmt > 0.10;
    const wantSprites = spriteOn ? Math.max(1, Math.min(FOG_SPRITES, Math.ceil(fogAmt * FOG_SPRITES))) : 0;
    activeFogSprites = wantSprites;
    fogSpriteMat.opacity = spriteOn ? Math.min(0.22, 0.02 + fogAmt * 0.20) : 0;
    for (let i = 0; i < fogSprites.length; i++){
      const f = fogSprites[i];
      const o = f.obj;
      o.visible = i < wantSprites;
      if (!o.visible) continue;
      const sway = Math.sin(time * 0.12 + f.phase) * 1.8;
      o.position.set(ANCHOR.x + f.ox + sway, f.y, ANCHOR.z + f.oz + Math.cos(time * 0.10 + f.phase) * 1.4);
      const sc = f.scale * (0.8 + fogAmt * 0.65);
      o.scale.set(sc, sc * 0.48, 1);
    }

    if (!target){
      fogMesh.visible = false;
      fogMesh.geometry.setDrawRange(0, 0);
      return;
    }
    fogMesh.visible = true;
    fogMat.opacity = 0.035 + 0.085 * clamp01(fogAmt);
    fogMat.size = 7 + 7 * clamp01(fogAmt);

    const cx = ANCHOR.x, cz = ANCHOR.z;
    const arr = fogAttr.array;
    let n = 0;
    for (let i = 0; i < MAX_FOG; i++){
      const f = fogBits[i];
      if (!f.init){
        f.x = cx + (Math.random() * 2 - 1) * FOG_R;
        f.z = cz + (Math.random() * 2 - 1) * FOG_R;
        f.y = 1.1 + Math.random() * 5.4;
        f.init = true;
      }
      f.x += (windX * 0.075 + Math.sin(time * 0.25 + f.phase) * f.drift) * dt;
      f.z += (windZ * 0.075 + Math.cos(time * 0.22 + f.phase) * f.drift) * dt;

      if (f.x - cx > FOG_R) f.x -= FOG_R * 2;
      else if (f.x - cx < -FOG_R) f.x += FOG_R * 2;
      if (f.z - cz > FOG_R) f.z -= FOG_R * 2;
      else if (f.z - cz < -FOG_R) f.z += FOG_R * 2;

      if (i < target){
        const j = n * 3;
        arr[j] = f.x; arr[j + 1] = f.y; arr[j + 2] = f.z;
        n++;
      }
    }
    fogAttr.needsUpdate = true;
    fogMesh.geometry.setDrawRange(0, n);
  }

  /* =========================================================
     水花
     ========================================================= */
  function spawnSplash(cx, cz){
    const a = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * 20;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (!outdoorWorld(x, z, 0)) return;
    let slot = splashes.length >= MAX_SPLASH ? -1 : -1;
    for (let i = 0; i < splashes.length; i++){
      if (splashes[i].life <= 0){ slot = i; break; }
    }
    if (slot < 0) return;
    const s = splashes[slot];
    s.x = x; s.z = z;
    s.max = 0.24 + Math.random() * 0.20;
    s.life = s.max;
    s.scale = 0.70 + Math.random() * 0.50;
  }

  function updateSplashes(dt){
    if (!indoor && floorNow === 0 && rainAmt > 0.06 && camera){
      splashAcc += dt * (70 + 260 * rainAmt) * quality;
      let guard = 0;
      while (splashAcc >= 1 && guard++ < 20){
        splashAcc -= 1;
        spawnSplash(ANCHOR.x, ANCHOR.z);
      }
    } else {
      splashAcc = 0;
    }

    let n = 0;
    const col = splashMesh.instanceColor.array;
    for (let i = 0; i < splashes.length; i++){
      const s = splashes[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) continue;
      const age = 1 - s.life / s.max;
      const sc = (0.08 + age * 0.24) * s.scale * (curType === 'storm' ? 1.18 : 1.0);
      _dummy.position.set(s.x, 0.032, s.z);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(sc, sc, 1);
      _dummy.updateMatrix();
      splashMesh.setMatrixAt(n, _dummy.matrix);
      const a = (1 - age) * 0.36;
      col[n * 3] = a; col[n * 3 + 1] = a * 1.02; col[n * 3 + 2] = a * 1.08;
      n++;
    }
    activeSplash = n;
    splashMesh.count = n;
    splashMesh.instanceMatrix.needsUpdate = true;
    splashMesh.instanceColor.needsUpdate = true;
  }

  /* =========================================================
     雪印
     ========================================================= */
  function spawnPrint(){
    if (typeof rat === 'undefined' || indoor || floorNow !== 0) return;
    const speed = Math.hypot(rat.vx || 0, rat.vy || 0);
    if (speed < 26) return;
    const a = (typeof rat.ang === 'number' && isFinite(rat.ang)) ? rat.ang : 0;
    const perp = a + Math.PI / 2;
    const x = (rat.x + Math.cos(perp) * 5 * printSide) / 40;
    const z = (rat.y + Math.sin(perp) * 5 * printSide) / 40;
    printSide *= -1;
    if (!outdoorWorld(x, z, 0)) return;

    let slot = -1;
    for (let i = 0; i < prints.length; i++){
      if (prints[i].life <= 0){ slot = i; break; }
    }
    if (slot < 0){
      /* 池满时替换最老的一个 */
      let oldest = 0;
      for (let i = 1; i < prints.length; i++){
        if (prints[i].life < prints[oldest].life) oldest = i;
      }
      slot = oldest;
    }
    const p = prints[slot];
    p.x = x; p.z = z;
    p.rot = -a;
    p.max = 7.5;
    p.life = p.max;
  }

  function updatePrints(dt){
    if (!indoor && floorNow === 0 && snowAmt > 0.18 && snowCover > 0.08 && typeof rat !== 'undefined'){
      printAcc += dt;
      if (printAcc >= 0.19){
        printAcc = 0;
        spawnPrint();
      }
    } else {
      printAcc = 0;
    }

    let n = 0;
    const col = printMesh.instanceColor.array;
    if (indoor){
      printMesh.visible = false;
      activePrint = 0;
      return;
    }
    for (let i = 0; i < prints.length; i++){
      const p = prints[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      const age = 1 - p.life / p.max;
      _dummy.position.set(p.x, 0.028, p.z);
      _dummy.rotation.set(-Math.PI / 2, 0, p.rot);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      printMesh.setMatrixAt(n, _dummy.matrix);
      /* 新印子深，旧印子慢慢被雪盖回浅色 */
      const c = 0.22 + age * 0.62;
      col[n * 3] = c; col[n * 3 + 1] = c * 1.02; col[n * 3 + 2] = c * 1.12;
      n++;
    }
    activePrint = n;
    printMesh.count = n;
    printMesh.visible = n > 0;
    printMesh.instanceMatrix.needsUpdate = true;
    printMesh.instanceColor.needsUpdate = true;
  }

  /* =========================================================
     积雪覆盖
     ========================================================= */
  function updateCover(dt){
    if (!camera || indoor || floorNow !== 0){
      coverMesh.visible = false;
      return;
    }
    const on = snowCover > 0.012;
    coverMesh.visible = on;
    if (!on) return;

    coverMat.opacity = Math.min(0.44, snowCover * 0.44);
    coverMesh.position.x = camera.position.x;
    coverMesh.position.z = camera.position.z;
    /* 贴图跟着世界坐标走，镜头平移时不“滑” */
    coverTexObj.offset.x = (camera.position.x / 32) % 1;
    coverTexObj.offset.y = (camera.position.z / 32) % 1;
  }

  /* =========================================================
     雷暴云
     ========================================================= */
  function updateClouds(dt){
    const show = !indoor && cloudAmt > (window.DAY3?.view.day>.5?.54:.02) && camera.position.y<20;
    cloud1.visible = show;
    cloud2.visible = show;
    if (!show || !camera) return;

    const mood = MOODS[curType] || MOODS.clear;
    cloudTargetColor.setHex(mood.cloudColor);
    if(window.DAY3)cloudTargetColor.lerp(DAY3.horizon,DAY3.view.day*.86);
    cloudColor.lerp(cloudTargetColor, Math.min(1, dt * 1.6));

    cloudMat1.color.copy(cloudColor);
    cloudMat2.color.copy(cloudColor);
    cloudMat1.opacity = cloudAmt * 0.62 * (0.65 + 0.35 * stormAmt);
    cloudMat2.opacity = cloudAmt * 0.32;

    cloud1.position.x = camera.position.x;
    cloud1.position.z = camera.position.z;
    cloud2.position.x = camera.position.x + 9;
    cloud2.position.z = camera.position.z - 7;

    cloudTexObj.offset.x += windX * 0.00055 * dt;
    cloudTexObj.offset.y += windZ * 0.00055 * dt;
  }

  /* =========================================================
     闪电折线
     ========================================================= */
  function pushSeg(posArr, colArr, x1, y1, z1, x2, y2, z2, c, state){
    if (state.n >= MAX_BOLT_SEG) return;
    const j = state.n * 6;
    posArr[j] = x1; posArr[j+1] = y1; posArr[j+2] = z1;
    posArr[j+3] = x2; posArr[j+4] = y2; posArr[j+5] = z2;
    colArr[j] = c; colArr[j+1] = c * 1.05; colArr[j+2] = c * 1.15;
    colArr[j+3] = c * 0.9; colArr[j+4] = c; colArr[j+5] = c * 1.1;
    state.n++;
  }

  function buildBolt(b){
    if (boltVisuals.length >= MAX_BOLT_VIS) boltVisuals.shift();
    rngSeed(b.seed || ((b.x || 1) * 2654435761));
    const x0 = (b.x || 0) / 40;
    const z0 = (b.y || 0) / 40;
    const baseY = (b.floor === 1) ? 3.22 : 0.035;
    const topY = 23 + rng() * 5;
    const segs = new Float32Array(MAX_BOLT_SEG * 6);
    const cols = new Float32Array(MAX_BOLT_SEG * 6);
    const state = { n: 0 };

    let x = x0 + (rng() - 0.5) * 4.2;
    let y = topY;
    let z = z0 + (rng() - 0.5) * 4.2;
    const steps = 13 + ((rng() * 5) | 0);
    let zig = rng() < 0.5 ? -1 : 1;

    for (let i = 0; i < steps; i++){
      const t = (i + 1) / steps;
      zig = -zig;
      const jitter = zig * (0.75 + rng() * 1.9) * (1 - t * 0.62);
      const nx = x0 + jitter + (rng() - 0.5) * 0.5;
      const nz = z0 + (rng() - 0.5) * (1.8 * (1 - t) + 0.22);
      const ny = topY + (baseY - topY) * t;
      pushSeg(segs, cols, x, y, z, nx, ny, nz, 1.0, state);
      /* 多叠两条微偏移，绕过 WebGL 固定 1px 线宽，远看像一道有厚度的雷柱 */
      pushSeg(segs, cols, x + 0.09, y, z + 0.09, nx + 0.09, ny, nz + 0.09, 0.62, state);
      pushSeg(segs, cols, x - 0.09, y, z - 0.09, nx - 0.09, ny, nz - 0.09, 0.62, state);

      /* 分叉：主折线中段分出 2–4 段短枝 */
      if ((i === 3 || i === 6 || i === 9) && rng() < 0.8){
        let bx = nx, by = ny, bz = nz;
        const dir = rng() * Math.PI * 2;
        const bn = 3 + ((rng() * 3) | 0);
        for (let k = 0; k < bn; k++){
          const px = bx, py = by, pz = bz;
          bx += Math.cos(dir) * (0.55 + rng() * 1.1);
          bz += Math.sin(dir) * (0.55 + rng() * 1.1);
          by -= (by - baseY) * (0.18 + rng() * 0.12) + rng() * 0.35;
          if (by < baseY + 0.2) by = baseY + 0.2;
          pushSeg(segs, cols, px, py, pz, bx, by, bz, 0.72, state);
        }
      }

      x = nx; y = ny; z = nz;
    }
    /* 收尾：保证主雷柱落到地面 */
    pushSeg(segs, cols, x, y, z, x0, baseY, z0, 0.85, state);

    boltVisuals.push({
      id: b.id,
      x: x0, z: z0,
      segs: segs,
      cols: cols,
      n: state.n,
      life: 0.42,
      max: 0.42
    });
    lightningCount++;
    flashAmt = 1;
  }

  function scanBolts(st){
    const list = st.bolts || ((typeof G !== 'undefined' && G.weather) ? G.weather.bolts : null);
    if (!list || !list.length) return;
    for (let i = 0; i < list.length; i++){
      const b = list[i];
      if (!b) continue;
      const key = (b.id !== undefined ? ('i' + b.id + '|' + Math.round((b.born || 0) * 10)) : ('b' + b.born + '|' + Math.round(b.x) + '|' + Math.round(b.y)));
      if (seenBolts[key]) continue;
      seenBolts[key] = 1;
      buildBolt(b);
      buildScreenBolt(b);
    }
    const keys = Object.keys(seenBolts);
    if (keys.length > 256){
      for (let i = 0; i < keys.length - 128; i++) delete seenBolts[keys[i]];
    }
  }

  function updateBolts(dt){
    let n = 0;
    for (let i = boltVisuals.length - 1; i >= 0; i--){
      const b = boltVisuals[i];
      b.life -= dt;
      if (b.life <= 0){ boltVisuals.splice(i, 1); continue; }
    }

    if (!boltVisuals.length){
      activeBolts = 0;
      boltMesh.visible = false;
      boltMesh.geometry.setDrawRange(0, 0);
      return;
    }

    for (let i = 0; i < boltVisuals.length && n < MAX_BOLT_SEG; i++){
      const b = boltVisuals[i];
      const take = Math.min(b.n, MAX_BOLT_SEG - n);
      for (let k = 0; k < take * 6; k++){
        boltPos[n * 6 + k] = b.segs[k];
        boltCol[n * 6 + k] = b.cols[k];
      }
      n += take;
    }
    activeBolts = n;
    boltMesh.visible = true;
    boltMesh.geometry.attributes.position.needsUpdate = true;
    boltMesh.geometry.attributes.color.needsUpdate = true;
    boltMesh.geometry.setDrawRange(0, n * 2);
    boltMat.opacity = 0.72 + 0.28 * Math.sin(time * 72);
  }

  function buildScreenBolt(b){
    if (sboltVisuals.length >= 3) sboltVisuals.shift();
    rngSeed((b.seed || 1) ^ 0x9e3779b9);
    const segs = new Float32Array(MAX_SBOLT_SEG * 6);
    const cols = new Float32Array(MAX_SBOLT_SEG * 6);
    const st = { n: 0 };

    let x = (rng() - 0.5) * 0.42;
    let y = 0.72;
    const steps = 8 + ((rng() * 4) | 0);
    let zig = rng() < 0.5 ? -1 : 1;
    for (let i = 0; i < steps; i++){
      zig = -zig;
      const t = (i + 1) / steps;
      const nx = x + zig * (0.035 + rng() * 0.06);
      const ny = 0.72 - t * 1.02;
      pushSeg(segs, cols, x, y, 0, nx, ny, 0, 1.0, st);
      pushSeg(segs, cols, x + 0.006, y, 0, nx + 0.006, ny, 0, 0.62, st);
      if ((i === 2 || i === 4) && rng() < 0.9){
        let bx = nx, by = ny;
        const dir = rng() < 0.5 ? -1 : 1;
        const bn = 3 + ((rng() * 3) | 0);
        for (let k = 0; k < bn; k++){
          const px = bx, py = by;
          bx += dir * (0.02 + rng() * 0.045);
          by -= 0.035 + rng() * 0.05;
          pushSeg(segs, cols, px, py, 0, bx, by, 0, 0.55, st);
        }
      }
      x = nx; y = ny;
    }
    sboltVisuals.push({ segs: segs, cols: cols, n: st.n, life: 0.38, max: 0.38, id: b.id });
  }

  function updateScreenBolts(dt){
    for (let i = sboltVisuals.length - 1; i >= 0; i--){
      sboltVisuals[i].life -= dt;
      if (sboltVisuals[i].life <= 0) sboltVisuals.splice(i, 1);
    }
    if (!sboltVisuals.length || !camera){
      activeScreenBolts = 0;
      sboltMesh.visible = false;
      sboltMesh.geometry.setDrawRange(0, 0);
      return;
    }
    let n = 0;
    for (let i = 0; i < sboltVisuals.length && n < MAX_SBOLT_SEG; i++){
      const b = sboltVisuals[i];
      const take = Math.min(b.n, MAX_SBOLT_SEG - n);
      for (let k = 0; k < take * 6; k++){
        sboltPos[n * 6 + k] = b.segs[k];
        sboltCol[n * 6 + k] = b.cols[k];
      }
      n += take;
    }
    activeScreenBolts = n;
    sboltMesh.visible = true;
    sboltMesh.geometry.attributes.position.needsUpdate = true;
    sboltMesh.geometry.attributes.color.needsUpdate = true;
    sboltMesh.geometry.setDrawRange(0, n * 2);
    sboltMat.opacity = 0.82 + 0.18 * Math.sin(time * 90);

    sboltMesh.position.copy(camera.position);
    sboltMesh.quaternion.copy(camera.quaternion);
    sboltMesh.translateZ(-0.82);
    const fov = camera.fov * Math.PI / 180;
    const h = 2 * Math.tan(fov / 2) * 0.82;
    sboltMesh.scale.set(Math.max(0.1, h * camera.aspect), Math.max(0.1, h), 1);
  }

  /* =========================================================
     预警 / 全屏补光
     ========================================================= */
  function updateWarning(st, dt){
    const w = st.warning || ((typeof G !== 'undefined' && G.weather) ? G.weather.warning : null);    warningOn = !!w && !indoor;
    if (!warningOn){
      warnRing.visible = false;
      warnDisc.visible = false;
      warnLight.intensity = 0;
      return;
    }

    const p = 1 - clamp01(num(w.t, 0.35) / Math.max(0.001, num(w.total, 0.35)));
    const x = (w.x || 0) / 40;
    const z = (w.y || 0) / 40;
    const y = (w.floor === 1 ? FLOOR1_Y : 0)+.035;

    warnRing.visible = true;
    warnRing.position.set(x, y, z);
    const rs = 0.85 + p * 2.15;
    warnRing.scale.set(rs, rs, 1);
    warnMat.opacity = 0.45 + 0.40 * Math.abs(Math.sin(time * 28));

    warnDisc.visible = true;
    warnDisc.position.set(x, y - 0.002, z);
    const ds = 3.4 + p * 2.4;
    warnDisc.scale.set(ds, ds, 1);
    warnDiscMat.opacity = 0.22 + 0.20 * (1 - p);

    warnLight.visible = true;
    warnLight.position.set(x, y + 0.8, z);
    warnLight.intensity = 1.25 + 1.05 * Math.abs(Math.sin(time * 28));
  }

  function updateFlash(dt){
    if (typeof G !== 'undefined' && isFinite(G.flash) && G.flash > 0.82 && flashAmt < 0.55){
      flashAmt = Math.max(flashAmt, G.flash * 0.95);
    }
    flashAmt = Math.max(0, flashAmt - dt * 3.0);
    if (!flashPlate || !camera) return;

    const on = flashAmt > 0.004;
    flashPlate.visible = on;
    if (!on) return;

    flashPlate.position.copy(camera.position);
    flashPlate.quaternion.copy(camera.quaternion);
    flashPlate.translateZ(-0.6);
    const fov = camera.fov * Math.PI / 180;
    const h = 2 * Math.tan(fov / 2) * 0.6 * 1.04;
    flashPlate.scale.set(Math.max(0.1, h * camera.aspect * 1.04), Math.max(0.1, h * 1.04), 1);
    flashMat.opacity = flashAmt * 0.10;
  }

  /* =========================================================
     氛围
     ========================================================= */
  function applyMood(st, dt, snap){
    if (typeof R3 === 'undefined' || !R3 || typeof R3.setMood !== 'function') return;
    const m = MOODS[curType] || MOODS.clear;
    const fogColor = (st.fogColor !== undefined) ? st.fogColor : m.fogColor;
    const fogDensity = (st.fogDensity !== undefined)
      ? Math.max(0.003, st.fogDensity * (indoor ? 0.42 : 1))
      : m.fogDensity * (indoor ? 0.42 : 1);
    const skyTint = (st.sky !== undefined) ? st.sky : m.skyTint;
    R3.setMood({
      fogColor: fogColor,
      fogDensity: fogDensity,
      hemiSky: m.hemiSky,
      hemiGround: m.hemiGround,
      hemiIntensity: m.hemiIntensity,
      ambientColor: m.ambientColor,
      ambientIntensity: m.ambientIntensity,
      moonColor: m.moonColor,
      moonIntensity: m.moonIntensity,
      exposure: m.exposure,
      skyTint: skyTint,
      stars: m.stars,
      moonOpacity: m.moonOpacity,
      moonHaloOpacity: m.moonHaloOpacity
    }, dt, snap, st, indoor, flashAmt);
  }

  /* =========================================================
     初始化 / 更新
     ========================================================= */
  api.init = function(sc, cam){
    if (ready || failed) return api;
    if (!sc && typeof R3 !== 'undefined' && R3){
      try { sc = R3.scene; cam = R3.camera; } catch (e) {}
    }
    if (!sc || !cam || typeof THREE === 'undefined'){
      initTries++;
      if (initTries > 240) failed = true;
      return api;
    }
    scene = sc;
    camera = cam;
    try{
      buildAll();
      ready = true;
      if (typeof R3 !== 'undefined' && R3 && typeof R3.setMood === 'function'){
        applyMood((typeof G !== 'undefined' && G.weather) ? G.weather : {}, 0, true);
      }
    }catch(e){
      failed = true;
      if (window.console && console.warn) console.warn('WX3.init 失败', e);
    }
    return api;
  };

  api.ownsPrecip = function(){ return true; };

  api.setQuality = function(q){
    userQuality = Math.max(0.35, Math.min(1, (typeof q === 'number' && isFinite(q)) ? q : 1));
    quality = userQuality;
    return api;
  };

  api.update = function(dt, state){
    if (!ready){
      api.init();
      if (!ready) return;
    }
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(0.05, dt);
    time += dt;

    /* 沿用 FX3 的自动降级；用户手动降的 quality 是上限 */
    let fxq = 1;
    try{
      if (typeof FX3 !== 'undefined' && FX3 && typeof FX3.stats === 'function'){
        const fs = FX3.stats();
        if (fs && typeof fs.quality === 'number') fxq = fs.quality;
      }
    }catch(e){}
    quality = Math.min(userQuality, fxq);

    indoor = computeIndoor(state);
    updateAnchor();
    const read = readState(state, dt);
    const st = read.st;

    applyMood(st, dt, read.snap);
    updateRain(dt);
    updateNearRain(dt);
    updateScreenRain(dt);
    updateSnow(dt);
    updateAsh(dt);
    updateGust(dt);
    updateLeaves(dt);
    updateFogPuffs(dt);
    updateSplashes(dt);
    updatePrints(dt);
    updateCover(dt);
    updateClouds(dt);
    scanBolts(st);
    updateBolts(dt);
    updateScreenBolts(dt);
    updateWarning(st, dt);
    updateFlash(dt);

    lastType = curType;
  };

  api.stats = function(){
    return {
      ready: ready,
      type: curType,
      indoor: indoor,
      quality: +quality.toFixed(2),
      rain: activeRain + activeScreenRain * 2,
      rainCap: MAX_RAIN,
      rainWorld: activeRain,
      rainNear: activeRainNear,
      rainNearCap: MAX_RAIN_NEAR,
      rainScreen: activeScreenRain * 2,
      rainScreenCap: MAX_SCREEN_RAIN * 2,
      rainLevel: +rainAmt.toFixed(2),
      snow: activeSnow,
      snowCap: MAX_SNOW,
      snowLevel: +snowAmt.toFixed(2),
      ash: (curType === 'ash') ? activeAsh : 0,
      ashCap: MAX_ASH,
      ashLevel: +ashAmt.toFixed(2),
      ashPool: activeAsh,
      gust: (curType === 'gale') ? (activeLeaves + activeGust) : 0,
      gustCap: LEAF_MAX + MAX_GUST,
      leaves: activeLeaves,
      dust: activeGust,
      fog: activeFog + activeFogSprites,
      fogCap: MAX_FOG + FOG_SPRITES,
      fogSprites: activeFogSprites,
      fogLevel: +fogAmt.toFixed(2),
      splashes: activeSplash,
      splashCap: MAX_SPLASH,
      prints: activePrint,
      printCap: MAX_PRINT,
      bolts: activeBolts,
      boltCap: MAX_BOLT_SEG,
      screenBolts: activeScreenBolts,
      lightning: lightningCount,
      flashes: lightningCount,
      warning: warningOn ? 1 : 0,
      flash: +flashAmt.toFixed(2),
      snowCover: indoor ? 0 : +snowCover.toFixed(2),
      clouds: (!indoor && cloudAmt > 0.02) ? 1 : 0,
      wind: { x: +windX.toFixed(2), z: +windZ.toFixed(2) },
      windSpeed: +windSpeed.toFixed(2),
      drawCalls: (typeof R3 !== 'undefined' && R3 && R3.renderer) ? R3.renderer.info.render.calls : 0,
      mood: (typeof R3 !== 'undefined' && R3 && typeof R3.getMood === 'function') ? R3.getMood() : null
    };
  };

  api.ready = function(){ return ready; };
  api.camera = function(){ return camera; };

  return api;
})();

if (typeof window !== 'undefined') window.WX3 = WX3;
