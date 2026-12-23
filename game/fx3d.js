/* =========================================================
   fx3d —— 雨 / 雾 / 火 / 烟 / 手电 / 车灯 / 粒子 / 气泡
   ---------------------------------------------------------
   全部程序化，无外部资源。所有粒子都走固定容量的池子：
     雨      ≤ 1600 条线段（一个 LineSegments，1 draw call）
     火花    ≤  400 点
     火舌    ≤  900 点 + 烟 ≤ 360 点
     模拟粒子（G.parts）≤ 420 点
     地面圈（G.rings）一个 InstancedMesh
     命中特效（FX3.hit）三个池：辉光 480 / 柔粒子 360 / 碎片 160
   低端机按帧率自动降级（雨量、火舌数、命中粒子数）。

   坐标：x3 = px/40，z3 = py/40，y 向上；二楼地板 y=3.20。
   入口约定：
     · game3d 每帧调 update(dt, state)，state 里带 parts/texts/rings/rain。
     · popText 被接到 FX3.text()，参数是世界坐标（不是像素）。
     · FX3.hit(x, z, {kind, power, surface, dir, y, floor}) 是世界坐标（格），
       落点误差为 0：粒子出生位置就是 (x, z)，随机只在初速方向上。
   ========================================================= */

const FX3 = (function(){
  const api = {};

  /* ---------- 容量 ---------- */
  const MAX_RAIN   = 1600;
  const MAX_SPLASH = 160;
  const MAX_SPARK  = 400;
  const MAX_FLAME  = 900;
  const MAX_SMOKE  = 360;
  const MAX_SIM    = 420;
  const MAX_BURST  = 160;
  const MAX_RING   = 24;
  const MAX_BUBBLE = 12;
  const MAX_TEXT   = 26;
  const MAX_POP    = 10;
  const MAX_CAR    = 48;      // 每辆车 2 束前灯 → 96 实例
  const MAX_TORCH  = 6;

  /* ---------- 混沌（爆炸 / 碎片 / 燃烧生物 / 热浪）固定池 ---------- */
  const MAX_BLAST       = 6;    // 同时存在的爆炸事件（视觉寿命 ~1.4s）
  const MAX_BLAST_GLOW  = 640;  // 火球 / 火星 / 玻璃反光 / 冲击核心（加法）
  const MAX_BLAST_SMOKE = 480;  // 黑烟 / 扬尘 / 蒸汽 / 焦尸细烟（普通混合）
  const MAX_SHOCK       = 20;   // 冲击波环 / 尘环（一个 InstancedMesh）
  const MAX_HEAT        = 12;   // 热浪扭曲面片（一个 InstancedMesh）
  const MAX_BOOM        = 4;    // 漫画“轰!”字
  const MAX_SCORCH      = 24;   // 地面焦痕（一个 InstancedMesh）
  const MAX_DEBRIS      = 240;  // G.debris 渲染上限（五类 InstancedMesh）
  const MAX_SPEEDLINE   = 120;  // 爆炸速度线（LineSegments 线段）
  const MAX_BURN_ENT    = 48;   // 同屏燃烧实体（火光/火星/烟）
  const MAX_BURN_FLAME  = 520;  // 燃烧实体专用火焰精灵（火舌形状）

  let scene = null, camera = null;
  let ready = false, readyFailed = false;
  let time = 0;
  let floorY = 0, simFloor = 0;
  let quality = 1, qualityCap = 1;
  let rainLevel = 0, rainWant = 0;
  let flashAmt = 0;
  let baseFog = 0.020;

  /* 帧率/降级 */
  let fpsEma = 60, fpsAcc = 0, fpsN = 0;
  let badT = 0, goodT = 0;
  let rainActive = 0, carLit = 0, torchLit = 0, bubbleShown = 0;
  let indoorNow = false;

  /* 复用对象（避免每帧 new） */
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  const COLOR_DOWN = new THREE.Vector3(0, -1, 0);
  const CAR_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  /* =========================================================
     颜色工具：CSS 字符串 → THREE.Color，带缓存
     ========================================================= */
  const colorCache = {};
  function col3(c, fallback){
    const isNum = (typeof c === 'number' && isFinite(c));
    const key = isNum ? ('#' + c.toString(16))
      : ((c === undefined || c === null) ? ('#' + (fallback || 0xffffff).toString(16)) : String(c));
    if (colorCache[key]) return colorCache[key];
    let col;
    try { col = isNum ? new THREE.Color(c) : new THREE.Color(key); }
    catch (e) { col = new THREE.Color(fallback || 0xffffff); }
    colorCache[key] = col;
    return col;
  }

  /* =========================================================
     贴图
     ========================================================= */
  function canvas2(w, h){
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  /* 烟：边缘不规则一点，普通混合下比圆形更像烟 */
  let _smokeTex = null;
  function smokeTexture(){
    if (_smokeTex) return _smokeTex;
    const c = canvas2(96, 96), g = c.getContext('2d');
    const gr = g.createRadialGradient(48, 48, 3, 48, 48, 46);
    gr.addColorStop(0, 'rgba(255,255,255,.9)');
    gr.addColorStop(.45, 'rgba(255,255,255,.42)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 16; i++){
      const a = Math.random() * Math.PI * 2, r = Math.random() * 30;
      const x = 48 + Math.cos(a) * r, y = 48 + Math.sin(a) * r;
      const rr = 8 + Math.random() * 22;
      const g2 = g.createRadialGradient(x, y, 0, x, y, rr);
      g2.addColorStop(0, 'rgba(255,255,255,.16)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = g2;
      g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    }
    _smokeTex = new THREE.CanvasTexture(c);
    _smokeTex.encoding = THREE.sRGBEncoding;
    return _smokeTex;
  }

  /* =========================================================
     软粒子系统（自定义 shader：逐点颜色 / 透明度 / 世界尺寸）
     ========================================================= */
  const PARTICLE_VS = [
    'attribute vec3 aColor;',
    'attribute float aAlpha;',
    'attribute float aSize;',
    'uniform float uScale;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vColor = aColor;',
    '  vAlpha = aAlpha;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  gl_PointSize = clamp(aSize * uScale / max(0.35, -mv.z), 1.0, 196.0);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  const PARTICLE_FS = [
    'uniform sampler2D uMap;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec4 tex = texture2D(uMap, gl_PointCoord);',
    '  float a = tex.a * vAlpha;',
    '  if (a < 0.01) discard;',
    '  gl_FragColor = vec4(vColor, a);',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  // 烟团按像素卷动，不复用一个固定形状。脉动相位与粒子颜色、尺寸解耦。
  const SMOKE_FS = PARTICLE_FS.replace('uniform sampler2D uMap;', 'uniform sampler2D uMap; uniform float uTime;')
    .replace('vec4 tex = texture2D(uMap, gl_PointCoord);', `
      vec2 p=gl_PointCoord-.5;
      float k=uTime*.9+vColor.r*5.2+vAlpha*2.;
      float a0=.68*sin(k+dot(p,p)*9.);
      p=mat2(cos(a0),-sin(a0),sin(a0),cos(a0))*p;
      p+=.019*vec2(sin(26.*p.y+k),cos(19.*p.x-k));
      vec4 tex=texture2D(uMap,p+.5);
      float billow=texture2D(uMap,fract(p*1.68+vec2(.5,.5+uTime*.16))).a;
      tex.a*=.79+.51*billow;
    `);
  function makePoints(max, blending, map, order){
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const alp = new Float32Array(max);
    const siz = new Float32Array(max);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor',   new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha',   new THREE.BufferAttribute(alp, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize',    new THREE.BufferAttribute(siz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap:   { value: map },
        uScale: { value: 700 }, uTime: { value: 0 }
      },
      vertexShader: PARTICLE_VS,
      fragmentShader: map===_smokeTex ? SMOKE_FS : PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: blending
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = order || 4;
    scene.add(points);

    const sys = {
      points, geo, mat, max,
      pos, col, alp, siz,
      count: 0,
      begin(){ this.count = 0; },
      push(x, y, z, r, g, b, a, s){
        if (this.count >= this.max || a <= 0.004 || s <= 0) return;
        const i = this.count++;
        const i3 = i * 3;
        this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
        this.col[i3] = r; this.col[i3 + 1] = g; this.col[i3 + 2] = b;
        this.alp[i] = a; this.siz[i] = s;
      },
      end(){
        this.geo.setDrawRange(0, this.count);
        this.geo.attributes.position.needsUpdate = true;
        this.geo.attributes.aColor.needsUpdate = true;
        this.geo.attributes.aAlpha.needsUpdate = true;
        this.geo.attributes.aSize.needsUpdate = true;
        this.points.visible = this.count > 0;
      }
    };
    return sys;
  }

  /* =========================================================
     雨
     ========================================================= */
  const rainDrops = [];
  let rainLines = null;
  let rainPosAttr = null;
  let rainMat = null;
  const RAIN_R = 19;          // 跟随镜头的水平半径（格）

  function buildRain(){
    const pos = new Float32Array(MAX_RAIN * 2 * 3);
    const geo = new THREE.BufferGeometry();
    rainPosAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', rainPosAttr);
    geo.setDrawRange(0, 0);

    rainMat = new THREE.LineBasicMaterial({
      color: 0xa8c0e0, transparent: true, opacity: 0.34,
      depthWrite: false, fog: false
    });
    rainLines = new THREE.LineSegments(geo, rainMat);
    rainLines.frustumCulled = false;
    rainLines.renderOrder = 6;
    scene.add(rainLines);

    for (let i = 0; i < MAX_RAIN; i++){
      rainDrops.push({
        x: (Math.random() - 0.5) * RAIN_R * 2,
        y: Math.random() * 15,
        z: (Math.random() - 0.5) * RAIN_R * 2,
        spd: 15 + Math.random() * 9,
        len: 0.18 + Math.random() * 0.16
      });
    }
  }

  function updateRain(dt){
    if (!rainLines || !camera) return;
    const show = !indoorNow && floorY < 0.01 && rainLevel > 0.012;
    rainLines.visible = show;
    if (!show){ rainActive = 0; return; }

    const cam = camera.position;
    const target = Math.round(MAX_RAIN * quality * rainLevel);
    rainActive = target;

    rainMat.opacity = 0.19 + 0.22 * rainLevel;
    const arr = rainPosAttr.array;
    const wind = 2.0;
    const R2 = RAIN_R * 2;

    for (let i = 0; i < target; i++){
      const d = rainDrops[i];
      d.y -= d.spd * dt;
      d.x += wind * dt;

      /* 跟随镜头：越界的雨滴绕回另一侧 */
      let rx = d.x - cam.x;
      if (rx > RAIN_R) d.x -= R2;
      else if (rx < -RAIN_R) d.x += R2;
      let rz = d.z - cam.z;
      if (rz > RAIN_R) d.z -= R2;
      else if (rz < -RAIN_R) d.z += R2;

      if (d.y < -0.4){
        d.y = 11 + Math.random() * 6;
        d.x = cam.x + (Math.random() - 0.5) * R2;
        d.z = cam.z + (Math.random() - 0.5) * R2;
      }

      const i6 = i * 6;
      arr[i6]     = d.x;
      arr[i6 + 1] = d.y;
      arr[i6 + 2] = d.z;

      /* 雨丝逆着速度方向拉出尾巴 */
      arr[i6 + 3] = d.x - wind * 0.028;
      arr[i6 + 4] = d.y + d.len + d.spd * 0.004;
      arr[i6 + 5] = d.z;
    }

    rainPosAttr.needsUpdate = true;
    rainLines.geometry.setDrawRange(0, target * 2);
  }

  /* 地面溅射 */
  const splashes = [];
  let splashSys = null;

  function buildSplashes(){
    splashSys = makePoints(MAX_SPLASH, THREE.AdditiveBlending, glowTexture(), 5);
    for (let i = 0; i < MAX_SPLASH; i++){
      splashes.push({ x: 0, z: 0, t: Math.random(), spd: 1.6 + Math.random() * 1.4 });
    }
  }

  function updateSplashes(dt){
    if (!splashSys) return;
    splashSys.begin();
    if (indoorNow || rainLevel < 0.12 || floorY > 0.01){ splashSys.end(); return; }
    const cam = camera.position;
    const n = Math.round(MAX_SPLASH * quality * rainLevel);
    for (let i = 0; i < n; i++){
      const s = splashes[i];
      s.t += dt * s.spd;
      if (s.t > 1){
        s.t -= 1;
        s.x = cam.x + (Math.random() - 0.5) * 22;
        s.z = cam.z + (Math.random() - 0.5) * 22;
      }
      const a = (1 - s.t) * 0.20 * rainLevel;
      splashSys.push(s.x, floorY + 0.022, s.z,
        0.62, 0.76, 0.94, a, 0.14 + s.t * 0.26);
    }
    splashSys.end();
  }

  /* =========================================================
     火 / 烟 / 火花
     ========================================================= */
  let flameSys = null, smokeSys = null, sparkSys = null, simSys = null;
  let burnFlameSys = null;
  let fxLight = null;
  let torchLight,blastLight;

  /* 燃烧实体的火舌精灵：圆点叠在身体上像一串火球，换成竖长火焰形状 */
  let _flameTex = null;
  function flameTexture(){
    if (_flameTex) return _flameTex;
    const c = canvas2(128, 128), g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    try { g.filter = 'blur(2px)'; } catch (e) {}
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
    try { g.filter = 'none'; } catch (e) {}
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
    torchLight=new THREE.SpotLight(0xffda99,0,7,.31,.46,2);
    blastLight=new THREE.PointLight(0xffb85c,0,26,2);
    scene.add(fxLight,torchLight,torchLight.target,blastLight);
  }

  function updateFires(state, dt){
    flameSys.begin();
    smokeSys.begin();
    sparkSys.begin();
    if (burnFlameSys) burnFlameSys.begin();

    /* 先收集“身上着火”的实体：活物的火舌优先于地面火堆，
       池子吃紧时先保证人和猫真的在烧。 */
    collectBurning(state);
    const wind = readWind();
    const wet = weatherWet();
    const burnFlames = emitBurnFlames(dt);

    const fires = (state && state.fires) || [];
    const nFire = fires.length;
    const load = nFire + burnFlames * 1.4;
    const budgetK = clamp3(1 - load / 110, 0.26, 1);
    const lowEnd = quality <= 0.62;
    const veryDense = nFire > 34;      /* 火场铺开以后只保留“每团火还在烧”的最低成本表现 */
    const smokePer  = veryDense ? 1 : Math.max(1, Math.round((lowEnd ? 1 : 3) * (0.5 + budgetK * 0.5)));
    const sparksPer = veryDense ? 0 : Math.round((lowEnd ? 0 : (nFire > 40 ? 0 : (nFire > 16 ? 1 : 2))) * (1 - wet * 0.75));

    heatN = 0;
    const cam = camera.position;
    let nearest = null, nearestD = 1e9;
    const t = time;
    const curFloor = simFloor;

    for (let i = 0; i < nFire; i++){
      const f = fires[i];
      if (!f) continue;
      /* 无论是否在本层/视野内，先标记“这一帧还活着”——熄灭检测要靠它 */
      f.__fxSeen = t;
      if ((f.floor || 0) !== curFloor || !TideFire.local(f) || f.base>.55&&!G.inBuilding&&!curFloor) continue;

      const fx = w3x(f.x), fz = w3z(f.y);
      const dx = fx - cam.x, dz = fz - cam.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 55 * 55) continue;
      if (d2 < nearestD){ nearestD = d2; nearest = f; }

      const size = clamp3((f.r || 20) / 40, 0.28, 0.95);
      const flick = 0.82 + 0.18 * Math.sin(t * 17.3 + f.x * 0.07) * Math.sin(t * 9.1 + f.y * 0.05);

      // WRECK3 supplies the flame volume. Keep a faint hot root, drifting
      // smoke, sparks, local light and wet extinction on this surface.
      flameSys.push(fx,floorY+.12,fz,1,.31,.061,
        .17*flick*(1-.5*wet),size*2.9);

      /* 烟：跟着风走，越高偏得越多 */
      for (let k = 0; k < smokePer; k++){
        const ph = (t * 0.42 + k / Math.max(1, smokePer) + f.x * 0.005 + f.y * 0.004) % 1;
        const px = fx + Math.sin(t * 1.1 + k * 2.6 + f.x * 0.02) * (0.30 + ph * 0.80) * size + wind.x * ph * 5.2;
        const pz = fz + Math.cos(t * 0.9 + k * 1.9 + f.y * 0.02) * (0.28 + ph * 0.72) * size + wind.z * ph * 5.2;
        const py = floorY + 0.55 + ph * (4.4 + size * 1.2);
        const a = (1 - ph) * 0.16 * (0.55 + size) * (0.85 + wet * 0.35);
        const smoke = wet > 0.35 ? 0.42 : 0.30;
        smokeSys.push(px, py, pz, smoke, smoke * 0.97, smoke * 0.93, a * 1.15, (0.9 + ph * 2.4) * size);
      }

      /* 火星：风越大，飘得越远 */
      for (let k = 0; k < sparksPer; k++){
        const ph = (t * (1.05 + k * 0.22) + k * 0.47 + f.x * 0.013) % 1;
        const px = fx + Math.sin(t * 4.2 + k * 3.1 + f.y * 0.04) * (0.15 + ph * 1.05) + wind.x * ph * 6.5;
        const pz = fz + Math.cos(t * 3.7 + k * 1.7 + f.x * 0.03) * (0.15 + ph * 0.95) + wind.z * ph * 6.5;
        const py = floorY + 0.30 + ph * (3.0 + size);
        sparkSys.push(px, py, pz, 1.0, 0.62 - ph * 0.24, 0.22,
          (1 - ph) * 0.85, 0.045 + (1 - ph) * 0.04);
      }

      /* 热浪 / 焦痕：只给近处几团火 */
      if (!lowEnd && heatN < MAX_HEAT && d2 < 24 * 24){
        const h = heatList[heatN++];
        h.x = fx; h.z = fz; h.gy = floorY;
        h.w = 0.80 + size * 0.85;
        h.h = 1.30 + size * 0.95;
        h.seed = f.x * 0.013 + f.y * 0.007;
        h.k = 0.55 + 0.35 * flick;
      }
      if (d2 < 20 * 20 && t - lastScorchT > 1.4 && (f.floor || 0) === 0 && wet < 0.55){
        lastScorchT = t;
        addScorch(fx, fz, floorY, 0.55 + size * 0.8, 7.5);
      }
    }

    /* 被雨/雪浇灭的火：湿天冒白汽，干天只剩余烟和几点火星 */
    checkExtinguishedFires(fires, wet);

    /* 火光照亮附近：一盏共享点光，找最近的火 / 燃烧实体 */
    // 光源数参与着色器编译。熄火时将共享点光强度归零，避免切换整场景的程序。
    if (nearest && nearestD < 28 * 28 && !(burnN>0 && nearestBurnD2<Math.max(nearestD,100))){
      fxLight.position.set(w3x(nearest.x), floorY + 0.9, w3z(nearest.y));
      fxLight.color.setRGB(1.0, 0.52, 0.20);
      fxLight.intensity = (1.75 + Math.sin(t * 13.7) * 0.32 + Math.sin(t * 6.9) * 0.24) *
        clamp3(1.25 - Math.sqrt(nearestD) / 34, 0.35, 1.25);
      // Near fires already own a Godot flame light. Keep only the distant proxy.
      fxLight.intensity*=THREE.MathUtils.smoothstep(nearestD,10*10,15*15);
      fxLight.distance = 18;
      if(nearestD<16*16) FINISH3.shimmer(fxLight.position.x,floorY+1.16,fxLight.position.z,.21,.4);
    } else if (burnN > 0 && nearestBurnD2 < 24 * 24){
      fxLight.position.set(nearestBurnX, nearestBurnY + 0.45, nearestBurnZ);
      fxLight.color.setRGB(1.0, 0.55, 0.22);
      fxLight.intensity = (1.35 + Math.sin(t * 15.1) * 0.35) *
        clamp3(1.15 - Math.sqrt(nearestBurnD2) / 30, 0.3, 1.0);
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
      const a = clamp3(p.life / p.max, 0, 1) * 0.85;
      simSys.push(p.x, floorY + p.y, p.z, p.r, p.g, p.b, a, p.s);
    }

    const parts = (state && state.parts) || [];
    const n = Math.min(parts.length, MAX_SIM - bursts.length);
    for (let i = parts.length - n; i < parts.length; i++){
      const p = parts[i];
      if (!p) continue;
      const life = p.life, max = p.max || 0.6;
      const a = clamp3(life / max, 0, 1) * 0.9;
      if (a <= 0.01) continue;
      const c = col3(p.color, 0xffffff);
      const sz = clamp3((p.size || 2) * 0.055, 0.06, 0.20);
      const py = floorY + 0.06 + (1 - a) * 0.18;
      simSys.push(w3x(p.x), py, w3z(p.y), c.r, c.g, c.b, a, sz);
    }
    simSys.end();
  }

  /* 命中辉光贴图：中心实、边缘收得快，读起来是一颗颗水珠 / 火星 */
  let _hitDotTex = null;
  function hitDotTexture(){
    if (_hitDotTex) return _hitDotTex;
    const c = canvas2(64, 64), g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(.34, 'rgba(255,255,255,.98)');
    gr.addColorStop(.55, 'rgba(255,255,255,.42)');
    gr.addColorStop(.78, 'rgba(255,255,255,.10)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    _hitDotTex = new THREE.CanvasTexture(c);
    return _hitDotTex;
  }

  /* =========================================================
     命中特效：FX3.hit(x, z, opts)
     ---------------------------------------------------------
     统一入口：按 surface 选材质，按 kind 给形态，按 power 分级。

     落点精确（硬约束）：
       · 所有粒子出生位置就是传入的 (x, z)，内部不做任何位置抖动，
         随机只作用于初速方向；
       · y 一律从 groundY + 0.02 起（街道 0 / 阁楼 3.20，可由
         opts.y 或 opts.floor 指定，缺省取当前楼层）；
       · 另有一颗「冲击核心」粒子速度恒为 0，永远停在精确落点上，
         是肉眼与脚本都能量的对位锚点。

     池子（全部复用，不逐帧 new，容量固定不会溢出）：
       辉光点  ≤ 300（加法混合：水花 / 火星 / 玻璃亮点 / 冲击核心）
       柔粒子  ≤ 240（普通混合：烟尘 / 绒毛 / 泥点 / 黏稠飞溅）
       碎片    ≤ 100（一个 InstancedMesh：木屑 / 玻璃碴 / 草叶 / 纤维）
     地面圈复用现有 ringMesh —— 新增 draw call 最多 3 个。

     低端降级：quality ≤ 0.62 时仍保留「环 + 冲击核心 + 4~5 颗粒子」。
     ========================================================= */
  const MAX_HIT_GLOW = 480;
  const MAX_HIT_SOFT = 360;
  const MAX_HIT_CHIP = 160;
  const TAU = Math.PI * 2;

  const HIT_KINDS = ['poop', 'dash', 'crash', 'flip', 'land', 'scare', 'slip'];
  const HIT_SURFACES = ['wet', 'wood', 'glass', 'metal', 'carpet', 'grass'];
  /* 模拟层的 surfaceAt 词表 → 特效词表；不认识的一律回退 wet，
     不允许因为一个陌生字符串就吞掉整次命中。 */
  const SURF_ALIAS = { asphalt: 'wet', tile: 'wet', water: 'wet', street: 'wet', concrete: 'wet' };
  function normSurface(s){
    if (typeof s !== 'string') return 'wet';
    const v = SURF_ALIAS[s] || s;
    return HIT_SURFACES.indexOf(v) >= 0 ? v : 'wet';
  }

  /* 材质表：颜色 + 配比 + 物理手感（重力 / 阻尼 / 尺寸 / 寿命倍率） */
  const SURF_DEF = {
    wet: {
      label: '湿沥青',
      chipShare: 0, glowShare: 0.86,
      speed: 1.00, life: 1.00, size: 0.92, grav: 14, drag: 0.85,
      ring: '#5f9fe0', ringScale: 1.00,
      colGlow: ['#d8efff', '#9cc8f2', '#6fa8dd', '#ffffff'],
      colSoft: ['#9fb8cf', '#7d97ad'],
      chipCol: ['#b9c8d4']
    },
    wood: {
      label: '木屑',
      chipShare: 0.38, glowShare: 0.34,
      speed: 0.94, life: 1.02, size: 1.12, grav: 16, drag: 0.55,
      ring: '#c8863a', ringScale: 0.92,
      colGlow: ['#e8c088', '#cfa066'],
      colSoft: ['#b59a76', '#9a8464', '#7d6a50'],
      chipCol: ['#7a5330', '#96683c', '#513821', '#a97b48']
    },
    glass: {
      label: '玻璃碎片',
      chipShare: 0.34, glowShare: 0.56,
      speed: 1.10, life: 1.08, size: 0.80, grav: 15, drag: 0.45,
      ring: '#8fd8f0', ringScale: 1.10,
      colGlow: ['#f2ffff', '#cdeeff', '#ffffff', '#a8dcf0'],
      colSoft: ['#c3dde6', '#9fbcc8'],
      chipCol: ['#e6fbff', '#c2e8f4', '#9fd0e0', '#ffffff']
    },
    metal: {
      label: '金属火花',
      chipShare: 0.12, glowShare: 0.82,
      speed: 1.18, life: 1.10, size: 0.66, grav: 12, drag: 0.30,
      ring: '#e08a30', ringScale: 0.95,
      colGlow: ['#ffcf6e', '#ff9a2e', '#ff6410', '#ffe6a8'],
      colSoft: ['#7c8189', '#5f646c'],
      chipCol: ['#b8bcc4', '#8f949c']
    },
    carpet: {
      label: '地毯绒毛',
      chipShare: 0.28, glowShare: 0.10,
      speed: 0.74, life: 1.36, size: 1.30, grav: 3.2, drag: 2.6,
      ring: '#b09a70', ringScale: 0.90,
      colGlow: ['#efe0c4', '#d8c4a0'],
      colSoft: ['#a08a68', '#8c7658', '#bda684'],
      softA: 1.0,
      chipCol: ['#c0a47c', '#a68b64', '#d4b990']
    },
    grass: {
      label: '草地泥点',
      chipShare: 0.30, glowShare: 0.08,
      speed: 1.00, life: 1.00, size: 1.10, grav: 14, drag: 0.65,
      ring: '#7f9a40', ringScale: 0.95,
      colGlow: ['#d8e4a8', '#b6c882'],
      colSoft: ['#7d6a42', '#6b5a36', '#8a7650', '#54492c'],
      softA: 1.35,
      chipCol: ['#577a36', '#43602a', '#6d8a44', '#7d6a3a']
    }
  };

  /* 形态表：数量 / 初速 / 寿命 / 尺寸倍率 + 抛物线仰角 + 专属附加 */
  const KIND_DEF = {
    poop:  { count: 0.68, speed: 0.52, life: 1.24, size: 1.46, grav: 0.68,
             cone: 0.85, elev: [0.24, 0.92], ring: 0.72, ringCol: '#8a5a28',
             coreCol: '#553a1c', sticky: 1, blob: 1, glowBias: 0.08,
             colGlow: ['#a87a42', '#8a6234'],
             colSoft: ['#6b4a24', '#7d5a30', '#543818'] },
    dash:  { count: 0.86, speed: 1.16, life: 0.80, size: 0.94, grav: 0.72,
             cone: 0.50, elev: [0.05, 0.42], ring: 1.10,
             coreCol: '#dff0ff', dirs: 1, sheet: 1 },
    crash: { count: 1.16, speed: 1.22, life: 1.10, size: 1.00, grav: 1.00,
             cone: Math.PI, elev: [0.24, 1.22], ring: 1.50,
             coreCol: '#fff0c8', smoke: 1 },
    flip:  { count: 0.80, speed: 0.64, life: 1.06, size: 1.20, grav: 0.34,
             cone: Math.PI, elev: [0.03, 0.38], ring: 0.42,
             coreCol: '#d8cbb4', dust: 2 },
    land:  { count: 0.96, speed: 0.90, life: 1.00, size: 1.00, grav: 0.80,
             cone: Math.PI, elev: [0.04, 0.46], ring: 1.38,
             coreCol: '#e2d6c0', dust: 1 },
    scare: { count: 0.56, speed: 1.06, life: 0.56, size: 0.90, grav: 0.80,
             cone: 1.15, elev: [0.34, 1.18], ring: 0.86,
             coreCol: '#efe6d2' },
    slip:  { count: 0.86, speed: 1.00, life: 0.92, size: 1.16, grav: 0.55,
             cone: 0.42, elev: [0.04, 0.32], ring: 1.22,
             coreCol: '#d6eef8', dirs: 1, sheet: 1 }
  };

  /* 碎片形状（单位：格）：木屑细长、玻璃薄片、草叶更细更长 */
  const CHIP_SHAPE = {
    wet:    [0.040, 0.014, 0.026],
    wood:   [0.080, 0.016, 0.024],
    glass:  [0.066, 0.058, 0.006],
    metal:  [0.042, 0.015, 0.030],
    carpet: [0.070, 0.010, 0.010],
    grass:  [0.086, 0.009, 0.019]
  };

  /* ---------- 池子（固定容量 + 峰值统计） ---------- */
  function hitRecord(){
    return {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      life: 0, max: 1, size: 0, size1: 0, a: 1,
      grav: 0, drag: 0, r: 1, g: 1, b: 1,
      sticky: 0, ground: 0, core: 0,
      sx: 1, sy: 1, sz: 1, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0,
      settled: 0
    };
  }
  function makeHitPool(cap){
    const items = [];
    for (let i = 0; i < cap; i++) items.push(hitRecord());
    return { items: items, n: 0, peak: 0, cap: cap, dropped: 0 };
  }
  const poolGlow = makeHitPool(MAX_HIT_GLOW);
  const poolSoft = makeHitPool(MAX_HIT_SOFT);
  const poolChip = makeHitPool(MAX_HIT_CHIP);

  let hitGlowSys = null, hitSoftSys = null, chipMesh = null;
  let ringPeak = 0;
  let hitTotal = 0;

  /* 预建颜色表，避免发射时查表 / 新建 */
  const SURF_COL = {};
  const CORE_COL = {};
  const KIND_COL = {};
  function buildHitColors(){
    for (let i = 0; i < HIT_SURFACES.length; i++){
      const key = HIT_SURFACES[i], s = SURF_DEF[key];
      SURF_COL[key] = {
        glow: s.colGlow.map(function(c){ return new THREE.Color(c); }),
        soft: s.colSoft.map(function(c){ return new THREE.Color(c); }),
        chip: s.chipCol.map(function(c){ return new THREE.Color(c); })
      };
    }
    for (let i = 0; i < HIT_KINDS.length; i++){
      const key = HIT_KINDS[i], kd = KIND_DEF[key];
      CORE_COL[key] = new THREE.Color(kd.coreCol || '#ffffff');
      KIND_COL[key] = {
        glow: kd.colGlow ? kd.colGlow.map(function(c){ return new THREE.Color(c); }) : null,
        soft: kd.colSoft ? kd.colSoft.map(function(c){ return new THREE.Color(c); }) : null
      };
    }
  }

  /* 取一个空槽；满了就丢（绝不覆盖正在飞的粒子，也绝不扩容） */
  function takeHit(pool){
    if (pool.n >= pool.cap){ pool.dropped++; return null; }
    const rec = pool.items[pool.n++];
    if (pool.n > pool.peak) pool.peak = pool.n;
    return rec;
  }

  /* ---------- 参数规划（纯计算，验收脚本可直接读） ---------- */
  const _spec = {
    count: 0, glow: 0, soft: 0, chips: 0, speed: 0, size: 0, life: 0,
    grav: 12, ringR: 0.6, ringDur: 0.4, ringCol: '#ffffff'
  };
  function hitSpecFor(kind, surface, power){
    const k = KIND_DEF[kind] || KIND_DEF.land;
    const s = SURF_DEF[surface] || SURF_DEF.wet;
    const p = clamp3(power, 0, 1);
    /* 数量只由 power（4→40）和形态决定，保证线性可读 */
    const n = Math.round(clamp3((4 + 36 * p) * k.count, 4, 40));
    _spec.count = n;
    _spec.speed = (0.9 + 1.8 * p) * s.speed * k.speed;
    _spec.size = (0.062 + 0.098 * p) * s.size * k.size;
    _spec.life = (0.34 + 0.56 * p) * s.life * k.life;
    _spec.grav = s.grav * k.grav;
    _spec.ringR = Math.min(0.46, (0.09 + 0.16 * p) * s.ringScale * k.ring);
    _spec.ringDur = 0.20 + 0.13 * p;   /* 一次性冲击波，最长 0.33s */
    _spec.ringCol = k.ringCol || s.ring;
    _spec.chips = Math.round(n * s.chipShare);
    const rest = n - _spec.chips;
    _spec.glow = Math.max(1, Math.round(rest * s.glowShare * (k.glowBias === undefined ? 1 : k.glowBias)));
    if (_spec.glow > rest) _spec.glow = rest;
    _spec.soft = rest - _spec.glow;
    return _spec;
  }

  /* ---------- 出生模板（复用，避免每次 new） ---------- */
  const _pt = {
    life: 0.5, size: 0.06, size1: 0.03, col: null,
    a: 0.9, grav: 12, drag: 0.4, sticky: 0, ground: 0, core: 0
  };
  function spawnPoint(pool, x, y, z, vx, vy, vz, t){
    const r = takeHit(pool);
    if (!r) return null;
    r.x = x; r.y = y; r.z = z;
    r.vx = vx; r.vy = vy; r.vz = vz;
    r.life = t.life; r.max = t.life;
    r.size = t.size; r.size1 = t.size1;
    r.r = t.col.r; r.g = t.col.g; r.b = t.col.b;
    r.a = t.a; r.grav = t.grav; r.drag = t.drag;
    r.sticky = t.sticky; r.ground = t.ground; r.core = t.core;
    return r;
  }

  /* ---------- 方向：随机只在初速方向上 ---------- */
  const _dir = { x: 1, z: 0, ok: false };
  function readHitDir(d){
    if (d && typeof d.x === 'number' && typeof d.z === 'number' &&
        isFinite(d.x) && isFinite(d.z)){
      const len = Math.sqrt(d.x * d.x + d.z * d.z);
      if (len > 1e-4){
        _dir.x = d.x / len; _dir.z = d.z / len; _dir.ok = true;
        return _dir;
      }
    }
    _dir.x = 1; _dir.z = 0; _dir.ok = false;
    return _dir;
  }

  /* 落地高度：opts.y 视为该次命中的地面高度；opts.floor 0/1 兜底 */
  function hitGroundY(o){
    if (o && typeof o.y === 'number' && isFinite(o.y)) return o.y;
    if (o && o.floor === 1) return FLOOR1_Y;
    if (o && o.floor === 0) return 0;
    return floorY;
  }

  /* ---------- 发射 ---------- */
  const _hitOut = {
    kind: 'land', surface: 'wet', power: 0, count: 0, chips: 0, glow: 0, soft: 0,
    speed: 0, life: 0, size: 0, ringR: 0, x: 0, z: 0, y: 0
  };
  const _hitLast = {
    x: 0, z: 0, y: 0, kind: 'land', surface: 'wet', power: 0,
    count: 0, chips: 0, speed: 0, life: 0, size: 0, ringR: 0, at: 0
  };

  function emitHit(x, z, o){
    const kind = HIT_KINDS.indexOf(o.kind) >= 0 ? o.kind : 'land';
    const surfKey = normSurface(o.surface);
    const power = clamp3((typeof o.power === 'number' && isFinite(o.power)) ? o.power : 0.7, 0, 1);
    const lowEnd = quality <= 0.62;

    const gy = hitGroundY(o);
    const sx = x, sz = z, sy = gy + 0.02;

    const s = SURF_DEF[surfKey];
    const k = KIND_DEF[kind];
    const sc = SURF_COL[surfKey];
    /* 形态可以覆盖材质配色（比如 poop 永远是褐色，不会变成蓝色水花） */
    const glowCols = KIND_COL[kind].glow || sc.glow;
    const softCols = KIND_COL[kind].soft || sc.soft;
    const spec = hitSpecFor(kind, surfKey, power);

    /* 黏稠形态（poop）不产生碎片：它只会糊住，不会崩碎 */
    if (k.sticky) spec.chips = 0;

    /* 低端：只留环 + 核心 + 少量粒子，命中依然看得见 */
    if (lowEnd){
      spec.count = Math.min(spec.count, 5);
      spec.chips = 0;
      spec.glow = Math.min(3, spec.count - 1);
      spec.soft = spec.count - 1 - spec.glow;
    }

    const d = readHitDir(o.dir);
    const useDir = !!k.dirs && d.ok;
    /* 方向性形态（dash / slip）把水线甩在身后：沿 -dir 展开 */
    const baseAng = useDir ? Math.atan2(d.z, d.x) + Math.PI : 0;
    const cone = useDir ? k.cone : Math.PI;

    /* --- 冲击核心：速度 0，永远钉在精确落点上 --- */
    const core = takeHit(poolGlow);
    if (core){
      const cc = CORE_COL[kind];
      core.x = sx; core.y = sy; core.z = sz;
      core.vx = core.vy = core.vz = 0;
      core.life = core.max = 0.09 + 0.11 * power;
      core.size = 0.065 + 0.095 * power;
      core.size1 = core.size * 1.55;
      core.r = cc.r; core.g = cc.g; core.b = cc.b;
      core.a = 0.68; core.grav = 0; core.drag = 0;
      core.sticky = 0; core.ground = gy; core.core = 1;
    }

    /* --- 冲击闪光：贴地的一团短命亮斑，静止帧也能看出「打到了这里」 --- */
    const nFlash = lowEnd ? 1 : 2;
    for (let i = 0; i < nFlash; i++){
      _pt.life = 0.08 + 0.05 * power;
      _pt.size = (0.085 + 0.105 * power) * (i === 0 ? 1 : 0.60);
      _pt.size1 = _pt.size * 1.6;
      _pt.col = glowCols[0];
      _pt.a = 0.26;
      _pt.grav = 0; _pt.drag = 0;
      _pt.sticky = 0; _pt.ground = gy; _pt.core = 0;
      spawnPoint(poolGlow, sx, sy, sz, 0, 0, 0, _pt);
    }

    /* --- 地面扩散圈：复用 ringMesh，中心就是落点 --- */
    pushRing(sx, sz, spec.ringCol, 0.05, spec.ringR, spec.ringDur, gy);

    /* --- 辉光粒子：水花 / 火星 / 玻璃亮点 --- */
    for (let i = 0; i < spec.glow; i++){
      const a = baseAng + (Math.random() * 2 - 1) * cone;
      const el = k.elev[0] + Math.random() * (k.elev[1] - k.elev[0]);
      const ce = Math.cos(el), se = Math.sin(el);
      const spd = spec.speed * (0.5 + Math.random() * 0.9);
      const size = spec.size * (0.65 + Math.random() * 0.7);
      _pt.life = spec.life * (0.72 + Math.random() * 0.55);
      _pt.size = size;
      _pt.size1 = size * 0.28;
      _pt.col = glowCols[(Math.random() * glowCols.length) | 0];
      _pt.a = 0.95;
      _pt.grav = spec.grav * (0.85 + Math.random() * 0.4);
      _pt.drag = s.drag * 0.6;
      _pt.sticky = 0;
      _pt.ground = gy + 0.008;
      _pt.core = 0;
      spawnPoint(poolGlow, sx, sy, sz,
        Math.cos(a) * ce * spd, se * spd, Math.sin(a) * ce * spd, _pt);
    }

    /* --- 柔粒子：烟尘 / 绒毛 / 泥点 / 黏稠飞溅 --- */
    for (let i = 0; i < spec.soft; i++){
      const a = baseAng + (Math.random() * 2 - 1) * cone;
      const el = k.elev[0] + Math.random() * (k.elev[1] - k.elev[0]);
      const ce = Math.cos(el), se = Math.sin(el);
      const spd = spec.speed * (0.45 + Math.random() * 0.75) * 0.62;
      const size = spec.size * (0.9 + Math.random() * 0.8) * 1.0;
      _pt.life = spec.life * (0.8 + Math.random() * 0.6);
      _pt.size = size;
      _pt.size1 = size * (1.5 + Math.random() * 0.6);
      _pt.col = softCols[(Math.random() * softCols.length) | 0];
      _pt.a = (0.32 + Math.random() * 0.16) * (s.softA || 1);
      _pt.grav = spec.grav * (0.7 + Math.random() * 0.5);
      _pt.drag = s.drag * 1.6;
      _pt.sticky = k.sticky ? 1 : 0;
      _pt.ground = gy + 0.006;
      _pt.core = 0;
      spawnPoint(poolSoft, sx, sy, sz,
        Math.cos(a) * ce * spd, se * spd + 0.25, Math.sin(a) * ce * spd, _pt);
    }

    /* --- 碎片：一个 InstancedMesh 装所有材质 --- */
    if (spec.chips > 0){
      const shape = CHIP_SHAPE[surfKey] || CHIP_SHAPE.glass;
      for (let i = 0; i < spec.chips; i++){
        const rec = takeHit(poolChip);
        if (!rec) break;
        const a = baseAng + (Math.random() * 2 - 1) * cone;
        const el = Math.min(1.25, k.elev[0] + 0.28 + Math.random() * 0.55);
        const ce = Math.cos(el), se = Math.sin(el);
        const spd = spec.speed * (0.40 + Math.random() * 0.6);
        const col = sc.chip[(Math.random() * sc.chip.length) | 0];
        rec.x = sx; rec.y = sy; rec.z = sz;
        rec.vx = Math.cos(a) * ce * spd;
        rec.vy = se * spd + 0.2;
        rec.vz = Math.sin(a) * ce * spd;
        rec.life = rec.max = spec.life * (0.75 + Math.random() * 0.6);
        rec.size = spec.size; rec.size1 = spec.size;
        rec.a = 1; rec.grav = spec.grav * 1.05; rec.drag = 0.9;
        rec.r = col.r; rec.g = col.g; rec.b = col.b;
        rec.sx = shape[0] * (0.7 + Math.random() * 0.8);
        rec.sy = shape[1] * (0.6 + Math.random() * 0.9);
        rec.sz = shape[2] * (0.7 + Math.random() * 0.8);
        rec.rx = Math.random() * TAU;
        rec.ry = Math.random() * TAU;
        rec.rz = Math.random() * TAU;
        rec.wx = (Math.random() - 0.5) * 22;
        rec.wy = (Math.random() - 0.5) * 22;
        rec.wz = (Math.random() - 0.5) * 22;
        rec.sticky = k.sticky ? 1 : 0;
        rec.ground = gy;
        rec.core = 0;
        rec.settled = 0;
      }
    }

    /* --- 形态附加：让每种事件的「样子」一眼能分出来 --- */

    /* poop：黏稠，落点先糊一团，飞出去的也很快粘住 */
    if (k.blob){
      const nB = lowEnd ? 1 : 3 + Math.round(power * 3);
      for (let i = 0; i < nB; i++){
        const col = softCols[(Math.random() * softCols.length) | 0];
        _pt.life = 0.55 + power * 0.45;
        _pt.size = (0.105 + power * 0.105) * (0.8 + Math.random() * 0.5);
        _pt.size1 = _pt.size * 1.35;
        _pt.col = col;
        _pt.a = 0.78;
        _pt.grav = 6; _pt.drag = 5.5;
        _pt.sticky = 1; _pt.ground = gy; _pt.core = 0;
        spawnPoint(poolSoft, sx, sy, sz,
          (Math.random() - 0.5) * 0.9, 0.2 + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.9, _pt);
      }
      /* 黏稠的坨：少量深色小碎块，落地就停 */
      if (!lowEnd){
        const nC = 2 + Math.round(power * 2);
        for (let i = 0; i < nC; i++){
          const rec = takeHit(poolChip);
          if (!rec) break;
          const col = softCols[(Math.random() * softCols.length) | 0];
          rec.x = sx; rec.y = sy; rec.z = sz;
          rec.vx = (Math.random() - 0.5) * 1.6;
          rec.vy = 0.6 + Math.random() * 1.3;
          rec.vz = (Math.random() - 0.5) * 1.6;
          rec.life = rec.max = 0.6 + power * 0.5;
          rec.size = spec.size; rec.size1 = spec.size;
          rec.a = 1; rec.grav = 9; rec.drag = 0;
          rec.r = col.r; rec.g = col.g; rec.b = col.b;
          rec.sx = 0.045 * (0.7 + Math.random() * 0.7);
          rec.sy = 0.030 * (0.7 + Math.random() * 0.7);
          rec.sz = 0.045 * (0.7 + Math.random() * 0.7);
          rec.rx = Math.random() * TAU; rec.ry = Math.random() * TAU; rec.rz = Math.random() * TAU;
          rec.wx = rec.wy = rec.wz = 0;
          rec.sticky = 1; rec.ground = gy; rec.core = 0; rec.settled = 0;
        }
      }
    }

    /* crash：火花之外补几团上升的烟 */
    if (k.smoke){
      const nS = lowEnd ? 1 : 3 + Math.round(power * 4);
      for (let i = 0; i < nS; i++){
        const col = SURF_COL.metal.soft[(Math.random() * SURF_COL.metal.soft.length) | 0];
        _pt.life = 0.55 + Math.random() * 0.55;
        _pt.size = (0.10 + power * 0.10) * (0.8 + Math.random() * 0.6);
        _pt.size1 = _pt.size * 3.4;
        _pt.col = col;
        _pt.a = 0.26;
        _pt.grav = -0.7; _pt.drag = 2.2;
        _pt.sticky = 0; _pt.ground = gy; _pt.core = 0;
        spawnPoint(poolSoft, sx, sy, sz,
          (Math.random() - 0.5) * 1.1, 0.45 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.1, _pt);
      }
    }

    /* flip / land：贴地铺开的一圈尘 */
    if (k.dust){
      const nD = lowEnd ? 1 : (2 + Math.round(power * 3)) * (k.dust || 1);
      for (let i = 0; i < nD; i++){
        const a = Math.random() * TAU;
        const spd = spec.speed * (0.5 + Math.random() * 0.5);
        const col = softCols[(Math.random() * softCols.length) | 0];
        _pt.life = spec.life * (0.7 + Math.random() * 0.5);
        _pt.size = spec.size * (1.25 + Math.random() * 0.7);
        _pt.size1 = _pt.size * 2.2;
        _pt.col = col;
        _pt.a = 0.42;
        _pt.grav = 1.1; _pt.drag = 2.6;
        _pt.sticky = 0; _pt.ground = gy; _pt.core = 0;
        spawnPoint(poolSoft, sx, sy, sz,
          Math.cos(a) * spd, 0.15 + Math.random() * 0.35,
          Math.sin(a) * spd, _pt);
      }
    }

    /* dash / slip：贴地掠过的一层水膜，拉出水线 / 水痕 */
    if (k.sheet && useDir){
      const nW = lowEnd ? 1 : 4 + Math.round(power * 3);
      for (let i = 0; i < nW; i++){
        const bx = -d.x, bz = -d.z;
        const spread = useDir ? k.cone * 0.8 : 0;
        const a = baseAng + (Math.random() * 2 - 1) * spread;
        const spd = spec.speed * (1.05 + Math.random() * 0.7);
        _pt.life = 0.26 + Math.random() * 0.2;
        _pt.size = (0.14 + 0.14 * power) * (0.75 + Math.random() * 0.5);
        _pt.size1 = _pt.size * 2.1;
        _pt.col = sc.glow[1] || glowCols[0];
        _pt.a = 0.30;
        _pt.grav = 0; _pt.drag = 2.4;
        _pt.sticky = 0; _pt.ground = gy + 0.004; _pt.core = 0;
        spawnPoint(poolGlow, sx, sy, sz,
          Math.cos(a) * spd + bx * 0.5, 0.12,
          Math.sin(a) * spd + bz * 0.5, _pt);
      }
    }

    /* --- 记录本次命中（验收可读） --- */
    hitTotal++;
    _hitOut.kind = kind; _hitOut.surface = surfKey; _hitOut.power = power;
    _hitOut.count = spec.count; _hitOut.chips = spec.chips;
    _hitOut.glow = spec.glow; _hitOut.soft = spec.soft;
    _hitOut.speed = spec.speed; _hitOut.life = spec.life; _hitOut.size = spec.size;
    _hitOut.ringR = spec.ringR; _hitOut.x = sx; _hitOut.z = sz; _hitOut.y = sy;

    _hitLast.x = sx; _hitLast.z = sz; _hitLast.y = sy;
    _hitLast.kind = kind; _hitLast.surface = surfKey; _hitLast.power = power;
    _hitLast.count = spec.count; _hitLast.chips = spec.chips;
    _hitLast.speed = spec.speed; _hitLast.life = spec.life; _hitLast.size = spec.size;
    _hitLast.ringR = spec.ringR;
    _hitLast.at = +time.toFixed(3);
  }

  /* ---------- 每帧推进：先画后积分，出生帧就画在精确落点上 ---------- */
  function updateHitPoints(pool, sys, dt){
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
      const a = p.a * Math.pow(f, 0.8);
      const sz = p.size + (p.size1 - p.size) * (1 - f);
      sys.push(p.x, p.y, p.z, p.r, p.g, p.b, a, sz);

      p.vy -= p.grav * dt;
      if (p.drag > 0){
        const k = 1 / (1 + p.drag * dt);
        p.vx *= k; p.vz *= k;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;

      if (p.y < p.ground){
        p.y = p.ground;
        if (p.sticky){
          p.vy = 0; p.vx *= 0.12; p.vz *= 0.12;
          if (p.life > 0.45) p.life = 0.45;
        } else {
          p.vy = -p.vy * 0.22;
          p.vx *= 0.62; p.vz *= 0.62;
          if (Math.abs(p.vy) < 0.35){ p.vy = 0; if (p.life > 0.4) p.life = 0.4; }
        }
      }
    }
    sys.end();
  }

  function updateHitChips(dt){
    const pool = poolChip;
    const it = pool.items;
    let n = 0;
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
      const dim = 0.55 + 0.45 * f;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      const g = 0.5 + 0.5 * f;
      _dummy.scale.set(p.sx * g, p.sy * g, p.sz * g);
      _dummy.updateMatrix();
      chipMesh.setMatrixAt(n, _dummy.matrix);
      chipMesh.setColorAt(n, _col.setRGB(p.r * dim, p.g * dim, p.b * dim));
      n++;

      p.vy -= p.grav * dt;
      if (p.drag > 0){
        const kd = 1 / (1 + p.drag * dt);
        p.vx *= kd; p.vz *= kd;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt;

      const bottom = p.ground + p.sy * 0.5;
      if (p.y <= bottom){
        p.y = bottom;
        if (p.vy < -0.45 && p.settled < 2 && !p.sticky){
          p.vy = -p.vy * 0.30;
          p.vx *= 0.55; p.vz *= 0.55;
          p.wx *= 0.45; p.wy *= 0.45; p.wz *= 0.45;
          p.settled++;
        } else {
          p.vy = 0; p.vx *= 0.5; p.vz *= 0.5;
          p.wx = p.wy = p.wz = 0;
        }
      }
    }
    chipMesh.count = n;
    chipMesh.visible = n > 0;
    chipMesh.instanceMatrix.needsUpdate = true;
    if (chipMesh.instanceColor) chipMesh.instanceColor.needsUpdate = true;
  }

  function updateHits(dt){
    if (!hitGlowSys) return;
    updateHitPoints(poolGlow, hitGlowSys, dt);
    updateHitPoints(poolSoft, hitSoftSys, dt);
    updateHitChips(dt);
  }

  /* InstancedMesh 的 instanceColor 要配 USE_COLOR：几何上必须有 color 属性，
     否则默认值会把它乘成 0（整块变黑）。这里补一条全白顶点色。 */
  function ensureWhiteColors(geo){
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    arr.fill(1);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }

  function buildHits(){
    buildHitColors();
    hitGlowSys = makePoints(MAX_HIT_GLOW, THREE.AdditiveBlending, hitDotTexture(), 6);
    hitSoftSys = makePoints(MAX_HIT_SOFT, THREE.NormalBlending, smokeTexture(), 3);

    const geo = ensureWhiteColors(new THREE.BoxGeometry(1, 1, 1));
    /* 同样需要 vertexColors，否则木屑 / 玻璃碴全是白的 */
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.55, metalness: 0.20, flatShading: true,
      vertexColors: true, emissive: 0x1c1c1c, emissiveIntensity: 1.0
    });
    chipMesh = new THREE.InstancedMesh(geo, mat, MAX_HIT_CHIP);
    chipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    chipMesh.frustumCulled = false;
    chipMesh.count = 0;
    chipMesh.visible = false;
    chipMesh.castShadow = false;
    chipMesh.receiveShadow = false;
    chipMesh.renderOrder = 5;
    for (let i = 0; i < MAX_HIT_CHIP; i++) chipMesh.setColorAt(i, _col.setRGB(0, 0, 0));
    chipMesh.instanceColor.needsUpdate = true;
    scene.add(chipMesh);
  }

  /* =========================================================
     手电 / 车灯（InstancedMesh 锥体 + Point 灯点）
     ========================================================= */
  const CONE_GEO = new THREE.CylinderGeometry(0.02, 1, 1, 18, 1, true);
  let torchWide = null, torchCore = null;
  let carWide = null, carCore = null;
  let glowSys = null;
  let torchMatWide = null, torchMatCore = null;
  let carMatWide = null, carMatCore = null;

  const BEAM_VS = [
    'varying float vV;',
    'void main(){',
    '  vV = uv.y;',
    '  vec4 mv;',
    '  #ifdef USE_INSTANCING',
    '    mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);',
    '  #else',
    '    mv = modelViewMatrix * vec4(position, 1.0);',
    '  #endif',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');
  const BEAM_FS = [
    'uniform vec3 uColor;',
    'uniform float uOpacity;',
    'varying float vV;',
    'void main(){',
    '  float a = pow(clamp(vV, 0.0, 1.0), 1.45) * uOpacity;',
    '  if (a < 0.003) discard;',
    '  gl_FragColor = vec4(uColor, a);',
    '}'
  ].join('\n');

  /* 沿长度渐隐的锥体：灯头亮、远端化进雾里，不会把整条街涂白 */
  function makeBeamMat(color, opacity){
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity }
      },
      vertexShader: BEAM_VS,
      fragmentShader: BEAM_FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false
    });
  }

  function buildBeams(){
    torchMatWide = makeBeamMat(0xffb860, 0.030);
    torchMatCore = makeBeamMat(0xffdfa0, 0.045);
    carMatWide  = makeBeamMat(0xffeccb, 0.045);
    carMatCore  = makeBeamMat(0xfff8e6, 0.070);

    torchWide = new THREE.InstancedMesh(CONE_GEO, torchMatWide, MAX_TORCH);
    torchCore = new THREE.InstancedMesh(CONE_GEO, torchMatCore, MAX_TORCH);
    carWide = new THREE.InstancedMesh(CONE_GEO, carMatWide, MAX_CAR * 2);
    carCore = new THREE.InstancedMesh(CONE_GEO, carMatCore, MAX_CAR * 2);

    for (const m of [torchWide, torchCore, carWide, carCore]){
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 7;
      scene.add(m);
    }

    glowSys = makePoints(220, THREE.AdditiveBlending, glowTexture(), 6);
  }

  function beamMatrix(mesh, idx, ox, oy, oz, dx, dy, dz, len, radius){
    _v1.set(dx, dy, dz).normalize();
    _v2.set(ox, oy, oz).addScaledVector(_v1, len * 0.5);
    _dummy.position.copy(_v2);
    _q.setFromUnitVectors(COLOR_DOWN, _v1);
    _dummy.quaternion.copy(_q);
    _dummy.scale.set(radius, len, radius);
    _dummy.updateMatrix();
    mesh.setMatrixAt(idx, _dummy.matrix);
  }

  /* 镜头钻进锥形光束里时，加法混合的锥面会糊满整块屏幕（粉色大斜带）。
     这里判断镜头是否落在光锥体积内，命中就不画这束光。 */
  function camInBeam(ox, oz, dx, dz, len, rad, cam){
    const tx = cam.x - ox, tz = cam.z - oz;
    const along = tx * dx + tz * dz;
    if (along < 0.15 || along > len) return false;
    const lat = Math.abs(tx * (-dz) + tz * dx);
    return lat < rad;
  }

  function updateBeams(state, dt){
    glowSys.begin();

    const owners = (state && state.owners) || [];
    const cam = camera.position;
    let torchCount = 0;
    let bestTorch = null, bestTorchD = 1e9;

    for (let i = 0; i < owners.length && torchCount < MAX_TORCH; i++){
      const o = owners[i];
      if (!o) continue;
      const torch = clamp3(o.torch || 0, 0, 1);
      if (torch < 0.04) continue;
      if (typeof o.floor === 'number' && o.floor !== simFloor) continue;

      const ox = w3x(o.x), oz = w3z(o.y);
      const d2c = (ox - cam.x) * (ox - cam.x) + (oz - cam.z) * (oz - cam.z);
      if (d2c > 30 * 30) continue;
      /* 近处只保留实际照明，避免镜头穿过光锥。 */
      if (d2c < 6 * 6){
        if (d2c < bestTorchD){ bestTorchD = d2c; bestTorch = o; }
        continue;
      }

      let a = (typeof o.ang === 'number' && isFinite(o.ang)) ? o.ang : 0;
      const dx = Math.cos(a), dz = Math.sin(a);
      const handY = floorY + 1.22 * ((o.look && o.look.scale) || 1);
      const bdx = dx, bdy = -0.10, bdz = dz;

      const len = 4.7 + torch * 1.0;
      if (d2c < bestTorchD){ bestTorchD = d2c; bestTorch = o; }
      /* 镜头在光锥里只保留实际照明。 */
      if (camInBeam(ox, oz, dx, dz, len, 1.15, cam)) continue;
      beamMatrix(torchWide, torchCount, ox, handY, oz, bdx, bdy, bdz, len, 0.90);
      beamMatrix(torchCore, torchCount, ox, handY, oz, bdx, bdy, bdz, len * 0.96, 0.44);
      torchCount++;

      /* 灯头亮点 + 脚前的一小片光 */
      glowSys.push(ox + dx * 0.18, handY - 0.02, oz + dz * 0.18,
        1.0, 0.86, 0.55, 0.70 * torch, 0.28 + 0.18 * torch);
      glowSys.push(ox + dx * 2.9, floorY + 0.03, oz + dz * 2.9,
        1.0, 0.82, 0.54, 0.10 * torch, 1.6);

    }

    torchWide.count = torchCount;
    torchCore.count = torchCount;
    torchWide.visible = torchCore.visible = torchCount > 0;
    torchWide.instanceMatrix.needsUpdate = true;
    torchCore.instanceMatrix.needsUpdate = true;
    torchLit = torchCount;

    // The nearest flashlight has its own cone and never steals the fire light.
    torchLight.intensity=0;
    if(bestTorch && bestTorchD<15*15){
      const a=Number.isFinite(bestTorch.ang)?bestTorch.ang:0;
      const x=w3x(bestTorch.x),z=w3z(bestTorch.y),y=floorY+1.22*(bestTorch.look?.scale||1);
      torchLight.position.set(x,y,z);
      torchLight.target.position.set(x+5*Math.cos(a),y-.5,z+5*Math.sin(a));
      torchLight.intensity=1.68*clamp3(bestTorch.torch,0,1)*(1-THREE.MathUtils.smoothstep(bestTorchD,9*9,15*15));
    }

    /* ---------- 车灯 ---------- */
    const cars = (state && state.cars) || [];
    const gain=LIGHT3.headlightsGain(DAY3.view);
    carMatWide.uniforms.uOpacity.value=.045*gain;
    carMatCore.uniforms.uOpacity.value=.070*gain;
    let beamCount = 0;
    carLit = 0;

    for (let i = 0; i < cars.length && carLit < MAX_CAR; i++){
      const c = cars[i];
      if (!c || c.crashed || c.exploded) continue;
      const cx = w3x(c.x), cz = w3z(c.y);
      const dxc = cx - cam.x, dzc = cz - cam.z;
      const d2c = dxc * dxc + dzc * dzc;
      if (d2c > 30 * 30) continue;
      if (d2c < 5 * 5) continue;

      const yaw=CONTACT3.carYaw(c);
      const fdx=Math.sin(yaw),fdz=Math.cos(yaw);
      const lx = -fdz, lz = fdx;   // 侧向
      const mount=A3.carMount(c);
      if(!mount||c.launched)continue;
      const {nose:half,side:offset,y}=mount;
      const baseY=(c.deckY||0)+y;
      const fx0 = cx + fdx * half, fz0 = cz + fdz * half;
      /* 镜头贴着车头/在灯柱里：跳过锥面，避免整屏泛白 */
      if (gain>.01 && !camInBeam(fx0, fz0, fdx, fdz, 10.0, 1.1, cam)){
        /* 两束前灯 */
        for (let s = -1; s <= 1; s += 2){
          const ox = fx0 + lx * offset * s;
          const oz = fz0 + lz * offset * s;
          beamMatrix(carWide, beamCount, ox, baseY, oz, fdx, (.05-y)/6, fdz, 10.0, 0.90);
          beamMatrix(carCore, beamCount, ox, baseY, oz, fdx, (.05-y)/6, fdz, 9.6, 0.40);
          beamCount++;
        }

        /* 地面光池 */
        glowSys.push(fx0 + fdx * 3.2, baseY - y + .03, fz0 + fdz * 3.2,
          1.0, 0.86, 0.60, 0.075*gain, 2.4);
      }

      /* 尾灯（红） */
      const rx = cx - fdx * (half + 0.02), rz = cz - fdz * (half + 0.02);
      const brake = (c.brake || 0) > 0.4;
      for (let s = -1; s <= 1; s += 2){
        glowSys.push(rx + lx * offset * s, baseY + 0.02, rz + lz * offset * s,
          1.0, brake ? 0.18 : 0.10, 0.06,
          brake ? 0.95 : 0.65, brake ? 0.34 : 0.22);
      }
      carLit++;
    }

    carWide.count = beamCount;
    carCore.count = beamCount;
    carWide.visible = carCore.visible = beamCount > 0;
    carWide.instanceMatrix.needsUpdate = true;
    carCore.instanceMatrix.needsUpdate = true;

    glowSys.end();
  }

  /* =========================================================
     地面扩散圈：一个 InstancedMesh
     ========================================================= */
  let ringMesh = null;
  const apiRings = [];

  function buildRings(){
    const geo = ensureWhiteColors(new THREE.RingGeometry(0.90, 1.0, 44));
    geo.rotateX(-Math.PI / 2);
    /* 单面即可：圈永远贴地朝上，镜头不会钻到地板下面。
       双面 + 半透明在 r149 会拆成两次绘制，白白多 1 个 draw call。 */
    /* vertexColors 必须为 true：r149 里 InstancedMesh 的 instanceColor
       只有在 USE_COLOR 打开时才会进片元，否则整圈退化成白色。 */
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.34, vertexColors: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.FrontSide, fog: true
    });
    ringMesh = new THREE.InstancedMesh(geo, mat, MAX_RING);
    ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ringMesh.frustumCulled = false;
    ringMesh.count = 0;
    /* 先初始化 instanceColor */
    for (let i = 0; i < MAX_RING; i++) ringMesh.setColorAt(i, _col.setRGB(0, 0, 0));
    ringMesh.instanceColor.needsUpdate = true;
    scene.add(ringMesh);
  }

  function updateRings(state, dt){
    const list = (state && state.rings) || [];
    let n = 0;

    for (let i = apiRings.length - 1; i >= 0; i--){
      apiRings[i].life -= dt;
      if (apiRings[i].life <= 0) apiRings.splice(i, 1);
    }

    const total = Math.min(MAX_RING, list.length + apiRings.length);
    for (let i = 0; i < list.length && n < total; i++){
      const r = list[i];
      if (!r) continue;
      const k = clamp3(1 - r.life / (r.max || 0.4), 0, 1);
      const rad = (r.r0 + (r.r1 - r.r0) * k) / 40;
      placeRing(n++, w3x(r.x), w3z(r.y), r.color, rad, 1 - k);
    }
    for (let i = 0; i < apiRings.length && n < total; i++){
      const r = apiRings[i];
      const k = clamp3(1 - r.life / r.max, 0, 1);
      placeRing(n++, r.x, r.z, r.color, r.r0 + (r.r1 - r.r0) * k, 1 - k, r.gy);
    }

    if (n > ringPeak) ringPeak = n;
    ringMesh.count = n;
    ringMesh.visible = n > 0;
    ringMesh.instanceMatrix.needsUpdate = true;
    if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
  }

  function placeRing(idx, x, z, color, radius, fade, gy){
    const baseY = (typeof gy === 'number' && isFinite(gy)) ? gy : floorY;
    _dummy.position.set(x, baseY + 0.024, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(Math.max(0.02, radius), 1, Math.max(0.02, radius));
    _dummy.updateMatrix();
    ringMesh.setMatrixAt(idx, _dummy.matrix);
    const c = col3(color, 0xffffff);
    ringMesh.setColorAt(idx, _col.setRGB(c.r * fade, c.g * fade, c.b * fade));
  }

  /* =========================================================
     文字 / 气泡（canvas → sprite）
     ========================================================= */
  const FONT_STACK = '-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
  const texCache = new Map();
  let texTick = 0;
  let _probe = null;
  function probeCtx(){
    if (!_probe) _probe = canvas2(8, 8).getContext('2d');
    return _probe;
  }

  function cacheTex(key, w, h, draw){
    const hit = texCache.get(key);
    if (hit){ hit.last = ++texTick; return hit; }
    const c = canvas2(w, h);
    draw(c.getContext('2d'), c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const e = { tex, w: c.width, h: c.height, last: ++texTick };
    texCache.set(key, e);
    if (texCache.size > 200){
      const inUse = new Set();
      for (const arr of [bubbleSprites, textSprites, popSprites]){
        if (!arr) continue;
        for (const sp of arr){ if (sp.material && sp.material.map) inUse.add(sp.material.map); }
      }
      let oldest = null, ok = null;
      for (const [k, v] of texCache){
        if (v.last < texTick - 2 && !inUse.has(v.tex) && (!oldest || v.last < oldest.last)){ oldest = v; ok = k; }
      }
      if (ok){ texCache.get(ok).tex.dispose(); texCache.delete(ok); }
    }
    return e;
  }

  function textTexture(str, color, px){
    const txt = String(str === undefined ? '' : str);
    const fs = Math.max(18, Math.round(px || 42));
    const key = 't|' + fs + '|' + color + '|' + txt;
    const hit = texCache.get(key);
    if (hit){ hit.last = ++texTick; return hit; }
    /* 先测量宽度（共用一个测量 canvas，避免每帧新建） */
    const probe = probeCtx();
    probe.font = '700 ' + fs + 'px ' + FONT_STACK;
    const tw = Math.ceil(probe.measureText(txt).width);
    const w = Math.min(1024, tw + 28);
    const h = Math.ceil(fs * 1.62);
    return cacheTex(key, w, h, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      g.font = '700 ' + fs + 'px ' + FONT_STACK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = Math.max(4, fs * 0.16);
      g.strokeStyle = 'rgba(0,0,0,.72)';
      g.strokeText(txt, W / 2, H / 2 + 1);
      g.fillStyle = color || '#f0e4cc';
      g.fillText(txt, W / 2, H / 2 + 1);
    });
  }

  function splitBubbleLines(txt, probe, maxW){
    if (probe.measureText(txt).width <= maxW || txt.length <= 10) return [txt];
    // 优先在标点处折成两行，避免中文字被横向挤扁发糊
    const mid = Math.floor(txt.length * 0.5);
    let best = -1, bestScore = 1e9;
    for (let i = Math.max(4, mid - 6); i <= Math.min(txt.length - 4, mid + 6); i++){
      const ch = txt[i - 1];
      if ('！？，。、：；…— '.includes(ch)){
        const sc = Math.abs(i - mid);
        if (sc < bestScore){ bestScore = sc; best = i; }
      }
    }
    const cut = best > 0 ? best : mid;
    const l1 = txt.slice(0, cut).trim();
    const l2 = txt.slice(cut).trim();
    return l2 ? [l1, l2] : [l1];
  }

  function bubbleTexture(str){
    const txt = String(str === undefined ? '' : str);
    const key = 'b2|' + txt;
    const hit = texCache.get(key);
    if (hit){ hit.last = ++texTick; return hit; }
    const fs = 56;
    const probe = probeCtx();
    probe.font = '700 ' + fs + 'px ' + FONT_STACK;
    const lines = splitBubbleLines(txt, probe, 760);
    let maxTw = 0;
    for (const ln of lines) maxTw = Math.max(maxTw, Math.ceil(probe.measureText(ln).width));
    const w = Math.min(980, Math.max(180, maxTw + 84));
    const lineH = 68;
    const bh = lines.length > 1 ? (lineH * 2 + 44) : 106;
    const h = bh + 20;
    const entry = cacheTex(key, w, h, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      const bw = W, boxH = H - 20;
      const r = 24;
      g.beginPath();
      g.moveTo(r + 3, 3);
      g.lineTo(bw - r - 3, 3);
      g.quadraticCurveTo(bw - 3, 3, bw - 3, r + 3);
      g.lineTo(bw - 3, boxH - r);
      g.quadraticCurveTo(bw - 3, boxH, bw - r - 3, boxH);
      /* 小尾巴 */
      g.lineTo(bw * 0.54 + 12, boxH);
      g.lineTo(bw * 0.48, H - 3);
      g.lineTo(bw * 0.46 - 10, boxH);
      g.lineTo(r + 3, boxH);
      g.quadraticCurveTo(3, boxH, 3, boxH - r);
      g.lineTo(3, r + 3);
      g.quadraticCurveTo(3, 3, r + 3, 3);
      g.closePath();
      g.fillStyle = 'rgba(255,250,238,.97)';
      g.fill();
      g.strokeStyle = 'rgba(24,20,16,.72)';
      g.lineWidth = 4;
      g.stroke();
      g.font = '700 ' + fs + 'px ' + FONT_STACK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#171412';
      if (lines.length === 1){
        g.fillText(lines[0], W / 2, boxH / 2 + 2, W - 44);
      } else {
        g.fillText(lines[0], W / 2, boxH * 0.5 - lineH * 0.48 + 2, W - 44);
        g.fillText(lines[1], W / 2, boxH * 0.5 + lineH * 0.50 + 2, W - 44);
      }
    });
    entry.lines = lines.length;
    return entry;
  }

  function makeSpritePool(n, order, opts){
    const arr = [];
    const o = opts || {};
    for (let i = 0; i < n; i++){
      const mat = new THREE.SpriteMaterial({
        transparent: true, opacity: 0, depthWrite: false,
        depthTest: o.depthTest !== false, fog: o.fog !== false
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = order || 20;
      scene.add(sp);
      arr.push(sp);
    }
    return arr;
  }

  let bubbleSprites = [], textSprites = [], popSprites = [];
  function buildTexts(){
    bubbleSprites = makeSpritePool(MAX_BUBBLE, 22, { fog: false, depthTest: false });
    textSprites = makeSpritePool(MAX_TEXT, 21, { fog: false, depthTest: false });
    popSprites = makeSpritePool(MAX_POP, 23, { fog: false, depthTest: false });
  }

  function setSpriteTex(sp, entry, hWorld){
    if (sp.material.map !== entry.tex){
      sp.material.map = entry.tex;
      sp.material.needsUpdate = true;
    }
    const w = hWorld * entry.w / entry.h;
    sp.scale.set(w, hWorld, 1);
  }

  function updateBubbles(state, dt){
    bubbleShown = 0;
    // Godot 原生 2D Retina HUD（ui/tracker.gd speech_bubbles）直接绘制高清对话气泡，关闭模糊的 3D Sprite 气泡避免重影！
    if (typeof Tide !== 'undefined'){
      for (let i = 0; i < bubbleSprites.length; i++) bubbleSprites[i].visible = false;
      return;
    }
    const npcs=state?.riders?.length ? state.riders.concat(state.npcs||[]) : state?.npcs||[];
    const cam = camera.position;

    for (let i = 0; i < npcs.length && bubbleShown < MAX_BUBBLE; i++){
      const n = npcs[i];
      if (!n || !n.bubble || n.state === 'dead' || n.rail && !n.railCanSee) continue;
      if (typeof n.floor === 'number' && n.floor !== simFloor) continue;
      const life = n.bubble.life || 0;
      if (life <= 0.02) continue;

      const x = w3x(n.x), z = w3z(n.y);
      const d2 = (x - cam.x) * (x - cam.x) + (z - cam.z) * (z - cam.z);
      if (d2 > 30 * 30) continue;

      const sp = bubbleSprites[bubbleShown++];
      const entry = bubbleTexture(n.bubble.txt);
      const dist = Math.sqrt(d2);
      const baseH = (entry.lines || 1) > 1 ? 0.98 : 0.68;
      const hWorld = baseH * clamp3(dist / 10.5, 0.28, 1.32);
      setSpriteTex(sp, entry, hWorld);
      const scale = (n.look && n.look.scale) || 1;
      sp.position.set(x, (n.deckY??floorY) + 1.88 * scale - (n.seatMix||0)*.34 + hWorld * 0.5 + 0.08, z);
      sp.material.opacity = clamp3(life / 0.45, 0, 1) * (0.96 + Math.sin(time * 18) * 0.015);
      sp.visible = true;
    }

    for (let i = bubbleShown; i < bubbleSprites.length; i++) bubbleSprites[i].visible = false;
  }

  function updateTexts(state, dt){
    const texts = (state && state.texts) || [];
    const shown = Math.min(MAX_TEXT, texts.length);
    for (let i = 0; i < shown; i++){
      const t = texts[texts.length - shown + i];
      const sp = textSprites[i];
      const k = clamp3(t.life / (t.max || 0.9), 0, 1);
      const entry = textTexture(t.txt, t.color, 44);
      const tx = w3x(t.x), tz = w3z(t.y);
      const tdist = Math.max(0.4, Math.hypot(tx - camera.position.x, tz - camera.position.z));
      const hWorld = clamp3((t.size || 13) * 0.030, 0.22, 0.55) * clamp3(tdist / 12, 0.40, 1.8);
      setSpriteTex(sp, entry, hWorld);
      sp.position.set(tx, floorY + 0.68 + (1 - k) * 0.5, tz);
      sp.material.opacity = Math.min(1, k * 1.6);
      sp.visible = true;
    }
    for (let i = shown; i < textSprites.length; i++) textSprites[i].visible = false;

    /* popText：世界坐标，字号按 px 近似换算 */
    for (let i = 0; i < popSprites.length; i++) popSprites[i].visible = false;
    for (let i = 0; i < popList.length && i < MAX_POP; i++){
      const p = popList[i];
      const sp = popSprites[i];
      const k = clamp3(p.life / p.max, 0, 1);
      const entry = textTexture(p.txt, p.color, 64);
      const pdist = Math.max(0.4, Math.hypot(p.x - camera.position.x, p.z - camera.position.z));
      const hWorld = (p.size < 3 ? 0.40 : clamp3(p.size * 0.018, 0.26, 0.70)) * clamp3(pdist / 12, 0.30, 2.0);
      setSpriteTex(sp, entry, hWorld);
      sp.position.set(p.x, (p.base ?? floorY) + 1.32 + (1 - k) * .9, p.z);
      sp.material.opacity = k;
      sp.visible = true;
    }
    for (let i = popList.length - 1; i >= 0; i--){
      popList[i].life -= dt;
      if (popList[i].life <= 0) popList.splice(i, 1);
    }
  }

  /* =========================================================
     屏幕闪白（爆炸）
     ========================================================= */
  let flashPlate = null;
  function buildFlash(){
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd7a8, transparent: true, opacity: 0,
      depthTest: false, depthWrite: false, fog: false
    });
    flashPlate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    flashPlate.position.set(0, 0, -0.5);
    flashPlate.renderOrder = 999;
    camera.add(flashPlate);
    if (camera.parent !== scene) scene.add(camera);
  }

  function updateFlash(dt){
    if (typeof G !== 'undefined' && G && isFinite(G.flash)) flashAmt = Math.max(flashAmt, G.flash);
    flashAmt = Math.max(0, flashAmt - dt * 2.2);
    if (!flashPlate) return;
    const fov = camera.fov * Math.PI / 180;
    const h = 2 * Math.tan(fov / 2) * 0.5;
    flashPlate.scale.set(h * camera.aspect * 1.02, h * 1.02, 1);
    flashPlate.material.opacity = clamp3(flashAmt * 0.38, 0, 0.5);
    flashPlate.visible = flashAmt > 0.005;
  }

  /* =========================================================
     混沌特效：爆炸 / 碎片 / 燃烧生物 / 热浪 / 焦痕
     ---------------------------------------------------------
     与 CX（game/chaos.js）的分工（已与主控确认）：
       · CX 负责 G.debris 的物理积分、落地反弹与寿命；FX3 只渲染，
         在“落地/反弹”的那一帧补扬尘与玻璃反光，绝不再积分一次。
       · CX.blast 结算后调用 FX3.blast(px, py, floor, {R,power})；
         FX3 只做视觉，不改模拟数据。
     固定池：爆炸 6 / 冲击波 20 / 热浪 12 / 漫画字 4 / 焦痕 24 /
             碎片 240（五类 InstancedMesh）/ 速度线 120 段 / 燃烧实体 48。
     ========================================================= */

  function fnum(v, d){
    return (typeof v === 'number' && isFinite(v)) ? v : d;
  }

  /* ---------- 天气：风向 / 湿度（只读 G.weather） ---------- */
  function weatherWet(){
    if (typeof G !== 'undefined' && G && G.weather && isFinite(G.weather.wetness)){
      return clamp3(G.weather.wetness, 0, 1);
    }
    return rainLevel;
  }

  const _wind = { x: 0, z: 0, spd: 0 };
  function readWind(){
    _wind.x = 0; _wind.z = 0; _wind.spd = 0;
    const w = (typeof G !== 'undefined' && G && G.weather) ? G.weather : null;
    if (!w || !w.wind || !isFinite(w.wind.x) || !isFinite(w.wind.y)) return _wind;
    let wx = w.wind.x, wz = w.wind.y;
    const len = Math.sqrt(wx * wx + wz * wz);
    if (len < 0.001) return _wind;
    /* 兼容两种写法：归一化方向 + windSpeed，或直接是 m/s 向量 */
    const spd = fnum(w.windSpeed, 0);
    if (len > 1.5 || spd > 0){
      wx /= len; wz /= len;
      const k = spd > 0 ? Math.min(1.8, 0.22 + spd * 0.11) : Math.min(1.4, len);
      _wind.x = wx * k; _wind.z = wz * k; _wind.spd = k;
    } else {
      _wind.x = wx; _wind.z = wz; _wind.spd = len;
    }
    return _wind;
  }

  function stateList(state, key){
    if (state && state[key] && state[key].length) return state[key];
    if (typeof G !== 'undefined' && G && G[key]) return G[key];
    return null;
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
      power: 0, charred: 0, dead: 0, seed: 0, isCar: 0,
      tx1: 0, tz1: 0, tx2: 0, tz2: 0
    });
  }
  let burnN = 0;
  let frameN = 0;
  let nearestBurnD2 = 1e9, nearestBurnX = 0, nearestBurnY = 0, nearestBurnZ = 0;
  const burnTotals = { npcs: 0, cats: 0, owners: 0, cars: 0, total: 0, charred: 0, smoking: 0 };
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
    const curFloor = simFloor;
    const cam = camera.position;
    const isCar = kind === 3;
    for (let i = 0; i < list.length; i++){
      const e = list[i];
      if (!e) continue;
      const burn = burningOf(e);
      const ch = charredOf(e);
      if (!burn && !ch) continue;

      /* 统计按“全局”算，不受距离/楼层剔除影响，验收读数才准 */
      if (burn){
        if (kind === 0) burnTotals.npcs++;
        else if (kind === 1) burnTotals.cats++;
        else if (kind === 2) burnTotals.owners++;
        else burnTotals.cars++;
        burnTotals.total++;
      }
      if (ch){
        burnTotals.charred++;
        if (deadOf(e, kind)) burnTotals.smoking++;
      }

      if (entFloor(e) !== curFloor) continue;

      const cx = w3x(fnum(e.x, 0)), cz = w3z(fnum(e.y, 0));
      const dx = cx - cam.x, dz = cz - cam.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 40 * 40) continue;

      let wx2 = cx, wz2 = cz, h = 1.62, rad = 0.30;
      let tx1 = 0, tz1 = 0, tx2 = 0, tz2 = 0;
      if (kind === 1){
        h = 0.34; rad = 0.17;
      } else if (kind === 0 || kind === 2){
        const sc = fnum(e.look && e.look.scale, 1);
        h = 1.62 * sc; rad = 0.30 * sc;
      } else {
        /* 车：火从引擎盖冒，轮胎烟在两侧轮位 */
        const dir = CAR_DIRS[e.dir | 0] || CAR_DIRS[0];
        wx2 = cx + dir[0] * 0.48;
        wz2 = cz + dir[1] * 0.48;
        h = 0.74; rad = 0.52;
        const lx = -dir[1], lz = dir[0];
        tx1 = cx + lx * 0.34 - dir[0] * 0.18;
        tz1 = cz + lz * 0.34 - dir[1] * 0.18;
        tx2 = cx - lx * 0.34 - dir[0] * 0.18;
        tz2 = cz - lz * 0.34 - dir[1] * 0.18;
      }

      if (burnN < MAX_BURN_ENT){
        const b = burnList[burnN++];
        b.x = wx2; b.z = wz2; b.gy = floorY;
        b.h = h; b.rad = rad; b.kind = kind;
        b.power = burn ? clamp3(fnum(e.onFire && e.onFire.power, 1), 0.35, 1.4) : 0;
        b.charred = ch ? 1 : 0;
        b.dead = deadOf(e, kind) ? 1 : 0;
        b.seed = i * 1.37 + kind * 3.1;
        b.isCar = isCar ? 1 : 0;
        b.tx1 = tx1; b.tz1 = tz1; b.tx2 = tx2; b.tz2 = tz2;
      }

      if ((burn || ch) && d2 < nearestBurnD2){
        nearestBurnD2 = d2;
        nearestBurnX = wx2;
        nearestBurnY = floorY + h * 0.55;
        nearestBurnZ = wz2;
      }
    }
  }

  function collectBurning(state){
    burnN = 0;
    burnTotals.npcs = 0; burnTotals.cats = 0; burnTotals.owners = 0; burnTotals.cars = 0;
    burnTotals.total = 0; burnTotals.charred = 0; burnTotals.smoking = 0;
    nearestBurnD2 = 1e9;
    collectGroup(stateList(state, 'npcs'), 0);
    collectGroup(stateList(state, 'cats'), 1);
    collectGroup(stateList(state, 'owners'), 2);
    collectGroup(stateList(state, 'cars'), 3);
  }

  /* 火舌 + 火星：写进已有的 flameSys / sparkSys（不新增 draw call） */
  function emitBurnFlames(dt){
    if (!burnN) return 0;
    const t = time;
    const lowEnd = quality <= 0.62;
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
        const gg = 0.68 - ph * 0.40;
        const bb = 0.17 - ph * 0.12;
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
        const ang = Math.atan2(camera.position.x - s.x, camera.position.z - s.z);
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
    scene.add(heatMesh);
  }

  function updateHeat(dt){
    if (!heatMesh) return;
    const n = Math.min(MAX_HEAT, heatN);
    const cam = camera.position;
    for (let i = 0; i < n; i++){
      const h = heatList[i];
      const ang = Math.atan2(cam.x - h.x, cam.z - h.z);
      _dummy.position.set(h.x, h.gy + h.h * 0.5, h.z);
      _dummy.rotation.set(0, ang, 0);
      _dummy.scale.set(h.w, h.h, 1);
      _dummy.updateMatrix();
      heatMesh.setMatrixAt(i, _dummy.matrix);
      heatMesh.geometry.attributes.aFade.array[i] = h.k * (0.75 + 0.25 * Math.sin(time * 7.3 + h.seed))
        * (window.DAY3?.level>=2 ? .44 : 1);
    }
    heatMesh.count = n;
    heatMesh.visible = n > 0;
    heatMesh.instanceMatrix.needsUpdate = true;
    heatMesh.geometry.attributes.aFade.needsUpdate = true;
    heatMesh.material.uniforms.uTime.value = time;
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
    scene.add(scorchMesh);
  }

  function updateScorch(dt){
    if (!scorchMesh) return;
    let n = 0;
    for (let i = 0; i < scorchN; i++){
      const s = scorchArr[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      const f = clamp3(s.life / s.max, 0, 1);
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
      scene.add(sp);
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
      sp.material.opacity = Math.min(1, f * 4.5) * (0.92 + 0.08 * Math.sin(time * 30 + i));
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
    scene.add(speedLines);
  }

  function spawnSpeedLines(x, z, gy, R, power){
    const n = quality <= 0.62 ? 4 : 9;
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
    return clamp3(s, 0.035, 0.65);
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
      const mesh = new THREE.InstancedMesh(geos[k], mats[k], MAX_DEBRIS);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = (k !== 1);
      mesh.receiveShadow = true;
      mesh.renderOrder = 5;
      mesh.userData.fx3 = 'debris';
      for (let i = 0; i < MAX_DEBRIS; i++) mesh.setColorAt(i, _col.setRGB(0, 0, 0));
      mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
      debrisMeshes.push(mesh);
    }
  }

  function updateDebris(dt){
    if (!debrisMeshes.length) return;
    debrisCounts[0] = debrisCounts[1] = debrisCounts[2] = debrisCounts[3] = debrisCounts[4] = 0;
    const list = (typeof G !== 'undefined' && G && G.debris) ? G.debris : null;
    let shown = 0;

    if (list){
      const curFloor = simFloor;
      const max = Math.min(list.length, MAX_DEBRIS);
      for (let i = 0; i < max; i++){
        const d = list[i];
        if (!d) continue;
        const fl = (typeof d.floor === 'number') ? (d.floor === 1 ? 1 : 0) : 0;
        if (fl !== curFloor) continue;
        const k = debrisKindIndex(d.kind);
        if (debrisCounts[k] >= MAX_DEBRIS) continue;
        const idx = debrisCounts[k]++;
        const size = debrisSize(d.size);
        const zz = fnum(d.z, 0);
        const baseY = fl === 1 ? FLOOR1_Y : 0;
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
        if (maxLife > 0.01 && maxLife < 900) fade = clamp3(life / maxLife * 1.6, 0, 1);
        const c = col3(d.color, k === 1 ? 0xbfe8f2 : 0x6b5a44);
        /* 烧过的碎片更黑；玻璃保持反光 */
        const dim = k === 1 ? 0.82 + 0.18 * fade : 0.34 + 0.66 * fade;
        mesh.setColorAt(idx, _col.setRGB(c.r * dim, c.g * dim, c.b * dim));

        /* 落地 / 反弹的扬尘：只读 CX 已经算好的 z / vz，不再积分 */
        const isObj = (d && typeof d === 'object');
        const prevZ = isObj ? fnum(d.__fxPz, 0) : 0;
        const prevVz = isObj ? fnum(d.__fxVz, 0) : 0;
        if (isObj && d.__fxPz !== undefined){
          if (prevZ > 0.035 && zz <= 0.035 && fnum(d.vz, 0) <= 0.2){
            if (quality > 0.55){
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
        }
        if (isObj){ d.__fxPz = zz; d.__fxVz = fnum(d.vz, 0); }

        /* 玻璃反光：飞得快的玻璃碴闪一下（进入爆炸辉光池） */
        if (k === 1 && quality > 0.58 && Math.random() < dt * 2){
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

  function fireBlast(wx, wz, floor, R, power){
    const gy = floor===simFloor ? floorY : floor===1 ? FLOOR1_Y : 0;
    const b = allocBlast();
    b.x = wx; b.z = wz; b.gy = gy;
    b.R = R; b.power = power;
    b.life = b.max = 1.15 + 0.55 * power;
    b.emitT = 0;
    b.seed = Math.random() * 10;

    const cam = camera.position;
    const distCam = Math.sqrt((wx - cam.x) * (wx - cam.x) + (wz - cam.z) * (wz - cam.z));
    flashAmt = Math.max(flashAmt, (0.30 + 0.34 * power) * clamp3(1 - distCam / 46, 0.10, 1));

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
  const prevFireRefs = [];
  function checkExtinguishedFires(fires, wet){
    const t = time;
    for (let i = prevFireRefs.length - 1; i >= 0; i--){
      const f = prevFireRefs[i];
      if (f.__fxSeen === t) continue;
      const fx = w3x(f.x), fz = w3z(f.y);
      const gy = (f.floor === 1) ? FLOOR1_Y : 0;
      const wetK = wet > 0.25;
      const n = wetK ? 5 : 1;
      for (let k = 0; k < n; k++){
        const a = Math.random() * Math.PI * 2, rr = Math.random() * 0.55;
        smokePuff(fx + Math.cos(a) * rr, gy + 0.25 + Math.random() * 0.5, fz + Math.sin(a) * rr,
          Math.cos(a) * 0.45, 1.0 + Math.random() * 0.9, Math.sin(a) * 0.45,
          0.9 + Math.random() * 0.8, 0.18 + Math.random() * 0.14, 0.8 + Math.random() * 0.5,
          wetK ? 0.80 : 0.36, wetK ? 0.84 : 0.34, wetK ? 0.88 : 0.32,
          wetK ? 0.34 : 0.16, -1.2);
      }
      if (!wetK && quality > 0.62){
        for (let k = 0; k < 3; k++){
          glowPuff(fx + (Math.random() - 0.5) * 0.3, gy + 0.15 + Math.random() * 0.3, fz + (Math.random() - 0.5) * 0.3,
            (Math.random() - 0.5) * 1.2, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 1.2,
            0.35 + Math.random() * 0.35, 0.05, 0.02, 1.0, 0.52, 0.16, 0.9, 10, 0.5, gy, 0.3);
        }
      }
      prevFireRefs.splice(i, 1);
    }
    prevFireRefs.length = 0;
    for (let i = 0; i < fires.length && i < 120; i++) if (fires[i]) prevFireRefs.push(fires[i]);
  }

  /* =========================================================
     燃烧实体的烟：黑烟、轮胎烟、焦尸细烟
     ========================================================= */
  function emitBurnSmoke(dt){
    if (!burnN) return;
    const lowEnd = quality <= 0.62;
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
            const tx = s === 0 ? b.tx1 : b.tx2;
            const tz = s === 0 ? b.tz1 : b.tz2;
            smokePuff(tx, b.gy + 0.10, tz,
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
    const t = time;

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
      const dcx = b.x - camera.position.x, dcz = b.z - camera.position.z;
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
    blastLight.intensity=0;
    if (bestB && bestD < 42 * 42){
      const lifeK = clamp3(bestB.life / bestB.max, 0, 1);
      blastLight.position.set(bestB.x, bestB.gy + 1.0, bestB.z);
      blastLight.color.setRGB(1.0, 0.70, 0.36);
      blastLight.intensity = (2.8 * lifeK * (1-THREE.MathUtils.smoothstep(lifeK,.64,1))) * clamp3(1 - Math.sqrt(bestD) / 42, 0.15, 1.0);
      blastLight.distance = 26;
      FINISH3.shimmer(bestB.x,bestB.gy+1.34,bestB.z,.36,.48+.52*lifeK);
    }

    /* 爆炸热浪：每帧给仍在燃烧的火球补两片，和火焰热浪共用一池 */
    if (quality > 0.62 && bestB){
      for (let i = 0; i < 2 && heatN < MAX_HEAT; i++){
        const lifeK = clamp3(bestB.life / bestB.max, 0, 1);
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
    updateDebris(dt);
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
    scene.add(shockMesh);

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
    const g = (typeof G !== 'undefined') ? G : null;
    scan(g && g.npcs, 'npcs', 0);
    scan(g && g.cats, 'cats', 1);
    scan(g && g.owners, 'owners', 2);
    scan(g && g.cars, 'cars', 3);
    return burnLive;
  }

  function chaosStatsNow(){
    const live = liveBurning();
    const g = (typeof G !== 'undefined') ? G : null;
    const liveDebris = (g && g.debris) ? Math.min(g.debris.length, MAX_DEBRIS) : debrisActive;
    let booms = 0;
    for (let i = 0; i < comicArr.length; i++) if (comicArr[i].life > 0) booms++;
    let scorched = 0;
    for (let i = 0; i < scorchN; i++) if (scorchArr[i].life > 0) scorched++;
    const st = {
      debris: Math.max(debrisActive, liveDebris),
      debrisDrawn: debrisActive,
      debrisPeak: debrisPeak,
      debrisCap: MAX_DEBRIS,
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
      quality: +quality.toFixed(2),
      fps: Math.round(fpsEma),
      pools: {
        blastGlow: { n: poolBlastGlow.n, peak: poolBlastGlow.peak, cap: poolBlastGlow.cap, dropped: poolBlastGlow.dropped },
        chaosSmoke: { n: poolChaosSmoke.n, peak: poolChaosSmoke.peak, cap: poolChaosSmoke.cap, dropped: poolChaosSmoke.dropped }
      },
      caps: {
        blasts: MAX_BLAST, blastGlow: MAX_BLAST_GLOW, chaosSmoke: MAX_BLAST_SMOKE,
        shock: MAX_SHOCK, heat: MAX_HEAT, boom: MAX_BOOM, scorch: MAX_SCORCH,
        debris: MAX_DEBRIS, speedLines: MAX_SPEEDLINE, burnEntities: MAX_BURN_ENT,
        burnFlames: MAX_BURN_FLAME
      }
    };
    return st;
  }

  /* =========================================================
     初始化和接口
     ========================================================= */
  api.init = function(sc, cam){
    if (ready) return api;
    if (readyFailed) return api;
    if (!sc || !cam || typeof THREE === 'undefined'){ readyFailed = true; return api; }
    scene = sc; camera = cam;
    try {
      baseFog = (scene.fog && scene.fog.density) || 0.020;

      buildRain();
      buildSplashes();
      buildFire();
      buildHits();
      buildBeams();
      buildRings();
      buildTexts();
      buildFlash();
      buildChaosFx();

      ready = true;
    } catch (e){
      readyFailed = true;
      if (window.console) console.warn('FX3.init 失败', e);
    }
    return api;
  };

  api.rain = function(level){
    rainWant = clamp3(level || 0, 0, 1);
    return api;
  };

  const popList = [];
  api.text = function(x, z, str, color, size, base){
    if (!ready) return;
    popList.push({
      base,
      x: (typeof x === 'number' && isFinite(x)) ? x : 0,
      z: (typeof z === 'number' && isFinite(z)) ? z : 0,
      txt: str === undefined ? '' : String(str),
      color: color || '#f0e4cc',
      size: size || 1,
      life: 1.0, max: 1.0
    });
    while (popList.length > MAX_POP) popList.shift();
  };

  api.burst = function(x, z, color, count, power){
    if (!ready) return;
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
  };

  // 从后胯向后喷出，沿短抛物线落地。粒子和可踩的污迹分开，使用同一个落点。
  api.spray = function(x,z,angle,height,color){
    if(!ready)return;
    const c=col3(color,0x8a5932);
    for(let i=0;i<5 && bursts.length<MAX_BURST;i++){
      const a=angle+(Math.random()-.5)*.86,v=1.3+Math.random()*2.4;
      bursts.push({
        x,y:height*.67,z,vx:-Math.cos(a)*v,vy:.15+Math.random()*.75,vz:-Math.sin(a)*v,
        life:.22+Math.random()*.10,max:.32,s:.055+Math.random()*.07,r:c.r,g:c.g,b:c.b
      });
    }
  };

  /* 地面圈统一入口：hit() 与 api.ring 共用，gy 让阁楼上的命中也能贴对地板 */
  function pushRing(x, z, color, r0, r1, dur, gy){
    apiRings.push({
      x: x, z: z, color: color || '#ffffff',
      r0: Math.max(0.02, r0 || 0.1), r1: Math.max(0.05, r1 || 1),
      life: dur || 0.5, max: dur || 0.5,
      gy: (typeof gy === 'number' && isFinite(gy)) ? gy : null
    });
    while (apiRings.length > MAX_RING) apiRings.shift();
  }

  api.ring = function(x, z, color, r0, r1, dur){
    if (!ready) return;
    pushRing(x, z, color, r0, r1, dur);
  };

  /* =========================================================
     FX3.hit(x, z, opts)
     opts = { kind, power, surface, dir:{x,z}, y, floor }
     ---------------------------------------------------------
     x / z 是世界坐标（格），不做任何位置修正。返回本次实际
     发射的参数（复用对象，可直接读，勿长期持有）。
     ========================================================= */
  api.hit = function(x, z, opts){
    if (!ready) return _hitOut;
    const px = (typeof x === 'number' && isFinite(x)) ? x : 0;
    const pz = (typeof z === 'number' && isFinite(z)) ? z : 0;
    const o = (opts && typeof opts === 'object') ? opts : {};
    try {
      emitHit(px, pz, o);
    } catch (e) {
      if (window.console) console.warn('FX3.hit 失败', e);
    }
    return _hitOut;
  };

  /* 纯参数规划：不发射、不建对象，验收脚本可直接对比 power 分级 */
  api.hitSpec = function(opts){
    const o = (opts && typeof opts === 'object') ? opts : {};
    const kind = HIT_KINDS.indexOf(o.kind) >= 0 ? o.kind : 'land';
    const surface = normSurface(o.surface);
    const power = clamp3((typeof o.power === 'number' && isFinite(o.power)) ? o.power : 0.7, 0, 1);
    const s = hitSpecFor(kind, surface, power);
    return {
      kind: kind, surface: surface, power: power,
      count: s.count, chips: s.chips, glow: s.glow, soft: s.soft,
      speed: +s.speed.toFixed(3), size: +s.size.toFixed(4), life: +s.life.toFixed(3),
      ringR: +s.ringR.toFixed(3), ringDur: +s.ringDur.toFixed(3)
    };
  };

  /* 重置峰值统计，方便跑一段固定场景后再验收 */
  api.resetStats = function(){
    poolGlow.peak = poolGlow.n;
    poolSoft.peak = poolSoft.n;
    poolChip.peak = poolChip.n;
    poolGlow.dropped = poolSoft.dropped = poolChip.dropped = 0;
    hitTotal = 0;
    ringPeak = ringMesh ? ringMesh.count : 0;
    poolBlastGlow.peak = poolBlastGlow.n;
    poolChaosSmoke.peak = poolChaosSmoke.n;
    poolBlastGlow.dropped = poolChaosSmoke.dropped = 0;
    blastPool.peak = blastPool.n;
    blastPool.total = 0;
    shockPeak = shockN;
    shockTotal = 0;
    debrisPeak = debrisActive;
    scorchPeak = scorchN;
  };

  /* 调试快照：只在验收脚本里用，正常运行不调用 */
  api.hitDebug = function(){
    function snap(pool){
      const out = [];
      for (let i = 0; i < pool.n; i++){
        const p = pool.items[i];
        out.push({ x: p.x, y: p.y, z: p.z, life: +p.life.toFixed(3), core: p.core, size: +p.size.toFixed(4) });
      }
      return out;
    }
    const rings = [];
    for (let i = 0; i < apiRings.length; i++){
      const r = apiRings[i];
      rings.push({ x: r.x, z: r.z, y: r.gy, r1: +r.r1.toFixed(3), life: +r.life.toFixed(3) });
    }
    return { glow: snap(poolGlow), soft: snap(poolSoft), chip: snap(poolChip), rings: rings };
  };

  api.flash = function(amount){
    flashAmt = Math.max(flashAmt, clamp3(amount || 0, 0, 1));
  };

  /* =========================================================
     FX3.blast(px, py, floor, opts)
     ---------------------------------------------------------
     与 CX.blast 同参：px / py 是模拟层像素坐标，floor 0/1。
     opts = { R, power, ignite, from, source }（ignite/from 只做记录）
     返回本次实际用的参数（复用对象，可直接读，勿长期持有）。
     只做视觉：火球三层 + 冲击波 + 尘环 + 火星拖尾 + 玻璃反光 +
     漫画“轰!” + 速度线 + 闪光 + 热浪 + 焦痕。
     ========================================================= */
  const _blastOut = { x: 0, y: 0, floor: 0, R: 0, power: 0 };
  api.blast = function(px, py, floor, opts){
    if (!ready || !camera) return _blastOut;
    const o = (opts && typeof opts === 'object') ? opts : {};
    const sx = (typeof px === 'number' && isFinite(px)) ? px : 0;
    const sy = (typeof py === 'number' && isFinite(py)) ? py : 0;
    const fl = (floor === 1) ? 1 : 0;
    let Rm = fnum(o.R, 110);
    if (Rm > 20) Rm /= 40;                   /* 兼容像素半径 */
    Rm = clamp3(Rm, 1.0, 9.0);
    const power = clamp3(fnum(o.power, 0.42 + Rm * 0.09), 0.2, 1.5);
    try {
      fireBlast(w3x(sx), w3z(sy), fl, Rm, power);
    } catch (e){
      if (window.console) console.warn('FX3.blast 失败', e);
    }
    _blastOut.x = sx; _blastOut.y = sy; _blastOut.floor = fl;
    _blastOut.R = Rm * 40; _blastOut.power = power;
    return _blastOut;
  };

  /* 世界坐标版本：给 3D 内部或调试用 */
  api.blastAt = function(wx, wz, floor, opts){
    if (!ready || !camera) return _blastOut;
    const o = (opts && typeof opts === 'object') ? opts : {};
    const fl = (floor === 1) ? 1 : 0;
    let Rm = fnum(o.R, 110);
    if (Rm > 20) Rm /= 40;
    Rm = clamp3(Rm, 1.0, 9.0);
    const power = clamp3(fnum(o.power, 0.42 + Rm * 0.09), 0.2, 1.5);
    try {
      fireBlast(fnum(wx, 0), fnum(wz, 0), fl, Rm, power);
    } catch (e){
      if (window.console) console.warn('FX3.blastAt 失败', e);
    }
    _blastOut.x = wx; _blastOut.y = wz; _blastOut.floor = fl;
    _blastOut.R = Rm * 40; _blastOut.power = power;
    return _blastOut;
  };

  api.explode = api.blast;
  api.detonate = api.blast;
  api.boom = api.blast;

  /* 混沌统计：验收直接读 FX3.stats().chaos 或 FX3.chaosStats() */
  api.chaosStats = chaosStatsNow;

  api.setQuality = function(q){
    quality = qualityCap = clamp3(q || 1, 0.5, 1);
  };

  api.update = function(dt, state){
    if (!ready || !camera) return;
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    time += dt;

    // 城市各层都使用模拟层 0，世界高度随电梯和楼梯单独变化。
    simFloor = state?.floor === 1 ? 1 : 0;
    floorY = state?.roomY ?? (simFloor ? FLOOR1_Y : 0);
    indoorNow = false;
    if (state && state.rat && typeof tileFloorKind === 'function'){
      try {
        const ch = tileFloorKind(Math.floor(state.rat.x / 40), Math.floor(state.rat.y / 40));
        indoorNow = ch === '.' || ch === ',' || ch === '*' || ch === 'w' || ch === 'b' ||
                    ch === 'r' || ch === 'c2' || ch === 'k2' || ch === 'b2' || ch === 'h2';
      } catch (e) {}
    }

    /* 雨量平滑：G.evtRain 是 0/1，慢慢起慢慢停 */
    let want = rainWant;
    if (state && typeof state.rain === 'number') want = clamp3(state.rain, 0, 1);
    /* 3D 天气模块接管降水后，FX3 不再重复画雨（2D / 无 WX3 时保持旧行为） */
    try {
      if (typeof WX3 !== 'undefined' && WX3 && typeof WX3.ownsPrecip === 'function' && WX3.ownsPrecip()) want = 0;
    } catch (e) {}
    rainLevel += (want - rainLevel) * (1 - Math.exp(-1.8 * dt));
    if (rainLevel < 0.004 && want < 0.004) rainLevel = 0;

    /* 雾随雨变厚一点 */
    if (scene.fog && typeof scene.fog.density === 'number'){
      scene.fog.density = baseFog * (1 + rainLevel * 0.36);
    }

    updateRain(dt);
    updateSplashes(dt);
    updateFires(state, dt);
    updateBeams(state, dt);
    updateSimParts(state, dt);
    updateHits(dt);
    updateRings(state, dt);
    frameN++;
    updateChaos(dt, state);
    updateTexts(state, dt);
    updateBubbles(state, dt);
    updateFlash(dt);

    /* 软粒子的像素尺寸：按实际绘制缓冲高度算，兼容 DPR */
    let bufRatio = Math.min(2, window.devicePixelRatio || 1);
    try {
      const cv = document.getElementById('c3') || document.querySelector('canvas');
      if (cv && cv.clientHeight > 0) bufRatio = cv.height / cv.clientHeight;
    } catch (e) {}
    const uScale = (window.innerHeight * bufRatio) / (2 * Math.tan(camera.fov * Math.PI / 360));
    for (const sys of [flameSys, sparkSys, smokeSys, simSys, splashSys, glowSys, hitGlowSys, hitSoftSys, blastGlowSys, chaosSmokeSys, burnFlameSys]){
      if (sys){
        sys.mat.uniforms.uScale.value = uScale;
        sys.mat.uniforms.uTime.value = time;
      }
    }

    /* ---------- 自动降级 ---------- */
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 0.5){
      const fps = fpsN / fpsAcc;
      fpsEma += (fps - fpsEma) * 0.35;
      fpsAcc = 0; fpsN = 0;
      if (fpsEma < 30){
        badT += 0.5; goodT = 0;
        if (badT >= 1.5 && quality > 0.61){ quality = quality > 0.85 ? 0.78 : 0.61; badT = 0; }
      } else if (fpsEma > 52){
        goodT += 0.5; badT = 0;
        if (goodT >= 8 && quality < qualityCap){ quality = Math.min(qualityCap, quality + 0.15); goodT = 0; }
      } else {
        badT = Math.max(0, badT - 0.25);
        goodT = 0;
      }
    }
  };

  api.stats = function(){
    return {
      rain: rainActive,
      rainLevel: +rainLevel.toFixed(2),
      flames: flameSys ? flameSys.count : 0,
      sparks: sparkSys ? sparkSys.count : 0,
      smoke: smokeSys ? smokeSys.count : 0,
      simParts: simSys ? simSys.count : 0,
      rings: ringMesh ? ringMesh.count : 0,
      bubbles: bubbleShown,
      texts: textSprites ? textSprites.filter(s => s.visible).length : 0,
      pops: popSprites ? popSprites.filter(s => s.visible).length : 0,
      cars: carLit,
      torches: torchLit,
      fps: Math.round(fpsEma),
      quality: +quality.toFixed(2),
      /* 命中特效：各池占用 / 峰值 / 上限，便于验收 */
      hit: {
        glow:   { n: poolGlow.n, peak: poolGlow.peak, cap: poolGlow.cap, dropped: poolGlow.dropped },
        soft:   { n: poolSoft.n, peak: poolSoft.peak, cap: poolSoft.cap, dropped: poolSoft.dropped },
        chip:   { n: poolChip.n, peak: poolChip.peak, cap: poolChip.cap, dropped: poolChip.dropped },
        rings:  { n: ringMesh ? ringMesh.count : 0, peak: ringPeak, cap: MAX_RING },
        total: hitTotal,
        lowEnd: quality <= 0.62,
        last: { x: _hitLast.x, z: _hitLast.z, y: _hitLast.y,
                kind: _hitLast.kind, surface: _hitLast.surface, power: _hitLast.power,
                count: _hitLast.count, chips: _hitLast.chips,
                speed: +_hitLast.speed.toFixed(3), life: +_hitLast.life.toFixed(3),
                size: +_hitLast.size.toFixed(4), ringR: +_hitLast.ringR.toFixed(3) }
      },
      caps: { rain: MAX_RAIN, sparks: MAX_SPARK, flames: MAX_FLAME, smoke: MAX_SMOKE, sim: MAX_SIM,
              hitGlow: MAX_HIT_GLOW, hitSoft: MAX_HIT_SOFT, hitChip: MAX_HIT_CHIP,
              blast: MAX_BLAST, blastGlow: MAX_BLAST_GLOW, chaosSmoke: MAX_BLAST_SMOKE,
              shock: MAX_SHOCK, heat: MAX_HEAT, boom: MAX_BOOM, scorch: MAX_SCORCH,
              debris: MAX_DEBRIS, speedLines: MAX_SPEEDLINE, burnFlames: MAX_BURN_FLAME },
      /* 混沌：爆炸 / 碎片 / 燃烧生物 —— 验收直接读 stats().chaos */
      chaos: chaosStatsNow()
    };
  };

  api.reset = function(){
    poolGlow.n = 0; poolSoft.n = 0; poolChip.n = 0;
    if (chipMesh){ chipMesh.count = 0; chipMesh.visible = false; }
    if (scorchMesh){ scorchMesh.count = 0; scorchMesh.visible = false; }
    if (ringMesh){ ringMesh.count = 0; ringMesh.visible = false; }
    if (shockMesh){ shockMesh.count = 0; shockMesh.visible = false; }
    if (heatMesh){ heatMesh.count = 0; heatMesh.visible = false; }
    if (blastLight) blastLight.intensity = 0;
    for (let k = 0; k < debrisMeshes.length; k++){
      const m = debrisMeshes[k];
      if (m){ m.count = 0; m.visible = false; }
    }
    for (let i = 0; i < comicSprites.length; i++){
      if (comicSprites[i]) comicSprites[i].visible = false;
    }
    heatN = 0; burnN = 0;
  };

  api.camera = function(){ return camera; };
  api.ready = function(){ return ready; };

  return api;
})();

window.FX3 = FX3;
