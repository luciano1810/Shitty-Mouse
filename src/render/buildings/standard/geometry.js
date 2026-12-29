function facadeGeometry(options){
  const {TAU}=options;
  const {clamp} = CityMath;
  const {hexOf} = ColorHex;
  const {polyArea, edgeList} = FacadeShape;
  const {windowBays} = FacadeLayout;
  // A facade can contain tens of thousands of vertices. Keep only the finished
  // attributes at Float32 precision, as in MeshKit.geometry. Positions used for
  // face normals, window layout and UVs still come from the original doubles.
  const empty=new Float32Array(0);
  function Bucket(){
    this.pos=this.nor=this.uv=this.col=empty;
    this.idx = [];
    this.n = 0;
  }
  // A street loads several facades at once. Only recycle a bucket's
  // superseded arrays, never its live contents or the packed output.
  const spare=new Map();
  function grow(bucket){
    const n=bucket.n,cap=n*2||128;
    let data=spare.get(cap);
    if(data)spare.delete(cap);
    else data={pos:new Float32Array(cap*3),nor:new Float32Array(cap*3),
      uv:new Float32Array(cap*2),col:new Float32Array(cap*3)};
    if(n){
      data.pos.set(bucket.pos);data.nor.set(bucket.nor);
      data.uv.set(bucket.uv);data.col.set(bucket.col);
      // At most one block per power of two, under 1.4 MiB in total.
      if(n<=16384)spare.set(n,{pos:bucket.pos,nor:bucket.nor,uv:bucket.uv,col:bucket.col});
    }
    bucket.pos=data.pos;bucket.nor=data.nor;bucket.uv=data.uv;bucket.col=data.col;
  }
  Bucket.prototype.vert = function(x, y, z, nx, ny, nz, u, v, r, g, b){
    const i=this.n*3,j=this.n*2;
    if(i===this.pos.length)grow(this);
    this.pos[i]=x;this.pos[i+1]=y;this.pos[i+2]=z;
    this.nor[i]=nx;this.nor[i+1]=ny;this.nor[i+2]=nz;
    this.uv[j]=u;this.uv[j+1]=v;
    this.col[i]=r;this.col[i+1]=g;this.col[i+2]=b;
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
  const corners=Array.from({length:8},()=>[0,0,0]);
  const faces=[
    [4,5,6,7], [1,0,3,2], // +Z, -Z
    [5,1,2,6], [0,4,7,3], // +X, -X
    [3,7,6,2], [0,1,5,4]  // +Y, -Y
  ];
  function boxC(bucket, cx, cy, cz, sx, sy, sz, hex, k, rotY, uvMode, building, topHex){
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const cos = Math.cos(rotY || 0), sin = Math.sin(rotY || 0);
    for (let i = 0; i < 8; i++){
      const x=(i&3)===1||(i&3)===2?hx:-hx,z=i<4?-hz:hz,p=corners[i];
      p[0]=cx+x*cos+z*sin;
      p[1]=cy+((i&2)?hy:-hy);
      p[2]=cz-x*sin+z*cos;
    }
    const c = col3(hex, k);
    for (let f = 0; f < faces.length; f++){
      const q = faces[f];
      const a=corners[q[0]],b=corners[q[1]],cc=corners[q[2]],d=corners[q[3]];
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = cc[0] - a[0], e2y = cc[1] - a[1], e2z = cc[2] - a[2];
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
      // 中景外墙按真实开间计数。负值标记同批次里的屋顶和非窗构件。
      if (uvMode === 'plain' || (uvMode === 'facade' && f >= 4)){
        u0=u1=-1;
      } else if (uvMode === 'facade'){
        u1=windowBays(building,f<2?sx:sz);
        // 退台中心与远景实例的原点相同。灯位相位用整数，切档时不会重新选灯。
        v0=v1=(Math.round(cx*4)*13+Math.round(cz*4)*37)&1023;
      }
      const fc3 = (f === 4 && topHex != null) ? col3(topHex, k) : c;
      bucket.quad(
        a[0], a[1], a[2], b[0], b[1], b[2], cc[0], cc[1], cc[2], d[0], d[1], d[2],
        u0, v0, u1, v1, fc3[0], fc3[1], fc3[2], nx, ny, nz
      );
    }
  }

  /* 水平环（女儿墙/檐口/腰线） */
  // 同一组门洞净空和防撞柱投给近景实体、中景合批和远景实例。
  function parkingPortal(b,level,emit){
    const e=b.entranceEdge;
    if(!e)return;
    const panel=(u,r,y,w,h,d,c,lamp=false)=>emit(
      b.front.x+u*e.dx/e.len+e.nx*r,y,b.front.z+u*e.dz/e.len+e.nz*r,w,h,d,c,e.rot,lamp);
    for(const s of [-1,1]){
      panel(s*1.136,-.09,1.39,.194,2.78,.57,0x293943);
      panel(s*1.136,.22,.48,.22,.96,.14,0xeeb244);
      if(level<2)for(let j=0;j<3;j++)panel(s*1.136,.294,.18+j*.30,.22,.13,.022,0x283341);
      if(!level)panel(s*.86,.32,2.56,.25,.081,.075,0x6ed7b9,true);
    }
    panel(0,.04,2.61,2.42,.27,.56,0x23343b);
    if(!level)for(let j=-4;j<=4;j++)panel(j*.242,1.41,2.9,.127,.126,.031,0xffc355);
  }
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

  function buildingGeometry(bucket){
    const n=bucket.n;
    return MeshKit.geometry({position:bucket.pos.slice(0,n*3),normal:bucket.nor.slice(0,n*3),
      uv:bucket.uv.slice(0,n*2),color:bucket.col.slice(0,n*3),index:MeshKit.indices(bucket.idx,n),box:true});
  }
  function makeMesh(bucket, material, name, noRaycast){
    if (!bucket || bucket.empty()) return null;
    const g=buildingGeometry(bucket);
    const m = new THREE.Mesh(g, material);
    m.name = name || 'cb3-mesh';
    m.castShadow = false;
    m.receiveShadow = !!(material.isMeshStandardMaterial||material.isMeshLambertMaterial||material.isMeshPhongMaterial);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m._tideBox=true;
    if (noRaycast) m.raycast = function(){};
    return m;
  }
  return {Bucket, boxC, buildingGeometry, capPoly, col3, cylBetween, cylY, facadeQuad, makeMesh, prism,
    parkingPortal,ringY};
}
