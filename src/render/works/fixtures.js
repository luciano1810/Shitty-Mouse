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
    parkedModel??=RoadModels.lotSedan();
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
  let leafMat=null;
  function parkInstances(ch,g,material){
    if(ch.clusters?.length){
      leafMat??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88}),'foliage',true);
      const mesh=new THREE.InstancedMesh(leafyCrown.lod(1),leafMat,ch.clusters.length);
      mesh.name='cw3:leaf';mesh.frustumCulled=false;
      ch.clusters.forEach(({owner,pose,color},i)=>{
        mesh.setMatrixAt(i,pose);mesh.setColorAt(i,color);
        CITYPARTS.bind(owner,mesh.instanceMatrix,i*16,(i+1)*16,mesh.instanceColor);
      });
      g.add(mesh);ch.meshes.push(mesh);ch.clusters=null;
    }
    if(!ch.parked)return;
    for(const part of ['paint','trim']){
      const geo=parkedModel[part];
      const cars=new THREE.InstancedMesh(geo,part==='trim'?RoadModels.vehicleFinish():material,ch.parked.length);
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
    for(const side of [-1,1]){
      const end=(opts.reverse?-1:1)*len*.5;
      detail(end*.91,side*1.057,.11,.27,2.129,.052,C.dark);
      detail(end*.91,side*1.163,.114,.104,1.82,.352,C.dark);
      detail(end*.894,side*1.163,.038,.089,1.859,.261,C.steelXL);
      detail(end,side*wid*.3,.069,.386,.61,.223,C.dark);
      detail(-end,side*wid*.32,.054,.285,.694,.178,C.dark);
    }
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
  function pallet(s,u,v,dir,rng,opts={}){
    const len=opts.len||1.25,wid=opts.wid||1.05,along=dir==='u';
    const du=along?len:wid,dv=along?wid:len;
    const trim={trim:true};
    // 保留薄底托的占地，板条与叉孔共用同一破坏区间。
    cityPart(s.wx(u,v),s.wz(u,v),s.along?du:dv,s.along?dv:du,.04,.12);
    s.box(u,v,du,dv,.04,.023,C.wood,trim);
    for(const k of [-1,0,1]){
      const d=k*wid*.393;
      s.box(u+(along?0:d),v+(along?d:0),along?len:.117,along?.117:len,.063,.088,C.wood,trim);
    }
    for(let i=0;i<5;i++){
      const d=(i-2)*len/5;
      s.box(u+(along?d:0),v+(along?0:d),along?len*.184:wid,along?wid:len*.184,.151,.036,
        i%2?C.woodL:C.wood,trim);
    }
    if(opts.empty)return;
    const stack=opts.stack??(rng()>.44?2:1),h=.414;
    for(let j=0;j<stack;j++){
      const y=.187+h*j,w=(opts.boxW||du)*(.82-.06*j),d=(opts.boxD||dv)*(.82-.05*j);
      const gap=.009;
      s.box(u,v,w,d,y,h-gap,j?shadeC(C.cardboard,.925):C.cardboard);
      s.box(u,v,w+.004,d+.004,y+h-gap,gap,'#856342',trim);
      s.box(u,v,.071,d+.013,y+h*.51,h*.51,'#cab28a',trim);
      s.box(u,v,.071,d+.013,y+h,.003,'#d3bb93',trim);
      s.box(u+w*.25,v+d*.5+.002,w*.252,.006,y+.193,.121,'#e6e1c9',trim);
      if(opts.wrap)s.box(u,v,w+.023,d+.027,y+h*.106,h*.805,'#bccac9',{family:'glass',trim:true});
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
  function container(s,u,v,dir,base,{len,wid,h,floor}){
    const along=dir==='u',edge=shadeC(base,.61),trim={family:'metal',trim:true};
    function panel(x,z,y,w,d,thick,tint,body=false){
      return s.box(u+(along?x:z),v+(along?z:x),along?w:d,along?d:w,floor+y,thick,tint,body?{family:'metal'}:trim);
    }
    const owner=panel(0,0,.013,len,wid,h-.026,base,true);
    owner.workPaint=asC(base);
    for(const y of [0,h-.104])panel(0,0,y,len+.043,wid+.067,.104,edge);
    const count=Math.max(5,Math.floor(len/.415));
    for(const side of [-1,1]){
      for(const end of [-1,1])panel(end*(len/2-.043),side*(wid/2-.031),.104,.13,.133,h-.208,edge);
      for(let j=0;j<count;j++){
        const x=(j/(count-1)-.5)*(len-.68);
        panel(x,side*(wid/2+.013),.104,.094,.039,h-.208,shadeC(base,1.13));
      }
      panel(len*.12,side*(wid/2+.035),h*.664,.94,.016,.238,shadeC(base,.72));
      panel(len*.12,side*(wid/2+.046),h*.689,.75,.011,.082,C.offwhite);
      panel(len/2+.011,side*wid*.235,.117,.026,wid*.452,h-.234,shadeC(base,.89));
      for(const y of [.177,h-.274])panel(len/2+.034,side*(wid/2-.101),y,.046,.171,.113,C.steelL);
      for(const z of [side*wid*.113,side*wid*.347]){
        const x=len/2+.052;
        s.cyl(u+(along?x:z),v+(along?z:x),.026,floor+.143,h-.286,'#bdb29e',{seg:6,...trim});
        panel(x+.021,z-side*.046,.835,.05,.149,.046,'#e0d8c3');
      }
    }
    return owner;
  }
  function containerStack(s,u,v,dir,layers,baseCol,opts={}){
    const h=opts.h||CONTAINER_SIZE.H,len=opts.len||CONTAINER_SIZE.L,wid=opts.wid||CONTAINER_SIZE.W;
    let lower;
    for(let i=0;i<layers;i++){
      // 角件竖直对正。原侧移量只影响原点，导致所有箱体重合在底层，夹缝悬空。
      const box=container(s,u,v,dir,shadeC(baseCol,1-i*.06),{len,wid,h,floor:.064+i*h});
      if(lower&&lower!==box)lower.beforeBreak=()=>{CITYPARTS.remove(box);};
      lower=box;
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
  function leafGroup(s,u,v,y,r,h,aspect,yaw,tint){
    const owner=CITYPARTS.current(),x=s.wx(u,v),z=s.wz(u,v);
    const pose=new THREE.Matrix4().makeRotationY(yaw);
    pose.scale(new THREE.Vector3(r,h,r*aspect)).setPosition(x,y,z);
    (s.ch.clusters??=[]).push({owner,pose,color:new THREE.Color().setRGB(...asC(tint))});
    if(owner)CITYPARTS.bounds(owner,x,y-h,z,2*r,2*h,2*r);
  }
  function bush(s,u,v,r,h,color){
    const col=color||C.green,x=s.wx(u,v),z=s.wz(u,v),phase=x*3.17+z*8.12;
    // 接触形状仍沿用原底座与修剪范围。叶隙和伸出的细枝不扩大碰撞。
    cityPart(x,z,r*2,r*2,.02,h*.72,0,true);
    cityPart(x,z,r*1.25,r*1.25,h*.295,h*.45,Math.PI/4);
    if(h>1.2)cityPart(s.wx(u+r*.2,v-r*.1),s.wz(u+r*.2,v-r*.1),r*.85,r*.85,h*.68,h*.36,Math.PI/4);
    const tall=.095*Math.cos(phase),base=h*.423;
    leafGroup(s,u,v,base,r*.817,h*(.53+tall),.897,phase,col);
    for(let j=0;j<3;j++){
      const a=phase+j*2.4;
      leafGroup(s,u+.405*r*Math.cos(a),v+.398*r*Math.sin(a),h*(.32+.088*j),
        r*(.57-.038*j),h*(.334+j*.055),.856,a,shadeC(col,.803+.178*j));
    }
  }
  function tree(s,u,v,h,color){
    const col=color||C.green,phase=s.wx(u,v)*7.83+s.wz(u,v)*4.912;
    s.cyl(u,v,.11,.02,h*.58,C.wood,{seg:8,rTop:.069});
    s.cyl(u,v,.07,h*.38,.09,C.woodL,{seg:5});
    for(const [du,dv,w,b,t] of [[0,0,.36,.45,.34],[.1,-.1,.27,.72,.28],[-.12,.08,.24,.63,.22]])
      cityPart(s.wx(u+du,v+dv),s.wz(u+du,v+dv),w*h,w*h,b*h,t*h,Math.PI/4);
    const spread=.114+.023*Math.sin(phase);
    for(let j=0;j<3;j++){
      const a=phase+j*2.183,dx=Math.cos(a),dz=Math.sin(a);
      bar3(s,u,v,.294,u+.257*dx,v+.257*dz,.056,.071,C.wood);
      const x=u+h*spread*dx,z=v+h*spread*dz;
      bar3(s,u,v,h*(.357+j*.066),x,z,h*(.613+j*.041),.068,C.wood);
      leafGroup(s,x,z,h*(.613+j*.061),h*(.166-.009*j),h*.164,.923,a,shadeC(col,.77+j*.119));
    }
    leafGroup(s,u,v,h*.816,h*(.152+.025*Math.sin(phase)),h*.185,.967,phase,shadeC(col,1.211));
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
    const side=face.endsWith('u'),width=w||2.1,height=width*.5,trim={family:'metal',trim:true};
    s.cyl(u,v,.075,.02,h,C.steel,{seg:8,family:'metal'});
    s.cyl(u,v,.159,.037,.113,C.steelL,{...trim,seg:8});
    s.cyl(u,v,.107,.148,.443,C.steelL,{...trim,seg:8});
    s.box(u,v,side?.172:width+.084,side?width+.084:.172,h-height*.5-.037,height+.114,C.dark,{family:'metal'});
    s.box(u,v,side?.222:width+.108,side?width+.108:.222,h+height*.5+.064,.043,C.steelL,trim);
    var off = 0.092, ox = 0, oz = 0;
    if (face === '+u') ox = off; else if (face === '-u') ox = -off;
    else if (face === '+v') oz = off; else oz = -off;
    var opp = face === '+u' ? '-u' : face === '-u' ? '+u' : face === '+v' ? '-v' : '+v';
    s.sign(u + ox, v + oz, h + 0.02, width, height, face, tile);
    s.sign(u - ox, v - oz, h + 0.02, width, height, opp, tile);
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
