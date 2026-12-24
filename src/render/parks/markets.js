function parkMarkets(props,plan,kit,paving,fixtures,gardens,batch){
  const {WX, WZ, Y_PATH, buildingSide, fits, flowerCourts, freeRect, roomFor}=plan;
  const {C, PAL, blob, box, cyl, glowDisc, quad, shade, tri}=kit;
  const {bx, bxC, cylL, lineL, pavingBase, rotBoxL, topL}=paving;
  const {bedAt, benchAt, bikeAt, binAt, cafeTableAt, crateAt, kioskAt, lampAt, lightPoles, marketService,
    parkLampAt, stallAt, treeAt, umbrellaAt}=fixtures;
  const {specPlaza, specPocketPark}=gardens;
  /* ---------------- 集市 / 夜市 / 临时集市 ---------------- */
  // 骑楼街市在一个地块内排档。建模、货架库存、碰撞和破坏共用同一 owner。
  const produce={
    vegetables:{label:'时蔬档',loot:['chili','rice','glow'],stock:3,noise:6},
    flowers:{label:'花草菌菇档',loot:['glow','coffee'],stock:2,noise:4},
    dimsum:{label:'蒸笼点心档',loot:['rice','fish','chili'],stock:3,noise:8},
    drinks:{label:'街角咖啡档',loot:['coffee','milk'],stock:2,noise:5}
  };
  // 每个货筐只登记一次接触体，盘内的小件跟随柜台合批并一起损毁。
  function counterGoods(u,v,w,sign,goods,seed){
    const wood=C(PAL.woodL),steel=C(PAL.metalB),cream=C('#f7e3bd');
    const boxAt=(a,b,width,depth,y,h,col)=>bxC(u+a,v+sign*b,width,depth,y,h,col);
    const cup=(a,b,r0,r1,y,h,col)=>cyl(batch.detail.solid,WX(u+a,v+sign*b),WZ(u+a,v+sign*b),r0,r1,y,h,col,7);
    function bud(a,b,y,r,h,color){
      const x=WX(u+a,v+sign*b),z=WZ(u+a,v+sign*b);
      const ring=[[x-r,y,z],[x,y,z+r],[x+r,y,z],[x,y,z-r]];
      const top=[x,y+h,z],bottom=[x,y-h*.65,z];
      for(let n=0;n<4;n++){
        const i=ring[n],j=ring[(n+1)%4];
        tri(batch.detail.solid,i,j,top,color);
        tri(batch.detail.solid,j,i,bottom,shade(color,.78));
      }
    }
    const shelf=.91;
    if(goods==='vegetables'){
      const greens=[C(PAL.leafB),C(PAL.leafWarm),C('#96b957')];
      for(let i=-1;i<=1;i++){
        const a=i*w*.29;
        boxAt(a,0,w*.26,.65,shelf,.145,i?wood:C(PAL.wood));
        const col=i<0?C('#bc4730'):i>0?C(PAL.orange):greens[seed%3];
        for(let n=0;n<6;n++){
          const offset=(n%3-1)*w*.075;
          bud(a+offset,n<3?-.122:.107,1.1,.106,i ? .092 : .16,n%2?col:shade(col,1.18));
        }
      }
    }else if(goods==='flowers'){
      const petals=[C('#efa8b4'),C('#ffc54e'),C('#c09cdd'),cream];
      for(let i=-1;i<=1;i++){
        const a=w*i*.285;
        cup(a,-.06,.135,.186,shelf,.31,i?steel:C(PAL.woodL));
        for(let k=0;k<4;k++){
          const angle=k*Math.PI/2+seed*.43,dx=.135*Math.cos(angle),dz=.135*Math.sin(angle);
          const x=WX(u+a+dx,v+sign*(dz-.06)),z=WZ(u+a+dx,v+sign*(dz-.06));
          const y=1.47+(k%2)*.094;
          tri(batch.detail.solid,[WX(u+a,v),1.16,WZ(u+a,v)],[x-.042,y,z-.014],[x+.042,y,z+.014],C(PAL.leafC));
          bud(a+dx,dz-.06,y,.121,.093,petals[(seed+i+5)%4]);
        }
      }
      boxAt(0,.281,w*.76,.182,shelf,.098,wood);
      for(let k=-2;k<=2;k++)bud(k*w*.145,.275,1.055,.087,.07,C(PAL.glowLime));
    }else if(goods==='dimsum'){
      for(let i=-1;i<=1;i++){
        const a=i*w*.286,levels=i===0?2:1;
        for(let k=0;k<levels;k++)cup(a,-.025,.255,.27,shelf+k*.15,.15,k?wood:C('#ba8346'));
        const y=shelf+.15*levels;
        if(i<0)cup(a,-.025,.28,.09,y,.085,wood);
        else for(const side of [-1,1])for(const j of [-1,1])bud(a+.097*j,-.025+side*.092,y+.043,.1,.084,cream);
      }
    }else{
      boxAt(-w*.235,-.02,.6,.47,shelf,.43,C(PAL.metalD));
      boxAt(-w*.235,.218,.52,.02,shelf+.13,.258,steel);
      cup(-w*.235,-.05,.098,.18,1.34,.208,C(PAL.woodB));
      for(let i=0;i<2;i++){
        cup(w*.108+i*.32,-.126,.13,.133,shelf,.42,steel);
        cup(w*.108+i*.32,-.126,.14,.094,1.33,.07,C(PAL.metalD));
      }
      for(let i=0;i<4;i++)cup(i*.146-.06,.24,.047,.066,shelf,.122,cream);
    }
    // 桌沿小价签，各自朝向客流。
    const a=w*.31;
    boxAt(a,.386,.248,.032,shelf,.161,C('#213a36'));
    boxAt(a,.404,.147,.008,1.005,.022,cream);
  }

  function arcadeCounter(u,v,w,d,sign,goods,seed,canopy,night){
    const x=WX(u,v),z=WZ(u,v),reach=d*.5+.52;
    if(!fits(u,v,w+.12,d+.12,canopy?2.82:1.68)||
       !fits(u,v+sign*reach,.74,.74,1.4)||
       props.roomFor(WX(u,v+sign*reach),WZ(u,v+sign*reach),.34)===false||
       !roomFor(x,z,w*.482,'stall'))return false;
    CITYPARTS.group('foodStall',()=>{
      const paint=C(goods==='flowers'?'#76516e':goods==='drinks'?'#386c76':
        goods==='dimsum'?'#a04132':'#377565');
      const trim=C('#eee0bc'),post=C(PAL.metalD);
      const hw=w*.5,hd=d*.5;
      const p=(a,b,y)=>[WX(u+a,v+b*sign),y,WZ(u+a,v+b*sign)];
      // 收进摊架内的木柜台，木包角和镀锌台边。
      bxC(u,v,w-.17,.72,0,.844,C(PAL.woodB));
      bxC(u,v,w-.094,.842,.844,.066,C(PAL.woodL));
      bxC(u,v+.367*sign,w-.31,.024,.146,.575,paint);
      for(const side of [-1,1])bxC(u+side*(hw-.119),v+sign*.37,.064,.043,.046,.783,C(PAL.woodL));
      if(canopy){
        const back=2.674,front=2.381;
        for(const side of [-1,1]){
          const a=side*(hw-.064);
          for(const b of [-1,1])bxC(u+a,v+sign*b*(hd-.071),.066,.066,0,b<0?back:front,post);
        }
        const stripes=Math.max(5,2*Math.floor(w/.8)+1);
        for(let i=0;i<stripes;i++){
          const a=-hw+i*w/stripes,b=a+w/stripes;
          const col=i%2?trim:paint;
          quad(batch.detail.solid,p(a,-hd,back),p(b,-hd,back),p(b,hd,front),p(a,hd,front),col);
          quad(batch.detail.solid,p(a,hd,front),p(b,hd,front),p(b,hd,front-.16),p(a,hd,front-.16),shade(col,.91));
        }
        bxC(u,v-sign*(hd-.069),w-.07,.058,back-.07,.065,post);
        bxC(u,v+sign*(hd-.069),w-.07,.058,front-.061,.068,post);
        if(night){
          // 灯笼悬于前横梁内侧，过道头顶净空与通行宽度不变。
          const a=u+(seed%2?1:-1)*(hw-.325),b=v+sign*(hd-.069);
          bxC(a,b,.027,.027,2.116,.216,post);
          cylL(a,b,.131,1.91,.227,C(PAL.glowWarm),batch.detail.glow,7);
          cylL(a,b,.081,1.869,.046,paint,null,6);
          glowDisc(batch.detail.add,x,z,1.36,.112,[.48,.24,.082],6);
        }
      }
      counterGoods(u,v,w,sign,goods,seed);
      marketService(u,v,sign<0?Math.PI:0,w,d,reach,produce[goods]);
    },'park');
    return true;
  }

  function arcadeLot(f){
    const {L,S,entry}=batch.plot,kind=f.kind,seed=f.seed>>>0;
    const flowerSquare=flowerCourts.has(f);
    // 街角花园和广场从市集同一个实测步道口入场。围栏也用此掩码开门。
    if(entry&&(kind==='plaza'||kind==='pocketpark')){
      const mask=(batch.plot.blocked??=new Uint8Array(batch.plot.w*batch.plot.h));
      for(let v=0;v<S;v++)for(let u=0;u<L;u++){
        const inLane=entry.side?
          Math.abs(u+.5-entry.u)<1.5&&(v+.5-S*.5)*Math.sign(entry.v)>=-1:
          Math.abs(v+.5-entry.v)<1.5&&(u+.5-L*.5)*Math.sign(entry.u)>=-1;
        if(inLane)mask[(WZ(u,v)-batch.plot.z0)*batch.plot.w+WX(u,v)-batch.plot.x0]=1;
      }
    }
    // 狭窄退线是檐下穿行带。露天摊档只在专用地块或一部分大广场内出现。
    const pathOnly=f.over||f.under||S<5;
    if(!pathOnly&&kind==='pocketpark'){specPocketPark();return;}
    if(!pathOnly&&kind==='plaza'&&!flowerSquare){specPlaza();return;}
    if(!pathOnly&&kind==='newsstands'){specNewsstands();return;}
    const night=kind==='nightmarket',cafe=kind==='cafe';
    pavingBase(night?PAL.paveC:PAL.paveWarm,night?PAL.paveA:PAL.paveB,{border:false});
    // 纵向两道嵌砖兼排水缝，按可用地块裁切，门前台阶仍由道路模块绘制。
    for(const side of [-1,1]){
      const v=S*.5+side*Math.min(S*.34,1.29);
      for(let u=.27;u<L-.32;u+=2){
        const end=Math.min(L-.27,u+1.952);
        if(!batch.plot.noPave||freeRect(u,v-.065,end,v+.065,batch.plot.noPave))topL(u,v-.065,end,v+.065,Y_PATH,C(PAL.paveD));
      }
    }
    if(pathOnly)return;

    const flowers=flowerSquare||kind==='tempmarket'&&seed%3===1;
    const stock=flowers?['flowers','flowers','drinks']:
      night?['dimsum','drinks','dimsum','vegetables']:
      ['vegetables','vegetables','flowers','dimsum','drinks'];
    // 顺着地块长边开档。每组短排之间留 3.2 米横巷，大场地采用背靠背双排，
    // 整条摊带在落地前就按实际禁区择边，比在空洞里逐个硬塞更整齐。
    const paired=S>=8&&!flowerSquare;
    const deep=paired&&S>=17&&!cafe&&kind!=='tempmarket';
    const d=cafe?1.94:Math.min(2.08,paired?(S-4.36)/2:S-3.66);
    const edge=L>=9?1.12:entry&&!entry.side?1.51:.58;
    const split=L>=10.2;
    const cross=entry?.side?entry.u:L/2;
    const bays=split?[[edge,cross-1.6],[cross+1.6,L-edge]]:[[edge,L-edge]];
    const slots=[];
    for(const [a,b] of bays){
      const n=Math.min(3,Math.max(1,Math.floor((b-a+.34)/2.61)));
      const pitch=(b-a)/n,w=Math.min(2.88,pitch-(n===1 ? .04 : .38));
      if(w<2.1)continue;
      for(let i=0;i<n;i++)slots.push({u:a+(i+.5)*pitch,w});
    }
    function score(sign,v){
      let count=0;
      const service=v+sign*(d*.5+.52);
      for(const {u,w} of slots){
        if(fits(u,v,w+.12,d+.12,2.82)&&fits(u,service,.74,.74,1.4))count++;
      }
      return count;
    }
    const rows=[];
    function outer(sign){
      const near=d/2+.62,far=paired?S/2-1.5-d/2:S-3-d/2;
      const choices=[near];
      if(!deep&&far-near>.2)choices.push((near+Math.min(far,near+2.56))/2,Math.min(far,near+2.56));
      let best=null;
      for(const offset of choices){
        const v=sign>0?offset:S-offset;
        const count=score(sign,v);
        if(!best||count>best.count)best={sign,v,count};
      }
      return best;
    }
    const a=outer(1),b=outer(-1);
    if(paired&&!deep&&!a.count&&!b.count){
      // 两条长边均有檐廊时只设一排，仍有至少三米可通行。
      const sign=entry?.side&&entry.v<0?-1:1;
      let best=null;
      for(let offset=1.1+d/2;offset<=S-3-d/2;offset+=.5){
        const v=sign===1?offset:S-offset,count=score(sign,v);
        if(!best||count>best.count)best={v,sign,count};
      }
      if(best)rows.push(best);
    }else if(paired)rows.push(a,b);
    else if(entry?.side)rows.push(entry.v<0?b:a);
    else rows.push(a.count>b.count||a.count===b.count&&seed%2===0?a:b);
    if(deep){
      rows.push({v:S/2-.48-d*.5,sign:-1},{v:S/2+.48+d*.5,sign:1});
    }
    let opened=0;
    for(let j=0;j<rows.length;j++){
      const {sign,v}=rows[j];
      for(let i=0;i<slots.length;i++){
        const {u,w}=slots[i],n=seed+j*7+i;
        if(cafe){
          const av=v+sign*1.07;
          if(!fits(u,av,.76,.76,1.25))continue;
          if(cafeTableAt(u,v,{r:.44,col:PAL.woodL,shade:n%2===0}))opened++;
        }else{
          const goods=stock[n%stock.length];
          const covered=night||(!deep||j<2)&&n%(kind==='tempmarket'?2:5)!==0;
          if(arcadeCounter(u,v,w,d,sign,goods,n,covered,night))opened++;
        }
      }
    }
    if(!opened){
      if(S>6&&L>=8)benchAt(L*.24,entry?.v<0?S-1.14:1.14,entry?.v<0?Math.PI:0);
      return;
    }
    // 花市只占广场一侧，对面留出成排坐凳和遮荫。夜市主巷不再架落地灯柱。
    if(flowerSquare){
      const v=rows[0].sign>0?S-1.75:1.75,th=rows[0].sign>0?Math.PI:0;
      for(const u of [2,L-2])treeAt(u,v,.95,0);
      for(const u of [L*.30,L*.70])benchAt(u,v,th,{len:1.74});
    }
  }

  function marketSite(kind) {
    const L = batch.plot.L, S = batch.plot.S;
    const night = kind === 'nightmarket';
    const temp = kind === 'tempmarket';
    pavingBase(night ? PAL.paveC : PAL.paveWarm, night ? PAL.paveA : PAL.paveB, { border: true, edge: PAL.paveD });
    // 留一条纵向穿越带，售卖面朝向净宽至少 1.6 米的主通道。
    const sd=Math.min(2.12,S-.77),sw=Math.min(2.84,Math.max(1.54,L*.29));
    if(sd<1.1||sw+.28>L){
      if(L>=1.8)benchAt(L/2,S/2,0,{len:1.44});
      return;
    }
    const rows=S>=2*sd+3.08?2:1;
    const aisle=L>=8.8?1.88:0,gap=.52;
    const per=Math.max(1,Math.min(night?6:5,Math.floor((L-.68-aisle+gap)/(sw+gap))));
    const divide=per>1?Math.floor(per/2):per;
    const totalW=per*sw+(per-1)*gap+(per>1?aisle:0);
    const uStart=(L-totalW)/2+sw/2;
    const palettes = night
      ? [[PAL.red, PAL.glowWarm], [PAL.purple, PAL.yellow], [PAL.teal, PAL.white], [PAL.orange, PAL.red]]
      : [[PAL.red, PAL.white], [PAL.orange, PAL.white], [PAL.teal, PAL.white], [PAL.blue, PAL.white]];
    for (let r = 0; r < rows; r++) {
      const v=r===0?Math.min(.68,(S-sd)*.4)+sd*.5:S-.68-sd*.5;
      for (let i = 0; i < per; i++) {
        const u=uStart+i*(sw+gap)+(i>=divide?aisle:0);
        if(!fits(u,v,sw+.14,sd+.14,2.36))continue;
        const pal=batch.plot.shore?[i%2?PAL.blueD:PAL.teal,PAL.paveLight]:
          !i&&!night?[batch.plot.accent,PAL.white]:palettes[(i+r*2)%palettes.length];
        const theta = r % 2 ? Math.PI : 0;
        if (temp && (i + r) % 3 === 2) {
          /* 空摊架：只有柱子和棚 */
          for (let k = -1; k <= 1; k += 2) for (let m = -1; m <= 1; m += 2) {
            bxC(u + k * sw / 2, v + m * sd / 2, 0.08, 0.08, 0, 2.1, C(PAL.metalD));
          }
          topL(u - sw / 2, v - sd / 2, u + sw / 2, v + sd / 2, 2.16, C(PAL.metalB));
          continue;
        }
        if(!stallAt(u,v,theta,sw,sd,{
          a:pal[0],b:pal[1],crates:night?3:2,light:true
        }))continue;
        if(night&&fits(u,v,sw,sd,3.27)){
          /* 灯串 + 灯笼 + 霓虹条 */
          const ly = 2.95;
          box(batch.detail.glow, WX(u, v) - 0.16, WZ(u, v) - 0.16, WX(u, v) + 0.16, WZ(u, v) + 0.16, ly, 0.3, C(PAL.glowWarm));
          glowDisc(batch.detail.add, WX(u, v), WZ(u, v), 1.8, 0.12, [0.55, 0.34, 0.12], 9);
          bx(u - sw * 0.4, v + sd * 0.4, u + sw * 0.4, v + sd * 0.4 + 0.06, 2.35, 0.12, C(PAL.glowPink), batch.detail.glow);
        }
      }
      /* 过道灯串 */
      if(!r&&L>=5&&S>=4.2){
        const lane=rows===2?S*.5:Math.min(S-.36,v+sd/2+.89);
        lightPoles(.39,lane,L-.39,lane,3.1,Math.min(11,Math.ceil(L/1.75)));
      }
    }
    /* 入口牌坊 */
    if(L>=6&&S>=4.9&&fits(L/2,.26,5.12,.24,3.83)){
      const av=.26;
      bxC(L / 2 - Math.min(2.4, L * 0.28), av, 0.2, 0.2, 0, 3.5, C(PAL.metalD));
      bxC(L / 2 + Math.min(2.4, L * 0.28), av, 0.2, 0.2, 0, 3.5, C(PAL.metalD));
      bx(L / 2 - Math.min(2.4, L * 0.28), av - 0.1, L / 2 + Math.min(2.4, L * 0.28), av + 0.1, 3.4, 0.42,
        night ? C(PAL.glowPink) : C(PAL.woodB), night ? batch.detail.glow : null);
      if (night) {
        glowDisc(batch.detail.add, WX(L / 2, av), WZ(L / 2, av), 3.0, 0.12, [0.7, 0.2, 0.35], 12);
      }
      /* 一串竖排灯笼 */
      for (let i = 0; i < 4; i++) {
        const u = L / 2 - 1.2 + i * 0.8;
        bxC(u, av, 0.14, 0.14, 3.05, 0.06, C(PAL.metalD));
        blob(batch.detail.glow, WX(u, av), WZ(u, av), 2.7, 0.18, 0.34, night ? C(PAL.glowWarm) : C(PAL.glowWarm));
      }
    }
    /* 货箱 / 垃圾桶 / 边角灯 */
    if(L>=4&&S>=4.5&&rows===1){
      if(fits(.85,S-.85,.5,.5,.45))crateAt(.85,S-.85,.5,PAL.woodL);
      binAt(L - 0.8, S - 0.8);
    }
    lampAt(0.7, 0.7, night ? 5.0 : 4.4);
    lampAt(L - 0.7, S - 0.7, night ? 5.0 : 4.4);
    if (night) {
      lampAt(L - 0.7, 0.7, 4.6);
    }
  }

  /* ---------------- 露天咖啡座 ---------------- */
  function specCafe() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveWarm, PAL.paveB, { border: true, edge: PAL.paveD });
    if (L * S <= 9) {
      if(cafeTableAt(L/2,S/2,{r:Math.min(.4,S*.16),oneChair:true}))
        umbrellaAt(L/2,S/2,Math.min(1.1,S*.36),{a:batch.plot.accent,b:PAL.white});
      return;
    }
    const hasBar=L>=8.5&&S>=5.2,area=hasBar?L-3.18:L;
    if(hasBar)kioskAt(L-1.4,S*.5,Math.PI*.5,2.4,1.5,2.48,{col:PAL.woodB,a:batch.plot.accent,b:PAL.white});
    const rows=S>=6.3?2:1;
    const n=Math.max(1,Math.min(4,Math.floor((area-.5)/2.74)));
    const tableR = Math.min(0.46, S * 0.1);
    let k = 0;
    for (let r = 0; r < rows; r++) {
      const v=rows===1?S*.55:(r===0?S*.28:S*.74);
      for(let i=0;i<n;i++){
        const u=(i+.5)*area/n;
        if(!cafeTableAt(u,v,{r:tableR}))continue;
        if (k % 2 === 0) {
          umbrellaAt(u, v, Math.min(1.25, tableR + 0.7),
            {a:k%4===0?batch.plot.accent:PAL.blue,b:PAL.white});
        }
        k++;
      }
    }
    /* 花箱：贴建筑侧或长边 */
    const side = buildingSide();
    const pv = side === 1 ? S - 0.55 : 0.55;
    if(S>=4.1){
      const cnt=Math.max(1,Math.floor(area/3.2));
      for (let i = 0; i < cnt; i++) {
        const u=(i+.5)*area/cnt;
        if(!fits(u,pv,1.22,.52,.85)||!roomFor(WX(u,pv),WZ(u,pv),.61,'planter'))continue;
        bedAt(u,pv,1.22,.52,{h:.42,rows:1,crop:batch.plot.shore?PAL.leafC:PAL.hedgeB});
      }
    }
    /* 小黑板 */
    const cu=.54,cv=S-.56;
    if(L>=3.2&&fits(cu,cv,.79,.61,1.02)&&roomFor(WX(cu,cv),WZ(cu,cv),.46,'menu')){
      rotBoxL(cu, cv, 0.62, 0.05, 0.12, 0.85, 0.12, C(PAL.woodB));
      rotBoxL(cu + 0.04, cv - 0.16, 0.6, 0.04, 0.16, 0.7, -0.18, C(PAL.woodB));
      rotBoxL(cu + 0.05, cv - 0.16, 0.48, 0.02, 0.32, 0.46, -0.18, C(PAL.paveC));
      /* 粉笔字迹 */
      for (let i = 0; i < 3; i++) {
        bx(cu - 0.14, cv - 0.175 - 0.006, cu + 0.12, cv - 0.175 + 0.006, 0.52 + i * 0.1, 0.025, C(PAL.white));
      }
    }
    /* 灯串 + 吧台 */
    if(area>=6&&S>4.6)lightPoles(.33,.32,area-.33,.32,3.12,Math.max(4,Math.floor(area/2.2)));
    lampAt(L - 0.6, 0.6, 3.4, { pool: 1.8 });
  }

  /* ---------------- 报刊亭群 ---------------- */
  function specNewsstands() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveB, PAL.paveA, { border: S >= 3 });
    /* 2×2 / 3×3 的小地块：一个亭子就够，别塞灯柱和报堆 */
    if (L * S <= 9) {
      const kw=Math.min(1.84,L-.48),kd=Math.min(1.36,S-.81),kh=2.42;
      const cols = [PAL.hedgeB, PAL.blueD, PAL.redB, PAL.teal, PAL.woodB];
      const awn = [[PAL.yellow, PAL.white], [PAL.red, PAL.white], [PAL.teal, PAL.white], [PAL.orange, PAL.white]];
      const kc = cols[(((batch.plot.f.seed || 0) >>> 0) % cols.length)], ac = awn[(((batch.plot.f.seed || 0) >>> 3) % awn.length)];
      kioskAt(L/2,S/2-.16,0,kw,kd,kh,{col:kc,a:ac[0],b:ac[1]});
      return;
    }
    const n=Math.max(1,Math.min(3,Math.floor((L-.18)/2.82)));
    const kw = Math.min(1.95, (L - 0.7) / n - 0.25);
    const kd=Math.min(1.45,S-.84);
    const kh = Math.min(2.35, 2.0 + S * 0.06);
    const cols = [PAL.hedgeB, PAL.blueD, PAL.redB, PAL.teal];
    for (let i = 0; i < n; i++) {
      const u=(i+.5)*L/n,v=Math.min(S/2-.16,.61+kd/2);
      if(!kioskAt(u,v,0,kw,kd,kh,{
        col:cols[i%cols.length],a:i%2?PAL.white:batch.plot.accent,b:i%2?PAL.red:PAL.white
      }))continue;
      /* 杂志架：小亭一排，大亭两排 */
      const fv = v + kd / 2 + 0.08;
      const rackRows = (kd >= 1.25 && n <= 2) ? 2 : 1;
      for (let r = 0; r < rackRows; r++) {
        for (let c = 0; c < 3; c++) {
          const uu = u - kw * 0.28 + c * kw * 0.28;
          const cc = C([PAL.red, PAL.yellow, PAL.blue, PAL.teal, PAL.pink, PAL.orange][(r * 3 + c) % 6]);
          rotBoxL(uu, fv, 0.2, 0.04, 0.95 + r * 0.4, 0.26, 0, cc);
        }
      }
      /* 报堆 */
      if (S >= 4) {
        bxC(u - kw * 0.32, v + kd * 0.62, 0.4, 0.3, 0, 0.32, C(PAL.white));
        bxC(u - kw * 0.32, v + kd * 0.62, 0.34, 0.24, 0.32, 0.06, C(PAL.paveC));
      }
      glowDisc(batch.detail.add, WX(u, fv), WZ(u, fv), 1.4, 0.12, [0.7, 0.5, 0.22], 9);
    }
    /* 前场有足够进深时用两端立柱撑住灯串，给报刊架留出取阅面。 */
    if(n>=2&&S>=4){
      const line=Math.min(S-.34,kd+1.7);
      lightPoles(.38,line,L-.38,line,3.1,Math.max(5,n*2));
      if(S-line>1.35)binAt(L-.52,S-.55);
    }else if(S>=3){
      if(L>=3)binAt(L-.5,S-.5);
      lampAt(.55,S-.55,3.6,{pool:1.8});
    }
  }

  /* ---------------- 共享单车站 ---------------- */
  function specBikeshare() {
    const L = batch.plot.L, S = batch.plot.S;
    pavingBase(PAL.paveB, PAL.paveC, { border: S >= 2.4 });
    /* 小车位：两个桩 + 一辆车 */
    if (L * S <= 8) {
      const v0 = S * 0.5;
      for (let i = 0; i < 2; i++) {
        const u = L * (0.3 + i * 0.4);
        if(fits(u,v0-.18,.14,.26,.66))bxC(u,v0-.18,.14,.26,0,.66,C(PAL.metalD));
      }
      bikeAt(L * 0.5, v0 + 0.1, Math.PI / 2);
      return;
    }
    const slots=L-1.34;
    const n = Math.max(2, Math.min(10, Math.floor(slots/.86)));
    const v = S * 0.5;
    const cols = [PAL.red, PAL.blue, PAL.teal, PAL.yellow, PAL.orange];
    for (let i = 0; i < n; i++) {
      const u = .3 + (i + .5) * slots / n;
      if(!fits(u,v-.22,.59,.30,.8))continue;
      /* 车桩 */
      bxC(u-.21,v-.22,.16,.3,0,.72,C(PAL.metalD));
      bxC(u-.21,v-.22,.09,.09,.72,.08,C(PAL.glowCool),batch.detail.glow);
      /* 车 */
      if (n <= 3 || i % 2 === 0) {
        const bike=bikeAt(u,v+.09,Math.PI/2+(i%2 ? .05 : -.05));
        if(bike&&i%3===0){
          /* 车筐：贴着前轮，不是浮空色块 */
          rotBoxL(u,v+.72,.27,.21,.955,.036,Math.PI/2,C(cols[i%cols.length]));
        }
      }
      if (i % 3 === 0) glowDisc(batch.detail.add, WX(u, v), WZ(u, v), 0.8, 0.12, [0.22, 0.45, 0.55], 6);
    }
    /* 白色车位线 */
    for (let i = 0; i <= n; i++) {
      const u = .3 + i * slots / n;
      lineL(u, Math.max(0.5, v - 0.55), u, Math.min(S - 0.3, v + 0.55), 0.06, C(PAL.line));
    }
    /* 终端机 */
    if (L >= 2.2 && fits(L-.35,S-.55,.54,.4,1.33) &&
        roomFor(WX(L-.35,S-.55),WZ(L-.35,S-.55),.32,'terminal')) {
      const tu = L - 0.35, tv = S - 0.55;
      bxC(tu, tv, 0.42, 0.32, 0, 1.25, C(PAL.metalD));
      bxC(tu - 0.22, tv, 0.03, 0.26, 0.85, 0.28, C(PAL.glowCool), batch.detail.glow);
      bxC(tu, tv, 0.5, 0.4, 1.25, 0.08, C(PAL.metalB));
    }
    parkLampAt(0.55, 0.5);
  }
  return {arcadeLot, marketSite, specBikeshare, specCafe, specNewsstands};
}
