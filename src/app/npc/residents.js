/* 重生：燃烧 / 抛飞 / 死亡痕迹全部清掉，换一条街重新走 */
let _legacyFreeSrc = null, _legacyFreeSpots = null;
function legacyRespawnSpots(){
  if (_legacyFreeSrc !== MAP[0].free){
    _legacyFreeSrc = MAP[0].free;
    const maxX = CITY3D.LEGACY.w - 3, maxY = CITY3D.LEGACY.h - 3;
    _legacyFreeSpots = MAP[0].free.filter(q =>
      q.x >= 2 && q.y >= 2 && q.x <= maxX && q.y <= maxY && !isRoadCell(q.x, q.y));
  }
  return _legacyFreeSpots.length ? _legacyFreeSpots : MAP[0].free;
}

// 重生与跨日换班共用步行状态复位。身份、记仇、物品和伤害由各自的生命周期管理。
function npcResetWalk(n){
  n.vx=n.vy=n.walkSpeed=n.restT=n.noticeCd=n.stalled=n.lookBoth=0;
  npcEndMeeting(n);
  n.attention=n.evidence=n.seenT=n.shoulder=n.yieldSide=n.yieldT=n.turnAhead=n.travel=0;
  n.gazeOffset=n.listening=n.unseen=0;
  n.seesRat=n.familiar=false;n.activity=null;n.interest=null;n.alarm=null;
  n.stepPhase=undefined;n.stepWeight=n.runMix=0;n.escapeT=0;n.restDuration=0;
  n.crossDir=null;
  n.backUntil=n.victimUntil=n.hopUntil=0;n.flop=n.complain=null;n.cameraman=false;
  n.state = 'walk'; n.t = 0; n.path = []; n.pathT = 0;
  n.seatMix = 0; n.mopTarget = null; n.mopT = 0;
  n.watchPt = null; n.watchSource = null; n.fleeGoal = null; n.fleeWait = false; n.shyT = 0;
  n.fear = 0; n.mood = 0; n.culpritT = 0; n.reactCd = 1.2;
}

function npcRespawn(n){
  if (!n) return;
  const inSight=(x,y)=>G.inBuilding ? actorInView(x,y) :
    Math.hypot(x-rat.x,y-rat.y)<12*TILE || CL3.inView(x/TILE,y/TILE);
  if(inSight(n.x,n.y)){n.deadT=.8;return;}
  if (n.ebikeTemp || n.eventTemp){
    NpcRoster.remove(G.npcs,n);
    return;
  }
  const door=n.skyline&&G.inBuilding?.building?.skyline===n.skyline&&n.shiftDoor;
  if(door){
    const near=o=>!o.dead&&Math.hypot(o.x-door.x,o.y-door.y)<.83*TILE;
    if(door.shiftVisible()||near(rat)||G.npcs.some(near)||CONTACT3.blocked(door.x,door.y,11,0,1.65)){
      n.deadT=.8;return;
    }
  }
  const spots=door?[{x:door.x/TILE-.5,y:door.y/TILE-.5}]:
    n.cityHome?[n.cityHome]:(!G.inBuilding?legacyRespawnSpots():MAP[0].free);
  let spot;
  for(let i=0;i<Math.min(60,spots.length);i++){
    const q=pick(spots);
    if(door||!isRoadCell(q.x,q.y) && !inSight((q.x+.5)*TILE,(q.y+.5)*TILE)){
      spot=q;break;
    }
  }
  if(!spot){n.deadT=1;return;}
  npcResetWalk(n);
  if(door){
    if(n.post?.seat)n.post.docked=false;
    n.deferShift=true;
  }
  n.dead = false;
  n.deadT = 0;
  n.deathAng = 0;
  n.deathKind = '';
  if (spot){ n.x = spot.x*TILE + TILE/2; n.y = spot.y*TILE + TILE/2; }
  n.grudge = 0;
  n.ratIncidentUntil=0;
  n.carries = !(door&&n.floorRole); n.dropped = false; n.carry = pick(['cheese','milk','chili','glow','coffee','rice','fish']);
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
