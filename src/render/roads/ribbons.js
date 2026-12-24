function roadRibbons(city,plan,decks,palette,batches,strips){
  const {WHITE, YELLOW, hexRGB}=palette;
  const {addBridgeQuad, addDeckFace}=batches;
  const {gradeNormal}=strips;
  const {lerp}=CityMath;
  const {DECK_T, PAINT_LIFT}=RoadDesign;
  function buildBridgeRibbon(h){
    const s = h.samples;
    const deckHex = h.class === 'highway' ? 0x4a4f58 : (h.class === 'expressway' ? 0x4f545d : (h.kind === 'ramp' ? 0x555a63 : 0x51565f));
    const deckCol = hexRGB(deckHex);
    const concCol = hexRGB(h.kind === 'ramp' ? 0x62666b : 0x666a6f);
    for(const p of s)p.topY=p.y+mergeRaise(h,p);
    for (let i = 0; i < s.length - 1; i++){
      const a = s[i], b = s[i + 1];
      const hwA = a.full / 2, hwB = b.full / 2;
      const La = plan.edgePoint(a, hwA), Ra = plan.edgePoint(a, -hwA);
      const Lb = plan.edgePoint(b, hwB), Rb = plan.edgePoint(b, -hwB);
      const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
      // 分流渐变区的两幅沥青共线，抬高匝道面层几毫米避免远景闪烁。
      // 转接 T1 的三段共用实测标高，侧面不作高度修正。
      const yA=a.topY,yB=b.topY;
      const bank=Math.min(yA,yB)<2.85;
      const baseA=bank ? -.05 : yA-DECK_T,baseB=bank ? -.05 : yB-DECK_T;
      if(bank && Math.max(yA,yB)>=2.85){
        // 路堤末端整幅桥台，封住横断面，朝向第一跨。
        const p=yA>yB?a:b, sign=yA>yB?-1:1, w=p.full/2;
        const c=plan.edgePoint(p,w*sign),d=plan.edgePoint(p,-w*sign);
        const height=(p.y-DECK_T+.05)/4;
        addBridgeQuad('walk',[d.x,-.05,d.z],[d.x,p.y-DECK_T,d.z],
          [c.x,p.y-DECK_T,c.z],[c.x,-.05,c.z],[p.tx*sign,0,p.tz*sign],
          [0,0,0,height,w/2,height,w/2,0],concCol,midX,midZ);
      }
      const u=h.cum[i]/6,v=h.cum[i+1]/6;
      const up=gradeNormal(a,b,yA,yB);
      addDeckFace('deck',
        [Ra.x,yA,Ra.z],[La.x,yA,La.z],[Lb.x,yB,Lb.z],[Rb.x,yB,Rb.z],
        up,
        [0,u,a.full/6,u,b.full/6,v,0,v],deckCol,midX,midZ,h);
      // 以桥里程展开侧缘和底板，每格一米。变宽、转弯时板缝不断开或拉长。
      const start=h.cum[i]/4,end=h.cum[i+1]/4,ha=(yA-baseA)/4,hb=(yB-baseB)/4;
      addDeckFace('walk',
        [La.x, yA, La.z], [La.x, baseA, La.z], [Lb.x, baseB, Lb.z], [Lb.x, yB, Lb.z], [a.nx, 0, a.nz],
        [start,0,start,ha,end,hb,end,0], concCol, midX, midZ);
      // right side
      addDeckFace('walk',
        [Ra.x, yA, Ra.z], [Rb.x, yB, Rb.z], [Rb.x, baseB, Rb.z], [Ra.x, baseA, Ra.z], [-a.nx, 0, -a.nz],
        [start,0,end,0,end,hb,start,ha], concCol, midX, midZ);
      // bottom
      if(!bank) addDeckFace('walk',
        [Ra.x, baseA, Ra.z], [Rb.x, baseB, Rb.z], [Lb.x, baseB, Lb.z], [La.x, baseA, La.z], [-up[0],-up[1],-up[2]],
        [start,-hwA/4,end,-hwB/4,end,hwB/4,start,hwA/4], concCol, midX, midZ);
    }
  }

  function mergeRaise(h,p){
    if(!h.oneWay||h.id==='fy-dep')return 0;
    if((h.id==='fy-dep-in'||h.id==='fy-dep-out')&&city.site.local(p.x,p.z)[1]>-36)return 0;
    return barrierOpening(h,p.x,p.y,p.z) ? .006 : 0;
  }
  function barrierOpening(h,x,y,z){
    if(h.id==='fy-dep'){
      const [u,v]=city.site.local(x,z),b=TIDE_INTERCHANGE.berth;
      // The straight section spans the entire sidewalk. Its right edge stays
      // open, while the outside rail continues around the bend on the left.
      if(u>b.walkU&&v>=b.walkMin-.27&&v<=b.walkMax+.27)return true;
    }
    return decks.inMerge(h,x,y,z);
  }

  function addBridgeLine(h, off, width, col, dashOn, dashOff, lane, edge=false){
    const s=h.samples,period=dashOn+dashOff;
    for(let i=0;i<s.length-1;i++){
      const start=h.cum[i],end=h.cum[i+1];
      if(end-start<.001)continue;
      let pos=start;
      while(pos<end-.0001){
        const phase=dashOn?pos%period:0;
        const draw=!dashOn||phase<dashOn;
        const next=dashOn?Math.min(end,pos+(draw?dashOn:period)-phase):end;
        const lo=pos;pos=next>pos+.00001?next:pos+.00001;
        if(!draw||next-lo<.002)continue;
        const a=lo===start?s[i]:plan.sampleAt(h,lo),b=next===end?s[i+1]:plan.sampleAt(h,next);
        const aOff=lane?lane(a.full):off,bOff=lane?lane(b.full):off;
        if(edge&&(h.access&&Math.min(a.y,b.y)<.18||
          barrierOpening(h,a.x+a.nx*aOff,a.y,a.z+a.nz*aOff)||
          barrierOpening(h,b.x+b.nx*bOff,b.y,b.z+b.nz*bOff)))continue;
        const al=plan.edgePoint(a,aOff+width/2),ar=plan.edgePoint(a,aOff-width/2);
        const bl=plan.edgePoint(b,bOff+width/2),br=plan.edgePoint(b,bOff-width/2);
        const ya=lerp(s[i].topY,s[i+1].topY,(lo-start)/(end-start))+PAINT_LIFT;
        const yb=lerp(s[i].topY,s[i+1].topY,(next-start)/(end-start))+PAINT_LIFT;
        addBridgeQuad('mark',
          [ar.x,ya,ar.z],[al.x,ya,al.z],[bl.x,yb,bl.z],[br.x,yb,br.z],
          gradeNormal(a,b,ya,yb),[0,0,1,0,1,1,0,1],col,(a.x+b.x)/2,(a.z+b.z)/2,h);
      }
    }
  }
  function buildBridgeMarkings(h){
    const w = (h.samples[0].full+h.samples.at(-1).full)/2;
    for(const side of [-1,1]){
      addBridgeLine(h,0,.11,WHITE,0,0,full=>side*(full/2-.31),true);
    }
    if (h.oneWay) return;
    if (h.kind === 'ramp' && w < 6.5) {
      addBridgeLine(h, 0, 0.13, YELLOW, 2.8, 3.2);
    } else {
      for(const side of [-1,1]){
        addBridgeLine(h,side*.15,.10,YELLOW,0,0);
        addBridgeLine(h,0,.095,WHITE,3.0,3.2,full=>side*full/4);
      }
    }
  }
  return {barrierOpening, buildBridgeMarkings, buildBridgeRibbon};
}
