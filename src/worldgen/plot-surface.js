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
  return {grade,height,roadCorner};
})();
