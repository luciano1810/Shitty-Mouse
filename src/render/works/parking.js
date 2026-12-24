function worksParking(materials,fixtures){
  const {C, CAR_COLS, SIGN}=materials;
  const {barrel, bollard, car, lamp, paintAdaFloor, signPost, wheelStop}=fixtures;
  /* =========================================================
     1b. 街角加油站微地标（在部分街角大停车场自动演化）
     ========================================================= */
  const gasStationList = [];
  function fuelPump(s, u, v) {
    /* 混凝土防撞岛基座 */
    s.box(u, v, 0.92, 0.72, 0.04, 0.16, C.concreteL);
    /* 加油机主机（红白双色 + 发光油价屏 + 油枪） */
    s.box(u, v, 0.68, 0.46, 0.2, 1.56, '#d63e2e', { family: 'metal' });
    s.box(u, v, 0.72, 0.48, 1.56, 0.22, '#f2eee6', { family: 'metal' });
    s.box(u, v, 0.56, 0.49, 1.06, 0.34, '#1b262e');
    s.box(u, v, 0.46, 0.51, 1.12, 0.18, '#66ff9e', { family: 'glow', flatColor: true });
    s.box(u + 0.38, v, 0.08, 0.12, 0.65, 0.62, '#222830', { family: 'metal' });
  }
  function genGasStation(s) {
    var L = s.L, S = s.S, r = s.rng, f = s.f;
    s.ground('asphalt');
    var eg = Math.min(S - 0.8, 4.6, Math.max(2.6, S * 0.36));
    s.curb(0.12, 0.12, L - 0.1, 0.12);
    s.curb(0.12, S - 0.12, L - 0.1, S - 0.12);
    s.curb(L - 0.12, 0.12, L - 0.12, S - 0.12);
    s.curb(0.12, 0.12, 0.12, S / 2 - eg / 2);
    s.curb(0.12, S / 2 + eg / 2, 0.12, S - 0.12);
    var cu = L * 0.54, cv = S * 0.5;
    var cw = Math.min(L - 2.4, 8.2), cd = Math.min(S - 1.8, 5.4);
    /* 混凝土加油岛 + 警示黄线 */
    s.flat(cu, cv, cw * 0.72, 1.25, 0.072, C.concreteL);
    s.flat(cu, cv - 0.72, cw * 0.76, 0.12, 0.078, C.yellow);
    s.flat(cu, cv + 0.72, cw * 0.76, 0.12, 0.078, C.yellow);
    /* 顶棚四根承重柱 + 红白罩棚 */
    var cols = [];
    for (var sx of [-1, 1]) {
      var colU = cu + sx * (cw * 0.34);
      var colObj = CITYPARTS.group('stationColumn', function () {
        s.box(colU, cv, 0.44, 0.44, 0.06, 3.82, '#e6e4de', { family: 'metal' });
        s.box(colU, cv, 0.52, 0.52, 0.06, 0.86, '#d63e2e', { family: 'metal' });
      });
      cols.push(colObj);
    }
    CITYPARTS.group('stationCanopy', function () {
      s.box(cu, cv, cw, cd, 3.84, 0.56, '#f4f0e8', { family: 'metal' });
      s.box(cu, cv, cw + 0.12, cd + 0.12, 4.18, 0.24, '#d93728', { family: 'metal' });
      s.box(cu, cv, cw * 0.78, cd * 0.72, 3.80, 0.06, '#fff6d8', { family: 'glow', flatColor: true });
    });
    /* 2~3 台可爆加油机（打爆后燃油泄漏+地下油罐大爆炸） */
    var pumps = [];
    var pumpN = cw >= 6.8 ? 3 : 2;
    for (var pi = 0; pi < pumpN; pi++) {
      var pu = cu + (pi - (pumpN - 1) / 2) * (cw * 0.24);
      var pObj = CITYPARTS.group('fuelPump', function () { fuelPump(s, pu, cv); });
      pumps.push(pObj);
    }
    /* 两侧加油车道停放车辆 */
    var carYOff = Math.min(S * 0.3, 2.25);
    if (cv - carYOff > 1.0)car(s, cu - 0.6, cv - carYOff, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: 3.1, wid: 1.45 });
    if (cv + carYOff < S - 1.0)car(s, cu + 0.6, cv + carYOff, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: 3.1, wid: 1.45 });
    /* 角落油桶 + 警示柱 */
    barrel(s, L - 0.85, 0.85, '#c63b2d');
    barrel(s, L - 0.85, 1.55, '#d99a26');
    bollard(s, 0.65, S / 2 - eg / 2 - 0.12, 0.8, C.yellow, true);
    bollard(s, 0.65, S / 2 + eg / 2 + 0.12, 0.8, C.yellow, true);
    s.pool(cu, cv, 4.2, '#fff0cc', 'warm');
    gasStationList.push({ id: f.id, x: s.wx(cu, cv), z: s.wz(cu, cv), pumps: pumps, columns: cols });
  }

  /* =========================================================
     1. 停车场 parking
     ========================================================= */
  function genParking(s) {
    var L = s.L, S = s.S, r = s.rng, f = s.f;
    if (L >= 10.5 && S >= 7.5 && gasStationList.length < 6 && ((gasStationList.length < 2) || r() < 0.22)) {
      genGasStation(s);
      return;
    }
    s.ground('asphalt');
    var lineY = 0.076;
    function line(u, v, du, dv, col) { s.flat(u, v, du, dv, lineY, col || C.white); }
    function arrow(u, v, alongU) {
      if (alongU) {
        s.flat(u, v, 1.2, 0.16, lineY, C.white);
        s.flat(u + 0.66, v, 0.3, 0.42, lineY, C.white);
        s.flat(u + 0.82, v, 0.18, 0.24, lineY, C.white);
      } else {
        s.flat(u, v, 0.16, 1.2, lineY, C.white);
        s.flat(u, v + 0.66, 0.42, 0.3, lineY, C.white);
        s.flat(u, v + 0.82, 0.24, 0.18, lineY, C.white);
      }
    }
    var eg = Math.min(S-.8,4.6, Math.max(2.4, S * 0.34));
    /* 路缘：u=0 短边留入口 */
    s.curb(0.12, 0.12, L - 0.1, 0.12);
    s.curb(0.12, S - 0.12, L - 0.1, S - 0.12);
    s.curb(L - 0.12, 0.12, L - 0.12, S - 0.12);
    s.curb(0.12, 0.12, 0.12, S / 2 - eg / 2);
    s.curb(0.12, S / 2 + eg / 2, 0.12, S - 0.12);
    for (var bi = 0; bi < 5; bi++) {
      s.flat(1.15, S / 2 - eg / 2 + (bi + 0.5) * eg / 5, 0.3, eg / 5 - 0.04, 0.074,
        bi % 2 ? '#1b1e22' : C.yellow);
    }
    arrow(Math.min(1.6, L * 0.12), S / 2, true);
    var fill = Math.max(0.55, Math.min(0.94, (f.meta && f.meta.fill) || 0.68));
    function drawAda(u, v, w, d) {
      s.flat(u, v, Math.max(0.5, w - 0.14), Math.max(0.5, d - 0.14), 0.068, '#1b5588');
      paintAdaFloor(s, u, v, w, d);
    }
    function stallLines(v, rd, n, uStart, sw, ada) {
      line(uStart, v, 0.1, rd);
      for (var i = 0; i < n; i++) line(uStart + (i + 1) * sw, v, 0.1, rd);
      line(uStart, v - rd / 2, sw, 0.1);
      line(uStart + n * sw, v - rd / 2, sw, 0.1);
      if (ada) drawAda(uStart + sw / 2, v, sw, rd);
      return uStart;
    }
    var mode;
    if (S >= 8.0 && L >= 7.5) mode = 'double';
    else if (S >= 5.0 && L >= 5.0) mode = 'single';
    else if (S >= 3.0 && L >= 3.4) mode = 'parallel';
    else mode = 'mini';
    if (mode === 'double') {
      var rd = Math.min(4.5, Math.max(2.85, (S - 2.1) / 2));
      var vA = 0.36 + rd / 2, vB = S - 0.36 - rd / 2;
      var sw = 2.35, uStart = 1.15, n = Math.max(1, Math.floor((L - uStart - 0.45) / sw));
      var carLen = Math.max(2.5, rd - 0.32), carWid = 1.48;
      /* 下排：第一格无障碍 */
      stallLines(vA, rd, n, uStart, sw, true);
      for (var a = 0; a < n; a++) {
        var ua = uStart + (a + 0.5) * sw;
        if (a === 0) continue;
        if (r() < fill) {
          if(!car(s, ua, vA, 'v', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: carLen, wid: carWid, reverse: a % 2 === 0 }))continue;
          wheelStop(s, ua, 0.36 + rd - 0.25, 'u');
        }
      }
      /* 上排 */
      line(uStart, vB, 0.1, rd);
      for (var b = 0; b < n; b++) {
        var ub = uStart + (b + 0.5) * sw;
        line(uStart + (b + 1) * sw, vB, 0.1, rd);
        if (r() < fill) {
          if(!car(s, ub, vB, 'v', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: carLen, wid: carWid, reverse: b % 2 === 1 }))continue;
          wheelStop(s, ub, S - 0.36 - rd + 0.25, 'u');
        }
      }
      line(uStart, S / 2, n * sw, 0.09, '#d9c66a');
      var lus = L > 10 ? [L * 0.28, L * 0.66] : [L * 0.5];
      for (var l = 0; l < lus.length; l++) lamp(s, lus[l], S / 2, 4.5, { pool: 3.2 });
    } else if (mode === 'single') {
      var rd2 = Math.min(4.6, Math.max(3.0, S - 1.75));
      var vc = 0.34 + rd2 / 2;
      var sw2 = 2.45, us2 = 1.15, n2 = Math.max(1, Math.floor((L - us2 - 0.4) / sw2));
      var cl2 = Math.max(2.6, rd2 - 0.3), cw2 = 1.5;
      stallLines(vc, rd2, n2, us2, sw2, true);
      for (var i2 = 0; i2 < n2; i2++) {
        var ux = us2 + (i2 + 0.5) * sw2;
        if (i2 === 0) continue;
        if (r() < fill) {
          if(!car(s, ux, vc, 'v', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: cl2, wid: cw2, reverse: i2 % 2 === 0 }))continue;
          wheelStop(s, ux, 0.34 + rd2 - 0.25, 'u');
        }
      }
      var aisleV = (0.34 + rd2 + S - 0.28) / 2;
      arrow(Math.min(1.5, L * 0.13), aisleV, true);
      var lus2 = L > 10 ? [L * 0.3, L * 0.7] : [L * 0.5];
      for (var l2 = 0; l2 < lus2.length; l2++) lamp(s, lus2[l2], S - 0.78, 4.4, { pool: 3.0 });
    } else if (mode === 'parallel') {
      var bd = Math.min(2.25, S - 1.1);
      var bayLen = Math.min(5.2, (L - 1.6) / 2);
      var n3 = Math.max(1, Math.floor((L - 1.4) / (bayLen + 0.12)));
      var vc3 = S - 0.3 - bd / 2;
      line(1+n3*bayLen/2,vc3+bd/2,n3*bayLen,.1);
      line(1+n3*bayLen/2,vc3-bd/2,n3*bayLen,.1);
      for (var i3 = 0; i3 <= n3; i3++) line(1.0 + i3 * bayLen, vc3, 0.1, bd);
      drawAda(1.0 + bayLen / 2, vc3, bayLen - 0.1, bd);
      for (var j3 = 1; j3 < n3; j3++) {
        var uc = 1.0 + (j3 + 0.5) * bayLen;
        if (r() < fill) {
          if(!car(s, uc, vc3, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: Math.min(bayLen - 0.2, 4.0), wid: Math.min(1.5, bd - 0.3), reverse: j3 % 2 === 0 }))continue;
          wheelStop(s,uc+bayLen/2-.18,vc3,'v');
        }
      }
      arrow(Math.min(1.6, L * 0.13), Math.max(0.8, vc3 - bd / 2 - 0.75), true);
      var lus3 = L > 8 ? [L * 0.3, L * 0.7] : [L * 0.5];
      for (var l3 = 0; l3 < lus3.length; l3++) lamp(s, lus3[l3], 0.7, 4.2, { pool: 2.8 });
    } else {
      var bd4 = Math.min(2.0, S - 0.55), bl4 = Math.min(4.2, L - 0.7);
      var u0 = (L - bl4) / 2, v0 = (S - bd4) / 2 + 0.1;
      s.flat(u0 + bl4 / 2, v0, bl4, bd4, 0.069, '#1b5588');
      line(u0+bl4/2, v0 - bd4 / 2, bl4, 0.08);
      line(u0+bl4/2, v0 + bd4 / 2, bl4, 0.08);
      line(u0, v0, 0.08, bd4);
      line(u0 + bl4, v0, 0.08, bd4);
      if (S >= 2.4 && L >= 3.4) {
        car(s, u0 + bl4 / 2, v0, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: Math.max(1.7, bl4 - 0.35), wid: Math.max(1.0, bd4 - 0.3) });
      }
      lamp(s, Math.min(L - 0.5, u0 + bl4 + 0.25), Math.min(S - 0.45, v0), 3.8, { pool: 2.4 });
    }
    /* 入口 P 牌 + 防撞柱 */
    signPost(s, 0.48, Math.min(S - 0.5, Math.max(0.65, S / 2 - eg / 2 - 0.32)), 2.7, SIGN.parking, '-u', Math.min(1.15, S - 0.45));
    bollard(s, 0.65, S / 2 - eg / 2 - 0.12, 0.8, C.yellow, true);
    bollard(s, 0.65, S / 2 + eg / 2 + 0.12, 0.8, C.yellow, true);
  }
  return {gasStationList, genParking};
}
