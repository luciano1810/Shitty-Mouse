const StreetMesh = (() => {
  'use strict';
  const PI = Math.PI, TAU = 2*PI;
  function matrices(){
    return {
      Y_AXIS:new THREE.Vector3(0,1,0), X_AXIS:new THREE.Vector3(1,0,0), Z_AXIS:new THREE.Vector3(0,0,1),
      _qYaw:new THREE.Quaternion(), _qSwing:new THREE.Quaternion(), _qTmp:new THREE.Quaternion(),
      _v:new THREE.Vector3(), _sv:new THREE.Vector3(), _m:new THREE.Matrix4()
    };
  }
  /* ---------------- 程序化贴图 ---------------- */
  function busSignTexture(){
    const c = document.createElement('canvas');
    c.width = 256; c.height = 112;
    const g = c.getContext('2d');
    g.fillStyle = '#122838'; g.fillRect(0, 0, 256, 112);
    g.strokeStyle = '#ffd68a'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 102);
    /* 公交车图标 */
    g.fillStyle = '#ffd68a';
    g.fillRect(26, 26, 92, 52);
    g.fillStyle = '#122838';
    g.fillRect(34, 34, 32, 22);
    g.fillRect(72, 34, 38, 22);
    g.fillStyle = '#ffd68a';
    g.fillRect(34, 60, 70, 8);
    g.beginPath(); g.arc(48, 82, 9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(96, 82, 9, 0, Math.PI * 2); g.fill();
    /* 文字 */
    g.fillStyle = '#f4fbff';
    g.font = '600 34px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textBaseline = 'middle';
    g.fillText('BUS', 136, 46);
    g.fillStyle = '#8fe3ff';
    g.font = '600 20px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText('公交站', 136, 78);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 2;
    return tex;
  }

  function radialTex(size, center, edge){
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, center);
    grd.addColorStop(0.55, center.replace(/[\d.]+\)$/, '0.45)'));
    grd.addColorStop(1, edge);
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(cv);
    t.needsUpdate = true;
    return t;
  }

  /* ---------------- 几何工具 ---------------- */
  function paintGeo(g, color){
    const c = (color && color.isColor) ? color : new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++){
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }
  function boxGeo(w, h, d, color, x, y, z){
    let g=Math.min(w,h,d)>.018&&Math.max(w,h,d)>.065
      ? FORM3.bevel(w,h,d).clone() : new THREE.BoxGeometry(w,h,d);
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    g = g.toNonIndexed();
    return paintGeo(g, color);
  }
  function cylGeo(r, h, seg, color, x, y, z, axisX){
    let g = new THREE.CylinderGeometry(r, r, h, seg);
    if (axisX) g.rotateZ(PI / 2);
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    g = g.toNonIndexed();
    return paintGeo(g, color);
  }
  function sphereGeo(r, ws, hs, color, x, y, z){
    let g = new THREE.SphereGeometry(r, ws, hs);
    if (x || y || z) g.translate(x || 0, y || 0, z || 0);
    g = g.toNonIndexed();
    return paintGeo(g, color);
  }
  const mergeGeos=list=>MeshKit.merge(list,{withColor:true,dispose:true});
  /* =========================================================
     10. 实例矩阵写入（原生桥接可用时走跨平台 C++ TRS/车轮批量展开）
     ========================================================= */
  const _useNativeTrs = typeof __bridge === 'function';
  function trsBuf(mesh, cap){
    let a = mesh._tideTrs;
    if (!a || a.length < cap * 9) a = mesh._tideTrs = new Float32Array(cap * 9);
    return a;
  }
  function setTrs(a, idx, px, py, pz, yaw, rx, rz, sx, sy, sz){
    const o = idx * 9;
    a[o] = px; a[o+1] = py; a[o+2] = pz;
    a[o+3] = yaw; a[o+4] = rx; a[o+5] = rz;
    a[o+6] = sx; a[o+7] = sy; a[o+8] = sz;
  }
  function zeroTrs(a, idx){
    const o = idx * 9;
    a[o+6] = 0; a[o+7] = 0; a[o+8] = 0;
  }
  function bumpTrs(mesh){ mesh._tideTrsVer = (mesh._tideTrsVer || 0) + 1; }
  function lieTrs(a, idx, ox, oy, oz, destY, sinY, cosY){
    const o = idx * 9;
    const dx = a[o] - ox, dy = a[o+1] - oy, dz = a[o+2] - oz;
    const lx = cosY * dx - sinY * dz;
    const lz = sinY * dx + cosY * dz;
    a[o] = ox + cosY * lx - sinY * dy;
    a[o+1] = destY + lz;
    a[o+2] = oz - sinY * lx - cosY * dy;
    a[o+4] -= PI * 0.5;
  }

  return {matrices, busSignTexture, radialTex, boxGeo, cylGeo, sphereGeo, mergeGeos, paintGeo, _useNativeTrs, trsBuf, setTrs, zeroTrs, bumpTrs, lieTrs, PI, TAU};
})();

function streetInstances(S, {streetActors, clock, contact, inHall, tunnelHeight}) {
  const _frustum = new THREE.Frustum(), _proj = new THREE.Matrix4();
  const _sphere = new THREE.Sphere(), _dir = new THREE.Vector3();
  function prepareView(camera){
    S.camera = camera || null;
    S.viewValid = false;
    S.camYaw = null;
    if (!camera || !camera.isCamera) return;
    camera.updateMatrixWorld(true);
    _proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_proj);
    const d = camera.getWorldDirection(_dir);
    S.camYaw = Math.atan2(d.x, d.z);
    S.viewValid = true;
  }
  function inView(x, z, radius, y){
    if (!S.viewValid) return false;
    _sphere.center.set(x, y == null ? 1.1 : y, z);
    _sphere.radius = radius || 2;
    return _frustum.intersectsSphere(_sphere);
  }
  function dispose(){
    const g = S.group;
    g.removeFromParent();
    const materials=new Set(),geometry=new Set();
    g.traverse(o=>{
      if(o.geometry)geometry.add(o.geometry);
      if(o.material)for(const m of [].concat(o.material))materials.add(m);
    });
    for(const resource of [...geometry,...materials,...S.textures])resource.dispose();
  }

  const writeCars = trafficInstances(S, inView, tunnelHeight, contact);
  const writePeds = streetPeople(S, inView, streetActors, clock, inHall, contact);
  const writeFurniture = streetFurniture(S, contact);
  function draw(dt, forceStatic = false){
    writeCars(dt);
    writePeds();
    writeFurniture(forceStatic);
  }
  return {prepareView, inView, draw, writeCars, dispose};
}
