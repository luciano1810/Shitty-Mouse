/* =========================================================
   几何小工具
   ========================================================= */
function meshBox(w, h, d, mat, x, y, z){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x || 0, y === undefined ? h/2 : y, z || 0);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function meshCyl(rTop, rBot, h, seg, mat, x, y, z){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg || 8), mat);
  m.position.set(x || 0, y === undefined ? h/2 : y, z || 0);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function meshSphere(r, mat, x, y, z, seg){
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg || 10, (seg || 10) - 2), mat);
  m.position.set(x || 0, y === undefined ? r : y, z || 0);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function setShadow(obj, cast, receive){
  obj.traverse(o => {
    if (o.isMesh){
      o.castShadow = cast !== false;
      o.receiveShadow = receive !== false;
    }
  });
}

/* 软阴影圆片：贴在脚下的假阴影，任何地面都适用 */
let _shadowTex = null;
function shadowTexture(){
  if (_shadowTex) return _shadowTex;
  const c = canvas3(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64,64,8,64,64,62);
  gr.addColorStop(0, 'rgba(10,16,28,.78)');
  gr.addColorStop(.38, 'rgba(10,16,28,.52)');
  gr.addColorStop(.72, 'rgba(10,16,28,.18)');
  gr.addColorStop(1, 'rgba(10,16,28,0)');
  g.fillStyle = gr; g.fillRect(0,0,128,128);
  _shadowTex = new THREE.CanvasTexture(c);
  _shadowTex.encoding = THREE.sRGBEncoding;
  return _shadowTex;
}
function shadowBlob(size, opacity){
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: shadowTexture(), transparent: true, opacity: opacity === undefined ? .88 : opacity,
      depthWrite: false, blending: THREE.NormalBlending
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.018;
  m.renderOrder = 2;
  return m;
}

/* 加法辉光片 */
let _glowTex = null;
function glowTexture(){
  if (_glowTex) return _glowTex;
  const c = canvas3(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(.25, 'rgba(255,255,255,.62)');
  gr.addColorStop(.6, 'rgba(255,255,255,.16)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0,0,128,128);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}
function glowSprite(color, size, opacity){
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true,
    opacity: opacity === undefined ? .8 : opacity,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  sp.scale.set(size, size, 1);
  return sp;
}

/* 销毁一组模型独占的 GPU 资源。实例缓冲独立于几何，Sprite 共用同一个四边形。 */
function releaseMaterial(m){
  if(!m.__keep)m.dispose();
}
function disposeObject(obj){
  if (!obj) return;
  obj.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.isSprite && o.geometry.__keep !== true) o.geometry.dispose();
    if(Array.isArray(o.material))o.material.forEach(releaseMaterial);
    else if(o.material)releaseMaterial(o.material);
  });
}
