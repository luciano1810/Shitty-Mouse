// 街屋、海堤、桥梁和站场共享滨海场景的分块与视锥。
function bayScene(city,{roads,fixtures,cityPart,doorSpec,inMerge,railway}){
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
    streetTenements(city,kit,shells,roads,fixtures,doorSpec);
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
    // 高位镜头能越过几排街屋。此时用完整的相机视锥，窗、檐和主体一起保留。
    for(const b of chunks)b.mesh.visible=b.inRange=sweeping||(p.x-b.x)**2+(p.z-b.z)**2<b.range*b.range;
  }
  function cull(view){
    // 这些静态实例只接收阴影。列车和其他运动部件由各自的模型更新。
    for(const b of chunks)b.mesh.visible=b.inRange && view.intersectsBox(sweeping&&b.sweepBounds?b.sweepBounds:b.bounds);
  }
  return {build,update,cull,seaBridges,
    setIndoor:shells.setIndoor,ruin:shells.ruin,setReplaced:shells.setReplaced,
    moveShell:shells.moveShell,shellFor:shells.shellFor,
    facadeMaterials:()=>[body,luminous].filter(Boolean),get shoreJoins(){return shoreJoins;}};
}
