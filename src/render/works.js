// 32 米一块合并细节。所有地块共用铺装、标线和地面光池。
function worksScene(cityRef,roads,cityPart,worksite){
  const layout=worksPlots(cityRef,roads);
  const materials=worksMaterials();
  const painter=worksPainter(cityPart,materials);
  const paving=worksPaving(layout,materials,painter);
  const sites=worksSites(layout,materials,painter,paving);
  const fixtures=worksFixtures(cityPart,layout,materials,paving);
  const parking=worksParking(materials,fixtures);
  const construction=worksConstruction(materials,fixtures);
  const loading=worksLoading(materials,fixtures);
  const services=worksServices(materials,fixtures);
  const storage=worksStorage(materials,fixtures);
  const bridges=worksBridges(layout,materials,fixtures);
  const {surfaceYAt}=layout;
  const {getMaterials}=materials;
  const {CHUNK}=painter;
  const {buildGround}=paving;
  const {Site, chunks}=sites;
  const {parkInstances}=fixtures;
  const {gasStationList, genParking}=parking;
  const {genConstruction}=construction;
  const {genBusTerminal, genLoading}=loading;
  const {genSubstation, genWalled, genWasteTransfer}=services;
  const {genCompost, genOpenStorage, genRailSiding}=storage;
  const {genUnderGreen, genUnderParking, genUnderSkate, genUnderStorage}=bridges;
  var DETAIL_RADIUS = 148;
  var VIS_INTERVAL = 0.18;
  const GEN = {
    parking: genParking,
    construction: genConstruction,
    loading: genLoading,
    busterminal: genBusTerminal,
    wastetransfer: genWasteTransfer,
    substation: genSubstation,
    walled: genWalled,
    openstorage: function (s) { genOpenStorage(s, false); },
    containeryard: function (s) { genOpenStorage(s, true); },
    railsiding: genRailSiding,
    compost: genCompost,
    underparking: genUnderParking,
    understorage: genUnderStorage,
    underskate: genUnderSkate,
    undergreen: genUnderGreen
  };
  function flushChunk(ch,root) {
    var m = getMaterials();
    var g = new THREE.Group();
    g.name = 'cw3:' + ch.cx + ',' + ch.cz;
    var fams = ['solid', 'metal', 'glass', 'glow', 'sign'];
    for (var i = 0; i < fams.length; i++) {
      var fam = fams[i], buf = ch.painter.buf[fam];
      if (!buf || buf.empty()) continue;
      var mesh = new THREE.Mesh(buf.geometry(), m[fam]);
      mesh.name = 'cw3:' + fam + ':' + ch.cx + ',' + ch.cz;
      mesh.castShadow = false;
      mesh.receiveShadow = fam === 'solid' || fam === 'metal';
      mesh.frustumCulled = true;
      if (fam === 'glass') mesh.renderOrder = 1;
      g.add(mesh);
      ch.meshes.push(mesh);
    }
    var box = new THREE.Box3();
    if (ch.parked){
      for (var pi = 0; pi < ch.parked.length; pi++){
        var e = ch.parked[pi].pose.elements;
        box.expandByPoint(new THREE.Vector3(e[12], e[13], e[14]));
      }
      if (!box.isEmpty()) box.expandByScalar(3.5);
    }
    if(ch.clusters){
      for(const {pose} of ch.clusters){
        const a=pose.elements,r=Math.hypot(a[0],a[2])*1.21,h=a[5]*1.19;
        box.expandByPoint(new THREE.Vector3(a[12]-r,a[13]-h,a[14]-r));
        box.expandByPoint(new THREE.Vector3(a[12]+r,a[13]+h,a[14]+r));
      }
    }
    parkInstances(ch,g,m.metal);
    // 破坏与修复已经绑定到几何属性，不再保留每个街区的构建数组。
    ch.painter = null;
    if (!ch.meshes.length) return;
    for (var mi = 0; mi < ch.meshes.length; mi++){
      var cm = ch.meshes[mi];
      cm.matrixAutoUpdate = false;
      cm.updateMatrix();
      if (!cm.isInstancedMesh && cm.geometry){
        if (!cm.geometry.boundingBox) cm.geometry.computeBoundingBox();
        if (cm.geometry.boundingBox && !cm.geometry.boundingBox.isEmpty()) box.union(cm.geometry.boundingBox);
      }
    }
    g.matrixAutoUpdate = false;
    g.updateMatrixWorld(true);
    g.matrixWorldAutoUpdate = false;
    if (!box.isEmpty()){
      g._cullSphere = box.getBoundingSphere(new THREE.Sphere());
      g._cullCast = false;
    }
    root.add(g);
    chunkList.push({x:(ch.cx+.5)*CHUNK,z:(ch.cz+.5)*CHUNK,group:g});
  }

  const chunkList=[];
  function build(){
    const root=new THREE.Group();
    root.name='cw3:root';
    for(const f of cityRef.fillers){
      const generate=GEN[f.kind];
      if(!generate||STREET_SPACE.reservedLot(f))continue;
      if(f.meta?.project&&f.meta.project===cityRef.worksite.id)worksite.build(root);
      else generate(new Site(f));
    }
    buildGround(root);
    for(const chunk of chunks.values())flushChunk(chunk,root);
    chunks.clear();
    return root;
  }
  let lastCamX=0,lastCamZ=0,visTimer=VIS_INTERVAL;
  function update(dt,p){
    worksite.visible(p);
    visTimer+=dt;
    if(visTimer<VIS_INTERVAL&&Math.abs(p.x-lastCamX)+Math.abs(p.z-lastCamZ)<=3.5)return;
    visTimer=0;
    lastCamX=p.x;
    lastCamZ=p.z;
    for(const ch of chunkList){
      const dx=ch.x-p.x,dz=ch.z-p.z;
      ch.group.visible=dx*dx+dz*dz<DETAIL_RADIUS*DETAIL_RADIUS;
    }
  }
  return {KINDS:Object.keys(GEN),build,update,surfaceYAt,gasStations:()=>gasStationList.slice()};
}
