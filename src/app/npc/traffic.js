/* =========================================================
   被车撞
   ========================================================= */
function npcVsCars(n){
  if (n.dead || n.launched || n.floor>0 || !isRoadPoint(n.x,n.y)) return;
  for (const c of G.cars){
    if (!trafficImpact(c,n)||!NpcSafety.sameLevel(n,{scope:'street',base:c.deckY??0},1.25))continue;
    if (!carOverPoint(c, n.x, n.y, 9,n)) continue;
    npcGetHitByCar(n, c);
    return;
  }
}

function npcGetHitByCar(n, car){
  n.dead = true;
  n.deadT = 9;
  n.state = 'dead';
  n.bubble = null;
  n.deathAng = car ? (Math.atan2(car.vy || 0, car.vx || 1) + rnd(-0.3, 0.3)) : rnd(0, TAU);
  n.deathKind = 'car';
  n.vx = n.vy = 0;
  /* 被车撞：燃烧/抛飞状态一律结束，不能顶着火躺在地上 */
  n.onFire = null; n.burning = 0; n.burnT = 0;
  n.launched = null; n.charred = false; n.burnedOut = false;
  if (n.role === 'police') PATROL3.disengage(n);

  const mine = G.pursuit ? (n.ratIncidentUntil > G.t || playerSkid(car)) : n.culpritT > 0;
  if (mine && car) car.ratCrash = true;
  // 撞人分随次数递减：前几个人值钱，后面就是数字
  if (mine){
    const fee = bookIncident('npcHitsMine',null,{source:Evidence.actorHit(n,car)});
    G.npcHitsMine = (G.npcHitsMine || 0) + 1;
    popText(n.x, n.y - 42, '行人事故 ' + fee, '#ffd76a', 32);
    addText(n.x, n.y - 66, '这一下算你的头上', '#ffc06a', 12);
    G.flash = Math.max(G.flash, 0.2);
    G.shake = 1.4; G.shakeT = 0.2;
    G.hitStop = 0.06;
    Assignments.tick('npcroad', 1);
  } else {
    popText(n.x, n.y - 36, '出车祸了', '#c8b8a0', 22);
  }
  G.npcHits = (G.npcHits || 0) + 1;

  burst(n.x, n.y, 14, '#c8a882', 240);
  burst(n.x, n.y, 6, '#e8dcc0', 180);
  sfx.npcHit();
  if (car) crashCar(car, 'npc');
  const at=NpcSafety.location(n);
  addNoise(30,n.x,n.y,at);
  npcMakeCrowd(n.x, n.y, 300, 'hit', 0.95,at);
}

// 路沿只要头或后腿已经进入车道就参与车身检测，尾巴留在人行道上不算。
function catOnRoad(c){
  if (isRoadPoint(c.x,c.y)) return true;
  if (!G.pursuit) return false;
  const x=Math.cos(c.ang)*TILE,y=Math.sin(c.ang)*TILE;
  return isRoadPoint(c.x+x*.32,c.y+y*.32) || isRoadPoint(c.x-x*.24,c.y-y*.24);
}

const CAT_RESPAWN = 7.5;
const OWNER_DOWN_TIME = 9;

function catGetHit(c, car, train=false){
  const mine=train ? c.state==='chase' || c.ratIncidentUntil>G.t : trafficRisk(c) || playerSkid(car);
  c.dead = true;
  c.hunt = false;
  const source=Evidence.actorHit(c,car);
  c.ratIncidentUntil=0;
  c.deadT = CAT_RESPAWN;
  c.state = 'patrol'; c.path = []; c.stun = 0; c.chaos = 0; c.slideT = 0;
  c.vx = 0; c.vy = 0;

  const fee=bookIncident(mine && 'catHits',train?'train':undefined,{source});
  G.catHits = (G.catHits || 0) + 1;
  if(mine&&!train)Assignments.tick('catcar', 1);

  popText(c.x, c.y - 34, '猫被撞了 ' + fee, '#ffd76a', 30);
  burst(c.x, c.y, 20, c.def.body, 300);
  burst(c.x, c.y, 10, '#ffb070', 220);
  ring(c.x, c.y, '#ffd76a', 10, 150, 0.55);
  sfx.catHit();
  G.shake = 1.25; G.shakeT = 0.18;
  G.hitStop = 0.05;
  G.flash = Math.max(G.flash, 0.18);
  if(!train)addNoise(18,c.x,c.y,NpcSafety.location(c));
  // 正常行驶的车撞猫后继续行驶。失控车辆仍会撞毁，避免普通碰撞引发整街连爆。
  if (car && (!G.pursuit || car.slipT>0)){
    if (mine) car.ratCrash=true;
    crashCar(car, 'cat');
  }
}

function ownerGetHit(o, car){
  const mine=trafficRisk(o) || playerSkid(car);
  if (mine && car) car.ratCrash=true;
  o.state = 'downed';
  o.t = 0;
  o.downT = OWNER_DOWN_TIME;
  o.torch = 0;
  o.path = [];
  o.anger = 0;
  o.vx = o.vy = 0;

  const fee=bookIncident(mine && 'ownerHits',null,{source:Evidence.actorHit(o,car)});
  G.ownerHits = (G.ownerHits || 0) + 1;
  if(mine)Assignments.tick('ownercar', 1);

  popText(o.x, o.y - 40, '住户被撞 ' + fee, '#ff9a5a', 34);
  addText(o.x, o.y - 64, '车主正在打电话', '#ffc9a0', 13);
  burst(o.x, o.y, 28, '#c8a184', 340);
  burst(o.x, o.y, 16, '#ffb070', 260);
  ring(o.x, o.y, '#ffa860', 12, 200, 0.7);
  sfx.ownerHit();
  G.shake = 1.6; G.shakeT = 0.24;
  G.hitStop = 0.08;
  G.flash = Math.max(G.flash, 0.28);
  addNoise(46,o.x,o.y,NpcSafety.location(o));
  if (car) crashCar(car, 'owner');
}
