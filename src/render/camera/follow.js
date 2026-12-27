// 第三人称镜头。跟随点和视线都用米，所有步行区域共用同一条避障射线。
function chaseCamera(world){
  'use strict';
  const api={};
  const {contacts}=world;
  const {settings,limits:LIM}=CameraSettings;
  const {clamp:cl,num:nv}=CityMath;
  const {damp}=RIG;
  // 手动视角可仰视约 17°，俯视上限与设置页共用。仰视到原来的收近距离后只转视线。
  const VIEW_PITCH = [-0.30, LIM.pitch[1]];
  const LOOK_UP_PULL_END = .22;
  /* ---------- 内部状态 ---------- */
  let camera = null;
  let yaw = Math.PI * 0.18;
  let pitch = settings.pitch;
  let baseY = 0;
  let indoorMode = false, indoorMix = 0;

  let dragging = false;
  let lastX = 0, lastY = 0;
  let lastUserT = -99;
  let camTime = 0;

  const pivot = new THREE.Vector3(50, 0.30, 50);   // 老鼠头顶，平滑后的目标点
  let arm = settings.dist;          // 当前实际臂长
  let armTarget = settings.dist;    // 本帧期望臂长（碰撞后）
  let lift = 0;                // 贴墙时额外抬角（弧度）
  let liftTarget = 0;
  let lastPitchEff = settings.pitch;

  /* 跟随点偏移（米）：被抓演出时老鼠被叼到猫嘴边，模型离模拟坐标
     0.3m；直接把跟随点也移过去，画面才不会偏心。平时恒为 0。 */
  let targetOffX = 0, targetOffZ = 0;
  let releaseTime = 0;

  /* 冲击 kick
     ---------------------------------------------------------
     瞬时冲量用衰减包络，不用逐帧随机噪声（那会像抽搐）。
     包络 = (剩余/总时长)^2，位移沿镜头右/上，另带少量滚转与 FOV 脉动。
     G.shake 仍留给模拟层的大事件，两者同帧相叠也收得住。 */
  let kickAmp = 0, kickT = 0, kickDur = 0.2;
  const CAM_RADIUS = 0.20;      // 镜头球半径：射线命中点再留这么多
  const MIN_ARM = 0.16;         // 被墙夹住时允许贴到极近（总比穿墙好）
  const PULL_RATE = 34;         // 收近：约 30ms 到位
  const PUSH_RATE = 4.5;        // 放远：约 0.7s 恢复
  const LIFT_RATE = 12;         // 常规抬角
  const LIFT_SPEED = 2.4;       // 只限自动避障的角速度，不限制鼠标和手柄
  const DROP_RATE = 3.8;        // 落角柔和

  /* ---------- 家具高度表（格） ----------
     相机贴得太近时会钻进“前面敞开的货架”里：货架没有前板，中心射线
     打不到，但相机已经站在货架内部，近平面就切出货架内部的板子。
     这里用 MAP[floor].objs 的格子矩形 + 高度做一次廉价 AABB 检查，
     把相机收到货架前面；收不下再抬到货架顶上。
     只列会挡到镜头的高家具；床/桌/矮柜低于镜头，不列。 */
  const FURN_H = {
    shelf: 1.72, bookshelf: 2.05, wardrobe: 2.06, fridge: 1.90,
    cabinet: 1.90, hood: 1.85,
    freezer: 1.08, counter2: 1.02, counter: 1.02,
    bin: 0.98, dumpster: 1.25, planter: 1.05, hedge: 1.30,
    cart: 0.98, container: 1.10, crate: 0.82, junk: 0.82,
    atticChest: 0.78, trunk: 0.78
  };

  const _ray = new THREE.Ray();
  const _to = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const followEye = new THREE.Vector3(), followPivot = new THREE.Vector3();
  const _fbox = new THREE.Box3();
  const _fentry = new THREE.Vector3();

  function applyFov(offset){
    if (!camera) return;
    const target = settings.fov + (Number.isFinite(offset) ? offset : 0);
    if (Math.abs(camera.fov - target) > 0.01){
      camera.fov = target;
      camera.updateProjectionMatrix();
    }
  }
  function orbitPos(p, a, out){
    const elev = Math.max(0, p);
    const cp = Math.cos(elev), sp = Math.sin(elev);
    const lowFloor = baseY + Math.max(0.11, (HERO3.active.eye) * 0.65);
    const y = p < 0
      ? Math.max(lowFloor, pivot.y + Math.sin(p) * Math.min(a, 0.45))
      : pivot.y + sp * a;
    const dist = p < 0 ? a * (1 - 0.16 * cl(-p / LOOK_UP_PULL_END, 0, 1)) : a;
    out.set(
      pivot.x + Math.sin(yaw) * cp * dist,
      y,
      pivot.z + Math.cos(yaw) * cp * dist
    );
    return out;
  }
  // 近平面按实际宽度留出余量，局部坐标只扣楼层基准，不减掉人行道高度。
  function lensRadius(){
    const half=camera.near*Math.tan(camera.fov*Math.PI/360);
    return cl(Math.hypot(half,half*camera.aspect)+.014,.05,.115);
  }
  function contactFraction(from,to){
    return world.fraction(from,to,baseY,lensRadius());
  }
  function safeOrbit(from,to){
    const f=contactFraction(from,to);
    return f<1?from.distanceTo(to)*f:Infinity;
  }
  function basePitch(){
    const bias = indoorMix * 0.07 * cl(pitch / 0.25, 0, 1);
    return cl(pitch + bias, VIEW_PITCH[0], VIEW_PITCH[1] + .06);
  }

  function baseDist(){
    const d=settings.dist;
    return CityMath.lerp(d,cl(d * 0.88, 1.30, 3.2),indoorMix);
  }

  /* ---------- 家具 AABB 检查（每帧，成本只有几十次矩形比较） ----------
     返回 { top: 相机所在位置最高的家具, safe: 视线进入家具前的最长臂长 }。
     货架/书架这类“前面敞开”的家具，中心射线可能一路打空；但相机一旦
     站进它的矩形里，近平面就会切出货架内部的板子，看起来就是“墙透视”。
     这里只看相机 XZ 已经落在（或贴近）哪个家具矩形里，再用射线求进入点。 */
  function furnitureBlock(from, to){
    const res = { top: 0, safe: Infinity };
    if (rat.deck || world.inTrain()) return res;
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
      if (!o || o.solid === false || !contacts.active(o)) continue;
      const rect=contacts.bounds(o);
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
      const hit = _ray.intersectBox(_fbox, _fentry);
      if (!hit) continue;
      const d = _fentry.distanceTo(from);
      if (d <= 0.05 || d >= len) continue;

      res.top=Math.max(res.top,h);
      res.safe = Math.min(res.safe, Math.max(0.12, d - 0.12));
    }
    return res;
  }
  /* 12 个方向挑一个放得下镜头的出生朝向，并略微偏向“角色背后” */
  function pickSpawnYaw(){
    const a = (isFinite(rat.ang)) ? rat.ang : -Math.PI / 2;
    const behind = Math.atan2(-Math.cos(a), -Math.sin(a));
    if(!contacts.ready)return behind;

    const d0 = baseDist();
    const p0 = basePitch();
    let best = behind, bestScore = -1e9;
    for (let i = 0; i < 12; i++){
      const y = i / 12 * Math.PI * 2;
      const diff=CityMath.angleDiff(behind,y);

      const cp = Math.cos(p0), sp = Math.sin(p0);
      _to.set(
        pivot.x + Math.sin(y) * cp * d0,
        pivot.y + sp * d0,
        pivot.z + Math.cos(y) * cp * d0
      );
      const safe = safeOrbit(pivot, _to);
      const room = isFinite(safe) ? safe : d0;
      const score = Math.min(room, d0) - Math.abs(diff) * 0.55;
      if (score > bestScore){ bestScore = score; best = y; }
    }
    return isFinite(best) ? best : behind;
  }

  /* =========================================================
     初始化
     ========================================================= */
  api.init = function(cam){
    camera=cam;
    applyFov();
    api.reset();
  };

  api.resumeLook=()=>{if(!Tide.mobile)lastUserT=camTime;};
  api.startDrag=(x,y)=>{dragging=true;lastX=x;lastY=y;};
  api.endDrag=()=>{dragging=false;};
  api.mouseLook=(x,y,dx,dy,locked)=>{
    if(!locked){
      if(!dragging)return;
      dx=x-lastX;dy=y-lastY;
      lastX=x;lastY=y;
    }
    if(!dx&&!dy)return;
    const s=cl(settings.sens,LIM.sens[0],LIM.sens[1]);
    yaw-=dx*(locked?.0036:.0055)*s;
    pitch=cl(pitch+dy*(locked?.0028:.004)*s*(settings.invertY?-1:1),VIEW_PITCH[0],VIEW_PITCH[1]);
    lastUserT=camTime;
  };
  api.wheel=delta=>{
    settings.dist=cl(settings.dist+delta*.0022,LIM.dist[0],LIM.dist[1]);
    CameraSettings.save();
  };

  /* =========================================================
     换局 / 换层
     ========================================================= */
  api.reset = function(){
    api.snap();
    pitch=settings.pitch;

    yaw = pickSpawnYaw();
    // 老宅客厅出生时镜头固定落于主角正后方，平视正前方的客厅电视
    if (G.floor === 0 && !G.inBuilding &&
        Math.abs(rat.x / TILE - HX(20.0)) < 1.2 && Math.abs(rat.y / TILE - HY(12.2)) < 1.2){
      yaw = 0;
      pitch = cl(Math.min(pitch, 0.24), VIEW_PITCH[0], VIEW_PITCH[1]);
    }
    lift = 0;
    liftTarget = 0;
    lastPitchEff = basePitch();

    releaseTime = 0;
    lastUserT = -99;
    camTime = 0;
  };

  function normalOrbit(dt,under,cap,hero,d0,p0){

    orbitPos(p0, d0, _to);
    const safe0 = safeOrbit(pivot, _to);
    const fb0 = furnitureBlock(pivot, _to);

    // 遮挡目标只取原始视线。若用已经抬起的镜头测下一帧，墙角会反复触发升降。
    let wanted=0;
    if(!under&&safe0<1.15){
      let p=p0,prev=safe0;
      for(let i=0;i<8;i++){
        const next=Math.min(1.34,p+.11);
        const safe=safeOrbit(pivot,orbitPos(next,d0,_to));
        if(safe>=1.15){
          // 连续墙面上插值消除俯角台阶。越过柜沿时保留第一个无遮挡的角度。
          p=Number.isFinite(safe)?p+(next-p)*(1.15-prev)/(safe-prev):next;
          break;
        }
        p=next;prev=safe;
        if(p>=1.34)break;
      }
      // 轻擦边缘只收短镜头，越贴近墙面才越需要从上方取景。
      wanted=cl(p-p0,0,1.12)*CityMath.smooth01((1.15-safe0)/.54);
    }
    // 敞口货架按前缘剩余距离逐渐过渡到高位近拍，不在某一帧切到顶视。
    const furnitureMix=under?0:CityMath.smooth01((1.15-fb0.safe)/.68);
    if(furnitureMix>0){
      const horiz=cl(fb0.safe-.12,.12,.50);
      const vert=Math.max(1.55,baseY+2.35-pivot.y);
      const over=Math.atan2(vert,horiz);
      wanted=Math.max(wanted,cl(over-p0,0,1.02)*furnitureMix);
    }

    // 擦过柱角时，连续离开遮挡一个短间隔再落角。进入低矮空间立即交给限高。
    if(under||wanted>=liftTarget){
      releaseTime=0;
      liftTarget=wanted;
    }else{
      releaseTime+=dt;
      if(releaseTime>=.085)liftTarget=wanted;
    }
    const nextLift=damp(lift,liftTarget,liftTarget>lift?LIFT_RATE:DROP_RATE,dt);
    lift+=cl(nextLift-lift,-LIFT_SPEED*dt,LIFT_SPEED*dt);
    if (liftTarget === 0 && lift < 0.002) lift = 0;

    const pEff = under?p0:cl(p0 + lift, VIEW_PITCH[0], 1.52);
    /* ---- 用当前抬角算最终机位 ---- */
    orbitPos(pEff, d0, _to);
    // 俯角没变时两次探测的起终点完全相同。
    const safeWall = pEff === p0 ? safe0 : safeOrbit(pivot, _to);
    const fb = pEff === p0 ? fb0 : furnitureBlock(pivot, _to);
    armTarget = d0;
    if (isFinite(safeWall)) armTarget = Math.min(armTarget, safeWall);
    if (fb.top > 0 && isFinite(fb.safe)) armTarget = Math.min(armTarget, fb.safe);
    /* 货架很近：不管是“高位近拍”还是普通收近，都必须把水平位置
       留在货架前缘之前，否则会越到货架背后、视线被背板挡住。 */
    if (furnitureMix>0){
      const horiz=Math.max(.26,fb0.safe-.10);
      const maxArm=Math.max(.85,horiz/Math.max(.12,Math.cos(pEff)));
      armTarget=Math.min(armTarget,CityMath.lerp(d0,maxArm,furnitureMix));
    }
    const yAtD0 = pivot.y + Math.sin(pEff) * d0;
    // 镜头越过高柜时逐渐撤掉额外间距，避免越过同一高度时跳动 20 厘米。
    if(!under&&Number.isFinite(safeWall)){
      const margin=indoorMode?cl((baseY+2.13-yAtD0)/.26,0,1):1;
      armTarget=Math.min(armTarget,safeWall-CAM_RADIUS*margin);
    }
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
    }else if (indoorMode||world.inTrain()){
      const top = baseY + 2.50;
      const bottom = lowFloor + (baseY + 0.34 - lowFloor) * cl(pEff / 0.20, 0, 1);
      if (_pos.y > top) _pos.y = top;
      if (_pos.y < bottom) _pos.y = bottom;
    } else if (_pos.y < lowFloor){
      _pos.y = lowFloor;
    }

    lastPitchEff = pEff;
  }

  /* =========================================================
     每帧
     ========================================================= */
  api.update = function(dt){
    if (!camera) return;
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    camTime += dt;
    // 跨门槛时沿用上一帧的构图，站厅和商场按相同的室内尺度跟随。
    indoorMix=damp(indoorMix,indoorMode||world.inTrain()?1:0,8,dt);

    // 在承载面坐标系内平滑跟随。平台的整体位移与玩家自己的跳跃分开。
    const ground=world.ground();
    if(world.carried())pivot.y+=ground-baseY;
    baseY=ground;

    const tx = w3x(rat.x) + targetOffX;
    const tz = w3z(rat.y) + targetOffZ;
    const inSewer = world.sewer.active();
    const cap=inSewer||G.fall?Infinity:contacts.clearance(tx,tz)??Infinity;
    const under=Number.isFinite(cap);
    const hero=HERO3.active;
    const jumpRatio=(rat.onCar) ? .94 : .62;
    const rawJump=(rat.jumpY>0) ? (rat.deck?.roof?rat.jumpY:Math.min(rat.jumpY*jumpRatio,3.2)) : 0;
    const jumpFollow=under ? Math.min(rawJump,Math.max(0,cap-hero.body.height-.15)) : rawJump;
    const ty=baseY+(under?hero.body.height*.585:hero.eye)+jumpFollow;

    const kXZ = 1 - Math.exp(-26 * dt);
    const kY = 1 - Math.exp(-18 * dt);
    pivot.x += (tx - pivot.x) * kXZ;
    pivot.z += (tz - pivot.z) * kXZ;
    pivot.y += (ty - pivot.y) * kY;
    if(under)pivot.y=Math.min(pivot.y,baseY+cap-lensRadius()-.043);
    if(Math.hypot(tx-pivot.x,tz-pivot.z)>2.2 || Math.abs(pivot.y-ty)>1.8)pivot.set(tx,ty,tz);
    else if(indoorMode&&!under&&!G.fall){
      // 下阶时平滑跟随点可能还留在上一级。起点钻进台面后，避障射线会从背面穿出。
      const floor=world.ground(pivot.x,pivot.z);
      pivot.y=Math.max(pivot.y,Math.max(baseY,floor)+Math.min(hero.eye,lensRadius()+.045));
    }

    const sp = Math.hypot(rat.vx || 0, rat.vy || 0);

    /* 自动回正：默认关闭。开启后也必须站住 + 2.5s 没碰鼠标才动 */
    if (settings.autoCenter && !dragging && sp < 20 && camTime - lastUserT > 2.5){
      const a = (isFinite(rat.ang)) ? rat.ang : 0;
      const want = Math.atan2(-Math.cos(a), -Math.sin(a));
      if (isFinite(want)) yaw = CityMath.angleLerp(yaw, want, 1 - Math.exp(-0.9 * dt));
    }

    /* ---- 先按“不抬角”的机位算一次墙：决定要不要抬 ---- */
    // 钻进低矮物体下方时减小仰角，车轮、桌腿仍要截断镜头。
    const d0=under?Math.min(baseDist(),1.74):baseDist();
    const p0=under?cl(Math.asin(cl((baseY+cap-lensRadius()-.027-pivot.y)/d0,0,1)),.016,.255):basePitch();
    if (inSewer){
      lift = liftTarget = 0;
      releaseTime=0;
      const seArm = world.sewer.clampCamera(pivot, _pos, yaw, cl(d0, 1.8, 3.0), cl(p0, 0.22, 0.58));
      arm = armTarget = seArm;
      // 清除轨道视角留下的仰角，避免抬头时把地下主角挤出画面。
      lastPitchEff = Math.atan2(_pos.y-pivot.y,Math.hypot(_pos.x-pivot.x,_pos.z-pivot.z));
    }else normalOrbit(dt,under,cap,hero,d0,p0);

    /* 屏幕震动（多频冲击抖动 + 轻微滚动回弹，尊重减弱动效设置） */
    const calm = !!(Tide.reducedMotion);
    const shake = (!calm && isFinite(G.shake)) ? G.shake : 0;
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
    if (world.sewer.active()) {
      camera.position.y = Math.min(camera.position.y, baseY + 2.95);
    }
    // 楼板限高和受击位移可能再次把相机推入墙内。
    const residual=contactFraction(pivot,camera.position);
    if(residual<1){
      camera.position.lerp(pivot,1-Math.max(.001,residual-.001));
      // 下一帧从实际被截短的位置缓慢回拉，不能从墙后的理想位置重新开始。
      arm=Math.min(arm,camera.position.distanceTo(pivot));
      armTarget=Math.min(armTarget,arm);
    }
    /* 看向老鼠前方一点：老鼠落在画面偏下，视野更朝前；仰视（负俯角）时视线向上抬 */
    const fwd = 0.35 * Math.min(1, arm / Math.max(1, d0));
    _look.set(
      pivot.x - Math.sin(yaw) * fwd,
      pivot.y + .02*Math.min(1,arm/.23),
      pivot.z - Math.cos(yaw) * fwd
    );
    if(!under)world.aim(camera.position,_look,pitch);
    const lookUp = Math.min(0,lastPitchEff);
    if (!inSewer && lookUp < 0){
      const hd = Math.max(0.25, Math.hypot(camera.position.x - _look.x, camera.position.z - _look.z));
      _look.y = Math.max(_look.y, camera.position.y - Math.tan(lookUp) * hd);
    }
    camera.lookAt(_look);
    if (kRoll) camera.rotateZ(kRoll);

    applyFov(kFov);
    followEye.copy(camera.position);
    followPivot.copy(pivot);
    world.finish(camera,dt);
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
    camera.updateMatrixWorld();
  };

  // 站内平层复用本帧跟拍的构图。用相对量交接，车站仍负责自身的标高和遮挡。
  api.walkFrame = function(){
    return {
      range:Math.max(.055,Math.hypot(followEye.x-followPivot.x,followEye.z-followPivot.z)),
      height:followEye.y-baseY,aim:_look.y-baseY,
      ahead:Math.hypot(_look.x-followPivot.x,_look.z-followPivot.z)
    };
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
  api.loadSettings=()=>{
    CameraSettings.load();
    pitch=settings.pitch;
    applyFov();
  };
  api.getSettings=()=>({...settings});
  api.setSettings=patch=>{
    CameraSettings.apply(patch);
    if(patch.pitch!==undefined)pitch=settings.pitch;
    applyFov();
    CameraSettings.save();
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
    releaseTime=0;
  };

  /* 跟随点水平偏移（米），只用于短演出；换局 / 传送后必须归零 */
  api.setTargetOffset = function(x, z){
    targetOffX = nv(x, 0);
    targetOffZ = nv(z, 0);
  };

  /* 只把跟随点拍到位（重生/换位用），不动机位朝向 —— 换局用 reset，
     但 reset 会把 yaw 拧回出生朝向，被抓后重生不该突然转镜头。 */
  api.snap = function(){
    indoorMix=indoorMode||world.inTrain()?1:0;
    releaseTime=lift=liftTarget=0;
    const bx = w3x(rat.x);
    const bz = w3z(rat.y);
    targetOffX = 0; targetOffZ = 0;
    baseY = world.ground();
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
  Object.defineProperty(api, 'yaw', { get: () => yaw, set: v => { if (isFinite(v)) yaw = v; } });
  Object.defineProperty(api, 'pitch', {
    get: () => pitch,
    set: v => { if (isFinite(v)) pitch = cl(v, VIEW_PITCH[0], VIEW_PITCH[1]); }
  });
  Object.defineProperty(api, 'dist', { get: () => settings.dist });
  Object.defineProperty(api, 'camera', { get: () => camera });

  return api;
}
