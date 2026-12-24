function facadeTerraces(options,geometry,equipment){
  const {PI}=options;
  const {boxC, capPoly, cylBetween, cylY, facadeQuad, ringY}=geometry;
  const {reserveRoof}=equipment;
  const {clamp} = CityMath;
  const {shade} = ColorHex;
  const {polyBBox, edgeList} = FacadeShape;
  /* 屋顶花园：种植池 + 乔木 + 十字步道 + 周边栏杆 + 长椅 + 庭园灯 */
  function addGardenRoof(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1 + 0.04;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const inset = 0.28;
    capPoly(R.wall, [[bb.x0 + inset, bb.z0 + inset], [bb.x1 - inset, bb.z0 + inset],
      [bb.x1 - inset, bb.z1 - inset], [bb.x0 + inset, bb.z1 - inset]], y, 0x2f4a2c, 1);
    /* 十字步道 */
    const pathCol = 0x9a927c;
    boxC(R.wall, cx, y + 0.035, cz, Math.max(0.6, bb.w - 1.3), 0.06, 0.82, pathCol, 1, 0);
    boxC(R.wall, cx, y + 0.035, cz, 0.82, 0.06, Math.max(0.6, bb.d - 1.3), pathCol, 1, 0);
    boxC(R.wall, cx, y + 0.05, cz, 1.15, 0.1, 1.15, 0xb0a88e, 1, 0);
    /* 周边栏杆 */
    ringY(R.metal, top.poly, y + 0.86, 0.07, 0.07, 0x4e5558, 1);
    for (const e of edgeList(top.poly)){
      const n = clamp(Math.floor(e.len / 1.5), 2, 8);
      for (let i = 0; i <= n; i++){
        const t = i / n;
        const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
        boxC(R.metal, px, y + 0.5, pz, 0.055, 1.0, 0.055, 0x4e5558, 1, 0);
      }
    }
    /* 四角/两侧种植池 */
    const spots = [
      [bb.x0 + 1.0, bb.z0 + 1.0], [bb.x1 - 1.0, bb.z0 + 1.0],
      [bb.x0 + 1.0, bb.z1 - 1.0], [bb.x1 - 1.0, bb.z1 - 1.0],
      [cx, bb.z0 + 0.85], [cx, bb.z1 - 0.85]
    ];
    let trees = 0;
    for (let i = 0; i < spots.length; i++){
      if (bb.w < 5.2 || bb.d < 5.2){ if (i >= 4) break; }
      const sx = spots[i][0] + (rng() - 0.5) * 0.3;
      const sz = spots[i][1] + (rng() - 0.5) * 0.3;
      if (Math.abs(sx - cx) < 0.65 && Math.abs(sz - cz) < 0.65) continue;
      RoofPlan.item(R.site,'food',sx,sz,1.12,.96,y+.56);
      if(trees<4)RoofPlan.item(R.site,null,sx,sz,.18,.18,y+3.15);
      boxC(R.wall, sx, y + 0.27, sz, 1.12, 0.5, 0.96, 0x6d5a42, 1, 0);
      boxC(R.wall, sx, y + 0.48, sz, 0.94, 0.16, 0.78, 0x3d5a33, 1, 0);
      if (trees < 4 || i < 4){
        cylY(R.metal, sx, y + 0.5, sz, 0.09, 0.06, 1.05, 0x5b4430, 1, 5);
        cylY(R.wall, sx, y + 1.5, sz, 0.62, 0.1, 1.25, i % 2 ? 0x35562e : 0x2c4a2a, 1, 7);
        cylY(R.wall, sx, y + 2.2, sz, 0.42, 0.04, 0.95, 0x406335, 1, 6);
        trees++;
      }
    }
    /* 长椅 + 庭园灯 */
    if (bb.w > 5.4 && bb.d > 5.4){
      for (const s of [-1, 1]){
        const bx = cx + s * Math.min(1.7, bb.w * 0.25);
        const bz = cz + 1.05;
        RoofPlan.item(R.site,'rest',bx,bz,1.25,.42,y+.46);
        boxC(R.metal, bx, y + 0.42, bz, 1.25, 0.08, 0.42, 0x7a5d3e, 1, 0);
        boxC(R.metal, bx, y + 0.66, bz + 0.2, 1.25, 0.34, 0.06, 0x7a5d3e, 1, 0);
        for (const lx of [-0.48, 0.48]) boxC(R.metal, bx + lx, y + 0.22, bz, 0.07, 0.42, 0.36, 0x3d4245, 1, 0);
      }
    }
    for (const s of [-1, 1]){
      const lx = cx + s * 0.86, lz = cz - Math.min(1.7, bb.d * 0.26);
      boxC(R.metal, lx, y + 0.42, lz, 0.07, 0.82, 0.07, 0x3d4245, 1, 0);
      boxC(R.neon, lx, y + 0.9, lz, 0.17, 0.22, 0.17, 0xffd79a, 1, 0);
    }
  }

  /* 屋顶水箱：钢架 + 交叉斜撑 + 圆桶 + 箍带 + 爬梯 + 出水管 */
  function addWaterTankRoof(R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1 + 0.08;
    const r = clamp(Math.min(bb.w, bb.d) * 0.17, 0.52, 1.3);
    const h = 1.95 + rng() * 1.05;
    const frameH = 0.95;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const lx = r * 0.74, lz = r * 0.74;
    RoofPlan.item(R.site,'tank',cx,cz,r*2,r*2,y+frameH+h+.15+r*.6);
    /* 四条钢腿 */
    for (const s of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
      cylY(R.metal, cx + s[0] * lx, y, cz + s[1] * lz, 0.095, 0.08, frameH + 0.35, 0x5b6266, 1, 5);
    }
    /* 侧面交叉斜撑 */
    for (let f = 0; f < 4; f++){
      const a = f * PI * 0.5;
      const dx = Math.cos(a), dz = Math.sin(a);
      const nx = -dz, nz = dx;
      const ax = cx + dx * lx + nx * lz, az = cz + dz * lz + nz * lz;
      const bx = cx + dx * lx - nx * lz, bz = cz + dz * lz - nz * lz;
      cylBetween(R.metal, ax, y + 0.06, az, bx, y + frameH, bz, 0.045, 0x4d5358, 1, 4);
      cylBetween(R.metal, bx, y + 0.06, bz, ax, y + frameH, az, 0.045, 0x4d5358, 1, 4);
    }
    /* 平台与圆桶 */
    boxC(R.metal, cx, y + frameH + 0.08, cz, r * 2.25, 0.12, r * 2.25, 0x454b4f, 1, 0);
    cylY(R.metal, cx, y + frameH + 0.15, cz, r, r, h, 0x6b6e66, 1, 12);
    for (let i = 1; i <= 3; i++){
      cylY(R.metal, cx, y + frameH + 0.15 + h * i / 4, cz, r * 1.035, r * 1.035, 0.09, 0x474d50, 1, 12);
    }
    cylY(R.metal, cx, y + frameH + 0.15 + h, cz, r * 1.04, 0.04, r * 0.6, 0x555b55, 1, 10);
    boxC(R.metal, cx, y + frameH + h + 0.15 + r * 0.58, cz, 0.14, 0.14, 0.14, 0x3d4245, 1, 0);
    /* 出水管 */
    cylBetween(R.metal, cx + r, y + frameH + 0.4, cz,
      cx + r + 0.5, y + 0.2, cz, 0.075, 0x7a8082, 1, 5);
    /* 爬梯：两根立杆 + 横档 */
    const ladX = cx + r + 0.11;
    for (const s of [-1, 1]){
      cylBetween(R.metal, ladX, y + 0.05, cz + s * 0.24,
        ladX, y + frameH + 0.15 + h + 0.15, cz + s * 0.24, 0.032, 0x4e5559, 1, 4);
    }
    const rungs = Math.max(4, Math.floor((frameH + h) / 0.34));
    for (let i = 1; i <= rungs; i++){
      boxC(R.metal, ladX, y + 0.1 + i * 0.32, cz, 0.045, 0.04, 0.5, 0x4e5559, 1, 0);
    }
  }

  /* 屋面通风帽 */
  function addRoofVents(R, bb, y, rng, count, avoid){
    count = clamp(count | 0, 0, 6);
    const s = clamp(Math.min(bb.w, bb.d) / 8, 0.5, 1);
    let placed = 0;
    for (let i = 0; i < count * 4 && placed < count; i++){
      const x = bb.x0 + 0.8 + rng() * Math.max(0.1, bb.w - 1.6);
      const z = bb.z0 + 0.8 + rng() * Math.max(0.1, bb.d - 1.6);
      if (!reserveRoof(bb, avoid, x, z, 0.74 * s, 0.74 * s)) continue;
      RoofPlan.item(R.site,'fan',x,z,.45*s,.45*s,y+.84*s);
      cylY(R.metal, x, y, z, 0.21 * s, 0.17 * s, 0.62 * s, 0x666d71, 1, 7);
      cylY(R.metal, x, y + 0.62 * s, z, 0.36 * s, 0.08 * s, 0.22 * s, 0x3e4448, 1, 7);
      placed++;
    }
    return placed;
  }

  // 核心筒位置优先。退台压缩屋面或仅一层时采用检修盖，不缩小成人门。
  function addRoofAccess(b, R, bb, y, occupied){
    const core = b.raw.core?.stairs;
    const spots = [[bb.x0 + 1.7, bb.z0 + 1.9], [bb.x1 - 1.7, bb.z1 - 1.9],
                   [bb.x0 + 1.7, bb.z1 - 1.9], [bb.x1 - 1.7, bb.z0 + 1.9]];
    if (core) spots.unshift([core.x, core.y]);
    if (core && b.floorCount > 1){
      for (const [cx, cz] of spots){
        const face = cz < (bb.z0 + bb.z1) * 0.5 ? 1 : -1;
        // 预留门前 0.9 m，不在检修门外生成出风口。
        if (!reserveRoof(bb, occupied, cx, cz + face * 0.45, 2.4, 3.75)) continue;
        RoofPlan.item(R.site,null,cx,cz,2.18,2.62,y+2.5);
        RoofPlan.item(R.site,'hatch',cx,cz+face*1.83,.65,.32,y);
        boxC(R.wall, cx, y + 1.19, cz, 2.18, 2.38, 2.62, shade(b.style.base, 0.82), 1, 0);
        boxC(R.metal, cx, y + 2.44, cz, 2.4, 0.12, 2.85, b.style.trim, 0.72, 0);
        facadeQuad(R.metal, cx, y + 1.045, cz + face * 1.328, 0, face, 1, 2.09, null, 0x7c8380, 1);
        facadeQuad(R.metal, cx, y + 1.028, cz + face * 1.344, 0, face, 0.9, 2.02, null, 0x333e42, 1);
        boxC(R.metal, cx + 0.32, y + 1.03, cz + face * 1.38, 0.05, 0.16, 0.065, 0xd8d0bc, 1, 0);
        cylY(R.metal, cx, y + 2.49, cz - face * 0.72, 0.19, 0.15, 0.42, 0x666d71, 1, 7);
        cylY(R.metal, cx, y + 2.91, cz - face * 0.72, 0.31, 0.06, 0.18, 0x3e4448, 1, 7);
        return;
      }
    }
    for (const [x, z] of spots){
      if (!reserveRoof(bb, occupied, x, z, 1.14, 1.36)) continue;
      RoofPlan.item(R.site,'hatch',x,z,1.12,1.34,y+.24);
      boxC(R.wall, x, y + 0.095, z, 1.03, 0.19, 1.26, b.style.trim, 0.62, 0);
      boxC(R.metal, x, y + 0.21, z, 1.12, 0.06, 1.34, 0x505962, 1, 0);
      return;
    }
  }
  return {addGardenRoof, addRoofAccess, addRoofVents, addWaterTankRoof};
}
