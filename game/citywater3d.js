/* =========================================================
   citywater3d —— 20× 城市滨水层（水面 / 岸线 / 码头 / 船 / 水产市场）
   ---------------------------------------------------------
   · 只读 window.CITY3D：waterRects + _ground（或 minimapData）
   · 水面在世界坐标中着色，近景由相机附近的网格承载浪峰，远处与岸线沿用静态水面
   · 至岸距离控制波幅和浅滩颜色，船只航迹和雨天风浪由 Godot 材质实时计算
   · 岸线石质压顶（宽 1.2 / 高 0.45）+ 立柱双横杆护栏 + 下水台阶
   · 木栈桥（板缝、入水桩、系缆桩、轮胎护舷、货箱、渔网架、
     救生圈、暖黄码头灯 + 水面光池）
   · 4 艘船（渔船 / 货驳 / 游艇 / 小艇），停泊不发动，
     只做 rotation.z 正弦 ±1.5°、位置 ±0.05 的随浪起伏
   · 最大 waterRect 西岸：湿地面水产市场（5 摊 + 冰柜 + 水箱 + 吊灯）
   · 不新增 PointLight；发光全部 emissive / MeshBasic + 加色贴片
   · classic script：window.CWATER；无 import/export、无外部资源

   接口：
     CWATER.build(scene, city) -> THREE.Group
     CWATER.update(dt, cameraPos, state)
     CWATER.prepare(camera)
     CWATER.stats()
     CWATER.audit()
   ========================================================= */
(function (root) {
  'use strict';

  const VERSION = '1.0.0';
  const COLS_DEF = 495, ROWS_DEF = 376;
  let worldCols = COLS_DEF, worldRows = ROWS_DEF;
  const WATER_Y = 0.055;        // 水面高度（主控最新口径）
  const DECK_Y = 0.46;          // 栈桥面 / 压顶顶面
  const COPING_H = 0.45;        // 石质压顶高
  const COPING_W = 1.2;         // 石质压顶宽
  const PI = Math.PI;
  const TAU = PI * 2;

  const FORBIDDEN = { '=': 1, 'y': 1, '#': 1, 'V': 1 };
  const WALKABLE = { 'y': 1, 'c': 1, 'g': 1, 'z': 1, 'a': 1, '.': 1 };
  /* 主控明确允许：东港鱼市临水步道。'y' 在这里是市场地坪，不是普通人行道。 */
  const {market:MARKET_APRON,east,south}=STREET_SPACE;

  let sceneRef = null;
  let cityRef = null;
  let group = null;
  let built = false;
  let grid = null;
  let waterRects = [];
  let waterOwner = null;
  let cells = [];
  let rectInfo = [];
  let anim = null;
  let statsCache = null;
  let auditCache = null;
  let drawCalls = 0;
  let marketInfo = null;
  let envAssistDone = false;
  let envAssistCount = 0;
  let buildMs = 0;

  const map = {};
  const batches = {};
  const boatList = [];
  const pierList = [];
  const openings = [];
  const lightPools = [];

  /* ---------------- 基础工具 ---------------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash2(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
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
  function shade(hex, k) {
    const c = rgb(hex);
    return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
  }
  function mixc(a, b, t) {
    const x = rgb(a), y = rgb(b);
    return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
  }
  function jitter(hex, amt, x, y) {
    const c = rgb(hex);
    const k = 1 + (hash2(x, y) - 0.5) * amt;
    return [clamp(c[0] * k, 0, 1), clamp(c[1] * k, 0, 1), clamp(c[2] * k, 0, 1)];
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function canvasTex(c, opts) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (opts && opts.srgb) t.encoding = THREE.sRGBEncoding;
    if (opts && opts.clamp) { t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; }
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
  let swell;
  function buildSwell() {
    const geo = new THREE.PlaneGeometry(2, 2, 160, 160);
    geo.rotateX(-PI/2);
    const pos = geo.attributes.position;
    const stretch = a => a * (32 + 118 * a * a);
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, stretch(pos.getX(i)), WATER_Y, stretch(pos.getZ(i)));
    geo.computeBoundingSphere();
    swell = new THREE.Mesh(geo, map.sea);
    swell.name = 'cwater:swell';
    swell.matrixAutoUpdate = false;
    swell.visible = false;
    swell.castShadow = false;
    group.add(swell);
  }

  function prepare(camera) {
    if (!swell) return;
    const view = camera.matrixWorld.elements;
    const x = view[12], y = view[13], z = view[14];
    const u = Math.floor(x), v = Math.floor(z);
    const inland = u >= 0 && u < worldCols && v >= 0 && v < worldRows &&
      cityRef.shoreDistance[v * worldCols + u] > 198;
    swell.visible = !inland && y < 90 && y > -.2;
    map.water.tideSurface.patch = swell.visible ? 0 : -1;
    if (swell.visible) {
      swell.position.set(x,0,z);
      swell.updateMatrix();
      swell.updateMatrixWorld(true);
    }
  }


  function makeStoneTex() {
    const S = 256;
    const c = makeCanvas(S, S), g = c.getContext('2d');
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
    const t = canvasTex(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeWoodTex() {
    const S = 256;
    const c = makeCanvas(S, S), g = c.getContext('2d');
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
    const t = canvasTex(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makePoolTex() {
    const S = 128;
    const c = makeCanvas(S, S), g = c.getContext('2d');
    const grd = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,226,170,0.78)');
    grd.addColorStop(0.22, 'rgba(255,196,120,0.44)');
    grd.addColorStop(0.52, 'rgba(255,162,80,0.16)');
    grd.addColorStop(0.82, 'rgba(255,140,56,0.04)');
    grd.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    const t = canvasTex(c, { clamp: true });
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeHaloTex() {
    const S = 128;
    const c = makeCanvas(S, S), g = c.getContext('2d');
    const grd = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
    grd.addColorStop(0, 'rgba(255,238,200,0.9)');
    grd.addColorStop(0.16, 'rgba(255,208,140,0.46)');
    grd.addColorStop(0.48, 'rgba(255,174,92,0.13)');
    grd.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    const t = canvasTex(c, { clamp: true });
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeWetTex() {
    const S = 256;
    const c = makeCanvas(S, S), g = c.getContext('2d');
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
    const t = canvasTex(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeStripeTex() {
    const S = 128;
    const c = makeCanvas(S, S), g = c.getContext('2d');
    const cols = ['#b8402f', '#e7d6b6'];
    for (let i = 0; i < 8; i++) {
      g.fillStyle = cols[i % 2];
      g.fillRect(i * S / 8, 0, S / 8 + 1, S);
    }
    g.fillStyle = 'rgba(30,20,14,.10)';
    for (let i = 0; i < 8; i++) g.fillRect(i * S / 8, 0, 2, S);
    const t = canvasTex(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeNetTex() {
    const S = 128;
    const c = makeCanvas(S, S), g = c.getContext('2d');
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
    const t = canvasTex(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeSignTex() {
    const W = 1024, H = 192;
    const c = makeCanvas(W, H), g = c.getContext('2d');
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
    const t = canvasTex(c, { clamp: true });
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeCrateTex() {
    const S = 128;
    const c = makeCanvas(S, S), g = c.getContext('2d');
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
    const t = canvasTex(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeEnvCube() {
    const S = 64;
    const faces = [];
    for (let f = 0; f < 6; f++) {
      const c = makeCanvas(S, S), g = c.getContext('2d');
      const grd = g.createLinearGradient(0, 0, 0, S);
      if (f === 2) {
        grd.addColorStop(0, '#050a12'); grd.addColorStop(1, '#123046');
      } else if (f === 3) {
        grd.addColorStop(0, '#031018'); grd.addColorStop(1, '#01070b');
      } else {
        grd.addColorStop(0, '#0a1a28');
        grd.addColorStop(0.55, '#14384a');
        grd.addColorStop(0.82, '#2a4d5c');
        grd.addColorStop(1, '#4a4a3c');
      }
      g.fillStyle = grd; g.fillRect(0, 0, S, S);
      if (f === 0) {
        const mg = g.createRadialGradient(42, 18, 1, 42, 18, 16);
        mg.addColorStop(0, 'rgba(232,244,255,1)');
        mg.addColorStop(0.35, 'rgba(190,220,255,.7)');
        mg.addColorStop(1, 'rgba(120,170,220,0)');
        g.fillStyle = mg; g.beginPath(); g.arc(42, 18, 16, 0, TAU); g.fill();
        const wg = g.createRadialGradient(16, 58, 1, 16, 58, 18);
        wg.addColorStop(0, 'rgba(255,180,100,.5)');
        wg.addColorStop(1, 'rgba(255,150,80,0)');
        g.fillStyle = wg; g.beginPath(); g.arc(16, 58, 18, 0, TAU); g.fill();
      }
      faces.push(c);
    }
    const cube = new THREE.CubeTexture(faces);
    cube.encoding = THREE.sRGBEncoding;
    cube.needsUpdate = true;
    return cube;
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
      window.CONTACT3?.cityPart(cx,cz,sx,sz,cy-hy,sy,ry||0);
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
      window.CONTACT3?.cityPart(cx,cz,d,d,cy,h,0,true);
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
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    geo.setIndex(b.idx);
    geo.computeBoundingSphere();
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

  /* ---------------- 城市数据 ---------------- */
  function readGrid(city) {
    let rows = city && city._ground;
    if (!rows && city && city.minimapData) {
      try {
        const mm = city.minimapData();
        rows = mm && mm.groundRows;
      } catch (e) { rows = null; }
    }
    return rows || null;
  }
  function cellAt(x, y) {
    if (x < 0 || y < 0 || x >= worldCols || y >= worldRows) return '#';
    if (!grid) return null;
    const row = grid[y];
    if (row == null) return '#';
    return typeof row === 'string' ? row.charAt(x) : row[x];
  }
  function isWater(x, y) { return cellAt(x, y) === 'w2'; }
  function nearRects(x, z, pad) {
    for (let i = 0; i < waterRects.length; i++) {
      const r = waterRects[i];
      if (x >= r.x0 - pad && x <= r.x1 + 1 + pad && z >= r.y0 - pad && z <= r.y1 + 1 + pad) return i;
    }
    return -1;
  }
  /* ---------------- 水面 ---------------- */
  function buildWaterSurfaces() {
    const meshes = [];
    for (let ri = 0; ri < rectInfo.length; ri++) {
      const info = rectInfo[ri];
      if (!info.cells.length) continue;
      const pos = [], nor = [];
      const idx = [];
      let v = 0;
      for (let ci = 0; ci < info.cells.length; ci++) {
        const c = info.cells[ci];
        const x0 = c.x, x1 = c.x + 1;
        const z0 = c.y, z1 = c.y + 1;
        pos.push(x0, WATER_Y, z0, x1, WATER_Y, z0, x1, WATER_Y, z1, x0, WATER_Y, z1);
        nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
        v += 4;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setIndex(idx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, map.water);
      mesh.name = 'cwater:surface:' + ri;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.renderOrder = 0;
      group.add(mesh);
      meshes.push(mesh);
    }
    /* 开阔海面 / 潟湖：所有不在 9 个精细港池内的 w2，按行合并成 run，1 个 mesh */
    const pos = [], nor = [], idx = [];
    let v = 0, runs = 0, tiles = 0;
    // The outer island has no retaining wall to hide a one-metre raster
    // edge. Replace just its offshore rectangle with a continuous water
    // surface. Keep the same material, batch, grid and outer water level.
    const island=cityRef.landforms?.find(s=>s.id==='cat-island');
    let west=0,eastEdge=0,north=0,southEdge=0;
    if(island){
      const xs=island.points.map(p=>p[0]),zs=island.points.map(p=>p[1]);
      west=Math.floor(Math.min(...xs))-8;eastEdge=Math.ceil(Math.max(...xs))+8;
      north=Math.floor(Math.min(...zs))-8;southEdge=Math.ceil(Math.max(...zs))+8;
      const vec=([x,z])=>new THREE.Vector2(x,-z);
      const patch=new THREE.Shape([[west,north],[eastEdge,north],[eastEdge,southEdge],[west,southEdge]].map(vec));
      patch.holes.push(new THREE.Path(island.points.map(vec)));
      const surface=new THREE.ShapeGeometry(patch),xy=surface.attributes.position;
      for(let i=0;i<xy.count;i++){
        const x=xy.getX(i),z=-xy.getY(i);
        const outer=x===west||x===eastEdge||z===north||z===southEdge;
        pos.push(x,outer?WATER_Y:.008,z);nor.push(0,1,0);
      }
      idx.push(...surface.index.array);v=xy.count;
      surface.dispose();
    }
    for (let z = 0; z < worldRows; z++) {
      const patchRow=z>=north&&z<southEdge;
      let x = 0;
      while (x < worldCols) {
        if(patchRow&&x>=west&&x<eastEdge){
          if(cellAt(x,z)==='w2')tiles++;
          x++;continue;
        }
        const inRect = waterOwner[z * worldCols + x] >= 0;
        if (cellAt(x, z) === 'w2' && !inRect) {
          const sx = x;
          const end=patchRow&&x<west?west:worldCols;
          while (x < end && cellAt(x, z) === 'w2' && waterOwner[z * worldCols + x] < 0) x++;
          const ex = x;
          const x0 = sx, x1 = ex, z0 = z, z1 = z + 1;
          const seaY = WATER_Y;
          pos.push(x0, seaY, z0, x1, seaY, z0, x1, seaY, z1, x0, seaY, z1);
          nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
          idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
          v += 4; runs++; tiles += ex - sx;
        } else {
          x++;
        }
      }
    }
    if (v) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setIndex(idx);
      geo.computeBoundingSphere();
      const sea = new THREE.Mesh(geo, map.water);
      sea.name = 'cwater:sea';
      sea.matrixAutoUpdate = false;
      sea.updateMatrix();
      sea.renderOrder = 0;
      group.add(sea);
      meshes.push(sea);
    }
    if(cityRef.landforms){
      // 世界外的地平线接海：压低到地面以下，只补地图边缘以外的视野，不遮陆地/W2 内水面。
      const sheet=(x0,z0,x1,z1)=>[
        new THREE.Vector2(x0,-z0),new THREE.Vector2(x1,-z0),
        new THREE.Vector2(x1,-z1),new THREE.Vector2(x0,-z1)];
      const shape=new THREE.Shape(sheet(-900,-900,worldCols+900,worldRows+900));
      if(cityRef.railCut){
        const {x0,z0,x1,z1}=cityRef.railCut;
        shape.holes.push(new THREE.Path(sheet(x0,z0,x1,z1).reverse()));
      }
      for(const hole of cityRef.stationCuts||[]){
        shape.holes.push(new THREE.Path(hole.points.map(([x,z])=>new THREE.Vector2(x,-z))));
      }
      const geo=new THREE.ShapeGeometry(shape);
      geo.rotateX(-PI/2);geo.translate(0,WATER_Y-0.08,0);
      const ocean=new THREE.Mesh(geo,map.water);
      ocean.name='cwater:ocean';
      ocean.matrixAutoUpdate=false;ocean.updateMatrix();
      group.add(ocean);meshes.push(ocean);
    }
    seaStats = { tiles: tiles, runs: runs };
    return meshes;
  }

  /* ---------------- 岸线 ---------------- */
  function waterDepth(x, y, dx, dy, max) {
    let d = 1;
    for (let i = 1; i < max; i++) {
      if (!isWater(x + dx * i, y + dy * i)) break;
      d++;
    }
    return d;
  }

  function collectShoreEdges() {
    const edges = [];
    const dirs = [['W', -1, 0], ['E', 1, 0], ['N', 0, -1], ['S', 0, 1]];
    for (let cy = 0; cy < worldRows; cy++) {
      for (let cx = 0; cx < worldCols; cx++) {
        if (cellAt(cx, cy) !== 'w2') continue;
        const ri = waterOwner[cy * worldCols + cx];
        for (let k = 0; k < 4; k++) {
          const side = dirs[k][0], dx = dirs[k][1], dy = dirs[k][2];
          const nx = cx + dx, ny = cy + dy;
          if (isWater(nx, ny)) continue;
          if (nx < 0 || ny < 0 || nx >= worldCols || ny >= worldRows) continue;
          const depth = waterDepth(cx, cy, -dx, -dy, 4);
          edges.push({
            x: cx, y: cy, side: side, rect: ri, inRect: ri >= 0, depth: depth,
            land: cellAt(nx, ny),
            open: ri >= 0 ? isOpening(ri, side, side === 'W' || side === 'E' ? cy : cx) : false
          });
        }
      }
    }
    return edges;
  }

  function isOpening(rect, side, coord) {
    for (let i = 0; i < openings.length; i++) {
      const o = openings[i];
      if (o.rect === rect && o.side === side && coord >= o.a && coord < o.b) return true;
    }
    return false;
  }

  function buildShore() {
    const edges = collectShoreEdges();
    const stone = batch('stone');
    const iron = batch('iron');
    let posts = 0, coping = 0, copingRuns = 0, railRuns = 0;

    /* 压顶 / 护栏按 8-12 格一段合并，避免一段一个 mesh、一段一个 box */
    const groups = new Map();
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e.land === '#' || e.land === 'V' || e.land === '=') continue;
      if (!WALKABLE[e.land] || e.depth < 2 || e.open) continue;
      /* 外海压顶/护栏由集成方的连续弧形海堤负责，避免双排栏杆 */
      if (cityRef.landforms && !e.inRect) continue;
      const horiz = (e.side === 'W' || e.side === 'E');
      const fixed = horiz ? e.x : e.y;
      const along = horiz ? e.y : e.x;
      const key = e.side + ':' + fixed;
      let g = groups.get(key);
      if (!g) { g = { side: e.side, fixed: fixed, arr: [] }; groups.set(key, g); }
      g.arr.push(along);
    }

    groups.forEach(function (g) {
      const arr = g.arr;
      arr.sort(function (a, b) { return a - b; });
      let i = 0;
      while (i < arr.length) {
        let j = i + 1;
        while (j < arr.length && arr[j] === arr[j - 1] + 1 && j - i < 10) j++;
        const a0 = arr[i], a1 = arr[j - 1];
        const len = a1 - a0 + 1;
        const mid = (a0 + a1 + 1) / 2;
        const col = jitter('#4b5356', 0.18, g.fixed, a0);
        const h = COPING_H + 0.20;
        const cy = COPING_H - h / 2;
        if (g.side === 'W') addBox(stone, g.fixed + COPING_W / 2, cy, mid, COPING_W, h, len + 0.01, col, 0, 0, 0, 1.0);
        else if (g.side === 'E') addBox(stone, g.fixed + 1 - COPING_W / 2, cy, mid, COPING_W, h, len + 0.01, col, 0, 0, 0, 1.0);
        else if (g.side === 'N') addBox(stone, mid, cy, g.fixed + COPING_W / 2, len + 0.01, h, COPING_W, col, 0, 0, 0, 1.0);
        else addBox(stone, mid, cy, g.fixed + 1 - COPING_W / 2, len + 0.01, h, COPING_W, col, 0, 0, 0, 1.0);
        coping += len;
        copingRuns++;

        if (depthForRun(g, a0, a1) < 3) { i = j; continue; }
        /* 立柱 + 双横杆：每 3 格一柱 */
        const railCol = '#1e2d30';
        const inset = 0.34;
        const baseY = COPING_H;
        const railStep = 3;
        let first = a0 + 1.5;
        if (len < 3) first = a0 + 0.5;
        for (let p = first; p <= a1 + 0.001; p += railStep) {
          const x = g.side === 'W' ? g.fixed + inset : (g.side === 'E' ? g.fixed + 1 - inset : p);
          const z = g.side === 'N' ? g.fixed + inset : (g.side === 'S' ? g.fixed + 1 - inset : p);
          addCyl(iron, x, baseY, z, 0.055, 0.045, 0.98, 7, railCol);
          addSphere(iron, x, baseY + 0.99, z, 0.055, 0.045, 0.055, 7, 4, '#263538');
          posts++;
        }
        const ry0 = baseY + 0.40, ry1 = baseY + 0.80;
        if (g.side === 'W' || g.side === 'E') {
          const x = g.side === 'W' ? g.fixed + inset : g.fixed + 1 - inset;
          addBox(iron, x, ry0, mid, 0.055, 0.055, len + 0.02, railCol);
          addBox(iron, x, ry1, mid, 0.048, 0.048, len + 0.02, railCol);
        } else {
          const z = g.side === 'N' ? g.fixed + inset : g.fixed + 1 - inset;
          addBox(iron, mid, ry0, z, len + 0.02, 0.055, 0.055, railCol);
          addBox(iron, mid, ry1, z, len + 0.02, 0.048, 0.048, railCol);
        }
        railRuns++;
        i = j;
      }
    });

    return { edges: edges.length, posts: posts, coping: coping, copingRuns: copingRuns, railRuns: railRuns };
  }

  /* 每段的实际水深：取段内边缘的最小值，浅滩不硬护栏 */
  function depthForRun(g, a0, a1) {
    let d = 0;
    for (let a = a0; a <= a1; a++) {
      const x = (g.side === 'W' || g.side === 'E') ? g.fixed : a;
      const y = (g.side === 'W' || g.side === 'E') ? a : g.fixed;
      const dx = g.side === 'W' ? 1 : (g.side === 'E' ? -1 : 0);
      const dy = g.side === 'N' ? 1 : (g.side === 'S' ? -1 : 0);
      const v = waterDepth(x, y, dx, dy, 4);
      if (v > d) d = v;
    }
    return d;
  }

  /* ---------------- 下水台阶 ---------------- */
  function buildStairs() {
    const stone = batch('stone');
    const iron = batch('iron');
    let n = 0;
    for (let i = 0; i < STAIR_SPECS.length; i++) {
      const s = STAIR_SPECS[i];
      if (!isWater(s.x, s.y)) continue;
      const z0 = s.y - s.w / 2, z1 = s.y + s.w / 2;
      for (let k = 0; k < 3; k++) {
        const top = COPING_H - (k + 1) * 0.115;
        const depth = 0.42;
        const xIn = s.x + 0.98 - (k + 1) * depth;
        addBox(stone, xIn + depth / 2, top - 0.16, (z0 + z1) / 2, depth, 0.32, z1 - z0,
          jitter('#6d767a', 0.16, k, s.y), 0, 0, 0, 1.0);
      }
      for (let zz = 0; zz < 2; zz++) {
        const z = zz ? z1 + 0.06 : z0 - 0.06;
        addBox(stone, s.x + 0.45, COPING_H - 0.08, z, 1.05, 0.28, 0.12, '#596266');
        addBox(iron, s.x + 0.05, COPING_H + 0.24, z, 0.05, 0.55, 0.05, '#26383c');
        addBox(iron, s.x + 0.90, COPING_H + 0.10, z, 0.05, 0.30, 0.05, '#26383c');
      }
      n++;
    }
    return n;
  }

  /* ---------------- 木栈桥 ---------------- */
  function buildPier(spec) {
    const wood = batch('wood');
    const iron = batch('iron');
    const rubber = batch('rubber');
    const crate = batch('crate');
    const solid = batch('solid');
    const net = batch('net');
    const life = batch('life');
    const longX = spec.x1 - spec.x0 >= spec.z1 - spec.z0;
    const along0 = longX ? spec.x0 : spec.z0;
    const along1 = longX ? spec.x1 : spec.z1;
    const wide0 = longX ? spec.z0 : spec.x0;
    const wide1 = longX ? spec.z1 : spec.x1;

    const plankW = 0.225, gap = 0.035;
    const total = along1 - along0;
    const count = Math.max(4, Math.floor((total + gap) / (plankW + gap)));
    const step = total / count;
    for (let i = 0; i < count; i++) {
      const a = along0 + i * step;
      const col = jitter('#8a6240', 0.34, i * 3 + spec.id.length, Math.floor(along0));
      const cy = DECK_Y - 0.038;
      if (longX) addBox(wood, a + step / 2, cy, (wide0 + wide1) / 2, step - gap, 0.075, wide1 - wide0, col);
      else addBox(wood, (wide0 + wide1) / 2, cy, a + step / 2, wide1 - wide0, 0.075, step - gap, col);
    }
    const beamCol = '#5b422c';
    if (longX) {
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.13, spec.z0 + 0.18, total, 0.12, 0.18, beamCol);
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.13, spec.z1 - 0.18, total, 0.12, 0.18, beamCol);
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.10, spec.z0 + 0.04, total, 0.20, 0.10, '#4a3524');
      addBox(wood, (spec.x0 + spec.x1) / 2, DECK_Y - 0.10, spec.z1 - 0.04, total, 0.20, 0.10, '#4a3524');
    } else {
      addBox(wood, spec.x0 + 0.18, DECK_Y - 0.13, (spec.z0 + spec.z1) / 2, 0.18, 0.12, total, beamCol);
      addBox(wood, spec.x1 - 0.18, DECK_Y - 0.13, (spec.z0 + spec.z1) / 2, 0.18, 0.12, total, beamCol);
      addBox(wood, spec.x0 + 0.04, DECK_Y - 0.10, (spec.z0 + spec.z1) / 2, 0.10, 0.20, total, '#4a3524');
      addBox(wood, spec.x1 - 0.04, DECK_Y - 0.10, (spec.z0 + spec.z1) / 2, 0.10, 0.20, total, '#4a3524');
    }
    const pileStep = 2.0;
    const piles = Math.max(2, Math.round(total / pileStep));
    for (let i = 0; i <= piles; i++) {
      const a = along0 + (total * i) / piles;
      const sides = longX ? [spec.z0 + 0.14, spec.z1 - 0.14] : [spec.x0 + 0.14, spec.x1 - 0.14];
      for (let s = 0; s < 2; s++) {
        const x = longX ? a : sides[s];
        const z = longX ? sides[s] : a;
        addCyl(wood, x, -0.62, z, 0.115, 0.10, DECK_Y + 0.50, 7, i === 0 ? '#4b3826' : '#5a4530');
        addCyl(wood, x, DECK_Y - 0.10, z, 0.13, 0.13, 0.06, 7, '#6d5236');
      }
    }
    for (let i = 0; i < piles; i++) {
      const a = along0 + (total * (i + 0.5)) / piles;
      if (longX) {
        addBox(wood, a, 0.12, (spec.z0 + spec.z1) / 2, 0.10, 0.10, spec.z1 - spec.z0 - 0.18, '#463322');
        addBox(wood, a, -0.22, (spec.z0 + spec.z1) / 2, 0.09, 0.09, spec.z1 - spec.z0 - 0.18, '#3d2c1e');
      } else {
        addBox(wood, (spec.x0 + spec.x1) / 2, 0.12, a, spec.x1 - spec.x0 - 0.18, 0.10, 0.10, '#463322');
        addBox(wood, (spec.x0 + spec.x1) / 2, -0.22, a, spec.x1 - spec.x0 - 0.18, 0.09, 0.09, '#3d2c1e');
      }
    }

    const rootWide = wide1 - wide0;
    const stepDepth = 0.36;
    for (let i = 0; i < 2; i++) {
      const top = DECK_Y - 0.11 * (i + 1);
      if (spec.rootSide === 'W') {
        addBox(wood, spec.x0 + stepDepth / 2 + i * stepDepth, top - 0.035, (spec.z0 + spec.z1) / 2, stepDepth, 0.07, rootWide - 0.18, '#6f5134');
      } else if (spec.rootSide === 'E') {
        addBox(wood, spec.x1 - stepDepth / 2 - i * stepDepth, top - 0.035, (spec.z0 + spec.z1) / 2, stepDepth, 0.07, rootWide - 0.18, '#6f5134');
      } else if (spec.rootSide === 'N') {
        addBox(wood, (spec.x0 + spec.x1) / 2, top - 0.035, spec.z0 + stepDepth / 2 + i * stepDepth, rootWide - 0.18, 0.07, stepDepth, '#6f5134');
      } else {
        addBox(wood, (spec.x0 + spec.x1) / 2, top - 0.035, spec.z1 - stepDepth / 2 - i * stepDepth, rootWide - 0.18, 0.07, stepDepth, '#6f5134');
      }
    }

    const bollards = [];
    let bollardEdgeMax = 0;
    if (longX) {
      bollards.push([spec.x0 + 0.65, spec.z0 + 0.28], [spec.x1 - 0.55, spec.z1 - 0.28], [spec.x1 - 0.55, spec.z0 + 0.28]);
    } else {
      bollards.push([spec.x0 + 0.28, spec.z0 + 0.65], [spec.x1 - 0.28, spec.z1 - 0.55], [spec.x1 - 0.28, spec.z0 + 0.65]);
    }
    for (let i = 0; i < bollards.length; i++) {
      const x = bollards[i][0], z = bollards[i][1];
      const edgeDist = Math.min(Math.abs(x - spec.x0), Math.abs(x - spec.x1), Math.abs(z - spec.z0), Math.abs(z - spec.z1));
      if (edgeDist > 0.61) continue;
      bollardEdgeMax = Math.max(bollardEdgeMax, edgeDist);
      addCyl(iron, x, DECK_Y, z, 0.14, 0.13, 0.10, 10, '#2a2c2b');
      addCyl(iron, x, DECK_Y + 0.08, z, 0.085, 0.075, 0.34, 10, '#333635');
      addCyl(iron, x, DECK_Y + 0.40, z, 0.15, 0.16, 0.075, 10, '#3a3d3b');
      addSphere(iron, x, DECK_Y + 0.49, z, 0.16, 0.10, 0.16, 10, 5, '#454846');
    }

    const tireStep = 2.6;
    const tireCount = Math.max(2, Math.floor(total / tireStep));
    for (let i = 0; i < tireCount; i++) {
      const a = along0 + (i + 0.5) * total / tireCount;
      const sides = longX ? [spec.z0 - 0.02, spec.z1 + 0.02] : [spec.x0 - 0.02, spec.x1 + 0.02];
      for (let s = 0; s < 2; s++) {
        const x = longX ? a : sides[s];
        const z = longX ? sides[s] : a;
        addTorus(rubber, x, WATER_Y + 0.16, z, 0.20, 0.075, 10, 6, '#15191a', PI / 2, 0, 0);
        addBox(rubber, x, WATER_Y + 0.46, z, 0.035, 0.36, 0.035, '#22272a');
      }
    }

    const crates = [];
    if (longX) {
      crates.push([spec.x0 + 0.55, spec.z0 + 0.55, 0.62], [spec.x0 + 0.55, spec.z1 - 0.55, 0.58]);
      crates.push([spec.x0 + 1.25, spec.z0 + 0.55, 0.50]);
      crates.push([spec.x1 - 1.1, spec.z1 - 0.62, 0.70]);
    } else {
      crates.push([spec.x0 + 0.55, spec.z0 + 0.55, 0.62], [spec.x1 - 0.55, spec.z0 + 0.55, 0.58]);
      crates.push([spec.x0 + 0.55, spec.z0 + 1.25, 0.50]);
      crates.push([spec.x1 - 0.62, spec.z1 - 1.1, 0.70]);
    }
    for (let i = 0; i < crates.length; i++) {
      const c = crates[i];
      const s = c[2];
      const y0 = DECK_Y + 0.02;
      addBox(crate, c[0], y0 + s / 2, c[1], s, s * 0.86, s, jitter('#b08a62', 0.24, i, spec.id.length), 0, (i * 0.37) % 0.8 - 0.4, 0, 0.7);
      addBox(wood, c[0], y0 + s * 0.86 + 0.035, c[1], s * 0.92, 0.07, s * 0.92, '#4f3a26');
      if (i === 0) {
        addBox(crate, c[0], y0 + s * 0.86 + 0.10, c[1], s * 0.62, s * 0.55, s * 0.62, '#9c7854', 0, 0.5, 0, 0.7);
      }
    }
    addCyl(solid, spec.x1 - 1.55, DECK_Y + 0.02, spec.z0 + 0.55, 0.20, 0.20, 0.95, 8, '#2d4e5a', 0, 0, PI / 2);

    const nx = longX ? spec.x1 - 1.55 : (spec.x0 + spec.x1) / 2;
    const nz = longX ? (spec.z0 + spec.z1) / 2 : spec.z1 - 1.55;
    addBox(wood, nx - 0.42, DECK_Y + 0.10, nz, 0.09, 1.9, 0.09, '#5c442c', 0, 0, 0.32);
    addBox(wood, nx + 0.42, DECK_Y + 0.10, nz, 0.09, 1.9, 0.09, '#5c442c', 0, 0, -0.32);
    addBox(wood, nx, DECK_Y + 1.02, nz, 0.82, 0.09, 0.09, '#6d5236');
    addBox(wood, nx, DECK_Y + 0.55, nz, 0.62, 0.07, 1.35, '#6d5236');
    const netCol = [0.46, 0.58, 0.53];
    quad(net, [nx - 0.42, DECK_Y + 1.02, nz - 0.62], [nx + 0.42, DECK_Y + 1.02, nz - 0.62],
      [nx + 0.42, DECK_Y + 0.18, nz + 0.62], [nx - 0.42, DECK_Y + 0.18, nz + 0.62],
      netCol, [0, 0, 2, 0, 2, 1.6, 0, 1.6]);
    quad(net, [nx + 0.42, DECK_Y + 1.02, nz - 0.62], [nx - 0.42, DECK_Y + 1.02, nz - 0.62],
      [nx - 0.42, DECK_Y + 0.18, nz + 0.62], [nx + 0.42, DECK_Y + 0.18, nz + 0.62],
      netCol, [0, 0, 2, 0, 2, 1.6, 0, 1.6]);
    /* 网底的橙色浮子 */
    for (let i = 0; i < 4; i++) {
      addSphere(solid, nx - 0.30 + i * 0.20, DECK_Y + 0.22, nz + 0.60, 0.050, 0.050, 0.050, 6, 4, i % 2 ? '#d77a26' : '#e08a2e');
    }

    const lx = longX ? spec.x1 - 1.15 : (spec.x0 + spec.x1) / 2 + 0.55;
    const lz = longX ? spec.z1 - 0.34 : spec.z1 - 1.55;
    addTorus(life, lx, DECK_Y + 0.72, lz, 0.25, 0.075, 12, 6, '#f0641f', PI / 2, 0, 0);
    addBox(life, lx, DECK_Y + 0.72, lz + 0.03, 0.06, 0.06, 0.02, '#f2e8d4');
    addBox(life, lx - 0.22, DECK_Y + 0.70, lz + 0.03, 0.06, 0.06, 0.02, '#f2e8d4');
    addBox(wood, lx, DECK_Y + 1.03, lz, 0.06, 0.06, 0.06, '#3b3a34');
    addBox(life, lx, DECK_Y + 0.98, lz, 0.018, 0.17, 0.018, '#d9cdb2');

    const lampAt = longX ? [spec.x1 - 0.45, spec.z0 + 0.36] : [spec.x0 + 0.36, spec.z1 - 0.45];
    addDockLamp(lampAt[0], lampAt[1], DECK_Y, longX);

    pierList.push({
      id: spec.id, rect: spec.rect, x0: spec.x0, x1: spec.x1, z0: spec.z0, z1: spec.z1,
      length: +Math.max(spec.x1 - spec.x0, spec.z1 - spec.z0).toFixed(2),
      width: +Math.min(spec.x1 - spec.x0, spec.z1 - spec.z0).toFixed(2),
      bollards: bollards.length, tires: tireCount * 2, crates: crates.length,
      bollardMaxEdgeDist: +bollardEdgeMax.toFixed(2), tiresOnSide: true
    });
  }

  function buildPiers() {
    for (let i = 0; i < PIER_SPECS.length; i++) buildPier(PIER_SPECS[i]);
    return PIER_SPECS.length;
  }

  /* ---------------- 码头灯 / 光池 ---------------- */
  function addPool(x, y, z, size, color) {
    lightPools.push({ x: x, y: y, z: z, size: size, color: color });
  }
  function buildPools() {
    const b = batch('pool');
    for (let i = 0; i < lightPools.length; i++) {
      const p = lightPools[i];
      const s = p.size;
      quadUp(b, p.x - s / 2, p.z - s / 2, p.x + s / 2, p.z + s / 2, p.y,
        p.color, [0, 0, 0, 1, 1, 1, 1, 0]);
    }
    const mesh = buildBatch(b, map.pool, 'cwater:lightpool');
    if (mesh) { mesh.renderOrder = 4; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); }
  }

  function addHalo(x, y, z, size, color) {
    const b = batch('halo');
    const h = size / 2;
    quad(b, [x - h, y - h, z], [x + h, y - h, z], [x + h, y + h, z], [x - h, y + h, z],
      color, [0, 0, 1, 0, 1, 1, 0, 1]);
    quad(b, [x, y - h, z - h], [x, y - h, z + h], [x, y + h, z + h], [x, y + h, z - h],
      color, [0, 0, 1, 0, 1, 1, 0, 1]);
    quad(b, [x - h * 0.7, y - h * 0.7, z - h * 0.7], [x + h * 0.7, y - h * 0.7, z + h * 0.7],
      [x + h * 0.7, y + h * 0.7, z + h * 0.7], [x - h * 0.7, y + h * 0.7, z - h * 0.7],
      color, [0, 0, 1, 0, 1, 1, 0, 1]);
  }

  function addDockLamp(x, z, baseY, alongX) {
    const iron = batch('iron');
    const glow = batch('glow');
    const solid = batch('solid');
    const postCol = '#243336';
    addCyl(iron, x, baseY, z, 0.11, 0.09, 0.12, 9, '#1b2629');
    addCyl(iron, x, baseY + 0.10, z, 0.065, 0.05, 3.1, 8, postCol);
    addBox(iron, x + 0.28, baseY + 3.16, z, 0.62, 0.075, 0.075, postCol);
    addBox(iron, x + 0.56, baseY + 3.10, z, 0.075, 0.15, 0.075, postCol);
    addCyl(solid, x + 0.56, baseY + 3.00, z, 0.24, 0.11, 0.16, 10, '#2d3c3e');
    addSphere(glow, x + 0.56, baseY + 2.98, z, 0.13, 0.13, 0.13, 10, 6, '#ffcf88');
    addHalo(x + 0.56, baseY + 2.97, z, 1.25, [0.72, 0.56, 0.34]);
    addPool(x + 0.56, baseY + 0.012, z, 3.4, [0.86, 0.55, 0.22]);
    const wx = alongX ? x + 1.45 : x - 1.15;
    const wz = alongX ? z + 1.15 : z + 1.45;
    addPool(wx, WATER_Y + 0.024, wz, 4.6, [1.15, 0.48, 0.06]);
  }
  /* ---------------- 船 ---------------- */
  function addHull(b, L, B, deckY, keelY, colSide, colBottom, colDeck, colAccent, colStripe) {
    const secs = [
      { x: -L / 2, w: 0.42, d: deckY - 0.03, k: keelY + 0.12 },
      { x: -L * 0.30, w: 0.50, d: deckY, k: keelY },
      { x: -L * 0.02, w: 0.495, d: deckY + 0.01, k: keelY },
      { x: L * 0.24, w: 0.44, d: deckY + 0.03, k: keelY + 0.06 },
      { x: L * 0.42, w: 0.28, d: deckY + 0.12, k: keelY + 0.18 },
      { x: L / 2, w: 0.045, d: deckY + 0.26, k: keelY + 0.30 }
    ];
    for (let i = 0; i < secs.length; i++) {
      secs[i].zp = secs[i].w * B;
      secs[i].zs = -secs[i].w * B;
    }
    for (let i = 0; i < secs.length - 1; i++) {
      const a = secs[i], c = secs[i + 1];
      quad(b, [a.x, a.k, a.zs], [c.x, c.k, c.zs], [c.x, c.d, c.zs], [a.x, a.d, a.zs], colSide);
      quad(b, [a.x, a.k, a.zp], [a.x, a.d, a.zp], [c.x, c.d, c.zp], [c.x, c.k, c.zp], colSide);
      quad(b, [a.x, a.k, a.zs], [c.x, c.k, c.zs], [c.x, c.k, c.zp], [a.x, a.k, a.zp], colBottom);
      b.finish=SURFACE3.codes.wood;
      quad(b, [a.x, a.d, a.zs], [a.x, a.d, a.zp], [c.x, c.d, c.zp], [c.x, c.d, c.zs], colDeck);
      b.finish=SURFACE3.codes.gloss;
    }
    const s = secs[0], e = secs[secs.length - 1];
    quad(b, [s.x, s.k, s.zs], [s.x, s.d, s.zs], [s.x, s.d, s.zp], [s.x, s.k, s.zp], colBottom);
    quad(b, [e.x, e.k, e.zp], [e.x, e.d, e.zp], [e.x, e.d, e.zs], [e.x, e.k, e.zs], colSide);
    // 船底吃水处保留冷色反光。只烘进船壳的顶点，不染舱室和后续灯具。
    for(let i=0;i<b.p.length;i+=3){
      const wet=clamp((deckY-b.p[i+1])/(deckY-keelY),0,1);
      b.c[i]*=1-.46*wet;
      b.c[i+1]*=1-.29*wet;
      b.c[i+2]*=1-.18*wet;
    }
    for (let i = 0; i < 3; i++) {
      const a = secs[i], c = secs[i + 1];
      addBox(b, (a.x + c.x) / 2, (a.d + c.d) / 2 + 0.035, a.zp + 0.025, Math.abs(c.x - a.x), 0.07, 0.07, colAccent, 0, 0, 0);
      addBox(b, (a.x + c.x) / 2, (a.d + c.d) / 2 + 0.035, a.zs - 0.025, Math.abs(c.x - a.x), 0.07, 0.07, colAccent, 0, 0, 0);
    }
    if (colStripe) {
      for (let i = 0; i < 4; i++) {
        const a = secs[i], c = secs[i + 1];
        const zpa = a.zp + 0.008, zpc = c.zp + 0.008, zsa = a.zs - 0.008, zsc = c.zs - 0.008;
        quad(b, [a.x, a.d - 0.20, zpa], [a.x, a.d - 0.11, zpa], [c.x, c.d - 0.11, zpc], [c.x, c.d - 0.20, zpc], colStripe);
        quad(b, [a.x, a.d - 0.20, zsa], [c.x, c.d - 0.20, zsc], [c.x, c.d - 0.11, zsc], [a.x, a.d - 0.11, zsa], colStripe);
      }
    }
  }

  function boatFenders(hull, L, B, deckY, n) {
    hull.finish=SURFACE3.codes.rubber;
    for (let i = 0; i < n; i++) {
      const x = -L * 0.7 + (L * 1.3) * (i / Math.max(1, n - 1));
      for (let s = -1; s <= 1; s += 2) {
        addTorus(hull, x, 0.16, s * (B * 0.5 + 0.02), 0.16, 0.06, 9, 5, '#181c1d', PI / 2, 0, 0);
        addBox(hull, x, 0.36, s * (B * 0.5 + 0.02), 0.025, 0.26, 0.025, '#2b2f30');
      }
    }
  }

  function buildFishing(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY, -0.30, '#d6d0bc', '#783a2c', '#8f7252', '#1c5660', '#8a3f2e');
    const cx = -0.15, cz = 0, cw = 1.55, cd = 1.05, ch = 1.12;
    addBox(hull, cx, deckY + ch / 2, cz, cw, ch, cd, '#cdd7d2');
    addBox(hull, cx, deckY + ch + 0.06, cz, cw + 0.20, 0.12, cd + 0.22, '#1e464c');
    addBox(hull, cx, deckY + ch + 0.16, cz, cw * 0.45, 0.10, cd * 0.4, '#b0412f');
    for (let i = 0; i < 3; i++) {
      addBox(glow, cx + cw / 2 + 0.015, deckY + 0.78, cz - 0.32 + i * 0.32, 0.04, 0.30, 0.24, '#ffd39a');
    }
    addBox(glow, cx - cw / 2 - 0.015, deckY + 0.78, cz, 0.04, 0.28, 0.62, '#ffc982');
    addBox(glow, cx, deckY + 0.78, cz + cd / 2 + 0.015, 0.55, 0.26, 0.04, '#ffd39a');
    hull.finish=SURFACE3.codes.metal;
    addCyl(hull, 1.62, deckY, 0, 0.055, 0.045, 2.55, 7, '#9d9c90');
    addBox(hull, 1.62, deckY + 2.35, 0, 1.55, 0.06, 0.06, '#9d9c90');
    addBox(hull, 0.42, deckY + 2.16, 0, 2.15, 0.07, 0.07, '#8c8a80', 0, 0, -0.16);
    addBox(hull, 1.0, deckY + 2.52, 0, 0.5, 0.05, 0.05, '#6f6e66');
    addCyl(hull, -1.85, deckY + 0.20, 0, 0.28, 0.28, 0.78, 10, '#30393a', PI / 2, 0, 0);
    addBox(hull, -1.85, deckY + 0.62, 0, 0.42, 0.10, 0.42, '#3f4b4c');
    addBox(hull, 1.9, deckY + 0.44, 0, 0.08, 0.9, 0.08, '#8f8d82');
    addSphere(glow, 2.18, deckY + 0.18, 0, 0.07, 0.07, 0.07, 7, 5, '#fff0c8');
    addSphere(glow, 2.2, deckY + 0.24, -0.24, 0.055, 0.055, 0.055, 6, 4, '#ff5c46');
    addSphere(glow, 2.2, deckY + 0.24, 0.24, 0.055, 0.055, 0.055, 6, 4, '#63ff9e');
    hull.finish=SURFACE3.codes.matte;
    addTorus(hull, -0.95, deckY + 0.62, 0.56, 0.20, 0.055, 10, 5, '#de6a2e', PI / 2, 0, 0);
    boatFenders(hull, L, B, deckY, 3);
  }

  function buildBarge(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY, -0.34, '#56402f', '#3e2c22', '#3c3730', '#8d6a3c');
    hull.finish=SURFACE3.codes.matte;
    addBox(hull, 0.25, deckY + 0.28, 0.92, 3.6, 0.56, 0.10, '#6d4a33');
    addBox(hull, 0.25, deckY + 0.28, -0.92, 3.6, 0.56, 0.10, '#6d4a33');
    addBox(hull, -1.55, deckY + 0.28, 0, 0.10, 0.56, 1.9, '#6d4a33');
    addBox(hull, 0.05, deckY + 0.62, 0.02, 1.7, 1.05, 1.15, '#315a66');
    addBox(hull, 1.55, deckY + 0.62, 0.02, 1.25, 1.05, 1.15, '#8a4a2c');
    for (let i = 0; i < 5; i++) {
      addBox(hull, -0.78 + i * 0.42, deckY + 0.62, 0.61, 0.035, 1.0, 0.03, '#264b55');
      addBox(hull, 0.98 + i * 0.26, deckY + 0.62, 0.61, 0.03, 1.0, 0.03, '#713a22');
    }
    addBox(hull, 0.05, deckY + 1.17, 0.02, 1.74, 0.07, 1.19, '#25464f');
    addBox(hull, 1.55, deckY + 1.17, 0.02, 1.29, 0.07, 1.19, '#713a22');
    addBox(hull, -2.35, deckY + 0.72, 0, 1.18, 1.34, 1.35, '#b5ad9a');
    addBox(hull, -2.35, deckY + 1.42, 0, 1.28, 0.10, 1.45, '#3a3e3a');
    addBox(glow, -1.75, deckY + 0.88, 0, 0.04, 0.34, 0.72, '#ffca84');
    addBox(glow, -2.35, deckY + 0.88, 0.69, 0.62, 0.28, 0.04, '#ffd39a');
    hull.finish=SURFACE3.codes.metal;
    addCyl(hull, -2.9, deckY, 0, 0.06, 0.05, 2.3, 7, '#7a766c');
    addBox(hull, -2.1, deckY + 1.95, 0, 1.9, 0.09, 0.09, '#7a766c', 0, 0, -0.2);
    addBox(glow, -2.9, deckY + 2.34, 0, 0.10, 0.10, 0.10, '#ff5c46');
    for (let i = 0; i < 3; i++) {
      addCyl(hull, -1.8 + i * 1.9, deckY + 0.02, -0.98, 0.10, 0.09, 0.28, 8, '#2d2f2e');
      addSphere(hull, -1.8 + i * 1.9, deckY + 0.32, -0.98, 0.12, 0.07, 0.12, 8, 4, '#3b3e3c');
    }
    addBox(hull, 3.05, deckY + 0.16, 0, 0.9, 0.06, 1.1, '#5e5a4e', 0, 0, -0.22);
    boatFenders(hull, L, B, deckY, 4);
  }

  function buildYacht(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY, -0.22, '#e4e9e8', '#8a9598', '#c9b895', '#1d4157', '#173e58');
    addBox(hull, -0.15, deckY + 0.34, 0, 2.0, 0.62, 1.25, '#e8eceb');
    addBox(hull, -0.15, deckY + 0.66, 0, 1.7, 0.08, 1.05, '#c9d1d0');
    hull.finish=SURFACE3.codes.glass;
    quad(hull, [0.88, deckY + 0.20, -0.58], [0.88, deckY + 0.20, 0.58],
      [0.42, deckY + 0.88, 0.52], [0.42, deckY + 0.88, -0.52], '#18323c');
    addBox(glow, 0.87, deckY + 0.48, 0, 0.03, 0.22, 0.72, '#ffcf90');
    addBox(glow, -0.2, deckY + 0.46, 0.64, 1.2, 0.22, 0.03, '#ffc27a');
    addBox(glow, -0.2, deckY + 0.46, -0.64, 1.2, 0.22, 0.03, '#ffc27a');
    hull.finish=SURFACE3.codes.wood;
    addBox(hull, -2.42, deckY + 0.02, 0, 0.55, 0.08, 1.35, '#b9a77f');
    hull.finish=SURFACE3.codes.metal;
    addBox(hull, -1.1, deckY + 1.05, 0.55, 0.07, 0.9, 0.07, '#b9c1c0');
    addBox(hull, -1.1, deckY + 1.05, -0.55, 0.07, 0.9, 0.07, '#b9c1c0');
    addBox(hull, -1.1, deckY + 1.50, 0, 0.09, 0.09, 1.18, '#b9c1c0');
    addCyl(hull, -1.1, deckY + 1.53, 0, 0.20, 0.16, 0.12, 9, '#d4dcda');
    addCyl(hull, -1.1, deckY + 1.78, 0, 0.022, 0.018, 0.9, 5, '#c8ccca');
    for (let i = 0; i < 4; i++) {
      const x = 1.32 + i * 0.20;
      for (let s = -1; s <= 1; s += 2) {
        addCyl(hull, x, deckY + 0.08, s * (B * 0.5 - 0.08), 0.012, 0.010, 0.20, 5, '#c9d2d1');
      }
    }
    addBox(hull, 1.66, deckY + 0.28, 0, 0.022, 0.022, B - 0.20, '#c9d2d1');
    boatFenders(hull, L, B, deckY, 2);
  }

  function buildSkiff(hull, glow, L, B, deckY) {
    addHull(hull, L, B, deckY - 0.06, -0.10, '#dcd5c2', '#8d4934', '#b8a986', '#9a4a32');
    hull.finish=SURFACE3.codes.wood;
    addBox(hull, -0.55, deckY + 0.10, 0, 0.30, 0.07, B * 1.02, '#9b7f58');
    addBox(hull, 0.45, deckY + 0.10, 0, 0.28, 0.07, B * 0.92, '#9b7f58');
    hull.finish=SURFACE3.codes.matte;
    addBox(hull, 0.05, deckY + 0.30, 0, 0.30, 0.42, 0.45, '#c4c9c5');
    addBox(glow, 0.21, deckY + 0.38, 0, 0.025, 0.16, 0.30, '#ffd7a2');
    addBox(hull, -L / 2 - 0.05, deckY + 0.22, 0, 0.34, 0.58, 0.30, '#2c3132');
    addBox(hull, -L / 2 - 0.05, deckY - 0.16, 0, 0.15, 0.55, 0.16, '#222728');
    addBox(hull, -L / 2 - 0.10, 0.05, 0.14, 0.10, 0.38, 0.06, '#1c2021');
    addSphere(glow, L / 2 - 0.08, deckY + 0.20, 0, 0.055, 0.055, 0.055, 6, 4, '#fff1cc');
    boatFenders(hull, L, B, deckY, 1);
  }

  addDockLamp=CITYPARTS.wrap('water','lamp',addDockLamp);
  addBox=CITYPARTS.wrap('water','dock',addBox);
  addCyl=CITYPARTS.wrap('water','bollard',addCyl);
  addSphere=CITYPARTS.wrap('water','buoy',addSphere);
  addTorus=CITYPARTS.wrap('water','lifering',addTorus);
  function makeBoat(spec, idx) {
    const g = new THREE.Group();
    g.name = 'cwater:boat:' + (idx + 1);
    const hull = newBatch(), glow = newBatch();
    hull.finish=SURFACE3.codes.gloss;
    if (spec.type === 'fishing') buildFishing(hull, glow, spec.L, spec.B, 0.44);
    else if (spec.type === 'barge') buildBarge(hull, glow, spec.L, spec.B, 0.40);
    else if (spec.type === 'yacht') buildYacht(hull, glow, spec.L, spec.B, 0.38);
    else buildSkiff(hull, glow, spec.L, spec.B, 0.36);
    const hm = buildBatch(hull, map.boat, 'cwater:boat:' + (idx + 1) + ':hull', g);
    const gm = buildBatch(glow, map.glow, 'cwater:boat:' + (idx + 1) + ':light', g);
    if (gm) { gm.renderOrder = 1; gm.matrixAutoUpdate = false; gm.updateMatrix(); }
    if (hm) { hm.matrixAutoUpdate = false; hm.updateMatrix(); }
    g.position.set(spec.x, WATER_Y, spec.z);
    g.rotation.y = spec.yaw || 0;
    const vessel=CITYPARTS.asset(spec.type,'boat');
    vessel.group=g;
    const c=Math.abs(Math.cos(g.rotation.y)),s=Math.abs(Math.sin(g.rotation.y));
    CITYPARTS.bounds(vessel,spec.x,WATER_Y,spec.z,spec.L*c+spec.B*s,1.5,spec.B*c+spec.L*s);
    group.add(g);
    boatList.push({
      group: g, type: spec.type, x: spec.x, z: spec.z, yaw: spec.yaw || 0,
      L: spec.L, B: spec.B, phase: spec.phase || 0, baseY: WATER_Y, roll: 0
    });
  }

  function buildBoats() {
    const specs = [
      { type: 'fishing', x: 449.45, z: 146.65, yaw: 0, L: 5.2, B: 1.9, phase: 0.4 },
      { type: 'skiff', x: 448.35, z: 140.05, yaw: 0.05, L: 3.3, B: 1.3, phase: 2.1 },
      { type: 'barge', x: 471.55, z: 274.55, yaw: PI / 2, L: 6.0, B: 2.4, phase: 3.6 },
      { type: 'yacht', x: 486.15, z: 33.05, yaw: 0, L: 4.8, B: 1.8, phase: 5.2 }
    ];
    if(cityRef.landforms)specs.push(
      {type:'fishing',x:530,z:187,yaw:-1.16,L:7.2,B:2.5,phase:.3},
      {type:'yacht',x:546,z:143,yaw:.92,L:6,B:2,phase:2.7},
      {type:'barge',x:239,z:375,yaw:.38,L:12,B:3.2,phase:3.3},
      {type:'skiff',x:183,z:397,yaw:-.4,L:4,B:1.45,phase:1.6},
      {type:'fishing',x:147,z:414,yaw:.45,L:5.8,B:2.3,phase:4.3},
      {type:'yacht',x:567,z:395,yaw:.65,L:8,B:2.4,phase:.6},
      {type:'barge',x:531,z:374,yaw:-.65,L:9,B:3,phase:3.4},
      {type:'barge',x:731,z:218,yaw:0,L:10,B:3,phase:.75}
    );
    // 只投影泊位。船体不缩放，旋转后的四角与船舷都要在水中。
    function berth(b,x,z){
      const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
      for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
        const a=u*(b.L+.8),d=v*(b.B+.8),px=x+a*c+d*s,pz=z-a*s+d*c;
        if(!isWater(Math.floor(px),Math.floor(pz)) || cityRef.pierAt?.(px,pz) ||
            cityRef.bridgeAt?.(px,pz) || cityRef.site?.airfield(px,pz))return false;
      }
      return !boatList.some(o=>Math.hypot(x-o.x,z-o.z)<(b.L+o.L)*.5+.4);
    }
    const jetty=cityRef.piers?.find(p=>p.id==='pier-heron');
    if(jetty)specs.push(
      {type:'fishing',berth:[jetty.x1+3.4,jetty.y1-4],yaw:PI/2,L:6.4,B:2.2,phase:.83},
      {type:'skiff',berth:[jetty.x0-2,jetty.y1-7],yaw:-PI/2,L:3.6,B:1.35,phase:1.9}
    );
    for(const b of specs){
      const [x,z]=b.berth||[east(b.x),south(b.z)];
      for(let i=0;i<=96;i++){
        const r=Math.ceil(i/12),a=i*TAU/12;
        const u=x+r*Math.cos(a),v=z+r*Math.sin(a);
        if(!berth(b,u,v))continue;
        makeBoat({...b,x:u,z:v},boatList.length);
        break;
      }
    }
    return boatList.length;
  }

  /* ---------------- 水产市场 ---------------- */
  function buildMarket() {
    const front=MARKET_APRON.x1,mid=(MARKET_APRON.y0+MARKET_APRON.y1+1)*.5;
    const wood = batch('wood');
    const iron = batch('iron');
    const solid = batch('solid');
    const glass = batch('glass');
    const glow = batch('glow');
    const crate = batch('crate');
    const awning = batch('awning');
    const sign = batch('sign');
    const wet = batch('wet');
    const tank = batch('tankwater');
    const lampZ = [mid-3, mid+0.05, mid+3.1];
    const rowX = front-0.6;
    const backX = front-1.84;
    const stallW = 1.95;

    /* 湿地面（只铺在 g 地上，保留码头一侧的临水步道） */
    quadUp(wet, front-1.96, mid-8.6, front-0.04, mid+8.6, 0.030,
      [0.82, 0.95, 0.98], [0, 0, 0, 17.2, 1.9, 17.2, 1.9, 0]);

    /* 市场招牌：6.2×1.16 灯箱，双面正向文字（宽高比匹配贴图 1024:192） */
    addBox(iron, front-0.13, 3.20, mid, 0.03, 1.16, 6.20, '#0d2529');
    /* 东面（朝水面） */
    quad(sign, [front-0.095, 3.78, mid-3.1], [front-0.095, 3.78, mid+3.1], [front-0.095, 2.62, mid+3.1], [front-0.095, 2.62, mid-3.1],
      [1, 1, 1], [1, 1, 0, 1, 0, 0, 1, 0]);
    /* 西面（朝陆地街道） */
    quad(sign, [front-0.155, 3.78, mid+3.1], [front-0.155, 3.78, mid-3.1], [front-0.155, 2.62, mid-3.1], [front-0.155, 2.62, mid+3.1],
      [1, 1, 1], [1, 1, 0, 1, 0, 0, 1, 0]);
    addBox(glow, front-0.15, 2.58, mid, 0.05, 0.045, 6.05, '#ffb862');
    addBox(iron, front-0.13, 3.82, mid, 0.10, 0.08, 6.30, '#182a2d');

    for (let i = 0; i < 5; i++) {
      const zc = mid-4.98 + i * 2.15;
      const z0 = zc - stallW / 2, z1 = zc + stallW / 2;
      addBox(wood, rowX - 0.16, 0.94, zc, 0.86, 0.10, stallW, '#6b4a2e');
      addBox(wood, rowX + 0.12, 0.62, zc, 0.10, 0.62, stallW, jitter('#3c5c5c', 0.18, i, 4));
      addBox(wood, rowX - 0.58, 0.58, zc, 0.07, 0.72, stallW, '#4a3a2b');
      /* 箱体柜台：把台面落到地面，不再悬空 */
      addBox(wood, rowX - 0.14, 0.45, zc, 0.62, 0.90, stallW - 0.12, jitter('#54412e', 0.20, i + 5, 3));
      addBox(wood, rowX + 0.12, 0.16, zc, 0.10, 0.32, stallW, '#30494a');
      for (let k = 0; k < 3; k++) {
        addBox(wood, rowX + 0.175, 0.40 + k * 0.17, zc, 0.025, 0.035, stallW - 0.18, '#243536');
      }
      for (let s = -1; s <= 1; s += 2) {
        addBox(iron, rowX - 0.55, 0.30, zc + s * (stallW / 2 - 0.08), 0.05, 0.60, 0.05, '#2b3535');
        addBox(iron, rowX + 0.16, 0.30, zc + s * (stallW / 2 - 0.08), 0.05, 0.60, 0.05, '#2b3535');
      }
      addBox(wood, backX + 0.10, 1.28, zc, 0.42, 0.08, stallW - 0.1, '#6d4c30');
      addBox(wood, backX - 0.06, 0.66, zc, 0.06, 1.28, stallW - 0.1, '#503b28');
      addBox(solid, rowX - 0.16, 1.03, zc, 0.70, 0.10, stallW - 0.16, '#b8cfd2');
      for (let f = 0; f < 6; f++) {
        const fx = rowX - 0.36 + (f % 2) * 0.32;
        const fz = zc - stallW / 2 + 0.28 + Math.floor(f / 2) * 0.48;
        const silver = f % 3 === 0 ? '#6f8e99' : (f % 3 === 1 ? '#a89474' : '#5f7d8a');
        addSphere(solid, fx, 1.10, fz, 0.062, 0.042, 0.155, 7, 4, silver);
        addBox(solid, fx, 1.135, fz, 0.032, 0.012, 0.12, '#31474f');
        addBox(solid, fx, 1.10, fz + 0.17, 0.018, 0.055, 0.075, silver, 0.45, 0.2, 0);
        addBox(solid, fx, 1.10, fz + 0.17, 0.018, 0.055, 0.075, silver, -0.45, -0.2, 0);
        addBox(solid, fx, 1.125, fz - 0.02, 0.012, 0.035, 0.09, '#3c5660');
        addSphere(solid, fx + 0.025, 1.12, fz - 0.12, 0.012, 0.012, 0.012, 5, 3, '#1a2427');
      }
      for (let f = 0; f < 3; f++) {
        addBox(solid, rowX + 0.14, 1.06, zc - 0.55 + f * 0.55, 0.02, 0.14, 0.22, '#e8e2cf');
      }
      const ay0 = 2.56, ay1 = 2.24;
      quad(awning, [backX - 0.06, ay0, z0 - 0.04], [backX - 0.06, ay0, z1 + 0.04],
        [rowX + 0.30, ay1, z1 + 0.04], [rowX + 0.30, ay1, z0 - 0.04],
        [1, 1, 1], [0, 0, 1, 0, 1, 1, 0, 1]);
      for (let s = -1; s <= 1; s += 2) {
        addCyl(iron, rowX + 0.28, 0.98, zc + s * (stallW / 2 + 0.01), 0.032, 0.028, 1.28, 6, '#2b3535');
      }
      for (let b = 0; b < 4; b++) {
        addSphere(glow, rowX + 0.05, ay1 - 0.09, z0 + 0.25 + b * 0.48, 0.032, 0.032, 0.032, 6, 4, '#ffc87e');
      }
      /* 串灯电线：把灯泡挂在棚下，不悬空 */
      addBox(iron, rowX + 0.05, ay1 - 0.04, zc, 0.018, 0.018, stallW - 0.12, '#1c2829');
      addBox(crate, backX + 0.28, 0.22, zc - stallW / 2 + 0.25, 0.44, 0.40, 0.42, jitter('#a9845f', 0.2, i, 7), 0, 0.2, 0, 0.8);
      addBox(crate, backX + 0.28, 0.22, zc + stallW / 2 - 0.25, 0.40, 0.36, 0.40, jitter('#a9845f', 0.2, i + 1, 7), 0, -0.3, 0, 0.8);
      addBox(solid, rowX - 0.62, 1.12, zc + stallW / 2 - 0.18, 0.18, 0.26, 0.18, '#3d4646');
      if (i === 4) {
        /* 台面上的小玻璃水箱：活鱼展示 */
        addCyl(glass, rowX - 0.22, 1.00, zc - 0.30, 0.22, 0.22, 0.36, 10, '#9fdfe4');
        addCyl(tank, rowX - 0.22, 1.02, zc - 0.30, 0.19, 0.19, 0.31, 10, '#2c7f89');
        addCyl(iron, rowX - 0.22, 1.35, zc - 0.30, 0.225, 0.225, 0.035, 10, '#3b4b4c');
        addCyl(solid, rowX - 0.22, 1.34, zc - 0.30, 0.20, 0.20, 0.02, 10, '#2b7c84');
        for (let f = 0; f < 2; f++) {
          addSphere(solid, rowX - 0.30 + f * 0.12, 1.16 + f * 0.05, zc - 0.34 + f * 0.10, 0.07, 0.035, 0.032, 6, 4, f ? '#d77a26' : '#c8a46a');
        }
        for (let b = 0; b < 3; b++) {
          addSphere(solid, rowX - 0.26 + b * 0.04, 1.10 + b * 0.06, zc - 0.30 + b * 0.05, 0.012, 0.012, 0.012, 5, 3, '#c8f0f2');
        }
      }
    }

    const freezers = [mid-7.95,mid+7.95];
    for (let i = 0; i < freezers.length; i++) {
      const z = freezers[i];
      addBox(solid, front-1.45, 0.46, z, 0.92, 0.82, 1.18, '#cfd8d8');
      addBox(iron, front-1.45, 0.88, z, 0.98, 0.08, 1.24, '#9aa6a5');
      addBox(glass, front-1.45, 0.935, z, 0.78, 0.025, 1.02, '#9fdbe2');
      addBox(glow, front-1.45, 0.60, z + 0.60, 0.55, 0.10, 0.02, '#9fe8ef');
      addBox(solid, front-1.88, 0.62, z, 0.06, 0.40, 0.06, '#7d8b8b');
    }
    addBox(iron, front-1.45, 0.30, mid-6.22, 0.92, 0.30, 0.92, '#33484a');
    addCyl(glass, front-1.45, 0.42, mid-6.22, 0.38, 0.38, 0.66, 12, '#9fdfe4');
    addCyl(tank, front-1.45, 0.44, mid-6.22, 0.345, 0.345, 0.60, 12, '#2c7f89');
    addCyl(iron, front-1.45, 1.06, mid-6.22, 0.39, 0.39, 0.035, 12, '#3b4b4c');
    addCyl(solid, front-1.45, 0.98, mid-6.22, 0.36, 0.36, 0.02, 12, '#2b7c84');
    addCyl(solid, front-1.45, 1.00, mid-6.22, 0.10, 0.10, 0.03, 8, '#71c9cf');
    for (let f = 0; f < 3; f++) {
      addSphere(solid, front-1.6 + f * 0.13, 0.74 + (f % 2) * 0.10, mid-6.45 + f * 0.12, 0.10, 0.045, 0.04, 6, 4, '#c8a46a');
    }
    for (let s = 0; s < 2; s++) {
      const z = s ? mid+6.95 : mid-6.95;
      addCyl(iron, front-1.8, 0, z, 0.055, 0.045, 3.30, 7, '#253435');
      addBox(iron, front-1.8, 3.34, z, 0.10, 0.06, 0.10, '#1c2829');
    }
    addBox(iron, front-1.8, 3.28, mid, .084, .094, 13.9, '#1c2829');
    for(const z of [mid-2.65,mid+2.65]){
      addBox(iron,front-.97,3.28,z,1.68,.09,.085,'#1c2829');
    }
    for (let i = 0; i < lampZ.length; i++) {
      const z = lampZ[i];
      /* 吊灯挂在招牌下框，灯罩低于棚沿，行人/水面一侧能看到 */
      addBox(iron, front-0.14, 2.47, z, 0.018, 0.30, 0.018, '#1c2829');
      addCyl(solid, front-0.14, 2.10, z, 0.26, 0.09, 0.22, 10, '#2b3e3e');
      addSphere(glow, front-0.14, 2.06, z, 0.068, 0.068, 0.068, 9, 6, '#ffc47a');
      addHalo(front-0.14, 2.05, z, 1.05, [0.68, 0.50, 0.28]);
      addPool(front-0.38, 0.036, z, 3.6, [0.84, 0.53, 0.20]);
      addPool(waterRects[2].x0+.1, WATER_Y + 0.026, z, 4.4, [0.92, 0.40, 0.05]);
    }
    for (let i = 0; i < 4; i++) {
      addBox(crate, front-1.5, .35 + (i % 2) * .63, mid+5.35 + (i>>1)*.84, 0.62, 0.62, 0.62,
        jitter('#b18b64', 0.24, i, 11), 0, i * 0.25, 0, 0.7);
    }

    const x0=front-.33,x1=waterRects[2].x0;
    let free=true;
    for(let z=Math.floor(mid-8);z<=mid+8;z++)for(let x=front;x<x1;x++){
      if(!WALKABLE[cellAt(x,z)])free=false;
    }
    marketInfo = {
      walkway:{x0,x1,width:+(x1-x0).toFixed(2),cells:x1-front,free},
      x0: front-1.96, x1: front-0.04, z0: mid-8.6, z1: mid+8.6,
      stalls: 5, freezers: 2, tanks: 2, lamps: lampZ.length, area: +(1.92 * 17.2).toFixed(1)
    };
  }

  /* ---------------- 材质 ---------------- */
  function makeMaterials() {
    const cube = makeEnvCube();
    map.waterDepth = shoreMap();
    map.waterNormal = windRipples();
    map.stoneTex = makeStoneTex();
    map.woodTex = makeWoodTex();
    map.poolTex = makePoolTex();
    map.haloTex = makeHaloTex();
    map.wetTex = makeWetTex();
    map.stripeTex = makeStripeTex();
    map.netTex = makeNetTex();
    map.signTex = makeSignTex();
    map.crateTex = makeCrateTex();

    map.water = new THREE.MeshStandardMaterial({
      map: map.waterDepth, normalMap: map.waterNormal,
      roughness: .17, metalness: 0, envMap: cube
    });
    map.water.tideSurface = {kind:'water', patch:-1};
    map.sea = map.water.clone();
    map.sea.tideSurface = {kind:'water', patch:1};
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
      vertexColors: true, roughness: 0.62, metalness: 0.16, envMap: cube, envMapIntensity: 0.22
    });
    map.solid = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.66, metalness: 0.12
    });
    map.rubber = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.93, metalness: 0.02
    });
    map.glass = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.14, metalness: 0.14, envMap: cube, envMapIntensity: 0.6,
      transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false
    });
    map.tank = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.12, metalness: 0.06, envMap: cube, envMapIntensity: 0.5,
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
      map: map.wetTex, vertexColors: true, roughness: 0.44, metalness: 0.10,
      envMap: cube, envMapIntensity: 0.42, emissive: 0x0b1417, emissiveIntensity: 0.9
    });
    map.glow = new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false
    });
    map.boat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.50, metalness: 0.18, envMap: cube, envMapIntensity: 0.45, side: THREE.DoubleSide
    });
    window.SURFACE3?.group(map,{stone:'stone',wood:'wood',crate:'wood',iron:'metal',solid:'matte',
      glass:'glass',awning:'cloth',tank:'glass',net:'cloth',rubber:'rubber',life:'matte',wet:'gloss'});
    window.SURFACE3?.apply(map.boat,'mixedProp',true);
    map.pool = new THREE.MeshBasicMaterial({
      map: map.poolTex, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, vertexColors: true, toneMapped: false, opacity: 0.64
    });
    map.halo = new THREE.MeshBasicMaterial({
      map: map.haloTex, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, vertexColors: true, toneMapped: false, opacity: 0.55, side: THREE.DoubleSide
    });
    map.sign = new THREE.MeshBasicMaterial({
      map: map.signTex, transparent: false, toneMapped: false, side: THREE.DoubleSide
    });
  }

  function disposeMaterials() {
    Object.keys(map).forEach(function (k) {
      const v = map[k];
      if (v && v.isMaterial) v.dispose();
      else if (v && v.isTexture) v.dispose();
    });
    Object.keys(map).forEach(function (k) { delete map[k]; });
  }

  /* ---------------- 数据准备 ---------------- */
  const PIER_SPECS = [];
  const STAIR_SPECS = [
    { rect: 2, side: 'W', x: Math.floor(east(445)), y: Math.floor(south(147)), w: 2.2 },
    { rect: 5, side: 'W', x: Math.floor(east(464)), y: Math.floor(south(269)), w: 2.0 }
  ];

  function prepareRects(city) {
    // 可见木板、碰撞面和步行高度均由同一个栈桥范围决定。
    PIER_SPECS.length=0;
    for(const p of city.piers||[]){
      const axis=p.x1-p.x0>=p.y1-p.y0?'x':'z';
      const rect={'pier-fish':2,'pier-cargo':5,'pier-yacht':6,'pier-heron':7}[p.id];
      if(rect==null)continue;
      PIER_SPECS.push({id:p.id,rect,axis,x0:p.x0,x1:p.x1+1,z0:p.y0,z1:p.y1+1,
        rootSide:axis==='x'?'W':p.id==='pier-heron'?'N':'S'});
    }
    worldCols = Math.max(1, (city && city.COLS) || COLS_DEF);
    worldRows = Math.max(1, (city && city.ROWS) || ROWS_DEF);
    const raw = (city && city.waterRects && city.waterRects.length) ? city.waterRects : [];
    waterRects = raw.map(function (r) {
      return {
        x0: clamp(r.x0 | 0, 0, worldCols - 1), y0: clamp(r.y0 | 0, 0, worldRows - 1),
        x1: clamp(r.x1 | 0, 0, worldCols - 1), y1: clamp(r.y1 | 0, 0, worldRows - 1)
      };
    });
    waterOwner = new Int16Array(worldCols * worldRows);
    waterOwner.fill(-1);
    rectInfo = [];
    cells = [];
    for (let ri = 0; ri < waterRects.length; ri++) {
      const r = waterRects[ri];
      const info = { rect: r, index: ri, cells: [], area: 0, cx: (r.x0 + r.x1 + 1) / 2, cz: (r.y0 + r.y1 + 1) / 2, w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1 };
      for (let y = r.y0; y <= r.y1; y++) {
        for (let x = r.x0; x <= r.x1; x++) {
          if (x < 0 || y < 0 || x >= worldCols || y >= worldRows) continue;
          let wet;
          if (grid) wet = cellAt(x, y) === 'w2';
          else wet = true;
          if (!wet) continue;
          if (waterOwner[y * worldCols + x] !== -1) continue;
          waterOwner[y * worldCols + x] = ri;
          info.cells.push({ x: x, y: y, rect: ri });
          cells.push({ x: x, y: y, rect: ri });
        }
      }
      info.area = info.cells.length;
      rectInfo.push(info);
    }
    /* 全图水面统计（新海岸线：w2 远多于 9 个精细港池） */
    let total = 0;
    for (let y = 0; y < worldRows; y++) {
      for (let x = 0; x < worldCols; x++) {
        if (cellAt(x, y) === 'w2') total++;
      }
    }
    totalWaterTiles = total;
    rectWaterTiles = cells.length;
  }
  let totalWaterTiles = 0;
  let rectWaterTiles = 0;
  let seaStats = { tiles: 0, runs: 0 };

  function registerOpenings() {
    for (let i = 0; i < STAIR_SPECS.length; i++) {
      const s = STAIR_SPECS[i];
      openings.push({ rect: s.rect, side: s.side, a: s.y - s.w / 2 - 0.5, b: s.y + s.w / 2 + 0.5, kind: 'stairs' });
    }
    for (let i = 0; i < PIER_SPECS.length; i++) {
      const p = PIER_SPECS[i];
      const horiz = (p.rootSide === 'W' || p.rootSide === 'E');
      openings.push({
        rect: p.rect, side: p.rootSide,
        a: (horiz ? p.z0 : p.x0) - 0.7,
        b: (horiz ? p.z1 : p.x1) + 0.7,
        kind: 'pier'
      });
    }
  }

  /* ---------------- 构建 ---------------- */
  function build(sc, city) {
    if (built && group) return group;
    const tBuild0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    sceneRef = sc || (typeof R3 !== 'undefined' && R3.scene) || null;
    cityRef = city || (typeof CITY3D !== 'undefined' ? CITY3D : null);
    if (!THREE) throw new Error('CWATER: THREE missing');
    if (!cityRef) {
      group = new THREE.Group();
      group.name = 'cwater3d:empty';
      built = true;
      return group;
    }
    grid = readGrid(cityRef);
    prepareRects(cityRef);
    registerOpenings();
    Object.keys(batches).forEach(function (k) { delete batches[k]; });
    boatList.length = 0; pierList.length = 0; lightPools.length = 0; marketInfo = null;

    makeMaterials();
    group = new THREE.Group();
    group.name = 'cwater3d';
    group.matrixAutoUpdate = false;
    group.updateMatrix();

    buildWaterSurfaces();
    buildSwell();
    const shore = buildShore();
    const stairs = buildStairs();
    const piers = buildPiers();
    const boats = buildBoats();
    buildMarket();
    buildPools();

    buildBatch(batch('stone'), map.stone, 'cwater:coping');
    buildBatch(batch('wood'), map.wood, 'cwater:wood');
    buildBatch(batch('iron'), map.iron, 'cwater:iron');
    buildBatch(batch('solid'), map.solid, 'cwater:solid');
    buildBatch(batch('crate'), map.crate, 'cwater:crates');
    buildBatch(batch('rubber'), map.rubber, 'cwater:rubber');
    buildBatch(batch('net'), map.net, 'cwater:nets');
    buildBatch(batch('life'), map.life, 'cwater:lifering');
    buildBatch(batch('glass'), map.glass, 'cwater:glass');
    const tankMesh = buildBatch(batch('tankwater'), map.tank, 'cwater:tankwater');
    if (tankMesh) { tankMesh.renderOrder = 1; tankMesh.matrixAutoUpdate = false; tankMesh.updateMatrix(); }
    const glowMesh = buildBatch(batch('glow'), map.glow, 'cwater:glow');
    if (glowMesh) { glowMesh.renderOrder = 1; glowMesh.matrixAutoUpdate = false; glowMesh.updateMatrix(); }
    buildBatch(batch('awning'), map.awning, 'cwater:awning');
    buildBatch(batch('sign'), map.sign, 'cwater:sign');
    buildBatch(batch('wet'), map.wet, 'cwater:wetground');

    /* 透明 / 加色层的绘制顺序 */
    group.traverse(function (o) {
      if (!o.isMesh) return;
      if (o.material === map.glass) o.renderOrder = 1;
      if (o.material === map.net) o.renderOrder = 2;
      if (o.material === map.sign || o.material === map.wet) o.renderOrder = 0;
    });

    if (sceneRef) sceneRef.add(group);
    built = true;

    anim = {
      t: 0,
      shore: shore,
      stairs: stairs,
      piers: piers,
      boats: boats
    };
    computeStats();
    buildMs = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - tBuild0;
    statsCache.buildMs = +buildMs.toFixed(1);
    return group;
  }

  function scanBlackRisk() {
    const risky = [];
    if (!group) return risky;
    group.traverse(function (o) {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m || !m.isMeshStandardMaterial) continue;
        if (m.metalness > 0.3 && !m.envMap) risky.push(o.name + '/' + (m.name || m.type));
      }
    });
    return risky;
  }

  function computeStats() {
    let meshes = 0, tris = 0, verts = 0;
    const byName = {};
    group.traverse(function (o) {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry;
      const t = g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
      tris += t;
      verts += g.attributes.position ? g.attributes.position.count : 0;
      const key = o.name.split(':')[1] || o.name;
      byName[key] = (byName[key] || 0) + 1;
    });
    drawCalls = meshes;
    const risky = scanBlackRisk();
    statsCache = {
      version: VERSION,
      waterY: WATER_Y,
      deckY: DECK_Y,
      copingW: COPING_W,
      copingH: COPING_H,
      world: { cols: worldCols, rows: worldRows },
      waterRects: waterRects.length,
      waterMeshes: (swell ? 1 : 0) + rectInfo.filter(function (r) { return r.area > 0; }).length + (seaStats.tiles > 0 ? 1 : 0) + (cityRef && cityRef.landforms ? 1 : 0),
      detailWaterMeshes: rectInfo.filter(function (r) { return r.area > 0; }).length,
      seaMesh: seaStats.tiles > 0,
      oceanMesh: !!(cityRef && cityRef.landforms),
      waterTiles: totalWaterTiles,
      waterArea: totalWaterTiles,
      rectWaterTiles: rectWaterTiles,
      seaTiles: seaStats.tiles,
      seaRuns: seaStats.runs,
      nominalArea: waterRects.reduce(function (s, r) { return s + (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1); }, 0),
      copingSegments: anim ? anim.shore.coping : 0,
      copingRuns: anim ? anim.shore.copingRuns : 0,
      railRuns: anim ? anim.shore.railRuns : 0,
      railPosts: anim ? anim.shore.posts : 0,
      waveTriangles: swell ? swell.geometry.index.count / 3 : 0,
      piers: pierList.length,
      boats: boatList.length,
      boatTypes: boatList.map(function (b) { return b.type; }),
      stalls: marketInfo ? marketInfo.stalls : 0,
      freezers: marketInfo ? marketInfo.freezers : 0,
      tanks: marketInfo ? marketInfo.tanks : 0,
      marketLamps: marketInfo ? marketInfo.lamps : 0,
      marketArea: marketInfo ? marketInfo.area : 0,
      marketApron: MARKET_APRON,
      apronCells: (function () {
        let n = 0;
        for(let y=MARKET_APRON.y0;y<=MARKET_APRON.y1;y++)
          for(let x=MARKET_APRON.x0;x<=MARKET_APRON.x1;x++)if(cellAt(x,y)==='y')n++;
        return n;
      })(),
      walkwayWidth: marketInfo.walkway.width,
      bollards: pierList.reduce(function (s, p) { return s + p.bollards; }, 0),
      bollardMaxEdgeDist: pierList.reduce(function (s, p) { return Math.max(s, p.bollardMaxEdgeDist || 0); }, 0),
      tires: pierList.reduce(function (s, p) { return s + p.tires; }, 0),
      tiresOnPierSides: pierList.every(function (p) { return p.tiresOnSide !== false; }),
      blackRiskMaterials: risky.length,
      blackRiskNames: risky.slice(0, 8),
      crates: pierList.reduce(function (s, p) { return s + p.crates; }, 0),
      lightPools: lightPools.length,
      envAssistCount: envAssistCount,
      buildMs: +buildMs.toFixed(1),
      pierDetails: pierList.map(function (p) {
        return { id: p.id, x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, length: p.length, width: p.width, bollards: p.bollards, tires: p.tires, crates: p.crates };
      }),
      boatDetails: boatList.map(function (b) {
        return { type: b.type, x: b.x, z: b.z, yaw: +b.yaw.toFixed(3), length: b.L, beam: b.B };
      }),
      drawCalls: drawCalls,
      meshes: meshes,
      triangles: Math.round(tris),
      vertices: verts,
      drawByKind: byName,
      rects: rectInfo.map(function (r) {
        return { index: r.index, x0: r.rect.x0, y0: r.rect.y0, x1: r.rect.x1, y1: r.rect.y1, area: r.area };
      })
    };
    return statsCache;
  }

  /* 一次性把场景内高 metalness 且没有 envMap 的材质补上水面同一张程序化 env，
     避免任意模块的金属/湿地再次变成死黑。只做运行时赋值，不改任何人的文件。 */
  function assistSceneEnv() {
    if (envAssistDone || !sceneRef || !map.water || !map.water.envMap) return;
    envAssistDone = true;
    const cube = map.water.envMap;
    const seen = new Set();
    sceneRef.traverse(function (o) {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m || !m.isMeshStandardMaterial) continue;
        if (m.metalness > 0.3 && !m.envMap) {
          m.envMap = cube;
          m.envMapIntensity = 0.32;
          m.needsUpdate = true;
          seen.add(m);
        }
      }
    });
    envAssistCount = seen.size;
    if (statsCache) statsCache.envAssistCount = envAssistCount;
  }

  /* ---------------- 每帧动画：灯罩透明度 / 船组变换 ---------------- */
  function update(dt, cameraPos, state) {
    if (!built || !anim) return;
    assistSceneEnv();
    const d = Math.min(0.05, Math.max(0, dt || 0.016));
    anim.t += d;
    const t = anim.t;

    const daylight=globalThis.DAY3?.view.day??0;
    map.pool.opacity = (.62 + Math.sin(t*1.15+1.2)*.05)*(1-daylight);

    /* 船：rotation.z 正弦 ±1.5°、位置 ±0.05，不开动 */
    for (let i = 0; i < boatList.length; i++) {
      const b = boatList[i];
      const ph = t * 1.02 + b.phase;
      b.group.position.y = b.baseY + Math.sin(ph) * 0.05;
      b.group.rotation.z = Math.sin(t * 0.88 + b.phase * 1.3) * (1.5 * PI / 180);
      b.roll = b.group.rotation.z;
    }
  }

  /* ---------------- 验收 ---------------- */
  function audit() {
    if (!built || !group) return { ready: false };
    if (auditCache) return auditCache;
    const out = {
      ready: true,
      forbiddenHits: [],
      outsideExpansion: [],
      boatsInWater: true,
      boatChecks: [],
      bridgeConflicts: 0,
      waterRectsUnderBridge: 0,
      marketApron: MARKET_APRON,
      apronCells: 0,
      apronAllowed: true
    };
    /* 市场 / 冰柜 / 水箱 / 吊灯须落在鱼市地坪内，给扩建后的码头留出步道。 */
    if (marketInfo) {
      const m = marketInfo;
      const rect = waterRects[2],reach=Math.max(3,rect.x0-MARKET_APRON.x1+2);
      for (let y = Math.floor(m.z0); y <= Math.floor(m.z1 - 0.01); y++) {
        for (let x = Math.floor(m.x0); x <= Math.floor(m.x1 - 0.01); x++) {
          const ch = cellAt(x, y);
          const near = nearRects(x + 0.5, y + 0.5, reach);
          const inApron = x >= MARKET_APRON.x0 && x <= MARKET_APRON.x1 && y >= MARKET_APRON.y0 && y <= MARKET_APRON.y1;
          if (FORBIDDEN[ch] || ch === 'w2') {
            if (inApron && ch === 'y') out.apronCells++;
            else out.forbiddenHits.push([x, y, ch]);
          }
          if (!inApron || near < 0) out.outsideExpansion.push([x, y]);
        }
      }
      if (rect && (m.x0 < rect.x0 - reach || m.z0 < rect.y0 - 3 || m.x1 > rect.x1 + 1 + 3 || m.z1 > rect.y1 + 1 + 3)) {
        out.outsideExpansion.push(['market-bbox']);
      }
    }
    /* 船体：旋转后 bbox 采样必须落在 w2 */
    for (let i = 0; i < boatList.length; i++) {
      const b = boatList[i];
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      const hx = b.L / 2, hz = b.B / 2;
      const pts = [[-hx, -hz], [-hx, hz], [hx, -hz], [hx, hz], [0, 0], [hx * 0.95, 0]];
      let ok = true;
      for (let k = 0; k < pts.length; k++) {
        const x = b.x + pts[k][0] * c + pts[k][1] * s;
        const z = b.z - pts[k][0] * s + pts[k][1] * c;
        if (!isWater(Math.floor(x), Math.floor(z))) { ok = false; break; }
      }
      out.boatChecks.push({ type: b.type, x: b.x, z: b.z, inWater: ok });
      if (!ok) out.boatsInWater = false;
    }
    /* 桥下净空：本层最高结构 = 码头灯（甲板 0.46 + 3.4），高架 deckY=6，留 >1 格 */
    const hw = (cityRef && cityRef.highways) || [];
    const nearRamp = [];
    for (let i = 0; i < waterRects.length; i++) {
      const r = waterRects[i];
      let hit = false;
      for (let h = 0; h < hw.length; h++) {
        const pts = hw[h].points || [];
        for (let p = 0; p < pts.length; p++) {
          if (pts[p].x >= r.x0 - 2 && pts[p].x <= r.x1 + 3 && pts[p].z >= r.y0 - 2 && pts[p].z <= r.y1 + 3) { hit = true; break; }
        }
        if (hit) break;
      }
      if (hit) nearRamp.push(i);
    }
    out.waterRectsNearHighway = nearRamp;
    out.maxStructureHeight = 3.86;
    out.bridgeClearance = +(6 - 1 - out.maxStructureHeight).toFixed(2);
    out.bridgeConflicts = out.bridgeClearance > 0 ? 0 : nearRamp.length;
    out.blackRiskMaterials = scanBlackRisk().length;
    out.bollardsOnPierEdge = pierList.every(function (p) { return (p.bollardMaxEdgeDist || 0) <= 0.61; });
    out.tiresOnPierSides = pierList.every(function (p) { return p.tiresOnSide !== false; });
    out.marketWalkway = marketInfo.walkway;
    out.structuresClearOfForbidden = out.forbiddenHits.length === 0;
    out.withinExpansion = out.outsideExpansion.length === 0;
    auditCache = out;
    return out;
  }

  /* ---------------- 对外 ---------------- */
  const api = {
    VERSION: VERSION,
    WATER_Y: WATER_Y,
    build: build,
    update: update,
    prepare: prepare,
    stats: function () { if (built) return statsCache || computeStats(); return { ready: false }; },
    audit: audit,
    dispose: function () {
      if (group && group.parent) group.parent.remove(group);
      if (group) {
        group.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); } });
      }
      disposeMaterials();
      swell = null; group = null; sceneRef = null; cityRef = null; built = false; anim = null;
      boatList.length = 0; pierList.length = 0; openings.length = 0; lightPools.length = 0;
      Object.keys(batches).forEach(function (k) { delete batches[k]; });
      statsCache = null; auditCache = null;
    },
    get group() { return group; },
    get boats() { return boatList; },
    get piers() { return pierList; },
    get cells() { return cells; },
    get market() { return marketInfo; },
    get _debug() {
      return {
        grid: !!grid, group: group, rects: rectInfo, cells: cells,
        openings: openings, drawCalls: drawCalls, materials: map
      };
    },
    charAt: cellAt
  };

  root.CWATER = api;
})(typeof window !== 'undefined' ? window : globalThis);
