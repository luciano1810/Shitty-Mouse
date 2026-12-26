// 雨雪粒子与地面足迹共享天气强度、室内判定和同一帧镜头。
function precipitation(frame){
  const MAX_RAIN = 1400;
  const MAX_SNOW = 900;
  const MAX_SPLASH = 160;
  const MAX_PRINT = 56;
  let activeRain=0,activeSnow=0,activeRainNear=0,activeSplash=0,activePrint=0;
  /* ---------- 雨 ---------- */
  let rainMesh = null, rainMat = null, rainAttr = null, rainColorAttr = null;
  let nearRainMesh = null, nearRainMat = null, nearRainAttr = null;
  const nearRainDrops = [];
  const MAX_RAIN_NEAR = 220;
  let screenRainMesh = null, screenRainMat = null, screenRainAttr = null;
  const screenRainDrops = [];
  const MAX_SCREEN_RAIN = 150;
  let activeScreenRain = 0;
  const rainDrops = [];
  const RAIN_R = 10;

  /* ---------- 雪 ---------- */
  let snowMesh = null, snowMat = null, snowAttr = null;
  const snowFlakes = [];
  const SNOW_R = 8;
  /* ---------- 水花 ---------- */
  let splashMesh = null, splashMat = null;
  const splashes = [];
  let splashAcc = 0;

  /* ---------- 雪印 ---------- */
  let printMesh = null, printMat = null;
  const prints = [];
  let printAcc = 0;
  let printSide = 1;

  /* ---------- 积雪 ---------- */
  let coverMesh = null, coverMat = null, coverTexObj = null;
  function buildRain(){
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_RAIN * 2 * 3);
    const col = new Float32Array(MAX_RAIN * 2 * 3);
    rainAttr = new THREE.BufferAttribute(pos, 3);
    rainAttr.setUsage(THREE.DynamicDrawUsage);
    rainColorAttr = new THREE.BufferAttribute(col, 3);
    rainColorAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', rainAttr);
    geo.setAttribute('color', rainColorAttr);
    geo.setDrawRange(0, 0);
    rainMat = new THREE.LineBasicMaterial({
      color: 0xbcdcff, transparent: true, opacity: 0.36,
      vertexColors: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    rainMesh = new THREE.LineSegments(geo, rainMat);
    rainMesh.frustumCulled = false;
    rainMesh.renderOrder = 8;
    rainMesh.visible = false;
    frame.scene.add(rainMesh);

    for (let i = 0; i < MAX_RAIN; i++){
      rainDrops.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 13 + Math.random() * 9,
        seed: Math.random()
      });
    }

    /* 近景雨滴：真正的粗水滴（点精灵），让近处雨不只是一根 1px 线 */
    const ngeo = new THREE.BufferGeometry();
    nearRainAttr = new THREE.BufferAttribute(new Float32Array(MAX_RAIN_NEAR * 3), 3);
    nearRainAttr.setUsage(THREE.DynamicDrawUsage);
    ngeo.setAttribute('position', nearRainAttr);
    const nSizes = new Float32Array(MAX_RAIN_NEAR);
    const nAlphas = new Float32Array(MAX_RAIN_NEAR);
    ngeo.setAttribute('aSize', new THREE.BufferAttribute(nSizes, 1));
    ngeo.setAttribute('aAlpha', new THREE.BufferAttribute(nAlphas, 1));
    ngeo.setDrawRange(0, 0);
    nearRainMat = weatherPointMaterial(frame.textures.texRainDrop, 0xd8ecff, 5, 12, THREE.AdditiveBlending, 0.82);
    nearRainMesh = new THREE.Points(ngeo, nearRainMat);
    nearRainMesh.frustumCulled = false;
    nearRainMesh.renderOrder = 9;
    nearRainMesh.visible = false;
    frame.scene.add(nearRainMesh);

    for (let i = 0; i < MAX_RAIN_NEAR; i++){
      nSizes[i] = 0.018 + Math.random() * 0.016;
      nAlphas[i] = 0.34 + Math.random() * 0.24;
      nearRainDrops.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 14 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2
      });
    }

    /* 屏幕空间雨幕：树冠/雨棚再厚也能看见雨，保证玩家视角的雨感 */
    const sgeo = new THREE.BufferGeometry();
    screenRainAttr = new THREE.BufferAttribute(new Float32Array(MAX_SCREEN_RAIN * 4 * 3), 3);
    screenRainAttr.setUsage(THREE.DynamicDrawUsage);
    sgeo.setAttribute('position', screenRainAttr);
    sgeo.setDrawRange(0, 0);
    screenRainMat = new THREE.LineBasicMaterial({
      color: 0xcfe6ff, transparent: true, opacity: 0.38,
      depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    screenRainMesh = new THREE.LineSegments(sgeo, screenRainMat);
    screenRainMesh.frustumCulled = false;
    screenRainMesh.renderOrder = 1000;
    screenRainMesh.visible = false;
    frame.scene.add(screenRainMesh);
    for (let i = 0; i < MAX_SCREEN_RAIN; i++){
      screenRainDrops.push({
        x: Math.random() * 2 - 1,
        y: Math.random() * 2 - 1,
        speed: 1.6 + Math.random() * 1.8,
        len: 0.016 + Math.random() * 0.045,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildSnow(){
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_SNOW * 3);
    const sizes = new Float32Array(MAX_SNOW);
    const alphas = new Float32Array(MAX_SNOW);
    const phases = new Float32Array(MAX_SNOW);
    snowAttr = new THREE.BufferAttribute(pos, 3);
    snowAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', snowAttr);
    const sizeAttr = new THREE.BufferAttribute(sizes, 1);
    const alphaAttr = new THREE.BufferAttribute(alphas, 1);
    const phaseAttr = new THREE.BufferAttribute(phases, 1);
    geo.setAttribute('aSize', sizeAttr);
    geo.setAttribute('aAlpha', alphaAttr);
    geo.setAttribute('aPhase', phaseAttr);
    geo.setDrawRange(0, 0);

    snowMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: frame.textures.texSnow },
        uColor: { value: new THREE.Color(0xe8f2ff) },
        uOpacity: { value: 0.85 },
        uScale: { value: 800 },
        uMin: { value: 2 },
        uMax: { value: 8 },
        uTime: { value: 0 }
      },
      vertexShader: [
        'attribute float aSize;',
        'attribute float aAlpha;',
        'attribute float aPhase;',
        'uniform float uScale;',
        'uniform float uMin;',
        'uniform float uMax;',
        'uniform float uTime;',
        'varying float vA;',
        'void main(){',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  gl_PointSize = clamp(aSize * uScale / max(0.5, -mv.z), uMin, uMax);',
        '  gl_Position = projectionMatrix * mv;',
        '  vA = aAlpha * (0.85 + 0.15 * sin(uTime * 2.0 + aPhase));',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D uMap;',
        'uniform vec3 uColor;',
        'uniform float uOpacity;',
        'varying float vA;',
        'void main(){',
        '  vec4 t = texture2D(uMap, gl_PointCoord);',
        '  float a = t.a * uOpacity * vA;',
        '  if (a < 0.02) discard;',
        '  gl_FragColor = vec4(uColor * (0.88 + 0.12 * t.r), a);',
        '}'
      ].join('\n'),
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.NormalBlending, fog: false
    });
    snowMesh = new THREE.Points(geo, snowMat);
    snowMesh.frustumCulled = false;
    snowMesh.renderOrder = 9;
    snowMesh.visible = false;
    frame.scene.add(snowMesh);

    for (let i = 0; i < MAX_SNOW; i++){
      const sz = 0.045 + Math.random() * 0.075;
      const al = 0.70 + Math.random() * 0.25;
      const ph = Math.random() * Math.PI * 2;
      sizes[i] = sz;
      alphas[i] = al;
      phases[i] = ph;
      snowFlakes.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 1.5 + Math.random() * 1.8,
        phase: ph,
        swirl: 0.35 + Math.random() * 0.75
      });
    }
  }
  function buildSplashes(){
    const geo = new THREE.PlaneGeometry(1, 1);
    splashMat = new THREE.MeshBasicMaterial({
      map: frame.textures.texSplash, color: 0xffffff, transparent: true, opacity: 0.36,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    splashMesh = new THREE.InstancedMesh(geo, splashMat, MAX_SPLASH);
    splashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    splashMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPLASH * 3), 3);
    splashMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    splashMesh.count = 0;
    splashMesh.frustumCulled = false;
    splashMesh.renderOrder = 7;
    frame.scene.add(splashMesh);

    for (let i = 0; i < MAX_SPLASH; i++) splashes.push({ x: 0, z: 0, life: 0, max: 1, scale: 1 });
  }

  function buildPrints(){
    const geo = new THREE.PlaneGeometry(0.19, 0.15);
    printMat = new THREE.MeshBasicMaterial({
      map: frame.textures.texPrint, color: 0xffffff, transparent: true, opacity: 0.55,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    printMesh = new THREE.InstancedMesh(geo, printMat, MAX_PRINT);
    printMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    printMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PRINT * 3), 3);
    printMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    printMesh.count = 0;
    printMesh.frustumCulled = false;
    printMesh.renderOrder = 5;
    frame.scene.add(printMesh);

    for (let i = 0; i < MAX_PRINT; i++) prints.push({ x: 0, z: 0, rot: 0, life: 0, max: 1 });
  }

  function buildCover(){
    coverTexObj = frame.textures.texCover;
    coverTexObj.wrapS = THREE.RepeatWrapping;
    coverTexObj.wrapT = THREE.RepeatWrapping;
    coverTexObj.repeat.set(2, 2);
    coverMat = new THREE.MeshBasicMaterial({
      map: coverTexObj, color: 0x9fb4cc, transparent: true, opacity: 0,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
      polygonOffsetUnits: -3, side: THREE.DoubleSide
    });
    coverMesh = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), coverMat);
    coverMesh.rotation.x = -Math.PI / 2;
    coverMesh.position.y = 0.022;
    coverMesh.renderOrder = 4;
    coverMesh.visible = false;
    frame.scene.add(coverMesh);
  }
  /* =========================================================
     雨
     ========================================================= */
  function spawnRain(d, cx, cz){
    d.x = cx + (Math.random() * 2 - 1) * RAIN_R;
    d.z = cz + (Math.random() * 2 - 1) * RAIN_R;
    d.y = 2 + Math.random() * 15;
    d.init = true;
  }

  function screenRainCount(){
    return frame.indoor || frame.cabin ? 0 : Math.round(MAX_SCREEN_RAIN * CityMath.clamp01(frame.rainAmt) * (frame.curType === 'storm' ? 1 : 0.95) * frame.quality);
  }

  function updateRain(dt,screenCount){
    /* 世界雨线 + 屏幕雨线合计不超过 1400 段；近景雨幕负责可读性 */
    const baseTarget = frame.indoor ? 0 : Math.round(MAX_RAIN * CityMath.clamp01(frame.rainAmt) * frame.quality);
    const target = Math.max(0, baseTarget - screenCount * 2);
    activeRain = target;
    if (!target){
      rainMesh.visible = false;
      rainMesh.geometry.setDrawRange(0, 0);
      return;
    }
    rainMesh.visible = true;
    rainMat.opacity = 0.28 + 0.10 * frame.rainAmt;

    const cx = frame.anchor.x, cz = frame.anchor.z;
    const storm = (frame.curType === 'storm');
    const speedK = storm ? 1.22 : 1.0;
    const vx = frame.windX * (storm ? 1.05 : 0.85);
    const vz = frame.windZ * (storm ? 1.05 : 0.85);
    const arr = rainAttr.array;
    const carr = rainColorAttr.array;
    let n = 0;

    for (let i = 0; i < MAX_RAIN; i++){
      const d = rainDrops[i];
      if (!d.init) spawnRain(d, cx, cz);

      d.x += vx * dt;
      d.z += vz * dt;
      d.y -= d.fall * speedK * dt;

      /* 跟着镜头卷动，保证镜头附近始终有雨 */
      if (d.x - cx > RAIN_R) d.x -= RAIN_R * 2;
      else if (d.x - cx < -RAIN_R) d.x += RAIN_R * 2;
      if (d.z - cz > RAIN_R) d.z -= RAIN_R * 2;
      else if (d.z - cz < -RAIN_R) d.z += RAIN_R * 2;

      if (d.y < 0.05){
        d.y = 8 + Math.random() * 5;
        d.x = cx + (Math.random() * 2 - 1) * RAIN_R;
        d.z = cz + (Math.random() * 2 - 1) * RAIN_R;
      }

      /* 离镜头太近的雨线会拉成横跨屏幕的长线，看起来像闪电 */
      const rdx = d.x - frame.camera.position.x, rdz = d.z - frame.camera.position.z;
      if (rdx * rdx + rdz * rdz < 9){
        d.x = cx + (Math.random() * 2 - 1) * RAIN_R;
        d.z = cz + (Math.random() * 2 - 1) * RAIN_R;
      }

      if (i < target){
        const vy = -d.fall * speedK;
        const near = Math.max(0, 1.25 - Math.hypot(d.x - frame.camera.position.x, d.z - frame.camera.position.z) / 22);
        const len = (0.85 + d.seed * 1.10) * (1 + near * 0.35);
        const vl = Math.sqrt(vx*vx + vy*vy + vz*vz) || 1;
        const k = len / vl;
        if(frame.sheltered(d,-vx*k,-vy*k,-vz*k))continue;
        const j = n * 6;
        arr[j]     = d.x;
        arr[j + 1] = d.y;
        arr[j + 2] = d.z;
        arr[j + 3] = d.x - vx * k;
        arr[j + 4] = d.y - vy * k;
        arr[j + 5] = d.z - vz * k;
        const br = 0.68 + near * 0.38;
        carr[j] = br; carr[j + 1] = br * 1.04; carr[j + 2] = br * 1.12;
        carr[j + 3] = br * 0.26; carr[j + 4] = br * 0.30; carr[j + 5] = br * 0.36;
        n++;
      }
    }
    rainAttr.needsUpdate = true;
    rainColorAttr.needsUpdate = true;
    rainMesh.geometry.setDrawRange(0, n * 2);
  }

  function updateNearRain(dt){
    const target = frame.indoor ? 0 : Math.round(MAX_RAIN_NEAR * CityMath.clamp01(frame.rainAmt) * frame.quality);
    activeRainNear = target;
    if (!target){
      nearRainMesh.visible = false;
      nearRainMesh.geometry.setDrawRange(0, 0);
      return;
    }
    nearRainMesh.visible = true;
    nearRainMat.uniforms.uScale.value = frame.pxScale;
    nearRainMat.uniforms.uMin.value = 4 * frame.dpr;
    nearRainMat.uniforms.uMax.value = 9 * frame.dpr;
    nearRainMat.uniforms.uOpacity.value = 0.38 + 0.14 * frame.rainAmt;

    const cx = frame.camera.position.x, cy = frame.camera.position.y, cz = frame.camera.position.z;
    const storm = (frame.curType === 'storm');
    const speedK = storm ? 1.20 : 1.0;
    const vx = frame.windX * (storm ? 0.95 : 0.75);
    const vz = frame.windZ * (storm ? 0.95 : 0.75);
    const arr = nearRainAttr.array;
    const R = 6.5;
    let n = 0;
    for (let i = 0; i < MAX_RAIN_NEAR; i++){
      const d = nearRainDrops[i];
      if (!d.init){
        d.x = cx + (Math.random() * 2 - 1) * R;
        d.z = cz + (Math.random() * 2 - 1) * R;
        d.y = 0.25 + Math.random() * 5.2;
        d.init = true;
      }
      d.x += vx * dt;
      d.z += vz * dt;
      d.y -= d.fall * speedK * dt;
      if (d.x - cx > R) d.x -= R * 2;
      else if (d.x - cx < -R) d.x += R * 2;
      if (d.z - cz > R) d.z -= R * 2;
      else if (d.z - cz < -R) d.z += R * 2;
      if (d.y < 0.05){
        d.y = 5 + Math.random() * 3;
        d.x = cx + (Math.random() * 2 - 1) * R;
        d.z = cz + (Math.random() * 2 - 1) * R;
      }
      if (i < target){
        const dx = d.x - cx, dy = d.y - cy, dz = d.z - cz;
        if (dx * dx + dy * dy + dz * dz < 5.29 || frame.sheltered(d)) continue;
        const j = n * 3;
        arr[j] = d.x; arr[j + 1] = d.y; arr[j + 2] = d.z;
        n++;
      }
    }
    nearRainAttr.needsUpdate = true;
    nearRainMesh.geometry.setDrawRange(0, n);
  }

  function updateScreenRain(dt,target){
    activeScreenRain = target;
    if (!target){
      screenRainMesh.visible = false;
      screenRainMesh.geometry.setDrawRange(0, 0);
      return;
    }
    screenRainMesh.visible = true;
    screenRainMat.opacity = 0.18 + 0.08 * frame.rainAmt;
    const storm = (frame.curType === 'storm');
    const windSkew = Math.max(-0.12, Math.min(0.12, frame.windX * (storm ? 0.010 : 0.006)));
    const arr = screenRainAttr.array;
    let n = 0;
    for (let i = 0; i < MAX_SCREEN_RAIN; i++){
      const d = screenRainDrops[i];
      d.y -= d.speed * (storm ? 1.22 : 1.0) * dt;
      d.x += windSkew * d.speed * dt;
      if (d.y < -1.12){
        d.y = 1.12 + Math.random() * 0.2;
        d.x = Math.random() * 2 - 1;
      }
      if (d.x > 1.15) d.x -= 2.3;
      else if (d.x < -1.15) d.x += 2.3;
      if (i < target){
        const j = n * 6;
        const L = d.len * (storm ? 1.25 : 1.0);
        arr[j] = d.x;
        arr[j + 1] = d.y;
        arr[j + 2] = 0;
        arr[j + 3] = d.x + windSkew * L * 2.2;
        arr[j + 4] = d.y + L;
        arr[j + 5] = 0;
        /* 第二根微偏移线，雨丝更粗 */
        const k = (n + 1) * 6;
        arr[k] = d.x + 0.0022;
        arr[k + 1] = d.y;
        arr[k + 2] = 0;
        arr[k + 3] = d.x + windSkew * L * 2.2 + 0.0022;
        arr[k + 4] = d.y + L;
        arr[k + 5] = 0;
        n += 2;
        if (n >= MAX_SCREEN_RAIN * 2) break;
      }
    }
    screenRainAttr.needsUpdate = true;
    screenRainMesh.geometry.setDrawRange(0, n * 2);

    ScreenProjection.layer(screenRainMesh,frame.camera,.95,.5);
  }

  /* =========================================================
     雪
     ========================================================= */
  function spawnSnow(s, cx, cz){
    s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
    s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
    s.y = 0.25 + Math.random() * 4.6;
    s.init = true;
  }

  function updateSnow(dt){
    const target = frame.indoor ? 0 : Math.round(MAX_SNOW * CityMath.clamp01(frame.snowAmt) * frame.quality);
    activeSnow = target;
    if (!target){
      snowMesh.visible = false;
      snowMesh.geometry.setDrawRange(0, 0);
      return;
    }
    snowMesh.visible = true;
    snowMat.uniforms.uScale.value = frame.pxScale;
    snowMat.uniforms.uMin.value = 2 * frame.dpr;
    snowMat.uniforms.uMax.value = 10 * frame.dpr;
    snowMat.uniforms.uOpacity.value = 0.78 + 0.18 * frame.snowAmt;
    snowMat.uniforms.uTime.value = frame.time;

    const cx = frame.anchor.x, cz = frame.anchor.z;
    const arr = snowAttr.array;
    let n = 0;
    for (let i = 0; i < MAX_SNOW; i++){
      const s = snowFlakes[i];
      if (!s.init) spawnSnow(s, cx, cz);

      s.y -= s.fall * dt;
      s.x += (Math.sin(frame.time * 1.35 + s.phase) * s.swirl * 0.65 + frame.windX * 0.18) * dt;
      s.z += (Math.cos(frame.time * 1.10 + s.phase) * s.swirl * 0.65 + frame.windZ * 0.18) * dt;

      if (s.x - cx > SNOW_R) s.x -= SNOW_R * 2;
      else if (s.x - cx < -SNOW_R) s.x += SNOW_R * 2;
      if (s.z - cz > SNOW_R) s.z -= SNOW_R * 2;
      else if (s.z - cz < -SNOW_R) s.z += SNOW_R * 2;

      /* 离镜头太近的雪片会变成巨大白斑：推回远处 */
      const ndx = s.x - cx, ndz = s.z - cz;
      if (ndx * ndx + ndz * ndz < 4){
        s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
        s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
        s.y = 4 + Math.random() * 10;
      }

      if (s.y < 0.04){
        s.y = 3.2 + Math.random() * 3.0;
        s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
        s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
      }

      if (i < target && !frame.sheltered(s)){
        const j = n * 3;
        arr[j] = s.x; arr[j + 1] = s.y; arr[j + 2] = s.z;
        n++;
      }
    }
    snowAttr.needsUpdate = true;
    snowMesh.geometry.setDrawRange(0, n);
  }
  /* =========================================================
     水花
     ========================================================= */
  function spawnSplash(cx, cz){
    const a = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * 20;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (!frame.outdoorWorld(x,z)) return;
    let slot = splashes.length >= MAX_SPLASH ? -1 : -1;
    for (let i = 0; i < splashes.length; i++){
      if (splashes[i].life <= 0){ slot = i; break; }
    }
    if (slot < 0) return;
    const s = splashes[slot];
    s.x = x; s.z = z;
    s.max = 0.24 + Math.random() * 0.20;
    s.life = s.max;
    s.scale = 0.70 + Math.random() * 0.50;
  }

  function updateSplashes(dt){
    if (!frame.indoor && frame.floorNow === 0 && frame.rainAmt > 0.06){
      splashAcc += dt * (70 + 260 * frame.rainAmt) * frame.quality;
      while (splashAcc >= 1){
        splashAcc -= 1;
        spawnSplash(frame.anchor.x, frame.anchor.z);
      }
    } else {
      splashAcc = 0;
    }

    let n = 0;
    const col = splashMesh.instanceColor.array;
    for (let i = 0; i < splashes.length; i++){
      const s = splashes[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) continue;
      const age = 1 - s.life / s.max;
      const sc = (0.08 + age * 0.24) * s.scale * (frame.curType === 'storm' ? 1.18 : 1.0);
      frame.dummy.position.set(s.x, 0.032, s.z);
      frame.dummy.rotation.set(-Math.PI / 2, 0, 0);
      frame.dummy.scale.set(sc, sc, 1);
      frame.dummy.updateMatrix();
      splashMesh.setMatrixAt(n, frame.dummy.matrix);
      const a = (1 - age) * 0.36;
      col[n * 3] = a; col[n * 3 + 1] = a * 1.02; col[n * 3 + 2] = a * 1.08;
      n++;
    }
    activeSplash = n;
    splashMesh.count = n;
    splashMesh.visible = n>0&&!frame.indoor;
    splashMesh.instanceMatrix.needsUpdate = true;
    splashMesh.instanceColor.needsUpdate = true;
  }

  /* =========================================================
     雪印
     ========================================================= */
  function spawnPrint(rat){
    if(Math.hypot(rat.vx,rat.vy)<26)return;
    const a=rat.ang,perp=a+Math.PI/2;
    const x=w3x(rat.x+Math.cos(perp)*5*printSide);
    const z=w3z(rat.y+Math.sin(perp)*5*printSide);
    printSide *= -1;
    if (!frame.outdoorWorld(x,z)) return;

    let slot = -1;
    for (let i = 0; i < prints.length; i++){
      if (prints[i].life <= 0){ slot = i; break; }
    }
    if (slot < 0){
      /* 池满时替换最老的一个 */
      let oldest = 0;
      for (let i = 1; i < prints.length; i++){
        if (prints[i].life < prints[oldest].life) oldest = i;
      }
      slot = oldest;
    }
    const p = prints[slot];
    p.x = x; p.z = z;
    p.rot = -a;
    p.max = 7.5;
    p.life = p.max;
  }

  function updatePrints(dt,rat){
    if (!frame.indoor && !frame.cabin && frame.floorNow === 0 && frame.snowAmt > 0.18 && frame.snowCover > 0.08){
      printAcc += dt;
      if (printAcc >= 0.19){
        printAcc = 0;
        spawnPrint(rat);
      }
    } else {
      printAcc = 0;
    }

    let n = 0;
    const col = printMesh.instanceColor.array;
    if (frame.indoor){
      printMesh.visible = false;
      activePrint = 0;
      return;
    }
    for (let i = 0; i < prints.length; i++){
      const p = prints[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      const age = 1 - p.life / p.max;
      frame.dummy.position.set(p.x, 0.028, p.z);
      frame.dummy.rotation.set(-Math.PI / 2, 0, p.rot);
      frame.dummy.scale.set(1, 1, 1);
      frame.dummy.updateMatrix();
      printMesh.setMatrixAt(n, frame.dummy.matrix);
      /* 新印子深，旧印子慢慢被雪盖回浅色 */
      const c = 0.22 + age * 0.62;
      col[n * 3] = c; col[n * 3 + 1] = c * 1.02; col[n * 3 + 2] = c * 1.12;
      n++;
    }
    activePrint = n;
    printMesh.count = n;
    printMesh.visible = n > 0;
    printMesh.instanceMatrix.needsUpdate = true;
    printMesh.instanceColor.needsUpdate = true;
  }

  /* =========================================================
     积雪覆盖
     ========================================================= */
  function updateCover(dt){
    if (frame.indoor || frame.floorNow !== 0){
      coverMesh.visible = false;
      return;
    }
    const on = frame.snowCover > 0.012;
    coverMesh.visible = on;
    if (!on) return;

    coverMat.opacity = Math.min(0.44, frame.snowCover * 0.44);
    coverMesh.position.x = frame.camera.position.x;
    coverMesh.position.z = frame.camera.position.z;
    /* 贴图跟着世界坐标走，镜头平移时不“滑” */
    coverTexObj.offset.x = (frame.camera.position.x / 32) % 1;
    coverTexObj.offset.y = (frame.camera.position.z / 32) % 1;
  }

  function update(dt){
    const screenCount=screenRainCount();
    updateRain(dt,screenCount);
    updateNearRain(dt);
    updateScreenRain(dt,screenCount);
    updateSnow(dt);
  }
  function ground(dt,rat){
    updateSplashes(dt);
    updatePrints(dt,rat);
    updateCover(dt);
  }
  function reset(){
    splashAcc=printAcc=activeSplash=activePrint=0;
    printSide=1;
    for(const p of splashes)p.life=0;
    for(const p of prints)p.life=0;
    splashMesh.visible=printMesh.visible=coverMesh.visible=false;
  }
  function stats(){
    return {
      rain: activeRain + activeScreenRain * 2,
      rainCap: MAX_RAIN,
      rainWorld: activeRain,
      rainNear: activeRainNear,
      rainNearCap: MAX_RAIN_NEAR,
      rainScreen: activeScreenRain * 2,
      rainScreenCap: MAX_SCREEN_RAIN * 2,
      rainLevel: +frame.rainAmt.toFixed(2),
      snow: activeSnow,
      snowCap: MAX_SNOW,
      snowLevel: +frame.snowAmt.toFixed(2),
      splashes: activeSplash,
      splashCap: MAX_SPLASH,
      prints: activePrint,
      printCap: MAX_PRINT,
      snowCover: frame.indoor ? 0 : +frame.snowCover.toFixed(2)
    };
  }
  return {stats,buildRain,buildSnow,buildSplashes,buildPrints,buildCover,update,ground,reset};
}
