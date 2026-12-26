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
  // 中远景分件实例的原点不同，围绕同一个乘员落脚点做刚体变换。
  const seat=new THREE.Quaternion(),part=new THREE.Quaternion(),vec=new THREE.Vector3();
  function incline(pose){
    seat.setFromEuler(angles.set(-pose.slope,pose.yaw,pose.roll,'YXZ'));
    seat.multiply(turn.setFromAxisAngle(normal,-pose.yaw));
  }
  function inclinePart(a,index,actor){
    const i=index*9;
    vec.set(a[i]-actor.x,a[i+1]-actor.y,a[i+2]-actor.z).applyQuaternion(seat);
    a[i]=vec.x+actor.x;a[i+1]=vec.y+actor.y;a[i+2]=vec.z+actor.z;
    part.setFromEuler(angles.set(a[i+4],a[i+3],a[i+5],'YXZ')).premultiply(seat);
    angles.setFromQuaternion(part,'YXZ');
    a[i+3]=angles.y;a[i+4]=angles.x;a[i+5]=angles.z;
  }
  const delta=new THREE.Matrix4(),back=new THREE.Matrix4();
  function shift(prev,next,turn,dy){
    return delta.makeRotationY(turn).setPosition(next.x,dy,next.z)
      .multiply(back.makeTranslation(-prev.x,0,-prev.z));
  }
  return {face,orientation,shift,incline,inclinePart};
})();
