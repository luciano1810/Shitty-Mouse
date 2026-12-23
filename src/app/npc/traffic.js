/* =========================================================
   被车撞
   ========================================================= */
function npcVsCars(n){
  if (n.dead || n.launched || n.floor>0 || !isRoadPoint(n.x,n.y)) return;
  for (const c of G.cars){
    if (!trafficImpact(c,n)) continue;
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
  addNoise(30, n.x, n.y);
  npcMakeCrowd(n.x, n.y, 300, 'hit', 0.95);
}
