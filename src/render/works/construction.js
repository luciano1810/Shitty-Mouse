function worksConstruction(materials,fixtures){
  const {C, SIGN, shadeC}=materials;
  const {axisOpt, bar3, hoarding}=fixtures;
  /* =========================================================
     2. 施工工地 construction
     ========================================================= */
  function genConstruction(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('dirt');
    /* 场地内碎石作业带 */
    s.flat(L * 0.5, Math.min(S - 0.5, 1.4), L * 0.55, 0.9, 0.052, '#5a574c', 'solid');
    var hcol = ['#2f5b6e', '#77786e', '#35604d', '#535b57'];
    r(); // 保留旧工地选围板色时的种子顺序。
    var big = L >= 6.5 && S >= 5.2;
    var gateU = Math.min(L * 0.24, 3.2);
    var gateW = Math.min(3.4, Math.max(1.8, L * 0.24));
    /* 围挡 */
    if (S >= 4.2) {
      var ins = 0.28;
      /* 前侧（v=ins）留大门 */
      if (gateU > 0.9) hoarding(s, ins, ins, gateU - gateW / 2, ins, 2.35, { colors: hcol, tile: SIGN.construction, face: '-v' });
      hoarding(s, gateU + gateW / 2, ins, L - ins, ins, 2.35, { colors: hcol, tile: SIGN.adCity, face: '-v' });
      hoarding(s, ins, S - ins, L - ins, S - ins, 2.35, { colors: hcol, tile: SIGN.adWorks, face: '-v' });
      if (S - 2 * ins > 2.2) {
        hoarding(s, ins, ins + 1.4, ins, S - ins, 2.35, { colors: hcol, tile: false });
        hoarding(s, L - ins, ins + 1.4, L - ins, S - ins, 2.35, { colors: hcol, tile: false });
      }
      /* 大门立柱 + 横梁 + 警示灯 */
      s.box(gateU - gateW / 2, ins, 0.24, 0.24, 0.02, 2.8, C.steel, { family: 'metal' });
      s.box(gateU + gateW / 2, ins, 0.24, 0.24, 0.02, 2.8, C.steel, { family: 'metal' });
      s.box(gateU, ins, gateW, 0.18, 2.62, 0.2, C.yellow);
      s.box(gateU - gateW / 2, ins, 0.16, 0.16, 2.82, 0.12, C.redglow, { family: 'glow', flatColor: true });
      s.box(gateU + gateW / 2, ins, 0.16, 0.16, 2.82, 0.12, C.redglow, { family: 'glow', flatColor: true });
      s.sign(gateU, ins - 0.12, 2.9, Math.min(2.4, gateW), 0.52, '-v', SIGN.noEntry);
      s.decal(gateU, 1.3, gateW * 0.8, 1.5, '#19140f');
    } else {
      /* 窄条：沿后侧一道彩钢围挡 */
      hoarding(s, 0.3, S - 0.3, L - 0.3, S - 0.3, 2.15, { colors: hcol, tile: SIGN.construction, face: '-v' });
      if (L > 3) {
        hoarding(s, 0.3, 0.35, 0.3, S - 0.3, 2.15, { colors: hcol, tile: false });
        hoarding(s, L - 0.3, 0.35, L - 0.3, S - 0.3, 2.15, { colors: hcol, tile: false });
      }
      s.box(0.55, 0.55, 0.2, 0.2, 2.1, 0.13, C.redglow, { family: 'glow', flatColor: true });
    }

    /* 塔吊：大场地用塔式桁架，小场地用迷你塔吊 */
    var craneU, craneV;
    if (big) {
      var cj = 2.9;
      craneU = Math.max(3.9, L * 0.55);
      var jib = Math.min(L * 0.36, 8.2, L - craneU - 0.9);
      craneV = S * 0.62;
      buildTowerCrane(s, craneU, craneV, Math.max(2.4, jib), cj, 10.5 + r() * 3.6, r);
    } else {
      craneU = Math.max(1.25, L - 1.7);
      craneV = Math.max(0.8, S - 0.82);
      buildMiniCrane(s, craneU, craneV, Math.max(0.7, Math.min(2.2, L - craneU - 0.35)), 4.2 + r() * 1.4);
    }

    /* 脚手架 */
    if (L >= 9 && S >= 5.0) {
      buildScaffold(s, Math.min(L - 2.6, 3.2), S - 1.15, Math.min(6.2, L * 0.48), 4.5);
    }
    /* 临时板房 */
    if (L >= 7 && S >= 4.0) {
      var fu = L - 1.85, fv = 1.35;
      if (Math.abs(fu - craneU) > 1.6) {
        siteOffice(s, fu, fv, 2.7, 2.2, 4.4);
      }
    }
    /* 材料堆 */
    var msu = Math.min(L * 0.28, 3.0), msv = S * 0.34;
    if (L >= 4.5 && S >= 3.0) {
      /* 沙堆 */
      var sr = Math.min(1.45, S * 0.22);
      s.cone(msu, Math.max(sr + 0.35, msv), sr, 0.04, sr * 0.82, C.sand, { seg: 9 });
      s.cone(msu - sr * 0.3, Math.max(sr + 0.35, msv) + sr * 0.25, sr * 0.6, 0.03, sr * 0.5, shadeC(C.sand, 0.88), { seg: 8 });
    }
    if (L >= 5 && S >= 3.2) {
      /* 砖垛 */
      brickStack(s, Math.min(L * 0.44, 3.8), S * 0.28, r);
      /* 钢管捆 */
      steelPipes(s, Math.min(L * 0.6, 5.0), Math.max(1.3, Math.min(2.6, S * 0.28)), 3.0);
    }
    if (big) {
      /* 砖垛第二组 + 水泥袋 */
      brickStack(s, Math.min(L * 0.38, 4.2), S * 0.55, r);
      for (var ci = 0; ci < 4; ci++) {
        s.box(L * 0.74 + (ci % 2) * 0.55, 2.2 + Math.floor(ci / 2) * 0.6, 0.55, 0.42, 0.04, 0.26, '#b7ad94');
      }
    }
    /* 锥桶 */
    var cones = [[gateU - gateW / 2 - 0.5, 0.95], [gateU + gateW / 2 + 0.5, 0.95], [L * 0.5, 1.25]];
    for (var cj2 = 0; cj2 < cones.length; cj2++) {
      if (cones[cj2][0] > 0.4 && cones[cj2][0] < L - 0.4 && cones[cj2][1] < S - 0.4) {
        s.cone(cones[cj2][0], cones[cj2][1], 0.21, 0.03, 0.55, C.orange, { seg: 7 });
        s.cyl(cones[cj2][0], cones[cj2][1], 0.14, 0.24, 0.09, C.white, { seg: 7 });
      }
    }
    /* 地面轮胎印 / 泥渍 */
    s.decal(L * 0.45, S * 0.5, L * 0.5, 0.7, '#2a2018', 0.061);
    s.decal(L * 0.55, S * 0.72, L * 0.34, 0.5, '#2a2018', 0.062);
    /* 入口灯 */
    s.pool(gateU, 1.4, 3.0, '#ffbd6a', 'warm');
  }
  function siteOffice(s, u, v, w, d, h) {
    s.platform(u,v,w+.3,d+.3,.2,C.concreteD);
    s.box(u, v, w, d, 0.2, h - 0.2, C.offwhite);
    s.box(u, v, w + 0.22, d + 0.22, h, 0.16, C.blue);
    s.box(u, v, w + 0.1, d + 0.1, h - 0.5, 0.1, C.blueL);
    /* 门 */
    s.box(u - w * 0.26, v + d / 2 + 0.02, 0.78, 0.05, 0.22, 1.95, C.dark, { family: 'metal' });
    s.box(u - w * 0.26, v + d / 2 + 0.05, 0.08, 0.06, 1.1, 0.14, C.steelXL, { family: 'metal' });
    /* 窗（暖光） */
    s.box(u + w * 0.16, v + d / 2 + 0.02, 0.95, 0.06, 1.25, 0.85, C.screen);
    s.box(u + w * 0.16, v + d / 2 + 0.055, 0.82, 0.03, 1.33, 0.68, C.warm, { family: 'glow', flatColor: true });
    s.box(u + w * 0.4, v + d / 2 + 0.02, 0.5, 0.06, 1.25, 0.85, C.screen);
    s.box(u + w * 0.4, v + d / 2 + 0.055, 0.4, 0.03, 1.33, 0.68, C.warm, { family: 'glow', flatColor: true });
    /* 空调外机 */
    s.box(u + w * 0.34, v - d / 2 - 0.18, 0.75, 0.32, 0.55, 0.55, C.concreteL, { family: 'metal' });
    /* 门口灯 */
    s.box(u - w * 0.26, v + d / 2 + 0.12, 0.28, 0.14, 2.35, 0.16, C.warm, { family: 'glow', flatColor: true });
    s.pool(u - w * 0.26, v + d / 2 + 0.6, 2.6, '#ffbc6e', 'warm');
    s.sign(u + w * 0.02, v + d / 2 + 0.04, h - 0.68, Math.min(2.1, w * 0.8), 0.48, '+v', SIGN.materials);
  }
  function brickStack(s, u, v, r) {
    var rows = 3, cols = 4, layers = 2 + (r() > 0.5 ? 1 : 0);
    for (var l = 0; l < layers; l++) {
      for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
        s.box(u + (i - (cols - 1) / 2) * 0.52 + (l % 2 ? 0.1 : 0), v + (j - (rows - 1) / 2) * 0.36,
          0.48, 0.32, 0.04 + l * 0.24, 0.22, (i + j + l) % 3 === 0 ? shadeC(C.brick, 0.86) : C.brick);
      }
    }
  }
  function steelPipes(s, u, v, len) {
    var rows = 2, cols = 4, rad = 0.14;
    var aopt = axisOpt(s, 'u'); aopt.seg = 7; aopt.family = 'metal';
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
      var x = u + (i - (cols - 1) / 2) * 0.3, yv = v + (j - (rows - 1) / 2) * 0.3;
      s.cylC(x, yv, rad, 0.24 + (j % 2) * 0.29, len, i % 3 === 0 ? C.steelXL : C.steelL, aopt);
    }
    /* 垫木 */
    s.box(u - len * 0.32, v, 0.18, 1.0, 0.03, 0.14, C.wood);
    s.box(u + len * 0.32, v, 0.18, 1.0, 0.03, 0.14, C.wood);
  }
  /* ---------- 正确的塔吊 / 迷你吊 / 脚手架（bar3 版本） ---------- */
  function buildTowerCrane(s, u, v, jib, cj, H, r) {
    var mw = 1.12, legs = mw / 2;
    s.box(u, v, 2.5, 2.5, 0.03, 0.3, C.concreteD);
    s.box(u, v, 1.95, 1.95, 0.33, 0.16, C.concrete);
    var segH = 1.7, segs = Math.max(3, Math.round(H / segH)), realH = segs * segH;
    var y0 = 0.49;
    for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) {
      s.box(u + sx * legs, v + sz * legs, 0.12, 0.12, y0, realH, C.yellow, { family: 'metal' });
    }
    for (var i = 0; i <= segs; i++) {
      var y = y0 + i * segH;
      s.box(u, v + legs, mw, 0.07, y, 0.07, C.yellow, { family: 'metal' });
      s.box(u, v - legs, mw, 0.07, y, 0.07, C.yellow, { family: 'metal' });
      s.box(u + legs, v, 0.07, mw, y, 0.07, C.yellow, { family: 'metal' });
      s.box(u - legs, v, 0.07, mw, y, 0.07, C.yellow, { family: 'metal' });
      if (i < segs) {
        var ya = y, yb = y + segH, f = i % 2 ? 1 : -1;
        /* 前后两面（v=±legs）：u-y 平面 X 撑 */
        bar3(s, u - legs * f, v + legs, ya, u + legs * f, v + legs, yb, 0.055, C.yellow);
        bar3(s, u + legs * f, v - legs, ya, u - legs * f, v - legs, yb, 0.055, C.yellow);
        /* 左右两面（u=±legs）：v-y 平面 X 撑 */
        bar3(s, u + legs, v - legs * f, ya, u + legs, v + legs * f, yb, 0.055, C.yellow);
        bar3(s, u - legs, v + legs * f, ya, u - legs, v - legs * f, yb, 0.055, C.yellow);
      }
    }
    var topY = y0 + realH;
    s.cyl(u, v, 0.82, topY, 0.34, C.steel, { seg: 10, family: 'metal' });
    s.box(u + 0.92, v + 0.7, 1.0, 1.02, topY + 0.08, 1.32, C.white);
    s.box(u + 1.23, v + 0.7, 0.05, 0.78, topY + 0.52, 0.66, C.glass, { family: 'glass' });
    s.box(u + 0.58, v + 0.7, 0.05, 0.78, topY + 0.52, 0.66, C.glass, { family: 'glass' });
    s.box(u + 0.92, v + 0.7, 1.12, 1.12, topY + 1.4, 0.08, C.yellow);
    /* 吊臂 */
    var jy = topY + 0.5, chordY = 0.95;
    var u0 = u + 0.42, u1 = u + jib;
    for (var sv = -1; sv <= 1; sv += 2) {
      s.box((u0 + u1) / 2, v + sv * 0.4, jib - 0.2, 0.11, jy, 0.12, C.yellow, { family: 'metal' });
    }
    s.box((u0 + u1) / 2, v, jib - 0.25, 0.11, jy + chordY, 0.12, C.yellow, { family: 'metal' });
    var bays = Math.max(3, Math.round(jib / 1.05));
    for (var b = 0; b < bays; b++) {
      var ua = u0 + (jib - 0.3) * b / bays, ub = u0 + (jib - 0.3) * (b + 1) / bays;
      for (var sv2 = -1; sv2 <= 1; sv2 += 2) {
        if (b % 2 === 0) bar3(s, ua, v + sv2 * 0.4, jy, ub, v, jy + chordY, 0.05, C.yellow);
        else bar3(s, ua, v, jy + chordY, ub, v + sv2 * 0.4, jy, 0.05, C.yellow);
      }
      /* 下弦横撑 */
      bar3(s, ua, v - 0.4, jy, ua, v + 0.4, jy, 0.045, C.yellow);
    }
    /* 平衡臂 + 配重 */
    s.box(u - cj / 2 - 0.15, v, cj + 0.25, 1.05, jy, 0.2, C.yellow, { family: 'metal' });
    for (var sv3 = -1; sv3 <= 1; sv3 += 2) {
      s.box(u - cj / 2 - 0.15, v + sv3 * 0.42, cj, 0.09, jy + 0.2, 0.4, C.yellow, { family: 'metal' });
      for (var q = 0; q < 3; q++) {
        var qa = u - 0.6 - q * (cj - 0.6) / 3, qb = u - 0.6 - (q + 0.55) * (cj - 0.6) / 3;
        bar3(s, qa, v + sv3 * 0.42, jy + 0.2, qb, v + sv3 * 0.42, jy + 0.6, 0.045, C.yellow);
      }
    }
    for (var w = 0; w < 3; w++) {
      s.box(u - cj + 0.45 + w * 0.72, v, 0.66, 1.24, jy + 0.2, 0.66, w === 0 ? C.concrete : C.concreteD);
    }
    /* 塔帽 + 拉杆 */
    var apexY = jy + chordY + 1.45;
    s.box(u, v, 0.16, 0.16, jy + chordY, 1.55, C.yellow, { family: 'metal' });
    s.box(u - 0.42, v, 0.1, 0.1, apexY - 0.25, 0.42, C.yellow, { family: 'metal' });
    s.box(u + 0.42, v, 0.1, 0.1, apexY - 0.25, 0.42, C.yellow, { family: 'metal' });
    var tieU = u + jib * 0.68, tieY = jy + chordY * 0.82;
    bar3(s, u, v, apexY, tieU, v, tieY, 0.06, C.steelXL);
    bar3(s, u - 0.42, v, apexY, u - cj + 0.5, v, jy + 0.85, 0.06, C.steelXL);
    bar3(s, u + 0.42, v, apexY, u + jib * 0.36, v, jy + chordY * 0.9, 0.05, C.steelXL);
    /* 变幅小车 + 钢丝绳 + 吊钩 */
    var troU = u + jib * 0.6;
    s.box(troU, v, 0.8, 1.0, jy - 0.14, 0.16, C.steel, { family: 'metal' });
    var hookY = Math.max(3.8, jy - 4.6 - r() * 1.3);
    s.box(troU - 0.16, v, 0.045, 0.045, hookY, jy - 0.16 - hookY, C.dark, { family: 'metal' });
    s.box(troU + 0.16, v, 0.045, 0.045, hookY, jy - 0.16 - hookY, C.dark, { family: 'metal' });
    s.box(troU, v, 0.46, 0.34, hookY - 0.34, 0.36, C.yellow);
    s.box(troU, v, 0.2, 0.2, hookY - 0.58, 0.26, C.orange);
    s.box(troU, v, 0.12, 0.12, hookY - 0.28, 0.12, C.redglow, { family: 'glow', flatColor: true });
    /* 警示灯 */
    s.box(u, v, 0.2, 0.2, apexY + 0.42, 0.2, C.redglow, { family: 'glow', flatColor: true });
    s.box(u + jib - 0.32, v, 0.2, 0.18, jy + chordY + 0.14, 0.18, C.redglow, { family: 'glow', flatColor: true });
    s.box(u - cj + 0.2, v, 0.18, 0.18, jy + 0.86, 0.16, C.redglow, { family: 'glow', flatColor: true });
    s.pool(u, v, 4.8, '#ffb85a', 'warm');
    s.box(u + 0.55, v - 0.55, 0.4, 0.36, 0.02, 0.8, C.yellow);
  }
  function buildMiniCrane(s, u, v, jib, H) {
    s.box(u, v, 1.5, 1.5, 0.03, 0.2, C.concreteD);
    var mw = 0.54, legs = mw / 2, seg = Math.max(2, Math.round(H / 1.0)), realH = seg * 1.0, y0 = 0.22;
    for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) {
      s.box(u + sx * legs, v + sz * legs, 0.08, 0.08, y0, realH, C.yellow, { family: 'metal' });
    }
    for (var i = 0; i <= seg; i++) {
      var y = y0 + i * realH / seg;
      s.box(u, v, mw + 0.06, 0.055, y, 0.055, C.yellow, { family: 'metal' });
      s.box(u, v, 0.055, mw + 0.06, y, 0.055, C.yellow, { family: 'metal' });
      if (i < seg) {
        var ya = y, yb = y + realH / seg, f = i % 2 ? 1 : -1;
        bar3(s, u - legs * f, v + legs, ya, u + legs * f, v + legs, yb, 0.04, C.yellow);
        bar3(s, u + legs * f, v - legs, ya, u - legs * f, v - legs, yb, 0.04, C.yellow);
      }
    }
    var topY = y0 + realH;
    s.box(u, v, 0.84, 0.84, topY, 0.24, C.steel, { family: 'metal' });
    var jy = topY + 0.3, ju0 = u - 0.62, ju1 = u + jib;
    s.box((ju0 + ju1) / 2, v, jib + 0.62, 0.11, jy, 0.13, C.yellow, { family: 'metal' });
    s.box((ju0 + ju1) / 2, v, jib + 0.46, 0.08, jy + 0.55, 0.08, C.yellow, { family: 'metal' });
    for (var k = 0; k < 4; k++) {
      var a0 = ju0 + (jib + 0.4) * k / 4, a1 = ju0 + (jib + 0.4) * (k + 1) / 4;
      if (k % 2 === 0) bar3(s, a0, v, jy, a1, v, jy + 0.55, 0.04, C.yellow);
      else bar3(s, a0, v, jy + 0.55, a1, v, jy, 0.04, C.yellow);
    }
    s.box(u - 0.62, v, 0.58, 0.74, jy + 0.13, 0.46, C.concreteD);
    bar3(s, u, v, topY + 0.88, u + jib * 0.66, v, jy + 0.55, 0.04, C.steelXL);
    bar3(s, u, v, topY + 0.88, u - 0.55, v, jy + 0.56, 0.04, C.steelXL);
    var hookTop = jy - 0.06, hookY = Math.max(1.8, jy - 2.1);
    var hookU = u + jib * 0.68;
    s.box(hookU, v, 0.05, 0.05, hookY, hookTop - hookY, C.dark, { family: 'metal' });
    s.box(hookU, v, 0.3, 0.24, hookY - 0.28, 0.3, C.yellow);
    s.box(u, v, 0.16, 0.16, topY + 0.98, 0.16, C.redglow, { family: 'glow', flatColor: true });
    s.pool(u, v, 2.8, '#ffb85a', 'warm');
  }
  function buildScaffold(s, u, v, len, h) {
    var bays = Math.max(1, Math.round(len / 2.4)), bw = len / bays, halfD = 0.4;
    for (var b = 0; b <= bays; b++) {
      var ub = u - len / 2 + b * bw;
      for (var sv = -1; sv <= 1; sv += 2) {
        s.box(ub, v + sv * halfD, 0.075, 0.075, 0.02, h, C.steelL, { family: 'metal' });
        s.box(ub, v + sv * halfD, 0.2, 0.2, 0.02, 0.06, C.steel, { family: 'metal' });
      }
      if (b < bays) {
        bar3(s, ub, v + halfD, 0.3, ub + bw, v + halfD, h * 0.52, 0.05, C.steelL);
        bar3(s, ub, v - halfD, h * 0.52, ub + bw, v - halfD, h - 0.1, 0.05, C.steelL);
        s.box(ub + bw / 2, v, bw, 0.06, h * 0.5, 0.06, C.steelL, { family: 'metal' });
      }
    }
    var levels = Math.max(2, Math.floor(h / 1.55));
    for (var l = 0; l <= levels; l++) {
      var y = 0.24 + l * (h - 0.4) / levels;
      s.box(u, v + halfD, len, 0.06, y, 0.06, C.steelL, { family: 'metal' });
      s.box(u, v - halfD, len, 0.06, y, 0.06, C.steelL, { family: 'metal' });
      if (l > 0) s.box(u, v, len - 0.1, halfD * 1.8, y + 0.03, 0.06, C.woodL);
    }
    s.box(u, v - halfD - 0.045, len - 0.1, 0.035, 0.55, h - 0.65, '#2e5a3e');
    s.box(u, v + halfD + 0.045, len - 0.3, 0.035, 0.55, h - 0.65, '#2e5a3e');
    for (var nw = 0; nw < 3; nw++) {
      s.box(u, v - halfD - 0.07, len - 0.1, 0.04, 0.75 + nw * (h - 1.3) / 3, 0.055, '#8fa58c');
    }
    for (var nb = 0; nb < Math.max(1, Math.floor(len / 2.4)); nb++) {
      bar3(s, u - len / 2 + nb * 2.4, v - halfD - 0.08, 0.7, u - len / 2 + nb * 2.4 + 2.2, v - halfD - 0.08, h - 0.7, 0.04, '#c7d2bd');
    }
    s.box(u + len / 2 - 0.1, v, 0.16, 0.16, h + 0.08, 0.14, C.redglow, { family: 'glow', flatColor: true });
    s.pool(u, v, 2.6, '#ffb45c', 'warm');
  }
  siteOffice=CITYPARTS.wrap('works','siteOffice',siteOffice);
  brickStack=CITYPARTS.wrap('works','brickStack',brickStack);
  steelPipes=CITYPARTS.wrap('works','steelPipes',steelPipes);
  buildTowerCrane=CITYPARTS.wrap('works','buildTowerCrane',buildTowerCrane);
  buildMiniCrane=CITYPARTS.wrap('works','buildMiniCrane',buildMiniCrane);
  buildScaffold=CITYPARTS.wrap('works','buildScaffold',buildScaffold);
  return {genConstruction};
}
