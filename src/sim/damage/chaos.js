// 灾难等级只由实际火场、燃烧角色和事故数量推进。
function disasterLevel(dt,burning,burningCars){
  for(const c of G.cars)if(c.burning>0||c.exploded)burningCars++;
  const raw = Math.min(5, Math.max(0,
    G.fires.length * 0.075 +
    burning * 0.42 +
    burningCars * 0.22 +
    Math.min(18, G.chaosKills || 0) * 0.075 +
    Math.min(8, G.carExplodes || 0) * 0.16
  ));
  G.chaosLevelF += (raw - G.chaosLevelF) * Math.min(1, 1.6 * dt);
  const lv = Math.max(0, Math.min(5, Math.round(G.chaosLevelF)));
  const alert=lv>=3&&G.chaosLevel<3;
  G.chaosLevel=lv;
  return alert;
}
function advanceCombo(){
  G.combo = (G.combo || 0) + 1;
  G.comboT = 3.2;
  G.maxCombo = Math.max(G.maxCombo || 0, G.combo);
  G.chaos = (G.chaos || 0) + 1;
}
