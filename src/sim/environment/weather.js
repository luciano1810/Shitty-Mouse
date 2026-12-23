// 每局天气时钟、过渡、积雪和落雷。查询和命中回调由场景装配层提供。
// 只写入本局天气、降雨事件、闪光和玩家打滑时间。
function createWeather(G, rat, {TILE, ROWS, COLS, outdoorAt, inYard, isRoadPoint, forward, lightning}){
  const api = {};
  const TYPES = Object.keys(WeatherProfiles);
  const LABELS = {
    clear: '晴天',
    rain:  '下雨',
    storm: '雷暴',
    fog:   '浓雾',
    snow:  '落雪',
    ash:   '灰烬',
    gale:  '大风'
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

  function indoorAtRat(){
    if (G.floor === 1) return true;
    return !outdoorAt(rat.x, rat.y, 0);
  }

  /* =========================================================
     参数快照 / 插值
     ========================================================= */
  function makeProfile(t, vary){
    const d = WeatherProfiles[t];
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
      fogAmt: d.fogAmt,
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
    const {x:px,y:py} = rat;
    // 保留原有随机序列。相机有朝向时，前 14 次优先选视野内的点。
    const angle = rand() * Math.PI * 2;
    const f = forward();
    const baseAng = f ? Math.atan2(f.z, f.x) : angle;

    let best = null;
    for (let i = 0; i < 28; i++){
      const ang = (i < 14)
        ? baseAng + (rand() - 0.5) * 1.7
        : rand() * Math.PI * 2;
      const dTiles = 8 + rand() * 10;              // 8–18 格
      const x = px + Math.cos(ang) * dTiles * TILE;
      const y = py + Math.sin(ang) * dTiles * TILE;
      const tx = x / TILE, ty = y / TILE;
      const yard = inYard(tx, ty, 3);
      if (!yard && (tx < 2.5 || tx > COLS - 2.5 || ty < 2.5 || ty > ROWS - 2.5)) continue;
      if (!yard && (!outdoorAt(x, y, 0) || isRoadPoint(x,y))) continue;
      best = { x: x, y: y, dist: dTiles };
      /* 再抽一次，避免每次都落在同一个方向 */
      if (rand() < 0.55) break;
    }

    if (!best){
      const ang = rand() * Math.PI * 2;
      const dTiles = 8 + rand() * 10;
      const minX = inYard(px / TILE, py / TILE, 8) ? -100 * TILE : 2.5 * TILE;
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

    lightning(px, py, fl);
  }

  /* =========================================================
     发布共享状态
     ========================================================= */
  function publish(){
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
    // WX3 自行平滑粒子。切换时立刻发布目标，否则会重复插值。
    g.fogAmt = to.fogAmt;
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

    // 保持音频事件的连续强度。
    G.evtRain = cur.rain;
  }

  /* =========================================================
     切换
     ========================================================= */
  function begin(t, instant){
    if (t === type){
      if (instant){
        from = makeProfile(t, false);
        to = from;
        cur = {...to};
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
    from = {...cur};
    to = makeProfile(t, !instant);
    blend = instant ? 1 : 0;
    if (instant){
      cur = {...to};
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
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(0.05, dt);
    elapsed += dt;
    switchAge += dt;

    /* 5 秒平滑过渡 */
    if (blend < 1){
      blend = Math.min(1, blend + dt / TRANSITION);
      if (blend >= 1){
        from = to;
        cur = {...to};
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

    /* 雷击后保持短暂的闪光 */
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
        G.floor === 0 && outdoorAt(rat.x, rat.y, 0)){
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
  function initialize(){
    type = 'clear';
    prev = type;
    from = makeProfile(type, false);
    to = from;
    cur = {...to};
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
    elapsed=stormClock=flashHold=snowCover=slipCd=0;
    lightningCount=warningCount=transitions=slipEvents=0;
    bolts.length=0;pending=warningView=lastStrike=null;
    initialize();
  };

  api.update = update;

  api.set = function(t, opts){
    opts = opts || {};
    t = String(t || '').toLowerCase();
    if (!Object.hasOwn(WeatherProfiles,t)) return api.state();
    if (opts.seed !== undefined && opts.seed !== null) setSeed(opts.seed);
    begin(t, !!opts.instant);
    return api.state();
  };

  api.next = function(){
    const t = chooseNext();
    begin(t, false);
    return t;
  };

  api.state = function(){
    publish();
    return G.weather;
  };

  api.label = function(){
    return LABELS[type] || LABELS.clear;
  };

  api.stats = function(){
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
      fogAmt: to.fogAmt,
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
      flash: (isFinite(G.flash)) ? +G.flash.toFixed(2) : 0,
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
    if (floor === undefined) floor = G.floor;
    if (x === undefined || y === undefined){
      if (indoorAtRat()) return true;    // 室内火不受天气影响
    } else if (!outdoorAt(x, y, floor || 0)){
      return true;                       // 室内火不受天气影响
    }
    return Math.random() < clamp01(cur.ignite);
  };

  api.profile = function(t){
    t = String(t || '').toLowerCase();
    if (!Object.hasOwn(WeatherProfiles,t)) return null;
    return makeProfile(t, false);
  };
  api.types = function(){ return TYPES.slice(); };

  initialize();
  return api;
}
