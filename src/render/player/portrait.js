function heroPortrait(index,hero,submit){
  const [size,y,z,yaw,pitch]=[[.42,.111,-.087,.88,.212],[.58,.231,.05,.91,.145],[.246,.086,.013,.78,.189]][index];
  const scene=new THREE.Scene(),aspect=496/244,cam=new THREE.OrthographicCamera(-size*aspect/2,size*aspect/2,size/2,-size/2,.02,8);
  const model=playerModel(hero.id);
  scene.add(model.group);model.preview('idle');model.update({},0);
  model.group.traverse(o=>{if(o.material?.transparent&&o.name!=='coat:guard-hairs')o.visible=false;});
  cam.position.set(-2*Math.sin(yaw),y+2*Math.tan(pitch),z+2*Math.cos(yaw));
  cam.lookAt(0,y,z);cam.updateProjectionMatrix();
  submit(scene,cam);
  Object.assign(Tide.lighting,{portrait:index,ortho:size,light:1.9,dir:[-3,5,4],
    day:1,night:0,lamps:0,room:0,cloud:0,wet:0,flash:0});
  return model;
}
