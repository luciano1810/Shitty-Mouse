function oldTownWeather(OUTDOOR){
  let snowGround = null, snowRoof = null, snowTex = null;
  let lastWetV = -1, lastSnowV = -1;
  let wetMesh = null, wetMat = null, wetNormal = null, puddleTex = null;
  /* 只铺在露天硬质地面：马路 / 人行道 / 露台。室内地板不长水坑 */
  const WET_KINDS = new Set(['=', 'y', 't']);
  const puddles=new Map();
  let wetT=0;
  // 所有积水贴片共用动态法线和静态地表网格。
  function wetNormalTexture(){
    /* 周期高度场 → 法线图：偏移时四边接得上，不会出现缝 */
    const N = 64;
    const c = inkCanvas(N,N);
    const g = c.getContext('2d');
    const img = g.createImageData(N, N);
    const hgt = (x, y) => {
      const u = (x % N) / N * Math.PI * 2, v = (y % N) / N * Math.PI * 2;
      return Math.sin(u * 3 + 0.7) * 0.50 + Math.sin(v * 2 + 1.9) * 0.42 +
             Math.sin((u + v) * 1.0 + 2.4) * 0.20 + Math.sin(u * 5 - v * 3) * 0.09;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
      const dx = hgt(x + 1, y) - hgt(x - 1, y);
      const dy = hgt(x, y + 1) - hgt(x, y - 1);
      const nx = -dx * 0.55, ny = -dy * 0.55, nz = 1;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      const i = (y * N + x) * 4;
      img.data[i]     = (nx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function buildPuddleTexture(){
    /* 一团不规则软边水洼：颜色比沥青更暗一点，形状靠 alpha 软掉。
       刻意不做成“圆形亮斑”——它是湿痕，不是地面光圈。 */
    const S = 128;
    const c = inkCanvas(S,S);
    const g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    const blobs = [
      [0.50, 0.51, 0.40, 0.62], [0.35, 0.45, 0.24, 0.44],
      [0.64, 0.55, 0.25, 0.40], [0.48, 0.64, 0.20, 0.30],
      [0.41, 0.36, 0.17, 0.28], [0.61, 0.38, 0.15, 0.24]
    ];
    /* 极淡的外沿水线：水洼与沥青之间有一圈亮边，才不像一块刷上去的漆 */
    g.shadowColor = 'rgba(120,150,170,.30)';
    g.shadowBlur = 3.5;
    for (const b of blobs){
      const gr = g.createRadialGradient(b[0] * S, b[1] * S, 1, b[0] * S, b[1] * S, b[2] * S);
      gr.addColorStop(0.00, 'rgba(26,32,39,' + b[3] + ')');
      gr.addColorStop(0.74, 'rgba(24,30,36,' + (b[3] * 0.96) + ')');
      gr.addColorStop(0.93, 'rgba(22,28,34,' + (b[3] * 0.50) + ')');
      gr.addColorStop(1.00, 'rgba(22,28,34,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(b[0] * S, b[1] * S, b[2] * S, 0, Math.PI * 2); g.fill();
    }
    g.shadowBlur = 0;
    g.shadowColor = 'rgba(0,0,0,0)';
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    return t;
  }

  function buildWet(root){
    const grid = MAP[0].grid;
    const pos = [], uv = [], idx = [];
    let v = 0, count = 0;
    for (let y = 1; y < WORLD_H - 1; y++){
      const row = grid[y];
      if (!row) continue;
      for (let x = 1; x < WORLD_W - 1; x++){
        const ch = row[x];
        if (!WET_KINDS.has(ch)) continue;
        /* 用格坐标做稳定采样：每次重建水坑位置一致，不会“游走” */
        const pick = hash(x * 5 + 1, y * 7 + 3);
        const lim = ch === '=' ? 0.055 : (ch === 'y' ? 0.042 : 0.022);
        if (pick > lim) continue;
        const rnd = rng3(((x * 73856093) ^ (y * 19349663) ^ 0x9e3779b9) >>> 0);
        const cx = x + 0.18 + rnd() * 0.64;
        const cz = y + 0.18 + rnd() * 0.64;
        const rad = 0.18 + rnd() * 0.22;
        const ex = 1.00 + rnd() * 0.55;
        const ez = 0.82 + rnd() * 0.40;
        puddles.set(x+y*WORLD_W,{cx,cz,rx:rad*ex,rz:rad*ez});
        /* 每个水洼贴一张 1x1 的贴片：4 个角，UV 0..1（形状靠纹理软边） */
        const base = v;
        for (let k = 0; k < 4; k++){
          const sx = (k === 0 || k === 3) ? -1 : 1;
          const sz = (k < 2) ? -1 : 1;
          pos.push(cx + sx * rad * ex, 0.0135, cz + sz * rad * ez);
          uv.push(sx < 0 ? 0 : 1, sz < 0 ? 0 : 1);
          v++;
        }
        idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
        count++;
      }
    }
    if (!count) return;
    if (!wetNormal) wetNormal = wetNormalTexture();
    if (!puddleTex) puddleTex = buildPuddleTexture();
    if (!wetMat){
      wetMat = new THREE.MeshStandardMaterial({
        map: puddleTex,
        color: 0xffffff,
        roughness: 0.55,
        metalness: 0.0,
        transparent: true,
        opacity: 0.55,
        normalMap: wetNormal,
        normalScale: new THREE.Vector2(0.16, 0.16),
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      /* 法线扰动要细：repeat 太大就是一团团“肥皂泡” */
      wetNormal.repeat.set(6, 6);
    }
    wetMat.__keep=true;
    wetMesh = new THREE.Mesh(wetGeoApply(pos, uv, idx), wetMat);
    wetMesh.name = 'wet:puddles';
    wetMesh.renderOrder = 1;
    wetMesh.receiveShadow = true;
    root.add(wetMesh);
  }

  /* 水坑几何：只建一次，回传给 Mesh 用 */
  function wetGeoApply(pos, uv, idx){
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  /* =========================================================
     雨雪外观：湿地反光 / 地面积雪 / 屋顶薄雪
     ========================================================= */
  function makeSnowTex(){
    if (snowTex) return snowTex;
    const S = 64;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    /* 斑驳的薄雪：不是一整张白纸，而是许多软边雪团 + 露出的深色缝隙 */
    for (let i = 0; i < 26; i++){
      const x = hash(i, 1) * S, y = hash(i, 2) * S;
      const r = 5 + hash(i, 3) * 15;
      const a = 0.18 + hash(i, 4) * 0.30;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0.00, 'rgba(214,228,242,' + a + ')');
      gr.addColorStop(0.62, 'rgba(188,208,228,' + (a * 0.72) + ')');
      gr.addColorStop(1.00, 'rgba(180,202,224,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    /* 被风刮开/踩掉的缝隙 */
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 14; i++){
      const x = hash(i, 8) * S, y = hash(i, 9) * S;
      const r = 3 + hash(i, 10) * 7;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,' + (0.18 + hash(i, 11) * 0.22) + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    /* 边缘软掉，平铺时不会出现硬方块 */
    const grad = g.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S * 0.52);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,.55)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = grad; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'source-over';
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    snowTex = t;
    return t;
  }

  function buildSnow(root,tiles,roofTop){
    /* 地面薄雪：只铺在露天格子，室内保持透明 */
    const SX = 2, SY = 2;
    const c = inkCanvas(WORLD_W * SX,WORLD_H * SY);
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const grid = MAP[0].grid;
    for (let y = 0; y < WORLD_H; y++){
      for (let x = 0; x < WORLD_W; x++){
        const ch = (grid[y] || [])[x];
        if (!OUTDOOR.has(ch)) continue;
        const r = hash(x * 7 + 3, y * 11 + 5);
        if (r < 0.26) continue;
        const px = x * SX, py = y * SY;
        g.fillStyle = 'rgba(159,180,204,' + (0.18 + r * 0.24) + ')';
        g.fillRect(px, py, SX, SY);
        if (r > 0.55){
          g.fillStyle = 'rgba(196,211,230,' + (0.10 + r * 0.12) + ')';
          g.fillRect(px - SX * 0.5, py + SY * 0.2, SX * 2, SY * 0.6);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0, depthWrite: false,
      toneMapped: false, side: THREE.DoubleSide
    });
    snowGround = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, WORLD_H), mat);
    snowGround.name = 'w3:snowGround';
    snowGround.rotation.x = -Math.PI / 2;
    snowGround.position.set(WORLD_W / 2, 0.0065, WORLD_H / 2);
    snowGround.renderOrder = 1;
    snowGround.visible = false;

    /* 屋顶薄雪：每格墙顶一张软边白片，一个 InstancedMesh */
    const roofMat = new THREE.MeshBasicMaterial({
      map: makeSnowTex(), color: 0x9fb4cc, transparent: true, opacity: 0,
      depthWrite: false, toneMapped: false, side: THREE.DoubleSide
    });
    const roof = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), roofMat, tiles.length);
    roof.name = 'w3:snowRoof';
    roof.frustumCulled = false;
    roof.visible = false;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < tiles.length; i++){
      const t = tiles[i];
      t.snowIdx = i;
      const x=t.x+.5,z=t.y+.5;
      p.set(x,roofTop(x,z)+.008,z);
      e.set(-Math.PI / 2, hash(t.x, t.y) * Math.PI, 0);
      q.setFromEuler(e);
      s.set(0.94 + hash(t.x + 3, t.y) * 0.12, 0.94 + hash(t.x, t.y + 4) * 0.12, 1);
      m.compose(p, q, s);
      roof.setMatrixAt(i, m);
    }
    roof.instanceMatrix.needsUpdate = true;
    snowRoof = roof;

    root.add(snowGround,roof);
  }
  function hideRoofSnow(t){
    if (!snowRoof || !t || t.snowIdx === undefined) return;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    snowRoof.setMatrixAt(t.snowIdx, m);
    snowRoof.instanceMatrix.needsUpdate = true;
  }

  function update(dt,groundMesh){
    wetT+=dt;
    const {wetness:wet,snowCover:snow,windSpeed:speed}=G.weather;
    if (wetNormal){
      const k = 0.55 + wet * 1.15 + Math.min(0.6, speed * 0.05);
      wetNormal.offset.set(wetT * 0.028 * k, wetT * 0.021 * k);
    }
    if (Math.abs(wet - lastWetV) < 0.004 && Math.abs(snow - lastSnowV) < 0.004) return;
    lastWetV = wet; lastSnowV = snow;

    if (wetMesh && wetMat){
      wetMesh.visible = wet > 0.10 && snow < 0.55;
      wetMat.opacity = (.26 + .42 * wet)*THREE.MathUtils.smoothstep(wet,.10,.36);
      wetMat.roughness = .34-.23*wet+.18*snow;
    }
    if (groundMesh && groundMesh.material){
      const mat = groundMesh.material;
      mat.roughness = snow > 0.12 ? 0.90 : (0.78 - 0.42 * wet);
      mat.metalness = snow > 0.12 ? 0.02 : (0.05 + 0.18 * wet);
      const k = 0.80 + 0.06 * snow - 0.04 * wet;
      mat.color.setRGB(k, k, k * (1 + wet * 0.02));
    }
    if (snowGround){
      snowGround.visible = snow > 0.015;
      snowGround.material.opacity = Math.min(0.40, snow * 0.42);
    }
    if (snowRoof){
      snowRoof.visible = snow > 0.015;
      snowRoof.material.opacity = Math.min(0.42, snow * 0.45);
    }
  }
  // 贴图的软边可能伸入相邻格，位置和尺寸直接复用生成水洼时的采样结果。
  function puddleAt(x,z){
    if(!wetMesh?.visible || x<0 || z<0 || x>=WORLD_W || z>=WORLD_H)return false;
    for(let j=Math.floor(z)-1;j<=Math.floor(z)+1;j++){
      for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++){
        const p=puddles.get(i+j*WORLD_W);
        if(p && ((x-p.cx)/p.rx)**2+((z-p.cz)/p.rz)**2<=1)return true;
      }
    }
    return false;
  };

  function reset(){
    if(snowGround){
      const map=snowGround.material.map;
      releaseInk(map.image);
      map.dispose();
    }
    puddles.clear();
    snowGround=snowRoof=wetMesh=null;
    lastWetV=lastSnowV=-1;
    wetT=0;
  }
  return {buildWet,buildSnow,update,hideRoofSnow,puddleAt,reset};
}
