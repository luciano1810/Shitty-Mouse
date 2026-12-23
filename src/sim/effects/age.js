function updateFX(dt){
  for (let i=G.parts.length-1;i>=0;i--){
    const p = G.parts[i];
    p.life -= dt;
    if (p.life <= 0){ G.parts.splice(i,1); continue; }
    p.vy += 360*dt; p.x += p.vx*dt; p.y += p.vy*dt;
    p.vx *= 0.96;
  }
  for (let i=G.texts.length-1;i>=0;i--){
    const t = G.texts[i];
    t.life -= dt; t.y -= 24*dt;
    if (t.life <= 0) G.texts.splice(i,1);
  }
  for (let i=G.rings.length-1;i>=0;i--){
    const r = G.rings[i];
    r.life -= dt;
    if (r.life <= 0) G.rings.splice(i,1);
  }
  G.shakeT = Math.max(0, (G.shakeT||0) - dt);
  if (G.shakeT === 0) G.shake = (G.shake||0)*0.72;
  G.flash = Math.max(0, (G.flash||0) - dt*2);
}
