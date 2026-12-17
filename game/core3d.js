/* 渲染器、光源与天气合成。DAY3 负责时间与画质预算，WX3 提供天气。 */
const R3 = (function(){
  const api = {};

  let renderer, scene, camera;
  let sun, hemi, ambient, warm, stars, skyDome;
  let W = 1, H = 1;
  let pixelRatio = 1, manualCap = Infinity;
  const view = new THREE.Frustum(), clip = new THREE.Matrix4();

  // Three r149 不会逐实例裁剪。在相机和灯光的世界矩阵更新后再筛选，
  // 使快速转身、传送和在屏幕外投下的阴影也使用本帧的范围。
  function prepareInstances(renderer, scene, camera){
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (typeof CBAY !== 'undefined') CBAY.cull(view);
    BAYRAIL.renderCrowd(view);
    sun.shadow.updateMatrices(sun);

    CB3.prepareShadows(sun.shadow.getFrustum());
    if (typeof P3 !== 'undefined' && P3.cullTrees){
      P3.cullTrees(view, sun.shadow.getFrustum());
    }
  }

  /* ---------- 天气氛围（WX3 每帧写入，FX3 之后覆盖） ---------- */
  let mood = null, moodTarget = null;

  api.init = function(){
    const canvas = document.getElementById('c3');
    if (!canvas) throw new Error('缺少 #c3 canvas');

    renderer = Tide.framebuffer(canvas);
    pixelRatio = Math.min(manualCap, DAY3.ratio);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(PAL3.sky, 1);

    scene = new THREE.Scene();
    // 场景根始终是单位矩阵。避免每帧从根强制刷新所有静态子树，
    // 相机、灯光和运动物体仍由 Three.js 正常更新世界矩阵。
    scene.matrixAutoUpdate = false;
    scene.onBeforeRender = prepareInstances;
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

    /* ---------- 老鼠身边的一点暖光 ---------- */
    warm = new THREE.PointLight(0xffb066, 1.0, 9.0, 2.0);
    warm.name='tide:fill';
    warm.position.set(50, 2.2, 50);
    scene.add(warm);

    LIGHT3.init(scene);
    skyDome=new THREE.Group();
    stars=new THREE.Group();
    FINISH3.init(renderer);
    api.applyQuality();
    initMood();

    window.addEventListener('resize', api.resize);
    api.resize();
    return api;
  };

  function buildStars(){
    const n = 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++){
      const a = Math.random() * Math.PI * 2;
      const e = 0.08 + Math.random() * 0.9;
      const r = 165;
      pos[i * 3]     = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    stars = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xc6d8ff, size: 0.55, sizeAttenuation: true,
      transparent: true, opacity: 0.75, fog: false, depthWrite: false
    }));
    stars.renderOrder = -9;
    scene.add(stars);
  }

  /* =========================================================
     天气氛围
     ---------------------------------------------------------
     WX3 在 FX3 之后调用 setMood，所以这里写下去的 fog / 灯光
     不会被 FX3 的雨量雾密度覆盖。颜色用 lerp，数值用指数缓动；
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
    if (renderer){
      renderer.toneMappingExposure = mood.exposure;
    }
    if (skyDome && skyDome.material && skyDome.material.color){
      skyDome.material.color.copy(mood.skyTint);
    }
    if (stars && stars.material) stars.material.opacity = mood.stars;
    if (stars) stars.visible=mood.stars>.005;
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
    W = Math.max(1,window.innerWidth);
    H = Math.max(1,window.innerHeight);
    if (!renderer) return;
    pixelRatio = Math.min(manualCap, DAY3.ratio);
    if(renderer.getPixelRatio()!==pixelRatio)renderer.setPixelRatio(pixelRatio);
    renderer.setSize(W, H, false);
    if (camera){
      camera.aspect = W / Math.max(1, H);
      camera.updateProjectionMatrix();
    }
  };

  /* 每帧把天空/星星/月亮挂到镜头附近，避免走到世界边缘时穿帮 */
  api.updateSky = function(){
    if (!camera) return;
    const p = camera.position;
    skyDome.position.copy(p);
    stars.position.copy(p);
    stars.rotation.y=DAY3.hour*Math.PI/12;
  };

  /* 阴影相机跟随角色和太阳，楼层高度随电梯改变 */
  api.setFocus = function(x, z){
    if (!sun) return;
    const fx = w3x(x), fz = w3z(z);
    // 让接触阴影跟随地台、阁楼、室内楼层和电梯移动。
    const base=typeof G==='undefined' ? 0 : G.pipe?G.pipe.height:G.fall?G.fall.height:G.floor===1 ? FLOOR1_Y :
      typeof CITYGAME==='undefined' ? 0 : (G.inBuilding?CITYGAME.floorBaseY():CITYGAME.ratGroundY())||0;
    sun.target.position.set(fx, base, fz);
    sun.position.copy(sun.target.position).addScaledVector(DAY3.view.key,158);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();

    if (warm){
      warm.position.set(fx,base+2.0,fz);
    }
  };

  let lastVisualTime=0;
  api.applyQuality=function(){
    DAY3.quality(renderer,sun);
    api.resize();
    // 从直出画布切到后处理（或反向）时，只为首次使用的输出格式预热一次。
    if(typeof G3!=='undefined' && G3.ready)FINISH3.compile(scene,camera);
  };
  api.render = function(){
    const _bp=typeof Tide!=='undefined'&&Tide.benchMode;
    let _bt=_bp?performance.now():0;
    const dt=typeof G3==='undefined'||G3.paused||G.over||!G3.started ? 0 : Math.min(.05,Math.max(0,DAY3.elapsed-lastVisualTime));
    lastVisualTime=DAY3.elapsed;
    LIGHT3.update(dt,warm,sun.target.position);
    if(_bp){const _n=performance.now();Tide.prof.add('r.light3',_n-_bt);_bt=_n;}
    NEAR3.update(dt,scene,sun.target.position);
    if(_bp){const _n=performance.now();Tide.prof.add('r.near3',_n-_bt);_bt=_n;}
    SURFACE3.updateWeather();
    Pranks.frame(camera);
    if(_bp){const _n=performance.now();Tide.prof.add('r.surf_prank',_n-_bt);}
    Tide.submit(scene,camera,sun,hemi,ambient,mood);

  };

  api.setPixelRatioCap = function(cap){
    manualCap=cap>0?cap:Infinity;
    api.resize();
  };

  api.add = obj => scene.add(obj);
  api.remove = obj => scene.remove(obj);

  Object.defineProperties(api, {
    renderer: { get: () => renderer },
    scene:    { get: () => scene },
    camera:   { get: () => camera },
    width:    { get: () => W },
    height:   { get: () => H },
    pixelRatio:{ get: () => pixelRatio }
  });

  return api;
})();
