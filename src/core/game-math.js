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
