function worksPlots(cityRef,roads){
  var PROTECTED = { '#': 1, '=': 1, 'y': 1, 'w2': 1, 'V': 1 };
  const LOT_Y=PlotSurface.grade;
  const pavedLots=new WeakMap();
  function surfaceYAt(x,z){
    const f=cityRef.fillAt(x,z),pad=f&&pavedLots.get(f);
    if(!pad||pad.cut?.[(Math.floor(z)-f.y0)*f.w+Math.floor(x)-f.x0])return null;
    return PlotSurface.height(f,pad,x,z,LOT_Y);
  }
  /* ---------- WorksPlot：把填充物局部坐标（u 长轴 / v 短轴）映射到世界 ---------- */
  function WorksPlot(f) {
    this.f = f;
    this.kind = f.kind;
    this.along = f.w >= f.h;
    this.L = this.along ? f.w : f.h;
    this.S = this.along ? f.h : f.w;
    this.ox = f.x0;
    this.oz = f.y0;
    this.under = !!f.under;
    this.deckY = f.deckY == null ? 6 : f.deckY;
    this.pad = {t:!this.along};
    this.maxTop = this.under ? Math.min(this.deckY - 1.02, 5.6) : 999;
    this.rng = CityMath.mulberry32(f.seed || 1);
    this.cx = this.wx(this.L / 2, this.S / 2);
    this.cz = this.wz(this.L / 2, this.S / 2);
  }
  WorksPlot.prototype.wx = function (u, v) { return this.along ? this.ox + u : this.ox + v; };
  WorksPlot.prototype.wz = function (u, v) { return this.along ? this.oz + v : this.oz + u; };
  WorksPlot.prototype.top = function (owner,u,v,du,dv,y,slopeU=0,slopeV=0) {
    if(!owner)return;
    (this.pad.tops??=[]).push({owner,u0:u-du/2,v0:v-dv/2,u1:u+du/2,v1:v+dv/2,y,du:slopeU,dv:slopeV});
  };
  // 大多数地块只发一个四边形。有缺口时按连续格裁，铺面、色带和光斑共用同一边界。
  WorksPlot.prototype.patch = function (u,v,du,dv,draw) {
    const x0=Math.max(this.ox,this.wx(u-du/2,v-dv/2)), x1=Math.min(this.ox+this.f.w,this.wx(u+du/2,v+dv/2));
    const z0=Math.max(this.oz,this.wz(u-du/2,v-dv/2)), z1=Math.min(this.oz+this.f.h,this.wz(u+du/2,v+dv/2));
    if(x1<=x0 || z1<=z0)return;
    const cut=this.pad.cut;
    if(!cut)return draw(x0,z0,x1,z1);
    for(let z=Math.floor(z0);z<z1;z++){
      const offset=(z-this.oz)*this.f.w-this.ox;
      for(let x=Math.floor(x0);x<x1;){
        if(cut[offset+x]){x++;continue;}
        const start=x++;
        while(x<x1&&!cut[offset+x])x++;
        draw(Math.max(start,x0),Math.max(z,z0),Math.min(x,x1),Math.min(z+1,z1));
      }
    }
  };
  WorksPlot.prototype.free = function (u, v, du, dv, pad) {
    pad = pad == null ? 0 : pad;
    var x0 = this.wx(u - du / 2, v - dv / 2), x1 = this.wx(u + du / 2, v + dv / 2);
    var z0 = this.wz(u - du / 2, v - dv / 2), z1 = this.wz(u + du / 2, v + dv / 2);
    if (x0 < this.f.x0 + pad || x1 > this.f.x1 + 1 - pad || z0 < this.f.y0 + pad || z1 > this.f.y1 + 1 - pad) return false;
    var cx0 = Math.floor(x0), cx1 = Math.floor(x1 - 1e-6), cz0 = Math.floor(z0), cz1 = Math.floor(z1 - 1e-6);
    for (var z = cz0; z <= cz1; z++) for (var x = cx0; x <= cx1; x++)
      if (protectedAt(x, z)||this.pad.cut?.[(z-this.oz)*this.f.w+x-this.ox]) return false;
    return true;
  };
  function protectedAt(x, z) {
    var row = cityRef._ground[z];
    if (!row) return true;
    var ch = row[x];
    return !!PROTECTED[ch];
  }
  WorksPlot.prototype.reserve=function(){
    var x0 = this.ox, z0 = this.oz, x1 = this.ox + this.f.w, z1 = this.oz + this.f.h;
    for (let z=z0;z<z1;z++)for(let x=x0;x<x1;x++) {
      if(protectedAt(x,z) || cityRef.fillAt(x,z)!==this.f || cityRef.isReserved(x,z) ||
         STREET_SPACE.clearway(x+.5,z+.5) || roads.pavingYAt(x+.5,z+.5)!=null ||
         this.under&&PlotSurface.roadCorner(roads,x,z)){
        (this.pad.cut??=new Uint8Array(this.f.w*this.f.h))[(z-z0)*this.f.w+x-x0]=1;
      }
    }
    pavedLots.set(this.f,this.pad);
  };
  return {LOT_Y, WorksPlot, surfaceYAt};
}
