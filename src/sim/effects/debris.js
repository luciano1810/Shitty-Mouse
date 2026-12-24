// 小碎屑只参与视觉反弹，承重的结构与 Jolt 物件分别保存在各自的物理空间。
const DEBRIS_CAP=240;
const impactDebris=(()=>{
  const MAX_SCORCH = 28;
  const DEBRIS_KINDS = {
    wood:  { colors: ['#8a6238', '#6a4a2a', '#a87a48'], size: [0.05, 0.16] },
    glass: { colors: ['#bfe0ee', '#8fc4d8', '#e8f6ff'], size: [0.03, 0.08] },
    metal: { colors: ['#8a9098', '#b0b8c0', '#6a7078'], size: [0.04, 0.11] },
    stone: { colors: ['#9a948a', '#7a746a', '#b8b0a4'], size: [0.06, 0.18] },
    flesh: { colors: ['#a83a30', '#7a2a24', '#c85a48'], size: [0.03, 0.07] }
  }

  function blastDebris(x, y, floor, opts){
    const n = Math.min(70, opts.n || 20);
    const power = opts.power || 1;
    const kindHint = opts.kind;
    for (let i = 0; i < n; i++){
      if (G.debris.length >= DEBRIS_CAP) G.debris.shift();
      const kind = kindHint || pick(['wood', 'glass', 'stone', 'metal', 'wood', 'stone']);
      const def = DEBRIS_KINDS[kind] || DEBRIS_KINDS.stone;
      const a = Math.random() * TAU;
      const sp = rnd(40, 240) * power;
      const size = rnd(def.size[0], def.size[1]);
      G.debris.push({
        x: x + Math.cos(a) * rnd(2, 14),
        y: y + Math.sin(a) * rnd(2, 14),
        z: rnd(0.15, 1.15),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: rnd(3.0, 9.0) * (0.7 + power * 0.35),
        rot: rnd(0, TAU),
        rv: rnd(-9, 9),
        size: size,
        kind: kind,
        color: pick(def.colors),
        life: rnd(7, 12), max: 12,
        floor: floor || 0,
        dead: false
      });
    }
    return n;
  }
  function scorch(x, y, floor, r, kind){
    G.scorch.push({ x: x, y: y, floor: floor || 0, r: r || 40,
                    kind: kind || 'fire', life: 26, max: 26 });
    while (G.scorch.length > MAX_SCORCH) G.scorch.shift();
  }

  function update(dt){
    const wet = G.weather.wetness;
    for (let i = G.debris.length - 1; i >= 0; i--){
      const p = G.debris[i];
      p.life -= dt;
      if (p.life <= 0){ G.debris.splice(i, 1); continue; }
      p.z += p.vz * dt;
      p.vz -= IMPACT_GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rv * dt;
      if (p.z <= 0){
        p.z = 0;
        if (Math.abs(p.vz) > 1.1){
          p.vz = -p.vz * (p.kind === 'glass' ? 0.18 : 0.34);
          p.vx *= 0.62; p.vy *= 0.62;
          p.rv *= 0.55;
          if (Math.random() < 0.25) burst(p.x, p.y, 2, '#b8a888', 55);
        } else {
          p.vz = 0;
          p.vx *= (1 - 5.0 * dt);
          p.vy *= (1 - 5.0 * dt);
          p.rv *= (1 - 6.0 * dt);
          /* 湿地面让碎片更快停住 */
          if (wet > 0.4){ p.vx *= (1 - 2.2 * dt); p.vy *= (1 - 2.2 * dt); }
        }
        if (p.x < 36 || p.x > W - 36) p.vx *= -0.4;
        if (p.y < 40 || p.y > H - 40) p.vy *= -0.4;
        p.x = Math.max(36, Math.min(W - 36, p.x));
        p.y = Math.max(40, Math.min(H - 40, p.y));
      }
    }

    /* ---- 焦痕寿命 ---- */
    for (let i = G.scorch.length - 1; i >= 0; i--){
      G.scorch[i].life -= dt;
      if (G.scorch[i].life <= 0) G.scorch.splice(i, 1);
    }
  }
  return {blastDebris,scorch,update};
})();
