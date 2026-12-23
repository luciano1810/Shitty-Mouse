// 偏好只存主角 ID。尺寸、步态和技能始终取本版本配置。
const HeroChoice=(()=>{
  const key='shittyMouse.hero.v1';
  function load(){return HERO3.get(localStorage.getItem(key))||HERO3.roster[0];}
  function save(id){localStorage.setItem(key,id);}
  return {load,save};
})();
