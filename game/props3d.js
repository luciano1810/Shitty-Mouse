/* =========================================================
   props3d —— 街道道具 / 街区设施 / 商超货架
   ---------------------------------------------------------
   接口（见 CONTRACT.md 6.2）：
     P3.propMesh(kind, w, h, opts) -> THREE.Object3D
     P3.buildStreet(scene)         -> THREE.Group
     P3.update(dt)                  // 灯泡 / 霓虹呼吸
     P3.isStaticKind(kind)          -> bool

   做法：
     · 每种 kind 用低多边形块面拼出来，脚底 y=0，模型面朝 +Z。
     · 所有静态零件按「材质通道」烘焙成 5 个大网格（粗面 / 金属 /
       釉面 / 玻璃 / 自发光），顶点色负责颜色差异 —— 几百个道具
       只占 5~7 个 draw call。
     · 路灯的辉光合成一个 Points，地面光池合成一张加法网格。
     · 比例：1 格 = 1 单位；路灯高 4.2，树高 5~7，水桶/箱子 ~0.7。
   ========================================================= */

const P3 = (function(){
  'use strict';

  const api = {};
  const PI = Math.PI;

  /* ---------- 颜色 ---------- */
  const C = {
    wood:      0x9d6d41,
    woodL:     0xc4945e,
    woodD:     0x634529,
    board:     0x8a6542,
    metal:     0x8b95a3,
    metalL:    0xbcc6d4,
    metalD:    0x464d59,
    steel:     0xa0aec0,
    rust:      0xb0633f,
    rustD:     0x7a432c,
    brick:     0xb86850,
    brickD:    0x8c4b39,
    concrete:  0xa8a59c,
    concreteD: 0x76746d,
    concreteL: 0xcbc7bc,
    green:     0x458a42,
    greenD:    0x2c612e,
    greenL:    0x66b04f,
    leaf:      0x4d9444,
    dirt:      0x6b4c35,
    cloth:     0x876f7d,
    clothD:    0x5e4d59,
    clothR:    0xb35248,
    cream:     0xe3d2b4,
    white:     0xefede4,
    ceramic:   0xf4f1e8,
    black:     0x20242c,
    plastic:   0x3c4352,
    glass:     0x8ab6cf,
    water:     0x356b82,
    waterL:    0x58a0b8,
    gold:      0xd6a64f,
    red:       0xcc443b,
    blue:      0x4976a8,
    cardboard: 0xad8455,
    sand:      0xc7b07e,
    asphalt:   0x363b47,
    warm:      0xffc07a,
    windowHi:  0xffe4b8,
    cold:      0xbfe0ff,
    neonPink:  0xff5f7a,
    neonTeal:  0x59e0c0,
    /* 可交互暗示：很暗的暖色/冷色，只做"这里能碰"的一点微光，
       亮度刻意压低，避免整条街都在发光 */
    hintWarm:  0x4e3a1e,
    hintCold:  0x2e4453,
    seam:      0x14100c
  };

  /* ---------- 基础几何（共享，不释放） ---------- */
  const GEO = {
    box:   new THREE.BoxGeometry(1, 1, 1),
    cyl:   new THREE.CylinderGeometry(1, 1, 1, 20),
    cyl6:  new THREE.CylinderGeometry(1, 1, 1, 14),
    cyl16: new THREE.CylinderGeometry(1, 1, 1, 24),
    cyl24: new THREE.CylinderGeometry(1, 1, 1, 32),
    cone:  new THREE.CylinderGeometry(0.18, 1, 1, 20),
    ico0:  new THREE.IcosahedronGeometry(1, 2),
    ico1:  new THREE.IcosahedronGeometry(1, 2),
    plane: new THREE.PlaneGeometry(1, 1)
  };

  /* ---------- 材质通道 ---------- */
  const mRough = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .86, metalness: .04
  });
  const mMetal = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .38, metalness: .72
  });
  const mGloss = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .22, metalness: .22
  });
  const mGlass = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .10, metalness: .10,
    transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide
  });
  const mEmit = new THREE.MeshBasicMaterial({
    vertexColors: true, toneMapped: false
  });
  const mPool = new THREE.MeshBasicMaterial({
    map: glowTexture(), vertexColors: true, transparent: true, opacity: .72,
    blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false
  });

  /* 霓虹在地面的溢色贴片纹理：贴墙一侧最亮，往街心淡出。
     贴片的 v=1 端朝向招牌（见 addSpill），所以渐变画在画布顶部。 */
  let _spillTex = null;
  function spillTexture(){
    if (_spillTex) return _spillTex;
    const c = canvas3(64, 128), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.00, 'rgba(255,255,255,.95)');
    gr.addColorStop(0.28, 'rgba(255,255,255,.50)');
    gr.addColorStop(0.62, 'rgba(255,255,255,.18)');
    gr.addColorStop(1.00, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    /* 两侧收边：不然溢色会变成一块方板 */
    g.globalCompositeOperation = 'destination-in';
    const gx = g.createLinearGradient(0, 0, 64, 0);
    gx.addColorStop(0.00, 'rgba(0,0,0,0)');
    gx.addColorStop(0.22, 'rgba(0,0,0,1)');
    gx.addColorStop(0.78, 'rgba(0,0,0,1)');
    gx.addColorStop(1.00, 'rgba(0,0,0,0)');
    g.fillStyle = gx; g.fillRect(0, 0, 64, 128);
    _spillTex = new THREE.CanvasTexture(c);
    _spillTex.wrapS = _spillTex.wrapT = THREE.ClampToEdgeWrapping;
    return _spillTex;
  }
  const mSpill = new THREE.MeshBasicMaterial({
    map: spillTexture(), vertexColors: true, transparent: true, opacity: .42,
    blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false
  });
  const mShadow = new THREE.MeshBasicMaterial({
    map: shadowTexture(), transparent: true, opacity: .58, depthWrite: false, color: 0xffffff
  });

  const mWood=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.015});
  const mCloth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});
  const mLeaves=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92});
  window.SURFACE3?.apply(mLeaves,'foliage',true);
  const timber=new Set([C.wood,C.woodD,C.woodL,C.board]);
  const fabric=new Set([C.cloth,C.clothR,C.clothD]);
  // 与 Godot 的材质编号对应。无贴图的合批借用 UV.x，零件内所有
  // 顶点写同一编号。掀翻一张桌子后，桌面与金属桌脚仍各有质感。
  const finishCode=window.SURFACE3.codes;
  const paletteFinish=new Map();
  for(const [name,colors] of Object.entries({
    wood:timber,cloth:fabric,metal:[C.metal,C.metalD,C.metalL,C.steel,C.gold],
    stone:[C.concrete,C.concreteD,C.concreteL,C.brick,C.brickD,C.dirt],
    gloss:[C.ceramic,C.glass,C.water,C.waterL],matte:[C.plastic,C.cardboard]
  }))for(const c of colors)paletteFinish.set(c,finishCode[name]);
  function partFinish(fin,color,base=finishCode.matte){
    if(fin==='glass'||fin==='tv')return finishCode.gloss;
    return (fin!=='rough'&&finishCode[fin]) || paletteFinish.get(color) || base;
  }
  window.SURFACE3?.group({mRough,mWood,mCloth,mGlass,mGloss,mMetal},
    {mRough:'mixedProp',mWood:'wood',mCloth:'cloth',mGlass:'glass',mGloss:'gloss',mMetal:'metal'},true);
  const FIN = {
    wood:  { mat: mWood, shadow: true, receive: true },
    cloth: { mat: mCloth,shadow: true, receive: true },
    rough: { mat: mRough, shadow: true,  receive: true  },
    metal: { mat: mMetal, shadow: true,  receive: true  },
    gloss: { mat: mGloss, shadow: true,  receive: true  },
    glass: { mat: mGlass, shadow: false, receive: false },
    tv:    { mat: window.SURFACE3?.television()||mGlass, shadow: false, receive: false },
    emit:  { mat: mEmit,  shadow: false, receive: false },
    pool:  { mat: mPool,  shadow: false, receive: false },
    spill: { mat: mSpill, shadow: false, receive: false },
    shadow:{ mat: mShadow, shadow: false, receive: false }
  };
  // 街景、家具和可移动零件共用这些材质，重开时只回收每组独有的资源。
  for (const {mat} of Object.values(FIN)) mat.__keep = true;
  mLeaves.__keep = true;

  const _m4 = new THREE.Matrix4();
  const _m3 = new THREE.Matrix3();
  const _p  = new THREE.Vector3();
  const _q  = new THREE.Quaternion();
  const _e  = new THREE.Euler();
  const _s  = new THREE.Vector3();
  const _v  = new THREE.Vector3();
  const _n  = new THREE.Vector3();
  const _c  = new THREE.Color();

  /* =========================================================
     Bake —— 把任意零件的顶点按材质通道累积起来
     ========================================================= */
  function Bake(){
    this.b = {};
    for (const k in FIN) this.b[k] = { pos: [], nor: [], uv: [], col: [], indices: [] };
    this.glow = [];
    this.ox = this.oy = this.oz = 0;
    /* 破坏系统：按「MAP 物件」记录顶点区间，之后可以把单个物件
       从合并网格里藏掉 / 烧黑，而不用拆 draw call。 */
    this.ranges = new Map();
    this._cur = null;
    this.solid = false;       // true = 所有零件塞进 rough 通道，供动态单网格模板用
  }
  Bake.prototype.origin = function(x, y, z){
    this.ox = x || 0; this.oy = y || 0; this.oz = z || 0;
    return this;
  };
  Bake.prototype.beginObj = function(key){
    this._cur = key || null;
    return this;
  };
  Bake.prototype.endObj = function(){
    this._cur = null;
    return this;
  };
  Bake.prototype.add = function(geo, color, fin, x, y, z, rx, ry, rz, sx, sy, sz, soft){
    let fk = this.solid ? 'rough' : (FIN[fin] ? fin : 'rough');
    if (!this.solid && fk==='rough'){
      if (soft || fabric.has(color)) fk='cloth';
      else if(timber.has(color)) fk='wood';
    }
    const surface=fk==='rough' ? partFinish(soft?'cloth':fin,color) : 0;
    const bucket = this.b[fk];
    const startV = bucket.pos.length / 3, firstIndex=bucket.indices.length;
    const M = _m4.compose(
      _p.set(this.ox + (x || 0), this.oy + (y || 0), this.oz + (z || 0)),
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)),
      _s.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz)
    );
    const owner=this._cur||this.collider;
    if ((!this.solid || this.collider) && (FIN[fk].shadow || fk==='glass')){
      if (owner && geo!==GEO.plane) {
        if (geo===GEO.box || geo.type==='CylinderGeometry')
          window.CONTACT3?.capture(owner,M,geo===GEO.box?0:1);
      }
    }
    if ((FIN[fk].shadow || fk==='glass') && geo===GEO.box && (soft || (Math.min(sx,sy,sz)>=.045 && Math.max(sx,sy,sz)>.14))){
      geo=soft?FORM3.cushion(sx,sy,sz):FORM3.bevel(sx,sy,sz);
      M.compose(_p,_q,_s.set(1,1,1));
    }
    _m3.getNormalMatrix(M);

    const pa = geo.attributes.position;
    const na = geo.attributes.normal;
    const ua = geo.attributes.uv,ca=geo.attributes.color;
    const idx = geo.index;
    _c.setHex(color === undefined ? 0xffffff : color).convertSRGBToLinear();
    const cr = _c.r, cg = _c.g, cb = _c.b;

    const pos = bucket.pos, nor = bucket.nor, uv = bucket.uv, col = bucket.col;
    // 只在零件内部复用顶点。相邻物件仍可独立烧黑、移除、恢复，三角形顺序不变。
    for (let j = 0; j < pa.count; j++){
      _v.fromBufferAttribute(pa, j).applyMatrix4(M);
      pos.push(_v.x, _v.y, _v.z);
      if (na){
        _n.fromBufferAttribute(na, j).applyMatrix3(_m3).normalize();
        nor.push(_n.x, _n.y, _n.z);
      } else nor.push(0, 1, 0);
      if (surface) uv.push(surface,0);
      else if (ua) uv.push(ua.getX(j), ua.getY(j));
      else uv.push(0, 0);
      // 在合批时保留脚线和底面上的接触暗部。低档关掉屏幕遮蔽后仍有层次。
      const ao=na && owner && FIN[fk].shadow ?
        1-.115*Math.max(0,-_n.y)-.12*Math.max(0,1-Math.abs(_v.y-this.oy)*7) : 1;
      if(ca)col.push(cr*ca.getX(j)*ao,cg*ca.getY(j)*ao,cb*ca.getZ(j)*ao);
      else col.push(cr*ao,cg*ao,cb*ao);
    }
    if (idx){
      for (let i = 0; i < idx.count; i++) bucket.indices.push(startV + idx.getX(i));
    } else {
      for (let i = 0; i < pa.count; i++) bucket.indices.push(startV + i);
    }
    if (this._cur){
      let arr = this.ranges.get(this._cur);
      if (!arr){ arr = []; this.ranges.set(this._cur, arr); }
      arr.push({ fin: fk, start: startV, count: pa.count, index:firstIndex, length:bucket.indices.length-firstIndex });
    }
  };
  Bake.prototype.addGlow = function(x, y, z, color, size){
    this.glow.push({ x: x, y: y, z: z, c: color, s: size || 2.2 });
  };
  Bake.prototype.addPool = function(x, y, z, r, color){
    /* 地面光池：一张水平加法片，合并后仍是一个 draw call */
    this.add(GEO.plane, color || 0xffa850, 'pool', x, y, z, -PI / 2, 0, 0, r * 2, r * 2, 1);
  };
  Bake.prototype.addShadow = function(x, y, z, w, d){
    this.add(GEO.plane, 0x000000, 'shadow', x, y, z, -PI / 2, 0, 0, w, d, 1);
  };
  /* 地面溢色贴片：贴墙边在 z，向 +Z 铺 len 长；亮端朝墙。
     静态几何、一次性烘焙，不参与逐帧重建。 */
  Bake.prototype.addSpill = function(x, z, w, len, color, y){
    this.add(GEO.plane, color === undefined ? 0xff5f7a : color, 'spill',
      x, y === undefined ? 0.019 : y, z + len / 2, -PI / 2, 0, 0, w, len, 1);
  };

  // 合批后一个材质可能覆盖整座老城。短射线先查局部包围盒，再让 Three.js
  // 对候选三角形作原有的精确求交，保留正反面、UV、距离及命中顺序。
  // 静态批次的破坏只会把完整零件退化成一点，恢复时也只写回原位。
  const rayInverse = new THREE.Matrix4(), rayEnd = new THREE.Vector3();
  const rayBounds = new THREE.Box3();
  function indexStaticRaycast(mesh){
    const geo = mesh.geometry, indices = geo.index.array, xyz = geo.attributes.position.array;
    const step = 48 * 3;
    if (indices.length < step * 16) return;
    const boxes = new Float32Array(Math.ceil(indices.length / step) * 6);
    for (let i = 0, k = 0; i < indices.length; i += step, k += 6){
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      const end = Math.min(i + step, indices.length);
      for (let j = i; j < end; j++){
        const v = indices[j] * 3, x = xyz[v], y = xyz[v+1], z = xyz[v+2];
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z);
        x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
      }
      boxes[k] = x0; boxes[k+1] = y0; boxes[k+2] = z0;
      boxes[k+3] = x1; boxes[k+4] = y1; boxes[k+5] = z1;
    }
    const cast = mesh.raycast;
    mesh.raycast = function(caster, hits){
      const range = geo.drawRange;
      if (!Number.isFinite(caster.far) || range.start !== 0 || range.count !== Infinity){
        return cast.call(this, caster, hits);
      }
      rayInverse.copy(this.matrixWorld).invert();
      rayBounds.makeEmpty();
      rayBounds.expandByPoint(rayEnd.copy(caster.ray.origin).applyMatrix4(rayInverse));
      rayBounds.expandByPoint(caster.ray.at(caster.far, rayEnd).applyMatrix4(rayInverse));
      rayBounds.expandByScalar(1e-5);
      const {min, max} = rayBounds;
      let start = -1;
      try {
        for (let k = 0, i = 0; k < boxes.length; k += 6, i += step){
          if (boxes[k] <= max.x && boxes[k+3] >= min.x && boxes[k+1] <= max.y &&
              boxes[k+4] >= min.y && boxes[k+2] <= max.z && boxes[k+5] >= min.z){
            if (start < 0) start = i;
          } else if (start >= 0){
            geo.setDrawRange(start, i - start);
            cast.call(this, caster, hits);
            start = -1;
          }
        }
        if (start >= 0){
          geo.setDrawRange(start, indices.length - start);
          cast.call(this, caster, hits);
        }
      } finally {
        geo.setDrawRange(0, Infinity);
      }
    };
  }

  Bake.prototype.finish = function(name){
    const group = new THREE.Group();
    group.name = name || 'props';
    group.userData.meshes = {};
    group.userData.ranges = this.ranges;
    group.userData.hiddenRanges = new Map();
    group.userData.bake = this;
    for (const k in FIN){
      const b = this.b[k];
      if (!b.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.setIndex(b.indices);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, FIN[k].mat);
      if (this.ranges.size > 1) indexStaticRaycast(mesh);
      // 运行期的开关、烧焦与修复直接访问 BufferAttribute，释放烘焙时的 JS 大数组。
      delete this.b[k];
      mesh.name = group.name + ':' + k;
      mesh.castShadow = !!FIN[k].shadow;
      mesh.receiveShadow = !!FIN[k].receive;
      if (k === 'pool'){ mesh.renderOrder = 2; }
      if (k === 'spill'){ mesh.renderOrder = 2; }
      if (k === 'shadow'){ mesh.renderOrder = 1; }
      if (k === 'glass'){ mesh.renderOrder = 3; }
      mesh.matrixAutoUpdate = false;
      if((name==='street'||name==='facade'||name==='furn0'||name==='furn1')&&typeof VISIBILITY3!=='undefined')
        VISIBILITY3.register(mesh,this.ranges,k);
      group.userData.meshes[k] = mesh;
      group.add(mesh);
    }
    if (this.glow.length){
      const n = this.glow.length;
      const pos = new Float32Array(n * 3);
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++){
        const g = this.glow[i];
        pos[i * 3] = g.x; pos[i * 3 + 1] = g.y; pos[i * 3 + 2] = g.z;
        _c.setHex(g.c).convertSRGBToLinear();
        col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const mat = new THREE.PointsMaterial({
        map: glowTexture(), size: 3.4, vertexColors: true,
        transparent: true, opacity: .84, blending: THREE.AdditiveBlending,
        depthWrite: false, sizeAttenuation: true, toneMapped: false
      });
      const pts = new THREE.Points(geo, mat);
      pts.name = group.name + ':glow';
      pts.renderOrder = 4;
      group.add(pts);
      this.glowMat = mat;
    }
    return group;
  };

  /* =========================================================
     Kit —— 单个道具的拼装助手（坐标以道具中心为原点）
     ========================================================= */
  function Kit(bake, w, h, o){
    o = o || {};
    const nw = Number(w), nh = Number(h);
    this.b = bake;
    this.w = nw > 0 ? nw : 1;
    this.h = nh > 0 ? nh : 1;
    this.o = o;
    this.seed = (((o.x | 0) * 131 + (o.y | 0) * 977 + 17) >>> 0) || 1;
    this.rand = rng3(this.seed);
    this.alongX = this.w >= this.h;
    this.L = Math.max(this.w, this.h);
    this.S = Math.min(this.w, this.h);
  }
  Kit.prototype.r = function(){ return this.rand(); };
  Kit.prototype.box = function(bw, bh, bd, c, x, y, z, op){
    op = op || {};
    this.b.add(GEO.box, c, op.fin || 'rough', x || 0, y || 0, z || 0,
      op.rx || 0, op.ry || 0, op.rz || 0, bw, bh, bd, op.soft);
  };
  Kit.prototype.cyl = function(rad, h, c, x, y, z, op){
    op = op || {};
    const body=op.seg>=20 ? GEO.cyl24 : op.seg>=12 ? GEO.cyl16 : op.seg===6 ? GEO.cyl6 : GEO.cyl;
    this.b.add(op.taper ? GEO.cone : body,
      c, op.fin || 'rough', x || 0, y || 0, z || 0,
      op.rx || 0, op.ry || 0, op.rz || 0, rad, h, rad);
  };
  Kit.prototype.ico = function(rad, c, x, y, z, op){
    op = op || {};
    this.b.add(op.low ? GEO.ico0 : GEO.ico1, c, op.fin || 'rough',
      x || 0, y || 0, z || 0, op.rx || 0, op.ry || 0, op.rz || 0,
      rad * (op.sx || 1), rad * (op.sy || 1), rad * (op.sz || 1));
  };
  Kit.prototype.lbox = function(len, thick, bh, c, t, off, y, op){
    /* 沿道具长边摆放：alongX 时长度在 X 轴，否则在 Z 轴 */
    if (this.alongX) this.box(len, bh, thick, c, t, y, off, op);
    else this.box(thick, bh, len, c, off, y, t, op);
  };
  // 坐标以道具中心为原点，支持凹面器皿、弯管和自定义截面。
  Kit.prototype.form = function(geo,color,x=0,y=0,z=0,fin='rough',ry=0){
    this.b.add(geo,color,fin,x,y,z,0,ry,0,1,1,1);
  };
  Kit.prototype.glow = function(x, y, z, color, size){
    if (this.b.solid) return;                 // 动态模板不要辉光点
    this.b.addGlow(this.b.ox + x, this.b.oy + y, this.b.oz + z, color, size);
  };
  Kit.prototype.pool = function(x, z, r, color){
    if (this.b.solid) return;                 // 动态模板不要地面光池
    this.b.addPool(x, 0.026, z, r, color);
  };
  /* 招牌在地面的溢色：贴在招牌正下方，沿 +Z 铺 len 长 */
  Kit.prototype.spill = function(x, z, w, len, color){
    if (this.b.solid) return;
    this.b.addSpill(x, z, w, len, color);
  };
  Kit.prototype.shadow = function(w, d, x, z){
    if (this.b.solid) return;                 // 动态模板不要烘焙软阴影
    this.b.addShadow(x || 0, 0.020, z || 0, w || (this.w - 0.12), d || (this.h - 0.12));
  };
  /* 门缝：一条内凹的暗线，把门从整块柜面里读出来（不发光） */
  Kit.prototype.seam = function(bw, bh, bd, x, y, z, op){
    this.box(bw, bh, bd, (op && op.c) || C.seam, x, y, z,
      Object.assign({ fin: 'rough' }, op));
  };
  /* 把手高光：极暗的暖色细线，只在可交互的门/盖上出现 */
  Kit.prototype.glint = function(bw, bh, bd, x, y, z, op){
    this.box(bw, bh, bd, (op && op.c) || C.hintWarm, x, y, z,
      Object.assign({ fin: 'emit' }, op));
  };
  Kit.prototype.legs = function(bw, bd, h, rad, c, inset, fin){
    inset = inset === undefined ? 0.08 : inset;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      this.cyl(rad, h, c, sx * (bw / 2 - inset), h / 2, sz * (bd / 2 - inset),
        { seg: 6, fin: fin || 'metal' });
    }
  };

  /* =========================================================
     可动盖 / 门
     ---------------------------------------------------------
     为什么单独做：盖子在翻垃圾桶时要绕铰链转，不能和桶身一起
     烘焙。每个盖只占 1 个 mesh（同材质通道合并），关着时看起来
     和原来的静态盖子一模一样。
     街道上有几十个垃圾桶，所以用 WeakMap 按 MAP 里的 obj 查表；
     obj 被重建后旧表项自己回收，不会越积越多。
     ========================================================= */
  const ANIM = new WeakMap();

  function makeHinge(build, x, y, z, sign){
    const b = new Bake();
    b.origin(0, 0, 0);
    build(b);
    const g = b.finish('lid');
    g.position.set(x, y, z);
    g.userData.sign = sign;
    return g;
  }

  function lidAnim(obj, g, angle){
    let k = 0;
    const a = {
      kind: 'lid',
      set(v){
        k = clamp3(v, 0, 1);
        g.rotation.x = g.userData.sign * angle * k;
      },
      state(){ return k; }
    };
    a.set(0);
    ANIM.set(obj, a);
    return a;
  }

  /* =========================================================
     街道道具
     ========================================================= */
  const STREET = {};

  // 树冠内部保留闭合体，外圈用带折脊的叶簇打散剪影。三种模板供行道树、绿篱和花箱共用。
  // 直接输出三角形列表，既能烘焙进街区，也能被老城的实例树复用。
  const foliageClusters=[];
  function leafyCrown(variant=0){
    if(foliageClusters[variant])return foliageClusters[variant];
    const core=FORM3.crown(variant%3).attributes;
    const pos=[],normal=[],color=[];
    const vertex=(x,y,z,nx,ny,nz,k)=>{
      pos.push(x,y,z);normal.push(nx,ny,nz);color.push(k*.96,k,k*.94);
    };
    for(let i=0;i<core.position.count;i++){
      const v=i*3,p=core.position.array,n=core.normal.array;
      vertex(.96*p[v],.96*p[v+1],.96*p[v+2],n[v],n[v+1],n[v+2],.80+.22*p[v+1]);
    }
    const v=new THREE.Vector3(),u=new THREE.Vector3(),rn=new THREE.Vector3();
    function puffFacet(a,b,c,k){
      v.subVectors(b,a).cross(u.subVectors(c,a)).normalize();
      for(const pt of [a,b,c]){
        rn.set(pt.x*.92,pt.y*1.08+.16,pt.z*.92).normalize().lerp(v,.18).normalize();
        vertex(pt.x,pt.y,pt.z,rn.x,rn.y,rn.z,k*(.92+.12*pt.y));
      }
    }
    const n=variant===2?0:4;
    for(let i=0;i<n;i++){
      const a=i*2.39996+variant*1.73,c=Math.cos(a),s=Math.sin(a);
      const tilt=(i+.5)/n*1.55-.62,ca=Math.cos(tilt),sa=Math.sin(tilt);
      const at=(r,w,h)=>new THREE.Vector3((r*ca-h*sa)*c-s*w,r*sa+h*ca,(r*ca-h*sa)*s+c*w);
      const base=at(.56,0,.02),l=at(.88,-.24,.09),r=at(.86,.24,.07);
      const tip=at(.99+hash3(i,variant+9)*.05,.04,-.03);
      const light=.88+.13*hash3(i,variant+2);
      puffFacet(base,tip,l,light);
      puffFacet(base,r,tip,light*.96);
      puffFacet(l,tip,r,light*.90);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    return foliageClusters[variant]=geo;
  }

  STREET.tree = function(K){
    K.shadow(1.25, 1.25);
    const h = 5.0 + K.r() * 2.0;
    const base = 0.15 + K.r() * 0.04;
    /* 根盘 + 树干 */
    K.cyl(base * 1.7, 0.16, C.woodD, 0, 0.08, 0, { seg: 6 });
    K.cyl(base * 1.15, h * 0.54, C.woodD, 0, h * 0.27, 0, { seg: 6 });
    /* 三根斜枝 */
    for (let i = 0; i < 3; i++){
      const a = (i / 3) * PI * 2 + K.r() * .5;
      K.cyl(base * 0.45, h * 0.26, C.woodD,
        Math.cos(a) * 0.28, h * 0.52, Math.sin(a) * 0.28,
        { seg: 5, rx: Math.sin(a) * 0.55, rz: -Math.cos(a) * 0.55 });
    }
    /* 树冠：几团错开的低多边形球，5~7 格高 */
    const cols = [C.greenD, C.green, C.greenL, C.leaf, C.green];
    const top = h * 0.80;
    for (let i = 0; i < 5; i++){
      const a = (i / 5) * PI * 2 + K.r() * 0.7;
      const rad = i === 0 ? 0 : 0.5 + K.r() * 0.45;
      const rr = 0.82 + K.r() * 0.52;
      K.ico(rr, cols[i % cols.length],
        Math.cos(a) * rad, top + (K.r() - 0.42) * 0.85, Math.sin(a) * rad,
        { sx: 1.08, sy: 0.88, sz: 1.08, low: i === 4 });
    }
    K.ico(1.12, C.green, 0, top + 0.55, 0, { sy: 0.86, low: true });
  };

  STREET.hedge = function(K){
    K.shadow(K.w - 0.12, K.h - 0.12);
    const w = K.w - 0.06, d = K.h - 0.06;
    /* 低矮的绿篱底座 + 一团团相互重叠的叶球，远看不是一只绿色方箱 */
    K.box(w, 0.34, d, C.greenD, 0, 0.17, 0);
    const n = Math.max(4, Math.round(K.L / 0.26));
    const cols = [C.green, C.greenL, C.leaf, C.greenD];
    for (let i = 0; i < n; i++){
      const t = -K.L / 2 + (i + 0.5) * (K.L / n);
      for (const s of [-1, 1]){
        const r = 0.27 + K.r() * 0.14;
        const off=s*(K.S-.064)*.237;
        const y = 0.46 + K.r() * 0.18;
        K.b.add(leafyCrown(i%2?2:1),cols[(i+(s>0?1:0))%cols.length],'rough',
          K.alongX?t:off,y,K.alongX?off:t,0,t,0,r,r*.85,r);
      }
    }
    /* 顶部一排更亮的叶尖 */
    for (let i = 0; i < Math.max(3, n - 1); i++){
      const t = -K.L / 2 + (i + .5) * K.L / Math.max(3, n - 1);
      K.ico(0.18, i % 2 ? C.greenL : C.leaf,
        K.alongX ? t : (K.r() - .5) * d * .2, 0.80 + K.r() * .10,
        K.alongX ? (K.r() - .5) * d * .2 : t, { sy: .75, low: true });
    }
  };

  STREET.planter=function(K){
    const w=Math.min(K.w-.128,2.18),d=Math.min(K.h-.128,2.18);
    K.shadow(w*1.24,d*1.24);
    K.box(w-.116,.075,d-.116,C.concreteD,0,.0375,0);
    K.box(w,.395,d,C.concreteL,0,.267,0);
    K.box(w-.116,.033,d-.116,C.dirt,0,.481,0);
    for(const s of [-1,1]){
      K.box(w+.016,.076,.078,0xb6afa5,0,.49,s*(d/2-.031));
      K.box(.078,.076,d-.139,0xb6afa5,s*(w/2-.031),.49,0);
    }
    const n=Math.max(3,Math.round((w*d)/.208));
    for(let i=0;i<n;i++){
      const x=(K.r()-.5)*(w-.364),z=(K.r()-.5)*(d-.354),r=.153+K.r()*.112;
      K.b.add(leafyCrown(i%3),i%2?C.greenL:C.leaf,'rough',x,.55+r*.18,z,.15,i*.47,0,r,r*.92,r);
      if(i%2===1)for(let j=0;j<4;j++){
        const a=j*2.4;
        K.ico(.044,j%2?0xc88362:0xd4ae64,x+.08*Math.cos(a),.55+r*.955,z+.08*Math.sin(a),{sy:.66,low:true});
      }
    }
  };

  STREET.bench = function(K){
    K.shadow(K.w - 0.10, K.h - 0.10);
    const L=Math.min(K.L-.14,2.16),D=.49;
    /* 铸铁椅腿 */
    for (const t of [-L * 0.36, L * 0.36]){
      K.lbox(.051,.051,.416,C.metalD,t,.148,.208,{fin:'metal'});
      K.lbox(.051,.051,.416,C.metalD,t,-.148,.208,{fin:'metal'});
      K.lbox(.097,.412,.024,C.metalD,t,0,.012,{fin:'metal'});
      K.lbox(.057,.488,.044,C.metalD,t,0,.412,{fin:'metal'});
    }
    /* 座板三条 */
    for (let i = 0; i < 3; i++){
      K.lbox(L, D / 3 - 0.035, 0.06, i === 1 ? C.woodL : C.wood,
        0, -D / 2 + D / 6 + i * (D / 3), 0.46);
    }
    /* 靠背两条 */
    for (let i = 0; i < 2; i++){
      K.lbox(L, 0.06, 0.13, i ? C.wood : C.woodL, 0, -D / 2 + 0.03, 0.62 + i * 0.18);
    }
    /* 椅背立柱 */
    for (const t of [-L * 0.36, L * 0.36]){
      K.lbox(0.07, 0.07, 0.42, C.metalD, t, -D / 2 + 0.05, 0.70);
    }
  };

  STREET.fence = function(K){
    const L = K.L - 0.06, H = 1.12;
    /* 立柱 */
    const n = Math.max(2, Math.round(L / 0.52));
    for (let i = 0; i < n; i++){
      const t = -L / 2 + (i + .5) * L / n;
      K.lbox(0.10, 0.10, H, C.woodD, t, 0, H / 2);
      K.lbox(0.13, 0.13, 0.06, C.wood, t, 0, H + 0.03);
    }
    /* 两根横杆 + 竖板条 */
    K.lbox(L, 0.06, 0.10, C.wood, 0, 0, H * 0.78);
    K.lbox(L, 0.06, 0.10, C.wood, 0, 0, H * 0.30);
    const sn = Math.max(3, Math.round(L / 0.20));
    for (let i = 0; i < sn; i++){
      const t = -L / 2 + (i + .5) * L / sn;
      K.lbox(0.11, 0.045, H - 0.10, i % 3 ? C.wood : C.woodL, t, 0, H / 2 - 0.02);
    }
    /* 门页铰链 */
    K.lbox(0.05, 0.05, 0.16, C.metalD, -L / 2 + .12, 0, H * 0.55, { fin: 'metal' });
  };

  STREET.trash = function(K){
    K.shadow(0.55, 0.55);
    K.cyl(0.26, 0.68, C.metal, 0, 0.34, 0, { seg: 10 });
    K.cyl(0.28, 0.05, C.metalL, 0, 0.70, 0, { seg: 10 });
    K.cyl(0.27, 0.05, C.metalD, 0, 0.05, 0, { seg: 10 });
    for(const side of [-1,1]){
      K.box(.13,.12,.018,C.cream,0,.41,side*.255);
      K.box(.09,.025,.02,C.green,0,.41,side*.257);
      K.box(.05,.10,.14,C.metalD,side*.265,.56,0);
    }
    /* 盖缝：桶口下沿一圈暗缝，让人一眼看出“上面那块是能掀的盖子” */
    K.cyl(0.284, 0.016, C.seam, 0, 0.668, 0, { seg: 10 });
    /* 桶口露出来的垃圾袋：盖子掀开后能看见 */
    K.ico(0.20, C.black, 0.03, 0.72, 0.02, { sy: .40, low: true });
    K.box(0.10, 0.05, 0.14, C.cream, -0.10, 0.74, 0.06, { ry: 0.4 });
    /* 静态版本（预览 / 单件模型）保留盖子，构图完整 */
    if (K.o._hinged) return;
    K.cyl(0.30, 0.06, C.metalD, 0, 0.76, 0, { seg: 10 });
    /* 盖子前缘的一道暗暖色细线：只有盖子有，桶身没有 */
    K.glint(0.16, 0.012, 0.006, 0, 0.775, 0.303);
  };

  STREET.lamp = function(K){
    const H = 4.2;
    K.cyl(0.17, 0.22, C.metalD, 0, 0.11, 0, { seg: 8 });
    K.cyl(0.062, H - 0.26, C.metalD, 0, 0.24 + (H - 0.26) / 2, 0, { seg: 8 });
    /* 灯臂 + 灯头 */
    K.box(0.46, 0.06, 0.06, C.metalD, 0.23, H - 0.08, 0);
    K.box(0.20, 0.16, 0.24, C.metalD, 0.44, H - 0.18, 0);
    if (K.o._flicker){
      /* 选中的 2~3 盏：灯泡、辉光、地面光池交给独立的闪烁层，
         烘焙里只留一个暗灯罩，闪烁幅度才看得出来 */
      K.ico(0.15, C.metalD, 0.44, H - 0.30, 0, { fin: 'gloss', sy: 1.1 });
    } else {
      K.ico(0.15, C.warm, 0.44, H - 0.30, 0, { fin: 'emit', sy: 1.1 });
      K.glow(0.44, H - 0.30, 0, C.warm, 3.0);
      K.pool(0.30, 0, 3.6, 0xffa850);
    }
    K.box(0.30, 0.04, 0.30, C.metalD, 0.44, H - 0.10, 0);
  };

  STREET.bin = function(K){
    K.shadow(0.55, 0.55);
    const r = Math.min(K.w, K.h) * 0.26;
    K.cyl(r, 0.54, C.metalD, 0, 0.27, 0, { seg: 10 });
    K.cyl(r + 0.02, 0.04, C.metal, 0, 0.55, 0, { seg: 10 });
    /* 盖缝：沿桶口一圈暗线，盖子是单独的动件 */
    K.cyl(r + 0.026, 0.014, C.seam, 0, 0.522, 0, { seg: 10 });
    /* 桶里的袋子：盖子掀开时才看得到 */
    K.ico(0.14, C.black, 0, 0.52, 0, { sy: .40, low: true });
    if (K.o._hinged) return;
    K.cyl(r + 0.02, 0.05, C.metal, 0, 0.58, 0, { seg: 10 });
    K.box(r * 1.4, 0.05, 0.06, C.metal, 0, 0.58, 0);
    K.glint(r * 0.9, 0.012, 0.006, 0, 0.583, r + 0.015);
  };

  /* 可动盖的尺寸与铰链位置：铰链都在 -Z 边，绕 X 轴翻开 */
  const LID = {
    trash: function(){ return { r: 0.30, y: 0.72, angle: 110 * PI / 180 }; },
    bin: function(w, h){
      const r = Math.min(w, h) * 0.26 + 0.02;
      return { r: r, y: 0.58, angle: 110 * PI / 180 };
    }
  };

  function buildStreetLid(group, o){
    const w = Number(o.w) > 0 ? Number(o.w) : 1;
    const h = Number(o.h) > 0 ? Number(o.h) : 1;
    const def = LID[o.kind](w, h);
    const r = def.r;
    const g = makeHinge(function(b){
      /* 局部坐标：铰链在 (0,0,0)，盖面往 +Z 展开 */
      if (o.kind === 'trash'){
        b.add(GEO.cyl, C.metalD, 'metal', 0, 0, r, 0, 0, 0, r, 0.06, r);
        b.add(GEO.cyl, C.metalL, 'metal', 0, 0.04, r, 0, 0, 0, r - 0.02, 0.04, r - 0.02);
      } else {
        b.add(GEO.cyl, C.metal, 'metal', 0, 0, r, 0, 0, 0, r, 0.05, r);
        b.add(GEO.box, C.metal, 'metal', 0, 0.05, r, 0, 0, 0, r * 1.2, 0.05, 0.06);
      }
      b.add(GEO.box, C.metalD, 'metal', 0, 0.10, r + r * 0.55, 0, 0, 0, 0.10, 0.05, 0.10);
      /* 手抠位的一道暗暖线：把“这是个能掀的盖子”读出来 */
      b.add(GEO.box, C.hintWarm, 'emit', 0, 0.104, r * 2.05 + 0.004, 0, 0, 0, 0.086, 0.012, 0.006);
    }, (Number(o.x) || 0) + w / 2, def.y, (Number(o.y) || 0) + h / 2 - r, -1);
    group.add(g);
    LIDS.set(o, g);
    lidAnim(o, g, def.angle);
  }

  STREET.hydrant = function(K){
    K.shadow(0.45, 0.45);
    K.cyl(0.20, 0.10, C.red, 0, 0.05, 0, { seg: 8 });
    K.cyl(0.13, 0.46, C.red, 0, 0.30, 0, { seg: 8 });
    K.ico(0.135, C.red, 0, 0.56, 0, { sy: .8 });
    K.cyl(0.055, 0.10, C.metalD, 0, 0.63, 0, { seg: 6 });
    K.cyl(0.07, 0.09, C.metalL, 0.16, 0.35, 0, { seg: 6, rz: PI / 2 });
    K.cyl(0.07, 0.09, C.metalL, -0.16, 0.35, 0, { seg: 6, rz: PI / 2 });
    K.box(0.10, 0.05, 0.06, C.metalL, 0, 0.24, 0.12);
  };

  STREET.rock = function(K){
    K.shadow(0.7, 0.7);
    const b=K.b,o=b._cur||b.collider;
    K.b.add(FORM3.crown(1),C.concrete,'rough',0,.176,0,0,.27,0,.417,.238,.352);
    window.CONTACT3?.record(o,b.ox,b.oz,.722,0,.01,.399,0,true);
    window.CONTACT3?.record(o,b.ox+.201,b.oz-.163,.39,0,.026,.29,0,true);
    K.ico(0.22, C.concreteD, 0.22, 0.16, -0.15, { sy: .6, low: true });
    K.ico(0.14, C.concreteL, -0.20, 0.13, 0.14, { sy: .55, low: true });
  };

  STREET.pond = function(K){
    const w = K.w - 0.20, d = K.h - 0.20;
    /* 石沿 */
    K.box(w, 0.14, 0.14, C.concreteD, 0, 0.07, -d / 2);
    K.box(w, 0.14, 0.14, C.concreteD, 0, 0.07, d / 2);
    K.box(0.14, 0.14, d, C.concreteD, -w / 2, 0.07, 0);
    K.box(0.14, 0.14, d, C.concreteD, w / 2, 0.07, 0);
    K.box(w - 0.24, 0.05, d - 0.24, C.water, 0, 0.05, 0);
    K.box(w - 0.50, 0.02, d - 0.50, C.waterL, 0, 0.075, 0);
    /* 睡莲 */
    for (let i = 0; i < 3; i++){
      K.cyl(0.16, 0.015, C.green, (K.r() - .5) * (w - .7), 0.085, (K.r() - .5) * (d - .7), { seg: 8 });
    }
  };

  STREET.fountain = function(K){
    const R = Math.min(K.w, K.h) / 2 - 0.08;
    K.cyl(R, 0.38, C.concreteL, 0, 0.19, 0, { seg: 12 });
    K.cyl(R - 0.16, 0.06, C.concrete, 0, 0.41, 0, { seg: 12 });
    K.cyl(R - 0.24, 0.05, C.waterL, 0, 0.43, 0, { seg: 12 });
    K.cyl(0.18, 0.72, C.concreteL, 0, 0.75, 0, { seg: 8 });
    K.cyl(0.52, 0.10, C.concreteL, 0, 1.14, 0, { seg: 12 });
    K.cyl(0.42, 0.05, C.waterL, 0, 1.20, 0, { seg: 12 });
    K.cyl(0.09, 0.30, C.waterL, 0, 1.36, 0, { seg: 6, fin: 'gloss' });
    K.ico(0.06, C.waterL, 0, 1.52, 0, { fin: 'gloss' });
    K.pool(0, 0, R + 0.3, 0x2f5a68);
    /* 四角的小水柱 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.cyl(0.03, 0.24, C.waterL, sx * (R - .3), 0.55, sz * (R - .3), { seg: 5, fin: 'gloss' });
    }
  };

  STREET.parkingline = function(K){
    for(const s of [-1,1]){
      K.box(.069,.005,K.h-.09,C.white,s*(K.w/2-.045),.006,0);
      for(const edge of [-1,1])
        K.box(.343,.005,.068,C.white,s*(K.w/2-.25),.006,edge*(K.h/2-.078));
    }
  };

  const parkedTemplates=new Map();
  STREET.parkedcar = STREET.parkedcar2 = function(K){
    const L=Math.min(4.39,K.L-(K.L>=4 ? .35:.105)),W=Math.min(1.82,K.S-.105,L/2.26);
    const yaw=K.alongX?PI/2:0,key=L+'|'+W;
    let car=parkedTemplates.get(key);
    if(!car){car=A3.carGeometry('sedan',L,W);parkedTemplates.set(key,car);}
    const palette=[0x8a8a90,0x4f6274,0x7a6a58,0x5a6a58,0x7a4a44,0x3f4652];
    const paint=K.o.color||palette[Math.floor(K.r()*palette.length)];
    K.form(car.paint,paint,0,0,0,'metal',yaw);
    K.form(car.trim,0xffffff,0,0,0,'gloss',yaw);
    K.form(car.lights,0x9b9291,0,0,0,'gloss',yaw);
    K.shadow(K.alongX?L*1.1:W*1.22,K.alongX?W*1.22:L*1.1);
    const b=K.b,owner=b._cur||b.collider;
    if(K.o)K.o._carPose={x:b.ox,y:0,z:b.oz,yaw,wid:W,len:L,color:paint,kind:'sedan'};
    const underY=Math.min(.34,Math.max(.28,.22*W));
    window.CONTACT3?.record(owner,b.ox,b.oz,W,L,underY,.495*W,yaw);
    window.CONTACT3?.record(owner,b.ox,b.oz,.863*W,L*.56,.495*W,car.roof,yaw);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const u=sx*.435*W,v=sz*.308*L;
      window.CONTACT3?.record(owner,b.ox+(K.alongX?v:u),b.oz+(K.alongX?-u:v),.125*W,.34*W,0,.341*W,yaw);
    }
  };

  STREET.container = function(K){
    K.shadow(K.w - 0.12, K.h - 0.12);
    const L = K.L - 0.12, D = K.S - 0.12, H = 2.35;
    K.lbox(L, D, H, C.rust, 0, 0, H / 2);
    /* 顶部颜色略亮 */
    K.lbox(L + 0.02, D + 0.02, 0.08, C.rustD, 0, 0, H + 0.02);
    /* 波纹钢板：两侧竖肋 */
    const n = Math.max(4, Math.round(L / 0.36));
    for (let i = 0; i < n; i++){
      const t = -L / 2 + (i + 0.5) * (L / n);
      K.lbox(0.06, 0.045, H - 0.16, C.rustD, t, D / 2 - 0.02, H / 2);
      K.lbox(0.06, 0.045, H - 0.16, C.rustD, t, -D / 2 + 0.02, H / 2);
    }
    /* 端门：竖缝 + 门闩 */
    const endT = L / 2 - 0.02;
    K.lbox(0.03, D - 0.10, H - 0.16, C.rustD, endT, 0, H / 2);
    for (const sz of [-1, 1]){
      K.lbox(0.05, 0.05, 0.55, C.metalD, endT - 0.04, sz * D * 0.22, H * 0.55);
    }
    K.lbox(0.22, D - 0.2, 0.02, C.metalD, 0, 0, H + 0.075);
  };

  STREET.crate = function(K){
    K.shadow(K.w - 0.10, K.h - 0.10);
    const w = K.w - 0.10, d = K.h - 0.10, h = 0.68;
    K.box(w, h, d, C.wood, 0, h / 2, 0);
    /* 四个角柱 + 顶底包边 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.box(0.07, h + 0.02, 0.07, C.woodD, sx * (w / 2 - .04), h / 2, sz * (d / 2 - .04));
    }
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, 0.10, d / 2 - .02);
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, h - 0.07, d / 2 - .02);
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, 0.10, -d / 2 + .02);
    K.box(w + 0.02, 0.06, 0.05, C.woodD, 0, h - 0.07, -d / 2 + .02);
    /* 板缝：四面各三道，把整块木头拆成木板（暗线，不发光） */
    for (let i = 1; i < 4; i++){
      const y = i * h / 4;
      K.box(w - 0.06, 0.011, 0.006, C.woodD, 0, y, d / 2 + 0.001);
      K.box(w - 0.06, 0.011, 0.006, C.woodD, 0, y, -d / 2 - 0.001);
      K.box(0.006, 0.011, d - 0.06, C.woodD, w / 2 + 0.001, y, 0);
      K.box(0.006, 0.011, d - 0.06, C.woodD, -w / 2 - 0.001, y, 0);
    }
    /* 钉子：角柱上下各一颗，金属面接一点光 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0.13, h - 0.10]){
      K.box(0.030, 0.030, 0.014, C.metalD, sx * (w / 2 - .04), y, sz * (d / 2 + 0.002), { fin: 'metal' });
      K.box(0.014, 0.030, 0.030, C.metalD, sx * (w / 2 + 0.002), y, sz * (d / 2 - .04), { fin: 'metal' });
    }
    /* 正面斜撑 */
    if (w > 0.5){
      K.box(w * 0.86, 0.05, 0.03, C.woodD, 0, h / 2, d / 2 + .015, { rz: 0.42 });
      K.box(w * 0.86, 0.05, 0.03, C.woodD, 0, h / 2, -d / 2 - .015, { rz: -0.42 });
    }
    /* 缝里露出一点稻草 */
    K.ico(0.10, C.cream, 0.02, h + 0.005, 0, { sy: .18, low: true });
  };

  STREET.barrel = function(K){
    K.shadow(Math.min(K.w, K.h) * 0.62, Math.min(K.w, K.h) * 0.62);
    const r = Math.min(K.w, K.h) * 0.30;
    K.cyl(r, 0.88, C.rust, 0, 0.44, 0, { seg: 10 });
    K.cyl(r * 0.94, 0.05, C.rustD, 0, 0.87, 0, { seg: 10 });
    for (const y of [0.16, 0.52, 0.78]){
      K.cyl(r + 0.012, 0.045, C.rustD, 0, y, 0, { seg: 10, fin: 'metal' });
    }
    K.cyl(r * 0.55, 0.02, C.black, 0, 0.90, 0, { seg: 10 });
  };

  STREET.bricks = function(K){
    const w = K.w - 0.12, d = K.h - 0.12;
    const rows = 4, cols = Math.max(2, Math.round(w / 0.24));
    for (let r0 = 0; r0 < rows; r0++){
      const y = 0.06 + r0 * 0.14;
      const off = (r0 % 2) * 0.08;
      for (let i = 0; i < cols; i++){
        const x = -w / 2 + 0.10 + i * (w - 0.18) / Math.max(1, cols - 1) + off * 0.4;
        K.box(0.22, 0.12, d - 0.06, r0 % 2 ? C.brick : C.brickD, x, y, 0);
      }
    }
  };

  STREET.sand = function(K){
    const R = Math.min(K.w, K.h) * 0.46;
    K.ico(R, C.sand, 0, 0.10, 0, { sx: K.w / (R * 2) * 0.92, sy: 0.30, sz: K.h / (R * 2) * 0.92, low: true });
    K.ico(R * 0.55, C.concreteL, -K.w * 0.20, 0.16, K.h * 0.12, { sy: .35, low: true });
    /* 小铲子 */
    K.box(0.05, 0.02, 0.34, C.metalL, K.w * 0.22, 0.18, -K.h * 0.10, { ry: 0.6 });
  };

  STREET.junk = function(K){
    K.shadow(K.w - 0.16, K.h - 0.16);
    const n = 4;
    for (let i = 0; i < n; i++){
      const s = 0.18 + K.r() * 0.22;
      K.box(s * 1.6, s, s * 1.2, i % 2 ? C.wood : C.cardboard,
        (K.r() - .5) * (K.w - s * 2), s / 2 + (i > 1 ? 0.18 : 0), (K.r() - .5) * (K.h - s * 2),
        { ry: K.r() * 1.2, rz: (K.r() - .5) * .3 });
    }
    K.ico(0.14, C.black, -K.w * .22, 0.12, K.h * .20, { sy: .5, low: true });
    K.box(0.12, 0.26, 0.12, C.metalD, K.w * .24, 0.13, -K.h * .18, { rz: .5 });
  };

  STREET.pitmark = function(K){
    const w = K.w - 0.16, d = K.h - 0.16;
    K.box(w, 0.05, d, C.black, 0, 0.02, 0);
    /* 四边警示条 */
    for (const sz of [-1, 1]){
      for (let i = 0; i < Math.max(2, Math.round(w / 0.7)); i++){
        const x = -w / 2 + (i + .5) * w / Math.max(2, Math.round(w / 0.7));
        K.box(w / Math.max(2, Math.round(w / 0.7)) - 0.06, 0.04, 0.10,
          i % 2 ? C.gold : C.metalD, x, 0.045, sz * (d / 2 - 0.05));
      }
    }
    for (const sx of [-1, 1]){
      for (let i = 0; i < Math.max(2, Math.round(d / 0.7)); i++){
        const z = -d / 2 + (i + .5) * d / Math.max(2, Math.round(d / 0.7));
        K.box(0.10, 0.04, d / Math.max(2, Math.round(d / 0.7)) - 0.06,
          i % 2 ? C.gold : C.metalD, sx * (w / 2 - 0.05), 0.045, z);
      }
    }
  };

  STREET.scaffold = function(K){
    const L = K.L - 0.16, D = 0.34, H = 3.15;
    for (const t of [-L / 2 + .06, 0, L / 2 - .06]){
      K.lbox(0.07, 0.07, H, C.metal, t, D / 2, H / 2);
      K.lbox(0.07, 0.07, H, C.metal, t, -D / 2, H / 2);
    }
    for (const y of [1.05, 2.05, 3.0]){
      K.lbox(L, 0.06, 0.06, C.metalD, 0, D / 2, y);
      K.lbox(L, 0.06, 0.06, C.metalD, 0, -D / 2, y);
      K.lbox(0.06, D, 0.06, C.metalD, -L / 2 + .06, 0, y);
      K.lbox(0.06, D, 0.06, C.metalD, L / 2 - .06, 0, y);
    }
    /* 木板平台：单独记一段区间，镜头钻到平台下时只藏平台，不藏脚手架 */
    const ovKey = { ov: 'scaffold', o: K.o };
    K.b.beginObj(ovKey);
    K.lbox(L - 0.20, D + 0.1, 0.07, C.board, 0, 0, 3.02);
    K.b.beginObj(K.o);
    if (K.o && K.o.kind === 'scaffold' && K.o.x !== undefined){
      registerOverhang(ovKey, K.b.ox, K.b.oz, 2.96, L / 2 + 0.2, 0.36);
    }
    /* 斜撑 */
    for (let i = 0; i < 2; i++){
      K.lbox(L * 0.5, 0.04, 0.04, C.metalD, -L * 0.25 + i * L * 0.5, -D / 2 + .02, 1.55,
        { rz: i ? -0.62 : 0.62 });
    }
  };

  STREET.crane = function(K){
    const mast = 8.6;
    /* 混凝土底座 */
    K.box(1.25, 0.42, 1.25, C.concreteD, 0, 0.21, 0);
    /* 格构塔身 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.box(0.07, mast, 0.07, C.gold, sx * 0.20, 0.42 + mast / 2, sz * 0.20);
    }
    for (let y = 1.2; y < mast; y += 1.15){
      K.box(0.48, 0.05, 0.05, C.gold, 0, y + 0.42, 0.20);
      K.box(0.48, 0.05, 0.05, C.gold, 0, y + 0.42, -0.20);
      K.box(0.05, 0.05, 0.48, C.gold, 0.20, y + 0.42, 0);
      K.box(0.05, 0.05, 0.48, C.gold, -0.20, y + 0.42, 0);
    }
    const topY = 0.42 + mast;
    /* 司机室 */
    K.box(0.65, 0.62, 0.55, C.gold, 0.35, topY - 0.30, 0);
    K.box(0.42, 0.34, 0.04, C.glass, 0.35, topY - 0.30, 0.28, { fin: 'glass' });
    /* 吊臂：主臂 + 配重臂 */
    K.box(6.4, 0.12, 0.14, C.gold, 2.4, topY + 0.06, 0);
    K.box(2.0, 0.12, 0.14, C.gold, -2.0, topY + 0.06, 0);
    K.box(0.55, 0.42, 0.55, C.concreteD, -2.75, topY - 0.12, 0);
    for (let x = -1.2; x < 5.2; x += 0.9){
      K.box(0.05, 0.34, 0.05, C.gold, x, topY + 0.22, 0.06);
    }
    /* 小车 + 吊索 + 吊钩 */
    K.box(0.30, 0.14, 0.24, C.metalD, 4.5, topY + 0.20, 0);
    K.box(0.025, 2.4, 0.025, C.metalD, 4.5, topY - 1.0, 0);
    K.box(0.24, 0.16, 0.16, C.metalD, 4.5, topY - 2.24, 0);
    /* 顶灯 */
    K.ico(0.10, C.red, 0, topY + 0.24, 0, { fin: 'emit' });
    K.glow(0, topY + 0.24, 0, 0xff5f5f, 1.4);
  };

  STREET.dumpster = function(K){
    K.shadow(K.w - 0.10, K.h - 0.10);
    const w = K.w - 0.12, d = K.h - 0.12, h = 1.18;
    K.box(w, h, d, C.greenD, 0, h / 2 + 0.08, 0);
    K.box(w + 0.01, 0.07, d + 0.01, C.green, 0, h + 0.10, 0);
    /* 斜盖 */
    K.box(w - 0.04, 0.06, d - 0.06, C.green, 0, h + 0.18, -0.05, { rx: -0.18 });
    /* 侧筋 + 轮子 */
    for (let i = 0; i < 4; i++){
      const x = -w / 2 + (i + .5) * w / 4;
      K.box(0.04, h - 0.2, 0.05, C.green, x, h / 2 + 0.08, d / 2 - 0.01);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.cyl(0.10, 0.07, C.black, sx * (w / 2 - 0.14), 0.08, sz * (d / 2 - 0.10), { seg: 8, rz: PI / 2 });
    }
    K.box(0.06, 0.30, 0.05, C.metalD, -w / 2 - 0.01, 0.78, 0);
  };

  STREET.building = function(K){
    const w = K.w - 0.16, d = K.h - 0.16;
    const H = 8.0 + K.r() * 6.0;
    const walls = [0x6a6258, 0x5a5a66, 0x6e5a4a, 0x515660, 0x625a4e];
    const wc = walls[(K.r() * walls.length) | 0];
    K.box(w, H, d, wc, 0, H / 2, 0);
    /* 底层砖裙 + 檐口 + 门前台阶（把楼牢牢压在地上） */
    K.box(w + 0.03, 1.05, d + 0.03, C.brick, 0, 0.52, 0);
    K.box(w + 0.22, 0.17, 0.42, C.concreteL, 0, 0.085, d / 2 + 0.16);
    K.box(w + 0.10, 0.09, 0.22, C.concreteD, 0, 0.045, d / 2 + 0.32);
    K.box(w + 0.16, 0.24, d + 0.16, C.concrete, 0, H + 0.10, 0);
    K.box(w + 0.10, 0.16, d + 0.10, C.concreteD, 0, H - 0.04, 0);
    /* 窗格：三面，暗窗 + 少量暖光 */
    let budget = 160;
    const cols = Math.max(2, Math.min(6, Math.round(w / 1.6)));
    const rows = Math.max(3, Math.min(9, Math.round(H / 1.4)));
    for (let floor = 0; floor < rows && budget > 0; floor++){
      const y = 1.55 + floor * (H - 2.2) / Math.max(1, rows - 1);
      for (let c0 = 0; c0 < cols && budget > 0; c0++){
        const x = -w / 2 + (c0 + 0.5) * w / cols;
        const lit = K.r() < 0.34;
        const cc = lit ? (K.r() < .3 ? C.windowHi : C.warm) : C.black;
        const fin = lit ? 'emit' : 'glass';
        K.box(w / cols * 0.50, 0.72, 0.05, C.metalD, x, y, d / 2 + 0.015);
        K.box(w / cols * 0.40, 0.60, 0.05, cc, x, y, d / 2 + 0.045, { fin });
        K.box(w / cols * 0.50, 0.72, 0.05, C.metalD, x, y, -d / 2 - 0.015);
        K.box(w / cols * 0.40, 0.60, 0.05, cc, x, y, -d / 2 - 0.045, { fin });
        budget -= 4;
      }
      const zs = Math.max(2, Math.min(5, Math.round(d / 1.6)));
      for (let c1 = 0; c1 < zs && budget > 0; c1++){
        const z = -d / 2 + (c1 + 0.5) * d / zs;
        const lit = K.r() < 0.26;
        K.box(0.05, 0.72, d / zs * 0.50, C.metalD, w / 2 + 0.015, y, z);
        K.box(0.05, 0.60, d / zs * 0.40, lit ? C.warm : C.black, w / 2 + 0.045, y, z,
          { fin: lit ? 'emit' : 'glass' });
        budget -= 2;
      }
    }
    /* 底层店门 + 雨棚 */
    const doorX = -w * 0.16;
    K.box(1.24, 1.98, 0.10, C.metalD, doorX, 0.99, d / 2 + 0.05, { fin: 'metal' });
    K.box(1.06, 1.80, 0.04, C.windowHi, doorX, 0.94, d / 2 + 0.11, { fin: 'emit' });
    K.box(0.05, 1.80, 0.06, C.metalD, doorX, 0.94, d / 2 + 0.13, { fin: 'metal' });
    K.box(0.22, 0.04, 0.06, C.metalD, doorX + 0.30, 0.98, d / 2 + 0.15, { fin: 'metal' });
    /* 隔壁橱窗：暖光 + 商品剪影 */
    const shopX = doorX + 1.72;
    K.box(1.78, 1.36, 0.10, C.metalD, shopX, 1.22, d / 2 + 0.04, { fin: 'metal' });
    K.box(1.62, 1.20, 0.04, C.windowHi, shopX, 1.22, d / 2 + 0.10, { fin: 'emit' });
    K.box(1.62, 0.05, 0.06, C.woodD, shopX, 0.60, d / 2 + 0.13);
    K.box(0.05, 1.20, 0.06, C.metalD, shopX, 1.22, d / 2 + 0.13, { fin: 'metal' });
    K.box(0.22, 0.42, 0.03, C.clothR, shopX - 0.45, 0.90, d / 2 + 0.15);
    K.box(0.18, 0.30, 0.03, C.greenD, shopX + 0.28, 0.84, d / 2 + 0.15);
    /* 门口壁灯 */
    for (const s of [-1, 1]){
      K.box(0.14, 0.26, 0.12, C.warm, doorX + s * 1.02, 2.02, d / 2 + 0.10, { fin: 'emit' });
      K.glow(doorX + s * 1.02, 2.02, d / 2 + 0.20, 0xffc07a, 1.1);
    }
    K.box(1.30, 0.14, 0.16, C.metalD, doorX, 1.98, d / 2 + 0.06, { fin: 'metal' });
    const ovKey = { ov: 'awning', o: K.o };
    K.b.beginObj(ovKey);
    for (let i = 0; i < 5; i++){
      K.box(2.5 / 5 - 0.015, 0.07, 0.95, i % 2 ? C.red : C.cream,
        doorX - 1.25 + (i + .5) * 2.5 / 5, 2.26, d / 2 + 0.48, { rx: -0.20 });
    }
    K.box(2.6, 0.05, 0.05, C.metalD, doorX, 2.36, d / 2 + 0.94, { fin: 'metal' });
    /* 棚底：暗红/暗米色条，避免整块黑板 */
    for (let i = 0; i < 5; i++){
      K.box(2.5 / 5 - 0.015, 0.025, 0.94, i % 2 ? 0x9a5a46 : 0xc8b090,
        doorX - 1.25 + (i + .5) * 2.5 / 5, 2.195, d / 2 + 0.48, { rx: -0.20, fin: 'emit' });
    }
    /* 雨棚底下的暖灯带：别让棚底变成一块黑板 */
    K.box(2.34, 0.04, 0.06, C.warm, doorX, 2.16, d / 2 + 0.90, { fin: 'emit' });
    K.b.beginObj(K.o);
    if (K.o && K.o.kind === 'building' && K.o.x !== undefined){
      registerOverhang(ovKey, K.b.ox + doorX, K.b.oz + d / 2 + 0.48, 2.17, 1.34, 0.60);
    }
    K.glow(doorX - 0.7, 2.10, d / 2 + 0.92, 0xffc07a, 1.2);
    K.glow(doorX + 0.7, 2.10, d / 2 + 0.92, 0xffc07a, 1.2);
    K.glow(doorX, 2.05, d / 2 + 0.65, 0xffb45e, 1.6);
    /* 门上招牌：一块青色灯箱 */
    K.box(1.62, 0.46, 0.10, C.metalD, doorX, 2.72, d / 2 + 0.03, { fin: 'metal' });
    K.box(1.46, 0.30, 0.05, C.neonTeal, doorX, 2.72, d / 2 + 0.09, { fin: 'emit' });
    K.box(1.02, 0.06, 0.03, C.white, doorX - 0.14, 2.72, d / 2 + 0.12, { fin: 'gloss' });
    K.glow(doorX, 2.72, d / 2 + 0.32, C.neonTeal, 2.2);
    /* 竖向霓虹招牌：从墙面挑出的刀旗，街上看得到 */
    const nx = w / 2 - 0.02, nz = d / 2 + 0.48;
    K.box(0.14, 0.14, 0.96, C.metalD, nx - 0.06, 5.95, d / 2 + 0.46, { fin: 'metal' });
    K.box(0.14, 0.14, 0.96, C.metalD, nx - 0.06, 3.55, d / 2 + 0.46, { fin: 'metal' });
    K.box(0.36, 2.62, 0.88, C.metalD, nx, 4.78, nz, { fin: 'metal' });
    const neon = [C.neonPink, C.neonTeal, C.warm, C.neonPink];
    for (let i = 0; i < 4; i++){
      const y = 5.62 - i * 0.58;
      K.box(0.05, 0.42, 0.70, neon[i], nx + 0.19, y, nz, { fin: 'emit' });
      K.box(0.05, 0.42, 0.70, neon[i], nx - 0.19, y, nz, { fin: 'emit' });
    }
    K.box(0.40, 0.06, 0.92, C.white, nx, 6.12, nz, { fin: 'gloss' });
    K.glow(nx, 4.80, nz, C.neonPink, 3.8);
    /* 霓虹在湿地面上的溢色：从墙根往街心铺一条（静态几何，不逐帧重建） */
    K.spill(nx, d / 2 + 0.06, 1.15, 3.6, C.neonPink);
    K.spill(doorX, d / 2 + 0.06, 1.30, 2.5, C.neonTeal);
    /* 霓虹在湿地面上的反光 */
    K.pool(nx, 7.6, 1.9, C.neonPink);
    K.pool(doorX, 5.9, 1.5, C.neonTeal);
    K.pool(doorX, 2.2, 2.4, 0xffa850);
    K.pool(shopX, 1.8, 1.8, 0xffd9a0);
    /* 湿沥青上的霓虹倒影（街面） */
    K.pool(nx, 10.4, 1.25, C.neonPink);
    K.pool(shopX, 9.6, 1.05, C.neonTeal);
    /* 落水管 */
    for (const s of [-1, 1]){
      K.cyl(0.05, H * 0.82, C.metalD, s * (w / 2 - 0.08), H * 0.42 + 0.4, -d / 2 - 0.03,
        { seg: 6, fin: 'metal' });
    }
    /* 屋顶：水塔 + 空调 + 天线 */
    K.cyl(0.46, 0.92, C.rust, w * 0.18, H + 0.62, -d * 0.18, { seg: 10 });
    K.cyl(0.50, 0.08, C.rustD, w * 0.18, H + 1.08, -d * 0.18, { seg: 10 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]){
      K.box(0.06, 0.42, 0.06, C.metalD, w * 0.18 + sx * .28, H + 0.18, -d * 0.18 + sz * .28, { fin: 'metal' });
    }
    K.box(0.62, 0.44, 0.38, C.metal, -w * 0.24, H + 0.32, -d * 0.10, { fin: 'metal' });
    K.box(0.50, 0.06, 0.30, C.metalD, -w * 0.24, H + 0.55, -d * 0.10, { fin: 'metal' });
    K.cyl(0.025, 2.4, C.metalD, -w * 0.30, H + 1.2, d * 0.22, { seg: 4, fin: 'metal' });
    K.ico(0.06, C.red, -w * 0.30, H + 2.42, d * 0.22, { fin: 'emit' });
    K.glow(-w * 0.30, H + 2.42, d * 0.22, 0xff4a4a, 1.0);
    /* 侧墙消防梯（高楼才有） */
    if (H > 10.5){
      for (let f = 0; f < 3; f++){
        const y = 3.0 + f * 2.2;
        K.box(2.3, 0.06, 0.55, C.metalD, w / 2 + 0.30, y, -d * 0.12, { fin: 'metal' });
        K.box(2.3, 0.05, 0.05, C.metal, w / 2 + 0.30, y + 0.85, -d * 0.12 + 0.26, { fin: 'metal' });
        for (let i = 0; i < 4; i++){
          K.box(0.04, 0.85, 0.04, C.metalD, w / 2 + 0.30 - 1.0 + i * 0.66, y + 0.45, -d * 0.12 + 0.26, { fin: 'metal' });
        }
        K.box(0.06, 2.2, 0.40, C.metalD, w / 2 + 1.42, y - 1.1, -d * 0.12, { rz: 0.55, fin: 'metal' });
      }
    }
  };

  STREET.vending=function(K){
    K.shadow(1.09,.82);
    K.box(.797,.11,.554,C.metalD,0,.055,0);
    K.box(.91,1.753,.533,C.blue,0,.951,-.064);
    K.box(.806,1.035,.027,0x57606a,0,1.172,.204);
    for(const sign of [-1,1])K.box(.051,1.74,.142,C.blue,sign*.429,.952,.262);
    K.box(.857,.548,.142,C.blue,0,.366,.262);
    K.box(.832,.129,.151,C.blue,0,1.765,.258);
    for(let i=0;i<4;i++){
      const y=.678+i*.242;
      K.box(.805,.025,.119,C.metal,0,y,.276,{fin:'metal'});
      for(let j=0;j<5;j++){
        const x=(j-2)*.155,c=[C.red,C.gold,0x739857,0xc2a27f,0x7c9eba][(i+j)%5];
        K.cyl(.049,.155,c,x,y+.09,.273,{fin:'gloss'});
        K.cyl(.044,.011,C.metalL,x,y+.173,.273,{fin:'metal'});
        K.cyl(.05,.043,C.cream,x,y+.102,.273);
        K.box(.05,.017,.005,0xc6b692,x,y,.337);
      }
    }
    K.box(.799,1.039,.008,C.glass,0,1.172,.346,{fin:'glass'});
    K.box(.752,.023,.007,C.cold,0,1.65,.333,{fin:'emit'});
    K.box(.512,.155,.011,C.metalD,-.087,.359,.338);
    K.box(.46,.116,.014,0x181d21,-.087,.348,.344);
    K.box(.141,.216,.029,C.metalD,.286,.466,.344);
    K.box(.09,.036,.013,0x539879,.286,.517,.36,{fin:'emit'});
    K.glow(0,1.2,.389,0x8fc8ff,.693);
  };

  STREET.trafficlight = function(K){
    const H = 4.0;
    K.cyl(0.09, H, C.metalD, 0, H / 2, 0, { seg: 8 });
    K.box(1.0, 0.08, 0.08, C.metalD, 0.5, H - 0.10, 0);
    K.box(0.28, 0.72, 0.24, C.black, 0.96, H - 0.40, 0);
    const lights = [[C.red, 0.30], [C.gold, -0.02], [C.green, -0.34]];
    for (let i = 0; i < 3; i++){
      const lit = i === 0;
      K.cyl(0.08, 0.03, lights[i][0], 0.96, H - 0.40 + lights[i][1], 0.13,
        { seg: 8, rx: PI / 2, fin: lit ? 'emit' : 'gloss' });
    }
    K.glow(0.96, H - 0.10, 0.18, 0xff4a4a, 1.0);
  };

  STREET.cart=function(K){
    const pole={fin:'metal'},wire=C.metalL;
    K.shadow(.706,1.094);
    // 篮子中空，前后轮和底架单独接触。鼠可以从两根横梁之间经过。
    K.box(.51,.023,.744,wire,0,.463,.011,pole);
    for(const s of [-1,1]){
      K.box(.032,.037,.735,C.metalD,s*.219,.159,.012,pole);
      K.box(.025,.783,.025,wire,s*.244,.561,-.366,pole);
      K.box(.028,.331,.032,wire,s*.227,.326,.31,{...pole,rx:-.188});
      for(const q of [-1,1]){
        K.cyl(.067,.034,C.black,s*.219,.067,q*.317,{rz:PI/2});
        K.cyl(.034,.042,C.metalL,s*.219,.067,q*.317,{...pole,rz:PI/2});
        K.box(.032,.083,.045,C.metalD,s*.219,.128,q*.317,pole);
      }
      for(let i=0;i<4;i++){
        const r=i===3?.017:.009,y=.517+.086*i;
        K.box(r,r,.754,wire,s*.25,y,.011,pole);
        K.box(.518,r,r,wire,0,y,.012+s*.371,pole);
      }
      for(let i=-5;i<=5;i++)K.box(.009,.309,.009,wire,s*.25,.619,.011+i*.073,pole);
      for(let i=-3;i<=3;i++)K.box(.009,.309,.009,wire,i*.078,.619,.011+s*.369,pole);
    }
    K.box(.531,.041,.044,C.red,0,.954,-.366);
    K.box(.18,.241,.132,C.cream,-.068,.595,.077,{ry:.28});
    K.box(.146,.295,.123,C.red,.125,.622,-.123,{ry:-.21});
  };

  STREET.garden = function(K){
    const w = K.w - 0.10, d = K.h - 0.10;
    K.box(w, 0.34, d, C.wood, 0, 0.17, 0);
    K.box(w - 0.12, 0.06, d - 0.12, C.dirt, 0, 0.35, 0);
    for (let i = 0; i < 4; i++){
      K.cyl(0.10, 0.30, C.green, -w / 3 + (i % 2) * w * 0.66, 0.48, (i < 2 ? -1 : 1) * d * 0.22, { seg: 5 });
      K.ico(0.12, C.greenL, -w / 3 + (i % 2) * w * 0.66, 0.66, (i < 2 ? -1 : 1) * d * 0.22, { sy: .8, low: true });
    }
  };

  /* 立式霓虹招牌（2x1 左右） */
  STREET.sign = function(K){
    K.shadow(K.w - 0.20, K.h - 0.20);
    const L = K.L - 0.16, H = 2.30;
    for (const s of [-1, 1]){
      K.lbox(0.09, 0.09, H, C.metalD, s * (L / 2 - 0.10), 0, H / 2, { fin: 'metal' });
    }
    K.lbox(L, 0.10, 1.02, C.metalD, 0, 0, H - 0.10, { fin: 'metal' });
    const panels = [C.neonPink, C.neonTeal, C.warm];
    for (let i = 0; i < 3; i++){
      const y = H - 0.42 + i * 0.30;
      K.lbox(L - 0.20, 0.03, 0.24, panels[i], 0, 0.075, y, { fin: 'emit' });
      K.lbox(L - 0.20, 0.03, 0.24, panels[i], 0, -0.075, y, { fin: 'emit' });
    }
    K.lbox(L - 0.34, 0.06, 0.06, C.white, 0, 0, H + 0.38, { fin: 'gloss' });
    K.glow(0, H - 0.10, 0, C.neonPink, 3.0);
    K.pool(0, 0, 1.6, 0xff5f7a);
    K.spill(0, -0.20, L * 0.92, 2.2, C.neonPink);
  };

  /* 兜底：低矮盒子 + 一点颜色，绝不抛错 */  STREET.__fallback = function(K){
    const w = K.w - 0.10, d = K.h - 0.10;
    K.box(w, 0.42, d, C.concreteD, 0, 0.21, 0);
    K.box(w * 0.8, 0.06, d * 0.8, C.concrete, 0, 0.45, 0);
  };

  /* =========================================================
     路灯慢速闪烁
     ---------------------------------------------------------
     只挑 2~3 盏，周期锁在 4.2 / 5.4 / 6.6 秒：波形是「慢呼吸 + 一次
     短暂压暗」，相位互相错开，不是随机抽搐。灯泡、辉光、地面光池
     一次性烘成 3 个网格，逐帧只改顶点色（不新建对象、不重建几何）。
     ========================================================= */
  const FLICK = {
    lamps: [],                 // { orb:[v0,v1], pool:[v0,v1], glow:i }
    group: null,
    emitMesh: null, poolMesh: null, pts: null,
    emitCol: null, poolCol: null, ptsCol: null,
    orbRGB: [0, 0, 0], poolRGB: [0, 0, 0],
    period: [4.2, 5.4, 6.6],
    spots: [],                 // 被选中的路灯世界坐标（调试/验收用）
    t: 0
  };

  /* 选灯：哈希排序取前三，彼此至少隔 12 格，避免三盏挤在一个路口同时闪 */
  function pickFlickerLamps(objs){
    const cand = [];
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (!o || o.kind !== 'lamp') continue;
      cand.push({ o: o, h: hash3((o.x | 0) + 7, (o.y | 0) + 13) });
    }
    cand.sort((a, b) => a.h - b.h);
    const out = [];
    for (const c of cand){
      if (out.length >= 3) break;
      let ok = true;
      for (const p of out){
        if (Math.hypot(p.o.x - c.o.x, p.o.y - c.o.y) < 12){ ok = false; break; }
      }
      if (ok) out.push(c);
    }
    return out;
  }

  /* 单盏灯的亮度：0~1，周期由 period 固定 */
  function flickerK(i, t){
    const T = FLICK.period[i % FLICK.period.length];
    const ph = ((t / T) + i * 0.31) % 1;
    let k = 0.90 + 0.10 * Math.cos(ph * Math.PI * 2);
    /* 一次短促压暗（约 0.5s），像老钠灯；d 的三次方只在小段生效 */
    const d = 1 - Math.min(1, Math.abs(ph - 0.64) / 0.055);
    k *= 1 - 0.46 * d * d * d;
    return k < 0.06 ? 0.06 : k;
  }

  function buildFlickerRig(list){
    FLICK.lamps.length = 0;
    FLICK.spots.length = 0;
    if (!list || !list.length) return null;
    const bake = new Bake();
    for (const c of list){
      const o = c.o;
      const sw = Number(o.w) > 0 ? Number(o.w) : 1;
      const sh = Number(o.h) > 0 ? Number(o.h) : 1;
      const cx = (Number(o.x) || 0) + sw / 2;
      const cz = (Number(o.y) || 0) + sh / 2;
      bake.origin(cx, 0, cz);
      /* 灯泡（暗时可看成灯罩）+ 地面光池，都是烘焙几何 */
      const e0 = bake.b.emit.col.length / 3;
      bake.add(GEO.ico0, C.warm, 'emit', 0.44, 3.90, 0, 0, 0, 0, 0.15, 0.165, 0.15);
      const e1 = bake.b.emit.col.length / 3;
      const p0 = bake.b.pool.col.length / 3;
      bake.add(GEO.plane, 0xffa850, 'pool', 0.30, 0.024, 0, -PI / 2, 0, 0, 7.2, 7.2, 1);
      const p1 = bake.b.pool.col.length / 3;
      const gi = bake.glow.length;
      /* glow 点集用世界坐标，不走 origin */
      bake.glow.push({ x: cx + 0.44, y: 3.90, z: cz, c: C.warm, s: 3.0 });
      FLICK.lamps.push({ orb: [e0, e1], pool: [p0, p1], glow: gi });
      FLICK.spots.push({ x: +cx.toFixed(2), z: +cz.toFixed(2) });
    }
    bake.origin(0, 0, 0);
    const g = bake.finish('lampflick');
    FLICK.group = g;
    FLICK.emitMesh = g.getObjectByName('lampflick:emit') || null;
    FLICK.poolMesh = g.getObjectByName('lampflick:pool') || null;
    FLICK.pts = g.getObjectByName('lampflick:glow') || null;
    FLICK.emitCol = FLICK.emitMesh ? FLICK.emitMesh.geometry.attributes.color : null;
    FLICK.poolCol = FLICK.poolMesh ? FLICK.poolMesh.geometry.attributes.color : null;
    FLICK.ptsCol = FLICK.pts ? FLICK.pts.geometry.attributes.color : null;
    _c.setHex(C.warm).convertSRGBToLinear();
    FLICK.orbRGB = [_c.r, _c.g, _c.b];
    _c.setHex(0xffa850).convertSRGBToLinear();
    FLICK.poolRGB = [_c.r, _c.g, _c.b];
    FLICK.t = 0;
    return g;
  }

  function paintRange(attr, range, rgb, k){
    if (!attr || !range) return;
    const a = attr.array;
    const r = rgb[0] * k, g = rgb[1] * k, b = rgb[2] * k;
    for (let v = range[0]; v < range[1]; v++){
      const o = v * 3;
      a[o] = r; a[o + 1] = g; a[o + 2] = b;
    }
  }

  function updateFlicker(dt){
    if (!FLICK.lamps.length) return;
    FLICK.t += dt || 0;
    const t = FLICK.t;
    for (let i = 0; i < FLICK.lamps.length; i++){
      const L = FLICK.lamps[i];
      const k = flickerK(i, t);
      paintRange(FLICK.emitCol, L.orb, FLICK.orbRGB, k);
      /* 地面光池跟平方走：暗下来时地上先黑，比只暗灯泡更像真实路灯 */
      paintRange(FLICK.poolCol, L.pool, FLICK.poolRGB, k * k);
      paintRange(FLICK.ptsCol, [L.glow, L.glow + 1], FLICK.orbRGB, k);
    }
    if (FLICK.emitCol) FLICK.emitCol.needsUpdate = true;
    if (FLICK.poolCol) FLICK.poolCol.needsUpdate = true;
    if (FLICK.ptsCol) FLICK.ptsCol.needsUpdate = true;
  }

  /* =========================================================
     破坏外观：顶点区间 / 焦痕贴花 / 碎片池 / 动态物件池
     ---------------------------------------------------------
     静态街景仍然按材质通道烘焙，draw call 不涨。某个 MAP 物件
     被打烂时，只把它那段顶点挪到地下；需要翻滚的物件再从固定
     池子里取一个实例（同类共用 InstancedMesh），落地后保留。
     ========================================================= */

  let SCENE = null;
  let LIDS = new WeakMap();       // MAP obj -> 可动盖子 Group（桶/垃圾箱）
  let STREET_GROUP = null;
  let OVERHANG_ITEMS = [];        // 近镜头悬挑物：雨棚/脚手架平台

  function registerOverhang(key, x, z, y, hw, hd){
    if (!key) return;
    OVERHANG_ITEMS.push({ key: key, x: x, z: z, y: y, hw: hw, hd: hd, hidden: false });
  }

  function clamp01(v){ v = Number(v); return !isFinite(v) ? 0 : (v < 0 ? 0 : (v > 1 ? 1 : v)); }

  function changedRanges(touched, owner, field){
    for (const mesh of new Set(touched)){
      mesh.geometry.attributes[field].needsUpdate = true;
      if (typeof VISIBILITY3 !== 'undefined') VISIBILITY3.changed(mesh, owner, field);
    }
  }

  /* 把某个 obj 的顶点区间藏到地下：三角形退化，不产生新几何/材质 */
  function hideRange(group, key){
    if (!group || !key) return false;
    const ranges = group.userData && group.userData.ranges;
    const meshes = group.userData && group.userData.meshes;
    if (!ranges || !meshes) return false;
    const arr = ranges.get(key);
    if (!arr || !arr.length) return false;
    if (!group.userData.hiddenRanges) group.userData.hiddenRanges = new Map();
    const hid = group.userData.hiddenRanges;
    let store = hid.get(key);
    if (!store){
      store = [];
      for (let r = 0; r < arr.length; r++){
        const it = arr[r];
        const mesh = meshes[it.fin];
        if (!mesh || !mesh.geometry) continue;
        const attr = mesh.geometry.attributes.position;
        if (!attr) continue;
        const a = attr.array;
        const copy = new Float32Array(it.count * 3);
        copy.set(a.subarray(it.start * 3, (it.start + it.count) * 3));
        store.push({ fin: it.fin, start: it.start, count: it.count, pos: copy });
      }
      hid.set(key, store);
    }
    const touched = [];
    for (let r = 0; r < store.length; r++){
      const it = store[r];
      const mesh = meshes[it.fin];
      if (!mesh || !mesh.geometry) continue;
      const attr = mesh.geometry.attributes.position;
      if (!attr) continue;
      const a = attr.array;
      for (let i = it.start; i < it.start + it.count; i++){
        const o = i * 3;
        a[o] = 0; a[o + 1] = -420; a[o + 2] = 0;
      }
      touched.push(mesh);
    }
    changedRanges(touched, key, 'position');
    return touched.length > 0;
  }

  function showRange(group, key){
    if (!group || !key) return false;
    const ranges = group.userData && group.userData.ranges;
    const meshes = group.userData && group.userData.meshes;
    const hid = group.userData && group.userData.hiddenRanges;
    if (!ranges || !meshes || !hid) return false;
    const store = hid.get(key);
    if (!store) return false;
    const touched = [];
    for (let r = 0; r < store.length; r++){
      const it = store[r];
      const mesh = meshes[it.fin];
      if (!mesh || !mesh.geometry) continue;
      const attr = mesh.geometry.attributes.position;
      if (!attr) continue;
      attr.array.set(it.pos, it.start * 3);
      touched.push(mesh);
    }
    changedRanges(touched, key, 'position');
    hid.delete(key);
    return touched.length > 0;
  }

  /* 把某个 obj 的顶点色整体压暗：火焰烧黑家具/街具用 */
  function tintRange(group, key, factor){
    if (!group || !key) return false;
    const ranges = group.userData && group.userData.ranges;
    const meshes = group.userData && group.userData.meshes;
    if (!ranges || !meshes) return false;
    const arr = ranges.get(key);
    if (!arr || !arr.length) return false;
    factor = Number(factor);
    if (!isFinite(factor) || factor <= 0) return false;
    const touched = [];
    for (let r = 0; r < arr.length; r++){
      const it = arr[r];
      const mesh = meshes[it.fin];
      if (!mesh || !mesh.geometry) continue;
      const attr = mesh.geometry.attributes.color;
      if (!attr) continue;
      const a = attr.array;
      for (let i = it.start; i < it.start + it.count; i++){
        const o = i * 3;
        a[o] *= factor; a[o + 1] *= factor; a[o + 2] *= factor;
      }
      touched.push(mesh);
    }
    changedRanges(touched, key, 'color');
    return touched.length > 0;
  }

  /* ---------- 程序化贴图 ---------- */
  function burnTexture(){
    const S = 128;
    const c = canvas3(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    /* 不规则烟熏：中心最黑，外圈破碎 */
    const blobs = [
      [0.50, 0.50, 0.42], [0.38, 0.44, 0.24], [0.62, 0.56, 0.26],
      [0.55, 0.38, 0.18], [0.44, 0.63, 0.17]
    ];
    for (const b of blobs){
      const gr = g.createRadialGradient(b[0] * S, b[1] * S, 1, b[0] * S, b[1] * S, b[2] * S);
      gr.addColorStop(0.00, 'rgba(14,10,8,.78)');
      gr.addColorStop(0.55, 'rgba(20,15,12,.56)');
      gr.addColorStop(0.86, 'rgba(28,20,16,.22)');
      gr.addColorStop(1.00, 'rgba(30,22,18,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(b[0] * S, b[1] * S, b[2] * S, 0, PI * 2); g.fill();
    }
    /* 裂纹：从中心向外分叉 */
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++){
      let x = S * 0.5, y = S * 0.5;
      let a = (i / 9) * PI * 2 + 0.3;
      g.strokeStyle = 'rgba(8,6,6,' + (0.55 + (i % 3) * 0.1) + ')';
      g.lineWidth = i % 3 === 0 ? 2.2 : 1.15;
      g.beginPath(); g.moveTo(x, y);
      const steps = 5 + (i % 4);
      for (let k = 0; k < steps; k++){
        a += (hash3(i * 7 + k, k * 11 + 3) - 0.5) * 1.15;
        const len = 5 + hash3(k + 2, i + 9) * 9;
        x += Math.cos(a) * len; y += Math.sin(a) * len;
        g.lineTo(x, y);
        if (k === 2 || k === 4){
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a + 0.9) * (5 + hash3(i, k) * 7),
                   y + Math.sin(a + 0.9) * (5 + hash3(i, k) * 7));
          g.moveTo(x, y);
        }
      }
      g.stroke();
      /* 裂缝里翻出来的灰白墙灰：没有这一层，裂纹会被烟熏黑吃掉 */
      g.strokeStyle = 'rgba(216,205,190,.40)';
      g.lineWidth = 1.0;
      g.stroke();
    }
    /* 一点灰白灰烬，避免整块死黑 */
    for (let i = 0; i < 40; i++){
      g.fillStyle = 'rgba(190,180,168,' + (0.025 + hash3(i, 5) * 0.05) + ')';
      g.fillRect(hash3(i, 1) * S, hash3(i, 2) * S, 1 + (i % 3), 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  function glassTexture(){
    return null;
  }

  function ringTexture(){
    const S = 128;
    const c = canvas3(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.strokeStyle = 'rgba(190,225,255,.62)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.36, 0, PI * 2); g.stroke();
    g.strokeStyle = 'rgba(220,245,255,.30)';
    g.lineWidth = 9;
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.40, 0, PI * 2); g.stroke();
    /* 溅起的小水珠，让环不是一圈规整的圆 */
    for (let i = 0; i < 26; i++){
      const a = hash3(i, 7) * PI * 2;
      const r = S * (0.40 + hash3(i, 3) * 0.10);
      const rr = 1.2 + hash3(i, 5) * 3.2;
      g.fillStyle = 'rgba(205,235,255,' + (0.22 + hash3(i, 9) * 0.34) + ')';
      g.beginPath();
      g.arc(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, rr, 0, PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ---------- 固定实例池 ---------- */
  const DECAL = { mesh: null, cap: 128, head: 0, n: 0 };
  const GROUND= { mesh: null, cap: 64, head: 0, n: 0 };
  const BITS  = { mesh: null, cap: 96,  items: new Array(96).fill(null),  head: 0, n: 0 };
  const GLASS = { mesh: null, cap: 64, items: new Array(64).fill(null), head: 0, n: 0 };
  const SPLASH= { mesh: null, cap: 28, items: new Array(28).fill(null), head: 0, n: 0 };

  function initPoolMesh(mesh, cap){
    const one = new THREE.Color(1, 1, 1);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < cap; i++){
      mesh.setMatrixAt(i, zero);
      if (mesh.instanceColor || mesh.setColorAt) mesh.setColorAt(i, one);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.count = cap;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
  }

  function ensureDecal(){
    if (DECAL.mesh || !SCENE) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: burnTexture(), transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, opacity: 0.82,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const mesh = new THREE.InstancedMesh(geo, mat, DECAL.cap);
    mesh.name = 'p3:decals';
    mesh.renderOrder = 2;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, DECAL.cap);
    SCENE.add(mesh);
    DECAL.mesh = mesh;
  }

  function groundTexture(){
    const S = 128;
    const c = canvas3(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    /* 地面焦痕：比墙上的烟熏浅一档，带一圈被水冲开的灰边 */
    const blobs = [
      [0.50, 0.52, 0.40, 0.34], [0.37, 0.44, 0.24, 0.28], [0.63, 0.56, 0.26, 0.30],
      [0.46, 0.66, 0.20, 0.20], [0.62, 0.38, 0.17, 0.18]
    ];
    for (const b of blobs){
      const gr = g.createRadialGradient(b[0] * S, b[1] * S, 1, b[0] * S, b[1] * S, b[2] * S);
      gr.addColorStop(0.00, 'rgba(28,22,18,' + b[3] + ')');
      gr.addColorStop(0.62, 'rgba(38,29,23,' + (b[3] * 0.78) + ')');
      gr.addColorStop(0.88, 'rgba(58,45,34,' + (b[3] * 0.30) + ')');
      gr.addColorStop(1.00, 'rgba(60,48,38,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(b[0] * S, b[1] * S, b[2] * S * 1.15, b[2] * S * 0.82, 0.5, 0, PI * 2); g.fill();
    }
    /* 几道放射状裂痕，颜色偏灰白 */
    for (let i = 0; i < 7; i++){
      let x = 64, y = 64, a = (i / 7) * PI * 2 + 0.2;
      g.strokeStyle = 'rgba(186,172,154,.30)';
      g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++){
        a += (hash3(i, k) - 0.5) * 0.8;
        x += Math.cos(a) * (6 + hash3(k, i) * 8);
        y += Math.sin(a) * (6 + hash3(k, i) * 8);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 30; i++){
      g.fillStyle = 'rgba(170,158,142,' + (0.03 + hash3(i, 4) * 0.06) + ')';
      g.fillRect(hash3(i, 1) * S, hash3(i, 2) * S, 1 + (i % 2), 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }

  function ensureGround(){
    if (GROUND.mesh || !SCENE) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: groundTexture(), transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, opacity: 0.55,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const mesh = new THREE.InstancedMesh(geo, mat, GROUND.cap);
    mesh.name = 'p3:groundScorch';
    mesh.roadSurface=true;
    mesh.renderOrder = 2;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, GROUND.cap);
    SCENE.add(mesh);
    GROUND.mesh = mesh;
  }

  function addGroundDecal(x, z, r, tint, y){
    ensureGround();
    if (!GROUND.mesh) return -1;
    const slot = GROUND.head % GROUND.cap;
    GROUND.head++;
    const s = Math.max(0.7, (r || 1) * 1.25);
    _p.set(x, y === undefined ? 0.019 : y, z);
    _q.setFromEuler(_e.set(-PI / 2, hash3((x * 10) | 0, (z * 10) | 0) * PI, 0));
    _s.set(s, s * 0.72, 1);
    _m4.compose(_p, _q, _s);
    GROUND.mesh.setMatrixAt(slot, _m4);
    _c.setHex(tint === undefined ? 0xffffff : tint).convertSRGBToLinear();
    GROUND.mesh.setColorAt(slot, _c);
    GROUND.mesh.instanceMatrix.needsUpdate = true;
    if (GROUND.mesh.instanceColor) GROUND.mesh.instanceColor.needsUpdate = true;
    GROUND.mesh.visible = true;
    if (GROUND.n < GROUND.cap) GROUND.n++;
    return slot;
  }

  function addDecal(x, y, z, rx, ry, rz, sx, sy, tint){
    if (!DECAL.mesh) return false;
    const slot = DECAL.head % DECAL.cap;
    DECAL.head++;
    _p.set(x, y, z);
    _q.setFromEuler(_e.set(rx, ry, rz));
    _s.set(sx, sy, 1);
    _m4.compose(_p, _q, _s);
    DECAL.mesh.setMatrixAt(slot, _m4);
    _c.setHex(tint === undefined ? 0xffffff : tint).convertSRGBToLinear();
    DECAL.mesh.setColorAt(slot, _c);
    DECAL.mesh.instanceMatrix.needsUpdate = true;
    if (DECAL.mesh.instanceColor) DECAL.mesh.instanceColor.needsUpdate = true;
    DECAL.mesh.visible = true;
    if (DECAL.n < DECAL.cap) DECAL.n++;
    return slot;
  }

  function ensureBits(){
    if (BITS.mesh || !SCENE) return;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.94, metalness: 0.03, flatShading: true
    });
    const mesh = new THREE.InstancedMesh(geo, mat, BITS.cap);
    mesh.name = 'p3:bits';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = false; mesh.receiveShadow = false;
    initPoolMesh(mesh, BITS.cap);
    SCENE.add(mesh);
    BITS.mesh = mesh;
  }

  function ensureGlass(){
    if (GLASS.mesh || !SCENE) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbfe0ff, transparent: true, opacity: 0.62,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false
    });
    const mesh = new THREE.InstancedMesh(geo, mat, GLASS.cap);
    mesh.name = 'p3:glass';
    mesh.renderOrder = 3;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, GLASS.cap);
    SCENE.add(mesh);
    GLASS.mesh = mesh;
  }

  function ensureSplash(){
    if (SPLASH.mesh || !SCENE) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: ringTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      toneMapped: false, opacity: 0.72
    });
    const mesh = new THREE.InstancedMesh(geo, mat, SPLASH.cap);
    mesh.name = 'p3:splash';
    mesh.renderOrder = 3;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    initPoolMesh(mesh, SPLASH.cap);
    SCENE.add(mesh);
    SPLASH.mesh = mesh;
  }

  function emitBits(x, y, z, count, opts){
    ensureBits();
    if (!BITS.mesh) return;
    opts = opts || {};
    const palette = opts.colors || [0x8a7a68, 0x6a5a4a, 0x9a8a76];
    const rnd = rng3(((x * 977 + z * 131 + (api.t || 0) * 97) | 0) >>> 0 || 7);
    const speed = opts.speed === undefined ? 3.2 : opts.speed;
    const up = opts.up === undefined ? 2.4 : opts.up;
    const size = opts.size === undefined ? 0.07 : opts.size;
    const life = opts.life === undefined ? 999 : opts.life;
    for (let i = 0; i < count; i++){
      const slot = BITS.head % BITS.cap;
      BITS.head++;
      const a = rnd() * PI * 2;
      const sp = speed * (0.35 + rnd() * 0.9);
      const sx = size * (0.55 + rnd() * 1.25);
      const sy = size * (0.45 + rnd() * 1.1);
      const sz = size * (0.55 + rnd() * 1.35);
      const item = {
        x: x + (rnd() - 0.5) * 0.16,
        y: y + rnd() * 0.22,
        z: z + (rnd() - 0.5) * 0.16,
        vx: Math.cos(a) * sp + (opts.vx || 0),
        vy: up * (0.45 + rnd() * 1.1) + (opts.vy || 0),
        vz: Math.sin(a) * sp + (opts.vz || 0),
        rx: rnd() * PI * 2, ry: rnd() * PI * 2, rz: rnd() * PI * 2,
        wx: (rnd() - 0.5) * 18, wy: (rnd() - 0.5) * 18, wz: (rnd() - 0.5) * 18,
        sx: sx, sy: sy, sz: sz,
        life: life, age: 0, settled: false,
        color: palette[(rnd() * palette.length) | 0]
      };
      BITS.items[slot] = item;
      _c.setHex(item.color).convertSRGBToLinear();
      BITS.mesh.setColorAt(slot, _c);
    }
    BITS.n = Math.min(BITS.cap, BITS.n + count);
    BITS.mesh.visible = true;
    if (BITS.mesh.instanceColor) BITS.mesh.instanceColor.needsUpdate = true;
  }

  function emitGlass(x, y, z, nx, nz, count, power){
    ensureGlass();
    if (!GLASS.mesh) return;
    const rnd = rng3(((x * 613 + z * 271 + (api.t || 0) * 53) | 0) >>> 0 || 9);
    const n = Math.max(3, Math.min(12, count || 6));
    for (let i = 0; i < n; i++){
      const slot = GLASS.head % GLASS.cap;
      GLASS.head++;
      const a = rnd() * PI * 2;
      const sp = (1.0 + rnd() * 2.6) * (0.7 + (power || 1) * 0.4);
      const item = {
        x: x + (rnd() - 0.5) * 0.22,
        y: y + (rnd() - 0.5) * 0.20,
        z: z + (rnd() - 0.5) * 0.22,
        vx: (nx || 0) * (1.2 + rnd() * 1.6) + Math.cos(a) * sp * 0.35,
        vy: 1.0 + rnd() * 3.4,
        vz: (nz || 0) * (1.2 + rnd() * 1.6) + Math.sin(a) * sp * 0.35,
        rx: rnd() * PI, ry: rnd() * PI, rz: rnd() * PI,
        wx: (rnd() - 0.5) * 12, wy: (rnd() - 0.5) * 10, wz: (rnd() - 0.5) * 12,
        sx: 0.045 + rnd() * 0.075, sy: 0.06 + rnd() * 0.10,
        settled: false
      };
      GLASS.items[slot] = item;
    }
    GLASS.n = Math.min(GLASS.cap, GLASS.n + n);
    GLASS.mesh.visible = true;
  }

  function emitSplash(x, z, radius, power){
    ensureSplash();
    if (!SPLASH.mesh) return;
    const slot = SPLASH.head % SPLASH.cap;
    SPLASH.head++;
    SPLASH.items[slot] = {
      x: x, z: z, t: 0, max: 0.55 + Math.min(0.5, (power || 1) * 0.12),
      r0: Math.max(0.25, (radius || 1.2) * 0.35),
      r1: Math.max(0.8, (radius || 1.2) * 1.35),
      color: 0x9fd6ff
    };
    SPLASH.n = Math.min(SPLASH.cap, SPLASH.n + 1);
    SPLASH.mesh.visible = true;
  }

  function updateBits(dt, wind){
    if (!BITS.mesh) return;
    let alive = 0;
    for (let i = 0; i < BITS.cap; i++){
      const b = BITS.items[i];
      if (!b){ continue; }
      b.age += dt;
      if (b.age > b.life){ BITS.items[i] = null; _m4.makeScale(0, 0, 0); BITS.mesh.setMatrixAt(i, _m4); continue; }
      if (!b.settled){
        b.vy -= 18 * dt;
        b.vx += (wind ? wind.x : 0) * 0.16 * dt;
        b.vz += (wind ? wind.y : 0) * 0.16 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
        const floor = 0.02 + b.sy;
        if (b.y <= floor){
          b.y = floor;
          if (Math.abs(b.vy) > 1.2){ b.vy = -b.vy * 0.34; b.vx *= 0.66; b.vz *= 0.66; b.wx *= 0.55; b.wz *= 0.55; }
          else { b.vy = 0; b.vx *= 0.72; b.vz *= 0.72; b.wx *= 0.5; b.wz *= 0.5; if (Math.abs(b.vx) + Math.abs(b.vz) < 0.12){ b.settled = true; b.wx = b.wy = b.wz = 0; } }
        }
        if (b.x < 1) { b.x = 1; b.vx = Math.abs(b.vx) * 0.4; }
        if (b.x > COLS - 1) { b.x = COLS - 1; b.vx = -Math.abs(b.vx) * 0.4; }
        if (b.z < 1) { b.z = 1; b.vz = Math.abs(b.vz) * 0.4; }
        if (b.z > ROWS - 1) { b.z = ROWS - 1; b.vz = -Math.abs(b.vz) * 0.4; }
      }
      const fade = b.life < 900 ? Math.max(0, Math.min(1, (b.life - b.age) / 1.2)) : 1;
      _p.set(b.x, b.y, b.z);
      _q.setFromEuler(_e.set(b.rx, b.ry, b.rz));
      _s.set(b.sx * fade, b.sy * fade, b.sz * fade);
      _m4.compose(_p, _q, _s);
      BITS.mesh.setMatrixAt(i, _m4);
      alive++;
    }
    if (alive){
      BITS.mesh.instanceMatrix.needsUpdate = true;
      BITS.mesh.visible = true;
    } else {
      BITS.mesh.visible = false;
    }
  }

  function updateGlass(dt, wind){
    if (!GLASS.mesh) return;
    let alive = 0;
    for (let i = 0; i < GLASS.cap; i++){
      const g = GLASS.items[i];
      if (!g){ continue; }
      if (!g.settled){
        g.vy -= 18 * dt;
        g.vx += (wind ? wind.x : 0) * 0.20 * dt;
        g.vz += (wind ? wind.y : 0) * 0.20 * dt;
        g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
        g.rx += g.wx * dt; g.ry += g.wy * dt; g.rz += g.wz * dt;
        if (g.y <= 0.035){
          g.y = 0.035;
          if (Math.abs(g.vy) > 1.0){ g.vy = -g.vy * 0.28; g.vx *= 0.58; g.vz *= 0.58; }
          else { g.settled = true; g.vx = g.vz = 0; g.wx = g.wy = g.wz = 0; g.rx = -PI / 2 + (g.rx % 0.5); }
        }
      }
      _p.set(g.x, g.y, g.z);
      _q.setFromEuler(_e.set(g.rx, g.ry, g.rz));
      _s.set(g.sx, g.sy, 1);
      _m4.compose(_p, _q, _s);
      GLASS.mesh.setMatrixAt(i, _m4);
      alive++;
    }
    if (alive){
      GLASS.mesh.instanceMatrix.needsUpdate = true;
      GLASS.mesh.visible = true;
    } else GLASS.mesh.visible = false;
  }

  function updateSplash(dt){
    if (!SPLASH.mesh) return;
    let alive = 0;
    for (let i = 0; i < SPLASH.cap; i++){
      const s = SPLASH.items[i];
      if (!s){ continue; }
      s.t += dt;
      if (s.t >= s.max){ SPLASH.items[i] = null; _m4.makeScale(0, 0, 0); SPLASH.mesh.setMatrixAt(i, _m4); continue; }
      const k = s.t / s.max;
      const r = s.r0 + (s.r1 - s.r0) * (1 - (1 - k) * (1 - k));
      _p.set(s.x, 0.03, s.z);
      _q.setFromEuler(_e.set(-PI / 2, 0, 0));
      _s.set(r * 2, r * 2, 1);
      _m4.compose(_p, _q, _s);
      SPLASH.mesh.setMatrixAt(i, _m4);
      _c.setHex(s.color).convertSRGBToLinear().multiplyScalar(1 - k);
      SPLASH.mesh.setColorAt(i, _c);
      alive++;
    }
    if (alive){
      SPLASH.mesh.instanceMatrix.needsUpdate = true;
      if (SPLASH.mesh.instanceColor) SPLASH.mesh.instanceColor.needsUpdate = true;
      SPLASH.mesh.visible = true;
    } else SPLASH.mesh.visible = false;
  }

  /* ---------- 动态物件池（≤48，同类共用 InstancedMesh） ---------- */
  const DYN_CAP = 48;
  const DYN = { items: [], cats: {}, byObj: new WeakMap(), total: 0, evicted: 0 };
  const mDyn = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, metalness: 0.04
  });
  window.SURFACE3?.apply(mDyn,'mixedProp',true);

  const DYN_DEF = {
    seat:   { kind: 'bench',       w: 1.8, h: 0.8, cap: 14 },
    table:  { kind: 'diningtable', w: 1.8, h: 1.0, cap: 10 },
    case:   { kind: 'fridge',      w: 0.9, h: 0.9, cap: 10 },
    bin:    { kind: 'trash',       w: 0.9, h: 0.9, cap: 14 },
    sign:   { kind: 'sign',        w: 1.2, h: 0.8, cap: 8 },
    generic:{ kind: 'crate',       w: 1.0, h: 1.0, cap: 14 }
  };

  const DYN_CAT = {
    bench: 'seat', chair: 'seat', stool: 'seat', sofa: 'seat', armchair: 'seat',
    diningtable: 'table', table: 'table', desk: 'table', deskL: 'table',
    coffee: 'table', island: 'table',
    fridge: 'case', wardrobe: 'case', cabinet: 'case', shelf: 'case',
    bookshelf: 'case', sideboard: 'case', tv: 'case', counter: 'case',
    counter2: 'case', freezer: 'case',
    trash: 'bin', bin: 'bin', barrel: 'bin', basket: 'bin', cart: 'bin',
    box: 'bin', junk: 'bin', planter: 'bin',
    sign: 'sign', traffic: 'sign'
  };

  function dynCatOf(kind){ return DYN_CAT[kind] || 'generic'; }

  function buildDynGeo(kind, w, h){
    const b = new Bake();
    b.solid = true;
    b.origin(0, 0, 0);
    const o = b.collider = { kind, x: 0, y: 0, w, h, _dyn: 1 };
    let fn = null;
    try {
      if (typeof F3 !== 'undefined' && F3.FURN && F3.FURN[kind]) fn = F3.FURN[kind];
    } catch (e){}
    if (!fn) fn = STREET[kind] || STREET.__fallback;
    try { fn(new Kit(b, w, h, o)); }
    catch (e){ try { STREET.__fallback(new Kit(b, w, h, o)); } catch (e2){} }
    b.origin(0, 0, 0);
    const g = b.finish('dyn:' + kind);
    let src = null;
    for (let i = 0; i < g.children.length; i++){
      const ch = g.children[i];
      if (ch.isMesh && ch.geometry && ch.geometry.attributes.position.count){
        if (!src || ch.geometry.attributes.position.count > src.geometry.attributes.position.count) src = ch;
      }
    }
    if (!src) return null;
    const geo = src.geometry;
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const cx = (bb.min.x + bb.max.x) / 2;
    const cy = (bb.min.y + bb.max.y) / 2;
    const cz = (bb.min.z + bb.max.z) / 2;
    geo.translate(-cx, -cy, -cz);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const bx = geo.boundingBox;
    return {
      geo, collider:o, cx,cy,cz,
      half: {
        x: Math.max(0.06, (bx.max.x - bx.min.x) / 2),
        y: Math.max(0.06, (bx.max.y - bx.min.y) / 2),
        z: Math.max(0.06, (bx.max.z - bx.min.z) / 2)
      },
      w: w, h: h
    };
  }

  function ensureDynCat(cat,kind,w,h){
    if (!SCENE) return null;
    const id=kind+'@'+w+'x'+h;
    if(DYN.cats[id])return DYN.cats[id];
    // 同种同尺寸共用一批实例，保留原来的桌脚、沙发靠背和衣柜比例。
    const exact=w>0 && w<=6 && h>0 && h<=6 && Object.keys(DYN.cats).length<40 &&
      !!(STREET[kind] || (typeof F3!=='undefined' && F3.FURN[kind]));
    const key=exact?id:cat;
    let C0 = DYN.cats[key];
    if (C0) return C0;
    const def = DYN_DEF[cat] || DYN_DEF.generic;
    const tpl = exact?buildDynGeo(kind,w,h):buildDynGeo(def.kind,def.w,def.h);
    if (!tpl) return null;
    const mesh = new THREE.InstancedMesh(tpl.geo, mDyn, def.cap);
    mesh.name = 'p3:dyn:' + key;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    initPoolMesh(mesh, def.cap);
    SCENE.add(mesh);
    C0 = { cat: cat, def: def, tpl: tpl, mesh: mesh, items: new Array(def.cap).fill(null), next: 0, dirty: false, colorDirty: false };
    C0.exact=exact;
    DYN.cats[key] = C0;
    return C0;
  }

  const orientation=new THREE.Matrix4(),up=new THREE.Vector3(0,1,0),face=new THREE.Vector3();
  function restRotation(q){
    // 以最接近水平的一个面着地，保留绕竖轴的旋转。
    face.copy(up).applyQuaternion(_q.copy(q).invert());
    const x=Math.abs(face.x),y=Math.abs(face.y),z=Math.abs(face.z);
    if(x>y && x>z)face.set(Math.sign(face.x),0,0);
    else if(y>z)face.set(0,Math.sign(face.y),0);
    else face.set(0,0,Math.sign(face.z));
    return new THREE.Quaternion().setFromUnitVectors(face.applyQuaternion(q),up).multiply(q).normalize();
  }
  function supportY(q, half){
    const e = orientation.makeRotationFromQuaternion(q).elements;
    return Math.abs(e[1]) * half.x + Math.abs(e[5]) * half.y + Math.abs(e[9]) * half.z;
  }

  function dynRemove(item){
    if (!item || item.dead) return;
    item.dead = true;
    window.TideDynamics?.detach(item);
    window.CONTACT3?.removeMovable(item);
    const C0 = item.C0;
    if (C0){
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      C0.mesh.setMatrixAt(item.slot, zero);
      C0.items[item.slot] = null;
      C0.dirty = true;
      C0.mesh.instanceMatrix.needsUpdate = true;
    }
    const i = DYN.items.indexOf(item);
    if (i >= 0) DYN.items.splice(i, 1);
    if (item.o) DYN.byObj.delete(item.o);
  }

  function dynEvictFarthest(x, z){
    let best = null, bd = -1;
    for (let i = 0; i < DYN.items.length; i++){
      const it = DYN.items[i];
      const d = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
      if (d > bd){ bd = d; best = it; }
    }
    if (best){ dynRemove(best); DYN.evicted++; }
  }

  function dynSpawn(o, opts){
    opts = opts || {};
    if (!o || !SCENE) return null;
    if (DYN.byObj.has(o)) return DYN.byObj.get(o);
    if (DYN.items.length >= DYN_CAP){
      const bx = opts.bx === undefined ? 0 : opts.bx;
      const bz = opts.bz === undefined ? 0 : opts.bz;
      dynEvictFarthest(bx, bz);
    }
    const kind = o.kind || opts.kind || 'crate';
    const cat = opts.cat || dynCatOf(kind);
    const C0 = ensureDynCat(cat,kind,Number(o.w)||1,Number(o.h)||1);
    if (!C0) return null;

    let slot = -1;
    for (let i = 0; i < C0.items.length; i++){
      const s = (C0.next + i) % C0.items.length;
      if (!C0.items[s]){ slot = s; C0.next = s + 1; break; }
    }
    if (slot < 0){ slot = C0.next % C0.items.length; const old = C0.items[slot]; if (old) dynRemove(old); C0.next = slot + 1; }

    const baseY = opts.baseY === undefined ? 0 : opts.baseY;
    const tpl = C0.tpl;
    const sw = Number(o.w) > 0 ? Number(o.w) : 1;
    const sh = Number(o.h) > 0 ? Number(o.h) : 1;
    const sx = Math.max(0.55, Math.min(1.9, sw / tpl.w));
    const sz = Math.max(0.55, Math.min(1.9, sh / tpl.h));
    const syScale = Math.max(0.18, Math.min(1.4, opts.sy === undefined ? 1 : opts.sy));
    const yaw = C0.exact ? 0 : (hash3((o.x | 0) * 3 + 1, (o.y | 0) * 7 + 5) * PI * 2);

    let x, z, y, vx = 0, vy = 0, vz = 0, spin = 0;
    const th = o.thrown;
    if (th && th.x !== undefined){
      x = th.x / 40; z = th.y / 40;
      vx = (th.vx || 0) / 40; vz = (th.vy || 0) / 40; vy = th.vz || 0;
      spin = th.spin || 0;
      y = baseY + Math.max(0, th.z || 0) + tpl.half.y * syScale;
    } else {
      x = opts.x === undefined ? (Number(o.x) || 0) + sw / 2 : opts.x;
      z = opts.z === undefined ? (Number(o.y) || 0) + sh / 2 : opts.z;
      vx = opts.vx || 0; vz = opts.vz || 0; vy = opts.vy || 0;
      spin = opts.spin || 0;
      y = baseY + tpl.half.y * syScale;
    }

    if(C0.exact){x+=tpl.cx;z+=tpl.cz;}
    _q.setFromEuler(_e.set(0, yaw, 0));
    const item = {
      o: o, C0: C0, slot: slot, cat: cat,
      x: x, z: z, y: y, baseY: baseY,
      vx: vx, vy: vy, vz: vz,
      q: new THREE.Quaternion(_q.x, _q.y, _q.z, _q.w),
      wx: (hash3(slot + 3, 7) - 0.5) * spin * 2,
      wy: (hash3(slot + 9, 2) - 0.5) * spin * 2,
      wz: spin,
      sx: sx, sy: syScale, sz: sz,
      half: { x: tpl.half.x * sx, y: tpl.half.y * syScale, z: tpl.half.z * sz },
      mode: opts.mode || 'phys',
      swayT: 0, swayAmp: opts.swayAmp || 0.18, yaw: yaw,
      landed: false, char: 0, age: 0, dead: false
    };
    if (item.mode === 'sway'){
      item.y = baseY + tpl.half.y * syScale;
      item.vx = item.vy = item.vz = 0;
    }
    C0.items[slot] = item;
    DYN.items.push(item);
    DYN.byObj.set(o, item);
    if(item.mode!=='sway')window.TideDynamics?.launch(item);
    DYN.total++;

    _p.set(item.x, item.y, item.z);
    _s.set(item.sx, item.sy, item.sz);
    _m4.compose(_p, item.q, _s);
    window.CONTACT3?.movable(item,_m4);
    C0.mesh.setMatrixAt(slot, _m4);
    _c.setRGB(1, 1, 1);
    C0.mesh.setColorAt(slot, _c);
    C0.dirty = true;
    C0.colorDirty = true;
    C0.mesh.visible = true;
    C0.mesh.count = C0.def.cap;
    C0.mesh.instanceMatrix.needsUpdate = true;
    if (C0.mesh.instanceColor) C0.mesh.instanceColor.needsUpdate = true;
    return item;
  }

  function updateDyn(dt, wind){
    if (!DYN.items.length) return;
    for (let i = DYN.items.length - 1; i >= 0; i--){
      const it = DYN.items[i];
      if (it.dead){ DYN.items.splice(i, 1); continue; }
      it.age += dt;
      const C0 = it.C0;
      if (it.jolt){
        if(it.landed)it.char=Math.min(1,it.char+dt*.5);
      }else if (it.mode === 'sway'){
        it.swayT += dt;
        const gust = wind ? Math.min(0.12, Math.hypot(wind.x || 0, wind.y || 0) * 0.012) : 0;
        const damp = Math.exp(-it.swayT * 0.42);
        const ax = (Math.sin(it.swayT * 6.4) * it.swayAmp * damp) + gust * 0.5;
        const az = (Math.cos(it.swayT * 5.1 + 0.7) * it.swayAmp * 0.72 * damp);
        _e.set(ax, it.yaw, az);
        it.q.setFromEuler(_e);
        it.y=it.baseY+supportY(it.q,it.half);
      } else if (!it.landed){
        it.vy -= 18 * dt;
        it.vx += (wind ? wind.x : 0) * 0.12 * dt;
        it.vz += (wind ? wind.y : 0) * 0.12 * dt;
        it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
        _e.set(it.wx * dt, it.wy * dt, it.wz * dt);
        _q.setFromEuler(_e);
        it.q.multiply(_q);
        it.q.normalize();
        if (it.x < 1){ it.x = 1; it.vx = Math.abs(it.vx) * 0.35; }
        if (it.x > COLS - 1){ it.x = COLS - 1; it.vx = -Math.abs(it.vx) * 0.35; }
        if (it.z < 1){ it.z = 1; it.vz = Math.abs(it.vz) * 0.35; }
        if (it.z > ROWS - 1){ it.z = ROWS - 1; it.vz = -Math.abs(it.vz) * 0.35; }
        const sy = supportY(it.q, it.half);
        const floor = it.baseY + sy;
        if (it.y <= floor){
          it.y = floor;
          if (it.vy < -2.0){
            it.vy = -it.vy * 0.30;
            it.vx *= 0.64; it.vz *= 0.64;
            it.wx *= 0.55; it.wy *= 0.55; it.wz *= 0.55;
          } else {
            it.vy = 0; it.vx *= 0.55; it.vz *= 0.55;
            it.landed = true; it.char = 0.35;it.rest=restRotation(it.q);
            if (it.o && it.o.thrown){ it.o.thrown.landed = true; }
          }
        }
      } else {
        /* 落地后慢慢焦黑、停稳，不消失 */
        if (it.char < 1) it.char = Math.min(1, it.char + dt * 0.5);
        const friction=Math.exp(-6.5*dt);
        it.vx*=friction;it.vz*=friction;
        it.x+=it.vx*dt;it.z+=it.vz*dt;
        it.q.slerp(it.rest,1-Math.exp(-15*dt));
        it.y=it.baseY+supportY(it.q,it.half);
      }
      _p.set(it.x, it.y, it.z);
      _s.set(it.sx, it.sy, it.sz);
      _m4.compose(_p, it.q, _s);
      window.CONTACT3?.movable(it,_m4);
      const th=it.o?.thrown;
      if(th){
        th.x=it.x*40;th.y=it.z*40;
        th.z=Math.max(0,it.y-supportY(it.q,it.half)-it.baseY);
        th.vx=it.vx*40;th.vy=it.vz*40;th.vz=it.vy;
      }
      C0.mesh.setMatrixAt(it.slot, _m4);
      C0.dirty = true;
      if (it.char > 0){
        const k = 1 - it.char * 0.62;
        _c.setRGB(k, k * 0.94, k * 0.9);
        C0.mesh.setColorAt(it.slot, _c);
        C0.colorDirty = true;
      }
    }
    for (const k in DYN.cats){
      const C0 = DYN.cats[k];
      if (!C0) continue;
      if (C0.dirty) C0.mesh.instanceMatrix.needsUpdate = true;
      if (C0.colorDirty && C0.mesh.instanceColor) C0.mesh.instanceColor.needsUpdate = true;
      C0.dirty = false; C0.colorDirty = false;
      C0.mesh.visible = C0.items.some(Boolean);
    }
  }

  function dynClear(){
    for (let i = DYN.items.length - 1; i >= 0; i--) dynRemove(DYN.items[i]);
    DYN.items.length = 0;
    DYN.byObj = new WeakMap();
    DYN.total = 0; DYN.evicted = 0;
    for (const k in DYN.cats){
      const C0 = DYN.cats[k];
      if (!C0) continue;
      for (let i = 0; i < C0.items.length; i++) C0.items[i] = null;
      initPoolMesh(C0.mesh, C0.def.cap);
    }
  }

  /* 把下面两个工具挂到 api，供 furniture3d 复用 */
  api.hideRange = hideRange;
  api.showRange = showRange;
  api.tintRange = tintRange;

  /* =========================================================
     路灯：所有灯共用一套 InstancedMesh，能歪、能闪、能灭
     ========================================================= */
  const LAMP = {
    group: null, list: [], byObj: new WeakMap(),
    body: null, orb: null, pool: null, pts: null,
    bodyGeo: null, orbGeo: null, poolGeo: null,
    orbCol: null, poolCol: null, ptsCol: null, ptsPos: null,
    matDirty: false, colorDirty: false, t: 0
  };
  const LAMP_H = 4.2;

  function firstGeo(group){
    for (let i = 0; i < group.children.length; i++){
      const ch = group.children[i];
      if (ch.isMesh && ch.geometry && ch.geometry.attributes.position.count) return ch.geometry;
    }
    return null;
  }

  function buildLampRig(objs){
    const lamps = [];
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (o && o.kind === 'lamp') lamps.push(o);
    }
    if (!lamps.length) return null;

    const b = new Bake(); b.solid = true; b.origin(0, 0, 0);
    const H = LAMP_H;
    b.add(GEO.cyl, C.metalD, 'rough', 0, 0.11, 0, 0, 0, 0, 0.17, 0.22, 0.17);
    /* 灯杆比旧版提亮一档：夜里熄灭后仍能看出歪斜的轮廓 */
    b.add(GEO.cyl, C.metal, 'rough', 0, 0.24 + (H - 0.26) / 2, 0, 0, 0, 0, 0.062, H - 0.26, 0.062);
    b.add(GEO.box, C.metal, 'rough', 0.23, H - 0.08, 0, 0, 0, 0, 0.46, 0.06, 0.06);
    b.add(GEO.box, C.metalD, 'rough', 0.44, H - 0.18, 0, 0, 0, 0, 0.20, 0.16, 0.24);
    b.add(GEO.box, C.metalD, 'rough', 0.44, H - 0.10, 0, 0, 0, 0, 0.30, 0.04, 0.30);
    b.add(GEO.cyl, C.metalD, 'rough', 0, 0.32, 0, 0, 0, 0, 0.085, 0.10, 0.085);
    b.add(GEO.cyl, C.rust, 'rough', 0, 1.05, 0, 0, 0, 0, 0.066, 0.08, 0.066);
    b.add(GEO.cyl, C.rust, 'rough', 0, 2.45, 0, 0, 0, 0, 0.066, 0.08, 0.066);
    const g = b.finish('lampbody');
    const bodyGeo = firstGeo(g);
    if (!bodyGeo) return null;

    const body = new THREE.InstancedMesh(bodyGeo, mMetal, lamps.length);
    body.name = 'p3:lampBody';
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.frustumCulled = false; body.castShadow = true; body.receiveShadow = true;
    initPoolMesh(body, lamps.length);

    const orbGeo = new THREE.SphereGeometry(.119,12,8);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const orb = new THREE.InstancedMesh(orbGeo, orbMat, lamps.length);
    orb.name = 'p3:lampOrb';
    orb.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    orb.frustumCulled = false;

    const poolGeo = new THREE.PlaneGeometry(1, 1);
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTexture(), transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false
    });
    const pool = new THREE.InstancedMesh(poolGeo, poolMat, lamps.length);
    pool.name = 'p3:lampPool';
    pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pool.frustumCulled = false; pool.renderOrder = 2;

    const pos = new Float32Array(lamps.length * 3);
    const col = new Float32Array(lamps.length * 3);
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    const ptsMat = new THREE.PointsMaterial({
      map: glowTexture(), size: 3.0, vertexColors: true,
      transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending,
      depthWrite: false, sizeAttenuation: true, toneMapped: false
    });
    const pts = new THREE.Points(ptsGeo, ptsMat);
    pts.name = 'p3:lampGlow';
    pts.renderOrder = 4;
    pts.frustumCulled = false;

    const grp = new THREE.Group();
    grp.name = 'p3:lamps';
    grp.add(body); grp.add(orb); grp.add(pool); grp.add(pts);

    const warm = new THREE.Color(C.warm).convertSRGBToLinear();
    const poolWarm = new THREE.Color(0xffa850).convertSRGBToLinear();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < lamps.length; i++){
      const o = lamps[i];
      const sw = Number(o.w) > 0 ? Number(o.w) : 1;
      const sh = Number(o.h) > 0 ? Number(o.h) : 1;
      const cx = (Number(o.x) || 0) + sw / 2;
      const cz = (Number(o.y) || 0) + sh / 2;
      const seed = hash3((o.x | 0) * 7 + 3, (o.y | 0) * 11 + 5);
      const L = {
        o: o, i: i, x: cx, z: cz,
        yaw: 0, tiltX: 0, tiltZ: 0, tiltTX: 0, tiltTZ: 0,
        damaged: false, off: false, t: 0, phase: seed * PI * 2,
        offAt: 5 + seed * 11, k: 1, headX: cx + 0.44, headY: LAMP_H - 0.30, headZ: cz,
        warm: warm.clone(), poolWarm: poolWarm.clone()
      };
      LAMP.byObj.set(o, L);
      LAMP.list.push(L);
      body.setMatrixAt(i, zero);
      orb.setMatrixAt(i, zero);
      pool.setMatrixAt(i, zero);
      orb.setColorAt(i, warm);
      pool.setColorAt(i, poolWarm);
      col[i * 3] = warm.r; col[i * 3 + 1] = warm.g; col[i * 3 + 2] = warm.b;
    }
    body.instanceMatrix.needsUpdate = true;
    orb.instanceMatrix.needsUpdate = true;
    pool.instanceMatrix.needsUpdate = true;
    if (orb.instanceColor) orb.instanceColor.needsUpdate = true;
    if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
    ptsGeo.attributes.color.needsUpdate = true;

    LAMP.group = grp; LAMP.body = body; LAMP.orb = orb; LAMP.pool = pool; LAMP.pts = pts;
    LAMP.bodyGeo = bodyGeo; LAMP.orbGeo = orbGeo; LAMP.poolGeo = poolGeo;
    LAMP.orbCol = orb.instanceColor; LAMP.poolCol = pool.instanceColor;
    LAMP.ptsCol = ptsGeo.attributes.color; LAMP.ptsPos = ptsGeo.attributes.position;
    body.visible = true; orb.visible = true; pool.visible = true; pts.visible = true;
    LAMP.matDirty = true; LAMP.colorDirty = true;
    LAMP.update(0.016);
    return grp;
  }

  function lampCompose(L, outMat){
    _p.set(L.x, 0, L.z);
    _q.setFromEuler(_e.set(L.tiltX, L.yaw, L.tiltZ));
    _s.set(1, 1, 1);
    return outMat.compose(_p, _q, _s);
  }

  function lampFlicker(L){
    if (L.off) return 0;
    const t = L.t;
    const base = 0.72 + 0.22 * Math.cos(t * 3.1 + L.phase);
    const beat = Math.sin(t * 19.0 + L.phase * 2.3);
    let k = base + 0.08 * beat;
    /* 偶发压暗：用离散时间片产生“接触不良”的跳变 */
    const slot = Math.floor(t * 11.0 + L.phase * 7);
    const r = hash3(slot, (L.i + 3) * 13);
    if (r < 0.18) k *= 0.12;
    else if (r < 0.28) k *= 0.45;
    return Math.max(0, Math.min(1.15, k));
  }

  LAMP.damage = function(L, power){
    if (!L) return;
    power = power === undefined ? 1 : power;
    if (!L.damaged){
      L.damaged = true;
      L.t = 0;
      L.tiltTX = (hash3(L.i * 3 + 1, 7) - 0.5) * 0.30 * Math.min(1.6, 0.5 + power * 0.5);
      L.tiltTZ = (hash3(L.i * 5 + 2, 11) - 0.5) * 0.34 * Math.min(1.6, 0.5 + power * 0.5);
      L.offAt = power > 0.9 ? (2.5 + hash3(L.i, 9) * 7) : (9 + hash3(L.i, 9) * 14);
      L.off = power > 1.15 && hash3(L.i + 17, L.o ? (L.o.x | 0) : 1) < 0.55;
      LAMP.matDirty = true;
    } else {
      L.tiltTX *= 1.15;
      L.tiltTZ *= 1.15;
    }
  };

  LAMP.damageNear = function(x, z, r, power){
    for (let i = 0; i < LAMP.list.length; i++){
      const L = LAMP.list[i];
      const d = Math.hypot(L.x - x, L.z - z);
      if (d <= r + 0.7) LAMP.damage(L, power * (1 - Math.min(0.7, d / Math.max(0.1, r + 0.7)) * 0.55));
    }
  };

  LAMP.damageObj = function(o, power){
    const L = LAMP.byObj.get(o);
    if (L) LAMP.damage(L, power);
  };

  LAMP.update = function(dt){
    if (!LAMP.group) return;
    LAMP.t += dt;
    let any = false;
    for (let i = 0; i < LAMP.list.length; i++){
      const L = LAMP.list[i];
      if(L.o?.broken){
        if(!L.removed){
          L.removed=true;
          _m4.makeScale(0,0,0);
          for(const mesh of [LAMP.body,LAMP.orb,LAMP.pool])mesh.setMatrixAt(i,_m4);
          LAMP.ptsCol.array.fill(0,i*3,i*3+3);
          L.k=0;L.off=true;any=true;LAMP.colorDirty=true;
        }
        continue;
      }
      if (!L.damaged && !LAMP.matDirty) continue;
      if (L.damaged){
        L.t += dt;
        L.tiltX += (L.tiltTX - L.tiltX) * Math.min(1, dt * 3.4);
        L.tiltZ += (L.tiltTZ - L.tiltZ) * Math.min(1, dt * 3.4);
        if (!L.off && L.t >= L.offAt) L.off = true;
        L.k = lampFlicker(L);
        any = true;
      } else if (LAMP.matDirty){
        L.k = 0.94 + 0.06 * Math.cos(LAMP.t * 1.3 + L.phase);
        any = true;
      } else {
        continue;
      }
      lampCompose(L, _m4);
      LAMP.body.setMatrixAt(i, _m4);
      _v.set(0.44, LAMP_H - 0.30, 0).applyMatrix4(_m4);
      L.headX = _v.x; L.headY = _v.y; L.headZ = _v.z;
      _p.set(_v.x, _v.y, _v.z); _q.identity(); _s.set(1, 1, 1);
      _m4.compose(_p, _q, _s);
      LAMP.orb.setMatrixAt(i, _m4);
      _p.set(_v.x, 0.030, _v.z); _q.setFromEuler(_e.set(-PI / 2, 0, 0)); _s.set(7.2, 7.2, 1);
      _m4.compose(_p, _q, _s);
      LAMP.pool.setMatrixAt(i, _m4);
      const k = L.k;
      _c.copy(L.warm).multiplyScalar(k);
      LAMP.orb.setColorAt(i, _c);
      _c.copy(L.poolWarm).multiplyScalar(k * k);
      LAMP.pool.setColorAt(i, _c);
      const pa = LAMP.ptsPos.array, ca = LAMP.ptsCol.array;
      pa[i * 3] = _v.x; pa[i * 3 + 1] = _v.y; pa[i * 3 + 2] = _v.z;
      ca[i * 3] = L.warm.r * k; ca[i * 3 + 1] = L.warm.g * k; ca[i * 3 + 2] = L.warm.b * k;
      LAMP.matDirty = true; LAMP.colorDirty = true;
    }
    if (any || LAMP.matDirty){
      LAMP.body.instanceMatrix.needsUpdate = true;
      LAMP.orb.instanceMatrix.needsUpdate = true;
      LAMP.pool.instanceMatrix.needsUpdate = true;
      if (LAMP.orb.instanceColor) LAMP.orb.instanceColor.needsUpdate = true;
      if (LAMP.pool.instanceColor) LAMP.pool.instanceColor.needsUpdate = true;
      LAMP.ptsPos.needsUpdate = true;
      LAMP.ptsCol.needsUpdate = true;
    }
    LAMP.matDirty = false; LAMP.colorDirty = false;
  };

  /* =========================================================
     树：所有树共用 2 个 InstancedMesh，炸到会摇、会掉叶
     ========================================================= */
  const TREE = { group: null, list: [], trunk: null, canopy: null, t: 0 };

  // 保存全量姿态供相机射线查询。仅将视锥或阴影范围内的实例按原顺序
  // 写进绘制缓冲，保持两次绘制，树木摇动时也按实际姿态更新包围球。
  function treeBatch(mesh){
    const matrices = mesh.instanceMatrix.clone(), colors = mesh.instanceColor.clone();
    const bounds = Array.from({length: mesh.count}, () => new THREE.Sphere());
    const slots = new Int32Array(mesh.count).fill(-1);
    const cast = mesh.raycast;
    mesh.raycast = function(ray, hits){
      const count = this.count, draw = this.instanceMatrix;
      this.count = matrices.count;
      this.instanceMatrix = matrices;
      try { cast.call(this, ray, hits); }
      finally { this.instanceMatrix = draw; this.count = count; }
    };
    return {
      setMatrixAt(i, matrix){
        matrix.toArray(matrices.array, i * 16);
        const sphere = bounds[i].copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
        sphere.radius += .001;
        slots[i] = -1;
      },
      cull(view, shadow){
        let count = 0, changed = false;
        for (let i = 0; i < bounds.length; i++){
          if (view && !view.intersectsSphere(bounds[i]) && !shadow.intersectsSphere(bounds[i])){
            slots[i] = -1;
            continue;
          }
          if (slots[i] !== count){
            mesh.instanceMatrix.copyAt(count, matrices, i);
            mesh.instanceColor.copyAt(count, colors, i);
            slots[i] = count;
            changed = true;
          }
          count++;
        }
        mesh.count = count;
        if (changed){
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        }
      }
    };
  }

  api.cullTrees = function(view, shadow){
    if (!TREE.group || !TREE.group.parent?.visible) return;
    TREE.trunk.cull(view, shadow);
    TREE.canopy.cull(view, shadow);
  };

  function buildTreeRig(objs){
    const trees = [];
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (o && o.kind === 'tree') trees.push(o);
    }
    if (!trees.length) return null;

    const bt = new Bake(); bt.solid = true; bt.origin(0, 0, 0);
    const trunkShape=FORM3.loft('y',[
      [0,.199,.183],[.073,.168,.153],[.165,.139,.14],[.34,.11,.11,.01],
      [.91,.098,.1,.017,-.015],[1.67,.087,.09,-.018,-.016],
      [2.28,.076,.08,-.025,.019],[2.83,.063,.064,.07,.011],[3.68,.024,.027,.12]
    ],12);
    bt.add(trunkShape,C.woodD,'rough',0,0,0);
    for(let i=0;i<7;i++){
      const a=i*2.3999,c=Math.cos(a),s=Math.sin(a),y=1.8+i*.169;
      const v=(r,h,b=0)=>new THREE.Vector3(c*r-s*b,h,s*r+c*b);
      const branch=FORM3.tube([v(0,y),v(.21,y+.32),v(.47,y+.51,.06),
        v(.683,y+.776,.126),v(.875,y+1.223,.219)],[.062,.054,.045,.028,.01],7);
      bt.add(branch,i%3?C.woodD:0x563d2b,'rough');
      bt.add(FORM3.tube([v(.446,y+.49,.05),v(.57,y+.78,-.14),v(.654,y+1,-.24)],
        [.035,.021,.009],6),C.woodD,'rough');
      bt.add(FORM3.tube([v(.071,.136),v(.142,.068),v(.26,.022),v(.395,.007)],
        [.057,.054,.029,.005],7),C.woodD,'rough');
    }
    const gt = bt.finish('treebody');
    const trunkGeo = firstGeo(gt);

    const bc = new Bake(); bc.solid = true; bc.origin(0, 0, 0);
    const cols = [C.greenD, C.green, C.greenL, C.leaf, C.green];
    for(let i=0;i<12;i++){
      const a=i*2.3999,ring=i<7;
      const dist=ring?.69+hash3(i,8)*.19:.22+hash3(i,6)*.32;
      const size=ring?.594+hash3(i,7)*.16:.711;
      bc.add(leafyCrown(i%2),cols[(i+2)%cols.length],'rough',
        Math.cos(a)*dist,(ring?3.29:3.96)+hash3(i,11)*.41,Math.sin(a)*dist,
        i*.21,a,0,size*1.13,size*.972,size);
    }
    bc.add(leafyCrown(1),0x517543,'rough',-.04,4.353,0,0,.43,0,.758,.689,.65);
    const gc = bc.finish('treecanopy');
    const canopyGeo = firstGeo(gc);
    if (!trunkGeo || !canopyGeo) return null;

    const trunk = new THREE.InstancedMesh(trunkGeo, mWood, trees.length);
    trunk.name = 'p3:treeTrunk';
    trunk.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    trunk.frustumCulled = false; trunk.castShadow = true; trunk.receiveShadow = false;
    initPoolMesh(trunk, trees.length);

    const canopy = new THREE.InstancedMesh(canopyGeo, mLeaves, trees.length);
    canopy.name = 'p3:treeCanopy';
    canopy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    canopy.frustumCulled = false; canopy.castShadow = true; canopy.receiveShadow = false;
    initPoolMesh(canopy, trees.length);

    const grp = new THREE.Group(); grp.name = 'p3:trees';
    grp.add(trunk); grp.add(canopy);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < trees.length; i++){
      const o = trees[i];
      const sw = Number(o.w) > 0 ? Number(o.w) : 1;
      const sh = Number(o.h) > 0 ? Number(o.h) : 1;
      const T = {
        o: o, i: i, x: (Number(o.x) || 0) + sw / 2, z: (Number(o.y) || 0) + sh / 2,
        s: 0.86 + hash3((o.x | 0) + 3, (o.y | 0) + 9) * 0.30,
        yaw: hash3((o.x | 0) + 7, (o.y | 0) + 1) * PI * 2,
        amp: 0, t: 0, phase: hash3(i, 5) * PI * 2
      };
      TREE.list.push(T);
      trunk.setMatrixAt(i, zero); canopy.setMatrixAt(i, zero);
      _c.setRGB(0.92 + hash3(i, 2) * 0.16, 0.92 + hash3(i, 4) * 0.16, 0.92 + hash3(i, 6) * 0.14);
      canopy.setColorAt(i, _c);
    }
    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    trunk.visible = true; canopy.visible = true;
    TREE.group = grp; TREE.trunk = treeBatch(trunk); TREE.canopy = treeBatch(canopy);
    TREE.t = 0;
    TREE.update(0.016, 0);
    return grp;
  }

  function treeMatrix(T, shake, outMat){
    _p.set(T.x, 0, T.z);
    _q.setFromEuler(_e.set(shake * 0.70, T.yaw + shake * 0.22, shake * 0.52));
    _s.set(T.s, T.s, T.s);
    return outMat.compose(_p, _q, _s);
  }

  TREE.shakeNear = function(x, z, r, power){
    for (let i = 0; i < TREE.list.length; i++){
      const T = TREE.list[i];
      const d = Math.hypot(T.x - x, T.z - z);
      if (d <= r + 1.0){
        const k = 1 - Math.min(1, d / Math.max(0.1, r + 1.0));
        const wasStill = T.amp <= 0.002;
        T.amp = Math.min(0.24, T.amp + 0.06 + k * 0.14 * Math.min(1.3, power || 1));
        if (wasStill) T.t = 0;
        const n = 2 + Math.round(k * 5);
        emitBits(T.x + (hash3(i, 7) - 0.5) * 0.8, 3.78, T.z + (hash3(i, 9) - 0.5) * 0.8, n, {
          colors: [0x2f4a26, 0x3f5f2e, 0x557338, 0x2a3f22],
          speed: 1.4, up: 0.35, size: 0.045, life: 7
        });
      }
    }
  };

  TREE.update = function(dt, wind){
    if (!TREE.group || !TREE.list.length) return;
    let cam = null;
    try { cam = (typeof R3 !== 'undefined' && R3.camera) ? R3.camera.position : null; } catch (e){}
    let any = false;
    for (let i = 0; i < TREE.list.length; i++){
      const T = TREE.list[i];
      /* 镜头钻进树冠下方：只把这一棵的 canopy 缩到 0，树干保留；
         离开后恢复。每帧只对状态变化的实例重写矩阵。 */
      const dist = cam ? Math.hypot(cam.x - T.x, cam.z - T.z) : 999;
      const hideCam=!!T.o?.broken || !!(cam && cam.y>2.56*T.s && cam.y<4.83*T.s && dist<1.56*T.s);
      const hideTrunk=!!T.o?.broken || !!(cam && dist < .096*T.s && cam.y < 3.5*T.s);
      const changed = (!!T.hideCam !== hideCam) || (!!T.hideTrunk !== hideTrunk);
      T.hideCam = hideCam;
      T.hideTrunk = hideTrunk;
      if (!changed && T.amp <= 0.0005 && T._vis) continue;
      T._vis = true;
      T.t += dt;
      T.amp *= Math.exp(-dt * 2.4);
      if (T.amp < 0.002) T.amp = 0;
      const gust = wind ? Math.min(0.035, Math.hypot(wind.x || 0, wind.y || 0) * 0.004) : 0;
      const shake = T.amp > 0
        ? (Math.sin(T.t * 8.2 + T.phase) * T.amp + gust * Math.sin(T.t * 1.7 + T.phase) * Math.min(1, T.amp * 8))
        : 0;
      if (hideTrunk){
        _m4.makeScale(0, 0, 0);
        TREE.trunk.setMatrixAt(i, _m4);
      } else {
        treeMatrix(T, shake, _m4);
        TREE.trunk.setMatrixAt(i, _m4);
      }
      if (hideCam){
        _m4.makeScale(0, 0, 0);
        TREE.canopy.setMatrixAt(i, _m4);
      } else {
        _p.set(T.x, 0, T.z);
        _q.setFromEuler(_e.set(shake * 0.92, T.yaw + shake * 0.30, shake * 0.70));
        _s.set(T.s * (1 + Math.abs(shake) * 0.10), T.s, T.s * (1 + Math.abs(shake) * 0.10));
        _m4.compose(_p, _q, _s);
        TREE.canopy.setMatrixAt(i, _m4);
      }
      any = true;
    }
    // 独立模型预览页没有主场景的渲染回调。
    if (any && (typeof R3 === 'undefined' || SCENE !== R3.scene)){
      TREE.trunk.cull();
      TREE.canopy.cull();
    }
  };

  /* =========================================================
     街边立式招牌：MAP 里没有 sign 物件，但“招牌摇摆”需要一个
     真的能动的东西。这里在人行道空地生成 8~12 块自发光招牌，
     共用 1 个 InstancedMesh；爆点/大风只改矩阵。
     ========================================================= */
  const SIGNS = { group: null, list: [], mesh: null, geo: null, t: 0, total: 0 };

  function buildSignRig(objs){
    if (typeof MAP === 'undefined' || !MAP[0] || !MAP[0].free) return null;
    const grid = MAP[0].grid;
    const free = MAP[0].free;
    const chosen = [];
    const freeSet = new Set();
    for (let i = 0; i < free.length; i++) freeSet.add(free[i].x + ',' + free[i].y);
    const valid = (f) => {
      if (!f || f.x < 5 || f.y < 5 || f.x > COLS - 6 || f.y > ROWS - 6) return false;
      if (!freeSet.has(f.x + ',' + f.y)) return false;
      const ch = (grid[f.y] || [])[f.x];
      if (ch !== 'y' && ch !== 'c' && ch !== 't') return false;
      for (let k = 0; k < chosen.length; k++){
        if (Math.hypot(chosen[k].x - f.x, chosen[k].y - f.y) < 4.5) return false;
      }
      for (let k = 0; k < objs.length; k++){
        const o = objs[k];
        if (!o) continue;
        if (Math.abs((Number(o.x) || 0) + 0.5 - f.x) < 1.6 &&
            Math.abs((Number(o.y) || 0) + 0.5 - f.y) < 1.6) return false;
      }
      return true;
    };
    /* 每个街区先保证一块：爆点落在任意街角附近都能看到招牌摇摆 */
    if (typeof CITY !== 'undefined' && CITY.blocksX && CITY.blocksY){
      for (let bi = 0; bi < CITY.blocksX.length; bi++){
        for (let bj = 0; bj < CITY.blocksY.length; bj++){
          const bx = CITY.blocksX[bi], by = CITY.blocksY[bj];
          const cand = [
            { x: bx[0], y: by[0] }, { x: bx[1], y: by[0] },
            { x: bx[0], y: by[1] }, { x: bx[1], y: by[1] },
            { x: bx[0] + 1, y: by[0] }, { x: bx[1] - 1, y: by[1] },
            { x: bx[0], y: by[0] + 1 }, { x: bx[1], y: by[1] - 1 },
            { x: bx[0], y: by[0] - 1 }, { x: bx[1], y: by[1] + 1 }
          ];
          for (let k = 0; k < cand.length; k++){
            const f = cand[(k + bi + bj) % cand.length];
            if (valid(f)){ chosen.push(f); break; }
          }
        }
      }
    }
    /* 再补一些散点，让长街中段也有招牌 */
    for (let i = 0; i < free.length && chosen.length < 26; i++){
      const f = free[i];
      if (hash3(f.x * 7 + 3, f.y * 11 + 5) > 0.22) continue;
      if (valid(f)) chosen.push(f);
    }
    if (!chosen.length) return null;

    const b = new Bake(); b.solid = true; b.origin(0, 0, 0);
    try { STREET.sign(new Kit(b, 1, 1, { x: 0, y: 0, w: 1, h: 1 })); }
    catch (e){ return null; }
    const geo = firstGeo(b.finish('signrig'));
    if (!geo) return null;

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, side: THREE.FrontSide
    });
    const mesh = new THREE.InstancedMesh(geo, mat, chosen.length);
    mesh.name = 'p3:signSway';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = false; mesh.receiveShadow = false;
    initPoolMesh(mesh, chosen.length);
    mesh.visible = true;

    const grp = new THREE.Group(); grp.name = 'p3:signs';
    grp.add(mesh);
    SIGNS.list.length = 0;
    for (let i = 0; i < chosen.length; i++){
      const f = chosen[i];
      const seed = hash3(f.x * 3 + 1, f.y * 5 + 2);
      SIGNS.list.push({
        x: f.x + 0.5, z: f.y + 0.5,
        yaw: (seed * 4 | 0) * PI / 2 + (seed - 0.5) * 0.25,
        amp: 0, t: 0, phase: seed * PI * 2,
        base: 0.0
      });
    }
    SIGNS.mesh = mesh; SIGNS.geo = geo; SIGNS.group = grp; SIGNS.total = chosen.length;
    SIGNS.update(0.016, 0, true);
    return grp;
  }

  SIGNS.shakeNear = function(x, z, r, power){
    if (!SIGNS.list.length) return;
    let hit = 0;
    for (let i = 0; i < SIGNS.list.length; i++){
      const s = SIGNS.list[i];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d <= r + 0.9){
        const k = 1 - Math.min(1, d / Math.max(0.1, r + 0.9));
        s.amp = Math.min(0.34, s.amp + 0.08 + k * 0.24 * Math.min(1.5, power || 1));
        s.t = 0;
        hit++;
      }
    }
    /* 冲击波也会传到最近的招牌：哪怕爆点边上没有立牌，
       最近的两块也该轻轻晃一下，不能“炸完招牌纹丝不动” */
    if (!hit){
      let a = null, b = null, da = 1e9, db = 1e9;
      for (let i = 0; i < SIGNS.list.length; i++){
        const s = SIGNS.list[i];
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < da){ b = a; db = da; a = s; da = d; }
        else if (d < db){ b = s; db = d; }
      }
      if (a && da < 26){ a.amp = Math.min(0.22, a.amp + 0.045 + 0.02 * Math.min(1.5, power || 1)); a.t = 0; }
      if (b && db < 26){ b.amp = Math.min(0.18, b.amp + 0.030 + 0.014 * Math.min(1.5, power || 1)); b.t = 0; }
    }
  };

  SIGNS.update = function(dt, wind, force){
    if (!SIGNS.mesh || !SIGNS.list.length) return;
    const ws = wind ? Math.hypot(wind.x || 0, wind.y || 0) : 0;
    const gust = Math.min(0.10, ws * 0.010);
    let any = false;
    for (let i = 0; i < SIGNS.list.length; i++){
      const s = SIGNS.list[i];
      if (!force && s.amp < 0.0004 && gust < 0.003) continue;
      s.t += dt;
      s.amp *= Math.exp(-dt * 0.75);
      if (s.amp < 0.0003) s.amp = 0;
      const swing = Math.sin(s.t * 5.4 + s.phase) * s.amp +
                    Math.sin(s.t * 1.6 + s.phase * 1.7) * gust;
      _p.set(s.x, 0, s.z);
      _q.setFromEuler(_e.set(swing * 0.75, s.yaw, swing * 0.52));
      _s.set(1, 1, 1);
      _m4.compose(_p, _q, _s);
      SIGNS.mesh.setMatrixAt(i, _m4);
      any = true;
    }
    if (any) SIGNS.mesh.instanceMatrix.needsUpdate = true;
  };

  SIGNS.stats = function(){
    let shaking = 0;
    for (let i = 0; i < SIGNS.list.length; i++) if (SIGNS.list[i].amp > 0.0004) shaking++;
    return { total: SIGNS.total, shaking: shaking };
  };

  /* =========================================================
     爆点：路灯/树/招牌/地面焦痕/水花
     ========================================================= */
  let SCORCH_SEEN = new WeakSet();
  let BLAST_SEEN = new Set();
  let HANDLED = new WeakMap();
  let CHAR = new WeakMap();
  const SCAN = { t: 0, fireT: 0, broken: 0, thrown: 0, sway: 0, charred: 0, blasts: 0 };

  function rMeters(R){
    if (!(Number(R) > 0)) return 1.6;
    return Number(R) > 12 ? Number(R) / 40 : Number(R);
  }

  function streetCenter(o){
    const w = Number(o.w) > 0 ? Number(o.w) : 1;
    const h = Number(o.h) > 0 ? Number(o.h) : 1;
    return { x: (Number(o.x) || 0) + w / 2, z: (Number(o.y) || 0) + h / 2, w: w, h: h };
  }

  function hideStreetObj(o){
    if (!STREET_GROUP) return false;
    let ok = hideRange(STREET_GROUP, o);
    if(ok)window.CONTACT3?.remove(o);
    const lid = LIDS.get(o);
    if (lid) lid.visible = false;
    return ok;
  }

  function debrisPalette(kind){
    if (kind === 'sign' || kind === 'traffic') return [0xff5f7a, 0x59e0c0, 0xffc07a, 0x6a6a72];
    if (kind === 'crate' || kind === 'box' || kind === 'junk' || kind === 'fence' || kind === 'bench' || kind === 'table' || kind === 'chair' || kind === 'stool')
      return [0x7a5836, 0x9c7a4e, 0x4a3520, 0x8a6a44];
    if (kind === 'trash' || kind === 'bin' || kind === 'barrel' || kind === 'hydrant' || kind === 'cart')
      return [0x7a7e86, 0x3a3d44, 0x8a4f34, 0x9a342e];
    return [0x8a8880, 0x5e5c56, 0xaaa69a, 0x6a3f32];
  }

  function spawnObjectFx(o, blast, thrown){
    const c = streetCenter(o);
    const pal = debrisPalette(o.kind);
    const n = thrown ? 7 : 5;
    emitBits(c.x, 0.20, c.z, n, { colors: pal, speed: 2.6, up: 2.2, size: 0.075 });
    if (blast) emitSplash(c.x, c.z, 1.0, blast.power || 1);
    if (o.kind === 'sign' || o.kind === 'traffic'){
      emitBits(c.x, 1.2, c.z, 8, { colors: pal, speed: 3.0, up: 2.8, size: 0.06 });
    }
  }

  function handleBroken(o, blast){
    if (!o || HANDLED.get(o)) return;
    const st = HANDLED.get(o) || {};
    if (st.broken) return;
    st.broken = true; HANDLED.set(o, st);
    const hid = hideStreetObj(o);
    const c = streetCenter(o);
    const lightKinds = { crate:1, box:1, junk:1, fence:1 };
    const dKinds = { bench:1, trash:1, bin:1, barrel:1, sign:1, traffic:1, planter:1, hydrant:1, cone:1, cart:1 };
    if (dKinds[o.kind]){
      dynSpawn(o, {
        x: c.x, z: c.z, baseY: 0,
        vx: (hash3((o.x | 0) + 1, (o.y | 0) + 7) - 0.5) * 1.8,
        vz: (hash3((o.x | 0) + 5, (o.y | 0) + 3) - 0.5) * 1.8,
        vy: 0.8 + hash3(o.x | 0, o.y | 0) * 1.6,
        spin: (hash3(o.x | 0, o.y | 0) - 0.5) * 7,
        bx: c.x, bz: c.z
      });
    }
    spawnObjectFx(o, blast, false);
    SCAN.broken++;
  }

  function handleThrown(o, blast){
    if (!o) return;
    const st = HANDLED.get(o) || {};
    if (st.thrown) return;
    st.thrown = true; HANDLED.set(o, st);
    hideStreetObj(o);
    const c = streetCenter(o);
    /* 木箱/围栏这类：直接炸成木片，不生成一整块飞出去的箱子 */
    if (!(o.kind === 'crate' || o.kind === 'box' || o.kind === 'junk' || o.kind === 'fence')){
      dynSpawn(o, {
        x: c.x, z: c.z, baseY: 0,
        vx: 1.0, vz: 1.0, vy: 2.6,
        spin: 3.0, bx: c.x, bz: c.z
      });
    }
    spawnObjectFx(o, blast, true);
    SCAN.thrown++;
  }

  function noteBlastVisual(b){
    if (!b) return;
    const x = (Number(b.x) || 0) / 40;
    const z = (Number(b.y) || 0) / 40;
    const R = rMeters(b.R);
    const power = Number(b.power) || 1;
    SCAN.blasts++;
    LAMP.damageNear(x, z, R, power);
    TREE.shakeNear(x, z, R, power);
    SIGNS.shakeNear(x, z, R, power);
    /* 招牌先摇起来：不要求 broken，纯装饰件，按爆点半径判定 */
    try {
      const objs = (typeof MAP !== 'undefined' && MAP[0] && MAP[0].objs) || [];
      for (let i = 0; i < objs.length; i++){
        const o = objs[i];
        if (!o || (o.kind !== 'sign' && o.kind !== 'traffic')) continue;
        if (HANDLED.get(o) && HANDLED.get(o).sway) continue;
        const c = streetCenter(o);
        if (Math.hypot(c.x - x, c.z - z) > R * 0.95 + 0.6) continue;
        const st = HANDLED.get(o) || {};
        st.sway = true; HANDLED.set(o, st);
        hideStreetObj(o);
        dynSpawn(o, { x: c.x, z: c.z, baseY: 0, mode: 'sway', swayAmp: 0.12 + Math.min(0.22, power * 0.08), bx: x, bz: z });
        SCAN.sway++;
      }
    } catch (e){}
    /* 中心地面焦痕 + 水花 */
    addGroundDecal(x, z, Math.max(0.8, R * 0.55), 0xffffff);
    if (api._wet > 0.10) emitSplash(x, z, Math.max(0.8, R * 0.7), power);
    emitBits(x, 0.18, z, 4 + Math.round(Math.min(6, R * 1.3)), {
      colors: [0x8a8880, 0x5e5c56, 0x2a2724, 0x9a8a76],
      speed: 2.0 + power * 0.8, up: 2.4 + power * 0.8, size: 0.07
    });
  }

  function pollBlasts(){
    let list = null;
    try { list = (typeof G !== 'undefined' && G.blasts) || null; } catch (e){}
    if (!list || !list.length) return;
    let maxT = api._lastBlastT || 0;
    for (let i = 0; i < list.length; i++){
      const b = list[i];
      if (!b) continue;
      const key = (b.id !== undefined && b.id !== null) ? ('i' + b.id) : b;
      if (BLAST_SEEN.has(key)) continue;
      BLAST_SEEN.add(key);
      if (b.t !== undefined) maxT = Math.max(maxT, b.t);
      if (b.floor !== undefined && b.floor !== 0) continue;
      noteBlastVisual(b);
    }
    if (BLAST_SEEN.size > 160) BLAST_SEEN = new Set();
    if (maxT > (api._lastBlastT || 0)) api._lastBlastT = maxT;
  }

  function pollScorch(){
    let list = null;
    try { list = (typeof G !== 'undefined' && G.scorch) || null; } catch (e){}
    if (!list || !list.length) return;
    for (let i = 0; i < list.length; i++){
      const s = list[i];
      if (!s || SCORCH_SEEN.has(s)) continue;
      SCORCH_SEEN.add(s);
      if (s.floor !== undefined && s.floor !== 0) continue;
      const x = (Number(s.x) || 0) / 40;
      const z = (Number(s.y) || 0) / 40;
      const r = rMeters(s.r);
      addGroundDecal(x, z, Math.max(0.7, r * 0.7), 0xffffff);
    }
  }

  function scanStreetObjects(dt){
    SCAN.t += dt;
    if (SCAN.t < 0.12) return;
    SCAN.t = 0;
    let objs = null;
    try { objs = (typeof MAP !== 'undefined' && MAP[0] && MAP[0].objs) || null; } catch (e){}
    if (!objs) return;
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (!o || !o.kind) continue;
      if (F3_OWNED.has(o.kind)) continue;
      if (o.kind === 'lamp'){
        if (o.broken || o.thrown) LAMP.damageObj(o, 1.2);
        continue;
      }
      if (o.kind === 'tree'){
        if (o.hitFlash > 0){
          o.hitFlash = 0;
          if (!o.broken) TREE.shakeNear(o.x+.5,o.y+.5,.7,.63);
        }
        continue;
      }
      if (o.thrown && !(HANDLED.get(o) && HANDLED.get(o).thrown)) handleThrown(o, null);
      if (o.broken && !(HANDLED.get(o) && HANDLED.get(o).broken)) handleBroken(o, null);
    }
  }

  function scanFires(dt){
    SCAN.fireT += dt;
    if (SCAN.fireT < 0.30) return;
    SCAN.fireT = 0;
    let fires = null, objs = null;
    try { fires = (typeof G !== 'undefined' && G.fires) || null; } catch (e){}
    try { objs = (typeof MAP !== 'undefined' && MAP[0] && MAP[0].objs) || null; } catch (e){}
    if (!fires || !fires.length || !objs) return;
    const wet = clamp01(api._wet);
    const snow = clamp01(api._snow);
    if (wet > 0.55 || snow > 0.25) return;   // 雨/雪真的压住烧黑进度
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (!o || !o.kind || F3_OWNED.has(o.kind) || o.kind === 'lamp' || o.kind === 'tree') continue;
      if (HANDLED.get(o) && HANDLED.get(o).broken) continue;
      const c = streetCenter(o);
      let near = false;
      for (let k = 0; k < fires.length; k++){
        const f = fires[k];
        if (!f || f.scope!=='street'||Math.abs(f.base)>.55) continue;
        if (Math.hypot((f.x || 0) / 40 - c.x, (f.y || 0) / 40 - c.z) < 1.9){ near = true; break; }
      }
      if (!near) continue;
      const old = CHAR.get(o) || 0;
      if (old >= 1) continue;
      const nv = Math.min(1, old + 0.075);
      CHAR.set(o, nv);
      tintRange(STREET_GROUP, o, Math.pow(0.62, nv - old));
      SCAN.charred++;
    }
  }

  function updateOverhangs(){
    if (!OVERHANG_ITEMS.length || !STREET_GROUP) return;
    let cam = null;
    try { cam = (typeof R3 !== 'undefined' && R3.camera) ? R3.camera.position : null; } catch (e){}
    if (!cam) return;
    for (let i = 0; i < OVERHANG_ITEMS.length; i++){
      const it = OVERHANG_ITEMS[i];
      const dx = Math.abs(cam.x - it.x), dz = Math.abs(cam.z - it.z);
      const inXZ = dx < it.hw + 0.45 && dz < it.hd + 0.45;
      /* 镜头在悬挑物下方 0.75m 内：临时藏掉这块，离开后恢复 */
      const under = cam.y < it.y + 0.75 && cam.y > it.y - 1.6;
      const near = inXZ && under;
      if (near && !it.hidden){
        if (hideRange(STREET_GROUP, it.key)) it.hidden = true;
      } else if (!near && it.hidden){
        const far = cam.y > it.y + 1.0 || dx > it.hw + 0.95 || dz > it.hd + 0.95;
        if (far && showRange(STREET_GROUP, it.key)) it.hidden = false;
      }
    }
  }

  /* ---------- 对外效果接口 ---------- */
  api.wallDecal = function(x, y, z, ry, scale, power, tint){
    ensureDecal();
    const s = scale || 1.1;
    return addDecal(x, y, z, 0, ry, 0, s, s * 0.9, tint);
  };
  api.hideDecal = function(slot){
    if (!DECAL.mesh || slot === undefined || slot < 0) return;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    DECAL.mesh.setMatrixAt(slot, m);
    DECAL.mesh.instanceMatrix.needsUpdate = true;
  };
  api.groundDecal = function(x, z, r, tint, y){
    return addGroundDecal(x, z, r, tint, y);
  };
  api.emitBits = emitBits;
  api.emitGlass = emitGlass;
  api.emitSplash = emitSplash;
  api.dynSpawn = dynSpawn;
  api.dynClear = dynClear;
  api.dynStats = function(){
    let landed = 0, charred = 0;
    for (let i = 0; i < DYN.items.length; i++){ if (DYN.items[i].landed) landed++; if (DYN.items[i].char >= 1) charred++; }
    return { active: DYN.items.length, max: DYN_CAP, total: DYN.total, evicted: DYN.evicted, landed: landed, charred: charred, cats: Object.keys(DYN.cats) };
  };
  api.lampStats = function(){
    let damaged = 0, off = 0;
    for (let i = 0; i < LAMP.list.length; i++){ if (LAMP.list[i].damaged) damaged++; if (LAMP.list[i].off) off++; }
    return { total: LAMP.list.length, damaged: damaged, off: off };
  };
  api.treeStats = function(){
    let shaking = 0, hiddenCam = 0, hiddenTrunk = 0;
    for (let i = 0; i < TREE.list.length; i++){
      if (TREE.list[i].amp > 0.002) shaking++;
      if (TREE.list[i].hideCam) hiddenCam++;
      if (TREE.list[i].hideTrunk) hiddenTrunk++;
    }
    return { total: TREE.list.length, shaking: shaking, hiddenCam: hiddenCam, hiddenTrunk: hiddenTrunk };
  };
  api.treeList = function(){
    let cam = null;
    try { cam = (typeof R3 !== 'undefined' && R3.camera) ? R3.camera.position : null; } catch (e){}
    return TREE.list.map(function(T){
      return { x: +T.x.toFixed(2), z: +T.z.toFixed(2), s: +T.s.toFixed(2), d: cam ? +Math.hypot(cam.x - T.x, cam.z - T.z).toFixed(2) : null, hideCam: !!T.hideCam, hideTrunk: !!T.hideTrunk };
    }).sort(function(a,b){ return (a.d===null?999:a.d) - (b.d===null?999:b.d); });
  };
  api.signList = function(){
    return SIGNS.list.map(s => ({ x: +s.x.toFixed(2), z: +s.z.toFixed(2), amp: +s.amp.toFixed(3) }));
  };
  api.fxStats = function(){
    let bits = 0, glass = 0, splash = 0;
    for (let i = 0; i < BITS.cap; i++) if (BITS.items[i]) bits++;
    for (let i = 0; i < GLASS.cap; i++) if (GLASS.items[i]) glass++;
    for (let i = 0; i < SPLASH.cap; i++) if (SPLASH.items[i]) splash++;
    return { decals: DECAL.n, ground: GROUND.n, bits: bits, glass: glass, splash: splash };
  };
  api.stats = function(){
    return {
      broken: SCAN.broken, thrown: SCAN.thrown, sway: SCAN.sway + SIGNS.stats().shaking, charred: SCAN.charred,
      blasts: SCAN.blasts, lastBlastT: api._lastBlastT || 0,
      overhangs: { total: OVERHANG_ITEMS.length, hidden: OVERHANG_ITEMS.filter(function(o){ return o.hidden; }).length },
      dyn: api.dynStats(), lamps: api.lampStats(), trees: api.treeStats(), signs: SIGNS.stats(),
      fx: api.fxStats(),
      wetness: clamp01(api._wet), snow: clamp01(api._snow)
    };
  };


  const STREET_SET = {};
  for (const k in STREET) if (k !== '__fallback') STREET_SET[k] = true;

  /* 这些种类由 furniture3d 负责，街景不要重复建 */
  const F3_OWNED = new Set([
    'bed','wardrobe','desk','rug','counter','cabinet','fridge','island','tub','sink',
    'stairs','pipe','sofa','tv','coffee','table','chair','stool','jar','boxes',
    'atticShelf','atticChest','trunk','beam','rail','hole','shelf','counter2',
    'freezer','escalator','stove','hood','basin','toilet','washer','bathmat',
    'mirror','armchair','bookshelf','sideboard','plantbig','plantlittle','books',
    'papers','frame','lampitem','nightstand','diningtable','bunk','toybox','deskL',
    'whiteboard','shoerack','coatrack','bike','laundrybasket','cradle','clock',
    'dish','easel','bin'
  ]);

  api.buildStreet = function(scene){
    SCENE = scene;
    const bake = new Bake();
    LIDS = new WeakMap();
    HANDLED = new WeakMap();
    CHAR = new WeakMap();
    SCORCH_SEEN = new WeakSet();
    BLAST_SEEN = new Set();
    SCAN.t = 0; SCAN.fireT = 0; SCAN.broken = 0; SCAN.thrown = 0;
    SCAN.sway = 0; SCAN.charred = 0; SCAN.blasts = 0;
    api._lastBlastT = 0;
    DYN.byObj = new WeakMap();
    GROUND.head = 0; GROUND.n = 0;
    if (GROUND.mesh) initPoolMesh(GROUND.mesh, GROUND.cap);
    dynClear();
    LAMP.list.length = 0; LAMP.byObj = new WeakMap(); LAMP.group = null;
    TREE.list.length = 0; TREE.group = null;
    SIGNS.list.length = 0; SIGNS.mesh = null; SIGNS.group = null; SIGNS.total = 0;
    OVERHANG_ITEMS = [];

    let objs = [];
    try { objs = (typeof MAP !== 'undefined' && MAP[0] && MAP[0].objs) || []; }
    catch (e){ objs = []; }

    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (!o || !o.kind) continue;
      if (F3_OWNED.has(o.kind)) continue;
      /* 路灯和树改成 InstancedMesh 独立 rig：能歪、能闪、能摇、能掉叶 */
      if (o.kind === 'lamp' || o.kind === 'tree') continue;
      const w = Number(o.w), h = Number(o.h);
      const sw = w > 0 ? w : 1, sh = h > 0 ? h : 1;
      bake.origin((Number(o.x) || 0) + sw / 2, 0, (Number(o.y) || 0) + sh / 2);
      bake.beginObj(o);
      const fn = STREET[o.kind] || STREET.__fallback;
      const opts = Object.assign({}, o, LID[o.kind] ? { _hinged: 1 } : null);
      try { fn(new Kit(bake, sw, sh, opts)); }
      catch (e){ try { STREET.__fallback(new Kit(bake, sw, sh, opts)); } catch (e2){} }
      bake.endObj();
    }
    bake.origin(0, 0, 0);
    const group = bake.finish('street');
    STREET_GROUP = group;
    /* 盖子必须挂在一个能独立旋转的 Group 上：draw call 只多 1 个/桶 */
    for (let i = 0; i < objs.length; i++){
      const o = objs[i];
      if (!o || !LID[o.kind] || F3_OWNED.has(o.kind)) continue;
      try { buildStreetLid(group, o); } catch (e){}
    }
    /* 路灯 / 树：各 4 / 2 个 InstancedMesh，挂在 street 组下（进屋一起隐藏） */
    try {
      const lampRig = buildLampRig(objs);
      if (lampRig) group.add(lampRig);
    } catch (e){}
    try {
      const treeRig = buildTreeRig(objs);
      if (treeRig) group.add(treeRig);
    } catch (e){}
    try {
      const signRig = buildSignRig(objs);
      if (signRig) group.add(signRig);
    } catch (e){}
    group.userData.bake = bake;
    api._lastBake = bake;
    return group;
  };

  /* 单个道具（预览 / 外部调用） */
  api.propMesh = function(kind, w, h, opts){
    const o = opts || {};
    const bake = new Bake();
    bake.origin(0, 0, 0);
    const sw = Number(w) > 0 ? Number(w) : 1;
    const sh = Number(h) > 0 ? Number(h) : 1;
    const fn=STREET[kind]||STREET.__fallback;
    bake.collider={...o,kind,w:sw,h:sh};
    fn(new Kit(bake,sw,sh,bake.collider));
    return bake.finish('prop:'+kind);
  };

  /* 供 furniture3d 在阁楼层复用街景道具（花盆/木箱等） */
  api.buildInto = function(bake, kind, w, h, o){
    const sw = Number(w) > 0 ? Number(w) : 1;
    const sh = Number(h) > 0 ? Number(h) : 1;
    const fn = STREET[kind] || STREET.__fallback;
    fn(new Kit(bake, sw, sh, o));
  };

  api.isStaticKind = function(kind){
    return !!STREET_SET[kind] || !F3_OWNED.has(kind);
  };

  /* 按 MAP 里的 obj 取可动盖：没有盖的物件返回 null */
  api.anim = function(obj){
    return obj ? (ANIM.get(obj) || null) : null;
  };

  api.lampState = o=>LAMP.byObj.get(o);
  api.update = function(dt){
    dt = Number(dt);
    if (!isFinite(dt) || dt <= 0) dt = 0.016;
    if (dt > 0.1) dt = 0.1;
    api.t = (api.t || 0) + dt;

    /* 天气：湿地面反光 / 雪 / 风。只读 G.weather，不改模拟层 */
    try {
      const w = (typeof G !== 'undefined' && G.weather) || null;
      api._wet = clamp01(w && w.wetness);
      api._snow = clamp01(w && (w.snowCover !== undefined ? w.snowCover : w.snow));
      api._wind = (w && w.wind) || { x: 0, y: 0 };
      api._windSpeed = (w && w.windSpeed) || 0;
    } catch (e){ api._wet = 0; api._snow = 0; api._wind = { x: 0, y: 0 }; }
    const wind = api._wind;
    const wet = api._wet || 0;

    /* 霓虹/灯箱呼吸：幅度压到 ~3%；湿夜地面溢光更强 */
    const k = Math.sin(api.t * 1.35);
    if (mEmit) mEmit.color.setScalar(0.968 + 0.032 * k);
    const lamps=window.DAY3?.view.lamps??1;
    const spill=Tide.rtLighting?.28:1;
    if (mPool) mPool.opacity = spill* (0.66 + 0.05 * k + wet * 0.08)*(.12+.88*lamps);
    if (mSpill) mSpill.opacity = spill*(0.38 + 0.05 * k + wet * 0.06)*lamps;
    if(LAMP.group){
      LAMP.pool.visible=LAMP.pts.visible=lamps>.005;
      LAMP.pts.material.opacity=.82*lamps;
      LAMP.pool.material.opacity=.62*lamps*spill;
      LAMP.orb.material.color.setScalar(.32+1.07*lamps);
    }
    if (api._lastBake && api._lastBake.glowMat){
      api._lastBake.glowMat.opacity = (0.80 + 0.06 * k)*lamps;
    }

    // P3 props live exclusively in Old Town (0..99, 0..94). Skip distant cosmetic updates.
    const inOldTown = typeof rat === 'undefined' || (rat.x < 142 * 40 && rat.y < 138 * 40);
    if (inOldTown){
      try { updateOverhangs(); } catch (e){}
      try { pollBlasts(); } catch (e){}
      try { pollScorch(); } catch (e){}
      try { scanStreetObjects(dt); } catch (e){}
      try { scanFires(dt); } catch (e){}
      try { LAMP.update(dt); } catch (e){}
      try { TREE.update(dt, wind); } catch (e){}
      try { SIGNS.update(dt, wind); } catch (e){}
      try { updateDyn(dt, wind); } catch (e){}
      try { updateBits(dt, wind); } catch (e){}
      try { updateGlass(dt, wind); } catch (e){}
      try { updateSplash(dt); } catch (e){}
      try { updateFlicker(dt); } catch (e){}
    } else if ((typeof G !== 'undefined' && (G.blasts?.length || G.fires?.length))){
      try { pollBlasts(); } catch (e){}
      try { scanFires(dt); } catch (e){}
    }
  };

  /* 供验收/调试：路灯受损状态（旧的 flickerInfo 保留兼容） */
  api.flickerInfo = function(){
    return api.lampStats();
  };

  /* 把颜色按比例压暗：霓虹色不用原亮度直接贴到货架/收银台上，
     否则近看就是一根“荧光灯管” */
  function dimHex(hex, k){
    const r = Math.min(255, ((hex >> 16) & 255) * k) | 0;
    const g = Math.min(255, ((hex >> 8) & 255) * k) | 0;
    const b = Math.min(255, (hex & 255) * k) | 0;
    return (r << 16) | (g << 8) | b;
  }

  /* ---------- 暴露给 furniture3d 的拼装工具 ---------- */
  api.kit = { Bake: Bake, Kit: Kit, GEO: GEO, FIN: FIN, C: C, dim: dimHex, leafyCrown, partFinish };
  api.KINDS = STREET_SET;
  api.F3_OWNED = F3_OWNED;

  api._debug = { mats: FIN };

  return api;
})();

window.P3 = P3;
