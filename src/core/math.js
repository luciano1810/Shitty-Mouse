const CityMath = (() => {
  'use strict';
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function num(v, fb){ const n = +v; return isFinite(n) ? n : fb; }
  function dist2(ax, az, bx, bz){ const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }
  function dist(ax, az, bx, bz){ return Math.sqrt(dist2(ax, az, bx, bz)); }
  function wrap(v, m){ v %= m; return v < 0 ? v + m : v; }

  function angleDiff(a,b){ return wrap(b-a+Math.PI,Math.PI*2)-Math.PI; }
  function angleLerp(a,b,t){ return a+angleDiff(a,b)*t; }

  function hashStr(s){
    let h = 2166136261 >>> 0;
    s = String(s == null ? '' : s);
    for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function lcg(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function mulberry32(a){
    return function(){
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function smooth01(t){ t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  function gridNoise(x, z) {
    let h = (x * 374761393 + z * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  return {gridNoise, angleDiff, angleLerp, clamp, dist, dist2, hashStr, lcg, lerp, mulberry32, num, smooth01, wrap};
})();
if (typeof module !== 'undefined') module.exports = CityMath;
