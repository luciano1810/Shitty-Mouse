const catSlip=catSlides(Stains.contact,(c,p)=>Antics.slipCat(c,p));

/* 猫踩中一坨屎：消耗滑度、往某个方向甩出去 */
// 站台、电梯和高架由各自的移动控制器接管滑行，黏糯口味多留住追猫一会儿。
function startSlide(c, p, dir){
  Casebook.catSlip(c.state==='chase'&&c.hunt&&p.fromRat);
  Evidence.attach(c,p);
  Mischief.beginSlide(c,p);
  c.slipClaimUntil=G.t+1.5;
  const power=catSlip.begin(c,p,dir),def=POO[p.type];
  // 计分与特效
  G.slips++;
  const fee = bookIncident('catSlips',null,{source:p});
  G.chainBonus = 0;

  popText(p.x, p.y - 24, fee, p.grip <= 0 ? '#f2d59a' : '#a8e0c0', 20);
  sfx.slip();
  burst(p.x, p.y, 10, def.light, 200);
  ring(p.x, p.y, def.light, 5, 52, 0.34);

  // 命中反馈：顿帧 + 一闪 + 震
  G.hitStop = 0.022;
  G.flash = Math.max(G.flash, 0.06);
  G.shake = Math.max(G.shake, Math.min(0.9, 0.35 + power*0.30));
  G.shakeT = 0.09;

  if (def.chaos){
    c.spicy=!!p.fromRat;
    Assignments.tick('chaos');
    c.chaos = Math.max(c.chaos, p.type==='chilmilk'?2.35:1.6);
    addText(p.x, p.y-40, '辣椒上头!', '#ff7a4a', 16);
    sfx.chaos();
  }
  Assignments.tick('slip', 1);
  addNoise(4,p.x,p.y,NpcSafety.location(c));
}

// 街面看视线，车站看车厢或站层，高架与楼梯看脚下高度。只结算第一个命中点。
function catStepOnStain(c,piles=G.poops){
  const transit=c.deckY!=null;
  if(!transit&&c.slipCd>0)return false;
  for(const p of piles){
    if(p.expired||p.debris||!(p.grip>0)||p.cool?.[c.idx]>G.t)continue;
    if(c.rail){
      if(!BAYRAIL.sameSpace(c,p)||Math.abs(c.deckY-p.deckY)>.35)continue;
    }else if(transit&&!c.deck){
      if(Math.abs(c.deckY-p.deckY)>.31)continue;
    }else if(!sameWalkLayer(c,p,transit?.35:undefined))continue;
    if(!Stains.contact(p,c,9,!transit))continue;
    const route=c.path;
    const dir=!transit&&Math.hypot(c.vx,c.vy)>30?Math.atan2(c.vy,c.vx):c.ang;
    startSlide(c,p,dir);
    if(c.rail)c.path=route;
    if(transit)c.stun=POO[p.type]?.sticky?2.65:1.65;
    return true;
  }
  return false;
}

/* 滑行中的连锁：还在滑，又撞上一坨 */
function slideChain(c){
  const p=catSlip.chain(c);
  if(!p)return false;
  const def=POO[p.type];
  // 这次滑倒已在 startSlide 入账，滑行中碰到别的污渍只延长滑行。
  const fee = '连滑 ×'+(c.slideHits+1);
  popText(p.x, p.y - 26, fee, '#ffe0a8', 20 + Math.min(10, G.chainBonus*2));
  ring(p.x, p.y, def.light, 6, 66 + G.chainBonus*12, 0.42);
  burst(p.x, p.y, 8 + G.chainBonus*3, def.light, 240);
  if (def.chaos){c.spicy=!!p.fromRat;c.chaos = Math.max(c.chaos, 1.5);Assignments.tick('chaos');}
  sfx.chain(Math.min(8, G.chainBonus + 2));
  G.hitStop = Math.max(G.hitStop || 0, 0.030);
  G.flash = Math.max(G.flash, 0.04 + Math.min(0.08, G.chainBonus*0.02));
  G.shake = Math.max(G.shake, Math.min(1.0, 0.45 + G.chainBonus*0.12));
  G.shakeT = 0.10;
  return true;
}

function checkCatChain(poo){
  for(const c of G.cats){
    if (!sameWalkLayer(c,poo)) continue;
    if (!c.dead && c.slipClaimUntil>G.t && (c.slideT>0 || c.stun>0.1) &&
        dist(c.x,c.y,poo.x,poo.y)<56 && lineOfSight(poo.x,poo.y,c.x,c.y)){
      G.chain++; G.chainT = 3.2;
      G.bestChain = Math.max(G.bestChain, G.chain);
      const chainFee = bookIncident('catChain', null, { source: poo, at: { x: c.x / TILE, z: c.y / TILE } });
      c.stun = Math.min(2.6, c.stun + 0.7);
      addText(c.x, c.y-26, '补刀 x'+G.chain+' '+chainFee, '#8fe8bf', 15);
      ring(c.x, c.y, '#8fe8bf', 6, 60, 0.4);
      Assignments.tick('chain', 1);
      break;
    }
  }
}
