// 显示模型按车辆的当前旋转定向，保留乘客相对车身的朝向。
const VehicleFrame=(()=>{
  const angles=new THREE.Euler(),rotation=new THREE.Quaternion();
  function orientation(vehicle){
    const {x,y,z}=vehicle.rotation;
    return rotation.setFromEuler(angles.set(x,y,z,'YXZ'));
  }
  const normal=new THREE.Vector3(0,1,0),turn=new THREE.Quaternion();
  function face(group,vehicle,yaw){
    turn.setFromAxisAngle(normal,yaw-vehicle.rotation.y);
    group.quaternion.copy(orientation(vehicle)).multiply(turn);
  }
  const delta=new THREE.Matrix4(),back=new THREE.Matrix4();
  function shift(prev,next,turn,dy){
    return delta.makeRotationY(turn).setPosition(next.x,dy,next.z)
      .multiply(back.makeTranslation(-prev.x,0,-prev.z));
  }
  return {face,orientation,shift};
})();
