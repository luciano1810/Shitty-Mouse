function parkSports(cityPart,plan,kit,paving,fixtures,gardens,batch){
  const {WX, WZ, Y_DECAL, Y_LINE, Y_PATH, fits, freeRect, roomFor}=plan;
  const {C, PAL, blob, flatQuad, hash2, quad}=kit;
  const {arcL, bx, bxC, cylL, grassBase, lineL, paintRect, paintTile, rotBoxL, topL, tread}=paving;
  const {barrelAt, benchAt, chainFence, hedgeSeg, lampAt, parkLampAt, treeAt, vRing}=fixtures;
  const {perimeter, rampL}=gardens;
  function specMaze() {
    const L = batch.plot.L, S = batch.plot.S;
    /* 地面先铺碎石，让绿篱纹样从上面看得清 */
    const gravel = C(PAL.curb), dark = C(PAL.paveC);
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), hash2(u, v) > 0.5 ? gravel : dark);
      }
    }
    const pitch = 2.0;
    const nx = Math.max(3, Math.floor((L - 1.2) / pitch));
    const ny = Math.max(3, Math.floor((S - 1.2) / pitch));
    const oU = (L - nx * pitch) / 2, oV = (S - ny * pitch) / 2;
    const hW = [], vW = [], vis = [];
    for (let i = 0; i < nx; i++) {
      hW.push(new Array(ny + 1).fill(1));
      vis.push(new Array(ny).fill(0));
    }
    for (let i = 0; i <= nx; i++) vW.push(new Array(ny).fill(1));
    const si = nx >> 1, sj = ny >> 1;
    const stack = [[si, sj]];
    vis[si][sj] = 1;
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const i = cur[0], j = cur[1];
      const nb = [];
      if (i > 0 && !vis[i - 1][j]) nb.push([i - 1, j]);
      if (i < nx - 1 && !vis[i + 1][j]) nb.push([i + 1, j]);
      if (j > 0 && !vis[i][j - 1]) nb.push([i, j - 1]);
      if (j < ny - 1 && !vis[i][j + 1]) nb.push([i, j + 1]);
      if (!nb.length) { stack.pop(); continue; }
      const nx2 = nb[Math.floor(batch.random() * nb.length)];
      const ni = nx2[0], nj = nx2[1];
      if (ni > i) vW[i + 1][j] = 0;
      else if (ni < i) vW[i][j] = 0;
      else if (nj > j) hW[i][j + 1] = 0;
      else if (nj < j) hW[i][j] = 0;
      vis[ni][nj] = 1;
      stack.push([ni, nj]);
    }
    /* 打掉少量内墙，形成回路，避免全死胡同 */
    const loops = Math.max(1, Math.round(nx * ny / 7));
    for (let k = 0; k < loops; k++) {
      if (batch.random() > 0.5) {
        const i = 1 + Math.floor(batch.random() * (nx - 1)), j = Math.floor(batch.random() * ny);
        if (i < nx) vW[i][j] = 0;
      } else {
        const j = 1 + Math.floor(batch.random() * (ny - 1)), i = Math.floor(batch.random() * nx);
        if (j < ny) hW[i][j] = 0;
      }
    }
    /* 入口 */
    const gateI = nx >> 1;
    hW[gateI][0] = 0;
    const gateU = oU + (gateI + 0.5) * pitch;
    /* 中心小广场：清掉中心格的两面墙 + 喷泉雕塑 */
    const ci = Math.floor(nx / 2), cj = Math.floor(ny / 2);
    if (ci + 1 < nx) vW[ci + 1][cj] = 0;
    if (cj + 1 < ny) hW[ci][cj + 1] = 0;
    /* 墙体 */
    const H = 1.6, TH = 0.55;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i < nx; i++) {
        if (!hW[i][j]) continue;
        hedgeSeg(oU + i * pitch + 0.02, oV + j * pitch, oU + (i + 1) * pitch - 0.02, oV + j * pitch, H, TH);
      }
    }
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j < ny; j++) {
        if (!vW[i][j]) continue;
        hedgeSeg(oU + i * pitch, oV + j * pitch + 0.02, oU + i * pitch, oV + (j + 1) * pitch - 0.02, H, TH);
      }
    }
    /* 入口门柱 + 地贴箭头 */
    const e0 = [gateU - 1.05, 0.15], e1 = [gateU + 1.05, 0.15];
    bxC(e0[0], e0[1], 0.24, 0.24, 0, 2.0, C(PAL.woodB));
    bxC(e1[0], e1[1], 0.24, 0.24, 0, 2.0, C(PAL.woodB));
    bxC(gateU, 0.2, 2.3, 0.16, 2.0, 0.28, C(PAL.woodL));
    topL(gateU - 0.55, 0.55, gateU + 0.55, 2.1, Y_PATH, C(PAL.glowWarm));
    /* 中心雕塑 */
    const cu = oU + (ci + 0.5) * pitch, cv = oV + (cj + 0.5) * pitch;
    cylL(cu, cv, 0.62, 0, 0.45, C(PAL.paveC), null, 10);
    cylL(cu, cv, 0.5, 0.45, 0.06, C(PAL.paveLight), null, 10);
    cylL(cu, cv, 0.14, 0.5, 1.1, C(PAL.metalB), null, 8);
    blob(batch.detail.solid, WX(cu, cv), WZ(cu, cv), 1.55, 0.42, 0.8, C(PAL.glowWarm));
    parkLampAt(oU + 0.5, oV + 0.5);
    parkLampAt(oU + nx * pitch - 0.5, oV + 0.5);
    /* 外围留一圈草地，压住碎石边界 */
    for (let u = 0; u < L; u++) {
      paintTile(u, 0, C(PAL.grassA)); paintTile(u, S - 1, C(PAL.grassA));
    }
  }

  /* ---------------- 宠物公园 ---------------- */
  function specDogPark() {
    const L = batch.plot.L, S = batch.plot.S;
    grassBase(PAL.grassA);
    /* 场地中央压实土（只占中间，不盖满草坪） */
    if (S >= 3.4 && L >= 5) {
      topL(2.2, 1.6, L - 2.2, S - 1.6, Y_PATH, C(PAL.soil));
      for (let i = 0; i < 8; i++) {
        const u = 2.6 + batch.random() * (L - 5.2), v = 2.0 + batch.random() * (S - 4.0);
        paintTile(Math.floor(u), Math.floor(v), C(PAL.soilC));
      }
    }
    if (L >= 5 && S >= 3.2) {
      chainFence(0.35, 0.35, L - 0.35, 0.35, 1.35);
      chainFence(L - 0.35, 0.35, L - 0.35, S - 0.35, 1.35);
      chainFence(.35,.35,.35,S-.35,1.35);
      const gw = Math.min(2.65,Math.max(1.95,L*.33));
      const g0 = L / 2 - gw / 2, g1 = L / 2 + gw / 2;
      chainFence(0.35, S - 0.35, g0, S - 0.35, 1.35);
      chainFence(g1, S - 0.35, L - 0.35, S - 0.35, 1.35);
      /* 双层门斗 */
      const dv=S-1.75,wing=(gw-1.32)*.5;
      chainFence(g0,dv,g0+wing,dv,1.35);
      chainFence(g1-wing,dv,g1,dv,1.35);
      chainFence(g0, S - 0.35, g0, dv, 1.35);
      chainFence(g1, S - 0.35, g1, dv, 1.35);
      bxC(g0, S - 0.35, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
      bxC(g1, S - 0.35, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
      bxC(g0, dv, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
      bxC(g1, dv, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
    } else if (L >= 4) {
      perimeter('fence', 1.2, { side: 2, w: 1.6 });
    }
    /* 敏捷训练：跳栏 / 圆环 / 坡道 / 绕杆 */
    const vMid = Math.max(1.4, S * 0.42);
    if (L >= 4.4) {
      const hu = 1.6;
      bxC(hu, vMid - 0.55, 0.1, 0.1, 0, 0.95, C(PAL.woodB));
      bxC(hu, vMid + 0.55, 0.1, 0.1, 0, 0.95, C(PAL.woodB));
      bxC(hu, vMid, 0.08, 1.2, 0.72, 0.1, C(PAL.white));
    }
    if (L >= 6.4) {
      const ru = 3.2;
      const ringR = Math.min(0.58, S * 0.18);
      vRing(ru, vMid, 0, 1, ringR, ringR * 0.16, 0.45, C(PAL.blue));
      bxC(ru, vMid - ringR - 0.12, 0.1, 0.1, 0, 1.1, C(PAL.metalD));
      bxC(ru, vMid + ringR + 0.12, 0.1, 0.1, 0, 1.1, C(PAL.metalD));
    }
    if (L >= 8.6 && S >= 4) {
      rampL(4.6, vMid - 0.7, 6.4, vMid + 0.7, 0, 0.8, 0, PAL.woodL);
      /* 绕杆 */
      for (let i = 0; i < 4 && 7.2+i*.62+.045<=L; i++) {
        bxC(7.2 + i * 0.62, vMid, 0.09, 0.09, 0, 1.1, C(PAL.yellow));
      }
    }
    /* 隧道：两道半圆拱 + 顶棚条 */
    if (L >= 10.5 && S >= 4) {
      const tu = 9.4, tv = Math.min(S - 1.2, vMid + 1.2);
      for (let e = 0; e < 2; e++) {
        const u = tu - 0.9 + e * 1.8;
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (i + 0.5) / 5;
          bxC(u, tv + Math.cos(a) * 0.62, 0.16, 0.16, 0.35 + Math.sin(a) * 0.62, 0.16, C(PAL.purple));
        }
      }
      for (let i = 0; i < 4; i++) {
        bxC(tu - 0.72 + i * 0.48, tv, 0.16, 1.15, 0.92, 0.09, C(PAL.purple));
      }
    }
    /* 水站 / 长椅 / 树 */
    if (L >= 3.4) {
      barrelAt(L - 1.1, 1.1, { water: true });
      cylL(L - 1.1, 1.7, 0.3, 0, 0.16, C(PAL.water), null, 8);
    }
    if (S >= 3.6) benchAt(L - 1.4, S - 1.4, Math.PI * 0.5);
    treeAt(1.1, S - 1.1, 0.95, 0);
    if (L >= 7) treeAt(L * 0.5, S - 1.0, 0.85, 0);
    if (L >= 9) treeAt(L - 2.4, S - 1.0, 0.8, 2);
    /* 一只小狗剪影，卖用途 */
    if (L >= 5 && S >= 3) dogAt(L * 0.62, S * 0.5, 0.3);
    parkLampAt(0.9, S - 0.9);
  }
  function dogAt(u, v, th) {
    const c = C(PAL.trunkB), c2 = C(PAL.white);
    const ca = Math.cos(th), sa = Math.sin(th);
    function P(a) { return [u + ca * a, v + sa * a]; }
    const p = P(0);
    bxC(p[0], p[1], 0.5, 0.24, 0.28, 0.26, c);
    const ph = P(0.3);
    bxC(ph[0], ph[1], 0.26, 0.22, 0.5, 0.24, c);
    bxC(ph[0] + ca * 0.16, ph[1] + sa * 0.16, 0.12, 0.14, 0.56, 0.08, c2);
    for (let s = -1; s <= 1; s += 2) {
      const pp = P(-0.16 + s * 0.1);
      bxC(pp[0], pp[1] - 0.1, 0.07, 0.07, 0, 0.3, c);
      bxC(pp[0], pp[1] + 0.1, 0.07, 0.07, 0, 0.3, c);
    }
    const pt = P(-0.3);
    bxC(pt[0], pt[1], 0.28, 0.06, 0.46, 0.07, c);
  }

  /* ---------------- 儿童游乐场 ---------------- */
  function specPlayground() {
    const L = batch.plot.L, S = batch.plot.S;
    /* 彩色橡胶地垫：2×2 一色块 */
    const cols = [C(PAL.rubber1), C(PAL.rubber2), C(PAL.rubber3), C(PAL.rubber4)];
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        const c = cols[(Math.floor(u / 2) + Math.floor(v / 2) * 2) % 4];
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), c);
      }
    }
    /* 深色安全边 */
    for (let u = 0; u < L; u++) { paintTile(u, 0, C(PAL.rubberD)); paintTile(u, S - 1, C(PAL.rubberD)); }
    for (let v = 1; v < S - 1; v++) { paintTile(0, v, C(PAL.rubberD)); paintTile(L - 1, v, C(PAL.rubberD)); }
    const big = L >= 9 && S >= 5.5;
    /* 沙坑 */
    const sw = Math.min(2.6, L * 0.34), sd = Math.min(2.4, S * 0.42);
    const su = 1.05 + sw / 2, sv = 1.05 + sd / 2;
    if (L >= 4 && S >= 3.2 && fits(su,sv,sw,sd,.55) &&
        roomFor(WX(su,sv),WZ(su,sv),Math.max(sw,sd)*.53,'sandpit')) {
      CITYPARTS.group('sandpit',()=>{
        tread(su-sw/2,sv-sd/2,su+sw/2,sv+sd/2,.28,C(PAL.woodB));
        topL(su-sw/2+.14,sv-sd/2+.14,su+sw/2-.14,sv+sd/2-.14,.283,C(PAL.sand));
        bxC(su+sw*.18,sv-sd*.12,.22,.22,.283,.2,C(PAL.blue));
        bxC(su-sw*.2,sv+sd*.15,.06,.5,.283,.05,C(PAL.yellow));
      },'park');
    }
    /* 滑梯按出口落地区排布，狭长场地沿长边放置。 */
    if(big)slideAt(Math.min(5.4,L*.56),1.66,Math.PI*.5,1);
    else if(L>=7&&S>=4)slideAt(L-3.74,S*.54,0,.82);
    /* 秋千 */
    if (big) swingAt(L-2.26,2.05,0,1);
    else if(L>=5&&S>=3)swingAt(L-2.04,S*.5,0,.85);
    /* 弹簧摇马 */
    if (S >= 3.2) springAt(1.2, S - 1.1, 0);
    /* 攀爬架 */
    if (big) domeAt(L-2.26,S-1.68,.9);
    /* 长椅 + 园灯 */
    if (S >= 4.6 && L >= 8) benchAt(Math.max(5.4,L*.55), S-.9, Math.PI, { len: 1.5, col: PAL.blue });
    parkLampAt(L - 0.7, 0.7);
    if (L >= 8) parkLampAt(0.7, S - 0.7);
    /* 低栏 */
    if (L >= 5 && S >= 3.4) perimeter('fence', 0.62, { side: 2, at: L-3.35, w: 1.8 });
  }
  /* 滑梯：平台 + 梯子 + 斜面 + 侧栏 */
  function slideAt(u, v, theta, s) {
    s = s || 1;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const topY = 1.45 * s;
    const tw = 0.9 * s;
    const mid=P(1.18*s+.19,0);
    if(!fits(mid[0],mid[1],3.36*s+1.02,1.34,topY+1.24,theta)||
       !roomFor(WX(...mid),WZ(...mid),1.42*s,'slide'))return;
    /* 平台四腿 */
    for (let i = -1; i <= 1; i += 2) for (let k = -1; k <= 1; k += 2) {
      const p = P(i * tw / 2, k * tw / 2);
      bxC(p[0], p[1], 0.11, 0.11, 0, topY, C(PAL.metalD));
    }
    const p0 = P(0, 0);
    bxC(p0[0], p0[1], tw, tw, topY, 0.1, C(PAL.yellow));
    /* 顶棚 */
    for (let i = -1; i <= 1; i += 2) {
      const p = P(i * tw / 2, 0);
      bxC(p[0], p[1], 0.08, 0.08, topY + 0.1, 1.05, C(PAL.metalD));
    }
    bxC(p0[0], p0[1], tw + 0.3, tw + 0.3, topY + 1.12, 0.1, C(PAL.red));
    /* 梯子 */
    const l0 = P(-tw / 2 - 0.16, -0.28), l1 = P(-tw / 2 - 0.16, 0.28);
    bxC(l0[0], l0[1], 0.07, 0.07, 0, topY, C(PAL.metalB));
    bxC(l1[0], l1[1], 0.07, 0.07, 0, topY, C(PAL.metalB));
    for (let i = 1; i <= 5; i++) {
      const p = P(-tw / 2 - 0.16, 0);
      bxC(p[0], p[1], 0.07, 0.56, i * topY / 6, 0.05, C(PAL.metalB));
    }
    /* 斜面 */
    const a0 = P(tw / 2 + 0.05, 0), a1 = P(tw / 2 + 2.35 * s, 0);
    const halfW = 0.34 * s;
    const perp = [-sa, ca];
    const A0 = [WX(a0[0] + perp[0] * halfW, a0[1] + perp[1] * halfW), WZ(a0[0] + perp[0] * halfW, a0[1] + perp[1] * halfW)];
    const A1 = [WX(a0[0] - perp[0] * halfW, a0[1] - perp[1] * halfW), WZ(a0[0] - perp[0] * halfW, a0[1] - perp[1] * halfW)];
    const B0 = [WX(a1[0] + perp[0] * halfW, a1[1] + perp[1] * halfW), WZ(a1[0] + perp[0] * halfW, a1[1] + perp[1] * halfW)];
    const B1 = [WX(a1[0] - perp[0] * halfW, a1[1] - perp[1] * halfW), WZ(a1[0] - perp[0] * halfW, a1[1] - perp[1] * halfW)];
    const yA = topY + 0.06, yB = 0.22;
    quad(batch.detail.solid, [A0[0], yA, A0[1]], [B0[0], yB, B0[1]], [B1[0], yB, B1[1]], [A1[0], yA, A1[1]], C(PAL.blue));
    /* 侧栏 */
    quad(batch.detail.solid, [A0[0], yA, A0[1]], [B0[0], yB, B0[1]], [B0[0], yB + 0.22, B0[1]], [A0[0], yA + 0.22, A0[1]], C(PAL.yellow));
    quad(batch.detail.solid, [A1[0], yA, A1[1]], [B1[0], yB, B1[1]], [B1[0], yB + 0.22, B1[1]], [A1[0], yA + 0.22, A1[1]], C(PAL.yellow));
    /* 滑梯出口小平台 */
    topL(a1[0] - 0.5, a1[1] - 0.6, a1[0] + 0.5, a1[1] + 0.6, Y_PATH + 0.01, C(PAL.sand));
  }
  /* 秋千：A 形架 + 2 个座椅 */
  function swingAt(u, v, theta, s) {
    s = s || 1;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const h = 2.35 * s, halfL = 1.35 * s, spread = 0.72 * s;
    if(!fits(u,v,halfL*2+.21,spread*2+.74,h+.11,theta)||
       !roomFor(WX(u,v),WZ(u,v),halfL+.1,'swing'))return;
    for (let e = -1; e <= 1; e += 2) {
      for (let k = -1; k <= 1; k += 2) {
        const base = P(e * halfL, k * spread);
        const top = P(e * halfL, 0);
        /* 斜腿用两点间的薄板 */
        const bx0 = WX(base[0], base[1]), bz0 = WZ(base[0], base[1]);
        const tx = WX(top[0], top[1]), tz = WZ(top[0], top[1]);
        quad(batch.detail.solid, [bx0 - 0.06, 0, bz0], [bx0 + 0.06, 0, bz0], [tx + 0.05, h, tz], [tx - 0.05, h, tz], C(PAL.metalB));
        quad(batch.detail.solid, [bx0, 0, bz0 - 0.06], [bx0, 0, bz0 + 0.06], [tx, h, tz + 0.05], [tx, h, tz - 0.05], C(PAL.metalB));
      }
    }
    const t0 = P(-halfL, 0), t1 = P(halfL, 0);
    bxC((t0[0] + t1[0]) / 2, (t0[1] + t1[1]) / 2, halfL * 2, 0.1, h, 0.1, C(PAL.metalD));
    /* 两个座 */
    for (let k = -1; k <= 1; k += 2) {
      const p = P(k * halfL * 0.42, 0);
      for (let c = -1; c <= 1; c += 2) {
        const q = P(k * halfL * 0.42, c * 0.22);
        bxC(q[0], q[1], 0.035, 0.035, 0.72, h - 0.72, C(PAL.metalB));
      }
      bxC(p[0], p[1], 0.46, 0.52, 0.66, 0.07, C(PAL.red));
    }
  }
  /* 弹簧摇马 */
  function springAt(u, v, theta) {
    if(!fits(u,v,.92,.55,.82)||!roomFor(WX(u,v),WZ(u,v),.46,'spring'))return;
    cylL(u, v, 0.28, 0, 0.1, C(PAL.metalD), null, 8);
    for (let i = 0; i < 3; i++) {
      cylL(u, v, 0.1, 0.1 + i * 0.1, 0.09, i % 2 ? C(PAL.metalB) : C(PAL.metal), null, 6);
    }
    const p = [u, v];
    bxC(p[0], p[1], 0.6, 0.26, 0.42, 0.24, C(PAL.yellow));
    bxC(p[0] + 0.28, p[1], 0.26, 0.22, 0.54, 0.22, C(PAL.orange));
    bxC(p[0] + 0.38, p[1], 0.12, 0.14, 0.62, 0.08, C(PAL.white));
    bxC(p[0] + 0.02, p[1], 0.05, 0.4, 0.66, 0.05, C(PAL.metalD));
    void theta;
  }
  /* 攀爬穹顶：三个相交竖圆环 */
  function domeAt(u, v, r) {
    if(!fits(u,v,2*r,2*r,2*r)||!roomFor(WX(u,v),WZ(u,v),r,'dome'))return;
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      vRing(u, v, Math.cos(a), Math.sin(a), r, r-.057, 0, C(PAL.yellow));
    }
    for (let i = 0; i < 4; i++) {
      bxC(u + Math.cos(i * Math.PI / 2) * r * 0.72, v + Math.sin(i * Math.PI / 2) * r * 0.72, 0.07, 0.07, 0, 0.4, C(PAL.metalD));
    }
  }

  /* ---------------- 篮球 / 网球 / 滑板 ---------------- */
  // 两条长边各留一扇可步行的门，避开篮板和球网的基座。
  function courtFence(L,S,h){
    const gate=Math.min(2.7,L*.30),half=.88;
    for(const [v,u] of [[.3,gate],[S-.3,L-gate]]){
      chainFence(.3,v,u-half,v,h);
      chainFence(u+half,v,L-.3,v,h);
      for(const x of [u-half,u+half])if(fits(x,v,.13,.13,1.14))
        bxC(x,v,.13,.13,.89,.25,C(batch.plot.accent));
    }
    for(const u of [.3,L-.3])chainFence(u,.3,u,S-.3,h);
  }
  function specBasketball() {
    const L = batch.plot.L, S = batch.plot.S;
    const court = C(PAL.courtA), inner = C(PAL.courtB);
    paintRect(0, 0, L, S, court);
    const m = 0.85, u0 = m, u1 = L - m, v0 = m, v1 = S - m;
    topL(u0, v0, u1, v1, Y_PATH, inner);
    const cu = L / 2, cv = S / 2;
    const w = 0.13, white = C(PAL.line);
    /* 边界 */
    lineL(u0, v0, u1, v0, w, white); lineL(u1, v0, u1, v1, w, white);
    lineL(u1, v1, u0, v1, w, white); lineL(u0, v1, u0, v0, w, white);
    /* 中线 + 中圈 */
    lineL(cu, v0, cu, v1, w, white);
    arcL(cu, cv, Math.min(1.9, (v1 - v0) * 0.22), w, white, 0, TAU, Y_LINE + 0.002);
    /* 禁区 + 罚球圈 + 三分 */
    const keyW = Math.min(3.6, (v1 - v0) * 0.56);
    const keyL = Math.min(4.2, (u1 - u0) * 0.28);
    const r3 = Math.min(3.6, (v1 - v0) * 0.46, (u1 - u0) * 0.3);
    for (let e = 0; e < 2; e++) {
      const sgn = e === 0 ? 1 : -1;
      const ub = e === 0 ? u0 : u1;
      const ue = ub + sgn * keyL;
      lineL(ub, cv - keyW / 2, ue, cv - keyW / 2, w, white);
      lineL(ub, cv + keyW / 2, ue, cv + keyW / 2, w, white);
      lineL(ue, cv - keyW / 2, ue, cv + keyW / 2, w, white);
      arcL(ue, cv, keyW / 2, w, white, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, sgn > 0 ? Math.PI / 2 : Math.PI * 1.5);
      /* 三分弧：以篮筐为圆心 */
      const basket = ub + sgn * 1.15;
      const a0 = sgn > 0 ? -1.12 : Math.PI - 1.12;
      const a1 = sgn > 0 ? 1.12 : Math.PI + 1.12;
      arcL(basket, cv, r3, w, white, a0, a1);
      /* 篮架：立柱在底线外，悬臂伸进场地 */
      hoopAt(ub+sgn*1.2,cv,sgn,3.55);
    }
    /* 围网 + 场边长椅 */
    if(L>=7&&S>=5)courtFence(L,S,3.3);
    if (S >= 6.5) benchAt(cu, S - 0.9, Math.PI, { len: 2.0, col: PAL.wood });
    lampAt(0.8, 0.8, 5.2);
    lampAt(L - 0.8, S - 0.8, 5.2);
  }
  function hoopAt(boardU, v, sgn, h) {
    const metal = C(PAL.metalD);
    const poleU = boardU - sgn * 1.36;
    if(!fits((poleU+boardU)/2,v,1.54,1.4,h+.35))return;
    bxC(poleU, v, 0.17, 0.17, 0, h + 0.35, metal);
    /* 悬臂 */
    bxC((poleU + boardU) / 2, v, Math.abs(boardU - poleU) + 0.1, 0.12, h - 0.1, 0.12, C(PAL.metalB));
    /* 篮板 */
    bxC(boardU, v, 0.07, 1.35, h - 0.9, 0.92, C(PAL.white));
    bxC(boardU + sgn * 0.05, v, 0.03, 0.6, h - 0.78, 0.36, C(PAL.red));
    /* 篮圈（圆环，不是圆盘） */
    const rimY = h - 0.5;
    const rimU = boardU + sgn * 0.32;
    // 篮圈水平，网沿圈下挂。桥架与背板在同一局部坐标内。
    bxC(boardU+sgn*.093,v,.18,.124,rimY-.04,.05,C(PAL.orange));
    for(let j=0;j<12;j++){
      const a=(j+.5)*TAU/12;
      rotBoxL(rimU+Math.cos(a)*.238,v+Math.sin(a)*.238,.132,.026,
        rimY-.013,.026,a+Math.PI/2,C(PAL.orange));
    }
    /* 网：6 根细线 */
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      const x = WX(rimU + Math.cos(a) * .23, v + Math.sin(a) * .23);
      const z = WZ(rimU + Math.cos(a) * .23, v + Math.sin(a) * .23);
      const x2 = WX(rimU + Math.cos(a) * 0.15, v + Math.sin(a) * 0.15);
      const z2 = WZ(rimU + Math.cos(a) * 0.15, v + Math.sin(a) * 0.15);
      quad(batch.detail.solid, [x, rimY, z], [x2, rimY - 0.36, z2], [x2 + 0.02, rimY - 0.36, z2], [x + 0.02, rimY, z], C(PAL.white));
      quad(batch.detail.solid, [x, rimY, z], [x2, rimY - 0.36, z2], [x2, rimY - 0.36, z2 + 0.02], [x, rimY, z + 0.02], C(PAL.white));
    }
  }

  function specTennis() {
    const L = batch.plot.L, S = batch.plot.S;
    paintRect(0, 0, L, S, C(PAL.tennisA));
    const m = 0.9, u0 = m, u1 = L - m, v0 = m, v1 = S - m;
    topL(u0, v0, u1, v1, Y_PATH, C(PAL.tennisB));
    const cu = L / 2, cv = S / 2, white = C(PAL.line), w = 0.11;
    lineL(u0, v0, u1, v0, w, white); lineL(u1, v0, u1, v1, w, white);
    lineL(u1, v1, u0, v1, w, white); lineL(u0, v1, u0, v0, w, white);
    /* 单打边线 */
    const sv = Math.min(1.1, (v1 - v0) * 0.16);
    lineL(u0, v0 + sv, u1, v0 + sv, w, white);
    lineL(u0, v1 - sv, u1, v1 - sv, w, white);
    /* 发球线 + 中线 */
    const su = Math.min(3.4, (u1 - u0) * 0.3);
    lineL(cu - su, v0 + sv, cu - su, v1 - sv, w, white);
    lineL(cu + su, v0 + sv, cu + su, v1 - sv, w, white);
    lineL(cu - su, cv, cu + su, cv, w, white);
    /* 球网 */
    netAt(cu, v0 + 0.1, v1 - 0.1, Math.min(1.0, 0.6 + (v1 - v0) * 0.05));
    /* 围网 + 长椅 */
    if(L>=8&&S>=6)courtFence(L,S,3.6);
    benchAt(cu, S - 0.85, Math.PI);
    lampAt(0.8, 0.8, 5.4);
    lampAt(L - 0.8, S - 0.8, 5.4);
  }
  function netAt(u, v0, v1, h) {
    if(!fits(u,(v0+v1)/2,.14,v1-v0+.14,h+.25))return;
    const post = C(PAL.metalD);
    const x0=WX(u,v0),z0=WZ(u,v0),x1=WX(u,v1),z1=WZ(u,v1);
    cityPart((x0+x1)/2,(z0+z1)/2,Math.abs(x1-x0)+.04,
      Math.abs(z1-z0)+.04,.1,h-.1);
    bxC(u, v0, 0.12, 0.12, 0, h + 0.25, post);
    bxC(u, v1, 0.12, 0.12, 0, h + 0.25, post);
    /* 网面：深色 + 白色顶带 */
    const x = WX(u, v0), z = WZ(u, v0), x2 = WX(u, v1), z2 = WZ(u, v1);
    quad(batch.detail.mesh, [x, 0.3, z], [x, h, z], [x2, h, z2], [x2, 0.3, z2], [0.22, 0.26, 0.3]);
    quad(batch.detail.solid, [x, h, z], [x, h + 0.1, z], [x2, h + 0.1, z2], [x2, h, z2], C(PAL.white));
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const xx = x + (x2 - x) * t, zz = z + (z2 - z) * t;
      quad(batch.detail.solid, [xx - 0.015, 0.3, zz - 0.015], [xx + 0.015, 0.3, zz + 0.015],
        [xx + 0.015, h, zz + 0.015], [xx - 0.015, h, zz - 0.015], [0.4, 0.44, 0.48]);
    }
  }

  function specSkate() {
    const L = batch.plot.L, S = batch.plot.S;
    paintRect(0, 0, L, S, C(PAL.concrete));
    for (let v = 0; v < S; v += 3) {
      for (let u = 0; u < L; u += 3) {
        if (hash2(u, v) > 0.72) paintRect(u, v, Math.min(u + 3, L), Math.min(v + 3, S), C(PAL.concreteD));
      }
    }
    /* 涂鸦地贴 */
    const gcol = [PAL.pink, PAL.teal, PAL.yellow, PAL.orange, PAL.purple];
    for (let i = 0; i < 4; i++) {
      const u = .7 + batch.random() * (L - 2), v = 1 + batch.random() * (S - 2);
      const c = C(gcol[i % gcol.length]);
      const w0 = 0.5 + batch.random() * 0.6;
      if(!freeRect(u-.2,v,u+1.2,v+.9,batch.plot.noPave||null))continue;
      flatQuad(batch.detail.mark, [WX(u, v), WZ(u, v)], [WX(u + 1.2, v + 0.3), WZ(u + 1.2, v + 0.3)],
        [WX(u + 0.9, v + 0.9), WZ(u + 0.9, v + 0.9)], [WX(u - 0.2, v + 0.6), WZ(u - 0.2, v + 0.6)], Y_DECAL, c);
      void w0;
    }
    /* 四分之一管：北侧 */
    const endV=Math.min(S*.55,3.2);
    if (S >= 4 && freeRect(1,.5,3.52,endV)) {
      const h = Math.min(2.0, S * 0.4);
      const seg = 4;
      CITYPARTS.group('skateRamp',()=>{
        for (let i = 0; i < seg; i++) {
          rampL(1.0+i*.62,.5,1.0+(i+1)*.62,endV,h*i/seg,h/seg,0,i%2?PAL.concrete:PAL.concreteD);
        }
        bx(3.43,.5,3.52,endV,h-.06,.085,C(PAL.metalB));
        // 压条沿坡顶横向布置，涂鸦四个顶点都贴着斜面。
        const paint=(u,v)=>[WX(u,v),(u-1)*h/(seg*.62)+.004,WZ(u,v)];
        const v1=Math.min(endV-.08,2.4);
        quad(batch.detail.mark,paint(1.05,1.4),paint(1.05,v1),paint(3.2,v1),paint(3.2,1.4),C(PAL.purple));
      },'park');
    }
    /* 碗池：抬起的池沿 + 四面内坡 */
    if (L >= 8 && S >= 5 && freeRect(L-4.4,S-3.6,L-.9,S-.9)) {
      const bu0 = L - 4.4, bu1 = L - 0.9, bv0 = S - 3.6, bv1 = S - 0.9;
      const rimH = 0.55;
      tread(bu0,bv0,bu1,bv0+.28,rimH,C(PAL.concreteD));
      tread(bu0,bv1-.28,bu1,bv1,rimH,C(PAL.concreteD));
      tread(bu0,bv0+.28,bu0+.28,bv1-.28,rimH,C(PAL.concreteD));
      tread(bu1-.28,bv0+.28,bu1,bv1-.28,rimH,C(PAL.concreteD));
      const iu0 = bu0 + 0.3, iu1 = bu1 - 0.3, iv0 = bv0 + 0.3, iv1 = bv1 - 0.3;
      rampL(iu0, iv0, iu0 + 1.0, iv1, 0, 0.34, 0, PAL.concrete,true);
      rampL(iu1 - 1.0, iv0, iu1, iv1, 0, 0.34, 0, PAL.concrete);
      rampL(iu0, iv0, iu1, iv0 + 0.9, 0, 0.3, 1, PAL.concreteD,true);
      rampL(iu0, iv1 - 0.9, iu1, iv1, 0, 0.3, 1, PAL.concreteD);
      topL(iu0 + 1.0, iv0 + 0.9, iu1 - 1.0, iv1 - 0.9, Y_PATH, C(PAL.concreteD));
    }
    /* 台阶 + 扶手 */
    const su=Math.min(4.6,L-2.35),sv=.9;
    if (L>=6 && S>=3 && (L<8||S>=6) && freeRect(su,sv,su+2.2,sv+1.35)) {
      for (let i = 0; i < 3; i++) {
        tread(su,sv+i*.45,su+2.2,sv+(i+1)*.45,.16*(i+1),C(PAL.concrete));
      }
      bxC(su + 0.1, sv + 0.6, 0.08, 0.08, 0.32, 1.08, C(PAL.metalD));
      bxC(su + 0.1, sv + 1.3, 0.08, 0.08, 0.48, 0.92, C(PAL.metalD));
      bx(su + 0.05, sv + 0.55, su + 0.15, sv + 1.35, 1.4, 0.06, C(PAL.metalB));
    }
    /* 栏杆 */
    if (L >= 5) {
      const ru = 1.0, rv = S - 1.1;
      bxC(ru, rv, 0.09, 0.09, 0, 0.85, C(PAL.metalD));
      bxC(ru + 2.4, rv, 0.09, 0.09, 0, 0.85, C(PAL.metalD));
      bx(ru, rv - 0.04, ru + 2.4, rv + 0.04, 0.8, 0.07, C(PAL.yellow));
    }
    /* 灯 */
    lampAt(L - 0.7, 0.7, 4.6, { cool: true });
    if (L >= 8) lampAt(0.7, S - 0.7, 4.6, { cool: true });
  }
  slideAt=CITYPARTS.wrap('park','slide',slideAt);
  swingAt=CITYPARTS.wrap('park','swing',swingAt);
  springAt=CITYPARTS.wrap('park','spring',springAt);
  domeAt=CITYPARTS.wrap('park','dome',domeAt);
  hoopAt=CITYPARTS.wrap('park','hoop',hoopAt);
  netAt=CITYPARTS.wrap('park','net',netAt);
  return {specBasketball, specDogPark, specMaze, specPlayground, specSkate, specTennis};
}
