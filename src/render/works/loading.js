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
    s.box(u,v,du,dv,y,.55,col).workPaint=shadeC(col,1);
    /* 配重 + 座椅 + 护顶架 */
    var back = dir === 'u' ? -0.55 : 0;
    s.box(u + (dir === 'u' ? back : 0), v + (dir === 'v' ? back : 0), dir === 'u' ? 0.45 : wid, dir === 'u' ? wid : 0.45, y + 0.1, 0.68, shadeC(col, 0.72));
    const trim={family:'metal',trim:true};
    s.box(u,v,.374,.368,y+.55,.072,C.steel,trim);
    s.box(u,v,.5,.5,y+.62,.125,C.dark);
    s.box(u+(dir==='u'?-.215:0),v+(dir==='v'?-.215:0),dir==='u'?.098:.5,dir==='v'?.098:.5,y+.732,.379,'#313c3e',trim);
    const wheel=axisOpt(s,dir);
    s.cylC(u+(dir==='u'?.381:0),v+(dir==='v'?.381:0),.146,y+.929,.051,C.dark,{...wheel,seg:12});
    s.box(u+(dir==='u'?.435:0),v+(dir==='v'?.435:0),.084,.083,y+.533,.413,C.steel,trim);
    /* 四柱顶棚 */
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
      var pu = u + (dir === 'u' ? a * 0.45 : b * wid * 0.42);
      var pv = v + (dir === 'u' ? b * wid * 0.42 : a * 0.45);
      s.box(pu, pv, 0.055, 0.055, y + 0.6, 1.35, C.steel, { family: 'metal' });
    }
    s.box(u,v,du*.86,dv*.86,y+1.92,.102,C.steel,{family:'metal'});
    // 护顶架工作灯和配重尾部的散热缝。
    const along=dir==='u';
    for(const side of [-1,1]){
      const x=u+(along?.457:side*.324),z=v+(along?side*.324:.457);
      s.box(x,z,along?.13:.168,along?.168:.13,y+1.798,.118,C.dark,trim);
      s.box(x+(along?.068:0),z+(along?0:.068),along?.023:.126,along?.126:.023,
        y+1.818,.076,C.warm2,{family:'glow',flatColor:true});
    }
    for(let j=0;j<4;j++)s.box(u-(along?.951:0),v-(along?0:.951),along?.018:.564,
      along?.564:.018,y+.229+j*.063,.027,C.dark,trim);
    /* 门架 + 货叉（前方 = +u 或 +v） */
    var fu = u + (dir === 'u' ? len / 2 - 0.16 : 0), fv = v + (dir === 'v' ? len / 2 - 0.16 : 0);
    for(const side of [-1,1]){
      const a=fu+(dir==='u'?0:side*.332),b=fv+(dir==='v'?0:side*.332);
      s.box(a,b,.16,.148,y,2.35,C.dark,{family:'metal'});
      s.cyl(a+(dir==='u'?.104:0),b+(dir==='v'?.104:0),.035,y+.08,2.23,C.steelXL,trim);
      s.box(a+(dir==='u'?.152:0),b+(dir==='v'?.152:0),.102,.108,y+.02,.937,C.steelL,trim);
    }
    for(const h of [.06,2.189])s.box(fu,fv,dir==='u'?.15:.772,dir==='v'?.15:.772,y+h,.137,C.steel,trim);
    s.box(fu, fv, dir === 'u' ? 0.1 : wid * 0.74, dir === 'u' ? wid * 0.74 : 0.1, y + 0.9, 0.12, C.steelXL, { family: 'metal' });
    for (var f = -1; f <= 1; f += 2) {
      var ku = u + (dir === 'u' ? len / 2 + 0.42 : f * 0.28);
      var kv = v + (dir === 'v' ? len / 2 + 0.42 : f * 0.28);
      s.box(ku,kv,dir==='u'?.924:.11,dir==='u'?.11:.924,y+.02,.08,C.steelXL,{family:'metal'});
    }
    /* 轮 */
    var wopt = axisOpt(s, dir === 'v' ? 'u' : 'v'); wopt.seg = 12;
    for (var q = -1; q <= 1; q += 2) for (var t = -1; t <= 1; t += 2) {
      var wu = u + (dir === 'u' ? q * 0.55 : t * (wid / 2 - 0.03));
      var wv = v + (dir === 'u' ? t * (wid / 2 - 0.03) : q * 0.55);
      s.cylC(wu,wv,.25,.27,.2,'#14181d',wopt);
      s.cylC(wu,wv,.142,.27,.226,C.steelXL,wopt);
      s.cylC(wu,wv,.083,.27,.254,C.dark,wopt);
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
    const trim={family:'metal',trim:true};
    const pads=s.pad.tops||[];
    const supports=new Map();
    function restOn(pad,part){
      if(!pad)return;
      if(!supports.has(pad)){
        const mounted=[];
        supports.set(pad,mounted);
        pad.beforeBreak=()=>{for(const child of mounted)CITYPARTS.remove(child);};
      }
      supports.get(pad).push(part);
    }
    // 贴合实际裁切后的装卸平台；断开一段月台时只拆除落在该段上的岗门。
    for(const pad of pads)if(Math.abs(pad.v0-vf)<.01){
      const a=Math.max(pad.u0,.4),b=Math.min(pad.u1,L-.4);
      if(b>a)CITYPARTS.frame(pad.owner,()=>hazardBand(s,a,vf-.045,b,vf+.024,.778,.14,true));
    }
    /* 前方路缘（中间留车道口） */
    var eg = Math.min(4.4, Math.max(2.2, L * 0.35));
    s.curb(0.12, 0.12, L / 2 - eg / 2 - 0.1, 0.12);
    s.curb(L / 2 + eg / 2 + 0.1, 0.12, L - 0.12, 0.12);
    s.curb(0.12, 0.12, 0.12, S - 0.2);
    s.curb(L - 0.12, 0.12, L - 0.12, S - 0.2);
    /* 装卸门 */
    var doorN = L >= 16 ? 4 : L >= 11 ? 3 : L >= 6.5 ? 2 : 1;
    var span = L - 1.8;
    var pitch = span / doorN;
    var doorW = Math.min(3.1, Math.max(1.1, pitch - 1.2));
    var doorH = Math.min(3.35, Math.max(2.1, 0.9 + (S - 0.6)));
    if (doorH > 3.5) doorH = 3.5;
    for (var d = 0; d < doorN; d++) {
      var du = 0.9 + (d + 0.5) * pitch;
      const pad=pads.find(p=>du>=p.u0&&du<p.u1&&p.v1>vBack-.15);
      if(!pad)continue;
      const jamb=s.box(du,vBack-.02,doorW+.28,.16,.9,doorH+.24,C.steel,{family:'metal'});
      CITYPARTS.frame(jamb,()=>{
        s.box(du,vBack-.109,doorW,.029,.93,doorH,'#22343b',trim);
        const rows=Math.ceil(doorH/.214),pitch=doorH/rows;
        for(let sl=0;sl<rows;sl++)s.box(du,vBack-.132,doorW-.083,.039,.93+sl*pitch,pitch-.018,
          sl%3?'#44707d':'#4d7881',trim);
        for(const k of [-1,1]){
          s.box(du+k*doorW*.5,vBack-.158,.081,.118,.92,doorH+.061,C.steelXL,trim);
          s.box(du+k*doorW*.217,vBack-.172,.294,.043,1.215,.053,C.dark,trim);
        }
        s.box(du,vBack-.168,doorW-.053,.064,.94,.121,C.steel,trim);
      });
      restOn(pad.owner,jamb);
      for(const sd of [-1,1]){
        const x=du+sd*(doorW*.5+.34),post=s.box(x,vf-.26,.2,.2,.04,1.15,C.yellow);
        CITYPARTS.frame(post,()=>{
          for(const h of [.42,.82])s.box(x,vf-.26,.222,.222,h,.16,'#191c20',trim);
          s.box(x,vf-.26,.31,.31,.038,.091,C.steel,trim);
        });
      }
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
    const roof=s.box(L/2,cv,canW,cDepth,4.18,.16,'#2c4a54');
    CITYPARTS.frame(roof,()=>{
      s.box(L/2,cv,canW+.04,cDepth+.04,4.1,.08,C.dark,trim);
      s.box(L/2,cFront+.06,canW,.14,4.06,.38,'#3d6672',trim);
      if(canW>2.7){
        const w=Math.min(2.06,canW*.54);
        s.box(L/2,cFront-.023,w+.086,.096,4.348-w*.25-.038,w*.5+.076,C.dark,trim);
        s.sign(L/2,cFront-.078,4.348,w,w*.5,'-v',SIGN.loading);
      }
      for(let i=0;i<doorN;i++){
        const x=.9+(i+.5)*pitch,w=Math.min(1.52,doorW*.72);
        s.box(x,vf+.1,w+.08,.21,3.917,.183,C.steel,trim);
        s.box(x,vf+.1,w,.156,3.872,.056,C.coolW,{family:'glow',flatColor:true});
        s.pool(x,vf-.72,2.62,'#bfe0ff','cool');
      }
    });
    const cols=[];
    if(canW>.9){
      const pn=Math.max(canW>4?2:1,Math.round(L/6));
      for(let i=0;i<=pn;i++){
        const x=.45+(L-.9)*i/pn;
        const post=s.box(x,cFront+.14,.14,.14,.04,4.1,C.steel,{family:'metal'});
        cols.push({post,x});
        post.beforeBreak=()=>{
          if(cols.every(c=>c.post===post||c.post.broken))CITYPARTS.remove(roof);
        };
      }
    }
    // 先保留车架和货叉的完整净空。装货点不得与整面立柱或防撞柱同占一格。
    const free=(u,v,w,d)=>s.free(u,v,w,d,.06)&&v+d*.5<=vf-.37&&
      !cols.some(c=>Math.abs(c.x-u)<w*.5+.081&&Math.abs(cFront+.14-v)<d*.5+.081);
    let lift;
    if(L>=5.2&&S>=3.3){
      const fz=Math.max(.99,vf-1.24);
      for(const x of [L*.63,L*.4,L*.72,L*.3])if(free(x,fz,2.98,1.35)){
        forklift(s,x-.421,fz,'u',C.yellow);
        lift={x,z:fz};break;
      }
    }
    const available=(x,z)=>free(x,z,1.35,1.15)&&(!lift||Math.abs(x-lift.x)>2.21||Math.abs(z-lift.z)>1.29);
    const n=L>=10?4:L>=5?2:1;
    for(let i=0;i<n;i++){
      const x=.85+(i+.5)*(L-1.7)/n,z=Math.max(.95,Math.min(vf-1.4,S*.36+(i%2)*.35));
      if(available(x,z))pallet(s,x,z,r()>.5?'u':'v',r,{wrap:i%3===0});
    }
    /* 地面通道线 + 入口箭头 */
    s.flat(L * 0.5, Math.max(0.55, S * 0.14), Math.min(L * 0.8, 8), 0.11, 0.075, C.white);
    if (S >= 6.5) s.flat(L * 0.5, 0.5, 1.5, 0.16, 0.076, C.white);
    /* 入口灯 + 标牌 */
    if (L >= 6) {
      lamp(s, Math.min(L - 0.7, 1.2), Math.max(0.7, vf - 0.7), 4.8, { pool: 3.0 });
      if (L >= 9) signPost(s, L - 0.75, Math.min(1.2, S / 2), 2.9, SIGN.loading, '-v', Math.min(1.9, S - 0.5));
    }
    /* 小件：托盘空堆 + 锥桶 */
    if (L >= 5 && S >= 4) {
      var cu = L - 1.1, cv2 = Math.max(1.0, vf - 1.2);
      if (available(cu,cv2)) pallet(s, cu, cv2, 'u', r, { empty: true });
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
    const frame=s.box(u,v,w+.48,d+.42,h-.08,.12,'#254b60');
    const trim={family:'metal',trim:true};
    CITYPARTS.frame(frame,()=>{
      s.box(u,v,w*.8+.07,.196,h-.142,.067,C.steel,trim);
      s.box(u,v,w*.8,.16,h-.2,.08,C.coolW,{family:'glow',flatColor:true});
    });
    s.pool(u, v - 0.3, 2.9, '#a9d9ff', 'cool');
    /* 玻璃背板 + 侧板 */
    s.box(u, v - d / 2 + 0.14, w - 0.3, 0.05, 0.45, h - 0.65, C.glass, { family: 'glass' });
    for (var rr = -1; rr <= 1; rr += 2) {
      s.box(u + rr * (w / 2 - 0.14), v - d / 2 + 0.14, 0.07, 0.07, 0.22, h, C.steel, { family: 'metal' });
    }
    /* 广告灯箱 */
    var adU = u + (r() > 0.5 ? w * 0.28 : -w * 0.28);
    // 灯箱立脚和线路牌都落在 28 cm 高的站台上。附属件只占母件的绘制段。
    const front=v+d/2-.22;
    const ad=s.box(adU,front,1.15,.1,.55,1.55,C.dark,{family:'metal'});
    CITYPARTS.frame(ad,()=>{
      for(const k of [-1,1]){
        s.box(adU+k*.386,front,.082,.076,.275,.29,C.steel,trim);
        s.box(adU+k*.386,front,.152,.152,.279,.028,C.dark,trim);
        s.box(adU+k*.553,front+.051,.036,.028,.565,1.518,C.steelXL,trim);
      }
      s.sign(adU,front+.059,1.615,1.05,.525,'+v',tileAd==null?SIGN.adCity:tileAd);
      // 保留图集宽高比。底下是分色路网和站点，避免海报被纵向拉长。
      for(let i=0;i<3;i++){
        const y=1.14-.16*i;
        s.box(adU,front+.059,.88,.015,y,.024,[C.yellow,C.green,C.blue][i],trim);
        for(let j=-1;j<=1;j++)s.box(adU+.35*j+.031*i,front+.071,.052,.016,y-.014,.052,C.coolW,trim);
      }
    });
    /* 长椅 */
    bench(s, u, v - d * 0.12, 'u', C.wood);
    /* 站牌小条 */
    var infoU = u - (adU > u ? w * 0.28 : -w * 0.28);
    const info=s.box(infoU,front-.04,1.05,.06,1.58,.86,C.dark,{family:'metal'});
    CITYPARTS.frame(info,()=>{
      s.box(infoU,front,.95,.08,1.65,.72,C.screen,{family:'glow',flatColor:true});
      s.sign(infoU,front+.046,2.01,.914,.457,'+v',SIGN.bus);
      for(const k of [-1,1]){
        s.box(infoU+k*.347,front-.036,.063,.058,.275,1.326,C.steel,trim);
        s.box(infoU+k*.347,front-.036,.127,.126,.279,.031,C.dark,trim);
      }
    });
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
    CITYPARTS.group('signPost',()=>{
    s.box(du - 1.1, dv, 0.14, 0.14, 0.26, 3.0, C.steel, { family: 'metal' });
    s.box(du + 1.1, dv, 0.14, 0.14, 0.26, 3.0, C.steel, { family: 'metal' });
    s.box(du, dv + 0.05, 2.75, 0.18, 2.12, 1.05, C.dark, { family: 'metal' });
    s.box(du, dv - 0.02, 2.5, 0.08, 2.22, 0.86, '#0a3c52', { family: 'glow', flatColor: true });
    for(const side of [-1,1])s.sign(du+side*.608,dv-.092,2.65,1.178,.589,'-v',side<0?SIGN.bus:SIGN.depart);
    },'works');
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
