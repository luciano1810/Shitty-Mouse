// 静态道具按材质合批。碰撞代理和受损顶点区间随原物件一起登记。
function propWorkshop(CONTACT3){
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
    const c = inkCanvas(64, 128), g = c.getContext('2d');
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
  SURFACE3.apply(mLeaves,'foliage',true);
  const timber=new Set([C.wood,C.woodD,C.woodL,C.board]);
  const fabric=new Set([C.cloth,C.clothR,C.clothD]);
  // 与 Godot 的材质编号对应。无贴图的合批借用 UV.x，零件内所有
  // 顶点写同一编号。掀翻一张桌子后，桌面与金属桌脚仍各有质感。
  const finishCode=SURFACE3.codes;
  const paletteFinish=new Map();
  for(const [name,colors] of Object.entries({
    wood:timber,cloth:fabric,metal:[C.metal,C.metalD,C.metalL,C.steel,C.gold],
    stone:[C.concrete,C.concreteD,C.concreteL,C.brick,C.brickD,C.dirt],
    gloss:[C.glass,C.water,C.waterL],matte:[C.cardboard],ceramic:[C.ceramic],plastic:[C.plastic]
  }))for(const c of colors)paletteFinish.set(c,finishCode[name]);
  function partFinish(fin,color,base=finishCode.matte){
    if(color===C.ceramic&&fin==='gloss')return finishCode.ceramic;
    if(fin==='glass')return finishCode.gloss;
    return (fin!=='rough'&&finishCode[fin]) || paletteFinish.get(color) || base;
  }
  SURFACE3.group({mRough,mWood,mCloth,mGlass,mGloss,mMetal},
    {mRough:'mixedProp',mWood:'wood',mCloth:'cloth',mGlass:'glass',mGloss:'gloss',mMetal:'metal'},true);
  for(const mat of [mRough,mWood,mCloth,mGloss,mMetal])mat.tideSurface.wear=true;
  const FIN = {
    wood:  { mat: mWood, shadow: true, receive: true },
    cloth: { mat: mCloth,shadow: true, receive: true },
    rough: { mat: mRough, shadow: true,  receive: true  },
    metal: { mat: mMetal, shadow: true,  receive: true  },
    gloss: { mat: mGloss, shadow: true,  receive: true  },
    glass: { mat: mGlass, shadow: false, receive: false },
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
    if(color===C.ceramic&&fk==='gloss')fk='rough';
    if (!this.solid && fk==='rough'){
      if (soft || fabric.has(color)) fk='cloth';
      else if(timber.has(color)) fk='wood';
    }
    const surface=fk==='rough' ? partFinish(soft?'cloth':fin,color) : 0;
    // 沙堆复用自然岸面的干砂细节，沿用混合道具批次。
    const surfaceY=fin==='sand'?waterfrontMaterials.shore.sand:0;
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
          CONTACT3.capture(owner,M,geo===GEO.box?0:1);
      }
    }
    if ((FIN[fk].shadow || fk==='glass') && geo===GEO.box && (soft || (Math.min(sx,sy,sz)>=.045 && Math.max(sx,sy,sz)>.14))){
      geo=soft?FORM3.cushion(sx,sy,sz):FORM3.bevel(sx,sy,sz);
      M.compose(_p,_q,_s.set(1,1,1));
    }
    _m3.getNormalMatrix(M);

    if(this.collider&&!this._cur&&FIN[fk].shadow)(bucket.templates??=[]).push(geo);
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
      if (surface) uv.push(surface,surfaceY);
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
  Bake.prototype.model=function(source,x,y,z,yaw,sx,sy,sz){
    const matrix=_m4.makeRotationY(yaw).scale(_s.set(sx,sy,sz))
      .setPosition(this.ox+x,this.oy+y,this.oz+z);
    CONTACT3.captureModel(this._cur||this.collider,source,matrix);
    if(this._cur){
      this._cur.fragments??=[];
      (this.instances??=new FixtureInstances()).add(source,this._cur,matrix);
    }else{
      const mesh=modelMesh(source);
      mesh.matrixAutoUpdate=false;
      mesh.matrix.copy(matrix);
      (this.models??=[]).push(mesh);
    }
  };
  Bake.prototype.addGlow = function(x, y, z, color){
    this.glow.push({owner:this._cur,x,y,z,c:color});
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
    if(this.models)group.add(...this.models);
    if(this.instances){
      this.instances.finish(group,true);
      this.instances=null;
    }
    for (const k in FIN){
      const b = this.b[k];
      if (!b.pos.length) continue;
      const geo=MeshKit.geometry({position:b.pos,normal:b.nor,uv:b.uv,color:b.col,index:b.indices});
      if(b.templates&&group.name.startsWith('furn:'))ProfileLevels.attach(geo,b.templates,'fixture');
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
      if((name==='street'||name==='facade'||name==='furn0'||name==='furn1'))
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
      const geo=MeshKit.geometry({position:pos,color:col,sphere:false});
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
      this.glowColors=geo.attributes.color;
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
  // 和 lbox 共用长边坐标。横排正面朝 +Z，竖排正面朝 +X。
  Kit.prototype.lmodel=function(source,t,y,off,sx=1,sy=1,sz=1,yaw=0){
    if(this.alongX)this.b.model(source,t,y,off,yaw,sx,sy,sz);
    else this.b.model(source,off,y,t,yaw+PI/2,sx,sy,sz);
  };
  // 坐标以道具中心为原点，支持凹面器皿、弯管和自定义截面。
  Kit.prototype.form = function(geo,color,x=0,y=0,z=0,fin='rough',ry=0){
    this.b.add(geo,color,fin,x,y,z,0,ry,0,1,1,1);
  };
  Kit.prototype.glow = function(x, y, z, color){
    if (this.b.solid) return;                 // 动态模板不要辉光点
    this.b.addGlow(this.b.ox + x, this.b.oy + y, this.b.oz + z, color);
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
  function changedRanges(touched, owner, field){
    for (const mesh of new Set(touched)){
      mesh.geometry.attributes[field].needsUpdate = true;
      VISIBILITY3.changed(mesh, owner, field);
    }
  }

  /* 把某个 obj 的顶点区间藏到地下：三角形退化，不产生新几何/材质 */
  // 相机离开后须越过外圈才恢复显示。损毁后先摘掉悬挑件，防止被相机重新显示。
  function occlude(group,overhangs,pad){
    if(!overhangs.length)return;
    const cam=R3.camera.position;
    for(const it of overhangs){
      const x=Math.abs(cam.x-it.x)-it.hw,z=Math.abs(cam.z-it.z)-it.hd,y=cam.y-it.y;
      if(it.hidden){
        if((y>pad+.6||x>pad+.5||z>pad+.5)&&showRange(group,it.key))it.hidden=false;
      }else if(x<pad&&z<pad&&y<pad+.3&&y>pad-2.05){
        it.hidden=hideRange(group,it.key,true);
      }
    }
  }
  function removeParts(group,owner,overhangs){
    for(let i=overhangs.length-1;i>=0;i--){
      const it=overhangs[i];
      if(it.owner!==owner)continue;
      if(it.hidden)group.userData.hiddenRanges.delete(it.key);
      else hideRange(group,it.key);
      overhangs.splice(i,1);
    }
    const bake=group?.userData.bake;
    if(bake?.glowColors)for(let i=0;i<bake.glow.length;i++){
      if(bake.glow[i].owner!==owner)continue;
      bake.glowColors.setXYZ(i,0,0,0);
      bake.glowColors.needsUpdate=true;
    }
    CITYPARTS.clear(owner);
    return hideRange(group,owner)||!!owner.fragments?.length;
  }
  function hideRange(group,key,temporary=false){
    if (!group || !key) return false;
    const ranges = group.userData && group.userData.ranges;
    const meshes = group.userData && group.userData.meshes;
    if (!ranges || !meshes) return false;
    const arr = ranges.get(key);
    if (!arr || !arr.length) return false;
    // 相机暂时遮挡才保存坐标。永久损毁只改合批顶点，不留整套副本。
    const store=temporary?[]:null,touched=[];
    for(const it of arr){
      const mesh=meshes[it.fin];
      const a=mesh.geometry.attributes.position.array;
      const first=it.start*3,last=first+it.count*3;
      if(store)store.push({fin:it.fin,start:it.start,pos:a.slice(first,last)});
      for(let i=first;i<last;i+=3){
        a[i]=0;a[i+1]=-420;a[i+2]=0;
      }
      touched.push(mesh);
    }
    if(store)group.userData.hiddenRanges.set(key,store);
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

  // 旧城合批仅写命中物体的区间。无贴图实体用 UV.y 记录同一件物品的热损伤，
  // 原贴图与实例配件保留 UV，按实例单独退色。更新不复制材质或拆分绘制。
  function tintRange(group, key, factor, heat){
    if (!group || !key) return false;
    const ranges = group.userData && group.userData.ranges;
    const meshes = group.userData && group.userData.meshes;
    if (!ranges || !meshes) return false;
    const arr = ranges.get(key)||[];
    factor = Number(factor);
    if (!isFinite(factor) || factor <= 0) return false;
    for(const f of key.fragments||[]){
      const i=f.first/16*3;
      const k=factor*factor;
      f.color.array[i]*=k;
      f.color.array[i+1]*=k*factor;
      f.color.array[i+2]*=k*factor;
      f.color.needsUpdate=true;
    }
    const touched = [],weathered=[];
    for (let r = 0; r < arr.length; r++){
      const it = arr[r];
      const mesh = meshes[it.fin];
      if (!mesh || !mesh.geometry) continue;
      const attrs=mesh.geometry.attributes;
      if(mesh.material.tideSurface?.wear&&attrs.uv&&heat>0){
        for(let i=it.start;i<it.start+it.count;i++)attrs.uv.array[i*2+1]=2+heat;
        weathered.push(mesh);
        continue;
      }
      const attr = attrs.color;
      if (!attr) continue;
      const a = attr.array;
      for (let i = it.start; i < it.start + it.count; i++){
        const o = i * 3;
        a[o] *= factor; a[o + 1] *= factor; a[o + 2] *= factor;
      }
      touched.push(mesh);
    }
    changedRanges(touched, key, 'color');
    changedRanges(weathered,key,'uv');
    return touched.length>0||weathered.length>0||!!key.fragments?.length;
  }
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
  function firstGeo(group){
    for (let i = 0; i < group.children.length; i++){
      const ch = group.children[i];
      if (ch.isMesh && ch.geometry && ch.geometry.attributes.position.count) return ch.geometry;
    }
    return null;
  }
  /* 把颜色按比例压暗：霓虹色不用原亮度直接贴到货架/收银台上，
     否则近看就是一根“荧光灯管” */
  function dimHex(hex, k){
    const r = Math.min(255, ((hex >> 16) & 255) * k) | 0;
    const g = Math.min(255, ((hex >> 8) & 255) * k) | 0;
    const b = Math.min(255, (hex & 255) * k) | 0;
    return (r << 16) | (g << 8) | b;
  }
  return {Bake,Kit,GEO,FIN,C,dim:dimHex,partFinish,occlude,removeParts,tintRange,initPoolMesh,firstGeo,
    mMetal,mWood,mLeaves,mEmit,mPool,mSpill,PI,_c,_e,_m4,_p,_q,_s,_v};
}
