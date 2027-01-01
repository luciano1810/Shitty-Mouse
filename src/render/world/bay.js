// 街屋、海堤、桥梁和站场共享滨海场景的分块与视锥。
function bayScene(city,{roads,fixtures,cityPart,inMerge,railway}){
  const shells=tenementShells(),chunks=[],seaBridges=[],wallChunks=[];
  let root,body,luminous,shoreJoins;
  function build(){
    if(root)return root;
    root=new THREE.Group();root.name='bay-city';
    const kit=bayParts(root,chunks,cityPart);
    ({body,luminous}=kit);
    const shore=waterfrontEdges(city,kit);
    shoreJoins=shore.joins;
    seaCrossings(city,kit,roads,seaBridges);
    for(const b of city.beacons)CITYPARTS.group('beacon',()=>shore.beacon(b));
    streetTenements(city,kit,shells,roads,fixtures);
    accessGantries(city,kit,roads,inMerge);
    railway(kit);
    for(const b of chunks)if(b.walls)wallChunks.push(b);
    update(0,{});
    return root;
  }
  let sweeping=false;
  function update(dt,state){
    if(!root)return;
    luminous.color.setScalar(.37+.72*DAY3.view.lamps);
    sweeping=!!state.wave;
  }
  const projected=new THREE.Box3();
  function cull(view,camera,roadCuts=false){
    // 标牌、门架和站房都按实际几何范围判断，跨区的立柱和轨道不能因细长而被截掉。
    for(const b of chunks){
      const mesh=b.mesh,bounds=sweeping&&b.sweepBounds?b.sweepBounds:b.bounds;
      mesh.visible=view.intersectsBox(bounds)&&!VISIBILITY3.covered(bounds,camera);
      if(mesh.userData.buildingShell&&mesh.castShadow){
        mesh._shadowOnly=false;
        if(!mesh.visible&&camera?.isPerspectiveCamera){
          const key=DAY3.view.key,r=Graphics.shadowDistance+1;
          const reach=Math.min(75,(bounds.max.y+.5)/Math.max(.1,key.y));
          if(bounds.distanceToPoint(camera.position)>r+reach)continue;
          projected.copy(bounds);
          projected.min.x-=Math.max(0,key.x*reach);projected.max.x-=Math.min(0,key.x*reach);
          projected.min.z-=Math.max(0,key.z*reach);projected.max.z-=Math.min(0,key.z*reach);
          projected.min.y=Math.min(0,projected.min.y);
          if(projected.distanceToPoint(camera.position)<r&&view.intersectsBox(projected)&&!VISIBILITY3.covered(projected,camera))
            mesh._shadowOnly=mesh.visible=true;
        }
      }
    }
    // 所有街屋先完成本帧显隐。仅用实际提交的首层实心侧墙遮住后方街具，
    // 不让同一批次的屋顶、窗框和承重墙互相剔除。
    // bay 材质也接收道路破口；有裁切时不利用它作遮挡。
    if(!root?.parent||!root.visible||sweeping||roadCuts||!camera?.isPerspectiveCamera||camera.position.y>3)return;
    for(let p=root.parent;p;p=p.parent)if(!p.visible)return;
    for(const b of wallChunks){
      const {mesh,walls}=b;
      if(!mesh.visible||mesh._shadowOnly||!mesh.material.visible||mesh.material.transparent||BuildingCuts.pierced(mesh))continue;
      const a=mesh.instanceMatrix.array;
      next:for(const {it,box} of walls){
        if(it.broken||it.owner?.broken||it.index>=mesh.count)continue;
        // 进屋、倾倒、损坏和替换都会改写实例。原位矩阵完全一致才允许遮挡。
        const offset=it.index*16;
        for(let k=0;k<16;k++)if(a[offset+k]!==Math.fround(it.m[k]))continue next;
        VISIBILITY3.wall(box);
      }
    }
  }
  return {build,update,cull,seaBridges,
    setIndoor:shells.setIndoor,ruin:shells.ruin,setReplaced:shells.setReplaced,
    moveShell:shells.moveShell,shellFor:shells.shellFor,
    facadeMaterials:()=>[body,luminous].filter(Boolean),get shoreJoins(){return shoreJoins;}};
}
