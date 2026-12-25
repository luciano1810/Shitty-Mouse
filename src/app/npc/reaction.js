function npcReactToRat(n,d,dt){
  if(!n.seesRat || n.evidence<1)return false;
  // 保安或记仇目击者看到玩家时，向附近巡逻队或屋主喊话指认方向。
  if(!n.airportStaff && (n.kind==='guard' || n.grudge>=1)){
    npcAlertAuthorities(n,rat.x,rat.y);
  }
  // 卡皮巴拉和金丝熊没惹事时不挨打，贴上来只会被摸。
  if((!npcAdoresHero() || n.grudge>0) && d<NPC_KINDS[n.kind]?.reach && n.kickCd<=0 && rat.inv<=0 && Math.random()<dt*3.2){
    npcSwat(n,d);return true;
  }
  if(n.reactCd<=0 && !n.noticeCd && (!n.familiar || n.grudge>0)){
    npcNotice(n);n.familiar=true;n.noticeCd=4+(n.seed%29)*.14;
    return true;
  }
  return false;
}
function npcAfterNotice(n){
  const p=n.persona;
  if((p.chase || n.grudge>=2) && n.grudge>=1){n.state='rage';npcSay(n,'rage',true);}
  else if(npcAdoresHero() && !n.grudge){
    // 卡皮巴拉和金丝熊不吓人：想摸的走过来，其余的人看两眼或照常走。
    if(npcStartPet(n))return;
    n.state=p.watch && n.fear<.55?'curious':'walk';
  }
  else if(p.watch && n.fear<.55){n.state='curious';npcSay(n,'watch');}
  else if(p.flee>.6){n.state='flee';n.fear=Math.max(n.fear,1.1);npcSay(n,'flee',true);}
  else if(p.flee>.15 && (n.grudge || n.fear>.5)){n.state='flee';n.fear=.7;}
  else n.state='walk';
  if(n.state!=='walk'){n.path=[];n.restT=0;n.interest=null;}
  n.t=0;
}

function npcWitness(o,source){
  // 看见别人受惊，先看向当事人。只有容易紧张的人会跟着退开。
  npcEndMeeting(o);
  npcLook(o,source.x,source.y,.06,.78);
  o.alarm={x:source.x,y:source.y,delay:.19+(o.seed%23)*.016,flee:o.persona.flee>.66};
  o.noticeCd=2.4;
}
function npcAlarm(n,dt){
  const a=n.alarm;
  if(!a)return;
  if(n.state!=='walk'){n.alarm=null;return;}
  a.delay-=dt;
  if(a.delay>0)return;
  n.alarm=null;
  if(a.flee){
    npcRemember(n,a.x,a.y);
    npcPanic(n,1,false);
  }else if(n.persona.watch){
    npcLook(n,a.x,a.y,.13,1.38);
    if(!n.rail)n.restT=1.05;
  }
}

function npcNotice(n){
  if (n.state === 'dead' || n.state === 'slip' || n.state === 'poopBuried' || n.state === 'poopFaint') return;
  if (n.state === 'rage' || n.state === 'flee') return;
  if (n.burning || n.launched || n.state === 'burn' || n.state === 'shelter') return;
  npcEndMeeting(n);
  n.state = 'notice';
  n.t = 0;
  // 只是驻足时保留目的地，真正逃跑才放弃原路线。
  n.fear = Math.max(n.fear, npcAdoresHero() && !n.grudge ? 0.12 : 0.35);
  npcSay(n, 'notice');
  n.noticeTime=.32+.016*(n.seed%17);
}

/* 惊慌：等级 1 只是躲，2 开始不看路，3 是崩溃 */
function npcPanic(n, level, fromRat,source){
  if (!n || n.dead || n.state==='slip' || n.state==='poopBuried' || n.state==='poopFaint') return;
  if (n.burning || n.launched) return;
  npcEndMeeting(n);
  if(source)npcRemember(n,source.x,source.y);
  else if(fromRat)npcRemember(n,rat.x,rat.y);
  const before = n.mood || 0;
  if (level >= 2 && before < 2) G.npcPanics = (G.npcPanics || 0) + 1;
  n.fear = clamp(Math.max(n.fear, 0.35 + level*0.35), 0, 1.6);
  n.mood = Math.max(before, level);

  if (fromRat){
    n.grudge = Math.min(3, n.grudge + 1);
    n.culpritT = Math.max(n.culpritT, 9);
  }

  if ((n.persona.chase || n.grudge >= 2) && n.grudge >= 1 && level >= 1){
    if (n.state !== 'rage'){
      n.state = 'rage';
      n.t = 0;
      n.bubble = null;
      npcSay(n, 'rage', true);
      addText(n.x, n.y - 30, n.name + ' 追上来了', '#ff9a7a', 12);
    }
    return;
  }
  n.state = 'flee';
  n.t = 0;
  n.path = [];
  if (level >= 2) npcSay(n, 'panic', true);
}

/* 撞倒 / 抢东西 / 拉在他脚边 —— 都是一个入口 */
function npcStartle(n, power){
  if (!n || n.dead || n.state==='slip' || n.state==='poopBuried' || n.state==='poopFaint') return;
  if (n.burning || n.launched) return;
  if (n.reactCd > 0) return;
  npcEndMeeting(n);
  npcRemember(n,rat.x,rat.y);
  Antics.relay(n);
  n.reactCd = 0.55;
  n.culpritT = Math.max(n.culpritT, 9);
  n.grudge = Math.min(3, n.grudge + 1);

  npcSay(n, 'panic', true);
  n.fear = 1.4;
  n.mood = Math.max(n.mood, 2);
  n.path = [];

  // 手里拎的东西掉出来，老鼠可以捡
  npcDropFood(n,9);

  const fee = bookIncident('npcStartles');
  // 受惊或被抢后照常避让车辆。只有被撞倒或滑倒期间才归责于玩家。
  if (!G.pursuit) n.ratIncidentUntil=G.t+9;
  G.npcStartles = (G.npcStartles || 0) + 1;
  popText(n.x, n.y - 34, '吓到了 ' + fee, '#ffd08a', 18);
  burst(n.x, n.y, 8, '#c8b8a0', 170);
  sfx.startle();
  addNoise(14,n.x,n.y,NpcSafety.location(n));
  Assignments.tick('npcscream', 1);

  if ((n.persona.chase || n.persona.key !== 'timid') && n.grudge >= 2){
    n.state = 'rage'; n.t = 0;
    npcSay(n, 'rage', true);
    return;
  }

  const a = Math.atan2(n.y - rat.y, n.x - rat.x);
  n.vx = Math.cos(a) * 210;
  n.vy = Math.sin(a) * 210;
  n.state = 'flee'; n.t = 0;
}

/* 老鼠冲刺撞到人：先倒下，再决定是跑还是打 */

function npcDiverted(n,dt){
  return npcAvoidFire(n,dt)||npcAvoidPoop(n,dt)||npcAvoidPursuit(n,dt);
}

function tickNotice(n,dt,background){
  if(!background&&npcDiverted(n,dt))return;
  // 站住看一眼，然后按性格决定
  n.vx *= Math.exp(-11*dt);n.vy *= Math.exp(-11*dt);
  if(n.t>.09 && !n.seatMix)npcFaceRat(n,dt);
  if(n.t>n.noticeTime)npcAfterNotice(n);
}

function tickCurious(n,dt,background){
  if(!background&&npcDiverted(n,dt))return;
  // 好奇：慢慢靠近，盯着看。花枝鼠只远远看，凑近了反而往后退。
  const dx=n.lastX-n.x,dy=n.lastY-n.y;
  const d=n.seenT?Math.hypot(dx,dy):Infinity;
  const shy=!npcAdoresHero(),near=shy?104:61;
  let speed=!n.seatMix && n.t>.72 && d>near && d<265 && npcPassable(n.x+dx/d*20,n.y+dy/d*20)
    ?Math.min(n.def.speed*.7,(d-near)*2):0,back=1;
  if(shy && !speed && !n.seatMix && d>0.01 && d<near-14 && npcPassable(n.x-dx/d*20,n.y-dy/d*20)){
    speed=Math.min(n.def.speed*.8,(near-d)*2.4);back=-1;
  }
  const k=1-Math.exp(-7*dt);
  const move=speed?npcMakeRoom(n,back*dx/d,back*dy/d,speed):null;
  n.vx+=((move?move.x*speed:0)-n.vx)*k;
  n.vy+=((move?move.y*speed:0)-n.vy)*k;
  if(!n.seatMix)npcFaceRat(n,dt);
  if (!n.seenT || n.t>3.2+(n.seed%11)*.12 || d<26){
    // 凑太近了才怕。卡皮巴拉和金丝熊看够了，也许就上手摸。
    if (npcAdoresHero() && !n.grudge){ if(!npcStartPet(n)){ n.state = 'walk'; n.t = 0; n.pathT = 0; } }
    else if (n.persona.flee > 0.8){ n.state = 'flee'; n.t = 0; n.fear = 1.2; npcSay(n,'panic',true); }
    else { n.state = 'walk'; n.t = 0; n.pathT = 0; }
  }
}

function tickFlee(n,dt,playerD){
  const d=playerD;

  /* 跑归跑，贴上来还是会抬手打一下 ——
     "有攻击性但不主动追"就是这种感觉：他不敢追你，
     但你敢凑上去，他会踹。 */
  if (!n.fleeGoal && n.seesRat && d < NPC_KINDS[n.kind]?.reach && n.kickCd <= 0 &&
      G.floor === 0 && !G.inHole && Math.random() < dt * 2.2){
    npcSwat(n, d);
    return;
  }

  npcFlee(n,dt);
  if (n.t > 2.2 && n.t < 2.3) npcSay(n, 'flee');
  // 慌乱 → 惊慌 → 不看路
  if (n.fear > 1.0) n.mood = 3;
  if (n.t > 3.6 && n.fear < 0.5){ n.state = 'walk'; n.t = 0; n.pathT = 0; }
}
