// 远层云与近景雾。天气改变时平滑过渡云色。
function cloudLayers(frame){
  const MAX_FOG = 24;
  let activeFog=0,activeFogSprites=0;
  /* ---------- 雾团 ---------- */
  let fogMesh = null, fogMat = null, fogAttr = null;
  const fogBits = [];
  const FOG_R = 20;

  /* Sprite 雾团：真正的 Sprite 层，负责近景大团雾 */
  const FOG_SPRITES = 5;
  let fogSpriteMat = null;
  const fogSprites = [];
  /* ---------- 雷暴云 ---------- */
  let cloud1 = null, cloud2 = null, cloudMat1 = null, cloudMat2 = null;
  let cloudTexObj = null;
  const cloudColor = new THREE.Color(0x38404e);
  const cloudTargetColor = new THREE.Color(0x38404e);
  function buildFog(){
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_FOG * 3);
    fogAttr = new THREE.BufferAttribute(pos, 3);
    fogAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', fogAttr);
    geo.setDrawRange(0, 0);
    fogMat = new THREE.PointsMaterial({
      color: 0x8a94a4, size: 11, map: frame.textures.texFog,
      transparent: true, opacity: 0.08, depthWrite: false,
      sizeAttenuation: true, alphaTest: 0.001, fog: false
    });
    fogMesh = new THREE.Points(geo, fogMat);
    fogMesh.frustumCulled = false;
    fogMesh.renderOrder = 6;
    fogMesh.visible = false;
    frame.scene.add(fogMesh);

    for (let i = 0; i < MAX_FOG; i++){
      fogBits.push({
        x: 0, y: 0, z: 0, init: false,
        phase: Math.random() * Math.PI * 2,
        drift: 0.10 + Math.random() * 0.25
      });
    }

    /* 6 个大雾团 Sprite，贴着镜头前方慢慢漂 */
    fogSpriteMat = new THREE.SpriteMaterial({
      map: frame.textures.texFog, color: 0x9aa4b4, transparent: true, opacity: 0,
      depthWrite: false, fog: false
    });
    for (let i = 0; i < FOG_SPRITES; i++){
      const s = new THREE.Sprite(fogSpriteMat);
      s.visible = false;
      s.scale.set(15, 7, 1);
      s.renderOrder = 6;
      frame.scene.add(s);
      fogSprites.push({
        obj: s,
        ox: (Math.random() * 2 - 1) * 12,
        oz: (Math.random() * 2 - 1) * 12,
        y: 1.8 + Math.random() * 3.6,
        phase: Math.random() * Math.PI * 2,
        drift: 0.05 + Math.random() * 0.15,
        scale: 12 + Math.random() * 10
      });
    }
  }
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
  /* =========================================================
     雾团
     ========================================================= */
  function updateFogPuffs(dt){
    const target = frame.indoor ? 0 : Math.round(MAX_FOG * CityMath.clamp01(frame.fogAmt) * Math.max(0.35, frame.quality));
    activeFog = target;

    /* Sprite 雾团：按雾量决定显示几团，避免小雨/大风也铺 5 张大半透明面 */
    const spriteOn = !frame.indoor && frame.fogAmt > 0.10;
    const wantSprites = spriteOn ? Math.max(1, Math.min(FOG_SPRITES, Math.ceil(frame.fogAmt * FOG_SPRITES))) : 0;
    activeFogSprites = wantSprites;
    fogSpriteMat.opacity = spriteOn ? Math.min(0.22, 0.02 + frame.fogAmt * 0.20) : 0;
    for (let i = 0; i < fogSprites.length; i++){
      const f = fogSprites[i];
      const o = f.obj;
      o.visible = i < wantSprites;
      if (!o.visible) continue;
      const sway = Math.sin(frame.time * 0.12 + f.phase) * 1.8;
      o.position.set(frame.anchor.x + f.ox + sway, f.y, frame.anchor.z + f.oz + Math.cos(frame.time * 0.10 + f.phase) * 1.4);
      const sc = f.scale * (0.8 + frame.fogAmt * 0.65);
      o.scale.set(sc, sc * 0.48, 1);
    }

    if (!target){
      fogMesh.visible = false;
      fogMesh.geometry.setDrawRange(0, 0);
      return;
    }
    fogMesh.visible = true;
    fogMat.opacity = 0.035 + 0.085 * CityMath.clamp01(frame.fogAmt);
    fogMat.size = 7 + 7 * CityMath.clamp01(frame.fogAmt);

    const cx = frame.anchor.x, cz = frame.anchor.z;
    const arr = fogAttr.array;
    let n = 0;
    for (let i = 0; i < MAX_FOG; i++){
      const f = fogBits[i];
      if (!f.init){
        f.x = cx + (Math.random() * 2 - 1) * FOG_R;
        f.z = cz + (Math.random() * 2 - 1) * FOG_R;
        f.y = 1.1 + Math.random() * 5.4;
        f.init = true;
      }
      f.x += (frame.windX * 0.075 + Math.sin(frame.time * 0.25 + f.phase) * f.drift) * dt;
      f.z += (frame.windZ * 0.075 + Math.cos(frame.time * 0.22 + f.phase) * f.drift) * dt;

      if (f.x - cx > FOG_R) f.x -= FOG_R * 2;
      else if (f.x - cx < -FOG_R) f.x += FOG_R * 2;
      if (f.z - cz > FOG_R) f.z -= FOG_R * 2;
      else if (f.z - cz < -FOG_R) f.z += FOG_R * 2;

      if (i < target){
        const j = n * 3;
        arr[j] = f.x; arr[j + 1] = f.y; arr[j + 2] = f.z;
        n++;
      }
    }
    fogAttr.needsUpdate = true;
    fogMesh.geometry.setDrawRange(0, n);
  }
  /* =========================================================
     雷暴云
     ========================================================= */
  function updateClouds(dt){
    const show = !frame.indoor && frame.cloudAmt > (DAY3.view.day>.5?.54:.02) && frame.camera.position.y<20;
    cloud1.visible = show;
    cloud2.visible = show;
    if (!show) return;

    const mood = WeatherLighting[frame.curType];
    cloudTargetColor.setHex(mood.cloudColor);
    cloudTargetColor.lerp(DAY3.horizon,DAY3.view.day*.86);
    cloudColor.lerp(cloudTargetColor, Math.min(1, dt * 1.6));

    cloudMat1.color.copy(cloudColor);
    cloudMat2.color.copy(cloudColor);
    cloudMat1.opacity = frame.cloudAmt * 0.62 * (0.65 + 0.35 * frame.stormAmt);
    cloudMat2.opacity = frame.cloudAmt * 0.32;

    cloud1.position.x = frame.camera.position.x;
    cloud1.position.z = frame.camera.position.z;
    cloud2.position.x = frame.camera.position.x + 9;
    cloud2.position.z = frame.camera.position.z - 7;

    cloudTexObj.offset.x += frame.windX * 0.00055 * dt;
    cloudTexObj.offset.y += frame.windZ * 0.00055 * dt;
  }
  function stats(){
    return {
      fog: activeFog + activeFogSprites,
      fogCap: MAX_FOG + FOG_SPRITES,
      fogSprites: activeFogSprites,
      fogLevel: +frame.fogAmt.toFixed(2),
      clouds: (!frame.indoor && frame.cloudAmt > 0.02) ? 1 : 0
    };
  }
  return {stats,buildFog,buildClouds,updateFogPuffs,updateClouds};
}
