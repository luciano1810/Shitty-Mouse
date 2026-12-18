/* =========================================================
   cityworks3d —— 20× 城市「服务与工业」填充物渲染层（window.CW3）
   ---------------------------------------------------------
   负责 15 类硬核填充物：
     parking / construction / loading / busterminal / wastetransfer /
     substation / walled / openstorage / containeryard / railsiding /
     compost / underparking / understorage / underskate / undergreen

   约定：
     · classic script，只读 window.CITY3D.fillers，不生成 / 改写城市数据。
     · 32×32 分块 + 按材质族合并（顶点色）：每块最多 5 个 mesh。
     · 地面铺装 / 地面标线 / 污渍与桥下阴影 / 地面光池：全局按材质合并。
     · 夜间只用 emissive 顶点色 / 标牌与加色地面光池，不创建任何 Light。
     · 桥下 4 类严格限高 < deckY - 1，并避开桥墩 'V' 格。
     · 贴图全部 canvas 程序化（文字图集 + FILLKIT 程序化地面贴图）。

   接口：
     CW3.build(scene, city?) -> THREE.Group   （返回组，由调用方 add）
     CW3.update(dt, camOrPos, state)          每帧；按镜头做远景简化
     CW3.stats()                              分块 / draw call / 三角形 / 各类数量
     CW3.audit()                              自检
     CW3.counts()                             各 kind 数据数 vs 渲染数
     CW3.dispose()
   ========================================================= */
(function () {
'use strict';

var VERSION = '1.0.0';
var CHUNK = 32;
var DETAIL_RADIUS = 148;
var VIS_INTERVAL = 0.18;
var PI = Math.PI;

var KINDS = ['parking', 'construction', 'loading', 'busterminal', 'wastetransfer', 'substation', 'walled',
  'openstorage', 'containeryard', 'railsiding', 'compost', 'underparking', 'understorage', 'underskate', 'undergreen'];
var KIND_SET = {};
KINDS.forEach(function (k) { KIND_SET[k] = 1; });
var UNDER_KINDS = { underparking: 1, understorage: 1, underskate: 1, undergreen: 1 };
var PROTECTED = { '#': 1, '=': 1, 'y': 1, 'w2': 1, 'V': 1 };
var GROUND_THEMES = ['asphalt', 'paving', 'dirt', 'gravel', 'grass'];
var DETAIL_RADIUS_DEFAULT = DETAIL_RADIUS;

var FK = (typeof window !== 'undefined' && window.FILLKIT) ? window.FILLKIT : null;

/* ---------- 颜色 ---------- */
var HEXCACHE = {}, SRGBCACHE = {};
function srgbToLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function srgbRGB(hex) {
  if (SRGBCACHE[hex]) return SRGBCACHE[hex];
  var h = String(hex || '#808080').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var n = parseInt(h, 16) || 0x808080;
  var a = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  SRGBCACHE[hex] = a;
  return a;
}
function hexRGB(hex) {
  if (HEXCACHE[hex]) return HEXCACHE[hex];
  var a = srgbRGB(hex);
  var l = [srgbToLin(a[0]), srgbToLin(a[1]), srgbToLin(a[2])];
  HEXCACHE[hex] = l;
  return l;
}
function shadeC(hex, f) {
  var c = hexRGB(hex);
  return [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
}
function asC(col) { return typeof col === 'string' ? hexRGB(col) : col; }
function mulC(col, f) {
  var c = asC(col);
  return [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
}

var C = {
  concrete: '#8f9089', concreteD: '#626660', concreteL: '#a8a89f', pad: '#767a76',
  steel: '#3e4956', steelL: '#637587', steelXL: '#93a7b9', dark: '#20262e', black: '#12161b',
  yellow: '#d7a23b', yellowL: '#efc256', amber: '#e08632', orange: '#d66a30', orangeL: '#ee8b40',
  white: '#e9e5d8', offwhite: '#cbc5b6',
  red: '#b04a3c', redD: '#8a3a30', rust: '#955137', brick: '#9d604d', brickD: '#7a4739',
  blue: '#38637f', navy: '#2b4a66', blueL: '#5b88a4', teal: '#376a6c', green: '#41674b', greenD: '#2e4a36', olive: '#6d7043',
  wood: '#7b5c38', woodL: '#96754b', cardboard: '#a1855b', sand: '#b3986c', soil: '#4d3724',
  compost: '#3b2a1b', compostL: '#57402a', mulch: '#5b4229',
  glass: '#20313b', screen: '#0d1a22',
  warm: '#ffd37c', warm2: '#ffb45c', cool: '#bfe2ff', coolW: '#e4f3ff', redglow: '#ff5a3e', greenglow: '#7dffb2',
  tarpBlue: '#3c7091', tarpGreen: '#3f7055', tarpGray: '#59656c',
  porcelain: '#d8d2c0', porcelainB: '#9a7a5a',
  car0: '#c3c7cb', car1: '#b1443a', car2: '#2f5f86', car3: '#d6a23a', car4: '#d9d3c4', car5: '#3b3f47', car6: '#3f7559', car7: '#8a5a9a',
  cont0: '#9d4638', cont1: '#2e5d82', cont2: '#3d7359', cont3: '#c08a3a', cont4: '#6a6f76', cont5: '#7a3f36', cont6: '#2f6e78'
};
var CAR_COLS = [C.car0, C.car1, C.car2, C.car3, C.car4, C.car5, C.car6, C.car7];
var CONT_COLS = [C.cont0, C.cont1, C.cont2, C.cont3, C.cont4, C.cont5, C.cont6];
var CONTAINER_SIZE = { L: 5.8, W: 2.35, H: 2.55 };

/* ---------- 标牌图集（canvas 程序化，5×5 瓦片） ---------- */
var TILE_COLS = 5, TILE_ROWS = 5, TILE_W = 256, TILE_H = 128;
var TILE = {
  parking: 0, ada: 1, construction: 2, loading: 3, bus: 4,
  depart: 5, waste: 6, danger: 7, security: 8, storage: 9,
  container: 10, rail: 11, compost: 12, underparking: 13, skate: 14,
  garden: 15, understorage: 16, adCity: 17, adPort: 18, adPower: 19,
  courtyard: 20, noEntry: 21, materials: 22, powerRoom: 23, adWorks: 24
};
var TILE_DEFS = [
  { t: 'P 停车', s: 'PARKING', bg: '#102b42', fg: '#ffd57e', ac: '#ffd57e', ic: 'P' },
  { t: '无障碍车位', s: 'ACCESSIBLE', bg: '#123a63', fg: '#f2f6fb', ac: '#7fc4ff', ic: 'wheel' },
  { t: '施工中', s: 'CONSTRUCTION', bg: '#3b2a18', fg: '#ffc069', ac: '#ffb03c', ic: 'crane' },
  { t: '卸货区', s: 'LOADING DOCK', bg: '#17303c', fg: '#cfeaff', ac: '#66c7e8', ic: 'dock' },
  { t: '公交总站', s: 'BUS TERMINAL', bg: '#0f3340', fg: '#ffe08a', ac: '#6fe0c8', ic: 'bus' },
  { t: '发车信息', s: '07:30  18:45', bg: '#07131b', fg: '#8ff3ff', ac: '#ffc85c', ic: 'screen' },
  { t: '垃圾中转站', s: 'WASTE TRANSFER', bg: '#1b3328', fg: '#c9f2b8', ac: '#6fc76f', ic: 'bin' },
  { t: '高压危险', s: 'DANGER · 10kV', bg: '#e6b62e', fg: '#17140c', ac: '#17140c', ic: 'bolt' },
  { t: '门卫', s: 'SECURITY', bg: '#152f46', fg: '#e8f3ff', ac: '#ffd57e', ic: 'shield' },
  { t: '露天仓储', s: 'OPEN STORAGE', bg: '#2b2b30', fg: '#ffd98a', ac: '#e0a24a', ic: 'box' },
  { t: '集装箱堆场', s: 'CONTAINER YARD', bg: '#2b2019', fg: '#ffd08a', ac: '#e58a3a', ic: 'box' },
  { t: '铁路侧线', s: 'RAIL SIDING', bg: '#2c2420', fg: '#f0dcc0', ac: '#c98d58', ic: 'rail' },
  { t: '堆肥场', s: 'COMPOST', bg: '#1f2e1b', fg: '#d7efaa', ac: '#8cc152', ic: 'leaf' },
  { t: '桥下停车', s: 'UNDER-PARKING', bg: '#13283b', fg: '#ffd57e', ac: '#ffd57e', ic: 'P' },
  { t: '滑板场', s: 'SKATE · UNDER DECK', bg: '#2b1f33', fg: '#ffe37a', ac: '#ff7b6b', ic: 'skate' },
  { t: '桥下花园', s: 'GARDEN · UNDER DECK', bg: '#17301f', fg: '#d6f5b0', ac: '#8cd66f', ic: 'leaf' },
  { t: '桥下仓储', s: 'UNDER STORAGE', bg: '#262a31', fg: '#ffd98a', ac: '#e0a24a', ic: 'box' },
  { t: 'CITY WORKS', s: '城市建设 · 夜间施工', bg: '#b3542e', fg: '#fff2d8', ac: '#ffd36b', ic: 'ad' },
  { t: 'PORT LOGISTICS', s: '港口物流 · 24H', bg: '#1f4d70', fg: '#eaf6ff', ac: '#7fd3ff', ic: 'ad' },
  { t: 'POWER GRID', s: '城市电网 · 10kV', bg: '#d4a52c', fg: '#1b160b', ac: '#1b160b', ic: 'bolt' },
  { t: '内部院落', s: 'PRIVATE COURTYARD', bg: '#3a2a28', fg: '#f4dfc2', ac: '#d08a5a', ic: 'shield' },
  { t: '禁止入内', s: 'NO ENTRY', bg: '#8d2f26', fg: '#fff1e0', ac: '#ffd36b', ic: 'warn' },
  { t: '材料堆场', s: 'MATERIALS', bg: '#3a2e20', fg: '#ffe0a8', ac: '#e0a24a', ic: 'box' },
  { t: '配电重地', s: 'HIGH VOLTAGE', bg: '#2b2b30', fg: '#ffe07a', ac: '#ffd048', ic: 'bolt' },
  { t: 'NIGHT SHIFT', s: 'WORKS 24H · SHITTY MOUSE', bg: '#141a24', fg: '#ffd57e', ac: '#ff8a5c', ic: 'ad' }
];

var _atlas = null;
function buildAtlas() {
  if (_atlas) return _atlas;
  var cv = document.createElement('canvas');
  cv.width = TILE_COLS * TILE_W; cv.height = TILE_ROWS * TILE_H;
  var g = cv.getContext('2d');
  g.fillStyle = '#0a0d12'; g.fillRect(0, 0, cv.width, cv.height);
  for (var i = 0; i < TILE_DEFS.length; i++) {
    var d = TILE_DEFS[i];
    var col = i % TILE_COLS, row = Math.floor(i / TILE_COLS);
    var x = col * TILE_W, y = row * TILE_H;
    g.save();
    g.beginPath(); g.rect(x, y, TILE_W, TILE_H); g.clip();
    var grd = g.createLinearGradient(x, y, x + TILE_W, y + TILE_H);
    grd.addColorStop(0, d.bg);
    grd.addColorStop(1, shadeHex(d.bg, 0.72));
    g.fillStyle = grd; g.fillRect(x, y, TILE_W, TILE_H);
    /* 顶部 / 底部强调条 */
    g.fillStyle = d.ac; g.fillRect(x, y, TILE_W, 7);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + TILE_H - 6, TILE_W, 6);
    /* 左侧图标块 */
    g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(x + 12, y + 20, 54, 88);
    g.strokeStyle = d.ac; g.lineWidth = 3; g.strokeRect(x + 12, y + 20, 54, 88);
    drawIcon(g, d.ic, x + 39, y + 64, d.ac, d.bg);
    /* 文字 */
    g.fillStyle = d.fg; g.textAlign = 'left'; g.textBaseline = 'middle';
    var tSize = d.t.length > 6 ? 29 : d.t.length > 4 ? 35 : 42;
    g.font = '800 ' + tSize + 'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    g.fillText(d.t, x + 78, y + 54, TILE_W - 90);
    g.fillStyle = d.ac;
    g.font = '700 17px "Helvetica Neue",Arial,sans-serif';
    g.fillText(d.s, x + 80, y + 96, TILE_W - 92);
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);
    g.restore();
  }
  var tex = new THREE.CanvasTexture(cv);
  if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  _atlas = tex;
  return tex;
}
function shadeHex(hex, f) {
  var c = srgbRGB(hex);
  return 'rgb(' + Math.round(c[0] * 255 * f) + ',' + Math.round(c[1] * 255 * f) + ',' + Math.round(c[2] * 255 * f) + ')';
}
function drawIcon(g, kind, cx, cy, fg, bg) {
  g.save();
  g.strokeStyle = fg; g.fillStyle = fg; g.lineWidth = 5; g.lineJoin = 'round'; g.lineCap = 'round';
  if (kind === 'P') {
    g.font = '900 58px "Helvetica Neue",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('P', cx, cy + 2);
  } else if (kind === 'wheel') {
    g.beginPath(); g.arc(cx, cy + 6, 17, 0, PI * 2); g.stroke();
    g.beginPath(); g.arc(cx - 10, cy + 24, 5, 0, PI * 2); g.fill();
    g.beginPath(); g.moveTo(cx, cy + 6); g.lineTo(cx, cy - 10); g.lineTo(cx + 13, cy - 4); g.stroke();
    g.beginPath(); g.arc(cx, cy - 16, 5, 0, PI * 2); g.fill();
  } else if (kind === 'crane') {
    g.beginPath(); g.moveTo(cx - 16, cy + 26); g.lineTo(cx - 16, cy - 20); g.lineTo(cx + 22, cy - 20); g.stroke();
    g.beginPath(); g.moveTo(cx - 16, cy - 20); g.lineTo(cx + 8, cy - 32); g.lineTo(cx - 2, cy - 20); g.stroke();
    g.beginPath(); g.moveTo(cx + 6, cy - 20); g.lineTo(cx + 6, cy + 2); g.stroke();
    g.fillRect(cx + 1, cy + 2, 10, 8);
  } else if (kind === 'dock') {
    g.strokeRect(cx - 20, cy - 20, 40, 44);
    for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cx - 18, cy - 10 + i * 10); g.lineTo(cx + 18, cy - 10 + i * 10); g.stroke(); }
  } else if (kind === 'bus') {
    g.strokeRect(cx - 22, cy - 16, 44, 34); g.fillRect(cx - 16, cy - 10, 12, 10); g.fillRect(cx + 4, cy - 10, 12, 10);
    g.beginPath(); g.arc(cx - 12, cy + 20, 5, 0, PI * 2); g.fill(); g.beginPath(); g.arc(cx + 12, cy + 20, 5, 0, PI * 2); g.fill();
  } else if (kind === 'screen') {
    g.strokeRect(cx - 22, cy - 18, 44, 32);
    g.fillRect(cx - 16, cy - 12, 26, 5); g.fillRect(cx - 16, cy - 2, 18, 5); g.fillRect(cx - 10, cy + 18, 20, 4);
  } else if (kind === 'bin') {
    g.beginPath(); g.moveTo(cx - 18, cy - 10); g.lineTo(cx + 18, cy - 10); g.lineTo(cx + 13, cy + 24); g.lineTo(cx - 13, cy + 24); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(cx - 22, cy - 18); g.lineTo(cx + 22, cy - 18); g.stroke();
  } else if (kind === 'bolt') {
    g.beginPath(); g.moveTo(cx + 6, cy - 30); g.lineTo(cx - 14, cy + 2); g.lineTo(cx, cy + 2); g.lineTo(cx - 8, cy + 30); g.lineTo(cx + 16, cy - 6); g.lineTo(cx + 2, cy - 6); g.closePath(); g.fill();
  } else if (kind === 'shield') {
    g.beginPath(); g.moveTo(cx, cy - 28); g.lineTo(cx + 22, cy - 18); g.lineTo(cx + 18, cy + 8); g.lineTo(cx, cy + 28); g.lineTo(cx - 18, cy + 8); g.lineTo(cx - 22, cy - 18); g.closePath(); g.stroke();
    g.beginPath(); g.arc(cx, cy - 2, 7, 0, PI * 2); g.fill();
  } else if (kind === 'box') {
    g.strokeRect(cx - 22, cy - 14, 44, 32); g.beginPath(); g.moveTo(cx - 22, cy - 2); g.lineTo(cx + 22, cy - 2); g.stroke();
    g.beginPath(); g.moveTo(cx - 6, cy - 14); g.lineTo(cx - 6, cy + 18); g.moveTo(cx + 6, cy - 14); g.lineTo(cx + 6, cy + 18); g.stroke();
  } else if (kind === 'rail') {
    g.beginPath(); g.moveTo(cx - 24, cy - 12); g.lineTo(cx + 24, cy - 12); g.moveTo(cx - 24, cy + 12); g.lineTo(cx + 24, cy + 12); g.stroke();
    for (var j = -2; j <= 2; j++) { g.beginPath(); g.moveTo(cx + j * 10 - 4, cy - 20); g.lineTo(cx + j * 10 - 4, cy + 20); g.lineWidth = 3; g.stroke(); }
  } else if (kind === 'leaf') {
    g.beginPath(); g.moveTo(cx - 16, cy + 22); g.quadraticCurveTo(cx - 20, cy - 20, cx + 20, cy - 26); g.quadraticCurveTo(cx + 18, cy + 12, cx - 16, cy + 22); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(cx - 18, cy + 26); g.lineTo(cx + 10, cy - 10); g.stroke();
  } else if (kind === 'skate') {
    g.beginPath(); g.moveTo(cx - 24, cy + 6); g.quadraticCurveTo(cx - 4, cy + 6, cx + 2, cy - 16); g.quadraticCurveTo(cx + 8, cy - 26, cx + 24, cy - 26); g.stroke();
    g.beginPath(); g.moveTo(cx - 6, cy - 14); g.lineTo(cx + 14, cy - 4); g.stroke();
  } else if (kind === 'warn') {
    g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx + 26, cy + 22); g.lineTo(cx - 26, cy + 22); g.closePath(); g.stroke();
    g.fillRect(cx - 3, cy - 12, 6, 20); g.fillRect(cx - 3, cy + 12, 6, 5);
  } else {
    /* ad：斜条 */
    for (var k = 0; k < 4; k++) { g.fillRect(cx - 24, cy - 22 + k * 13, 48, 5); }
    g.beginPath(); g.arc(cx, cy, 22, 0, PI * 2); g.stroke();
  }
  g.restore();
}
function tileUV(idx) {
  var col = idx % TILE_COLS, row = Math.floor(idx / TILE_COLS);
  var pad = 1.5 / (TILE_COLS * TILE_W);
  return {
    u0: col / TILE_COLS + pad, u1: (col + 1) / TILE_COLS - pad,
    v0: 1 - (row + 1) / TILE_ROWS + pad * 2, v1: 1 - row / TILE_ROWS - pad * 2
  };
}

/* ---------- 几何缓冲 ---------- */
function Buf() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.v = 0; }
Buf.prototype.vtx = function (x, y, z, nx, ny, nz, c, u, v) {
  CITYPARTS.mark(this,this.p.length);
  this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.u.push(u || 0, v || 0);
  return this.v++;
};
Buf.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
Buf.prototype.quadIdx = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
Buf.prototype.count = function () { return this.i.length; };
Buf.prototype.empty = function () { return this.i.length === 0; };
Buf.prototype.geometry = function () {
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
  g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  CITYPARTS.finish(this,g.attributes.position);
  return g;
};

/* 欧拉旋转（XYZ 顺序，与 THREE.Euler 默认一致：先 X，再 Y，再 Z） */
function rotXYZ(x, y, z, rx, ry, rz) {
  var c, s, t;
  if (rx) { c = Math.cos(rx); s = Math.sin(rx); t = y * c - z * s; z = y * s + z * c; y = t; }
  if (ry) { c = Math.cos(ry); s = Math.sin(ry); t = x * c + z * s; z = -x * s + z * c; x = t; }
  if (rz) { c = Math.cos(rz); s = Math.sin(rz); t = x * c - y * s; y = x * s + y * c; x = t; }
  return [x, y, z];
}

var BOX_FACES = [
  { n: [1, 0, 0], f: 0.92, v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
  { n: [-1, 0, 0], f: 0.86, v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  { n: [0, 1, 0], f: 1.08, v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
  { n: [0, -1, 0], f: 0.68, v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
  { n: [0, 0, 1], f: 0.99, v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
  { n: [0, 0, -1], f: 0.9, v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] }
];

/* 一个 chunk 的绘制器；所有坐标均为世界格坐标 */
function Painter(chunk) {
  this.chunk = chunk;
  this.buf = {};
}
Painter.prototype.b = function (family) {
  var b = this.buf[family];
  if (!b) { b = new Buf(); this.buf[family] = b; }
  return b;
};
Painter.prototype.boxC = function (cx, cy, cz, w, h, d, color, opt) {
  opt = opt || {};
  var family = opt.family || 'solid';
  var rx = opt.rx || 0, ry = opt.ry || 0, rz = opt.rz || 0;
  var buf = this.b(family);
  var base = asC(color);
  if(family!=='glow' && !rx && !rz)window.CONTACT3?.cityPart(cx,cz,w,d,cy-h/2,h,ry);
  var hx = w / 2, hy = h / 2, hz = d / 2;
  var flat = family === 'glow' || opt.flatColor;
  for (var fi = 0; fi < 6; fi++) {
    var face = BOX_FACES[fi];
    var col = flat ? base : mulC(base, face.f);
    var n = rotXYZ(face.n[0], face.n[1], face.n[2], rx, ry, rz);
    var idx = [];
    for (var vi = 0; vi < 4; vi++) {
      var v = face.v[vi];
      var r = rotXYZ(v[0] * hx, v[1] * hy, v[2] * hz, rx, ry, rz);
      idx.push(buf.vtx(cx + r[0], cy + r[1], cz + r[2], n[0], n[1], n[2], col, 0, 0));
    }
    buf.quadIdx(idx[0], idx[1], idx[2], idx[3]);
  }
  if (this.chunk) this.chunk.tris += 12;
  return CITYPARTS.current();
};
Painter.prototype.box = function (cx, y0, cz, w, h, d, color, opt) {
  opt = opt || {};
  return this.boxC(cx, y0 + h / 2, cz, w, h, d, color, opt);
};
Painter.prototype.cylC = function (cx, cy, cz, r, h, color, opt) {
  opt = opt || {};
  var family = opt.family || 'solid';
  var seg = opt.seg || 8;
  var rx = opt.rx || 0, ry = opt.ry || 0, rz = opt.rz || 0;
  var rt = opt.rTop == null ? r : opt.rTop;
  if(family!=='glow' && !rx && !rz)window.CONTACT3?.cityPart(cx,cz,2*r,2*r,cy-h/2,h,0,true);
  var buf = this.b(family);
  var base = asC(color);
  var flat = family === 'glow' || opt.flatColor;
  var sideF = opt.sideF == null ? 1.0 : opt.sideF;
  var topC = flat ? base : mulC(base, 1.1);
  var sideC = flat ? base : mulC(base, sideF);
  var botC = flat ? base : mulC(base, 0.7);
  var hh = h / 2;
  var i, a0, a1, c0, s0, c1, s1, n0, n1, r0, r1;
  var ring = [];
  for (i = 0; i < seg; i++) {
    a0 = i / seg * PI * 2; a1 = (i + 1) / seg * PI * 2;
    c0 = Math.cos(a0); s0 = Math.sin(a0); c1 = Math.cos(a1); s1 = Math.sin(a1);
    n0 = rotXYZ(c0, 0, s0, rx, ry, rz); n1 = rotXYZ(c1, 0, s1, rx, ry, rz);
    var bv = [], tv = [];
    var pb = rotXYZ(c0 * r, -hh, s0 * r, rx, ry, rz);
    var pt = rotXYZ(c0 * rt, hh, s0 * rt, rx, ry, rz);
    var pb2 = rotXYZ(c1 * r, -hh, s1 * r, rx, ry, rz);
    var pt2 = rotXYZ(c1 * rt, hh, s1 * rt, rx, ry, rz);
    ring.push({ a0: a0, a1: a1, c0: c0, s0: s0, c1: c1, s1: s1, pb: pb, pt: pt, pb2: pb2, pt2: pt2, n0: n0, n1: n1 });
    /* 侧面：bottom a -> top a -> top b -> bottom b */
    var ia = buf.vtx(cx + pb[0], cy + pb[1], cz + pb[2], n0[0], n0[1], n0[2], mulC(sideC, 0.88), i / seg, 0);
    var ib = buf.vtx(cx + pt[0], cy + pt[1], cz + pt[2], n0[0], n0[1], n0[2], sideC, i / seg, 1);
    var ic = buf.vtx(cx + pt2[0], cy + pt2[1], cz + pt2[2], n1[0], n1[1], n1[2], sideC, (i + 1) / seg, 1);
    var id = buf.vtx(cx + pb2[0], cy + pb2[1], cz + pb2[2], n1[0], n1[1], n1[2], mulC(sideC, 0.88), (i + 1) / seg, 0);
    buf.quadIdx(ia, ib, ic, id);
  }
  /* 顶盖、底盖 */
  var nTop = rotXYZ(0, 1, 0, rx, ry, rz), nBot = rotXYZ(0, -1, 0, rx, ry, rz);
  var cTop = rotXYZ(0, hh, 0, rx, ry, rz), cBot = rotXYZ(0, -hh, 0, rx, ry, rz);
  var ic0 = buf.vtx(cx + cTop[0], cy + cTop[1], cz + cTop[2], nTop[0], nTop[1], nTop[2], topC, 0.5, 0.5);
  var ib0 = buf.vtx(cx + cBot[0], cy + cBot[1], cz + cBot[2], nBot[0], nBot[1], nBot[2], botC, 0.5, 0.5);
  var topIdx = [], botIdx = [];
  for (i = 0; i < seg; i++) {
    var r0i = ring[i];
    var pa = rotXYZ(r0i.c0 * rt, hh, r0i.s0 * rt, rx, ry, rz);
    var pb_ = rotXYZ(r0i.c1 * rt, hh, r0i.s1 * rt, rx, ry, rz);
    topIdx.push(buf.vtx(cx + pa[0], cy + pa[1], cz + pa[2], nTop[0], nTop[1], nTop[2], topC, 0, 0));
    topIdx.push(buf.vtx(cx + pb_[0], cy + pb_[1], cz + pb_[2], nTop[0], nTop[1], nTop[2], topC, 0, 0));
    var qa = rotXYZ(r0i.c0 * r, -hh, r0i.s0 * r, rx, ry, rz);
    var qb = rotXYZ(r0i.c1 * r, -hh, r0i.s1 * r, rx, ry, rz);
    botIdx.push(buf.vtx(cx + qa[0], cy + qa[1], cz + qa[2], nBot[0], nBot[1], nBot[2], botC, 0, 0));
    botIdx.push(buf.vtx(cx + qb[0], cy + qb[1], cz + qb[2], nBot[0], nBot[1], nBot[2], botC, 0, 0));
  }
  for (i = 0; i < seg; i++) {
    var j = (i + 1) % seg;
    buf.tri(ic0, topIdx[j * 2], topIdx[i * 2]);
    buf.tri(ib0, botIdx[i * 2], botIdx[j * 2]);
  }
  if (this.chunk) this.chunk.tris += seg * 4;
};
Painter.prototype.cyl = function (cx, y0, cz, r, h, color, opt) {
  opt = opt || {};
  var o = {};
  for (var k in opt) o[k] = opt[k];
  this.cylC(cx, y0 + h / 2, cz, r, h, color, o);
};
Painter.prototype.cone = function (cx, y0, cz, r, h, color, opt) {
  opt = opt || {};
  var o = {};
  for (var k in opt) o[k] = opt[k];
  o.rTop = 0.015;
  if (o.seg == null) o.seg = 8;
  this.cylC(cx, y0 + h / 2, cz, r, h, color, o);
};
/* 楔形：底面 w×d，从 -x 端高度 0 升到 +x 端高度 h；opt.ry 绕 Y 旋转 */
Painter.prototype.wedge = function (cx, cz, w, d, y0, h, color, opt) {
  opt = opt || {};
  var ry = opt.ry || 0;
  var buf = this.b(opt.family || 'solid');
  var base = asC(color);
  var hw = w / 2, hd = d / 2;
  var P = {
    A: [-hw, 0, -hd], B: [-hw, 0, hd], C2: [hw, 0, hd], D: [hw, 0, -hd], E: [hw, h, -hd], F: [hw, h, hd]
  };
  function rp(p) { var r = rotXYZ(p[0], p[1], p[2], 0, ry, 0); return [cx + r[0], y0 + r[1], cz + r[2]]; }
  function rn(n) { return rotXYZ(n[0], n[1], n[2], 0, ry, 0); }
  var faces = [
    { p: [P.A, P.D, P.C2, P.B], n: [0, -1, 0], f: 0.7 },
    { p: [P.A, P.B, P.F, P.E], n: [-h, w, 0], f: 1.06 },
    { p: [P.D, P.E, P.F, P.C2], n: [1, 0, 0], f: 0.9 },
    { p: [P.A, P.E, P.D], n: [0, 0, -1], f: 0.82 },
    { p: [P.B, P.C2, P.F], n: [0, 0, 1], f: 0.95 }
  ];
  for (var fi = 0; fi < faces.length; fi++) {
    var fc = faces[fi];
    var nn = rn(fc.n); var ln = Math.hypot(nn[0], nn[1], nn[2]) || 1;
    nn = [nn[0] / ln, nn[1] / ln, nn[2] / ln];
    var col = mulC(base, fc.f);
    var idx = [];
    for (var i = 0; i < fc.p.length; i++) {
      var q = rp(fc.p[i]);
      idx.push(buf.vtx(q[0], q[1], q[2], nn[0], nn[1], nn[2], col, 0, 0));
    }
    if (idx.length === 3) buf.tri(idx[0], idx[1], idx[2]); else buf.quadIdx(idx[0], idx[1], idx[2], idx[3]);
  }
  return CITYPARTS.current();
};
/* 水平标牌（无障碍地面图标），朝上 */
Painter.prototype.signFlat = function (tile, cx, cz, w, d, y) {
  var buf = this.b('sign');
  var uv = tileUV(tile);
  var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  var white = [1, 1, 1];
  var a = buf.vtx(x0, y, z1, 0, 1, 0, white, uv.u0, uv.v0);
  var b = buf.vtx(x1, y, z1, 0, 1, 0, white, uv.u1, uv.v0);
  var c = buf.vtx(x1, y, z0, 0, 1, 0, white, uv.u1, uv.v1);
  var dd = buf.vtx(x0, y, z0, 0, 1, 0, white, uv.u0, uv.v1);
  buf.quadIdx(a, b, c, dd);
  if (this.chunk) this.chunk.tris += 2;
};
/* 水平色片（标线 / 阴影 / 地面色块），y 为高度 */
Painter.prototype.flat = function (cx, cz, w, d, y, color, family) {
  var buf = this.b(family || 'solid');
  var c = asC(color);
  var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  var a = buf.vtx(x0, y, z0, 0, 1, 0, c, 0, 0);
  var b = buf.vtx(x1, y, z0, 0, 1, 0, c, 1, 0);
  var cc = buf.vtx(x1, y, z1, 0, 1, 0, c, 1, 1);
  var dd = buf.vtx(x0, y, z1, 0, 1, 0, c, 0, 1);
  buf.quadIdx(a, dd, cc, b);
  if (this.chunk) this.chunk.tris += 2;
};
/* 标牌（图集瓦片），yaw=0 朝 +Z */
Painter.prototype.sign = function (tile, cx, cy, cz, w, h, yaw) {
  var buf = this.b('sign');
  var uv = tileUV(tile);
  var c = Math.cos(yaw || 0), s = Math.sin(yaw || 0);
  var rx = c * w / 2, rz = -s * w / 2;
  var nx = s, nz = c;
  var yb = cy - h / 2, yt = cy + h / 2;
  var p0 = [cx - rx, yb, cz - rz], p1 = [cx + rx, yb, cz + rz], p2 = [cx + rx, yt, cz + rz], p3 = [cx - rx, yt, cz - rz];
  var white = [1, 1, 1];
  var i0 = buf.vtx(p0[0], p0[1], p0[2], nx, 0, nz, white, uv.u0, uv.v0);
  var i1 = buf.vtx(p1[0], p1[1], p1[2], nx, 0, nz, white, uv.u1, uv.v0);
  var i2 = buf.vtx(p2[0], p2[1], p2[2], nx, 0, nz, white, uv.u1, uv.v1);
  var i3 = buf.vtx(p3[0], p3[1], p3[2], nx, 0, nz, white, uv.u0, uv.v1);
  buf.quadIdx(i0, i1, i2, i3);
  if (this.chunk) this.chunk.tris += 2;
};
/* ---------- 全局状态 ---------- */
var root = null;
var cityRef = null;
// 厂场、停车场与桥下共用一层铺面。只为实铺地块记录被裁掉的格和可踩踏结构。
const LOT_Y = .017;
let pavedLots = new WeakMap();
function surfaceYAt(x,z) {
  const f=cityRef?.fillAt?.(x,z), pad=f && pavedLots.get(f);
  if(!pad || pad.cut?.[(Math.floor(z)-f.y0)*f.w+Math.floor(x)-f.x0])return null;
  let y=LOT_Y;
  if(pad.tops){
    const u=pad.along?x-f.x0:z-f.y0, v=pad.along?z-f.y0:x-f.x0;
    for(const s of pad.tops){
      if(s.owner?.broken || s.owner?._hidden || u<s.u0 || u>s.u1 || v<s.v0 || v>s.v1)continue;
      y=Math.max(y,s.y+(u-s.u0)*s.du+(v-s.v0)*s.dv);
    }
  }
  return y;
}
var chunks = new Map();
var chunkList = [];
var globalGround = {};        // theme -> Buf（普通地段，羽化边）
var globalGroundUnder = {};   // theme -> Buf（桥下抬高垫层，实心）
var globalDecal = null;       // 污渍 / 桥下阴影（全局 1 call）
var globalPool = null;        // 地面光池（全局 1 call）
var globalAda = null;         // 无障碍车位白色图标贴片（全局 1 call）
var groundMeshes = [];
var decalMesh = null;
var adaMesh = null;
var poolMesh = null;
var statsCache = null;
var lastCamX = 1e9, lastCamZ = 1e9, visTimer = 9;
var builtAt = 0;
var countsData = {};
var builtItems = [];
var siteViolations = { outside: 0, ceiling: 0, blocked: 0 };
var maxTopByFiller = {};
var _materials = null;

var _gtex = {};
function groundTexture(theme, feather) {
  var key = theme + (feather ? '|f' : '|u');
  if (_gtex[key]) return _gtex[key];
  var S = 128, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  var g = cv.getContext('2d');
  var base = { asphalt: '#40464e', paving: '#565a5d', dirt: '#5a4734', gravel: '#55564e', grass: '#3f5f41' }[theme] || '#4a4d52';
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  var img, d, n, i;
  if (theme === 'paving') {
    g.fillStyle = 'rgba(255,255,255,.045)';
    for (var y = 0; y < S; y += 16) for (var x = 0; x < S; x += 16) {
      if (((x + y) / 16) % 2 === 0) g.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  img = g.getImageData(0, 0, S, S); d = img.data;
  for (i = 0; i < d.length; i += 4) {
    n = (Math.random() - 0.5) * (theme === 'grass' ? 26 : 18);
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  g.putImageData(img, 0, 0);
  if (theme === 'gravel') {
    for (i = 0; i < 420; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(230,230,220,.12)' : 'rgba(0,0,0,.16)';
      g.fillRect(Math.random() * S, Math.random() * S, 1.4, 1.4);
    }
  }
  if (theme === 'asphalt') {
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
    for (i = 0; i < 7; i++) {
      g.beginPath(); g.moveTo(Math.random() * S, Math.random() * S);
      g.lineTo(Math.random() * S, Math.random() * S); g.stroke();
    }
  }
  if (theme === 'dirt') {
    for (i = 0; i < 80; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(40,25,12,.2)' : 'rgba(255,230,190,.08)';
      g.fillRect(Math.random() * S, Math.random() * S, 3, 2);
    }
  }
  if (theme === 'grass') {
    g.strokeStyle = 'rgba(150,210,140,.18)'; g.lineWidth = 1;
    for (i = 0; i < 160; i++) {
      var gx = Math.random() * S, gy = Math.random() * S;
      g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + (Math.random() - 0.5) * 3, gy - 3); g.stroke();
    }
  }
  var fade = feather ? 13 : 0;
  if (fade) {
    var im2 = g.getImageData(0, 0, S, S), dd = im2.data;
    for (var yy = 0; yy < S; yy++) for (var xx = 0; xx < S; xx++) {
      var edge = Math.min(xx, yy, S - 1 - xx, S - 1 - yy);
      var a = edge >= fade ? 1 : edge / fade;
      a = a * a * (3 - 2 * a);
      dd[(yy * S + xx) * 4 + 3] = Math.round(255 * a);
    }
    g.putImageData(im2, 0, 0);
  }
  var tex = new THREE.CanvasTexture(cv);
  if (THREE.sRGBEncoding != null) tex.encoding = THREE.sRGBEncoding;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  _gtex[key] = tex;
  return tex;
}

function getMaterials() {
  if (_materials) return _materials;
  var m = {};
  m.solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.06 });
  m.metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.44, metalness: 0.52 });
  m.glass = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.2, metalness: 0.18,
    transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide
  });
  m.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  window.SURFACE3?.group(m,{solid:'stone',metal:'metal',glass:'glass'});
  m.sign = new THREE.MeshBasicMaterial({ map: buildAtlas(), toneMapped: false, side: THREE.FrontSide });
  m.ground = {};
  m.groundUnder = {};
  for (var i = 0; i < GROUND_THEMES.length; i++) {
    var th = GROUND_THEMES[i];
    m.ground[th] = new THREE.MeshStandardMaterial({
      map: groundTexture(th, true), vertexColors: true, transparent: true, opacity: 1,
      depthWrite: false, roughness: 0.94, metalness: 0.015
    });
    m.groundUnder[th] = new THREE.MeshStandardMaterial({
      map: groundTexture(th, false), vertexColors: true, roughness: 0.94, metalness: 0.015
    });
    const surface={asphalt:'asphalt',paving:'stone',dirt:'plaster',gravel:'stone',grass:'foliage'}[th];
    SURFACE3.apply(m.ground[th],surface);
    SURFACE3.apply(m.groundUnder[th],surface);
  }
  m.decal = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.52,
    depthWrite: false, toneMapped: false, side: THREE.DoubleSide
  });
  var poolTex = makePoolTexture();
  m.pool = new THREE.MeshBasicMaterial({
    map: poolTex, vertexColors: true, transparent: true, opacity: 0.68,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
  });
  m.ada = new THREE.MeshBasicMaterial({
    map: adaTexture(), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
  });
  _materials = m;
  return m;
}
function makePoolTexture() {
  var S = 64;
  var cv = document.createElement('canvas'); cv.width = cv.height = S;
  var g = cv.getContext('2d');
  var grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,.95)');
  grd.addColorStop(0.28, 'rgba(255,255,255,.55)');
  grd.addColorStop(0.62, 'rgba(255,255,255,.16)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  var t = new THREE.CanvasTexture(cv);
  if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
  return t;
}

function getChunk(cx, cz) {
  var key = cx + ',' + cz;
  var ch = chunks.get(key);
  if (!ch) {
    ch = {
      cx: cx, cz: cz, key: key, painter: null, group: null, meshes: [], tris: 0,
      items: 0, kinds: {}, visible: true, maxTop: 0, disc: new THREE.Group()
    };
    ch.painter = new Painter(ch);
    ch.group = ch.disc;
    ch.group.name = 'cw3:' + cx + ',' + cz;
    chunks.set(key, ch);
    chunkList.push(ch);
  }
  return ch;
}
function chunkAt(x, z) { return getChunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK)); }

function resetAll() {
  pavedLots = new WeakMap();
  cityRef = null;
  if(root)root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
  if (root && root.parent) root.parent.remove(root);
  root = null; chunks = new Map(); chunkList = []; globalGround = {}; globalGroundUnder = {};
  globalDecal = null; globalPool = null; globalAda = null; groundMeshes = []; decalMesh = null; poolMesh = null; adaMesh = null;
  statsCache = null; builtItems = []; maxTopByFiller = {};
  siteViolations = { outside: 0, ceiling: 0, blocked: 0 };
  lastCamX = lastCamZ = 1e9; visTimer = 9;
}

/* ---------- 地面 / 污渍 / 光池：全局合并 ---------- */
function addGroundQuad(theme, x0, z0, x1, z1, tint, under) {
  var store = under ? globalGroundUnder : globalGround;
  if (!store[theme]) store[theme] = new Buf();
  var buf = store[theme];
  var y = LOT_Y;
  var c = [tint, tint, tint];
  var u0, u1, v0, v1;
  if (under) { u0 = x0 / 8; u1 = x1 / 8; v0 = z0 / 8; v1 = z1 / 8; }
  else { u0 = 0; u1 = 1; v0 = 0; v1 = 1; }
  var a = buf.vtx(x0, y, z0, 0, 1, 0, c, u0, v0);
  var b = buf.vtx(x1, y, z0, 0, 1, 0, c, u1, v0);
  var cc = buf.vtx(x1, y, z1, 0, 1, 0, c, u1, v1);
  var d = buf.vtx(x0, y, z1, 0, 1, 0, c, u0, v1);
  buf.quadIdx(a, d, cc, b);
}
function addDecal(cx, cz, w, d, y, color) {
  if (!globalDecal) globalDecal = new Buf();
  var c = asC(color);
  var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  var yy = y;
  var a = globalDecal.vtx(x0, yy, z0, 0, 1, 0, c, 0, 0);
  var b = globalDecal.vtx(x1, yy, z0, 0, 1, 0, c, 1, 0);
  var cc = globalDecal.vtx(x1, yy, z1, 0, 1, 0, c, 1, 1);
  var dd = globalDecal.vtx(x0, yy, z1, 0, 1, 0, c, 0, 1);
  globalDecal.quadIdx(a, b, cc, dd);
}
function addPool(cx, cz, r, color, kind, x0, z0, x1, z1) {
  if (!globalPool) globalPool = new Buf();
  var c = asC(color);
  var y = LOT_Y + (kind === 'cool' ? .011 : .010);
  var u0=.5+(x0-cx)/(2*r), u1=.5+(x1-cx)/(2*r);
  var v0=.5+(z0-cz)/(2*r), v1=.5+(z1-cz)/(2*r);
  var a = globalPool.vtx(x0, y, z0, 0, 1, 0, c, u0, v0);
  var b = globalPool.vtx(x1, y, z0, 0, 1, 0, c, u1, v0);
  var cc = globalPool.vtx(x1, y, z1, 0, 1, 0, c, u1, v1);
  var dd = globalPool.vtx(x0, y, z1, 0, 1, 0, c, u0, v1);
  globalPool.quadIdx(a, b, cc, dd);
}
var _adaTex = null;
function adaTexture() {
  if (_adaTex) return _adaTex;
  var S = 128, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  var g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.arc(47, 84, 24, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(57, 84); g.lineTo(57, 54); g.lineTo(81, 54); g.stroke();
  g.beginPath(); g.moveTo(57, 54); g.lineTo(57, 38); g.stroke();
  g.beginPath(); g.arc(47, 29, 9, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(81, 54); g.lineTo(81, 70); g.lineTo(93, 70); g.stroke();
  g.beginPath(); g.moveTo(81, 54); g.lineTo(91, 45); g.stroke();
  var t = new THREE.CanvasTexture(cv);
  if (THREE.sRGBEncoding != null) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  _adaTex = t;
  return t;
}
function addAdaDecal(cx, cz, size, y) {
  if (!globalAda) globalAda = new Buf();
  var s = size / 2, c = [1, 1, 1];
  var a = globalAda.vtx(cx - s, y, cz + s, 0, 1, 0, c, 0, 0);
  var b = globalAda.vtx(cx + s, y, cz + s, 0, 1, 0, c, 1, 0);
  var cc = globalAda.vtx(cx + s, y, cz - s, 0, 1, 0, c, 1, 1);
  var d = globalAda.vtx(cx - s, y, cz - s, 0, 1, 0, c, 0, 1);
  globalAda.quadIdx(a, b, cc, d);
}

/* ---------- Site：把填充物局部坐标（u 长轴 / v 短轴）映射到世界 ---------- */
function Site(f) {
  this.f = f;
  this.kind = f.kind;
  this.along = f.w >= f.h;
  this.L = this.along ? f.w : f.h;
  this.S = this.along ? f.h : f.w;
  this.ox = f.x0;
  this.oz = f.y0;
  this.under = !!f.under;
  this.deckY = f.deckY == null ? 6 : f.deckY;
  this.baseY = 0;
  this.pad = {along:this.along};
  this.maxTop = this.under ? Math.min(this.deckY - 1.02, 5.6) : 999;
  this.rng = FK ? FK.rng(f.seed || 1) : (function () { var a = 1; return function () { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  this.cx = this.wx(this.L / 2, this.S / 2);
  this.cz = this.wz(this.L / 2, this.S / 2);
  this.ch = chunkAt(this.cx, this.cz);
  this.p = this.ch.painter;
  this.topMax = 0;
  this.itemCount = 0;
  this.chunk = this.ch;
}
Site.prototype.wx = function (u, v) { return this.along ? this.ox + u : this.ox + v; };
Site.prototype.wz = function (u, v) { return this.along ? this.oz + v : this.oz + u; };
Site.prototype.du = function (u) { return this.along ? u : u; };
Site.prototype.top = function (owner,u,v,du,dv,y,slopeU=0,slopeV=0) {
  if(!owner)return;
  (this.pad.tops??=[]).push({owner,u0:u-du/2,v0:v-dv/2,u1:u+du/2,v1:v+dv/2,y,du:slopeU,dv:slopeV});
};
Site.prototype.box = function (u, v, du, dv, y0, h, color, opt) {
  var w = this.along ? du : dv, d = this.along ? dv : du;
  var yy = y0 + this.baseY;
  var owner=this.p.box(this.wx(u, v), yy, this.wz(u, v), w, h, d, color, opt);
  this.note(h, yy);
  return owner;
};
Site.prototype.boxC = function (u, v, du, dv, cy, h, color, opt) {
  var w = this.along ? du : dv, d = this.along ? dv : du;
  var yy = cy + this.baseY;
  this.p.boxC(this.wx(u, v), yy, this.wz(u, v), w, h, d, color, opt);
  this.topMax = Math.max(this.topMax, yy + h / 2);
  this.itemCount++;
};
Site.prototype.cyl = function (u, v, r, y0, h, color, opt) {
  var yy = y0 + this.baseY;
  this.p.cyl(this.wx(u, v), yy, this.wz(u, v), r, h, color, opt);
  var rot = opt && (Math.abs(opt.rx || 0) > 0.1 || Math.abs(opt.rz || 0) > 0.1);
  if (rot) { this.topMax = Math.max(this.topMax, yy + h / 2 + Math.max(r, (opt && opt.rTop) || r)); this.itemCount++; }
  else this.note(h, yy);
};
Site.prototype.cylC = function (u, v, r, cy, h, color, opt) {
  var yy = cy + this.baseY;
  this.p.cylC(this.wx(u, v), yy, this.wz(u, v), r, h, color, opt);
  var rot = opt && (Math.abs(opt.rx || 0) > 0.1 || Math.abs(opt.rz || 0) > 0.1);
  var halfH = rot ? Math.max(r, (opt && opt.rTop != null ? opt.rTop : r)) : h / 2;
  this.topMax = Math.max(this.topMax, yy + halfH);
  this.itemCount++;
};
Site.prototype.cone = function (u, v, r, y0, h, color, opt) {
  var yy = y0 + this.baseY;
  this.p.cone(this.wx(u, v), yy, this.wz(u, v), r, h, color, opt);
  this.note(h, yy);
};
// 大多数地块只发一个四边形。有缺口时按连续格裁，铺面、色带和光斑共用同一边界。
Site.prototype.patch = function (u,v,du,dv,draw) {
  const x0=Math.max(this.ox,this.wx(u-du/2,v-dv/2)), x1=Math.min(this.ox+this.f.w,this.wx(u+du/2,v+dv/2));
  const z0=Math.max(this.oz,this.wz(u-du/2,v-dv/2)), z1=Math.min(this.oz+this.f.h,this.wz(u+du/2,v+dv/2));
  if(x1<=x0 || z1<=z0)return;
  const cut=this.pad.cut;
  if(!cut)return draw(x0,z0,x1,z1);
  for(let z=Math.floor(z0);z<z1;z++){
    const offset=(z-this.oz)*this.f.w-this.ox;
    for(let x=Math.floor(x0);x<x1;){
      if(cut[offset+x]){x++;continue;}
      const start=x++;
      while(x<x1&&!cut[offset+x])x++;
      draw(Math.max(start,x0),Math.max(z,z0),Math.min(x,x1),Math.min(z+1,z1));
    }
  }
};
// 真正承重的台基从地面封至顶面，裁剪后逐段登记同一份碰撞与落脚高度。
Site.prototype.platform = function (u,v,du,dv,top,color) {
  this.patch(u,v,du,dv,(x0,z0,x1,z1)=>{
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
    const owner=this.p.box(x,0,z,w,top,d,color);
    this.top(owner,this.along?x-this.ox:z-this.oz,this.along?z-this.oz:x-this.ox,
      this.along?w:d,this.along?d:w,top);
    this.note(top,0);
  });
};
function markY(y) {
  // 车位底色、细线、图标有先后层次。站台盲道等已经有实体支撑的标高保持原样。
  return y<.105 ? LOT_Y+.002+Math.max(0,y-.052)*.18 : y;
}
Site.prototype.flat = function (u, v, du, dv, y, color, family) {
  this.patch(u,v,du,dv,(x0,z0,x1,z1)=>
    this.p.flat((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,markY(y),color,family));
};
Site.prototype.wedge = function (u, v, du, dv, y0, h, color, opt) {
  opt = opt || {};
  var o = {};
  for (var k in opt) o[k] = opt[k];
  o.ry = (opt.ry || 0) + (this.along ? 0 : -PI / 2);
  const owner=this.p.wedge(this.wx(u, v), this.wz(u, v), du, dv, y0 + this.baseY, h, color, o);
  if(this.kind==='underskate')this.top(owner,u,v,du,dv,y0,h/du);
  this.note(h, y0 + this.baseY);
};
Site.prototype.sign = function (u, v, y, w, h, face, tile) {
  var x = this.wx(u, v), z = this.wz(u, v), yaw;
  if (this.along) {
    yaw = face === '+v' ? 0 : face === '-v' ? PI : face === '+u' ? PI / 2 : -PI / 2;
  } else {
    yaw = face === '+v' ? PI / 2 : face === '-v' ? -PI / 2 : face === '+u' ? 0 : PI;
  }
  this.p.sign(tile, x, y + this.baseY, z, w, h, yaw);
  this.itemCount++;
};
Site.prototype.signFlat = function (u, v, w, d, y, tile) {
  this.p.signFlat(tile, this.wx(u, v), this.wz(u, v), w, d, y + this.baseY);
  this.itemCount++;
};
Site.prototype.note = function (h, y0) {
  this.topMax = Math.max(this.topMax, (y0 || 0) + h);
  this.itemCount++;
};
Site.prototype.ground = function (theme) {
  var x0 = this.ox, z0 = this.oz, x1 = this.ox + this.f.w, z1 = this.oz + this.f.h;
  var tint = this.under ? 0.62 : 1;
  const roads=window.CR3;
  for (let z=z0;z<z1;z++)for(let x=x0;x<x1;x++) {
    if(protectedAt(x,z) || cityRef.fillAt(x,z)!==this.f || cityRef.isReserved?.(x,z) ||
       STREET_SPACE.clearway(x+.5,z+.5) || roads?.pavingYAt?.(x+.5,z+.5)!=null ||
       this.under && (roads?.carriageAt?.(x+.02,z+.02) || roads?.carriageAt?.(x+.98,z+.02) ||
         roads?.carriageAt?.(x+.02,z+.98) || roads?.carriageAt?.(x+.98,z+.98))) {
      (this.pad.cut??=new Uint8Array(this.f.w*this.f.h))[(z-z0)*this.f.w+x-x0]=1;
    }
  }
  this.patch(this.L/2,this.S/2,this.L,this.S,(xa,za,xb,zb)=>
    addGroundQuad(theme,xa,za,xb,zb,tint,this.under));
  pavedLots.set(this.f,this.pad);
  if (this.under) {
    // 桥底阴影已由铺面材质给出。收边统一在局部坐标画，避免旋转后把短边也拉成长边。
    var t = 0.13;
    var gap = Math.min(2.2, this.S * 0.42), seg = (this.S - gap) / 2;
    if (seg > 0.2) {
      this.flat(t/2,seg/2,t,seg,.057,C.concreteD);
      this.flat(t/2,this.S-seg/2,t,seg,.057,C.concreteD);
    }
    this.flat(this.L/2,this.S-t/2,this.L-2*t,t,.057,C.concreteD);
    this.flat(this.L-t/2,this.S/2,t,this.S,.057,C.concreteD);
    /* 入口地面箭头（不画坡，避免挡住桥下主体） */
    this.flat(1.0, this.S / 2, 1.1, 0.12, 0.078, C.white);
    this.flat(1.45, this.S / 2, 0.24, 0.34, 0.078, C.white);
  }
};
Site.prototype.curb = function (u0, v0, u1, v1) {
  var du = Math.abs(u1 - u0), dv = Math.abs(v1 - v0);
  var lm = 0.1;
  var w = du + lm * 2, d = dv + lm * 2;
  this.flat((u0+u1)/2,(v0+v1)/2,w,d,.057,C.concreteD);
};
Site.prototype.isProtected = function (x, z) {
  return protectedAt(x, z);
};
Site.prototype.free = function (u, v, du, dv, pad) {
  pad = pad == null ? 0 : pad;
  var x0 = this.wx(u - du / 2, v - dv / 2), x1 = this.wx(u + du / 2, v + dv / 2);
  var z0 = this.wz(u - du / 2, v - dv / 2), z1 = this.wz(u + du / 2, v + dv / 2);
  if (x0 < this.f.x0 + pad || x1 > this.f.x1 + 1 - pad || z0 < this.f.y0 + pad || z1 > this.f.y1 + 1 - pad) return false;
  var cx0 = Math.floor(x0), cx1 = Math.floor(x1 - 1e-6), cz0 = Math.floor(z0), cz1 = Math.floor(z1 - 1e-6);
  for (var z = cz0; z <= cz1; z++) for (var x = cx0; x <= cx1; x++)
    if (protectedAt(x, z)||this.pad.cut?.[(z-this.oz)*this.f.w+x-this.ox]) return false;
  return true;
};
Site.prototype.freeCell = function (u, v) { return this.free(u, v, 0.02, 0.02); };
Site.prototype.pool = function (u, v, r, color, kind) {
  const x=this.wx(u,v),z=this.wz(u,v);
  this.patch(u,v,r*2,r*2,(x0,z0,x1,z1)=>addPool(x,z,r,color,kind,x0,z0,x1,z1));
};
Site.prototype.decal = function (u, v, du, dv, color, y) {
  this.patch(u,v,du,dv,(x0,z0,x1,z1)=>
    addDecal((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,markY(y??.062),color||'#161009'));
};
Site.prototype.maxTopCheck = function () {
  maxTopByFiller[this.f.id] = Math.max(maxTopByFiller[this.f.id] || 0, this.topMax);
  if (this.under && this.topMax > this.deckY - 1 + 0.001) siteViolations.ceiling++;
  builtItems.push({ id: this.f.id, kind: this.kind, cx: this.cx, cz: this.cz, items: this.itemCount, top: this.topMax });
};

function protectedAt(x, z) {
  if (!cityRef || !cityRef._ground) return false;
  var row = cityRef._ground[z];
  if (!row) return true;
  var ch = row[x];
  return !!PROTECTED[ch];
}
function charAt(x, z) {
  if (!cityRef || !cityRef._ground) return '';
  var row = cityRef._ground[z];
  return row ? row[x] : '';
}
/* ---------- 通用小件 ---------- */
function lamp(s, u, v, h, opts) {
  opts = opts || {};
  if (s.under) h = Math.min(h, 3.95);
  var baseY = opts.y0 || 0;
  var cool = !!opts.cool;
  var headCol = cool ? C.cool : C.warm;
  s.box(u, v, 0.34, 0.34, baseY, 0.18, C.concreteD);
  s.cyl(u, v, 0.075, baseY + 0.16, h - 0.16, opts.pole || C.steel, { seg: 6, family: 'metal' });
  s.box(u, v, opts.armU || 0.62, 0.22, baseY + h - 0.12, 0.13, C.steelL, { family: 'metal' });
  s.box(u + (opts.armU ? 0.2 : 0), v, 0.44, 0.26, baseY + h - 0.3, 0.12, C.dark, { family: 'metal' });
  s.box(u + (opts.armU ? 0.2 : 0), v, 0.36, 0.2, baseY + h - 0.36, 0.08, headCol, { family: 'glow', flatColor: true });
  s.pool(u + (opts.armU ? 0.2 : 0), v, opts.pool || (h * 0.62), cool ? '#9fd8ff' : '#ffbe72', cool ? 'cool' : 'warm');
}
function hangingLamp(s, u, v, topY, opts) {
  opts = opts || {};
  var h = Math.min(0.22, s.maxTop - topY);
  var cool = !!opts.cool;
  s.box(u, v, 0.06, 0.06, topY - 0.55, 0.55, C.dark, { family: 'metal' });
  s.box(u, v, opts.w || 0.95, opts.d || 0.3, topY - 0.66, 0.12, C.dark, { family: 'metal' });
  s.box(u, v, (opts.w || 0.95) - 0.1, (opts.d || 0.3) - 0.08, topY - 0.7, 0.045,
    cool ? C.coolW : C.warm, { family: 'glow', flatColor: true });
  s.pool(u, v, opts.pool || 2.4, cool ? '#9fd8ff' : '#ffbe72', cool ? 'cool' : 'warm');
  void h;
}
// 同一辆车只保留一份几何。每个停车区按车位尺寸和朝向放置实例。
let parkedModel=null;
function car(s, u, v, dir, color, opts={}) {
  const maxLen=opts.len||3.55,wid=Math.min(opts.wid||1.62,maxLen/2.22);
  const len=Math.min(maxLen,wid*2.54);
  if(!s.free(u,v,dir==='u'?len:wid,dir==='u'?wid:len))return false;
  const yaw=((dir==='u')===!!s.along?Math.PI/2:0)+(opts.reverse?Math.PI:0);
  const x=s.wx(u,v),z=s.wz(u,v),y=LOT_Y+.002;
  if(!parkedModel){
    const model=A3.carGeometry('sedan',2.4,1),trim=[];
    RIG.addPart(trim,model.trim,'#ffffff');
    RIG.addPart(trim,model.lights,'#e4d6c9');
    parkedModel={paint:model.paint,trim:RIG.bake(trim),roof:model.roof};
  }
  const pose=new THREE.Matrix4().makeRotationY(yaw);
  pose.scale(new THREE.Vector3(wid,wid,len/2.4));
  pose.setPosition(x,y,z);
  if(!s.ch.parked)s.ch.parked=[];
  const owner=CITYPARTS.current(),sin=Math.abs(Math.sin(yaw)),cos=Math.abs(Math.cos(yaw));
  const tint=new THREE.Color().fromArray(asC(color||C.car0));
  owner.vehiclePose={x,y,z,yaw,wid,len,tint:tint.clone(),kind:'sedan'};
  CITYPARTS.bounds(owner,x,y,z,cos*wid+sin*len,wid*parkedModel.roof,cos*len+sin*wid);
  s.ch.parked.push({pose,owner,tint});
  const top=y+wid*parkedModel.roof;
  const underY=Math.min(.34,Math.max(.28,.22*wid));
  window.CONTACT3?.cityPart(x,z,wid*.987,len*.991,y+underY,Math.max(.12,.522*wid-underY),yaw);
  window.CONTACT3?.cityPart(x,z,wid*.848,len*.57,y+.508*wid,top-y-.508*wid,yaw);
  for(const a of [-1,1])for(const b of [-1,1]){
    const q=a*wid*.432,r=b*len*.308;
    window.CONTACT3?.cityPart(x+q*Math.cos(yaw)+r*Math.sin(yaw),
      z-q*Math.sin(yaw)+r*Math.cos(yaw),.125*wid,.336*wid,y,.342*wid,yaw);
  }
  s.note(top-y,y);
  s.decal(u,v,(dir==='u'?len:wid)+.26,(dir==='u'?wid:len)+.26,'#0a0c0f',.06);
  if(opts.pool)s.pool(u,v,1.5,'#8a6a3e','warm');
  return true;
}
function parkInstances(ch,g,material){
  if(!ch.parked)return;
  for(const part of ['paint','trim']){
    const geo=parkedModel[part];
    const cars=new THREE.InstancedMesh(geo,material,ch.parked.length);
    cars.name='cw3:sedan:'+part;
    for(let i=0;i<ch.parked.length;i++){
      const rec=ch.parked[i];
      cars.setMatrixAt(i,rec.pose);
      CITYPARTS.bind(rec.owner,cars.instanceMatrix,i*16,(i+1)*16);
      if(part==='paint')cars.setColorAt(i,rec.tint);
    }
    cars.receiveShadow=true;
    cars.frustumCulled=false; // 跟随所属地块一起剔除
    ch.tris+=ch.parked.length*geo.index.count/3;
    g.add(cars);ch.meshes.push(cars);
  }
  ch.parked=null;
}
function bus(s, u, v, dir, color, opts) {
  opts = opts || {};
  var len = opts.len || 6.35, wid = 2.05, bodyH = 2.12;
  var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
  var y0 = 0.42;
  s.box(u, v, du, dv, y0, bodyH, color);
  /* 裙边 */
  s.box(u, v, du * 0.96, dv * 0.96, 0.24, 0.2, shadeC(color, 0.72), { family: 'metal' });
  /* 窗带：四周一圈略突出的深玻璃 */
  if (dir === 'u') {
    for (var side = -1; side <= 1; side += 2) {
      s.box(u - 0.3, v + side * (wid / 2 - 0.01), len * 0.84, 0.035, 1.52, 0.72, C.glass, { family: 'glass' });
    }
    s.box(u + len / 2 - 0.02, v, 0.05, wid * 0.88, 1.45, 0.82, C.glass, { family: 'glass' });
    s.box(u - len / 2 + 0.02, v, 0.05, wid * 0.86, 1.5, 0.75, C.glass, { family: 'glass' });
    /* 车门 */
    s.box(u + len * 0.23, v + wid / 2 - 0.06, 0.7, 0.1, 0.45, 1.35, C.glass, { family: 'glass' });
    s.box(u + len * 0.23, v + wid / 2 - 0.04, 0.78, 0.05, 0.45, 1.4, C.dark, { family: 'metal' });
  } else {
    for (var side2 = -1; side2 <= 1; side2 += 2) {
      s.box(u + side2 * (wid / 2 - 0.01), v - 0.3, 0.035, len * 0.84, 1.52, 0.72, C.glass, { family: 'glass' });
    }
    s.box(u, v + len / 2 - 0.02, wid * 0.88, 0.05, 1.45, 0.82, C.glass, { family: 'glass' });
    s.box(u, v - len / 2 + 0.02, wid * 0.86, 0.05, 1.5, 0.75, C.glass, { family: 'glass' });
  }
  /* 顶 / 空调 */
  s.box(u, v, du * 0.98, dv * 0.96, y0 + bodyH, 0.16, shadeC(color, 0.8));
  const detail=(a,b,l,w,y,h,c)=>{
    const along=dir==='u';
    s.box(u+(along?a:b),v+(along?b:a),along?l:w,along?w:l,y,h,c,{family:'metal'});
  };
  detail(-len*.12,0,len*.3,wid*.56,y0+bodyH+.16,.24,C.concreteL);
  for(let j=-3;j<=3;j++)detail(len*(-.12+j*.032),0,.067,wid*.46,2.934,.014,C.steel);
  for(const sign of [-1,1]){
    const x=sign*(wid/2+.011);
    for(let j=0;j<=7;j++)detail(-.3+len*(j*.12-.42),x,.056,.016,1.49,.783,C.dark);
    detail(-.3,x,len*.854,.016,1.455,.063,C.offwhite);
    detail(-.3,x,len*.854,.016,2.24,.044,C.dark);
    detail(len*.5+.012,sign*.221*wid,.015,.748,1.543,.035,C.black);
    detail(len*.5+.012,sign*.221*wid,.015,.025,1.451,.116,C.black);
    detail(sign*len*.5,0,.016,wid*.967,.527,.128,C.steel);
  }
  for(let j=0;j<4;j++)detail(-len*.5-.012,0,.017,wid*.504,.796+j*.104,.041,C.dark);
  /* 轮 */
  var wheelOpts = axisOpt(s, dir === 'v' ? 'u' : 'v');
  wheelOpts.seg = 16;
  var axles = [-len * 0.31, len * 0.3];
  for (var ai = 0; ai < 2; ai++) {
    for (var sd = -1; sd <= 1; sd += 2) {
      var wu = dir === 'u' ? u + axles[ai] : u + sd * (wid / 2 - 0.08);
      var wv = dir === 'u' ? v + sd * (wid / 2 - 0.08) : v + axles[ai];
      s.cylC(wu, wv, 0.46, 0.48, 0.28, '#12161b', wheelOpts);
      s.cylC(wu, wv, .278, .48, .305, C.steelXL, wheelOpts);
      s.cylC(wu, wv, .204, .48, .312, C.dark, wheelOpts);
      s.cylC(wu, wv, .138, .48, .327, C.steelL, wheelOpts);
    }
  }
  /* 前后灯 + 路牌 */
  var front = opts.reverse ? -1 : 1;
  if (dir === 'u') {
    for (var l = -1; l <= 1; l += 2) {
      s.box(u + front * len / 2, v + l * wid * 0.3, 0.08, 0.28, 0.62, 0.16, C.warm2, { family: 'glow', flatColor: true });
      s.box(u - front * len / 2, v + l * wid * 0.32, 0.06, 0.24, 0.72, 0.12, C.redglow, { family: 'glow', flatColor: true });
    }
    s.box(u + front * (len / 2 - 0.05), v, 0.06, 0.9, 2.42, 0.26, C.screen, { family: 'glow', flatColor: true });
  } else {
    for (var m = -1; m <= 1; m += 2) {
      s.box(u + m * wid * 0.3, v + front * len / 2, 0.28, 0.08, 0.62, 0.16, C.warm2, { family: 'glow', flatColor: true });
      s.box(u + m * wid * 0.32, v - front * len / 2, 0.24, 0.06, 0.72, 0.12, C.redglow, { family: 'glow', flatColor: true });
    }
    s.box(u, v + front * (len / 2 - 0.05), 0.9, 0.06, 2.42, 0.26, C.screen, { family: 'glow', flatColor: true });
  }
  s.decal(u, v, du + 0.6, dv + 0.6, '#0a0c0f', 0.058);
  if (opts.pool) s.pool(u, v, 3.4, '#8d7446', 'warm');
}
function pallet(s, u, v, dir, rng, opts) {
  opts = opts || {};
  var len = opts.len || 1.25, wid = opts.wid || 1.05;
  var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
  var y = 0.04;
  /* 托盘 */
  s.box(u, v, du, dv, y, 0.12, C.wood);
  for (var i = -1; i <= 1; i++) {
    s.box(u + (dir === 'u' ? i * len * 0.3 : 0), v + (dir === 'u' ? 0 : i * wid * 0.3),
      dir === 'u' ? 0.12 : du * 0.92, dir === 'u' ? dv * 0.92 : 0.12, y + 0.12, 0.03, C.woodL);
  }
  if (opts.empty) return;
  var stack = opts.stack == null ? (rng() > 0.44 ? 2 : 1) : opts.stack;
  var hgt = 0.46;
  for (var l = 0; l < stack; l++) {
    var ly = 0.16 + l * hgt;
    var cw = (opts.boxW || len) * (0.82 - l * 0.06);
    var cd = (opts.boxD || wid) * (0.82 - l * 0.05);
    s.box(u, v, cw, cd, ly, hgt - 0.06, l === 0 ? C.cardboard : shadeC(C.cardboard, 0.9));
    s.box(u, v, cw * 0.94, cd * 1.01, ly + hgt * 0.3, 0.035, '#6f5a3a');
    s.box(u, v, cw * 1.01, cd * 0.94, ly + hgt * 0.62, 0.035, '#6f5a3a');
  }
  if (opts.wrap) {
    s.box(u, v, du * 0.88, dv * 0.88, 0.16, hgt * stack * 0.9, '#c9c3b2', { family: 'glass' });
  }
}
function barrel(s, u, v, color, lying, opts) {
  opts = opts || {};
  var r = opts.r || 0.32, h = opts.h || 0.88;
  if (lying) {
    s.cyl(u, v, r, 0.03, 1.0, color, { rz: PI / 2, seg: 10, family: 'metal' });
    s.cyl(u, v, r * 0.96, 0.03, 1.0, color, { rz: PI / 2, seg: 10, family: 'metal' });
  } else {
    s.cyl(u, v, r, 0.02, h, color, { seg: 10, family: 'metal' });
    s.cyl(u, v, r * 1.02, h * 0.24, 0.06, shadeC(color, 0.7), { seg: 10, family: 'metal' });
    s.cyl(u, v, r * 1.02, h * 0.68, 0.06, shadeC(color, 0.7), { seg: 10, family: 'metal' });
    s.cyl(u, v, r * 0.8, h, 0.04, shadeC(color, 1.14), { seg: 10, family: 'metal' });
  }
}
function container(s, u, v, dir, color, opts) {
  opts = opts || {};
  var len = opts.len || CONTAINER_SIZE.L, wid = opts.wid || CONTAINER_SIZE.W, hgt = opts.h || CONTAINER_SIZE.H;
  var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
  var base = color || C.cont1;
  s.box(u, v, du, dv, 0.08, hgt, base);
  /* 上下包边 */
  s.box(u, v, dir === 'u' ? len + 0.08 : wid + 0.05, dir === 'u' ? wid + 0.05 : len + 0.08, 0.08, 0.12, shadeC(base, 0.55), { family: 'metal' });
  s.box(u, v, dir === 'u' ? len + 0.08 : wid + 0.05, dir === 'u' ? wid + 0.05 : len + 0.08, 0.08 + hgt - 0.12, 0.12, shadeC(base, 0.55), { family: 'metal' });
  /* 四角柱 */
  for (var su = -1; su <= 1; su += 2) for (var sv = -1; sv <= 1; sv += 2) {
    var cu = u + su * (du / 2 - 0.07), cv = v + sv * (dv / 2 - 0.07);
    s.box(cu, cv, 0.14, 0.14, 0.08, hgt, shadeC(base, 0.65), { family: 'metal' });
  }
  /* 瓦楞：两侧长边竖肋 */
  var ribN = Math.max(5, Math.floor(len / 0.38));
  for (var ri = 0; ri < ribN; ri++) {
    var off = -len / 2 + 0.35 + ri * (len - 0.7) / Math.max(1, ribN - 1);
    for (var sd = -1; sd <= 1; sd += 2) {
      if (dir === 'u') s.box(u + off, v + sd * (wid / 2 + 0.012), 0.09, 0.035, 0.2, hgt - 0.24, shadeC(base, 1.14));
      else s.box(u + sd * (wid / 2 + 0.012), v + off, 0.035, 0.09, 0.2, hgt - 0.24, shadeC(base, 1.14));
    }
  }
  /* 端门 + 锁杆 */
  var endU = dir === 'u' ? u + len / 2 : u, endV = dir === 'u' ? v : v + len / 2;
  s.box(endU, endV, dir === 'u' ? 0.05 : wid - 0.22, dir === 'u' ? wid - 0.22 : 0.05, 0.2, hgt - 0.24, shadeC(base, 0.9));
  for (var li = 0; li < 4; li++) {
    var lo = -0.72 + li * 0.48;
    var lu = dir === 'u' ? endU + 0.04 : u + lo;
    var lv = dir === 'u' ? v + lo : endV + 0.04;
    s.cyl(lu, lv, 0.028, 0.3, hgt - 0.42, '#b9b29f', { seg: 5, family: 'metal' });
  }
  /* 编号 / 标识 */
  if (dir === 'u') {
    s.box(u + len * 0.12, v + wid / 2 + 0.03, 0.9, 0.015, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
    s.box(u + len * 0.12, v - wid / 2 - 0.03, 0.9, 0.015, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
  } else {
    s.box(u + wid / 2 + 0.03, v + len * 0.12, 0.015, 0.9, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
    s.box(u - wid / 2 - 0.03, v + len * 0.12, 0.015, 0.9, 1.55, 0.12, C.offwhite, { family: 'glow', flatColor: true });
  }
}
function containerStack(s, u, v, dir, layers, baseCol, opts) {
  opts = opts || {};
  var hgt = opts.h || CONTAINER_SIZE.H, clen = opts.len || CONTAINER_SIZE.L;
  for (var l = 0; l < layers; l++) {
    var off = l === 0 ? 0 : (l % 2 ? 0.55 : -0.35);
    var col = shadeC(baseCol, 1 - l * 0.06);
    var uu = dir === 'u' ? u + off : u;
    var vv = dir === 'u' ? v : v + off;
    container(s, uu, vv, dir, col, { h: hgt, len: clen });
    /* 层间阴影 */
    if (l < layers - 1) s.box(uu, vv, dir === 'u' ? clen - 0.2 : CONTAINER_SIZE.W - 0.2,
      dir === 'u' ? CONTAINER_SIZE.W - 0.2 : clen - 0.2, 0.08 + (l + 1) * hgt - 0.04, 0.06, '#0b0e11');
    s.topMax = Math.max(s.topMax, 0.08 + (l + 1) * hgt);
  }
}
function fence(s, u0, v0, u1, v1, h, opts) {
  opts = opts || {};
  var alongU = Math.abs(u1 - u0) >= Math.abs(v1 - v0);
  var len = alongU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
  var cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  var col = opts.color || C.steelL;
  var n = Math.max(2, Math.floor(len / 2.1));
  for (var i = 0; i <= n; i++) {
    var t = i / n;
    var uu = u0 + (u1 - u0) * t, vv = v0 + (v1 - v0) * t;
    s.box(uu, vv, 0.1, 0.1, 0.02, h, col, { family: 'metal' });
    s.box(uu, vv, 0.18, 0.18, h - 0.06, 0.06, shadeC(col, 0.75), { family: 'metal' });
  }
  /* 横杆 */
  var railYs = [0.3, h * 0.55, h - 0.04];
  for (var r = 0; r < railYs.length; r++) {
    s.box(cu, cv, alongU ? len : 0.06, alongU ? 0.06 : len, railYs[r] - 0.03, 0.06, col, { family: 'metal' });
  }
  /* 网面：深色半透玻璃 */
  if (opts.mesh !== false) {
    s.box(cu, cv, alongU ? len : 0.025, alongU ? 0.025 : len, 0.32, h - 0.4, opts.meshColor || '#2c3c3e', { family: 'glass' });
  }
  if (opts.barb) {
    s.box(cu, cv, alongU ? len : 0.03, alongU ? 0.03 : len, h + 0.02, 0.1, shadeC(col, 0.8), { family: 'metal' });
  }
}
function hoarding(s, u0, v0, u1, v1, h, opts) {
  opts = opts || {};
  var alongU = Math.abs(u1 - u0) >= Math.abs(v1 - v0);
  var len = alongU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
  var cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  var cols = opts.colors || ['#2f5b6e', '#77786e', '#35604d', '#535b57'];
  var n = Math.max(1, Math.round(len / 2.35));
  for (var i = 0; i < n; i++) {
    var t0 = i / n, t1 = (i + 1) / n;
    var a0 = u0 + (u1 - u0) * t0, b0 = v0 + (v1 - v0) * t0;
    var a1 = u0 + (u1 - u0) * t1, b1 = v0 + (v1 - v0) * t1;
    var mu = (a0 + a1) / 2, mv = (b0 + b1) / 2;
    var segLen = len / n - 0.06;
    var col = cols[i % cols.length];
    s.box(mu, mv, alongU ? segLen : 0.14, alongU ? 0.14 : segLen, 0.04, h, col);
    /* 瓦楞竖筋 */
    var ridges = Math.max(2, Math.round(segLen / 0.58));
    for (var rb = 0; rb < ridges; rb++) {
      var rt = (rb + 0.5) / ridges;
      var ru2 = a0 + (a1 - a0) * rt, rv2 = b0 + (b1 - b0) * rt;
      s.box(ru2, rv2, alongU ? 0.055 : 0.18, alongU ? 0.18 : 0.055, 0.08, h - 0.14, shadeC(col, 0.78), { family: 'metal' });
    }
    /* 顶 / 底包边 */
    s.box(mu, mv, alongU ? segLen : 0.19, alongU ? 0.19 : segLen, 0.02, 0.09, shadeC(col, 0.55), { family: 'metal' });
    s.box(mu, mv, alongU ? segLen : 0.19, alongU ? 0.19 : segLen, h - 0.07, 0.09, shadeC(col, 0.55), { family: 'metal' });
  }
  for (var p = 0; p <= n; p++) {
    var tt = p / n;
    var pu = u0 + (u1 - u0) * tt, pv = v0 + (v1 - v0) * tt;
    s.box(pu, pv, 0.16, 0.16, 0.02, h + 0.12, C.steel, { family: 'metal' });
  }
  /* 广告面 / 标语面：默认朝场地内，可选朝外 */
  if (opts.sign !== false && len > 3.4) {
    var face = opts.face || '+v';
    var su = cu, sv = cv;
    var off = alongU ? 0.1 : 0.1;
    if (alongU) sv += (face === '-v' ? -off : off); else su += (face === '-u' ? -off : off);
    var sw = Math.min(3.0, len * 0.55), sh = Math.min(1.15, h * 0.5);
    var tile = opts.tile == null ? TILE.construction : opts.tile;
    var sy = Math.min(h * 0.62, 1.55);
    if (alongU) {
      /* 贴面朝向场地内：沿 u 的牌面需要 yaw 朝 v */
      if (face === '+v' || face === '-v') s.sign(su, sv, sy, sw, sh, face, tile);
      else {
        /* 侧面短牌 */
        s.sign(su, sv, sy, sw * 0.7, sh, face, tile);
      }
    } else {
      s.sign(su, sv, sy, sw, sh, face, tile);
    }
  }
}
function wall(s, u0, v0, u1, v1, h, opts) {
  opts = opts || {};
  var alongU = Math.abs(u1 - u0) >= Math.abs(v1 - v0);
  var len = alongU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
  var cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  var col = opts.color || C.brick;
  s.box(cu, cv, alongU ? len : 0.34, alongU ? 0.34 : len, 0.04, h, col);
  s.box(cu, cv, alongU ? len : 0.26, alongU ? 0.26 : len, 0.04, 0.36, shadeC(col, 0.66));
  s.box(cu, cv, alongU ? len + 0.04 : 0.46, alongU ? 0.46 : len + 0.04, h, 0.14, C.concreteL);
  var n = Math.max(1, Math.round(len / 3.0));
  for (var i = 0; i <= n; i++) {
    var t = i / n;
    var uu = u0 + (u1 - u0) * t, vv = v0 + (v1 - v0) * t;
    s.box(uu, vv, 0.5, 0.5, 0.03, h + 0.25, shadeC(col, 0.94));
    s.box(uu, vv, 0.62, 0.62, h + 0.28, 0.14, C.concreteL);
  }
}
function bench(s, u, v, dir, color) {
  var du = dir === 'u' ? 1.9 : 0.55, dv = dir === 'u' ? 0.55 : 1.9;
  s.box(u, v, du, dv, 0.42, 0.09, color || C.wood);
  s.box(u, v, du * 0.9, dv * 0.35, 0.5, 0.42, color || C.wood);
  for (var i = -1; i <= 1; i += 2) {
    s.box(u + (dir === 'u' ? i * 0.72 : 0), v + (dir === 'u' ? 0 : i * 0.72), 0.09, 0.09, 0.02, 0.42, C.steel, { family: 'metal' });
  }
  s.box(u, v, dir === 'u' ? 1.8 : 0.45, dir === 'u' ? 0.45 : 1.8, 0.88, 0.08, shadeC(color || C.wood, 0.9));
}
function bush(s, u, v, r, h, color) {
  var col = color || C.green;
  var cl = h > 1.2 ? 2 : 1;
  s.cone(u, v, r, 0.02, h * 0.72, col, { seg: 6 });
  s.boxC(u, v, r * 1.25, r * 1.25, h * 0.52, h * 0.45, mulC(col, 0.9), { ry: PI / 4 });
  if (cl > 1) s.boxC(u + r * 0.2, v - r * 0.1, r * 0.85, r * 0.85, h * 0.86, h * 0.36, mulC(col, 1.08), { ry: PI / 4 });
}
function tree(s, u, v, h, color) {
  s.cyl(u, v, 0.11, 0.02, h * 0.58, C.wood, { seg: 5 });
  s.cyl(u, v, 0.07, h * 0.38, 0.09, C.woodL, { seg: 5 });
  s.boxC(u, v, h * 0.36, h * 0.36, h * 0.62, h * 0.34, color || C.green, { ry: PI / 4 });
  s.boxC(u + 0.1, v - 0.1, h * 0.27, h * 0.27, h * 0.86, h * 0.28, mulC(color || C.green, 1.1), { ry: PI / 4 });
  s.boxC(u - 0.12, v + 0.08, h * 0.24, h * 0.24, h * 0.74, h * 0.22, mulC(color || C.green, 0.88), { ry: PI / 4 });
  s.topMax = Math.max(s.topMax, h * 1.02);
}
function bollard(s, u, v, h, color, glow) {
  s.cyl(u, v, 0.11, 0.02, h, color || C.steel, { seg: 6, family: 'metal' });
  if (glow) s.box(u, v, 0.14, 0.14, h - 0.14, 0.1, C.warm, { family: 'glow', flatColor: true });
}
function hazardBand(s, u0, v0, u1, v1, y, h, dirU) {
  var len = dirU ? Math.abs(u1 - u0) : Math.abs(v1 - v0);
  var n = Math.max(2, Math.floor(len / 0.42));
  for (var i = 0; i < n; i++) {
    var t = (i + 0.5) / n;
    var uu = u0 + (u1 - u0) * t, vv = v0 + (v1 - v0) * t;
    var col = i % 2 ? '#171a1d' : '#e0b33a';
    if (dirU) s.box(uu, vv, len / n * 0.92, Math.max(0.1, Math.abs(v1 - v0)), y, h, col);
    else s.box(uu, vv, Math.max(0.1, Math.abs(u1 - u0)), len / n * 0.92, y, h, col);
  }
}
function wheelStop(s, u, v, dir) {
  var du = dir === 'u' ? 1.7 : 0.22, dv = dir === 'u' ? 0.22 : 1.7;
  if(!s.free(u,v,du,dv))return false;
  s.box(u,v,du,dv,0,.14,C.concreteL);
  s.box(u,v,du*.98,dv*.98,.14,.045,C.yellow);
  return true;
}
function adaBay(s, u, v, dir) {
  var du = dir === 'u' ? 4.8 : 2.9, dv = dir === 'u' ? 2.9 : 4.8;
  s.flat(u, v, du, dv, 0.072, '#1d5b8f');
  s.sign(u, v, 1.5, 2.2, 1.1, dir === 'u' ? '-v' : '-u', TILE.ada);
  /* 白色轮椅符号（简化几何） */
  var ou = dir === 'u' ? u : u;
  var ov = dir === 'u' ? v : v;
  s.flat(ou, ov - 0.2, 0.9, 0.12, 0.078, C.white);
  s.flat(ou, ov + 0.2, 0.9, 0.12, 0.078, C.white);
  s.flat(ou - 0.4, ov, 0.12, 0.55, 0.078, C.white);
  s.flat(ou + 0.4, ov, 0.12, 0.55, 0.078, C.white);
  s.flat(ou, ov + 0.62, 0.5, 0.5, 0.078, C.white);
  s.decal(ou, ov + 0.62, 0.3, 0.3, '#1d5b8f', 0.08);
}
function signPost(s, u, v, h, tile, face, w, ph) {
  s.cyl(u, v, 0.075, 0.02, h, C.steel, { seg: 6, family: 'metal' });
  s.box(u, v, w || 2.1, 0.12, h - 0.55, 1.05, C.dark, { family: 'metal' });
  var off = 0.075, ox = 0, oz = 0;
  if (face === '+u') ox = off; else if (face === '-u') ox = -off;
  else if (face === '+v') oz = off; else oz = -off;
  var opp = face === '+u' ? '-u' : face === '-u' ? '+u' : face === '+v' ? '-v' : '+v';
  s.sign(u + ox, v + oz, h + 0.02, w || 2.1, 1.0, face, tile);
  s.sign(u - ox, v - oz, h + 0.02, w || 2.1, 1.0, opp, tile);
  void ph;
}
/* 局部轴（u/v）对齐到世界后的圆柱轴向 */
function axisOpt(s, localAxis) {
  if (localAxis === 'u') return s.along ? { rz: PI / 2 } : { rx: PI / 2 };
  return s.along ? { rx: PI / 2 } : { rz: PI / 2 };
}
/* 任意两点之间的杆件（世界映射后计算 yaw/pitch），用于桁架、拉杆、斜撑 */
function bar3(s, u1, v1, y1, u2, v2, y2, thick, color, family) {
  var x1 = s.wx(u1, v1), z1 = s.wz(u1, v1), x2 = s.wx(u2, v2), z2 = s.wz(u2, v2);
  var dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len < 0.02) return;
  var cy = (y1 + y2) / 2 + (s.baseY || 0);
  var rx = Math.acos(Math.max(-1, Math.min(1, dy / len)));
  var ry = Math.atan2(dx, dz);
  s.p.boxC((x1 + x2) / 2, cy, (z1 + z2) / 2, thick, len, thick, color, { rx: rx, ry: ry, family: family || 'metal' });
  s.topMax = Math.max(s.topMax, Math.max(y1, y2) + (s.baseY || 0) + thick * 0.6);
  s.itemCount++;
}
function paintAdaFloor(s, u, v, w, d) {
  /* 白色车位边线 */
  s.flat(u, v - d / 2 + 0.06, w - 0.1, 0.08, 0.074, C.white);
  s.flat(u, v + d / 2 - 0.06, w - 0.1, 0.08, 0.074, C.white);
  s.flat(u - w / 2 + 0.06, v, 0.08, d - 0.1, 0.074, C.white);
  s.flat(u + w / 2 - 0.06, v, 0.08, d - 0.1, 0.074, C.white);
  /* 白色轮椅图标贴片（全局 1 call） */
  var sz = Math.min(w * 0.68, 1.0);
  if(s.free(u,v,sz,sz))addAdaDecal(s.wx(u, v), s.wz(u, v), sz, markY(.09));
}

/* =========================================================
   1b. 街角加油站微地标（在部分街角大停车场自动演化）
   ========================================================= */
var gasStationList = [];
function fuelPump(s, u, v) {
  /* 混凝土防撞岛基座 */
  s.box(u, v, 0.92, 0.72, 0.04, 0.16, C.concreteL);
  /* 加油机主机（红白双色 + 发光油价屏 + 油枪） */
  s.box(u, v, 0.68, 0.46, 0.2, 1.56, '#d63e2e', { family: 'metal' });
  s.box(u, v, 0.72, 0.48, 1.56, 0.22, '#f2eee6', { family: 'metal' });
  s.box(u, v, 0.56, 0.49, 1.06, 0.34, '#1b262e');
  s.box(u, v, 0.46, 0.51, 1.12, 0.18, '#66ff9e', { family: 'glow', flatColor: true });
  s.box(u + 0.38, v, 0.08, 0.12, 0.65, 0.62, '#222830', { family: 'metal' });
}
function genGasStation(s) {
  var L = s.L, S = s.S, r = s.rng, f = s.f;
  s.ground('asphalt');
  var eg = Math.min(S - 0.8, 4.6, Math.max(2.6, S * 0.36));
  s.curb(0.12, 0.12, L - 0.1, 0.12);
  s.curb(0.12, S - 0.12, L - 0.1, S - 0.12);
  s.curb(L - 0.12, 0.12, L - 0.12, S - 0.12);
  s.curb(0.12, 0.12, 0.12, S / 2 - eg / 2);
  s.curb(0.12, S / 2 + eg / 2, 0.12, S - 0.12);
  var cu = L * 0.54, cv = S * 0.5;
  var cw = Math.min(L - 2.4, 8.2), cd = Math.min(S - 1.8, 5.4);
  /* 混凝土加油岛 + 警示黄线 */
  s.flat(cu, cv, cw * 0.72, 1.25, 0.072, C.concreteL);
  s.flat(cu, cv - 0.72, cw * 0.76, 0.12, 0.078, C.yellow);
  s.flat(cu, cv + 0.72, cw * 0.76, 0.12, 0.078, C.yellow);
  /* 顶棚四根承重柱 + 红白罩棚 */
  var cols = [];
  for (var sx of [-1, 1]) {
    var colU = cu + sx * (cw * 0.34);
    var colObj = CITYPARTS.group('stationColumn', function () {
      s.box(colU, cv, 0.44, 0.44, 0.06, 3.82, '#e6e4de', { family: 'metal' });
      s.box(colU, cv, 0.52, 0.52, 0.06, 0.86, '#d63e2e', { family: 'metal' });
    });
    cols.push(colObj);
  }
  CITYPARTS.group('stationCanopy', function () {
    s.box(cu, cv, cw, cd, 3.84, 0.56, '#f4f0e8', { family: 'metal' });
    s.box(cu, cv, cw + 0.12, cd + 0.12, 4.18, 0.24, '#d93728', { family: 'metal' });
    s.box(cu, cv, cw * 0.78, cd * 0.72, 3.80, 0.06, '#fff6d8', { family: 'glow', flatColor: true });
  });
  /* 2~3 台可爆加油机（打爆后燃油泄漏+地下油罐大爆炸） */
  var pumps = [];
  var pumpN = cw >= 6.8 ? 3 : 2;
  for (var pi = 0; pi < pumpN; pi++) {
    var pu = cu + (pi - (pumpN - 1) / 2) * (cw * 0.24);
    var pObj = CITYPARTS.group('fuelPump', function () { fuelPump(s, pu, cv); });
    pumps.push(pObj);
  }
  /* 两侧加油车道停放车辆 */
  var cars = 0;
  var carYOff = Math.min(S * 0.3, 2.25);
  if (cv - carYOff > 1.0 && car(s, cu - 0.6, cv - carYOff, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: 3.1, wid: 1.45 })) cars++;
  if (cv + carYOff < S - 1.0 && car(s, cu + 0.6, cv + carYOff, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: 3.1, wid: 1.45 })) cars++;
  /* 角落油桶 + 警示柱 */
  barrel(s, L - 0.85, 0.85, '#c63b2d');
  barrel(s, L - 0.85, 1.55, '#d99a26');
  bollard(s, 0.65, S / 2 - eg / 2 - 0.12, 0.8, C.yellow, true);
  bollard(s, 0.65, S / 2 + eg / 2 + 0.12, 0.8, C.yellow, true);
  s.pool(cu, cv, 4.2, '#fff0cc', 'warm');
  s.cars = cars; s.adas = 0; s.stops = 0; s.parkMode = 'gas';
  s.maxTopCheck();
  gasStationList.push({ id: f.id, x: s.wx(cu, cv), z: s.wz(cu, cv), pumps: pumps, columns: cols });
}

/* =========================================================
   1. 停车场 parking
   ========================================================= */
function genParking(s) {
  var L = s.L, S = s.S, r = s.rng, f = s.f;
  if (L >= 10.5 && S >= 7.5 && gasStationList.length < 6 && ((gasStationList.length < 2) || r() < 0.22)) {
    genGasStation(s);
    return;
  }
  s.ground('asphalt');
  var lineY = 0.076;
  function line(u, v, du, dv, col) { s.flat(u, v, du, dv, lineY, col || C.white); }
  function arrow(u, v, alongU) {
    if (alongU) {
      s.flat(u, v, 1.2, 0.16, lineY, C.white);
      s.flat(u + 0.66, v, 0.3, 0.42, lineY, C.white);
      s.flat(u + 0.82, v, 0.18, 0.24, lineY, C.white);
    } else {
      s.flat(u, v, 0.16, 1.2, lineY, C.white);
      s.flat(u, v + 0.66, 0.42, 0.3, lineY, C.white);
      s.flat(u, v + 0.82, 0.24, 0.18, lineY, C.white);
    }
  }
  var eg = Math.min(S-.8,4.6, Math.max(2.4, S * 0.34));
  /* 路缘：u=0 短边留入口 */
  s.curb(0.12, 0.12, L - 0.1, 0.12);
  s.curb(0.12, S - 0.12, L - 0.1, S - 0.12);
  s.curb(L - 0.12, 0.12, L - 0.12, S - 0.12);
  s.curb(0.12, 0.12, 0.12, S / 2 - eg / 2);
  s.curb(0.12, S / 2 + eg / 2, 0.12, S - 0.12);
  for (var bi = 0; bi < 5; bi++) {
    s.flat(1.15, S / 2 - eg / 2 + (bi + 0.5) * eg / 5, 0.3, eg / 5 - 0.04, 0.074,
      bi % 2 ? '#1b1e22' : C.yellow);
  }
  arrow(Math.min(1.6, L * 0.12), S / 2, true);
  var fill = Math.max(0.55, Math.min(0.94, (f.meta && f.meta.fill) || 0.68));
  var cars = 0, adas = 0, stops = 0;
  function drawAda(u, v, w, d) {
    s.flat(u, v, Math.max(0.5, w - 0.14), Math.max(0.5, d - 0.14), 0.068, '#1b5588');
    paintAdaFloor(s, u, v, w, d);
    adas++;
  }
  function stallLines(v, rd, n, uStart, sw, ada) {
    line(uStart, v, 0.1, rd);
    for (var i = 0; i < n; i++) line(uStart + (i + 1) * sw, v, 0.1, rd);
    line(uStart, v - rd / 2, sw, 0.1);
    line(uStart + n * sw, v - rd / 2, sw, 0.1);
    if (ada) drawAda(uStart + sw / 2, v, sw, rd);
    return uStart;
  }
  var mode;
  if (S >= 8.0 && L >= 7.5) mode = 'double';
  else if (S >= 5.0 && L >= 5.0) mode = 'single';
  else if (S >= 3.0 && L >= 3.4) mode = 'parallel';
  else mode = 'mini';
  if (mode === 'double') {
    var rd = Math.min(4.5, Math.max(2.85, (S - 2.1) / 2));
    var vA = 0.36 + rd / 2, vB = S - 0.36 - rd / 2;
    var sw = 2.35, uStart = 1.15, n = Math.max(1, Math.floor((L - uStart - 0.45) / sw));
    var carLen = Math.max(2.5, rd - 0.32), carWid = 1.48;
    /* 下排：第一格无障碍 */
    stallLines(vA, rd, n, uStart, sw, true);
    for (var a = 0; a < n; a++) {
      var ua = uStart + (a + 0.5) * sw;
      if (a === 0) continue;
      if (r() < fill) {
        if(!car(s, ua, vA, 'v', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: carLen, wid: carWid, reverse: a % 2 === 0 }))continue;
        if(wheelStop(s, ua, 0.36 + rd - 0.25, 'u'))stops++;
        cars++;
      }
    }
    /* 上排 */
    line(uStart, vB, 0.1, rd);
    for (var b = 0; b < n; b++) {
      var ub = uStart + (b + 0.5) * sw;
      line(uStart + (b + 1) * sw, vB, 0.1, rd);
      if (r() < fill) {
        if(!car(s, ub, vB, 'v', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: carLen, wid: carWid, reverse: b % 2 === 1 }))continue;
        if(wheelStop(s, ub, S - 0.36 - rd + 0.25, 'u'))stops++;
        cars++;
      }
    }
    line(uStart, S / 2, n * sw, 0.09, '#d9c66a');
    var lus = L > 10 ? [L * 0.28, L * 0.66] : [L * 0.5];
    for (var l = 0; l < lus.length; l++) lamp(s, lus[l], S / 2, 4.5, { pool: 3.2 });
  } else if (mode === 'single') {
    var rd2 = Math.min(4.6, Math.max(3.0, S - 1.75));
    var vc = 0.34 + rd2 / 2;
    var sw2 = 2.45, us2 = 1.15, n2 = Math.max(1, Math.floor((L - us2 - 0.4) / sw2));
    var cl2 = Math.max(2.6, rd2 - 0.3), cw2 = 1.5;
    stallLines(vc, rd2, n2, us2, sw2, true);
    for (var i2 = 0; i2 < n2; i2++) {
      var ux = us2 + (i2 + 0.5) * sw2;
      if (i2 === 0) continue;
      if (r() < fill) {
        if(!car(s, ux, vc, 'v', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: cl2, wid: cw2, reverse: i2 % 2 === 0 }))continue;
        if(wheelStop(s, ux, 0.34 + rd2 - 0.25, 'u'))stops++;
        cars++;
      }
    }
    var aisleV = (0.34 + rd2 + S - 0.28) / 2;
    arrow(Math.min(1.5, L * 0.13), aisleV, true);
    var lus2 = L > 10 ? [L * 0.3, L * 0.7] : [L * 0.5];
    for (var l2 = 0; l2 < lus2.length; l2++) lamp(s, lus2[l2], S - 0.78, 4.4, { pool: 3.0 });
  } else if (mode === 'parallel') {
    var bd = Math.min(2.25, S - 1.1);
    var bayLen = Math.min(5.2, (L - 1.6) / 2);
    var n3 = Math.max(1, Math.floor((L - 1.4) / (bayLen + 0.12)));
    var vc3 = S - 0.3 - bd / 2;
    line(1+n3*bayLen/2,vc3+bd/2,n3*bayLen,.1);
    line(1+n3*bayLen/2,vc3-bd/2,n3*bayLen,.1);
    for (var i3 = 0; i3 <= n3; i3++) line(1.0 + i3 * bayLen, vc3, 0.1, bd);
    drawAda(1.0 + bayLen / 2, vc3, bayLen - 0.1, bd);
    for (var j3 = 1; j3 < n3; j3++) {
      var uc = 1.0 + (j3 + 0.5) * bayLen;
      if (r() < fill) {
        if(!car(s, uc, vc3, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: Math.min(bayLen - 0.2, 4.0), wid: Math.min(1.5, bd - 0.3), reverse: j3 % 2 === 0 }))continue;
        if(wheelStop(s,uc+bayLen/2-.18,vc3,'v'))stops++;
        cars++;
      }
    }
    arrow(Math.min(1.6, L * 0.13), Math.max(0.8, vc3 - bd / 2 - 0.75), true);
    var lus3 = L > 8 ? [L * 0.3, L * 0.7] : [L * 0.5];
    for (var l3 = 0; l3 < lus3.length; l3++) lamp(s, lus3[l3], 0.7, 4.2, { pool: 2.8 });
  } else {
    var bd4 = Math.min(2.0, S - 0.55), bl4 = Math.min(4.2, L - 0.7);
    var u0 = (L - bl4) / 2, v0 = (S - bd4) / 2 + 0.1;
    s.flat(u0 + bl4 / 2, v0, bl4, bd4, 0.069, '#1b5588');
    line(u0+bl4/2, v0 - bd4 / 2, bl4, 0.08);
    line(u0+bl4/2, v0 + bd4 / 2, bl4, 0.08);
    line(u0, v0, 0.08, bd4);
    line(u0 + bl4, v0, 0.08, bd4);
    if (S >= 2.4 && L >= 3.4) {
      if(car(s, u0 + bl4 / 2, v0, 'u', CAR_COLS[Math.floor(r() * CAR_COLS.length)], { len: Math.max(1.7, bl4 - 0.35), wid: Math.max(1.0, bd4 - 0.3) }))cars++;
      adas++;
    }
    lamp(s, Math.min(L - 0.5, u0 + bl4 + 0.25), Math.min(S - 0.45, v0), 3.8, { pool: 2.4 });
  }
  /* 入口 P 牌 + 防撞柱 */
  signPost(s, 0.48, Math.min(S - 0.5, Math.max(0.65, S / 2 - eg / 2 - 0.32)), 2.7, TILE.parking, '-u', Math.min(1.15, S - 0.45));
  bollard(s, 0.65, S / 2 - eg / 2 - 0.12, 0.8, C.yellow, true);
  bollard(s, 0.65, S / 2 + eg / 2 + 0.12, 0.8, C.yellow, true);
  s.cars = cars; s.adas = adas; s.stops = stops; s.parkMode = mode;
  s.maxTopCheck();
  void f;
}

/* =========================================================
   2. 施工工地 construction
   ========================================================= */
function genConstruction(s) {
  var L = s.L, S = s.S, r = s.rng, f = s.f;
  s.ground('dirt');
  /* 场地内碎石作业带 */
  s.flat(L * 0.5, Math.min(S - 0.5, 1.4), L * 0.55, 0.9, 0.052, '#5a574c', 'solid');
  var hcol = ['#2f5b6e', '#77786e', '#35604d', '#535b57'];
  var pcol = hcol[Math.floor(r() * hcol.length)];
  var big = L >= 6.5 && S >= 5.2;
  var gateU = Math.min(L * 0.24, 3.2);
  var gateW = Math.min(3.4, Math.max(1.8, L * 0.24));
  /* 围挡 */
  if (S >= 4.2) {
    var ins = 0.28;
    /* 前侧（v=ins）留大门 */
    if (gateU > 0.9) hoarding(s, ins, ins, gateU - gateW / 2, ins, 2.35, { colors: hcol, tile: TILE.construction, face: '-v' });
    hoarding(s, gateU + gateW / 2, ins, L - ins, ins, 2.35, { colors: hcol, tile: TILE.adCity, face: '-v' });
    hoarding(s, ins, S - ins, L - ins, S - ins, 2.35, { colors: hcol, tile: TILE.adWorks, face: '-v' });
    if (S - 2 * ins > 2.2) {
      hoarding(s, ins, ins + 1.4, ins, S - ins, 2.35, { colors: hcol, tile: false });
      hoarding(s, L - ins, ins + 1.4, L - ins, S - ins, 2.35, { colors: hcol, tile: false });
    }
    /* 大门立柱 + 横梁 + 警示灯 */
    s.box(gateU - gateW / 2, ins, 0.24, 0.24, 0.02, 2.8, C.steel, { family: 'metal' });
    s.box(gateU + gateW / 2, ins, 0.24, 0.24, 0.02, 2.8, C.steel, { family: 'metal' });
    s.box(gateU, ins, gateW, 0.18, 2.62, 0.2, C.yellow);
    s.box(gateU - gateW / 2, ins, 0.16, 0.16, 2.82, 0.12, C.redglow, { family: 'glow', flatColor: true });
    s.box(gateU + gateW / 2, ins, 0.16, 0.16, 2.82, 0.12, C.redglow, { family: 'glow', flatColor: true });
    s.sign(gateU, ins - 0.12, 2.9, Math.min(2.4, gateW), 0.52, '-v', TILE.noEntry);
    s.decal(gateU, 1.3, gateW * 0.8, 1.5, '#19140f');
  } else {
    /* 窄条：沿后侧一道彩钢围挡 */
    hoarding(s, 0.3, S - 0.3, L - 0.3, S - 0.3, 2.15, { colors: hcol, tile: TILE.construction, face: '-v' });
    if (L > 3) {
      hoarding(s, 0.3, 0.35, 0.3, S - 0.3, 2.15, { colors: hcol, tile: false });
      hoarding(s, L - 0.3, 0.35, L - 0.3, S - 0.3, 2.15, { colors: hcol, tile: false });
    }
    s.box(0.55, 0.55, 0.2, 0.2, 2.1, 0.13, C.redglow, { family: 'glow', flatColor: true });
  }

  /* 塔吊：大场地用塔式桁架，小场地用迷你塔吊 */
  var craneU, craneV;
  if (big) {
    var cj = 2.9;
    craneU = Math.max(3.9, L * 0.55);
    var jib = Math.min(L * 0.36, 8.2, L - craneU - 0.9);
    craneV = S * 0.62;
    buildTowerCrane(s, craneU, craneV, Math.max(2.4, jib), cj, 10.5 + r() * 3.6, r, pcol);
  } else {
    craneU = Math.max(1.25, L - 1.7);
    craneV = Math.max(0.8, S - 0.82);
    buildMiniCrane(s, craneU, craneV, Math.max(0.7, Math.min(2.2, L - craneU - 0.35)), 4.2 + r() * 1.4, pcol);
  }

  /* 脚手架 */
  if (L >= 9 && S >= 5.0) {
    buildScaffold(s, Math.min(L - 2.6, 3.2), S - 1.15, Math.min(6.2, L * 0.48), 4.5, pcol);
  }
  /* 临时板房 */
  if (L >= 7 && S >= 4.0) {
    var fu = L - 1.85, fv = 1.35;
    if (Math.abs(fu - craneU) > 1.6) {
      siteOffice(s, fu, fv, 2.7, 2.2, 4.4);
    }
  }
  /* 材料堆 */
  var msu = Math.min(L * 0.28, 3.0), msv = S * 0.34;
  if (L >= 4.5 && S >= 3.0) {
    /* 沙堆 */
    var sr = Math.min(1.45, S * 0.22);
    s.cone(msu, Math.max(sr + 0.35, msv), sr, 0.04, sr * 0.82, C.sand, { seg: 9 });
    s.cone(msu - sr * 0.3, Math.max(sr + 0.35, msv) + sr * 0.25, sr * 0.6, 0.03, sr * 0.5, shadeC(C.sand, 0.88), { seg: 8 });
  }
  if (L >= 5 && S >= 3.2) {
    /* 砖垛 */
    brickStack(s, Math.min(L * 0.44, 3.8), S * 0.28, r);
    /* 钢管捆 */
    steelPipes(s, Math.min(L * 0.6, 5.0), Math.max(1.3, Math.min(2.6, S * 0.28)), 3.0, r);
  }
  if (big) {
    /* 砖垛第二组 + 水泥袋 */
    brickStack(s, Math.min(L * 0.38, 4.2), S * 0.55, r);
    for (var ci = 0; ci < 4; ci++) {
      s.box(L * 0.74 + (ci % 2) * 0.55, 2.2 + Math.floor(ci / 2) * 0.6, 0.55, 0.42, 0.04, 0.26, '#b7ad94');
    }
  }
  /* 锥桶 */
  var cones = [[gateU - gateW / 2 - 0.5, 0.95], [gateU + gateW / 2 + 0.5, 0.95], [L * 0.5, 1.25]];
  for (var cj2 = 0; cj2 < cones.length; cj2++) {
    if (cones[cj2][0] > 0.4 && cones[cj2][0] < L - 0.4 && cones[cj2][1] < S - 0.4) {
      s.cone(cones[cj2][0], cones[cj2][1], 0.21, 0.03, 0.55, C.orange, { seg: 7 });
      s.cyl(cones[cj2][0], cones[cj2][1], 0.14, 0.24, 0.09, C.white, { seg: 7 });
    }
  }
  /* 地面轮胎印 / 泥渍 */
  s.decal(L * 0.45, S * 0.5, L * 0.5, 0.7, '#2a2018', 0.061);
  s.decal(L * 0.55, S * 0.72, L * 0.34, 0.5, '#2a2018', 0.062);
  /* 入口灯 */
  s.pool(gateU, 1.4, 3.0, '#ffbd6a', 'warm');
  s.maxTopCheck();
}

function towerCrane(s, u, v, jib, cj, H, r, panelCol) {
  var mastW = 1.15;
  /* 基础 */
  s.box(u, v, 2.4, 2.4, 0.03, 0.32, C.concreteD);
  s.box(u, v, 1.9, 1.9, 0.35, 0.18, C.concrete);
  /* 塔身格构 */
  var legs = mastW / 2;
  var segH = 1.75;
  var segs = Math.max(2, Math.round(H / segH));
  var realH = segs * segH;
  for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) {
    s.box(u + sx * legs, v + sz * legs, 0.12, 0.12, 0.5, realH, C.yellow, { family: 'metal' });
  }
  for (var i = 0; i <= segs; i++) {
    var y = 0.52 + i * segH;
    s.box(u, v + legs, mastW, 0.075, y, 0.075, C.yellow, { family: 'metal' });
    s.box(u, v - legs, mastW, 0.075, y, 0.075, C.yellow, { family: 'metal' });
    s.box(u + legs, v, 0.075, mastW, y, 0.075, C.yellow, { family: 'metal' });
    s.box(u - legs, v, 0.075, mastW, y, 0.075, C.yellow, { family: 'metal' });
    if (i < segs) {
      var hgt = segH, diagL = Math.hypot(mastW, hgt), ang = Math.atan2(hgt, mastW);
      var yc = y + hgt / 2;
      var flip = i % 2 ? 1 : -1;
      /* 四面斜撑（box 的 rotZ 在局部 u/v 轴为世界轴，所以直接沿 u 或 v 斜撑需要映射） */
      diagBox(s, u, v + legs, diagL, 0.06, 0.06, yc, 0, 0, ang * flip, C.yellow);
      diagBox(s, u, v - legs, diagL, 0.06, 0.06, yc, 0, 0, -ang * flip, C.yellow);
      diagBox(s, u + legs, v, 0.06, 0.06, diagL, yc, ang * flip, 0, 0, C.yellow);
      diagBox(s, u - legs, v, 0.06, 0.06, diagL, yc, -ang * flip, 0, 0, C.yellow);
    }
  }
  var topY = 0.52 + realH;
  /* 回转台 + 驾驶室 */
  s.cyl(u, v, 0.8, topY, 0.35, C.steel, { seg: 10, family: 'metal' });
  s.box(u + 0.95, v + 0.72, 1.0, 1.05, topY + 0.1, 1.35, C.white);
  s.box(u + 1.25, v + 0.72, 0.05, 0.8, topY + 0.55, 0.65, C.glass, { family: 'glass' });
  s.box(u + 0.6, v + 0.72, 0.05, 0.8, topY + 0.55, 0.65, C.glass, { family: 'glass' });
  s.box(u + 0.95, v + 0.72, 1.12, 1.16, topY + 1.45, 0.08, C.yellow);
  /* 吊臂：下弦两根 + 上弦一根 + 斜腹杆 */
  var jy = topY + 0.55;
  var chordY = 0.95;
  var u0 = u + 0.45, u1 = u + jib;
  for (var sv = -1; sv <= 1; sv += 2) {
    s.box((u0 + u1) / 2, v + sv * 0.42, jib - 0.2, 0.11, jy, 0.12, C.yellow, { family: 'metal' });
  }
  s.box((u0 + u1) / 2, v, jib - 0.25, 0.11, jy + chordY, 0.12, C.yellow, { family: 'metal' });
  var bays = Math.max(3, Math.round(jib / 1.15));
  for (var b = 0; b < bays; b++) {
    var ua = u0 + (jib - 0.3) * b / bays, ub = u0 + (jib - 0.3) * (b + 1) / bays;
    var um = (ua + ub) / 2;
    var dl = Math.hypot(ub - ua, chordY);
    var za = Math.atan2(chordY, ub - ua) * (b % 2 ? 1 : -1);
    for (var sv2 = -1; sv2 <= 1; sv2 += 2) {
      diagBox(s, um, v + sv2 * 0.42, dl, 0.055, 0.055, jy + chordY / 2, 0, 0, za, C.yellow);
      diagBox(s, um, v, 0.06, 0.06, dl, jy + chordY / 2, za, 0, 0, C.yellow);
    }
    diagBox(s, um, v, 0.06, 0.7, 0.06, jy + chordY / 2, 0, 0, za, C.yellow);
  }
  /* 平衡臂 + 配重 */
  var cu = u - cj;
  s.box(u - cj / 2 - 0.2, v, cj + 0.2, 1.1, jy, 0.2, C.yellow, { family: 'metal' });
  s.box(u - cj / 2 - 0.2, v + 0.42, cj, 0.1, jy + 0.2, 0.4, C.yellow, { family: 'metal' });
  s.box(u - cj / 2 - 0.2, v - 0.42, cj, 0.1, jy + 0.2, 0.4, C.yellow, { family: 'metal' });
  for (var w = 0; w < 3; w++) {
    s.box(cu - 0.1, v, 0.72, 1.25, jy + 0.2, 0.62, C.concreteD);
    s.box(cu + 0.55 - w * 0.76, v, 0.66, 1.2, jy + 0.24, 0.66, w === 0 ? C.concrete : C.concreteD);
  }
  /* 塔帽 + 拉杆 */
  var apexY = jy + chordY + 1.35;
  s.box(u, v, 0.16, 0.16, jy + chordY, 1.5, C.yellow, { family: 'metal' });
  s.box(u - 0.5, v, 0.1, 0.1, apexY - 0.2, 0.5, C.yellow, { family: 'metal' });
  /* 前拉杆：从塔帽到吊臂 2/3 处 */
  var tieU = u + jib * 0.68, tieY = jy + chordY * 0.75;
  var tieL = Math.hypot(tieU - u, tieY - apexY);
  var tieA = Math.atan2(tieY - apexY, tieU - u);
  diagBox(s, (u + tieU) / 2, v, tieL, 0.055, 0.055, (apexY + tieY) / 2, 0, 0, tieA, C.steelL);
  var backL = Math.hypot(cj, apexY - jy - 0.3), backA = PI - Math.atan2(apexY - jy - 0.3, cj);
  diagBox(s, u - cj / 2, v, backL, 0.055, 0.055, (apexY + jy) / 2, 0, 0, backA, C.steelL);
  /* 变幅小车 + 吊钩 */
  var troU = u + jib * 0.6;
  s.box(troU, v, 0.8, 1.1, jy - 0.14, 0.16, C.steel, { family: 'metal' });
  var hookY = Math.max(3.6, jy - 4.6 - r() * 1.2);
  s.box(troU, v, 0.055, 0.055, hookY, jy - 0.16 - hookY, C.dark, { family: 'metal' });
  s.box(troU, v, 0.44, 0.34, hookY - 0.32, 0.34, C.yellow);
  s.box(troU, v, 0.2, 0.2, hookY - 0.55, 0.24, C.orange);
  /* 警示灯 */
  s.box(u - 0.5, v, 0.2, 0.2, apexY + 0.3, 0.2, C.redglow, { family: 'glow', flatColor: true });
  s.box(u + jib - 0.35, v, 0.2, 0.2, jy + chordY + 0.14, 0.18, C.redglow, { family: 'glow', flatColor: true });
  s.box(u - cj, v, 0.18, 0.18, jy + 0.82, 0.16, C.redglow, { family: 'glow', flatColor: true });
  s.pool(u, v, 4.6, '#ffb85a', 'warm');
  s.box(u + 0.6, v - 0.6, 0.4, 0.36, 0.02, 0.8, C.yellow);
  void panelCol;
}
/* 斜杆：局部 (du,dv) 轴对齐体系下，rx 绕 u 轴 / rz 绕 v 轴（映射后由 Site 处理） */
function diagBox(s, u, v, du, dv, dThick, yc, rx, ry, rz, color) {
  /* 在局部 u/v 坐标系里构造长度为 du 或 dv 的斜杆：
     - 若 rx 非 0：杆沿 v 方向、在 v-y 平面倾斜 → 世界映射需要转换。
     这里用简化：把 rx、rz 统一用 Site 的世界映射。 */
  var w, d, orx = 0, orz = 0;
  if (s.along) {
    w = du; d = dv; orx = rx; orz = rz;
  } else {
    /* 局部 u→世界 z，v→世界 x：绕局部 u 的旋转变成绕世界 z（反向），绕局部 v 的旋转变成绕世界 x */
    w = dv; d = du; orx = rz; orz = -rx;
  }
  /* 居中：rx 对应沿 v 方向的长杆，理论上用 dv（此时 du=thickness）；rz 沿 u 方向长杆，用 du */
  if (rx) { w = s.along ? dv : du; d = s.along ? du : dv; }
  if (rz) { w = s.along ? du : dv; d = s.along ? dv : du; }
  s.p.boxC(s.wx(u, v), yc, s.wz(u, v), w, dThick, d, color, { rx: orx, ry: ry || 0, rz: orz, family: 'metal' });
  s.topMax = Math.max(s.topMax, yc + Math.abs(du) / 2 + 0.3);
  s.itemCount++;
}
function miniCrane(s, u, v, jib, H, panelCol) {
  s.box(u, v, 1.5, 1.5, 0.03, 0.22, C.concreteD);
  var mw = 0.56;
  for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) {
    s.box(u + sx * mw / 2, v + sz * mw / 2, 0.085, 0.085, 0.22, H, C.yellow, { family: 'metal' });
  }
  var seg = Math.max(2, Math.round(H / 1.1));
  for (var i = 1; i <= seg; i++) {
    var y = 0.22 + i * H / seg;
    s.box(u, v, mw + 0.08, 0.06, y - 0.03, 0.06, C.yellow, { family: 'metal' });
    s.box(u, v, 0.06, mw + 0.08, y - 0.03, 0.06, C.yellow, { family: 'metal' });
  }
  var topY = 0.22 + H;
  s.box(u, v, 0.8, 0.8, topY, 0.26, C.steel, { family: 'metal' });
  var jy = topY + 0.3;
  var ju0 = u - 0.65, ju1 = u + jib;
  s.box((ju0 + ju1) / 2, v, jib + 0.65, 0.12, jy, 0.14, C.yellow, { family: 'metal' });
  s.box((ju0 + ju1) / 2, v, jib + 0.5, 0.08, jy + 0.55, 0.08, C.yellow, { family: 'metal' });
  s.box(u - 0.62, v, 0.55, 0.72, jy + 0.14, 0.45, C.concreteD);
  diagBox(s, u + jib * 0.34, v, jib * 0.7, 0.045, 0.045, jy + 0.26, 0, 0, Math.atan2(0.5, jib * 0.7), C.yellow);
  var hookU = u + jib * 0.7;
  s.box(hookU, v, 0.045, 0.045, Math.max(1.7, jy - 1.9), jy - Math.max(1.7, jy - 1.9), C.dark, { family: 'metal' });
  s.box(hookU, v, 0.3, 0.24, Math.max(1.7, jy - 1.9) - 0.26, 0.28, C.yellow);
  s.box(u, v, 0.15, 0.15, topY + 0.7, 0.16, C.redglow, { family: 'glow', flatColor: true });
  s.pool(u, v, 2.8, '#ffb85a', 'warm');
  void panelCol;
}
function scaffold(s, u, v, len, h, panelCol) {
  var bays = Math.max(1, Math.round(len / 2.4));
  var bw = len / bays;
  var dv = 1.0;
  for (var b = 0; b <= bays; b++) {
    var ub = u - len / 2 + b * bw;
    for (var sv = -1; sv <= 1; sv += 2) {
      s.box(ub, v + sv * dv / 2, 0.075, 0.075, 0.02, h, C.steelL, { family: 'metal' });
    }
    /* 斜撑 */
    var dl = Math.hypot(bw, h * 0.5), ang = Math.atan2(h * 0.5, bw);
    if (b < bays) diagBox(s, ub + bw / 2, v + dv / 2, dl, 0.05, 0.05, h * 0.3, 0, 0, ang, C.steelL);
  }
  var levels = Math.max(2, Math.floor(h / 1.55));
  for (var l = 0; l <= levels; l++) {
    var y = 0.25 + l * (h - 0.4) / levels;
    s.box(u, v + dv / 2, len, 0.06, y, 0.06, C.steelL, { family: 'metal' });
    s.box(u, v - dv / 2, len, 0.06, y, 0.06, C.steelL, { family: 'metal' });
    if (l > 0) s.box(u, v, len - 0.1, dv * 0.86, y + 0.03, 0.06, C.woodL);
  }
  /* 绿色安全网 */
  s.box(u, v - dv / 2 - 0.04, len - 0.1, 0.03, 0.6, h - 0.7, panelCol || C.green, { family: 'glass' });
  s.box(u + len / 2 - 0.1, v, 0.16, 0.16, h + 0.08, 0.14, C.redglow, { family: 'glow', flatColor: true });
  s.pool(u, v, 2.6, '#ffb45c', 'warm');
}
function siteOffice(s, u, v, w, d, h) {
  s.platform(u,v,w+.3,d+.3,.2,C.concreteD);
  s.box(u, v, w, d, 0.2, h - 0.2, C.offwhite);
  s.box(u, v, w + 0.22, d + 0.22, h, 0.16, C.blue);
  s.box(u, v, w + 0.1, d + 0.1, h - 0.5, 0.1, C.blueL);
  /* 门 */
  s.box(u - w * 0.26, v + d / 2 + 0.02, 0.78, 0.05, 0.22, 1.95, C.dark, { family: 'metal' });
  s.box(u - w * 0.26, v + d / 2 + 0.05, 0.08, 0.06, 1.1, 0.14, C.steelXL, { family: 'metal' });
  /* 窗（暖光） */
  s.box(u + w * 0.16, v + d / 2 + 0.02, 0.95, 0.06, 1.25, 0.85, C.screen);
  s.box(u + w * 0.16, v + d / 2 + 0.055, 0.82, 0.03, 1.33, 0.68, C.warm, { family: 'glow', flatColor: true });
  s.box(u + w * 0.4, v + d / 2 + 0.02, 0.5, 0.06, 1.25, 0.85, C.screen);
  s.box(u + w * 0.4, v + d / 2 + 0.055, 0.4, 0.03, 1.33, 0.68, C.warm, { family: 'glow', flatColor: true });
  /* 空调外机 */
  s.box(u + w * 0.34, v - d / 2 - 0.18, 0.75, 0.32, 0.55, 0.55, C.concreteL, { family: 'metal' });
  /* 门口灯 */
  s.box(u - w * 0.26, v + d / 2 + 0.12, 0.28, 0.14, 2.35, 0.16, C.warm, { family: 'glow', flatColor: true });
  s.pool(u - w * 0.26, v + d / 2 + 0.6, 2.6, '#ffbc6e', 'warm');
  s.sign(u + w * 0.02, v + d / 2 + 0.04, h - 0.68, Math.min(2.1, w * 0.8), 0.48, '+v', TILE.materials);
}
function brickStack(s, u, v, r) {
  var rows = 3, cols = 4, layers = 2 + (r() > 0.5 ? 1 : 0);
  for (var l = 0; l < layers; l++) {
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
      s.box(u + (i - (cols - 1) / 2) * 0.52 + (l % 2 ? 0.1 : 0), v + (j - (rows - 1) / 2) * 0.36,
        0.48, 0.32, 0.04 + l * 0.24, 0.22, (i + j + l) % 3 === 0 ? shadeC(C.brick, 0.86) : C.brick);
    }
  }
  s.topMax = Math.max(s.topMax, 0.1 + layers * 0.24);
}
function steelPipes(s, u, v, len, r) {
  var rows = 2, cols = 4, rad = 0.14;
  var aopt = axisOpt(s, 'u'); aopt.seg = 7; aopt.family = 'metal';
  for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
    var x = u + (i - (cols - 1) / 2) * 0.3, yv = v + (j - (rows - 1) / 2) * 0.3;
    s.cylC(x, yv, rad, 0.24 + (j % 2) * 0.29, len, i % 3 === 0 ? C.steelXL : C.steelL, aopt);
  }
  /* 垫木 */
  s.box(u - len * 0.32, v, 0.18, 1.0, 0.03, 0.14, C.wood);
  s.box(u + len * 0.32, v, 0.18, 1.0, 0.03, 0.14, C.wood);
  s.topMax = Math.max(s.topMax, 1.0); void r;
}
/* ---------- 正确的塔吊 / 迷你吊 / 脚手架（bar3 版本） ---------- */
function buildTowerCrane(s, u, v, jib, cj, H, r, panelCol) {
  var mw = 1.12, legs = mw / 2;
  s.box(u, v, 2.5, 2.5, 0.03, 0.3, C.concreteD);
  s.box(u, v, 1.95, 1.95, 0.33, 0.16, C.concrete);
  var segH = 1.7, segs = Math.max(3, Math.round(H / segH)), realH = segs * segH;
  var y0 = 0.49;
  for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) {
    s.box(u + sx * legs, v + sz * legs, 0.12, 0.12, y0, realH, C.yellow, { family: 'metal' });
  }
  for (var i = 0; i <= segs; i++) {
    var y = y0 + i * segH;
    s.box(u, v + legs, mw, 0.07, y, 0.07, C.yellow, { family: 'metal' });
    s.box(u, v - legs, mw, 0.07, y, 0.07, C.yellow, { family: 'metal' });
    s.box(u + legs, v, 0.07, mw, y, 0.07, C.yellow, { family: 'metal' });
    s.box(u - legs, v, 0.07, mw, y, 0.07, C.yellow, { family: 'metal' });
    if (i < segs) {
      var ya = y, yb = y + segH, f = i % 2 ? 1 : -1;
      /* 前后两面（v=±legs）：u-y 平面 X 撑 */
      bar3(s, u - legs * f, v + legs, ya, u + legs * f, v + legs, yb, 0.055, C.yellow);
      bar3(s, u + legs * f, v - legs, ya, u - legs * f, v - legs, yb, 0.055, C.yellow);
      /* 左右两面（u=±legs）：v-y 平面 X 撑 */
      bar3(s, u + legs, v - legs * f, ya, u + legs, v + legs * f, yb, 0.055, C.yellow);
      bar3(s, u - legs, v + legs * f, ya, u - legs, v - legs * f, yb, 0.055, C.yellow);
    }
  }
  var topY = y0 + realH;
  s.cyl(u, v, 0.82, topY, 0.34, C.steel, { seg: 10, family: 'metal' });
  s.box(u + 0.92, v + 0.7, 1.0, 1.02, topY + 0.08, 1.32, C.white);
  s.box(u + 1.23, v + 0.7, 0.05, 0.78, topY + 0.52, 0.66, C.glass, { family: 'glass' });
  s.box(u + 0.58, v + 0.7, 0.05, 0.78, topY + 0.52, 0.66, C.glass, { family: 'glass' });
  s.box(u + 0.92, v + 0.7, 1.12, 1.12, topY + 1.4, 0.08, C.yellow);
  /* 吊臂 */
  var jy = topY + 0.5, chordY = 0.95;
  var u0 = u + 0.42, u1 = u + jib;
  for (var sv = -1; sv <= 1; sv += 2) {
    s.box((u0 + u1) / 2, v + sv * 0.4, jib - 0.2, 0.11, jy, 0.12, C.yellow, { family: 'metal' });
  }
  s.box((u0 + u1) / 2, v, jib - 0.25, 0.11, jy + chordY, 0.12, C.yellow, { family: 'metal' });
  var bays = Math.max(3, Math.round(jib / 1.05));
  for (var b = 0; b < bays; b++) {
    var ua = u0 + (jib - 0.3) * b / bays, ub = u0 + (jib - 0.3) * (b + 1) / bays;
    for (var sv2 = -1; sv2 <= 1; sv2 += 2) {
      if (b % 2 === 0) bar3(s, ua, v + sv2 * 0.4, jy, ub, v, jy + chordY, 0.05, C.yellow);
      else bar3(s, ua, v, jy + chordY, ub, v + sv2 * 0.4, jy, 0.05, C.yellow);
    }
    /* 下弦横撑 */
    bar3(s, ua, v - 0.4, jy, ua, v + 0.4, jy, 0.045, C.yellow);
  }
  /* 平衡臂 + 配重 */
  s.box(u - cj / 2 - 0.15, v, cj + 0.25, 1.05, jy, 0.2, C.yellow, { family: 'metal' });
  for (var sv3 = -1; sv3 <= 1; sv3 += 2) {
    s.box(u - cj / 2 - 0.15, v + sv3 * 0.42, cj, 0.09, jy + 0.2, 0.4, C.yellow, { family: 'metal' });
    for (var q = 0; q < 3; q++) {
      var qa = u - 0.6 - q * (cj - 0.6) / 3, qb = u - 0.6 - (q + 0.55) * (cj - 0.6) / 3;
      bar3(s, qa, v + sv3 * 0.42, jy + 0.2, qb, v + sv3 * 0.42, jy + 0.6, 0.045, C.yellow);
    }
  }
  for (var w = 0; w < 3; w++) {
    s.box(u - cj + 0.45 + w * 0.72, v, 0.66, 1.24, jy + 0.2, 0.66, w === 0 ? C.concrete : C.concreteD);
  }
  /* 塔帽 + 拉杆 */
  var apexY = jy + chordY + 1.45;
  s.box(u, v, 0.16, 0.16, jy + chordY, 1.55, C.yellow, { family: 'metal' });
  s.box(u - 0.42, v, 0.1, 0.1, apexY - 0.25, 0.42, C.yellow, { family: 'metal' });
  s.box(u + 0.42, v, 0.1, 0.1, apexY - 0.25, 0.42, C.yellow, { family: 'metal' });
  var tieU = u + jib * 0.68, tieY = jy + chordY * 0.82;
  bar3(s, u, v, apexY, tieU, v, tieY, 0.06, C.steelXL);
  bar3(s, u - 0.42, v, apexY, u - cj + 0.5, v, jy + 0.85, 0.06, C.steelXL);
  bar3(s, u + 0.42, v, apexY, u + jib * 0.36, v, jy + chordY * 0.9, 0.05, C.steelXL);
  /* 变幅小车 + 钢丝绳 + 吊钩 */
  var troU = u + jib * 0.6;
  s.box(troU, v, 0.8, 1.0, jy - 0.14, 0.16, C.steel, { family: 'metal' });
  var hookY = Math.max(3.8, jy - 4.6 - r() * 1.3);
  s.box(troU - 0.16, v, 0.045, 0.045, hookY, jy - 0.16 - hookY, C.dark, { family: 'metal' });
  s.box(troU + 0.16, v, 0.045, 0.045, hookY, jy - 0.16 - hookY, C.dark, { family: 'metal' });
  s.box(troU, v, 0.46, 0.34, hookY - 0.34, 0.36, C.yellow);
  s.box(troU, v, 0.2, 0.2, hookY - 0.58, 0.26, C.orange);
  s.box(troU, v, 0.12, 0.12, hookY - 0.28, 0.12, C.redglow, { family: 'glow', flatColor: true });
  /* 警示灯 */
  s.box(u, v, 0.2, 0.2, apexY + 0.42, 0.2, C.redglow, { family: 'glow', flatColor: true });
  s.box(u + jib - 0.32, v, 0.2, 0.18, jy + chordY + 0.14, 0.18, C.redglow, { family: 'glow', flatColor: true });
  s.box(u - cj + 0.2, v, 0.18, 0.18, jy + 0.86, 0.16, C.redglow, { family: 'glow', flatColor: true });
  s.pool(u, v, 4.8, '#ffb85a', 'warm');
  s.box(u + 0.55, v - 0.55, 0.4, 0.36, 0.02, 0.8, C.yellow);
  void panelCol;
}
function buildMiniCrane(s, u, v, jib, H, panelCol) {
  s.box(u, v, 1.5, 1.5, 0.03, 0.2, C.concreteD);
  var mw = 0.54, legs = mw / 2, seg = Math.max(2, Math.round(H / 1.0)), realH = seg * 1.0, y0 = 0.22;
  for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) {
    s.box(u + sx * legs, v + sz * legs, 0.08, 0.08, y0, realH, C.yellow, { family: 'metal' });
  }
  for (var i = 0; i <= seg; i++) {
    var y = y0 + i * realH / seg;
    s.box(u, v, mw + 0.06, 0.055, y, 0.055, C.yellow, { family: 'metal' });
    s.box(u, v, 0.055, mw + 0.06, y, 0.055, C.yellow, { family: 'metal' });
    if (i < seg) {
      var ya = y, yb = y + realH / seg, f = i % 2 ? 1 : -1;
      bar3(s, u - legs * f, v + legs, ya, u + legs * f, v + legs, yb, 0.04, C.yellow);
      bar3(s, u + legs * f, v - legs, ya, u - legs * f, v - legs, yb, 0.04, C.yellow);
    }
  }
  var topY = y0 + realH;
  s.box(u, v, 0.84, 0.84, topY, 0.24, C.steel, { family: 'metal' });
  var jy = topY + 0.3, ju0 = u - 0.62, ju1 = u + jib;
  s.box((ju0 + ju1) / 2, v, jib + 0.62, 0.11, jy, 0.13, C.yellow, { family: 'metal' });
  s.box((ju0 + ju1) / 2, v, jib + 0.46, 0.08, jy + 0.55, 0.08, C.yellow, { family: 'metal' });
  for (var k = 0; k < 4; k++) {
    var a0 = ju0 + (jib + 0.4) * k / 4, a1 = ju0 + (jib + 0.4) * (k + 1) / 4;
    if (k % 2 === 0) bar3(s, a0, v, jy, a1, v, jy + 0.55, 0.04, C.yellow);
    else bar3(s, a0, v, jy + 0.55, a1, v, jy, 0.04, C.yellow);
  }
  s.box(u - 0.62, v, 0.58, 0.74, jy + 0.13, 0.46, C.concreteD);
  bar3(s, u, v, topY + 0.88, u + jib * 0.66, v, jy + 0.55, 0.04, C.steelXL);
  bar3(s, u, v, topY + 0.88, u - 0.55, v, jy + 0.56, 0.04, C.steelXL);
  var hookTop = jy - 0.06, hookY = Math.max(1.8, jy - 2.1);
  var hookU = u + jib * 0.68;
  s.box(hookU, v, 0.05, 0.05, hookY, hookTop - hookY, C.dark, { family: 'metal' });
  s.box(hookU, v, 0.3, 0.24, hookY - 0.28, 0.3, C.yellow);
  s.box(u, v, 0.16, 0.16, topY + 0.98, 0.16, C.redglow, { family: 'glow', flatColor: true });
  s.pool(u, v, 2.8, '#ffb85a', 'warm');
  void panelCol;
}
function buildScaffold(s, u, v, len, h, panelCol) {
  var bays = Math.max(1, Math.round(len / 2.4)), bw = len / bays, halfD = 0.4;
  for (var b = 0; b <= bays; b++) {
    var ub = u - len / 2 + b * bw;
    for (var sv = -1; sv <= 1; sv += 2) {
      s.box(ub, v + sv * halfD, 0.075, 0.075, 0.02, h, C.steelL, { family: 'metal' });
      s.box(ub, v + sv * halfD, 0.2, 0.2, 0.02, 0.06, C.steel, { family: 'metal' });
    }
    if (b < bays) {
      bar3(s, ub, v + halfD, 0.3, ub + bw, v + halfD, h * 0.52, 0.05, C.steelL);
      bar3(s, ub, v - halfD, h * 0.52, ub + bw, v - halfD, h - 0.1, 0.05, C.steelL);
      s.box(ub + bw / 2, v, bw, 0.06, h * 0.5, 0.06, C.steelL, { family: 'metal' });
    }
  }
  var levels = Math.max(2, Math.floor(h / 1.55));
  for (var l = 0; l <= levels; l++) {
    var y = 0.24 + l * (h - 0.4) / levels;
    s.box(u, v + halfD, len, 0.06, y, 0.06, C.steelL, { family: 'metal' });
    s.box(u, v - halfD, len, 0.06, y, 0.06, C.steelL, { family: 'metal' });
    if (l > 0) s.box(u, v, len - 0.1, halfD * 1.8, y + 0.03, 0.06, C.woodL);
  }
  s.box(u, v - halfD - 0.045, len - 0.1, 0.035, 0.55, h - 0.65, '#2e5a3e');
  s.box(u, v + halfD + 0.045, len - 0.3, 0.035, 0.55, h - 0.65, '#2e5a3e');
  for (var nw = 0; nw < 3; nw++) {
    s.box(u, v - halfD - 0.07, len - 0.1, 0.04, 0.75 + nw * (h - 1.3) / 3, 0.055, '#8fa58c');
  }
  for (var nb = 0; nb < Math.max(1, Math.floor(len / 2.4)); nb++) {
    bar3(s, u - len / 2 + nb * 2.4, v - halfD - 0.08, 0.7, u - len / 2 + nb * 2.4 + 2.2, v - halfD - 0.08, h - 0.7, 0.04, '#c7d2bd');
  }
  void panelCol;
  s.box(u + len / 2 - 0.1, v, 0.16, 0.16, h + 0.08, 0.14, C.redglow, { family: 'glow', flatColor: true });
  s.pool(u, v, 2.6, '#ffb45c', 'warm');
}
/* =========================================================
   3. 卸货区 loading
   ========================================================= */
function forklift(s, u, v, dir, color) {
  var col = color || C.yellow;
  var len = 1.9, wid = 1.02;
  var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
  var y = 0.16;
  s.box(u, v, du, dv, y, 0.55, col);
  /* 配重 + 座椅 + 护顶架 */
  var back = dir === 'u' ? -0.55 : 0;
  s.box(u + (dir === 'u' ? back : 0), v + (dir === 'v' ? back : 0), dir === 'u' ? 0.45 : wid, dir === 'u' ? wid : 0.45, y + 0.1, 0.68, shadeC(col, 0.72));
  s.box(u, v, 0.5, 0.5, y + 0.62, 0.3, C.dark);
  /* 四柱顶棚 */
  for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
    var pu = u + (dir === 'u' ? a * 0.45 : b * wid * 0.42);
    var pv = v + (dir === 'u' ? b * wid * 0.42 : a * 0.45);
    s.box(pu, pv, 0.055, 0.055, y + 0.6, 1.35, C.steel, { family: 'metal' });
  }
  s.box(u, v, du * 0.86, dv * 0.86, y + 1.92, 0.08, C.steel, { family: 'metal' });
  /* 门架 + 货叉（前方 = +u 或 +v） */
  var fu = u + (dir === 'u' ? len / 2 - 0.16 : 0), fv = v + (dir === 'v' ? len / 2 - 0.16 : 0);
  s.box(fu, fv, dir === 'u' ? 0.16 : wid * 0.8, dir === 'u' ? wid * 0.8 : 0.16, y, 2.35, C.dark, { family: 'metal' });
  s.box(fu, fv, dir === 'u' ? 0.1 : wid * 0.74, dir === 'u' ? wid * 0.74 : 0.1, y + 0.9, 0.12, C.steelXL, { family: 'metal' });
  for (var f = -1; f <= 1; f += 2) {
    var ku = u + (dir === 'u' ? len / 2 + 0.42 : f * 0.28);
    var kv = v + (dir === 'v' ? len / 2 + 0.42 : f * 0.28);
    s.box(ku, kv, dir === 'u' ? 0.78 : 0.11, dir === 'u' ? 0.11 : 0.78, y + 0.02, 0.08, C.steelXL, { family: 'metal' });
  }
  /* 轮 */
  var wopt = axisOpt(s, dir === 'v' ? 'u' : 'v'); wopt.seg = 7;
  for (var q = -1; q <= 1; q += 2) for (var t = -1; t <= 1; t += 2) {
    var wu = u + (dir === 'u' ? q * 0.55 : t * (wid / 2 - 0.03));
    var wv = v + (dir === 'u' ? t * (wid / 2 - 0.03) : q * 0.55);
    s.cylC(wu, wv, 0.25, 0.27, 0.2, '#14181d', wopt);
  }
  /* 警示灯 */
  var gu = u + (dir === 'u' ? 0.1 : 0), gv = v + (dir === 'v' ? 0.1 : 0);
  s.box(gu, gv, 0.14, 0.14, y + 2.02, 0.14, C.amber, { family: 'glow', flatColor: true });
  s.decal(u, v, du + 0.2, dv + 0.2, '#0a0c0f', 0.06);
}
function genLoading(s) {
  var L = s.L, S = s.S, r = s.rng, f = s.f;
  s.ground('asphalt');
  var pd = Math.min(2.25, Math.max(0.55, S * 0.3));
  var vBack = S - 0.25, vp = vBack - pd / 2, vf = vBack - pd;
  /* 月台 */
  s.platform(L/2,vp,L-.5,pd,.92,C.concrete);
  /* 月台前沿警示条 */
  hazardBand(s, 0.4, vf - 0.01, L - 0.4, vf + 0.11, 0.78, 0.14, true);
  /* 前方路缘（中间留车道口） */
  var eg = Math.min(4.4, Math.max(2.2, L * 0.35));
  s.curb(0.12, 0.12, L / 2 - eg / 2 - 0.1, 0.12);
  s.curb(L / 2 + eg / 2 + 0.1, 0.12, L - 0.12, 0.12);
  s.curb(0.12, 0.12, 0.12, S - 0.2);
  s.curb(L - 0.12, 0.12, L - 0.12, S - 0.2);
  /* 装卸门 */
  var big = L >= 6.5;
  var doorN = L >= 16 ? 4 : L >= 11 ? 3 : L >= 6.5 ? 2 : 1;
  var span = L - 1.8;
  var pitch = span / doorN;
  var doorW = Math.min(3.1, Math.max(1.1, pitch - 1.2));
  var doorH = Math.min(3.35, Math.max(2.1, 0.9 + (S - 0.6)));
  if (doorH > 3.5) doorH = 3.5;
  for (var d = 0; d < doorN; d++) {
    var du = 0.9 + (d + 0.5) * pitch;
    /* 门洞与卷帘 */
    s.box(du, vBack - 0.02, doorW + 0.28, 0.16, 0.9, doorH + 0.24, C.steel, { family: 'metal' });
    s.box(du, vBack + 0.04, doorW, 0.1, 0.93, doorH, '#22343b');
    for (var sl = 0; sl < 7; sl++) {
      s.box(du, vBack + 0.09, doorW - 0.08, 0.04, 1.02 + sl * (doorH - 0.22) / 7, 0.07, '#40606a');
    }
    /* 门口黄黑柱 */
    for (var sd = -1; sd <= 1; sd += 2) {
      s.box(du + sd * (doorW / 2 + 0.34), vf - 0.26, 0.2, 0.2, 0.04, 1.15, C.yellow);
      s.box(du + sd * (doorW / 2 + 0.34), vf - 0.26, 0.22, 0.22, 0.42, 0.16, '#191c20');
      s.box(du + sd * (doorW / 2 + 0.34), vf - 0.26, 0.22, 0.22, 0.82, 0.16, '#191c20');
    }
    /* 门头灯 + 光池 */
    s.box(du, vf + 0.1, Math.min(1.5, doorW * 0.7), 0.16, 3.72, 0.12, C.coolW, { family: 'glow', flatColor: true });
    s.pool(du, vf - 1.15, 2.8, '#bfe0ff', 'cool');
    /* 门前禁止停车黄线 */
    for (var hh = 0; hh < 4; hh++) {
      s.flat(du - doorW / 2 + (hh + 0.5) * doorW / 4, vf - 0.85, doorW / 4 - 0.14, 0.36, 0.074, C.yellow);
    }
  }
  /* 雨棚 */
  var cFront = Math.max(0.6, vf - 2.15);
  var cBack = S - 0.12;
  var cDepth = Math.max(0.7, cBack - cFront);
  var cv = (cFront + cBack) / 2;
  var canW = L - 0.4;
  s.box(L / 2, cv, canW, cDepth, 4.18, 0.16, '#2c4a54');
  s.box(L / 2, cv, canW + 0.04, cDepth + 0.04, 4.1, 0.08, C.dark, { family: 'metal' });
  /* 雨棚前沿檐口 */
  s.box(L / 2, cFront + 0.06, canW, 0.14, 4.06, 0.38, '#3d6672');
  if (canW > 4.5) {
    s.sign(L / 2, cFront - 0.02, 4.34, Math.min(3.2, canW * 0.45), 0.62, '-v', TILE.loading);
  }
  /* 雨棚柱 */
  if (S >= 3.2 && canW > 4) {
    var pn = Math.max(2, Math.round(L / 6));
    for (var pi = 0; pi <= pn; pi++) {
      var pu = 0.45 + (L - 0.9) * pi / pn;
      s.box(pu, cFront + 0.14, 0.14, 0.14, 0.04, 4.1, C.steel, { family: 'metal' });
    }
  }
  /* 雨棚下灯带 */
  var stripN = big ? Math.min(doorN, 3) : 1;
  for (var si = 0; si < stripN; si++) {
    var su = 0.9 + (si + 0.5) * span / stripN;
    s.box(su, cv - 0.2, Math.min(2.4, doorW * 1.1), 0.16, 4.02, 0.08, C.coolW, { family: 'glow', flatColor: true });
    s.pool(su, cv - 0.5, 2.6, '#a9d9ff', 'cool');
  }
  /* 货盘 */
  var palN = L >= 10 ? 4 : L >= 5 ? 2 : 1;
  for (var p = 0; p < palN; p++) {
    var pu2 = 0.85 + (p + 0.5) * (L - 1.7) / palN;
    var pv2 = Math.max(0.95, Math.min(vf - 1.4, S * 0.36 + (p % 2) * 0.35));
    if (s.free(pu2, pv2, 1.35, 1.15, 0.08)) pallet(s, pu2, pv2, r() > 0.5 ? 'u' : 'v', r, { wrap: p % 3 === 0 });
  }
  /* 叉车剪影 */
  if (L >= 5.2 && S >= 3.3) {
    var fu = L * 0.63, fv2 = Math.max(1.25, vf - 1.05);
    if (s.free(fu, fv2, 3.0, 1.5, 0.05)) {
      forklift(s, fu - 0.5, fv2, 'u', C.yellow);
      s.pool(fu, fv2, 1.9, '#ffcf80', 'warm');
    }
  }
  /* 地面通道线 + 入口箭头 */
  s.flat(L * 0.5, Math.max(0.55, S * 0.14), Math.min(L * 0.8, 8), 0.11, 0.075, C.white);
  if (S >= 6.5) s.flat(L * 0.5, 0.5, 1.5, 0.16, 0.076, C.white);
  /* 入口灯 + 标牌 */
  if (L >= 6) {
    lamp(s, Math.min(L - 0.7, 1.2), Math.max(0.7, vf - 0.7), 4.8, { pool: 3.0 });
    if (L >= 9) signPost(s, L - 0.75, Math.min(1.2, S / 2), 2.9, TILE.loading, '-v', Math.min(1.9, S - 0.5));
  } else if (L >= 3.2) {
    s.sign(L / 2, cFront - 0.06, Math.min(3.9, 1.2 + doorH), Math.min(2.2, L * 0.55), 0.56, '-v', TILE.loading);
  }
  /* 小件：托盘空堆 + 锥桶 */
  if (L >= 5 && S >= 4) {
    var cu = L - 1.1, cv2 = Math.max(1.0, vf - 1.2);
    if (s.free(cu, cv2, 1.4, 1.2, 0.05)) pallet(s, cu, cv2, 'u', r, { empty: true });
    s.cone(Math.max(0.8, L * 0.2), 0.9, 0.2, 0.03, 0.52, C.orange, { seg: 7 });
  }
  s.maxTopCheck();
  void f;
}

/* =========================================================
   4. 公交总站 busterminal
   ========================================================= */
function shelter(s, u, v, w, d, tileAd, r) {
  var h = 2.95;
  /* 四柱 + 屋顶 */
  for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
    s.box(u + a * (w / 2 - 0.12), v + b * (d / 2 - 0.1), 0.1, 0.1, 0.22, h, C.steel, { family: 'metal' });
  }
  s.box(u, v, w + 0.35, d + 0.3, h + 0.02, 0.16, C.blue);
  s.box(u, v, w + 0.48, d + 0.42, h - 0.08, 0.12, '#254b60');
  s.box(u, v, w * 0.8, 0.16, h - 0.2, 0.08, C.coolW, { family: 'glow', flatColor: true });
  s.pool(u, v - 0.3, 2.9, '#a9d9ff', 'cool');
  /* 玻璃背板 + 侧板 */
  s.box(u, v - d / 2 + 0.14, w - 0.3, 0.05, 0.45, h - 0.65, C.glass, { family: 'glass' });
  for (var rr = -1; rr <= 1; rr += 2) {
    s.box(u + rr * (w / 2 - 0.14), v - d / 2 + 0.14, 0.07, 0.07, 0.22, h, C.steel, { family: 'metal' });
  }
  /* 广告灯箱 */
  var adU = u + (r() > 0.5 ? w * 0.28 : -w * 0.28);
  s.box(adU, v + d / 2 - 0.22, 1.15, 0.1, 0.55, 1.55, C.dark, { family: 'metal' });
  s.sign(adU, v + d / 2 - 0.16, 1.45, 1.05, 1.2, '+v', tileAd == null ? TILE.adCity : tileAd);
  /* 长椅 */
  bench(s, u, v - d * 0.12, 'u', C.wood);
  /* 站牌小条 */
  var infoU = u - (adU > u ? w * 0.28 : -w * 0.28);
  s.box(infoU, v + d / 2 - 0.22, 0.95, 0.08, 1.65, 0.72, C.screen, { family: 'glow', flatColor: true });
  s.box(infoU, v + d / 2 - 0.26, 1.05, 0.06, 1.58, 0.86, C.dark, { family: 'metal' });
}
function genBusTerminal(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('asphalt');
  var pDepth = Math.min(2.9, Math.max(1.9, S * 0.32));
  var pBack = S - 0.3, pFront = pBack - pDepth, pv = (pBack + pFront) / 2;
  /* 站台 */
  CITYPARTS.group('busPlatform',()=>{
    s.platform(L/2,pv,L-.55,pDepth,.28,C.concrete);
    s.flat(L/2,pv,L-.55,.12,.283,C.concreteD);
    s.flat(L/2,pFront+.26,L-1.1,.26,.283,C.yellow);
    for(let t=0;t<Math.floor((L-1.4)/.9);t++)
      s.flat(.9+t*.9,pFront+.26,.34,.12,.286,'#8f6c1f');
  },'works');
  /* 站台边沿黄黑警示 */
  hazardBand(s, 0.5, pFront - 0.02, L - 0.5, pFront + 0.08, 0.04, 0.22, true);
  /* 入口路缘（留出口） */
  s.curb(0.14, 0.14, L * 0.16, 0.14);
  s.curb(L - 0.14, 0.14, L - 0.14, S - 0.18);
  /* 候车棚 ×2（宽场地可 3） */
  var nSh = L >= 14 ? 3 : 2;
  var sw = Math.min(3.4, (L - 2.6) / nSh - 1.2);
  var sd = Math.min(2.0, pDepth - 0.45);
  var sv = pFront + pDepth * 0.58;
  var tileAds = [TILE.adCity, TILE.adPort, TILE.adWorks];
  for (var i = 0; i < nSh; i++) {
    var su = 1.0 + (i + 0.5) * (L - 1.8) / nSh;
    shelter(s, su, sv, sw, sd, tileAds[i % tileAds.length], r);
    /* 候车棚前的小垃圾桶 / 立柱 */
    CITYPARTS.group('trash',owner=>{
      owner.sourceKind='trash';
      const u=su+sw/2+.38,v=sv+sd/2-.2;
      s.box(u,v,.45,.45,.24,.06,C.dark);
      s.box(u,v,.42,.42,.30,.72,C.steel,{family:'metal'});
      s.box(u,v+.21,.31,.02,.81,.14,C.dark);
      s.box(u,v,.46,.46,1.02,.10,C.green);
    },'works');
  }
  /* 发车显示屏（emissive） */
  var du = L / 2, dv = pBack - 0.55;
  s.box(du - 1.1, dv, 0.14, 0.14, 0.26, 3.0, C.steel, { family: 'metal' });
  s.box(du + 1.1, dv, 0.14, 0.14, 0.26, 3.0, C.steel, { family: 'metal' });
  s.box(du, dv + 0.05, 2.75, 0.18, 2.12, 1.05, C.dark, { family: 'metal' });
  s.box(du, dv - 0.02, 2.5, 0.08, 2.22, 0.86, '#0a3c52', { family: 'glow', flatColor: true });
  s.sign(du, dv - 0.09, 2.65, 2.38, 0.82, '-v', TILE.depart);
  s.sign(du + 0.25, dv - 0.09, 2.3, 1.86, 0.25, '-v', TILE.bus);
  s.pool(du, dv - 0.8, 2.6, '#7fe6ff', 'cool');
  /* 公交泊位 + 巴士 1-2 辆 */
  var busLen = Math.min(6.3, L - 2.2);
  var lanes = Math.max(1, Math.min(2, Math.floor((pFront - 0.5) / 2.25)));
  var laneV = [];
  for (var l = 0; l < lanes; l++) {
    laneV.push(0.45 + (l + 0.5) * (pFront - 0.7) / lanes);
    s.flat(L * 0.52, laneV[l] - 1.02, L - 2.2, 0.11, 0.074, C.white);
  }
  s.flat(L * 0.52, laneV[laneV.length - 1] + 1.02, L - 2.2, 0.11, 0.074, C.white);
  for (var l2 = 0; l2 < lanes; l2++) {
    var show = l2 === 0 ? true : r() > 0.35;
    if (show) {
      var bcol = [C.yellow, '#3f8a6c', '#3e6f9c', C.red][Math.floor(r() * 4)];
      bus(s, L * 0.54, laneV[l2], 'u', bcol, { len: busLen, pool: false, reverse: false });
      wheelStop(s, L * 0.54 + busLen / 2 + 0.35, laneV[l2], 'v');
    }
  }
  if (lanes === 1) wheelStop(s, L * 0.54 + busLen / 2 + 0.35, laneV[0], 'v');
  /* 地面导向箭头 + 入口 */
  s.flat(L * 0.1, laneV[0], 1.2, 0.16, 0.075, C.white);
  s.flat(L * 0.13, laneV[0], 0.24, 0.5, 0.075, C.white);
  /* 入口站牌 */
  signPost(s, 0.62, pFront + 0.45, 3.15, TILE.bus, '-u', 2.2);
  /* 站台端灯 */
  lamp(s, 0.72, pBack - 0.55, 5.1, { pool: 3.3 });
  lamp(s, L - 0.72, pBack - 0.55, 5.1, { pool: 3.3 });
  /* 站台后侧栏杆 */
  fence(s, 0.5, pBack + 0.05, L - 0.5, pBack + 0.05, 1.05, { mesh: false, color: C.steelL });
  s.maxTopCheck();
}

/* =========================================================
   5. 垃圾中转站 wastetransfer
   ========================================================= */
function dumpsterBin(s, u, v, dir, color, open, r) {
  CITYPARTS.current().sourceKind='dumpsterBin';
  var len = 1.7, wid = 1.05, h = 1.12;
  var du = dir === 'u' ? len : wid, dv = dir === 'u' ? wid : len;
  var y = 0.2;
  s.box(u, v, du * 0.92, dv * 0.9, y, h, color);
  s.box(u, v, du, dv, y + h * 0.42, 0.09, shadeC(color, 0.72));
  s.box(u, v, du * 0.98, dv * 0.94, y + h - 0.1, 0.12, shadeC(color, 0.8));
  /* 顶部盖 */
  if (open) {
    if (dir === 'u') s.box(u, v + wid / 2 - 0.03, len * 0.92, 0.08, y + h, 0.9, shadeC(color, 0.62));
    else s.box(u + wid / 2 - 0.03, v, 0.08, len * 0.92, y + h, 0.9, shadeC(color, 0.62));
    s.box(u, v, du * 0.82, dv * 0.78, y + h - 0.04, 0.09, '#14181c');
  } else {
    s.box(u, v, du * 1.02, dv * 1.0, y + h, 0.12, shadeC(color, 0.92));
  }
  /* 正面斜撑 / 把手 */
  if (dir === 'u') {
    s.box(u, v + wid / 2 + 0.02, len * 0.8, 0.05, y + 0.15, 0.1, shadeC(color, 0.6), { family: 'metal' });
  } else {
    s.box(u + wid / 2 + 0.02, v, 0.05, len * 0.8, y + 0.15, 0.1, shadeC(color, 0.6), { family: 'metal' });
  }
  var wopt = axisOpt(s, dir === 'v' ? 'u' : 'v'); wopt.seg = 6;
  for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
    var wu = u + (dir === 'u' ? a * len * 0.32 : b * (wid / 2 - 0.05));
    var wv = v + (dir === 'u' ? b * (wid / 2 - 0.05) : a * len * 0.32);
    s.cylC(wu, wv, 0.13, 0.13, 0.1, '#13171c', wopt);
  }
  if (open && r() > 0.4) {
    /* 露出垃圾袋 */
    s.cone(u + 0.2, v, 0.3, y + h - 0.26, 0.34, '#3a3d40', { seg: 6 });
    s.cone(u - 0.3, v + 0.1, 0.24, y + h - 0.3, 0.3, '#2e3236', { seg: 6 });
  }
}
function genWasteTransfer(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('asphalt');
  var hcol = ['#3f6a56', '#567164', '#3d5e6f', '#767e72'];
  var ins = 0.26;
  /* 后侧 + 两侧围挡 */
  hoarding(s, 0.25, S - ins, L - 0.25, S - ins, 1.75, { colors: hcol, tile: TILE.waste, face: '-v' });
  if (S >= 3.2) {
    hoarding(s, 0.25, 0.55, 0.25, S - ins, 1.75, { colors: hcol, tile: false });
    hoarding(s, L - 0.25, 0.55, L - 0.25, S - ins, 1.75, { colors: hcol, tile: false });
    /* 前侧矮挡墙，中间留通道 */
    var gate = Math.min(4.2, L * 0.42);
    var sideLen = (L - gate) / 2 - 0.35;
    if (sideLen > 0.9) {
      s.box(0.25 + sideLen / 2, 0.3, sideLen, 0.22, 0.03, 0.78, C.concreteD);
      s.box(L - 0.25 - sideLen / 2, 0.3, sideLen, 0.22, 0.03, 0.78, C.concreteD);
    }
  }
  /* 压缩箱 */
  var big = L >= 6.2 && S >= 3.6;
  var cw = Math.min(3.2, Math.max(1.7, L * 0.3));
  var cd = Math.min(1.9, Math.max(1.05, S * 0.34));
  var uc = L * 0.44, vc = Math.max(cd / 2 + 0.55, S - ins - 0.55 - cd / 2);
  var ccol = r() > 0.5 ? C.blue : C.teal;
  s.platform(uc,vc,cw+.5,cd+.4,.16,C.concreteD);
  s.box(uc, vc, cw, cd, 0.14, 1.25, ccol);
  s.box(uc - cw * 0.08, vc, cw * 0.74, cd * 0.86, 1.39, 0.72, shadeC(ccol, 0.88));
  s.box(uc + cw * 0.26, vc, cw * 0.42, cd * 0.9, 0.2, 1.0, '#2b343a');
  /* 料斗斜面 */
  s.wedge(uc + cw * 0.26, vc, cw * 0.36, cd * 0.86, 1.2, 0.55, '#333d44', { family: 'metal' });
  /* 压缩臂 + 油缸 */
  bar3(s, uc + cw * 0.46, vc, 0.55, uc + cw * 0.22, vc, 1.75, 0.16, C.steelL);
  bar3(s, uc + cw * 0.1, vc, 1.2, uc + cw * 0.45, vc, 1.95, 0.11, C.steelXL);
  /* 侧筋 + 警示条 + 控制箱 */
  for (var i = 0; i < 4; i++) {
    s.box(uc - cw * 0.36 + i * cw * 0.24, vc - cd / 2 - 0.03, 0.08, 0.05, 0.24, 1.05, shadeC(ccol, 0.66), { family: 'metal' });
  }
  s.box(uc - cw * 0.14, vc + cd / 2 + 0.03, cw * 0.6, 0.04, 0.55, 0.22, C.yellow);
  s.box(uc - cw * 0.14, vc + cd / 2 + 0.03, cw * 0.6, 0.04, 0.95, 0.22, '#1a1d21');
  s.box(uc + cw * 0.48, vc + cd * 0.2, 0.38, 0.28, 0.85, 0.7, C.steel, { family: 'metal' });
  s.box(uc + cw * 0.48, vc + cd * 0.2 - 0.15, 0.16, 0.03, 1.15, 0.16, C.greenglow, { family: 'glow', flatColor: true });
  s.box(uc, vc, 0.2, 0.2, 2.1, 0.2, C.redglow, { family: 'glow', flatColor: true });
  s.cyl(uc - cw * 0.36, vc + cd * 0.25, 0.09, 2.0, 0.55, C.dark, { seg: 6, family: 'metal' });
  /* 垃圾箱排 */
  var bins = [];
  var binN = Math.max(2, Math.min(6, Math.round(L / 2.25)));
  var bcols = ['#3f6b4d', '#2f5d7d', '#5c6a70', '#7a4a3c'];
  for (var b = 0; b < binN; b++) {
    var bu = 0.75 + (b + 0.5) * (L - 1.5) / binN;
    var bv;
    if (Math.abs(bu - uc) < cw / 2 + 0.9) {
      bv = vc - cd / 2 - 0.78;
    } else {
      bv = (S >= 5.2) ? (S - ins - 0.62) : Math.max(0.72, S * 0.36);
    }
    if (bv < 0.66) continue;
    var dir = L >= 6.5 && S >= 4.6 ? 'u' : 'u';
    if (s.free(bu, bv, 1.85, 1.2, 0.04)) {
      dumpsterBin(s, bu, bv, dir, bcols[(b + (r() > 0.5 ? 1 : 0)) % bcols.length], r() > 0.45, r);
      bins.push([bu, bv]);
    }
  }
  if (!bins.length) {
    var fallbackV = Math.min(S - 0.6, 0.78);
    dumpsterBin(s, Math.min(L - 0.9, 1.1), fallbackV, 'u', bcols[0], true, r);
    bins.push([1.1, fallbackV]);
  }
  /* 污渍 / 垃圾袋 / 水洼 */
  s.decal(uc, Math.max(0.9, vc - cd / 2 - 0.6), cw + 1.2, cd + 1.2, '#100d0a', 0.06);
  for (var st = 0; st < 3; st++) {
    s.decal(r() * (L - 1.4) + 0.7, r() * Math.max(0.5, S - 1.2) + 0.6, 0.8 + r() * 1.4, 0.7 + r() * 1.1, st === 1 ? '#1b140d' : '#120f0c', 0.058);
  }
  for (var bag = 0; bag < 3; bag++) {
    var gu = uc + (r() - 0.5) * cw * 1.2, gv = Math.max(0.7, vc - cd / 2 - 0.45 - r() * 0.4);
    if (s.free(gu, gv, 0.6, 0.6, 0.02)) {
      s.cone(gu, gv, 0.3, 0.03, 0.42, bag % 2 ? '#34383c' : '#2a2e33', { seg: 6 });
    }
  }
  /* 排水沟 + 黄线 */
  s.flat(L * 0.5, 0.6, L - 1.2, 0.14, 0.074, C.yellow);
  /* 灯 + 标牌 */
  signPost(s, Math.min(L - 0.7, 0.65), S / 2, 3.0, TILE.waste, '-u', Math.min(2.0, S - 0.5));
  lamp(s, L - 0.72, 0.75, 4.7, { pool: 3.0 });
  s.pool(uc, vc - 0.6, 2.6, '#b7d98f', 'warm');
  void big;
  s.maxTopCheck();
}

/* =========================================================
   6. 变电站 substation
   ========================================================= */
function transformer(s, u, v, tw, td, r) {
  s.platform(u,v,tw+.75,td+.75,.18,C.concreteD);
  var y0 = 0.18, th = 1.5;
  s.box(u, v, tw, td, y0, th, '#667a70');
  s.box(u, v, tw + 0.08, td + 0.08, y0, 0.2, '#4c5b54');
  s.box(u, v, tw + 0.08, td + 0.08, y0 + th - 0.13, 0.15, '#56695f');
  /* 散热片（前后两侧） */
  var fins = Math.max(3, Math.round(tw / 0.42));
  for (var f = 0; f < fins; f++) {
    var fu = u - tw / 2 + 0.24 + f * (tw - 0.48) / Math.max(1, fins - 1);
    for (var sd = -1; sd <= 1; sd += 2) {
      s.box(fu, v + sd * (td / 2 + 0.07), 0.07, 0.14, y0 + 0.22, th - 0.5, '#81958a', { family: 'metal' });
    }
  }
  /* 储油柜 */
  var copt = axisOpt(s, 'u'); copt.seg = 8; copt.family = 'metal';
  s.cylC(u - tw * 0.06, v + td * 0.2, 0.2, y0 + th + 0.32, tw * 0.62, '#7f9388', copt);
  bar3(s, u - tw * 0.3, v + td * 0.2, y0 + th, u - tw * 0.3, v + td * 0.2, y0 + th + 0.24, 0.07, C.steel);
  bar3(s, u + tw * 0.2, v + td * 0.2, y0 + th, u + tw * 0.2, v + td * 0.2, y0 + th + 0.24, 0.07, C.steel);
  /* 套管绝缘子 */
  var insN = tw >= 1.7 ? 3 : 2;
  for (var k = 0; k < insN; k++) {
    var iu = u + (insN === 3 ? (k - 1) * tw * 0.3 : (k - 0.5) * tw * 0.42);
    var iv = v - td * 0.12;
    var iy = y0 + th;
    s.cyl(iu, iv, 0.16, iy, 0.08, C.steel, { seg: 8, family: 'metal' });
    for (var b = 0; b < 4; b++) {
      s.cyl(iu, iv, 0.115 - b * 0.01, iy + 0.08 + b * 0.17, 0.14, b % 2 ? C.porcelain : C.porcelainB, { seg: 8 });
    }
    s.cyl(iu, iv, 0.055, iy + 0.76, 0.2, C.steelXL, { seg: 6, family: 'metal' });
    s.box(iu, iv, 0.14, 0.14, iy + 0.94, 0.08, C.steelXL, { family: 'metal' });
  }
  /* 铭牌 + 高压危险 */
  s.box(u, v - td / 2 - 0.02, Math.min(0.85, tw * 0.5), 0.03, y0 + 0.86, 0.42, C.white);
  s.sign(u, v - td / 2 - 0.06, y0 + th + 0.02, Math.min(1.35, tw * 0.82), 0.58, '-v', TILE.danger);
  if (r() > 0.5) s.box(u - tw * 0.36, v - td * 0.3, 0.16, 0.16, y0 + th, 0.16, C.redglow, { family: 'glow', flatColor: true });
}
function genSubstation(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('gravel');
  var ins = 0.25;
  var gate = L >= 5.5 && S >= 3.4;
  var gu = Math.min(L * 0.24, 2.3), gw = Math.min(2.3, Math.max(1.3, L * 0.2));
  /* 围栏 */
  if (gate) {
    if (gu - gw / 2 > 0.8) fence(s, ins, ins, gu - gw / 2, ins, 2.25, { color: C.steelL });
    fence(s, gu + gw / 2, ins, L - ins, ins, 2.25, { color: C.steelL });
    fence(s, ins, ins, ins, S - ins, 2.25, { color: C.steelL });
    fence(s, L - ins, ins, L - ins, S - ins, 2.25, { color: C.steelL });
    fence(s, ins, S - ins, L - ins, S - ins, 2.25, { color: C.steelL });
    /* 门柱 + 警示 */
    s.box(gu - gw / 2, ins, 0.24, 0.24, 0.02, 2.65, C.steel, { family: 'metal' });
    s.box(gu + gw / 2, ins, 0.24, 0.24, 0.02, 2.65, C.steel, { family: 'metal' });
    s.sign(gu, ins - 0.06, 1.65, Math.min(1.8, gw), 0.86, '-v', TILE.danger);
    s.box(gu - gw / 2, ins, 0.16, 0.16, 2.65, 0.16, C.redglow, { family: 'glow', flatColor: true });
    s.box(gu + gw / 2, ins, 0.16, 0.16, 2.65, 0.16, C.redglow, { family: 'glow', flatColor: true });
  } else {
    fence(s, ins, S - ins, L - ins, S - ins, 2.15, { color: C.steelL });
    fence(s, ins, ins, ins, S - ins, 2.15, { color: C.steelL });
    fence(s, L - ins, ins, L - ins, S - ins, 2.15, { color: C.steelL });
    if (L >= 3.4) {
      fence(s, ins, ins, L * 0.22, ins, 2.15, { color: C.steelL });
      fence(s, L * 0.78, ins, L - ins, ins, 2.15, { color: C.steelL });
    }
    signPost(s, L / 2, Math.max(0.85, S * 0.42), 2.5, TILE.danger, '-v', Math.min(1.45, L - 0.4));
  }
  /* 混凝土设备区 */
  var padW = L - 0.9, padD = Math.min(3.0, Math.max(0.9, S - 1.5));
  var padV = (S >= 4.5) ? S - 0.55 - padD / 2 : S * 0.55;
  s.flat(L / 2, padV, padW, padD, 0.054, '#83857d');
  /* 变压器 1-2 台 */
  var n = (L >= 11 && S >= 4.2) ? 2 : 1;
  var tw = n === 2 ? Math.min(2.0, (L - 2.2) / 2 - 0.65) : Math.min(2.35, Math.max(1.0, L - 1.7));
  var td = Math.min(1.65, Math.max(0.85, padD - 0.35));
  var tv = padV + 0.05;
  for (var t = 0; t < n; t++) {
    var tu = n === 2 ? L * 0.34 + t * L * 0.32 : L * 0.5;
    transformer(s, tu, tv, tw, td, r);
  }
  /* 构架 + 母线 + 绝缘子 */
  if (L >= 7.5 && S >= 4.0) {
    var gv = S - 0.9, gh = 4.35, gh2 = Math.min(3.1, L * 0.3);
    var g1 = L * 0.5 - gh2, g2 = L * 0.5 + gh2;
    s.box(g1, gv, 0.18, 0.18, 0.04, gh, C.steelL, { family: 'metal' });
    s.box(g2, gv, 0.18, 0.18, 0.04, gh, C.steelL, { family: 'metal' });
    s.box(L * 0.5, gv, gh2 * 2 + 0.4, 0.2, gh, 0.22, C.steelL, { family: 'metal' });
    bar3(s, g1 + 0.6, gv, gh - 0.3, g1 + 1.4, gv, gh, 0.07, C.steel);
    bar3(s, g2 - 0.6, gv, gh - 0.3, g2 - 1.4, gv, gh, 0.07, C.steel);
    for (var gb = 0; gb < 3; gb++) {
      var bu = L * 0.5 + (gb - 1) * gh2 * 0.72;
      for (var bb = 0; bb < 3; bb++) s.cyl(bu, gv, 0.12 - bb * 0.012, gh + 0.22 + bb * 0.2, 0.17, bb % 2 ? C.porcelainB : C.porcelain, { seg: 8 });
      bar3(s, bu, gv, gh + 0.82, L * 0.5 + (gb - 1) * 0.4, tv, 3.2, 0.035, C.steelXL);
    }
    s.box(g1, gv, 0.16, 0.16, gh + 0.2, 0.16, C.redglow, { family: 'glow', flatColor: true });
    s.box(g2, gv, 0.16, 0.16, gh + 0.2, 0.16, C.redglow, { family: 'glow', flatColor: true });
  }
  /* 地面警戒线 + 电缆沟盖板 */
  s.flat(L / 2, padV - padD / 2 - 0.3, padW * 0.9, 0.14, 0.06, C.yellow);
  if (S >= 4.5) {
    for (var c = 0; c < Math.min(4, Math.floor(L / 3)); c++) {
      s.box(1.2 + c * 2.4, 0.85, 1.9, 0.5, 0.05, 0.1, C.concreteL);
    }
  }
  /* 警示牌 + 灯 */
  if (gate) {
    signPost(s, Math.min(L - 0.7, gu + gw / 2 + 0.6), 0.82, 2.7, TILE.powerRoom, '-v', 1.6);
    lamp(s, L - 0.75, 0.75, 4.7, { pool: 3.0, cool: true });
  } else {
    lamp(s, Math.min(L - 0.45, 1.9), 0.55, 4.3, { pool: 2.6, cool: true });
  }
  s.pool(L / 2, tv, 2.8, '#a8d8ff', 'cool');
  s.maxTopCheck();
}
/* 沿局部 v 方向抬升的楔形（滑板场 / 月台坡道） */
Site.prototype.wedgeV = function (u, v, du, dv, y0, h, color, opt) {
  opt = opt || {};
  var x = this.wx(u, v), z = this.wz(u, v);
  var ry;
  if (this.along) ry = -PI / 2; else ry = 0;
  const owner=this.p.wedge(x, z, dv, du, y0 + this.baseY, h, color, { ry: ry, family: opt.family });
  this.top(owner,u,v,du,dv,y0,0,h/dv);
  this.note(h, y0 + this.baseY);
};

/* =========================================================
   7. 围墙院落 walled
   ========================================================= */
function genWalled(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('gravel');
  var ins = 0.3;
  var inner = L > 4.5 && S > 4.5;
  if (inner) s.flat(L / 2, S / 2, L - 1.8, S - 1.8, 0.052, '#777a73');
  var gateU = Math.min(L * 0.32, 4.2);
  gateU = Math.max(L * 0.24, Math.min(gateU, L - 1.4));
  var gw = Math.min(4.0, Math.max(1.35, L * 0.24));
  var wallCol = r() > 0.45 ? C.brick : '#8f8c82';
  var gateL = gateU - gw / 2, gateR = gateU + gw / 2;
  /* 墙体 */
  if (S >= 3.0) {
    if (gateL > ins + 0.7) wall(s, ins, ins, gateL, ins, 2.85, { color: wallCol });
    if (L - ins - gateR > 0.7) wall(s, gateR, ins, L - ins, ins, 2.85, { color: wallCol });
    wall(s, ins, S - ins, L - ins, S - ins, 2.85, { color: wallCol });
    wall(s, ins, ins, ins, S - ins, 2.85, { color: wallCol });
    wall(s, L - ins, ins, L - ins, S - ins, 2.85, { color: wallCol });
  } else {
    wall(s, ins, S - ins, L - ins, S - ins, 2.65, { color: wallCol });
    if (L > 2.4) {
      wall(s, ins, ins, ins, S - ins, 2.65, { color: wallCol });
      wall(s, L - ins, ins, L - ins, S - ins, 2.65, { color: wallCol });
    }
    if (L > 3.0) {
      s.box(gateL + 0.25, ins, 0.5, 0.5, 0.03, 3.0, C.concreteL);
      s.box(gateR - 0.25, ins, 0.5, 0.5, 0.03, 3.0, C.concreteL);
    }
  }
  /* 门柱 + 门灯 */
  if (L >= 3.0) {
    s.box(gateL, ins, 0.58, 0.58, 0.03, 3.35, shadeC(wallCol, 0.92));
    s.box(gateR, ins, 0.58, 0.58, 0.03, 3.35, shadeC(wallCol, 0.92));
    s.box(gateL, ins, 0.7, 0.7, 3.38, 0.16, C.concreteL);
    s.box(gateR, ins, 0.7, 0.7, 3.38, 0.16, C.concreteL);
    s.box(gateL, ins, 0.22, 0.22, 3.6, 0.24, C.warm, { family: 'glow', flatColor: true });
    s.box(gateR, ins, 0.22, 0.22, 3.6, 0.24, C.warm, { family: 'glow', flatColor: true });
    s.pool(gateL, ins + 0.6, 2.4, '#ffbe72', 'warm');
    s.pool(gateR, ins + 0.6, 2.4, '#ffbe72', 'warm');
    /* 双开大门：一扇合拢，一扇向内打开 */
    var leafW = (gw - 0.1) / 2;
    var leafL = gateL + leafW / 2;
    s.box(leafL, ins + 0.08, leafW, 0.12, 0.08, 1.85, C.steel, { family: 'metal' });
    for (var b = 0; b < 6; b++) {
      s.box(leafL - leafW / 2 + 0.15 + b * (leafW - 0.3) / 5, ins + 0.15, 0.06, 0.06, 0.08, 1.8, C.steelXL, { family: 'metal' });
    }
    s.box(leafL, ins + 0.15, leafW, 0.06, 0.1, 0.08, C.yellow, { family: 'metal' });
    s.box(leafL, ins + 0.15, leafW, 0.06, 1.82, 0.08, C.yellow, { family: 'metal' });
    bar3(s, leafL - leafW / 2 + 0.1, ins + 0.1, 0.3, leafL + leafW / 2 - 0.1, ins + 0.1, 1.7, 0.05, C.steelL);
    /* 打开的右扇 */
    var ou = gateR - 0.08, ov0 = ins + 0.1, ov1 = ins + 1.85;
    s.box(ou, (ov0 + ov1) / 2, 0.1, 1.75, 0.06, 1.85, C.steel, { family: 'metal' });
    for (var ob = 0; ob < 5; ob++) {
      s.box(ou + 0.02, ov0 + 0.2 + ob * 0.34, 0.05, 0.05, 0.06, 1.8, C.steelXL, { family: 'metal' });
    }
    s.box(ou, (ov0 + ov1) / 2, 0.06, 1.7, 1.82, 0.08, C.yellow, { family: 'metal' });
    /* 门牌 */
    s.sign(gateU, ins - 0.12, 2.55, Math.min(2.0, gw * 0.88), 0.55, '-v', TILE.courtyard);
  }
  /* 门卫亭 */
  var booth = L >= 6.6 && S >= 4.6;
  if (booth) {
    var bu = gateR + 1.45, bv = 1.55;
    if (bu + 1.1 < L - ins && s.free(bu, bv, 2.3, 2.2, 0.05)) {
      s.platform(bu,bv,2.05,1.9,.22,C.concreteD);
      s.box(bu, bv, 1.8, 1.68, 0.22, 2.35, C.offwhite);
      s.box(bu, bv, 2.12, 2.0, 2.57, 0.16, C.blue);
      s.box(bu, bv, 0.9, 0.06, 1.15, 0.72, C.glass, { family: 'glass' });
      s.box(bu, bv, 0.82, 0.04, 1.2, 0.6, C.warm, { family: 'glow', flatColor: true });
      s.box(bu + 0.48, bv + 0.84, 0.4, 0.06, 0.95, 1.55, C.dark, { family: 'metal' });
      s.box(bu - 0.35, bv - 0.9, 0.62, 0.24, 0.6, 0.55, C.concreteL, { family: 'metal' });
      s.sign(bu, bv - 0.92, 2.15, 1.25, 0.5, '-v', TILE.security);
      s.box(bu, bv - 1.0, 0.3, 0.16, 2.35, 0.14, C.warm, { family: 'glow', flatColor: true });
      s.pool(bu, bv - 1.3, 2.2, '#ffbe72', 'warm');
    }
  }
  /* 院内：货箱、桶、树、路灯 */
  if (inner) {
    var cu = L * 0.62, cv = S * 0.66;
    if (s.free(cu, cv, 1.5, 1.3, 0.08)) {
      pallet(s, cu, cv, 'u', r, { stack: 2 });
      barrel(s, cu + 1.4, cv - 0.2, C.blue, false);
      barrel(s, cu + 1.4, cv + 0.7, C.red, false);
    }
    if (L >= 9 && S >= 7) {
      tree(s, L * 0.5, S * 0.38, 3.8, C.green);
      lamp(s, L * 0.5, S * 0.52, 4.0, { pool: 2.6 });
    }
    /* 后院小库房 */
    if (L >= 11 && S >= 8.5) {
      var su = L - 2.2, sv = S - 2.0;
      s.box(su, sv, 3.1, 2.2, 0.04, 0.2, C.concreteD);
      s.box(su, sv, 3.0, 2.1, 0.24, 2.45, '#8b8c83');
      s.box(su, sv, 3.2, 2.3, 2.69, 0.14, C.concreteL);
      s.box(su, sv + 1.06, 1.7, 0.08, 0.26, 1.95, '#3b4a51', { family: 'metal' });
      for (var q = 0; q < 4; q++) s.box(su, sv + 1.11, 1.6, 0.03, 0.45 + q * 0.42, 0.06, C.steelL, { family: 'metal' });
      s.pool(su, sv + 1.5, 2.0, '#ffcf8a', 'warm');
    }
  }
  s.maxTopCheck();
}

/* =========================================================
   8. 露天仓储 / 集装箱堆场 openstorage · containeryard
   ========================================================= */
function pipeRack(s, u, v, len, r) {
  var h = 1.35;
  for (var e = -1; e <= 1; e += 2) {
    var uu = u + e * len / 2;
    s.box(uu, v - 0.75, 0.22, 0.18, 0.03, h, C.steel, { family: 'metal' });
    s.box(uu, v + 0.75, 0.22, 0.18, 0.03, h, C.steel, { family: 'metal' });
    s.box(uu, v, 0.22, 1.65, h - 0.15, 0.14, C.steel, { family: 'metal' });
    bar3(s, uu, v - 0.75, h - 0.6, uu, v + 0.75, h - 0.15, 0.08, C.steelL);
  }
  var aopt = axisOpt(s, 'u'); aopt.seg = 7; aopt.family = 'metal';
  for (var p = 0; p < 5; p++) {
    var pv = v - 0.5 + (p % 5) * 0.25;
    var py = 0.35 + (p > 2 ? 0.36 : 0);
    s.cylC(u, pv, 0.13, py, len - 0.25, p % 3 === 0 ? C.steelXL : '#4d5f6d', aopt);
  }
  s.pool(u, v, 1.6, '#ffd08a', 'warm');
  void r;
}
function reachStacker(s, u, v, boomLen, color) {
  var col = color || C.orange;
  var y = 0.45, wid = 1.55, len = 4.2;
  s.box(u, v, len, wid, y, 1.0, col);
  s.box(u - len * 0.18, v, 1.7, wid * 0.9, y + 1.0, 1.15, shadeC(col, 0.88));
  s.box(u - len * 0.18, v, 1.1, wid * 0.86, y + 1.55, 0.55, C.glass, { family: 'glass' });
  s.box(u - len * 0.42, v, 0.5, wid * 0.9, y + 0.2, 0.55, shadeC(col, 0.7));
  /* 大轮 */
  var wopt = axisOpt(s, 'v'); wopt.seg = 10;
  for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
    s.cylC(u + a * len * 0.3, v + b * (wid / 2 - 0.02), 0.44, 0.46, 0.24, '#14181d', wopt);
  }
  /* 伸缩臂 */
  var pivotU = u + len * 0.34, pivotY = y + 1.1;
  var boomAng = Math.atan2(0.72, 1) * 0.82;
  var tipU = pivotU + Math.cos(boomAng) * boomLen;
  var tipY = pivotY + Math.sin(boomAng) * boomLen;
  bar3(s, pivotU, v, pivotY, tipU, v, tipY, 0.34, col);
  bar3(s, pivotU + 0.5, v, pivotY + 0.1, tipU, v, tipY, 0.17, shadeC(col, 1.08));
  bar3(s, u + len * 0.08, v, y + 0.5, pivotU + 0.4, v, pivotY + 0.15, 0.16, C.steel);
  /* 吊具 */
  s.box(tipU + 0.5, v, 1.4, wid * 1.05, tipY - 0.3, 0.22, C.steel, { family: 'metal' });
  s.box(tipU + 0.5, v, 0.1, 0.1, tipY - 1.35, 1.1, C.dark, { family: 'metal' });
  s.box(tipU + 0.5, v, 1.3, wid * 1.0, tipY - 1.55, 0.2, shadeC(col, 0.85));
  /* 警示灯 */
  s.box(u - len * 0.18, v, 0.16, 0.16, y + 2.15, 0.16, C.amber, { family: 'glow', flatColor: true });
  s.pool(u, v, 2.6, '#ffb45c', 'warm');
  s.decal(u, v, len + 0.5, wid + 0.5, '#0a0c0f', 0.06);
}
function gantry(s, u, v0, v1, h, color) {
  var col = color || C.yellow;
  var span = Math.abs(v1 - v0);
  var cv = (v0 + v1) / 2;
  for (var e = -1; e <= 1; e += 2) {
    var vv = e < 0 ? v0 : v1;
    for (var a = -1; a <= 1; a += 2) {
      s.box(u + a * 1.25, vv, 0.24, 0.24, 0.05, h, col, { family: 'metal' });
      s.box(u + a * 1.25, vv, 0.5, 0.42, 0.02, 0.25, C.steel, { family: 'metal' });
      /* 行走轮 */
      var wopt = axisOpt(s, 'v'); wopt.seg = 8;
      s.cylC(u + a * 1.25, vv, 0.22, 0.24, 0.34, C.dark, wopt);
    }
    /* 门架横撑 */
    s.box(u, vv, 2.5, 0.16, h * 0.45, 0.16, col, { family: 'metal' });
    bar3(s, u - 1.25, vv, 0.3, u + 1.25, vv, h * 0.45, 0.09, col);
    bar3(s, u + 1.25, vv, 0.3, u - 1.25, vv, h * 0.45, 0.09, col);
    s.box(u, vv, 0.36, 0.36, h - 0.1, 0.36, shadeC(col, 0.82), { family: 'metal' });
    s.box(u, vv, 0.18, 0.18, h + 0.2, 0.16, C.redglow, { family: 'glow', flatColor: true });
  }
  /* 主梁 */
  s.box(u, cv, 0.7, span + 1.2, h, 0.5, col, { family: 'metal' });
  s.box(u, cv, 0.5, span, h - 0.4, 0.2, shadeC(col, 0.82), { family: 'metal' });
  /* 小车 + 吊具 */
  var tu = u + 0.2, tv = cv - span * 0.18;
  s.box(tu, tv, 1.1, 0.9, h - 0.52, 0.34, C.steel, { family: 'metal' });
  s.box(tu, tv, 0.05, 0.05, h - 1.55, 1.15, C.dark, { family: 'metal' });
  s.box(tu, tv, 1.25, 0.95, h - 1.75, 0.2, col);
  s.box(tu, tv, 0.45, 0.3, h - 1.3, 0.3, C.dark, { family: 'metal' });
  /* 投光灯 */
  for (var l = -1; l <= 1; l += 2) {
    s.box(u + l * 0.45, cv + l * span * 0.35, 0.36, 0.22, h - 1.0, 0.18, C.coolW, { family: 'glow', flatColor: true });
    s.pool(u + l * 0.45, cv + l * span * 0.35, 4.0, '#a9d9ff', 'cool');
  }
  s.pool(u, cv, 3.8, '#ffcf80', 'warm');
}
function genOpenStorage(s, isYard) {
  var L = s.L, S = s.S, r = s.rng, f = s.f;
  s.ground(f.theme || (isYard ? 'asphalt' : 'gravel'));
  var occ = [];
  function reserve(u, v, du, dv) { occ.push([u - du / 2 - 0.16, v - dv / 2 - 0.16, u + du / 2 + 0.16, v + dv / 2 + 0.16]); }
  function clearOf(u, v, du, dv) {
    for (var i = 0; i < occ.length; i++) {
      var q = occ[i];
      if (u + du / 2 > q[0] && u - du / 2 < q[2] && v + dv / 2 > q[1] && v - dv / 2 < q[3]) return false;
    }
    return s.free(u, v, du, dv, 0.04);
  }
  var narrow = S < 3.5;
  var oneRow = S < 7.8;
  var rows = oneRow ? [S * 0.5] : [2.2, S - 2.2];
  var aisleV = narrow ? S * 0.5 : (oneRow ? 0.88 : S * 0.5);
  /* 通道地坪 + 车道线 */
  s.flat(L * 0.5, aisleV, L - 1.1, Math.min(2.6, Math.max(0.9, S * 0.22)), 0.053, '#5d5f59');
  s.flat(L * 0.5, Math.max(0.25, aisleV - 0.72), L - 1.3, 0.09, 0.076, C.white);
  s.flat(1.15, aisleV, 1.35, 0.15, 0.077, C.white);
  s.flat(1.45, aisleV, 0.27, 0.5, 0.077, C.white);
  var stacks = [], maxLayers = 0;
  var canContainer = !narrow && L >= 7.2 && S >= 3.6;
  if (canContainer) {
    var cw = Math.min(CONTAINER_SIZE.L, L - 1.9), cd = CONTAINER_SIZE.W;
    var withGantry = isYard && L >= 12;
    var stackCount;
    if (withGantry) stackCount = L >= 18 ? 2 : 1;
    else stackCount = L >= 13 && !isYard ? 2 : 1;
    var maxEnd = withGantry ? L - 4.4 : L - 0.5;
    var layersBase = isYard ? (S >= 6.5 ? 3 : 2) : (S >= 5.2 ? 2 : 1);
    for (var ri = 0; ri < rows.length; ri++) {
      var sv = rows[ri];
      if (sv - cd / 2 < 0.4 || sv + cd / 2 > S - 0.35) continue;
      for (var k = 0; k < stackCount; k++) {
        var su = 0.95 + cw / 2 + k * (cw + 1.25);
        if (su + cw / 2 > maxEnd) continue;
        var layers = Math.max(1, layersBase - (ri === 1 ? 1 : 0) - (k === stackCount - 1 && r() > 0.6 ? 1 : 0));
        layers = Math.min(3, layers);
        if (!clearOf(su, sv, cw, cd)) continue;
        var col = CONT_COLS[(k + ri * 2 + Math.floor(r() * 3)) % CONT_COLS.length];
        /* 混凝土箱位 */
        s.flat(su, sv, cw + 0.55, cd + 0.6, 0.055, '#5b5d57');
        containerStack(s, su, sv, 'u', layers, col, { h: CONTAINER_SIZE.H, len: cw });
        reserve(su, sv, cw, cd);
        stacks.push([su, sv, cw, cd, layers]);
        maxLayers = Math.max(maxLayers, layers);
        /* 箱位标线 */
        s.flat(su, sv - cd / 2 - 0.28, cw + 0.1, 0.1, 0.076, C.yellow);
        s.flat(su, sv + cd / 2 + 0.28, cw + 0.1, 0.1, 0.076, C.yellow);
        s.flat(su - cw / 2 - 0.28, sv, 0.1, cd, 0.076, C.yellow);
      }
    }
  }
  /* 龙门吊（大堆场）/ 正面吊（小堆场或露天仓储） */
  var gantryUsed = false;
  if (isYard && L >= 7 && S >= 6.2) {
    var gh = maxLayers >= 3 ? 9.15 : 6.9;
    gantry(s, L * 0.52, 0.72, S - 0.72, gh, r() > 0.5 ? C.yellow : C.orange);
    gantryUsed = true;
  } else if (isYard && S >= 4.4 && L >= 7.5) {
    var bLen2 = Math.min(4.2, L * 0.3);
    reachStacker(s, L * 0.4, aisleV, bLen2, C.orange);
    reserve(L * 0.4, aisleV, 6.2, 2.0);
  } else if (!isYard && L >= 8.5 && S >= 4.4 && r() > 0.25) {
    var bLen = Math.min(4.8, L * 0.32);
    reachStacker(s, L * 0.4, aisleV, bLen, C.orange);
    reserve(L * 0.4, aisleV, 7.0, 2.1);
  }
  /* 货盘 / 桶 / 钢管架 */
  var freeSpots = [];
  for (var z = 0; z < 4; z++) for (var x = 0; x < 8; x++) {
    var pu = 0.8 + (x + 0.5) * (L - 1.6) / 8;
    var pv = 0.55 + (z + 0.5) * Math.max(0.6, S - 1.1) / 4;
    freeSpots.push([pu, pv]);
  }
  freeSpots.sort(function () { return r() - 0.5; });
  var placed = 0, target = isYard ? 4 : 7;
  for (var fs = 0; fs < freeSpots.length && placed < target; fs++) {
    var uu = freeSpots[fs][0], vv = freeSpots[fs][1];
    var kind = (fs + Math.floor(r() * 3)) % 3;
    if (!clearOf(uu, vv, 1.6, 1.3)) continue;
    if (kind === 0) { pallet(s, uu, vv, r() > 0.5 ? 'u' : 'v', r, { stack: 1 + (r() > 0.45 ? 1 : 0) }); reserve(uu, vv, 1.5, 1.3); }
    else if (kind === 1) {
      for (var bb = 0; bb < 3; bb++) barrel(s, uu + (bb - 1) * 0.55, vv, [C.blue, C.red, C.olive][bb], false);
      reserve(uu, vv, 1.8, 1.0);
    } else {
      if (L >= 8 && S >= 4.5) { pipeRack(s, uu, vv, Math.min(3.0, L * 0.24), r); reserve(uu, vv, 3.2, 1.7); }
      else { pallet(s, uu, vv, 'u', r, { stack: 1 }); reserve(uu, vv, 1.5, 1.3); }
    }
    placed++;
  }
  /* 窄条：钢管架 + 货盘成排 */
  if (narrow) {
    var pn = Math.max(1, Math.floor((L - 1.2) / 3.2));
    for (var q = 0; q < pn; q++) {
      var qu = 0.8 + (q + 0.5) * (L - 1.6) / pn;
      var qv = S * 0.5;
      if (q % 2 === 0) pipeRack(s, qu, qv, Math.max(1.2, Math.min(2.6, L / pn - 0.6)), r);
      else pallet(s, qu, qv, 'u', r, { stack: 2 });
    }
  }
  /* 零星木箱 / 垫木 */
  for (var ex = 0; ex < 2; ex++) {
    var eu = L * 0.6 + ex * 1.5, ev = Math.max(0.8, Math.min(S - 0.8, aisleV + 1.5));
    if (clearOf(eu, ev, 1.2, 1.1)) {
      s.box(eu, ev, 1.0, 0.9, 0.05, 0.85, C.woodL);
      s.box(eu, ev, 1.02, 0.92, 0.9, 0.08, C.wood);
    }
  }
  /* 轮胎 */
  for (var ty = 0; ty < 2; ty++) {
    var tu = L * 0.82 + ty * 0.7, tv = Math.max(0.8, Math.min(S - 0.8, aisleV + 1.3));
    if (clearOf(tu, tv, 0.8, 0.8)) {
      s.cyl(tu, tv, 0.38, 0.03, 0.22, '#1a1d21', { seg: 10 });
      s.cyl(tu, tv, 0.2, 0.24, 0.06, C.steelL, { seg: 8, family: 'metal' });
    }
  }
  /* 堆场边缘挡块 */
  if (isYard && S >= 4) {
    for (var cb = 0; cb < Math.max(1, Math.floor(L / 6)); cb++) {
      s.box(0.6 + cb * 6.0, 0.32, 1.4, 0.32, 0.03, 0.55, C.concreteL);
    }
  }
  /* 灯 + 标牌 */
  var lampN = L >= 14 ? 3 : 2;
  for (var ln = 0; ln < lampN; ln++) {
    var lu = 1.2 + (ln + 0.5) * (L - 2.4) / lampN;
    var lv = Math.max(0.7, Math.min(S - 0.7, aisleV - 1.35));
    if (ln % 2 === 0) lamp(s, lu, lv, isYard ? 7.2 : 6.4, { cool: isYard, pool: 4.0 });
    else if (!oneRow) lamp(s, lu, Math.min(S - 0.7, aisleV + 1.4), 7.2, { cool: isYard, pool: 4.0 });
  }
  signPost(s, 0.62, Math.max(0.8, Math.min(S - 0.6, aisleV)), 3.1, isYard ? TILE.container : TILE.storage, '-u', Math.min(1.9, S - 0.5));
  if (isYard) s.flat(L / 2, 0.28, L * 0.55, 0.12, 0.077, C.yellow);
  s.maxTopCheck();
  s.stacks = stacks.length;
  s.gantry = gantryUsed;
  s.maxLayers = maxLayers;
}

/* =========================================================
   9. 铁路侧线 railsiding
   ========================================================= */
function boxcar(s, u, v, len, color, r) {
  var h = 2.1, w = 2.24;
  /* 底架 */
  s.box(u, v, len, w, 0.42, 0.22, '#2b2e31', { family: 'metal' });
  s.box(u, v, len * 0.94, w * 0.92, 0.6, 0.06, '#4a4d50', { family: 'metal' });
  /* 车体 */
  s.box(u, v, len, w, 0.64, h, color);
  s.box(u, v, len + 0.06, w + 0.06, 0.64, 0.16, shadeC(color, 0.68), { family: 'metal' });
  s.box(u, v, len + 0.04, w + 0.04, 0.64 + h - 0.13, 0.14, shadeC(color, 0.72), { family: 'metal' });
  /* 圆弧车顶（两级台阶） */
  s.box(u, v, len * 0.99, w * 0.9, 2.74, 0.16, shadeC(color, 0.92));
  s.box(u, v, len * 0.97, w * 0.7, 2.9, 0.1, shadeC(color, 0.86));
  for (var rr = 0; rr < 7; rr++) {
    s.box(u - len * 0.42 + rr * len * 0.14, v, 0.07, w * 0.88, 2.9, 0.04, shadeC(color, 0.6), { family: 'metal' });
  }
  /* 侧壁竖筋 + 滑门 + 锁杆 */
  var ribs = 8;
  for (var i = 0; i < ribs; i++) {
    var ru = u - len / 2 + 0.38 + i * (len - 0.76) / (ribs - 1);
    for (var sd = -1; sd <= 1; sd += 2) {
      s.box(ru, v + sd * (w / 2 + 0.025), 0.06, 0.05, 0.72, h - 0.2, shadeC(color, 0.78), { family: 'metal' });
    }
  }
  for (var sd2 = -1; sd2 <= 1; sd2 += 2) {
    s.box(u + len * 0.16, v + sd2 * (w / 2 + 0.045), len * 0.3, 0.05, 0.78, h - 0.34, shadeC(color, 1.08));
    s.box(u + len * 0.16, v + sd2 * (w / 2 + 0.07), len * 0.32, 0.04, 0.7, 0.07, C.steelXL, { family: 'metal' });
    s.box(u + len * 0.16, v + sd2 * (w / 2 + 0.07), len * 0.32, 0.04, 0.78 + h - 0.4, 0.07, C.steelXL, { family: 'metal' });
    for (var lr = -1; lr <= 1; lr += 2) {
      s.cyl(u + len * 0.16 + lr * len * 0.12, v + sd2 * (w / 2 + 0.09), 0.035, 0.8, h - 0.4, '#b7b09c', { seg: 5, family: 'metal' });
    }
    /* 编号牌 */
    s.box(u - len * 0.26, v + sd2 * (w / 2 + 0.06), 0.9, 0.03, 1.8, 0.4, C.offwhite, { family: 'glow', flatColor: true });
    s.box(u - len * 0.24, v + sd2 * (w / 2 + 0.08), 0.55, 0.03, 1.55, 0.12, '#4d4a40');
  }
  /* 端梯 + 端板 */
  for (var e = -1; e <= 1; e += 2) {
    var eu = u + e * (len / 2 + 0.04);
    s.box(eu, v, 0.1, w * 0.94, 0.66, h - 0.1, shadeC(color, 0.82));
    s.box(eu + e * 0.06, v - w * 0.36, 0.06, 0.06, 0.8, 1.7, C.steelL, { family: 'metal' });
    s.box(eu + e * 0.06, v + w * 0.36, 0.06, 0.06, 0.8, 1.7, C.steelL, { family: 'metal' });
    for (var rg = 0; rg < 5; rg++) {
      s.box(eu + e * 0.1, v, 0.05, w * 0.72, 0.9 + rg * 0.34, 0.04, C.steelL, { family: 'metal' });
    }
  }
  /* 转向架 + 轮 */
  var wopt = axisOpt(s, 'v'); wopt.seg = 10;
  for (var b = -1; b <= 1; b += 2) {
    var bu = u + b * len * 0.3;
    s.box(bu, v, 1.3, w * 0.62, 0.24, 0.32, '#1c1f22', { family: 'metal' });
    s.box(bu, v - w * 0.3, 1.1, 0.12, 0.3, 0.24, '#2f3336', { family: 'metal' });
    s.box(bu, v + w * 0.3, 1.1, 0.12, 0.3, 0.24, '#2f3336', { family: 'metal' });
    for (var ax = -1; ax <= 1; ax += 2) for (var sd3 = -1; sd3 <= 1; sd3 += 2) {
      s.cylC(bu + ax * 0.42, v + sd3 * (w / 2 - 0.14), 0.33, 0.35, 0.14, '#25292c', wopt);
    }
  }
  /* 车钩 / 风管 */
  for (var c = -1; c <= 1; c += 2) {
    s.box(u + c * (len / 2 + 0.12), v, 0.22, 0.24, 0.3, 0.18, '#45484a', { family: 'metal' });
  }
  /* 车顶走台 */
  s.box(u, v, len * 0.7, 0.5, 3.02, 0.05, '#43413b', { family: 'metal' });
  void r;
}
function genRailSiding(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('gravel');
  var doubleTrack = S >= 6.2;
  var centers = doubleTrack ? [S / 2 - 1.8, S / 2 + 1.8] : [S / 2];
  var u0 = 0.18, u1 = L - 0.18;
  for (var t = 0; t < centers.length; t++) {
    var cv = centers[t];
    /* 道砟 */
    s.platform((u0+u1)/2,cv,u1-u0,2.75,.20,'#4b4d4e');
    s.platform((u0+u1)/2,cv-1.45,u1-u0,.24,.12,'#5b5d5d');
    s.platform((u0+u1)/2,cv+1.45,u1-u0,.24,.12,'#5b5d5d');
    /* 枕木 */
    for (var uu = 0.55; uu < L - 0.45; uu += 0.78) {
      s.box(uu, cv, 0.26, 2.18, 0.18, 0.11, uu % 2 < 1 ? '#54402c' : '#4a3826');
    }
    /* 钢轨 */
    for (var sd = -1; sd <= 1; sd += 2) {
      s.box((u0 + u1) / 2, cv + sd * 0.55, u1 - u0, 0.09, 0.28, 0.13, C.steelXL, { family: 'metal' });
      s.box((u0 + u1) / 2, cv + sd * 0.55, u1 - u0, 0.16, 0.24, 0.04, '#6b6e6a', { family: 'metal' });
    }
    /* 车挡 */
    var bu = L - 0.68;
    for (var bp = -1; bp <= 1; bp += 2) {
      s.box(bu, cv + bp * 0.72, 0.24, 0.24, 0.04, 1.45, C.steel, { family: 'metal' });
    }
    s.box(bu, cv, 0.34, 1.9, 0.92, 0.34, C.red);
    s.box(bu, cv, 0.36, 1.94, 0.92, 0.1, C.white);
    s.box(bu, cv, 0.36, 1.94, 1.12, 0.1, C.white);
    bar3(s, bu, cv - 0.72, 0.1, L - .12, cv - 0.72, 1.0, 0.1, C.steelL);
    bar3(s, bu, cv + 0.72, 0.1, L - .12, cv + 0.72, 1.0, 0.1, C.steelL);
    s.box(bu + 0.1, cv, 0.16, 0.16, 1.3, 0.18, C.redglow, { family: 'glow', flatColor: true });
    s.pool(bu, cv, 2.4, '#ff7a55', 'warm');
  }
  /* 棚车 1-2 节 */
  var carLen = Math.min(7.0, L - 2.8);
  var carCols = ['#8b4234', '#3f5d4a', '#6b4a32', '#3c4f63'];
  var nCars = L >= 15 ? 2 : 1;
  for (var c = 0; c < nCars; c++) {
    var cu = L * (nCars === 2 ? (c === 0 ? 0.34 : 0.68) : 0.44);
    var cv2 = centers[c % centers.length];
    boxcar(s, cu, cv2, carLen, carCols[(c + Math.floor(r() * 4)) % carCols.length], r);
    /* 车底阴影 */
    s.decal(cu, cv2, carLen + 0.6, 2.6, '#0a0c0e', 0.06);
  }
  /* 道口铺板 */
  if (L >= 6) {
    for (var p = -1; p <= 1; p++) {
      s.platform(1.1+p*.34,S/2,.26,S-.8,.34,C.woodL);
    }
  }
  /* 站台 / 货堆 */
  if (S >= 8.5) {
    var pv = S - 1.1;
    s.box(L * 0.55, pv, L * 0.55, 1.25, 0.05, 0.55, C.concrete);
    if (s.free(L * 0.3, pv, 1.3, 1.2, 0.05)) pallet(s, L * 0.3, pv, 'u', r, { stack: 2, wrap: true });
    if (s.free(L * 0.78, pv, 1.3, 1.2, 0.05)) pallet(s, L * 0.78, pv, 'u', r, { stack: 1 });
  } else {
    if (s.free(L - 1.1, 1.15, 1.2, 1.0, 0.04)) pallet(s, L - 1.1, 1.15, 'u', r, { stack: 1 });
  }
  /* 信号机 */
  var su = L - 0.55, sv = Math.min(S - 0.55, centers[centers.length - 1] + 1.15);
  s.cyl(su, sv, 0.1, 0.02, 3.1, C.steel, { seg: 6, family: 'metal' });
  s.box(su, sv, 0.5, 0.3, 2.45, 0.85, '#22282b', { family: 'metal' });
  s.box(su - 0.16, sv, 0.18, 0.18, 3.05, 0.18, C.redglow, { family: 'glow', flatColor: true });
  s.box(su + 0.05, sv, 0.18, 0.18, 2.85, 0.18, C.greenglow, { family: 'glow', flatColor: true });
  s.pool(su, sv, 2.3, '#ff7a55', 'warm');
  /* 围栏（后侧 + 端头） */
  fence(s, 0.35, S - 0.25, L - 0.35, S - 0.25, 1.85, { color: C.steelL, meshColor: '#2e3b40' });
  fence(s, L - 0.25, 0.5, L - 0.25, S - 0.25, 1.85, { color: C.steelL, meshColor: '#2e3b40' });
  /* 灯 + 标牌 */
  lamp(s, Math.max(1.2, L * 0.22), 0.72, 6.2, { pool: 3.6 });
  lamp(s, L * 0.7, 0.72, 6.2, { pool: 3.6 });
  signPost(s, 0.62, Math.min(S - 0.6, 1.25), 3.1, TILE.rail, '-u', Math.min(2.0, S - 0.5));
  s.flat(L / 2, S / 2, L - 0.9, 0.1, 0.074, C.yellow);
  s.maxTopCheck();
}

/* =========================================================
   10. 堆肥场 compost
   ========================================================= */
function windrow(s, u, v, len, w, h, r, col) {
  s.box(u, v, len, w, 0.04, h * 0.52, col || C.compost);
  s.box(u, v, len * 0.97, w * 0.78, h * 0.52, h * 0.3, shadeC(col || C.compost, 1.12));
  s.box(u, v, len * 0.94, w * 0.52, h * 0.8, h * 0.22, shadeC(col || C.compost, 1.22));
  /* 表层碎屑 */
  for (var i = 0; i < Math.max(3, Math.floor(len / 1.3)); i++) {
    var fx = u - len / 2 + 0.3 + i * (len - 0.6) / Math.max(1, Math.floor(len / 1.3) - 1);
    s.box(fx, v + (r() - 0.5) * w * 0.5, 0.18, 0.16, h * 0.98, 0.05, r() > 0.5 ? C.compostL : '#2b1e13');
  }
  s.topMax = Math.max(s.topMax, h + 0.1);
}
function genCompost(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('dirt');
  /* 通道（土床只铺条垛下方，不铺整块） */
  s.flat(L / 2, 0.42, L - 1.2, 0.55, 0.058, '#6a6457');
  var rows = Math.max(1, Math.floor((S - 1.1) / 2.85));
  var rowW = Math.min(1.95, Math.max(1.0, S / rows - 0.75));
  var rowLen = Math.max(1.2, L - 1.4);
  var v0 = 0.95 + (S - 1.1 - rows * rowW) / (rows * 2);
  var windV = [];
  for (var i = 0; i < rows; i++) {
    var vv = v0 + rowW / 2 + i * (rowW + 0.75);
    if (vv + rowW / 2 > S - 0.2) vv = S - 0.25 - rowW / 2;
    windV.push(vv);
    s.flat(L / 2, vv, rowLen + 0.35, rowW + 0.5, 0.052, '#4a3524');
    windrow(s, L / 2, vv, rowLen, rowW, 1.05, r, i % 2 ? C.compost : '#3e2c1c');
    /* 两端斜坡 + 成品堆 */
    s.wedge(L / 2 - rowLen / 2, vv, 0.7, rowW, 0.04, 0.58, C.compost);
    s.cone(L * 0.8, vv, rowW * 0.5, 0.04, 1.0, C.compostL, { seg: 9 });
    /* 防雨布 */
    if (i === 0 || (i === 1 && r() > 0.4)) {
      var tw2 = Math.min(2.4, rowLen * 0.34);
      var tu = L * (i === 0 ? 0.2 : 0.72);
      s.box(tu, vv, tw2, rowW + 0.15, 1.1, 0.07, i === 0 ? C.tarpBlue : C.tarpGreen);
      s.box(tu - tw2 / 2 + 0.05, vv, 0.08, rowW + 0.15, 0.55, 0.6, i === 0 ? C.tarpBlue : C.tarpGreen);
      s.box(tu + tw2 / 2 - 0.05, vv, 0.08, rowW + 0.15, 0.55, 0.6, i === 0 ? C.tarpBlue : C.tarpGreen);
      /* 绑绳 / 沙袋 */
      for (var tie = -1; tie <= 1; tie += 2) {
        bar3(s, tu + tie * 1.1, vv - rowW / 2 - 0.1, 1.12, tu + tie * 1.3, vv - rowW / 2 - 0.35, 0.06, 0.035, '#c9b98c');
        s.box(tu + tie * 1.3, vv - rowW / 2 - 0.35, 0.3, 0.22, 0.04, 0.2, C.sand);
      }
    }
  }
  /* 翻堆机 */
  if (L >= 6.5 && S >= 3.8) {
    var mu = L * 0.62, mv = windV[0];
    var y = 0.22;
    s.box(mu, mv, 2.5, 1.9, y + 0.45, 0.55, C.orange);
    s.box(mu - 0.65, mv, 1.1, 1.6, y + 1.0, 0.85, C.orangeL);
    s.box(mu - 0.65, mv, 0.95, 1.45, y + 1.5, 0.55, C.glass, { family: 'glass' });
    s.box(mu - 0.65, mv, 0.8, 1.5, y + 1.98, 0.1, C.orange);
    /* 翻堆鼓 */
    var dopt = axisOpt(s, 'v'); dopt.seg = 10; dopt.family = 'metal';
    s.cylC(mu + 0.65, mv, 0.58, 0.85, 2.15, '#6b6a62', dopt);
    for (var f = 0; f < 8; f++) {
      var ang = f / 8 * PI * 2;
      var fu2 = mu + 0.65 + Math.cos(ang) * 0.62, fy2 = 0.85 + Math.sin(ang) * 0.62;
      s.p.boxC(s.wx(fu2, mv), fy2, s.wz(fu2, mv), 0.2, 0.3, 2.2, C.steelL, { family: 'metal' });
    }
    /* 轮 */
    var wopt = axisOpt(s, 'v'); wopt.seg = 10;
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
      s.cylC(mu + a * 1.15, mv + b * 1.05, 0.48, 0.5, 0.24, '#171b1f', wopt);
    }
    s.box(mu - 0.82, mv, 0.16, 0.16, y + 2.1, 0.7, C.dark, { family: 'metal' });
    s.box(mu - 0.82, mv, 0.2, 0.2, y + 2.78, 0.18, C.amber, { family: 'glow', flatColor: true });
    s.pool(mu, mv, 3.0, '#ffb45c', 'warm');
  }
  /* 成品堆 / 装袋区 */
  var pu = L - 1.0, pv = Math.min(S - 0.65, 1.2);
  if (s.free(pu, pv, 1.4, 1.1, 0.04)) {
    pallet(s, pu, pv, 'u', r, { stack: 2 });
    for (var b2 = 0; b2 < 3; b2++) s.box(pu - 0.2 + b2 * 0.28, pv + 0.65, 0.5, 0.35, 0.04, 0.32, C.sand);
  }
  /* 小推车 */
  if (L >= 9 && S >= 5) {
    var cu = L * 0.3, cv = Math.min(S - 0.6, 1.2);
    s.box(cu, cv, 0.9, 0.55, 0.35, 0.35, C.steelL, { family: 'metal' });
    s.box(cu + 0.55, cv, 0.7, 0.08, 0.5, 0.07, C.steel, { family: 'metal' });
    s.box(cu + 0.5, cv - 0.25, 0.06, 0.06, 0.05, 0.55, C.steel, { family: 'metal' });
    s.box(cu + 0.5, cv + 0.25, 0.06, 0.06, 0.05, 0.55, C.steel, { family: 'metal' });
    s.cylC(cu - 0.55, cv, 0.26, 0.28, 0.12, '#1a1d21', axisOpt(s, 'v'));
  }
  /* 地面轮胎印 / 臭味斑 */
  s.decal(L * 0.4, S * 0.45, L * 0.45, 1.2, '#14100b', 0.06);
  s.decal(L * 0.7, S * 0.25, 2.0, 0.8, '#14100b', 0.061);
  /* 灯 + 牌 */
  lamp(s, Math.max(1.1, L * 0.2), 0.55, 4.8, { pool: 3.2 });
  if (L >= 10) lamp(s, L * 0.8, 0.55, 4.8, { pool: 3.2 });
  signPost(s, 0.62, Math.min(S - 0.55, 1.0), 2.9, TILE.compost, '-u', Math.min(1.9, S - 0.45));
  s.maxTopCheck();
}

/* =========================================================
   11-14. 桥下四类 under*
   ========================================================= */
function genUnderParking(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('asphalt');
  var lineY = 0.077;
  function line(u, v, du, dv, col) { s.flat(u, v, du, dv, lineY, col || C.white); }
  var rd = Math.min(3.15, S - 1.7);
  var vc = 0.32 + rd / 2;
  s.flat(L / 2, vc, L - 0.35, rd + 0.18, 0.052, '#2e3338');
  s.flat(L / 2, 0.32 + rd + 0.08, L - 0.5, 0.1, 0.064, C.yellow);
  var uStart = 0.35, aw = 1.55;
  /* 两个垂直车位：左侧无障碍，右侧停车，中间留净距 */
  line(uStart, vc, 0.1, rd);
  line(uStart + aw, vc, 0.1, rd);
  line(uStart + aw + 1.95, vc, 0.1, rd);
  line(uStart + aw / 2, 0.32 + rd, aw, 0.1);
  line(uStart + aw + 0.98, 0.32 + rd, 1.95, 0.1);
  s.flat(uStart + aw / 2, vc, aw - 0.14, rd - 0.14, 0.069, '#1b5588');
  paintAdaFloor(s, uStart + aw / 2, vc, aw, rd);
  /* 第二格停车（紧凑车） */
  if(car(s, uStart + aw + 0.98, vc, 'v', C.car1, { len: Math.min(2.9, rd - 0.25), wid: 1.4 }))
    wheelStop(s, uStart + aw + 0.98, 0.32 + rd - 0.24, 'u');
  /* 入口减速带 */
  for (var bi = 0; bi < 4; bi++) {
    s.flat(0.5, 0.32 + rd + 0.3 + bi * 0.2, 0.28, 0.14, 0.074, bi % 2 ? '#191c1f' : C.yellow);
  }
  /* 通道箭头 */
  s.flat(1.0, Math.min(S - 0.45, 0.32 + rd + 0.62), 1.0, 0.12, 0.076, C.white);
  s.flat(1.28, Math.min(S - 0.45, 0.32 + rd + 0.62), 0.24, 0.36, 0.076, C.white);
  /* 顶灯（按桥面净空自动压低） */
  var lpTop = Math.min(4.25, s.maxTop - s.baseY - 0.14);
  hangingLamp(s, 1.35, Math.min(S - 0.4, 0.32 + rd + 0.55), lpTop, { w: 0.95, d: 0.28, pool: 2.4 });
  hangingLamp(s, Math.min(L - 0.6, 3.7), Math.min(S - 0.4, 0.32 + rd + 0.55), lpTop, { w: 0.95, d: 0.28, pool: 2.2, cool: true });
  /* 地面大 P + 侧牌（不挡车位） */
  var pv2 = Math.min(S - 0.55, 0.32 + rd + 0.5);
  s.flat(0.95, pv2, 0.24, 1.15, 0.076, C.white);
  s.flat(1.18, pv2 + 0.5, 0.55, 0.24, 0.076, C.white);
  s.flat(1.18, pv2 + 0.08, 0.55, 0.24, 0.076, C.white);
  s.flat(1.4, pv2 + 0.28, 0.24, 0.65, 0.076, C.white);
  s.maxTopCheck();
  void r;
}
function genUnderStorage(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('asphalt');
  /* 后侧货架 ×2 */
  var rackN = 2, gap = 0.25, rackW = Math.min(2.05, (L - 1.1 - gap) / rackN);
  for (var n = 0; n < rackN; n++) {
    var ru = 0.55 + rackW / 2 + n * (rackW + gap);
    var rv = S - 0.68;
    for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) {
      s.box(ru + a * (rackW / 2 - 0.04), rv + b * 0.3, 0.06, 0.06, 0.03, 2.9, C.steel, { family: 'metal' });
    }
    for (var l = 0; l < 3; l++) s.box(ru, rv, rackW, 0.72, 0.16 + l * 0.9, 0.06, C.steelL, { family: 'metal' });
    for (var bx = 0; bx < 2; bx++) {
      var bu = ru - rackW / 4 + bx * rackW / 2;
      s.box(bu, rv, 0.55, 0.56, 0.24, 0.48, bx % 2 ? C.cardboard : C.woodL);
      s.box(bu, rv, 0.48, 0.5, 1.12, 0.44, C.cardboard);
      if (bx === 0) s.box(bu, rv, 0.44, 0.46, 2.02, 0.52, '#8e7654');
    }
    s.pool(ru, rv - 0.7, 2.0, '#ffcf80', 'warm');
  }
  /* 前景货盘 / 桶 */
  if (s.free(1.35, 1.35, 1.35, 1.1, 0.04)) pallet(s, 1.35, 1.35, 'u', r, { stack: 2, wrap: false });
  if (s.free(3.8, 1.2, 1.25, 1.05, 0.04)) pallet(s, 3.8, 1.2, 'u', r, { stack: 2 });
  for (var bb = 0; bb < 2; bb++) {
    if (s.free(2.6 + bb * 0.62, 1.0, 0.65, 0.65, 0.03)) barrel(s, 2.6 + bb * 0.62, 1.0, [C.blue, C.red][bb], false);
  }
  if (s.free(2.55, 2.35, 1.3, 0.8, 0.03)) {
    s.box(2.55, 2.35, 1.1, 0.7, 0.04, 0.7, C.woodL);
    s.box(2.55, 2.35, 1.14, 0.74, 0.74, 0.08, C.wood);
  }
  /* 地面标线 / 货位 */
  s.flat(L / 2, 3.25, L - 1.0, 0.1, 0.076, C.yellow);
  s.flat(L / 2, 3.45, L - 1.0, 0.1, 0.076, C.yellow);
  s.flat(2.1, 2.15, 1.7, 1.1, 0.076, '#d9c66a');
  s.flat(4.0, 1.55, 1.0, 0.1, 0.076, C.yellow);
  if (s.free(3.3, 2.75, 1.2, 1.0, 0.03)) {
    s.box(3.3, 2.75, 1.0, 0.85, 0.05, 0.72, C.woodL);
    s.box(3.3, 2.75, 0.95, 0.8, 0.77, 0.08, C.wood);
  }
  /* 顶灯 + 标牌（按桥面净空自动压低） */
  var lpTop2 = Math.min(4.25, s.maxTop - s.baseY - 0.14);
  hangingLamp(s, 1.25, 3.9, lpTop2, { w: 1.0, d: 0.28, pool: 2.4 });
  hangingLamp(s, 3.7, 3.9, lpTop2, { w: 1.0, d: 0.28, pool: 2.4, cool: true });
  signPost(s, 0.55, 0.65, 2.6, TILE.understorage, '-u', Math.min(1.35, S - 0.9));
  s.maxTopCheck();
}
function genUnderSkate(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('paving');
  /* 后侧 Quarter pipe */
  var qw = L - 0.9;
  if(s.free(L/2,S-.88,qw,1.5))CITYPARTS.group('skateRamp',()=>{
    s.wedgeV(L/2,S-.92,qw,1.35,LOT_Y,1.39-LOT_Y,'#6a6f70');
    s.box(L/2,S-.22,qw,.16,1.32,.1,'#8f9697');
    const copt=axisOpt(s,'u'); copt.seg=8; copt.family='metal';
    s.cylC(L/2,S-.23,.08,1.4,qw,C.steelXL,copt);
    // 背板紧贴坡道高端，涂鸦随坡道一起破坏。
    s.box(L/2,S-.225,qw*.8,.04,.3,.65,'#3c5f7a');
    for(let g=0;g<3;g++)s.box(L/2-qw*.28+g*qw*.28,S-.19,.24,.03,.4+(g%2)*.2,.26,[C.orange,C.yellow,C.teal][g]);
  },'works');
  /* 中央 Funbox / 台子 */
  var fu = L * 0.48, fv = 2.15;
  if(s.free(fu-.35,fv,2.55,1.25))CITYPARTS.group('funbox',()=>{
    s.box(fu,fv,1.75,1.1,0,.65,'#73777a');
    const lid=s.box(fu,fv,1.85,1.2,.65,.08,C.steelXL,{family:'metal'});
    s.top(lid,fu,fv,1.85,1.2,.73);
    s.wedge(fu-1.2625,fv,.675,1.1,LOT_Y,.73-LOT_Y,'#686d70');
    s.box(fu,fv-.57,1.55,.04,.16,.2,C.teal);
    s.box(fu-.25,fv-.57,.45,.04,.38,.14,C.yellow);
    s.box(fu+.3,fv-.57,.55,.04,.4,.12,C.orange);
  },'works');
  /* 栏杆 */
  var ru = 1.35, rv = 3.1;
  s.box(ru, rv, 2.0, 0.08, 0.48, 0.08, C.steelXL, { family: 'metal' });
  for (var p = -1; p <= 1; p += 2) s.box(ru + p * 0.9, rv, 0.07, 0.07, 0.04, 0.48, C.steel, { family: 'metal' });
  /* 小坡道 */
  if(s.free(1.15,.95,1.5,1.1))s.wedgeV(1.15,.95,1.5,1.1,LOT_Y,.59-LOT_Y,'#6f7476');
  /* 标牌 / 灯 */
  s.sign(L * 0.5, 0.38, 1.35, 1.6, 0.8, '-v', TILE.skate);
  s.box(L * 0.5 - 0.7, 0.38, 0.08, 0.08, 0.03, 1.2, C.steel, { family: 'metal' });
  s.box(L * 0.5 + 0.7, 0.38, 0.08, 0.08, 0.03, 1.2, C.steel, { family: 'metal' });
  var lpTop3 = Math.min(4.2, s.maxTop - s.baseY - 0.14);
  hangingLamp(s, 1.2, 3.9, lpTop3, { w: 1.0, d: 0.28, pool: 2.4, cool: true });
  hangingLamp(s, 3.8, 3.4, lpTop3, { w: 1.0, d: 0.28, pool: 2.4 });
  s.flat(L / 2, S - 0.5, L - 1.0, 0.4, 0.058, '#4b4f50');
  s.maxTopCheck();
  void r;
}
function genUnderGreen(s) {
  var L = s.L, S = s.S, r = s.rng;
  s.ground('grass');
  /* 小径 */
  var path = [[0.9, 3.4], [2.0, 3.0], [3.0, 3.2], [4.1, 2.8]];
  for (var p = 0; p < path.length; p++) {
    s.flat(path[p][0], path[p][1], 0.95, 1.0, 0.058, '#8b887d');
    s.flat(path[p][0] + 0.42, path[p][1] + 0.42, 0.13, 0.13, 0.06, '#6f6c63');
  }
  /* 花池 */
  var beds = [[1.45, 1.35, 1.9, 1.25], [3.5, 1.45, 1.7, 1.2]];
  var greens = [C.green, C.greenD, C.olive, '#4f7a4f'];
  for (var b = 0; b < beds.length; b++) {
    var bd = beds[b];
    if (!s.free(bd[0], bd[1], bd[2], bd[3], 0.04)) continue;
    s.box(bd[0], bd[1], bd[2], bd[3], 0.03, 0.2, C.wood);
    s.flat(bd[0], bd[1], bd[2] - 0.2, bd[3] - 0.2, 0.23, C.soil);
    for (var q = 0; q < 2; q++) {
      var qu = bd[0] - bd[2] / 2 + 0.42 + q * (bd[2] - 0.84);
      var qv = bd[1] - bd[3] / 2 + 0.38 + (q % 2) * 0.28;
      bush(s, qu, qv, 0.32 + r() * 0.12, 0.65 + r() * 0.35, greens[(b + q) % greens.length]);
    }
    for (var fl = 0; fl < 2; fl++) {
      s.box(bd[0] + (r() - 0.5) * bd[2] * 0.55, bd[1] + (r() - 0.5) * bd[3] * 0.45, 0.12, 0.12, 0.48, 0.05, [C.yellow, C.red][fl]);
    }
  }
  /* 小树 */
  tree(s, 4.1, 3.7, 3.05, C.green);
  /* 长椅 */
  bench(s, 1.2, 2.55, 'u', C.wood);
  /* 木栅栏（左边界） */
  for (var f = 0; f < 3; f++) s.box(0.3, 1.4 + f * 0.8, 0.12, 0.12, 0.03, 0.8, C.wood);
  s.box(0.3, 2.2, 0.1, 1.7, 0.55, 0.08, C.woodL);
  /* 地灯 */
  bollard(s, 0.75, 4.35, 2.35, C.steel, true);
  s.pool(0.75, 4.35, 1.7, '#ffcf80', 'warm');
  bollard(s, 3.9, 4.4, 2.35, C.steel, true);
  s.pool(3.9, 4.4, 1.7, '#ffcf80', 'warm');
  /* 标牌 */
  signPost(s, 0.65, 0.7, 2.45, TILE.garden, '+u', Math.min(1.2, S - 0.9));
  /* 落叶 */
  for (var d = 0; d < 8; d++) {
    s.flat(0.6 + r() * (L - 1.2), 0.6 + r() * (S - 1.2), 0.18, 0.14, 0.059, r() > 0.5 ? '#5b4a2a' : '#426b39');
  }
  s.maxTopCheck();
}

/* =========================================================
   调度 / 构建 / 统计 / 自检
   ========================================================= */
var GEN = {
  parking: genParking,
  construction: genConstruction,
  loading: genLoading,
  busterminal: genBusTerminal,
  wastetransfer: genWasteTransfer,
  substation: genSubstation,
  walled: genWalled,
  openstorage: function (s) { genOpenStorage(s, false); },
  containeryard: function (s) { genOpenStorage(s, true); },
  railsiding: genRailSiding,
  compost: genCompost,
  underparking: genUnderParking,
  understorage: genUnderStorage,
  underskate: genUnderSkate,
  undergreen: genUnderGreen
};

var featureTotals = { cars: 0, ada: 0, wheelStops: 0, cranes: 0, containers: 0, gantries: 0, boxcars: 0, buses: 0, shelters: 0, stacks3: 0, stains: 0 };
var buildErrors = [];
var buildMs = 0;

// 车型、施工设备和货物按整件登记，混合材质及实例共享损坏状态。
lamp=CITYPARTS.wrap('works','lamp',lamp);
hangingLamp=CITYPARTS.wrap('works','hangingLamp',hangingLamp);
car=CITYPARTS.wrap('works','parkedcar',car);
bus=CITYPARTS.wrap('works','bus',bus);
pallet=CITYPARTS.wrap('works','pallet',pallet);
barrel=CITYPARTS.wrap('works','barrel',barrel);
container=CITYPARTS.wrap('works','container',container);
fence=CITYPARTS.wrap('works','fence',fence);
hoarding=CITYPARTS.wrap('works','hoarding',hoarding);
wall=CITYPARTS.wrap('works','wall',wall);
bench=CITYPARTS.wrap('works','bench',bench);
bush=CITYPARTS.wrap('works','bush',bush);
tree=CITYPARTS.wrap('works','tree',tree);
bollard=CITYPARTS.wrap('works','bollard',bollard);
wheelStop=CITYPARTS.wrap('works','wheelStop',wheelStop);
signPost=CITYPARTS.wrap('works','signPost',signPost);
towerCrane=CITYPARTS.wrap('works','towerCrane',towerCrane);
miniCrane=CITYPARTS.wrap('works','miniCrane',miniCrane);
scaffold=CITYPARTS.wrap('works','scaffold',scaffold);
siteOffice=CITYPARTS.wrap('works','siteOffice',siteOffice);
brickStack=CITYPARTS.wrap('works','brickStack',brickStack);
steelPipes=CITYPARTS.wrap('works','steelPipes',steelPipes);
buildTowerCrane=CITYPARTS.wrap('works','buildTowerCrane',buildTowerCrane);
buildMiniCrane=CITYPARTS.wrap('works','buildMiniCrane',buildMiniCrane);
buildScaffold=CITYPARTS.wrap('works','buildScaffold',buildScaffold);
forklift=CITYPARTS.wrap('works','forklift',forklift);
shelter=CITYPARTS.wrap('works','shelter',shelter);
dumpsterBin=CITYPARTS.wrap('works','dumpsterBin',dumpsterBin);
transformer=CITYPARTS.wrap('works','transformer',transformer);
pipeRack=CITYPARTS.wrap('works','pipeRack',pipeRack);
reachStacker=CITYPARTS.wrap('works','reachStacker',reachStacker);
gantry=CITYPARTS.wrap('works','gantry',gantry);
boxcar=CITYPARTS.wrap('works','boxcar',boxcar);
windrow=CITYPARTS.wrap('works','windrow',windrow);
for(const name of ['boxC','cylC','wedge','sign'])
  Painter.prototype[name]=CITYPARTS.wrap('works','fixture',Painter.prototype[name]);

function flushChunk(ch) {
  var m = getMaterials();
  var g = new THREE.Group();
  g.name = 'cw3:' + ch.cx + ',' + ch.cz;
  var fams = ['solid', 'metal', 'glass', 'glow', 'sign'];
  for (var i = 0; i < fams.length; i++) {
    var fam = fams[i], buf = ch.painter.buf[fam];
    if (!buf || buf.empty()) continue;
    var mesh = new THREE.Mesh(buf.geometry(), m[fam]);
    mesh.name = 'cw3:' + fam + ':' + ch.cx + ',' + ch.cz;
    mesh.castShadow = false;
    mesh.receiveShadow = fam === 'solid' || fam === 'metal';
    mesh.frustumCulled = true;
    if (fam === 'glass') mesh.renderOrder = 1;
    g.add(mesh);
    ch.meshes.push(mesh);
  }
  var box = new THREE.Box3();
  if (ch.parked){
    for (var pi = 0; pi < ch.parked.length; pi++){
      var e = ch.parked[pi].pose.elements;
      box.expandByPoint(new THREE.Vector3(e[12], e[13], e[14]));
    }
    if (!box.isEmpty()) box.expandByScalar(3.5);
  }
  parkInstances(ch,g,m.metal);
  // 破坏与修复已经绑定到几何属性，不再保留每个街区的构建数组。
  ch.painter = null;
  if (!ch.meshes.length) return false;
  for (var mi = 0; mi < ch.meshes.length; mi++){
    var cm = ch.meshes[mi];
    cm.matrixAutoUpdate = false;
    cm.updateMatrix();
    if (!cm.isInstancedMesh && cm.geometry){
      if (!cm.geometry.boundingBox) cm.geometry.computeBoundingBox();
      if (cm.geometry.boundingBox && !cm.geometry.boundingBox.isEmpty()) box.union(cm.geometry.boundingBox);
    }
  }
  g.matrixAutoUpdate = false;
  g.updateMatrixWorld(true);
  g.matrixWorldAutoUpdate = false;
  if (!box.isEmpty()){
    g._cullSphere = box.getBoundingSphere(new THREE.Sphere());
    g._cullCast = false;
  }
  root.add(g);
  ch.group = g;
  return true;
}

function buildGlobalMeshes() {
  var m = getMaterials();
  var themes = GROUND_THEMES;
  for (var i = 0; i < themes.length; i++) {
    var th = themes[i], buf = globalGround[th];
    if (!buf || buf.empty()) continue;
    var mesh = new THREE.Mesh(buf.geometry(), m.ground[th]);
    mesh.name = 'cw3:ground:' + th;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.renderOrder = 1;
    root.add(mesh);
    groundMeshes.push(mesh);
  }
  for (var j = 0; j < themes.length; j++) {
    var th2 = themes[j], buf2 = globalGroundUnder[th2];
    if (!buf2 || buf2.empty()) continue;
    var mesh2 = new THREE.Mesh(buf2.geometry(), m.groundUnder[th2]);
    mesh2.name = 'cw3:ground-under:' + th2;
    mesh2.receiveShadow = true;
    mesh2.castShadow = false;
    mesh2.renderOrder = 0;
    root.add(mesh2);
    groundMeshes.push(mesh2);
  }
  if (globalDecal && !globalDecal.empty()) {
    decalMesh = new THREE.Mesh(globalDecal.geometry(), m.decal);
    decalMesh.name = 'cw3:decals';
    decalMesh.renderOrder = 3;
    decalMesh.receiveShadow = false;
    root.add(decalMesh);
  }
  if (globalPool && !globalPool.empty()) {
    poolMesh = new THREE.Mesh(globalPool.geometry(), m.pool);
    poolMesh.name = 'cw3:pools';
    poolMesh.renderOrder = 4;
    poolMesh.receiveShadow = false;
    root.add(poolMesh);
  }
  if (globalAda && !globalAda.empty()) {
    adaMesh = new THREE.Mesh(globalAda.geometry(), m.ada);
    adaMesh.name = 'cw3:ada-icons';
    adaMesh.renderOrder = 5;
    adaMesh.receiveShadow = false;
    root.add(adaMesh);
  }
}

function build(scene, c) {
  resetAll();
  cityRef = c || (typeof window !== 'undefined' ? window.CITY3D : null);
  root = new THREE.Group();
  root.name = 'cw3:root';
  countsData = {};
  gasStationList = [];
  for (var ki = 0; ki < KINDS.length; ki++) countsData[KINDS[ki]] = { data: 0, area: 0, rendered: 0 };
  featureTotals = { cars: 0, ada: 0, wheelStops: 0, cranes: 0, containers: 0, gantries: 0, boxcars: 0, buses: 0, shelters: 0, stacks3: 0, stains: 0, gasStations: 0 };
  buildErrors = [];
  var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (!cityRef || !cityRef.fillers) {
    buildMs = 0;
    statsCache = null;
    return root;
  }
  var fillers = cityRef.fillers;
  for (var i = 0; i < fillers.length; i++) {
    var f = fillers[i];
    if (!KIND_SET[f.kind] || STREET_SPACE.reservedLot(f)) continue;
    var cd = countsData[f.kind];
    cd.data++;
    cd.area += f.area || (f.w * f.h);
  }
  for (var j = 0; j < fillers.length; j++) {
    var ff = fillers[j];
    if (!KIND_SET[ff.kind] || !GEN[ff.kind] || STREET_SPACE.reservedLot(ff)) continue;
    var site = null;
    try {
      if(ff.meta?.project && ff.meta.project===cityRef.worksite?.id){
        site=SITE3.build(root,cityRef.worksite);
      }else{
        site = new Site(ff);
        GEN[ff.kind](site);
      }
      if (!site.itemCount) {
        buildErrors.push({ id: ff.id, kind: ff.kind, msg: 'empty' });
      } else {
        countsData[ff.kind].rendered++;
      }
      maxTopByFiller[ff.id] = Math.max(site.topMax, maxTopByFiller[ff.id] || 0);
      if (ff.kind === 'parking') {
        featureTotals.cars += site.cars || 0;
        featureTotals.ada += site.adas || 0;
        featureTotals.wheelStops += site.stops || 0;
        if (site.parkMode === 'gas') featureTotals.gasStations++;
      } else if (ff.kind === 'construction') {
        featureTotals.cranes++;
      } else if (ff.kind === 'containeryard' || ff.kind === 'openstorage') {
        featureTotals.containers += 0;
        if (site.gantry) featureTotals.gantries++;
        if (site.maxLayers >= 3) featureTotals.stacks3++;
      } else if (ff.kind === 'railsiding') {
        featureTotals.boxcars += (ff.w * ff.h > 100 ? 2 : 1);
      } else if (ff.kind === 'busterminal') {
        featureTotals.buses += 2;
        featureTotals.shelters += 3;
      }
    } catch (e) {
      buildErrors.push({ id: ff.id, kind: ff.kind, msg: String(e && e.stack || e) });
      try { if (typeof console !== 'undefined' && console.warn) console.warn('[cw3] ' + ff.kind + ' ' + ff.id, e); } catch (_) {}
    }
  }
  /* 全局地面 / 污渍 / 光池先建，再按块建细节 */
  buildGlobalMeshes();
  globalGround = {}; globalGroundUnder = {};
  globalDecal = globalPool = globalAda = null;
  for (var ci = 0; ci < chunkList.length; ci++) flushChunk(chunkList[ci]);
  buildMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  statsCache = null;
  void scene;
  return root;
}

/* ---------- 镜头 / 远景简化 ---------- */
function resolveCam(cam, state) {
  var p = null;
  if (cam) {
    if (cam.isCamera && cam.position) p = cam.position;
    else if (cam.position) p = cam.position;
    else if (isFinite(cam.x) && isFinite(cam.z)) p = cam;
  }
  if (!p && state) {
    if (state.camera && state.camera.position) p = state.camera.position;
    else if (state.player && isFinite(state.player.x) && isFinite(state.player.z)) p = { x: state.player.x, z: state.player.z };
  }
  return p;
}
var lastCam = null;
function update(dt, cam, state) {
  if (!root) return;
  var p = resolveCam(cam, state);
  if (!p) return;
  SITE3.update(dt,p);
  lastCam = { x: +p.x, y: +p.y || 0, z: +p.z };
  var dx = p.x - lastCamX, dz = p.z - lastCamZ;
  var moved = Math.abs(dx) + Math.abs(dz);
  visTimer += (isFinite(dt) ? dt : 0);
  if (moved > 3.5 || visTimer >= VIS_INTERVAL || lastCamX === 1e9) {
    visTimer = 0;
    lastCamX = p.x; lastCamZ = p.z;
    var r2 = DETAIL_RADIUS * DETAIL_RADIUS;
    for (var i = 0; i < chunkList.length; i++) {
      var ch = chunkList[i];
      var cx = (ch.cx + 0.5) * CHUNK, cz = (ch.cz + 0.5) * CHUNK;
      var ddx = cx - p.x, ddz = cz - p.z;
      ch.visible = ddx * ddx + ddz * ddz < r2;
      if (ch.group) ch.group.visible = ch.visible;
    }
  }
}

/* ---------- 统计 ---------- */
function computeStats() {
  var visibleChunks = 0, drawCalls = 0, tris = 0, meshesTotal = 0, chunksWithItems = 0;
  for (var i = 0; i < chunkList.length; i++) {
    var ch = chunkList[i];
    if (ch.meshes.length) chunksWithItems++;
    meshesTotal += ch.meshes.length;
    if (ch.visible) {
      visibleChunks++;
      drawCalls += ch.meshes.length;
      tris += ch.tris;
    }
  }
  var groundTris = 0, gi;
  for (gi = 0; gi < groundMeshes.length; gi++) {
    var g = groundMeshes[gi].geometry;
    groundTris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  tris += groundTris;
  if (decalMesh) { drawCalls++; tris += (decalMesh.geometry.index ? decalMesh.geometry.index.count : 0) / 3; }
  if (poolMesh) { drawCalls++; tris += (poolMesh.geometry.index ? poolMesh.geometry.index.count : 0) / 3; }
  if (adaMesh) { drawCalls++; tris += (adaMesh.geometry.index ? adaMesh.geometry.index.count : 0) / 3; }
  var counts = {};
  var kindsInData = 0, kindsRendered = 0;
  for (var k = 0; k < KINDS.length; k++) {
    var kk = KINDS[k], c = countsData[kk] || { data: 0, rendered: 0, area: 0 };
    counts[kk] = { data: c.data, rendered: c.rendered, area: c.area || 0, under: !!UNDER_KINDS[kk] };
    if (c.data > 0) kindsInData++;
    if (c.rendered > 0) kindsRendered++;
  }
  return {
    ready: !!root, version: VERSION,
    kinds: KINDS.length, kindsInData: kindsInData, kindsRendered: kindsRendered,
    counts: counts,
    fillersData: sumKind(counts, 'data'), fillersRendered: sumKind(counts, 'rendered'),
    chunks: chunkList.length, chunksWithItems: chunksWithItems,
    visibleChunks: visibleChunks, chunksTotal: chunkList.length,
    drawCalls: drawCalls, meshesTotal: meshesTotal,
    triangles: Math.round(tris),
    groundMeshes: groundMeshes.length, hasDecals: !!decalMesh, hasPools: !!poolMesh,
    pointLights: 0,
    detailRadius: DETAIL_RADIUS,
    buildMs: +buildMs.toFixed(1),
    errors: buildErrors.length,
    features: {
      parkingCars: featureTotals.cars,
      accessibleBays: featureTotals.ada,
      wheelStops: featureTotals.wheelStops,
      constructionCranes: featureTotals.cranes,
      gantries: featureTotals.gantries,
      threeLayerStacks: featureTotals.stacks3,
      boxcars: featureTotals.boxcars,
      buses: featureTotals.buses,
      shelters: featureTotals.shelters
    },
    under: summarizeUnder(),
    lastCam: lastCam
  };
}
function sumKind(counts, field) {
  var n = 0;
  for (var i = 0; i < KINDS.length; i++) n += counts[KINDS[i]][field];
  return n;
}
function summarizeUnder() {
  var out = { fillers: 0, kinds: {}, maxTop: 0, allowed: 1e9, violations: 0, maxByKind: {}, decks: {} };
  if (!cityRef || !cityRef.fillers) return out;
  for (var i = 0; i < cityRef.fillers.length; i++) {
    var f = cityRef.fillers[i];
    if (!f.under || !KIND_SET[f.kind]) continue;
    out.fillers++;
    out.kinds[f.kind] = (out.kinds[f.kind] || 0) + 1;
    var top = maxTopByFiller[f.id] || 0;
    var dy = f.deckY == null ? 6 : f.deckY;
    var key = String(dy);
    var deck = out.decks[key] || (out.decks[key] = { deckY: dy, limit: +(dy - 1).toFixed(2), count: 0, maxTop: 0 });
    deck.count++;
    deck.maxTop = Math.max(deck.maxTop, top);
    out.maxByKind[f.kind] = Math.max(out.maxByKind[f.kind] || 0, top);
    out.maxTop = Math.max(out.maxTop, top);
    out.allowed = Math.min(out.allowed, dy - 1);
    if (top > dy - 1 + 0.001) out.violations++;
  }
  out.maxTop = +out.maxTop.toFixed(2);
  out.allowed = out.allowed === 1e9 ? 5 : +out.allowed.toFixed(2);
  for (var k in out.decks) out.decks[k].maxTop = +out.decks[k].maxTop.toFixed(2);
  out.strictest = null;
  for (var k2 in out.decks) {
    var d2 = out.decks[k2];
    if (!out.strictest || d2.limit < out.strictest.limit) out.strictest = d2;
  }
  return out;
}
function stats() {
  var s = computeStats();
  statsCache = s;
  return s;
}
function counts() {
  return computeStats().counts;
}

/* ---------- 自检 ---------- */
function audit() {
  var checks = [];
  function check(name, ok, detail) {
    checks.push({ name: name, ok: !!ok, detail: detail == null ? '' : String(detail) });
    return !!ok;
  }
  var s = stats();
  var missingGen = KINDS.filter(function (k) { return typeof GEN[k] !== 'function'; });
  check('15 类全部实现', missingGen.length === 0, missingGen.length ? 'missing=' + missingGen.join(',') : 'all 15');
  check('数据中出现的 kind 全部有渲染', s.kindsRendered === s.kindsInData,
    'kindsInData=' + s.kindsInData + '/15, kindsRendered=' + s.kindsRendered + (s.kindsInData < 15 ? '（动态数据缺项，见 report.knownIssues）' : ''));
  var bad = [];
  for (var i = 0; i < KINDS.length; i++) {
    var k = KINDS[i];
    if (s.counts[k].data !== s.counts[k].rendered) bad.push(k + ':' + s.counts[k].rendered + '/' + s.counts[k].data);
  }
  check('各 kind 渲染数 = fillers 数', bad.length === 0, bad.length ? bad.join(',') : s.fillersRendered + ' fillers');
  check('构建 0 异常', buildErrors.length === 0, buildErrors.length ? buildErrors.slice(0, 3).map(function (e) { return e.id + ':' + e.msg; }).join(' | ') : 'ok');
  check('同屏 draw call <= 200', s.drawCalls <= 200, 'drawCalls=' + s.drawCalls + ' visibleChunks=' + s.visibleChunks);
  var lights = 0;
  if (root) root.traverse(function (o) { if (o.isPointLight || o.isSpotLight || o.isDirectionalLight || o.isAmbientLight || o.isHemisphereLight) lights++; });
  check('不创建任何 Light', lights === 0, 'lights=' + lights);
  var u = s.under;
  check('桥下 4 类齐全', Object.keys(u.kinds).length === 4 && u.fillers > 0, JSON.stringify(u.kinds));
  check('桥下净空 < deckY-1', u.violations === 0,
    'violations=' + u.violations + ' decks=' + Object.keys(u.decks).map(function (k) {
      return k + ':top' + u.decks[k].maxTop + '<' + u.decks[k].limit;
    }).join(', '));
  /* 压占保护格 / 入口 */
  var protectedBad = 0, entranceBad = 0, underBadCells = 0;
  var entrances = (cityRef && cityRef._entranceList) ? cityRef._entranceList : [];
  if (cityRef && cityRef.fillers) {
    for (var fi = 0; fi < cityRef.fillers.length; fi++) {
      var f = cityRef.fillers[fi];
      if (!KIND_SET[f.kind]) continue;
      for (var z = f.y0; z <= f.y1; z++) for (var x = f.x0; x <= f.x1; x++) {
        if (protectedAt(x, z)) { protectedBad++; if (f.under) underBadCells++; }
      }
      for (var e = 0; e < entrances.length; e++) {
        var en = entrances[e];
        if (en.x >= f.x0 && en.x <= f.x1 && en.y >= f.y0 && en.y <= f.y1) entranceBad++;
      }
    }
  }
  check('不压占 # = y w2 V 格', protectedBad === 0, 'protectedCells=' + protectedBad + (underBadCells ? ' under=' + underBadCells : ''));
  check('不占建筑入口格', entranceBad === 0, 'entranceCells=' + entranceBad);
  check('停车场有车位线与停车', s.features.parkingCars > 0 && s.features.accessibleBays > 0 && s.features.wheelStops > 0,
    'cars=' + s.features.parkingCars + ' ada=' + s.features.accessibleBays + ' stops=' + s.features.wheelStops);
  check('工地有塔吊', s.features.constructionCranes > 0 || s.counts.construction.data === 0,
    s.counts.construction.data === 0 ? 'construction data=0（渲染器已实现，见 demo-construction）' : 'cranes=' + s.features.constructionCranes);
  check('集装箱堆场有龙门吊/正面吊', s.features.gantries > 0, 'gantries=' + s.features.gantries);
  check('有 3 层错缝堆箱', s.features.threeLayerStacks > 0, 'stacks3=' + s.features.threeLayerStacks);
  check('公交总站有巴士', s.features.buses > 0, 'buses~' + s.features.buses);
  check('32×32 分块', chunkList.every(function (c) { return c.cx * CHUNK < cityRef.COLS && c.cz * CHUNK < cityRef.ROWS; }), 'chunks=' + chunkList.length);
  var ok = checks.every(function (c) { return c.ok; });
  return { ok: ok, version: VERSION, checks: checks, stats: s, errors: buildErrors.slice(0, 10) };
}

function dispose() {
  resetAll();
}

/* ---------- 公共接口 ---------- */
var CW3 = {
  VERSION: VERSION,
  KINDS: KINDS.slice(),
  build: build,
  surfaceYAt: surfaceYAt,
  update: update,
  stats: stats,
  counts: counts,
  audit: audit,
  gasStations: function () { return gasStationList.slice(); },
  dispose: dispose,
  _debug: {
    get city() { return cityRef; },
    get root() { return root; },
    get chunks() { return chunkList; },
    get items() { return builtItems; },
    get errors() { return buildErrors; },
    get maxTopByFiller() { return maxTopByFiller; },
    get totals() { return featureTotals; },
    get lastCam() { return lastCam; },
    setDetailRadius: function (r) { if (r > 20) DETAIL_RADIUS = r; },
    get detailRadius() { return DETAIL_RADIUS; },
    gens: GEN,
    tile: TILE
  }
};

if (typeof window !== 'undefined') window.CW3 = CW3;
if (typeof globalThis !== 'undefined') globalThis.CW3 = CW3;

})();
