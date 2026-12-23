function usePouch(){
  if(rat.hero!=='hamster'||!rat.pouch||rat.gut>=CFG.gutEmpty)return;
  feedGut(rat.pouch);rat.pouch=0;rat.usedPouchUntil=G.t+4;
  addText(rat.x,rat.y-35,'取出存粮','#f1d997',14);
}
function digest(type,gain){
  if(rat.hero==='hamster'&&!rat.pouch&&rat.gut>=CFG.gutMax*.6){
    rat.pouch=Math.min(gain,CFG.eatGain);
    feedGut(gain-rat.pouch);
    addText(rat.x,rat.y-42,'存粮 +1','#f1d997',14);
  }else feedGut(gain);
  mixFood(type);
  if(FOOD[type]?.energy){
    refill(FOOD[type].energy);
    rat.tired=Math.max(0,rat.tired-.25);
  }
}
function mixFood(type){
  rat.gutTypes.push(type);
  if (rat.gutTypes.length>2) rat.gutTypes.shift();
}

function pooType(){
  const g = rat.gutTypes;
  const has = k => g.includes(k);
  if(g.length>1&&g[0]!==g[1]){
    for(const id of BLENDS){
      const pair=RECIPES[id];
      if(has(pair[0])&&has(pair[1]))return id;
    }
  }
  // 新食材没有组合时以刚吃下的为准，奶酪保留上一口的味道。
  if(g.some(k=>!['chili','milk','glow','cheese'].includes(k)))return g.at(-1)==='cheese'?g[0]:g.at(-1);
  if (has('chili')) return 'chili';
  if (has('glow'))  return 'glow';
  if (has('milk'))  return 'milk';
  return 'normal';
}
function poopCostFor(force){
  return CFG.poopCost*(.5+1.1*force)*(G.evt?.cost||1);
}
function availablePoopForce(){
  if(rat.gut<CFG.gutEmpty)return 0;
  if(rat.gut>=poopCostFor(1))return 1;
  return clamp((rat.gut-poopCostFor(0))/(poopCostFor(1)-poopCostFor(0)),0,1);
}
function poopChargeInfo(){
  const limit=availablePoopForce(),force=Math.min(limit,rat.charge/CFG.chargeFull);
  const cost=Math.min(rat.gut,poopCostFor(force));
  const over=force<1 ? 0 : rat.charge>=CFG.chargeFull+CFG.overhold ?
    1 : clamp((rat.charge-CFG.chargeFull)/CFG.overhold,0,1);
  return {force,limit,cost,remaining:Math.max(0,rat.gut-cost),over};
}
// 颊囊和食物仍能在蓄力时补料，肚量不随时间自然变化。
function chargeGut(dt,event){
  const full=CFG.chargeFull,end=full+CFG.overhold;
  if(rat.charging){
    const speed=event?.charge||1;
    const advance=Math.min(dt,Math.max(0,full-rat.charge)/speed);
    rat.charge+=advance*speed+(dt-advance);
    if(Math.abs(rat.charge-full)<1e-8)rat.charge=full;
    if(rat.charge>=end-1e-8)rat.charge=end;
  }
  usePouch();
}

function recoverMouse(dt,sp){
  rat.still = sp < 30 ? Math.min(2, rat.still + dt) : 0;
  // 停下不动，括约肌才收得回来、力气才回得来；一直跑就缓得很慢
  const resting = rat.still > 0.3;
  // 收不回来是慢的：站住了也只慢慢恢复
  const slackK = resting ? 0.045 : 0.012;
  const tiredK = resting ? 0.16 : 0.04;
  rat.slack = Math.max(0, (rat.slack||0) - dt*slackK);
  rat.tired = Math.max(0, (rat.tired||0) - dt*tiredK);

  rat.leakCd = Math.max(0, (rat.leakCd||0) - dt);
}
