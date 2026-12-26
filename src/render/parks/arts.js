function parkArts(plan,kit,paving,fixtures,gardens,batch){
  const {WX, WZ, Y_PATH}=plan;
  const {C, PAL, box, cone, disc, flatQuad, glowDisc, quad, shade}=kit;
  const {bx, bxC, cylL, discL, grassBase, lineL, pavingBase, rotBoxL, topL}=paving;
  const {benchAt, kioskAt, lampAt, lightPoles, shrubAt, umbrellaAt, vRing}=fixtures;
  const {perimeter, ringFlatC}=gardens;
  /* ---------------- 公共艺术 ---------------- */
  function specArt() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveB, PAL.paveA, { border: true, edge: PAL.paveD });
    if (L * S <= 8) {
      const cu2 = L / 2, cv2 = S / 2, R2 = Math.min(1.2, L * 0.28, S * 0.28);
      bxC(cu2, cv2, R2 * 2, R2 * 2, 0, 0.34, C(PAL.paveLight));
      bxC(cu2, cv2, R2 * 1.5, R2 * 1.5, 0.34, 0.08, C(PAL.paveC));
      const form2 = Math.abs(batch.plot.f.seed || 0) % 3;
      if (form2 === 0) {
        for (let i = 0; i < 4; i++) rotBoxL(cu2, cv2, R2 * 1.2, R2 * 0.8, 0.42 + i * 0.2, 0.16, i * 0.4, C(i % 2 ? PAL.blue : PAL.teal));
      } else if (form2 === 1) {
        vRing(cu2, cv2, 1, 0, R2 * 0.85, R2 * 0.6, 0.42, C(PAL.orange));
      } else {
        for (let i = 0; i < 3; i++) cone(batch.detail.solid, WX(cu2 + (i - 1) * 0.18, cv2), WZ(cu2 + (i - 1) * 0.18, cv2), 0.16, 0.42, 1.0 + i * 0.3, C(i % 2 ? PAL.purple : PAL.teal), 6);
      }
      glowDisc(batch.detail.add, WX(cu2, cv2), WZ(cu2, cv2), 1.3, 0.12, [0.3, 0.45, 0.55], 8);
      return;
    }
    const cu = L / 2, cv = S / 2;
    const base = Math.min(1.6, L * 0.3, S * 0.3);
    discL(cu, cv, base * 1.25, Y_PATH, C(PAL.paveC), null, 16);
    ringFlatC(cu, cv, base * 1.05, base * 1.25, Y_PATH + 0.004, C(PAL.paveLight), 16);
    /* 基座 */
    const py = 0.36;
    bxC(cu, cv, base * 1.35, base * 1.35, 0, py, C(PAL.paveLight));
    bxC(cu, cv, base * 1.15, base * 1.15, py, 0.08, C(PAL.paveC));
    const topY = py + 0.08;
    /* 铭牌（自发光小条） */
    bx(cu - 0.28, cv + base * 0.68, cu + 0.28, cv + base * 0.68 + 0.04, topY - 0.2, 0.14, C(PAL.glowWarm), batch.detail.glow);
    /* 三种形态 */
    const form = Math.abs(batch.plot.f.seed || 0) % 3;
    if (form === 0) {
      /* 叠板 */
      let y = topY;
      for (let i = 0; i < 5; i++) {
        const w = base * (1.5 - i * 0.18), d = base * (0.94 - i * 0.1), h = 0.32 + i * 0.04;
        rotBoxL(cu, cv, w, d, y, h, i * 0.42 + 0.2, C(i % 2 ? PAL.blue : PAL.teal));
        y += h + 0.03;
      }
      bxC(cu, cv, 0.5, 0.5, y, 0.5, C(PAL.metalB));
    } else if (form === 1) {
      /* 立环 */
      const r = Math.min(0.98, Math.max(0.62, S * 0.24));
      vRing(cu, cv, 1, 0, r, r * 0.76, topY, C(PAL.orange));
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU;
        const u = cu + Math.cos(a) * (r + 0.02), v = cv + Math.sin(a) * 0.02;
        const yyy = topY + r + Math.sin(a) * r;
        box(batch.detail.glow, WX(u, v) - 0.04, WZ(u, v) - 0.04, WX(u, v) + 0.04, WZ(u, v) + 0.04, yyy - 0.04, 0.08, C(PAL.glowWarm));
      }
    } else {
      /* 尖簇 */
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + 0.3, rad = 0.16 + (i % 2) * 0.18;
        const u = cu + Math.cos(a) * rad, v = cv + Math.sin(a) * rad;
        cone(batch.detail.solid, WX(u, v), WZ(u, v), 0.19 - i * 0.018, topY, 1.0 + i * 0.32,
          C([PAL.purple, PAL.teal, PAL.blue, PAL.purple, PAL.teal][i]), 6);
      }
      cylL(cu, cv, 0.5, topY, 0.1, C(PAL.paveC), null, 10);
    }
    /* 洗墙灯：地面光池 + 竖向发光条 */
    const upN = (L >= 7 && S >= 7) ? 4 : 2;
    for (let i = 0; i < upN; i++) {
      const a = i / upN * TAU + Math.PI / 4;
      const u = cu + Math.cos(a) * base * 1.5, v = cv + Math.sin(a) * base * 1.5;
      box(batch.detail.glow, WX(u, v) - 0.08, WZ(u, v) - 0.08, WX(u, v) + 0.08, WZ(u, v) + 0.08, 0.08, 0.14, C(PAL.glowCool));
      glowDisc(batch.detail.add, WX(u, v), WZ(u, v), 1.0, 0.12, [0.12, 0.24, 0.32], 7);
    }
    glowDisc(batch.detail.add, WX(cu, cv), WZ(cu, cv), base * 1.2, 0.12, [0.1, 0.085, 0.06], 9);
    /* 坐凳 */
    if (S >= 6.4) benchAt(cu, Math.min(S - 1.1, cv + base + 1.4), Math.PI);
    if (L >= 8.2) benchAt(Math.max(1.2, cu - base - 1.7), cv, Math.PI / 2);
  }

  // 共用一圈剖面顶点。压顶直接连接外墙和池内衬，水面伸入内衬下沿。
  function basinRim(cx,cz,outer,inner,small){
    const cap=small?.493:.51,stone=C(PAL.paveLight),glaze=shade(C(PAL.teal),1.04);
    glaze.finish=SURFACE3.codes.ceramic;
    const sides=small?16:20;
    function ring(i){
      const a=i/sides*TAU,c=Math.cos(a),s=Math.sin(a);
      const k=small?1/Math.max(Math.abs(c),Math.abs(s)):1;
      const at=(r,h)=>[cx+r*c*k,h,cz+r*s*k];
      return [at(outer-.018,small?.416:0),at(outer-.018,cap-.073),at(outer,cap-.05),
        at(outer,cap-.016),at(outer-.017,cap),at(inner+.017,cap),at(inner,cap-.016),
        at(inner,small?.417:.32)];
    }
    let edge=ring(0);
    for(let i=1;i<=sides;i++){
      const next=ring(i);
      const colours=[C(PAL.paveC),C(PAL.concreteD),stone,stone,
        i%2?glaze:shade(stone,1.16),stone,C(PAL.blueD)];
      for(let j=0;j<colours.length;j++)
        quad(batch.detail.solid,edge[j],edge[j+1],next[j+1],next[j],colours[j]);
      edge=next;
    }
  }

  /* ---------------- 喷泉 ---------------- */
  function specFountain() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveB, PAL.paveLight, { border: true, edge: PAL.paveD });
    const cu = L / 2, cv = S / 2;
    const R=PlotSurface.fountainRadius(L,S);
    const fountain=CITYPARTS.asset('fountain','park');
    CITYPARTS.frame(fountain,()=>{
    if (R < 0.8) {
      /* 极小地块：壁泉 + 水盘 */
      bxC(cu, cv, 1.2, 1.2, 0, 0.42, C(PAL.paveLight));
      const x=WX(cu,cv),z=WZ(cu,cv),r=.506;
      basinRim(x,z,.618,.502,true);
      flatQuad(batch.detail.water,[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r],.46,C(PAL.water));
      batch.jets.push({ owner:fountain, fid: batch.plot.f.id, x: WX(cu, cv), z: WZ(cu, cv), y: 0.46, h: 1.2, r: 0.05, phase: 0.0 });
      return;
    }
    basinRim(WX(cu,cv),WZ(cu,cv),R,R-.354,false);
    /* 水面 */
    disc(batch.detail.water, WX(cu, cv), WZ(cu, cv), R - 0.35, 0.36, C(PAL.water), 20);
    /* 中央水盘 */
    cylL(cu, cv, 0.44, 0.36, 0.34, C(PAL.paveLight), null, 10);
    cylL(cu, cv, 0.34, 0.7, 0.12, C(PAL.waterLight), null, 10);
    cylL(cu, cv, 0.2, 0.82, 0.55, C(PAL.paveC), null, 8);
    cylL(cu, cv, 0.42, 1.37, 0.12, C(PAL.paveLight), null, 10);
    cylL(cu, cv, 0.08, 1.49, 0.35, C(PAL.metalB), null, 6);
    /* 分股水柱（动态 mesh 在 build 后创建） */
    const jets = [{ a: 0, r: 0, h: 1.9 }, { a: 0, r: 0, h: 2.6 }];
    for (let i = 0; i < 6; i++) {
      jets.push({ a: i / 6 * TAU, r: R * 0.52, h: 1.25 + (i % 3) * 0.18 });
    }
    for (let i = 0; i < jets.length; i++) {
      const j = jets[i];
      batch.jets.push({ owner:fountain,
        fid: batch.plot.f.id,
        x: WX(cu + Math.cos(j.a) * j.r, cv + Math.sin(j.a) * j.r),
        z: WZ(cu + Math.cos(j.a) * j.r, cv + Math.sin(j.a) * j.r),
        y: 0.38, h: j.h, r: 0.07 + (i > 1 ? 0.03 : 0), phase: i * 0.7
      });
    }
    /* 水花光晕 */
    glowDisc(batch.detail.add, WX(cu, cv), WZ(cu, cv), R * 0.6, 0.4, [0.12, 0.26, 0.32], 14);
    glowDisc(batch.detail.add, WX(cu, cv), WZ(cu, cv), R * 1.05, 0.12, [0.1, 0.2, 0.24], 14);
    });
    if(R<.8)return;
    /* 池边坐凳 + 灯 */
    if (S >= 4.4) {
      benchAt(cu, Math.min(S - 0.9, cv + R + 0.85), Math.PI);
      benchAt(cu, Math.max(0.9, cv - R - 0.85), 0);
    }
    lampAt(0.8, 0.8, 4.2);
    lampAt(L - 0.8, S - 0.8, 4.2);
  }

  /* ---------------- 水池 / 泳池 ---------------- */
  function specPool() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveLight, PAL.paveB, { border: true, edge: PAL.paveD });
    const u0 = 1.0, v0 = 1.0, u1 = L - 1.0, v1 = S - 1.0;
    if (u1 - u0 < 1.2 || v1 - v0 < 1.2) {
      topL(0.6, 0.6, L - 0.6, S - 0.6, Y_PATH, C(PAL.water));
      return;
    }
    /* 池底 + 池壁 */
    topL(u0, v0, u1, v1, Y_PATH + 0.004, C(PAL.waterDeep));
    const cop = 0.34;
    bx(u0 - cop, v0 - cop, u1 + cop, v0, 0, 0.24, C(PAL.white));
    bx(u0 - cop, v1, u1 + cop, v1 + cop, 0, 0.24, C(PAL.white));
    bx(u0 - cop, v0, u0, v1, 0, 0.24, C(PAL.white));
    bx(u1, v0, u1 + cop, v1, 0, 0.24, C(PAL.white));
    /* 池边瓷砖：棋盘格 */
    const tw = 0.42;
    for (let u = u0 - cop; u < u1 + cop; u += tw) {
      for (let v = v0 - cop; v < v1 + cop; v += tw) {
        const inside = u >= u0 && u < u1 && v >= v0 && v < v1;
        if (inside) continue;
        const c = ((Math.floor(u / tw) + Math.floor(v / tw)) % 2) ? C(PAL.teal) : C(PAL.white);
        topL(u, v, Math.min(u + tw, u1 + cop), Math.min(v + tw, v1 + cop), 0.245, c);
      }
    }
    /* 水面：略低于池边 */
    topL(u0 + 0.02, v0 + 0.02, u1 - 0.02, v1 - 0.02, 0.2, C(PAL.water));
    /* 泳道线（水下） */
    const lanes = Math.max(2, Math.floor((v1 - v0) / 2.0));
    for (let i = 1; i < lanes; i++) {
      const v = v0 + (v1 - v0) * i / lanes;
      lineL(u0 + 0.35, v, u1 - 0.35, v, 0.12, C(PAL.waterLight), 0.18);
    }
    /* 扶梯 */
    const lu = u0 + 0.55;
    bxC(lu, v0 + 0.5, 0.07, 0.07, 0.2, 0.95, C(PAL.metalB));
    bxC(lu + 0.5, v0 + 0.5, 0.07, 0.07, 0.2, 0.95, C(PAL.metalB));
    bx(lu, v0 + 0.47, lu + 0.5, v0 + 0.53, 1.12, 0.06, C(PAL.metalB));
    /* 躺椅 + 伞 + 花箱 */
    if (S >= 4.4 && L >= 5) {
      for (let i = 0; i < 2; i++) {
        const u = u1 - 0.9 - i * 1.5, v = v1 + cop + 0.6;
        if (v > S - 0.7) continue;
        rotBoxL(u, v, 0.62, 1.55, 0.24, 0.12, 0, C(PAL.white));
        rotBoxL(u, v - 0.55, 0.62, 0.5, 0.36, 0.5, 0, C(PAL.white));
      }
      if (L >= 8) umbrellaAt(u1 - 1.6, Math.min(S - 0.9, v1 + 0.9), 1.1, { a: PAL.blue, b: PAL.white });
    }
    if (L >= 6) {
      bxC(u0 + 0.7, Math.max(0.7, v0 - 0.7), 0.8, 0.5, 0, 0.42, C(PAL.woodB));
      shrubAt(u0 + 0.7, Math.max(0.7, v0 - 0.7), 0.6, PAL.hedgeB);
    }
    /* 泳池灯 */
    lampAt(0.7, 0.7, 3.8, { cool: true, pool: 2.6 });
    if (L >= 8) lampAt(L - 0.7, S - 0.7, 3.8, { cool: true, pool: 2.6 });
  }

  /* ---------------- 露天影院 ---------------- */
  function specOpenCinema() {
    const L = batch.plot.L, S = batch.plot.S;
    grassBase(PAL.grassA);
    /* 银幕：立于短边 */
    const sw = Math.min(S * 0.78, L * 0.55, 6.2);
    const sh = Math.min(3.6, sw * 0.52);
    const su = Math.max(1.2, L * 0.16), sv = S / 2;
    bxC(su - 0.35, sv - sw / 2 - 0.25, 0.22, 0.22, 0, sh + 1.4, C(PAL.metalD));
    bxC(su - 0.35, sv + sw / 2 + 0.25, 0.22, 0.22, 0, sh + 1.4, C(PAL.metalD));
    bx(su - 0.3, sv - sw / 2 - 0.2, su - 0.16, sv + sw / 2 + 0.2, sh + 0.5, 0.16, C(PAL.metalD));
    /* 幕布：白底 + 三色画面（自发光） */
    const face = su + 0.02;
    bx(face, sv - sw / 2, face + 0.08, sv + sw / 2, 0.6, sh, C(PAL.white), batch.detail.glow);
    bx(face + 0.09, sv - sw / 2 + 0.2, face + 0.11, sv + sw / 2 - 0.2, 0.75, sh * 0.3, C(PAL.blueD), batch.detail.glow);
    bx(face + 0.09, sv - sw / 2 + 0.4, face + 0.11, sv + sw / 2 - 0.4, 0.75 + sh * 0.32, sh * 0.26, C(PAL.purple), batch.detail.glow);
    bx(face + 0.09, sv - sw / 2 + 0.8, face + 0.11, sv + sw / 2 - 0.8, 0.75 + sh * 0.6, sh * 0.24, C(PAL.orange), batch.detail.glow);
    /* 银幕光晕 */
    glowDisc(batch.detail.add, WX(face, sv), WZ(face, sv), sh * 1.1, 0.12, [0.4, 0.5, 0.62], 18);
    /* 阶梯座席（长凳排） */
    const rows = Math.max(2, Math.min(5, Math.floor((L - su - 1.8) / 2.0)));
    for (let r = 0; r < rows; r++) {
      const u = su + 2.0 + r * 1.9;
      if (u > L - 0.9) break;
      const len = Math.min(sw * 0.9, S - 1.4);
      benchAt(u, S / 2, Math.PI / 2, { len: len, col: PAL.wood });
      if (r % 2 === 0) glowDisc(batch.detail.add, WX(u, S / 2), WZ(u, S / 2), 1.4, 0.12, [0.3, 0.4, 0.4], 8);
    }
    /* 放映棚 */
    if (L >= 8) {
      const pu = L - 1.4, pv = S / 2;
      bxC(pu, pv, 1.7, 1.7, 0, 2.4, C(PAL.woodB));
      bxC(pu, pv, 1.9, 1.9, 2.4, 0.1, C(PAL.metalD));
      bxC(pu - 0.85, pv, 0.06, 0.3, 1.9, 0.22, C(PAL.glowWarm), batch.detail.glow);
      topL(pu - 0.8, pv - 0.8, pu + 0.8, pv + 0.8, 2.52, C(PAL.paveC));
    }
    /* 零食亭 + 串灯 + 围栏 */
    if (S >= 4.4) {
      kioskAt(1.2, 1.2, 0, 1.9, 1.3, 2.2, { col: PAL.hedgeB, a: PAL.red, b: PAL.white, cool: true });
    }
    lightPoles(1.0, S - 0.6, L - 1.0, S - 0.6, 3.0, Math.min(12, Math.floor(L / 2)));
    if (L >= 5) perimeter('fence', 0.9, { side: 1, w: 2.2 });
  }
  return {specArt, specFountain, specOpenCinema, specPool};
}
