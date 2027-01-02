// 街屋、海堤、桥梁和站场共享滨海场景的分块与视锥。
function bayScene(city,{roads,fixtures,cityPart,inMerge,railway}){
  const shells=tenementShells(),blocks=[],chunks=[],seaBridges=[],wallChunks=[];
  let root,body,luminous,lantern,shoreJoins;
  function build(){
    if(root)return root;
    root=new THREE.Group();root.name='bay-city';
    const kit=bayParts(root,chunks,cityPart);
    ({body,luminous,lantern}=kit);
    const shore=waterfrontEdges(city,kit);
    shoreJoins=shore.joins;
    seaCrossings(city,kit,roads,seaBridges);
    for(const b of city.beacons)CITYPARTS.group('beacon',()=>shore.beacon(b));
    streetTenements(city,kit,shells,roads,fixtures);
    accessGantries(city,kit,roads,inMerge);
    railway(kit);
    kit.finishBlocks();
    blocks.push(...kit.blocks.values());
    for(const b of chunks)if(b.walls)wallChunks.push(b);
    update(0,{});
    return root;
  }
  let sweeping=false;
  function update(dt,state){
    if(!root)return;
    lantern.color.setScalar(.32+2.85*DAY3.view.street);
    luminous.color.setScalar(.37+.72*DAY3.view.lamps);
    sweeping=!!state.wave;
  }
  const projected=new THREE.Box3();
  function intact(mesh){
    return !mesh.instanceMatrix.version&&!mesh.instanceColor?.version&&
      mesh.material.visible&&!BuildingCuts.pierced(mesh);
  }
  function cull(view,camera,roadCuts=false){
    // Swap the entire street row, never the upper floors independently.
    // Only after the 18 cm reveal projects to less than one pixel. Keep
    // detailed roofs during aerial inspection, collapses and demolition.
    const eye=camera?.position;
    const allow=!!camera?.isPerspectiveCamera&&!sweeping&&eye.y<42;
    const focal=allow?innerHeight*.5*camera.projectionMatrix.elements[5]:0;
    const roofView=allow?THREE.MathUtils.smoothstep(eye.y,8,42):0;
    for(const block of blocks){
      const bounds=block.bounds;
      const limit=allow?Math.max(155,focal*.18)*(block.coarse?.91:1.06)+roofView*camera.far:Infinity;
      const far=allow&&bounds.distanceToPoint(eye)>limit;
      const seen=far&&view.intersectsBox(bounds)&&!VISIBILITY3.covered(bounds,camera);
      // Offscreen blocks outside shadow reach need no per-panel work.
      block.coarse=far&&(!seen||block.members.every(intact));
      block.mesh.visible=seen&&block.coarse;
    }
    // 标牌、门架和站房都按实际几何范围判断，跨区的立柱和轨道不能因细长而被截掉。
    for(const b of chunks){
      const mesh=b.mesh,bounds=sweeping&&b.sweepBounds?b.sweepBounds:b.bounds;
      if(b.block?.coarse){mesh.visible=false;continue;}
      mesh.visible=view.intersectsBox(bounds)&&
        (!b.detailReach||!allow||bounds.distanceToPoint(eye)<focal*b.detailReach)&&
        !VISIBILITY3.covered(bounds,camera);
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
    if(!root?.parent||!root.visible||sweeping||roadCuts||!camera?.isPerspectiveCamera||camera.position.y>14)return;
    for(let p=root.parent;p;p=p.parent)if(!p.visible)return;
    // Use only proxies actually drawn this frame. Never occlude through a
    // switched-out row, a damaged facade or a gap in an individual building.
    for(const block of blocks){
      const m=block.mesh;
      if(!m.visible||!block.coarse||m.count!==m.instanceMatrix.count||
         m.material.transparent||!m.material.depthWrite||!intact(m))continue;
      for(const box of block.cover)if(view.intersectsBox(box))VISIBILITY3.wall(box);
    }
    if(camera.position.y>3)return;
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
