// 所有位移与缩放只施加到模型，命中帧由交互系统推进。
function interactionPose(env){
  const {sfx,burst:worldBurst}=env;
  const PI=Math.PI,clamp01=v=>clamp(v,0,1);
  const groupOf=()=>env.rat()?.group;
  const {damp}=RIG;
  function applyPose(c, dt){
    const g = groupOf();
    const p = c.t;
    let ox = 0, oz = 0, oy = 0;
    let sx = 1, sy = 1, sz = 1;
    let rx = 0, rz = 0;

    if (c.kind === 'source'){
      /* 0-0.08 立刻扒门；0.08-0.28 探身左右翻找；0.28 后翻出收手 */
      let lean;
      if (p < 0.08){
        lean = (p / 0.08) * 0.62;
      } else if (p < 0.28){
        const u = (p - 0.08) / 0.20;
        lean = 0.62 + 0.38 * Math.sin(u * PI * 0.5);
        const dig = Math.sin(u * PI * 3.5);
        rz = dig * 0.13;
        oy = -0.014 * lean + Math.abs(dig) * 0.010;
        if (!c.rummagePuff && u >= 0.52){
          c.rummagePuff = true;
          worldBurst(c.tx, c.ty, '#e6d7b8', 5, 38);
        }
      } else {
        lean = 0.60 * (1 - clamp01((p - 0.28) / 0.14));
      }
      ox = c.dirX * 0.075 * lean;
      oz = c.dirY * 0.075 * lean;
      if (p < 0.08 || p >= 0.28) oy = -0.012 * lean;
      rx = c.baseRotX - 0.18 * lean;   // 前倾（+Z 朝前，负 X 轴转角让头往下）
      /* 门：按下立刻响应打开，翻找结束回弹。阻尼只放在这里，门本身只认 0..1 */
      const targetK = p < 0.28 ? 1 : 0;
      const prev = c.doorK;
      c.doorK = damp(c.doorK, targetK, targetK > prev ? 24 : 13, dt);
      if (c.door) c.door.set(c.doorK);
      if (!c.doorSfx){ c.doorSfx = true; sfx('door'); }
    } else if (c.kind === 'item'){
      if (p < 0.12){
        oy = -0.028 * Math.sin(clamp01(p / 0.12) * PI * 0.5);
        rx = c.baseRotX - 0.16;
        ox = c.dirX * 0.03;
        oz = c.dirY * 0.03;
      } else {
        const k = clamp01((p - 0.12) / 0.12);
        oy = 0.035 * Math.sin(k * PI);
        rx = c.baseRotX - 0.16 * (1 - k);
        if (c.itemRef){
          env.itemFx(c.itemRef, 0.22 * Math.sin(k * PI * 0.9), 1 - 0.42 * k);
          c.itemMoved = true;
        }
      }
    } else if (c.kind === 'npc'){
      const j0 = 0.08, j1 = 0.20;
      if (p < j0){
        sy = 0.88; oy = -0.022; rx = c.baseRotX - 0.12;
      } else if (p < j1){
        const k = (p - j0) / (j1 - j0);
        oy = Math.sin(k * PI) * 0.55;
        const fwd = Math.min(c.dist, 1.2) * 0.55 * k;
        ox = c.dirX * fwd; oz = c.dirY * fwd;
        rx = c.baseRotX - 0.26 * Math.sin(k * PI);
        sy = 1 + 0.06 * Math.sin(k * PI);
      } else {
        const k = clamp01((p - j1) / 0.18);
        const fwd = Math.min(c.dist, 1.2) * 0.55 * (1 - k);
        ox = c.dirX * fwd; oz = c.dirY * fwd;
        sy = 1 - 0.18 * Math.sin(k * PI);
      }
    } else if (c.kind === 'stairs'){
      /* 0-0.18 向上爬 0.6 格；0.18 命中换层，随后落地缓冲 */
      if (p < 0.18){
        const k = clamp01(p / 0.18);
        oy = 0.6 * k;
        rx = c.baseRotX - 0.12 * k;
        ox = c.dirX * 0.05 * k; oz = c.dirY * 0.05 * k;
      } else {
        const k = clamp01((p - 0.18) / 0.20);
        sy = 1 - 0.10 * Math.sin(k * PI);
      }
    } else if (c.kind === 'pipe'){
      const k = clamp01(p / 0.28);
      sy = 1 - 0.45 * k;
      sz = 1 + 0.35 * k;
      sx = 1 + 0.10 * k;
      const fwd = 0.32 * k;
      ox = c.dirX * fwd; oz = c.dirY * fwd;
      rx = c.baseRotX - 0.10 * k;
    } else if (c.kind === 'hole'){
      const k = Math.sin(clamp01(p / 0.32) * PI * 0.5);
      sy = 1 - 0.38 * k;
      oy = -0.015 * k;
      rx = c.baseRotX - 0.12 * k;
    } else if (c.kind === 'eat'){
      /* 三口啃：每口前点一下，不改数值 */
      const bite = Math.abs(Math.sin(p * PI * 3));
      oy = -0.010 * bite;
      rx = c.baseRotX - 0.10 * bite;
    } else if (c.kind === 'poop'){
      if (p < 0.10){
        sy = 0.86; oy = -0.026; rx = c.baseRotX - 0.18;
      } else {
        const k = clamp01((p - 0.10) / 0.20);
        rx = c.baseRotX + 0.30 * Math.sin(k * PI);   // 身体前压、屁股抬
        oy = 0.012 * Math.sin(k * PI);
      }
    } else if (c.kind === 'dash'){
      if (p < 0.08){
        const k = clamp01(p / 0.08);
        sy = 1 - 0.15 * k; oy = -0.020 * k;
        rx = c.baseRotX - 0.12 * k;
      } else {
        const k = clamp01((p - 0.08) / 0.24);
        sy = 1 + 0.06 * Math.sin(k * PI) - 0.10 * Math.sin(clamp01((k - 0.72) / 0.28) * PI);
        oy = 0.015 * Math.sin(k * PI);
        rx = c.baseRotX - 0.18 * Math.sin(k * PI);
      }
    }

    c.liftY = oy;
    c.scaleY = sy;
    if (!g) return;
    g.position.x += ox;
    g.position.z += oz;
    g.position.y += oy;
    g.scale.set(c.baseScale * sx, c.baseScale * sy, c.baseScale * sz);
    g.rotation.x = rx;
    g.rotation.z = c.baseRotZ + rz;
    /* 面向目标：不写 rat.ang，只把模型转过去 */
    if (c.target) g.rotation.y = damp(g.rotation.y, c.face, 14, dt);
  }

  function restore(g, c){
    if (!g) return;
    g.scale.set(c.baseScale, c.baseScale, c.baseScale);
    g.rotation.x = c.baseRotX;
    g.rotation.z = c.baseRotZ;
  }
  return {groupOf,applyPose,restore};
}
