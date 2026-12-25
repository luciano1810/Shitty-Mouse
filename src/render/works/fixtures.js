function worksFixtures(cityPart,layout,materials,paving){
  const {LOT_Y}=layout;
  const {C, CONTAINER_SIZE, SIGN, asC, shadeC}=materials;
  const {addAdaDecal, markY}=paving;
  function lamp(s, u, v, h, opts) {
    opts = opts || {};
    if (s.under) h = Math.min(h, 3.95);
    var baseY = opts.y0 || 0;
    var cool = !!opts.cool;
    var headCol = cool ? C.cool : C.warm;
    s.box(u, v, 0.34, 0.34, baseY, 0.18, C.concreteD);
    s.cyl(u, v, 0.075, baseY + 0.16, h - 0.16, opts.pole || C.steel, { seg: 6, family: 'metal' });
    s.box(u, v, opts.armU || 0.62, 0.22, baseY + h - 0.12, 0.13, C.steelL, { family: 'metal' });
    s.box(u + (opts.armU ? 0.2 : 0), v, 0.44, 0.26, baseY + h - 0.3, 0.12, C.dark, { family: 'metal' });
    s.box(u + (opts.armU ? 0.2 : 0), v, 0.36, 0.2, baseY + h - 0.36, 0.08, headCol, { family: 'glow', flatColor: true });
    s.pool(u + (opts.armU ? 0.2 : 0), v, opts.pool || (h * 0.62), cool ? '#9fd8ff' : '#ffbe72', cool ? 'cool' : 'warm');
  }
  function hangingLamp(s, u, v, topY, opts) {
    opts = opts || {};
    var cool = !!opts.cool;
    s.box(u, v, 0.06, 0.06, topY - 0.55, 0.55, C.dark, { family: 'metal' });
    s.box(u, v, opts.w || 0.95, opts.d || 0.3, topY - 0.66, 0.12, C.dark, { family: 'metal' });
    s.box(u, v, (opts.w || 0.95) - 0.1, (opts.d || 0.3) - 0.08, topY - 0.7, 0.045,
      cool ? C.coolW : C.warm, { family: 'glow', flatColor: true });
    s.pool(u, v, opts.pool || 2.4, cool ? '#9fd8ff' : '#ffbe72', cool ? 'cool' : 'warm');
  }
  // 同一辆车只保留一份几何。每个停车区按车位尺寸和朝向放置实例。
  let parkedModel=null;
  function car(s, u, v, dir, color, opts={}) {
    const maxLen=opts.len||3.55,wid=Math.min(opts.wid||1.62,maxLen/2.22);
    const len=Math.min(maxLen,wid*2.54);
    if(!s.free(u,v,dir==='u'?len:wid,dir==='u'?wid:len))return false;
    const yaw=((dir==='u')===!!s.along?Math.PI/2:0)+(opts.reverse?Math.PI:0);
    const x=s.wx(u,v),z=s.wz(u,v),y=LOT_Y+.002;
    if(!parkedModel){
      const model=RoadModels.carGeometry('sedan',2.4,1),trim=[];
      RIG.addPart(trim,model.trim,'#ffffff');
      RIG.addPart(trim,model.lights,'#e4d6c9');
      parkedModel={paint:model.paint,trim:RIG.bake(trim),roof:model.roof};
    }
    const pose=new THREE.Matrix4().makeRotationY(yaw);
    pose.scale(new THREE.Vector3(wid,wid,len/2.4));
    pose.setPosition(x,y,z);
    if(!s.ch.parked)s.ch.parked=[];
    const owner=CITYPARTS.current(),sin=Math.abs(Math.sin(yaw)),cos=Math.abs(Math.cos(yaw));
    const tint=new THREE.Color().fromArray(asC(color||C.car0));
    owner.vehiclePose={x,y,z,yaw,wid,len,tint:tint.clone(),kind:'sedan'};
    CITYPARTS.bounds(owner,x,y,z,cos*wid+sin*len,wid*parkedModel.roof,cos*len+sin*wid);
    s.ch.parked.push({pose,owner,tint});
    const top=y+wid*parkedModel.roof;
    const underY=Math.min(.34,Math.max(.28,.22*wid));
    cityPart(x,z,wid*.987,len*.991,y+underY,Math.max(.12,.522*wid-underY),yaw);
    cityPart(x,z,wid*.848,len*.57,y+.508*wid,top-y-.508*wid,yaw);
    for(const a of [-1,1])for(const b of [-1,1]){
      const q=a*wid*.432,r=b*len*.308;
      cityPart(x+q*Math.cos(yaw)+r*Math.sin(yaw),
        z-q*Math.sin(yaw)+r*Math.cos(yaw),.125*wid,.336*wid,y,.342*wid,yaw);
    }

    s.decal(u,v,(dir==='u'?len:wid)+.26,(dir==='u'?wid:len)+.26,'#0a0c0f',.06);
    if(opts.pool)s.pool(u,v,1.5,'#8a6a3e','warm');
    return true;
  }
  function parkInstances(ch,g,material){
    if(!ch.parked)return;
    for(const part of ['paint','trim']){
      const geo=parkedModel[part];
      const cars=new THREE.InstancedMesh(geo,material,ch.parked.length);
      cars.name='cw3:sedan:'+part;
      for(let i=0;i<ch.parked.length;i++){
        const rec=ch.parked[i];
        cars.setMatrixAt(i,rec.pose);
        CITYPARTS.bind(rec.owner,cars.instanceMatrix,i*16,(i+1)*16);
        if(part==='paint')cars.setColorAt(i,rec.tint);
      }
      cars.receiveShadow=true;
      cars.frustumCulled=false; // 跟随所属地块一起剔除

      g.add(cars);ch.meshes.push(cars);
    }
    ch.parked=null;
  }
  function bus(s, u, v, dir, color, opts) {
    opts = opts || {};
    var len = opts.len || 6.35, wid = 2.05, bodyH = 2.12;
    var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
    var y0 = 0.42;
    s.box(u, v, du, dv, y0, bodyH, color);
    /* 裙边 */
    s.box(u, v, du * 0.96, dv * 0.96, 0.24, 0.2, shadeC(color, 0.72), { family: 'metal' });
    /* 窗带：四周一圈略突出的深玻璃 */
    if (dir === 'u') {
      for (var side = -1; side <= 1; side += 2) {
        s.box(u - 0.3, v + side * (wid / 2 - 0.01), len * 0.84, 0.035, 1.52, 0.72, C.glass, { family: 'glass' });
      }
      s.box(u + len / 2 - 0.02, v, 0.05, wid * 0.88, 1.45, 0.82, C.glass, { family: 'glass' });
      s.box(u - len / 2 + 0.02, v, 0.05, wid * 0.86, 1.5, 0.75, C.glass, { family: 'glass' });
      /* 车门 */
      s.box(u + len * 0.23, v + wid / 2 - 0.06, 0.7, 0.1, 0.45, 1.35, C.glass, { family: 'glass' });
      s.box(u + len * 0.23, v + wid / 2 - 0.04, 0.78, 0.05, 0.45, 1.4, C.dark, { family: 'metal' });
    } else {
      for (var side2 = -1; side2 <= 1; side2 += 2) {
        s.box(u + side2 * (wid / 2 - 0.01), v - 0.3, 0.035, len * 0.84, 1.52, 0.72, C.glass, { family: 'glass' });
      }
      s.box(u, v + len / 2 - 0.02, wid * 0.88, 0.05, 1.45, 0.82, C.glass, { family: 'glass' });
      s.box(u, v - len / 2 + 0.02, wid * 0.86, 0.05, 1.5, 0.75, C.glass, { family: 'glass' });
    }
    /* 顶 / 空调 */
    s.box(u, v, du * 0.98, dv * 0.96, y0 + bodyH, 0.16, shadeC(color, 0.8));
    const detail=(a,b,l,w,y,h,c)=>{
      const along=dir==='u';
      s.box(u+(along?a:b),v+(along?b:a),along?l:w,along?w:l,y,h,c,{family:'metal'});
    };
    detail(-len*.12,0,len*.3,wid*.56,y0+bodyH+.16,.24,C.concreteL);
    for(let j=-3;j<=3;j++)detail(len*(-.12+j*.032),0,.067,wid*.46,2.934,.014,C.steel);
    for(const sign of [-1,1]){
      const x=sign*(wid/2+.011);
      for(let j=0;j<=7;j++)detail(-.3+len*(j*.12-.42),x,.056,.016,1.49,.783,C.dark);
      detail(-.3,x,len*.854,.016,1.455,.063,C.offwhite);
      detail(-.3,x,len*.854,.016,2.24,.044,C.dark);
      detail(len*.5+.012,sign*.221*wid,.015,.748,1.543,.035,C.black);
      detail(len*.5+.012,sign*.221*wid,.015,.025,1.451,.116,C.black);
      detail(sign*len*.5,0,.016,wid*.967,.527,.128,C.steel);
    }
    for(let j=0;j<4;j++)detail(-len*.5-.012,0,.017,wid*.504,.796+j*.104,.041,C.dark);
    /* 轮 */
    var wheelOpts = axisOpt(s, dir === 'v' ? 'u' : 'v');
    wheelOpts.seg = 16;
    var axles = [-len * 0.31, len * 0.3];
    for (var ai = 0; ai < 2; ai++) {
      for (var sd = -1; sd <= 1; sd += 2) {
        var wu = dir === 'u' ? u + axles[ai] : u + sd * (wid / 2 - 0.08);
        var wv = dir === 'u' ? v + sd * (wid / 2 - 0.08) : v + axles[ai];
        s.cylC(wu, wv, 0.46, 0.48, 0.28, '#12161b', wheelOpts);
        s.cylC(wu, wv, .278, .48, .305, C.steelXL, wheelOpts);
        s.cylC(wu, wv, .204, .48, .312, C.dark, wheelOpts);
        s.cylC(wu, wv, .138, .48, .327, C.steelL, wheelOpts);
      }
    }
    /* 前后灯 + 路牌 */
    var front = opts.reverse ? -1 : 1;
    if (dir === 'u') {
      for (var l = -1; l <= 1; l += 2) {
        s.box(u + front * len / 2, v + l * wid * 0.3, 0.08, 0.28, 0.62, 0.16, C.warm2, { family: 'glow', flatColor: true });
        s.box(u - front * len / 2, v + l * wid * 0.32, 0.06, 0.24, 0.72, 0.12, C.redglow, { family: 'glow', flatColor: true });
      }
      s.box(u + front * (len / 2 - 0.05), v, 0.06, 0.9, 2.42, 0.26, C.screen, { family: 'glow', flatColor: true });
    } else {
      for (var m = -1; m <= 1; m += 2) {
        s.box(u + m * wid * 0.3, v + front * len / 2, 0.28, 0.08, 0.62, 0.16, C.warm2, { family: 'glow', flatColor: true });
        s.box(u + m * wid * 0.32, v - front * len / 2, 0.24, 0.06, 0.72, 0.12, C.redglow, { family: 'glow', flatColor: true });
      }
      s.box(u, v + front * (len / 2 - 0.05), 0.9, 0.06, 2.42, 0.26, C.screen, { family: 'glow', flatColor: true });
    }
    s.decal(u, v, du + 0.6, dv + 0.6, '#0a0c0f', 0.058);
    if (opts.pool) s.pool(u, v, 3.4, '#8d7446', 'warm');
  }
  function pallet(s, u, v, dir, rng, opts) {
    opts = opts || {};
    var len = opts.len || 1.25, wid = opts.wid || 1.05;
    var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
    var y = 0.04;
    /* 托盘 */
    s.box(u, v, du, dv, y, 0.12, C.wood);
    for (var i = -1; i <= 1; i++) {
      s.box(u + (dir === 'u' ? i * len * 0.3 : 0), v + (dir === 'u' ? 0 : i * wid * 0.3),
        dir === 'u' ? 0.12 : du * 0.92, dir === 'u' ? dv * 0.92 : 0.12, y + 0.12, 0.03, C.woodL);
    }
    if (opts.empty) return;
    var stack = opts.stack == null ? (rng() > 0.44 ? 2 : 1) : opts.stack;
    var hgt = 0.46;
    for (var l = 0; l < stack; l++) {
      var ly = 0.16 + l * hgt;
      var cw = (opts.boxW || len) * (0.82 - l * 0.06);
      var cd = (opts.boxD || wid) * (0.82 - l * 0.05);
      s.box(u, v, cw, cd, ly, hgt - 0.06, l === 0 ? C.cardboard : shadeC(C.cardboard, 0.9));
      s.box(u, v, cw * 0.94, cd * 1.01, ly + hgt * 0.3, 0.035, '#6f5a3a');
      s.box(u, v, cw * 1.01, cd * 0.94, ly + hgt * 0.62, 0.035, '#6f5a3a');
    }
    if (opts.wrap) {
      s.box(u, v, du * 0.88, dv * 0.88, 0.16, hgt * stack * 0.9, '#c9c3b2', { family: 'glass' });
    }
  }
  function barrel(s, u, v, color, lying, opts) {
    opts = opts || {};
    var r = opts.r || 0.32, h = opts.h || 0.88;
    if (lying) {
      s.cyl(u, v, r, 0.03, 1.0, color, { rz: Math.PI / 2, seg: 10, family: 'metal' });
      s.cyl(u, v, r * 0.96, 0.03, 1.0, color, { rz: Math.PI / 2, seg: 10, family: 'metal' });
    } else {
      s.cyl(u, v, r, 0.02, h, color, { seg: 10, family: 'metal' });
      s.cyl(u, v, r * 1.02, h * 0.24, 0.06, shadeC(color, 0.7), { seg: 10, family: 'metal' });
      s.cyl(u, v, r * 1.02, h * 0.68, 0.06, shadeC(color, 0.7), { seg: 10, family: 'metal' });
      s.cyl(u, v, r * 0.8, h, 0.04, shadeC(color, 1.14), { seg: 10, family: 'metal' });
    }
  }
  function container(s, u, v, dir, color, opts) {
    opts = opts || {};
    var len = opts.len || CONTAINER_SIZE.L, wid = opts.wid || CONTAINER_SIZE.W, hgt = opts.h || CONTAINER_SIZE.H;
    var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
    var base = color || C.cont1;
    s.box(u, v, du, dv, 0.08, hgt, base);
    /* 上下包边 */
    s.box(u, v, dir === 'u' ? len + 0.08 : wid + 0.05, dir === 'u' ? wid + 0.05 : len + 0.08, 0.08, 0.12, shadeC(base, 0.55), { family: 'metal' });
    s.box(u, v, dir === 'u' ? len + 0.08 : wid + 0.05, dir === 'u' ? wid + 0.05 : len + 0.08, 0.08 + hgt - 0.12, 0.12, shadeC(base, 0.55), { family: 'metal' });
    /* 四角柱 */
    for (var su = -1; su <= 1; su += 2) for (var sv = -1; sv <= 1; sv += 2) {
      var cu = u + su * (du / 2 - 0.07), cv = v + sv * (dv / 2 - 0.07);
      s.box(cu, cv, 0.14, 0.14, 0.08, hgt, shadeC(base, 0.65), { family: 'metal' });
    }
    /* 瓦楞：两侧长边竖肋 */
    var ribN = Math.max(5, Math.floor(len / 0.38));
    for (var ri = 0; ri < ribN; ri++) {
      var off = -len / 2 + 0.35 + ri * (len - 0.7) / Math.max(1, ribN - 1);
      for (var sd = -1; sd <= 1; sd += 2) {
        if (dir === 'u') s.box(u + off, v + sd * (wid / 2 + 0.012), 0.09, 0.035, 0.2, hgt - 0.24, shadeC(base, 1.14));
        else s.box(u + sd * (wid / 2 + 0.012), v + off, 0.035, 0.09, 0.2, hgt - 0.24, shadeC(base, 1.14));
      }
    }
    /* 端门 + 锁杆 */
    var endU = dir === 'u' ? u + len / 2 : u, endV = dir === 'u' ? v : v + len / 2;
    s.box(endU, endV, dir === 'u' ? 0.05 : wid - 0.22, dir === 'u' ? wid - 0.22 : 0.05, 0.2, hgt - 0.24, shadeC(base, 0.9));
    for (var li = 0; li < 4; li++) {
      var lo = -0.72 + li * 0.48;
      var lu = dir === 'u' ? endU + 0.04 : u + lo;
      var lv = dir === 'u' ? v + lo : endV + 0.04;
      s.cyl(lu, lv, 0.028, 0.3, hgt - 0.42, '#b9b29f', { seg: 5, family: 'metal' });
    }
    /* 编号 / 标识 */
    if (dir === 'u') {
      s.box(u + len * 0.12, v + wid / 2 + 0.03, 0.9, 0.015, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
      s.box(u + len * 0.12, v - wid / 2 - 0.03, 0.9, 0.015, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
    } else {
      s.box(u + wid / 2 + 0.03, v + len * 0.12, 0.015, 0.9, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
      s.box(u - wid / 2 - 0.03, v + len * 0.12, 0.015, 0.9, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
    }
  }
  function containerStack(s, u, v, dir, layers, baseCol, opts) {
    opts = opts || {};
    var hgt = opts.h || CONTAINER_SIZE.H, clen = opts.len || CONTAINER_SIZE.L;
    for (var l = 0; l < layers; l++) {
      var off = l === 0 ? 0 : (l % 2 ? 0.55 : -0.35);
      var col = shadeC(baseCol, 1 - l * 0.06);
      var uu = dir === 'u' ? u + off : u;
      var vv = dir === 'u' ? v : v + off;
      container(s, uu, vv, dir, col, { h: hgt, len: clen });
      /* 层间阴影 */
      if (l < layers - 1) s.box(uu, vv, dir === 'u' ? clen - 0.2 : CONTAINER_SIZE.W - 0.2,
        dir === 'u' ? CONTAINER_SIZE.W - 0.2 : clen - 0.2, 0.08 + (l + 1) * hgt - 0.04, 0.06, '#0b0e11');

    }
  }
  function fence(s, u0, v0, u1, v1, h, opts) {
    opts = opts || {};
    var alongU = Math.abs(u1 - u0) >= Math.abs(v1 - v0);
    var len = alongU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
    var cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    var col = opts.color || C.steelL;
    var n = Math.max(2, Math.floor(len / 2.1));
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var uu = u0 + (u1 - u0) * t, vv = v0 + (v1 - v0) * t;
      s.box(uu, vv, 0.1, 0.1, 0.02, h, col, { family: 'metal' });
      s.box(uu, vv, 0.18, 0.18, h - 0.06, 0.06, shadeC(col, 0.75), { family: 'metal' });
    }
    /* 横杆 */
    var railYs = [0.3, h * 0.55, h - 0.04];
    for (var r = 0; r < railYs.length; r++) {
      s.box(cu, cv, alongU ? len : 0.06, alongU ? 0.06 : len, railYs[r] - 0.03, 0.06, col, { family: 'metal' });
    }
    /* 网面：深色半透玻璃 */
    if (opts.mesh !== false) {
      s.box(cu, cv, alongU ? len : 0.025, alongU ? 0.025 : len, 0.32, h - 0.4, opts.meshColor || '#2c3c3e', { family: 'glass' });
    }
    if (opts.barb) {
      s.box(cu, cv, alongU ? len : 0.03, alongU ? 0.03 : len, h + 0.02, 0.1, shadeC(col, 0.8), { family: 'metal' });
    }
  }
  function hoarding(s, u0, v0, u1, v1, h, opts) {
    opts = opts || {};
    var alongU = Math.abs(u1 - u0) >= Math.abs(v1 - v0);
    var len = alongU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
    var cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    var cols = opts.colors || ['#2f5b6e', '#77786e', '#35604d', '#535b57'];
    var n = Math.max(1, Math.round(len / 2.35));
    for (var i = 0; i < n; i++) {
      var t0 = i / n, t1 = (i + 1) / n;
      var a0 = u0 + (u1 - u0) * t0, b0 = v0 + (v1 - v0) * t0;
      var a1 = u0 + (u1 - u0) * t1, b1 = v0 + (v1 - v0) * t1;
      var mu = (a0 + a1) / 2, mv = (b0 + b1) / 2;
      var segLen = len / n - 0.06;
      var col = cols[i % cols.length];
      s.box(mu, mv, alongU ? segLen : 0.14, alongU ? 0.14 : segLen, 0.04, h, col);
      /* 瓦楞竖筋 */
      var ridges = Math.max(2, Math.round(segLen / 0.58));
      for (var rb = 0; rb < ridges; rb++) {
        var rt = (rb + 0.5) / ridges;
        var ru2 = a0 + (a1 - a0) * rt, rv2 = b0 + (b1 - b0) * rt;
        s.box(ru2, rv2, alongU ? 0.055 : 0.18, alongU ? 0.18 : 0.055, 0.08, h - 0.14, shadeC(col, 0.78), { family: 'metal' });
      }
      /* 顶 / 底包边 */
      s.box(mu, mv, alongU ? segLen : 0.19, alongU ? 0.19 : segLen, 0.02, 0.09, shadeC(col, 0.55), { family: 'metal' });
      s.box(mu, mv, alongU ? segLen : 0.19, alongU ? 0.19 : segLen, h - 0.07, 0.09, shadeC(col, 0.55), { family: 'metal' });
    }
    for (var p = 0; p <= n; p++) {
      var tt = p / n;
      var pu = u0 + (u1 - u0) * tt, pv = v0 + (v1 - v0) * tt;
      s.box(pu, pv, 0.16, 0.16, 0.02, h + 0.12, C.steel, { family: 'metal' });
    }
    /* 广告面 / 标语面：默认朝场地内，可选朝外 */
    if (opts.sign !== false && len > 3.4) {
      var face = opts.face || '+v';
      var su = cu, sv = cv;
      var off = alongU ? 0.1 : 0.1;
      if (alongU) sv += (face === '-v' ? -off : off); else su += (face === '-u' ? -off : off);
      var sw = Math.min(3.0, len * 0.55), sh = Math.min(1.15, h * 0.5);
      var tile = opts.tile == null ? SIGN.construction : opts.tile;
      var sy = Math.min(h * 0.62, 1.55);
      if (alongU) {
        /* 贴面朝向场地内：沿 u 的牌面需要 yaw 朝 v */
        if (face === '+v' || face === '-v') s.sign(su, sv, sy, sw, sh, face, tile);
        else {
          /* 侧面短牌 */
          s.sign(su, sv, sy, sw * 0.7, sh, face, tile);
        }
      } else {
        s.sign(su, sv, sy, sw, sh, face, tile);
      }
    }
  }
  function wall(s, u0, v0, u1, v1, h, opts) {
    opts = opts || {};
    var alongU = Math.abs(u1 - u0) >= Math.abs(v1 - v0);
    var len = alongU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
    var cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    var col = opts.color || C.brick;
    s.box(cu, cv, alongU ? len : 0.34, alongU ? 0.34 : len, 0.04, h, col);
    s.box(cu, cv, alongU ? len : 0.26, alongU ? 0.26 : len, 0.04, 0.36, shadeC(col, 0.66));
    s.box(cu, cv, alongU ? len + 0.04 : 0.46, alongU ? 0.46 : len + 0.04, h, 0.14, C.concreteL);
    var n = Math.max(1, Math.round(len / 3.0));
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var uu = u0 + (u1 - u0) * t, vv = v0 + (v1 - v0) * t;
      s.box(uu, vv, 0.5, 0.5, 0.03, h + 0.25, shadeC(col, 0.94));
      s.box(uu, vv, 0.62, 0.62, h + 0.28, 0.14, C.concreteL);
    }
  }
  function bench(s, u, v, dir, color) {
    var du = dir === 'u' ? 1.9 : 0.55, dv = dir === 'u' ? 0.55 : 1.9;
    s.box(u, v, du, dv, 0.42, 0.09, color || C.wood);
    s.box(u, v, du * 0.9, dv * 0.35, 0.5, 0.42, color || C.wood);
    for (var i = -1; i <= 1; i += 2) {
      s.box(u + (dir === 'u' ? i * 0.72 : 0), v + (dir === 'u' ? 0 : i * 0.72), 0.09, 0.09, 0.02, 0.42, C.steel, { family: 'metal' });
    }
    s.box(u, v, dir === 'u' ? 1.8 : 0.45, dir === 'u' ? 0.45 : 1.8, 0.88, 0.08, shadeC(color || C.wood, 0.9));
  }
  function bush(s, u, v, r, h, color) {
    var col = color || C.green;
    var cl = h > 1.2 ? 2 : 1;
    s.cone(u, v, r, 0.02, h * 0.72, col, { seg: 6 });
    s.boxC(u, v, r * 1.25, r * 1.25, h * 0.52, h * 0.45, shadeC(col, 0.9), { ry: Math.PI / 4 });
    if (cl > 1) s.boxC(u + r * 0.2, v - r * 0.1, r * 0.85, r * 0.85, h * 0.86, h * 0.36, shadeC(col, 1.08), { ry: Math.PI / 4 });
  }
  function tree(s, u, v, h, color) {
    s.cyl(u, v, 0.11, 0.02, h * 0.58, C.wood, { seg: 5 });
    s.cyl(u, v, 0.07, h * 0.38, 0.09, C.woodL, { seg: 5 });
    s.boxC(u, v, h * 0.36, h * 0.36, h * 0.62, h * 0.34, color || C.green, { ry: Math.PI / 4 });
    s.boxC(u + 0.1, v - 0.1, h * 0.27, h * 0.27, h * 0.86, h * 0.28, shadeC(color || C.green, 1.1), { ry: Math.PI / 4 });
    s.boxC(u - 0.12, v + 0.08, h * 0.24, h * 0.24, h * 0.74, h * 0.22, shadeC(color || C.green, 0.88), { ry: Math.PI / 4 });
  }
  function bollard(s, u, v, h, color, glow) {
    s.cyl(u, v, 0.11, 0.02, h, color || C.steel, { seg: 6, family: 'metal' });
    if (glow) s.box(u, v, 0.14, 0.14, h - 0.14, 0.1, C.warm, { family: 'glow', flatColor: true });
  }
  function hazardBand(s, u0, v0, u1, v1, y, h, dirU) {
    var len = dirU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
    var n = Math.max(2, Math.floor(len / 0.42));
    for (var i = 0; i < n; i++) {
      var t = (i + 0.5) / n;
      var uu = u0 + (u1 - u0) * t, vv = v0 + (v1 - v0) * t;
      var col = i % 2 ? '#171a1d' : '#e0b33a';
      if (dirU) s.box(uu, vv, len / n * 0.92, Math.max(0.1, Math.abs(v1 - v0)), y, h, col);
      else s.box(uu, vv, Math.max(0.1, Math.abs(u1 - u0)), len / n * 0.92, y, h, col);
    }
  }
  function wheelStop(s, u, v, dir) {
    var du = dir === 'u' ? 1.7 : 0.22, dv = dir === 'u' ? 0.22 : 1.7;
    if(!s.free(u,v,du,dv))return false;
    s.box(u,v,du,dv,0,.14,C.concreteL);
    s.box(u,v,du*.98,dv*.98,.14,.045,C.yellow);
    return true;
  }
  function signPost(s, u, v, h, tile, face, w) {
    s.cyl(u, v, 0.075, 0.02, h, C.steel, { seg: 6, family: 'metal' });
    s.box(u, v, w || 2.1, 0.12, h - 0.55, 1.05, C.dark, { family: 'metal' });
    var off = 0.075, ox = 0, oz = 0;
    if (face === '+u') ox = off; else if (face === '-u') ox = -off;
    else if (face === '+v') oz = off; else oz = -off;
    var opp = face === '+u' ? '-u' : face === '-u' ? '+u' : face === '+v' ? '-v' : '+v';
    s.sign(u + ox, v + oz, h + 0.02, w || 2.1, 1.0, face, tile);
    s.sign(u - ox, v - oz, h + 0.02, w || 2.1, 1.0, opp, tile);
  }
  /* 局部轴（u/v）对齐到世界后的圆柱轴向 */
  function axisOpt(s, localAxis) {
    if (localAxis === 'u') return s.along ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 };
    return s.along ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 };
  }
  /* 任意两点之间的杆件（世界映射后计算 yaw/pitch），用于桁架、拉杆、斜撑 */
  function bar3(s, u1, v1, y1, u2, v2, y2, thick, color, family) {
    var x1 = s.wx(u1, v1), z1 = s.wz(u1, v1), x2 = s.wx(u2, v2), z2 = s.wz(u2, v2);
    var dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 0.02) return;
    var cy = (y1 + y2) / 2;
    var rx = Math.acos(Math.max(-1, Math.min(1, dy / len)));
    var ry = Math.atan2(dx, dz);
    s.p.boxC((x1 + x2) / 2, cy, (z1 + z2) / 2, thick, len, thick, color, { rx: rx, ry: ry, family: family || 'metal' });

  }
  function paintAdaFloor(s, u, v, w, d) {
    /* 白色车位边线 */
    s.flat(u, v - d / 2 + 0.06, w - 0.1, 0.08, 0.074, C.white);
    s.flat(u, v + d / 2 - 0.06, w - 0.1, 0.08, 0.074, C.white);
    s.flat(u - w / 2 + 0.06, v, 0.08, d - 0.1, 0.074, C.white);
    s.flat(u + w / 2 - 0.06, v, 0.08, d - 0.1, 0.074, C.white);
    /* 白色轮椅图标贴片（全局 1 call） */
    var sz = Math.min(w * 0.68, 1.0);
    if(s.free(u,v,sz,sz))addAdaDecal(s.wx(u, v), s.wz(u, v), sz, markY(.09));
  }
  // 车型、施工设备和货物按整件登记，混合材质及实例共享损坏状态。
  lamp=CITYPARTS.wrap('works','lamp',lamp);
  hangingLamp=CITYPARTS.wrap('works','hangingLamp',hangingLamp);
  car=CITYPARTS.wrap('works','parkedcar',car);
  bus=CITYPARTS.wrap('works','bus',bus);
  pallet=CITYPARTS.wrap('works','pallet',pallet);
  barrel=CITYPARTS.wrap('works','barrel',barrel);
  container=CITYPARTS.wrap('works','container',container);
  fence=CITYPARTS.wrap('works','fence',fence);
  hoarding=CITYPARTS.wrap('works','hoarding',hoarding);
  wall=CITYPARTS.wrap('works','wall',wall);
  bench=CITYPARTS.wrap('works','bench',bench);
  bush=CITYPARTS.wrap('works','bush',bush);
  tree=CITYPARTS.wrap('works','tree',tree);
  bollard=CITYPARTS.wrap('works','bollard',bollard);
  wheelStop=CITYPARTS.wrap('works','wheelStop',wheelStop);
  signPost=CITYPARTS.wrap('works','signPost',signPost);
  return {axisOpt, bar3, barrel, bench, bollard, bus, bush, car, containerStack, fence, hangingLamp,
    hazardBand, hoarding, lamp, paintAdaFloor, pallet, parkInstances, signPost, tree, wall,
    wheelStop};
}
