// 码头使用索引几何，船组保持局部坐标。材质与切割区间由原始批次决定。
function waterfrontKit(group,cityPart){
  const PI=Math.PI,batches={};
  const _colCache = new Map();
  function rgb(hex) {
    if (Array.isArray(hex)) return hex;
    let c = _colCache.get(hex);
    if (!c) {
      const t = new THREE.Color(hex);
      c = [t.r, t.g, t.b];
      _colCache.set(hex, c);
    }
    return c;
  }
  function jitter(hex, amt, x, y) {
    const c = rgb(hex);
    const k = 1 + (CityMath.gridNoise(x|0,y|0) - 0.5) * amt;
    return [clamp(c[0] * k, 0, 1), clamp(c[1] * k, 0, 1), clamp(c[2] * k, 0, 1)];
  }
  /* ---------------- 合批 ---------------- */
  function newBatch(name) {
    return {
      name: name, p: [], n: [], u: [], c: [], idx: [], v: 0,
      pos: [0, 0, 0], rot: [0, 0, 0], color: [1, 1, 1]
    };
  }
  function setBatch(b, x, y, z, rx, ry, rz) {
    b.pos[0] = x || 0; b.pos[1] = y || 0; b.pos[2] = z || 0;
    b.rot[0] = rx || 0; b.rot[1] = ry || 0; b.rot[2] = rz || 0;
  }
  function xf(b, x, y, z, direction=false) {
    let px = x, py = y, pz = z;
    const rz = b.rot[2];
    if (rz) {
      const s = Math.sin(rz), c = Math.cos(rz);
      const nx = px * c - py * s, ny = px * s + py * c;
      px = nx; py = ny;
    }
    const rx = b.rot[0];
    if (rx) {
      const s = Math.sin(rx), c = Math.cos(rx);
      const ny = py * c - pz * s, nz = py * s + pz * c;
      py = ny; pz = nz;
    }
    const ry = b.rot[1];
    if (ry) {
      const s = Math.sin(ry), c = Math.cos(ry);
      const nx = px * c + pz * s, nz = -px * s + pz * c;
      px = nx; pz = nz;
    }
    if(direction)return [px,py,pz];
    return [px + b.pos[0], py + b.pos[1], pz + b.pos[2]];
  }
  function vtx(b, x, y, z, nx, ny, nz, u, v, col) {
    const cc = Array.isArray(col) ? col : rgb(col);
    CITYPARTS.mark(b,b.p.length);
    b.p.push(x, y, z);
    b.n.push(nx, ny, nz);
    b.u.push(b.finish??u, v);
    b.c.push(cc[0], cc[1], cc[2]);
    return b.v++;
  }
  function quad(b, a, bb, c, d, col, uvs) {
    const ax = a[0], ay = a[1], az = a[2];
    const bx = bb[0] - ax, by = bb[1] - ay, bz = bb[2] - az;
    const cx = c[0] - ax, cy = c[1] - ay, cz = c[2] - az;
    let nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const i0 = b.v;
    vtx(b, ax, ay, az, nx, ny, nz, uvs ? uvs[0] : 0, uvs ? uvs[1] : 0, col);
    vtx(b, bb[0], bb[1], bb[2], nx, ny, nz, uvs ? uvs[2] : 1, uvs ? uvs[3] : 0, col);
    vtx(b, c[0], c[1], c[2], nx, ny, nz, uvs ? uvs[4] : 1, uvs ? uvs[5] : 1, col);
    vtx(b, d[0], d[1], d[2], nx, ny, nz, uvs ? uvs[6] : 0, uvs ? uvs[7] : 1, col);
    b.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  /* 朝上的水平面：p0(x0,z0) p1(x0,z1) p2(x1,z1) p3(x1,z0) */
  function quadUp(b, x0, z0, x1, z1, y, col, uvs) {
    quad(b, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], col, uvs);
  }
  function addBox(b, cx, cy, cz, sx, sy, sz, col, rx, ry, rz, uvScale) {
    setBatch(b, cx, cy, cz, rx, ry, rz);
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    // 船在自己的局部空间建模，只有岸上五金、堆货、围挡才属于世界坐标。
    if((b===batches.crate || b===batches.iron || b===batches.wood && sy>.21 ||
        b===batches.stone && sy>.34) && !rx && !rz)
      cityPart(cx,cz,sx,sz,cy-hy,sy,ry||0);
    const sc = uvScale == null ? 1 : uvScale;
    let p;
    function P(x, y, z) { return xf(b, x, y, z); }
    p = [P(hx, -hy, hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(hx, hy, hz)];
    quad(b, p[0], p[1], p[2], p[3], col, [0, 0, sz * sc, 0, sz * sc, sy * sc, 0, sy * sc]);
    p = [P(-hx, -hy, -hz), P(-hx, -hy, hz), P(-hx, hy, hz), P(-hx, hy, -hz)];
    quad(b, p[0], p[1], p[2], p[3], col, [0, 0, sz * sc, 0, sz * sc, sy * sc, 0, sy * sc]);
    p = [P(-hx, hy, hz), P(hx, hy, hz), P(hx, hy, -hz), P(-hx, hy, -hz)];
    quad(b, p[0], p[1], p[2], p[3], col, [0, 0, sx * sc, 0, sx * sc, sz * sc, 0, sz * sc]);
    p = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz)];
    quad(b, p[0], p[1], p[2], p[3], col, [0, 0, sx * sc, 0, sx * sc, sz * sc, 0, sz * sc]);
    p = [P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
    quad(b, p[0], p[1], p[2], p[3], col, [0, 0, sx * sc, 0, sx * sc, sy * sc, 0, sy * sc]);
    p = [P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz)];
    quad(b, p[0], p[1], p[2], p[3], col, [0, 0, sx * sc, 0, sx * sc, sy * sc, 0, sy * sc]);
    setBatch(b, 0, 0, 0, 0, 0, 0);
  }
  // 曲面的顶点按环共用，只有 UV 接缝及端盖硬边各留一份。
  // 法线与物件一同旋转，缆桩、轮胎护舷和救生圈都沿弧面受光。
  function curvedVertex(b,x,y,z,nx,ny,nz,u,v,col){
    const p=xf(b,x,y,z),n=xf(b,nx,ny,nz,true);
    return vtx(b,p[0],p[1],p[2],n[0],n[1],n[2],u,v,col);
  }
  function addCyl(b,cx,cy,cz,r0,r1,h,seg,col,rx,ry,rz){
    setBatch(b,cx,cy,cz,rx,ry,rz);
    if((b===batches.iron || b===batches.wood || b===batches.solid) && !rx && !rz){
      const d=Math.max(r0,r1)*2;
      cityPart(cx,cz,d,d,cy,h,0,true);
    }
    const slope=(r0-r1)/h,scale=1/Math.hypot(1,slope);
    for(let i=0;i<=seg;i++){
      const u=i/seg,x=Math.cos(u*TAU),z=Math.sin(u*TAU),v=b.v;
      curvedVertex(b,r0*x,0,r0*z,x*scale,slope*scale,z*scale,u,0,col);
      curvedVertex(b,r1*x,h,r1*z,x*scale,slope*scale,z*scale,u,1,col);
      if(i)b.idx.push(v-2,v-1,v+1,v-2,v+1,v);
    }
    for(const sign of [-1,1]){
      const base=b.v,r=sign>0?r1:r0,y=sign>0?h:0;
      for(let i=0;i<seg;i++){
        const a=-sign*i/seg*TAU,x=Math.cos(a),z=Math.sin(a);
        curvedVertex(b,x*r,y,z*r,0,sign,0,.5+.5*x,.5+.5*z,col);
        if(i>1)b.idx.push(base,base+i-1,base+i);
      }
    }
    setBatch(b,0,0,0);
  }
  function addSphere(b,cx,cy,cz,rx,ry,rz,seg,rings,col){
    setBatch(b,cx,cy,cz);
    const stride=seg+1;
    for(let j=0;j<=rings;j++){
      const v=j/rings,rr=Math.sin(v*PI),y=Math.cos(v*PI);
      for(let i=0;i<=seg;i++){
        const u=i/seg,x=Math.cos(u*TAU)*rr,z=Math.sin(u*TAU)*rr;
        const scale=1/Math.hypot(x/rx,y/ry,z/rz);
        const k=vtx(b,cx+x*rx,cy+y*ry,cz+z*rz,x/rx*scale,y/ry*scale,z/rz*scale,u,v,col);
        if(i&&j){
          if(j>1)b.idx.push(k-stride-1,k-stride,k);
          if(j<rings)b.idx.push(k-stride-1,k,k-1);
        }
      }
    }
    setBatch(b,0,0,0);
  }
  function addTorus(b,cx,cy,cz,R,r,seg,tube,col,rx,ry,rz){
    setBatch(b,cx,cy,cz,rx,ry,rz);
    const stride=tube+1;
    for(let i=0;i<=seg;i++){
      const u=i/seg,x=Math.cos(u*TAU),z=Math.sin(u*TAU);
      for(let j=0;j<=tube;j++){
        const v=j/tube,y=Math.sin(v*TAU),c=Math.cos(v*TAU),rr=R+c*r;
        const k=curvedVertex(b,x*rr,y*r,z*rr,x*c,y,z*c,u,v,col);
        if(i&&j)b.idx.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
      }
    }
    setBatch(b,0,0,0);
  }
  function buildBatch(b, mat, name, parent) {
    if (!b.v) return null;
    const geo=MeshKit.geometry({position:b.p,normal:b.n,uv:b.u,color:b.c,index:b.idx});
    if(!parent)CITYPARTS.finish(b,geo.attributes.position);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    (parent || group).add(mesh);
    return mesh;
  }
  function batch(name) {
    if (!batches[name]) batches[name] = newBatch(name);
    return batches[name];
  }
  return {jitter,newBatch,batch,buildBatch,quad,quadUp,
    addBox:CITYPARTS.wrap('water','dock',addBox),
    addCyl:CITYPARTS.wrap('water','bollard',addCyl),
    addSphere:CITYPARTS.wrap('water','buoy',addSphere),
    addTorus:CITYPARTS.wrap('water','lifering',addTorus)};
}
