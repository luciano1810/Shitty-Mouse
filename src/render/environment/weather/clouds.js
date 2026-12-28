// 远层云。低空雾由 Godot 按场景深度和海拔计算。
function cloudLayers(frame){
  /* ---------- 雷暴云 ---------- */
  let cloud1 = null, cloud2 = null, cloudMat1 = null, cloudMat2 = null;
  let cloudTexObj = null;
  const cloudColor = new THREE.Color(0x38404e);
  const cloudTargetColor = new THREE.Color(0x38404e);
  function buildClouds(){
    cloudTexObj = frame.textures.texCloud;
    cloudTexObj.wrapS = THREE.RepeatWrapping;
    cloudTexObj.wrapT = THREE.RepeatWrapping;
    cloudTexObj.repeat.set(2.5, 2.5);

    cloudMat1 = new THREE.MeshBasicMaterial({
      map: cloudTexObj, color: cloudColor.getHex(), transparent: true, opacity: 0,
      depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    cloud1 = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), cloudMat1);
    cloud1.rotation.x = Math.PI / 2;
    cloud1.position.y = 28;
    cloud1.renderOrder = -7;
    cloud1.visible = false;
    frame.scene.add(cloud1);

    cloudMat2 = new THREE.MeshBasicMaterial({
      map: cloudTexObj, color: cloudTargetColor.getHex(), transparent: true, opacity: 0,
      depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    cloud2 = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), cloudMat2);
    cloud2.rotation.x = Math.PI / 2;
    cloud2.position.y = 22;
    cloud2.renderOrder = -6;
    cloud2.visible = false;
    frame.scene.add(cloud2);
  }
  function updateClouds(dt){
    const show = !frame.indoor && frame.mist < .99 && frame.cloudAmt > (DAY3.view.day>.5?.54:.02) && frame.camera.position.y<20;
    cloud1.visible = show;
    cloud2.visible = show;
    if (!show) return;

    const mood = WeatherLighting[frame.curType];
    cloudTargetColor.setHex(mood.cloudColor);
    cloudTargetColor.lerp(DAY3.horizon,DAY3.view.day*.86);
    cloudColor.lerp(cloudTargetColor, Math.min(1, dt * 1.6));

    cloudMat1.color.copy(cloudColor);
    cloudMat2.color.copy(cloudColor);
    cloudMat1.opacity = (1-frame.mist) * frame.cloudAmt * 0.62 * (0.65 + 0.35 * frame.stormAmt);
    cloudMat2.opacity = (1-frame.mist) * frame.cloudAmt * 0.32;

    cloud1.position.x = frame.camera.position.x;
    cloud1.position.z = frame.camera.position.z;
    cloud2.position.x = frame.camera.position.x + 9;
    cloud2.position.z = frame.camera.position.z - 7;

    cloudTexObj.offset.x += frame.windX * 0.00055 * dt;
    cloudTexObj.offset.y += frame.windZ * 0.00055 * dt;
  }
  function stats(){
    return {
      fog: frame.mist>0 ? 1 : 0, fogCap: 1, fogSprites: 0,
      fogLevel: +frame.mist.toFixed(2),
      clouds: cloud1?.visible ? 1 : 0
    };
  }
  return {stats,buildClouds,updateClouds};
}
