// node tools/checks/verify_wildlife.cjs tools/checks/check_sightlines.js
(()=>{
  if(!R3.scene)R3.init();
  WRECK3.build(R3.scene);
  CITYBREACH.build(R3.scene);
  TIDE_WRECKAGE.prepare(R3.scene);
  R3.scene.add(CB3.build());
  const bay=CBAY.build();
  if(!bay.parent)R3.scene.add(bay);
  CITYPARTS.commit();
  const models=CITY3D.buildings.map(b=>CB3.buildingAt(b.id)).filter(Boolean);
  const ordinary=models.filter(b=>b.generatedRoof);
  const profiles=new Set(ordinary.flatMap(b=>b.crownParts.map(p=>p.mesh.name)));
  const decks=new Set(ordinary.flatMap(b=>b.crownParts.filter(p=>p.mesh.name.includes(':deck:')).map(p=>p.color)));
  assert.ok(profiles.size>=4&&decks.size>=6,'随机楼屋面设备和铺装有变化');
  assert.ok(models.filter(b=>b.landmark||b.raw.planningHall||b.raw.complex||b.highrise)
    .every(b=>!b.generatedRoof),'预设楼冠与展馆不使用普通楼屋面');
  const flatRoofs=ordinary.filter(b=>b.roofPreview);
  const planned=flatRoofs.filter(b=>b.roofPreview.zones.length);
  const styles=new Set(planned.flatMap(b=>b.roofPreview.zones.map(z=>z.kind)));
  // 玩家从电视塔俯瞰的连续屋面。对比主平面，换色和换朝向都不算新布局。
  const district=id=>CB3.buildingAt('bld-residential-mid-'+id);
  const lots=['097','098','094','110'].map(district);
  const identities=lots.map(b=>b.gardenDesign||b.roofPreview.zones[0]?.kind);
  assert.ok(identities.every(Boolean)&&new Set(identities).size===4,'相邻花园和水塔住宅各有独立布局 '+identities);
  for(const kind of ['court','conservatory','laundry'])assert.ok(styles.has(kind),'住宅可用的不同屋面 '+kind);
  for(const kind of ['circle','grove','allotment','cross']){
    const b=ordinary.find(b=>b.gardenDesign===kind);
    assert.ok(b,'花园布局 '+kind);
    const {items}=CB3.rooftop(b.id);
    for(const key of ['food','rest','hatch'])assert.ok(items.some(o=>o.kind===key),kind+' 有互动 '+key);
  }
  assert.ok(styles.has('pergola')&&styles.has('monitor')&&styles.has('herbs'),'大屋顶有配套花架、天窗和菜床');
  assert.ok(planned.some(b=>b.roofPreview.walk.length),'铺装从检修口通向活动区');
  const tanks=flatRoofs.filter(b=>b.style.roof==='tank');
  assert.ok(tanks.length&&tanks.every(b=>b.roofPreview.tank),'保留随机楼的屋顶水塔');
  for(const b of flatRoofs){
    const bb=FacadeShape.polyBBox(b.tiers.at(-1).poly);
    const {occupied,zones}=b.roofPreview;
    for(const [i,o] of occupied.entries()){
      assert.ok(o.x0>=bb.x0&&o.x1<=bb.x1&&o.z0>=bb.z0&&o.z1<=bb.z1,'设备不超出顶层 '+b.id);
      if(o.path)continue;
      for(const p of occupied.slice(0,i)){
        assert.ok(o.x1<=p.x0||o.x0>=p.x1||o.z1<=p.z0||o.z0>=p.z1,'各区与检修口互不重叠 '+b.id);
      }
    }
    for(const {x,z,w,d,q} of zones){
      const rx=(q%2?d:w)/2,rz=(q%2?w:d)/2;
      assert.ok(occupied.some(p=>x-rx>=p.x0&&x+rx<=p.x1&&z-rz>=p.z0&&z+rz<=p.z1),'设施按旋转后的尺寸占位 '+b.id);
    }
  }
  for(const [design,action] of Object.entries({orchard:'food',terrace:'rest',solar:'solar',utility:'fan'})){
    const b=planned.find(b=>b.roofPreview.zones[0].kind===design);
    assert.ok(b,'有主区 '+design);
    const {items}=CB3.rooftop(b.id),{tank,access,zones}=b.roofPreview,zone=zones[0];
    const hatch=items.find(o=>o.kind==='hatch');
    assert.ok(hatch&&hatch.x===access.x&&hatch.z===access.z+access.face*1.83,'落脚点与检修口一致 '+b.id);
    assert.ok(items.some(o=>o.kind===action&&Math.abs(o.x-zone.x)<(zone.q%2?zone.d:zone.w)/2&&
      Math.abs(o.z-zone.z)<(zone.q%2?zone.w:zone.d)/2),'可互动 '+design);
    if(tank)assert.ok(items.some(o=>o.kind==='tank'&&o.x===tank.x&&o.z===tank.z),'远近水塔位置相同');
  }
  // 遍历整张地图的顶层轮廓。实装平顶按主设施分类，街屋从实例名反查；
  // 跨模型的光伏、育苗房、花箱和露台共用分类，不依赖配色、朝向与附属机组。
  const roofs=[],streets=new Set(),ridges=new Map();
  function register(b,bb,family,design){
    assert.ok(design,'未安装主设施 '+b.id);
    roofs.push({id:b.id,name:b.name,district:b.district,family,design,x:bb.x0,z:bb.z0,w:bb.w,d:bb.d});
  }
  for(const b of ordinary){
    const bb=FacadeShape.polyBBox(b.tiers.at(-1).poly);
    if(b.style.roof==='saw'){
      const layout=[];
      // 统一按六跨取样，排除屋面长宽、跨度数、漆色等因素。
      for(let i=0;i<6;i++)ridgeLights(b,i,6,(x0,x1,z0,z1)=>layout.push([i,x0,x1,z0,z1]));
      assert.ok(layout.length&&b.crownParts.some(o=>o.mesh.name.includes(':ridgeLight:')),'锯齿屋面采光板 '+b.id);
      ridges.set(b.sawDesign,JSON.stringify(layout));
      register(b,bb,'saw','saw-'+b.sawDesign);
    }else if(b.style.roof==='garden'){
      register(b,bb,'garden',b.gardenDesign);
    }else{
      const primary=b.roofPreview?.zones[0]?.kind;
      assert.equal(primary,b.flatDesign,'平顶有主设施 '+b.id);
      register(b,bb,'flat',primary);
    }
  }
  assert.equal(new Set(ridges.values()).size,6,'六种锯齿屋面有不同采光轮廓');
  const aliases={garden:'orchard',nursery:'conservatory',awning:'terrace'};
  for(const b of CITY3D.infill){
    const fittings=[],windows=[];
    for(const {mesh} of CBAY.shellFor(b.id)||[]){
      const panel=mesh.name.match(/street-gable-(\w+)/)?.[1];
      if(panel)windows.push(panel);
      const shape=mesh.name.match(/street-roof-(\w+)/)?.[1];
      if(!shape)continue;
      assert.ok(!b.marketShop&&!b.landmark&&!b.liveInterior&&!b.legacy&&b.district!=='oldtown','固定街屋保持原样');
      streets.add(shape);
      fittings.push(shape);
    }
    const r=RoofPlan.small(b);
    if(b.production!=='standard'||!b.infill||b.fringe||b.marketShop||b.landmark||b.liveInterior||b.legacy||b.district==='oldtown'){
      assert.ok(!windows.length&&!fittings.length&&!r?.streetDesign,'非随机屋顶 '+b.id);
      continue;
    }
    const pitched=fittings.includes('gable');
    const main=fittings.find(s=>!['cooler','louvers','turbine'].includes(s));
    const design=pitched?(windows[0]||'plain'):(aliases[main]||main);
    assert.equal(design,r?.streetDesign,'登记的屋面与实装一致 '+b.id);
    assert.ok(r.items.some(o=>o.kind==='hatch'),'街屋检修盖 '+b.id);
    register(b,{x0:b.x0,z0:b.y0,w:b.w,d:b.d},pitched?'gable':b.kind==='warehouse'?'shed':'row',design);
  }
  for(const kind of ['garden','solar','cooler','monitor','gable','louvers','turbine','nursery','cistern','duct','lantern','awning'])
    assert.ok(streets.has(kind),'街屋屋面 '+kind);
  const pairs=[],repeats=[];
  for(let i=0;i<roofs.length;i++)for(let j=0;j<i;j++){
    const a=roofs[i],b=roofs[j];
    const dx=Math.max(0,a.x-b.x-b.w,b.x-a.x-a.w),dz=Math.max(0,a.z-b.z-b.d,b.z-a.z-a.d);
    const gap=Math.hypot(dx,dz);
    if(gap>15)continue;
    pairs.push([a.id,b.id,+gap.toFixed(2)]);
    if(a.design===b.design)repeats.push([a.id,b.id,a.design]);
  }
  assert.ok(roofs.length>=947&&pairs.length>=1887,'全城核对不能漏掉已登记的街区');
  assert.equal(repeats.length,0,'15 米内相邻屋顶重复 '+JSON.stringify(repeats.slice(0,10)));
  const home=CITY3D.infill.find(b=>b.production==='standard'&&!b.marketShop);
  const cx=home.x0+home.w/2,cz=home.y0+home.d/2;
  const cam=new THREE.PerspectiveCamera(55,1.6,.05,R3.camera.far);
  cam.position.set(cx-590,2,cz);
  cam.lookAt(cx,home.height*.5,cz);cam.updateMatrixWorld(true);
  const clip=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4()
    .multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  CBAY.update(0,{player:cam.position});
  CBAY.cull(clip,cam);
  const shell=CBAY.shellFor(home.id).filter(p=>p.mesh.userData.buildingShell);
  // 远景按街区合批。核对同一栋楼从地面到屋顶的实际包围盒，不能只剩楼冠。
  const rows=[],bounds=new THREE.Box3(),pose=new THREE.Matrix4();
  bay.traverseVisible(mesh=>{
    if(!mesh.name.startsWith('bay:row:'))return;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,pose);
      if(Math.abs(pose.elements[12]-cx)>.001||Math.abs(pose.elements[14]-cz)>.001)continue;
      bounds.copy(mesh.geometry.boundingBox).applyMatrix4(pose);
      rows.push(mesh);
    }
  });
  assert.equal(rows.length,1,'平视远处街屋时每个地块只提交一个远景实例');
  assert.ok(Math.abs(bounds.min.y)<.001&&Math.abs(bounds.max.y-home.height)<.001&&
    Math.abs(bounds.max.x-bounds.min.x-home.w+.1)<.001&&
    Math.abs(bounds.max.z-bounds.min.z-home.d+.1)<.001,'远景街屋保留地面、屋顶与地块轮廓');
  assert.ok(shell.length&&shell.every(p=>!p.mesh.visible),'远景不重复提交近景墙板');
  cam.position.set(cx-54,2,cz);
  cam.lookAt(cx,home.height*.5,cz);cam.updateMatrixWorld(true);
  clip.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  CBAY.cull(clip,cam);
  assert.ok(!rows[0].visible&&shell.every(p=>p.mesh.visible&&p.index<p.mesh.count),'靠近街屋时整体恢复详细楼壳');
  const flat=ordinary.find(b=>b.roofPreview?.units.length);
  assert.ok(flat,'有通风机组的随机楼');
  const eye=new THREE.Vector3(flat.cx+720,4,flat.cz),matrix=new THREE.Matrix4();
  CB3.update(0,eye,{player:eye});
  // 用同一相机对比逐实例路径和缓存路径，检查切镜头、楼栋损毁和恢复。
  const tower=models.find(b=>b._farActive&&b.farParts?.length&&b.farBatch.mesh.count>4);
  assert.ok(tower,'有多段退台的远楼');
  const batch=tower.farBatch.mesh;
  const visible=s=>clip.intersectsSphere(s);
  const probe=new THREE.Sphere();
  function project(fast){
    const ids=[];
    ModelProjection.draw(batch,cam,(mesh,g,band)=>{
      const slots=band?Array.from(band.index.subarray(0,band.count)):Array.from({length:mesh.count},(_,i)=>i);
      ids.push([mesh.geometry.lods.findIndex(l=>l.geometry===g),slots]);
    },visible,fast?(x,y,z,negR)=>{
      probe.center.set(x,y,z);probe.radius=-negR;
      return visible(probe);
    }:null);
    return ids;
  }
  function survey(x,y,z,on){
    cam.position.set(x,y,z);
    cam.lookAt(tower.cx,tower.height/2,tower.cz);
    cam.updateMatrixWorld(true);
    clip.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const result=project(true);
    assert.deepEqual(result,project(false),'同一帧的投影档位和槽位一致');
    const sent=new Set(result.flatMap(r=>r[1]));
    for(const slot of [tower.bodySlot,...tower.farParts.map(p=>p.slot)]){
      assert.equal(sent.has(slot),on,'退台与主楼同时提交 '+slot);
    }
  }
  survey(tower.cx-720,2,tower.cz,true);
  survey(tower.cx,147,tower.cz+520,true);
  CB3.ruin(tower.id,true);
  survey(tower.cx,147,tower.cz+520,false);
  CB3.ruin(tower.id,false);
  CB3.update(0,eye,{player:eye});
  survey(tower.cx,147,tower.cz+520,true);
  const roofActive=on=>flat.crownParts.every(({mesh,slot})=>{
    mesh.getMatrixAt(slot,matrix);
    return on?mesh.visible&&matrix.determinant()>0:matrix.determinant()===0;
  });
  assert.ok(flat.lod===2&&roofActive(true),'远处设备与楼体同时显示');
  CB3.ruin(flat.id,true);
  assert.ok(roofActive(false),'损毁后不留悬空设备');
  CB3.ruin(flat.id,false);
  CB3.update(0,eye,{player:eye});
  assert.ok(roofActive(true),'还原远景设备');
  return {roofs,pairs,repeats};
})();
