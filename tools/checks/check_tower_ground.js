// node tools/checks/verify_wildlife.cjs tools/checks/check_tower_ground.js
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  CITYDECK.build(CITY3D);
  CR3.build();
  const props=CP3.build(),parks=CG3.build();
  CITYPARTS.commit();
  CG3.update(.04);
  // 电视塔南望。镜湖北岸两块地必须有立体设施、小径和泳池，不能只剩底层铺装。
  const camera=new THREE.PerspectiveCamera(55,1.6,.08,1800);
  camera.position.set(727,147.65,205.35);camera.lookAt(727,0,370);camera.updateMatrixWorld();
  const view=new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const key of ['cg:15,7','cg:16,7']){
    const block=parks.getObjectByName(key);
    assert.ok(block?.visible&&view.intersectsSphere(block._cullSphere),key);
    for(const name of key==='cg:15,7'?['cg:mark','cg:solid','cg:water']:['cg:mark','cg:solid']){
      const mesh=block.getObjectByName(name);
      assert.ok(mesh?.visible&&view.intersectsBox(mesh.geometry.boundingBox),key+' '+name);
      const {index,attributes}=mesh.geometry;
      assert.ok(index.count%3===0&&index.array.every(i=>i<attributes.position.count),key+' indices');
    }
  }
  const crowns=parks.children.filter(m=>m.name==='cg:foliage'&&view.intersectsSphere(m._cullSphere));
  assert.ok(crowns.length&&crowns.every(m=>m.visible&&m.count>0&&!m._minPixels));
  // The render frame culls against the final camera after the world update.
  VISIBILITY3.beginFrame(camera);
  CP3.cull(view,camera);
  CR3.cull(view,camera);
  assert.ok(CR3.stats().visibleChunks>0,'south-facing elevated roads');
  let detailed=0,distant=0;
  for(const group of props.children){
    if(!group.visible||!group.name.startsWith('cp3:chunk:'))continue;
    const sources=group.children.filter(m=>/^cp3:(solid|foliage|metal):/.test(m.name));
    if(!sources.length)continue;
    const instances=group.children.filter(m=>m.name.startsWith('cp3:distant:'));
    assert.ok(instances.length&&instances.every(m=>m.count>0&&m.instanceColor.count===m.count),group.name);
    const coarse=instances[0].visible;
    assert.ok(sources.every(m=>m.visible!==coarse)&&instances.every(m=>m.visible===coarse),group.name);
    if(coarse)distant++;
    else detailed++;
  }
  assert.ok(distant>0,'distant lamps, furniture and trees');
  console.log('Tower ground',JSON.stringify({crowns:crowns.length,roads:CR3.stats().visibleChunks,detailed,distant}));
})();
