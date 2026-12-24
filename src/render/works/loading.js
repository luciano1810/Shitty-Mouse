function worksLoading(materials,fixtures){
  const {C, SIGN, shadeC}=materials;
  const {axisOpt, bench, bus, fence, hazardBand, lamp, pallet, signPost, wheelStop}=fixtures;
  /* =========================================================
     3. 卸货区 loading
     ========================================================= */
  function forklift(s, u, v, dir, color) {
    var col = color || C.yellow;
    var len = 1.9, wid = 1.02;
    var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
    var y = 0.16;
    s.box(u, v, du, dv, y, 0.55, col);
    /* 配重 + 座椅 + 护顶架 */
    var back = dir === 'u' ? -0.55 : 0;
    s.box(u + (dir === 'u' ? back : 0), v + (dir === 'v' ? back : 0), dir === 'u' ? 0.45 : wid, dir === 'u' ? wid : 0.45, y + 0.1, 0.68, shadeC(col, 0.72));
    s.box(u, v, 0.5, 0.5, y + 0.62, 0.3, C.dark);
    /* 四柱顶棚 */
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
      var pu = u + (dir === 'u' ? a * 0.45 : b * wid * 0.42);
      var pv = v + (dir === 'u' ? b * wid * 0.42 : a * 0.45);
      s.box(pu, pv, 0.055, 0.055, y + 0.6, 1.35, C.steel, { family: 'metal' });
    }
    s.box(u, v, du * 0.86, dv * 0.86, y + 1.92, 0.08, C.steel, { family: 'metal' });
    /* 门架 + 货叉（前方 = +u 或 +v） */
    var fu = u + (dir === 'u' ? len / 2 - 0.16 : 0), fv = v + (dir === 'v' ? len / 2 - 0.16 : 0);
    s.box(fu, fv, dir === 'u' ? 0.16 : wid * 0.8, dir === 'u' ? wid * 0.8 : 0.16, y, 2.35, C.dark, { family: 'metal' });
    s.box(fu, fv, dir === 'u' ? 0.1 : wid * 0.74, dir === 'u' ? wid * 0.74 : 0.1, y + 0.9, 0.12, C.steelXL, { family: 'metal' });
    for (var f = -1; f <= 1; f += 2) {
      var ku = u + (dir === 'u' ? len / 2 + 0.42 : f * 0.28);
      var kv = v + (dir === 'v' ? len / 2 + 0.42 : f * 0.28);
      s.box(ku, kv, dir === 'u' ? 0.78 : 0.11, dir === 'u' ? 0.11 : 0.78, y + 0.02, 0.08, C.steelXL, { family: 'metal' });
    }
    /* 轮 */
    var wopt = axisOpt(s, dir === 'v' ? 'u' : 'v'); wopt.seg = 7;
    for (var q = -1; q <= 1; q += 2) for (var t = -1; t <= 1; t += 2) {
      var wu = u + (dir === 'u' ? q * 0.55 : t * (wid / 2 - 0.03));
      var wv = v + (dir === 'u' ? t * (wid / 2 - 0.03) : q * 0.55);
      s.cylC(wu, wv, 0.25, 0.27, 0.2, '#14181d', wopt);
    }
    /* 警示灯 */
    var gu = u + (dir === 'u' ? 0.1 : 0), gv = v + (dir === 'v' ? 0.1 : 0);
    s.box(gu, gv, 0.14, 0.14, y + 2.02, 0.14, C.amber, { family: 'glow', flatColor: true });
    s.decal(u, v, du + 0.2, dv + 0.2, '#0a0c0f', 0.06);
  }
  function genLoading(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('asphalt');
    var pd = Math.min(2.25, Math.max(0.55, S * 0.3));
    var vBack = S - 0.25, vp = vBack - pd / 2, vf = vBack - pd;
    /* 月台 */
    s.platform(L/2,vp,L-.5,pd,.92,C.concrete);
    /* 月台前沿警示条 */
    hazardBand(s, 0.4, vf - 0.01, L - 0.4, vf + 0.11, 0.78, 0.14, true);
    /* 前方路缘（中间留车道口） */
    var eg = Math.min(4.4, Math.max(2.2, L * 0.35));
    s.curb(0.12, 0.12, L / 2 - eg / 2 - 0.1, 0.12);
    s.curb(L / 2 + eg / 2 + 0.1, 0.12, L - 0.12, 0.12);
    s.curb(0.12, 0.12, 0.12, S - 0.2);
    s.curb(L - 0.12, 0.12, L - 0.12, S - 0.2);
    /* 装卸门 */
    var big = L >= 6.5;
    var doorN = L >= 16 ? 4 : L >= 11 ? 3 : L >= 6.5 ? 2 : 1;
    var span = L - 1.8;
    var pitch = span / doorN;
    var doorW = Math.min(3.1, Math.max(1.1, pitch - 1.2));
    var doorH = Math.min(3.35, Math.max(2.1, 0.9 + (S - 0.6)));
    if (doorH > 3.5) doorH = 3.5;
    for (var d = 0; d < doorN; d++) {
      var du = 0.9 + (d + 0.5) * pitch;
      /* 门洞与卷帘 */
      s.box(du, vBack - 0.02, doorW + 0.28, 0.16, 0.9, doorH + 0.24, C.steel, { family: 'metal' });
      s.box(du, vBack + 0.04, doorW, 0.1, 0.93, doorH, '#22343b');
      for (var sl = 0; sl < 7; sl++) {
        s.box(du, vBack + 0.09, doorW - 0.08, 0.04, 1.02 + sl * (doorH - 0.22) / 7, 0.07, '#40606a');
      }
      /* 门口黄黑柱 */
      for (var sd = -1; sd <= 1; sd += 2) {
        s.box(du + sd * (doorW / 2 + 0.34), vf - 0.26, 0.2, 0.2, 0.04, 1.15, C.yellow);
        s.box(du + sd * (doorW / 2 + 0.34), vf - 0.26, 0.22, 0.22, 0.42, 0.16, '#191c20');
        s.box(du + sd * (doorW / 2 + 0.34), vf - 0.26, 0.22, 0.22, 0.82, 0.16, '#191c20');
      }
      /* 门头灯 + 光池 */
      s.box(du, vf + 0.1, Math.min(1.5, doorW * 0.7), 0.16, 3.72, 0.12, C.coolW, { family: 'glow', flatColor: true });
      s.pool(du, vf - 1.15, 2.8, '#bfe0ff', 'cool');
      /* 门前禁止停车黄线 */
      for (var hh = 0; hh < 4; hh++) {
        s.flat(du - doorW / 2 + (hh + 0.5) * doorW / 4, vf - 0.85, doorW / 4 - 0.14, 0.36, 0.074, C.yellow);
      }
    }
    /* 雨棚 */
    var cFront = Math.max(0.6, vf - 2.15);
    var cBack = S - 0.12;
    var cDepth = Math.max(0.7, cBack - cFront);
    var cv = (cFront + cBack) / 2;
    var canW = L - 0.4;
    s.box(L / 2, cv, canW, cDepth, 4.18, 0.16, '#2c4a54');
    s.box(L / 2, cv, canW + 0.04, cDepth + 0.04, 4.1, 0.08, C.dark, { family: 'metal' });
    /* 雨棚前沿檐口 */
    s.box(L / 2, cFront + 0.06, canW, 0.14, 4.06, 0.38, '#3d6672');
    if (canW > 4.5) {
      s.sign(L / 2, cFront - 0.02, 4.34, Math.min(3.2, canW * 0.45), 0.62, '-v', SIGN.loading);
    }
    /* 雨棚柱 */
    if (S >= 3.2 && canW > 4) {
      var pn = Math.max(2, Math.round(L / 6));
      for (var pi = 0; pi <= pn; pi++) {
        var pu = 0.45 + (L - 0.9) * pi / pn;
        s.box(pu, cFront + 0.14, 0.14, 0.14, 0.04, 4.1, C.steel, { family: 'metal' });
      }
    }
    /* 雨棚下灯带 */
    var stripN = big ? Math.min(doorN, 3) : 1;
    for (var si = 0; si < stripN; si++) {
      var su = 0.9 + (si + 0.5) * span / stripN;
      s.box(su, cv - 0.2, Math.min(2.4, doorW * 1.1), 0.16, 4.02, 0.08, C.coolW, { family: 'glow', flatColor: true });
      s.pool(su, cv - 0.5, 2.6, '#a9d9ff', 'cool');
    }
    /* 货盘 */
    var palN = L >= 10 ? 4 : L >= 5 ? 2 : 1;
    for (var p = 0; p < palN; p++) {
      var pu2 = 0.85 + (p + 0.5) * (L - 1.7) / palN;
      var pv2 = Math.max(0.95, Math.min(vf - 1.4, S * 0.36 + (p % 2) * 0.35));
      if (s.free(pu2, pv2, 1.35, 1.15, 0.08)) pallet(s, pu2, pv2, r() > 0.5 ? 'u' : 'v', r, { wrap: p % 3 === 0 });
    }
    /* 叉车剪影 */
    if (L >= 5.2 && S >= 3.3) {
      var fu = L * 0.63, fv2 = Math.max(1.25, vf - 1.05);
      if (s.free(fu, fv2, 3.0, 1.5, 0.05)) {
        forklift(s, fu - 0.5, fv2, 'u', C.yellow);
        s.pool(fu, fv2, 1.9, '#ffcf80', 'warm');
      }
    }
    /* 地面通道线 + 入口箭头 */
    s.flat(L * 0.5, Math.max(0.55, S * 0.14), Math.min(L * 0.8, 8), 0.11, 0.075, C.white);
    if (S >= 6.5) s.flat(L * 0.5, 0.5, 1.5, 0.16, 0.076, C.white);
    /* 入口灯 + 标牌 */
    if (L >= 6) {
      lamp(s, Math.min(L - 0.7, 1.2), Math.max(0.7, vf - 0.7), 4.8, { pool: 3.0 });
      if (L >= 9) signPost(s, L - 0.75, Math.min(1.2, S / 2), 2.9, SIGN.loading, '-v', Math.min(1.9, S - 0.5));
    } else if (L >= 3.2) {
      s.sign(L / 2, cFront - 0.06, Math.min(3.9, 1.2 + doorH), Math.min(2.2, L * 0.55), 0.56, '-v', SIGN.loading);
    }
    /* 小件：托盘空堆 + 锥桶 */
    if (L >= 5 && S >= 4) {
      var cu = L - 1.1, cv2 = Math.max(1.0, vf - 1.2);
      if (s.free(cu, cv2, 1.4, 1.2, 0.05)) pallet(s, cu, cv2, 'u', r, { empty: true });
      s.cone(Math.max(0.8, L * 0.2), 0.9, 0.2, 0.03, 0.52, C.orange, { seg: 7 });
    }
  }

  /* =========================================================
     4. 公交总站 busterminal
     ========================================================= */
  function shelter(s, u, v, w, d, tileAd, r) {
    var h = 2.95;
    /* 四柱 + 屋顶 */
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
      s.box(u + a * (w / 2 - 0.12), v + b * (d / 2 - 0.1), 0.1, 0.1, 0.22, h, C.steel, { family: 'metal' });
    }
    s.box(u, v, w + 0.35, d + 0.3, h + 0.02, 0.16, C.blue);
    s.box(u, v, w + 0.48, d + 0.42, h - 0.08, 0.12, '#254b60');
    s.box(u, v, w * 0.8, 0.16, h - 0.2, 0.08, C.coolW, { family: 'glow', flatColor: true });
    s.pool(u, v - 0.3, 2.9, '#a9d9ff', 'cool');
    /* 玻璃背板 + 侧板 */
    s.box(u, v - d / 2 + 0.14, w - 0.3, 0.05, 0.45, h - 0.65, C.glass, { family: 'glass' });
    for (var rr = -1; rr <= 1; rr += 2) {
      s.box(u + rr * (w / 2 - 0.14), v - d / 2 + 0.14, 0.07, 0.07, 0.22, h, C.steel, { family: 'metal' });
    }
    /* 广告灯箱 */
    var adU = u + (r() > 0.5 ? w * 0.28 : -w * 0.28);
    s.box(adU, v + d / 2 - 0.22, 1.15, 0.1, 0.55, 1.55, C.dark, { family: 'metal' });
    s.sign(adU, v + d / 2 - 0.16, 1.45, 1.05, 1.2, '+v', tileAd == null ? SIGN.adCity : tileAd);
    /* 长椅 */
    bench(s, u, v - d * 0.12, 'u', C.wood);
    /* 站牌小条 */
    var infoU = u - (adU > u ? w * 0.28 : -w * 0.28);
    s.box(infoU, v + d / 2 - 0.22, 0.95, 0.08, 1.65, 0.72, C.screen, { family: 'glow', flatColor: true });
    s.box(infoU, v + d / 2 - 0.26, 1.05, 0.06, 1.58, 0.86, C.dark, { family: 'metal' });
  }
  function genBusTerminal(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('asphalt');
    var pDepth = Math.min(2.9, Math.max(1.9, S * 0.32));
    var pBack = S - 0.3, pFront = pBack - pDepth, pv = (pBack + pFront) / 2;
    /* 站台 */
    CITYPARTS.group('busPlatform',()=>{
      s.platform(L/2,pv,L-.55,pDepth,.28,C.concrete);
      s.flat(L/2,pv,L-.55,.12,.283,C.concreteD);
      s.flat(L/2,pFront+.26,L-1.1,.26,.283,C.yellow);
      for(let t=0;t<Math.floor((L-1.4)/.9);t++)
        s.flat(.9+t*.9,pFront+.26,.34,.12,.286,'#8f6c1f');
    },'works');
    /* 站台边沿黄黑警示 */
    hazardBand(s, 0.5, pFront - 0.02, L - 0.5, pFront + 0.08, 0.04, 0.22, true);
    /* 入口路缘（留出口） */
    s.curb(0.14, 0.14, L * 0.16, 0.14);
    s.curb(L - 0.14, 0.14, L - 0.14, S - 0.18);
    /* 候车棚 ×2（宽场地可 3） */
    var nSh = L >= 14 ? 3 : 2;
    var sw = Math.min(3.4, (L - 2.6) / nSh - 1.2);
    var sd = Math.min(2.0, pDepth - 0.45);
    var sv = pFront + pDepth * 0.58;
    var tileAds = [SIGN.adCity, SIGN.adPort, SIGN.adWorks];
    for (var i = 0; i < nSh; i++) {
      var su = 1.0 + (i + 0.5) * (L - 1.8) / nSh;
      shelter(s, su, sv, sw, sd, tileAds[i % tileAds.length], r);
      /* 候车棚前的小垃圾桶 / 立柱 */
      CITYPARTS.group('trash',owner=>{
        owner.sourceKind='trash';
        const u=su+sw/2+.38,v=sv+sd/2-.2;
        s.box(u,v,.45,.45,.24,.06,C.dark);
        s.box(u,v,.42,.42,.30,.72,C.steel,{family:'metal'});
        s.box(u,v+.21,.31,.02,.81,.14,C.dark);
        s.box(u,v,.46,.46,1.02,.10,C.green);
      },'works');
    }
    /* 发车显示屏（emissive） */
    var du = L / 2, dv = pBack - 0.55;
    s.box(du - 1.1, dv, 0.14, 0.14, 0.26, 3.0, C.steel, { family: 'metal' });
    s.box(du + 1.1, dv, 0.14, 0.14, 0.26, 3.0, C.steel, { family: 'metal' });
    s.box(du, dv + 0.05, 2.75, 0.18, 2.12, 1.05, C.dark, { family: 'metal' });
    s.box(du, dv - 0.02, 2.5, 0.08, 2.22, 0.86, '#0a3c52', { family: 'glow', flatColor: true });
    s.sign(du, dv - 0.09, 2.65, 2.38, 0.82, '-v', SIGN.depart);
    s.sign(du + 0.25, dv - 0.09, 2.3, 1.86, 0.25, '-v', SIGN.bus);
    s.pool(du, dv - 0.8, 2.6, '#7fe6ff', 'cool');
    /* 公交泊位 + 巴士 1-2 辆 */
    var busLen = Math.min(6.3, L - 2.2);
    var lanes = Math.max(1, Math.min(2, Math.floor((pFront - 0.5) / 2.25)));
    var laneV = [];
    for (var l = 0; l < lanes; l++) {
      laneV.push(0.45 + (l + 0.5) * (pFront - 0.7) / lanes);
      s.flat(L * 0.52, laneV[l] - 1.02, L - 2.2, 0.11, 0.074, C.white);
    }
    s.flat(L * 0.52, laneV[laneV.length - 1] + 1.02, L - 2.2, 0.11, 0.074, C.white);
    for (var l2 = 0; l2 < lanes; l2++) {
      var show = l2 === 0 ? true : r() > 0.35;
      if (show) {
        var bcol = [C.yellow, '#3f8a6c', '#3e6f9c', C.red][Math.floor(r() * 4)];
        bus(s, L * 0.54, laneV[l2], 'u', bcol, { len: busLen, pool: false, reverse: false });
        wheelStop(s, L * 0.54 + busLen / 2 + 0.35, laneV[l2], 'v');
      }
    }
    if (lanes === 1) wheelStop(s, L * 0.54 + busLen / 2 + 0.35, laneV[0], 'v');
    /* 地面导向箭头 + 入口 */
    s.flat(L * 0.1, laneV[0], 1.2, 0.16, 0.075, C.white);
    s.flat(L * 0.13, laneV[0], 0.24, 0.5, 0.075, C.white);
    /* 入口站牌 */
    signPost(s, 0.62, pFront + 0.45, 3.15, SIGN.bus, '-u', 2.2);
    /* 站台端灯 */
    lamp(s, 0.72, pBack - 0.55, 5.1, { pool: 3.3 });
    lamp(s, L - 0.72, pBack - 0.55, 5.1, { pool: 3.3 });
    /* 站台后侧栏杆 */
    fence(s, 0.5, pBack + 0.05, L - 0.5, pBack + 0.05, 1.05, { mesh: false, color: C.steelL });
  }
  forklift=CITYPARTS.wrap('works','forklift',forklift);
  shelter=CITYPARTS.wrap('works','shelter',shelter);
  return {genBusTerminal, genLoading};
}
