/* =========================================================
   夜间调色板：所有 3D 模块取色都从这里来，保证同一套气氛
   ========================================================= */
const PAL3 = {
  sky:      0x0a0c14,
  fog:      0x0c0f18,
  moon:     0x9fb4e0,
  ambient:  0x2a3048,
  lamp:     0xffb45e,
  lampHi:   0xffe0a8,
  window:   0xffc478,
  neonA:    0xff5f7a,
  neonB:    0x59e0c0,
  neonC:    0x6ea8ff,
  asphalt:  0x22242c,
  sidewalk: 0x4a4a50,
  wall:     0x6d6259,
  wallDark: 0x413a35,
  wood:     0x6b4f35,
  woodDark: 0x4a3521,
  tile:     0x6f6a60,
  carpet:   0x5a3f42,
  grass:    0x33452c,
  dirt:     0x4d4830,
  board:    0x3e3327,
  metal:    0x5c6068,
  rust:     0x8a5a3c,
  cloth:    0x7a5a52,
  skin:     0xd9a97e,
  blood:    0x8c2b22,
  water:    0x2f4a58
};

/* =========================================================
   画布纹理工具
   ========================================================= */
function canvas3(w, h){
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function grain3(g, w, h, n, alpha, size, tint){
  for (let i = 0; i < n; i++){
    const x = Math.random() * w, y = Math.random() * h;
    const s = size ? size() : 1;
    g.fillStyle = (tint || 'rgba(255,255,255,') + (alpha * (0.35 + Math.random() * 0.65)) + ')';
    g.fillRect(x, y, s, s);
  }
}
function mottle3(g, w, h, colors, n, rmax, alpha){
  for (let i = 0; i < n; i++){
    const x = Math.random() * w, y = Math.random() * h;
    const r = 4 + Math.random() * (rmax || 24);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const c = colors[(Math.random() * colors.length) | 0];
    gr.addColorStop(0, c);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha === undefined ? 0.5 : alpha;
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }
}

/* =========================================================
   TX3 —— 程序化纹理仓库（带缓存）
   ========================================================= */
const TX3 = (function(){
  const cache = {};
  const MAX_ANISO = 8;

  function finish(c){
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = MAX_ANISO;
    return t;
  }

  const makers = {
    asphalt(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#23252c'; g.fillRect(0,0,256,256);
      mottle3(g, 256, 256, ['#2c2e36','#1b1d23','#33353d'], 26, 40, 0.5);
      grain3(g, 256, 256, 2600, 0.10, () => Math.random() < 0.8 ? 1 : 2);
      // 细小裂缝
      g.strokeStyle = 'rgba(12,12,16,.55)'; g.lineWidth = 1;
      for (let i=0;i<5;i++){
        let x = Math.random()*256, y = Math.random()*256;
        g.beginPath(); g.moveTo(x,y);
        for (let k=0;k<6;k++){ x += (Math.random()-0.5)*26; y += (Math.random()-0.5)*26; g.lineTo(x,y); }
        g.stroke();
      }
      return c;
    },
    sidewalk(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#4b4b52'; g.fillRect(0,0,256,256);
      // 2x2 水泥板
      g.strokeStyle = 'rgba(25,25,30,.55)'; g.lineWidth = 3;
      g.strokeRect(0,0,128,128); g.strokeRect(128,0,128,128);
      g.strokeRect(0,128,128,128); g.strokeRect(128,128,128,128);
      mottle3(g, 256, 256, ['#55555c','#414147','#5d5d64'], 22, 34, 0.5);
      grain3(g, 256, 256, 1800, 0.09, () => 1);
      return c;
    },
    wood(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#6b4f35'; g.fillRect(0,0,256,256);
      const rows = 8;
      for (let i=0;i<rows;i++){
        const y = i * 32;
        g.fillStyle = i % 2 ? '#654a31' : '#715538';
        g.fillRect(0, y, 256, 31);
        // 木纹
        g.strokeStyle = 'rgba(48,32,18,.28)'; g.lineWidth = 1;
        for (let k=0;k<7;k++){
          g.beginPath();
          const yy = y + 3 + Math.random()*24;
          g.moveTo(0, yy);
          for (let x=0;x<=256;x+=32) g.lineTo(x, yy + Math.sin(x*0.05 + k)*1.6);
          g.stroke();
        }
        g.fillStyle = 'rgba(30,20,10,.55)'; g.fillRect(0, y+30, 256, 2);
      }
      grain3(g, 256, 256, 900, 0.05, () => 1);
      return c;
    },
    board(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#3f3428'; g.fillRect(0,0,256,256);
      for (let i=0;i<7;i++){
        const y = i*37;
        g.fillStyle = i%2 ? '#41362a' : '#382e23';
        g.fillRect(0,y,256,35);
        g.fillStyle = 'rgba(20,14,9,.6)'; g.fillRect(0,y+34,256,3);
        for (let k=0;k<4;k++){
          g.strokeStyle = 'rgba(22,16,10,.4)';
          g.beginPath(); g.moveTo(0, y+6+Math.random()*24);
          g.bezierCurveTo(80, y+Math.random()*30, 170, y+Math.random()*30, 256, y+6+Math.random()*24);
          g.stroke();
        }
      }
      grain3(g, 256, 256, 700, 0.05, () => 1);
      return c;
    },
    tile(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#57524a'; g.fillRect(0,0,256,256);
      const n = 4, s = 256/n;
      for (let j=0;j<n;j++) for (let i=0;i<n;i++){
        const v = 0.9 + Math.random()*0.2;
        g.fillStyle = `rgb(${(104*v)|0},${(100*v)|0},${(92*v)|0})`;
        g.fillRect(i*s+2, j*s+2, s-4, s-4);
        g.fillStyle = 'rgba(255,255,255,.035)';
        g.fillRect(i*s+3, j*s+3, s-6, 3);
      }
      mottle3(g, 256, 256, ['#5f5a52','#4e4942'], 12, 20, 0.35);
      grain3(g, 256, 256, 600, 0.04, () => 1);
      return c;
    },
    carpet(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#5a3f42'; g.fillRect(0,0,256,256);
      for (let i=0;i<9000;i++){
        const x = Math.random()*256, y = Math.random()*256;
        g.fillStyle = Math.random() < 0.5 ? 'rgba(78,52,55,.5)' : 'rgba(104,74,78,.42)';
        g.fillRect(x, y, 1, 2);
      }
      mottle3(g, 256, 256, ['#4a3436','#634449'], 10, 26, 0.4);
      return c;
    },
    grass(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#33452c'; g.fillRect(0,0,256,256);
      mottle3(g, 256, 256, ['#3b4f32','#2b3b25','#44583a'], 30, 30, 0.5);
      for (let i=0;i<2600;i++){
        const x = Math.random()*256, y = Math.random()*256;
        g.strokeStyle = Math.random()<0.5 ? 'rgba(96,122,74,.35)' : 'rgba(52,70,42,.5)';
        g.beginPath(); g.moveTo(x,y); g.lineTo(x + (Math.random()-0.5)*2, y - 2 - Math.random()*3); g.stroke();
      }
      return c;
    },
    dirt(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#4d4830'; g.fillRect(0,0,256,256);
      mottle3(g, 256, 256, ['#5a5438','#3f3a26','#635c3e'], 34, 26, 0.55);
      grain3(g, 256, 256, 1500, 0.12, () => Math.random()<0.7?1:2);
      return c;
    },
    water(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#2f4a58'; g.fillRect(0,0,256,256);
      for (let i=0;i<40;i++){
        g.strokeStyle = 'rgba(140,190,210,' + (0.06+Math.random()*0.12) + ')';
        g.lineWidth = 1 + Math.random()*2;
        g.beginPath();
        const y = Math.random()*256;
        for (let x=0;x<=256;x+=16) g.lineTo(x, y + Math.sin(x*0.08 + i)*3);
        g.stroke();
      }
      return c;
    },
    brick(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#3b3330'; g.fillRect(0,0,256,256);
      const bh = 20, bw = 48;
      for (let r=0;r<Math.ceil(256/bh);r++){
        const off = (r%2)*bw/2;
        for (let x=-bw; x<256+bw; x+=bw){
          const v = 0.8 + hash(x|0, r)*0.4;
          g.fillStyle = `rgb(${(96*v)|0},${(70*v)|0},${(58*v)|0})`;
          g.fillRect(x+off+1, r*bh+1, bw-2, bh-2);
        }
      }
      grain3(g, 256, 256, 1400, 0.08, () => 1);
      return c;
    },
    stucco(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#8a7d70'; g.fillRect(0,0,256,256);
      for (let i=0;i<5200;i++){
        const v = 0.92 + Math.random()*0.16;
        g.fillStyle = `rgba(${(138*v)|0},${(125*v)|0},${(112*v)|0},.5)`;
        g.fillRect(Math.random()*256, Math.random()*256, 1, 1);
      }
      // 极淡的抹灰痕
      g.strokeStyle = 'rgba(255,255,255,.02)';
      for (let i=0;i<22;i++){
        const y = Math.random()*256;
        g.beginPath(); g.moveTo(0,y);
        g.bezierCurveTo(80,y+6,170,y-6,256,y+2); g.stroke();
      }
      g.fillStyle = 'rgba(40,34,28,.05)';
      for (let i=0;i<9;i++){
        g.beginPath();
        g.ellipse(Math.random()*256, Math.random()*256, 20+Math.random()*40, 14+Math.random()*30, Math.random()*3, 0, Math.PI*2);
        g.fill();
      }
      return c;
    },
    plaster(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#7d7267'; g.fillRect(0,0,256,256);
      mottle3(g, 256, 256, ['#877a6e','#6f6459','#8e8173','#645a51'], 30, 26, 0.30);
      grain3(g, 256, 256, 2200, 0.06, () => 1);
      // 轻微脏痕（不要竖条纹，否则远看像木板墙）
      g.fillStyle = 'rgba(46,40,34,.10)';
      for (let i=0;i<14;i++){
        const x = Math.random()*256, y = Math.random()*256;
        g.beginPath(); g.ellipse(x, y, 10 + Math.random()*26, 6 + Math.random()*16, Math.random()*3, 0, Math.PI*2); g.fill();
      }
      return c;
    },
    roof(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#2e2c2e'; g.fillRect(0,0,256,256);
      mottle3(g, 256, 256, ['#38363a','#242226','#403e42'], 26, 36, 0.6);
      grain3(g, 256, 256, 3200, 0.13, () => Math.random()<0.8?1:2);
      return c;
    },
    metal(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#5c6068'; g.fillRect(0,0,256,256);
      for (let y=0;y<256;y+=2){
        const v = 0.85 + Math.random()*0.3;
        g.fillStyle = `rgba(${(92*v)|0},${(96*v)|0},${(104*v)|0},.35)`;
        g.fillRect(0, y, 256, 1);
      }
      mottle3(g, 256, 256, ['#4a4e56','#6a6e76'], 8, 30, 0.35);
      return c;
    },
    rust(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#6a4a34'; g.fillRect(0,0,256,256);
      mottle3(g, 256, 256, ['#8a5a3c','#4e3424','#a06a44','#5c3c28'], 40, 26, 0.6);
      grain3(g, 256, 256, 1600, 0.12, () => Math.random()<0.7?1:2);
      return c;
    },
    cloth(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.fillStyle = '#7a5a52'; g.fillRect(0,0,256,256);
      for (let i=0;i<256;i+=3){
        g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(i,0,1,256);
        g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0,i,256,1);
      }
      mottle3(g, 256, 256, ['#876760','#6a4c46'], 10, 30, 0.35);
      return c;
    },
    foliage(){
      const c = canvas3(256, 256), g = c.getContext('2d');
      g.clearRect(0,0,256,256);
      for (let i=0;i<520;i++){
        const x = 128 + (Math.random()-0.5)*230;
        const y = 128 + (Math.random()-0.5)*230;
        const r = 6 + Math.random()*13;
        const v = 0.65 + Math.random()*0.7;
        g.fillStyle = `rgba(${(52*v)|0},${(86*v)|0},${(48*v)|0},${0.55+Math.random()*0.4})`;
        g.beginPath(); g.ellipse(x, y, r, r*0.72, Math.random()*Math.PI, 0, Math.PI*2); g.fill();
      }
      return c;
    },
    glass(){
      const c = canvas3(64, 64), g = c.getContext('2d');
      const gr = g.createLinearGradient(0,0,64,64);
      gr.addColorStop(0, 'rgba(150,190,220,.30)');
      gr.addColorStop(.5, 'rgba(90,130,170,.12)');
      gr.addColorStop(1, 'rgba(200,230,255,.24)');
      g.fillStyle = gr; g.fillRect(0,0,64,64);
      return c;
    }
  };

  function get(name){
    if (cache[name]) return cache[name];
    const mk = makers[name] || makers.plaster;
    const t = finish(mk());
    cache[name] = t;
    return t;
  }
  /* 带重复次数的副本（同一纹理不同 repeat 不能共用一个对象） */
  function tiled(name, rx, ry){
    const key = name + '@' + rx + 'x' + ry;
    if (cache[key]) return cache[key];
    const base = get(name);
    const t = base.clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = MAX_ANISO;
    cache[key] = t;
    return t;
  }
  function setAnisotropy(n){
    for (const k in cache){ cache[k].anisotropy = Math.min(n, 16); cache[k].needsUpdate = true; }
  }
  return { get, tiled, setAnisotropy, makers, cache };
})();

/* =========================================================
   MAT3 —— 材质仓库
   ========================================================= */
const MAT3 = (function(){
  const cache = {};
  const defs = {
    asphalt:  { tex:'asphalt',  rough:.82, metal:0 },
    sidewalk: { tex:'sidewalk', rough:.88, metal:0 },
    wood:     { tex:'wood',     rough:.78, metal:0 },
    board:    { tex:'board',    rough:.86, metal:0 },
    tile:     { tex:'tile',     rough:.62, metal:0 },
    carpet:   { tex:'carpet',   rough:.96, metal:0 },
    grass:    { tex:'grass',    rough:.95, metal:0 },
    dirt:     { tex:'dirt',     rough:.95, metal:0 },
    water:    { tex:'water',    rough:.24, metal:.1 },
    brick:    { tex:'brick',    rough:.85, metal:0 },
    plaster:  { tex:'plaster',  rough:.84, metal:0 },
    roof:     { tex:'roof',     rough:.92, metal:0 },
    metal:    { tex:'metal',    rough:.42, metal:.65 },
    rust:     { tex:'rust',     rough:.8,  metal:.3 },
    cloth:    { tex:'cloth',    rough:.95, metal:0 },
    glass:    { tex:'glass',    rough:.12, metal:.15, transparent:true, opacity:.55, side:THREE.DoubleSide },
    stucco:   { tex:'stucco',   rough:.93, metal:0 },
    foliage:  { tex:'foliage',  rough:.9,  metal:0, transparent:true, alphaTest:.35, side:THREE.DoubleSide }
  };
  function get(name, opts){
    const o = opts || {};
    const key = name + JSON.stringify(o);
    if (cache[key]) return cache[key];
    const d = defs[name] || defs.plaster;
    const m = new THREE.MeshStandardMaterial({
      color: o.color !== undefined ? o.color : 0xffffff,
      map: o.map === null ? null : TX3.get(d.tex),
      roughness: o.rough !== undefined ? o.rough : d.rough,
      metalness: o.metal !== undefined ? o.metal : d.metal,
      transparent: o.transparent !== undefined ? o.transparent : !!d.transparent,
      opacity: o.opacity !== undefined ? o.opacity : (d.opacity !== undefined ? d.opacity : 1),
      side: o.side || d.side || THREE.FrontSide,
      alphaTest: d.alphaTest || 0
    });
    if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.emissiveIntensity !== undefined ? o.emissiveIntensity : 1; }
    if (o.flat) m.flatShading = true;
    if (o.depthWrite === false) m.depthWrite = false;
    if (o.mapRepeat){
      m.map = TX3.tiled(d.tex, o.mapRepeat[0], o.mapRepeat[1]);
    }
    cache[key] = m;
    return m;
  }
  function basic(color, opts){
    const o = opts || {};
    const key = 'basic:' + color + JSON.stringify(o);
    if (cache[key]) return cache[key];
    const m = new THREE.MeshBasicMaterial({
      color, transparent: o.transparent !== undefined ? o.transparent : false,
      opacity: o.opacity !== undefined ? o.opacity : 1,
      depthWrite: o.depthWrite !== undefined ? o.depthWrite : true,
      side: o.side || THREE.FrontSide,
      blending: o.blending !== undefined ? o.blending : THREE.NormalBlending
    });
    cache[key] = m;
    return m;
  }
  return { get, basic };
})();
