function movingJetModel(parent,index,airframe,H){
  const {branch,Kit}=TIDE_KIT;
  const vehicle=branch(parent,'白帆航空 / '+(index===0?'CW 321':'CW 610'));
  // The two flights share geometry. Damage belongs to this flight alone.
  if(airframe)vehicle.add(airframe.clone(true));
  else{
    const m=new Kit(branch(vehicle,'支线客机'),0);
    TIDE_JET.airframe(m,0x224c6e,false,true);m.finish();
  }
  const blink=branch(vehicle,'航行灯'),lightKit=new Kit(blink,0);
  lightKit.ellipse(0,2.44,-.24,.246,.203,.257,0xff3034,'emit');
  for(const s of [-1,1])lightKit.ellipse(s*14.378,.919,6.136,.188,.171,.198,0xe8fbff,'emit');
  lightKit.finish();
  const beam=new THREE.SpotLight(0xffedca,0,23,.377,.51,2);
  parent.add(beam);
  const hide=()=>{vehicle.visible=false;beam.intensity=0;};
  function draw(a,t,lampsOn,close){
    if(close>=479*479)return;
    vehicle.visible=true;
    const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw);
    const floor=a.floor;
    vehicle.position.set(a.x,floor,a.z);
    vehicle.rotation.set(a.pitch,a.yaw,a.roll,'YXZ');
    const tick=(t*1.17+index*.271)%1;
    blink.visible=tick<.065||tick>.157&&tick<.201;
    if(a.height<8&&lampsOn>.01&&close<129*129){
      const fade=(1-THREE.MathUtils.smoothstep(a.height,4,8))*
        (1-THREE.MathUtils.smoothstep(close,95**2,129**2));
      beam.intensity=2.24*lampsOn*fade;
      // Apply the same pitch and roll as the nose mesh on rotation and flare.
      beam.position.set(0,.05,-13.828).applyQuaternion(vehicle.quaternion).add(vehicle.position);
      beam.target.position.set(a.x-sn*25.34,H,a.z-cs*25.34);
    }
  }
  return {model:vehicle.children[0],hide,draw};
}
