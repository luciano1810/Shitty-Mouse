function worksServices(materials,fixtures){
  const {C, SIGN, shadeC}=materials;
  const {axisOpt, bar3, barrel, fence, hoarding, lamp, pallet, signPost, tree, wall}=fixtures;
  /* =========================================================
     5. 垃圾中转站 wastetransfer
     ========================================================= */
  function dumpsterBin(s, u, v, dir, color, open, r) {
    CITYPARTS.current().sourceKind='dumpsterBin';
    var len = 1.7, wid = 1.05, h = 1.12;
    var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
    var y = 0.2;
    s.box(u, v, du * 0.92, dv * 0.9, y, h, color);
    s.box(u, v, du, dv, y + h * 0.42, 0.09, shadeC(color, 0.72));
    s.box(u, v, du * 0.98, dv * 0.94, y + h - 0.1, 0.12, shadeC(color, 0.8));
    /* 顶部盖 */
    if (open) {
      if (dir === 'u') s.box(u, v + wid / 2 - 0.03, len * 0.92, 0.08, y + h, 0.9, shadeC(color, 0.62));
      else s.box(u + wid / 2 - 0.03, v, 0.08, len * 0.92, y + h, 0.9, shadeC(color, 0.62));
      s.box(u, v, du * 0.82, dv * 0.78, y + h - 0.04, 0.09, '#14181c');
    } else {
      s.box(u, v, du * 1.02, dv * 1.0, y + h, 0.12, shadeC(color, 0.92));
    }
    /* 正面斜撑 / 把手 */
    if (dir === 'u') {
      s.box(u, v + wid / 2 + 0.02, len * 0.8, 0.05, y + 0.15, 0.1, shadeC(color, 0.6), { family: 'metal' });
    } else {
      s.box(u + wid / 2 + 0.02, v, 0.05, len * 0.8, y + 0.15, 0.1, shadeC(color, 0.6), { family: 'metal' });
    }
    var wopt = axisOpt(s, dir === 'v' ? 'u' : 'v'); wopt.seg = 6;
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
      var wu = u + (dir === 'u' ? a * len * 0.32 : b * (wid / 2 - 0.05));
      var wv = v + (dir === 'u' ? b * (wid / 2 - 0.05) : a * len * 0.32);
      s.cylC(wu, wv, 0.13, 0.13, 0.1, '#13171c', wopt);
    }
    if (open && r() > 0.4) {
      /* 露出垃圾袋 */
      s.cone(u + 0.2, v, 0.3, y + h - 0.26, 0.34, '#3a3d40', { seg: 6 });
      s.cone(u - 0.3, v + 0.1, 0.24, y + h - 0.3, 0.3, '#2e3236', { seg: 6 });
    }
  }
  function genWasteTransfer(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('asphalt');
    var hcol = ['#3f6a56', '#567164', '#3d5e6f', '#767e72'];
    var ins = 0.26;
    /* 后侧 + 两侧围挡 */
    hoarding(s, 0.25, S - ins, L - 0.25, S - ins, 1.75, { colors: hcol, tile: SIGN.waste, face: '-v' });
    if (S >= 3.2) {
      hoarding(s, 0.25, 0.55, 0.25, S - ins, 1.75, { colors: hcol, tile: false });
      hoarding(s, L - 0.25, 0.55, L - 0.25, S - ins, 1.75, { colors: hcol, tile: false });
      /* 前侧矮挡墙，中间留通道 */
      var gate = Math.min(4.2, L * 0.42);
      var sideLen = (L - gate) / 2 - 0.35;
      if (sideLen > 0.9) {
        s.box(0.25 + sideLen / 2, 0.3, sideLen, 0.22, 0.03, 0.78, C.concreteD);
        s.box(L - 0.25 - sideLen / 2, 0.3, sideLen, 0.22, 0.03, 0.78, C.concreteD);
      }
    }
    /* 压缩箱 */
    var cw = Math.min(3.2, Math.max(1.7, L * 0.3));
    var cd = Math.min(1.9, Math.max(1.05, S * 0.34));
    var uc = L * 0.44, vc = Math.max(cd / 2 + 0.55, S - ins - 0.55 - cd / 2);
    var ccol = r() > 0.5 ? C.blue : C.teal;
    s.platform(uc,vc,cw+.5,cd+.4,.16,C.concreteD);
    s.box(uc, vc, cw, cd, 0.14, 1.25, ccol);
    s.box(uc - cw * 0.08, vc, cw * 0.74, cd * 0.86, 1.39, 0.72, shadeC(ccol, 0.88));
    s.box(uc + cw * 0.26, vc, cw * 0.42, cd * 0.9, 0.2, 1.0, '#2b343a');
    /* 料斗斜面 */
    s.wedge(uc + cw * 0.26, vc, cw * 0.36, cd * 0.86, 1.2, 0.55, '#333d44', { family: 'metal' });
    /* 压缩臂 + 油缸 */
    bar3(s, uc + cw * 0.46, vc, 0.55, uc + cw * 0.22, vc, 1.75, 0.16, C.steelL);
    bar3(s, uc + cw * 0.1, vc, 1.2, uc + cw * 0.45, vc, 1.95, 0.11, C.steelXL);
    /* 侧筋 + 警示条 + 控制箱 */
    for (var i = 0; i < 4; i++) {
      s.box(uc - cw * 0.36 + i * cw * 0.24, vc - cd / 2 - 0.03, 0.08, 0.05, 0.24, 1.05, shadeC(ccol, 0.66), { family: 'metal' });
    }
    s.box(uc - cw * 0.14, vc + cd / 2 + 0.03, cw * 0.6, 0.04, 0.55, 0.22, C.yellow);
    s.box(uc - cw * 0.14, vc + cd / 2 + 0.03, cw * 0.6, 0.04, 0.95, 0.22, '#1a1d21');
    s.box(uc + cw * 0.48, vc + cd * 0.2, 0.38, 0.28, 0.85, 0.7, C.steel, { family: 'metal' });
    s.box(uc + cw * 0.48, vc + cd * 0.2 - 0.15, 0.16, 0.03, 1.15, 0.16, C.greenglow, { family: 'glow', flatColor: true });
    s.box(uc, vc, 0.2, 0.2, 2.1, 0.2, C.redglow, { family: 'glow', flatColor: true });
    s.cyl(uc - cw * 0.36, vc + cd * 0.25, 0.09, 2.0, 0.55, C.dark, { seg: 6, family: 'metal' });
    /* 垃圾箱排 */
    var bins = [];
    var binN = Math.max(2, Math.min(6, Math.round(L / 2.25)));
    var bcols = ['#3f6b4d', '#2f5d7d', '#5c6a70', '#7a4a3c'];
    for (var b = 0; b < binN; b++) {
      var bu = 0.75 + (b + 0.5) * (L - 1.5) / binN;
      var bv;
      if (Math.abs(bu - uc) < cw / 2 + 0.9) {
        bv = vc - cd / 2 - 0.78;
      } else {
        bv = (S >= 5.2) ? (S - ins - 0.62) : Math.max(0.72, S * 0.36);
      }
      if (bv < 0.66) continue;
      var dir = L >= 6.5 && S >= 4.6 ? 'u' : 'u';
      if (s.free(bu, bv, 1.85, 1.2, 0.04)) {
        dumpsterBin(s, bu, bv, dir, bcols[(b + (r() > 0.5 ? 1 : 0)) % bcols.length], r() > 0.45, r);
        bins.push([bu, bv]);
      }
    }
    if (!bins.length) {
      var fallbackV = Math.min(S - 0.6, 0.78);
      dumpsterBin(s, Math.min(L - 0.9, 1.1), fallbackV, 'u', bcols[0], true, r);
      bins.push([1.1, fallbackV]);
    }
    /* 污渍 / 垃圾袋 / 水洼 */
    s.decal(uc, Math.max(0.9, vc - cd / 2 - 0.6), cw + 1.2, cd + 1.2, '#100d0a', 0.06);
    for (var st = 0; st < 3; st++) {
      s.decal(r() * (L - 1.4) + 0.7, r() * Math.max(0.5, S - 1.2) + 0.6, 0.8 + r() * 1.4, 0.7 + r() * 1.1, st === 1 ? '#1b140d' : '#120f0c', 0.058);
    }
    for (var bag = 0; bag < 3; bag++) {
      var gu = uc + (r() - 0.5) * cw * 1.2, gv = Math.max(0.7, vc - cd / 2 - 0.45 - r() * 0.4);
      if (s.free(gu, gv, 0.6, 0.6, 0.02)) {
        s.cone(gu, gv, 0.3, 0.03, 0.42, bag % 2 ? '#34383c' : '#2a2e33', { seg: 6 });
      }
    }
    /* 排水沟 + 黄线 */
    s.flat(L * 0.5, 0.6, L - 1.2, 0.14, 0.074, C.yellow);
    /* 灯 + 标牌 */
    signPost(s, Math.min(L - 0.7, 0.65), S / 2, 3.0, SIGN.waste, '-u', Math.min(2.0, S - 0.5));
    lamp(s, L - 0.72, 0.75, 4.7, { pool: 3.0 });
    s.pool(uc, vc - 0.6, 2.6, '#b7d98f', 'warm');
  }

  /* =========================================================
     6. 变电站 substation
     ========================================================= */
  function transformer(s, u, v, tw, td, r) {
    s.platform(u,v,tw+.75,td+.75,.18,C.concreteD);
    var y0 = 0.18, th = 1.5;
    s.box(u, v, tw, td, y0, th, '#667a70');
    s.box(u, v, tw + 0.08, td + 0.08, y0, 0.2, '#4c5b54');
    s.box(u, v, tw + 0.08, td + 0.08, y0 + th - 0.13, 0.15, '#56695f');
    /* 散热片（前后两侧） */
    var fins = Math.max(3, Math.round(tw / 0.42));
    for (var f = 0; f < fins; f++) {
      var fu = u - tw / 2 + 0.24 + f * (tw - 0.48) / Math.max(1, fins - 1);
      for (var sd = -1; sd <= 1; sd += 2) {
        s.box(fu, v + sd * (td / 2 + 0.07), 0.07, 0.14, y0 + 0.22, th - 0.5, '#81958a', { family: 'metal' });
      }
    }
    /* 储油柜 */
    var copt = axisOpt(s, 'u'); copt.seg = 8; copt.family = 'metal';
    s.cylC(u - tw * 0.06, v + td * 0.2, 0.2, y0 + th + 0.32, tw * 0.62, '#7f9388', copt);
    bar3(s, u - tw * 0.3, v + td * 0.2, y0 + th, u - tw * 0.3, v + td * 0.2, y0 + th + 0.24, 0.07, C.steel);
    bar3(s, u + tw * 0.2, v + td * 0.2, y0 + th, u + tw * 0.2, v + td * 0.2, y0 + th + 0.24, 0.07, C.steel);
    /* 套管绝缘子 */
    var insN = tw >= 1.7 ? 3 : 2;
    for (var k = 0; k < insN; k++) {
      var iu = u + (insN === 3 ? (k - 1) * tw * 0.3 : (k - 0.5) * tw * 0.42);
      var iv = v - td * 0.12;
      var iy = y0 + th;
      s.cyl(iu, iv, 0.16, iy, 0.08, C.steel, { seg: 8, family: 'metal' });
      for (var b = 0; b < 4; b++) {
        s.cyl(iu, iv, 0.115 - b * 0.01, iy + 0.08 + b * 0.17, 0.14, b % 2 ? C.porcelain : C.porcelainB, { seg: 8 });
      }
      s.cyl(iu, iv, 0.055, iy + 0.76, 0.2, C.steelXL, { seg: 6, family: 'metal' });
      s.box(iu, iv, 0.14, 0.14, iy + 0.94, 0.08, C.steelXL, { family: 'metal' });
    }
    /* 铭牌 + 高压危险 */
    s.box(u, v - td / 2 - 0.02, Math.min(0.85, tw * 0.5), 0.03, y0 + 0.86, 0.42, C.white);
    s.sign(u, v - td / 2 - 0.06, y0 + th + 0.02, Math.min(1.35, tw * 0.82), 0.58, '-v', SIGN.danger);
    if (r() > 0.5) s.box(u - tw * 0.36, v - td * 0.3, 0.16, 0.16, y0 + th, 0.16, C.redglow, { family: 'glow', flatColor: true });
  }
  function genSubstation(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('gravel');
    var ins = 0.25;
    var gate = L >= 5.5 && S >= 3.4;
    var gu = Math.min(L * 0.24, 2.3), gw = Math.min(2.3, Math.max(1.3, L * 0.2));
    /* 围栏 */
    if (gate) {
      if (gu - gw / 2 > 0.8) fence(s, ins, ins, gu - gw / 2, ins, 2.25, { color: C.steelL });
      fence(s, gu + gw / 2, ins, L - ins, ins, 2.25, { color: C.steelL });
      fence(s, ins, ins, ins, S - ins, 2.25, { color: C.steelL });
      fence(s, L - ins, ins, L - ins, S - ins, 2.25, { color: C.steelL });
      fence(s, ins, S - ins, L - ins, S - ins, 2.25, { color: C.steelL });
      /* 门柱 + 警示 */
      s.box(gu - gw / 2, ins, 0.24, 0.24, 0.02, 2.65, C.steel, { family: 'metal' });
      s.box(gu + gw / 2, ins, 0.24, 0.24, 0.02, 2.65, C.steel, { family: 'metal' });
      s.sign(gu, ins - 0.06, 1.65, Math.min(1.8, gw), 0.86, '-v', SIGN.danger);
      s.box(gu - gw / 2, ins, 0.16, 0.16, 2.65, 0.16, C.redglow, { family: 'glow', flatColor: true });
      s.box(gu + gw / 2, ins, 0.16, 0.16, 2.65, 0.16, C.redglow, { family: 'glow', flatColor: true });
    } else {
      fence(s, ins, S - ins, L - ins, S - ins, 2.15, { color: C.steelL });
      fence(s, ins, ins, ins, S - ins, 2.15, { color: C.steelL });
      fence(s, L - ins, ins, L - ins, S - ins, 2.15, { color: C.steelL });
      if (L >= 3.4) {
        fence(s, ins, ins, L * 0.22, ins, 2.15, { color: C.steelL });
        fence(s, L * 0.78, ins, L - ins, ins, 2.15, { color: C.steelL });
      }
      signPost(s, L / 2, Math.max(0.85, S * 0.42), 2.5, SIGN.danger, '-v', Math.min(1.45, L - 0.4));
    }
    /* 混凝土设备区 */
    var padW = L - 0.9, padD = Math.min(3.0, Math.max(0.9, S - 1.5));
    var padV = (S >= 4.5) ? S - 0.55 - padD / 2 : S * 0.55;
    s.flat(L / 2, padV, padW, padD, 0.054, '#83857d');
    /* 变压器 1-2 台 */
    var n = (L >= 11 && S >= 4.2) ? 2 : 1;
    var tw = n === 2 ? Math.min(2.0, (L - 2.2) / 2 - 0.65) : Math.min(2.35, Math.max(1.0, L - 1.7));
    var td = Math.min(1.65, Math.max(0.85, padD - 0.35));
    var tv = padV + 0.05;
    for (var t = 0; t < n; t++) {
      var tu = n === 2 ? L * 0.34 + t * L * 0.32 : L * 0.5;
      transformer(s, tu, tv, tw, td, r);
    }
    /* 构架 + 母线 + 绝缘子 */
    if (L >= 7.5 && S >= 4.0) {
      var gv = S - 0.9, gh = 4.35, gh2 = Math.min(3.1, L * 0.3);
      var g1 = L * 0.5 - gh2, g2 = L * 0.5 + gh2;
      s.box(g1, gv, 0.18, 0.18, 0.04, gh, C.steelL, { family: 'metal' });
      s.box(g2, gv, 0.18, 0.18, 0.04, gh, C.steelL, { family: 'metal' });
      s.box(L * 0.5, gv, gh2 * 2 + 0.4, 0.2, gh, 0.22, C.steelL, { family: 'metal' });
      bar3(s, g1 + 0.6, gv, gh - 0.3, g1 + 1.4, gv, gh, 0.07, C.steel);
      bar3(s, g2 - 0.6, gv, gh - 0.3, g2 - 1.4, gv, gh, 0.07, C.steel);
      for (var gb = 0; gb < 3; gb++) {
        var bu = L * 0.5 + (gb - 1) * gh2 * 0.72;
        for (var bb = 0; bb < 3; bb++) s.cyl(bu, gv, 0.12 - bb * 0.012, gh + 0.22 + bb * 0.2, 0.17, bb % 2 ? C.porcelainB : C.porcelain, { seg: 8 });
        bar3(s, bu, gv, gh + 0.82, L * 0.5 + (gb - 1) * 0.4, tv, 3.2, 0.035, C.steelXL);
      }
      s.box(g1, gv, 0.16, 0.16, gh + 0.2, 0.16, C.redglow, { family: 'glow', flatColor: true });
      s.box(g2, gv, 0.16, 0.16, gh + 0.2, 0.16, C.redglow, { family: 'glow', flatColor: true });
    }
    /* 地面警戒线 + 电缆沟盖板 */
    s.flat(L / 2, padV - padD / 2 - 0.3, padW * 0.9, 0.14, 0.06, C.yellow);
    if (S >= 4.5) {
      for (var c = 0; c < Math.min(4, Math.floor(L / 3)); c++) {
        s.box(1.2 + c * 2.4, 0.85, 1.9, 0.5, 0.05, 0.1, C.concreteL);
      }
    }
    /* 警示牌 + 灯 */
    if (gate) {
      signPost(s, Math.min(L - 0.7, gu + gw / 2 + 0.6), 0.82, 2.7, SIGN.powerRoom, '-v', 1.6);
      lamp(s, L - 0.75, 0.75, 4.7, { pool: 3.0, cool: true });
    } else {
      lamp(s, Math.min(L - 0.45, 1.9), 0.55, 4.3, { pool: 2.6, cool: true });
    }
    s.pool(L / 2, tv, 2.8, '#a8d8ff', 'cool');
  }
  /* =========================================================
     7. 围墙院落 walled
     ========================================================= */
  function genWalled(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('gravel');
    var ins = 0.3;
    var inner = L > 4.5 && S > 4.5;
    if (inner) s.flat(L / 2, S / 2, L - 1.8, S - 1.8, 0.052, '#777a73');
    var gateU = Math.min(L * 0.32, 4.2);
    gateU = Math.max(L * 0.24, Math.min(gateU, L - 1.4));
    var gw = Math.min(4.0, Math.max(1.35, L * 0.24));
    var wallCol = r() > 0.45 ? C.brick : '#8f8c82';
    var gateL = gateU - gw / 2, gateR = gateU + gw / 2;
    /* 墙体 */
    if (S >= 3.0) {
      if (gateL > ins + 0.7) wall(s, ins, ins, gateL, ins, 2.85, { color: wallCol });
      if (L - ins - gateR > 0.7) wall(s, gateR, ins, L - ins, ins, 2.85, { color: wallCol });
      wall(s, ins, S - ins, L - ins, S - ins, 2.85, { color: wallCol });
      wall(s, ins, ins, ins, S - ins, 2.85, { color: wallCol });
      wall(s, L - ins, ins, L - ins, S - ins, 2.85, { color: wallCol });
    } else {
      wall(s, ins, S - ins, L - ins, S - ins, 2.65, { color: wallCol });
      if (L > 2.4) {
        wall(s, ins, ins, ins, S - ins, 2.65, { color: wallCol });
        wall(s, L - ins, ins, L - ins, S - ins, 2.65, { color: wallCol });
      }
      if (L > 3.0) {
        s.box(gateL + 0.25, ins, 0.5, 0.5, 0.03, 3.0, C.concreteL);
        s.box(gateR - 0.25, ins, 0.5, 0.5, 0.03, 3.0, C.concreteL);
      }
    }
    /* 门柱 + 门灯 */
    if (L >= 3.0) {
      s.box(gateL, ins, 0.58, 0.58, 0.03, 3.35, shadeC(wallCol, 0.92));
      s.box(gateR, ins, 0.58, 0.58, 0.03, 3.35, shadeC(wallCol, 0.92));
      s.box(gateL, ins, 0.7, 0.7, 3.38, 0.16, C.concreteL);
      s.box(gateR, ins, 0.7, 0.7, 3.38, 0.16, C.concreteL);
      s.box(gateL, ins, 0.22, 0.22, 3.6, 0.24, C.warm, { family: 'glow', flatColor: true });
      s.box(gateR, ins, 0.22, 0.22, 3.6, 0.24, C.warm, { family: 'glow', flatColor: true });
      s.pool(gateL, ins + 0.6, 2.4, '#ffbe72', 'warm');
      s.pool(gateR, ins + 0.6, 2.4, '#ffbe72', 'warm');
      /* 双开大门：一扇合拢，一扇向内打开 */
      var leafW = (gw - 0.1) / 2;
      var leafL = gateL + leafW / 2;
      s.box(leafL, ins + 0.08, leafW, 0.12, 0.08, 1.85, C.steel, { family: 'metal' });
      for (var b = 0; b < 6; b++) {
        s.box(leafL - leafW / 2 + 0.15 + b * (leafW - 0.3) / 5, ins + 0.15, 0.06, 0.06, 0.08, 1.8, C.steelXL, { family: 'metal' });
      }
      s.box(leafL, ins + 0.15, leafW, 0.06, 0.1, 0.08, C.yellow, { family: 'metal' });
      s.box(leafL, ins + 0.15, leafW, 0.06, 1.82, 0.08, C.yellow, { family: 'metal' });
      bar3(s, leafL - leafW / 2 + 0.1, ins + 0.1, 0.3, leafL + leafW / 2 - 0.1, ins + 0.1, 1.7, 0.05, C.steelL);
      /* 打开的右扇 */
      var ou = gateR - 0.08, ov0 = ins + 0.1, ov1 = ins + 1.85;
      s.box(ou, (ov0 + ov1) / 2, 0.1, 1.75, 0.06, 1.85, C.steel, { family: 'metal' });
      for (var ob = 0; ob < 5; ob++) {
        s.box(ou + 0.02, ov0 + 0.2 + ob * 0.34, 0.05, 0.05, 0.06, 1.8, C.steelXL, { family: 'metal' });
      }
      s.box(ou, (ov0 + ov1) / 2, 0.06, 1.7, 1.82, 0.08, C.yellow, { family: 'metal' });
      /* 门牌 */
      s.sign(gateU, ins - 0.12, 2.55, Math.min(2.0, gw * 0.88), 0.55, '-v', SIGN.courtyard);
    }
    /* 门卫亭 */
    var booth = L >= 6.6 && S >= 4.6;
    if (booth) {
      var bu = gateR + 1.45, bv = 1.55;
      if (bu + 1.1 < L - ins && s.free(bu, bv, 2.3, 2.2, 0.05)) {
        s.platform(bu,bv,2.05,1.9,.22,C.concreteD);
        s.box(bu, bv, 1.8, 1.68, 0.22, 2.35, C.offwhite);
        s.box(bu, bv, 2.12, 2.0, 2.57, 0.16, C.blue);
        s.box(bu, bv, 0.9, 0.06, 1.15, 0.72, C.glass, { family: 'glass' });
        s.box(bu, bv, 0.82, 0.04, 1.2, 0.6, C.warm, { family: 'glow', flatColor: true });
        s.box(bu + 0.48, bv + 0.84, 0.4, 0.06, 0.95, 1.55, C.dark, { family: 'metal' });
        s.box(bu - 0.35, bv - 0.9, 0.62, 0.24, 0.6, 0.55, C.concreteL, { family: 'metal' });
        s.sign(bu, bv - 0.92, 2.15, 1.25, 0.5, '-v', SIGN.security);
        s.box(bu, bv - 1.0, 0.3, 0.16, 2.35, 0.14, C.warm, { family: 'glow', flatColor: true });
        s.pool(bu, bv - 1.3, 2.2, '#ffbe72', 'warm');
      }
    }
    /* 院内：货箱、桶、树、路灯 */
    if (inner) {
      var cu = L * 0.62, cv = S * 0.66;
      if (s.free(cu, cv, 1.5, 1.3, 0.08)) {
        pallet(s, cu, cv, 'u', r, { stack: 2 });
        barrel(s, cu + 1.4, cv - 0.2, C.blue, false);
        barrel(s, cu + 1.4, cv + 0.7, C.red, false);
      }
      if (L >= 9 && S >= 7) {
        tree(s, L * 0.5, S * 0.38, 3.8, C.green);
        lamp(s, L * 0.5, S * 0.52, 4.0, { pool: 2.6 });
      }
      /* 后院小库房 */
      if (L >= 11 && S >= 8.5) {
        var su = L - 2.2, sv = S - 2.0;
        s.box(su, sv, 3.1, 2.2, 0.04, 0.2, C.concreteD);
        s.box(su, sv, 3.0, 2.1, 0.24, 2.45, '#8b8c83');
        s.box(su, sv, 3.2, 2.3, 2.69, 0.14, C.concreteL);
        s.box(su, sv + 1.06, 1.7, 0.08, 0.26, 1.95, '#3b4a51', { family: 'metal' });
        for (var q = 0; q < 4; q++) s.box(su, sv + 1.11, 1.6, 0.03, 0.45 + q * 0.42, 0.06, C.steelL, { family: 'metal' });
        s.pool(su, sv + 1.5, 2.0, '#ffcf8a', 'warm');
      }
    }
  }
  dumpsterBin=CITYPARTS.wrap('works','dumpsterBin',dumpsterBin);
  transformer=CITYPARTS.wrap('works','transformer',transformer);
  return {genSubstation, genWalled, genWasteTransfer};
}
