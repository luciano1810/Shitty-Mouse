// 室内共用批次。构件和墙板在顶点展开时绑定原对象，各层只释放自有资源。
function interiorKit(CONTACT3,partFinish){
  const C = {
    wood: 0x7a5836, woodL: 0x9c7a4e, woodD: 0x4a3520,
    metal: 0x7a7e86, metalL: 0xa8b0b8, metalD: 0x3a3d44,
    steel: 0x8e98a2, rust: 0x8a4f34, brick: 0x8e5a48,
    concrete: 0x8a8880, concreteD: 0x5e5c56, concreteL: 0xaaa69a,
    black: 0x1a1c20, plastic: 0x2e323a, glass: 0x7a95a8,
    white: 0xd8d6cc, cream: 0xc8b89a, ceramic: 0xe2dfd4,
    cloth: 0x6a5a62, clothD: 0x4a3f48, clothR: 0x80453e,
    blue: 0x3f5a7a, red: 0x9a342e, green: 0x35592f, greenL: 0x4a6c36,
    gold: 0xb08a4a, cardboard: 0x8a6a44, sand: 0xa89468,
    warm: 0xffc07a, cold: 0xbfe0ff, neonPink: 0xff5f7a, neonTeal: 0x59e0c0,
    seam: 0x14100c
  };

  const GEO = {};
  function ensureGeo(){
    if (!GEO.box){
      GEO.box = new THREE.BoxGeometry(1, 1, 1);
      GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
      GEO.cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
      GEO.plane = new THREE.PlaneGeometry(1, 1);
      GEO.ico = new THREE.IcosahedronGeometry(1, 1);
    }
    return GEO;
  }

  const MATS = {};
  function ensureMats(){
    if (MATS.rough) return MATS;
    MATS.rough = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .84, metalness: .04
    });
    // 展馆的细小构件采用整块哑光漆面，避免通用实物纹理在厘米级模型上重复。
    MATS.gallery = new THREE.MeshStandardMaterial({
      vertexColors:true, roughness:.74, metalness:.015, color:new THREE.Color(1.24,1.36,1.19)
    });
    MATS.metal = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .36, metalness: .72
    });
    MATS.gloss = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .20, metalness: .22
    });
    MATS.solidPane=windowGlass(null,true);
    MATS.glass = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .10, metalness: .12,
      transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
    });
    MATS.emit = new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false
    });
    SURFACE3.group(MATS,{rough:'mixedProp',metal:'metal',gloss:'gloss',glass:'glass'});
    return MATS;
  }

  const _v = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const _m4 = new THREE.Matrix4();
  function Batch(){
    this.b = {
      rough: { pos: [], nor: [], uv: [], col: [] },
      metal: { pos: [], nor: [], uv: [], col: [] },
      gloss: { pos: [], nor: [], uv: [], col: [] },
      glass: { pos: [], nor: [], uv: [], col: [] },
      emit:  { pos: [], nor: [], uv: [], col: [] }
    };
  }
  Batch.prototype.add = function(geo, color, fin, x, y, z, rx, ry, rz, sx=1, sy=1, sz=1, decorative=false){
    if(fin==='gallery'||fin==='solidPane')this.b[fin]??={pos:[],nor:[],uv:[],col:[]};
    if(color===C.ceramic&&(!fin||fin==='rough'||fin==='gloss'))fin='ceramic';
    if(color===C.plastic&&(!fin||fin==='rough'||fin==='gloss'))fin='plastic';
    const key = this.b[fin] ? fin : 'rough';
    const surface=key==='rough' ? partFinish(fin,color,SURFACE3.codes.plaster) : 0;
    const b = this.b[key];
    const M = _m4.compose(
      _v.set(x || 0, y || 0, z || 0),
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)),
      _s.set(sx,sy,sz)
    );
    if(!decorative && this.collider && fin!=='emit' && geo!==GEO.plane && geo!==GEO.ico){
      CONTACT3.capture(this.collider,M,geo===GEO.box?0:1);
    }
    if(!decorative && this.shellPlan && geo===GEO.box && fin!=='emit'){
      CONTACT3.wall(this.shellPlan,x,y,z,sx,sy,sz,ry,this.partition);
    } else if(!this.preview && fin!=='emit' && geo===GEO.box && Math.min(sx,sy,sz)>=.048 && Math.max(sx,sy,sz)>.14 && Math.max(sx,sy,sz)<3.5){
      geo=fin==='cloth'?FORM3.cushion(sx,sy,sz):FORM3.bevel(sx,sy,sz,fin==='gallery'?.006:undefined);
      M.compose(_v,_q,_s.set(1,1,1));
    }
    if(this.contactOnly)return;
    const start=b.pos.length;
    // 还原原稿中浅色地面给暗色漆面的反射，避免实景的阴影色阶把青色压成纯黑。
    const paint=key==='gallery'?ColorHex.blend(color,0xede4cb,.046):color;
    MeshKit.append(b,geo,M,paint,{linear:true,mode:'paint',surface,
      shade:key!=='emit'&&key!=='floor'&&key!=='glass'&&key!=='solidPane'});
    if(this.partition||this.collider){
      (b.cuts??=[]).push({owner:this.collider||this.partition,start,end:b.pos.length});
    }
  };
  Batch.prototype.box = function(color, bw, bh, bd, x, y, z, fin, ry, rx, rz){
    this.add(ensureGeo().box, color, fin || 'rough', x, y, z, rx || 0, ry || 0, rz || 0, bw, bh, bd);
  };
  Batch.prototype.cyl = function(color, rad, h, x, y, z, fin, seg){
    this.add(seg === 6 ? ensureGeo().cyl6 : ensureGeo().cyl, color, fin || 'rough',
      x, y, z, 0, 0, 0, rad, h, rad);
  };
  Batch.prototype.plane = function(color, pw, ph, x, y, z, rx, ry, fin){
    this.add(ensureGeo().plane, color, fin || 'rough', x, y, z, rx || 0, ry || 0, 0, pw, ph, 1);
  };

  Batch.prototype.wallContact=function(x,y,z,w,h,d){
    if(this.shellPlan)CONTACT3.wall(this.shellPlan,x,y,z,w,h,d,0,this.partition);
  };
  // 单张双面玻璃只混合一次，实体仍使用有厚度的墙板。
  Batch.prototype.glass=function(x,y,z,w,h,depth,color,vertical){
    this.plane(color,w,h,x,y,z,0,vertical?Math.PI*.5:0,'glass');
    CONTACT3.wall(this.shellPlan,x,y,z,vertical?depth:w,h,vertical?w:depth,0,this.partition);
  };
  Batch.prototype.model=function(source,x,y,z,sx=1,sy=1,sz=1,yaw=0,wallSize=null){
    if(wallSize&&this.shellPlan)CONTACT3.wall(this.shellPlan,x,y,z,...wallSize,0,this.partition);
    const set=this.instances??=new FixtureInstances();
    const matrix=set.place(source,x,y,z,sx,sy,sz,yaw,null,this.collider||this.partition);
    if(this.collider)CONTACT3.captureModel(this.collider,source,matrix);
  };
  // 橱窗五金跟随玻璃隔断破坏，沿用原来的面板碰撞。
  Batch.prototype.fitting=function(id,x,y,z,sx,yaw){
    this.model(MarketModels.model(id),x,y,z,sx,1,1,yaw);
  };

  function finishBatch(batch, name, owned, bounds=null){
    const mats = ensureMats();
    const group = new THREE.Group();
    group.name = name;
    batch.instances?.finish(group,false,owned);
    if(batch.markings){
      for(const sign of batch.markings.children)owned.geos.push(sign.geometry);
      group.add(batch.markings);
    }
    for (const k in batch.b){
      const b = batch.b[k];
      if (!b.pos.length) continue;
      // 街景独有的地板、隔断端面和铺毯可延伸到格界。收边只作用于本次生成的顶点。
      if(bounds){
        const {x0,x1,z0,z1}=bounds,p=b.pos;
        for(let i=0;i<p.length;i+=3){
          p[i]=Math.max(x0,Math.min(x1,p[i]));
          p[i+2]=Math.max(z0,Math.min(z1,p[i+2]));
        }
      }
      const geo=MeshKit.geometry({position:b.pos,normal:b.nor,uv:b.uv,color:b.col});
      CITYPARTS.finish(b,geo.attributes.position,geo.attributes.color,false);
      const mat = k==='floor' ? batch.floorMat : mats[k];
      if(k==='floor'&&!owned.mats.includes(mat))owned.mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name + ':' + k;
      mesh.castShadow = (k !== 'glass' && k !== 'emit');
      mesh.receiveShadow = (k !== 'glass' && k !== 'emit');
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      if(mesh.castShadow&&k!=='floor')VISIBILITY3.registerRoom(mesh);
      group.add(mesh);
      owned.geos.push(geo);
    }
    return group;
  }
  const {blend:mixHex,shade}=ColorHex;
  function release(owned){
    for(const list of [owned.texs,owned.mats,owned.geos,owned.instances||[]])for(const resource of list)resource.dispose();
  }
  return {Batch,finishBatch,ensureGeo,ensureMats,C,mixHex,shade,release};
}
