function parkFixtures(cityRef,props,cityPart,marketFixtures,plan,kit,paving,batch){
  const {WX, WZ, apronCircle, apronHit, fits, roomFor}=plan;
  const {C, PAL, blob, box, cone, cyl, flatQuad, glowDisc, hash2, quad, shade, tri}=kit;
  const {bxC, cylL, pick, rotBoxL}=paving;
  function marketService(u,v,theta,w,d,reach,stock){
    const owner=CITYPARTS.current();
    if(!owner||owner.anchor)return;
    const c=Math.cos(theta),s=Math.sin(theta);
    const au=u-s*reach,av=v+c*reach;
    if(!fits(au,av,.72,.72,1.25))return;
    const x=WX(u,v),z=WZ(u,v),ax=WX(au,av),az=WZ(au,av);
    if(props.roomFor(ax,az,.33)===false)return;
    const du=(Math.abs(c)*w+Math.abs(s)*d)*.5,dv=(Math.abs(s)*w+Math.abs(c)*d)*.5;
    const cells=[];
    for(let j=Math.floor(v-dv);j<Math.ceil(v+dv);j++)
      for(let i=Math.floor(u-du);i<Math.ceil(u+du);i++)
        cells.push(WZ(i,j)*cityRef.COLS+WX(i,j));
    const ai=Math.floor(az)*cityRef.COLS+Math.floor(ax);
    if(!cells.includes(ai))cells.push(ai);
    Object.assign(owner,{x,z,fw:w,fd:d,rot:Math.atan2(ax-x,az-z),
      kind:'commercial',district:batch.plot.zone,anchor:{x:ax,z:az},cells});
    if(stock)owner.marketStock=stock;
    marketFixtures.push(owner);
    // 预留顾客脚下的位置，后放的餐牌、盆栽和活动人物不得堵住它。
    (batch.plot.blocked??=new Uint8Array(batch.plot.w*batch.plot.h))[(Math.floor(az)-batch.plot.z0)*batch.plot.w+Math.floor(ax)-batch.plot.x0]=1;
  }
  // 保留每个树丛的分块和破坏区间，叶片使用现有的植被批次。
  function crownAt(x,z,base,r,h,col,variant=2){
    if(apronCircle(x,z,r))return;
    const attrs=leafyCrown(variant).attributes;
    const p=attrs.position.array,n=attrs.normal.array,k=attrs.color.array;
    const angle=TAU*hash2(x*23,z*17),c=Math.cos(angle),s=Math.sin(angle);
    const B=batch.detail.mark,shadeColor=[0,0,0];
    shadeColor.finish=SURFACE3.codes.foliage;
    B.need(p.length);
    for(let i=0;i<p.length;i+=3){
      const nx=c*n[i]-s*n[i+2],nz=s*n[i]+c*n[i+2],ny=n[i+1]*2*r/h;
      const inv=1/Math.sqrt(nx*nx+nz*nz+ny*ny);
      const sky=.91+.135*p[i+1]+.065*ny*inv;
      shadeColor[0]=k[i]*col[0]*sky;
      shadeColor[1]=k[i+1]*col[1]*(.37+.63*sky);
      shadeColor[2]=k[i+2]*col[2]*(1.08-.1*sky);
      B.v(x+r*(c*p[i]-s*p[i+2]),base+h*(.5+.5*p[i+1]),z+r*(s*p[i]+c*p[i+2]),
        nx*inv,ny*inv,nz*inv,shadeColor);
    }
  }
  function treeAt(u, v, s, kind) {
    s = s || 1;
    /* 小地块里别长 4 米大树：按短边缩放 */
    s *= Math.min(1, Math.max(0.55, Math.min(batch.plot.L, batch.plot.S) / 9));
    if (apronCircle(WX(u, v), WZ(u, v), 1.9 * s)) return;
    const x=WX(u,v),z=WZ(u,v),trunkH=Math.max(1.74,2.06*s);
    if(!fits(u,v,1.1*s,1.1*s,trunkH+2.14*s))return false;
    const crown=1.38*s;
    for(let j=0;j<8;j++){
      const px=x+crown*Math.cos(j*Math.PI/4),pz=z+crown*Math.sin(j*Math.PI/4);
      if(cityRef.buildingAt?.(px,pz)||STREET_SPACE.clearway(px,pz))return false;
    }
    if(!roomFor(x,z,.55*s,'tree',s))return false;
    if(batch.plot.zone==='cape-park'&&hash2(x,z)>.52)kind=3;
    const wood=C(PAL.trunk),thick=.116*s;
    cyl(batch.detail.solid,x,z,1.36*thick,thick,.014,.19*s,wood,9);
    cyl(batch.detail.solid,x,z,thick,.58*thick,.18*s,trunkH,shade(wood,1.05),9);
    const col=C(batch.plot.shore?'#396f60':batch.plot.grove?PAL.leafC:kind===2?PAL.leafC:kind===1?PAL.leafWarm:PAL.leafA);
    if(kind===3){
      for(let i=0;i<4;i++){
        const r=(1.078-i*.192)*s,y=trunkH*.735+i*.495*s;
        const tip=[x+.063*s,y+1.137*s,z-.07*s],rim=[];
        for(let k=0;k<18;k++){
          const a=TAU*k/18+i*.91,spread=r*(k%2?.69:.92+.13*hash2(k+x,z));
          rim.push([x+spread*Math.cos(a),y+(k%2?.18:.026)*s,z+spread*Math.sin(a)]);
        }
        for(let k=0;k<18;k++){
          const j=(k+1)%18;
          tri(batch.detail.mark,tip,rim[j],rim[k],shade(col,.77+i*.067+(k%2)*.16));
          tri(batch.detail.mark,[x,y+.13*s,z],rim[k],rim[j],shade(col,.61));
        }
      }
    }else{
      const a=hash2(x*10,z*10)*TAU;
      for(let i=0;i<3;i++){
        const t=a+TAU*i/3,dx=Math.cos(t)*s,dz=Math.sin(t)*s;
        // 斜枝从干上分出，插到相应冠团内部。高度在角色通行空间以上。
        const y=trunkH+(-.39+i*.124)*s;
        const point=(run,rise,side)=>[x+run*dx-side*dz,y+rise*s,z+run*dz+side*dx];
        const foot=[point(0,0,-.052),point(.05,-.04,0),point(0,0,.052),point(-.05,.04,0)];
        for(let j=0;j<4;j++)tri(batch.detail.solid,foot[j],point(.57,.97,0),foot[(j+1)%4],wood);
        crownAt(x+.564*dx,z+.564*dz,trunkH+(.06+i*.178)*s,
          (.729+i*.042)*s,(1.435-i*.065)*s,shade(col,.875+.083*i));
      }
      crownAt(x,z,trunkH+.596*s,.914*s,1.507*s,shade(col,1.121),0);
    }
    return true;
  }
  /* 灌木 / 花丛 */
  function shrubAt(u, v, s, col) {
    s = s || 1;
    s *= Math.min(1, Math.max(0.6, Math.min(batch.plot.L, batch.plot.S) / 8));
    if (apronCircle(WX(u, v), WZ(u, v), 1.0 * s)) return;
    if (!fits(u,v,s*1.13,s*1.13,s*.96)||!roomFor(WX(u,v),WZ(u,v),s*.53,'shrub'))return;
    cityPart(WX(u,v),WZ(u,v),s*.86,s*.86,.03,.74*s,0,true);
    crownAt(WX(u, v), WZ(u, v), -.066*s, .62*s, .99*s, C(col || PAL.hedgeB),1);
    crownAt(WX(u+.3*s,v-.2*s),WZ(u+.3*s,v-.2*s),-.055*s,.44*s,.72*s,C(PAL.hedge));
  }
  function flowersAt(u0, v0, u1, v1, n, base=0) {
    const cols = [PAL.pink, PAL.yellow, PAL.red, PAL.purple, PAL.white];
    for (let i = 0; i < n; i++) {
      const u = u0 + batch.random() * (u1 - u0), v = v0 + batch.random() * (v1 - v0);
      const c = C(pick(cols));
      const h = base + 0.16 + batch.random() * 0.16;
      // 细茎和花瓣能被踩过，不再把每朵花登记成一堵小墙。
      const x=WX(u,v),z=WZ(u,v);
      if(apronCircle(x,z,.082))continue;
      tri(batch.detail.solid,[x-.01,base,z],[x+.01,base,z],[x,h,z],C(PAL.leafA));
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        tri(batch.detail.solid,[x,h,z],[x+.071*Math.cos(a),h+.025,z+.071*Math.sin(a)],
          [x+.064*Math.cos(a-.97),h+.019,z+.064*Math.sin(a-.97)],c);
      }
    }
  }

  /* 长椅：seat + 靠背 + 4 腿 */
  function benchAt(u, v, theta, opt) {
    opt = opt || {};
    const len = opt.len || 1.85, th = theta || 0, base=opt.base||0;
    if (apronCircle(WX(u, v), WZ(u, v), len * 0.62 + 0.3)) return;
    if (!fits(u,v,len,.56,base+.91,th)||!roomFor(WX(u,v),WZ(u,v),len*.51,'bench'))return;
    const ca = Math.cos(th), sa = Math.sin(th);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const wood = C(opt.col || (batch.plot.shore?PAL.woodL:PAL.wood)), leg = C(opt.leg || PAL.metalD);
    for(let i=0;i<4;i++){
      const p=P(0,-.155+i*.108);
      rotBoxL(p[0],p[1],len,.094,base+.422,.045,th,shade(wood,i%2?1.075:.958));
    }
    for(let i=0;i<3;i++){
      const p=P(0,-.203-i*.019);
      rotBoxL(p[0],p[1],len,.043,base+.555+i*.113,.091,th,shade(wood,.948+i*.047));
    }
    for(const side of [-1,1]){
      const x=side*len*.39;
      for(const z of [-.19,.148]){
        const pt=P(x,z);
        rotBoxL(pt[0],pt[1],.068,.069,base,z<0?.876:.439,th,leg);
      }
      const pt=P(x,0);
      rotBoxL(pt[0],pt[1],.073,.44,base+.362,.066,th,leg);
    }
    if(batch.plot.arcade)marketService(u,v,th,len,.52,1.02);
  }

  /* 灯柱：金属杆 + 发光头 + 地面光池；不新增光源 */
  function lampAt(u, v, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 1.1)) return;
    h = h || 4.2;
    if(!fits(u,v,.46,.46,h+.46)||!roomFor(WX(u,v),WZ(u,v),.24,'lamp'))return;
    const metal = C(PAL.metalD);
    const glow = C(opt.cool ? PAL.glowCool : PAL.glowWarm);
    const x = WX(u, v), z = WZ(u, v);
    bxC(u, v, 0.16, 0.16, 0, h, metal);
    bxC(u, v, 0.34, 0.34, h, 0.1, C(PAL.metalB));
    /* 灯头（发光几何，不发真实光） */
    blob(batch.detail.glow, x, z, h + 0.02, 0.24, 0.44, glow);
    if (!opt.noHalo) {
      /* 地面光池：顶点渐变加色片，不新增光源 */
      const rr2 = opt.pool || 2.0;
      glowDisc(batch.detail.add, x, z, rr2 * 0.85, 0.12, opt.cool ? [0.12, 0.32, 0.42] : [0.46, 0.29, 0.1], 12);
    }
  }
  /* 园灯（矮柱暖光） */
  function parkLampAt(u, v) {
    if (apronCircle(WX(u, v), WZ(u, v), 0.8)) return;
    if (!fits(u,v,.54,.54,3)||!roomFor(WX(u,v),WZ(u,v),.23,'lamp'))return;
    const metal = C(PAL.metalD);
    bxC(u, v, 0.12, 0.12, 0, 2.45, metal);
    bxC(u, v, 0.36, 0.36, 2.42, 0.1, C(PAL.metalB));
    const x = WX(u, v), z = WZ(u, v);
    blob(batch.detail.glow, x, z, 2.5, 0.28, 0.5, C(PAL.glowWarm));
    glowDisc(batch.detail.add, x, z, 1.5, 0.12, [0.44, 0.28, 0.1], 11);
  }

  // 围栏按连续可用区间落地。跨门廊、步道或站口时只去掉相交的那一段，
  // 端柱仍落在各自的地块里，视觉与碰撞使用同一对端点。
  function trimRail(draw,u0,v0,u1,v1,h,width,extra){
    const du=u1-u0,dv=v1-v0,len=Math.hypot(du,dv),a=Math.atan2(dv,du);
    if(fits((u0+u1)/2,(v0+v1)/2,len+width,width,h,a))return false;
    if(h>batch.plot.cap||len<.62)return true;
    const n=Math.ceil(len/.4);
    let from=-1;
    for(let j=0;j<=n;j++){
      const t=(j+.5)/n;
      const ok=j<n&&fits(u0+t*du,v0+t*dv,len/n+width,width,h,a);
      if(ok&&from<0)from=j;
      if(!ok&&from>=0){
        const t0=from/n,t1=j/n;
        if((t1-t0)*len>.58)draw(u0+t0*du,v0+t0*dv,u0+t1*du,v0+t1*dv,...extra,true);
        from=-1;
      }
    }
    return true;
  }
  /* 绿篱段（沿任意方向，顶面起伏） */
  function hedgeSeg(u0, v0, u1, v1, h, th, opt, trimmed) {
    if(!trimmed&&trimRail(hedgeSeg,u0,v0,u1,v1,h+.16,Math.max(.5,th||.62),[h,th,opt]))return;
    opt = opt || {};
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.5, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.5,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.5, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.5)) return;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.2) return;
    const th0 = Math.atan2(dv, du);
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    rotBoxL(cu, cv, len, th || 0.62, 0, h, th0, C(opt.col || PAL.hedge));
    /* 顶面起伏：小方块比球冠省 3 倍面数，轮廓一样能读成修剪绿篱 */
    const n = Math.max(2, Math.round(len / 0.92));
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = u0 + du * t, v = v0 + dv * t;
      bxC(u, v, 0.5, 0.5, h, 0.16, C(i % 2 ? PAL.hedgeTop : PAL.hedgeB));
    }
  }

  /* 矮栏：立柱 + 双横杆 */
  function fenceSeg(u0, v0, u1, v1, h, opt, trimmed) {
    if(!trimmed&&trimRail(fenceSeg,u0,v0,u1,v1,h||1.05,.12,[h,opt]))return;
    opt = opt || {};
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.4, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.4,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.4, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.4)) return;
    h = h || 1.05;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.2) return;
    const th = Math.atan2(dv, du), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const col = C(opt.col || PAL.woodB);
    rotBoxL(cu, cv, len, 0.055, h * 0.55, 0.055, th, col);
    rotBoxL(cu, cv, len, 0.045, h * 0.88, 0.045, th, shade(col, 1.06));
    const n = Math.max(2, Math.round(len / 1.35));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      bxC(u0 + du * t, v0 + dv * t, 0.09, 0.09, 0, h, shade(col, 0.86));
    }
  }
  /* 铁丝围网：立柱 + 顶/底横杆 + 半透明网片 + 顶部白带 */
  function chainFence(u0, v0, u1, v1, h, trimmed) {
    if(!trimmed&&trimRail(chainFence,u0,v0,u1,v1,h,.12,[h]))return;
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.4, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.4,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.4, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.4)) return;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.5) return;
    const th = Math.atan2(dv, du), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const post = C(PAL.metalD);
    rotBoxL(cu, cv, len, 0.07, h - 0.06, 0.07, th, post);
    rotBoxL(cu, cv, len, 0.06, 0.12, 0.06, th, post);
    /* 网片：双面半透明深色 */
    const a=[WX(u0,v0),WZ(u0,v0)],b=[WX(u1,v1),WZ(u1,v1)];
    quad(batch.detail.mesh, [a[0], 0.18, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], 0.18, b[1]], [0.18, 0.24, 0.28]);
    /* 顶部白带 */
    rotBoxL(cu, cv, len, 0.03, h - 0.12, 0.1, th, C(PAL.white));
    const n = Math.max(2, Math.round(len / 4.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      bxC(u0 + du * t, v0 + dv * t, 0.11, 0.11, 0, h, post);
      if (i < n) {
        /* 斜撑：每隔一段一个 X，纯视觉 */
        const t2 = (i + 0.5) / n;
        rotBoxL(u0 + du * t2, v0 + dv * t2, 0.035, 0.035, 0.2, h - 0.3, th, C(PAL.metalB));
      }
    }
  }

  /* 圆形遮阳伞（伞面分瓣双色 + 边缘垂布） */
  function umbrellaAt(u, v, r, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), r + 0.35)) return;
    const y = opt.y || 2.15;
    if(!fits(u,v,r*2,r*2,y+.54))return;
    const ca = WX(u, v), cz = WZ(u, v);
    bxC(u, v, 0.08, 0.08, 0, y, C(PAL.metalB));
    const seg = 8, y0 = y - 0.05, yTop = y + 0.38;
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const p0 = [ca + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r];
      const p1 = [ca + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r];
      tri(batch.detail.solid, [ca, yTop, cz], p0, p1, i % 2 ? A : B);
      /* 垂布 */
      const q0 = [ca + Math.cos(a0) * r, y0 - 0.18, cz + Math.sin(a0) * r];
      const q1 = [ca + Math.cos(a1) * r, y0 - 0.18, cz + Math.sin(a1) * r];
      quad(batch.detail.solid, p0, q0, q1, p1, i % 2 ? shade(A, 0.9) : shade(B, 0.9));
    }
    cone(batch.detail.solid, ca, cz, 0.09, yTop - 0.02, 0.16, C(PAL.metalB), 5);
  }

  /* 咖啡圆桌 + 2 椅 */
  function cafeTableAt(u, v, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 1.2)) return;
    const top = 0.72, r = opt.r || 0.46;
    if(!fits(u,v,2*(r+.59),r*2,.95)||!roomFor(WX(u,v),WZ(u,v),r+.54,'table'))return false;
    cylL(u, v, 0.055, 0, top, C(PAL.metalB), null, 6);
    cylL(u, v, 0.26, 0, 0.04, C(PAL.metalD), null, 8);
    cylL(u, v, r, top, 0.055, C(opt.col || PAL.paveLight), null, 10);
    if (opt.cup !== false) {
      bxC(u + 0.14, v - 0.1, 0.12, 0.12, top + 0.05, 0.1, C(PAL.white));
    }
    const chairN = (opt.oneChair || batch.plot.S < 3.6) ? 1 : 2;
    for (let ci = 0; ci < chairN; ci++) {
      const s = chairN === 1 ? 1 : (ci ? -1 : 1);
      const a = s > 0 ? 0 : Math.PI;
      const cu = u + Math.cos(a) * (r + 0.36), cv = v + Math.sin(a) * (r + 0.36);
      rotBoxL(cu, cv, 0.42, 0.42, 0.42, 0.06, a, C(PAL.woodB));
      rotBoxL(cu + Math.cos(a) * 0.19, cv + Math.sin(a) * 0.19, 0.06, 0.42, 0.48, 0.42, a, C(PAL.wood));
      for (let k = -1; k <= 1; k += 2) {
        rotBoxL(cu + Math.cos(a + Math.PI / 2) * 0.16 * k, cv + Math.sin(a + Math.PI / 2) * 0.16 * k,
          0.05, 0.05, 0, 0.42, a, C(PAL.metalD));
      }
    }
    if(batch.plot.arcade){
      if(opt.shade)umbrellaAt(u,v,1.06,{a:'#73533a',b:'#f5e7cd',y:2.31});
      marketService(u,v,v>batch.plot.S*.5?Math.PI:0,2*(r+.59),r*2,r+.63);
    }
    return true;
  }

  /* 摊位：4 柱 + 台面 + 条纹棚 + 货箱 + 挂灯 */
  function stallAt(u, v, theta, w, d, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.4)) return;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const postH = opt.h || 2.2;
    if(!fits(u,v,w+.14,d+.14,postH+.15,theta)||
       !roomFor(WX(u,v),WZ(u,v),Math.max(w,d)*.49,'stall'))return;
    const post = C(PAL.metalD), wood = C(PAL.wood);
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const p = P(cs[i][0] * w / 2, cs[i][1] * d / 2);
      rotBoxL(p[0], p[1], 0.09, 0.09, 0, postH, theta, post);
    }
    /* 台面 + 挡板 */
    const p0 = P(0, 0);
    rotBoxL(p0[0], p0[1], w, d * 0.62, 0, 0.86, theta, wood);
    rotBoxL(p0[0], p0[1], w, d * 0.66, 0.86, 0.06, theta, C(PAL.woodL));
    /* 条纹棚 */
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    const n = Math.max(3, Math.round(w / 0.45));
    for (let i = 0; i < n; i++) {
      const a0 = -w / 2 + i * w / n, a1 = a0 + w / n;
      const q0 = P(a0, -d / 2), q1 = P(a1, -d / 2), q2 = P(a1, d / 2), q3 = P(a0, d / 2);
      const y = postH + 0.06;
      flatQuad(batch.detail.solid, [WX(q0[0], q0[1]), WZ(q0[0], q0[1])], [WX(q1[0], q1[1]), WZ(q1[0], q1[1])],
        [WX(q2[0], q2[1]), WZ(q2[0], q2[1])], [WX(q3[0], q3[1]), WZ(q3[0], q3[1])], y, i % 2 ? A : B);
      /* 前檐垂布 */
      const f0 = P(a0, d / 2), f1 = P(a1, d / 2);
      const x0 = WX(f0[0], f0[1]), z0 = WZ(f0[0], f0[1]), x1 = WX(f1[0], f1[1]), z1 = WZ(f1[0], f1[1]);
      quad(batch.detail.solid, [x0, y, z0], [x0, y - 0.22, z0], [x1, y - 0.22, z1], [x1, y, z1], i % 2 ? shade(A, 0.92) : shade(B, 0.92));
    }
    /* 台面货箱 / 果蔬 */
    const crates = opt.crates == null ? 2 : opt.crates;
    for (let i = 0; i < crates; i++) {
      const a = -w * 0.28 + (w * 0.56) * (crates === 1 ? 0.5 : i / (crates - 1));
      const p = P(a, -d * 0.08);
      bxC(p[0], p[1], 0.5, 0.42, 0.92, 0.24, C(PAL.woodL));
      const nf = 3;
      for (let k = 0; k < nf; k++) {
        bxC(p[0] - 0.14 + k * 0.14, p[1], 0.11, 0.11, 1.16, 0.08,
          C([PAL.orange, PAL.red, PAL.yellow, PAL.leafB][k % 4]));
      }
    }
    /* 挂灯 */
    if (opt.light !== false) {
      const p = P(0, -d * 0.1);
      box(batch.detail.glow, WX(p[0], p[1]) - 0.09, WZ(p[0], p[1]) - 0.09,
        WX(p[0], p[1]) + 0.09, WZ(p[0], p[1]) + 0.09, postH - 0.24, 0.18, C(PAL.glowWarm));
      glowDisc(batch.detail.add, WX(p[0], p[1]), WZ(p[0], p[1]), 1.2, 0.12, [0.55, 0.34, 0.12], 8);
    }
    return true;
  }

  /* 串灯：两柱之间下垂的灯串（发光小球 + 细线） */
  function stringLights(u0, v0, u1, v1, y0, sag, n, col) {
    if(!fits((u0+u1)*.5,(v0+v1)*.5,Math.abs(u1-u0)+.16,Math.abs(v1-v0)+.16,y0+.17))return;
    const ax = WX(u0, v0), az = WZ(u0, v0), bx2 = WX(u1, v1), bz = WZ(u1, v1);
    if (apronHit(Math.min(ax, bx2) - 0.2, Math.min(az, bz) - 0.2, Math.max(ax, bx2) + 0.2, Math.max(az, bz) + 0.2)) return;
    const c = C(col || PAL.glowWarm), cable=C(PAL.metalD);
    const len=Math.hypot(bx2-ax,bz-az)||1;
    const dx=(bz-az)*.014/len,dz=(ax-bx2)*.014/len;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ax + (bx2 - ax) * t, z = az + (bz - az) * t;
      const y = y0 - Math.sin(t * Math.PI) * (sag || 0.55);
      if (prev) {
        /* 细线：两根交叉薄片 */
        const [px,pz,py]=prev;
        quad(batch.detail.metal,[px-dx,py,pz-dz],[px+dx,py,pz+dz],[x+dx,y,z+dz],[x-dx,y,z-dz],cable);
        quad(batch.detail.metal,[px,py-.014,pz],[px,py+.014,pz],[x,y+.014,z],[x,y-.014,z],cable);
      }
      prev = [x, z, y];
      if (i > 0 && i < n) {
        box(batch.detail.glow, x - 0.07, z - 0.07, x + 0.07, z + 0.07, y - 0.16, 0.16, c);
        if (i % 2 === 0) glowDisc(batch.detail.add, x, z, 0.4, 0.12, [0.5, 0.3, 0.11], 5);
      }
    }
  }
  /* 两柱撑起的院墙灯串 */
  function lightPoles(u0, v0, u1, v1, h, n) {
    if(!fits((u0+u1)*.5,(v0+v1)*.5,Math.abs(u1-u0)+.16,Math.abs(v1-v0)+.16,h+.17))return;
    const ax=WX(u0,v0),az=WZ(u0,v0),bx=WX(u1,v1),bz=WZ(u1,v1);
    if(!roomFor(ax,az,.1)||!roomFor(bx,bz,.1))return;
    roomFor(ax,az,.1,'post');
    roomFor(bx,bz,.1,'post');
    bxC(u0, v0, 0.11, 0.11, 0, h, C(PAL.metalD));
    bxC(u1, v1, 0.11, 0.11, 0, h, C(PAL.metalD));
    stringLights(u0, v0, u1, v1, h, 0.5, n || 8);
  }

  /* 报刊亭 / 小卖亭：实体 + 雨棚 + 暖光橱窗 + 招牌 */
  function kioskAt(u, v, theta, w, d, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.7)) return;
    h=Math.max(h,2.42);
    const body = C(opt.col || PAL.hedge);
    const ca = Math.cos(theta), sa = Math.sin(theta);
    if(!fits(u-.16*sa,v+.16*ca,w+.40,d+.72,h+.49,theta)||
       !roomFor(WX(u,v),WZ(u,v),Math.max(w,d)*.52,'kiosk'))return false;
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    /* 亭身 + 屋顶挑檐 */
    rotBoxL(u, v, w, d, 0, h, theta, body);
    rotBoxL(u, v, w + 0.32, d + 0.32, h, 0.12, theta, C(PAL.metalD));
    rotBoxL(u, v, w * 0.9, d * 0.9, h + 0.12, 0.06, theta, shade(body, 0.85));
    /* 屋顶压边 + 通风帽，避免看起来只是一个盒子 */
    rotBoxL(u, v, w + 0.4, d + 0.4, h - 0.03, 0.05, theta, shade(body, 0.7));
    if (w >= 1.2) {
      const vent=P(w*.22,-d*.18);
      rotBoxL(...vent,.26,.26,h+.18,.22,theta,C(PAL.metalB));
      rotBoxL(...vent,.34,.34,h+.4,.05,theta,C(PAL.metalD));
    }
    /* 背面小门 */
    const bd = P(0, -d / 2 - 0.02);
    rotBoxL(bd[0], bd[1], w * 0.34, 0.04, 0.02, h * 0.62, theta, C(PAL.paveD));
    /* 正面橱窗：深色内凹 + 发光片（贴在正面外沿） */
    const f = P(0, d / 2 + 0.03);
    const dark = P(0.02, d / 2 + 0.05);
    rotBoxL(dark[0], dark[1], w * 0.74, 0.05, 0.62, h * 0.5, theta, C(PAL.paveD));
    rotBoxL(f[0], f[1], w * 0.64, 0.035, 0.72, h * 0.34, theta,
      C(opt.cool ? PAL.glowCool : PAL.glowWarm), batch.detail.glow);
    /* 暖光从窗口落到地面 */
    glowDisc(batch.detail.add, WX(f[0], f[1]), WZ(f[0], f[1]), 1.5, 0.12,
      opt.cool ? [0.12, 0.3, 0.4] : [0.42, 0.27, 0.1], 10);
    /* 条纹雨棚：由亭身向外下斜 */
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    const y0=h-.07,y1=h-.20;
    const n = Math.max(3, Math.round(w / 0.36));
    for (let i = 0; i < n; i++) {
      const a0 = -w / 2 + i * w / n, a1 = a0 + w / n;
      const p0 = P(a0, d / 2 - 0.02), p1 = P(a1, d / 2 - 0.02);
      const q0 = P(a0, d / 2 + 0.52), q1 = P(a1, d / 2 + 0.52);
      const X0 = WX(p0[0], p0[1]), Z0 = WZ(p0[0], p0[1]);
      const X1 = WX(p1[0], p1[1]), Z1 = WZ(p1[0], p1[1]);
      const X2 = WX(q1[0], q1[1]), Z2 = WZ(q1[0], q1[1]);
      const X3 = WX(q0[0], q0[1]), Z3 = WZ(q0[0], q0[1]);
      quad(batch.detail.solid, [X0, y0, Z0], [X1, y0, Z1], [X2, y1, Z2], [X3, y1, Z3], i % 2 ? A : B);
      quad(batch.detail.solid, [X3, y1, Z3], [X2, y1, Z2], [X2, y1 - 0.18, Z2], [X3, y1 - 0.18, Z3],
        i % 2 ? shade(A, 0.9) : shade(B, 0.9));
    }
    /* 招牌：立在雨棚上方的发光横条 */
    const sf = P(0, d / 2 + 0.3);
    rotBoxL(sf[0], sf[1], w * 0.72, 0.1, h + 0.18, 0.3, theta, C(PAL.paveD));
    rotBoxL(sf[0], sf[1], w * 0.56, 0.14, h + 0.23, 0.2, theta,
      C(opt.sign || PAL.glowWarm), batch.detail.glow);
    return true;
  }

  /* 抬升种植槽：木边 + 土面 + 菜行 */
  function bedAt(u, v, w, d, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.55)) return;
    const h = opt.h || 0.42;
    if(!fits(u,v,w,d,h+.38,opt.theta))return;
    const wood = C(PAL.woodB), soil = C(PAL.soil);
    rotBoxL(u, v, w, d, 0, h, opt.theta || 0, wood);
    rotBoxL(u, v, w - 0.16, d - 0.16, h, 0.05, opt.theta || 0, soil);
    const rows = opt.rows == null ? 3 : opt.rows;
    const th = opt.theta || 0;
    const ca = Math.cos(th), sa = Math.sin(th);
    for (let r = 0; r < rows; r++) {
      const off = (r - (rows - 1) / 2) * (d / (rows + 0.6));
      const p = [u - sa * off, v + ca * off];
      const crop = C(opt.crop || (r % 2 ? PAL.leafA : PAL.leafB));
      const n = Math.max(2, Math.round(w / 0.42));
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * (w / (n + 0.4));
        const uu = p[0] + ca * a, vv = p[1] + sa * a;
        blob(batch.detail.solid, WX(uu, vv), WZ(uu, vv), h + 0.04, 0.15, 0.3, crop);
      }
    }
  }

  /* 小棚屋：山墙顶 + 门 + 小窗 */
  function shedAt(u, v, w, d, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.4)) return;
    const wood = C(opt.col || PAL.woodB);
    if(!fits(u,v,w+.25,d+.25,h+.56,opt.theta)||!roomFor(WX(u,v),WZ(u,v),Math.max(w,d)/2,'shed'))return;
    rotBoxL(u, v, w, d, 0, h, opt.theta || 0, wood);
    /* 双坡顶：两片斜板用四边面拼 */
    const th = opt.theta || 0, ca = Math.cos(th), sa = Math.sin(th);
    const ridgeH = h + 0.55;
    const up = 0.24;
    const pA = [u - ca * w / 2, v - sa * w / 2];
    const pB = [u + ca * w / 2, v + sa * w / 2];
    const e0 = [pA[0] - sa * d / 2, pA[1] + ca * d / 2];
    const e1 = [pA[0] + sa * d / 2, pA[1] - ca * d / 2];
    const e2 = [pB[0] + sa * d / 2, pB[1] - ca * d / 2];
    const e3 = [pB[0] - sa * d / 2, pB[1] + ca * d / 2];
    const ridgeA = [pA[0], pA[1]], ridgeB = [pB[0], pB[1]];
    const roof = C(opt.roof || PAL.redB);
    quad(batch.detail.solid, [WX(e0[0], e0[1]), h, WZ(e0[0], e0[1])], [WX(e1[0], e1[1]), h, WZ(e1[0], e1[1])],
      [WX(ridgeB[0], ridgeB[1]), ridgeH + up, WZ(ridgeB[0], ridgeB[1])], [WX(ridgeA[0], ridgeA[1]), ridgeH + up, WZ(ridgeA[0], ridgeA[1])], roof);
    quad(batch.detail.solid, [WX(e2[0], e2[1]), h, WZ(e2[0], e2[1])], [WX(e3[0], e3[1]), h, WZ(e3[0], e3[1])],
      [WX(ridgeA[0], ridgeA[1]), ridgeH + up, WZ(ridgeA[0], ridgeA[1])], [WX(ridgeB[0], ridgeB[1]), ridgeH + up, WZ(ridgeB[0], ridgeB[1])], shade(roof, 1.05));
    /* 山墙三角 */
    rotBoxL(u, v, w * 0.98, d * 0.98, h, 0.06, th, C(opt.col || PAL.wood));
    /* 门 */
    const f = [u + sa * (d / 2 + 0.02), v - ca * (d / 2 + 0.02)];
    rotBoxL(f[0], f[1], 0.72, 0.06, 0.02, h * 0.72, th, C(PAL.wood));
    rotBoxL(f[0], f[1], 0.16, 0.02, h * 0.36, 0.1, th, C(PAL.metalB));
    /* 窗 */
    const wx2 = u - sa * (d / 2 + 0.03), wz2 = v + ca * (d / 2 + 0.03);
    rotBoxL(wx2, wz2, 0.6, 0.04, h * 0.36, 0.5, th, C(PAL.paveD));
    rotBoxL(wx2, wz2, 0.5, 0.02, h * 0.4, 0.38, th, C(PAL.glowCool), batch.detail.glow);
  }

  /* 垃圾桶 / 水桶 / 木箱 */
  function binAt(u, v, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 0.5)) return;
    if (!fits(u,v,.66,.66,1.04)||!roomFor(WX(u,v),WZ(u,v),.35,'bin'))return;
    const c = C(opt.col || PAL.metalB);
    const owner=CITYPARTS.current();
    if(owner?.type==='bin')owner.sourceKind='trash';
    const rim=shade(c,.58);
    cylL(u,v,.29,0,.07,rim,null,12);
    cylL(u,v,.27,.07,.62,c,null,12);
    cylL(u,v,.28,.69,.14,shade(c,.22),null,12);
    for(const side of [-1,1])bxC(u+side*.25,v,.05,.12,.69,.14,c);
    cylL(u,v,.31,.83,.07,rim,null,12);
    bxC(u,v,.17,.06,.90,.045,c);
    for(const side of [-1,1])bxC(u,v+side*.27,.15,.018,.42,.12,C(PAL.white));
  }
  function barrelAt(u, v, opt) {
    opt = opt || {};
    if(!fits(u,v,.76,.76,.84)||!roomFor(WX(u,v),WZ(u,v),.37,'barrel'))return;
    const owner=CITYPARTS.current();
    if(owner?.type==='barrel')owner.type=opt.water?'waterBarrel':'woodTub';
    const c = C(opt.col || PAL.woodB);
    cylL(u, v, 0.34, 0, 0.78, c, null, 8);
    cylL(u, v, 0.37, 0.18, 0.07, C(PAL.metalD), null, 8);
    cylL(u, v, 0.37, 0.58, 0.07, C(PAL.metalD), null, 8);
    cylL(u, v, 0.3, 0.78, 0.04, C(opt.water ? PAL.water : PAL.soilC), null, 8);
  }
  function crateAt(u, v, s, col) {
    if(!fits(u,v,s,s,s*.86)||!roomFor(WX(u,v),WZ(u,v),s*.54,'crate'))return;
    bxC(u, v, s, s, 0, s * 0.8, C(col || PAL.woodL));
    bxC(u, v, s * 0.86, s * 0.86, s * 0.8, s * 0.05, C(PAL.woodB));
  }

  /* 自行车：两轮 + 车架 + 车把（0.5 格级小件） */
  function bikeAt(u, v, theta) {
    if (apronCircle(WX(u, v), WZ(u, v), 0.9)) return;
    if(!fits(u,v,1.66,.45,1.1,theta)||!roomFor(WX(u,v),WZ(u,v),.76,'bike'))return;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a) { return [u + ca * a, v + sa * a]; }
    const dark = C(PAL.metalD);
    const frame = C(PAL.red);
    const wheelR = 0.3;
    for (let s = -1; s <= 1; s += 2) {
      const p = P(s * 0.52);
      vRing(p[0],p[1],ca,sa,wheelR,wheelR-.047,.028,dark);
    }
    /* 车架：斜梁 / 上管 / 座管 */
    rotBoxL(u, v, 1.02, 0.06, 0.42, 0.06, theta, frame);
    const p1 = P(-0.18); rotBoxL(p1[0], p1[1], 0.72, 0.05, 0.6, 0.05, theta + 0.32, frame);
    const p2 = P(0.34); rotBoxL(p2[0], p2[1], 0.5, 0.05, 0.5, 0.42, theta - 0.08, C(PAL.metalB));
    /* 车把 + 鞍座 */
    const ph = P(0.55);
    rotBoxL(ph[0], ph[1], 0.42, 0.04, 0.98, 0.05, theta + Math.PI / 2, C(PAL.metalB));
    const ps = P(-0.32);
    rotBoxL(ps[0], ps[1], 0.26, 0.12, 1.02, 0.07, theta, dark);
    /* 车篮 */
    const pb=P(.6);
    rotBoxL(pb[0],pb[1],.26,.2,.78,.2,theta,C(PAL.woodL));
    return true;
  }
  /* 竖立圆环（车轮）：沿 dir 的垂直平面内、以 across 为法线 */
  function vRing(cu, cv, dirX, dirZ, r0, r1, y, col) {
    const cx = WX(cu, cv), cz = WZ(cu, cv);
    if(batch.plot.t)[dirX,dirZ]=[dirZ,dirX];
    const yc = y + r0;
    const seg = 8;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const p0 = [cx + dirX * Math.cos(a0) * r0, yc + Math.sin(a0) * r0, cz + dirZ * Math.cos(a0) * r0];
      const p1 = [cx + dirX * Math.cos(a1) * r0, yc + Math.sin(a1) * r0, cz + dirZ * Math.cos(a1) * r0];
      const p2 = [cx + dirX * Math.cos(a1) * r1, yc + Math.sin(a1) * r1, cz + dirZ * Math.cos(a1) * r1];
      const p3 = [cx + dirX * Math.cos(a0) * r1, yc + Math.sin(a0) * r1, cz + dirZ * Math.cos(a0) * r1];
      quad(batch.detail.solid, p0, p1, p2, p3, i % 2 ? shade(col, 0.9) : col);
    }
  }
  // 在进入合批绘制器之前保留每个独立物件的身份。
  treeAt=CITYPARTS.wrap('park','tree',treeAt);
  shrubAt=CITYPARTS.wrap('park','shrub',shrubAt);
  flowersAt=CITYPARTS.wrap('park','flowers',flowersAt);
  benchAt=CITYPARTS.wrap('park','bench',benchAt);
  lampAt=CITYPARTS.wrap('park','lamp',lampAt);
  parkLampAt=CITYPARTS.wrap('park','parkLamp',parkLampAt);
  hedgeSeg=CITYPARTS.wrap('park','hedgeSeg',hedgeSeg);
  fenceSeg=CITYPARTS.wrap('park','fenceSeg',fenceSeg);
  chainFence=CITYPARTS.wrap('park','chainFence',chainFence);
  umbrellaAt=CITYPARTS.wrap('park','umbrella',umbrellaAt);
  cafeTableAt=CITYPARTS.wrap('park','cafeTable',cafeTableAt);
  stallAt=CITYPARTS.wrap('park','stall',stallAt);
  stringLights=CITYPARTS.wrap('park','stringLights',stringLights);
  lightPoles=CITYPARTS.wrap('park','lightPoles',lightPoles);
  kioskAt=CITYPARTS.wrap('park','kiosk',kioskAt);
  bedAt=CITYPARTS.wrap('park','bed',bedAt);
  shedAt=CITYPARTS.wrap('park','shed',shedAt);
  binAt=CITYPARTS.wrap('park','bin',binAt);
  barrelAt=CITYPARTS.wrap('park','barrel',barrelAt);
  crateAt=CITYPARTS.wrap('park','crate',crateAt);
  bikeAt=CITYPARTS.wrap('park','bike',bikeAt);
  return {barrelAt, bedAt, benchAt, bikeAt, binAt, cafeTableAt, chainFence, crateAt, fenceSeg, flowersAt,
    hedgeSeg, kioskAt, lampAt, lightPoles, marketService, parkLampAt, shedAt, shrubAt, stallAt,
    treeAt, umbrellaAt, vRing};
}
