// 雨雪粒子与地面足迹共享天气强度、室内判定和同一帧镜头。
function precipitation(frame){
  const MAX_RAIN = 1400;
  const MAX_SNOW = 520;
  const MAX_SPLASH = 48;
  const MAX_PRINT = 56;
  let activeRain=0,activeSnow=0,activeSplash=0,activePrint=0;
  let driftX=0,fallTime=0,driftZ=0,lastTime=0;

  // 一个实例池覆盖近景和街面。只提交累计位移，风向变化时雨滴不会瞬移。
  function submit(env){
    env.rainCap=MAX_RAIN;
    const dt=Math.max(0,env.weatherTime-lastTime);
    lastTime=env.weatherTime;
    if(!activeRain||env.underground)return;
    const k=.65+.18*frame.stormAmt;
    const vx=frame.windX*k,vz=frame.windZ*k,speed=1+.22*frame.stormAmt;
    driftX+=vx*dt;
    driftZ+=vz*dt;
    fallTime+=speed*dt;
    const rain=env.rainfall={count:activeRain,offset:[driftX,fallTime,driftZ],velocity:[vx,speed,vz]};
    frame.rainCover.submit(rain,env.matrix[12],env.matrix[14]);
    const b=frame.cabin;
    if(b){
      rain.center=[b.x,(b.high+b.low)*.5,b.z];
      rain.axes=ContactMath.boxAxes(b);
    }
  }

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
  function buildSnow(){
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_SNOW * 3);
    const sizes = new Float32Array(MAX_SNOW);
    const alphas = new Float32Array(MAX_SNOW);
    snowAttr = new THREE.BufferAttribute(pos, 3);
    snowAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', snowAttr);
    const sizeAttr = new THREE.BufferAttribute(sizes, 1);
    const alphaAttr = new THREE.BufferAttribute(alphas, 1);
    geo.setAttribute('aSize', sizeAttr);
    geo.setAttribute('aAlpha', alphaAttr);
    geo.setDrawRange(0, 0);

    snowMat = weatherPointMaterial(frame.textures.texSnow, 0xe8f2ff);
    snowMesh = new THREE.Points(geo, snowMat);
    snowMesh.frustumCulled = false;
    snowMesh.renderOrder = 9;
    snowMesh.visible = false;
    frame.scene.add(snowMesh);

    for (let i = 0; i < MAX_SNOW; i++){
      const sz = 0.032 + Math.random() * 0.054;
      const al = 0.70 + Math.random() * 0.25;
      const ph = Math.random() * Math.PI * 2;
      sizes[i] = sz;
      alphas[i] = al;
      snowFlakes.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 0.75 + Math.random() * 1.15,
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
    splashMesh.visible = false;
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
  function spawnSnow(s, cx, cz){
    s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
    s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
    s.y = frame.baseY + 0.25 + Math.random() * 4.6;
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
    snowMat.opacity = 0.78 + 0.18 * frame.snowAmt;
    const cx = frame.anchor.x, cz = frame.anchor.z;
    const arr = snowAttr.array;
    let n = 0;
    const eye=frame.camera.position;
    for (let i = 0; i < target; i++){
      const s = snowFlakes[i];
      if (!s.init || Math.abs(s.x-cx)>SNOW_R*2 || Math.abs(s.z-cz)>SNOW_R*2 ||
          s.y>frame.baseY+6.5 || s.y<frame.baseY) spawnSnow(s, cx, cz);

      s.y -= s.fall * dt;
      s.x += (Math.sin(frame.time * 1.35 + s.phase) * s.swirl * 0.65 + frame.windX * 0.18) * dt;
      s.z += (Math.cos(frame.time * 1.10 + s.phase) * s.swirl * 0.65 + frame.windZ * 0.18) * dt;

      if (s.x - cx > SNOW_R) s.x -= SNOW_R * 2;
      else if (s.x - cx < -SNOW_R) s.x += SNOW_R * 2;
      if (s.z - cz > SNOW_R) s.z -= SNOW_R * 2;
      else if (s.z - cz < -SNOW_R) s.z += SNOW_R * 2;

      if (s.y < frame.baseY + 0.04){
        s.y = frame.baseY + 4.6 + Math.random() * 1.6;
        s.x = cx + (Math.random() * 2 - 1) * SNOW_R;
        s.z = cz + (Math.random() * 2 - 1) * SNOW_R;
      }
      // 相机和降雪中心相距八米，近裁剪按实际镜头位置计算。
      if ((s.x-eye.x)**2+(s.y-eye.y)**2+(s.z-eye.z)**2>1.44 && !frame.sheltered(s)){
        const j = n * 3;
        arr[j] = s.x; arr[j + 1] = s.y; arr[j + 2] = s.z;
        n++;
      }
    }
    activeSnow = n;
    snowAttr.needsUpdate = true;
    snowMesh.geometry.setDrawRange(0, n);
  }
  /* =========================================================
     水花
     ========================================================= */
  function spawnSplash(cx, cz){
    const a = Math.random() * Math.PI * 2;
    const r = 1 + Math.random() * 8;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (!frame.outdoorWorld(x,z)||frame.rainCover.sheltered(x,0,z)) return;
    let slot = -1;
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
    // 路面材质已有涟漪，这里只补近处的飞溅，限制低帧率下的单帧地表查询。
    if (!frame.indoor && frame.floorNow === 0 && Math.abs(frame.baseY)<.45 && frame.rainAmt > 0.06){
      splashAcc = Math.min(4, splashAcc + dt * 96 * frame.rainAmt * frame.quality);
      while (splashAcc >= 1){
        splashAcc -= 1;
        spawnSplash(frame.anchor.x, frame.anchor.z);
      }
    } else {
      splashAcc = 0;
    }

    if(!activeSplash && !activeRain)return;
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
    if (splashMesh.visible){
      splashMesh.instanceMatrix.needsUpdate = true;
      splashMesh.instanceColor.needsUpdate = true;
    }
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
    activeRain=Math.round(MAX_RAIN*frame.rainAmt*frame.quality);
    if(activeRain){
      const eye=(Tide.inspectionCamera||frame.camera).position;
      frame.rainCover.update(eye.x,eye.z);
    }
    updateSnow(dt);
  }
  function ground(dt,rat){
    updateSplashes(dt);
    updatePrints(dt,rat);
    updateCover(dt);
  }
  function reset(){
    frame.rainCover.reset();
    driftX=driftZ=fallTime=lastTime=activeRain=0;
    splashAcc=printAcc=activeSplash=activePrint=0;
    printSide=1;
    for(const p of splashes)p.life=0;
    for(const p of prints)p.life=0;
    splashMesh.visible=printMesh.visible=coverMesh.visible=false;
  }
  function stats(){
    return {
      rain: activeRain,
      rainCap: MAX_RAIN,
      rainWorld: activeRain,
      rainScreen: 0,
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
  return {stats,submit,buildSnow,buildSplashes,buildPrints,buildCover,update,ground,reset};
}
