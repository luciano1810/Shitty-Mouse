// 街屋、海堤、桥梁和站场共享滨海场景的分块与视锥。
function bayScene(city,{roads,fixtures,cityPart,inMerge,railway}){
  const shells=tenementShells(),chunks=[],seaBridges=[],wallChunks=[],scenery=[];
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
    for(const b of chunks)(b.walls?wallChunks:scenery).push(b);
    update(0,{});
    return root;
  }
  let sweeping=false;
  function update(dt,state){
    if(!root)return;
    luminous.color.setScalar(.37+.72*DAY3.view.lamps);
    sweeping=!!state.wave;
  }
  function prewarm(){
    // prepare_world 在 init 命令前建城。等宿主给出完整细节选项再准备远景缓冲。
    if(Tide.fullDetail)return;
    for(const b of chunks)if(b.rods&&b.beams===undefined)b.beams=bayBeamLod(b.mesh,b.walls);
  }
  function select(list,view,camera,cutAt=null){
    // 标牌、门架和站房都按实际几何范围判断，跨区的立柱和轨道不能因细长而被截掉。
    for(const b of list){
      const mesh=b.mesh,bounds=sweeping&&b.sweepBounds?b.sweepBounds:b.bounds;
      // 每次写入只会递增版本。已编辑的原批次不会再选中预热副本，
      // 放开它和实例句柄的引用，临时遮挡、涌浪和相机切换则保留。
      if(b.beams&&(b.beams.matrices.version||b.beams.colors.version))mesh._farBeams=b.beams=null;
      // 可用来遮挡别人的墙体、扫掠中的桥梁和受损批次须通过完整的可见性测试。
      const scenery=!b.walls&&!sweeping&&!mesh.instanceMatrix?.version&&!mesh.instanceColor?.version;
      mesh.visible=view.intersectsBox(bounds)&&!VISIBILITY3.covered(bounds,camera,scenery);
      if(!mesh.visible||(!b.staticBox&&!b.decor&&!b.beams))continue;
      const intact=!sweeping&&!mesh.instanceMatrix?.version&&!mesh.instanceColor?.version&&!BuildingCuts.pierced(mesh);
      // 有破口才需要区分。完整静态远景没有路面裁切，也超出凹凸细节的 26 米范围。
      // 按相机和本次显隐判断，不能改写对象永久的 roadSurface 标记。
      if(b.staticBox)mesh._uncutView=cutAt&&intact&&bounds.distanceToPoint(camera.position)>32&&
        !cutAt(bounds)?camera:null;
      if(b.decor&&intact&&VISIBILITY3.distant(bounds,camera,b,4.5,40))mesh.visible=false;
      const beam=b.beams;
      if(beam)mesh._farBeams=intact&&beam.matrices===mesh.instanceMatrix&&beam.colors===mesh.instanceColor&&
        mesh.count===beam.matrices.count&&VISIBILITY3.distant(bounds,camera,b,4.4)?beam:null;
    }
  }
  function cull(view,camera,cutAt=null){
    // 先选出侧墙，其他段可以复用它们的遮挡。完整细节模式沿用原来的单次筛选。
    if(Tide.fullDetail)select(chunks,view,camera);
    else select(wallChunks,view,camera,cutAt);
    addWalls(camera,cutAt);
    if(!Tide.fullDetail)select(scenery,view,camera,cutAt);
  }
  function addWalls(camera,cutAt){
    // 所有街屋先完成本帧显隐。仅用实际提交的首层实心侧墙遮住后方街具，
    // 不让同一批次的屋顶、窗框和承重墙互相剔除。
    // bay 材质也接收道路破口。排除与破口相交的整批街墙，保留其他街区的遮挡。
    if(!root?.parent||!root.visible||sweeping||(cutAt&&Tide.fullDetail)||!camera?.isPerspectiveCamera||camera.position.y>3)return;
    for(let p=root.parent;p;p=p.parent)if(!p.visible)return;
    for(const b of wallChunks){
      const {mesh,walls}=b;
      if(!mesh.visible||!mesh.material.visible||mesh.material.opacity===0||mesh.material.transparent||BuildingCuts.pierced(mesh))continue;
      if(cutAt&&cutAt(b.bounds))continue;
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
  return {build,prewarm,update,cull,seaBridges,
    setIndoor:shells.setIndoor,ruin:shells.ruin,setReplaced:shells.setReplaced,
    moveShell:shells.moveShell,shellFor:shells.shellFor,
    facadeMaterials:()=>[body,luminous].filter(Boolean),get shoreJoins(){return shoreJoins;}};
}
