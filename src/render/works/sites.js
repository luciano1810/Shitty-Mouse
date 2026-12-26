function worksSites(layout,materials,painter,paving){
  const {WorksPlot}=layout;
  const {C}=materials;
  const {CHUNK, Painter}=painter;
  const {addDecal, addGroundQuad, addPool, markY}=paving;
  const chunks=new Map();
  function Site(f){
    WorksPlot.call(this,f);
    const cx=Math.floor(this.cx/CHUNK),cz=Math.floor(this.cz/CHUNK),key=cx+','+cz;
    if(!chunks.has(key))chunks.set(key,{cx,cz,painter:new Painter(),meshes:[]});
    this.ch=chunks.get(key);
    this.p=this.ch.painter;
  }
  Site.prototype=Object.create(WorksPlot.prototype);
  Site.prototype.box = function (u, v, du, dv, y0, h, color, opt) {
    var w = this.along ? du : dv, d = this.along ? dv : du;
    var owner=this.p.box(this.wx(u, v), y0, this.wz(u, v), w, h, d, color, opt);
    return owner;
  };
  Site.prototype.boxC = function (u, v, du, dv, cy, h, color, opt) {
    var w = this.along ? du : dv, d = this.along ? dv : du;
    this.p.boxC(this.wx(u, v), cy, this.wz(u, v), w, h, d, color, opt);
  };
  Site.prototype.cyl = function (u, v, r, y0, h, color, opt) {
    this.p.cyl(this.wx(u, v), y0, this.wz(u, v), r, h, color, opt);
  };
  Site.prototype.cylC = function (u, v, r, cy, h, color, opt) {
    this.p.cylC(this.wx(u, v), cy, this.wz(u, v), r, h, color, opt);
  };
  Site.prototype.cone = function (u, v, r, y0, h, color, opt) {
    this.p.cone(this.wx(u, v), y0, this.wz(u, v), r, h, color, opt);
  };
  // 真正承重的台基从地面封至顶面，裁剪后逐段登记同一份碰撞与落脚高度。
  Site.prototype.platform = function (u,v,du,dv,top,color) {
    this.patch(u,v,du,dv,(x0,z0,x1,z1)=>{
      const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
      const owner=this.p.box(x,0,z,w,top,d,color);
      this.top(owner,this.along?x-this.ox:z-this.oz,this.along?z-this.oz:x-this.ox,
        this.along?w:d,this.along?d:w,top);

    });
  };
  Site.prototype.flat = function (u, v, du, dv, y, color, family) {
    this.patch(u,v,du,dv,(x0,z0,x1,z1)=>
      this.p.flat((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,markY(y),color,family));
  };
  Site.prototype.wedge = function (u, v, du, dv, y0, h, color, opt) {
    opt = opt || {};
    var o = {};
    for (var k in opt) o[k] = opt[k];
    o.ry = (opt.ry || 0) + (this.along ? 0 : -Math.PI / 2);
    const owner=this.p.wedge(this.wx(u, v), this.wz(u, v), du, dv, y0, h, color, o);
    if(this.kind==='underskate')this.top(owner,u,v,du,dv,y0,h/du);
  };
  Site.prototype.sign = function (u, v, y, w, h, face, tile) {
    var x = this.wx(u, v), z = this.wz(u, v), yaw;
    if (this.along) {
      yaw = face === '+v' ? 0 : face === '-v' ? Math.PI : face === '+u' ? Math.PI / 2 : -Math.PI / 2;
    } else {
      yaw = face === '+v' ? Math.PI / 2 : face === '-v' ? -Math.PI / 2 : face === '+u' ? 0 : Math.PI;
    }
    // 共用图集每格 256 × 128。狭长门楣、竖向玻璃板只留边，不拉伸图文。
    const height=Math.min(h,w*.5);
    this.p.sign(tile,x,y,z,height*2,height,yaw);
  };
  Site.prototype.ground = function (theme) {
    this.reserve();
    var tint = this.under ? 0.62 : 1;
    this.patch(this.L/2,this.S/2,this.L,this.S,(xa,za,xb,zb)=>
      addGroundQuad(theme,xa,za,xb,zb,tint,this.under));
    if (this.under) {
      // 桥底阴影已由铺面材质给出。收边统一在局部坐标画，避免旋转后把短边也拉成长边。
      var t = 0.13;
      var gap = Math.min(2.2, this.S * 0.42), seg = (this.S - gap) / 2;
      if (seg > 0.2) {
        this.flat(t/2,seg/2,t,seg,.057,C.concreteD);
        this.flat(t/2,this.S-seg/2,t,seg,.057,C.concreteD);
      }
      this.flat(this.L/2,this.S-t/2,this.L-2*t,t,.057,C.concreteD);
      this.flat(this.L-t/2,this.S/2,t,this.S,.057,C.concreteD);
      /* 入口地面箭头（不画坡，避免挡住桥下主体） */
      this.flat(1.0, this.S / 2, 1.1, 0.12, 0.078, C.white);
      this.flat(1.45, this.S / 2, 0.24, 0.34, 0.078, C.white);
    }
  };
  Site.prototype.curb = function (u0, v0, u1, v1) {
    var du = Math.abs(u1 - u0), dv = Math.abs(v1 - v0);
    var lm = 0.1;
    var w = du + lm * 2, d = dv + lm * 2;
    this.flat((u0+u1)/2,(v0+v1)/2,w,d,.057,C.concreteD);
  };
  Site.prototype.pool = function (u, v, r, color, kind) {
    const x=this.wx(u,v),z=this.wz(u,v);
    this.patch(u,v,r*2,r*2,(x0,z0,x1,z1)=>addPool(x,z,r,color,kind,x0,z0,x1,z1));
  };
  Site.prototype.decal = function (u, v, du, dv, color, y) {
    this.patch(u,v,du,dv,(x0,z0,x1,z1)=>
      addDecal((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,markY(y??.062),color||'#161009'));
  };
  /* 沿局部 v 方向抬升的楔形（滑板场 / 月台坡道） */
  Site.prototype.wedgeV = function (u, v, du, dv, y0, h, color, opt) {
    opt = opt || {};
    var x = this.wx(u, v), z = this.wz(u, v);
    var ry;
    if (this.along) ry = -Math.PI / 2; else ry = 0;
    const owner=this.p.wedge(x, z, dv, du, y0, h, color, { ry: ry, family: opt.family });
    this.top(owner,u,v,du,dv,y0,0,h/dv);
  };
  return {Site, chunks};
}
