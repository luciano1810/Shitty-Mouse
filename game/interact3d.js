/* =========================================================
   interact3d —— 交互演出编排（window.I3）
   ---------------------------------------------------------
   为什么要有这一层：
     模拟层的 useItem / useStair / searchSource 都是“按一下立刻生效”，
     3D 里看到的就是东西瞬间少了、人瞬间换层。这里把一次交互拆成
     「前摇 → 命中 → 收势」三段：命中帧才调用原来的模拟函数，
     前面给玩家看清动作，后面把身体收回来。

   约束：
     · 一次演出 ≤ 0.55s；commit 只能调用一次，cancel 时也要补。
     · 不写模拟数据；commit 就是原来的交互函数。
     · 姿态走 ratModel.playOnce(id, dur)；拿不到就只做根位移，
       不抛错、不阻塞玩法。
   ========================================================= */

const I3 = (function(){
  'use strict';

  const api = {};
  const PI = Math.PI;

  const clamp01 = v => v < 0 ? 0 : (v > 1 ? 1 : v);
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  const damp = (c, t, rate, dt) =>
    (typeof RIG !== 'undefined' && RIG && RIG.damp)
      ? RIG.damp(c, t, rate, dt)
      : c + (t - c) * (1 - Math.exp(-rate * dt));

  /* =========================================================
     演出表
     ---------------------------------------------------------
     t / id：进入该时间点播放哪个姿态；dur 是该段持续时长。
     impact：命中帧（调用 commit）。< 0 表示只演动作、不改模拟。
     ========================================================= */
  const SHOW = {
    source: {
      dur: 0.42, impact: 0.28,
      phases: [
        { t: 0.00, id: 'reach',    dur: 0.08 },   // 两爪扒门
        { t: 0.08, id: 'rummage',  dur: 0.20 },   // 探身进去翻找
        { t: 0.28, id: 'pull',     dur: 0.14 }    // 翻出收手，门回弹
      ]
    },
    item: {
      dur: 0.24, impact: 0.12,
      phases: [
        { t: 0.00, id: 'pickup', dur: 0.12 },     // 低头叼
        { t: 0.12, id: 'taunt',  dur: 0.12 }      // 抬头，道具上浮
      ]
    },
    npc: {
      dur: 0.38, impact: 0.20,
      phases: [{ t: 0.00, id: 'leap', dur: 0.38 }] // 蹲 → 抛物线 → 落地缓冲
    },
    stairs: {
      dur: 0.38, impact: 0.18,
      phases: [{ t: 0.00, id: 'climb', dur: 0.38 }]
    },
    pipe: {
      dur: 0.38, impact: 0.28,
      phases: [{ t: 0.00, id: 'squeeze', dur: 0.38 }]
    },
    hole: {
      dur: 0.32, impact: -1,
      phases: [{ t: 0.00, id: 'duck', dur: 0.32 }]
    },
    eat: {
      dur: 0.52, impact: -1,
      phases: [{ t: 0.00, id: 'nibble', dur: 0.52 }]
    },
    poop: {
      dur: 0.32, impact: 0.10,
      phases: [{ t: 0.00, id: 'strain', dur: 0.32 }]
    },
    dash: {
      dur: 0.32, impact: 0.08,
      phases: [
        { t: 0.00, id: 'run',  dur: 0.08 },       // 起跑压低
        { t: 0.08, id: 'dash', dur: 0.24 }        // 尾巴拉直 + 落地缓冲
      ]
    }
  };

  /* 会挡住 E 的交互：看得见“正在做事”的这段时间不接受重复触发。
     吃/钻洞/拉屎/冲刺是表现叠加，不挡操作。 */
  const BLOCKING = {
    source: 1, item: 1, npc: 1, stairs: 1, pipe: 1
  };

  /* =========================================================
     环境
     ========================================================= */
  let env = {};
  let cur = null;          // 当前演出
  let heldPipe = false;    // 管道演出结束后仍压扁，直到 G.inPipe 结束
  let heldScale = 1.05;

  function ratModel(){
    try { return env.rat ? env.rat() : null; } catch (e){ return null; }
  }
  function groupOf(){
    const m = ratModel();
    return (m && m.group) ? m.group : null;
  }
  function worldShake(v){
    if (env.shake){ env.shake(v); return; }
    try {
      if (typeof G !== 'undefined' && G){ G.shake = Math.max(num(G.shake, 0), v); G.shakeT = 0.1; }
    } catch (e){}
  }
  function worldBurst(px, py, color, count, power){
    if (env.burst){ env.burst(px, py, color, count, power); return; }
    try {
      if (typeof FX3 !== 'undefined' && FX3.burst) FX3.burst(w3x(px), w3z(py), color, count, power);
    } catch (e){}
  }
  function worldRing(px, py, color, r0, r1, dur){
    if (env.ring){ env.ring(px, py, color, r0, r1, dur); return; }
    try {
      if (typeof FX3 !== 'undefined' && FX3.ring) FX3.ring(w3x(px), w3z(py), color, r0, r1, dur);
    } catch (e){}
  }
  function sfx(name){
    if (env.sfx){ try { env.sfx(name); } catch (e){} }
  }

  /* =========================================================
     姿态
     ========================================================= */
  function setPose(id, dur){
    if (!cur) return false;
    cur.pose = id;
    const m = ratModel();
    if (!m || typeof m.playOnce !== 'function') return false;   // 新骨架还没接上：静默降级
    try { return m.playOnce(id, Math.max(0.08, dur)) !== false; }
    catch (e){ return false; }
  }

  /* =========================================================
     门 / 盖
     ========================================================= */
  function doorFor(target){
    if (!target || !env.door) return null;
    try { return env.door(target) || null; } catch (e){ return null; }
  }

  /* =========================================================
     开始
     ========================================================= */
  api.init = function(o){
    if (o) for (const k in o) env[k] = o[k];
    return api;
  };

  api.busy = function(){
    return !!(cur && BLOCKING[cur.kind] && !cur.committed);
  };

  api.state = function(){
    if (!cur) return null;
    return {
      kind: cur.kind,
      t: +cur.t.toFixed(3),
      dur: cur.dur,
      pose: cur.pose,
      target: cur.target || null,
      impact: cur.impact,
      committed: !!cur.committed,
      door: cur.door ? +cur.door.state().toFixed(3) : null,
      /* 离地高度（米）：验收 leap/stairs 的弧线用，平时 0 */
      y: +(cur.liftY || 0).toFixed(3),
      /* 竖向缩放：pipe 压扁、落地缓冲的可观测值（1 = 原尺寸） */
      scaleY: +(cur.scaleY || 1).toFixed(3)
    };
  };

  api.play = function(kind, target, commit){
    const show = SHOW[kind];
    if (!show) return false;

    /* 已经在演：阻塞型不接受叠加；表现型先收尾（该 commit 的照常 commit） */
    if (cur){
      if (BLOCKING[cur.kind]) return false;
      finish(true);
    }

    /* 楼梯：目标层不存在就退回原来的瞬间换层 */
    if (kind === 'stairs'){
      const to = (target && target.ref) ? target.ref.to : null;
      if (typeof MAP === 'undefined' || to === null || to === undefined || !MAP[to]){
        return false;
      }
    }
    if (kind === 'npc' && target && target.ref && target.ref.dead){
      return false;
    }

    const g = groupOf();
    /* 上一轮管道压扁还没恢复就又触发交互：先把尺寸还原，
       否则会把压扁后的 scale 当成 baseScale 记下来。 */
    if (heldPipe && g){
      g.scale.set(heldScale, heldScale, heldScale);
      heldPipe = false;
    }
    const tx = target ? num(target.x, 0) : 0;
    const ty = target ? num(target.y, 0) : 0;
    const rpx = (typeof rat !== 'undefined') ? num(rat.x, tx) : tx;
    const rpy = (typeof rat !== 'undefined') ? num(rat.y, ty) : ty;
    const dx = (tx - rpx) / 40, dy = (ty - rpy) / 40;
    const dist = Math.hypot(dx, dy) || 0;
    const face = target ? (PI / 2 - Math.atan2(ty - rpy, tx - rpx)) : (g ? g.rotation.y : 0);

    heldPipe = false;

    cur = {
      kind: kind,
      target: target || null,
      commit: (typeof commit === 'function') ? commit : null,
      committed: false,
      t: 0,
      dur: show.dur,
      impact: show.impact,
      pose: null,
      phases: show.phases,
      nextPhase: 0,
      door: kind === 'source' ? doorFor(target) : null,
      doorK: 0,
      doorSfx: false,
      rummagePuff: false,
      itemRef: (kind === 'item' && target) ? target.ref : null,
      itemMoved: false,
      liftY: 0,
      tx: tx, ty: ty,
      dirX: dist > 0.001 ? dx / dist : 0,
      dirY: dist > 0.001 ? dy / dist : 0,
      dist: dist,
      face: face,
      baseScale: g ? num(g.scale.x, 1.05) : 1.05,
      baseRotX: g ? num(g.rotation.x, 0) : 0,
      baseRotZ: g ? num(g.rotation.z, 0) : 0
    };
    return true;
  };

  function safeCommit(fn){
    if (typeof fn !== 'function') return;
    try { fn(); } catch (e){ console.warn('I3 commit 失败', e); }
  }

  /* =========================================================
     命中帧
     ========================================================= */
  const FEED_NAME = {
    source: 'flip', item: 'pickup', npc: 'pounce', stairs: 'land', pipe: 'flip'
  };

  function impactFx(c){
    const x = c.tx, y = c.ty;

    /* 音效永远由这里发（它知道是哪个动作在演出）。 */
    if (c.kind === 'source') sfx('pickup');
    else if (c.kind === 'item') sfx('pickup');
    else if (c.kind === 'stairs') sfx('stairs');
    else if (c.kind === 'pipe') sfx('pipe');

    /* 震动 / 粒子 / 顿帧交给 core 的 FEED 表一次给全；
       还在这里手写一份会出现「同一事件震两下、粒子两批」。
       没装 FEED 时才退回旧的散装强度。 */
    if (c.kind === 'poop' && typeof G3 !== 'undefined' && G3.feed) return;   // 力度在 doPoop 里按蓄力分档
    const feedName = FEED_NAME[c.kind] || null;
    let delegated = false;
    if (feedName && typeof G3 !== 'undefined' && G3.feed){
      try { G3.feed(feedName, { x: x, y: y }); delegated = true; } catch (e){}
    }
    if (delegated) return;

    if (c.kind === 'source'){
      worldShake(0.35);
      worldBurst(x, y, '#bfe0ff', 12, 70);
      worldRing(x, y, '#bfe0ff', 8, 46, 0.3);
    } else if (c.kind === 'item'){
      worldShake(0.30);
      worldRing(x, y, '#ffe3a8', 6, 34, 0.28);
    } else if (c.kind === 'npc'){
      worldShake(0.50);
      worldBurst(x, y, '#c8b79c', 10, 110);
    } else if (c.kind === 'stairs'){
      worldShake(0.35);
    } else if (c.kind === 'pipe'){
      worldShake(0.40);
      worldBurst(x, y, '#c9d8e0', 8, 50);
    } else if (c.kind === 'poop'){
      worldShake(0.35);
      worldRing(x, y, '#d8c69c', 5, 38, 0.3);
    } else if (c.kind === 'dash'){
      worldShake(0.30);
      worldBurst(x, y, '#c8b79c', 5, 70);
    }
  }

  function commitNow(){
    if (!cur || cur.committed) return;
    cur.committed = true;              // 先置位：commit 内部再触发 cancel 也不会重入
    safeCommit(cur.commit);
    impactFx(cur);
  }

  /* =========================================================
     每帧
     ========================================================= */
  function applyPose(c, dt){
    const g = groupOf();
    const p = c.t;
    let ox = 0, oz = 0, oy = 0;
    let sx = 1, sy = 1, sz = 1;
    let rx = 0, rz = 0;

    if (c.kind === 'source'){
      /* 0-0.08 立刻扒门；0.08-0.28 探身左右翻找；0.28 后翻出收手 */
      let lean;
      if (p < 0.08){
        lean = (p / 0.08) * 0.62;
      } else if (p < 0.28){
        const u = (p - 0.08) / 0.20;
        lean = 0.62 + 0.38 * Math.sin(u * PI * 0.5);
        const dig = Math.sin(u * PI * 3.5);
        rz = dig * 0.13;
        oy = -0.014 * lean + Math.abs(dig) * 0.010;
        if (!c.rummagePuff && u >= 0.52){
          c.rummagePuff = true;
          worldBurst(c.tx, c.ty, '#e6d7b8', 5, 38);
        }
      } else {
        lean = 0.60 * (1 - clamp01((p - 0.28) / 0.14));
      }
      ox = c.dirX * 0.075 * lean;
      oz = c.dirY * 0.075 * lean;
      if (p < 0.08 || p >= 0.28) oy = -0.012 * lean;
      rx = c.baseRotX - 0.18 * lean;   // 前倾（+Z 朝前，负 X 轴转角让头往下）
      /* 门：按下立刻响应打开，翻找结束回弹。阻尼只放在这里，门本身只认 0..1 */
      const targetK = p < 0.28 ? 1 : 0;
      const prev = c.doorK;
      c.doorK = damp(c.doorK, targetK, targetK > prev ? 24 : 13, dt);
      if (c.door) c.door.set(c.doorK);
      if (!c.doorSfx){ c.doorSfx = true; sfx('door'); }
    } else if (c.kind === 'item'){
      if (p < 0.12){
        oy = -0.028 * Math.sin(clamp01(p / 0.12) * PI * 0.5);
        rx = c.baseRotX - 0.16;
        ox = c.dirX * 0.03;
        oz = c.dirY * 0.03;
      } else {
        const k = clamp01((p - 0.12) / 0.12);
        oy = 0.035 * Math.sin(k * PI);
        rx = c.baseRotX - 0.16 * (1 - k);
        if (env.itemFx && c.itemRef){
          env.itemFx(c.itemRef, 0.22 * Math.sin(k * PI * 0.9), 1 - 0.42 * k);
          c.itemMoved = true;
        }
      }
    } else if (c.kind === 'npc'){
      const j0 = 0.08, j1 = 0.20;
      if (p < j0){
        sy = 0.88; oy = -0.022; rx = c.baseRotX - 0.12;
      } else if (p < j1){
        const k = (p - j0) / (j1 - j0);
        oy = Math.sin(k * PI) * 0.55;
        const fwd = Math.min(c.dist, 1.2) * 0.55 * k;
        ox = c.dirX * fwd; oz = c.dirY * fwd;
        rx = c.baseRotX - 0.26 * Math.sin(k * PI);
        sy = 1 + 0.06 * Math.sin(k * PI);
      } else {
        const k = clamp01((p - j1) / 0.18);
        const fwd = Math.min(c.dist, 1.2) * 0.55 * (1 - k);
        ox = c.dirX * fwd; oz = c.dirY * fwd;
        sy = 1 - 0.18 * Math.sin(k * PI);
      }
    } else if (c.kind === 'stairs'){
      /* 0-0.18 向上爬 0.6 格；0.18 命中换层，随后落地缓冲 */
      if (p < 0.18){
        const k = clamp01(p / 0.18);
        oy = 0.6 * k;
        rx = c.baseRotX - 0.12 * k;
        ox = c.dirX * 0.05 * k; oz = c.dirY * 0.05 * k;
      } else {
        const k = clamp01((p - 0.18) / 0.20);
        sy = 1 - 0.10 * Math.sin(k * PI);
      }
    } else if (c.kind === 'pipe'){
      const k = clamp01(p / 0.28);
      sy = 1 - 0.45 * k;
      sz = 1 + 0.35 * k;
      sx = 1 + 0.10 * k;
      const fwd = 0.32 * k;
      ox = c.dirX * fwd; oz = c.dirY * fwd;
      rx = c.baseRotX - 0.10 * k;
    } else if (c.kind === 'hole'){
      const k = Math.sin(clamp01(p / 0.32) * PI * 0.5);
      sy = 1 - 0.38 * k;
      oy = -0.015 * k;
      rx = c.baseRotX - 0.12 * k;
    } else if (c.kind === 'eat'){
      /* 三口啃：每口前点一下，不改数值 */
      const bite = Math.abs(Math.sin(p * PI * 3));
      oy = -0.010 * bite;
      rx = c.baseRotX - 0.10 * bite;
    } else if (c.kind === 'poop'){
      if (p < 0.10){
        sy = 0.86; oy = -0.026; rx = c.baseRotX - 0.18;
      } else {
        const k = clamp01((p - 0.10) / 0.20);
        rx = c.baseRotX + 0.30 * Math.sin(k * PI);   // 身体前压、屁股抬
        oy = 0.012 * Math.sin(k * PI);
      }
    } else if (c.kind === 'dash'){
      if (p < 0.08){
        const k = clamp01(p / 0.08);
        sy = 1 - 0.15 * k; oy = -0.020 * k;
        rx = c.baseRotX - 0.12 * k;
      } else {
        const k = clamp01((p - 0.08) / 0.24);
        sy = 1 + 0.06 * Math.sin(k * PI) - 0.10 * Math.sin(clamp01((k - 0.72) / 0.28) * PI);
        oy = 0.015 * Math.sin(k * PI);
        rx = c.baseRotX - 0.18 * Math.sin(k * PI);
      }
    }

    c.liftY = oy;
    c.scaleY = sy;
    if (!g) return;
    g.position.x += ox;
    g.position.z += oz;
    g.position.y += oy;
    g.scale.set(c.baseScale * sx, c.baseScale * sy, c.baseScale * sz);
    g.rotation.x = rx;
    g.rotation.z = c.baseRotZ + rz;
    /* 面向目标：不写 rat.ang，只把模型转过去 */
    if (c.target) g.rotation.y = damp(g.rotation.y, c.face, 14, dt);
  }

  function restore(g, c){
    if (!g) return;
    g.scale.set(c.baseScale, c.baseScale, c.baseScale);
    g.rotation.x = c.baseRotX;
    g.rotation.z = c.baseRotZ;
  }

  function finish(canceled){
    if (!cur) return;
    const c = cur;
    if (!c.committed) commitNow();
    if (c.door) c.door.set(0);
    if (c.itemMoved && env.itemFx && c.itemRef) env.itemFx(c.itemRef, 0, 1);
    const g = groupOf();
    if (g){
      if (c.kind === 'pipe' && typeof G !== 'undefined' && G && G.inPipe){
        /* 还在管道里：保持压扁，等 G.inPipe 结束再恢复 */
        heldPipe = true;
        heldScale = c.baseScale;
        g.scale.set(heldScale * 1.10, heldScale * 0.55, heldScale * 1.35);
      } else {
        restore(g, c);
        if (typeof rat !== 'undefined' && rat){
          g.rotation.y = PI / 2 - num(rat.ang, 0);
        }
      }
    }
    cur = null;
  }

  function updateHeldPipe(){
    const g = groupOf();
    if (!g){ heldPipe = false; return; }
    if (typeof G !== 'undefined' && G && G.inPipe){
      g.scale.set(heldScale * 1.10, heldScale * 0.55, heldScale * 1.35);
    } else {
      g.scale.set(heldScale, heldScale, heldScale);
      heldPipe = false;
    }
  }

  api.update = function(dt){
    dt = Math.min(0.05, num(dt, 0.016));
    if (heldPipe) updateHeldPipe();
    if (!cur) return;

    const c = cur;
    c.t = Math.min(c.dur + 0.001, c.t + dt);

    /* 阶段姿态：跨过时间点才播，避免每帧重播 */
    while (c.nextPhase < c.phases.length && c.t >= c.phases[c.nextPhase].t){
      const ph = c.phases[c.nextPhase++];
      setPose(ph.id, ph.dur);
      /* 探身翻找的第一下：播翻找沙沙声，门内冷气/灰尘先扑出来一点 */
      if (ph.id === 'rummage' && c.kind === 'source'){
        sfx('search');
        worldBurst(c.tx, c.ty, '#cfe6ee', 6, 34);
      }
    }

    if (c.impact >= 0 && !c.committed && c.t >= c.impact){
      commitNow();
    }

    applyPose(c, dt);

    if (c.t >= c.dur){
      finish(false);
    }
  };

  // A movement cancel commits at the original target. A world reset must not.
  api.discard = function(){
    if(cur){cur.committed=true;finish(true);}
    heldPipe=false;
  };

  api.cancel = function(){
    if(cur)finish(true);
    if(heldPipe && !G.inPipe)updateHeldPipe();
  };

  /* =========================================================
     调试 / 验收
     ========================================================= */
  api.kinds = function(){ return Object.keys(SHOW); };
  api.show = function(kind){ return SHOW[kind] || null; };
  api.debug = function(){
    return {
      hasRat: !!env.rat, hasDoor: !!env.door, hasItemFx: !!env.itemFx,
      active: !!cur, item: !!ratModel()
    };
  };

  return api;
})();

window.I3 = I3;
