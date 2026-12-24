// 演出期间只使用一份实例变换，碰撞、碎片和绘制都在物件当前的位置。
function moveRoomFurniture(plan,o,x,z,yaw){
  const view=CITYPARTS.animateInstances(o);
  const contact=CONTACT3.room(plan).motion(o);
  const origin=new THREE.Matrix4().makeRotationY(yaw).setPosition(x,0,z).invert();
  const delta=new THREE.Matrix4();
  function move(x,z,angle){
    delta.makeRotationY(angle).setPosition(x,0,z).multiply(origin);
    view(delta);
    contact(delta.elements);
  }
  function release(){
    view(null);
    if(!o.broken)contact(delta.identity().elements);
  }
  return {move,release};
}
