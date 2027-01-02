function worksStorage(materials,fixtures){
  const {C, CONTAINER_SIZE, CONT_COLS, SIGN, shadeC}=materials;
  const {axisOpt, bar3, barrel, containerStack, fence, lamp, pallet, signPost}=fixtures;
  /* =========================================================
     8. 露天仓储 / 集装箱堆场 openstorage · containeryard
     ========================================================= */
  function pipeRack(s, u, v, len) {
    var h = 1.35;
    for (var e = -1; e <= 1; e += 2) {
      var uu = u + e * len / 2;
      s.box(uu, v - 0.75, 0.22, 0.18, 0.03, h, C.steel, { family: 'metal' });
      s.box(uu, v + 0.75, 0.22, 0.18, 0.03, h, C.steel, { family: 'metal' });
      s.box(uu, v, 0.22, 1.65, h - 0.15, 0.14, C.steel, { family: 'metal' });
      bar3(s, uu, v - 0.75, h - 0.6, uu, v + 0.75, h - 0.15, 0.08, C.steelL);
    }
    const trim={family:'metal',trim:true};
    for(const side of [-1,1]){
      for(const y of [.147,.601]){
        const x=u+side*(len*.5-.224);
        s.box(x,v,.151,1.56,y,.072,C.steel,trim);
        for(const z of [-.72,.72])bar3(s,x,v+z,y+.032,u+side*len*.5,v+z,y+.032,.069,C.steelL);
      }
    }
    var aopt = axisOpt(s, 'u'); aopt.seg = 9; aopt.family = 'metal';
    for (var p = 0; p < 5; p++) {
      const pv=v+(p<3?p-1:p-3.5)*.316,py=p<3?.349:.803;
      const d=len-.194-(p%3)*.048;
      s.cylC(u,pv,.13,py,d,p%3===0?C.steelXL:'#4d5f6d',aopt);
      for(const sign of [-1,1])s.cylC(u+sign*(d*.5+.003),pv,.097,py,.008,C.black,aopt);
    }
    s.pool(u, v, 1.6, '#ffd08a', 'warm');
  }
  function reachStacker(s, u, v, boomLen, color) {
    var col = color || C.orange;
    var y = 0.45, wid = 1.55, len = 4.2;
    s.box(u,v,len,wid,y,1,col).workPaint=shadeC(col,1);
    const cab=u-len*.18,trim={family:'metal',trim:true};
    s.box(cab,v,1.7,wid*.9,y+1,.39,shadeC(col,.88));
    s.box(cab,v,1.576,wid*.837,y+1.39,.672,C.glass,{family:'glass'});
    for(const end of [-1,1])for(const side of [-1,1])
      s.box(cab+end*.79,v+side*.639,.077,.079,y+1.39,.68,col,trim);
    s.box(cab,v,1.73,wid*.93,y+2.056,.105,col,trim);
    s.box(u - len * 0.42, v, 0.5, wid * 0.9, y + 0.2, 0.55, shadeC(col, 0.7));
    for(const side of [-1,1]){
      s.box(cab+.83,v+side*.537,.115,.182,y+1.929,.113,C.dark,trim);
      s.box(cab+.892,v+side*.537,.027,.132,y+1.954,.069,C.warm2,{family:'glow',flatColor:true});
      s.box(u+.21,v+side*.778,3.702,.026,y+.674,.095,C.offwhite,trim);
      for(let j=0;j<3;j++)s.box(u-.286,v+side*.793,.553,.116,y+.12+j*.185,.045,C.steelL,trim);
    }
    /* 大轮 */
    var wopt = axisOpt(s, 'v'); wopt.seg = 14;
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
      s.cylC(u+a*len*.3,v+b*(wid/2-.02),.44,.46,.24,'#14181d',wopt);
      s.cylC(u+a*len*.3,v+b*(wid/2+.102),.253,.46,.036,C.steelXL,wopt);
      s.cylC(u+a*len*.3,v+b*(wid/2+.12),.142,.46,.072,C.dark,wopt);
    }
    /* 伸缩臂 */
    var pivotU = u + len * 0.34, pivotY = y + 1.1;
    var boomAng = Math.atan2(0.72, 1) * 0.82;
    var tipU = pivotU + Math.cos(boomAng) * boomLen;
    var tipY = pivotY + Math.sin(boomAng) * boomLen;
    s.cylC(pivotU,v,.23,pivotY,.677,C.steelL,wopt);
    bar3(s, pivotU, v, pivotY, tipU, v, tipY, 0.34, col);
    bar3(s, pivotU + 0.5, v, pivotY + 0.1, tipU, v, tipY, 0.17, shadeC(col, 1.08));
    bar3(s, u + len * 0.08, v, y + 0.5, pivotU + 0.4, v, pivotY + 0.15, 0.16, C.steel);
    /* 吊具 */
    s.box(tipU + 0.5, v, 1.4, wid * 1.05, tipY - 0.3, 0.22, C.steel, { family: 'metal' });
    s.box(tipU + 0.5, v, 0.1, 0.1, tipY - 1.35, 1.1, C.dark, { family: 'metal' });
    s.box(tipU + 0.5, v, 1.3, wid * 1.0, tipY - 1.55, 0.2, shadeC(col, 0.85));
    for(const k of [-1,1]){
      bar3(s,tipU+.5,v+k*.52,tipY-.275,tipU+.5,v+k*.52,tipY-1.368,.037,C.dark);
      s.box(tipU+.5,v+k*.589,1.414,.148,tipY-1.617,.082,C.steel,trim);
    }
    /* 警示灯 */
    s.box(u - len * 0.18, v, 0.16, 0.16, y + 2.15, 0.16, C.amber, { family: 'glow', flatColor: true });
    s.pool(u, v, 2.6, '#ffb45c', 'warm');
    s.decal(u, v, len + 0.5, wid + 0.5, '#0a0c0f', 0.06);
  }
  function gantry(s, u, v0, v1, h, color) {
    var col = color || C.yellow;
    const trim={family:'metal',trim:true};
    var span = Math.abs(v1 - v0);
    var cv = (v0 + v1) / 2;
    for (var e = -1; e <= 1; e += 2) {
      var vv = e < 0 ? v0 : v1;
      for (var a = -1; a <= 1; a += 2) {
        s.box(u + a * 1.25, vv, 0.24, 0.24, 0.05, h, col, { family: 'metal' });
        s.box(u + a * 1.25, vv, 0.5, 0.42, 0.02, 0.25, C.steel, { family: 'metal' });
        /* 行走轮 */
        var wopt = axisOpt(s, 'v'); wopt.seg = 8;
        s.cylC(u + a * 1.25, vv, 0.22, 0.24, 0.34, C.dark, wopt);
      }
      // 两端立柱与纵梁之间原有整米空隙，支撑架上下都落在立柱上。
      s.box(u,vv,2.88,.398,h-.229,.285,col,trim);
      for(const sign of [-1,1])bar3(s,u+sign*1.25,vv,h-1.44,u+sign*.324,vv,h-.122,.142,shadeC(col,.72));
      /* 门架横撑 */
      s.box(u, vv, 2.5, 0.16, h * 0.45, 0.16, col, { family: 'metal' });
      bar3(s, u - 1.25, vv, 0.3, u + 1.25, vv, h * 0.45, 0.09, col);
      bar3(s, u + 1.25, vv, 0.3, u - 1.25, vv, h * 0.45, 0.09, col);
      s.box(u, vv, 0.36, 0.36, h - 0.1, 0.36, shadeC(col, 0.82), { family: 'metal' });
      s.box(u, vv, 0.18, 0.18, h + 0.2, 0.16, C.redglow, { family: 'glow', flatColor: true });
    }
    /* 主梁 */
    s.box(u, cv, 0.7, span + 1.2, h, 0.5, col, { family: 'metal' });
    s.box(u,cv,.5,span,h-.334,.334,shadeC(col,.82),{family:'metal'});
    s.box(u,cv,.768,span+.4,h-.358,.067,C.steel,trim);
    /* 小车 + 吊具 */
    var tu = u + 0.2, tv = cv - span * 0.18;
    s.box(tu, tv, 1.1, 0.9, h - 0.52, 0.34, C.steel, { family: 'metal' });
    for(const a of [-1,1])for(const b of [-1,1]){
      bar3(s,tu+a*.413,tv+b*.285,h-.507,tu+a*.514,tv+b*.318,h-1.362,.032,C.dark);
      s.box(tu+a*.52,tv+b*.326,.166,.137,h-1.568,.18,C.steel,trim);
    }
    s.box(tu,tv,1.25,.95,h-1.49,.15,col);
    s.box(tu,tv,.44,.346,h-1.34,.16,C.steel,trim);
    /* 投光灯 */
    for (var l = -1; l <= 1; l += 2) {
      bar3(s,u+l*.261,cv+l*span*.35,h-.158,u+l*.45,cv+l*span*.35,h-.84,.055,C.steelL);
      s.box(u + l * 0.45, cv + l * span * 0.35, 0.36, 0.22, h - 1.0, 0.18, C.coolW, { family: 'glow', flatColor: true });
      s.pool(u + l * 0.45, cv + l * span * 0.35, 4.0, '#a9d9ff', 'cool');
    }
    s.pool(u, cv, 3.8, '#ffcf80', 'warm');
  }
  function genOpenStorage(s, isYard) {
    var L = s.L, S = s.S, r = s.rng, f = s.f;
    s.ground(f.theme || (isYard ? 'asphalt' : 'gravel'));
    var occ = [];
    function reserve(u, v, du, dv) { occ.push([u - du / 2 - 0.16, v - dv / 2 - 0.16, u + du / 2 + 0.16, v + dv / 2 + 0.16]); }
    function clearOf(u, v, du, dv) {
      for (var i = 0; i < occ.length; i++) {
        var q = occ[i];
        if (u + du / 2 > q[0] && u - du / 2 < q[2] && v + dv / 2 > q[1] && v - dv / 2 < q[3]) return false;
      }
      return s.free(u, v, du, dv, 0.04);
    }
    var narrow = S < 3.5;
    var oneRow = S < 7.8;
    const useCrane=isYard&&L>=7&&S>=6.2&&!s.under&&s.free(L*.52,S*.5,3.041,S-.48,.044);
    var rows=oneRow?[!useCrane&&S>=4.4?S-1.72:S*.5]:[2.2,S-2.2];
    var aisleV = narrow ? S * 0.5 : (oneRow ? 1.214 : S * 0.5);
    /* 通道地坪 + 车道线 */
    s.flat(L * 0.5, aisleV, L - 1.1, Math.min(2.6, Math.max(0.9, S * 0.22)), 0.053, '#5d5f59');
    s.flat(L * 0.5, Math.max(0.25, aisleV - 0.72), L - 1.3, 0.09, 0.076, C.white);
    s.flat(1.15, aisleV, 1.35, 0.15, 0.077, C.white);
    s.flat(1.45, aisleV, 0.27, 0.5, 0.077, C.white);
    var stacks = [], maxLayers = 0;
    var canContainer = !narrow && L >= 7.2 && S >= 3.6;
    if (canContainer) {
      var cw = Math.min(CONTAINER_SIZE.L, L - 1.9), cd = CONTAINER_SIZE.W;
      var withGantry = useCrane && L >= 12;
      var stackCount;
      if (withGantry) stackCount = L >= 18 ? 2 : 1;
      else stackCount = L >= 13 && !isYard ? 2 : 1;
      var maxEnd = withGantry ? L - 4.4 : L - 0.5;
      var layersBase = isYard ? (S >= 6.5 ? 3 : 2) : (S >= 5.2 ? 2 : 1);
      for (var ri = 0; ri < rows.length; ri++) {
        var sv = rows[ri];
        if (sv - cd / 2 < 0.4 || sv + cd / 2 > S - 0.35) continue;
        for (var k = 0; k < stackCount; k++) {
          var su = 0.95 + cw / 2 + k * (cw + 1.25);
          if (su + cw / 2 > maxEnd) continue;
          var layers = Math.max(1, layersBase - (ri === 1 ? 1 : 0) - (k === stackCount - 1 && r() > 0.6 ? 1 : 0));
          layers = Math.min(3,layers,Math.floor((s.maxTop-.08)/CONTAINER_SIZE.H));
          if(layers<1)continue;
          if (!clearOf(su, sv, cw, cd)) continue;
          var col = CONT_COLS[(k + ri * 2 + Math.floor(r() * 3)) % CONT_COLS.length];
          /* 混凝土箱位 */
          s.flat(su, sv, cw + 0.55, cd + 0.6, 0.055, '#5b5d57');
          containerStack(s, su, sv, 'u', layers, col, { h: CONTAINER_SIZE.H, len: cw });
          reserve(su, sv, cw, cd);
          stacks.push([su, sv, cw, cd, layers]);
          maxLayers = Math.max(maxLayers, layers);
          /* 箱位标线 */
          s.flat(su, sv - cd / 2 - 0.28, cw + 0.1, 0.1, 0.076, C.yellow);
          s.flat(su, sv + cd / 2 + 0.28, cw + 0.1, 0.1, 0.076, C.yellow);
          s.flat(su - cw / 2 - 0.28, sv, 0.1, cd, 0.076, C.yellow);
        }
      }
    }
    /* 龙门吊（大堆场）/ 正面吊（小堆场或露天仓储） */
    if(useCrane){
      const gh=Math.max(6.9,maxLayers*CONTAINER_SIZE.H+1.89);
      gantry(s,L*.52,.72,S-.72,gh,r()>.5?C.yellow:C.orange);
      for(const side of [.72,S-.72])reserve(L*.52,side,3.02,.45);
    }else if(S>=4.4&&L>=(isYard?7.5:8.5)&&(isYard||r()>.25)){
      // 完整吊臂与吊架的占地也要避让箱位。原判断只给车轮留位。
      const boom=Math.min(isYard?4.2:4.8,L*(isYard?.3:.32),(s.maxTop-1.71)/.49);
      const width=4.811+.873*boom;
      if(boom>1.9)for(const center of [L*.5,L-.45-width*.5]){
        if(!clearOf(center,aisleV,width,1.924))continue;
        reachStacker(s,center-width*.5+2.14,aisleV,boom,C.orange);
        reserve(center,aisleV,width,1.924);break;
      }
    }
    /* 货盘 / 桶 / 钢管架 */
    var freeSpots = [];
    for (var z = 0; z < 4; z++) for (var x = 0; x < 8; x++) {
      var pu = 0.8 + (x + 0.5) * (L - 1.6) / 8;
      var pv = 0.55 + (z + 0.5) * Math.max(0.6, S - 1.1) / 4;
      freeSpots.push([pu, pv]);
    }
    freeSpots.sort(function () { return r() - 0.5; });
    var placed = 0, target = isYard ? 4 : 7;
    for (var fs = 0; fs < freeSpots.length && placed < target; fs++) {
      var uu = freeSpots[fs][0], vv = freeSpots[fs][1];
      var kind = (fs + Math.floor(r() * 3)) % 3;
      const rack=kind===2&&L>=8&&S>=4.5;
      if(!clearOf(uu,vv,rack?Math.min(3,L*.24)+.22:kind===1?1.8:1.6,rack?1.69:1.32))continue;
      if (kind === 0) { pallet(s, uu, vv, r() > 0.5 ? 'u' : 'v', r, { stack: 1 + (r() > 0.45 ? 1 : 0) }); reserve(uu, vv, 1.5, 1.3); }
      else if (kind === 1) {
        for (var bb = 0; bb < 3; bb++) barrel(s, uu + (bb - 1) * 0.55, vv, [C.blue, C.red, C.olive][bb], false);
        reserve(uu, vv, 1.8, 1.0);
      } else {
        if (L >= 8 && S >= 4.5) { pipeRack(s, uu, vv, Math.min(3.0, L * 0.24)); reserve(uu, vv, 3.2, 1.7); }
        else { pallet(s, uu, vv, 'u', r, { stack: 1 }); reserve(uu, vv, 1.5, 1.3); }
      }
      placed++;
    }
    /* 窄条：钢管架 + 货盘成排 */
    if (narrow) {
      var pn = Math.max(1, Math.floor((L - 1.2) / 3.2));
      for (var q = 0; q < pn; q++) {
        var qu = 0.8 + (q + 0.5) * (L - 1.6) / pn;
        var qv = S * 0.5;
        if(!clearOf(qu,qv,Math.min(2.6,L/pn-.6),1.6))continue;
        if (q % 2 === 0) pipeRack(s, qu, qv, Math.max(1.2, Math.min(2.6, L / pn - 0.6)));
        else pallet(s, qu, qv, 'u', r, { stack: 2 });
      }
    }
    /* 零星木箱 / 垫木 */
    for (var ex = 0; ex < 2; ex++) {
      var eu = L * 0.6 + ex * 1.5, ev = Math.max(0.8, Math.min(S - 0.8, aisleV + 1.5));
      if (clearOf(eu, ev, 1.2, 1.1)) {
        const box=s.box(eu,ev,1,.9,.05,.85,C.woodL);
        CITYPARTS.frame(box,()=>{
          s.box(eu,ev,1.02,.92,.9,.08,C.wood);
          for(const j of [-1,1])s.box(eu+j*.32,ev,.041,.931,.053,.939,C.dark,{family:'metal',trim:true});
        });
        reserve(eu,ev,1.02,.94);
      }
    }
    /* 轮胎 */
    for (var ty = 0; ty < 2; ty++) {
      var tu = L * 0.82 + ty * 0.7, tv = Math.max(0.8, Math.min(S - 0.8, aisleV + 1.3));
      if (clearOf(tu, tv, 0.8, 0.8)) {
        CITYPARTS.group('fixture',()=>{
          s.cyl(tu,tv,.38,.03,.22,'#1a1d21',{seg:14});
          s.cyl(tu,tv,.221,.24,.051,C.steelL,{seg:12,family:'metal'});
          s.cyl(tu,tv,.149,.29,.007,C.dark,{seg:10,family:'metal',trim:true});
        },'works');
        reserve(tu,tv,.78,.78);
      }
    }
    /* 堆场边缘挡块 */
    if (isYard && S >= 4) {
      for (var cb = 0; cb < Math.max(1, Math.floor(L / 6)); cb++) {
        const pos=.78+cb*6;
        if(clearOf(pos,.32,1.4,.32)){
          s.box(pos,.32,1.4,.32,.03,.55,C.concreteL);
          reserve(pos,.32,1.4,.32);
        }
      }
    }
    /* 灯 + 标牌 */
    var lampN = L >= 14 ? 3 : 2;
    for (var ln = 0; ln < lampN; ln++) {
      var lu = 1.2 + (ln + 0.5) * (L - 2.4) / lampN;
      var lv = Math.max(0.7, Math.min(S - 0.7, aisleV - 1.35));
      if(ln%2&&oneRow)continue;
      for(const z of [ln%2?Math.min(S-.7,aisleV+1.4):lv,aisleV,S-.44,.44])if(clearOf(lu,z,.55,.55)){
        lamp(s,lu,z,Math.min(s.maxTop-.5,isYard?7.2:6.4),{cool:isYard,pool:4});
        reserve(lu,z,.55,.55);break;
      }
    }
    signPost(s, 0.62, Math.max(0.8, Math.min(S - 0.6, aisleV)), 3.1, isYard ? SIGN.container : SIGN.storage, '-u', Math.min(1.9, S - 0.5));
    if (isYard) s.flat(L / 2, 0.28, L * 0.55, 0.12, 0.077, C.yellow);

    s.stacks = stacks.length;
  }

  /* =========================================================
     9. 铁路侧线 railsiding
     ========================================================= */
  function boxcar(s, u, v, len, color) {
    var h = 2.1, w = 2.24;
    /* 底架 */
    s.box(u, v, len, w, 0.42, 0.22, '#2b2e31', { family: 'metal' });
    s.box(u, v, len * 0.94, w * 0.92, 0.6, 0.06, '#4a4d50', { family: 'metal' });
    /* 车体 */
    s.box(u, v, len, w, 0.64, h, color);
    s.box(u, v, len + 0.06, w + 0.06, 0.64, 0.16, shadeC(color, 0.68), { family: 'metal' });
    s.box(u, v, len + 0.04, w + 0.04, 0.64 + h - 0.13, 0.14, shadeC(color, 0.72), { family: 'metal' });
    /* 圆弧车顶（两级台阶） */
    s.box(u, v, len * 0.99, w * 0.9, 2.74, 0.16, shadeC(color, 0.92));
    s.box(u, v, len * 0.97, w * 0.7, 2.9, 0.1, shadeC(color, 0.86));
    for (var rr = 0; rr < 7; rr++) {
      s.box(u - len * 0.42 + rr * len * 0.14, v, 0.07, w * 0.88, 2.9, 0.04, shadeC(color, 0.6), { family: 'metal' });
    }
    /* 侧壁竖筋 + 滑门 + 锁杆 */
    var ribs = 8;
    for (var i = 0; i < ribs; i++) {
      var ru = u - len / 2 + 0.38 + i * (len - 0.76) / (ribs - 1);
      for (var sd = -1; sd <= 1; sd += 2) {
        s.box(ru, v + sd * (w / 2 + 0.025), 0.06, 0.05, 0.72, h - 0.2, shadeC(color, 0.78), { family: 'metal' });
      }
    }
    for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
      s.box(u + len * 0.16, v + sd2 * (w / 2 + 0.045), len * 0.3, 0.05, 0.78, h - 0.34, shadeC(color, 1.08));
      s.box(u + len * 0.16, v + sd2 * (w / 2 + 0.07), len * 0.32, 0.04, 0.7, 0.07, C.steelXL, { family: 'metal' });
      s.box(u + len * 0.16, v + sd2 * (w / 2 + 0.07), len * 0.32, 0.04, 0.78 + h - 0.4, 0.07, C.steelXL, { family: 'metal' });
      for (var lr = -1; lr <= 1; lr += 2) {
        s.cyl(u + len * 0.16 + lr * len * 0.12, v + sd2 * (w / 2 + 0.09), 0.035, 0.8, h - 0.4, '#b7b09c', { seg: 5, family: 'metal' });
      }
      // 铁路货车用反光牌，避免整块编号牌在夜里自发光。
      s.box(u-len*.26,v+sd2*(w/2+.06),.9,.03,1.8,.4,C.offwhite,{family:'metal'});
      for(const end of [-1,1])s.box(u+end*len*.431,v+sd2*(w/2+.045),.262,.021,.681,.074,C.amber,{family:'metal'});
      s.box(u - len * 0.24, v + sd2 * (w / 2 + 0.08), 0.55, 0.03, 1.55, 0.12, '#4d4a40');
    }
    /* 端梯 + 端板 */
    for (var e = -1; e <= 1; e += 2) {
      var eu = u + e * (len / 2 + 0.04);
      s.box(eu, v, 0.1, w * 0.94, 0.66, h - 0.1, shadeC(color, 0.82));
      s.box(eu + e * 0.06, v - w * 0.36, 0.06, 0.06, 0.8, 1.7, C.steelL, { family: 'metal' });
      s.box(eu + e * 0.06, v + w * 0.36, 0.06, 0.06, 0.8, 1.7, C.steelL, { family: 'metal' });
      for (var rg = 0; rg < 5; rg++) {
        s.box(eu + e * 0.1, v, 0.05, w * 0.72, 0.9 + rg * 0.34, 0.04, C.steelL, { family: 'metal' });
      }
    }
    /* 转向架 + 轮 */
    var wopt = axisOpt(s, 'v'); wopt.seg = 14;
    for (var b = -1; b <= 1; b += 2) {
      var bu = u + b * len * 0.3;
      s.box(bu, v, 1.3, w * 0.62, 0.24, 0.32, '#1c1f22', { family: 'metal' });
      s.box(bu, v - w * 0.3, 1.1, 0.12, 0.3, 0.24, '#2f3336', { family: 'metal' });
      s.box(bu, v + w * 0.3, 1.1, 0.12, 0.3, 0.24, '#2f3336', { family: 'metal' });
      for (var ax = -1; ax <= 1; ax += 2) for (var sd3 = -1; sd3 <= 1; sd3 += 2) {
        s.cylC(bu + ax * 0.42, v + sd3 * (w / 2 - 0.14), 0.33, 0.35, 0.14, '#25292c', wopt);
      }
    }
    /* 车钩 / 风管 */
    for (var c = -1; c <= 1; c += 2) {
      s.box(u + c * (len / 2 + 0.12), v, 0.22, 0.24, 0.3, 0.18, '#45484a', { family: 'metal' });
    }
    /* 车顶走台 */
    s.box(u, v, len * 0.7, 0.5, 3.02, 0.05, '#43413b', { family: 'metal' });
  }
  function genRailSiding(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('gravel');
    var doubleTrack = S >= 6.2;
    var centers = doubleTrack ? [S / 2 - 1.8, S / 2 + 1.8] : [S / 2];
    var u0 = 0.18, u1 = L - 0.18;
    for (var t = 0; t < centers.length; t++) {
      var cv = centers[t];
      /* 道砟 */
      s.platform((u0+u1)/2,cv,u1-u0,2.75,.20,'#4b4d4e');
      s.platform((u0+u1)/2,cv-1.45,u1-u0,.24,.12,'#5b5d5d');
      s.platform((u0+u1)/2,cv+1.45,u1-u0,.24,.12,'#5b5d5d');
      /* 枕木 */
      for (var uu = 0.55; uu < L - 0.45; uu += 0.78) {
        s.box(uu, cv, 0.26, 2.18, 0.18, 0.11, uu % 2 < 1 ? '#54402c' : '#4a3826');
      }
      /* 钢轨 */
      for (var sd = -1; sd <= 1; sd += 2) {
        s.box((u0 + u1) / 2, cv + sd * 0.55, u1 - u0, 0.09, 0.28, 0.13, C.steelXL, { family: 'metal' });
        s.box((u0 + u1) / 2, cv + sd * 0.55, u1 - u0, 0.16, 0.24, 0.04, '#6b6e6a', { family: 'metal' });
      }
      /* 车挡 */
      var bu = L - 0.68;
      for (var bp = -1; bp <= 1; bp += 2) {
        s.box(bu, cv + bp * 0.72, 0.24, 0.24, 0.04, 1.45, C.steel, { family: 'metal' });
      }
      s.box(bu, cv, 0.34, 1.9, 0.92, 0.34, C.red);
      s.box(bu, cv, 0.36, 1.94, 0.92, 0.1, C.white);
      s.box(bu, cv, 0.36, 1.94, 1.12, 0.1, C.white);
      bar3(s, bu, cv - 0.72, 0.1, L - .12, cv - 0.72, 1.0, 0.1, C.steelL);
      bar3(s, bu, cv + 0.72, 0.1, L - .12, cv + 0.72, 1.0, 0.1, C.steelL);
      s.box(bu + 0.1, cv, 0.16, 0.16, 1.3, 0.18, C.redglow, { family: 'glow', flatColor: true });
      s.pool(bu, cv, 2.4, '#ff7a55', 'warm');
    }
    /* 棚车 1-2 节 */
    var carLen = Math.min(7.0, L - 2.8);
    var carCols = ['#8b4234', '#3f5d4a', '#6b4a32', '#3c4f63'];
    var nCars = L >= 15 ? 2 : 1;
    for (var c = 0; c < nCars; c++) {
      var cu = L * (nCars === 2 ? (c === 0 ? 0.34 : 0.68) : 0.44);
      var cv2 = centers[c % centers.length];
      boxcar(s, cu, cv2, carLen, carCols[(c + Math.floor(r() * 4)) % carCols.length]);
      /* 车底阴影 */
      s.decal(cu, cv2, carLen + 0.6, 2.6, '#0a0c0e', 0.06);
    }
    /* 道口铺板 */
    if (L >= 6) {
      for (var p = -1; p <= 1; p++) {
        s.platform(1.1+p*.34,S/2,.26,S-.8,.34,C.woodL);
      }
    }
    /* 站台 / 货堆 */
    if (S >= 8.5) {
      var pv = S - 1.1;
      s.box(L * 0.55, pv, L * 0.55, 1.25, 0.05, 0.55, C.concrete);
      if (s.free(L * 0.3, pv, 1.3, 1.2, 0.05)) pallet(s, L * 0.3, pv, 'u', r, { stack: 2, wrap: true });
      if (s.free(L * 0.78, pv, 1.3, 1.2, 0.05)) pallet(s, L * 0.78, pv, 'u', r, { stack: 1 });
    } else {
      if (s.free(L - 1.1, 1.15, 1.2, 1.0, 0.04)) pallet(s, L - 1.1, 1.15, 'u', r, { stack: 1 });
    }
    /* 信号机 */
    var su = L - 0.55, sv = Math.min(S - 0.55, centers[centers.length - 1] + 1.15);
    s.cyl(su, sv, 0.1, 0.02, 3.1, C.steel, { seg: 6, family: 'metal' });
    s.box(su, sv, 0.5, 0.3, 2.45, 0.85, '#22282b', { family: 'metal' });
    s.box(su - 0.16, sv, 0.18, 0.18, 3.05, 0.18, C.redglow, { family: 'glow', flatColor: true });
    s.box(su + 0.05, sv, 0.18, 0.18, 2.85, 0.18, C.greenglow, { family: 'glow', flatColor: true });
    s.pool(su, sv, 2.3, '#ff7a55', 'warm');
    /* 围栏（后侧 + 端头） */
    fence(s, 0.35, S - 0.25, L - 0.35, S - 0.25, 1.85, { color: C.steelL, meshColor: '#2e3b40' });
    fence(s, L - 0.25, 0.5, L - 0.25, S - 0.25, 1.85, { color: C.steelL, meshColor: '#2e3b40' });
    /* 灯 + 标牌 */
    lamp(s, Math.max(1.2, L * 0.22), 0.72, 6.2, { pool: 3.6 });
    lamp(s, L * 0.7, 0.72, 6.2, { pool: 3.6 });
    signPost(s, 0.62, Math.min(S - 0.6, 1.25), 3.1, SIGN.rail, '-u', Math.min(2.0, S - 0.5));
    s.flat(L / 2, S / 2, L - 0.9, 0.1, 0.074, C.yellow);
  }

  /* =========================================================
     10. 堆肥场 compost
     ========================================================= */
  function windrow(s, u, v, len, w, h, r, col) {
    s.box(u, v, len, w, 0.04, h * 0.52, col || C.compost);
    s.box(u, v, len * 0.97, w * 0.78, h * 0.52, h * 0.3, shadeC(col || C.compost, 1.12));
    s.box(u, v, len * 0.94, w * 0.52, h * 0.8, h * 0.22, shadeC(col || C.compost, 1.22));
    /* 表层碎屑 */
    for (var i = 0; i < Math.max(3, Math.floor(len / 1.3)); i++) {
      var fx = u - len / 2 + 0.3 + i * (len - 0.6) / Math.max(1, Math.floor(len / 1.3) - 1);
      s.box(fx, v + (r() - 0.5) * w * 0.5, 0.18, 0.16, h * 0.98, 0.05, r() > 0.5 ? C.compostL : '#2b1e13');
    }
  }
  function genCompost(s) {
    var L = s.L, S = s.S, r = s.rng;
    s.ground('dirt');
    /* 通道（土床只铺条垛下方，不铺整块） */
    s.flat(L / 2, 0.42, L - 1.2, 0.55, 0.058, '#6a6457');
    var rows = Math.max(1, Math.floor((S - 1.1) / 2.85));
    var rowW = Math.min(1.95, Math.max(1.0, S / rows - 0.75));
    var rowLen = Math.max(1.2, L - 1.4);
    var v0 = 0.95 + (S - 1.1 - rows * rowW) / (rows * 2);
    var windV = [];
    for (var i = 0; i < rows; i++) {
      var vv = v0 + rowW / 2 + i * (rowW + 0.75);
      if (vv + rowW / 2 > S - 0.2) vv = S - 0.25 - rowW / 2;
      windV.push(vv);
      s.flat(L / 2, vv, rowLen + 0.35, rowW + 0.5, 0.052, '#4a3524');
      windrow(s, L / 2, vv, rowLen, rowW, 1.05, r, i % 2 ? C.compost : '#3e2c1c');
      /* 两端斜坡 + 成品堆 */
      s.wedge(L / 2 - rowLen / 2, vv, 0.7, rowW, 0.04, 0.58, C.compost);
      s.cone(L * 0.8, vv, rowW * 0.5, 0.04, 1.0, C.compostL, { seg: 9 });
      /* 防雨布 */
      if (i === 0 || (i === 1 && r() > 0.4)) {
        var tw2 = Math.min(2.4, rowLen * 0.34);
        var tu = L * (i === 0 ? 0.2 : 0.72);
        s.box(tu, vv, tw2, rowW + 0.15, 1.1, 0.07, i === 0 ? C.tarpBlue : C.tarpGreen);
        s.box(tu - tw2 / 2 + 0.05, vv, 0.08, rowW + 0.15, 0.55, 0.6, i === 0 ? C.tarpBlue : C.tarpGreen);
        s.box(tu + tw2 / 2 - 0.05, vv, 0.08, rowW + 0.15, 0.55, 0.6, i === 0 ? C.tarpBlue : C.tarpGreen);
        /* 绑绳 / 沙袋 */
        for (var tie = -1; tie <= 1; tie += 2) {
          bar3(s, tu + tie * 1.1, vv - rowW / 2 - 0.1, 1.12, tu + tie * 1.3, vv - rowW / 2 - 0.35, 0.06, 0.035, '#c9b98c');
          s.box(tu + tie * 1.3, vv - rowW / 2 - 0.35, 0.3, 0.22, 0.04, 0.2, C.sand);
        }
      }
    }
    /* 翻堆机 */
    if (L >= 6.5 && S >= 3.8) {
      var mu = L * 0.62, mv = windV[0];
      var y = 0.22;
      s.box(mu, mv, 2.5, 1.9, y + 0.45, 0.55, C.orange);
      s.box(mu - 0.65, mv, 1.1, 1.6, y + 1.0, 0.85, C.orangeL);
      s.box(mu - 0.65, mv, 0.95, 1.45, y + 1.5, 0.55, C.glass, { family: 'glass' });
      s.box(mu - 0.65, mv, 0.8, 1.5, y + 1.98, 0.1, C.orange);
      /* 翻堆鼓 */
      var dopt = axisOpt(s, 'v'); dopt.seg = 10; dopt.family = 'metal';
      s.cylC(mu + 0.65, mv, 0.58, 0.85, 2.15, '#6b6a62', dopt);
      for (var f = 0; f < 8; f++) {
        var ang = f / 8 * Math.PI * 2;
        var fu2 = mu + 0.65 + Math.cos(ang) * 0.62, fy2 = 0.85 + Math.sin(ang) * 0.62;
        s.p.boxC(s.wx(fu2, mv), fy2, s.wz(fu2, mv), 0.2, 0.3, 2.2, C.steelL, { family: 'metal' });
      }
      /* 轮 */
      var wopt = axisOpt(s, 'v'); wopt.seg = 14;
      for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
        s.cylC(mu + a * 1.15, mv + b * 1.05, 0.48, 0.5, 0.24, '#171b1f', wopt);
      }
      s.box(mu - 0.82, mv, 0.16, 0.16, y + 2.1, 0.7, C.dark, { family: 'metal' });
      s.box(mu - 0.82, mv, 0.2, 0.2, y + 2.78, 0.18, C.amber, { family: 'glow', flatColor: true });
      s.pool(mu, mv, 3.0, '#ffb45c', 'warm');
    }
    /* 成品堆 / 装袋区 */
    var pu = L - 1.0, pv = Math.min(S - 0.65, 1.2);
    if (s.free(pu, pv, 1.4, 1.1, 0.04)) {
      pallet(s, pu, pv, 'u', r, { stack: 2 });
      for (var b2 = 0; b2 < 3; b2++) s.box(pu - 0.2 + b2 * 0.28, pv + 0.65, 0.5, 0.35, 0.04, 0.32, C.sand);
    }
    /* 小推车 */
    if (L >= 9 && S >= 5) {
      var cu = L * 0.3, cv = Math.min(S - 0.6, 1.2);
      s.box(cu, cv, 0.9, 0.55, 0.35, 0.35, C.steelL, { family: 'metal' });
      s.box(cu + 0.55, cv, 0.7, 0.08, 0.5, 0.07, C.steel, { family: 'metal' });
      s.box(cu + 0.5, cv - 0.25, 0.06, 0.06, 0.05, 0.55, C.steel, { family: 'metal' });
      s.box(cu + 0.5, cv + 0.25, 0.06, 0.06, 0.05, 0.55, C.steel, { family: 'metal' });
      s.cylC(cu - 0.55, cv, 0.26, 0.28, 0.12, '#1a1d21', axisOpt(s, 'v'));
    }
    /* 地面轮胎印 / 臭味斑 */
    s.decal(L * 0.4, S * 0.45, L * 0.45, 1.2, '#14100b', 0.06);
    s.decal(L * 0.7, S * 0.25, 2.0, 0.8, '#14100b', 0.061);
    /* 灯 + 牌 */
    lamp(s, Math.max(1.1, L * 0.2), 0.55, 4.8, { pool: 3.2 });
    if (L >= 10) lamp(s, L * 0.8, 0.55, 4.8, { pool: 3.2 });
    signPost(s, 0.62, Math.min(S - 0.55, 1.0), 2.9, SIGN.compost, '-u', Math.min(1.9, S - 0.45));
  }
  pipeRack=CITYPARTS.wrap('works','pipeRack',pipeRack);
  reachStacker=CITYPARTS.wrap('works','reachStacker',reachStacker);
  gantry=CITYPARTS.wrap('works','gantry',gantry);
  boxcar=CITYPARTS.wrap('works','boxcar',boxcar);
  windrow=CITYPARTS.wrap('works','windrow',windrow);
  return {genCompost, genOpenStorage, genRailSiding};
}
