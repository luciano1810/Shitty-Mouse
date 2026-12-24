/* 渲染器、光源与天气合成。WX3 提供天气。 */
const R3 = (function(){
  const api = {};

  let renderer, scene, camera;
  let sun, hemi, ambient;
  let W = 1, H = 1;
  let pixelRatio = 1, manualCap = Infinity;
  /* ---------- 天气氛围（WX3 每帧写入） ---------- */
  let mood = null, moodTarget = null;

  api.init = function(prepareInstances){
    renderer = Tide.framebuffer();
    pixelRatio = Math.min(manualCap, Graphics.ratio);
    renderer.setPixelRatio(pixelRatio);

    scene = new THREE.Scene();
    // 场景根始终是单位矩阵。避免每帧从根强制刷新所有静态子树，
    // 相机、灯光和运动物体仍由 Three.js 正常更新世界矩阵。
    scene.matrixAutoUpdate = false;
    if(prepareInstances)scene.onBeforeRender=()=>prepareInstances(camera,sun);
    scene.fog = new THREE.FogExp2(PAL3.fog, 0.020);

    camera = new THREE.PerspectiveCamera(48, 1, 0.052, 320);
    camera.position.set(50, 12, 60);
    camera.lookAt(50, 0, 50);

    /* ---------- 环境光 ---------- */
    hemi = new THREE.HemisphereLight(0x46547a, 0x0c0c10, 0.78);
    scene.add(hemi);

    ambient = new THREE.AmbientLight(0x28324a, 0.56);
    scene.add(ambient);

    /* ---------- 日光与月光共用一张实时阴影图 ---------- */
    sun = new THREE.DirectionalLight(0xb6c8ee, 1.06);
    sun.position.set(-28, 42, -20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20;
    sc.near = 1; sc.far = 120;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.009;
    sun.shadow.radius = 2.2;
    scene.add(sun);
    scene.add(sun.target);

    LIGHT3.init(scene);
    api.applyQuality();
    initMood();
    return api;
  };


  /* =========================================================
     天气氛围
     ---------------------------------------------------------
     snap=true 用于 WX.set(type,{instant:true}) 的验收截图。
     ========================================================= */
  const MOOD_NUMS = [
    'fogDensity', 'hemiIntensity', 'ambientIntensity',
    'moonIntensity', 'exposure', 'stars', 'moonOpacity', 'moonHaloOpacity'
  ];
  const MOOD_COLORS = ['fogColor', 'hemiSky', 'hemiGround', 'ambientColor', 'moonColor', 'skyTint'];

  function initMood(){
    mood = {
      fogColor: new THREE.Color(PAL3.fog),
      fogDensity: (scene && scene.fog && scene.fog.density) || 0.020,
      hemiSky: new THREE.Color(0x46547a),
      hemiGround: new THREE.Color(0x0c0c10),
      hemiIntensity: 0.78,
      ambientColor: new THREE.Color(0x28324a),
      ambientIntensity: 0.56,
      moonColor: new THREE.Color(0xb6c8ee),
      moonIntensity: 1.06,
      exposure: 1.03,
      skyTint: new THREE.Color(0xffffff),
      stars: 0.75,
      moonOpacity: 0.95,
      moonHaloOpacity: 0.22
    };
    moodTarget = {
      fogColor: mood.fogColor.clone(),
      fogDensity: mood.fogDensity,
      hemiSky: mood.hemiSky.clone(),
      hemiGround: mood.hemiGround.clone(),
      hemiIntensity: mood.hemiIntensity,
      ambientColor: mood.ambientColor.clone(),
      ambientIntensity: mood.ambientIntensity,
      moonColor: mood.moonColor.clone(),
      moonIntensity: mood.moonIntensity,
      exposure: mood.exposure,
      skyTint: mood.skyTint.clone(),
      stars: mood.stars,
      moonOpacity: mood.moonOpacity,
      moonHaloOpacity: mood.moonHaloOpacity
    };
    applyMood();
  }

  function setColor(dst, v){
    if (dst === undefined || v === undefined || v === null) return;
    if (typeof v === 'number' || typeof v === 'string'){
      try { dst.set(v); } catch (e) {}
    } else if (v && typeof v === 'object' && typeof v.r === 'number'){
      dst.copy(v);
    } else if (v && typeof v === 'object' && typeof v.hex === 'number'){
      try { dst.setHex(v.hex); } catch (e) {}
    }
  }

  /* 支持扁平字段，也接受 {fog:{color,density},hemi:{...}} 这种分组写法 */
  function readMood(m){
    if (!m) return;
    const t = moodTarget;
    for (const k of MOOD_NUMS){
      if (typeof m[k] === 'number' && isFinite(m[k])) t[k] = m[k];
    }
    for (const k of MOOD_COLORS){
      if (m[k] !== undefined) setColor(t[k], m[k]);
    }
    if (m.fog){
      if (m.fog.density !== undefined) t.fogDensity = m.fog.density;
      if (m.fog.color !== undefined) setColor(t.fogColor, m.fog.color);
    }
    if (m.hemi){
      if (m.hemi.sky !== undefined) setColor(t.hemiSky, m.hemi.sky);
      if (m.hemi.ground !== undefined) setColor(t.hemiGround, m.hemi.ground);
      if (m.hemi.intensity !== undefined) t.hemiIntensity = m.hemi.intensity;
    }
    if (m.ambient){
      if (m.ambient.color !== undefined) setColor(t.ambientColor, m.ambient.color);
      if (m.ambient.intensity !== undefined) t.ambientIntensity = m.ambient.intensity;
    }
    if (m.moon){
      if (m.moon.color !== undefined) setColor(t.moonColor, m.moon.color);
      if (m.moon.intensity !== undefined) t.moonIntensity = m.moon.intensity;
    }
    if (m.sky){
      if (typeof m.sky === 'number' || typeof m.sky === 'string') setColor(t.skyTint, m.sky);
      else {
        if (m.sky.tint !== undefined) setColor(t.skyTint, m.sky.tint);
        if (m.sky.stars !== undefined) t.stars = m.sky.stars;
      }
    }
    if (m.stars !== undefined) t.stars = m.stars;
    if (m.moonOpacity !== undefined) t.moonOpacity = m.moonOpacity;
  }

  function applyMood(){
    if (!mood) return;
    if (scene && scene.fog){
      scene.fog.color.copy(mood.fogColor);
      scene.fog.density = mood.fogDensity;
    }
    if (hemi){
      hemi.color.copy(mood.hemiSky);
      hemi.groundColor.copy(mood.hemiGround);
      hemi.intensity = mood.hemiIntensity;
    }
    if (ambient){
      ambient.color.copy(mood.ambientColor);
      ambient.intensity = mood.ambientIntensity;
    }
    if (sun){
      sun.color.copy(mood.moonColor);
      sun.intensity = mood.moonIntensity;
    }
  }

  api.setMood = function(m, dt, snap, weather, indoor, flash){
    if (!m) return api;
    if (!mood) initMood();
    if (!mood) return api;
    readMood(m);

    const step = (typeof dt === 'number' && isFinite(dt)) ? Math.max(0, Math.min(0.1, dt)) : 1 / 60;
    const jump=DAY3.climate(moodTarget, weather, indoor, step, snap, flash);
    const k = snap || jump ? 1 : (1 - Math.exp(-step * 4.2));

    for (const key of MOOD_NUMS){
      mood[key] += (moodTarget[key] - mood[key]) * k;
    }
    for (const key of MOOD_COLORS){
      mood[key].lerp(moodTarget[key], k);
    }
    applyMood();
    return api;
  };

  api.getMood = function(){
    if (!mood) return null;
    return {
      fogColor: mood.fogColor.getHex(),
      fogDensity: +mood.fogDensity.toFixed(4),
      hemiSky: mood.hemiSky.getHex(),
      hemiGround: mood.hemiGround.getHex(),
      hemiIntensity: +mood.hemiIntensity.toFixed(3),
      ambientColor: mood.ambientColor.getHex(),
      ambientIntensity: +mood.ambientIntensity.toFixed(3),
      moonColor: mood.moonColor.getHex(),
      moonIntensity: +mood.moonIntensity.toFixed(3),
      exposure: +mood.exposure.toFixed(3),
      skyTint: mood.skyTint.getHex(),
      stars: +mood.stars.toFixed(3),
      moonOpacity: +mood.moonOpacity.toFixed(3)
    };
  };

  api.resize = function(){
    W = Math.max(1,innerWidth);
    H = Math.max(1,innerHeight);
    if (!renderer) return;
    pixelRatio = Math.min(manualCap, Graphics.ratio);
    if(renderer.getPixelRatio()!==pixelRatio)renderer.setPixelRatio(pixelRatio);
    renderer.setSize(W, H, false);
    if (camera){
      camera.aspect = W / Math.max(1, H);
      camera.updateProjectionMatrix();
    }
  };

  /* 阴影相机跟随角色和太阳，楼层高度随电梯改变 */
  api.setFocus = function(x, z, base){
    const fx = w3x(x), fz = w3z(z);
    sun.target.position.set(fx, base, fz);
    sun.position.copy(sun.target.position).addScaledVector(DAY3.view.key,158);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();

  };

  api.applyQuality=function(){
    Graphics.quality(renderer,sun);
    api.resize();
  };
  api.render = function(){
    Tide.submit(scene,camera,sun,hemi,ambient,mood);
  };

  api.setPixelRatioCap = function(cap){
    manualCap=cap>0?cap:Infinity;
    api.resize();
  };

  api.add = obj => scene.add(obj);
  api.remove = obj => scene.remove(obj);

  Object.defineProperties(api, {
    target:   { get: () => sun.target.position },
    renderer: { get: () => renderer },
    scene:    { get: () => scene },
    camera:   { get: () => camera },
    width:    { get: () => W },
    height:   { get: () => H },
    pixelRatio:{ get: () => pixelRatio }
  });

  return api;
})();
