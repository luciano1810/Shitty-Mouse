const FacadeSeed = (() => {
  'use strict';
  // 门牌派生的 0 种子仍沿用旧外观的起始值。
  const rngFor=seed=>CityMath.mulberry32((seed>>>0)||0x9e3779b9);
  function pick(rng, arr){ return arr[(rng() * arr.length) | 0] || arr[0]; }

  return {rngFor, pick};
})();
