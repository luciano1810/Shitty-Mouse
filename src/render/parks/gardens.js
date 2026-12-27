function parkGardens(cityRef,roads,plan,kit,paving,fixtures,batch){
  const {GRID, WX, WZ, Y_PATH, buildingSide, capH, fits, freeRect, roomFor, stationWalk}=plan;
  const {C, PAL, blob, box, cone, glowDisc, mix, quad, ringFlat, shade, top, tri}=kit;
  const {bx, bxC, cylL, dirtBase, discL, grassBase, lineL, paintPath, pavingBase, topL, tread}=paving;
  const {barrelAt, bedAt, flowerBox, benchAt, bikeAt, binAt, fenceSeg, flowersAt, hedgeSeg, kioskAt, lampAt,
    parkLampAt, shedAt, shrubAt, treeAt, cropAt}=fixtures;
  const sprinklerSites=new Set(PlotSurface.sprinklerSites(cityRef));
  // Retain a separate damage and contact record for every line and garment.
  const proxy={contactOnly:true};
  const point=(u,v,y)=>[WX(u,v),y,WZ(u,v)];
  // A cut cord releases just its own pegs and garments. Leave valuation, debris
  // and the original contact shapes to the direct hit. Static removal already
  // saves each separate batch range for the next city reset.
  function hangsFrom(mount,parts){
    if(!mount)return;
    mount.beforeBreak=()=>{
      for(const part of parts)if(part&&!part.broken)CITYPARTS.remove(part);
    };
  }
  const lineHeight=(a,b,y,u)=>y+.014-.082*4*(u-a)*(b-u)/((b-a)**2);
  const line=CITYPARTS.wrap('park','fixture',(a,b,v,y)=>{
    const cord=C(PAL.white),B=batch.detail.solid;
    if(!bx(a,v-.015,b,v+.015,y,.03,cord,proxy))return;
    const p=(u,d,h)=>point(u,v+d,lineHeight(a,b,y,u)+h);
    for(let i=0;i<10;i++){
      const u=a+(b-a)*i/10,t=a+(b-a)*(i+1)/10;
      quad(B,p(u,0,-.009),p(t,0,-.009),p(t,0,.009),p(u,0,.009),cord);
      quad(B,p(u,-.009,0),p(u,.009,0),p(t,.009,0),p(t,-.009,0),cord);
    }
    return CITYPARTS.current();
  });
  const laundry=CITYPARTS.wrap('park','fixture',(a,b,u,v,y,c,id)=>{
    if(!bx(u-.28,v-.02,u+.28,v+.02,y-.62,.6,c,proxy))return;
    const B=batch.detail.solid,shirt=id%3!==1;
    const length=.505+.062*(id%3),drift=.036*Math.sin(7*u+v);
    const cloth=(s,t)=>{
      const x=u+s*(shirt?.208:.266)+drift*t;
      const fold=.027*Math.sin(s*8+id)*(.28+.72*t);
      const drop=length*t+(shirt?.058*Math.max(0,1-Math.abs(s)*2.3)*(1-t):0);
      return point(x,v+fold+t*t*drift,lineHeight(a,b,y,x)-drop+.014*Math.sin(s*6)*t);
    };
    const fabric=(tone,k)=>{
      const color=shade(tone,k);color.finish=SURFACE3.codes.cloth;return color;
    };
    const rows=shirt?[0,.33,.91,1]:[0,.72,.79,.87,.94,1];
    for(let j=1;j<rows.length;j++)for(let i=0;i<8;i++){
      const s=i*.25-1,t=rows[j-1],end=rows[j];
      const stripe=shirt?j===3:j===2||j===4;
      quad(B,cloth(s,t),cloth(s,end),cloth(s+.25,end),cloth(s+.25,t),
        fabric(stripe?C(id%5?PAL.white:PAL.blueD):c,.9+.09*Math.sin(i*2+id)));
    }
    for(const side of [-1,1]){
      if(shirt){
        const x=u+side*.336,h=lineHeight(a,b,y,x);
        quad(B,cloth(side,0),cloth(side,.335),point(x,v+.01,h-.224),
          point(x+.034*side,v,h-.085),fabric(c,.84));
      }
      const x=u+side*.177,h=lineHeight(a,b,y,x);
      quad(B,point(x-.014,v-.015,h-.049),point(x+.014,v-.015,h-.049),
        point(x+.014,v+.012,h+.038),point(x-.014,v+.012,h+.038),C(PAL.woodL));
    }
    return CITYPARTS.current();
  });
  function perimeter(kind, h, gate) {
    const L = batch.plot.L, S = batch.plot.S, e = 0.32;
    const sides = [
      { a: [e, e], b: [L - e, e] },
      { a: [L - e, e], b: [L - e, S - e] },
      { a: [L - e, S - e], b: [e, S - e] },
      { a: [e, S - e], b: [e, e] }
    ];
    for (let s = 0; s < 4; s++) {
      const A = sides[s].a, B = sides[s].b;
      const isGate = gate && (gate.side===s||gate.other===s);
      const fn = kind === 'fence' ? function (p0, p1) { fenceSeg(p0[0], p0[1], p1[0], p1[1], h); }
        : function (p0, p1) { hedgeSeg(p0[0], p0[1], p1[0], p1[1], h, 0.5); };
      if (!isGate) { fn(A, B); continue; }
      const dx=B[0]-A[0],dz=B[1]-A[1],length=Math.hypot(dx,dz)||1;
      if(length<2.05)continue;
      const opening=Math.min(length-.54,(gate.w||1.8)+.22);
      const mid=Math.max(opening*.5+.16,Math.min(length-opening*.5-.16,
        s===gate.side&&gate.at!=null?gate.at:length*.5));
      const p0=[A[0]+dx*(mid-opening/2)/length,A[1]+dz*(mid-opening/2)/length];
      const p1=[A[0]+dx*(mid+opening/2)/length,A[1]+dz*(mid+opening/2)/length];
      fn(A,p0);fn(p1,B);
      for(const p of [p0,p1])if(fits(...p,.22,.22,h+.26)){
        if(batch.plot.f.kind==='playground'){
          CITYPARTS.group('gatePost',()=>{
            const {pad,lathe}=kit.model(...p);
            pad(kit.finish('#2f656a','metal'),0,.374,0,.184,.743,.184,.026);
            lathe(kit.finish('#ffbf51','plastic'),0,0,[[.732,.113],[.792,.113],[.859,.073],[.88,.027]],10);
          },'park');
        }else bxC(...p,.22,.22,0,h+.26,C(PAL.woodB));
      }
    }
  }

  /* 楔形坡。顶面与脚下碰撞共用两端标高，碗池两边分别向外升高。 */
  function rampL(u0, v0, u1, v1, y0, h, axis, col, reverse=false) {
    const H = capH(y0, h);
    if (H <= 0.01||!freeRect(u0,v0,u1,v1,batch.plot.noPave||null)) return;
    const p = [];
    p.push([WX(u0, v0), WZ(u0, v0)]);
    p.push([WX(u1, v0), WZ(u1, v0)]);
    p.push([WX(u1, v1), WZ(u1, v1)]);
    p.push([WX(u0, v1), WZ(u0, v1)]);
    /* 低边 / 高边索引 */
    let lo = axis === 0 ? [0, 3] : [0, 1];
    let hi = axis === 0 ? [1, 2] : [3, 2];
    if(reverse)[lo,hi]=[hi,lo];
    const c = C(col || PAL.concrete);
    const yl = y0, yh = y0 + H;
    const rise=reverse?-H:H;
    (batch.plot.tops??=[]).push({owner:CITYPARTS.current(),u0,v0,u1,v1,y:reverse?yh:yl,
      du:axis===0?rise/(u1-u0):0,dv:axis===1?rise/(v1-v0):0});
    /* 斜面 */
    quad(batch.detail.solid, [p[lo[0]][0], yl, p[lo[0]][1]], [p[hi[0]][0], yh, p[hi[0]][1]],
      [p[hi[1]][0], yh, p[hi[1]][1]], [p[lo[1]][0], yl, p[lo[1]][1]], shade(c, 1.08));
    /* 高边立面 */
    quad(batch.detail.solid, [p[hi[0]][0], 0, p[hi[0]][1]], [p[hi[1]][0], 0, p[hi[1]][1]],
      [p[hi[1]][0], yh, p[hi[1]][1]], [p[hi[0]][0], yh, p[hi[0]][1]], c);
    // 分段坡道的后几段底面也要一直封至地面。
    for(let i=0;i<2;i++){
      const a=p[lo[i]],b=p[hi[i]],side=shade(c,i?.86:.92);
      tri(batch.detail.solid,[a[0],yl,a[1]],[b[0],0,b[1]],[b[0],yh,b[1]],side);
      if(yl>0)tri(batch.detail.solid,[a[0],yl,a[1]],[a[0],0,a[1]],[b[0],0,b[1]],side);
    }
  }

  /* =========================================================
     SPEC：24 类
     ========================================================= */

  // 北岸两条后巷接到站前步道，转接处只铺砖，不放小亭、树池或晾衣架。
  function northWalkPaving(){
    const {f,L,S}=batch.plot, e=f.stationEntry;
    pavingBase(PAL.paveWarm,PAL.paveA,{border:false});
    const joint=C(PAL.paveD);
    for(let u=1;u<L;u+=2){
      if(!batch.plot.noPave||freeRect(u-.03,.17,u+.03,S-.17,batch.plot.noPave))
        lineL(u,.17,u,S-.17,.037,joint,Y_PATH);
    }
    if(!e)return;
    // 过 z=0 后收至三米，接到公共站口。已有路缘、站房开洞和轨床不覆盖。
    const stone=C(PAL.paveA),warm=C(PAL.paveWarm),guide=C('#d8ac63');
    top(batch.detail.mark,e.x+.36,f.y0+.16,e.x+.64,0,Y_PATH+.005,guide);
    for(let z=0;z<=e.y;z++)for(let x=e.x-1;x<=e.x+1;x++){
      if(!cityRef.stationApproachAt(x,z)||!['y','z','c'].includes(GRID[z]?.[x])||
         cityRef.railBedAt(x,z)||roads.pavingYAt(x+.5,z+.5)!=null)continue;
      top(batch.detail.mark,x,z,x+1,z+1,Y_PATH+.002,(x+z)%2?stone:warm);
      stationWalk.add(z*cityRef.COLS+x);
      if(x===e.x)top(batch.detail.mark,x+.36,z,x+.64,z+1,Y_PATH+.005,guide);
    }
  }
  // 西侧合影台。截去二十面体的十二个顶点，得到黑白足球的 12 块五边形和 20 块六边形。
  const footballPlinth=CITYPARTS.wrap('park','fixture',(u,v)=>{
    const brass=C('#c28c45'),dark=C('#133b43'),white=C('#fff4df'),seam=C('#24454b');
    const B=batch.detail.solid,R=1.36,phi=(1+Math.sqrt(5))/2,vertices=[];
    cylL(u,v,1.78,0,.16,C('#bda485'),null,36);
    cylL(u,v,1.56,.16,.36,dark,null,36);
    cylL(u,v,1.59,.52,.072,brass,null,36);
    cylL(u,v,.86,.592,.23,dark,null,24);
    cylL(u,v,.74,.822,.06,brass,null,24);
    cylL(u,v,1.29,.88,2.56,dark,proxy);
    for(const a of [-1,1])for(const b of [-phi,phi])
      vertices.push(new THREE.Vector3(0,a,b),new THREE.Vector3(a,b,0),new THREE.Vector3(b,0,a));
    const tip=(a,b)=>a.clone().multiplyScalar(2).add(b).normalize().multiplyScalar(R);
    function panel(pts,col){
      const n=new THREE.Vector3();
      for(const p of pts)n.add(p);
      n.normalize();
      const x=new THREE.Vector3().crossVectors(n,pts[0]).normalize();
      const y=new THREE.Vector3().crossVectors(n,x);
      const angle=p=>Math.atan2(y.dot(p),x.dot(p));
      pts.sort((a,b)=>angle(a)-angle(b));
      const at=p=>point(u+p.x,v+p.z,2.12+p.y);
      const centre=at(n.multiplyScalar(R));
      const rim=pts.map(p=>at(p.clone().lerp(n,.036)));
      for(let i=0;i<pts.length;i++){
        const j=(i+1)%pts.length;
        tri(B,centre,rim[i],rim[j],col);
        quad(B,at(pts[i]),at(pts[j]),rim[j],rim[i],seam);
      }
    }
    for(const [i,a] of vertices.entries()){
      const neighbours=vertices.filter(b=>a!==b&&a.distanceToSquared(b)<4.01);
      panel(neighbours.map(b=>tip(a,b)),dark);
      for(const b of neighbours)for(const c of neighbours){
        if(vertices.indexOf(b)<=i||vertices.indexOf(c)<=vertices.indexOf(b)||b.distanceToSquared(c)>4.01)continue;
        panel([tip(a,b),tip(b,a),tip(b,c),tip(c,b),tip(c,a),tip(a,c)],white);
      }
    }
  });
  const stadiumBanner=CITYPARTS.wrap('park','fixture',(u,v,side,color)=>{
    const brass=C('#dbab5b'),white=C('#fff2cf'),pole=C('#24505a');
    cylL(u,v,.18,0,.24,pole,null,10);
    cylL(u,v,.052,.24,4.69,pole,null,8);
    cylL(u,v,.07,4.93,.10,brass,null,8);
    bxC(u+.55*side,v,1.22,.064,4.74,.06,brass);
    const p=(t,h)=>point(u+side*(.08+t),v+.068*Math.sin(7*t+.4*h),h);
    for(let i=0;i<8;i++){
      const a=i/8,b=(i+1)/8;
      for(const [h,top,c] of [[2.28,2.45,brass],[2.45,3.13,color],[3.13,3.28,white],
          [3.28,3.46,brass],[3.46,3.61,white],[3.61,4.75,color]])
        quad(batch.detail.solid,p(a,h),p(b,h),p(b,top),p(a,top),c);
    }
  });
  const fanShelter=CITYPARTS.wrap('park','fixture',(u,v)=>{
    const {pad}=kit.model(u,v),frame=C('#21535b'),brass=C('#d8a25f');
    // 梁柱单独登记，棚下和两排立柱之间都可通行。
    for(const s of [-1,1]){
      for(const x of [-3.47,0,3.47]){
        pad(frame,x,1.34,s*1.13,.14,2.68,.14,.018);
        pad(brass,x,.28,s*1.13,.22,.56,.22,.021);
      }
      pad(frame,0,2.62,s*1.13,7.55,.22,.22,.024);
      pad(brass,0,2.7,s*1.25,7.58,.042,.045,.008,false);
    }
    for(let i=-14;i<=14;i++)bxC(u+i*.262,v,.17,2.98,2.72,.14,C(i%3?PAL.woodL:'#ba854c'));
  });
  function stadiumSquare(arcadeCounter){
    const {S,f}=batch.plot;
    const gate=cityRef.getBuilding(f.forecourt).entrance;
    const u=gate.x+.5-f.x0,v=13,team=JinghuForm.squadDoor.x-f.x0;
    const jade=C('#246669'),sand=C('#dfbd83'),ivory=C('#eddcc0'),clay=C('#bf6942');
    pavingBase('#cdbfa9','#d8ccb8',{border:false});
    // 步道沿曲线抬高，外缘会切过整米格。在相邻步道下铺一层齐平石材，
    // 只露出路缘和广场之间的三角缝，不增加占地、碰撞或可布置的街具。
    const edge=kit.finish('#c8b89f','stone');
    for(let z=f.y0-1;z<=f.y1+1;z++)for(let x=f.x0-1;x<=f.x1+1;x++){
      if(GRID[z][x]!=='y'||roads.carriageAt(x+.5,z+.5))continue;
      if(cityRef.fillAt(x+1,z)===f||cityRef.fillAt(x-1,z)===f||
         cityRef.fillAt(x,z+1)===f||cityRef.fillAt(x,z-1)===f)
        top(batch.detail.mark,x,z,x+1,z+1,PlotSurface.grade,edge);
    }
    // 两条到场路径分开，标线在实际路缘处结束。横向净空一直通向公交方向。
    for(const side of [-1,1]){
      const x=u+side*2.16,z=v+side*1.48;
      lineL(x,3,x,S,.24,jade,Y_PATH);
      lineL(x+side*.27,3,x+side*.27,S,.08,clay,Y_PATH);
      lineL(team+side*1.45,1,team+side*1.45,S,.15,clay,Y_PATH);
      lineL(2,z,43,z,.13,sand,Y_PATH+.001);
      lineL(2,z+side*.23,43,z+side*.23,.06,jade,Y_PATH+.001);
    }
    // 中圈分成十二段古铜色镶边，五边形拼花与球衣、檐口同色。
    discL(u,v,5.06,.023,ivory,null,72);
    for(const [r,a,c] of [[4.88,5.06,jade],[4.42,4.48,clay],[2.48,2.59,sand],[2.28,2.35,jade]])
      ringFlatC(u,v,r,a,.025,c,72);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      ringFlat(batch.detail.mark,WX(u,v),WZ(u,v),4.54,4.81,.025,i%3?sand:clay,6,a+.013,a+TAU/12-.013);
    }
    discL(u,v,.89,.025,jade,null,5);
    for(let i=0;i<5;i++){
      const a=i*TAU/5,dx=Math.cos(a),dz=Math.sin(a);
      lineL(u+dx*.79,v+dz*.79,u+dx*1.58,v+dz*1.58,.07,jade,.026);
      discL(u+1.79*dx,v+1.79*dz,.415,.026,i?jade:clay,null,5);
    }
    function tree(x,z,scale=1.14){
      if(fits(x,z,1.8,1.8,.15)&&treeAt(x,z,scale,0)){
        bxC(x,z,1.8,1.8,0,.12,ivory);
        bxC(x,z,1.56,1.56,.12,.03,C(PAL.soilC));
      }
    }
    function bed(x,z,w){
      if(fits(x,z,w,.74,.84)&&roomFor(WX(x,z),WZ(x,z),.62,'planter'))
        flowerBox(x-w/2,z-.37,x+w/2,z+.37,0,.46,.12,.12,Math.ceil(8*w));
    }
    // 西北的斜角收自行车，合影台前留足整队拍照的距离。
    for(const x of [1.62,3.4,5.18,6.96])bikeAt(x,3.05,Math.PI/2);
    const ballX=14.96,ballZ=7.34;
    discL(ballX,ballZ,3.08,.022,ivory,null,60);
    ringFlatC(ballX,ballZ,2.88,3.08,.024,jade,60);
    ringFlatC(ballX,ballZ,2.64,2.72,.024,clay,60);
    if(fits(ballX,ballZ,3.62,3.62,3.52)&&roomFor(WX(ballX,ballZ),WZ(ballX,ballZ),1.78,'sculpture'))
      footballPlinth(ballX,ballZ);
    for(const s of [-1,1]){
      const x=ballX+s*3.19;
      if(fits(x,4.7,.5,.5,5.08))stadiumBanner(x,4.7,-s,s<0?C('#11757d'):C('#b73c32'));
    }
    // 木百叶等候廊，两侧和中间均可穿过。花箱在靠街的一侧。
    const seat={len:2.54,col:PAL.woodL,leg:'#214e4e'};
    if(fits(15.74,17.86,7.6,3,2.9))fanShelter(15.74,17.86);
    for(const x of [14,17.48]){
      benchAt(x,18.35,Math.PI,seat);
      bed(x,19.96,3.04);
    }
    for(const z of [6.42,19.07]){
      tree(5.24,z,1.32);
      benchAt(5.24,z+(z<v?2.4:-2.4),z<v?0:Math.PI,seat);
      tree(20.72,z);
    }
    // 东侧摊位从南面点单。与街市共用货品、取物点和摊架的破坏状态。
    for(const [x,goods,seed] of [[33.6,'dimsum',1],[38,'drinks',2]]){
      topL(x-1.92,5.53,x+1.92,10.35,.021,ivory);
      lineL(x-1.92,10.35,x+1.92,10.35,.14,seed===1?clay:jade,.023);
      arcadeCounter(x,7.49,3.54,1.92,1,goods,seed,true,true);
    }
    for(const [x,z,c] of [[32.25,17.64,'#277276'],[35.83,16.64,'#b34f3b'],[39.4,17.09,'#277276']]){
      discL(x,z,1.56,.022,ivory,null,28);
      if(fixtures.cafeTableAt(x,z,{r:.47,col:PAL.woodL}))
        fixtures.umbrellaAt(x,z,1.38,{a:c,b:'#f9e6c8',y:2.32});
    }
    bed(33.21,20,3.7);bed(37.59,20,3.7);
    tree(30,6.31);tree(42.73,7.3,1.25);
    benchAt(42.73,9.68,0,seat);
    bed(42.73,5.67,2.9);
    for(const [x,z] of [[2.11,9.74],[3.71,19.82],[11.55,9.82],[20.51,4.61],[21,20],
        [30.17,19.54],[30.45,9.46],[40.58,10.18],[45.46,7.2]])lampAt(x,z,4.28);
    for(const [x,z] of [[7.03,5.51],[11.48,19.83],[40.45,8.98],[30.32,16.1]])binAt(x,z);
  }
  function specPlaza(arcadeCounter) {
    if(batch.plot.f.forecourt){stadiumSquare(arcadeCounter);return;}
    if(batch.plot.f.northWalk){northWalkPaving();return;}
    const L = batch.plot.L, S = batch.plot.S;
    const accent = mix(C(PAL.paveWarm), C(batch.plot.accent), 0.28);
    pavingBase(PAL.paveA, PAL.paveB, { border: S >= 3 });
    /* 两条暖色铺装带，让广场从俯瞰有方向感 */
    if (L >= 6 && S >= 5) {
      topL(0.8, S / 2 - 0.55, L - 0.8, S / 2 + 0.55, Y_PATH, accent);
      topL(L / 2 - 0.55, 0.8, L / 2 + 0.55, S - 0.8, Y_PATH, accent);
    }
    /* 中央方形嵌铺 + 环 */
    const cu = L / 2, cv = S / 2;
    const half = Math.min(2.2, L * 0.16, S * 0.2);
    if (half > 0.9) {
      topL(cu - half, cv - half, cu + half, cv + half, Y_PATH, accent);
      topL(cu - half + 0.35, cv - half + 0.35, cu + half - 0.35, cv + half - 0.35, Y_PATH + 0.004, C(PAL.paveC));
      /* 中心树池 / 花池：给广场一个可读的中心 */
      if (S >= 9 && L >= 11 && batch.plot.zone!=='commercial' && batch.plot.zone!=='sail-quay' &&
          fits(cu,cv,2.32,2.32,.4)) {
        cylL(cu, cv, Math.min(1.15, S * 0.16), 0, 0.34, C(PAL.paveLight), null, 12);
        cylL(cu, cv, Math.min(1.0, S * 0.14), 0.34, 0.06, C(PAL.soil), null, 12);
        treeAt(cu, cv, 0.95, 0);
        for (let i = 0; i < 4; i++) {
          const a = i / 4 * TAU + Math.PI / 4;
          shrubAt(cu + Math.cos(a) * 0.78, cv + Math.sin(a) * 0.78, 0.5, PAL.hedgeB);
        }
      }
    }
    /* 树池（四角） */
    const pits = [];
    const hasKiosk=L>=10 && S>=6 && !batch.plot.grove;
    if (L >= 8 && S >= 6) {
      pits.push([1.7,1.7],[L-1.7,1.7]);
      if(L>=10&&S>=8)pits.push([1.7,S-1.7]);
      if(!hasKiosk&&S>=8)pits.push([L-1.7,S-1.7]);
    } else if (S >= 5) {
      pits.push([1.6, S / 2]);
      if (L >= 7) pits.push([L - 1.6, S / 2]);
    }
    for (let i = 0; i < pits.length; i++) {
      const u = pits[i][0], v = pits[i][1];
      if(!fits(u,v,1.68,1.68,.135)||!treeAt(u,v,1.05,i%3===2?1:0))continue;
      bxC(u, v, 1.68, 1.68, 0, 0.1, C(PAL.curb));
      bxC(u, v, 1.34, 1.34, 0.1, 0.035, C(PAL.soilC));
    }
    /* 坐凳（面向中心） */
    if(hasKiosk)kioskAt(L-2.2,S-1.65,Math.PI,2.6,1.6,2.5,
      {col:PAL.hedgeB,a:batch.plot.accent,b:PAL.paveLight});
    if (S >= 5) {
      benchAt(cu - 0.9, cv - 2.0, 0);
      benchAt(cu + 0.9, cv + 2.0, Math.PI);
    } else if (S >= 3.4) {
      benchAt(1.7, cv + 0.8, Math.PI * 0.5);
    }
    /* 灯柱 */
    const lampH = S >= 6 ? 4.5 : 3.6;
    lampAt(0.95, 0.95, lampH);
    lampAt(L - 0.95, 0.95, lampH);
    if (S >= 6) { lampAt(0.95, S - 0.95, lampH); lampAt(L - 0.95, S - 0.95, lampH); }
    if(hasKiosk)binAt(L-1.2,S-3.62);
    /* 花箱 */
    if(S>=7&&L>=8&&fits(cu,1.1,1.3,.6,.85)&&roomFor(WX(cu,1.1),WZ(cu,1.1),.67,'planter')){
      bxC(L / 2, 1.1, 1.3, 0.6, 0, 0.4, C(PAL.woodB));
      flowersAt(L / 2 - 0.55, 0.85, L / 2 + 0.55, 1.35, 5);
    }
  }

  function specSquares() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveB, PAL.paveC, { border: S >= 3 });
    /* 十字轴线 */
    const band = Math.min(1.5, S * 0.22);
    topL(0, S / 2 - band / 2, L, S / 2 + band / 2, Y_PATH, C(PAL.paveLight));
    topL(L / 2 - band / 2, 0, L / 2 + band / 2, S, Y_PATH, C(PAL.paveLight));
    /* 中心圆形花坛 + 旗杆 */
    const cu = L / 2, cv = S / 2;
    const R = Math.min(2.4, S * 0.25, L * 0.2);
    if (R > 0.9) {
      ringFlatC(cu, cv, R * 0.72, R, Y_PATH + 0.004, C(PAL.curb), 20);
      cylL(cu, cv, R * 0.72, 0, 0.46, C(PAL.paveC), null, 16);
      cylL(cu, cv, R * 0.66, 0.46, 0.05, C(PAL.soil), null, 16);
      flowersAt(cu - R * 0.5, cv - R * 0.5, cu + R * 0.5, cv + R * 0.5, Math.round(R * 7));
      shrubAt(cu, cv, R * 0.5, PAL.hedgeB);
      /* 旗杆 */
      const fh = Math.min(7.5, 4.5 + S * 0.5);
      bxC(cu, cv, 0.13, 0.13, 0.45, fh, C(PAL.metalB));
      bxC(cu + 0.62, cv, 1.2, 0.06, 0.45 + fh * 0.82, 0.72, C(PAL.red));
      bxC(cu + 0.62, cv, 1.2, 0.07, 0.45 + fh * 0.82 + 0.3, 0.1, C(PAL.white));
      cone(batch.detail.solid, WX(cu, cv), WZ(cu, cv), 0.12, 0.45 + fh, 0.3, C(PAL.glowWarm), 6);
    }
    /* 行列树 */
    if (S >= 5 && L >= 8) {
      const n = Math.max(2, Math.floor((L - 3) / 3.4));
      for (let i = 0; i < n; i++) {
        const u = 2.4 + i * (L - 4.8) / Math.max(1, n - 1);
        treeAt(u, 1.5, 0.95, 0);
        if (S >= 7) treeAt(u, S - 1.5, 0.95, 0);
      }
    }
    /* 坐凳 + 灯 */
    if (S >= 4.4) {
      const d = Math.min(R + 1.4, S / 2 - 0.9);
      benchAt(cu, cv - d, 0);
      benchAt(cu, cv + d, Math.PI);
      benchAt(cu - d - 0.6, cv, Math.PI / 2);
      benchAt(cu + d + 0.6, cv, -Math.PI / 2);
    } else {
      benchAt(1.5, cv + 0.9, Math.PI * 0.5);
    }
    lampAt(0.9, 0.9, 4.4); lampAt(L - 0.9, S - 0.9, 4.4);
    if (S >= 6) { lampAt(L - 0.9, 0.9, 4.4); lampAt(0.9, S - 0.9, 4.4); }
  }
  /* 以格坐标的圆环（局部） */
  function ringFlatC(cu, cv, r0, r1, y, col, seg) {
    ringFlat(batch.detail.mark, WX(cu, cv), WZ(cu, cv), r0, r1, y, col, seg || 18);
  }

  function specSteps() {
    const L = batch.plot.L, S = batch.plot.S, f = batch.plot.f;
    const tiers = Math.max(2, Math.min(4, (f.meta && f.meta.tiers) || 3));
    const depth = S / tiers;
    const th = 0.3;
    pavingBase(PAL.paveA, PAL.paveC, { border: false });
    if(S<3||batch.plot.noPave){
      // 薄地块和被站口裁开的边角不容纳三级台地，保留贴地的横向石材分缝。
      for(let i=0;i<L;i++)for(let k=0;k<tiers;k++){
        const v=(k+.5)*depth;
        if(freeRect(i,v-.04,i+1,v+.04,batch.plot.noPave||null))
          topL(i,v-.04,i+1,v+.04,Y_PATH,C(PAL.curb));
      }
      if(L>=4)benchAt(L/2,S-.65,Math.PI);
      return;
    }
    const stairW = Math.min(4.2, L * 0.42);
    for (let t = 0; t < tiers; t++) {
      const v0 = t * depth, v1 = (t + 1) * depth;
      const h = (t + 1) * th;
      CITYPARTS.group('terrace',()=>{
        tread(0,v0,L,v1,h,C(t % 2 ? PAL.paveC : PAL.paveB));
        topL(0.06,v0+.06,L-.06,v1-.06,h+.003,C(t % 2 ? PAL.paveB : PAL.paveLight));
        if(t>0)topL(0,v0,L,v0+.06,h+.003,C(PAL.curb));
      },'park');
      /* 台地前缘（踢面亮条） */
      if (t > 0) {
        /* 中间的踏步：把高差分 3 级 */
        const su0 = L / 2 - stairW / 2, su1 = L / 2 + stairW / 2;
        for (let k = 1; k <= 2; k++) {
          const sh = h - th + (th * k) / 3;
          const run=Math.min(.36,depth*.42);
          tread(su0,v0-run*(3-k),su1,v0-run*(2-k),sh,C(PAL.paveLight));
        }
      }
      /* 台地侧边绿篱 */
      if (t >= 1 && S >= 4) {
        hedgeSeg(0.9, v0 + 0.5, 0.9, v1 - 0.35, 0.55, 0.5);
        hedgeSeg(L - 0.9, v0 + 0.5, L - 0.9, v1 - 0.35, 0.55, 0.5);
      }
    }
    /* 顶层：坐凳 + 树 + 灯 */
    const tv = S - depth / 2, ty = tiers * th;
    if (depth >= 2.2) {
      benchAt(L / 2, tv, Math.PI, {base:ty});
      if (L >= 8) {
        treeAt(1.8, tv, 1.0, 0);
        treeAt(L - 1.8, tv, 1.0, 0);
      }
    }
    /* 顶层扶手 */
    if (S >= 5) {
      bxC(L / 2 - stairW / 2 - 0.2, tv + 0.4, 0.08, 0.08, ty, 0.95, C(PAL.metalD));
      bxC(L / 2 + stairW / 2 + 0.2, tv + 0.4, 0.08, 0.08, ty, 0.95, C(PAL.metalD));
      bx(L / 2 - stairW / 2 - 0.24, tv + 0.38, L / 2 + stairW / 2 + 0.24, tv + 0.42, ty + 0.9, 0.07, C(PAL.metalB));
    }
    lampAt(0.9, 0.9, 3.8);
    lampAt(L - 0.9, 0.9, 3.8);
    if (S >= 6) { lampAt(0.9, S - 0.9, 4.2); lampAt(L - 0.9, S - 0.9, 4.2); }
    /* 下层花池 */
    if (S >= 5 && L >= 6) {
      flowerBox(.8,depth+.35,2,depth+1.05,th*2,.36,.1,.08,5);
    }
  }

  function specCourtyard() {
    if(batch.plot.f.northWalk){northWalkPaving();return;}
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveB, PAL.paveC, { border: true, edge: PAL.paveD });
    const side = buildingSide();
    /* 贴建筑一侧绿篱 + 空调外机 */
    const hs = side >= 0 ? side : 0;
    if (hs === 0) hedgeSeg(0.6, 0.5, L - 0.6, 0.5, 0.95, 0.55);
    else if (hs === 1) hedgeSeg(0.6, S - 0.5, L - 0.6, S - 0.5, 0.95, 0.55);
    else if (hs === 2) hedgeSeg(0.5, 0.6, 0.5, S - 0.6, 0.95, 0.55);
    else hedgeSeg(L - 0.5, 0.6, L - 0.5, S - 0.6, 0.95, 0.55);
    if (side >= 0 && S >= 4.4) {
      for (let i = 0; i < 2; i++) {
        const u = L * (0.25 + i * 0.4);
        const v = side === 0 ? 0.9 : side === 1 ? S - 0.9 : 1.1;
        const shell=bx(u-.31,v-.21,u+.31,v+.21,.15,.52,C(PAL.metalB),proxy);
        const grille=bx(u-.25,v-.015,u+.25,v+.015,.2,.3,C(PAL.metalD),proxy);
        if(shell){
          const x=WX(u,v),z=WZ(u,v),sign=side===1?-1:1;
          const yaw=batch.plot.t?sign*Math.PI/2:side===1?Math.PI:0;
          const fittings=batch.fittings??=new FixtureInstances();
          fittings.place(AtelierModels.model('condenser'),x,.41,z,.785,.98,1,yaw,null,shell);
          CITYPARTS.bounds(shell,x,.15,z,batch.plot.t?.42:.62,.52,batch.plot.t?.62:.42);
          hangsFrom(grille,[shell]);
          // Two floor brackets share the original narrow support contact.
          if(grille)CITYPARTS.frame(grille,()=>{
            const steel=C(PAL.metalD);
            for(const s of [-1,1]){
              const r=u+.225*s;
              for(const t of [-1,1]){
                const a=r+t*.023;
                quad(batch.detail.solid,point(a,v-.158,0),point(a,v+.158,0),
                  point(a,v+.158,.14),point(a,v-.158,.14),steel);
                quad(batch.detail.solid,point(r-.023,v+t*.158,0),point(r+.023,v+t*.158,0),
                  point(r+.023,v+t*.158,.14),point(r-.023,v+t*.158,.14),steel);
              }
            }
          });
        }
      }
    }
    /* 晾衣绳：两根杆 + 3 条绳 + 衣物 */
    if (L >= 4.2 && S >= 3.6) {
      const v0 = S * 0.52;
      const uA = 1.1, uB = L - 1.1;
      const support=CITYPARTS.wrap('park','fixture',u=>{
        const pole=bx(u-.06,v0-.06,u+.06,v0+.06,0,2.5,C(PAL.metalD));
        if(!pole||batch.plot.cap<2.395)return;
        for(const s of [-1,1]){
          const end=v0+s*.57,h=2.324-s*.057;
          quad(batch.detail.solid,point(u,v0,2.26),point(u,end,h-.057),
            point(u,end,h+.027),point(u,v0,2.344),C(PAL.metalB));
        }
        return pole;
      });
      const left=support(uA),right=support(uB),cords=[];
      for (let k = 0; left&&right&&k < 3; k++) {
        const vv = v0 - 0.5 + k * 0.5;
        const y = 2.36 - k * 0.05;
        const cord=line(uA,uB,vv,y),clothes=[];
        if(!cord)continue;
        cords.push(cord);
        const n = Math.max(2, Math.floor((uB - uA) / 1.3));
        for (let i = 0; i < n; i++) {
          const u = uA + 0.45 + i * (uB - uA - 0.9) / Math.max(1, n - 1);
          const c = C([PAL.white, PAL.red, PAL.blue, PAL.yellow, PAL.pink][(i + k) % 5]);
          clothes.push(laundry(uA,uB,u,vv,y,c,i+k));
        }
        hangsFrom(cord,clothes);
      }
      hangsFrom(left,cords);hangsFrom(right,cords);
    }
    /* 自行车 */
    if (L >= 3) {
      bikeAt(1.2, S - 1.0, 0.1);
      if (L >= 6) bikeAt(1.9, S - 1.0, 0.05);
    }
    /* 垃圾桶 + 花池 */
    binAt(L - 1.0, 1.0);
    if (S >= 5 && L >= 5) {
      flowerBox(L-1.9,S-1.9,L-.9,S-1.3,0,.36,.1,.1,4);
      treeAt(L * 0.72, S * 0.3, 0.85, 0);
    }
    /* 小凳 */
    if (S >= 3.2 && L >= 4) benchAt(L * 0.35, S - 1.1, Math.PI);
    /* 角落灯 */
    lampAt(L - 0.8, S - 0.8, 3.2, { pool: 1.6 });
  }

  function specSetback() {
    const L = batch.plot.L, S = batch.plot.S;
    grassBase(PAL.grassA);
    const side = buildingSide();
    if (L * S <= 6) {
      if (S >= 2.4) hedgeSeg(0.35, S * 0.5, L - 0.35, S * 0.5, 0.8, 0.5);
      else hedgeSeg(0.35, 0.5, L - 0.35, 0.5, 0.7, 0.45);
      flowersAt(0.4, S * 0.5 - 0.3, L - 0.4, S * 0.5 + 0.3, 3);
      return;
    }
    /* 绿篱贴建筑退线（默认长边） */
    if (side === 2 || side === 3) {
      const u = side === 2 ? 0.45 : L - 0.45;
      hedgeSeg(u, 0.4, u, S - 0.4, 0.95, 0.5);
      if (S >= 2) {
        for (let v = 0.6; v < S - 0.4; v += 1.1) {
          bxC(side === 2 ? 1.1 : L - 1.1, v, 0.35, 0.35, 0.1, 0.14, C(PAL.soil));
          flowersAt(side === 2 ? 0.95 : L - 1.25, v - 0.15, side === 2 ? 1.35 : L - 0.85, v + 0.15, 2,.24);
        }
      }
    } else {
      const v = side === 1 ? S - 0.45 : 0.45;
      hedgeSeg(0.4, v, L - 0.4, v, 0.95, 0.5);
      if (S >= 2.2) {
        const fv = v > S / 2 ? v - 0.9 : v + 0.9;
        flowerBox(.5,fv-.28,L-.5,fv+.28,0,.18,.2,.08,Math.max(3,Math.floor(L*1.4)));
      }
    }
    /* 小树 */
    if (L >= 5.5) {
      const n = Math.max(1, Math.floor((L - 1) / 3.6));
      for (let i = 0; i < n; i++) {
        const u = 1.2 + i * (L - 2.4) / Math.max(1, n - 1);
        treeAt(u, side === 1 ? S - 1.05 : 1.05, 0.72, 0);
      }
    } else if (S >= 2.4) {
      treeAt(L * 0.5, S * 0.5, 0.62, 0);
    }
    /* 矮栏（沿外侧） */
    if (!batch.plot.f.northQuay && S >= 3.2 && L >= 3) {
      fenceSeg(0.35, S - 0.3, L - 0.35, S - 0.3, 0.85);
    }
    /* 角落垃圾桶 / 自行车 */
    if (L >= 4 && S >= 2.4) {
      if (batch.random() > 0.5) binAt(L - 0.8, 0.8);
      else bikeAt(L - 1.0, 0.9, 0.2);
    }
    /* 建筑脚下的壁灯：小冷光片 */
    if (side >= 0) {
      const u = L * 0.5, v = side === 0 ? 0.15 : side === 1 ? S - 0.15 : side === 2 ? 0.15 : S - 0.15;
      const y = 2.0;
      if (side < 2) {
        box(batch.detail.glow, WX(u, v) - 0.18, WZ(u, v) - 0.05, WX(u, v) + 0.18, WZ(u, v) + 0.05, y, 0.12, C(PAL.glowWarm));
        glowDisc(batch.detail.add, WX(u, v), WZ(u, v), 1.3, 0.12, [0.55, 0.4, 0.18], 7);
      }
    }
  }

  function specPocketPark() {
    const L = batch.plot.L, S = batch.plot.S;
    grassBase(PAL.grassA);
    const inset = 1.0;
    const lo = inset, hi = S - inset;
    /* 折线小径：不进直穿，摆 4–5 折 */
    const n = L > 9 ? 5 : 4;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const u = 0.55 + t * (L - 1.1);
      const v = Math.max(0.8, Math.min(S - 0.8, (lo + hi) / 2 + Math.sin(t * Math.PI * 1.9 + 0.7) * (hi - lo) * 0.34));
      pts.push([u, v]);
    }
    pts[0][1]=pts[n-1][1]=S*.5;
    paintPath(pts,Math.min(1.55,S*.45),C(batch.plot.shore?PAL.paveWarm:PAL.gravel),Y_PATH);
    /* 铺装小节点 */
    const node = pts[Math.floor(n / 2)];
    discL(node[0], node[1], 1.35, Y_PATH + 0.004, C(PAL.paveB), null, 14);
    if(batch.plot.entry?.side){
      const u=batch.plot.entry.u,v=batch.plot.entry.v<0 ? .18 : S-.18;
      paintPath([[u,v],[node[0],node[1]]],1.94,C(PAL.gravel),Y_PATH+.002);
    }
    /* 树：避开小径 */
    const placed = [];
    const trees = Math.max(2, Math.min(6, Math.round(L * S / 42)));
    for (let i = 0; i < trees * 4 && placed.length < trees; i++) {
      const u = 1.0 + batch.random() * (L - 2.0), v = 1.0 + batch.random() * (S - 2.0);
      let ok = true;
      for (let k = 0; k < pts.length - 1 && ok; k++) {
        if (distSeg(u, v, pts[k], pts[k + 1]) < 1.15) ok = false;
      }
      for (let k = 0; k < placed.length && ok; k++) {
        if (Math.hypot(u - placed[k][0], v - placed[k][1]) < 2.1) ok = false;
      }
      if (!ok) continue;
      placed.push([u, v]);
      treeAt(u, v, 0.85 + batch.random() * 0.35, batch.random() > 0.72 ? 3 : (batch.random() > 0.8 ? 1 : 0));
    }
    /* 灌木丛 */
    const shrubs = Math.max(2, Math.round(L * S / 34));
    for (let i = 0; i < shrubs; i++) {
      const u = 1.1 + batch.random() * (L - 2.2), v = 1.1 + batch.random() * (S - 2.2);
      let ok = true;
      for (let k = 0; k < pts.length - 1 && ok; k++) if (distSeg(u, v, pts[k], pts[k + 1]) < 0.9) ok = false;
      if (ok) shrubAt(u, v, 0.8 + batch.random() * 0.4, batch.random() > 0.5 ? PAL.hedgeB : PAL.leafC);
    }
    /* 长椅面向节点 */
    if (S >= 3.6) {
      benchAt(node[0], Math.min(S - 1.0, node[1] + 1.55), Math.PI);
      if (L >= 11) benchAt(pts[1][0], Math.max(1.0, pts[1][1] - 1.3), 0);
    } else if (L >= 5) {
      benchAt(L / 2, S - 0.9, Math.PI);
    }
    /* 园灯 + 矮栏 */
    parkLampAt(Math.min(L - 1.0, node[0] + 1.7), Math.max(1.0, node[1] - 0.9));
    if (L >= 10) parkLampAt(2.0, S - 1.2);
    if (!batch.plot.f.northQuay && L >= 5 && S >= 3.4) {
      perimeter('fence',.85,{side:3,other:1,w:1.85});
    }
    /* 入口碎石小广场 */
    if (L >= 6) discL(1.2, pts[0][1], 0.95, Y_PATH + 0.006, C(PAL.paveC), null, 12);
  }
  function distSeg(px, pz, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) return Math.hypot(px - a[0], pz - a[1]);
    let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
  }

  function specCommunityGarden() {
    const L = batch.plot.L, S = batch.plot.S;
    dirtBase();
    /* 主路 + 支路 */
    topL(0.8, S / 2 - 0.55, L - 0.8, S / 2 + 0.55, Y_PATH, C(PAL.paveWarm));
    topL(L / 2 - 0.5, 0.8, L / 2 + 0.5, S - 0.8, Y_PATH + 0.002, C(PAL.paveWarm));
    /* 小棚屋 */
    const shedW = Math.min(2.8, L * 0.28), shedD = Math.min(2.2, S * 0.32);
    const shedU = Math.max(1.5, shedW / 2 + 0.6), shedV = Math.max(1.4, shedD / 2 + 0.6);
    let shedBox = null;
    if (L >= 6 && S >= 4.5) {
      shedAt(shedU, shedV, shedW, shedD, 2.1, { col: PAL.woodB, roof: PAL.redB, theta: 0 });
      shedBox = [shedU - shedW / 2 - 0.3, shedV - shedD / 2 - 0.3, shedU + shedW / 2 + 0.3, shedV + shedD / 2 + 0.3];
    }
    /* 抬升种植槽：网格 */
    const bw = Math.max(1.5, Math.min(3.0, (L - 3) / 2)), bd = 1.25;
    const rows = Math.max(1, Math.min(3, Math.floor((S - 2.0) / 2.3)));
    const cols = Math.max(1, Math.min(4, Math.floor((L - 2.0) / (bw + 0.75))));
    const u0 = 1.1, v0 = 1.1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = u0 + bw / 2 + c * (bw + 0.75);
        const v = v0 + bd / 2 + r * 2.2;
        if (u + bw / 2 > L - 0.7 || v + bd / 2 > S - 0.7) continue;
        if (shedBox && u + bw / 2 > shedBox[0] - 0.3 && u - bw / 2 < shedBox[2] + 0.3 &&
          v + bd / 2 > shedBox[1] - 0.3 && v - bd / 2 < shedBox[3] + 0.3) continue;
        bedAt(u, v, bw, bd, { h: 0.36, rows: 3, crop: (r + c) % 2 ? PAL.leafB : PAL.leafA });
      }
    }
    /* 水桶 + 堆肥箱 */
    barrelAt(L - 1.2, 1.2, { water: true });
    if (S >= 3) barrelAt(L - 1.2, 2.1, {});
    if (L >= 5) {
      bxC(L - 1.5, S - 1.3, 1.1, 1.1, 0, 0.75, C(PAL.woodB));
      bxC(L - 1.5, S - 1.3, 0.95, 0.95, 0.75, 0.08, C(PAL.soilC));
      bxC(L - 1.5, S - 1.3, 0.5, 0.05, 0.15, 0.45, C(PAL.woodL));
    }
    /* 农具架 */
    if (S >= 3.6 && L >= 5) {
      bxC(1.1, S - 1.2, 0.85, 0.18, 0, 1.35, C(PAL.woodB));
      bxC(1.1, S - 1.2, 0.7, 0.1, 1.35, 0.1, C(PAL.woodL));
      for (let i = -1; i <= 1; i++) {
        bxC(1.1 + i * 0.24, S - 1.2, 0.05, 0.05, 0.5, 0.9, C(PAL.metalD));
      }
    }
    /* 矮栏 + 门 */
    if (L >= 4 && S >= 3) perimeter('fence', 0.95, { side: 2, w: 1.6 });
    /* 入口灯 */
    if (L >= 4) parkLampAt(L / 2, S - 0.55);
  }

  function specAllotment() {
    const L = batch.plot.L, S = batch.plot.S;
    const sprinkler=sprinklerSites.has(batch.plot.f);
    const {pw,pd,cols,rows,x:centreX,z:centreZ}=PlotSurface.allotment(batch.plot.f);
    function reserved(u,v){
      if(!sprinkler)return false;
      const dx=WX(u,v)-centreX,dz=WZ(u,v)-centreZ;
      return Math.hypot(dx,dz)<.536||Math.hypot(dx-.649,dz-.337)<.318||
        dx>-.841&&dx<.198&&dz>-.132&&dz<.612;
    }
    dirtBase();
    /* 菜畦行：小地块网格 + 窄路 */
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = 0.95 + pw / 2 + c * (pw + 0.55);
        const v = 0.95 + pd / 2 + r * (pd + 0.55);
        /* 菜畦：薄土台 + 4 行菜 */
        const bed=tread(u-pw/2,v-pd/2,u+pw/2,v+pd/2,.14,C(PAL.soilB));
        if(!bed)continue;
        const stems=[];
        const crop = C([PAL.leafA, PAL.leafB, PAL.leafWarm][(r + c) % 3]);
        const nr = Math.max(2, Math.floor(pd / 0.42));
        for (let k = 0; k < nr; k++) {
          const vv = v - pd / 2 + 0.18 + k * (pd - 0.3) / Math.max(1, nr - 1);
          const nn = Math.max(2, Math.floor(pw / 0.4));
          for (let i = 0; i < nn; i++) {
            const uu = u - pw / 2 + 0.16 + i * (pw - 0.3) / Math.max(1, nn - 1);
            if(!reserved(uu,vv))stems.push(cropAt(uu,vv,.14,.13,crop));
          }
        }
        /* 畦边木桩 + 白线 */
        for(const edge of [u-pw/2,u+pw/2]){
          if(!reserved(edge,v))stems.push(bx(edge-.045,v-.045,edge+.045,v+.045,.14,.35,C(PAL.woodL)));
        }
        hangsFrom(bed,stems);
      }
    }
    /* 稻草人 */
    if (!sprinkler && L >= 5 && S >= 3.4) {
      const su = L * 0.5, sv = S * 0.5;
      bxC(su, sv, 0.1, 0.1, 0, 1.9, C(PAL.woodB));
      bxC(su, sv, 1.35, 0.09, 1.35, 0.09, C(PAL.woodB));
      bxC(su, sv, 0.52, 0.32, 1.05, 0.62, C(PAL.blue));
      cylL(su, sv, 0.24, 1.67, 0.34, C(PAL.sand), null, 8);
      cylL(su, sv, 0.42, 1.95, 0.09, C(PAL.yellow), null, 8);
      cylL(su, sv, 0.2, 2.04, 0.16, C(PAL.yellow), null, 8);
      /* 手臂草束 */
      bxC(su - 0.5, sv, 0.36, 0.14, 1.3, 0.2, C(PAL.leafWarm));
      bxC(su + 0.5, sv, 0.36, 0.14, 1.3, 0.2, C(PAL.leafWarm));
    }
    /* 水桶 + 堆肥 + 工具棚 */
    barrelAt(0.9, S - 1.0, { water: true });
    if (S >= 3) barrelAt(1.6, S - 1.0, {});
    if (L >= 6 && S >= 4) {
      shedAt(L - 1.6, S - 1.4, 1.9, 1.5, 1.8, { col: PAL.woodB, roof: PAL.paveD });
    } else if (L >= 4) {
      bxC(L - 1.0, S - 1.0, 1.0, 0.7, 0, 0.55, C(PAL.woodB));
      bxC(L - 1.0, S - 1.0, 0.9, 0.6, 0.55, 0.06, C(PAL.woodL));
    }
    if (L >= 5 && S >= 4) {
      flowerBox(L*.5-.6,.725,L*.5+.6,1.275,0,.4,.1,.075,4);
    }
    if (L >= 4 && S >= 2.6) perimeter('fence', 0.9, { side: 0, w: 1.5 });
    if (L >= 4) parkLampAt(L - 0.6, 0.6);
  }

  /* ---------------- 迷宫 ---------------- */
  rampL=CITYPARTS.wrap('park','ramp',rampL);
  return {perimeter, rampL, ringFlatC, specAllotment, specCommunityGarden, specCourtyard, specPlaza,
    specPocketPark, specSetback, specSquares, specSteps};
}
