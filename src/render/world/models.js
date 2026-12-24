// 同一配方只测量一次。选址失败后重试时不装配场景，也不重复烘焙车队。
const StreetModels=(()=>{
  const sizes=new WeakMap(),levels=new WeakMap();
  let cube,paint;
  function assemble(spec,people,build,locate){
    let shape=sizes.get(spec),mesh;
    if(!shape){
      mesh=build();
      shape=SpawnArea.footprint(SpawnView.measure(mesh),people);
      sizes.set(spec,shape);
    }
    const spot=locate(shape);
    if(!spot)return null;
    return {spot,mesh:mesh||build()};
  }

  // 用原配方的矩阵与颜色降细分，车轮、盖板、招牌等会动的子件仍保留挂点。
  function distant(parts){
    const simpler=[];
    const size=new THREE.Vector3();
    for(const part of parts){
      const {g,m,c}=part;
      const dims=g.parameters;
      if(g.type==='SphereGeometry'){
        simpler.push({g:RIG.sphG(1,5,4),m,c});
      }else if(g.type==='CylinderGeometry'){
        simpler.push({g:RIG.cylG(dims.radiusTop,dims.radiusBottom,dims.height,6),m,c});
      }else{
        if(!g.boundingBox)g.computeBoundingBox();
        g.boundingBox.getSize(size);
        cube??=new THREE.BoxGeometry();
        simpler.push({g:cube,m:m.clone().scale(size),c});
      }
    }
    return RIG.bake(simpler);
  }
  function modelFactory(prefix){
    return MeshKit.models(prefix,{
      material:()=>paint??=new THREE.MeshLambertMaterial({vertexColors:true}),
      baked(near,parts){
        if(near.index.count>180)levels.set(near,{near,parts});
      }
    });
  }
  function detail(group,distance){
    const far=distance>(group.coarse?24:30);
    if(far===!!group.coarse)return;
    group.coarse=far;
    group.traverse(o=>{
      const pair=levels.get(o.geometry);
      if(!pair)return;
      if(!pair.far){
        pair.far=distant(pair.parts);
        pair.parts=null;
        levels.set(pair.far,pair);
      }
      o.geometry=far?pair.far:pair.near;
    });
  }
  // 配件和光锥也只烘焙一次。每个实例有自己的姿态、显示开关和车轮矩阵。
  function template(build){
    let original;
    return ()=>(original??=build()).clone();
  }
  function cone(radius,length,color,opacity,sides=12){
    return template(()=>new THREE.Mesh(new THREE.ConeGeometry(radius,length,sides,1,true),
      new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false})));
  }
  function trim(build){
    return template(()=>{
      const parts=[],lights=[],group=new THREE.Group();
      build(parts,lights);
      group.add(new THREE.Mesh(RoadModels.bakeTrim(parts),RoadModels.vehicleFinish()));
      if(lights.length)group.add(new THREE.Mesh(RIG.bake(lights),RIG.matGlow()));
      return group;
    });
  }
  // 基础车型仅烘焙一次。同一涂装共用几何和材质，车轮矩阵与装饰动画独立。
  const cars=new Map();
  function vehicle(kind,color,dimensions){
    const key=[kind,color,dimensions.len,dimensions.wid].join('/');
    if(!cars.has(key))cars.set(key,RoadModels.vehicleMesh(kind,color,dimensions));
    const original=cars.get(key),group=new THREE.Group();
    const {wheel,roof,len,wid}=original.userData;
    group.userData={wheel,roof,len,wid};
    for(const child of original.children){
      const part=child.clone();
      group.add(part);
      if(child===original.userData.wheelMesh)group.userData.wheelMesh=part;
    }
    return group;
  }
  return {modelFactory,assemble,detail,vehicle,template,cone,trim};
})();
