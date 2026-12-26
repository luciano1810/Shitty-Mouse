// 园林和厂区共享同一铺装标高。斜面高度从局部矩形的左上角起算。
const PlotSurface=(()=>{
  const grade=.017;
  function height(f,lot,x,z,base){
    if(!lot.tops)return base;
    const u=lot.t?z-f.y0:x-f.x0,v=lot.t?x-f.x0:z-f.y0;
    for(const p of lot.tops){
      if(p.owner?.broken||p.owner?._hidden||u<p.u0||u>p.u1||v<p.v0||v>p.v1)continue;
      base=Math.max(base??0,p.y+(u-p.u0)*p.du+(v-p.v0)*p.dv);
    }
    return base;
  }
  function roadCorner(roads,x,z){
    return roads.carriageAt(x+.02,z+.02)||roads.carriageAt(x+.98,z+.02)||
      roads.carriageAt(x+.02,z+.98)||roads.carriageAt(x+.98,z+.98);
  }
  // 场地陈设与常驻奇遇读取同一份布局，避免重复占用菜畦中心或把水柱布到池外。
  const sprinklerSites=city=>city.fillers.filter(f=>f.district==='residential-west'&&f.kind==='allotment').slice(0,8);
  function allotment(f){
    const L=Math.max(f.w,f.h),S=Math.min(f.w,f.h),swap=f.h>f.w;
    const pw=Math.max(1.4,Math.min(2.6,(L-2.2)/Math.max(1,Math.floor((L-2.2)/2.6))));
    const pd=Math.max(1.1,Math.min(2,(S-2.2)/Math.max(1,Math.floor((S-2.2)/2))));
    const cols=Math.max(1,Math.floor((L-1.8)/(pw+.55)));
    const rows=Math.max(1,Math.floor((S-1.8)/(pd+.55)));
    // 阀座、软管和演出用萝卜全部放在同一畦。保留原菜畦尺寸和过道。
    function inside(centre,pitch,count,margin){
      const i=Math.min(count-1,Math.max(0,Math.round((centre-.95-pitch/2)/(pitch+.55))));
      const mid=.95+pitch/2+i*(pitch+.55),room=Math.max(0,pitch/2-margin);
      return Math.max(mid-room,Math.min(mid+room,centre));
    }
    const u=inside(L/2,pw,cols,swap?.53:.813),v=inside(S/2,pd,rows,swap?.813:.53);
    return {pw,pd,cols,rows,x:f.x0+(swap?v:u),z:f.y0+(swap?u:v)};
  }
  const fountainRadius=(w,h)=>Math.min(3,Math.min(w,h)*.34,Math.max(w,h)*.24);
  return {grade,height,roadCorner,sprinklerSites,allotment,fountainRadius};
})();
