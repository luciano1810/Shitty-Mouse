// 抛落碎屑和原地留痕复用断面、材质与颜色，不额外消费模拟随机数。
const FixtureChips=(()=>{
  const fresh={
    wood:{surface:'wood',scale:[2.03,.246,.6],color:[0x845234,0xb98254,0xe0b986,0x996944]},
    cloth:{surface:'cloth',scale:[1.8,.43,.79],color:[0x934c45,0x693b39,0xd3b891,0x5e474e]},
    paper:{surface:'cloth',scale:[1.53,.24,1.07],color:[0xe7d5b1,0xbc9667,0x8f5546,0x466075]},
    ceramic:{surface:'ceramic',scale:[1.12,.36,.86],color:[0xebe1bc,0x53849a,0xdbceb3,0xaed0c8]},
    metal:{surface:'metal',scale:[1.64,.32,.63],color:[0x849199,0xc4b7a0,0x415061,0x59636d]},
    stone:{surface:'stone',scale:[1.26,.63,.93],color:[0x9a8d7e,0x6b6056,0xb0a086,0xcbbaaa]}
  };
  const burnt={
    wood:{surface:'wood',scale:[2.37,.295,.69],color:[0x47302a,0x784a33,0x533527,0x8c6b51]},
    cloth:{surface:'cloth',scale:[1.55,.55,1.21],color:[0x916b5e,0x594746,0x9c9283,0x635859]},
    ceramic:{surface:'ceramic',scale:[.97,.375,.72],color:[0xb7aa96,0xc4bfb2,0x578993,0xa2a39a]}
  };
  function look(style,i,scorched){
    if(style==='upholstery'||style==='coffee')
      style=i%3!==1?'wood':style==='coffee'?'ceramic':'cloth';
    return (scorched&&burnt[style])||fresh[style]||fresh.stone;
  }
  function geometry(surface){
    if(surface==='stone')return FORM3.fracture();
    return FORM3.tornPiece(surface==='metal'?'ceramic':surface);
  }
  return {look,geometry};
})();

function oldTownEffects(kit,state){
  const {PI, _c, _e, _m4, _p, _q, _s, initPoolMesh} = kit;
  /* ---------- 程序化贴图 ---------- */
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
  const scars=new Set();
  const GROUND= { mesh: null, cap: 64, head: 0, n: 0 };
  const BITS  = { cap: 96,  items: new Array(96).fill(null),  head: 0, n: 0 };
  const GLASS = { mesh: null, cap: 64, items: new Array(64).fill(null), head: 0, n: 0 };
  const SPLASH= { mesh: null, cap: 28, items: new Array(28).fill(null), head: 0, n: 0 };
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
    // Dust follows a few interrupted shear lines instead of a radial stamp.
    for(let i=0;i<4;i++){
      let x=22+hash(i,2)*18,y=36+hash(i,5)*50;
      for(let j=0;j<10;j++){
        const u=x+3+hash(i,j)*7,v=y+(hash(j,i+4)-.5)*14;
        g.strokeStyle='rgba(39,30,25,.48)';g.lineWidth=1.7-j*.14;
        g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();x=u;y=v;
      }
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

  // 保持一个 96 槽的生命周期和原抛射速度。显示批次只提交还在用的实例。
  const bitMeshes=new Map();
  function bitMesh(finish){
    let mesh=bitMeshes.get(finish);
    if(mesh||!state.scene)return mesh;
    const geo=finish?FixtureChips.geometry(finish):new THREE.IcosahedronGeometry(1,0);
    const mat=new THREE.MeshStandardMaterial({
      vertexColors:!!finish,roughness:finish==='ceramic'?.32:finish==='metal'?.48:.94,
      metalness:finish==='metal'?.55:.03,flatShading:!finish
    });
    if(finish)SURFACE3.apply(mat,finish,true);
    mesh=new THREE.InstancedMesh(geo,mat,BITS.cap);
    mesh.name=finish?'p3:bits:'+finish:'p3:bits';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow=false;mesh.receiveShadow=!!finish;
    initPoolMesh(mesh,BITS.cap);
    mesh.count=0;
    state.scene.add(mesh);
    bitMeshes.set(finish,mesh);
    return mesh;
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
    if(!state.scene)return;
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
      // 保留原有弹跳半径。地毯和纸张单独折叠，焦木与瓷片仍走原有批次。
      const style=opts.remnant?(i%3===1?opts.remnant:'wood'):opts.chips;
      const look=style?FixtureChips.look(style,i,!!opts.remnant):null;
      if(look){
        item.scale=look.scale;
        item.color=look.color[(i+(BITS.head>>2))%look.color.length];
        item.deck=opts.deck||0;
      }
      item.tint=new THREE.Color(item.color).convertSRGBToLinear();
      item.pool=bitMesh(look?.surface??null);
      BITS.items[slot] = item;
    }
    BITS.n = Math.min(BITS.cap, BITS.n + count);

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

  const upBit=new THREE.Vector3(0,1,0),restBit=new THREE.Quaternion();
  function updateBits(dt, wind){
    if (!BITS.n) return;
    for(const mesh of bitMeshes.values())mesh.count=0;
    let alive = 0;
    for (let i = 0; i < BITS.cap; i++){
      const b = BITS.items[i];
      if (!b){ continue; }
      b.age += dt;
      if(b.age>b.life){BITS.items[i]=null;continue;}
      if (!b.settled){
        b.vy -= 18 * dt;
        b.vx += (wind ? wind.x : 0) * 0.16 * dt;
        b.vz += (wind ? wind.y : 0) * 0.16 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
        const floor = (b.deck||0) + 0.02 + b.sy;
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
      _p.set(b.x,b.y,b.z);
      _s.set(b.sx*fade,b.sy*fade,b.sz*fade);
      _q.setFromEuler(_e.set(b.rx,b.ry,b.rz));
      if(b.scale){
        _s.set(_s.x*b.scale[0],_s.y*b.scale[1],_s.z*b.scale[2]);
        // 飞行时保留自旋，贴地时按扁片的真实底边摆正，避免原球体半径造成悬空。
        const gap=Math.max(0,b.y-b.deck-.02-b.sy);
        const k=1-Math.min(1,gap/.18);
        if(k>0){
          _q.slerp(restBit.setFromAxisAngle(upBit,b.ry),k);
          const e=_m4.makeRotationFromQuaternion(_q).elements;
          const height=.5*(Math.abs(e[1])*_s.x+Math.abs(e[5])*_s.y+Math.abs(e[9])*_s.z);
          _p.y+=k*(height+.003-.02-b.sy);
        }
      }
      const m=b.pool,at=m.count++;
      m.setMatrixAt(at,_m4.compose(_p,_q,_s));
      m.setColorAt(at,b.tint);
      alive++;
    }
    BITS.n=alive;
    for(const mesh of bitMeshes.values()){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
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
  function wallDecal(tile,face,y,scale,power,point){
    // Old partitions have different depths. Evaluate on the actual wall
    // polygons, including both thin partitions and street-facing returns.
    const {nx,nz}=face;
    const mx=tile.x+.5,mz=tile.y+.5;
    const x=nx?mx+nx*tile.w*.5:mx+clamp((point?.x??mx)-mx,-tile.w*.49,tile.w*.49);
    const z=nz?mz+nz*tile.d*.5:mz+clamp((point?.z??mz)-mz,-tile.d*.49,tile.d*.49);
    const prior=tile.decals?.find(mark=>mark.nx===nx&&mark.nz===nz);
    if(prior)hideDecal(prior);
    if(scars.size>=128)hideDecal(scars.values().next().value);
    const scar=BuildingCuts.scar(tile.mesh,x,y,z,!!nx,Math.min(.84,.39*scale+.055*(power||1)));
    scar.nx=nx;scar.nz=nz;scar.tile=tile;
    scars.add(scar);
    (tile.decals??=[]).push(scar);
  }
  function hideDecal(mark){
    if(!scars.delete(mark))return;
    BuildingCuts.unpatch(mark);
    mark.tile.decals=mark.tile.decals.filter(s=>s!==mark);
  }

  function reset(){
    for(const mark of scars)hideDecal(mark);
    for(const mesh of bitMeshes.values()){mesh.visible=false;mesh.count=0;}
    for(const pool of [GROUND,BITS,GLASS,SPLASH]){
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
