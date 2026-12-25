function fireEffects(frame,kit){
  const {FONT_STACK, _col, _dummy, canvas2, col3, counts, ensureWhiteColors, makePoints, smokeTexture} = kit;
  const MAX_SPARK  = 400;
  const MAX_FLAME  = 900;
  const MAX_SMOKE  = 360;
  const MAX_SIM    = 420;
  const MAX_BURST  = 160;
  /* ---------- 混沌（爆炸 / 碎片 / 燃烧生物 / 热浪）固定池 ---------- */
  const MAX_BLAST       = 6;    // 同时存在的爆炸事件（视觉寿命 ~1.4s）
  const MAX_BLAST_GLOW  = 640;  // 火球 / 火星 / 玻璃反光 / 冲击核心（加法）
  const MAX_BLAST_SMOKE = 480;  // 黑烟 / 扬尘 / 蒸汽 / 焦尸细烟（普通混合）
  const MAX_SHOCK       = 20;   // 冲击波环 / 尘环（一个 InstancedMesh）
  const MAX_HEAT        = 12;   // 热浪扭曲面片（一个 InstancedMesh）
  const MAX_BOOM        = 4;    // 漫画“轰!”字
  const MAX_SCORCH      = 24;   // 地面焦痕（一个 InstancedMesh）
  const MAX_SPEEDLINE   = 120;  // 爆炸速度线（LineSegments 线段）
  const MAX_BURN_ENT    = 48;   // 同屏燃烧实体（火光/火星/烟）
  const MAX_BURN_FLAME  = 520;  // 燃烧实体专用火焰精灵（火舌形状）
  /* =========================================================
     火 / 烟 / 火花
     ========================================================= */
  let flameSys = null, smokeSys = null, sparkSys = null, simSys = null;
  let burnFlameSys = null;
  let fxLight = null;
  /* 燃烧实体的火舌精灵：圆点叠在身体上像一串火球，换成竖长火焰形状 */
  let _flameTex = null;
  function flameTexture(){
    if (_flameTex) return _flameTex;
    const c = canvas2(128, 128), g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.filter = 'blur(2px)';
    function tongue(cx, w, y0, y1, a1, a2){
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(255,252,228,' + a1 + ')');
      gr.addColorStop(0.34, 'rgba(255,206,96,' + (a1 * 0.86).toFixed(3) + ')');
      gr.addColorStop(0.72, 'rgba(255,112,24,' + (a2).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(210,44,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(cx - w, y0);
      g.bezierCurveTo(cx - w * 1.15, y0 - (y0 - y1) * 0.45, cx - w * 0.45, y1 + (y0 - y1) * 0.30, cx, y1);
      g.bezierCurveTo(cx + w * 0.45, y1 + (y0 - y1) * 0.30, cx + w * 1.15, y0 - (y0 - y1) * 0.45, cx + w, y0);
      g.closePath();
      g.fill();
    }
    tongue(64, 17, 122, 6, 0.95, 0.46);
    tongue(47, 10, 118, 36, 0.66, 0.32);
    tongue(82, 10, 120, 28, 0.62, 0.30);
    tongue(64, 8, 116, 46, 0.9, 0.5);
    g.filter = 'none';
    _flameTex = new THREE.CanvasTexture(c);
    _flameTex.encoding = THREE.sRGBEncoding;
    return _flameTex;
  }

  function buildFire(){
    flameSys = makePoints(MAX_FLAME, THREE.AdditiveBlending, glowTexture(), 5);
    sparkSys = makePoints(MAX_SPARK, THREE.AdditiveBlending, glowTexture(), 6);
    smokeSys = makePoints(MAX_SMOKE, THREE.NormalBlending, smokeTexture(), 3);
    simSys   = makePoints(MAX_SIM, THREE.NormalBlending, glowTexture(), 4);
    burnFlameSys = makePoints(MAX_BURN_FLAME, THREE.AdditiveBlending, flameTexture(), 6);
    burnFlameSys.points.userData.fx3 = 'burnFlame';

    fxLight = new THREE.PointLight(0xff9a4a, 0, 16, 2);
    fxLight.position.set(50, 2, 50);
    frame.torchLight=new THREE.SpotLight(0xffda99,0,7,.31,.46,2);
    frame.blastLight=new THREE.PointLight(0xffb85c,0,26,2);
    frame.scene.add(fxLight,frame.torchLight,frame.torchLight.target,frame.blastLight);
  }

  function updateFires(state){
    flameSys.begin();
    smokeSys.begin();
    sparkSys.begin();
    if (burnFlameSys) burnFlameSys.begin();

    /* 先收集“身上着火”的实体：活物的火舌优先于地面火堆，
       池子吃紧时先保证人和猫真的在烧。 */
    collectBurning(state);
    const wind = readWind();
    const wet = weatherWet();
    const burnFlames = emitBurnFlames();

    const {fires}=state;
    const nFire = fires.length;
    const load = nFire + burnFlames * 1.4;
    const budgetK = clamp(1 - load / 110, 0.26, 1);
    const lowEnd = frame.quality <= 0.62;
    const veryDense = nFire > 34;      /* 火场铺开以后只保留“每团火还在烧”的最低成本表现 */
    const smokePer  = veryDense ? 1 : Math.max(1, Math.round((lowEnd ? 1 : 3) * (0.5 + budgetK * 0.5)));
    const sparksPer = veryDense ? 0 : Math.round((lowEnd ? 0 : (nFire > 40 ? 0 : (nFire > 16 ? 1 : 2))) * (1 - wet * 0.75));

    heatN = 0;
    const cam = frame.camera.position;
    let nearest = null, nearestD = 1e9;
    const t = frame.time;
    const curFloor = frame.simFloor;

    for (let i = 0; i < nFire; i++){
      const f = fires[i];
      if (f.floor !== curFloor || !state.localFire(f) || f.base>.55&&state.scope==='street') continue;

      const fx = w3x(f.x), fz = w3z(f.y);
      const dx = fx - cam.x, dz = fz - cam.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 55 * 55) continue;
      if (d2 < nearestD){ nearestD = d2; nearest = f; }

      const size = clamp((f.r || 20) / 40, 0.28, 0.95);
      const flick = 0.82 + 0.18 * Math.sin(t * 17.3 + f.x * 0.07) * Math.sin(t * 9.1 + f.y * 0.05);

      // WRECK3 supplies the flame volume. Keep a faint hot root, drifting
      // smoke, sparks, local light and wet extinction on this surface.
      flameSys.push(fx,f.base+.12,fz,1,.31,.061,
        .17*flick*(1-.5*wet),size*2.9);

      /* 烟：跟着风走，越高偏得越多 */
      for (let k = 0; k < smokePer; k++){
        const ph = (t * 0.42 + k / Math.max(1, smokePer) + f.x * 0.005 + f.y * 0.004) % 1;
        const px = fx + Math.sin(t * 1.1 + k * 2.6 + f.x * 0.02) * (0.30 + ph * 0.80) * size + wind.x * ph * 5.2;
        const pz = fz + Math.cos(t * 0.9 + k * 1.9 + f.y * 0.02) * (0.28 + ph * 0.72) * size + wind.z * ph * 5.2;
        const py = f.base + 0.55 + ph * (4.4 + size * 1.2);
        const a = (1 - ph) * 0.16 * (0.55 + size) * (0.85 + wet * 0.35);
        const smoke = wet > 0.35 ? 0.42 : 0.30;
        smokeSys.push(px, py, pz, smoke, smoke * 0.97, smoke * 0.93, a * 1.15, (0.9 + ph * 2.4) * size);
      }

      /* 火星：风越大，飘得越远 */
      for (let k = 0; k < sparksPer; k++){
        const ph = (t * (1.05 + k * 0.22) + k * 0.47 + f.x * 0.013) % 1;
        const px = fx + Math.sin(t * 4.2 + k * 3.1 + f.y * 0.04) * (0.15 + ph * 1.05) + wind.x * ph * 6.5;
        const pz = fz + Math.cos(t * 3.7 + k * 1.7 + f.x * 0.03) * (0.15 + ph * 0.95) + wind.z * ph * 6.5;
        const py = f.base + 0.30 + ph * (3.0 + size);
        sparkSys.push(px, py, pz, 1.0, 0.62 - ph * 0.24, 0.22,
          (1 - ph) * 0.85, 0.045 + (1 - ph) * 0.04);
      }

      /* 热浪 / 焦痕：只给近处几团火 */
      if (!lowEnd && heatN < MAX_HEAT && d2 < 24 * 24){
        const h = heatList[heatN++];
        h.x = fx; h.z = fz; h.gy = f.base;
        h.w = 0.80 + size * 0.85;
        h.h = 1.30 + size * 0.95;
        h.seed = f.x * 0.013 + f.y * 0.007;
        h.k = 0.55 + 0.35 * flick;
      }
      if (d2 < 20 * 20 && t - lastScorchT > 1.4 && (f.floor || 0) === 0 && wet < 0.55){
        lastScorchT = t;
        addScorch(fx, fz, f.base, 0.55 + size * 0.8, 7.5);
      }
    }


    /* 火光照亮附近：一盏共享点光，找最近的火 / 燃烧实体 */
    // 光源数参与着色器编译。熄火时将共享点光强度归零，避免切换整场景的程序。
    if (nearest && nearestD < 28 * 28 && !(burnN>0 && nearestBurnD2<Math.max(nearestD,100))){
      fxLight.position.set(w3x(nearest.x), nearest.base + 0.9, w3z(nearest.y));
      fxLight.color.setRGB(1.0, 0.52, 0.20);
      fxLight.intensity = (1.75 + Math.sin(t * 13.7) * 0.32 + Math.sin(t * 6.9) * 0.24) *
        clamp(1.25 - Math.sqrt(nearestD) / 34, 0.35, 1.25);
      // Near fires already own a Godot flame light. Keep only the distant proxy.
      fxLight.intensity*=THREE.MathUtils.smoothstep(nearestD,10*10,15*15);
      fxLight.distance = 18;
      if(nearestD<16*16) FINISH3.shimmer(fxLight.position.x,nearest.base+1.16,fxLight.position.z,.21,.4);
    } else if (burnN > 0 && nearestBurnD2 < 24 * 24){
      fxLight.position.set(nearestBurnX, nearestBurnY + 0.45, nearestBurnZ);
      fxLight.color.setRGB(1.0, 0.55, 0.22);
      fxLight.intensity = (1.35 + Math.sin(t * 15.1) * 0.35) *
        clamp(1.15 - Math.sqrt(nearestBurnD2) / 30, 0.3, 1.0);
      fxLight.distance = 12;
    } else {
      fxLight.intensity = 0;
    }

    flameSys.end();
    smokeSys.end();
    sparkSys.end();
    if (burnFlameSys) burnFlameSys.end();
  }

  /* =========================================================
     模拟层粒子（G.parts）+ 本地 burst
     ========================================================= */
  const bursts = [];

  function updateSimParts(state, dt){
    simSys.begin();

    /* 本地 burst（FX3.burst 接口） */
    for (let i = bursts.length - 1; i >= 0; i--){
      const p = bursts[i];
      p.life -= dt;
      if (p.life <= 0){ bursts.splice(i, 1); continue; }
      p.vy -= 9.0 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.04){ p.y = 0.04; p.vy *= -0.25; p.vx *= 0.7; p.vz *= 0.7; }
      const a = clamp(p.life / p.max, 0, 1) * 0.85;
      simSys.push(p.x, frame.floorY + p.y, p.z, p.r, p.g, p.b, a, p.s);
    }

    const {parts}=state;
    const n = Math.min(parts.length, MAX_SIM - bursts.length);
    for (let i = parts.length - n; i < parts.length; i++){
      const p = parts[i];
      if (!p) continue;
      const life = p.life, max = p.max || 0.6;
      const a = clamp(life / max, 0, 1) * 0.9;
      if (a <= 0.01) continue;
      const c = col3(p.color, 0xffffff);
      const sz = clamp((p.size || 2) * 0.055, 0.06, 0.20);
      const py = frame.floorY + 0.06 + (1 - a) * 0.18;
      simSys.push(w3x(p.x), py, w3z(p.y), c.r, c.g, c.b, a, sz);
    }
    simSys.end();
  }
  /* =========================================================
     混沌特效：爆炸 / 碎片 / 燃烧生物 / 热浪 / 焦痕
     ---------------------------------------------------------
     与 CX 的分工
       · CX 负责 G.debris 的物理积分、落地反弹与寿命；FX3 只渲染，
         在“落地/反弹”的那一帧补扬尘与玻璃反光，绝不再积分一次。
       · CX.blast 结算后调用 FX3.blast(px,py,base,R,power)；
         FX3 只做视觉，不改模拟数据。
     固定池：爆炸 6 / 冲击波 20 / 热浪 12 / 漫画字 4 / 焦痕 24 /
             碎片 240（五类 InstancedMesh）/ 速度线 120 段 / 燃烧实体 48。
     ========================================================= */

  function fnum(v, d){
    return (typeof v === 'number' && isFinite(v)) ? v : d;
  }

  /* ---------- 天气：风向 / 湿度（只读 G.weather） ---------- */
  function weatherWet(){
    return clamp(G.weather.wetness,0,1);
  }

  const _wind = { x: 0, z: 0, spd: 0 };
  function readWind(){
    const {windDir,windSpeed}=G.weather;
    const k=windSpeed>0?Math.min(1.8,.22+windSpeed*.11):0;
    _wind.x=windDir.x*k;
    _wind.z=windDir.y*k;
    _wind.spd=k;
    return _wind;
  }

  /* 混沌系统句柄与热浪队列（固定容量，模块加载时就分配好） */
  let blastGlowSys = null, chaosSmokeSys = null;
  let shockMesh = null, heatMesh = null, scorchMesh = null;
  let speedLines = null;
  let comicSprites = [];
  let debrisMeshes = [];
  const heatList = [];
  for (let i = 0; i < MAX_HEAT; i++){
    heatList.push({ x: 0, z: 0, gy: 0, w: 1, h: 2, seed: 0, k: 1 });
  }
  let heatN = 0;

  /* =========================================================
     燃烧实体：每帧读 npcs / cats / owners / cars 的 onFire
     ========================================================= */
  const burnList = [];
  for (let i = 0; i < MAX_BURN_ENT; i++){
    burnList.push({
      x: 0, z: 0, gy: 0, h: 1, rad: 0.3, kind: 0,
      power: 0, charred: 0, isCar: 0,
      left:{}, right:{}, hood:{}
    });
  }
  let burnN = 0;
  let frameN = 0;
  let nearestBurnD2 = 1e9, nearestBurnX = 0, nearestBurnY = 0, nearestBurnZ = 0;
  const burnLive = { npcs: 0, cats: 0, owners: 0, cars: 0, total: 0, charred: 0, smoking: 0 };

  function burningOf(e){
    if (!e) return 0;
    if (e.onFire) return 1;
    if (typeof e.burnT === 'number' && e.burnT > 0) return 1;
    if (typeof e.burning === 'number' && e.burning > 0) return 1;
    return 0;
  }
  function charredOf(e){
    if (!e) return 0;
    if (e.charred) return 1;
    if (e.deathKind === 'fire' || e.deathKind === 'burn') return 1;
    return 0;
  }
  function deadOf(e, kind){
    if (kind === 3) return !!e.exploded || !!e.crashed;
    return !!e.dead || e.state === 'dead';
  }
  function entFloor(e){
    return (typeof e.floor === 'number' && isFinite(e.floor)) ? e.floor : 0;
  }

  function collectGroup(list, kind){
    if (!list) return;
    const curFloor = frame.simFloor;
    const cam = frame.camera.position;
    const isCar = kind === 3;
    for (let i = 0; i < list.length; i++){
      const e = list[i];
      if (!e) continue;
      const burn = burningOf(e);
      const ch = charredOf(e);
      if ((!burn && !ch) || entFloor(e) !== curFloor) continue;

      const cx = w3x(fnum(e.x, 0)), cz = w3z(fnum(e.y, 0));
      const dx = cx - cam.x, dz = cz - cam.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 40 * 40) continue;
      if (burnN===MAX_BURN_ENT)break;
      const b=burnList[burnN++];

      let wx2 = cx, wz2 = cz, h = 1.62, rad = 0.30;
      let gy=e.deckY??frame.floorY;
      if (kind === 1){
        h = 0.34; rad = 0.17;
      } else if (kind === 0 || kind === 2){
        const sc = fnum(e.look && e.look.scale, 1);
        h = 1.62 * sc; rad = 0.30 * sc;
      } else {
        // 车灯与轮胎烟使用同一车身朝向，倾覆、腾空及装载都沿用车身支撑点。
        const p=e.tow||e.rest||VehicleSupport.story(e);
        const hood=RigidSupport.point(p,0,.37,.48,b.hood);
        RigidSupport.point(p,-.34,.10,-.18,b.left);
        RigidSupport.point(p, .34,.10,-.18,b.right);
        wx2=hood.x;wz2=hood.z;gy=hood.y-.37;
        h=.74;rad=.52;
      }

      b.x = wx2; b.z = wz2; b.gy = gy;
      b.h = h; b.rad = rad; b.kind = kind;
      b.power = burn ? clamp(fnum(e.onFire && e.onFire.power, 1), 0.35, 1.4) : 0;
      b.charred = ch ? 1 : 0;
      b.isCar = isCar ? 1 : 0;

      if (d2 < nearestBurnD2){
        nearestBurnD2 = d2;
        nearestBurnX = wx2;
        nearestBurnY = gy + h * 0.55;
        nearestBurnZ = wz2;
      }
    }
  }

  function collectBurning(state){
    burnN = 0;
    nearestBurnD2 = 1e9;
    collectGroup(state.npcs, 0);
    collectGroup(state.cats, 1);
    collectGroup(state.owners, 2);
    collectGroup(state.cars, 3);
  }

  /* 火舌 + 火星：写进已有的 flameSys / sparkSys（不新增 draw call） */
  function emitBurnFlames(){
    if (!burnN) return 0;
    const t = frame.time;
    const lowEnd = frame.quality <= 0.62;
    const wet = weatherWet();
    let count = 0;
    for (let i = 0; i < burnN; i++){
      const b = burnList[i];
      if (b.power <= 0){
        /* 焦尸：只剩偶尔亮一下的余烬 */
        if (b.charred && !lowEnd && (frameN + i) % 7 === 0){
          flameSys.push(b.x + Math.sin(t * 1.7 + i) * 0.05, b.gy + 0.10,
            b.z + Math.cos(t * 1.3 + i) * 0.05, 1.0, 0.30, 0.08, 0.20, 0.16);
        }
        continue;
      }
      count++;
      const burnDense = burnN > 14;
      const n = lowEnd ? 3 : (burnDense ? (b.kind === 1 ? 5 : 7) : (b.kind === 1 ? 9 : (b.isCar ? 10 : 14)));
      /* 火舌必须长在身体“表面”：贴在中心会被身体几何挡住，
         看起来就只剩脚边两点光。1.7~2.1 倍半径刚好包住轮廓。 */
      const baseY = b.isCar ? b.h * 0.50 : b.h * 0.12;
      const topY  = b.isCar ? b.h * 1.20 : b.h * 1.12;
      for (let k = 0; k < n; k++){
        /* 每根火舌有自己的起始高度带，任何一帧都从脚烧到头 */
        const band = (k + 0.5) / n;
        const ph = (band + t * (0.20 + (k % 3) * 0.045) + i * 0.11) % 1;
        const ang = i * 1.7 + k * 2.39 + t * (0.55 + (k % 3) * 0.12);
        const radK = b.isCar ? 1.05 : (b.kind === 1 ? 1.70 : 1.72 + (k % 2) * 0.38);
        const rr = b.rad * radK * (0.86 + ph * 0.30);
        const px = b.x + Math.cos(ang) * rr + _wind.x * ph * 1.2;
        const pz = b.z + Math.sin(ang) * rr + _wind.z * ph * 1.2;
        const py = b.gy + baseY + ph * (topY - baseY);
        const a = Math.pow(1 - ph, 0.50) * (0.44 + 0.18 * b.power);
        const sz = (0.19 + b.rad * 0.86) * (1 - ph * 0.16);
        burnFlameSys.push(px, py, pz, 1.0, 0.56, 0.18, a * (1 - wet * 0.15), sz * 0.95);
      }
      /* 头顶 / 引擎盖上方再补一团，远看也知道“整个人在烧” */
      if (b.kind !== 1){
        const crown = b.gy + b.h * (b.isCar ? 1.02 : 1.06) +
          Math.sin(t * 7.3 + i) * 0.06;
        burnFlameSys.push(b.x + Math.sin(t * 5.1 + i) * b.rad * 0.30, crown,
          b.z + Math.cos(t * 4.7 + i) * b.rad * 0.30,
          1.0, 0.58, 0.20, 0.42, (0.30 + b.rad * 0.85) * 0.95);
        burnFlameSys.push(b.x, crown - 0.05, b.z, 1.0, 0.72, 0.34,
          0.22, (0.22 + b.rad * 0.65) * 0.95);
      }
      if (!lowEnd && (frameN + i * 3) % 4 === 0){
        const ph = (t * 2.3 + i * 0.53) % 1;
        sparkSys.push(b.x + Math.sin(t * 5.1 + i) * b.rad * (0.5 + ph),
          b.gy + b.h * 0.5 + ph * b.h * 1.3,
          b.z + Math.cos(t * 4.3 + i) * b.rad * (0.5 + ph),
          1.0, 0.58, 0.20, (1 - ph) * 0.8, 0.045);
      }
    }
    return count;
  }

  /* =========================================================
     混沌粒子池（固定容量；chPush 永不扩容）
     ========================================================= */
  function chRec(){
    return {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      life: 0, max: 1, size: 0, size1: 0,
      r: 1, g: 1, b: 1, a: 1,
      grav: 0, drag: 0, ground: 0, bounce: 0, smoke: 0
    };
  }
  function makeChPool(cap){
    const items = [];
    for (let i = 0; i < cap; i++) items.push(chRec());
    return { items: items, n: 0, cap: cap, peak: 0, dropped: 0 };
  }
  const poolBlastGlow  = makeChPool(MAX_BLAST_GLOW);
  const poolChaosSmoke = makeChPool(MAX_BLAST_SMOKE);

  function chPush(pool, x, y, z, vx, vy, vz, life, size, size1, r, g, b, a, grav, drag, ground, bounce, smoke){
    if (pool.n >= pool.cap){ pool.dropped++; return null; }
    const p = pool.items[pool.n++];
    if (pool.n > pool.peak) pool.peak = pool.n;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = p.max = life;
    p.size = size; p.size1 = size1;
    p.r = r; p.g = g; p.b = b; p.a = a;
    p.grav = grav; p.drag = drag;
    p.ground = ground; p.bounce = bounce; p.smoke = smoke ? 1 : 0;
    return p;
  }
  function glowPuff(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag, ground, bounce){
    return chPush(poolBlastGlow, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag, ground, bounce, 0);
  }
  function smokePuff(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav){
    return chPush(poolChaosSmoke, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, 1.35, 0, 0, 1);
  }

  function stepCh(pool, sys, dt){
    if (!sys) return;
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
      const grow = 1 - f;
      const sz = p.size + (p.size1 - p.size) * grow;
      const a = p.smoke
        ? p.a * Math.min(1, grow * 4.5) * Math.pow(f, 0.55)
        : p.a * Math.min(1, grow * 9 + 0.25) * Math.pow(f, 0.72);
      sys.push(p.x, p.y, p.z, p.r, p.g, p.b, a, sz);

      p.vy -= p.grav * dt;
      if (p.drag > 0){
        const k = 1 / (1 + p.drag * dt);
        p.vx *= k; p.vy *= k; p.vz *= k;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.ground){
        p.y = p.ground;
        if (p.bounce > 0 && Math.abs(p.vy) > 0.7){
          p.vy = -p.vy * p.bounce;
          p.vx *= 0.70; p.vz *= 0.70;
        } else {
          p.vy = 0; p.vx *= 0.80; p.vz *= 0.80;
        }
      }
    }
    sys.end();
  }

  /* =========================================================
     冲击波环 / 尘环：一个 InstancedMesh
     ========================================================= */
  const shockArr = [];
  for (let i = 0; i < MAX_SHOCK; i++) shockArr.push({ x: 0, z: 0, gy: 0, r0: 0, r1: 1, life: 0, max: 1, r: 1, g: 1, b: 1, air: 0 });
  let shockN = 0, shockPeak = 0, shockTotal = 0;

  function addShock(x, z, gy, r0, r1, life, r, g, b, air){
    if (shockN >= MAX_SHOCK) return;
    const s = shockArr[shockN++];
    s.x = x; s.z = z; s.gy = gy;
    s.r0 = Math.max(0.03, r0); s.r1 = Math.max(s.r0 + 0.1, r1);
    s.life = s.max = Math.max(0.08, life);
    s.r = r; s.g = g; s.b = b;
    s.air = air ? 1 : 0;
    shockTotal++;
    if (shockN > shockPeak) shockPeak = shockN;
  }

  function updateShock(dt){
    if (!shockMesh) return;
    let n = 0;
    for (let i = 0; i < shockN; i++){
      const s = shockArr[i];
      s.life -= dt;
      if (s.life <= 0){
        shockN--;
        shockArr[i] = shockArr[shockN];
        shockArr[shockN] = s;
        i--;
        continue;
      }
      const k = 1 - s.life / s.max;
      const rad = s.r0 + (s.r1 - s.r0) * (1 - Math.pow(1 - k, 2.2));
      if (s.air){
        /* 空中冲击波：竖直圆环，永远正对镜头，读起来是一圈向外炸开的气浪 */
        const ang = Math.atan2(frame.camera.position.x - s.x, frame.camera.position.z - s.z);
        _dummy.position.set(s.x, s.gy + 0.78 + n * 0.0015, s.z);
        _dummy.rotation.set(0, ang, 0);
        _dummy.scale.set(rad, rad, 1);
      } else {
        /* 贴地尘环：平躺，沿地面向外滚 */
        _dummy.position.set(s.x, s.gy + 0.030 + n * 0.0015, s.z);
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        _dummy.scale.set(rad, rad, 1);
      }
      _dummy.updateMatrix();
      shockMesh.setMatrixAt(n, _dummy.matrix);
      const a = Math.pow(1 - k, 1.5);
      _col.setRGB(s.r * a, s.g * a, s.b * a);
      shockMesh.setColorAt(n, _col);
      n++;
    }
    shockMesh.count = n;
    shockMesh.visible = n > 0;
    shockMesh.instanceMatrix.needsUpdate = true;
    if (shockMesh.instanceColor) shockMesh.instanceColor.needsUpdate = true;
  }

  /* =========================================================
     热浪扭曲：竖直透明面片，朝相机，向上流动的噪声
     ========================================================= */
  const HEAT_VS = [
    'attribute float aFade;',
    'varying float vFade;',
    'varying vec2 vUv;',
    'varying vec3 vW;',
    'void main(){',
    '  vUv = uv; vFade = aFade;',
    '  #ifdef USE_INSTANCING',
    '    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);',
    '  #else',
    '    vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  #endif',
    '  vW = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  const HEAT_FS = [
    'uniform float uTime;',
    'uniform float uOpacity;',
    'varying float vFade;',
    'varying vec2 vUv;',
    'varying vec3 vW;',
    'void main(){',
    '  float y = vUv.y;',
    '  float n1 = sin(y * 15.0 - uTime * 4.4 + vUv.x * 4.0 + vW.x * 1.3);',
    '  float n2 = sin(y * 8.5 - uTime * 2.6 + vUv.x * 2.2 + vW.z * 1.1);',
    '  float band = smoothstep(0.0, 0.20, y) * (1.0 - y);',
    '  float edge = smoothstep(0.0, 0.24, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));',
    '  float a = (n1 * 0.5 + 0.5) * (n2 * 0.5 + 0.5) * band * edge * vFade * uOpacity;',
    '  if (a < 0.002) discard;',
    '  gl_FragColor = vec4(1.0, 0.80, 0.56, a);',
    '}'
  ].join('\n');

  /* 冲击波贴图：软边圆环，硬几何环在室内会像一块玻璃板 */
  let _shockTex = null;
  function shockTexture(){
    if (_shockTex) return _shockTex;
    const c = canvas2(256, 256), g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 40, 128, 128, 126);
    gr.addColorStop(0.00, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0)');
    gr.addColorStop(0.68, 'rgba(255,255,255,.16)');
    gr.addColorStop(0.78, 'rgba(255,255,255,.95)');
    gr.addColorStop(0.85, 'rgba(255,255,255,.40)');
    gr.addColorStop(0.92, 'rgba(255,255,255,.10)');
    gr.addColorStop(1.00, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    /* 一点点不规则，免得像 CAD 画的圆 */
    for (let i = 0; i < 26; i++){
      const a = Math.random() * Math.PI * 2;
      const rr = 128 + (Math.random() - 0.5) * 10;
      const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr;
      const g2 = g.createRadialGradient(x, y, 0, x, y, 7 + Math.random() * 10);
      g2.addColorStop(0, 'rgba(255,255,255,.16)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = g2;
      g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.fill();
    }
    _shockTex = new THREE.CanvasTexture(c);
    _shockTex.encoding = THREE.sRGBEncoding;
    return _shockTex;
  }

  function buildHeat(){
    const geo = new THREE.PlaneGeometry(1, 1);
    const fade = new Float32Array(MAX_HEAT);
    geo.setAttribute('aFade', new THREE.InstancedBufferAttribute(fade, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.055 },
        // The native material reads a falloff map in place of the WebGL heat shader.
        uMap: { value: glowTexture() }
      },
      vertexShader: HEAT_VS,
      fragmentShader: HEAT_FS,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false
    });
    heatMesh = new THREE.InstancedMesh(geo, mat, MAX_HEAT);
    heatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    heatMesh.frustumCulled = false;
    heatMesh.count = 0;
    heatMesh.visible = false;
    heatMesh.renderOrder = 4;
    heatMesh.userData.fx3 = 'heat';
    heatMesh.castShadow = false;
    heatMesh.receiveShadow = false;
    frame.scene.add(heatMesh);
  }

  function updateHeat(dt){
    if (!heatMesh) return;
    const n = Math.min(MAX_HEAT, heatN);
    const cam = frame.camera.position;
    for (let i = 0; i < n; i++){
      const h = heatList[i];
      const ang = Math.atan2(cam.x - h.x, cam.z - h.z);
      _dummy.position.set(h.x, h.gy + h.h * 0.5, h.z);
      _dummy.rotation.set(0, ang, 0);
      _dummy.scale.set(h.w, h.h, 1);
      _dummy.updateMatrix();
      heatMesh.setMatrixAt(i, _dummy.matrix);
      heatMesh.geometry.attributes.aFade.array[i] = h.k * (0.75 + 0.25 * Math.sin(frame.time * 7.3 + h.seed))
        * (Graphics.level>=2 ? .44 : 1);
    }
    heatMesh.count = n;
    heatMesh.visible = n > 0;
    heatMesh.instanceMatrix.needsUpdate = true;
    heatMesh.geometry.attributes.aFade.needsUpdate = true;
    heatMesh.material.uniforms.uTime.value = frame.time;
  }

  /* =========================================================
     地面焦痕：暗色贴花 + 一点余烬色，雨里慢慢淡掉
     ========================================================= */
  const scorchArr = [];
  for (let i = 0; i < MAX_SCORCH; i++) scorchArr.push({ x: 0, z: 0, gy: 0, r: 1, life: 0, max: 1 });
  let scorchN = 0, scorchNext = 0, scorchPeak = 0;
  let lastScorchT = -99;

  function addScorch(x, z, gy, r, life){
    let s = null;
    if (scorchN < MAX_SCORCH){
      s = scorchArr[scorchN++];
    } else {
      /* 满了就替换剩余寿命最短的那一块；不扩容 */
      let worst = 0;
      for (let i = 1; i < MAX_SCORCH; i++) if (scorchArr[i].life < scorchArr[worst].life) worst = i;
      s = scorchArr[worst];
      scorchNext++;
    }
    s.x = x; s.z = z; s.gy = gy;
    s.r = Math.max(0.25, r);
    s.life = s.max = Math.max(1, life);
    if (scorchN > scorchPeak) scorchPeak = scorchN;
  }

  function scorchTexture(){
    const c = canvas2(128, 128), g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, 'rgba(14,10,7,.92)');
    gr.addColorStop(0.45, 'rgba(24,16,11,.58)');
    gr.addColorStop(0.78, 'rgba(34,22,14,.22)');
    gr.addColorStop(1, 'rgba(34,22,14,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 12; i++){
      const a = Math.random() * Math.PI * 2, rr = 6 + Math.random() * 40;
      const x = 64 + Math.cos(a) * rr, y = 64 + Math.sin(a) * rr;
      const g2 = g.createRadialGradient(x, y, 0, x, y, 4 + Math.random() * 13);
      g2.addColorStop(0, 'rgba(10,7,5,.45)');
      g2.addColorStop(1, 'rgba(10,7,5,0)');
      g.fillStyle = g2;
      g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 14; i++){
      const a = Math.random() * Math.PI * 2, rr = 8 + Math.random() * 45;
      const x = 64 + Math.cos(a) * rr, y = 64 + Math.sin(a) * rr;
      g.fillStyle = 'rgba(255,' + (90 + ((Math.random() * 70) | 0)) + ',30,' + (0.18 + Math.random() * 0.30).toFixed(2) + ')';
      g.beginPath(); g.arc(x, y, 0.8 + Math.random() * 1.8, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const SCORCH_VS = [
    'attribute float aFade;',
    'varying float vFade;',
    'varying vec2 vUv;',
    'void main(){',
    '  vUv = uv; vFade = aFade;',
    '  #ifdef USE_INSTANCING',
    '    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);',
    '  #else',
    '    vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  #endif',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');
  const SCORCH_FS = [
    'uniform sampler2D uMap;',
    'uniform float uOpacity;',
    'varying float vFade;',
    'varying vec2 vUv;',
    'void main(){',
    '  vec4 tx = texture2D(uMap, vUv);',
    '  float a = tx.a * vFade * uOpacity;',
    '  if (a < 0.004) discard;',
    '  gl_FragColor = vec4(tx.rgb, a);',
    '}'
  ].join('\n');

  function buildScorch(){
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const fade = new Float32Array(MAX_SCORCH);
    geo.setAttribute('aFade', new THREE.InstancedBufferAttribute(fade, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: scorchTexture() },
        uOpacity: { value: 0.62 }
      },
      vertexShader: SCORCH_VS,
      fragmentShader: SCORCH_FS,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      fog: false
    });
    scorchMesh = new THREE.InstancedMesh(geo, mat, MAX_SCORCH);
    scorchMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scorchMesh.frustumCulled = false;
    scorchMesh.count = 0;
    scorchMesh.visible = false;
    scorchMesh.renderOrder = 2;
    scorchMesh.userData.fx3 = 'scorch';
    scorchMesh.roadSurface=true;
    scorchMesh.castShadow = false;
    scorchMesh.receiveShadow = false;
    frame.scene.add(scorchMesh);
  }

  function updateScorch(dt){
    if (!scorchMesh) return;
    let n = 0;
    for (let i = 0; i < scorchN; i++){
      const s = scorchArr[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      const f = clamp(s.life / s.max, 0, 1);
      _dummy.position.set(s.x, s.gy + 0.018 + n * 0.0008, s.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(s.r, 1, s.r);
      _dummy.updateMatrix();
      scorchMesh.setMatrixAt(n, _dummy.matrix);
      scorchMesh.geometry.attributes.aFade.array[n] = Math.min(1, f * 2.4) * 0.95;
      n++;
      if (s.life <= 0 && i === scorchN - 1) scorchN--;
    }
    scorchMesh.count = n;
    scorchMesh.visible = n > 0;
    scorchMesh.instanceMatrix.needsUpdate = true;
    scorchMesh.geometry.attributes.aFade.needsUpdate = true;
  }

  /* =========================================================
     漫画“轰!”字：canvas 程序化，四种字轮换
     ========================================================= */
  const COMIC_WORDS = ['轰!', '砰!', '嘭!', 'BANG!'];
  const comicArr = [];
  for (let i = 0; i < MAX_BOOM; i++) comicArr.push({ x: 0, z: 0, y: 0, life: 0, max: 1, rot: 0, tex: 0, scale: 1 });
  let comicNext = 0;

  function comicTexture(txt){
    const W = 512, H = 320;
    const c = canvas2(W, H), g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.save();
    g.translate(W / 2, H / 2 - 6);
    function burst(radius, spikes, inner){
      g.beginPath();
      for (let i = 0; i < spikes * 2; i++){
        const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const rr = (i % 2 === 0) ? radius : radius * inner;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    }
    /* 黑边 → 橙 → 黄 → 白热核心 */
    burst(146, 17, 0.62); g.fillStyle = '#160d06'; g.fill();
    burst(138, 17, 0.64); g.fillStyle = '#ff5a12'; g.fill();
    burst(120, 15, 0.66); g.fillStyle = '#ffc21e'; g.fill();
    burst(96, 13, 0.70); g.fillStyle = '#fff4c2'; g.fill();
    /* 墨点 */
    g.fillStyle = 'rgba(20,10,4,.55)';
    for (let i = 0; i < 18; i++){
      const a = Math.random() * Math.PI * 2, rr = 88 + Math.random() * 56;
      g.beginPath(); g.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.72,
        1 + Math.random() * 3.4, 0, Math.PI * 2); g.fill();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fs = txt.length > 3 ? 96 : 150;
    g.font = '900 ' + fs + 'px ' + FONT_STACK;
    g.lineJoin = 'round';
    g.lineWidth = 24;
    g.strokeStyle = '#1a0c04';
    g.strokeText(txt, 0, 6);
    g.lineWidth = 8;
    g.strokeStyle = '#7a2a06';
    g.strokeText(txt, 0, 6);
    g.fillStyle = '#fffbe8';
    g.fillText(txt, 0, 6);
    g.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  let comicTex = [];
  function buildComic(){
    comicTex = COMIC_WORDS.map(w => comicTexture(w));
    comicSprites = [];
    for (let i = 0; i < MAX_BOOM; i++){
      const mat = new THREE.SpriteMaterial({
        map: comicTex[i % comicTex.length],
        transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = 26;
      sp.userData.fx3 = 'comic';
      sp.scale.set(0.01, 0.01, 1);
      frame.scene.add(sp);
      comicSprites.push(sp);
    }
  }

  function comicBoom(x, z, gy, power){
    if (!comicSprites.length) return;
    /* 大字按威力选，但槽位优先取空闲槽或轮询分配，连爆时不会互相顶掉 */
    const wordIdx = power >= 1.0 ? 0 : (power >= 0.75 ? 1 : (power >= 0.5 ? 2 : 3));
    let slot = -1;
    for (let k = 0; k < comicArr.length; k++){
      if (comicArr[k].life <= 0){ slot = k; break; }
    }
    if (slot < 0) slot = comicNext % comicArr.length;
    comicNext++;
    const r = comicArr[slot];
    r.x = x; r.z = z;
    r.y = gy + 1.9 + Math.random() * 0.7;
    r.life = r.max = 0.78 + 0.22 * power;
    r.rot = (Math.random() - 0.5) * 0.34;
    r.tex = wordIdx;
    r.scale = (0.82 + 0.42 * power) * (0.9 + Math.random() * 0.25);
    const sp = comicSprites[slot];
    if (sp && comicTex[wordIdx] && sp.material.map !== comicTex[wordIdx]){
      sp.material.map = comicTex[wordIdx];
      sp.material.needsUpdate = true;
    }
  }

  function updateComic(dt){
    for (let i = 0; i < comicArr.length; i++){
      const r = comicArr[i];
      const sp = comicSprites[i];
      if (!sp) continue;
      if (r.life <= 0){ sp.visible = false; continue; }
      r.life -= dt;
      if (r.life <= 0){ sp.visible = false; continue; }
      const f = r.life / r.max;
      const grow = 1 - f;
      /* 先冲过头再回落：漫画字的“啪”一下 */
      const pop = grow < 0.22
        ? 0.55 + grow / 0.22 * 0.75
        : 1.30 - Math.min(0.30, (grow - 0.22) * 0.55);
      const s = r.scale * pop;
      sp.scale.set(s * 1.6, s, 1);
      sp.position.set(r.x, r.y + grow * 0.55, r.z);
      sp.material.rotation = r.rot;
      sp.material.opacity = Math.min(1, f * 4.5) * (0.92 + 0.08 * Math.sin(frame.time * 30 + i));
      sp.visible = true;
    }
  }

  /* =========================================================
     爆炸速度线：从爆心向外抽的短线段，加法混合
     ========================================================= */
  const speedArr = [];
  for (let i = 0; i < MAX_SPEEDLINE; i++) speedArr.push({ x: 0, z: 0, gy: 0, ang: 0, r0: 0, r1: 1, h: 0, len: 1, life: 0, max: 1, r: 1, g: 1, b: 1 });
  let speedN = 0;

  function buildSpeedLines(){
    const pos = new Float32Array(MAX_SPEEDLINE * 2 * 3);
    const col = new Float32Array(MAX_SPEEDLINE * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    speedLines = new THREE.LineSegments(geo, mat);
    speedLines.frustumCulled = false;
    speedLines.renderOrder = 6;
    speedLines.userData.fx3 = 'speedlines';
    speedLines.visible = false;
    frame.scene.add(speedLines);
  }

  function spawnSpeedLines(x, z, gy, R, power){
    const n = frame.quality <= 0.62 ? 4 : 9;
    for (let k = 0; k < n && speedN < MAX_SPEEDLINE; k++){
      const s = speedArr[speedN++];
      s.x = x; s.z = z; s.gy = gy;
      s.ang = Math.random() * Math.PI * 2;
      s.r0 = R * (0.30 + Math.random() * 0.30);
      s.r1 = R * (0.85 + Math.random() * 0.45);
      s.h = 0.15 + Math.random() * 2.1;
      s.len = (0.45 + Math.random() * 1.25) * (0.6 + power);
      s.life = s.max = 0.14 + Math.random() * 0.14;
      s.r = 1.0; s.g = 0.86 + Math.random() * 0.14; s.b = 0.62 + Math.random() * 0.24;
    }
  }

  function updateSpeedLines(dt){
    if (!speedLines) return;
    const geoPos = speedLines.geometry.attributes.position.array;
    const geoCol = speedLines.geometry.attributes.color.array;
    let n = 0;
    for (let i = 0; i < speedN; i++){
      const s = speedArr[i];
      s.life -= dt;
      if (s.life <= 0){
        speedN--;
        speedArr[i] = speedArr[speedN];
        speedArr[speedN] = s;
        i--;
        continue;
      }
      const k = 1 - s.life / s.max;
      const rr = s.r0 + (s.r1 - s.r0) * k;
      const ca = Math.cos(s.ang), sa = Math.sin(s.ang);
      const tail = Math.max(s.r0 * 0.4, rr - s.len * (0.4 + k * 0.9));
      const i6 = n * 6;
      geoPos[i6] = s.x + ca * rr;
      geoPos[i6 + 1] = s.gy + s.h;
      geoPos[i6 + 2] = s.z + sa * rr;
      geoPos[i6 + 3] = s.x + ca * tail;
      geoPos[i6 + 4] = s.gy + s.h - 0.02;
      geoPos[i6 + 5] = s.z + sa * tail;
      const a = Math.pow(1 - k, 1.1);
      geoCol[i6] = s.r * a; geoCol[i6 + 1] = s.g * a; geoCol[i6 + 2] = s.b * a;
      geoCol[i6 + 3] = 0; geoCol[i6 + 4] = 0; geoCol[i6 + 5] = 0;
      n++;
    }
    speedLines.geometry.setDrawRange(0, n * 2);
    speedLines.visible = n > 0;
    speedLines.geometry.attributes.position.needsUpdate = true;
    speedLines.geometry.attributes.color.needsUpdate = true;
  }

  /* =========================================================
     G.debris：五类 InstancedMesh（物理由 CX 积分，这里只渲染）
     ========================================================= */
  const DEBRIS_KINDS = ['wood', 'glass', 'metal', 'stone', 'flesh'];
  const debrisCounts = [0, 0, 0, 0, 0];
  let debrisActive = 0, debrisPeak = 0;

  function debrisKindIndex(k){
    const i = DEBRIS_KINDS.indexOf(k);
    return i < 0 ? 0 : i;
  }
  function debrisSize(v){
    let s = fnum(v, 0.14);
    if (s > 1.5) s /= 40;          /* 兼容以像素传 size 的调用 */
    return clamp(s, 0.035, 0.65);
  }

  function buildDebris(){
    debrisMeshes = [];
    const geos = [
      ensureWhiteColors(new THREE.BoxGeometry(1, 0.26, 0.52)),
      ensureWhiteColors(new THREE.BoxGeometry(1, 0.55, 0.055)),
      ensureWhiteColors(new THREE.BoxGeometry(0.82, 0.45, 0.62)),
      ensureWhiteColors(new THREE.DodecahedronGeometry(0.55, 0)),
      ensureWhiteColors(new THREE.SphereGeometry(0.5, 6, 4))
    ];
    const mats = [
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.02, flatShading: true, vertexColors: true, emissive: 0x0a0705, emissiveIntensity: 1 }),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.10, metalness: 0.82, flatShading: true, vertexColors: true, transparent: true, opacity: 0.82, emissive: 0x102a36, emissiveIntensity: 1.1 }),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.72, flatShading: true, vertexColors: true, emissive: 0x0a0a0c, emissiveIntensity: 1 }),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.01, flatShading: true, vertexColors: true, emissive: 0x080808, emissiveIntensity: 1 }),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.04, flatShading: true, vertexColors: true, emissive: 0x120403, emissiveIntensity: 1 })
    ];
    for (let k = 0; k < 5; k++){
      const mesh = new THREE.InstancedMesh(geos[k], mats[k], DEBRIS_CAP);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = (k !== 1);
      mesh.receiveShadow = true;
      mesh.renderOrder = 5;
      mesh.userData.fx3 = 'debris';
      for (let i = 0; i < DEBRIS_CAP; i++) mesh.setColorAt(i, _col.setRGB(0, 0, 0));
      mesh.instanceColor.needsUpdate = true;
      frame.scene.add(mesh);
      debrisMeshes.push(mesh);
    }
  }

  // 模拟持有碎片，绘制只记前一个可见姿态，供扬尘判断反弹。
  const lastMotion=new WeakMap();
  function updateDebris(dt,state){
    if (!debrisMeshes.length) return;
    debrisCounts.fill(0);
    const list=state.debris;
    let shown = 0;

    if (list){
      const curFloor = frame.simFloor;
      const max = Math.min(list.length, DEBRIS_CAP);
      for (let i = 0; i < max; i++){
        const d=list[i];
        if(d.scope!==state.scope||d.floor!==curFloor)continue;
        const k = debrisKindIndex(d.kind);
        if (debrisCounts[k] >= DEBRIS_CAP) continue;
        const idx = debrisCounts[k]++;
        const size = debrisSize(d.size);
        const zz = fnum(d.z, 0);
        const baseY=d.base;
        const px = w3x(fnum(d.x, 0)), pz = w3z(fnum(d.y, 0));
        const rot = fnum(d.rot, 0);
        /* 每块碎片一个稳定的翻滚轴：只靠 rot 会像陀螺，加一点固定斜轴更像碎块 */
        const tilt = ((i * 37) % 17) / 17 * Math.PI * 2;
        _dummy.position.set(px, baseY + Math.max(-0.05, zz), pz);
        _dummy.rotation.set(rot * 1.35 + tilt, rot, rot * 0.75 - tilt * 0.5);
        _dummy.scale.set(size, size, size);
        _dummy.updateMatrix();
        const mesh = debrisMeshes[k];
        mesh.setMatrixAt(idx, _dummy.matrix);

        const life = fnum(d.life, 1), maxLife = fnum(d.max, 0);
        let fade = 1;
        if (maxLife > 0.01 && maxLife < 900) fade = clamp(life / maxLife * 1.6, 0, 1);
        const c = col3(d.color, k === 1 ? 0xbfe8f2 : 0x6b5a44);
        /* 烧过的碎片更黑；玻璃保持反光 */
        const dim = k === 1 ? 0.82 + 0.18 * fade : 0.34 + 0.66 * fade;
        mesh.setColorAt(idx, _col.setRGB(c.r * dim, c.g * dim, c.b * dim));

        /* 落地 / 反弹的扬尘：只读 CX 已经算好的 z / vz，不再积分 */
        let previous=lastMotion.get(d);
        if(previous){
          const {z:prevZ,vz:prevVz}=previous;
          if (prevZ > 0.035 && zz <= 0.035 && fnum(d.vz, 0) <= 0.2){
            if (frame.quality > 0.55){
              const n = k === 3 ? 3 : 2;
              for (let q = 0; q < n; q++){
                const a = Math.random() * Math.PI * 2, rr = Math.random() * 0.18;
                smokePuff(px + Math.cos(a) * rr, baseY + 0.05 + Math.random() * 0.06, pz + Math.sin(a) * rr,
                  Math.cos(a) * (0.5 + Math.random() * 0.8), 0.25 + Math.random() * 0.4, Math.sin(a) * (0.5 + Math.random() * 0.8),
                  0.55 + Math.random() * 0.45, 0.10 + size * 0.5, 0.38 + size * 0.8,
                  0.42, 0.36, 0.28, 0.20, 1.8);
              }
            }
          } else if (prevVz < -1.2 && fnum(d.vz, 0) > 0.25){
            smokePuff(px, baseY + 0.06, pz, (Math.random() - 0.5) * 0.7, 0.35,
              (Math.random() - 0.5) * 0.7, 0.45, 0.12, 0.42, 0.38, 0.33, 0.26, 0.18, 1.6);
          }
        }else{
          previous={};
          lastMotion.set(d,previous);
        }
        previous.z=zz;
        previous.vz=d.vz;

        /* 玻璃反光：飞得快的玻璃碴闪一下（进入爆炸辉光池） */
        if (k === 1 && frame.quality > 0.58 && Math.random() < dt * 2){
          const spd = Math.abs(fnum(d.vx, 0)) + Math.abs(fnum(d.vy, 0)) + Math.abs(fnum(d.vz, 0));
          if (spd > 1.5){
            glowPuff(px, baseY + Math.max(0.03, zz) + 0.03, pz,
              0, 0.1, 0, 0.16 + Math.random() * 0.14,
              0.045 + size * 0.25, 0.02, 0.78, 0.94, 1.0, 0.9, 4, 0.5, baseY, 0.2);
          }
        }
        shown++;
      }
    }

    for (let k = 0; k < 5; k++){
      const mesh = debrisMeshes[k];
      mesh.count = debrisCounts[k];
      mesh.visible = debrisCounts[k] > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    debrisActive = shown;
    if (shown > debrisPeak) debrisPeak = shown;
  }

  /* =========================================================
     爆炸事件 + 持续余烬 / 黑烟
     ========================================================= */
  const blastArr = [];
  for (let i = 0; i < MAX_BLAST; i++){
    blastArr.push({ x: 0, z: 0, gy: 0, R: 1, power: 1, life: 0, max: 1.35, emitT: 0, seed: 0, birth: 0 });
  }
  const blastPool = { n: 0, peak: 0, total: 0, nextBirth: 0 };

  function allocBlast(){
    let b;
    if (blastPool.n < MAX_BLAST){
      b = blastArr[blastPool.n++];
    } else {
      let oldest = 0;
      for (let i = 1; i < MAX_BLAST; i++) if (blastArr[i].birth < blastArr[oldest].birth) oldest = i;
      b = blastArr[oldest];
    }
    if (blastPool.n > blastPool.peak) blastPool.peak = blastPool.n;
    blastPool.total++;
    b.birth = ++blastPool.nextBirth;
    return b;
  }

  function fireBlast(wx,wz,gy,R,power){
    const b = allocBlast();
    b.x = wx; b.z = wz; b.gy = gy;
    b.R = R; b.power = power;
    b.life = b.max = 1.15 + 0.55 * power;
    b.emitT = 0;
    b.seed = Math.random() * 10;

    const cam = frame.camera.position;
    const distCam = Math.sqrt((wx - cam.x) * (wx - cam.x) + (wz - cam.z) * (wz - cam.z));
    frame.flashAmt = Math.max(frame.flashAmt, (0.30 + 0.34 * power) * clamp(1 - distCam / 46, 0.10, 1));

    /* 冲击波：白热快环 + 橙色主环 + 贴地尘环 */
    addShock(wx, wz, gy, 0.20, R * 0.72, 0.22, 1.0, 0.94, 0.76, 1);
    addShock(wx, wz, gy, 0.12, R * 1.02, 0.42, 1.0, 0.58, 0.20, 1);
    addShock(wx, wz, gy, R * 0.26, R * 1.10, 0.85, 0.26, 0.21, 0.15, 0);

    addScorch(wx, wz, gy, R * 0.62, 14);
    comicBoom(wx, wz, gy, power);
    spawnSpeedLines(wx, wz, gy, R, power);

    function rndDir(){
      const a = Math.random() * Math.PI * 2;
      const el = Math.random() * 1.35;
      return { a: a, ce: Math.cos(el), se: Math.sin(el) };
    }
    let d;

    /* 白热核心：短命、巨大、贴着爆心 */
    for (let i = 0; i < 15; i++){
      d = rndDir();
      const spd = (1.2 + Math.random() * 5.0) * (0.5 + power);
      glowPuff(wx + (Math.random() - 0.5) * 0.25, gy + 0.45 + Math.random() * 0.55, wz + (Math.random() - 0.5) * 0.25,
        Math.cos(d.a) * d.ce * spd, d.se * spd + 1.2, Math.sin(d.a) * d.ce * spd,
        0.13 + Math.random() * 0.15, 0.40 + 0.55 * power, 1.1 + 0.7 * power,
        1.0, 0.93, 0.74, 0.80, 0, 3.0, gy, 0);
    }

    /* 橙焰：分层颜色，向外撕开 */
    const fcols = [[1.0, 0.86, 0.44], [1.0, 0.62, 0.18], [1.0, 0.39, 0.07], [0.90, 0.20, 0.04]];
    for (let i = 0; i < 64; i++){
      d = rndDir();
      const spd = (3.5 + Math.random() * 11.0) * (0.5 + power);
      const c = fcols[(Math.random() * fcols.length) | 0];
      glowPuff(wx + (Math.random() - 0.5) * 0.4, gy + 0.55 + Math.random() * 0.5, wz + (Math.random() - 0.5) * 0.4,
        Math.cos(d.a) * d.ce * spd, d.se * spd + 2.0, Math.sin(d.a) * d.ce * spd,
        0.30 + Math.random() * 0.55, (0.30 + Math.random() * 0.45) * (0.7 + power),
        0.85 + power, c[0], c[1], c[2], 0.72, -1.4, 1.5, gy, 0.25);
    }

    /* 深红余焰 */
    for (let i = 0; i < 20; i++){
      d = rndDir();
      const spd = (2.0 + Math.random() * 6.0) * (0.5 + power);
      glowPuff(wx, gy + 0.7 + Math.random() * 0.6, wz,
        Math.cos(d.a) * d.ce * spd, d.se * spd + 1.4, Math.sin(d.a) * d.ce * spd,
        0.45 + Math.random() * 0.55, 0.5 + Math.random() * 0.7, 1.2 + power,
        0.55, 0.14, 0.04, 0.62, -1.8, 2.0, gy, 0.2);
    }

    /* 黑烟：先一团贴地，再往上翻 */
    for (let i = 0; i < 34; i++){
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * R * 0.55;
      smokePuff(wx + Math.cos(a) * rr, gy + 0.55 + Math.random() * 1.3, wz + Math.sin(a) * rr,
        Math.cos(a) * (0.6 + Math.random() * 2.2), 1.1 + Math.random() * 1.7, Math.sin(a) * (0.6 + Math.random() * 2.2),
        1.1 + Math.random() * 1.3, 0.35 + Math.random() * 0.45, 1.5 + Math.random() * 1.6,
        0.15, 0.14, 0.13, 0.30, -1.35);
    }

    /* 火星拖尾：每颗火星两个点，尾巴淡、头亮 */
    for (let i = 0; i < 30; i++){
      d = rndDir();
      const spd = (7.0 + Math.random() * 16.0) * (0.5 + power);
      const vx = Math.cos(d.a) * d.ce * spd;
      const vy = d.se * spd + 1.0;
      const vz = Math.sin(d.a) * d.ce * spd;
      const life = 0.28 + Math.random() * 0.42;
      glowPuff(wx, gy + 0.5 + Math.random() * 0.8, wz, vx, vy, vz,
        life, 0.055 + Math.random() * 0.055, 0.02,
        1.0, 0.72, 0.28, 0.95, 13, 0.35, gy, 0.4);
      glowPuff(wx - vx * 0.018, gy + 0.5 - vy * 0.018, wz - vz * 0.018, vx * 0.92, vy * 0.92, vz * 0.92,
        life * 0.8, 0.085, 0.02, 1.0, 0.44, 0.10, 0.30, 12, 0.4, gy, 0.3);
    }

    /* 地面尘环：向外滚的土黄烟 */
    for (let i = 0; i < 20; i++){
      const a = Math.random() * Math.PI * 2;
      const rr = R * (0.15 + Math.random() * 0.55);
      const spd = 1.6 + Math.random() * 2.8;
      smokePuff(wx + Math.cos(a) * rr, gy + 0.06 + Math.random() * 0.10, wz + Math.sin(a) * rr,
        Math.cos(a) * spd, 0.25 + Math.random() * 0.55, Math.sin(a) * spd,
        0.55 + Math.random() * 0.55, 0.20 + Math.random() * 0.20, 0.75 + Math.random() * 0.55,
        0.48, 0.42, 0.33, 0.24, 1.8);
    }

    /* 玻璃反光：冷蓝白亮点，和橙火对比 */
    for (let i = 0; i < 12; i++){
      d = rndDir();
      const spd = (4.0 + Math.random() * 9.0) * (0.5 + power);
      glowPuff(wx + (Math.random() - 0.5) * 0.8, gy + 0.4 + Math.random() * 1.4, wz + (Math.random() - 0.5) * 0.8,
        Math.cos(d.a) * d.ce * spd, d.se * spd + 1.0, Math.sin(d.a) * d.ce * spd,
        0.35 + Math.random() * 0.55, 0.05 + Math.random() * 0.09, 0.02,
        0.78, 0.94, 1.0, 0.95, 7.5, 0.5, gy, 0.3);
    }

    return b;
  }

  /* =========================================================
     火被雨/雪浇灭：白汽 + 余烟（视觉和天气玩法对上）
     ========================================================= */
  function extinguished(f){
    if(!frame.ready)return;
    const fx = w3x(f.x), fz = w3z(f.y);
    const gy = f.base;
    const wetK = weatherWet() > 0.25;
    const n = wetK ? 5 : 1;
    for (let k = 0; k < n; k++){
      const a = Math.random() * Math.PI * 2, rr = Math.random() * 0.55;
      smokePuff(fx + Math.cos(a) * rr, gy + 0.25 + Math.random() * 0.5, fz + Math.sin(a) * rr,
        Math.cos(a) * 0.45, 1.0 + Math.random() * 0.9, Math.sin(a) * 0.45,
        0.9 + Math.random() * 0.8, 0.18 + Math.random() * 0.14, 0.8 + Math.random() * 0.5,
        wetK ? 0.80 : 0.36, wetK ? 0.84 : 0.34, wetK ? 0.88 : 0.32,
        wetK ? 0.34 : 0.16, -1.2);
    }
    if (!wetK && frame.quality > 0.62){
      for (let k = 0; k < 3; k++){
        glowPuff(fx + (Math.random() - 0.5) * 0.3, gy + 0.15 + Math.random() * 0.3, fz + (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 1.2, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 1.2,
          0.35 + Math.random() * 0.35, 0.05, 0.02, 1.0, 0.52, 0.16, 0.9, 10, 0.5, gy, 0.3);
      }
    }
  }

  /* =========================================================
     燃烧实体的烟：黑烟、轮胎烟、焦尸细烟
     ========================================================= */
  function emitBurnSmoke(dt){
    if (!burnN) return;
    const lowEnd = frame.quality <= 0.62;
    for (let i = 0; i < burnN; i++){
      const b = burnList[i];
      if (b.power > 0){
        if (Math.random() < dt * (lowEnd ? 3 : (burnN > 14 ? 4 : 6)) * b.power){
          smokePuff(b.x + (Math.random() - 0.5) * b.rad * 1.1,
            b.gy + b.h * (0.72 + Math.random() * 0.3),
            b.z + (Math.random() - 0.5) * b.rad * 1.1,
            _wind.x * 0.9 + (Math.random() - 0.5) * 0.35,
            0.95 + Math.random() * 0.9,
            _wind.z * 0.9 + (Math.random() - 0.5) * 0.35,
            0.9 + Math.random() * 0.6,
            0.22 + b.rad * 0.35, 1.0 + b.rad,
            0.17, 0.16, 0.15, 0.26, -1.1);
        }
        if (b.isCar && !lowEnd && Math.random() < dt * 5){
          for (let s = 0; s < 2; s++){
            const tire=s===0?b.left:b.right;
            smokePuff(tire.x, tire.y, tire.z,
              (Math.random() - 0.5) * 0.4 + _wind.x * 0.5,
              0.35 + Math.random() * 0.45,
              (Math.random() - 0.5) * 0.4 + _wind.z * 0.5,
              0.8 + Math.random() * 0.6, 0.14, 0.7,
              0.24, 0.23, 0.23, 0.22, -0.6);
          }
        }
      }
      /* 焦尸：细而直的一缕，说明它还在冒烟 */
      if (b.charred && b.power <= 0 && Math.random() < dt * (lowEnd ? 1.6 : 3.2)){
        smokePuff(b.x + (Math.random() - 0.5) * 0.12, b.gy + b.h * 0.35,
          b.z + (Math.random() - 0.5) * 0.12,
          _wind.x * 0.8 + (Math.random() - 0.5) * 0.12,
          0.55 + Math.random() * 0.45,
          _wind.z * 0.8 + (Math.random() - 0.5) * 0.12,
          1.2 + Math.random() * 0.7, 0.10, 0.5,
          0.26, 0.25, 0.24, 0.18, -1.0);
      }
    }
  }

  /* =========================================================
     混沌总更新：爆炸余烬 → 烟 → 环/热浪/漫画/速度线/碎片/焦痕
     ========================================================= */
  function updateChaos(dt, state){
    frameN++;
    /* 1) 爆炸事件推进 + 持续余烟/火星 */
    let bestB = null, bestD = 1e9;
    for (let i = 0; i < blastPool.n; i++){
      const b = blastArr[i];
      b.life -= dt;
      if (b.life <= 0){
        blastPool.n--;
        blastArr[i] = blastArr[blastPool.n];
        blastArr[blastPool.n] = b;
        i--;
        continue;
      }
      const dcx = b.x - frame.camera.position.x, dcz = b.z - frame.camera.position.z;
      const d2 = dcx * dcx + dcz * dcz;
      if (d2 < bestD){ bestD = d2; bestB = b; }

      b.emitT -= dt;
      if (b.emitT <= 0 && b.life > 0.22){
        b.emitT = 0.06;
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * b.R * 0.55;
        smokePuff(b.x + Math.cos(a) * rr, b.gy + 0.9 + Math.random() * 1.6, b.z + Math.sin(a) * rr,
          _wind.x * 0.6 + (Math.random() - 0.5) * 0.55,
          1.2 + Math.random() * 1.1,
          _wind.z * 0.6 + (Math.random() - 0.5) * 0.55,
          1.2 + Math.random() * 1.1, 0.45 + Math.random() * 0.5, 1.5 + Math.random() * 1.2,
          0.15, 0.14, 0.13, 0.20, -1.2);
        if (Math.random() < 0.7){
          glowPuff(b.x + (Math.random() - 0.5) * b.R, b.gy + 0.4 + Math.random() * 1.2,
            b.z + (Math.random() - 0.5) * b.R,
            (Math.random() - 0.5) * 1.6, 2.1 + Math.random() * 2.8, (Math.random() - 0.5) * 1.6,
            0.45 + Math.random() * 0.5, 0.05, 0.02, 1.0, 0.55, 0.18, 0.85, 11, 0.4, b.gy, 0.3);
        }
      }
    }

    /* 2) 燃烧实体的黑烟 / 轮胎烟 / 焦尸细烟 */
    emitBurnSmoke(dt);

    /* 3) 火球 / 火星 / 烟：写进两个固定池 */
    stepCh(poolBlastGlow, blastGlowSys, dt);
    stepCh(poolChaosSmoke, chaosSmokeSys, dt);

    /* 4) 独立爆炸余光（离镜头最近的那次） */
    frame.blastLight.intensity=0;
    if (bestB && bestD < 42 * 42){
      const lifeK = clamp(bestB.life / bestB.max, 0, 1);
      frame.blastLight.position.set(bestB.x, bestB.gy + 1.0, bestB.z);
      frame.blastLight.color.setRGB(1.0, 0.70, 0.36);
      frame.blastLight.intensity = (2.8 * lifeK * (1-THREE.MathUtils.smoothstep(lifeK,.64,1))) * clamp(1 - Math.sqrt(bestD) / 42, 0.15, 1.0);
      frame.blastLight.distance = 26;
      FINISH3.shimmer(bestB.x,bestB.gy+1.34,bestB.z,.36,.48+.52*lifeK);
    }

    /* 爆炸热浪：每帧给仍在燃烧的火球补两片，和火焰热浪共用一池 */
    if (frame.quality > 0.62 && bestB){
      for (let i = 0; i < 2 && heatN < MAX_HEAT; i++){
        const lifeK = clamp(bestB.life / bestB.max, 0, 1);
        const h = heatList[heatN++];
        h.x = bestB.x + (i ? 0.45 : -0.35) * bestB.R;
        h.z = bestB.z + (i ? -0.3 : 0.35) * bestB.R;
        h.gy = bestB.gy;
        h.w = bestB.R * (0.85 + 0.30 * lifeK);
        h.h = 1.7 + bestB.power * 1.15;
        h.seed = bestB.seed + i;
        h.k = lifeK;
      }
    }

    updateShock(dt);
    updateHeat(dt);
    updateComic(dt);
    updateSpeedLines(dt);
    updateDebris(dt,state);
    updateScorch(dt);
  }

  /* =========================================================
     构建混沌特效（init 里调用一次）
     ========================================================= */
  function buildChaosFx(){
    blastGlowSys = makePoints(MAX_BLAST_GLOW, THREE.AdditiveBlending, glowTexture(), 6);
    chaosSmokeSys = makePoints(MAX_BLAST_SMOKE, THREE.NormalBlending, smokeTexture(), 3);
    blastGlowSys.points.userData.fx3 = 'blastGlow';
    chaosSmokeSys.points.userData.fx3 = 'chaosSmoke';

    /* 冲击波：比地面圈更厚的环，单独一个 InstancedMesh */
    /* 平面 + 软边圆环贴图：空中正对镜头、地面绕 X 转平；硬几何环在室内像玻璃板 */
    const sgeo = ensureWhiteColors(new THREE.PlaneGeometry(2, 2));
    const smat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.85, vertexColors: true,
      map: shockTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, fog: false
    });
    shockMesh = new THREE.InstancedMesh(sgeo, smat, MAX_SHOCK);
    shockMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    shockMesh.frustumCulled = false;
    shockMesh.count = 0;
    shockMesh.visible = false;
    shockMesh.renderOrder = 3;
    shockMesh.userData.fx3 = 'shock';
    for (let i = 0; i < MAX_SHOCK; i++) shockMesh.setColorAt(i, _col.setRGB(0, 0, 0));
    shockMesh.instanceColor.needsUpdate = true;
    frame.scene.add(shockMesh);

    buildHeat();
    buildScorch();
    buildComic();
    buildSpeedLines();
    buildDebris();
  }

  function liveBurning(){
    burnLive.npcs = burnLive.cats = burnLive.owners = burnLive.cars = 0;
    burnLive.total = burnLive.charred = burnLive.smoking = 0;
    function scan(list, key, kind){
      if (!list) return;
      for (let i = 0; i < list.length; i++){
        const e = list[i];
        if (!e) continue;
        if (burningOf(e)){ burnLive[key]++; burnLive.total++; }
        if (charredOf(e)){ burnLive.charred++; if (deadOf(e, kind)) burnLive.smoking++; }
      }
    }
    scan(G.npcs, 'npcs', 0);
    scan(G.cats, 'cats', 1);
    scan(G.owners, 'owners', 2);
    scan(G.cars, 'cars', 3);
    return burnLive;
  }

  function chaosStatsNow(){
    const live = liveBurning();
    const liveDebris = Math.min(G.debris.length,DEBRIS_CAP);
    let booms = 0;
    for (let i = 0; i < comicArr.length; i++) if (comicArr[i].life > 0) booms++;
    let scorched = 0;
    for (let i = 0; i < scorchN; i++) if (scorchArr[i].life > 0) scorched++;
    const st = {
      debris: Math.max(debrisActive, liveDebris),
      debrisDrawn: debrisActive,
      debrisPeak: debrisPeak,
      debrisCap: DEBRIS_CAP,
      debrisKinds: {
        wood: debrisCounts[0], glass: debrisCounts[1], metal: debrisCounts[2],
        stone: debrisCounts[3], flesh: debrisCounts[4]
      },
      blasts: blastPool.n,
      blastPeak: blastPool.peak,
      blastTotal: blastPool.total,
      shock: shockN,
      shockPeak: shockPeak,
      heat: heatMesh ? heatMesh.count : 0,
      booms: booms,
      speedLines: speedN,
      scorch: scorched,
      burning: {
        npcs: live.npcs, cats: live.cats, owners: live.owners, cars: live.cars,
        total: live.total
      },
      charred: live.charred,
      smokingCorpses: live.smoking,
      fireball: poolBlastGlow.n,
      burnFlames: burnFlameSys ? burnFlameSys.count : 0,
      smoke: poolChaosSmoke.n,
      wet: +weatherWet().toFixed(2),
      wind: +_wind.spd.toFixed(2),
      quality: +frame.quality.toFixed(2),
      fps: Math.round(frame.fpsEma),
      pools: {
        blastGlow: counts(poolBlastGlow),
        chaosSmoke: counts(poolChaosSmoke)
      },
      caps: {
        blasts: MAX_BLAST, blastGlow: MAX_BLAST_GLOW, chaosSmoke: MAX_BLAST_SMOKE,
        shock: MAX_SHOCK, heat: MAX_HEAT, boom: MAX_BOOM, scorch: MAX_SCORCH,
        debris: DEBRIS_CAP, speedLines: MAX_SPEEDLINE, burnEntities: MAX_BURN_ENT,
        burnFlames: MAX_BURN_FLAME
      }
    };
    return st;
  }
  function burst(x, z, color, count, power){
    if (!frame.ready) return;
    const c = col3(color, 0xffffff);
    const n = Math.min(80, Math.max(1, Math.round(count || 8)));
    const spd = (power || 120) / 40;
    for (let i = 0; i < n && bursts.length < MAX_BURST; i++){
      const a = Math.random() * Math.PI * 2;
      const v = spd * (0.35 + Math.random() * 0.85);
      bursts.push({
        x: x, y: 0.18 + Math.random() * 0.25, z: z,
        vx: Math.cos(a) * v, vy: 1.4 + Math.random() * 2.2, vz: Math.sin(a) * v,
        life: 0.3 + Math.random() * 0.45, max: 0.75,
        s: 0.07 + Math.random() * 0.07,
        r: c.r, g: c.g, b: c.b
      });
    }
  }

  // 从后胯向后喷出，沿短抛物线落地。粒子和可踩的污迹分开，使用同一个落点。
  function spray(x,z,angle,height,color){
    if(!frame.ready)return;
    const c=col3(color,0x8a5932);
    for(let i=0;i<5 && bursts.length<MAX_BURST;i++){
      const a=angle+(Math.random()-.5)*.86,v=1.3+Math.random()*2.4;
      bursts.push({
        x,y:height*.67,z,vx:-Math.cos(a)*v,vy:.15+Math.random()*.75,vz:-Math.sin(a)*v,
        life:.22+Math.random()*.10,max:.32,s:.055+Math.random()*.07,r:c.r,g:c.g,b:c.b
      });
    }
  }
  /* =========================================================
     爆点的平面位置和半径用模拟像素，支撑面高度用世界米。
     ========================================================= */
  function blast(px,py,base,radius,power){
    if(frame.ready&&frame.camera)fireBlast(w3x(px),w3z(py),base,clamp(radius/TILE,1,9),clamp(power,.2,1.5));
  }

  function resetStats(){
    poolBlastGlow.peak = poolBlastGlow.n;
    poolChaosSmoke.peak = poolChaosSmoke.n;
    poolBlastGlow.dropped = poolChaosSmoke.dropped = 0;
    blastPool.peak = blastPool.n;
    blastPool.total = 0;
    shockPeak = shockN;
    shockTotal = 0;
    debrisPeak = debrisActive;
    scorchPeak = scorchN;
  }
  function reset(){
    bursts.length=0;
    debrisCounts.fill(0);
    shockN=scorchN=speedN=debrisActive=0;
    scorchNext=comicNext=frameN=0;
    lastScorchT=-99;
    poolBlastGlow.n=poolChaosSmoke.n=blastPool.n=blastPool.nextBirth=0;
    for(const word of comicArr)word.life=0;
    if(speedLines)speedLines.visible=false;
    if(fxLight)fxLight.intensity=0;
    if (scorchMesh){ scorchMesh.count = 0; scorchMesh.visible = false; }
    if (shockMesh){ shockMesh.count = 0; shockMesh.visible = false; }
    if (heatMesh){ heatMesh.count = 0; heatMesh.visible = false; }
    if (frame.blastLight) frame.blastLight.intensity = 0;
    for (let k = 0; k < debrisMeshes.length; k++){
      const m = debrisMeshes[k];
      if (m){ m.count = 0; m.visible = false; }
    }
    for (let i = 0; i < comicSprites.length; i++){
      if (comicSprites[i]) comicSprites[i].visible = false;
    }
    heatN = 0; burnN = 0;
    resetStats();
  }
  function stats(){
    return {
      flames: flameSys ? flameSys.count : 0,
      sparks: sparkSys ? sparkSys.count : 0,
      smoke: smokeSys ? smokeSys.count : 0,
      simParts: simSys ? simSys.count : 0,
      /* 混沌：爆炸 / 碎片 / 燃烧生物 —— 验收直接读 stats().chaos */
      chaos: chaosStatsNow()
    };
  }
  const caps={
    sparks:MAX_SPARK,flames:MAX_FLAME,smoke:MAX_SMOKE,sim:MAX_SIM,
    blast:MAX_BLAST,blastGlow:MAX_BLAST_GLOW,chaosSmoke:MAX_BLAST_SMOKE,
    shock:MAX_SHOCK,heat:MAX_HEAT,boom:MAX_BOOM,scorch:MAX_SCORCH,
    debris:DEBRIS_CAP,speedLines:MAX_SPEEDLINE,burnFlames:MAX_BURN_FLAME
  };
  return {buildFire,buildChaosFx,updateFires,updateSimParts,updateChaos,burst,spray,blast,extinguished,chaosStatsNow,stats,resetStats,reset,caps};
}
