// 1920 × 1024 米的城域对角线之外还要容纳西岸、外海和高位镜头。
// 主镜头和海平线共用远端，独立于街面细节与阴影的距离预算。
const CITY_FAR=2600;
/* 渲染器、光源与天气合成。WX3 提供天气。 */
const R3 = (function(){
  const api = {};
  const initialFog=0x0c0f18;

  let renderer, scene, camera;
  let sun, hemi, ambient;
  let W = 1, H = 1;
  let pixelRatio = 1;

  api.init = function(prepareInstances){
    renderer={width:innerWidth,height:innerHeight,info:{render:{calls:0,triangles:0}}};
    pixelRatio = Graphics.ratio;

    scene = new THREE.Scene();
    // 场景根始终是单位矩阵。避免每帧从根强制刷新所有静态子树，
    // 相机、灯光和运动物体仍由 Three.js 正常更新世界矩阵。
    scene.matrixAutoUpdate = false;
    // 与本帧实际提交的相机一致。变焦、预览和过场不应沿用玩家视锥裁掉半栋街屋。
    if(prepareInstances)scene.onBeforeRender=(_renderer,_scene,eye,view)=>prepareInstances(eye||camera,sun,view);
    scene.fog = new THREE.FogExp2(initialFog, 0.020);

    camera = new THREE.PerspectiveCamera(48, 1, 0.052, CITY_FAR);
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
    const climate=weatherLighting(scene,hemi,ambient,sun);
    api.setMood=climate.apply;
    api.getMood=climate.snapshot;
    return api;
  };


  api.resize = function(){
    W = Math.max(1,innerWidth);
    H = Math.max(1,innerHeight);
    if (!renderer) return;
    pixelRatio = Graphics.ratio;
    renderer.width=W;renderer.height=H;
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
    Graphics.quality(sun);
    api.resize();
  };
  api.render=submit=>submit(scene,camera,sun,hemi,ambient);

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
