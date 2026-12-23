const Stains=createStains({
  puddleAt:(x,z)=>W3.puddleAt(x,z)||CITYACT.nearFixtures(x,z,.47).some(o=>o.parts?.puddle?.visible),
  grade:(x,z)=>newBayRoads.grade(x,z),daylight:()=>DAY3.view.day
});
const {stepOnPoop,humanSlipRadius}=stainContact(Stains.contact,(n,p)=>BAYRAIL.sameSpace(n,p),
  (n,p)=>Pranks.emit('shoe',{n,p}));
const {samePoopSurface,landOnSupport,followPileSupport,rearPoint}=stainSupport(
  ratBaseGroundY,queryCarSupport,car=>CONTACT3.carYaw(car),key=>TideStreetEcology.destroyed(key)
);

function onPassage(){
  return !!(rat.stairway || G.inBuilding?.riding || G.inBuilding && CITYGAME.onCarFloor());
}
function placePile(p,onRail,passage){
  if(onRail || passage){
    if(onRail)Evidence.within(p,BAYRAIL.drop,p);
    else CITYGAME.dropInTransit(p);
  }else{
    if(rat.onCar && rat.jumpY>0 && p.floor===G.floor && !G.inPipe && !G.inHole)landOnSupport(p);
    Stains.add(p);
  }
}

function ageStain(p,dt){
  followPileSupport(p);
  Stains.age(p,dt);
}
function updatePoops(dt){
  Stains.tick(dt);
  for(const p of G.poops)ageStain(p,dt);
}

/* 括约肌夹不住：一小滴一小滴往外渗。量小、滑度低，但会越攒越多 */
function dribble(){
  const kind = pooType();
  const base = POO[kind];
  const lift=G.inBuilding&&CITYGAME.onCarFloor();
  const {x:bx,y:by}=lift?rat:rearPoint(rat.x,rat.y,rat.ang);

  // 太密就并到最近的那一滩上，别把地图刷爆
  let host = null,best=Infinity;
  const piles=lift ? CITYGAME.transitPiles() : G.poops;
  for (const p of piles){
    if (p.floor !== G.floor || p.debris || p.expired)continue;
    if (lift ? !p.lift : !samePoopSurface(p))continue;
    const d=dist(p.x,p.y,bx,by);
    if(d>=11 || p.deckY==null && !lineOfSight(bx,by,p.x,p.y))continue;
    const score=d+(p.trail?11:0);
    if(score<best){host=p;best=score;}
  }
  if (host){
    // 小滴只补一点湿度。用原口味的软上限，不缩小大摊或削减高滑度。
    host.r += clamp(POO[host.type].slip*1.5-host.r,0,.9);
    host.runny = Math.min(1, Math.max(host.runny||0, 0.55) + 0.06);
    if(host.flat){host.flat=false;host.slipChance=0;}
    if((host.grip??2)<6)host.grip=(host.grip??2)+1;
    host.smear = Math.min(1, (host.smear||0) + 0.05);
    const duration=host.slipLife||POO[host.type].life;
    host.life=Math.max(0,Math.min(duration,(host.life||0)+(host.rinsed||0))-duration*.18);
    host.rinsed=0;
    Stains.age(host,0);
    if(lift)Stains.park(host);
  } else {
    const drip = {
      x: bx, y: by, type: kind,
      r: base.slip*0.32, life: 0, runny: 0.85,
      seed: Math.random()*TAU, smear: 0, fresh: 1, floor: G.floor,
      washed: 0, grip: 1, hot: 1, leak: 1, drip: 1,
      dripAngle: rat.ang, moving: Math.hypot(rat.vx||0, rat.vy||0) > 35
    };
    placePile(drip,false,lift);
    // 同一位置的滴漏会并入旧污渍，只有新增一摊才需要另付清理费。
    if (G.pursuit) PURSUIT.record('drips');
  }
  G.drips = (G.drips||0) + 1;
  Assignments.tick('drip', 1);

  // 滴的量小，但确实在耗料
  rat.gut = Math.max(0, rat.gut - CFG.dripCost);
  burst(bx, by, 2, base.light, 45);
  if (Math.random() < 0.5) sfx.drip();
}
