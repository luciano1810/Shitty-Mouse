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
    seaCrossings(city,kit,roads,seaBridges);
    for(const b of city.beacons)CITYPARTS.group('beacon',()=>shore.beacon(b));
    streetTenements(city,kit,shells,roads,fixtures);
    accessGantries(city,kit,roads,inMerge);
    railway(kit);
    update(0,{});
    return root;
  }
  let sweeping=false;
  function update(dt,state){
    if(!root)return;
    luminous.color.setScalar(.37+.72*DAY3.view.lamps);
    sweeping=!!state.wave;
  }
  function cull(view,camera){
    // 标牌、门架和站房都按实际几何范围判断，跨区的立柱和轨道不能因细长而被截掉。
    for(const b of chunks){
      const mesh=b.mesh,bounds=sweeping&&b.sweepBounds?b.sweepBounds:b.bounds;
      mesh.visible=view.intersectsBox(bounds)&&!VISIBILITY3.covered(bounds,camera);
    }
  }
  return {build,update,cull,seaBridges,
    setIndoor:shells.setIndoor,ruin:shells.ruin,setReplaced:shells.setReplaced,
    moveShell:shells.moveShell,shellFor:shells.shellFor,
    facadeMaterials:()=>[body,luminous].filter(Boolean),get shoreJoins(){return shoreJoins;}};
}
