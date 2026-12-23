const ImpactFeedback = (() => {
  'use strict';
  const {yOf}=ActorModels;
  const feedLog = [];           // 最近 24 条冲击，验收脚本读它
  /* =========================================================
     冲击反馈（FEED）
     ---------------------------------------------------------
     一次冲击要同时给出：顿帧、震动、镜头 kick、粒子、UI 脉冲。
     分散到各个调用点手写，必然会出现同一个事件被设两遍、
     或者粒子比顿帧晚一帧的错位。所以强度只在表里定义一次，
     命中帧统一触发；只写 G 上的表现字段，不改动模拟层的判定。
     ========================================================= */
  /* 顿帧值都留出“两帧以上”的余量：0.020 只够 60fps 一帧，
     遇到一次 dt 抖动就只剩 24ms，手感会变成“没顿”。
     下限 = 0.030（两帧），slip 是环境事件，故意不顿。 */
  const FEED_TABLE = {
    poopLight: { stop: 0.000, kick: 0.32, shake: 0.55, flash: 0.05, power: 0.32, kind: 'poop', pulse: 'act' },
    poopMid:   { stop: 0.000, kick: 0.58, shake: 0.90, flash: 0.08, power: 0.62, kind: 'poop', pulse: 'hit' },
    poopFull:  { stop: 0.045, kick: 0.88, shake: 1.30, flash: 0.12, power: 1.00, kind: 'poop', pulse: 'hit' },
    pounce:    { stop: 0.060, kick: 1.00, shake: 1.05, flash: 0.16, power: 0.85, kind: 'land', pulse: 'hit' },
    flip:      { stop: 0.040, kick: 0.40, shake: 0.50, flash: 0.05, power: 0.45, kind: 'flip', pulse: 'act' },
    pickup:    { stop: 0.030, kick: 0.28, shake: 0.34, flash: 0.03, power: 0.28, kind: 'flip', pulse: 'act' },
    dash:      { stop: 0.032, kick: 0.52, shake: 0.70, flash: 0.04, power: 0.50, kind: 'dash', pulse: 'act' },
    crash:     { stop: 0.090, kick: 1.30, shake: 1.70, flash: 0.22, power: 1.00, kind: 'crash', pulse: 'bad' },
    slip:      { stop: 0.000, kick: 0.22, shake: 0.26, flash: 0.00, power: 0.30, kind: 'slip', pulse: 'warn' },
    land:      { stop: 0.034, kick: 0.42, shake: 0.55, flash: 0.03, power: 0.40, kind: 'land', pulse: 'act' }
  };

  /* 地面材质：模拟层给的是 asphalt/tile/water，FX 要的是 wet/wood/carpet/grass。
     在这里对一次口径，别让两边各自猜。 */
  function fxSurfaceOf(px, py, floor=G.floor){
    const s=surfaceAt(px,py,floor);
    if (s === 'wood') return 'wood';
    if (s === 'carpet') return 'carpet';
    if (s === 'grass') return 'grass';
    return 'wet';      // asphalt / tile / water 都归成「硬地面」
  }

  function feedEvent(name, o){
    o = o || {};
    const row = FEED_TABLE[name] || FEED_TABLE.land;
    const px = o.x??rat.x, py = o.y??rat.y;
    const power = Math.max(0, Math.min(1, o.power??row.power));
    const wx = w3x(px), wz = w3z(py);

    /* 顿帧：只延长不缩短，封顶 90ms；再长操作就发飘了 */
    if (row.stop > 0 && !o.noStop){
      G.hitStop = Math.max(G.hitStop, Math.min(0.09, row.stop));
    }
    /* 震动取最大值不叠加：两个事件同帧不会震成抽搐 */
    if (row.shake > 0){
      G.shake = Math.max(G.shake, row.shake * (0.6 + 0.4 * power));
      G.shakeT = Math.max(G.shakeT, 0.16 + 0.10 * power);
    }
    if (row.flash > 0){
      G.flash = Math.max(G.flash, row.flash);
    }
    C3.kick(row.kick * (0.65 + 0.35 * power), 0.14 + 0.10 * power);
    // x/y 是平面像素坐标，特效的高度必须和实体的世界坐标一致。
    const floor=o.floor??G.floor;
    const height=o.deckY??(BAYRAIL.active()?BAYRAIL.height():
      rat.stairway?.y??rat.deck?.y??yOf({x:px,y:py,floor}));
    FX3.hit(wx, wz, {
      kind: o.kind || row.kind,
      power: power,
      surface: o.surface || fxSurfaceOf(px, py, floor),
      dir: o.dir || null,
      y: height, floor
    });
    UI3.pulse(row.pulse||'hit');

    /* 验收要能读到「什么时候、多强、落在哪」，不能只凭截图猜 */
    feedLog.push({
      t: +G.t.toFixed(3),
      name: name, kind: row.kind, power: +power.toFixed(2),
      stop: row.stop, x: +px.toFixed(0), y: +py.toFixed(0)
    });
    if (feedLog.length > 24) feedLog.shift();
    return row;
  }
  // 释放当帧落地，后续动画不再改变落点或占用第二次冷却。
  function feedDrop(p,noStop=false){
    const name=p.runny>=1?'poopFull':p.runny>=.33?'poopMid':'poopLight';
    feedEvent(name,{x:p.x,y:p.y,floor:p.floor,deckY:yOf(p),surface:p.stainSurface,noStop});
  }

  return {feedEvent, feedDrop, fxSurfaceOf, log:()=>feedLog.slice()};
})();
