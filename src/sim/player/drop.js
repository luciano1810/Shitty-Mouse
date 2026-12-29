// 主污迹只在这一处消耗肚量与体力。先计算尺寸再改变松弛度。
function createDrop(force,escaping,onRail,changingFloor,overEdge,dropAt){
  const cost=poopCostFor(force);
  const runny=force;
  const kind = pooType();
  const base = POO[kind];

  const slackK = 1 + (rat.slack||0)*0.45;          // 松了 → 摊得更开
  const bodyK=rat.hero==='capybara' ? 1.28 : rat.hero==='hamster' ? .60 : 1;
  const forceK = 0.48 + runny * 1.72;              // 力度 0→1 线性放大：轻点小巧，蓄满成倍变大
  const slipR = bodyK*base.slip*forceK * slackK * (G.evt?.radius || 1);
  const life  = base.life*(1 - runny*0.35);
  const noiseK = 2.5 + runny*7;          // 拉屎有声音，但不至于一拉就炸

  // 累了会慢半拍，但不会拉不出来
  const tiredCd = 1 + Math.max(0, (rat.tired||0) - 0.55) * 1.1;
  const pace=rat.hero==='rat' ? .82 : rat.hero==='capybara' ? 1.08 : 1;
  rat.cd = CFG.poopCd*(0.8+runny*0.6)*tiredCd*pace;
  rat.gut = rat.gut-cost<1e-8 ? 0 : rat.gut-cost;
  if(!escaping)usePouch();
  rat.slipT = 0.10 + runny*0.14;
  // 拉屎要使劲：消耗体力，连续拉会越来越虚
  rat.stamina = Math.max(0, rat.stamina - (2 + runny*4));

  // 拉一次，括约肌松一点、体力累一点
  const loose = 0.078 + runny*0.047;               // 一坨带来的松弛
  rat.slack = clamp((rat.slack||0) + loose, 0, 1);
  rat.tired = clamp((rat.tired||0) + 0.06 + runny*0.04, 0, 1);
  // 空中跳跃拉屎：起跳上升期提供强力喷射推进跳得更高；下落期反推减速并开启噗噗缓降！
  const airborne = !escaping && !onRail && !changingFloor && !G.inHole && !rat.onCar && ((rat.jumpY || 0) > 0.12 || (rat.jumpVy || 0) > 0.6);
  const poo = {
    x: dropAt.x, y: dropAt.y, type: kind, r: slipR * (overEdge ? 1.15 : airborne ? 1.42 : 1), life: 0,
    slipLife:life, runny, seed: Math.random()*TAU, smear: 0, fresh: 1, fromRat:true,
    floor: overEdge ? 0 : G.floor, airdrop: airborne,
    washed: 0, trailGroup:G.total+1, heavy:rat.hero==='capybara', pellet:rat.hero==='hamster' && !escaping,
    // 滑度余量：踩一次少一截，踩光了就只剩一摊脏痕
    grip: 2 + (base.sticky?2:0) + (G.evt?.grip || 0) + Math.round(runny*2) + (rat.slack>CFG.leakThreshold?1:0) + (airborne?2:0),
    hot: 1
  };
  return {poo,noiseK};
}

function boostInAir(runny){
  // 急坠中空投仍能反推，重新选择落点。
  if(rat.slam)rat.slam.diving=false;
  rat.airPoops = (rat.airPoops || 0) + 1;
  const rising = (rat.jumpVy || 0) > 0.25;
  if (rising){
    // 跳的时候拉：强力向上推进，跳得更高！
    rat.jumpVy = Math.min(7.8, (rat.jumpVy || 0) + 2.9 + runny * 2.2);
    rat.glideT = Math.max(rat.glideT || 0, 0.38 + runny * 0.28);
  } else {
    // 下落时拉：反推急刹并开启噗噗缓降，显著降低降落速度！
    rat.jumpVy = Math.max((rat.jumpVy || 0) * 0.18, 1.35 + runny * 1.45);
    rat.glideT = Math.max(rat.glideT || 0, 0.70 + runny * 0.55);
  }
  return rising;
}
