function roadMaterials(){
  const {clamp}=CityMath;
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  function asphaltTexture(){
  const S = 256;
  const c = inkCanvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#6e7176'; g.fillRect(0, 0, S, S);
  // 粗细骨料 + 轻微纵向轮胎磨损带，近看有真实沥青质感
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4){
    const x = (i / 4) % S;
    const wheel = -Math.exp(-Math.pow((x - S * 0.28) / 26, 2)) * 8
                  - Math.exp(-Math.pow((x - S * 0.72) / 26, 2)) * 8;
    const coarse = (hash(i * 0.017) - 0.5) * 40 + (hash(i * 0.071) - 0.5) * 22;
    const fleck = hash(i * 0.137) > 0.965 ? 24 : (hash(i * 0.193) < 0.035 ? -20 : 0);
    const n = coarse + fleck + wheel;
    d[i] = clamp(d[i] + n, 28, 168);
    d[i + 1] = clamp(d[i + 1] + n, 28, 168);
    d[i + 2] = clamp(d[i + 2] + n * 1.04, 28, 172);
  }
  g.putImageData(img, 0, 0);
  // 沥青修补接缝与裂纹（边界回绕，避免拼接缝）
  for (let i = 0; i < 14; i++){
    let x = hash(i * 3.1) * S, y = hash(i * 7.7) * S;
    const path = [[x,y]];
    for (let k = 0; k < 6; k++){
      x += (hash(i * 11 + k) - 0.5) * 32;
      y += (hash(i * 17 + k) - 0.5) * 32;
      path.push([x,y]);
    }
    for(let dz=-S;dz<=S;dz+=S)for(let dx=-S;dx<=S;dx+=S){
      // 浅色磨损边 + 深色沥青灌缝
      g.strokeStyle = 'rgba(155,158,162,.14)';
      g.lineWidth = 2.1;
      g.beginPath(); g.moveTo(path[0][0]+dx,path[0][1]+dz);
      for(let k=1;k<path.length;k++)g.lineTo(path[k][0]+dx,path[k][1]+dz);
      g.stroke();
      g.strokeStyle = 'rgba(14,16,20,.56)';
      g.lineWidth = 1.05;
      g.beginPath(); g.moveTo(path[0][0]+dx,path[0][1]+dz);
      for(let k=1;k<path.length;k++)g.lineTo(path[k][0]+dx,path[k][1]+dz);
      g.stroke();
    }
  }
  // 湿斑与油渍
  for (let i = 0; i < 9; i++){
    const x = hash(i * 5.3) * S, y = hash(i * 9.1) * S;
    const r = 16 + hash(i * 13.7) * 44;
    for(let v=y-S;v<S+r;v+=S)for(let u=x-S;u<S+r;u+=S){
      if(u < -r || v < -r)continue;
      const grd = g.createRadialGradient(u, v, 1, u, v, r);
      grd.addColorStop(0, 'rgba(18,22,28,.24)');
      grd.addColorStop(1, 'rgba(18,22,28,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(u, v, r, 0, 6.2832); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  return t;
  }

  function concreteTexture(){
  const S = 256;
  const c = inkCanvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#a4a5a0'; g.fillRect(0, 0, S, S);
  const img = g.getImageData(0, 0, S, S), d = img.data;
  // 四乘四对称方砖：十字路口与建筑门前通道 90° 交汇时砖向、尺度完全一致，不产生错位断缝
  const slab=S/4;
  const cast=Array.from({length:16},(_,i)=>(hash(i+109)-.5)*14);
  const warm=Array.from({length:16},(_,i)=>(hash(i+211)-.5)*4.5);
  for (let i = 0; i < d.length; i += 4){
    const x=(i/4)%S,y=Math.floor(i/(4*S)),u=x%slab,v=y%slab;
    const id=Math.floor(x/slab)+4*Math.floor(y/slab);
    const edge=Math.min(u,v,slab-u-1,slab-v-1);
    const bevel=edge===0?-44:edge===1?-12:edge===2?10:edge===3?4:0;
    const n = (hash(i * 0.013) - 0.5) * 18 + (hash(i * 0.061) - 0.5) * 10
      +cast[id]+bevel;
    d[i] = clamp(d[i] + n + warm[id], 84, 210);
    d[i + 1] = clamp(d[i + 1] + n + warm[id] * 0.4, 84, 208);
    d[i + 2] = clamp(d[i + 2] + n * 0.97 - warm[id] * 0.5, 82, 204);
  }
  g.putImageData(img, 0, 0);
  // 少量细裂纹与风化水渍
  g.strokeStyle = 'rgba(42,46,50,.26)';
  g.lineWidth = 0.8;
  for (let i = 0; i < 3; i++){
    let x = hash(i * 19.3) * S, y = hash(i * 23.7) * S;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 3; k++){
      x += (hash(i * 31 + k) - 0.5) * 22;
      y += (hash(i * 41 + k) - 0.5) * 22;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 26; i++){
    g.fillStyle = 'rgba(52,56,58,' + (0.025 + hash(i * 2.3) * 0.05).toFixed(3) + ')';
    const r = 3 + hash(i * 4.9) * 12;
    g.beginPath(); g.arc(hash(i * 8.1) * S, hash(i * 6.7) * S, r, 0, 6.2832); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  return t;
  }

  function groundTexture(){
  const S = 256;
  const c = inkCanvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#686b6f'; g.fillRect(0, 0, S, S);
  const img = g.getImageData(0, 0, S, S), d = img.data;
  // 纯有机混凝土骨料与质感；规则伸缩缝完全由着色器世界坐标统一生成，杜绝双层重影网格
  for (let i = 0; i < d.length; i += 4){
    const n = (hash(i * 0.011) - 0.5) * 26 + (hash(i * 0.053) - 0.5) * 12;
    d[i] = clamp(d[i] + n, 32, 142);
    d[i + 1] = clamp(d[i + 1] + n, 32, 142);
    d[i + 2] = clamp(d[i + 2] + n * 1.02, 34, 146);
  }
  g.putImageData(img, 0, 0);
  // 轻微风化水斑与细裂纹（边界回绕）
  g.strokeStyle = 'rgba(26,30,34,.28)';
  g.lineWidth = 0.85;
  for (let i = 0; i < 5; i++){
    let x = hash(i * 9.7) * S, y = hash(i * 15.1) * S;
    const path = [[x, y]];
    for (let k = 0; k < 4; k++){
      x += (hash(i * 21 + k) - 0.5) * 24;
      y += (hash(i * 29 + k) - 0.5) * 24;
      path.push([x, y]);
    }
    for (let dz = -S; dz <= S; dz += S) for (let dx = -S; dx <= S; dx += S){
      g.beginPath(); g.moveTo(path[0][0] + dx, path[0][1] + dz);
      for (let k = 1; k < path.length; k++) g.lineTo(path[k][0] + dx, path[k][1] + dz);
      g.stroke();
    }
  }
  for (let i = 0; i < 12; i++){
    const x = hash(i * 3.7) * S, y = hash(i * 8.3) * S, r = 12 + hash(i * 5.1) * 40;
    for (let v = y - S; v < S + r; v += S) for (let u = x - S; u < S + r; u += S){
      if (u < -r || v < -r) continue;
      const grd = g.createRadialGradient(u, v, 1, u, v, r);
      grd.addColorStop(0, 'rgba(28,34,38,.18)');
      grd.addColorStop(1, 'rgba(28,34,38,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(u, v, r, 0, 6.2832); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  return t;
  }

  /* ---------- 材质 ---------- */
  const asphalt = asphaltTexture();
  const concrete = concreteTexture();
  const ground = groundTexture();
  const mats = {
    asphalt: new THREE.MeshStandardMaterial({
      map: asphalt, vertexColors: true, roughness: 0.42, metalness: 0.10,
      color: 0x808080
    }),
    deck: new THREE.MeshStandardMaterial({
      map: asphalt, vertexColors: true, roughness: 0.76, metalness: 0.03,
      color: 0x707070
    }),
    walk: new THREE.MeshStandardMaterial({
      map: concrete, vertexColors: true, roughness: 0.62, metalness: 0.03,
      color: 0x9a9a9a
    }),
    curb: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.78, metalness: 0.0
    }),
    paint: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.51, metalness: 0.34
    }),
    leaf: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.88, metalness: 0.0
    }),
    mark: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.56, metalness: 0.0
    }),
    base: new THREE.MeshStandardMaterial({
      map: ground, color: 0x454a51, roughness: 0.78, metalness: 0.0
    }),
    coarse: new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, side: THREE.FrontSide
    }),
    sign: new THREE.MeshBasicMaterial({
      map: null, side: THREE.FrontSide, transparent: false
    }),
    glow: new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.92,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  };
  SURFACE3.group(mats,{asphalt:'asphalt',deck:'asphalt',walk:'stone',curb:'stone',
    mark:'stone',paint:'metal',base:'plaster',leaf:'foliage'});
  mats.asphalt.tideSurface.gutter=true;
  return {mats};
}
