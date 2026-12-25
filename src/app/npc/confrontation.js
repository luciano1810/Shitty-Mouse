function ratHitNPCs(){
  if (rat.dashT <= 0 || G.inHole || rat.hidden > 0 || rat.deck || rat.bayTunnel) return;
  if (rat.smashCool > 0) return;
  for (const n of G.npcs || []){
    if (n.dead || n.rail || (n.floor || 0) !== (G.floor || 0)) continue;
    if (n.state === 'slip' || n.state === 'downed' || n.state === 'poopBuried' || n.state === 'poopFaint' || n.launched || n.burning) continue;
    if(dist(n.x,n.y,rat.x,rat.y)>23||!NpcSafety.sameLevel(n,WorldManager.playerSurface()))continue;
    if(contactWorld.ready && !contactWorld.sight(rat.x,rat.y,n.x,n.y))continue;
    rat.smashCool = 0.4;
    rat.dashT = 0;
    npcKnockDown(n, Math.atan2(n.y - rat.y, n.x - rat.x));
    return;
  }
}

/* 被人撞倒：躺一下，掉东西 */
function npcKnockDown(n, ang){
  npcEndMeeting(n);
  npcRemember(n,rat.x,rat.y);
  n.reactCd = 0.7;
  n.culpritT = Math.max(n.culpritT, 9);
  n.grudge = Math.min(3, n.grudge + 1);
  n.vx = Math.cos(ang) * 200;
  n.vy = Math.sin(ang) * 200;
  // 已经设置了碰撞冷却，再调用 npcStartle 会被立即拒绝。一次碰撞只记一次账。
  n.state='downed';n.t=0;n.downT=1.05;n.fear=1.18;n.path=[];
  npcDropFood(n,9);npcSay(n,'panic',true);
  G.npcStartles=(G.npcStartles||0)+1;
  Assignments.tick('npcscream',1);
  Evidence.attach(n,rat);
  const fee = bookIncident('npcStartles',null,{source:n});
  n.ratIncidentUntil=G.t+n.downT;
  popText(n.x, n.y - 46, '撞倒了 ' + fee, '#ffd08a', 20);
  G.shake = Math.max(G.shake, 0.4); G.shakeT = 0.09;
  sfx.npcKick();
  if(n.rail)BAYRAIL.witness(n);else npcMakeCrowd(n.x, n.y, 200, 'bump', 0.35,NpcSafety.location(n));
}

/* =========================================================
   抢东西：老鼠叼走他手里的袋子
   ========================================================= */
function npcSteal(n){
  if (!n || n.dead) return false;
  if (n.carries && !n.dropped){
    n.carries = false; n.dropped = true;
    n.culpritT = Math.max(n.culpritT, 9);
    n.grudge = Math.min(3, n.grudge + 1);
    const type = n.carry;
    eatIngredient(type,22);

    const fee = bookIncident('npcSteals');
    G.npcSteals = (G.npcSteals || 0) + 1;
    popText(n.x, n.y - 40, '抢到了 ' + FOOD[type].name + ' ' + fee, '#ffe0a8', 18);
    addText(n.x, n.y - 56, n.name + '：哎！那是我的！', '#e8cf9a', 11);
    ring(n.x, n.y, FOOD[type].hex, 5, 34, 0.35);
    sfx.npcSteal();
    Assignments.tick('npcsteal', 1);
    npcPanic(n, 2, true);
    return true;
  }
  // 没东西可抢：只是把他吓一跳
  npcStartle(n, 0.6);
  addText(n.x, n.y - 34, n.name + '：干嘛！', '#d8c8a8', 11);
  return false;
}

/* 点到人：老鼠扑过去 */
function npcPounce(n){
  if (!n || n.dead || (n.floor || 0) !== (G.floor || 0) || G.inHole || rat.deck || rat.bayTunnel) return;
  const d = dist(rat.x, rat.y, n.x, n.y);
  if (d < 34){
    if (!lineOfSight(rat.x, rat.y, n.x, n.y)) return;
    npcSteal(n); return;
  }
  if (d > 240){
    npcSay(n, 'notice');
    note('太远了');
    return;
  }
  const a = Math.atan2(n.y - rat.y, n.x - rat.x);
  rat.dashT = CFG.dashDur * 1.15;
  rat.dashCd = Math.max(rat.dashCd, 0.4);
  rat.dashVx = Math.cos(a) * CFG.dashSpeed;
  rat.dashVy = Math.sin(a) * CFG.dashSpeed;
  rat.stamina = Math.max(0, rat.stamina - 10);
  rat.trail = rat.trail || [];
  sfx.dash();
  burst(rat.x, rat.y, 5, '#c8b79c', 70);
}

/* =========================================================
   路人动手
   ---------------------------------------------------------
   不是"追着打"，是"你敢贴上来我就打"。
   三种出手方式，按性格分：
     踩   —— 一脚跺下去，老鼠被震开
     扫   —— 拿手上的袋子/伞横扫，把人自己带得一个趔趄
     抓   —— 弯腰去抓，手伸到老鼠身上，但弯下腰这段时间很好躲
   打不中会失衡，给老鼠反打的机会。
   ========================================================= */

function npcSwat(n, d){
  if (rat.hidden>0 || rat.inv>0) return;
  const cooldown = n.persona.key === 'hothead' ? 1.5 : 2.4;
  n.grudge = Math.min(3, n.grudge + 1);
  n.culpritT = Math.max(n.culpritT, 6);

  const a = Math.atan2(rat.y - n.y, rat.x - n.x);
  n.ang = a;

  /* 命中率：老鼠在跑就很难打到，站着不动几乎必中 */
  const sp = Math.hypot(rat.vx, rat.vy);
  const moving = clamp(sp / 260, 0, 1);
  let hitK = 0.78 - moving * 0.55;
  if (n.persona.key === 'hothead') hitK += 0.12;
  if (n.kind === 'elder') hitK -= 0.15;
  if (rat.dazed > 0) hitK += 0.2;
  const hit = Math.random() < clamp(hitK, 0.1, 0.95);

  const kind = n.persona.key === 'hothead' ? 'stomp'
             : (n.kind === 'kid' ? 'grab' : (Math.random() < 0.5 ? 'sweep' : 'stomp'));

  addText(n.x, n.y - 40, kind === 'stomp' ? '跺！' : (kind === 'sweep' ? '呼——' : '伸手一抓'),
          '#ffb08a', 13);
  sfx.npcSwat(kind);

  if (hit){
    npcKickRat(n,cooldown);
  } else {
    n.kickCd=cooldown;
    // 打空：人自己失衡一下，这是老鼠的机会
    n.state = 'smug'; n.t = -0.35;   // 负数让他在那里多待一会儿
    n.vx += Math.cos(a) * 60;
    n.vy += Math.sin(a) * 60;
    popText(n.x, n.y - 46, '打空了', '#9fd8b0', 20);
    burst(n.x + Math.cos(a)*22, n.y + Math.sin(a)*22, 6, '#c8b8a0', 140);
    addText(n.x, n.y - 58, n.name + '：……', '#c8b8a8', 10);
    sfx.npcMiss();
  }
  G.shake = Math.max(G.shake, 0.35); G.shakeT = 0.08;
}

// 踢击消耗体力、击退并短暂眩晕，保留单命制下的无敌窗口。
function npcKickRat(n,cooldown=2.6){
  if (rat.hidden>0 || rat.inv>0 || Capture.active()) return;
  if (n.kickCd > 0) return;
  n.kickCd = cooldown;

  const a = Math.atan2(rat.y - n.y, rat.x - n.x);

  rat.gut = Math.max(0, rat.gut - 12);
  rat.stamina = Math.max(0, rat.stamina - 26);
  rat.dazed = 0.9;
  pushMouse(a,n.rail?22:46);
  rat.vx = Math.cos(a) * 300;
  rat.vy = Math.sin(a) * 300;

  rat.inv = Math.max(rat.inv, 0.6);
  G.shake = Math.max(G.shake, 0.6); G.shakeT = 0.12;
  addText(n.x, n.y - 42, '被推开了', '#ffb08a', 13);
  popText(n.x, n.y - 52, '一脚踹开', '#ffb08a', 22);
  burst(rat.x, rat.y, 12, '#c8b8a0', 220);
  sfx.npcHitRat();
  n.state = 'smug';
  n.t = 0;
  npcSay(n, 'smug', true);
  hud();
}

function tickRage(n,dt,background){
  if(!background && npcAvoidFire(n,dt))return;
  if(!background && npcAvoidPursuit(n,dt))return;
  const d=n.seenT?Math.hypot(n.lastX-n.x,n.lastY-n.y):Infinity;
  // 暴躁也只在自家/脚边这一段发作，跑出这个范围就骂两句收手
  if (d > 190 || n.t > 7 || G.inHole || rat.hidden>0){
    n.state = 'walk'; n.t = 0; n.pathT = 0;
    n.grudge = Math.max(0, n.grudge - 1);
    return;
  }
  let gx=n.lastX,gy=n.lastY;
  if (!npcClearPath(n,{x:gx,y:gy})){
    if (n.pathT <= 0){
      n.path = npcFindPath(n, gx, gy, n.floor || 0, 0.55);
    }
    if (n.path.length){
      const p = n.path[0];
      if (dist(n.x, n.y, p.x, p.y) < 14) n.path.shift();
      const q = n.path[0];
      if (q){ gx = q.x; gy = q.y; }
    } else {
      // 路被墙或车流隔断时不再一头撞墙/冲上车道
      n.state = 'walk'; n.t = 0; n.pathT = 0;
      n.vx *= Math.exp(-12 * dt); n.vy *= Math.exp(-12 * dt);
      return;
    }
  } else n.path = [];
  const sp = 212 * (n.persona.speedK || 1);
  const dx = gx - n.x, dy = gy - n.y, nn = Math.hypot(dx,dy)||1;
  const mv = npcMakeRoom(n, dx/nn, dy/nn, sp);
  n.vx += (mv.x*sp - n.vx) * Math.min(1, 8*dt);
  n.vy += (mv.y*sp - n.vy) * Math.min(1, 8*dt);
  if(n.seesRat && d<21)npcKickRat(n);
}

function tickSmug(n,dt){
  n.vx *= 0.86; n.vy *= 0.86;
  npcFaceRat(n, dt);
  if (n.t > 1.4){ n.state = 'walk'; n.t = 0; n.pathT = 0; n.grudge = Math.max(0, n.grudge - 1); }
}
