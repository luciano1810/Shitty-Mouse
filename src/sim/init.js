// 仅重置本局的数据。地图与系统实例由应用准备，原有数组引用留给当前场景的持有者。
function resetSimulation(burrow,weather){
  G.running = true; G.over = false; G.t = 0; G.time = 0; G.lives = 1;
  G.combo = 0; G.comboT = 0; G.maxCombo = 0;
  G.chain = 0; G.chainT = 0; G.bestChain = 0;
  G.total = 0; G.slips = 0; G.chaos = 0;
  G.questsDone = 0; G.questHold = 0;
  G.floor = 0;
  G.poops.length = 0; G.foods.length = 0; G.cats.length = 0;
  G.cars.length = 0;
  G.parts.length = 0; G.texts.length = 0; G.rings.length = 0;
  G.surfaceNoise.length = 0; G.lamp = 0; G.lampOn = false; G.lampGlow = 0;
  G.mess = 0; G.messGrow = 0;

  burrow.reset();
  G.fall=null;
  G.tvT = 0; G.washT = 0; G.quietT = 0; G.lampBoost = 0;
  G.slowLeft=G.slowLock=0;G.actionRate=1;
  G.hitStop = 0; G.chainBonus = 0;
  G.shake = 0; G.shakeT = 0; G.flash = 0;
  G.evt = null; G.evtT = 0; G.evtNext = rnd(9,14);

  G.fires = [];
  G.fireCount = 0; G.fireGlow = 0;
  G.broken = 0; G.wallsBroken = 0; G.carExplodes = 0;
  G.wallHp = {};
  /* 混沌系统：火/爆炸/播报/碎片都要在重开时清干净 */
  G.killfeed.length = 0; G.debris.length = 0;
  G.blasts.length = 0;
  G.incidentSequence=G.fireContactT=0;
  G.chaosKills = 0; G.chaosLevel = 0; G.chaosLevelF = 0;
  weather.reset();
  G.npcs = [];
  G.npcHits = 0;
  G.carSlips = 0; G.carCrashes = 0;
  G.ownerCatches = 0; G.ownerSlips = 0;
  G.catHits = 0; G.ownerHits = 0; G.npcStartles = 0;
  G.npcSlips = 0; G.npcSteals = 0; G.npcHitsMine = 0; G.crowdPeak = 0; G.npcPanics = 0; G.npcMops = 0;
  G._npcTick = G.npcSpreadT = G._ownerTick = 0;
  G.wokeHouse = null;
  G.livedTime = 0; G.deathBy = '';
  G.quest=null;
}

function placeHouseholds(){
  G.owners = [];
  for (const r of RESIDENCES){
    const ow = makeOwner(
      (r.bed.x + 0.5)*TILE,
      (r.bed.y + 0.5)*TILE,
      r.id,
      { x0:r.bx0, y0:r.by0, x1:r.bx1, y1:r.by1 }
    );
    // 用户型设计里定好的名字，别再按 id 轮 OWNER_NAMES
    if (r.ownerName) ow.name = r.ownerName;
    if (r.who) ow.houseLabel = r.who;
    G.owners.push(ow);
  }
  /* 出生点这栋房子（左上角那块地）也要有一位主人。
     床在局部坐标 (1,1)，w4 h3；睡在床南侧。 */
  {
    const hx = HX(1) + 2, hy = HY(1) + 3;
    const home = makeOwner((hx + 0.5)*TILE, (hy + 0.5)*TILE, 99, {
      x0: HOUSE.dx, y0: HOUSE.dy,
      x1: HOUSE.dx + HOUSE.iw, y1: HOUSE.dy + HOUSE.ih
    });
    home.name = '房东';
    home.homeLandlord=true;
    home.houseLabel = '你自己的窝';
    G.owners.push(home);
  }
  G.owner = G.owners[0];   // 兼容旧代码里对"最近的那个主人"的引用
}

function resetPlayer(){
  // 出生在客厅正对电视的位置，开局视线自然落在电视、茶几果盘与扫地机上
  rat.x = HX(20.0)*TILE; rat.y = HY(12.2)*TILE;
  rat.vx = rat.vy = 0; rat.ang = -Math.PI * 0.5;
  rat.cd = 0; rat.inv = 2.2; rat.bob = rat.stepT = 0;
  rat.gut = CFG.gutStart; rat.stamina = CFG.staminaMax;
  rat.sprinting = false;
  rat.dashT = 0; rat.dashCd = 0; rat.charging = false; rat.charge = 0;
  rat.chargeSrc=null;rat.spray=rat.poopTrail=null;rat.leakCd=G.drips=0;
  rat.still = 0; rat.hidden = 0; rat.slipT = 0; rat.smashCool = 0; rat.deck = null;
  rat.bitePending = rat.bite = rat.roadPass = rat.pushed = null;
  rat.slack = 0; rat.tired = 0; rat.dazed = 0;
  rat.prankLift=0; rat.windowCat=null;
  rat.jumpY=0; rat.jumpVy=0; rat.jumpBuf=0; rat.coyoteT=0; rat.glideT=0; rat.landSquash=0; rat.airPoops=0;
  playerSupport(); rat.underCar=null;
  rat.carFling=null; rat.carBatteredUntil=0; rat.carHitGraceUntil=0; rat.carHitBy=null;
  rat.gutTypes = ['cheese'];
  rat.pouch=0;rat.usedPouchUntil=-1;
  rat.trail = [];
}
