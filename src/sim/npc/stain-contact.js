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
      if(n.rail){
        if(!sameSpace(n,p))continue;
      }else{
        if(p.floor!==n.floor||p.rail)continue;
        if(n.deckY==null ? p.deckY!=null : p.deckY==null||Math.abs(p.deckY-n.deckY)>.46)continue;
      }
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

function splashActors(poo,dropAt,police,onSlide){
  let airHits = 0;
  const splashR = TILE * 2.4;
  const targets = [...new Set([...G.npcs, ...G.owners, ...(G.pursuit?.map === MAP[G.floor] ? (G.pursuit.units || []) : []), ...police])];
  for (const n of targets){
    if (!n || n.dead || n.floor !== G.floor || n.rail || n.altitude || n.role === 'tank') continue;
    if (dist(n.x, n.y, dropAt.x, dropAt.y) > splashR) continue;
    const a = Math.atan2(n.y - dropAt.y, n.x - dropAt.x);
    n.state = 'slip'; n.slipT = 2.0; n.vx = n.vy = 0; n.path = [];
    n.slipVx = Math.cos(a) * 280; n.slipVy = Math.sin(a) * 280;
    n.ratIncidentUntil = G.t + 2.2;
    n.poopCoat = 1; n.stinkUntil = Math.max(n.stinkUntil || 0, G.t + 4.2);
    if (n.bubble !== undefined) n.bubble = { txt: pick(['天上掉下来什么东西？！','谁在上面拉屎！！','我头发全糊住了！！']), life: 2.3, max: 2.3 };

    onSlide(n,poo);
    airHits++;
  }
  for (const c of G.cats || []){
    if (!c || c.dead || c.floor !== G.floor) continue;
    if (dist(c.x, c.y, dropAt.x, dropAt.y) > splashR) continue;
    const a = Math.atan2(c.y - dropAt.y, c.x - dropAt.x);
    c.slideT = 0.65; c.slideVX = Math.cos(a) * 330; c.slideVY = Math.sin(a) * 330;
    c.stun = 1.5; c.ratIncidentUntil = G.t + 1.2;
    onSlide(c,poo);
    airHits++;
  }
  return airHits;
}
