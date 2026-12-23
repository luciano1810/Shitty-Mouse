/* =========================================================
   火 / 爆炸 / 天气 / 屋檐
   ---------------------------------------------------------
   这里只写模拟层字段，姿态交给 game/rig-human.js：
     · onFire / burning / burnT / burnDur / charred / burnedOut
     · launched = { vx, vy, vz, z, spin, rot, bounces, power, fatal }
     · wet / snow / umb / umbFlipped / shiver / cover / squint / windLean
   CX 负责火势、抛飞和伤亡。行人和巡警在此同步动作和行为。
   ========================================================= */

function npcNum(v, d){ return (typeof v === 'number' && isFinite(v)) ? v : d; }

function npcDamp(cur, target, rate, dt){
  return cur + (target - cur) * (1 - Math.exp(-rate * Math.max(0, dt)));
}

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
  if (typeof addText === 'function') addText(n.x, n.y - 26, '东西掉了', '#ffe0a8', 12);
  if (typeof ring === 'function' && typeof FOOD !== 'undefined' && FOOD[type]){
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
  if (n.role === 'police' && typeof PATROL3 !== 'undefined' && PATROL3.disengage) PATROL3.disengage(n);
  if (cause === 'fire'){ n.charred = true; n.scorch = 1; }
  if (cause === 'blast'){ n.scorch = Math.max(n.scorch || 0, 0.6); }
  const txt = cause === 'fire' ? ' 烧成了焦尸'
            : cause === 'blast' ? ' 被炸飞了'
            : cause === 'poop' ? ' 被屎山熏昏死了'
            : ' 倒下了';
  if (typeof addText === 'function') addText(n.x, n.y - 34, n.name + txt, '#ffb08a', 11);
  if (typeof burst === 'function'){
    burst(n.x, n.y, 12, cause === 'fire' ? '#3a302a' : '#c8a882', 210);
  }
  if (cause !== 'fire' && typeof sfx !== 'undefined' && sfx && sfx.npcHit){
    try { sfx.npcHit(); } catch (e){}
  }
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

/* 找一处屋檐：贴着墙 / 承重墙 / 物件的空地，跑过去躲雨 */
function npcShelterPoint(n){
  const cx = Math.floor(n.x / TILE), cy = Math.floor(n.y / TILE);
  let best = null, bd = 1e9;
  for (let r = 1; r <= 8; r++){
    for (let dy = -r; dy <= r; dy++){
      for (let dx = -r; dx <= r; dx++){
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = cx + dx, ty = cy + dy;
        if (tx < pathLeft || ty < pathTop || tx > COLS-3 || ty > ROWS-3) continue;
        if (isBlockedTileStatic(tx, ty)) continue;
        if (isRoadCell(tx, ty)) continue;
        const wx = tx*TILE + TILE/2, wy = ty*TILE + TILE/2;
        if (!npcPassable(wx, wy, 11)) continue;
        let wall = false;
        for (let k = 0; k < 4; k++){
          const ox = tx + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const oy = ty + (k === 2 ? 1 : k === 3 ? -1 : 0);
          const ch = tileFloorKindStatic(ox, oy);
          if (ch === '#' || ch === 'V' || ch === 'X'){ wall = true; break; }
        }
        if (!wall) continue;
        const d = dx*dx + dy*dy;
        if (d < bd){ bd = d; best = { x: wx, y: wy }; }
      }
    }
    if (best) break;
  }
  return best;
}

/* 天气反应：只改视觉通道，不改移动状态（躲雨在状态机里做） */
function npcWeather(n, dt){
  const w0 = typeof G !== 'undefined' ? G.weather : null;
  if (!G.inBuilding && !n.rail && (!w0 || (w0.type === 'clear' && !(w0.wetness > 0.001) && !(w0.windSpeed > 0.01))) &&
      n.wxType === 'clear' && !(n.wet > 0.001) && !(n.snow > 0.001) && !(n.shiver > 0.001) &&
      !(n.cover > 0.001) && !(n.squint > 0.001) && !(n.umb > 0.001) && !(n.umbFlipped > 0.001) && !(n.windLean > 0.001)){
    return 'clear';
  }
  const oldIndoorCh = !G.inBuilding && !n.floor ? tileFloorKindStatic(Math.floor(n.x/TILE), Math.floor(n.y/TILE)) : null;
  const inOldRoom = oldIndoorCh === 'c2' || oldIndoorCh === '.' || oldIndoorCh === 'w' || oldIndoorCh === 'b' || oldIndoorCh === 'h2' || oldIndoorCh === 'k2' || oldIndoorCh === 'r' || oldIndoorCh === 'b2';
  const indoors = typeof G !== 'undefined' && (G.inBuilding || n.rail || inOldRoom ||
    (!n.floor && typeof TIDE_MARINA!=='undefined' && TIDE_MARINA.inHall(n.x/TILE,n.y/TILE)));
  const w = !indoors && typeof G !== 'undefined' ? G.weather : null;
  if (indoors) n.umb = n.umbFlipped = 0;
  const type = (w && w.type) || 'clear';
  const inten = clamp(npcNum(w && w.intensity, 1), 0, 1);
  const wetness = clamp(npcNum(w && w.wetness, 0), 0, 1);
  const rain = (type === 'rain' || type === 'storm') ? Math.max(0.35, inten) : 0;
  const snowing = type === 'snow' ? Math.max(0.35, inten) : 0;
  const ashy = type === 'ash' ? Math.max(0.35, inten) : 0;
  const foggy = type === 'fog' ? Math.max(0.4, inten) : 0;
  const gale = type === 'gale' ? Math.max(0.4, inten) : 0;
  n.wxType = type;

  /* 湿透：下雨直接淋湿，晴天慢慢干；地面湿也会溅到裤脚 */
  const tWet = clamp(Math.max(rain, wetness * 0.9), 0, 1);
  n.wet = npcDamp(n.wet, tWet, tWet > n.wet ? 0.42 : 0.10, dt);
  n.snow = npcDamp(n.snow, snowing ? 0.95 : 0, snowing ? 0.30 : 0.10, dt);
  n.shiver = npcDamp(n.shiver, (snowing || (rain > 0.3 && (n.wet > 0.65 || npcNum(n.umb, 0) < 0.2))) ? 1 : 0, 1.6, dt);
  n.cover = npcDamp(n.cover, ashy, 2.0, dt);
  n.squint = npcDamp(n.squint, foggy, 2.0, dt);

  /* 伞：有伞 + 下雨才撑；风大时会被吹翻一下 */
  /* 雷暴里收伞（抱头跑），普通下雨才撑 */
  const wantUmb = !!(n.look && n.look.hasUmb) && rain > 0.2 && type !== 'storm' &&
                  n.state !== 'shelter' && !n.burning && !n.umbBurned &&
                  !n.dead && !n.launched;
  n.umb = npcDamp(n.umb, wantUmb ? 1 : 0, wantUmb ? 2.6 : 3.4, dt);
  n.umbFlipped = npcDamp(npcNum(n.umbFlipped, 0), (gale && n.umb > 0.35) ? 1 : 0, 1.4, dt);
  if (gale && n.umb > 0.5 && Math.random() < dt * 0.18){
    n.umb = Math.min(n.umb, 0.3);
  }

  const windSpeed = npcNum(w && w.windSpeed, 0);
  n.windLean = npcDamp(n.windLean, clamp(windSpeed / 10 + gale * 0.6, 0, 1), 1.2, dt);
  return type;
}

/* 重生：燃烧 / 抛飞 / 死亡痕迹全部清掉，换一条街重新走 */
let _legacyFreeSrc = null, _legacyFreeSpots = null;
function legacyRespawnSpots(){
  if (!MAP[0]?.free) return [];
  if (typeof CITY3D === 'undefined' || !CITY3D.LEGACY) return MAP[0].free;
  if (_legacyFreeSrc !== MAP[0].free){
    _legacyFreeSrc = MAP[0].free;
    const maxX = CITY3D.LEGACY.w - 3, maxY = CITY3D.LEGACY.h - 3;
    _legacyFreeSpots = MAP[0].free.filter(q =>
      q.x >= 2 && q.y >= 2 && q.x <= maxX && q.y <= maxY && !isRoadCell(q.x, q.y));
  }
  return _legacyFreeSpots.length ? _legacyFreeSpots : MAP[0].free;
}

function npcRespawn(n){
  if (!n) return;
  const inSight=(x,y)=>typeof CL3!=='undefined' && !G.inBuilding &&
    (Math.hypot(x-rat.x,y-rat.y)<12*TILE || CL3.inView(x/TILE,y/TILE));
  if(inSight(n.x,n.y)){n.deadT=.8;return;}
  if (n.ebikeTemp || n.eventTemp){
    NpcRoster.remove(G.npcs,n);
    return;
  }
  const spots=n.cityHome?[n.cityHome]:(!G.inBuilding?legacyRespawnSpots():MAP[0].free);
  let spot;
  for(let i=0;i<Math.min(60,spots.length);i++){
    const q=pick(spots);
    if(!isRoadCell(q.x,q.y) && !inSight((q.x+.5)*TILE,(q.y+.5)*TILE)){
      spot=q;break;
    }
  }
  if(!spot){n.deadT=1;return;}
  n.vx=n.vy=n.walkSpeed=n.restT=n.noticeCd=n.stalled=n.lookBoth=0;
  npcEndMeeting(n);
  n.attention=n.evidence=n.seenT=n.shoulder=n.yieldSide=n.yieldT=n.turnAhead=n.travel=0;
  n.gazeOffset=n.listening=n.unseen=0;
  n.seesRat=n.familiar=false;n.activity=null;n.interest=null;n.alarm=null;
  n.stepPhase=undefined;n.stepWeight=n.runMix=0;n.escapeT=0;n.restDuration=0;
  n.crossDir=null;
  n.backUntil=n.victimUntil=n.hopUntil=0;n.flop=n.complain=null;n.cameraman=false;
  n.dead = false;
  n.deadT = 0;
  n.deathAng = 0;
  n.deathKind = '';
  if (spot){ n.x = spot.x*TILE + TILE/2; n.y = spot.y*TILE + TILE/2; }
  n.state = 'walk'; n.t = 0; n.path = []; n.pathT = 0;
  n.seatMix = 0; n.grudge = 0; n.mopTarget = null; n.mopT = 0;
  n.watchPt = null; n.watchSource = null; n.fleeGoal = null; n.fleeWait = false; n.shyT = 0;
  n.fear = 0; n.mood = 0; n.culpritT = 0; n.reactCd = 1.2;
  n.ratIncidentUntil=0;
  n.carries = true; n.dropped = false; n.carry = pick(['cheese','milk','chili','glow','coffee','rice','fish']);
  n.droppedFood = null; n.recoveringFood = false; n.fleeStall = 0;
  n.poopHits = 0; n.poopCoat = 0; n.poopBuriedT = 0; n.poopBuriedPhase = 0;
  n.headPoopHits = 0; n.headBuried = false; n.poopFaintT = 0; n.poopWillFaint = false;
  n.poopShameUntil = 0; n.poopStruggleUntil = 0; n._buriedExtraDone = false;

  /* ---- 硬要求：新 NPC 不能带任何燃烧/抛飞残留 ---- */
  n.onFire = null;
  n.burning = 0;
  n.burnT = 0;
  n.burnDur = 0;
  n.burnedOut = false;
  n.charred = false;
  n.launched = null;
  n.scorch = 0;
  n.bounceT = 0;
  n.igniteCd = 0;
  n.burnSayCd = 0;
  n.fireCd = 0;
  n._fatalLaunch = 0;

  /* 天气通道也归零，避免上一具尸体把湿/雪/伞带过来 */
  n.wet = 0; n.snow = 0; n.umb = 0; n.umbBurned = false; n.umbFlipped = 0;
  n.shiver = 0; n.cover = 0; n.squint = 0; n.windLean = 0;
  n.shelter = null; n.shelterT = 0; n.shelterCd = rnd(2, 8);
  n.slipT = 0;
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

// 视线先于身体转动。记住的是刚才看见的位置，离开视野后不会继续跟踪。
function npcLook(n,x,y,down,time){
  n.lookAngle=Math.atan2(y-n.y,x-n.x);
  n.lookDown=down;
  n.attention=time;
}
function npcRemember(n,x,y){
  n.lastX=x;n.lastY=y;n.seenT=1.35;
  npcLook(n,x,y,clamp(65/(Math.hypot(x-n.x,y-n.y)+40),.18,.68),.52);
}
function npcHear(n,x,y,duration){
  if(n.listening>0 || n.persona.oblivious && n.attention)return;
  npcLook(n,x,y,.14,duration);
  n.listening=duration;
  // 暂停半步，朝声音转身。坐着的人只回头，过门和乘降时不截断路线。
  if(!n.rail && !n.seatMix && !n.meeting && !n.post && !(n.restT>0)){
    n.restT=duration*.86;n.restDuration=0;n.activity=null;
  }
}
function npcObserve(n,d,dt,available){
  n.seesRat=false;
  if(n.familiar && n.unseen>.95)n.familiar=false;
  const p=n.persona,alert=n.state!=='walk' || n.grudge>0;
  const range=Math.max(38,p.reactR*(alert?1.32:1)*(1-.32*n.squint));
  if(available && rat.hidden<=0 && !G.inPipe && d<range){
    const dx=rat.x-n.x,dy=rat.y-n.y;
    const gaze=n.ang+(n.gazeOffset||0);
    const facing=(dx*Math.cos(gaze)+dy*Math.sin(gaze))/(d||1);
    const rushing=Math.hypot(rat.vx,rat.vy)>230;
    const close=d<26,heard=rushing && d<Math.min(range,88) && !p.oblivious;
    const visible=close || facing>(p.oblivious?.54:alert?-.35:.04);
    if((visible || heard) && (n.rail || lineOfSight(n.x,n.y,rat.x,rat.y))){
      if(visible){
        n.seesRat=true;n.unseen=0;
        const delay=(.12+.19*d/range+.11*((n.seed%23)/23))*
          (p.oblivious?1.95:n.kind==='guard'?.64:1)*(rushing?.63:1)*(n.grudge?.67:1);
        n.evidence=close?1:Math.min(1,n.evidence+dt/delay);
        if((n.evidence>.18 || alert) && (!n.familiar || alert || rushing))npcRemember(n,rat.x,rat.y);
        return;
      }
      // 背后传来脚步，先回头确认。听见声音本身不会触发攻击。
      if(n.state==='walk' && !n.noticeCd)npcHear(n,rat.x,rat.y,.48);
    }
  }
  n.unseen=(n.unseen||0)+dt;
  n.evidence=Math.max(0,n.evidence-dt*3.2);
}
function npcReactToRat(n,d,dt){
  if(!n.seesRat || n.evidence<1)return false;
  // 保安或记仇目击者看到玩家时，向附近巡逻队或屋主喊话指认方向。
  if(!n.airportStaff && (n.kind==='guard' || n.grudge>=1)){
    npcAlertAuthorities(n,rat.x,rat.y);
  }
  // 卡皮巴拉和金丝熊没惹事时不挨打，贴上来只会被摸。
  if((!npcAdoresHero() || n.grudge>0) && d<NPC_REACH[n.kind] && n.kickCd<=0 && rat.inv<=0 && Math.random()<dt*3.2){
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
/* =========================================================
   主角种类决定路人的态度
   ---------------------------------------------------------
   花枝鼠：人人嫌，看见了就绕开，贴到脚边会退开，好奇的人也只远远看。
   卡皮巴拉、金丝熊：招人喜欢，部分路人会主动走近、蹲下摸一摸。
   惹过事（记仇、受惊、刚被拉在脚边）之后就不再凑近。
   ========================================================= */
function npcAdoresHero(){
  return rat.hero==='capybara' || rat.hero==='hamster';
}
const NPC_HERO_LINES={
  shy:     ['咦——老鼠','离我远点','绕着走绕着走','别过来啊','脏死了'],
  cute:    {capybara:['卡皮巴拉！','好可爱！','情绪好稳定','让我摸一下'],
            hamster: ['小仓鼠！','好圆啊','好可爱！','让我摸一下']},
  pet:     {capybara:['摸摸～','毛硬硬的','好淡定啊','乖乖的'],
            hamster: ['摸摸～','好软','腮帮子鼓鼓的','乖乖的']},
  petBye:  ['拜拜～','下次见','真乖'],
  petGift: ['给你吃～','分你一口'],
  petLeft: ['诶，别走呀','还没摸够呢'],
  betray:  ['我好心摸你！','怎么拉我脚上了！','白疼你了']
};
function npcSayHero(n,key,force){
  if(!force && n.bubble && n.bubble.life>.5)return;
  let pool=NPC_HERO_LINES[key];
  if(pool && !Array.isArray(pool))pool=pool[rat.hero];
  if(pool && pool.length){
    const txt=pick(pool);
    n.bubble={txt,life:2,max:2};
    if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,key==='betray'?'gross':'chat');
  }
}
// 愿意上手的程度：好奇、八卦、遛弯的人最爱摸，洁癖和冷漠的人几乎不碰。
const NPC_PET_WILL={curious:.85,gossip:.6,elder:.62,drunk:.5,athlete:.42,lazy:.36,
  timid:.3,phone:.18,hothead:.14,cold:.08,clean:.03};
const NPC_PET_MAX=2;
function npcCanPet(n){
  return npcAdoresHero() && !n.dead && !n.rail && !(n.seatMix>0) && !n.post?.office && !n.airportStaff &&
    !n.role && !n.burning && !n.onFire && !n.launched && n.deckY==null && !(n.grudge>0) && !(n.culpritT>0) &&
    n.fear<.3 && n.floor===G.floor && rat.hidden<=0 && !G.inPipe && !G.inHole && !rat.deck && !rat.bayTunnel &&
    !(rat.dashT>0) && !rat.charging && !rat.spray && !(typeof G3!=='undefined' && G3.catchState?.());
}
function npcStartPet(n){
  if(!npcCanPet(n) || n.petCd>G.t)return false;
  let will=(NPC_PET_WILL[n.persona.key]??.3)+(n.kind==='kid'?.3:n.kind==='tourist'?.15:
    n.kind==='courier'||n.kind==='guard'?-.15:0);
  if(rat.hero==='hamster')will*=1.1;
  const busy=(G.npcs||[]).filter(o=>o.state==='petgo'||o.state==='pet').length;
  if(busy>=NPC_PET_MAX || Math.random()>=will){n.petCd=G.t+18+(n.seed%9);return false;}
  npcEndMeeting(n);
  n.state='petgo';n.t=0;n.path=[];n.pathT=0;n.restT=0;n.activity=null;n.interest=null;
  n.petLow=rat.hero==='hamster'?1:0;
  npcSayHero(n,'cute',true);
  return true;
}
// 按主角朝向取迎面一侧的身体边缘，人停在伸手够得着的地方。
function npcPetReach(n){
  const b=HERO3.active.body,x=n.x-rat.x,y=n.y-rat.y,d=Math.hypot(x,y)||1;
  const k=(Math.cos(rat.ang||0)*x+Math.sin(rat.ang||0)*y)/d;
  const span=Math.max(b.snout+k*b.head,b.shoulder+k*b.neck,b.waist,b.rump-k*b.hip);
  return (clamp(.19*(n.look?.scale||1),.14,.215)+span+.1)*TILE;
}
function npcEndPet(n,why){
  if(n.state==='petgo'||n.state==='pet'){n.state='walk';n.t=0;}
  n.path=[];n.pathT=0;n.familiar=true;n.noticeCd=Math.max(n.noticeCd||0,4);
  n.petCd=G.t+(why==='betray'?120:35+(n.seed%17));
  if(why==='done'){
    G.npcPets=(G.npcPets||0)+1;
    if(n.carries && !n.dropped && Math.random()<.45){npcDropFood(n,8,true);npcSayHero(n,'petGift',true);}
    else npcSayHero(n,'petBye',true);
  }else if(why==='left')npcSayHero(n,'petLeft',true);
  else if(why==='betray'){n.grudge=Math.min(3,n.grudge+1);npcSayHero(n,'betray',true);}
}
function npcPetGo(n,d,dt){
  const fast=Math.hypot(rat.vx,rat.vy)>190 || rat.sprinting;
  if(!npcCanPet(n) || n.t>7 || d>260 || fast){npcEndPet(n,n.t>.5 && (fast||d>120)?'left':null);return;}
  const stop=npcPetReach(n),dx=rat.x-n.x,dy=rat.y-n.y,dd=Math.hypot(dx,dy)||1;
  npcLook(n,rat.x,rat.y,.42,.3);
  if(dd<=stop+2){
    n.state='pet';n.t=0;n.petT=2.6+(n.seed%13)*.12;n.petSaid=false;
    n.vx*=.3;n.vy*=.3;
    return;
  }
  let gx=rat.x,gy=rat.y;
  if(!npcClearPath(n,{x:gx,y:gy})){
    n.pathT-=dt;
    if(n.pathT<=0){n.path=npcFindPath(n,gx,gy,0,.6);}
    while(n.path.length && dist(n.x,n.y,n.path[0].x,n.path[0].y)<14)n.path.shift();
    if(!n.path.length){npcEndPet(n,null);return;}
    gx=n.path[0].x;gy=n.path[0].y;
  }else n.path=[];
  const ux=gx-n.x,uy=gy-n.y,l=Math.hypot(ux,uy)||1;
  const speed=Math.min(n.def.speed*(n.persona.speedK||1)*.85,Math.sqrt(520*Math.max(0,dd-stop)));
  const u=npcMakeRoom(n,ux/l,uy/l,speed);
  const k=1-Math.exp(-8*dt);
  n.vx+=(u.x*speed-n.vx)*k;n.vy+=(u.y*speed-n.vy)*k;
}
function npcPetting(n,d,dt){
  const stop=npcPetReach(n);
  if(!npcCanPet(n) || d>stop+24){npcEndPet(n,'left');return;}
  n.vx*=Math.exp(-14*dt);n.vy*=Math.exp(-14*dt);
  const da=Math.atan2(rat.y-n.y,rat.x-n.x)-n.ang;
  n.ang+=Math.atan2(Math.sin(da),Math.cos(da))*(1-Math.exp(-8*dt));
  npcLook(n,rat.x,rat.y,.6,.3);
  if(!n.petSaid && n.t>.45){n.petSaid=true;npcSayHero(n,'pet',true);}
  rat.pettedAt=G.t;
  rat.stamina=Math.min(CFG.staminaMax,rat.stamina+dt*9);
  if(n.t>n.petT)npcEndPet(n,'done');
}
// 花枝鼠贴到脚边：没被吓到的人先退开半步，再接着走自己的路。
function npcShyOfRat(n,d,dt){
  if(npcAdoresHero() || n.rail || n.seatMix>0 || n.post?.office || n.airportStaff || n.role ||
     n.persona.oblivious || n.floor!==G.floor || rat.hidden>0 || G.inPipe || G.inHole)return false;
  const keep=n.persona.key==='cold'?32:n.persona.key==='hothead'?38:56;
  if(!(n.shyT>0)){
    if(!n.seesRat || d>keep)return false;
    npcEndMeeting(n);
    n.shyT=.55+.25*((n.seed%7)/7);n.restT=0;n.activity=null;
    if(!n.shyCd || n.shyCd<G.t){npcSayHero(n,'shy');n.shyCd=G.t+5;}
  }
  n.shyT-=dt;
  const ax=n.x-rat.x,ay=n.y-rat.y,l=Math.hypot(ax,ay)||1;
  const speed=n.def.speed*(n.persona.speedK||1)*1.3;
  let ux=ax/l,uy=ay/l;
  if(!npcPassable(n.x+ux*20,n.y+uy*20)){
    // 背后是墙就侧身让开。
    const s=n.seed%2?1:-1;
    if(npcPassable(n.x-uy*s*20,n.y+ux*s*20)){const t=ux;ux=-uy*s;uy=t*s;}
    else if(npcPassable(n.x+uy*s*20,n.y-ux*s*20)){const t=ux;ux=uy*s;uy=-t*s;}
    else{n.shyT=0;return false;}
  }
  const u=npcMakeRoom(n,ux,uy,speed);
  const k=1-Math.exp(-10*dt);
  n.vx+=(u.x*speed-n.vx)*k;n.vy+=(u.y*speed-n.vy)*k;
  npcLook(n,rat.x,rat.y,.45,.3);
  return true;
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
function npcTickEmotion(n,dt){
  n.t += dt;
  if (n.pathT > 0) n.pathT = Math.max(0, n.pathT - dt);
  n.attention=Math.max(0,n.attention-dt);
  n.listening=Math.max(0,(n.listening||0)-dt);
  if(n.attention || n.gazeOffset){
    const da=n.lookAngle-n.ang;
    const target=n.attention?clamp(Math.atan2(Math.sin(da),Math.cos(da)),-1.1,1.1):0;
    n.gazeOffset=(n.gazeOffset||0)+(target-(n.gazeOffset||0))*(1-Math.exp(-dt*10));
    if(Math.abs(n.gazeOffset)<.001)n.gazeOffset=0;
  }
  n.seenT=Math.max(0,n.seenT-dt);
  n.socialCd=Math.max(0,n.socialCd-dt);
  n.yieldT=Math.max(0,n.yieldT-dt);
  n.shoulder*=Math.exp(-5*dt);
  n.turnAhead*=Math.exp(-8*dt);
  n.noticeCd=Math.max(0,(n.noticeCd||0)-dt);
  n.reactCd = Math.max(0, n.reactCd - dt);
  n.kickCd = Math.max(0, n.kickCd - dt);
  n.culpritT = Math.max(0, n.culpritT - dt);
  n.stolen = Math.max(0, n.stolen - dt);
  n.flash = Math.max(0, n.flash - dt*3);
  n.bounceT = Math.max(0, n.bounceT - dt);
  n.shelterCd = Math.max(0, n.shelterCd - dt);
  n.stun = Math.max(0, (n.stun || 0) - dt);
  if (n.state !== 'burn') n.fear = Math.max(0, n.fear - dt*(n.state === 'flee' ? 0.30 : 0.42));
  n.mood = n.fear > 1.05 ? 3 : (n.fear > 0.62 ? 2 : (n.fear > 0.28 ? 1 : 0));
  if (n.poopCoat > 0 && n.state !== 'poopBuried' && n.state !== 'poopFaint' && n.state !== 'slip' && n.state !== 'downed'){
    const washRate = (n.wet > 0.35 || n.wxType === 'rain' || n.wxType === 'storm') ? 0.28 : 0.062;
    n.poopCoat = Math.max(0, n.poopCoat - washRate * dt);
    if (n.poopCoat <= 0.01){ n.poopCoat = 0; n.poopHits = 0; n.poopShameUntil = 0; }
  }
  tickNpcBubble(n,dt);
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
  addNoise(14, n.x, n.y, n.rail);
  questTick('npcscream', 1);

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
function ratHitNPCs(){
  if (rat.dashT <= 0 || G.inHole || G.inPipe || rat.hidden > 0 || rat.deck || rat.bayTunnel) return;
  if (rat.smashCool > 0) return;
  for (const n of G.npcs || []){
    if (n.dead || n.rail || (n.floor || 0) !== (G.floor || 0)) continue;
    if (n.state === 'slip' || n.state === 'downed' || n.state === 'poopBuried' || n.state === 'poopFaint' || n.launched || n.burning) continue;
    if (dist(n.x, n.y, rat.x, rat.y) > 23) continue;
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
  questTick('npcscream',1);
  Evidence.attach(n,rat);
  const fee = bookIncident('npcStartles',null,{source:n});
  n.ratIncidentUntil=G.t+(G.pursuit?n.downT:9);
  popText(n.x, n.y - 46, '撞倒了 ' + fee, '#ffd08a', 20);
  G.shake = Math.max(G.shake, 0.4); G.shakeT = 0.09;
  sfx.npcKick();
  if(n.rail)BAYRAIL.witness(n);else npcMakeCrowd(n.x, n.y, 200, 'bump', 0.35);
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
    if (!G.pursuit) n.ratIncidentUntil=G.t+9;
    G.npcSteals = (G.npcSteals || 0) + 1;
    popText(n.x, n.y - 40, '抢到了 ' + FOOD[type].name + ' ' + fee, '#ffe0a8', 18);
    addText(n.x, n.y - 56, n.name + '：哎！那是我的！', '#e8cf9a', 11);
    ring(n.x, n.y, FOOD[type].hex, 5, 34, 0.35);
    sfx.npcSteal();
    questTick('npcsteal', 1);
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
  if (!n || n.dead || (n.floor || 0) !== (G.floor || 0) || G.inHole || G.inPipe || rat.deck || rat.bayTunnel) return;
  const d = dist(rat.x, rat.y, n.x, n.y);
  if (d < 34){
    if (typeof lineOfSight === 'function' && !lineOfSight(rat.x, rat.y, n.x, n.y)) return;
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
const NPC_REACH = { shopper: 30, walker: 34, staff: 28, elder: 30, kid: 26,
                    courier: 32, jogger: 33, commuter: 32, chef: 30,
                    guard: 34, tourist: 30, drunk: 28 };

function npcSwat(n, d){
  if (rat.hidden>0 || rat.inv>0 || G.inPipe) return;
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

/* =========================================================
   踩屎滑倒（人也滑）
   ========================================================= */
function npcSlide(n,dt,stepPX,stepPY,background=false){
  const damping=Math.pow(.03,dt);
  n.slipVx*=damping;n.slipVy*=damping;
  n.x+=n.slipVx*dt;n.y+=n.slipVy*dt;
  if(n.deckY==null){
    resolveTile(n,11,stepPX,stepPY);
    if(!background)Mischief.slideHuman(n,stepPX,stepPY);
  }
  n.x=clamp(n.x,minWorldX()+12,W-TILE-12);
  n.y=clamp(n.y,minWorldY()+12,H-TILE-12);
  if(n.flop?.suit&&!n.flop.shoe&&G.t-n.flop.time>=.76)
    n.flop.shoe={x:n.x,y:n.y,ang:n.ang};
}
function npcSlipCheck(n, dt, piles=G.poops){
  if (dt<=0) return;
  const p = stepOnPoop(n, piles);
  if (!p) return;
  p.smear = clamp((p.smear||0) + 0.24, 0, 1);

  const a = Math.hypot(n.vx,n.vy) > 30 ? Math.atan2(n.vy, n.vx) : n.ang;
  n.vx = n.vy = 0;  // 滑行期间只积算滑动速度，避免叠加原来的跑速
  Antics.humanSlip(n,p);
  n.state = 'slip'; n.t = 0;
  n.slipT = POO[p.type]?.sticky ? 2.55 : 1.9;
  n.slipVx = Math.cos(a) * (260 + (p.runny||0)*140);
  n.slipVy = Math.sin(a) * (260 + (p.runny||0)*140);
  Comedy.slip(n,p);
  n.culpritT = Math.max(n.culpritT, 10);
  n.grudge = Math.min(3, n.grudge + 1);
  n.fear = 0.6;
  npcSay(n, 'slip', true);
  if(n.flop?.cup||n.cameraman||p.moppedBy===n){
    const txt=n.flop?.cup?'咖啡没洒！':n.cameraman?'别发群里！':'这块我刚拖过！';
    n.bubble={txt,life:1.8,max:1.8};
  }
  n.cameraman=false;

  Evidence.attach(n,p);
  Mischief.beginSlide(n,p);
  const fee = bookIncident('npcSlips',null,{source:p});
  if(!G.pursuit || p.fromRat)n.ratIncidentUntil=G.t+(G.pursuit?n.slipT:10);
  G.npcSlips = (G.npcSlips || 0) + 1;
  popText(n.x, n.y - 40, '人滑倒 ' + fee, '#ffd08a', 24);
  ring(p.x, p.y, POO[p.type].light, 8, 88, 0.45);
  burst(n.x, n.y, 10, POO[p.type].light, 200);
  sfx.npcSlip();
  G.shake = Math.max(G.shake, 0.55); G.shakeT = 0.11;

  if(!n.flop?.cup||n.carry!=='coffee')npcDropFood(n,24);
  if(n.rail)BAYRAIL.witness(n);else npcMakeCrowd(n.x,n.y,230,'slip',.5);
  questTick('npcslip', 1);
}

/* =========================================================
   围观 / 拍视频
   ========================================================= */
function npcMakeCrowd(x, y, radius, cause, chance){
  if (!G.npcs) return;
  chance = chance === undefined ? 0.75 : chance;
  let n = 0;
  for (const p of G.npcs){
    if (p.floor!==G.floor||p.rail||p.airportStaff||p.seatMix||p.state==='mop'||p.dead || p.state==='downed' || p.state==='slip' || p.state==='poopBuried' || p.state==='poopFaint' || p.state==='rage' || p.state==='cross') continue;
    if(p.state==='flee' && (p.persona.flee>.6 || p.fear>1.2))continue;
    if (p.burning || p.launched || p.charred) continue;
    if (p.state === 'watch') continue;
    if (dist(p.x, p.y, x, y) > radius) continue;
    if(!lineOfSight(p.x,p.y,x,y))continue;
    // 冷漠的人懒得凑热闹
    if (p.persona.key === 'cold' && Math.random() < 0.7) continue;
    // 清洁工 / 洁癖不围观拍视频：如果是踩屎滑倒，直接过去拖地
    if (p.persona.mop){
      if (cause === 'slip' && !p.post?.office){
        const tgt = nearestPoopTo(x, y, 130, p.floor);
        if (tgt){
          npcEndMeeting(p);
          p.state = 'mop'; p.mopTarget = tgt; p.t = 0; p.path = [];
          p.bubble = { txt: pick(['我来清理！','别围观了，让一让！']), life: 1.8, max: 1.8 };
        }
      }
      continue;
    }
    if (Math.random() > chance) continue;
    npcEndMeeting(p);
    p.state = 'watch';
    p.t = 0;
    p.watchT = rnd(4.5, 8.5);
    const isGuard = p.kind === 'guard';
    const isBuried = cause === 'buried';
    const isAccident = cause === 'slip' || cause === 'bump' || cause === 'hit';
    const isHelper = !isGuard && isAccident &&
      (p.persona.key === 'elder' || p.persona.key === 'timid' ||
       (n > 0 && p.persona.key !== 'gossip' && p.persona.key !== 'cold' && p.persona.key !== 'hothead' && (p.seed % 3 === 0)));
    const angle=Math.atan2(p.y-y,p.x-x)+rnd(-.26,.26);
    const radius2=isBuried?rnd(128,168):isHelper?rnd(40,62):rnd(57,98);
    const pt={x:x+Math.cos(angle)*radius2,y:y+Math.sin(angle)*radius2};
    p.watchPt=npcPassable(pt.x,pt.y)?pt:{x:p.x,y:p.y};
    p.watchSource={x,y,cause,film:!isGuard && !isHelper && n===0,helper:isHelper};
    p.backed=p.cameraman=false;p.photoT=.52;
    p.path = [];
    p.watchLook = Math.atan2(y - p.y, x - p.x);
    if (isGuard){
      p.evidence = Math.max(p.evidence || 0, 0.5);
      p.bubble = { txt: pick(['都散开，注意安全！','保持秩序，别挤！','怎么回事？都让开！']), life: 2.1, max: 2.1 };
    } else if (isBuried){
      p.stinkUntil = Math.max(p.stinkUntil || 0, G.t + 3.5);
      p.bubble = { txt: pick(['天哪太惨了，快拍下来！','离远点拍，好臭啊！','这辈子没见过这么惨的！']), life: 2.3, max: 2.3 };
    } else if (isHelper){
      p.bubble = { txt: pick(['你没事吧？快起来！','哎呀摔得重不重？','小心点，我扶你一下！']), life: 2.2, max: 2.2 };
    } else {
      npcSay(p, 'watch');
    }
    n++;
  }
  if (n >= 2){
    Comedy.emit('crowd',{x,y,count:n});
    const nowWatching=npcCrowdCount(x,y,240);
    G.crowdPeak = Math.max(G.crowdPeak || 0, nowWatching);
    addText(x, y - 58, n + ' 个人围过来了', '#c8d8ff', 12);
    if (nowWatching >= 3) questTick('crowd', 1);
  }
}

function npcCrowdCount(x, y, r){
  let n = 0;
  for (const p of G.npcs || []){
    if (p.dead) continue;
    if (p.state === 'watch' && dist(p.x,p.y,x,y)<=r) n++;
  }
  return n;
}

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
  if (n.role === 'police' && typeof PATROL3 !== 'undefined' && PATROL3.disengage) PATROL3.disengage(n);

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
    questTick('npcroad', 1);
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

/* 暴躁的人一脚踹到老鼠 */
/* 打到了：真的掉血
   ---------------------------------------------------------
   以前被踹一脚只是掉料、掉体力、被推开 —— 玩家感觉不到"危险"，
   于是可以在人堆里随便钻。现在会扣一颗心。

   为了避免"刚复活就被踩死"的死循环，加了两层保护：
     · rat.inv（无敌帧）内不再受伤
     · G.lives <= 1 时只打晕、不致死（必须留一条命给别的东西）
   --------------------------------------------------------- */
function npcKickRat(n,cooldown=2.6){
  if (rat.hidden>0 || rat.inv>0 || G.inPipe || G3.catchState()) return;
  if (n.kickCd > 0) return;
  n.kickCd = cooldown;

  const a = Math.atan2(rat.y - n.y, rat.x - n.x);

  rat.gut = Math.max(0, rat.gut - 12);
  rat.stamina = Math.max(0, rat.stamina - 26);
  rat.dazed = 0.9;
  pushMouse(a,n.rail?22:46);
  rat.vx = Math.cos(a) * 300;
  rat.vy = Math.sin(a) * 300;

  // 真正掉血
  const hurt = rat.inv <= 0 && G.lives > 1 && !G.over;
  if (hurt){
    G.lives--;
    G.combo = 0; G.comboT = 0;
    rat.inv = 1.5;
    G.flash = Math.max(G.flash, 0.16);
    G.hitStop = Math.max(G.hitStop, 0.04);
    G.shake = Math.max(G.shake, 0.9); G.shakeT = 0.14;
  } else {
    rat.inv = Math.max(rat.inv, 0.6);
    G.shake = Math.max(G.shake, 0.6); G.shakeT = 0.12;
  }

  addText(n.x, n.y - 42,
    hurt ? '被踹中了  −1 ❤' : '被推开了',
    hurt ? '#ff8a6a' : '#ffb08a', 13);
  popText(n.x, n.y - 52, hurt ? '被踹了一脚 −1' : '一脚踹开',
    hurt ? '#ff7a5a' : '#ffb08a', 22);
  burst(rat.x, rat.y, 12, hurt ? '#e08a70' : '#c8b8a0', 220);
  sfx.npcHitRat();
  n.state = 'smug';
  n.t = 0;
  npcSay(n, 'smug', true);
  hud();
  if (G.lives <= 0) gameOver('npc');
}

/* =========================================================
   每帧
   ========================================================= */

let _npcPathBudget = 2;
function npcFindPath(n, gx, gy, floor, retryDelay = 0.6){
  if (_npcPathBudget > 0){
    _npcPathBudget--;
    n.pathT = retryDelay;
    return findPath(n.x,n.y,gx,gy,floor,true,NpcSafety.avoidCells(n,floor))||[];
  }
  n.pathT = 0.14;
  return n.path || [];
}
let _npcDestBudget = 4, _npcShelterBudget = 3;
// 同帧只允许一个专属任务接管移动。反应中的角色仍交给原有的通用行为。
function npcAssignment(n,dt,background){
  if(!NpcRoster.mobile(n)){
    if(n._wsTask)TideWorldSystems.releaseTask(n);
    return false;
  }
  if(n.ebikeCleaner || n.returnBike && n.state==='walk' && !(n.fear>.25) && !n.alarm){
    return DeliveryCrew.move(n,dt,background);
  }
  if(n.eventNpc && EventNPCs.move(n,dt,background))return true;
  return TideWorldSystems.moveNpc(n,dt,background);
}

function updateNPCs(dt,background=false){
  if (!G.npcs) return;
  _npcPathBudget = 2;
  _npcDestBudget = 4;
  _npcShelterBudget = 3;
  if(G.inBuilding && typeof OFFICE3!=='undefined')OFFICE3.sync(dt);
  if(G.inBuilding && typeof DAILY3!=='undefined')DAILY3.syncRoom();
  npcIndexPeople();
  if(!background)TIDE_STAFF.assign();
  G.npcSpreadT = (G.npcSpreadT || 0) - dt;
  const spreadNow = G.npcSpreadT <= 0;
  if (spreadNow) G.npcSpreadT = 0.22;

  const baseDt = dt;
  G._npcTick = ((G._npcTick || 0) + 1) & 1023;

  for (const n of G.npcs){
    dt=pedestrianStep(n,baseDt,G._npcTick,CL3.inView);
    if(dt===null)continue;
    if(background && (n.dead || n.launched || n.burning || !['walk','cross'].includes(n.state)))continue;
    /* ---- 死：躺一会儿，从人行道另一头再来 ---- */
    if (n.dead){
      if (DeliveryRide.bike(n)) DeliveryTraffic.onRiderDisturbed(n);
      if(n.deathKind==='engine')continue;
      /* 焦尸/炸尸躺得久一点；deadT 到了就重生，重生会清空燃烧痕迹 */
      if (n.burning) n.burning = 0;
      if (n.onFire) n.onFire = null;
      // 行人最多等待 9 秒，重生点仍须避开玩家视野。
      if (n.deadT > 9) n.deadT = 9;
      n.deadT -= dt;
      if (n.deadT <= 0) npcRespawn(n);
      continue;
    }

    /* ---- 天气通道：湿衣 / 积雪 / 伞 / 缩脖 / 捂口鼻 / 眯眼 ---- */
    npcWeather(n, dt);

    // CX 统一计算抛飞，空中不推进步行或专属路线。
    if(n.launched){
      if(DeliveryRide.bike(n))DeliveryTraffic.onRiderDisturbed(n);
      n.state='launched';
      tickNpcBubble(n,dt);
      continue;
    }

    /* CX 落地后会把 state 设成 'downed'；如果它只清了 launched，
       这里补一个倒地，避免一直停在 'launched' 不爬起来。 */
    if (n.state === 'launched' && !n.launched){
      if (n._fatalLaunch){
        n._fatalLaunch = 0;
        npcDie(n, 'blast', { deadT: 8 });
        continue;
      }
      n.state = 'downed';
      n.downT = Math.max(n.downT || 0, 1.1);
      n.t = 0;
    }

    if(!background)npcFirePresentation(n,dt);
    if (n.dead) continue;

    n.bob += dt * (2 + Math.hypot(n.vx,n.vy)*0.045);
    let stepPX = n.x, stepPY = n.y;
    npcTickEmotion(n,dt);
    if(DeliveryRide.bike(n)){
      if(n.burning || n.onFire || n.state!=='walk'){
        DeliveryTraffic.onRiderDisturbed(n);
        stepPX = n.x; stepPY = n.y;
      }else{
        tickNpcBubble(n,dt);
        continue;
      }
    }
    if(npcAssignment(n,dt,background)){
      if(!background)npcSlipCheck(n,dt);
      continue;
    }
    if(n.post?.type==='sit' || n.tripT1?.seat || (n.seatMix>0 && !n.rail && !Passengers.riding(n) && !n.eventNpc)){
      if(npcSeatBroken(n)){
        npcLoseSeat(n,background);
      }else if(n.seatMix>0 && !n.rail && !Passengers.riding(n) && !n.eventNpc &&
               n.post?.type!=='sit' && !n.tripT1?.seat &&
               !(typeof Pranks!=='undefined' && Pranks.chairNpc?.()===n)){
        n.seatMix=Math.max(0,n.seatMix-6*dt);
      }
    }
    const postGoneKind=npcPostBroken(n);
    if(postGoneKind)npcLosePost(n,postGoneKind,background);
    if(n.tripT1&&n.state==='walk'&&!n.burning&&!n.onFire&&!n.launched&&!n.stun&&
       TIDE_PASSENGERS.move(n,dt,background))continue;
    if(n.airportStaff && NpcRoster.mobile(n)){
      TIDE_STAFF.move(n,dt,background);
      continue;
    }
    if(n.state!=='walk'){
      if(n.meeting)npcEndMeeting(n);
      n.activity=null;
      n.alarm=null;
      if(n.post){n.post.returning=true;n.post.retry=0;}
    }
    const playerD=background || G.floor!==n.floor || G.inHole?Infinity:
      Math.hypot(n.x-rat.x,n.y-rat.y);
    n.avoidingPoop=false;
    n.avoidingHazard=false;
    npcObserve(n,playerD,dt,playerD<260 && !n.burning && n.state!=='downed' && n.state!=='slip');

    /* ---- 状态机 ---- */
    if(!background&&Antics.step(n,dt)){npcSlipCheck(n,dt);continue;}
    switch (n.state){

      case 'walk': {
        // 避开明火、着火的同伴、即将爆炸的事故车，优先于一切日常行为（包括拖地）。
        if(!background && npcAvoidFire(n,dt))break;
        // 洁癖：附近有屎就去拖（清理者不躲屎）
        if (!background && n.persona.mop && n.t > 1.2 && !n.post?.office){
          const tgt = nearestPoopTo(n.x, n.y, 220, n.floor);
          if (tgt){ n.state = 'mop'; n.mopTarget = tgt; n.t = 0; n.path = []; break; }
        }
        // 所有非清理 NPC 看到附近的屎立刻主动远离，优先于慢速发呆/撸鼠/回岗。
        if(!background && npcAvoidPoop(n,dt))break;
        if(!background && npcAvoidPursuit(n,dt))break;
        if(!background && typeof TideStory!=='undefined' && TideStory.guideNpc && TideStory.guideNpc(n,dt))break;
        if(!background && npcReactToRat(n,playerD,dt))break;
        npcAlarm(n,dt);
        if(n.state!=='walk')break;
        if(!background && npcShyOfRat(n,playerD,dt))break;
        // 已经认得这只卡皮巴拉/金丝熊的人，靠近时也可能临时起意上手。
        if(!background && n.seesRat && n.familiar && playerD<150 && npcAdoresHero() &&
           !(n.petCd>G.t) && Math.random()<dt*.6 && npcStartPet(n))break;
        if(!background && n.pet)npcPetDog(n,playerD,dt);
        if(n.post?.office){npcAtPost(n,dt);break;}
        if(typeof DAILY3!=='undefined')DAILY3.assign(n);
        if(n.shiftExit){npcAtPost(n,dt,n.shiftExit);break;}
        if(!background && npcRecoverFood(n,dt))break;
        if(spreadNow && !n.meeting && !n.socialCd)npcTryMeeting(n);
        if(n.meeting && npcTalk(n,dt))break;
        if(background){if(n.post)npcAtPost(n,dt);else npcStroll(n,dt);break;}
        if(spreadNow && !n.post && !(n.restT>0))npcNoticeCat(n);
        // 路过玩家附近时偶尔随口念叨一句日常台词（配合气泡与语音，由全局冷却防吵闹）
        if(playerD<250 && !n.bubble && !n.meeting && !(n.fear>0.1)){
          if(n._chatAt==null)n._chatAt=G.t+rnd(2.5,11);
          if(G.t>=n._chatAt){
            n._chatAt=G.t+rnd(11,22);
            npcSay(n,'chat');
          }
        }
        /* 雷暴 / 暴雨没伞：抱头跑向屋檐躲雨 */
        if ((n.wxType === 'storm' || (n.wet > 0.55 && !(n.look && n.look.hasUmb))) &&
            n.shelterCd <= 0 && _npcShelterBudget > 0){
          _npcShelterBudget--;
          const sh = npcShelterPoint(n);
          if (sh){
            n.shelter = sh; n.state = 'shelter'; n.t = 0;
            n.shelterT = rnd(5, 11);
            n.path = [];
            npcSay(n, 'flee', true);
            break;
          }
          n.shelterCd = rnd(3, 7);
        }
        if(n.post)npcAtPost(n,dt);
        else npcStroll(n,dt);
        break;
      }

      case 'notice': {
        if(!background && npcAvoidFire(n,dt))break;
        if(!background && npcAvoidPoop(n,dt))break;
        if(!background && npcAvoidPursuit(n,dt))break;
        // 站住看一眼，然后按性格决定
        n.vx *= Math.exp(-11*dt);n.vy *= Math.exp(-11*dt);
        if(n.t>.09 && !n.seatMix)npcFaceRat(n,dt);
        if(n.t>n.noticeTime)npcAfterNotice(n);
        break;
      }

      case 'curious': {
        if(!background && npcAvoidFire(n,dt))break;
        if(!background && npcAvoidPoop(n,dt))break;
        if(!background && npcAvoidPursuit(n,dt))break;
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
        break;
      }

      case 'cross': {
        if(!background && !n.crossDir?.committed && (npcAvoidFire(n,dt) || npcAvoidPursuit(n,dt))){
          n.state='walk';n.t=0;n.crossDir=null;n.lookBoth=0;break;
        }
        npcCross(n,dt);
        break;
      }

      case 'petgo':if(!background && npcAvoidFire(n,dt))break;npcPetGo(n,playerD,dt);break;
      case 'pet':if(!background && npcAvoidFire(n,dt))break;npcPetting(n,playerD,dt);break;

      case 'flee': {
        const d=playerD;

        /* 跑归跑，贴上来还是会抬手打一下 ——
           "有攻击性但不主动追"就是这种感觉：他不敢追你，
           但你敢凑上去，他会踹。 */
        if (!n.fleeGoal && n.seesRat && d < NPC_REACH[n.kind] && n.kickCd <= 0 &&
            G.floor === 0 && !G.inHole && Math.random() < dt * 2.2){
          npcSwat(n, d);
          break;
        }

        npcFlee(n,dt);
        if (n.t > 2.2 && n.t < 2.3) npcSay(n, 'flee');
        // 慌乱 → 惊慌 → 不看路
        if (n.fear > 1.0) n.mood = 3;
        if (n.t > 3.6 && n.fear < 0.5){ n.state = 'walk'; n.t = 0; n.pathT = 0; }
        break;
      }

      case 'rage': {
        if(!background && npcAvoidFire(n,dt))break;
        if(!background && npcAvoidPursuit(n,dt))break;
        const d=n.seenT?Math.hypot(n.lastX-n.x,n.lastY-n.y):Infinity;
        // 暴躁也只在自家/脚边这一段发作，跑出这个范围就骂两句收手
        if (d > 190 || n.t > 7 || G.inHole || rat.hidden>0){
          n.state = 'walk'; n.t = 0; n.pathT = 0;
          n.grudge = Math.max(0, n.grudge - 1);
          break;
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
            break;
          }
        } else n.path = [];
        const sp = 212 * (n.persona.speedK || 1);
        const dx = gx - n.x, dy = gy - n.y, nn = Math.hypot(dx,dy)||1;
        const mv = npcMakeRoom(n, dx/nn, dy/nn, sp);
        n.vx += (mv.x*sp - n.vx) * Math.min(1, 8*dt);
        n.vy += (mv.y*sp - n.vy) * Math.min(1, 8*dt);
        if(n.seesRat && d<21)npcKickRat(n);
        break;
      }

      case 'burn': {
        /* 着火：尖叫着乱跑，每隔 0.2~0.6s 换一个方向，撞到别人会点着别人 */
        if (n.t > (n.runT || 0)){
          n.runT = n.t + rnd(0.22, 0.55);
          n.runAng = n.ang + rnd(-2.4, 2.4);
        }
        const bsp = 155 + 70 * Math.sin(n.t * 9);
        n.vx += Math.cos(n.runAng) * bsp * dt * 5;
        n.vy += Math.sin(n.runAng) * bsp * dt * 5;
        n.ang = n.runAng;
        break;
      }

      case 'shelter': {
        if(!background && npcAvoidFire(n,dt))break;
        /* 跑到屋檐下抱头蹲着；雨停 / 打雷结束就出来 */
        const pt2 = n.shelter;
        const stillWet = n.wxType === 'storm' || (n.wxType === 'rain' && n.wet > 0.35);
        if (!pt2 || !stillWet || n.t > n.shelterT){
          n.state = 'walk'; n.t = 0; n.shelter = null; n.path = [];
          n.shelterCd = rnd(4, 9);
          if (!stillWet && !n.bubble){
            n.restT = 0.65;
            if (Math.random() < 0.38){
              n.bubble = { txt: pick(['终于停雨了，抖抖水。','雨小了，赶紧走吧。']), life: 1.9, max: 1.9 };
            }
          }
          break;
        }
        if (dist(n.x, n.y, pt2.x, pt2.y) > 18){
          if (!n.path.length && n.pathT <= 0){
            n.path = npcFindPath(n, pt2.x, pt2.y, n.floor || 0, 0.9);
            if (!n.path.length){ n.state = 'walk'; n.t = 0; n.shelter = null; n.shelterCd = rnd(5, 10); break; }
          }
          npcFollowPath(n, dt, n.def.speed * 1.45 * (n.persona.speedK || 1));
        } else {
          const damp = Math.exp(-14 * dt);
          n.vx *= damp; n.vy *= damp;
          n.bob += dt * 8;              // 在屋檐下发抖
          // 同在屋檐下躲雨的路人互相吐槽天气
          if ((G._shelterChatAt || 0) <= G.t && dist(n.x, n.y, rat.x, rat.y) < 360){
            for (const o of G.npcs){
              if (o === n || o.dead || o.state !== 'shelter' || o.floor !== n.floor) continue;
              if (dist(n.x, n.y, o.x, o.y) > 95) continue;
              G._shelterChatAt = G.t + 10;
              n.bubble = { txt: pick(['这雨下得太大了，先挤挤！','没带伞真是失策……','等雨小点再走吧。']), life: 2.4, max: 2.4 };
              o.bubble = { txt: pick(['是啊，浑身都淋透了！','来来，往里站一点。','还好这儿有屋檐。']), life: 2.4, max: 2.4 };
              npcLook(n, o.x, o.y, 0.05, 1.5);
              npcLook(o, n.x, n.y, 0.05, 1.5);
              break;
            }
          }
        }
        break;
      }

      case 'downed': {
        /* 被炸飞落地：致命抛飞直接判死，轻的趴一下再爬起来 */
        if (n._fatalLaunch){
          n._fatalLaunch = 0;
          npcDie(n, 'blast', { deadT: 8 });
          break;
        }
        n.vx *= 0.80; n.vy *= 0.80;
        n.downT = Math.max(0, (n.downT || 0) - dt);
        if (n.downT <= 0){
          n.state = n.fear > 0.9 ? 'flee' : 'walk';
          n.t = 0; n.path = []; n.pathT = 0;
          n.fear = Math.max(n.fear, 0.8);
          n.deathKind = '';               // 爬起来了，不再是“炸死”状态
          npcSay(n, 'panic');
        }
        break;
      }

      case 'smug': {
        n.vx *= 0.86; n.vy *= 0.86;
        npcFaceRat(n, dt);
        if (n.t > 1.4){ n.state = 'walk'; n.t = 0; n.pathT = 0; n.grudge = Math.max(0, n.grudge - 1); }
        break;
      }

      case 'slip': {
        npcSlide(n,dt,stepPX,stepPY,background);
        if (n.t > n.slipT){
          n.fear = 1.0;
          n.state = 'flee'; n.t = 0;
          n.grudge = Math.min(3, n.grudge + 1);
          npcSay(n, 'panic');
          Antics.hop(n);
          if (n.persona.chase){ n.state = 'rage'; n.t = 0; }
        }
        break;
      }

      case 'poopBuried': {
        n.vx *= Math.exp(-14 * dt); n.vy *= Math.exp(-14 * dt);
        n.poopBuriedT = (n.poopBuriedT || 0) + dt;
        n.stinkUntil = Math.max(n.stinkUntil || 0, G.t + 2.5);
        // 阶段一中段：疯狂甩手，甩出褐色飞溅粒子
        if (!n._buriedFlingDone && n.poopBuriedT >= 0.85){
          n._buriedFlingDone = true;
          burst(n.x, n.y, 9, n.poopTint || '#7a4d1e', 135);
        }
        // 头被屎埋住：挣扎喘气后大概率直接熏晕过去！
        if (n.poopWillFaint && n.poopBuriedT >= 1.55){
          n.state = 'poopFaint'; n.t = 0; n.poopFaintT = 0; n.poopFaintDur = 7.5;
          G.npcFaints = (G.npcFaints || 0) + 1;
          const fee = bookIncident('npcSlips', null, { source: n });
          popText(n.x, n.y - 52, '熏晕过去了！ ' + fee, '#d8f07a', 26);
          n.bubble = { txt: pick(['喘…喘不过气……晕了……','好臭……眼前发黑……','唔……']), life: 2.2, max: 2.2 };
          burst(n.x, n.y, 10, '#a6df66', 95);
          if (typeof Comedy !== 'undefined' && Comedy.emit) Comedy.emit('faint', { x: n.x, y: n.y, actor: n });
          for (const o of G.npcs || []){
            if (o !== n && !o.dead && o.state === 'watch' && dist(o.x, o.y, n.x, n.y) < 240){
              o.bubble = { txt: pick(['天哪他晕过去了！快叫救护车！','还有气吗？！被屎埋晕了！快叫救护车！']), life: 2.4, max: 2.4 };
              break;
            }
          }
          if (!G.inBuilding && G.floor === 0 && typeof CL3 !== 'undefined' && CL3.callAmbulance){
            CL3.callAmbulance(n.x / TILE, n.y / TILE, n);
          }
          break;
        }
        // 阶段二：艰难跪坐抹脸 + 干呕 / 性格差异化反应
        if (n.poopBuriedPhase < 1 && n.poopBuriedT >= 1.4){
          n.poopBuriedPhase = 1;
          const key = n.persona?.key;
          const txt = (key === 'clean' || n.persona?.mop) ? '呕——我要疯了！！洗不干净了！！'
                    : (key === 'hothead' || n.persona?.chase) ? '我要把你做成鼠干！！'
                    : key === 'gossip' ? '别拍了！！删掉！！求你们别发网上！！'
                    : pick(['呕……这辈子没这么丢人过！','全都是屎……救命啊！','呕——谁有纸巾！！']);
          n.bubble = { txt, life: 2.2, max: 2.2 };
          if (typeof TideSpeech !== 'undefined') TideSpeech.npc(n, txt, 'gross');
          burst(n.x, n.y, 7, '#8ec85a', 85);
        }
        if (!n._buriedGagDone && n.poopBuriedT >= 2.25){
          n._buriedGagDone = true;
          if (n.persona?.key === 'hothead' || n.persona?.chase){
            G.shake = Math.max(G.shake || 0, 0.35);
            burst(n.x, n.y, 8, '#c8a882', 120);
          } else {
            burst(n.x, n.y, 6, '#96cf62', 75);
          }
        }
        // 阶段三：社死爬起逃亡（暴躁型则满身屎进入狂暴追杀）
        if (n.poopBuriedT >= 3.5){
          n.poopShameUntil = G.t + 15;
          n.poopCoat = 1;
          n.poopHits = 0;
          n.t = 0; n.path = []; n.pathT = 0;
          if ((n.persona?.chase || n.persona?.key === 'hothead')){
            n.state = 'rage'; n.lastX = rat.x; n.lastY = rat.y; n.seenT = 4;
            n.bubble = { txt: '你完蛋了！！站住！！', life: 2.2, max: 2.2 };
          } else {
            n.state = 'flee'; n.fear = 1.6; n.mood = 3;
            n.bubble = { txt: pick(['我要回家洗澡！！','别看我别拍我！！','救命啊好臭！！']), life: 2.4, max: 2.4 };
          }
          if (typeof TideSpeech !== 'undefined' && n.bubble) TideSpeech.npc(n, n.bubble.txt, 'panic');
        }
        break;
      }

      case 'poopFaint': {
        n.vx *= Math.exp(-16 * dt); n.vy *= Math.exp(-16 * dt);
        n.poopFaintT = (n.poopFaintT || 0) + dt;
        n.stinkUntil = Math.max(n.stinkUntil || 0, G.t + 2.5);
        if (n.poopFaintT >= (n.poopFaintDur || 7.5)){
          n.state = 'flee'; n.t = 0; n.fear = 1.4; n.mood = 3;
          n.poopShameUntil = G.t + 15; n.poopHits = 0; n.headPoopHits = 0;
          n.headBuried = false; n.poopWillFaint = false;
          n.path = []; n.pathT = 0;
          n.bubble = { txt: pick(['咳咳……我刚才昏过去了？！','天哪我怎么躺屎里了……','好晕……我要回家！']), life: 2.5, max: 2.5 };
          if (typeof TideSpeech !== 'undefined') TideSpeech.npc(n, n.bubble.txt, 'panic');
        }
        break;
      }

      case 'mop': {
        if(!background && npcAvoidFire(n,dt)){ n.mopT = 0; break; }
        // 洁癖：走过去，把这一坨擦掉
        const tgt = n.mopTarget;
        if (!tgt || tgt.expired || G.poops.indexOf(tgt) < 0 || (!G.inBuilding && isRoadPoint(tgt.x, tgt.y)) || n.t > 12){
          n.mopTarget = null; n.mopT = 0; n.state = 'walk'; n.t = 0; n.path = []; break;
        }
        // 在污迹边缘停下伸手清扫，避免为了擦大摊污迹而走进中心。
        if (dist(n.x, n.y, tgt.x, tgt.y) > Math.max(26, humanSlipRadius(tgt)+6)){
          if (!n.path.length && n.pathT <= 0){
            n.path = npcFindPath(n, tgt.x, tgt.y, n.floor || 0, 0.9);
            if (!n.path.length){
              n.mopTarget = null; n.mopT = 0; n.state = 'walk'; n.t = 0; break;
            }
          }
          npcFollowPath(n, dt, 92);
        } else {
          n.vx = n.vy = 0;
          n.mopT += dt;
          if (n.mopT > 1.5){
            const i = G.poops.indexOf(tgt);
            if (i >= 0){G.poops.splice(i, 1);Antics.mopped(n,tgt);}
            n.mopT = 0; n.mopTarget = null;
            G.npcMops = (G.npcMops || 0) + 1;
            addText(tgt.x, tgt.y - 22, n.name + ' 擦掉了', '#a8c0d8', 11);
            burst(tgt.x, tgt.y, 6, '#9fc0e0', 90);
            sfx.mop();
            n.state = 'walk'; n.t = 0;
          }
        }
        break;
      }

      case 'watch': {
        if(!background && npcAvoidFire(n,dt))break;
        if(!background && npcAvoidPoop(n,dt))break;
        if(!background && npcAvoidPursuit(n,dt))break;
        // 围观：站定，掏手机拍
        const pt = n.watchPt;
        if(n.backUntil>G.t){
          const a=n.watchLook??n.ang;
          n.vx=-Math.cos(a)*54;n.vy=-Math.sin(a)*54;
          if(!npcPassable(n.x+n.vx*dt,n.y+n.vy*dt)||!G.inBuilding&&isRoadPoint(n.x+n.vx*dt,n.y+n.vy*dt)){
            n.vx=n.vy=0;n.backUntil=0;
          }
          break;
        }
        if (pt && dist(n.x, n.y, pt.x, pt.y) > 26){
          if (!n.path.length || n.pathT <= 0){
            n.path = npcFindPath(n, pt.x, pt.y, 0, 0.9);
          }
          npcFollowPath(n, dt, 78);
        } else {
          n.vx *= 0.8; n.vy *= 0.8;
          if(n.watchSource)n.watchLook=Math.atan2(n.watchSource.y-n.y,n.watchSource.x-n.x);
        }
        n.photoT -= dt;
        if(n.photoT<=0 && (!pt || dist(n.x,n.y,pt.x,pt.y)<=26)){
          n.photoT = rnd(1.1, 2.2);
          if (n.kind === 'guard'){
            if (!n.bubble || n.bubble.life <= 0.3){
              n.bubble = { txt: pick(['别靠太近！','大家往后退一步！']), life: 1.8, max: 1.8 };
            }
          } else if (n.watchSource?.helper){
            if (!n.bubble || n.bubble.life <= 0.3){
              n.bubble = { txt: pick(['慢点起，别扭着腰！','没事吧，坐一会吗？']), life: 1.9, max: 1.9 };
            }
          } else {
            n.flash = 1;
            npcSay(n, 'photo');Antics.snap(n);
          }
        }
        if (n.t > n.watchT && !n.pressActor){
          n.state = 'walk'; n.t = 0; n.pathT = 0; n.watchPt = n.watchSource = null;n.cameraman=false;
        }
        break;
      }
    }

    /* ---- 惊慌传染 ---- */
    if (!background && spreadNow && n.fear > 0.75 && n.persona.spread > 0.5){
      for (const o of G.npcs){
        if (o===n || o.dead || o.floor!==n.floor || o.state!=='walk' || o.alarm || o.fear>.3 || o.noticeCd>0)continue;
        if (dist(o.x, o.y, n.x, n.y) > 105 * n.persona.spread) continue;
        if (Math.random() > 0.32) continue;
        if(lineOfSight(n.x,n.y,o.x,o.y))npcWitness(o,n);
      }
    }

    /* ---- 平时不上马路，但过马路 / 慌张 / 被打滑的车撞飞时不管 ----
       注意：这里以前用 nearestFreeSpot，而它可能返回路面本身，
       于是人被"顶"在原地不动，看起来就是一道空气墙。 */
    const onRoadNow = isRoadPoint(n.x, n.y);
    const allowRoad = (n.state === 'cross' || n.fear >= 1.0 ||
                       (n.state === 'flee' && n.fear >= 0.5) ||
                       n.state === 'slip' || n.state === 'rage' ||
                       n.state === 'burn' || n.state === 'shelter' ||
                       n.culpritT > 0);
    if(onRoadNow && !allowRoad){
      const safe=npcNearestSidewalk(n);
      if(safe){
        const dx=safe.x-n.x,dy=safe.y-n.y,k=n.def.speed/(Math.hypot(dx,dy)||1);
        n.vx=dx*k;n.vy=dy*k;
      }
      n.path=[];n.pathT=0;
    }

    if(n.seatMix>0 && n.state!=='walk' && n.state!=='notice' && n.state!=='curious'){
      if(n.state==='downed' || n.state==='slip' || n.state==='poopBuried' || n.state==='poopFaint')n.seatMix=0;
      else{n.seatMix=Math.max(0,n.seatMix-2.5*dt);n.vx=n.vy=0;}
    }
    // 行走、过街、追击、躲雨、清理和着火奔跑已经自行控制速度，避免再额外阻尼刹车。
    if(n.state!=='walk' && n.state!=='cross' && n.state!=='flee' && n.state!=='curious' && n.state!=='petgo' &&
       n.state!=='rage' && n.state!=='mop' && n.state!=='shelter' && n.state!=='burn'){
      n.vx*=Math.pow(.02,dt);n.vy*=Math.pow(.02,dt);
    }
    const sp2=Math.hypot(n.vx,n.vy);
    const panicK=n.fear>1?2.3:n.fear>.4?1.6:1;
    const pace=n.def.speed*(n.persona.speedK||1);
    let maxSp=n.state==='cross'?Math.max(59,pace*1.13):pace*panicK*(n.state==='walk'?Math.max(1,n.routine?.speed||1):1);
    if(n.avoidingPoop)maxSp=Math.max(maxSp,165);
    if(n.avoidingHazard)maxSp=Math.max(maxSp,180);
    if(n.fleeGoal)maxSp=Math.max(maxSp,((typeof CFG!=='undefined'&&CFG.runSpeed)||510)*1.06);
    if(sp2>maxSp){n.vx*=maxSp/sp2;n.vy*=maxSp/sp2;}
    if(!allowRoad && !onRoadNow && isRoadPoint(n.x+n.vx*dt,n.y+n.vy*dt)){
      n.vx=n.vy=0;n.path=[];n.pathT=0;
    }
    n.x+=n.vx*dt;n.y+=n.vy*dt;
    resolveTile(n, 11, n.x-n.vx*dt, n.y-n.vy*dt);
    n.x = clamp(n.x, minWorldX()+12, W-TILE-12);
    n.y = clamp(n.y, minWorldY()+12, H-TILE-12);
    const mx=n.x-stepPX,my=n.y-stepPY;
    n.walkSpeed=dt>0?Math.hypot(mx,my)/dt:0;
    humanStride(n,n.state==='slip'||n.state==='downed'?0:Math.hypot(mx,my)/TILE,dt);
    if(n.state!=='cross')n.lookBoth=0;
    if(n.state==='walk' && n.path.length && !n.meeting && !(n.restT>0) && !n.yieldT){
      n.stalled=n.walkSpeed<5?(n.stalled||0)+dt:0;
      if(n.stalled>.72){n.path=[];n.pathT=0;n.restT=.28;}
    }
    let facing=n.ang;
    if(n.state==='cross' && n.crossDir && !n.crossDir.committed)facing=Math.atan2(n.crossDir.ty-n.y,n.crossDir.tx-n.x);
    else if(n.state==='watch' && n.watchLook!=null && (n.walkSpeed<10||n.backUntil>G.t))facing=n.watchLook;
    else if(n.state==='walk' && n.post && !n.post.points && !n.meeting && n.walkSpeed<5)
      facing=n.post.type==='sit'?n.post.ang:n.attention?n.lookAngle:n.post.ang;
    else if(n.state==='walk' && (n.meeting || n.restT>0 && n.attention))facing=n.lookAngle;
    else if(n.state==='mop' && n.mopTarget && n.walkSpeed<10)facing=Math.atan2(n.mopTarget.y-n.y,n.mopTarget.x-n.x);
    else if(n.walkSpeed>8 && !['slip','notice','curious'].includes(n.state))facing=Math.atan2(my,mx);
    n.ang+=Math.atan2(Math.sin(facing-n.ang),Math.cos(facing-n.ang))*(1-Math.exp(-dt*9));
    if(background)continue;

    /* ---- 音频埋点：路人脚步（同一实体 >=0.18s，远处不发声） ---- */
    const nsp = Math.hypot(n.vx, n.vy);
    const nmoved = Math.hypot(n.x - stepPX, n.y - stepPY);
    if (n.footfall && nmoved > 0.25 && nsp > 26 &&
        n.state !== 'slip' && n.state !== 'watch' &&
        dist(n.x, n.y, rat.x, rat.y) < 720){
      auEmit('footstep', {
        x:n.x, y:n.y,
        surface:surfaceAt(n.x, n.y, 0),
        speed:nsp
      });
    }

    /* ---- 被车撞 ---- */
    npcVsCars(n);

    /* 3D 版每人每帧只判定一次，躲雨和清扫也从这里走。 */
    if (n.state !== 'poopBuried' && n.state !== 'poopFaint') npcSlipCheck(n, dt);
  }

  if(background)return;
  /* 靠近时自动抢：老鼠跑过手边，顺手就叼走了 */
  if (!G.inHole && !G.inPipe && rat.hidden <= 0 && !rat.deck && !rat.bayTunnel && (rat.dashT > 0 || Math.hypot(rat.vx, rat.vy) > 120)){
    for (const n of G.npcs){
      if (n.dead || n.rail || n.stolen > 0 || (n.floor || 0) !== (G.floor || 0)) continue;
      if (!n.carries) continue;
      if (!(dist(n.x, n.y, rat.x, rat.y) <= 19)) continue;
      if (typeof lineOfSight === 'function' && !lineOfSight(rat.x, rat.y, n.x, n.y)) continue;
      n.stolen = 6;
      npcSteal(n);
      break;
    }
  }
}


/* =========================================================
   过马路用的几个小工具
   ========================================================= */

/* 离他最近的一块非路面地砖中心（人行道 / 车道之间的安全区） */
function npcNearestSidewalk(n){
  const cx = Math.floor(n.x/TILE), cy = Math.floor(n.y/TILE);
  let best=null,dist2=Infinity;
  for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
    const x=(cx+dx+.5)*TILE,y=(cy+dy+.5)*TILE;
    const d=(x-n.x)**2+(y-n.y)**2;
    if(d<dist2 && npcPassable(x,y)){best={x,y};dist2=d;}
  }
  return best;
}

/* 日常出行只在附近可达的地面选择目的地。先走完这一程，再按身份
   决定停留多久；遇到家具、围栏时不从弯道的内侧抄近路。 */
const npcNeighbours=new Map();
const npcBySeed=new Map();
const _npcBucketPool = [];
const _stinkyNpcs = [];
let _npcIndexTick = -1, _npcIndexLen = -1;
function npcIndexPeople(){
  const tick = (G._npcTick || 0);
  const fullRebuild = (_npcIndexTick < 0) || ((tick & 1) === 0) || (G.npcs.length !== _npcIndexLen);
  _npcIndexTick = tick;
  _npcIndexLen = G.npcs.length;
  if (fullRebuild){
    for (const b of npcNeighbours.values()){ b.length = 0; _npcBucketPool.push(b); }
    npcNeighbours.clear();
    npcBySeed.clear();
  }
  NpcSafety.begin();
  _stinkyNpcs.length = 0;
  const rx = rat.x, ry = rat.y, maxD2 = (135 * TILE) * (135 * TILE), nowT = G.t;
  for (let i = 0; i < G.npcs.length; i++){
    const n = G.npcs[i];
    if(n.dead || n.launched)continue;
    if (n.burning || n.onFire) NpcSafety.burning.push(n);
    if ((n.poopCoat || 0) >= 0.7 && (n.poopShameUntil || 0) > nowT) _stinkyNpcs.push(n);
    if (!fullRebuild) continue;
    const dx = n.x - rx, dy = n.y - ry;
    if (dx * dx + dy * dy > maxD2) continue;
    npcBySeed.set(n.seed,n);
    const key=Math.floor(n.x/80)+Math.floor(n.y/80)*4096;
    let bucket=npcNeighbours.get(key);
    if(!bucket){
      bucket=_npcBucketPool.length?_npcBucketPool.pop():[];
      npcNeighbours.set(key,bucket);
    }
    bucket.push(n);
  }
}
// 只在能站下两个人的步行区停步。不占车道，也不把赶路、避险或高通缉戒严中的人拉进交谈。
function npcAvailable(n){
  return n.state==='walk' && !n.meeting && !n.socialCd && !n.alarm && !n.burning &&
    !n.seatMix && !n.shiftExit && !n.post?.office && !n.post?.points && n.post?.type!=='parent' &&
    !n.fear && !n.attention && !n.persona.oblivious && n.def.speed<=104 &&
    !(G.pursuit && G.pursuit.level>=4) &&
    n.wxType!=='storm' && !isRoadPoint(n.x,n.y);
}
function npcPartner(n){
  if(n.rail)return BAYRAIL.actors().people.find(o=>o.seed===n.meeting.partner);
  return npcBySeed.get(n.meeting.partner);
}
function npcEndMeeting(n){
  const m=n.meeting;
  if(!m)return;
  const other=npcPartner(n);
  n.meeting=null;n.activity=null;n.attention=0;
  if(other?.meeting?.partner===n.seed){
    other.meeting=null;other.activity=null;other.attention=0;
  }
}
const NPC_TALK_PAIRS={
  normal:[
    ['听说这条街最近老鼠挺多。','真的假的？我可得看紧袋子。'],
    ['今天忙坏了吧？','可不是，刚喘口气。'],
    ['前面那家店的东西还行。','改天我也去逛逛。'],
    ['这阵子路上车开得真快。','过马路可得多看两眼。'],
    ['中午打算吃点啥？','还没想好，随便垫一口吧。'],
    ['刚看见个圆滚滚的身影跑过去。','哈哈，我也好像瞥见了。']
  ],
  rain:[
    ['这雨下得没完没了。','是啊，鞋都快湿透了。'],
    ['带伞了没？','带了，风太大差点吹翻。']
  ],
  night:[
    ['这么晚才下班啊？','嗯，加班加到现在。'],
    ['晚上街上凉快多了。','就是灯暗的地方得小心脚下。']
  ]
};
function npcPickTalkPair(n){
  const wx=n.wxType;
  const isNight=typeof G!=='undefined' && (G.night || (typeof G.timeOfDay==='number' && (G.timeOfDay<6 || G.timeOfDay>19)));
  const pool=(wx==='rain'||wx==='storm')?NPC_TALK_PAIRS.rain:isNight?NPC_TALK_PAIRS.night:NPC_TALK_PAIRS.normal;
  return pool[(n.seed + Math.floor((G.t||0)*0.1)) % pool.length];
}
function npcBeginMeeting(n,o,dur){
  const pair=npcPickTalkPair(n);
  n.meeting={partner:o.seed,t:0,dur,first:true,pair,spoke:false,allowReply:false};
  o.meeting={partner:n.seed,t:0,dur,first:false,pair,spoke:false,allowReply:false};
  n.socialCd=o.socialCd=dur+12+(n.seed%9);
}
function npcTryMeeting(n){
  if(!npcAvailable(n))return;
  const cell=Math.floor(n.x/80)+Math.floor(n.y/80)*4096;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const near=npcNeighbours.get(cell+i+j*4096);
    if(!near)continue;
    for(const o of near){
      if(o===n || o.floor!==n.floor || !npcAvailable(o))continue;
      const dx=o.x-n.x,dy=o.y-n.y,d=Math.hypot(dx,dy);
      if(d<48 || d>78 || dx*Math.cos(n.ang)+dy*Math.sin(n.ang)<d*.27)continue;
      const familiar=n.kind===o.kind || n.persona.watch || o.persona.watch ||
        n.kind==='staff' || o.kind==='staff' || n.persona.key==='gossip' || o.persona.key==='gossip';
      if(!familiar && ((n.seed^o.seed)&3))continue;
      if(!npcClearPath(n,o) || !lineOfSight(n.x,n.y,o.x,o.y))continue;
      const dur=familiar?3.55+((n.seed+o.seed)%13)*.12:1.75;
      npcBeginMeeting(n,o,dur);
      return;
    }
  }
}
function npcTalk(n,dt){
  const m=n.meeting,o=npcPartner(n);
  if(!o || o.meeting?.partner!==n.seed || o.state!=='walk' || o.dead || o.launched ||
      n.seesRat || o.seesRat || n.fear || o.fear || n.wxType==='storm' || m.t>=m.dur ||
      Math.hypot(o.x-n.x,o.y-n.y)>92 ||
      (n.rail?!n.canChat || !o.canChat || !BAYRAIL.sameSpace(n,o):!lineOfSight(n.x,n.y,o.x,o.y))){
    npcEndMeeting(n);return false;
  }
  m.t+=dt;
  n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
  npcLook(n,o.x,o.y,clamp((n.look.scale-o.look.scale)*.94,-.32,.38),.35);
  const turn=m.t/m.dur;
  const speaker=turn<.52?m.first:!m.first;
  n.activity=speaker?(m.first?'greet':'explain'):'listen';
  n.activityPhase=turn<.52?turn/.52:(turn-.52)/.48;
  // 玩家附近时偶尔冒出简短的一问一答对话气泡（全局 9 秒冷却防刷屏）
  if(m.pair && !m.spoke && n.floor===G.floor && dist(n.x,n.y,rat.x,rat.y)<340){
    if(m.first && turn>.08 && (G._npcTalkBubbleAt||0)<=G.t){
      m.spoke=true;
      G._npcTalkBubbleAt=G.t+9;
      m.allowReply=true;
      if(o.meeting)o.meeting.allowReply=true;
      n.bubble={txt:m.pair[0],life:2.2,max:2.2};
      if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,m.pair[0],'chat');
    }else if(!m.first && m.allowReply && turn>.55){
      m.spoke=true;
      n.bubble={txt:m.pair[1],life:2.2,max:2.2};
      if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,m.pair[1],'chat');
    }
  }
  return true;
}

// 选一段能跑通的退路，避开墙角、明火和车道。视线丢失以后沿已经选定的方向撤离。
function npcFlee(n,dt){
  if(n.fleeWait){
    n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);
    if(typeof npcFaceRat==='function')npcFaceRat(n,dt);
    return;
  }
  n.escapeT=(n.escapeT||0)-dt;
  n.fleeStall=n.walkSpeed<12?(n.fleeStall||0)+dt:0;
  if(n.t<=dt || n.escapeT<=0 || n.fleeStall>.25 || !Number.isFinite(n.escapeAngle)){
    const away=n.fleeGoal
      ?Math.atan2(n.fleeGoal.y-n.y,n.fleeGoal.x-n.x)
      :(n.seenT?Math.atan2(n.y-n.lastY,n.x-n.lastX):n.ang);
    const onRoad=isRoadPoint(n.x,n.y);
    const stalled=n.fleeStall>.25;
    const prefSide=(n.seed&1)?1:-1;
    n.escapeT=.24+(n.seed%13)*.01;
    if(stalled)n.fleeStall=0;
    let best=-Infinity;
    n.escapeFree=0;
    const fires=(typeof G!=='undefined' && G.fires && G.fires.length)?G.fires:null;
    for(const a of [0,.52,-.52,1.05,-1.05,1.57,-1.57,2.2,-2.2,Math.PI]){
      const angle=away+a,dx=Math.cos(angle),dy=Math.sin(angle);
      let room=0,firePen=0;
      for(let t=12;t<=144;t+=12){
        const x=n.x+dx*t,y=n.y+dy*t;
        if((onRoad||n.fleeGoal)?isBlockedAt(x,y,11):!npcPassable(x,y))break;
        if(fires && !firePen){
          for(const f of fires){
            if(f.sceneryOnly || f.floor!==n.floor || (typeof TideFire!=='undefined' && !TideFire.local(f)))continue;
            if(Math.hypot(x-f.x,y-f.y)<npcNum(f.r,18)+76){firePen=170;break;}
          }
        }
        room=t;
      }
      if(!room)continue;
      let score=room+34*Math.cos(a)+13*Math.cos(angle-n.ang)-firePen;
      if(stalled)score+=44*Math.abs(Math.sin(a))+(Math.sign(a)===prefSide?14:0);
      if(score>best){best=score;n.escapeAngle=angle;n.escapeFree=room;}
    }
  }
  const ratWalk=(typeof CFG!=='undefined'&&CFG.ratSpeed)?CFG.ratSpeed:380;
  const ratSprint=(typeof CFG!=='undefined'&&CFG.runSpeed)?CFG.runSpeed:510;
  const dRatNow=typeof rat!=='undefined'?Math.hypot(n.x-rat.x,n.y-rat.y):0;
  const playerGear=(typeof rat!=='undefined'&&rat.sprinting)?ratSprint:ratWalk;
  // 贴近(<=5格)时仅比玩家当前挡位快约 6%；拉开到 5~11 格时自然降速让玩家稳稳跟住，绝不甩丢！
  const guidedSpeed=dRatNow<=5*TILE?playerGear*1.06:dRatNow<=9*TILE?ratWalk*0.86:ratWalk*0.62;
  const baseFlee=n.fleeGoal?guidedSpeed:n.def.speed*(n.persona.speedK||1)*1.95;
  // 所有方向都被挡住时可能还没有逃跑角度。先减速，下一次探路再起步。
  const freeCap=n.escapeFree>0 && Number.isFinite(n.escapeAngle)
    ? Math.sqrt(n.fleeGoal ? 3200*Math.max(n.escapeFree,16) : 700*Math.max(n.escapeFree,14))
    : 0;
  const speed=Math.min(baseFlee,freeCap);
  const u=speed?npcMakeRoom(n,Math.cos(n.escapeAngle),Math.sin(n.escapeAngle),speed):null;
  const k=1-Math.exp(-dt*10);
  n.vx+=((u?u.x*speed:0)-n.vx)*k;n.vy+=((u?u.y*speed:0)-n.vy)*k;
}
function npcPassable(x,y,r=11,self=null){
  if(typeof newBayRoads!=='undefined'){
    if(!G.inBuilding&&newBayRoads.ramp(x/TILE,y/TILE,.4))return false;
    if(G.inBuilding?.id==='xinwancheng'&&!newBayRoads.customers(G.inBuilding.level,x/TILE,y/TILE))return false;
  }
  if(isRoadPoint(x,y))return false;
  if(!G.inBuilding && typeof CITY3D!=='undefined' && CITY3D.stationApproachAt(x/TILE,y/TILE))return false;
  return contactWorld.ready?
    !contactWorld.blocked(x,y,r,0,1.42,self):!isBlockedAt(x,y,r);
}
function npcClearPath(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,count=Math.ceil(Math.hypot(dx,dy)/10);
  for(let i=1;i<=count;i++)if(!npcPassable(a.x+dx*i/count,a.y+dy*i/count))return false;
  return true;
}
// 街面来源也有 city 标记。按实际楼栋、楼层和货品辨认逛店目标，街面
// 只索引可购物的柜台。一次行程仅查看附近街块，不遍历全城的配电柜等设施。
const npcRetailStops=(()=>{
  const bins=new Map(),shopKinds=new Set(['shelf','freezer','counter2','counter','island','coffee']);
  let first,last,count=-1;
  function index(span){
    if(count===SOURCES.length&&first===SOURCES[0]&&last===SOURCES.at(-1))return;
    bins.clear();
    first=SOURCES[0];last=SOURCES.at(-1);count=SOURCES.length;
    for(const src of SOURCES){
      if(src.buildingId!=null)continue;
      if(src.city ? src.owner?.type!=='foodStall' : !shopKinds.has(src.obj?.kind))continue;
      const key=Math.floor(src.x/span)+4096*Math.floor(src.y/span);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(src);
    }
  }
  return (n,radius,marketOnly=false)=>{
    let best=null,minD2=(radius*TILE)**2;
    const room=G.inBuilding;
    function consider(src){
      if(src.floor!==n.floor||src.stock<=0||src===n.lastStop||src.obj?.broken||src.owner?.broken||
        src.owner?.destroyed||marketOnly&&!src.owner?.marketStock)return;
      if(room&&(src.buildingId!==room.id||src.level!==room.level))return;
      const d2=(n.x-src.x)**2+(n.y-src.y)**2;
      if(d2>=minD2||d2<66**2)return;
      minD2=d2;best=src;
    }
    if(room){
      // 室内的模拟 floor 固定为 0，level 才是当前建筑的楼层。
      for(const src of CITYGAME.current()?.citySources||[])consider(src);
    }else{
      const span=12*TILE;
      index(span);
      const x=Math.floor(n.x/span),y=Math.floor(n.y/span),r=Math.ceil(radius/12);
      for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
        const list=bins.get(i+j*4096);
        if(list)for(const src of list)consider(src);
      }
    }
    return best&&{x:best.x,y:best.y,id:best,source:true,ref:best.obj||best.owner,action:n.routine?.action||'browse'};
  };
})();
function npcInterest(n,radius){
  // 逛店、看路牌和赶车都有目的地；隔一程再选，避免在两件物品之间来回走。
  n.trip=(n.trip||0)+1;
  if(n.routine){
    if(!G.inBuilding&&['market','stock','prep'].includes(n.routine.id)&&n.trip%3){
      const counter=npcRetailStops(n,radius,true);
      if(counter)return counter;
    }
    const goal=DAILY3.goal(n,radius);
    if(goal)return goal;
    if(G.inBuilding || n.routine.outside.length)return null;
  }
  if((n.seed+n.trip)%3===0)return null;
  if(n.kind==='tourist'||n.kind==='commuter'||n.kind==='courier'){
    return CityFixtures.landmark(n,radius*TILE);
  }
  if(!['staff','shopper','chef'].includes(n.kind))return null;
  return npcRetailStops(n,radius);
}
function npcDestination(n){
  const x=Math.floor(n.x/TILE),y=Math.floor(n.y/TILE);
  const quick=n.routine?n.routine.speed>1:n.kind==='courier' || n.kind==='jogger' || n.kind==='commuter';
  const radius=quick?12:n.kind==='kid'?7:9;
  const goal=npcInterest(n,radius);
  n.interest=null;n.activity=null;
  const home=n.cityHome;
  const start=tileFloorKindStatic(x,y),shop=start==='c2';
  const facingX=Math.cos(n.ang),facingY=Math.sin(n.ang);
  const queue=[{x,y,d:0}],seen=new Set([x+y*4096]);
  let best=null,score=-Infinity;
  for(let i=0;i<queue.length && i<200;i++){
    const from=queue[i];
    if(from.d>=radius)continue;
    for(const [dx,dy] of DIRV){
      const a=from.x+dx,b=from.y+dy,key=a+b*4096;
      if(seen.has(key))continue;
      seen.add(key);
      const ch=tileFloorKindStatic(a,b);
      if(BLOCK.has(ch) || ch==='pit' || ch==='w2' || isRoadCell(a,b) ||
          (contactWorld.ready && contactWorld.aiBlocked(a,b,0)))continue;
      const q={x:a,y:b,d:from.d+1,from};
      queue.push(q);
      const forward=(a-x)*facingX+(b-y)*facingY;
      const excess=home?Math.max(0,Math.hypot(a-home.x,b-home.y)-(quick?14:9)):0;
      const preference=shop?(ch==='c2'?5:-5):ch==='y'?(quick?2.4:1):ch==='z' && !quick?2:0;
      let value=Math.hypot(a-x,b-y)*.82+forward*(quick?.92:.59)-.34*q.d-2.4*excess-1.3*Math.max(0,4-q.d)+preference+Math.random()*3;
      if(goal){
        const px=(a+.5)*TILE,py=(b+.5)*TILE;
        const gap=Math.hypot(px-goal.x,py-goal.y);
        if(n.routine)value-=Math.min(32,gap/TILE)*1.65;
        if(gap>26 && gap<88 && lineOfSight(px,py,px*.54+goal.x*.46,py*.54+goal.y*.46)){
          value+=24-Math.abs(gap-47)*.18;
          q.interest=goal;
        }
      }
      if(value>score && npcPassable((a+.5)*TILE,(b+.5)*TILE)){
        best=q;score=value;
      }
    }
  }
  const path=[];
  n.interest=best?.interest;
  for(let q=best;q?.from;q=q.from)path.push({x:(q.x+.5)*TILE,y:(q.y+.5)*TILE});
  path.reverse();
  // 保留看得见、身体也走得过的最远路径点，消除格心间的锯齿。
  const route=[];
  for(let i=0;i<path.length;){
    let j=Math.min(path.length-1,i+4);
    while(j>i && !npcClearPath(route.at(-1)||n,path[j]))j--;
    route.push(path[j]);i=j+1;
  }
  return route;
}

function isCleaningPoop(n){
  return !!(n && (n.state==='mop' || n.mopTarget || n.persona?.mop || n.serviceCrew));
}
// 主动远离明火、着火的同伴、即将爆炸的事故车：打断围观/拖地/撸鼠/坐姿，快速撤离。
function npcAvoidFire(n,dt){
  if(!n || n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.rail)return false;
  if(n.airportStaff && n.intercept)return false;
  if(!NpcSafety.alerts(n))return false;
  const threat=NpcSafety.warning(n,n.x,n.y);
  if(!threat)return false;
  const {rx,ry,minD,closest}=threat;
  n.avoidingHazard=true;
  n.fear=Math.max(n.fear||0,.58);
  if(n.meeting)npcEndMeeting(n);
  if(n.state==='watch'||n.state==='curious'||n.state==='notice'||n.state==='mop'||
     n.state==='petgo'||n.state==='pet'||n.state==='shelter'){
    n.state='walk';n.t=0;n.mopTarget=null;n.watchPt=n.watchSource=null;n.cameraman=false;n.shelter=null;
  }
  n.restT=0;n.activity=null;n.path=[];n.pathT=0;
  if(!n.attention)npcLook(n,closest.x,closest.y,.15,.45);
  if((n.avoidFireSayCd||0)<G.t){
    n.avoidFireSayCd=G.t+6;
    const pool=closest.kind==='car'?['车要炸了，快跑！','离那辆事故车远点！']:
               closest.kind==='peer'?['他着火了，快躲开！','别被烧到了！']:
               ['着火了！快闪开！','好烫，离远点！','着火了，别靠近！'];
    const txt=pick(pool);
    n.bubble={txt,life:2.0,max:2.0};
    if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'panic');
  }
  if(n.seatMix>0){
    n.seatMix=Math.max(0,n.seatMix-7.5*dt);
    if(n.seatMix>.35){n.vx*=Math.exp(-16*dt);n.vy*=Math.exp(-16*dt);return true;}
  }
  const baseAng=Math.hypot(rx,ry)>.0001?Math.atan2(ry,rx):(n.ang+Math.PI);
  let bestAng=null,bestScore=-1e9;
  for(const off of [0,.42,-.42,.85,-.85,1.3,-1.3,1.75,-1.75,2.35,-2.35,Math.PI]){
    const a=baseAng+off,tx=n.x+Math.cos(a)*26,ty=n.y+Math.sin(a)*26;
    if(!npcPassable(tx,ty,11))continue;
    let score=Math.hypot(tx-closest.x,ty-closest.y)-Math.abs(off)*14;
    if(G.fires && G.fires.length){
      for(const f of G.fires){
        if(f.sceneryOnly || f.floor!==n.floor)continue;
        const d2=Math.hypot(tx-f.x,ty-f.y);
        if(d2<110)score-=(110-d2)*1.5;
      }
    }
    if(score>bestScore){bestScore=score;bestAng=a;}
  }
  const k=1-Math.exp(-dt*22);
  if(bestAng==null){n.vx*=1-k;n.vy*=1-k;return true;}
  // 警犬等巡逻单位使用岗位配置，没有行人的 def。
  const speed=n.def?.speed??(n.role && typeof PATROL3!=='undefined'?PATROL3.roles[n.role]?.speed:null)??90;
  const sp=minD<90?clamp(speed*1.85,132,180):clamp(speed*1.55,108,155);
  n.vx+=(Math.cos(bestAng)*sp-n.vx)*k;
  n.vy+=(Math.sin(bestAng)*sp-n.vy)*k;
  return true;
}
// 保安或记仇目击者向附近巡逻警员或屋主喊话报信。
function npcAlertAuthorities(n,x,y){
  if(!n || n.dead || n.rail || (n._tipAuthCd||0)>G.t || (G._npcTipAt||0)>G.t)return false;
  if(typeof PATROL3!=='undefined' && PATROL3.witnessTip && PATROL3.witnessTip(x,y,n)){
    n._tipAuthCd=G.t+10; G._npcTipAt=G.t+8;
    const txt=pick(['警察！老鼠往那边跑了！','快抓它，就在那儿！','刚跑过去，快拦住！']);
    n.bubble={txt,life:2.2,max:2.2};
    if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'rage');
    return true;
  }
  if(typeof ownerAlertFromWitness==='function' && G.owners && G.owners.length){
    let best=null,bd=320;
    for(const o of G.owners){
      if(o.dead || o.floor!==n.floor)continue;
      const d=dist(n.x,n.y,o.x,o.y);
      if(d<bd){bd=d;best=o;}
    }
    if(best && ownerAlertFromWitness(best,x,y)){
      n._tipAuthCd=G.t+10; G._npcTipAt=G.t+8;
      const txt=pick(['老板，老鼠往你屋里钻了！','快看！老鼠在你门边！']);
      n.bubble={txt,life:2.2,max:2.2};
      if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'rage');
      return true;
    }
  }
  return false;
}
// 爆炸震波：附近尚未倒地/抛飞的路人立刻惊慌四散，执勤警察也会被冲击波震慑并呼救增援。
function npcBlastShock(x,y,floor,R,power){
  const rad=Math.max(380,(R||120)*2.8);
  let shouted=0;
  if(G.npcs && G.npcs.length)for(const n of G.npcs){
    if(n.dead || n.launched || n.burning || n.floor!==floor || n.rail || n.airportStaff)continue;
    if(n.state==='slip' || n.state==='downed')continue;
    const d=dist(n.x,n.y,x,y);
    if(d>rad)continue;
    if(n.meeting)npcEndMeeting(n);
    n.watchPt=n.watchSource=null;n.cameraman=false;n.mopTarget=null;n.shelter=null;
    if(n.seatMix>0)n.seatMix=Math.min(n.seatMix,.3);
    n.lastX=x;n.lastY=y;n.seenT=2.6;
    n.state='flee';n.t=0;n.path=[];n.pathT=0;
    n.fear=Math.max(n.fear||0,1.35);
    n.mood=3;
    if(shouted<3 && d<rad*.85){
      shouted++;
      const txt=pick(['爆炸了！快跑！','天哪！快躲开！','轰隆——快闪开！']);
      n.bubble={txt,life:2.2,max:2.2};
      if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'panic');
    }
  }
  if(!floor && typeof PATROL3!=='undefined' && PATROL3.policeList){
    for(const u of PATROL3.policeList()){
      if(u.dead || u.launched || u.burning || u.onFire)continue;
      if(u.state==='slip' || u.state==='downed' || u.state==='poopBuried' || u.state==='poopFaint')continue;
      const d=dist(u.x,u.y,x,y);
      if(d>rad)continue;
      u.ang=Math.atan2(y-u.y,x-u.x);
      u.recoilUntil=Math.max(u.recoilUntil||0,G.t+.45);
      u.fear=Math.max(u.fear||0,.9);
      if(!u.bubble && d<rad*.9){
        u.bubble={txt:pick(['发生爆炸！请求支援！','什么东西炸了？！','注意隐蔽！']),life:2.4,max:2.4};
      }
    }
  }
}

// 执勤警察接入 NPC 通用生存/灾害/状态机逻辑（死亡重生、爆炸抛飞、起火乱跑、倒地、屎埋/熏晕、天气、车祸）。
// 返回 true 表示当前处于失能/死亡/着火/抛飞等接管态，应跳过正常巡逻与追捕。
function npcStepPolice(u, dt){
  if(!u)return false;
  if(u.jetLift)return true;

  if(u.dead){
    PATROL3.disengage(u);
    if(u.burning)u.burning=0;
    if(u.onFire)u.onFire=null;
    u.launched=null;u.vx=u.vy=u.walkSpeed=0;
    if(u.deathKind==='engine')return true;
    if(u.deadT>11)u.deadT=11;
    u.deadT-=dt;
    if(u.deadT<=0)PATROL3.respawn(u);
    return true;
  }

  npcWeather(u, dt);

  if(u.launched){
    PATROL3.disengage(u);
    u.state='launched';
    tickNpcBubble(u,dt);
    return true;
  }

  if(u.state==='launched' && !u.launched){
    if(u._fatalLaunch){
      u._fatalLaunch=0;
      npcDie(u,'blast',{deadT:9});
      return true;
    }
    u.state='downed';
    u.downT=Math.max(u.downT||0,1.4);
    u.t=0;
  }

  npcFirePresentation(u,dt);
  if(u.dead)return true;

  npcTickEmotion(u, dt);

  if(u.burning || u.onFire || u.state==='burn'){
    PATROL3.disengage(u);
    if(u.t>(u.runT||0)){
      u.runT=u.t+rnd(0.22,0.55);
      u.runAng=(u.ang||0)+rnd(-2.4,2.4);
    }
    const bsp=155+70*Math.sin(u.t*9);
    const bk=1-Math.exp(-dt*8);
    u.vx+=(Math.cos(u.runAng)*bsp-u.vx)*bk;
    u.vy+=(Math.sin(u.runAng)*bsp-u.vy)*bk;
    const sp=Math.hypot(u.vx,u.vy);
    if(sp>220){u.vx=u.vx/sp*220;u.vy=u.vy/sp*220;}
    const px=u.x,py=u.y;
    u.x+=u.vx*dt;u.y+=u.vy*dt;
    resolveTile(u,12,px,py);
    u.x=clamp(u.x,minWorldX()+12,W-TILE-12);
    u.y=clamp(u.y,minWorldY()+12,H-TILE-12);
    const travel=Math.hypot(u.x-px,u.y-py);
    u.walkSpeed=dt?travel/dt:0;
    humanStride(u,travel/TILE,dt);
    u.bob=u.stepPhase||0;
    u.ang=u.runAng;
    u.waypoint=0;u.direction=1;
    npcVsCars(u);
    return true;
  }

  if(u.state==='downed'){
    PATROL3.disengage(u);
    if(u._fatalLaunch){
      u._fatalLaunch=0;
      npcDie(u,'blast',{deadT:9});
      return true;
    }
    const damp=Math.exp(-13*dt);
    u.vx*=damp;u.vy*=damp;u.walkSpeed=0;
    u.downT=Math.max(0,(u.downT||0)-dt);
    if(u.downT<=0){
      u.state='patrol';u.t=0;u.deathKind='';
      u.waypoint=0;u.direction=1;u.restUntil=G.t+1.5;
      u.bubble={txt:pick(['哎哟……站稳！','咳咳……谁干的？！']),life:2.0,max:2.0};
    }
    return true;
  }

  if(u.state==='poopBuried'){
    PATROL3.disengage(u);
    u.vx*=Math.exp(-14*dt);u.vy*=Math.exp(-14*dt);u.walkSpeed=0;
    u.poopBuriedT=(u.poopBuriedT||0)+dt;
    u.stinkUntil=Math.max(u.stinkUntil||0,G.t+2.5);
    if(!u._buriedFlingDone && u.poopBuriedT>=0.85){
      u._buriedFlingDone=true;
      burst(u.x,u.y,9,u.poopTint||'#7a4d1e',135);
    }
    if(u.poopWillFaint && u.poopBuriedT>=1.55){
      u.state='poopFaint';u.t=0;u.poopFaintT=0;u.poopFaintDur=7.5;
      G.npcFaints=(G.npcFaints||0)+1;
      const fee=bookIncident('npcSlips',null,{source:u});
      popText(u.x,u.y-52,'警察被熏晕了！ '+fee,'#d8f07a',26);
      u.bubble={txt:pick(['喘…喘不过气……请求医疗支援……','好臭……眼前发黑……']),life:2.2,max:2.2};
      burst(u.x,u.y,10,'#a6df66',95);
      if(typeof Comedy!=='undefined' && Comedy.emit)Comedy.emit('faint',{x:u.x,y:u.y,actor:u});
      if(!G.inBuilding && G.floor===0 && typeof CL3!=='undefined' && CL3.callAmbulance){
        CL3.callAmbulance(u.x/TILE,u.y/TILE,u);
      }
      return true;
    }
    if(u.poopBuriedPhase<1 && u.poopBuriedT>=1.4){
      u.poopBuriedPhase=1;
      u.bubble={txt:'敢袭警？！我要把你抓进局子！！',life:2.2,max:2.2};
      burst(u.x,u.y,7,'#8ec85a',85);
    }
    if(!u._buriedGagDone && u.poopBuriedT>=2.25){
      u._buriedGagDone=true;
      G.shake=Math.max(G.shake||0,0.35);
      burst(u.x,u.y,8,'#c8a882',120);
    }
    if(u.poopBuriedT>=3.5){
      u.poopShameUntil=G.t+15;u.poopCoat=1;u.poopHits=0;
      u.state='patrol';u.t=0;u.waypoint=0;u.direction=1;
      u.provokedUntil=Math.max(u.provokedUntil||0,G.t+8);
      u.bubble={txt:'你完蛋了！！站住别跑！！',life:2.2,max:2.2};
    }
    return true;
  }

  if(u.state==='poopFaint'){
    PATROL3.disengage(u);
    u.vx*=Math.exp(-16*dt);u.vy*=Math.exp(-16*dt);u.walkSpeed=0;
    u.poopFaintT=(u.poopFaintT||0)+dt;
    u.stinkUntil=Math.max(u.stinkUntil||0,G.t+2.5);
    if(u.poopFaintT>=(u.poopFaintDur||7.5)){
      u.state='patrol';u.t=0;u.waypoint=0;u.direction=1;
      u.poopShameUntil=G.t+15;u.poopHits=0;u.headPoopHits=0;
      u.headBuried=false;u.poopWillFaint=false;
      u.bubble={txt:'咳咳……那只老鼠跑哪去了？！',life:2.4,max:2.4};
    }
    return true;
  }

  npcVsCars(u);
  return !!u.dead;
}
// 追捕警车/警犬/坦克逼近时，沿街普通路人主动靠边让路避险。
function npcAvoidPursuit(n,dt){
  if(!G.pursuit || G.pursuit.level<2 || G.floor!==0 || G.inBuilding)return false;
  if(!n || n.dead || n.rail || n.airportStaff || n.burning || n.launched)return false;
  const units=G.pursuit.units;
  if(!units || !units.length)return false;
  let rx=0,ry=0,closest=null,minD=Infinity,hits=0;
  for(const u of units){
    if(u.dead || u.altitude)continue;
    if(!u.engaged && Math.hypot(u.vx||0,u.vy||0)<=35)continue;
    const hr=u.role==='tank'?240:155;
    const dx=n.x-u.x,dy=n.y-u.y,d=Math.hypot(dx,dy);
    if(d>=hr)continue;
    const w=1/Math.max(20,d);
    rx+=(d>1?dx/d:-Math.cos(n.ang))*w;
    ry+=(d>1?dy/d:-Math.sin(n.ang))*w;
    hits++;
    if(d<minD){minD=d;closest=u;}
  }
  if(!hits || !closest)return false;
  n.avoidingHazard=true;
  if(n.meeting)npcEndMeeting(n);
  if(n.state==='watch'||n.state==='curious'||n.state==='notice'){
    n.state='walk';n.t=0;n.watchPt=n.watchSource=null;n.cameraman=false;
  }
  n.restT=0;n.activity=null;n.path=[];n.pathT=0;
  if((n._pursuitSayCd||0)<G.t){
    n._pursuitSayCd=G.t+7;
    const txt=closest.role==='tank'?'坦克开过来了，快跑！':
      pick(['警车来了，快让路！','有追捕，大家靠边！','快闪开，别挡道！']);
    n.bubble={txt,life:2.0,max:2.0};
  }
  if(n.seatMix>0){
    n.seatMix=Math.max(0,n.seatMix-6.5*dt);
    if(n.seatMix>.38){n.vx*=Math.exp(-16*dt);n.vy*=Math.exp(-16*dt);return true;}
  }
  const baseAng=Math.hypot(rx,ry)>1e-4?Math.atan2(ry,rx):(n.ang+Math.PI);
  let bestAng=null,bestScore=-1e9;
  for(const off of [0,.45,-.45,.9,-.9,1.35,-1.35,2.0,-2.0,Math.PI]){
    const a=baseAng+off,tx=n.x+Math.cos(a)*24,ty=n.y+Math.sin(a)*24;
    if(!npcPassable(tx,ty,11))continue;
    const sc=Math.hypot(tx-closest.x,ty-closest.y)-Math.abs(off)*14;
    if(sc>bestScore){bestScore=sc;bestAng=a;}
  }
  const k=1-Math.exp(-dt*18);
  if(bestAng==null){n.vx*=1-k;n.vy*=1-k;return true;}
  const sp=clamp(n.def.speed*1.55,108,158);
  n.vx+=(Math.cos(bestAng)*sp-n.vx)*k;
  n.vy+=(Math.sin(bestAng)*sp-n.vy)*k;
  return true;
}
// 牵狗路人：狗靠近屎、街猫或玩家时会兴奋转头吠叫，主人跟着拉绳吐槽。
function npcPetDog(n,playerD,dt){
  if(!n.pet || n.dead || n.rail || n.floor!==0)return;
  if(n.dogReact && n.dogReact.until>G.t)return;
  const poop=npcPoopAt(n,n.x,n.y,125);
  if(poop){
    n.dogReact={x:poop.x,y:poop.y,kind:'poop',until:G.t+2.0};
    npcLook(n,poop.x,poop.y,.45,.9);
    if((n._dogSayCd||0)<G.t){
      n._dogSayCd=G.t+8;
      n.bubble={txt:pick(['别乱闻！脏死了，快走！','喂，不许凑过去闻！']),life:2.1,max:2.1};
    }
    return;
  }
  for(const c of G.cats||[]){
    if(c.dead || c.floor!==0)continue;
    if(dist(n.x,n.y,c.x,c.y)<135){
      n.dogReact={x:c.x,y:c.y,kind:'cat',until:G.t+2.2};
      c.alert=Math.max(c.alert||0,.65);
      npcLook(n,c.x,c.y,.35,1.0);
      if((n._dogSayCd||0)<G.t){
        n._dogSayCd=G.t+9;
        n.bubble={txt:pick(['汪什么汪，别追猫！','拉住拉住，别吓着小猫！']),life:2.1,max:2.1};
      }
      return;
    }
  }
  if(n.seesRat && playerD<145){
    n.dogReact={x:rat.x,y:rat.y,kind:'rat',until:G.t+1.8};
    n.evidence=Math.max(n.evidence||0,.75);
    if((n._dogSayCd||0)<G.t){
      n._dogSayCd=G.t+8;
      n.bubble={txt:pick(['乖，怎么对着那边叫？','旺财，别乱扑！']),life:2.0,max:2.0};
    }
  }
}
// 爱动物的路人路过平静的街猫时，偶尔驻足看一眼并逗两句。
function npcNoticeCat(n){
  if(!G.cats || !G.cats.length || n.fear>.1 || n.meeting || n.rail)return;
  if(n.persona.key==='cold' || n.persona.key==='hothead' || n.persona.oblivious)return;
  if((n._catAdmireCd||0)>G.t)return;
  for(const c of G.cats){
    if(c.dead || c.floor!==n.floor || c.state!=='patrol')continue;
    if(dist(n.x,n.y,c.x,c.y)>115 || !lineOfSight(n.x,n.y,c.x,c.y))continue;
    n._catAdmireCd=G.t+26;
    n.restT=n.restDuration=1.45;
    npcLook(n,c.x,c.y,.45,1.45);
    if((G._catAdmireAt||0)<=G.t && dist(n.x,n.y,rat.x,rat.y)<360){
      G._catAdmireAt=G.t+12;
      n.bubble={txt:pick(['咪咪真可爱～','小猫晒太阳呢','乖猫咪～']),life:2.0,max:2.0};
    }
    return;
  }
}
// 掉落食物找回：不胆小、附近没屎没火时回头捡起刚掉的食物；若刚被玩家偷吃则记仇发火。
function npcRecoverFood(n,dt){
  const f=n.droppedFood;
  if(!f)return false;
  if(n.rail || n.burning || n.dead || n.seatMix>0 || n.carries || n.fear>=.55 ||
     n.persona?.oblivious || (n.persona?.flee||0)>=1.1 || f.floor!==n.floor ||
     G.t-(f.droppedAt||0)>9){
    if(G.t-(f.droppedAt||0)>9 || n.carries || f.floor!==n.floor){
      n.droppedFood=null;n.recoveringFood=false;
    }
    return false;
  }
  const idx=G.foods.indexOf(f);
  if(idx<0){
    const noticed=n.recoveringFood || (dist(n.x,n.y,f.x,f.y)<160 && lineOfSight(n.x,n.y,f.x,f.y));
    n.droppedFood=null;n.recoveringFood=false;
    if(noticed){
      const txt=pick(['喂！那是我的吃的！','刚掉地上就被偷吃了！','你居然敢吃我的！']);
      n.bubble={txt,life:2.2,max:2.2};
      if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'rage');
      n.grudge=Math.min(3,(n.grudge||0)+1);
      n.culpritT=Math.max(n.culpritT||0,8);
      if(n.persona?.chase && dist(n.x,n.y,rat.x,rat.y)<150){
        n.state='rage';n.t=0;n.path=[];
        npcRemember(n,rat.x,rat.y);
        return true;
      }
    }
    return false;
  }
  const d=dist(n.x,n.y,f.x,f.y);
  if(d>160 || npcPoopAt(n,f.x,f.y,76) || NpcSafety.unsafeGoal(n,f.x,f.y,0)){
    n.droppedFood=null;n.recoveringFood=false;
    return false;
  }
  if(G.t-(f.droppedAt||0)<.35)return false;
  if(!n.recoveringFood){
    n.recoveringFood=true;
    if(!n.bubble || n.bubble.life<=.3){
      n.bubble={txt:pick(['哎呀，掉地上了','还好没脏，捡起来']),life:1.6,max:1.6};
    }
  }
  npcLook(n,f.x,f.y,.45,.3);
  if(d<=22){
    G.foods.splice(idx,1);
    n.carries=true;n.dropped=false;n.carry=f.type;
    n.droppedFood=null;n.recoveringFood=false;
    n.bubble={txt:pick(['吹吹还能吃','捡回来了！','还好没被叼走']),life:1.7,max:1.7};
    n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
    return true;
  }
  let gx=f.x,gy=f.y;
  if(!npcClearPath(n,{x:gx,y:gy})){
    n.pathT-=dt;
    if(n.pathT<=0){n.path=npcFindPath(n,gx,gy,n.floor,.6);}
    while(n.path.length && dist(n.x,n.y,n.path[0].x,n.path[0].y)<14)n.path.shift();
    if(!n.path.length){n.droppedFood=null;n.recoveringFood=false;return false;}
    gx=n.path[0].x;gy=n.path[0].y;
  }else n.path=[];
  const ux=gx-n.x,uy=gy-n.y,l=Math.hypot(ux,uy)||1;
  const speed=clamp(n.def.speed*(n.persona.speedK||1)*.95,62,110);
  const u=npcMakeRoom(n,ux/l,uy/l,speed);
  const k=1-Math.exp(-9*dt);
  n.vx+=(u.x*speed-n.vx)*k;n.vy+=(u.y*speed-n.vy)*k;
  return true;
}
function npcPoopAt(n,x,y,radius){
  if(!G.poops || !G.poops.length)return null;
  let best=null,bd=radius;
  for(const p of G.poops){
    if(p.floor!==n.floor || p.debris || p.expired || p.rail)continue;
    if(n.deckY==null ? p.deckY!=null : p.deckY==null || Math.abs(p.deckY-n.deckY)>.46)continue;
    const d=Math.hypot(p.x-x,p.y-y);
    const lim=p.type==='durian'?Math.max(bd,radius*1.32):bd;
    if(d<lim && lineOfSight(x,y,p.x,p.y)){bd=d;best=p;}
  }
  return best;
}
// 触发倒地 NPC「彻底埋了」崩溃演出：记分、炸场围观、进入三阶段动画。
function npcTriggerPoopBuried(n, p){
  if(!n || n.dead)return;
  if(n.meeting)npcEndMeeting(n);
  n.watchPt=n.watchSource=null;n.cameraman=false;n.mopTarget=null;n.shelter=null;
  n.state='poopBuried';n.t=0;n.poopBuriedT=0;n.poopBuriedPhase=0;
  if(n.role==='police'){
    n.slipT=0;
    PATROL3.disengage(n);
  }
  n._buriedExtraDone=false;n._buriedFlingDone=false;n._buriedGagDone=false;
  n.vx=n.vy=n.slipVx=n.slipVy=0;
  n.poopCoat=1;n.grudge=3;n.culpritT=Math.max(n.culpritT||0,14);
  n.fear=1.5;n.mood=3;n.path=[];n.pathT=0;
  // 头被埋起来时大概率熏晕过去（老人/胆小/洁癖或榴莲/发光/辣椒屎概率更高，头上堆满 5 坨必晕）。
  if(n.headBuried){
    let ch=.68;
    if(n.kind==='elder' || n.persona?.key==='timid' || n.persona?.key==='clean' || n.persona?.mop)ch+=.20;
    if(p?.type==='durian' || p?.type==='glow' || p?.type==='chili')ch+=.25;
    if((n.headPoopHits||0)>=5)ch=1;
    n.poopWillFaint=Math.random()<ch;
  }else n.poopWillFaint=false;
  G.npcBurials=(G.npcBurials||0)+1;
  const col=(typeof POO!=='undefined' && POO[p?.type]?.light) || '#8c5e2a';
  const fee=bookIncident('npcSlips',null,{source:p});
  popText(n.x,n.y-48,n.headBuried?'头被埋住了！ '+fee:'彻底埋了！ '+fee,'#ffe066',28);
  burst(n.x,n.y,16,col,175);
  ring(n.x,n.y,'#9cd86a',8,92,0.55);
  G.shake=Math.max(G.shake||0,0.65);G.shakeT=0.12;
  if(typeof sfx!=='undefined' && sfx.npcSlip)sfx.npcSlip();
  if(typeof Comedy!=='undefined' && Comedy.emit)Comedy.emit('buried',{x:n.x,y:n.y,actor:n});
  if(!n.rail)npcMakeCrowd(n.x,n.y,260,'buried',0.9);
  const txt=n.headBuried?pick(['喘…喘不过气了！！','眼睛鼻子全埋住了！！','救命啊好臭要晕了！！']):
    pick(['我嘴里进了！！','救命啊我睁不开眼了！！','全糊在脸上了呕——！']);
  n.bubble={txt,life:2.0,max:2.0};
  if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'gross');
}
// 已经熏晕后继续往头上狂拉 → 彻底熏昏死（保留屎山头罩尸体，9 秒后正常重生）。
function npcPoopKO(n, p){
  if(!n || n.dead)return;
  G.npcPoopDeaths=(G.npcPoopDeaths||0)+1;
  const fee=bookIncident('npcSlips',null,{source:p});
  popText(n.x,n.y-56,'彻底熏昏死了！ '+fee,'#ff9e66',30);
  ring(n.x,n.y,'#9cd86a',10,110,0.65);
  npcDie(n,'poop',{deadT:9});
  n.poopCoat=1;n.headBuried=true;
  for(const o of G.npcs||[]){
    if(o!==n && !o.dead && o.state==='watch' && dist(o.x,o.y,n.x,n.y)<260){
      o.bubble={txt:pick(['完了……彻底熏过去了！！','天哪他不动了！！']),life:2.5,max:2.5};
      break;
    }
  }
}

// 所有非清理类 NPC 主动远离附近的屎（以及满身是屎的移动臭源）：打断聊天/围观/坐姿，捂鼻退到安全距离外。
function npcAvoidPoop(n,dt){
  if(!n || n.dead || n.burning || n.onFire || n.launched || n.jetLift || n.rail)return false;
  if(isCleaningPoop(n) || (n.airportStaff && n.intercept))return false;
  const hasPoops = !!(G.poops && G.poops.length);
  if(!hasPoops && !_stinkyNpcs.length)return false;
  const isDrunk=!!(n.persona?.stagger || n.kind==='drunk');
  let rx=0,ry=0,closest=null,minD=Infinity,hits=0,fromStinkyPeer=false;
  if(hasPoops)for(let i=0;i<G.poops.length;i++){
    const p=G.poops[i];
    if(p.floor!==n.floor || p.debris || p.expired || p.rail)continue;
    if(n.deckY==null ? p.deckY!=null : p.deckY==null || Math.abs(p.deckY-n.deckY)>.46)continue;
    // 缩短绕屎半径（且不对榴莲提前远距离绕行，方便路人走进毒气圈触发喜剧踩踏）
    const avoidR=isDrunk?48:(p.type==='durian'?54:68);
    const dx=n.x-p.x,dy=n.y-p.y;
    if(Math.abs(dx)>=avoidR || Math.abs(dy)>=avoidR)continue;
    const d=Math.hypot(dx,dy);
    if(d>=avoidR || !lineOfSight(n.x,n.y,p.x,p.y))continue;
    const w=1/Math.max(14,d);
    if(d>1){rx+=(dx/d)*w;ry+=(dy/d)*w;}
    else{const a=n.ang+Math.PI;rx+=Math.cos(a)*w;ry+=Math.sin(a)*w;}
    hits++;
    if(d<minD){minD=d;closest=p;}
  }
  // 满身是屎狂奔的社死路人也构成移动臭源，周围路人会捂鼻退避吐槽。
  for(let i=0;i<_stinkyNpcs.length;i++){
    const o=_stinkyNpcs[i];
    if(o===n || o.dead || o.floor!==n.floor || !((o.poopCoat||0)>=0.7 && (o.poopShameUntil||0)>G.t))continue;
    const dx=n.x-o.x,dy=n.y-o.y;
    if(Math.abs(dx)>=115 || Math.abs(dy)>=115)continue;
    const d=Math.hypot(dx,dy);
    if(d>=115 || !lineOfSight(n.x,n.y,o.x,o.y))continue;
    const w=1/Math.max(16,d);
    if(d>1){rx+=(dx/d)*w;ry+=(dy/d)*w;}
    else{const a=n.ang+Math.PI;rx+=Math.cos(a)*w;ry+=Math.sin(a)*w;}
    hits++;
    if(d<minD){minD=d;closest=o;fromStinkyPeer=true;}
  }
  if(!hits || !closest)return false;
  // 醉汉反应慢半拍且摇晃，保留喜剧滑倒空间
  if(isDrunk){
    if(!n._drunkPoopSeen || G.t-n._drunkPoopSeen>2.2)n._drunkPoopSeen=G.t;
    if(G.t-n._drunkPoopSeen<.42)return false;
  }
  n.stinkUntil=Math.max(n.stinkUntil||0,G.t+1.4);
  n.stinkFrom={x:closest.x,y:closest.y};
  n.avoidingPoop=true;
  if(n.meeting)npcEndMeeting(n);
  if(n.state==='watch' || n.state==='curious' || n.state==='notice'){
    n.state='walk';n.t=0;n.watchPt=n.watchSource=null;n.cameraman=false;
  }
  n.restT=0;n.activity=null;n.path=[];n.pathT=0;
  if(!n.attention)npcLook(n,closest.x,closest.y,.45,.45);
  if((n.avoidPoopSayCd||0)<G.t){
    n.avoidPoopSayCd=G.t+5;
    if(fromStinkyPeer){
      const txt=pick(['离我远点，你身上什么味！','天哪他浑身都是屎！','呕——快离我远点！']);
      n.bubble={txt,life:2.0,max:2.0};
      if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'gross');
    }else npcSay(n,'gross',true);
  }
  // 游乐场小孩遇到屎会往同组家长身边跑，家长也会喊小孩并警惕后退
  let parent=null,toParentAng=null;
  if(n.post?.type==='play' && n.post.group!=null){
    for(const o of G.npcs||[]){
      if(o.post?.type==='parent' && o.post.group===n.post.group && !o.dead && o.floor===n.floor){
        parent=o;break;
      }
    }
    if(parent){
      const pd=Math.hypot(parent.x-closest.x,parent.y-closest.y);
      if(pd>72)toParentAng=Math.atan2(parent.y-n.y,parent.x-n.x);
      if((parent._callKidCd||0)<G.t){
        parent._callKidCd=G.t+6;
        const txt=pick(['宝宝快过来，别碰那个！','脏死了，快到这边来！','别踩到，快过来！']);
        parent.bubble={txt,life:2.2,max:2.2};
        if(typeof TideSpeech!=='undefined')TideSpeech.npc(parent,txt,'gross');
        npcLook(parent,n.x,n.y,.2,1.2);
        if(pd<155)parent.stinkUntil=Math.max(parent.stinkUntil||0,G.t+1.5);
      }
    }
  }
  if(n.seatMix>0){
    n.seatMix=Math.max(0,n.seatMix-6.5*dt);
    if(n.seatMix>.38){n.vx*=Math.exp(-16*dt);n.vy*=Math.exp(-16*dt);return true;}
  }
  const baseAng=Math.hypot(rx,ry)>.0001?Math.atan2(ry,rx):(n.ang+Math.PI);
  let bestAng=null,bestScore=-1e9;
  for(const off of [0,.42,-.42,.85,-.85,1.3,-1.3,1.75,-1.75,2.35,-2.35,Math.PI]){
    const a=baseAng+off,tx=n.x+Math.cos(a)*24,ty=n.y+Math.sin(a)*24;
    if(!npcPassable(tx,ty,11))continue;
    let score=Math.hypot(tx-closest.x,ty-closest.y)-Math.abs(off)*14;
    if(toParentAng!=null)score+=28*Math.cos(a-toParentAng);
    for(const p of G.poops){
      if(p===closest || p.floor!==n.floor || p.debris || p.expired || p.rail)continue;
      const d2=Math.hypot(tx-p.x,ty-p.y);
      if(d2<95)score-=(95-d2)*1.1;
    }
    if(score>bestScore){bestScore=score;bestAng=a;}
  }
  const k=1-Math.exp(-dt*(isDrunk?10:22));
  if(bestAng==null){
    n.vx*=1-k;n.vy*=1-k;
    return true;
  }
  if(isDrunk)bestAng+=Math.sin(G.t*6.5+(n.seed||0))*.45;
  const sp=isDrunk?clamp(n.def.speed*.92,52,74):
    minD<68?clamp(n.def.speed*1.55,112,165):clamp(n.def.speed*1.32,88,138);
  n.vx+=(Math.cos(bestAng)*sp-n.vx)*k;
  n.vy+=(Math.sin(bestAng)*sp-n.vy)*k;
  return true;
}

function npcObjGone(o){
  if(!o)return false;
  if(o.broken || o._hidden || o.destroyed)return true;
  return !!(o.wreckKey && typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.destroyed?.(o.wreckKey));
}

function npcSeatBroken(n){
  const j=n.post;
  if(j?.benchKey && typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.destroyed?.(j.benchKey))return true;
  if(j?.table && npcObjGone(j.table))return true;
  const s=j?.seat || (n.tripT1 && n.tripT1.index===n.tripT1.path.length ? n.tripT1.seat : null);
  if(s){
    if(npcObjGone(s) || (s.obj && npcObjGone(s.obj)))return true;
    const objects=G.inBuilding && typeof CITYGAME!=='undefined' ? CITYGAME.current()?.plan?.objs : null;
    if(objects && s.seed!=null){
      let found=false;
      for(let i=0;i<objects.length;i++){
        const o=objects[i];
        if(o.seed===s.seed){found=true;if(npcObjGone(o))return true;}
        if(s.desk!=null && o.seed===s.desk && npcObjGone(o))return true;
      }
      if(!found)return true;
    }
  }
  return false;
}

// 椅子/长椅/餐桌被破坏后立刻解除就座状态；原本正坐着的人会惊呼弹起并离开破损点，绝不悬空坐着。
function npcLoseSeat(n,background){
  const wasSeated=(n.seatMix||0)>.25;
  const j=n.post;
  if(j?.seat?.occupied)j.seat.occupied=false;
  if(n.tripT1?.seat){n.tripT1.seat.occupied=false;n.tripT1=null;}
  n.seatMix=0;
  n.activity=null;n.activityPhase=0;n.restT=0;n.path=[];n.pathT=0;
  if(j?.office && !j.seat?.marina){
    j.type='work';j.seat=null;j.docked=false;j.undock=false;j.returning=true;
  }else if(j?.type==='sit' || j?.benchKey || j?.seat || j?.table){
    n.post=null;
  }
  if(!wasSeated || n.dead || n.burning || n.launched ||
     ['slip','downed','poopBuried','poopFaint'].includes(n.state))return;
  if(background){
    if(n.state==='notice'||n.state==='curious'){n.state='walk';n.t=0;}
    return;
  }
  if(!n.bubble){
    const txt=pick(['我的椅子！！','哎呀坐空了！！','谁把椅子拆了？！','差点摔个屁股墩！']);
    n.bubble={txt,life:2.2,max:2.2};
  }
  n.fear=Math.max(n.fear||0,.95);
  n.state='flee';n.t=0;
}

// 站牌或柜台/服务台被破坏后解除值守或等车岗位，避免对着空气排队或叫卖。
function npcPostBroken(n){
  const j=n.post;
  if(!j)return null;
  if(j.stopKey && typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.destroyed?.(j.stopKey))return 'stop';
  if(j.fixture && npcObjGone(j.fixture))return 'fixture';
  return null;
}

function npcLosePost(n,kind,background){
  n.post=null;
  n.activity=null;n.activityPhase=0;n.restT=0;n.path=[];n.pathT=0;
  if(background || n.dead || n.burning || n.launched ||
     ['slip','downed','poopBuried','poopFaint'].includes(n.state))return;
  if(!n.bubble){
    const txt=kind==='stop'
      ? pick(['站牌都被撞烂了！','这还怎么等车啊？！','公交站没了！'])
      : pick(['我的柜台！！','柜台塌了！！','谁把服务台拆了？！']);
    n.bubble={txt,life:2.2,max:2.2};
  }
  if(kind==='fixture'){
    n.fear=Math.max(n.fear||0,.78);
    n.state='flee';n.t=0;
  }
}

// 近景接管摊位、公园和排队者时保留原来的目的地。受惊逃离后沿可走路径回去。
function npcAtPost(n,dt,job=n.post){
  if(job.type==='sit' && npcSeatBroken(n)){npcLoseSeat(n,false);return;}
  const goneKind=job===n.post?npcPostBroken(n):null;
  if(goneKind){npcLosePost(n,goneKind,false);return;}
  n.activity=null;
  job.clock+=dt;
  const target=job.points?job.points[job.index]:job;
  // 岗位或工位被明火/事故车或污迹威胁时，停在安全距离外暂不回去。
  if(job!==n.shiftExit && NpcSafety.unsafeGoal(n,target.x,target.y,12)){
    n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
    return;
  }
  if(!isCleaningPoop(n) && job!==n.shiftExit && npcPoopAt(n,target.x,target.y,106)){
    n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
    n.stinkUntil=Math.max(n.stinkUntil||0,G.t+.45);
    return;
  }
  if(job.office && OFFICE3.dock(n,dt))return;
  const gap=Math.hypot(n.x-target.x,n.y-target.y);
  if(n.restT>0){
    n.restT-=dt;n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);return;
  }
  if(gap>7){
    if(n.seatMix>0){n.seatMix=Math.max(0,n.seatMix-2.2*dt);return;}
    if(job.returning){n.path=[];job.returning=false;}
    if(!n.path.length || n.pathT<=0){
      if(npcClearPath(n,target)){
        n.path=[{x:target.x,y:target.y}];
        n.pathT=1;n.stalled=0;
      }else if(_npcPathBudget>0){
        _npcPathBudget--;
        n.path=findPath(n.x,n.y,target.x,target.y,n.floor,true)||[];
        n.pathT=1;n.stalled=0;
      }else{
        n.pathT=.14;
        if(!n.path.length)return;
      }
      if(!n.path.length){
        if((job.retry=(job.retry||0)+1)>=3 && !job.office){
          if(job===n.shiftExit)n.shiftDone=true;
          else n.post=null;
        }
        n.restT=.65;return;
      }
    }
    npcFollowPath(n,dt,job.points?job.pace*(n.routine?.speed||1):Math.min(n.def.speed,70));
    return;
  }
  n.vx*=Math.exp(-14*dt);n.vy*=Math.exp(-14*dt);
  n.path.length=0;job.retry=0;
  if(job===n.shiftExit){n.shiftDone=true;return;}
  if(job.points){
    if(n.routine && ['break','standby','report','home','study','eat'].includes(n.routine.id)){
      DAILY3.atPost(n);return;
    }
    job.index=(job.index+1)%job.points.length;
    n.restT=job.type==='play'?.09:job.type==='carry'?1.8:.66;
    return;
  }
  if(job.office){OFFICE3.arrive(n,dt);return;}
  if(job.type==='sit')n.seatMix=Math.min(1,(n.seatMix||0)+dt*1.85);
  if(n.seesRat || n.alarm)return;
  if(job.type==='vendor' && (n.wxType==='rain' || n.wxType==='storm')){
    n.activity='browse';
    n.activityPhase=(job.clock%3.5)/3.5;
    if((n._vendorRainCd||0)<G.t && dist(n.x,n.y,rat.x,rat.y)<340){
      n._vendorRainCd=G.t+14;
      n.bubble={txt:pick(['下雨了，快把货盖好！','别把摊子淋湿了！']),life:2.2,max:2.2};
    }
    return;
  }
  if(n.routine && DAILY3.atPost(n))return;
  const u=job.clock%job.duration;
  if(job.type==='parent'){
    let child=job._child;
    if(!child || child.dead || child.post?.group!==job.group){
      child=null;
      for(let i=0;i<G.npcs.length;i++){
        const c=G.npcs[i];
        if(c.post?.type==='play' && c.post.group===job.group && !c.dead){child=c;break;}
      }
      job._child=child;
    }
    if(child && Math.hypot(child.x-n.x,child.y-n.y)<310 && lineOfSight(n.x,n.y,child.x,child.y))
      npcLook(n,child.x,child.y,.14,.4);
    if(u<2)n.activity='greet';
  }else if(job.type==='browse' || job.type==='work'){
    if(u<3.5)n.activity='browse';
    else if(u>job.duration-2.2)n.activity='survey';
  }else if(job.type==='vendor'){
    if(u<2.8)n.activity='explain';
  }else if(job.phone && u<3.7)n.activity='phoneCheck';
  else if(u>job.duration-2.2)n.activity='survey';
  n.activityPhase=n.activity==='survey'?(u-job.duration+2.2)/2.2:
    u/(n.activity==='browse'?3.5:n.activity==='phoneCheck'?3.7:n.activity==='explain'?2.8:2);
}

function npcStroll(n,dt){
  n.crossCd-=dt;
  if(n.restT>0){
    n.restT-=dt;n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);
    if(n.restDuration && n.restT>0 && !n.seesRat && !n.alarm && !n.listening){
      const g=n.interest;
      if(g && (g.ref?.broken || g.ref?.destroyed || g.source && !SOURCES.includes(g.id))){
        n.restT=0;n.activity=null;return;
      }
      n.activityPhase=1-n.restT/n.restDuration;
      if(g){
        n.activity=g.action;
        npcLook(n,g.x,g.y,g.action==='browse'?.29:-.08,.27);
      }else if(n.routine)n.activity=n.routine.action;
      else if(n.persona.oblivious || n.kind==='commuter')n.activity='phoneCheck';
      else if(n.kind==='guard' || n.kind==='tourist')n.activity='survey';
      else if(n.look.hatKind)n.activity='adjustHat';
    }
    return;
  }
  n.activity=null;n.restDuration=0;
  if(!n.path.length || n.pathT<=0){
    if(n.crossCd<=0 && !G.inBuilding && !['home','study','standby'].includes(n.routine?.id)){
      const d=npcCrossDir(n);
      n.crossCd=d?rnd(10,24):rnd(2,5);
      if(d){
        n.state='cross';n.crossDir=d;n.crossWait=0;n.t=0;n.path=[];
        return;
      }
    }
    if(_npcDestBudget<=0)return;
    _npcDestBudget--;
    n.path=npcDestination(n);
    n.pathT=1;n.stalled=0;
    if(!n.path.length){n.restT=n.restDuration=n.routine?.pause||rnd(.62,1.54);return;}
  }
  const rushK = (G.pursuit && G.pursuit.level >= 4) ? 1.32 : 1;
  npcFollowPath(n,dt,n.def.speed*(n.persona.speedK||1)*(n.routine?.speed||1)*rushK);
  if(!n.path.length){
    const lingering=['shopper','tourist','elder','staff','guard'].includes(n.kind);
    if(n.interest && Math.hypot(n.x-n.interest.x,n.y-n.interest.y)<98){
      n.lastStop=n.interest.id;
      n.restT=rnd(2.35,4.68);
    }else{
      n.interest=null;
      n.restT=Math.random()<(lingering?.78:.23)?rnd(1.18,lingering?3.18:1.91):0;
    }
    if(n.routine)n.restT=n.routine.pause*(.88+(n.seed%23)*.011);
    n.restDuration=n.restT;
  }
}

// 在行走方向的局部坐标中预测最近会合点，给对方留出肩宽和制动时间。
// 同向跟随、对向各靠右、横穿时只由后到者减速。一次会车中不来回换边。
function npcMakeRoom(n,dx,dy,speed){
  const cell=Math.floor(n.x/80)+Math.floor(n.y/80)*4096;
  let pace=1,side=0,weight=0;
  const horizon=n.persona.oblivious?.48:n.kind==='elder'?.96:.8;
  const rightX=-dy,rightY=dx;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
    const bucket=npcNeighbours.get(cell+a+b*4096);
    if(!bucket)continue;
    for(const o of bucket){
      if(o===n || o.floor!==n.floor || !Number.isFinite(o.x+o.y+o.vx+o.vy))continue;
      const x=o.x-n.x,y=o.y-n.y,front=x*dx+y*dy,lat=dx*y-dy*x;
      const dNow=Math.hypot(x,y);
      const minSep=10*((n.look?.scale||1)+(o.look?.scale||1))+2;
      if(dNow>0.1 && dNow<minSep && front<=0){
        const sepSide=(lat>=0?-1:1)*clamp(1-dNow/minSep,.25,1)*.75;
        if(Math.abs(sepSide)>Math.abs(side))side=sepSide;
        continue;
      }
      if(front<=0 || front>84 || Math.abs(lat)>67)continue;
      const along=o.vx*dx+o.vy*dy,across=dx*o.vy-dy*o.vx,closing=speed-along;
      const t=clamp((front*closing-lat*across)/(closing*closing+across*across||1),0,horizon);
      const miss=lat+across*t;
      const room=10*((n.look?.scale||1)+(o.look?.scale||1))+6+(n.umb>.5||o.umb>.5?9:0);
      const gap=Math.hypot(front-closing*t,miss);
      if(gap>room+5)continue;
      if(along>12 && Math.abs(across)<.44*along && front>room*.72){
        pace=Math.min(pace,clamp((along+2.5*(front-room-7))/(speed||1),.06,1));
        continue;
      }
      if(Math.abs(across)>24 && Math.abs(across)>Math.abs(along)*1.2){
        const eta=front/(speed||1),theirEta=-lat/across;
        if(theirEta>=0 && (eta>theirEta+.09 || Math.abs(eta-theirEta)<=.09 && n.seed>o.seed)){
          pace=Math.min(pace,clamp((front-room*.88)/((theirEta+.36)*(speed||1)),0,1));
          continue;
        }
        if(front>room)continue;
      }
      const risk=clamp(1-gap/(room+6),0,1)*clamp(1.42-t/horizon,.35,1);
      if(risk>weight){
        weight=risk;
        side=(n.yieldT?n.yieldSide:lat>5?-1:1)*clamp(.26+1.12*risk,0,1);
      }
      pace=Math.min(pace,clamp((front+Math.abs(lat)-room*.62)/room,.10,1));
    }
  }
  // 眼前看得见的污迹全部主动绕行（清理者除外）；连扁平旧污迹也要避开。
  if(n.state==='walk' && !isCleaningPoop(n) && n.fear<.4 && G.poops.length){
    for(const p of G.poops){
      if(p.floor!==n.floor || p.deckY!=null || p.debris || p.expired || p.rail)continue;
      const x=p.x-n.x,y=p.y-n.y,front=x*dx+y*dy,lat=y*dx-x*dy;
      if(front<-12 || front>98 || Math.abs(lat)>46 || !lineOfSight(n.x,n.y,p.x,p.y))continue;
      side=(n.yieldT?n.yieldSide:lat>0?-1:1)*1.18;
      if(!n.attention)npcLook(n,p.x,p.y,.53,.42);
      n.stinkUntil=Math.max(n.stinkUntil||0,G.t+.65);
      n.stinkFrom={x:p.x,y:p.y};
      pace=Math.min(pace,.68);
      break;
    }
  }
  // 看见花枝鼠的人从旁边绕过去，离得越近让得越开。
  if(n.state==='walk' && !npcAdoresHero() && (n.seenT>0||n.seesRat) && !n.persona.oblivious &&
     n.floor===G.floor && rat.hidden<=0 && !G.inPipe && !G.inHole){
    const x=rat.x-n.x,y=rat.y-n.y,front=x*dx+y*dy,lat=y*dx-x*dy;
    const room=n.persona.key==='cold'?34:n.kind==='kid'?42:58;
    if(front>-12 && front<room+64 && Math.abs(lat)<room){
      side=(n.yieldT?n.yieldSide:lat>0?-1:1)*clamp(1.32-Math.abs(lat)/room,.55,1.32);
      pace=Math.min(pace,front<room*.6?.32:.72);
    }
  }
  if(n.state==='walk'&&n.stinkUntil>G.t&&n.stinkFrom&&!side){
    const x=n.stinkFrom.x-n.x,y=n.stinkFrom.y-n.y;
    if(x*dx+y*dy>-8){
      side=(n.yieldT?n.yieldSide:x*rightX+y*rightY>0?-1:1)*1.14;
      pace=Math.min(pace,.68);
    }
  }
  if(side){
    const free=s=>npcPassable(n.x+(dx*pace+rightX*s)*18,n.y+(dy*pace+rightY*s)*18);
    if(!free(side)){
      if(!n.yieldT && free(-side))side=-side;
      else{side=0;pace=Math.min(pace,.14);}
    }
    if(side){
      n.yieldSide=Math.sign(side);n.yieldT=.38;
      n.shoulder=side;
    }
  }
  const k=1/Math.max(1,Math.hypot(pace,side));
  return {x:(dx*pace+rightX*side)*k,y:(dy*pace+rightY*side)*k};
}

function npcFollowPath(n,dt,speed){
  while(n.path.length && dist(n.x,n.y,n.path[0].x,n.path[0].y)<(n.path.length>1?12:6))n.path.shift();
  const p=n.path[0];
  if(!p){n.vx*=Math.exp(-10*dt);n.vy*=Math.exp(-10*dt);return;}
  const dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy)||1;
  let ux=dx/d,uy=dy/d;
  const next=n.path[1];
  if(!next)speed=Math.min(speed,Math.sqrt(420*d));
  else if(d<46){
    const x=next.x-p.x,y=next.y-p.y,size=Math.hypot(x,y)||1;
    const bend=Math.atan2(ux*y-uy*x,ux*x+uy*y);
    const amount=clamp(1-d/46,0,1);
    n.turnAhead=bend*amount;
    speed*=1-.48*amount*Math.min(1,Math.abs(bend));
    // 头先看向出口。只有内侧弧线也容得下身体才提前转弯。
    if(d<29 && Math.abs(bend)<2.35){
      const cut=Math.min(size,20*amount);
      const q={x:p.x+x/size*cut,y:p.y+y/size*cut};
      if(npcClearPath(n,q)){
        const r=Math.hypot(q.x-n.x,q.y-n.y)||1;
        ux=(q.x-n.x)/r;uy=(q.y-n.y)/r;
      }
    }
  }
  if((n.walkSpeed||0)<13 && n.state==='walk' && ux*Math.cos(n.ang)+uy*Math.sin(n.ang)<-.3){
    const turn=Math.atan2(uy,ux)-n.ang;
    n.ang+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-7*dt));
    speed=Math.min(speed,9);
  }
  const want=npcMakeRoom(n,ux,uy,speed);
  const k=1-Math.exp(-7.5*dt);
  n.vx+=(want.x*speed-n.vx)*k;
  n.vy+=(want.y*speed-n.vy)*k;
}

/* 先找确实存在的对侧落脚点。马路过宽、前方是围墙或水面就沿街继续走。 */
function npcCrossDir(n){
  if(isRoadPoint(n.x,n.y) || Math.random()>.43)return null;
  const cx=Math.floor(n.x/TILE),cy=Math.floor(n.y/TILE);
  for(const [x,y] of DIRV){
    if(!isRoadCell(cx+x,cy+y))continue;
    for(let i=1;i<=9;i++){
      const a=cx+i*x,b=cy+i*y,tx=(a+.5)*TILE,ty=(b+.5)*TILE;
      if(isBlockedAt(tx,ty,12))break;
      if(isRoadCell(a,b))continue;
      if(!['y','c','z','a','g'].includes(tileFloorKindStatic(a,b)) || !npcPassable(tx,ty))break;
      return {x,y,tx,ty,committed:false};
    }
  }
  return null;
}

// 预测人车在同一时段的最近距离，旧城和弯道车辆使用相同单位。桥面与
// 桥下互不干扰。过街前等待空档，已经进入车道后继续走到对面。
function npcCrossingBusy(x,y,tx,ty,speed,height=0){
  const duration=Math.hypot(tx-x,ty-y)/speed;
  if(!duration)return false;
  const vx=(tx-x)/duration,vy=(ty-y)/duration;
  function conflict(cx,cy,ux,uy,v,w,h){
    const rx=x-cx,ry=y-cy,dx=vx-ux*v,dy=vy-uy*v;
    if(Math.abs(rx)>v*duration+w+400 || Math.abs(ry)>v*duration+w+400)return false;
    const t=clamp(-(rx*dx+ry*dy)/(dx*dx+dy*dy||1),0,duration);
    const a=rx+dx*t,b=ry+dy*t;
    return Math.abs(a*ux+b*uy)<w*.5+17+v*.32 && Math.abs(a*uy-b*ux)<h*.5+21;
  }
  for(const c of G.cars){
    const [ux,uy]=c.turnYaw==null?DIRV[c.dir]:[Math.sin(c.turnYaw),Math.cos(c.turnYaw)];
    if(conflict(c.x,c.y,ux,uy,c.crashed?0:c.speed,c.w,c.h))return true;
  }
  const searchRad=Math.hypot(tx-x,ty-y)/TILE+Math.max(22,duration*13);
  return typeof CL3!=='undefined' && !!CL3.crossingBusy?.(conflict, x/TILE, y/TILE, searchRad, height);
}
function npcCrossDanger(n){
  for(const c of G.cars||[]){
    if(c.crashed || !(c.speed>95))continue;
    const [ux,uy]=c.turnYaw==null?DIRV[c.dir]:[Math.sin(c.turnYaw),Math.cos(c.turnYaw)];
    const rx=n.x-c.x,ry=n.y-c.y,along=rx*ux+ry*uy,lat=Math.abs(rx*uy-ry*ux);
    if((c.skid>0 || c.speed>130) && along>-20 && along<Math.max(150,c.speed*1.35) && lat<(c.h||24)*.6+44)return true;
  }
  if(!G.inBuilding && typeof CL3!=='undefined' && CL3.eachCarNear){
    let danger=false;
    const nh=n.deckY ?? (typeof CITY3D!=='undefined' && CITY3D.walkHeightAt?.(n.x/TILE,n.y/TILE)) ?? 0;
    CL3.eachCarNear(n.x/TILE,n.y/TILE,9,p=>{
      if(danger || p.crashed || !(p.speed>95) || Math.abs((p.ref?.y||0)-nh)>1.25)return;
      const yaw=p.ref?.yaw||0,ux=Math.sin(yaw),uy=Math.cos(yaw);
      const rx=n.x-p.x,ry=n.y-p.y,along=rx*ux+ry*uy,lat=Math.abs(rx*uy-ry*ux);
      if(((p.ref?.effect?.skid||0)>0 || p.speed>130) && along>-20 && along<Math.max(150,p.speed*1.35) && lat<64)danger=true;
    });
    if(danger)return true;
  }
  return false;
}
function npcCross(n,dt){
  const d=n.crossDir;
  if(!d){n.state='walk';n.t=0;return;}
  let speed=Math.max(59,n.def.speed*1.13*(n.persona.speedK||1));
  const dx=d.tx-n.x,dy=d.ty-n.y,remaining=Math.hypot(dx,dy);
  if(!d.committed){
    n.crossWait+=dt;
    n.vx*=Math.exp(-14*dt);n.vy*=Math.exp(-14*dt);
    n.lookBoth=Math.sin(n.crossWait*5);
    const nh=n.deckY ?? (typeof CITY3D!=='undefined' && CITY3D.walkHeightAt?.(n.x/TILE,n.y/TILE)) ?? 0;
    if(n.crossWait>.53 && !npcCrossingBusy(n.x,n.y,d.tx,d.ty,speed,nh))d.committed=true;
  }else{
    n.lookBoth=0;
    if(npcCrossDanger(n)){
      n.avoidingHazard=true;
      speed=Math.min(172,Math.max(speed*1.65,155));
      if(!d.warned){
        d.warned=true;
        const txt=pick(['小心车！','快闪开！','哇，慢点开！']);
        n.bubble={txt,life:1.5,max:1.5};
        if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,txt,'panic');
      }
    }
    const pace=Math.min(speed,Math.sqrt(650*remaining))/(remaining||1);
    const k=1-Math.exp(-10*dt);
    n.vx+=(dx*pace-n.vx)*k;n.vy+=(dy*pace-n.vy)*k;
  }
  if(remaining<10 || (!d.committed && n.crossWait>5) || n.t>14 || n.fear>1){
    n.state=n.fear>1?'flee':'walk';n.t=0;n.crossDir=null;n.lookBoth=0;n.path=[];n.pathT=0;
  }
}

function nearestPoopTo(x, y, r, floor=0){
  let best = null, bd = r;
  for (const p of G.poops){
    if (p.floor !== floor || p.debris || p.expired || p.deckY!=null) continue;
    if (floor === 0 && !G.inBuilding && isRoadPoint(p.x, p.y)) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd){ bd = d; best = p; }
  }
  return best;
}

function npcFaceRat(n, dt){
  if(!n.seenT)return;
  const da=Math.atan2(n.lastY-n.y,n.lastX-n.x)-n.ang;
  n.ang+=Math.atan2(Math.sin(da),Math.cos(da))*(1-Math.exp(-7*dt));
}

/* 附近有几个已经慌了的（HUD / 计分用） */
function npcPanicCount(){
  let c = 0;
  for (const n of G.npcs || []) if (!n.dead && n.mood >= 2) c++;
  return c;
}
