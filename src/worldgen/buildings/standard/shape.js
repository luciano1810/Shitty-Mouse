const FacadeShape = (() => {
  'use strict';
  const {clamp} = CityMath;
  /* 点是否在多边形内（用于选立面/兜底） */
  function pointInPoly(px, pz, poly){
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++){
      const xi = poly[i][0], zi = poly[i][1];
      const xj = poly[j][0], zj = poly[j][1];
      if (((zi > pz) !== (zj > pz)) &&
          (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  function polyArea(poly){
    let a = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++){
      a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
    }
    return a * 0.5;
  }
  function polyBBox(poly){
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < poly.length; i++){
      const p = poly[i];
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1];
      if (p[1] > z1) z1 = p[1];
    }
    return { x0, z0, x1, z1, w: x1 - x0, d: z1 - z0 };
  }
  function pointRectDist(px, pz, x0, z0, x1, z1){
    const dx = px < x0 ? x0 - px : (px > x1 ? px - x1 : 0);
    const dz = pz < z0 ? z0 - pz : (pz > z1 ? pz - z1 : 0);
    return Math.sqrt(dx * dx + dz * dz);
  }
  function rectPoly(x0, z0, x1, z1){
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  }
  function insetPoly(poly, inset){
    if (!(inset > 0.01)) return poly.map(p => [p[0], p[1]]);
    const bb = polyBBox(poly);
    const minDim = Math.min(bb.w, bb.d);
    inset = Math.min(inset, minDim * 0.42);
    /* 轴对齐矩形走精确内缩，其他多边形按质心缩放（契约里 footprint 均为轴对齐） */
    const axis = poly.length === 4 &&
      Math.abs(poly[0][1] - poly[1][1]) < 1e-4 &&
      Math.abs(poly[1][0] - poly[2][0]) < 1e-4 &&
      Math.abs(poly[2][1] - poly[3][1]) < 1e-4 &&
      Math.abs(poly[3][0] - poly[0][0]) < 1e-4;
    if (axis){
      const x0 = bb.x0 + inset, x1 = bb.x1 - inset;
      const z0 = bb.z0 + inset, z1 = bb.z1 - inset;
      return rectPoly(x0, z0, x1, z1);
    }
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const sx = Math.max(0.12, (bb.w - inset * 2) / Math.max(0.001, bb.w));
    const sz = Math.max(0.12, (bb.d - inset * 2) / Math.max(0.001, bb.d));
    return poly.map(p => [cx + (p[0] - cx) * sx, cz + (p[1] - cz) * sz]);
  }
  function edgeList(poly){
    const area = polyArea(poly);
    const out = [];
    for (let i = 0; i < poly.length; i++){
      const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      let nx, nz;
      if (area > 0){ nx = dz / len; nz = -dx / len; }
      else { nx = -dz / len; nz = dx / len; }
      out.push({
        x0: p0[0], z0: p0[1], x1: p1[0], z1: p1[1],
        dx, dz, len, nx, nz,
        mx: (p0[0] + p1[0]) * 0.5, mz: (p0[1] + p1[1]) * 0.5,
        rot: -Math.atan2(dz, dx)
      });
    }
    return out;
  }
  function dirVec(dir){
    const d = String(dir || 'S').toUpperCase().charAt(0);
    if (d === 'N') return { x: 0, z: -1, d: 'N' };
    if (d === 'E') return { x: 1, z: 0, d: 'E' };
    if (d === 'W') return { x: -1, z: 0, d: 'W' };
    return { x: 0, z: 1, d: 'S' };
  }
  function edgeForDir(edges, dir){
    const v = dirVec(dir);
    let best = edges[0], bestDot = -Infinity;
    for (const e of edges){
      const dot = e.nx * v.x + e.nz * v.z;
      if (dot > bestDot){ bestDot = dot; best = e; }
    }
    return best;
  }
  function projectOnEdge(e, x, z){
    const t = ((x - e.x0) * e.dx + (z - e.z0) * e.dz) / Math.max(1e-6, e.len * e.len);
    return clamp(t, 0, 1);
  }

  return {polyArea, polyBBox, edgeList, edgeForDir, projectOnEdge, pointRectDist, insetPoly, pointInPoly};
})();
