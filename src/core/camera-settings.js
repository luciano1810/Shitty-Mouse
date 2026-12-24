// sm3.cam 延用 v4。只在读旧存档时替换早期版本的默认镜头距离。
const CameraSettings=(()=>{
  const DEF = { dist: 2.45, pitch: 0.42, fov: 55, sens: 1.0, invertY: false, autoCenter: false };
  const LIM = {
    dist: [1.40, 3.60],
    pitch: [0.20, 1.08],
    fov: [46, 66],
    sens: [0.4, 2.0]
  };
  const CAM_KEY = 'sm3.cam';
  const settings = {...DEF};
  function migrateDist(src){
    if (src.v >= 4 || src.pitch === undefined) return src.dist;
    const d = CityMath.num(src.dist, DEF.dist);
    return (Math.abs(d - 3.10) < 0.02 || Math.abs(d - 2.25) < 0.02 || Math.abs(d - 1.65) < 0.02 || d >= 4.5) ? DEF.dist : d;
  }

  function apply(patch){
    for(const key in LIM){
      if(patch[key]===undefined)continue;
      const [lo,hi]=LIM[key];
      settings[key]=clamp(CityMath.num(patch[key],settings[key]),lo,hi);
    }
    for(const key of ['autoCenter','invertY']){
      if(patch[key]!==undefined)settings[key]=!!patch[key];
    }
  }
  function save(){
    Preferences.save(CAM_KEY,{v:4,...settings});
  }
  function load(){
    const saved=Preferences.json(CAM_KEY);
    if(!saved || typeof saved!=='object')return;
    apply({...saved,dist:migrateDist(saved)});
    if(saved.v!==4)save();
  }
  return {settings,limits:LIM,apply,load,save};
})();
