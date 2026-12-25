// 普通地面和桥面即便投影重合也不能互相踩到。车厢、站台和升降设备由轨交核对各自空间。
function sameWalkLayer(a,b,tolerance=.46){
  if(a.floor!==b.floor || a.rail || b.rail)return false;
  return a.deckY==null ? b.deckY==null : b.deckY!=null && Math.abs(a.deckY-b.deckY)<=tolerance;
}

function stainOnLayer(n,p,tolerance){
  return !p.debris && !p.expired && sameWalkLayer(n,p,tolerance);
}

function stainContact(contact,sameSpace,onShoe){
  const HUMAN_SLIP_CHANCE = 0.60;

  function humanSlipRadius(p){
    return w3px(poopRadius3(p)) + 6;  // 污迹边缘再加约 15 厘米，计入鞋底
  }

  // 每个角色当前踩着哪些污迹。同一次喷射只判一次；脚离开后从集合里移除，
  // 再来才重判。新落在脚下的另一摊是独立事件，不会被脚下旧污迹挡住。
  const POOP_TOUCH=new WeakMap();
  function stepOnPoop(n, piles=G.poops){
    if (n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.seatMix>0 ||
        n.state==='slip' || n.state==='downed' || n.state==='sleep' || n.state==='wake') return null;
    let seen=POOP_TOUCH.get(n);
    if(!seen)POOP_TOUCH.set(n,seen=new Set());
    const here=new Set();
    let next=null;
    for(const p of piles){
      if (p.debris || p.expired) continue;
      if(n.rail ? !sameSpace(n,p) : !sameWalkLayer(n,p))continue;
      if (!contact(p,n,6,!n.rail&&n.deckY==null)) continue;
      const key=p.trailGroup??p;
      here.add(key);
      if ((p.grip ?? 2)<1 || seen.has(key)) continue;
      seen.add(key);
      if (!next)next=p;
    }
    for(const key of seen)if(!here.has(key))seen.delete(key);
    if(next){
      onShoe(n,next);
      if(n.serviceCrew)n.stinkUntil=G.t+3.2;
    }
    if(!next || n.role!=='dog' && Math.random()>=HUMAN_SLIP_CHANCE)return null;
    next.grip=(next.grip??2)-1;
    return next;
  }
  return {stepOnPoop, humanSlipRadius};
}

function splashActors(poo,police,onSlide){
  let airHits = 0;
  const splashR = TILE * 2.4;
  const units=G.pursuit?.map===MAP[poo.floor]?G.pursuit.units:[];
  const targets=new Set([...G.npcs,...G.owners,...units,...police]);
  function hit(actor){
    return !actor.dead && !actor.vehicleSeat && sameWalkLayer(actor,poo) &&
      dist(actor.x,actor.y,poo.x,poo.y)<=splashR;
  }
  for (const n of targets){
    if (n.altitude || n.role==='tank' || !hit(n))continue;
    const a = Math.atan2(n.y - poo.y, n.x - poo.x);
    beginHumanSlip(n,2,Math.cos(a)*280,Math.sin(a)*280);
    n.path=[];
    n.ratIncidentUntil = G.t + 2.2;
    n.poopCoat = 1; n.stinkUntil = Math.max(n.stinkUntil || 0, G.t + 4.2);
    if (n.bubble !== undefined) n.bubble = { txt: pick(['天上掉下来什么东西？！','谁在上面拉屎！！','我头发全糊住了！！']), life: 2.3, max: 2.3 };

    onSlide(n,poo);
    airHits++;
  }
  for (const c of G.cats){
    if (!hit(c))continue;
    const a = Math.atan2(c.y - poo.y, c.x - poo.x);
    beginCatSlide(c,.65,a,330);
    c.stun = 1.5; c.ratIncidentUntil = G.t + 1.2;
    onSlide(c,poo);
    airHits++;
  }
  return airHits;
}
