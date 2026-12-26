// 雾色、天空和粒子浓度来自本局天气。这张表只定义各天气的光源和云色。
const WeatherLighting = {
  clear: {
    hemiSky: 0x3f4f78, hemiGround: 0x0b0b12, hemiIntensity: 0.30,
    ambientColor: 0x22304e, ambientIntensity: 0.18,
    moonColor: 0xb5d1ff, moonIntensity: 0.37,
    exposure: 0.82,
    stars: 0.95, moonOpacity: 0.95, moonHaloOpacity: 0.24,
    cloudColor: 0x2a3346
  },
  rain: {
    hemiSky: 0x46547a, hemiGround: 0x0c0c10, hemiIntensity: 0.72,
    ambientColor: 0x28324a, ambientIntensity: 0.50,
    moonColor: 0xabc6ef, moonIntensity: 0.33,
    exposure: 1.00,
    stars: 0.12, moonOpacity: 0.35, moonHaloOpacity: 0.08,
    cloudColor: 0x38404e
  },
  storm: {
    hemiSky: 0x2c3550, hemiGround: 0x08080d, hemiIntensity: 0.48,
    ambientColor: 0x1a2338, ambientIntensity: 0.35,
    moonColor: 0x91acd9, moonIntensity: 0.26,
    exposure: 0.90,
    stars: 0.00, moonOpacity: 0.08, moonHaloOpacity: 0.00,
    cloudColor: 0x2a3040
  },
  fog: {
    hemiSky: 0x6a7286, hemiGround: 0x22262e, hemiIntensity: 0.86,
    ambientColor: 0x465066, ambientIntensity: 0.76,
    moonColor: 0xaebbd0, moonIntensity: 0.30,
    exposure: 1.02,
    stars: 0.00, moonOpacity: 0.08, moonHaloOpacity: 0.00,
    cloudColor: 0x4a525e
  },
  snow: {
    hemiSky: 0x5a6a8a, hemiGround: 0x101218, hemiIntensity: 0.85,
    ambientColor: 0x323e56, ambientIntensity: 0.66,
    moonColor: 0xc8d8ff, moonIntensity: 0.36,
    exposure: 1.03,
    stars: 0.22, moonOpacity: 0.55, moonHaloOpacity: 0.14,
    cloudColor: 0x5a6478
  },
  ash: {
    hemiSky: 0x5a3a2a, hemiGround: 0x160b06, hemiIntensity: 0.78,
    ambientColor: 0x4a2a1e, ambientIntensity: 0.68,
    moonColor: 0xd08a5a, moonIntensity: 0.28,
    exposure: 1.06,
    stars: 0.00, moonOpacity: 0.30, moonHaloOpacity: 0.08,
    cloudColor: 0x5a3020
  },
  gale: {
    hemiSky: 0x3c4a68, hemiGround: 0x0b0b10, hemiIntensity: 0.66,
    ambientColor: 0x242e44, ambientIntensity: 0.46,
    moonColor: 0xa8bce8, moonIntensity: 0.32,
    exposure: 1.04,
    stars: 0.50, moonOpacity: 0.75, moonHaloOpacity: 0.18,
    cloudColor: 0x343c4a
  }
};
// 每帧从完整的天气数据计算目标，再叠加昼夜、城区和闪电影响。
function weatherLighting(scene,hemi,ambient,sun){
  const MOOD_NUMS = [
    'fogDensity', 'hemiIntensity', 'ambientIntensity',
    'moonIntensity', 'exposure', 'stars', 'moonOpacity', 'moonHaloOpacity'
  ];
  const MOOD_COLORS = ['fogColor', 'hemiSky', 'hemiGround', 'ambientColor', 'moonColor', 'skyTint'];
  const mood={
    fogColor:scene.fog.color,fogDensity:scene.fog.density,
    hemiSky:hemi.color,hemiGround:hemi.groundColor,hemiIntensity:hemi.intensity,
    ambientColor:ambient.color,ambientIntensity:ambient.intensity,
    moonColor:sun.color,moonIntensity:sun.intensity,exposure:1.03,
    skyTint:new THREE.Color(0xffffff),stars:.75,moonOpacity:.95,moonHaloOpacity:.22
  };
  const moodTarget={};
  for(const k of MOOD_COLORS)moodTarget[k]=new THREE.Color();

  function apply(weather,step,snap,flash){
    const {indoor,type,fogColor,fogDensity,sky}=weather;
    const light=WeatherLighting[type];
    for(const key of MOOD_COLORS){
      const color=key==='fogColor'?fogColor:key==='skyTint'?sky:light[key];
      moodTarget[key].setHex(color);
      // Three r149 保留 sRGB 数值，昼夜混色和 Godot 场景输入都使用线性光。
      if(THREE.ColorManagement.legacyMode)moodTarget[key].convertSRGBToLinear();
    }
    for(const key of MOOD_NUMS){
      moodTarget[key]=key==='fogDensity'?Math.max(.003,fogDensity*(indoor?.42:1)):light[key];
    }
    const jump=DAY3.climate(moodTarget, weather, indoor, step, snap, flash);
    const k = snap || jump ? 1 : (1 - Math.exp(-step * 4.2));

    for (const key of MOOD_NUMS){
      mood[key] += (moodTarget[key] - mood[key]) * k;
    }
    for (const key of MOOD_COLORS){
      mood[key].lerp(moodTarget[key], k);
    }
    scene.fog.density=mood.fogDensity;
    hemi.intensity=mood.hemiIntensity;
    ambient.intensity=mood.ambientIntensity;
    ambient.userData.exposure=mood.exposure;
    // 阴影方向已经切换，不能让上一帧残留的日照穿进地铁或从反方向照亮黄昏。
    if(DAY3.view.underground||Math.abs(DAY3.view.sun.y)<.012)mood.moonIntensity=0;
    sun.intensity=mood.moonIntensity;
  }
  function snapshot(){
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
  }
  return {apply,snapshot};
}
