function worksPainter(cityPart,materials){
  const {asC, shadeC, tileUV}=materials;
  var CHUNK = 32;
  // 只在第一次损毁时从原合批按所有者还原一个原型。静态箱体绝不借用同名公路货车。
  const remains=new Map();
  function machineModel(o){
    const b=o.box,along=b.x1-b.x0>b.z1-b.z0,base=o.workPaint;
    const len=along?b.x1-b.x0:b.z1-b.z0,wid=along?b.z1-b.z0:b.x1-b.x0;
    const id='yard-'+o.type+'-'+Math.round(len*100)+'-'+Math.round(wid*100);
    if(remains.has(id))return remains.get(id);
    const paint={position:[],color:[]},trim={position:[],color:[]};
    // 按主色通道还原明暗，红黄等涂料允许有为零的通道。
    const channel=base.indexOf(Math.max(...base)),power=base[channel]||1;
    const x0=(b.x1+b.x0)*.5,z0=(b.z1+b.z0)*.5;
    for(const {g,first,end} of o.workSlices){
      const attr=g.attributes.position,c=g.attributes.color.array,idx=g.index.array;
      const group=o.fragments.find(f=>f.attr===attr&&f.first<=first&&f.end>=end);
      if(!group?.orig)continue;
      const src=group.orig;
      for(let j=0;j<idx.length;j+=3){
        const k=3*idx[j];
        if(k<first||k>=end)continue;
        const gain=c[k+channel]/power;
        const out=base.every((v,n)=>Math.abs(c[k+n]-Math.min(1,v*gain))<.003)?paint:trim;
        for(let p=j;p<j+3;p++){
          const i=3*idx[p],q=i-group.first;
          const x=src[q]-x0,z=src[q+2]-z0;
          out.position.push(along?-z:x,src[q+1]-o.box.y0,along?x:z);
          if(out===paint){
            const t=c[i+channel]/power;
            out.color.push(t,t,t);
          }
          else out.color.push(c[i],c[i+1],c[i+2]);
        }
      }
    }
    if(!paint.position.length||!trim.position.length)return null;
    const model={len,wid,worksKey:id,paintMesh:{geometry:MeshKit.geometry(paint)},trimMesh:{geometry:MeshKit.geometry(trim)}};
    remains.set(id,model);
    return model;
  }
  /* ---------- 几何缓冲 ---------- */
  function Buf() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.v = 0; }
  Buf.prototype.vtx = function (x, y, z, nx, ny, nz, c, u, v) {
    CITYPARTS.mark(this,this.p.length);
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.u.push(u || 0, v || 0);
    return this.v++;
  };
  Buf.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
  Buf.prototype.quadIdx = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
  Buf.prototype.empty = function () { return this.i.length === 0; };
  Buf.prototype.geometry = function () {
    const g=MeshKit.geometry({position:this.p,normal:this.n,color:this.c,uv:this.u,
      index:MeshKit.indices(this.i,this.v),box:true});
    for(const {owner:o,start,end} of this.cuts||[]){
      if(!o.workPaint&&o.type!=='gantry'&&o.type!=='lamp')continue;
      if(o.workPaint)o.machineModel=machineModel;
      (o.workSlices??=[]).push({g,first:start,end:end??this.p.length});
    }
    CITYPARTS.finish(this,g.attributes.position);
    return g;
  };

  /* 欧拉旋转（XYZ 顺序，与 THREE.Euler 默认一致：先 X，再 Y，再 Z） */
  function rotXYZ(x, y, z, rx, ry, rz) {
    var c, s, t;
    if (rx) { c = Math.cos(rx); s = Math.sin(rx); t = y * c - z * s; z = y * s + z * c; y = t; }
    if (ry) { c = Math.cos(ry); s = Math.sin(ry); t = x * c + z * s; z = -x * s + z * c; x = t; }
    if (rz) { c = Math.cos(rz); s = Math.sin(rz); t = x * c - y * s; y = x * s + y * c; x = t; }
    return [x, y, z];
  }

  var BOX_FACES = [
    { n: [1, 0, 0], f: 0.92, v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
    { n: [-1, 0, 0], f: 0.86, v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
    { n: [0, 1, 0], f: 1.08, v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
    { n: [0, -1, 0], f: 0.68, v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
    { n: [0, 0, 1], f: 0.99, v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, 0, -1], f: 0.9, v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] }
  ];

  /* 一个 chunk 的绘制器；所有坐标均为世界格坐标 */
  function Painter() {
    this.buf = {};
  }
  Painter.prototype.b = function (family) {
    var b = this.buf[family];
    if (!b) { b = new Buf(); this.buf[family] = b; }
    return b;
  };
  Painter.prototype.boxC = function (cx, cy, cz, w, h, d, color, opt) {
    opt = opt || {};
    var family = opt.family || 'solid';
    var rx = opt.rx || 0, ry = opt.ry || 0, rz = opt.rz || 0;
    var buf = this.b(family);
    var base = asC(color);
    if(!opt.trim && family!=='glow' && !rx && !rz)cityPart(cx,cz,w,d,cy-h/2,h,ry);
    var hx = w / 2, hy = h / 2, hz = d / 2;
    var flat = family === 'glow' || opt.flatColor;
    for (var fi = 0; fi < 6; fi++) {
      var face = BOX_FACES[fi];
      var col = flat ? base : shadeC(base, face.f);
      var n = rotXYZ(face.n[0], face.n[1], face.n[2], rx, ry, rz);
      var idx = [];
      for (var vi = 0; vi < 4; vi++) {
        var v = face.v[vi];
        var r = rotXYZ(v[0] * hx, v[1] * hy, v[2] * hz, rx, ry, rz);
        idx.push(buf.vtx(cx + r[0], cy + r[1], cz + r[2], n[0], n[1], n[2], col, 0, 0));
      }
      buf.quadIdx(idx[0], idx[1], idx[2], idx[3]);
    }

    return CITYPARTS.current();
  };
  Painter.prototype.box = function (cx, y0, cz, w, h, d, color, opt) {
    opt = opt || {};
    return this.boxC(cx, y0 + h / 2, cz, w, h, d, color, opt);
  };
  Painter.prototype.cylC = function (cx, cy, cz, r, h, color, opt) {
    opt = opt || {};
    var family = opt.family || 'solid';
    var seg = opt.seg || 8;
    var rx = opt.rx || 0, ry = opt.ry || 0, rz = opt.rz || 0;
    var rt = opt.rTop == null ? r : opt.rTop;
    if(!opt.trim && family!=='glow' && !rx && !rz)cityPart(cx,cz,2*r,2*r,cy-h/2,h,0,true);
    var buf = this.b(family);
    var base = asC(color);
    var flat = family === 'glow' || opt.flatColor;
    var sideF = opt.sideF == null ? 1.0 : opt.sideF;
    var topC = flat ? base : shadeC(base, 1.1);
    var sideC = flat ? base : shadeC(base, sideF);
    var botC = flat ? base : shadeC(base, 0.7);
    var hh = h / 2;
    var i, a0, a1, c0, s0, c1, s1, n0, n1;
    var ring = [];
    for (i = 0; i < seg; i++) {
      a0 = i / seg * Math.PI * 2; a1 = (i + 1) / seg * Math.PI * 2;
      c0 = Math.cos(a0); s0 = Math.sin(a0); c1 = Math.cos(a1); s1 = Math.sin(a1);
      n0 = rotXYZ(c0, 0, s0, rx, ry, rz); n1 = rotXYZ(c1, 0, s1, rx, ry, rz);
      var pb = rotXYZ(c0 * r, -hh, s0 * r, rx, ry, rz);
      var pt = rotXYZ(c0 * rt, hh, s0 * rt, rx, ry, rz);
      var pb2 = rotXYZ(c1 * r, -hh, s1 * r, rx, ry, rz);
      var pt2 = rotXYZ(c1 * rt, hh, s1 * rt, rx, ry, rz);
      ring.push({pb,pt});
      /* 侧面：bottom a -> top a -> top b -> bottom b */
      var ia = buf.vtx(cx + pb[0], cy + pb[1], cz + pb[2], n0[0], n0[1], n0[2], shadeC(sideC, 0.88), i / seg, 0);
      var ib = buf.vtx(cx + pt[0], cy + pt[1], cz + pt[2], n0[0], n0[1], n0[2], sideC, i / seg, 1);
      var ic = buf.vtx(cx + pt2[0], cy + pt2[1], cz + pt2[2], n1[0], n1[1], n1[2], sideC, (i + 1) / seg, 1);
      var id = buf.vtx(cx + pb2[0], cy + pb2[1], cz + pb2[2], n1[0], n1[1], n1[2], shadeC(sideC, 0.88), (i + 1) / seg, 0);
      buf.quadIdx(ia, ib, ic, id);
    }
    /* 顶盖、底盖 */
    var nTop = rotXYZ(0, 1, 0, rx, ry, rz), nBot = rotXYZ(0, -1, 0, rx, ry, rz);
    var cTop = rotXYZ(0, hh, 0, rx, ry, rz), cBot = rotXYZ(0, -hh, 0, rx, ry, rz);
    var ic0 = buf.vtx(cx + cTop[0], cy + cTop[1], cz + cTop[2], nTop[0], nTop[1], nTop[2], topC, 0.5, 0.5);
    var ib0 = buf.vtx(cx + cBot[0], cy + cBot[1], cz + cBot[2], nBot[0], nBot[1], nBot[2], botC, 0.5, 0.5);
    var topIdx = [], botIdx = [];
    for (i = 0; i < seg; i++) {
      const {pt:pa,pb:qa}=ring[i];
      topIdx.push(buf.vtx(cx + pa[0], cy + pa[1], cz + pa[2], nTop[0], nTop[1], nTop[2], topC, 0, 0));
      botIdx.push(buf.vtx(cx + qa[0], cy + qa[1], cz + qa[2], nBot[0], nBot[1], nBot[2], botC, 0, 0));
    }
    for (i = 0; i < seg; i++) {
      var j = (i + 1) % seg;
      buf.tri(ic0, topIdx[j], topIdx[i]);
      buf.tri(ib0, botIdx[i], botIdx[j]);
    }
  };
  Painter.prototype.cyl = function (cx, y0, cz, r, h, color, opt) {
    opt = opt || {};
    var o = {};
    for (var k in opt) o[k] = opt[k];
    this.cylC(cx, y0 + h / 2, cz, r, h, color, o);
  };
  Painter.prototype.cone = function (cx, y0, cz, r, h, color, opt) {
    opt = opt || {};
    var o = {};
    for (var k in opt) o[k] = opt[k];
    o.rTop = 0.015;
    if (o.seg == null) o.seg = 8;
    this.cylC(cx, y0 + h / 2, cz, r, h, color, o);
  };
  /* 楔形：底面 w×d，从 -x 端高度 0 升到 +x 端高度 h；opt.ry 绕 Y 旋转 */
  Painter.prototype.wedge = function (cx, cz, w, d, y0, h, color, opt) {
    opt = opt || {};
    var ry = opt.ry || 0;
    var buf = this.b(opt.family || 'solid');
    var base = asC(color);
    var hw = w / 2, hd = d / 2;
    var P = {
      A: [-hw, 0, -hd], B: [-hw, 0, hd], C2: [hw, 0, hd], D: [hw, 0, -hd], E: [hw, h, -hd], F: [hw, h, hd]
    };
    function rp(p) { var r = rotXYZ(p[0], p[1], p[2], 0, ry, 0); return [cx + r[0], y0 + r[1], cz + r[2]]; }
    function rn(n) { return rotXYZ(n[0], n[1], n[2], 0, ry, 0); }
    var faces = [
      { p: [P.A, P.D, P.C2, P.B], n: [0, -1, 0], f: 0.7 },
      { p: [P.A, P.B, P.F, P.E], n: [-h, w, 0], f: 1.06 },
      { p: [P.D, P.E, P.F, P.C2], n: [1, 0, 0], f: 0.9 },
      { p: [P.A, P.E, P.D], n: [0, 0, -1], f: 0.82 },
      { p: [P.B, P.C2, P.F], n: [0, 0, 1], f: 0.95 }
    ];
    for (var fi = 0; fi < faces.length; fi++) {
      var fc = faces[fi];
      var nn = rn(fc.n); var ln = Math.hypot(nn[0], nn[1], nn[2]) || 1;
      nn = [nn[0] / ln, nn[1] / ln, nn[2] / ln];
      var col = shadeC(base, fc.f);
      var idx = [];
      for (var i = 0; i < fc.p.length; i++) {
        var q = rp(fc.p[i]);
        idx.push(buf.vtx(q[0], q[1], q[2], nn[0], nn[1], nn[2], col, 0, 0));
      }
      if (idx.length === 3) buf.tri(idx[0], idx[1], idx[2]); else buf.quadIdx(idx[0], idx[1], idx[2], idx[3]);
    }
    return CITYPARTS.current();
  };
  /* 水平色片（标线 / 阴影 / 地面色块），y 为高度 */
  Painter.prototype.flat = function (cx, cz, w, d, y, color, family) {
    var buf = this.b(family || 'solid');
    var c = asC(color);
    var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    var a = buf.vtx(x0, y, z0, 0, 1, 0, c, 0, 0);
    var b = buf.vtx(x1, y, z0, 0, 1, 0, c, 1, 0);
    var cc = buf.vtx(x1, y, z1, 0, 1, 0, c, 1, 1);
    var dd = buf.vtx(x0, y, z1, 0, 1, 0, c, 0, 1);
    buf.quadIdx(a, dd, cc, b);
  };
  /* 标牌（图集瓦片），yaw=0 朝 +Z */
  Painter.prototype.sign = function (tile, cx, cy, cz, w, h, yaw) {
    var buf = this.b('sign');
    var uv = tileUV(tile);
    var c = Math.cos(yaw || 0), s = Math.sin(yaw || 0);
    var rx = c * w / 2, rz = -s * w / 2;
    var nx = s, nz = c;
    var yb = cy - h / 2, yt = cy + h / 2;
    var p0 = [cx - rx, yb, cz - rz], p1 = [cx + rx, yb, cz + rz], p2 = [cx + rx, yt, cz + rz], p3 = [cx - rx, yt, cz - rz];
    var white = [1, 1, 1];
    var i0 = buf.vtx(p0[0], p0[1], p0[2], nx, 0, nz, white, uv.u0, uv.v0);
    var i1 = buf.vtx(p1[0], p1[1], p1[2], nx, 0, nz, white, uv.u1, uv.v0);
    var i2 = buf.vtx(p2[0], p2[1], p2[2], nx, 0, nz, white, uv.u1, uv.v1);
    var i3 = buf.vtx(p3[0], p3[1], p3[2], nx, 0, nz, white, uv.u0, uv.v1);
    buf.quadIdx(i0, i1, i2, i3);
  };
  for(const name of ['boxC','cylC','wedge','sign'])
    Painter.prototype[name]=CITYPARTS.wrap('works','fixture',Painter.prototype[name]);
  return {Buf, CHUNK, Painter};
}
