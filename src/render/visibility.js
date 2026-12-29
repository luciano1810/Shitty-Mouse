// 供巡逻、增援和动态人口回收使用。只读取主镜头，不更新相机。
function actorVisibility(unit,camera,ground){
  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),body=new THREE.Sphere();
  const projection=new THREE.Matrix4(),inverse=new THREE.Matrix4();
  let ready=false;
  function inView(x,y,height){
    const cam=camera();
    if(!cam)return false;
    if(height==null)height=ground(x,y);
    // The camera can change between probes in a single tick.
    if(!ready||!projection.equals(cam.projectionMatrix)||!inverse.equals(cam.matrixWorldInverse)){
      projection.copy(cam.projectionMatrix);
      inverse.copy(cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(projection,inverse));
      ready=true;
    }
    body.center.set(x/unit,height+.24,y/unit);
    body.radius=.85;
    return frustum.intersectsSphere(body);
  }

  return inView;
}
