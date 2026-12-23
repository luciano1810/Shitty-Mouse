/* =========================================================
   init —— 开局 / 重置
   ========================================================= */

function reset(){
  ROOFS3.reset();
  WorldManager.reset();
  resizeListeningArea();
  buildGround();
  buildAttic();

  G.running = true; G.over = false; G.t = 0; G.time = 0; G.lives = 1;
  G.combo = 0; G.comboT = 0; G.maxCombo = 0;
  G.chain = 0; G.chainT = 0; G.bestChain = 0;
  G.total = 0; G.slips = 0; G.chaos = 0;
  G.questsDone = 0; G.questHold = 0;
  G.floor = 0;
  G.poops.length = 0; G.foods.length = 0; G.cats.length = 0;
  G.cars.length = 0;
  G.parts.length = 0; G.texts.length = 0; G.rings.length = 0;
  G.noise = 0; G.lamp = 0; G.lampOn = false; G.lampGlow = 0;
  G.mess = 0; G.messGrow = 0;

  Burrow.reset();
  G.inPipe = false; G.pipe = G.fall = null;
  G.tvT = 0; G.washT = 0; G.quietT = 0; G.lampBoost = 0;
  G.hitStop = 0; G.chainBonus = 0;
  G.shake = 0; G.shakeT = 0; G.flash = 0;
  G.evt = null; G.evtT = 0; G.evtNext = rnd(9,14); clearEventState();

  G.fires = [];
  G.fireCount = 0; G.fireGlow = 0;
  G.broken = 0; G.wallsBroken = 0; G.carExplodes = 0;
  G.wallHp = {};
  /* 混沌系统：火/爆炸/播报/碎片都要在重开时清干净 */
  G.killfeed.length = 0; G.news.length = 0; G.debris.length = 0;
  G.scorch.length = 0; G.blasts.length = 0;
  G.chaosKills = 0; G.chaosLevel = 0; G.chaosLevelF = 0;
  WX.reset();
  G.npcs = [];
  G.npcHits = 0;
  G.carSlips = 0; G.carCrashes = 0;
  G.ownerCatches = 0; G.ownerSlips = 0;
  G.catHits = 0; G.ownerHits = 0; G.npcStartles = 0;
  G.npcSlips = 0; G.npcSteals = 0; G.npcHitsMine = 0; G.crowdPeak = 0; G.npcPanics = 0; G.npcMops = 0;
  G._npcTick = G.npcSpreadT = 0;
  G.livedTime = 0; G.deathBy = '';
  G.quest=null;
  PURSUIT.reset();
  Casebook.reset();Senses.reset();Response3.reset();

  /* 每家一个主人：自己家就是他的床，他在那儿睡。
     ---------------------------------------------------------
     以前这里只遍历 RESIDENCES（邻居家），出生点那栋是
     buildHouseGround 单独生成的，不在这个列表里 —— 所以
     玩家所在的房子里永远没有主人。现在补上它。 */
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
    home.houseLabel = '你自己的窝';
    G.owners.push(home);
  }

  // 兜底：极端情况下至少有一个
  if (!G.owners.length){
    G.owners.push(makeOwner(HX(3)*TILE, HY(2.2)*TILE, 0));
  }
  G.owner = G.owners[0];   // 兼容旧代码里对"最近的那个主人"的引用

  // 出生在客厅正对电视的位置，开局视线自然落在电视、茶几果盘与扫地机上
  rat.x = HX(20.0)*TILE; rat.y = HY(12.2)*TILE;
  rat.vx = rat.vy = 0; rat.ang = -Math.PI * 0.5;
  rat.cd = 0; rat.inv = 1.4; rat.bob = 0;
  rat.gut = CFG.gutStart; rat.stamina = CFG.staminaMax;
  rat.sprinting = false;
  rat.dashT = 0; rat.dashCd = 0; rat.charging = false; rat.charge = 0;
  rat.chargeSrc=null;rat.spray=rat.poopTrail=null;rat.leakCd=G.drips=0;
  rat.still = 0; rat.hidden = 0; rat.slipT = 0; rat.smashCool = 0; rat.deck = null;
  rat.roadPass = rat.pushed = null;
  rat.slack = 0; rat.tired = 0; rat.dazed = 0;
  rat.prankLift=0; rat.windowCat=null;
  rat.jumpY=0; rat.jumpVy=0; rat.jumpBuf=0; rat.coyoteT=0; rat.glideT=0; rat.landSquash=0; rat.airPoops=0;
  rat.onCar=false; rat.rideCar=null; rat.carTopY=0; rat.underCar=null;
  rat.carFling=null; rat.carBatteredUntil=0; rat.carHitGraceUntil=0; rat.carHitBy=null;
  rat.gutTypes = ['cheese'];
  rat.pouch=0;rat.usedPouchUntil=-1;
  rat.trail = [];

  buildSources();
  Equipment.reset();
  buildNPCs();

  CrowdArea.reset();
  hud();
}
