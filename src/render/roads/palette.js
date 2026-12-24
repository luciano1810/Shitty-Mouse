function roadPalette(){
  const {Y_BASE}=RoadDesign;
  const Y_COARSE = 0.013;
  const Y_WALK = 0.14;
  function hexRGB(hex){
    if (Array.isArray(hex)) return hex;
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  }


  const CLASS_TINT = {
    highway:    [0.96, 0.97, 0.99],
    expressway: [0.98, 0.99, 1.00],
    arterial:   [1.02, 1.00, 0.97],
    street:     [1.00, 1.00, 1.00],
    local:      [0.96, 0.96, 0.94],
    ramp:       [0.92, 0.93, 0.95]
  };
  function classColor(cls, col){
    const t = CLASS_TINT[cls] || CLASS_TINT.local;
    return [col[0] * t[0], col[1] * t[1], col[2] * t[2]];
  }

  const WHITE = [0.90, 0.91, 0.88];
  const YELLOW = [1.0, 0.82, 0.25];
  const METAL = [0.18, 0.20, 0.23];
  const CONCRETE = [0.53, 0.54, 0.55];
  const GLOW = [1.0, 0.62, 0.28];
  return {CONCRETE, GLOW, METAL, WHITE, YELLOW, Y_BASE, Y_COARSE, Y_WALK, classColor, hexRGB};
}
