// 街具在首帧或进入视距时建模，模型与部件索引使用同一组变换。
function fixtureModels({capture,captureModel,fixture,releaseFixture,record}){
  const GB = {};
  function baseGeo(){
    if (GB.box) return GB;
    GB.box = new THREE.BoxGeometry(1, 1, 1);
    GB.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    GB.cyl6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
    GB.cone = new THREE.ConeGeometry(0.5, 1, 10);
    GB.sphere = new THREE.SphereGeometry(0.5, 8, 6);
    GB.plane = new THREE.PlaneGeometry(1, 1);
    GB.circle = new THREE.CircleGeometry(0.5, 14);
    GB.torus = new THREE.TorusGeometry(0.5, 0.075, 5, 14);
    return GB;
  }

  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();
  function Kit(){
    baseGeo();
    this.p = []; this.n = []; this.c = [];
  }
  Kit.prototype.add = function(geo, x, y, z, sx, sy, sz, rx, ry, rz, color){
    baseGeo();
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _v.set(x, y, z);
    _s.set(sx, sy, sz);
    _m4.compose(_v, _q, _s);
    if(geo===GB.box || geo===GB.cyl || geo===GB.cyl6 || geo===GB.cone)
      capture(this,_m4,geo===GB.box?0:.5);
    if(geo===GB.box && Math.min(sx,sy,sz)>.016 && Math.max(sx,sy,sz)>.06){
      geo=FORM3.bevel(sx,sy,sz);
      _m4.compose(_v,_q,_s.set(1,1,1));
    }
    MeshKit.append({pos:this.p,nor:this.n,col:this.c},geo,_m4,color,{mode:'multiply'});
    return this;
  };
  Kit.prototype.box = function(w, h, d, x, y, z, color, ry, rx, rz){
    return this.add(GB.box, x, y, z, w, h, d, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.cyl = function(r, h, x, y, z, color, seg, ry, rx, rz){
    return this.add(seg === 6 ? GB.cyl6 : GB.cyl, x, y, z, r * 2, h, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.cone = function(r, h, x, y, z, color, ry, rx, rz){
    return this.add(GB.cone, x, y, z, r * 2, h, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.sphere = function(r, x, y, z, color){
    return this.add(GB.sphere, x, y, z, r * 2, r * 2, r * 2, 0, 0, 0, color);
  };
  Kit.prototype.ring = function(r, x, y, z, color, ry, rx, rz){
    return this.add(GB.torus, x, y, z, r * 2, r * 2, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.plane = function(w, h, x, y, z, color, ry, rx){
    return this.add(GB.plane, x, y, z, w, h, 1, rx || 0, ry || 0, 0, color);
  };
  Kit.prototype.circle = function(r, x, y, z, color, rx){
    return this.add(GB.circle, x, y, z, r * 2, r * 2, 1, rx == null ? -Math.PI / 2 : rx, 0, 0, color);
  };
  Kit.prototype.empty = function(){ return this.p.length === 0; };

  const MAT = {};
  function materials(){
    if (MAT.solid) return MAT;
    MAT.solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness:.66, metalness:.09 });
    MAT.glass = new THREE.MeshStandardMaterial({ roughness:.17,metalness:.12,
      vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false,
      side: THREE.DoubleSide
    });
    SURFACE3.group(MAT,{solid:'plaster',glass:'glass'},true);
    MAT.glow = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.96, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide
    });
    return MAT;
  }
  function kitMesh(kit, mat, name){
    if (!kit || kit.empty()) return null;
    const geo=MeshKit.geometry({position:kit.p,normal:kit.n,color:kit.c});
    const m = new THREE.Mesh(geo, mat);
    m.name = name || '';
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }

  /* 地面光池：径向渐变贴图 + 加色，obj 内最多 1 个 draw call */
  let poolTex = null;
  const poolMats = {};
  function poolTexture(){
    if (poolTex) return poolTex;
    const cv = inkCanvas(64,64);
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.38)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    poolTex = new THREE.CanvasTexture(cv);
    poolTex.encoding = THREE.sRGBEncoding;
    return poolTex;
  }
  function addPool(group, color, size, y){
    const key = String(color);
    let mat = poolMats[key];
    if (!mat){
      mat = new THREE.MeshBasicMaterial({
        map: poolTexture(), color: color, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      });
      poolMats[key] = mat;
    }
    const mesh = new THREE.Mesh(GB.plane, mat);
    mesh.scale.set(size, size, 1);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, (y == null ? 0.015 : y), 0);
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  }

  /* =========================================================
     室外 15 种：造型 / 发光 / 可动件
     ---------------------------------------------------------
     统一约定：原点在占地中心、y=0 是地面、正面朝 +Z。
     ========================================================= */
  const C = {
    ink: 0x141b21, body: 0x24313a, body2: 0x2f3d46, metal: 0x8a99a4,
    warm: 0xffce8a, amber: 0xffb45e, cream: 0xf4efe4, cyan: 0x6fd6ff,
    acid: 0xd9ff57, green: 0x9cffb0, red: 0xff6b4a, deep: 0xa83b2c,
    wood: 0x4a3325, wood2: 0x6b4a33, paper: 0xe8dfc8, glass: 0x9fd6e8
  };

  function newParts(){ return { solid: new Kit(), glow: new Kit(), glass: new Kit() }; }

  function buildVending(rec, P){
    const v = rec.variant.tint, glass = P.glass, s = P.solid, g = P.glow;
    s.box(0.96, 1.86, 0.68, 0, 0.95, 0, C.body);
    s.box(0.99, 0.10, 0.71, 0, 1.90, 0, C.ink);
    s.box(0.86, 0.06, 0.04, 0, 0.04, 0.34, C.ink);
    glass.box(0.68, 0.98, 0.04, -0.08, 1.20, 0.355, C.glass);
    s.box(0.70, 0.05, 0.06, -0.08, 0.68, 0.36, C.metal);
    for (let r = 0; r < 3; r++){
      for (let c = 0; c < 3; c++){
        s.cyl(0.045, 0.13, -0.28 + c * 0.20, 0.92 + r * 0.24, 0.30, r === 1 ? C.cream : v);
      }
    }
    g.box(0.74, 0.20, 0.035, -0.08, 1.70, 0.365, v);
    g.box(0.12, 0.10, 0.02, 0.36, 1.22, 0.36, C.green);
    s.box(0.12, 0.30, 0.05, 0.36, 0.98, 0.35, C.ink);
    s.box(0.30, 0.15, 0.06, 0.30, 0.45, 0.35, C.ink);
    s.box(0.06, 0.55, 0.06, 0.30, 0.30, 0.34, C.metal);
    g.box(0.24, 0.04, 0.02, 0.30, 0.55, 0.39, v);
    // 取物口
    s.box(0.34, 0.18, 0.06, -0.16, 0.30, 0.35, 0x0b1014);
    addPool(P.group, v, 2.1, 0.02);
    return { pool: v };
  }

  function buildFoodStall(rec, P){
    const v = rec.variant.tint, s = P.solid, g = P.glow;
    // 车体
    s.box(1.72, 0.92, 0.82, 0, 0.52, 0, C.body);
    s.box(1.80, 0.08, 0.90, 0, 1.02, 0, C.wood2);
    s.box(1.30, 0.10, 0.55, 0, 1.08, 0, 0x2a2018);
    // 炉子与锅
    s.box(0.62, 0.16, 0.40, -0.26, 1.18, 0.02, C.ink);
    g.box(0.48, 0.06, 0.30, -0.26, 1.29, 0.02, rec.variant.key === 'coffee' ? 0xff9a4a : 0xff6b2a);
    s.cyl(0.17, 0.18, 0.30, 1.22, 0.05, 0x3a3f42);
    s.cyl(0.14, 0.04, 0.30, 1.32, 0.05, 0x1a1e20);
    // 烤串 / 煎饼 / 咖啡 / 海鲜 的区分
    if (rec.variant.key === 'skewer'){
      for (let i = 0; i < 6; i++) s.cyl(0.018, 0.42, -0.42 + i * 0.09, 1.34, -0.02, 0x8a5a32, 6, 0, Math.PI / 2, 0);
      for (let i = 0; i < 6; i++) s.box(0.05, 0.06, 0.06, -0.42 + i * 0.09, 1.36, 0.06, 0xc86a3a);
    } else if (rec.variant.key === 'pancake'){
      s.cyl(0.22, 0.03, -0.26, 1.34, 0.02, 0xd9a85a, 12);
      s.cyl(0.10, 0.04, -0.26, 1.37, 0.02, 0xffce6a, 10);
    } else if (rec.variant.key === 'coffee'){
      s.box(0.34, 0.26, 0.26, -0.26, 1.40, 0.02, C.metal);
      s.box(0.26, 0.10, 0.20, -0.26, 1.30, 0.10, 0x1b1d20);
      for (let i = 0; i < 3; i++) s.cyl(0.05, 0.12, 0.30 + i * 0.11, 1.18, 0.15, C.cream);
    } else {
      s.box(0.50, 0.10, 0.34, -0.26, 1.35, 0.02, 0x39454a);
      for (let i = 0; i < 4; i++) s.box(0.07, 0.05, 0.18, -0.42 + i * 0.10, 1.40, 0.02, 0xe8c8a8);
    }
    // 雨棚
    for (let i = 0; i < 5; i++){
      s.box(0.37, 0.06, 1.05, -0.74 + i * 0.37, 2.02, -0.04, i % 2 ? C.cream : v, 0, 0, 0.10);
    }
    s.box(1.86, 0.05, 0.06, 0, 1.96, 0.47, C.ink);
    s.cyl(0.035, 1.02, -0.84, 1.50, -0.34, C.metal);
    s.cyl(0.035, 1.02, 0.84, 1.50, -0.34, C.metal);
    // 招牌
    g.box(0.88, 0.18, 0.035, 0, 1.80, 0.44, v);
    s.box(0.94, 0.24, 0.05, 0, 1.80, 0.41, C.ink);
    // 轮子
    for (const dx of [-0.62, 0.62]){
      s.cyl(0.20, 0.08, dx, 0.22, 0.38, 0x15191c, 8, 0, 0, Math.PI / 2);
    }
    addPool(P.group, v, 2.8, 0.02);
    return { pool: v };
  }

  function buildTrash(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.29, 0.82, 0, 0.47, 0, 0x2c3b3e, 10);
    s.cyl(0.31, 0.06, 0, 0.90, 0, 0x1a2326, 10);
    s.cyl(0.26, 0.05, 0, 0.94, 0, 0x3d4a44, 10);
    s.box(0.10, 0.10, 0.02, 0, 0.98, 0.24, C.ink);
    g.box(0.34, 0.10, 0.02, 0, 0.58, 0.285, C.green);
    s.cyl(0.16, 0.20, 0.24, 1.02, 0.06, 0x1f2a26, 8, 0, 0.2, 0.5);
    s.box(0.06, 0.86, 0.06, 0.26, 0.44, 0.20, 0x39454a);
    s.cyl(0.24, 0.02, 0, 0.03, 0, 0x151a1c, 12);
    rec.parts.lid = null;
    addPool(P.group, C.green, 1.5, 0.02);
    return { pool: C.green };
  }

  function buildMailbox(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.54, 0.70, 0.44, 0, 0.66, 0, 0x2c4a63);
    s.sphere(0.27, 0, 1.01, 0, 0x2c4a63);
    s.box(0.44, 0.04, 0.02, 0, 0.88, 0.225, 0x0d1418);
    s.box(0.62, 0.05, 0.50, 0, 0.31, 0, 0x1a252c);
    s.box(0.06, 0.26, 0.06, -0.20, 0.15, 0, C.metal);
    s.box(0.06, 0.26, 0.06, 0.20, 0.15, 0, C.metal);
    g.box(0.20, 0.12, 0.02, 0, 0.72, 0.23, C.warm);
    g.box(0.44, 0.03, 0.02, 0, 1.06, 0.22, C.amber);
    s.box(0.30, 0.16, 0.03, 0, 0.52, 0.23, 0x10202a);
    addPool(P.group, C.amber, 1.5, 0.02);
    return { pool: C.amber };
  }

  function buildParcel(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(1.58, 1.96, 0.62, 0, 1.02, 0, 0x22313a);
    s.box(1.64, 0.10, 0.68, 0, 2.04, 0, C.ink);
    const doorCols = [0x2f444f, 0x344a55, 0x2a3d47, 0x38505a];
    for (let r = 0; r < 4; r++){
      for (let c = 0; c < 4; c++){
        const w = 0.31, h = 0.33;
        s.box(w, h, 0.04, -0.54 + c * 0.36, 0.42 + r * 0.40, 0.33, doorCols[(r + c) % 4]);
        s.box(0.20, 0.025, 0.02, -0.54 + c * 0.36, 0.29 + r * 0.40, 0.36, C.metal);
      }
    }
    glass.box(0.40, 0.24, 0.03, 0.36, 1.62, 0.34, C.glass);
    g.box(0.34, 0.16, 0.02, 0.36, 1.62, 0.37, C.cyan);
    /* 可弹开的小柜门（命中帧开，动画结束自己合上） */
    const door = new THREE.Group();
    door.position.set(0.23, 1.34, 0.355);
    const dk = new Kit();
    dk.box(0.26, 0.20, 0.03, 0.13, 0, 0, 0x2f444f);
    dk.box(0.06, 0.025, 0.02, 0.22, 0, 0.03, C.metal);
    const dm = kitMesh(dk, MAT.solid, 'parcelDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    for (let i = 0; i < 5; i++) s.box(0.06, 0.02, 0.02, -0.58 + i * 0.07, 1.84, 0.35, C.metal);
    addPool(P.group, C.cyan, 2.4, 0.02);
    return { pool: C.cyan };
  }

  function buildBike(rec, P){
    const s=P.solid,g=P.glow,v=rec.variant.tint;
    s.add(RoadModels.bicycle(v,record,s,.12,0),.12,0,0,1,1,1,0,0,0,0xffffff);
    // 车筐和座杆之间留出前轮的转向空间。
    s.box(.304,.019,.25,.12,.708,.525,0x475451);
    for(const k of [-1,1]){
      s.box(.306,.015,.017,.12,.905,.525+k*.123,0x475451);
      s.box(.017,.015,.259,.12+k*.146,.905,.525,0x475451);
      for(let j=-2;j<=2;j++){
        s.box(.009,.204,.008,.12+j*.072,.805,.525+k*.123,0x536160);
        s.box(.008,.204,.009,.12+k*.146,.805,.525+j*.054,0x536160);
      }
    }
    s.box(.056,.056,.124,.12,.745,.373,0x475451);
    g.box(.083,.045,.024,.12,.883,.667,C.warm);
    // 停车桩
    s.box(0.22, 0.72, 0.22, 0.62, 0.38, 0.04, 0x2a343a);
    g.box(0.14, 0.12, 0.02, 0.62, 0.58, 0.16, C.acid);
    s.box(0.06, 0.36, 0.04, 0.44, 0.42, 0.04, C.metal);
    addPool(P.group, v, 2.2, 0.02);
    return { pool: v };
  }

  function buildHydrant(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.13, 0.52, 0, 0.34, 0, C.deep, 10);
    s.cyl(0.19, 0.08, 0, 0.08, 0, 0x7a2a20, 10);
    s.sphere(0.15, 0, 0.64, 0, C.deep);
    s.cyl(0.07, 0.09, 0, 0.72, 0, 0x6a241c, 8);
    s.cyl(0.06, 0.28, 0, 0.44, 0, C.deep, 8, 0, 0, Math.PI / 2);
    s.cyl(0.09, 0.04, -0.17, 0.44, 0, 0x8a3a2c, 8, 0, 0, Math.PI / 2);
    s.cyl(0.09, 0.04, 0.17, 0.44, 0, 0x8a3a2c, 8, 0, 0, Math.PI / 2);
    g.box(0.10, 0.05, 0.02, 0, 0.52, 0.14, C.warm);
    // 水柱（默认隐藏）
    const jet = new THREE.Group();
    jet.position.set(0.0, 0.55, 0.18);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, 1.1, 8, 1, true), new THREE.MeshBasicMaterial({
      color: 0xbfe8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    }));
    mesh.position.y = 0.55;
    mesh.rotation.x = 0.32;
    jet.add(mesh);
    jet.visible = false;
    P.group.add(jet);
    rec.parts.jet = jet;
    // 积水
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({
      color: 0x2a5a72, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false
    }));
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.y = 0.035;
    puddle.visible = false;
    P.group.add(puddle);
    rec.parts.puddle = puddle;
    addPool(P.group, C.cyan, 1.8, 0.02);
    return { pool: C.cyan };
  }

  function buildCone(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.34, 0.05, 0.34, 0, 0.03, 0, 0x2a2018);
    s.cone(0.17, 0.62, 0, 0.36, 0, 0xd9742a);
    s.cyl(0.115, 0.09, 0, 0.42, 0, C.cream, 10);
    g.box(0.05, 0.05, 0.02, 0, 0.20, 0.15, C.amber);
    addPool(P.group, C.amber, 1.2, 0.02);
    return { pool: C.amber };
  }

  function buildPhone(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.94, 0.12, 0.94, 0, 0.06, 0, 0x20282d);
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.42, 0.42]){
      s.box(0.08, 2.18, 0.08, dx, 1.18, dz, 0x2c3a42);
    }
    s.box(1.00, 0.12, 1.00, 0, 2.28, 0, 0x20282d);
    s.box(0.98, 0.20, 0.06, 0, 2.40, 0.46, 0x2c3a42);
    g.box(0.80, 0.12, 0.02, 0, 2.40, 0.50, C.warm);
    glass.box(0.76, 1.90, 0.03, 0, 1.20, 0.44, 0xcfe8f0);
    glass.box(0.76, 1.90, 0.03, 0, 1.20, -0.44, 0xcfe8f0);
    glass.box(0.03, 1.90, 0.80, 0.44, 1.20, 0, 0xcfe8f0);
    // 话机
    s.box(0.28, 0.46, 0.20, -0.18, 1.28, -0.28, 0x1a2226);
    s.box(0.16, 0.30, 0.06, -0.18, 1.30, -0.16, C.ink);
    s.box(0.22, 0.06, 0.06, -0.18, 1.50, -0.28, 0x9aa4a8);
    g.box(0.12, 0.06, 0.02, 0.12, 1.62, -0.30, C.cyan);
    s.box(0.30, 0.06, 0.30, 0.10, 0.96, -0.20, 0x2a343a);
    s.box(0.04, 0.86, 0.04, 0.10, 0.53, -0.20, C.metal);
    addPool(P.group, C.warm, 2.2, 0.02);
    return { pool: C.warm };
  }

  function buildATM(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.86, 1.78, 0.68, 0, 0.92, 0, 0x22323c);
    s.box(0.92, 0.10, 0.74, 0, 1.84, 0, C.ink);
    s.box(0.90, 0.30, 0.04, 0, 1.62, 0.35, 0x2f4652);
    g.box(0.50, 0.18, 0.02, 0, 1.62, 0.38, C.cyan);
    glass.box(0.56, 0.26, 0.02, 0, 1.62, 0.375, C.glass);
    s.box(0.46, 0.28, 0.05, 0, 1.22, 0.35, 0x182228);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++){
      s.box(0.07, 0.05, 0.02, -0.12 + c * 0.12, 1.14 + r * 0.09, 0.38, 0x5a6a70);
    }
    s.box(0.34, 0.05, 0.03, -0.12, 1.10, 0.39, C.green);
    s.box(0.44, 0.05, 0.10, 0, 0.72, 0.38, 0x10181c);
    g.box(0.36, 0.03, 0.02, 0, 0.72, 0.40, C.green);
    s.box(0.10, 0.10, 0.04, 0.30, 0.42, 0.36, C.metal);
    g.box(0.06, 0.40, 0.02, 0.42, 1.30, 0.34, C.amber);
    addPool(P.group, C.cyan, 2.2, 0.02);
    return { pool: C.cyan };
  }

  function buildPiano(rec, P){
    const s = P.solid, g = P.glow;
    s.box(1.36, 0.78, 0.58, 0, 0.80, -0.10, C.wood);
    s.box(1.44, 0.08, 0.64, 0, 1.22, -0.10, C.wood2);
    s.box(1.30, 0.16, 0.30, 0, 1.06, 0.26, 0x1a1210);
    for (let i = 0; i < 12; i++){
      s.box(0.085, 0.03, 0.22, -0.50 + i * 0.091, 1.05, 0.26, C.cream);
    }
    for (let i = 0; i < 8; i++){
      if (i % 7 === 2 || i % 7 === 6) continue;
      s.box(0.045, 0.05, 0.14, -0.45 + i * 0.11, 1.09, 0.24, 0x0e0c0b);
    }
    s.box(1.40, 0.06, 0.20, 0, 1.34, -0.30, C.wood2);
    s.box(0.06, 0.42, 0.06, -0.58, 0.30, 0.30, C.wood);
    s.box(0.06, 0.42, 0.06, 0.58, 0.30, 0.30, C.wood);
    s.box(0.06, 0.70, 0.50, -0.58, 0.48, -0.28, C.wood);
    s.box(0.06, 0.70, 0.50, 0.58, 0.48, -0.28, C.wood);
    g.box(1.12, 0.06, 0.02, 0, 1.30, 0.22, C.warm);
    g.box(0.50, 0.10, 0.02, 0, 1.44, -0.18, C.amber);
    s.box(0.08, 0.20, 0.08, 0.46, 1.36, -0.10, 0xb08a4a);
    g.sphere(0.05, 0.46, 1.50, -0.10, 0xffe6ae);
    addPool(P.group, C.warm, 2.6, 0.02);
    return { pool: C.warm };
  }

  function buildNewsstand(rec, P){
    const s = P.solid, g = P.glow;
    s.box(1.90, 1.90, 0.86, 0, 0.98, 0, 0x2b302f);
    s.box(1.96, 0.10, 0.92, 0, 1.98, 0, 0x1a1f1f);
    for (let i = 0; i < 4; i++) s.box(0.42, 0.06, 0.30, -0.66 + i * 0.44, 1.84, 0.50, i % 2 ? C.cream : 0xd9742a, 0, 0, 0.08);
    for (let r = 0; r < 3; r++){
      for (let c = 0; c < 4; c++){
        s.box(0.34, 0.34, 0.04, -0.66 + c * 0.44, 0.60 + r * 0.38, 0.45, 0x3c4744);
        s.plane(0.26, 0.28, -0.66 + c * 0.44, 0.60 + r * 0.38, 0.475, (r + c) % 3 === 0 ? 0xe8dfc8 : 0xc8b48a);
      }
    }
    g.box(1.30, 0.16, 0.03, 0, 1.52, 0.46, C.amber);
    g.box(0.10, 0.42, 0.02, -0.90, 1.20, 0.45, C.warm);
    s.box(1.96, 0.06, 0.10, 0, 2.06, 0.48, 0x1a1f1f);
    for (let i = 0; i < 6; i++) g.sphere(0.035, -0.78 + i * 0.31, 2.02, 0.51, 0xffce8a);
    addPool(P.group, C.amber, 3.0, 0.02);
    return { pool: C.amber };
  }

  function buildManhole(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.52, 0.06, 0, 0.03, 0, 0x262c2e, 16);
    const cover = new THREE.Group();
    const ck = new Kit();
    ck.cyl(0.42, 0.05, 0, 0, 0, 0x3a4245, 16);
    for (let i = 0; i < 5; i++) ck.box(0.36, 0.015, 0.03, 0, 0.03, -0.18 + i * 0.09, 0x1c2224);
    const cm = kitMesh(ck, MAT.solid, 'cover');
    if (cm) cover.add(cm);
    cover.position.set(0, 0.07, 0);
    P.group.add(cover);
    rec.parts.cover = cover;
    const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.52, 20), new THREE.MeshBasicMaterial({
      color: 0x7dffb0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    }));
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.08;
    P.group.add(glowRing);
    rec.parts.ring = glowRing;
    g.box(0.06, 0.03, 0.02, 0, 0.08, 0.50, C.green);
    addPool(P.group, C.green, 1.6, 0.02);
    return { pool: C.green };
  }

  function buildBarrier(rec, P){
    const s = P.solid, g = P.glow;
    const v = 0xd9742a;
    for (const dx of [-0.62, 0.62]){
      s.box(0.08, 0.90, 0.08, dx, 0.45, 0, 0x3a4448);
      s.box(0.36, 0.06, 0.10, dx, 0.04, 0, 0x222a2e);
    }
    for (let i = 0; i < 4; i++) s.box(0.34, 0.20, 0.07, -0.51 + i * 0.34, 0.76, 0, i % 2 ? C.cream : v);
    s.box(1.40, 0.05, 0.09, 0, 0.60, 0, 0x3a4448);
    g.box(0.10, 0.10, 0.02, 0.62, 0.94, 0.06, C.amber);
    g.box(0.04, 0.04, 0.02, -0.62, 0.94, 0.06, C.red);
    addPool(P.group, v, 1.8, 0.02);
    return { pool: v };
  }
  function buildShopCounter(rec,P){
    const s=P.solid,v=rec.variant.tint,wood=0x935635,porcelain=0xfff2d6;
    s.box(1.72,.88,.68,0,.44,0,wood);
    for(let i=-4;i<=4;i++)s.box(.16,.68,.04,i*.18,.46,.35,v);
    s.box(1.85,.08,.8,0,.92,0,0x402e28);
    if(rec.variant.key==='bao'){
      for(const x of [-.51,0,.51]){
        const n=x===0?1:2;
        for(let i=0;i<n;i++){
          s.cyl(.227,.14,x,1.03+i*.14,0,0xe6ae64,16);
          s.cyl(.236,.022,x,1.09+i*.14,0,wood,16);
        }
        for(const [dx,dz] of [[-.09,.06],[.09,.06],[0,-.095]]){
          s.sphere(.082,x+dx,.99+n*.14,dz,porcelain);
          s.cone(.043,.05,x+dx,1.075+n*.14,dz,porcelain);
        }
      }
    }else if(rec.variant.key==='tea'){
      s.box(1.34,.055,.56,0,.99,0,0xb87742);
      s.sphere(.16,-.33,1.15,0,0x9b4933);
      s.cyl(.115,.04,-.33,1.29,0,wood,12);
      s.sphere(.036,-.33,1.33,0,wood);
      s.cyl(.047,.23,-.13,1.19,0,0x9b4933,8,0,0,-1);
      s.ring(.102,-.51,1.16,0,wood,0,Math.PI/2);
      for(const x of [.12,.33,.54])for(const z of [-.12,.12]){
        s.cyl(.072,.078,x,1.055,z,porcelain,12);
        s.cyl(.061,.006,x,1.095,z,0xb06328,12);
      }
    }else{
      for(const x of [-.52,0,.52]){
        s.cyl(.19,.13,x,1.03,0,v,14);
        s.sphere(.17,x,1.11,0,0xe8faff);
        for(let i=0;i<7;i++)s.sphere(.031,x+.09*Math.cos(i),1.26,.09*Math.sin(i),0x902c43);
        s.cyl(.014,.29,x+.13,1.32,0,0xed8298,6,0,0,-.36);
      }
      P.glass.box(1.78,.47,.025,0,1.2,.34,0xbdedfa);
    }
    P.glow.box(1.62,.032,.02,0,.84,.38,v);
    addPool(P.group,v,1.7,.02);
  }

  function buildCoffeeCounter(rec, P){
    if(rec.variant.effect)return buildShopCounter(rec,P);
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(1.28, 0.92, 0.62, 0, 0.48, 0, C.wood2);
    s.box(1.22, 0.62, 0.04, 0, 0.46, 0.33, 0x3a281c);
    s.box(1.44, 0.06, 0.76, 0, 0.99, 0.02, 0x2a2018);
    /* 两把高脚凳：让它在 390 竖屏里也读成“咖啡吧台”，不是售货机 */
    for (const dx of [-0.38, 0.38]){
      s.cyl(0.15, 0.05, dx, 0.34, 0.62, 0x2a2018, 10);
      s.cyl(0.045, 0.30, dx, 0.17, 0.62, 0x5a4a3a, 8);
      s.cyl(0.13, 0.04, dx, 0.05, 0.62, 0x1a1512, 10);
    }
    s.box(0.52, 0.42, 0.40, -0.28, 1.20, -0.02, C.metal);
    s.box(0.42, 0.10, 0.32, -0.28, 1.42, -0.02, 0x2c363c);
    g.box(0.30, 0.06, 0.02, -0.28, 1.36, 0.18, C.warm);
    s.cyl(0.04, 0.16, -0.10, 1.14, 0.18, C.metal);
    s.box(0.12, 0.06, 0.10, -0.10, 1.05, 0.18, 0x1a1e20);
    for (let i = 0; i < 3; i++) s.cyl(0.05, 0.13, 0.18 + i * 0.12, 1.06, 0.10, C.cream);
    s.box(0.30, 0.06, 0.30, 0.34, 1.00, -0.10, 0x2a3a40);
    g.box(1.10, 0.05, 0.03, 0, 1.02, 0.34, C.warm);
    glass.box(0.50, 0.30, 0.03, -0.28, 1.20, 0.19, 0xcfe8f0);
    /* 后吧台 + 菜单灯箱 + 甜点柜：390 宽下也能一眼认出是咖啡柜台 */
    s.box(0.05, 0.72, 0.05, -0.54, 1.33, -0.20, C.wood);
    s.box(0.05, 0.72, 0.05, 0.54, 1.33, -0.20, C.wood);
    s.box(1.16, 0.05, 0.26, 0, 1.69, -0.20, C.wood2);
    g.box(0.96, 0.24, 0.02, 0, 1.82, -0.07, C.warm);
    s.box(1.00, 0.30, 0.04, 0, 1.82, -0.09, 0x241a12);
    for (let i = 0; i < 3; i++) s.cyl(0.045, 0.10, -0.30 + i * 0.12, 1.77, -0.18, C.cream);
    s.box(0.40, 0.12, 0.34, 0.32, 1.03, 0.12, 0x2a3032);
    glass.box(0.42, 0.28, 0.36, 0.32, 1.22, 0.12, 0xcfe8f0);
    s.box(0.10, 0.06, 0.10, 0.25, 1.12, 0.14, C.amber);
    s.box(0.10, 0.05, 0.10, 0.39, 1.11, 0.14, 0xd8b48a);
    addPool(P.group, C.warm, 2.2, 0.02);
    return { pool: C.warm };
  }
  function buildNewsRack(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.78, 1.10, 0.30, 0, 0.62, 0, 0x3a4042);
    for (let r = 0; r < 3; r++){
      s.box(0.72, 0.04, 0.28, 0, 0.38 + r * 0.30, 0.02, 0x2a3032);
      for (let c = 0; c < 2; c++) s.plane(0.28, 0.24, -0.18 + c * 0.36, 0.54 + r * 0.30, 0.16, c ? 0xd8c8a8 : 0xe8dfc8, 0, -0.22);
    }
    g.box(0.60, 0.10, 0.02, 0, 1.10, 0.16, C.amber);
    s.box(0.82, 0.05, 0.34, 0, 1.18, 0, 0x22282a);
    addPool(P.group, C.amber, 1.6, 0.02);
    return { pool: C.amber };
  }
  function buildPowerBank(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.66, 1.46, 0.34, 0, 0.76, 0, 0x25313a);
    s.box(0.70, 0.08, 0.38, 0, 1.52, 0, C.ink);
    for (let r = 0; r < 4; r++){
      s.box(0.46, 0.08, 0.05, 0, 0.42 + r * 0.22, 0.18, 0x11181c);
      g.box(0.10, 0.03, 0.02, -0.14, 0.42 + r * 0.22, 0.21, C.green);
    }
    g.box(0.40, 0.16, 0.02, 0, 1.22, 0.18, C.cyan);
    s.box(0.46, 0.20, 0.06, 0, 1.22, 0.15, 0x101a20);
    const door = new THREE.Group();
    door.position.set(-0.28, 0.30, 0.195);
    const dk = new Kit();
    dk.box(0.56, 0.34, 0.025, 0.28, 0, 0, 0x1a252c);
    dk.box(0.10, 0.03, 0.02, 0.48, 0, 0.02, C.green);
    const dm = kitMesh(dk, MAT.solid, 'bankDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    addPool(P.group, C.cyan, 1.6, 0.02);
    return { pool: C.cyan };
  }
  function buildDoorButton(rec, P){
    const s = P.solid, g = P.glow;
    if(rec.mounted){
      // 嵌在靠门把手一侧的门框内，盖板不伸到开口中间。
      s.box(.098,.194,.036,0,1.12,0,C.ink);
      s.box(.078,.095,.016,0,1.108,.019,0x24323b);
      g.cyl(.027,.009,0,1.108,.03,C.green,12,0,Math.PI/2,0);
      g.box(.043,.008,.005,0,1.185,.021,C.warm);
      return;
    }
    s.box(0.24, 0.34, 0.07, 0, 1.25, 0, 0x2e3a42);
    s.box(0.16, 0.16, 0.03, 0, 1.25, 0.045, 0x151d22);
    g.cyl(0.055, 0.035, 0, 1.25, 0.075, C.green, 12, 0, Math.PI / 2, 0);
    g.box(0.10, 0.03, 0.02, 0, 1.37, 0.05, C.warm);
    /* 不是每个门边都有可贴的墙：加一根细立柱，按钮不会悬空 */
    s.box(0.07, 1.12, 0.07, 0, 0.56, -0.01, 0x1a2226);
    s.cyl(0.14, 0.05, 0, 0.025, -0.01, 0x2a3034, 10);
  }
  function buildFireCabinet(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.78, 1.02, 0.32, 0, 0.54, 0, 0xa83b2c);
    s.box(0.82, 0.06, 0.36, 0, 1.07, 0, 0x7a2a20);
    s.cyl(0.10, 0.52, -0.16, 0.55, 0.02, 0xd94a3a, 10);
    s.cyl(0.05, 0.12, -0.16, 0.86, 0.02, 0x2a3032, 8);
    s.box(0.22, 0.06, 0.16, -0.16, 0.30, 0.02, 0x2a3032);
    g.box(0.20, 0.08, 0.02, 0, 1.02, 0.19, C.cream);
    s.box(0.04, 0.18, 0.04, 0.30, 0.62, 0.18, C.metal);
    g.box(0.46, 0.04, 0.02, 0, 0.16, 0.19, C.red);
    /* 玻璃门：左侧合页，命中后弹开 */
    const door = new THREE.Group();
    door.position.set(-0.39, 0.56, 0.17);
    const dk = new Kit();
    dk.box(0.72, 0.84, 0.03, 0.36, 0.02, 0, 0xcfe8f0);
    dk.box(0.04, 0.84, 0.04, 0.02, 0.02, 0, C.cream);
    dk.box(0.04, 0.84, 0.04, 0.70, 0.02, 0, C.cream);
    dk.box(0.72, 0.04, 0.04, 0.36, 0.42, 0, C.cream);
    dk.box(0.72, 0.04, 0.04, 0.36, -0.38, 0, C.cream);
    dk.box(0.06, 0.16, 0.04, 0.60, 0.04, 0.04, C.metal);
    const dm = kitMesh(dk, MAT.glass, 'fireDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    addPool(P.group, C.red, 1.8, 0.02);
    return { pool: C.red };
  }
  function buildElevatorButton(rec, P){
    if(rec.form==='gallery'){
      P.glow.box(.067,.205,.037,0,1.435,0,0xffda8e);
      return;
    }
    const s = P.solid, g = P.glow;
    if(rec.mounted){
      // CI3 已把召唤面板装在门套上。这里只点亮原有两枚按键。
      for(const dy of [-1,1])g.box(.034,.032,.003,0,.879+dy*.05,.002,C.warm);
      return;
    }
    s.box(0.20, 0.42, 0.07, 0, 1.30, 0, 0x2e3a42);
    s.box(0.12, 0.10, 0.04, 0, 1.38, 0.05, 0x151d22);
    s.box(0.12, 0.10, 0.04, 0, 1.22, 0.05, 0x151d22);
    g.box(0.10, 0.045, 0.02, 0, 1.40, 0.08, C.amber);
    g.box(0.10, 0.045, 0.02, 0, 1.22, 0.08, C.warm);
    g.box(0.05, 0.05, 0.02, 0, 1.30, 0.08, C.green);
    s.box(0.06, 1.20, 0.06, 0, 0.60, -0.01, 0x1a2226);
    s.cyl(0.13, 0.05, 0, 0.025, -0.01, 0x2a3034, 10);
  }
  function buildPlantPot(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.26, 0.40, 0, 0.22, 0, 0x8a5a3a, 10);
    s.cyl(0.29, 0.06, 0, 0.44, 0, 0xa8764e, 10);
    s.cyl(0.23, 0.04, 0, 0.46, 0, 0x3a2a1e, 10);
    s.cyl(0.04, 0.42, 0, 0.66, 0, 0x5a4030, 6);
    for (let i = 0; i < 7; i++){
      const a = i / 7 * Math.PI * 2;
      s.cone(0.13, 0.44, Math.cos(a) * 0.16, 0.90 + (i % 2) * 0.10, Math.sin(a) * 0.16, i % 2 ? 0x4a7a4a : 0x5a8a52, a, 0, 0.8);
    }
    if(rec.variant.key==='rose'||rec.variant.key==='daisy'){
      for(let i=0;i<5;i++){
        const x=.18*Math.cos(i*1.257),z=.18*Math.sin(i*1.257),y=1.1+.08*(i%2);
        s.cyl(.014,.36,x,y-.18,z,0x448449,5);
        for(let j=0;j<6;j++)s.sphere(.044,x+.063*Math.cos(j*1.047),y,z+.063*Math.sin(j*1.047),rec.variant.tint);
        g.sphere(.046,x,y+.026,z,0xffae36);
      }
    }else g.sphere(0.05, 0, 1.14, 0, 0x9cffb0);
    addPool(P.group, 0x7fd6a8, 1.4, 0.02);
    return { pool: 0x7fd6a8 };
  }
  function buildDeskBell(rec, P){
    const s = P.solid, g = P.glow;
    /* 落地小台座，保证从站立视角也看得见；不是悬空的小点 */
    s.cyl(0.24, 0.05, 0, 0.025, 0, 0x2a2018, 14);
    s.cyl(0.13, 0.34, 0, 0.22, 0, 0x3a2a1e, 10);
    s.cyl(0.21, 0.04, 0, 0.41, 0, 0x2a2018, 14);
    s.sphere(0.17, 0, 0.50, 0, 0xc8a040);
    s.cyl(0.045, 0.09, 0, 0.65, 0, 0x8a6a20, 8);
    g.ring(0.13, 0, 0.51, 0, 0xffd27a, 0, Math.PI / 2, 0);
  }
  function buildDrawerUnit(rec, P){
    const s = P.solid;
    s.box(0.78, 0.92, 0.50, 0, 0.48, 0, 0x3a4042);
    s.box(0.82, 0.05, 0.54, 0, 0.95, 0, 0x2a3032);
    s.box(0.06, 0.92, 0.06, -0.40, 0.48, -0.20, C.metal);
    s.box(0.06, 0.92, 0.06, 0.40, 0.48, -0.20, C.metal);
    /* 三层抽屉做成独立子件：命中后整组滑出 */
    const drawer = new THREE.Group();
    const dk = new Kit(), dg = new Kit();
    for (let i = 0; i < 3; i++){
      dk.box(0.66, 0.22, 0.04, 0, 0.28 + i * 0.26, 0.26, i === 1 ? 0x4a5254 : 0x424a4c);
      dk.box(0.20, 0.035, 0.03, 0, 0.28 + i * 0.26, 0.30, C.metal);
      dg.box(0.06, 0.02, 0.02, 0.24, 0.34 + i * 0.26, 0.29, C.amber);
    }
    const dm = kitMesh(dk, MAT.solid, 'drawers');
    if (dm) drawer.add(dm);
    const dgm = kitMesh(dg, MAT.glow, 'drawerGlow');
    if (dgm) drawer.add(dgm);
    P.group.add(drawer);
    rec.parts.drawer = drawer;
    addPool(P.group, C.amber, 1.6, 0.02);
    return { pool: C.amber };
  }
  function buildWaterDispenser(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.50, 1.02, 0.48, 0, 0.53, 0, 0xdfe4e2);
    s.box(0.54, 0.06, 0.52, 0, 1.06, 0, 0xb8c0bc);
    glass.cyl(0.20, 0.44, 0, 1.28, 0, 0x8fd6e8, 12);
    s.cyl(0.06, 0.08, 0, 1.52, 0, 0x4a6a78, 8);
    s.box(0.20, 0.14, 0.06, 0, 0.86, 0.26, 0x2a3438);
    s.box(0.06, 0.10, 0.04, -0.05, 0.74, 0.28, C.red);
    s.box(0.06, 0.10, 0.04, 0.05, 0.74, 0.28, 0x3a7ac8);
    g.box(0.10, 0.04, 0.02, 0, 0.94, 0.30, C.green);
    s.box(0.30, 0.03, 0.22, 0, 0.62, 0.30, 0x9aa4a8);
    addPool(P.group, 0x7fd6ff, 1.6, 0.02);
    return { pool: 0x7fd6ff };
  }
  function buildVendingIndoor(rec, P){
    const v = rec.variant.tint, s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.80, 1.62, 0.58, 0, 0.83, 0, 0x22323c);
    s.box(0.84, 0.08, 0.62, 0, 1.66, 0, C.ink);
    glass.box(0.56, 0.80, 0.03, -0.06, 1.06, 0.305, C.glass);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
      s.cyl(0.04, 0.11, -0.22 + c * 0.16, 0.84 + r * 0.21, 0.27, r === 1 ? C.cream : v);
    g.box(0.62, 0.16, 0.03, -0.06, 1.50, 0.31, v);
    s.box(0.10, 0.24, 0.04, 0.30, 1.10, 0.30, 0x101a20);
    g.box(0.05, 0.05, 0.02, 0.30, 1.18, 0.33, C.green);
    s.box(0.28, 0.14, 0.04, 0.24, 0.34, 0.29, 0x0b1014);
    addPool(P.group, v, 1.9, 0.02);
    return { pool: v };
  }

  function buildActivity(rec,P){
    if(rec.form==='gallery')return PlanningFit.device(rec,P);
    const s=P.solid,g=P.glow,{model,tint:v}=rec.variant;
    if(model==='scope'&&rec.form==='binocular'){
      const color=c=>parseInt(c.slice(1),16);
      observationBinoculars({
        d:(c,x,y,z,r,h,n)=>s.cyl(r,h,x,y,z,color(c),n),
        b:(c,x,y,z,w,h,d)=>s.box(w,h,d,x,y,z,color(c)),
        tube(c,[x,y,z],[u,v,w],r,n){
          const dx=u-x,dy=v-y,dz=w-z;
          s.cyl(r,Math.hypot(dx,dy,dz),(u+x)/2,(v+y)/2,(w+z)/2,color(c),n,
            Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));
        }
      });
      return;
    }
    // 电视塔靠窗的茶炉和托车仍是同一件可撞翻的 brew 街具。
    if(model==='pot'&&rec.form==='teaCart'){
      const oak=0xa8683e,brass=0xdeac67,ink=0x193b40,china=0xfff1d8,jade=0x489088;
      for(const x of [-.332,.332])for(const z of [-.268,.268]){
        s.cyl(.056,.038,x,.056,z,ink,10,0,Math.PI/2);
        s.cyl(.018,.72,x,.423,z,brass);
      }
      for(const y of [.162,.49,.78]){
        s.box(.78,.051,.67,0,y,0,oak);
        s.box(.786,.012,.676,0,y-.007,0,brass);
      }
      for(let i=-1;i<=1;i++){
        const x=i*.222;
        s.cyl(.091,.206,x,.291,.119,[jade,china,ink][i+1]);
        s.cyl(.095,.029,x,.409,.119,brass);
        s.box(.063,.09,.01,x,.3,.21,china);
        for(let j=0;j<3;j++)s.cyl(.095,.026,x,.532+j*.033,.114,china);
      }
      s.box(.8,.034,.69,0,.821,0,ink);
      s.cyl(.16,.035,-.107,.855,0,brass);
      g.cyl(.142,.01,-.107,.875,0,0xff9336);
      s.ring(.136,-.107,1.049,0,oak);
      s.cyl(.104,.055,-.107,.904,0,jade);
      s.sphere(.131,-.107,.991,0,jade);
      s.cyl(.11,.032,-.107,1.072,0,brass);
      s.sphere(.031,-.107,1.119,0,ink);
      s.cyl(.037,.18,-.264,1.013,0,jade,10,0,0,.98);
      s.cyl(.04,.013,-.339,1.064,0,brass,10,0,0,.98);
      for(const z of [-.145,0,.145]){
        s.cyl(.072,.018,.225,.847,z,oak);
        s.cyl(.056,.069,.225,.891,z,china);
        s.cyl(.046,.007,.225,.925,z,0xad5628);
      }
      return;
    }
    if(model==='books'||model==='records'||model==='turntable'){
      const source=ReadingRoomModels.cabinet(rec.variant);
      P.pivot.add(modelMesh(source));
      captureModel(s,source,_m4.identity());
      if(model==='turntable'&&rec.variant.key!=='record'){
        // 原唱臂占用区带一个绕 Y 轴的旋转，单独保留这枚接触代理。
        capture(s,_m4.makeRotationY(.4).scale(_s.set(.045,.045,.32)).setPosition(.158,1.026,0));
      }
      return;
    }
    const dark=0x293946,cream=0xfff0ce,wood=0xa36b48,metal=0xaabfc8;
    const box=(...args)=>s.box(...args),disc=(r,h,x,y,z,c)=>s.cyl(r,h,x,y,z,c,12);
    box(.72,.12,.61,0,.08,0,dark);
    box(.68,.64,.56,0,.44,0,['garden','flowers','steam'].includes(model)?wood:dark);
    box(.61,.52,.04,0,.44,.285,v);
    box(.8,.075,.69,0,.8,0,cream);
    g.box(.31,.033,.022,0,.65,.315,cream);
    switch(model){
      case 'sack':
        for(const x of [-.176,.176]){
          s.sphere(.18,x,1,0,0xdba96e);disc(.138,.145,x,1.13,0,0xdba96e);
          disc(.15,.025,x,1.2,0,wood);s.sphere(.128,x,1.18,0,cream);
        }
        break;
      case 'mill':
        disc(.21,.31,0,1,0,v);disc(.24,.055,0,1.17,0,dark);
        s.cone(.17,.23,0,1.3,0,metal,0,0,Math.PI);
        box(.2,.035,.04,.23,1.18,0,metal);disc(.035,.14,.32,1.25,0,wood);break;
      case 'steam':
        for(let i=0;i<3;i++){disc(.283,.107,0,.895+i*.114,0,wood);disc(.29,.025,0,.94+i*.114,0,v);}
        for(const x of [-.1,.1])for(const z of [-.1,.1])s.sphere(.092,x,1.21,z,cream);
        break;
      case 'flowers':case 'garden':
        for(const x of [-.22,0,.22]){
          disc(.096,.15,x,.915,0,model==='flowers'?cream:wood);
          for(const dx of [-.058,.049]){
            const h=dx<0?.24:.34;
            disc(.012,h,x+dx,.99+h/2,0,0x308445);
            s.sphere(.071,x+dx,.99+h,0,dx<0?v:0xffc23f);
            s.sphere(.048,x+dx*.6,1.09,.035,0x659849);
          }
        }break;
      case 'bottles':
        for(const [i,x] of [-.23,0,.23].entries()){
          disc(.084,.29,x,.99,0,[v,0xeaa61e,0x59be87][i]);disc(.047,.16,x,1.19,0,cream);
          disc(.089,.087,x,1,0,cream);disc(.052,.047,x,1.28,0,dark);
        }break;
      case 'pot':
        disc(.238,.06,0,.88,0,dark);disc(.215,.198,0,1.006,0,v);
        disc(.226,.038,0,1.125,0,metal);s.sphere(.048,0,1.17,0,dark);
        for(const x of [-.26,.26])box(.12,.043,.06,x,1.06,0,dark);
        break;
      case 'press':
        box(.56,.052,.45,0,.87,0,metal);box(.12,.47,.19,-.2,1.11,-.1,v);
        box(.44,.117,.24,-.035,1.3,-.04,v);disc(.042,.185,.114,1.16,0,metal);
        disc(.081,.037,.114,1.06,0,dark);box(.33,.018,.27,.083,.92,.036,cream);break;
      case 'printer':case 'oven':
        box(.65,.411,.52,0,1.05,0,metal);box(.58,.25,.04,0,1.03,.26,dark);
        if(model==='printer'){
          box(.37,.031,.23,0,1,.315,cream);box(.42,.19,.032,0,1.32,-.165,cream);
        }else{
          g.box(.48,.13,.02,0,1.035,.29,v);box(.45,.032,.06,0,1.207,.29,dark);
        }
        g.box(.095,.044,.04,.215,1.21,.26,v);break;
      case 'fan':case 'projector':
        box(.63,.48,.35,0,1.083,0,v);
        for(const x of model==='fan'?[0]:[-.17,.17]){
          const r=model==='fan'?.21:.14,y=model==='fan'?1.08:1.33;
          s.cyl(r,.088,x,y,.195,dark,14,0,Math.PI/2);
          for(let i=0;i<3;i++)box(r*1.55,.032,.024,x,y,.248,metal,0,0,i*Math.PI/3);
        }
        if(model==='projector')g.sphere(.096,0,1.02,.192,cream);
        break;
      case 'chalk':
        box(.57,.09,.35,0,.88,0,wood);
        for(let i=-2;i<=2;i++)box(.058,.058,.29,i*.1,.95,0,[cream,0xf5c668,v][(i+2)%3]);
        break;
      case 'bell':
        disc(.24,.09,0,.88,0,dark);s.sphere(.19,0,.99,0,v);disc(.05,.09,0,1.19,0,metal);break;
      case 'clay':
        disc(.22,.06,0,.87,0,wood);s.sphere(.2,0,1.07,0,v);
        disc(.11,.14,0,1.25,0,v);disc(.15,.04,0,1.32,0,cream);break;
      case 'blocks':
        for(let i=-1;i<=1;i++)box(.19,.2,.19,i*.21,.94,0,[v,0x4087ac,0xcc6641][i+1]);
        box(.2,.2,.2,0,1.14,0,0x76bb7e);s.cone(.15,.23,0,1.35,0,v);break;
      case 'frame':
        box(.12,.61,.12,0,1.13,-.08,wood);box(.64,.49,.08,0,1.18,0,wood);
        box(.57,.42,.035,0,1.18,.05,cream);box(.51,.18,.035,0,1.11,.08,v);
        s.sphere(.066,.13,1.29,.075,0xf69042);break;
      case 'fossil':
        box(.62,.08,.4,0,.89,0,v);box(.41,.08,.09,0,1,0,cream);
        for(const x of [-.21,.21])for(const z of [-.06,.06])s.sphere(.085,x,1,z,cream);
        break;
      case 'gauze':
        for(const x of [-.17,.17]){
          disc(.137,.31,x,1,0,cream);disc(.055,.012,x,1.16,0,wood);
          disc(.14,.085,x,1,0,v);
        }
        break;
      case 'tray':
        for(let i=0;i<4;i++)box(.61,.05,.41,i%2*.05,.87+i*.065,0,i%2?metal:v);
        disc(.094,.16,-.14,1.18,0,cream);break;
      case 'ship':
        box(.56,.115,.185,0,.93,0,wood);disc(.014,.48,-.01,1.19,0,dark);
        s.cone(.17,.33,.05,1.231,0,cream);P.glass.box(.715,.64,.47,0,1.16,0,0xaadcec);break;
      case 'scope':
        disc(.22,.055,0,.87,0,dark);disc(.041,.38,0,1.06,0,metal);
        s.cyl(.089,.475,0,1.28,0,v,10,0,1.16);s.cyl(.064,.093,0,1.163,-.245,dark,10,0,1.16);break;
      case 'scale':
        box(.57,.18,.47,0,.932,0,v);disc(.248,.038,0,1.05,0,metal);
        box(.25,.11,.03,0,.942,.247,dark);g.box(.17,.046,.017,0,.942,.268,cream);break;
      case 'screen':
        box(.55,.421,.121,0,1.166,-.11,dark);box(.12,.14,.108,0,.91,-.11,metal);
        for(let i=0;i<6;i++){
          const h=.07+(.045*((i*5+rec.variant.key.length)%4));
          g.box(.048,h,.02,(i-2.5)*.075,1.04+h/2,-.041,v);
        }
        box(.43,.043,.169,0,.87,.144,metal);break;
    }
  }

  const BUILDERS = {
    activity: buildActivity,
    vending: buildVending, foodStall: buildFoodStall, trash: buildTrash, mailbox: buildMailbox,
    parcel: buildParcel, bike: buildBike, hydrant: buildHydrant, cone: buildCone,
    phone: buildPhone, atm: buildATM, piano: buildPiano, newsstand: buildNewsstand,
    manhole: buildManhole, barrier: buildBarrier,
    coffeeCounter: buildCoffeeCounter, newsRack: buildNewsRack, powerBank: buildPowerBank,
    doorButton: buildDoorButton, fireCabinet: buildFireCabinet, elevatorButton: buildElevatorButton,
    plantPot: buildPlantPot, deskBell: buildDeskBell, drawerUnit: buildDrawerUnit,
    waterDispenser: buildWaterDispenser, vendingIndoor: buildVendingIndoor
  };
  function buildRec(rec,parent,plan){
    rec.gone=false;
    const group = new THREE.Group();
    group.name = 'cityact:' + rec.id;
    const pivot = new THREE.Group();
    group.add(pivot);
    rec.group = group;
    rec.pivot = pivot;
    materials();
    const parts = newParts();
    const P = { solid: parts.solid, glow: parts.glow, glass: parts.glass, group: group, pivot: pivot, rec: rec };
    if(!rec.resident)BUILDERS[rec.type](rec,P);
    if (parts.solid && !parts.solid.empty()){
      const m = kitMesh(parts.solid, MAT.solid, 'solid');
      if (m) pivot.add(m);
    }
    if (parts.glass && !parts.glass.empty()){
      const m = kitMesh(parts.glass, MAT.glass, 'glass');
      if (m) { m.renderOrder = 1; pivot.add(m); }
    }
    if (parts.glow && !parts.glow.empty()){
      const m = kitMesh(parts.glow, MAT.glow, 'glow');
      if (m) { m.renderOrder = 2; pivot.add(m); }
    }
    group.position.set(w3x(rec.px), rec.baseY, w3z(rec.py));
    group.rotation.y = rec.rot;
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    group._cullSphere = new THREE.Sphere(new THREE.Vector3(w3x(rec.px), rec.baseY + 1.15, w3z(rec.py)), 2.9);
    group.userData.cityact = rec;
    fixture(rec,[parts.solid,parts.glass],plan);
    if (parent) parent.add(group);
    return group;
  }

  function disposeGroup(group){
    if(!group)return;
    group.removeFromParent();
    group.traverse(o=>{
      const rec=o.userData.cityact;
      if(rec){
        releaseFixture(rec);
        if(rec.anim?.mode==='topple')rec.toppled=true;
        rec.parts={};rec.anim=null;
        rec.group=rec.pivot=null;
        rec.gone=true;
      }
      if(o.isMesh&&!o.geometry.__shared)o.geometry.dispose();
    });
  }
  return {C,baseGeo,materials,buildRec,disposeGroup};
}
