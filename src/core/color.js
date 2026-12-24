const ColorHex = (() => {
  'use strict';
  const {clamp,lerp} = CityMath;
  /* 颜色：接受 #rgb/#rrggbb/0x/rgb()/数字，输出 0xRRGGBB */
  function hexOf(v, fb){
    if (typeof v === 'number' && isFinite(v)) return v & 0xffffff;
    if (typeof v === 'string'){
      let s = v.trim();
      if (!s) return fb == null ? 0x888888 : fb;
      if (s.charAt(0) === '#'){
        s = s.slice(1);
        if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
        if (/^[0-9a-f]{6}$/i.test(s)) return parseInt(s, 16);
      }
      if (/^0x[0-9a-f]{6}$/i.test(s)) return parseInt(s.slice(2), 16);
      const m = s.match(/rgba?\(([^)]+)\)/i);
      if (m){
        const p = m[1].split(',').map(x => clamp(Math.round(+x), 0, 255));
        if (p.length >= 3) return (p[0] << 16) | (p[1] << 8) | p[2];
      }
    }
    return fb == null ? 0x888888 : fb;
  }
  function shade(hex, k){
    hex = hexOf(hex, 0x888888);
    const r = clamp(Math.round(((hex >> 16) & 255) * k), 0, 255);
    const g = clamp(Math.round(((hex >> 8) & 255) * k), 0, 255);
    const b = clamp(Math.round((hex & 255) * k), 0, 255);
    return (r << 16) | (g << 8) | b;
  }
  function blend(a,b,t,round=Math.round){
    return (round(lerp(a>>16,b>>16,t))<<16) |
           (round(lerp((a>>8)&255,(b>>8)&255,t))<<8) |
           round(lerp(a&255,b&255,t));
  }
  // 街景色板的帧间混色沿用截断取整，保持已有招牌、玻璃与屋面色值。
  function mixHex(a,b,t){
    return blend(hexOf(a,0),hexOf(b,0),clamp(t,0,1),Math.trunc);
  }
  function cssHex(hex){
    hex = hexOf(hex, 0x888888);
    return '#' + ((hex | 0x1000000).toString(16).slice(1));
  }
  function warmWhite(hex, k){
    hex = hexOf(hex, 0xffd8a0);
    return mixHex(0xfff4e2, hex, clamp(k == null ? 0.38 : k, 0, 1));
  }

  return {blend, hexOf, cssHex, mixHex, shade, warmWhite};
})();
