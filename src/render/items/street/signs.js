function streetSigns(kit,STREET){
  const {Bake, Kit, PI, _e, _m4, _p, _q, _s, firstGeo, initPoolMesh} = kit;
  /* =========================================================
     街边立式招牌：MAP 里没有 sign 物件，但“招牌摇摆”需要一个
     真的能动的东西。这里在人行道空地生成 8~12 块自发光招牌，
     共用 1 个 InstancedMesh；爆点/大风只改矩阵。
     ========================================================= */
  const SIGNS = { group: null, list: [], mesh: null, geo: null, t: 0, total: 0 };

  function buildSignRig(objs){
    const grid = MAP[0].grid;
    const free = MAP[0].free;
    const chosen = [];
    const freeSet = new Set();
    for (let i = 0; i < free.length; i++) freeSet.add(free[i].x + ',' + free[i].y);
    const valid = (f) => {
      if (!f || f.x < 5 || f.y < 5 || f.x > COLS - 6 || f.y > ROWS - 6) return false;
      if (!freeSet.has(f.x + ',' + f.y)) return false;
      const ch = (grid[f.y] || [])[f.x];
      if (ch !== 'y' && ch !== 'c' && ch !== 't') return false;
      for (let k = 0; k < chosen.length; k++){
        if (Math.hypot(chosen[k].x - f.x, chosen[k].y - f.y) < 4.5) return false;
      }
      for (let k = 0; k < objs.length; k++){
        const o = objs[k];
        if (!o) continue;
        if (Math.abs((Number(o.x) || 0) + 0.5 - f.x) < 1.6 &&
            Math.abs((Number(o.y) || 0) + 0.5 - f.y) < 1.6) return false;
      }
      return true;
    };
    /* 每个街区先保证一块：爆点落在任意街角附近都能看到招牌摇摆 */
    if (CITY.blocksX && CITY.blocksY){
      for (let bi = 0; bi < CITY.blocksX.length; bi++){
        for (let bj = 0; bj < CITY.blocksY.length; bj++){
          const bx = CITY.blocksX[bi], by = CITY.blocksY[bj];
          const cand = [
            { x: bx[0], y: by[0] }, { x: bx[1], y: by[0] },
            { x: bx[0], y: by[1] }, { x: bx[1], y: by[1] },
            { x: bx[0] + 1, y: by[0] }, { x: bx[1] - 1, y: by[1] },
            { x: bx[0], y: by[0] + 1 }, { x: bx[1], y: by[1] - 1 },
            { x: bx[0], y: by[0] - 1 }, { x: bx[1], y: by[1] + 1 }
          ];
          for (let k = 0; k < cand.length; k++){
            const f = cand[(k + bi + bj) % cand.length];
            if (valid(f)){ chosen.push(f); break; }
          }
        }
      }
    }
    /* 再补一些散点，让长街中段也有招牌 */
    for (let i = 0; i < free.length && chosen.length < 26; i++){
      const f = free[i];
      if (hash(f.x * 7 + 3, f.y * 11 + 5) > 0.22) continue;
      if (valid(f)) chosen.push(f);
    }
    if (!chosen.length) return null;

    const b = new Bake(); b.solid = true; b.origin(0, 0, 0);
    STREET.sign(new Kit(b,1,1,{x:0,y:0,w:1,h:1}));
    const geo = firstGeo(b.finish('signrig'));
    if (!geo) return null;

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, side: THREE.FrontSide
    });
    const mesh = new THREE.InstancedMesh(geo, mat, chosen.length);
    mesh.name = 'p3:signSway';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = false; mesh.receiveShadow = false;
    initPoolMesh(mesh, chosen.length);
    mesh.visible = true;

    const grp = new THREE.Group(); grp.name = 'p3:signs';
    grp.add(mesh);
    SIGNS.list.length = 0;
    for (let i = 0; i < chosen.length; i++){
      const f = chosen[i];
      const seed = hash(f.x * 3 + 1, f.y * 5 + 2);
      SIGNS.list.push({
        x: f.x + 0.5, z: f.y + 0.5,
        yaw: (seed * 4 | 0) * PI / 2 + (seed - 0.5) * 0.25,
        amp: 0, t: 0, phase: seed * PI * 2,
        base: 0.0
      });
    }
    SIGNS.mesh = mesh; SIGNS.geo = geo; SIGNS.group = grp; SIGNS.total = chosen.length;
    SIGNS.update(0.016, 0, true);
    return grp;
  }

  SIGNS.shakeNear = function(x, z, r, power){
    if (!SIGNS.list.length) return;
    let hit = 0;
    for (let i = 0; i < SIGNS.list.length; i++){
      const s = SIGNS.list[i];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d <= r + 0.9){
        const k = 1 - Math.min(1, d / Math.max(0.1, r + 0.9));
        s.amp = Math.min(0.34, s.amp + 0.08 + k * 0.24 * Math.min(1.5, power || 1));
        s.t = 0;
        hit++;
      }
    }
    /* 冲击波也会传到最近的招牌：哪怕爆点边上没有立牌，
       最近的两块也该轻轻晃一下，不能“炸完招牌纹丝不动” */
    if (!hit){
      let a = null, b = null, da = 1e9, db = 1e9;
      for (let i = 0; i < SIGNS.list.length; i++){
        const s = SIGNS.list[i];
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < da){ b = a; db = da; a = s; da = d; }
        else if (d < db){ b = s; db = d; }
      }
      if (a && da < 26){ a.amp = Math.min(0.22, a.amp + 0.045 + 0.02 * Math.min(1.5, power || 1)); a.t = 0; }
      if (b && db < 26){ b.amp = Math.min(0.18, b.amp + 0.030 + 0.014 * Math.min(1.5, power || 1)); b.t = 0; }
    }
  };

  SIGNS.update = function(dt, wind, force){
    if (!SIGNS.mesh || !SIGNS.list.length) return;
    const ws = wind ? Math.hypot(wind.x || 0, wind.y || 0) : 0;
    const gust = Math.min(0.10, ws * 0.010);
    let any = false;
    for (let i = 0; i < SIGNS.list.length; i++){
      const s = SIGNS.list[i];
      if (!force && s.amp < 0.0004 && gust < 0.003) continue;
      s.t += dt;
      s.amp *= Math.exp(-dt * 0.75);
      if (s.amp < 0.0003) s.amp = 0;
      const swing = Math.sin(s.t * 5.4 + s.phase) * s.amp +
                    Math.sin(s.t * 1.6 + s.phase * 1.7) * gust;
      _p.set(s.x, 0, s.z);
      _q.setFromEuler(_e.set(swing * 0.75, s.yaw, swing * 0.52));
      _s.set(1, 1, 1);
      _m4.compose(_p, _q, _s);
      (s.center??=new THREE.Vector3()).set(0,2.18,0).applyMatrix4(_m4);
      SIGNS.mesh.setMatrixAt(i, _m4);
      any = true;
    }
    if (any) SIGNS.mesh.instanceMatrix.needsUpdate = true;
  };

  function build(objs){
    SIGNS.list.length=0;
    SIGNS.mesh=SIGNS.group=null;
    return buildSignRig(objs);
  }
  return Object.assign(SIGNS,{build});
}
