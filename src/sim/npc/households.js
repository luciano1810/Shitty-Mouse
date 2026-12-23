// 以累积步长分批更新远处住户，再根据本帧已醒的家庭更新屋灯。
function updateHouseholds(dt,updateOwner,nearestThreatOwner){
  G._ownerTick = ((G._ownerTick || 0) + 1) & 1023;
  for (let oi = 0; oi < G.owners.length; oi++){
    const o = G.owners[oi];
    const odx = o.x - rat.x, ody = o.y - rat.y, od2 = odx * odx + ody * ody;
    if (od2 > (180 * TILE) * (180 * TILE)) continue;
    if (od2 > (42 * TILE) * (42 * TILE) && (o.state === 'sleep' || (o.state === 'routine' && !(o.heard > 0) && !(o.alert > 0)))){
      o._bgDt = (o._bgDt || 0) + dt;
      if ((oi + G._ownerTick) % 6 !== 0) continue;
      const odt = o._bgDt; o._bgDt = 0;
      updateOwner(odt, o);
    } else {
      const odt = dt + (o._bgDt || 0); o._bgDt = 0;
      updateOwner(odt, o);
    }
  }
  // HUD / 其他逻辑只关心"威胁最大的那个"
  G.owner = nearestThreatOwner();
  let awake = 0, stir = 0;
  for (const o of G.owners){
    if (o.state !== 'sleep') awake++;
    else stir += clamp(o.heard || 0, 0, 1) * 0.25;
  }
  const wantGlow = clamp(awake * 0.28 + stir, 0, 1);
  G.lampGlow += (wantGlow - G.lampGlow) * Math.min(1, 2.2*dt);
  G.lampOn = awake > 0;

  if (G.wokeHouse){
    G.wokeHouse.t -= dt;
    if (G.wokeHouse.t <= 0) G.wokeHouse = null;
  }
}
