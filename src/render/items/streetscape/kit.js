function streetMeshKit(cityPart,catalog,curbs,signs){
  const {rng}=catalog;
  const {baseYAt}=curbs;
  const {cellUV}=signs;
  function shade(hex, k){
    const c = new THREE.Color();
    if (Array.isArray(hex)) c.setRGB(hex[0], hex[1], hex[2]);
    else c.setHex(hex);
    c.multiplyScalar(k);
    return [Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)];
  }
  /* ---------------- 几何缓存与合批 ---------------- */
  let _base = null;
  function bases(){
    if (_base) return _base;
    _base = {
      box: new THREE.BoxGeometry(1, 1, 1),
      rounded: FORM3.bevel(1,1,1,.031),
      trunk: FORM3.loft('y',[[0,1.4,1.35],[.06,1.15,1.15],[.18,.95,.95],[.7,.76,.77,.08],[1,.58,.58,-.115]],9),
      farTrunk: FORM3.loft('y',[[0,1.28,1.28],[1,.58,.58,-.115]],5),
      plane: new THREE.PlaneGeometry(1, 1),
      sphere0: new THREE.IcosahedronGeometry(1, 0),
      sphere1: new THREE.IcosahedronGeometry(1, 1),
      cone: new THREE.ConeGeometry(1, 1, 7, 1),
      torus: new THREE.TorusGeometry(1, 0.18, 5, 14),
      cycleTire: new THREE.TorusGeometry(.324,.031,5,20),
      cycleRim: new THREE.TorusGeometry(.291,.013,4,20),
      cyl: {}
    };
    for (const n of [5,6,7,8,9,10,12,14,16]){
      _base.cyl[n] = new THREE.CylinderGeometry(1, 1, 1, n, 1, false);
    }
    _base.far=new Map([[_base.rounded,_base.box],[_base.trunk,_base.farTrunk],[_base.sphere1,_base.sphere0]]);
    for(const g of Object.values(_base.cyl))_base.far.set(g,_base.cyl[5]);
    for(const i of [0,1,2])_base.far.set(leafyCrown(i),_base.sphere0);
    for(const g of [_base.torus,_base.cycleTire,_base.cycleRim]){
      const {radius,tube}=g.parameters;
      _base.far.set(g,new THREE.TorusGeometry(radius,tube,3,8));
    }
    return _base;
  }

  function newBucket(){ return { pos: [], nor: [], uv: [], col: [] }; }

  const _m = new THREE.Matrix4();
  const _lm = new THREE.Matrix4();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  // 街具按区块合批，按零件记录无贴图材质。木长凳、漆面和水泥柱
  // 共用一个 solid 绘制批次。示意牌与广告仍然保留原来的图集坐标。
  function solidFinish(item, color){
    const codes=SURFACE3.codes, pal=item.pal;
    if(color===pal.wood || color===pal.trunk)return codes.wood;
    if(color===pal.metal || color===pal.metal2)return codes.metal;
    if(color===pal.concrete)return codes.stone;
    if(color===pal.foliage || color===pal.foliage2)return codes.foliage;
    switch(item.type){
      case 'tree':case 'pallet':case 'crate':return codes.wood;
      case 'hydrant':case 'barrel':case 'vendingMachine':case 'parcelLocker':return codes.gloss;
      case 'drinkingFountain':case 'planter':case 'bollard':return codes.stone;
      default:return codes.matte;
    }
  }

  function emit(bucket, geo, m, color, uvRect, distantShape){
    const surface=bucket.solid ? solidFinish(bucket.item,color) : 0;
    CITYPARTS.mark(bucket,bucket.pos.length,bucket.item);
    MeshKit.append(bucket,geo,m,color,{mode:'multiply',surface,uvRect,
      groundY:bucket.shaded?bucket.item.gy:null});
    // 保留每个原件的姿态和涂色，远处分组实例化低边数截面。广告、站牌和玻璃始终用原图集。
    if(bucket.instances&&distantShape!==null){
      const shape=distantShape||bases().far.get(geo)||geo;
      let bin=bucket.instances.get(shape);
      if(!bin)bucket.instances.set(shape,bin={poses:[],colors:[]});
      m.toArray(bin.poses,bin.poses.length);
      if(Array.isArray(color))bin.colors.push(color[0],color[1],color[2]);
      else _color.set(color??0xffffff).toArray(bin.colors,bin.colors.length);
    }
  }
  const _color=new THREE.Color();

  function ChunkBuilder(cx, cz){
    this.cx = cx; this.cz = cz;
    this.buckets = {};
    this.instances=new Map();
    this.bulbs = [];
    this.poolData = [];
    this.item = null;
    this.itemM = new THREE.Matrix4();
  }

  ChunkBuilder.prototype.begin = function (it){
    this.item = it;
    this.itemM.compose(
      _v.set(it.x, it.gy, it.z),
      _q.setFromEuler(_e.set(0, it.rot || 0, 0, 'YXZ')),
      _s.set(1, 1, 1)
    );
  };

  ChunkBuilder.prototype.bucket = function (name){
    let b = this.buckets[name];
    if (!b){
      b = this.buckets[name] = newBucket();
      b.solid = name==='solid';
      b.shaded = b.solid || name==='metal';
      if(b.shaded||name==='foliage')b.instances=this.instances;
    }
    b.item=this.item;
    return b;
  };

  ChunkBuilder.prototype.localM = function (x, y, z, sx, sy, sz, ry, rx, rz){
    _lm.compose(
      _v.set(x, y, z),
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YXZ')),
      _s.set(sx, sy, sz)
    );
    return _m.multiplyMatrices(this.itemM, _lm);
  };

  ChunkBuilder.prototype.boxContact = function(x,y,z,w,h,d){
    const pos=this.localM(x,y,z,w,h,d).elements;
    cityPart(pos[12],pos[14],w,d,pos[13]-h/2,h,this.item.rot||0,false,this.item);
  };
  ChunkBuilder.prototype.box = function (name, x, y, z, sx, sy, sz, color, ry, rx, rz){
    const m=this.localM(x,y,z,sx,sy,sz,ry,rx,rz),e=m.elements;
    if(name!=='glow' && name!=='leaf' && !rx && !rz)
      cityPart(e[12],e[14],sx,sz,e[13]-sy/2,sy,(this.item.rot||0)+(ry||0),false,this.item);
    const small=Math.min(sx,sy,sz);
    const round=small>.125 && Math.max(sx,sy,sz)<small*5.5 && (name==='solid'||name==='metal');
    emit(this.bucket(name),round?bases().rounded:bases().box,m,color,null);
  };
  ChunkBuilder.prototype.cyl = function (name, x, y, z, r, h, color, seg, ry, rx, rz){
    const n=r>=.19?Math.max(12,seg||0):seg||7;
    const g=bases().cyl[n] || bases().cyl[12];
    const m=this.localM(x,y,z,r,h,r,ry,rx,rz),e=m.elements;
    if(name!=='glow'){
      if(!rx && !rz)cityPart(e[12],e[14],2*r,2*r,e[13]-h/2,h,0,true,this.item);
      else if(r>.071 && (Math.abs(Math.cos(rx||0))<.001 || Math.abs(Math.cos(rz||0))<.001)){
        const alongX=Math.abs(Math.cos(rz||0))<.001;
        cityPart(e[12],e[14],alongX?h:2*r,alongX?2*r:h,e[13]-r,2*r,
          (this.item.rot||0)+(ry||0),false,this.item);
      }
    }
    emit(this.bucket(name),g,m,color,null);
  };
  ChunkBuilder.prototype.sphere = function (name, x, y, z, rx, ry, rz, color, detail){
    const g = name==='foliage' ? leafyCrown(detail===1?1:2) :
      detail===1 ? bases().sphere1 : bases().sphere0;
    emit(this.bucket(name), g, this.localM(x, y, z, rx, ry, rz, 0, 0, 0), color, null);
  };
  ChunkBuilder.prototype.cone = function (name, x, y, z, r, h, color, ry, rx, rz){
    emit(this.bucket(name), bases().cone, this.localM(x, y, z, r, h, r, ry, rx, rz), color, null);
  };
  ChunkBuilder.prototype.torus = function (name, x, y, z, r, color, ry, rx, rz){
    emit(this.bucket(name), bases().torus, this.localM(x, y, z, r, r, r, ry, rx, rz), color, null);
  };
  ChunkBuilder.prototype.panel = function (name, x, y, z, w, h, color, ry, uvRect, rx){
    emit(this.bucket(name), bases().plane, this.localM(x, y, z, w, h, 1, ry, rx || 0, 0), color, uvRect || null);
  };
  ChunkBuilder.prototype.sign = function (x, y, z, w, h, cell, color, ry, rx){
    this.panel('sign', x, y, z, w, h, color, ry, cellUV(cell), rx);
  };
  ChunkBuilder.prototype.bulb = function (lx, ly, lz, color, phase, size, extra){
    const p = new THREE.Vector3(lx, ly, lz).applyMatrix4(this.itemM);
    const rec = { owner:this.item, x: p.x, y: p.y, z: p.z, c: color, phase: phase, s: size || 0.17 };
    if (extra) Object.assign(rec, extra);
    this.bulbs.push(rec);
  };
  ChunkBuilder.prototype.pool = function (lx, lz, r, color){
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(this.itemM);
    // 悬臂灯的光心常在低于灯座的车道上。跨路缘的大光斑让较高的铺面自然遮挡。
    let floor=baseYAt(p.x,p.z);
    if(floor>.05){
      const d=r*.84;
      floor=Math.min(floor,baseYAt(p.x-d,p.z),baseYAt(p.x+d,p.z),
        baseYAt(p.x,p.z-d),baseYAt(p.x,p.z+d));
    }
    const y = floor + .008;
    this.poolData.push({ owner:this.item, x: p.x, y: y, z: p.z, r: r, c: color });
  };

  const partBox=new THREE.Box3();
  function instanceBounds(im){
    const box=new THREE.Box3(),shape=im.geometry;
    if(!shape.boundingBox)shape.computeBoundingBox();
    for(let i=0;i<im.count;i++){
      im.getMatrixAt(i,_m);
      box.union(partBox.copy(shape.boundingBox).applyMatrix4(_m));
    }
    return box.expandByScalar(.02);
  }
  ChunkBuilder.prototype.finalize = function (mats){
    const group = new THREE.Group();
    group.name = 'cp3:chunk:' + this.cx + ',' + this.cz;
    const detailed=[],distant=[];
    const order = ['solid', 'metal', 'foliage', 'glass', 'glow', 'sign', 'bb0', 'bb1', 'neon'];
    let bulbs=null;
    const box=new THREE.Box3();
    for (const name of order){
      const b = this.buckets[name];
      if(!b)continue;
      const geo=MeshKit.geometry({position:b.pos,normal:b.nor,uv:b.uv,color:b.col,box:true});
      CITYPARTS.finish(b,geo.attributes.position,geo.attributes.color,false);
      box.union(geo.boundingBox);
      const mat = mats[name];
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'cp3:' + name + ':' + this.cx + ',' + this.cz;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.renderOrder = (name === 'neon') ? 3 : 1;
      mesh._tideBox=true;
      if(b.instances)detailed.push(mesh);
      group.add(mesh);
    }
    for(const [shape,{poses,colors}] of this.instances){
      const im=new THREE.InstancedMesh(shape,mats.distant,poses.length/16);
      im.name='cp3:distant:'+this.cx+','+this.cz;
      im.instanceMatrix.array.set(poses);
      im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(colors),3);
      im._fixtureBounds=instanceBounds(im);
      im.visible=false;
      im.renderOrder=1;
      distant.push(im);
      group.add(im);
    }
    if (this.bulbs.length){
      const im = new THREE.InstancedMesh(mats.bulbShape, mats.bulb, this.bulbs.length);
      im.name = 'cp3:bulbs:' + this.cx + ',' + this.cz;
      im.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      const dummy = new THREE.Object3D();
      const c = new THREE.Color();
      for (let i = 0; i < this.bulbs.length; i++){
        const bl = this.bulbs[i];
        dummy.position.set(bl.x, bl.y, bl.z);
        dummy.scale.set(bl.s, bl.s, bl.s);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        c.setRGB(bl.c[0], bl.c[1], bl.c[2]);
        im.setColorAt(i, c);
        box.expandByPoint(dummy.position);
        CITYPARTS.bind(bl.owner,im.instanceMatrix,i*16,(i+1)*16,im.instanceColor);
      }
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      im.instanceColor.needsUpdate=true;
      im.frustumCulled = false;
      group.add(im);
      bulbs=im;
    }
    group.matrixAutoUpdate = false;
    group.updateMatrixWorld(true);
    group.matrixWorldAutoUpdate = false;
    return {group,bulbs,detailed,distant,bounds:box.expandByScalar(1.2)};
  };

  /* ---------------- 道具几何 ---------------- */
  const BUILDERS = {};

  function itR(it, salt){ return rng(it.seed, salt); }
  function itPhase(it, salt){ return itR(it, salt == null ? 3 : salt) * Math.PI * 2; }
  return {BUILDERS, ChunkBuilder, bases, emit, itPhase, itR, shade};
}
