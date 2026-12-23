/* =========================================================
   火 / 爆炸 / 天气 / 屋檐
   ---------------------------------------------------------
   这里只写模拟层字段，姿态交给 game/rig-human.js：
     · onFire / burning / burnT / burnDur / charred / burnedOut
     · launched = { vx, vy, vz, z, spin, rot, bounces, power, fatal }
     · wet / snow / umb / umbFlipped / shiver / cover / squint / windLean
   CX 负责火势、抛飞和伤亡。行人和巡警在此同步动作和行为。
   ========================================================= */

/* 手里的吃的掉地上（被抢 / 被撞 / 着火都用这一份） */
function npcDropFood(n, spread, gift){
  if (!n || !n.carries || n.dropped) return false;
  n.carries = false;
  n.dropped = true;
  const s = spread === undefined ? 12 : spread;
  const type = n.carry || 'cheese';
  const food={
    x: n.x + rnd(-s, s), y: n.y + rnd(-s*0.7, s),
    type, floor: n.floor, born: 0, pop: 0, seed: Math.random()*TAU
  };
  if (!gift && !n.rail && !n.burning && !n.dead){
    food.owner = n;
    food.droppedAt = G.t;
    n.droppedFood = food;
    n.recoveringFood = false;
  }
  if(n.rail)BAYRAIL.dropFood(n,food);else G.foods.push(food);
  addText(n.x, n.y - 26, '东西掉了', '#ffe0a8', 12);
  if (FOOD[type]){
    ring(n.x, n.y, FOOD[type].hex, 5, 30, 0.35);
  }
  return true;
}

/* 开始烧：只做本地闩锁与表现，不碰 CX */
function npcStartBurn(n, dur, src){
  if (!n || n.dead) return false;
  const d = clamp(npcNum(dur, rnd(2.4, 4.5)), 1.2, 9);
  n.burning = 1;
  n.burnT = 0;
  n.burnDur = d;
  n.burnedOut = false;
  n.charred = false;
  n.state = 'burn';
  n.t = 0;
  n.path = [];
  n.umb = 0;
  if (n.look && n.look.hasUmb) n.umbBurned = true;   // 伞先着
  npcDropFood(n, 16);
  n.burnSayCd = 0;
  n.igniteCd = 0.2;
  n.fireCd = 0.3;
  npcSay(n, 'burn', true);
  return true;
}

/* 统一的倒地入口：deathKind 决定 rig 的姿态与颜色 */
function npcDie(n, cause, opts){
  if (!n || n.dead) return;
  opts = opts || {};
  n.dead = true;
  n.deadT = npcNum(opts.deadT, cause === 'fire' ? 9 : 8);
  n.state = 'dead';
  n.deathKind = cause || 'hit';
  n.deathAng = npcNum(opts.ang, (n.ang || 0) + rnd(-0.5, 0.5));
  n.vx = 0; n.vy = 0;
  n.bubble = null;
  n.path = [];
  n.onFire = null;
  n.burning = 0;
  n.burnT = 0;
  n.launched = null;
  if (n.role === 'police') PATROL3.disengage(n);
  if (cause === 'fire'){ n.charred = true; n.scorch = 1; }
  if (cause === 'blast'){ n.scorch = Math.max(n.scorch || 0, 0.6); }
  const txt = cause === 'fire' ? ' 烧成了焦尸'
            : cause === 'blast' ? ' 被炸飞了'
            : cause === 'poop' ? ' 被屎山熏昏死了'
            : ' 倒下了';
  addText(n.x, n.y - 34, n.name + txt, '#ffb08a', 11);
  burst(n.x, n.y, 12, cause === 'fire' ? '#3a302a' : '#c8a882', 210);
  if(cause!=='fire')sfx.npcHit();
}

/* 抛飞：CX.blast 可以调它，也可以直接往 n.launched 写同样的字段 */
function npcLaunch(n, opts){
  if (!n || n.dead) return false;
  opts = opts || {};
  n.launched = {
    vx: npcNum(opts.vx, 0),
    vy: npcNum(opts.vy, 0),
    vz: npcNum(opts.vz, rnd(4.2, 7.4)),
    z: Math.max(0.02, npcNum(opts.z, 0.02)),
    spin: npcNum(opts.spin, (Math.random() < 0.5 ? -1 : 1) * rnd(4.5, 9.5)),
    rot: npcNum(opts.rot, 0),
    t: 0,
    bounces: 0,
    power: npcNum(opts.power, 1),
    fatal: !!opts.fatal
  };
  n.state = 'launched';
  n.t = 0;
  n.path = [];
  n.slipT = 0;
  n.fear = 1.5;
  n.culpritT = Math.max(n.culpritT, 9);
  n._fatalLaunch = opts.fatal ? 1 : 0;
  npcSay(n, 'panic', true);
  return true;
}

// 保留原有燃烧反应和尖叫时机，生命周期由 CX 更新。
function npcFirePresentation(n, dt){
  if (n.onFire && !n.burning) npcStartBurn(n, n.onFire.dur, n.onFire.src);
  if (n.burning && !n.onFire){
    /* CX 把火浇灭了（或已经判死） */
    n.burning = 0;
    if (!n.dead && n.state === 'burn'){ n.state = 'flee'; n.t = 0; }
    return;
  }
  if (n.burning && !n.dead){
    n.state = 'burn';
    n.fear = Math.max(n.fear, 1.5);
    n.mood = 3;
    n.burnSayCd -= dt;
    if (n.burnSayCd <= 0){
      n.burnSayCd = rnd(1.1, 1.9);
      npcSay(n, 'burn', true);
    }
  }
}

function tickBurn(n,dt){
  /* 着火：尖叫着乱跑，每隔 0.2~0.6s 换一个方向，撞到别人会点着别人 */
  if (n.t > (n.runT || 0)){
    n.runT = n.t + rnd(0.22, 0.55);
    n.runAng = n.ang + rnd(-2.4, 2.4);
  }
  const bsp = 155 + 70 * Math.sin(n.t * 9);
  n.vx += Math.cos(n.runAng) * bsp * dt * 5;
  n.vy += Math.sin(n.runAng) * bsp * dt * 5;
  n.ang = n.runAng;
}
