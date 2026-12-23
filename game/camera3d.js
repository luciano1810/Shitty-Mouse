/* =========================================================
   camera3d —— 第三人称跟随镜头（近距离跟拍版）
   ---------------------------------------------------------
   · 默认机位：老鼠斜后上方，距离 3.1 格、俯角 0.46，FOV 55
     机位高约 1.55m，老鼠在 1280×800 画面里高约 80–90px
   · 鼠标转视角：左键锁定后直接转，右键拖拽也可用；滚轮 2.2–4.6 缩放
   · 静止不自动回正（默认）。只有设置里打开「自动回正」才会慢慢回到
     角色背后，且必须满足：站住、2.5s 没碰鼠标
   · 遮挡用 spring-arm：从角色头顶向理想机位打射线，命中就把机位收到
     墙前，而不是把镜头抬成俯视；贴得太死时再小幅抬角，避免镜头戳进墙
   · 墙每帧检测（InstancedMesh 共 2 个，约 0.1ms），街道/家具 8Hz 检测
   · 室内 / 阁楼用更近的机位（2.6 格）和略高俯角，避免顶到天花板
   ========================================================= */

const C3 = (function(){
  'use strict';

  const api = {};

  /* ---------- 可调设置（UI 直接读写 C3.settings 也能生效） ---------- */
  const DEF = { dist: 2.45, pitch: 0.42, fov: 55, sens: 1.0, invertY: false, autoCenter: false };
  const LIM = {
    dist: [1.40, 3.60],
    pitch: [0.20, 1.08],
    fov: [46, 66],
    sens: [0.4, 2.0]
  };
  // 实时视角允许适度仰视（负值 = 向上看，上限约 12.5°；配合 55° FOV 顶部可看到 40°），
  // 主角与脚下路面始终稳稳留在画面下方。设置页默认俯角仍使用 LIM.pitch。
  const VIEW_PITCH = [-0.22, 1.08];
  const CAM_KEY = 'sm3.cam';
  const settings = Object.assign({}, DEF);
  api.settings = settings;

  /* ---------- 内部状态 ---------- */
  let camera = null, dom = null;
  let yaw = Math.PI * 0.18;
  let pitch = DEF.pitch;
  let baseY = 0;
  let indoorMode = false;

  let dragging = false;
  let lastX = 0, lastY = 0;
  let lockLook = false;
  let lastUserT = -99;
  let camTime = 0;

  const pivot = new THREE.Vector3(50, 0.30, 50);   // 老鼠头顶，平滑后的目标点
  let arm = DEF.dist;          // 当前实际臂长
  let armTarget = DEF.dist;    // 本帧期望臂长（碰撞后）
  let lift = 0;                // 贴墙时额外抬角（0–0.45）
  let liftTarget = 0;
  let lastPitchEff = DEF.pitch;
  let lastHeight = 0;
  let stairReach = Infinity;
  let lastFbTop = 0, lastFbSafe = Infinity, lastFbKind = '';

  let occluders = [];
  let viewExtra = null;
  let cityOccluders = [];
  let camSolids = null;

  /* 新城的室内楼层不在 G.floor=1 上；把楼层基准高度接进来。 */
  function groundBaseY(){
    if(typeof TideSewer!=='undefined' && TideSewer.active())return TideSewer.height();
    if(TIDE_RUNAWAY.active())return TIDE_RUNAWAY.state().y;
    if(typeof G!=='undefined' && (G.pipe||G.fall))return (G.pipe||G.fall).height;
    if(typeof rat!=='undefined' && rat.stairway)return rat.stairway.y;
    let y = (typeof G !== 'undefined' && G.floor === 1 && typeof FLOOR1_Y !== 'undefined')
      ? FLOOR1_Y : 0;
    try {
      if (typeof CITYGAME !== 'undefined' && CITYGAME){
        if (CITYGAME.floorBaseY) y += CITYGAME.floorBaseY() || 0;
        if(G.inBuilding?.id==='sail-airport'&&G.inBuilding.level===1){
          y+=TIDE_T1.deck(rat.y/TILE-TIDE_SITE.terminal.y0,rat.x/TILE-TIDE_SITE.terminal.x0);
          y+=TIDE_AIRPORT.seatHeight();
        }else if(G.inBuilding?.id==='sail-airport'){
          y+=Luggage.lift()+TIDE_T1.arrivalsFloor(rat.x/TILE-TIDE_SITE.terminal.x0,rat.y/TILE-TIDE_SITE.terminal.y0);
        }
        if (typeof G !== 'undefined' && !G.inBuilding && CITYGAME.ratGroundY){
          y += CITYGAME.ratGroundY() || 0;
        }
      }
    } catch (e){}
    return y;
  }

  /* 跟随点偏移（米）：被抓演出时老鼠被叼到猫嘴边，模型离模拟坐标
     0.3m；直接把跟随点也移过去，画面才不会偏心。平时恒为 0。 */
  let targetOffX = 0, targetOffZ = 0;

  let propAge = 99;
  let propSafe = Infinity;
  let propNear = 999;
  let propCasts = 0;
  let propBlocked = false;

  /* 冲击 kick
     ---------------------------------------------------------
     瞬时冲量用衰减包络，不用逐帧随机噪声（那会像抽搐）。
     包络 = (剩余/总时长)^2，位移沿镜头右/上，另带少量滚转与 FOV 脉动。
     G.shake 仍留给模拟层的大事件，两者同帧相叠也收得住。 */
  let kickAmp = 0, kickT = 0, kickDur = 0.2;

  const PROBE_GAP = 0.125;      // 街道 / 家具 8Hz
  const CAM_RADIUS = 0.20;      // 镜头球半径：射线命中点再留这么多
  const MIN_ARM = 0.16;         // 被墙夹住时允许贴到极近（总比穿墙好）
  const PULL_RATE = 34;         // 收近：约 30ms 到位
  const PUSH_RATE = 4.5;        // 放远：约 0.7s 恢复
  const LIFT_RATE = 12;         // 常规抬角
  const LIFT_FAST = 24;         // 急贴墙时高速平滑抬角（避免 1 帧硬切）
  const DROP_RATE = 3.8;        // 落角柔和

  /* ---------- 家具高度表（格） ----------
     相机贴得太近时会钻进“前面敞开的货架”里：货架没有前板，中心射线
     打不到，但相机已经站在货架内部，近平面就切出货架内部的板子。
     这里用 MAP[floor].objs 的格子矩形 + 高度做一次廉价 AABB 检查，
     把相机收到货架前面；收不下再抬到货架顶上。
     只列会挡到镜头的高家具；床/桌/矮柜低于镜头，不列。 */
  const FURN_H = {
    shelf: 1.72, bookshelf: 2.05, wardrobe: 2.06, fridge: 1.90,
    cabinet: 1.90, hood: 1.85, escalator: 2.70,
    freezer: 1.08, counter2: 1.02, counter: 1.02,
    bin: 0.98, dumpster: 1.25, planter: 1.05, hedge: 1.30,
    cart: 0.98, container: 1.10, crate: 0.82, junk: 0.82,
    atticChest: 0.78, trunk: 0.78
  };

  const _ray = new THREE.Raycaster();
  const _from = new THREE.Vector3();
  const _to = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const followEye = new THREE.Vector3(), followPivot = new THREE.Vector3();
  const _fbox = new THREE.Box3();
  const _fentry = new THREE.Vector3();
  const _wallBuf = [];
  const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const _ndc = new THREE.Vector2();
  const _hit = new THREE.Vector3();

  function cl(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function nv(v, d){ v = +v; return isFinite(v) ? v : d; }

  function damp(cur, target, rate, dt){
    if (typeof RIG !== 'undefined' && RIG && RIG.damp) return RIG.damp(cur, target, rate, dt);
    return cur + (target - cur) * (1 - Math.exp(-rate * dt));
  }

  function lerpAngle(a, b, t){
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function migrateDist(src){
    if (!src || src.v >= 4 || src.pitch === undefined) return src?.dist;
    const d = nv(src.dist, DEF.dist);
    return (Math.abs(d - 3.10) < 0.02 || Math.abs(d - 2.25) < 0.02 || Math.abs(d - 1.65) < 0.02 || d >= 4.5) ? DEF.dist : d;
  }

  function sanitize(src){
    src = src || {};
    return {
      dist: cl(nv(migrateDist(src), DEF.dist), LIM.dist[0], LIM.dist[1]),
      pitch: cl(nv(src.pitch, DEF.pitch), LIM.pitch[0], LIM.pitch[1]),
      fov: cl(nv(src.fov, DEF.fov), LIM.fov[0], LIM.fov[1]),
      sens: cl(nv(src.sens, DEF.sens), LIM.sens[0], LIM.sens[1]),
      invertY: !!src.invertY,
      autoCenter: !!src.autoCenter
    };
  }

  function loadSettings(){
    let raw = null;
    try { raw = localStorage.getItem(CAM_KEY); } catch (e) {}
    if (!raw) return;
    try {
      const o = JSON.parse(raw);
      const s = sanitize(o);
      settings.dist = s.dist;
      settings.pitch = s.pitch;
      settings.fov = s.fov;
      settings.sens = s.sens;
      settings.invertY = s.invertY;
      settings.autoCenter = s.autoCenter;
      pitch = s.pitch;
      if (!o.v || o.v < 4) saveSettings();
    } catch (e) {}
  }

  function saveSettings(){
    try {
      localStorage.setItem(CAM_KEY, JSON.stringify({
        v: 4,
        dist: settings.dist,
        pitch: settings.pitch,
        fov: settings.fov,
        sens: settings.sens,
        invertY: settings.invertY,
        autoCenter: settings.autoCenter
      }));
    } catch (e) {}
  }

  function applyFov(offset){
    if (!camera) return;
    const target = settings.fov + (Number.isFinite(offset) ? offset : 0);
    if (Math.abs(camera.fov - target) > 0.01){
      camera.fov = target;
      camera.updateProjectionMatrix();
    }
  }

  /* =========================================================
     可见性过滤：Raycaster 不会跳过 invisible，自己判断祖先链
     ========================================================= */
  function visibleChain(o){
    for (let p = o; p; p = p.parent) if (p.visible === false) return false;
    return true;
  }

  function flattenMeshes(nodes){
    const out = [];
    const walk = (o) => {
      if (!o || o.visible === false) return;
      if (o.isMesh && visibleChain(o)) out.push(o);
      const kids = o.children;
      if (kids) for (let i = 0; i < kids.length; i++) walk(kids[i]);
    };
    for (const node of nodes) walk(node);
    return out;
  }

  /* 墙体：城市场景的 InstancedMesh，每帧检测都很便宜 */
  function wallMeshes(){
    _wallBuf.length = 0;
    try {
      if (typeof W3 !== 'undefined'){
        if(G.floor===1 && W3.atticWall && visibleChain(W3.atticWall)){
          _wallBuf.push(W3.atticWall);return _wallBuf;
        }
        if (W3.wall && W3.wall.visible !== false && visibleChain(W3.wall)) _wallBuf.push(W3.wall);
        if (W3.houseWall && W3.houseWall.visible !== false && visibleChain(W3.houseWall)) _wallBuf.push(W3.houseWall);
      }
    } catch (e) {}
    return _wallBuf;
  }

  /* 当前层和跨层视线经常引用同一组家具。只在遮挡组变更时展开，每组查一次。 */
  function camMeshes(){
    if (!camSolids){
      const groups = new Set([...occluders, ...cityOccluders, ...(viewExtra || [])]);
      camSolids = flattenMeshes(groups);
    }
    return camSolids;
  }

  /* =========================================================
     碰撞与机位
     ========================================================= */
  function orbitPos(p, a, out){
    const elev = Math.max(0, p);
    const cp = Math.cos(elev), sp = Math.sin(elev);
    const lowFloor = baseY + Math.max(0.11, (typeof HERO3 !== 'undefined' ? HERO3.active.eye : 0.18) * 0.65);
    const y = p < 0
      ? Math.max(lowFloor, pivot.y + Math.sin(p) * Math.min(a, 0.45))
      : pivot.y + sp * a;
    const dist = p < 0 ? a * (1 - 0.16 * cl(-p / -VIEW_PITCH[0], 0, 1)) : a;
    out.set(
      pivot.x + Math.sin(yaw) * cp * dist,
      y,
      pivot.z + Math.cos(yaw) * cp * dist
    );
    return out;
  }

  /* 从 pivot 打到 to：返回安全臂长（命中点前留 CAM_RADIUS） */
  function castSafe(from, to, meshes){
    if (!meshes.length) return Infinity;
    _dir.copy(to).sub(from);
    const len = _dir.length();
    if (len < 0.02) return 0;
    _dir.multiplyScalar(1 / len);
    _ray.set(from, _dir);
    _ray.near = 0.02;
    _ray.far = len;
    const hits = _ray.intersectObjects(meshes, false);
    for (let i = 0; i < hits.length; i++){
      const d = hits[i].distance;
      if (d > 0.04) return Math.max(0.02, d - CAM_RADIUS);
    }
    return Infinity;
  }

  // 近平面按实际宽度留出余量，局部坐标只扣楼层基准，不减掉人行道高度。
  function lensRadius(){
    const half=camera.near*Math.tan(camera.fov*Math.PI/360);
    return cl(Math.hypot(half,half*camera.aspect)+.014,.05,.115);
  }
  function contactFraction(from,to){
    if(typeof TIDE_FERRY!=='undefined'&&TIDE_FERRY.riding())
      return TIDE_FERRY.cameraFraction(from,to,lensRadius());
    return window.CONTACT3?.ready
      ? CONTACT3.cameraFraction(from,to,(G.inBuilding||G.floor===1)?baseY:0,lensRadius()) : 1;
  }
  function safeOrbit(from,to,walls){
    // 有碰撞分区时，墙体已经通过相同尺寸的局部查询覆盖，无需再遍历整城实例。
    const d=window.CONTACT3?.ready?Infinity:castSafe(from,to,walls),f=contactFraction(from,to);
    return f<1?Math.min(d,from.distanceTo(to)*f):d;
  }

  function basePitch(){
    const bias = indoorMode && pitch > 0 ? 0.07 * cl(pitch / 0.25, 0, 1) : 0;
    return cl(pitch + bias, VIEW_PITCH[0], 1.14);
  }

  function baseDist(){
    const d = cl(nv(settings.dist, DEF.dist), LIM.dist[0], LIM.dist[1]);
    return indoorMode ? cl(d * 0.88, 1.30, 3.2) : d;
  }

  /* ---------- 家具 AABB 检查（每帧，成本只有几十次矩形比较） ----------
     返回 { top: 相机所在位置最高的家具, safe: 视线进入家具前的最长臂长 }。
     货架/书架这类“前面敞开”的家具，中心射线可能一路打空；但相机一旦
     站进它的矩形里，近平面就会切出货架内部的板子，看起来就是“墙透视”。
     这里只看相机 XZ 已经落在（或贴近）哪个家具矩形里，再用射线求进入点。 */
  function furnitureBlock(from, to){
    const res = { top: 0, safe: Infinity, kind: '' };
    if (typeof MAP === 'undefined' || typeof G === 'undefined' || rat.deck ||
        (typeof BAYRAIL!=='undefined' && BAYRAIL.active())) return res;
    const floor = G.floor || 0;
    const list = (MAP[floor] && MAP[floor].objs) || [];
    if (!list.length) return res;

    const fy = baseY;
    const margin = 0.30;
    _dir.copy(to).sub(from);
    const len = _dir.length();
    if (len < 0.05) return res;
    _dir.multiplyScalar(1 / len);

    const sx0 = Math.min(from.x, to.x) - margin, sx1 = Math.max(from.x, to.x) + margin;
    const sz0 = Math.min(from.z, to.z) - margin, sz1 = Math.max(from.z, to.z) + margin;

    for (let i = 0; i < list.length; i++){
      const o = list[i];
      if (!o || o.solid === false || (window.CONTACT3 && !CONTACT3.active(o))) continue;
      const rect=window.CONTACT3?.bounds(o);
      const h = FURN_H[o.kind] && (rect?.high||FURN_H[o.kind]);
      if (!h) continue;

      const x0=rect?.x0??(Number(o.x)||0),z0=rect?.z0??(Number(o.y)||0);
      const x1=rect?.x1??(x0+(Number(o.w)||1)),z1=rect?.z1??(z0+(Number(o.h)||1));
      /* 只做粗略的线段包围盒排除，真正判断交给下面的 ray-box：
         相机在理想臂长上可能已经穿到货架另一侧，不能只看端点。 */
      if (x1 + 0.10 < sx0 || x0 - 0.10 > sx1 ||
          z1 + 0.10 < sz0 || z0 - 0.10 > sz1) continue;

      const yTop = fy + h;
      if (to.y > yTop + 0.24) continue;      // 相机已在家具顶上，不挡

      _fbox.min.set(x0 - 0.10, fy - 0.30, z0 - 0.10);
      _fbox.max.set(x1 + 0.10, yTop + 0.10, z1 + 0.10);
      _ray.set(from, _dir);
      _ray.near = 0.02;
      _ray.far = len;
      const hit = _ray.ray.intersectBox(_fbox, _fentry);
      if (!hit) continue;
      const d = _fentry.distanceTo(from);
      if (d <= 0.05 || d >= len) continue;

      if (h > res.top){ res.top = h; res.kind = o.kind; }
      res.safe = Math.min(res.safe, Math.max(0.12, d - 0.12));
    }
    return res;
  }

  /* 8Hz：街道 / 家具遮挡，顺便记录命中距离给 debug */
  function probeProps(){
    propAge = 0;
    propCasts = 0;
    propSafe = Infinity;
    propNear = 999;
    propBlocked = false;

    if (window.CONTACT3?.ready){
      orbitPos(basePitch() + lift, baseDist(), _to);
      _from.copy(pivot);
      propCasts = 1;
      const len = _from.distanceTo(_to), f = contactFraction(_from, _to);
      if (f < 1){
        propNear = len * f;
        propSafe = Math.max(0.02, propNear - CAM_RADIUS);
        propBlocked = propSafe < len - 0.15;
      }
      return;
    }

    const list = camMeshes();
    if (!list.length) return;

    orbitPos(basePitch() + lift, baseDist(), _to);
    _from.copy(pivot);
    propCasts++;
    const safe = castSafe(_from, _to, list);
    propSafe = safe;
    const len = _from.distanceTo(_to);
    if (isFinite(safe)){
      propNear = safe + CAM_RADIUS;
      propBlocked = safe < len - 0.15;
    }
  }

  /* 12 个方向挑一个放得下镜头的出生朝向，并略微偏向“角色背后” */
  function pickSpawnYaw(){
    const a = (typeof rat !== 'undefined' && isFinite(rat.ang)) ? rat.ang : -Math.PI / 2;
    const behind = Math.atan2(-Math.cos(a), -Math.sin(a));
    const walls = wallMeshes();
    if (!walls.length) return isFinite(behind) ? behind : Math.PI * 0.18;

    const d0 = baseDist();
    const p0 = basePitch();
    let best = behind, bestScore = -1e9;
    for (let i = 0; i < 12; i++){
      const y = i / 12 * Math.PI * 2;
      let diff = (y - behind) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;

      const cp = Math.cos(p0), sp = Math.sin(p0);
      _to.set(
        pivot.x + Math.sin(y) * cp * d0,
        pivot.y + sp * d0,
        pivot.z + Math.cos(y) * cp * d0
      );
      _from.copy(pivot);
      const safe = safeOrbit(_from, _to, walls);
      const room = isFinite(safe) ? safe : d0;
      const score = Math.min(room, d0) - Math.abs(diff) * 0.55;
      if (score > bestScore){ bestScore = score; best = y; }
    }
    return isFinite(best) ? best : behind;
  }

  /* =========================================================
     初始化
     ========================================================= */
  api.init = function(cam, canvas){
    camera = cam;
    dom = canvas;
    _ray.far = 40;
    loadSettings();
    applyFov();
    api.reset();

    dom.addEventListener('contextmenu', e => e.preventDefault());

    dom.addEventListener('pointerdown', e => {
      if (e.button === 2 || e.button === 1){
        dragging = true;
        lastX = e.clientX; lastY = e.clientY;
        api.touchDrag = e.pointerType === 'touch';
        try { dom.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      }
    });

    const endDrag = e => {
      if (!dragging) return;
      dragging = false;
      try { dom.releasePointerCapture(e.pointerId); } catch (err) {}
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);

    dom.addEventListener('pointermove', e => {
      /* 指针锁定：视角 1:1 跟手，灵敏度由 settings.sens 缩放 */
      if (lockLook && document.pointerLockElement === dom){
        const mx = nv(e.movementX, 0), my = nv(e.movementY, 0);
        if (mx || my){
          const s = cl(nv(settings.sens, 1), LIM.sens[0], LIM.sens[1]);
          yaw -= mx * 0.0036 * s;
          pitch = cl(pitch + my * 0.0028 * s * (settings.invertY ? -1 : 1), VIEW_PITCH[0], VIEW_PITCH[1]);
          lastUserT = camTime;
        }
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      const s = cl(nv(settings.sens, 1), LIM.sens[0], LIM.sens[1]);
      yaw -= dx * 0.0055 * s;
      pitch = cl(pitch + dy * 0.0040 * s * (settings.invertY ? -1 : 1), VIEW_PITCH[0], VIEW_PITCH[1]);
      lastUserT = camTime;
    });

    dom.addEventListener('wheel', e => {
      const step = (e.deltaMode === 1 ? 0.12 : e.deltaMode === 2 ? 0.5 : 0.0022);
      settings.dist = cl(settings.dist + e.deltaY * step, LIM.dist[0], LIM.dist[1]);
      saveSettings();
      e.preventDefault();
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      lockLook = document.pointerLockElement === dom;
      if (lockLook) lastUserT = camTime;
    });

    /* 注意：不再用双击切换 pointer lock。左键点击由 game3d 请求锁定，
       Esc 由 game3d 暂停并释放；这里只负责右键拖拽。 */
  };

  /* =========================================================
     换局 / 换层
     ========================================================= */
  api.reset = function(){
    stairReach = Infinity;
    pitch = cl(nv(settings.pitch, DEF.pitch), LIM.pitch[0], LIM.pitch[1]);

    const bx = (typeof rat !== 'undefined') ? w3x(rat.x) : 50;
    const bz = (typeof rat !== 'undefined') ? w3z(rat.y) : 50;
    baseY = groundBaseY();
    pivot.set(bx, baseY + HERO3.active.eye, bz);

    yaw = pickSpawnYaw();
    // 老宅客厅出生时镜头固定落于主角正后方，平视正前方的客厅电视
    if (typeof G !== 'undefined' && G.floor === 0 && !G.inBuilding &&
        typeof HX === 'function' && typeof HY === 'function' && typeof rat !== 'undefined' &&
        Math.abs(rat.x / TILE - HX(20.0)) < 1.2 && Math.abs(rat.y / TILE - HY(12.2)) < 1.2){
      yaw = 0;
      pitch = cl(Math.min(pitch, 0.24), VIEW_PITCH[0], VIEW_PITCH[1]);
    }

    arm = baseDist();
    armTarget = arm;
    lift = 0;
    liftTarget = 0;
    lastPitchEff = basePitch();
    lastHeight = 0;

    propAge = 99;
    propSafe = Infinity;
    propNear = 999;
    propCasts = 0;
    propBlocked = false;
    camSolids = null;
    lastUserT = -99;
    camTime = 0;
  };

  function normalOrbit(dt,under,cap,hero,d0,p0){
    const walls = wallMeshes();

    orbitPos(p0, d0, _to);
    _from.copy(pivot);
    let safe0 = safeOrbit(_from, _to, walls);
    const fb0 = furnitureBlock(_from, _to);

    /* 贴墙：先抬高俯角，让镜头从墙上方看下来，而不是硬缩到老鼠身体里。
       从默认俯角往上扫 0.11rad 一步，直到视线能放下 1.15m 的臂长。
       只有墙检测（InstancedMesh ×2，约 0.1ms/条），扫满 8 步也不贵。 */
    let pWant = p0, safeWant = safe0;
    if (!under && safe0 < 1.15){
      let p = p0;
      for (let i = 0; i < 8; i++){
        p = Math.min(1.34, p + 0.11);
        orbitPos(p, d0, _to);
        _from.copy(pivot);
        safeWant = safeOrbit(_from, _to, walls);
        pWant = p;
        if (!isFinite(safeWant) || safeWant >= 1.15 || p >= 1.339) break;
      }
    }
    liftTarget = cl(pWant - p0, 0, 1.12);

    /* 室内家具：衣柜/冰箱这类高家具挡住时，把机位抬到 2.05m 以上，
       从家具顶上绕过去。只在室内启用；街上的雨棚/树冠仍交给 spring-arm。 */
    if (!under && indoorMode && isFinite(propSafe) && propSafe < 1.15){
      const need = (baseY + 2.06 - pivot.y) / Math.max(0.7, d0);
      if (need > 0 && need < 1){
        const pProp = Math.asin(cl(need, 0, 1));
        liftTarget = Math.max(liftTarget, cl(pProp - p0, 0, 1.12));
      }
    }

    /* 货架/衣柜这类“前面敞开”的家具：不能只把镜头抬到家具顶上——
       抬到顶上时相机往往已经越过货架，视线仍被货架背板挡住。
       近距离（<0.75m）改成“高位近拍”：俯角抬到 1.28，臂长按
       货架前缘反算，让相机停在货架前面、从上方看老鼠。 */
    let furnArm = 0;
    const furnCornered = !under && fb0.top > 0 && fb0.safe < 0.90;
    if (furnCornered){
      /* 货架离得很近：相机不能停在货架背后（视线被背板挡），
         也不能缩到老鼠身体里。改成“高位近拍”——水平位置留在
         货架前缘之前，高度抬到 2.35m，几乎从头顶往下看。
         这样老鼠完整可见，货架内部不会切进画面。 */
      const horiz = cl(fb0.safe - 0.12, 0.12, 0.50);
      const vert = Math.max(1.55, baseY + 2.35 - pivot.y);
      const pOver = Math.atan2(vert, horiz);
      liftTarget = Math.max(liftTarget, cl(pOver - p0, 0, 1.02));
      furnArm = Math.hypot(horiz, vert);
    }

    /* 贴得极死时加快抬角阻尼，避免 1 帧硬切跳屏；防穿墙仍由高速收近和末帧视线校正兜底。 */
    const severe = (isFinite(safe0) && safe0 < 1.0) ||
                   (indoorMode && isFinite(propSafe) && propSafe < 1.0) ||
                   (fb0.top > 0 && fb0.safe < 1.0) ||
                   furnCornered;
    lift = damp(lift, liftTarget, liftTarget > lift ? (severe ? LIFT_FAST : LIFT_RATE) : DROP_RATE, dt);
    if (liftTarget === 0 && lift < 0.002) lift = 0;

    const pEff = under?p0:cl(p0 + lift, VIEW_PITCH[0], 1.52);

    /* 有空间碰撞网格时每帧探测（单次局部查询，消除 8Hz 阶梯抽动）；旧网格兜底保留 8Hz */
    propAge += dt;
    if(under){propSafe=Infinity;propAge=PROBE_GAP;}
    else if (window.CONTACT3?.ready || propAge >= PROBE_GAP) probeProps();

    /* ---- 用当前抬角算最终机位 ---- */
    orbitPos(pEff, d0, _to);
    _from.copy(pivot);
    // 俯角没变时两次探测的起终点完全相同。
    const safeWall = pEff === p0 ? safe0 : safeOrbit(_from, _to, walls);
    const fb = pEff === p0 ? fb0 : furnitureBlock(_from, _to);
    lastFbTop = fb.top; lastFbSafe = fb.safe; lastFbKind = fb.kind;
    armTarget = d0;
    if (isFinite(safeWall)) armTarget = Math.min(armTarget, safeWall);
    if (fb.top > 0 && isFinite(fb.safe)) armTarget = Math.min(armTarget, fb.safe);
    /* 货架很近：不管是“高位近拍”还是普通收近，都必须把水平位置
       留在货架前缘之前，否则会越到货架背后、视线被背板挡住。 */
    if (furnArm > 0) armTarget = Math.min(armTarget, furnArm);
    if (fb0.top > 0 && fb0.safe < 1.2){
      const horiz = Math.max(0.26, fb0.safe - 0.10);
      const maxArm = Math.max(0.85, horiz / Math.max(0.12, Math.cos(pEff)));
      armTarget = Math.min(armTarget, maxArm);
    }
    /* 室内抬到家具顶上以后，旧的低位家具命中不再限制臂长；
       下一次 8Hz 检测会重新确认头顶是空的。 */
    const yAtD0 = pivot.y + Math.sin(pEff) * d0;
    const overFurniture = indoorMode && yAtD0 > baseY + 2.0;
    if (!overFurniture && isFinite(propSafe)) armTarget = Math.min(armTarget, propSafe);
    armTarget = cl(armTarget, MIN_ARM, d0);

    /* 收近要快（防穿墙），放远要慢（不抽动）；全程平滑过渡不硬切 */
    if (armTarget < arm){
      arm = damp(arm, armTarget, PULL_RATE, dt);
      if (arm < MIN_ARM) arm = MIN_ARM;
    } else {
      arm = damp(arm, armTarget, PUSH_RATE, dt);
      if (arm > armTarget) arm = armTarget;
    }

    /* 最终机位。室内夹一下高度，别顶穿天花板；仰视时允许贴近地面 */
    orbitPos(pEff, arm, _pos);
    const lowFloor = baseY + Math.max(0.11, hero.eye * 0.65);
    if(under){
      _pos.y=cl(_pos.y,baseY+.108,baseY+cap-lensRadius()-.012);
    }else if (indoorMode){
      const top = baseY + 2.50;
      const bottom = lowFloor + (baseY + 0.34 - lowFloor) * cl(pEff / 0.20, 0, 1);
      if (_pos.y > top) _pos.y = top;
      if (_pos.y < bottom) _pos.y = bottom;
    } else if (_pos.y < lowFloor){
      _pos.y = lowFloor;
    }

    lastPitchEff = pEff;
    lastHeight = _pos.y - baseY;
  }

  // u 沿梯段，v 横跨梯段。楼梯口敞开，只有侧墙、平台尽头和中间扶手需要截断视线。
  // 和普通跟拍共用 yaw，缩放、俯仰仍由玩家控制。
  function stairOrbit(passage,dt,d0,p0){
    const {s,u,v,gap=0}=passage;
    const split=s.center!=null,ux=Math.sin(yaw),uz=Math.cos(yaw);
    const alongX=s.alongX || s.mall;
    const local=yaw-(s.azimuth||0);
    const du=(alongX?Math.sin(local):uz)*(split?-1:1),dv=alongX?Math.cos(local):ux;
    const pad=lensRadius()+.02;
    const side=split?s.lane:s.mall && u>=s.run?s.span:s.side;
    const end=split?s.depth:s.mall?s.run+s.deck:Math.max(u,s.run)+1.1;
    const dist=cl(d0*.74,1.45,2.4),angle=cl(p0+.2,.56,1.22);
    const rise=cl(dist*Math.sin(angle),1.02,1.84);
    let reach=dist*Math.cos(angle);
    if(du>.0001)reach=Math.min(reach,(end-u-pad)/du);
    if(du<-.0001)reach=Math.min(reach,(Math.min(0,u)-1.1+pad-u)/du);
    if(Math.abs(dv)>.0001)reach=Math.min(reach,(Math.sign(dv)*(side-pad)-v)/dv);

    // 斜看转角时，以视线经过扶手的位置为准。人在平台上也不能从栏杆后面穿回梯段。
    if(split){
      const bar=s.center+pad,turn=s.run+pad;
      if(v*dv<0){
        const t=(Math.abs(v)-bar)/Math.abs(dv);
        if(t>=0 && u+du*t<turn)reach=Math.min(reach,t);
      }
      if(u>=turn && du<-.0001){
        const t=(turn-u)/du;
        const gap=Math.abs(v+dv*t)-bar;
        // 横穿平台前就开始收近，避免看向扶手端点时突然变成垂直俯视。
        reach=Math.min(reach,t+Math.max(0,gap)*2.5);
      }
    }else if(s.mall && u>=s.run && du<0){
      const t=(u-s.run)/-du;
      if(Math.abs(v+dv*t)>s.side-pad)reach=Math.min(reach,t);
    }

    // 下楼时镜头在上坡一侧，要越过踏步鼻口；反向则要留在上一层梯板以下。
    // 先扣除平台上的平走距离，再按实际坡度限制水平臂长。
    const flat=Math.max(0,-u,u-s.run);
    const lane=u>s.run && du<0?v+dv*flat/-du:v;
    const grade=split?(lane<0?1:-1)*s.rise*.5/s.run:s.rise/s.run;
    const slope=du*grade;
    if(slope>.001)reach=Math.min(reach,(rise*.65+flat*Math.abs(grade))/slope);
    if(slope<-.001 && !s.mall){
      const ceiling=split?s.rise-.28:W3.ceilingAt(s.x,s.z,0)-.16;
      const clearance=ceiling-(pivot.y-baseY)-rise;
      let limit=(clearance+flat*Math.abs(grade))/-slope;
      // 木梯上方是贯通的楼板洞口。镜头移进洞口后便可以继续拉远。
      if(!split)limit=Math.max(limit,(u-pad)/-du);
      reach=Math.min(reach,limit);
    }
    reach=Math.max(.01,reach);
    // 让开扶手或走上平台后逐渐拉远，收近时也走高速阻尼（末帧 contactFraction 兜底防穿墙）。
    stairReach=!isFinite(stairReach)?reach:damp(stairReach,reach,reach<stairReach?26:10,dt);
    const k=cl(Math.min(1-gap/1.2,(side+.15-Math.abs(v))/.23),0,1);
    const mix=passage.gap!=null?k*k*(3-2*k):1;
    _to.set(pivot.x+ux*stairReach,pivot.y+rise,pivot.z+uz*stairReach);
    camera.position.lerp(_to,mix);
  }

  /* =========================================================
     每帧
     ========================================================= */
  api.update = function(dt){
    if (!camera) return;
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    camTime += dt;

    baseY = groundBaseY();

    const tx = ((typeof rat !== 'undefined') ? w3x(rat.x) : pivot.x) + targetOffX;
    const tz = ((typeof rat !== 'undefined') ? w3z(rat.y) : pivot.z) + targetOffZ;
    const inSewer = typeof TideSewer !== 'undefined' && TideSewer.active();
    const passage=inSewer?null:G.inBuilding?CITYGAME.passageView(tx,tz):
      rat.siteY!=null?SITE3.stairView(tx,tz):OLDSTAIRS3.view(tx,tz);
    if(!passage?.s)stairReach=Infinity;
    const atSteps=passage?.s && (passage.gap??0)<=.16;
    const cap=inSewer||atSteps||G.inPipe||G.fall?Infinity:window.CONTACT3?.clearance(tx,tz)??Infinity;
    const under=Number.isFinite(cap);
    const hero=HERO3.active;
    // 踏面高于模拟用的连续斜坡，尤其是短梯的第一级。
    const stepLift=passage?.s?.count || passage?.s?.steps ? .085*cl(1-(passage.gap||0)/.55,0,1):0;
    const jumpRatio=(typeof rat!=='undefined' && rat.onCar) ? .94 : .62;
    const rawJump=(typeof rat!=='undefined' && rat.jumpY>0) ? (rat.deck?.roof?rat.jumpY:Math.min(rat.jumpY*jumpRatio,3.2)) : 0;
    const jumpFollow=under ? Math.min(rawJump,Math.max(0,cap-hero.body.height-.15)) : rawJump;
    const ty=baseY+(under?hero.body.height*.585:hero.eye+stepLift)+jumpFollow;

    /* 位置跟随：转镜头时不晕，走起来跟得住；楼梯上加快阻尼，只在真正瞬移时硬切 */
    const kXZ = 1 - Math.exp(-(atSteps ? 32 : 26) * dt);
    const kY = 1 - Math.exp(-(atSteps ? 26 : 18) * dt);
    pivot.x += (tx - pivot.x) * kXZ;
    pivot.z += (tz - pivot.z) * kXZ;
    pivot.y += (ty - pivot.y) * kY;
    if(under)pivot.y=Math.min(pivot.y,baseY+cap-lensRadius()-.043);
    if(Math.hypot(tx-pivot.x,tz-pivot.z)>2.2 || Math.abs(pivot.y-ty)>1.8)pivot.set(tx,ty,tz);
    else if(passage && !passage.s)pivot.lerp(_to.set(tx,ty,tz),passage.blend);

    const sp = (typeof rat !== 'undefined') ? Math.hypot(rat.vx || 0, rat.vy || 0) : 0;

    /* 自动回正：默认关闭。开启后也必须站住 + 2.5s 没碰鼠标才动 */
    if (settings.autoCenter && !dragging && sp < 20 && camTime - lastUserT > 2.5){
      const a = (typeof rat !== 'undefined' && isFinite(rat.ang)) ? rat.ang : 0;
      const want = Math.atan2(-Math.cos(a), -Math.sin(a));
      if (isFinite(want)) yaw = lerpAngle(yaw, want, 1 - Math.exp(-0.9 * dt));
    }

    /* ---- 先按“不抬角”的机位算一次墙：决定要不要抬 ---- */
    // 钻进低矮物体下方时减小仰角，车轮、桌腿仍要截断镜头。
    const d0=under?Math.min(baseDist(),1.74):baseDist();
    const p0=under?cl(Math.asin(cl((baseY+cap-lensRadius()-.027-pivot.y)/d0,0,1)),.016,.255):basePitch();
    if (inSewer && TideSewer.clampCamera){
      lift = liftTarget = 0;
      propSafe = Infinity; propAge = PROBE_GAP; propBlocked = false;
      const seArm = TideSewer.clampCamera(pivot, _pos, yaw, cl(d0, 1.8, 3.0), cl(p0, 0.22, 0.58));
      arm = armTarget = seArm;
      // 清除轨道视角留下的仰角，避免抬头时把地下主角挤出画面。
      lastHeight = _pos.y-baseY;
      lastPitchEff = Math.atan2(_pos.y-pivot.y,Math.hypot(_pos.x-pivot.x,_pos.z-pivot.z));
    } else if(passage?.s && passage.gap==null){
      // 不把脚下这一跑当作普通家具，也不把它的遮挡记录带到出口。
      lift=liftTarget=0;
      propSafe=Infinity;propAge=PROBE_GAP;propBlocked=false;
      _pos.copy(pivot);
    }else normalOrbit(dt,under,cap,hero,d0,p0);

    /* 屏幕震动（多频冲击抖动 + 轻微滚动回弹，尊重减弱动效设置） */
    const calm = !!(typeof Tide !== 'undefined' && Tide.reducedMotion);
    const shake = (!calm && typeof G !== 'undefined' && isFinite(G.shake)) ? G.shake : 0;
    const trauma = shake > 0 ? Math.min(2.2, shake) : 0;
    const n1 = Math.sin(camTime * 67.0) + 0.55 * Math.sin(camTime * 113.0 + 1.3);
    const n2 = Math.cos(camTime * 79.3) + 0.50 * Math.cos(camTime * 137.0 + 2.1);
    const sRight = trauma ? n1 * trauma * 0.028 : 0;
    const sy = trauma ? n2 * trauma * 0.024 : 0;
    const sRoll = trauma ? Math.sin(camTime * 53.0 + 0.7) * Math.min(1.4, trauma) * 0.0085 : 0;

    /* 冲击 kick：衰减包络，收得住 */
    let kx = 0, ky = 0, kRoll = sRoll, kFov = trauma * 0.85;
    if (kickT > 0){
      kickT = Math.max(0, kickT - dt);
      if (!calm){
        const u = kickT / Math.max(0.001, kickDur);
        const env = u * u * kickAmp;
        const ph = camTime * 52;
        kx = (Math.sin(ph) + 0.45 * Math.cos(ph * 1.9)) * env * 0.042;
        ky = (Math.cos(ph * 1.37) + 0.35 * Math.sin(ph * 2.1)) * env * 0.032;
        kRoll += Math.sin(ph * 0.83) * env * 0.011;
        kFov += env * 2.4;
      }
      if (kickT <= 0) kickAmp = 0;
    }
    const kRightX = Math.cos(yaw), kRightZ = -Math.sin(yaw);

    camera.position.set(_pos.x + kRightX * (sRight + kx), _pos.y + sy + ky, _pos.z + kRightZ * (sRight + kx));
    if (typeof TideSewer !== 'undefined' && TideSewer.active()) {
      camera.position.y = Math.min(camera.position.y, baseY + 2.95);
    }
    if(passage?.s && !under){
      stairOrbit(passage,dt,d0,p0);
    }else if(passage && !passage.s){
      // 有足够门缝才允许镜头沿玩家原来的朝向穿过门洞。扇叶收拢时，
      // 机位先退到门线内，全程沿用同一方位，不在跨门槛的一帧切换视角。
      const {left,right,rear,front,above,opening,blend}=passage;
      const ux=Math.sin(yaw),uz=Math.cos(yaw),pad=lensRadius()+.025;
      const room=(p,d,lo,hi)=>Math.abs(d)<.00001?Infinity:((d>0?hi-pad:lo+pad)-p)/d;
      let through=0;
      if(uz>.01 && opening>pad){
        const cross=tx+ux*Math.max(0,(front-tz)/uz);
        const space=opening-Math.abs(cross-(left+right)*.5)-pad-.074*Math.abs(ux/uz);
        through=cl(space/.24,0,1);
      }
      const length=Math.max(.009,Math.min(above*.84,room(tx,ux,left,right),room(tz,uz,rear,front+1.25*through)));
      const y=above+cl((p0-.55)*.32,-.102,.216);
      camera.position.lerp(_to.set(tx+ux*length,baseY+y,tz+uz*length),blend);
      arm=armTarget=camera.position.distanceTo(pivot);
      lastHeight=y;
      lastPitchEff=Math.atan2(camera.position.y-pivot.y,length);
    }
    if(G.pipe){
      // 进入管井前收拢相机，避免镜头隔着楼板看角色。
      const p=G.pipe;
      const u=cl((p.height-.4)/.87,0,1)*p.open;
      const blend=u*u*(3-2*u);
      const rise=Math.max(.92,hero.body.height*2.78);
      camera.position.lerp(_to.set(tx+.317*Math.sin(yaw),pivot.y+rise,tz+.317*Math.cos(yaw)),blend);
      arm=armTarget=camera.position.distanceTo(pivot);
    }
    // 楼板限高和受击位移可能再次把相机推入墙内。
    const residual=contactFraction(pivot,camera.position);
    if(residual<1)camera.position.lerp(pivot,1-Math.max(.001,residual-.001));
    if(passage?.s && !under){
      arm=armTarget=camera.position.distanceTo(pivot);
      lastHeight=camera.position.y-baseY;
      lastPitchEff=Math.atan2(camera.position.y-pivot.y,Math.hypot(camera.position.x-pivot.x,camera.position.z-pivot.z));
    }

    /* 看向老鼠前方一点：老鼠落在画面偏下，视野更朝前；仰视（负俯角）时视线向上抬 */
    const fwd = 0.35 * Math.min(1, arm / Math.max(1, d0));
    _look.set(
      pivot.x - Math.sin(yaw) * fwd,
      pivot.y + 0.02,
      pivot.z - Math.cos(yaw) * fwd
    );
    if(!under&&!passage)TideBoard.aim(camera.position,_look,pitch);
    const lookUp = !under && p0 < 0 ? p0 : (lastPitchEff < 0 ? lastPitchEff : 0);
    if (!inSewer && lookUp < 0){
      const hd = Math.max(0.25, Math.hypot(camera.position.x - _look.x, camera.position.z - _look.z));
      _look.y = Math.max(_look.y, camera.position.y - Math.tan(lookUp) * hd);
    }
    camera.lookAt(_look);
    if (kRoll) camera.rotateZ(kRoll);

    applyFov(kFov);
    followEye.copy(camera.position);
    followPivot.copy(pivot);
    if(typeof BAYRAIL!=='undefined') BAYRAIL.camera(camera,dt);
    if(typeof CITYIMPACT!=='undefined') CITYIMPACT.camera(camera,dt);
    if(typeof TIDE_MARINA_GLASSHOUSE!=='undefined')TIDE_MARINA_GLASSHOUSE.camera(camera);
    TIDE_RUNAWAY.camera(camera);
  };

  /* =========================================================
     对外的查询接口
     ========================================================= */
  // 街区道具可能在本帧后半段才载入，柜门和抛物也刚更换了姿态。
  // 只校验最终视线，不再推进跟随、震屏或转向。轨交与事故镜头由各自的控制器管理。
  api.finishFrame = function(){
    if(!camera || !camera.position.equals(followEye) || !pivot.equals(followPivot))return;
    const f=contactFraction(pivot,camera.position);
    if(f>=1)return;
    camera.position.lerp(pivot,1-Math.max(.001,f-.001));
    arm=Math.min(arm,camera.position.distanceTo(pivot));
    armTarget=Math.min(armTarget,arm);
    lastHeight=camera.position.y-baseY;
    camera.updateMatrixWorld();
  };

  api.forward = function(){
    return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  };

  api.right = function(){
    return { x: Math.cos(yaw), z: -Math.sin(yaw) };
  };

  // A stick controls angular velocity. Reuse the mouse preferences without
  // synthesising pointer motion, acquiring a lock or persisting every frame.
  api.controllerLook = function(x,y,seconds){
    const dt=cl(nv(seconds,0),0,.066);
    const speed=cl(nv(settings.sens,1),LIM.sens[0],LIM.sens[1])*dt;
    if(!speed||(!x&&!y))return;
    yaw-=x*3.12*speed;
    pitch=cl(pitch+y*1.52*speed*(settings.invertY?-1:1),VIEW_PITCH[0],VIEW_PITCH[1]);
    lastUserT=camTime;
  };
  api.controllerCenter = function(angle){
    if(!Number.isFinite(angle))return;
    yaw=Math.atan2(-Math.cos(angle),-Math.sin(angle));
    pitch=settings.pitch;
    lastUserT=camTime;
  };

  api.getSettings = function(){
    return {
      dist: settings.dist,
      pitch: settings.pitch,
      fov: settings.fov,
      sens: settings.sens,
      invertY: settings.invertY,
      autoCenter: settings.autoCenter
    };
  };

  api.setSettings = function(patch){
    if (!patch) return api.getSettings();
    if (patch.dist !== undefined) settings.dist = cl(nv(migrateDist(patch), settings.dist), LIM.dist[0], LIM.dist[1]);
    if (patch.pitch !== undefined){
      settings.pitch = cl(nv(patch.pitch, settings.pitch), LIM.pitch[0], LIM.pitch[1]);
      pitch = settings.pitch;
    }
    if (patch.fov !== undefined) settings.fov = cl(nv(patch.fov, settings.fov), LIM.fov[0], LIM.fov[1]);
    if (patch.sens !== undefined) settings.sens = cl(nv(patch.sens, settings.sens), LIM.sens[0], LIM.sens[1]);
    if (patch.invertY !== undefined) settings.invertY = !!patch.invertY;
    if (patch.autoCenter !== undefined) settings.autoCenter = !!patch.autoCenter;
    applyFov();
    saveSettings();
    return api.getSettings();
  };

  api.setZoom = function(v){
    settings.dist = cl(nv(v, settings.dist), LIM.dist[0], LIM.dist[1]);
  };

  api.setIndoor = function(b){ indoorMode = !!b; };
  // 旋转的航站楼门槛两侧沿用同一个正在跟随的机位。
  api.reframe = function(m){
    pivot.applyMatrix4(m);
    followEye.applyMatrix4(m);
    followPivot.applyMatrix4(m);
    if(camera)camera.applyMatrix4(m);
    propAge=PROBE_GAP;propSafe=Infinity;propBlocked=false;
  };

  /* 跟随点水平偏移（米），只用于短演出；换局 / 传送后必须归零 */
  api.setTargetOffset = function(x, z){
    targetOffX = nv(x, 0);
    targetOffZ = nv(z, 0);
  };

  /* 只把跟随点拍到位（重生/换位用），不动机位朝向 —— 换局用 reset，
     但 reset 会把 yaw 拧回出生朝向，被抓后重生不该突然转镜头。 */
  api.snap = function(){
    stairReach = Infinity;
    const bx = (typeof rat !== 'undefined') ? w3x(rat.x) : pivot.x;
    const bz = (typeof rat !== 'undefined') ? w3z(rat.y) : pivot.z;
    targetOffX = 0; targetOffZ = 0;
    baseY = groundBaseY();
    pivot.set(bx, baseY + HERO3.active.eye, bz);
    arm = baseDist();
    armTarget = arm;
  };

  /* 冲击：amp 约 0.2–1.3，dur 秒。取最大值不叠加，避免连击震成抖屏。 */
  api.kick = function(amp, dur){
    const a = Math.max(0, Math.min(2.5, +amp || 0));
    if (!(a > 0)) return;
    kickAmp = Math.max(kickAmp * (kickT > 0 ? 0.4 : 0), a);
    kickDur = Math.max(0.08, Math.min(0.5, +dur || 0.2));
    kickT = kickDur;
  };

  api.setOccluders = function(list, viewList){
    occluders = (list || []).filter(Boolean);
    viewExtra = viewList ? viewList.filter(Boolean) : null;
    camSolids = null;
    propSafe = Infinity;
    propAge = 99;
  };

  /* 新城建筑只把玩家附近少量 group 交给相机做 raycast，避免每帧扫全城 */
  api.setCityOccluders = function(list){
    const next = (list || []).filter(Boolean);
    if (next.length === cityOccluders.length){
      let same = true;
      for (let i = 0; i < next.length; i++) if (next[i] !== cityOccluders[i]){ same = false; break; }
      if (same) return;
    }
    cityOccluders = next;
    camSolids = null;
  };

  /* 屏幕 → 地面（像素坐标） */
  api.groundPoint = function(clientX, clientY){
    if (!camera) return null;
    const w = window.innerWidth, h = window.innerHeight;
    _ndc.set(clientX / w * 2 - 1, -(clientY / h) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(_ndc, camera);
    _plane.constant = -(baseY + 0.02);
    const p = rc.ray.intersectPlane(_plane, _hit);
    if (!p) return null;
    return { x: p.x / U3, y: p.z / U3 };
  };

  api.occluded = function(px, py, yWorld){
    const solids = occluders.concat(cityOccluders);
    if (!camera || !solids.length) return false;
    _from.copy(camera.position);
    _to.set(w3x(px), yWorld || 0.5, w3z(py));
    _dir.copy(_to).sub(_from);
    const len = _dir.length();
    if (len < 0.5) return false;
    _dir.multiplyScalar(1 / len);
    _ray.set(_from, _dir);
    _ray.near = 0.05;
    _ray.far = len - 0.25;
    const hits = _ray.intersectObjects(solids, true);
    return hits.length > 0;
  };

  api.screenOf = function(px, py, yWorld){
    if (!camera) return null;
    const v = new THREE.Vector3(w3x(px), yWorld || 0, w3z(py));
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      z: v.z
    };
  };

  api.debugOccluders = function(){
    return { n: occluders.length, kids: occluders.map(o => o ? (o.children ? o.children.length : -1) : -1) };
  };

  api.debugCamera = function(){
    return {
      yaw: +yaw.toFixed(4),
      pitch: +lastPitchEff.toFixed(3),
      dist: +arm.toFixed(3),
      wantDist: +cl(armTarget, 0, 99).toFixed(3),
      baseDist: +baseDist().toFixed(3),
      height: +lastHeight.toFixed(3),
      blocked: arm < baseDist() - 0.03,
      hits: propBlocked ? 1 : 0,
      sampleAge: +Math.min(propAge, 99).toFixed(3),
      lift: +lift.toFixed(3),
      pull: +Math.max(0, baseDist() - arm).toFixed(3),
      near: propNear >= 999 ? -1 : +propNear.toFixed(2),
      casts: propCasts,
      fade: 0,
      fadeNames: [],
      indoor: !!indoorMode,
      fov: +settings.fov.toFixed(1),
      sens: +settings.sens.toFixed(2),
      autoCenter: !!settings.autoCenter,
      fbTop: +lastFbTop.toFixed(2),
      fbSafe: isFinite(lastFbSafe) ? +lastFbSafe.toFixed(2) : -1,
      fbKind: lastFbKind
    };
  };

  /* 兼容旧接口 */
  Object.defineProperty(api, 'moveYaw', { get: () => yaw, set: v => { if (isFinite(v)) yaw = v; } });
  Object.defineProperty(api, 'yaw', { get: () => yaw, set: v => { if (isFinite(v)) yaw = v; } });
  Object.defineProperty(api, 'pitch', {
    get: () => pitch,
    set: v => { if (isFinite(v)) pitch = cl(v, VIEW_PITCH[0], VIEW_PITCH[1]); }
  });
  Object.defineProperty(api, 'dist', {
    get: () => settings.dist,
    set: v => { if (isFinite(v)) settings.dist = cl(v, LIM.dist[0], LIM.dist[1]); }
  });
  Object.defineProperty(api, 'camera', { get: () => camera });
  Object.defineProperty(api, 'indoor', { get: () => indoorMode });

  return api;
})();
