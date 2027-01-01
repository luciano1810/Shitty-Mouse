// 门、墙洞和坍塌区共用宿主的裁切缓冲。只替换实际受影响的网格材质。
const BuildingCuts=(()=>{
  const patches=new Map(),portalPool=new Map(),poolSize=32;
  let revision=0;
  const lobby=new THREE.Vector4(),panes=new WeakMap();
  // 取玻璃实体在合批缓冲中的局部平面。玻璃和批次一起转换，进出室内无需反算世界偏移。
  function bindPane(owner,mesh,matrix){
    const m=matrix.elements,w=Math.hypot(m[0],m[2]);
    if(w>.01)panes.set(owner,{mesh,x:m[12],y:m[13]+m[5]*.5,z:m[14],tx:m[0]/w,tz:m[2]/w,w});
  }
  function paneMark(owner,h){
    if(h.facets){
      // 地标幕墙顶点已烘到世界坐标。裂纹与同一块玻璃的倾斜方向一致。
      const {u,y}=h.impact;
      const mark={box:true,stage:h.stage,
        center:new THREE.Vector4(h.cx+h.dx*u+h.leanX*y,h.base+y,h.cz+h.dz*u+h.leanZ*y,-14-h.stage),
        extents:new THREE.Vector4(h.dx,h.dz,-h.half-u,h.half-u)};
      for(const mesh of owner)aperture(mesh,mark);
      return mark;
    }
    const p=panes.get(owner);
    if(!p||owner.broken)return null;
    const {x,y,z,tx,tz,w,mesh}=p;
    const side=tx*(h.dx??h.nz)+tz*(h.dz??h.nx)<0?-1:1;
    const edge=Math.max(.01,w*.5-.023);
    const u=clamp(h.impact.u*side,-edge,edge);
    const mark={box:true,stage:h.stage,center:new THREE.Vector4(x+tx*u,y+h.impact.y-h.glassTop,z+tz*u,-14-h.stage),
      extents:new THREE.Vector4(tx,tz,-edge-u,edge-u)};
    aperture(mesh,mark);
    return mark;
  }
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
    for(const cut of mask.cuts)if(cut.facets)count+=2*cut.facets.length-1;else if(cut.box)count++;
    const values=new Float32Array(count*4);
    let i=0;
    for(const cut of mask.cuts){
      if(cut.facets){
        // 每段两条记录，依次为底边中心、朝向、半宽、开口高度和每米水平偏移。
        for(const q of cut.facets){
          values[i++]=q.cx;values[i++]=q.base;values[i++]=q.cz;values[i++]=16+q.yaw;
          values[i++]=q.half;values[i++]=q.glassTop;values[i++]=q.leanX;values[i++]=q.leanZ;
        }
      }else if(cut.scar){
        // Negative tags below -2 are purely shading. Never open a passage.
        values[i++]=cut.x;values[i++]=cut.y;values[i++]=cut.z;
        values[i++]=-(cut.localAxis!=null?7+cut.localAxis*2:cut.alongZ?5:3)-cut.radius;
      }else if(cut.box){
        cut.center.toArray(values,i);
        cut.extents.toArray(values,i+4);
        i+=8;
      }else{
        values[i++]=cut.cx;
        values[i++]=cut.door?1.19:cut.base+1.22;
        values[i++]=cut.cz;
        values[i++]=(cut.nx?1:-1)*(cut.door?(mask.entry?2.25:cut.openDeck?1.75:2):1);
      }
    }
    mask.data=values;
    return values;
  }
  function scar(mesh,x,y,z,alongZ,radius){
    const mark={scar:true,x,y,z,alongZ,radius:Math.min(1.35,Math.max(.12,radius))};
    aperture(mesh,mark);
    return mark;
  }
  function changed(cut){
    for(const mesh of cut.meshes||[])patches.get(mesh).data=null;
  }
  function box(x,z,low,high,w,d,angle=0){
    return {box:true,center:new THREE.Vector4(x,(low+high)*.5,z,6+angle),
      extents:new THREE.Vector4(w*.5,(high-low)*.5,d*.5,0)};
  }
  const entryMesh=mesh=>/^(?:cb3-|bay:)?entry-/.test(mesh.name);
  function aperture(mesh,cut){
    // 街边门扇移动时只替换合批闭门，保持同一副楼壳、橱窗和室内。
    if(cut.entryOnly&&!entryMesh(mesh))return;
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
      // 只有原闭门实例需要整副隐藏，门旁橱窗、门垫和挑檐不随之裁掉。
      mask.entry=entryMesh(mesh);
      patches.set(mesh,mask);
      mesh.material=mask.patched;
    }
    if(mask.cuts.has(cut))return;
    if(!mask.cuts.size)revision++;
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
      revision++;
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
  // 临时构件离场时只移除它自己的绑定。伤痕和洞口还会作用于原墙及其他开间。
  function detach(mesh){
    const mask=patches.get(mesh)||portalPool.get(mesh);
    if(!mask)return;
    if(mask.cuts.size)revision++;
    for(const cut of mask.cuts)cut.meshes.delete(mesh);
    mesh.material=mask.base;
    patches.delete(mesh);
    portalPool.delete(mesh);
    dispose(mask);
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
    if(patches.size)revision++;
    patches.clear();portalPool.clear();
  }
  return {aperture,unpatch,detach,scar,box,bindPane,paneMark,warm,lobby,release,reset,data,changed,
    get revision(){return revision;},pierced:mesh=>!!patches.get(mesh)?.cuts.size};
})();
