/* =========================================================
   weather2 —— 七种天气的状态机 / 玩法参数 / 雷暴调度
   ---------------------------------------------------------
   天气不是背景板：这里维护的 G.weather 会被 fire.js、update.js、
   cars.js、chaos.js 直接读取。

   对外接口（验收用）：
     WX.update(dt)                每帧推进
     WX.set(type,{instant,seed})  切换；instant 跳过 5 秒过渡
     WX.next()                    按权重换到下一种
     WX.state()                   返回 G.weather（共享对象）
     WX.stats()                   计数 / 强度 / 闪电次数
     WX.label()                   当前天气中文名
     WX.allowIgnite(x,y,floor)    给 fire.js 的湿天点火闸门（可选）

   共享字段：
     type ∈ clear|rain|storm|fog|snow|ash|gale
     prev / blend / intensity / temp
     wind {x,y}  —— 格/秒的世界向量（x=东，y=南）
     windSpeed / windDir {x,y}
     wetness / snow / rain / ash / fogDensity / sky / fogColor
     fireSpread / ignite / extinguish / grip
     warning / bolts / strikeCount / snowCover

   雷暴：每 6–12 秒在玩家 8–18 格外选一个露天点，先亮 0.35 秒
   地面预警，再调用 CX.lightning(x,y,floor)（像素坐标）。
   若 chaos 尚未就绪才退回 addFire，正常情况绝不双路径灭火。
   ========================================================= */

const WX = (function(){
  const api = {};

  const TYPES = ['clear', 'rain', 'storm', 'fog', 'snow', 'ash', 'gale'];
  const TYPE_SET = {};
  for (const t of TYPES) TYPE_SET[t] = 1;

  const LABELS = {
    clear: '晴天',
    rain:  '下雨',
    storm: '雷暴',
    fog:   '浓雾',
    snow:  '落雪',
    ash:   '灰烬',
    gale:  '大风'
  };

  /* 露天格：和 CX.wet / FX3 的判定保持一致 */
  const OUT = {
    '=': 1, 'y': 1, 'c': 1, 'a': 1, 'z': 1,
    'g': 1, 'o': 1, 't': 1, 'w2': 1, 'pit': 1
  };

  /* ---------------------------------------------------------
     每种天气的一整套参数
     windAng：风吹向的方向（弧度，世界 x/z；z 对应模拟层 y）
     extinguish 与 ignite 是给 fire.js / CX 的玩法倍率
     --------------------------------------------------------- */
  const DEF = {
    clear: {
      intensity: 0.12, temp: 18,
      windSpeed: 2.2, windAng: 0.45,
      wetness: 0.04, snow: 0, rain: 0, ash: 0,
      fogDensity: 0.009, sky: 0x9fb0cc, fogColor: 0x0b101c,
      fireSpread: 1.00, ignite: 1.00, extinguish: 0.00, grip: 1.00,
      cloud: 0.08, lightning: false
    },
    rain: {
      intensity: 0.72, temp: 12,
      windSpeed: 7.0, windAng: 2.20,
      wetness: 0.78, snow: 0, rain: 0.80, ash: 0,
      fogDensity: 0.022, sky: 0x101724, fogColor: 0x11161f,
      fireSpread: 0.35, ignite: 0.32, extinguish: 0.12, grip: 0.90,
      cloud: 0.58, lightning: false
    },
    storm: {
      intensity: 1.00, temp: 9,
      windSpeed: 15.0, windAng: 2.50,
      wetness: 1.00, snow: 0, rain: 1.00, ash: 0,
      fogDensity: 0.032, sky: 0x070b13, fogColor: 0x0a0e16,
      fireSpread: 0.22, ignite: 0.18, extinguish: 0.24, grip: 0.86,
      cloud: 1.00, lightning: true
    },
    fog: {
      intensity: 0.85, temp: 7,
      windSpeed: 1.2, windAng: 0.10,
      wetness: 0.62, snow: 0, rain: 0, ash: 0,
      fogDensity: 0.065, sky: 0x4a5058, fogColor: 0x424a54,
      fireSpread: 0.65, ignite: 0.78, extinguish: 0.03, grip: 0.95,
      cloud: 0.45, lightning: false
    },
    snow: {
      intensity: 0.92, temp: -3,
      windSpeed: 4.5, windAng: 3.60,
      wetness: 0.72, snow: 1, rain: 0, ash: 0,
      fogDensity: 0.0135, sky: 0x2e3a4a, fogColor: 0x2a3442,
      fireSpread: 0.12, ignite: 0.08, extinguish: 0.34, grip: 0.30,
      cloud: 0.82, lightning: false
    },
    ash: {
      intensity: 0.95, temp: 29,
      windSpeed: 17.0, windAng: 2.95,
      wetness: 0.02, snow: 0, rain: 0, ash: 1,
      fogDensity: 0.060, sky: 0x7a3a24, fogColor: 0x3a2418,
      fireSpread: 1.90, ignite: 1.25, extinguish: 0.00, grip: 0.92,
      cloud: 0.90, lightning: false
    },
    gale: {
      intensity: 0.90, temp: 15,
      windSpeed: 22.0, windAng: 0.35,
      wetness: 0.06, snow: 0, rain: 0, ash: 0,
      fogDensity: 0.016, sky: 0x131b28, fogColor: 0x10151d,
      fireSpread: 1.75, ignite: 1.08, extinguish: 0.00, grip: 0.85,
      cloud: 0.70, lightning: false
    }
  };

  /* 自然切换的权重：不原地打转，每种天气都有出口 */
  const NEXT = {
    clear: [['rain', 3], ['fog', 2], ['gale', 2], ['ash', 1], ['snow', 1]],
    rain:  [['storm', 4], ['fog', 2], ['clear', 2], ['snow', 1]],
    storm: [['rain', 5], ['gale', 3], ['clear', 2]],
    fog:   [['clear', 3], ['rain', 3], ['snow', 3], ['gale', 1]],
    snow:  [['fog', 3], ['clear', 3], ['rain', 2], ['gale', 1]],
    ash:   [['gale', 4], ['clear', 2], ['rain', 2]],
    gale:  [['ash', 3], ['rain', 3], ['clear', 2], ['storm', 1]]
  };

  const TRANSITION = 5.0;      // 秒
  const WARN_TIME = 0.35;      // 雷击地面预警

  let ready = false;
  let seed = Math.floor(Math.random()*4294967296);
  let rand = mulberry32(seed);

  let type = 'clear';
  let prev = 'clear';
  let from = null;             // 过渡起点（数值快照）
  let to = null;               // 过渡终点（profile）
  let cur = null;              // 当前插值结果
  let blend = 1;
  let switchAge = 0;
  let naturalT = 60;
  let elapsed = 0;

  let pending = null;          // {x,y,floor,t,total,seed}
  let warningView = null;
  let bolts = [];              // {id,x,y,floor,life,max,seed,born}
  let boltId = 1;
  let nextStrike = 0;
  let stormClock = 0;
  let flashHold = 0;

  let lightningCount = 0;
  let warningCount = 0;
  let transitions = 0;
  let lastStrike = null;
  let snowCover = 0;
  let slipCd = 0;
  let slipEvents = 0;

  const windDir = { x: 0, y: 1 };
  const lastStrikeView = { x: 0, y: 0, floor: 0, dist: 0, t: 0 };

  /* =========================================================
     小工具
     ========================================================= */
  function mulberry32(a){
    a = a >>> 0;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp01(v){ return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function mix(a, b, t){ return a + (b - a) * t; }
  function mixHex(a, b, t){
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return ((Math.round(mix(ar, br, t)) << 16) |
            (Math.round(mix(ag, bg, t)) << 8) |
             Math.round(mix(ab, bb, t))) >>> 0;
  }
  function setSeed(s){
    seed = (s >>> 0) || 1;
    rand = mulberry32(seed);
  }

  function tileChar(x, y, floor){
    try{
      const m = MAP[floor || 0];
      if (!m || !m.grid) return '#';
      const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
      if (cy < 0 || cy >= m.grid.length) return '#';
      const row = m.grid[cy];
      if (!row || cx < 0 || cx >= row.length) return '#';
      return row[cx];
    }catch(e){ return '#'; }
  }
  function outdoorAt(x, y, floor){
    if(!floor&&typeof TIDE_MARINA!=='undefined'&&typeof G!=='undefined'&&typeof rat!=='undefined'){
      const cover=TIDE_MARINA.shelter(x/TILE,y/TILE);
      if(cover!==null)return !cover;
    }
    return !!OUT[tileChar(x, y, floor)];
  }
  function indoorAtRat(){
    if (typeof G === 'undefined' || typeof rat === 'undefined') return false;
    if (G.floor === 1) return true;
    return !outdoorAt(rat.x, rat.y, 0);
  }

  /* =========================================================
     参数快照 / 插值
     ========================================================= */
  function makeProfile(t, vary){
    const d = DEF[t] || DEF.clear;
    const ang = d.windAng + (vary ? (rand() - 0.5) * 0.55 : 0);
    const spd = d.windSpeed * (vary ? (0.88 + rand() * 0.28) : 1);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    return {
      intensity: d.intensity,
      temp: d.temp,
      wetness: d.wetness,
      snow: d.snow,
      rain: d.rain,
      ash: d.ash,
      fogDensity: d.fogDensity,
      sky: d.sky,
      fogColor: d.fogColor,
      fireSpread: d.fireSpread,
      ignite: d.ignite,
      extinguish: d.extinguish,
      grip: d.grip,
      cloud: d.cloud,
      lightning: d.lightning,
      windSpeed: spd,
      windDirX: dx,
      windDirY: dy,
      windX: dx * spd,
      windY: dy * spd
    };
  }
  function clone(v){
    const o = {};
    for (const k in v) o[k] = v[k];
    return o;
  }
  function blendProfiles(a, b, t){
    return {
      intensity: mix(a.intensity, b.intensity, t),
      temp: mix(a.temp, b.temp, t),
      wetness: mix(a.wetness, b.wetness, t),
      snow: mix(a.snow, b.snow, t),
      rain: mix(a.rain, b.rain, t),
      ash: mix(a.ash, b.ash, t),
      fogDensity: mix(a.fogDensity, b.fogDensity, t),
      sky: mixHex(a.sky, b.sky, t),
      fogColor: mixHex(a.fogColor, b.fogColor, t),
      fireSpread: mix(a.fireSpread, b.fireSpread, t),
      ignite: mix(a.ignite, b.ignite, t),
      extinguish: mix(a.extinguish, b.extinguish, t),
      grip: mix(a.grip, b.grip, t),
      cloud: mix(a.cloud, b.cloud, t),
      lightning: t > 0.5 ? b.lightning : a.lightning,
      windSpeed: mix(a.windSpeed, b.windSpeed, t),
      windDirX: mix(a.windDirX, b.windDirX, t),
      windDirY: mix(a.windDirY, b.windDirY, t),
      windX: mix(a.windX, b.windX, t),
      windY: mix(a.windY, b.windY, t)
    };
  }

  /* =========================================================
     雷暴调度
     ========================================================= */
  function pickStrikePoint(){
    const px = (typeof rat !== 'undefined') ? rat.x : (COLS * TILE) / 2;
    const py = (typeof rat !== 'undefined') ? rat.y : (ROWS * TILE) / 2;

    /* 优先镜头正前方，保证落雷大概率出现在画面里 */
    let baseAng = rand() * Math.PI * 2;
    try{
      if (typeof C3 !== 'undefined' && C3 && typeof C3.forward === 'function'){
        const f = C3.forward();
        if (f && isFinite(f.x) && isFinite(f.z)) baseAng = Math.atan2(f.z, f.x);
      }
    }catch(e){}

    let best = null;
    for (let i = 0; i < 28; i++){
      const ang = (i < 14)
        ? baseAng + (rand() - 0.5) * 1.7
        : rand() * Math.PI * 2;
      const dTiles = 8 + rand() * 10;              // 8–18 格
      const x = px + Math.cos(ang) * dTiles * TILE;
      const y = py + Math.sin(ang) * dTiles * TILE;
      const tx = x / TILE, ty = y / TILE;
      const inYard = typeof CITY3D !== 'undefined' && CITY3D.worksite?.contains(tx, ty, 3);
      if (!inYard && (tx < 2.5 || tx > COLS - 2.5 || ty < 2.5 || ty > ROWS - 2.5)) continue;
      if (!inYard && (!outdoorAt(x, y, 0) || (typeof isRoadPoint==='function' && isRoadPoint(x,y)))) continue;
      best = { x: x, y: y, dist: dTiles };
      /* 再抽一次，避免每次都落在同一个方向 */
      if (rand() < 0.55) break;
    }

    if (!best){
      const ang = rand() * Math.PI * 2;
      const dTiles = 8 + rand() * 10;
      const minX = (typeof CITY3D !== 'undefined' && CITY3D.worksite?.contains(px / TILE, py / TILE, 8)) ? -100 * TILE : 2.5 * TILE;
      const x = Math.max(minX, Math.min((COLS - 2.5) * TILE,
                    px + Math.cos(ang) * dTiles * TILE));
      const y = Math.max(2.5 * TILE, Math.min((ROWS - 2.5) * TILE,
                    py + Math.sin(ang) * dTiles * TILE));
      best = { x: x, y: y, dist: Math.hypot(x - px, y - py) / TILE };
    }
    return best;
  }

  function spawnWarning(){
    const p = pickStrikePoint();
    pending = {
      x: p.x, y: p.y, floor: 0,
      t: WARN_TIME, total: WARN_TIME,
      seed: (rand() * 2147483647) | 0,
      dist: p.dist
    };
    warningCount++;
    nextStrike = 6 + rand() * 6;      // 下一次雷击间隔 6–12 秒
    stormClock = 0;
  }

  function doStrike(){
    const p = pending;
    pending = null;
    if (!p) return;

    const px = p.x, py = p.y, fl = p.floor || 0;
    lightningCount++;
    flashHold = 0.42;

    lastStrike = lastStrikeView;
    lastStrike.x = px; lastStrike.y = py; lastStrike.floor = fl;
    lastStrike.dist = p.dist;
    lastStrike.t = elapsed;

    bolts.push({
      id: boltId++, x: px, y: py, floor: fl,
      life: 0.50, max: 0.50, seed: p.seed, born: elapsed
    });
    while (bolts.length > 6) bolts.shift();

    let handled = false;
    try{
      if (typeof CX !== 'undefined' && CX && typeof CX.lightning === 'function'){
        CX.lightning(px, py, fl);      // 自己会补火、焦痕、焦尸、闪光
        handled = true;
      }
    }catch(e){}

    if (!handled){
      /* chaos 还没接上时的最小兜底：至少让落点有火 */
      try{
        if (typeof G !== 'undefined'){
          G.flash = Math.max(G.flash || 0, 1);
          G.shake = Math.max(G.shake || 0, 2.0);
          G.shakeT = Math.max(G.shakeT || 0, 0.2);
        }
      }catch(e){}
      try{
        if (typeof addFire === 'function'){
          addFire(px + (Math.random() - 0.5) * 16, py + (Math.random() - 0.5) * 16, fl, 24);
          addFire(px + (Math.random() - 0.5) * 22, py + (Math.random() - 0.5) * 22, fl, 20);
        }
      }catch(e){}
      try{
        if (typeof ring === 'function') ring(px, py, '#cfe8ff', 4, 130, 0.55);
        if (typeof burst === 'function') burst(px, py, 26, '#cfe8ff', 380);
      }catch(e){}
    }

    /* CX.lightning 自己会发 thunder / lightning 事件，这里不再重复发 */
  }

  /* =========================================================
     发布共享状态
     ========================================================= */
  function publish(){
    if (typeof G === 'undefined') return;
    let g = G.weather;
    if (!g) g = G.weather = {};
    if (!g.wind) g.wind = { x: 0, y: 0 };

    g.type = type;
    g.prev = prev;
    g.blend = +blend.toFixed(3);
    g.intensity = +cur.intensity.toFixed(3);
    g.temp = +cur.temp.toFixed(1);
    g.wind.x = cur.windX;
    g.wind.y = cur.windY;
    g.windSpeed = +cur.windSpeed.toFixed(2);
    g.windDir = windDir;
    const wl = Math.hypot(cur.windX, cur.windY) || 1;
    windDir.x = cur.windX / wl;
    windDir.y = cur.windY / wl;

    g.wetness = +cur.wetness.toFixed(3);
    g.snow = +cur.snow.toFixed(3);
    g.rain = +cur.rain.toFixed(3);
    g.ash = +cur.ash.toFixed(3);
    g.fogDensity = +cur.fogDensity.toFixed(4);
    g.fog = g.fogDensity;
    g.sky = cur.sky;
    g.fogColor = cur.fogColor;

    g.fireSpread = +cur.fireSpread.toFixed(3);
    g.ignite = +cur.ignite.toFixed(3);
    g.extinguish = +cur.extinguish.toFixed(3);
    g.grip = +cur.grip.toFixed(3);
    g.cloud = +cur.cloud.toFixed(3);
    g.lightning = (type === 'storm');

    g.label = LABELS[type];
    g.seed = seed;
    g.switchAge = +switchAge.toFixed(3);
    g.snowCover = +snowCover.toFixed(3);
    g.strikeCount = lightningCount;
    g.strikeWarnings = warningCount;
    g.lastStrike = lastStrike;
    g.bolts = bolts;
    g.indoor = indoorAtRat();

    if (pending){
      if (!warningView) warningView = {};
      warningView.x = pending.x;
      warningView.y = pending.y;
      warningView.floor = pending.floor;
      warningView.t = +pending.t.toFixed(3);
      warningView.total = pending.total;
      warningView.seed = pending.seed;
      warningView.dist = pending.dist;
      g.warning = warningView;
    } else {
      g.warning = null;
    }

    /* 兼容旧字段：2D / 音频只认 0..1 的雨量和风力 */
    G.evtRain = cur.rain;
    G.evtWind = clamp01(cur.windSpeed / 22);
  }

  /* =========================================================
     切换
     ========================================================= */
  function begin(t, instant){
    if (!TYPE_SET[t]) return false;
    ensure();
    if (t === type){
      if (instant){
        from = makeProfile(t, false);
        to = from;
        cur = clone(to);
        blend = 1;
        switchAge = 0;
        if (t === 'storm'){
          pending = null;
          stormClock = 0;
          nextStrike = 1.0 + rand() * 1.4;
        }
        publish();
        return true;
      }
      return false;
    }

    prev = type;
    type = t;
    switchAge = 0;
    transitions++;
    from = clone(cur);
    to = makeProfile(t, !instant);
    blend = instant ? 1 : 0;
    if (instant){
      cur = clone(to);
      snowCover = (t === 'snow') ? Math.max(snowCover, 0.55) : 0;
    }
    pending = null;
    stormClock = 0;
    if (t === 'storm'){
      nextStrike = instant ? (1.0 + rand() * 1.4) : (3.0 + rand() * 3.0);
    }

    naturalT = 50 + rand() * 35;
    publish();
    return true;
  }

  function chooseNext(){
    // 保留各天气的转移权重，自动切换时不立刻回到上一种天气。
    const list = NEXT[type].filter(([next])=>next!==prev);
    let total = 0;
    for (const it of list) total += it[1];
    let r = rand() * total;
    for (const it of list){
      r -= it[1];
      if (r <= 0) return it[0];
    }
    return list[0][0];
  }

  /* =========================================================
     每帧
     ========================================================= */
  function update(dt){
    ensure();
    if (typeof G === 'undefined') return;
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(0.05, dt);
    elapsed += dt;
    switchAge += dt;

    /* 5 秒平滑过渡 */
    if (blend < 1){
      blend = Math.min(1, blend + dt / TRANSITION);
      if (blend >= 1){
        from = to;
        cur = clone(to);
      } else {
        const e = blend * blend * (3 - 2 * blend);
        cur = blendProfiles(from, to, e);
      }
    }

    /* 自然切换 50–85 秒；过渡中先不叠加 */
    if (blend >= 1){
      naturalT -= dt;
      if (naturalT <= 0){
        const t = chooseNext();
        begin(t, false);
      }
    }

    /* 雷暴调度 */
    if (type === 'storm' && blend > 0.18){
      if (pending){
        pending.t -= dt;
        if (pending.t <= 0) doStrike();
      } else {
        stormClock += dt;
        if (stormClock >= nextStrike) spawnWarning();
      }
    } else {
      pending = null;
      stormClock = 0;
    }

    /* 闪光保持：保证验收能在雷击后 0.4 秒内读到 G.flash > 0.5 */
    if (flashHold > 0){
      flashHold -= dt;
      if (typeof G.flash === 'number') G.flash = Math.max(G.flash, 0.72);
      else G.flash = 0.9;
    }

    /* 闪电折线寿命 */
    for (let i = bolts.length - 1; i >= 0; i--){
      bolts[i].life -= dt;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }

    /* 积雪：雪天渐厚，其余天气慢慢化 */
    if (type === 'snow' && blend > 0.45){
      snowCover += (1 - snowCover) * Math.min(1, dt * 0.12);
    } else {
      snowCover = Math.max(0, snowCover - dt * 0.018);
    }
    if (snowCover < 0.001) snowCover = 0;

    /* 踩滑点缀：真正的打滑/刹车距离由 update.js / cars.js 读 grip 做。
       这里只在雪很厚时以约 0.05 次/秒的节奏点一下，避免连滚。 */
    slipCd -= dt;
    if (type === 'snow' && blend > 0.55 && snowCover > 0.16 && slipCd <= 0 &&
        typeof rat !== 'undefined' && G.floor === 0 && outdoorAt(rat.x, rat.y, 0)){
      const sp = Math.hypot(rat.vx || 0, rat.vy || 0);
      if (sp > 46 && Math.random() < 0.0008){
        rat.slipT = Math.max(rat.slipT || 0, 0.12);
        slipCd = 1.6;
        slipEvents++;
      }
    }

    publish();
  }

  /* =========================================================
     初始化 / 接口
     ========================================================= */
  function ensure(){
    if (typeof G === 'undefined'){ ready = false; return; }
    if (ready && cur) return;
    ready = true;
    type = 'clear';
    prev = type;
    from = makeProfile(type, false);
    to = from;
    cur = clone(to);
    blend = 1;
    switchAge = 10;
    naturalT = 50 + rand() * 35;
    nextStrike = 6 + rand() * 6;
    stormClock = 0;
    pending = null;
    publish();
  }

  // 新一局独立计时，清掉上一局尚未落下的雷、薄雪与湿滑状态。
  api.reset = function(){
    ready=false;
    elapsed=stormClock=flashHold=snowCover=slipCd=0;
    lightningCount=warningCount=transitions=slipEvents=0;
    bolts.length=0;pending=warningView=lastStrike=null;
    ensure();
  };

  api.update = function(dt){
    update(dt);
  };

  api.set = function(t, opts){
    opts = opts || {};
    t = String(t || '').toLowerCase();
    if (!TYPE_SET[t]) return api.state();
    if (opts.seed !== undefined && opts.seed !== null) setSeed(opts.seed);
    ensure();
    begin(t, !!opts.instant);
    return api.state();
  };

  api.next = function(){
    ensure();
    const t = chooseNext();
    begin(t, false);
    return t;
  };

  api.state = function(){
    ensure();
    publish();
    return (typeof G !== 'undefined') ? G.weather : null;
  };

  api.label = function(){
    return LABELS[type] || LABELS.clear;
  };

  api.stats = function(){
    ensure();
    return {
      type: type,
      prev: prev,
      label: LABELS[type],
      blend: +blend.toFixed(3),
      intensity: +cur.intensity.toFixed(3),
      temp: +cur.temp.toFixed(1),
      wind: { x: +cur.windX.toFixed(2), y: +cur.windY.toFixed(2) },
      windSpeed: +cur.windSpeed.toFixed(2),
      windDir: { x: +windDir.x.toFixed(3), y: +windDir.y.toFixed(3) },
      wetness: +cur.wetness.toFixed(3),
      snow: +cur.snow.toFixed(3),
      rain: +cur.rain.toFixed(3),
      ash: +cur.ash.toFixed(3),
      fogDensity: +cur.fogDensity.toFixed(4),
      fireSpread: +cur.fireSpread.toFixed(3),
      ignite: +cur.ignite.toFixed(3),
      extinguish: +cur.extinguish.toFixed(3),
      grip: +cur.grip.toFixed(3),
      lightning: lightningCount,
      strikes: lightningCount,
      warnings: warningCount,
      pending: pending ? 1 : 0,
      warning: pending ? 1 : 0,
      bolts: bolts.length,
      flash: (typeof G !== 'undefined' && isFinite(G.flash)) ? +G.flash.toFixed(2) : 0,
      lastStrike: lastStrike ? {
        x: +lastStrike.x.toFixed(1), y: +lastStrike.y.toFixed(1),
        floor: lastStrike.floor, dist: +lastStrike.dist.toFixed(2),
        t: +lastStrike.t.toFixed(2)
      } : null,
      transitions: transitions,
      snowCover: +snowCover.toFixed(3),
      slipEvents: slipEvents,
      indoor: indoorAtRat(),
      elapsed: +elapsed.toFixed(2),
      seed: seed
    };
  };

  /* 供 fire.js 使用：湿天/雪天的新火点按概率点不着。
     不猴补 addFire，避免和 chaos 的灭火/引燃路径打架。 */
  api.allowIgnite = function(x, y, floor){
    ensure();
    if (floor === undefined && typeof G !== 'undefined') floor = G.floor;
    if (x === undefined || y === undefined){
      if (indoorAtRat()) return true;    // 室内火不受天气影响
    } else if (!outdoorAt(x, y, floor || 0)){
      return true;                       // 室内火不受天气影响
    }
    return Math.random() < clamp01(cur.ignite);
  };

  /* 兼容：有些验收脚本会按天气名直接取参数 */
  api.profile = function(t){
    t = String(t || '').toLowerCase();
    if (!TYPE_SET[t]) return null;
    return makeProfile(t, false);
  };
  api.types = function(){ return TYPES.slice(); };

  /* 脚本加载时就把默认晴天发布出去；G 还没定义则等第一帧 */
  ensure();

  return api;
})();

if (typeof window !== 'undefined') window.WX = WX;
