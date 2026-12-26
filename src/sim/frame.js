// 命中顿帧只缩放模拟时间。事件结算必须先于倍率读取，连击在当帧记录更新前过期。
function advanceSimulation(rawDt,systems){
  let dt=rawDt;
  // 命中顿帧：重击瞬间干脆刹停（并同步暂停 Godot 物理与粒子），冲击感更强
  if (G.hitStop > 0){
    G.hitStop = Math.max(0, G.hitStop - dt);
    dt *= 0.04;
  }

  G.t += dt;

  if (G.running && !G.over && !systems.fatal()){
    G.livedTime += dt;
    G.time = G.livedTime;
  }

  systems.weather(dt);
  systems.events(dt);
  const event = G.evt;
  rat.cd = Math.max(0, rat.cd - rawDt*(event?.cooldown || 1));
  rat.inv = Math.max(0, rat.inv - dt);
  rat.dashT = Math.max(0, rat.dashT - dt);
  rat.dashCd = Math.max(0, rat.dashCd - rawDt*(event?.dash || 1));
  rat.hidden = Math.max(0, rat.hidden - dt);
  rat.slipT = Math.max(0, rat.slipT - dt);
  rat.dazed = Math.max(0, (rat.dazed||0) - dt);

  G.comboT = Math.max(0, G.comboT - dt);
  if (G.comboT === 0) G.combo = 0;
  G.chainT = Math.max(0, G.chainT - dt);
  if (G.chainT === 0) G.chain = 0;
  systems.record(dt);

  systems.gut(rawDt,event);
  if (!event?.cold || rat.still<.3) refill(CFG.staminaRegen*dt*(event?.stamina || 1));

  for(let i=G.surfaceNoise.length-1;i>=0;i--){
    const e=G.surfaceNoise[i];
    e.level-=CFG.noiseDecay*dt;
    if(e.level<=0)G.surfaceNoise.splice(i,1);
  }
  G.tvT = Math.max(0, G.tvT - dt);
  G.washT = Math.max(0, G.washT - dt);
  G.quietT = Math.max(0, G.quietT - dt);
  G.lampBoost = Math.max(0, G.lampBoost - dt);
  return dt;
}

// 听觉事件按人物传播。环境响度按空间和脚下高度累计，静音类效果只衰减所在面。
function surfaceNoiseBand(scope,base){
  let nearest,range=1.35;
  for(const e of G.surfaceNoise){
    if(!sameSurface(e,scope,base,range))continue;
    nearest=e;range=Math.abs(e.base-base);
  }
  return nearest;
}
function surfaceNoiseAt(scope,base){
  return surfaceNoiseBand(scope,base)?.level??0;
}
function recordSurfaceNoise(amount,{scope,base}){
  const e=surfaceNoiseBand(scope,base);
  if(e)e.level=clamp(e.level+amount,0,CFG.noiseMax);
  else if(amount>0)G.surfaceNoise.push({scope,base,level:Math.min(CFG.noiseMax,amount)});
}

function ageTrails(dt){
  // 猫的滑痕
  for (const c of G.cats){
    if (!c.slides) continue;
    for (let i=c.slides.length-1;i>=0;i--){
      c.slides[i].life -= dt;
      if (c.slides[i].life <= 0) c.slides.splice(i,1);
    }
  }

  // 冲刺残影
  if (rat.trail){
    if (rat.dashT > 0){
      rat.trail.push({ x:rat.x, y:rat.y, ang:rat.ang, life:0.26, max:0.26 });
      if (rat.trail.length > 14) rat.trail.shift();
    }
    for (let i=rat.trail.length-1;i>=0;i--){
      rat.trail[i].life -= dt;
      if (rat.trail[i].life <= 0) rat.trail.splice(i,1);
    }
  }
}
