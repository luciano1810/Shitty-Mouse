/* =========================================================
   cityroads3d —— 城市道路 / 人行道 / 高架 / 立交
   ---------------------------------------------------------
   · 只消费 window.CITY3D 或传入的 city，不生成第二套城市
   · 沿三岛外轮廓铺地，保留旧城原有街坊，沿岸接到外圈步道
   · 32×32 格一个 chunk，视角外隐藏；远层用合并粗模兜底
   · 沥青 / 水泥 / 指示牌全部 canvas 程序化，无外部资源
   · 道路不画建筑/树/车流；只画路面、路缘、人行道、标线、排水、高架路灯
   · 支持 city.roads[].class + points 分层路网（highway/expressway/arterial/street/local/ramp）

   接口：
     CR3.build(scene, city) -> THREE.Group
     CR3.update(dt, cameraPos, state)
     CR3.pavingYAt(x,z) -> 实铺街面或下层桥绝对高度，未铺装返回 null
     CR3.deckYAt(h,x,z) -> 指定高架或匝道的绝对高度，越出边界返回 null
     CR3.stats()
   ========================================================= */
(function(){
'use strict';

const VERSION = '1.1.0';
const COLS_DEF = 495, ROWS_DEF = 376;
const NEW_X = 99, NEW_Y = 94;
const CHUNK = 32;
const Y_BASE = 0.010;
const Y_COARSE = 0.013;
const Y_ROAD = 0.022;
const Y_MARK = 0.030;
const Y_CURB = 0.12;
const Y_WALK = 0.14;
const PAINT_LIFT = .003;    // 薄层路漆，不给每条分道线另垫一块高台
const BANK_LIMIT = .38;     // 与城市规划的实心路堤起点一致
const ARRIVAL_Y = .032;
const ARRIVAL_STREETS = new Set(['air-curb','air-arrive','airlink','sail-09']);
const deckMinimum = h => h.access?.group==='fy-airport' ? ARRIVAL_Y : .04;
const DECK_T = 0.72;
const DECK_W = 9;           // 桥面总宽兜底（cityplan 的 w 已是总宽）
const DECK_CLEAR = 4.0;     // 桥下净空下限
const VIEW_DIST_DEF = 150;
const BRIDGE_DIST_DEF = 420;
const EPS = 0.001;

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const num = (v, d) => { v = +v; return isFinite(v) ? v : d; };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function hexRGB(hex){
  if (Array.isArray(hex)) return hex;
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

const KIND_ORDER = ['downtown', 'commercial', 'residential', 'civic', 'industrial', 'waterfront', 'oldtown'];

/* 地区街景：路面/人行道色、车道线密度、排水口、路灯密度 */
const KIND_STYLE = {
  downtown: {
    asphalt: 0x60646b, walk: 0x858990, curb: 0x62666c,
    laneDash: 3.0, laneGap: 3.0, center: 'double',
    crosswalk: 0.55, drainStep: 30, drainSkip: 0.18,
    sidewalkLine: true
  },
  commercial: {
    asphalt: 0x61656b, walk: 0x878b8e, curb: 0x63656a,
    laneDash: 2.8, laneGap: 3.2, center: 'double',
    crosswalk: 0.55, drainStep: 32, drainSkip: 0.22,
    sidewalkLine: true
  },
  residential: {
    asphalt: 0x5a5e64, walk: 0x7f8286, curb: 0x5e6166,
    laneDash: 2.4, laneGap: 3.8, center: 'dash',
    crosswalk: 0.5, drainStep: 38, drainSkip: 0.35,
    sidewalkLine: false
  },
  civic: {
    asphalt: 0x5f636a, walk: 0x8d8b84, curb: 0x66645f,
    laneDash: 2.6, laneGap: 3.4, center: 'double',
    crosswalk: 0.6, drainStep: 34, drainSkip: 0.28,
    sidewalkLine: true
  },
  industrial: {
    asphalt: 0x5f5e58, walk: 0x7d7b75, curb: 0x5c5a56,
    laneDash: 3.4, laneGap: 3.0, center: 'double',
    crosswalk: 0.5, drainStep: 26, drainSkip: 0.12,
    sidewalkLine: false
  },
  waterfront: {
    asphalt: 0x585e64, walk: 0x7f8386, curb: 0x606468,
    laneDash: 2.8, laneGap: 3.4, center: 'double',
    crosswalk: 0.55, drainStep: 30, drainSkip: 0.2,
    sidewalkLine: true
  },
  oldtown: {
    asphalt: 0x55575c, walk: 0x827f79, curb: 0x585550,
    laneDash: 2.2, laneGap: 4.0, center: 'dash',
    crosswalk: 0.45, drainStep: 40, drainSkip: 0.4,
    sidewalkLine: false
  }
};


/* 道路层级：宽度 / 人行道 / 绿化 / 车道 / 路灯密度 / 标线 */
const CLASS_STYLE = {
  highway:    { width: 11, walk: 0.00, verge: 0.00, lanes: 4, lamps: 26, elevated: true,  mark: 'highway', dash: 4.2, gap: 4.4, deck: 'deck' },
  expressway: { width: 9,  walk: 0.00, verge: 0.00, lanes: 4, lamps: 30, elevated: true,  mark: 'expressway', dash: 4.0, gap: 4.2, deck: 'deck' },
  arterial:   { width: 7,  walk: 1.10, verge: 1.20, lanes: 4, lamps: 34, elevated: false, mark: 'arterial', dash: 3.2, gap: 3.4, deck: 'ramp' },
  street:     { width: 4,  walk: 0.90, verge: 0.55, lanes: 2, lamps: 44, elevated: false, mark: 'street',   dash: 2.6, gap: 3.8, deck: 'ramp' },
  local:      { width: 3,  walk: 0.70, verge: 0.30, lanes: 2, lamps: 0,  elevated: false, mark: 'local',    dash: 2.2, gap: 4.4, deck: 'ramp' },
  ramp:       { width: 5,  walk: 0.10, verge: 0.00, lanes: 2, lamps: 0,  elevated: true,  mark: 'ramp',     dash: 3.0, gap: 3.0, deck: 'ramp' }
};
const CLASS_ORDER = ['highway', 'expressway', 'arterial', 'street', 'local', 'ramp'];
const CLASS_TINT = {
  highway:    [0.96, 0.97, 0.99],
  expressway: [0.98, 0.99, 1.00],
  arterial:   [1.02, 1.00, 0.97],
  street:     [1.00, 1.00, 1.00],
  local:      [0.96, 0.96, 0.94],
  ramp:       [0.92, 0.93, 0.95]
};
function classOf(r){
  const c = String((r && (r.class || r.roadClass || r.kind)) || '').toLowerCase();
  if (c === 'highway' || c === 'motorway' || c === 'freeway') return 'highway';
  if (c === 'expressway' || c === 'express' || c === 'trunk') return 'expressway';
  if (c === 'arterial' || c === 'avenue' || c === 'primary') return 'arterial';
  if (c === 'street' || c === 'secondary' || c === 'collector') return 'street';
  if (c === 'ramp' || c === 'slip') return 'ramp';
  return 'local';
}
function classStyle(cls){ return CLASS_STYLE[cls] || CLASS_STYLE.local; }
function classColor(cls, col){
  const t = CLASS_TINT[cls] || CLASS_TINT.local;
  return [col[0] * t[0], col[1] * t[1], col[2] * t[2]];
}
function newClassStats(){
  const o = {};
  for (const c of CLASS_ORDER) o[c] = { count: 0, length: 0 };
  return o;
}

const WHITE = [0.90, 0.91, 0.88];
const YELLOW = [1.0, 0.82, 0.25];
const DARK = [0.10, 0.11, 0.12];
const METAL = [0.18, 0.20, 0.23];
const CONCRETE = [0.53, 0.54, 0.55];
const GLOW = [1.0, 0.62, 0.28];

/* ---------- 全局状态 ---------- */
let root = null;
let sceneRef = null;
let city = null;
let mats = null;
let tex = null;
let chunkList = [];
let chunkByKey = new Map();
let baseGroup = null;
let coarseMesh = null;
let signMesh = null;
let glowMesh = null;
let farDeckMesh = null;
let visibleDirty = true;
let lastCamX = 1e9, lastCamZ = 1e9, visTimer = 0;
let viewDist = VIEW_DIST_DEF;
let bridgeDist = BRIDGE_DIST_DEF;
let disposed = false;

const stats = {
  version: VERSION,
  chunks: 0, visibleChunks: 0, drawCalls: 0,
  roads: 0, roadParts: 0, highways: 0, ramps: 0, interchanges: 0,
  bridges: 0, piers: 0, lamps: 0, signs: 0, drains: 0, crosswalks: 0,
  quayEnds: 0, quayLoading: 0, quayPickup: 0,
  scenicRoads: 0, scenicLength: 0, scenicMinClearance: null, trees: 0, curvedRamps: 0, loopRamps: 0, flyovers: 0, slipRamps: 0,
  polyRoads: 0, polyLength: 0, elevatedRoads: 0, roadLength: 0, byClass: newClassStats(), seamAprons: 0, seamGates: 0, polyGround: 0, polyElevated: 0,
  sidewalkCells: 0, roadCells: 0, entrancePaths: 0, entranceCells: 0, stripSkipped: 0, avoidedOverlaps: 0, triangles: 0,
  widthMode: 'deck w=total (9)',
  minClearance: null,
  citySource: 'none', warnings: []
};

let scenicList = [], scenicRamps = [];
let scenicObstacleMask = null, scenicDist = null;

function warn(msg){
  if (stats.warnings.length < 24) stats.warnings.push(msg);
  try { if (window.console) console.warn('[cityroads3d] ' + msg); } catch (e){}
}

/* ---------- canvas 程序化贴图 ---------- */
function makeCanvas(w, h){
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function asphaltTexture(){
  const S = 256;
  const c = makeCanvas(S, S), g = c.getContext('2d');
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
  const c = makeCanvas(S, S), g = c.getContext('2d');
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
  const c = makeCanvas(S, S), g = c.getContext('2d');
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
function makeMaterials(){
  const asphalt = asphaltTexture();
  const concrete = concreteTexture();
  const ground = groundTexture();
  tex = { asphalt, concrete, ground };
  mats = {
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
      color: 0xffb45e, transparent: true, opacity: 0.92,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  };
  window.SURFACE3?.group(mats,{asphalt:'asphalt',deck:'asphalt',walk:'stone',curb:'stone',
    mark:'stone',paint:'metal',base:'plaster',leaf:'foliage'});
}

/* ---------- 几何桶 ---------- */
function Bucket(){
  this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = [];
}
Bucket.prototype.count = function(){ return this.pos.length / 3; };
Bucket.prototype.quad = function(p1, p2, p3, p4, n, uv, col){
  CITYPARTS.mark(this,this.pos.length);
  const b = this.pos.length / 3;
  const ps = [p1, p2, p3, p4];
  for (let i = 0; i < 4; i++){
    const p = ps[i];
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(uv[i * 2], uv[i * 2 + 1]);
    this.col.push(col[0], col[1], col[2]);
  }
  this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
};
Bucket.prototype.tri = function(p1, p2, p3, n, col){
  CITYPARTS.mark(this,this.pos.length);
  const b = this.pos.length / 3;
  const ps = [p1, p2, p3];
  for (let i = 0; i < 3; i++){
    const p = ps[i];
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(p[3]??0,p[4]??0);
    this.col.push(col[0], col[1], col[2]);
  }
  this.idx.push(b, b + 1, b + 2);
};

// 护栏仍在原来的合批网格内。只记录各段的顶点范围，撞断时局部收起。
const barriers=[];
let guard=null;
function guardRange(b,first){
  if(!guard)return;
  (b.guards || (b.guards=[])).push({...guard,first,end:b.pos.length});
}
Bucket.prototype.geometry = function(){
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
  CITYPARTS.finish(this,g.attributes.position);
  if(this.guards)for(const a of this.guards)barriers.push({...a,attr:g.attributes.position});
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
  const n = this.pos.length / 3;
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
};

/* 轴对齐盒子：只建顶 + 四侧，够用且省三角形 */
function addBox(bucket, cx, cz, sx, sz, y0, y1, col, uvScale){
  const x0 = cx - sx / 2, x1 = cx + sx / 2;
  const z0 = cz - sz / 2, z1 = cz + sz / 2;
  const s = uvScale || 4;
  bucket.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0],
    [x0 / s, z0 / s, x0 / s, z1 / s, x1 / s, z1 / s, x1 / s, z0 / s], col);
  bucket.quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0],
    [x0 / s, z1 / s, x0 / s, z0 / s, x1 / s, z0 / s, x1 / s, z1 / s], col);
  bucket.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0],
    [z0 / s, y0 / s, z0 / s, y1 / s, z1 / s, y1 / s, z1 / s, y0 / s], col);
  bucket.quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0],
    [z1 / s, y0 / s, z1 / s, y1 / s, z0 / s, y1 / s, z0 / s, y0 / s], col);
  bucket.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1],
    [x0 / s, y0 / s, x1 / s, y0 / s, x1 / s, y1 / s, x0 / s, y1 / s], col);
  bucket.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1],
    [x1 / s, y0 / s, x0 / s, y0 / s, x0 / s, y1 / s, x1 / s, y1 / s], col);
}

/* 带朝向的盒子（护栏、匝道、斜向梁） */
function addOrientedBox(bucket, cx, cz, len, wid, y0, y1, angle, col, uvScale){
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const ax = [ca, sa], pv = [-sa, ca];
  const hl = len / 2, hw = wid / 2, s = uvScale || 4;
  const P = (u, v) => [cx + ax[0] * u + pv[0] * v, cz + ax[1] * u + pv[1] * v];
  const neg = P(-hl, -hw), pos = P(hl, -hw), pos2 = P(hl, hw), neg2 = P(-hl, hw);
  // 顶面朝上、底面朝下，桥墩盖梁和雨箅的两面都按实际宽度展开。
  bucket.quad([neg[0], y1, neg[1]], [neg2[0], y1, neg2[1]], [pos2[0], y1, pos2[1]], [pos[0], y1, pos[1]], [0, 1, 0],
    [0, 0, 0, wid/s, len/s, wid/s, len/s, 0], col);
  bucket.quad([neg2[0], y0, neg2[1]], [neg[0], y0, neg[1]], [pos[0], y0, pos[1]], [pos2[0], y0, pos2[1]], [0, -1, 0],
    [0, wid/s, 0, 0, len/s, 0, len/s, wid/s], col);
  const nx = ax[0], nz = ax[1], px = pv[0], pz = pv[1];
  bucket.quad([pos[0], y0, pos[1]], [pos[0], y1, pos[1]], [pos2[0], y1, pos2[1]], [pos2[0], y0, pos2[1]], [nx, 0, nz],
    [0, y0 / s, 0, y1 / s, wid / s, y1 / s, wid / s, y0 / s], col);
  bucket.quad([neg[0], y0, neg[1]], [neg2[0], y0, neg2[1]], [neg2[0], y1, neg2[1]], [neg[0], y1, neg[1]], [-nx, 0, -nz],
    [0, y0 / s, wid / s, y0 / s, wid / s, y1 / s, 0, y1 / s], col);
  bucket.quad([neg2[0], y0, neg2[1]], [pos2[0], y0, pos2[1]], [pos2[0], y1, pos2[1]], [neg2[0], y1, neg2[1]], [px, 0, pz],
    [0, y0 / s, len / s, y0 / s, len / s, y1 / s, 0, y1 / s], col);
  bucket.quad([neg[0], y0, neg[1]], [neg[0], y1, neg[1]], [pos[0], y1, pos[1]], [pos[0], y0, pos[1]], [-px, 0, -pz],
    [0, y0 / s, 0, y1 / s, len / s, y1 / s, len / s, y0 / s], col);
}

/* ---------- 城市数据归一化 ---------- */
let COLS = COLS_DEF, ROWS = ROWS_DEF;
let roadMask = null, walkMask = null, buildingMask = null, districtGrid = null;
let districtList = [];
let roadParts = [], rawRoadCount = 0, highwayList = [], interchangeList = [];
let polyRoads = [], polyOwner = null, nearSamples = new Map(), polyRoadMask = null, polyWalkMask = null, gridRoadMask = null, polyIxList = [];

function isNewCell(x, z){ return x >= NEW_X || z >= NEW_Y; }

function cityDims(c){
  let cols = num(c.COLS, 0);
  let rows = num(c.ROWS, 0);
  if (!cols && c.bounds){ cols = num(c.bounds.w, 0); rows = num(c.bounds.h, 0); }
  if (!cols && c.LEGACY){ cols = num(c.LEGACY.w, COLS_DEF); rows = num(c.LEGACY.h, ROWS_DEF); }
  // 该宽度也是 CITY3D 各个栅格的行跨度。扩岛后仍裁到 1024 会读到上一行的地块。
  return [Math.max(Math.round(cols || COLS_DEF), NEW_X + 8),
          Math.max(Math.round(rows || ROWS_DEF), NEW_Y + 8)];
}

function normRoad(r, i){
  if (!r || r.legacy) return null;
  let x0 = num(r.x0, r.x);
  let x1 = num(r.x1, x0);
  let z0 = num(r.y0, r.z0);
  let z1 = num(r.y1, r.z1);
  if (!isFinite(x0) || !isFinite(z0)) return null;
  if (!isFinite(x1)) x1 = x0;
  if (!isFinite(z1)) z1 = z0;
  if (x1 < x0){ const t = x0; x0 = x1; x1 = t; }
  if (z1 < z0){ const t = z0; z0 = z1; z1 = t; }
  // CITY3D 的 x0..x1 / y0..y1 是含端格索引 -> 世界边界 +1
  let ax0 = x0, ax1 = x1 + 1, az0 = z0, az1 = z1 + 1;
  let axis = r.axis === 'y' ? 'y' : (r.axis === 'x' ? 'x' : ((ax1 - ax0) >= (az1 - az0) ? 'x' : 'y'));
  let width = num(r.width, axis === 'x' ? az1 - az0 : ax1 - ax0);
  width = clamp(width, 1.4, 24);
  if (axis === 'x' && az1 - az0 < width - 0.02){
    const c = (az0 + az1) / 2; az0 = c - width / 2; az1 = c + width / 2;
  } else if (axis === 'y' && ax1 - ax0 < width - 0.02){
    const c = (ax0 + ax1) / 2; ax0 = c - width / 2; ax1 = c + width / 2;
  }
  return {
    id: r.id || ('road-' + i), name: r.name || '',
    kind: r.kind === 'avenue' ? 'avenue' : (r.kind === 'highway' ? 'highway' : 'street'),
    axis, x0: ax0, x1: ax1, z0: az0, z1: az1, width,
    span: !!r.span, legacy: false, order: i, inter: []
  };
}

function clipNew(r){
  const out = [];
  if (r.x1 > NEW_X + EPS){
    out.push(Object.assign({}, r, { x0: Math.max(r.x0, NEW_X) }));
  }
  const maxX = Math.min(r.x1, NEW_X);
  if (r.z1 > NEW_Y + EPS && maxX > r.x0 + EPS){
    out.push(Object.assign({}, r, { x1: maxX, z0: Math.max(r.z0, NEW_Y) }));
  }
  return out.filter(p => p.x1 - p.x0 > 0.25 && p.z1 - p.z0 > 0.25);
}

function roadKey(r){
  return r.axis + ':' + Math.round(r.x0 * 2) + ':' + Math.round(r.z0 * 2) + ':' + Math.round(r.x1 * 2) + ':' + Math.round(r.z1 * 2);
}


/* ---------- 非网格层级路网：class + points ---------- */
function rawPolyPoints(r){
  const src = Array.isArray(r.points) ? r.points : (Array.isArray(r.path) ? r.path : (Array.isArray(r.centerline) ? r.centerline : []));
  const out = [];
  for (const p of src){
    let x, z, y;
    if (Array.isArray(p)){
      x = num(p[0], NaN); z = num(p[1], NaN); y = num(p[2], NaN);
    } else if (p && typeof p === 'object'){
      x = num(p.x, NaN);
      z = num(p.z !== undefined ? p.z : p.y, NaN);
      y = num(p.h !== undefined ? p.h : (p.elev !== undefined ? p.elev : (p.z !== undefined ? p.y : NaN)), NaN);
    }
    if (isFinite(x) && isFinite(z)) out.push({ x, z, y: isFinite(y) ? y : NaN });
  }
  return out;
}

function smoothPolyline(raw, yDefault, closedHint){
  if (raw.length < 2) return null;
  const closed = !!closedHint || Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].z - raw[raw.length - 1].z) < 0.6;
  const pts = raw.map(p => new THREE.Vector3(p.x, isFinite(p.y) ? p.y : yDefault, p.z));
  if (closed && pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) > 0.01) pts.push(pts[0].clone());
  const sp = [pts[0]];
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1], b=pts[i], len=a.distanceTo(b);
    if(len<0.001) continue;
    const n=Math.ceil(len/1.5);
    for(let j=1;j<=n;j++) sp.push(a.clone().lerp(b,j/n));
  }
  if(sp.length<2)return null;
  const samples = [];
  let cum = 0;
  for (let i = 0; i < sp.length; i++){
    const p = sp[i];
    const a = sp[closed && i===0 ? sp.length-2 : Math.max(0, i-1)], b = sp[closed && i===sp.length-1 ? 1 : Math.min(sp.length-1,i+1)];
    let tx = b.x - a.x, tz = b.z - a.z;
    let tl = Math.hypot(tx, tz);
    if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
    tx /= tl; tz /= tl;
    if (i > 0) cum += Math.hypot(p.x - sp[i - 1].x, p.z - sp[i - 1].z);
    samples.push({ x: p.x, z: p.z, y: p.y, tx, tz, nx: -tz, nz: tx, d: cum });
  }
  return { samples, length: cum, closed };
}

function normalizePolyRoad(r, i){
  if (!r || r.legacy) return null;
  const raw = rawPolyPoints(r);
  if (raw.length < 2) return null;
  const cls = classOf(r);
  const cs = classStyle(cls);
  let width = num(r.width, NaN);
  if (!isFinite(width)){
    let sw = 0, swc = 0;
    for (const p of (r.points || [])){ const w = Array.isArray(p) ? p[3] : (p && p.w); if (isFinite(w)){ sw += +w; swc++; } }
    width = swc ? sw / swc : cs.width;
  }
  width = clamp(width, 2.2, 16);
  const yDefault = num(r.deckY, num(r.height, 0));
  let maxY = -Infinity, minY = Infinity, ySeen = false;
  for (const p of raw){ if (isFinite(p.y)){ maxY = Math.max(maxY, p.y); minY = Math.min(minY, p.y); ySeen = true; } }
  if (!ySeen){ maxY = minY = yDefault; }
  const elevated = !!(r.elevated || r.bridge || r.flyover || yDefault > 0.5 || maxY > 0.5);
  const sm = smoothPolyline(raw, yDefault, r.closed);
  if (!sm) return null;
  let district = r.district;
  if (!district){ const mid = sm.samples[Math.floor(sm.samples.length / 2)]; district = districtKindAt(mid.x, mid.z); }
  let dx = 0, dz = 0;
  for (let k = 1; k < raw.length; k++){ dx += Math.abs(raw[k].x - raw[k - 1].x); dz += Math.abs(raw[k].z - raw[k - 1].z); }
  return {
    id: r.id || ('proad-' + i), name: r.name || '', idx: i,
    class: cls, kind: cls === 'ramp' ? 'ramp' : 'deck', axis: dx >= dz ? 'x' : 'y',
    width, lanes: clamp(Math.round(num(r.lanes, cs.lanes)), 1, 8),
    walk: clamp(num(r.sidewalk, cs.walk), 0, 4),
    verge: clamp(num(r.verge, cs.verge), 0, 6),
    curb: clamp(num(r.curb, 0.18), 0.08, 0.4),
    lamps: num(r.lamps, cs.lamps),
    crossing:!!r.crossing, seam:!!r.seam, mouths:r.mouths, junctions:[], elevated, deckY: maxY, minY, maxY, district,
    points: raw, samples: sm.samples, length: sm.length, closed: sm.closed,
    inter: [], isLower: false,
    // 到达厅前的斑马线由航站楼装配，基准不能随道路数组顺序变化。
    surfaceY: city.site&&ARRIVAL_STREETS.has(r.id) ? ARRIVAL_Y : 0.028 + (i % 7) * 0.0011
  };
}

// 用最近线段内插里程和切向，弯道不再从最近的离散采样点向外推算。
function projectJunction(road,x,z){
  const pts=road.samples;
  let best=Infinity,index=1,u=0;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const d2=(a.x+dx*t-x)**2+(a.z+dz*t-z)**2;
    if(d2<best){best=d2;index=i;u=t;}
  }
  const a=pts[index-1],b=pts[index],tx=lerp(a.tx,b.tx,u),tz=lerp(a.tz,b.tz,u);
  const n=Math.hypot(tx,tz)||1;
  return {road,d:lerp(a.d,b.d,u),tx:tx/n,tz:tz/n};
}
function junctionApproaches(roads,x,z){
  const arms=roads.map(r=>projectJunction(r,x,z));
  for(const a of arms){
    // 对向道路改名后仍共用一处过街位置。每条街只采用最接近正交的横街，
    // 优先留给能布置斑马线的道路，桥面和小巷只需在路口中断标线。
    let best=-1;
    for(const b of arms){
      if(a===b)continue;
      const A=a.road,B=b.road,sin=Math.abs(a.tx*b.tz-a.tz*b.tx);
      const wide=Math.max(A.width,B.width)>=5;
      const paint=wide&&sin>=.61&&!A.crossing&&!B.crossing&&A.class!=='local'&&B.class!=='local';
      const score=(paint?2:0)+sin;
      if(score<=best)continue;
      best=score;
      a.other=B;a.sin=sin;a.paint=paint;
      a.clearR=B.width/(2*Math.max(sin,.5))+(wide&&B.class!=='local'?2.99:.42);
    }
  }
  return arms;
}
function buildPolyIntersections(){
  polyIxList = [];
  if(city.landforms && city.intersections){
    const byId = new Map(polyRoads.map(r=>[r.id,r]));
    for(const it of city.intersections){
      const roads=it.roads.map(id=>byId.get(id)).filter(r=>r&&!r.elevated);
      if(roads.length<2)continue;
      const arms=junctionApproaches(roads,it.x,it.z);
      polyIxList.push({x:it.x,z:it.z,arms});
      for(const arm of arms)arm.road.junctions.push(arm);
    }
    return;
  }
  const seen = new Set();
  for (let i = 0; i < polyRoads.length; i++){
    const A = polyRoads[i];
    for (let j = i + 1; j < polyRoads.length; j++){
      const B = polyRoads[j];
      let hit = null;
      for (let ai = 0; ai < A.samples.length - 1 && !hit; ai++){
        for (let bi = 0; bi < B.samples.length - 1 && !hit; bi++){
          hit = segHit(A.samples[ai], A.samples[ai + 1], B.samples[bi], B.samples[bi + 1]);
        }
      }
      if (!hit) continue;
      const key = Math.round(hit.x / 7) + ',' + Math.round(hit.z / 7);
      if (seen.has(key)) continue;
      seen.add(key);
      polyIxList.push({
        x: hit.x, z: hit.z, a: i, b: j, ra: A, rb: B,
        clearR: Math.max(A.width, B.width) / 2 + 2.4
      });
      if (polyIxList.length >= 60) return;
    }
  }
}

function buildPolyRoadMasks(){
  /* 共用一个带所属路段编号的掩码。-1 表示交叉处，0 表示非路面。 */
  streetFaces.clear();
  polyOwner=new Int16Array(COLS*ROWS);
  nearSamples.clear();
  polyRoadMask = new Uint8Array(COLS * ROWS);
  polyWalkMask = new Uint8Array(COLS * ROWS);
  for (let ri = 0; ri < polyRoads.length; ri++){
    const road = polyRoads[ri];
    if(road.elevated)continue;
    const half = road.width / 2;
    const outR = half + (road.elevated ? 0.35 : .2 + road.walk + road.verge);
    for (let si = 0; si < road.samples.length; si += 1){
      const p = road.samples[si];
      const rr = Math.ceil(outR + 0.5);
      if(!city.landforms)for(let bz=Math.floor((p.z-rr)/8);bz<=Math.floor((p.z+rr)/8);bz++)
        for(let bx=Math.floor((p.x-rr)/8);bx<=Math.floor((p.x+rr)/8);bx++){
          const key=bz*256+bx;
          if(!nearSamples.has(key))nearSamples.set(key,[]);
          nearSamples.get(key).push({p,ri,half});
        }
      const ix0 = clamp(Math.floor(p.x - rr), 0, COLS - 1), ix1 = clamp(Math.ceil(p.x + rr), 0, COLS - 1);
      const iz0 = clamp(Math.floor(p.z - rr), 0, ROWS - 1), iz1 = clamp(Math.ceil(p.z + rr), 0, ROWS - 1);
      for (let z = iz0; z <= iz1; z++) for (let x = ix0; x <= ix1; x++){
        if (x < NEW_X && z < NEW_Y) continue;
        const dx = x + 0.5 - p.x, dz = z + 0.5 - p.z;
        const d2 = dx * dx + dz * dz;
        const idx = z * COLS + x;
        if (d2 <= half * half) {
          const prev=polyOwner[idx];
          polyOwner[idx]=(!prev || prev===ri+1)?ri+1:-1;
          polyRoadMask[idx]=1;
        }
        if (d2 <= outR * outR) polyWalkMask[idx] = 1;
      }
    }
  }
  let rc = 0, wc = 0;
  for (let i = 0; i < polyRoadMask.length; i++){ if (polyRoadMask[i]) rc++; else if (polyWalkMask[i]) wc++; }
  // 把辅道落地点作为横街的实际路口，切掉横穿匝道口的路缘和标线。
  if(!city.landforms)for(const h of city.highways||[]){
    if(!h.access)continue;
    const pts=h.access.exit?h.points.slice().reverse():h.points;
    for(const p of pts){
      if(p.y>.45)break;
      for(let z=Math.floor((p.z-4)/8);z<=Math.floor((p.z+4)/8);z++)
        for(let x=Math.floor((p.x-4)/8);x<=Math.floor((p.x+4)/8);x++){
          const key=z*256+x;
          if(!nearSamples.has(key))nearSamples.set(key,[]);
          nearSamples.get(key).push({p,ri:-1,half:p.w/2});
        }
    }
  }
  stats.polyRoadCells = rc; stats.polyWalkCells = wc;
  stats.roadCells += rc; stats.sidewalkCells += wc;
}

function inOtherPoly(self, x, z){
  const ix = Math.floor(x), iz = Math.floor(z);
  if (ix < 0 || iz < 0 || ix >= COLS || iz >= ROWS) return false;
  const i = iz * COLS + ix;
  return polyOwner[i]!==0 && polyOwner[i]!==self+1;
}
function nearOtherRoad(self,x,z,pad){
  if(city.landforms)return carriageAt(x,z,self,pad);
  const list=nearSamples.get(Math.floor(z/8)*256+Math.floor(x/8));
  if(!list)return false;
  for(const {p,ri,half} of list){
    if(ri===self)continue;
    const radius=half+(pad||.25), dx=p.x-x,dz=p.z-z;
    if(dx*dx+dz*dz<=radius*radius)return true;
  }
  return false;
}

function inOldCity(x, z){ return x >= 0 && z >= 0 && x < NEW_X && z < NEW_Y; }

function normalizeCity(c){
  const dims = cityDims(c);
  COLS = dims[0]; ROWS = dims[1];
  districtList = Array.isArray(c.districts) ? c.districts.slice() : [];
  districtGrid = c.districtGrid || new Uint8Array(COLS * ROWS);
  if(!c.districtGrid) for (let i = 0; i < districtList.length; i++){
    const d = districtList[i];
    const x0 = clamp(Math.floor(num(d.x0, 0)), 0, COLS), x1 = clamp(Math.ceil(num(d.x1, COLS - 1)) + 1, 0, COLS);
    const z0 = clamp(Math.floor(num(d.y0, 0)), 0, ROWS), z1 = clamp(Math.ceil(num(d.y1, ROWS - 1)) + 1, 0, ROWS);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) districtGrid[z * COLS + x] = i + 1;
  }

  // 建筑 footprint：人行道不要铺到楼里
  buildingMask = new Uint8Array(COLS * ROWS);
  const bs = c.allBuildings || c.buildings || [];
  for (const b of bs){
    if (!b) continue;
    // T1 的 x0/y0 是室内寻址原点。街面使用斜摆后的真实占地。
    if(b.airport && b.groundCells){
      for(const [x,z] of b.groundCells)buildingMask[z*COLS+x]=1;
      continue;
    }
    const x0 = clamp(Math.floor(num(b.x0, 0)), 0, COLS), x1 = clamp(Math.ceil(num(b.x1, 0)) + 1, 0, COLS);
    const z0 = clamp(Math.floor(num(b.y0, 0)), 0, ROWS), z1 = clamp(Math.ceil(num(b.y1, 0)) + 1, 0, ROWS);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) buildingMask[z * COLS + x] = 1;
  }

  // 道路：优先用 roads；缺失时从 roadSpans 兜底
  let rs = Array.isArray(c.roads) ? c.roads : [];
  if (c.fringe) rs=rs.concat(c.fringe.roads);
  polyRoads = [];
  for (let i = 0; i < rs.length; i++){
    if (rs[i] && !rs[i].legacy && rawPolyPoints(rs[i]).length >= 2){
      if (c.landforms && rs[i].elevated) continue;
      const pr = normalizePolyRoad(rs[i], i);
      if (pr){ pr.polyIndex = polyRoads.length; polyRoads.push(pr); }
    }
  }
  let norms = [];
  for (let i = 0; i < rs.length; i++){
    if (rs[i] && !rs[i].legacy && rawPolyPoints(rs[i]).length >= 2) continue;
    const n = normRoad(rs[i], i);
    if (n) norms.push(n);
  }
  buildPolyIntersections();
  rawRoadCount = norms.length + polyRoads.length;
  if (!norms.length && !polyRoads.length){
    const sx = Array.isArray(c.roadSpansX) ? c.roadSpansX : [];
    const sy = Array.isArray(c.roadSpansY) ? c.roadSpansY : [];
    let k = 0;
    for (const s of sx){
      if (!s || s.length < 2) continue;
      const a = Math.min(s[0], s[1]), b = Math.max(s[0], s[1]);
      norms.push({ id: 'sx-' + (k++), name: '', kind: 'avenue', axis: 'y', x0: a, x1: b + 1, z0: 0, z1: ROWS, width: b - a + 1, span: true, legacy: false, order: k, inter: [] });
    }
    for (const s of sy){
      if (!s || s.length < 2) continue;
      const a = Math.min(s[0], s[1]), b = Math.max(s[0], s[1]);
      norms.push({ id: 'sy-' + (k++), name: '', kind: 'avenue', axis: 'x', x0: 0, x1: COLS, z0: a, z1: b + 1, width: b - a + 1, span: true, legacy: false, order: k, inter: [] });
    }
  }

  // 去掉旧城内部 legacy 道路；所有记录裁到 L 形新区
  const seen = new Set();
  roadParts = [];
  for (const r of norms){
    if (r.legacy) continue;
    for (const p of clipNew(r)){
      const key = roadKey(p);
      if (seen.has(key)) continue;
      seen.add(key);
      p.district = districtKindAt((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2);
      p.class = r.class || (r.kind === 'avenue' ? 'arterial' : (r.kind === 'highway' ? 'highway' : 'street'));
      roadParts.push(p);
    }
  }

  // 若 city.roads 已把高速放进 class=highway/expressway，避免和 city.highways 同 id 重复
  const polyIds = new Set(polyRoads.map(r => r.id));
  highwayList = normalizeHighways(c).filter(h => !polyIds.has(h.id));
  const allDecks = highwayList.concat(polyRoads.filter(r => r.elevated));
  interchangeList = normalizeInterchanges(c, allDecks);
  stats.roads = rawRoadCount;
  stats.roadParts = roadParts.length;
  stats.highways = highwayList.filter(h => h.kind !== 'ramp').length;
  stats.ramps = highwayList.filter(h => h.kind === 'ramp').length;
  stats.interchanges = interchangeList.length;
  stats.polyRoads = polyRoads.length;
  stats.elevatedRoads = polyRoads.filter(r => r.elevated).length;
  stats.polyLength = +polyRoads.reduce((a, r) => a + r.length, 0).toFixed(1);
  stats.byClass = newClassStats();
  stats.polyIntersections = polyIxList.length;
  let totalLen = 0;
  const counted = new Set();
  for (const r of norms){
    if (counted.has(r.id)) continue;
    counted.add(r.id);
    const cls = classOf(r);
    const len = r.axis === 'x' ? Math.abs(r.x1 - r.x0) : Math.abs(r.z1 - r.z0);
    stats.byClass[cls].count++; stats.byClass[cls].length += len; totalLen += len;
  }
  for (const r of polyRoads){
    stats.byClass[r.class].count++; stats.byClass[r.class].length += r.length; totalLen += r.length;
  }
  // city.highways 也纳入 class 统计（旧数据里高速不在 roads 中）
  for (const h of highwayList){
    const cls = h.kind === 'ramp' ? 'ramp' : 'highway';
    let hl = 0;
    for (let k = 1; k < h.points.length; k++) hl += Math.hypot(h.points[k].x - h.points[k-1].x, h.points[k].z - h.points[k-1].z);
    stats.byClass[cls].count++; stats.byClass[cls].length += hl; totalLen += hl;
  }
  for (const c2 of CLASS_ORDER) stats.byClass[c2].length = +stats.byClass[c2].length.toFixed(1);
  stats.roadLength = +totalLen.toFixed(1);

  buildMasks();
  gridRoadMask = roadMask;
  buildPolyRoadMasks();
  if(!c.landforms)buildScenicObstacles();
}

function districtIdxAt(x, z){
  if (!districtGrid) return 0;
  const ix = clamp(Math.floor(x), 0, COLS - 1), iz = clamp(Math.floor(z), 0, ROWS - 1);
  return districtGrid[iz * COLS + ix] || 0;
}
function districtKindAt(x, z){
  const idx = districtIdxAt(x, z);
  if (idx && districtList[idx - 1] && districtList[idx - 1].kind) return districtList[idx - 1].kind;
  return 'downtown';
}
function styleAt(x, z){
  return KIND_STYLE[districtKindAt(x, z)] || KIND_STYLE.downtown;
}

function normalizeHighways(c){
  const out = [];
  const arr = Array.isArray(c.highways) ? c.highways : [];
  for (let i = 0; i < arr.length; i++){
    const h = arr[i];
    if (!h) continue;
    let pts = Array.isArray(h.points) ? h.points : (Array.isArray(h.path) ? h.path : []);
    const pp = [];
    for (const p of pts){
      let x, z, y, w;
      if (Array.isArray(p)){ x = num(p[0], NaN); z = num(p[1], NaN); y = num(p[2], h.deckY || 6); w = num(p[3], h.width || 4); }
      else {
        x = num(p.x, NaN);
        z = num(p.z, NaN);
        y = num(p.y, h.deckY || 6);
        w = num(p.w, p.width !== undefined ? p.width : h.width || 4);
        if (!isFinite(z) && isFinite(p.y)){ z = +p.y; y = num(h.deckY, 6); }
      }
      if (isFinite(x) && isFinite(z)) pp.push({ x, z, y: clamp(y, deckMinimum(h), 80), w: clamp(w, 1.2, 14) });
    }
    if (pp.length < 2) continue;
    let dx = 0, dz = 0;
    for (let k = 1; k < pp.length; k++){ dx += Math.abs(pp[k].x - pp[k - 1].x); dz += Math.abs(pp[k].z - pp[k - 1].z); }
    out.push({
      id: h.id || ('hw-' + i), name: h.name || ('高速 ' + (i + 1)),
      kind: h.kind === 'ramp' ? 'ramp' : 'deck',
      deckY: num(h.deckY, 6), width: num(h.width, 4),
      axis: dx >= dz ? 'x' : 'y',
      points: pp, order: i, inter: [], dip: null, isLower: false,
      oneWay:h.oneWay, crossing:h.crossing, piers:h.piers, links:h.links, class:h.class, landing:h.landing, access:h.access
    });
  }
  return out;
}

function normalizeInterchanges(c, hws){
  let arr = Array.isArray(c.interchanges) ? c.interchanges : [];
  if (!arr.length){
    // 兜底：找两条高架在 XZ 上的交叉段
    const found = [];
    for (let i = 0; i < hws.length; i++){
      for (let j = i + 1; j < hws.length; j++){
        const pts = crossings(hws[i].points, hws[j].points);
        for (const p of pts) found.push({ id: 'ix-' + found.length, x: p.x, z: p.z, highways: [hws[i].id, hws[j].id] });
      }
    }
    arr = found;
  }
  const out = [];
  for (const it of arr){
    if (!it) continue;
    const x = num(it.x, NaN), z = num(it.z, NaN);
    if (!isFinite(x) || !isFinite(z)) continue;
    out.push({
      id: it.id || ('ix-' + out.length), x, z,
      deckY: num(it.deckY, 6),
      highways: Array.isArray(it.highways) ? it.highways.slice() : [],
      ramps: Array.isArray(it.ramps) ? it.ramps.slice() : [],
      label: it.name || '', number:it.number||''
    });
  }
  // 指定上下层：优先按实际高度（polyline points 的 y / deckY），同高再按横纵轴
  for (const ix of out){
    const hs = ix.highways.map(id => hws.find(h => h.id === id)).filter(Boolean);
    if(hs.length===1){hs[0].inter.push(ix); ix.upper=hs[0].id;}
    if (hs.length < 2) continue;
    const hh = h => num(h.maxY, num(h.deckY, 0));
    const sorted = hs.slice().sort((a, b) => hh(b) - hh(a));
    let upper = sorted[0], lower = sorted[1];
    if (Math.abs(hh(upper) - hh(lower)) < 0.2){
      upper = hs.find(h => h.axis === 'x') || hs[0];
      lower = hs.find(h => h !== upper) || hs[1];
    }
    if (upper === lower) continue;
    upper.inter.push(ix);
    lower.inter.push(ix);
    lower.isLower = true;
    ix.upper = upper.id;
    ix.lower = lower.id;
    ix.deckY = Math.max(num(ix.deckY, 6), hh(upper));
  }
  // 数据仍只有 2 个立交时，为高速补一个真实的下地出入口（synthetic，仅兜底）
  if (out.length < 3 && hws.length){
    const deck = hws.find(h => h.kind !== 'ramp') || hws[0];
    const pts = deck.points || [];
    if (pts.length){
      let x = 0; for (const p of pts) x += p.x; x /= pts.length;
      let best = null, bestD = 1e9;
      for (const r of roadParts){
        if (!r || r.axis !== 'x') continue;
        if (x < r.x0 - 2 || x > r.x1 + 2) continue;
        const z = (r.z0 + r.z1) / 2;
        let dmin = 1e9;
        for (const ix of out) dmin = Math.min(dmin, Math.hypot(ix.x - x, ix.z - z));
        if (dmin < 30) continue;
        const dz = Math.min(...pts.map(p => Math.abs(p.z - z)));
        if (dz < bestD){ bestD = dz; best = { x, z }; }
      }
      if (best && bestD < 80){
        out.push({
          id: 'ix-exit-' + (out.length + 1), x: best.x, z: best.z,
          deckY: num(deck.deckY, 6), highways: [deck.id], ramps: [],
          label: '高速下地出入口', synthetic: true, upper: deck.id
        });
        deck.inter.push(out[out.length - 1]);
      }
    }
  }
  return out;
}

/* 2D 线段交叉（供无 interchanges 时兜底） */
function crossings(a, b){
  const out = [];
  for (let i = 0; i < a.length - 1; i++){
    for (let j = 0; j < b.length - 1; j++){
      const p = a[i], p2 = a[i + 1], q = b[j], q2 = b[j + 1];
      const r = [p2.x - p.x, p2.z - p.z], s = [q2.x - q.x, q2.z - q.z];
      const den = r[0] * s[1] - r[1] * s[0];
      if (Math.abs(den) < 1e-6) continue;
      const t = ((q.x - p.x) * s[1] - (q.z - p.z) * s[0]) / den;
      const u = ((q.x - p.x) * r[1] - (q.z - p.z) * r[0]) / den;
      if (t > 0.001 && t < 0.999 && u > 0.001 && u < 0.999){
        out.push({ x: p.x + r[0] * t, z: p.z + r[1] * t });
      }
    }
  }
  return out;
}

/* 高架在立交处下压：上层保持 6，下层压到 4.8，桥下净空仍 >= 4.0 */
function highwayBaseY(h, x, z){
  let y = 6;
  // 段落自身高度：在这里按采样后的插值结果覆盖
  return y;
}
function highwayDip(h, x, z){
  if (!h.isLower || !h.inter.length) return 0;
  let dip = 0;
  for (const ix of h.inter){
    const d = Math.hypot(x - ix.x, z - ix.z);
    if (d < 34) dip = Math.max(dip, 1.2 * (1 - smoothstep(d / 34)));
  }
  return dip;
}

/* ---------- 掩码与地面 ---------- */
function maskIndex(x, z){ return z * COLS + x; }
function markMaskRect(mask, x0, z0, x1, z1, value){
  const ix0 = clamp(Math.floor(x0 + 0.001), 0, COLS), ix1 = clamp(Math.ceil(x1 - 0.001), 0, COLS);
  const iz0 = clamp(Math.floor(z0 + 0.001), 0, ROWS), iz1 = clamp(Math.ceil(z1 - 0.001), 0, ROWS);
  for (let z = iz0; z < iz1; z++){
    const row = z * COLS;
    for (let x = ix0; x < ix1; x++) mask[row + x] = value;
  }
}

function buildMasks(){
  roadMask = new Uint8Array(COLS * ROWS);
  walkMask = new Uint8Array(COLS * ROWS);
  if(!roadParts.length)return;
  for (const r of roadParts){
    markMaskRect(roadMask, r.x0, r.z0, r.x1, r.z1, 1);
  }
  // 人行道：每条路两侧各 1 格，避开路面与建筑
  for (const r of roadParts){
    if (r.width < 1.5) continue;
    const s = 1.0;
    const bands = r.axis === 'x'
      ? [[r.x0, r.x1, r.z0 - s, r.z0], [r.x0, r.x1, r.z1, r.z1 + s]]
      : [[r.x0 - s, r.x0, r.z0, r.z1], [r.x1, r.x1 + s, r.z0, r.z1]];
    for (const b of bands){
      const ix0 = clamp(Math.floor(b[0] + 0.001), 0, COLS), ix1 = clamp(Math.ceil(b[1] - 0.001), 0, COLS);
      const iz0 = clamp(Math.floor(b[2] + 0.001), 0, ROWS), iz1 = clamp(Math.ceil(b[3] - 0.001), 0, ROWS);
      for (let z = iz0; z < iz1; z++){
        for (let x = ix0; x < ix1; x++){
          if (x < NEW_X && z < NEW_Y) continue;
          const i = z * COLS + x;
          if (roadMask[i] || buildingMask[i] || walkMask[i]) continue;
          walkMask[i] = 1;
        }
      }
    }
  }
  let rc = 0, wc = 0;
  for (let i = 0; i < roadMask.length; i++){ if (roadMask[i]) rc++; if (walkMask[i]) wc++; }
  stats.roadCells = rc; stats.sidewalkCells = wc;
}


/* ---------- 景观弯道：从 CITY3D 建筑/水面/桥墩障碍中找连续走廊 ---------- */
function markObstacleAt(mask, cx, cz, r){
  const x0 = clamp(Math.floor(cx - r), 0, COLS - 1), x1 = clamp(Math.ceil(cx + r), 0, COLS - 1);
  const z0 = clamp(Math.floor(cz - r), 0, ROWS - 1), z1 = clamp(Math.ceil(cz + r), 0, ROWS - 1);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++){
    const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
    if (dx * dx + dz * dz <= r * r) mask[z * COLS + x] = 1;
  }
}

function buildScenicObstacles(){
  scenicObstacleMask = buildingMask ? buildingMask.slice() : new Uint8Array(COLS * ROWS);
  // 水面允许低桥/栈道跨越：不把 waterRects 当障碍，保留滨水弯道的连续走廊
  // 高架桥墩 / 低匝道占地：弯道可以从桥下穿过，但不能撞桥墩
  for (const h of highwayList){
    const pts = h.points;
    if (!pts || pts.length < 2) continue;
    let carry = 0;
    for (let i = 0; i < pts.length - 1; i++){
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.001) continue;
      const tx = (b.x - a.x) / len, tz = (b.z - a.z) / len;
      const nx = -tz, nz = tx;
      const step = 14;
      for (let d = carry; d < len; d += step){
        const x = a.x + tx * d, z = a.z + tz * d;
        const y = a.y + (b.y - a.y) * (d / len);
        if (h.kind === 'ramp'){
          if (y < 4.2) markObstacleAt(scenicObstacleMask, x, z, 1.5);
        } else {
          const full = fullWidth(h, a.w + (b.w - a.w) * (d / len));
          const off = Math.max(1.5, full / 2 - 0.82);
          markObstacleAt(scenicObstacleMask, x + nx * off, z + nz * off, 0.7);
          markObstacleAt(scenicObstacleMask, x - nx * off, z - nz * off, 0.7);
        }
      }
      carry = (carry - len) % step;
      if (carry < 0) carry += step;
    }
  }
  // 距离变换：到最近建筑/水面/桥墩的切比雪夫距离
  scenicDist = new Int16Array(COLS * ROWS);
  scenicDist.fill(9999);
  const q = [];
  for (let i = 0; i < scenicObstacleMask.length; i++){
    if (scenicObstacleMask[i]){ scenicDist[i] = 0; q.push(i); }
  }
  for (let h = 0; h < q.length; h++){
    const i = q[h], x = i % COLS, z = (i / COLS) | 0, d = scenicDist[i] + 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++){
      if (!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= COLS || nz >= ROWS) continue;
      const j = nz * COLS + nx;
      if (scenicDist[j] > d){ scenicDist[j] = d; q.push(j); }
    }
  }
}

function snapScenicCell(x, z, box, half){
  const [x0, x1, z0, z1] = box;
  const ok = (ix, iz) => ix >= x0 && ix <= x1 && iz >= z0 && iz <= z1 &&
    scenicDist[iz * COLS + ix] > half + 0.2;
  let sx = clamp(Math.round(x), x0, x1), sz = clamp(Math.round(z), z0, z1);
  if (ok(sx, sz)) return [sx, sz];
  for (let r = 1; r <= 12; r++){
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++){
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const nx = sx + dx, nz = sz + dz;
      if (ok(nx, nz)) return [nx, nz];
    }
  }
  return null;
}

function findScenicPath(sx, sz, tx, tz, box, half, edgeAxis, desired){
  if (!scenicDist) return null;
  const [x0, x1, z0, z1] = box;
  const a = snapScenicCell(sx, sz, box, half), b = snapScenicCell(tx, tz, box, half);
  if (!a || !b) return null;
  const si = a[1] * COLS + a[0], ti = b[1] * COLS + b[0];
  const N = COLS * ROWS;
  const g = new Float32Array(N); g.fill(1e9);
  const prev = new Int32Array(N); prev.fill(-1);
  const closed = new Uint8Array(N);
  const heap = [];
  function push(i, f){
    heap.push([f, i]);
    let k = heap.length - 1;
    while (k > 0){
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p;
    }
  }
  function pop(){
    const top = heap[0], last = heap.pop();
    if (heap.length){
      heap[0] = last;
      let k = 0;
      for (;;){
        let l = k * 2 + 1, r = l + 1, m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m;
      }
    }
    return top;
  }
  const free = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 &&
    scenicDist[z * COLS + x] > half + 0.2;
  g[si] = 0; push(si, 0);
  while (heap.length){
    const cur = pop();
    const i = cur[1];
    if (closed[i]) continue;
    closed[i] = 1;
    if (i === ti) break;
    const x = i % COLS, z = (i / COLS) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++){
      if (!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      if (!free(nx, nz)) continue;
      const j = nz * COLS + nx;
      if (closed[j]) continue;
      const coord = edgeAxis === 'x' ? nx : nz;
      const cost = Math.hypot(dx, dz) + 0.10 * Math.abs(coord - desired);
      const ng = g[i] + cost;
      if (ng < g[j]){
        g[j] = ng; prev[j] = i;
        push(j, ng + Math.hypot(b[0] - nx, b[1] - nz) * 1.02);
      }
    }
  }
  if (prev[ti] < 0) return null;
  const path = [];
  let i = ti;
  while (i >= 0){
    path.push([(i % COLS) + 0.5, ((i / COLS) | 0) + 0.5]);
    if (i === si) break;
    i = prev[i];
  }
  path.reverse();
  return path;
}

function chaikinPath(path, iters){
  let p = path;
  for (let k = 0; k < iters; k++){
    if (p.length < 3) break;
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; i++){
      const a = p[i], b = p[i + 1];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}

function resamplePath(path, step){
  if (path.length < 2) return path.slice();
  const out = [path[0]];
  let carry = 0;
  for (let i = 0; i < path.length - 1; i++){
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    let d = step - carry;
    while (d <= len){
      const t = d / len;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      d += step;
    }
    carry = len - (d - step);
  }
  const last = path[path.length - 1];
  if (Math.hypot(out[out.length - 1][0] - last[0], out[out.length - 1][1] - last[1]) > 0.4) out.push(last);
  return out;
}

function eachMaskRect(mask, cb){
  const done = new Uint8Array(COLS * ROWS);
  for (let z = 0; z < ROWS; z++){
    for (let x = 0; x < COLS; x++){
      const i = z * COLS + x;
      if (!mask[i] || done[i]) continue;
      let x1 = x;
      while (x1 + 1 < COLS && mask[z * COLS + x1 + 1] && !done[z * COLS + x1 + 1]) x1++;
      let z1 = z;
      let can = true;
      while (can && z1 + 1 < ROWS){
        const row = (z1 + 1) * COLS;
        for (let xx = x; xx <= x1; xx++){
          if (!mask[row + xx] || done[row + xx]){ can = false; break; }
        }
        if (can) z1++;
      }
      for (let zz = z; zz <= z1; zz++){
        const row = zz * COLS;
        for (let xx = x; xx <= x1; xx++) done[row + xx] = 1;
      }
      cb(x, z, x1 + 1, z1 + 1);
    }
  }
}

function splitChunks(x0, x1, z0, z1, cb){
  const cx0 = clamp(Math.floor(x0 / CHUNK), 0, Math.ceil(COLS / CHUNK) - 1);
  const cx1 = clamp(Math.floor((x1 - EPS) / CHUNK), 0, Math.ceil(COLS / CHUNK) - 1);
  const cz0 = clamp(Math.floor(z0 / CHUNK), 0, Math.ceil(ROWS / CHUNK) - 1);
  const cz1 = clamp(Math.floor((z1 - EPS) / CHUNK), 0, Math.ceil(ROWS / CHUNK) - 1);
  for (let cz = cz0; cz <= cz1; cz++){
    for (let cx = cx0; cx <= cx1; cx++){
      const ax0 = Math.max(x0, cx * CHUNK), ax1 = Math.min(x1, (cx + 1) * CHUNK);
      const az0 = Math.max(z0, cz * CHUNK), az1 = Math.min(z1, (cz + 1) * CHUNK);
      if (ax1 - ax0 > 0.001 && az1 - az0 > 0.001) cb(cx, cz, ax0, ax1, az0, az1);
    }
  }
}

/* ---------- chunk 桶 ---------- */
let CHUNKS_X = 1, CHUNKS_Y = 1;

function chunkKey(cx, cz){ return cx + ',' + cz; }

function ensureChunk(cx, cz){
  const key = chunkKey(cx, cz);
  let ch = chunkByKey.get(key);
  if (!ch){
    ch = {
      cx, cz, key,
      asphalt: new Bucket(), deck: new Bucket(), walk: new Bucket(), paint: new Bucket(), mark: new Bucket(), leaf: new Bucket(), sign: new Bucket(),
      group: null, meshes: [], hasBridge: false, visible: false
    };
    chunkByKey.set(key, ch);
    chunkList.push(ch);
  }
  return ch;
}

function bucketOf(cx, cz, name){
  const ch = ensureChunk(cx, cz);
  return ch[name];
}

function addFlatRect(name, x0, x1, z0, z1, y, col, uvScale){
  if (x1 - x0 < 0.002 || z1 - z0 < 0.002) return;
  const s = uvScale || 4;
  splitChunks(x0, x1, z0, z1, (cx, cz, ax0, ax1, az0, az1) => {
    const b = bucketOf(cx, cz, name);
    b.quad([ax0, y, az0], [ax0, y, az1], [ax1, y, az1], [ax1, y, az0], [0, 1, 0],
      [ax0 / s, az0 / s, ax0 / s, az1 / s, ax1 / s, az1 / s, ax1 / s, az0 / s], col);
  });
}

function addBoxRect(name, x0, x1, z0, z1, y0, y1, col, uvScale){
  if (x1 - x0 < 0.002 || z1 - z0 < 0.002) return;
  splitChunks(x0, x1, z0, z1, (cx, cz, ax0, ax1, az0, az1) => {
    const b = bucketOf(cx, cz, name);
    addBox(b, (ax0 + ax1) / 2, (az0 + az1) / 2, ax1 - ax0, az1 - az0, y0, y1, col, uvScale);
  });
}

// 路面与路缘是地形的一部分。合并到大块静态网格，交给视锥裁剪，
// 只有路灯、雨箅等小物件按玩家距离切换。航拍或列车上看不到贴图接缝。
let streetSurfaces=null;
function streetBucket(x,z,name){
  const key=name+':'+Math.floor(x/160)+','+Math.floor(z/160);
  let b=streetSurfaces.get(key);
  if(!b){b=new Bucket();b.surface=name;streetSurfaces.set(key,b);}
  return b;
}
// 一块网格可以同时含主线和数条相交的匝道。按原始线路分段记下索引范围，
// 不拆网格、不多发绘制调用，亦不把上下两条路按平面坐标合并。
function routeRange(b,road){
  const list=(b.routes??=[]);
  if(list.at(-1)?.road!==road)list.push({road,first:b.idx.length});
}
function indexRoutes(b,geo,surface){
  for(let k=0;k<b.routes.length;k++){
    const {first,road}=b.routes[k];
    indexTops(geo,surface,first,b.routes[k+1]?.first??geo.index.count,road);
  }
}
function finishStreetSurfaces(){
  if(!streetSurfaces)return;
  for(const [key,b] of streetSurfaces){
    if(!b.count())continue;
    // 地形的 paint 是路缘及过街铺面，分块小物件的 paint 才是金属护栏和灯柱。
    const geo=b.geometry(),mesh=new THREE.Mesh(geo,b.surface==='paint'?mats.curb:mats[b.surface]);
    if(b.routes)indexRoutes(b,geo,b.surface);
    else if(b.surface!=='deck')indexTops(geo,b.surface,0,geo.index.count,null);
    mesh.name='cityroads:street:'+key;
    mesh.receiveShadow=true;
    baseGroup.add(mesh);
    stats.triangles+=geo.index.count/3;
  }
  streetSurfaces=null;
  // 门前通道与步道的裁切轮廓到此已完成使命，避免在三角面索引之外
  // 再为整座城市保留一套步道。街具和桥墩仍需查询行车道边界。
  for(const [key,list] of streetFaces){
    let count=0;
    for(const face of list)if(face.kind===CAR)list[count++]=face;
    if(count)list.length=count;
    else streetFaces.delete(key);
  }
}
// 城市按真实车道边、路缘和人行道分片。交叉口与门前短路都从同一组平面裁切，
// 角色取高也用这组平面，避免单格掩码在弯道外角裁掉整段路缘。
const streetFaces=new Map();
const faceKey=(x,z)=>Math.floor(x/8)+Math.floor(z/8)*2048;
const CAR=0,WALK=1,ENTRY=2,RESERVED=3;
// streetFaces 是施工阶段的裁剪轮廓。取高直接读裁剪后实际提交的三角形，
// 每个空间格只保存网格引用和索引偏移，和渲染共用同一份 Float32 顶点。
const streetTops=new Map(),deckTops=new Map(),cutouts=new Map(),topRanges=[],lowerSpans=[];
const TOP_SIZE=2,TOP_STRIDE=8192;
const topKey=(x,z)=>Math.floor(x/TOP_SIZE)+Math.floor(z/TOP_SIZE)*TOP_STRIDE;
function indexTops(geo,surface,first,end,road,layer=null){
  const p=geo.attributes.position.array,n=geo.attributes.normal.array,idx=geo.index.array;
  const src={p,idx,deck:!!road},landing=road&&(road.landing||road.access);
  const size=layer?1:TOP_SIZE;
  let bins=layer?.bins||streetTops;
  if(road){
    bins=deckTops.get(road.id);
    if(!bins){bins=new Map();deckTops.set(road.id,bins);}
  }
  if(!layer)topRanges.push({geo,surface,first,end,id:road?.id??null});
  for(let i=first;i<end;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
    if(n[a+1]<.5)continue; // 挡墙、路缘立面及高架底板
    if(layer){
      const {grade,low,high}=layer;
      // A sloping concourse can have structural supports immediately below
      // it. Select treads relative to their grade at each vertex, not by
      // a single altitude for the whole span.
      const ya=p[a+1]-(grade?grade(p[a],p[a+2]):0);
      const yb=p[b+1]-(grade?grade(p[b],p[b+2]):0);
      const yc=p[c+1]-(grade?grade(p[c],p[c+2]):0);
      if(Math.max(ya,yb,yc)>high||Math.min(ya,yb,yc)<low)continue;
    }
    const lo=landing && Math.min(p[a+1],p[b+1],p[c+1])<=BANK_LIMIT;
    const x0=Math.floor(Math.min(p[a],p[b],p[c])/size),x1=Math.floor(Math.max(p[a],p[b],p[c])/size);
    const z0=Math.floor(Math.min(p[a+2],p[b+2],p[c+2])/size),z1=Math.floor(Math.max(p[a+2],p[b+2],p[c+2])/size);
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const key=x+z*TOP_STRIDE;
      let list=bins.get(key);
      if(!list){list=[];bins.set(key,list);}
      list.push(src,i);
      if(lo){
        let base=streetTops.get(key);
        if(!base){base=[];streetTops.set(key,base);}
        base.push(src,i);
      }
    }
  }
}
let _locX0=1,_locX1=-1,_locZ0=1,_locZ1=-1,_locN=0,_locCuts=null,_locSpans=null;
let _locData=new Float64Array(64*16);
function beginLocalHeight(cx,cz,r){
  if(!streetTops||!city?.landforms){_locX0=1;_locX1=-1;return;}
  if(cx-r>=_locX0&&cx+r<=_locX1&&cz-r>=_locZ0&&cz+r<=_locZ1)return;
  const pad=r+.45;
  const x0=cx-pad,x1=cx+pad,z0=cz-pad,z1=cz+pad;
  _locX0=x0;_locX1=x1;_locZ0=z0;_locZ1=z1;_locN=0;
  const seen=new Set();
  const ix0=Math.floor(x0/TOP_SIZE),ix1=Math.floor(x1/TOP_SIZE);
  const iz0=Math.floor(z0/TOP_SIZE),iz1=Math.floor(z1/TOP_SIZE);
  for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
    const list=streetTops.get(ix+iz*TOP_STRIDE);
    if(!list)continue;
    for(let j=0;j<list.length;j+=2){
      const src=list[j],i=list[j+1];
      const {p,idx,deck}=src;
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx2=p[c],cz2=p[c+2];
      const mnX=ax<bx?(ax<cx2?ax:cx2):(bx<cx2?bx:cx2);
      const mxX=ax>bx?(ax>cx2?ax:cx2):(bx>cx2?bx:cx2);
      if(mxX<x0||mnX>x1)continue;
      const mnZ=az<bz?(az<cz2?az:cz2):(bz<cz2?bz:cz2);
      const mxZ=az>bz?(az>cz2?az:cz2):(bz>cz2?bz:cz2);
      if(mxZ<z0||mnZ>z1)continue;
      const ux=bx-ax,uz=bz-az,vx=cx2-ax,vz=cz2-az;
      const det=ux*vz-uz*vx;
      if(Math.abs(det)<1e-10)continue;
      if(_locN*16+16>_locData.length){
        const next=new Float64Array(_locData.length*2);next.set(_locData);_locData=next;
      }
      const o=_locN*16;
      _locData[o]=mnX;_locData[o+1]=mxX;_locData[o+2]=mnZ;_locData[o+3]=mxZ;
      _locData[o+4]=ax;_locData[o+5]=p[a+1];_locData[o+6]=az;
      _locData[o+7]=ux;_locData[o+8]=uz;_locData[o+9]=vx;_locData[o+10]=vz;
      _locData[o+11]=1/det;_locData[o+12]=p[b+1]-p[a+1];_locData[o+13]=p[c+1]-p[a+1];
      _locData[o+14]=deck?1:0;
      _locN++;
    }
  }
  _locCuts=null;
  for(let fz=Math.floor(z0/8);fz<=Math.floor(z1/8);fz++)for(let fx=Math.floor(x0/8);fx<=Math.floor(x1/8);fx++){
    const holes=cutouts.get(fx+fz*2048);
    if(holes)for(const f of holes){
      if(f.x1<x0||f.x0>x1||f.z1<z0||f.z0>z1)continue;
      if(!_locCuts)_locCuts=[];
      if(!seen.has(f)){seen.add(f);_locCuts.push(f);}
    }
  }
  _locSpans=null;
  for(let si=0;si<lowerSpans.length;si++){
    const sp=lowerSpans[si];
    if(sp.x1<x0||sp.x0>x1||sp.z1<z0||sp.z0>z1)continue;
    if(!_locSpans)_locSpans=[];
    _locSpans.push(sp);
  }
}
function invalidateLocalHeight(){_locX0=1;_locX1=-1;}
function topAt(bins,x,z,local=false){
  const list=bins?.get(local?Math.floor(x)+Math.floor(z)*TOP_STRIDE:topKey(x,z));
  if(!list)return null;
  let h=null;
  for(let j=0;j<list.length;j+=2){
    const {p,idx,deck}=list[j],i=list[j+1];
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
    const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
    if((x<ax&&x<bx&&x<cx)||(x>ax&&x>bx&&x>cx)||
       (z<az&&z<bz&&z<cz)||(z>az&&z>bz&&z>cz))continue;
    const dx=x-ax,dz=z-az,ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-10)continue;
    const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
    if(u<-.000001||v<-.000001||u+v>1.000001)continue;
    const y=p[a+1]+(p[b+1]-p[a+1])*u+(p[c+1]-p[a+1])*v;
    if(deck && bins===streetTops && y>BANK_LIMIT+1e-6)continue;
    if(h==null||y>h)h=y;
  }
  return h;
}
// 包围盒里的最高点只用于剔除检查，不能将整只角色放到附近最高的台阶上。
// 喉部和两爪之间的窄钢条不一定穿过任何一个足底采样点。
function nearTop(bins,x,z,r,size){
  if(!bins)return -Infinity;
  let h=-Infinity;
  const l=x-r,t=z-r,u=x+r,v=z+r;
  for(let iz=Math.floor(t/size);iz<=Math.floor(v/size);iz++)
    for(let ix=Math.floor(l/size);ix<=Math.floor(u/size);ix++){
      const list=bins.get(ix+iz*TOP_STRIDE);
      if(!list)continue;
      for(let j=0;j<list.length;j+=2){
        const {p,idx,deck}=list[j],i=list[j+1];
        const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
        const y=Math.max(p[a+1],p[b+1],p[c+1]);
        if(y<=h||Math.min(p[a],p[b],p[c])>u||Math.max(p[a],p[b],p[c])<l||
           Math.min(p[a+2],p[b+2],p[c+2])>v||Math.max(p[a+2],p[b+2],p[c+2])<t)continue;
        h=Math.max(h,deck&&bins===streetTops?Math.min(y,BANK_LIMIT):y);
      }
    }
  return h;
}
// 独立场地保留自己的坐标系。移动甲板只在船内查高，不向船底或岸上投影。
function walkLayer(grade=null){
  const bins=new Map();
  let bx0=Infinity,bx1=-Infinity,bz0=Infinity,bz1=-Infinity;
  return {
    addTreads(geo,low,high,end=geo.index.count){
      indexTops(geo,'tread',0,end,null,{bins,low,high,grade});
      const p=geo.attributes.position.array,idx=geo.index.array;
      for(let i=0;i<end;i++){
        const k=idx[i]*3,x=p[k],z=p[k+2];
        if(x<bx0)bx0=x;if(x>bx1)bx1=x;if(z<bz0)bz0=z;if(z>bz1)bz1=z;
      }
    },
    at:(x,z)=>(x<bx0||x>bx1||z<bz0||z>bz1)?null:topAt(bins,x,z,true),
    peak:(x,z,r)=>(x+r<bx0||x-r>bx1||z+r<bz0||z-r>bz1)?-Infinity:nearTop(bins,x,z,r,1)
  };
}
function footprint(points){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  const planes=[];
  for(let i=0;i<4;i++){
    const a=points[i],b=points[(i+1)%4];
    x0=Math.min(x0,a.x);x1=Math.max(x1,a.x);
    z0=Math.min(z0,a.z);z1=Math.max(z1,a.z);
    const dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);
    if(n<.00001)continue;
    const c=points[(i+2)%4],sign=((c.x-a.x)*dz-(c.z-a.z)*dx)<0?-1:1;
    const u=sign*dz/n,v=-sign*dx/n;
    planes.push(u,v,-u*a.x-v*a.z);
  }
  return {x0,x1,z0,z1,planes};
}
function rectFace(x0,z0,x1,z1){
  return {x0,x1,z0,z1,planes:[1,0,-x0,-1,0,x1,0,1,-z0,0,-1,z1]};
}
function indexFace(face,kind,owner,a,b,h=0,overlay=false){
  if(face.planes.length<9)return;
  face.owner=owner;face.kind=kind;face.a=a;face.b=b;face.h=h;
  const pad=kind===CAR ? .75 : 0;
  for(let z=Math.floor((face.z0-pad)/8);z<=Math.floor((face.z1+pad)/8);z++)
    for(let x=Math.floor((face.x0-pad)/8);x<=Math.floor((face.x1+pad)/8);x++){
      const key=x+z*2048;
      if(kind===RESERVED){
        let holes=cutouts.get(key);
        if(!holes){holes=[];cutouts.set(key,holes);}
        holes.push(face);
      }
      if(overlay)continue; // 航站楼的薄漆另行绘制，保留下方连续的沥青
      let list=streetFaces.get(key);
      if(!list){list=[];streetFaces.set(key,list);}
      list.push(face);
    }
}
function onFace(f,x,z,pad=0){
  if(x<f.x0-pad||x>f.x1+pad||z<f.z0-pad||z>f.z1+pad)return false;
  const planes=f.planes;
  for(let i=0;i<planes.length;i+=3)if(planes[i]*x+planes[i+1]*z+planes[i+2]<-pad-.00001)return false;
  return true;
}
function carriageAt(x,z,self=-2,pad=0){
  if(city?.site&&typeof newBayRoads!=='undefined'&&newBayRoads.paving(x,z))return false;
  const list=streetFaces.get(faceKey(x,z));
  if(list)for(const f of list)if(f.kind===CAR&&f.owner!==self&&onFace(f,x,z,pad))return true;
  return false;
}
function streetHeight(x,z){
  if(x>=_locX0&&x<=_locX1&&z>=_locZ0&&z<=_locZ1){
    if(_locCuts)for(let ci=0;ci<_locCuts.length;ci++){const f=_locCuts[ci];if(onFace(f,x,z))return f.profile?f.profile(x,z):f.h;}
    let street=null;
    const d=_locData,end=_locN*16;
    for(let o=0;o<end;o+=16){
      if(x<d[o]||x>d[o+1]||z<d[o+2]||z>d[o+3])continue;
      const dx=x-d[o+4],dz=z-d[o+6],inv=d[o+11];
      const u=(dx*d[o+10]-dz*d[o+9])*inv;
      if(u<-.000001||u>1.000001)continue;
      const v=(dz*d[o+7]-dx*d[o+8])*inv;
      if(v<-.000001||u+v>1.000001)continue;
      const y=d[o+5]+d[o+12]*u+d[o+13]*v;
      if(d[o+14]&&y>BANK_LIMIT+1e-6)continue;
      if(street===null||y>street)street=y;
    }
    if(!_locSpans)return street;
    for(let si=0;si<_locSpans.length;si++){
      const span=_locSpans[si];
      if(x<span.x0||x>span.x1||z<span.z0||z>span.z1)continue;
      const {b,step,joint}=span,s=b.along(x,z),off=Math.abs(b.across(x,z));
      if(s<0||s>b.length||off>b.half)continue;
      const lane=b.roadWidth*.5,walk=off>lane;
      if(walk && Math.min(s,b.length-s)<joint)continue;
      const section=Math.floor(s/step);
      const a=Math.min(section*step,b.length-step)-.016,c=a+step+.032;
      let top=lerp(b.height(a),b.height(c),(s-a)/(c-a));
      if(walk)top+=off<lane+.142 ? .113 : .105;
      else if(Math.min(s,b.length-s)>=joint){
        if(Math.abs(off-lane+.16)<.041||Math.abs(off-.095)<.04||
            (b.roadWidth>6&&section%4<2&&Math.abs(off-lane*.52)<.036))top+=PAINT_LIFT;
        for(const station of [b.start,b.end]){
          if(Math.abs(s-station)<.1145)top=Math.max(top,b.height(station)+.004);
        }
      }
      return street==null?top:Math.max(top,street);
    }
    return street;
  }
  const holes=cutouts.get(faceKey(x,z));
  if(holes)for(const f of holes)if(onFace(f,x,z))return f.profile?f.profile(x,z):f.h;
  const street=topAt(streetTops,x,z);
  // CBAY 只画下层车道与桥身慢行道。两端六个节间的步道由本模块
  // 裁剪，横街开口处不能再按整格 bridgeGrid 抬高一层步道。
  for(const span of lowerSpans){
    if(x<span.x0||x>span.x1||z<span.z0||z>span.z1)continue;
    const {b,step,joint}=span,s=b.along(x,z),off=Math.abs(b.across(x,z));
    if(s<0||s>b.length||off>b.half)continue;
    const lane=b.roadWidth*.5,walk=off>lane;
    if(walk && Math.min(s,b.length-s)<joint)continue;
    const section=Math.floor(s/step);
    const a=Math.min(section*step,b.length-step)-.016,c=a+step+.032;
    // 桥由约 1.38 m 一段的直板构成。与桥板共用纵断面端点，
    // 而不是把桥头标高 .041 沿整座桥延伸。
    let top=lerp(b.height(a),b.height(c),(s-a)/(c-a));
    if(walk)top+=off<lane+.142 ? .113 : .105;
    else if(Math.min(s,b.length-s)>=joint){
      if(Math.abs(off-lane+.16)<.041||Math.abs(off-.095)<.04||
          (b.roadWidth>6&&section%4<2&&Math.abs(off-lane*.52)<.036))top+=PAINT_LIFT;
      for(const station of [b.start,b.end]){
        if(Math.abs(s-station)<.1145)top=Math.max(top,b.height(station)+.004);
      }
    }
    return street==null?top:Math.max(top,street);
  }
  return street;
}
function shorePoint(p,off){return {x:p.x+p.nx*off,z:p.z+p.nz*off};}
function laneFace(a,b,lo,hi){
  return footprint([shorePoint(a,lo),shorePoint(a,hi),shorePoint(b,hi),shorePoint(b,lo)]);
}
// 丁字口的外角沿横街切线收进，绘制的路面与两侧人行道的切口共用端点。
function taperFor(road){
  const mouths=[];
  road.mouths?.forEach((m,k)=>{
    if(!m)return;
    const p=road.samples[k?road.samples.length-1:0],sign=k?1:-1;
    const denom=p.tx*m.tz-p.tz*m.tx;
    if(Math.abs(denom)<.38)return;
    const skew=-(p.nx*m.tz-p.nz*m.tx)/denom;
    mouths.push({d:p.d,skew,sign,run:Math.max(4,road.width*.825*Math.abs(skew))});
  });
  return (p,off)=>{
    let back=0;
    for(const m of mouths)if(m.skew*off*m.sign<0)
      back+=m.skew*off*Math.max(0,1-Math.abs(m.d-p.d)/m.run);
    return {x:p.x+p.nx*off+p.tx*back,z:p.z+p.nz*off+p.tz*back};
  };
}
// 只给临水尽端收边。工地、桥头和出入口同样可能没有普通横街，
// 不能从“最后一个节点”推断是否封口。所有尺寸都从各自最后一段反量。
const QUAY_ENDS=new Map([
  ['st-i1','loading'],['st-i3','loading'],['st-p2','loading'],['st-p6','loading'],
  // 南港二期移到西岸后，二号码头路不再是工地入口。
  ['st-i2','loading'],
  ['st-p3','pickup'],['cape-05','pickup'],['cape-l5','walk']
]);
function prepareQuayEnd(road){
  const use=QUAY_ENDS.get(road.id);
  if(!use||road.closed||road.crossing||road.mouths?.[1])return;
  const pts=road.samples,tip=pts.at(-1),prev=road.points.at(-2);
  let room=Math.min(12,Math.hypot(tip.x-prev.x,tip.z-prev.z)-.5);
  for(const ix of road.junctions)room=Math.min(room,road.length-ix.d-ix.clearR-1);
  if(room<3)return;
  road.quay={use,room};
  // 把侧石内收成四分之一圆。仅重采样最后 2.5 米，不越过原路面和两边步道。
  const radius=Math.min(.48,road.width*.10);
  const at=(back,inset=0)=>({...tip,x:tip.x-tip.tx*back,z:tip.z-tip.tz*back,
    d:road.length-back,quayInset:inset});
  while(pts.length>1&&pts.at(-1).d>road.length-2.55)pts.pop();
  pts.push(at(2.5),at(1.75),at(1));
  for(let i=0;i<=6;i++){
    const angle=Math.PI*i/12;
    pts.push(at(radius*(1-Math.sin(angle)),radius*(1-Math.cos(angle))));
  }
  stats.quayEnds++;
}
function quayShoulder(p,side){
  if(!p.quayInset)return p;
  return {...p,x:p.x-p.nx*side*p.quayInset,z:p.z-p.nz*side*p.quayInset};
}
function indexStreetFaces(){
  for(const r of polyRoads){
    if(r.elevated)continue;
    prepareQuayEnd(r);
    const half=r.width/2,outer=half+(r.crossing?0:.2)+r.walk+r.verge,edge=taperFor(r);
    const pts=r.samples,last=pts.at(-1);
    if(r.seam)r.seamStart=0;
    else if(r.id.startsWith('quay-')&&
      (last.x===0&&last.z>=0&&last.z<NEW_Y||last.z===0&&last.x>=0&&last.x<NEW_X))r.seamStart=r.length;
    for(let i=0;i<pts.length;i++){
      const a=pts[i];
      const extent=half-(a.quayInset||0);
      a.left=edge(a,extent);a.right=edge(a,-extent);
      if(!i)continue;
      const b=pts[i-1];
      if(inOldCity((a.x+b.x)/2,(a.z+b.z)/2))continue;
      b.carriage=footprint([b.right,b.left,a.left,a.right]);
      indexFace(b.carriage,CAR,r.polyIndex,b,a,r.crossing ? .041 : r.surfaceY);
      if(r.walk>.04||r.verge>.04)for(const sign of [-1,1]){
        const from=quayShoulder(b,sign),to=quayShoulder(a,sign);
        indexFace(laneFace(from,to,sign*half,sign*outer),WALK,r.polyIndex,b,a);
      }
    }
  }
  for(const h of highwayList){
    if(!h.landing&&!h.access)continue;
    for(let i=1;i<h.samples.length;i++){
      const a=h.samples[i-1],b=h.samples[i];
      if(Math.min(a.y,b.y)>BANK_LIMIT)continue;
      indexFace(footprint([shorePoint(a,-a.full/2),shorePoint(a,a.full/2),
        shorePoint(b,b.full/2),shorePoint(b,-b.full/2)]),CAR,-1,a,b,Math.min(a.y,b.y));
    }
  }
  // T1 到达层的实体站台和触感边带由航站楼模块绘制。上层只保留 fy-dep 的平直桥面。
  const t=city.site?.terminal;
  if(t){
    const reserve=(u0,v0,u1,v1,h,profile=null,overlay=false)=>{
      const corners=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{
        const [x,z]=city.site.world(u,v);
        return {x,z};
      });
      const face=footprint(corners);
      if(profile)face.profile=profile;
      indexFace(face,RESERVED,-1,null,null,h,overlay);
    };
    // 先登记西门坡道，它在接送平台上挖出一条通往门槛的缓坡。
    reserve(-1.65,18.85,0,22.15,.016,(x,z)=>
      lerp(.016,.1125,clamp(-city.site.local(x,z)[0]/1.65,0,1)));
    reserve(-6.676,-1.5,-.153,t.d-.5,.1125);
    // The side door crosses into the hall a few centimetres beyond its
    // centre plane. Keep the plaza level under the whole threshold.
    reserve(25.6,-.18,27.4,.1,.0415);
    reserve(1,-14.16,t.w-5,-.04,.0415);
    for(let i=0;i<6;i++){
      const v=19.05+i*.632;
      reserve(-12.9,v-.159,-7.1,v+.159,ARRIVAL_Y+PAINT_LIFT,null,true);
    }
  }
  // 地铁明挖口和地下车站的电梯、梯井始终保留真实开口。
  const cut=city.railCut;
  if(cut)indexFace(rectFace(cut.x0,cut.z0,cut.x1,cut.z1),RESERVED,-1,null,null,null);
  if(typeof newBayRoads!=='undefined'&&city.site)for(const [l,t,r,b] of newBayRoads.cover)
    indexFace(rectFace(l,t,r,b),RESERVED,-1,null,null,.013);
  for(const hole of city.stationCuts||[])if(hole.points?.length===4)
    indexFace(footprint(hole.points.map(([x,z])=>({x,z}))),RESERVED,-1,null,null,null);
}
function surfaceCuts(bounds,owner,kind){
  const {x0,z0,x1,z1}=bounds;
  let found;
  for(let iz=Math.floor(z0/8);iz<=Math.floor(z1/8);iz++)
    for(let ix=Math.floor(x0/8);ix<=Math.floor(x1/8);ix++){
      const list=streetFaces.get(iz*2048+ix);
      if(!list)continue;
      for(const f of list){
        if(f.owner===owner||f.x0>=x1-.00001||f.x1<=x0+.00001||f.z0>=z1-.00001||f.z1<=z0+.00001)continue;
        if(kind===CAR&&f.kind!==RESERVED&&(f.kind!==CAR||f.h<bounds.h||f.h===bounds.h&&f.owner>owner))continue;
        if(kind===WALK&&f.kind===WALK&&f.owner>owner)continue;
        (found??=new Set()).add(f);
      }
    }
  return found;
}
// 对凸多边形作差。只递归裁切位于当前半平面内部的部分，插值保留顶点 UV 和坡高。
function subtractFace(pieces,clip){
  const planes=clip.planes,next=[];
  for(let poly of pieces){
    let separate=false;
    for(let i=0;i<planes.length&&!separate;i+=3){
      const u=planes[i],v=planes[i+1],c=planes[i+2];
      separate=true;
      for(const p of poly)if(u*p[0]+v*p[2]+c>.000001){separate=false;break;}
    }
    if(separate){next.push(poly);continue;}
    for(let i=0;i<planes.length&&poly.length>=3;i+=3){
      const u=planes[i],v=planes[i+1],c=planes[i+2],inside=[],outside=[];
      let a=poly[poly.length-1],da=u*a[0]+v*a[2]+c;
      for(const p of poly){
        const dp=u*p[0]+v*p[2]+c;
        if(da*dp<0){
          const t=da/(da-dp),cut=a.map((d,j)=>d+(p[j]-d)*t);
          inside.push(cut);outside.push(cut);
        }
        if(dp<=0)outside.push(p);
        if(dp>=0)inside.push(p);
        a=p;da=dp;
      }
      if(outside.length>2)next.push(outside);
      poly=inside;
    }
  }
  return next;
}
function trimFrontage(bucket,points,n,uv,col,cuts){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,,z] of points){
    x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
  }
  let lots;
  for(let z=Math.floor(z0);z<z1;z++)for(let x=Math.floor(x0);x<x1;x++){
    if(x>=0&&z>=0&&x<COLS&&z<ROWS&&!buildingMask[z*COLS+x])continue;
    const b=city?.buildingAt?.(x,z);
    if(b)(lots??=new Set()).add(b);
  }
  if(!lots&&!cuts)return false;
  let pieces=[points.map((p,i)=>[...p,uv[2*i],uv[2*i+1]])];
  if(lots)for(const b of lots)pieces=subtractFace(pieces,
    b.airport&&b.footprint?.length===4?footprint(b.footprint):rectFace(b.x0,b.y0,b.x1+1,b.y1+1));
  if(cuts)for(const clip of cuts){
    if(!pieces.length)break;
    if(clip.x0>=x1-.00001||clip.x1<=x0+.00001||clip.z0>=z1-.00001||clip.z1<=z0+.00001)continue;
    pieces=subtractFace(pieces,clip);
  }
  if(!pieces.length)stats.stripSkipped++;
  for(const p of pieces)for(let i=2;i<p.length;i++)bucket.tri(p[0],p[i-1],p[i],n,col);
  return true;
}
function addChunkQuad(name,p1,p2,p3,p4,n,uv,col,midX,midZ,frontage=false,cuts=null){
  const cx=clamp(Math.floor(midX/CHUNK),0,CHUNKS_X-1);
  const cz=clamp(Math.floor(midZ/CHUNK),0,CHUNKS_Y-1);
  const b=streetSurfaces?streetBucket(midX,midZ,name):bucketOf(cx,cz,name);
  if(frontage&&trimFrontage(b,[p1,p2,p3,p4],n,uv,col,cuts))return;
  b.quad(p1,p2,p3,p4,n,uv,col);
}
function addOrientedRect(name, cx, cz, len, wid, y0, y1, angle, col, uvScale){
  const owner=CITYPARTS.current();
  if(owner && y1-y0>1 && len<1.35 && wid<1.35)
    (owner.feet??=[]).push({x:cx,z:cz,r:Math.max(len,wid)*.5});
  if(name==='walk' && y0<.22 && y1>.42)
    window.CONTACT3?.cityPart(cx,cz,len,wid,y0,y1-y0,-angle);
  const b = streetSurfaces && name==='mark'?streetBucket(cx,cz,name):bucketOf(
    clamp(Math.floor(cx / CHUNK), 0, CHUNKS_X - 1),
    clamp(Math.floor(cz / CHUNK), 0, CHUNKS_Y - 1),
    name
  );
  const first=b.pos.length;
  addOrientedBox(b, cx, cz, len, wid, y0, y1, angle, col, uvScale);
  if(guard)guardRange(b,first);
}

/* ---------- 路面 / 人行道 / 路缘 / 排水口 ---------- */
function buildSurfaces(){
  if(!roadParts.length)return;
  eachMaskRect(roadMask, (x0, z0, x1, z1) => {
    const st = styleAt((x0 + x1) / 2, (z0 + z1) / 2);
    addFlatRect('asphalt', x0, x1, z0, z1, Y_ROAD, hexRGB(st.asphalt), 8);
  });
  eachMaskRect(walkMask, (x0, z0, x1, z1) => {
    const st = styleAt((x0 + x1) / 2, (z0 + z1) / 2);
    addBoxRect('walk', x0, x1, z0, z1, 0, Y_WALK, hexRGB(st.walk), 2.25);
  });
}

// b.path 是从门外第一格到路侧最后一格的格数。窄巷按实际空隙收宽，
// 入口两端落在门槛和人行带轮廓上，不用矩形延伸到车流中心。
const ENTRY_Y=.137;
function buildEntrancePaths(){
  let id=-10;
  for(const b of city.allBuildings||city.buildings||[]){
    const e=b.entrance,span=b.path;
    if(!e||!Number.isInteger(span)||span<1||b.airport||b.marina||b.newBay)continue;
    const dir=b.dir||e.dir,dx=dir==='E'?1:dir==='W'?-1:0,dz=dir==='N'?-1:dir==='S'?1:0;
    if(!dx&&!dz)continue;
    const x=e.x+.5-dx*.5,z=e.y+.5-dz*.5;
    const local=(u,v)=>({x:x+u*dx-v*dz,z:z+u*dz+v*dx});
    let half=(b.complex||b.landmark) ? .98 : b.infill ? .68 : .82;
    for(let k=0;k<span;k++){
      const tx=e.x+k*dx,tz=e.y+k*dz;
      if(half>.49&&(city.buildingAt?.(tx+dz,tz-dx)||city.buildingAt?.(tx-dz,tz+dx)))half=.49;
      if(tx<0||tz<0||tx>=COLS||tz>=ROWS||!isNewCell(tx,tz))continue;
      const i=maskIndex(tx,tz);
      if(roadMask[i]||polyRoadMask[i]||buildingMask[i]||walkMask[i])continue;
      walkMask[i]=2;stats.entranceCells++;
      if(!polyWalkMask[i])stats.sidewalkCells++;
    }
    const length=span+.34,owner=id--;
    const start={x,z,nx:-dz,nz:dx,d:0},end={...local(length,0),nx:-dz,nz:dx,d:length};
    const shape=laneFace(start,end,-half,half),cuts=surfaceCuts(shape,owner,ENTRY);
    const st=styleAt(x,z);
    const top=hexRGB(st.walk).map(v=>v*1.07),trim=hexRGB(st.curb);
    const inset=half-.074;
    addPolyStrip('walk',start,end,-inset,inset,ENTRY_Y,top,2.25,ENTRY_Y,cuts);
    for(const side of [-1,1]){
      const v=side*half,w=side*inset;
      addPolyStrip('paint',start,end,Math.min(v,w),Math.max(v,w),ENTRY_Y,trim,2.25,ENTRY_Y,cuts);
      const a=local(side>0?0:length,v),q=local(side>0?length:0,v);
      addChunkQuad('paint',[a.x,Y_BASE,a.z],[q.x,Y_BASE,q.z],[q.x,ENTRY_Y,q.z],[a.x,ENTRY_Y,a.z],
        [-dz*side,0,dx*side],[0,0,length,0,length,.12,0,.12],trim,(a.x+q.x)*.5,(a.z+q.z)*.5,true,cuts);
    }
    indexFace(shape,ENTRY,owner,null,null,ENTRY_Y);
    stats.entrancePaths++;
  }
}
function addCurbBox(x0, x1, z0, z1, col){
  // 严格不覆盖旧城：只裁掉 x<99 且 z<94 的角
  if (z1 <= NEW_Y + 0.01 && x0 < NEW_X) x0 = NEW_X;
  if (x1 <= NEW_X + 0.01 && z0 < NEW_Y) z0 = NEW_Y;
  if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
  addBoxRect('paint', x0, x1, z0, z1, 0, Y_CURB, col, 4);
}

function buildCurbs(){
  if(!roadParts.length)return;
  // 横向路缘：z 边界
  for (let z = 1; z < ROWS; z++){
    let run = -1;
    for (let x = 0; x <= COLS; x++){
      let edge = false, color = CONCRETE;
      if (x < COLS){
        const a = roadMask[(z - 1) * COLS + x];
        const b = roadMask[z * COLS + x];
        if (a !== b && (isNewCell(x, z - 1) || isNewCell(x, z))){
          edge = true;
          color = hexRGB(styleAt(x + 0.5, (a ? z - 0.5 : z + 0.5)).curb);
        }
      }
      if (edge){
        if (run < 0){ run = x; }
      } else if (run >= 0){
        addCurbBox(run, x, z - 0.17, z + 0.17, color);
        run = -1;
      }
    }
  }
  // 纵向路缘：x 边界
  for (let x = 1; x < COLS; x++){
    let run = -1;
    for (let z = 0; z <= ROWS; z++){
      let edge = false, color = CONCRETE;
      if (z < ROWS){
        const a = roadMask[z * COLS + x - 1];
        const b = roadMask[z * COLS + x];
        if (a !== b && (isNewCell(x - 1, z) || isNewCell(x, z))){
          edge = true;
          color = hexRGB(styleAt((a ? x - 0.5 : x + 0.5), z + 0.5).curb);
        }
      }
      if (edge){
        if (run < 0) run = z;
      } else if (run >= 0){
        addCurbBox(x - 0.17, x + 0.17, run, z, color);
        run = -1;
      }
    }
  }
}

function inAnyIntersection(x, z, pad){
  if (!intersectionList) return false;
  const p = pad || 0;
  for (const it of intersectionList){
    if (x >= it.x0 - p && x <= it.x1 + p && z >= it.z0 - p && z <= it.z1 + p) return true;
  }
  return false;
}

function addDrainAt(x, z, axis){
  if (x < NEW_X && z < NEW_Y) return; // 旧城一格不碰
  const lx = axis === 'x' ? 1.15 : 0.55;
  const lz = axis === 'x' ? 0.55 : 1.15;
  addBoxRect('paint', x - lx / 2, x + lx / 2, z - lz / 2, z + lz / 2, Y_MARK - 0.006, Y_MARK + 0.001, [0.13, 0.14, 0.15], 2);
  addBoxRect('paint', x - lx * 0.38, x + lx * 0.38, z - lz * 0.32, z + lz * 0.32, Y_MARK + 0.001, Y_MARK + 0.006, [0.015, 0.018, 0.02], 2);
  stats.drains++;
}

function buildIntersectionDrains(){
  for (const it of intersectionList){
    // 四个路口角内侧，避开斑马线与停止线
    addDrainAt(it.x0 + 0.55, it.z0 + 0.55, 'x');
    addDrainAt(it.x1 - 0.55, it.z0 + 0.55, 'x');
    addDrainAt(it.x0 + 0.55, it.z1 - 0.55, 'y');
    addDrainAt(it.x1 - 0.55, it.z1 - 0.55, 'y');
  }
}

function buildDrains(){
  for (const r of roadParts){
    const st = KIND_STYLE[r.district] || KIND_STYLE.downtown;
    const len = r.axis === 'x' ? r.x1 - r.x0 : r.z1 - r.z0;
    if (len < 20) continue;
    const step = st.drainStep;
    const off = r.width / 2 - 0.48;
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    let n = 0;
    for (let s = 8; s < len - 4; s += step){
      for (let side = -1; side <= 1; side += 2){
        if (hash(r.order * 31.7 + s * 0.37 + side * 9.1) < st.drainSkip) continue;
        let x, z;
        if (r.axis === 'x'){ x = r.x0 + s; z = cz + side * off; }
        else { x = cx + side * off; z = r.z0 + s; }
        if (x < NEW_X && z < NEW_Y) continue;
        if (inAnyIntersection(x, z, 1.8)) continue;
        addDrainAt(x, z, r.axis);
        n++;
      }
    }
  }
}

/* ---------- 路口与标线 ---------- */
let intersectionList = [];

function computeIntersections(){
  const out = [], seen = new Set();
  for (let i = 0; i < roadParts.length; i++){
    const a = roadParts[i];
    for (let j = i + 1; j < roadParts.length; j++){
      const b = roadParts[j];
      if (a.axis === b.axis) continue;
      const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1);
      const z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1);
      if (x1 - x0 < 0.6 || z1 - z0 < 0.6) continue;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const key = Math.round(cx * 2) + ':' + Math.round(cz * 2);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ x0, x1, z0, z1, cx, cz, roads: [a, b] });
    }
  }
  intersectionList = out;
  for (const r of roadParts) r.inter = [];
  for (const it of out){
    for (const r of roadParts){
      if (r.axis === 'x'){
        if (it.z1 > r.z0 + 0.1 && it.z0 < r.z1 - 0.1 && it.x1 > r.x0 && it.x0 < r.x1){
          r.inter.push([Math.max(r.x0, it.x0 - 0.8), Math.min(r.x1, it.x1 + 0.8)]);
        }
      } else {
        if (it.x1 > r.x0 + 0.1 && it.x0 < r.x1 - 0.1 && it.z1 > r.z0 && it.z0 < r.z1){
          r.inter.push([Math.max(r.z0, it.z0 - 0.8), Math.min(r.z1, it.z1 + 0.8)]);
        }
      }
    }
  }
  for (const r of roadParts){
    r.inter.sort((p, q) => p[0] - q[0]);
    const merged = [];
    for (const seg of r.inter){
      if (seg[1] - seg[0] < 0.01) continue;
      const last = merged[merged.length - 1];
      if (last && seg[0] <= last[1] + 0.01) last[1] = Math.max(last[1], seg[1]);
      else merged.push(seg.slice());
    }
    r.inter = merged;
  }
  return out;
}

function subtractIntervals(start, end, intervals){
  if (end <= start) return [];
  const cuts = [];
  for (const it of intervals){
    const a = Math.max(start, it[0]), b = Math.min(end, it[1]);
    if (b > a) cuts.push([a, b]);
  }
  cuts.sort((p, q) => p[0] - q[0]);
  const out = [];
  let cur = start;
  for (const c of cuts){
    if (c[0] > cur + 0.01) out.push([cur, c[0]]);
    if (c[1] > cur) cur = c[1];
  }
  if (cur < end - 0.01) out.push([cur, end]);
  return out;
}

function markRect(axis, a, b, fixed, width, color, y){
  if (b - a < 0.02) return;
  if (axis === 'x') addFlatRect('mark', a, b, fixed - width / 2, fixed + width / 2, y, color, 2);
  else addFlatRect('mark', fixed - width / 2, fixed + width / 2, a, b, y, color, 2);
}

function solidLine(r, fixed, color, width, y){
  const start = r.axis === 'x' ? r.x0 : r.z0;
  const end = r.axis === 'x' ? r.x1 : r.z1;
  for (const seg of subtractIntervals(start, end, r.inter)){
    markRect(r.axis, seg[0], seg[1], fixed, width, color, y);
  }
}

function dashedLine(r, fixed, color, width, on, off, y, phase){
  const start = r.axis === 'x' ? r.x0 : r.z0;
  const end = r.axis === 'x' ? r.x1 : r.z1;
  let s = start + (phase || 0);
  while (s < end){
    const e = Math.min(end, s + on);
    if (e > start){
      for (const seg of subtractIntervals(Math.max(start, s), e, r.inter)){
        markRect(r.axis, seg[0], seg[1], fixed, width, color, y);
      }
    }
    s += on + off;
  }
}

function buildMarkings(){
  for (const r of roadParts){
    if (r.width < 2.2) continue;
    const st = KIND_STYLE[r.district] || KIND_STYLE.downtown;
    const cy = r.axis === 'x' ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2;
    const lanes = Math.max(2, Math.round(r.width / 3));
    const laneW = r.width / lanes;
    const edgeOff = r.width / 2 - 0.42;
    const phase = hash(r.order * 3.77) * 3;
    // 边线
    solidLine(r, cy - edgeOff, WHITE, 0.16, Y_MARK);
    solidLine(r, cy + edgeOff, WHITE, 0.16, Y_MARK);
    // 中心线
    if (st.center === 'double' && r.width >= 6.5){
      solidLine(r, cy - 0.22, YELLOW, 0.14, Y_MARK + 0.001);
      solidLine(r, cy + 0.22, YELLOW, 0.14, Y_MARK + 0.001);
    } else {
      dashedLine(r, cy, YELLOW, 0.18, st.laneDash, st.laneGap, Y_MARK + 0.001, phase);
    }
    // 车道分隔
    for (let i = 1; i < lanes; i++){
      if (i === lanes / 2) continue;
      const off = -r.width / 2 + i * laneW;
      dashedLine(r, cy + off, WHITE, 0.14, st.laneDash, st.laneGap, Y_MARK, phase + i * 1.7);
    }
  }
  for (const it of intersectionList) buildCrosswalks(it);
}

function buildCrosswalks(it){
  const y = Y_MARK + 0.002;
  const white = [0.90, 0.91, 0.88];
  // 找横/纵路
  const h = it.roads.find(r => r.axis === 'x');
  const v = it.roads.find(r => r.axis === 'y');
  if (!h || !v) return;
  const zA = it.z0 + 0.42, zB = it.z1 - 0.42;
  const xA = it.x0 + 0.42, xB = it.x1 - 0.42;
  // 横向路两侧（西 / 东）
  if (h.x0 < it.x0 - 3.2){
    zebraX(it.x0 - 3.0, it.x0 - 0.7, zA, zB, y, white);
    // 东行车道停止线（南半）
    addFlatRect('mark', it.x0 - 3.55, it.x0 - 3.22, it.cz + 0.18, zB, y + 0.001, white, 2);
    stats.crosswalks++;
  }
  if (h.x1 > it.x1 + 3.2){
    zebraX(it.x1 + 0.7, it.x1 + 3.0, zA, zB, y, white);
    addFlatRect('mark', it.x1 + 3.22, it.x1 + 3.55, zA, it.cz - 0.18, y + 0.001, white, 2);
    stats.crosswalks++;
  }
  // 纵向路两侧（北 / 南）
  if (v.z0 < it.z0 - 3.2){
    zebraZ(it.z0 - 3.0, it.z0 - 0.7, xA, xB, y, white);
    addFlatRect('mark', xA, it.cx - 0.18, it.z0 - 3.55, it.z0 - 3.22, y + 0.001, white, 2);
    stats.crosswalks++;
  }
  if (v.z1 > it.z1 + 3.2){
    zebraZ(it.z1 + 0.7, it.z1 + 3.0, xA, xB, y, white);
    addFlatRect('mark', it.cx + 0.18, xB, it.z1 + 3.22, it.z1 + 3.55, y + 0.001, white, 2);
    stats.crosswalks++;
  }
}

function zebraBars(span0, span1, cb){
  // 斑马线沿跨越方向居中排布，避免出现“左半边有、右半边空”
  const span = Math.max(0.5, span1 - span0);
  const bar = 0.42, gap = 0.42, step = bar + gap;
  let n = Math.max(2, Math.floor((span + gap) / step));
  const total = n * bar + (n - 1) * gap;
  let s = (span0 + span1) / 2 - total / 2;
  for (let i = 0; i < n; i++){
    cb(s, s + bar);
    s += step;
  }
}
function zebraX(x0, x1, z0, z1, y, col){
  zebraBars(z0, z1, (a, b) => addFlatRect('mark', x0, x1, a, b, y, col, 2));
}
function zebraZ(z0, z1, x0, x1, y, col){
  zebraBars(x0, x1, (a, b) => addFlatRect('mark', a, b, z0, z1, y, col, 2));
}

/* ---------- 地面基底 / 远景合并层 ---------- */
function groundPlane(w, h, cx, cz, y, material){
  const geo = new THREE.PlaneGeometry(w, h);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++){
    const px = pos.getX(i), py = pos.getY(i);
    uv.setXY(i, (px + w / 2) / 12, (py + h / 2) / 12);
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx, y, cz);
  mesh.receiveShadow = true;
  return mesh;
}

function buildBase(){
  baseGroup = new THREE.Group();
  baseGroup.name = 'cityroads:base';
  if(city.landforms){
    const points=path=>path.map(p=>new THREE.Vector2(p[0],-p[1]));
    function land(path,lagoon,cut,island){
      const shape=new THREE.Shape(points(path));
      for(const hole of city.stationCuts || [])if(hole.island===island)
        shape.holes.push(new THREE.Path(points(hole.points)));
      if(lagoon)shape.holes.push(new THREE.Path(points(lagoon.points)));
      if(cut){
        const {x0,x1,z0,z1}=cut;
        shape.holes.push(new THREE.Path(points([[x0,z0],[x0,z1],[x1,z1],[x1,z0]])));
      }
      const geo=new THREE.ShapeGeometry(shape);
      const uv=geo.attributes.uv,pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++) uv.setXY(i,pos.getX(i)/12,pos.getY(i)/12);
      const mesh=new THREE.Mesh(geo,mats.base);
      mesh.rotation.x=-Math.PI/2; mesh.position.y=Y_BASE;mesh.receiveShadow=true;
      baseGroup.add(mesh);
    }
    city.landforms.forEach((l,i)=>{
      const p=i?l.points:[[0,NEW_Y],[NEW_X,NEW_Y],[NEW_X,0]].concat(l.points.slice(1));
      land(p,city.lagoons[i],i===0?city.railCut:null,i);
    });
    if(city.site&&typeof newBayRoads!=='undefined'){
      // Keep the plaza at its pedestrian height, with the same concrete and
      // world-space texture coordinates as the neighbouring city ground.
      const plaza=new Bucket();
      function patch(l,t,r,b,y){
        const quad=[[l,y,t],[l,y,b],[r,y,b],[r,y,t]];
        plaza.quad(...quad,[0,1,0],quad.flatMap(([x,,z])=>[x/12,-z/12]),[1,1,1]);
      }
      for(const [l,t,r,b] of newBayRoads.pavingAreas)patch(l,t,r,b,.038);
      // The recessed sills sit just below the inner gallery floor.
      for(const {w,cx,cz,nz} of newBayArcades){
        const half=(w-3.26)/2,z=cz-nz*1.43;
        patch(cx-half,z-1.43,cx+half,z+1.43,.035);
      }
      const mesh=new THREE.Mesh(plaza.geometry(),mats.base);
      mesh.receiveShadow=true;
      baseGroup.add(mesh);
    }
    if(city.fringe){
      land(city.fringe.ring,null,null,-1);
      // 最外一格接到环城街的路边。沿用外围地面的世界 UV，四角共用斜边。
      const rim=new Bucket();
      const corners=d=>[[d,d],[d,NEW_Y-d],[NEW_X-d,NEW_Y-d],[NEW_X-d,d]]
        .map(([x,z])=>[x,d?0:Y_BASE,z]);
      const outer=corners(0),inner=corners(1);
      for(let i=0;i<4;i++){
        const j=(i+1)%4,face=[outer[i],outer[j],inner[j],inner[i]];
        rim.quad(...face,[0,1,0],face.flatMap(([x,,z])=>[x/12,-z/12]),[1,1,1]);
      }
      const mesh=new THREE.Mesh(rim.geometry(),mats.base);
      mesh.receiveShadow=true;
      baseGroup.add(mesh);
    }
    return;
  }
  // 右侧长条 x=99..COLS
  baseGroup.add(groundPlane(COLS - NEW_X, ROWS, (COLS + NEW_X) / 2, ROWS / 2, Y_BASE, mats.base));
  // 下侧长条 x=0..99, z=94..ROWS
  baseGroup.add(groundPlane(NEW_X, ROWS - NEW_Y, NEW_X / 2, (ROWS + NEW_Y) / 2, Y_BASE, mats.base));
}

function recomputeClearance(){
  let mc = null;
  for (const h of highwayList){
    if (!h.samples || h.kind !== 'deck') continue;
    for (const s of h.samples){
      if(s.y<4 && city.landforms)continue;
      const c = s.y - DECK_T;
      if (mc === null || c < mc) mc = c;
    }
  }
  for (const r of polyRoads){
    if (r.elevated && r.minClear != null && (mc === null || r.minClear < mc)) mc = r.minClear;
  }
  stats.minClearance = mc == null ? null : +mc.toFixed(2);
}

function buildCoarse(){
  // 岛城的铺面和标线均有实景网格。远景底色每格一像素，避免上传四份同值像素。
  const S = city.landforms?1:2;
  const cw = COLS * S, chh = ROWS * S;
  const c = makeCanvas(cw, chh), g = c.getContext('2d');
  const img = g.createImageData(cw, chh), d = img.data;
  function pix(x, z, r, gg, b, a){
    if (x < 0 || z < 0 || x >= COLS || z >= ROWS) return;
    for (let dz = 0; dz < S; dz++){
      const row = ((z * S + dz) * cw + x * S) * 4;
      for (let dx = 0; dx < S; dx++){
        const o = row + dx * 4;
        d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = a;
      }
    }
  }
  for (let z = 0; z < ROWS; z++){
    for (let x = 0; x < COLS; x++){
      const i = z * COLS + x;
      if(city.landforms){
        const ch=city._ground[z][x];
        if(!ch || ch==='w2' || !city.landAt(x,z))continue;
        if(city.site?.airfield(x+.5,z+.5))continue;
        if(ch==='z')pix(x,z,43,74,54,162);
        else if(ch==='g')pix(x,z,96,84,67,96);
        else if(ch==='y' && !polyWalkMask[i])pix(x,z,130,132,124,44);
        else if(ch==='c')pix(x,z,96,95,87,84);
        continue;
      }
      if (roadMask[i]) pix(x, z, 48, 52, 59, 255);
      else if (walkMask[i]) pix(x, z, 112, 114, 116, 255);
    }
  }
  g.putImageData(img, 0, 0);
  // 高架粗模
  g.lineCap = 'round'; g.lineJoin = 'round';
  if(!city.landforms)for (const h of highwayList){
    g.strokeStyle = '#343941';
    g.lineWidth = Math.max(8, (h.kind === 'ramp' ? 5.5 : DECK_W) * S);
    g.beginPath();
    for (let i = 0; i < h.points.length; i++){
      const p = h.points[i];
      if (i === 0) g.moveTo(p.x * S, p.z * S); else g.lineTo(p.x * S, p.z * S);
    }
    g.stroke();
    g.strokeStyle = 'rgba(180,160,90,.55)';
    g.lineWidth = 1.6;
    g.stroke();
  }
  // 景观弯道 / 弯曲匝道粗模
  for (const road of scenicList){
    if (!road.path.length) continue;
    g.strokeStyle = '#383c43';
    g.lineWidth = Math.max(4, road.width * S);
    g.beginPath();
    for (let i = 0; i < road.path.length; i += 2){
      const p = road.path[i];
      if (i === 0) g.moveTo(p.x * S, p.z * S); else g.lineTo(p.x * S, p.z * S);
    }
    g.stroke();
    g.strokeStyle = 'rgba(190,170,95,.5)';
    g.lineWidth = 1.2;
    g.stroke();
  }
  for (const r of scenicRamps){
    g.strokeStyle = '#3e434b';
    g.lineWidth = Math.max(5, 5 * S);
    g.beginPath();
    for (let i = 0; i < r.pts.length; i++){
      if (i === 0) g.moveTo(r.pts[i][0] * S, r.pts[i][1] * S);
      else g.lineTo(r.pts[i][0] * S, r.pts[i][1] * S);
    }
    g.stroke();
  }
  // 海湾城的地面街道已经是常驻网格，不叠加一条低清黄线。
  if(!city.landforms)for (const road of polyRoads){
    if (road.crossing || !road.samples || road.samples.length < 2) continue;
    const cs = classStyle(road.class);
    g.strokeStyle = road.elevated ? '#3a4048' : '#343941';
    g.lineWidth = Math.max(3, road.width * S * 0.9);
    g.beginPath();
    for (let i = 0; i < road.samples.length; i += 2){
      const p = road.samples[i];
      if (i === 0) g.moveTo(p.x * S, p.z * S); else g.lineTo(p.x * S, p.z * S);
    }
    g.stroke();
    g.strokeStyle = road.class === 'highway' || road.class === 'expressway' ? 'rgba(210,180,90,.5)' : 'rgba(190,170,95,.35)';
    g.lineWidth = 1.1;
    g.stroke();
  }
  if(city.railCut){
    const {x0,x1,z0,z1}=city.railCut;
    g.clearRect(x0*S,z0*S,(x1-x0)*S,(z1-z0)*S);
  }
  g.save();g.globalCompositeOperation='destination-out';g.fillStyle='#000';
  for(const hole of city.stationCuts||[]){
    g.beginPath();for(const [x,z] of hole.points)g.lineTo(x*S,z*S);g.closePath();g.fill();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  tex.coarse = t;
  mats.coarse.map = t;
  mats.coarse.needsUpdate = true;
  const geo = new THREE.PlaneGeometry(COLS, ROWS);
  coarseMesh = new THREE.Mesh(geo, mats.coarse);
  coarseMesh.rotation.x = -Math.PI / 2;
  coarseMesh.position.set(COLS / 2, Y_COARSE, ROWS / 2);
  coarseMesh.renderOrder = -1;
  coarseMesh.name = 'cityroads:coarse';
}


/* ---------- 地面景观弯道（滨水 / 林荫） ---------- */
const SCENIC_W = 4.0;          // 路面宽（2 车道）
const SCENIC_OUT = 0.70;       // 外侧绿化带
const SCENIC_IN = 0.35;        // 内侧人行道
const SCENIC_CURB = 0.20;
const Y_SCENIC = 0.026;
const Y_SCENIC_WALK = 0.15;
const Y_SCENIC_MARK = 0.036;

function inGridRoad(x, z){
  const ix = Math.floor(x), iz = Math.floor(z);
  if (ix < 0 || iz < 0 || ix >= COLS || iz >= ROWS) return false;
  const m = gridRoadMask || roadMask;
  return !!(m && m[iz * COLS + ix]);
}

function buildScenicRoads(){
  if (polyRoads.length) return;
  const defs = [
    {
      id: 'scenic-east', name: '东岸滨水弯道',
      start: [490, 4], end: [490, 371], box: [455, 494, 2, 374],
      edgeAxis: 'x', desired: 490, half: 3.6, district: 'waterfront',
      width: 3.2, verge: 0.55, walk: 0.15, curb: 0.16
    },
    {
      id: 'scenic-south', name: '南岸林荫弯道',
      start: [4, 371], end: [492, 371], box: [2, 494, 330, 375],
      edgeAxis: 'z', desired: 371, half: 3.2, district: 'industrial',
      width: 4.2, verge: 0.65, walk: 0.20, curb: 0.18
    }
  ];
  for (const def of defs){
    let raw = null, usedHalf = def.half;
    for (const h of [def.half, def.half - 0.4, def.half - 0.8, def.half - 1.2]){
      raw = findScenicPath(def.start[0], def.start[1], def.end[0], def.end[1], def.box, h, def.edgeAxis, def.desired);
      if (raw){ usedHalf = h; break; }
    }
    if (!raw || raw.length < 12){
      warn('景观弯道无可用走廊: ' + def.id);
      continue;
    }
    const path = resamplePath(chaikinPath(raw, 2), 1.8);
    if (path.length < 4) continue;
    const samples = [];
    let length = 0;
    for (let i = 0; i < path.length; i++){
      const p = path[i];
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      let tl = Math.hypot(tx, tz);
      if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
      tx /= tl; tz /= tl;
      if (i > 0) length += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]);
      samples.push({ x: p[0], z: p[1], tx, tz, nx: -tz, nz: tx, d: length });
    }
    const mid = samples[Math.floor(samples.length / 2)];
    const e1 = def.edgeAxis === 'x' ? (COLS - (mid.x + mid.nx * 4)) : (ROWS - (mid.z + mid.nz * 4));
    const e2 = def.edgeAxis === 'x' ? (COLS - (mid.x - mid.nx * 4)) : (ROWS - (mid.z - mid.nz * 4));
    const road = {
      id: def.id, name: def.name, edgeAxis: def.edgeAxis,
      path: samples, length, width: def.width, verge: def.verge, walk: def.walk, curb: def.curb,
      surfaceY: def.id === 'scenic-south' ? 0.028 : 0.026,
      outerSign: e1 < e2 ? 1 : -1,
      corridorHalf: usedHalf, treeAcc: 0
    };
    road.district = districtKindAt(mid.x, mid.z);
    // 真实建筑净距（欧氏）+ 障碍格净距（切比雪夫，保守）
    let minB = 999, minObs = 999;
    const bs = (city && Array.isArray(city.buildings)) ? city.buildings : [];
    for (let si = 0; si < samples.length; si += 2){
      const p = samples[si];
      for (const b of bs){
        const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1);
        const dz = Math.max(b.y0 - p.z, 0, p.z - b.y1);
        const dd = Math.hypot(dx, dz);
        if (dd < minB) minB = dd;
      }
      const ix = Math.floor(p.x), iz = Math.floor(p.z);
      if (ix >= 0 && iz >= 0 && ix < COLS && iz < ROWS) minObs = Math.min(minObs, scenicDist[iz * COLS + ix]);
    }
    road.minBuildingDist = +minB.toFixed(2);
    road.minObstacleDist = minObs;
    if (stats.scenicMinClearance == null || minB < stats.scenicMinClearance) stats.scenicMinClearance = +minB.toFixed(2);
    buildScenicGeometry(road);
    scenicList.push(road);
    stats.scenicRoads++;
    stats.scenicLength += length;
  }
}

function addScenicLine(road, a, b, off, width, col, y){
  const al = { x: a.x + a.nx * (off + width / 2), z: a.z + a.nz * (off + width / 2) };
  const ar = { x: a.x + a.nx * (off - width / 2), z: a.z + a.nz * (off - width / 2) };
  const bl = { x: b.x + b.nx * (off + width / 2), z: b.z + b.nz * (off + width / 2) };
  const br = { x: b.x + b.nx * (off - width / 2), z: b.z + b.nz * (off - width / 2) };
  const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
  addChunkQuad('mark',
    [ar.x, y, ar.z], [al.x, y, al.z], [bl.x, y, bl.z], [br.x, y, br.z],
    [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], col, midX, midZ);
}

const ICO_V = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
  ];
  return v.map(p => {
    const l = Math.hypot(p[0], p[1], p[2]);
    return [p[0] / l, p[1] / l, p[2] / l];
  });
})();
const ICO_F = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
];

function addIcoCanopy(cx, cz, cy, rx, ry, rz, col, seed){
  const jitter = 0.92 + hash(seed * 4.1) * 0.18;
  for (const f of ICO_F){
    const pts = f.map(i => {
      const v = ICO_V[i];
      return [cx + v[0] * rx * jitter, cy + v[1] * ry, cz + v[2] * rz * jitter];
    });
    const ux = pts[1][0] - pts[0][0], uy = pts[1][1] - pts[0][1], uz = pts[1][2] - pts[0][2];
    const vx = pts[2][0] - pts[0][0], vy = pts[2][1] - pts[0][1], vz = pts[2][2] - pts[0][2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const ox = pts[0][0] - cx, oy = pts[0][1] - cy, oz = pts[0][2] - cz;
    if (nx * ox + ny * oy + nz * oz < 0){
      const tmp = pts[1]; pts[1] = pts[2]; pts[2] = tmp;
      nx = -nx; ny = -ny; nz = -nz;
    }
    const cxChunk = clamp(Math.floor(cx / CHUNK), 0, CHUNKS_X - 1);
    const czChunk = clamp(Math.floor(cz / CHUNK), 0, CHUNKS_Y - 1);
    bucketOf(cxChunk, czChunk, 'leaf').tri(pts[0], pts[1], pts[2], [nx, ny, nz], col);
  }
}

function addScenicTree(x, z, angle, seed){
  const g1 = [0.06 + hash(seed * 1.7) * 0.04, 0.13 + hash(seed * 2.3) * 0.06, 0.06 + hash(seed * 3.1) * 0.03];
  const g2 = [g1[0] * 1.15, g1[1] * 1.12, g1[2] * 1.05];
  addOrientedRect('paint', x, z, 0.58, 0.58, Y_SCENIC_WALK, Y_SCENIC_WALK + 0.14, angle, [0.18, 0.18, 0.19], 2);
  addOrientedRect('paint', x, z, 0.16, 0.16, Y_SCENIC_WALK, Y_SCENIC_WALK + 1.9, angle, [0.18, 0.12, 0.07], 2);
  addIcoCanopy(x, z, Y_SCENIC_WALK + 2.15, 1.02, 0.92, 1.02, g1, seed);
  addIcoCanopy(x, z, Y_SCENIC_WALK + 2.85, 0.72, 0.66, 0.72, g2, seed + 1.7);
  stats.trees++;
}

function buildScenicGeometry(road){
  const W = road.width, OUTC = road.verge, INC = road.walk, CURBC = road.curb;
  const SY = road.surfaceY || Y_SCENIC, MY = SY + 0.010;
  const half = W / 2;
  const st = KIND_STYLE[road.district] || KIND_STYLE.waterfront;
  const asphaltCol = hexRGB(st.asphalt);
  const walkCol = hexRGB(st.walk);
  const curbCol = hexRGB(st.curb);
  const grassCol = [0.028, 0.050, 0.028];
  const outSign = road.outerSign;
  const inSign = -outSign;
  for (let i = 0; i < road.path.length - 1; i++){
    const a = road.path[i], b = road.path[i + 1];
    const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
    const len = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z));
    const angle = Math.atan2(b.z - a.z, b.x - a.x);
    const cross = inGridRoad(a.x, a.z) || inGridRoad(b.x, b.z) || inGridRoad(midX, midZ);

    const La = { x: a.x + a.nx * half, z: a.z + a.nz * half };
    const Ra = { x: a.x - a.nx * half, z: a.z - a.nz * half };
    const Lb = { x: b.x + b.nx * half, z: b.z + b.nz * half };
    const Rb = { x: b.x - b.nx * half, z: b.z - b.nz * half };
    addChunkQuad('asphalt',
      [Ra.x, SY, Ra.z], [La.x, SY, La.z], [Lb.x, SY, Lb.z], [Rb.x, SY, Rb.z],
      [0, 1, 0],
      [0, 0, W / 6, 0, W / 6, len / 6, 0, len / 6],
      asphaltCol, midX, midZ);

    if (!cross){
      // 中心双黄 + 两侧白边线
      addScenicLine(road, a, b, 0.13, 0.10, YELLOW, MY);
      addScenicLine(road, a, b, -0.13, 0.10, YELLOW, MY);
      addScenicLine(road, a, b, half - 0.24, 0.10, WHITE, MY);
      addScenicLine(road, a, b, -(half - 0.24), 0.10, WHITE, MY);

      const ox = midX + a.nx * outSign * (half + OUTC / 2);
      const oz = midZ + a.nz * outSign * (half + OUTC / 2);
      addOrientedRect('leaf', ox, oz, len + 0.05, OUTC, 0, Y_SCENIC_WALK, angle, grassCol, 2);
      const ix = midX + a.nx * inSign * (half + INC / 2);
      const iz = midZ + a.nz * inSign * (half + INC / 2);
      addOrientedRect('walk', ix, iz, len + 0.05, INC, 0, Y_SCENIC_WALK, angle, walkCol, 2);
      addOrientedRect('paint', midX + a.nx * outSign * (half + CURBC / 2),
        midZ + a.nz * outSign * (half + CURBC / 2),
        len + 0.05, CURBC, 0, Y_SCENIC_WALK - 0.02, angle, curbCol, 2);
      addOrientedRect('paint', midX + a.nx * inSign * (half + CURBC / 2),
        midZ + a.nz * inSign * (half + CURBC / 2),
        len + 0.05, CURBC, 0, Y_SCENIC_WALK - 0.02, angle, curbCol, 2);

      // 外侧绿化带行道树
      road.treeAcc += len;
      while (road.treeAcc >= 8.0){
        road.treeAcc -= 8.0;
        const tx = midX + a.nx * outSign * (half + OUTC * 0.5);
        const tz = midZ + a.nz * outSign * (half + OUTC * 0.5);
        if (tx > 1 && tz > 1 && tx < COLS - 1 && tz < ROWS - 1 && !inGridRoad(tx, tz)){
          const ix2 = Math.floor(tx), iz2 = Math.floor(tz);
          if (scenicDist[iz2 * COLS + ix2] > 1.2){
            addScenicTree(tx, tz, angle, road.path.length + i);
          }
        }
      }
    }
  }
}


/* ---------- class + points 路网：地面道路 / 高架 / 街道家具 ---------- */
function addPolyLine(road, a, b, off, width, col, y){
  const al = { x: a.x + a.nx * (off + width / 2), z: a.z + a.nz * (off + width / 2) };
  const ar = { x: a.x + a.nx * (off - width / 2), z: a.z + a.nz * (off - width / 2) };
  const bl = { x: b.x + b.nx * (off + width / 2), z: b.z + b.nz * (off + width / 2) };
  const br = { x: b.x + b.nx * (off - width / 2), z: b.z + b.nz * (off - width / 2) };
  const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
  addChunkQuad('mark',
    [ar.x, y, ar.z], [al.x, y, al.z], [bl.x, y, bl.z], [br.x, y, br.z],
    [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], col, midX, midZ,true);
}

// 过街坡道、桥面和其上的标线共用坡度法线，湿路反光不会在白线上突然变平。
function gradeNormal(a,b,y0,y1){
  const dy=y1-y0;
  if(!dy)return [0,1,0];
  const dx=b.x-a.x,dz=b.z-a.z,run=Math.hypot(dx,dz);
  if(run<.0001)return [0,1,0];
  const length=Math.hypot(run,dy),k=-dy/(length*run);
  return [dx*k,run/length,dz*k];
}
function addPolyStrip(name, a, b, o0, o1, y, col, uvScale, endY=y,cuts=null){
  const p1 = { x: a.x + a.nx * o0, z: a.z + a.nz * o0 };
  const p2 = { x: a.x + a.nx * o1, z: a.z + a.nz * o1 };
  const p3 = { x: b.x + b.nx * o1, z: b.z + b.nz * o1 };
  const p4 = { x: b.x + b.nx * o0, z: b.z + b.nz * o0 };
  const s = uvScale || 3;
  const midX = (p1.x + p3.x) / 2, midZ = (p1.z + p3.z) / 2;
  addChunkQuad(name,
    [p1.x, y, p1.z], [p2.x, y, p2.z], [p3.x, endY, p3.z], [p4.x, endY, p4.z],
    gradeNormal(a,b,y,endY),
    [0, a.d/s, (o1 - o0) / s, a.d/s, (o1 - o0) / s, b.d/s, 0, b.d/s],
    col, midX, midZ,true,cuts);
}

function addGroundLamp(x, z, angle, baseY, side, col){
  const poleCol = hexRGB(0x1c1e22);
  const armAng = angle + Math.PI / 2;
  const lx = x - Math.cos(armAng) * side * 1.42;
  const lz = z - Math.sin(armAng) * side * 1.42;
  const ceiling=baseY+4.4+DECK_T;
  if(overheadBlocked(x,z,baseY,4.4,1.42)||
     typeof CITYDECK!=='undefined'&&(CITYDECK.below(x,z,ceiling)||CITYDECK.below(lx,lz,ceiling)))return;
  addOrientedRect('paint', x, z, 0.16, 0.16, baseY, baseY + 4.4, angle, poleCol, 2);
  const ax = x - Math.cos(angle + Math.PI / 2) * side * 0.7;
  const az = z - Math.sin(angle + Math.PI / 2) * side * 0.7;
  addOrientedRect('paint', ax, az, 1.5, 0.12, baseY + 4.28, baseY + 4.4, angle + Math.PI / 2, poleCol, 2);
  addOrientedRect('paint', lx, lz, 0.64, 0.40, baseY + 4.18, baseY + 4.34, armAng, [0.16, 0.17, 0.19], 2);
  addBox(glowBucket, lx, lz, 0.38, 0.22, baseY + 4.16, baseY + 4.19, col || GLOW, 2);
  stats.lamps++;
}

function addPolyDrain(x, z, angle, y){
  // 箅子嵌在沥青里。仅绘制可见的金属面和缝隙，不叠放四个凸盒。
  const tx=Math.cos(angle),tz=Math.sin(angle);
  const at=d=>({x:x+d*tx,z:z+d*tz,nx:-tz,nz:tx,d});
  addPolyStrip('paint',at(-.46),at(.46),-.22,.22,y+.0015,[.075,.082,.09],2);
  const a=at(-.32),b=at(.32);
  for(let k=-1;k<=1;k++)addPolyStrip('paint',a,b,k*.133-.0275,k*.133+.0275,
    y+PAINT_LIFT,[.012,.014,.016],2);
  stats.drains++;
}

// 街尾下沉成与岸边步道相接的平坡。只封住原有铺面的薄侧边，中央不加横坎。
function finishQuayEdge(road,col){
  const end=road.samples.at(-1),half=road.width*.5-end.quayInset;
  const face=(lo,hi,top)=>{
    const a=shorePoint(end,lo),b=shorePoint(end,hi);
    addChunkQuad('paint',[a.x,Y_BASE,a.z],[a.x,top,a.z],[b.x,top,b.z],[b.x,Y_BASE,b.z],
      [end.tx,0,end.tz],[0,0,0,.1,hi-lo,.1,hi-lo,0],col,end.x,end.z,true);
  };
  face(-half,half,road.surfaceY);
  for(const side of [-1,1]){
    const inner=side*half,curb=side*(half+.2),outer=side*(half+.2+road.walk);
    face(Math.min(inner,curb),Math.max(inner,curb),end.walkY-.009);
    face(Math.min(curb,outer),Math.max(curb,outer),end.walkY);
  }
}
// 门前铺面登记完成后再选边。黄色虚线标出港区临时装卸段，白色短线用于接送。
// 街尾留出掉头和过街空间，狭窄渡口巷不划停车位。
function markQuayEnds(){
  for(const road of polyRoads){
    if(!road.quay)continue;
    const {use,room}=road.quay,half=road.width/2,y=road.surfaceY+PAINT_LIFT;
    const chalk=[.62,.61,.56],amber=[.83,.53,.12],at=d=>streetSample(road,road.length-d);
    const stripe=(u,v,l,r,col)=>addPolyStrip('mark',at(v),at(u),Math.min(l,r),Math.max(l,r),y,col,1);
    const narrow=use==='walk'||road.width<4.3;
    // 停止线止于两侧路缘内，来向减速标线由疏至密。
    stripe(.54,.68,-half+.17,half-.17,chalk);
    for(const back of [2,2.85,4.05]){
      if(back+.2>room)break;
      stripe(back,back+.106,narrow?-half+.32:.2,half-.24,chalk);
    }
    const start=5.5,finish=start+(use==='loading'?5.4:4.35);
    if(narrow||finish+.45>room)continue;
    for(const side of [1,-1]){
      const pad=laneFace(at(finish+.45),at(start-.45),side*(half-1.7),side*(half+.75+road.walk));
      if(surfaceCuts(pad,road.polyIndex,ENTRY)?.size)continue;
      // 直接开向人行道的门没有独立引道，另留半扇门的净宽。
      if(city._entranceList?.some(e=>onFace(pad,e.x+.5,e.y+.5,.85)))continue;
      const col=use==='loading'?amber:chalk,edge=side*(half-.14),inner=side*(half-1.7);
      for(const d of [start,finish-.09])stripe(d,d+.09,edge,inner,col);
      for(let d=start+.09;d<finish-.22;d+=1.12)
        stripe(d,Math.min(d+.68,finish-.09),edge,edge-side*.095,col);
      if(use==='loading')stats.quayLoading++;else stats.quayPickup++;
      break;
    }
  }
}
// 接送区的路缘至站台只剩 42.4 cm。横向放坡，路面一侧与过街漆齐平，
// 靠楼一侧始终接到黑黄边带。沿路的两端渐变回正常路缘高度。
function arrivalsKerb(a,b,half,curbCol,walkCol,cuts){
  const edge=-6.676-TIDE_INTERCHANGE.berth.lane;
  const span=edge-half,midX=(a.x+b.x)*.5,midZ=(a.z+b.z)*.5;
  const run=Math.hypot(a.x-b.x,a.z-b.z)||1;
  const corner=(p,d)=>{
    const q=shorePoint(p,d);
    return [q.x,lerp(p.berthY,.1125,(d-half)/span),q.z];
  };
  const cross=(.1125-(a.berthY+b.berthY)*.5)/span;
  const rise=(b.berthY-a.berthY)*.5/run;
  const k=1/Math.hypot(1,cross,rise);
  const normal=[-k*(cross*a.nx+rise*a.tx),k,-k*(cross*a.nz+rise*a.tz)];
  const uv=[0,a.d,span,a.d,span,b.d,0,b.d];
  const band=(name,start,end,col)=>addChunkQuad(name,corner(a,start),corner(a,end),
    corner(b,end),corner(b,start),normal,uv,col,midX,midZ,true,cuts);
  band('paint',half,half+.20,curbCol);
  band('walk',half+.20,edge,walkCol);
  const l=corner(b,half),r=corner(a,half);
  addChunkQuad('paint',[l[0],Y_BASE,l[2]],[r[0],Y_BASE,r[2]],r,l,
    [-a.nx,0,-a.nz],[0,0,run,0,run,.1,0,.1],curbCol,midX,midZ,true,cuts);
}
function buildPolyGround(road){
  const st = KIND_STYLE[road.district] || KIND_STYLE.downtown;
  const cls = road.class;
  const half = road.width / 2;
  const SY = road.surfaceY;
  const MY = SY + PAINT_LIFT;
  const rawAsphalt = hexRGB(st.asphalt);
  const baseCol = classColor(cls, [Math.min(1, rawAsphalt[0] * 1.24), Math.min(1, rawAsphalt[1] * 1.24), Math.min(1, rawAsphalt[2] * 1.24)]);
  const walkCol = hexRGB(st.walk).map(v => Math.min(1, v * 1.10));
  const curbCol = hexRGB(st.curb);
  const grassCol = [0.028, 0.050, 0.028];
  const edgePoint=taperFor(road);
  const centerDouble = road.width>=6.75;
  // 共用里程参数计算下沉路缘，避免把路口背面的步行带整段削平。
  for(const pt of road.samples){
    let h=Y_WALK;
    if(road.quay)h=lerp(SY+.012,Y_WALK,smoothstep((road.length-pt.d-.4)/2.1));
    if(road.seamStart!=null){
      const d=Math.abs(pt.d-road.seamStart);
      h=.042+(Y_WALK-.042)*smoothstep((d-.62)/2.43);
    }
    for(const u of road.zebras||[]){
      const gap=Math.abs(pt.d-u);
      const d=road.closed?Math.min(gap,road.length-gap):gap;
      if(d<2.5)h=Math.min(h,SY+.017+(Y_WALK-SY-.017)*clamp((d-1)/1.5,0,1));
    }
    if(road.id==='air-curb'&&city.site){
      const [u,v]=city.site.local(pt.x,pt.z);
      if(Math.abs(u-TIDE_INTERCHANGE.berth.lane)<.02&&v>=-1.5&&v<=41.5){
        const raised=smoothstep((Math.abs(v-20.63)-2.18)/1.52);
        pt.berthY=lerp(SY+PAINT_LIFT,.1125,raised);
        h=Math.min(h,lerp(SY+.012,Y_WALK,raised));
      }
    }
    if(road.marinaCross!=null){
      const gap=Math.abs(pt.d-road.marinaCross);
      h=Math.min(h,lerp(.065,Y_WALK,smoothstep((gap-3.17)/1.85)));
    }
    pt.walkY=h;
  }
  if(road.seamStart!=null && city.fringe)joinOldStreet(road,baseCol.map(v=>v*.35),walkCol);
  let lampAcc=0,drainAcc=0,lampSide=1;

  for (let i = 0; i < road.samples.length - 1; i++){
    const a = road.samples[i], b = road.samples[i + 1];
    const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
    if (inOldCity(midX, midZ)) continue;
    const len = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z));
    const angle = Math.atan2(b.z - a.z, b.x - a.x);
    const pid = road.polyIndex;
    const oldDist=Math.hypot(Math.max(-midX,0,midX-NEW_X),Math.max(-midZ,0,midZ-NEW_Y));
    const ease=smoothstep(oldDist/19);
    const paving=road.seam || oldDist<19 ? baseCol.map(v=>v*(.35+.65*ease)) : baseCol;
    const along=(a.d+b.d)*.5;
    let nearIx = false;
    for (const ix of (city.landforms?road.junctions:polyIxList)){
      if(city.landforms){
        const gap=Math.abs(along-ix.d),d=road.closed?Math.min(gap,road.length-gap):gap;
        if(d<ix.clearR+len*.5){nearIx=true;break;}
        continue;
      }
      if (ix.a !== pid && ix.b !== pid) continue;
      const d = Math.hypot(midX - ix.x, midZ - ix.z);
      const other=ix.a===pid?ix.rb:ix.ra;
      const inset=other && Math.max(other.width,road.width)>=5 && other.class!=='local'?2.99:.42;
      if (d < (other?other.width*.5:ix.clearR)+inset){ nearIx = true; break; }
    }
    const onZebra=road.zebras?.some(u=>{
      const d=Math.abs(along-u);
      return (road.closed?Math.min(d,road.length-d):d)<(u===road.marinaCross?4.4:1.58)+len*.5;
    });
    const curb=road.id==='air-curb'&&city.site?.local(midX,midZ);
    const forecourt=curb&&Math.abs(curb[0]-TIDE_INTERCHANGE.berth.lane)<4&&
      curb[1]>-3&&curb[1]<TIDE_INTERCHANGE.berth.start;
    const quayEnd=road.quay&&road.length-b.d<road.quay.room;
    const cross = nearIx || onZebra || forecourt || quayEnd || inGridRoad(midX, midZ) || nearOtherRoad(pid,midX,midZ,.15) ||
      (!city.landforms&&(inOtherPoly(pid,midX,midZ)||inOtherPoly(pid,a.x,a.z)||inOtherPoly(pid,b.x,b.z)));

    const La=a.left||edgePoint(a,half),Ra=a.right||edgePoint(a,-half);
    const Lb=b.left||edgePoint(b,half),Rb=b.right||edgePoint(b,-half);
    addChunkQuad('asphalt',
      [Ra.x, SY, Ra.z], [La.x, SY, La.z], [Lb.x, SY, Lb.z], [Rb.x, SY, Rb.z],
      [0, 1, 0],
      [0, a.d/6, road.width/6, a.d/6, road.width/6, b.d/6, 0, b.d/6],
      paving,midX,midZ,true,a.carriage?surfaceCuts(a.carriage,pid,CAR):null);

    const retired=city.site&&typeof newBayRoads!=='undefined'&&newBayRoads.replaced(road.id,midX,midZ);
    if (!cross&&!retired){
      // 窄巷留白，普通街只刷一根短虚线。双黄、边线和分道线只用于干道。
      // 按里程裁切每一段，过弯或曲线采样加密时也保持相同节距。
      function dash(off,width,color,period,painted){
        const point=d=>{
          const t=(d-a.d)/(b.d-a.d);
          return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),nx:a.nx+t*(b.nx-a.nx),nz:a.nz+t*(b.nz-a.nz)};
        };
        for(let s=Math.floor(a.d/period)*period;s<b.d;s+=period){
          const f=Math.max(s,a.d),t=Math.min(s+painted,b.d);
          if(t-f>.01)addPolyLine(road,point(f),point(t),off,width,color,MY);
        }
      }
      if(centerDouble){
        addPolyLine(road,a,b, half-.21,.071,[.56,.56,.54],MY);
        addPolyLine(road,a,b,-half+.21,.071,[.56,.56,.54],MY);
        for(const side of [-1,1])addPolyLine(road,a,b,side*.115,.081,[.86,.64,.23],MY);
      }else if(cls!=='local' && road.width>=4.1){
        dash(0,.070,[.55,.49,.34],3.6,1.52);
      }
      if(road.lanes>=4)for(let k=1;k<road.lanes;k++){
        const off=-half+road.width*k/road.lanes;
        if(Math.abs(off)>.38)dash(off,.07,[.63,.63,.59],4.3,1.91);
      }
    }
    {
      // 横街只切去真实相交的部分，锐角处余下的三角地仍有铺装。
      if (road.walk > 0.04 || road.verge > 0.04){
        const from=a,to=b;
        for (const side of [-1, 1]){
          const a=quayShoulder(from,side),b=quayShoulder(to,side);
          let nx=a.nx,nz=a.nz;
          if(a.quayInset||b.quayInset){
            const run=Math.hypot(b.x-a.x,b.z-a.z)||1;
            nx=(a.z-b.z)/run;nz=(b.x-a.x)/run;
          }
          const outer=half+.2+road.walk+road.verge;
          const q0=shorePoint(a,side*half),q1=shorePoint(a,side*outer);
          const q2=shorePoint(b,side*outer),q3=shorePoint(b,side*half);
          const bounds={x0:Math.min(q0.x,q1.x,q2.x,q3.x),x1:Math.max(q0.x,q1.x,q2.x,q3.x),
            z0:Math.min(q0.z,q1.z,q2.z,q3.z),z1:Math.max(q0.z,q1.z,q2.z,q3.z)};
          const cuts=streetSurfaces?surfaceCuts(bounds,pid,WALK):null;
          if(!streetSurfaces&&nearOtherRoad(pid,q0.x,q0.z,.2))continue;
          if(side>0 && a.berthY!=null && b.berthY!=null){
            arrivalsKerb(a,b,half,curbCol,walkCol,cuts);
            continue;
          }
          if (road.walk > 0.04){
            const o0 = side * (half + 0.20);
            const o1 = side * (half + 0.20 + road.walk);
            addPolyStrip('walk', a, b, Math.min(o0, o1), Math.max(o0, o1), a.walkY, walkCol, 2.25,b.walkY,cuts);
            if(Math.max(a.walkY,b.walkY)<.105){
              const s=side*(half+.55);
              // 盲道凸起在接坡端收平。
              const ya=a.walkY+(a.d===road.seamStart?0:.003);
              const yb=b.walkY+(b.d===road.seamStart?0:.003);
              addPolyStrip('paint',a,b,s-.17,s+.17,ya,[.58,.41,.164],1.2,yb,cuts);
            }
          }
          if (road.verge > 0.04){
            const o0 = side * (half + 0.20 + road.walk);
            const o1 = side * (half + 0.20 + road.walk + road.verge);
            addPolyStrip('leaf', a, b, Math.min(o0, o1), Math.max(o0, o1), a.walkY-.006, grassCol, 2,b.walkY-.006,cuts);
          }
          // 背街一侧也有落到地面的收边。低机位从店门出来不会看见悬空的路面。
          const e0=side>0?q1:q2,e1=side>0?q2:q1;
          const stepDown=road.verge>.04 ? .006 : 0;
          const y0=(side>0?a:b).walkY-stepDown,y1=(side>0?b:a).walkY-stepDown;
          addChunkQuad('walk',[e0.x,Y_BASE,e0.z],[e1.x,Y_BASE,e1.z],[e1.x,y1,e1.z],[e0.x,y0,e0.z],
            [side*nx,0,side*nz],[0,0,len,0,len,.12,0,.12],curbCol,midX,midZ,true,cuts);
          const o=side*(half+.1);
          addPolyStrip('paint',a,b,o-road.curb/2,o+road.curb/2,a.walkY-.009,curbCol,2,b.walkY-.009,cuts);
          for(const f of [-1,1]){
            const d=o+f*road.curb/2;
            const p=shorePoint(a,d),q=shorePoint(b,d);
            const left=f>0?p:q,right=f>0?q:p;
            const h0=(f>0?a:b).walkY-.009,h1=(f>0?b:a).walkY-.009;
            addChunkQuad('paint',[left.x,0,left.z],[right.x,0,right.z],[right.x,h1,right.z],[left.x,h0,left.z],
              [f*nx,0,f*nz],[0,0,len,0,len,h1,0,h0],curbCol,midX,midZ,true,cuts);
          }
        }
      }

      if(cross||retired)continue;
      // 路灯：按 class 密度
      if (road.lamps > 0){
        lampAcc += len;
        while (lampAcc >= road.lamps){
          lampAcc -= road.lamps;
          const off = half + Math.max(0.35, road.walk + 0.28);
          const lx = midX + a.nx * lampSide * off;
          const lz = midZ + a.nz * lampSide * off;
          if(!(lx>578&&lx<658&&lz>187&&lz<248)&&!inOldCity(lx,lz)&&!city.buildingAt?.(lx,lz)&&!carriageAt(lx,lz,pid,.18))
            addGroundLamp(lx,lz,angle,(a.walkY+b.walkY)*.5,lampSide,GLOW);
          lampSide = -lampSide;
        }
      }
      // 排水口
      const ds = cls === 'highway' || cls === 'expressway' ? 30 : (cls === 'arterial' ? 34 : (cls === 'street' ? 42 : 52));
      drainAcc += len;
      while (drainAcc >= ds){
        drainAcc -= ds;
        const off = half - 0.35;
        addPolyDrain(midX + a.nx * off, midZ + a.nz * off, angle, SY);
      }
    }
  }
  if(road.quay)finishQuayEdge(road,curbCol);
  stats.polyGround = (stats.polyGround || 0) + 1;
}

function buildPolyElevated(road){
  const samples = road.samples.map((p, i) => {
    const w = road.width * (road.class === 'ramp' ? (1 - 0.22 * i / Math.max(1, road.samples.length - 1)) : 1);
    return { x: p.x, z: p.z, y: Math.max(0.25, p.y), w: w / 2, full: w, tx: p.tx, tz: p.tz, nx: p.nx, nz: p.nz };
  });
  let cum = 0; const cumArr = [0];
  for (let i = 1; i < samples.length; i++){ cum += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z); cumArr.push(cum); }
  const h = {
    id: road.id, name: road.name, class: road.class, kind: road.class === 'ramp' ? 'ramp' : 'deck',
    samples, cum: cumArr, length: cum, inter: road.inter || [], isLower: !!road.isLower,
    lampStep: road.lamps || 0
  };
  buildBridgeRibbon(h);
  buildBridgeMarkings(h);
  buildGuardrails(h);
  buildPiers(h);
  if (road.lamps > 0) buildHighwayLamps(h);
  buildInterchangeDetails(h);
  // 桥下净空（只统计真正的上层桥面）
  road.minClear = null;
  for (const s of samples){
    if (s.y - DECK_T < 1.2) continue;
    const clear = s.y - DECK_T;
    if (stats.minClearance === null || clear < stats.minClearance) stats.minClearance = clear;
    if (road.minClear === null || clear < road.minClear) road.minClear = +clear.toFixed(2);
  }
  if (road.class === 'highway' || road.class === 'expressway'){
    const idx = signTexts.indexOf(road.name);
    if (idx >= 0) addGantrySign(h, sampleAt(h, clamp(16, 0, h.length)), idx, false);
  }
  stats.bridges++;
  stats.polyElevated = (stats.polyElevated || 0) + 1;
}

/* ---------- 多层路网交叉口：斑马线 / 停止线 ---------- */
function segHit(a, b, c, d){
  const rx = b.x - a.x, rz = b.z - a.z;
  const sx = d.x - c.x, sz = d.z - c.z;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-7) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den;
  const u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
  if (t <= 0.02 || t >= 0.98 || u <= 0.02 || u >= 0.98) return null;
  return { x: a.x + rx * t, z: a.z + rz * t };
}

function streetSample(road,d){
  const pts=road.samples;
  d=road.closed?(d%road.length+road.length)%road.length:clamp(d,0,road.length);
  let lo=0,hi=pts.length-1;
  while(hi>lo+1){
    const mid=(hi+lo)>>1;
    if(pts[mid].d<d)lo=mid;else hi=mid;
  }
  const a=pts[lo],b=pts[hi],u=(d-a.d)/(b.d-a.d||1);
  return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),nx:lerp(a.nx,b.nx,u),nz:lerp(a.nz,b.nz,u),d};
}
function safeLanding(road,along){
  if(city.site&&typeof newBayRoads!=='undefined'){
    const p=streetSample(road,along);
    if(newBayRoads.ramp(p.x,p.z,1.6)||newBayRoads.replaced(road.id,p.x,p.z))return false;
  }
  if(road.walk<.63)return false;
  const half=road.width*.5;
  for(const gap of [-.79,0,.79]){
    const p=streetSample(road,along+gap);
    for(const side of [-1,1]){
      for(const d of [.05,Math.min(.86,.2+road.walk*.76)]){
        const x=p.x+p.nx*side*(half+d),z=p.z+p.nz*side*(half+d);
        if(inOldCity(x,z)||inGridRoad(x,z)||city.buildingAt?.(x,z)||city.isSea?.(x,z)||
          nearOtherRoad(road.polyIndex,x,z,.08))return false;
        const list=streetFaces.get(faceKey(x,z));
        if(list)for(const f of list)if(f.kind===RESERVED&&onFace(f,x,z))return false;
      }
    }
    if(nearOtherRoad(road.polyIndex,p.x,p.z,.23))return false;
  }
  return true;
}
function addPolyCrosswalk({road,other,d:center,sin}){
  const half=road.width/2,y=road.surfaceY+PAINT_LIFT;
  road.zebras??=[];
  // 沿里程寻找两端都能接到人行道的第一处位置，斜交口比直交口多退一个转角。
  for(const dir of [-1,1]){
    let along=null;
    for(let extra=0;extra<=4.4;extra+=.36){
      const dist=other.width/(2*sin)+1.34+extra,u=center+dir*dist;
      if(!road.closed&&(u<1.7||u>road.length-1.7))break;
      const s=(u+road.length)%road.length;
      if(road.zebras.some(t=>{
        const gap=Math.abs(t-s);
        return (road.closed?Math.min(gap,road.length-gap):gap)<5.1;
      }))break;
      if(!safeLanding(road,s))continue;
      along=s;break;
    }
    if(along===null)continue;
    road.zebras.push(along);
    // 与弯道共享两侧法线。平面标线省掉每根白条的五个不可见侧面。
    const a=streetSample(road,along-.74),b=streetSample(road,along+.74);
    const bars=Math.max(4,Math.round((road.width-.35)/.56)),space=(road.width-.4)/bars;
    for(let i=0;i<bars;i++){
      const v=(i+.5-bars/2)*space;
      addPolyStrip('mark',a,b,v-space*.245,v+space*.245,y,[.56,.555,.52],1);
    }
    if(road.width>=3.8){
      const stop=along+dir*1.34;
      const c=streetSample(road,stop-.085),d=streetSample(road,stop+.085);
      const v=-dir*half*.5;
      addPolyStrip('mark',c,d,v-.414*half,v+.414*half,y,[.53,.52,.50],1);
    }
    stats.crosswalks++;
  }
}
// Locate the transfer axis by chainage, so both kerbs and the white
// stripes follow the curved island road, even after resampling its bends.
function marinaCrosswalk(r){
  if(!r)return;
  const x=city.site.marina.streetX;
  for(let i=1;i<r.samples.length;i++){
    const a=r.samples[i-1],b=r.samples[i];
    if(Math.abs(a.z-604.75)>2||(a.x-x)*(b.x-x)>0||a.x===b.x)continue;
    const d=r.marinaCross=lerp(a.d,b.d,(x-a.x)/(b.x-a.x));
    (r.zebras??=[]).push(d);
    const y=r.surfaceY+PAINT_LIFT,ink=[.674,.672,.61],half=r.width/2;
    const start=streetSample(r,d-2.6),end=streetSample(r,d+2.6);
    for(let n=0;n<10;n++){
      const t=(n-4.5)*(r.width-.45)/10;
      addPolyStrip('mark',start,end,t-.158,t+.158,y,ink,1);
    }
    for(const sign of [-1,1]){
      const u=d+sign*4.22,v=-sign*half/2;
      addPolyStrip('mark',streetSample(r,u-.112),streetSample(r,u+.112),
        v-half*.43,v+half*.43,y,ink,1);
    }
    stats.crosswalks++;return;
  }
}
function buildPolyCrosswalks(){
  if(city.site?.marina)marinaCrosswalk(polyRoads.find(r=>r.id==='sail-loop'));
  const done = new Set();
  for (const ix of polyIxList){
    const arms=ix.arms||junctionApproaches([ix.ra,ix.rb],ix.x,ix.z);
    if(!arms.some(a=>a.paint))continue;
    const key = Math.round(ix.x / 8) + ',' + Math.round(ix.z / 8);
    if (done.has(key)) continue;
    done.add(key);
    for(const arm of arms)if(arm.paint)addPolyCrosswalk(arm);
  }
}

// 从老城路口边缘放坡，对齐外街实际宽度（堤岸街巷比老街窄）。
function joinOldStreet(road,asphalt,walk){
  const start=road.seamStart===0;
  const p=start?road.samples[0]:road.samples.at(-1);
  const dx=start?p.tx:-p.tx,dz=start?p.tz:-p.tz;
  const inner={x:p.x-dx,z:p.z-dz},half=road.width/2;
  const point=(u,v,h)=>[inner.x+u*dx-v*dz,h,inner.z+u*dz+v*dx];
  function strip(name,l,r,left,right,h,color,scale){
    const face=[point(0,l,0),point(0,r,0),point(1,right,h),point(1,left,h)];
    if(l===r){
      streetBucket(inner.x,inner.z,name).tri(face[0],[...face[2],(right-left)/scale,1/scale],
        [...face[3],0,1/scale],gradeNormal(inner,p,0,h),color);
      return;
    }
    addChunkQuad(name,...face,gradeNormal(inner,p,0,h),
      [0,0,(r-l)/scale,0,(right-left)/scale,1/scale,0,1/scale],
      color,inner.x+dx*.5,inner.z+dz*.5);
  }
  strip('asphalt',-1.5,1.5,-half,half,road.surfaceY,asphalt,6);
  for(const side of [-1,1]){
    // 四角的两条坡道按对角线拼合，不叠放两层人行道。
    const [x,,z]=point(1,side*2.5,0);
    const corner=dx?Math.min(z,NEW_Y-z)<.01:Math.min(x,NEW_X-x)<.01;
    const a=corner?1.5:2.5,b=corner?2.5:half+.2+road.walk;
    // 补齐坡道侧面，低机位横看路缘时不露底。
    function edge(v,w,low,sign){
      const base=point(1,w,low),top=point(1,w,p.walkY);
      streetBucket(inner.x,inner.z,'paint').tri(point(0,v,0),sign>0?base:top,sign>0?top:base,
        [-dz*sign,0,dx*sign],walk);
    }
    edge(side*1.5,side*half,road.surfaceY,-side);
    if(!corner)edge(side*a,side*b,Y_BASE,side);
    if(side<0)strip('walk',-a,-1.5,-b,-half,p.walkY,walk,2.25);
    else strip('walk',1.5,a,half,b,p.walkY,walk,2.25);
  }
}

/* 老街路口的横道只在外街绘制一次。 */
function buildSeamAprons(){
  if(city.landforms){
    for(const road of polyRoads){
      if(road.seamStart==null)continue;
      const c=road.seamStart===0 ? .77 : road.length-.77;
      const a=streetSample(road,c-.46),b=streetSample(road,c+.46),p=streetSample(road,c);
      const blocked=[-1,1].some(sign=>{
        const q=shorePoint(p,sign*(road.width/2+.36));
        return city.isSea(q.x,q.z)||city.buildingAt(q.x,q.z)||carriageAt(q.x,q.z,road.polyIndex);
      });
      if(!blocked)for(let i=-3;i<=3;i++){
        const v=i*(road.width-.31)/7,y=road.surfaceY+PAINT_LIFT;
        addPolyStrip('mark',a,b,v-.086,v+.086,y,[.42,.415,.376],1);
      }
      stats.seamAprons++;
    }
    return;
  }
  const H=[2.5,23.5,40.5,57.5,74.5,91.5],V=[2.5,39.5,58.5,77.5,96.5];
  function apron(x,z,dx,dz){
    const angle=Math.atan2(dz,dx),half=dx<0||dz<0?1.35:1.5;
    const pt=(u,v)=>[x+u*dx-v*dz,z+u*dz+v*dx];
    for(const side of [-1,1]){
      // 从原路口的无障碍缘石平滑接上两侧人行道，交叉街面留空。
      for(let i=0;i<8;i++){
        const u=.25+i*.5,v=side*(half+.47),[px,pz]=pt(u,v);
        const cell=px<0||pz<0?city.fringe?.cell(px,pz):city._ground[Math.floor(pz)]?.[Math.floor(px)];
        if(['#','V','=','~','w2'].includes(cell))continue;
        const y=.048+.088*clamp((u-.72)/2,0,1);
        addOrientedRect('walk',px,pz,.501,.94,0,y,angle,[.23,.25,.27],3);
        if(u>1.24){
          const [cx,cz]=pt(u,side*(half+.069));
          addOrientedRect('paint',cx,cz,.502,.14,0,y+.007,angle,[.27,.28,.29],1);
        }
      }
    }
    const [a,b]=pt(.68,0);
    for(let i=-3;i<=3;i++){
      const v=i*.385;
      addOrientedRect('paint',a-dz*v,b+dx*v,.9,.175,.036,.048,angle,[.35,.35,.31],2);
    }
    stats.seamAprons++;
  }
  for(const z of H){apron(NEW_X,z,1,0);if(city.fringe)apron(0,z,-1,0);}
  for(const x of V){apron(x,NEW_Y,0,1);if(city.fringe)apron(x,0,0,-1);}
}

// 桥两端各六个落地节间，由路网批次裁出人行道和横街开口。
// 桥梁主体仍由 CBAY 沿原有纵断面生成。
function bridgeJoint(b){return 6*b.length/Math.ceil(b.length/1.38);}
function buildBridgeEnds(r){
  const bridge=city.bridges?.find(b=>b.id===r.id);
  if(!bridge)return;
  const reach=bridgeJoint(bridge),half=bridge.roadWidth/2,edge=bridge.half;
  const end=bridge.point(bridge.length);
  lowerSpans.push({b:bridge,step:reach/6,joint:reach,
    x0:Math.min(bridge.x,end.x)-edge,x1:Math.max(bridge.x,end.x)+edge,
    z0:Math.min(bridge.z,end.z)-edge,z1:Math.max(bridge.z,end.z)+edge});
  const stone=hexRGB(0x9fa49e),curb=hexRGB(0xc9c9bb);
  for(const p of r.samples)p.walkY=bridge.height(p.d)+.105;
  for(const side of [-1,1])for(const start of [0,r.length-reach]){
    const a=streetSample(r,start),b=streetSample(r,start+reach);
    const shape=laneFace(a,b,side*half,side*edge);
    const cuts=surfaceCuts(shape,r.polyIndex,WALK),h=bridge.height(start);
    const kerb=side*(half+.071),inn=side*(half+.142),out=side*edge;
    addPolyStrip('walk',a,b,Math.min(inn,out),Math.max(inn,out),h+.105,stone,2.25,h+.105,cuts);
    addPolyStrip('paint',a,b,kerb-.071,kerb+.071,h+.113,curb,2,h+.113,cuts);
    for(const sign of [-1,1]){
      const d=side*(sign<0?half:edge),p=shorePoint(a,d),q=shorePoint(b,d);
      const l=side*sign>0?p:q,t=side*sign>0?q:p;
      addChunkQuad('walk',[l.x,0,l.z],[t.x,0,t.z],[t.x,h+.105,t.z],[l.x,h+.105,l.z],
        [a.nx*side*sign,0,a.nz*side*sign],[0,0,2,0,2,.14,0,.14],stone,
        (p.x+q.x)/2,(p.z+q.z)/2,true,cuts);
    }
  }
}
function buildPolyRoads(){
  for(const road of polyRoads){
    if(road.crossing){if(streetSurfaces)buildBridgeEnds(road);continue;}
    if (road.elevated) buildPolyElevated(road);
    else buildPolyGround(road);
  }
}

/* ---------- 高架 / 立交 ---------- */
let farAsphalt = null, farWalk = null, signBucket = null, glowBucket = null;
let signAtlas = null, signTexts = [], signRegions = [];

function buildSignAtlas(c){
  const labels=new Map();
  for(const h of highwayList)if(h.name&&h.kind==='deck')
    labels.set(h.name,h.crossing?'BAY CROSSING':'RING EXPRESSWAY');
  for(const it of interchangeList)if(it.label)labels.set(it.label,
    it.id==='ix-marina'?'EXIT 06   /   AIRPORT T1':it.number?'EXIT '+it.number:'INTERCHANGE');
  if(!labels.size)labels.set('环湾高速','RING EXPRESSWAY');
  signTexts=Array.from(labels.keys());
  const W=2048,CW=512,CH=192,H=2**Math.ceil(Math.log2(CH*Math.ceil(signTexts.length/4)));
  const cv = makeCanvas(W, H), g = cv.getContext('2d');
  g.clearRect(0, 0, W, H);
  signRegions = [];
  for(let i=0;i<signTexts.length;i++){
    const col=i%4,row=Math.floor(i/4);
    const x = col * CW, y = row * CH;
    g.fillStyle = '#124a32'; g.fillRect(x + 4, y + 4, CW - 8, CH - 8);
    g.strokeStyle = '#dfe8df'; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, CW - 24, CH - 24);
    g.fillStyle = '#f1f5ee';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const t = signTexts[i];
    let fs = 64;
    if (t.length > 6) fs = 54;
    if (t.length > 10) fs = 44;
    g.font = '700 ' + fs + 'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    g.fillText(t,x+CW/2+29,y+CH/2-18,CW-132);
    g.font = '500 22px ui-monospace,Menlo,monospace';
    g.fillStyle = '#b9d7c2';
    g.fillText(labels.get(t),x+CW/2+29,y+CH/2+40,CW-132);
    // 箭头
    g.strokeStyle = '#f1f5ee'; g.lineWidth = 7;
    const cx=x+64,cy=y+CH*.5;
    g.beginPath();g.moveTo(cx,cy+25);g.lineTo(cx,cy-24);g.stroke();
    g.beginPath();g.moveTo(cx-18,cy-5);g.lineTo(cx,cy-26);g.lineTo(cx+18,cy-5);g.stroke();
    signRegions.push({
      u0: (x + 4) / W, v0: 1 - (y + CH - 4) / H,
      u1: (x + CW - 4) / W, v1: 1 - (y + 4) / H
    });
  }
  const tx = new THREE.CanvasTexture(cv);
  tx.encoding = THREE.sRGBEncoding;
  tx.anisotropy = 8;
  tx._releaseCanvas = true;
  tx.minFilter = THREE.LinearMipmapLinearFilter;
  signAtlas=tx;tex.gantry=tx;
  mats.sign.map = tx;
  mats.sign.needsUpdate = true;
}

function sampleDistance(h){
  let d = 0;
  h.cum = [0];
  for (let i = 1; i < h.samples.length; i++){
    d += Math.hypot(h.samples[i].x - h.samples[i - 1].x, h.samples[i].z - h.samples[i - 1].z);
    h.cum.push(d);
  }
  h.length = d;
}
function sampleAt(h, d){
  const s = h.samples;
  if (!s.length) return null;
  d = clamp(d, 0, h.length);
  let lo = 0, hi = h.cum.length - 1;
  while (lo + 1 < hi){
    const mid = (lo + hi) >> 1;
    if (h.cum[mid] <= d) lo = mid; else hi = mid;
  }
  const t = (d - h.cum[lo]) / Math.max(0.0001, h.cum[hi] - h.cum[lo]);
  const a = s[lo], b = s[hi];
  return {
    x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t),
    y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t),
    full: lerp(a.full, b.full, t),
    tx: lerp(a.tx, b.tx, t), tz: lerp(a.tz, b.tz, t),
    nx: lerp(a.nx, b.nx, t), nz: lerp(a.nz, b.nz, t)
  };
}

function fullWidth(h, w){
  // cityplan 已确认 points[].w 是桥面总宽：deck=9，ramp 7->4；不要乘 2
  if (h.kind === 'ramp') return clamp(w, 2.6, 9);
  return clamp(w, h.landing ? 7 : 8, 10);
}

function buildHighwaySamples(h){
  const pts = h.points;
  const raw = [];
  for (let i = 0; i < pts.length - 1; i++){
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / 3));
    for (let s = 0; s < steps; s++){
      const t = s / steps;
      raw.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t) });
    }
  }
  const last = pts[pts.length - 1];
  raw.push({ x: last.x, z: last.z, y: last.y, w: last.w });
  const out = [];
  for (let i = 0; i < raw.length; i++){
    const p = raw[i];
    const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z;
    let tl = Math.hypot(tx, tz);
    if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
    tx /= tl; tz /= tl;
    let y = p.y;
    if (!city.landforms && h.kind === 'deck') y -= highwayDip(h, p.x, p.z);
    out.push({
      x: p.x, z: p.z, y: Math.max(city.landforms?deckMinimum(h):0.35, y), w: p.w,
      tx, tz, nx: -tz, nz: tx,
      full: fullWidth(h, p.w)
    });
  }
  // 匝道端点贴地，避免出现一堵突然的端墙
  if (!city.landforms && h.kind === 'ramp' && out.length > 1){
    if (out[0].y < 3) out[0].y = 0.12;
    if (out[out.length - 1].y < 3) out[out.length - 1].y = 0.12;
  }
  h.samples = out;
  sampleDistance(h);
  if (h.kind === 'deck'){
    for (const s of out){
      const clear = s.y - DECK_T;
      if (stats.minClearance === null || clear < stats.minClearance) stats.minClearance = clear;
    }
  }
}

function edgePoint(s, off){
  return { x: s.x + s.nx * off, z: s.z + s.nz * off, y: s.y };
}

function addBridgeQuad(name, p1, p2, p3, p4, n, uv, col, midX, midZ, road=null){
  const cx = clamp(Math.floor(midX / CHUNK), 0, CHUNKS_X - 1);
  const cz = clamp(Math.floor(midZ / CHUNK), 0, CHUNKS_Y - 1);
  const ch = ensureChunk(cx, cz);
  ch.hasBridge = true;
  const first=ch[name].pos.length;
  if(road&&streetSurfaces)routeRange(ch[name],road);
  ch[name].quad(p1, p2, p3, p4, n, uv, col);
  if(guard)guardRange(ch[name],first);
}
function addBridgeQuadBoth(name, farName, p1, p2, p3, p4, n, uv, col, midX, midZ, road=null){
  if(streetSurfaces){
    // 岛城桥板与慢行道一起按空间合批。取消远层同一垂直面的重复副本。
    const b=streetBucket(midX,midZ,name);
    if(road)routeRange(b,road);
    b.quad(p1,p2,p3,p4,n,uv,col);
    return;
  }
  addBridgeQuad(name, p1, p2, p3, p4, n, uv, col, midX, midZ);
  if (farName && farAsphalt){
    const off = 0.025;
    const q = [p1, p2, p3, p4].map(p => [p[0], p[1] - off, p[2]]);
    const b = farName === 'asphalt' ? farAsphalt : farWalk;
    b.quad(q[0], q[1], q[2], q[3], n, uv, col);
  }
}

function buildBridgeRibbon(h){
  const s = h.samples;
  const deckHex = h.class === 'highway' ? 0x4a4f58 : (h.class === 'expressway' ? 0x4f545d : (h.kind === 'ramp' ? 0x555a63 : 0x51565f));
  const deckCol = hexRGB(deckHex);
  const concCol = hexRGB(h.kind === 'ramp' ? 0x62666b : 0x666a6f);
  for(const p of s)p.topY=p.y+mergeRaise(h,p);
  for (let i = 0; i < s.length - 1; i++){
    const a = s[i], b = s[i + 1];
    const hwA = a.full / 2, hwB = b.full / 2;
    const La = edgePoint(a, hwA), Ra = edgePoint(a, -hwA);
    const Lb = edgePoint(b, hwB), Rb = edgePoint(b, -hwB);
    const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
    // 分流渐变区的两幅沥青共线，抬高匝道面层几毫米避免远景闪烁。
    // 转接 T1 的三段共用实测标高，侧面不作高度修正。
    const yA=a.topY,yB=b.topY;
    const bank=city.landforms && Math.min(yA,yB)<2.85;
    const baseA=bank ? -.05 : yA-DECK_T,baseB=bank ? -.05 : yB-DECK_T;
    if(bank && Math.max(yA,yB)>=2.85){
      // 路堤末端整幅桥台，封住横断面，朝向第一跨。
      const p=yA>yB?a:b, sign=yA>yB?-1:1, w=p.full/2;
      const c=edgePoint(p,w*sign),d=edgePoint(p,-w*sign);
      const height=(p.y-DECK_T+.05)/4;
      addBridgeQuad('walk',[d.x,-.05,d.z],[d.x,p.y-DECK_T,d.z],
        [c.x,p.y-DECK_T,c.z],[c.x,-.05,c.z],[p.tx*sign,0,p.tz*sign],
        [0,0,0,height,w/2,height,w/2,0],concCol,midX,midZ);
    }
    const u=h.cum[i]/6,v=h.cum[i+1]/6;
    const up=gradeNormal(a,b,yA,yB);
    addBridgeQuadBoth('deck','asphalt',
      [Ra.x,yA,Ra.z],[La.x,yA,La.z],[Lb.x,yB,Lb.z],[Rb.x,yB,Rb.z],
      up,
      [0,u,a.full/6,u,b.full/6,v,0,v],deckCol,midX,midZ,h);
    // 以桥里程展开侧缘和底板，每格一米。变宽、转弯时板缝不断开或拉长。
    const start=h.cum[i]/4,end=h.cum[i+1]/4,ha=(yA-baseA)/4,hb=(yB-baseB)/4;
    addBridgeQuadBoth('walk', 'walk',
      [La.x, yA, La.z], [La.x, baseA, La.z], [Lb.x, baseB, Lb.z], [Lb.x, yB, Lb.z], [a.nx, 0, a.nz],
      [start,0,start,ha,end,hb,end,0], concCol, midX, midZ);
    // right side
    addBridgeQuadBoth('walk', 'walk',
      [Ra.x, yA, Ra.z], [Rb.x, yB, Rb.z], [Rb.x, baseB, Rb.z], [Ra.x, baseA, Ra.z], [-a.nx, 0, -a.nz],
      [start,0,end,0,end,hb,start,ha], concCol, midX, midZ);
    // bottom
    if(!bank) addBridgeQuadBoth('walk', 'walk',
      [Ra.x, baseA, Ra.z], [Rb.x, baseB, Rb.z], [Lb.x, baseB, Lb.z], [La.x, baseA, La.z], [-up[0],-up[1],-up[2]],
      [start,-hwA/4,end,-hwB/4,end,hwB/4,start,hwA/4], concCol, midX, midZ);
  }
}

function mergeRaise(h,p){
  if(!h.oneWay||h.id==='fy-dep')return 0;
  if((h.id==='fy-dep-in'||h.id==='fy-dep-out')&&city.site.local(p.x,p.z)[1]>-36)return 0;
  return inMerge(h,p.x,p.y,p.z) ? .006 : 0;
}
function inMerge(h,x,y,z){
  if(h.id==='fy-dep'){
    const [u,v]=city.site.local(x,z),b=TIDE_INTERCHANGE.berth;
    // The straight section spans the entire sidewalk. Its right edge stays
    // open, while the outside rail continues around the bend on the left.
    if(u>b.walkU&&v>=b.walkMin-.27&&v<=b.walkMax+.27)return true;
  }
  return city.landforms && typeof CITYDECK!=='undefined' && CITYDECK.inMerge(h,x,y,z);
}

function addBridgeLine(h, off, width, col, dashOn, dashOff, lane, edge=false){
  const s=h.samples,period=dashOn+dashOff;
  for(let i=0;i<s.length-1;i++){
    const start=h.cum[i],end=h.cum[i+1];
    if(end-start<.001)continue;
    let pos=start;
    while(pos<end-.0001){
      const phase=dashOn?pos%period:0;
      const draw=!dashOn||phase<dashOn;
      const next=dashOn?Math.min(end,pos+(draw?dashOn:period)-phase):end;
      const lo=pos;pos=next>pos+.00001?next:pos+.00001;
      if(!draw||next-lo<.002)continue;
      const a=lo===start?s[i]:sampleAt(h,lo),b=next===end?s[i+1]:sampleAt(h,next);
      const aOff=lane?lane(a.full):off,bOff=lane?lane(b.full):off;
      if(edge&&(h.access&&Math.min(a.y,b.y)<.18||
        inMerge(h,a.x+a.nx*aOff,a.y,a.z+a.nz*aOff)||
        inMerge(h,b.x+b.nx*bOff,b.y,b.z+b.nz*bOff)))continue;
      const al=edgePoint(a,aOff+width/2),ar=edgePoint(a,aOff-width/2);
      const bl=edgePoint(b,bOff+width/2),br=edgePoint(b,bOff-width/2);
      const ya=lerp(s[i].topY,s[i+1].topY,(lo-start)/(end-start))+PAINT_LIFT;
      const yb=lerp(s[i].topY,s[i+1].topY,(next-start)/(end-start))+PAINT_LIFT;
      addBridgeQuad('mark',
        [ar.x,ya,ar.z],[al.x,ya,al.z],[bl.x,yb,bl.z],[br.x,yb,br.z],
        gradeNormal(a,b,ya,yb),[0,0,1,0,1,1,0,1],col,(a.x+b.x)/2,(a.z+b.z)/2,h);
    }
  }
}
function buildBridgeMarkings(h){
  const w = h.samples.length ? (h.samples[0].full + h.samples[h.samples.length - 1].full) / 2 : DECK_W;
  for(const side of [-1,1]){
    addBridgeLine(h,0,.11,WHITE,0,0,full=>side*(full/2-.31),true);
  }
  if (h.oneWay) return;
  if (h.kind === 'ramp' && w < 6.5) {
    addBridgeLine(h, 0, 0.13, YELLOW, 2.8, 3.2);
  } else {
    for(const side of [-1,1]){
      addBridgeLine(h,side*.15,.10,YELLOW,0,0);
      addBridgeLine(h,0,.095,WHITE,3.0,3.2,full=>side*full/4);
    }
  }
}

function buildGuardrails(h){
  const s = h.samples;
  if (s.length < 2) return;
  const step = 2;
  for (const side of [-1, 1]){
    let prev = null;
    for (let k = 0; k < s.length-1+step; k += step){
      const i=Math.min(k,s.length-1),p=s[i];
      const off = side * (p.full / 2 - 0.26);
      const x = p.x + p.nx * off, z = p.z + p.nz * off;
      if(p.y<0.35 || inMerge(h,x,p.y,z)){prev=null;continue;}
      const ang = Math.atan2(p.tz, p.tx);
      guard={x,z,y:p.y};
      addOrientedRect('paint', x, z, 0.17, 0.17, p.y, p.y + 1.06, ang, METAL, 2);
      // 一根横梁跨两个采样间隔，两端都在开口外时也不能横穿车道。
      if(prev&&![.25,.5,.75].some(t=>inMerge(h,lerp(prev.x,x,t),lerp(prev.y,p.y,t),lerp(prev.z,z,t)))){
        const mx = (prev.x + x) / 2, mz = (prev.z + z) / 2;
        const len = Math.hypot(x - prev.x, z - prev.z)||1;
        const nx=(z-prev.z)/len, nz=(prev.x-x)/len;
        guard={x:mx,z:mz,y:(prev.y+p.y)/2};
        // 顺纵坡和曲线的连续防撞梁。梁底与梁顶在同一立柱上交接。
        addBridgeQuad('paint',[prev.x,prev.y+.67,prev.z],[prev.x,prev.y+1.01,prev.z],
          [x,p.y+1.01,z],[x,p.y+.67,z],[nx,0,nz],[0,0,0,1,len,1,len,0],METAL,mx,mz);
        addBridgeQuad('paint',[prev.x,prev.y+.67,prev.z],[x,p.y+.67,z],
          [x,p.y+1.01,z],[prev.x,prev.y+1.01,prev.z],[-nx,0,-nz],[0,0,len,0,len,1,0,1],METAL,mx,mz);
      }
      guard=null;prev = { x, z, y: p.y };
    }
  }
}

function isTerminalPierApron(h,x,z){
  if(h.id!=='fy-dep'||!city?.site?.terminal)return false;
  const t=city.site.terminal;
  return Math.abs(x-t.origin[0])<t.d+12 && Math.abs(z-t.origin[1])<t.d+12;
}
function buildPiers(h){
  if(h.piers){
    for(const p of h.piers){
      const top=p.y-DECK_T-.42;
      const draw=()=>{
        for(const f of p.feet) addOrientedRect('walk',f.x,f.z,.88,.88,0,top,p.angle,[.31,.32,.32],3);
        addOrientedRect('walk',p.x,p.z,p.span,1.1,top,p.y-DECK_T,p.angle+Math.PI/2,[.33,.34,.36],3);
      };
      if(p.y>=2.4 && !isTerminalPierApron(h,p.x,p.z)){
        CITYPARTS.group('viaductPier',o=>{
          draw();
          o.highwayId=h.id;
          o.beforeBreak=()=>typeof RoadDamage!=='undefined'?RoadDamage.collapsePier(h,p,o):null;
        },'road','street');
      }else draw();
      stats.piers++;
    }
    return;
  }
  if (h.length < 18) return;
  const step = 14;
  for (let d = 8; d < h.length - 5; d += step){
    const p = sampleAt(h, d);
    if (!p || p.y < 2.4) continue;
    // 上层桥墩避开立交交叉点，避免穿过下层桥面
    if (!h.isLower && h.inter.some(ix => Math.hypot(p.x - ix.x, p.z - ix.z) < 10)) continue;
    const under = p.y - DECK_T;
    const colTop = under - 0.42;
    if (colTop < 0.6) continue;
    const ang = Math.atan2(p.tz, p.tx);
    // 双柱门架：柱子落在桥面两侧，不压在桥下道路中心
    const off = Math.max(1.9, p.full / 2 - 0.82);
    const feet = [-1, 1].map(side => ({ x: p.x + p.nx * off * side, z: p.z + p.nz * off * side }));
    const pierInfo = { x: p.x, y: p.y, z: p.z, angle: ang, span: p.full * 0.94, feet };
    const draw = () => {
      for (const f of feet){
        addOrientedRect('walk', f.x, f.z, 0.92, 0.92, 0, colTop, ang, [0.30, 0.31, 0.33], 3);
      }
      // 盖梁
      addOrientedRect('walk', p.x, p.z, p.full * 0.94, 1.02, colTop, under - 0.07,
        ang + Math.PI / 2, [0.26, 0.27, 0.29], 3);
    };
    if (!isTerminalPierApron(h, p.x, p.z)){
      CITYPARTS.group('viaductPier', o => {
        draw();
        o.highwayId = h.id;
        o.beforeBreak = () => typeof RoadDamage !== 'undefined' ? RoadDamage.collapsePier(h, pierInfo, o) : null;
      }, 'road', 'street');
    } else draw();
    stats.piers++;
  }
}

function buildHighwayLamps(h){
  if (h.length < 30) return;
  const step = Math.max(10, h.lampStep || 17);
  let side = 1;
  for (let d = 9; d < h.length - 6; d += step){
    const p = sampleAt(h, d);
    if (!p || belowRail(p,4.32)) continue;
    const off = side * (p.full / 2 - 0.18);
    const x = p.x + p.nx * off, z = p.z + p.nz * off;
    if(inMerge(h,x,p.y,z))continue;
    CITYPARTS.group('lamp',()=>{
    const ang = Math.atan2(p.tz, p.tx);
    addOrientedRect('paint', x, z, 0.16, 0.16, p.y, p.y + 4.3, ang, [0.18, 0.19, 0.21], 2);
    // 灯臂朝桥面中心
    const armAng = Math.atan2(-p.nz * side, -p.nx * side);
    const armX = x - p.nx * side * 0.7, armZ = z - p.nz * side * 0.7;
    addOrientedRect('paint', armX, armZ, 1.45, 0.13, p.y + 4.16, p.y + 4.28, armAng, [0.18, 0.19, 0.21], 2);
    const lampX = x - p.nx * side * 1.36, lampZ = z - p.nz * side * 1.36;
    addBox(glowBucket, lampX, lampZ, 0.54, 0.54, p.y + 4.12, p.y + 4.26, GLOW, 2);
    stats.lamps++;
    },'road');
    side = -side;
  }
}

// 按轨道梁、站台、跨线桥与出发层雨棚的实际投影检查灯杆和牌架净空。
// 只在建造时查询，不为每根灯杆每帧遍历全城线路。
const overhead=new Map();
function indexOverhead(){
  function obstacle(p,half,bottom){
    if(bottom<.45)return;
    const item={x:p.x,z:p.z,half,bottom};
    for(let iz=Math.floor((p.z-half-7)/16);iz<=Math.floor((p.z+half+7)/16);iz++)
      for(let ix=Math.floor((p.x-half-7)/16);ix<=Math.floor((p.x+half+7)/16);ix++){
        const k=iz*1024+ix;
        let bin=overhead.get(k);
        if(!bin){bin=[];overhead.set(k,bin);}
        bin.push(item);
      }
  }
  for(const line of city.railways||[]){
    if(line.underground)continue;
    for(const p of line.points){
      if(p.s>line.drawEnd||p.y<=1.35)continue;
      const station=line.stations.some(s=>Math.abs(s.s-p.s)<20);
      obstacle(p,station?8.42:3.28,p.y-(station?2.03:1.78));
    }
  }
  for(const h of highwayList)for(const p of h.points)obstacle(p,p.w*.5+.25,p.y-DECK_T-.12);
}
function overheadBlocked(x,z,y,rise,radius=.3){
  const t=city.site?.terminal;
  if(t&&y<8.19&&y+rise>7.93){
    const [u,v]=city.site.local(x,z);
    if(u+radius>-15.67&&u-radius<0&&v+radius>-4&&v-radius<t.d+2)return true;
  }
  const bin=overhead.get(Math.floor(z/16)*1024+Math.floor(x/16));
  if(bin)for(const p of bin){
    if(p.bottom<y+.24||p.bottom>y+rise+.16)continue;
    if((p.x-x)**2+(p.z-z)**2<(p.half+radius)**2)return true;
  }
  return false;
}
function belowRail(p,height){
  const blocked=overheadBlocked(p.x,p.z,p.y,height,p.full/2+.52);
  if(blocked)stats.avoidedOverlaps++;
  return blocked;
}
function addGantrySign(h, p, textIdx, small){
  if (!p || !signRegions.length || belowRail(p,5.6)) return;
  const reg = signRegions[textIdx % signRegions.length];
  const tx = p.tx, tz = p.tz, nx = p.nx, nz = p.nz;
  const ang = Math.atan2(tz, tx);
  const y0 = p.y;
  const topY = y0 + (small ? 4.9 : 5.5);
  const halfW = p.full / 2;
  const postOff = halfW - 0.17;
  if([-1,1].some(side=>inMerge(h,p.x+nx*postOff*side,y0,p.z+nz*postOff*side)))return;
  for (const side of [-1, 1]){
    addOrientedRect('paint', p.x + nx * postOff * side, p.z + nz * postOff * side, 0.18, 0.18, y0, topY, ang, [0.20, 0.21, 0.22], 2);
  }
  addOrientedRect('paint', p.x, p.z, postOff * 2, 0.16, topY - 0.18, topY, ang + Math.PI / 2, [0.20, 0.21, 0.22], 2);
  const pw = small ? 4.4 : 6.2, ph = small ? 1.5 : 2.1;
  const cy = topY - 0.35 - ph / 2;
  const cx = p.x, cz = p.z;
  // 面板宽沿法线，法线面朝行车方向
  const L = { x: cx + nx * pw / 2, z: cz + nz * pw / 2 };
  const R = { x: cx - nx * pw / 2, z: cz - nz * pw / 2 };
  const yT = cy + ph / 2, yB = cy - ph / 2;
  // 双面（归入门架立柱所在的同一道路 chunk，避免立柱裁掉后路牌悬空）
  const sb = bucketOf(clamp(Math.floor(cx / CHUNK), 0, CHUNKS_X - 1), clamp(Math.floor(cz / CHUNK), 0, CHUNKS_Y - 1), 'sign');
  sb.quad(
    [R.x, yB, R.z], [L.x, yB, L.z], [L.x, yT, L.z], [R.x, yT, R.z], [-tx, 0, -tz],
    [reg.u0, reg.v0, reg.u1, reg.v0, reg.u1, reg.v1, reg.u0, reg.v1], [1, 1, 1]
  );
  sb.quad(
    [L.x, yB, L.z], [R.x, yB, R.z], [R.x, yT, R.z], [L.x, yT, L.z], [tx, 0, tz],
    [reg.u0, reg.v0, reg.u1, reg.v0, reg.u1, reg.v1, reg.u0, reg.v1], [1, 1, 1]
  );
  // 边框
  addOrientedRect('paint', cx, cz, pw + 0.22, 0.08, yT, yT + 0.09, ang + Math.PI / 2, [0.07, 0.12, 0.09], 2);
  addOrientedRect('paint', cx, cz, pw + 0.22, 0.08, yB - 0.09, yB, ang + Math.PI / 2, [0.07, 0.12, 0.09], 2);
  stats.signs++;
}

function buildInterchangeDetails(h){
  for (const ix of h.inter){
    // 上层桥底纵梁
    if (!h.isLower){
      const d = nearestDistance(h, ix.x, ix.z);
      for (const off of [-h.samples[0].full * 0.28, 0, h.samples[0].full * 0.28]){
        for (let k = -10; k <= 10; k += 10){
          const p = sampleAt(h, d + k);
          if (!p) continue;
          const ang = Math.atan2(p.tz, p.tx);
          addOrientedRect('walk', p.x + p.nx * off, p.z + p.nz * off, 10.4, 0.42, p.y - DECK_T - 0.24, p.y - DECK_T - 0.04, ang, CONCRETE, 3);
        }
      }
    }
  }
}

function nearestDistance(h, x, z){
  let best = 0, bd = 1e9;
  for (let i = 0; i < h.samples.length; i++){
    const s = h.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z);
    if (d < bd){ bd = d; best = h.cum[i]; }
  }
  return best;
}

function buildHighways(){
  farAsphalt = new Bucket();
  farWalk = new Bucket();
  signBucket = new Bucket();
  glowBucket = new Bucket();
  for (const h of highwayList){
    buildHighwaySamples(h);
    buildBridgeRibbon(h);
    buildBridgeMarkings(h);
    buildGuardrails(h);
    buildPiers(h);
    buildHighwayLamps(h);
    buildInterchangeDetails(h);
    if(city.landforms && h.kind==='ramp')continue;
    if (h.kind === 'deck'){
      const n = signTexts.findIndex(t => t === h.name);
      const idx = n >= 0 ? n : 0;
      const d0 = clamp(24, 0, h.length);
      addGantrySign(h, sampleAt(h, d0), idx, false);
      if (h.length > 120){
        addGantrySign(h, sampleAt(h, h.length * 0.63), idx, false);
      }
      for (const ix of h.inter){
        const d = nearestDistance(h, ix.x, ix.z);
        const label=signTexts.indexOf(ix.label);
        if(label>=0)addGantrySign(h,sampleAt(h,clamp(d-26,6,h.length-8)),label,true);
      }
    } else if (h.length > 30){
      addGantrySign(h, sampleAt(h, 12), 0, true);
    }
  }
  stats.bridges = highwayList.length;
}

/* ---------- 组装 ---------- */
let farGroup = null;


/* ---------- 立交弯曲匝道 / 环形引道 / 跨线桥 ---------- */
function buildCurvedRamp(spec){
  const pts = spec.pts.map((p, i) => new THREE.Vector3(p[0], Math.max(0.12, spec.ys[i]), p[1]));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const length = curve.getLength();
  const n = Math.max(10, Math.ceil(length / 2.4));
  const raw = curve.getSpacedPoints(n);
  const samples = [], cumArr = [];
  let cum = 0;
  for (let i = 0; i <= n; i++){
    const p = raw[Math.min(i, raw.length - 1)];
    const a = raw[Math.max(0, i - 1)], b = raw[Math.min(n, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z;
    let tl = Math.hypot(tx, tz);
    if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
    tx /= tl; tz /= tl;
    if (i > 0) cum += p.distanceTo(raw[i - 1]);
    cumArr.push(cum);
    const t = i / n;
    const full = spec.w0 + (spec.w1 - spec.w0) * t;
    samples.push({
      x: p.x, z: p.z, y: Math.max(0.12, p.y), w: full / 2, full,
      tx, tz, nx: -tz, nz: tx
    });
  }
  const h = {
    id: spec.id, name: spec.name, kind: 'ramp',
    samples, cum: cumArr, length: cum, inter: spec.inter || [], isLower: false
  };
  buildBridgeRibbon(h);
  buildBridgeMarkings(h);
  buildGuardrails(h);
  buildPiers(h);
  if (spec.lamps) buildHighwayLamps(h);
  scenicRamps.push({
    id: spec.id, name: spec.name, kind: spec.kind,
    pts: spec.pts, ys: spec.ys, width0: spec.w0, width1: spec.w1,
    length: +cum.toFixed(1)
  });
  stats.curvedRamps++;
  if (spec.kind === 'loop') stats.loopRamps++;
  if (spec.kind === 'flyover') stats.flyovers++;
  if (spec.kind === 'slip') stats.slipRamps++;
}


function deckById(id){
  return highwayList.find(h => h.id === id) || polyRoads.find(r => r.id === id) || null;
}

function genericInterchangeSpecs(ix, n){
  const upper = deckById(ix.upper) || deckById((ix.highways || [])[0]);
  const base = Math.max(num(ix.deckY, 6), upper ? num(upper.maxY, num(upper.deckY, 6)) : 6);
  const sx = ix.x > COLS * 0.55 ? -1 : 1;
  const sz = ix.z > ROWS * 0.55 ? -1 : 1;
  const y0 = base + 0.04;
  const loop = [
    [ix.x + sx * 5, ix.z],
    [ix.x + sx * 5, ix.z + sz * 14],
    [ix.x + sx * 12, ix.z + sz * 22],
    [ix.x + sx * 22, ix.z + sz * 22],
    [ix.x + sx * 29, ix.z + sz * 14],
    [ix.x + sx * 29, ix.z]
  ];
  const loopPts = loop.map(p => [clamp(p[0], 4, COLS - 4), clamp(p[1], 4, ROWS - 4)]);
  const fly = [
    [ix.x, ix.z + sz * 20],
    [ix.x + sx * 4, ix.z + sz * 12],
    [ix.x + sx * 10, ix.z + sz * 6],
    [ix.x + sx * 18, ix.z + sz * 2],
    [ix.x + sx * 26, ix.z]
  ].map(p => [clamp(p[0], 4, COLS - 4), clamp(p[1], 4, ROWS - 4)]);
  const slip = [
    [ix.x + sx * 7, ix.z],
    [ix.x + sx * 12, ix.z + sz * 7],
    [ix.x + sx * 18, ix.z + sz * 13],
    [ix.x + sx * 24, ix.z + sz * 18]
  ].map(p => [clamp(p[0], 4, COLS - 4), clamp(p[1], 4, ROWS - 4)]);
  const pfx = 'ix' + n;
  return [
    {
      id: 'loop-' + pfx, name: '立交环形引道 ' + (n + 1), kind: 'loop', loop: true,
      pts: loopPts, ys: loopPts.map((p, i) => y0 + Math.sin(i / (loopPts.length - 1) * Math.PI) * 0.45),
      w0: 5.2, w1: 5.2, inter: [{ x: ix.x, z: ix.z }], lamps: false
    },
    {
      id: 'fly-' + pfx, name: '立交跨线匝道 ' + (n + 1), kind: 'flyover',
      pts: fly,
      ys: [y0, base + 1.0, base + 2.3, base + 1.3, y0],
      w0: 5.2, w1: 5.2, inter: [{ x: ix.x, z: ix.z }], lamps: true
    },
    {
      id: 'slip-' + pfx, name: '立交定向匝道 ' + (n + 1), kind: 'slip',
      pts: slip,
      ys: [y0, base * 0.68, base * 0.3, 0.12],
      w0: 6.0, w1: 4.2, inter: [{ x: ix.x, z: ix.z }], lamps: false
    }
  ];
}

function buildCurvedRamps(){
  const legacySpecs = [
    {
      id: 'loop-ix-east', name: '东立交环形引道', kind: 'loop', loop: true,
      pts: [[475, 190], [475, 176], [468, 164], [460, 164], [457, 176], [457, 190]],
      ys: [6.04, 6.18, 6.35, 6.35, 6.18, 6.04],
      w0: 5.0, w1: 5.0, inter: [{ x: 480, z: 190 }], lamps: false
    },
    {
      id: 'fly-ix-east', name: '东立交跨线匝道', kind: 'flyover',
      pts: [[480, 210], [478, 201], [474, 194], [468, 191], [462, 190], [458, 190]],
      ys: [6.04, 6.8, 8.2, 8.2, 7.0, 6.04],
      w0: 5.0, w1: 5.0, inter: [{ x: 480, z: 190 }], lamps: true
    },
    {
      id: 'slip-ix-east', name: '东立交西南匝道', kind: 'slip',
      pts: [[470, 190], [466, 198], [460, 206], [455, 212]],
      ys: [6.04, 4.2, 1.8, 0.12],
      w0: 6.0, w1: 4.2, inter: [{ x: 480, z: 190 }], lamps: false
    },
    {
      id: 'loop-ix-south', name: '南立交环形引道', kind: 'loop', loop: true,
      pts: [[475, 361], [475, 347], [468, 335], [460, 335], [457, 347], [457, 361]],
      ys: [6.04, 6.18, 6.35, 6.35, 6.18, 6.04],
      w0: 5.0, w1: 5.0, inter: [{ x: 480, z: 361 }], lamps: false
    },
    {
      id: 'fly-ix-south', name: '南立交跨线匝道', kind: 'flyover',
      pts: [[480, 346], [478, 353], [474, 358], [468, 361], [462, 361], [458, 361]],
      ys: [6.04, 6.8, 8.2, 8.2, 7.0, 6.04],
      w0: 5.0, w1: 5.0, inter: [{ x: 480, z: 361 }], lamps: true
    },
    {
      id: 'slip-ix-south', name: '南立交西北匝道', kind: 'slip',
      pts: [[470, 361], [466, 353], [460, 347], [455, 343]],
      ys: [6.04, 4.2, 1.8, 0.12],
      w0: 6.0, w1: 4.2, inter: [{ x: 480, z: 361 }], lamps: false
    }
  ];
  const specs = [];
  const used = new Set();
  const legacyCenters = [[480, 190], [480, 361]];
  for (let i = 0; i < interchangeList.length; i++){
    const ix = interchangeList[i];
    let legacy = null;
    for (const c of legacyCenters){
      if (Math.hypot(ix.x - c[0], ix.z - c[1]) < 6) legacy = c;
    }
    if (legacy && !used.has(legacy.join(','))){
      used.add(legacy.join(','));
      const near = legacy[1] === 190 ? legacySpecs.slice(0, 3) : legacySpecs.slice(3, 6);
      for (const spec of near) specs.push(spec);
    } else {
      for (const spec of genericInterchangeSpecs(ix, i)) specs.push(spec);
    }
  }
  if (!interchangeList.length && highwayList.length >= 2){
    for (const spec of legacySpecs) specs.push(spec);
  }
  for (const spec of specs) buildCurvedRamp(spec);
}

function finalizeChunks(){
  const defs = [['asphalt', mats.asphalt], ['deck', mats.deck], ['walk', mats.walk], ['paint', mats.paint], ['mark', mats.mark], ['leaf', mats.leaf], ['sign', mats.sign]];
  for (const ch of chunkList){
    const g = new THREE.Group();
    g.name = 'cityroads:chunk:' + ch.key;
    for (const d of defs){
      const b = ch[d[0]];
      if (!b || !b.count()) continue;
      const geo = b.geometry();
      if(b.routes)indexRoutes(b,geo,d[0]);
      const mesh = new THREE.Mesh(geo, d[1]);
      mesh.name = g.name + ':' + d[0];
      mesh.frustumCulled = true;
      if (d[0] === 'sign') mesh.renderOrder = 1;
      mesh.receiveShadow = d[0] !== 'paint' && d[0] !== 'sign';
      g.add(mesh);
      ch.meshes.push(mesh);
      stats.triangles += geo.index.count / 3;
    }
    g.matrixAutoUpdate = false;
    g.updateMatrix();
    if (ch.meshes.length){
      const box = new THREE.Box3();
      for (let i = 0; i < ch.meshes.length; i++){
        const geo = ch.meshes[i].geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        if (geo.boundingBox) box.union(geo.boundingBox);
        ch.meshes[i].matrixAutoUpdate = false;
        ch.meshes[i].updateMatrix();
      }
      if (!box.isEmpty()){
        g._cullSphere = box.getBoundingSphere(new THREE.Sphere());
        g._cullCast = false;
      }
      root.add(g);
    }
    ch.group = g;
  }
}

function buildFarMeshes(){
  farGroup = new THREE.Group();
  farGroup.name = 'cityroads:highway-far';
  if (farAsphalt.count()){
    const m = new THREE.Mesh(farAsphalt.geometry(), mats.deck);
    m.name = 'cityroads:highway-far:deck';
    m.frustumCulled = true;
    farGroup.add(m);
    stats.triangles += m.geometry.index.count / 3;
  }
  if (farWalk.count()){
    const m = new THREE.Mesh(farWalk.geometry(), mats.walk);
    m.name = 'cityroads:highway-far:sides';
    m.frustumCulled = true;
    farGroup.add(m);
    stats.triangles += m.geometry.index.count / 3;
  }
  root.add(farGroup);
}

addGroundLamp=CITYPARTS.wrap('road','lamp',addGroundLamp);
addGantrySign=CITYPARTS.wrap('road','gantry',addGantrySign);
addScenicTree=CITYPARTS.wrap('road','tree',addScenicTree);
function buildSignsAndGlow(){
  if (signBucket && signBucket.count()){
    signMesh = new THREE.Mesh(signBucket.geometry(), mats.sign);
    signMesh.name = 'cityroads:signs';
    signMesh.frustumCulled = true;
    signMesh.renderOrder = 1;
    root.add(signMesh);
    stats.triangles += signMesh.geometry.index.count / 3;
  }
  if (glowBucket && glowBucket.count()){
    glowMesh = new THREE.Mesh(glowBucket.geometry(), mats.glow);
    glowMesh.name = 'cityroads:lamp-glow';
    glowMesh.frustumCulled = false;
    glowMesh.renderOrder = 3;
    root.add(glowMesh);
    stats.triangles += glowMesh.geometry.index.count / 3;
  }
}

function resetStats(){
  for (const k of Object.keys(stats)){
    if (k === 'version' || k === 'widthMode' || k === 'citySource' || k === 'warnings') continue;
    if (typeof stats[k] === 'number') stats[k] = 0;
    else if (k === 'minClearance') stats.minClearance = null;
  }
  stats.visibleChunks = 0;
  stats.drawCalls = 0;
  stats.warnings = [];
}

function disposeRoot(){
  streetFaces.clear();streetSurfaces=null;overhead.clear();
  streetTops.clear();deckTops.clear();cutouts.clear();topRanges.length=0;lowerSpans.length=0;
  if (!root) return;
  if (root.parent) root.parent.remove(root);
  root.traverse(o => {
    if (o.geometry) { try { o.geometry.dispose(); } catch (e){} }
  });
  if (tex){
    for (const k of Object.keys(tex)) { try { tex[k].dispose(); } catch (e){} }
  }
  if (mats){
    for (const k of Object.keys(mats)) { try { mats[k].dispose(); } catch (e){} }
  }
  root = null; sceneRef = null; city = null; mats = null; tex = null;
  chunkList = []; chunkByKey = new Map();
  baseGroup = null; coarseMesh = null; signMesh = null; glowMesh = null;
  farDeckMesh = null; farGroup = null;
  farAsphalt = null; farWalk = null; signBucket = null; glowBucket = null;
  signAtlas = null; signTexts = []; signRegions = [];
  barriers.length=0;guard=null;
  intersectionList = []; highwayList = []; interchangeList = []; roadParts = [];
  polyRoads = []; polyOwner=null; nearSamples.clear(); polyRoadMask = null; polyWalkMask = null; gridRoadMask = null; polyIxList = [];
  scenicList = []; scenicRamps = []; scenicObstacleMask = null; scenicDist = null;
  roadMask = null; walkMask = null; buildingMask = null; districtGrid = null;
  disposed = true;
}

/* ---------- 顶层 API ---------- */
const api = {};
api.version = VERSION;
api.sampleWidth = DECK_W;

api.build = function(scene, inputCity){
  try {
    disposeRoot();
    disposed = false;
    sceneRef = scene || null;
    resetStats();
    const c = inputCity || (typeof window !== 'undefined' && window.CITY3D) || null;
    const hasData = !!(c && ((Array.isArray(c.roads) && c.roads.length) || (Array.isArray(c.roadSpansX) && c.roadSpansX.length)));
    if (!hasData){
      warn('CITY3D 缺失或没有 roads/roadSpans，返回空道路组（容错）');
      stats.citySource = c ? 'empty' : 'missing';
      root = new THREE.Group();
      root.name = 'cityroads:empty';
      return root;
    }
    city = c;
    stats.citySource = inputCity ? 'passed' : 'window.CITY3D';
    normalizeCity(c);
    stats.roads = rawRoadCount;
    CHUNKS_X = Math.ceil(COLS / CHUNK);
    CHUNKS_Y = Math.ceil(ROWS / CHUNK);
    computeIntersections();
    makeMaterials();
    buildBase();
    buildSurfaces();
    buildCurbs();
    buildDrains();
    buildIntersectionDrains();
    buildMarkings();
    buildSignAtlas(c);
    streetSurfaces=city.landforms?new Map():null;
    indexOverhead();
    buildHighways();
    if(streetSurfaces)indexStreetFaces();
    buildPolyCrosswalks();
    buildPolyRoads();
    if(streetSurfaces){
      buildEntrancePaths();
      markQuayEnds();
    }
    buildSeamAprons();
    finishStreetSurfaces();
    if(!city.landforms){buildCurvedRamps();buildScenicRoads();}
    buildCoarse();
    recomputeClearance();

    root = new THREE.Group();
    root.name = 'cityroads20';
    root.add(baseGroup);
    if (coarseMesh) root.add(coarseMesh);
    finalizeChunks();
    buildFarMeshes();
    buildSignsAndGlow();

    // 初始全显示，update 会在第一帧按相机裁掉
    for (const ch of chunkList){ ch.visible = true; if (ch.group) ch.group.visible = true; }
    updateVisibility(0, 0, true);
    return root;
  } catch (e){
    warn('build 失败: ' + (e && e.message ? e.message : e));
    try { disposeRoot(); } catch (_){}
    root = new THREE.Group();
    root.name = 'cityroads:error';
    return root;
  }
};

function applyChunkVisibility(px, pz, wave){
  let vis = 0, dc = 0;
  for (const ch of chunkList){
    if (!ch.group) continue;
    const dx=(ch.cx+.5)*CHUNK-px,dz=(ch.cz+.5)*CHUNK-pz;
    const limit=Math.max(ch.hasBridge?bridgeDist:viewDist,wave?258:0)+(ch.visible?18:0);
    const v=dx*dx+dz*dz<=limit*limit;
    ch.visible = v;
    ch.group.visible = v;
    if (v){ vis++; dc += ch.meshes.length; }
  }
  let extra = 0;
  if (baseGroup) extra += baseGroup.children.length;
  if (coarseMesh) extra += 1;
  if (farGroup) extra += farGroup.children.length;
  if (signMesh) extra += 1;
  if (glowMesh) extra += 1;
  stats.visibleChunks = vis;
  stats.drawCalls = dc + extra;
}

function updateVisibility(px, pz, force, wave){
  if (!root) return;
  const moved = Math.hypot(px - lastCamX, pz - lastCamZ);
  if (!force && moved < 1.6 && visTimer < 0.16) return;
  lastCamX = px; lastCamZ = pz; visTimer = 0;
  applyChunkVisibility(px, pz, wave);
}

api.update = function(dt, cameraPos, state){
  try {
    if (!root) return;
    const env=globalThis.DAY3?.view;
    if(env && mats){
      const gain=Math.max(env.lamps,Math.max(0,env.cloud-.76)*1.6);
      mats.glow.opacity=.92*gain;
      if(glowMesh)glowMesh.visible=gain>.005;
      mats.mark.color.setScalar(.72-.34*env.night);
    }
    visTimer += (isFinite(dt) ? dt : 0.016);
    let px = NaN, pz = NaN;
    if (cameraPos){
      if (typeof cameraPos.x === 'number' && typeof cameraPos.z === 'number'){ px = cameraPos.x; pz = cameraPos.z; }
      else if (cameraPos.position && typeof cameraPos.position.x === 'number'){ px = cameraPos.position.x; pz = cameraPos.position.z; }
    }
    if ((!isFinite(px) || !isFinite(pz)) && state && state.player){
      px = +state.player.x; pz = +state.player.z;
    }
    if (!isFinite(px) || !isFinite(pz)){ px = lastCamX; pz = lastCamZ; }
    if (!isFinite(px) || !isFinite(pz)){ px = COLS / 2; pz = ROWS / 2; }
    updateVisibility(px, pz, false, state?.wave);
  } catch (e){ warn('update 失败: ' + (e && e.message ? e.message : e)); }
};

api.breakBarrier = function(x,y,z,r,cut){
  let n=0;
  for(const a of barriers){
    if(!a.broken && Math.abs(a.y-y)<1 && Math.hypot(a.x-x,a.z-z)<r){
      cut(a);n++;
    }
  }
  return n;
};
api.setViewDistance = function(v){
  viewDist = clamp(+v || VIEW_DIST_DEF, 64, 520);
  updateVisibility(lastCamX, lastCamZ, true);
};
api.setBridgeDistance = function(v){
  bridgeDist = clamp(+v || BRIDGE_DIST_DEF, 96, 700);
  updateVisibility(lastCamX, lastCamZ, true);
};
// 无铺面时返回 null。精细路网绝不再把规划图里的整格门前净空当成台阶。
api.carriageAt=(x,z)=>carriageAt(x,z);
api.overheadBlocked=overheadBlocked;
api.pavingReady=()=>!!(city?.landforms&&streetFaces.size);
api.bridgeJoint=b=>streetFaces.size?bridgeJoint(b):0;
api.deckYAt=(h,x,z)=>topAt(deckTops.get(typeof h==='string'?h:h?.id),x,z);
api.walkLayer=walkLayer;
api.beginLocalHeight=beginLocalHeight;
api.invalidateLocalHeight=invalidateLocalHeight;
api.walkCeiling=(x,z,r,deck)=>nearTop(deck?deckTops.get(deck.h?.id):streetTops,x,z,r,TOP_SIZE);
api._debug={visitTops(visit){
  for(const r of topRanges)visit(r.geo,r.surface,r.first,r.end,r.id);
}};
api.pavingYAt=(x,z)=>{
  const y=api.rawPaving(x,z);
  if(typeof RoadDamage==='undefined'||!RoadDamage.count)return y;
  if(y!=null&&RoadDamage.gap(x,z,y))return null;
  const h=RoadDamage.height(x,z,y??0);
  return h===(y??0)?y:h;
};
api.rawPaving=function(x,z){
  if(!walkMask||!roadMask||x>=COLS||z>=ROWS)return null;
  if(inOldCity(x,z)){
    const inset=Math.min(x,z,NEW_X-x,NEW_Y-z);
    if(!city?.landforms||!city.fringe||inset>=1)return null;
    return streetHeight(x,z)??Y_BASE*(1-inset);
  }
  if(city?.landforms)return streetHeight(x,z);
  if(x<0||z<0)return null;
  const i=maskIndex(Math.floor(x),Math.floor(z));
  if(walkMask[i])return walkMask[i]===2?ENTRY_Y:Y_WALK;
  if(roadMask[i])return Y_ROAD;
  let y=null,roadY=null;
  const list=nearSamples.get(Math.floor(z/8)*256+Math.floor(x/8));
  if(list)for(const {p,ri,half} of list){
    if(ri<0||p.walkY==null)continue;
    const dx=x-p.x,dz=z-p.z;
    if(Math.abs(dx*p.tx+dz*p.tz)>.78)continue;
    const side=Math.abs(dx*p.nx+dz*p.nz);
    if(side<half)roadY=Math.max(roadY||0,polyRoads[ri].surfaceY);
    else if(side<half+.2+polyRoads[ri].walk)y=Math.max(y||0,p.walkY);
  }
  return roadY??y;
};
api.setPaused = function(p){};

api.stats = function(){
  const out = {};
  for (const k of Object.keys(stats)) out[k] = stats[k];
  out.chunks = chunkList.length;
  out.meshes = chunkList.reduce((n, ch) => n + ch.meshes.length, 0);
  out.viewDistance = viewDist;
  out.bridgeDistance = bridgeDist;
  out.cityCols = COLS; out.cityRows = ROWS;
  out.intersections = intersectionList.length;
  out.visiblePct = chunkList.length ? +(stats.visibleChunks / chunkList.length * 100).toFixed(1) : 0;
  try {
    if (typeof window !== 'undefined' && window.R3 && window.R3.renderer && window.R3.renderer.info){
      out.rendererCalls = window.R3.renderer.info.render.calls;
      out.rendererTris = window.R3.renderer.info.render.triangles;
    }
  } catch (e){}
  return out;
};

api.chunks = function(){
  return chunkList.map(ch => ({
    key: ch.key, cx: ch.cx, cz: ch.cz,
    visible: !!ch.visible, bridge: !!ch.hasBridge, meshes: ch.meshes.length,
    bounds: [ch.cx * CHUNK, ch.cz * CHUNK, Math.min(COLS, (ch.cx + 1) * CHUNK), Math.min(ROWS, (ch.cz + 1) * CHUNK)]
  }));
};

api.debug = function(){
  return {
    stats: api.stats(),
    roads: roadParts.map(r => ({ id: r.id, axis: r.axis, x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, width: r.width, district: r.district })),
    highways: highwayList.map(h => ({ id: h.id, name: h.name, kind: h.kind, length: h.length, lower: h.isLower })),
    interchanges: interchangeList.map(i => ({ id: i.id, x: i.x, z: i.z, upper: i.upper, lower: i.lower })),
    signTexts: signTexts.slice(),
    scenic: api.scenic(),
    poly: polyRoads.map(r => ({ id: r.id, name: r.name, class: r.class, width: r.width, elevated: r.elevated, length: +r.length.toFixed(1), minY: +r.minY.toFixed(2), maxY: +r.maxY.toFixed(2), sampleY: r.samples.filter((_,i)=>i%20===0).map(s=>+s.y.toFixed(1)), points: r.points.length, ix: (r.inter || []).length }))
  };
};

api.scenic = function(){
  return {
    roads: scenicList.map(r => ({
      id: r.id, name: r.name, length: +r.length.toFixed(1), width: r.width,
      verge: r.verge, walk: r.walk, surfaceY: r.surfaceY,
      outerSign: r.outerSign, corridorHalf: r.corridorHalf,
      minBuildingDist: r.minBuildingDist, minObstacleDist: r.minObstacleDist,
      points: r.path.filter((_, i) => i % 18 === 0).map(p => ({ x: +p.x.toFixed(1), z: +p.z.toFixed(1) }))
    })),
    ramps: scenicRamps.map(r => ({
      id: r.id, name: r.name, kind: r.kind, length: r.length,
      pts: r.pts, ys: r.ys, width0: r.width0, width1: r.width1
    }))
  };
};

api.dispose = function(){
  try { disposeRoot(); } catch (e){}
  resetStats();
};

api.getWidthAssumption = function(){ return stats.widthMode; };

window.CR3 = api;
})();
