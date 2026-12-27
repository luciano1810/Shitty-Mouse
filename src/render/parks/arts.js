function parkArts(plan,kit,paving,fixtures,gardens,batch){
  const {WX, WZ, Y_PATH}=plan;
  const {C, PAL, disc, glowDisc, quad, shade}=kit;
  const {bx, bxC, grassBase, lineL, pavingBase, topL}=paving;
  const {benchAt, kioskAt, lampAt, lightPoles}=fixtures;
  const {perimeter}=gardens;
  /* ---------------- 公共艺术 ---------------- */
  function specArt(){
    const {L,S,f}=batch.plot,u=L/2,v=S/2;
    pavingBase(PAL.paveB,PAL.paveA,{border:true,edge:PAL.paveD});
    // 连底座两侧各留一米以上，检查整个绕行区，不在窄地块缩放出迷你路障。
    if(S<4||!plan.fits(u,v,3.8,3.8,2.9)||!plan.roomFor(WX(u,v),WZ(u,v),1.54,'sculpture'))return;
    const form=Math.abs(f.seed)%3;
    const {stamp,solid,pad,lathe,wire}=kit.model(u,v);
    const stone=kit.finish('#a89b85','stone'),slate=kit.finish('#344754','stone');
    const brass=kit.finish('#dfad59','metal'),bronze=kit.finish('#92502f','metal');
    const enamel=['#215071','#15938e','#89cfc0'].map(t=>kit.finish(t,'ceramic'));
    CITYPARTS.group('sculpture',()=>{
      lathe(slate,0,0,[[0,.84],[.062,.84],[.102,.768],[.14,.768]],24);
      lathe(stone,0,0,[[.14,.74],[.178,.768],[.393,.768],[.448,.708]],24);
      lathe(brass,0,0,[[.448,.694],[.468,.694],[.486,.65]],24);
      lathe(slate,0,0,[[.486,.643],[.523,.63]],24);
      solid(0,0,0,1.58,.523,1.58,true);
      for(const side of [-1,1]){
        pad(bronze,0,.28,.759*side,.36,.141,.042,.012,false);
        for(const x of [-.14,.14])wire(brass,.011,[[x,.28,.778*side],[x,.28,.79*side]],6,true);
        for(const y of [.26,.3])pad(brass,0,y,.782*side,y>.28?.191:.132,.012,.009,.003,false);
      }
      // 曲面和碰撞共用横截面，保留各卷叶之间的负空间。镶边仅在近景绘制。
      function blade(rows,col,edge){
        stamp(FORM3.loft('y',rows,12),col);
        wire(brass,.018,rows.map(([y,w,d,x,z])=>[x+edge*w,y,-z]),6,true);
        for(let i=1;i<rows.length;i++){
          const [y,w,d,x,z]=rows[i-1],[Y,W,D,X,Z]=rows[i];
          solid((x+X)/2,y,-(z+Z)/2,w+W+Math.abs(x-X)*.5,Y-y,d+D+Math.abs(z-Z)*.5,false,false);
        }
      }
      if(form===0){
        // 双螺旋从同一铜轴展开，在顶端合拢托住圆珠。
        for(const sign of [-1,1]){
          const rows=[];
          for(let j=0;j<=16;j++){
            const t=j/16,a=t*TAU*.83,flare=Math.sin(Math.PI*t),r=.085+.46*flare;
            rows.push([.51+1.94*t,.082+.097*flare,.072+.067*flare,sign*r*Math.cos(a),sign*r*Math.sin(a)]);
          }
          blade(rows,enamel[sign+1],sign);
        }
        lathe(brass,0,0,[[2.4,.094],[2.45,.156],[2.538,.18],[2.63,.156],[2.694,.09],[2.718,.008]],16);
        solid(0,2.4,0,.32,.32,.32,true);
      }else if(form===1){
        // 天球仪。外环与倾斜内环分别固定在底座及黄铜极轴上。
        lathe(bronze,0,0,[[.523,.29],[.63,.174],[.784,.093]],16);
        solid(0,.523,0,.36,.26,.36,true);
        for(let k=0;k<2;k++){
          const loop=[],r=k?.626:.835;
          for(let j=0;j<=36;j++){
            const a=j*TAU/36,c=r*Math.cos(a),s=r*Math.sin(a);
            loop.push(k?[c*.81,1.56+s,c*.586]:[c,1.56+s,0]);
          }
          wire(k?brass:enamel[0],k?.044:.078,loop,10);
          for(let j=0;j<36;j+=2){
            const [x,y,z]=loop[j+1];
            solid(x,y-.16,z,k?.246:.31,.32,k?.19:.154,false,false);
          }
        }
        wire(brass,.029,[[0,.73,0],[0,2.39,0]]);
        lathe(bronze,0,0,[[1.27,.01],[1.31,.147],[1.415,.251],[1.56,.29],[1.705,.251],[1.81,.147],[1.85,.01]],20);
        lathe(brass,0,0,[[1.536,.3],[1.584,.3]],20,true);
        solid(0,.73,0,.06,1.66,.06,true,false);
        solid(0,1.29,0,.54,.54,.54,true);
      }else{
        // 港湾的三面风帆。前后错开，鼓起的帆腹由收窄的帆脚撑起。
        for(const [i,x,z,h,lean] of [[0,-.16,.32,2.23,-.38],[1,.18,0,1.79,.53],[2,-.12,-.31,1.25,-.57]]){
          const rows=[];
          for(let j=0;j<=10;j++){
            const t=j/10,bow=Math.sin(Math.PI*Math.pow(t,.71));
            rows.push([.505+h*t,.019+.125*(1-t)+.225*bow,.027+.081*bow,
              x+lean*t*.94-Math.sign(lean)*.19*bow,z+.058*bow]);
          }
          blade(rows,enamel[i],Math.sign(lean));
        }
      }
    },'park');
  }

  // 同一份剖面定义踢脚、马赛克带、外挑的压顶、内壁和蓄水深度。
  function specFountain(){
    const {L,S}=batch.plot,cu=L/2,cv=S/2,x=WX(cu,cv),z=WZ(cu,cv);
    pavingBase(PAL.paveB,PAL.paveLight,{border:true,edge:PAL.paveD});
    const R=PlotSurface.fountainRadius(L,S),square=R<.8;
    const outer=square?.618:R,inner=square?.502:R-.354,lip=square?.493:.51,water=square?.46:.36;
    const stone=kit.finish('#d4c6ac','stone'),slate=kit.finish('#526370','stone');
    const joint=kit.finish('#364a55','stone'),gold=kit.finish('#d5a865','metal');
    const tiles=['#247686','#3d9a9b','#2a677c','#65b3ac'].map(t=>kit.finish(t,'ceramic'));
    const {solid,lathe}=kit.model(cu,cv);
    CITYPARTS.group('fountain',owner=>{
      const sides=square?8:Math.max(32,Math.ceil(outer*5)*4);
      const contour=[[outer-.024,0,slate],[outer-.024,.093,stone],[outer-.054,.122,joint],
        [outer-.054,.16,tiles[0]],[outer-.054,lip-.167,gold],[outer-.054,lip-.143,slate],
        [outer,lip-.099,stone],[outer,lip-.026,stone],[outer-.027,lip,stone],
        [inner+.024,lip,stone],[inner,lip-.022,tiles[2]],[inner,water-.077]];
      const row=i=>{
        const a=i*TAU/sides,c=Math.cos(a),s=Math.sin(a),k=square?1/Math.max(Math.abs(c),Math.abs(s)):1;
        return contour.map(([r,y])=>[x+r*c*k,y,z+r*s*k]);
      };
      let prev=row(0);
      for(let i=1;i<=sides;i++){
        const next=row(i);
        for(let j=0;j<contour.length-1;j++){
          const col=j===3?tiles[(i+(i>>2))%4]:j===8?shade(stone,i%2?1:.89):contour[j][2];
          quad(batch.detail.solid,prev[j],prev[j+1],next[j+1],next[j],col);
        }
        if(i%2===0){
          const a=prev[8],b=prev[9],c=next[8],d=next[9];
          const seam=(p,q,t)=>[p[0]+(q[0]-p[0])*t,lip+.002,p[2]+(q[2]-p[2])*t];
          quad(batch.fine(x,z),seam(a,c,0),seam(b,d,0),seam(b,d,.044),seam(a,c,.044),slate);
        }
        prev=next;
      }
      // 水下有浅底，水面只在内壁以内。环状压顶下方不能留下能钻入的空洞。
      solid(0,0,0,2*outer,water,2*outer,!square);
      if(square){
        for(const sign of [-1,1]){
          const a=sign*(outer+inner)*.5,t=outer-inner;
          solid(a,.28,0,t,lip-.28,2*outer);
          solid(0,.28,a,2*inner,lip-.28,t);
        }
        topL(cu-inner,cv-inner,cu+inner,cv+inner,water-.072,C(PAL.waterDeep));
        topL(cu-inner,cv-inner,cu+inner,cv+inner,water,C('#52b6c8'),batch.detail.water);
      }else{
        // 沿切线拼接，轻微搭接消除多边形接缝。水中和池沿分别承接落脚。
        const a=TAU/sides,r=(outer+inner)*.5*Math.cos(a/2);
        for(let i=0;i<sides;i++){
          const t=(i+.5)*a;
          kit.model(cu+Math.cos(t)*r,cv+Math.sin(t)*r,t)
            .solid(0,.29,0,outer-inner,lip-.29,2*outer*Math.sin(a/2)+.006);
        }
        disc(batch.detail.solid,x,z,inner+.003,water-.073,C(PAL.waterDeep),sides);
        disc(batch.detail.water,x,z,inner+.003,water,C('#318d9e'),sides,C('#83dce1'));
      }
      if(!square){
        const k=Math.min(1,(inner-.09)/.62);
        const turn=(col,profile)=>lathe(col,0,0,profile.map(([y,r])=>[y,r*k]),20);
        turn(slate,[[.28,.47],[.48,.47],[.53,.41],[.58,.39],[.61,.34]]);
        turn(stone,[[.59,.38],[.66,.39],[.705,.32],[.8,.223],[1.04,.155],[1.14,.211],[1.2,.22]]);
        turn(gold,[[.71,.317],[.753,.289],[.765,.26]]);
        turn(tiles[0],[[1.09,.197],[1.12,.235],[1.19,.235]]);
        turn(stone,[[1.18,.21],[1.23,.31],[1.34,.503],[1.43,.579],[1.478,.579],[1.5,.557],[1.5,.49],[1.443,.463]]);
        turn(gold,[[1.397,.556],[1.422,.58],[1.439,.581]]);
        disc(batch.detail.water,x,z,.49*k,1.487,C('#7cdde5'),24);
        turn(gold,[[1.44,.13],[1.534,.117],[1.567,.077]]);
        solid(0,.32,0,.94*k,.34,.94*k,true);
        solid(0,.66,0,.47*k,.553,.47*k,true);
        solid(0,1.2,0,1.12*k,.3,1.12*k,true);
      }
      const reach=inner*.8;
      if(!square&&inner>.78){
        for(let i=0;i<8;i++){
          const a=TAU*i/8,px=x+reach*Math.cos(a),pz=z+reach*Math.sin(a);
          for(const [r,start] of [[.084,0],[.15,.36]])
            kit.ringFlat(batch.fine(x,z),px,pz,r-.013,r,water+.006,C('#b1eced'),10,start+a,start+a+5.27);
        }
      }
      batch.jets.push({owner,x,z,y:water,reach:!square&&inner>.78?reach:0,
        nozzle:square?water:1.565,phase:batch.random()*TAU});
    },'park');
    if(square)return;
    // 狭长地块的座椅转到两端，不在池沿里强塞一排长椅。
    for(const s of [-1,1]){
      if(cv>=R+1.24)benchAt(cu,cv+s*(R+.8),s>0?Math.PI:0);
      else if(cu>=R+1.24)benchAt(cu+s*(R+.8),cv,s*Math.PI/2);
    }
    if(Math.hypot(cu-.8,cv-.8)>R+.29){
      lampAt(.8,.8,4.2);
      lampAt(L-.8,S-.8,4.2);
    }
  }

  /* ---------------- 水池 / 泳池 ---------------- */
  function specPool() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveLight, PAL.paveB, { border: true, edge: PAL.paveD });
    const u0 = 1.0, v0 = 1.0, u1 = L - 1.0, v1 = S - 1.0;
    if (u1 - u0 < 1.2 || v1 - v0 < 1.2) {
      topL(0.6, 0.6, L - 0.6, S - 0.6, Y_PATH, C(PAL.water));
      return;
    }
    const cop=.34;
    CITYPARTS.group('pool',()=>{
      const {solid,pad,rail,lathe}=kit.model(0,0);
      topL(u0,v0,u1,v1,Y_PATH+.004,C(PAL.waterDeep));
      // 水面下的浅底接住跳入水中的角色。四条瓷砖带各自收口，不悬在泳道上。
      solid(L/2,0,S/2,u1-u0,.192,v1-v0);
      topL(u0,v0,u1,v1,.2,C('#4cb4c9'),batch.detail.water);
      function edge(a,b,w,d){
        pad(C(PAL.white),a+w/2,.12,b+d/2,w,.24,d,.01);
        const along=w>d,n=Math.ceil(Math.max(w,d)/.42);
        for(let j=0;j<n;j++){
          const x=a+(along?j*w/n:0),z=b+(along?0:j*d/n);
          topL(x+.004,z+.004,x+(along?w/n:w)-.004,z+(along?d:d/n)-.004,
            .244,C(j%2?PAL.teal:PAL.white));
        }
      }
      for(const v of [v0-cop,v1])edge(u0-cop,v,u1-u0+2*cop,cop);
      for(const u of [u0-cop,u1])edge(u,v0,cop,v1-v0);
      const lanes=Math.max(2,Math.floor((v1-v0)/2));
      for(let i=1;i<lanes;i++){
        const v=v0+(v1-v0)*i/lanes;
        lineL(u0+.35,v,u1-.35,v,.12,C(PAL.waterLight),.18);
      }
      const metal=C(PAL.metal);
      for(const x of [u0+.62,u0+1.16]){
        lathe(metal,x,v0-.15,[[.244,.086],[.273,.067]],10);
        rail(metal,.038,[[x,.255,v0-.15],[x,.837,v0-.15],[x,.963,v0-.081],
          [x,1.009,v0+.07],[x,.963,v0+.215],[x,.84,v0+.27],[x,.055,v0+.27]],9);
      }
      for(const h of [.149,.41,.67])pad(metal,u0+.89,h,v0+.27,.543,.049,.095,.009);
    },'park');
    // 扶梯、灯座和花箱留在各自的岸边，不能与瓷砖重叠。
    if(L>=6&&plan.fits(L/2,.355,1.04,.51,.6))
      CITYPARTS.group('planter',()=>{
        kit.model(L/2,.355).pad(C(PAL.woodL),0,.173,0,1.04,.323,.49,.019);
        for(const x of [-.29,0,.29])kit.blob(batch.detail.solid,WX(L/2+x,.355),
          WZ(L/2+x,.355),.302,.195,.27,C(x?PAL.hedgeB:PAL.hedgeTop));
      },'park');
    lampAt(.38,.38,3.8,{cool:true,pool:2.6});
    if(L>=8)lampAt(L-.38,S-.38,3.8,{cool:true,pool:2.6});
  }

  /* ---------------- 露天影院 ---------------- */
  function specOpenCinema() {
    const L = batch.plot.L, S = batch.plot.S;
    grassBase(PAL.grassA);
    /* 银幕：立于短边 */
    const sw = Math.min(S * 0.78, L * 0.55, 6.2);
    const sh = Math.min(3.6, sw * 0.52);
    const su = Math.max(1.2, L * 0.16), sv = S / 2;
    bxC(su - 0.35, sv - sw / 2 - 0.25, 0.22, 0.22, 0, sh + 1.4, C(PAL.metalD));
    bxC(su - 0.35, sv + sw / 2 + 0.25, 0.22, 0.22, 0, sh + 1.4, C(PAL.metalD));
    bx(su - 0.3, sv - sw / 2 - 0.2, su - 0.16, sv + sw / 2 + 0.2, sh + 0.5, 0.16, C(PAL.metalD));
    /* 幕布：白底 + 三色画面（自发光） */
    const face = su + 0.02;
    bx(face, sv - sw / 2, face + 0.08, sv + sw / 2, 0.6, sh, C(PAL.white), batch.detail.glow);
    bx(face + 0.09, sv - sw / 2 + 0.2, face + 0.11, sv + sw / 2 - 0.2, 0.75, sh * 0.3, C(PAL.blueD), batch.detail.glow);
    bx(face + 0.09, sv - sw / 2 + 0.4, face + 0.11, sv + sw / 2 - 0.4, 0.75 + sh * 0.32, sh * 0.26, C(PAL.purple), batch.detail.glow);
    bx(face + 0.09, sv - sw / 2 + 0.8, face + 0.11, sv + sw / 2 - 0.8, 0.75 + sh * 0.6, sh * 0.24, C(PAL.orange), batch.detail.glow);
    /* 银幕光晕 */
    glowDisc(batch.detail.add, WX(face, sv), WZ(face, sv), sh * 1.1, 0.12, [0.4, 0.5, 0.62], 18);
    /* 阶梯座席（长凳排） */
    const rows = Math.max(2, Math.min(5, Math.floor((L - su - 1.8) / 2.0)));
    for (let r = 0; r < rows; r++) {
      const u = su + 2.0 + r * 1.9;
      if (u > L - 0.9) break;
      const len = Math.min(sw * 0.9, S - 1.4);
      benchAt(u, S / 2, Math.PI / 2, { len: len, col: PAL.wood });
      if (r % 2 === 0) glowDisc(batch.detail.add, WX(u, S / 2), WZ(u, S / 2), 1.4, 0.12, [0.3, 0.4, 0.4], 8);
    }
    /* 放映棚 */
    if (L >= 8) {
      const pu = L - 1.4, pv = S / 2;
      bxC(pu, pv, 1.7, 1.7, 0, 2.4, C(PAL.woodB));
      bxC(pu, pv, 1.9, 1.9, 2.4, 0.1, C(PAL.metalD));
      bxC(pu - 0.85, pv, 0.06, 0.3, 1.9, 0.22, C(PAL.glowWarm), batch.detail.glow);
      topL(pu - 0.8, pv - 0.8, pu + 0.8, pv + 0.8, 2.52, C(PAL.paveC));
    }
    /* 零食亭 + 串灯 + 围栏 */
    if (S >= 4.4) {
      kioskAt(1.2, 1.2, 0, 1.9, 1.3, 2.2, { col: PAL.hedgeB, a: PAL.red, b: PAL.white, cool: true });
    }
    lightPoles(1.0, S - 0.6, L - 1.0, S - 0.6, 3.0, Math.min(12, Math.floor(L / 2)));
    if (L >= 5) perimeter('fence', 0.9, { side: 1, w: 2.2 });
  }
  return {specArt, specFountain, specOpenCinema, specPool};
}
