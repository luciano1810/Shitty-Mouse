// 每次操作只保留一个命中回调。移动取消可提前提交，换层和重开直接丢弃。
const I3=(()=>{
  const {SHOW,BLOCKING,FEED_NAME}=Gestures;
  const api = {};
  const PI = Math.PI;
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  let env;
  let cur = null;          // 当前演出
  let heldPipe = false;    // 管道演出结束后仍压扁，直到 G.inPipe 结束
  let heldScale = 1.05;

  let view;
  function setPose(id,dur){
    cur.pose=id;
    env.rat()?.playOnce(id,Math.max(.08,dur));
  }
  api.init=function(hooks){
    env=hooks;
    view=interactionPose(hooks);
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
    if(!show||!view)return false;

    /* 已经在演：阻塞型不接受叠加；表现型先收尾（该 commit 的照常 commit） */
    if (cur){
      if (api.busy()) return false;
      finish();
    }

    /* 楼梯：目标层不存在就退回原来的瞬间换层 */
    if (kind === 'stairs'){
      const to = (target && target.ref) ? target.ref.to : null;
      if (to==null || !MAP[to]){
        return false;
      }
    }
    if (kind === 'npc' && target && target.ref && target.ref.dead){
      return false;
    }

    const g = view.groupOf();
    /* 上一轮管道压扁还没恢复就又触发交互：先把尺寸还原，
       否则会把压扁后的 scale 当成 baseScale 记下来。 */
    if (heldPipe && g){
      g.scale.set(heldScale, heldScale, heldScale);
      heldPipe = false;
    }
    const tx = target ? num(target.x, 0) : 0;
    const ty = target ? num(target.y, 0) : 0;
    const rpx = rat.x;
    const rpy = rat.y;
    const dx = (tx - rpx) / TILE, dy = (ty - rpy) / TILE;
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
      door: kind === 'source' ? env.door(target) : null,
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

  function commitNow(){
    const action=cur;
    if(!action||action.committed)return;
    action.committed=true;
    action.commit?.();
    if(cur!==action)return;
    const {kind,tx:x,ty:y}=action;
    if(kind==='source'||kind==='item')env.sfx('pickup');
    else if(kind==='stairs'||kind==='pipe')env.sfx(kind);
    if(FEED_NAME[kind])env.feed(FEED_NAME[kind],{x,y});
    if(kind==='dash'){
      env.shake(.30);
      env.burst(x,y,'#c8b79c',5,70);
    }
  }

  function finish(){
    if (!cur) return;
    const c = cur;
    if(!c.committed)commitNow();
    if(cur!==c)return;
    if (c.door) c.door.set(0);
    if (c.itemMoved && c.itemRef) env.itemFx(c.itemRef, 0, 1);
    const g = view.groupOf();
    if (g){
      if (c.kind === 'pipe' && G.inPipe){
        /* 还在管道里：保持压扁，等 G.inPipe 结束再恢复 */
        heldPipe = true;
        heldScale = c.baseScale;
        g.scale.set(heldScale * 1.10, heldScale * 0.55, heldScale * 1.35);
      } else {
        view.restore(g,c);
        g.rotation.y=PI/2-rat.ang;
      }
    }
    cur = null;
  }

  function updateHeldPipe(){
    const g = view.groupOf();
    if (!g){ heldPipe = false; return; }
    if (G.inPipe){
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
        env.sfx('search');
        env.burst(c.tx, c.ty, '#cfe6ee', 6, 34);
      }
    }

    if (c.impact >= 0 && !c.committed && c.t >= c.impact){
      commitNow();
    }

    if(cur!==c)return;
    view.applyPose(c,dt);

    if (c.t >= c.dur){
      finish();
    }
  };

  // A movement cancel commits at the original target. A world reset must not.
  api.discard = function(){
    if(cur){cur.committed=true;finish();}
    heldPipe=false;
  };

  api.cancel = function(){
    if(cur)finish();
    if(heldPipe && !G.inPipe)updateHeldPipe();
  };

  /* =========================================================
     调试 / 验收
     ========================================================= */
  api.kinds = function(){ return Object.keys(SHOW); };
  api.show = function(kind){ return SHOW[kind] || null; };
  api.debug = function(){
    return {
      hasRat: !!env?.rat, hasDoor: !!env?.door, hasItemFx: !!env?.itemFx,
      active: !!cur, item: !!env?.rat()
    };
  };

  return api;
})();

window.I3 = I3;
