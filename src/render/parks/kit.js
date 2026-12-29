function parkKit(cityPart,plan,batch){
  const {Y_DECAL, Y_PAINT, apronCircle, apronHit}=plan;
  const PAL = {
    paveA: '#66635f', paveB: '#716e69', paveC: '#54524f', paveD: '#474541',
    paveWarm: '#7c6d5c', paveLight: '#807d78', curb: '#8c919a', gravel: '#4d5258',
    grassA: '#386c45', grassB: '#42784d', grassC: '#2d5839',
    soil: '#654b34', soilB: '#76593d', soilC: '#523c2b',
    wood: '#7d5836', woodB: '#614327', woodL: '#98724b',
    hedge: '#3f6d47', hedgeB: '#4c7d52', hedgeTop: '#5a8f5f',
    leafA: '#4a8354', leafB: '#58955f', leafC: '#3f6f4a', leafWarm: '#8a9a52',
    trunk: '#5b4330', trunkB: '#48331f',
    metal: '#9aa4ad', metalB: '#78838c', metalD: '#555f66',
    white: '#eef2f5', line: '#f3f6f8',
    red: '#c25a51', redB: '#a84942', orange: '#d18a4c', yellow: '#d8bc63',
    teal: '#4f9c96', blue: '#4a7fb0', blueD: '#35608a', purple: '#8a6fb0', pink: '#cf7a93',
    glowWarm: '#ffd08a', glowCool: '#a8e6ff', glowPink: '#ff8fa8', glowLime: '#c8ff8a',
    water: '#2f6b80', waterDeep: '#1d4b5e', waterLight: '#4f9bb2',
    sand: '#c9b487', rubber1: '#a8544f', rubber2: '#4f86a0', rubber3: '#b09a4e', rubber4: '#5c8f62',
    courtA: '#33657a', courtB: '#3c7488', tennisA: '#3a6b57', tennisB: '#3f6f8f',
    concrete: '#73787f', concreteD: '#60656c', rubberD: '#39424a'
  };

  /* ---------------- 颜色 ---------------- */
  const COL_CACHE = {};
  const finishByColor=new Map();
  for(const [key,color] of Object.entries(PAL)){
    const kind=/^(wood|trunk)/.test(key)?'wood':/^(leaf|grass|hedge)/.test(key)?'foliage':
      /^metal/.test(key)?'metal':/^rubber/.test(key)?'rubber':
      /^(pave|curb|concrete|gravel)/.test(key)?'stone':'matte';
    finishByColor.set(color,SURFACE3.codes[kind]);
  }
  function C(hex) {
    let c = COL_CACHE[hex];
    if (!c) {
      const t = new THREE.Color(hex);
      /* 顶点色按线性空间喂给 shader，输出时再转 sRGB；
         不做这一步，木色 / 铺装会整片发白（实测）。 */
      if (t.convertSRGBToLinear) t.convertSRGBToLinear();
      c = [t.r, t.g, t.b];
      c.finish=finishByColor.get(hex);
      COL_CACHE[hex] = c;
    }
    return c;
  }
  function shade(c, k) {
    const rgb=[c[0]*k,c[1]*k,c[2]*k];
    rgb.finish=c.finish;
    return rgb;
  }
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  /* ---------------- 缓冲：每块每材质一段 ---------------- */
  const triangle=[0,1,2],rectangle=[0,1,2,0,2,3];
  function Buf(rgba,mixed=false) {
    this.p = new Float32Array(6144);
    this.n = new Float32Array(6144);
    this.c = new Float32Array(rgba ? 8192 : 6144);
    this.i = 0;
    this.index=new Uint32Array(3072);
    this.count=0;
    this.rgba = !!rgba;
    if(mixed)this.finish=new Uint8Array(this.p.length/3);
  }
  // 只在同一面或同一件放样模型内共享顶点，损毁区间仍以物主为界。
  Buf.prototype.faces = function (vertices,indices,swap=false) {
    // 每次 faces 的索引只引用本次新增的顶点。分界放在完整面组之间，
    // 保证不会有一片三角形跨过两个包围盒之间的空隙。
    if(!this.local&&vertices)CITYPARTS.mark(this,this.i);
    if(this.sections&&this.i-(this.sections.at(-1)||0)>=3*768)this.sections.push(this.i);
    if(this.count+indices.length>this.index.length){
      const next=new Uint32Array(Math.max(this.index.length*2,this.count+indices.length));
      next.set(this.index);this.index=next;
    }
    const base=this.i/3,index=this.index;
    let at=this.count;
    if(!swap&&(indices===triangle||indices===rectangle)){
      index[at++]=base;index[at++]=base+1;index[at++]=base+2;
      if(indices===rectangle){
        index[at++]=base;index[at++]=base+2;index[at++]=base+3;
      }
    }else{
      for(let j=0;j<indices.length;j++)index[at++]=base+indices[swap?j+2-2*(j%3):j];
    }
    this.count=at;
    const k=vertices*3;
    if (this.i + k <= this.p.length) return;
    let cap = this.p.length;
    while (cap < this.i + k) cap *= 2;
    const p = new Float32Array(cap), n = new Float32Array(cap);
    const c = new Float32Array(this.rgba ? cap / 3 * 4 : cap);
    p.set(this.p); n.set(this.n); c.set(this.c);
    if(this.finish){
      const next=new Uint8Array(cap/3);
      next.set(this.finish);this.finish=next;
    }
    this.p = p; this.n = n; this.c = c;
  };
  Buf.prototype.v = function (x, y, z, nx, ny, nz, col, alpha) {
    const i = this.i;
    if(this.finish)this.finish[i/3]=col.finish??SURFACE3.codes.matte;
    this.p[i] = x; this.p[i + 1] = y; this.p[i + 2] = z;
    this.n[i] = nx; this.n[i + 1] = ny; this.n[i + 2] = nz;
    if (this.rgba) {
      const j = i / 3 * 4;
      this.c[j] = col[0]; this.c[j + 1] = col[1]; this.c[j + 2] = col[2];
      this.c[j + 3] = alpha == null ? 1 : alpha;
    } else {
      this.c[i] = col[0]; this.c[i + 1] = col[1]; this.c[i + 2] = col[2];
    }
    this.i = i + 3;
  };
  // Adjacent corners of a face usually have exactly the same normal and RGB.
  // Compare and store the float bits, including -0. Keep positions dense for
  // contacts. Each stream has its own upload buffer, since both views can
  // be present in the same native command.
  let runs=new Uint32Array(0);
  const normals={},colors={};
  function uploadTriples(){
    const {data,scratch}=this._parkRuns,n=this.count*3;
    if(!scratch.words||scratch.words.length<n)scratch.words=new Uint32Array(n);
    const out=scratch.words;
    for(let k=0,j=0;k<data.length;k+=4){
      const x=data[k],y=data[k+1],z=data[k+2],end=j+data[k+3];
      while(j<end){out[j++]=x;out[j++]=y;out[j++]=z;}
    }
    return new Float32Array(out.buffer,0,n);
  }
  // A JS reader or a damage edit gets a permanent ordinary BufferAttribute
  // array. All subsequent accesses (including uploads) use that same array.
  const lazyTriples={
    configurable:true,enumerable:true,
    get(){
      const array=this._tideTriples().slice();
      this.array=array;
      return array;
    },
    set(value){
      Object.defineProperty(this,'array',{value,configurable:true,enumerable:true,writable:true});
      this._parkRuns=this._tideTriples=null;
    }
  };
  function triples(src,n,scratch){
    if(scratch&&n>=3*8192){
      const bits=new Uint32Array(src.buffer,src.byteOffset,n);
      // Only pack if the result saves at least one third of this channel.
      const limit=Math.floor(n/6)*4;
      if(runs.length<limit)runs=new Uint32Array(limit);
      let k=0,i=0;
      while(i<n&&k<limit){
        const start=i,x=bits[i],y=bits[i+1],z=bits[i+2];
        i+=3;
        while(i<n&&bits[i]===x&&bits[i+1]===y&&bits[i+2]===z)i+=3;
        runs[k++]=x;runs[k++]=y;runs[k++]=z;runs[k++]=i-start;
      }
      if(i===n){
        const attr=new THREE.BufferAttribute(src.subarray(0,n),3);
        attr._parkRuns={data:runs.slice(0,k),scratch};
        attr._tideTriples=uploadTriples;
        Object.defineProperty(attr,'array',lazyTriples);
        return attr;
      }
    }
    return new THREE.BufferAttribute(src.slice(0,n),3);
  }
  Buf.prototype.geo = function (reuse=false) {
    if (!this.i) return null;
    const count=this.i/3, channels=this.rgba?4:3;
    const index=MeshKit.indices(this.index.subarray(0,this.count),count);
    const g=MeshKit.geometry({position:this.p.slice(0,this.i),index,box:true});
    const pack=reuse&&this.finish;
    g.setAttribute('normal',triples(this.n,this.i,pack&&normals));
    g.setAttribute('color',this.rgba?new THREE.BufferAttribute(this.c.slice(0,count*channels),4):
      triples(this.c,this.i,pack&&colors));
    if(this.finish){
      // 混合材质的 U 已经是单字节编号，V 恒为零。原生上传时再无损展开。
      const uv=new Uint8Array(count*2);
      for(let i=0;i<count;i++)uv[2*i]=this.finish[i];
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2,false));
    }
    CITYPARTS.finish(this,g.attributes.position,channels===3?g.attributes.color:null);
    if(reuse){
      this.i=this.count=0;
      this.writing=this.cuts=this.sections=null;
    }else this.p=this.n=this.c=this.finish=this.index=null;
    return g;
  };

  /* 三角形和四边形用前三个顶点求同一面法线。 */
  function tri(B, p0, p1, p2, col) {
    quad(B, p0, p1, p2, null, col);
  }
  function quad(B, p0, p1, p2, p3, col) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    B.faces(p3?4:3,p3?rectangle:triangle);
    B.v(p0[0], p0[1], p0[2], nx, ny, nz, col);
    B.v(p1[0], p1[1], p1[2], nx, ny, nz, col);
    B.v(p2[0], p2[1], p2[2], nx, ny, nz, col);
    if(p3)B.v(p3[0], p3[1], p3[2], nx, ny, nz, col);
  }

  /* 轴对齐盒子（跳过底面） */
  function box(B, x0, z0, x1, z1, y0, h, col) {
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    if (z1 < z0) { const t = z0; z0 = z1; z1 = t; }
    if (!B.local) {
      if (apronHit(x0, z0, x1, z1)) return;
      cityPart((x0+x1)*.5,(z0+z1)*.5,x1-x0,z1-z0,y0,h);
      if(B.contactOnly)return CITYPARTS.current();
    }
    const y1 = y0 + h;
    if (y1 <= y0 + 0.002) return;
    const ct = shade(col, 1.06), cs = shade(col, 0.95), cs2 = shade(col, 0.88);
    /* 顶 */
    quad(B, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], ct);
    /* -z / +z */
    quad(B, [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], cs);
    quad(B, [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1], cs2);
    /* -x / +x */
    quad(B, [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], cs2);
    quad(B, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], cs);
    return CITYPARTS.current();
  }
  function rotBox(B, cx, cz, w, d, y0, h, ang, col) {
    if (!B.local) {
      const rr = Math.hypot(w, d) / 2;
      if (apronCircle(cx, cz, rr)) return;
      const b=cityPart(cx,cz,w,d,y0,h,-ang);
      if(b&&b.owner?.type==='bench'&&d>.08)b.parkTop=true;
      if(B.contactOnly)return CITYPARTS.current();
    }
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const hw = w / 2, hd = d / 2, y1 = y0 + h;
    const p = [
      [cx + ca * hw - sa * hd, cz + sa * hw + ca * hd],
      [cx + ca * hw + sa * hd, cz + sa * hw - ca * hd],
      [cx - ca * hw + sa * hd, cz - sa * hw - ca * hd],
      [cx - ca * hw - sa * hd, cz - sa * hw + ca * hd]
    ];
    const ct = shade(col, 1.06), cs = shade(col, 0.95), cs2 = shade(col, 0.88);
    quad(B, [p[0][0], y1, p[0][1]], [p[1][0], y1, p[1][1]], [p[2][0], y1, p[2][1]], [p[3][0], y1, p[3][1]], ct);
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4];
      quad(B, [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], i % 2 ? cs : cs2);
    }
  }
  /* 平铺面（朝上） */
  function top(B, x0, z0, x1, z1, y, col) {
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    if (z1 < z0) { const t = z0; z0 = z1; z1 = t; }
    if (apronHit(x0, z0, x1, z1)) return;
    flatQuad(B, [x0, z0], [x1, z0], [x1, z1], [x0, z1], y, col);
  }
  /* 平铺三角形：法线永远朝上，绕序不影响观感 */
  function flatTri(B, x0, z0, x1, z1, x2, z2, y, col, center=col) {
    B.faces(3,triangle);
    B.v(x0, y, z0, 0, 1, 0, center);
    B.v(x1, y, z1, 0, 1, 0, col);
    B.v(x2, y, z2, 0, 1, 0, col);
  }
  /* 地贴可额外传入逐顶点 alpha。 */
  function flatQuad(B, a, b, c, d, y, col, aa, ab, ac, ad) {
    const xa = Math.min(a[0], b[0], c[0], d[0]), xb = Math.max(a[0], b[0], c[0], d[0]);
    const za = Math.min(a[1], b[1], c[1], d[1]), zb = Math.max(a[1], b[1], c[1], d[1]);
    if (apronHit(xa, za, xb, zb)) return;
    if(y===Y_PAINT && (aa||ab||ac||ad)){
      const tiles=batch.plot.paved??=new Uint8Array(batch.plot.w*batch.plot.h);
      for(let z=za;z<zb;z++)for(let x=xa;x<xb;x++)
        tiles[(z-batch.plot.z0)*batch.plot.w+x-batch.plot.x0]=1;
    }
    B.faces(4,rectangle);
    B.v(a[0], y, a[1], 0, 1, 0, col, aa);
    B.v(b[0], y, b[1], 0, 1, 0, col, ab);
    B.v(c[0], y, c[1], 0, 1, 0, col, ac);
    B.v(d[0], y, d[1], 0, 1, 0, col, ad);
  }
  // Keep the final sample at TAU distinct from the one at zero, including
  // the floating-point residual in sin(TAU). Partial arcs use their own phase.
  const circles=new Map();
  function circle(seg){
    let points=circles.get(seg);
    if(!points){
      points=[];
      for(let i=0;i<=Math.ceil(seg);i++){
        const a=i/seg*TAU;
        points.push(Math.cos(a),Math.sin(a));
      }
      circles.set(seg,points);
    }
    return points;
  }
  /* 圆盘 */
  function disc(B, cx, cz, r, y, col, seg, center) {
    if (!B.local && apronCircle(cx, cz, r)) return;
    seg = seg || 12;
    const points=circle(seg);
    for (let i = 0; i < seg; i++) {
      /* 逆序：从上方看是 CCW，配合 DoubleSide 才不会把法线翻成朝下 */
      flatTri(B, cx, cz, cx + points[i*2+2] * r, cz + points[i*2+3] * r,
        cx + points[i*2] * r, cz + points[i*2+1] * r, y, col, center);
    }
  }
  /* 渐变光圈：中心亮、边缘黑，加色混合下自然衰减（不需要贴图） */
  function glowDisc(B, cx, cz, r, y, col, seg) {
    if (apronCircle(cx, cz, r)) return;
    if(y<=.13)y=Y_DECAL+.002;
    seg = seg || 10;
    const dark = [0, 0, 0];
    const mid = [col[0] * 0.42, col[1] * 0.42, col[2] * 0.42];
    const points=circle(seg);
    for (let i = 0; i < seg; i++) {
      const c0=points[i*2],s0=points[i*2+1],c1=points[i*2+2],s1=points[i*2+3];
      /* center -> mid ring */
      B.faces(3,triangle);
      B.v(cx, y, cz, 0, 1, 0, col);
      B.v(cx + c0 * r * 0.46, y, cz + s0 * r * 0.46, 0, 1, 0, mid);
      B.v(cx + c1 * r * 0.46, y, cz + s1 * r * 0.46, 0, 1, 0, mid);
      /* mid ring -> rim */
      B.faces(4,rectangle);
      B.v(cx + c0 * r * 0.46, y, cz + s0 * r * 0.46, 0, 1, 0, mid);
      B.v(cx + c0 * r, y, cz + s0 * r, 0, 1, 0, dark);
      B.v(cx + c1 * r, y, cz + s1 * r, 0, 1, 0, dark);
      B.v(cx + c1 * r * 0.46, y, cz + s1 * r * 0.46, 0, 1, 0, mid);
    }
  }
  /* 圆环（平铺） */
  function ringFlat(B, cx, cz, r0, r1, y, col, seg, a0, a1) {
    seg = seg || 20; a0 = a0 == null ? 0 : a0; a1 = a1 == null ? TAU : a1;
    for (let i = 0; i < seg; i++) {
      const b0 = a0 + (a1 - a0) * i / seg, b1 = a0 + (a1 - a0) * (i + 1) / seg;
      const c0 = Math.cos(b0), s0 = Math.sin(b0), c1 = Math.cos(b1), s1 = Math.sin(b1);
      flatQuad(B, [cx + c0 * r0, cz + s0 * r0], [cx + c1 * r0, cz + s1 * r0],
        [cx + c1 * r1, cz + s1 * r1], [cx + c0 * r1, cz + s0 * r1], y, col);
    }
  }
  /* 圆柱 / 圆台（带顶盖） */
  function cyl(B, cx, cz, r0, r1, y0, h, col, seg) {
    if (!B.local) {
      if (apronCircle(cx, cz, Math.max(r0, r1))) return;
      const diameter=2*Math.max(r0,r1);
      cityPart(cx,cz,diameter,diameter,y0,h,0,true);
      if(B.contactOnly)return CITYPARTS.current();
    }
    seg = seg || 8;
    if (h <= 0.002) return;
    const y1 = y0 + h, cs = shade(col, 0.96), ct = shade(col, 1.05);
    const points=circle(seg);
    for (let i = 0; i < seg; i++) {
      const c0=points[i*2],s0=points[i*2+1],c1=points[i*2+2],s1=points[i*2+3];
      quad(B, [cx + c0 * r0, y0, cz + s0 * r0], [cx + c0 * r1, y1, cz + s0 * r1],
        [cx + c1 * r1, y1, cz + s1 * r1], [cx + c1 * r0, y0, cz + s1 * r0], i % 2 ? cs : col);
    }
    disc(B, cx, cz, r1, y1, ct, seg);
  }
  function cone(B, cx, cz, r, y0, h, col, seg) {
    if (!B.local && apronCircle(cx, cz, r)) return;
    seg = seg || 6;
    if (h <= 0.002) return;
    const y1 = y0 + h,points=circle(seg);
    for (let i = 0; i < seg; i++) {
      tri(B, [cx, y1, cz], [cx + points[i*2+2] * r, y0, cz + points[i*2+3] * r],
        [cx + points[i*2] * r, y0, cz + points[i*2+1] * r], i % 2 ? shade(col, 0.95) : col);
    }
  }
  // 错开的冠层轮廓。底层颜色压暗，顶端向受光方向倾斜。
  function blob(B,cx,cz,y0,r,h,col){
    if(!B.local && apronCircle(cx,cz,r))return;
    const start=TAU*hash2(cx*10,cz*10),seg=8;
    const low=[],belt=[],high=[];
    for(let i=0;i<seg;i++){
      const a=start+TAU*i/seg,c=Math.cos(a),s=Math.sin(a);
      const k=hash2(cx*10+i*3,cz*12-i*7),m=.87+k*.18;
      low.push([cx+r*.67*m*c,y0+h*(.1+.17*k),cz+r*.71*s]);
      belt.push([cx+r*m*c,y0+h*(.57-.12*k),cz+r*m*s]);
      high.push([cx+r*(.635*m*c+.095),y0+h*(.736+.159*k),cz+r*.625*s]);
    }
    for(let i=0;i<seg;i++){
      const j=(i+1)%seg;
      const k=.99+.11*Math.sin(start+3*i);
      tri(B,[cx,y0,cz],low[i],low[j],shade(col,.68*k));
      quad(B,low[i],belt[i],belt[j],low[j],shade(col,.857*k));
      quad(B,belt[i],high[i],high[j],belt[j],shade(col,k));
      tri(B,[cx+r*.11,y0+h,cz],high[j],high[i],shade(col,1.13*k));
    }
  }
  function hash2(x, y) {
    let h = Math.imul((x | 0) + 374761393, 668265263) ^ Math.imul((y | 0) + 1442695040, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // 局部 X 沿设施长轴，Z 横向。长地块会交换世界 X/Z，同时反转三角形绕序。
  // 弧面、倒角和管件直接写入已有合批，小五金不单独占据导航格。
  function model(u,v,angle=0,scale=1){
    const {WX,WZ}=plan;
    const ox=WX(u,v),oz=WZ(u,v),swap=batch.plot.t;
    const c=Math.cos(angle),s=Math.sin(angle);
    const xx=swap?s:c,xz=swap?c:s,zx=swap?c:-s,zz=swap?-s:c;
    const yaw=Math.atan2(-xz,xx);
    const point=(x,y,z)=>[ox+scale*(xx*x+zx*z),scale*y,oz+scale*(xz*x+zz*z)];
    function stamp(geo,col,x=0,y=0,z=0,fine=false){
      const B=fine?batch.fine(ox,oz):batch.detail.solid;
      const p=geo.attributes.position.array,n=geo.attributes.normal.array,indices=geo.index.array;
      const [cx,cy,cz]=point(x,y,z);
      B.faces(p.length/3,indices,swap);
      for(let k=0;k<p.length;k+=3){
        B.v(cx+scale*(xx*p[k]+zx*p[k+2]),cy+scale*p[k+1],cz+scale*(xz*p[k]+zz*p[k+2]),
          xx*n[k]+zx*n[k+2],n[k+1],xz*n[k]+zz*n[k+2],col);
      }
    }
    function solid(x,y,z,w,h,d,round=false,top=true){
      const [X,Y,Z]=point(x,y,z);
      const b=cityPart(X,Z,w*scale,d*scale,Y,h*scale,yaw,round,CITYPARTS.current());
      if(b&&top)b.parkTop=true;
    }
    function pad(col,x,y,z,w,h,d,r,physical=true){
      stamp(FORM3.bevel(w,h,d,r),col,x,y,z);
      if(physical)solid(x,y-h/2,z,w,h,d);
    }
    function lathe(col,x,z,profile,sides=12,fine=false){
      stamp(FORM3.loft('y',profile.map(([h,r,d=r])=>[h,r,d]),sides),col,x,0,z,fine);
    }
    function wire(col,r,path,sides=7,fine=false){
      stamp(FORM3.tube(path.map(p=>new THREE.Vector3(...p)),r,sides),col,0,0,0,fine);
    }
    // 斜面按端点和厚度生成斜盒，管件按短段登记，绝不把整个支架包成实心墙。
    function span(a,b,width,thickness,top=false){
      const [x,y,z]=point(...a),[X,Y,Z]=point(...b);
      const dx=X-x,dy=Y-y,dz=Z-z,run=Math.hypot(dx,dz),h=thickness*scale;
      const part=cityPart((x+X)/2,(z+Z)/2,width*scale,Math.hypot(run,dy),
        (y+Y-h)/2,h,Math.atan2(dx,dz),false,CITYPARTS.current(),Math.atan2(dy,run));
      if(part&&top)part.parkTop=true;
    }
    function rail(col,r,path,sides=7){
      wire(col,r,path,sides);
      for(let j=1;j<path.length;j++){
        const a=path[j-1],b=path[j],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const run=Math.hypot(dx,dz);
        if(run<.001){
          solid(a[0],Math.min(a[1],b[1]),a[2],2*r,Math.abs(dy),2*r,true,false);
          continue;
        }
        const count=Math.max(1,Math.ceil(Math.min(run/.095,Math.abs(dy)/.18)));
        const at=t=>[a[0]+dx*t,a[1]+dy*t,a[2]+dz*t];
        for(let i=0;i<count;i++)span(at(i/count),at((i+1)/count),2*r,2*r);
      }
    }
    return {point,stamp,solid,pad,lathe,wire,rail,span};
  }
  function finish(hex,material){
    const value=shade(C(hex),1);
    value.finish=SURFACE3.codes[material];
    return value;
  }
  const wrap=fn=>{
    const wrapped=CITYPARTS.wrap('park','fixture',fn);
    return (...args)=>args[0]?.local?fn(...args):wrapped(...args);
  };
  box=wrap(box);
  rotBox=wrap(rotBox);
  cyl=wrap(cyl);
  cone=wrap(cone);
  blob=wrap(blob);
  return {Buf, C, PAL, blob, box, cone, cyl, disc, flatQuad, glowDisc, hash2, mix, quad,
    finish, model, ringFlat, rotBox, shade, top, tri};
}

function parkMaterials() {
  const M = {};
  M.solid = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide
  });
  M.metal = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.38, metalness: 0.55, side: THREE.DoubleSide
  });
  M.flat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0.0, side: THREE.DoubleSide
  });
  /* 全局地贴：逐顶点 alpha 渐隐，transparent + depthWrite:false，不会切出硬边 */
  M.paint = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.86, metalness: 0.0, side: THREE.DoubleSide,
    transparent: true, depthWrite: false
  });
  M.water = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.18, metalness: 0.045, transparent: true, opacity: 0.82,
    side: THREE.DoubleSide, depthWrite: true
  });
  M.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // 海面着色会覆盖法线和水色。小池和弧形水束保留各自的高光、顶点色。
  SURFACE3.group(M,{solid:'mixedProp',metal:'metal',flat:'mixedProp',paint:'plaster',water:'glass'});
  M.mesh = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.15, side: THREE.DoubleSide,
    depthWrite: false
  });
  M.add = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.62, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  return M;
}
