// 岸距是线性单通道数据，波纹坡度和旧码头贴图沿用各自的采样空间。
function waterfrontMaterials(cityRef){
  const cache=waterfrontMaterials.cache??=new WeakMap();
  if(cache.has(cityRef))return cache.get(cityRef);
  const {COLS:worldCols,ROWS:worldRows}=cityRef;
  const {gridNoise:hash2}=CityMath,map={};
  function canvasTex(c,clamped=false){
    const t=new THREE.CanvasTexture(c);
    t.wrapS=t.wrapT=clamped?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
    t.anisotropy=4;
    t.encoding=THREE.sRGBEncoding;
    return t;
  }

  /* ---------------- 程序化贴图 ---------------- */
  // Linear, single-channel raster from the city's land mask. Cell centres lie
  // at x+.5,z+.5 metres. The native bridge expands red to RGB, without sRGB.
  function shoreMap() {
    const depth = new THREE.DataTexture(cityRef.seaDepth, worldCols, worldRows, THREE.RedFormat);
    depth.name = '潮湾 · 至岸距离';
    depth.flipY = false;
    depth.needsUpdate = true;
    return depth;
  }

  // A band of wind ripples, sampled at several angles and speeds by Godot.
  // Each mode has an integer wave vector, so the derivatives join at the
  // edges. R/G store slopes, B height and A the sharper capillary waves.
  function windRipples() {
    const size = 256, mask = size - 1, values = new Float32Array(size * size * 4);
    const sine = Float32Array.from({length:size}, (_, i) => Math.sin(TAU * i / size));
    for (let j = 0; j < 44; j++) {
      const freq = 3.1 * Math.pow(13.5, j / 43);
      const angle = (hash2(57,j) - .5) * 2.04;
      const a = Math.round(freq * Math.cos(angle)), b = Math.round(freq * Math.sin(angle));
      const start = Math.floor(hash2(81,j) * size);
      const weight = .41 / Math.sqrt(freq);
      for (let z = 0, k = 0; z < size; z++) {
        let phase = start + z * b;
        for (let x = 0; x < size; x++, phase += a) {
          const grad = sine[(phase+size/4)&mask] * weight / freq;
          const h = sine[phase&mask] * weight;
          values[k++] += grad * a;
          values[k++] += grad * b;
          values[k++] += h * 6 / freq;
          values[k++] += h * freq / 18;
        }
      }
    }
    const pixels = new Uint8ClampedArray(values.length);
    for (let i = 0; i < values.length; i++) pixels[i] = 127.5 + 82 * values[i];
    const tex = new THREE.DataTexture(new Uint8Array(pixels.buffer), size, size, THREE.RGBAFormat);
    tex.name = '潮湾 · 风浪斜率';
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  // A single indexed grid follows the final render camera, including the
  // inspection and cutscene cameras. Spacing grows from 0.4 m to 4.8 m.
  // The shader evaluates heights in world space and flattens the outer
  // band before it meets the existing harbour and horizon meshes.
  function makeStoneTex() {
    const S = 256;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#555c60'; g.fillRect(0, 0, S, S);
    const bw = 64, bh = 32;
    for (let row = 0; row < S / bh; row++) {
      for (let col = -1; col < S / bw + 1; col++) {
        const x = col * bw + (row % 2) * bw * 0.5;
        const y = row * bh;
        const k = 0.82 + hash2(col + 17, row + 31) * 0.30;
        g.fillStyle = 'rgb(' + Math.round(88 * k) + ',' + Math.round(94 * k) + ',' + Math.round(97 * k) + ')';
        g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        g.fillStyle = 'rgba(255,255,255,.05)';
        g.fillRect(x + 1.5, y + 1.5, bw - 3, 1.4);
        g.fillStyle = 'rgba(10,14,16,.20)';
        g.fillRect(x + 1.5, y + bh - 3, bw - 3, 1.5);
        for (let i = 0; i < 18; i++) {
          g.fillStyle = 'rgba(20,26,28,' + (0.04 + Math.random() * 0.10).toFixed(2) + ')';
          g.fillRect(x + Math.random() * bw, y + Math.random() * bh, 1 + Math.random() * 3, 1 + Math.random() * 2);
        }
      }
    }
    return canvasTex(c);
  }

  function makeWoodTex() {
    const S = 256;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#6b4e34'; g.fillRect(0, 0, S, S);
    const pw = 64;
    for (let i = 0; i < S / pw; i++) {
      const k = 0.82 + hash2(i, 7) * 0.28;
      g.fillStyle = 'rgb(' + Math.round(112 * k) + ',' + Math.round(82 * k) + ',' + Math.round(54 * k) + ')';
      g.fillRect(i * pw, 0, pw - 1.5, S);
      for (let j = 0; j < 42; j++) {
        const x = i * pw + Math.random() * (pw - 4);
        g.strokeStyle = 'rgba(48,32,20,' + (0.05 + Math.random() * 0.15).toFixed(2) + ')';
        g.lineWidth = 0.6 + Math.random() * 1.4;
        g.beginPath();
        g.moveTo(x, 0);
        for (let y = 0; y <= S; y += 16) g.lineTo(x + Math.sin(y * 0.07 + j) * 1.8, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(30,20,12,.28)';
      g.fillRect(i * pw + pw - 2, 0, 2, S);
    }
    return canvasTex(c);
  }

  function makePoolTex() {
    const S = 128;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    const grd = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,226,170,0.78)');
    grd.addColorStop(0.22, 'rgba(255,196,120,0.44)');
    grd.addColorStop(0.52, 'rgba(255,162,80,0.16)');
    grd.addColorStop(0.82, 'rgba(255,140,56,0.04)');
    grd.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return canvasTex(c,true);
  }
  function makeWetTex() {
    const S = 256;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#242d30'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * S, y = Math.random() * S;
      const k = 0.5 + Math.random();
      g.fillStyle = 'rgba(' + Math.round(58 * k) + ',' + Math.round(68 * k) + ',' + Math.round(70 * k) + ',' + (0.15 + Math.random() * 0.3).toFixed(2) + ')';
      g.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * S, y = Math.random() * S;
      const rx = 12 + Math.random() * 42, ry = 6 + Math.random() * 20;
      const grd = g.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
      grd.addColorStop(0, 'rgba(112,158,168,0.26)');
      grd.addColorStop(0.55, 'rgba(70,108,118,0.13)');
      grd.addColorStop(1, 'rgba(40,60,68,0)');
      g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y);
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, rx, 0, TAU); g.fill();
      g.restore();
    }
    for (let i = 0; i < 10; i++) {
      const x = 20 + Math.random() * (S - 40);
      const grd = g.createLinearGradient(x, 0, x + 8, 0);
      grd.addColorStop(0, 'rgba(255,190,110,0)');
      grd.addColorStop(0.5, 'rgba(255,190,110,' + (0.10 + Math.random() * 0.10).toFixed(2) + ')');
      grd.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = grd;
      g.fillRect(x, 30 + Math.random() * (S - 60), 8, 30 + Math.random() * 50);
    }
    return canvasTex(c);
  }

  function makeStripeTex() {
    // Two selvedged canvas patterns in the existing sRGB sampler. The
    // weave and seam highlights are baked once, never evaluated per pixel.
    const c=inkCanvas(512,128),g=c.getContext('2d');
    for(let i=0;i<16;i++){
      const u=i*32;
      g.fillStyle=i%2?'#ffebc6':i<8?'#c44830':'#136568';
      g.fillRect(u,0,32,128);
      g.fillStyle=i%2?'#d3ab76':'#ffcb78';
      g.fillRect(u+3,0,1,128);g.fillRect(u+28,0,1,128);
      g.fillStyle='rgba(41,24,18,.19)';
      g.fillRect(u,0,2,128);
      g.fillStyle='rgba(255,249,193,.14)';
      for(let j=0;j<128;j+=6)g.fillRect(u+1,j,1,3);
    }
    for(let i=0;i<128;i+=4){
      g.fillStyle='rgba(92,42,20,.043)';g.fillRect(0,i,512,1);
      g.fillStyle='rgba(255,246,212,.06)';g.fillRect(i*4,0,2,128);
    }
    return canvasTex(c);
  }

  function makeNetTex() {
    const S = 128;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.strokeStyle = 'rgba(120,155,145,.50)';
    g.lineWidth = 1.3;
    const step = 12;
    for (let i = 0; i <= S; i += step) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo((i + S) % S, S); g.stroke();
      g.beginPath(); g.moveTo(i, 0); g.lineTo((i - S + S) % S, S); g.stroke();
    }
    g.strokeStyle = 'rgba(200,220,210,.30)';
    g.lineWidth = 3;
    for (let i = 0; i <= S; i += step * 3) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo((i + S) % S, S); g.stroke();
    }
    return canvasTex(c);
  }

  function makeSignTex() {
    const W = 1024, H = 192;
    const c = inkCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#07181b'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#0d2f35'; g.fillRect(10, 10, W - 20, H - 20);
    g.strokeStyle = 'rgba(122,232,226,.55)'; g.lineWidth = 4;
    g.strokeRect(18, 18, W - 36, H - 36);
    g.fillStyle = 'rgba(255,190,110,.16)'; g.fillRect(18, 18, W - 36, 8);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '700 86px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    g.fillStyle = '#ffe7b4';
    g.shadowColor = 'rgba(255,176,84,.55)'; g.shadowBlur = 16;
    g.fillText('东港水产市场', 54, 92);
    g.shadowBlur = 0;
    g.font = '600 30px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    g.fillStyle = '#8de6e2';
    g.fillText('DONG GANG FISH MARKET', 58, 152);
    g.textAlign = 'right';
    g.fillStyle = '#ffcf86';
    g.font = '700 42px "PingFang SC","Helvetica Neue",sans-serif';
    g.fillText('活鲜 · 冰鲜 · 贝类', W - 58, 98);
    g.font = '600 24px "Helvetica Neue",sans-serif';
    g.fillStyle = 'rgba(170,232,228,.8)';
    g.fillText('PIER 3  ·  DAILY 05:00', W - 60, 154);
    return canvasTex(c,true);
  }

  function makeCrateTex() {
    const S = 128;
    const c = inkCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#7a5a3c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 20; i++) {
      g.strokeStyle = 'rgba(48,32,18,' + (0.08 + Math.random() * 0.12).toFixed(2) + ')';
      g.lineWidth = 1;
      g.beginPath();
      const y = Math.random() * S;
      g.moveTo(0, y); g.lineTo(S, y + (Math.random() - 0.5) * 4);
      g.stroke();
    }
    g.strokeStyle = 'rgba(52,36,22,.75)'; g.lineWidth = 7;
    g.strokeRect(4, 4, S - 8, S - 8);
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(8, 8); g.lineTo(S - 8, S - 8); g.stroke();
    g.fillStyle = 'rgba(225,210,180,.16)';
    g.fillRect(18, 46, 92, 36);
    g.fillStyle = 'rgba(235,220,190,.55)';
    g.font = '700 16px "Helvetica Neue",sans-serif';
    g.fillText('DONG GANG', 26, 70);
    g.font = '600 11px "Helvetica Neue",sans-serif';
    g.fillText('FISH  ·  ICE', 26, 76);
    return canvasTex(c);
  }
  /* ---------------- 材质 ---------------- */
  function makeMaterials() {
    map.waterDepth = shoreMap();
    map.waterNormal = windRipples();
    map.stoneTex = makeStoneTex();
    map.woodTex = makeWoodTex();
    map.poolTex = makePoolTex();
    map.wetTex = makeWetTex();
    map.stripeTex = makeStripeTex();
    map.netTex = makeNetTex();
    map.signTex = makeSignTex();
    map.crateTex = makeCrateTex();

    map.water = new THREE.MeshStandardMaterial({
      map: map.waterDepth, normalMap: map.waterNormal,
      roughness: .17, metalness: 0
    });
    map.water.tideSurface = {kind:'water', patch:-1};
    map.sea = map.water.clone();
    map.sea.tideSurface = {kind:'water', patch:1};
    map.bank=SURFACE3.apply(new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.89,side:THREE.DoubleSide
    }),'mixedProp');
    map.stone = new THREE.MeshStandardMaterial({
      map: map.stoneTex, vertexColors: true, roughness: 0.62, metalness: 0.10
    });
    map.wood = new THREE.MeshStandardMaterial({
      map: map.woodTex, vertexColors: true, roughness: 0.72, metalness: 0.06
    });
    map.crate = new THREE.MeshStandardMaterial({
      map: map.crateTex, vertexColors: true, roughness: 0.80, metalness: 0.05
    });
    map.iron = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.62, metalness: 0.16
    });
    map.solid = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.66, metalness: 0.12
    });
    map.rubber = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.93, metalness: 0.02
    });
    map.glass = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.14, metalness: 0.14,
      transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false
    });
    map.tank = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.12, metalness: 0.06,
      transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false
    });
    map.net = new THREE.MeshStandardMaterial({
      map: map.netTex, vertexColors: true, transparent: true, opacity: 0.46,
      alphaTest: 0.08, side: THREE.DoubleSide, roughness: 0.9, metalness: 0.0
    });
    map.life = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.55, metalness: 0.08,
      emissive: 0x2a0e04, emissiveIntensity: 0.55
    });
    map.awning = new THREE.MeshStandardMaterial({
      map: map.stripeTex, vertexColors: true, roughness: 0.88, metalness: 0.0,
      side: THREE.DoubleSide
    });
    map.wet = new THREE.MeshStandardMaterial({
      map: map.wetTex, vertexColors: true, roughness: 0.44, metalness: 0.10, emissive: 0x0b1417, emissiveIntensity: 0.9
    });
    map.glow = new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false
    });
    map.boat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.50, metalness: 0.18, side: THREE.DoubleSide
    });
    SURFACE3.group(map,{stone:'stone',wood:'wood',crate:'wood',iron:'metal',solid:'matte',
      glass:'glass',awning:'cloth',tank:'glass',net:'cloth',rubber:'rubber',life:'matte',wet:'gloss'});
    SURFACE3.apply(map.boat,'mixedProp',true);
    map.pool = new THREE.MeshBasicMaterial({
      map: map.poolTex, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, vertexColors: true, toneMapped: false, opacity: 0.64
    });
    map.sign = new THREE.MeshBasicMaterial({
      map: map.signTex, transparent: false, toneMapped: false, side: THREE.DoubleSide
    });
  }
  makeMaterials();
  cache.set(cityRef,map);
  return map;
}

// 自然岸面沿用 mixedProp 的 matte 编号。UV.y 从基值减去 0..1 的受潮程度，
// 避开做旧、焚烧等用途的正值。普通石墙不带标记，继续使用原砌缝。
waterfrontMaterials.shore=Object.freeze({sand:-64,rock:-68});

// 在斜岸与原水面相交处生成一道薄浪。外缘沉入主水面，内缘藏在沙坡下。
// UV.x 表示沿冲滩带的横向进度，UV.y 在两端为零，限定波峰可以抬升的高度。
waterfrontMaterials.swash=function(city,parent){
  const position=[],normal=[],uv=[],index=[];
  function add(a,b,profile){
    for(const [k,[offset,y,amplitude]] of profile.entries()){
      const n=position.length/3;
      for(const p of [a,b]){
        const gain=p.wash??1,step=offset+amplitude*(gain-1)*.12;
        position.push(p.x+step*p.nx,y,p.z+step*p.nz);
        normal.push(0,1,0);uv.push(2+k/(profile.length-1),amplitude*gain);
      }
      if(k)index.push(n-2,n,n-1,n-1,n,n+1);
    }
  }
  function finish(){
    if(!index.length)return;
    const geo=MeshKit.geometry({position,normal,uv,index,box:true});
    geo.boundingBox.max.y+=.07;geo.boundingSphere.radius+=.07;
    const mesh=new THREE.Mesh(geo,waterfrontMaterials(city).water);
    mesh.name='cwater:swash';mesh.matrixAutoUpdate=false;
    parent.add(mesh);
    return mesh;
  }
  return {add,finish};
};
