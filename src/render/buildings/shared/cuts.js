// 门、墙洞和坍塌区共用宿主的裁切缓冲。只替换实际受影响的网格材质。
const BuildingCuts=(()=>{
  const patches=new Map(),portalPool=new Map(),poolSize=32;
  const lobby=new THREE.Vector4();
  function material(original,mask){
    const copy=original.clone();
    copy.tidePortal=mask;
    copy.tideSurface=original.tideSurface;
    return copy;
  }
  function warm(group,facade,street){
    const sample={vectors:[],lobby};
    const create=m=>material(m,sample);
    const geo=new THREE.BufferGeometry();
    group.add(new THREE.Mesh(geo,facade.map(create)));
    const bay=new THREE.InstancedMesh(geo,street.map(create),1);
    bay.setColorAt(0,new THREE.Color());
    group.add(bay);
  }
  // 仅给真正受损的外壳增加局部裁切。保留材质的贴图、夜灯及原有着色钩子。
  // 街屋可能共用一个实例网格，裁切范围因此以世界坐标描述。
  function touchesGroundDoor(mesh){
    if(mesh.isInstancedMesh)return true;
    const g=mesh.geometry;
    if(!g?.attributes?.position)return false;
    if(mesh.name && /roof|beacon|bill/i.test(mesh.name))return false;
    if(!g.boundingBox)g.computeBoundingBox();
    const bb=g.boundingBox;
    if(!bb)return true;
    const wy=(mesh.matrixWorld?.elements?.[13]||0)+bb.min.y;
    return wy<=3.25;
  }

  function create(base){
    const mask={base,cuts:new Set(),vectors:[],lobby};
    const clone=m=>material(m,mask);
    mask.patched=Array.isArray(base)?base.map(clone):clone(base);
    return mask;
  }
  function dispose(mask){
    if(Array.isArray(mask.patched))for(const m of mask.patched)m.dispose();
    else mask.patched.dispose();
  }
  // 成对记录先排入缓冲。后续普通墙洞沿用原来的正负方向和门洞标志。
  function pack(mask){
    const {vectors,cuts}=mask;
    vectors.length=0;
    for(const cut of cuts)if(cut.box){
      if(vectors.length===64)return;
      vectors.push(cut.center,cut.extents);
    }
    for(const cut of cuts)if(!cut.box){
      if(vectors.length===64)return;
      if(!cut.vector)cut.vector=new THREE.Vector4(cut.cx,cut.door?1.19:cut.base+1.22,
        cut.cz,(cut.nx?1:-1)*(cut.door?2:1));
      vectors.push(cut.vector);
    }
  }
  function box(x,z,low,high,w,d,angle=0){
    return {box:true,center:new THREE.Vector4(x,(low+high)*.5,z,6+angle),
      extents:new THREE.Vector4(w*.5,(high-low)*.5,d*.5,0)};
  }
  function aperture(mesh,cut){
    if(!mesh.isMesh||cut.door&&!touchesGroundDoor(mesh))return;
    let mask=patches.get(mesh);
    if(!mask){
      const cached=portalPool.get(mesh);
      if(cached){
        portalPool.delete(mesh);
        if(cached.base===mesh.material)mask=cached;
        else dispose(cached);
      }
      if(!mask)mask=create(mesh.material);
      patches.set(mesh,mask);
      mesh.material=mask.patched;
    }
    if(mask.cuts.has(cut))return;
    mask.cuts.add(cut);
    (cut.meshes??=new Set()).add(mesh);
    pack(mask);
  }
  function unpatch(cut){
    for(const mesh of cut.meshes||[]){
      const mask=patches.get(mesh);
      mask.cuts.delete(cut);
      pack(mask);
      if(mask.cuts.size)continue;
      mesh.material=mask.base;
      patches.delete(mesh);
      if(cut.door){
        portalPool.set(mesh,mask);
        if(portalPool.size>poolSize){
          const first=portalPool.keys().next().value;
          dispose(portalPool.get(first));
          portalPool.delete(first);
        }
      }else dispose(mask);
    }
    cut.meshes?.clear();
  }
  function release(cuts){
    for(const cut of cuts)unpatch(cut);
    cuts.length=0;
  }
  function reset(){
    for(const [mesh,mask] of patches){
      mesh.material=mask.base;
      for(const cut of mask.cuts)cut.meshes.delete(mesh);
      dispose(mask);
    }
    for(const mask of portalPool.values())dispose(mask);
    patches.clear();portalPool.clear();
  }
  return {aperture,unpatch,box,warm,lobby,release,reset};
})();
