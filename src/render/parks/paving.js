function parkPaving(plan,kit,batch){
  const {WX, WZ, Y_LINE, Y_PAINT, Y_PATH, capH, freeRect, tileFreeAt, tileOpen}=plan;
  const {C, PAL, box, cyl, disc, flatQuad, flatQuadA, hash2, rotBox, top}=kit;
  function tread(u0,v0,u1,v1,y,col){
    if(!freeRect(u0,v0,u1,v1,batch.plot.noPave||null))return;
    y=Math.min(y,batch.plot.cap);
    const owner=bx(u0,v0,u1,v1,0,y,col);
    if(owner)(batch.plot.tops??=[]).push({owner,u0,v0,u1,v1,y,du:0,dv:0});
    return owner;
  }
  /* 局部盒子 */
  function bx(u0, v0, u1, v1, y0, h, col, bucket) {
    const H = capH(y0, h);
    if (H <= 0.004) return;
    const xa = WX(u0, v0), xb = WX(u1, v1), za = WZ(u0, v0), zb = WZ(u1, v1);
    return box(bucket || batch.detail.solid, Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), y0, H, col);
  }
  function bxC(u, v, w, d, y0, h, col, bucket) {
    bx(u - w / 2, v - d / 2, u + w / 2, v + d / 2, y0, h, col, bucket);
  }
  function cylL(u, v, r, y0, h, col, bucket, seg) {
    const H = capH(y0, h);
    if (H <= 0.004) return;
    cyl(bucket || batch.detail.solid, WX(u, v), WZ(u, v), r, r, y0, H, col, seg);
  }
  function rotBoxL(u, v, w, d, y0, h, theta, col, bucket) {
    const H = capH(y0, h);
    if (H <= 0.004) return;
    const ang = batch.plot.t ? (Math.PI / 2 - theta) : theta;
    rotBox(bucket || batch.detail.solid, WX(u, v), WZ(u, v), w, d, y0, H, ang, col);
  }
  function topL(u0, v0, u1, v1, y, col, bucket) {
    top(bucket || batch.detail.mark, WX(u0, v0), WZ(u0, v0), WX(u1, v1), WZ(u1, v1), y, col);
  }
  function discL(u, v, r, y, col, bucket, seg) {
    disc(bucket || batch.detail.mark, WX(u, v), WZ(u, v), r, y, col, seg);
  }

  /* 地面铺装：2×2 格一块，按格遮罩，永不盖 '=' 'y' '#' 'w2' 'V' */
  function edgeAlpha(u, v) {
    const w = batch.plot.feather || 0.85;
    const d = Math.min(u, batch.plot.L - u, v, batch.plot.S - v);
    return Math.max(0, Math.min(1, d / Math.max(0.05, w)));
  }
  function paintRect(u0, v0, u1, v1, col, alphaScale) {
    u0=Math.max(0,u0);v0=Math.max(0,v0);u1=Math.min(batch.plot.L,u1);v1=Math.min(batch.plot.S,v1);
    const b = batch.paint;
    const as = alphaScale == null ? 1 : alphaScale;
    for (let v = Math.floor(v0); v < v1; v += 2) {
      for (let u = Math.floor(u0); u < u1; u += 2) {
        const uu = Math.min(u + 2, Math.ceil(u1)), vv = Math.min(v + 2, Math.ceil(v1));
        // 靠近门口只裁掉实际占用的一格，不能把相邻几格的基层也挖掉。
        if(batch.plot.noPave&&!freeRect(u,v,uu,vv,batch.plot.noPave)){
          for(let j=v;j<vv;j++)for(let i=u;i<uu;i++)paintTile(i,j,col,as);
          continue;
        }
        /* 局部格 → 世界格：之前直接拿局部坐标查地面表，导致大多数地块被误判为禁区 */
        const xa = Math.floor(WX(u, v)), xb = Math.ceil(WX(uu, vv));
        const za = Math.floor(WZ(u, v)), zb = Math.ceil(WZ(uu, vv));
        let ok = true;
        for (let z = za; z < zb && ok; z++) {
          for (let x = xa; x < xb; x++) if (!tileOpen(x, z)) { ok = false; break; }
        }
        if (!ok) continue;
        /* 逐角 alpha：地块边缘 0.6–1 格渐隐，和 world3d 底图融合 */
        const a00 = edgeAlpha(u, v), a10 = edgeAlpha(uu, v);
        const a11 = edgeAlpha(uu, vv), a01 = edgeAlpha(u, vv);
        flatQuadA(b, [WX(u, v), WZ(u, v)], [WX(uu, v), WZ(uu, v)],
          [WX(uu, vv), WZ(uu, vv)], [WX(u, vv), WZ(u, vv)], Y_PAINT, col,
          a00 * as, a10 * as, a11 * as, a01 * as);
      }
    }
  }
  function paintTile(u, v, col, alpha=1) {
    if(!freeRect(u,v,u+1,v+1,batch.plot.noPave||null)||!tileFreeAt(u,v))return;
    const a0 = edgeAlpha(u, v), a1 = edgeAlpha(u + 1, v);
    const a2 = edgeAlpha(u + 1, v + 1), a3 = edgeAlpha(u, v + 1);
    flatQuadA(batch.paint, [WX(u, v), WZ(u, v)], [WX(u + 1, v), WZ(u + 1, v)],
      [WX(u + 1, v + 1), WZ(u + 1, v + 1)], [WX(u, v + 1), WZ(u, v + 1)], Y_PAINT, col, a0*alpha, a1*alpha, a2*alpha, a3*alpha);
  }
  /* 小径：按折线分段铺条带 + 关节圆盘（所以是折线而不是直穿） */
  function paintPath(pts, wid, col, y) {
    const yy = y == null ? Y_PATH : y;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const ax = WX(a[0], a[1]), az = WZ(a[0], a[1]);
      const bx2 = WX(b[0], b[1]), bz = WZ(b[0], b[1]);
      let dx = bx2 - ax, dz = bz - az;
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = -dz * wid / 2, nz = dx * wid / 2;
      flatQuad(batch.detail.mark, [ax + nx, az + nz], [bx2 + nx, bz + nz], [bx2 - nx, bz - nz], [ax - nx, az - nz], yy, col);
    }
    for (let i = 1; i < pts.length - 1; i++) {
      disc(batch.detail.mark, WX(pts[i][0], pts[i][1]), WZ(pts[i][0], pts[i][1]), wid / 2, yy, col, 8);
    }
  }
  /* 白线（水平细条，局部坐标） */
  function lineL(u0, v0, u1, v1, wid, col, y) {
    const xa = WX(u0, v0), za = WZ(u0, v0), xb = WX(u1, v1), zb = WZ(u1, v1);
    const dx = xb - xa, dz = zb - za, l = Math.hypot(dx, dz);
    if (l < 0.01) return;
    const nx = -dz / l * wid / 2, nz = dx / l * wid / 2;
    const yy = y == null ? Y_LINE : y;
    flatQuad(batch.detail.mark, [xa + nx, za + nz], [xb + nx, zb + nz], [xb - nx, zb - nz], [xa - nx, za - nz], yy, col);
  }
  /* 局部圆弧白线（球场三分线 / 中圈） */
  function arcL(cu, cv, r, wid, col, a0, a1, y) {
    const seg = Math.max(6, Math.round((a1 - a0) / 0.32));
    let prev = null;
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (a1 - a0) * i / seg;
      const p = [WX(cu + Math.cos(a) * r, cv + Math.sin(a) * r), WZ(cu + Math.cos(a) * r, cv + Math.sin(a) * r)];
      if (prev) {
        const dx = p[0] - prev[0], dz = p[1] - prev[1], l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l * wid / 2, nz = dx / l * wid / 2;
        flatQuad(batch.detail.mark, [prev[0] + nx, prev[1] + nz], [p[0] + nx, p[1] + nz],
          [p[0] - nx, p[1] - nz], [prev[0] - nx, prev[1] - nz], y == null ? Y_LINE : y, col);
      }
      prev = p;
    }
  }

  /* =========================================================
     通用场地 / 家具
     ========================================================= */

  /* 双色铺装分格：2×2 块棋盘 + 一圈深色收边 */
  const NO_BASE_PAVE = {
    market: 1, nightmarket: 1, tempmarket: 1, cafe: 1, newsstands: 1, bikeshare: 1,
    courtyard: 1, art: 1, setbackgarden: 1, fountain: 1
  };
  const NO_BASE_GRASS = {
    pocketpark: 1, dogpark: 1, opencinema: 1, setbackgarden: 1, maze: 1,
    communitygarden: 1, allotment: 1
  };
  function pavingJoints(step, col) {
    const L = batch.plot.L, S = batch.plot.S, c = C(col || PAL.paveC);
    for (let u = step; u < L - 0.2; u += step) lineL(u, 0.25, u, S - 0.25, 0.07, c, Y_PATH);
    for (let v = step; v < S - 0.2; v += step) lineL(0.25, v, L - 0.25, v, 0.07, c, Y_PATH);
  }
  function pavingBase(a, b, opt) {
    opt = opt || {};
    if (NO_BASE_PAVE[batch.plot.f.kind]&&!batch.plot.arcade&&!batch.plot.f.northWalk) { pavingJoints(3.0); return; }
    const L = batch.plot.L, S = batch.plot.S;
    const A = C(a || PAL.paveA), B = C(b || PAL.paveB);
    const band = opt.band == null ? 0.9 : opt.band;
    /* 广场/方形广场用半透明双色铺装：底图透出 30%，避免整块比周围暗 */
    const tint = (batch.plot.f.kind === 'plaza' || batch.plot.f.kind === 'squares') ? 0.72 : 1;
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        const c = ((u >> 1) + (v >> 1)) % 2 ? B : A;
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), c, tint);
      }
    }
    if (opt.border !== false && S >= 3 && L >= 3) {
      const edge = C(opt.edge || PAL.paveD);
      for (let u = 0; u < L; u += 1) {
        paintTile(u, 0, edge); paintTile(u, S - 1, edge);
      }
      for (let v = 1; v < S - 1; v += 1) {
        paintTile(0, v, edge); paintTile(L - 1, v, edge);
      }
    }
    /* 中央嵌线（可选） */
    if (opt.inlay && L >= 6 && S >= 6) {
      const c = C(opt.inlay);
      paintRect(L / 2 - 1.5, S / 2 - 1.5, L / 2 + 1.5, S / 2 + 1.5, c);
    }
    void band;
  }

  function grassEdgeBlend() {
    /* 在地块外侧 0.65 格铺一条 alpha 渐隐的草色带，软掉 'z' 与沥青的硬边 */
    const L = batch.plot.L, S = batch.plot.S, w = 0.65, alpha = 0.5;
    const c = C(PAL.grassB);
    const bands = [
      [-w, 0, 0, S, 0, 0, 1, 1],      /* W: u -w..0 */
      [L, L + w, 0, S, 1, 0, 0, 1],   /* E */
      [0, L, -w, 0, 0, 1, 1, 0],      /* N */
      [0, L, S, S + w, 0, 1, 1, 0]    /* S */
    ];
    for (let i = 0; i < bands.length; i++) {
      const b = bands[i];
      const u0 = b[0], u1 = b[1], v0 = b[2], v1 = b[3];
      let ok = true;
      for (let v = Math.floor(v0); v < Math.ceil(v1); v++) {
        for (let u = Math.floor(u0); u < Math.ceil(u1); u++) {
          if (!tileOpen(Math.floor(WX(u, v)), Math.floor(WZ(u, v)))) { ok = false; break; }
        }
        if (!ok) break;
      }
      if (!ok) continue;
      const xa = WX(u0, v0), za = WZ(u0, v0), xb = WX(u1, v1), zb = WZ(u1, v1);
      /* 靠地块内侧 alpha 0.5，外侧 0 */
      const inner = [WX(u0, v0), WZ(u0, v0)], outer = [WX(u1, v1), WZ(u1, v1)];
      void inner; void outer;
      const p0 = [WX(u0, v0), WZ(u0, v0)];
      const p1 = [WX(u1, v0), WZ(u1, v0)];
      const p2 = [WX(u1, v1), WZ(u1, v1)];
      const p3 = [WX(u0, v1), WZ(u0, v1)];
      const a0 = b[4] ? alpha : 0, a1 = b[5] ? alpha : 0, a2 = b[6] ? alpha : 0, a3 = b[7] ? alpha : 0;
      flatQuadA(batch.paint, p0, p1, p2, p3, Y_PAINT + 0.001, c, a0, a1, a2, a3);
      void xa; void xb; void za; void zb;
    }
  }
  function grassBase(tone) {
    if (NO_BASE_GRASS[batch.plot.f.kind]&&!batch.plot.arcade&&!batch.plot.f.northQuay&&batch.plot.zone!=='commercial') { grassEdgeBlend(); return; }
    const L = batch.plot.L, S = batch.plot.S;
    const A = C(tone || PAL.grassA), B = C(PAL.grassB), D = C(PAL.grassC);
    for (let v = 0; v < S; v += 3) {
      for (let u = 0; u < L; u += 3) {
        const n = hash2(u, v);
        paintRect(u, v, Math.min(u + 3, L), Math.min(v + 3, S), n > 0.62 ? B : (n < 0.24 ? D : A));
      }
    }
    // 为原来只有边缘过渡的绿地补足草皮，不消耗树木和长椅布局的随机序列。
    if(NO_BASE_GRASS[batch.plot.f.kind]){grassEdgeBlend();return;}
    /* 零星草斑 / 土斑 */
    const n = Math.min(10, Math.floor(L * S / 22));
    for (let i = 0; i < n; i++) {
      const u = 0.6 + batch.random() * (L - 1.2), v = 0.6 + batch.random() * (S - 1.2);
      paintTile(Math.floor(u), Math.floor(v), batch.random() > 0.5 ? C(PAL.grassC) : C(PAL.grassB));
    }
  }
  function dirtBase() {
    if (NO_BASE_GRASS[batch.plot.f.kind]) return;
    const L = batch.plot.L, S = batch.plot.S;
    const A = C(PAL.soil), B = C(PAL.soilB), D = C(PAL.soilC);
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        const n = hash2(u * 1.3, v * 0.7);
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), n > 0.55 ? B : (n < 0.25 ? D : A));
      }
    }
  }
  function pick(arr){return arr[Math.floor(batch.random()*arr.length)];}
  return {arcL, bx, bxC, cylL, dirtBase, discL, grassBase, lineL, paintPath, paintRect, paintTile,
    pavingBase, pick, rotBoxL, topL, tread};
}
