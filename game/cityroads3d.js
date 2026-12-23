/* =========================================================
   cityroads3d —— 城市道路 / 人行道 / 高架 / 立交
   ---------------------------------------------------------
   · 从统一道路布局装配地面与桥梁，索引和绘制共享同一份顶点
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

const {COLS_DEF, DECK_T, DECK_W, EPS, KIND_STYLE, NEW_X, NEW_Y, PAINT_LIFT, ROWS_DEF, newClassStats} = RoadDesign;
const {CAR, ENTRY, RESERVED, TOP_SIZE, WALK, beginLocalHeight, carriageAt, deckTops, faceKey, footprint, indexFace, invalidateLocalHeight, lowerSpans, nearTop, onFace, rectFace, streetFaces, streetHeight, streetTops, topAt} = RoadSurface;
const {clamp,lerp,smooth01:smoothstep}=CityMath;
const VERSION = '1.1.0';
const CHUNK = 32;
const Y_BASE = 0.010;
const Y_COARSE = 0.013;
const Y_ROAD = 0.022;
const Y_MARK = 0.030;
const Y_CURB = 0.12;
const Y_WALK = 0.14;
const VIEW_DIST_DEF = 150;
const BRIDGE_DIST_DEF = 420;

const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function hexRGB(hex){
  if (Array.isArray(hex)) return hex;
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}


const CLASS_TINT = {
  highway:    [0.96, 0.97, 0.99],
  expressway: [0.98, 0.99, 1.00],
  arterial:   [1.02, 1.00, 0.97],
  street:     [1.00, 1.00, 1.00],
  local:      [0.96, 0.96, 0.94],
  ramp:       [0.92, 0.93, 0.95]
};
function classColor(cls, col){
  const t = CLASS_TINT[cls] || CLASS_TINT.local;
  return [col[0] * t[0], col[1] * t[1], col[2] * t[2]];
}

const WHITE = [0.90, 0.91, 0.88];
const YELLOW = [1.0, 0.82, 0.25];
const METAL = [0.18, 0.20, 0.23];
const CONCRETE = [0.53, 0.54, 0.55];
const GLOW = [1.0, 0.62, 0.28];

/* ---------- 全局状态 ---------- */
let root = null;
let city = null,plan=null;
const topRanges=[];
function triangles(geo){
  return {p:geo.attributes.position.array,n:geo.attributes.normal.array,idx:geo.index.array};
}
function indexTops(geo,surface,first,end,road){
  topRanges.push({geo,surface,first,end,id:road?.id??null});
  RoadSurface.indexTriangles(triangles(geo),first,end,road);
}
let mats = null;
let tex = null;
let chunkList = [];
let chunkByKey = new Map();
let baseGroup = null;
let coarseMesh = null;
let signMesh = null;
let glowMesh = null;
let lastCamX = 1e9, lastCamZ = 1e9, visTimer = 0;
let viewDist = VIEW_DIST_DEF;
let bridgeDist = BRIDGE_DIST_DEF;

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
  const g=MeshKit.geometry({position:this.pos,normal:this.nor,uv:this.uv,color:this.col,
    index:MeshKit.indices(this.idx,this.pos.length/3),box:true});
  CITYPARTS.finish(this,g.attributes.position);
  if(this.guards)for(const a of this.guards)barriers.push({...a,attr:g.attributes.position});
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


function eachMaskRect(mask, cb){
  const done = new Uint8Array(plan.COLS * plan.ROWS);
  for (let z = 0; z < plan.ROWS; z++){
    for (let x = 0; x < plan.COLS; x++){
      const i = z * plan.COLS + x;
      if (!mask[i] || done[i]) continue;
      let x1 = x;
      while (x1 + 1 < plan.COLS && mask[z * plan.COLS + x1 + 1] && !done[z * plan.COLS + x1 + 1]) x1++;
      let z1 = z;
      let can = true;
      while (can && z1 + 1 < plan.ROWS){
        const row = (z1 + 1) * plan.COLS;
        for (let xx = x; xx <= x1; xx++){
          if (!mask[row + xx] || done[row + xx]){ can = false; break; }
        }
        if (can) z1++;
      }
      for (let zz = z; zz <= z1; zz++){
        const row = zz * plan.COLS;
        for (let xx = x; xx <= x1; xx++) done[row + xx] = 1;
      }
      cb(x, z, x1 + 1, z1 + 1);
    }
  }
}

function splitChunks(x0, x1, z0, z1, cb){
  const cx0 = clamp(Math.floor(x0 / CHUNK), 0, Math.ceil(plan.COLS / CHUNK) - 1);
  const cx1 = clamp(Math.floor((x1 - EPS) / CHUNK), 0, Math.ceil(plan.COLS / CHUNK) - 1);
  const cz0 = clamp(Math.floor(z0 / CHUNK), 0, Math.ceil(plan.ROWS / CHUNK) - 1);
  const cz1 = clamp(Math.floor((z1 - EPS) / CHUNK), 0, Math.ceil(plan.ROWS / CHUNK) - 1);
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
function trimFrontage(bucket,points,n,uv,col,cuts){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,,z] of points){
    x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
  }
  let lots;
  for(let z=Math.floor(z0);z<z1;z++)for(let x=Math.floor(x0);x<x1;x++){
    if(x>=0&&z>=0&&x<plan.COLS&&z<plan.ROWS&&!plan.buildingMask[z*plan.COLS+x])continue;
    const b=city?.buildingAt?.(x,z);
    if(b)(lots??=new Set()).add(b);
  }
  if(!lots&&!cuts)return false;
  let pieces=[points.map((p,i)=>[...p,uv[2*i],uv[2*i+1]])];
  if(lots)for(const b of lots)pieces=plan.subtractFace(pieces,
    b.airport&&b.footprint?.length===4?footprint(b.footprint):rectFace(b.x0,b.y0,b.x1+1,b.y1+1));
  if(cuts)for(const clip of cuts){
    if(!pieces.length)break;
    if(clip.x0>=x1-.00001||clip.x1<=x0+.00001||clip.z0>=z1-.00001||clip.z1<=z0+.00001)continue;
    pieces=plan.subtractFace(pieces,clip);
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
  if(!plan.roadParts.length)return;
  eachMaskRect(plan.roadMask, (x0, z0, x1, z1) => {
    const st = plan.styleAt((x0 + x1) / 2, (z0 + z1) / 2);
    addFlatRect('asphalt', x0, x1, z0, z1, Y_ROAD, hexRGB(st.asphalt), 8);
  });
  eachMaskRect(plan.walkMask, (x0, z0, x1, z1) => {
    const st = plan.styleAt((x0 + x1) / 2, (z0 + z1) / 2);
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
      if(tx<0||tz<0||tx>=plan.COLS||tz>=plan.ROWS||!plan.isNewCell(tx,tz))continue;
      const i=plan.maskIndex(tx,tz);
      if(plan.roadMask[i]||plan.polyRoadMask[i]||plan.buildingMask[i]||plan.walkMask[i])continue;
      plan.walkMask[i]=2;stats.entranceCells++;
      if(!plan.polyWalkMask[i])stats.sidewalkCells++;
    }
    const length=span+.34,owner=id--;
    const start={x,z,nx:-dz,nz:dx,d:0},end={...local(length,0),nx:-dz,nz:dx,d:length};
    const shape=plan.laneFace(start,end,-half,half),cuts=plan.surfaceCuts(shape,owner,ENTRY);
    const st=plan.styleAt(x,z);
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
  if(!plan.roadParts.length)return;
  // 横向路缘：z 边界
  for (let z = 1; z < plan.ROWS; z++){
    let run = -1;
    for (let x = 0; x <= plan.COLS; x++){
      let edge = false, color = CONCRETE;
      if (x < plan.COLS){
        const a = plan.roadMask[(z - 1) * plan.COLS + x];
        const b = plan.roadMask[z * plan.COLS + x];
        if (a !== b && (plan.isNewCell(x, z - 1) || plan.isNewCell(x, z))){
          edge = true;
          color = hexRGB(plan.styleAt(x + 0.5, (a ? z - 0.5 : z + 0.5)).curb);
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
  for (let x = 1; x < plan.COLS; x++){
    let run = -1;
    for (let z = 0; z <= plan.ROWS; z++){
      let edge = false, color = CONCRETE;
      if (z < plan.ROWS){
        const a = plan.roadMask[z * plan.COLS + x - 1];
        const b = plan.roadMask[z * plan.COLS + x];
        if (a !== b && (plan.isNewCell(x - 1, z) || plan.isNewCell(x, z))){
          edge = true;
          color = hexRGB(plan.styleAt((a ? x - 0.5 : x + 0.5), z + 0.5).curb);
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
  if (!plan.intersectionList) return false;
  const p = pad || 0;
  for (const it of plan.intersectionList){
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
  for (const it of plan.intersectionList){
    // 四个路口角内侧，避开斑马线与停止线
    addDrainAt(it.x0 + 0.55, it.z0 + 0.55, 'x');
    addDrainAt(it.x1 - 0.55, it.z0 + 0.55, 'x');
    addDrainAt(it.x0 + 0.55, it.z1 - 0.55, 'y');
    addDrainAt(it.x1 - 0.55, it.z1 - 0.55, 'y');
  }
}

function buildDrains(){
  for (const r of plan.roadParts){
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
  for (const r of plan.roadParts){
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
  for (const it of plan.intersectionList) buildCrosswalks(it);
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
function buildBase(){
  baseGroup = new THREE.Group();
  baseGroup.name = 'cityroads:base';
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
  if(city.site){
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
}

function recomputeClearance(){
  let mc = null;
  for (const h of plan.highwayList){
    if (!h.samples || h.kind !== 'deck') continue;
    for (const s of h.samples){
      if(s.y<4)continue;
      const c = s.y - DECK_T;
      if (mc === null || c < mc) mc = c;
    }
  }
  for (const r of plan.polyRoads){
    if (r.elevated && r.minClear != null && (mc === null || r.minClear < mc)) mc = r.minClear;
  }
  stats.minClearance = mc == null ? null : +mc.toFixed(2);
}

function buildCoarse(){
  // 岛城的铺面和标线均有实景网格。远景底色每格一像素，避免上传四份同值像素。
  const S = 1;
  const cw = plan.COLS * S, chh = plan.ROWS * S;
  const c = makeCanvas(cw, chh), g = c.getContext('2d');
  const img = g.createImageData(cw, chh), d = img.data;
  function pix(x, z, r, gg, b, a){
    if (x < 0 || z < 0 || x >= plan.COLS || z >= plan.ROWS) return;
    for (let dz = 0; dz < S; dz++){
      const row = ((z * S + dz) * cw + x * S) * 4;
      for (let dx = 0; dx < S; dx++){
        const o = row + dx * 4;
        d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = a;
      }
    }
  }
  for (let z = 0; z < plan.ROWS; z++){
    for (let x = 0; x < plan.COLS; x++){
      const i = z * plan.COLS + x;
      const ch=city._ground[z][x];
      if(!ch || ch==='w2' || !city.landAt(x,z))continue;
      if(city.site?.airfield(x+.5,z+.5))continue;
      if(ch==='z')pix(x,z,43,74,54,162);
      else if(ch==='g')pix(x,z,96,84,67,96);
      else if(ch==='y' && !plan.polyWalkMask[i])pix(x,z,130,132,124,44);
      else if(ch==='c')pix(x,z,96,95,87,84);
    }
  }
  g.putImageData(img, 0, 0);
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
  const geo = new THREE.PlaneGeometry(plan.COLS, plan.ROWS);
  coarseMesh = new THREE.Mesh(geo, mats.coarse);
  coarseMesh.rotation.x = -Math.PI / 2;
  coarseMesh.position.set(plan.COLS / 2, Y_COARSE, plan.ROWS / 2);
  coarseMesh.renderOrder = -1;
  coarseMesh.name = 'cityroads:coarse';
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
  if(plan.overheadBlocked(x,z,baseY,4.4,1.42)||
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
    const a=plan.shorePoint(end,lo),b=plan.shorePoint(end,hi);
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
  for(const road of plan.polyRoads){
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
      const pad=plan.laneFace(at(finish+.45),at(start-.45),side*(half-1.7),side*(half+.75+road.walk));
      if(plan.surfaceCuts(pad,road.polyIndex,ENTRY)?.size)continue;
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
    const q=plan.shorePoint(p,d);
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
  const edgePoint=plan.taperFor(road);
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
    if (plan.inOldCity(midX, midZ)) continue;
    const len = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z));
    const angle = Math.atan2(b.z - a.z, b.x - a.x);
    const pid = road.polyIndex;
    const oldDist=Math.hypot(Math.max(-midX,0,midX-NEW_X),Math.max(-midZ,0,midZ-NEW_Y));
    const ease=smoothstep(oldDist/19);
    const paving=road.seam || oldDist<19 ? baseCol.map(v=>v*(.35+.65*ease)) : baseCol;
    const along=(a.d+b.d)*.5;
    let nearIx = false;
    for (const ix of road.junctions){
      const gap=Math.abs(along-ix.d),d=road.closed?Math.min(gap,road.length-gap):gap;
      if(d<ix.clearR+len*.5){nearIx=true;break;}
    }
    const onZebra=road.zebras?.some(u=>{
      const d=Math.abs(along-u);
      return (road.closed?Math.min(d,road.length-d):d)<(u===road.marinaCross?4.4:1.58)+len*.5;
    });
    const curb=road.id==='air-curb'&&city.site?.local(midX,midZ);
    const forecourt=curb&&Math.abs(curb[0]-TIDE_INTERCHANGE.berth.lane)<4&&
      curb[1]>-3&&curb[1]<TIDE_INTERCHANGE.berth.start;
    const quayEnd=road.quay&&road.length-b.d<road.quay.room;
    const cross = nearIx || onZebra || forecourt || quayEnd || plan.inGridRoad(midX, midZ) || plan.nearOtherRoad(pid,midX,midZ,.15);

    const La=a.left||edgePoint(a,half),Ra=a.right||edgePoint(a,-half);
    const Lb=b.left||edgePoint(b,half),Rb=b.right||edgePoint(b,-half);
    addChunkQuad('asphalt',
      [Ra.x, SY, Ra.z], [La.x, SY, La.z], [Lb.x, SY, Lb.z], [Rb.x, SY, Rb.z],
      [0, 1, 0],
      [0, a.d/6, road.width/6, a.d/6, road.width/6, b.d/6, 0, b.d/6],
      paving,midX,midZ,true,a.carriage?plan.surfaceCuts(a.carriage,pid,CAR):null);

    const retired=city.site&&newBayRoads.replaced(road.id,midX,midZ);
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
          const a=plan.quayShoulder(from,side),b=plan.quayShoulder(to,side);
          let nx=a.nx,nz=a.nz;
          if(a.quayInset||b.quayInset){
            const run=Math.hypot(b.x-a.x,b.z-a.z)||1;
            nx=(a.z-b.z)/run;nz=(b.x-a.x)/run;
          }
          const outer=half+.2+road.walk+road.verge;
          const q0=plan.shorePoint(a,side*half),q1=plan.shorePoint(a,side*outer);
          const q2=plan.shorePoint(b,side*outer),q3=plan.shorePoint(b,side*half);
          const bounds={x0:Math.min(q0.x,q1.x,q2.x,q3.x),x1:Math.max(q0.x,q1.x,q2.x,q3.x),
            z0:Math.min(q0.z,q1.z,q2.z,q3.z),z1:Math.max(q0.z,q1.z,q2.z,q3.z)};
          const cuts=streetSurfaces?plan.surfaceCuts(bounds,pid,WALK):null;
          if(!streetSurfaces&&plan.nearOtherRoad(pid,q0.x,q0.z,.2))continue;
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
            const p=plan.shorePoint(a,d),q=plan.shorePoint(b,d);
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
          if(!(lx>578&&lx<658&&lz>187&&lz<248)&&!plan.inOldCity(lx,lz)&&!city.buildingAt?.(lx,lz)&&!carriageAt(lx,lz,pid,.18))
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
    if (idx >= 0) addGantrySign(h, plan.sampleAt(h, clamp(16, 0, h.length)), idx, false);
  }
  stats.bridges++;
  stats.polyElevated = (stats.polyElevated || 0) + 1;
}

/* ---------- 多层路网交叉口：斑马线 / 停止线 ---------- */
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
  if(city.site){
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
        if(plan.inOldCity(x,z)||plan.inGridRoad(x,z)||city.buildingAt?.(x,z)||city.isSea?.(x,z)||
          plan.nearOtherRoad(road.polyIndex,x,z,.08))return false;
        const list=streetFaces.get(faceKey(x,z));
        if(list)for(const f of list)if(f.kind===RESERVED&&onFace(f,x,z))return false;
      }
    }
    if(plan.nearOtherRoad(road.polyIndex,p.x,p.z,.23))return false;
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
  if(city.site?.marina)marinaCrosswalk(plan.polyRoads.find(r=>r.id==='sail-loop'));
  const done = new Set();
  for (const ix of plan.polyIxList){
    const arms=ix.arms||plan.junctionApproaches([ix.ra,ix.rb],ix.x,ix.z);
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
  for(const road of plan.polyRoads){
    if(road.seamStart==null)continue;
    const c=road.seamStart===0 ? .77 : road.length-.77;
    const a=streetSample(road,c-.46),b=streetSample(road,c+.46),p=streetSample(road,c);
    const blocked=[-1,1].some(sign=>{
      const q=plan.shorePoint(p,sign*(road.width/2+.36));
      return city.isSea(q.x,q.z)||city.buildingAt(q.x,q.z)||carriageAt(q.x,q.z,road.polyIndex);
    });
    if(!blocked)for(let i=-3;i<=3;i++){
      const v=i*(road.width-.31)/7,y=road.surfaceY+PAINT_LIFT;
      addPolyStrip('mark',a,b,v-.086,v+.086,y,[.42,.415,.376],1);
    }
    stats.seamAprons++;
  }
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
    const shape=plan.laneFace(a,b,side*half,side*edge);
    const cuts=plan.surfaceCuts(shape,r.polyIndex,WALK),h=bridge.height(start);
    const kerb=side*(half+.071),inn=side*(half+.142),out=side*edge;
    addPolyStrip('walk',a,b,Math.min(inn,out),Math.max(inn,out),h+.105,stone,2.25,h+.105,cuts);
    addPolyStrip('paint',a,b,kerb-.071,kerb+.071,h+.113,curb,2,h+.113,cuts);
    for(const sign of [-1,1]){
      const d=side*(sign<0?half:edge),p=plan.shorePoint(a,d),q=plan.shorePoint(b,d);
      const l=side*sign>0?p:q,t=side*sign>0?q:p;
      addChunkQuad('walk',[l.x,0,l.z],[t.x,0,t.z],[t.x,h+.105,t.z],[l.x,h+.105,l.z],
        [a.nx*side*sign,0,a.nz*side*sign],[0,0,2,0,2,.14,0,.14],stone,
        (p.x+q.x)/2,(p.z+q.z)/2,true,cuts);
    }
  }
}
function buildPolyRoads(){
  for(const road of plan.polyRoads){
    if(road.crossing){if(streetSurfaces)buildBridgeEnds(road);continue;}
    if (road.elevated) buildPolyElevated(road);
    else buildPolyGround(road);
  }
}

/* ---------- 高架 / 立交 ---------- */
let farAsphalt = null, farWalk = null, signBucket = null, glowBucket = null;
let signTexts = [], signRegions = [];

function buildSignAtlas(c){
  const labels=new Map();
  for(const h of plan.highwayList)if(h.name&&h.kind==='deck')
    labels.set(h.name,h.crossing?'BAY CROSSING':'RING EXPRESSWAY');
  for(const it of plan.interchangeList)if(it.label)labels.set(it.label,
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
  tex.gantry=tx;
  mats.sign.map = tx;
  mats.sign.needsUpdate = true;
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
    const La = plan.edgePoint(a, hwA), Ra = plan.edgePoint(a, -hwA);
    const Lb = plan.edgePoint(b, hwB), Rb = plan.edgePoint(b, -hwB);
    const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
    // 分流渐变区的两幅沥青共线，抬高匝道面层几毫米避免远景闪烁。
    // 转接 T1 的三段共用实测标高，侧面不作高度修正。
    const yA=a.topY,yB=b.topY;
    const bank=Math.min(yA,yB)<2.85;
    const baseA=bank ? -.05 : yA-DECK_T,baseB=bank ? -.05 : yB-DECK_T;
    if(bank && Math.max(yA,yB)>=2.85){
      // 路堤末端整幅桥台，封住横断面，朝向第一跨。
      const p=yA>yB?a:b, sign=yA>yB?-1:1, w=p.full/2;
      const c=plan.edgePoint(p,w*sign),d=plan.edgePoint(p,-w*sign);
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
  return typeof CITYDECK!=='undefined' && CITYDECK.inMerge(h,x,y,z);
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
      const a=lo===start?s[i]:plan.sampleAt(h,lo),b=next===end?s[i+1]:plan.sampleAt(h,next);
      const aOff=lane?lane(a.full):off,bOff=lane?lane(b.full):off;
      if(edge&&(h.access&&Math.min(a.y,b.y)<.18||
        inMerge(h,a.x+a.nx*aOff,a.y,a.z+a.nz*aOff)||
        inMerge(h,b.x+b.nx*bOff,b.y,b.z+b.nz*bOff)))continue;
      const al=plan.edgePoint(a,aOff+width/2),ar=plan.edgePoint(a,aOff-width/2);
      const bl=plan.edgePoint(b,bOff+width/2),br=plan.edgePoint(b,bOff-width/2);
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
    const p = plan.sampleAt(h, d);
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
    const p = plan.sampleAt(h, d);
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
function belowRail(p,height){
  const blocked=plan.overheadBlocked(p.x,p.z,p.y,height,p.full/2+.52);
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
          const p = plan.sampleAt(h, d + k);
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
  for (const h of plan.highwayList){
    plan.buildHighwaySamples(h);
    buildBridgeRibbon(h);
    buildBridgeMarkings(h);
    buildGuardrails(h);
    buildPiers(h);
    buildHighwayLamps(h);
    buildInterchangeDetails(h);
    if(h.kind==='ramp')continue;
    if (h.kind === 'deck'){
      const n = signTexts.findIndex(t => t === h.name);
      const idx = n >= 0 ? n : 0;
      const d0 = clamp(24, 0, h.length);
      addGantrySign(h, plan.sampleAt(h, d0), idx, false);
      if (h.length > 120){
        addGantrySign(h, plan.sampleAt(h, h.length * 0.63), idx, false);
      }
      for (const ix of h.inter){
        const d = nearestDistance(h, ix.x, ix.z);
        const label=signTexts.indexOf(ix.label);
        if(label>=0)addGantrySign(h,plan.sampleAt(h,clamp(d-26,6,h.length-8)),label,true);
      }
    } else if (h.length > 30){
      addGantrySign(h, plan.sampleAt(h, 12), 0, true);
    }
  }
  stats.bridges = plan.highwayList.length;
}

/* ---------- 组装 ---------- */
let farGroup = null;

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
  RoadSurface.reset();
  streetSurfaces=null;
  topRanges.length=0;
  plan=null;
  if (!root) return;
  if (root.parent) root.parent.remove(root);
  root.traverse(o => {
    o.geometry?.dispose();
  });
  for(const value of Object.values(tex))value.dispose();
  for(const value of Object.values(mats))value.dispose();
  root = null; city = null; mats = null; tex = null;
  chunkList = []; chunkByKey = new Map();
  baseGroup = null; coarseMesh = null; signMesh = null; glowMesh = null;
  farGroup = null;
  farAsphalt = null; farWalk = null; signBucket = null; glowBucket = null;
  signTexts = []; signRegions = [];
  barriers.length=0;guard=null;
}

/* ---------- 顶层 API ---------- */
const api = {};
api.version = VERSION;
api.sampleWidth = DECK_W;

api.build = function(scene, inputCity){
  disposeRoot();
  resetStats();
  city=inputCity;
  stats.citySource='passed';
  RoadSurface.start(city.site && newBayRoads.paving);
  plan=roadPlan(city,stats,RoadSurface);
  stats.roads = plan.rawRoadCount;
  CHUNKS_X = Math.ceil(plan.COLS / CHUNK);
  CHUNKS_Y = Math.ceil(plan.ROWS / CHUNK);
  makeMaterials();
  buildBase();
  buildSurfaces();
  buildCurbs();
  buildDrains();
  buildIntersectionDrains();
  buildMarkings();
  buildSignAtlas(city);
  streetSurfaces=new Map();
  plan.indexOverhead();
  buildHighways();
  plan.indexStreetFaces();
  buildPolyCrosswalks();
  buildPolyRoads();
  buildEntrancePaths();
  markQuayEnds();
  buildSeamAprons();
  finishStreetSurfaces();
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
  if(!root)return;
  const env=DAY3.view;
  const gain=Math.max(env.lamps,Math.max(0,env.cloud-.76)*1.6);
  mats.glow.opacity=.92*gain;
  if(glowMesh)glowMesh.visible=gain>.005;
  mats.mark.color.setScalar(.72-.34*env.night);
  visTimer+=dt;
  const camera=cameraPos||state.player;
  updateVisibility(camera.x,camera.z,false,state.wave);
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
api.carriageAt=carriageAt;
api.overheadBlocked=(x,z,y,rise,radius)=>!!plan&&plan.overheadBlocked(x,z,y,rise,radius);
api.pavingReady=()=>!!(city&&streetFaces.size);
api.bridgeJoint=b=>streetFaces.size?bridgeJoint(b):0;
api.deckYAt=(h,x,z)=>topAt(deckTops.get(typeof h==='string'?h:h?.id),x,z);
api.walkLayer=grade=>{
  const {addTreads,at,peak}=RoadSurface.walkLayer(grade);
  return {at,peak,addTreads(geo,low,high,end=geo.index.count){
    addTreads(triangles(geo),low,high,end);
  }};
};
api.beginLocalHeight=beginLocalHeight;
api.invalidateLocalHeight=invalidateLocalHeight;
api.walkCeiling=(x,z,r,deck)=>nearTop(deck?deckTops.get(deck.h?.id):streetTops,x,z,r,TOP_SIZE);
api._debug={visitTops(visit){
  for(const r of topRanges)visit(r.geo,r.surface,r.first,r.end,r.id);
}};
api.pavingYAt=(x,z)=>{
  const y=api.rawPaving(x,z);
  if(!RoadDamage.count)return y;
  if(y!=null&&RoadDamage.gap(x,z,y))return null;
  const h=RoadDamage.height(x,z,y??0);
  return h===(y??0)?y:h;
};
api.rawPaving=function(x,z){
  if(!plan||x>=plan.COLS||z>=plan.ROWS)return null;
  if(plan.inOldCity(x,z)){
    const inset=Math.min(x,z,NEW_X-x,NEW_Y-z);
    if(!city.fringe||inset>=1)return null;
    return streetHeight(x,z)??Y_BASE*(1-inset);
  }
  return streetHeight(x,z);
};

api.stats = function(){
  const out = {};
  for (const k of Object.keys(stats)) out[k] = stats[k];
  out.chunks = chunkList.length;
  out.meshes = chunkList.reduce((n, ch) => n + ch.meshes.length, 0);
  out.viewDistance = viewDist;
  out.bridgeDistance = bridgeDist;
  out.cityCols=plan?.COLS??COLS_DEF;out.cityRows=plan?.ROWS??ROWS_DEF;
  out.intersections=plan?.intersectionList.length??0;
  out.visiblePct = chunkList.length ? +(stats.visibleChunks / chunkList.length * 100).toFixed(1) : 0;
  const info=R3.renderer?.info;
  if(info){
    out.rendererCalls=info.render.calls;
    out.rendererTris=info.render.triangles;
  }
  return out;
};

api.chunks = function(){
  return chunkList.map(ch => ({
    key: ch.key, cx: ch.cx, cz: ch.cz,
    visible: !!ch.visible, bridge: !!ch.hasBridge, meshes: ch.meshes.length,
    bounds: [ch.cx * CHUNK, ch.cz * CHUNK, Math.min(plan.COLS, (ch.cx + 1) * CHUNK), Math.min(plan.ROWS, (ch.cz + 1) * CHUNK)]
  }));
};

api.debug = function(){
  return {
    stats: api.stats(),
    roads: (plan?.roadParts||[]).map(r => ({ id: r.id, axis: r.axis, x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, width: r.width, district: r.district })),
    highways: (plan?.highwayList||[]).map(h => ({ id: h.id, name: h.name, kind: h.kind, length: h.length, lower: h.isLower })),
    interchanges: (plan?.interchangeList||[]).map(i => ({ id: i.id, x: i.x, z: i.z, upper: i.upper, lower: i.lower })),
    signTexts: signTexts.slice(),
    poly: (plan?.polyRoads||[]).map(r => ({ id: r.id, name: r.name, class: r.class, width: r.width, elevated: r.elevated, length: +r.length.toFixed(1), minY: +r.minY.toFixed(2), maxY: +r.maxY.toFixed(2), sampleY: r.samples.filter((_,i)=>i%20===0).map(s=>+s.y.toFixed(1)), points: r.points.length, ix: (r.inter || []).length }))
  };
};

api.dispose = function(){
  disposeRoot();
  resetStats();
};

api.getWidthAssumption = function(){ return stats.widthMode; };

window.CR3 = api;
})();
