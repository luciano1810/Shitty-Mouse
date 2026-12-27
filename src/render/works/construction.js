// 工地及独立街具共用钢管模板。X 为管轴，Y=0 为垫木顶面。
// 只缓存两种排列的 CPU 几何，写入原有 metal 区块，沿用各自的破坏归属。
const steelPipeSection=(()=>{
  const cache=new Map();
  return function(cols,rows){
    const key=cols+':'+rows;
    if(cache.has(key))return cache.get(key);
    const position=[],normal=[],color=[],index=[];
    const r=.14,pitch=.29,rise=.32,n=12;
    // 截面从外壁绕过倒角、切口和内壁，再回到另一端。管腔贯通，两端均无封盖。
    function pipe(y,z,half,tint){
      const lip=half-.009;
      const profile=[
        [-lip,r,tint],[lip,r,1.28],[half,r-.009,1.52],[half,r-.024,.75],
        [lip,r-.031,.135],[-lip,r-.031,.75],[-half,r-.024,1.52],[-half,r-.009,1.28]
      ];
      for(let i=0;i<profile.length;i++){
        const [x0,r0,level]=profile[i],[x1,r1]=profile[(i+1)%profile.length];
        const len=Math.hypot(x1-x0,r1-r0),nx=(r0-r1)/len,nr=(x1-x0)/len;
        const start=position.length/3;
        for(let j=0;j<n;j++){
          const a=j*Math.PI*2/n,c=Math.cos(a),s=Math.sin(a);
          const light=level*(.9+.1*c);
          position.push(x0,y+r0*c,z+r0*s,x1,y+r1*c,z+r1*s);
          for(let k=0;k<2;k++){
            normal.push(nx,nr*c,nr*s);
            color.push(light,light,light);
          }
          const p=start+j*2,q=start+((j+1)%n)*2;
          index.push(p,q,q+1,p,q+1,p+1);
        }
      }
    }
    const flank=(cols-1)*pitch/2;
    for(let row=0;row<rows;row++)for(let i=0;i<cols;i++){
      const k=(i*3+row)%5;
      pipe(r+row*rise,i*pitch-flank,1.5-k*.009,.78+k*.075);
    }
    // 箍带贴着外圈四个圆角绕一整圈，和底下的两根枕木在轴向错开。
    for(const x of [-.69,.69]){
      const start=position.length/3;
      for(let corner=0;corner<4;corner++){
        const top=corner===0||corner===3;
        const y=r+(top?(rows-1)*rise:0),z=corner<2?flank:-flank;
        for(let j=0;j<=3;j++){
          const a=(corner*3+j)*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
          for(const dx of [-.03,.03]){
            position.push(x+dx,y+.149*c,z+.149*s);
            normal.push(0,c,s);
            color.push(.19,.205,.23);
          }
          const p=start+(corner*4+j)*2,q=p===start+30?start:p+2;
          if(rows===1&&j===3&&(corner===0||corner===2))continue;
          index.push(p,q,q+1,p,q+1,p+1);
        }
      }
    }
    const mesh=MeshKit.geometry({position,normal,color,index});
    cache.set(key,mesh);
    return mesh;
  };
})();

function worksConstruction(materials,fixtures){
  const {C, SIGN, asC, shadeC}=materials;
  const {bar3, hoarding}=fixtures;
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
    const craneU=big?Math.max(3.9,L*.55):Math.max(1.25,L-1.7);
    let craneV;
    // 板房背面的外机需再留 .34，围板内沿约为 .38。浅地块收短纵深，
    // 让塔吊基座仍能落在后围板内侧，同时保留原来可放板房的地块。
    const office=big&&L>=7&&Math.abs(L-1.85-craneU)>1.6;
    const officeU=L-2.02,officeD=Math.min(2.2,S-4.1),officeV=.82+officeD/2;
    if (big) {
      var cj = 2.9;
      var jib = Math.min(L * 0.36, 8.2, L - craneU - 0.9);
      craneV = S * 0.62;
      if(office&&officeU-craneU<2.87)craneV=Math.max(craneV,officeD+2.34);
      buildTowerCrane(s, craneU, craneV, Math.max(2.4, jib), cj, 10.5 + r() * 3.6, r);
    } else {
      craneV = Math.max(0.8, S - 1.24);
      buildMiniCrane(s, craneU, craneV, Math.max(0.7, Math.min(2.2, L - craneU - 0.35)), 4.2 + r() * 1.4);
    }

    // 行走净空与场地实体共用局部 U/V 坐标。仅供本站排料，不写城市占位图。
    const taken=[];
    const hold=(u,v,w,d)=>taken.push({u,v,w,d});
    hold(craneU,craneV,big?2.5:1.5,big?2.5:1.5);
    hold(gateU,.86,gateW,1.72);
    const aisle=Math.max(2.15,S*.61);
    hold(gateU,aisle*.5,Math.min(1.58,gateW-.32),aisle);
    /* 脚手架 */
    if (L >= 9 && S >= 5.0) {
      const desired=Math.min(6.2,L*.48),left=Math.max(.58,3.2-desired/2),v=S-1.15;
      const base=big?1.25:.75;
      const span=Math.abs(v-craneV)<base+.63?Math.min(desired,craneU-base-.22-left):desired;
      buildScaffold(s,left+span/2,v,span,4.5);
      hold(left+span/2,v,span+.2,1.02);
    }
    /* 临时板房 */
    if(office){
      const hand=officeU-craneU<2.87?-1:1;
      siteOffice(s,officeU,officeV,2.7,officeD,4.4,hand);
      hold(officeU,officeV,3,officeD+.3);
      hold(officeU-hand*2.7*.29,officeV+officeD/2+.6,1.16,1.2);
    }
    // 从原落点、围挡、已占矩形边缘和被切格的边缘找最近空位。允许整捆调头，
    // 不靠逐根挪动或压进相邻料堆来迁就窄地块。
    function place(u,v,length,width){
      let best=null,score=Infinity;
      const gap=.12;
      for(let rot=0;rot<=(length!==width?1:0);rot++){
        const w=rot?width:length,d=rot?length:width;
        const west=.46+w/2,east=L-west,front=(S>=4.2?.48:.12)+d/2,rear=S-.46-d/2;
        if(west>east||front>rear)continue;
        const us=[Math.max(west,Math.min(east,u)),west,east];
        const vs=[Math.max(front,Math.min(rear,v)),front,rear];
        for(const a of taken){
          const du=(a.w+w)/2+gap,dv=(a.d+d)/2+gap;
          us.push(a.u-du,a.u+du);
          vs.push(a.v-dv,a.v+dv);
        }
        if(s.pad.cut){
          for(let i=1;i<L;i++)us.push(i-w/2,i+w/2);
          for(let i=1;i<S;i++)vs.push(i-d/2,i+d/2);
        }
        for(const x of us)for(const z of vs){
          if(x<west||x>east||z<front||z>rear)continue;
          const cost=(x-u)**2+(z-v)**2+rot*.08;
          if(cost>=score||taken.some(a=>Math.abs(a.u-x)<(a.w+w)/2+gap-1e-6&&
              Math.abs(a.v-z)<(a.d+d)/2+gap-1e-6)||!s.free(x,z,w,d))continue;
          score=cost;
          best={u:x,v:z,w,d,length,width,rot};
        }
      }
      if(best)taken.push(best);
      return best;
    }
    function bricks(u,v){
      const layers=2+(r()>.5?1:0); // 与旧场地每垛一次抽样一致，空位不足时也不扰动种子。
      for(const [cols,rows] of [[4,3],[4,2],[3,2],[2,2],[2,1]]){
        const p=place(u,v,cols*.52+.06,rows*.36-.04);
        if(p){brickStack(s,p,cols,rows,layers);return;}
      }
    }
    if(L>=5&&S>=3.2){
      const u=Math.min(L*.6,5),v=Math.max(1.3,Math.min(2.6,S*.28));
      const p=place(u,v,3,1.22)||place(u,v,2.42,1.22)||place(u,v,1.94,1.04)||place(u,v,1.64,.88);
      if(p)steelPipes(s,p);
      bricks(Math.min(L*.44,3.8),S*.28);
    }
    if(L>=4.5&&S>=3){
      const sr=Math.min(1.45,S*.22);
      for(const scale of [1,.78,.6,.45]){
        const radius=sr*scale;
        const p=place(Math.min(L*.28,3),S*.34,2*radius,2*radius);
        if(!p)continue;
        s.cone(p.u,p.v,radius,.015,radius*.82,C.sand,{seg:9});
        s.cone(p.u-radius*.3,p.v+radius*.25,radius*.6,.015,radius*.5,shadeC(C.sand,.88),{seg:8});
        break;
      }
    }
    if(big){
      bricks(Math.min(L*.38,4.2),S*.55);
      for(let i=0;i<4;i++){
        const p=place(L*.74+i%2*.67,2.2+Math.floor(i/2)*.54,.55,.42);
        if(p)s.box(p.u,p.v,p.w,p.d,.015,.26,'#b7ad94');
      }
    }
    for(const u of [gateU-gateW/2-.5,gateU+gateW/2+.5,L*.5]){
      if(u<=.4||u>=L-.4||S<1.5)continue;
      const p=place(u,.95,.42,.42);
      if(!p)continue;
      s.cone(p.u,p.v,.21,.015,.55,C.orange,{seg:7});
      s.cyl(p.u,p.v,.14,.24,.09,C.white,{seg:7});
    }
    /* 地面轮胎印 / 泥渍 */
    s.decal(L * 0.45, S * 0.5, L * 0.5, 0.7, '#2a2018', 0.061);
    s.decal(L * 0.55, S * 0.72, L * 0.34, 0.5, '#2a2018', 0.062);
    /* 入口灯 */
    s.pool(gateU, 1.4, 3.0, '#ffbd6a', 'warm');
  }
  function siteOffice(s, u, v, w, d, h, hand) {
    s.platform(u,v,w+.3,d+.3,.2,C.concreteD);
    s.box(u, v, w, d, 0.2, h - 0.2, C.offwhite);
    s.box(u, v, w + 0.22, d + 0.22, h, 0.16, C.blue);
    s.box(u, v, w + 0.1, d + 0.1, h - 0.5, 0.1, C.blueL);
    /* 门 */
    const door=u-hand*w*.29;
    s.box(door, v + d / 2 + 0.02, 0.78, 0.05, 0.22, 1.95, C.dark, { family: 'metal' });
    s.box(door+hand*.26, v + d / 2 + 0.05, 0.08, 0.06, 1.1, 0.14, C.steelXL, { family: 'metal' });
    /* 窗（暖光） */
    for(const [offset,width] of [[.095,.95],[.39,.5]]){
      const center=u+hand*w*offset;
      s.box(center,v+d/2+.02,width,.06,1.25,.85,C.screen);
      s.box(center,v+d/2+.055,width-.12,.03,1.33,.68,C.warm,{family:'glow',flatColor:true});
    }
    /* 空调外机 */
    s.box(u + w * 0.34, v - d / 2 - 0.16, 0.75, 0.32, 0.55, 0.55, C.concreteL, { family: 'metal' });
    /* 门口灯 */
    s.box(door, v + d / 2 + 0.07, 0.28, 0.14, 2.35, 0.16, C.warm, { family: 'glow', flatColor: true });
    s.pool(door, v + d / 2 + 0.6, 2.6, '#ffbc6e', 'warm');
    s.sign(u + w * 0.02, v + d / 2 + 0.076, h - 0.68, Math.min(2.1, w * 0.8), 0.48, '+v', SIGN.materials);
  }
  function stockBox(s,p,x,z,w,d,bottom,h,color,opt){
    if(p.rot)s.box(p.u+z,p.v+x,d,w,bottom,h,color,opt);
    else s.box(p.u+x,p.v+z,w,d,bottom,h,color,opt);
  }
  function brickStack(s,p,cols,rows,layers){
    for(let l=0;l<layers;l++)for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      stockBox(s,p,(i-(cols-1)/2)*.52+(l%2?.05:-.05),(j-(rows-1)/2)*.36,
        .48,.32,.016+l*.22,.22,(i+j+l)%3===0?shadeC(C.brick,.86):C.brick);
    }
  }
  function steelPipes(s,p){
    const scale=p.width/1.22,axial=p.length/3,top=.16;
    const alongX=p.rot?!s.along:s.along,cx=s.wx(p.u,p.v),cz=s.wz(p.u,p.v);
    const g=steelPipeSection(4,2),buf=s.p.b('metal'),base=buf.v;
    const {position,normal,color}=g.attributes,steel=asC('#788e9e');
    // 正旋转而非交换 X/Z，以免短轴排料或纵向地块把管内壁法线翻到外侧。
    for(let i=0;i<position.count;i++){
      const x=position.getX(i)*axial,z=position.getZ(i)*scale;
      const nx=normal.getX(i)/axial,ny=normal.getY(i)/scale,nz=normal.getZ(i)/scale;
      const inv=1/Math.hypot(nx,ny,nz);
      buf.vtx(cx+(alongX?x:-z),top+position.getY(i)*scale,cz+(alongX?z:x),
        (alongX?nx:-nz)*inv,ny*inv,(alongX?nz:nx)*inv,
        [steel[0]*color.getX(i),steel[1]*color.getY(i),steel[2]*color.getZ(i)],0,0);
    }
    for(const i of g.index.array)buf.i.push(base+i);
    // 仅两根原承重垫木参与碰撞。隔条夹在上下层之间，箍扣和止滚楔随整捆损毁。
    for(const side of [-1,1]){
      const foot=side*p.length*.32;
      stockBox(s,p,foot,0,.18,p.width,.016,top-.016,C.wood);
      stockBox(s,p,foot,0,.145,1.13*scale,top+.28*scale,.04*scale,C.woodL,{trim:true});
      for(const edge of [-1,1]){
        stockBox(s,p,foot,edge*.579*scale,.145,.056*scale,top,.075*scale,C.woodL,{trim:true});
      }
      stockBox(s,p,side*p.length*.23,side*.14*scale,.083,.12*scale,top+.607*scale,
        .023,C.steelXL,{family:'metal',trim:true});
    }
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
