function streetLights(kit){
  const {Bake, C, GEO, PI, _c, _e, _m4, _p, _q, _s, _v, firstGeo, initPoolMesh, mMetal} = kit;
  /* =========================================================
     路灯：所有灯共用一套 InstancedMesh，能歪、能闪、能灭
     ========================================================= */
  const LAMP = {
    group: null, list: [], byObj: new WeakMap(),
    body: null, orb: null, pool: null, pts: null,
    bodyGeo: null, orbGeo: null, poolGeo: null,
    orbCol: null, poolCol: null, ptsCol: null, ptsPos: null,
    matDirty: false, colorDirty: false, t: 0
  };
  const LAMP_H = 4.2;
  function buildLampRig(objs){
    const lamps = [];
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (o && o.kind === 'lamp') lamps.push(o);
    }
    if (!lamps.length) return null;

    const b = new Bake(); b.solid = true; b.origin(0, 0, 0);
    const H = LAMP_H;
    b.add(GEO.cyl, C.metalD, 'rough', 0, 0.11, 0, 0, 0, 0, 0.17, 0.22, 0.17);
    /* 灯杆比旧版提亮一档：夜里熄灭后仍能看出歪斜的轮廓 */
    b.add(GEO.cyl, C.metal, 'rough', 0, 0.24 + (H - 0.26) / 2, 0, 0, 0, 0, 0.062, H - 0.26, 0.062);
    b.add(GEO.box, C.metal, 'rough', 0.23, H - 0.08, 0, 0, 0, 0, 0.46, 0.06, 0.06);
    b.add(GEO.box, C.metalD, 'rough', 0.44, H - 0.18, 0, 0, 0, 0, 0.20, 0.16, 0.24);
    b.add(GEO.box, C.metalD, 'rough', 0.44, H - 0.10, 0, 0, 0, 0, 0.30, 0.04, 0.30);
    b.add(GEO.cyl, C.metalD, 'rough', 0, 0.32, 0, 0, 0, 0, 0.085, 0.10, 0.085);
    b.add(GEO.cyl, C.rust, 'rough', 0, 1.05, 0, 0, 0, 0, 0.066, 0.08, 0.066);
    b.add(GEO.cyl, C.rust, 'rough', 0, 2.45, 0, 0, 0, 0, 0.066, 0.08, 0.066);
    const g = b.finish('lampbody');
    const bodyGeo = firstGeo(g);
    if (!bodyGeo) return null;

    const body = new THREE.InstancedMesh(bodyGeo, mMetal, lamps.length);
    body.name = 'p3:lampBody';
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.frustumCulled = false; body.castShadow = true; body.receiveShadow = true;
    initPoolMesh(body, lamps.length);

    const orbGeo = new THREE.SphereGeometry(.119,12,8);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const orb = new THREE.InstancedMesh(orbGeo, orbMat, lamps.length);
    orb.name = 'p3:lampOrb';
    orb.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    orb.frustumCulled = false;

    const poolGeo = new THREE.PlaneGeometry(1, 1);
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTexture(), transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false
    });
    const pool = new THREE.InstancedMesh(poolGeo, poolMat, lamps.length);
    pool.name = 'p3:lampPool';
    pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pool.frustumCulled = false; pool.renderOrder = 2;

    const pos = new Float32Array(lamps.length * 3);
    const col = new Float32Array(lamps.length * 3);
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    const ptsMat = new THREE.PointsMaterial({
      map: glowTexture(), size: 3.0, vertexColors: true,
      transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending,
      depthWrite: false, sizeAttenuation: true, toneMapped: false
    });
    const pts = new THREE.Points(ptsGeo, ptsMat);
    pts.name = 'p3:lampGlow';
    pts.renderOrder = 4;
    pts.frustumCulled = false;

    const grp = new THREE.Group();
    grp.name = 'p3:lamps';
    grp.add(body); grp.add(orb); grp.add(pool); grp.add(pts);

    const warm = new THREE.Color(C.warm).convertSRGBToLinear();
    const poolWarm = new THREE.Color(0xffa850).convertSRGBToLinear();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < lamps.length; i++){
      const o = lamps[i];
      const sw = Number(o.w) > 0 ? Number(o.w) : 1;
      const sh = Number(o.h) > 0 ? Number(o.h) : 1;
      const cx = (Number(o.x) || 0) + sw / 2;
      const cz = (Number(o.y) || 0) + sh / 2;
      const seed = hash((o.x | 0) * 7 + 3, (o.y | 0) * 11 + 5);
      const L = {
        o: o, i: i, x: cx, z: cz,
        yaw: 0, tiltX: 0, tiltZ: 0, tiltTX: 0, tiltTZ: 0,
        damaged: false, off: false, t: 0, phase: seed * PI * 2,
        offAt: 5 + seed * 11, k: 1, headX: cx + 0.44, headY: LAMP_H - 0.30, headZ: cz,
        warm: warm.clone(), poolWarm: poolWarm.clone()
      };
      LAMP.byObj.set(o, L);
      LAMP.list.push(L);
      body.setMatrixAt(i, zero);
      orb.setMatrixAt(i, zero);
      pool.setMatrixAt(i, zero);
      orb.setColorAt(i, warm);
      pool.setColorAt(i, poolWarm);
      col[i * 3] = warm.r; col[i * 3 + 1] = warm.g; col[i * 3 + 2] = warm.b;
    }
    body.instanceMatrix.needsUpdate = true;
    orb.instanceMatrix.needsUpdate = true;
    pool.instanceMatrix.needsUpdate = true;
    if (orb.instanceColor) orb.instanceColor.needsUpdate = true;
    if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
    ptsGeo.attributes.color.needsUpdate = true;

    LAMP.group = grp; LAMP.body = body; LAMP.orb = orb; LAMP.pool = pool; LAMP.pts = pts;
    LAMP.bodyGeo = bodyGeo; LAMP.orbGeo = orbGeo; LAMP.poolGeo = poolGeo;
    LAMP.orbCol = orb.instanceColor; LAMP.poolCol = pool.instanceColor;
    LAMP.ptsCol = ptsGeo.attributes.color; LAMP.ptsPos = ptsGeo.attributes.position;
    body.visible = true; orb.visible = true; pool.visible = true; pts.visible = true;
    LAMP.matDirty = true; LAMP.colorDirty = true;
    LAMP.update(0.016);
    return grp;
  }

  function lampCompose(L, outMat){
    _p.set(L.x, 0, L.z);
    _q.setFromEuler(_e.set(L.tiltX, L.yaw, L.tiltZ));
    _s.set(1, 1, 1);
    return outMat.compose(_p, _q, _s);
  }

  function lampFlicker(L){
    if (L.off) return 0;
    const t = L.t;
    const base = 0.72 + 0.22 * Math.cos(t * 3.1 + L.phase);
    const beat = Math.sin(t * 19.0 + L.phase * 2.3);
    let k = base + 0.08 * beat;
    /* 偶发压暗：用离散时间片产生“接触不良”的跳变 */
    const slot = Math.floor(t * 11.0 + L.phase * 7);
    const r = hash(slot, (L.i + 3) * 13);
    if (r < 0.18) k *= 0.12;
    else if (r < 0.28) k *= 0.45;
    return Math.max(0, Math.min(1.15, k));
  }

  LAMP.damage = function(L, power){
    if (!L) return;
    power = power === undefined ? 1 : power;
    if (!L.damaged){
      L.damaged = true;
      L.t = 0;
      L.tiltTX = (hash(L.i * 3 + 1, 7) - 0.5) * 0.30 * Math.min(1.6, 0.5 + power * 0.5);
      L.tiltTZ = (hash(L.i * 5 + 2, 11) - 0.5) * 0.34 * Math.min(1.6, 0.5 + power * 0.5);
      L.offAt = power > 0.9 ? (2.5 + hash(L.i, 9) * 7) : (9 + hash(L.i, 9) * 14);
      L.off = power > 1.15 && hash(L.i + 17, L.o ? (L.o.x | 0) : 1) < 0.55;
      LAMP.matDirty = true;
    } else {
      L.tiltTX *= 1.15;
      L.tiltTZ *= 1.15;
    }
  };

  LAMP.damageNear = function(x, z, r, power){
    for (let i = 0; i < LAMP.list.length; i++){
      const L = LAMP.list[i];
      const d = Math.hypot(L.x - x, L.z - z);
      if (d <= r + 0.7) LAMP.damage(L, power * (1 - Math.min(0.7, d / Math.max(0.1, r + 0.7)) * 0.55));
    }
  };

  LAMP.update = function(dt){
    if (!LAMP.group) return;
    LAMP.t += dt;
    let any = false;
    for (let i = 0; i < LAMP.list.length; i++){
      const L = LAMP.list[i];
      if(L.o?.broken){
        if(!L.removed){
          L.removed=true;
          _m4.makeScale(0,0,0);
          for(const mesh of [LAMP.body,LAMP.orb,LAMP.pool])mesh.setMatrixAt(i,_m4);
          LAMP.ptsCol.array.fill(0,i*3,i*3+3);
          L.k=0;L.off=true;any=true;LAMP.colorDirty=true;
        }
        continue;
      }
      if (!L.damaged && !LAMP.matDirty) continue;
      if (L.damaged){
        L.t += dt;
        L.tiltX += (L.tiltTX - L.tiltX) * Math.min(1, dt * 3.4);
        L.tiltZ += (L.tiltTZ - L.tiltZ) * Math.min(1, dt * 3.4);
        if (!L.off && L.t >= L.offAt) L.off = true;
        L.k = lampFlicker(L);
        any = true;
      } else if (LAMP.matDirty){
        L.k = 0.94 + 0.06 * Math.cos(LAMP.t * 1.3 + L.phase);
        any = true;
      } else {
        continue;
      }
      lampCompose(L, _m4);
      LAMP.body.setMatrixAt(i, _m4);
      _v.set(0.44, LAMP_H - 0.30, 0).applyMatrix4(_m4);
      L.headX = _v.x; L.headY = _v.y; L.headZ = _v.z;
      const aim=L.aim??=new THREE.Vector3();
      aim.set(.44,0,0).applyMatrix4(_m4);
      const drop=_v.y/Math.max(.01,_v.y-aim.y);
      aim.sub(_v).multiplyScalar(drop).add(_v);
      _p.set(_v.x, _v.y, _v.z); _q.identity(); _s.set(1, 1, 1);
      _m4.compose(_p, _q, _s);
      LAMP.orb.setMatrixAt(i, _m4);
      _p.set(aim.x, 0.030, aim.z); _q.setFromEuler(_e.set(-PI / 2, 0, 0)); _s.set(7.2, 7.2, 1);
      _m4.compose(_p, _q, _s);
      LAMP.pool.setMatrixAt(i, _m4);
      const k = L.k;
      _c.copy(L.warm).multiplyScalar(k);
      LAMP.orb.setColorAt(i, _c);
      _c.copy(L.poolWarm).multiplyScalar(k * k);
      LAMP.pool.setColorAt(i, _c);
      const pa = LAMP.ptsPos.array, ca = LAMP.ptsCol.array;
      pa[i * 3] = _v.x; pa[i * 3 + 1] = _v.y; pa[i * 3 + 2] = _v.z;
      ca[i * 3] = L.warm.r * k; ca[i * 3 + 1] = L.warm.g * k; ca[i * 3 + 2] = L.warm.b * k;
      LAMP.matDirty = true; LAMP.colorDirty = true;
    }
    if (any || LAMP.matDirty){
      LAMP.body.instanceMatrix.needsUpdate = true;
      LAMP.orb.instanceMatrix.needsUpdate = true;
      LAMP.pool.instanceMatrix.needsUpdate = true;
      if (LAMP.orb.instanceColor) LAMP.orb.instanceColor.needsUpdate = true;
      if (LAMP.pool.instanceColor) LAMP.pool.instanceColor.needsUpdate = true;
      LAMP.ptsPos.needsUpdate = true;
      LAMP.ptsCol.needsUpdate = true;
    }
    LAMP.matDirty = false; LAMP.colorDirty = false;
  };

  function build(objs){
    LAMP.list.length=0;
    LAMP.byObj=new WeakMap();
    LAMP.group=null;
    return buildLampRig(objs);
  }
  return Object.assign(LAMP,{build});
}
