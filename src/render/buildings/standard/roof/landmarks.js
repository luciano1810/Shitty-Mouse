function facadeFeatures(options,geometry,panels,equipment){
  const {TAU}=options;
  const {boxC, cylBetween, cylY, facadeQuad}=geometry;
  const {addSignSlotPanel}=panels;
  const {addAntenna}=equipment;
  const {clamp} = CityMath;
  const {shade, warmWhite} = ColorHex;
  const {polyBBox} = FacadeShape;
  /* 屋顶广告牌：钢结构 + 双面发光灯箱（canvas 色块 + 汉字） */
  function addRooftopBillboard(b, R, top, rng){
    if (!b.billSlot) return false;
    const bb = polyBBox(top.poly);
    const e = b.entranceEdge;
    if (!e) return false;
    const span = Math.abs(e.nx) > 0.5 ? bb.d : bb.w;
    const boardW = clamp(Math.min(span * 0.72, 7.4), 3.6, 7.4);
    const boardH = clamp(boardW * 0.46, 1.9, 3.3);
    const half = (Math.abs(e.nx) > 0.5 ? bb.w : bb.d) * 0.5;
    const cx = (bb.x0 + bb.x1) * 0.5 + e.nx * (half - 0.72);
    const cz = (bb.z0 + bb.z1) * 0.5 + e.nz * (half - 0.72);
    const y0 = top.y1 + 0.08;
    const lift = 1.15;
    const cy = y0 + lift + boardH * 0.5;
    const tx = e.dx / Math.max(0.001, e.len), tz = e.dz / Math.max(0.001, e.len);
    /* 立柱 + 横梁 + 斜撑 */
    for (const s of [-1, 1]){
      const ox = cx + tx * s * boardW * 0.32;
      const oz = cz + tz * s * boardW * 0.32;
      boxC(R.metal, ox, y0 + (lift + boardH) * 0.5, oz, 0.15, lift + boardH, 0.15, 0x4a5156, 1, e.rot);
      cylBetween(R.metal, ox - e.nx * 0.85, y0 + 0.06, oz - e.nz * 0.85,
        ox, y0 + lift + boardH * 0.5, oz, 0.045, 0x596165, 1, 4);
    }
    boxC(R.metal, cx, y0 + lift + 0.1, cz, boardW * 0.86, 0.12, 0.16, 0x4a5156, 1, e.rot);
    boxC(R.metal, cx, y0 + lift + boardH - 0.08, cz, boardW * 0.86, 0.12, 0.16, 0x4a5156, 1, e.rot);
    for (let k = 0; k < 3; k++){
      const ox = cx + tx * (k - 1) * boardW * 0.28;
      const oz = cz + tz * (k - 1) * boardW * 0.28;
      cylBetween(R.metal, ox, y0 + lift + 0.1, oz, ox, y0 + lift + boardH - 0.1, oz, 0.04, 0x555c60, 1, 4);
    }
    /* 灯箱框体 */
    boxC(R.wall, cx, cy, cz, boardW + 0.26, boardH + 0.22, 0.2, 0x14181c, 1, e.rot);
    addSignSlotPanel(R.bill, cx + e.nx * 0.12, cy, cz + e.nz * 0.12, e.nx, e.nz,
      boardW, boardH, b.billSlot, false);
    addSignSlotPanel(R.bill, cx - e.nx * 0.12, cy, cz - e.nz * 0.12, -e.nx, -e.nz,
      boardW, boardH, b.billSlot, true);
    /* 灯箱上下霓虹边 */
    for (const yy of [cy - boardH * 0.5 - 0.1, cy + boardH * 0.5 + 0.1]){
      boxC(R.neon, cx + e.nx * 0.14, yy, cz + e.nz * 0.14, boardW + 0.34, 0.06, 0.05, b.style.signColor, 1, e.rot);
      boxC(R.neon, cx - e.nx * 0.14, yy, cz - e.nz * 0.14, boardW + 0.34, 0.06, 0.05, b.style.signColor, 1, e.rot);
    }
    /* 顶部投光灯 */
    for (const s of [-1, 1]){
      const ox = cx + tx * s * boardW * 0.36;
      const oz = cz + tz * s * boardW * 0.36;
      boxC(R.neon, ox + e.nx * 0.18, cy + boardH * 0.5 + 0.26, oz + e.nz * 0.18,
        0.22, 0.1, 0.34, 0xffe1a8, 1, e.rot);
    }
    return true;
  }

  /* 直升机坪：圆形 H 标识 + 边缘灯（全部 emissive，无 PointLight） */
  function addHelipad(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const rr = Math.min(Math.min(bb.w, bb.d) * 0.426, 8.6);
    const y = top.y1 + 0.06;
    cylY(R.wall, cx, y, cz, rr, rr, 0.07, 0xd6dad6, 1, 20);
    cylY(R.wall, cx, y + 0.07, cz, rr * 0.86, rr * 0.86, 0.035, 0x2a3034, 1, 20);
    const hw = rr * 0.52, hh = rr * 0.34;
    boxC(R.neon, cx - hh, y + 0.12, cz, hw * 0.22, 0.05, rr * 1.02, 0xf2f4f0, 1, 0);
    boxC(R.neon, cx + hh, y + 0.12, cz, hw * 0.22, 0.05, rr * 1.02, 0xf2f4f0, 1, 0);
    boxC(R.neon, cx, y + 0.12, cz, hh * 2 + hw * 0.16, 0.05, rr * 0.22, 0xf2f4f0, 1, 0);
    /* 边缘灯 */
    const n = 10;
    for (let i = 0; i < n; i++){
      const a = i / n * TAU;
      const lx = cx + Math.cos(a) * (rr + 0.3), lz = cz + Math.sin(a) * (rr + 0.3);
      boxC(R.neon, lx, y + 0.14, lz, 0.16, 0.12, 0.16, i % 2 ? 0xffd36a : 0x8dffc0, 1, 0);
    }
    /* 风向袋 */
    const wx = bb.x0 + 0.75, wz = bb.z0 + 0.75;
    cylY(R.metal, wx, top.y1 + 0.06, wz, 0.06, 0.04, 2.7, 0x8a9094, 1, 5);
    boxC(R.neon, wx + 0.42, top.y1 + 2.5, wz, 0.78, 0.2, 0.06, 0xff7a3a, 1, 0);
  }

  /* 观景塔 / 地标冠顶：逐层收分 + 每层轮廓灯带 + 顶桅信标 */
  function addLandmarkCrown(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    let y = top.y1;
    const baseW = Math.min(bb.w, bb.d) * 0.84;
    const fr = [1, 0.76, 0.54, 0.34];
    const hh = [2.8, 2.4, 2.1, 1.8];
    const color = b.style.signColor;
    for (let i = 0; i < fr.length; i++){
      const w = Math.max(0.9, baseW * fr[i]);
      const h = hh[i];
      boxC(R.wall, cx, y + h * 0.5, cz, w, h, w, i % 2 ? shade(b.style.base, 0.9) : b.style.base, 1, 0);
      /* 观景层玻璃带 */
      if (i < 2){
        for (const e of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
          const nx2 = e[0], nz2 = e[1];
          facadeQuad(R.glass, cx + nx2 * (w * 0.5 + 0.03), y + h * 0.54, cz + nz2 * (w * 0.5 + 0.03),
            nx2, nz2, w * 0.74, h * 0.4, null, 0xffe2a8, 0.9);
        }
      }
      /* 轮廓灯带：四边 */
      for (const e of [[0, 1], [0, -1], [1, 0], [-1, 0]]){
        const sx = e[0], sz = e[1];
        boxC(R.neon,
          cx + sx * (w * 0.5 + 0.05), y + h - 0.07, cz + sz * (w * 0.5 + 0.05),
          sx ? 0.12 : w + 0.16, 0.11, sz ? 0.12 : w + 0.16, color, 1, 0);
        boxC(R.neon,
          cx + sx * (w * 0.5 + 0.05), y + 0.12, cz + sz * (w * 0.5 + 0.05),
          sx ? 0.1 : w + 0.12, 0.08, sz ? 0.1 : w + 0.12, warmWhite(color, 0.35), 1, 0);
      }
      /* 四角竖向灯条 */
      for (const sx of [-1, 1]) for (const sz of [-1, 1]){
        boxC(R.neon, cx + sx * (w * 0.5 + 0.04), y + h * 0.5, cz + sz * (w * 0.5 + 0.04),
          0.1, h * 0.86, 0.1, color, 1, 0);
      }
      y += h;
    }
    /* 顶部桅杆 + 横担 + 红色呼吸障碍灯 */
    const mh = 6 + Math.max(0, (b.floorCount || 10) - 14) * 0.35;
    addAntenna(R, cx, y + 0.05, cz, Math.min(24, mh), rng, 0xff3b2f);
  }
  return {addHelipad, addLandmarkCrown, addRooftopBillboard};
}
