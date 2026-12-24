function oldTownWindows(OUTDOOR,isWallChar,fx){
  let windowMat,silhouette,shatteredGlass;
  let windowSets = null;
  /* ---------- 外立面窗户 ---------- */
  function makeWindowTex(){
    const c = inkCanvas(64,96);
    const g = c.getContext('2d');
    g.fillStyle = '#0a0a0e'; g.fillRect(0, 0, 64, 96);
    /* 室内暖光：上亮下暗，靠窗一侧有一盏灯 */
    const gr = g.createLinearGradient(0, 0, 0, 96);
    gr.addColorStop(0.00, '#ffe9c2');
    gr.addColorStop(0.42, '#ffc987');
    gr.addColorStop(0.78, '#d28a44');
    gr.addColorStop(1.00, '#7a4a24');
    g.fillStyle = gr; g.fillRect(5, 5, 54, 86);
    /* 窗帘：两侧的暖色褶皱，不是整块纯色玻璃 */
    g.fillStyle = 'rgba(90,46,28,.52)';
    g.beginPath(); g.moveTo(5, 5); g.lineTo(16, 5); g.lineTo(13, 91); g.lineTo(5, 91); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(59, 5); g.lineTo(48, 5); g.lineTo(51, 91); g.lineTo(59, 91); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,214,160,.18)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++){
      g.beginPath(); g.moveTo(7 + i * 1.4, 8); g.lineTo(6 + i * 1.4, 90); g.stroke();
      g.beginPath(); g.moveTo(57 - i * 1.4, 8); g.lineTo(58 - i * 1.4, 90); g.stroke();
    }
    /* 室内剪影底子：一盏落地灯 + 桌角 */
    g.fillStyle = 'rgba(58,30,18,.42)';
    g.beginPath(); g.ellipse(22, 70, 7, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(20, 58, 4, 14);
    g.fillRect(15, 72, 16, 3);
    g.fillStyle = 'rgba(255,234,190,.55)';
    g.beginPath(); g.arc(22, 58, 6, 0, Math.PI * 2); g.fill();
    /* 窗框与横竖棂 */
    g.fillStyle = 'rgba(20,16,12,.62)';
    g.fillRect(30, 5, 3, 86);
    g.fillRect(5, 46, 54, 3);
    g.strokeStyle = 'rgba(24,20,16,.92)';
    g.lineWidth = 4;
    g.strokeRect(3, 3, 58, 90);
    /* 玻璃反光 */
    g.fillStyle = 'rgba(255,255,255,.075)';
    g.beginPath(); g.moveTo(7, 7); g.lineTo(18, 7); g.lineTo(7, 34); g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  function makeSilhouetteTex(){
    const c = inkCanvas(64,96);
    const g = c.getContext('2d');
    g.clearRect(0, 0, 64, 96);
    /* 窗内人影：半身剪影，边缘用两道更淡的轮廓拉开层次 */
    g.fillStyle = 'rgba(30,18,14,.72)';
    g.beginPath(); g.arc(40, 38, 7, 0, Math.PI * 2); g.fill();
    g.beginPath();
    g.moveTo(31, 48); g.lineTo(49, 48); g.lineTo(52, 86); g.lineTo(28, 86); g.closePath(); g.fill();
    g.fillStyle = 'rgba(20,12,10,.48)';
    g.beginPath(); g.arc(40, 38, 9.5, 0.2, Math.PI * 1.8); g.fill();
    /* 窗台上的盆栽 */
    g.fillStyle = 'rgba(26,34,22,.68)';
    g.fillRect(14, 66, 10, 8);
    g.beginPath(); g.ellipse(19, 61, 7, 9, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(14, 58, 4, 6, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(24, 57, 4, 6, 0.5, 0, Math.PI * 2); g.fill();
    return new THREE.CanvasTexture(c);
  }

  function makeShatterTex(){
    const c = inkCanvas(64,96);
    const g = c.getContext('2d');
    g.fillStyle = '#07070b'; g.fillRect(0, 0, 64, 96);
    /* 窗洞深处的一点冷光 */
    const gr = g.createRadialGradient(32, 58, 2, 32, 58, 36);
    gr.addColorStop(0, 'rgba(42,48,60,.55)');
    gr.addColorStop(1, 'rgba(4,4,7,0)');
    g.fillStyle = gr; g.fillRect(5, 5, 54, 86);
    /* 残留玻璃：沿四边的一圈锯齿 */
    g.fillStyle = 'rgba(150,190,215,.40)';
    for (let i = 0; i < 16; i++){
      const a = (i / 16) * Math.PI * 2;
      const x = 32 + Math.cos(a) * 23, y = 48 + Math.sin(a) * 35;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a + 0.5) * (4 + (i % 3) * 3), y + Math.sin(a + 0.5) * (4 + (i % 3) * 3));
      g.lineTo(x + Math.cos(a - 0.4) * 3, y + Math.sin(a - 0.4) * 3);
      g.closePath(); g.fill();
    }
    /* 裂纹 */
    g.strokeStyle = 'rgba(170,205,225,.28)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++){
      g.beginPath();
      g.moveTo(32, 48);
      let x = 32, y = 48, a = (i / 7) * Math.PI * 2;
      for (let k = 0; k < 4; k++){
        a += (hash(i, k) - 0.5) * 0.8;
        x += Math.cos(a) * (5 + hash(k, i) * 7);
        y += Math.sin(a) * (5 + hash(k, i) * 7);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(22,18,16,.95)';
    g.lineWidth = 4;
    g.strokeRect(3, 3, 58, 90);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function buildWindows(){
    const grid = MAP[0].grid;
    const items = [];
    const dirs = [
      { dx: 0, dy: 1, ry: 0,             ox: 0.5, oz: 1.006 },
      { dx: 0, dy: -1, ry: Math.PI,      ox: 0.5, oz: -0.006 },
      { dx: 1, dy: 0, ry: Math.PI / 2,   ox: 1.006, oz: 0.5 },
      { dx: -1, dy: 0, ry: -Math.PI / 2, ox: -0.006, oz: 0.5 }
    ];
    for (let y = 1; y < WORLD_H - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < WORLD_W - 1; x++){
        if (!isWallChar(row[x])) continue;
        // 老宅的墙饰单独生成，不叠加街区的外窗。
        if (x >= HOUSE.dx && x <= HOUSE.dx + HOUSE.iw &&
            y >= HOUSE.dy && y <= HOUSE.dy + 17) continue;
        for (const d of dirs){
          const nx = x + d.dx, ny = y + d.dy;
          const nch = (grid[ny] || [])[nx];
          if (!OUTDOOR.has(nch)) continue;
          const r = hash(x * 13 + d.dx * 3, y * 17 + d.dy * 5);
          if (r > 0.24) continue;
          const wy = 1.55 + hash(x, y) * 0.55;
          items.push({
            x, y, d, r, wy,
            wx: x + d.ox, wz: y + d.oz,
            nx: d.dx, nz: d.dy,
            shattered: false, silIdx: -1, idx: items.length
          });
        }
      }
    }
    if (!items.length) return null;

    if (!windowMat){
      windowMat = new THREE.MeshBasicMaterial({
        map: makeWindowTex(), transparent: true, opacity: 0.94,
        toneMapped: false, side: THREE.FrontSide, depthWrite: true
      });
    }
    windowMat.__keep=true;
    SURFACE3.apply(windowMat,'glass');
    const geo = new THREE.PlaneGeometry(0.62, 0.86);
    const base = new THREE.InstancedMesh(geo, windowMat, items.length);
    base.name = 'w3:windows';
    base.frustumCulled = false;

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    for (let i = 0; i < items.length; i++){
      const it = items[i];
      e.set(0, it.d.ry, 0);
      q.setFromEuler(e);
      m.compose(_p3(it.wx, it.wy, it.wz), q, _s3(1, 1, 1));
      base.setMatrixAt(i, m);
      const warm = 0.82 + it.r * 1.25;
      col.setRGB(warm, warm * (0.84 + hash(i, 3) * 0.14), warm * (0.68 + hash(i, 5) * 0.22));
      base.setColorAt(i, col);
    }
    base.instanceMatrix.needsUpdate = true;
    if (base.instanceColor) base.instanceColor.needsUpdate = true;

    /* 剪影层：只给一部分窗户，避免每扇窗都站着同一个人 */
    const sil = [];
    for (let i = 0; i < items.length; i++){
      if (hash(items[i].x * 31 + 5, items[i].y * 17 + 3) < 0.42) sil.push(items[i]);
    }
    let silMesh = null;
    if (sil.length){
      silhouette??=makeSilhouetteTex();
      const silMat = new THREE.MeshBasicMaterial({
        map: silhouette, transparent: true, opacity: 0.58,
        depthWrite: false, toneMapped: false, side: THREE.FrontSide
      });
      silMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.54, 0.74), silMat, sil.length);
      silMesh.name = 'w3:windowSil';
      silMesh.frustumCulled = false;
      for (let i = 0; i < sil.length; i++){
        const it = sil[i];
        it.silIdx = i;
        e.set(0, it.d.ry, 0); q.setFromEuler(e);
        m.compose(_p3(it.wx + it.nx * 0.004, it.wy, it.wz + it.nz * 0.004), q, _s3(1, 1, 1));
        silMesh.setMatrixAt(i, m);
      }
      silMesh.instanceMatrix.needsUpdate = true;
    }

    /* 碎裂窗：同一位置盖一张破窗贴图；未碎时全部缩成 0 */
    const shatterMat = new THREE.MeshBasicMaterial({
      map: shatteredGlass??=makeShatterTex(), toneMapped: false,
      side: THREE.FrontSide, depthWrite: true
    });
    const shattered = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.64, 0.88), shatterMat, items.length);
    shattered.name = 'w3:windowBroken';
    shattered.frustumCulled = false;
    shattered.visible = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < items.length; i++) shattered.setMatrixAt(i, zero);
    shattered.instanceMatrix.needsUpdate = true;

    windowSets = { base: base, sil: silMesh, broken: shattered, items: items };
    return windowSets;
  }

  /* 小工具：避免每扇窗 new Vector3 */
  let _winP = null, _winS = null;
  function _p3(x, y, z){
    if (!_winP) _winP = new THREE.Vector3();
    return _winP.set(x, y, z);
  }
  function _s3(x, y, z){
    if (!_winS) _winS = new THREE.Vector3();
    return _winS.set(x, y, z);
  }
  function shatterWindow(it, power, hideOnly){
    if (!it || it.shattered || !windowSets) return;
    it.shattered = true;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    windowSets.base.setMatrixAt(it.idx, zero);
    windowSets.base.instanceMatrix.needsUpdate = true;
    if (windowSets.sil && it.silIdx >= 0){
      windowSets.sil.setMatrixAt(it.silIdx, zero);
      windowSets.sil.instanceMatrix.needsUpdate = true;
    }
    if (!hideOnly){
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      e.set(0, it.d.ry, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(it.wx + it.nx * 0.006, it.wy, it.wz + it.nz * 0.006), q, new THREE.Vector3(1, 1, 1));
      windowSets.broken.setMatrixAt(it.idx, m);
      windowSets.broken.visible = true;
      windowSets.broken.instanceMatrix.needsUpdate = true;
    }
    fx.emitGlass(it.wx, it.wy, it.wz, it.nx, it.nz, 6 + Math.round(power * 3), power);
  }

  function shatterWindowsAtTile(t){
    if (!windowSets) return;
    for (let i = 0; i < windowSets.items.length; i++){
      const it = windowSets.items[i];
      if (it.x !== t.x || it.y !== t.y) continue;
      // 爆炸可能先于墙体同步震碎玻璃。墙消失时清掉破窗层，避免重复生成碎片。
      if (it.shattered){
        windowSets.broken.setMatrixAt(it.idx, new THREE.Matrix4().makeScale(0, 0, 0));
        windowSets.broken.instanceMatrix.needsUpdate = true;
      } else {
        shatterWindow(it, 1.0, true);
      }
    }
  }

  function shatterWindowsNear(x, z, R, power){
    if (!windowSets) return;
    let n = 0;
    for (let i = 0; i < windowSets.items.length && n < 26; i++){
      const it = windowSets.items[i];
      if (it.shattered) continue;
      const d = Math.hypot(it.wx - x, it.wz - z);
      if (d > R * 1.25 + 0.4) continue;
      const dot = ((x - it.wx) * it.nx + (z - it.wz) * it.nz) / Math.max(0.01, d);
      if (dot < -0.25) continue;
      shatterWindow(it, power * (1 - Math.min(0.7, d / Math.max(0.1, R * 1.25 + 0.4))));
      n++;
    }
  }
  function nearWindows(x,z,visit){
    if(!windowSets || x>WORLD_W+6 || z>WORLD_H+6)return;
    for(const p of windowSets.items){
      if(p.shattered||Math.abs(p.wx-x)>5||Math.abs(p.wz-z)>5)continue;
      if((x-p.wx)*p.nx+(z-p.wz)*p.nz>-.03)visit(p);
    }
  };

  function light(){
    const lamps=DAY3.view.lamps;
    if(windowMat)windowMat.color.setRGB(.37+.7*lamps,.54+.50*lamps,.82+.20*lamps);
    if(windowSets?.sil)windowSets.sil.material.opacity=.12+.6*lamps;

  }
  function build(group){
    windowSets=buildWindows();
    if(!windowSets)return [];
    group.add(windowSets.base,windowSets.broken);
    if(windowSets.sil)group.add(windowSets.sil);
    return windowSets.items;
  }
  return {build,light,nearWindows,shatterWindowsNear,shatterWindowsAtTile};
}
