// 供巡逻、增援和动态人口回收使用。只读取主镜头，不更新相机。
function actorVisibility(unit,camera,ground){
  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),body=new THREE.Sphere();
  function inView(x,y,height){
    const cam=camera();
    if(!cam)return false;
    if(height==null)height=ground(x,y);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    body.center.set(x/unit,height+.24,y/unit);
    body.radius=.85;
    return frustum.intersectsSphere(body);
  }

  return inView;
}
