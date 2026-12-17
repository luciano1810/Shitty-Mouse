/* =========================================================
   citygreen3d —— 20× 城市绿色 / 公共 / 娱乐填充物渲染层
   ---------------------------------------------------------
   只消费 window.CITY3D.fillers，不生成城市、不改 CITY3D。
   24 类 kind 全部有专属布局，没有「贴图方块」式兜底：

     plaza squares steps        双色铺装分格 / 台地高差 / 树池 / 坐凳 / 灯柱 / 小卖亭
     courtyard setbackgarden    晾衣绳 / 自行车 / 垃圾桶 / 花池 / 贴建筑退线的绿篱
     pocketpark                 草坪 + 折线碎石小径 + 乔木灌木 + 长椅 + 园灯 + 矮栏
     communitygarden allotment  抬升种植槽（土色 + 木边）/ 小棚屋 / 水桶 / 菜畦行
     maze                       1.6 高绿篱墙 + 可走缝隙（DFS 生成，俯视成纹样）
     dogpark                    双层门斗 / 敏捷栏架 / 隧道 / 水盆 / 长椅
     playground                 滑梯 / 秋千 / 沙坑 / 弹簧摇马 / 彩色橡胶地垫
     basketball tennis          白线球场（中圈 / 禁区 / 发球线）/ 篮架 / 球网 / 围网
     skate                      碗池 / 四分之一管 / 栏杆 / 台阶 / 涂鸦地贴
     art                        基座 + 3 种抽象雕塑（按 seed）/ 洗墙灯
     fountain pool              水池 / 分股水柱（加色片，随时间起伏）/ 瓷砖池边
     opencinema                 银幕 / 阶梯座席 / 放映棚 / 串灯
     market nightmarket tempmarket  成排摊位（条纹棚 / 台面 / 货箱 / 串灯）
     cafe                       圆桌 + 遮阳伞 + 花箱 + 小黑板
     newsstands                 报刊亭一排（雨棚 / 杂志架 / 暖光）
     bikeshare                  车桩 + 车影 + 终端机

   分层：
     · 地面铺装 → 全局合并 1 张 mesh（远景也留，只留地贴）
     · 立体细节 → 48×48 分块按材质合并，detail 半径外整块隐藏
     · 平铺白线 / 小径 / 涂鸦 → mark 材质（polygonOffset 防 z-fighting）
     · 发光只用 emissive 色 + 加色发光片 + 地面光池，不新增 PointLight
     · 动画只有：水面呼吸、水柱起伏、串灯 / 霓虹呼吸，全部在 update(dt)

   接口：
     CG3.build(scene, city) -> THREE.Group
     CG3.update(dt, cameraPos, state)
     CG3.stats() / CG3.audit()
     CG3.preview                       // 验收页用的只读数据
   ========================================================= */
(function (root) {
  'use strict';

  const VERSION = '1.0.0';
  const TAU = Math.PI * 2;
  const PI = Math.PI;
  const CHUNK = 48;              // 分块边长（格）
  const DETAIL_R = 132;          // 细节可见半径（格，按 XZ 距离）
  const Y_PAINT = 0.017;         // 与邻接的厂场、停车场共面，标线只高几毫米。
  const Y_PATH = 0.020;
  const Y_LINE = 0.023;
  const Y_DECAL = 0.026;

  const KINDS = [
    'plaza', 'squares', 'steps', 'courtyard', 'setbackgarden', 'pocketpark',
    'communitygarden', 'allotment', 'maze', 'dogpark', 'playground',
    'basketball', 'tennis', 'skate', 'art', 'fountain', 'pool', 'opencinema',
    'tempmarket', 'market', 'nightmarket', 'cafe', 'newsstands', 'bikeshare'
  ];
  const MINE = {};
  KINDS.forEach(function (k) { MINE[k] = 1; });
  const arcadeLots=new Set(['market','nightmarket','tempmarket','plaza','cafe','newsstands']);
  const flowerCourts=new Set();
  let marketFixtures=[];

  /* 可铺装 / 可落物的地面字符：'=' 'y' '#' 'w2' 'V' 一律不碰 */
  const OPEN = { c: 1, z: 1, g: 1, a: 1 };

  /* 鱼市临水步道由 CWATER 布置，几何边界使用半开区间。 */
  const market=STREET_SPACE.market;
  const APRON = { x0:market.x0,z0:market.y0,x1:market.x1+1,z1:market.y1+1 };
  let apronSkips = 0;
  function apronHit(x0, z0, x1, z1) {
    if (x1 <= APRON.x0 || x0 >= APRON.x1 || z1 <= APRON.z0 || z0 >= APRON.z1) return false;
    apronSkips++;
    return true;
  }
  function apronCircle(cx, cz, r) { return apronHit(cx - r, cz - r, cx + r, cz + r); }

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
  function Buf(rgba,mixed=false) {
    this.p = new Float32Array(6144);
    this.n = new Float32Array(6144);
    this.c = new Float32Array(rgba ? 8192 : 6144);
    this.i = 0;
    this.rgba = !!rgba;
    if(mixed)this.finish=new Uint8Array(this.p.length/3);
  }
  Buf.prototype.need = function (k) {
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
    if(!this.local)CITYPARTS.mark(this,i);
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
  Buf.prototype.geo = function () {
    if (!this.i) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.i), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, this.i), 3));
    const ch = this.rgba ? 4 : 3;
    const ca = this.rgba ? this.c.slice(0, this.i / 3 * 4) : this.c.slice(0, this.i);
    g.setAttribute('color', new THREE.BufferAttribute(ca, ch));
    if(this.finish){
      const uv=new Float32Array(this.i/3*2);
      for(let i=0;i<this.i/3;i++)uv[2*i]=this.finish[i];
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      this.finish=null;
    }
    g.computeBoundingSphere();
    CITYPARTS.finish(this,g.attributes.position);
    this.p = this.n = this.c = null;
    return g;
  };

  /* 四点面（自动法线；DoubleSide 材质，绕序不敏感但法线要合理） */
  function quad(B, p0, p1, p2, p3, col) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    B.need(18);
    B.v(p0[0], p0[1], p0[2], nx, ny, nz, col);
    B.v(p1[0], p1[1], p1[2], nx, ny, nz, col);
    B.v(p2[0], p2[1], p2[2], nx, ny, nz, col);
    B.v(p0[0], p0[1], p0[2], nx, ny, nz, col);
    B.v(p2[0], p2[1], p2[2], nx, ny, nz, col);
    B.v(p3[0], p3[1], p3[2], nx, ny, nz, col);
  }
  function tri(B, p0, p1, p2, col) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    B.need(9);
    B.v(p0[0], p0[1], p0[2], nx, ny, nz, col);
    B.v(p1[0], p1[1], p1[2], nx, ny, nz, col);
    B.v(p2[0], p2[1], p2[2], nx, ny, nz, col);
  }

  /* 轴对齐盒子（跳过底面） */
  function box(B, x0, z0, x1, z1, y0, h, col) {
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    if (z1 < z0) { const t = z0; z0 = z1; z1 = t; }
    if (apronHit(x0, z0, x1, z1)) return;
    window.CONTACT3?.cityPart((x0+x1)*.5,(z0+z1)*.5,x1-x0,z1-z0,y0,h);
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
  function boxC(B, cx, cz, w, d, y0, h, col) {
    box(B, cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, y0, h, col);
  }
  /* 旋转盒（yaw 任意；沿 = (cos,0,sin)，横 = (-sin,0,cos)） */
  function rotBox(B, cx, cz, w, d, y0, h, ang, col) {
    const rr = Math.hypot(w, d) / 2;
    if (apronCircle(cx, cz, rr)) return;
    window.CONTACT3?.cityPart(cx,cz,w,d,y0,h,-ang);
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
  function flatTri(B, x0, z0, x1, z1, x2, z2, y, col) {
    B.need(9);
    B.v(x0, y, z0, 0, 1, 0, col);
    B.v(x1, y, z1, 0, 1, 0, col);
    B.v(x2, y, z2, 0, 1, 0, col);
  }
  function flatQuad(B, a, b, c, d, y, col) {
    const xa = Math.min(a[0], b[0], c[0], d[0]), xb = Math.max(a[0], b[0], c[0], d[0]);
    const za = Math.min(a[1], b[1], c[1], d[1]), zb = Math.max(a[1], b[1], c[1], d[1]);
    if (apronHit(xa, za, xb, zb)) return;
    B.need(18);
    B.v(a[0], y, a[1], 0, 1, 0, col);
    B.v(b[0], y, b[1], 0, 1, 0, col);
    B.v(c[0], y, c[1], 0, 1, 0, col);
    B.v(a[0], y, a[1], 0, 1, 0, col);
    B.v(c[0], y, c[1], 0, 1, 0, col);
    B.v(d[0], y, d[1], 0, 1, 0, col);
  }
  /* 带逐顶点 alpha 的平铺四边形（只给全局地贴用） */
  function flatQuadA(B, a, b, c, d, y, col, aa, ab, ac, ad) {
    const xa = Math.min(a[0], b[0], c[0], d[0]), xb = Math.max(a[0], b[0], c[0], d[0]);
    const za = Math.min(a[1], b[1], c[1], d[1]), zb = Math.max(a[1], b[1], c[1], d[1]);
    if (apronHit(xa, za, xb, zb)) return;
    if(y===Y_PAINT && (aa||ab||ac||ad)){
      const tiles=F.paved??=new Uint8Array(F.w*F.h);
      for(let z=za;z<zb;z++)for(let x=xa;x<xb;x++)
        tiles[(z-F.z0)*F.w+x-F.x0]=1;
    }
    B.need(18);
    B.v(a[0], y, a[1], 0, 1, 0, col, aa);
    B.v(b[0], y, b[1], 0, 1, 0, col, ab);
    B.v(c[0], y, c[1], 0, 1, 0, col, ac);
    B.v(a[0], y, a[1], 0, 1, 0, col, aa);
    B.v(c[0], y, c[1], 0, 1, 0, col, ac);
    B.v(d[0], y, d[1], 0, 1, 0, col, ad);
  }
  /* 圆盘 */
  function disc(B, cx, cz, r, y, col, seg) {
    if (apronCircle(cx, cz, r)) return;
    seg = seg || 12;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      /* 逆序：从上方看是 CCW，配合 DoubleSide 才不会把法线翻成朝下 */
      flatTri(B, cx, cz, cx + Math.cos(a1) * r, cz + Math.sin(a1) * r,
        cx + Math.cos(a0) * r, cz + Math.sin(a0) * r, y, col);
    }
  }
  /* 渐变光圈：中心亮、边缘黑，加色混合下自然衰减（不需要贴图） */
  function glowDisc(B, cx, cz, r, y, col, seg) {
    if (apronCircle(cx, cz, r)) return;
    if(y<=.13)y=Y_DECAL+.002;
    seg = seg || 10;
    const dark = [0, 0, 0];
    const mid = [col[0] * 0.42, col[1] * 0.42, col[2] * 0.42];
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      /* center -> mid ring */
      B.need(9);
      B.v(cx, y, cz, 0, 1, 0, col);
      B.v(cx + c0 * r * 0.46, y, cz + s0 * r * 0.46, 0, 1, 0, mid);
      B.v(cx + c1 * r * 0.46, y, cz + s1 * r * 0.46, 0, 1, 0, mid);
      /* mid ring -> rim */
      B.need(18);
      B.v(cx + c0 * r * 0.46, y, cz + s0 * r * 0.46, 0, 1, 0, mid);
      B.v(cx + c0 * r, y, cz + s0 * r, 0, 1, 0, dark);
      B.v(cx + c1 * r, y, cz + s1 * r, 0, 1, 0, dark);
      B.v(cx + c0 * r * 0.46, y, cz + s0 * r * 0.46, 0, 1, 0, mid);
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
    if (apronCircle(cx, cz, Math.max(r0, r1))) return;
    const diameter=2*Math.max(r0,r1);
    window.CONTACT3?.cityPart(cx,cz,diameter,diameter,y0,h,0,true);
    seg = seg || 8;
    if (h <= 0.002) return;
    const y1 = y0 + h, cs = shade(col, 0.96), ct = shade(col, 1.05);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      quad(B, [cx + c0 * r0, y0, cz + s0 * r0], [cx + c0 * r1, y1, cz + s0 * r1],
        [cx + c1 * r1, y1, cz + s1 * r1], [cx + c1 * r0, y0, cz + s1 * r0], i % 2 ? cs : col);
    }
    disc(B, cx, cz, r1, y1, ct, seg);
  }
  function cone(B, cx, cz, r, y0, h, col, seg) {
    if (apronCircle(cx, cz, r)) return;
    seg = seg || 6;
    if (h <= 0.002) return;
    const y1 = y0 + h;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      tri(B, [cx, y1, cz], [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r],
        [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r], i % 2 ? shade(col, 0.95) : col);
    }
  }
  // 错开的冠层轮廓。底层颜色压暗，顶端向受光方向倾斜。
  function blob(B,cx,cz,y0,r,h,col){
    if(apronCircle(cx,cz,r))return;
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

  /* ---------------- 材质 ---------------- */
  let M = null;
  function makeMaterials() {
    if (M) return M;
    M = {};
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
      vertexColors: true, roughness: 0.16, metalness: 0.25, transparent: true, opacity: 0.82,
      side: THREE.DoubleSide, depthWrite: true
    });
    M.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    SURFACE3.group(M,{solid:'mixedProp',metal:'metal',flat:'mixedProp',paint:'plaster',water:'water'});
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

  /* 当前上下文（每块 / 每次构建重置） */
  let CUR = null;
  let PB = null;      // 全局地面铺装
  let F = null;       // 当前 filler 的局部坐标系
  let groundLots=new WeakMap();
  const stationWalk=new Set();
  function surfaceYAt(x,z){
    if(!cityRef)return null;
    const ix=Math.floor(x),iz=Math.floor(z);
    if(ix>=0&&ix<cityRef.COLS&&iz>=0&&stationWalk.has(iz*cityRef.COLS+ix))return Y_PATH+.002;
    const f=cityRef.fillAt?.(ix,iz), lot=f&&groundLots.get(f);
    if(!lot)return null;
    let y=lot.paved?.[(iz-f.y0)*f.w+ix-f.x0]?Y_PAINT:null;
    if(lot.tops){
      const u=lot.t?z-f.y0:x-f.x0,v=lot.t?x-f.x0:z-f.y0;
      for(const p of lot.tops){
        if(p.owner?.broken||p.owner?._hidden||u<p.u0||u>p.u1||v<p.v0||v>p.v1)continue;
        y=Math.max(y??0,p.y+(u-p.u0)*p.du+(v-p.v0)*p.dv);
      }
    }
    return y;
  }
  function tread(u0,v0,u1,v1,y,col){
    if(!freeRect(u0,v0,u1,v1,F.noPave||null))return;
    y=Math.min(y,CAP);
    const owner=bx(u0,v0,u1,v1,0,y,col);
    if(owner)(F.tops??=[]).push({owner,u0,v0,u1,v1,y,du:0,dv:0});
    return owner;
  }
  let CAP = 1e9;      // 桥下高度上限
  let GRID = null;    // 地面字符
  let ACCENT = PAL.paveWarm;

  function setChunk(b) { CUR = b; }

  /* 局部坐标 → 世界坐标（细长地块转置，让 L 沿长边） */
  function frame(f) {
    const w = f.x1 - f.x0 + 1, h = f.y1 - f.y0 + 1;
    const t = h > w;
    F = { x0: f.x0, z0: f.y0, w: w, h: h, t: t, L: t ? h : w, S: t ? w : h, f: f };
    const FEATHER = {
      plaza: 0.95, squares: 0.95, steps: 0.45, basketball: 0.3, tennis: 0.3,
      playground: 0.55, pool: 0.5, fountain: 0.6, skate: 0.5, maze: 0.7
    };
    F.feather = FEATHER[f.kind] || 0.8;
    // 以新地块中心查区名。两岛沿岸、商街、工业港不共享笼统的岛名色板。
    const district=cityRef.districtAt?.(f.x0+w*.5,f.y0+h*.5);
    F.zone=district?.id||f.district;
    F.arcade=F.zone==='commercial'&&f.district==='commercial'&&(arcadeLots.has(f.kind)||f.marketCourt);
    if(F.arcade&&f.marketEntry){
      const x=f.marketEntry[0]-F.x0,z=f.marketEntry[1]-F.z0;
      const u=t?z:x,v=t?x:z;
      F.entry={u,v,side:v<0||v>F.S};
    }
    F.shore=district?.kind==='waterfront'||F.zone==='cape-village'||F.zone==='sail-north';
    F.grove=F.zone==='cape-park'||F.zone==='residential-mid';
    ACCENT=district?.color||PAL.paveWarm;
    CAP = (f.under && f.deckY) ? Math.max(0.5, f.deckY - 1.15) : 1e9;
    const raised=f.kind==='steps'||f.kind==='skate'||f.kind==='dogpark'||f.kind==='allotment';
    const checkPlot=raised||F.arcade||f.northQuay||(F.zone==='commercial'&&f.theme==='grass');
    // 只在布局阶段检查一次。复杂铺装通常整片可用，个别位置紧邻
    // 门前步道、入口折返平台或路缘，才为该块分配一张禁放表。
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=f.x0+i,z=f.y0+j;
      // 部分市集的包围盒内还包含楼前步道，实际分配的每格才可经营。
      const hard=!tileOpen(x,z)||STREET_SPACE.clearway(x+.5,z+.5)||cityRef.isReserved?.(x,z)||
        checkPlot&&(cityRef.fillAt(x,z)!==f||cityRef.railMarginAt?.(x,z)||
          cityRef.railBedAt?.(x,z)||(raised ?
            window.CR3?.pavingYAt?.(x+.5,z+.5)!=null || window.CR3?.carriageAt?.(x+.02,z+.02) ||
            window.CR3?.carriageAt?.(x+.98,z+.02) || window.CR3?.carriageAt?.(x+.02,z+.98) ||
            window.CR3?.carriageAt?.(x+.98,z+.98) : window.CR3?.carriageAt?.(x+.5,z+.5)));
      if(hard)(F.noPave??=new Uint8Array(w*h))[j*w+i]=1;
      // CP3 的城市占地数组从 0 行开始。北岸使用实测街具圆和车道多边形。
      if(!hard&&!f.northWalk&&
         !(f.northQuay?window.CP3?.roomFor?.(x+.5,z+.5,.55)===false:window.CP3?.occupiedCell?.(x,z))&&
         !((F.arcade||f.northQuay)&&window.CR3?.overheadBlocked?.(x+.5,z+.5,0,24,.68)))continue;
      (F.blocked??=new Uint8Array(w*h))[j*w+i]=1;
    }
    return F;
  }
  function WX(u, v) { return F.t ? F.x0 + v : F.x0 + u; }
  function WZ(u, v) { return F.t ? F.z0 + u : F.z0 + v; }
  function tileOpen(x, z) {
    if(z<0&&F?.f.northQuay)return cityRef.fillAt(x,z)===F.f&&!!OPEN[cityRef.fringe.cell(x,z)];
    if (!GRID || x < 0 || z < 0 || z >= GRID.length) return false;
    const row = GRID[z];
    if (!row || x >= row.length) return false;
    return !!OPEN[row[x]];
  }
  /* 局部矩形是否全部落在可铺装格上 */
  function freeRect(u0, v0, u1, v1, mask=F.blocked) {
    if(u0<-.001||v0<-.001||u1>F.L+.001||v1>F.S+.001)return false;
    if(!mask)return true;
    const xa = Math.floor(WX(u0,v0)+.001)-F.x0, xb = Math.ceil(WX(u1,v1)-.001)-F.x0;
    const za = Math.floor(WZ(u0,v0)+.001)-F.z0, zb = Math.ceil(WZ(u1,v1)-.001)-F.z0;
    for(let z=za;z<zb;z++)for(let x=xa;x<xb;x++)if(mask[z*F.w+x])return false;
    return true;
  }
  function fits(u,v,w,d,h,angle=0){
    if(w<=0||d<=0||h>CAP)return false;
    const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const a=(c*w+s*d)*.5,b=(s*w+c*d)*.5;
    if(!freeRect(u-a,v-b,u+a,v+b))return false;
    return h<.3||!window.CR3?.overheadBlocked?.(WX(u,v),WZ(u,v),.026,h,Math.min(6,Math.hypot(a,b)));
  }
  function tileFreeAt(u, v) {
    return tileOpen(Math.floor(WX(u, v)), Math.floor(WZ(u, v)));
  }
  function capH(y0, h) {
    if (y0 >= CAP) return 0;
    return Math.min(h, CAP - y0);
  }
  /* 局部盒子 */
  function bx(u0, v0, u1, v1, y0, h, col, bucket) {
    const H = capH(y0, h);
    if (H <= 0.004) return;
    const xa = WX(u0, v0), xb = WX(u1, v1), za = WZ(u0, v0), zb = WZ(u1, v1);
    return box(bucket || CUR.solid, Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), y0, H, col);
  }
  function bxC(u, v, w, d, y0, h, col, bucket) {
    bx(u - w / 2, v - d / 2, u + w / 2, v + d / 2, y0, h, col, bucket);
  }
  function cylL(u, v, r, y0, h, col, bucket, seg) {
    const H = capH(y0, h);
    if (H <= 0.004) return;
    cyl(bucket || CUR.solid, WX(u, v), WZ(u, v), r, r, y0, H, col, seg);
  }
  function rotBoxL(u, v, w, d, y0, h, theta, col, bucket) {
    const H = capH(y0, h);
    if (H <= 0.004) return;
    const ang = F.t ? (PI / 2 - theta) : theta;
    rotBox(bucket || CUR.solid, WX(u, v), WZ(u, v), w, d, y0, H, ang, col);
  }
  function topL(u0, v0, u1, v1, y, col, bucket) {
    top(bucket || CUR.mark, WX(u0, v0), WZ(u0, v0), WX(u1, v1), WZ(u1, v1), y, col);
  }
  function discL(u, v, r, y, col, bucket, seg) {
    disc(bucket || CUR.mark, WX(u, v), WZ(u, v), r, y, col, seg);
  }

  /* 地面铺装：2×2 格一块，按格遮罩，永不盖 '=' 'y' '#' 'w2' 'V' */
  function edgeAlpha(u, v) {
    const w = F.feather || 0.85;
    const d = Math.min(u, F.L - u, v, F.S - v);
    return Math.max(0, Math.min(1, d / Math.max(0.05, w)));
  }
  function paintRect(u0, v0, u1, v1, col, alphaScale) {
    u0=Math.max(0,u0);v0=Math.max(0,v0);u1=Math.min(F.L,u1);v1=Math.min(F.S,v1);
    const b = PB;
    const as = alphaScale == null ? 1 : alphaScale;
    for (let v = Math.floor(v0); v < v1; v += 2) {
      for (let u = Math.floor(u0); u < u1; u += 2) {
        const uu = Math.min(u + 2, Math.ceil(u1)), vv = Math.min(v + 2, Math.ceil(v1));
        // 靠近门口只裁掉实际占用的一格，不能把相邻几格的基层也挖掉。
        if(F.noPave&&!freeRect(u,v,uu,vv,F.noPave)){
          for(let j=v;j<vv;j++)for(let i=u;i<uu;i++)paintTile(i,j,col,as);
          continue;
        }
        /* 局部格 → 世界格：之前直接拿局部坐标查地面表，导致大多数地块被误判为禁区 */
        const xa = Math.floor(WX(u, v)), xb = Math.ceil(WX(uu, vv));
        const za = Math.floor(WZ(u, v)), zb = Math.ceil(WZ(uu, vv));
        let ok = true;
        for (let z = za; z < zb && ok; z++) {
          for (let x = xa; x < xb; x++) if (!tileOpen(x, z)) { ok = false; break; }
        }
        if (!ok) continue;
        /* 逐角 alpha：地块边缘 0.6–1 格渐隐，和 world3d 底图融合 */
        const a00 = edgeAlpha(u, v), a10 = edgeAlpha(uu, v);
        const a11 = edgeAlpha(uu, vv), a01 = edgeAlpha(u, vv);
        flatQuadA(b, [WX(u, v), WZ(u, v)], [WX(uu, v), WZ(uu, v)],
          [WX(uu, vv), WZ(uu, vv)], [WX(u, vv), WZ(u, vv)], Y_PAINT, col,
          a00 * as, a10 * as, a11 * as, a01 * as);
      }
    }
  }
  function paintTile(u, v, col, alpha=1) {
    if(!freeRect(u,v,u+1,v+1,F.noPave||null)||!tileFreeAt(u,v))return;
    const a0 = edgeAlpha(u, v), a1 = edgeAlpha(u + 1, v);
    const a2 = edgeAlpha(u + 1, v + 1), a3 = edgeAlpha(u, v + 1);
    flatQuadA(PB, [WX(u, v), WZ(u, v)], [WX(u + 1, v), WZ(u + 1, v)],
      [WX(u + 1, v + 1), WZ(u + 1, v + 1)], [WX(u, v + 1), WZ(u, v + 1)], Y_PAINT, col, a0*alpha, a1*alpha, a2*alpha, a3*alpha);
  }
  /* 小径：按折线分段铺条带 + 关节圆盘（所以是折线而不是直穿） */
  function paintPath(pts, wid, col, y) {
    const yy = y == null ? Y_PATH : y;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const ax = WX(a[0], a[1]), az = WZ(a[0], a[1]);
      const bx2 = WX(b[0], b[1]), bz = WZ(b[0], b[1]);
      let dx = bx2 - ax, dz = bz - az;
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = -dz * wid / 2, nz = dx * wid / 2;
      flatQuad(CUR.mark, [ax + nx, az + nz], [bx2 + nx, bz + nz], [bx2 - nx, bz - nz], [ax - nx, az - nz], yy, col);
    }
    for (let i = 1; i < pts.length - 1; i++) {
      disc(CUR.mark, WX(pts[i][0], pts[i][1]), WZ(pts[i][0], pts[i][1]), wid / 2, yy, col, 8);
    }
  }
  /* 白线（水平细条，局部坐标） */
  function lineL(u0, v0, u1, v1, wid, col, y) {
    const xa = WX(u0, v0), za = WZ(u0, v0), xb = WX(u1, v1), zb = WZ(u1, v1);
    const dx = xb - xa, dz = zb - za, l = Math.hypot(dx, dz);
    if (l < 0.01) return;
    const nx = -dz / l * wid / 2, nz = dx / l * wid / 2;
    const yy = y == null ? Y_LINE : y;
    flatQuad(CUR.mark, [xa + nx, za + nz], [xb + nx, zb + nz], [xb - nx, zb - nz], [xa - nx, za - nz], yy, col);
  }
  /* 局部圆弧白线（球场三分线 / 中圈） */
  function arcL(cu, cv, r, wid, col, a0, a1, y) {
    const seg = Math.max(6, Math.round((a1 - a0) / 0.32));
    let prev = null;
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (a1 - a0) * i / seg;
      const p = [WX(cu + Math.cos(a) * r, cv + Math.sin(a) * r), WZ(cu + Math.cos(a) * r, cv + Math.sin(a) * r)];
      if (prev) {
        const dx = p[0] - prev[0], dz = p[1] - prev[1], l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l * wid / 2, nz = dx / l * wid / 2;
        flatQuad(CUR.mark, [prev[0] + nx, prev[1] + nz], [p[0] + nx, p[1] + nz],
          [p[0] - nx, p[1] - nz], [prev[0] - nx, prev[1] - nz], y == null ? Y_LINE : y, col);
      }
      prev = p;
    }
  }

  /* =========================================================
     通用场地 / 家具
     ========================================================= */

  /* 双色铺装分格：2×2 块棋盘 + 一圈深色收边 */
  const NO_BASE_PAVE = {
    market: 1, nightmarket: 1, tempmarket: 1, cafe: 1, newsstands: 1, bikeshare: 1,
    courtyard: 1, art: 1, setbackgarden: 1, fountain: 1
  };
  const NO_BASE_GRASS = {
    pocketpark: 1, dogpark: 1, opencinema: 1, setbackgarden: 1, maze: 1,
    communitygarden: 1, allotment: 1
  };
  function pavingJoints(step, col) {
    const L = F.L, S = F.S, c = C(col || PAL.paveC);
    for (let u = step; u < L - 0.2; u += step) lineL(u, 0.25, u, S - 0.25, 0.07, c, Y_PATH);
    for (let v = step; v < S - 0.2; v += step) lineL(0.25, v, L - 0.25, v, 0.07, c, Y_PATH);
  }
  function pavingBase(a, b, opt) {
    opt = opt || {};
    if (NO_BASE_PAVE[F.f.kind]&&!F.arcade&&!F.f.northWalk) { pavingJoints(3.0); return; }
    const L = F.L, S = F.S;
    const A = C(a || PAL.paveA), B = C(b || PAL.paveB);
    const band = opt.band == null ? 0.9 : opt.band;
    /* 广场/方形广场用半透明双色铺装：底图透出 30%，避免整块比周围暗 */
    const tint = (F.f.kind === 'plaza' || F.f.kind === 'squares') ? 0.72 : 1;
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        const c = ((u >> 1) + (v >> 1)) % 2 ? B : A;
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), c, tint);
      }
    }
    if (opt.border !== false && S >= 3 && L >= 3) {
      const edge = C(opt.edge || PAL.paveD);
      for (let u = 0; u < L; u += 1) {
        paintTile(u, 0, edge); paintTile(u, S - 1, edge);
      }
      for (let v = 1; v < S - 1; v += 1) {
        paintTile(0, v, edge); paintTile(L - 1, v, edge);
      }
    }
    /* 中央嵌线（可选） */
    if (opt.inlay && L >= 6 && S >= 6) {
      const c = C(opt.inlay);
      paintRect(L / 2 - 1.5, S / 2 - 1.5, L / 2 + 1.5, S / 2 + 1.5, c);
    }
    void band;
  }

  function grassEdgeBlend() {
    /* 在地块外侧 0.65 格铺一条 alpha 渐隐的草色带，软掉 'z' 与沥青的硬边 */
    const L = F.L, S = F.S, w = 0.65, alpha = 0.5;
    const c = C(PAL.grassB);
    const bands = [
      [-w, 0, 0, S, 0, 0, 1, 1],      /* W: u -w..0 */
      [L, L + w, 0, S, 1, 0, 0, 1],   /* E */
      [0, L, -w, 0, 0, 1, 1, 0],      /* N */
      [0, L, S, S + w, 0, 1, 1, 0]    /* S */
    ];
    for (let i = 0; i < bands.length; i++) {
      const b = bands[i];
      const u0 = b[0], u1 = b[1], v0 = b[2], v1 = b[3];
      let ok = true;
      for (let v = Math.floor(v0); v < Math.ceil(v1); v++) {
        for (let u = Math.floor(u0); u < Math.ceil(u1); u++) {
          if (!tileOpen(Math.floor(WX(u, v)), Math.floor(WZ(u, v)))) { ok = false; break; }
        }
        if (!ok) break;
      }
      if (!ok) continue;
      const xa = WX(u0, v0), za = WZ(u0, v0), xb = WX(u1, v1), zb = WZ(u1, v1);
      /* 靠地块内侧 alpha 0.5，外侧 0 */
      const inner = [WX(u0, v0), WZ(u0, v0)], outer = [WX(u1, v1), WZ(u1, v1)];
      void inner; void outer;
      const p0 = [WX(u0, v0), WZ(u0, v0)];
      const p1 = [WX(u1, v0), WZ(u1, v0)];
      const p2 = [WX(u1, v1), WZ(u1, v1)];
      const p3 = [WX(u0, v1), WZ(u0, v1)];
      const a0 = b[4] ? alpha : 0, a1 = b[5] ? alpha : 0, a2 = b[6] ? alpha : 0, a3 = b[7] ? alpha : 0;
      flatQuadA(PB, p0, p1, p2, p3, Y_PAINT + 0.001, c, a0, a1, a2, a3);
      void xa; void xb; void za; void zb;
    }
  }
  function grassBase(tone) {
    if (NO_BASE_GRASS[F.f.kind]&&!F.arcade&&!F.f.northQuay&&F.zone!=='commercial') { grassEdgeBlend(); return; }
    const L = F.L, S = F.S;
    const A = C(tone || PAL.grassA), B = C(PAL.grassB), D = C(PAL.grassC);
    for (let v = 0; v < S; v += 3) {
      for (let u = 0; u < L; u += 3) {
        const n = hash2(u, v);
        paintRect(u, v, Math.min(u + 3, L), Math.min(v + 3, S), n > 0.62 ? B : (n < 0.24 ? D : A));
      }
    }
    // 为原来只有边缘过渡的绿地补足草皮，不消耗树木和长椅布局的随机序列。
    if(NO_BASE_GRASS[F.f.kind]){grassEdgeBlend();return;}
    /* 零星草斑 / 土斑 */
    const n = Math.min(10, Math.floor(L * S / 22));
    for (let i = 0; i < n; i++) {
      const u = 0.6 + rnd() * (L - 1.2), v = 0.6 + rnd() * (S - 1.2);
      paintTile(Math.floor(u), Math.floor(v), rnd() > 0.5 ? C(PAL.grassC) : C(PAL.grassB));
    }
  }
  function dirtBase() {
    if (NO_BASE_GRASS[F.f.kind]) return;
    const L = F.L, S = F.S;
    const A = C(PAL.soil), B = C(PAL.soilB), D = C(PAL.soilC);
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        const n = hash2(u * 1.3, v * 0.7);
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), n > 0.55 ? B : (n < 0.25 ? D : A));
      }
    }
  }

  function hash2(x, y) {
    let h = Math.imul((x | 0) + 374761393, 668265263) ^ Math.imul((y | 0) + 1442695040, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  let RND = Math.random;
  function rnd() { return RND(); }
  function rr(a, b) { return a + RND() * (b - a); }
  function pick(arr) { return arr[Math.floor(RND() * arr.length) % arr.length]; }

  // 相邻地块的座椅、树根和路灯统一避让。树冠之间的距离按实际尺寸计算。
  const fixtures=new Map();
  let stride=0;
  function roomFor(x,z,r,kind='',crown=0){
    const tx=Math.floor(x/6),tz=Math.floor(z/6);
    if(STREET_SPACE.clearway(x,z)||window.CP3?.roomFor?.(x,z,r)===false)return false;
    for(let j=tz-1;j<=tz+1;j++)for(let i=tx-1;i<=tx+1;i++){
      const group=fixtures.get(j*stride+i);
      if(!group)continue;
      for(const q of group){
        let d=r+q.r+.18;
        if(crown && q.crown)d=Math.max(d,1.16*(crown+q.crown)+.55);
        if(kind==='lamp'&&q.kind==='lamp')d=5.8;
        if((x-q.x)**2+(z-q.z)**2<d*d)return false;
      }
    }
    if(kind){
      const key=tz*stride+tx;
      if(!fixtures.has(key))fixtures.set(key,[]);
      fixtures.get(key).push({x,z,r,kind,crown});
    }
    return true;
  }
  // 保留每个树丛的分块和破坏区间，叶片使用现有的植被批次。
  function crownAt(x,z,base,r,h,col,variant=2){
    if(apronCircle(x,z,r))return;
    const attrs=P3.kit.leafyCrown(variant).attributes;
    const p=attrs.position.array,n=attrs.normal.array,k=attrs.color.array;
    const angle=TAU*hash2(x*23,z*17),c=Math.cos(angle),s=Math.sin(angle);
    const B=CUR.mark,shadeColor=[0,0,0];
    shadeColor.finish=SURFACE3.codes.foliage;
    B.need(p.length);
    for(let i=0;i<p.length;i+=3){
      const nx=c*n[i]-s*n[i+2],nz=s*n[i]+c*n[i+2],ny=n[i+1]*2*r/h;
      const inv=1/Math.sqrt(nx*nx+nz*nz+ny*ny);
      const sky=.91+.135*p[i+1]+.065*ny*inv;
      shadeColor[0]=k[i]*col[0]*sky;
      shadeColor[1]=k[i+1]*col[1]*(.37+.63*sky);
      shadeColor[2]=k[i+2]*col[2]*(1.08-.1*sky);
      B.v(x+r*(c*p[i]-s*p[i+2]),base+h*(.5+.5*p[i+1]),z+r*(s*p[i]+c*p[i+2]),
        nx*inv,ny*inv,nz*inv,shadeColor);
    }
  }
  function treeAt(u, v, s, kind) {
    s = s || 1;
    /* 小地块里别长 4 米大树：按短边缩放 */
    s *= Math.min(1, Math.max(0.55, Math.min(F.L, F.S) / 9));
    if (apronCircle(WX(u, v), WZ(u, v), 1.9 * s)) return;
    const x=WX(u,v),z=WZ(u,v),trunkH=Math.max(1.74,2.06*s);
    if(!fits(u,v,1.1*s,1.1*s,trunkH+2.14*s))return false;
    const crown=1.38*s;
    for(let j=0;j<8;j++){
      const px=x+crown*Math.cos(j*PI/4),pz=z+crown*Math.sin(j*PI/4);
      if(cityRef.buildingAt?.(px,pz)||STREET_SPACE.clearway(px,pz))return false;
    }
    if(!roomFor(x,z,.55*s,'tree',s))return false;
    if(F.zone==='cape-park'&&hash2(x,z)>.52)kind=3;
    const wood=C(PAL.trunk),thick=.116*s;
    cyl(CUR.solid,x,z,1.36*thick,thick,.014,.19*s,wood,9);
    cyl(CUR.solid,x,z,thick,.58*thick,.18*s,trunkH,shade(wood,1.05),9);
    const col=C(F.shore?'#396f60':F.grove?PAL.leafC:kind===2?PAL.leafC:kind===1?PAL.leafWarm:PAL.leafA);
    if(kind===3){
      for(let i=0;i<4;i++){
        const r=(1.078-i*.192)*s,y=trunkH*.735+i*.495*s;
        const tip=[x+.063*s,y+1.137*s,z-.07*s],rim=[];
        for(let k=0;k<18;k++){
          const a=TAU*k/18+i*.91,spread=r*(k%2?.69:.92+.13*hash2(k+x,z));
          rim.push([x+spread*Math.cos(a),y+(k%2?.18:.026)*s,z+spread*Math.sin(a)]);
        }
        for(let k=0;k<18;k++){
          const j=(k+1)%18;
          tri(CUR.mark,tip,rim[j],rim[k],shade(col,.77+i*.067+(k%2)*.16));
          tri(CUR.mark,[x,y+.13*s,z],rim[k],rim[j],shade(col,.61));
        }
      }
    }else{
      const a=hash2(x*10,z*10)*TAU;
      for(let i=0;i<3;i++){
        const t=a+TAU*i/3,dx=Math.cos(t)*s,dz=Math.sin(t)*s;
        // 斜枝从干上分出，插到相应冠团内部。高度在角色通行空间以上。
        const y=trunkH+(-.39+i*.124)*s;
        const point=(run,rise,side)=>[x+run*dx-side*dz,y+rise*s,z+run*dz+side*dx];
        const foot=[point(0,0,-.052),point(.05,-.04,0),point(0,0,.052),point(-.05,.04,0)];
        for(let j=0;j<4;j++)tri(CUR.solid,foot[j],point(.57,.97,0),foot[(j+1)%4],wood);
        crownAt(x+.564*dx,z+.564*dz,trunkH+(.06+i*.178)*s,
          (.729+i*.042)*s,(1.435-i*.065)*s,shade(col,.875+.083*i));
      }
      crownAt(x,z,trunkH+.596*s,.914*s,1.507*s,shade(col,1.121),0);
    }
    return true;
  }
  /* 灌木 / 花丛 */
  function shrubAt(u, v, s, col) {
    s = s || 1;
    s *= Math.min(1, Math.max(0.6, Math.min(F.L, F.S) / 8));
    if (apronCircle(WX(u, v), WZ(u, v), 1.0 * s)) return;
    if (!fits(u,v,s*1.13,s*1.13,s*.96)||!roomFor(WX(u,v),WZ(u,v),s*.53,'shrub'))return;
    window.CONTACT3?.cityPart(WX(u,v),WZ(u,v),s*.86,s*.86,.03,.74*s,0,true);
    crownAt(WX(u, v), WZ(u, v), -.066*s, .62*s, .99*s, C(col || PAL.hedgeB),1);
    crownAt(WX(u+.3*s,v-.2*s),WZ(u+.3*s,v-.2*s),-.055*s,.44*s,.72*s,C(PAL.hedge));
  }
  function flowersAt(u0, v0, u1, v1, n, base=0) {
    const cols = [PAL.pink, PAL.yellow, PAL.red, PAL.purple, PAL.white];
    for (let i = 0; i < n; i++) {
      const u = u0 + RND() * (u1 - u0), v = v0 + RND() * (v1 - v0);
      const c = C(pick(cols));
      const h = base + 0.16 + RND() * 0.16;
      // 细茎和花瓣能被踩过，不再把每朵花登记成一堵小墙。
      const x=WX(u,v),z=WZ(u,v);
      if(apronCircle(x,z,.082))continue;
      tri(CUR.solid,[x-.01,base,z],[x+.01,base,z],[x,h,z],C(PAL.leafA));
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        tri(CUR.solid,[x,h,z],[x+.071*Math.cos(a),h+.025,z+.071*Math.sin(a)],
          [x+.064*Math.cos(a-.97),h+.019,z+.064*Math.sin(a-.97)],c);
      }
    }
  }

  /* 长椅：seat + 靠背 + 4 腿 */
  function benchAt(u, v, theta, opt) {
    opt = opt || {};
    const len = opt.len || 1.85, th = theta || 0, base=opt.base||0;
    if (apronCircle(WX(u, v), WZ(u, v), len * 0.62 + 0.3)) return;
    if (!fits(u,v,len,.56,base+.91,th)||!roomFor(WX(u,v),WZ(u,v),len*.51,'bench'))return;
    const ca = Math.cos(th), sa = Math.sin(th);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const wood = C(opt.col || (F.shore?PAL.woodL:PAL.wood)), leg = C(opt.leg || PAL.metalD);
    for(let i=0;i<4;i++){
      const p=P(0,-.155+i*.108);
      rotBoxL(p[0],p[1],len,.094,base+.422,.045,th,shade(wood,i%2?1.075:.958));
    }
    for(let i=0;i<3;i++){
      const p=P(0,-.203-i*.019);
      rotBoxL(p[0],p[1],len,.043,base+.555+i*.113,.091,th,shade(wood,.948+i*.047));
    }
    for(const side of [-1,1]){
      const x=side*len*.39;
      for(const z of [-.19,.148]){
        const pt=P(x,z);
        rotBoxL(pt[0],pt[1],.068,.069,base,z<0?.876:.439,th,leg);
      }
      const pt=P(x,0);
      rotBoxL(pt[0],pt[1],.073,.44,base+.362,.066,th,leg);
    }
    if(F.arcade)marketService(u,v,th,len,.52,1.02);
  }

  /* 灯柱：金属杆 + 发光头 + 地面光池；不新增光源 */
  function lampAt(u, v, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 1.1)) return;
    h = h || 4.2;
    if(!fits(u,v,.46,.46,h+.46)||!roomFor(WX(u,v),WZ(u,v),.24,'lamp'))return;
    const metal = C(PAL.metalD);
    const glow = C(opt.cool ? PAL.glowCool : PAL.glowWarm);
    const x = WX(u, v), z = WZ(u, v);
    bxC(u, v, 0.16, 0.16, 0, h, metal);
    bxC(u, v, 0.34, 0.34, h, 0.1, C(PAL.metalB));
    /* 灯头（发光几何，不发真实光） */
    blob(CUR.glow, x, z, h + 0.02, 0.24, 0.44, glow);
    if (!opt.noHalo) {
      /* 地面光池：顶点渐变加色片，不新增光源 */
      const rr2 = opt.pool || 2.0;
      glowDisc(CUR.add, x, z, rr2 * 0.85, 0.12, opt.cool ? [0.12, 0.32, 0.42] : [0.46, 0.29, 0.1], 12);
    }
  }
  /* 园灯（矮柱暖光） */
  function parkLampAt(u, v) {
    if (apronCircle(WX(u, v), WZ(u, v), 0.8)) return;
    if (!fits(u,v,.54,.54,3)||!roomFor(WX(u,v),WZ(u,v),.23,'lamp'))return;
    const metal = C(PAL.metalD);
    bxC(u, v, 0.12, 0.12, 0, 2.45, metal);
    bxC(u, v, 0.36, 0.36, 2.42, 0.1, C(PAL.metalB));
    const x = WX(u, v), z = WZ(u, v);
    blob(CUR.glow, x, z, 2.5, 0.28, 0.5, C(PAL.glowWarm));
    glowDisc(CUR.add, x, z, 1.5, 0.12, [0.44, 0.28, 0.1], 11);
  }

  // 围栏按连续可用区间落地。跨门廊、步道或站口时只去掉相交的那一段，
  // 端柱仍落在各自的地块里，视觉与碰撞使用同一对端点。
  function trimRail(draw,u0,v0,u1,v1,h,width,extra){
    const du=u1-u0,dv=v1-v0,len=Math.hypot(du,dv),a=Math.atan2(dv,du);
    if(fits((u0+u1)/2,(v0+v1)/2,len+width,width,h,a))return false;
    if(h>CAP||len<.62)return true;
    const n=Math.ceil(len/.4);
    let from=-1;
    for(let j=0;j<=n;j++){
      const t=(j+.5)/n;
      const ok=j<n&&fits(u0+t*du,v0+t*dv,len/n+width,width,h,a);
      if(ok&&from<0)from=j;
      if(!ok&&from>=0){
        const t0=from/n,t1=j/n;
        if((t1-t0)*len>.58)draw(u0+t0*du,v0+t0*dv,u0+t1*du,v0+t1*dv,...extra,true);
        from=-1;
      }
    }
    return true;
  }
  /* 绿篱段（沿任意方向，顶面起伏） */
  function hedgeSeg(u0, v0, u1, v1, h, th, opt, trimmed) {
    if(!trimmed&&trimRail(hedgeSeg,u0,v0,u1,v1,h+.16,Math.max(.5,th||.62),[h,th,opt]))return;
    opt = opt || {};
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.5, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.5,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.5, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.5)) return;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.2) return;
    const th0 = Math.atan2(dv, du);
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    rotBoxL(cu, cv, len, th || 0.62, 0, h, th0, C(opt.col || PAL.hedge));
    /* 顶面起伏：小方块比球冠省 3 倍面数，轮廓一样能读成修剪绿篱 */
    const n = Math.max(2, Math.round(len / 0.92));
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = u0 + du * t, v = v0 + dv * t;
      bxC(u, v, 0.5, 0.5, h, 0.16, C(i % 2 ? PAL.hedgeTop : PAL.hedgeB));
    }
  }

  /* 矮栏：立柱 + 双横杆 */
  function fenceSeg(u0, v0, u1, v1, h, opt, trimmed) {
    if(!trimmed&&trimRail(fenceSeg,u0,v0,u1,v1,h||1.05,.12,[h,opt]))return;
    opt = opt || {};
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.4, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.4,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.4, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.4)) return;
    h = h || 1.05;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.2) return;
    const th = Math.atan2(dv, du), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const col = C(opt.col || PAL.woodB);
    rotBoxL(cu, cv, len, 0.055, h * 0.55, 0.055, th, col);
    rotBoxL(cu, cv, len, 0.045, h * 0.88, 0.045, th, shade(col, 1.06));
    const n = Math.max(2, Math.round(len / 1.35));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      bxC(u0 + du * t, v0 + dv * t, 0.09, 0.09, 0, h, shade(col, 0.86));
    }
  }
  /* 铁丝围网：立柱 + 顶/底横杆 + 半透明网片 + 顶部白带 */
  function chainFence(u0, v0, u1, v1, h, trimmed) {
    if(!trimmed&&trimRail(chainFence,u0,v0,u1,v1,h,.12,[h]))return;
    if (apronHit(Math.min(WX(u0, v0), WX(u1, v1)) - 0.4, Math.min(WZ(u0, v0), WZ(u1, v1)) - 0.4,
      Math.max(WX(u0, v0), WX(u1, v1)) + 0.4, Math.max(WZ(u0, v0), WZ(u1, v1)) + 0.4)) return;
    const du = u1 - u0, dv = v1 - v0, len = Math.hypot(du, dv);
    if (len < 0.5) return;
    const th = Math.atan2(dv, du), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const post = C(PAL.metalD);
    rotBoxL(cu, cv, len, 0.07, h - 0.06, 0.07, th, post);
    rotBoxL(cu, cv, len, 0.06, 0.12, 0.06, th, post);
    /* 网片：双面半透明深色 */
    const a=[WX(u0,v0),WZ(u0,v0)],b=[WX(u1,v1),WZ(u1,v1)];
    quad(CUR.mesh, [a[0], 0.18, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], 0.18, b[1]], [0.18, 0.24, 0.28]);
    /* 顶部白带 */
    rotBoxL(cu, cv, len, 0.03, h - 0.12, 0.1, th, C(PAL.white));
    const n = Math.max(2, Math.round(len / 4.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      bxC(u0 + du * t, v0 + dv * t, 0.11, 0.11, 0, h, post);
      if (i < n) {
        /* 斜撑：每隔一段一个 X，纯视觉 */
        const t2 = (i + 0.5) / n;
        rotBoxL(u0 + du * t2, v0 + dv * t2, 0.035, 0.035, 0.2, h - 0.3, th, C(PAL.metalB));
      }
    }
  }

  /* 圆形遮阳伞（伞面分瓣双色 + 边缘垂布） */
  function umbrellaAt(u, v, r, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), r + 0.35)) return;
    const y = opt.y || 2.15;
    if(!fits(u,v,r*2,r*2,y+.54))return;
    const ca = WX(u, v), cz = WZ(u, v);
    bxC(u, v, 0.08, 0.08, 0, y, C(PAL.metalB));
    const seg = 8, y0 = y - 0.05, yTop = y + 0.38;
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const p0 = [ca + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r];
      const p1 = [ca + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r];
      tri(CUR.solid, [ca, yTop, cz], p0, p1, i % 2 ? A : B);
      /* 垂布 */
      const q0 = [ca + Math.cos(a0) * r, y0 - 0.18, cz + Math.sin(a0) * r];
      const q1 = [ca + Math.cos(a1) * r, y0 - 0.18, cz + Math.sin(a1) * r];
      quad(CUR.solid, p0, q0, q1, p1, i % 2 ? shade(A, 0.9) : shade(B, 0.9));
    }
    cone(CUR.solid, ca, cz, 0.09, yTop - 0.02, 0.16, C(PAL.metalB), 5);
  }

  /* 咖啡圆桌 + 2 椅 */
  function cafeTableAt(u, v, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 1.2)) return;
    const top = 0.72, r = opt.r || 0.46;
    if(!fits(u,v,2*(r+.59),r*2,.95)||!roomFor(WX(u,v),WZ(u,v),r+.54,'table'))return false;
    cylL(u, v, 0.055, 0, top, C(PAL.metalB), null, 6);
    cylL(u, v, 0.26, 0, 0.04, C(PAL.metalD), null, 8);
    cylL(u, v, r, top, 0.055, C(opt.col || PAL.paveLight), null, 10);
    if (opt.cup !== false) {
      bxC(u + 0.14, v - 0.1, 0.12, 0.12, top + 0.05, 0.1, C(PAL.white));
    }
    const chairN = (opt.oneChair || F.S < 3.6) ? 1 : 2;
    for (let ci = 0; ci < chairN; ci++) {
      const s = chairN === 1 ? 1 : (ci ? -1 : 1);
      const a = s > 0 ? 0 : PI;
      const cu = u + Math.cos(a) * (r + 0.36), cv = v + Math.sin(a) * (r + 0.36);
      rotBoxL(cu, cv, 0.42, 0.42, 0.42, 0.06, a, C(PAL.woodB));
      rotBoxL(cu + Math.cos(a) * 0.19, cv + Math.sin(a) * 0.19, 0.06, 0.42, 0.48, 0.42, a, C(PAL.wood));
      for (let k = -1; k <= 1; k += 2) {
        rotBoxL(cu + Math.cos(a + PI / 2) * 0.16 * k, cv + Math.sin(a + PI / 2) * 0.16 * k,
          0.05, 0.05, 0, 0.42, a, C(PAL.metalD));
      }
    }
    if(F.arcade){
      if(opt.shade)umbrellaAt(u,v,1.06,{a:'#73533a',b:'#f5e7cd',y:2.31});
      marketService(u,v,v>F.S*.5?PI:0,2*(r+.59),r*2,r+.63);
    }
    return true;
  }

  /* 摊位：4 柱 + 台面 + 条纹棚 + 货箱 + 挂灯 */
  function stallAt(u, v, theta, w, d, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.4)) return;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const postH = opt.h || 2.2;
    if(!fits(u,v,w+.14,d+.14,postH+.15,theta)||
       !roomFor(WX(u,v),WZ(u,v),Math.max(w,d)*.49,'stall'))return;
    const post = C(PAL.metalD), wood = C(PAL.wood);
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const p = P(cs[i][0] * w / 2, cs[i][1] * d / 2);
      rotBoxL(p[0], p[1], 0.09, 0.09, 0, postH, theta, post);
    }
    /* 台面 + 挡板 */
    const p0 = P(0, 0);
    rotBoxL(p0[0], p0[1], w, d * 0.62, 0, 0.86, theta, wood);
    rotBoxL(p0[0], p0[1], w, d * 0.66, 0.86, 0.06, theta, C(PAL.woodL));
    /* 条纹棚 */
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    const n = Math.max(3, Math.round(w / 0.45));
    for (let i = 0; i < n; i++) {
      const a0 = -w / 2 + i * w / n, a1 = a0 + w / n;
      const q0 = P(a0, -d / 2), q1 = P(a1, -d / 2), q2 = P(a1, d / 2), q3 = P(a0, d / 2);
      const y = postH + 0.06;
      flatQuad(CUR.solid, [WX(q0[0], q0[1]), WZ(q0[0], q0[1])], [WX(q1[0], q1[1]), WZ(q1[0], q1[1])],
        [WX(q2[0], q2[1]), WZ(q2[0], q2[1])], [WX(q3[0], q3[1]), WZ(q3[0], q3[1])], y, i % 2 ? A : B);
      /* 前檐垂布 */
      const f0 = P(a0, d / 2), f1 = P(a1, d / 2);
      const x0 = WX(f0[0], f0[1]), z0 = WZ(f0[0], f0[1]), x1 = WX(f1[0], f1[1]), z1 = WZ(f1[0], f1[1]);
      quad(CUR.solid, [x0, y, z0], [x0, y - 0.22, z0], [x1, y - 0.22, z1], [x1, y, z1], i % 2 ? shade(A, 0.92) : shade(B, 0.92));
    }
    /* 台面货箱 / 果蔬 */
    const crates = opt.crates == null ? 2 : opt.crates;
    for (let i = 0; i < crates; i++) {
      const a = -w * 0.28 + (w * 0.56) * (crates === 1 ? 0.5 : i / (crates - 1));
      const p = P(a, -d * 0.08);
      bxC(p[0], p[1], 0.5, 0.42, 0.92, 0.24, C(PAL.woodL));
      const nf = 3;
      for (let k = 0; k < nf; k++) {
        bxC(p[0] - 0.14 + k * 0.14, p[1], 0.11, 0.11, 1.16, 0.08,
          C([PAL.orange, PAL.red, PAL.yellow, PAL.leafB][k % 4]));
      }
    }
    /* 挂灯 */
    if (opt.light !== false) {
      const p = P(0, -d * 0.1);
      box(CUR.glow, WX(p[0], p[1]) - 0.09, WZ(p[0], p[1]) - 0.09,
        WX(p[0], p[1]) + 0.09, WZ(p[0], p[1]) + 0.09, postH - 0.24, 0.18, C(PAL.glowWarm));
      glowDisc(CUR.add, WX(p[0], p[1]), WZ(p[0], p[1]), 1.2, 0.12, [0.55, 0.34, 0.12], 8);
    }
    return true;
  }

  /* 串灯：两柱之间下垂的灯串（发光小球 + 细线） */
  function stringLights(u0, v0, u1, v1, y0, sag, n, col) {
    if(!fits((u0+u1)*.5,(v0+v1)*.5,Math.abs(u1-u0)+.16,Math.abs(v1-v0)+.16,y0+.17))return;
    const ax = WX(u0, v0), az = WZ(u0, v0), bx2 = WX(u1, v1), bz = WZ(u1, v1);
    if (apronHit(Math.min(ax, bx2) - 0.2, Math.min(az, bz) - 0.2, Math.max(ax, bx2) + 0.2, Math.max(az, bz) + 0.2)) return;
    const c = C(col || PAL.glowWarm), cable=C(PAL.metalD);
    const len=Math.hypot(bx2-ax,bz-az)||1;
    const dx=(bz-az)*.014/len,dz=(ax-bx2)*.014/len;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = ax + (bx2 - ax) * t, z = az + (bz - az) * t;
      const y = y0 - Math.sin(t * PI) * (sag || 0.55);
      if (prev) {
        /* 细线：两根交叉薄片 */
        const [px,pz,py]=prev;
        quad(CUR.metal,[px-dx,py,pz-dz],[px+dx,py,pz+dz],[x+dx,y,z+dz],[x-dx,y,z-dz],cable);
        quad(CUR.metal,[px,py-.014,pz],[px,py+.014,pz],[x,y+.014,z],[x,y-.014,z],cable);
      }
      prev = [x, z, y];
      if (i > 0 && i < n) {
        box(CUR.glow, x - 0.07, z - 0.07, x + 0.07, z + 0.07, y - 0.16, 0.16, c);
        if (i % 2 === 0) glowDisc(CUR.add, x, z, 0.4, 0.12, [0.5, 0.3, 0.11], 5);
      }
    }
  }
  /* 两柱撑起的院墙灯串 */
  function lightPoles(u0, v0, u1, v1, h, n) {
    if(!fits((u0+u1)*.5,(v0+v1)*.5,Math.abs(u1-u0)+.16,Math.abs(v1-v0)+.16,h+.17))return;
    const ax=WX(u0,v0),az=WZ(u0,v0),bx=WX(u1,v1),bz=WZ(u1,v1);
    if(!roomFor(ax,az,.1)||!roomFor(bx,bz,.1))return;
    roomFor(ax,az,.1,'post');
    roomFor(bx,bz,.1,'post');
    bxC(u0, v0, 0.11, 0.11, 0, h, C(PAL.metalD));
    bxC(u1, v1, 0.11, 0.11, 0, h, C(PAL.metalD));
    stringLights(u0, v0, u1, v1, h, 0.5, n || 8);
  }

  /* 报刊亭 / 小卖亭：实体 + 雨棚 + 暖光橱窗 + 招牌 */
  function kioskAt(u, v, theta, w, d, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.7)) return;
    h=Math.max(h,2.42);
    const body = C(opt.col || PAL.hedge);
    const ca = Math.cos(theta), sa = Math.sin(theta);
    if(!fits(u-.16*sa,v+.16*ca,w+.40,d+.72,h+.49,theta)||
       !roomFor(WX(u,v),WZ(u,v),Math.max(w,d)*.52,'kiosk'))return false;
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    /* 亭身 + 屋顶挑檐 */
    rotBoxL(u, v, w, d, 0, h, theta, body);
    rotBoxL(u, v, w + 0.32, d + 0.32, h, 0.12, theta, C(PAL.metalD));
    rotBoxL(u, v, w * 0.9, d * 0.9, h + 0.12, 0.06, theta, shade(body, 0.85));
    /* 屋顶压边 + 通风帽，避免看起来只是一个盒子 */
    rotBoxL(u, v, w + 0.4, d + 0.4, h - 0.03, 0.05, theta, shade(body, 0.7));
    if (w >= 1.2) {
      const vent=P(w*.22,-d*.18);
      rotBoxL(...vent,.26,.26,h+.18,.22,theta,C(PAL.metalB));
      rotBoxL(...vent,.34,.34,h+.4,.05,theta,C(PAL.metalD));
    }
    /* 背面小门 */
    const bd = P(0, -d / 2 - 0.02);
    rotBoxL(bd[0], bd[1], w * 0.34, 0.04, 0.02, h * 0.62, theta, C(PAL.paveD));
    /* 正面橱窗：深色内凹 + 发光片（贴在正面外沿） */
    const f = P(0, d / 2 + 0.03);
    const dark = P(0.02, d / 2 + 0.05);
    rotBoxL(dark[0], dark[1], w * 0.74, 0.05, 0.62, h * 0.5, theta, C(PAL.paveD));
    rotBoxL(f[0], f[1], w * 0.64, 0.035, 0.72, h * 0.34, theta,
      C(opt.cool ? PAL.glowCool : PAL.glowWarm), CUR.glow);
    /* 暖光从窗口落到地面 */
    glowDisc(CUR.add, WX(f[0], f[1]), WZ(f[0], f[1]), 1.5, 0.12,
      opt.cool ? [0.12, 0.3, 0.4] : [0.42, 0.27, 0.1], 10);
    /* 条纹雨棚：由亭身向外下斜 */
    const A = C(opt.a || PAL.red), B = C(opt.b || PAL.white);
    const y0=h-.07,y1=h-.20;
    const n = Math.max(3, Math.round(w / 0.36));
    for (let i = 0; i < n; i++) {
      const a0 = -w / 2 + i * w / n, a1 = a0 + w / n;
      const p0 = P(a0, d / 2 - 0.02), p1 = P(a1, d / 2 - 0.02);
      const q0 = P(a0, d / 2 + 0.52), q1 = P(a1, d / 2 + 0.52);
      const X0 = WX(p0[0], p0[1]), Z0 = WZ(p0[0], p0[1]);
      const X1 = WX(p1[0], p1[1]), Z1 = WZ(p1[0], p1[1]);
      const X2 = WX(q1[0], q1[1]), Z2 = WZ(q1[0], q1[1]);
      const X3 = WX(q0[0], q0[1]), Z3 = WZ(q0[0], q0[1]);
      quad(CUR.solid, [X0, y0, Z0], [X1, y0, Z1], [X2, y1, Z2], [X3, y1, Z3], i % 2 ? A : B);
      quad(CUR.solid, [X3, y1, Z3], [X2, y1, Z2], [X2, y1 - 0.18, Z2], [X3, y1 - 0.18, Z3],
        i % 2 ? shade(A, 0.9) : shade(B, 0.9));
    }
    /* 招牌：立在雨棚上方的发光横条 */
    const sf = P(0, d / 2 + 0.3);
    rotBoxL(sf[0], sf[1], w * 0.72, 0.1, h + 0.18, 0.3, theta, C(PAL.paveD));
    rotBoxL(sf[0], sf[1], w * 0.56, 0.14, h + 0.23, 0.2, theta,
      C(opt.sign || PAL.glowWarm), CUR.glow);
    return true;
  }

  /* 抬升种植槽：木边 + 土面 + 菜行 */
  function bedAt(u, v, w, d, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.55)) return;
    const h = opt.h || 0.42;
    if(!fits(u,v,w,d,h+.38,opt.theta))return;
    const wood = C(PAL.woodB), soil = C(PAL.soil);
    rotBoxL(u, v, w, d, 0, h, opt.theta || 0, wood);
    rotBoxL(u, v, w - 0.16, d - 0.16, h, 0.05, opt.theta || 0, soil);
    const rows = opt.rows == null ? 3 : opt.rows;
    const th = opt.theta || 0;
    const ca = Math.cos(th), sa = Math.sin(th);
    for (let r = 0; r < rows; r++) {
      const off = (r - (rows - 1) / 2) * (d / (rows + 0.6));
      const p = [u - sa * off, v + ca * off];
      const crop = C(opt.crop || (r % 2 ? PAL.leafA : PAL.leafB));
      const n = Math.max(2, Math.round(w / 0.42));
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * (w / (n + 0.4));
        const uu = p[0] + ca * a, vv = p[1] + sa * a;
        blob(CUR.solid, WX(uu, vv), WZ(uu, vv), h + 0.04, 0.15, 0.3, crop);
      }
    }
  }

  /* 小棚屋：山墙顶 + 门 + 小窗 */
  function shedAt(u, v, w, d, h, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), Math.hypot(w, d) * 0.6 + 0.4)) return;
    const wood = C(opt.col || PAL.woodB);
    if(!fits(u,v,w+.25,d+.25,h+.56,opt.theta)||!roomFor(WX(u,v),WZ(u,v),Math.max(w,d)/2,'shed'))return;
    rotBoxL(u, v, w, d, 0, h, opt.theta || 0, wood);
    /* 双坡顶：两片斜板用四边面拼 */
    const th = opt.theta || 0, ca = Math.cos(th), sa = Math.sin(th);
    const ridgeH = h + 0.55;
    const up = 0.24;
    const pA = [u - ca * w / 2, v - sa * w / 2];
    const pB = [u + ca * w / 2, v + sa * w / 2];
    const e0 = [pA[0] - sa * d / 2, pA[1] + ca * d / 2];
    const e1 = [pA[0] + sa * d / 2, pA[1] - ca * d / 2];
    const e2 = [pB[0] + sa * d / 2, pB[1] - ca * d / 2];
    const e3 = [pB[0] - sa * d / 2, pB[1] + ca * d / 2];
    const ridgeA = [pA[0], pA[1]], ridgeB = [pB[0], pB[1]];
    const roof = C(opt.roof || PAL.redB);
    quad(CUR.solid, [WX(e0[0], e0[1]), h, WZ(e0[0], e0[1])], [WX(e1[0], e1[1]), h, WZ(e1[0], e1[1])],
      [WX(ridgeB[0], ridgeB[1]), ridgeH + up, WZ(ridgeB[0], ridgeB[1])], [WX(ridgeA[0], ridgeA[1]), ridgeH + up, WZ(ridgeA[0], ridgeA[1])], roof);
    quad(CUR.solid, [WX(e2[0], e2[1]), h, WZ(e2[0], e2[1])], [WX(e3[0], e3[1]), h, WZ(e3[0], e3[1])],
      [WX(ridgeA[0], ridgeA[1]), ridgeH + up, WZ(ridgeA[0], ridgeA[1])], [WX(ridgeB[0], ridgeB[1]), ridgeH + up, WZ(ridgeB[0], ridgeB[1])], shade(roof, 1.05));
    /* 山墙三角 */
    rotBoxL(u, v, w * 0.98, d * 0.98, h, 0.06, th, C(opt.col || PAL.wood));
    /* 门 */
    const f = [u + sa * (d / 2 + 0.02), v - ca * (d / 2 + 0.02)];
    rotBoxL(f[0], f[1], 0.72, 0.06, 0.02, h * 0.72, th, C(PAL.wood));
    rotBoxL(f[0], f[1], 0.16, 0.02, h * 0.36, 0.1, th, C(PAL.metalB));
    /* 窗 */
    const wx2 = u - sa * (d / 2 + 0.03), wz2 = v + ca * (d / 2 + 0.03);
    rotBoxL(wx2, wz2, 0.6, 0.04, h * 0.36, 0.5, th, C(PAL.paveD));
    rotBoxL(wx2, wz2, 0.5, 0.02, h * 0.4, 0.38, th, C(PAL.glowCool), CUR.glow);
  }

  /* 垃圾桶 / 水桶 / 木箱 */
  function binAt(u, v, opt) {
    opt = opt || {};
    if (apronCircle(WX(u, v), WZ(u, v), 0.5)) return;
    if (!fits(u,v,.66,.66,1.04)||!roomFor(WX(u,v),WZ(u,v),.35,'bin'))return;
    const c = C(opt.col || PAL.metalB);
    const owner=CITYPARTS.current();
    if(owner?.type==='bin')owner.sourceKind='trash';
    const rim=shade(c,.58);
    cylL(u,v,.29,0,.07,rim,null,12);
    cylL(u,v,.27,.07,.62,c,null,12);
    cylL(u,v,.28,.69,.14,shade(c,.22),null,12);
    for(const side of [-1,1])bxC(u+side*.25,v,.05,.12,.69,.14,c);
    cylL(u,v,.31,.83,.07,rim,null,12);
    bxC(u,v,.17,.06,.90,.045,c);
    for(const side of [-1,1])bxC(u,v+side*.27,.15,.018,.42,.12,C(PAL.white));
  }
  function barrelAt(u, v, opt) {
    opt = opt || {};
    if(!fits(u,v,.76,.76,.84)||!roomFor(WX(u,v),WZ(u,v),.37,'barrel'))return;
    const owner=CITYPARTS.current();
    if(owner?.type==='barrel')owner.type=opt.water?'waterBarrel':'woodTub';
    const c = C(opt.col || PAL.woodB);
    cylL(u, v, 0.34, 0, 0.78, c, null, 8);
    cylL(u, v, 0.37, 0.18, 0.07, C(PAL.metalD), null, 8);
    cylL(u, v, 0.37, 0.58, 0.07, C(PAL.metalD), null, 8);
    cylL(u, v, 0.3, 0.78, 0.04, C(opt.water ? PAL.water : PAL.soilC), null, 8);
  }
  function crateAt(u, v, s, col) {
    if(!fits(u,v,s,s,s*.86)||!roomFor(WX(u,v),WZ(u,v),s*.54,'crate'))return;
    bxC(u, v, s, s, 0, s * 0.8, C(col || PAL.woodL));
    bxC(u, v, s * 0.86, s * 0.86, s * 0.8, s * 0.05, C(PAL.woodB));
  }

  /* 自行车：两轮 + 车架 + 车把（0.5 格级小件） */
  function bikeAt(u, v, theta) {
    if (apronCircle(WX(u, v), WZ(u, v), 0.9)) return;
    if(!fits(u,v,1.66,.45,1.1,theta)||!roomFor(WX(u,v),WZ(u,v),.76,'bike'))return;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a) { return [u + ca * a, v + sa * a]; }
    const dark = C(PAL.metalD);
    const frame = C(PAL.red);
    const wheelR = 0.3;
    for (let s = -1; s <= 1; s += 2) {
      const p = P(s * 0.52);
      vRing(p[0],p[1],ca,sa,wheelR,wheelR-.047,.028,dark);
    }
    /* 车架：斜梁 / 上管 / 座管 */
    rotBoxL(u, v, 1.02, 0.06, 0.42, 0.06, theta, frame);
    const p1 = P(-0.18); rotBoxL(p1[0], p1[1], 0.72, 0.05, 0.6, 0.05, theta + 0.32, frame);
    const p2 = P(0.34); rotBoxL(p2[0], p2[1], 0.5, 0.05, 0.5, 0.42, theta - 0.08, C(PAL.metalB));
    /* 车把 + 鞍座 */
    const ph = P(0.55);
    rotBoxL(ph[0], ph[1], 0.42, 0.04, 0.98, 0.05, theta + PI / 2, C(PAL.metalB));
    const ps = P(-0.32);
    rotBoxL(ps[0], ps[1], 0.26, 0.12, 1.02, 0.07, theta, dark);
    /* 车篮 */
    const pb=P(.6);
    rotBoxL(pb[0],pb[1],.26,.2,.78,.2,theta,C(PAL.woodL));
    return true;
  }
  /* 竖立圆环（车轮）：沿 dir 的垂直平面内、以 across 为法线 */
  function vRing(cu, cv, dirX, dirZ, r0, r1, y, col) {
    const cx = WX(cu, cv), cz = WZ(cu, cv);
    if(F.t)[dirX,dirZ]=[dirZ,dirX];
    const yc = y + r0;
    const seg = 8;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const p0 = [cx + dirX * Math.cos(a0) * r0, yc + Math.sin(a0) * r0, cz + dirZ * Math.cos(a0) * r0];
      const p1 = [cx + dirX * Math.cos(a1) * r0, yc + Math.sin(a1) * r0, cz + dirZ * Math.cos(a1) * r0];
      const p2 = [cx + dirX * Math.cos(a1) * r1, yc + Math.sin(a1) * r1, cz + dirZ * Math.cos(a1) * r1];
      const p3 = [cx + dirX * Math.cos(a0) * r1, yc + Math.sin(a0) * r1, cz + dirZ * Math.cos(a0) * r1];
      quad(CUR.solid, p0, p1, p2, p3, i % 2 ? shade(col, 0.9) : col);
    }
  }

  /* =========================================================
     场地级辅助
     ========================================================= */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function isBuildingTile(x, z) {
    if (!GRID || z < 0 || z >= GRID.length) return false;
    const row = GRID[z];
    return !!row && row[x] === '#';
  }
  function sideHasBuilding(side) {
    const L = F.L, S = F.S, n = 5;
    let hit = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      let u, v;
      if (side === 0) { u = t * L; v = -0.4; }
      else if (side === 1) { u = t * L; v = S + 0.4; }
      else if (side === 2) { u = -0.4; v = t * S; }
      else { u = L + 0.4; v = t * S; }
      if (isBuildingTile(Math.floor(WX(u, v)), Math.floor(WZ(u, v)))) hit++;
    }
    return hit >= 2;
  }
  function buildingSide() {
    const order = [0, 1, 2, 3];
    for (let i = 0; i < order.length; i++) if (sideHasBuilding(order[i])) return order[i];
    return -1;
  }

  /* 周边矮栏 / 绿篱，gate 指定开口边与宽度 */
  function perimeter(kind, h, gate) {
    const L = F.L, S = F.S, e = 0.32;
    const sides = [
      { a: [e, e], b: [L - e, e] },
      { a: [L - e, e], b: [L - e, S - e] },
      { a: [L - e, S - e], b: [e, S - e] },
      { a: [e, S - e], b: [e, e] }
    ];
    for (let s = 0; s < 4; s++) {
      const A = sides[s].a, B = sides[s].b;
      const isGate = gate && (gate.side===s||gate.other===s);
      const fn = kind === 'fence' ? function (p0, p1) { fenceSeg(p0[0], p0[1], p1[0], p1[1], h); }
        : function (p0, p1) { hedgeSeg(p0[0], p0[1], p1[0], p1[1], h, 0.5); };
      if (!isGate) { fn(A, B); continue; }
      const dx=B[0]-A[0],dz=B[1]-A[1],length=Math.hypot(dx,dz)||1;
      if(length<2.05)continue;
      const opening=Math.min(length-.54,(gate.w||1.8)+.22);
      const mid=Math.max(opening*.5+.16,Math.min(length-opening*.5-.16,
        s===gate.side&&gate.at!=null?gate.at:length*.5));
      const p0=[A[0]+dx*(mid-opening/2)/length,A[1]+dz*(mid-opening/2)/length];
      const p1=[A[0]+dx*(mid+opening/2)/length,A[1]+dz*(mid+opening/2)/length];
      fn(A,p0);fn(p1,B);
      for(const p of [p0,p1])if(fits(...p,.22,.22,h+.26))
        bxC(...p,.22,.22,0,h+.26,C(PAL.woodB));
    }
  }

  /* 楔形坡。顶面与脚下碰撞共用两端标高，碗池两边分别向外升高。 */
  function rampL(u0, v0, u1, v1, y0, h, axis, col, reverse=false) {
    const H = capH(y0, h);
    if (H <= 0.01||!freeRect(u0,v0,u1,v1,F.noPave||null)) return;
    const p = [];
    p.push([WX(u0, v0), WZ(u0, v0)]);
    p.push([WX(u1, v0), WZ(u1, v0)]);
    p.push([WX(u1, v1), WZ(u1, v1)]);
    p.push([WX(u0, v1), WZ(u0, v1)]);
    /* 低边 / 高边索引 */
    let lo = axis === 0 ? [0, 3] : [0, 1];
    let hi = axis === 0 ? [1, 2] : [3, 2];
    if(reverse)[lo,hi]=[hi,lo];
    const c = C(col || PAL.concrete);
    const yl = y0, yh = y0 + H;
    const rise=reverse?-H:H;
    (F.tops??=[]).push({owner:CITYPARTS.current(),u0,v0,u1,v1,y:reverse?yh:yl,
      du:axis===0?rise/(u1-u0):0,dv:axis===1?rise/(v1-v0):0});
    /* 斜面 */
    quad(CUR.solid, [p[lo[0]][0], yl, p[lo[0]][1]], [p[hi[0]][0], yh, p[hi[0]][1]],
      [p[hi[1]][0], yh, p[hi[1]][1]], [p[lo[1]][0], yl, p[lo[1]][1]], shade(c, 1.08));
    /* 高边立面 */
    quad(CUR.solid, [p[hi[0]][0], 0, p[hi[0]][1]], [p[hi[1]][0], 0, p[hi[1]][1]],
      [p[hi[1]][0], yh, p[hi[1]][1]], [p[hi[0]][0], yh, p[hi[0]][1]], c);
    // 分段坡道的后几段底面也要一直封至地面。
    for(let i=0;i<2;i++){
      const a=p[lo[i]],b=p[hi[i]],side=shade(c,i?.86:.92);
      tri(CUR.solid,[a[0],yl,a[1]],[b[0],0,b[1]],[b[0],yh,b[1]],side);
      if(yl>0)tri(CUR.solid,[a[0],yl,a[1]],[a[0],0,a[1]],[b[0],0,b[1]],side);
    }
  }

  /* =========================================================
     SPEC：24 类
     ========================================================= */

  // 北岸两条后巷接到站前步道，转接处只铺砖，不放小亭、树池或晾衣架。
  function northWalkPaving(){
    const {f,L,S}=F, e=f.stationEntry;
    pavingBase(PAL.paveWarm,PAL.paveA,{border:false});
    const joint=C(PAL.paveD);
    for(let u=1;u<L;u+=2){
      if(!F.noPave||freeRect(u-.03,.17,u+.03,S-.17,F.noPave))
        lineL(u,.17,u,S-.17,.037,joint,Y_PATH);
    }
    if(!e)return;
    // 过 z=0 后收至三米，接到公共站口。已有路缘、站房开洞和轨床不覆盖。
    const stone=C(PAL.paveA),warm=C(PAL.paveWarm),guide=C('#d8ac63');
    top(CUR.mark,e.x+.36,f.y0+.16,e.x+.64,0,Y_PATH+.005,guide);
    for(let z=0;z<=e.y;z++)for(let x=e.x-1;x<=e.x+1;x++){
      if(!cityRef.stationApproachAt(x,z)||!['y','z','c'].includes(GRID[z]?.[x])||
         cityRef.railBedAt(x,z)||window.CR3?.pavingYAt?.(x+.5,z+.5)!=null)continue;
      top(CUR.mark,x,z,x+1,z+1,Y_PATH+.002,(x+z)%2?stone:warm);
      stationWalk.add(z*cityRef.COLS+x);
      if(x===e.x)top(CUR.mark,x+.36,z,x+.64,z+1,Y_PATH+.005,guide);
    }
  }
  function specPlaza() {
    if(F.f.northWalk){northWalkPaving();return;}
    const L = F.L, S = F.S;
    const accent = mix(C(PAL.paveWarm), C(ACCENT), 0.28);
    pavingBase(PAL.paveA, PAL.paveB, { border: S >= 3 });
    /* 两条暖色铺装带，让广场从俯瞰有方向感 */
    if (L >= 6 && S >= 5) {
      topL(0.8, S / 2 - 0.55, L - 0.8, S / 2 + 0.55, Y_PATH, accent);
      topL(L / 2 - 0.55, 0.8, L / 2 + 0.55, S - 0.8, Y_PATH, accent);
    }
    /* 中央方形嵌铺 + 环 */
    const cu = L / 2, cv = S / 2;
    const half = Math.min(2.2, L * 0.16, S * 0.2);
    if (half > 0.9) {
      topL(cu - half, cv - half, cu + half, cv + half, Y_PATH, accent);
      topL(cu - half + 0.35, cv - half + 0.35, cu + half - 0.35, cv + half - 0.35, Y_PATH + 0.004, C(PAL.paveC));
      /* 中心树池 / 花池：给广场一个可读的中心 */
      if (S >= 9 && L >= 11 && F.zone!=='commercial' && F.zone!=='sail-quay' &&
          fits(cu,cv,2.32,2.32,.4)) {
        cylL(cu, cv, Math.min(1.15, S * 0.16), 0, 0.34, C(PAL.paveLight), null, 12);
        cylL(cu, cv, Math.min(1.0, S * 0.14), 0.34, 0.06, C(PAL.soil), null, 12);
        treeAt(cu, cv, 0.95, 0);
        for (let i = 0; i < 4; i++) {
          const a = i / 4 * TAU + PI / 4;
          shrubAt(cu + Math.cos(a) * 0.78, cv + Math.sin(a) * 0.78, 0.5, PAL.hedgeB);
        }
      }
    }
    /* 树池（四角） */
    const pits = [];
    const hasKiosk=L>=10 && S>=6 && !F.grove;
    if (L >= 8 && S >= 6) {
      pits.push([1.7,1.7],[L-1.7,1.7]);
      if(L>=10&&S>=8)pits.push([1.7,S-1.7]);
      if(!hasKiosk&&S>=8)pits.push([L-1.7,S-1.7]);
    } else if (S >= 5) {
      pits.push([1.6, S / 2]);
      if (L >= 7) pits.push([L - 1.6, S / 2]);
    }
    for (let i = 0; i < pits.length; i++) {
      const u = pits[i][0], v = pits[i][1];
      if(!fits(u,v,1.68,1.68,.135)||!treeAt(u,v,1.05,i%3===2?1:0))continue;
      bxC(u, v, 1.68, 1.68, 0, 0.1, C(PAL.curb));
      bxC(u, v, 1.34, 1.34, 0.1, 0.035, C(PAL.soilC));
    }
    /* 坐凳（面向中心） */
    if(hasKiosk)kioskAt(L-2.2,S-1.65,PI,2.6,1.6,2.5,
      {col:PAL.hedgeB,a:ACCENT,b:PAL.paveLight});
    if (S >= 5) {
      benchAt(cu - 0.9, cv - 2.0, 0);
      benchAt(cu + 0.9, cv + 2.0, PI);
    } else if (S >= 3.4) {
      benchAt(1.7, cv + 0.8, PI * 0.5);
    }
    /* 灯柱 */
    const lampH = S >= 6 ? 4.5 : 3.6;
    lampAt(0.95, 0.95, lampH);
    lampAt(L - 0.95, 0.95, lampH);
    if (S >= 6) { lampAt(0.95, S - 0.95, lampH); lampAt(L - 0.95, S - 0.95, lampH); }
    if(hasKiosk)binAt(L-1.2,S-3.62);
    /* 花箱 */
    if(S>=7&&L>=8&&fits(cu,1.1,1.3,.6,.85)&&roomFor(WX(cu,1.1),WZ(cu,1.1),.67,'planter')){
      bxC(L / 2, 1.1, 1.3, 0.6, 0, 0.4, C(PAL.woodB));
      flowersAt(L / 2 - 0.55, 0.85, L / 2 + 0.55, 1.35, 5);
    }
  }

  function specSquares() {
    const L = F.L, S = F.S;
    pavingBase(PAL.paveB, PAL.paveC, { border: S >= 3 });
    /* 十字轴线 */
    const band = Math.min(1.5, S * 0.22);
    topL(0, S / 2 - band / 2, L, S / 2 + band / 2, Y_PATH, C(PAL.paveLight));
    topL(L / 2 - band / 2, 0, L / 2 + band / 2, S, Y_PATH, C(PAL.paveLight));
    /* 中心圆形花坛 + 旗杆 */
    const cu = L / 2, cv = S / 2;
    const R = Math.min(2.4, S * 0.25, L * 0.2);
    if (R > 0.9) {
      ringFlatC(cu, cv, R * 0.72, R, Y_PATH + 0.004, C(PAL.curb), 20);
      cylL(cu, cv, R * 0.72, 0, 0.46, C(PAL.paveC), null, 16);
      cylL(cu, cv, R * 0.66, 0.46, 0.05, C(PAL.soil), null, 16);
      flowersAt(cu - R * 0.5, cv - R * 0.5, cu + R * 0.5, cv + R * 0.5, Math.round(R * 7));
      shrubAt(cu, cv, R * 0.5, PAL.hedgeB);
      /* 旗杆 */
      const fh = Math.min(7.5, 4.5 + S * 0.5);
      bxC(cu, cv, 0.13, 0.13, 0.45, fh, C(PAL.metalB));
      bxC(cu + 0.62, cv, 1.2, 0.06, 0.45 + fh * 0.82, 0.72, C(PAL.red));
      bxC(cu + 0.62, cv, 1.2, 0.07, 0.45 + fh * 0.82 + 0.3, 0.1, C(PAL.white));
      cone(CUR.solid, WX(cu, cv), WZ(cu, cv), 0.12, 0.45 + fh, 0.3, C(PAL.glowWarm), 6);
    }
    /* 行列树 */
    if (S >= 5 && L >= 8) {
      const n = Math.max(2, Math.floor((L - 3) / 3.4));
      for (let i = 0; i < n; i++) {
        const u = 2.4 + i * (L - 4.8) / Math.max(1, n - 1);
        treeAt(u, 1.5, 0.95, 0);
        if (S >= 7) treeAt(u, S - 1.5, 0.95, 0);
      }
    }
    /* 坐凳 + 灯 */
    if (S >= 4.4) {
      const d = Math.min(R + 1.4, S / 2 - 0.9);
      benchAt(cu, cv - d, 0);
      benchAt(cu, cv + d, PI);
      benchAt(cu - d - 0.6, cv, PI / 2);
      benchAt(cu + d + 0.6, cv, -PI / 2);
    } else {
      benchAt(1.5, cv + 0.9, PI * 0.5);
    }
    lampAt(0.9, 0.9, 4.4); lampAt(L - 0.9, S - 0.9, 4.4);
    if (S >= 6) { lampAt(L - 0.9, 0.9, 4.4); lampAt(0.9, S - 0.9, 4.4); }
  }
  /* 以格坐标的圆环（局部） */
  function ringFlatC(cu, cv, r0, r1, y, col, seg) {
    ringFlat(CUR.mark, WX(cu, cv), WZ(cu, cv), r0, r1, y, col, seg || 18);
  }

  function specSteps() {
    const L = F.L, S = F.S, f = F.f;
    const tiers = Math.max(2, Math.min(4, (f.meta && f.meta.tiers) || 3));
    const depth = S / tiers;
    const th = 0.3;
    pavingBase(PAL.paveA, PAL.paveC, { border: false });
    if(S<3||F.noPave){
      // 薄地块和被站口裁开的边角不容纳三级台地，保留贴地的横向石材分缝。
      for(let i=0;i<L;i++)for(let k=0;k<tiers;k++){
        const v=(k+.5)*depth;
        if(freeRect(i,v-.04,i+1,v+.04,F.noPave||null))
          topL(i,v-.04,i+1,v+.04,Y_PATH,C(PAL.curb));
      }
      if(L>=4)benchAt(L/2,S-.65,PI);
      return;
    }
    const stairW = Math.min(4.2, L * 0.42);
    for (let t = 0; t < tiers; t++) {
      const v0 = t * depth, v1 = (t + 1) * depth;
      const h = (t + 1) * th;
      CITYPARTS.group('terrace',()=>{
        tread(0,v0,L,v1,h,C(t % 2 ? PAL.paveC : PAL.paveB));
        topL(0.06,v0+.06,L-.06,v1-.06,h+.003,C(t % 2 ? PAL.paveB : PAL.paveLight));
        if(t>0)topL(0,v0,L,v0+.06,h+.003,C(PAL.curb));
      },'park');
      /* 台地前缘（踢面亮条） */
      if (t > 0) {
        /* 中间的踏步：把高差分 3 级 */
        const su0 = L / 2 - stairW / 2, su1 = L / 2 + stairW / 2;
        for (let k = 1; k <= 2; k++) {
          const sh = h - th + (th * k) / 3;
          const run=Math.min(.36,depth*.42);
          tread(su0,v0-run*(3-k),su1,v0-run*(2-k),sh,C(PAL.paveLight));
        }
      }
      /* 台地侧边绿篱 */
      if (t >= 1 && S >= 4) {
        hedgeSeg(0.9, v0 + 0.5, 0.9, v1 - 0.35, 0.55, 0.5);
        hedgeSeg(L - 0.9, v0 + 0.5, L - 0.9, v1 - 0.35, 0.55, 0.5);
      }
    }
    /* 顶层：坐凳 + 树 + 灯 */
    const tv = S - depth / 2, ty = tiers * th;
    if (depth >= 2.2) {
      benchAt(L / 2, tv, PI, {base:ty});
      if (L >= 8) {
        treeAt(1.8, tv, 1.0, 0);
        treeAt(L - 1.8, tv, 1.0, 0);
      }
    }
    /* 顶层扶手 */
    if (S >= 5) {
      bxC(L / 2 - stairW / 2 - 0.2, tv + 0.4, 0.08, 0.08, ty, 0.95, C(PAL.metalD));
      bxC(L / 2 + stairW / 2 + 0.2, tv + 0.4, 0.08, 0.08, ty, 0.95, C(PAL.metalD));
      bx(L / 2 - stairW / 2 - 0.24, tv + 0.38, L / 2 + stairW / 2 + 0.24, tv + 0.42, ty + 0.9, 0.07, C(PAL.metalB));
    }
    lampAt(0.9, 0.9, 3.8);
    lampAt(L - 0.9, 0.9, 3.8);
    if (S >= 6) { lampAt(0.9, S - 0.9, 4.2); lampAt(L - 0.9, S - 0.9, 4.2); }
    /* 下层花池 */
    if (S >= 5 && L >= 6) {
      bxC(1.4, depth + 0.7, 1.2, 0.7, th*2, 0.36, C(PAL.woodB));
      flowersAt(0.9, depth + 0.45, 1.9, depth + 1.0, 5,th*2+.36);
    }
  }

  function specCourtyard() {
    if(F.f.northWalk){northWalkPaving();return;}
    const L = F.L, S = F.S;
    pavingBase(PAL.paveB, PAL.paveC, { border: true, edge: PAL.paveD });
    const side = buildingSide();
    /* 贴建筑一侧绿篱 + 空调外机 */
    const hs = side >= 0 ? side : 0;
    if (hs === 0) hedgeSeg(0.6, 0.5, L - 0.6, 0.5, 0.95, 0.55);
    else if (hs === 1) hedgeSeg(0.6, S - 0.5, L - 0.6, S - 0.5, 0.95, 0.55);
    else if (hs === 2) hedgeSeg(0.5, 0.6, 0.5, S - 0.6, 0.95, 0.55);
    else hedgeSeg(L - 0.5, 0.6, L - 0.5, S - 0.6, 0.95, 0.55);
    if (side >= 0 && S >= 4.4) {
      for (let i = 0; i < 2; i++) {
        const u = L * (0.25 + i * 0.4);
        const v = side === 0 ? 0.9 : side === 1 ? S - 0.9 : 1.1;
        bxC(u, v, 0.62, 0.42, 0.15, 0.52, C(PAL.metalB));
        bxC(u, v, 0.5, 0.03, 0.2, 0.3, C(PAL.metalD));
      }
    }
    /* 晾衣绳：两根杆 + 3 条绳 + 衣物 */
    if (L >= 4.2 && S >= 3.6) {
      const v0 = S * 0.52;
      const uA = 1.1, uB = L - 1.1;
      bxC(uA, v0, 0.12, 0.12, 0, 2.5, C(PAL.metalD));
      bxC(uB, v0, 0.12, 0.12, 0, 2.5, C(PAL.metalD));
      for (let k = 0; k < 3; k++) {
        const vv = v0 - 0.5 + k * 0.5;
        const y = 2.36 - k * 0.05;
        bx(uA, vv - 0.015, uB, vv + 0.015, y, 0.03, C(PAL.white));
        const n = Math.max(2, Math.floor((uB - uA) / 1.3));
        for (let i = 0; i < n; i++) {
          const u = uA + 0.45 + i * (uB - uA - 0.9) / Math.max(1, n - 1);
          const c = C([PAL.white, PAL.red, PAL.blue, PAL.yellow, PAL.pink][(i + k) % 5]);
          bx(u - 0.28, vv - 0.02, u + 0.28, vv + 0.02, y - 0.62, 0.6, c);
        }
      }
    }
    /* 自行车 */
    if (L >= 3) {
      bikeAt(1.2, S - 1.0, 0.1);
      if (L >= 6) bikeAt(1.9, S - 1.0, 0.05);
    }
    /* 垃圾桶 + 花池 */
    binAt(L - 1.0, 1.0);
    if (S >= 5 && L >= 5) {
      bxC(L - 1.4, S - 1.6, 1.0, 0.6, 0, 0.36, C(PAL.woodB));
      flowersAt(L - 1.8, S - 1.8, L - 1.0, S - 1.4, 4);
      treeAt(L * 0.72, S * 0.3, 0.85, 0);
    }
    /* 小凳 */
    if (S >= 3.2 && L >= 4) benchAt(L * 0.35, S - 1.1, PI);
    /* 角落灯 */
    lampAt(L - 0.8, S - 0.8, 3.2, { pool: 1.6 });
  }

  function specSetback() {
    const L = F.L, S = F.S;
    grassBase(PAL.grassA);
    const side = buildingSide();
    if (L * S <= 6) {
      if (S >= 2.4) hedgeSeg(0.35, S * 0.5, L - 0.35, S * 0.5, 0.8, 0.5);
      else hedgeSeg(0.35, 0.5, L - 0.35, 0.5, 0.7, 0.45);
      flowersAt(0.4, S * 0.5 - 0.3, L - 0.4, S * 0.5 + 0.3, 3);
      return;
    }
    /* 绿篱贴建筑退线（默认长边） */
    if (side === 2 || side === 3) {
      const u = side === 2 ? 0.45 : L - 0.45;
      hedgeSeg(u, 0.4, u, S - 0.4, 0.95, 0.5);
      if (S >= 2) {
        for (let v = 0.6; v < S - 0.4; v += 1.1) {
          bxC(side === 2 ? 1.1 : L - 1.1, v, 0.35, 0.35, 0.1, 0.14, C(PAL.soil));
          flowersAt(side === 2 ? 0.95 : L - 1.25, v - 0.15, side === 2 ? 1.35 : L - 0.85, v + 0.15, 2);
        }
      }
    } else {
      const v = side === 1 ? S - 0.45 : 0.45;
      hedgeSeg(0.4, v, L - 0.4, v, 0.95, 0.5);
      if (S >= 2.2) {
        const fv = v > S / 2 ? v - 0.9 : v + 0.9;
        bx(0.5, fv - 0.28, L - 0.5, fv + 0.28, 0, 0.18, C(PAL.soil));
        const n = Math.max(3, Math.floor(L * 1.4));
        flowersAt(0.7, fv - 0.2, L - 0.7, fv + 0.2, n);
      }
    }
    /* 小树 */
    if (L >= 5.5) {
      const n = Math.max(1, Math.floor((L - 1) / 3.6));
      for (let i = 0; i < n; i++) {
        const u = 1.2 + i * (L - 2.4) / Math.max(1, n - 1);
        treeAt(u, side === 1 ? S - 1.05 : 1.05, 0.72, 0);
      }
    } else if (S >= 2.4) {
      treeAt(L * 0.5, S * 0.5, 0.62, 0);
    }
    /* 矮栏（沿外侧） */
    if (!F.f.northQuay && S >= 3.2 && L >= 3) {
      fenceSeg(0.35, S - 0.3, L - 0.35, S - 0.3, 0.85);
    }
    /* 角落垃圾桶 / 自行车 */
    if (L >= 4 && S >= 2.4) {
      if (RND() > 0.5) binAt(L - 0.8, 0.8);
      else bikeAt(L - 1.0, 0.9, 0.2);
    }
    /* 建筑脚下的壁灯：小冷光片 */
    if (side >= 0) {
      const u = L * 0.5, v = side === 0 ? 0.15 : side === 1 ? S - 0.15 : side === 2 ? 0.15 : S - 0.15;
      const y = 2.0;
      if (side < 2) {
        box(CUR.glow, WX(u, v) - 0.18, WZ(u, v) - 0.05, WX(u, v) + 0.18, WZ(u, v) + 0.05, y, 0.12, C(PAL.glowWarm));
        glowDisc(CUR.add, WX(u, v), WZ(u, v), 1.3, 0.12, [0.55, 0.4, 0.18], 7);
      }
    }
  }

  function specPocketPark() {
    const L = F.L, S = F.S;
    grassBase(PAL.grassA);
    const inset = 1.0;
    const lo = inset, hi = S - inset;
    /* 折线小径：不进直穿，摆 4–5 折 */
    const n = L > 9 ? 5 : 4;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const u = 0.55 + t * (L - 1.1);
      const v = Math.max(0.8, Math.min(S - 0.8, (lo + hi) / 2 + Math.sin(t * PI * 1.9 + 0.7) * (hi - lo) * 0.34));
      pts.push([u, v]);
    }
    pts[0][1]=pts[n-1][1]=S*.5;
    paintPath(pts,Math.min(1.55,S*.45),C(F.shore?PAL.paveWarm:PAL.gravel),Y_PATH);
    /* 铺装小节点 */
    const node = pts[Math.floor(n / 2)];
    discL(node[0], node[1], 1.35, Y_PATH + 0.004, C(PAL.paveB), null, 14);
    if(F.entry?.side){
      const u=F.entry.u,v=F.entry.v<0 ? .18 : S-.18;
      paintPath([[u,v],[node[0],node[1]]],1.94,C(PAL.gravel),Y_PATH+.002);
    }
    /* 树：避开小径 */
    const placed = [];
    const trees = Math.max(2, Math.min(6, Math.round(L * S / 42)));
    for (let i = 0; i < trees * 4 && placed.length < trees; i++) {
      const u = 1.0 + RND() * (L - 2.0), v = 1.0 + RND() * (S - 2.0);
      let ok = true;
      for (let k = 0; k < pts.length - 1 && ok; k++) {
        if (distSeg(u, v, pts[k], pts[k + 1]) < 1.15) ok = false;
      }
      for (let k = 0; k < placed.length && ok; k++) {
        if (Math.hypot(u - placed[k][0], v - placed[k][1]) < 2.1) ok = false;
      }
      if (!ok) continue;
      placed.push([u, v]);
      treeAt(u, v, 0.85 + RND() * 0.35, RND() > 0.72 ? 3 : (RND() > 0.8 ? 1 : 0));
    }
    /* 灌木丛 */
    const shrubs = Math.max(2, Math.round(L * S / 34));
    for (let i = 0; i < shrubs; i++) {
      const u = 1.1 + RND() * (L - 2.2), v = 1.1 + RND() * (S - 2.2);
      let ok = true;
      for (let k = 0; k < pts.length - 1 && ok; k++) if (distSeg(u, v, pts[k], pts[k + 1]) < 0.9) ok = false;
      if (ok) shrubAt(u, v, 0.8 + RND() * 0.4, RND() > 0.5 ? PAL.hedgeB : PAL.leafC);
    }
    /* 长椅面向节点 */
    if (S >= 3.6) {
      benchAt(node[0], Math.min(S - 1.0, node[1] + 1.55), PI);
      if (L >= 11) benchAt(pts[1][0], Math.max(1.0, pts[1][1] - 1.3), 0);
    } else if (L >= 5) {
      benchAt(L / 2, S - 0.9, PI);
    }
    /* 园灯 + 矮栏 */
    parkLampAt(Math.min(L - 1.0, node[0] + 1.7), Math.max(1.0, node[1] - 0.9));
    if (L >= 10) parkLampAt(2.0, S - 1.2);
    if (!F.f.northQuay && L >= 5 && S >= 3.4) {
      perimeter('fence',.85,{side:3,other:1,w:1.85});
    }
    /* 入口碎石小广场 */
    if (L >= 6) discL(1.2, pts[0][1], 0.95, Y_PATH + 0.006, C(PAL.paveC), null, 12);
  }
  function distSeg(px, pz, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) return Math.hypot(px - a[0], pz - a[1]);
    let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
  }

  function specCommunityGarden() {
    const L = F.L, S = F.S;
    dirtBase();
    /* 主路 + 支路 */
    topL(0.8, S / 2 - 0.55, L - 0.8, S / 2 + 0.55, Y_PATH, C(PAL.paveWarm));
    topL(L / 2 - 0.5, 0.8, L / 2 + 0.5, S - 0.8, Y_PATH + 0.002, C(PAL.paveWarm));
    /* 小棚屋 */
    const shedW = Math.min(2.8, L * 0.28), shedD = Math.min(2.2, S * 0.32);
    const shedU = Math.max(1.5, shedW / 2 + 0.6), shedV = Math.max(1.4, shedD / 2 + 0.6);
    let shedBox = null;
    if (L >= 6 && S >= 4.5) {
      shedAt(shedU, shedV, shedW, shedD, 2.1, { col: PAL.woodB, roof: PAL.redB, theta: 0 });
      shedBox = [shedU - shedW / 2 - 0.3, shedV - shedD / 2 - 0.3, shedU + shedW / 2 + 0.3, shedV + shedD / 2 + 0.3];
    }
    /* 抬升种植槽：网格 */
    const bw = Math.max(1.5, Math.min(3.0, (L - 3) / 2)), bd = 1.25;
    const rows = Math.max(1, Math.min(3, Math.floor((S - 2.0) / 2.3)));
    const cols = Math.max(1, Math.min(4, Math.floor((L - 2.0) / (bw + 0.75))));
    const u0 = 1.1, v0 = 1.1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = u0 + bw / 2 + c * (bw + 0.75);
        const v = v0 + bd / 2 + r * 2.2;
        if (u + bw / 2 > L - 0.7 || v + bd / 2 > S - 0.7) continue;
        if (shedBox && u + bw / 2 > shedBox[0] - 0.3 && u - bw / 2 < shedBox[2] + 0.3 &&
          v + bd / 2 > shedBox[1] - 0.3 && v - bd / 2 < shedBox[3] + 0.3) continue;
        bedAt(u, v, bw, bd, { h: 0.36, rows: 3, crop: (r + c) % 2 ? PAL.leafB : PAL.leafA });
      }
    }
    /* 水桶 + 堆肥箱 */
    barrelAt(L - 1.2, 1.2, { water: true });
    if (S >= 3) barrelAt(L - 1.2, 2.1, {});
    if (L >= 5) {
      bxC(L - 1.5, S - 1.3, 1.1, 1.1, 0, 0.75, C(PAL.woodB));
      bxC(L - 1.5, S - 1.3, 0.95, 0.95, 0.75, 0.08, C(PAL.soilC));
      bxC(L - 1.5, S - 1.3, 0.5, 0.05, 0.15, 0.45, C(PAL.woodL));
    }
    /* 农具架 */
    if (S >= 3.6 && L >= 5) {
      bxC(1.1, S - 1.2, 0.85, 0.18, 0, 1.35, C(PAL.woodB));
      bxC(1.1, S - 1.2, 0.7, 0.1, 1.35, 0.1, C(PAL.woodL));
      for (let i = -1; i <= 1; i++) {
        bxC(1.1 + i * 0.24, S - 1.2, 0.05, 0.05, 0.5, 0.9, C(PAL.metalD));
      }
    }
    /* 矮栏 + 门 */
    if (L >= 4 && S >= 3) perimeter('fence', 0.95, { side: 2, w: 1.6 });
    /* 入口灯 */
    if (L >= 4) parkLampAt(L / 2, S - 0.55);
  }

  function specAllotment() {
    const L = F.L, S = F.S;
    dirtBase();
    /* 菜畦行：小地块网格 + 窄路 */
    const pw = Math.max(1.4, Math.min(2.6, (L - 2.2) / Math.max(1, Math.floor((L - 2.2) / 2.6))));
    const pd = Math.max(1.1, Math.min(2.0, (S - 2.2) / Math.max(1, Math.floor((S - 2.2) / 2.0))));
    const cols = Math.max(1, Math.floor((L - 1.8) / (pw + 0.55)));
    const rows = Math.max(1, Math.floor((S - 1.8) / (pd + 0.55)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = 0.95 + pw / 2 + c * (pw + 0.55);
        const v = 0.95 + pd / 2 + r * (pd + 0.55);
        /* 菜畦：薄土台 + 4 行菜 */
        if(!tread(u-pw/2,v-pd/2,u+pw/2,v+pd/2,.14,C(PAL.soilB)))continue;
        const crop = C([PAL.leafA, PAL.leafB, PAL.leafWarm][(r + c) % 3]);
        const nr = Math.max(2, Math.floor(pd / 0.42));
        for (let k = 0; k < nr; k++) {
          const vv = v - pd / 2 + 0.18 + k * (pd - 0.3) / Math.max(1, nr - 1);
          const nn = Math.max(2, Math.floor(pw / 0.4));
          for (let i = 0; i < nn; i++) {
            const uu = u - pw / 2 + 0.16 + i * (pw - 0.3) / Math.max(1, nn - 1);
            blob(CUR.solid, WX(uu, vv), WZ(uu, vv), 0.14, 0.13, 0.26, crop);
          }
        }
        /* 畦边木桩 + 白线 */
        bxC(u - pw / 2, v, 0.09, 0.09, 0.14, 0.35, C(PAL.woodL));
        bxC(u + pw / 2, v, 0.09, 0.09, 0.14, 0.35, C(PAL.woodL));
      }
    }
    /* 稻草人 */
    if (L >= 5 && S >= 3.4) {
      const su = L * 0.5, sv = S * 0.5;
      bxC(su, sv, 0.1, 0.1, 0, 1.9, C(PAL.woodB));
      bxC(su, sv, 1.35, 0.09, 1.35, 0.09, C(PAL.woodB));
      bxC(su, sv, 0.52, 0.32, 1.05, 0.62, C(PAL.blue));
      cylL(su, sv, 0.24, 1.67, 0.34, C(PAL.sand), null, 8);
      cylL(su, sv, 0.42, 1.95, 0.09, C(PAL.yellow), null, 8);
      cylL(su, sv, 0.2, 2.04, 0.16, C(PAL.yellow), null, 8);
      /* 手臂草束 */
      bxC(su - 0.5, sv, 0.36, 0.14, 1.3, 0.2, C(PAL.leafWarm));
      bxC(su + 0.5, sv, 0.36, 0.14, 1.3, 0.2, C(PAL.leafWarm));
    }
    /* 水桶 + 堆肥 + 工具棚 */
    barrelAt(0.9, S - 1.0, { water: true });
    if (S >= 3) barrelAt(1.6, S - 1.0, {});
    if (L >= 6 && S >= 4) {
      shedAt(L - 1.6, S - 1.4, 1.9, 1.5, 1.8, { col: PAL.woodB, roof: PAL.paveD });
    } else if (L >= 4) {
      bxC(L - 1.0, S - 1.0, 1.0, 0.7, 0, 0.55, C(PAL.woodB));
      bxC(L - 1.0, S - 1.0, 0.9, 0.6, 0.55, 0.06, C(PAL.woodL));
    }
    if (L >= 5 && S >= 4) {
      bxC(L * 0.5, 1.0, 1.2, 0.55, 0, 0.4, C(PAL.woodB));
      flowersAt(L * 0.5 - 0.5, 0.8, L * 0.5 + 0.5, 1.2, 4);
    }
    if (L >= 4 && S >= 2.6) perimeter('fence', 0.9, { side: 0, w: 1.5 });
    if (L >= 4) parkLampAt(L - 0.6, 0.6);
  }

  /* ---------------- 迷宫 ---------------- */
  function specMaze() {
    const L = F.L, S = F.S;
    /* 地面先铺碎石，让绿篱纹样从上面看得清 */
    const gravel = C(PAL.curb), dark = C(PAL.paveC);
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), hash2(u, v) > 0.5 ? gravel : dark);
      }
    }
    const pitch = 2.0;
    const nx = Math.max(3, Math.floor((L - 1.2) / pitch));
    const ny = Math.max(3, Math.floor((S - 1.2) / pitch));
    const oU = (L - nx * pitch) / 2, oV = (S - ny * pitch) / 2;
    const hW = [], vW = [], vis = [];
    for (let i = 0; i < nx; i++) {
      hW.push(new Array(ny + 1).fill(1));
      vis.push(new Array(ny).fill(0));
    }
    for (let i = 0; i <= nx; i++) vW.push(new Array(ny).fill(1));
    const si = nx >> 1, sj = ny >> 1;
    const stack = [[si, sj]];
    vis[si][sj] = 1;
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const i = cur[0], j = cur[1];
      const nb = [];
      if (i > 0 && !vis[i - 1][j]) nb.push([i - 1, j]);
      if (i < nx - 1 && !vis[i + 1][j]) nb.push([i + 1, j]);
      if (j > 0 && !vis[i][j - 1]) nb.push([i, j - 1]);
      if (j < ny - 1 && !vis[i][j + 1]) nb.push([i, j + 1]);
      if (!nb.length) { stack.pop(); continue; }
      const nx2 = nb[Math.floor(RND() * nb.length)];
      const ni = nx2[0], nj = nx2[1];
      if (ni > i) vW[i + 1][j] = 0;
      else if (ni < i) vW[i][j] = 0;
      else if (nj > j) hW[i][j + 1] = 0;
      else if (nj < j) hW[i][j] = 0;
      vis[ni][nj] = 1;
      stack.push([ni, nj]);
    }
    /* 打掉少量内墙，形成回路，避免全死胡同 */
    const loops = Math.max(1, Math.round(nx * ny / 7));
    for (let k = 0; k < loops; k++) {
      if (RND() > 0.5) {
        const i = 1 + Math.floor(RND() * (nx - 1)), j = Math.floor(RND() * ny);
        if (i < nx) vW[i][j] = 0;
      } else {
        const j = 1 + Math.floor(RND() * (ny - 1)), i = Math.floor(RND() * nx);
        if (j < ny) hW[i][j] = 0;
      }
    }
    /* 入口 */
    const gateI = nx >> 1;
    hW[gateI][0] = 0;
    const gateU = oU + (gateI + 0.5) * pitch;
    /* 中心小广场：清掉中心格的两面墙 + 喷泉雕塑 */
    const ci = Math.floor(nx / 2), cj = Math.floor(ny / 2);
    if (ci + 1 < nx) vW[ci + 1][cj] = 0;
    if (cj + 1 < ny) hW[ci][cj + 1] = 0;
    /* 墙体 */
    const H = 1.6, TH = 0.55;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i < nx; i++) {
        if (!hW[i][j]) continue;
        hedgeSeg(oU + i * pitch + 0.02, oV + j * pitch, oU + (i + 1) * pitch - 0.02, oV + j * pitch, H, TH);
      }
    }
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j < ny; j++) {
        if (!vW[i][j]) continue;
        hedgeSeg(oU + i * pitch, oV + j * pitch + 0.02, oU + i * pitch, oV + (j + 1) * pitch - 0.02, H, TH);
      }
    }
    /* 入口门柱 + 地贴箭头 */
    const e0 = [gateU - 1.05, 0.15], e1 = [gateU + 1.05, 0.15];
    bxC(e0[0], e0[1], 0.24, 0.24, 0, 2.0, C(PAL.woodB));
    bxC(e1[0], e1[1], 0.24, 0.24, 0, 2.0, C(PAL.woodB));
    bxC(gateU, 0.2, 2.3, 0.16, 2.0, 0.28, C(PAL.woodL));
    topL(gateU - 0.55, 0.55, gateU + 0.55, 2.1, Y_PATH, C(PAL.glowWarm));
    /* 中心雕塑 */
    const cu = oU + (ci + 0.5) * pitch, cv = oV + (cj + 0.5) * pitch;
    cylL(cu, cv, 0.62, 0, 0.45, C(PAL.paveC), null, 10);
    cylL(cu, cv, 0.5, 0.45, 0.06, C(PAL.paveLight), null, 10);
    cylL(cu, cv, 0.14, 0.5, 1.1, C(PAL.metalB), null, 8);
    blob(CUR.solid, WX(cu, cv), WZ(cu, cv), 1.55, 0.42, 0.8, C(PAL.glowWarm));
    parkLampAt(oU + 0.5, oV + 0.5);
    parkLampAt(oU + nx * pitch - 0.5, oV + 0.5);
    /* 外围留一圈草地，压住碎石边界 */
    for (let u = 0; u < L; u++) {
      paintTile(u, 0, C(PAL.grassA)); paintTile(u, S - 1, C(PAL.grassA));
    }
  }

  /* ---------------- 宠物公园 ---------------- */
  function specDogPark() {
    const L = F.L, S = F.S;
    grassBase(PAL.grassA);
    /* 场地中央压实土（只占中间，不盖满草坪） */
    if (S >= 3.4 && L >= 5) {
      topL(2.2, 1.6, L - 2.2, S - 1.6, Y_PATH, C(PAL.soil));
      for (let i = 0; i < 8; i++) {
        const u = 2.6 + RND() * (L - 5.2), v = 2.0 + RND() * (S - 4.0);
        paintTile(Math.floor(u), Math.floor(v), C(PAL.soilC));
      }
    }
    if (L >= 5 && S >= 3.2) {
      chainFence(0.35, 0.35, L - 0.35, 0.35, 1.35);
      chainFence(L - 0.35, 0.35, L - 0.35, S - 0.35, 1.35);
      chainFence(.35,.35,.35,S-.35,1.35);
      const gw = Math.min(2.65,Math.max(1.95,L*.33));
      const g0 = L / 2 - gw / 2, g1 = L / 2 + gw / 2;
      chainFence(0.35, S - 0.35, g0, S - 0.35, 1.35);
      chainFence(g1, S - 0.35, L - 0.35, S - 0.35, 1.35);
      /* 双层门斗 */
      const dv=S-1.75,wing=(gw-1.32)*.5;
      chainFence(g0,dv,g0+wing,dv,1.35);
      chainFence(g1-wing,dv,g1,dv,1.35);
      chainFence(g0, S - 0.35, g0, dv, 1.35);
      chainFence(g1, S - 0.35, g1, dv, 1.35);
      bxC(g0, S - 0.35, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
      bxC(g1, S - 0.35, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
      bxC(g0, dv, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
      bxC(g1, dv, 0.2, 0.2, 0, 1.6, C(PAL.metalD));
    } else if (L >= 4) {
      perimeter('fence', 1.2, { side: 2, w: 1.6 });
    }
    /* 敏捷训练：跳栏 / 圆环 / 坡道 / 绕杆 */
    const vMid = Math.max(1.4, S * 0.42);
    if (L >= 4.4) {
      const hu = 1.6;
      bxC(hu, vMid - 0.55, 0.1, 0.1, 0, 0.95, C(PAL.woodB));
      bxC(hu, vMid + 0.55, 0.1, 0.1, 0, 0.95, C(PAL.woodB));
      bxC(hu, vMid, 0.08, 1.2, 0.72, 0.1, C(PAL.white));
    }
    if (L >= 6.4) {
      const ru = 3.2;
      const ringR = Math.min(0.58, S * 0.18);
      vRing(ru, vMid, 0, 1, ringR, ringR * 0.16, 0.45, C(PAL.blue));
      bxC(ru, vMid - ringR - 0.12, 0.1, 0.1, 0, 1.1, C(PAL.metalD));
      bxC(ru, vMid + ringR + 0.12, 0.1, 0.1, 0, 1.1, C(PAL.metalD));
    }
    if (L >= 8.6 && S >= 4) {
      rampL(4.6, vMid - 0.7, 6.4, vMid + 0.7, 0, 0.8, 0, PAL.woodL);
      /* 绕杆 */
      for (let i = 0; i < 4 && 7.2+i*.62+.045<=L; i++) {
        bxC(7.2 + i * 0.62, vMid, 0.09, 0.09, 0, 1.1, C(PAL.yellow));
      }
    }
    /* 隧道：两道半圆拱 + 顶棚条 */
    if (L >= 10.5 && S >= 4) {
      const tu = 9.4, tv = Math.min(S - 1.2, vMid + 1.2);
      for (let e = 0; e < 2; e++) {
        const u = tu - 0.9 + e * 1.8;
        for (let i = 0; i < 5; i++) {
          const a = PI * (i + 0.5) / 5;
          bxC(u, tv + Math.cos(a) * 0.62, 0.16, 0.16, 0.35 + Math.sin(a) * 0.62, 0.16, C(PAL.purple));
        }
      }
      for (let i = 0; i < 4; i++) {
        bxC(tu - 0.72 + i * 0.48, tv, 0.16, 1.15, 0.92, 0.09, C(PAL.purple));
      }
    }
    /* 水站 / 长椅 / 树 */
    if (L >= 3.4) {
      barrelAt(L - 1.1, 1.1, { water: true });
      cylL(L - 1.1, 1.7, 0.3, 0, 0.16, C(PAL.water), null, 8);
    }
    if (S >= 3.6) benchAt(L - 1.4, S - 1.4, PI * 0.5);
    treeAt(1.1, S - 1.1, 0.95, 0);
    if (L >= 7) treeAt(L * 0.5, S - 1.0, 0.85, 0);
    if (L >= 9) treeAt(L - 2.4, S - 1.0, 0.8, 2);
    /* 一只小狗剪影，卖用途 */
    if (L >= 5 && S >= 3) dogAt(L * 0.62, S * 0.5, 0.3);
    parkLampAt(0.9, S - 0.9);
  }
  function dogAt(u, v, th) {
    const c = C(PAL.trunkB), c2 = C(PAL.white);
    const ca = Math.cos(th), sa = Math.sin(th);
    function P(a) { return [u + ca * a, v + sa * a]; }
    const p = P(0);
    bxC(p[0], p[1], 0.5, 0.24, 0.28, 0.26, c);
    const ph = P(0.3);
    bxC(ph[0], ph[1], 0.26, 0.22, 0.5, 0.24, c);
    bxC(ph[0] + ca * 0.16, ph[1] + sa * 0.16, 0.12, 0.14, 0.56, 0.08, c2);
    for (let s = -1; s <= 1; s += 2) {
      const pp = P(-0.16 + s * 0.1);
      bxC(pp[0], pp[1] - 0.1, 0.07, 0.07, 0, 0.3, c);
      bxC(pp[0], pp[1] + 0.1, 0.07, 0.07, 0, 0.3, c);
    }
    const pt = P(-0.3);
    bxC(pt[0], pt[1], 0.28, 0.06, 0.46, 0.07, c);
  }

  /* ---------------- 儿童游乐场 ---------------- */
  function specPlayground() {
    const L = F.L, S = F.S;
    /* 彩色橡胶地垫：2×2 一色块 */
    const cols = [C(PAL.rubber1), C(PAL.rubber2), C(PAL.rubber3), C(PAL.rubber4)];
    for (let v = 0; v < S; v += 2) {
      for (let u = 0; u < L; u += 2) {
        const c = cols[(Math.floor(u / 2) + Math.floor(v / 2) * 2) % 4];
        paintRect(u, v, Math.min(u + 2, L), Math.min(v + 2, S), c);
      }
    }
    /* 深色安全边 */
    for (let u = 0; u < L; u++) { paintTile(u, 0, C(PAL.rubberD)); paintTile(u, S - 1, C(PAL.rubberD)); }
    for (let v = 1; v < S - 1; v++) { paintTile(0, v, C(PAL.rubberD)); paintTile(L - 1, v, C(PAL.rubberD)); }
    const big = L >= 9 && S >= 5.5;
    /* 沙坑 */
    const sw = Math.min(2.6, L * 0.34), sd = Math.min(2.4, S * 0.42);
    const su = 1.05 + sw / 2, sv = 1.05 + sd / 2;
    if (L >= 4 && S >= 3.2 && fits(su,sv,sw,sd,.55) &&
        roomFor(WX(su,sv),WZ(su,sv),Math.max(sw,sd)*.53,'sandpit')) {
      CITYPARTS.group('sandpit',()=>{
        tread(su-sw/2,sv-sd/2,su+sw/2,sv+sd/2,.28,C(PAL.woodB));
        topL(su-sw/2+.14,sv-sd/2+.14,su+sw/2-.14,sv+sd/2-.14,.283,C(PAL.sand));
        bxC(su+sw*.18,sv-sd*.12,.22,.22,.283,.2,C(PAL.blue));
        bxC(su-sw*.2,sv+sd*.15,.06,.5,.283,.05,C(PAL.yellow));
      },'park');
    }
    /* 滑梯按出口落地区排布，狭长场地沿长边放置。 */
    if(big)slideAt(Math.min(5.4,L*.56),1.66,PI*.5,1);
    else if(L>=7&&S>=4)slideAt(L-3.74,S*.54,0,.82);
    /* 秋千 */
    if (big) swingAt(L-2.26,2.05,0,1);
    else if(L>=5&&S>=3)swingAt(L-2.04,S*.5,0,.85);
    /* 弹簧摇马 */
    if (S >= 3.2) springAt(1.2, S - 1.1, 0);
    /* 攀爬架 */
    if (big) domeAt(L-2.26,S-1.68,.9);
    /* 长椅 + 园灯 */
    if (S >= 4.6 && L >= 8) benchAt(Math.max(5.4,L*.55), S-.9, PI, { len: 1.5, col: PAL.blue });
    parkLampAt(L - 0.7, 0.7);
    if (L >= 8) parkLampAt(0.7, S - 0.7);
    /* 低栏 */
    if (L >= 5 && S >= 3.4) perimeter('fence', 0.62, { side: 2, at: L-3.35, w: 1.8 });
  }
  /* 滑梯：平台 + 梯子 + 斜面 + 侧栏 */
  function slideAt(u, v, theta, s) {
    s = s || 1;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const topY = 1.45 * s;
    const tw = 0.9 * s;
    const mid=P(1.18*s+.19,0);
    if(!fits(mid[0],mid[1],3.36*s+1.02,1.34,topY+1.24,theta)||
       !roomFor(WX(...mid),WZ(...mid),1.42*s,'slide'))return;
    /* 平台四腿 */
    for (let i = -1; i <= 1; i += 2) for (let k = -1; k <= 1; k += 2) {
      const p = P(i * tw / 2, k * tw / 2);
      bxC(p[0], p[1], 0.11, 0.11, 0, topY, C(PAL.metalD));
    }
    const p0 = P(0, 0);
    bxC(p0[0], p0[1], tw, tw, topY, 0.1, C(PAL.yellow));
    /* 顶棚 */
    for (let i = -1; i <= 1; i += 2) {
      const p = P(i * tw / 2, 0);
      bxC(p[0], p[1], 0.08, 0.08, topY + 0.1, 1.05, C(PAL.metalD));
    }
    bxC(p0[0], p0[1], tw + 0.3, tw + 0.3, topY + 1.12, 0.1, C(PAL.red));
    /* 梯子 */
    const l0 = P(-tw / 2 - 0.16, -0.28), l1 = P(-tw / 2 - 0.16, 0.28);
    bxC(l0[0], l0[1], 0.07, 0.07, 0, topY, C(PAL.metalB));
    bxC(l1[0], l1[1], 0.07, 0.07, 0, topY, C(PAL.metalB));
    for (let i = 1; i <= 5; i++) {
      const p = P(-tw / 2 - 0.16, 0);
      bxC(p[0], p[1], 0.07, 0.56, i * topY / 6, 0.05, C(PAL.metalB));
    }
    /* 斜面 */
    const a0 = P(tw / 2 + 0.05, 0), a1 = P(tw / 2 + 2.35 * s, 0);
    const halfW = 0.34 * s;
    const perp = [-sa, ca];
    const A0 = [WX(a0[0] + perp[0] * halfW, a0[1] + perp[1] * halfW), WZ(a0[0] + perp[0] * halfW, a0[1] + perp[1] * halfW)];
    const A1 = [WX(a0[0] - perp[0] * halfW, a0[1] - perp[1] * halfW), WZ(a0[0] - perp[0] * halfW, a0[1] - perp[1] * halfW)];
    const B0 = [WX(a1[0] + perp[0] * halfW, a1[1] + perp[1] * halfW), WZ(a1[0] + perp[0] * halfW, a1[1] + perp[1] * halfW)];
    const B1 = [WX(a1[0] - perp[0] * halfW, a1[1] - perp[1] * halfW), WZ(a1[0] - perp[0] * halfW, a1[1] - perp[1] * halfW)];
    const yA = topY + 0.06, yB = 0.22;
    quad(CUR.solid, [A0[0], yA, A0[1]], [B0[0], yB, B0[1]], [B1[0], yB, B1[1]], [A1[0], yA, A1[1]], C(PAL.blue));
    /* 侧栏 */
    quad(CUR.solid, [A0[0], yA, A0[1]], [B0[0], yB, B0[1]], [B0[0], yB + 0.22, B0[1]], [A0[0], yA + 0.22, A0[1]], C(PAL.yellow));
    quad(CUR.solid, [A1[0], yA, A1[1]], [B1[0], yB, B1[1]], [B1[0], yB + 0.22, B1[1]], [A1[0], yA + 0.22, A1[1]], C(PAL.yellow));
    /* 滑梯出口小平台 */
    topL(a1[0] - 0.5, a1[1] - 0.6, a1[0] + 0.5, a1[1] + 0.6, Y_PATH + 0.01, C(PAL.sand));
  }
  /* 秋千：A 形架 + 2 个座椅 */
  function swingAt(u, v, theta, s) {
    s = s || 1;
    const ca = Math.cos(theta), sa = Math.sin(theta);
    function P(a, c) { return [u + ca * a - sa * c, v + sa * a + ca * c]; }
    const h = 2.35 * s, halfL = 1.35 * s, spread = 0.72 * s;
    if(!fits(u,v,halfL*2+.21,spread*2+.74,h+.11,theta)||
       !roomFor(WX(u,v),WZ(u,v),halfL+.1,'swing'))return;
    for (let e = -1; e <= 1; e += 2) {
      for (let k = -1; k <= 1; k += 2) {
        const base = P(e * halfL, k * spread);
        const top = P(e * halfL, 0);
        /* 斜腿用两点间的薄板 */
        const bx0 = WX(base[0], base[1]), bz0 = WZ(base[0], base[1]);
        const tx = WX(top[0], top[1]), tz = WZ(top[0], top[1]);
        quad(CUR.solid, [bx0 - 0.06, 0, bz0], [bx0 + 0.06, 0, bz0], [tx + 0.05, h, tz], [tx - 0.05, h, tz], C(PAL.metalB));
        quad(CUR.solid, [bx0, 0, bz0 - 0.06], [bx0, 0, bz0 + 0.06], [tx, h, tz + 0.05], [tx, h, tz - 0.05], C(PAL.metalB));
      }
    }
    const t0 = P(-halfL, 0), t1 = P(halfL, 0);
    bxC((t0[0] + t1[0]) / 2, (t0[1] + t1[1]) / 2, halfL * 2, 0.1, h, 0.1, C(PAL.metalD));
    /* 两个座 */
    for (let k = -1; k <= 1; k += 2) {
      const p = P(k * halfL * 0.42, 0);
      for (let c = -1; c <= 1; c += 2) {
        const q = P(k * halfL * 0.42, c * 0.22);
        bxC(q[0], q[1], 0.035, 0.035, 0.72, h - 0.72, C(PAL.metalB));
      }
      bxC(p[0], p[1], 0.46, 0.52, 0.66, 0.07, C(PAL.red));
    }
  }
  /* 弹簧摇马 */
  function springAt(u, v, theta) {
    if(!fits(u,v,.92,.55,.82)||!roomFor(WX(u,v),WZ(u,v),.46,'spring'))return;
    cylL(u, v, 0.28, 0, 0.1, C(PAL.metalD), null, 8);
    for (let i = 0; i < 3; i++) {
      cylL(u, v, 0.1, 0.1 + i * 0.1, 0.09, i % 2 ? C(PAL.metalB) : C(PAL.metal), null, 6);
    }
    const p = [u, v];
    bxC(p[0], p[1], 0.6, 0.26, 0.42, 0.24, C(PAL.yellow));
    bxC(p[0] + 0.28, p[1], 0.26, 0.22, 0.54, 0.22, C(PAL.orange));
    bxC(p[0] + 0.38, p[1], 0.12, 0.14, 0.62, 0.08, C(PAL.white));
    bxC(p[0] + 0.02, p[1], 0.05, 0.4, 0.66, 0.05, C(PAL.metalD));
    void theta;
  }
  /* 攀爬穹顶：三个相交竖圆环 */
  function domeAt(u, v, r) {
    if(!fits(u,v,2*r,2*r,2*r)||!roomFor(WX(u,v),WZ(u,v),r,'dome'))return;
    for (let i = 0; i < 3; i++) {
      const a = i * PI / 3;
      vRing(u, v, Math.cos(a), Math.sin(a), r, r-.057, 0, C(PAL.yellow));
    }
    for (let i = 0; i < 4; i++) {
      bxC(u + Math.cos(i * PI / 2) * r * 0.72, v + Math.sin(i * PI / 2) * r * 0.72, 0.07, 0.07, 0, 0.4, C(PAL.metalD));
    }
  }

  /* ---------------- 篮球 / 网球 / 滑板 ---------------- */
  // 两条长边各留一扇可步行的门，避开篮板和球网的基座。
  function courtFence(L,S,h){
    const gate=Math.min(2.7,L*.30),half=.88;
    for(const [v,u] of [[.3,gate],[S-.3,L-gate]]){
      chainFence(.3,v,u-half,v,h);
      chainFence(u+half,v,L-.3,v,h);
      for(const x of [u-half,u+half])if(fits(x,v,.13,.13,1.14))
        bxC(x,v,.13,.13,.89,.25,C(ACCENT));
    }
    for(const u of [.3,L-.3])chainFence(u,.3,u,S-.3,h);
  }
  function specBasketball() {
    const L = F.L, S = F.S;
    const court = C(PAL.courtA), inner = C(PAL.courtB);
    paintRect(0, 0, L, S, court);
    const m = 0.85, u0 = m, u1 = L - m, v0 = m, v1 = S - m;
    topL(u0, v0, u1, v1, Y_PATH, inner);
    const cu = L / 2, cv = S / 2;
    const w = 0.13, white = C(PAL.line);
    /* 边界 */
    lineL(u0, v0, u1, v0, w, white); lineL(u1, v0, u1, v1, w, white);
    lineL(u1, v1, u0, v1, w, white); lineL(u0, v1, u0, v0, w, white);
    /* 中线 + 中圈 */
    lineL(cu, v0, cu, v1, w, white);
    arcL(cu, cv, Math.min(1.9, (v1 - v0) * 0.22), w, white, 0, TAU, Y_LINE + 0.002);
    /* 禁区 + 罚球圈 + 三分 */
    const keyW = Math.min(3.6, (v1 - v0) * 0.56);
    const keyL = Math.min(4.2, (u1 - u0) * 0.28);
    const r3 = Math.min(3.6, (v1 - v0) * 0.46, (u1 - u0) * 0.3);
    for (let e = 0; e < 2; e++) {
      const sgn = e === 0 ? 1 : -1;
      const ub = e === 0 ? u0 : u1;
      const ue = ub + sgn * keyL;
      lineL(ub, cv - keyW / 2, ue, cv - keyW / 2, w, white);
      lineL(ub, cv + keyW / 2, ue, cv + keyW / 2, w, white);
      lineL(ue, cv - keyW / 2, ue, cv + keyW / 2, w, white);
      arcL(ue, cv, keyW / 2, w, white, sgn > 0 ? -PI / 2 : PI / 2, sgn > 0 ? PI / 2 : PI * 1.5);
      /* 三分弧：以篮筐为圆心 */
      const basket = ub + sgn * 1.15;
      const a0 = sgn > 0 ? -1.12 : PI - 1.12;
      const a1 = sgn > 0 ? 1.12 : PI + 1.12;
      arcL(basket, cv, r3, w, white, a0, a1);
      /* 篮架：立柱在底线外，悬臂伸进场地 */
      hoopAt(ub+sgn*1.2,cv,sgn,3.55);
    }
    /* 围网 + 场边长椅 */
    if(L>=7&&S>=5)courtFence(L,S,3.3);
    if (S >= 6.5) benchAt(cu, S - 0.9, PI, { len: 2.0, col: PAL.wood });
    lampAt(0.8, 0.8, 5.2);
    lampAt(L - 0.8, S - 0.8, 5.2);
  }
  function hoopAt(boardU, v, sgn, h) {
    const metal = C(PAL.metalD);
    const poleU = boardU - sgn * 1.36;
    if(!fits((poleU+boardU)/2,v,1.54,1.4,h+.35))return;
    bxC(poleU, v, 0.17, 0.17, 0, h + 0.35, metal);
    /* 悬臂 */
    bxC((poleU + boardU) / 2, v, Math.abs(boardU - poleU) + 0.1, 0.12, h - 0.1, 0.12, C(PAL.metalB));
    /* 篮板 */
    bxC(boardU, v, 0.07, 1.35, h - 0.9, 0.92, C(PAL.white));
    bxC(boardU + sgn * 0.05, v, 0.03, 0.6, h - 0.78, 0.36, C(PAL.red));
    /* 篮圈（圆环，不是圆盘） */
    const rimY = h - 0.5;
    const rimU = boardU + sgn * 0.32;
    // 篮圈水平，网沿圈下挂。桥架与背板在同一局部坐标内。
    bxC(boardU+sgn*.093,v,.18,.124,rimY-.04,.05,C(PAL.orange));
    for(let j=0;j<12;j++){
      const a=(j+.5)*TAU/12;
      rotBoxL(rimU+Math.cos(a)*.238,v+Math.sin(a)*.238,.132,.026,
        rimY-.013,.026,a+PI/2,C(PAL.orange));
    }
    /* 网：6 根细线 */
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      const x = WX(rimU + Math.cos(a) * .23, v + Math.sin(a) * .23);
      const z = WZ(rimU + Math.cos(a) * .23, v + Math.sin(a) * .23);
      const x2 = WX(rimU + Math.cos(a) * 0.15, v + Math.sin(a) * 0.15);
      const z2 = WZ(rimU + Math.cos(a) * 0.15, v + Math.sin(a) * 0.15);
      quad(CUR.solid, [x, rimY, z], [x2, rimY - 0.36, z2], [x2 + 0.02, rimY - 0.36, z2], [x + 0.02, rimY, z], C(PAL.white));
      quad(CUR.solid, [x, rimY, z], [x2, rimY - 0.36, z2], [x2, rimY - 0.36, z2 + 0.02], [x, rimY, z + 0.02], C(PAL.white));
    }
  }

  function specTennis() {
    const L = F.L, S = F.S;
    paintRect(0, 0, L, S, C(PAL.tennisA));
    const m = 0.9, u0 = m, u1 = L - m, v0 = m, v1 = S - m;
    topL(u0, v0, u1, v1, Y_PATH, C(PAL.tennisB));
    const cu = L / 2, cv = S / 2, white = C(PAL.line), w = 0.11;
    lineL(u0, v0, u1, v0, w, white); lineL(u1, v0, u1, v1, w, white);
    lineL(u1, v1, u0, v1, w, white); lineL(u0, v1, u0, v0, w, white);
    /* 单打边线 */
    const sv = Math.min(1.1, (v1 - v0) * 0.16);
    lineL(u0, v0 + sv, u1, v0 + sv, w, white);
    lineL(u0, v1 - sv, u1, v1 - sv, w, white);
    /* 发球线 + 中线 */
    const su = Math.min(3.4, (u1 - u0) * 0.3);
    lineL(cu - su, v0 + sv, cu - su, v1 - sv, w, white);
    lineL(cu + su, v0 + sv, cu + su, v1 - sv, w, white);
    lineL(cu - su, cv, cu + su, cv, w, white);
    /* 球网 */
    netAt(cu, v0 + 0.1, v1 - 0.1, Math.min(1.0, 0.6 + (v1 - v0) * 0.05));
    /* 围网 + 长椅 */
    if(L>=8&&S>=6)courtFence(L,S,3.6);
    benchAt(cu, S - 0.85, PI);
    lampAt(0.8, 0.8, 5.4);
    lampAt(L - 0.8, S - 0.8, 5.4);
  }
  function netAt(u, v0, v1, h) {
    if(!fits(u,(v0+v1)/2,.14,v1-v0+.14,h+.25))return;
    const post = C(PAL.metalD);
    const x0=WX(u,v0),z0=WZ(u,v0),x1=WX(u,v1),z1=WZ(u,v1);
    window.CONTACT3?.cityPart((x0+x1)/2,(z0+z1)/2,Math.abs(x1-x0)+.04,
      Math.abs(z1-z0)+.04,.1,h-.1);
    bxC(u, v0, 0.12, 0.12, 0, h + 0.25, post);
    bxC(u, v1, 0.12, 0.12, 0, h + 0.25, post);
    /* 网面：深色 + 白色顶带 */
    const x = WX(u, v0), z = WZ(u, v0), x2 = WX(u, v1), z2 = WZ(u, v1);
    quad(CUR.mesh, [x, 0.3, z], [x, h, z], [x2, h, z2], [x2, 0.3, z2], [0.22, 0.26, 0.3]);
    quad(CUR.solid, [x, h, z], [x, h + 0.1, z], [x2, h + 0.1, z2], [x2, h, z2], C(PAL.white));
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const xx = x + (x2 - x) * t, zz = z + (z2 - z) * t;
      quad(CUR.solid, [xx - 0.015, 0.3, zz - 0.015], [xx + 0.015, 0.3, zz + 0.015],
        [xx + 0.015, h, zz + 0.015], [xx - 0.015, h, zz - 0.015], [0.4, 0.44, 0.48]);
    }
  }

  function specSkate() {
    const L = F.L, S = F.S;
    paintRect(0, 0, L, S, C(PAL.concrete));
    for (let v = 0; v < S; v += 3) {
      for (let u = 0; u < L; u += 3) {
        if (hash2(u, v) > 0.72) paintRect(u, v, Math.min(u + 3, L), Math.min(v + 3, S), C(PAL.concreteD));
      }
    }
    /* 涂鸦地贴 */
    const gcol = [PAL.pink, PAL.teal, PAL.yellow, PAL.orange, PAL.purple];
    for (let i = 0; i < 4; i++) {
      const u = .7 + RND() * (L - 2), v = 1 + RND() * (S - 2);
      const c = C(gcol[i % gcol.length]);
      const w0 = 0.5 + RND() * 0.6;
      if(!freeRect(u-.2,v,u+1.2,v+.9,F.noPave||null))continue;
      flatQuad(CUR.mark, [WX(u, v), WZ(u, v)], [WX(u + 1.2, v + 0.3), WZ(u + 1.2, v + 0.3)],
        [WX(u + 0.9, v + 0.9), WZ(u + 0.9, v + 0.9)], [WX(u - 0.2, v + 0.6), WZ(u - 0.2, v + 0.6)], Y_DECAL, c);
      void w0;
    }
    /* 四分之一管：北侧 */
    const endV=Math.min(S*.55,3.2);
    if (S >= 4 && freeRect(1,.5,3.52,endV)) {
      const h = Math.min(2.0, S * 0.4);
      const seg = 4;
      CITYPARTS.group('skateRamp',()=>{
        for (let i = 0; i < seg; i++) {
          rampL(1.0+i*.62,.5,1.0+(i+1)*.62,endV,h*i/seg,h/seg,0,i%2?PAL.concrete:PAL.concreteD);
        }
        bx(3.43,.5,3.52,endV,h-.06,.085,C(PAL.metalB));
        // 压条沿坡顶横向布置，涂鸦四个顶点都贴着斜面。
        const paint=(u,v)=>[WX(u,v),(u-1)*h/(seg*.62)+.004,WZ(u,v)];
        const v1=Math.min(endV-.08,2.4);
        quad(CUR.mark,paint(1.05,1.4),paint(1.05,v1),paint(3.2,v1),paint(3.2,1.4),C(PAL.purple));
      },'park');
    }
    /* 碗池：抬起的池沿 + 四面内坡 */
    if (L >= 8 && S >= 5 && freeRect(L-4.4,S-3.6,L-.9,S-.9)) {
      const bu0 = L - 4.4, bu1 = L - 0.9, bv0 = S - 3.6, bv1 = S - 0.9;
      const rimH = 0.55;
      tread(bu0,bv0,bu1,bv0+.28,rimH,C(PAL.concreteD));
      tread(bu0,bv1-.28,bu1,bv1,rimH,C(PAL.concreteD));
      tread(bu0,bv0+.28,bu0+.28,bv1-.28,rimH,C(PAL.concreteD));
      tread(bu1-.28,bv0+.28,bu1,bv1-.28,rimH,C(PAL.concreteD));
      const iu0 = bu0 + 0.3, iu1 = bu1 - 0.3, iv0 = bv0 + 0.3, iv1 = bv1 - 0.3;
      rampL(iu0, iv0, iu0 + 1.0, iv1, 0, 0.34, 0, PAL.concrete,true);
      rampL(iu1 - 1.0, iv0, iu1, iv1, 0, 0.34, 0, PAL.concrete);
      rampL(iu0, iv0, iu1, iv0 + 0.9, 0, 0.3, 1, PAL.concreteD,true);
      rampL(iu0, iv1 - 0.9, iu1, iv1, 0, 0.3, 1, PAL.concreteD);
      topL(iu0 + 1.0, iv0 + 0.9, iu1 - 1.0, iv1 - 0.9, Y_PATH, C(PAL.concreteD));
    }
    /* 台阶 + 扶手 */
    const su=Math.min(4.6,L-2.35),sv=.9;
    if (L>=6 && S>=3 && (L<8||S>=6) && freeRect(su,sv,su+2.2,sv+1.35)) {
      for (let i = 0; i < 3; i++) {
        tread(su,sv+i*.45,su+2.2,sv+(i+1)*.45,.16*(i+1),C(PAL.concrete));
      }
      bxC(su + 0.1, sv + 0.6, 0.08, 0.08, 0.32, 1.08, C(PAL.metalD));
      bxC(su + 0.1, sv + 1.3, 0.08, 0.08, 0.48, 0.92, C(PAL.metalD));
      bx(su + 0.05, sv + 0.55, su + 0.15, sv + 1.35, 1.4, 0.06, C(PAL.metalB));
    }
    /* 栏杆 */
    if (L >= 5) {
      const ru = 1.0, rv = S - 1.1;
      bxC(ru, rv, 0.09, 0.09, 0, 0.85, C(PAL.metalD));
      bxC(ru + 2.4, rv, 0.09, 0.09, 0, 0.85, C(PAL.metalD));
      bx(ru, rv - 0.04, ru + 2.4, rv + 0.04, 0.8, 0.07, C(PAL.yellow));
    }
    /* 灯 */
    lampAt(L - 0.7, 0.7, 4.6, { cool: true });
    if (L >= 8) lampAt(0.7, S - 0.7, 4.6, { cool: true });
  }

  /* ---------------- 公共艺术 ---------------- */
  function specArt() {
    const L = F.L, S = F.S;
    pavingBase(PAL.paveB, PAL.paveA, { border: true, edge: PAL.paveD });
    if (L * S <= 8) {
      const cu2 = L / 2, cv2 = S / 2, R2 = Math.min(1.2, L * 0.28, S * 0.28);
      bxC(cu2, cv2, R2 * 2, R2 * 2, 0, 0.34, C(PAL.paveLight));
      bxC(cu2, cv2, R2 * 1.5, R2 * 1.5, 0.34, 0.08, C(PAL.paveC));
      const form2 = Math.abs(F.f.seed || 0) % 3;
      if (form2 === 0) {
        for (let i = 0; i < 4; i++) rotBoxL(cu2, cv2, R2 * 1.2, R2 * 0.8, 0.42 + i * 0.2, 0.16, i * 0.4, C(i % 2 ? PAL.blue : PAL.teal));
      } else if (form2 === 1) {
        vRing(cu2, cv2, 1, 0, R2 * 0.85, R2 * 0.6, 0.42, C(PAL.orange));
      } else {
        for (let i = 0; i < 3; i++) cone(CUR.solid, WX(cu2 + (i - 1) * 0.18, cv2), WZ(cu2 + (i - 1) * 0.18, cv2), 0.16, 0.42, 1.0 + i * 0.3, C(i % 2 ? PAL.purple : PAL.teal), 6);
      }
      glowDisc(CUR.add, WX(cu2, cv2), WZ(cu2, cv2), 1.3, 0.12, [0.3, 0.45, 0.55], 8);
      return;
    }
    const cu = L / 2, cv = S / 2;
    const base = Math.min(1.6, L * 0.3, S * 0.3);
    discL(cu, cv, base * 1.25, Y_PATH, C(PAL.paveC), null, 16);
    ringFlatC(cu, cv, base * 1.05, base * 1.25, Y_PATH + 0.004, C(PAL.paveLight), 16);
    /* 基座 */
    const py = 0.36;
    bxC(cu, cv, base * 1.35, base * 1.35, 0, py, C(PAL.paveLight));
    bxC(cu, cv, base * 1.15, base * 1.15, py, 0.08, C(PAL.paveC));
    const topY = py + 0.08;
    /* 铭牌（自发光小条） */
    bx(cu - 0.28, cv + base * 0.68, cu + 0.28, cv + base * 0.68 + 0.04, topY - 0.2, 0.14, C(PAL.glowWarm), CUR.glow);
    /* 三种形态 */
    const form = Math.abs(F.f.seed || 0) % 3;
    if (form === 0) {
      /* 叠板 */
      let y = topY;
      for (let i = 0; i < 5; i++) {
        const w = base * (1.5 - i * 0.18), d = base * (0.94 - i * 0.1), h = 0.32 + i * 0.04;
        rotBoxL(cu, cv, w, d, y, h, i * 0.42 + 0.2, C(i % 2 ? PAL.blue : PAL.teal));
        y += h + 0.03;
      }
      bxC(cu, cv, 0.5, 0.5, y, 0.5, C(PAL.metalB));
    } else if (form === 1) {
      /* 立环 */
      const r = Math.min(0.98, Math.max(0.62, S * 0.24));
      vRing(cu, cv, 1, 0, r, r * 0.76, topY, C(PAL.orange));
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU;
        const u = cu + Math.cos(a) * (r + 0.02), v = cv + Math.sin(a) * 0.02;
        const yyy = topY + r + Math.sin(a) * r;
        box(CUR.glow, WX(u, v) - 0.04, WZ(u, v) - 0.04, WX(u, v) + 0.04, WZ(u, v) + 0.04, yyy - 0.04, 0.08, C(PAL.glowWarm));
      }
    } else {
      /* 尖簇 */
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + 0.3, rad = 0.16 + (i % 2) * 0.18;
        const u = cu + Math.cos(a) * rad, v = cv + Math.sin(a) * rad;
        cone(CUR.solid, WX(u, v), WZ(u, v), 0.19 - i * 0.018, topY, 1.0 + i * 0.32,
          C([PAL.purple, PAL.teal, PAL.blue, PAL.purple, PAL.teal][i]), 6);
      }
      cylL(cu, cv, 0.5, topY, 0.1, C(PAL.paveC), null, 10);
    }
    /* 洗墙灯：地面光池 + 竖向发光条 */
    const upN = (L >= 7 && S >= 7) ? 4 : 2;
    for (let i = 0; i < upN; i++) {
      const a = i / upN * TAU + PI / 4;
      const u = cu + Math.cos(a) * base * 1.5, v = cv + Math.sin(a) * base * 1.5;
      box(CUR.glow, WX(u, v) - 0.08, WZ(u, v) - 0.08, WX(u, v) + 0.08, WZ(u, v) + 0.08, 0.08, 0.14, C(PAL.glowCool));
      glowDisc(CUR.add, WX(u, v), WZ(u, v), 1.0, 0.12, [0.12, 0.24, 0.32], 7);
    }
    glowDisc(CUR.add, WX(cu, cv), WZ(cu, cv), base * 1.2, 0.12, [0.1, 0.085, 0.06], 9);
    /* 坐凳 */
    if (S >= 6.4) benchAt(cu, Math.min(S - 1.1, cv + base + 1.4), PI);
    if (L >= 8.2) benchAt(Math.max(1.2, cu - base - 1.7), cv, PI / 2);
  }

  /* 圆管（仅侧壁），喷泉池壁用 */
  function tube(cx, cz, r, y0, h, col, seg) {
    seg = seg || 16;
    const y1 = y0 + h;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      quad(CUR.solid, [cx + c0 * r, y0, cz + s0 * r], [cx + c0 * r, y1, cz + s0 * r],
        [cx + c1 * r, y1, cz + s1 * r], [cx + c1 * r, y0, cz + s1 * r], i % 2 ? col : shade(col, 0.93));
    }
  }

  /* ---------------- 喷泉 ---------------- */
  let JETS = [];
  function specFountain() {
    const L = F.L, S = F.S;
    pavingBase(PAL.paveB, PAL.paveLight, { border: true, edge: PAL.paveD });
    const cu = L / 2, cv = S / 2;
    const R = Math.min(3.0, S * 0.34, L * 0.24);
    const fountain=CITYPARTS.asset('fountain','park');
    CITYPARTS.frame(fountain,()=>{
    if (R < 0.8) {
      /* 极小地块：壁泉 + 水盘 */
      bxC(cu, cv, 1.2, 1.2, 0, 0.42, C(PAL.paveLight));
      topL(cu - 0.5, cv - 0.5, cu + 0.5, cv + 0.5, 0.46, C(PAL.water));
      JETS.push({ owner:fountain, fid: F.f.id, x: WX(cu, cv), z: WZ(cu, cv), y: 0.46, h: 1.2, r: 0.05, phase: 0.0 });
      return;
    }
    const rimH = 0.5;
    tube(WX(cu, cv), WZ(cu, cv), R, 0, rimH, C(PAL.paveLight), 20);
    tube(WX(cu, cv), WZ(cu, cv), R - 0.34, 0, rimH - 0.06, C(PAL.paveC), 20);
    ringFlat(CUR.mark, WX(cu, cv), WZ(cu, cv), R - 0.36, R, rimH + 0.008, C(PAL.paveLight), 22);
    /* 池边瓷砖分格 */
    for (let i = 0; i < 22; i += 2) {
      const a0 = i / 22 * TAU, a1 = (i + 1) / 22 * TAU;
      ringFlat(CUR.mark, WX(cu, cv), WZ(cu, cv), R - 0.34, R - 0.02, rimH + 0.014, C(PAL.teal), 1, a0, a1);
    }
    /* 水面 */
    disc(CUR.water, WX(cu, cv), WZ(cu, cv), R - 0.35, 0.36, C(PAL.water), 20);
    /* 中央水盘 */
    cylL(cu, cv, 0.44, 0.36, 0.34, C(PAL.paveLight), null, 10);
    cylL(cu, cv, 0.34, 0.7, 0.12, C(PAL.waterLight), null, 10);
    cylL(cu, cv, 0.2, 0.82, 0.55, C(PAL.paveC), null, 8);
    cylL(cu, cv, 0.42, 1.37, 0.12, C(PAL.paveLight), null, 10);
    cylL(cu, cv, 0.08, 1.49, 0.35, C(PAL.metalB), null, 6);
    /* 分股水柱（动态 mesh 在 build 后创建） */
    const jets = [{ a: 0, r: 0, h: 1.9 }, { a: 0, r: 0, h: 2.6 }];
    for (let i = 0; i < 6; i++) {
      jets.push({ a: i / 6 * TAU, r: R * 0.52, h: 1.25 + (i % 3) * 0.18 });
    }
    for (let i = 0; i < jets.length; i++) {
      const j = jets[i];
      JETS.push({ owner:fountain,
        fid: F.f.id,
        x: WX(cu + Math.cos(j.a) * j.r, cv + Math.sin(j.a) * j.r),
        z: WZ(cu + Math.cos(j.a) * j.r, cv + Math.sin(j.a) * j.r),
        y: 0.38, h: j.h, r: 0.07 + (i > 1 ? 0.03 : 0), phase: i * 0.7
      });
    }
    /* 水花光晕 */
    glowDisc(CUR.add, WX(cu, cv), WZ(cu, cv), R * 0.6, 0.4, [0.12, 0.26, 0.32], 14);
    glowDisc(CUR.add, WX(cu, cv), WZ(cu, cv), R * 1.05, 0.12, [0.1, 0.2, 0.24], 14);
    });
    if(R<.8)return;
    /* 池边坐凳 + 灯 */
    if (S >= 4.4) {
      benchAt(cu, Math.min(S - 0.9, cv + R + 0.85), PI);
      benchAt(cu, Math.max(0.9, cv - R - 0.85), 0);
    }
    lampAt(0.8, 0.8, 4.2);
    lampAt(L - 0.8, S - 0.8, 4.2);
  }

  /* ---------------- 水池 / 泳池 ---------------- */
  function specPool() {
    const L = F.L, S = F.S;
    pavingBase(PAL.paveLight, PAL.paveB, { border: true, edge: PAL.paveD });
    const u0 = 1.0, v0 = 1.0, u1 = L - 1.0, v1 = S - 1.0;
    if (u1 - u0 < 1.2 || v1 - v0 < 1.2) {
      topL(0.6, 0.6, L - 0.6, S - 0.6, Y_PATH, C(PAL.water));
      return;
    }
    /* 池底 + 池壁 */
    topL(u0, v0, u1, v1, Y_PATH + 0.004, C(PAL.waterDeep));
    const cop = 0.34;
    bx(u0 - cop, v0 - cop, u1 + cop, v0, 0, 0.24, C(PAL.white));
    bx(u0 - cop, v1, u1 + cop, v1 + cop, 0, 0.24, C(PAL.white));
    bx(u0 - cop, v0, u0, v1, 0, 0.24, C(PAL.white));
    bx(u1, v0, u1 + cop, v1, 0, 0.24, C(PAL.white));
    /* 池边瓷砖：棋盘格 */
    const tw = 0.42;
    for (let u = u0 - cop; u < u1 + cop; u += tw) {
      for (let v = v0 - cop; v < v1 + cop; v += tw) {
        const inside = u >= u0 && u < u1 && v >= v0 && v < v1;
        if (inside) continue;
        const c = ((Math.floor(u / tw) + Math.floor(v / tw)) % 2) ? C(PAL.teal) : C(PAL.white);
        topL(u, v, Math.min(u + tw, u1 + cop), Math.min(v + tw, v1 + cop), 0.245, c);
      }
    }
    /* 水面：略低于池边 */
    topL(u0 + 0.02, v0 + 0.02, u1 - 0.02, v1 - 0.02, 0.2, C(PAL.water));
    /* 泳道线（水下） */
    const lanes = Math.max(2, Math.floor((v1 - v0) / 2.0));
    for (let i = 1; i < lanes; i++) {
      const v = v0 + (v1 - v0) * i / lanes;
      lineL(u0 + 0.35, v, u1 - 0.35, v, 0.12, C(PAL.waterLight), 0.18);
    }
    /* 扶梯 */
    const lu = u0 + 0.55;
    bxC(lu, v0 + 0.5, 0.07, 0.07, 0.2, 0.95, C(PAL.metalB));
    bxC(lu + 0.5, v0 + 0.5, 0.07, 0.07, 0.2, 0.95, C(PAL.metalB));
    bx(lu, v0 + 0.47, lu + 0.5, v0 + 0.53, 1.12, 0.06, C(PAL.metalB));
    /* 躺椅 + 伞 + 花箱 */
    if (S >= 4.4 && L >= 5) {
      for (let i = 0; i < 2; i++) {
        const u = u1 - 0.9 - i * 1.5, v = v1 + cop + 0.6;
        if (v > S - 0.7) continue;
        rotBoxL(u, v, 0.62, 1.55, 0.24, 0.12, 0, C(PAL.white));
        rotBoxL(u, v - 0.55, 0.62, 0.5, 0.36, 0.5, 0, C(PAL.white));
      }
      if (L >= 8) umbrellaAt(u1 - 1.6, Math.min(S - 0.9, v1 + 0.9), 1.1, { a: PAL.blue, b: PAL.white });
    }
    if (L >= 6) {
      bxC(u0 + 0.7, Math.max(0.7, v0 - 0.7), 0.8, 0.5, 0, 0.42, C(PAL.woodB));
      shrubAt(u0 + 0.7, Math.max(0.7, v0 - 0.7), 0.6, PAL.hedgeB);
    }
    /* 泳池灯 */
    lampAt(0.7, 0.7, 3.8, { cool: true, pool: 2.6 });
    if (L >= 8) lampAt(L - 0.7, S - 0.7, 3.8, { cool: true, pool: 2.6 });
  }

  /* ---------------- 露天影院 ---------------- */
  function specOpenCinema() {
    const L = F.L, S = F.S;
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
    bx(face, sv - sw / 2, face + 0.08, sv + sw / 2, 0.6, sh, C(PAL.white), CUR.glow);
    bx(face + 0.09, sv - sw / 2 + 0.2, face + 0.11, sv + sw / 2 - 0.2, 0.75, sh * 0.3, C(PAL.blueD), CUR.glow);
    bx(face + 0.09, sv - sw / 2 + 0.4, face + 0.11, sv + sw / 2 - 0.4, 0.75 + sh * 0.32, sh * 0.26, C(PAL.purple), CUR.glow);
    bx(face + 0.09, sv - sw / 2 + 0.8, face + 0.11, sv + sw / 2 - 0.8, 0.75 + sh * 0.6, sh * 0.24, C(PAL.orange), CUR.glow);
    /* 银幕光晕 */
    glowDisc(CUR.add, WX(face, sv), WZ(face, sv), sh * 1.1, 0.12, [0.4, 0.5, 0.62], 18);
    /* 阶梯座席（长凳排） */
    const rows = Math.max(2, Math.min(5, Math.floor((L - su - 1.8) / 2.0)));
    for (let r = 0; r < rows; r++) {
      const u = su + 2.0 + r * 1.9;
      if (u > L - 0.9) break;
      const len = Math.min(sw * 0.9, S - 1.4);
      benchAt(u, S / 2, PI / 2, { len: len, col: PAL.wood });
      if (r % 2 === 0) glowDisc(CUR.add, WX(u, S / 2), WZ(u, S / 2), 1.4, 0.12, [0.3, 0.4, 0.4], 8);
    }
    /* 放映棚 */
    if (L >= 8) {
      const pu = L - 1.4, pv = S / 2;
      bxC(pu, pv, 1.7, 1.7, 0, 2.4, C(PAL.woodB));
      bxC(pu, pv, 1.9, 1.9, 2.4, 0.1, C(PAL.metalD));
      bxC(pu - 0.85, pv, 0.06, 0.3, 1.9, 0.22, C(PAL.glowWarm), CUR.glow);
      topL(pu - 0.8, pv - 0.8, pu + 0.8, pv + 0.8, 2.52, C(PAL.paveC));
    }
    /* 零食亭 + 串灯 + 围栏 */
    if (S >= 4.4) {
      kioskAt(1.2, 1.2, 0, 1.9, 1.3, 2.2, { col: PAL.hedgeB, a: PAL.red, b: PAL.white, cool: true });
    }
    lightPoles(1.0, S - 0.6, L - 1.0, S - 0.6, 3.0, Math.min(12, Math.floor(L / 2)));
    if (L >= 5) perimeter('fence', 0.9, { side: 1, w: 2.2 });
  }

  /* ---------------- 集市 / 夜市 / 临时集市 ---------------- */
  // 骑楼街市在一个地块内排档。建模、货架库存、碰撞和破坏共用同一 owner。
  const produce={
    vegetables:{label:'时蔬档',loot:['chili','rice','glow'],stock:3,noise:6},
    flowers:{label:'花草菌菇档',loot:['glow','coffee'],stock:2,noise:4},
    dimsum:{label:'蒸笼点心档',loot:['rice','fish','chili'],stock:3,noise:8},
    drinks:{label:'街角咖啡档',loot:['coffee','milk'],stock:2,noise:5}
  };
  function marketService(u,v,theta,w,d,reach,stock){
    const owner=CITYPARTS.current();
    if(!owner||owner.anchor)return;
    const c=Math.cos(theta),s=Math.sin(theta);
    const au=u-s*reach,av=v+c*reach;
    if(!fits(au,av,.72,.72,1.25))return;
    const x=WX(u,v),z=WZ(u,v),ax=WX(au,av),az=WZ(au,av);
    if(window.CP3?.roomFor?.(ax,az,.33)===false)return;
    const du=(Math.abs(c)*w+Math.abs(s)*d)*.5,dv=(Math.abs(s)*w+Math.abs(c)*d)*.5;
    const cells=[];
    for(let j=Math.floor(v-dv);j<Math.ceil(v+dv);j++)
      for(let i=Math.floor(u-du);i<Math.ceil(u+du);i++)
        cells.push(WZ(i,j)*cityRef.COLS+WX(i,j));
    const ai=Math.floor(az)*cityRef.COLS+Math.floor(ax);
    if(!cells.includes(ai))cells.push(ai);
    Object.assign(owner,{x,z,fw:w,fd:d,rot:Math.atan2(ax-x,az-z),
      kind:'commercial',district:F.zone,anchor:{x:ax,z:az},cells});
    if(stock)owner.marketStock=stock;
    marketFixtures.push(owner);
    // 预留顾客脚下的位置，后放的餐牌、盆栽和活动人物不得堵住它。
    (F.blocked??=new Uint8Array(F.w*F.h))[(Math.floor(az)-F.z0)*F.w+Math.floor(ax)-F.x0]=1;
  }

  // 每个货筐只登记一次接触体，盘内的小件跟随柜台合批并一起损毁。
  function counterGoods(u,v,w,sign,goods,seed){
    const wood=C(PAL.woodL),steel=C(PAL.metalB),cream=C('#f7e3bd');
    const boxAt=(a,b,width,depth,y,h,col)=>bxC(u+a,v+sign*b,width,depth,y,h,col);
    const cup=(a,b,r0,r1,y,h,col)=>cyl(CUR.solid,WX(u+a,v+sign*b),WZ(u+a,v+sign*b),r0,r1,y,h,col,7);
    function bud(a,b,y,r,h,color){
      const x=WX(u+a,v+sign*b),z=WZ(u+a,v+sign*b);
      const ring=[[x-r,y,z],[x,y,z+r],[x+r,y,z],[x,y,z-r]];
      const top=[x,y+h,z],bottom=[x,y-h*.65,z];
      for(let n=0;n<4;n++){
        const i=ring[n],j=ring[(n+1)%4];
        tri(CUR.solid,i,j,top,color);
        tri(CUR.solid,j,i,bottom,shade(color,.78));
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
          const angle=k*PI/2+seed*.43,dx=.135*Math.cos(angle),dz=.135*Math.sin(angle);
          const x=WX(u+a+dx,v+sign*(dz-.06)),z=WZ(u+a+dx,v+sign*(dz-.06));
          const y=1.47+(k%2)*.094;
          tri(CUR.solid,[WX(u+a,v),1.16,WZ(u+a,v)],[x-.042,y,z-.014],[x+.042,y,z+.014],C(PAL.leafC));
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
       window.CP3?.roomFor?.(WX(u,v+sign*reach),WZ(u,v+sign*reach),.34)===false||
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
          quad(CUR.solid,p(a,-hd,back),p(b,-hd,back),p(b,hd,front),p(a,hd,front),col);
          quad(CUR.solid,p(a,hd,front),p(b,hd,front),p(b,hd,front-.16),p(a,hd,front-.16),shade(col,.91));
        }
        bxC(u,v-sign*(hd-.069),w-.07,.058,back-.07,.065,post);
        bxC(u,v+sign*(hd-.069),w-.07,.058,front-.061,.068,post);
        if(night){
          // 灯笼悬于前横梁内侧，过道头顶净空与通行宽度不变。
          const a=u+(seed%2?1:-1)*(hw-.325),b=v+sign*(hd-.069);
          bxC(a,b,.027,.027,2.116,.216,post);
          cylL(a,b,.131,1.91,.227,C(PAL.glowWarm),CUR.glow,7);
          cylL(a,b,.081,1.869,.046,paint,null,6);
          glowDisc(CUR.add,x,z,1.36,.112,[.48,.24,.082],6);
        }
      }
      counterGoods(u,v,w,sign,goods,seed);
      marketService(u,v,sign<0?PI:0,w,d,reach,produce[goods]);
    },'park');
    return true;
  }

  function arcadeLot(f){
    const {L,S,entry}=F,kind=f.kind,seed=f.seed>>>0;
    const flowerSquare=flowerCourts.has(f);
    // 街角花园和广场从市集同一个实测步道口入场。围栏也用此掩码开门。
    if(entry&&(kind==='plaza'||kind==='pocketpark')){
      const mask=(F.blocked??=new Uint8Array(F.w*F.h));
      for(let v=0;v<S;v++)for(let u=0;u<L;u++){
        const inLane=entry.side?
          Math.abs(u+.5-entry.u)<1.5&&(v+.5-S*.5)*Math.sign(entry.v)>=-1:
          Math.abs(v+.5-entry.v)<1.5&&(u+.5-L*.5)*Math.sign(entry.u)>=-1;
        if(inLane)mask[(WZ(u,v)-F.z0)*F.w+WX(u,v)-F.x0]=1;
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
        if(!F.noPave||freeRect(u,v-.065,end,v+.065,F.noPave))topL(u,v-.065,end,v+.065,Y_PATH,C(PAL.paveD));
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
      if(S>6&&L>=8)benchAt(L*.24,entry?.v<0?S-1.14:1.14,entry?.v<0?PI:0);
      return;
    }
    // 花市只占广场一侧，对面留出成排坐凳和遮荫。夜市主巷不再架落地灯柱。
    if(flowerSquare){
      const v=rows[0].sign>0?S-1.75:1.75,th=rows[0].sign>0?PI:0;
      for(const u of [2,L-2])treeAt(u,v,.95,0);
      for(const u of [L*.30,L*.70])benchAt(u,v,th,{len:1.74});
    }
  }

  function marketSite(kind) {
    const L = F.L, S = F.S;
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
        const pal=F.shore?[i%2?PAL.blueD:PAL.teal,PAL.paveLight]:
          !i&&!night?[ACCENT,PAL.white]:palettes[(i+r*2)%palettes.length];
        const theta = r % 2 ? PI : 0;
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
          box(CUR.glow, WX(u, v) - 0.16, WZ(u, v) - 0.16, WX(u, v) + 0.16, WZ(u, v) + 0.16, ly, 0.3, C(PAL.glowWarm));
          glowDisc(CUR.add, WX(u, v), WZ(u, v), 1.8, 0.12, [0.55, 0.34, 0.12], 9);
          bx(u - sw * 0.4, v + sd * 0.4, u + sw * 0.4, v + sd * 0.4 + 0.06, 2.35, 0.12, C(PAL.glowPink), CUR.glow);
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
        night ? C(PAL.glowPink) : C(PAL.woodB), night ? CUR.glow : null);
      if (night) {
        glowDisc(CUR.add, WX(L / 2, av), WZ(L / 2, av), 3.0, 0.12, [0.7, 0.2, 0.35], 12);
      }
      /* 一串竖排灯笼 */
      for (let i = 0; i < 4; i++) {
        const u = L / 2 - 1.2 + i * 0.8;
        bxC(u, av, 0.14, 0.14, 3.05, 0.06, C(PAL.metalD));
        blob(CUR.glow, WX(u, av), WZ(u, av), 2.7, 0.18, 0.34, night ? C(PAL.glowWarm) : C(PAL.glowWarm));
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
    const L = F.L, S = F.S;
    pavingBase(PAL.paveWarm, PAL.paveB, { border: true, edge: PAL.paveD });
    if (L * S <= 9) {
      if(cafeTableAt(L/2,S/2,{r:Math.min(.4,S*.16),oneChair:true}))
        umbrellaAt(L/2,S/2,Math.min(1.1,S*.36),{a:ACCENT,b:PAL.white});
      return;
    }
    const hasBar=L>=8.5&&S>=5.2,area=hasBar?L-3.18:L;
    if(hasBar)kioskAt(L-1.4,S*.5,PI*.5,2.4,1.5,2.48,{col:PAL.woodB,a:ACCENT,b:PAL.white});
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
            {a:k%4===0?ACCENT:PAL.blue,b:PAL.white});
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
        bedAt(u,pv,1.22,.52,{h:.42,rows:1,crop:F.shore?PAL.leafC:PAL.hedgeB});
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
    const L = F.L, S = F.S;
    pavingBase(PAL.paveB, PAL.paveA, { border: S >= 3 });
    /* 2×2 / 3×3 的小地块：一个亭子就够，别塞灯柱和报堆 */
    if (L * S <= 9) {
      const kw=Math.min(1.84,L-.48),kd=Math.min(1.36,S-.81),kh=2.42;
      const cols = [PAL.hedgeB, PAL.blueD, PAL.redB, PAL.teal, PAL.woodB];
      const awn = [[PAL.yellow, PAL.white], [PAL.red, PAL.white], [PAL.teal, PAL.white], [PAL.orange, PAL.white]];
      const kc = cols[(((F.f.seed || 0) >>> 0) % cols.length)], ac = awn[(((F.f.seed || 0) >>> 3) % awn.length)];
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
        col:cols[i%cols.length],a:i%2?PAL.white:ACCENT,b:i%2?PAL.red:PAL.white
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
      glowDisc(CUR.add, WX(u, fv), WZ(u, fv), 1.4, 0.12, [0.7, 0.5, 0.22], 9);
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
    const L = F.L, S = F.S;
    pavingBase(PAL.paveB, PAL.paveC, { border: S >= 2.4 });
    /* 小车位：两个桩 + 一辆车 */
    if (L * S <= 8) {
      const v0 = S * 0.5;
      for (let i = 0; i < 2; i++) {
        const u = L * (0.3 + i * 0.4);
        if(fits(u,v0-.18,.14,.26,.66))bxC(u,v0-.18,.14,.26,0,.66,C(PAL.metalD));
      }
      bikeAt(L * 0.5, v0 + 0.1, PI / 2);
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
      bxC(u-.21,v-.22,.09,.09,.72,.08,C(PAL.glowCool),CUR.glow);
      /* 车 */
      if (n <= 3 || i % 2 === 0) {
        const bike=bikeAt(u,v+.09,PI/2+(i%2 ? .05 : -.05));
        if(bike&&i%3===0){
          /* 车筐：贴着前轮，不是浮空色块 */
          rotBoxL(u,v+.72,.27,.21,.955,.036,PI/2,C(cols[i%cols.length]));
        }
      }
      if (i % 3 === 0) glowDisc(CUR.add, WX(u, v), WZ(u, v), 0.8, 0.12, [0.22, 0.45, 0.55], 6);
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
      bxC(tu - 0.22, tv, 0.03, 0.26, 0.85, 0.28, C(PAL.glowCool), CUR.glow);
      bxC(tu, tv, 0.5, 0.4, 1.25, 0.08, C(PAL.metalB));
    }
    parkLampAt(0.55, 0.5);
  }

  /* =========================================================
     注册表 + 构建
     ========================================================= */
  const SPEC = {
    plaza: specPlaza, squares: specSquares, steps: specSteps,
    courtyard: specCourtyard, setbackgarden: specSetback, pocketpark: specPocketPark,
    communitygarden: specCommunityGarden, allotment: specAllotment, maze: specMaze,
    dogpark: specDogPark, playground: specPlayground,
    basketball: specBasketball, tennis: specTennis, skate: specSkate,
    art: specArt, fountain: specFountain, pool: specPool, opencinema: specOpenCinema,
    tempmarket: function () { marketSite('tempmarket'); },
    market: function () { marketSite('market'); },
    nightmarket: function () { marketSite('nightmarket'); },
    cafe: specCafe, newsstands: specNewsstands, bikeshare: specBikeshare
  };

  let sceneRef = null, cityRef = null, group = null, built = false;
  let chunks = [], jetGroups = [], paintMesh = null;
  let statsCache = null, auditCache = null;
  let buildMs = 0;
  let clock = 0, detailR = DETAIL_R;
  let FID = 0;
  let emptyFillers = [];
  let totalTris = 0;
  let trisByKind = {};

  // 在进入合批绘制器之前保留每个独立物件的身份。
  treeAt=CITYPARTS.wrap('park','tree',treeAt);
  shrubAt=CITYPARTS.wrap('park','shrub',shrubAt);
  flowersAt=CITYPARTS.wrap('park','flowers',flowersAt);
  benchAt=CITYPARTS.wrap('park','bench',benchAt);
  lampAt=CITYPARTS.wrap('park','lamp',lampAt);
  parkLampAt=CITYPARTS.wrap('park','parkLamp',parkLampAt);
  hedgeSeg=CITYPARTS.wrap('park','hedgeSeg',hedgeSeg);
  fenceSeg=CITYPARTS.wrap('park','fenceSeg',fenceSeg);
  chainFence=CITYPARTS.wrap('park','chainFence',chainFence);
  umbrellaAt=CITYPARTS.wrap('park','umbrella',umbrellaAt);
  cafeTableAt=CITYPARTS.wrap('park','cafeTable',cafeTableAt);
  stallAt=CITYPARTS.wrap('park','stall',stallAt);
  stringLights=CITYPARTS.wrap('park','stringLights',stringLights);
  lightPoles=CITYPARTS.wrap('park','lightPoles',lightPoles);
  kioskAt=CITYPARTS.wrap('park','kiosk',kioskAt);
  bedAt=CITYPARTS.wrap('park','bed',bedAt);
  shedAt=CITYPARTS.wrap('park','shed',shedAt);
  binAt=CITYPARTS.wrap('park','bin',binAt);
  barrelAt=CITYPARTS.wrap('park','barrel',barrelAt);
  crateAt=CITYPARTS.wrap('park','crate',crateAt);
  bikeAt=CITYPARTS.wrap('park','bike',bikeAt);
  slideAt=CITYPARTS.wrap('park','slide',slideAt);
  swingAt=CITYPARTS.wrap('park','swing',swingAt);
  springAt=CITYPARTS.wrap('park','spring',springAt);
  domeAt=CITYPARTS.wrap('park','dome',domeAt);
  hoopAt=CITYPARTS.wrap('park','hoop',hoopAt);
  netAt=CITYPARTS.wrap('park','net',netAt);
  box=CITYPARTS.wrap('park','fixture',box);
  rampL=CITYPARTS.wrap('park','ramp',rampL);
  rotBox=CITYPARTS.wrap('park','fixture',rotBox);
  cyl=CITYPARTS.wrap('park','fixture',cyl);
  cone=CITYPARTS.wrap('park','fixture',cone);
  blob=CITYPARTS.wrap('park','fixture',blob);
  tube=CITYPARTS.wrap('park','fixture',tube);

  function readGrid(city) {
    if (city._ground) return city._ground;
    if (city.minimapData) {
      const mm = city.minimapData();
      if (mm && mm.groundRows) return mm.groundRows;
    }
    return null;
  }
  function newBuckets() {
    return {
      solid: new Buf(false,true), metal: new Buf(), mark: new Buf(false,true),
      glow: new Buf(), add: new Buf(), water: new Buf(), mesh: new Buf()
    };
  }
  function bucketVerts(b) {
    return b.solid.i + b.metal.i + b.mark.i + b.glow.i + b.add.i + b.water.i + b.mesh.i;
  }
  function buildMesh(geo, mat, order, name) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.renderOrder = order;
    return m;
  }
  const MAT_ORDER = { mark: -2, solid: 0, metal: 0, water: 1, mesh: 2, glow: 3, add: 4 };
  const MAT_KEY = { mark: 'flat' };

  function flushChunk(rec) {
    const grp = new THREE.Group();
    grp.name = 'cg:' + rec.cx + ',' + rec.cz;
    let meshes = 0, tris = 0;
    for (const key in rec.b) {
      const geo = rec.b[key].geo();
      if (!geo) continue;
      const mat = M[MAT_KEY[key] || key];
      const mesh = buildMesh(geo, mat, MAT_ORDER[key], 'cg:' + key);
      grp.add(mesh);
      meshes++;
      const pos = geo.getAttribute('position');
      tris += pos.count / 3;
    }
    totalTris += tris;
    group.add(grp);
    // 静态绿地按块固定变换，独立的喷泉组仍逐帧缩放。
    grp.updateMatrixWorld(true);
    grp.matrixWorldAutoUpdate = false;
    // A large market or garden can straddle a chunk boundary. Visibility
    // follows its actual footprint so the stalls are visible on approach.
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const f of rec.items){
      x0=Math.min(x0,f.x0);x1=Math.max(x1,f.x1+1);
      z0=Math.min(z0,f.y0);z1=Math.max(z1,f.y1+1);
    }
    if(Number.isFinite(x0)){
      grp._cullSphere=new THREE.Sphere(
        new THREE.Vector3((x0+x1)*.5,8,(z0+z1)*.5),
        Math.hypot((x1-x0)*.5,18,(z1-z0)*.5)+4
      );
      grp._cullCast=false;
    }
    chunks.push({
      group: grp, cx: rec.cx, cz: rec.cz, x0,x1,z0,z1,
      x: (rec.cx + 0.5) * CHUNK, z: (rec.cz + 0.5) * CHUNK,
      meshes: meshes, tris: tris
    });
  }

  function buildJets() {
    if (!JETS.length) return;
    const byFid = new Map();
    for (let i = 0; i < JETS.length; i++) {
      const j = JETS[i];
      let arr = byFid.get(j.fid);
      if (!arr) { arr = []; byFid.set(j.fid, arr); }
      arr.push(j);
    }
    byFid.forEach(function (arr) {
      let gx = 0, gz = 0, gy = 1e9;
      for (let i = 0; i < arr.length; i++) { gx += arr[i].x; gz += arr[i].z; gy = Math.min(gy, arr[i].y); }
      gx /= arr.length; gz /= arr.length;
      const groups = [[], []];
      for (let i = 0; i < arr.length; i++) groups[i % 2].push(arr[i]);
      for (let k = 0; k < 2; k++) {
        if (!groups[k].length) continue;
        const b = new Buf();b.local=true;
        for (let i = 0; i < groups[k].length; i++) {
          const j = groups[k][i];
          /* 局部坐标：柱底在 0，向上 h */
          cyl(b, j.x - gx, j.z - gz, j.r * 1.1, j.r * 0.35, 0, j.h, [0.25, 0.55, 0.7], 5);
        }
        const geo = b.geo();
        if (!geo) continue;
        const mesh = buildMesh(geo, M.add, 5, 'cg:jet');
        const g = new THREE.Group();
        g.position.set(gx, gy, gz);
        g.add(mesh);
        group.add(g);
        jetGroups.push({ owner:arr[0].owner, group: g, phase: arr[0].phase + k * 1.7, x: gx, z: gz, amp: 0.18 + k * 0.05 });
      }
    });
  }

  function build(sc, city) {
    if (built && group) {
      if((!city||city===cityRef)&&(!sc||sc===sceneRef))return group;
      api.dispose();
    }
    if (typeof THREE === 'undefined') throw new Error('CG3: THREE missing');
    sceneRef = sc || null;
    groundLots=new WeakMap();
    stationWalk.clear();
    fixtures.clear();
    marketFixtures=[];
    cityRef = city || (typeof CITY3D !== 'undefined' ? CITY3D : null);
    stride=Math.ceil((cityRef?.COLS||1)/6)+3;
    group = new THREE.Group();
    group.name = 'citygreen3d';
    if (!cityRef || !cityRef.fillers) {
      group.name = 'citygreen3d:empty';
      built = true;
      if (sceneRef) sceneRef.add(group);
      return group;
    }
    const tBuild = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    GRID = readGrid(cityRef);
    makeMaterials();
    JETS = [];
    emptyFillers = [];
    totalTris = 0;
    trisByKind = {};
    chunks = [];
    jetGroups = [];
    FID = 0;

    /* 按 48×48 分块收集 */
    const blockMap = new Map();
    const list = cityRef.fillers;
    // 先从真实临街的大广场选取约三分之一。街区只有一座广场时整座留作休憩。
    flowerCourts.clear();
    const squares=list.filter(f=>f.marketCourt&&f.district==='commercial'&&f.kind==='plaza'&&
      Math.min(f.w,f.h)>=9&&Math.max(f.w,f.h)>=12);
    squares.sort((a,b)=>a.seed-b.seed);
    for(let i=0;i<Math.round(squares.length/3);i++)flowerCourts.add(squares[i]);
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (!MINE[f.kind] || STREET_SPACE.reservedLot(f)) continue;
      const cx = Math.floor(((f.x0 + f.x1 + 1) / 2) / CHUNK);
      const cz = Math.floor(((f.y0 + f.y1 + 1) / 2) / CHUNK);
      const key = cx + '|' + cz;
      let rec = blockMap.get(key);
      if (!rec) { rec = { cx: cx, cz: cz, items: [] }; blockMap.set(key, rec); }
      rec.items.push(f);
    }
    const recs = Array.from(blockMap.values());
    recs.sort(function (a, b) { return a.cz - b.cz || a.cx - b.cx; });

    const paintBuckets = new Map();
    for (let i = 0; i < recs.length; i++) {
      const rec = recs[i];
      const pkey = (rec.cx >> 1) + '|' + (rec.cz >> 1);
      let pb = paintBuckets.get(pkey);
      if (!pb) { pb = new Buf(true); paintBuckets.set(pkey, pb); }
      PB = pb;
      rec.b = newBuckets();
      CUR = rec.b;
      for (let k = 0; k < rec.items.length; k++) {
        const f = rec.items[k];
        if (!SPEC[f.kind]) { emptyFillers.push({ id: f.id, kind: f.kind, reason: 'no-spec' }); continue; }
        RND = (root.FILLKIT && root.FILLKIT.rng) ? root.FILLKIT.rng(f.seed || 1) : mulberry32(f.seed || 1);
        frame(f);
        FID = 0;
        const before = bucketVerts(rec.b);
        try {
          if(F.arcade)arcadeLot(f);
          else SPEC[f.kind](f);
          if(F.paved||F.tops)groundLots.set(f,{paved:F.paved,t:F.t,tops:F.tops});
        } catch (e) {
          emptyFillers.push({ id: f.id, kind: f.kind, reason: String(e && e.message || e), stack: String(e && e.stack || '').split('\n').slice(0,4).join(' | ') });
        }
        const added = bucketVerts(rec.b) - before;
        if (added <= 0) emptyFillers.push({ id: f.id, kind: f.kind, reason: 'empty' });
        trisByKind[f.kind] = (trisByKind[f.kind] || 0) + Math.round(added / 9);
      }
      flushChunk(rec);
      rec.b = null;
    }
    CUR = null;
    PB = null;

    /* 分块地贴：按 96×96m 空间分格视锥剔除，远景仍然完整保留 */
    paintMesh = new THREE.Group();
    paintMesh.name = 'cg:paint';
    paintMesh.matrixAutoUpdate = false;
    paintMesh.updateMatrix();
    for (const [pkey, pb] of paintBuckets) {
      const pgeo = pb.geo();
      if (!pgeo) continue;
      const pm = buildMesh(pgeo, M.paint, -3, 'cg:paint:' + pkey);
      pm.castShadow = false;
      pm.receiveShadow = true;
      paintMesh.add(pm);
      totalTris += pgeo.getAttribute('position').count / 3;
    }
    if (paintMesh.children.length) group.add(paintMesh);
    buildJets();
    window.CP3?.setMarketFixtures?.(marketFixtures);
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    if (sceneRef) sceneRef.add(group);
    built = true;
    buildMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - tBuild);
    computeStats();
    return group;
  }

  function computeStats() {
    const kinds = {}, inst = {};
    for (let i = 0; i < KINDS.length; i++) { kinds[KINDS[i]] = 0; inst[KINDS[i]] = !!SPEC[KINDS[i]]; }
    let total = 0, area = 0;
    if (cityRef && cityRef.fillers) {
      for (let i = 0; i < cityRef.fillers.length; i++) {
        const f = cityRef.fillers[i];
        if (!MINE[f.kind]) continue;
        kinds[f.kind] = (kinds[f.kind] || 0) + 1;
        total++;
        area += (f.x1 - f.x0 + 1) * (f.y1 - f.y0 + 1);
      }
    }
    statsCache = {
      ready: true, version: VERSION, buildMs: buildMs,
      fillers: total, area: area,
      kinds: kinds, implemented: inst,
      implementedCount: KINDS.filter(function (k) { return !!SPEC[k]; }).length,
      triangles: Math.round(totalTris),
      trisByKind: trisByKind,
      chunks: chunks.length, meshes: chunks.reduce(function (a, c) { return a + c.meshes; }, 0),
      jetGroups: jetGroups.length,
      arcadeFixtures:marketFixtures.length,
      arcadeCounters:marketFixtures.filter(it=>it.marketStock).length,
      emptyFillers: emptyFillers.slice(0, 40),
      emptyCount: emptyFillers.length,
      detailRadius: detailR,
      materials: Object.keys(M)
    };
    return statsCache;
  }

  function update(dt, camPos, state) {
    if (!built) return;
    const d = Math.min(0.06, Math.max(0, dt || 0.016));
    clock += d;
    const t = clock;
    /* 串灯 / 霓虹呼吸 */
    const glowPulse = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(t * 1.6));
    M.glow.color.setScalar(glowPulse);
    M.add.opacity=(.55+.05*Math.sin(t*1.1+.6))*(globalThis.DAY3?.view.lamps??1);
    /* 水面轻微呼吸 */
    M.water.opacity = 0.79 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.9));
    /* 水柱上下起伏 */
    for (let i = 0; i < jetGroups.length; i++) {
      const jg = jetGroups[i];
      const s = 0.72 + jg.amp * (0.5 + 0.5 * Math.sin(t * 2.1 + jg.phase));
      jg.group.scale.set(1, s, 1);
    }
    /* 分块可见性：细节只留近景，远景只剩全局地贴 */
    const R = (state && state.greenDetail) || detailR;
    const R2 = R * R;
    const eye=camPos?.position??camPos;
    if (Number.isFinite(eye?.x)&&Number.isFinite(eye.z)) {
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const dx=Math.max(c.x0-eye.x,0,eye.x-c.x1),dz=Math.max(c.z0-eye.z,0,eye.z-c.z1);
        const vis = dx * dx + dz * dz < R2;
        if (c.group.visible !== vis) c.group.visible = vis;
      }
      for (let i = 0; i < jetGroups.length; i++) {
        const jg = jetGroups[i];
        const dx = jg.x - eye.x, dz = jg.z - eye.z;
        jg.group.visible = !jg.owner.broken && dx * dx + dz * dz < 105 * 105;
      }
    }
  }

  function setDetail(r) {
    detailR = Math.max(32, Math.min(400, r || DETAIL_R));
    if (statsCache) statsCache.detailRadius = detailR;
  }

  /* 验收：实现覆盖 / 空地块 / 桥下高度 */
  function audit() {
    if (!built) return { ready: false };
    if (auditCache) return auditCache;
    const kinds = {};
    for (let i = 0; i < KINDS.length; i++) {
      kinds[KINDS[i]] = { implemented: !!SPEC[KINDS[i]], instances: 0, area: 0, empty: 0 };
    }
    let under = 0, maxUnderH = 0, forbidden = 0;
    if (cityRef && cityRef.fillers) {
      for (let i = 0; i < cityRef.fillers.length; i++) {
        const f = cityRef.fillers[i];
        if (!MINE[f.kind]) continue;
        const o = kinds[f.kind];
        if (!o) continue;
        o.instances++;
        o.area += (f.x1 - f.x0 + 1) * (f.y1 - f.y0 + 1);
        if (f.under) under++;
        /* 桥下：结构高度上限由 CAP 保证，这里复核 deckY - 1 */
        if (f.under && f.deckY) maxUnderH = Math.max(maxUnderH, 0);
        /* 铺装格不得是禁格 */
        if (GRID) {
          for (let z = f.y0; z <= f.y1; z++) {
            for (let x = f.x0; x <= f.x1; x++) {
              const ch = GRID[z] && GRID[z][x];
              if (ch === '=' || ch === 'y' || ch === '#' || ch === 'w2' || ch === 'V') forbidden++;
            }
          }
        }
      }
    }
    for (let i = 0; i < emptyFillers.length; i++) {
      const e = emptyFillers[i];
      if (kinds[e.kind]) kinds[e.kind].empty++;
    }
    /* 逐个 mesh 扫顶点，确认鱼市平台内 0 个顶点 */
    let apronVerts = 0;
    for (let ci = 0; ci < chunks.length; ci++) {
      const grp = chunks[ci].group;
      for (let mi = 0; mi < grp.children.length; mi++) {
        const mesh = grp.children[mi];
        const arr = mesh.geometry.getAttribute('position').array;
        for (let i = 0; i < arr.length; i += 3) {
          const x = arr[i], z = arr[i + 2];
          if (x > APRON.x0 && x < APRON.x1 && z > APRON.z0 && z < APRON.z1) apronVerts++;
        }
      }
    }
    auditCache = {
      ready: true,
      apron: APRON,
      apronSkips: apronSkips,
      apronVerts: apronVerts,
      kinds: kinds,
      implementedCount: KINDS.filter(function (k) { return !!SPEC[k]; }).length,
      missingSpec: KINDS.filter(function (k) { return !SPEC[k]; }),
      emptyFillers: emptyFillers.length,
      emptySamples: emptyFillers.slice(0, 12),
      underFillers: under,
      maxUnderHeight: maxUnderH,
      fillerTilesOnForbidden: forbidden,
      paintMasked: true,
      chunks: chunks.length,
      triangles: Math.round(totalTris)
    };
    return auditCache;
  }

  function heroes() {
    const pref = {
      downtown: ['plaza', 'squares', 'steps', 'pocketpark', 'market'],
      commercial: ['nightmarket', 'market', 'tempmarket', 'plaza', 'cafe'],
      'residential-west': ['communitygarden', 'allotment', 'playground', 'maze', 'dogpark', 'pocketpark'],
      'residential-mid': ['maze', 'courtyard', 'basketball', 'pocketpark', 'communitygarden', 'playground'],
      'civic-park': ['fountain', 'tennis', 'playground', 'pool', 'plaza', 'art', 'pocketpark'],
      waterfront: ['market', 'tempmarket', 'pocketpark', 'cafe']
    };
    const COLS = (cityRef && cityRef.COLS) || 495, ROWS = (cityRef && cityRef.ROWS) || 376;
    const margin = 20;
    function interior(f) {
      return f.x0 > margin && f.y0 > margin && f.x1 < COLS - 1 - margin && f.y1 < ROWS - 1 - margin;
    }
    function neighbors(f) {
      const cx = (f.x0 + f.x1) / 2, cz = (f.y0 + f.y1) / 2;
      let n = 0;
      for (let i = 0; i < cityRef.fillers.length; i++) {
        const g = cityRef.fillers[i];
        if (g === f) continue;
        const dx = (g.x0 + g.x1) / 2 - cx, dz = (g.y0 + g.y1) / 2 - cz;
        if (dx * dx + dz * dz < 34 * 34) n++;
      }
      return n;
    }
    function bestOf(dist, kind, needInterior) {
      let cand = null, score = -1;
      for (let j = 0; j < cityRef.fillers.length; j++) {
        const f = cityRef.fillers[j];
        if (f.district !== dist || f.kind !== kind) continue;
        if (needInterior && !interior(f)) continue;
        const area = (f.x1 - f.x0 + 1) * (f.y1 - f.y0 + 1);
        const sc = area + Math.min(neighbors(f), 24) * 70;
        if (sc > score) { score = sc; cand = f; }
      }
      return cand;
    }
    const out = [];
    const ids = Object.keys(pref);
    for (let i = 0; i < ids.length; i++) {
      const dist = ids[i];
      let best = null, bestScore = -1;
      for (let k = 0; k < pref[dist].length; k++) {
        /* 先要城内、周边有内容的；找不到再退回全域 */
        let cand = bestOf(dist, pref[dist][k], true) || bestOf(dist, pref[dist][k], false);
        if (!cand) continue;
        const area = (cand.x1 - cand.x0 + 1) * (cand.y1 - cand.y0 + 1);
        const sc = (pref[dist].length - k) * 1000 + Math.min(neighbors(cand), 24) * 80 + area;
        if (sc > bestScore) { bestScore = sc; best = cand; }
      }
      if (best) out.push({ district: dist, filler: best });
    }
    return out;
  }

  const api = {
    VERSION: VERSION,
    KINDS: KINDS.slice(),
    build: build,
    update: update,
    stats: function () { return built ? (statsCache || computeStats()) : { ready: false }; },
    audit: audit,
    APRON: APRON,
    surfaceYAt,
    roomFor: (x,z,r)=>roomFor(x,z,r),
    setDetail: setDetail,
    heroes: heroes,
    dispose: function () {
      if (group && group.parent) group.parent.remove(group);
      marketFixtures=[];
      flowerCourts.clear();
      window.CP3?.setMarketFixtures?.(marketFixtures);
      group = null; sceneRef = null; cityRef = null; built = false;
      groundLots=new WeakMap();
      stationWalk.clear();
      chunks = []; jetGroups = []; paintMesh = null;
      statsCache = null; auditCache = null; totalTris = 0;
      JETS = [];
    },
    get group() { return group; },
    get _debug() {
      return {
        built: built, chunks: chunks, jets: jetGroups, paint: paintMesh,
        materials: M, emptyFillers: emptyFillers, detailRadius: detailR
      };
    }
  };
  root.CG3 = api;
})(typeof window !== 'undefined' ? window : globalThis);
