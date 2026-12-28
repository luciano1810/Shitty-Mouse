// 街屋、海堤、桥梁和站场共享滨海场景的分块与视锥。
function bayScene(city,{roads,fixtures,cityPart,inMerge,railway}){
  const shells=tenementShells(),chunks=[],seaBridges=[];
  let root,body,luminous,shoreJoins;
  function build(){
    if(root)return root;
    root=new THREE.Group();root.name='bay-city';
    const kit=bayParts(root,chunks,cityPart);
    ({body,luminous}=kit);
    const shore=waterfrontEdges(city,kit);
    shoreJoins=shore.joins;
    kit.mode.group='bridge';
    seaCrossings(city,kit,roads,seaBridges);
    kit.mode.group=null;
    for(const b of city.beacons)CITYPARTS.group('beacon',()=>shore.beacon(b));
    streetTenements(city,kit,shells,roads,fixtures);
    kit.mode.group='signs';
    accessGantries(city,kit,roads,inMerge);
    kit.mode.group='rail';
    railway(kit);
    update(0,{player:{x:22,z:16}});
    return root;
  }
  let sweeping=false;
  function update(dt,state){
    if(!root)return;
    luminous.color.setScalar(.37+.72*DAY3.view.lamps);
    sweeping=!!state.wave;
    const p=state.player;
    // 从路口、门窗也能望见远处街屋。整栋外壳、窗和屋檐按实际包围盒裁剪，
    // 小件与标牌仍走局部预算，不能因为提高相机远端就唤醒全城的细节。
    for(const b of chunks)b.mesh.visible=b.inRange=
      b.mesh.userData.buildingShell||(sweeping&&!b.small)||
      (p.x-b.x)**2+(p.z-b.z)**2<(sweeping?108:b.range)**2;
  }
  function cull(view,camera){
    // 这些静态实例只接收阴影。列车和其他运动部件由各自的模型更新。
    const pixels=camera?innerHeight*.5*camera.projectionMatrix.elements[5]:0;
    for(const b of chunks){
      const mesh=b.mesh,bounds=sweeping&&b.sweepBounds?b.sweepBounds:b.bounds;
      mesh.visible=b.inRange&&view.intersectsBox(bounds)&&!VISIBILITY3.covered(bounds,camera);
      if(!mesh.visible||!camera||!b.counts&&!b.fine)continue;
      const depth=camera.isOrthographicCamera?1:Math.max(1,bounds.distanceToPoint(camera.position));
      const scale=pixels/depth;
      // Tiny fasteners and rail webs vanish before long supporting spans.
      // Use nearest depth, so the zoomed end of a block stays sharp.
      if(b.fine&&scale<4.5){mesh.visible=false;continue;}
      if(b.counts){
        const band=scale>=15?4:scale>=10?3:scale>=6?2:scale>=3.3?1:0;
        mesh.count=b.counts[band];
        if(!mesh.count)mesh.visible=false;
      }
    }
  }
  return {build,update,cull,seaBridges,
    setIndoor:shells.setIndoor,ruin:shells.ruin,setReplaced:shells.setReplaced,
    moveShell:shells.moveShell,shellFor:shells.shellFor,
    facadeMaterials:()=>[body,luminous].filter(Boolean),get shoreJoins(){return shoreJoins;}};
}
