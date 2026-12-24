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
    const sample={data:new Float32Array(),lobby};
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
    const mask={base,cuts:new Set(),data:null,lobby};
    const clone=m=>material(m,mask);
    mask.patched=Array.isArray(base)?base.map(clone):clone(base);
    return mask;
  }
  function dispose(mask){
    if(Array.isArray(mask.patched))for(const m of mask.patched)m.dispose();
    else mask.patched.dispose();
  }
  // 同一份裁切数据供所有材质槽使用，只在破口增减或楼体坐标改变时重新装配。
  function data(mask){
    if(mask.data)return mask.data;
    let count=mask.cuts.size;
    for(const cut of mask.cuts)if(cut.box)count++;
    const values=new Float32Array(count*4);
    let i=0;
    for(const cut of mask.cuts){
      if(cut.box){
        cut.center.toArray(values,i);
        cut.extents.toArray(values,i+4);
        i+=8;
      }else{
        values[i++]=cut.cx;
        values[i++]=cut.door?1.19:cut.base+1.22;
        values[i++]=cut.cz;
        values[i++]=(cut.nx?1:-1)*(cut.door?2:1);
      }
    }
    mask.data=values;
    return values;
  }
  function changed(cut){
    for(const mesh of cut.meshes||[])patches.get(mesh).data=null;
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
    mask.data=null;
  }
  function unpatch(cut){
    for(const mesh of cut.meshes||[]){
      const mask=patches.get(mesh);
      mask.cuts.delete(cut);
      mask.data=null;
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
  return {aperture,unpatch,box,warm,lobby,release,reset,data,changed};
})();
