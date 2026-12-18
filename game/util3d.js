/* =========================================================
   util3d —— 3D 模式的基础层（无外部资源，全部程序化）
   ---------------------------------------------------------
   坐标约定（全项目统一，所有 js3d 模块必须遵守）：
     模拟层坐标是像素：rat.x / rat.y，0..W / 0..H
     3D 世界：X 向东，Z 向南，Y 向上，1 单位 = 1 格 = TILE(40px)
       x3 = px / 40
       z3 = py / 40
     地面 y = 0；二层阁楼地面 y = 3.2
   所有模型、道具、特效都以「格」为单位建模。
   ========================================================= */

const U3 = 1 / 40;
const TILE3 = 1;
const FLOOR2_Y = 0;          // 一楼
const FLOOR1_Y = 3.20;       // 二楼阁楼
const WORLD_W = 99, WORLD_H = 94;

const w3x = px => px * U3;
const w3z = py => py * U3;
const w3px = x => x / U3;

// 将水平楼板按井道的实际边界切成互不重叠的矩形。坐标均为世界格的边线。
function slabPanels3(x0,z0,x1,z1,openings,emit){
  function cut(l,t,r,b,i){
    if(r<=l || b<=t)return;
    for(;i<openings.length;i++){
      const hole=openings[i];
      const x=Math.max(l,hole[0]),z=Math.max(t,hole[1]);
      const u=Math.min(r,hole[2]),v=Math.min(b,hole[3]);
      if(x>=u || z>=v)continue;
      cut(l,t,r,z,i+1);
      cut(l,v,r,b,i+1);
      cut(l,z,x,v,i+1);
      cut(u,z,r,v,i+1);
      return;
    }
    emit(l,t,r,b);
  }
  cut(x0,z0,x1,z1,0);
}

// 与 CONTACT3 的有向盒格式相同，楼板只约束相机，不参与地面寻路。
function slabBox3(l,t,r,b,low,high){
  return {x:(l+r)/2,z:(t+b)/2,hw:(r-l)/2,hd:(b-t)/2,low,high,c:1,s:0};
}

/* 稳定随机：同一格子的纹理细节每帧一致 */
function hash3(a, b){
  let h = (a|0) * 374761393 + (b|0) * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function rng3(seed){
  let s = seed >>> 0 || 1;
  return function(){
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;  s >>>= 0;
    return s / 4294967296;
  };
}
const clamp3 = (v,a,b) => v<a?a:(v>b?b:v);
const lerp3 = (a,b,t) => a + (b-a)*t;
// 地面污迹的可见半径（格），供模型和行人落脚判定共用。
function poopRadius3(p){
  const r=(Number.isFinite(p.r)?p.r:26)/58;
  const force=clamp3(p.runny||0,0,1);
  if(p.giant)return clamp3(r,.85,1.35);
  if(p.pellet)return clamp3(r,.095,.26+.22*force);
  if(p.trail)return clamp3(r,.14,.48);
  if(p.drip)return clamp3(r,.085,.42);
  const surface=p.stainSurface;
  const baseCap=surface==='puddle'||surface==='water' ? 1.03 : surface==='carpet' ? .61 : surface==='tile' ? .91 : .8;
  const cap=baseCap*(1+.35*force)*(p.heavy?1.28:1);
  return clamp3(r,.17,cap);
}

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
          const v = 0.8 + hash3(x|0, r)*0.4;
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
function disposeObject(obj){
  if (!obj) return;
  obj.traverse(o => {
    if (o.isSkinnedMesh) o.skeleton?.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.isSprite && o.geometry.__keep !== true) o.geometry.dispose();
    if (o.material && o.material.__keep !== true && o.material.dispose) o.material.dispose();
  });
}

/* 供 worker 使用的导出 */
window.U3 = U3; window.TILE3 = TILE3;
window.FLOOR2_Y = FLOOR2_Y; window.FLOOR1_Y = FLOOR1_Y;
window.WORLD_W = WORLD_W; window.WORLD_H = WORLD_H;
window.w3x = w3x; window.w3z = w3z; window.w3px = w3px;
window.hash3 = hash3; window.rng3 = rng3;
window.clamp3 = clamp3; window.lerp3 = lerp3;
window.PAL3 = PAL3;
window.TX3 = TX3; window.MAT3 = MAT3;
window.meshBox = meshBox; window.meshCyl = meshCyl; window.meshSphere = meshSphere;
window.setShadow = setShadow;
window.shadowBlob = shadowBlob; window.glowSprite = glowSprite;
window.disposeObject = disposeObject;

/* 按真实尺寸建模。所有倒角都向内切，外轮廓仍是 w × h × d。
   小件只切 12 条边；软包另做鼓面，贴地面保持水平。 */
const FORM3 = (function(){
  const cache = new Map();
  const V = THREE.Vector3;
  function geometry(p, index, n, uv){
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    if (uv) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    if(n) g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
    else g.computeVertexNormals();
    return g;
  }
  function remember(key,build){
    if (cache.has(key)) return cache.get(key);
    const g=build();
    // 城市里有很多尺寸只出现一次的构件。缓存的都是烘焙用 CPU 模板。
    if (cache.size>=1200) cache.delete(cache.keys().next().value);
    cache.set(key,g);
    return g;
  }
  function bevel(w,h,d,r){
    const m=Math.min(w,h,d);
    r=Math.min(m*.455, r==null ? Math.min(.046, m*.235) : r*1.26);
    if (!(r>0)) return new THREE.BoxGeometry(w,h,d);
    const qr=Math.round(r*1000)/1000;
    return remember('b'+[w,h,d,qr],()=>{
      const p=[],n=[],uv=[],ix=[],dims=[w/2,h/2,d/2];
      // 24-vertex watertight chamfer with slightly pillowed corner normals:
      // keeps baseline vertex/triangle throughput while giving smooth cartoon bevel highlights.
      const id=(a,j)=>a*8+j, normal=new V();
      for(let a=0;a<3;a++) for(let j=0;j<8;j++){
        normal.set(0,0,0);
        for(let k=0;k<3;k++){
          const s=(j&(1<<k))?1:-1;
          p.push(s*(dims[k]-(a===k?0:qr)));
          normal.setComponent(k,a===k?s:s*.22);
        }
        normal.normalize();
        n.push(normal.x,normal.y,normal.z);
        uv.push((j>>((a+1)%3))&1,(j>>((a+2)%3))&1);
      }
      const va=new V(),vb=new V(),vc=new V(),out=new V();
      function tri(a,b,c){
        va.fromArray(p,a*3);vb.fromArray(p,b*3);vc.fromArray(p,c*3);
        out.copy(va).add(vb).add(vc);
        if(vb.sub(va).cross(vc.sub(va)).dot(out)>0)ix.push(a,b,c);
        else ix.push(a,c,b);
      }
      function quad(a,b,c,e){tri(a,b,c);tri(c,e,a);}
      for(let a=0;a<3;a++){
        const b=(a+1)%3,c=(a+2)%3;
        for(let j=0;j<8;j++){
          if(!(j&((1<<b)|(1<<c))))quad(id(a,j),id(a,j|1<<b),id(a,j|1<<b|1<<c),id(a,j|1<<c));
          if(!(j&(1<<c)))quad(id(a,j),id(b,j),id(b,j|1<<c),id(a,j|1<<c));
        }
      }
      for(let j=0;j<8;j++) tri(id(0,j),id(1,j),id(2,j));
      return geometry(p,ix,n,uv);
    });
  }
  // 软包边缘圆弧与中间鼓面相切。沿最薄轴做压边，适用于靠背、坐垫、被褥。
  function cushion(w,h,d){
    return remember('p'+[w,h,d],()=>{
      const dims=[w,h,d], thin=dims.indexOf(Math.min(...dims));
      const radius=Math.min(.095,dims[thin]*.43),p=[],n=[],ix=[],uv=[];
      const ro=dims.map(v=>Math.min(v*.46, Math.max(radius,Math.min(.105,v*.13))));
      const ticks=[-1,-.72,0,.72,1];
      const a=new V(), v=new V(), u=new V(), normal=new V();
      for(let i=0;i<3;i++) for(const s of [-1,1]){
        const j=(i+1)%3,k=(i+2)%3,start=p.length/3;
        for(const z of ticks)for(const x of ticks){
          a.setComponent(i,s);a.setComponent(j,x);a.setComponent(k,z);
          normal.set(0,0,0);
          for(let l=0;l<3;l++){
            const t=a.getComponent(l);
            normal.setComponent(l,Math.sign(t)*Math.max(0,Math.abs(t)-.72));
          }
          normal.normalize();
          for(let l=0;l<3;l++){
            const t=a.getComponent(l),e=ro[l];
            v.setComponent(l,clamp3(t/.72,-1,1)*(dims[l]/2-e)+normal.getComponent(l)*e);
            u.setComponent(l,normal.getComponent(l)/e);
          }
          // 枕面中央略鼓，周围留下布套滚边的软阴影
          if(i===thin && (s>0||i!==1)){
            const kx=clamp3(x/.72,-1,1),kz=clamp3(z/.72,-1,1);
            v.setComponent(i,v.getComponent(i)-s*.12*radius*(1-(1-kx*kx)*(1-kz*kz)));
          } else if(Math.abs(a.getComponent(thin))===1 && (a.getComponent(thin)>0||thin!==1)){
            v.setComponent(thin,v.getComponent(thin)-Math.sign(a.getComponent(thin))*.12*radius);
          }
          p.push(v.x,v.y,v.z);u.normalize();n.push(u.x,u.y,u.z);
          uv.push((x+1)*.5,(z+1)*.5);
        }
        for(let y=0;y<4;y++)for(let x=0;x<4;x++){
          const t=start+y*5+x;
          if(s>0)ix.push(t,t+1,t+6,t,t+6,t+5);
          else ix.push(t,t+6,t+1,t,t+5,t+6);
        }
      }
      return geometry(p,ix,n,uv);
    });
  }

  /* 一串截面生成连续皮肤。每一环为 [轴向位置,横半径,竖半径,横偏心,竖偏心]，
     axis='z' 为由尾到头，'y' 为由下到上。power<1 是带圆角的矩形截面。 */
  function loft(axis,rows,sides=12,power=1,paint){
    const p=[],uv=[],ix=[],cols=[];
    const pow=a=>Math.sign(a)*Math.pow(Math.abs(a)<1e-9?0:Math.abs(a),power);
    for(let i=0;i<rows.length;i++){
      const [v,rx,ry,ox=0,oy=0]=rows[i];
      for(let j=0;j<sides;j++){
        const a=j*Math.PI*2/sides, cx=pow(Math.cos(a)), cy=pow(Math.sin(a));
        const x=ox+cx*rx, y=oy+cy*ry;
        if(axis==='y')p.push(x,v,-y);
        else if(axis==='x')p.push(v,x,y);
        else p.push(x,y,v);
        uv.push(j/sides,i/(rows.length-1));
        if(paint)cols.push(...paint(i,cx,cy,j));
        if(i){
          const t=(i-1)*sides+j,k=(i-1)*sides+(j+1)%sides;
          ix.push(t,k,k+sides,t,k+sides,t+sides);
        }
      }
    }
    // 封口复制边界环，端盖不拉扯侧壁法线。
    for(const i of [0,rows.length-1]){
      const f=p.length/3;
      for(let j=0;j<sides;j++){
        const t=i*sides+j;
        p.push(p[t*3],p[t*3+1],p[t*3+2]);
        uv.push(.5+.5*Math.cos(j*Math.PI*2/sides),.5+.5*Math.sin(j*Math.PI*2/sides));
        if(paint)cols.push(cols[t*3],cols[t*3+1],cols[t*3+2]);
        if(j>1)ix.push(f,f+j-(i?1:0),f+j-(i?0:1));
      }
    }
    const g=geometry(p,ix,null,uv);
    if(paint)g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
    return g;
  }

  // 连续变径管，法线按相邻截面平行移动。动态尾巴复用数组，无逐帧几何分配。
  function tube(points,radii,sides=8,dynamic=false){
    const count=points.length, ix=[], uv=[], pos=new Float32Array(count*sides*3);
    const nor=new Float32Array(pos.length);
    const tangent=new V(),right=new V(),up=new V(),v=new V();
    const cos=[],sin=[];
    for(let j=0;j<sides;j++){
      cos.push(Math.cos(j*Math.PI*2/sides));sin.push(Math.sin(j*Math.PI*2/sides));
    }
    for(let i=0;i<count;i++)for(let j=0;j<sides;j++){
      uv.push(j/sides,i/(count-1));
      if(!i)continue;
      const t=(i-1)*sides+j,k=(i-1)*sides+(j+1)%sides;
      ix.push(t,k,k+sides,t,k+sides,t+sides);
    }
    const g=new THREE.BufferGeometry();
    const pa=new THREE.BufferAttribute(pos,3),na=new THREE.BufferAttribute(nor,3);
    g.setAttribute('position',pa);g.setAttribute('normal',na);
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
    function reshape(points,scale=1){
      for(let i=0;i<count;i++){
        const a=points[Math.max(0,i-1)],b=points[Math.min(count-1,i+1)];
        tangent.subVectors(b,a).normalize();
        if(!i || Math.abs(right.dot(tangent))>.99){
          if(Math.abs(tangent.x)<.86) right.set(1,0,0);else right.set(0,1,0);
        }
        up.crossVectors(tangent,right).normalize();right.crossVectors(up,tangent).normalize();
        const r=(typeof radii==='number'?radii:radii[i])*scale;
        for(let j=0;j<sides;j++){
          const t=i*sides+j;
          v.copy(right).multiplyScalar(cos[j]).addScaledVector(up,sin[j]);
          na.setXYZ(t,v.x,v.y,v.z);v.multiplyScalar(r).add(points[i]);pa.setXYZ(t,v.x,v.y,v.z);
        }
      }
      pa.needsUpdate=na.needsUpdate=true;
    }
    reshape(points);
    if(dynamic){
      pa.setUsage(THREE.DynamicDrawUsage);na.setUsage(THREE.DynamicDrawUsage);
      g.reshape=reshape;
    }
    return g;
  }
  // 只按方向变形，重复的三角形边界保持闭合。不同朝向的树冠共享模板。
  const foliage=[];
  function crown(variant=0){
    if(foliage[variant])return foliage[variant];
    const geo=new THREE.IcosahedronGeometry(1,1);
    const p=geo.attributes.position,n=geo.attributes.normal,v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=variant*1.86;
      const lobe=Math.sin(3.2*x+1.5*y+a)*Math.cos(3.5*z-1.3*y)+.40*Math.sin(4.2*y+3.0*z-x*2.6-a);
      const r=.965+.095*lobe;
      p.setXYZ(i,r*x+.052*y,r*y+.035*x*z,r*z);
      // 球面化外推树冠法线，用 80 面轻量网格即可获得饱满顺滑的卡通云团受光面。
      v.set(x*.92+.05*y*z,y*1.08+.15+.04*lobe,z*.92-.04*x).normalize();
      n.setXYZ(i,v.x,v.y,v.z);
    }
    return foliage[variant]=geo;
  }
  function spherize(geo,blend=.32,biasY=.06){
    const p=geo?.attributes?.position,n=geo?.attributes?.normal;
    if(!p||!n||!p.count)return geo;
    let cx=0,cy=0,cz=0;
    for(let i=0;i<p.count;i++){cx+=p.getX(i);cy+=p.getY(i);cz+=p.getZ(i);}
    cx/=p.count;cy/=p.count;cz/=p.count;
    const rad=new V(),cur=new V();
    for(let i=0;i<p.count;i++){
      rad.set(p.getX(i)-cx,p.getY(i)-cy+biasY,p.getZ(i)-cz);
      if(rad.lengthSq()<1e-8)continue;
      rad.normalize();
      cur.fromBufferAttribute(n,i).lerp(rad,blend).normalize();
      n.setXYZ(i,cur.x,cur.y,cur.z);
    }
    n.needsUpdate=true;
    return geo;
  }
  function frond(){
    if(foliage[3])return foliage[3];
    const points=[],ix=[];
    for(let i=0;i<=11;i++){
      const t=i/11,x=t*1.49,y=.883*t-1.37*t*t;
      const half=(.015+.177*Math.sin(Math.PI*t))*(i%2?.76:1);
      points.push(x,y,0,x-.07*half,y-.36*half,half,x+.18*half,y-.39*half,-half);
      if(i){
        const j=3*i;
        ix.push(j-3,j-2,j,j,j-2,j+1,j-3,j,j-1,j,j+2,j-1);
      }
    }
    return foliage[3]=geometry(points,ix).toNonIndexed();
  }
  return {bevel,cushion,loft,tube,crown,frond,spherize};
})();
window.FORM3=FORM3;
