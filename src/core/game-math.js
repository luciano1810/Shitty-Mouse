const rnd = (a,b) => a + Math.random()*(b-a);
const {clamp}=CityMath;
const dist = (ax,ay,bx,by) => Math.hypot(ax-bx, ay-by);
const pick = a => a[(Math.random()*a.length)|0];
const TAU = Math.PI*2;
const hash = (a,b) => {
  let h = (a|0)*374761393 + (b|0)*668265263;
  h = (h ^ (h>>13)) * 1274126177;
  return ((h ^ (h>>16)) >>> 0) / 4294967295;
};

function rng3(seed){
  let s = seed >>> 0 || 1;
  return function(){
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;  s >>>= 0;
    return s / 4294967296;
  };
}
