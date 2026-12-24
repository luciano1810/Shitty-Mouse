function waterfrontQuay(kit,map,WATER_Y,plan){
  const {collectShoreEdges,depthForRun,isWater,stairs:STAIR_SPECS,piers}=plan;
  const {batch,buildBatch,addBox,addCyl,addSphere,addTorus,quad,quadUp,jitter}=kit;
  const lightPools=[];
  const DECK_Y = 0.46;          // 栈桥面 / 压顶顶面
  const COPING_H = 0.45;        // 石质压顶高
  const COPING_W = 1.2;         // 石质压顶宽
  const PI = Math.PI;
  const WALKABLE = { 'y': 1, 'c': 1, 'g': 1, 'z': 1, 'a': 1, '.': 1 };
  function buildShore() {
    const edges = collectShoreEdges();
    const stone = batch('stone');
    const iron = batch('iron');

    /* 压顶 / 护栏按 8-12 格一段合并，避免一段一个 mesh、一段一个 box */
    const groups = new Map();
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e.land === '#' || e.land === 'V' || e.land === '=') continue;
      if (!WALKABLE[e.land] || e.depth < 2 || e.open) continue;
      /* 外海压顶/护栏由集成方的连续弧形海堤负责，避免双排栏杆 */
      if (!e.inRect) continue;
      const horiz = (e.side === 'W' || e.side === 'E');
      const fixed = horiz ? e.x : e.y;
      const along = horiz ? e.y : e.x;
      const key = e.side + ':' + fixed;
      let g = groups.get(key);
      if (!g) { g = { side: e.side, fixed: fixed, arr: [] }; groups.set(key, g); }
      g.arr.push(along);
    }

    groups.forEach(function (g) {
      const arr = g.arr;
      arr.sort(function (a, b) { return a - b; });
      let i = 0;
      while (i < arr.length) {
        let j = i + 1;
        while (j < arr.length && arr[j] === arr[j - 1] + 1 && j - i < 10) j++;
        const a0 = arr[i], a1 = arr[j - 1];
        const len = a1 - a0 + 1;
        const mid = (a0 + a1 + 1) / 2;
        const col = jitter('#4b5356', 0.18, g.fixed, a0);
        const h = COPING_H + 0.20;
        const cy = COPING_H - h / 2;
        if (g.side === 'W') addBox(stone, g.fixed + COPING_W / 2, cy, mid, COPING_W, h, len + 0.01, col, 0, 0, 0, 1.0);
        else if (g.side === 'E') addBox(stone, g.fixed + 1 - COPING_W / 2, cy, mid, COPING_W, h, len + 0.01, col, 0, 0, 0, 1.0);
        else if (g.side === 'N') addBox(stone, mid, cy, g.fixed + COPING_W / 2, len + 0.01, h, COPING_W, col, 0, 0, 0, 1.0);
        else addBox(stone, mid, cy, g.fixed + 1 - COPING_W / 2, len + 0.01, h, COPING_W, col, 0, 0, 0, 1.0);

        if (depthForRun(g, a0, a1) < 3) { i = j; continue; }
        /* 立柱 + 双横杆：每 3 格一柱 */
        const railCol = '#1e2d30';
        const inset = 0.34;
        const baseY = COPING_H;
        const railStep = 3;
        let first = a0 + 1.5;
        if (len < 3) first = a0 + 0.5;
        for (let p = first; p <= a1 + 0.001; p += railStep) {
          const x = g.side === 'W' ? g.fixed + inset : (g.side === 'E' ? g.fixed + 1 - inset : p);
          const z = g.side === 'N' ? g.fixed + inset : (g.side === 'S' ? g.fixed + 1 - inset : p);
          addCyl(iron, x, baseY, z, 0.055, 0.045, 0.98, 7, railCol);
          addSphere(iron, x, baseY + 0.99, z, 0.055, 0.045, 0.055, 7, 4, '#263538');
        }
        const ry0 = baseY + 0.40, ry1 = baseY + 0.80;
        if (g.side === 'W' || g.side === 'E') {
          const x = g.side === 'W' ? g.fixed + inset : g.fixed + 1 - inset;
          addBox(iron, x, ry0, mid, 0.055, 0.055, len + 0.02, railCol);
          addBox(iron, x, ry1, mid, 0.048, 0.048, len + 0.02, railCol);
        } else {
          const z = g.side === 'N' ? g.fixed + inset : g.fixed + 1 - inset;
          addBox(iron, mid, ry0, z, len + 0.02, 0.055, 0.055, railCol);
          addBox(iron, mid, ry1, z, len + 0.02, 0.048, 0.048, railCol);
        }
        i = j;
      }
    });
  }
  /* ---------------- 下水台阶 ---------------- */
  function buildStairs() {
    const stone = batch('stone');
    const iron = batch('iron');
    for (let i = 0; i < STAIR_SPECS.length; i++) {
      const s = STAIR_SPECS[i];
      if (!isWater(s.x, s.y)) continue;
      const z0 = s.y - s.w / 2, z1 = s.y + s.w / 2;
      for (let k = 0; k < 3; k++) {
        const top = COPING_H - (k + 1) * 0.115;
        const depth = 0.42;
        const xIn = s.x + 0.98 - (k + 1) * depth;
        addBox(stone, xIn + depth / 2, top - 0.16, (z0 + z1) / 2, depth, 0.32, z1 - z0,
          jitter('#6d767a', 0.16, k, s.y), 0, 0, 0, 1.0);
      }
      for (let zz = 0; zz < 2; zz++) {
        const z = zz ? z1 + 0.06 : z0 - 0.06;
        addBox(stone, s.x + 0.45, COPING_H - 0.08, z, 1.05, 0.28, 0.12, '#596266');
        addBox(iron, s.x + 0.05, COPING_H + 0.24, z, 0.05, 0.55, 0.05, '#26383c');
        addBox(iron, s.x + 0.90, COPING_H + 0.10, z, 0.05, 0.30, 0.05, '#26383c');
      }
    }
  }

  /* ---------------- 木栈桥 ---------------- */
  function buildPier(spec) {
    const wood = batch('wood');
    const iron = batch('iron');
    const rubber = batch('rubber');
    const crate = batch('crate');
    const solid = batch('solid');
    const net = batch('net');
    const life = batch('life');
    const longX = spec.x1 - spec.x0 >= spec.z1 - spec.z0;
    const along0 = longX ? spec.x0 : spec.z0;
    const along1 = longX ? spec.x1 : spec.z1;
    const wide0 = longX ? spec.z0 : spec.x0;
    const wide1 = longX ? spec.z1 : spec.x1;

    const plankW = 0.225, gap = 0.035;
    const total = along1 - along0;
    const count = Math.max(4, Math.floor((total + gap) / (plankW + gap)));
    const step = total / count;
    for (let i = 0; i < count; i++) {
      const a = along0 + i * step;
      const col = jitter('#8a6240', 0.34, i * 3 + spec.id.length, Math.floor(along0));
      const cy = DECK_Y - 0.038;
      if (longX) addBox(wood, a + step / 2, cy, (wide0 + wide1) / 2, step - gap, 0.075, wide1 - wide0, col);
      else addBox(wood, (wide0 + wide1) / 2, cy, a + step / 2, wide1 - wide0, 0.075, step - gap, col);
    }
    const beamCol = '#5b422c';
    if (longX) {
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.13, spec.z0 + 0.18, total, 0.12, 0.18, beamCol);
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.13, spec.z1 - 0.18, total, 0.12, 0.18, beamCol);
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.10, spec.z0 + 0.04, total, 0.20, 0.10, '#4a3524');
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.10, spec.z1 - 0.04, total, 0.20, 0.10, '#4a3524');
    } else {
      addBox(wood, spec.x0 + 0.18, DECK_Y - 0.13, (spec.z0 + spec.z1) / 2, 0.18, 0.12, total, beamCol);
      addBox(wood, spec.x1 - 0.18, DECK_Y - 0.13, (spec.z0 + spec.z1) / 2, 0.18, 0.12, total, beamCol);
      addBox(wood, spec.x0 + 0.04, DECK_Y - 0.10, (spec.z0 + spec.z1) / 2, 0.10, 0.20, total, '#4a3524');
      addBox(wood, spec.x1 - 0.04, DECK_Y - 0.10, (spec.z0 + spec.z1) / 2, 0.10, 0.20, total, '#4a3524');
    }
    const pileStep = 2.0;
    const piles = Math.max(2, Math.round(total / pileStep));
    for (let i = 0; i <= piles; i++) {
      const a = along0 + (total * i) / piles;
      const sides = longX ? [spec.z0 + 0.14, spec.z1 - 0.14] : [spec.x0 + 0.14, spec.x1 - 0.14];
      for (let s = 0; s < 2; s++) {
        const x = longX ? a : sides[s];
        const z = longX ? sides[s] : a;
        addCyl(wood, x, -0.62, z, 0.115, 0.10, DECK_Y + 0.50, 7, i === 0 ? '#4b3826' : '#5a4530');
        addCyl(wood, x, DECK_Y - 0.10, z, 0.13, 0.13, 0.06, 7, '#6d5236');
      }
    }
    for (let i = 0; i < piles; i++) {
      const a = along0 + (total * (i + 0.5)) / piles;
      if (longX) {
        addBox(wood, a, 0.12, (spec.z0 + spec.z1) / 2, 0.10, 0.10, spec.z1 - spec.z0 - 0.18, '#463322');
        addBox(wood, a, -0.22, (spec.z0 + spec.z1) / 2, 0.09, 0.09, spec.z1 - spec.z0 - 0.18, '#3d2c1e');
      } else {
        addBox(wood, (spec.x0 + spec.x1) / 2, 0.12, a, spec.x1 - spec.x0 - 0.18, 0.10, 0.10, '#463322');
        addBox(wood, (spec.x0 + spec.x1) / 2, -0.22, a, spec.x1 - spec.x0 - 0.18, 0.09, 0.09, '#3d2c1e');
      }
    }

    const rootWide = wide1 - wide0;
    const stepDepth = 0.36;
    for (let i = 0; i < 2; i++) {
      const top = DECK_Y - 0.11 * (i + 1);
      if (spec.rootSide === 'W') {
        addBox(wood, spec.x0 + stepDepth / 2 + i * stepDepth, top - 0.035, (spec.z0 + spec.z1) / 2, stepDepth, 0.07, rootWide - 0.18, '#6f5134');
      } else if (spec.rootSide === 'E') {
        addBox(wood, spec.x1 - stepDepth / 2 - i * stepDepth, top - 0.035, (spec.z0 + spec.z1) / 2, stepDepth, 0.07, rootWide - 0.18, '#6f5134');
      } else if (spec.rootSide === 'N') {
        addBox(wood, (spec.x0 + spec.x1) / 2, top - 0.035, spec.z0 + stepDepth / 2 + i * stepDepth, rootWide - 0.18, 0.07, stepDepth, '#6f5134');
      } else {
        addBox(wood, (spec.x0 + spec.x1) / 2, top - 0.035, spec.z1 - stepDepth / 2 - i * stepDepth, rootWide - 0.18, 0.07, stepDepth, '#6f5134');
      }
    }

    const bollards = [];
    if (longX) {
      bollards.push([spec.x0 + 0.65, spec.z0 + 0.28], [spec.x1 - 0.55, spec.z1 - 0.28], [spec.x1 - 0.55, spec.z0 + 0.28]);
    } else {
      bollards.push([spec.x0 + 0.28, spec.z0 + 0.65], [spec.x1 - 0.28, spec.z1 - 0.55], [spec.x1 - 0.28, spec.z0 + 0.65]);
    }
    for (let i = 0; i < bollards.length; i++) {
      const x = bollards[i][0], z = bollards[i][1];
      const edgeDist = Math.min(Math.abs(x - spec.x0), Math.abs(x - spec.x1), Math.abs(z - spec.z0), Math.abs(z - spec.z1));
      if (edgeDist > 0.61) continue;
      addCyl(iron, x, DECK_Y, z, 0.14, 0.13, 0.10, 10, '#2a2c2b');
      addCyl(iron, x, DECK_Y + 0.08, z, 0.085, 0.075, 0.34, 10, '#333635');
      addCyl(iron, x, DECK_Y + 0.40, z, 0.15, 0.16, 0.075, 10, '#3a3d3b');
      addSphere(iron, x, DECK_Y + 0.49, z, 0.16, 0.10, 0.16, 10, 5, '#454846');
    }

    const tireStep = 2.6;
    const tireCount = Math.max(2, Math.floor(total / tireStep));
    for (let i = 0; i < tireCount; i++) {
      const a = along0 + (i + 0.5) * total / tireCount;
      const sides = longX ? [spec.z0 - 0.02, spec.z1 + 0.02] : [spec.x0 - 0.02, spec.x1 + 0.02];
      for (let s = 0; s < 2; s++) {
        const x = longX ? a : sides[s];
        const z = longX ? sides[s] : a;
        addTorus(rubber, x, WATER_Y + 0.16, z, 0.20, 0.075, 10, 6, '#15191a', PI / 2, 0, 0);
        addBox(rubber, x, WATER_Y + 0.46, z, 0.035, 0.36, 0.035, '#22272a');
      }
    }

    const crates = [];
    if (longX) {
      crates.push([spec.x0 + 0.55, spec.z0 + 0.55, 0.62], [spec.x0 + 0.55, spec.z1 - 0.55, 0.58]);
      crates.push([spec.x0 + 1.25, spec.z0 + 0.55, 0.50]);
      crates.push([spec.x1 - 1.1, spec.z1 - 0.62, 0.70]);
    } else {
      crates.push([spec.x0 + 0.55, spec.z0 + 0.55, 0.62], [spec.x1 - 0.55, spec.z0 + 0.55, 0.58]);
      crates.push([spec.x0 + 0.55, spec.z0 + 1.25, 0.50]);
      crates.push([spec.x1 - 0.62, spec.z1 - 1.1, 0.70]);
    }
    for (let i = 0; i < crates.length; i++) {
      const c = crates[i];
      const s = c[2];
      const y0 = DECK_Y + 0.02;
      addBox(crate, c[0], y0 + s / 2, c[1], s, s * 0.86, s, jitter('#b08a62', 0.24, i, spec.id.length), 0, (i * 0.37) % 0.8 - 0.4, 0, 0.7);
      addBox(wood, c[0], y0 + s * 0.86 + 0.035, c[1], s * 0.92, 0.07, s * 0.92, '#4f3a26');
      if (i === 0) {
        addBox(crate, c[0], y0 + s * 0.86 + 0.10, c[1], s * 0.62, s * 0.55, s * 0.62, '#9c7854', 0, 0.5, 0, 0.7);
      }
    }
    addCyl(solid, spec.x1 - 1.55, DECK_Y + 0.02, spec.z0 + 0.55, 0.20, 0.20, 0.95, 8, '#2d4e5a', 0, 0, PI / 2);

    const nx = longX ? spec.x1 - 1.55 : (spec.x0 + spec.x1) / 2;
    const nz = longX ? (spec.z0 + spec.z1) / 2 : spec.z1 - 1.55;
    addBox(wood, nx - 0.42, DECK_Y + 0.10, nz, 0.09, 1.9, 0.09, '#5c442c', 0, 0, 0.32);
    addBox(wood, nx + 0.42, DECK_Y + 0.10, nz, 0.09, 1.9, 0.09, '#5c442c', 0, 0, -0.32);
    addBox(wood, nx, DECK_Y + 1.02, nz, 0.82, 0.09, 0.09, '#6d5236');
    addBox(wood, nx, DECK_Y + 0.55, nz, 0.62, 0.07, 1.35, '#6d5236');
    const netCol = [0.46, 0.58, 0.53];
    quad(net, [nx - 0.42, DECK_Y + 1.02, nz - 0.62], [nx + 0.42, DECK_Y + 1.02, nz - 0.62],
      [nx + 0.42, DECK_Y + 0.18, nz + 0.62], [nx - 0.42, DECK_Y + 0.18, nz + 0.62],
      netCol, [0, 0, 2, 0, 2, 1.6, 0, 1.6]);
    quad(net, [nx + 0.42, DECK_Y + 1.02, nz - 0.62], [nx - 0.42, DECK_Y + 1.02, nz - 0.62],
      [nx - 0.42, DECK_Y + 0.18, nz + 0.62], [nx + 0.42, DECK_Y + 0.18, nz + 0.62],
      netCol, [0, 0, 2, 0, 2, 1.6, 0, 1.6]);
    /* 网底的橙色浮子 */
    for (let i = 0; i < 4; i++) {
      addSphere(solid, nx - 0.30 + i * 0.20, DECK_Y + 0.22, nz + 0.60, 0.050, 0.050, 0.050, 6, 4, i % 2 ? '#d77a26' : '#e08a2e');
    }

    const lx = longX ? spec.x1 - 1.15 : (spec.x0 + spec.x1) / 2 + 0.55;
    const lz = longX ? spec.z1 - 0.34 : spec.z1 - 1.55;
    addTorus(life, lx, DECK_Y + 0.72, lz, 0.25, 0.075, 12, 6, '#f0641f', PI / 2, 0, 0);
    addBox(life, lx, DECK_Y + 0.72, lz + 0.03, 0.06, 0.06, 0.02, '#f2e8d4');
    addBox(life, lx - 0.22, DECK_Y + 0.70, lz + 0.03, 0.06, 0.06, 0.02, '#f2e8d4');
    addBox(wood, lx, DECK_Y + 1.03, lz, 0.06, 0.06, 0.06, '#3b3a34');
    addBox(life, lx, DECK_Y + 0.98, lz, 0.018, 0.17, 0.018, '#d9cdb2');

    const lampAt = longX ? [spec.x1 - 0.45, spec.z0 + 0.36] : [spec.x0 + 0.36, spec.z1 - 0.45];
    addDockLamp(lampAt[0], lampAt[1], DECK_Y, longX);
  }
  /* ---------------- 码头灯 / 光池 ---------------- */
  function addPool(x, y, z, size, color) {
    lightPools.push({ x: x, y: y, z: z, size: size, color: color });
  }
  function buildPools() {
    const b = batch('pool');
    for (let i = 0; i < lightPools.length; i++) {
      const p = lightPools[i];
      const s = p.size;
      quadUp(b, p.x - s / 2, p.z - s / 2, p.x + s / 2, p.z + s / 2, p.y,
        p.color, [0, 0, 0, 1, 1, 1, 1, 0]);
    }
    const mesh = buildBatch(b, map.pool, 'cwater:lightpool');
    if (mesh) { mesh.renderOrder = 4; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); }
  }
  const addDockLamp=CITYPARTS.wrap('water','lamp',(x,z,baseY,alongX)=>{
    const iron = batch('iron');
    const glow = batch('glow');
    const solid = batch('solid');
    const postCol = '#243336';
    addCyl(iron, x, baseY, z, 0.11, 0.09, 0.12, 9, '#1b2629');
    addCyl(iron, x, baseY + 0.10, z, 0.065, 0.05, 3.1, 8, postCol);
    addBox(iron, x + 0.28, baseY + 3.16, z, 0.62, 0.075, 0.075, postCol);
    addBox(iron, x + 0.56, baseY + 3.10, z, 0.075, 0.15, 0.075, postCol);
    addCyl(solid, x + 0.56, baseY + 3.00, z, 0.24, 0.11, 0.16, 10, '#2d3c3e');
    addSphere(glow, x + 0.56, baseY + 2.98, z, 0.13, 0.13, 0.13, 10, 6, '#ffcf88');
    addPool(x + 0.56, baseY + 0.012, z, 3.4, [0.86, 0.55, 0.22]);
    const wx = alongX ? x + 1.45 : x - 1.15;
    const wz = alongX ? z + 1.15 : z + 1.45;
    addPool(wx, WATER_Y + 0.024, wz, 4.6, [1.15, 0.48, 0.06]);
  });

  buildShore();
  buildStairs();
  for(const spec of piers)buildPier(spec);
  return {addPool,buildPools};
}
