// 风线、落叶和灰烬。风速和风向来自当前天气。
function windParticles(frame){
  let activeAsh=0;
  /* ---------- 灰烬 ---------- */
  const ASH_DARK = 380;
  const ASH_EMBER = 220;
  let ashDarkMesh = null, ashDarkMat = null, ashDarkPos = null;
  let ashEmberMesh = null, ashEmberMat = null, ashEmberPos = null;
  const ashDarkBits = [];
  const ashEmberBits = [];
  let ashGlow = null, ashGlowMat = null;
  let ashSmokeMat = null;
  const ashSmoke = [];
  const ASH_R = 6;

  /* ---------- 大风风线 ---------- */
  let gustMesh = null, gustMat = null, gustAttr = null;
  const gustBits = [];
  const MAX_GUST = 30;
  let activeGust = 0;

  /* ---------- 大风：真正的落叶 / 纸屑 ---------- */
  const LEAF_MAX = 470;
  let leafMesh = null, leafMat = null;
  const leaves = [];
  let activeLeaves = 0;
  const LEAF_COLORS = [0x8a9a3a, 0x6a8a4a, 0xa87a3a, 0xb0703a, 0x9a9282, 0x8a8272, 0xd8d0b8, 0xc08040];
  function buildAsh(){
    /* 暗灰碎片：NormalBlending，黑底上也能看到形状 */
    const dgeo = new THREE.BufferGeometry();
    ashDarkPos = new Float32Array(ASH_DARK * 3);
    const dSizes = new Float32Array(ASH_DARK);
    const dAlphas = new Float32Array(ASH_DARK);
    const dPosAttr = new THREE.BufferAttribute(ashDarkPos, 3);
    dPosAttr.setUsage(THREE.DynamicDrawUsage);
    dgeo.setAttribute('position', dPosAttr);
    dgeo.setAttribute('aSize', new THREE.BufferAttribute(dSizes, 1));
    dgeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlphas, 1));
    dgeo.setDrawRange(0, 0);
    ashDarkMat = weatherPointMaterial(frame.textures.texAshFlake, 0x9a9084, 6, 13, THREE.NormalBlending, 1.0);
    ashDarkMesh = new THREE.Points(dgeo, ashDarkMat);
    ashDarkMesh.frustumCulled = false;
    ashDarkMesh.renderOrder = 11;
    ashDarkMesh.visible = false;
    frame.scene.add(ashDarkMesh);

    for (let i = 0; i < ASH_DARK; i++){
      const sz = 0.085 + Math.random() * 0.075;
      const al = 0.50 + Math.random() * 0.35;
      dSizes[i] = sz;
      dAlphas[i] = al;
      ashDarkBits.push({
        x: 0, y: 0, z: 0, init: false,
        fall: 0.28 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2
      });
    }

    /* 亮橙火星：AdditiveBlending，上升后受重力飘落 */
    const egeo = new THREE.BufferGeometry();
    ashEmberPos = new Float32Array(ASH_EMBER * 3);
    const eSizes = new Float32Array(ASH_EMBER);
    const eAlphas = new Float32Array(ASH_EMBER);
    const ePosAttr = new THREE.BufferAttribute(ashEmberPos, 3);
    ePosAttr.setUsage(THREE.DynamicDrawUsage);
    egeo.setAttribute('position', ePosAttr);
    egeo.setAttribute('aSize', new THREE.BufferAttribute(eSizes, 1));
    egeo.setAttribute('aAlpha', new THREE.BufferAttribute(eAlphas, 1));
    egeo.setDrawRange(0, 0);
    ashEmberMat = weatherPointMaterial(frame.textures.texAsh, 0xff6a10, 5, 14, THREE.AdditiveBlending, 1.0);
    ashEmberMesh = new THREE.Points(egeo, ashEmberMat);
    ashEmberMesh.frustumCulled = false;
    ashEmberMesh.renderOrder = 12;
    ashEmberMesh.visible = false;
    frame.scene.add(ashEmberMesh);

    for (let i = 0; i < ASH_EMBER; i++){
      const sz = 0.060 + Math.random() * 0.050;
      const al = 0.70 + Math.random() * 0.30;
      eSizes[i] = sz;
      eAlphas[i] = al;
      ashEmberBits.push({
        x: 0, y: 0, z: 0, init: false,
        vy: 0.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2
      });
    }

    /* 整条街的暗红天光 / 余烬背光 */
    ashGlowMat = new THREE.SpriteMaterial({
      map: frame.textures.texFog, color: 0x9a3a18, transparent: true, opacity: 0,
      depthWrite: false, depthTest: true, fog: false
    });
    ashGlow = new THREE.Sprite(ashGlowMat);
    ashGlow.visible = false;
    ashGlow.scale.set(22, 8, 1);
    ashGlow.renderOrder = 5;
    frame.scene.add(ashGlow);

    /* 4 团低空灰烟，让整条街像在冒灰 */
    ashSmokeMat = new THREE.SpriteMaterial({
      map: frame.textures.texFog, color: 0x6a5a50, transparent: true, opacity: 0,
      depthWrite: false, depthTest: true, fog: false
    });
    for (let i = 0; i < 3; i++){
      const s = new THREE.Sprite(ashSmokeMat);
      s.visible = false;
      s.scale.set(14 + i * 2.5, 6 + i * 1.2, 1);
      s.renderOrder = 6;
      frame.scene.add(s);
      ashSmoke.push({
        obj: s,
        ox: (i - 1.0) * 7,
        oz: (Math.random() * 2 - 1) * 10,
        y: 1.6 + i * 0.7,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildGust(){
    /* 地面扬尘条：只保留少量 LineSegments，主体交给落叶 InstancedMesh */
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_GUST * 2 * 3);
    gustAttr = new THREE.BufferAttribute(pos, 3);
    gustAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', gustAttr);
    geo.setDrawRange(0, 0);
    gustMat = new THREE.LineBasicMaterial({
      color: 0xd2c0a0, transparent: true, opacity: 0.20,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    gustMesh = new THREE.LineSegments(geo, gustMat);
    gustMesh.frustumCulled = false;
    gustMesh.renderOrder = 8;
    gustMesh.visible = false;
    frame.scene.add(gustMesh);

    for (let i = 0; i < MAX_GUST; i++){
      gustBits.push({
        x: 0, y: 0, z: 0, init: false,
        phase: Math.random() * Math.PI * 2,
        len: 2.4 + Math.random() * 3.0
      });
    }

    /* 480 片落叶/纸屑：小平面 + 每实例颜色 + 翻滚 */
    const lgeo = new THREE.PlaneGeometry(1, 1);
    leafMat = new THREE.MeshBasicMaterial({
      map: frame.textures.texLeaf, color: 0xffffff, transparent: true, opacity: 0.94,
      side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.04, fog: false
    });
    leafMesh = new THREE.InstancedMesh(lgeo, leafMat, LEAF_MAX);
    leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    leafMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LEAF_MAX * 3), 3);
    leafMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    leafMesh.count = 0;
    leafMesh.frustumCulled = false;
    leafMesh.renderOrder = 9;
    leafMesh.visible = false;
    frame.scene.add(leafMesh);

    const col = new THREE.Color();
    const colArr = leafMesh.instanceColor.array;
    for (let i = 0; i < LEAF_MAX; i++){
      col.setHex(LEAF_COLORS[i % LEAF_COLORS.length]);
      colArr[i * 3] = col.r * (0.85 + Math.random() * 0.25);
      colArr[i * 3 + 1] = col.g * (0.85 + Math.random() * 0.25);
      colArr[i * 3 + 2] = col.b * (0.85 + Math.random() * 0.25);
      leaves.push({
        x: 0, y: 0, z: 0, init: false,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 6,
        vry: (Math.random() - 0.5) * 7,
        vrz: (Math.random() - 0.5) * 5,
        sx: 0.16 + Math.random() * 0.12,
        sy: 0.09 + Math.random() * 0.05,
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 0.7
      });
    }
    leafMesh.instanceColor.needsUpdate = true;
  }
  /* =========================================================
     灰烬 / 风尘
     ========================================================= */
  function updateAsh(dt){
    const on = !frame.indoor && frame.curType === 'ash';
    const td = on ? Math.round(ASH_DARK * CityMath.clamp01(frame.ashAmt) * frame.quality) : 0;
    const te = on ? Math.round(ASH_EMBER * CityMath.clamp01(frame.ashAmt) * frame.quality) : 0;
    activeAsh = td + te;

    if (activeAsh <= 0){
      ashDarkMesh.visible = false;
      ashEmberMesh.visible = false;
      ashDarkMesh.geometry.setDrawRange(0, 0);
      ashEmberMesh.geometry.setDrawRange(0, 0);
      if (ashGlow) ashGlow.visible = false;
      if (ashSmokeMat) ashSmokeMat.opacity = 0;
      for (const s of ashSmoke) s.obj.visible = false;
      return;
    }

    ashDarkMat.uniforms.uScale.value = frame.pxScale;
    ashDarkMat.uniforms.uMin.value = 6 * frame.dpr;
    ashDarkMat.uniforms.uMax.value = 13 * frame.dpr;
    ashDarkMat.uniforms.uOpacity.value = 0.92;
    ashEmberMat.uniforms.uScale.value = frame.pxScale;
    ashEmberMat.uniforms.uMin.value = 5 * frame.dpr;
    ashEmberMat.uniforms.uMax.value = 14 * frame.dpr;
    ashEmberMat.uniforms.uOpacity.value = 0.96;

    const cx = frame.anchor.x, cz = frame.anchor.z;
    ashDarkMesh.visible = td > 0;
    let dn = 0;
    const darr = ashDarkPos;
    for (let i = 0; i < ASH_DARK; i++){
      const a = ashDarkBits[i];
      if (!a.init){
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
        a.y = 0.10 + Math.random() * 1.5;
        a.init = true;
      }
      a.y -= a.fall * dt;
      a.x += (frame.windX * 0.55 + Math.sin(frame.time * 1.1 + a.phase) * 0.40) * dt;
      a.z += (frame.windZ * 0.55 + Math.cos(frame.time * 1.3 + a.phase) * 0.40) * dt;
      if (a.x - cx > ASH_R) a.x -= ASH_R * 2;
      else if (a.x - cx < -ASH_R) a.x += ASH_R * 2;
      if (a.z - cz > ASH_R) a.z -= ASH_R * 2;
      else if (a.z - cz < -ASH_R) a.z += ASH_R * 2;
      if (a.y < 0.08){
        a.y = 1.4 + Math.random() * 1.2;
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
      }
      if (i < td && !frame.sheltered(a)){
        const j = dn * 3;
        darr[j] = a.x; darr[j + 1] = a.y; darr[j + 2] = a.z;
        dn++;
      }
    }
    ashDarkMesh.geometry.attributes.position.needsUpdate = true;
    ashDarkMesh.geometry.setDrawRange(0, dn);

    ashEmberMesh.visible = te > 0;
    let en = 0;
    const earr = ashEmberPos;
    for (let i = 0; i < ASH_EMBER; i++){
      const a = ashEmberBits[i];
      if (!a.init){
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
        a.y = 0.08 + Math.random() * 0.8;
        a.init = true;
      }
      a.vy -= 0.40 * dt;
      a.y += a.vy * dt;
      a.x += (frame.windX * 0.38 + Math.sin(frame.time * 1.8 + a.phase) * 0.55) * dt;
      a.z += (frame.windZ * 0.38 + Math.cos(frame.time * 1.5 + a.phase) * 0.55) * dt;
      if (a.x - cx > ASH_R) a.x -= ASH_R * 2;
      else if (a.x - cx < -ASH_R) a.x += ASH_R * 2;
      if (a.z - cz > ASH_R) a.z -= ASH_R * 2;
      else if (a.z - cz < -ASH_R) a.z += ASH_R * 2;
      if (a.y < 0.05 || a.y > 4.2){
        a.y = 0.15 + Math.random() * 1.0;
        a.x = cx + (Math.random() * 2 - 1) * ASH_R;
        a.z = cz + (Math.random() * 2 - 1) * ASH_R;
        a.vy = 0.7 + Math.random() * 1.1;
      }
      if (i < te && !frame.sheltered(a)){
        const j = en * 3;
        earr[j] = a.x; earr[j + 1] = a.y; earr[j + 2] = a.z;
        en++;
      }
    }
    ashEmberMesh.geometry.attributes.position.needsUpdate = true;
    ashEmberMesh.geometry.setDrawRange(0, en);

    if (ashGlow){
      ashGlow.visible = true;
      ashGlow.position.set(frame.anchor.x, 2.2, frame.anchor.z);
      ashGlowMat.opacity = 0.10 + 0.06 * CityMath.clamp01(frame.ashAmt);
    }
    if (ashSmokeMat){
      ashSmokeMat.opacity = 0.11 + 0.08 * CityMath.clamp01(frame.ashAmt);
      for (let i = 0; i < ashSmoke.length; i++){
        const s = ashSmoke[i];
        s.obj.visible = true;
        s.obj.position.set(
          frame.anchor.x + s.ox + Math.sin(frame.time * 0.18 + s.phase) * 2.0,
          s.y,
          frame.anchor.z + s.oz + Math.cos(frame.time * 0.15 + s.phase) * 1.8
        );
      }
    }
  }

  /* =========================================================
     大风：落叶/纸屑 + 地面扬尘条
     ========================================================= */
  function updateGust(dt){
    const target = (!frame.indoor && frame.curType === 'gale')
      ? Math.round(MAX_GUST * frame.quality) : 0;
    activeGust = target;
    if (!target){
      gustMesh.visible = false;
      gustMesh.geometry.setDrawRange(0, 0);
      return;
    }
    gustMesh.visible = true;
    gustMat.opacity = 0.22 + 0.10 * Math.min(1, frame.windSpeed / 22);

    const cx = frame.anchor.x, cz = frame.anchor.z;
    const arr = gustAttr.array;
    const vx = frame.windX * 1.35;
    const vz = frame.windZ * 1.35;
    const vl = Math.hypot(vx, vz) || 1;
    let n = 0;
    for (let i = 0; i < MAX_GUST; i++){
      const g = gustBits[i];
      if (!g.init){
        g.x = cx + (Math.random() * 2 - 1) * 14;
        g.z = cz + (Math.random() * 2 - 1) * 14;
        g.y = 0.05 + Math.random() * 0.30;
        g.init = true;
      }
      g.x += vx * dt;
      g.z += vz * dt;
      g.y += Math.sin(frame.time * 2.0 + g.phase) * 0.06 * dt;

      if (g.x - cx > 14) g.x -= 28;
      else if (g.x - cx < -14) g.x += 28;
      if (g.z - cz > 14) g.z -= 28;
      else if (g.z - cz < -14) g.z += 28;
      if (g.y < 0.04) g.y = 0.06 + Math.random() * 0.4;

      if (i < target){
        const j = n * 6;
        const len = g.len * (0.7 + frame.windSpeed / 28);
        if(frame.sheltered(g,-vx*len/vl,.02,-vz*len/vl))continue;
        arr[j] = g.x;
        arr[j + 1] = g.y;
        arr[j + 2] = g.z;
        arr[j + 3] = g.x - (vx / vl) * len;
        arr[j + 4] = g.y + 0.02;
        arr[j + 5] = g.z - (vz / vl) * len;
        n++;
      }
    }
    gustAttr.needsUpdate = true;
    gustMesh.geometry.setDrawRange(0, n * 2);
  }

  function updateLeaves(dt){
    const target = (!frame.indoor && frame.curType === 'gale')
      ? Math.round(LEAF_MAX * frame.quality) : 0;
    activeLeaves = 0;
    if (!target){
      leafMesh.visible = false;
      leafMesh.count = 0;
      return;
    }
    leafMesh.visible = true;

    const cx = frame.anchor.x, cz = frame.anchor.z;
    for (let i = 0; i < LEAF_MAX; i++){
      const f = leaves[i];
      if (!f.init){
        f.x = cx + (Math.random() * 2 - 1) * 9;
        f.z = cz + (Math.random() * 2 - 1) * 9;
        f.y = 0.25 + Math.random() * 3.4;
        f.init = true;
      }
      const sp = f.speed;
      f.x += frame.windX * (0.95 * sp + 0.25) * dt + Math.sin(frame.time * 1.7 + f.phase) * 0.65 * dt;
      f.z += frame.windZ * (0.95 * sp + 0.25) * dt + Math.cos(frame.time * 1.4 + f.phase) * 0.65 * dt;
      f.y += (Math.sin(frame.time * 2.6 + f.phase) * 0.55 - 0.20) * dt;
      f.rx += f.vrx * dt;
      f.ry += f.vry * dt;
      f.rz += f.vrz * dt;

      if (f.x - cx > 9) f.x -= 18;
      else if (f.x - cx < -9) f.x += 18;
      if (f.z - cz > 9) f.z -= 18;
      else if (f.z - cz < -9) f.z += 18;
      /* 别让叶子贴到镜头上变成一块大色块 */
      const ldx = f.x - frame.camera.position.x, ldz = f.z - frame.camera.position.z;
      if (ldx * ldx + ldz * ldz < 9){
        f.x = cx + (Math.random() * 2 - 1) * 9;
        f.z = cz + (Math.random() * 2 - 1) * 9;
        f.y = 0.4 + Math.random() * 2.8;
      }
      if (f.y < 0.10 || f.y > 5.2){
        f.y = 0.3 + Math.random() * 3.2;
        f.x = cx + (Math.random() * 2 - 1) * 9;
        f.z = cz + (Math.random() * 2 - 1) * 9;
      }

      if (i < target && !frame.sheltered(f)){
        frame.dummy.position.set(f.x, f.y, f.z);
        frame.dummy.rotation.set(f.rx, f.ry, f.rz);
        frame.dummy.scale.set(f.sx, f.sy, 1);
        frame.dummy.updateMatrix();
        leafMesh.setMatrixAt(activeLeaves++, frame.dummy.matrix);
      }
    }
    leafMesh.count = activeLeaves;
    leafMesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt){
    updateAsh(dt);
    updateGust(dt);
    updateLeaves(dt);
  }
  function stats(){
    return {
      ash: (frame.curType === 'ash') ? activeAsh : 0,
      ashCap: ASH_DARK+ASH_EMBER,
      ashLevel: +frame.ashAmt.toFixed(2),
      ashPool: activeAsh,
      gust: (frame.curType === 'gale') ? (activeLeaves + activeGust) : 0,
      gustCap: LEAF_MAX + MAX_GUST,
      leaves: activeLeaves,
      dust: activeGust
    };
  }
  return {stats,buildAsh,buildGust,update};
}
