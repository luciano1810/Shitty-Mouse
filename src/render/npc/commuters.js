// 只合并绘制名单。远处的人不参与近处的对话、目击和拾取，也不复制乘客状态。
// 远近共用 tracked.riders 的同一套蒙皮、投影减面和姿态缓存。
function railCrowdModels(near,far){
  const visible=[],view=new THREE.Frustum(),matrix=new THREE.Matrix4();
  const bounds=new THREE.Sphere(new THREE.Vector3(),1.75);
  const distance=n=>(n.x-rat.x)**2+(n.y-rat.y)**2;
  return function visibleRiders(camera){
    visible.length=0;
    for(const n of near)visible.push(n);
    if(camera&&far.length){
      camera.updateMatrixWorld(true);
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const p of far){
        bounds.center.set(p.x,p.y+.95,p.z);
        if(view.intersectsSphere(bounds))visible.push(p.actor);
      }
    }
    // 逐帧建模预算优先给近身的人，不让远处站台的人占用首帧名额。
    visible.sort((a,b)=>distance(a)-distance(b));
    return visible;
  };
}
