/* =========================================================
   8. 拉屎
   ========================================================= */
const POOP_MAX = 190;   // 地上同时存在的屎的上限
const HUMAN_SLIP_CHANCE = 0.60;

function humanSlipRadius(p){
  return w3px(poopRadius3(p)) + 6;  // 污迹边缘再加约 15 厘米，计入鞋底
}

// 同一次喷射只判一次。脚离开后可再次触发，不挡住旁边独立的下一摊。
function stepOnPoop(n, piles=G.poops){
  if (n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.seatMix>0 ||
      n.state==='slip' || n.state==='downed' || n.state==='sleep' || n.state==='wake') return null;
  let next=null;
  for(const p of piles){
    if (p.debris || p.expired || (p.grip ?? 2)<1) continue;
    if (n.rail ? !BAYRAIL.sameSpace(n,p) : p.floor!==n.floor || p.deckY!=null) continue;
    if (!Stains.contact(p,n,6,!n.rail)) continue;
    if (n.slipContact===(p.trailGroup??p))return null;
    if (!next)next=p;
  }
  n.slipContact=next?.trailGroup??next;
  if(next)Pranks.emit('shoe',{n,p:next});
  if(!next || n.role!=='dog' && Math.random()>=HUMAN_SLIP_CHANCE)return null;
  next.grip=(next.grip??2)-1;
  return next;
}

// 触顶时批量清理，优先留下正在起作用的污迹。
function prunePoops(){
  if(G.poops.length<=POOP_MAX)return;
  const inactive=p=>Number(!!(p.debris || p.flat || p.expired || p.grip<=0));
  const ranked=G.poops.slice().sort((a,b)=>inactive(b)-inactive(a) || b.life-a.life);
  const remove=new Set(ranked.slice(0,G.poops.length-POOP_MAX+12));
  let write=0;
  for(const p of G.poops)if(!remove.has(p))G.poops[write++]=p;
  G.poops.length=write;
}

function pooType(){
  const g = rat.gutTypes || [];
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
rat.gutTypes = ['cheese'];

function noPoopLeft(){
  if(rat.gut<=0)Comedy.empty();
  UI3.toast(rat.gut>0?'剩下的料只够挣脱，先找点吃的':'肚子空了，先找点吃的','info');
  return false;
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
function startCharge(src){
  if (!G.running || G.over || TIDE_RUNAWAY.active() || TIDE_ISLES.locked() ||
      rat.cd>0 || rat.spray || rat.charging || G3.catchState())return false;
  if (rat.gut<CFG.gutEmpty)return noPoopLeft();
  rat.charging=true;
  rat.charge=0;
  rat.chargeSrc=src||'ptr';
  return true;
}

function releaseCharge(){
  if (!rat.charging)return false;
  const f=poopChargeInfo().force;
  rat.charging=false;rat.charge=0;rat.chargeSrc=null;
  return doPoop(f);
}

// 颊囊和食物仍能在蓄力时补料。蓄力窗口过后只保留能完成这次排便的最低肚量。
function updateGut(dt,event){
  const full=CFG.chargeFull,end=full+CFG.overhold;
  const holding=rat.charging && rat.charge<end;
  if(rat.charging){
    const speed=event?.charge||1;
    const advance=Math.min(dt,Math.max(0,full-rat.charge)/speed);
    rat.charge+=advance*speed+(dt-advance);
    if(Math.abs(rat.charge-full)<1e-8)rat.charge=full;
    if(rat.charge>=end-1e-8)rat.charge=end;
  }
  if(!G.inHole && !TIDE_RUNAWAY.active() && !G3.catchState()){
    const reserve=rat.charging ? Math.min(rat.gut,Math.max(CFG.gutEmpty,holding?poopCostFor(1):0)) : 0;
    const decay=CFG.gutDecay*dt*(event?.decay||1);
    rat.gut=clamp(rat.gut-decay,reserve,CFG.gutMax);
  }
  usePouch();
  G3.updateChargeInput(dt);
}

function canDribble(){
  return rat.slack>CFG.leakThreshold && rat.gut>4 && !G.inHole && !G.inPipe &&
    !G.fall && !rat.stairway && !G.inBuilding?.riding && !BAYRAIL.active() &&
    !rat.charging && !rat.spray && !G.over && !G3.catchState() && !TIDE_RUNAWAY.active() && !TIDE_ISLES.locked();
}

function onPassage(){
  return !!(rat.stairway || G.inBuilding?.riding || G.inBuilding && CITYGAME.onCarFloor());
}
function placePile(p,onRail,passage){
  if(onRail || passage){
    if(onRail)Evidence.within(p,BAYRAIL.drop,p);
    else CITYGAME.dropInTransit(p);
  }else Stains.add(p);
}
function rearPoint(x,y,ang,side=0){
  // 靠墙时从后胯向身体收回，绝不在墙的另一边寻找空地。
  const rear=HERO3.active.body.back*TILE;
  const dx=-Math.cos(ang)*rear-Math.sin(ang)*side,dy=-Math.sin(ang)*rear+Math.cos(ang)*side;
  if(rat.deck || rat.siteY>.31)return {x:x+dx,y:y+dy};
  for(const k of [1,.67,.33]){
    const u=x+dx*k,v=y+dy*k;
    if(!isBlockedAt(u,v,3) && (!CONTACT3.ready || CONTACT3.sight(x,y,u,v)))return {x:u,y:v};
  }
  return {x,y};
}

function doPoop(force, escaping=false){
  if(!G.running || G.over || TIDE_ISLES.locked() || TIDE_RUNAWAY.active())return false;
  if(escaping){
    if(!(rat.gut>0))return false;
  }else{
    if(rat.cd>0 || rat.spray)return false;
    if(rat.gut<CFG.gutEmpty)return noPoopLeft();
    force=clamp(force,0,availablePoopForce());
  }
  const cost=poopCostFor(force);
  const runny=force;
  const kind = pooType();
  const base = POO[kind];

  const slackK = 1 + (rat.slack||0)*0.45;          // 松了 → 摊得更开
  const bodyK=rat.hero==='capybara' ? 1.28 : rat.hero==='hamster' ? .60 : 1;
  const slipR = bodyK*base.slip*(0.95 + runny*1.05) * slackK * (G.evt?.radius || 1);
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

  // 站在二楼露台最南边：这一坨直接越过栏杆掉到马路上
  const onRail=BAYRAIL.active(),changingFloor=onPassage();
  const overEdge=!onRail && !changingFloor && !G.inPipe && terraceDrop();
  const dropAt=overEdge || (onRail || changingFloor || G.inPipe || G.inHole ?
    {x:rat.x,y:rat.y}:rearPoint(rat.x,rat.y,rat.ang));
  const poo = {
    x: dropAt.x, y: dropAt.y, type: kind, r: slipR * (overEdge ? 1.15 : 1), life: 0,
    slipLife:life, runny, seed: Math.random()*TAU, smear: 0, fresh: 1, fromRat:true,
    floor: overEdge ? 0 : G.floor,
    washed: 0, trailGroup:G.total+1, heavy:rat.hero==='capybara', pellet:rat.hero==='hamster' && !escaping,
    // 滑度余量：踩一次少一截，踩光了就只剩一摊脏痕
    grip: 2 + (base.sticky?2:0) + (G.evt?.grip || 0) + Math.round(runny*2) + (rat.slack>CFG.leakThreshold?1:0),
    hot: 1
  };
  Comedy.size(poo,escaping);
  Evidence.begin('drop','第 '+(G.total+1)+' 坨 · '+base.name,poo);
  placePile(poo,onRail,changingFloor);
  if (overEdge){
    addText(dropAt.x, dropAt.y - 20, '越过栏杆，掉到马路上', '#c8d8ff', 12);
    ring(dropAt.x, dropAt.y, '#c8d8ff', 6, 46, 0.4);
    questTick('terrace', 1);
    questTick('carover', 1);
  } else if (!onRail && !G.floor && !G.inBuilding && !G.inPipe && (rat.deck || onRoad(dropAt.x, dropAt.y))){
    questTick('carover', 1);
  }
  G.total++;
  Casebook.event('drop',kind);
  Evidence.within(poo,()=>G.evt?.onDrop?.(poo));

  // 连拉
  const liquid=runny>=CFG.runnyThreshold;
  if (liquid) questTick('runny', 1);
  questTick('poop', 1);

  G.combo = G.comboT > 0 ? G.combo + 1 : 1;
  G.comboT = 2.4;
  G.maxCombo = Math.max(G.maxCombo, G.combo);
  const fee=bookIncident('poops',CFG.poopScore,null,{source:poo});
  Comedy.emit('drop',{p:poo,escaping});
  addText(rat.x,rat.y-14,'清洁费 '+fee+(liquid?' 稀':''),liquid?'#7fd7a8':'#f2d9a0');
  if(!escaping){
    Mischief.drop(poo);
    beginSpray(poo,!!overEdge);
  }

  // 补刀：砸在滑倒的猫身上
  if(!escaping && !overEdge && !onRail && !rat.deck && !changingFloor) for (const c of G.cats){
    if (c.floor !== G.floor) continue;
    if (!c.dead && c.slipClaimUntil>G.t && (c.slideT>0 || c.stun>0.1) &&
        dist(c.x,c.y,poo.x,poo.y)<56 && lineOfSight(poo.x,poo.y,c.x,c.y)){
      G.chain++; G.chainT = 3.2;
      G.bestChain = Math.max(G.bestChain, G.chain);
      const bonus = 40*G.chain;
      if (!G.pursuit) G.score += bonus;
      c.stun = Math.min(2.6, c.stun + 0.7);
      addText(c.x, c.y-26, G.pursuit ? '猫还没站稳' : '补刀 x'+G.chain+' +'+bonus, '#8fe8bf', 14);
      ring(c.x, c.y, '#8fe8bf', 6, 60, 0.4);
      questTick('chain', 1);
      break;
    }
  }

  // 落地的反馈：溅开一圈 + 轻微震感 + 连拉时更亮
  burst(poo.x, poo.y, 8 + Math.round(runny*10), base.light, 90+runny*130);
  ring(poo.x, poo.y, base.light, 6, 40 + runny*24, 0.34);
  if (G.combo >= 2){
    ring(poo.x, poo.y, '#ffe3a8', 12, 58 + Math.min(40, G.combo*4), 0.42);
  }
  G.shake = Math.max(G.shake, 0.25 + runny*0.30);
  G.shakeT = poo.giant?.16:.08;
  if(!poo.squeak)sfx.poop(kind, runny);
  if (G.combo >= 3) sfx.chain(G.combo);
  if (G.combo >= 3 && typeof bgmSpike === 'function') bgmSpike(G.combo);
  if(!onRail && !rat.deck && !changingFloor)addNoise(noiseK, rat.x, rat.y);
  hud();
  return poo;
}

function tryDash(direction){
  if(typeof TIDE_ISLES!=='undefined'&&TIDE_ISLES.locked())return;
  if (!G.running || G.over || G.inPipe || TIDE_RUNAWAY.active()) return;
  if (rat.spray || rat.dashCd > 0 || rat.dashT > 0) return;
  const dashCost=G.evt?.freeDash ? 0 : CFG.dashCost;
  if (rat.stamina < dashCost) return;
  let dx = 0, dy = 0;
  const m = direction || moveInput(0.016);
  if (m.x || m.y){ dx = m.x; dy = m.y; }
  else { dx = Math.cos(rat.ang); dy = Math.sin(rat.ang); }
  const n = Math.hypot(dx,dy)||1;
  rat.dashT = CFG.dashDur*(G.evt?.dashLength || 1); rat.dashCd = CFG.dashCd;
  rat.stamina -= dashCost;
  Evidence.begin('dash','冲刺撞击',rat);
  G.evt?.onDash?.();
  rat.dashVx = dx/n*CFG.dashSpeed;
  rat.dashVy = dy/n*CFG.dashSpeed;
  rat.trail = rat.trail || [];
  Senses.noise(rat.x,rat.y,16*(G.evt?.noise??1)*(G.quietT>0?.45:1));
  sfx.dash();
  burst(rat.x, rat.y, 5, '#c8b79c', 70);
  return true;
}

