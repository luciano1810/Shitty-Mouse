// 变换使用当前车身的实际旋转（含弯道和坡度）。不传 out 时结果只在下一次查询前有效。
const VehicleFrame=(()=>{
  const point=new THREE.Vector3(),inverse=new THREE.Quaternion();
  function world(vehicle,x,y,z,out=point){
    return out.set(x,y,z).applyQuaternion(vehicle.quaternion).add(vehicle.position);
  }
  function local(vehicle,x,y,z,out=point){
    return out.set(x,y,z).sub(vehicle.position).applyQuaternion(inverse.copy(vehicle.quaternion).invert());
  }
  const normal=new THREE.Vector3(0,1,0),turn=new THREE.Quaternion();
  function face(group,vehicle,yaw){
    turn.setFromAxisAngle(normal,yaw-vehicle.rotation.y);
    group.quaternion.copy(vehicle.quaternion).multiply(turn);
  }
  return {world,local,face};
})();
