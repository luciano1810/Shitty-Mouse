// 主残骸与临时碎屑分开存储。按街区和几何体合批，支撑变化只重建所属街区。
const RubbleView=(()=>{
  const cells=new Map(),frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  const sphere=new THREE.Sphere(),eyePos=new THREE.Vector3();
  const key=(x,z)=>Math.floor(x/72)+':'+Math.floor(z/72);
  function add(site){
    const {x,z}=site,id=key(x,z);
    let cell=cells.get(id);
    if(!cell){
      cell={extent:new THREE.Box3(),sites:[],batches:[]};
      cells.set(id,cell);
    }
    cell.sites.push(site);
    const r=Math.hypot(site.w,site.d)*.55+2;
    cell.extent.expandByPoint(eyePos.set(x-r,site.base-.63,z-r));
    cell.extent.expandByPoint(eyePos.set(x+r,site.base+2.8+site.height,z+r));
    cell.sphere=cell.extent.getBoundingSphere(new THREE.Sphere());
    cell.dirty=true;
  }
  function damage(site){cells.get(key(site.x,site.z)).dirty=true;}

  // 上下截面错开的碎石。棱角、断面和平面法线合用一个低面数网格。
  let rock;
  function stone(){
    if(rock)return rock;
    const lower=[[-.5,-.46,-.23],[.13,-.5,-.5],[.5,-.48,-.32],[.44,-.42,.35],[-.19,-.5,.5],[-.48,-.45,.19]];
    const upper=[[-.37,.17,-.33],[.03,.45,-.33],[.39,.26,-.22],[.34,.36,.38],[-.07,.5,.36],[-.48,.19,.04]];
    const position=[];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      position.push(...lower[i],...upper[i],...lower[j],...lower[j],...upper[i],...upper[j]);
      if(i>0&&i<5)position.push(...lower[0],...lower[i],...lower[j],...upper[0],...upper[j],...upper[i]);
    }
    rock=MeshKit.geometry({position});
    rock.computeVertexNormals();
    rock.computeBoundingSphere();
    const small=new THREE.OctahedronGeometry(.61,0);
    rock.lods=[{geometry:rock,pixels:11},{geometry:small,pixels:0}];
    return rock;
  }

  let material;
  function buildSkin(cell,opaque){
    if(cell.skin){
      cell.skin.removeFromParent();
      cell.skin.geometry.dispose();
      cell.skin=null;
    }
    const skin=rubbleSkin(cell.lod);
    for(const site of cell.sites){
      skin.floor(site);
      const palette=ruinPalette(site);
      for(const o of site.parts)if(o.edges&&!o.broken)skin.slab(o,palette);
    }
    const g=skin.geometry();
    material??=SURFACE3.apply(new THREE.MeshStandardMaterial({roughness:.91,vertexColors:true}),'stone',true);
    const mesh=cell.skin=new THREE.Mesh(g,material);
    mesh.name='wreck:fractures';
    mesh.userData.rubble=true;
    mesh._tideBox=true;
    mesh.castShadow=cell.lod!==2;mesh.receiveShadow=true;
    opaque.parent.add(mesh);
  }

  function batch(cell,i,geometry,opaque,list,append){
    let mesh=cell.batches[i];
    if(!list.length){
      if(mesh){mesh.count=0;mesh.visible=false;}
      return;
    }
    if(!mesh||mesh.instanceMatrix.count<list.length){
      if(mesh){mesh.removeFromParent();mesh.dispose();}
      mesh=cell.batches[i]=new THREE.InstancedMesh(geometry,opaque.material,Math.max(32,Math.ceil(list.length*1.18)));
      mesh.name=['wreck:street','wreck:stone','wreck:trim','wreck:grit'][i];
      mesh.userData.rubble=true;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
      opaque.parent.add(mesh);
    }
    // 坍落楼板、断墙和大石块才需要完整日光阴影。散落的小砖渣本身
    // 已有地面接触暗部，避免整批跟着最近的断梁在多级阴影里重复画。
    mesh.castShadow=i===0?cell.lod<2:i===1&&cell.lod===0;
    mesh._minPixels=i>=2?1.65:0;
    mesh.count=0;
    for(const part of list)append(mesh,...part);
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.count)mesh.instanceColor.needsUpdate=true;
  }
  function draw(show,camera,range,opaque,append){
    if(!cells.size)return;
    const eye=camera?.position;
    const pixels=eye?innerHeight*.5*camera.projectionMatrix.elements[5]:0;
    if(eye)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const cell of cells.values()){
      const distance=show&&eye?cell.extent.distanceToPoint(eye):Infinity;
      // 全城连锁时只构建可能入镜的街区。在视野边缘留出移动和斜投影余量。
      sphere.copy(cell.sphere);sphere.radius+=Math.min(112,24+cell.extent.max.y*3.3);
      if(distance>range||distance>100&&!frustum.intersectsSphere(sphere)){
        if(cell.skin)cell.skin.visible=false;
        for(const m of cell.batches)if(m)m.visible=false;
        continue;
      }
      const span=camera.isOrthographicCamera?pixels:pixels/Math.max(1,distance);
      const lod=span>=(cell.lod===0?8.2:10.1)?0:span>=(cell.lod===2?4.37:3.56)?1:2;
      if(cell.dirty||lod!==cell.lod){
        cell.lod=lod;
        buildSkin(cell,opaque);
        const boxes=[],chips=[];
        for(const site of cell.sites)drawRemains(site,boxes,chips,lod===0,lod===2);
        // 按实际外接尺寸区分断件和散料，只在支撑、档位或损毁变化时分一次。
        // 不按每帧距离重排，也不碰承载和可再次破坏的实体列表。
        for(let k=0;k<2;k++){
          const all=k?chips:boxes,geometry=k?stone():opaque.geometry;
          const fine=[];
          let major=0;
          for(const part of all){
            const w=part[3],h=part[4],d=part[5];
            if(Math.max(w*h,w*d,h*d)<.157||h<.083&&Math.min(w,d)<.28)fine.push(part);
            else all[major++]=part;
          }
          all.length=major;
          batch(cell,k,geometry,opaque,all,append);
          batch(cell,k+2,geometry,opaque,fine,append);
        }
        cell.dirty=false;
      }
      cell.skin.visible=true;
      for(const m of cell.batches)if(m)m.visible=m.count>0;
    }
  }
  function attach(scene){
    for(const cell of cells.values()){
      if(cell.skin)scene.add(cell.skin);
      for(const mesh of cell.batches)if(mesh)scene.add(mesh);
    }
  }
  function reset(){
    for(const cell of cells.values()){
      if(cell.skin){cell.skin.removeFromParent();cell.skin.geometry.dispose();}
      for(const mesh of cell.batches)if(mesh){mesh.removeFromParent();mesh.dispose();}
    }
    cells.clear();
  }
  return {add,damage,attach,draw,reset};
})();
