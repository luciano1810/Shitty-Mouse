function facadeCrowns(geometry,panels,equipment){
  const {boxC, cylY, facadeQuad}=geometry;
  const {addSignPanel}=panels;
  const {addAntenna}=equipment;
  const {clamp} = CityMath;
  const {shade} = ColorHex;
  const {polyBBox, edgeList, edgeForDir} = FacadeShape;
  function addTank(R, cx, y, cz, r, h, hex, domed){
    if(R.site)RoofPlan.item(R.site,'tank',cx,cz,r*2,r*2,y+h+(domed?r*.55:.18));
    cylY(R.metal, cx, y, cz, r, r, h, hex, 1, 12);
    cylY(R.metal, cx, y + h, cz, r * 1.03, r * 0.92, 0.18, shade(hex, 0.7), 1, 12);
    if (domed) cylY(R.metal, cx, y + h, cz, r * 0.98, 0.02, r * 0.55, shade(hex, 0.9), 1, 10);
    /* 梯子/箍带 */
    for (let i = 1; i < 4; i++){
      cylY(R.metal, cx, y + h * i / 4, cz, r * 1.02, r * 1.02, 0.06, 0x4a5055, 1, 12);
    }
    boxC(R.metal, cx + r + 0.08, y + h * 0.5, cz, 0.08, h * 0.9, 0.08, 0x3a3e42, 1, 0);
  }

  function addSawRoof(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1;
    const alongX = bb.w >= bb.d;
    const n = clamp(Math.floor((alongX ? bb.d : bb.w) / 3.2), 2, 8);
    const seg = (alongX ? bb.d : bb.w) / n;
    for (let i = 0; i < n; i++){
      const a = (alongX ? bb.z0 : bb.x0) + i * seg;
      const c = a + seg;
      const high = y + 1.45;
      const low = y + 0.1;
      if (alongX){
        /* 斜面：从低边 a 到高边 c */
        const nx = 0, nz = -0.82, ny = 0.57;
        R.wall.quad(
          bb.x0, low, a, bb.x0, high, c, bb.x1, high, c, bb.x1, low, a,
          0, 0, 1, 1, 0.34, 0.36, 0.36, nx, ny, nz
        );
        /* 北向采光玻璃 */
        R.glass.quad(
          bb.x0, low, c, bb.x1, low, c, bb.x1, high, c, bb.x0, high, c,
          0, 0, 1, 1, 0.36, 0.55, 0.62, 0, 0, 1
        );
        boxC(R.metal, (bb.x0 + bb.x1) * 0.5, high, c, bb.w, 0.12, 0.18, 0x4a5054, 1, 0);
      } else {
        const nx = -0.82, nz = 0, ny = 0.57;
        R.wall.quad(
          a, low, bb.z0, a, low, bb.z1, c, high, bb.z1, c, high, bb.z0,
          0, 0, 1, 1, 0.34, 0.36, 0.36, nx, ny, nz
        );
        R.glass.quad(
          c, low, bb.z0, c, high, bb.z0, c, high, bb.z1, c, low, bb.z1,
          0, 0, 1, 1, 0.36, 0.55, 0.62, 1, 0, 0
        );
        boxC(R.metal, c, high, (bb.z0 + bb.z1) * 0.5, 0.18, 0.12, bb.d, 0x4a5054, 1, 0);
      }
    }
    /* 屋脊梁 */
    boxC(R.metal, (bb.x0 + bb.x1) * 0.5, y + 1.62, (bb.z0 + bb.z1) * 0.5,
      alongX ? bb.w : 0.2, 0.16, alongX ? 0.2 : bb.d, 0x3d4246, 1, 0);
  }

  function addRooftopSign(b, R, top){
    if (!b.signSlot) return;
    const e = edgeForDir(edgeList(top.poly), b.entrance.dir);
    if (!e) return;
    const boardW = Math.min(e.len * 0.68, 7.8);
    const boardH = Math.max(0.56, boardW / 8);
    const cx = e.mx - e.nx * 1.0;
    const cz = e.mz - e.nz * 1.0;
    const baseY = top.y1;
    /* 支撑柱 */
    for (const s of [-1, 1]){
      const ox = cx + (e.dx / Math.max(0.001, e.len)) * s * boardW * 0.34;
      const oz = cz + (e.dz / Math.max(0.001, e.len)) * s * boardW * 0.34;
      boxC(R.metal, ox, baseY + (boardH + 1.4) * 0.5, oz, 0.16, boardH + 1.4, 0.16, 0x4a5056, 1, e.rot);
    }
    const cy = baseY + 1.4 + boardH * 0.5;
    boxC(R.wall, cx + e.nx * 0.02, cy, cz + e.nz * 0.02, boardW + 0.3, boardH + 0.2, 0.18, 0x171b20, 1, e.rot);
    boxC(R.metal, cx + e.nx * 0.12, baseY + 1.4 + boardH + 0.08, cz + e.nz * 0.12,
      boardW + 0.4, 0.1, 0.22, b.style.accent, 0.85, e.rot);
    addSignPanel(b, R.sign, cx + e.nx * 0.14, cy, cz + e.nz * 0.14, e.nx, e.nz, boardW, boardH);
    /* 顶部两盏小灯 */
    for (const s of [-1, 1]){
      facadeQuad(R.neon,
        cx + e.nx * 0.18 + (e.dx / Math.max(0.001, e.len)) * s * boardW * 0.4,
        baseY + 1.4 - 0.08,
        cz + e.nz * 0.18 + (e.dz / Math.max(0.001, e.len)) * s * boardW * 0.4,
        e.nx, e.nz, 0.28, 0.12, null, 0xffd27a, 1);
    }
  }

  function addHotelCrown(b, R, top){
    const y = top.y1;
    const poly = top.poly;
    const edges = edgeList(poly);
    /* 双层冠顶灯环 */
    for (let ring = 0; ring < 2; ring++){
      const yy = y + 0.35 + ring * 1.15;
      const grow = 0.12 + ring * 0.16;
      for (const e of edges){
        boxC(R.neon, e.mx + e.nx * (0.16 + grow), yy, e.mz + e.nz * (0.16 + grow),
          e.len + 0.4, 0.12, 0.16, ring ? 0xffb45e : 0xffd9a0, 1, e.rot);
      }
    }
    /* 冠顶竖向鳍片 */
    for (const e of edges){
      const n = clamp(Math.floor(e.len / 2.2), 2, 7);
      for (let i = 0; i < n; i++){
        const t = (i + 0.5) / n;
        const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
        facadeQuad(R.neon, px + e.nx * 0.2, y + 1.5, pz + e.nz * 0.2,
          e.nx, e.nz, 0.13, 2.9, null, 0xffc46a, 0.95);
      }
    }
    /* 中央小冠 */
    const bb = polyBBox(poly);
    cylY(R.glass, (bb.x0 + bb.x1) * 0.5, y + 0.1, (bb.z0 + bb.z1) * 0.5,
      Math.min(bb.w, bb.d) * 0.3, Math.min(bb.w, bb.d) * 0.16, 2.6, 0xffe2b0, 0.9, 8);
    cylY(R.metal, (bb.x0 + bb.x1) * 0.5, y + 2.7, (bb.z0 + bb.z1) * 0.5,
      Math.min(bb.w, bb.d) * 0.18, 0.05, 1.2, 0xc8a46a, 1, 8);
    boxC(R.neon, (bb.x0 + bb.x1) * 0.5, y + 4.0, (bb.z0 + bb.z1) * 0.5,
      0.18, 0.18, 0.18, 0xffd27a, 1, 0);
  }

  function addOfficeCrown(b, R, top, rng){
    const y = top.y1;
    const bb = polyBBox(top.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 顶框：四角柱 + 两道灯环 */
    const w = bb.w * 0.72, d = bb.d * 0.72;
    for (const s of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
      RoofPlan.item(R.site,null,cx+s[0]*w*.5,cz+s[1]*d*.5,.16,.16,y+4.2);
      boxC(R.metal, cx + s[0] * w * 0.5, y + 2.1, cz + s[1] * d * 0.5,
        0.16, 4.2, 0.16, 0x4d555c, 1, 0);
    }
    for (let r = 0; r < 2; r++){
      const yy = y + 0.8 + r * 2.6;
      boxC(R.neon, cx, yy, cz - d * 0.5, w, 0.17, 0.16, b.style.signColor, 1, 0);
      boxC(R.neon, cx, yy, cz + d * 0.5, w, 0.17, 0.16, b.style.signColor, 1, 0);
      boxC(R.neon, cx - w * 0.5, yy, cz, 0.16, 0.17, d, b.style.signColor, 1, 0);
      boxC(R.neon, cx + w * 0.5, yy, cz, 0.16, 0.17, d, b.style.signColor, 1, 0);
    }
    /* 天线 / 尖顶 */
    const mast = b.style.roof === 'spire' ? Math.min(28, 8 + b.height * 0.18) : 7 + rng() * 9;
    addAntenna(R, cx, y + 0.2, cz, mast, rng, b.landmark ? 0xff3b2f : 0xff6a3a);
    /* 观景环 */
    if (b.landmark || b.floorCount >= 24){
      for (const e of edgeList(top.poly)){
        boxC(R.neon, e.mx + e.nx * 0.2, y - 1.3, e.mz + e.nz * 0.2,
          e.len, 0.12, 0.14, 0xbfe6ff, 1, e.rot);
      }
    }
  }
  return {addHotelCrown, addOfficeCrown, addRooftopSign, addSawRoof, addTank};
}
