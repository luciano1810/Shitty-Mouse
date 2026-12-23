/* =========================================================
   citybuildings3d —— 20× 城市建筑外观 / 天际线 / 三级 LOD
   ---------------------------------------------------------
   接口：
     CB3.build(scene, city)        -> THREE.Group
     CB3.update(dt, camera, state)
     CB3.setIndoor(id|null)
     CB3.occludersNear(x, z, r)    -> THREE.Object3D[]
     CB3.stats()
   附加（预览/验收）：
     CB3.sampleCity()              -> 独立预览城市（绝不参与正式运行）
     CB3.prewarm(x, z, r)          -> 同步烘焙附近完整立面，供截图
     CB3.FLOOR_H / CB3.LOD

   原则：
     · 只消费传入 city 或 window.CITY3D，不生成第二套正式城市。
     · 所有窗格进 canvas 图集，按建筑合并成一个窗面片 Mesh；
       没有“一扇窗一个 Mesh”，也没有每栋一个 PointLight。
     · 每栋：LOD0 完整立面 + 街面层 + 屋顶层（墙/玻璃/窗/招牌/霓虹/
       屋顶金属/屋顶灯/屋顶广告/信标 分桶合并），
       LOD1 盒体 + 程序化发光窗纹理（1–2 个 Mesh），
       LOD2 全城 InstancedMesh 剪影（全局 2 个 draw call）。
     · 32×32 格 chunk 管理；只显示相机周围，室内只隐藏该栋外壳。
     · 招牌 canvas 图集（横招 / 竖招 / 门牌 / 屋顶广告灯箱）；
       窗光由 style.seed 确定性点亮 55–70%，同栋同层强制留暗窗；
       少量闪烁通过修改合并窗面片的顶点色，不新增 draw call。
     · 窗型 grid / ribbon / punched 使用不同开间、窗洞与墙面分格；
       高层每 6–8 层退台 1 格；所有屋顶默认都有设备/检修间/通风等内容。
     · 不添加碰撞体；碰撞由城市网格负责。
   ========================================================= */

const CB3 = (function(){
  'use strict';

  const FLOOR_H = 3.2;
  const FACADE_COLS = 6, FACADE_ROWS = 12;
  const CHUNK = 32;
  const LOD_NEAR = 70;
  const LOD_MID = 195;
  const CHUNK_VIEW = 230;
  const MAX_LOD0_PER_FRAME = 1;
  /* 300+ 栋时仍要 <400 draw call 同屏：LOD0 只保留最近的若干栋，
     其余近/中景用 1–2 个 Mesh 的 LOD1，远景用全局 InstancedMesh。 */
  const LOD0_CAP = 10;
  const detailCap=()=>[3,6,LOD0_CAP,14][globalThis.DAY3?.level??2];
  const lodRanges=(elev=0)=>{
    const bonus=elev>6?Math.min(55,(elev-6)*5):0;
    if(globalThis.Tide?.strictVerify)return [LOD_NEAR,LOD_MID+bonus,CHUNK_VIEW+bonus];
    const lv=globalThis.DAY3?.level??2;
    const base=[[50,150,180],[62,175,205],[LOD_NEAR,LOD_MID,CHUNK_VIEW],[82,225,255]][lv]||[LOD_NEAR,LOD_MID,CHUNK_VIEW];
    return bonus?[base[0],base[1]+bonus,base[2]+bonus]:base;
  };

  const PI = Math.PI;
  const TAU = PI * 2;

  /* =========================================================
     0. 小工具
     ========================================================= */

  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function num(v, fb){
    const n = +v;
    return isFinite(n) ? n : fb;
  }
  function hashStr(s){
    let h = 2166136261 >>> 0;
    s = String(s == null ? '' : s);
    for (let i = 0; i < s.length; i++){
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function rngFor(seed){
    let a = (seed >>> 0) || 0x9e3779b9;
    return function(){
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr){ return arr[(rng() * arr.length) | 0] || arr[0]; }

  /* 颜色：接受 #rgb/#rrggbb/0x/rgb()/数字，输出 0xRRGGBB */
  function hexOf(v, fb){
    if (typeof v === 'number' && isFinite(v)) return v & 0xffffff;
    if (typeof v === 'string'){
      let s = v.trim();
      if (!s) return fb == null ? 0x888888 : fb;
      if (s.charAt(0) === '#'){
        s = s.slice(1);
        if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
        if (/^[0-9a-f]{6}$/i.test(s)) return parseInt(s, 16);
      }
      if (/^0x[0-9a-f]{6}$/i.test(s)) return parseInt(s.slice(2), 16);
      const m = s.match(/rgba?\(([^)]+)\)/i);
      if (m){
        const p = m[1].split(',').map(x => clamp(Math.round(+x), 0, 255));
        if (p.length >= 3) return (p[0] << 16) | (p[1] << 8) | p[2];
      }
    }
    return fb == null ? 0x888888 : fb;
  }
  function shade(hex, k){
    hex = hexOf(hex, 0x888888);
    const r = clamp(Math.round(((hex >> 16) & 255) * k), 0, 255);
    const g = clamp(Math.round(((hex >> 8) & 255) * k), 0, 255);
    const b = clamp(Math.round((hex & 255) * k), 0, 255);
    return (r << 16) | (g << 8) | b;
  }
  function mixHex(a, b, t){
    a = hexOf(a, 0); b = hexOf(b, 0); t = clamp(t, 0, 1);
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return ((ar + (br - ar) * t) << 16 | 0) |
           (((ag + (bg - ag) * t) << 8) | 0) |
           ((ab + (bb - ab) * t) | 0);
  }
  function cssHex(hex){
    hex = hexOf(hex, 0x888888);
    return '#' + ((hex | 0x1000000).toString(16).slice(1));
  }
  function warmWhite(hex, k){
    hex = hexOf(hex, 0xffd8a0);
    return mixHex(0xfff4e2, hex, clamp(k == null ? 0.38 : k, 0, 1));
  }

  /* 点是否在多边形内（用于选立面/兜底） */
  function pointInPoly(px, pz, poly){
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++){
      const xi = poly[i][0], zi = poly[i][1];
      const xj = poly[j][0], zj = poly[j][1];
      if (((zi > pz) !== (zj > pz)) &&
          (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  function polyArea(poly){
    let a = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++){
      a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
    }
    return a * 0.5;
  }
  function polyBBox(poly){
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < poly.length; i++){
      const p = poly[i];
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1];
      if (p[1] > z1) z1 = p[1];
    }
    return { x0, z0, x1, z1, w: x1 - x0, d: z1 - z0 };
  }
  function pointRectDist(px, pz, x0, z0, x1, z1){
    const dx = px < x0 ? x0 - px : (px > x1 ? px - x1 : 0);
    const dz = pz < z0 ? z0 - pz : (pz > z1 ? pz - z1 : 0);
    return Math.sqrt(dx * dx + dz * dz);
  }
  function rectPoly(x0, z0, x1, z1){
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  }
  function dedupePoly(poly){
    const out = [];
    for (let i = 0; i < poly.length; i++){
      const p = poly[i];
      const q = out[out.length - 1];
      if (!q || Math.abs(p[0] - q[0]) > 1e-4 || Math.abs(p[1] - q[1]) > 1e-4) out.push([p[0], p[1]]);
    }
    if (out.length > 2){
      const a = out[0], b = out[out.length - 1];
      if (Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(a[1] - b[1]) < 1e-4) out.pop();
    }
    return out;
  }
  function insetPoly(poly, inset){
    if (!(inset > 0.01)) return poly.map(p => [p[0], p[1]]);
    const bb = polyBBox(poly);
    const minDim = Math.min(bb.w, bb.d);
    inset = Math.min(inset, minDim * 0.42);
    /* 轴对齐矩形走精确内缩，其他多边形按质心缩放（契约里 footprint 均为轴对齐） */
    const axis = poly.length === 4 &&
      Math.abs(poly[0][1] - poly[1][1]) < 1e-4 &&
      Math.abs(poly[1][0] - poly[2][0]) < 1e-4 &&
      Math.abs(poly[2][1] - poly[3][1]) < 1e-4 &&
      Math.abs(poly[3][0] - poly[0][0]) < 1e-4;
    if (axis){
      const x0 = bb.x0 + inset, x1 = bb.x1 - inset;
      const z0 = bb.z0 + inset, z1 = bb.z1 - inset;
      return rectPoly(x0, z0, x1, z1);
    }
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const sx = Math.max(0.12, (bb.w - inset * 2) / Math.max(0.001, bb.w));
    const sz = Math.max(0.12, (bb.d - inset * 2) / Math.max(0.001, bb.d));
    return poly.map(p => [cx + (p[0] - cx) * sx, cz + (p[1] - cz) * sz]);
  }
  function edgeList(poly){
    const area = polyArea(poly);
    const out = [];
    for (let i = 0; i < poly.length; i++){
      const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      let nx, nz;
      if (area > 0){ nx = dz / len; nz = -dx / len; }
      else { nx = -dz / len; nz = dx / len; }
      out.push({
        x0: p0[0], z0: p0[1], x1: p1[0], z1: p1[1],
        dx, dz, len, nx, nz,
        mx: (p0[0] + p1[0]) * 0.5, mz: (p0[1] + p1[1]) * 0.5,
        rot: -Math.atan2(dz, dx)
      });
    }
    return out;
  }
  function dirVec(dir){
    const d = String(dir || 'S').toUpperCase().charAt(0);
    if (d === 'N') return { x: 0, z: -1, d: 'N' };
    if (d === 'E') return { x: 1, z: 0, d: 'E' };
    if (d === 'W') return { x: -1, z: 0, d: 'W' };
    return { x: 0, z: 1, d: 'S' };
  }
  function edgeForDir(edges, dir){
    const v = dirVec(dir);
    let best = edges[0], bestDot = -Infinity;
    for (const e of edges){
      const dot = e.nx * v.x + e.nz * v.z;
      if (dot > bestDot){ bestDot = dot; best = e; }
    }
    return best;
  }
  function projectOnEdge(e, x, z){
    const t = ((x - e.x0) * e.dx + (z - e.z0) * e.dz) / Math.max(1e-6, e.len * e.len);
    return clamp(t, 0, 1);
  }

  /* =========================================================
     1. 合批构建器
     ---------------------------------------------------------
     每个材质通道一个 Bucket；同一个建筑的几百扇窗/几百个
     阳台零件最后只生成一个 BufferGeometry。
     ========================================================= */

  function Bucket(){
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
    this.n = 0;
  }
  Bucket.prototype.vert = function(x, y, z, nx, ny, nz, u, v, r, g, b){
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.col.push(r, g, b);
    this.n++;
  };
  Bucket.prototype.tri = function(a, b, c, r, g, b2, nx, ny, nz){
    /* a/b/c = [x,y,z,u,v] */
    const base = this.n;
    for (let i = 0; i < 3; i++){
      const p = i === 0 ? a : (i === 1 ? b : c);
      this.vert(p[0], p[1], p[2], nx, ny, nz, p[3] || 0, p[4] || 0, r, g, b2);
    }
    this.idx.push(base, base + 1, base + 2);
  };
  Bucket.prototype.quad = function(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz,
                                   u0, v0, u1, v1, r, g, b, nx, ny, nz){
    const base = this.n;
    this.vert(ax, ay, az, nx, ny, nz, u0, v0, r, g, b);
    this.vert(bx, by, bz, nx, ny, nz, u1, v0, r, g, b);
    this.vert(cx, cy, cz, nx, ny, nz, u1, v1, r, g, b);
    this.vert(dx, dy, dz, nx, ny, nz, u0, v1, r, g, b);
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  Bucket.prototype.empty = function(){ return this.n === 0; };

  function col3(hex, k){
    hex = hexOf(hex, 0x888888);
    k = k == null ? 1 : k;
    return [
      clamp(((hex >> 16) & 255) / 255 * k, 0, 1),
      clamp(((hex >> 8) & 255) / 255 * k, 0, 1),
      clamp((hex & 255) / 255 * k, 0, 1)
    ];
  }

  /* 立面四边形：normal 为外法线；right = up × n，保证从室外看文字/窗格不镜像 */
  function facadeQuad(bucket, cx, cy, cz, nx, nz, w, h, uv, hex, k, u0, v0, u1, v1){
    const rx = nz, rz = -nx;
    const hw = w * 0.5, hh = h * 0.5;
    const c = col3(hex, k);
    bucket.quad(
      cx - rx * hw, cy - hh, cz - rz * hw,
      cx + rx * hw, cy - hh, cz + rz * hw,
      cx + rx * hw, cy + hh, cz + rz * hw,
      cx - rx * hw, cy + hh, cz - rz * hw,
      u0 == null ? 0 : u0, v0 == null ? 0 : v0,
      u1 == null ? 1 : u1, v1 == null ? 1 : v1,
      c[0], c[1], c[2], nx, 0, nz
    );
  }

  /* 竖直墙面：p0->p1 必须满足 cross(edge, up) = outward；调用方按面积方向排好 */
  function wallQuad(bucket, x0, z0, x1, z1, y0, y1, nx, nz, hex, k){
    const c = col3(hex, k);
    bucket.quad(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0,
      0, 0, 1, 1, c[0], c[1], c[2], nx, 0, nz);
  }

  /* 水平顶面（y 向上） */
  function capPoly(bucket, poly, y, hex, k){
    if (!poly || poly.length < 3) return;
    const contour = poly.map(p => new THREE.Vector2(p[0], p[1]));
    let tris = null;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { tris = null; }
    const c = col3(hex, k);
    if (tris && tris.length){
      for (let i = 0; i < tris.length; i++){
        const t = tris[i];
        let a = poly[t[0]], b = poly[t[1]], d = poly[t[2]];
        if (!a || !b || !d) continue;
        /* 顶部法线 +Y；按叉积纠正绕序 */
        const e1x = b[0] - a[0], e1z = b[1] - a[1];
        const e2x = d[0] - a[0], e2z = d[1] - a[1];
        const crossY = e1z * e2x - e1x * e2z;
        if (crossY < 0){ const tmp = b; b = d; d = tmp; }
        const base = bucket.n;
        bucket.vert(a[0], y, a[1], 0, 1, 0, 0, 0, c[0], c[1], c[2]);
        bucket.vert(b[0], y, b[1], 0, 1, 0, 1, 0, c[0], c[1], c[2]);
        bucket.vert(d[0], y, d[1], 0, 1, 0, 1, 1, c[0], c[1], c[2]);
        bucket.idx.push(base, base + 1, base + 2);
      }
      return;
    }
    /* 兜底：凸多边形扇形 */
    const base = bucket.n;
    for (let i = 0; i < poly.length; i++){
      bucket.vert(poly[i][0], y, poly[i][1], 0, 1, 0, 0, 0, c[0], c[1], c[2]);
    }
    for (let i = 1; i < poly.length - 1; i++) bucket.idx.push(base, base + i, base + i + 1);
  }

  /* 棱柱体：侧面 + 可选顶盖；poly 面积方向自动处理 */
  function prism(bucket, poly, y0, y1, hex, k, capHex, capK){
    if (!poly || poly.length < 3) return;
    const area = polyArea(poly);
    const edges = edgeList(poly);
    for (let i = 0; i < edges.length; i++){
      const e = edges[i];
      const kk = (k == null ? 1 : k) * (0.9 + (i % 3) * 0.035);
      if (area > 0) wallQuad(bucket, e.x1, e.z1, e.x0, e.z0, y0, y1, e.nx, e.nz, hex, kk);
      else wallQuad(bucket, e.x0, e.z0, e.x1, e.z1, y0, y1, e.nx, e.nz, hex, kk);
    }
    if (capHex != null) capPoly(bucket, poly, y1, capHex, capK == null ? 1 : capK);
  }

  /* 轴对齐/绕 Y 旋转的盒子 */
  function boxC(bucket, cx, cy, cz, sx, sy, sz, hex, k, rotY, uvMode, building, topHex){
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const cos = Math.cos(rotY || 0), sin = Math.sin(rotY || 0);
    const pts = [];
    const local = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]
    ];
    for (let i = 0; i < 8; i++){
      const p = local[i];
      pts.push([cx + p[0] * cos + p[2] * sin, cy + p[1], cz - p[0] * sin + p[2] * cos]);
    }
    const faces = [
      [4, 5, 6, 7], /* +Z */
      [1, 0, 3, 2], /* -Z */
      [5, 1, 2, 6], /* +X */
      [0, 4, 7, 3], /* -X */
      [3, 7, 6, 2], /* +Y */
      [0, 1, 5, 4]  /* -Y */
    ];
    const c = col3(hex, k);
    for (let f = 0; f < faces.length; f++){
      const q = faces[f];
      const a = pts[q[0]], b = pts[q[1]], cc = pts[q[2]], d = pts[q[3]];
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = cc[0] - a[0], e2y = cc[1] - a[1], e2z = cc[2] - a[2];
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
      if (uvMode === 'plain'){
        u0 = 0.015; v0 = 0.992; u1 = 0.065; v1 = 0.998;
      } else if (uvMode === 'facade'){
        if (f >= 4){ u0 = 0.02; v0 = 0.995; u1 = 0.98; v1 = 0.999; }
        else {
          const width = (f < 2) ? sx : sz;
          // 退台前后都按整层、整开间采样，避免中景窗格被转角截断。
          u1 = windowBays(building, width) / FACADE_COLS;
          v0 = Math.round((cy - hy) / FLOOR_H) / FACADE_ROWS;
          v1 = v0 + Math.round(sy / FLOOR_H) / FACADE_ROWS;
        }
      }
      const fc3 = (f === 4 && topHex != null) ? col3(topHex, k) : c;
      bucket.quad(
        a[0], a[1], a[2], b[0], b[1], b[2], cc[0], cc[1], cc[2], d[0], d[1], d[2],
        u0, v0, u1, v1, fc3[0], fc3[1], fc3[2], nx, ny, nz
      );
    }
  }

  /* 水平环（女儿墙/檐口/腰线） */
  function ringY(bucket, poly, y, h, thick, hex, k, entrance){
    const edges = edgeList(poly);
    for (const e of edges){
      if (entrance && e.nx === entrance.entranceEdge.nx && e.nz === entrance.entranceEdge.nz){
        const a = entrance.front;
        if (a.shop || a.lobby || a.dock || a.house) continue;
        for (const side of [-1, 1]){
          const len = (side < 0 ? a.left : a.right) - 1.05;
          if (len < 0.05) continue;
          const u = side * (1.05 + len * 0.5) / e.len;
          boxC(bucket, a.x + e.dx * u + e.nx * thick * 0.5, y + h * 0.5, a.z + e.dz * u + e.nz * thick * 0.5,
            len, h, thick, hex, k, e.rot);
        }
        continue;
      }
      boxC(bucket,
        e.mx + e.nx * thick * 0.5, y + h * 0.5, e.mz + e.nz * thick * 0.5,
        e.len + thick * 0.2, h, thick, hex, k, e.rot);
    }
  }

  /* 圆柱：沿 Y，base 在 y0 */
  function cylY(bucket, cx, y0, cz, r0, r1, h, hex, k, seg){
    seg = seg || 10;
    const c = col3(hex, k);
    const base = bucket.n;
    const slope=(r0-r1)/Math.max(.0001,h),scale=1/Math.hypot(1,slope);
    for (let i = 0; i <= seg; i++){
      const a = i / seg * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      bucket.vert(cx + ca * r0, y0, cz + sa * r0, ca*scale, slope*scale, sa*scale, i / seg, 0, c[0], c[1], c[2]);
      bucket.vert(cx + ca * r1, y0 + h, cz + sa * r1, ca*scale, slope*scale, sa*scale, i / seg, 1, c[0], c[1], c[2]);
    }
    for (let i = 0; i < seg; i++){
      const a = base + i * 2;
      bucket.idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    if (r1 > 0.001){
      const cap = bucket.n;
      bucket.vert(cx, y0 + h, cz, 0, 1, 0, 0.5, 0.5, c[0], c[1], c[2]);
      for (let i = 0; i < seg; i++){
        const a = i / seg * TAU;
        bucket.vert(cx + Math.cos(a) * r1, y0 + h, cz + Math.sin(a) * r1, 0, 1, 0, 0.5, 0.5, c[0], c[1], c[2]);
      }
      for (let i = 0; i < seg; i++){
        bucket.idx.push(cap, cap + 1 + ((i + 1) % seg), cap + 1 + i);
      }
    }
  }

  /* 任意两点之间的圆管（管道/斜撑） */
  function cylBetween(bucket, ax, ay, az, bx, by, bz, r, hex, k, seg){
    seg = seg || 7;
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    dx /= len; dy /= len; dz /= len;
    let ux = 0, uy = 1, uz = 0;
    if (Math.abs(dy) > 0.92){ ux = 1; uy = 0; uz = 0; }
    let vx = uy * dz - uz * dy;
    let vy = uz * dx - ux * dz;
    let vz = ux * dy - uy * dx;
    let vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl;
    let wx = dy * vz - dz * vy;
    let wy = dz * vx - dx * vz;
    let wz = dx * vy - dy * vx;
    const c = col3(hex, k);
    const base = bucket.n;
    for (let i = 0; i <= seg; i++){
      const a = i / seg * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = vx * ca + wx * sa, ny = vy * ca + wy * sa, nz = vz * ca + wz * sa;
      bucket.vert(ax + nx * r, ay + ny * r, az + nz * r, nx, ny, nz, i / seg, 0, c[0], c[1], c[2]);
      bucket.vert(bx + nx * r, by + ny * r, bz + nz * r, nx, ny, nz, i / seg, 1, c[0], c[1], c[2]);
    }
    for (let i = 0; i < seg; i++){
      const a = base + i * 2;
      // w = axis × v，沿圆周再沿轴线绕序，确保外侧可见。
      bucket.idx.push(a, a + 3, a + 1, a, a + 2, a + 3);
    }
  }

  function makeMesh(bucket, material, name, noRaycast){
    if (!bucket || bucket.empty()) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(bucket.col, 3));
    g.setIndex(new THREE.Uint32BufferAttribute(bucket.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    const m = new THREE.Mesh(g, material);
    m.name = name || 'cb3-mesh';
    m.castShadow = false;
    m.receiveShadow = !!(material.isMeshStandardMaterial||material.isMeshLambertMaterial||material.isMeshPhongMaterial);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.frustumCulled = true;
    if (noRaycast) m.raycast = function(){};
    m.userData.cb3OwnGeo = true;
    return m;
  }

  /* =========================================================
     2. 地区 / 立面 / 屋顶风格
     ========================================================= */

  const DISTRICTS = {
    downtown: {
      facades: ['glass', 'metal', 'concrete'],
      base: 0x28333f, accent: 0x5f8fb0, trim: 0xc6d6e2, lit: 0xd6e9ff,
      roof: ['setback', 'spire', 'flat'],
      density: 1.0, warm: 0.32
    },
    commercial: {
      facades: ['glass', 'brick', 'neon', 'concrete'],
      base: 0x4a3a3a, accent: 0xd06a4a, trim: 0xe0bc84, lit: 0xffcf8a,
      roof: ['flat', 'setback'],
      density: 0.8, warm: 0.75
    },
    residential: {
      facades: ['brick', 'concrete'],
      base: 0x6a4a3a, accent: 0xa87450, trim: 0xd2b48c, lit: 0xffd39a,
      roof: ['flat', 'garden', 'tank', 'setback'],
      density: 0.55, warm: 0.9
    },
    industrial: {
      facades: ['metal', 'concrete'],
      base: 0x535a5d, accent: 0x8a5a3a, trim: 0xa8a496, lit: 0xffd08a,
      roof: ['saw', 'flat', 'tank'],
      density: 0.35, warm: 0.6
    },
    waterfront: {
      facades: ['metal', 'concrete'],
      base: 0x3c505b, accent: 0x5b8ca0, trim: 0xa8c0c8, lit: 0xcfe8ff,
      roof: ['flat', 'tank', 'saw'],
      density: 0.45, warm: 0.55
    },
    civic: {
      facades: ['concrete', 'brick'],
      base: 0x736e62, accent: 0xaaa080, trim: 0xded4c0, lit: 0xffe0b0,
      roof: ['flat', 'garden'],
      density: 0.4, warm: 0.7
    },
    oldtown: {
      facades: ['brick', 'concrete'],
      base: 0x76543c, accent: 0x9a6a48, trim: 0xc8ae88, lit: 0xffca8a,
      roof: ['flat', 'tank', 'garden'],
      density: 0.6, warm: 0.9
    },
    generic: {
      facades: ['concrete', 'brick', 'glass', 'metal'],
      base: 0x62646a, accent: 0x8a8c90, trim: 0xc8c4b8, lit: 0xffd39a,
      roof: ['flat', 'setback', 'tank'],
      density: 0.6, warm: 0.7
    }
  };

  const FACADE_COLORS = {
    glass:    { base: 0x628dad, wall: 0x709bba, accent: 0x67b8de, trim: 0xe3eef5, lit: 0xdcf0ff },
    brick:    { base: 0xc47558, wall: 0xcf8063, accent: 0xe08d5e, trim: 0xf0dcc0, lit: 0xffd8a6 },
    concrete: { base: 0xbcb6a8, wall: 0xc7c1b2, accent: 0xd4cbb8, trim: 0xefe9dc, lit: 0xffe4bd },
    metal:    { base: 0x7d8f9c, wall: 0x899ba8, accent: 0xc48554, trim: 0xd6d4c8, lit: 0xffd699 },
    neon:     { base: 0x6e6596, wall: 0x7b72a6, accent: 0xff6192, trim: 0x5ce8c6, lit: 0xffa6d8 }
  };

  const KINDS = {
    tower: 'office', office: 'office', hotel: 'hotel', mall: 'shop', shop: 'shop',
    restaurant: 'shop', cinema: 'shop', apartment: 'residential', house: 'residential',
    factory: 'industrial', warehouse: 'industrial', parking: 'parking',
    civic: 'civic', hospital: 'civic', school: 'civic'
  };

  function kindCategory(kind, use){
    // 码头仓库和物流办公室各自保留卸货门或大堂，业态只决定招牌。
    if (kind === 'factory' || kind === 'warehouse' || kind === 'office') return KINDS[kind];
    if (use){
      const u = String(use).toLowerCase();
      if (u === 'cinema' || u === 'restaurant' || u === 'market' || u === 'retail') return 'shop';
      if (u === 'clinic' || u === 'museum' || u === 'library' || u === 'port') return 'civic';
      if (u === 'logistics' || u === 'silo' || u === 'yard') return 'industrial';
      if (u === 'hotel' || u === 'hospitality') return 'hotel';
      if (u === 'finance' || u === 'observation' || u === 'media') return 'office';
    }
    return KINDS[kind] || 'generic';
  }

  function districtKindOf(v){
    const s = String(v || '').toLowerCase();
    if (s === 'res' || s === 'housing' || s === 'suburb') return 'residential';
    if (s === 'cbd' || s === 'center' || s === 'centre') return 'downtown';
    if (s === 'retail' || s === 'shopping') return 'commercial';
    if (s === 'factory' || s === 'works') return 'industrial';
    if (s === 'port' || s === 'harbor' || s === 'harbour' || s === 'dock') return 'waterfront';
    if (s === 'government' || s === 'institution') return 'civic';
    if (s === 'old' || s === 'legacy') return 'oldtown';
    if (DISTRICTS[s]) return s;
    return 'generic';
  }

  function resolveDistrict(city, raw, cx, cz){
    let rec = null;
    const d = raw && raw.district;
    if (d && typeof d === 'object') rec = d;
    else if (d && city && Array.isArray(city.districts)){
      const key = String(d);
      rec = city.districts.find(x => x && (String(x.id) === key || String(x.kind) === key || String(x.name) === key)) || null;
    }
    if (!rec && city && typeof city.districtAt === 'function'){
      try { rec = city.districtAt(cx, cz) || null; } catch (e){}
    }
    if (rec){
      const kind = districtKindOf(rec.kind || rec.id || rec.name);
      return { id: String(rec.id || rec.name || kind), kind, name: rec.name || rec.id || kind, rec };
    }
    const kind = districtKindOf(d);
    return { id: String(d || kind), kind, name: String(d || kind), rec: null };
  }

  function defaultRoof(kind, dc, nf, rng){
    if (kind === 'factory') return 'saw';
    if (kind === 'warehouse') return rng() < 0.25 ? 'tank' : 'flat';
    if (kind === 'house') return rng() < 0.35 ? 'garden' : (rng() < 0.5 ? 'tank' : 'flat');
    if (kind === 'apartment') return nf >= 10 ? (rng() < 0.4 ? 'setback' : 'flat') : (rng() < 0.35 ? 'tank' : 'flat');
    if (kind === 'tower' || kind === 'office'){
      if (nf >= 24) return rng() < 0.45 ? 'spire' : 'setback';
      return nf >= 12 ? 'setback' : 'flat';
    }
    if (kind === 'hotel') return 'setback';
    if (kind === 'mall') return 'flat';
    if (kind === 'civic' || kind === 'hospital' || kind === 'school' || kind === 'parking') return 'flat';
    const allowed = (DISTRICTS[dc] || DISTRICTS.generic).roof;
    return pick(rng, allowed);
  }

  const ROOFS = { flat: 1, setback: 1, spire: 1, garden: 1, tank: 1, saw: 1 };

  function normalizeStyle(raw, b, rng){
    const ds = DISTRICTS[b.districtKind] || DISTRICTS.generic;
    const src = raw.style || {};
    let facade = String(src.facade || '').toLowerCase();
    if (ds.facades.indexOf(facade) < 0){
      /* district 决定允许的立面，避免住宅出现玻璃塔、downtown 出现铁皮厂房 */
      if (b.kind === 'factory' || b.kind === 'warehouse') facade = 'metal';
      else if (b.kind === 'house' || b.kind === 'apartment') facade = rng() < 0.62 ? 'brick' : 'concrete';
      else if (b.kind === 'tower' || b.kind === 'office' || b.kind === 'hotel') facade = ds.facades[0] === 'brick' ? 'concrete' : ds.facades[0];
      else facade = pick(rng, ds.facades);
    }
    const fc = FACADE_COLORS[facade] || FACADE_COLORS.concrete;
    let base = hexOf(src.base, fc.base);
    let accent = hexOf(src.accent, fc.accent);
    let trim = hexOf(src.trim, fc.trim);
    let lit = hexOf(src.lit, ds.lit);
    /* 同 district 也拉开色差，但保持明快卡通明度与色温 */
    base = shade(mixHex(base, fc.base, 0.40), 0.90 + rng() * 0.16);
    accent = shade(mixHex(accent, fc.accent, 0.38), 0.92 + rng() * 0.14);
    trim = shade(mixHex(trim, fc.trim, 0.32), 0.96);
    lit = mixHex(lit, fc.lit, 0.28);
    if (b.districtKind === 'residential') lit = mixHex(lit, 0xffc882, 0.32);
    if (b.districtKind === 'downtown') lit = mixHex(lit, 0xd6e9ff, 0.22);
    if (facade === 'neon'){ accent = mixHex(accent, 0xff5f8a, 0.35); trim = mixHex(trim, 0x59e0c0, 0.3); }

    /* 四类建筑各用一套明快卡通色温：住宅暖杏砖色、商业珊瑚/薄荷撞色、工业蓝灰赭石、办公天青玻璃 */
    const fam = b.cat;
    if (fam === 'residential'){
      base = mixHex(base, 0xd68c67, 0.30);
      accent = mixHex(accent, 0xe38a5b, 0.32);
      trim = mixHex(trim, 0xf2dec0, 0.38);
      lit = mixHex(lit, 0xffcf91, 0.34);
    } else if (fam === 'shop'){
      base = mixHex(base, 0xc98276, 0.24);
      accent = mixHex(accent, (b.seed & 1) ? 0xff5f8a : 0x4ee3c0, 0.48);
      trim = mixHex(trim, 0xf5e0c4, 0.28);
      lit = mixHex(lit, 0xffd494, 0.34);
    } else if (fam === 'industrial'){
      base = mixHex(base, 0x7b8d99, 0.42);
      accent = mixHex(accent, 0xd68049, 0.52);
      trim = mixHex(trim, 0xc8d0d4, 0.46);
      lit = mixHex(lit, 0xffc982, 0.24);
    } else if (b.isHotel){
      base = mixHex(base, 0xd9c2a3, 0.32);
      accent = mixHex(accent, 0xffca6e, 0.44);
      trim = mixHex(trim, 0xf7e8ce, 0.36);
      lit = mixHex(lit, 0xffcc88, 0.32);
    } else if (fam === 'office'){
      base = mixHex(base, 0x6590b0, 0.34);
      accent = mixHex(accent, 0x6fd6ff, 0.34);
      trim = mixHex(trim, 0xe2eef7, 0.38);
      lit = mixHex(lit, 0xd6ebff, 0.34);
    } else if (fam === 'civic'){
      base = mixHex(base, 0xbec9be, 0.26);
      trim = mixHex(trim, 0xf2ecdc, 0.32);
      lit = mixHex(lit, 0xffe4b8, 0.22);
    }

    // 街区肌理只影响既有材质的顶点色，不生成额外的材质或纹理。
    const coastal = ['sail-north', 'sail-quay', 'waterfront', 'cape-strand'].includes(b.district);
    const shophouse = ['commercial', 'residential-west', 'cape-village'].includes(b.district);
    if (coastal && fam !== 'industrial'){
      base = mixHex(base, b.isHotel ? 0xb4aba0 : 0x9caeb2, 0.38);
      trim = mixHex(trim, 0xe1e4db, 0.52);
      accent = mixHex(accent, b.seed & 1 ? 0x286976 : 0x36526b, 0.72);
    } else if (shophouse && (fam === 'shop' || fam === 'residential')){
      base = mixHex(base, b.seed & 4 ? 0xc1ab88 : 0x9b7661, 0.42);
      trim = mixHex(trim, 0xe1d1ad, 0.58);
      accent = mixHex(accent, b.seed & 1 ? 0x226151 : 0x963f2e, 0.78);
    } else if (b.district === 'sail-city'){
      trim = mixHex(trim, 0xb2c9cf, 0.5);
      base = mixHex(base, 0x506b75, 0.3);
    }

    let roof = String(src.roof || '').toLowerCase();
    if (!ROOFS[roof]) roof = defaultRoof(b.kind, b.districtKind, b.floorCount, rng);
    /* 数据/地区冲突时优先地区气质：住宅与 downtown 不画锯齿厂房顶 */
    if (roof === 'saw' && (b.districtKind === 'downtown' || b.districtKind === 'residential' || b.districtKind === 'civic')){
      roof = b.districtKind === 'civic' ? 'flat' : 'setback';
    }
    if (roof === 'spire' && b.floorCount < 8) roof = 'flat';

    let win = String(src.window || '').toLowerCase();
    if (['grid', 'ribbon', 'punched'].indexOf(win) < 0) win = facade === 'glass' ? 'ribbon' : 'punched';
    /* 住宅用独立 punched 窗洞，避免整片玻璃带把住宅做成写字楼 */
    if (b.cat === 'residential' && win === 'ribbon') win = 'punched';

    let storefront = src.storefront;
    if (storefront == null){
      storefront = ['shop', 'mall', 'office', 'tower', 'hotel', 'civic', 'hospital'].indexOf(b.kind) >= 0;
    }
    const signText = String(src.signText || raw.name || raw.id || '').slice(0, 28);
    const signColor = hexOf(src.signColor, facade === 'neon' ? accent : lit);

    return {
      facade, base, accent, trim, lit,
      seed: num(src.seed, hashStr(b.id)),
      window: win,
      storefront: !!storefront,
      signText: signText || b.id,
      signColor,
      roof,
      landmark: !!raw.landmark
    };
  }

  function makeTiers(b, rng){
    const nf = b.floorCount;
    const bb = polyBBox(b.poly);
    const minDim = Math.max(2, Math.min(bb.w, bb.d));
    const high = (b.towerish || b.landmark) && nf >= 8;

    /* 高层每 6–8 层收进 1 格，形成真正的退台轮廓；
       低层保持完整体量，避免小店/住宅变成奇怪的小方块。 */
    if (high){
      const step = 6 + (hashStr(b.id + ':step') >>> 0) % 3; /* 6/7/8 */
      const maxInset = Math.max(1, Math.min(3.2, minDim * 0.3));
      const splits = [0];
      const insets = [0];
      let f = step, inset = 0;
      while (f <= nf - 2 && inset + 1 <= maxInset + 1e-6){
        splits.push(f);
        inset += 1;
        insets.push(inset);
        f += step;
      }
      splits.push(nf);
      const tiers = [];
      for (let i = 0; i < splits.length - 1; i++){
        const f0 = splits[i], f1 = splits[i + 1];
        if (f1 <= f0) continue;
        tiers.push({
          floor0: f0, floor1: f1,
          y0: f0 * FLOOR_H, y1: f1 * FLOOR_H,
          inset: insets[i] || 0,
          poly: insetPoly(b.poly, insets[i] || 0)
        });
      }
      if (tiers.length >= 2){
        b.setbackStep = step;
        return tiers;
      }
    }

    /* 低层/中层：至多一段退台（仅当数据明确要求 setback 且体量足够）。 */
    if (b.style.roof === 'setback' && nf >= 6 && minDim >= 7){
      const a = clamp(Math.round(nf * 0.7), 4, nf - 2);
      const inset = Math.min(1.1, minDim * 0.16);
      if (a >= 3){
        return [
          { floor0: 0, floor1: a, y0: 0, y1: a * FLOOR_H, inset: 0, poly: b.poly },
          { floor0: a, floor1: nf, y0: a * FLOOR_H, y1: nf * FLOOR_H, inset, poly: insetPoly(b.poly, inset) }
        ];
      }
    }
    return [{ floor0: 0, floor1: nf, y0: 0, y1: nf * FLOOR_H, inset: 0, poly: b.poly }];
  }

  /* =========================================================
     3. 建筑记录归一化
     ========================================================= */

  function readFootprint(raw){
    let pts = null;
    if (Array.isArray(raw.footprint) && raw.footprint.length >= 3){
      pts = [];
      for (const p of raw.footprint){
        let x, z;
        if (Array.isArray(p)){ x = num(p[0], NaN); z = num(p[1], NaN); }
        else if (p){
          x = num(p.x != null ? p.x : p[0], NaN);
          z = num(p.z != null ? p.z : (p.y != null ? p.y : p[1]), NaN);
        }
        if (isFinite(x) && isFinite(z)) pts.push([x, z]);
      }
      if (pts.length < 3) pts = null;
    }
    let x0, z0, x1, z1;
    if (pts){
      const bb = polyBBox(pts);
      x0 = Math.floor(bb.x0 + 1e-4);
      z0 = Math.floor(bb.z0 + 1e-4);
      x1 = Math.ceil(bb.x1 - 1e-4) - 1;
      z1 = Math.ceil(bb.z1 - 1e-4) - 1;
      if (raw.x0 != null) x0 = Math.round(num(raw.x0, x0));
      if (raw.y0 != null) z0 = Math.round(num(raw.y0, z0));
      if (raw.x1 != null) x1 = Math.round(num(raw.x1, x1));
      if (raw.y1 != null) z1 = Math.round(num(raw.y1, z1));
    } else {
      x0 = Math.round(num(raw.x0 != null ? raw.x0 : raw.x, 0));
      z0 = Math.round(num(raw.y0 != null ? raw.y0 : raw.y, 0));
      const w = Math.max(1, Math.round(num(raw.w, 1)));
      const d = Math.max(1, Math.round(num(raw.d, 1)));
      x1 = raw.x1 != null ? Math.round(num(raw.x1, x0 + w - 1)) : x0 + w - 1;
      z1 = raw.y1 != null ? Math.round(num(raw.y1, z0 + d - 1)) : z0 + d - 1;
    }
    if (x1 < x0) x1 = x0;
    if (z1 < z0) z1 = z0;
    const w = x1 - x0 + 1, d = z1 - z0 + 1;
    if (!pts){
      pts = rectPoly(x0, z0, x0 + w, z0 + d);
    } else {
      pts = dedupePoly(pts);
      /* 契约里所有建筑轴对齐；四角就用精确 bbox，避免 footprint 轻微误差 */
      if (pts.length === 4){
        const bb = polyBBox(pts);
        const axis = (Math.abs(bb.x1 - bb.x0 - w) < 0.1 && Math.abs(bb.z1 - bb.z0 - d) < 0.1);
        if (axis) pts = rectPoly(x0, z0, x0 + w, z0 + d);
      }
    }
    if (polyArea(pts) < 0) pts.reverse();
    return { x0, z0, x1, z1, w, d, poly: pts };
  }

  function normalizeFloors(raw, name){
    const list = Array.isArray(raw.floors) ? raw.floors.slice() : [];
    let count = list.length;
    if (!count) count = Math.max(1, Math.round(num(raw.floorCount, num(raw.height, FLOOR_H) / FLOOR_H)));
    count = Math.max(1, Math.min(120, count));
    const out = [];
    for (let i = 0; i < count; i++){
      const f = list[i] || {};
      out.push({
        level: i,
        index: i,
        label: f.label || ('F' + (i + 1)),
        program: f.program || (i === 0 ? 'lobby' : 'office'),
        tenant: f.tenant || (name + ' · ' + (f.label || ('F' + (i + 1)))),
        layout: f.layout != null ? f.layout : hashStr(name + ':' + i),
        enterable: f.enterable !== false
      });
    }
    return out;
  }

  function normalizeBuilding(raw, idx, city){
    const id = String(raw.id != null ? raw.id : ('bld-cb3-' + idx));
    const name = String(raw.name || id);
    const fp = readFootprint(raw);
    const cx = fp.x0 + fp.w * 0.5;
    const cz = fp.z0 + fp.d * 0.5;
    const district = resolveDistrict(city, raw, cx, cz);
    let kind = String(raw.kind || 'house').toLowerCase();
    if (!KINDS[kind]) kind = 'house';
    const use = raw.use ? String(raw.use).toLowerCase() : '';
    const floors = normalizeFloors(raw, name);
    const floorCount = floors.length;
    const seedBase = num(raw.style && raw.style.seed, hashStr(id));
    const rng = rngFor((seedBase ^ hashStr(id)) >>> 0);
    const b = {
      raw, id, name, kind, use,
      district: district.id, districtKind: district.kind, districtName: district.name,
      x0: fp.x0, z0: fp.z0, x1: fp.x1, z1: fp.z1,
      w: fp.w, d: fp.d, cx, cz,
      x0c: fp.x0, z0c: fp.z0, x1c: fp.x0 + fp.w, z1c: fp.z0 + fp.d,
      poly: fp.poly,
      floorCount, floors,
      height: floorCount * FLOOR_H,
      landmark: !!raw.landmark,
      cat: kindCategory(kind, use),
      isHotel: (kind === 'hotel' || use === 'hotel' || use === 'hospitality'),
      seed: seedBase >>> 0,
      rng,
      towerish: false,
      highrise: false,
      litRatio: 0.24
    };
    b.towerish = (kind === 'tower' || kind === 'office' || kind === 'hotel') || b.landmark || floorCount >= 12;
    b.highrise = b.towerish && (b.landmark || floorCount >= 10);
    /* 夜间亮窗 55–70%；同栋同层由 addFacadeWindows 再保证不会整排全亮。 */
    b.litRatio = 0.55 + rng() * 0.15;
    b.style = normalizeStyle(raw, b, rng);

    /* 入口：契约给的是 footprint 外的可走格 + 立面外法线 */
    const ent = raw.entrance || {};
    // 东岛已经跨过第 1000 格。只有 wx/wz 是像素，x/y 始终是门外格。
    const tile = city.TILE || 40;
    let ex = num(ent.x, num(ent.wx, NaN) / tile - 0.5);
    let ez = num(ent.y, num(ent.wz, NaN) / tile - 0.5);
    const dv = dirVec(ent.dir || 'S');
    if (!isFinite(ex) || !isFinite(ez)){
      ex = cx - 0.5 + dv.x * (fp.w * 0.5 + 0.5);
      ez = cz - 0.5 + dv.z * (fp.d * 0.5 + 0.5);
    }
    let dir = String(ent.dir || '').toUpperCase().charAt(0);
    if (!dir || 'NSEW'.indexOf(dir) < 0){
      if (ex < b.x0) dir = 'W'; else if (ex >= b.x1c) dir = 'E';
      else if (ez < b.z0) dir = 'N'; else dir = 'S';
    }
    b.entrance = {
      x: ex, y: ez, z: ez, dir,
      wx: (ex + 0.5) * tile, wz: (ez + 0.5) * tile
    };
    b.edges = edgeList(b.poly);
    b.entranceEdge = edgeForDir(b.edges, dir);
    b.entranceT = projectOnEdge(b.entranceEdge, ex + 0.5, ez + 0.5);

    b.tiers = makeTiers(b, rng);

    /* 视觉 subtype：影院/餐厅/诊所/图书馆/港口/物流等 */
    if (b.use === 'cinema') b.subtype = 'cinema';
    else if (b.use === 'restaurant') b.subtype = 'restaurant';
    else if (b.use === 'clinic') b.subtype = 'clinic';
    else if (b.use === 'museum' || b.use === 'library') b.subtype = 'museum';
    else if (b.use === 'port' || b.use === 'market') b.subtype = 'port';
    else if (b.use === 'logistics' || b.use === 'yard' || b.use === 'silo') b.subtype = 'logistics';
    else b.subtype = '';

    /* 街面 / 屋顶功能标记：决定图集槽位与屋顶小件，全部由 seed 确定性派生。 */
    b.lobbyH = ((b.cat === 'office' || b.isHotel) && floorCount >= 8 && b.style.storefront) ? 2 : 1;
    b.front = entranceLayout(b);
    b.wantVSign = !!b.style.storefront && floorCount >= 2 &&
      (b.front.shop || b.isHotel) &&
      ((hashStr(b.id + ':vs') >>> 0) % 100) < 68;
    const roofBox = polyBBox(b.tiers[b.tiers.length - 1].poly);
    const roofWidth = Math.min(roofBox.w, roofBox.d);
    b.wantBillboard = roofWidth >= 9 && (b.style.roof === 'flat' || b.style.roof === 'setback') &&
      (b.cat === 'shop' || b.cat === 'office') && !b.landmark && !b.raw.complex &&
      ((hashStr(b.id + ':bb') >>> 0) % 100) < 22;
    b.wantHelipad = b.kind === 'hospital' ||
      (roofWidth >= 14 && floorCount >= 18 && (b.style.roof === 'flat' || b.style.roof === 'setback') &&
        ((hashStr(b.id + ':hp') >>> 0) % 100) < 42 && !b.wantBillboard);
    if (b.wantHelipad) b.wantBillboard = false;
    b.roofDetail = 0;
    b.streetDetail = 0;

    b.signText = b.style.signText || name;
    b.signColor = b.style.signColor;
    b.signSlot = null;
    b.vsignSlot = null;
    b.billSlot = null;
    b.lod0 = null;
    b.lod1 = null;
    b.lod0Built = false;
    b.lod1Built = false;
    b.lod = 1;
    b.indoor = false;
    b.flickers = [];
    b.windowCount = 0;
    b.litWindowCount = 0;
    b.signCount = 0;
    b.triangleCount = 0;
    b.chunk = null;
    b.group = null;
    b.shell = null;
    b.roof = null;
    b.farIndex = idx;
    return b;
  }

  function normalizeCity(city){
    let list = [];
    if (Array.isArray(city.buildings)) list = city.buildings.slice();
    else if (city.buildings && typeof city.buildings === 'object') list = Object.keys(city.buildings).map(k => city.buildings[k]);
    const out = [];
    const seen = new Set();
    for (let i = 0; i < list.length; i++){
      const raw = list[i];
      if (!raw || raw.airport || raw.marina || raw.newBay) continue;
      const id = String(raw.id != null ? raw.id : ('bld-cb3-' + i));
      if (seen.has(id)) continue;
      seen.add(id);
      try {
        const b = normalizeBuilding(raw, out.length, city);
        if (b.floorCount > 0 && b.w > 0 && b.d > 0) out.push(b);
      } catch (e){
        state.warnings.push('building ' + id + ': ' + (e && e.message));
      }
    }
    out.sort((a, b) => a.id < b.id ? -1 : (a.id > b.id ? 1 : 0));
    out.forEach((b, i) => { b.farIndex = i; });
    return out;
  }

  /* =========================================================
     4. 程序化窗格图集 / 招牌图集
     ========================================================= */

  function makeWindowAtlas(){
    const SIZE = 1024, CELLS = 8, CELL = SIZE / CELLS;
    const c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE;
    const g = c.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);

    function cellRect(i){
      return { x: (i % CELLS) * CELL, y: ((i / CELLS) | 0) * CELL, s: CELL };
    }
    function rr(ctx, x, y, w, h, r){
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
    function frame(ctx, r, col){
      ctx.strokeStyle = col || 'rgba(8,12,17,.92)';
      ctx.lineWidth = 7;
      ctx.strokeRect(r.x + 4, r.y + 4, r.s - 8, r.s - 8);
      ctx.strokeStyle = 'rgba(210,225,238,.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(r.x + 8, r.y + 8, r.s - 16, r.s - 16);
    }
    function pane(ctx, r, top, bottom){
      const gr = ctx.createLinearGradient(0, r.y + 10, 0, r.y + r.s - 10);
      gr.addColorStop(0, top); gr.addColorStop(1, bottom);
      ctx.fillStyle = gr;
      ctx.fillRect(r.x + 10, r.y + 10, r.s - 20, r.s - 20);
    }
    function blinds(ctx, r, col){
      ctx.save();
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      for (let y = r.y + 20; y < r.y + r.s - 18; y += 12){
        ctx.beginPath(); ctx.moveTo(r.x + 14, y); ctx.lineTo(r.x + r.s - 14, y); ctx.stroke();
      }
      ctx.restore();
    }
    function reflection(ctx, r){
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#dff2ff';
      ctx.beginPath();
      ctx.moveTo(r.x + 16, r.y + r.s - 18);
      ctx.lineTo(r.x + r.s * 0.46, r.y + 14);
      ctx.lineTo(r.x + r.s * 0.64, r.y + 14);
      ctx.lineTo(r.x + 30, r.y + r.s - 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    function curtain(ctx, r, col){
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(r.x + 10, r.y + 10);
      ctx.lineTo(r.x + 34, r.y + 10);
      ctx.lineTo(r.x + 64, r.y + r.s - 10);
      ctx.lineTo(r.x + 10, r.y + r.s - 10);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#1b2530';
      ctx.fillRect(r.x + 44, r.y + 18, 3, r.s - 36);
      ctx.fillRect(r.x + 68, r.y + 18, 3, r.s - 36);
      ctx.restore();
    }
    function furniture(ctx, r){
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = '#2a2018';
      ctx.fillRect(r.x + 24, r.y + r.s * 0.58, r.s * 0.5, r.s * 0.18);
      ctx.fillRect(r.x + 40, r.y + r.s * 0.4, r.s * 0.18, r.s * 0.2);
      ctx.restore();
    }
    function defaultCell(i, r){
      const rnd = rngFor(0x51a7 + i * 977);
      g.fillStyle = 'rgba(7,11,16,.96)';
      g.fillRect(r.x, r.y, r.s, r.s);
      const darkTop = '#3d5668', darkBot = '#101a23';
      pane(g, r, darkTop, darkBot);
      if (i === 0) reflection(g, r);
      else if (i === 1) blinds(g, r, 'rgba(182,200,214,.22)');
      else if (i === 2){
        g.strokeStyle = 'rgba(225,238,250,.2)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(r.x + r.s / 2, r.y + 12); g.lineTo(r.x + r.s / 2, r.y + r.s - 12); g.stroke();
        g.beginPath(); g.moveTo(r.x + 12, r.y + r.s / 2); g.lineTo(r.x + r.s - 12, r.y + r.s / 2); g.stroke();
      }
      else if (i === 3) curtain(g, r, 'rgba(186,160,124,.42)');
      else if (i === 4){ pane(g, r, '#10161d', '#06090c'); }
      else if (i === 5){ pane(g, r, '#2d4d57', '#0b1a20'); reflection(g, r); }
      else if (i === 6){ pane(g, r, '#31404c', '#0c1319'); blinds(g, r, 'rgba(120,150,170,.17)'); }
      else { pane(g, r, '#2e4353', '#0b141b'); furniture(g, r); }
      frame(g, r);
      /* 玻璃脏迹/雨痕 */
      g.save();
      g.globalAlpha = 0.08;
      g.fillStyle = '#e8f5ff';
      for (let k = 0; k < 5; k++){
        const x = r.x + 14 + rnd() * (r.s - 28);
        g.fillRect(x, r.y + 12, 1.2, r.s - 24);
      }
      g.restore();
    }
    function litCell(i, r){
      const rnd = rngFor(0x77e1 + i * 313);
      const warm = i < 12;
      const x0 = r.x + 10, y0 = r.y + 10, w = r.s - 20, h = r.s - 20;
      g.fillStyle = 'rgba(8,11,15,.96)';
      g.fillRect(r.x, r.y, r.s, r.s);
      /* 整格亮起来：夜里 55–70% 的窗应该是清楚的暖光/冷光，不是小黑块。 */
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      if (warm){
        gr.addColorStop(0, '#ffe7b0'); gr.addColorStop(0.5, '#f0b869'); gr.addColorStop(1, '#b46828');
      } else {
        gr.addColorStop(0, '#f4fcff'); gr.addColorStop(0.5, '#c2e2f0'); gr.addColorStop(1, '#6f9db8');
      }
      g.fillStyle = gr; g.fillRect(x0, y0, w, h);
      g.save(); g.globalAlpha = 0.72;
      g.fillStyle = warm ? 'rgba(255,248,224,.9)' : 'rgba(240,252,255,.9)';
      g.fillRect(x0 + 3, y0 + 3, w - 6, Math.max(5, h * 0.11));
      g.restore();
      /* 室内结构：百叶/窗帘/家具，少量即可，保留窗格可读性 */
      if (i === 1 || i === 5) blinds(g, r, warm ? 'rgba(120,74,32,.3)' : 'rgba(60,92,108,.28)');
      if (i === 2) curtain(g, r, warm ? 'rgba(140,86,42,.32)' : 'rgba(62,94,110,.3)');
      if (i === 3 || i === 7) furniture(g, r);
      if (i === 6){
        g.save(); g.globalAlpha = 0.32; g.fillStyle = warm ? '#8a5a2a' : '#4f7488';
        g.fillRect(x0 + 5, y0 + 18, 15, h - 30);
        g.fillRect(x0 + 28, y0 + 9, 11, h - 22);
        g.restore();
      }
      /* 窗框 + 中梃 */
      frame(g, r, warm ? 'rgba(40,26,12,.82)' : 'rgba(18,30,38,.82)');
      g.fillStyle = warm ? 'rgba(70,42,16,.35)' : 'rgba(34,58,70,.35)';
      g.fillRect(r.x + r.s * 0.5 - 1.5, r.y + 10, 3, r.s - 20);
      /* 少量室内遮挡，避免亮块死白 */
      g.save(); g.globalAlpha = 0.12; g.fillStyle = '#3a2412';
      for (let k = 0; k < 3; k++) g.fillRect(r.x + 14, r.y + 22 + rnd() * 78, r.s - 28, 2);
      g.restore();
    }

    /* 56–63：通高橱窗内景——暖黄/冷白灯光 + 货架 + 人影剪影 + 吊灯，让底商一眼是“亮着的店”。 */
    function shopInterior(i, r){
      const rnd = rngFor(0x5b0cafe + i * 733);
      const cool = i >= 60;
      const people = (i % 4) >= 2;
      const x0 = r.x + 10, y0 = r.y + 10, w = r.s - 20, h = r.s - 20;
      g.fillStyle = cool ? '#0b1418' : '#140f0a';
      g.fillRect(r.x, r.y, r.s, r.s);
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      if (cool){
        gr.addColorStop(0, '#eaf8ff'); gr.addColorStop(0.5, '#b6dcec'); gr.addColorStop(1, '#5f90a8');
      } else {
        gr.addColorStop(0, '#fff2cf'); gr.addColorStop(0.5, '#ffc773'); gr.addColorStop(1, '#a5632c');
      }
      g.fillStyle = gr; g.fillRect(x0, y0, w, h);
      /* 天花板灯带 */
      g.save();
      g.globalAlpha = 0.85;
      g.fillStyle = cool ? '#ffffff' : '#fff8e2';
      g.fillRect(x0 + 6, y0 + 5, w - 12, 7);
      g.restore();
      /* 吊灯 */
      for (let k = 0; k < 3; k++){
        const lx = x0 + w * (0.22 + k * 0.28);
        g.strokeStyle = 'rgba(30,22,14,.55)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(lx, y0 + 8); g.lineTo(lx, y0 + 22); g.stroke();
        g.fillStyle = cool ? '#f4fdff' : '#fff4d0';
        g.beginPath(); g.arc(lx, y0 + 25, 4.5, 0, 6.283); g.fill();
      }
      /* 货架 */
      if (!people || i % 2 === 0){
        g.fillStyle = 'rgba(72,44,22,.78)';
        for (let s = 0; s < 3; s++){
          const sy = y0 + h * (0.36 + s * 0.2);
          g.fillRect(x0 + 8, sy, w - 16, 4);
          for (let b = 0; b < 5; b++){
            const bw = 8 + rnd() * 10, bh = 8 + rnd() * 8;
            const bx = x0 + 12 + b * ((w - 22) / 5) + rnd() * 3;
            g.fillStyle = ['#c9523e', '#e0b04e', '#4f8a6a', '#5d7fa8', '#d6d0c0', '#a45d8e'][(rnd() * 6) | 0];
            g.fillRect(bx, sy - bh, bw, bh);
          }
        }
      }
      /* 柜台 + 人影剪影 */
      g.fillStyle = 'rgba(38,24,14,.82)';
      g.fillRect(x0 + 4, y0 + h * 0.78, w - 8, h * 0.2);
      const np = people ? 2 : 1;
      for (let p = 0; p < np; p++){
        const px = x0 + w * (people ? (0.28 + p * 0.42) : 0.68) + (rnd() - 0.5) * 8;
        const py = y0 + h * 0.72;
        g.fillStyle = 'rgba(28,18,12,.86)';
        g.beginPath();
        g.arc(px, py - 34, 8.5, 0, 6.283);
        g.fill();
        g.beginPath();
        g.moveTo(px - 11, py); g.lineTo(px - 8, py - 25);
        g.quadraticCurveTo(px, py - 31, px + 8, py - 25);
        g.lineTo(px + 11, py); g.closePath(); g.fill();
      }
      /* 玻璃反光 + 窗框 */
      g.save();
      g.globalAlpha = 0.18; g.fillStyle = '#e8f6ff';
      g.beginPath();
      g.moveTo(x0 + 8, y0 + h - 6); g.lineTo(x0 + w * 0.44, y0 + 6);
      g.lineTo(x0 + w * 0.58, y0 + 6); g.lineTo(x0 + 26, y0 + h - 6);
      g.closePath(); g.fill();
      g.restore();
      g.fillStyle = 'rgba(10,10,12,.9)';
      g.fillRect(x0 + w * 0.5 - 1.5, y0, 3, h);
      frame(g, r, 'rgba(22,16,10,.9)');
    }

    /* 64 格：0-7 暗窗；8-15 亮窗；16-23 横向带窗；24-31 底商；32-39 暖帘；40-47 冷办公；48-55 暗玻璃；56-63 橱窗内景 */
    for (let i = 0; i < 64; i++){
      const r = cellRect(i);
      if (i >= 8 && i < 16) litCell(i, r);
      else if (i >= 16 && i < 24){
        g.fillStyle = 'rgba(7,10,14,.96)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#3b5668', '#12232d');
        if (i % 2){
          /* 亮带窗：只照亮中段，保留上下深色玻璃 */
          const gr = g.createLinearGradient(0, r.y + 34, 0, r.y + r.s - 34);
          gr.addColorStop(0, '#8fb0c4');
          gr.addColorStop(0.55, '#557f98');
          gr.addColorStop(1, '#345a70');
          g.fillStyle = gr; g.fillRect(r.x + 9, r.y + 36, r.s - 18, r.s - 72);
          g.save(); g.globalAlpha = .4; g.fillStyle = '#d8ecf8';
          g.fillRect(r.x + 9, r.y + 36, r.s - 18, 8); g.restore();
        }
        g.fillStyle = 'rgba(5,8,12,.9)';
        for (let x = r.x + 8; x < r.x + r.s - 8; x += 22) g.fillRect(x, r.y + 20, 3, r.s - 40);
        g.fillStyle = 'rgba(220,235,245,.16)'; g.fillRect(r.x + 8, r.y + 24, r.s - 16, 3);
        frame(g, r);
      }
      else if (i >= 24 && i < 32){
        g.fillStyle = 'rgba(12,10,8,.97)'; g.fillRect(r.x, r.y, r.s, r.s);
        const gr = g.createLinearGradient(0, r.y + 12, 0, r.y + r.s - 12);
        gr.addColorStop(0, i % 3 ? '#fff6d8' : '#e8fbff');
        gr.addColorStop(1, i % 3 ? '#ffb562' : '#9fd8e8');
        g.fillStyle = gr; g.fillRect(r.x + 10, r.y + 12, r.s - 20, r.s - 30);
        g.save(); g.globalAlpha = 0.4; g.fillStyle = '#2a1a0e';
        g.fillRect(r.x + 18, r.y + r.s * 0.55, r.s * 0.26, r.s * 0.2);
        g.fillRect(r.x + 56, r.y + r.s * 0.48, r.s * 0.3, r.s * 0.1);
        g.restore();
        g.fillStyle = 'rgba(8,6,4,.9)'; g.fillRect(r.x + 6, r.y + r.s - 20, r.s - 12, 12);
        frame(g, r, 'rgba(20,14,8,.9)');
      }
      else if (i >= 32 && i < 40){
        g.fillStyle = 'rgba(8,10,14,.97)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#ffe8c0', '#e0a05e'); curtain(g, r, 'rgba(120,72,40,.55)');
        blinds(g, r, 'rgba(120,80,44,.25)');
        frame(g, r);
      }
      else if (i >= 40 && i < 48){
        g.fillStyle = 'rgba(6,9,13,.97)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#eaf8ff', '#93b9d6'); blinds(g, r, 'rgba(90,130,158,.4)');
        frame(g, r);
      }
      else if (i >= 48 && i < 56){
        g.fillStyle = 'rgba(4,7,10,.98)'; g.fillRect(r.x, r.y, r.s, r.s);
        pane(g, r, '#263b49', '#070c11'); reflection(g, r);
        frame(g, r);
      }
      else {
        shopInterior(i, r);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    tex._releaseCanvas = true;
    return {
      tex, canvas: c, cols: CELLS, rows: CELLS, size: SIZE,
      uv: function(i){
        i = ((i % 64) + 64) % 64;
        const col = i % CELLS, row = (i / CELLS) | 0;
        const pad = 1.5 / SIZE;
        const u0 = col / CELLS + pad, u1 = (col + 1) / CELLS - pad;
        const v1 = 1 - row / CELLS - pad, v0 = 1 - (row + 1) / CELLS + pad;
        return { u0, v0, u1, v1 };
      }
    };
  }

  /* 窗格选择：lit=false 走暗窗，lit=true 走亮窗；底商走 24-31 的亮橱窗 */
  const WIN_DARK = [0, 1, 2, 3, 4, 5, 6, 7, 48, 49, 50, 51];
  const WIN_LIT_WARM = [8, 9, 10, 11, 32, 33, 34, 35];
  const WIN_LIT_COOL = [12, 13, 14, 15, 40, 41, 42, 43];
  const WIN_SHOP = [56, 57, 58, 59, 26, 27, 28, 29];
  const WIN_LOBBY_WARM = [32, 33, 34, 35, 26, 27, 30, 31];
  const WIN_LOBBY_COOL = [40, 41, 42, 43, 24, 25, 44, 45];
  const WIN_RIBBON_DARK = [16, 18, 20, 22];
  const WIN_RIBBON_LIT = [17, 19, 21, 23];

  function makeSignAtlases(buildings){
    const SIZE = 2048;
    const HW = 512, HH = 64, HCOLS = 4, HROWS = 24;      /* 96 个横招牌槽 */
    const VY = 1536, VW = 96, VH = 512, VCOLS = 21;      /* 下方 512px 留给竖招 */
    const atlases = [];
    function newAtlas(){
      const canvas = document.createElement('canvas');
      canvas.width = SIZE; canvas.height = SIZE;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, SIZE, SIZE);
      const a = { canvas, ctx, hUsed: 0, vUsed: 0, index: atlases.length, tex: null };
      atlases.push(a);
      return a;
    }
    let atlas = newAtlas();
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif';

    function uvOf(a, x, y, w, h){
      const padX = 2 / SIZE, padY = 2 / SIZE;
      return {
        atlasIndex: a.index,
        u0: x / SIZE + padX,
        u1: (x + w) / SIZE - padX,
        v0: 1 - (y + h) / SIZE + padY,
        v1: 1 - y / SIZE - padY
      };
    }

    function drawHorizontal(b, a, slot){
      const col = slot % HCOLS, row = (slot / HCOLS) | 0;
      const x = col * HW, y = row * HH;
      const text = String(b.signText || b.name || b.id).slice(0, 26);
      const color = b.signColor;
      const ctx = a.ctx;
      ctx.save();
      /* 深色灯箱底 + 地区色描边 */
      ctx.fillStyle = 'rgba(7,9,13,.92)';
      ctx.fillRect(x + 3, y + 3, HW - 6, HH - 6);
      ctx.fillStyle = 'rgba(245,236,218,.05)';
      ctx.fillRect(x + 8, y + 8, HW - 16, HH - 16);
      ctx.strokeStyle = cssHex(color);
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 6.5, y + 6.5, HW - 13, HH - 13);
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = cssHex(color);
      ctx.fillRect(x + 14, y + 13, 5, HH - 26);
      /* 顶部细灯带 */
      ctx.globalAlpha = 0.7;
      ctx.fillRect(x + 14, y + 8, HW - 28, 1.6);
      ctx.globalAlpha = 1;

      let fs = 36;
      ctx.font = '700 ' + fs + 'px ' + FONT;
      let tw = ctx.measureText(text).width;
      const maxW = HW - 64;
      if (tw > maxW){
        fs = Math.max(19, Math.floor(fs * maxW / tw));
        ctx.font = '700 ' + fs + 'px ' + FONT;
        tw = ctx.measureText(text).width;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = cssHex(color);
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(255,250,238,.98)';
      ctx.fillText(text, x + HW / 2 + 6, y + HH / 2 + 1);
      ctx.shadowBlur = 0;
      ctx.fillStyle = cssHex(warmWhite(color, 0.22));
      ctx.globalAlpha = 0.92;
      ctx.fillText(text, x + HW / 2 + 6, y + HH / 2);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = cssHex(color);
      ctx.fillRect(x + HW - 96, y + HH - 13, 62, 2);
      ctx.restore();
      b.signSlot = uvOf(a, x, y, HW, HH);
    }

    function drawNumber(b, a, slot){
      const col = slot % HCOLS, row = (slot / HCOLS) | 0;
      const x = col * HW, y = row * HH;
      const ctx = a.ctx;
      const text=b.raw.address||b.name;
      const width=224;
      ctx.save();
      ctx.fillStyle='#184947';
      ctx.fillRect(x,y,width,HH);
      ctx.strokeStyle='#f5eed4';
      ctx.lineWidth=2;
      ctx.strokeRect(x+6,y+6,width-12,HH-12);
      ctx.font='700 34px '+FONT;
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle='#fff7de';
      ctx.fillText(text,x+width/2,y+HH/2+1,width-26);
      ctx.restore();
      b.signSlot=uvOf(a,x,y,width,HH);
    }

    function drawVertical(b, a){
      const col = a.vUsed++;
      const x = col * VW, y = VY;
      const ctx = a.ctx;
      const chars = Array.from(String(b.signText || b.name || b.id)).slice(0, 4);
      const color = b.signColor;
      ctx.save();
      ctx.fillStyle = 'rgba(8,10,14,.94)';
      ctx.fillRect(x + 1, y + 1, VW - 2, VH - 2);
      ctx.strokeStyle = cssHex(color);
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4.5, y + 4.5, VW - 9, VH - 9);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = cssHex(color);
      ctx.fillRect(x + 6, y + 12, VW - 12, VH - 24);
      ctx.globalAlpha = 1;
      ctx.font = '700 58px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = cssHex(color);
      ctx.shadowBlur = 16;
      const n = chars.length || 1;
      const lh = Math.min(78, (VH - 90) / n);
      const y0 = y + VH / 2 - (n - 1) * lh / 2;
      for (let i = 0; i < n; i++){
        ctx.fillStyle = 'rgba(255,250,238,.98)';
        ctx.fillText(chars[i], x + VW / 2, y0 + i * lh);
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = cssHex(warmWhite(color, 0.3));
      for (let i = 0; i < n; i++){
        ctx.fillText(chars[i], x + VW / 2, y0 + i * lh);
      }
      ctx.restore();
      b.vsignSlot = uvOf(a, x, y, VW, VH);
    }

    for (const b of buildings){
      const isRes = b.kind === 'house' || b.kind === 'apartment' || b.cat === 'residential';
      if (!atlas || atlas.hUsed >= HCOLS * HROWS) atlas = newAtlas();
      if (isRes) drawNumber(b, atlas, atlas.hUsed++);
      else {
        drawHorizontal(b, atlas, atlas.hUsed++);
        if (b.wantVSign && atlas.vUsed < VCOLS) drawVertical(b, atlas);
      }
    }
    for (const a of atlases){
      const tex = new THREE.CanvasTexture(a.canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      tex._releaseCanvas = true;
      a.tex = tex;
    }
    return atlases;
  }

  /* 屋顶广告灯箱图集：色块 + 汉字，双面灯箱共用一张材质。 */
  function makeBillboardAtlases(buildings){
    const SIZE = 2048, CW = 512, CH = 256, COLS = 4, ROWS = 8;
    const atlases = [];
    function newAtlas(){
      const canvas = document.createElement('canvas');
      canvas.width = SIZE; canvas.height = SIZE;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, SIZE, SIZE);
      const a = { canvas, ctx, used: 0, index: atlases.length, tex: null };
      atlases.push(a);
      return a;
    }
    let atlas = newAtlas();
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif';
    const TAGLINES = ['城市之夜', '新店开业', '24H 不打烊', '悦享生活', '限时特惠', '欢迎光临', '潮流前线', '夜游指南'];
    const HOT = [0xff5f8a, 0xffb347, 0x59e0c0, 0x6fd6ff, 0xff6a3a, 0xb58cff];

    for (const b of buildings){
      if (!b.wantBillboard) continue;
      if (atlas.used >= COLS * ROWS) atlas = newAtlas();
      const slot = atlas.used++;
      const col = slot % COLS, row = (slot / COLS) | 0;
      const x = col * CW, y = row * CH;
      const ctx = atlas.ctx;
      const hot = HOT[(hashStr(b.id + ':bbh') >>> 0) % HOT.length];
      const accent = b.signColor || hot;
      const rnd = rngFor((b.seed ^ 0xB00B1E) >>> 0);
      ctx.save();
      /* 底色 + 大色块构成 */
      const bg = ctx.createLinearGradient(x, y, x + CW, y + CH);
      bg.addColorStop(0, cssHex(shade(b.style.base, 0.45)));
      bg.addColorStop(1, cssHex(shade(b.style.accent, 0.42)));
      ctx.fillStyle = bg; ctx.fillRect(x, y, CW, CH);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = cssHex(hot);
      ctx.beginPath();
      ctx.moveTo(x, y + CH * (0.55 + rnd() * 0.2));
      ctx.lineTo(x + CW * 0.46, y);
      ctx.lineTo(x + CW * 0.72, y);
      ctx.lineTo(x, y + CH);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = cssHex(accent);
      ctx.fillRect(x + CW * 0.68, y + CH * 0.12, CW * 0.24, CH * 0.12);
      ctx.globalAlpha = 1;
      /* 边框与灯带 */
      ctx.strokeStyle = cssHex(warmWhite(accent, 0.3));
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 5, y + 5, CW - 10, CH - 10);
      ctx.strokeStyle = 'rgba(255,250,235,.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 11, y + 11, CW - 22, CH - 22);
      /* 主文案 */
      const title = String(b.name || '城市广告').slice(0, 10);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255,230,190,.75)';
      ctx.shadowBlur = 24;
      let fs = 52;
      ctx.font = '800 ' + fs + 'px ' + FONT;
      let tw = ctx.measureText(title).width;
      if (tw > CW - 60){ fs = Math.max(26, Math.floor(fs * (CW - 60) / tw)); ctx.font = '800 ' + fs + 'px ' + FONT; }
      ctx.fillStyle = '#fff7e8';
      ctx.fillText(title, x + 30, y + CH * 0.42);
      ctx.shadowBlur = 0;
      /* 副文案 */
      ctx.font = '700 20px ' + FONT;
      ctx.fillStyle = 'rgba(255,247,232,.9)';
      const tag = TAGLINES[(hashStr(b.id + ':tag') >>> 0) % TAGLINES.length];
      ctx.fillText(tag, x + 32, y + CH * 0.68);
      ctx.font = '600 13px ' + FONT;
      ctx.fillStyle = cssHex(warmWhite(accent, 0.4));
      ctx.fillText('NIGHT · BAY CITY', x + 32, y + CH * 0.84);
      /* 右下角品牌圆点 */
      ctx.fillStyle = cssHex(hot);
      ctx.beginPath(); ctx.arc(x + CW - 38, y + CH - 34, 14, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = '800 16px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('★', x + CW - 38, y + CH - 33);
      ctx.restore();

      const padX = 2 / SIZE, padY = 2 / SIZE;
      b.billSlot = {
        atlasIndex: atlas.index,
        u0: x / SIZE + padX,
        u1: (x + CW) / SIZE - padX,
        v0: 1 - (y + CH) / SIZE + padY,
        v1: 1 - y / SIZE - padY
      };
    }
    for (const a of atlases){
      const tex = new THREE.CanvasTexture(a.canvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      tex._releaseCanvas = true;
      a.tex = tex;
    }
    return atlases;
  }

  /* =========================================================
     5. LOD1 程序化立面贴图 + 材质
     ========================================================= */

  function makeFacadeTexture(type, variant){
    const W = 256, H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    const em = document.createElement('canvas');
    em.width = W; em.height = H;
    const e = em.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);

    const rnd = rngFor(0xc0ffee + hashStr(type) + variant * 7919);
    const cols = FACADE_COLS, rows = FACADE_ROWS;
    const cw = W / cols, ch = H / rows;

    /* 墙体基底：故意偏亮，最终由顶点色染色 */
    const wallTop = type === 'brick' ? '#b09080' : (type === 'metal' ? '#a8b2b8' : (type === 'neon' ? '#7a7e8e' : (type === 'glass' ? '#8a9aa4' : '#bdb8ac')));
    const wallBot = type === 'brick' ? '#7a584a' : (type === 'metal' ? '#6a747a' : (type === 'neon' ? '#4a4e5a' : (type === 'glass' ? '#52646e' : '#7a766e')));
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, wallTop); wg.addColorStop(1, wallBot);
    g.fillStyle = wg; g.fillRect(0, 0, W, H);

    if (type === 'brick'){
      g.globalAlpha = 0.22;
      for (let y = 0; y < H; y += 9){
        g.fillStyle = (y / 9) % 2 ? '#5e3e32' : '#d8b8a6';
        g.fillRect(0, y, W, 1.2);
      }
      for (let y = 0; y < H; y += 9){
        for (let x = ((y / 9) % 2) * 8; x < W; x += 16){
          g.fillStyle = 'rgba(70,42,32,.25)'; g.fillRect(x, y, 1, 9);
        }
      }
    } else if (type === 'concrete'){
      g.globalAlpha = 0.2;
      for (let y = 0; y < H; y += 64){
        g.fillStyle = '#5f5b52'; g.fillRect(0, y, W, 2);
        g.fillStyle = '#e0dcd2'; g.fillRect(0, y + 2, W, 1);
      }
      for (let i = 0; i < 300; i++){
        g.fillStyle = rnd() < 0.5 ? 'rgba(60,58,52,.15)' : 'rgba(235,232,220,.12)';
        g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2);
      }
    } else if (type === 'metal'){
      g.globalAlpha = 0.3;
      for (let x = 0; x < W; x += 7){
        g.fillStyle = x % 14 ? '#59646b' : '#e2e8ea';
        g.fillRect(x, 0, 1.5, H);
      }
      g.globalAlpha = 0.16;
      for (let y = 0; y < H; y += 48){ g.fillStyle = '#3c464c'; g.fillRect(0, y, W, 2); }
    } else if (type === 'glass'){
      g.globalAlpha = 0.2;
      for (let y = 0; y < H; y += 64){ g.fillStyle = '#7fb6ce'; g.fillRect(0, y, W, 8); }
    } else if (type === 'neon'){
      g.globalAlpha = 0.35;
      for (let x = 22; x < W; x += 62){
        g.fillStyle = x % 124 ? '#ff5f8a' : '#59e0c0';
        g.fillRect(x, 0, 3, H);
      }
    }
    g.globalAlpha = 1;

    const litRatio = 0.55 + rnd() * 0.15;
    const warm = type !== 'glass' || (variant % 2 === 0);
    for (let row = 0; row < rows; row++){
      const litFlags = [];
      for (let col = 0; col < cols; col++) litFlags.push(rnd() < litRatio);
      if (litFlags.every(Boolean)) litFlags[(rnd() * cols) | 0] = false;
      if (litFlags.every(function(v){ return !v; })) litFlags[(rnd() * cols) | 0] = true;
      for (let col = 0; col < cols; col++){
        const x = col * cw, y = row * ch;
        // 按实际开间和层高缩放中景玻璃，减少切换精细窗框时的跳变。
        const mx = type === 'glass' ? 2.5 : (type === 'metal' ? 8 : 9);
        const my = type === 'glass' ? 6.5 : (type === 'metal' ? 14 : 11);
        const ww = cw - mx * 2, hh = ch - my * 2;
        const lit = litFlags[col];
        /* 窗框 + 深色玻璃；亮窗只在内部亮一块，中景不会变成白瓷砖 */
        g.fillStyle = 'rgba(24,27,30,.9)';
        g.fillRect(x + mx - 3, y + my - 3, ww + 6, hh + 6);
        const gg = g.createLinearGradient(0, y + my, 0, y + my + hh);
        gg.addColorStop(0, type === 'glass' ? '#2d4756' : '#2a3b45');
        gg.addColorStop(1, '#0a1218');
        g.fillStyle = gg; g.fillRect(x + mx, y + my, ww, hh);
        const ix = x + mx + ww * 0.2, iy = y + my + hh * 0.16;
        const iw = ww * 0.6, ih = hh * 0.66;
        if (lit){
          const lg = g.createLinearGradient(0, iy, 0, iy + ih);
          lg.addColorStop(0, warm ? '#ffe0a4' : '#e8f8ff');
          lg.addColorStop(0.55, warm ? '#e0a25a' : '#a8d2e6');
          lg.addColorStop(1, warm ? '#8a4c20' : '#4f7f9e');
          g.fillStyle = lg; g.fillRect(ix, iy, iw, ih);
          g.save(); g.globalAlpha = 0.62;
          g.fillStyle = warm ? 'rgba(255,240,205,.72)' : 'rgba(230,250,255,.65)';
          g.fillRect(ix + 1, iy + 1, iw - 2, Math.max(2, ih * 0.16));
          g.restore();
          e.save();
          const eg = e.createLinearGradient(0, iy, 0, iy + ih);
          eg.addColorStop(0, warm ? '#ffcf86' : '#d8f2ff');
          eg.addColorStop(0.55, warm ? '#e8a04c' : '#9ed0e8');
          eg.addColorStop(1, warm ? '#a05820' : '#4f88a8');
          e.fillStyle = eg;
          e.shadowColor = warm ? 'rgba(255,190,110,.75)' : 'rgba(180,225,255,.7)';
          e.shadowBlur = 7;
          e.fillRect(ix, iy, iw, ih);
          e.restore();
        }
        /* 竖向中挺 */
        if (type === 'glass' || type === 'metal' || col % 2 === 0){
          g.fillStyle = 'rgba(20,25,30,.5)';
          g.fillRect(x + cw / 2 - 1, y + my, 2, hh);
        }
        /* 窗帘/百叶 */
        if (lit && rnd() < 0.4){
          g.globalAlpha = 0.28;
          g.fillStyle = warm ? '#70441f' : '#355568';
          g.fillRect(ix, iy, iw * 0.34, ih);
          g.globalAlpha = 1;
        }
      }
    }

    /* 统一楼层线 */
    g.save();
    for (let y = 0; y < H; y += ch){
      g.fillStyle = 'rgba(10,14,18,.35)'; g.fillRect(0, y, W, 2);
      g.fillStyle = 'rgba(220,225,228,.08)'; g.fillRect(0, y + 2, W, 1);
    }
    g.restore();

    /* 竖向转角明暗，给盒体一点体积 */
    const vg = g.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(0,0,0,.25)');
    vg.addColorStop(0.12, 'rgba(0,0,0,0)');
    vg.addColorStop(0.88, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);

    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.anisotropy = 4;
    map._releaseCanvas = true;

    const emissive = new THREE.CanvasTexture(em);
    emissive.encoding = THREE.sRGBEncoding;
    emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
    emissive.minFilter = THREE.LinearMipmapLinearFilter;
    emissive.magFilter = THREE.LinearFilter;
    emissive.anisotropy = 4;
    emissive._releaseCanvas = true;
    return { map, emissive, litRatio };
  }

  function makeMaterials(){
    const mats = {
      wall: new THREE.MeshStandardMaterial({
        color: 0x5e5e5e, vertexColors: true, roughness: 0.93, metalness: 0.02
      }),
      glass: new THREE.MeshStandardMaterial({
        color: 0x66727c, vertexColors: true, roughness: 0.3, metalness: 0.38
      }),
      metal: new THREE.MeshStandardMaterial({
        color: 0x505050, vertexColors: true, roughness: 0.62, metalness: 0.35
      }),
      win: new THREE.MeshBasicMaterial({
        vertexColors: true, map: state.win.tex, fog: true, toneMapped: false
      }),
      neon: new THREE.MeshBasicMaterial({
        vertexColors: true, fog: true, toneMapped: false, color: 0xffffff
      }),
      beacon: new THREE.MeshBasicMaterial({
        color: 0xff3b2f, fog: true, toneMapped: false
      }),
      sign: [],
      bill: [],
      lod1: {},
      bgSil: new THREE.MeshBasicMaterial({ color: 0x4a4a4a, vertexColors: true, fog: false, toneMapped: false }),
      bgWin: new THREE.MeshBasicMaterial({ vertexColors: true, map: state.win.tex, fog: false, toneMapped: false }),
      bgNeon: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false })
    };
    window.SURFACE3?.group(mats,{wall:'plaster',metal:'metal',glass:'glass'});
    window.SURFACE3?.pane(mats.win);
    window.SURFACE3?.pane(mats.bgWin);
    for (const a of state.signAtlases){
      mats.sign.push(new THREE.MeshBasicMaterial({
        map: a.tex, transparent: true, alphaTest: 0.02, depthWrite: true,
        side: THREE.FrontSide, fog: true, toneMapped: false
      }));
    }
    for (const a of state.billAtlases){
      mats.bill.push(new THREE.MeshBasicMaterial({
        map: a.tex, transparent: true, alphaTest: 0.02, depthWrite: true,
        side: THREE.FrontSide, fog: true, toneMapped: false
      }));
    }
    for (const type of ['glass', 'brick', 'concrete', 'metal', 'neon']){
      for (let v = 0; v < 4; v++){
        const ft = makeFacadeTexture(type, v);
        const lc = type === 'glass' ? 0x929292 : (type === 'concrete' ? 0x707070 : (type === 'brick' ? 0x707070 : (type === 'metal' ? 0x7a7a7a : 0x848484)));
        const m = new THREE.MeshStandardMaterial({
          color: lc, map: ft.map, emissiveMap: ft.emissive, emissive: 0xffc078,
          emissiveIntensity: type === 'glass' ? 1.15 : 0.95, vertexColors: true,
          roughness: type === 'glass' ? 0.62 : 0.86,
          metalness: type === 'metal' ? 0.24 : (type === 'glass' ? 0.08 : 0.02)
        });
        // 中景窗格用原来的发光贴图，材质响应与近景幕墙、金属板和砌体一致。
        const finish=type==='glass'?'glass':type==='metal'?'metal':type==='brick'?'stone':'plaster';
        window.SURFACE3?.apply(m,finish);
        mats.lod1[type + ':' + v] = m;
      }
    }
    return mats;
  }

  function lod1Tint(b){
    let t = mixHex(b.style.base, 0xffffff, b.style.facade === 'glass' ? 0.34 : 0.26);
    if (b.districtKind === 'residential') t = mixHex(t, 0xd8b090, 0.2);
    return t;
  }

  // 从门外格投影到墙面。沿街左右净宽分别计算，绝不把偏置门移回墙中央。
  function entranceLayout(b){
    const e = b.entranceEdge, t = b.entranceT;
    const left = t * e.len, right = e.len - left;
    const house = b.cat === 'residential', shop = b.cat === 'shop';
    const lobby = b.cat === 'office' || b.isHotel;
    const civic = b.cat === 'civic', dock = b.cat === 'industrial';
    const reach = Math.min(left, right) * 2 - 0.6;
    const width = Math.min(reach, house ? 2.64 : lobby ? 6.5 : civic ? 4.8 : dock ? 2.62 : 3.1);
    const path = num(b.raw.path, 3);
    const projection = Math.min(Math.max(0.62, path - 0.12), house ? 0.88 : lobby ? 1.95 : civic ? 1.52 : dock ? 0.9 : 1.18);
    const canopy = b.lobbyH === 2 ? 3.42 : 2.56;
    const signH = b.lobbyH === 2 ? 0.73 : house ? 0.31 : 0.38;
    const signW = Math.min(reach - 0.36, signH * 8);
    return {x:e.x0 + e.dx * t, z:e.z0 + e.dz * t, left, right,
      house, shop, lobby, civic, dock, width, projection, canopy, signH, signW};
  }

  // 每层每面都预留窗格预算。高楼不会在前两面用光 1600 格上限。
  function windowBays(b, width){
    const glass = b.style.facade === 'glass';
    const pitch = b.raw.complex ? 2.18 : b.cat === 'industrial' ? 2.55 :
      b.style.window === 'ribbon' ? (glass ? 1.64 : 1.86) :
      b.style.window === 'grid' ? (glass ? 1.85 : 2.24) : 2.72;
    const limit = Math.floor(1600 / (b.floorCount * b.edges.length));
    return clamp(Math.round((width - 0.36) / pitch), 1, Math.min(16, limit));
  }

  function buildLOD1(b){
    if (b.lod1Built) return b.lod1;
    const bucket = new Bucket();
    const tint = lod1Tint(b);
    for (const tier of b.tiers){
      const tb = polyBBox(tier.poly);
      const cx = (tb.x0 + tb.x1) * 0.5, cz = (tb.z0 + tb.z1) * 0.5;
      boxC(bucket, cx, (tier.y0 + tier.y1) * 0.5, cz,
        tb.w, tier.y1 - tier.y0, tb.d, tint, 1, 0, 'facade', b, shade(tint, 0.35));
    }
    const top = b.tiers[b.tiers.length - 1];
    const topBB = polyBBox(top.poly);
    // 中景保留屋顶收边，与近景的女儿墙和退台轮廓相接。
    if(b.floorCount>=3 || b.cat==='residential'){
      const h=b.highrise?.32:.19;
      boxC(bucket,(topBB.x0+topBB.x1)/2,top.y1-h*.16,(topBB.z0+topBB.z1)/2,
        topBB.w+.26,h,topBB.d+.26,mixHex(tint,b.style.trim,.5),.86,0,'plain',null,shade(tint,.54));
    }
    /* 冠顶/退台轮廓：远看有轮廓变化，仍只占 1 个 draw call */
    if (b.highrise && b.floorCount >= 8 && !b.wantHelipad){
      const cw = topBB.w * (b.style.roof === 'spire' ? 0.5 : 0.62);
      const cd = topBB.d * (b.style.roof === 'spire' ? 0.5 : 0.62);
      const ch = Math.min(4.8, Math.max(1.2, b.height * 0.055));
      boxC(bucket, (topBB.x0 + topBB.x1) * 0.5, top.y1 + ch * 0.5, (topBB.z0 + topBB.z1) * 0.5,
        cw, ch, cd, shade(tint, 0.34), 0.82, 0, 'plain', null, shade(tint, 0.2));
      if (b.style.roof === 'spire' || b.landmark){
        const sh = Math.min(26, 8 + b.height * 0.14);
        boxC(bucket, (topBB.x0 + topBB.x1) * 0.5, top.y1 + ch + sh * 0.5, (topBB.z0 + topBB.z1) * 0.5,
          0.38, sh, 0.38, shade(tint, 0.5), 0.9, 0, 'plain', null, shade(tint, 0.3));
      }
    } else if (b.style.roof === 'spire' && b.floorCount >= 6){
      const sh = 6 + b.height * 0.12;
      boxC(bucket, (topBB.x0 + topBB.x1) * 0.5, top.y1 + sh * 0.5, (topBB.z0 + topBB.z1) * 0.5,
        0.32, sh, 0.32, shade(tint, 0.5), 0.9, 0, 'plain', null, shade(tint, 0.3));
    }

    /* 入口雨棚/门头小体量：让中景也能看出街面朝向 */
    const ee = b.entranceEdge;
    if (ee && (b.style.storefront || b.front.house || b.front.dock)){
      const {x, z, canopy, width, projection} = b.front;
      const proj = b.raw.complex ? 1.75 : projection;
      boxC(bucket, (b.raw.complex ? ee.mx : x) + ee.nx * proj * 0.5, b.raw.complex ? 2.84 : canopy,
        (b.raw.complex ? ee.mz : z) + ee.nz * proj * 0.5,
        b.raw.complex ? ee.len : width, 0.16, proj, tint, 0.7, ee.rot, 'plain');
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(bucket.col, 3));
    g.setIndex(new THREE.Uint32BufferAttribute(bucket.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    const variant = (hashStr(b.id) >>> 1) & 3;
    const mat = state.mats.lod1[b.style.facade + ':' + variant] || state.mats.lod1['concrete:0'];
    /* 每栋偏移 UV，避免整片街区共用同一张亮窗图案 */
    const uvAttr = g.attributes.uv;
    const uOff = (hashStr(b.id + ':u') % FACADE_COLS) / FACADE_COLS;
    const vOff = (hashStr(b.id + ':v') % FACADE_ROWS) / FACADE_ROWS;
    for (let ui = 0; ui < uvAttr.count; ui++){
      uvAttr.setXY(ui, uvAttr.getX(ui) + uOff, uvAttr.getY(ui) + vOff);
    }
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'cb3-lod1:' + b.id;
    mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.frustumCulled = true;
    mesh.userData.cb3OwnGeo = true;
    mesh.userData.buildingId = b.id;

    if(b.raw.complex){
      const strips=new Bucket();
      for(const e of b.edges){
        for(let j=1;j<=b.floorCount;j++){
          const d=j===1 ? .69:.13;
          boxC(strips,e.mx+e.nx*d,j*FLOOR_H-.36,e.mz+e.nz*d,
            e.len+.22,.09,.19,j%2?0xffd599:0x7fc2b1,1,e.rot);
        }
      }
      mesh.add(makeMesh(strips,state.mats.neon,'cb3-galleria:'+b.id,true));
    }
    /* 中景也保留冠顶灯：酒店金冠 / 高层顶环 + 信标，避免 70–160 格只剩黑盒子 */
    if (!b.wantHelipad && (b.highrise && b.floorCount >= 8 || b.isHotel)){
      const NB = new Bucket();
      const tb = polyBBox(top.poly);
      const crownHex = b.isHotel ? 0xffc46a : b.style.signColor;
      const yy = top.y1 - 0.15;
      for (const e of edgeList(top.poly)){
        boxC(NB, e.mx + e.nx * 0.12, yy, e.mz + e.nz * 0.12,
          e.len + 0.2, 0.15, 0.12, crownHex, 1, e.rot);
        if (b.isHotel){
          boxC(NB, e.mx + e.nx * 0.22, yy - 1.15, e.mz + e.nz * 0.22,
            e.len + 0.3, 0.09, 0.1, 0xffd9a0, 1, e.rot);
        }
      }
      const acx = (tb.x0 + tb.x1) * 0.5, acz = (tb.z0 + tb.z1) * 0.5;
      const ah = b.isHotel ? 5.5 : (6 + (hashStr(b.id) % 7));
      cylY(NB, acx, top.y1 + 0.1, acz, 0.13, 0.05, ah, crownHex, 1, 5);
      boxC(NB, acx, top.y1 + ah + 0.18, acz, 0.2, 0.2, 0.2, 0xff3b2f, 1, 0);
      const cm = makeMesh(NB, state.mats.neon, 'cb3-lod1-crown:' + b.id, true);
      if (cm){
        cm.userData.buildingId = b.id;
        mesh.add(cm);
      }
    }
    b.lod1 = mesh;
    b.lod1Built = true;
    b.triangleCount += bucket.idx.length / 3;
    return mesh;
  }

  /* =========================================================
     6. 立面细节：窗格 / 底商 / 雨棚 / 阳台 / 空调 / 招牌
     ========================================================= */

  function atlasQuad(bucket, cx, cy, cz, nx, nz, w, h, uv){
    facadeQuad(bucket, cx, cy, cz, nx, nz, w, h, null, 0xffffff, 1, uv.u0, uv.v0, uv.u1, uv.v1);
  }

  function isCoolBuilding(b){
    if (b.isHotel) return false;
    if (b.kind === 'office' || b.kind === 'tower') return (b.seed & 3) === 0;
    if (b.districtKind === 'downtown') return (b.seed & 1) === 0;
    return false;
  }

  function windowUVFor(b, cell){
    return state.win.uv(cell);
  }

  function addOneWindow(b, bucket, cx, cy, cz, nx, nz, w, h, cell, tintHex, tintK){
    const uv = windowUVFor(b, cell);
    facadeQuad(bucket, cx, cy, cz, nx, nz, w, h, null, tintHex, tintK, uv.u0, uv.v0, uv.u1, uv.v1);
    b.windowCount++;
    return bucket;
  }

  // 阳台和落地窗取同一开间。东西向立面也按边方向量距，退台后重新排布。
  function hasBalcony(b, floor, bay, bays){
    if (floor < 1 || b.cat !== 'residential') return false;
    if (b.kind === 'house') return floor === 1 && bay === Math.floor(bays / 2);
    return bay % 3 === 1 || (bays < 2 && bay === 0);
  }

  function addFacadeWindows(b, bucket, wallBucket, tier, rng){
    const glass = b.style.facade === 'glass', metal = b.style.facade === 'metal';
    const ribbon = b.style.window === 'ribbon', grid = b.style.window === 'grid';
    const cool = isCoolBuilding(b), industrial = b.front.dock;
    const winH = industrial ? 0.94 : ribbon ? (glass ? 2.18 : 1.86) : grid ? 1.78 : 1.5;
    // 工业高侧窗保留整面工作墙，住宅窗台离本层地板约 0.9 m。
    const sill = industrial ? 1.85 : ribbon ? 0.58 : grid ? 0.81 : 0.94;
    for (const e of edgeList(tier.poly)){
      if (e.len < 1.6) continue;
      const entry = Math.abs(e.nx - b.entranceEdge.nx) < 0.01 && Math.abs(e.nz - b.entranceEdge.nz) < 0.01;
      const front = entry && tier.floor0 === 0;
      const ownGlazing = front && (b.front.shop || b.front.lobby || industrial);
      const first = ownGlazing ? b.lobbyH : tier.floor0;
      const bays = windowBays(b, e.len), step = (e.len - 0.36) / bays;
      const winW = ribbon ? step - 0.09 : grid ? Math.min(step * 0.74, 1.74) : Math.min(step * 0.61, 1.58);
      const x = u => e.x0 + e.dx * (u / e.len), z = u => e.z0 + e.dz * (u / e.len);
      const detail = (u, y, d, w, h, col, k) => facadeQuad(wallBucket,
        x(u) + e.nx * d, y, z(u) + e.nz * d, e.nx, e.nz, w, h, null, col, k);

      // 带侧壁的竖梃。比完整盒体少一个背面和两个小端盖，玻璃幕墙贯通整段退台。
      const mullion=(u,y,width,height,depth,col,k)=>{
        detail(u,y,depth,width,height,col,k);
        const span=depth;
        for(const s of [-1,1]){
          const t=u+s*width*.5;
          facadeQuad(wallBucket,x(t)+e.nx*span*.5,y,z(t)+e.nz*span*.5,
            s*e.dx/e.len,s*e.dz/e.len,span,height,null,col,k*.73);
        }
      };
      // 壁柱在入口层起于楣梁上方。
      const bottom = front ? (ownGlazing ? first * FLOOR_H : 3.1) : tier.y0;
      const ribs = metal ? Math.min(26, Math.round(e.len / 0.84)) : bays;
      if (tier.y1 - bottom > 0.18){
        const increment = metal || glass || grid || ribbon ? 1 : 2;
        for (let i = 0; i <= ribs; i += increment){
          const u = 0.18 + (e.len - 0.36) * i / ribs;
          const mid=(bottom+tier.y1)*.5,height=tier.y1-bottom-.08;
          if(glass || ribbon)mullion(u,mid,.071,height,.146,b.style.trim,.64);
          else detail(u,mid,.04,metal?.042:increment===2?.16:.068,height,
            metal?b.style.accent:b.style.trim,.48);
        }
      }
      const darkTrim = shade(b.style.base, 0.54);
      for (let f = first; f < tier.floor1; f++){
        const y = f * FLOOR_H;
        if (f > 0){
          detail(e.len / 2, y + 0.06, 0.035, e.len - 0.16, glass ? 0.34 : 0.075,
            glass ? darkTrim : b.style.trim, glass ? 0.88 : 0.46);
          if (glass || f % 5 === 0)
            detail(e.len / 2, y + 0.26, 0.042, e.len - 0.12, 0.054, b.style.accent, 0.58);
        }
        const litFlags = Array.from({length:bays}, () => rng() < b.litRatio);
        if (bays > 1 && litFlags.every(v => v === litFlags[0]))
          litFlags[Math.floor(rng() * bays)] = !litFlags[0];
        for (let i = 0; i < bays; i++){
          const u = 0.18 + step * (i + 0.5);
          // 住宅门牌和信箱、公共建筑门柱各自留实墙，避免窗框穿门。
          if (front && f === 0 && Math.abs(u - b.front.left) < (b.front.civic ? 2.06 : 1.76) + winW / 2) continue;
          const balcony = entry && hasBalcony(b, f, i, bays);
          const h = balcony ? 2.28 : winH, w = balcony ? Math.min(1.68, step - 0.3) : winW;
          const wy = y + (balcony ? 0.13 : sill) + h * 0.5;
          const lit = litFlags[i], useCool = cool && rng() < 0.55;
          const cells = lit ? (useCool ? (ribbon ? WIN_RIBBON_LIT : WIN_LIT_COOL) : WIN_LIT_WARM) :
            (ribbon ? WIN_RIBBON_DARK : WIN_DARK);
          const tint = lit ? (useCool ? 0xe8f6ff : 0xffe8c8) : (glass ? 0x9fb4c4 : 0xb0b6b2);
          const k = lit ? 0.96 + rng() * 0.06 : 0.55 + rng() * 0.18;

          // 同一扇窗只取一张完整内景贴图，由外侧竖梃分扇。上层不重复做细小压条。
          if (!ribbon && !glass) detail(u, wy, 0.037, w + 0.19, h + 0.17, darkTrim, 0.76);
          const start = bucket.n;
          addOneWindow(b, bucket, x(u) + e.nx * 0.048, wy, z(u) + e.nz * 0.048,
            e.nx, e.nz, w, h, pick(rng, cells), tint, k);
          if (lit){
            b.litWindowCount++;
            if (!b.flickers.length && b.floorCount > 1 && rng() < 0.045){
              b.flickers.push({
                start, base:col3(tint, k), phase:rng() * TAU, speed:0.7 + rng() * 1.6,
                on:true, timer:0.2 + rng() * 1.2,
                rng:rngFor((b.seed ^ (i * 977 + f * 131)) >>> 0), mesh:null, attr:null
              });
            }
          }
          if (ribbon && !balcony) continue;
          detail(u, wy, 0.062, 0.05, h, b.style.trim, 0.55);
          if (grid && !balcony && f < 9) detail(u, wy + h * 0.19, 0.064, w, 0.05, b.style.trim, 0.58);
          if (glass || balcony) continue;
          if (f < 3){
            if(f<2 && !industrial){
              // 街面两层的窗框内侧有进深，窗玻璃和暗色密封边留在外口后方。
              for(const s of [-1,1])mullion(u+s*(w*.5+.034),wy,.068,h+.073,.119,b.style.trim,.78);
              detail(u,wy+h*.5+.027,.119,w+.136,.055,b.style.trim,.83);
            }
            boxC(wallBucket, x(u) + e.nx * 0.095, wy - h * 0.5 - 0.058, z(u) + e.nz * 0.095,
              w + 0.22, 0.095, 0.205, b.style.trim, 0.82, e.rot);
          } else {
            detail(u, wy - h * 0.5 - 0.058, 0.06, w + 0.22, 0.095, b.style.trim, 0.8);
          }
        }
      }
    }
  }

  /* 雨棚：斜面 + 前檐 + 底面，合并进 wall bucket */
  function addAwning(bucket, cx, cy, cz, nx, nz, w, projection, hex, k){
    const rx = nz, rz = -nx;
    const hw = w * 0.5;
    const bx = cx - nx * 0.02, bz = cz - nz * 0.02;
    const fx = cx + nx * projection, fz = cz + nz * projection;
    const bY = cy + 0.26, fY = cy - 0.04;
    const c = col3(hex, k);
    const slope = 0.3 / (projection + 0.02);
    const nrmY = Math.hypot(slope, 1);
    const nx2 = nx * slope / nrmY, ny2 = 1 / nrmY, nz2 = nz * slope / nrmY;
    /* 顶面：bl, fl, fr, br，法线朝上外 */
    bucket.quad(
      bx - rx * hw, bY, bz - rz * hw,
      fx - rx * hw, fY, fz - rz * hw,
      fx + rx * hw, fY, fz + rz * hw,
      bx + rx * hw, bY, bz + rz * hw,
      0, 0, 1, 1, c[0], c[1], c[2], nx2, ny2, nz2
    );
    /* 前檐 */
    bucket.quad(
      fx - rx * hw, fY, fz - rz * hw,
      fx - rx * hw, fY - 0.2, fz - rz * hw,
      fx + rx * hw, fY - 0.2, fz + rz * hw,
      fx + rx * hw, fY, fz + rz * hw,
      0, 0, 1, 1, c[0] * 0.82, c[1] * 0.82, c[2] * 0.82, nx, 0, nz
    );
    /* 底面 */
    bucket.quad(
      bx - rx * hw, bY - 0.22, bz - rz * hw,
      bx + rx * hw, bY - 0.22, bz + rz * hw,
      fx + rx * hw, fY - 0.22, fz + rz * hw,
      fx - rx * hw, fY - 0.22, fz - rz * hw,
      0, 0, 1, 1, c[0] * 0.45, c[1] * 0.45, c[2] * 0.45, 0, -1, 0
    );
    /* 斜撑（细杆） */
    for (const side of [-1, 1]){
      const sx = bx + side * rx * hw * 0.84, sz = bz + side * rz * hw * 0.84;
      cylBetween(bucket, sx, bY - 0.72, sz, sx + nx * projection * 0.92, fY - 0.18, sz + nz * projection * 0.92,
        0.023, 0x3a3d40, 1, 4);
    }
  }

  function addSignPanel(b, bucket, cx, cy, cz, nx, nz, w, h){
    if (!b.signSlot) return false;
    const s = b.signSlot;
    facadeQuad(bucket, cx, cy, cz, nx, nz, w, h, null, 0xffffff, 1, s.u0, s.v0, s.u1, s.v1);
    b.signCount++;
    return true;
  }

  function addSignBoard(b, wallBucket, metalBucket, signBucket, cx, cy, cz, nx, nz, w, h, edgeRot, k){
    if (!b.signSlot) return;
    /* 灯箱背板 + 上下压条 */
    boxC(wallBucket, cx - nx * 0.09, cy, cz - nz * 0.09, w + 0.28, h + 0.16, 0.18,
      0x1b1e22, 1, edgeRot);
    boxC(metalBucket, cx + nx * 0.02, cy + h * 0.5 + 0.06, cz + nz * 0.02, w + 0.36, 0.08, 0.14,
      b.style.accent, 0.85, edgeRot);
    boxC(metalBucket, cx + nx * 0.02, cy - h * 0.5 - 0.06, cz + nz * 0.02, w + 0.36, 0.08, 0.14,
      b.style.accent, 0.7, edgeRot);
    addSignPanel(b, signBucket, cx + nx * 0.07, cy, cz + nz * 0.07, nx, nz, w, h);
  }

  function addSignSlotPanel(bucket, cx, cy, cz, nx, nz, w, h, slot, flipU, tintK){
    if (!slot) return false;
    facadeQuad(bucket, cx, cy, cz, nx, nz, w, h, null, 0xffffff, tintK == null ? 1 : tintK,
      flipU ? slot.u1 : slot.u0, slot.v0, flipU ? slot.u0 : slot.u1, slot.v1);
    return true;
  }

  /* 8 种建筑门型：按街区、功能与建筑 seed 确定性派生，外立面静态门与
     CITYGAME 动态门共用同一规格，远近切换和开关门无跳变。 */
  const DOOR_PALETTES = {
    glass_auto: [
      { frame: 0x29323b, leaf: 0x8fd4e4, accent: 0xc8b07a, glass: 0x8fd4e4, lamp: 0xffc478 },
      { frame: 0x62707b, leaf: 0x9ad9ea, accent: 0xd4dde3, glass: 0x9ad9ea, lamp: 0xd9f2ff },
      { frame: 0x7b6a4a, leaf: 0x9ed8d2, accent: 0xdfc082, glass: 0x9ed8d2, lamp: 0xffd592 },
      { frame: 0x263b4b, leaf: 0x84cde0, accent: 0xc4ccd2, glass: 0x84cde0, lamp: 0xc8ecff }
    ],
    hotel_brass: [
      { frame: 0xb89652, leaf: 0x4a2b20, accent: 0xd7b76e, glass: 0xf4dca8, lamp: 0xffd280 },
      { frame: 0xc4a664, leaf: 0x3a2923, accent: 0xe2c784, glass: 0xf0d69e, lamp: 0xffd98e },
      { frame: 0xb79654, leaf: 0x1f3e38, accent: 0xd8ba70, glass: 0xe8d9aa, lamp: 0xffd284 },
      { frame: 0xc09b58, leaf: 0x54252a, accent: 0xdfbe72, glass: 0xf5daa6, lamp: 0xffcf7e }
    ],
    wood_home: [
      { frame: 0x4d3423, leaf: 0x8b5a34, accent: 0xc9a864, glass: 0xf4d79e, lamp: 0xffcc7a },
      { frame: 0x422b1e, leaf: 0x784329, accent: 0xc6a35e, glass: 0xf2d198, lamp: 0xffc974 },
      { frame: 0x35473e, leaf: 0x4b7362, accent: 0xd0b87a, glass: 0xebe0bc, lamp: 0xffd996 },
      { frame: 0x364752, leaf: 0x4f6e80, accent: 0xc9b478, glass: 0xdfeaf0, lamp: 0xffd792 },
      { frame: 0x4d2a25, leaf: 0x8c4437, accent: 0xd2b36e, glass: 0xf4d59c, lamp: 0xffca78 },
      { frame: 0x473324, leaf: 0x9c825e, accent: 0xbf9f5c, glass: 0xf0ddb4, lamp: 0xffd488 }
    ],
    apt_security: [
      { frame: 0x2c343b, leaf: 0x404c55, accent: 0xc4ccd2, glass: 0x8cc2d4, lamp: 0xffe0a8 },
      { frame: 0x223c3b, leaf: 0x315654, accent: 0xc8d0cc, glass: 0x90cbd4, lamp: 0xffe2b0 },
      { frame: 0x3c322b, leaf: 0x56473d, accent: 0xcab384, glass: 0x9dc4cc, lamp: 0xffd998 },
      { frame: 0x34404a, leaf: 0x4a5966, accent: 0xd0d6db, glass: 0x94c9dc, lamp: 0xe6f2ff }
    ],
    qilou_lattice: [
      { frame: 0x3d2417, leaf: 0x623a23, accent: 0xcfa75e, glass: 0xf2d49a, lamp: 0xffc970 },
      { frame: 0x4b1f1b, leaf: 0x7c3129, accent: 0xd8b164, glass: 0xf6daa2, lamp: 0xffc46b },
      { frame: 0x20413f, leaf: 0x2f5e5a, accent: 0xcfb26e, glass: 0xeed8a8, lamp: 0xffd280 },
      { frame: 0x462b1a, leaf: 0x70462a, accent: 0xcda45b, glass: 0xf2d59c, lamp: 0xffcb74 }
    ],
    cafe_french: [
      { frame: 0x1e3242, leaf: 0x2b485e, accent: 0xd2b16b, glass: 0x9fd0de, lamp: 0xffd388 },
      { frame: 0x1e3f32, leaf: 0x2d5c49, accent: 0xd4b672, glass: 0xa4d4d0, lamp: 0xffd890 },
      { frame: 0x5c2c21, leaf: 0x914836, accent: 0xd8b874, glass: 0xebd4aa, lamp: 0xffcc7c },
      { frame: 0x6b6151, leaf: 0xb9ac94, accent: 0x423830, glass: 0xa6cfd9, lamp: 0xffd994 },
      { frame: 0x5b441d, leaf: 0x8e6a2e, accent: 0xe2c886, glass: 0xebd7aa, lamp: 0xffd482 },
      { frame: 0x2b3944, leaf: 0x425666, accent: 0xd0b476, glass: 0x9bcad9, lamp: 0xffd690 }
    ],
    shutter_roll: [
      { frame: 0x3b4248, leaf: 0x748089, accent: 0x2a3036, glass: 0x5a646c, lamp: 0xffbe62 },
      { frame: 0x33424c, leaf: 0x5a7280, accent: 0x243038, glass: 0x4a5e6a, lamp: 0xffc86e },
      { frame: 0x384640, leaf: 0x5d746c, accent: 0x283430, glass: 0x4c5e58, lamp: 0xffc468 },
      { frame: 0x4c453a, leaf: 0x857a66, accent: 0x363028, glass: 0x6b6252, lamp: 0xffcb74 }
    ],
    industrial_steel: [
      { frame: 0x2c3338, leaf: 0x4b5c4b, accent: 0xd8b03c, glass: 0x7e9ca6, lamp: 0xffb347 },
      { frame: 0x2a3036, leaf: 0x414d56, accent: 0xd8b03c, glass: 0x7a96a2, lamp: 0xffb84d },
      { frame: 0x3b2621, leaf: 0x7c3e32, accent: 0xdab442, glass: 0x889da6, lamp: 0xffb044 },
      { frame: 0x253542, leaf: 0x39556c, accent: 0xd8b440, glass: 0x82a2b2, lamp: 0xffbc54 }
    ]
  };
  const DOOR_MODES = {
    glass_auto: 'slide',
    hotel_brass: 'swing2',
    wood_home: 'swing1',
    apt_security: 'swing1',
    qilou_lattice: 'slide',
    cafe_french: 'swing2',
    shutter_roll: 'roller',
    industrial_steel: 'swing1'
  };
  const DOOR_CACHE = new WeakMap();
  function doorSpec(b){
    if (b && typeof b === 'object'){
      const cached = DOOR_CACHE.get(b);
      if (cached) return cached;
    }
    const raw = b?.raw || b || {};
    const id = String(b?.id || raw.id || b?.name || raw.name || 'bld');
    const h = hashStr(id + ':door');
    const kind = String(b?.kind || raw.kind || '').toLowerCase();
    const use = String(b?.use || raw.use || '').toLowerCase();
    const district = String(b?.district || raw.district || '').toLowerCase();
    const complex = !!(b?.complex || raw.complex);
    const market = !!(b?.marketShop || raw.marketShop);
    const infill = !!(b?.infill || raw.infill);
    const isHotel = !!(b?.isHotel || kind === 'hotel' || use === 'hotel' || use === 'hospitality');
    const landmark = !!(b?.landmark || raw.landmark);

    let style = 'glass_auto';
    if (complex || kind === 'mall' || kind === 'hospital'){
      style = 'glass_auto';
    } else if (kind === 'factory' || use === 'logistics' || use === 'yard' || use === 'silo'){
      style = 'industrial_steel';
    } else if (kind === 'warehouse' || kind === 'parking' || use === 'annex' || use === 'port'){
      style = (kind === 'warehouse' && !infill && (h % 3 === 0)) ? 'industrial_steel' : 'shutter_roll';
    } else if (isHotel || use === 'cinema' || use === 'museum' || use === 'library' ||
               (landmark && (use === 'civic' || (h % 2 === 0)))){
      style = 'hotel_brass';
    } else if (kind === 'tower' || kind === 'office'){
      style = 'glass_auto';
    } else if (kind === 'apartment' || kind === 'school' || use === 'clinic' || (kind === 'civic' && !landmark)){
      style = 'apt_security';
    } else if (market){
      style = (h % 4 === 0) ? 'cafe_french' : 'qilou_lattice';
    } else if (district === 'oldtown'){
      style = (kind === 'shop' || (h % 4 === 0)) ? 'qilou_lattice' : 'wood_home';
    } else if (kind === 'house' || use === 'terrace'){
      style = (district === 'commercial' && infill && (h % 3 === 0)) ? 'qilou_lattice' :
              (district === 'residential-mid' && !infill && (h % 4 === 0)) ? 'apt_security' : 'wood_home';
    } else if (kind === 'shop' || use === 'restaurant' || use === 'retail' || use === 'shopfront'){
      if (district === 'industrial') style = 'shutter_roll';
      else if ((district === 'commercial' || district === 'waterfront') && infill && (h % 10) < 3) style = 'shutter_roll';
      else if ((district === 'commercial' || district === 'cape-village' || district === 'waterfront') &&
               (use === 'restaurant' || (h % 2 === 0))) style = 'qilou_lattice';
      else if ((district === 'downtown' || district === 'sail-city') && use !== 'restaurant' && (h % 3 === 0)) style = 'glass_auto';
      else style = 'cafe_french';
    }

    const list = DOOR_PALETTES[style];
    const pal = list[(h >>> 4) % list.length];
    const spec = {
      style,
      mode: DOOR_MODES[style],
      frame: pal.frame,
      leaf: pal.leaf,
      accent: pal.accent,
      glass: pal.glass,
      lamp: pal.lamp,
      seed: h
    };
    if (complex) {
      spec.frame = 0x7b6a4a;
      spec.accent = 0xdfc082;
    }
    if (b && typeof b === 'object') DOOR_CACHE.set(b, spec);
    return spec;
  }

  // 真实门由 CITYGAME 管理。远看时这里按同一门型补全静态门扇，靠近时
  // CITYBREACH 裁掉中央洞口内的门扇与把手；固定侧柱与 2.4 m 门楣留在洞口以外。
  function addEntry(b, W, M, WIN, N, S, e){
    const {x, z, width, canopy, projection, signW, signH, house, lobby, civic} = b.front;
    const px = (u, d) => x + e.dx * u / e.len + e.nx * d;
    const pz = (u, d) => z + e.dz * u / e.len + e.nz * d;
    const doorH = 2.36;
    const ds = doorSpec(b);
    const frame = ds.frame;
    facadeQuad(W, px(0, 0.022), 1.19, pz(0, 0.022), e.nx, e.nz, 1.84, 2.38, null, 0x19252a, 1);

    if (ds.style === 'shutter_roll'){
      // 卷帘门：顶部金属卷盒留在洞口上方，门洞内排满横向瓦楞金属条与底梁。
      boxC(M, px(0, 0.11), 2.47, pz(0, 0.11), 1.88, 0.24, 0.24, shade(ds.frame, 0.92), 1, e.rot);
      boxC(N, px(0.76, 0.235), 2.47, pz(0.76, 0.235), 0.08, 0.05, 0.03, ds.lamp, 1, e.rot);
      facadeQuad(M, px(0, 0.042), 1.17, pz(0, 0.042), e.nx, e.nz, 1.48, 2.26, null, ds.leaf, 0.95);
      for (let sy = 0.16; sy < 2.24; sy += 0.15){
        facadeQuad(M, px(0, 0.056), sy, pz(0, 0.056), e.nx, e.nz, 1.44, 0.032, null,
          shade(ds.leaf, sy % 0.3 < 0.15 ? 0.72 : 1.12), 1);
      }
      boxC(M, px(0, 0.068), 0.09, pz(0, 0.068), 1.46, 0.11, 0.07, ds.accent, 1, e.rot);
      boxC(M, px(0, 0.082), 0.78, pz(0, 0.082), 0.16, 0.06, 0.04, 0xc8ccd0, 1, e.rot);
    } else if (ds.style === 'industrial_steel'){
      // 工业防火铁门：深色钢板 + 高位视窗 + 底部黄黑警示条 + 横推逃生杆。
      facadeQuad(M, px(0, 0.044), 1.18, pz(0, 0.044), e.nx, e.nz, 1.38, 2.28, null, ds.leaf, 1);
      facadeQuad(M, px(0, 0.054), 1.72, pz(0, 0.054), e.nx, e.nz, 0.44, 0.40, null, ds.frame, 1);
      facadeQuad(WIN, px(0, 0.060), 1.72, pz(0, 0.060), e.nx, e.nz, 0.34, 0.30, null, ds.glass, 0.9,
        0.02, 0.02, 0.12, 0.12);
      facadeQuad(M, px(0, 0.056), 0.24, pz(0, 0.056), e.nx, e.nz, 1.28, 0.14, null, ds.accent, 1);
      for (let k = -2; k <= 2; k++){
        facadeQuad(M, px(k * 0.22, 0.060), 0.24, pz(k * 0.22, 0.060), e.nx, e.nz, 0.09, 0.14, null, 0x1e2226, 1);
      }
      boxC(M, px(0, 0.056), 1.04, pz(0, 0.056), 0.92, 0.055, 0.038, 0xcad2d8, 1, e.rot);
      boxC(N, px(0, 0.10), 2.46, pz(0, 0.10), 0.32, 0.09, 0.10, ds.lamp, 1, e.rot);
    } else if (ds.style === 'wood_home'){
      // 民居木门：实木门板 + 上下嵌线框 + 暖色小亮窗 + 黄铜球形把手。
      facadeQuad(W, px(0, 0.042), 1.18, pz(0, 0.042), e.nx, e.nz, 1.38, 2.28, null, ds.leaf, 1);
      facadeQuad(W, px(0, 0.052), 0.56, pz(0, 0.052), e.nx, e.nz, 0.86, 0.72, null, shade(ds.leaf, 0.80), 1);
      facadeQuad(W, px(0, 0.052), 1.62, pz(0, 0.052), e.nx, e.nz, 0.86, 0.76, null, shade(ds.leaf, 0.84), 1);
      facadeQuad(N, px(0, 0.058), 1.72, pz(0, 0.058), e.nx, e.nz, 0.50, 0.42, null, ds.glass, 0.82);
      facadeQuad(W, px(0, 0.063), 1.72, pz(0, 0.063), e.nx, e.nz, 0.50, 0.036, null, ds.frame, 1);
      facadeQuad(W, px(0, 0.063), 1.72, pz(0, 0.063), e.nx, e.nz, 0.036, 0.42, null, ds.frame, 1);
      boxC(M, px(-0.42, 0.056), 1.02, pz(-0.42, 0.056), 0.08, 0.08, 0.038, ds.accent, 1, e.rot);
      boxC(N, px(0, 0.10), 2.46, pz(0, 0.10), 0.28, 0.12, 0.10, ds.lamp, 1, e.rot);
    } else if (ds.style === 'apt_security'){
      // 公寓/校园单元防盗门：宽钢框 + 竖向观察玻璃 + 门禁键盘 + 不锈钢推杆。
      facadeQuad(M, px(0, 0.042), 1.18, pz(0, 0.042), e.nx, e.nz, 1.48, 2.30, null, ds.leaf, 1);
      facadeQuad(WIN, px(0.06, 0.052), 1.32, pz(0.06, 0.052), e.nx, e.nz, 0.54, 1.52, null, ds.glass, 0.88,
        0.02, 0.02, 0.12, 0.22);
      facadeQuad(M, px(0, 0.055), 0.18, pz(0, 0.055), e.nx, e.nz, 1.38, 0.24, null, ds.accent, 0.9);
      boxC(M, px(-0.36, 0.056), 1.08, pz(-0.36, 0.056), 0.04, 0.56, 0.038, ds.accent, 1, e.rot);
      boxC(M, px(-0.84, 0.095), 1.24, pz(-0.84, 0.095), 0.12, 0.22, 0.045, 0x20262b, 1, e.rot);
      boxC(N, px(-0.84, 0.122), 1.30, pz(-0.84, 0.122), 0.04, 0.03, 0.02, 0x7ef5b4, 1, e.rot);
    } else if (ds.style === 'qilou_lattice'){
      // 骑楼/老街木格栅推拉门：暖色透光格栅 + 下部雕木裙板 + 传统花格横楣。
      facadeQuad(W, px(0, 0.040), 1.18, pz(0, 0.040), e.nx, e.nz, 1.52, 2.30, null, ds.leaf, 1);
      facadeQuad(N, px(0, 0.048), 1.54, pz(0, 0.048), e.nx, e.nz, 1.32, 1.36, null, ds.glass, 0.72);
      for (const u of [-0.66, -0.34, 0, 0.34, 0.66]){
        facadeQuad(W, px(u, 0.056), 1.54, pz(u, 0.056), e.nx, e.nz, 0.042, 1.38, null, ds.frame, 1);
      }
      for (const y of [0.88, 1.22, 1.56, 1.90, 2.22]){
        facadeQuad(W, px(0, 0.056), y, pz(0, 0.056), e.nx, e.nz, 1.44, 0.042, null, ds.frame, 1);
      }
      facadeQuad(W, px(0, 0.052), 0.44, pz(0, 0.052), e.nx, e.nz, 1.36, 0.72, null, shade(ds.leaf, 0.85), 1);
      for (const s of [-1, 1]){
        boxC(M, px(s * 0.10, 0.075), 1.06, pz(s * 0.10, 0.075), 0.055, 0.24, 0.05, ds.accent, 1, e.rot);
      }
    } else if (ds.style === 'hotel_brass'){
      // 酒店/地标黄铜红木对开门：亮铜框 + 格窗玻璃 + 底部踢脚铜板 + 门头暖灯。
      const uv = state.win.uv(58);
      facadeQuad(WIN, px(0, 0.036), 1.34, pz(0, 0.036), e.nx, e.nz, 1.50, 1.88, null, ds.glass, 0.88,
        uv.u0, uv.v0, uv.u1, uv.v1);
      facadeQuad(W, px(0, 0.046), 0.34, pz(0, 0.046), e.nx, e.nz, 1.52, 0.62, null, ds.leaf, 1);
      facadeQuad(M, px(0, 0.054), 0.10, pz(0, 0.054), e.nx, e.nz, 1.48, 0.14, null, ds.accent, 1);
      for (const s of [-1, 1]){
        facadeQuad(M, px(s * 0.54, 0.054), 1.18, pz(s * 0.54, 0.054), e.nx, e.nz, 0.08, doorH, null, ds.frame, 1);
        boxC(M, px(s * 0.10, 0.082), 1.08, pz(s * 0.10, 0.082), 0.042, 0.62, 0.065, ds.accent, 1, e.rot);
      }
      facadeQuad(M, px(0, 0.054), 1.18, pz(0, 0.054), e.nx, e.nz, 0.055, doorH, null, ds.frame, 1);
      for (const y of [0.66, 1.32, 1.92]){
        facadeQuad(M, px(0, 0.054), y, pz(0, 0.054), e.nx, e.nz, 1.50, 0.045, null, ds.frame, 1);
      }
    } else if (ds.style === 'cafe_french'){
      // 街铺/餐馆法式对开木玻门：彩漆门框 + 分格玻璃 + 下裙木板 + 铜拉手。
      const uv = state.win.uv(40);
      facadeQuad(WIN, px(0, 0.036), 1.44, pz(0, 0.036), e.nx, e.nz, 1.48, 1.66, null, ds.glass, 0.88,
        uv.u0, uv.v0, uv.u1, uv.v1);
      facadeQuad(W, px(0, 0.046), 0.38, pz(0, 0.046), e.nx, e.nz, 1.52, 0.70, null, ds.leaf, 1);
      for (const s of [-1, 1]){
        facadeQuad(W, px(s * 0.54, 0.052), 1.18, pz(s * 0.54, 0.052), e.nx, e.nz, 0.08, doorH, null, ds.leaf, 1);
        boxC(M, px(s * 0.10, 0.078), 1.06, pz(s * 0.10, 0.078), 0.036, 0.44, 0.055, ds.accent, 1, e.rot);
      }
      facadeQuad(W, px(0, 0.052), 1.18, pz(0, 0.052), e.nx, e.nz, 0.05, doorH, null, ds.frame, 1);
      for (const y of [0.74, 1.38, 1.98]){
        facadeQuad(W, px(0, 0.052), y, pz(0, 0.052), e.nx, e.nz, 1.48, 0.04, null, ds.leaf, 1);
      }
    } else {
      // 现代自动玻璃滑门：细金属框 + 宽玻璃门扇 + 防撞腰带 + 感应横梁。
      const uv = state.win.uv(house ? 32 : b.isHotel ? 58 : 40);
      facadeQuad(WIN, px(0, 0.033), 1.2, pz(0, 0.033), e.nx, e.nz, 1.6, 2.28, null,
        b.style.lit, 0.82, uv.u0, uv.v0, uv.u1, uv.v1);
      facadeQuad(M, px(0, 0.046), 1.16, pz(0, 0.046), e.nx, e.nz, 1.54, 0.075, null, 0xdbe6ec, 0.85);
      for (const s of [-1, 1]){
        facadeQuad(M, px(s * 0.53, 0.05), 1.18, pz(s * 0.53, 0.05), e.nx, e.nz, 0.065, doorH, null, frame, 1);
        boxC(M, px(s * 0.09, 0.075), 1.1, pz(s * 0.09, 0.075), 0.034, 0.52, 0.055, ds.accent, 1, e.rot);
      }
      facadeQuad(M, px(0, 0.049), 1.18, pz(0, 0.049), e.nx, e.nz, 0.045, doorH, null, frame, 1);
    }

    for (const s of [-1, 1]){
      boxC(M, px(s * 0.951, 0.087), 1.2, pz(s * 0.951, 0.087), 0.066, 2.4, 0.19, frame, 1, e.rot);
    }
    // 门前步道顶高 .137。门垫与收边齐平，保留中央整条通道。
    const level = b.raw.path ? 0.137 : 0;
    boxC(M, px(0, 0.47), level + 0.009, pz(0, 0.47), 1.36, 0.018, 0.66, 0x393932, 1, e.rot);
    boxC(M, px(0, 0.17), level + 0.022, pz(0, 0.17), 1.42, 0.01, 0.06, b.style.trim, 0.66, e.rot);

    // 雨棚挂在首层楣梁上；双层大堂只抬高到第二层起点，挑出长度按门前净距控制。
    boxC(M, px(0, projection * 0.5), canopy, pz(0, projection * 0.5),
      width, 0.13, projection, b.style.trim, 0.82, e.rot);
    // 门廊以挑梁和金属封边承托，下方留出原有的滑门净高。
    if(width>1.2){
      const frameColor=shade(b.style.trim,.56);
      for(const side of [-1,1]){
        const u=side*(width*.5-.079);
        boxC(M,px(u,projection*.51),canopy-.087,pz(u,projection*.51),
          .066,.071,projection*.98,frameColor,1,e.rot);
      }
      boxC(M,px(0,projection),canopy-.031,pz(0,projection),
        width+.037,.157,.046,frameColor,.92,e.rot);
    }
    const lampX=px(0,projection-.12),lampZ=pz(0,projection-.12),length=width-.36;
    boxC(N,lampX,canopy-.078,lampZ,length,.025,.065,warmWhite(b.style.signColor,.35),1,e.rot);
    if(length>0)(N.diffusers??=[]).push([lampX,canopy-.11,lampZ,length*Math.cos(e.rot),-length*Math.sin(e.rot),1.12]);
    if (lobby && b.lobbyH === 2){
      for (const s of [-1, 1]){
        const u = s * width * 0.42;
        cylBetween(M, px(u, 0.05), canopy + 1.13, pz(u, 0.05),
          px(u, projection - 0.12), canopy + 0.055, pz(u, projection - 0.12),
          0.029, b.style.trim, 0.82, 5);
      }
    }
    if (civic){
      for (const s of [-1, 1]){
        boxC(W, px(s * 1.79, 0.145), 1.25, pz(s * 1.79, 0.145), 0.34, 2.5, 0.36, b.style.trim, 0.78, e.rot);
        boxC(N, px(s * 1.79, 0.34), 2.08, pz(s * 1.79, 0.34), 0.13, 0.36, 0.06, b.style.lit, 1, e.rot);
      }
    }
    const signY = canopy + 0.18 + signH * 0.5;
    if(!house)addSignBoard(b, W, M, S, px(0, 0.16), signY, pz(0, 0.16),
      e.nx, e.nz, signW, signH, e.rot, 1);
    b.streetDetail += 4;
  }

  /* 侧挂竖招：双面发光灯箱，垂直于立面，沿街可见 */
  function addBladeSign(b, W, M, N, S, e, tOffset, yBase, h){
    if (!b.vsignSlot || !b.signSlot || h < 1.25) return false;
    const t = clamp(b.entranceT + tOffset / e.len, 0.36 / e.len, 1 - 0.36 / e.len);
    const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
    const tx = e.dx / e.len, tz = e.dz / e.len;
    const sw = clamp(h * 0.2, 0.36, 0.72);
    const out = sw + 0.08;
    const cx = px + e.nx * (0.12 + out * 0.5);
    const cz = pz + e.nz * (0.12 + out * 0.5);
    const cy = yBase + h * 0.5;
    /* 上下钢支架 */
    for (const yy of [yBase + h - 0.18, yBase + 0.2]){
      boxC(M, px + e.nx * 0.3, yy, pz + e.nz * 0.3, 0.07, 0.07, 0.58, 0x383c40, 1, e.rot);
      cylBetween(M, px + e.nx * 0.08, yy, pz + e.nz * 0.08,
        px + e.nx * 0.12, yy, pz + e.nz * 0.12, 0.035, 0x555a5e, 1, 5);
    }
    boxC(W, cx, cy, cz, 0.08, h + 0.14, sw + 0.12, 0x15181c, 1, e.rot);
    addSignSlotPanel(S, cx + tx * 0.05, cy, cz + tz * 0.05, tx, tz, sw, h, b.vsignSlot, false);
    addSignSlotPanel(S, cx - tx * 0.05, cy, cz - tz * 0.05, -tx, -tz, sw, h, b.vsignSlot, false);
    for (const yy of [yBase + 0.06, yBase + h - 0.06]){
      boxC(N, cx, yy, cz, 0.1, 0.055, sw + 0.04, b.style.signColor, 1, e.rot);
    }
    b.signCount++;
    b.streetDetail = (b.streetDetail || 0) + 1;
    return true;
  }

  function addStorefront(b, W, M, WIN, N, S, rng){
    const e = b.entranceEdge;
    if (!e || e.len < 2) return;
    const a = b.front;
    addEntry(b, W, M, WIN, N, S, e);
    if (a.dock){
      addIndustrialDocks(b, W, M, N, e);
    } else if (a.house){
      addHouseFront(b, W, M, N, S, e);
    } else if (a.shop || a.lobby){
      addGlazedFront(b, W, M, WIN, N, S, e, rng);
    }
  }

  // 两侧橱窗从门框向墙角分别排，避免用半栋楼的固定宽度挤出重复窗。
  // 双层大堂分别采样上下玻璃，消除把货架、人物拉伸到六米高的现象。
  function addGlazedFront(b, W, M, WIN, N, S, e, rng){
    const a = b.front, shop = a.shop;
    const cells = shop ? WIN_SHOP : b.isHotel ? WIN_LOBBY_WARM : WIN_LOBBY_COOL;
    const px = (u, d) => a.x + e.dx * u / e.len + e.nx * d;
    const pz = (u, d) => a.z + e.dz * u / e.len + e.nz * d;
    const two = b.lobbyH === 2;
    const h = two ? 2.73 : 2.14, base = shop ? 0.32 : 0.23, mid = base + h * 0.5;
    const historic = ['commercial', 'cape-village', 'waterfront', 'sail-quay'].includes(b.district);
    const fabric = shop && (historic || b.use === 'restaurant' || b.use === 'market');
    const bladeSide = a.left >= a.right ? -1 : 1;
    const blade = b.vsignSlot && (shop || b.isHotel);
    for (const side of [-1, 1]){
      const end = (side < 0 ? a.left : a.right) - 0.35;
      const start = 1.09, span = end - start;
      if (span < 0.62) continue;
      const n = Math.max(1, Math.round(span / (shop ? 2.18 : 1.67)));
      const step = span / n, w = step - 0.095, center = side * (start + span / 2);
      facadeQuad(W, px(center, 0.04), mid, pz(center, 0.04), e.nx, e.nz,
        span + 0.12, h + 0.15, null, 0x162429, 1);
      for (let i = 0; i < n; i++){
        const u = side * (start + (i + 0.5) * step), post = u + side * step * 0.5;
        const uv = state.win.uv(pick(rng, cells));
        facadeQuad(WIN, px(u, 0.063), mid, pz(u, 0.063), e.nx, e.nz, w, h,
          null, b.style.lit, 0.94, uv.u0, uv.v0, uv.u1, uv.v1);
        if (two){
          const upper = state.win.uv(pick(rng, b.isHotel ? WIN_LIT_WARM : WIN_RIBBON_LIT));
          facadeQuad(WIN, px(u, 0.063), 4.74, pz(u, 0.063), e.nx, e.nz, w, 2.75,
            null, b.style.lit, 0.79, upper.u0, upper.v0, upper.u1, upper.v1);
        }
        const postH = two ? 6.12 - base : h + 0.1;
        boxC(M, px(post, 0.08), base + postH * 0.5, pz(post, 0.08),
          0.078, postH, 0.13, b.style.trim, 0.62, e.rot);
      }
      boxC(M, px(center, 0.105), base - 0.04, pz(center, 0.105),
        span + 0.1, 0.08, 0.22, b.style.trim, 0.68, e.rot);
      // 柜台下方的石材裙边与橱窗顶框，分段留缝落在相同的开间轴线上。
      boxC(W,px(center,.069),base*.5-.027,pz(center,.069),span+.089,base-.064,.154,
        mixHex(b.style.base,0x534d44,.54),.9,e.rot);
      boxC(M,px(center,.088),base+h-.398,pz(center,.088),span,.048,.117,b.style.trim,.73,e.rot);
      for(let i=1;i<n;i++){
        const u=side*(start+i*step);
        facadeQuad(W,px(u,.15),base*.5-.04,pz(u,.15),e.nx,e.nz,.019,base-.08,null,0x25272b,.82);
      }
      // 整段同色帆布，只在门廊及垂直招牌之间设置。分缝依据橱窗的实际跨度。
      const shadeStart = a.width / 2 + 0.13;
      const shadeEnd = end - (blade && side === bladeSide ? 0.55 : 0);
      const clear = shadeEnd - shadeStart;
      if (fabric && clear > 1.05){
        const runs = Math.ceil(clear / 3.7);
        for (let i = 0; i < runs; i++){
          const u = side * (shadeStart + clear * (i + 0.5) / runs);
          addAwning(W, px(u, 0.04), 2.64, pz(u, 0.04), e.nx, e.nz,
            clear / runs - 0.06, Math.min(0.94, a.projection), b.style.accent, 0.9);
        }
      } else {
        const x=px(center,.1),z=pz(center,.1),y=base+h+.05,len=span-.05;
        facadeQuad(N,x,y,z,e.nx,e.nz,len,.038,null,warmWhite(b.style.lit,.28),.88);
        if(len>0)(N.diffusers??=[]).push([x,y-.032,z,e.dx*len/e.len,e.dz*len/e.len,.74]);
      }
    }
    if (two){
      // 跨门的上亮窗，下沿与门框、上沿与大堂横梁对齐。
      const upper = state.win.uv(pick(rng, cells));
      facadeQuad(WIN, px(0, 0.063), 4.81, pz(0, 0.063), e.nx, e.nz,
        2.07, 2.59, null, b.style.lit, 0.86, upper.u0, upper.v0, upper.u1, upper.v1);
      boxC(M, e.mx + e.nx * 0.08, FLOOR_H, e.mz + e.nz * 0.08,
        e.len - 0.26, 0.17, 0.2, b.style.trim, 0.72, e.rot);
    }
    if (blade){
      const u = bladeSide * (Math.max(a.left, a.right) - 0.62);
      addBladeSign(b, W, M, N, S, e, u, 2.56, Math.min(2.76, b.height - 2.78));
    }
    b.streetDetail += 3;
  }

  function addHouseFront(b, W, M, N, S, e){
    const a = b.front;
    const px = (u, d) => a.x + e.dx * u / e.len + e.nx * d;
    const pz = (u, d) => a.z + e.dz * u / e.len + e.nz * d;
    // 信箱、门牌都在固定边框以外，门扇破损后亦不悬在开口中。
    boxC(M, px(-1.37, .06), 1.62, pz(-1.37, .06), .76, .25, .1, 0x231f1c, 1, e.rot);
    addSignPanel(b, S, px(-1.37, .12), 1.62, pz(-1.37, .12), e.nx, e.nz, .73, .21);
    boxC(M, px(1.3, 0.094), 1.13, pz(1.3, 0.094), 0.4, 0.38, 0.18, 0x355044, 1, e.rot);
    boxC(M, px(1.3, 0.19), 1.22, pz(1.3, 0.19), 0.28, 0.036, 0.026, 0x141812, 1, e.rot);
    boxC(N, px(1.3, 0.11), 2.08, pz(1.3, 0.11), 0.16, 0.26, 0.22, b.style.lit, 1, e.rot);
    for (const side of [-1, 1]){
      const length = (side < 0 ? a.left : a.right) - 2.03;
      if (length <= 0.2) continue;
      const mid = side * (1.85 + length * 0.5);
      boxC(W, px(mid, 0.09), 0.36, pz(mid, 0.09),
        length, 0.66, 0.19, mixHex(b.style.base, 0xa48b6d, 0.34), 1, e.rot);
      boxC(M, px(mid, 0.11), 0.72, pz(mid, 0.11),
        length + 0.08, 0.065, 0.24, b.style.trim, 0.82, e.rot);
      if (b.raw.path > 1 && length > 2.1 && (b.seed & 3) !== 0){
        const u = side * 2.53;
        boxC(W, px(u, 0.51), 0.25, pz(u, 0.51), 1.03, 0.46, 0.52, 0x7d6653, 1, e.rot);
        boxC(W, px(u,.51),.486,pz(u,.51),.96,.022,.454,0x362922,1,e.rot);
        const plant=P3.kit.leafyCrown(2).attributes;
        for(let j=-1;j<=1;j++){
          const r=.195+.024*((b.seed+j+4)%3),cx=px(u+j*.298,.505),cz=pz(u+j*.298,.505);
          const c=col3(j===0?0x527246:0x354c37,1);
          const p=plant.position.array,n=plant.normal.array,k=plant.color.array;
          for(let m=0;m<p.length;m+=3){
            W.idx.push(W.n);
            W.vert(cx+r*p[m],.48+r*(.59+p[m+1]),cz+r*p[m+2],
              n[m],n[m+1],n[m+2],0,0,c[0]*k[m],c[1]*k[m+1],c[2]*k[m+2]);
          }
        }
      }
    }
    b.streetDetail += 3;
  }

  /* 工业装卸口：卷帘门 + 装卸月台 + 防撞柱 + 雨棚 + 通风管 + 外墙管道 */
  function addIndustrialDocks(b, W, M, N, e){
    // 人行入口两侧各保留 1.95 m，月台与踏步只在有余量的一侧生成。
    for (const side of [-1, 1]){
      const bayW = (side < 0 ? b.front.left : b.front.right) - 2.65;
      if (bayW < 3.5) continue;
      const tt = b.entranceT + side * (1.95 + bayW * 0.5) / e.len;
      const cx = e.x0 + e.dx * tt, cz = e.z0 + e.dz * tt;
      const doorW = Math.min(4.2, bayW - 0.95);
      const doorH = 2.28, baseY = 0.38;
      /* 门洞 + 卷帘 */
      facadeQuad(W, cx + e.nx * 0.06, doorH * 0.5 + baseY, cz + e.nz * 0.06,
        e.nx, e.nz, doorW + 0.3, doorH + 0.18, null, 0x15181b, 1);
      facadeQuad(M, cx + e.nx * 0.075, doorH * 0.5 + baseY, cz + e.nz * 0.075,
        e.nx, e.nz, doorW, doorH, null, b.style.base, 0.78);
      let slatI = 0;
      for (let y = 0.08; y < doorH; y += 0.27){
        facadeQuad(M, cx + e.nx * 0.105, baseY + y, cz + e.nz * 0.105,
          e.nx, e.nz, doorW - 0.06, 0.042, null, slatI % 2 ? 0x5d676c : 0x323b41, 1);
        slatI++;
      }
      /* 中缝与卷帘把手 */
      boxC(M, cx + e.nx * 0.135, baseY + doorH * 0.5, cz + e.nz * 0.135,
        0.08, doorH, 0.05, 0x242b30, 1, e.rot);
      boxC(M, cx + e.nx * 0.15, baseY + 0.5, cz + e.nz * 0.15,
        doorW * 0.18, 0.07, 0.05, 0x9aa0a0, 1, e.rot);
      /* 门侧导轨 + 卷帘箱 */
      for (const s of [-1, 1]){
        boxC(M, cx + (e.dx / e.len) * s * (doorW * 0.5 + 0.12) + e.nx * 0.1,
          baseY + doorH * 0.5, cz + (e.dz / e.len) * s * (doorW * 0.5 + 0.12) + e.nz * 0.1,
          0.14, doorH + 0.2, 0.16, 0x4a5054, 1, e.rot);
      }
      boxC(M, cx + e.nx * 0.12, baseY + doorH + 0.16, cz + e.nz * 0.12,
        doorW + 0.5, 0.36, 0.3, 0x3d4246, 1, e.rot);
      /* 连续黄黑警示带（8 段） */
      const hzW = (doorW + 0.35) / 8;
      for (let k = 0; k < 8; k++){
        boxC(M, cx + (e.dx / e.len) * (k - 3.5) * hzW + e.nx * 0.26,
          baseY + doorH + 0.18, cz + (e.dz / e.len) * (k - 3.5) * hzW + e.nz * 0.26,
          hzW * 0.96, 0.14, 0.05, k % 2 ? 0x22221f : 0xd8b33a, 1, e.rot);
      }
      /* 装卸月台 */
      boxC(M, cx + e.nx * 0.72, 0.18, cz + e.nz * 0.72,
        doorW + 0.8, 0.36, 1.35, 0x555b5e, 1, e.rot);
      boxC(M, cx + e.nx * 0.72, 0.375, cz + e.nz * 0.72,
        doorW + 0.86, 0.05, 1.4, 0x6a7072, 1, e.rot);
      boxC(N, cx + e.nx * 1.4, 0.2, cz + e.nz * 1.4,
        doorW + 0.7, 0.08, 0.06, 0xd8b33a, 1, e.rot);
      /* 防撞橡胶垫 + 登车踏步 */
      for (const s of [-1, 1]){
        boxC(M, cx + (e.dx / e.len) * s * (doorW * 0.42) + e.nx * 0.46,
          0.52, cz + (e.dz / e.len) * s * (doorW * 0.42) + e.nz * 0.46,
          0.18, 0.3, 0.18, 0x17191b, 1, e.rot);
      }
      for (let st = 0; st < 2; st++){
        const u = side * (doorW * 0.5 + 0.56 + (1 - st) * 0.28);
        boxC(M, cx + (e.dx / e.len) * u + e.nx * 0.9,
          0.068 * (st + 1), cz + (e.dz / e.len) * u + e.nz * 0.9,
          0.286, 0.136 * (st + 1), 0.64, 0x6a6f70, 1, e.rot);
      }
      /* 门头雨棚 + 门灯 */
      boxC(M, cx + e.nx * 0.84, 3.035, cz + e.nz * 0.84,
        doorW + 0.88, 0.14, 1.68, b.style.trim, 0.72, e.rot);
      facadeQuad(N, cx + e.nx * 0.31, 2.71, cz + e.nz * 0.31,
        e.nx, e.nz, 0.9, 0.06, null, 0xffd36a, 0.95);
    }
    /* 外墙通风口 + 工艺管 + 角柱落水管 */
    const others = b.edges.filter(x => x !== e && x.len > 3.5).slice(0, 2);
    for (let oi = 0; oi < others.length; oi++){
      const oe = others[oi];
      for (let v = 0; v < 2; v++){
        const vt = (0.28 + v * 0.4);
        const vx = oe.x0 + oe.dx * vt, vz = oe.z0 + oe.dz * vt;
        facadeQuad(W, vx + oe.nx * 0.06, 1.31, vz + oe.nz * 0.06,
          oe.nx, oe.nz, 0.95, 0.62, null, 0x1a1d20, 1);
        for (let sl = 0; sl < 4; sl++){
          facadeQuad(M, vx + oe.nx * 0.075, 1.12 + sl * 0.13, vz + oe.nz * 0.075,
            oe.nx, oe.nz, 0.82, 0.04, null, b.style.trim, 0.42);
        }
      }
      for (const s of [-1, 1]){
        const t = clamp(0.5 + s * 0.42, 0.06, 0.94);
        const px = oe.x0 + oe.dx * t, pz = oe.z0 + oe.dz * t;
        cylBetween(M, px + oe.nx * 0.24, 0.15, pz + oe.nz * 0.24,
          px + oe.nx * 0.24, Math.min(b.height, 16), pz + oe.nz * 0.24,
          0.1, oi ? 0x8a5a3a : 0x6f7a7e, 1, 6);
        for (let bd = 0; bd < Math.floor(Math.min(b.height, 16) / 3); bd++){
          boxC(M, px + oe.nx * 0.16, 1.2 + bd * 3, pz + oe.nz * 0.16,
            0.08, 0.1, 0.3, 0x3f4548, 1, oe.rot);
        }
      }
      /* 横向工艺管 */
      cylBetween(M, oe.x0 + oe.dx * 0.08 + oe.nx * 0.3, 3.2, oe.z0 + oe.dz * 0.08 + oe.nz * 0.3,
        oe.x0 + oe.dx * 0.92 + oe.nx * 0.3, 3.2, oe.z0 + oe.dz * 0.92 + oe.nz * 0.3,
        0.09, 0x8a5a3a, 1, 6);
    }
    /* 入口立面外露管道：两端落水管 + 门头上方工艺管，街面可见 */
    for (const s of [-1, 1]){
      const t = s > 0 ? 0.985 : 0.015;
      const px = e.x0 + e.dx * t + e.nx * 0.07;
      const pz = e.z0 + e.dz * t + e.nz * 0.07;
      cylBetween(M, px, 0.1, pz, px, Math.min(b.height, 15), pz,
        0.075, 0x7a4e34, 1, 6);
      for (let bd = 0; bd < Math.floor(Math.min(b.height, 15) / 3); bd++){
        boxC(M, e.x0 + e.dx * t + e.nx * 0.04, 1.1 + bd * 3,
          e.z0 + e.dz * t + e.nz * 0.04, 0.08, 0.09, 0.28, 0x3f4548, 1, e.rot);
      }
    }
    if (b.height > 3.6){
      const hy = FLOOR_H + 0.25;
      cylBetween(M, e.x0 + e.dx * 0.03 + e.nx * 0.3, hy,
        e.z0 + e.dz * 0.03 + e.nz * 0.3,
        e.x0 + e.dx * 0.97 + e.nx * 0.3, hy,
        e.z0 + e.dz * 0.97 + e.nz * 0.3, 0.1, 0x9a6a44, 1, 6);
      for (let k = 1; k < 5; k++){
        boxC(M, e.x0 + e.dx * (k / 5) + e.nx * 0.2, hy - 0.18,
          e.z0 + e.dz * (k / 5) + e.nz * 0.2, 0.08, 0.4, 0.08, 0x4f5558, 1, e.rot);
      }
    }
    b.streetDetail = (b.streetDetail || 0) + 8;
  }

  /* 阳台随楼层退台，外机沿侧墙竖向排列。栏板只在前边和两端封闭。 */
  function addResidentialDetails(b, W, M, G, rng){
    const projection = b.kind === 'house' ? 0.92 : 1.12;
    const glass = b.district === 'sail-north' ? 0x91b7c4 : 0x9fb4ae;
    for (const tier of b.tiers){
      const edges = edgeList(tier.poly);
      const e = edgeForDir(edges, b.entrance.dir);
      const bays = windowBays(b, e.len), step = (e.len - 0.36) / bays;
      const tx = e.dx / e.len, tz = e.dz / e.len;
      const width = Math.min(step * 1.22, 2.78);
      for (let f = Math.max(tier.floor0, 1); f < tier.floor1; f++){
        const y = f * FLOOR_H;
        for (let i = 0; i < bays; i++){
          if (!hasBalcony(b, f, i, bays)) continue;
          const u = 0.18 + step * (i + 0.5);
          const w = Math.min(width, 2 * Math.min(u, e.len - u) - 0.15);
          const px = e.x0 + tx * u, pz = e.z0 + tz * u;
          const x = px + e.nx * projection, z = pz + e.nz * projection;
          boxC(W, (px + x) / 2, y + 0.042, (pz + z) / 2, w, 0.15, projection + 0.04, b.style.trim, 0.74, e.rot);
          facadeQuad(G, x, y + 0.64, z, e.nx, e.nz, w - 0.04, 0.96, null, glass, 0.69);
          boxC(M, x, y + 1.15, z, w, 0.06, 0.07, b.style.trim, 0.96, e.rot);
          for (const s of [-1, 1]){
            const dx = tx * s * (w / 2 - 0.03), dz = tz * s * (w / 2 - 0.03);
            const cx = (px + x) / 2 + dx, cz = (pz + z) / 2 + dz;
            boxC(M, x + dx, y + 0.635, z + dz, 0.06, 1.06, 0.06, b.style.trim, 0.78, e.rot);
            facadeQuad(G, cx, y + 0.64, cz, tx * s, tz * s, projection, 0.96, null, glass, 0.66);
            boxC(M, cx, y + 1.15, cz, 0.07, 0.06, projection, b.style.trim, 0.88, e.rot);
          }
        }
        const side = edges[(edges.indexOf(e) + (b.seed % 2 ? 1 : 3)) % edges.length];
        if (side.len < 3 || rng() > 0.84) continue;
        // 放在相邻两层窗台之间，不穿窗、压门楣或越过墙角。
        const ax = side.x0 + side.dx / side.len * 1.14, az = side.z0 + side.dz / side.len * 1.14;
        boxC(M, ax + side.nx * 0.25, y + 0.25, az + side.nz * 0.25,
          0.79, 0.53, 0.41, 0xb6b6ae, 0.88, side.rot);
        facadeQuad(M, ax + side.nx * 0.47, y + 0.25, az + side.nz * 0.47,
          side.nx, side.nz, 0.49, 0.35, null, 0x394744, 0.94);
        if(f<4){
          for(let j=-3;j<=3;j++)facadeQuad(M,ax+side.nx*.482,y+.25+j*.044,az+side.nz*.482,
            side.nx,side.nz,.489,.013,null,0xb4b5af,.85);
          for(const s of [-1,1])boxC(M,ax+side.nx*.236+s*side.nz*.287,y-.038,az+side.nz*.236-s*side.nx*.287,
            .047,.049,.478,0x767570,.96,side.rot);
        }
      }
    }
  }

  function addOfficeStrips(b, N, wallBucket){
    if (!(b.kind === 'office' || b.kind === 'tower' || b.kind === 'hotel')) return;
    const bb = polyBBox(b.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    for (let ti = 0; ti < b.tiers.length; ti++){
      const tier = b.tiers[ti];
      const tbb = polyBBox(tier.poly);
      const tcx = (tbb.x0 + tbb.x1) * 0.5, tcz = (tbb.z0 + tbb.z1) * 0.5;
      /* 每个转角一条细灯带；只在角点放一次，避免两面重复叠亮 */
      for (const p of tier.poly){
        const sx = p[0] < tcx ? -1 : 1;
        const sz = p[1] < tcz ? -1 : 1;
        boxC(N, p[0] + sx * 0.08, (tier.y0 + tier.y1) * 0.5, p[1] + sz * 0.08,
          0.09, tier.y1 - tier.y0 - 0.35, 0.09, shade(b.style.accent, 0.55), 1, 0);
      }
      if (ti === b.tiers.length - 1 && b.height > 20){
        for (const e of edgeList(tier.poly)){
          facadeQuad(N, e.mx + e.nx * 0.11, tier.y1 - 0.9, e.mz + e.nz * 0.11,
            e.nx, e.nz, e.len - 0.2, 0.07, null, shade(b.style.signColor, 0.8), 1);
        }
      }
    }
    /* 酒店腰线灯 */
    if (b.isHotel && b.height > 24){
      for (const e of edgeList(b.tiers[b.tiers.length - 1].poly)){
        facadeQuad(N, e.mx + e.nx * 0.12, b.height - 1.1, e.mz + e.nz * 0.12,
          e.nx, e.nz, e.len - 0.15, 0.1, null, 0xffc46a, 1);
      }
    }
  }

  /* =========================================================
     7. 屋顶：flat / setback / spire / garden / tank / saw
     ========================================================= */

  function roofFree(rects, x0, z0, x1, z1){
    for (let i = 0; i < rects.length; i++){
      const r = rects[i];
      if (!r) continue;
      if (x0 < r.x1 + 0.25 && x1 > r.x0 - 0.25 && z0 < r.z1 + 0.25 && z1 > r.z0 - 0.25) return false;
    }
    return true;
  }

  // 屋顶各类设备共用一个局部占位表，机组的检修面和出管也计算在内。
  function reserveRoof(bb, occupied, x, z, w, d){
    const x0 = x - w / 2, z0 = z - d / 2, x1 = x + w / 2, z1 = z + d / 2;
    if (x0 < bb.x0 + 0.25 || x1 > bb.x1 - 0.25 || z0 < bb.z0 + 0.25 || z1 > bb.z1 - 0.25 ||
        !roofFree(occupied, x0, z0, x1, z1)) return false;
    occupied.push({x0, z0, x1, z1});
    return true;
  }

  /* 空调机组排，底座、风扇格栅、侧面百叶与冷媒管 */
  function addHVAC(R, bb, y, rng, count, avoid){
    count = clamp(count | 0, 1, 8);
    const area = Math.max(1, bb.w * bb.d);
    const s = clamp(Math.sqrt(area / Math.max(3, count)) * 0.34, 0.38, 1.0);
    const roofCol = 0x5a6066;
    const cols = Math.max(1, Math.floor((bb.w - 0.8) / 2.08));
    const rows = Math.max(1, Math.floor((bb.d - 0.8) / 2.14));
    const mx = 0.62, mz = 0.62;
    const cw = Math.max(0.4, (bb.w - mx * 2) / cols);
    const cd = Math.max(0.4, (bb.d - mz * 2) / rows);
    let placed = 0;
    for (let i = 0; i < rows * cols && placed < count; i++){
      const col = i % cols, row = (i / cols) | 0;
      const w = Math.min(cw * 0.78, (0.92 + rng() * 0.72) * s);
      const d = Math.min(cd * 0.78, (0.86 + rng() * 0.62) * s);
      const h = (0.5 + rng() * 0.48) * s + 0.26;
      const x = bb.x0 + mx + cw * (col + 0.5);
      const z = bb.z0 + mz + cd * (row + 0.5) - 0.18;
      if (!reserveRoof(bb, avoid, x, z + 0.18, w + 0.1, d + 0.42)) continue;
      ROOFS3.item(R.site,'fan',x,z,w,d,y+h+.225);
      /* 底座 + 机身 + 顶部风扇罩 */
      boxC(R.metal, x, y + 0.05, z, w * 0.96, 0.12, d * 0.96, 0x353a3e, 1, 0);
      boxC(R.metal, x, y + 0.11 + h * 0.5, z, w, h, d, roofCol, 1, 0);
      boxC(R.metal, x, y + 0.12 + h + 0.04, z, w * 0.82, 0.09, d * 0.82, 0x2c3136, 1, 0);
      const fanR = Math.min(w, d) * 0.27;
      cylY(R.metal, x, y + 0.17 + h, z, fanR, fanR, 0.055, 0x1e2327, 1, 8);
      /* 侧面百叶 */
      facadeQuad(R.metal, x + w * 0.5 + 0.012, y + 0.14 + h * 0.52, z,
        1, 0, d * 0.6, h * 0.46, null, 0x343a3e, 1);
      for (let l = 0; l < 3; l++){
        facadeQuad(R.metal, x + w * 0.5 + 0.02, y + 0.22 + h * 0.32 + l * h * 0.14, z,
          1, 0, d * 0.54, 0.035, null, 0x596166, 0.8);
      }
      /* 冷媒管 + 检修阀 */
      cylBetween(R.metal, x + w * 0.3, y + 0.14, z + d * 0.5,
        x + w * 0.3, y + 0.14, z + d * 0.5 + 0.35, 0.035, 0x8a8f92, 1, 5);
      boxC(R.metal, x - w * 0.36, y + 0.2, z + d * 0.42, 0.09, 0.28, 0.09, 0x777d80, 1, 0);
      R.count = (R.count || 0) + 1;
      placed++;
    }
    return placed;
  }

  /* 天线桅杆 + 横担 + 航空障碍灯（红色呼吸由共享 beacon 材质驱动） */
  function addAntenna(R, cx, y, cz, h, rng, color){
    h = Math.max(2.4, h || 5);
    const seg = 6;
    cylY(R.metal, cx, y, cz, 0.18, 0.055, h, 0x69727a, 1, seg);
    for (let i = 1; i <= 3; i++){
      const yy = y + h * (0.36 + i * 0.16);
      const arm = 1.7 * (1 - i * 0.18);
      boxC(R.metal, cx, yy, cz, arm * 2, 0.055, 0.055, 0x4e565c, 1, 0);
      boxC(R.metal, cx, yy, cz, 0.055, 0.055, arm * 2, 0x4e565c, 1, 0);
      boxC(R.metal, cx - arm, yy, cz, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
      boxC(R.metal, cx + arm, yy, cz, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
      boxC(R.metal, cx, yy, cz - arm, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
      boxC(R.metal, cx, yy, cz + arm, 0.06, 0.22, 0.06, 0x6f767c, 1, 0);
    }
    /* 斜拉支撑 */
    for (const s of [[-1, 0], [1, 0], [0, -1], [0, 1]]){
      cylBetween(R.metal, cx + s[0] * 0.85, y + 0.06, cz + s[1] * 0.85,
        cx, y + h * 0.32, cz, 0.028, 0x596167, 1, 4);
    }
    R.count = (R.count || 0) + 3;
    boxC(R.beacon, cx, y + h + 0.12, cz, 0.18, 0.18, 0.18, color || 0xff3b2f, 1, 0);
    cylY(R.beacon, cx, y + h - 0.02, cz, 0.12, 0.12, 0.08, color || 0xff3b2f, 1, 6);
  }

  function addChimney(R, x, z, baseY, h, r, hex){
    if(R.site)ROOFS3.item(R.site,null,x,z,r*2,r*2,baseY+h);
    cylY(R.wall, x, baseY, z, r, r * 0.82, h, hex || 0x8a8478, 1, 12);
    /* 红白警示环 */
    const bands = Math.max(2, Math.floor(h / 3.2));
    for (let i = 0; i < bands; i++){
      const y = baseY + h * (i + 0.5) / bands;
      cylY(R.wall, x, y, z, r * 1.02, r * 0.99, 0.28, i % 2 ? 0xc8c0b2 : 0x9a3a30, 1, 12);
    }
    cylY(R.metal, x, baseY + h - 0.18, z, r * 1.12, r * 0.95, 0.3, 0x3a3e42, 1, 12);
    boxC(R.beacon, x, baseY + h + 0.12, z, 0.18, 0.18, 0.18, 0xff5a3a, 1, 0);
    R.count = (R.count || 0) + 1;
  }

  function addTank(R, cx, y, cz, r, h, hex, domed){
    if(R.site)ROOFS3.item(R.site,'tank',cx,cz,r*2,r*2,y+h+(domed?r*.55:.18));
    cylY(R.metal, cx, y, cz, r, r, h, hex, 1, 12);
    cylY(R.metal, cx, y + h, cz, r * 1.03, r * 0.92, 0.18, shade(hex, 0.7), 1, 12);
    if (domed) cylY(R.metal, cx, y + h, cz, r * 0.98, 0.02, r * 0.55, shade(hex, 0.9), 1, 10);
    /* 梯子/箍带 */
    for (let i = 1; i < 4; i++){
      cylY(R.metal, cx, y + h * i / 4, cz, r * 1.02, r * 1.02, 0.06, 0x4a5055, 1, 12);
    }
    boxC(R.metal, cx + r + 0.08, y + h * 0.5, cz, 0.08, h * 0.9, 0.08, 0x3a3e42, 1, 0);
    R.count = (R.count || 0) + 1;
  }

  function addSawRoof(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1;
    const alongX = bb.w >= bb.d;
    const span = alongX ? bb.w : bb.d;
    const n = clamp(Math.floor((alongX ? bb.d : bb.w) / 3.2), 2, 8);
    const seg = (alongX ? bb.d : bb.w) / n;
    for (let i = 0; i < n; i++){
      const a = (alongX ? bb.z0 : bb.x0) + i * seg;
      const c = a + seg;
      const high = y + 1.45;
      const low = y + 0.1;
      if (alongX){
        /* 斜面：从低边 a 到高边 c */
        const nx = 0, nz = -0.82, ny = 0.57;
        R.wall.quad(
          bb.x0, low, a, bb.x0, high, c, bb.x1, high, c, bb.x1, low, a,
          0, 0, 1, 1, 0.34, 0.36, 0.36, nx, ny, nz
        );
        /* 北向采光玻璃 */
        R.glass.quad(
          bb.x0, low, c, bb.x1, low, c, bb.x1, high, c, bb.x0, high, c,
          0, 0, 1, 1, 0.36, 0.55, 0.62, 0, 0, 1
        );
        boxC(R.metal, (bb.x0 + bb.x1) * 0.5, high, c, bb.w, 0.12, 0.18, 0x4a5054, 1, 0);
      } else {
        const nx = -0.82, nz = 0, ny = 0.57;
        R.wall.quad(
          a, low, bb.z0, a, low, bb.z1, c, high, bb.z1, c, high, bb.z0,
          0, 0, 1, 1, 0.34, 0.36, 0.36, nx, ny, nz
        );
        R.glass.quad(
          c, low, bb.z0, c, high, bb.z0, c, high, bb.z1, c, low, bb.z1,
          0, 0, 1, 1, 0.36, 0.55, 0.62, 1, 0, 0
        );
        boxC(R.metal, c, high, (bb.z0 + bb.z1) * 0.5, 0.18, 0.12, bb.d, 0x4a5054, 1, 0);
      }
    }
    /* 屋脊梁 */
    boxC(R.metal, (bb.x0 + bb.x1) * 0.5, y + 1.62, (bb.z0 + bb.z1) * 0.5,
      alongX ? bb.w : 0.2, 0.16, alongX ? 0.2 : bb.d, 0x3d4246, 1, 0);
  }

  function addRooftopSign(b, R, top){
    if (!b.signSlot) return;
    const e = edgeForDir(edgeList(top.poly), b.entrance.dir);
    if (!e) return;
    const boardW = Math.min(e.len * 0.68, 7.8);
    const boardH = Math.max(0.56, boardW / 8);
    const cx = e.mx - e.nx * 1.0;
    const cz = e.mz - e.nz * 1.0;
    const baseY = top.y1;
    /* 支撑柱 */
    for (const s of [-1, 1]){
      const ox = cx + (e.dx / Math.max(0.001, e.len)) * s * boardW * 0.34;
      const oz = cz + (e.dz / Math.max(0.001, e.len)) * s * boardW * 0.34;
      boxC(R.metal, ox, baseY + (boardH + 1.4) * 0.5, oz, 0.16, boardH + 1.4, 0.16, 0x4a5056, 1, e.rot);
    }
    const cy = baseY + 1.4 + boardH * 0.5;
    boxC(R.wall, cx + e.nx * 0.02, cy, cz + e.nz * 0.02, boardW + 0.3, boardH + 0.2, 0.18, 0x171b20, 1, e.rot);
    boxC(R.metal, cx + e.nx * 0.12, baseY + 1.4 + boardH + 0.08, cz + e.nz * 0.12,
      boardW + 0.4, 0.1, 0.22, b.style.accent, 0.85, e.rot);
    addSignPanel(b, R.sign, cx + e.nx * 0.14, cy, cz + e.nz * 0.14, e.nx, e.nz, boardW, boardH);
    /* 顶部两盏小灯 */
    for (const s of [-1, 1]){
      facadeQuad(R.neon,
        cx + e.nx * 0.18 + (e.dx / Math.max(0.001, e.len)) * s * boardW * 0.4,
        baseY + 1.4 - 0.08,
        cz + e.nz * 0.18 + (e.dz / Math.max(0.001, e.len)) * s * boardW * 0.4,
        e.nx, e.nz, 0.28, 0.12, null, 0xffd27a, 1);
    }
  }

  function addHotelCrown(b, R, top){
    const y = top.y1;
    const poly = top.poly;
    const edges = edgeList(poly);
    /* 双层冠顶灯环 */
    for (let ring = 0; ring < 2; ring++){
      const yy = y + 0.35 + ring * 1.15;
      const grow = 0.12 + ring * 0.16;
      for (const e of edges){
        boxC(R.neon, e.mx + e.nx * (0.16 + grow), yy, e.mz + e.nz * (0.16 + grow),
          e.len + 0.4, 0.12, 0.16, ring ? 0xffb45e : 0xffd9a0, 1, e.rot);
      }
    }
    /* 冠顶竖向鳍片 */
    for (const e of edges){
      const n = clamp(Math.floor(e.len / 2.2), 2, 7);
      for (let i = 0; i < n; i++){
        const t = (i + 0.5) / n;
        const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
        facadeQuad(R.neon, px + e.nx * 0.2, y + 1.5, pz + e.nz * 0.2,
          e.nx, e.nz, 0.13, 2.9, null, 0xffc46a, 0.95);
      }
    }
    /* 中央小冠 */
    const bb = polyBBox(poly);
    cylY(R.glass, (bb.x0 + bb.x1) * 0.5, y + 0.1, (bb.z0 + bb.z1) * 0.5,
      Math.min(bb.w, bb.d) * 0.3, Math.min(bb.w, bb.d) * 0.16, 2.6, 0xffe2b0, 0.9, 8);
    cylY(R.metal, (bb.x0 + bb.x1) * 0.5, y + 2.7, (bb.z0 + bb.z1) * 0.5,
      Math.min(bb.w, bb.d) * 0.18, 0.05, 1.2, 0xc8a46a, 1, 8);
    boxC(R.neon, (bb.x0 + bb.x1) * 0.5, y + 4.0, (bb.z0 + bb.z1) * 0.5,
      0.18, 0.18, 0.18, 0xffd27a, 1, 0);
  }

  function addOfficeCrown(b, R, top, rng){
    const y = top.y1;
    const bb = polyBBox(top.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 顶框：四角柱 + 两道灯环 */
    const w = bb.w * 0.72, d = bb.d * 0.72;
    for (const s of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
      ROOFS3.item(R.site,null,cx+s[0]*w*.5,cz+s[1]*d*.5,.16,.16,y+4.2);
      boxC(R.metal, cx + s[0] * w * 0.5, y + 2.1, cz + s[1] * d * 0.5,
        0.16, 4.2, 0.16, 0x4d555c, 1, 0);
    }
    for (let r = 0; r < 2; r++){
      const yy = y + 0.8 + r * 2.6;
      boxC(R.neon, cx, yy, cz - d * 0.5, w, 0.17, 0.16, b.style.signColor, 1, 0);
      boxC(R.neon, cx, yy, cz + d * 0.5, w, 0.17, 0.16, b.style.signColor, 1, 0);
      boxC(R.neon, cx - w * 0.5, yy, cz, 0.16, 0.17, d, b.style.signColor, 1, 0);
      boxC(R.neon, cx + w * 0.5, yy, cz, 0.16, 0.17, d, b.style.signColor, 1, 0);
    }
    /* 天线 / 尖顶 */
    const mast = b.style.roof === 'spire' ? Math.min(28, 8 + b.height * 0.18) : 7 + rng() * 9;
    addAntenna(R, cx, y + 0.2, cz, mast, rng, b.landmark ? 0xff3b2f : 0xff6a3a);
    /* 观景环 */
    if (b.landmark || b.floorCount >= 24){
      for (const e of edgeList(top.poly)){
        boxC(R.neon, e.mx + e.nx * 0.2, y - 1.3, e.mz + e.nz * 0.2,
          e.len, 0.12, 0.14, 0xbfe6ff, 1, e.rot);
      }
    }
  }

  /* 屋顶花园：种植池 + 乔木 + 十字步道 + 周边栏杆 + 长椅 + 庭园灯 */
  function addGardenRoof(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1 + 0.04;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const inset = 0.28;
    capPoly(R.wall, [[bb.x0 + inset, bb.z0 + inset], [bb.x1 - inset, bb.z0 + inset],
      [bb.x1 - inset, bb.z1 - inset], [bb.x0 + inset, bb.z1 - inset]], y, 0x2f4a2c, 1);
    /* 十字步道 */
    const pathCol = 0x9a927c;
    boxC(R.wall, cx, y + 0.035, cz, Math.max(0.6, bb.w - 1.3), 0.06, 0.82, pathCol, 1, 0);
    boxC(R.wall, cx, y + 0.035, cz, 0.82, 0.06, Math.max(0.6, bb.d - 1.3), pathCol, 1, 0);
    boxC(R.wall, cx, y + 0.05, cz, 1.15, 0.1, 1.15, 0xb0a88e, 1, 0);
    /* 周边栏杆 */
    ringY(R.metal, top.poly, y + 0.86, 0.07, 0.07, 0x4e5558, 1);
    for (const e of edgeList(top.poly)){
      const n = clamp(Math.floor(e.len / 1.5), 2, 8);
      for (let i = 0; i <= n; i++){
        const t = i / n;
        const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
        boxC(R.metal, px, y + 0.5, pz, 0.055, 1.0, 0.055, 0x4e5558, 1, 0);
      }
    }
    /* 四角/两侧种植池 */
    const spots = [
      [bb.x0 + 1.0, bb.z0 + 1.0], [bb.x1 - 1.0, bb.z0 + 1.0],
      [bb.x0 + 1.0, bb.z1 - 1.0], [bb.x1 - 1.0, bb.z1 - 1.0],
      [cx, bb.z0 + 0.85], [cx, bb.z1 - 0.85]
    ];
    let trees = 0;
    for (let i = 0; i < spots.length; i++){
      if (bb.w < 5.2 || bb.d < 5.2){ if (i >= 4) break; }
      const sx = spots[i][0] + (rng() - 0.5) * 0.3;
      const sz = spots[i][1] + (rng() - 0.5) * 0.3;
      if (Math.abs(sx - cx) < 0.65 && Math.abs(sz - cz) < 0.65) continue;
      ROOFS3.item(R.site,'food',sx,sz,1.12,.96,y+.56);
      if(trees<4)ROOFS3.item(R.site,null,sx,sz,.18,.18,y+3.15);
      boxC(R.wall, sx, y + 0.27, sz, 1.12, 0.5, 0.96, 0x6d5a42, 1, 0);
      boxC(R.wall, sx, y + 0.48, sz, 0.94, 0.16, 0.78, 0x3d5a33, 1, 0);
      if (trees < 4 || i < 4){
        cylY(R.metal, sx, y + 0.5, sz, 0.09, 0.06, 1.05, 0x5b4430, 1, 5);
        cylY(R.wall, sx, y + 1.5, sz, 0.62, 0.1, 1.25, i % 2 ? 0x35562e : 0x2c4a2a, 1, 7);
        cylY(R.wall, sx, y + 2.2, sz, 0.42, 0.04, 0.95, 0x406335, 1, 6);
        trees++;
      }
    }
    /* 长椅 + 庭园灯 */
    if (bb.w > 5.4 && bb.d > 5.4){
      for (const s of [-1, 1]){
        const bx = cx + s * Math.min(1.7, bb.w * 0.25);
        const bz = cz + 1.05;
        ROOFS3.item(R.site,'rest',bx,bz,1.25,.42,y+.46);
        boxC(R.metal, bx, y + 0.42, bz, 1.25, 0.08, 0.42, 0x7a5d3e, 1, 0);
        boxC(R.metal, bx, y + 0.66, bz + 0.2, 1.25, 0.34, 0.06, 0x7a5d3e, 1, 0);
        for (const lx of [-0.48, 0.48]) boxC(R.metal, bx + lx, y + 0.22, bz, 0.07, 0.42, 0.36, 0x3d4245, 1, 0);
      }
    }
    for (const s of [-1, 1]){
      const lx = cx + s * 0.86, lz = cz - Math.min(1.7, bb.d * 0.26);
      boxC(R.metal, lx, y + 0.42, lz, 0.07, 0.82, 0.07, 0x3d4245, 1, 0);
      boxC(R.neon, lx, y + 0.9, lz, 0.17, 0.22, 0.17, 0xffd79a, 1, 0);
    }
    R.count = (R.count || 0) + 10;
  }

  /* 屋顶水箱：钢架 + 交叉斜撑 + 圆桶 + 箍带 + 爬梯 + 出水管 */
  function addWaterTankRoof(R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1 + 0.08;
    const r = clamp(Math.min(bb.w, bb.d) * 0.17, 0.52, 1.3);
    const h = 1.95 + rng() * 1.05;
    const frameH = 0.95;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const lx = r * 0.74, lz = r * 0.74;
    ROOFS3.item(R.site,'tank',cx,cz,r*2,r*2,y+frameH+h+.15+r*.6);
    /* 四条钢腿 */
    for (const s of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
      cylY(R.metal, cx + s[0] * lx, y, cz + s[1] * lz, 0.095, 0.08, frameH + 0.35, 0x5b6266, 1, 5);
    }
    /* 侧面交叉斜撑 */
    for (let f = 0; f < 4; f++){
      const a = f * PI * 0.5;
      const dx = Math.cos(a), dz = Math.sin(a);
      const nx = -dz, nz = dx;
      const ax = cx + dx * lx + nx * lz, az = cz + dz * lz + nz * lz;
      const bx = cx + dx * lx - nx * lz, bz = cz + dz * lz - nz * lz;
      cylBetween(R.metal, ax, y + 0.06, az, bx, y + frameH, bz, 0.045, 0x4d5358, 1, 4);
      cylBetween(R.metal, bx, y + 0.06, bz, ax, y + frameH, az, 0.045, 0x4d5358, 1, 4);
    }
    /* 平台与圆桶 */
    boxC(R.metal, cx, y + frameH + 0.08, cz, r * 2.25, 0.12, r * 2.25, 0x454b4f, 1, 0);
    cylY(R.metal, cx, y + frameH + 0.15, cz, r, r, h, 0x6b6e66, 1, 12);
    for (let i = 1; i <= 3; i++){
      cylY(R.metal, cx, y + frameH + 0.15 + h * i / 4, cz, r * 1.035, r * 1.035, 0.09, 0x474d50, 1, 12);
    }
    cylY(R.metal, cx, y + frameH + 0.15 + h, cz, r * 1.04, 0.04, r * 0.6, 0x555b55, 1, 10);
    boxC(R.metal, cx, y + frameH + h + 0.15 + r * 0.58, cz, 0.14, 0.14, 0.14, 0x3d4245, 1, 0);
    /* 出水管 */
    cylBetween(R.metal, cx + r, y + frameH + 0.4, cz,
      cx + r + 0.5, y + 0.2, cz, 0.075, 0x7a8082, 1, 5);
    /* 爬梯：两根立杆 + 横档 */
    const ladX = cx + r + 0.11;
    for (const s of [-1, 1]){
      cylBetween(R.metal, ladX, y + 0.05, cz + s * 0.24,
        ladX, y + frameH + 0.15 + h + 0.15, cz + s * 0.24, 0.032, 0x4e5559, 1, 4);
    }
    const rungs = Math.max(4, Math.floor((frameH + h) / 0.34));
    for (let i = 1; i <= rungs; i++){
      boxC(R.metal, ladX, y + 0.1 + i * 0.32, cz, 0.045, 0.04, 0.5, 0x4e5559, 1, 0);
    }
    R.count = (R.count || 0) + 12;
  }

  /* 屋面通风帽 */
  function addRoofVents(R, bb, y, rng, count, avoid){
    count = clamp(count | 0, 0, 6);
    const s = clamp(Math.min(bb.w, bb.d) / 8, 0.5, 1);
    let placed = 0;
    for (let i = 0; i < count * 4 && placed < count; i++){
      const x = bb.x0 + 0.8 + rng() * Math.max(0.1, bb.w - 1.6);
      const z = bb.z0 + 0.8 + rng() * Math.max(0.1, bb.d - 1.6);
      if (!reserveRoof(bb, avoid, x, z, 0.74 * s, 0.74 * s)) continue;
      ROOFS3.item(R.site,'fan',x,z,.45*s,.45*s,y+.84*s);
      cylY(R.metal, x, y, z, 0.21 * s, 0.17 * s, 0.62 * s, 0x666d71, 1, 7);
      cylY(R.metal, x, y + 0.62 * s, z, 0.36 * s, 0.08 * s, 0.22 * s, 0x3e4448, 1, 7);
      placed++;
      R.count = (R.count || 0) + 1;
    }
    return placed;
  }

  // 核心筒位置优先。退台压缩屋面或仅一层时采用检修盖，不缩小成人门。
  function addRoofAccess(b, R, bb, y, occupied){
    const core = b.raw.core?.stairs;
    const spots = [[bb.x0 + 1.7, bb.z0 + 1.9], [bb.x1 - 1.7, bb.z1 - 1.9],
                   [bb.x0 + 1.7, bb.z1 - 1.9], [bb.x1 - 1.7, bb.z0 + 1.9]];
    if (core) spots.unshift([core.x, core.y]);
    if (core && b.floorCount > 1){
      for (const [cx, cz] of spots){
        const face = cz < (bb.z0 + bb.z1) * 0.5 ? 1 : -1;
        // 预留门前 0.9 m，不在检修门外生成出风口。
        if (!reserveRoof(bb, occupied, cx, cz + face * 0.45, 2.4, 3.75)) continue;
        ROOFS3.item(R.site,null,cx,cz,2.18,2.62,y+2.5);
        ROOFS3.item(R.site,'hatch',cx,cz+face*1.83,.65,.32,y);
        boxC(R.wall, cx, y + 1.19, cz, 2.18, 2.38, 2.62, shade(b.style.base, 0.82), 1, 0);
        boxC(R.metal, cx, y + 2.44, cz, 2.4, 0.12, 2.85, b.style.trim, 0.72, 0);
        facadeQuad(R.metal, cx, y + 1.045, cz + face * 1.328, 0, face, 1, 2.09, null, 0x7c8380, 1);
        facadeQuad(R.metal, cx, y + 1.028, cz + face * 1.344, 0, face, 0.9, 2.02, null, 0x333e42, 1);
        boxC(R.metal, cx + 0.32, y + 1.03, cz + face * 1.38, 0.05, 0.16, 0.065, 0xd8d0bc, 1, 0);
        cylY(R.metal, cx, y + 2.49, cz - face * 0.72, 0.19, 0.15, 0.42, 0x666d71, 1, 7);
        cylY(R.metal, cx, y + 2.91, cz - face * 0.72, 0.31, 0.06, 0.18, 0x3e4448, 1, 7);
        R.count += 5;
        return;
      }
    }
    for (const [x, z] of spots){
      if (!reserveRoof(bb, occupied, x, z, 1.14, 1.36)) continue;
      ROOFS3.item(R.site,'hatch',x,z,1.12,1.34,y+.24);
      boxC(R.wall, x, y + 0.095, z, 1.03, 0.19, 1.26, b.style.trim, 0.62, 0);
      boxC(R.metal, x, y + 0.21, z, 1.12, 0.06, 1.34, 0x505962, 1, 0);
      R.count++;
      return;
    }
  }

  /* 屋顶广告牌：钢结构 + 双面发光灯箱（canvas 色块 + 汉字） */
  function addRooftopBillboard(b, R, top, rng){
    if (!b.billSlot) return false;
    const bb = polyBBox(top.poly);
    const e = b.entranceEdge;
    if (!e) return false;
    const span = Math.abs(e.nx) > 0.5 ? bb.d : bb.w;
    const boardW = clamp(Math.min(span * 0.72, 7.4), 3.6, 7.4);
    const boardH = clamp(boardW * 0.46, 1.9, 3.3);
    const half = (Math.abs(e.nx) > 0.5 ? bb.w : bb.d) * 0.5;
    const cx = (bb.x0 + bb.x1) * 0.5 + e.nx * (half - 0.72);
    const cz = (bb.z0 + bb.z1) * 0.5 + e.nz * (half - 0.72);
    const y0 = top.y1 + 0.08;
    const lift = 1.15;
    const cy = y0 + lift + boardH * 0.5;
    const tx = e.dx / Math.max(0.001, e.len), tz = e.dz / Math.max(0.001, e.len);
    /* 立柱 + 横梁 + 斜撑 */
    for (const s of [-1, 1]){
      const ox = cx + tx * s * boardW * 0.32;
      const oz = cz + tz * s * boardW * 0.32;
      boxC(R.metal, ox, y0 + (lift + boardH) * 0.5, oz, 0.15, lift + boardH, 0.15, 0x4a5156, 1, e.rot);
      cylBetween(R.metal, ox - e.nx * 0.85, y0 + 0.06, oz - e.nz * 0.85,
        ox, y0 + lift + boardH * 0.5, oz, 0.045, 0x596165, 1, 4);
    }
    boxC(R.metal, cx, y0 + lift + 0.1, cz, boardW * 0.86, 0.12, 0.16, 0x4a5156, 1, e.rot);
    boxC(R.metal, cx, y0 + lift + boardH - 0.08, cz, boardW * 0.86, 0.12, 0.16, 0x4a5156, 1, e.rot);
    for (let k = 0; k < 3; k++){
      const ox = cx + tx * (k - 1) * boardW * 0.28;
      const oz = cz + tz * (k - 1) * boardW * 0.28;
      cylBetween(R.metal, ox, y0 + lift + 0.1, oz, ox, y0 + lift + boardH - 0.1, oz, 0.04, 0x555c60, 1, 4);
    }
    /* 灯箱框体 */
    boxC(R.wall, cx, cy, cz, boardW + 0.26, boardH + 0.22, 0.2, 0x14181c, 1, e.rot);
    addSignSlotPanel(R.bill, cx + e.nx * 0.12, cy, cz + e.nz * 0.12, e.nx, e.nz,
      boardW, boardH, b.billSlot, false);
    addSignSlotPanel(R.bill, cx - e.nx * 0.12, cy, cz - e.nz * 0.12, -e.nx, -e.nz,
      boardW, boardH, b.billSlot, true);
    /* 灯箱上下霓虹边 */
    for (const yy of [cy - boardH * 0.5 - 0.1, cy + boardH * 0.5 + 0.1]){
      boxC(R.neon, cx + e.nx * 0.14, yy, cz + e.nz * 0.14, boardW + 0.34, 0.06, 0.05, b.style.signColor, 1, e.rot);
      boxC(R.neon, cx - e.nx * 0.14, yy, cz - e.nz * 0.14, boardW + 0.34, 0.06, 0.05, b.style.signColor, 1, e.rot);
    }
    /* 顶部投光灯 */
    for (const s of [-1, 1]){
      const ox = cx + tx * s * boardW * 0.36;
      const oz = cz + tz * s * boardW * 0.36;
      boxC(R.neon, ox + e.nx * 0.18, cy + boardH * 0.5 + 0.26, oz + e.nz * 0.18,
        0.22, 0.1, 0.34, 0xffe1a8, 1, e.rot);
    }
    R.count = (R.count || 0) + 10;
    return true;
  }

  /* 直升机坪：圆形 H 标识 + 边缘灯（全部 emissive，无 PointLight） */
  function addHelipad(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const rr = Math.min(Math.min(bb.w, bb.d) * 0.426, 8.6);
    const y = top.y1 + 0.06;
    cylY(R.wall, cx, y, cz, rr, rr, 0.07, 0xd6dad6, 1, 20);
    cylY(R.wall, cx, y + 0.07, cz, rr * 0.86, rr * 0.86, 0.035, 0x2a3034, 1, 20);
    const hw = rr * 0.52, hh = rr * 0.34;
    boxC(R.neon, cx - hh, y + 0.12, cz, hw * 0.22, 0.05, rr * 1.02, 0xf2f4f0, 1, 0);
    boxC(R.neon, cx + hh, y + 0.12, cz, hw * 0.22, 0.05, rr * 1.02, 0xf2f4f0, 1, 0);
    boxC(R.neon, cx, y + 0.12, cz, hh * 2 + hw * 0.16, 0.05, rr * 0.22, 0xf2f4f0, 1, 0);
    /* 边缘灯 */
    const n = 10;
    for (let i = 0; i < n; i++){
      const a = i / n * TAU;
      const lx = cx + Math.cos(a) * (rr + 0.3), lz = cz + Math.sin(a) * (rr + 0.3);
      boxC(R.neon, lx, y + 0.14, lz, 0.16, 0.12, 0.16, i % 2 ? 0xffd36a : 0x8dffc0, 1, 0);
    }
    /* 风向袋 */
    const wx = bb.x0 + 0.75, wz = bb.z0 + 0.75;
    cylY(R.metal, wx, top.y1 + 0.06, wz, 0.06, 0.04, 2.7, 0x8a9094, 1, 5);
    boxC(R.neon, wx + 0.42, top.y1 + 2.5, wz, 0.78, 0.2, 0.06, 0xff7a3a, 1, 0);
    R.count = (R.count || 0) + 9;
  }

  /* 观景塔 / 地标冠顶：逐层收分 + 每层轮廓灯带 + 顶桅信标 */
  function addLandmarkCrown(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    let y = top.y1;
    const baseW = Math.min(bb.w, bb.d) * 0.84;
    const fr = [1, 0.76, 0.54, 0.34];
    const hh = [2.8, 2.4, 2.1, 1.8];
    const color = b.style.signColor;
    for (let i = 0; i < fr.length; i++){
      const w = Math.max(0.9, baseW * fr[i]);
      const h = hh[i];
      boxC(R.wall, cx, y + h * 0.5, cz, w, h, w, i % 2 ? shade(b.style.base, 0.9) : b.style.base, 1, 0);
      /* 观景层玻璃带 */
      if (i < 2){
        for (const e of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
          const nx2 = e[0], nz2 = e[1];
          facadeQuad(R.glass, cx + nx2 * (w * 0.5 + 0.03), y + h * 0.54, cz + nz2 * (w * 0.5 + 0.03),
            nx2, nz2, w * 0.74, h * 0.4, null, 0xffe2a8, 0.9);
        }
      }
      /* 轮廓灯带：四边 */
      for (const e of [[0, 1], [0, -1], [1, 0], [-1, 0]]){
        const sx = e[0], sz = e[1];
        boxC(R.neon,
          cx + sx * (w * 0.5 + 0.05), y + h - 0.07, cz + sz * (w * 0.5 + 0.05),
          sx ? 0.12 : w + 0.16, 0.11, sz ? 0.12 : w + 0.16, color, 1, 0);
        boxC(R.neon,
          cx + sx * (w * 0.5 + 0.05), y + 0.12, cz + sz * (w * 0.5 + 0.05),
          sx ? 0.1 : w + 0.12, 0.08, sz ? 0.1 : w + 0.12, warmWhite(color, 0.35), 1, 0);
      }
      /* 四角竖向灯条 */
      for (const sx of [-1, 1]) for (const sz of [-1, 1]){
        boxC(R.neon, cx + sx * (w * 0.5 + 0.04), y + h * 0.5, cz + sz * (w * 0.5 + 0.04),
          0.1, h * 0.86, 0.1, color, 1, 0);
      }
      y += h;
    }
    /* 顶部桅杆 + 横担 + 红色呼吸障碍灯 */
    const mh = 6 + Math.max(0, (b.floorCount || 10) - 14) * 0.35;
    addAntenna(R, cx, y + 0.05, cz, Math.min(24, mh), rng, 0xff3b2f);
    R.count = (R.count || 0) + 14;
  }

  function addIndustrialRoof(b, R, top, rng, occupied){
    const bb = polyBBox(top.poly), y = top.y1;
    const x = bb.x0 + bb.w * 0.24, z = bb.z0 + bb.d * 0.28;
    if (reserveRoof(bb, occupied, x, z, 2.8, 2.8)){
      addChimney(R, x, z, y, 8 + rng() * 12, 0.72 + rng() * 0.35, 0x8c877b);
    }
    // 厂房设备沿工艺管成排，仓库只保留制冷和通风设备。
    for (let i = 0; i < 2; i++){
      const r = 0.95 + rng() * 0.48, tx = bb.x0 + bb.w * (0.54 + i * 0.27);
      if (!reserveRoof(bb, occupied, tx, z, r * 2.45, r * 2.45)) continue;
      addTank(R, tx, y + 0.1, z, r, 2.2 + rng() * 1.2, i ? 0x8a8f8a : 0x7c807a, true);
    }
    for (let i = 0; i < 2; i++){
      cylBetween(R.metal, x, y + 1.23, z + i * 0.35,
        bb.x0 + bb.w * 0.81, y + 1.23, z + i * 0.35, 0.1, i ? 0x9a6a44 : 0x7a7e80, 1, 6);
    }
    R.count += 2;
  }

  function buildRoof(b, R, rng){
    const top = b.tiers[b.tiers.length - 1];
    const topY = top.y1;
    const bb = polyBBox(top.poly);
    const area = Math.max(1, bb.w * bb.d);
    const tiny = bb.w < 4.6 || bb.d < 4.6;
    const roofHex = shade(b.style.base, 0.52);
    const trim = b.style.trim;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 女儿墙 + 压顶 + 屋面；每栋楼都要有明确的屋顶边界 */
    ringY(R.wall, top.poly, topY - 0.05, 0.58, 0.22, trim, 0.66);
    ringY(R.metal, top.poly, topY + 0.5, 0.09, 0.3, trim, 0.9);
    capPoly(R.wall, top.poly, topY + 0.01, shade(roofHex, 0.78), 0.95);
    R.count = (R.count || 0) + 2;

    /* 退台露台栏杆 + 小花园/花箱 */
    for (let i = 0; i < b.tiers.length - 1; i++){
      const tier = b.tiers[i];
      ringY(R.metal, tier.poly, tier.y1 - 0.02, 0.48, 0.08, trim, 0.46);
      const tbb = polyBBox(tier.poly);
      if (tbb.w > 4 && tbb.d > 4 && rng() < 0.5){
        boxC(R.wall, tbb.x0 + 0.49, tier.y1 + 0.22, tbb.z0 + 0.49, 0.72, 0.45, 0.72, 0x5b4a38, 1, 0);
        cylY(R.wall, tbb.x0 + 0.49, tier.y1 + 0.42, tbb.z0 + 0.49, 0.34, 0.08, 0.86, 0x42643a, 1, 6);
        R.count++;
      }
    }

    const type = b.style.roof;
    const along=bb.w>=bb.d,span=along?bb.d:bb.w;
    const pitch=span/clamp(Math.floor(span/3.2),2,8);
    const r=b.rooftop=R.site=ROOFS3.create(b.raw,topY,(x,z)=>{
      if(!pointInPoly(x,z,top.poly)){
        for(let i=b.tiers.length-2;i>=0;i--)if(pointInPoly(x,z,b.tiers[i].poly))return b.tiers[i].y1;
        return null;
      }
      if(b.hasHelipad && Math.hypot(x-cx,z-cz)<Math.min(span*.426,8.6))return topY+.165;
      if(type==='saw')return topY+.1+1.35*((along?z-bb.z0:x-bb.x0)%pitch)/pitch;
      if(type==='garden')return topY+(Math.min(Math.abs(x-cx),Math.abs(z-cz))<.41?.105:.04);
      return topY+.01;
    },type==='garden'?.94:.58);
    const occupied = [];
    b.hasBillboard = false;
    b.hasHelipad = b.wantHelipad;
    b.roofFeature = type;
    // 大型屋面功能互斥，优先给定净空，再排检修间与小设备。
    if (b.hasHelipad){
      ROOFS3.item(r,'signal',cx,cz,1,1,topY+.205);
      addHelipad(b, R, top, rng);
      b.roofFeature = 'helipad';
    } else if (type === 'garden'){
      addGardenRoof(b, R, top, rng);
    } else if (type === 'saw'){
      addSawRoof(b, R, top, rng);
      if (b.kind === 'factory'){
        addChimney(R, bb.x0 + bb.w * 0.22, bb.z0 + bb.d * 0.25, topY + 1.5,
          9 + rng() * 10, 0.8 + rng() * 0.3, 0x8c877b);
      }
    } else {
      const minDim = Math.min(bb.w, bb.d);
      const crown = (b.landmark && b.highrise && b.floorCount >= 8) || b.use === 'observation';
      const service = type === 'tank' || b.kind === 'factory';
      if (type === 'tank'){
        const width = clamp(minDim * 0.17, 0.52, 1.3) * 2.4 + 1.2;
        reserveRoof(bb, occupied, cx, cz, width, width);
        addWaterTankRoof(R, top, rng);
      } else if (crown){
        const w = minDim * 0.84;
        reserveRoof(bb, occupied, cx, cz, w, w);
        ROOFS3.item(r,null,cx,cz,w,w,topY+9.1);
        addLandmarkCrown(b, R, top, rng);
        b.roofFeature = 'landmark-crown';
      } else if (type === 'spire'){
        const baseR = minDim * 0.3;
        ROOFS3.item(r,null,cx,cz,baseR*2,baseR*2,topY+2.7);
        reserveRoof(bb, occupied, cx, cz, baseR * 2, baseR * 2);
        cylY(R.glass, cx, topY + 0.12, cz, baseR, baseR * 0.62, 2.2, 0x3f5d6a, 0.8, 8);
        cylY(R.metal, cx, topY + 2.2, cz, baseR * 0.66, baseR * 0.48, 0.5, trim, 0.75, 8);
        addAntenna(R, cx, topY + 2.7, cz, Math.min(38, 12 + b.height * 0.17), rng, 0xff6a3a);
      } else if (b.isHotel){
        reserveRoof(bb, occupied, cx, cz, minDim * 0.6, minDim * 0.6);
        addHotelCrown(b, R, top);
      } else if (b.highrise && b.cat === 'office'){
        reserveRoof(bb, occupied, cx, cz, bb.w * 0.75, bb.d * 0.75);
        addOfficeCrown(b, R, top, rng);
      }
      if (b.kind === 'factory'){
        addIndustrialRoof(b, R, top, rng, occupied);
        b.roofFeature += '+industrial';
      }
      if (!service && !crown && type !== 'spire'){
        const sign = (b.isHotel || b.cat === 'office' && b.floorCount >= 8) && (b.seed & 3) === 0;
        if ((b.wantBillboard && b.billSlot) || sign){
          const edge = edgeForDir(edgeList(top.poly), b.entrance.dir);
          const signWidth = Math.min(edge.len * 0.76 + 0.4, 8.5);
          const depth = b.wantBillboard ? 1.55 : 0.6;
          const x = edge.mx - edge.nx * 1.05, z = edge.mz - edge.nz * 1.05;
          if (reserveRoof(bb, occupied, x, z, edge.nx ? depth : signWidth, edge.nx ? signWidth : depth)){
            if (b.wantBillboard && b.billSlot) b.hasBillboard = addRooftopBillboard(b, R, top, rng);
            else addRooftopSign(b, R, top);
          }
        }
      }
      addRoofAccess(b, R, bb, topY + 0.04, occupied);
      const machines = b.kind === 'house' || tiny ? 1 : clamp(Math.round(area / 58), 2, 5);
      addHVAC(R, bb, topY + 0.04, rng, machines, occupied);
      addRoofVents(R, bb, topY + 0.02, rng, tiny || b.kind === 'house' ? 1 : 2, occupied);
      if (!service && !b.hasBillboard && !b.highrise && rng() < 0.35 && bb.w > 5.5 && bb.d > 5){
        for (let i = 0; i < 3; i++){
          const sx = bb.x0 + 1.9 + i * 1.78, sz = bb.z0 + bb.d * 0.72;
          if (!reserveRoof(bb, occupied, sx, sz, 1.45, 1.05)) continue;
          ROOFS3.item(r,'solar',sx,sz,1.45,1.05,topY+.38);
          boxC(R.metal, sx, topY + 0.19, sz, 1.45, 0.22, 1.05, 0x4a5054, 1, 0);
          boxC(R.glass, sx, topY + 0.34, sz, 1.35, 0.08, 0.95, 0x243c4a, 1, 0);
          R.count++;
        }
      }
    }
    ROOFS3.furnish(r,bb,(x,y,z,w,h,d,c)=>boxC(R.metal,x,y,z,w,h,d,c,1,0),
      type==='garden'||b.kind==='house'?['bell','food']:['fan','food']);
    b.roofDetail = Math.max(1, R.count);
  }

  /* =========================================================
     8. LOD0 完整立面
     ========================================================= */

  function addParkingShell(b, W, M, N, S, rng){
    const bb = polyBBox(b.poly);
    const floors = b.floorCount;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    /* 楼梯/电梯核心 */
    const coreW = Math.min(3.8, bb.w * 0.22), coreD = Math.min(3.8, bb.d * 0.22);
    boxC(W, bb.x0 + coreW * 0.5 + 0.4, b.height * 0.5, bb.z0 + coreD * 0.5 + 0.4,
      coreW, b.height, coreD, b.style.base, 1, 0);
    for (let f = 0; f < floors; f++){
      const y = f * FLOOR_H;
      boxC(W, cx, y + (f === 0 ? -0.003 : 0.14), cz, bb.w - 0.24, 0.28, bb.d - 0.24, shade(b.style.base, 0.78), 1, 0);
      /* 每层低矮护墙 */
      ringY(M, b.poly, y + 0.32, 0.6, 0.11, b.style.trim, 0.62, f === 0 ? b : null);
      /* 柱网 */
      const nx = Math.max(2, Math.floor(bb.w / 5.2));
      const nz = Math.max(2, Math.floor(bb.d / 5.2));
      for (let ix = 0; ix <= nx; ix++){
        for (let iz = 0; iz <= nz; iz++){
          if (ix !== 0 && ix !== nx && iz !== 0 && iz !== nz && (ix + iz) % 2) continue;
          const x = bb.x0 + 0.35 + (bb.w - 0.7) * ix / nx;
          const z = bb.z0 + 0.35 + (bb.d - 0.7) * iz / nz;
          if (f === 0 && Math.hypot(x - b.front.x, z - b.front.z) < 1.36) continue;
          boxC(M, x, y + 1.7, z, 0.3, 3.1, 0.3, 0x8a8c88, 0.9, 0);
        }
      }
      /* 楼层导向霓虹 */
      if (f === 0 || f === floors - 1){
        for (const e of edgeList(b.poly)){
          if (f === 0 && e.nx === b.entranceEdge.nx && e.nz === b.entranceEdge.nz) continue;
          facadeQuad(N, e.mx + e.nx * 0.16, y + 1.0, e.mz + e.nz * 0.16,
            e.nx, e.nz, e.len - 0.4, 0.07, null, b.style.accent, 1);
        }
      }
    }
    /* 地面入口 + 招牌 */
    const e = b.entranceEdge;
    if (e){
      const px = e.x0 + e.dx * b.entranceT, pz = e.z0 + e.dz * b.entranceT;
      facadeQuad(W, px + e.nx * 0.06, 1.35, pz + e.nz * 0.06, e.nx, e.nz, 2.4, 2.7, null, 0x15181c, 1);
      boxC(M, px + e.nx * 0.7, 2.9, pz + e.nz * 0.7, 3.0, 0.14, 1.4, b.style.trim, 0.8, e.rot);
      addSignBoard(b, W, M, S, px + e.nx * 0.1, 3.75, pz + e.nz * 0.1,
        e.nx, e.nz, Math.min(e.len * 0.5, 6.5), 0.85, e.rot, 1);
      b.streetDetail = (b.streetDetail || 0) + 4;
    }
  }

  // 综合体的外壳与中庭共用真实层高。沿街橱窗夹着内退门厅，门上跨两层的
  // 黄铜雨棚、通高格栅和顶部天窗沿用建筑合批材质，远处仍能认出主入口。
  function retailGallery(b,W,M,WIN,N,S,G,rng){
    const edge=b.entranceEdge;
    const palettes=[[0x214745,0xcfaa6c,0x9ed7bb],[0x342a2c,0xddad7a,0xf28e73],
      [0x213344,0xc9ab79,0x75bcdb],[0x472936,0xe9b572,0xe5a9a2]];
    const [base,gold,accent]=palettes[hashStr(b.id)%palettes.length],H=b.height;
    // 先做内缩首层，再在外圈按立面切分，门洞内不放实心体。
    boxC(W,b.cx,1.36,b.cz,b.w-1.8,2.72,b.d-1.8,base,1,0);
    boxC(W,b.cx,(H+2.72)*.5,b.cz,b.w,H-2.72,b.d,base,1,0);
    for(const e of b.edges){
      const L=e.len,entry=e===edge,door=entry?(b.entranceT-.5)*L:0;
      const x=(u,r)=>e.mx+e.dx/L*u+e.nx*r,z=(u,r)=>e.mz+e.dz/L*u+e.nz*r;
      const bar=(B,u,r,y,w,d,h,c,k=1)=>boxC(B,x(u,r),y,z(u,r),w,h,d,c,k,e.rot);
      const windowBay=(u,r,y,w,h,cell,lit)=>{
        const uv=state.win.uv(cell);
        facadeQuad(WIN,x(u,r),y,z(u,r),e.nx,e.nz,w,h,null,lit,1,uv.u0,uv.v0,uv.u1,uv.v1);
      };
      for(const [a,c] of entry?[[-L/2,door-.98],[door+.98,L/2]]:[[-L/2,L/2]]){
        const len=c-a,mid=(a+c)*.5,n=Math.max(1,Math.round(len/2.36));
        bar(W,mid,-.45,1.38,len,.895,2.76,base);
        for(let j=0;j<n;j++){
          const u=a+len*(j+.5)/n;
          windowBay(u,.018,1.41,len/n-.123,2.42,pick(rng,WIN_SHOP),0xffdaa0);
          bar(M,u+len/n*.5,.07,1.35,.094,.17,2.7,gold);
          bar(W,u,.03,.18,len/n,.16,.23,0x46423f);
          bar(N,u,.092,2.57,len/n-.18,.092,.045,0xffdea4);
          if(j%2===0)bar(M,u,.048,1.34,.042,.06,2.47,0x684c36);
        }
      }
      const can=entry?1.75:.63;
      bar(W,0,can*.42,2.84,L+.20,can+.25,.30,base);
      bar(M,0,can*.86,2.94,L+.18,.135,.26,gold);
      bar(N,0,can*.87,2.79,L+.15,.17,.071,0xffd48b);
      (N.diffusers??=[]).push([x(0,can*.87),2.735,z(0,can*.87),e.dx*(L+.15)/L,e.dz*(L+.15)/L,.94]);
      if(entry){
        bar(W,door,-.845,1.28,1.94,.08,2.56,0x152126);
        bar(M,door,-.28,.083,1.95,1.6,.13,0x9f8a73);
        for(const k of [-1,1]){
          bar(M,door+k*.995,-.395,1.37,.093,1.07,2.73,gold);
          bar(N,door+k*1.04,.164,1.45,.044,.044,2.42,0xffd894);
          for(let j=0;j<3;j++)bar(M,door+k*(1.38+j*.26),.155,4.85,.115,.34,3.71,gold);
        }
        for(let j=-3;j<=3;j++)bar(N,door+j*.48,.79,2.673,.049,1.28,.026,0xffedc0);
        addSignBoard(b,W,M,S,x(door,.41),3.855,z(door,.41),e.nx,e.nz,
          Math.min(6.5,L*.72),.90,e.rot,1);
        if(b.vsignSlot)addBladeSign(b,W,M,N,S,e,L*.405,4.4,Math.min(6.6,H*.5));
      }
      const spans=windowBays(b,L);
      for(let j=1;j<b.floorCount;j++){
        const y=j*FLOOR_H;
        const fin=j===b.floorCount-1;
        for(let k=0;k<spans;k++){
          const u=L*((k+.5)/spans-.5),lit=(k+j+b.seed)%5!==0;
          windowBay(u,.033,y+1.41,L/spans-.11,2.37,
            pick(rng,lit?(j===1?WIN_SHOP:WIN_LOBBY_WARM):WIN_DARK),lit?0xffd4a6:0x798fa2);
          bar(M,u+L/spans/2,.103,y+1.53,.068,.19,3.12,gold,.93);
          bar(M,u,.07,y+1.78,L/spans-.05,.098,.062,base);
        }
        bar(W,0,.112,y+2.94,L+.398,.378,.57,fin?gold:base);
        bar(N,0,.30,y+2.7,L+.418,.061,fin ? .108 : .046,j%2?accent:0xffd380);
      }
      for(const side of [-1,1]){
        for(let i=0;i<4;i++){
          const u=side*(L/2-.12-i*.24);
          bar(M,u,.204,H*.5+1.57,.104,.42,H-3.04,gold,.96);
        }
        bar(N,side*(L/2-.12),.438,H*.5+1.56,.047,.055,H-3.16,accent);
      }
      bar(W,0,.042,H+.26,L+.26,.264,.58,0x544b3f);
      bar(N,0,.18,H+.49,L+.35,.125,.063,0xffdf9b);
    }
    const w=b.w-2*Math.max(3,Math.floor(b.w*.32)),d=b.d-2*Math.max(3,Math.floor(b.d*.32));
    boxC(M,b.cx,H+.18,b.cz,w+.7,.36,d+.7,gold,.91,0);
    boxC(G,b.cx,H+.51,b.cz,w+.23,.41,d+.23,0x8fcbc6,1,0);
    for(let i=0;i<=w;i++)
      boxC(M,b.cx-w/2+i,H+.73,b.cz,.085,.098,d+.3,base,1,0);
    for(let i=0;i<=d;i++)
      boxC(M,b.cx,H+.74,b.cz-d/2+i,w+.35,.09,.085,base,1,0);
    b.streetDetail+=4;b.roofDetail+=2;
  }

  function buildLOD0(b){
    if (b.lod0Built) return b.lod0;
    const rng = rngFor((b.seed ^ 0xA53C9E1) >>> 0);
    const W = new Bucket(), G = new Bucket(), M = new Bucket();
    const WIN = new Bucket(), N = new Bucket(), S = new Bucket();
    const R = {
      wall: new Bucket(), metal: new Bucket(), glass: new Bucket(), neon: new Bucket(),
      sign: new Bucket(), beacon: new Bucket(), bill: new Bucket(), count: 0
    };
    const roofHex = shade(b.style.base, 0.34);
    const wallTint = shade(b.style.base, b.style.facade === 'glass' ? 0.9 : 0.98);

    if(b.raw.complex){
      retailGallery(b,W,M,WIN,N,S,G,rng);
    }else if (b.kind === 'parking'){
      addParkingShell(b, W, M, N, S, rng);
    } else {
      /* 主体：每段退台一个棱柱；顶盖就是露台 */
      for (let ti = 0; ti < b.tiers.length; ti++){
        const tier = b.tiers[ti];
        const kk = 0.92 + ti * 0.045;
        prism(W, tier.poly, tier.y0, tier.y1, wallTint, kk,
          ti === b.tiers.length - 1 ? roofHex : shade(wallTint, 0.58), 0.9);
        /* 楼层檐口 / 腰线 */
        if (ti > 0 || b.tiers.length > 1){
          ringY(W, tier.poly, tier.y1 - 0.15, 0.14, 0.16, b.style.trim, 0.42);
        }
        /* 底层勒脚 */
        if (ti === 0){
          ringY(W, tier.poly, 0.02, 0.46, 0.15, shade(b.style.trim, 0.55), 0.9, b);
        }
        /* 砖混角柱 */
        if (b.style.facade === 'brick' || b.style.facade === 'concrete'){
          for (const p of tier.poly){
            boxC(W, p[0], (tier.y0 + tier.y1) * 0.5, p[1],
              0.42, tier.y1 - tier.y0 - 0.06, 0.42, b.style.trim, 0.72, 0);
          }
        }
        /* 窗格 */
        addFacadeWindows(b, WIN, W, tier, rng);
      }

      /* 写字楼竖向灯带 */
      addOfficeStrips(b, N, W);

      /* 底商 / 门头 / 招牌（工业/住宅走各自分支） */
      addStorefront(b, W, M, WIN, N, S, rng);

      /* 住宅阳台 + 空调 */
      if (b.cat === 'residential'){
        addResidentialDetails(b, W, M, G, rng);
      }

      /* 霓虹立面：随机横向灯带 */
      if (b.style.facade === 'neon' && b.height > 6){
        for (const tier of b.tiers){
          for (let f = tier.floor0 + 1; f < tier.floor1; f += 3){
            for (const e of edgeList(tier.poly)){
              facadeQuad(N, e.mx + e.nx * 0.07, f * FLOOR_H + 2.9, e.mz + e.nz * 0.07,
                e.nx, e.nz, e.len * 0.7, 0.07, null, b.style.accent, 1);
            }
          }
        }
      }
    }

    /* 屋顶体量 */
    if(!b.raw.complex)buildRoof(b, R, rng);

    /* 如果底商分支因为高度/数据没放主招牌，补一块可靠的入口牌 */
    if (b.signCount === 0 && b.signSlot){
      const e = b.entranceEdge;
      if (e){
        const px = e.x0 + e.dx * b.entranceT, pz = e.z0 + e.dz * b.entranceT;
        const y = Math.min(b.height - 0.35, 2.75);
        addSignBoard(b, W, M, S, px + e.nx * 0.1, y, pz + e.nz * 0.1,
          e.nx, e.nz, Math.min(e.len * 0.45, 5.0), 0.62, e.rot, 1);
      }
    }

    const shell = new THREE.Group();
    shell.name = 'cb3-shell:' + b.id;
    shell.matrixAutoUpdate = false;
    const roof = new THREE.Group();
    roof.name = 'cb3-roof:' + b.id;
    roof.matrixAutoUpdate = false;
    const winMesh = makeMesh(WIN, state.mats.win, 'cb3-windows:' + b.id, true);
    if (winMesh){
      shell.add(winMesh);
      if (b.flickers.length && winMesh.geometry.attributes.color){
        winMesh.geometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
      }
      for (const f of b.flickers){
        f.mesh = winMesh;
        f.attr = winMesh.geometry.attributes.color;
      }
    }
    const wallMesh = makeMesh(W, state.mats.wall, 'cb3-wall:' + b.id, false);
    if (wallMesh) shell.add(wallMesh);
    const glassMesh = makeMesh(G, state.mats.glass, 'cb3-glass:' + b.id, true);
    if (glassMesh) shell.add(glassMesh);
    const metalMesh = makeMesh(M, state.mats.metal, 'cb3-metal:' + b.id, false);
    if (metalMesh) shell.add(metalMesh);
    const neonMesh = makeMesh(N, state.mats.neon, 'cb3-neon:' + b.id, true);
    if(neonMesh){
      shell.add(neonMesh);
      // Keep lights on the same LOD and transform as the luminous strips.
      for(const args of N.diffusers||[]){
        const bar=LIGHT3.bar(neonMesh,...args);
        bar.frontage=b;
      }
    }
    if (!S.empty()){
      const sx = b.signSlot ? state.mats.sign[b.signSlot.atlasIndex] : state.mats.sign[0];
      const signMesh = makeMesh(S, sx, 'cb3-sign:' + b.id, true);
      if (signMesh) shell.add(signMesh);
    }

    const rw = makeMesh(R.wall, state.mats.wall, 'cb3-roofwall:' + b.id, false);
    if (rw) roof.add(rw);
    const rm = makeMesh(R.metal, state.mats.metal, 'cb3-roofmetal:' + b.id, false);
    if (rm) roof.add(rm);
    const rg = makeMesh(R.glass, state.mats.glass, 'cb3-roofglass:' + b.id, true);
    if (rg) roof.add(rg);
    const rn = makeMesh(R.neon, state.mats.neon, 'cb3-roofneon:' + b.id, true);
    if (rn) roof.add(rn);
    const rb = makeMesh(R.beacon, state.mats.beacon, 'cb3-roofbeacon:' + b.id, true);
    if (rb) roof.add(rb);
    if (!R.sign.empty()){
      const sx = b.signSlot ? state.mats.sign[b.signSlot.atlasIndex] : state.mats.sign[0];
      const rsm = makeMesh(R.sign, sx, 'cb3-roofsign:' + b.id, true);
      if (rsm) roof.add(rsm);
    }
    if (!R.bill.empty() && b.billSlot){
      const bm = state.mats.bill[b.billSlot.atlasIndex] || state.mats.bill[0];
      if (bm){
        const rbm = makeMesh(R.bill, bm, 'cb3-roofbill:' + b.id, true);
        if (rbm) roof.add(rbm);
      }
    }

    b.shell = shell;
    b.roof = roof;
    b.lod0 = new THREE.Group();
    b.lod0.name = 'cb3-lod0:' + b.id;
    b.lod0.matrixAutoUpdate = false;
    b.lod0.add(shell);
    b.lod0.add(roof);
    b.lod0.visible = false;
    b.group.add(b.lod0);
    // 近景是按需挂到静态建筑层上的，挂载时同步一次世界矩阵。
    b.lod0.updateMatrixWorld(true);
    b.lod0Built = true;
    if(typeof CITYBREACH!=='undefined')CITYBREACH.sync(b.id,b.lod0);
    b.triangleCount += (WIN.idx.length + W.idx.length + G.idx.length + M.idx.length +
      N.idx.length + S.idx.length + R.wall.idx.length + R.metal.idx.length +
      R.glass.idx.length + R.neon.idx.length + R.sign.idx.length) / 3;
    return b.lod0;
  }

  /* =========================================================
     9. 背景天际线（世界外圈，不可进入，遮住 CITY3D 世界边界）
     ========================================================= */

  function addBgTower(sil, win, neon, x, z, w, d, h, side, rng, dim){
    const baseCols = [0x020305, 0x030508, 0x04060a, 0x020407, 0x04050a, 0x030408];
    const col = baseCols[(rng() * baseCols.length) | 0];
    const k = dim ? 0.72 : 1;
    boxC(sil, x + w * 0.5, h * 0.5, z + d * 0.5, w, h, d, col, k, 0);
    if (rng() < 0.55){
      const sw = w * (0.55 + rng() * 0.25), sd = d * (0.55 + rng() * 0.25), sh = h * (0.08 + rng() * 0.12);
      boxC(sil, x + w * 0.5, h + sh * 0.5, z + d * 0.5, sw, sh, sd, shade(col, 1.22), k, 0);
      if (rng() < 0.45) boxC(neon, x + w * 0.5, h + sh + 1.3, z + d * 0.5, 0.16, 2.6, 0.16, 0xff4a3a, 0.8, 0);
    }
    if (rng() < 0.22){
      boxC(neon, x + w * 0.5, h + 0.35, z + d * 0.5, w * 0.6, 0.12, d * 0.6, 0x6fc8e8, 0.8, 0);
    }
    const face = side === 'S' ? { nx: 0, nz: -1, rx: -1, rz: 0 } :
                 side === 'N' ? { nx: 0, nz: 1, rx: 1, rz: 0 } :
                 side === 'E' ? { nx: -1, nz: 0, rx: 0, rz: -1 } :
                                { nx: 1, nz: 0, rx: 0, rz: 1 };
    const faceW = (side === 'S' || side === 'N') ? w : d;
    const cols = clamp(Math.floor(faceW / 2.2), 1, 6);
    const rows = clamp(Math.floor(h / 3.2), 1, 16);
    const litRatio = 0.2 + rng() * 0.2;
    for (let r = 0; r < rows; r++){
      for (let c = 0; c < cols; c++){
        if (rng() > litRatio + 0.12) continue;
        const u = (c + 0.5) / cols - 0.5;
        const px = (side === 'S' || side === 'N') ? x + w * 0.5 + u * w * 0.9 : (side === 'E' ? x : x + w);
        const pz = (side === 'S' || side === 'N') ? (side === 'S' ? z : z + d) : z + d * 0.5 + u * d * 0.9;
        const y = (r + 0.55) * 3.2;
        if (y > h - 1) continue;
        const uvCell = pick(rng, rng() < 0.5 ? WIN_LIT_WARM : WIN_LIT_COOL);
        const uv = state.win.uv(uvCell);
        facadeQuad(win, px + face.nx * 0.03, y, pz + face.nz * 0.03,
          face.nx, face.nz, 1.0, 1.4, null, dim ? 0x3a4854 : 0x5a6a76, dim ? 0.45 : 0.6,
          uv.u0, uv.v0, uv.u1, uv.v1);
      }
    }
  }

  function buildBackground(city){
    const COLS = num(city.COLS, num(city.bounds && city.bounds.w, 768));
    const ROWS = num(city.ROWS, num(city.bounds && city.bounds.h, 576));
    const group = new THREE.Group();
    group.name = 'cb3-background-skyline';
    const sil = new Bucket(), win = new Bucket(), neon = new Bucket();
    const rng = rngFor(hashStr('cb3-skyline') ^ (COLS * 131 + ROWS));

    /* 外圈地面裙，避免背景塔楼悬空 */
    const skirt = 95;
    boxC(sil, COLS * 0.5, -0.35, -skirt * 0.5, COLS + skirt * 2, 0.5, skirt, 0x0d1117, 1, 0);
    boxC(sil, COLS * 0.5, -0.35, ROWS + skirt * 0.5, COLS + skirt * 2, 0.5, skirt, 0x0d1117, 1, 0);
    boxC(sil, -skirt * 0.5, -0.35, ROWS * 0.5, skirt, 0.5, ROWS + skirt * 2, 0x0d1117, 1, 0);
    boxC(sil, COLS + skirt * 0.5, -0.35, ROWS * 0.5, skirt, 0.5, ROWS + skirt * 2, 0x0d1117, 1, 0);

    function row(axis, side, offsetMin, offsetMax, stepMin, stepMax, hMin, hMax, dim){
      let t = -55;
      const end = (axis === 'x' ? COLS : ROWS) + 55;
      while (t < end){
        const w = 8 + rng() * 13, d = 8 + rng() * 12;
        const off = offsetMin + rng() * (offsetMax - offsetMin);
        const h = hMin + rng() * (hMax - hMin);
        let x, z, s;
        if (axis === 'x'){
          x = t; z = side === 'S' ? ROWS + off : -off - d;
          s = side;
        } else {
          z = t; x = side === 'E' ? COLS + off : -off - w;
          s = side;
        }
        addBgTower(sil, win, neon, x, z, w, d, h, s, rng, dim);
        t += stepMin + rng() * (stepMax - stepMin);
      }
    }
    row('x', 'S', 8, 34, 13, 25, 14, 56, false);
    row('x', 'N', 8, 34, 13, 25, 12, 48, false);
    row('y', 'E', 8, 34, 13, 25, 14, 56, false);
    row('y', 'W', 8, 34, 13, 25, 12, 48, false);
    row('x', 'S', 48, 88, 18, 34, 28, 86, true);
    row('x', 'N', 48, 88, 18, 34, 26, 76, true);
    row('y', 'E', 48, 88, 18, 34, 28, 86, true);
    row('y', 'W', 48, 88, 18, 34, 26, 76, true);

    const sm = makeMesh(sil, state.mats.bgSil, 'cb3-bg-sil', false);
    if (sm){ sm.frustumCulled = false; group.add(sm); }
    const wm = makeMesh(win, state.mats.bgWin, 'cb3-bg-win', true);
    if (wm){ wm.frustumCulled = false; group.add(wm); }
    const nm = makeMesh(neon, state.mats.bgNeon, 'cb3-bg-neon', true);
    if (nm){ nm.frustumCulled = false; group.add(nm); }

    state.bg = group;
    return group;
  }

  /* =========================================================
     10. 状态 / 构建 / LOD 调度
     ========================================================= */

  const state = {
    city: null,
    root: null,
    chunks: new Map(),
    buildings: [],
    byId: new Map(),
    mats: null,
    win: null,
    signAtlases: [],
    billAtlases: [],
    bg: null,
    farBody: null,
    farCrown: null,
    indoorId: null,
    built: false,
    sample: false,
    time: 0,
    chunkT: 0, detailDirty:false,
    lastCamX: 1e9,
    lastCamZ: 1e9,
    lastCamY: 0,
    lastLevel: -1,
    visibleChunks: 0,
    lodCounts: [0, 0, 0],
    lodQueue: [],
    buildMs: 0,
    warnings: [],
    drawCalls: 0,
    triangles: 0,
    farActive: 0,
    _m4: null,
    _m4b: null,
    _pos: null,
    _quat: null,
    _scale: null,
    _zero: null
  };

  function initTmp(){
    if (state._m4) return;
    state._m4 = new THREE.Matrix4();
    state._m4b = new THREE.Matrix4();
    state._pos = new THREE.Vector3();
    state._quat = new THREE.Quaternion();
    state._scale = new THREE.Vector3();
    state._zero = new THREE.Vector3(0, 0, 0);
  }

  function chunkKey(x, z){ return (x | 0) + ',' + (z | 0); }

  function makeChunk(gx, gz){
    const key = chunkKey(gx, gz);
    let c = state.chunks.get(key);
    if (c) return c;
    const g = new THREE.Group();
    g.name = 'cb3-chunk:' + key;
    g.matrixAutoUpdate = false;
    g.updateMatrix();
    g.visible = false;
    state.root.add(g);
    c = { key, gx, gz, group: g, buildings: [], visible: false };
    state.chunks.set(key, c);
    return c;
  }

  function makeBuildingGroup(b){
    const g = new THREE.Group();
    g.name = 'cb3-building:' + b.id;
    g.matrixAutoUpdate = false;
    g.updateMatrix();
    g.userData.cb3 = true;
    g.userData.buildingId = b.id;
    g.userData.name = b.name;
    g.userData.kind = b.kind;
    g.userData.district = b.district;
    const bcx = (b.x0 + b.x1c) * 0.5, bcy = (b.height + 14) * 0.5, bcz = (b.z0 + b.z1c) * 0.5;
    const br = Math.hypot((b.x1c - b.x0) * 0.5 + 3, bcy, (b.z1c - b.z0) * 0.5 + 3) + 2;
    g._cullSphere = new THREE.Sphere(new THREE.Vector3(bcx, bcy, bcz), br);
    g._cullCast = false;
    g._cb3Building = b;
    b.group = g;
    b.lod1 = buildLOD1(b);
    if (b.lod1) g.add(b.lod1);
    return g;
  }

  function makeFarFacadeTexture(){
    const W = 512, H = 512, cols = 8, rows = 10;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    const em = document.createElement('canvas');
    em.width = W; em.height = H;
    const e = em.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);

    const rnd = rngFor(0x5a7f13);
    const cw = W / cols, ch = H / rows;
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, '#c2bcb0');
    wg.addColorStop(1, '#928d84');
    g.fillStyle = wg; g.fillRect(0, 0, W, H);

    for (let row = 0; row < rows; row++){
      const litFlags = [];
      for (let col = 0; col < cols; col++) litFlags.push(rnd() < 0.56);
      if (litFlags.every(Boolean)) litFlags[(rnd() * cols) | 0] = false;
      if (litFlags.every(v => !v)) litFlags[(rnd() * cols) | 0] = true;
      for (let col = 0; col < cols; col++){
        const x = col * cw, y = row * ch;
        const mx = 6, my = 6.5;
        const ww = cw - mx * 2, hh = ch - my * 2;
        const lit = litFlags[col];
        const warm = rnd() < 0.72;
        g.fillStyle = 'rgba(18,22,27,.94)';
        g.fillRect(x + mx - 2.5, y + my - 2.5, ww + 5, hh + 5);
        const gg = g.createLinearGradient(0, y + my, 0, y + my + hh);
        gg.addColorStop(0, '#2c4858');
        gg.addColorStop(1, '#0b141c');
        g.fillStyle = gg; g.fillRect(x + mx, y + my, ww, hh);
        if (lit){
          const ix = x + mx + ww * 0.16, iy = y + my + hh * 0.15;
          const iw = ww * 0.68, ih = hh * 0.68;
          const lg = g.createLinearGradient(0, iy, 0, iy + ih);
          lg.addColorStop(0, warm ? '#ffe0a6' : '#dff5ff');
          lg.addColorStop(0.55, warm ? '#db9b52' : '#96c6dc');
          lg.addColorStop(1, warm ? '#83481e' : '#4a7a96');
          g.fillStyle = lg; g.fillRect(ix, iy, iw, ih);
          const eg = e.createLinearGradient(0, iy, 0, iy + ih);
          eg.addColorStop(0, warm ? '#ffd18a' : '#d8f2ff');
          eg.addColorStop(0.55, warm ? '#e29848' : '#98cce4');
          eg.addColorStop(1, warm ? '#98531e' : '#4a80a0');
          e.fillStyle = eg; e.fillRect(ix, iy, iw, ih);
        }
        g.fillStyle = 'rgba(16,20,25,.58)';
        g.fillRect(x + cw * 0.5 - 1, y + my, 2, hh);
      }
      g.fillStyle = 'rgba(14,18,22,.42)'; g.fillRect(0, row * ch, W, 2.5);
      g.fillStyle = 'rgba(232,228,218,.14)'; g.fillRect(0, row * ch + 2.5, W, 1);
    }

    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.anisotropy = 4;
    map.repeat.set(1 / (cols * 2.2), 1 / (rows * FLOOR_H));
    map._releaseCanvas = true;

    const emissive = new THREE.CanvasTexture(em);
    emissive.encoding = THREE.sRGBEncoding;
    emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
    emissive.minFilter = THREE.LinearMipmapLinearFilter;
    emissive.magFilter = THREE.LinearFilter;
    emissive.anisotropy = 4;
    emissive.repeat.set(1 / (cols * 2.2), 1 / (rows * FLOOR_H));
    emissive._releaseCanvas = true;
    return { map, emissive };
  }

  function buildFarInstances(){
    const n = state.buildings.length;
    if (!n) return;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    // 远景建筑按世界坐标平铺窗格与层高（不随盒体拉伸），并保留楼底到楼顶的轻微天光渐变。
    const p=geo.attributes.position, tones=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const sky=p.getY(i);
      tones.set([.82+.18*sky,.85+.15*sky,.89+.11*sky],i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(tones,3));
    geo.computeBoundingSphere();
    const farTex = makeFarFacadeTexture();
    const lamps = globalThis.DAY3?.view.lamps ?? 1;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x828282,
      map: farTex.map,
      emissiveMap: farTex.emissive,
      emissive: 0xffc886,
      emissiveIntensity: 0.92 * (0.04 + 0.96 * lamps),
      roughness: 0.76,
      metalness: 0.08,
      vertexColors: true
    });
    bodyMat.farFacade = true;
    window.SURFACE3?.apply(bodyMat, 'plaster');
    const body = new THREE.InstancedMesh(geo, bodyMat, n);
    body.name = 'cb3-far-bodies';
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.frustumCulled = false;
    body.castShadow = false;
    body.receiveShadow = false;
    body.userData.cb3OwnGeo = true;
    body.userData.farLOD = true;

    // 远景仍然只有两批实例。高层机房两级收分，日照方向和近景建筑一致。
    const cgeo=FORM3.loft('y',[[0,.5,.5],[.62,.5,.5],[.62,.359,.359],[1,.359,.359]],8,.14).toNonIndexed();
    cgeo.computeVertexNormals();
    const crownMat = new THREE.MeshStandardMaterial({color:0x626b72,roughness:.68,metalness:.20});
    window.SURFACE3?.apply(crownMat, 'plaster');
    const crown = new THREE.InstancedMesh(cgeo, crownMat, n);
    crown.name = 'cb3-far-crowns';
    crown.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    crown.frustumCulled = false;
    crown.castShadow = false;
    crown.receiveShadow = false;
    crown.userData.cb3OwnGeo = true;
    crown.userData.farLOD = true;

    const col = new THREE.Color();
    const crownCol = new THREE.Color();
    for (let i = 0; i < n; i++){
      const b = state.buildings[i];
      const tint = lod1Tint(b);
      col.setHex(tint);
      body.setColorAt(i, col);
      const baseCrown = shade(tint, 0.52);
      crownCol.setHex(b.kind==='hotel' ? mixHex(baseCrown, 0xb89668, 0.35) : baseCrown);
      crown.setColorAt(i, crownCol);
      state._scale.set(0, 0, 0);
      state._pos.set(0, 0, 0);
      state._m4.compose(state._pos, state._quat.identity(), state._scale);
      body.setMatrixAt(i, state._m4);
      crown.setMatrixAt(i, state._m4);
    }
    body.instanceColor.needsUpdate = true;
    crown.instanceColor.needsUpdate = true;
    state.root.add(body);
    state.root.add(crown);
    state.farBody = body;
    state.farCrown = crown;
  }

  // 按 32×32 区块构建静态内缩阴影体（内缩 9cm + 顶盖微降 6cm + FrontSide 单面裁剪），
  // 彻底根除与正片外墙/屋顶 0.000m 共面造成的阴影闪烁，并避免走动时每帧重排索引与重建 ArrayMesh。
  let caster=null, pendingIdle=null, lodCooldown=0;
  function buildCasters(){
    const m=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.FrontSide});
    const chunks=[];
    let totalIdx=0;
    for(const ck of state.chunks.values()){
      const data=new Bucket(),parts=[];
      for(const b of ck.buildings){
        const first=data.idx.length;
        for(const t of b.tiers){
          const shPoly=insetPoly(t.poly,0.035);
          const shY1=Math.max(t.y0+0.18,t.y1-0.025);
          prism(data,shPoly,t.y0,shY1,0xffffff,1,0xffffff,1);
          // 骑楼/退台悬挑底面补封底，避免仰角或低太阳光穿透底面漏光破坏阴影轮廓
          if(t.y0>0.05){
            const bStart=data.idx.length;
            capPoly(data,shPoly,t.y0,0xffffff,1);
            for(let k=bStart;k+2<data.idx.length;k+=3){
              const tmp=data.idx[k+1];data.idx[k+1]=data.idx[k+2];data.idx[k+2]=tmp;
            }
          }
        }
        if(first===data.idx.length)continue;
        parts.push({b,block:Uint32Array.from(data.idx.slice(first)),show:true});
      }
      if(!parts.length)continue;
      const mesh=makeMesh(data,m,'cb3-shadow-hull:'+ck.key,true);
      mesh.matrixAutoUpdate=false;
      mesh.updateMatrix();
      mesh.castShadow=true;
      mesh.frustumCulled=true;
      mesh._shadowOnly=true;
      ck.group.add(mesh);
      totalIdx+=data.idx.length;
      chunks.push({ck,mesh,parts,n:data.idx.length});
    }
    if(chunks.length)caster={chunks,n:totalIdx};
  }
  function prepareShadows(){
    if(!caster||!state.root?.visible)return;
    const dmg = globalThis.Tide?.damageSerial || 0;
    if (caster.lastDmg === dmg && caster.lastIndoor === state.indoorId) return;
    caster.lastDmg = dmg;
    caster.lastIndoor = state.indoorId;
    let total=0;
    for(let i=0;i<caster.chunks.length;i++){
      const c=caster.chunks[i];
      let change=false;
      for(let j=0;j<c.parts.length;j++){
        const p=c.parts[j];
        const show=!p.b.ruined && !p.b.indoor;
        if(p.show!==show){p.show=show;change=true;}
      }
      if(change){
        const geo=c.mesh.geometry;
        let n=0;
        for(let j=0;j<c.parts.length;j++){
          const p=c.parts[j];
          if(p.show){geo.index.array.set(p.block,n);n+=p.block.length;}
        }
        c.n=n;
        if(n){
          geo.index.updateRange.offset=0;geo.index.updateRange.count=n;
          geo.index.needsUpdate=true;
        }
        c.mesh.visible=n>0;
        geo.setDrawRange(0,n);
      }
      if(c.ck.visible)total+=c.n;
    }
    caster.n=total;
  }
  function resetBuild(){
    if(pendingIdle!==null)globalThis.cancelIdleCallback?.(pendingIdle);
    caster=null;pendingIdle=null;
    if (state.root){
      if (state.root.parent) state.root.parent.remove(state.root);
      const geos = new Set(), mats = new Set(), texs = new Set();
      state.root.traverse(o => {
        if (o.geometry && o.userData && o.userData.cb3OwnGeo) geos.add(o.geometry);
        if (o.material){
          const arr = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of arr) if (m) mats.add(m);
        }
      });
      for (const g of geos) g.dispose();
      for (const m of mats){
        for (const k of ['map', 'emissiveMap']){
          if (m[k]) texs.add(m[k]);
        }
        m.dispose();
      }
      for (const t of texs) t.dispose();
    }
    state.root = null;
    state.city = null;
    state.chunks.clear();
    state.buildings.length = 0;
    state.byId.clear();
    state.mats = null;
    state.win = null;
    state.signAtlases = [];
    state.billAtlases = [];
    state.bg = null;
    state.farBody = null;
    state.farCrown = null;
    state.indoorId = null;
    state.built = false;
    state.visibleChunks = 0;
    state.lodCounts = [0, 0, 0];
    state.lodQueue.length = 0;
    state.drawCalls = 0;
    state.triangles = 0;
    state.farActive = 0;
    state.lastCamY = 0;
    state.lastLevel = -1;
    state.lastLamps = null;
    state.warnings.length = 0;
  }

  function build(scene, city){
    initTmp();
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    resetBuild();
    let c = city;
    if (!c || !c.buildings){
      c = (typeof window !== 'undefined') ? window.CITY3D : null;
    }
    state.sample = !!(c && c.__sample);
    state.city = c || null;
    state.root = new THREE.Group();
    state.root.name = 'CB3-city-buildings';
    state.root.matrixAutoUpdate = false;
    state.root.updateMatrix();
    if (!c || !c.buildings){
      state.warnings.push('no city.buildings; CB3 built empty group');
      if (scene && scene.add) scene.add(state.root);
      state.built = true;
      state.buildMs = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
      return state.root;
    }

    state.win = makeWindowAtlas();
    state.buildings = normalizeCity(c);
    state.signAtlases = makeSignAtlases(state.buildings);
    state.billAtlases = makeBillboardAtlases(state.buildings);
    state.mats = makeMaterials();

    for (const b of state.buildings){
      state.byId.set(b.id, b);
      const ck = makeChunk(Math.floor(b.cx / CHUNK), Math.floor(b.cz / CHUNK));
      b.chunk = ck;
      ck.buildings.push(b);
      const g = makeBuildingGroup(b);
      ck.group.add(g);
    }
    for (const ck of state.chunks.values()){
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, hMax = 4;
      for (const b of ck.buildings){
        if (b.x0 - 3 < x0) x0 = b.x0 - 3;
        if (b.z0 - 3 < z0) z0 = b.z0 - 3;
        if (b.x1c + 3 > x1) x1 = b.x1c + 3;
        if (b.z1c + 3 > z1) z1 = b.z1c + 3;
        if (b.height + 16 > hMax) hMax = b.height + 16;
      }
      if (x0 <= x1){
        const cx = (x0 + x1) * 0.5, cy = hMax * 0.5, cz = (z0 + z1) * 0.5;
        const r = Math.hypot(x1 - cx, cy, z1 - cz) + 2;
        ck.group._cullSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r);
      }
    }

    buildFarInstances();
    buildCasters();
    if(!c.landforms)state.root.add(buildBackground(c));
    if (scene && scene.add) scene.add(state.root);
    state.built = true;
    state.buildMs = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
    return state.root;
  }

  /* =========================================================
     11. 每帧 LOD / chunk / 窗光闪烁
     ========================================================= */

  function pointToChunk(c, x, z){
    const x0 = c.gx * CHUNK, z0 = c.gz * CHUNK;
    return pointRectDist(x, z, x0, z0, x0 + CHUNK, z0 + CHUNK);
  }

  function setFarMatrix(b, active){
    if (!state._m4 || !state.farBody) return false;
    const want = !!active;
    if (b._farActive === want) return false;
    b._farActive = want;
    const i = b.farIndex;
    if (want){
      state._pos.set(b.cx, 0, b.cz);
      state._scale.set(b.w, b.height, b.d);
      state._m4.compose(state._pos, state._quat.identity(), state._scale);
      state.farBody.setMatrixAt(i, state._m4);
      if (b.highrise || b.towerish){
        const ch = Math.min(12, Math.max(1.2, b.height * 0.08));
        state._pos.set(b.cx, b.height, b.cz);
        state._scale.set(b.w * 0.56, ch, b.d * 0.56);
        state._m4b.compose(state._pos, state._quat.identity(), state._scale);
        state.farCrown.setMatrixAt(i, state._m4b);
      } else {
        state._scale.set(0, 0, 0);
        state._m4b.compose(state._zero, state._quat.identity(), state._scale);
        state.farCrown.setMatrixAt(i, state._m4b);
      }
    } else {
      state._scale.set(0, 0, 0);
      state._m4.compose(state._zero, state._quat.identity(), state._scale);
      state.farBody.setMatrixAt(i, state._m4);
      state.farCrown.setMatrixAt(i, state._m4);
    }
    return true;
  }

  function applyLOD(b, lod){
    if (lod === 0 && !b.lod0Built){
      lod = 1;
      if (!b._queued){
        b._queued = true;
        state.lodQueue.push(b);
      }
    }
    if (lod === 0){
      b.lod0.visible = true;
      b.shell.visible = !b.indoor;
      b.roof.visible = true;
      b.lod1.visible = false;
    } else if (lod === 1){
      if (b.lod0) b.lod0.visible = false;
      b.lod1.visible = true;
    } else {
      if (b.lod0) b.lod0.visible = false;
      b.lod1.visible = false;
    }
    b.lod = lod;
  }

  function updateVisibility(camX, camZ, sweepRange=0, camY=0){
    const [lodNear, lodMid, chunkView] = lodRanges(camY);
    let visChunks = 0;
    for (const c of state.chunks.values()){
      const vis = pointToChunk(c, camX, camZ) <= (sweepRange || chunkView);
      c.visible = vis;
      c.group.visible = vis;
      if (vis) visChunks++;
    }
    state.visibleChunks = visChunks;
    state.lodCounts[0] = state.lodCounts[1] = state.lodCounts[2] = 0;
    let farActive = 0, farDirty = false;
    const lod0Cands = [];
    for (const b of state.buildings){
      if ((b.ruined && !b.collapsing) || b.replaced || !b.chunk){
        b.group.visible = false;
        if (setFarMatrix(b, false)) farDirty = true;
        continue;
      }
      if (!b.chunk.visible){
        b.group.visible = false;
        const farD = pointRectDist(camX, camZ, b.x0, b.z0, b.x1c, b.z1c);
        b._dist = farD;
        const showSkyline = !b.indoor && farD <= Math.max(435, sweepRange);
        if (showSkyline) farActive++;
        if (setFarMatrix(b, showSkyline)) farDirty = true;
        continue;
      }
      b.group.visible = true;
      const d = pointRectDist(camX, camZ, b.x0, b.z0, b.x1c, b.z1c);
      b._dist = d;
      let lod;
      if (b.indoor){
        lod = 0;
      } else if (sweepRange || b.collapsing){
        // 远景共用的方盒不会跟随每栋楼的变换，保留有立面且可倾倒的楼体。
        if (!b.lod0Built && d <= lodNear + 8 && !b._queued){
          b._queued = true;
          state.lodQueue.push(b);
        }
        lod = b.lod0Built && d < lodNear ? 0 : 1;
      } else if (!b.lod0Built){
        if (d <= lodNear){ lod = 1; }
        else if (d <= lodMid){ lod = 1; }
        else lod = 2;
        if (d <= lodNear + 8 && !b._queued){
          b._queued = true;
          state.lodQueue.push(b);
        }
      } else {
        lod = b.lod;
        if (lod === 0){
          if (d > lodNear + 7) lod = d <= lodMid + 8 ? 1 : 2;
        } else if (lod === 1){
          if (d <= lodNear - 4) lod = 0;
          else if (d > lodMid + 8) lod = 2;
        } else {
          if (d <= lodMid - 8) lod = d <= lodNear - 4 ? 0 : 1;
        }
      }
      const wasLod0 = b.lod === 0;
      applyLOD(b, lod);
      state.lodCounts[b.lod]++;
      if (b.lod === 0 && !b.indoor){
        b._lod0Score = (b._dist || 0) - (wasLod0 ? 4 : 0);
        lod0Cands.push(b);
      }
      if (b.lod === 2){ farActive++; if (setFarMatrix(b, true)) farDirty = true; }
      else if (setFarMatrix(b, false)) farDirty = true;
    }
    /* LOD0 预算：超出上限时把最远的降回 LOD1（室内建筑始终保留完整外壳） */
    const cap=detailCap();
    if (lod0Cands.length > cap){
      lod0Cands.sort(function(a, b){ return (a._lod0Score || 0) - (b._lod0Score || 0); });
      for (let i = cap; i < lod0Cands.length; i++){
        const b = lod0Cands[i];
        applyLOD(b, 1);
        state.lodCounts[0]--;
        state.lodCounts[1]++;
      }
    }
    state.farActive = farActive;
    if (state.farBody){
      if (farDirty){
        state.farBody.instanceMatrix.needsUpdate = true;
        state.farCrown.instanceMatrix.needsUpdate = true;
      }
      state.farBody.visible = farActive > 0;
      state.farCrown.visible = farActive > 0;
    }
    state.chunkT = state.time;
  }

  function processQueue(budget){
    if (!state.lodQueue.length) return;
    state.lodQueue.sort((a, b) => (a._dist || 0) - (b._dist || 0));
    let n = 0;
    while (state.lodQueue.length && n < budget){
      const b = state.lodQueue.shift();
      b._queued = false;
      if (!b.ruined && !b.lod0Built && b.chunk?.visible && b._dist<=LOD_NEAR+8){
        buildLOD0(b);
        // Re-evaluate the LOD budget even if this was the last queued facade
        // and the player has stopped directly beneath its canopy.
        if(b._dist<=LOD_NEAR)state.detailDirty=true;
        n++;
      }
    }
  }

  // 近身建筑优先，其余聚合几何在两帧之间构建。每帧最多派发一次，
  // 老浏览器或一直没有空闲的设备也可以逐栋完成。远距离传送后丢弃旧队列。
  function scheduleDetail(){
    if(lodCooldown>0)lodCooldown--;
    if(!state.lodQueue.length||pendingIdle!==null)return;
    const urgent=state.lodQueue.some(b=>b._dist<9 && b.chunk?.visible);
    if(!globalThis.requestIdleCallback || urgent){
      if(!urgent && lodCooldown>0)return;
      processQueue(MAX_LOD0_PER_FRAME);
      lodCooldown=2;
      return;
    }
    pendingIdle=globalThis.requestIdleCallback(()=>{
      pendingIdle=null;
      processQueue(MAX_LOD0_PER_FRAME);
    },{timeout:90});
  }

  function flickerColor(f, on){
    if (!f.attr) return;
    const k = on ? 1 : 0.15;
    const base = f.base;
    const a = f.start * 3;
    const arr = f.attr.array;
    for (let v = 0; v < 4; v++){
      const o = a + v * 3;
      arr[o] = base[0] * k;
      arr[o + 1] = base[1] * k;
      arr[o + 2] = base[2] * k;
    }
    f.attr.needsUpdate = true;
  }

  function updateFlicker(dt){
    for (const b of state.buildings){
      if (!b.flickers.length) continue;
      if (b.lod !== 0 || !b.lod0 || !b.lod0.visible || !b.shell.visible) continue;
      for (const f of b.flickers){
        f.timer -= dt;
        if (f.timer <= 0){
          f.on = !f.on;
          f.timer = f.on ? (0.18 + f.rng() * 1.4) : (0.04 + f.rng() * 0.32);
          flickerColor(f, f.on);
        }
      }
    }
  }

  function readCamPos(cam, st){
    if (cam){
      if (cam.isCamera && cam.position) return { x: cam.position.x, z: cam.position.z };
      if (cam.position && typeof cam.position.x === 'number') return { x: cam.position.x, z: cam.position.z };
      if (typeof cam.x === 'number') return { x: cam.x, z: num(cam.z, 0) };
    }
    if (st && st.player && typeof st.player.x === 'number'){
      return { x: st.player.x, z: num(st.player.z, num(st.player.y, 0)) };
    }
    return { x: state.lastCamX, z: state.lastCamZ };
  }

  function update(dt, camera, st){
    dt = clamp(num(dt, 0.016), 0, 0.1);
    state.time += dt;
    if (!state.built) return;

    if (st && st.indoor !== undefined){
      let want;
      if (st.indoor === true){
        /* city3d 的 state.indoor 是布尔；真正进入哪栋由 building 字段给出 */
        want = (st.building && st.building.id != null) ? String(st.building.id) : state.indoorId;
      } else if (st.indoor === false || st.indoor == null){
        want = null;
      } else if (typeof st.indoor === 'object'){
        want = String(st.indoor.id || (st.indoor.building && st.indoor.building.id) || '');
      } else if (st.indoor === 'true' || st.indoor === 'false'){
        want = state.indoorId;
      } else {
        want = String(st.indoor);
      }
      if (want !== state.indoorId) api.setIndoor(want);
    }

    const sweepRange = st?.wave ? (st.camera?.far || 320) * 1.4 : 0;
    const p = (!sweepRange && st?.player && typeof st.player.x === 'number' && isFinite(st.player.x))
      ? { x: st.player.x, z: num(st.player.z, num(st.player.y, 0)) }
      : readCamPos(camera, st);
    const camY = (camera?.position && isFinite(camera.position.y)) ? camera.position.y : num(st?.player?.y, 0);
    const lv = globalThis.DAY3?.level ?? 2;
    const moved = Math.abs(p.x - state.lastCamX) + Math.abs(p.z - state.lastCamZ) > 2.2 || Math.abs(camY - state.lastCamY) > 2.0;
    const dmgSerial = globalThis.Tide?.damageSerial || 0;
    if (state.detailDirty || moved || state.lastCamX > 1e8 || sweepRange !== state.sweepRange || dmgSerial !== state.lastDmgSerial || lv !== state.lastLevel ||
        (state.lodQueue.length > 0 && state.time - state.chunkT > 0.28)){
      state.detailDirty=false;
      state.lastCamX = p.x;
      state.lastCamZ = p.z;
      state.lastCamY = camY;
      state.lastLevel = lv;
      state.sweepRange = sweepRange;
      state.lastDmgSerial = dmgSerial;
      updateVisibility(p.x, p.z, sweepRange, camY);
    }
    scheduleDetail();
    updateFlicker(dt);

    /* 霓虹/信标呼吸：共享材质统一脉动，不增加 draw call，也不是 PointLight */
    if (state.mats){
      const lamps=globalThis.DAY3?.view.lamps??1;
      const mats=state.mats;
      if (state.lastLamps == null || Math.abs(lamps - state.lastLamps) > 5e-4){
        state.lastLamps = lamps;
        mats.win.color.setRGB(.32+.85*lamps,.58+.53*lamps,.84+.16*lamps);
        mats.bgWin.color.copy(mats.win.color);
        mats.bgNeon.color.setScalar(.34+.57*lamps);
        mats.bgSil.color.setRGB(.35-.20*lamps,.43-.28*lamps,.55-.39*lamps);
        for(const k in mats.lod1)mats.lod1[k].emissiveIntensity=(k.startsWith('glass')?1.15:.95)*(.04+.96*lamps);
        if(state.farBody)state.farBody.material.emissiveIntensity=.92*(.04+.96*lamps);
      }
      const pulse = (.51+.73*lamps) * (1+Math.sin(state.time*2.1)*.065);
      state.mats.neon.color.setRGB(pulse, pulse * 0.97, pulse * 0.94);
      const bp = 0.35 + (Math.sin(state.time * 3.7) > 0.45 ? 0.65 : 0.08);
      state.mats.beacon.color.setRGB(bp, bp * 0.22, bp * 0.16);
    }
  }

  /* =========================================================
     12. 室内隐藏 / 遮挡候选
     ========================================================= */

  function setIndoor(id){
    if (id && typeof id === 'object') id = id.id;
    const want = id == null ? null : String(id);
    if (state.indoorId === want){
      return want ? state.byId.get(want) || null : null;
    }
    if (state.indoorId){
      const old = state.byId.get(state.indoorId);
      if (old){
        old.indoor = false;
        if (old.shell) old.shell.visible = true;
        if (old.lod0) old.lod0.visible = old.lod === 0;
        if (old.lod1) old.lod1.visible = old.lod === 1;
      }
    }
    state.indoorId = want;
    if (!want) return null;
    const b = state.byId.get(want);
    if (!b) return null;
    b.indoor = true;
    /* 室内需要屋顶保留；外壳（墙/窗/招牌）隐藏 */
    if (!b.lod0Built) buildLOD0(b);
    b.chunk.group.visible = true;
    b.group.visible = true;
    b.lod0.visible = true;
    if (b.shell) b.shell.visible = false;
    if (b.roof) b.roof.visible = true;
    if (b.lod1) b.lod1.visible = false;
    b.lod = 0;
    b._queued = false;
    return b;
  }

  function occludersNear(x, z, r){
    x = num(x, 0); z = num(z, 0); r = Math.max(1, num(r, 60));
    /* 防御：主控若传像素坐标，自动换算成格 */
    if (x > 2000 || z > 2000){ x /= 40; z /= 40; }
    const cand = [];
    for (const b of state.buildings){
      if (b.ruined || b.indoor || b.replaced) continue;
      if (b.height < 4) continue;
      const d = pointRectDist(x, z, b.x0, b.z0, b.x1c, b.z1c);
      if (d > r + 1.5) continue;
      const score = d - Math.min(40, b.height) * 0.025;
      cand.push({ b, d, score });
    }
    cand.sort((a, b) => a.score - b.score);
    const out = [];
    for (let i = 0; i < cand.length && out.length < 3; i++){
      const b = cand[i].b;
      if (b.group && b.group.parent) out.push(b.group);
    }
    return out;
  }

  /* =========================================================
     13. 统计
     ========================================================= */

  function visibleChain(o){
    while (o){
      if (o.visible === false) return false;
      o = o.parent;
    }
    return true;
  }

  function stats(){
    let meshes = 0, tris = 0, calls = 0, instanced = 0;
    if (state.root){
      state.root.traverse(o => {
        if (!o.isMesh || o._shadowOnly || !visibleChain(o)) return;
        meshes++;
        calls++;
        const geo = o.geometry;
        const tri = geo && geo.index ? geo.index.count / 3 : (geo && geo.attributes.position ? geo.attributes.position.count / 3 : 0);
        if (o.isInstancedMesh){
          instanced++;
          /* 只统计实际未缩到 0 的实例：由 update 里 farActive 记录 */
          tris += tri * (o.name === 'cb3-far-bodies' ? state.farActive : state.farActive);
        } else {
          tris += tri;
        }
      });
    }
    const lod0 = state.buildings.filter(b => b.lod === 0 && b.chunk && b.chunk.visible).length;
    const lod1 = state.buildings.filter(b => b.lod === 1 && b.chunk && b.chunk.visible).length;
    const lod2 = state.buildings.filter(b => b.lod === 2 && b.chunk && b.chunk.visible).length;
    let win = 0, litWin = 0, signs = 0, towers = 0, highrise = 0, landmarks = 0;
    let roofsWithDetail = 0, streetFronts = 0, billboards = 0, helipads = 0, verticalSigns = 0, setbackBuildings = 0;
    let tierMin = 99, tierMax = 0;
    const districts = {}, kinds = {}, windowModes = {}, roofTypes = {};
    for (const b of state.buildings){
      win += b.windowCount;
      litWin += b.litWindowCount || 0;
      signs += b.signSlot ? 1 : 0;
      if (b.towerish) towers++;
      if (b.highrise) highrise++;
      if (b.landmark) landmarks++;
      if ((b.roofDetail || 0) > 0) roofsWithDetail++;
      if ((b.streetDetail || 0) > 0) streetFronts++;
      if (b.hasBillboard) billboards++;
      if (b.hasHelipad) helipads++;
      if (b.vsignSlot) verticalSigns++;
      if (b.tiers && b.tiers.length >= 2) setbackBuildings++;
      if (b.highrise && b.tiers){
        tierMin = Math.min(tierMin, b.tiers.length);
        tierMax = Math.max(tierMax, b.tiers.length);
      }
      districts[b.districtKind] = (districts[b.districtKind] || 0) + 1;
      kinds[b.kind] = (kinds[b.kind] || 0) + 1;
      const wm = (b.style && b.style.window) || 'punched';
      const rt = (b.style && b.style.roof) || 'flat';
      windowModes[wm] = (windowModes[wm] || 0) + 1;
      roofTypes[rt] = (roofTypes[rt] || 0) + 1;
    }
    return {
      module: 'CB3',
      city: state.city ? (state.city.name || (state.sample ? 'sample' : 'CITY3D')) : 'none',
      sample: state.sample,
      buildings: state.buildings.length,
      towers, highrise, landmarks,
      chunks: state.chunks.size,
      visibleChunks: state.visibleChunks,
      lod0, lod1, lod2,
      lodQueue: state.lodQueue.length,
      drawCalls: calls,
      meshes,
      instancedMeshes: instanced,
      farActive: state.farActive,
      triangles: Math.round(tris),
      windows: win,
      litWindows: litWin,
      litRatio: win ? +(litWin / win).toFixed(3) : 0,
      signs,
      signAtlases: state.signAtlases.length,
      billAtlases: state.billAtlases.length,
      billboards,
      helipads,
      verticalSigns,
      roofsWithDetail,
      streetFronts,
      setbackBuildings,
      tierMin: tierMin === 99 ? 0 : tierMin,
      tierMax,
      windowModes,
      roofTypes,
      lod0Cap: detailCap(),shadowTriangles:(caster?.n||0)/3,
      facadeTextures: 20,
      indoor: state.indoorId,
      buildMs: +state.buildMs.toFixed(1),
      chunkSize: CHUNK,
      viewRadius: CHUNK_VIEW,
      lodNear: LOD_NEAR,
      lodMid: LOD_MID,
      floorH: FLOOR_H,
      districts,
      kinds,
      warnings: state.warnings.slice(0, 12)
    };
  }

  function prewarm(x, z, r){
    x = num(x, 0); z = num(z, 0); r = Math.max(1, num(r, 80));
    let n = 0;
    const list = [];
    for (const b of state.buildings){
      const d = pointRectDist(x, z, b.x0, b.z0, b.x1c, b.z1c);
      if (d <= r && !b.lod0Built) list.push({ b, d });
    }
    list.sort((a, b) => a.d - b.d);
    for (const it of list){
      buildLOD0(it.b);
      n++;
    }
    state.lodQueue.length = 0;
    for (const b of state.buildings) b._queued = false;
    return n;
  }

  function buildingAt(id){
    return id == null ? null : state.byId.get(String(id)) || null;
  }


  /* =========================================================
     14. 预览用 sample city（仅 CB3.sampleCity() 显式调用；运行时绝不使用）
     ========================================================= */

  const SAMPLE_PALETTE = {
    tower:   { base: '#1d2a36', accent: '#6fd6ff', trim: '#dfe9f2', lit: '#ffd08a', facade: 'glass' },
    office:  { base: '#26313c', accent: '#7ea8c8', trim: '#d8e2ea', lit: '#cfe4ff', facade: 'glass' },
    hotel:   { base: '#3a2e2a', accent: '#ffb45e', trim: '#e8d2b0', lit: '#ffc27a', facade: 'concrete' },
    mall:    { base: '#2c2530', accent: '#ff6f91', trim: '#e8d0c0', lit: '#ffce8a', facade: 'neon' },
    shop:    { base: '#4a3634', accent: '#d07a58', trim: '#e0c49a', lit: '#ffcf8a', facade: 'brick' },
    apartment:{ base: '#6a4636', accent: '#b07a52', trim: '#d6b48c', lit: '#ffd39a', facade: 'brick' },
    house:   { base: '#76503a', accent: '#a87450', trim: '#d2b48c', lit: '#ffd39a', facade: 'brick' },
    factory: { base: '#4d5356', accent: '#8a5a3a', trim: '#a8a496', lit: '#ffd08a', facade: 'metal' },
    warehouse:{ base: '#414c52', accent: '#5b8ca0', trim: '#a8c0c8', lit: '#cfe8ff', facade: 'metal' },
    civic:   { base: '#736e62', accent: '#aaa080', trim: '#ded4c0', lit: '#ffe0b0', facade: 'concrete' },
    hospital:{ base: '#7b7c76', accent: '#b0b4ae', trim: '#e2e4de', lit: '#e8f2ff', facade: 'concrete' },
    school:  { base: '#7a5a42', accent: '#b08458', trim: '#d8c0a0', lit: '#ffd9a0', facade: 'brick' },
    parking: { base: '#5c6064', accent: '#8fa0a8', trim: '#c0c4c0', lit: '#cfe8ff', facade: 'concrete' }
  };

  const SAMPLE_PROGRAMS = {
    tower: ['lobby', 'office', 'office', 'office', 'gym', 'club', 'restaurant', 'data', 'mechanical', 'observatory'],
    office: ['lobby', 'office', 'office', 'office', 'gym', 'club', 'mechanical', 'observatory'],
    hotel: ['lobby', 'hotel', 'hotel', 'hotel', 'restaurant', 'gym', 'club', 'mechanical', 'observatory'],
    mall: ['retail', 'retail', 'restaurant', 'retail', 'gym', 'club', 'mechanical'],
    shop: ['retail', 'retail', 'office', 'mechanical'],
    apartment: ['lobby', 'apartment', 'apartment', 'apartment', 'gym', 'mechanical'],
    house: ['lobby', 'apartment', 'apartment'],
    factory: ['industrial', 'industrial', 'industrial', 'mechanical'],
    warehouse: ['industrial', 'industrial', 'mechanical'],
    civic: ['lobby', 'office', 'office', 'club', 'mechanical'],
    hospital: ['lobby', 'medical', 'medical', 'medical', 'mechanical'],
    school: ['lobby', 'school', 'school', 'mechanical'],
    parking: ['parking', 'parking', 'parking', 'parking', 'mechanical']
  };

  const PROGRAM_LABEL = {
    lobby: '大堂', office: '办公', apartment: '住宅', hotel: '客房', retail: '零售',
    restaurant: '餐饮', gym: '健身', data: '机房', parking: '车库', mechanical: '设备',
    roof: '屋顶', industrial: '生产', medical: '医疗', school: '教学', club: '会所',
    observatory: '观景'
  };

  function sampleCity(){
    const COLS = 495, ROWS = 376;
    const buildings = [];
    const districts = [
      { id: 'oldtown', name: '旧城', kind: 'oldtown', x0: 0, y0: 0, x1: 99, y1: 94, color: '#6a4a34' },
      { id: 'downtown', name: '市中心', kind: 'downtown', x0: 145, y0: 75, x1: 320, y1: 238, color: '#2c3a48' },
      { id: 'commercial', name: '商业街', kind: 'commercial', x0: 105, y0: 240, x1: 188, y1: 330, color: '#4a3238' },
      { id: 'civic', name: '市政区', kind: 'civic', x0: 190, y0: 240, x1: 254, y1: 330, color: '#5c584c' },
      { id: 'residential', name: '住宅区', kind: 'residential', x0: 256, y0: 238, x1: 438, y1: 356, color: '#5a4034' },
      { id: 'industrial', name: '工业区', kind: 'industrial', x0: 28, y0: 28, x1: 194, y1: 174, color: '#3e4648' },
      { id: 'waterfront', name: '滨水区', kind: 'waterfront', x0: 28, y0: 298, x1: 150, y1: 372, color: '#2e4650' }
    ];

    function addB(opts){
      const {
        id, name, kind, use, district, x, z, w, d, floors: nf, landmark,
        roof, facade, window, storefront, signText, signColor, base, accent, trim, lit
      } = opts;
      const x0 = x, z0 = z, x1 = x + w - 1, z1 = z + d - 1;
      const cx = x + w * 0.5, cz = z + d * 0.5;
      const pal = SAMPLE_PALETTE[kind] || SAMPLE_PALETTE.shop;
      const programs = SAMPLE_PROGRAMS[kind] || SAMPLE_PROGRAMS.shop;
      const floors = [];
      for (let i = 0; i < nf; i++){
        const program = programs[i % programs.length] || 'office';
        floors.push({
          level: i, index: i, label: 'F' + (i + 1),
          program,
          tenant: name + ' · ' + (PROGRAM_LABEL[program] || program) + ' F' + (i + 1),
          layout: hashStr(name + ':floor:' + i) % 999983,
          enterable: true
        });
      }
      const seed = 10007 + buildings.length * 7919;
      const entrance = {
        x: Math.round(cx), y: z1 + 1, dir: 'S',
        wx: (Math.round(cx) + 0.5) * 40, wz: (z1 + 1.5) * 40
      };
      const b = {
        id, name, kind, use: use || kind, district,
        x0, y0: z0, x1, y1: z1, w, d, cx, cy: cz,
        footprint: [
          { x: x0, z: z0 }, { x: x0 + w, z: z0 },
          { x: x0 + w, z: z0 + d }, { x: x0, z: z0 + d }
        ],
        floorCount: nf, height: nf * FLOOR_H, floors,
        landmark: !!landmark,
        entrance,
        core: {
          elevator: { x: Math.round(cx), y: z1 - 3, wx: (Math.round(cx) + 0.5) * 40, wz: (z1 - 2.5) * 40 },
          stairs: { x: Math.round(cx) - 2, y: z0 + 3, wx: (Math.round(cx) - 1.5) * 40, wz: (z0 + 3.5) * 40 }
        },
        elevator: { x: Math.round(cx), y: z1 - 3, wx: (Math.round(cx) + 0.5) * 40, wz: (z1 - 2.5) * 40 },
        style: {
          facade: facade || pal.facade,
          base: base || pal.base,
          accent: accent || pal.accent,
          trim: trim || pal.trim,
          lit: lit || pal.lit,
          seed,
          window: window || (facade === 'glass' ? 'ribbon' : 'punched'),
          storefront: storefront !== undefined ? storefront : (['shop', 'mall', 'office', 'tower', 'hotel', 'civic', 'hospital'].indexOf(kind) >= 0),
          signText: signText || name,
          signColor: signColor || pal.accent,
          roof: roof || 'flat'
        }
      };
      buildings.push(b);
      return b;
    }

    /* ---- 旧城：低层砖房/小店，保留旧城肌理 ---- */
    addB({ id: 's-old-01', name: '旧城杂货', kind: 'shop', use: 'retail', district: 'oldtown', x: 10, z: 12, w: 18, d: 16, floors: 3, roof: 'flat', facade: 'brick', signText: '旧城杂货' });
    addB({ id: 's-old-02', name: '老井面馆', kind: 'shop', use: 'restaurant', district: 'oldtown', x: 40, z: 10, w: 20, d: 18, floors: 2, roof: 'tank', facade: 'brick', signText: '老井面馆' });
    addB({ id: 's-old-03', name: '青瓦宅', kind: 'house', use: 'house', district: 'oldtown', x: 72, z: 12, w: 16, d: 18, floors: 3, roof: 'garden', facade: 'brick' });
    addB({ id: 's-old-04', name: '旧城裁缝', kind: 'shop', use: 'retail', district: 'oldtown', x: 12, z: 46, w: 22, d: 20, floors: 2, roof: 'flat', facade: 'brick', signText: '旧城裁缝' });
    addB({ id: 's-old-05', name: '砖巷公寓', kind: 'apartment', use: 'apartment', district: 'oldtown', x: 48, z: 48, w: 18, d: 16, floors: 4, roof: 'tank', facade: 'brick' });
    addB({ id: 's-old-06', name: '旧城药铺', kind: 'shop', use: 'clinic', district: 'oldtown', x: 76, z: 48, w: 16, d: 18, floors: 2, roof: 'flat', facade: 'brick', signText: '旧城药铺' });

    /* ---- 市中心：12 栋高楼 + 2 商场 + 2 酒店，无厂房 ---- */
    const dx = [152, 194, 236, 278], dz = [84, 124, 164];
    const towerSpec = [
      ['s-dt-01', '环贸中心', 'tower', 'office', 30, true, 'spire'],
      ['s-dt-02', '曙光塔', 'tower', 'observation', 28, true, 'spire'],
      ['s-dt-03', '银河广场', 'tower', 'finance', 27, true, 'setback'],
      ['s-dt-04', '铁港大厦', 'office', 'finance', 26, true, 'setback'],
      ['s-dt-05', '市政塔', 'office', 'government', 25, true, 'setback'],
      ['s-dt-06', '南湾酒店', 'hotel', 'hotel', 24, true, 'setback'],
      ['s-dt-07', '云顶中心', 'tower', 'office', 22, false, 'setback'],
      ['s-dt-08', '金穗大厦', 'office', 'finance', 21, false, 'setback'],
      ['s-dt-09', '星港金融', 'tower', 'finance', 20, false, 'spire'],
      ['s-dt-10', '中央广场', 'office', 'office', 18, false, 'setback'],
      ['s-dt-11', '凯旋酒店', 'hotel', 'hotel', 16, false, 'setback'],
      ['s-dt-12', '时代中心', 'office', 'office', 14, false, 'setback']
    ];
    towerSpec.forEach((s, i) => {
      const col = i % 4, row = (i / 4) | 0;
      addB({
        id: s[0], name: s[1], kind: s[2], use: s[3], district: 'downtown',
        x: dx[col], z: dz[row], w: 34, d: 32, floors: s[4], landmark: s[5], roof: s[6],
        facade: s[2] === 'hotel' ? (i % 2 ? 'glass' : 'concrete') : (i % 3 === 0 ? 'metal' : 'glass'),
        window: 'ribbon', signText: s[1]
      });
    });
    addB({ id: 's-dt-13', name: '环宇商场', kind: 'mall', use: 'retail', district: 'downtown', x: dx[0], z: 204, w: 34, d: 32, floors: 8, roof: 'flat', facade: 'neon', signText: '环宇商场' });
    addB({ id: 's-dt-14', name: '都会影院', kind: 'mall', use: 'cinema', district: 'downtown', x: dx[1], z: 204, w: 34, d: 32, floors: 6, roof: 'flat', facade: 'neon', signText: '都会影院' });
    addB({ id: 's-dt-15', name: '天际酒店', kind: 'hotel', use: 'hotel', district: 'downtown', x: dx[2], z: 204, w: 34, d: 32, floors: 14, roof: 'setback', facade: 'concrete', signText: '天际酒店' });
    addB({ id: 's-dt-16', name: '中央百货', kind: 'mall', use: 'retail', district: 'downtown', x: dx[3], z: 204, w: 34, d: 32, floors: 7, roof: 'flat', facade: 'glass', signText: '中央百货' });

    /* ---- 商业街：零售/餐饮/影院，霓虹多 ---- */
    addB({ id: 's-cm-01', name: '南街商场', kind: 'mall', use: 'retail', district: 'commercial', x: 116, z: 246, w: 32, d: 34, floors: 6, roof: 'flat', facade: 'neon', signText: '南街商场' });
    addB({ id: 's-cm-02', name: '红灯笼酒家', kind: 'shop', use: 'restaurant', district: 'commercial', x: 154, z: 246, w: 32, d: 34, floors: 4, roof: 'flat', facade: 'brick', signText: '红灯笼酒家' });
    addB({ id: 's-cm-03', name: '光影影院', kind: 'mall', use: 'cinema', district: 'commercial', x: 116, z: 288, w: 32, d: 34, floors: 5, roof: 'flat', facade: 'neon', signText: '光影影院' });
    addB({ id: 's-cm-04', name: '街角咖啡', kind: 'shop', use: 'restaurant', district: 'commercial', x: 154, z: 288, w: 32, d: 34, floors: 3, roof: 'flat', facade: 'concrete', signText: '街角咖啡' });

    /* ---- 市政区：医院/图书馆/市政厅/学校 ---- */
    addB({ id: 's-cv-01', name: '市立医院', kind: 'hospital', use: 'hospital', district: 'civic', x: 194, z: 248, w: 26, d: 34, floors: 6, roof: 'flat', facade: 'concrete', signText: '市立医院' });
    addB({ id: 's-cv-02', name: '市图书馆', kind: 'civic', use: 'library', district: 'civic', x: 226, z: 248, w: 24, d: 34, floors: 4, roof: 'flat', facade: 'concrete', signText: '市图书馆' });
    addB({ id: 's-cv-03', name: '市政厅', kind: 'civic', use: 'government', district: 'civic', x: 194, z: 290, w: 26, d: 30, floors: 5, roof: 'flat', facade: 'concrete', signText: '市政厅' });
    addB({ id: 's-cv-04', name: '第二小学', kind: 'school', use: 'school', district: 'civic', x: 226, z: 290, w: 24, d: 30, floors: 3, roof: 'flat', facade: 'brick', signText: '第二小学' });

    /* ---- 住宅区：公寓 + 低层住宅 + 学校 + 诊所，绿化多 ---- */
    const rx = [258, 294, 330, 366], rz = [244, 284];
    for (let i = 0; i < 8; i++){
      const col = i % 4, row = (i / 4) | 0;
      addB({
        id: 's-rs-' + (i + 1), name: ['梧桐公寓', '银杏公寓', '槐荫公寓', '海棠公寓', '青松公寓', '白桦公寓', '枫林公寓', '竹里公寓'][i],
        kind: 'apartment', use: 'apartment', district: 'residential',
        x: rx[col], z: rz[row], w: 28, d: 30, floors: 5 + ((i * 3) % 5),
        roof: i % 3 === 0 ? 'setback' : (i % 3 === 1 ? 'tank' : 'flat'),
        facade: i % 2 ? 'brick' : 'concrete', signText: ['梧桐公寓', '银杏公寓', '槐荫公寓', '海棠公寓', '青松公寓', '白桦公寓', '枫林公寓', '竹里公寓'][i]
      });
    }
    for (let i = 0; i < 4; i++){
      addB({
        id: 's-house-' + (i + 1), name: ['南巷小院', '槐树人家', '青瓦小筑', '花圃住宅'][i],
        kind: 'house', use: 'house', district: 'residential',
        x: 258 + i * 32, z: 326, w: 22, d: 20, floors: 2 + (i % 2),
        roof: i % 2 ? 'tank' : 'garden', facade: 'brick',
        signText: ['南巷小院', '槐树人家', '青瓦小筑', '花圃住宅'][i]
      });
    }
    addB({ id: 's-rs-school', name: '实验中学', kind: 'school', use: 'school', district: 'residential', x: 392, z: 244, w: 30, d: 44, floors: 4, roof: 'flat', facade: 'brick', signText: '实验中学' });
    addB({ id: 's-rs-clinic', name: '社区诊所', kind: 'hospital', use: 'clinic', district: 'residential', x: 392, z: 300, w: 30, d: 30, floors: 3, roof: 'flat', facade: 'concrete', signText: '社区诊所' });

    /* ---- 工业区：大占地厂房/仓库，锯齿顶 + 烟囱 + 储罐 ---- */
    const ix = [38, 92, 146], iz = [38, 92];
    const indSpec = [
      ['s-in-01', '东岭机械厂', 'factory', 'factory', 3],
      ['s-in-02', '南港物流仓', 'warehouse', 'logistics', 2],
      ['s-in-03', '铁山铸造厂', 'factory', 'factory', 4],
      ['s-in-04', '集装箱堆场仓', 'warehouse', 'logistics', 2],
      ['s-in-05', '北岸化工厂', 'factory', 'factory', 3],
      ['s-in-06', '城南冷库', 'warehouse', 'logistics', 2]
    ];
    indSpec.forEach((s, i) => {
      const col = i % 3, row = (i / 3) | 0;
      addB({
        id: s[0], name: s[1], kind: s[2], use: s[3], district: 'industrial',
        x: ix[col], z: iz[row], w: 44, d: 46, floors: s[4],
        roof: s[2] === 'factory' ? 'saw' : 'flat', facade: 'metal',
        signText: s[1]
      });
    });

    /* ---- 滨水区：仓库/水产市场/港务 ---- */
    addB({ id: 's-wf-01', name: '北码头仓', kind: 'warehouse', use: 'port', district: 'waterfront', x: 36, z: 308, w: 34, d: 38, floors: 2, roof: 'flat', facade: 'metal', signText: '北码头仓' });
    addB({ id: 's-wf-02', name: '水产市场', kind: 'shop', use: 'market', district: 'waterfront', x: 74, z: 308, w: 34, d: 38, floors: 3, roof: 'saw', facade: 'metal', signText: '水产市场' });
    addB({ id: 's-wf-03', name: '港务楼', kind: 'civic', use: 'port', district: 'waterfront', x: 112, z: 336, w: 32, d: 30, floors: 4, roof: 'flat', facade: 'concrete', signText: '港务楼' });

    const roads = [
      { id: 'r-dt-n', kind: 'avenue', axis: 'x', x0: 140, y0: 76, x1: 330, y1: 76, width: 6 },
      { id: 'r-dt-s', kind: 'avenue', axis: 'x', x0: 140, y0: 238, x1: 330, y1: 238, width: 8 },
      { id: 'r-dt-w', kind: 'street', axis: 'y', x0: 146, y0: 76, x1: 146, y1: 238, width: 6 },
      { id: 'r-dt-e', kind: 'street', axis: 'y', x0: 322, y0: 76, x1: 322, y1: 238, width: 6 },
      { id: 'r-com', kind: 'street', axis: 'x', x0: 105, y0: 240, x1: 250, y1: 240, width: 6 },
      { id: 'r-civ', kind: 'street', axis: 'y', x0: 190, y0: 240, x1: 190, y1: 330, width: 6 },
      { id: 'r-res', kind: 'street', axis: 'x', x0: 250, y0: 324, x1: 438, y1: 324, width: 6 },
      { id: 'r-ind', kind: 'avenue', axis: 'x', x0: 28, y0: 86, x1: 194, y1: 86, width: 8 },
      { id: 'r-water', kind: 'street', axis: 'x', x0: 28, y0: 300, x1: 150, y1: 300, width: 6 }
    ];

    const city = {
      __sample: true,
      name: 'CB3 sample city',
      COLS, ROWS, TILE: 40, FLOOR_H,
      LEGACY: { w: 99, h: 94, x0: 0, y0: 0 },
      bounds: { x0: 0, y0: 0, x1: COLS - 1, y1: ROWS - 1, w: COLS, h: ROWS },
      districts, buildings, roads,
      districtAt: function(tx, ty){
        for (const d of districts){
          if (tx >= d.x0 && tx <= d.x1 && ty >= d.y0 && ty <= d.y1) return d;
        }
        return null;
      },
      getBuilding: function(id){ return buildings.find(b => b.id === id) || null; },
      buildingAt: function(tx, ty){
        for (const b of buildings){
          if (tx >= b.x0 && tx <= b.x1 && ty >= b.y0 && ty <= b.y1) return b;
        }
        return null;
      }
    };
    city.stats = function(){
      return {
        buildings: buildings.length,
        towers: buildings.filter(b => b.landmark || b.floors.length >= 12).length,
        floors: buildings.reduce((a, b) => a + b.floors.length, 0),
        districts: districts.map(d => ({ id: d.id, kind: d.kind, n: buildings.filter(b => b.district === d.id).length }))
      };
    };
    return city;
  }

  const api = {
    build,
    update,
    setIndoor,
    occludersNear,
    prepareShadows,
    stats,
    prewarm,
    sampleCity,
    buildingAt,
    rooftop(id){
      const b=buildingAt(id);
      if(!b || b.replaced || b.ruined || b.raw.complex)return null;
      if(!b.lod0Built){buildLOD0(b);state.detailDirty=true;}
      return b.rooftop;
    },
    doorSpec,
    facadeMaterials(){
      const m=state.mats;
      return m?[m.wall,m.glass,m.metal,m.win,m.neon,m.beacon,m.sign[0],m.bill[0],m.lod1['concrete:0']].filter(Boolean):[];
    },
    ruin(id,on){
      const b=buildingAt(id);
      if(!b)return;
      b.ruined=on;
      b.group.visible=!on && !b.replaced;
      if(on)setFarMatrix(b,false);
    },
    setReplaced(ids){
      const next=new Set(Array.isArray(ids)?ids.map(String):[]);
      let farDirty=false;
      for(const b of state.buildings){
        const hide=next.has(b.id);
        if(!!b.replaced===hide)continue;
        b.replaced=hide;
        if(hide){
          b.group.visible=false;
          if(setFarMatrix(b,false))farDirty=true;
        }
      }
      if(farDirty && state.farMesh)state.farMesh.instanceMatrix.needsUpdate=true;
      state.lastCamX=1e9;
    },
    FLOOR_H,
    LOD: { near: LOD_NEAR, mid: LOD_MID, chunk: CHUNK, view: CHUNK_VIEW },
    _debug: { state, Bucket, makeWindowAtlas, normalizeCity }
  };

  return api;
})();

if (typeof window !== 'undefined') window.CB3 = CB3;
if (typeof module !== 'undefined' && module.exports) module.exports = CB3;
