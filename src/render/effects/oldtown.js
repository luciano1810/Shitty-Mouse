function oldTownEffects(kit,state){
  const {PI, _c, _e, _m4, _p, _q, _s, initPoolMesh} = kit;
  /* ---------- 程序化贴图 ---------- */
  function burnTexture(){
    const S = 128;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    /* 不规则烟熏：中心最黑，外圈破碎 */
    const blobs = [
      [0.50, 0.50, 0.42], [0.38, 0.44, 0.24], [0.62, 0.56, 0.26],
      [0.55, 0.38, 0.18], [0.44, 0.63, 0.17]
    ];
    for (const b of blobs){
      const gr = g.createRadialGradient(b[0] * S, b[1] * S, 1, b[0] * S, b[1] * S, b[2] * S);
      gr.addColorStop(0.00, 'rgba(14,10,8,.78)');
      gr.addColorStop(0.55, 'rgba(20,15,12,.56)');
      gr.addColorStop(0.86, 'rgba(28,20,16,.22)');
      gr.addColorStop(1.00, 'rgba(30,22,18,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(b[0] * S, b[1] * S, b[2] * S, 0, PI * 2); g.fill();
    }
    /* 裂纹：从中心向外分叉 */
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++){
      let x = S * 0.5, y = S * 0.5;
      let a = (i / 9) * PI * 2 + 0.3;
      g.strokeStyle = 'rgba(8,6,6,' + (0.55 + (i % 3) * 0.1) + ')';
      g.lineWidth = i % 3 === 0 ? 2.2 : 1.15;
      g.beginPath(); g.moveTo(x, y);
      const steps = 5 + (i % 4);
      for (let k = 0; k < steps; k++){
        a += (hash(i * 7 + k, k * 11 + 3) - 0.5) * 1.15;
        const len = 5 + hash(k + 2, i + 9) * 9;
        x += Math.cos(a) * len; y += Math.sin(a) * len;
        g.lineTo(x, y);
        if (k === 2 || k === 4){
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a + 0.9) * (5 + hash(i, k) * 7),
                   y + Math.sin(a + 0.9) * (5 + hash(i, k) * 7));
          g.moveTo(x, y);
        }
      }
      g.stroke();
      /* 裂缝里翻出来的灰白墙灰：没有这一层，裂纹会被烟熏黑吃掉 */
      g.strokeStyle = 'rgba(216,205,190,.40)';
      g.lineWidth = 1.0;
      g.stroke();
    }
    /* 一点灰白灰烬，避免整块死黑 */
    for (let i = 0; i < 40; i++){
      g.fillStyle = 'rgba(190,180,168,' + (0.025 + hash(i, 5) * 0.05) + ')';
      g.fillRect(hash(i, 1) * S, hash(i, 2) * S, 1 + (i % 3), 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }
  function ringTexture(){
    const S = 128;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.strokeStyle = 'rgba(190,225,255,.62)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.36, 0, PI * 2); g.stroke();
    g.strokeStyle = 'rgba(220,245,255,.30)';
    g.lineWidth = 9;
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.40, 0, PI * 2); g.stroke();
    /* 溅起的小水珠，让环不是一圈规整的圆 */
    for (let i = 0; i < 26; i++){
      const a = hash(i, 7) * PI * 2;
      const r = S * (0.40 + hash(i, 3) * 0.10);
      const rr = 1.2 + hash(i, 5) * 3.2;
      g.fillStyle = 'rgba(205,235,255,' + (0.22 + hash(i, 9) * 0.34) + ')';
      g.beginPath();
      g.arc(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, rr, 0, PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ---------- 固定实例池 ---------- */
  const DECAL = { mesh: null, cap: 128, head: 0, n: 0 };
  const GROUND= { mesh: null, cap: 64, head: 0, n: 0 };
  const BITS  = { mesh: null, cap: 96,  items: new Array(96).fill(null),  head: 0, n: 0 };
  const GLASS = { mesh: null, cap: 64, items: new Array(64).fill(null), head: 0, n: 0 };
  const SPLASH= { mesh: null, cap: 28, items: new Array(28).fill(null), head: 0, n: 0 };
  function ensureDecal(){
    if (DECAL.mesh || !state.scene) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: burnTexture(), transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, opacity: 0.82,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const mesh = new THREE.InstancedMesh(geo, mat, DECAL.cap);
    mesh.name = 'p3:decals';
    mesh.renderOrder = 2;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, DECAL.cap);
    state.scene.add(mesh);
    DECAL.mesh = mesh;
  }

  function groundTexture(){
    const S = 128;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    /* 地面焦痕：比墙上的烟熏浅一档，带一圈被水冲开的灰边 */
    const blobs = [
      [0.50, 0.52, 0.40, 0.34], [0.37, 0.44, 0.24, 0.28], [0.63, 0.56, 0.26, 0.30],
      [0.46, 0.66, 0.20, 0.20], [0.62, 0.38, 0.17, 0.18]
    ];
    for (const b of blobs){
      const gr = g.createRadialGradient(b[0] * S, b[1] * S, 1, b[0] * S, b[1] * S, b[2] * S);
      gr.addColorStop(0.00, 'rgba(28,22,18,' + b[3] + ')');
      gr.addColorStop(0.62, 'rgba(38,29,23,' + (b[3] * 0.78) + ')');
      gr.addColorStop(0.88, 'rgba(58,45,34,' + (b[3] * 0.30) + ')');
      gr.addColorStop(1.00, 'rgba(60,48,38,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(b[0] * S, b[1] * S, b[2] * S * 1.15, b[2] * S * 0.82, 0.5, 0, PI * 2); g.fill();
    }
    /* 几道放射状裂痕，颜色偏灰白 */
    for (let i = 0; i < 7; i++){
      let x = 64, y = 64, a = (i / 7) * PI * 2 + 0.2;
      g.strokeStyle = 'rgba(186,172,154,.30)';
      g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++){
        a += (hash(i, k) - 0.5) * 0.8;
        x += Math.cos(a) * (6 + hash(k, i) * 8);
        y += Math.sin(a) * (6 + hash(k, i) * 8);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 30; i++){
      g.fillStyle = 'rgba(170,158,142,' + (0.03 + hash(i, 4) * 0.06) + ')';
      g.fillRect(hash(i, 1) * S, hash(i, 2) * S, 1 + (i % 2), 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  function ensureGround(){
    if (GROUND.mesh || !state.scene) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: groundTexture(), transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, opacity: 0.55,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const mesh = new THREE.InstancedMesh(geo, mat, GROUND.cap);
    mesh.name = 'p3:groundScorch';
    mesh.roadSurface=true;
    mesh.renderOrder = 2;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, GROUND.cap);
    state.scene.add(mesh);
    GROUND.mesh = mesh;
  }

  function addGroundDecal(x, z, r, tint, y){
    ensureGround();
    if (!GROUND.mesh) return -1;
    const slot = GROUND.head % GROUND.cap;
    GROUND.head++;
    const s = Math.max(0.7, (r || 1) * 1.25);
    _p.set(x, y === undefined ? 0.019 : y, z);
    _q.setFromEuler(_e.set(-PI / 2, hash((x * 10) | 0, (z * 10) | 0) * PI, 0));
    _s.set(s, s * 0.72, 1);
    _m4.compose(_p, _q, _s);
    GROUND.mesh.setMatrixAt(slot, _m4);
    _c.setHex(tint === undefined ? 0xffffff : tint).convertSRGBToLinear();
    GROUND.mesh.setColorAt(slot, _c);
    GROUND.mesh.instanceMatrix.needsUpdate = true;
    if (GROUND.mesh.instanceColor) GROUND.mesh.instanceColor.needsUpdate = true;
    GROUND.mesh.visible = true;
    if (GROUND.n < GROUND.cap) GROUND.n++;
    return slot;
  }

  function addDecal(x, y, z, rx, ry, rz, sx, sy, tint){
    if (!DECAL.mesh) return false;
    const slot = DECAL.head % DECAL.cap;
    DECAL.head++;
    _p.set(x, y, z);
    _q.setFromEuler(_e.set(rx, ry, rz));
    _s.set(sx, sy, 1);
    _m4.compose(_p, _q, _s);
    DECAL.mesh.setMatrixAt(slot, _m4);
    _c.setHex(tint === undefined ? 0xffffff : tint).convertSRGBToLinear();
    DECAL.mesh.setColorAt(slot, _c);
    DECAL.mesh.instanceMatrix.needsUpdate = true;
    if (DECAL.mesh.instanceColor) DECAL.mesh.instanceColor.needsUpdate = true;
    DECAL.mesh.visible = true;
    if (DECAL.n < DECAL.cap) DECAL.n++;
    return slot;
  }

  function ensureBits(){
    if (BITS.mesh || !state.scene) return;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.94, metalness: 0.03, flatShading: true
    });
    const mesh = new THREE.InstancedMesh(geo, mat, BITS.cap);
    mesh.name = 'p3:bits';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = false; mesh.receiveShadow = false;
    initPoolMesh(mesh, BITS.cap);
    state.scene.add(mesh);
    BITS.mesh = mesh;
  }

  function ensureGlass(){
    if (GLASS.mesh || !state.scene) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbfe0ff, transparent: true, opacity: 0.62,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false
    });
    const mesh = new THREE.InstancedMesh(geo, mat, GLASS.cap);
    mesh.name = 'p3:glass';
    mesh.renderOrder = 3;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, GLASS.cap);
    state.scene.add(mesh);
    GLASS.mesh = mesh;
  }

  function ensureSplash(){
    if (SPLASH.mesh || !state.scene) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: ringTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      toneMapped: false, opacity: 0.72
    });
    const mesh = new THREE.InstancedMesh(geo, mat, SPLASH.cap);
    mesh.name = 'p3:splash';
    mesh.renderOrder = 3;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, SPLASH.cap);
    state.scene.add(mesh);
    SPLASH.mesh = mesh;
  }

  function emitBits(x, y, z, count, opts){
    ensureBits();
    if (!BITS.mesh) return;
    opts = opts || {};
    const palette = opts.colors || [0x8a7a68, 0x6a5a4a, 0x9a8a76];
    const rnd = rng3(((x * 977 + z * 131 + state.t * 97) | 0) >>> 0 || 7);
    const speed = opts.speed === undefined ? 3.2 : opts.speed;
    const up = opts.up === undefined ? 2.4 : opts.up;
    const size = opts.size === undefined ? 0.07 : opts.size;
    const life = opts.life === undefined ? 999 : opts.life;
    for (let i = 0; i < count; i++){
      const slot = BITS.head % BITS.cap;
      BITS.head++;
      const a = rnd() * PI * 2;
      const sp = speed * (0.35 + rnd() * 0.9);
      const sx = size * (0.55 + rnd() * 1.25);
      const sy = size * (0.45 + rnd() * 1.1);
      const sz = size * (0.55 + rnd() * 1.35);
      const item = {
        x: x + (rnd() - 0.5) * 0.16,
        y: y + rnd() * 0.22,
        z: z + (rnd() - 0.5) * 0.16,
        vx: Math.cos(a) * sp + (opts.vx || 0),
        vy: up * (0.45 + rnd() * 1.1) + (opts.vy || 0),
        vz: Math.sin(a) * sp + (opts.vz || 0),
        rx: rnd() * PI * 2, ry: rnd() * PI * 2, rz: rnd() * PI * 2,
        wx: (rnd() - 0.5) * 18, wy: (rnd() - 0.5) * 18, wz: (rnd() - 0.5) * 18,
        sx: sx, sy: sy, sz: sz,
        life: life, age: 0, settled: false,
        color: palette[(rnd() * palette.length) | 0]
      };
      BITS.items[slot] = item;
      _c.setHex(item.color).convertSRGBToLinear();
      BITS.mesh.setColorAt(slot, _c);
    }
    BITS.n = Math.min(BITS.cap, BITS.n + count);
    BITS.mesh.visible = true;
    if (BITS.mesh.instanceColor) BITS.mesh.instanceColor.needsUpdate = true;
  }

  function emitGlass(x, y, z, nx, nz, count, power){
    ensureGlass();
    if (!GLASS.mesh) return;
    const rnd = rng3(((x * 613 + z * 271 + state.t * 53) | 0) >>> 0 || 9);
    const n = Math.max(3, Math.min(12, count || 6));
    for (let i = 0; i < n; i++){
      const slot = GLASS.head % GLASS.cap;
      GLASS.head++;
      const a = rnd() * PI * 2;
      const sp = (1.0 + rnd() * 2.6) * (0.7 + (power || 1) * 0.4);
      const item = {
        x: x + (rnd() - 0.5) * 0.22,
        y: y + (rnd() - 0.5) * 0.20,
        z: z + (rnd() - 0.5) * 0.22,
        vx: (nx || 0) * (1.2 + rnd() * 1.6) + Math.cos(a) * sp * 0.35,
        vy: 1.0 + rnd() * 3.4,
        vz: (nz || 0) * (1.2 + rnd() * 1.6) + Math.sin(a) * sp * 0.35,
        rx: rnd() * PI, ry: rnd() * PI, rz: rnd() * PI,
        wx: (rnd() - 0.5) * 12, wy: (rnd() - 0.5) * 10, wz: (rnd() - 0.5) * 12,
        sx: 0.045 + rnd() * 0.075, sy: 0.06 + rnd() * 0.10,
        settled: false
      };
      GLASS.items[slot] = item;
    }
    GLASS.n = Math.min(GLASS.cap, GLASS.n + n);
    GLASS.mesh.visible = true;
  }

  function emitSplash(x, z, radius, power){
    ensureSplash();
    if (!SPLASH.mesh) return;
    const slot = SPLASH.head % SPLASH.cap;
    SPLASH.head++;
    SPLASH.items[slot] = {
      x: x, z: z, t: 0, max: 0.55 + Math.min(0.5, (power || 1) * 0.12),
      r0: Math.max(0.25, (radius || 1.2) * 0.35),
      r1: Math.max(0.8, (radius || 1.2) * 1.35),
      color: 0x9fd6ff
    };
    SPLASH.n = Math.min(SPLASH.cap, SPLASH.n + 1);
    SPLASH.mesh.visible = true;
  }

  function updateBits(dt, wind){
    if (!BITS.mesh) return;
    let alive = 0;
    for (let i = 0; i < BITS.cap; i++){
      const b = BITS.items[i];
      if (!b){ continue; }
      b.age += dt;
      if (b.age > b.life){ BITS.items[i] = null; _m4.makeScale(0, 0, 0); BITS.mesh.setMatrixAt(i, _m4); continue; }
      if (!b.settled){
        b.vy -= 18 * dt;
        b.vx += (wind ? wind.x : 0) * 0.16 * dt;
        b.vz += (wind ? wind.y : 0) * 0.16 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
        const floor = 0.02 + b.sy;
        if (b.y <= floor){
          b.y = floor;
          if (Math.abs(b.vy) > 1.2){ b.vy = -b.vy * 0.34; b.vx *= 0.66; b.vz *= 0.66; b.wx *= 0.55; b.wz *= 0.55; }
          else { b.vy = 0; b.vx *= 0.72; b.vz *= 0.72; b.wx *= 0.5; b.wz *= 0.5; if (Math.abs(b.vx) + Math.abs(b.vz) < 0.12){ b.settled = true; b.wx = b.wy = b.wz = 0; } }
        }
        if (b.x < 1) { b.x = 1; b.vx = Math.abs(b.vx) * 0.4; }
        if (b.x > COLS - 1) { b.x = COLS - 1; b.vx = -Math.abs(b.vx) * 0.4; }
        if (b.z < 1) { b.z = 1; b.vz = Math.abs(b.vz) * 0.4; }
        if (b.z > ROWS - 1) { b.z = ROWS - 1; b.vz = -Math.abs(b.vz) * 0.4; }
      }
      const fade = b.life < 900 ? Math.max(0, Math.min(1, (b.life - b.age) / 1.2)) : 1;
      _p.set(b.x, b.y, b.z);
      _q.setFromEuler(_e.set(b.rx, b.ry, b.rz));
      _s.set(b.sx * fade, b.sy * fade, b.sz * fade);
      _m4.compose(_p, _q, _s);
      BITS.mesh.setMatrixAt(i, _m4);
      alive++;
    }
    if (alive){
      BITS.mesh.instanceMatrix.needsUpdate = true;
      BITS.mesh.visible = true;
    } else {
      BITS.mesh.visible = false;
    }
  }

  function updateGlass(dt, wind){
    if (!GLASS.mesh) return;
    let alive = 0;
    for (let i = 0; i < GLASS.cap; i++){
      const g = GLASS.items[i];
      if (!g){ continue; }
      if (!g.settled){
        g.vy -= 18 * dt;
        g.vx += (wind ? wind.x : 0) * 0.20 * dt;
        g.vz += (wind ? wind.y : 0) * 0.20 * dt;
        g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
        g.rx += g.wx * dt; g.ry += g.wy * dt; g.rz += g.wz * dt;
        if (g.y <= 0.035){
          g.y = 0.035;
          if (Math.abs(g.vy) > 1.0){ g.vy = -g.vy * 0.28; g.vx *= 0.58; g.vz *= 0.58; }
          else { g.settled = true; g.vx = g.vz = 0; g.wx = g.wy = g.wz = 0; g.rx = -PI / 2 + (g.rx % 0.5); }
        }
      }
      _p.set(g.x, g.y, g.z);
      _q.setFromEuler(_e.set(g.rx, g.ry, g.rz));
      _s.set(g.sx, g.sy, 1);
      _m4.compose(_p, _q, _s);
      GLASS.mesh.setMatrixAt(i, _m4);
      alive++;
    }
    if (alive){
      GLASS.mesh.instanceMatrix.needsUpdate = true;
      GLASS.mesh.visible = true;
    } else GLASS.mesh.visible = false;
  }

  function updateSplash(dt){
    if (!SPLASH.mesh) return;
    let alive = 0;
    for (let i = 0; i < SPLASH.cap; i++){
      const s = SPLASH.items[i];
      if (!s){ continue; }
      s.t += dt;
      if (s.t >= s.max){ SPLASH.items[i] = null; _m4.makeScale(0, 0, 0); SPLASH.mesh.setMatrixAt(i, _m4); continue; }
      const k = s.t / s.max;
      const r = s.r0 + (s.r1 - s.r0) * (1 - (1 - k) * (1 - k));
      _p.set(s.x, 0.03, s.z);
      _q.setFromEuler(_e.set(-PI / 2, 0, 0));
      _s.set(r * 2, r * 2, 1);
      _m4.compose(_p, _q, _s);
      SPLASH.mesh.setMatrixAt(i, _m4);
      _c.setHex(s.color).convertSRGBToLinear().multiplyScalar(1 - k);
      SPLASH.mesh.setColorAt(i, _c);
      alive++;
    }
    if (alive){
      SPLASH.mesh.instanceMatrix.needsUpdate = true;
      if (SPLASH.mesh.instanceColor) SPLASH.mesh.instanceColor.needsUpdate = true;
      SPLASH.mesh.visible = true;
    } else SPLASH.mesh.visible = false;
  }
  /* ---------- 对外效果接口 ---------- */
  function wallDecal(x, y, z, ry, scale, power, tint){
    ensureDecal();
    const s = scale || 1.1;
    return addDecal(x, y, z, 0, ry, 0, s, s * 0.9, tint);
  };
  function hideDecal(slot){
    if (!DECAL.mesh || slot === undefined || slot < 0) return;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    DECAL.mesh.setMatrixAt(slot, m);
    DECAL.mesh.instanceMatrix.needsUpdate = true;
  };

  function reset(){
    for(const pool of [DECAL,GROUND,BITS,GLASS,SPLASH]){
      pool.head=pool.n=0;
      if(pool.mesh)initPoolMesh(pool.mesh,pool.cap);
      pool.items?.fill(null);
    }
  }
  function update(dt,wind){
    updateBits(dt,wind);
    updateGlass(dt,wind);
    updateSplash(dt);
  }
  return {reset,update,wallDecal,hideDecal,groundDecal:addGroundDecal,emitBits,emitGlass,emitSplash};
}
