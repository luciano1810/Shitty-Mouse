function worksBridges(layout,materials,fixtures){
  const {LOT_Y}=layout;
  const {C, SIGN}=materials;
  const {axisOpt, barrel, bench, bollard, bush, car, hangingLamp, paintAdaFloor, pallet, signPost, tree,
    wheelStop}=fixtures;
  /* =========================================================
     11-14. 桥下四类 under*
     ========================================================= */
  function genUnderParking(s) {
    var L = s.L, S = s.S;
    s.ground('asphalt');
    var lineY = 0.077;
    function line(u, v, du, dv, col) { s.flat(u, v, du, dv, lineY, col || C.white); }
    var rd = Math.min(3.15, S - 1.7);
    var vc = 0.32 + rd / 2;
    s.flat(L / 2, vc, L - 0.35, rd + 0.18, 0.052, '#2e3338');
    s.flat(L / 2, 0.32 + rd + 0.08, L - 0.5, 0.1, 0.064, C.yellow);
    var uStart = 0.35, aw = 1.55;
    /* 两个垂直车位：左侧无障碍，右侧停车，中间留净距 */
    line(uStart, vc, 0.1, rd);
    line(uStart + aw, vc, 0.1, rd);
    line(uStart + aw + 1.95, vc, 0.1, rd);
    line(uStart + aw / 2, 0.32 + rd, aw, 0.1);
    line(uStart + aw + 0.98, 0.32 + rd, 1.95, 0.1);
    s.flat(uStart + aw / 2, vc, aw - 0.14, rd - 0.14, 0.069, '#1b5588');
    paintAdaFloor(s, uStart + aw / 2, vc, aw, rd);
    /* 第二格停车（紧凑车） */
    if(car(s, uStart + aw + 0.98, vc, 'v', C.car1, { len: Math.min(2.9, rd - 0.25), wid: 1.4 }))
      wheelStop(s, uStart + aw + 0.98, 0.32 + rd - 0.24, 'u');
    /* 入口减速带 */
    for (var bi = 0; bi < 4; bi++) {
      s.flat(0.5, 0.32 + rd + 0.3 + bi * 0.2, 0.28, 0.14, 0.074, bi % 2 ? '#191c1f' : C.yellow);
    }
    /* 通道箭头 */
    s.flat(1.0, Math.min(S - 0.45, 0.32 + rd + 0.62), 1.0, 0.12, 0.076, C.white);
    s.flat(1.28, Math.min(S - 0.45, 0.32 + rd + 0.62), 0.24, 0.36, 0.076, C.white);
    /* 顶灯（按桥面净空自动压低） */
    var lpTop = Math.min(4.25, s.maxTop - 0.14);
    hangingLamp(s, 1.35, Math.min(S - 0.4, 0.32 + rd + 0.55), lpTop, { w: 0.95, d: 0.28, pool: 2.4 });
    hangingLamp(s, Math.min(L - 0.6, 3.7), Math.min(S - 0.4, 0.32 + rd + 0.55), lpTop, { w: 0.95, d: 0.28, pool: 2.2, cool: true });
    /* 地面大 P + 侧牌（不挡车位） */
    var pv2 = Math.min(S - 0.55, 0.32 + rd + 0.5);
    s.flat(0.95, pv2, 0.24, 1.15, 0.076, C.white);
    s.flat(1.18, pv2 + 0.5, 0.55, 0.24, 0.076, C.white);
    s.flat(1.18, pv2 + 0.08, 0.55, 0.24, 0.076, C.white);
    s.flat(1.4, pv2 + 0.28, 0.24, 0.65, 0.076, C.white);
  }
  function genUnderStorage(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('asphalt');
    /* 后侧货架 ×2 */
    var rackN = 2, gap = 0.25, rackW = Math.min(2.05, (L - 1.1 - gap) / rackN);
    for (var n = 0; n < rackN; n++) {
      var ru = 0.55 + rackW / 2 + n * (rackW + gap);
      var rv = S - 0.68;
      for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
        s.box(ru + a * (rackW / 2 - 0.04), rv + b * 0.3, 0.06, 0.06, 0.03, 2.9, C.steel, { family: 'metal' });
      }
      for (var l = 0; l < 3; l++) s.box(ru, rv, rackW, 0.72, 0.16 + l * 0.9, 0.06, C.steelL, { family: 'metal' });
      for (var bx = 0; bx < 2; bx++) {
        var bu = ru - rackW / 4 + bx * rackW / 2;
        s.box(bu, rv, 0.55, 0.56, 0.24, 0.48, bx % 2 ? C.cardboard : C.woodL);
        s.box(bu, rv, 0.48, 0.5, 1.12, 0.44, C.cardboard);
        if (bx === 0) s.box(bu, rv, 0.44, 0.46, 2.02, 0.52, '#8e7654');
      }
      s.pool(ru, rv - 0.7, 2.0, '#ffcf80', 'warm');
    }
    /* 前景货盘 / 桶 */
    if (s.free(1.35, 1.35, 1.35, 1.1, 0.04)) pallet(s, 1.35, 1.35, 'u', r, { stack: 2, wrap: false });
    if (s.free(3.8, 1.2, 1.25, 1.05, 0.04)) pallet(s, 3.8, 1.2, 'u', r, { stack: 2 });
    for (var bb = 0; bb < 2; bb++) {
      if (s.free(2.6 + bb * 0.62, 1.0, 0.65, 0.65, 0.03)) barrel(s, 2.6 + bb * 0.62, 1.0, [C.blue, C.red][bb], false);
    }
    if (s.free(2.55, 2.35, 1.3, 0.8, 0.03)) {
      s.box(2.55, 2.35, 1.1, 0.7, 0.04, 0.7, C.woodL);
      s.box(2.55, 2.35, 1.14, 0.74, 0.74, 0.08, C.wood);
    }
    /* 地面标线 / 货位 */
    s.flat(L / 2, 3.25, L - 1.0, 0.1, 0.076, C.yellow);
    s.flat(L / 2, 3.45, L - 1.0, 0.1, 0.076, C.yellow);
    s.flat(2.1, 2.15, 1.7, 1.1, 0.076, '#d9c66a');
    s.flat(4.0, 1.55, 1.0, 0.1, 0.076, C.yellow);
    if (s.free(3.3, 2.75, 1.2, 1.0, 0.03)) {
      s.box(3.3, 2.75, 1.0, 0.85, 0.05, 0.72, C.woodL);
      s.box(3.3, 2.75, 0.95, 0.8, 0.77, 0.08, C.wood);
    }
    /* 顶灯 + 标牌（按桥面净空自动压低） */
    var lpTop2 = Math.min(4.25, s.maxTop - 0.14);
    hangingLamp(s, 1.25, 3.9, lpTop2, { w: 1.0, d: 0.28, pool: 2.4 });
    hangingLamp(s, 3.7, 3.9, lpTop2, { w: 1.0, d: 0.28, pool: 2.4, cool: true });
    signPost(s, 0.55, 0.65, 2.6, SIGN.understorage, '-u', Math.min(1.35, S - 0.9));
  }
  function genUnderSkate(s) {
    var L = s.L, S = s.S;
    s.ground('paving');
    /* 后侧 Quarter pipe */
    var qw = L - 0.9;
    if(s.free(L/2,S-.88,qw,1.5))CITYPARTS.group('skateRamp',()=>{
      s.wedgeV(L/2,S-.92,qw,1.35,LOT_Y,1.39-LOT_Y,'#6a6f70');
      s.box(L/2,S-.22,qw,.16,1.32,.1,'#8f9697');
      const copt=axisOpt(s,'u'); copt.seg=8; copt.family='metal';
      s.cylC(L/2,S-.23,.08,1.4,qw,C.steelXL,copt);
      // 背板紧贴坡道高端，涂鸦随坡道一起破坏。
      s.box(L/2,S-.225,qw*.8,.04,.3,.65,'#3c5f7a');
      for(let g=0;g<3;g++)s.box(L/2-qw*.28+g*qw*.28,S-.19,.24,.03,.4+(g%2)*.2,.26,[C.orange,C.yellow,C.teal][g]);
    },'works');
    /* 中央 Funbox / 台子 */
    var fu = L * 0.48, fv = 2.15;
    if(s.free(fu-.35,fv,2.55,1.25))CITYPARTS.group('funbox',()=>{
      s.box(fu,fv,1.75,1.1,0,.65,'#73777a');
      const lid=s.box(fu,fv,1.85,1.2,.65,.08,C.steelXL,{family:'metal'});
      s.top(lid,fu,fv,1.85,1.2,.73);
      s.wedge(fu-1.2625,fv,.675,1.1,LOT_Y,.73-LOT_Y,'#686d70');
      s.box(fu,fv-.57,1.55,.04,.16,.2,C.teal);
      s.box(fu-.25,fv-.57,.45,.04,.38,.14,C.yellow);
      s.box(fu+.3,fv-.57,.55,.04,.4,.12,C.orange);
    },'works');
    /* 栏杆 */
    var ru = 1.35, rv = 3.1;
    s.box(ru, rv, 2.0, 0.08, 0.48, 0.08, C.steelXL, { family: 'metal' });
    for (var p = -1; p <= 1; p += 2) s.box(ru + p * 0.9, rv, 0.07, 0.07, 0.04, 0.48, C.steel, { family: 'metal' });
    /* 小坡道 */
    if(s.free(1.15,.95,1.5,1.1))s.wedgeV(1.15,.95,1.5,1.1,LOT_Y,.59-LOT_Y,'#6f7476');
    /* 标牌 / 灯 */
    s.sign(L * 0.5, 0.38, 1.35, 1.6, 0.8, '-v', SIGN.skate);
    s.box(L * 0.5 - 0.7, 0.38, 0.08, 0.08, 0.03, 1.2, C.steel, { family: 'metal' });
    s.box(L * 0.5 + 0.7, 0.38, 0.08, 0.08, 0.03, 1.2, C.steel, { family: 'metal' });
    var lpTop3 = Math.min(4.2, s.maxTop - 0.14);
    hangingLamp(s, 1.2, 3.9, lpTop3, { w: 1.0, d: 0.28, pool: 2.4, cool: true });
    hangingLamp(s, 3.8, 3.4, lpTop3, { w: 1.0, d: 0.28, pool: 2.4 });
    s.flat(L / 2, S - 0.5, L - 1.0, 0.4, 0.058, '#4b4f50');
  }
  function genUnderGreen(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('grass');
    /* 小径 */
    var path = [[0.9, 3.4], [2.0, 3.0], [3.0, 3.2], [4.1, 2.8]];
    for (var p = 0; p < path.length; p++) {
      s.flat(path[p][0], path[p][1], 0.95, 1.0, 0.058, '#8b887d');
      s.flat(path[p][0] + 0.42, path[p][1] + 0.42, 0.13, 0.13, 0.06, '#6f6c63');
    }
    /* 花池 */
    var beds = [[1.45, 1.35, 1.9, 1.25], [3.5, 1.45, 1.7, 1.2]];
    var greens = [C.green, C.greenD, C.olive, '#4f7a4f'];
    for (var b = 0; b < beds.length; b++) {
      var bd = beds[b];
      if (!s.free(bd[0], bd[1], bd[2], bd[3], 0.04)) continue;
      s.box(bd[0], bd[1], bd[2], bd[3], 0.03, 0.2, C.wood);
      s.flat(bd[0], bd[1], bd[2] - 0.2, bd[3] - 0.2, 0.23, C.soil);
      for (var q = 0; q < 2; q++) {
        var qu = bd[0] - bd[2] / 2 + 0.42 + q * (bd[2] - 0.84);
        var qv = bd[1] - bd[3] / 2 + 0.38 + (q % 2) * 0.28;
        bush(s, qu, qv, 0.32 + r() * 0.12, 0.65 + r() * 0.35, greens[(b + q) % greens.length]);
      }
      for (var fl = 0; fl < 2; fl++) {
        s.box(bd[0] + (r() - 0.5) * bd[2] * 0.55, bd[1] + (r() - 0.5) * bd[3] * 0.45, 0.12, 0.12, 0.48, 0.05, [C.yellow, C.red][fl]);
      }
    }
    /* 小树 */
    tree(s, 4.1, 3.7, 3.05, C.green);
    /* 长椅 */
    bench(s, 1.2, 2.55, 'u', C.wood);
    /* 木栅栏（左边界） */
    for (var f = 0; f < 3; f++) s.box(0.3, 1.4 + f * 0.8, 0.12, 0.12, 0.03, 0.8, C.wood);
    s.box(0.3, 2.2, 0.1, 1.7, 0.55, 0.08, C.woodL);
    /* 地灯 */
    bollard(s, 0.75, 4.35, 2.35, C.steel, true);
    s.pool(0.75, 4.35, 1.7, '#ffcf80', 'warm');
    bollard(s, 3.9, 4.4, 2.35, C.steel, true);
    s.pool(3.9, 4.4, 1.7, '#ffcf80', 'warm');
    /* 标牌 */
    signPost(s, 0.65, 0.7, 2.45, SIGN.garden, '+u', Math.min(1.2, S - 0.9));
    /* 落叶 */
    for (var d = 0; d < 8; d++) {
      s.flat(0.6 + r() * (L - 1.2), 0.6 + r() * (S - 1.2), 0.18, 0.14, 0.059, r() > 0.5 ? '#5b4a2a' : '#426b39');
    }
  }
  return {genUnderGreen, genUnderParking, genUnderSkate, genUnderStorage};
}
