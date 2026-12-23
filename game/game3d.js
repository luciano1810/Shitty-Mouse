/* =========================================================
   game3d —— 模拟层 ↔ 3D 世界的胶水
   ---------------------------------------------------------
   · 模拟层负责核心玩法（老鼠/猫/主人/车/任务/结算）
   · 只替换：绘制、镜头、输入、交互提示
   · 实体按需创建、按距离剔除；重置时整体清理
   ========================================================= */

const G3 = (function(){
  const api = {
    started: false,
    paused: false,
    booted: false,
    ready: false,
    get hero(){return HERO3.active.id;}
  };
  rat.hero=HERO3.load().id;

  /* 模拟字段可能 undefined：统一走这个读取器 */
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;

  let lastDt = 0.016;
  let lastNoTargetT = -9;
  let highlightRing = null;
  let highlightBeam = null;
  let itemLift = new Map();
  let promptText = '';
  let promptT = 0;

  /* =========================================================
     焦点：一份解析结果同时喂高亮、提示、E 执行与够得着判定
     ---------------------------------------------------------
     以前高亮读 anchorOf（模型包围盒中心）、E 读 withinReach（另一套
     距离），两边半径还不一样（提示 260px / 执行 220px）。结果就是：
       · 环画在柜子正中间，人站在另一侧也显示「可翻」；
       · 260px 处提示已出现，按 E 却回「附近没有可操作的东西」。
     现在只保留一份解析结果，谁都不许自己再算一遍。
     ========================================================= */
  let focusT = null;            // 当前焦点目标
  let focusSpot = null;         // 可站交互位（像素坐标）
  let focusReach = false;       // 站没站到交互位上
  const feedLog = [];           // 最近 24 条冲击，验收脚本读它

  const FOCUS_RANGE = 260;      // 提示与 E 共用同一搜索半径（px）
  const REACH_SPOT = 34;        // 离交互位多近算「站好了」
  const REACH_CENTER = 70;      // 兜底：大件四周被占死时按中心算
  const FOCUS_TOAST_GAP = 0.45; // 同一句提示的最小间隔（秒）

  const keys = Object.create(null);
  const movementKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight']);
  const joy = {x:0,y:0,run:false};
  let touchMove = null;
  let touchLook = null;
  let touchStartT = 0;
  let touchMoved = 0;

  /* 移动方向死区：合力低于这个值当作没推（摇杆漂移、两个键互相抵消） */
  const MOVE_DEAD = 0.08;

  /* 角色模型转向：模拟层的 rat.ang 是瞬时值，模型按最短角自己追过去。
     TURN_CAP 是角速度上限（rad/s），TURN_EASE 是追近的缓动强度。 */
  const TURN_CAP = 16;      // 角速度上限（rad/s）：180° 掉头约 0.2s
  const TURN_EASE = 60;     // 收尾缓动：只影响最后几度的落点，不拖慢整体
  let ratVisYaw = 0;

  /* 指针锁定状态：只有左键点击 / 恢复按钮会把它设成 true */
  let lockWanted = false;   // 玩家想要鼠标视角
  let lockDenied = false;   // 浏览器拒绝过锁定 → 静默降级成右键拖拽
  let lockAskAt = -9;       // 上次请求锁定的时间（节流，避免恢复时连发）
  let lockGotAt = -9999;    // 最近一次拿到锁定的时间（刚拿到就被收回不算“按 Esc”）

  const tracked = {
    npcs: new Map(),
    riders: new Map(),
    railFoods: new Map(),
    railPoops: new Map(),
    cats: new Map(),
    cars: new Map(),
    poops: new Map(),
    items: new Map(),
    owners: new Map(),
    pursuers: new Map(),
    foods: new Map()
  };

  let streetGroup = null, furn0 = null, furn1 = null;
  let ratModel = null;
  let fpsAcc = 0, fpsN = 0, fpsT = 0, fpsShow = 0;
  let fallbackUI = null;

  /* =========================================================
     交互演出（I3）
     ---------------------------------------------------------
     模拟层的 useThing / doPoop / tryDash / eat 都是“立刻生效”。
     这里保留原始函数，再包一层：按 E 时先播 0.3 秒动作，
     命中帧才真正调用原函数。I3 缺席时全部退回原逻辑。
     ========================================================= */
  const baseUseThing = useThing;
  const baseDoPoop = doPoop;
  const baseTryDash = tryDash;
  const baseEat = eat;

  function i3Busy(){
    try { return (typeof I3 !== 'undefined' && I3.busy) ? I3.busy() : false; }
    catch (e){ return false; }
  }
  function i3Play(kind, target, commit){
    try {
      return (typeof I3 !== 'undefined' && I3.play) ? I3.play(kind, target, commit) : false;
    } catch (e){ console.warn('I3.play 失败', e); return false; }
  }
  function i3Cancel(){
    try { if (typeof I3 !== 'undefined' && I3.cancel) I3.cancel(); } catch (e){}
  }

  /* 找 source 对应的 MAP obj：SOURCES 只存了格子坐标与 key，
     家具门轴是按 MAP[floor].objs 的条目登记的，必须回到物件本身。 */
  function sourceObj(src){
    if (!src) return null;
    if (src.obj) return src.obj;
    if (src.city) return null;
    let list = [];
    try { list = (MAP[src.floor] && MAP[src.floor].objs) || []; } catch (e){ return null; }
    const cx = num(src.x, 0), cy = num(src.y, 0);
    let best = null, bd = 1e9;
    for (const o of list){
      if (!o || !o.kind) continue;
      /* SOURCES 的坐标 = 占格中心；物件中心 = x + floor(w/2) + 0.5 格 */
      const ox = (num(o.x, 0) + Math.floor(num(o.w, 1) / 2)) * TILE + TILE / 2;
      const oy = (num(o.y, 0) + Math.floor(num(o.h, 1) / 2)) * TILE + TILE / 2;
      const d = Math.hypot(ox - cx, oy - cy);
      if (o.src && o.src === src.key && d < 2) return o;
      if (!o.src && (o.kind === 'bin' || o.kind === 'trash' || o.kind === 'dumpster') &&
          d < bd && d < TILE * 2.2){
        bd = d; best = o;
      }
    }
    if (best) return best;
    for (const o of list){
      if (!o || !o.kind || o.src !== src.key) continue;
      const ox = (num(o.x, 0) + Math.floor(num(o.w, 1) / 2)) * TILE + TILE / 2;
      const oy = (num(o.y, 0) + Math.floor(num(o.h, 1) / 2)) * TILE + TILE / 2;
      const d = Math.hypot(ox - cx, oy - cy);
      if (d < bd){ bd = d; best = o; }
    }
    return best;
  }

  function doorFor(t){
    if (!t || t.kind !== 'source') return null;
    const o = sourceObj(t.ref);
    if (!o) return null;
    let a = null;
    try { if (typeof F3 !== 'undefined' && F3.anim) a = F3.anim(o); } catch (e){}
    if (!a){ try { if (typeof P3 !== 'undefined' && P3.anim) a = P3.anim(o); } catch (e){} }
    return a || null;
  }

  function itemFx(ref, lift, scale){
    const m = tracked.items.get(ref);
    if (!m || !m.group) return;
    if (lift) m.group.position.y += lift;
    m.group.scale.setScalar(scale);
  }

  function i3Sfx(name){
    if (typeof AU !== 'undefined' && AU.playEvent){
      if (name === 'door' || name === 'search' || name === 'pickup'){
        AU.playEvent(name, typeof auXY === 'function' ? auXY() : {});
        return;
      }
    }
    if (typeof sfx === 'undefined') return;
    try {
      if (name === 'stairs'){ if (sfx.stairs) sfx.stairs(); return; }
      if (name === 'pipe'){ if (sfx.pipeIn) sfx.pipeIn(); return; }
      if (sfx.click) sfx.click();
    } catch (e){}
  }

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
    let s = null;
    try { if (typeof surfaceAt === 'function') s = surfaceAt(px, py, floor); } catch (e){}
    if (s === 'wood') return 'wood';
    if (s === 'carpet') return 'carpet';
    if (s === 'grass') return 'grass';
    return 'wet';      // asphalt / tile / water 都归成「硬地面」
  }

  function feedEvent(name, o){
    o = o || {};
    const row = FEED_TABLE[name] || FEED_TABLE.land;
    const px = num(o.x, rat.x), py = num(o.y, rat.y);
    const power = Math.max(0, Math.min(1, num(o.power, row.power)));
    const wx = w3x(px), wz = w3z(py);

    /* 顿帧：只延长不缩短，封顶 90ms；再长操作就发飘了 */
    if (row.stop > 0 && !o.noStop && typeof G !== 'undefined'){
      G.hitStop = Math.max(num(G.hitStop, 0), Math.min(0.09, row.stop));
    }
    /* 震动取最大值不叠加：两个事件同帧不会震成抽搐 */
    if (row.shake > 0 && typeof G !== 'undefined'){
      G.shake = Math.max(num(G.shake, 0), row.shake * (0.6 + 0.4 * power));
      G.shakeT = Math.max(num(G.shakeT, 0), 0.16 + 0.10 * power);
    }
    if (row.flash > 0 && typeof G !== 'undefined'){
      G.flash = Math.max(num(G.flash, 0), row.flash);
    }
    try {
      if (typeof C3 !== 'undefined' && C3.kick){
        C3.kick(row.kick * (0.65 + 0.35 * power), 0.14 + 0.10 * power);
      }
    } catch (e){}
    try {
      if (typeof FX3 !== 'undefined' && FX3.hit){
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
      } else if (typeof FX3 !== 'undefined' && FX3.burst){
        FX3.burst(wx, wz, o.color || 0xd8c9a8, Math.round(6 + 26 * power), power);
      }
    } catch (e){}
    try {
      if (typeof UI3 !== 'undefined' && UI3.pulse) UI3.pulse(row.pulse || 'hit');
    } catch (e){}

    /* 验收要能读到「什么时候、多强、落在哪」，不能只凭截图猜 */
    feedLog.push({
      t: +(typeof G !== 'undefined' ? num(G.t, 0) : 0).toFixed(3),
      name: name, kind: row.kind, power: +power.toFixed(2),
      stop: row.stop, x: +px.toFixed(0), y: +py.toFixed(0)
    });
    if (feedLog.length > 24) feedLog.shift();
    return row;
  }
  api.feed = feedEvent;
  api.feedLog = function(){ return feedLog.slice(); };

  /* =========================================================
     抓捕期间锁住位移。反抗成功立即归还操作，落地只影响模型高度。
     ========================================================= */
  let catchSeq = null;
  let releaseLift = 0;
  let catchUI = null;

  /* 被抓 QTE 卡
     ---------------------------------------------------------
     一条命之后，被抓不再是「扣一条命再扔回角落」，而是一个 0.9 秒的
     反抗窗口：按下空格 / 左键就把屎拉在抓你的人身上，趁他滑倒挣脱；
     窗口走完还没按，就是这一局结束。
     卡是屏幕空间的：镜头推近时世界坐标里的飘字会飞到画面外面去。 */
  function ensureCatchUI(){
    if (catchUI || typeof document === 'undefined') return catchUI;
    const wrap = document.createElement('div');
    wrap.id = 'i3catch';
    wrap.style.cssText =
      'position:fixed;left:0;right:0;top:27%;display:flex;flex-direction:column;align-items:center;' +
      'gap:9px;pointer-events:none;z-index:7;opacity:0;transition:opacity .14s ease;';
    const title = document.createElement('div');
    title.style.cssText =
      'font:800 34px/1.15 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;letter-spacing:4px;' +
      'color:#ffd9c8;text-shadow:0 3px 18px rgba(0,0,0,.75),0 0 22px rgba(255,110,80,.45);';
    const sub = document.createElement('div');
    sub.style.cssText =
      'font:700 12.5px/1.3 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;letter-spacing:2px;' +
      'color:#ffc09a;text-shadow:0 2px 10px rgba(0,0,0,.7);';
    const track = document.createElement('div');
    track.style.cssText =
      'width:236px;height:5px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden;' +
      'box-shadow:0 0 14px rgba(255,120,80,.28),inset 0 1px 0 rgba(255,255,255,.12);';
    const bar = document.createElement('div');
    bar.style.cssText =
      'height:100%;width:100%;transform-origin:left center;' +
      'background:linear-gradient(90deg,#ffd08a,#ff8a5c);transition:transform .06s linear;';
    track.appendChild(bar);
    wrap.appendChild(title); wrap.appendChild(sub); wrap.appendChild(track);
    document.body.appendChild(wrap);
    catchUI = { wrap: wrap, title: title, sub: sub, bar: bar, timer: 0 };
    return catchUI;
  }
  function qteShow(title, sub){
    Tide.struggle=[title,sub];
    const u = ensureCatchUI();
    if (!u) return;
    clearTimeout(u.timer);
    u.title.textContent = title;
    u.sub.textContent = sub || '';
    u.sub.style.display = sub ? '' : 'none';
    u.wrap.style.opacity = '1';
  }
  function qteBar(k){
    if (!catchUI) return;
    catchUI.bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, +k || 0)).toFixed(3) + ')';
  }
  function qteHide(delay){
    const u = ensureCatchUI();
    if (!u) return;
    clearTimeout(u.timer);
    u.timer = setTimeout(function(){ if (catchUI) catchUI.wrap.style.opacity = '0'; }, Math.max(0, delay || 0));
  }

  function showEscapePrompt(s){
    const empty = rat.gut <= 0;
    if (s.empty === empty) return;
    s.empty = empty;
    const caughtBy = {
      airportStaff:'被机场工作人员拎住了',owner:'被住户拎住了',cat:'被猫扑住了',
      police:'被警察抓住了',dog:'被警犬按住了',
      agent:'理赔员收网了',army:'被军队扣住了',vacuum:'被吸住了'
    };
    const hint = isCoarsePointer() ? '轻点屏幕挣脱' : '空格 / 左键 · 拉屎反抗';
    qteShow(caughtBy[s.by], empty ? '肚子空了，无法挣脱' : hint);
  }

  function captorModel(by,ref){
    if(by==='cat')return tracked.cats.get(ref)||ref.transitModel;
    if(by==='airportStaff')return tracked.npcs.get(ref);
    if(by==='police' || by==='dog')return tracked.pursuers.get(ref);
    return tracked.owners.get(ref);
  }
  function beginCatch(by, ref){
    if (catchSeq || api.paused || !api.started || G.inHole || G.inPipe || G.fall || rat.hidden>0 || rat.inv>0 ||
        rat.jetLift || ref?.jetLift || (typeof TideSewer!=='undefined' && (TideSewer.active() || TideSewer.transitioning()))) return false;
    if (typeof G !== 'undefined' && G.over) return false;

    usePouch();
    /* 只有一条命：这里不再预先扣命。命在「没挣脱」的那一刻才归零，
       挣脱成功就还是 1 条命。 */
    G.combo = 0; G.comboT = 0;
    rat.vx = 0; rat.vy = 0; rat.dashT = 0;
    cancelChargeInput();
    stopSpray();
    rat.inv = Math.max(num(rat.inv, 0), by === 'owner' ? 2.4 : 2.2);
    G.flash = Math.max(num(G.flash, 0), by === 'owner' ? 0.20 : 0.16);

    if (by === 'cat' && ref){
      /* 不要把猫置成 stun：stun 的骨架姿势是四脚朝天，看起来像猫晕了，
         而这里需要的是「猫压住了老鼠」。位置由 updateCatch 每帧钉到老鼠身上，
         重新被抓由 rat.inv 阻断，不靠 stun。 */
      ref.stun = 0;
      ref.state = 'chase';
      ref.path = []; ref.pathT = 0;
    } else if(by==='airportStaff' || by==='police' || by==='dog'){
      ref.vx=ref.vy=0;ref.path=[];
      if(ref.x!==rat.x || ref.y!==rat.y)ref.ang=Math.atan2(rat.y-ref.y,rat.x-ref.x);
    } else if (by === 'owner' && ref){
      G.ownerCatches++; ref.caughtCd = 2.4;
      ref.state = 'patrol'; ref.t = 0; ref.path = [];
      let cap = 100;
      try { if (typeof CFG !== 'undefined' && CFG && isFinite(CFG.noiseMax)) cap = CFG.noiseMax; } catch (e){}
      G.noise = Math.min(cap, num(G.noise, 0) + 20);
      if(G.pursuit)G.pursuit.noiseUntil=G.t+1.15;
    }

    releaseLift = 0;
    catchSeq = {
      t: 0, dur: 2.0, by: by, ref: ref || null,
      from: { x: rat.x, y: rat.y },
      zoom0: (typeof C3 !== 'undefined' && C3.settings) ? num(C3.settings.dist, 3.1) : 3.1,
      window: 0.90,               // 反抗窗口（秒）
      lift: 0, failed: false
    };

    try { hud(); } catch (e){}
    try {
      if (typeof sfx !== 'undefined'){
        if ((by === 'owner' || by==='airportStaff' || by==='police') && sfx.ownerCatch) sfx.ownerCatch();
        else if (sfx.caught) sfx.caught();
      }
    } catch (e){}
    showEscapePrompt(catchSeq);
    try { qteBar(1); } catch (e){}
    try { if (typeof C3 !== 'undefined' && C3.kick) C3.kick(1.25, 0.34); } catch (e){}
    try {
      if (typeof FX3 !== 'undefined' && FX3.hit){
        FX3.hit(w3x(rat.x), w3z(rat.y), { kind: 'scare', power: 0.55, surface: fxSurfaceOf(rat.x, rat.y) });
      }
    } catch (e){}
    // 主角骨架跟随 userData.held，避免固定时长的抓取动作覆盖挣脱后的跑步。
    /* 抓人的一方也要有「扑住/抓住」的姿态；否则猫会是躺地晕厥的 stun 姿势 */
    try {
      const m=captorModel(by,ref);
      if (m && m.playOnce && !m.holdPoint) m.playOnce(by === 'cat' ? 'bite' : 'grab', 1.2);
    } catch (e){}
    try { if (typeof UI3 !== 'undefined' && UI3.pulse) UI3.pulse('bad'); } catch (e){}
    return true;
  }

  /* 反抗：把屎拉在抓你的人身上，趁他滑倒挣脱 */
  function tryRebel(){
    const s = catchSeq;
    if (api.paused || !s || s.failed) return false;
    showEscapePrompt(s);
    if (s.empty) return false;
    const pile=baseDoPoop(0.55,true);
    if (!pile) return false;
    G.pursuit.escapes++;
    Casebook.event('rebel');

    try { qteShow('挣脱了！', ''); qteBar(1); } catch (e){}
    feedDrop(pile,true);

    const ref = s.ref;
    if(ref && s.by!=='cat' && s.by!=='dog' && !ref.altitude)Antics.humanSlip(ref,pile);
    if (s.by === 'cat' && ref){
      ref.stun = Math.max(num(ref.stun, 0), 2.2);
      ref.state = 'patrol'; ref.path = []; ref.pathT = 0; ref.alert = 0;
    } else if ((s.by === 'owner' || s.by==='airportStaff') && ref){
      ref.state = 'slip'; ref.t = 0;
      ref.slipT = 1.9;
      ref.torch = 0.2;
      ref.path = [];
      if(s.by==='airportStaff')G.npcSlips++;else G.ownerSlips++;
    } else if (ref){
      ref.attack = null;
      ref.state = 'slip';
      ref.slipT = 2; ref.cooldown = 2.6;
    }
    if(ref && ref.state==='slip' && s.by!=='dog' && !ref.altitude){
      const a=Math.atan2(ref.y-rat.y,ref.x-rat.x);
      ref.slipVx=Math.cos(a)*300;
      ref.slipVy=Math.sin(a)*300;
      ref.ratIncidentUntil=G.t+ref.slipT;
      Evidence.attach(ref,pile);
      Mischief.beginSlide(ref,pile);
      Comedy.slip(ref,pile);
    }

    rat.slipT = 0;
    G.pursuit.escapeUntil = G.t + .3;
    rat.inv = Math.max(num(rat.inv, 0), 2.6);
    releaseLift = s.lift;
    endCatch(s);

    try { if (typeof UI3 !== 'undefined' && UI3.pulse) UI3.pulse('good'); } catch (e){}
    return true;
  }

  const patrolHold = new THREE.Vector3();
  function updateCatch(dt){
    const s = catchSeq;
    if (!s) return;
    if (s.ref && (s.ref.dead || s.ref.launched || s.ref.onFire)){
      releaseLift = s.lift;
      endCatch(s);
      return;
    }
    s.t += dt;

    /* 反抗窗口：条子走完就判死 */
    if (!s.failed){
      if (s.t >= s.window){
        s.failed = true;
        try { qteShow('没挣脱…', ''); qteBar(0); } catch (e){}
        G.lives = 0;
        try { hud(); } catch (e){}
        try { if (typeof C3 !== 'undefined' && C3.kick) C3.kick(1.6, 0.4); } catch (e){}
      } else {
        showEscapePrompt(s);
        qteBar(1 - s.t / s.window);
      }
    }

    /* 老鼠被叼进嘴里或被拎在手上，四爪乱蹬。 */
    const g = ratModel && ratModel.group;
    if (g){
      const env = Math.min(1, s.t / 0.22);
      let px = w3x(rat.x), pz = w3z(rat.y);
      let lift = (s.by==='owner' || s.by==='airportStaff' || s.by==='police' ? .60 : s.by==='dog' ? 0 : .10)*env;
      const hm = s.ref && captorModel(s.by,s.ref);
      if(hm?.holdPoint){
        // 主角和追兵共用同一父组，手掌或前爪的局部抓取点只需乘追兵的根变换。
        const root=hm.group;
        const grip=hm.holdPoint(patrolHold,api.hero).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
        px+=(grip.x-px)*env;
        pz+=(grip.z-pz)*env;
        lift=Math.max(0,grip.y-g.position.y)*env;
        g.rotation.y=Math.atan2(root.position.x-grip.x,root.position.z-grip.z);
      } else if (hm && hm.group){
        // 猫和住户沿被捕那一刻的连线抓取，避免镜头推近时主角滑到背后。
        const cx = hm.group.position.x, cz = hm.group.position.z;
        let dx = w3x(s.from.x) - cx, dz = w3z(s.from.y) - cz;
        const dd = Math.hypot(dx, dz);
        if (dd < 0.05){
          const yw = num(hm.group.rotation.y, 0);
          dx = Math.sin(yw); dz = Math.cos(yw);
        } else { dx /= dd; dz /= dd; }
        const large=api.hero==='capybara';
        const reach = large ? (s.by==='cat'?.59:.5) : (s.by==='cat'?.20:.26);
        px = cx + dx * reach;
        pz = cz + dz * reach;
        // 猫按住体型较大的卡皮巴拉，金丝熊和老鼠可以被叼起。
        lift = (s.by==='cat' ? (large?.008:api.hero==='hamster'?.178:.14) : (large?.68:.85))*env;
        /* 头朝捕食者，才是“被叼着”，不是“趴在背上” */
        g.rotation.y = Math.atan2(-dx, -dz);
      }
      s.lift = lift;
      g.position.set(px, g.position.y + lift, pz);
      /* 镜头跟随点也移过去，否则推到 2.35 格时老鼠会偏出画面中心 */
      try {
        if (typeof C3 !== 'undefined' && C3.setTargetOffset){
          C3.setTargetOffset((px - w3x(rat.x)) * env, (pz - w3z(rat.y)) * env);
        }
      } catch (e){}
      g.rotation.z = Math.sin(s.t * 27) * 0.14 * env;
      g.rotation.x = (s.by==='owner' || s.by==='police' ? .18 : s.by==='dog' ? 0 : .10) * env + Math.sin(s.t * 33) * .04 * env;
    }

    /* 镜头：先推近看清是谁，挣脱或判死后退回去 */
    const zoomOut = s.window + 0.25;
    try {
      if (typeof C3 !== 'undefined' && C3.setZoom){
        if (s.t > 0.08 && s.t < zoomOut){
          const k = Math.min(1, (s.t - 0.08) / 0.35);
          const near = Math.min(s.zoom0 * 0.76, 1.75);
          C3.setZoom(s.zoom0 - (s.zoom0 - near) * k);
        } else if (s.t >= zoomOut){
          C3.setZoom(s.zoom0);
        }
      }
    } catch (e){}

    if (s.failed && s.t >= s.window + 0.55){ endCatch(s); return; }
    if (s.t >= 4){ endCatch(s); }        // 兜底，绝不卡死
  }

  function endCatch(s){
    if (catchSeq !== s) return;
    catchSeq = null;
    const g = ratModel && ratModel.group;
    if (g){ g.userData.held=false; g.rotation.x = 0; g.rotation.z = 0; }
    try { if (typeof C3 !== 'undefined' && C3.setTargetOffset) C3.setTargetOffset(0, 0); } catch (e){}
    try { if (typeof C3 !== 'undefined' && C3.setZoom) C3.setZoom(s.zoom0); } catch (e){}
    try { qteHide(600); } catch (e){}
    try { hud(); } catch (e){}
    if (num(G.lives, 0) <= 0 && !G.over && typeof gameOver === 'function'){
      gameOver(false, s.by);
    }
  }

  // 普通房主先通过模拟层的接触判定；新追兵只有在预警范围实际命中时才走这里。
  api.catchCat = c => beginCatch('cat',c);
  api.catAction = (c,action,duration) => tracked.cats.get(c)?.playOnce?.(action,duration);
  api.releaseCaptor = c => {
    if(catchSeq?.ref===c && !catchSeq.failed)endCatch(catchSeq);
  };
  api.catchStaff = n => n.airportStaff && !n.dead && beginCatch('airportStaff',n);
  api.catchOwner = o => peopleCanHunt() && beginCatch('owner',o);
  api.catchPursuer = u => PURSUIT.eligible(u) && G.pursuit.units.includes(u) && beginCatch(u.role,u);
  api.closeClaim = function(){
    lockWanted = false;
    releaseLock();
    clearKeys();
    catchSeq = null; releaseLift = 0;
    qteHide(0);
  };

  api.ratGroup = () => ratModel?.group || null;
  /* 老鼠模型的视觉姿态：被抓演出验收用（不改模拟数据） */
  api.ratPose = function(){
    const g = ratModel && ratModel.group;
    return g ? { y: +g.position.y.toFixed(3), rx: +g.rotation.x.toFixed(3), rz: +g.rotation.z.toFixed(3) } : null;
  };
  /* 反抗入口：键盘 / 鼠标走同一函数，验收也能直接调 */
  api.rebel = function(){ return tryRebel(); };
  api.catchState = function(){
    return catchSeq
      ? { by: catchSeq.by, t: +catchSeq.t.toFixed(3), dur: catchSeq.dur, teleported: !!catchSeq.teleported }
      : null;
  };

  /* 命中帧：位置可能被玩家走动打断，不能再让 withinReach 判一次
     否则交互会“按了没反应”。按玩家最初点的物件直接执行原动作。 */
  function commitInteract(t){
    if (!t || G.over || catchSeq) return;
    /* 建筑入口 / 电梯 / 出口：没有模拟层动作，直接交给 city3d */
    try {
      if (typeof CITYGAME !== 'undefined' && CITYGAME.isVirtualTarget && CITYGAME.isVirtualTarget(t)){
        CITYGAME.useTarget(t);
        return;
      }
    } catch (e){}
    try {
      if (withinReach(t)){ baseUseThing(t); return; }
    } catch (e){}
    const r = t.ref;
    try {
      if (t.kind === 'npc' && typeof npcPounce === 'function') npcPounce(r);
      else if (t.kind === 'item' && typeof useItem === 'function') useItem(r);
      else if (t.kind === 'pipe') usePipe(r);
      else if (t.kind === 'source' && typeof searchSource === 'function') searchSource(r);
    } catch (e){}
  }

  /* 交互动静的冲击强度：翻/叼/扑各自一个档，不再各调用点手写 shake */
  function feedForTarget(t){
    if (!t) return;
    const rx = (t.ref && isFinite(t.ref.x)) ? t.ref.x : t.x;
    const ry = (t.ref && isFinite(t.ref.y)) ? t.ref.y : t.y;
    if (t.kind === 'source') feedEvent('flip', { x: t.x, y: t.y });
    else if (t.kind === 'item') feedEvent('pickup', { x: rx, y: ry });
    else if (t.kind === 'npc') feedEvent('pounce', { x: rx, y: ry });
    else if (t.kind === 'stairs') feedEvent('land', { x: t.x, y: t.y, power: 0.3 });
  }

  // 释放当帧落地，后续动画不再改变落点或占用第二次冷却。
  function feedDrop(p,noStop=false){
    const name=p.runny>=1?'poopFull':p.runny>=.33?'poopMid':'poopLight';
    feedEvent(name,{x:p.x,y:p.y,floor:p.floor,deckY:yOf(p),surface:p.stainSurface,noStop});
  }
  doPoop = function(force){
    if (catchSeq || G.over || api.paused || !api.started || TIDE_RUNAWAY.active()) return false;
    const pile=baseDoPoop(force);
    if (!pile)return false;
    feedDrop(pile);
    if (!i3Busy())i3Play('poop',null,null);
    return true;
  };

  /* 键盘起跑已经有当帧的方向，直接使用它，避免延迟动作在松键后才发动。 */
  tryDash = function(direction){
    if (catchSeq) return;
    if (direction?.run){
      if (baseTryDash(direction)) i3Play('dash', null, null);
      return;
    }
    if (!api.started || api.paused || i3Busy() || !i3Play('dash', null, baseTryDash)){
      baseTryDash();
    }
  };

  /* 吃：数值由原 eat 立刻结算，I3 只叠“三口啃”的表现 */
  eat = function(f, idx, foods){
    baseEat(f, idx, foods);
    if (!i3Busy()) i3Play('eat', null, null);
  };

  /* =========================================================
     兜底模型：worker 模块缺席时也能跑
     ========================================================= */
  const FB = (function(){
    const M = {
      fur:  new THREE.MeshStandardMaterial({ color: 0x4a4340, roughness: .9 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xd9a97e, roughness: .85 }),
      cloth:new THREE.MeshStandardMaterial({ color: 0x6a5a52, roughness: .95 }),
      cat:  new THREE.MeshStandardMaterial({ color: 0xc98a4a, roughness: .9 }),
      paint:new THREE.MeshStandardMaterial({ color: 0x8a3a34, roughness: .55, metalness: .25 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x24242a, roughness: .7 }),
      poop: new THREE.MeshStandardMaterial({ color: 0x6a4a28, roughness: .95 }),
      food: new THREE.MeshStandardMaterial({ color: 0xe8c153, roughness: .7, emissive: 0x3a2a08 })
    };
    function grp(){ return new THREE.Group(); }
    function rat(){
      const g = grp();
      const body = meshBox(0.5, 0.2, 0.3, M.fur, 0, 0.16, 0);
      const head = meshBox(0.2, 0.16, 0.18, M.fur, 0, 0.2, 0.28);
      const tail = meshCyl(0.018, 0.03, 0.5, 6, M.fur, 0, 0.16, -0.36);
      tail.rotation.x = Math.PI / 2;
      g.add(body, head, tail);
      g.add(shadowBlob(0.9));
      return { group: g, update(r, dt){
        const sp = Math.hypot(r.vx || 0, r.vy || 0);
        body.position.y = 0.16 + Math.sin((r.bob || 0)) * 0.012 * Math.min(1, sp / 100);
        g.rotation.y = Math.PI / 2 - (r.ang || 0);
        g.rotation.z = r.charging ? 0.08 : 0;
      } };
    }
    function human(look, opts){
      const g = grp();
      const s = (look && look.scale) || 1;
      const shirt = new THREE.MeshStandardMaterial({ color: (look && look.shirt) || 0x6a5a52, roughness: .95 });
      const pants = new THREE.MeshStandardMaterial({ color: (look && look.pants) || 0x3a3a44, roughness: .95 });
      const skin  = new THREE.MeshStandardMaterial({ color: (look && look.skin) || 0xd9a97e, roughness: .85 });
      const hair  = new THREE.MeshStandardMaterial({ color: (look && look.hair) || 0x2a2018, roughness: .9 });
      const torso = meshBox(0.42 * s, 0.62 * s, 0.24 * s, shirt, 0, 0.98 * s, 0);
      const head  = meshSphere(0.15 * s, skin, 0, 1.46 * s, 0);
      const cap   = meshSphere(0.155 * s, hair, 0, 1.52 * s, 0);
      cap.scale.y = 0.55;
      const legL = meshBox(0.14 * s, 0.62 * s, 0.16 * s, pants, -0.11 * s, 0.31 * s, 0);
      const legR = meshBox(0.14 * s, 0.62 * s, 0.16 * s, pants,  0.11 * s, 0.31 * s, 0);
      g.add(torso, head, cap, legL, legR, shadowBlob(1.0));
      return { group: g, update(a, dt){
        const sp = Math.hypot(a.vx || 0, a.vy || 0);
        const sw = Math.sin((a.bob || 0) * 2) * 0.5 * Math.min(1, sp / 60);
        legL.rotation.x = sw; legR.rotation.x = -sw;
        g.rotation.y = Math.PI / 2 - (a.ang || 0);
        if (a.slipT > 0) g.rotation.z = Math.PI / 2 * 0.85;
        else if (a.dead) g.rotation.z = Math.PI / 2;
        else g.rotation.z = 0;
      } };
    }
    function cat(c){
      const g = grp();
      const m = new THREE.MeshStandardMaterial({ color: (c.def && c.def.body) || 0xc98a4a, roughness: .92 });
      const body = meshBox(0.55, 0.2, 0.22, m, 0, 0.2, 0);
      const head = meshBox(0.2, 0.18, 0.18, m, 0, 0.28, 0.28);
      const tail = meshCyl(0.02, 0.03, 0.42, 6, m, 0, 0.28, -0.34);
      tail.rotation.x = -1.0;
      const eyeM = new THREE.MeshBasicMaterial({ color: (c.def && c.def.eye) || 0xe0c86a });
      const e1 = meshBox(0.03, 0.03, 0.02, eyeM, -0.06, 0.3, 0.375);
      const e2 = meshBox(0.03, 0.03, 0.02, eyeM,  0.06, 0.3, 0.375);
      g.add(body, head, tail, e1, e2, shadowBlob(0.8));
      return { group: g, update(o, dt){
        g.rotation.y = Math.PI / 2 - (o.ang || 0);
        g.position.y += Math.sin((o.bob || 0)) * 0.002;
      } };
    }
    function car(c){
      const g = grp();
      const w = (c.def ? c.def.w : 58) / 40, h = (c.def ? c.def.h : 27) / 40;
      const paint = new THREE.MeshStandardMaterial({ color: c.color || 0x8a3a34, roughness: .5, metalness: .3 });
      const body = meshBox(h, 0.42, w, paint, 0, 0.42, 0);
      const cab = meshBox(h * 0.86, 0.34, w * 0.48, paint, 0, 0.78, -w * 0.05);
      const win = meshBox(h * 0.87, 0.24, w * 0.44, MAT3.basic(0x1a2430), 0, 0.82, -w * 0.05);
      g.add(body, cab, win);
      const wheelM = new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: .9 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]){
        const wl = meshCyl(0.16, 0.16, 0.1, 10, wheelM, sx * h * 0.52, 0.16, sz * w * 0.32);
        wl.rotation.z = Math.PI / 2;
        g.add(wl);
      }
      const head = new THREE.MeshBasicMaterial({ color: 0xffe6b0 });
      g.add(meshBox(0.12, 0.08, 0.02, head, -h * 0.3, 0.45, w * 0.5));
      g.add(meshBox(0.12, 0.08, 0.02, head,  h * 0.3, 0.45, w * 0.5));
      return { group: g, update(o, dt){
        const v = (typeof DIRV !== 'undefined' && DIRV[o.dir]) || [0, 1];
        g.rotation.y = Math.atan2(v[0], v[1]);
        if (o.slipT > 0) g.rotation.y += Math.sin(o.slipT * 8) * 0.5;
      } };
    }
    function poop(p){
      const g = grp();
      const col = (typeof POO !== 'undefined' && POO[p.type || p.kind]) || { dark: 0x3d2a16 };
      const m = new THREE.MeshStandardMaterial({ color: col.dark || 0x3d2a16, roughness: .95 });
      const s = Math.max(0.14, Math.min(0.5, (p.r || 20) / 90));
      for (let i = 0; i < 3; i++){
        const b = meshSphere(s * (0.55 - i * 0.12), m, (i - 1) * s * 0.35, s * 0.25 + i * s * 0.16, (i % 2) * s * 0.1);
        b.scale.y = 0.7;
        g.add(b);
      }
      return { group: g, update(){} };
    }
    function blob(color, size){
      const g = grp();
      g.add(meshBox(size, size, size, new THREE.MeshStandardMaterial({ color, roughness: .75, emissive: color, emissiveIntensity: .35 }), 0, size / 2, 0));
      g.add(glowSprite(color, size * 2.6, .35));
      return g;
    }
    return { rat, human, cat, car, poop, blob, grp };
  })();

  /* =========================================================
     模块访问（worker 输出缺失时退回兜底）
     ========================================================= */
  function A(){
    return (typeof A3 !== 'undefined') ? A3 : null;
  }
  // 保留模拟对象，镜头、任务和正在追击的角色都继续引用它。只替换场景中的骨架。
  function replacePlayer(hero){
    const next=A3.createPlayer(hero.id);
    const previous=ratModel;
    next.group.position.set(w3x(rat.x),api.paused&&previous?previous.group.position.y:0,w3z(rat.y));
    next.group.rotation.y=ratVisYaw;
    next.update(rat,0);
    R3.add(next.group);
    ratModel=next;
    rat.hero=hero.id;
    previous?.dispose();
  }
  api.selectHero=function(id){
    const hero=HERO3.get(id);
    if(!hero || G.over || api.started)return '只能在开局前选择主角';
    if(hero===HERO3.active)return '';
    replacePlayer(hero);
    HERO3.save(hero.id);
    C3.snap();
    return '';
  };
  function newHuman(look, opts, actor){
    const a = A();
    if (a && a.createHuman) { try { return a.createHuman(look, opts); } catch (e) { console.warn('A3.createHuman 失败', e); } }
    return FB.human(look, opts, actor);
  }
  function newOwner(o){
    const a = A();
    if (a && a.createOwner) { try { return a.createOwner(o); } catch (e) { console.warn('A3.createOwner 失败', e); } }
    return FB.human(o.look || { shirt: 0x6a4a3a, skin: 0xd9a97e, hair: 0x2a2018, scale: 1.02 }, null);
  }
  function newCat(c){
    const a = A();
    if (a && a.createCat) { try { return a.createCat(c); } catch (e) { console.warn('A3.createCat 失败', e); } }
    return FB.cat(c);
  }
  function newCar(c){
    const a = A();
    if (a && a.createCar) { try { return a.createCar(c); } catch (e) { console.warn('A3.createCar 失败', e); } }
    return FB.car(c);
  }
  function newPoop(p){
    const a = A();
    if (a && a.createPoop) { try { return a.createPoop(p); } catch (e) { console.warn('A3.createPoop 失败', e); } }
    return FB.poop(p);
  }
  function newFood(f){
    if(f.sandwich)return Antics.sandwich(f);
    const a = A();
    if (a && a.createFood) { try {
      const obj = a.createFood(f.type || f.kind);
      return RIG.makeModel(obj);
    } catch (e) { console.warn('A3.createFood 失败', e); } }
    const col = (typeof FOOD !== 'undefined' && FOOD[f.type]) ? FOOD[f.type].hex : 0xe8c153;
    return { group: FB.blob(new THREE.Color(col).getHex(), 0.2), update(){} };
  }
  function newItem(it){
    const a = A();
    if (a && a.createItem) { try { return a.createItem(it); } catch (e) { console.warn('A3.createItem 失败', e); } }
    return { group: FB.blob(0xd8b060, 0.26), update(){} };
  }

  /* =========================================================
     启动
     ========================================================= */
  function preBoot(){
    R3.init();
    C3.init(R3.camera, R3.renderer.domElement);

    /* 方向只从镜头拿：约定 C3.forward()/C3.right() 返回水平单位向量。
       camera3d 重写期间如果这个版本还没有这两个入口，就地补上同样的定义
       （定义与契约一致），保证移动逻辑本身不出现第二套 yaw 推导。 */
    try {
      if (typeof C3.forward !== 'function'){
        C3.forward = function(){
          const y = C3.yaw || 0;
          return { x: -Math.sin(y), z: -Math.cos(y) };
        };
      }
      if (typeof C3.right !== 'function'){
        C3.right = function(){
          const f = C3.forward();
          return { x: -f.z, z: f.x };
        };
      }
    } catch (e){}
    if (typeof FX3 !== 'undefined' && FX3.init) FX3.init(R3.scene, R3.camera);
    if (typeof WX3 !== 'undefined' && WX3.init){
      try { WX3.init(R3.scene, R3.camera); } catch (e){ console.warn('WX3 初始化失败', e); }
    }

    if (typeof UI3 !== 'undefined' && UI3.mount){
      try {
        UI3.mount();
        UI3.showStart();
        UI3.onStart(api.start);
      } catch (e){ console.warn('UI3 初始化失败，使用兜底开始页', e); makeFallbackUI(); }
    } else {
      makeFallbackUI();
    }

    /* 「继续」按钮：优先把恢复交给游戏自己（申请锁定 / 失败就右键拖拽）。
       ui3d 默认会用合成 Esc 把控制权交回，这里再接一层点击兜底，
       无论暂停页是谁实现的都能恢复。 */
    try {
      if (typeof UI3 !== 'undefined' && UI3.onResume){
        UI3.onResume(function(){ if (api.paused) setPaused(false); });
      }
    } catch (e){}
    document.addEventListener('click', e => {
      if (!api.paused || !api.started) return;
      const t = e.target;
      if (t && t.closest && t.closest('#u3Resume')) setPaused(false);
    }, true);

    try {
      const bg = new THREE.CylinderGeometry(0.045, 0.075, 2.4, 10, 1, true);
      const bm = new THREE.MeshBasicMaterial({
        color: 0xffd08a, transparent: true, opacity: 0.32,
        side: THREE.DoubleSide, depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      // 顶部逐渐消散，保留指示物体的亮色根部，避免日间出现贯穿房间的白柱。
      const strip=document.createElement('canvas');
      strip.width=4;strip.height=64;
      const ctx=strip.getContext('2d'),fade=ctx.createLinearGradient(0,0,0,64);
      fade.addColorStop(0,'rgba(255,255,255,0)');
      fade.addColorStop(.54,'rgba(255,255,255,.11)');
      fade.addColorStop(.88,'rgba(255,255,255,.58)');
      fade.addColorStop(1,'rgba(255,255,255,.04)');
      ctx.fillStyle=fade;ctx.fillRect(0,0,4,64);
      bm.map=new THREE.CanvasTexture(strip);
      highlightBeam = new THREE.Mesh(bg, bm);
      highlightBeam.visible = false;
      highlightBeam.renderOrder = 4;
      R3.add(highlightBeam);
    } catch (e) { highlightRing = null; highlightBeam = null; }

    document.getElementById('heroPause').addEventListener('click',e=>{
      if(!api.started || G.over || api.paused)return;
      e.currentTarget.blur();
      setPaused(true);
    });
    document.getElementById('chooseHeroAgain').addEventListener('click',e=>{
      if(!G.over)return;
      e.stopPropagation();
      e.currentTarget.blur();
      api.started=false;api.paused=false;
      reset();
      UI3.showStart();
    });

    api.returnToTitle = function(){
      if (!api.started && !G.over) return;
      clearKeys();
      i3Cancel();
      if (highlightRing) highlightRing.visible = false;
      if (highlightBeam) highlightBeam.visible = false;
      lockWanted = false;
      releaseLock();
      api.started = false;
      api.paused = false;
      reset();
      UI3.showStart();
    };

    /* 交互演出层：只给它“怎么碰模型/门/特效”，不改玩法 */
    if (typeof I3 !== 'undefined' && I3.init){
      I3.init({
        rat: function(){ return ratModel; },
        sfx: i3Sfx,
        door: doorFor,
        itemFx: itemFx,
        shake: function(v){
          if (typeof G === 'undefined') return;
          G.shake = Math.max(num(G.shake, 0), v);
          G.shakeT = 0.1;
        },
        burst: function(px, py, color, count, power){
          if (typeof FX3 !== 'undefined' && FX3.burst) FX3.burst(w3x(px), w3z(py), color, count, power);
        },
        ring: function(px, py, color, r0, r1, dur){
          if (typeof FX3 !== 'undefined' && FX3.ring) FX3.ring(w3x(px), w3z(py), color, r0, r1, dur);
        }
      });
    }

    /* 接管模拟层的移动与交互：只替换这几个入口，其余玩法不动 */
    moveInput = api.moveInput;
    updatePointer = api.updatePointer;
    /* 3D 里从最近的一侧用物件，而不是永远绕到「离容器中心最近」的那一侧 */
    withinReach = function(t){
      if (!t) return false;
      if(t.kind==='hole')return Burrow.atDoor(t);
      if(t.kind==='loose'||t.kind==='marinaService'||t.kind==='district'||t.ref?.airport||t.ref?.machine||t.ref?.column||t.ref?.isle)return dist(rat.x,rat.y,t.x,t.y)<=t.r;
      /* 与高亮环同源：环画在哪，就量到哪 */
      const sp = focusSpotFor(t);
      if (dist(rat.x, rat.y, sp.x, sp.y) < REACH_SPOT) return true;
      if (dist(rat.x, rat.y, t.x, t.y) < REACH_CENTER) return true;
      return false;
    };

    api.pauseGame=setPaused;
    bindInput();

    api.booted = true;
  }

  function makeFallbackUI(){
    if (fallbackUI) return;
    const d = document.createElement('div');
    d.id = 'start3d';
    d.innerHTML = `
      <div class="s3card">
        <div class="s3eyebrow">潮湾保险 · 3D</div>
        <h1>鼠害理赔案 <small lang="en">Shitty Mouse</small></h1>
        <div class="s3keys">
          <span><b>WASD</b> 移动</span><span><b>空格</b> 拉屎</span>
          <span><b>E</b> 交互</span><span><b>Shift</b> 奔跑</span>
          <span><b>M</b> 地图</span>
        </div>
        <button id="start3dBtn">进入潮湾</button>
        <div class="s3foot">左键点画面锁定鼠标 · Esc 暂停</div>
      </div>`;
    document.body.appendChild(d);
    const st = document.createElement('style');
    st.textContent = `
      #start3d{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;
        background:radial-gradient(900px 520px at 50% 18%,rgba(255,170,90,.12),transparent 62%),rgba(6,7,11,.86);
        backdrop-filter:blur(8px);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color:#f3e9d7;}
      #start3d .s3card{width:min(520px,92vw);padding:34px 34px 28px;border-radius:22px;
        border:1px solid rgba(255,238,210,.14);background:linear-gradient(180deg,rgba(24,21,28,.96),rgba(12,11,16,.97));
        box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,247,232,.08);text-align:center;}
      #start3d .s3eyebrow{font-size:10px;letter-spacing:4px;color:#ffc978;opacity:.8}
      #start3d h1 small{font-size:.58em;letter-spacing:0}
      #start3d h1{font-size:min(7vw,40px);letter-spacing:1px;margin:10px 0 2px;font-weight:800;
        background:linear-gradient(180deg,#fff1cf,#ffcf7d 60%,#e89b45);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
      #start3d p{font-size:12px;color:#a99c88;letter-spacing:2px;margin-bottom:22px}
      #start3d .s3keys{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px;text-align:left;font-size:11.5px;color:#cbbfa8;margin:0 auto 22px;max-width:380px}
      #start3d .s3keys b{color:#ffe0a4;font-weight:700}
      #start3d button{font:inherit;cursor:pointer;border:1px solid rgba(255,215,150,.42);
        background:linear-gradient(180deg,#ffd995,#e9b15e);color:#2a1a08;font-size:14px;font-weight:800;letter-spacing:2px;
        padding:13px 44px;border-radius:11px;box-shadow:0 10px 26px rgba(220,150,60,.26),inset 0 1px 0 rgba(255,255,255,.5)}
      #start3d button:hover{filter:brightness(1.06)}
      #start3d .s3foot{margin-top:16px;font-size:10px;color:#7d7263;letter-spacing:.6px}
    `;
    document.head.appendChild(st);
    d.querySelector('#start3dBtn').addEventListener('click', () => api.start());
    fallbackUI = d;
  }

  /* ---------- 指针锁定 ----------
     只有两处会请求：“左键点画面”与“暂停后恢复”；Esc 只负责暂停 + 释放。
     锁定失败（无手势 / 权限 / 浏览器不支持）静默降级：右键拖拽仍可转视角。 */
  function lockCanvas(){
    try { return (R3 && R3.renderer) ? R3.renderer.domElement : null; }
    catch (e){ return null; }
  }

  function isLocked(){
    const c = lockCanvas();
    return !!(c && document.pointerLockElement === c);
  }

  function onLockFail(){
    lockWanted = false;
    if (lockDenied) return;
    lockDenied = true;
    if (typeof UI3 !== 'undefined' && UI3.toast) UI3.toast('鼠标锁定不可用 · 按住右键拖动转视角');
  }

  function requestLock(){
    const c = lockCanvas();
    if (!c || !c.requestPointerLock || isLocked()) return;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (now - lockAskAt < 250) return;      // 恢复时可能被多处同时调用，节流一下
    lockAskAt = now;
    lockWanted = true;
    try {
      const pr = c.requestPointerLock();
      if (pr && pr.catch) pr.catch(onLockFail);
    } catch (e){ onLockFail(); }
  }

  function releaseLock(){
    lockAskAt = -9999;
    if (!isLocked()) return;
    try { document.exitPointerLock(); } catch (e){}
  }
  api.ensureLock = function(){
    if (!api.started || api.paused || G.over || lockDenied || isCoarsePointer()) return;
    if (typeof CITYUI !== 'undefined' && CITYUI.isOpen && CITYUI.isOpen()) return;
    requestLock();
  };

  // 每次按键只排一发。一直按住可以跨过冷却，已松开的轻点仅在冷却末尾保留。
  const TAP_BUFFER=.24;
  let queuedCharge=null;
  function cancelChargeInput(){
    queuedCharge=null;
    ptr.down=ptr.charging=false;
    rat.charging=false;rat.charge=0;rat.chargeSrc=null;
  }
  function pressCharge(src){
    if(rat.charging||queuedCharge||G.over||!api.started||api.paused||catchSeq||
        TIDE_RUNAWAY.active()||TIDE_ISLES.locked()||CITYUI.isOpen())return;
    if(rat.cd>0 || rat.spray){
      queuedCharge={src,held:true};
    }else if(startCharge(src)){
      ptr.down=ptr.charging=true;
    }
  }
  function liftCharge(src){
    if(queuedCharge?.src===src){
      if(Math.max(rat.cd/(G.evt?.cooldown||1),rat.spray?.time||0)<=TAP_BUFFER)queuedCharge.held=false;
      else queuedCharge=null;
    }else if(rat.chargeSrc===src)endCharge();
  }
  api.updateChargeInput=function(dt){
    if(!api.started||api.paused||G.over||catchSeq||TIDE_RUNAWAY.active()||TIDE_ISLES.locked()){
      if(queuedCharge||ptr.charging||rat.charging)cancelChargeInput();
      return;
    }
    // 静止长按左半屏才蓄力，让最初的拖动仍然只控制摇杆。
    if(touchMove&&!touchMove.escaping&&!touchMove.held&&touchMoved<14){
      touchMove.still+=dt;
      if(touchMove.still>=.23){
        touchMove.held=true;
        pressCharge('touch');
      }
    }
    if(queuedCharge&&rat.cd<=0&&!rat.spray){
      const {src,held}=queuedCharge;
      queuedCharge=null;
      pressCharge(src);
      if(!held)liftCharge(src);
    }
    if(rat.charging&&rat.charge>=CFG.chargeFull){
      const info=poopChargeInfo();
      if(info.force>=1&&info.over>=1){
        if(ptr.charging)endCharge();
        else releaseCharge();
      }
    }
  };

  /* 暂停 / 失焦 / 换层：按键、蓄力、摇杆一次性清干净，不留“粘键” */
  function clearKeys(keepCharge=false){
    if(typeof CITYIMPACT!=='undefined')CITYIMPACT.follow(false);
    joy.x=joy.y=0;joy.run=false;
    for(const code of movementKeys)keys[code]=false;
    if(rat.sprinting)rat.dashT=0;
    rat.sprinting=false;
    queuedCharge=null;
    if (keepCharge!==true || rat.chargeSrc==='touch')cancelChargeInput();
    touchMove = null; touchLook = null;
  }
  api.clearInput=clearKeys;
  api.controllerInput = function(x,y,rx,ry,dt,run){
    if(!api.started||api.paused||G.over||CITYUI.isOpen()||Tide.railState()?.mode==='choose')return;
    joy.x=x;joy.y=y;joy.run=!!run;
    if(rx||ry)C3.controllerLook(rx,ry,dt);
  };
  api.padPoop = function(down){
    if (!down){
      liftCharge('pad');
      return;
    }
    if (!api.started || api.paused || G.over || CITYUI.isOpen()) return;
    if (catchSeq){
      tryRebel();
      return;
    }
    pressCharge('pad');
  };
  api.releaseController = function(){
    // A disconnected controller must not fire a charged action, nor release
    // a simultaneous keyboard charge or the player's physical Shift key.
    joy.x=joy.y=0;joy.run=false;
    if(rat.chargeSrc==='pad'||queuedCharge?.src==='pad')cancelChargeInput();
  };

  api.start = function(){
    if (api.started) return;
    api.started = true;
    api.paused = false;
    if (typeof UI3 !== 'undefined'){
      if (UI3.hideStart) UI3.hideStart();
      if (UI3.setPaused) UI3.setPaused(false);
    }
    try { if (typeof CITYGAME !== 'undefined' && CITYGAME.onStart) CITYGAME.onStart(); } catch (e){}
    if (fallbackUI) fallbackUI.style.display = 'none';
    try { if (typeof audio === 'function') audio(); } catch (e) {}
    try { if (typeof bgmStart === 'function') bgmStart(); } catch (e) {}
    if (!isCoarsePointer() && !lockDenied) requestLock();
    showStartHint();
  };

  /* 首次进入的提示按设备分开：触屏设备说“左键/Esc”纯属误导 */
  function isCoarsePointer(){
    try { return !!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches); }
    catch (e){ return false; }
  }

  function showStartHint(){
    if (typeof UI3 === 'undefined') return;
    const touch=isCoarsePointer();
    UI3.teach(touch?'touch':'mouse',touch?'左半屏移动，长按蓄力 · 右半屏转视角 · 满蓄松手喷射':'空格跳跃 · 左键拉屎/空中推进缓降 · M 地图 · Esc 暂停');
  }

  /* =========================================================
     世界重建
     ========================================================= */
  function clearModels(){
    for (const k in tracked){
      const m = tracked[k];
      for (const [o, mdl] of m){
        if (mdl && mdl.group) R3.remove(mdl.group);
        if (mdl && mdl.dispose) { try { mdl.dispose(); } catch (e) {} }
      }
      m.clear();
    }
    clearActorCache();
  }

  function buildStatic(){
    for (const group of [streetGroup, furn0, furn1]){
      if (!group) continue;
      R3.remove(group);
      disposeObject(group);
    }
    streetGroup = furn0 = furn1 = null;

    if (typeof P3 !== 'undefined' && P3.buildStreet){
      try { streetGroup = P3.buildStreet(R3.scene); if (streetGroup) R3.add(streetGroup); }
      catch (e){ console.warn('P3.buildStreet 失败', e); }
    }
    if (typeof F3 !== 'undefined' && F3.buildInterior){
      try {
        furn0 = F3.buildInterior(R3.scene, 0);
        if (furn0) R3.add(furn0);
        furn1 = F3.buildInterior(R3.scene, 1);
        if (furn1){
          /* 约定：F3 的家具脚底在 y=0；二层由这里整体抬高。
             如果 F3 已经自己抬过，就不要叠一次。 */
          if (Math.abs(furn1.position.y) < 0.01) furn1.position.y = FLOOR1_Y;
          R3.add(furn1);
        }
      } catch (e){ console.warn('F3.buildInterior 失败', e); }
    }

    api._occFloor = G.floor;
    /* 第二个列表是镜头自己的视线遮挡组：镜头会抬到斜上方，
       站在门口时已经在二楼楼板底下，所以要把另一层的家具组也给它，
       交互高亮（occluders / api.occluded）仍只看当前层。 */
      C3.setOccluders(G.floor === 1 ? [furn1] : [streetGroup, furn0],
                      [streetGroup, furn0, furn1]);
  }

  function seedLocalLife(){
    // 只在人行道上补行人，避免新开局就站在来车前方。
    try {
      const grid = MAP[0].grid;
      const chAt = (x, y) => (grid[y] || [])[x] || '#';
      const freeAt = (x, y) => !isBlockedTileStatic(x, y);
      const carNear = (wx, wy, r) =>
        typeof CL3 !== 'undefined' && CL3.anyCarNear && CL3.anyCarNear(wx / 40, wy / 40, (r || 90) / 40);

      /* 近处人行道上的行人：优先 5–9.5 格，避开车辆 */
      const roadTiles = [];
      for (const f of MAP[0].free){
        const ch = chAt(f.x, f.y);
        if (ch !== 'y' || isRoadCell(f.x,f.y)) continue;
        const wx = f.x * TILE + TILE / 2, wy = f.y * TILE + TILE / 2;
        const d = Math.hypot(wx - rat.x, wy - rat.y) / TILE;
        if (d < 5 || d > 9.5) continue;
        if (!freeAt(f.x, f.y)) continue;
        if (carNear(wx, wy, 80)) continue;
        roadTiles.push({ x: f.x, y: f.y, d });
      }
      roadTiles.sort((a, b) => a.d - b.d);

      if (typeof spawnNPC === 'function'){
        let added = 0;
        for (const t of roadTiles){
          if (added >= 2 || G.npcs.length >= 46) break;
          /* 同一格不要重复放 */
          if (G.npcs.some(n => Math.hypot(n.x - (t.x * TILE + 20), n.y - (t.y * TILE + 20)) < TILE * 1.2)) continue;
          const n = spawnNPC(added % 2 ? 'shopper' : 'walker', t.x, t.y);
          if (n){ n.home = { x: t.x, y: t.y }; G.npcs.push(n); added++; }
        }
      }

    } catch (e) {}
  }

  function syncIndoorView(){
    // 房屋始终封顶。仅当切到独立的城市室内场景时才隐藏旧城。
    const legacy=!G.inBuilding;
    C3.setIndoor(!legacy || (!rat.deck && !BAYRAIL.active() &&
      Number.isFinite(W3.ceilingAt(rat.x/TILE,rat.y/TILE,G.floor))));
    const eye=R3.camera?.position;
    const ex=eye?eye.x:rat.x/TILE, ez=eye?eye.z:rat.y/TILE;
    const oldDist=Math.hypot(ex-55,ez-50);
    // camera.far=340m 且老城半径 ~70m，超过 420m 时整片老城必在远裁面之外
    if(streetGroup)streetGroup.visible=legacy && oldDist<420;
    // 老城家具在远离老城(49,47) 110 格外保持隐藏，不要每帧被重新打开。
    // 二楼露台栏杆与阁楼外墙在一楼/街面可见并参与投射阴影，furn1 与 furn0 同步显隐。
    const showOldFurn=legacy && Math.hypot(rat.x/TILE-49,rat.y/TILE-47)<110;
    if(furn0)furn0.visible=showOldFurn;
    if(furn1)furn1.visible=showOldFurn;
  }

  api.afterReset = function(){
    clearKeys();
    i3Cancel();
    /* 如果上一局在楼里/电梯里，先把城市状态复位到室外。 */
    try { if (typeof CITYGAME !== 'undefined' && CITYGAME.afterReset) CITYGAME.afterReset(); }
    catch (e){ console.warn('CITYGAME.afterReset 失败', e); }
    if (typeof FX3 !== 'undefined' && FX3.reset) FX3.reset();
    if (typeof Comedy !== 'undefined' && Comedy.emit) Comedy.emit('reset');
    if (typeof TideSpeech !== 'undefined') TideSpeech.reset();
    /* 重开时把被抓演出与镜头偏移一起清掉，避免停在半路 */
    catchSeq = null; releaseLift = 0;
    try { if (typeof C3 !== 'undefined' && C3.setTargetOffset) C3.setTargetOffset(0, 0); } catch (e){}
    clearModels();

    /* 3D 出生点固定在客厅正对电视的位置：一进局视线正对《七年零鼠患》客厅电视与茶几果盘 */
    try {
      let sx = (typeof HX === 'function' ? HX(20.0) : 24.0) * TILE;
      let sy = (typeof HY === 'function' ? HY(12.2) : 16.2) * TILE;
      if (typeof isBlockedAt === 'function' && isBlockedAt(sx, sy, 11)){
        const sp = nearestFreeSpot(sx, sy, 0);
        if (sp){ sx = sp.x; sy = sp.y; }
      }
      rat.x = sx; rat.y = sy; rat.vx = 0; rat.vy = 0;
      rat.ang = -Math.PI / 2;

      rat.inv = Math.max(rat.inv || 0, 2.2);
    } catch (e) {}

    W3.build(R3.scene);
    W3.setFloor(G.floor);
    /* 新城只建一次；重置时保留静态城市，不重复吃构建时间。 */
    try { if (typeof CITYGAME !== 'undefined' && CITYGAME.build) CITYGAME.build(R3.scene); } catch (e){}
    syncIndoorView();
    if(Tide.loading)__bridge(8,88);
    buildStatic();
    if(Tide.loading)__bridge(8,96);
    window.CONTACT3?.bindLegacy();
    if (typeof TideDynamics !== 'undefined' && TideDynamics.reset) TideDynamics.reset();
    OLDSTAIRS3.bind();
    seedLocalLife();
    CITYCATS.update();
    hud();

    itemLift = new Map();
    furn0?.updateMatrixWorld(true);
    furn1?.updateMatrixWorld(true);
    streetGroup?.updateMatrixWorld(true);
    for(const it of G.items||[]){
      if(it.city)continue;
      // 粗格记录的是家具所在区域。把物件摆在可用台面内，避开电视、砧板和水果。
      if(it.id==='remote'){it.x-=.224*TILE;it.y+=.096*TILE;}
      if(it.id==='pot'){it.x-=.467*TILE;it.y-=.30*TILE;}
      const hanging=it.id==='fan2'||it.id==='bell';
      itemLift.set(it,hanging?FLOOR1_Y:surfaceYAt(it.x,it.y,it.floor));
    }

    ratVisYaw=modelYawOf(rat);
    CONTACT3.facing(ratVisYaw);
    replacePlayer(HERO3.active);
    C3.reset();
    // 在实际的主场景渲染目标上预编译，重开沿用已有缓存。
    if (!api.ready) FINISH3.compile(R3.scene, R3.camera);
    api.ready = true;
    promptText = '';

    hud();
  };

  /* =========================================================
     输入
     ========================================================= */
  function useSpotNear(t){
    if (!t) return null;
    if (t.handle && (t.kind==='building'||t.kind==='exit')) return t.handle;
    if (t.kind==='street') return {x:t.x,y:t.y};
    if (t.kind === 'hole') return { x: t.x, y: t.y };
    let box = null;
    if (t.kind === 'stairs' || t.kind === 'pipe'){
      box=window.CONTACT3?.sourceBox(t.ref);
      if(!box)return {x:t.x,y:t.y};
    }
    if (t.kind === 'source' && typeof sourceBox === 'function') box = sourceBox(t.ref);
    else if (t.kind === 'item') box = { x0: t.ref.x - TILE/2, y0: t.ref.y - TILE/2, x1: t.ref.x + TILE/2, y1: t.ref.y + TILE/2 };
    else if (t.kind === 'npc') box = { x0: t.ref.x - 20, y0: t.ref.y - 20, x1: t.ref.x + 20, y1: t.ref.y + 20 };
    if (!box) box = { x0: t.x - TILE/2, y0: t.y - TILE/2, x1: t.x + TILE/2, y1: t.y + TILE/2 };

    const pad = 17, steps = 6;
    let best = null, bd = 1e9;
    for (let i = 0; i <= steps; i++){
      const k = i / steps;
      const xs = box.x0 + (box.x1 - box.x0) * k;
      const ys = box.y0 + (box.y1 - box.y0) * k;
      const cands = [
        { x: xs, y: box.y0 - pad }, { x: xs, y: box.y1 + pad },
        { x: box.x0 - pad, y: ys }, { x: box.x1 + pad, y: ys }
      ];
      for (const c of cands){
        if (!canStand(c.x, c.y, 11)) continue;
        if (typeof lineOfSight === 'function' && !lineOfSight(rat.x, rat.y, c.x, c.y)) continue;
        const d = dist(rat.x, rat.y, c.x, c.y);
        if (d < bd){ bd = d; best = c; }
      }
    }
    return best || useSpotFor(t, 11);
  }
  function targetSpot(t){ return focusSpotFor(t); }

  /* 交互位缓存
     ---------------------------------------------------------
     useSpotNear 每次要做 24 次站立/视线检查，而 nearestTarget 对每个
     候选都要问一次「看不看得见」，直接每帧全算会白烧 CPU。
     按 ref + 楼层 + 玩家所在的 8px 格子缓存：玩家不动就不重算。 */
  const spotCache = new WeakMap();
  function focusSpotFor(t){
    if(t?.kind==='loose' || t?.kind==='prank' || t?.kind==='district' || t?.kind==='marinaService' || t?.ref?.machine || t?.ref?.column || t?.ref?.isle)return {x:t.x,y:t.y};
    if(t?.ref?.airport){
      const d=dist(rat.x,rat.y,t.x,t.y);
      const k=Math.max(0,1-(t.ref.owner?26:4)/Math.max(d,.01));
      return {x:rat.x+(t.x-rat.x)*k,y:rat.y+(t.y-rat.y)*k};
    }
    if (!t) return null;
    const rx = Math.round(num(rat.x, 0) / 8) * 8;
    const ry = Math.round(num(rat.y, 0) / 8) * 8;
    let rec = null;
    try { rec = t.ref ? spotCache.get(t.ref) : null; } catch (e){ rec = null; }
    if (rec && rec.fl === G.floor && rec.rx === rx && rec.ry === ry) return rec.sp;
    let sp = null;
    try { sp = useSpotNear(t); } catch (e){ sp = null; }
    if (!sp) sp = { x: t.x, y: t.y };
    const out = { x: num(sp.x, t.x), y: num(sp.y, t.y) };
    try { if (t.ref) spotCache.set(t.ref, { fl: G.floor, rx: rx, ry: ry, sp: out }); } catch (e){}
    return out;
  }
  function visibleTarget(t){
    if(t.kind==='district')return true;
    if(t.kind==='marinaService')return CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.owner);
    if(t.ref?.machine)return typeof CONTACT3==='undefined'||!CONTACT3.ready||CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.machine);
    if(t.ref?.column)return typeof CONTACT3==='undefined'||!CONTACT3.ready||CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.column);
    if(t.ref?.service==='seat'&&TIDE_AIRPORT.seated()?.self===t.ref.owner)return true;
    if(t.talk)return lineOfSight(rat.x,rat.y,t.x,t.y);
    if (typeof lineOfSight !== 'function') return true;
    const sp = targetSpot(t);
    return lineOfSight(rat.x, rat.y, sp.x, sp.y);
  }

  // 投影包围盒的八个角，取画面内的可见部分。俯视时物体高度不会直接变成屏幕高度。
  const viewPoint = new THREE.Vector3();
  function projectAnchor(a){
    const camera=C3.camera;
    if (!camera) return null;
    let left=innerWidth, right=0, top=innerHeight, bottom=0;
    for (let i=0;i<8;i++){
      viewPoint.set(a.x+(i&1?1:-1)*(a.hx??a.r),a.base+(i&2?(a.height??a.h):0),
        a.z+(i&4?1:-1)*(a.hz??a.r)).applyMatrix4(camera.matrixWorldInverse);
      if (-viewPoint.z<camera.near || -viewPoint.z>camera.far) continue;
      viewPoint.applyMatrix4(camera.projectionMatrix);
      const x=(1+viewPoint.x)*innerWidth*.5, y=(1-viewPoint.y)*innerHeight*.5;
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    left=Math.max(0,left); right=Math.min(innerWidth,right);
    top=Math.max(0,top); bottom=Math.min(innerHeight,bottom);
    if (!(right>left && bottom>top)) return null;
    return {x:(left+right)/2,y:(top+bottom)/2,rx:(right-left)/2,ry:(bottom-top)/2};
  }

  const _aimBox = new THREE.Box3(), _aimInv = new THREE.Matrix4();
  function modelAnchor(t, map){
    const mdl = map ? map.get(t.ref) : t.ref;
    if (!mdl || !mdl.group) return null;
    if (map === tracked.npcs){
      const pos = mdl.group.position, sc = t.ref?.look?.scale || 1;
      const lying = !!(t.ref?.dead || t.ref?.state === 'downed' || t.ref?.state === 'slip');
      const height = (lying ? .42 : 1.72) * sc;
      return { x: pos.x, z: pos.z, base: pos.y, height, hx: .28 * sc, hz: .28 * sc, h: Math.max(1.2, height + .9) };
    }
    mdl.group.updateMatrixWorld(true);
    const dynamic = !!(mdl.anim || t.ref?.anim);
    if (!mdl._localAimBox || dynamic){
      _aimBox.setFromObject(mdl.group);
      if (!isFinite(_aimBox.min.x) || !isFinite(_aimBox.max.x)) return null;
      if (!dynamic){
        _aimInv.copy(mdl.group.matrixWorld).invert();
        mdl._localAimBox = _aimBox.clone().applyMatrix4(_aimInv);
      }
    } else {
      _aimBox.copy(mdl._localAimBox).applyMatrix4(mdl.group.matrixWorld);
    }
    const base = _aimBox.min.y;
    const top = _aimBox.max.y;
    return {
      x: (_aimBox.min.x + _aimBox.max.x) / 2,
      z: (_aimBox.min.z + _aimBox.max.z) / 2,
      base, height:top-base,
      hx:(_aimBox.max.x-_aimBox.min.x)/2, hz:(_aimBox.max.z-_aimBox.min.z)/2,
      h: Math.max(1.2, top - base + 0.9)
    };
  }

  function anchorOf(t){
    if(t.anchor)return t.anchor;
    const baseFloor = G.inBuilding ? cityBaseY() : G.floor===1 ? FLOOR1_Y :
      (CITYGAME.groundYAt(t.x,t.y) || 0);
    if (t.kind==='cityact' && t.ref.group) return modelAnchor(t) ||
      {x:w3x(t.x),z:w3z(t.y),base:baseFloor,r:.45,h:1.6};
    if (t.kind==='elevator'){
      const obj=t.ref.plan.elevator;
      return {x:w3x(obj.wx),z:w3z(obj.wz),base:baseFloor,r:.7,h:2.2};
    }

    if (t.kind === 'item'){
      const a = modelAnchor(t, tracked.items);
      if (a) return a;
      return { x: w3x(t.x), z: w3z(t.y), base: baseFloor, r: 0.36, h: 1.35 };
    }
    if (t.kind==='street'){
      const a=t.ref;
      if(a.isle)return {x:a.x,z:a.z,base:.16,r:.42,h:.49};
      return {x:w3x(a.cx*TILE),z:w3z(a.cz*TILE),base:baseFloor,
        r:Math.max(a.width||1,a.depth||1)*.52,h:1.55};
    }
    if (t.kind === 'npc'){
      if(t.ref.rail){
        const n=t.ref;
        return {x:w3x(n.x),z:w3z(n.y),base:n.deckY,r:.44,h:1.92*n.look.scale-.34*n.seatMix};
      }
      const a = modelAnchor(t, tracked.npcs);
      if (a) return a;
      return { x: w3x(t.x), z: w3z(t.y), base: baseFloor, r: 0.46, h: 2.0 };
    }
    if (t.kind === 'source' && typeof sourceBox === 'function'){
      const b = sourceBox(t.ref);
      if (b){
        return {
          x: (b.x0 + b.x1) / 2 / TILE,
          z: (b.y0 + b.y1) / 2 / TILE,
          base: baseFloor,
          height: CONTACT3.bounds(t.ref.obj)?.high || (/冰箱|衣柜|货架/.test(t.label) ? 1.8 : 1),
          hx:(b.x1-b.x0)/TILE/2, hz:(b.y1-b.y0)/TILE/2,
          h: 2.6
        };
      }
    }
    return {
      x: w3x(t.x), z: w3z(t.y), base: baseFloor,
      r: (t.kind === 'stairs' || t.kind === 'pipe' || t.kind === 'hole') ? 0.62 : 0.5,
      height: ['hole','stairs','pipe'].includes(t.kind) ? .45 : 1.65, h: 2.4
    };
  }

  /* 最近的「看得见 + 在镜头前」的可交互物。
     遮挡由 visibleTarget（真实视线）筛，屏幕外由 projectAnchor 筛；
     不再像旧版那样注释写着剔除、实际第一项直接 return。 */
  const _candBuf = [];
  function nearestTarget(maxPx, frontOnly, list){
    const src = list || interactables();
    _candBuf.length = 0;
    for (let i = 0; i < src.length; i++){
      const t = src[i];
      const dx = rat.x - t.x, dy = rat.y - t.y;
      if (!t.doorFocus && (Math.abs(dx) >= maxPx || Math.abs(dy) >= maxPx)) continue;
      const d = Math.hypot(dx, dy);
      const service = t.kind==='marinaService' && d<=t.r && d<=maxPx;
      if (d >= maxPx && !t.doorFocus && !service) continue;
      const prio = (t.doorFocus || service || (t.ref?.isle && d<=t.r)) ? -1e6 + d : d;
      _candBuf.push({ t, d, service, prio });
    }
    if (!_candBuf.length) return null;
    _candBuf.sort((a, b) => a.prio - b.prio);
    const maxCheck = Math.min(_candBuf.length, 8);
    for (let i = 0; i < maxCheck; i++){
      const { t, d, service } = _candBuf[i];
      if (!visibleTarget(t)) continue;
      const anchor = anchorOf(t), screen = projectAnchor(anchor);
      if (t.doorFocus || service || (t.ref?.isle && d<=t.r)) return { t, anchor, screen };
      if (frontOnly && !screen && !((t.ref?.machine||t.ref?.column) && d<=t.r)) continue;
      return { t, anchor, screen };
    }
    return null;
  }

  /* 一次解析：焦点是谁、站哪儿、够不够得着。
     先用「镜头里看得见」的候选；镜头被墙/家具挤到贴脸时（室内常见），
     手边的东西会跑到画面外——这时补一次贴身兜底，
     否则会出现「站在冰箱上却提示附近没东西」的反馈真空。 */
  function resolveFocus(){
    if(TIDE_RUNAWAY.active()||TIDE_ISLES.locked()){focusT=focusSpot=null;focusReach=false;return null;}
    const roofEntry=ROOFS3.entry();
    if(rat.deck?.roof||roofEntry){
      const t=roofEntry||ROOFS3.offer();
      focusT=t;focusReach=!!t;focusSpot=t?{x:t.x,y:t.y}:null;
      return t&&{t,anchor:t.anchor,screen:projectAnchor(t.anchor),spot:focusSpot,reach:true};
    }
    // Underground, ignore furniture and NPCs at the same street coordinates.
    if (typeof TideSewer !== 'undefined' && TideSewer.active()) {
      const t = TideSewer.offer();
      focusT = t;
      focusReach = !!t;
      focusSpot = t ? {x:t.x,y:t.y} : null;
      return t && {t,anchor:t.anchor,screen:projectAnchor(t.anchor),spot:focusSpot,reach:true};
    }
    const rail=BAYRAIL.active();
    let hit=null;
    if (rail){
      const t=BAYRAIL.target();
      if (t){
        const anchor=anchorOf(t);
        hit={t,anchor,screen:projectAnchor(anchor)};
      }
    } else {
      const t=G.inBuilding && CITYGAME.liftTarget();
      if(t){
        const anchor=anchorOf(t);
        hit={t,anchor,screen:projectAnchor(anchor)};
      }else if(!G.inBuilding || !CITYGAME.atLiftGate()){
        const candList=interactables();
        hit=nearestTarget(FOCUS_RANGE,true,candList) || nearestTarget(REACH_CENTER,false,candList);
      }
    }
    // World actions at a doorway, stairs, food or lift keep priority.
    if(!rail && !G.inPipe && !G.fall && !G.inBuilding?.riding && !rat.stairway && (!hit || !withinReach(hit.t) || hit.t.ref?.service==='cart')){
      const loose=window.TideDynamics?.target();
      if(loose && (!hit || !withinReach(hit.t) || loose.ref.airportCart &&
        dist(rat.x,rat.y,loose.x,loose.y)<dist(rat.x,rat.y,hit.t.x,hit.t.y))){
        const anchor=loose.anchor,screen=projectAnchor(anchor);
        if(screen || loose.ref.airportCart)hit={t:loose,anchor,screen};
      }
    }
    if(!rail && !G.inPipe && !G.fall && !G.inHole && !G.inBuilding?.riding && !rat.stairway){
      const underCar=typeof CITYPLAY!=='undefined' && CITYPLAY.underCarOffer ? CITYPLAY.underCarOffer() : null;
      const press=typeof PressConference!=='undefined' && PressConference.offer ? PressConference.offer() : null;
      const opening=typeof OpeningScene!=='undefined' && OpeningScene.offer ? OpeningScene.offer() : null;
      const ch2=typeof Chapter2Arcade!=='undefined' && Chapter2Arcade.offer ? Chapter2Arcade.offer() : null;
      const ch3=typeof Chapter3CBD!=='undefined' && Chapter3CBD.offer ? Chapter3CBD.offer() : null;
      const ch45=typeof Chapter45MirrorMetro!=='undefined' && Chapter45MirrorMetro.offer ? Chapter45MirrorMetro.offer() : null;
      const ch78=typeof Chapter78PortCape!=='undefined' && Chapter78PortCape.offer ? Chapter78PortCape.offer() : null;
      const ch910=typeof Chapter910SailFinale!=='undefined' && Chapter910SailFinale.offer ? Chapter910SailFinale.offer() : null;
      const sewerOff=typeof TideSewer!=='undefined' && TideSewer.offer ? TideSewer.offer() : null;
      const indoorSysOff=typeof TideIndoorSystems!=='undefined' && TideIndoorSystems.offer ? TideIndoorSystems.offer() : null;
      const ecoOff=typeof TideStreetEcology!=='undefined' && TideStreetEcology.offer ? TideStreetEcology.offer() : null;
      const offer=sewerOff || press || opening || ch2 || ch3 || ch45 || ch78 || ch910 || underCar || Pranks.offer() || indoorSysOff || ecoOff || (typeof DistrictPlay!=='undefined' && DistrictPlay.offer()) || (typeof WorldEncounters!=='undefined' && WorldEncounters.offer());
      if(offer && withinReach(offer) && (offer.kind==='sewerExit' || offer.kind==='sewerEntry' || offer.kind==='indoorLandmark' || offer.kind==='indoorProgram' || offer.kind==='vignette' || offer.kind==='pressConference' || offer.kind==='openingBooth' || offer.kind==='openingPlaza' || offer.kind==='ch2Tea' || offer.kind==='ch2Van' || offer.kind==='ch2Cinema' || offer.kind==='ch3Ribbon' || offer.kind==='ch3Finance' || offer.kind==='ch3Mall' || offer.kind==='ch3Hotel' || offer.kind==='ch3TowerCopy' || offer.kind==='ch3Tower' || offer.kind==='ch4Museum' || offer.kind==='ch4Archive' || offer.kind==='ch4Concert' || offer.kind==='ch7Crab' || offer.kind==='ch7Cryo' || offer.kind==='ch7Contract' || offer.kind==='ch8Wetland' || offer.kind==='ch8Award' || offer.kind==='ch8Hotpot' || offer.kind==='ch9Art' || offer.kind==='ch9Tank' || offer.kind==='ch9Broadcast' || offer.kind==='ch9Board' || offer.kind==='carSabotage' || offer.rider || !hit || !withinReach(hit.t) ||
         ['npc','loose','street'].includes(hit.t.kind) && !hit.t.ref?.machine && !hit.t.ref?.column)){
        const anchor=anchorOf(offer);
        hit={t:offer,anchor,screen:projectAnchor(anchor)};
      }
    }
    const t=hit?.t || null;
    focusT=t;
    focusSpot=t ? (rail || t.kind==='elevator' ? {x:t.x,y:t.y} : focusSpotFor(t)) : null;
    focusReach=!!t && (rail || withinReach(t));
    return hit && {...hit,spot:focusSpot,reach:focusReach};
  }

  function focusLabel(t){
    const name=String(t.label||'').split(' · ').pop().replace(/（\d+份）$/,'');
    switch(t.kind){
      case 'source':return (/冰箱|冷柜/.test(name)?'打开':name==='果盘'?'偷吃':'翻找')+name;
      case 'item':return t.ref?.verb || ('使用'+name);
      case 'npc':return t.talk?t.label:t.verb?.startsWith('顺走')?t.verb:(t.verb||'扑向')+t.ref.name;
      case 'pipe':return '钻进管道';
      case 'hole':return G.inHole?'钻出鼠洞':'钻进鼠洞';
      case 'station':return '呼叫电梯';
      case 'street':return (t.ref?.machine||t.ref?.column) ? t.label+' · '+t.verb : t.label;
      case 'elevator':return t.label;
      case 'building':case 'exit':return t.verb||'开门';
      default:return t.label;
    }
  }
  function focusInfo(t,f){
    const label=focusLabel(t),button=t.button||'E',st=typeof I3!=='undefined'?I3.state():null;
    const span=st ? (st.impact>0 ? st.impact : st.dur) : 0;
    return {
      text:button+' '+label,
      focus:{label,button,screen:f.screen,reach:f.reach,busy:i3Busy(),
        rail:BAYRAIL.active(),passenger:!!t.ref?.rail,progress:span>0?Math.min(1,st.t/span):0}
    };
  }

  /* 提示去重：同一句 0.45s 内只出现一次，连按 E 不会刷屏 */
  let lastToastText = '', lastToastT = -9;
  function notify(text, kind){
    if (typeof UI3 === 'undefined' || !UI3.toast) return;
    const now = (typeof G === 'undefined') ? 0 : num(G.t, 0);
    if (text === lastToastText && now - lastToastT < FOCUS_TOAST_GAP) return;
    lastToastText = text; lastToastT = now;
    try { UI3.toast(text, kind); } catch (e){}
  }

  function tryInteract(){
    if(!api.started || api.paused || G.over || CITYUI.isOpen() || G.inPipe || G.fall)return;
    if(TIDE_RUNAWAY.active()){TIDE_RUNAWAY.interact();return;}
    if(TIDE_ISLES.locked()){TIDE_FERRY.interact();return;}
    if(typeof BAYRAIL!=='undefined' && BAYRAIL.active()){BAYRAIL.interact();return;}
    /* 被抓演出中不接受任何交互 */
    if (catchSeq) return;
    /* 正在翻冰箱/钻管道：忽略重复按 E，避免动作叠加 */
    if (i3Busy()) return;
    /* 与提示、高亮读同一份解析结果：提示说能翻，按下去一定翻同一个 */
    const f = resolveFocus();
    const t = f && f.t;
    if (!t || !f.reach) return;
    {
      if(t.kind==='roofEntry'){ROOFS3.visit(t.ref);return;}
      if(t.kind==='roofAction'){ROOFS3.use(t);return;}
      if(t.kind==='sewerAction'||t.kind==='sewerExit'||t.kind==='sewerEntry'){if(typeof TideSewer!=='undefined')TideSewer.use(t);return;}
      if(t.kind==='indoorLandmark'||t.kind==='indoorProgram'){if(typeof TideIndoorSystems!=='undefined')TideIndoorSystems.use(t);return;}
      if(t.kind==='vignette'){if(typeof TideStreetEcology!=='undefined')TideStreetEcology.use(t);return;}
      if(t.kind==='pressConference'){if(typeof PressConference!=='undefined')PressConference.use();return;}
      if(t.kind==='openingBooth'||t.kind==='openingPlaza'){if(typeof OpeningScene!=='undefined')OpeningScene.use(t);return;}
      if(t.kind==='ch2Tea'||t.kind==='ch2Van'||t.kind==='ch2Cinema'){if(typeof Chapter2Arcade!=='undefined')Chapter2Arcade.use(t);return;}
      if(t.kind==='ch3Ribbon'||t.kind==='ch3Finance'||t.kind==='ch3Mall'||t.kind==='ch3Hotel'||t.kind==='ch3TowerCopy'||t.kind==='ch3Tower'){if(typeof Chapter3CBD!=='undefined')Chapter3CBD.use(t);return;}
      if(t.kind==='ch4Museum'||t.kind==='ch4Archive'||t.kind==='ch4Concert'){if(typeof Chapter45MirrorMetro!=='undefined')Chapter45MirrorMetro.use(t);return;}
      if(t.kind==='ch7Crab'||t.kind==='ch7Cryo'||t.kind==='ch7Contract'||t.kind==='ch8Wetland'||t.kind==='ch8Award'||t.kind==='ch8Hotpot'){if(typeof Chapter78PortCape!=='undefined')Chapter78PortCape.use(t);return;}
      if(t.kind==='ch9Art'||t.kind==='ch9Tank'||t.kind==='ch9Broadcast'||t.kind==='ch9Board'){if(typeof Chapter910SailFinale!=='undefined')Chapter910SailFinale.use(t);return;}
      if(t.kind==='carSabotage'){CITYPLAY.sabotageUnderCar(t.ref);return;}
      if(t.kind==='prank'){Pranks.use(t);return;}
      if(t.kind==='district'){if(typeof DistrictPlay!=='undefined')DistrictPlay.use(t);return;}
      if(t.kind==='worldEncounter'){if(typeof WorldEncounters!=='undefined')WorldEncounters.use(t);return;}
      if(t.kind==='hole'){Burrow.interact(t,api.moveInput(0));return;}
      if(t.kind==='pipe'){usePipe(t.ref);return;}
      if(t.kind==='loose'){
        if(!i3Play('item',t,()=>TideDynamics.kick(t.ref)))TideDynamics.kick(t.ref);
        return;
      }
      if(t.talk){CITYPLAY.talk(t.ref);return;}
      if(t.kind==='elevator' || t.kind==='station' || t.kind==='marinaService' || t.kind==='cityact' || t.kind==='building' || t.kind==='exit'){ CITYGAME.useTarget(t);return; }
      if(t.kind==='street'){
        if(t.ref.newBay || t.ref.machine || t.ref.column || t.ref.isle){CITYGAME.useTarget(t);return;}
        if (!i3Play('item',t,()=>commitInteract(t))) commitInteract(t);
        return;
      }
      /* 先演动作，命中帧再调 useThing —— 这就是“按一下不再瞬间完成” */
      if (!i3Play(t.kind, t, function(){ commitInteract(t); })){
        useThing(t);
        feedForTarget(t);   // I3 缺席时自己补一次冲击，手感不会凭空消失
      }
    }
  }

  api.interact=tryInteract;

  function bindInput(){
    const canvas = R3.renderer.domElement;

    window.addEventListener('keydown', e => {
      const c = e.code;
      /* 焦点在表单控件里时，方向键/空格属于控件本身，不是老鼠的移动键。
         range 的原生方向键微调、按钮的 Enter/Space 激活都要放行。 */
      const t = e.target;
      const tag = (t && t.tagName) ? String(t.tagName).toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' ||
          (t && t.isContentEditable) ||
          (t && typeof t.getAttribute === 'function' && t.getAttribute('role') === 'slider')){
        return;
      }
      if (G.over) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (catchSeq && c==='Space'){
        e.preventDefault();
        if (!e.repeat) tryRebel();
        return;
      }
      if(typeof BAYRAIL!=='undefined' && BAYRAIL.keydown(e))return;
      if ((tag === 'button' || tag === 'a') && (c === 'Enter' || c === 'Space' && !BAYRAIL.active())) return;
      if (c === 'Escape'){
        if (!api.started) return;
        try {
          if (typeof CITYUI !== 'undefined' && CITYUI.isOpen && CITYUI.isOpen()){
            CITYUI.close();
            return;
          }
        } catch (err){}
        if (e.isTrusted === false){
          /* UI3「继续」按钮默认是合成一个 Esc 把控制权交回游戏，那个不是暂停 */
          setPaused(false);
        } else {
          /* 真按 Esc：一律暂停并交还鼠标（锁定退出也走同一个暂停，不再各触发一次） */
          setPaused(true);
        }
        return;
      }
      if (!api.started || api.paused || CITYUI.isOpen()) return;
      // 抓住时仍记住方向和奔跑键，moveInput 在挣脱前统一拦住位移。
      if (movementKeys.has(c)){
        if(!e.repeat)keys[c]=true;
        return;
      }
      if (catchSeq) return;
      if(!e.repeat&&(c.startsWith('Arrow')||c==='Enter')&&TIDE_DECK.key(c))return;
      if (c === 'KeyE'){
        if (!e.repeat) tryInteract();
      } else if (c === 'Space'){
        e.preventDefault();
        if (!e.repeat && typeof tryJump === 'function') tryJump();
      }
    });

    window.addEventListener('keyup', e => {
      const c = e.code;
      if (movementKeys.has(c)) keys[c] = false;
    });

    window.addEventListener('blur', () => {
      clearKeys();
    });
    /* 切标签页 / 最小化：同样不能留粘键 */
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearKeys();
    });

    /* 指针锁定状态变化：拿到锁定 = 鼠标视角开启；
       被收回（Esc / 切窗口 / 浏览器）→ 统一当暂停处理。 */
    document.addEventListener('pointerlockchange', () => {
      if (isLocked()){
        lockDenied = false;
        lockWanted = true;
        lockGotAt = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        return;
      }
      const wasWanted = lockWanted;
      lockWanted = false;
      /* 刚拿到就被收回（例如浏览器把“双击”当成退出）：不弹暂停，避免闪一下 */
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const brief = (now - lockGotAt) < 350;
      if (wasWanted && !brief && api.started && !api.paused &&
          !(typeof CITYUI !== 'undefined' && CITYUI.isOpen())) setPaused(true);
    });
    document.addEventListener('pointerlockerror', onLockFail);

    canvas.addEventListener('pointerdown', e => {
      if (!api.started || G.over) return;
      if (api.paused){ setPaused(false); return; }
      // 挣脱用的手指可以接着拖动；另一根手指点按时不打断已有摇杆。
      const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
      const escaping = !!catchSeq;
      if (escaping){
        if (!touch && e.button!==0) return;
        if (!tryRebel() || !touch || touchMove) return;
      }
      if (touch){
        /* 触屏：左半屏摇杆，右半屏拖拽看方向；不走鼠标那套锁定 */
        if (e.clientX < window.innerWidth * 0.45){
          if(touchMove)return;
          touchMove = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, escaping, still:0, held:false };
          touchStartT = performance.now();
          touchMoved = 0;
        } else {
          touchLook = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }
        return;
      }
      /* 右键 / 中键归 camera3d 的拖拽，这里不碰 */
      if (e.button !== 0) return;
      /* 左键与空格一致：未锁定时顺带补锁鼠标，同时立即进入排便/蓄力 */
      if (!isLocked() && !lockDenied) requestLock();
      pressCharge('mouse');
    });

    window.addEventListener('pointerup', e => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen'){
        if (touchMove && touchMove.id === e.pointerId){
          const quick = !touchMove.escaping && performance.now() - touchStartT < 260 && touchMoved < 14;
          if(touchMove.held)liftCharge('touch');
          else if(quick&&api.started&&!api.paused&&!rat.charging){
            pressCharge('touch');
            liftCharge('touch');
          }
          touchMove = null;
        }
        if (touchLook && touchLook.id === e.pointerId) touchLook = null;
        return;
      }
      if (e.button === 0) liftCharge('mouse');
    });
    window.addEventListener('pointercancel', () => {
      clearKeys();
    });

    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
      if (touchMove && touchMove.id === e.pointerId){
        const dx = e.clientX - touchMove.x, dy = e.clientY - touchMove.y;
        touchMoved = Math.max(touchMoved, Math.hypot(dx, dy));
        touchMove.dx = clamp3(dx / 55, -1, 1);
        touchMove.dy = clamp3(dy / 55, -1, 1);
      } else if (touchLook && touchLook.id === e.pointerId){
        /* 右半屏拖拽转视角：方向和鼠标右键拖拽一致；
           只写 C3.yaw/pitch 一份，不再另外维护一套 touchYaw（两份状态会打架） */
        const dx = e.clientX - touchLook.x, dy = e.clientY - touchLook.y;
        lookBy(-dx, dy);
        touchLook.x = e.clientX; touchLook.y = e.clientY;
      }
    });
  }

  /* 触屏拖拽复用镜头 yaw/pitch；俯仰范围先按当前镜头的老范围夹一下，
     camera3d 内部还会按自己的 PITCH_MIN/MAX 再夹一次。 */
  function lookBy(dx, dy){
    try {
      const y = (typeof C3.yaw === 'number') ? C3.yaw : 0;
      C3.yaw = y + dx * 0.006;
      const p = (typeof C3.pitch === 'number') ? C3.pitch : 0.5;
      C3.pitch = clamp3(p + dy * 0.004, -0.22, 1.08);
    } catch (e){}
  }

  function setPaused(v){
    const was = api.paused;
    api.paused = !!v;
    if (api.paused){
      /* 暂停立刻收尾：commit 补上，动作不留在半途；键与摇杆一起清空 */
      clearKeys();
      i3Cancel();
      if (highlightRing) highlightRing.visible = false;
      if (highlightBeam) highlightBeam.visible = false;
      /* Esc 暂停 = 释放鼠标；锁定退出由 pointerlockchange 静默处理 */
      lockWanted = false;
      releaseLock();
    }
    if (typeof UI3 !== 'undefined' && UI3.setPaused) UI3.setPaused(api.paused);
    /* 恢复：自动拿回鼠标锁定；拿不到就静默用右键拖拽，不报错、不重试风暴 */
    if (!api.paused && was && !lockDenied && !isCoarsePointer()) requestLock();
  }

  /* =========================================================
     每帧逻辑
     ========================================================= */
  api.flightInput = function(){
    if(!api.started||api.paused||G.over||CITYUI.isOpen())return {drive:0,turn:0};
    const drive=(+!!keys.KeyW)-(+!!keys.KeyS)||-(touchMove?.dy||joy.y||0);
    const turn=(+!!keys.KeyD)-(+!!keys.KeyA)||touchMove?.dx||joy.x||0;
    return {drive:Math.max(-1,Math.min(1,drive)),turn:Math.max(-1,Math.min(1,turn))};
  };
  api.moveInput = function(dt){
    /* 被抓演出中不让玩家跑：动作与位移要看起来是同一件事 */
    if (catchSeq) return { x: 0, y: 0 };
    /* 电梯门关着、楼层选择/全城图打开时，锁住移动 */
    try {
      if (G.inBuilding?.riding && !CITYGAME.onStairs()) return { x: 0, y: 0 };
      if (typeof CITYUI !== 'undefined' && CITYUI.isOpen && CITYUI.isOpen()) return { x: 0, y: 0 };
    } catch (e){}
    if (!api.started || api.paused || G.inPipe) return { x: 0, y: 0 };

    /* 方向只认镜头给的两个基向量：W = forward，D = right。
       camera3d 以后改跟随/缓动方式时这里自动跟着变，不再自己推 yaw。 */
    let f = null, r = null;
    try { f = C3.forward ? C3.forward() : null; } catch (e){}
    try { r = C3.right ? C3.right() : null; } catch (e){}
    if (!f || !isFinite(f.x) || !isFinite(f.z)) f = { x: 0, z: -1 };
    if (!r || !isFinite(r.x) || !isFinite(r.z)) r = { x: -f.z, z: f.x };

    let mx = 0, mz = 0;
    if (keys.KeyW){ mx += f.x; mz += f.z; }
    if (keys.KeyS){ mx -= f.x; mz -= f.z; }
    if (keys.KeyD){ mx += r.x; mz += r.z; }
    if (keys.KeyA){ mx -= r.x; mz -= r.z; }
    /* 触屏左半屏摇杆：dx = 屏幕右，dy = 屏幕下 → 换算成“右 + 退”，
       不能把屏幕坐标直接当世界坐标加 */
    if (touchMove){
      mx += r.x * touchMove.dx - f.x * touchMove.dy;
      mz += r.z * touchMove.dx - f.z * touchMove.dy;
    }

    // Let keyboard and touch keep their normalised velocity. Only a physical
    // stick has a continuous throttle. A pressed key overrides stick drift.
    const stick = !mx && !mz && !!(joy.x || joy.y);
    if(stick){
      mx=r.x*joy.x-f.x*joy.y;
      mz=r.z*joy.x-f.z*joy.y;
    }
    const n = Math.hypot(mx, mz);
    if (n < (stick ? .001 : MOVE_DEAD)) return { x: 0, y: 0 };
    /* 玩家一移动就打断当前交互；cancel 会补 commit，交互不会丢 */
    if (i3Busy()) i3Cancel();
    const analog=stick?Math.min(n,1):1;
    return { x: mx / n * analog, y: mz / n * analog, analog,
      run: !!(keys.ShiftLeft || keys.ShiftRight || joy.run) };
  };

  let _ptrTick = 0, _lastFocus = null;
  api.updatePointer = function(dt){
    if (!api.started) return;
    _ptrTick++;
    let f;
    // 车厢和镜头每帧一起移动。旧的世界坐标即使重新投影，也会让标记每三帧跳回目标。
    if (BAYRAIL.active()){
      _lastFocus = null;
      f = resolveFocus();
    } else if ((_ptrTick % 3) === 0 || !_lastFocus){
      f = _lastFocus = resolveFocus();
    } else {
      f = _lastFocus;
      if (f && f.anchor) f.screen = projectAnchor(f.anchor);
    }
    const t = f ? f.t : null;
    hover = t;

    const off = api.paused || G.over || !!catchSeq || CITYUI.isOpen();
    const a = f?.anchor;

    /* 光柱只用来标「是哪个东西」；地上不再画光圈（用户明确不要） */
    if (highlightBeam){
      // 入口由门楣灯指示，保持门内外的视线通透。
      if (!t || off || t.kind==='railAction' || t.kind==='building' || t.kind==='exit' || t.kind==='elevator'){
        highlightBeam.visible = false;
      } else {
        const pulse = 1 + Math.sin(G.t * 4.2) * 0.05;
        const tone = f.reach ? 0xffd08a : 0x93a7b8;
        if (highlightBeam.material.color.getHex() !== tone){
          highlightBeam.material.color.setHex(tone);
        }
        // Native HUD follows the projected object and remains visible in HDR.
        // Avoid a translucent shaft piercing the tabletop in close-up.
        highlightBeam.visible = false;
        highlightBeam.position.set(a.x, a.base + a.h / 2, a.z);
        highlightBeam.scale.set(1, (a.h / 2.4) * pulse, 1);
        highlightBeam.material.opacity = (f.reach ? 0.046 : 0.019) + Math.sin(G.t * 4.2) * 0.009;
      }
    }
    if (highlightRing) highlightRing.visible = false;

    /* 提示：有结构化接口就给结构（含动作/结果/进度），没有才退回纯文本。
       暂停 / 结算 / 被抓演出期间一律清空——此时画面里不该还挂着
       “扑 · 会把人撞倒”这种可操作提示。 */
    const info = (off || !t || !f) ? null : focusInfo(t, f);
    const text = info ? info.text : '';
    const hasFocus = (typeof UI3 !== 'undefined' && typeof UI3.setFocus === 'function');
    if (hasFocus){
      UI3.setFocus(info && f.screen && (f.reach || info.focus.busy) ? info.focus : null);
      const underground=typeof TideSewer!=='undefined' && TideSewer.active();
      const hint=off||underground||TIDE_RUNAWAY.active()?'':CITYGAME.passageHint();
      UI3.setPrompt(!off && (underground||t?.kind==='elevator'||t?.kind==='prank') && !f?.screen?text:hint);
      promptText = text;
    } else if (text !== promptText){
      promptText = text;
      if (typeof UI3 !== 'undefined' && UI3.setPrompt) UI3.setPrompt(text);
    }
  };

  /* ---------- 实体同步 ---------- */
  // 模型只属于一个跟踪列表。用轮次标记仍然存活的模型，免去每帧为
  // 每一类实体创建集合，也不为尚未生成模型的远处对象分配条目。
  // 跨门槛进出房间时，街面与室内列表互换：把刚离开视野的昂贵骨骼模型暂存到
  // 轻量 LRU 缓存中，避免单帧全量销毁并重新构造，出门/回房时瞬间复用。
  const actorCache = new Map();
  const ACTOR_CACHE_MAX = 96;
  const ACTOR_CACHE_TTL = 1800;
  let syncPass = 0, syncFrame = 0, heavySpawnBudget = 0, heavySpawnMs = 0, nearSpawned = 0;
  function clearActorCache(){
    for (const [, entry] of actorCache){
      if (entry?.mdl?.group) R3.remove(entry.mdl.group);
      if (entry?.mdl?.dispose){ try { entry.mdl.dispose(); } catch (e) {} }
    }
    actorCache.clear();
  }
  function stashActor(o, mdl, map){
    if (!mdl || !mdl.group) return false;
    const cacheable = map === tracked.npcs || map === tracked.owners || map === tracked.cats ||
      map === tracked.pursuers || map === tracked.riders || map === tracked.items;
    if (!cacheable) return false;
    R3.remove(mdl.group);
    mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
    const prev = actorCache.get(o);
    if (prev && prev.mdl !== mdl && prev.mdl?.dispose){ try { prev.mdl.dispose(); } catch (e) {} }
    actorCache.delete(o);
    actorCache.set(o, { mdl, map, at: syncFrame });
    while (actorCache.size > ACTOR_CACHE_MAX){
      const oldest = actorCache.keys().next().value;
      const entry = actorCache.get(oldest);
      actorCache.delete(oldest);
      if (entry?.mdl?.dispose){ try { entry.mdl.dispose(); } catch (e) {} }
    }
    return true;
  }
  function sweepActorCache(){
    if (!actorCache.size || (syncFrame & 63) !== 0) return;
    for (const [o, entry] of actorCache){
      if (syncFrame - entry.at <= ACTOR_CACHE_TTL) break;
      actorCache.delete(o);
      if (entry?.mdl?.dispose){ try { entry.mdl.dispose(); } catch (e) {} }
    }
  }
  function syncList(list, map, factory, maxDist, yBaseFor, shouldHide){
    if (!list) return;
    const pass = ++syncPass;
    const isHeavy = map === tracked.npcs || map === tracked.riders || map === tracked.cats ||
      map === tracked.owners || map === tracked.pursuers;
    const canThrottlePose = map === tracked.npcs || map === tracked.cats || map === tracked.riders ||
      map === tracked.owners || map === tracked.pursuers;
    const noBudget = typeof Tide !== 'undefined' && !!Tide.strictVerify;
    const maxDistPx2 = maxDist === Infinity ? Infinity : (maxDist * TILE) * (maxDist * TILE);
    const invTile = 1 / TILE;
    const rx = rat.x, ry = rat.y;
    for (let li = 0; li < list.length; li++){
      const o = list[li];
      let mdl = map.get(o);
      const hidden = shouldHide && shouldHide(o);
      let d = 0;
      if (!hidden){
        const ddx = o.x - rx, ddy = o.y - ry, d2 = ddx * ddx + ddy * ddy;
        if (maxDistPx2 !== Infinity && d2 > maxDistPx2){
          if (mdl){
            mdl.syncPass = pass;
            mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
          }
          continue;
        }
        d = Math.sqrt(d2) * invTile;
      } else {
        if (mdl){
          mdl.syncPass = pass;
          mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
        }
        continue;
      }
      if (!mdl){
        const cached = actorCache.get(o);
        if (cached && cached.map === map){
          actorCache.delete(o);
          mdl = cached.mdl;
          map.set(o, mdl);
          R3.add(mdl.group);
        } else {
          // Time-budget heavy SkinnedMesh creation so district traversal or transitions
          // never stall 30-60ms in a single frame. Always allow at least 1 close actor per frame.
          if (isHeavy && !noBudget){
            if (d > 7 && typeof CL3 !== 'undefined' && !CL3.inView(w3x(o.x), w3z(o.y), (o.deckY || 0) + 1)) continue;
            if (d > 6.5 && (heavySpawnBudget <= 0 || heavySpawnMs >= 1.2)) continue;
            if (d <= 6.5 && nearSpawned >= 1 && heavySpawnMs >= 3.2) continue;
          }
          const t0 = isHeavy && !noBudget ? performance.now() : 0;
          mdl = factory(o);
          if (t0) heavySpawnMs += performance.now() - t0;
          if (!mdl || !mdl.group) continue;
          if (isHeavy){
            if (d > 6.5) heavySpawnBudget--;
            else nearSpawned++;
          }
          map.set(o, mdl);
          if(map===tracked.riders)mdl.group.name='rider:'+o.railId;
          if(map===tracked.cats)mdl.group.name='cat:'+o.idx;
          if(map===tracked.railPoops)mdl.group.name='metro:poop';
          if (canThrottlePose && mdl.group.traverse){
            mdl.group.traverse(ch => { if (ch.isSkinnedMesh) ch._tidePoseSrc = mdl; });
          }
          R3.add(mdl.group);
        }
      }
      mdl.syncPass = pass;
      if (map === tracked.npcs && d > 10 && !noBudget && typeof CL3 !== 'undefined' &&
          !CL3.inView(w3x(o.x), w3z(o.y), (o.deckY || 0) + 1)){
        mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
        continue;
      }
      mdl.group.matrixWorldAutoUpdate = true;
      // 床在本帧被移走时，作息可能还没更新。只有床垫和睡姿都在时才显示被子。
      const sleeping=map===tracked.owners && o.state==='sleep';
      const bed=sleeping && F3.restPlace(o);
      let didUpdatePose = false;
      if (mdl.update){
        let stride = 1;
        if (canThrottlePose && mdl._poseTick !== undefined && d > 4.0 &&
            !(o.state === 'slip' || o.state === 'downed' || o.state === 'burn' || o.launched || o.onFire || o.burning || (o.hopUntil && o.hopUntil > G.t))){
          const outOfView = typeof CL3 !== 'undefined' && !CL3.inView(w3x(o.x), w3z(o.y), (o.deckY || 0) + 1);
          if (outOfView) stride = 16;
          else if (d > 12) stride = 4;
          else if (d > 7) stride = 2;
        }
        mdl._poseTick = (mdl._poseTick === undefined) ? ((o.seed || o.idx || 0) & 7) : (mdl._poseTick + 1);
        if (stride > 1 && (mdl._poseTick % stride) !== 0){
          mdl._accDt = (mdl._accDt || 0) + lastDt;
        } else {
          const stepDt = lastDt + (mdl._accDt || 0);
          mdl._accDt = 0;
          try { mdl.update(sleeping && !bed?{...o,state:'routine'}:o, stepDt); } catch (e) {}
          mdl._poseVer = (mdl._poseVer || 0) + 1;
          didUpdatePose = true;
        }
      }
      /* 位置必须最后写：A3 的 update 可能改内部姿态，不能让根组回到原点 */
      mdl.group.visible = true;
      let y = 0;
      if (yBaseFor){
        if (o.ebikeRiding && o.ebike){
          // 骑手随车座升降，避免单独采样路沿高度或复用上一帧的地面高度。
          y=o.ebike.baseY+(o.prankLift||0);
        } else if (yBaseFor === yOf && !o.launched && !o.rail && o.deckY === undefined && !G.inBuilding && G.floor === 0){
          if (mdl._yVal !== undefined && Math.abs(o.x - mdl._yX) + Math.abs(o.y - mdl._yY) < 10){
            y = mdl._yVal;
          } else {
            y = mdl._yVal = yBaseFor(o);
            mdl._yX = o.x; mdl._yY = o.y;
          }
        } else {
          y = yBaseFor(o);
        }
      }
      const bounce=(map===tracked.foods||map===tracked.items)?Comedy.jiggle(o):0;
      mdl.group.position.set(w3x(o.x), y+bounce, w3z(o.y));
      if(map===tracked.items)window.CONTACT3?.item(o,mdl.solids,y);
      // 人和车辆经过镜头时照常由近裁面裁切，不能按脚底到相机的距离整组隐藏。
      if ((map===tracked.items || map===tracked.poops || map===tracked.foods) &&
          R3.camera && mdl.group.position.distanceTo(R3.camera.position)<.22)mdl.group.visible=false;
      if (o.ang !== undefined && !mdl.ownRotation){
        mdl.group.rotation.y = Math.PI / 2 - (o.ang || 0);
      }
      if(map===tracked.cats && (didUpdatePose || d<6.5) && d<11 && o.floor===G.floor && !o.launched && !o.rail && !catchSeq &&
          G.cats.includes(o))mdl.fitTail?.();
      if(bed){
        // 床模型直接建在楼层基准上，不叠加床边地毯、门垫的高度。
        mdl.group.position.set(bed.x,(o.floor===1?FLOOR1_Y:cityBaseY())+bed.y,bed.z);
        mdl.group.rotation.y=bed.yaw;
      }
      if (isHeavy && mdl.group.visible){
        const cs = mdl.group._cullSphere || (mdl.group._cullSphere = new THREE.Sphere());
        const gp = mdl.group.position;
        cs.center.set(gp.x, gp.y + 0.95, gp.z);
        cs.radius = 1.65;
      }
    }
    for (const [o, mdl] of map){
      if (mdl.syncPass === pass) continue;
      if (!stashActor(o, mdl, map)){
        R3.remove(mdl.group);
        if (mdl.dispose){ try { mdl.dispose(); } catch (e) {} }
      }
      map.delete(o);
    }
  }

  function yOf(o){
    return baseYOf(o)+(o.prankLift||0);
  }
  function baseYOf(o){
    if(o.jetLift)return o.jetLift;
    if(o.deckY!=null)return o.deckY;
    if (o && itemLift.has(o)) return itemLift.get(o);
    const fl = o.floor || 0;
    const bld = G.inBuilding ? G.inBuilding.id : '';
    if (o._yOfB === bld && o._yOfF === fl && (syncFrame - (o._yOfAt || -99)) < 16 &&
        Math.abs(o.x - o._yOfX) < 1.2 && Math.abs(o.y - o._yOfY) < 1.2){
      return o._yOfV;
    }
    const lift=window.CONTACT3?.footing(w3x(o.x),w3z(o.y),fl)||0;
    let res;
    if (fl === 1) res = FLOOR1_Y+lift;
    else if (G.inBuilding) res = cityBaseY()+lift;
    else {
      const ground=window.CITYGAME?.groundYAt(o.x,o.y)||0;
      res = lift ? Math.max(lift,ground):ground;
    }
    o._yOfX = o.x; o._yOfY = o.y; o._yOfF = fl; o._yOfB = bld; o._yOfAt = syncFrame; o._yOfV = res;
    return res;
  }

  function cityBaseY(){
    try {
      if (typeof CITYGAME !== 'undefined' && CITYGAME.floorBaseY) return CITYGAME.floorBaseY() || 0;
    } catch (e){}
    return 0;
  }

  function hideTrackedExceptRat(){
    for (const k in tracked){
      if (k === 'rat') continue;
      const m = tracked[k];
      for (const [, mdl] of m){
        if (mdl && mdl.group) mdl.group.visible = mdl.group.matrixWorldAutoUpdate = false;
      }
    }
  }

  /* 2D 里道具可以放在「台面」格上；3D 的台面是有厚度的模型，
     道具留在 y=0 会埋进柜子里，看起来就像物件位置错了。
     这里从上方打一条竖线，落在台面上就把道具抬到台面高度。 */
  function surfaceYAt(x, y, floor){
    if (typeof THREE === 'undefined') return floor === 1 ? FLOOR1_Y : 0;
    const base = floor === 1 ? FLOOR1_Y : 0;
    const groups = floor === 1 ? [furn1] : [furn0, streetGroup];
    const list = groups.filter(Boolean);
    if (!list.length) return base;
    try {
      const ray = new THREE.Raycaster(
        new THREE.Vector3(w3x(x), base + 4.2, w3z(y)),
        new THREE.Vector3(0, -1, 0)
      );
      ray.far = 6.0;
      const hits = ray.intersectObjects(list, true);
      for (const h of hits){
        if(h.point.y>base+.052 && h.point.y<base+1.28)return h.point.y+.002;
      }
    } catch (e) {}
    return base;
  }

  function hideUpstairs(o){
    return o.dead && o.deathKind==='engine' || G.floor === 0 && o.floor === 1;
  }

  /* ---------- 角色模型转向 ----------
     rat.ang 是模拟层算出来的“真朝向”，可能一帧内翻 180°（反向跑）。
     模型按最短角追过去：指数缓动给手感，角速度上限保证不会瞬移；
     只改 group.rotation.y，不往 rat.ang / rat.vx 写任何东西。 */
  function wrapPi(a){
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  api.turnFrame=(a,m)=>{
    ratVisYaw=wrapPi(ratVisYaw-a);
    if(ratModel&&m)ratModel.group.applyMatrix4(m);
  };

  function modelYawOf(o){
    return Math.PI / 2 - (num(o && o.ang, 0));
  }

  function smoothYaw(cur, target, dt){
    if (!isFinite(target)) return cur;
    const d = wrapPi(target - cur);
    const step = d * (1 - Math.exp(-TURN_EASE * Math.max(0, dt)));
    const cap = TURN_CAP * Math.max(0, dt);
    return wrapPi(cur + clamp3(step, -cap, cap));
  }

  api.syncWorld = function(){
    syncFrame++;
    heavySpawnBudget = 1;
    heavySpawnMs = 0;
    nearSpawned = 0;
    sweepActorCache();
    if (ratModel){
      let gy = 0;
      try {
        if (typeof CITYGAME !== 'undefined'){
          if (G.inBuilding && CITYGAME.floorBaseY) gy = CITYGAME.floorBaseY() || 0;
          else if (!G.inBuilding && CITYGAME.groundYAt) gy = CITYGAME.groundYAt(rat.x, rat.y) || 0;
        }
      } catch (e){}
      const lift=window.CONTACT3?.footing(w3x(rat.x),w3z(rat.y),G.floor)||0;
      // 轨道可能在地面以下，车厢和高架采用所在承载面的绝对高度。
      const y = (typeof TideSewer !== 'undefined' && TideSewer.active()) ? TideSewer.height() : TIDE_RUNAWAY.active() ? TIDE_RUNAWAY.state().y : G.pipe ? G.pipe.height : G.fall ? G.fall.height : rat.stairway ? rat.stairway.y : G.inBuilding ? gy+lift : G.floor===1 ? FLOOR1_Y+lift :
        BAYRAIL.active() ? BAYRAIL.height() : TIDE_FERRY.riding() ? TIDE_FERRY.height() : rat.deck ? rat.deck.y : lift ? Math.max(gy,lift) : gy;
      ratModel.group.position.set(w3x(rat.x),rat.jetLift||(y+(rat.prankLift||0)+(rat.jumpY||0)),w3z(rat.y));
      if(TIDE_FRAME.inside())TIDE_AIRPORT.seatPose(ratModel.group.position);
      ratModel.group.userData.held=!!catchSeq;
      ratModel.update(rat,lastDt);
      if (ratModel.group.rotation){
        const heading=CITYGAME.stairHeading(ratModel.group.position,modelYawOf(rat),ratVisYaw);
        ratVisYaw = smoothYaw(ratVisYaw,heading,lastDt);
        window.CONTACT3?.facing(ratVisYaw);
        const root=ratModel.group;
        root.rotation.set(0,ratVisYaw,0);
        const slope=rat.stairway?OLDSTAIRS3.pitch(ratVisYaw):
          CITYGAME.stairSlope(root.position.x,root.position.z)*Math.cos(ratVisYaw);
        CITYGAME.fitStairTurn(root.position,ratVisYaw);
        if(slope){
          root.rotateX(-Math.atan(slope));
          root.position.y+=Math.min(1,Math.abs(slope))*.094;
        }
      }
    }

    TRANSIT_CATS.sync();
    // 站口、站厅、列车与街面在同一世界里。上车不清空窗外的人车。
    if(typeof CL3!=='undefined')CL3.setActorModels(tracked);
    if (typeof TideSewer !== 'undefined' && TideSewer.active()){
      hideTrackedExceptRat();
      if (ratModel) ratModel.group.visible = true;
      return;
    }
    if (G.inBuilding && (G.inBuilding.riding || !CITYPLAY.inside())){
      hideTrackedExceptRat();
      if(G.inBuilding.riding){
        syncList(CITYGAME.transitCats().concat(CITYGAME.arrivalCats()),tracked.cats,newCat,32,CITYGAME.landingCatY);
        syncList(CITYGAME.transitPiles(),tracked.poops,newPoop,26,yOf);
      }
      return;
    }

    const transit=BAYRAIL.actors();
    syncList(transit.people, tracked.riders, o=>newHuman(o.look,null,o), Infinity, yOf);
    syncList(transit.foods, tracked.railFoods, newFood, 24, yOf);
    syncList(transit.poops, tracked.railPoops, newPoop, 26, yOf);
    const streetRange=(typeof Tide!=='undefined'&&Tide.strictVerify)?26:(BAYRAIL.active()?14:18);
    // Keep nearby street actors on their full models while looking out
    // through New Bay's open doors. They still simulate on the outdoor map.
    const arcade=G.inBuilding?.building?.newBay&&G.inBuilding.level===G.inBuilding.building.streetLevel;
    const outside=arcade?CITYPLAY.streetActors().npcs.filter(n=>
      Math.hypot(n.x-rat.x,n.y-rat.y)<=streetRange*TILE):[];
    const streetSet=outside.length?new Set(outside):null;
    syncList(streetSet?G.npcs.concat(outside):G.npcs,tracked.npcs,o=>newHuman(o.look,null,o),
      G.inBuilding?34:streetRange,streetSet?n=>streetSet.has(n)?
        (n.deckY??CITYGAME.groundYAt(n.x,n.y))+(n.prankLift||0):yOf(n):yOf,hideUpstairs);
    if(G.pursuit && !rat.stairway)CITYCATS.ensureArea();
    let cats=rat.stairway?G.cats.concat(rat.stairway.cats):
      G.pursuit && !G.floor && !G.inBuilding?G.cats.concat(METRO_CATS.visible()):G.cats;
    const preview=CITYGAME.previewCats();
    const previewSet=preview.length?new Set(preview):null;
    if(preview.length)cats=cats.concat(preview);
    // 门对面的猫不能取当前房间的地毯、街道或台阶高度。
    syncList(cats,tracked.cats,newCat,32,previewSet?c=>!previewSet.has(c)?yOf(c):
      G.inBuilding?(c.deckY??CITY3D.walkHeightAt(c.x/TILE,c.y/TILE)??0):0:yOf,hideUpstairs);
    // 车流已统一由 CL3 以 InstancedMesh 渲染，不再用 G.cars 逐车建模。
    const stains=G.inBuilding || rat.stairway?G.poops.concat(CITYGAME.transitPiles()):G.poops;
    syncList(stains, tracked.poops, newPoop, 26, yOf, hideUpstairs);
    window.CONTACT3?.beginItems();
    syncList(G.items, tracked.items, newItem, 26, yOf, hideUpstairs);
    if(ratModel)ratModel.group.visible=!TIDE_DISTRICT.fatal()&&!TIDE_CAPSIZE.fatal()&&!window.CONTACT3?.inCover();
    syncList(G.owners, tracked.owners, newOwner, 34, yOf, hideUpstairs);
    const p=G.pursuit;
    syncList(PATROL3.visible(p), tracked.pursuers, PURSUIT_ART.create, 42, yOf, hideUpstairs);
    syncList(G.foods, tracked.foods, newFood, 22, yOf, hideUpstairs);
  };

  /* ---------- 渲染 ---------- */
  function render(){
    if (!api.booted || !api.ready) return;
    const dt = lastDt;
    const _bp=typeof Tide!=='undefined'&&Tide.benchMode;
    let _bt=_bp?performance.now():0;
    // 轿厢、乘客与镜头共用这一帧的高度，不能先渲染角色再移动电梯。
    if(!api.paused && !G.over)CITYGAME.updateVertical(dt);

    syncIndoorView();

    if (api._occFloor !== G.floor || api._occMode !== (G.inBuilding ? 'city' : 'legacy')){
      api._occFloor = G.floor;
      api._occMode = G.inBuilding ? 'city' : 'legacy';
      /* 第二个列表是镜头自己的视线遮挡组：镜头会抬到斜上方，
       站在门口时已经在二楼楼板底下，所以要把另一层的家具组也给它，
       交互高亮（occluders / api.occluded）仍只看当前层。 */
      if (!G.inBuilding){
        C3.setOccluders(G.floor === 1 ? [furn1] : [streetGroup, furn0],
                        [streetGroup, furn0, furn1]);
      }
    }

    // 列车、脚下位置、模型和镜头同帧更新，避免高速移动时镜头落后一帧。
    BAYRAIL.update(dt,{paused:G.paused,player:{x:rat.x/40,z:rat.y/40}});
    if(_bp){const _n=performance.now();Tide.prof.add('r.bayrail',_n-_bt);_bt=_n;}
    C3.update(dt);
    TIDE_ISLES.camera(R3.camera);
    R3.setFocus(rat.x, rat.y);
    R3.updateSky();
    W3.setFloor(G.floor);
    if (!G.inBuilding) W3.sync(G.t);
    if(_bp){const _n=performance.now();Tide.prof.add('r.cam_w3',_n-_bt);_bt=_n;}
    api.syncWorld();
    if(_bp){const _n=performance.now();Tide.prof.add('r.syncWorld',_n-_bt);_bt=_n;}

    /* 交互演出：必须放在 syncWorld 之后，根节点的位移/缩放才是叠加
       在“本帧正确位置”上的，而不是被 syncWorld 覆盖掉。 */
    if (typeof I3 !== 'undefined' && I3.update){
      try { I3.update(dt); } catch (e){}
    }

    /* 被抓演出：必须在 syncWorld / I3 之后，位移与姿态是叠在
       本帧正确位置上的，不会被同步逻辑覆盖掉 */
    if (catchSeq && !api.paused) updateCatch(dt);
    if (ratModel && ratModel.group.visible && !catchSeq){
      if(TIDE_RUNAWAY.active())TIDE_RUNAWAY.hero(ratModel.group);
      else if(TIDE_FERRY.riding()){
        if(TIDE_CAPSIZE.active())TIDE_CAPSIZE.hero(ratModel.group,TIDE_FERRY.boat());
        else window.CONTACT3?.fitStreet(ratModel.group,ratModel.feet);
      }
      else if(G.pipe){
        const f=Math.sin(Math.PI*G.pipe.height/FLOOR1_Y);
        ratModel.group.rotateX((G.pipe.to?-.83:.71)*f);
        ratModel.group.position.y+=HERO3.active.body.back*.6*f;
      }
      else if(!TIDE_FRAME.inside()||!TIDE_AIRPORT.state().rest){
        window.CONTACT3?.fitPose(ratModel.group);
        window.CONTACT3?.fitStreet(ratModel.group,ratModel.feet);
      }
      if (releaseLift>0){
        if (!api.paused) releaseLift=Math.max(0,releaseLift-3.5*dt);
        ratModel.group.position.y+=releaseLift;
      }
      ratModel.fitTail?.();
      Burrow.pose(ratModel.group);
    }

    if (api._i3Floor !== G.floor){
      api._i3Floor = G.floor;
      if(i3Busy())i3Cancel();
    }

    /* 静态道具/家具的呼吸灯、霓虹闪烁 */
    try {
      if (typeof P3 !== 'undefined' && P3.update) P3.update(dt);
      if (typeof F3 !== 'undefined' && F3.update) F3.update(dt);
    } catch (e) {}

    if(_bp){const _n=performance.now();Tide.prof.add('r.pose_pf3',_n-_bt);_bt=_n;}
    if (typeof FX3 !== 'undefined' && FX3.update){
      try {
        const fxPolice = typeof PATROL3 !== 'undefined' && PATROL3.policeList ? PATROL3.policeList() : [];
        const fxNpcs = fxPolice.length ? (G.npcs || []).concat(fxPolice) : G.npcs;
        FX3.update(dt, {
          rat, owners: G.owners, cars: G.cars, npcs: fxNpcs, riders:BAYRAIL.actors().people, cats: G.cats,
          fires: G.fires, parts: G.parts, texts: G.texts, rings: G.rings,
          debris: G.debris, scorch: G.scorch, blasts: G.blasts,
          weather: G.weather, killfeed: G.killfeed,
          /* 降水由 WX3 接管；FX3 自己的雨只在没有天气系统时兜底 */
          rain: (typeof WX3 !== 'undefined' && WX3 && WX3.ownsPrecip && WX3.ownsPrecip())
                  ? 0 : (G.evtRain || 0),
          floor: G.floor, roomY: G.inBuilding ? cityBaseY() : undefined
        });
      } catch (e) {}
    }
    if(_bp){const _n=performance.now();Tide.prof.add('r.fx3',_n-_bt);_bt=_n;}
    /* 天气视觉必须最后写：雾、天空、灯光会被它整体改一遍 */
    if (typeof WX3 !== 'undefined' && WX3.update){
      try {
        WX3.update(dt, { rat, floor: G.floor, weather: G.weather,
                         fires: G.fires, debris: G.debris, camera: R3.camera });
      } catch (e) {}
    }
    if(_bp){const _n=performance.now();Tide.prof.add('r.wx3',_n-_bt);_bt=_n;}
    /* 城市需要看见高楼：在天气写完雾之后把雾夹到可读范围 */
    try { if (typeof CITYGAME !== 'undefined' && CITYGAME.applyAtmosphere) CITYGAME.applyAtmosphere(); } catch (e){}

    /* 20× 城市：道路/建筑/街景/车流的更新与室内电梯动画 */
    try { if (typeof CITYGAME !== 'undefined' && CITYGAME.update) CITYGAME.update(dt,{verticalDone:true}); } catch (e){}
    if (rat._carCarried && ratModel){
      rat._carCarried = false;
      const gy = G.inBuilding ? (CITYGAME.floorBaseY?.() || 0) : (CITYGAME.groundYAt?.(rat.x, rat.y) || 0);
      const y = rat.deck ? rat.deck.y : gy;
      ratModel.group.position.set(w3x(rat.x), rat.jetLift || (y + (rat.prankLift || 0) + (rat.jumpY || 0)), w3z(rat.y));
      ratModel.fitTail?.();
    }
    if(_bp){const _n=performance.now();Tide.prof.add('r.citygame',_n-_bt);_bt=_n;}

    C3.finishFrame();
    // 在 Three.js 渲染前同步逆矩阵，投影使用本帧最终的镜头姿态。
    C3.camera.updateMatrixWorld();
    api.updatePointer(dt);
    if(_bp){const _n=performance.now();Tide.prof.add('r.pointer',_n-_bt);_bt=_n;}
    DAY3.rate(performance.now(),api.started && !api.paused && !G.over);
    R3.render();

    fpsAcc += dt; fpsN++;
    fpsT += dt;
    if (fpsT > 0.5){
      fpsShow = Math.round(fpsN / Math.max(0.001, fpsAcc));
      fpsAcc = 0; fpsN = 0; fpsT = 0;
      if (typeof UI3 !== 'undefined' && UI3.setFps) UI3.setFps(fpsShow);
    }
  }

  /* =========================================================
     接管主循环
     ========================================================= */
  const _reset = reset;
  const _update = update;

  reset = function(){
    window.CONTACT3?.clearLegacy();
    _reset();
    TIDE_JET_HAZARD.reset();
    DAY3.reset();
    FINISH3.reset();
    NEAR3.reset();
    // WX.reset 已由模拟层 reset 调用，与本局时钟同时重新开始。
    if (!api.booted) preBoot();
    api._wasInHole=false;
    api.afterReset();
  };

  update = function(dt){
    lastDt = Math.min(0.05, dt);
    if (!api.started || api.paused){
      if (api.booted) C3.update(lastDt);
      return;
    }
    if (G.over){ if (i3Busy()) i3Cancel(); return; }
    DAY3.advance(dt);
    _update(dt);
    if(!G.over && G.running)Comedy.update(dt);

    /* 交互键和原地停留共用一次钻洞动作。 */
    if (typeof G !== 'undefined'){
      if (G.inHole && !api._wasInHole){
        api._wasInHole = true;
        if (!i3Busy()) i3Play('hole', null, null);
      } else if (!G.inHole){
        api._wasInHole = false;
      }
    }
  };

  /* draw 原本不存在（2D 的 draw-main 不加载），这里定义 3D 版本 */
  function draw(){
    render();
  }

  popText = function(x, y, txt, color, size){
    if (typeof FX3 !== 'undefined' && FX3.text){
      try { FX3.text(w3x(x), w3z(y), txt, color, size || 1); } catch (e) {}
    }
  };

  /* 场景里可交互物的世界坐标 → 屏幕，供 UI 需要时用 */
  api.screenOfTarget = function(t){
    if (!t) return null;
    return t.ref ? projectAnchor(anchorOf(t)) :
      C3.screenOf(t.x,t.y,(G.floor===1 ? FLOOR1_Y : cityBaseY())+.4);
  };

  /* 转向平滑/锁定的观察口：验收脚本用它看模型实际转了多快，不用猜 */
  api.debugControls = function(){
    return {
      lockWanted: lockWanted,
      lockDenied: lockDenied,
      locked: isLocked(),
      visYaw: +ratVisYaw.toFixed(4),
      ang: +(num(rat && rat.ang, 0)).toFixed(4),
      modelYaw: (ratModel && ratModel.group && ratModel.group.rotation)
        ? +ratModel.group.rotation.y.toFixed(4) : null,
      keys: { w: !!keys.KeyW, a: !!keys.KeyA, s: !!keys.KeyS, d: !!keys.KeyD },
      turnCap: TURN_CAP
    };
  };

  api.debugBounds = function(){    const box = new THREE.Box3();
    const out = {};
    const put = (k, o, m) => {
      if (!m || !m.group) return;
      m.group.updateMatrixWorld(true);
      box.setFromObject(m.group);
      const c = box.getCenter(new THREE.Vector3());
      out[k] = {
        sim: [+(o.x/40).toFixed(2), +(o.y/40).toFixed(2)],
        group: [+m.group.position.x.toFixed(2), +m.group.position.z.toFixed(2)],
        center: [+c.x.toFixed(2), +c.z.toFixed(2)],
        offset: [+(c.x - o.x/40).toFixed(2), +(c.z - o.y/40).toFixed(2)],
        size: [+(box.max.x - box.min.x).toFixed(2), +(box.max.y - box.min.y).toFixed(2), +(box.max.z - box.min.z).toFixed(2)]
      };
    };
    if (ratModel) put('rat', rat, ratModel);
    for (const k of ['npcs','cats','cars','poops','items','owners']){
      for (const [o, m] of tracked[k]){ put(k, o, m); break; }
    }
    return out;
  };

  api.debugFurn = function(){
    return { f0: furn0 ? furn0.children.length : -1, f1: furn1 ? furn1.children.length : -1, street: streetGroup ? streetGroup.children.length : -1 };
  };

  api.debugAim = function(){
    return {
      hover: hover ? { kind: hover.kind, label: hover.label, x: hover.x, y: hover.y } : null,
      ring: highlightRing ? { v: highlightRing.visible, p: highlightRing.position.toArray(), s: +highlightRing.scale.x.toFixed(3) } : null,
      beam: highlightBeam ? { v: highlightBeam.visible, p: highlightBeam.position.toArray(), sy: +highlightBeam.scale.y.toFixed(3) } : null
    };
  };

  /* 焦点与冲击的观察口：验收脚本拿它判断「环 / 提示 / E」是不是同一个人 */
  api.focusState = function(){
    return {
      target: focusT ? { kind: focusT.kind, label: focusT.label, x: focusT.x, y: focusT.y } : null,
      spot: focusSpot ? { x: +(focusSpot.x / TILE).toFixed(3), z: +(focusSpot.y / TILE).toFixed(3) } : null,
      reach: focusReach,
      ring: highlightRing ? {
        visible: highlightRing.visible,
        p: highlightRing.position.toArray().map(v => +v.toFixed(3)),
        s: +highlightRing.scale.x.toFixed(3)
      } : null,
      beam: highlightBeam ? {
        visible: highlightBeam.visible,
        p: highlightBeam.position.toArray().map(v => +v.toFixed(3))
      } : null,
      prompt: promptText,
      hintBusy: i3Busy(),
      feed: feedLog.slice(-6)
    };
  };

  api.debugInteract = function(){
    const list = interactables().map(t => ({
      k: t.kind, label: t.label,
      d: +(dist(rat.x, rat.y, t.x, t.y) / TILE).toFixed(2),
      vis: visibleTarget(t),
      spot: (() => { const sp = targetSpot(t); return [+(sp.x/40).toFixed(1), +(sp.y/40).toFixed(1)]; })()
    })).sort((a, b) => a.d - b.d);
    return {
      top: list.slice(0, 5)
    };
  };

  api.debugTracked = function(){
    const out = {};
    for (const k in tracked){
      const arr = [];
      let i = 0;
      for (const [o, m] of tracked[k]){
        if (i++ >= 4) break;
        arr.push({
          o: { x: Math.round(o.x), y: Math.round(o.y) },
          pos: m.group ? m.group.position.toArray().map(v => +v.toFixed(2)) : null,
          vis: m.group ? m.group.visible : null,
          kids: m.group ? m.group.children.length : 0
        });
      }
      out[k] = { size: tracked[k].size, sample: arr };
    }
    return out;
  };

  api.state = function(){
    return {
      started: api.started, paused: api.paused, hero:api.hero, fps: fpsShow,
      drawCalls: R3.renderer.info.render.calls,
      interact: (typeof I3 !== 'undefined' && I3.state) ? I3.state() : null
    };
  };

  api.renderFrame = render;

  return api;
})();

/* 主循环最后调用 draw()，这里把 3D 渲染接上 */
function draw(){
  G3.renderFrame();
}
