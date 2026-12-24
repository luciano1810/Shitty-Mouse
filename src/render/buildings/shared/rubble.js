// 主残骸与临时碎屑分开存储。按街区和几何体合批，支撑变化只重建所属街区。
const RubbleView=(()=>{
  const cells=new Map();
  const key=(x,z)=>Math.floor(x/72)+':'+Math.floor(z/72);
  function add(site){
    const {x,z}=site,id=key(x,z);
    let cell=cells.get(id);
    if(!cell){
      cell={x:(Math.floor(x/72)+.5)*72,z:(Math.floor(z/72)+.5)*72,sites:[],batches:[]};
      cells.set(id,cell);
    }
    cell.sites.push(site);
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
    return rock;
  }

  let material;
  function buildSkin(cell,opaque){
    if(cell.skin){
      cell.skin.removeFromParent();
      cell.skin.geometry.dispose();
      cell.skin=null;
    }
    const skin=rubbleSkin();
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
    mesh.castShadow=mesh.receiveShadow=true;
    opaque.parent.add(mesh);
  }

  function batch(cell,i,geometry,opaque,list,append){
    let mesh=cell.batches[i];
    if(!mesh||mesh.instanceMatrix.count<list.length){
      if(mesh){mesh.removeFromParent();mesh.dispose();}
      mesh=cell.batches[i]=new THREE.InstancedMesh(geometry,opaque.material,Math.max(32,Math.ceil(list.length*1.18)));
      mesh.name=i?'wreck:stone':'wreck:street';
      mesh.userData.rubble=true;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
      opaque.parent.add(mesh);
    }
    mesh.count=0;
    for(const part of list)append(mesh,...part);
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.count)mesh.instanceColor.needsUpdate=true;
  }
  function draw(show,eye,range,opaque,append){
    for(const cell of cells.values()){
      const distance=show&&eye?Math.hypot(cell.x-eye.x,cell.z-eye.z):Infinity;
      if(distance>range){
        if(cell.skin)cell.skin.visible=false;
        for(const m of cell.batches)m.visible=false;
        continue;
      }
      if(cell.dirty)buildSkin(cell,opaque);
      if(cell.skin)cell.skin.visible=true;
      const detail=distance<(cell.detail?121:99);
      if(cell.dirty||detail!==cell.detail){
        const boxes=[],chips=[];
        for(const site of cell.sites)drawRemains(site,boxes,chips,detail);
        batch(cell,0,opaque.geometry,opaque,boxes,append);
        batch(cell,1,stone(),opaque,chips,append);
        cell.dirty=false;cell.detail=detail;
      }
      for(const m of cell.batches)m.visible=m.count>0;
    }
  }
  function attach(scene){
    for(const cell of cells.values()){
      if(cell.skin)scene.add(cell.skin);
      for(const mesh of cell.batches)scene.add(mesh);
    }
  }
  function reset(){
    for(const cell of cells.values()){
      if(cell.skin){cell.skin.removeFromParent();cell.skin.geometry.dispose();}
      for(const mesh of cell.batches){mesh.removeFromParent();mesh.dispose();}
    }
    cells.clear();
  }
  return {add,damage,attach,draw,reset};
})();
