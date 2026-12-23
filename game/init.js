/* =========================================================
   init —— 开局 / 重置
   ========================================================= */

function reset(){
  ROOFS3.reset();
  if (typeof CITYPLAY!=='undefined') CITYPLAY.reset();
  resize();
  buildGround();
  buildAttic();

  G.running = true; G.over = false; G.t = 0; G.time = CFG.totalTime;
  G.score = 0; G.lives = CFG.lives;
  G.combo = 0; G.comboT = 0; G.maxCombo = 0;
  G.chain = 0; G.chainT = 0; G.bestChain = 0;
  G.total = 0; G.slips = 0; G.chaos = 0;
  G.questsDone = 0; G.questHold = 0;
  G.floor = 0;
  G.poops.length = 0; G.foods.length = 0; G.cats.length = 0; G.items.length = 0;
  G.cars.length = 0;
  G.parts.length = 0; G.texts.length = 0; G.rings.length = 0;
  G.noise = 0; G.lamp = 0; G.lampOn = false; G.lampGlow = 0;
  G.mess = 0; G.messGrow = 0;

  Burrow.reset();
  G.inPipe = false; G.pipe = G.fall = null;
  G.tvT = 0; G.washT = 0; G.quietT = 0; G.lampBoost = 0;
  G.hitStop = 0; G.chainBonus = 0; G.pops.length = 0;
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
  try{ if (typeof WX !== 'undefined' && WX && WX.reset) WX.reset(); }catch(e){}
  G.npcs = [];
  G.npcHits = 0;
  G.carSlips = 0; G.carCrashes = 0;
  G.ownerCatches = 0; G.ownerSlips = 0;
  G.catHits = 0; G.ownerHits = 0; G.npcStartles = 0;
  G.npcSlips = 0; G.npcSteals = 0; G.npcHitsMine = 0; G.crowdPeak = 0; G.npcPanics = 0; G.npcMops = 0;
  G.npcSpreadT = 0;
  G.livedTime = 0; G.deathBy = '';
  if (typeof PURSUIT !== 'undefined'){
    G.time=0; G.lives=1; G.quest=null;
    PURSUIT.reset();
    Casebook.reset();Senses.reset();Response3.reset();
  }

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

  if (!G.pursuit) buildCats();

  buildSources();
  buildItems();
  buildNPCs();

  cam.x = rat.x - VW/cam.zoom*0.5;
  cam.y = rat.y - VH/cam.zoom*0.5;
  clampCam();

  el('over').classList.remove('on');
  const hintEl = el('hint');
  if (hintEl) hintEl.style.opacity = '1';
  lastHud = '';
  hud();
}

function makeCat(id, tx, ty, floor){
  const def = CATS[id];
  const c = {
    id, def, floor,
    x: tx*TILE, y: ty*TILE, vx:0, vy:0, ang:0,
    state:'patrol', stun:0, chaos:0, lost:0, alert:0,
    path:[], pathT:0, tx:tx, ty:ty, bob:Math.random()*TAU,
    stuck:0, sit:0, idx:G.pursuit ? ++G.pursuit.catSerial : id,
    slideT:0, slideVX:0, slideVY:0, slideHits:0,
    /* 猫有自己的地盘：它只在这一片转，不追到天边 */
    home: { x: tx*TILE, y: ty*TILE },
    roamR: rnd(260, 460)
  };
  return c;
}

function spawnCat(id, tx, ty, floor){
  const c=makeCat(id,tx,ty,floor);
  unstick(c, 13);
  G.cats.push(c);
  return c;
}

/* =========================================================
   放猫
   ---------------------------------------------------------
   以前全城只有三只：一只在起点屋子里、两只在阁楼。
   玩家在街区里跑半小时也撞不上一只，完全没压力。

   现在的分布：
     · 每户住宅里一只（贴着人家的床/沙发，进院子就有风险）
     · 自己家里两只（一只客厅、一只楼上）
     · 街上 5 只，撒在人行道和公园
     · 某个街区如果特别"空"，补一只过去
   ========================================================= */
function buildCats(){
  G.cats.length = 0;
  const kinds = Object.keys(CATS);
  let k = 0;
  const nextKind = () => kinds[(k++) % kinds.length];

  /* ---- 自己家：楼下两只、楼上两只 ---- */
  spawnCat('orange', HX(24.5), HY(10.5), 0);
  spawnCat('kitten', HX(20.5), HY(13.5), 0);
  spawnCat('black',  HX(22.5), HY(12.5), 1);
  spawnCat('tabby',  HX(6.5),  HY(3.5),  1);

  /* ---- 每户住宅放一只，位置在客厅/床边附近 ---- */
  for (const r of RESIDENCES){
    if (G.cats.length >= CAT_POP.maxTotal) break;
    // 在房子内部找一个能站人的格子
    let spot = null;
    for (let tries=0; tries<40 && !spot; tries++){
      const tx = r.bx0 + 1 + Math.floor(Math.random() * Math.max(1, r.bx1 - r.bx0 - 1));
      const ty = r.by0 + 1 + Math.floor(Math.random() * Math.max(1, r.by1 - r.by0 - 1));
      if (tileFloorKindStatic(tx, ty) === '#') continue;
      if (isBlockedTileStatic(tx, ty)) continue;
      spot = { x: tx + 0.5, y: ty + 0.5 };
    }
    if (!spot) continue;
    spawnCat(nextKind(), spot.x, spot.y, 0);
  }

  /* ---- 街上：流浪猫。撒在人行道和公园，而且会一直换地盘 ---- */
  let placed = 0;
  for (let i=0; i<1200 && placed < CAT_POP.street; i++){
    if (G.cats.length >= CAT_POP.maxTotal) break;
    const rx = 2 + Math.floor(Math.random() * (COLS-4));
    const ry = 2 + Math.floor(Math.random() * (ROWS-4));
    const ch = tileFloorKindStatic(rx, ry);
    if (ch !== 'y' && ch !== 'z' && ch !== 'o') continue;
    if (isBlockedTileStatic(rx, ry)) continue;
    // 别放在出生点旁边（开局就给玩家一只猫贴脸）
    if (dist(rx*TILE, ry*TILE, HX(18)*TILE, HY(12)*TILE) < 300) continue;
    const c = spawnCat(nextKind(), rx, ry, 0);
    if (c){
      c.stray = true;              // 流浪猫：不受任何一户的地盘限制
      c.roamR = 1e9;
      c.wanderT = rnd(6, 16);
    }
    placed++;
  }
}

/* 流浪猫换地盘：隔一段时间挑一个新的目的地，横穿街区 */
function strayRoam(c, dt){
  if (!c.stray) return false;
  if (c.state === 'chase' || c.state === 'lured') return false;

  c.wanderT = (c.wanderT || 0) - dt;
  if (c.wanderT > 0 && c.path && c.path.length) return false;

  c.wanderT = rnd(8, 20);
  // 往玩家大致方向偏一点：让玩家真的会撞上它
  const toward = Math.random() < 0.45;
  let gx, gy;
  if (toward){
    const a = rnd(0, TAU), d = rnd(120, 420);
    gx = rat.x + Math.cos(a)*d;
    gy = rat.y + Math.sin(a)*d;
  } else {
    const f = pick(MAP[0].free);
    if (!f) return false;
    gx = f.x*TILE + TILE/2;
    gy = f.y*TILE + TILE/2;
  }
  c.home = { x: clamp(gx, 120, W-120), y: clamp(gy, 120, H-120) };
  c.roamR = 1e9;
  c.path = findPath(c.x, c.y, c.home.x, c.home.y, c.floor, true) || [];
  c.pathT = 0;
  return true;
}

/* 食物来源：坐标跟着新地图走 */
function buildSources(){
  SOURCES.length = 0;

  /* ---- 1) 地图上所有"能翻的容器"自动成为食物源 ----
     住宅的冰箱/橱柜、超市的货架/冰柜、商场的柜台……
     只要物件带 src 字段，就在它脚下生成一个可搜索点。
     这样每一家都有吃的，而不是只有起点那一栋。 */
  const walkObjs = (objs, floor) => {
    for (const o of objs){
      if (!o || o.broken) continue;
      // 街道和住宅模板分别生成桶，按最终落地的物件登记，保留已有库存配置。
      if (!o.src && ['trash','bin','dumpster'].includes(o.kind)){
        o.src = o.kind === 'bin' ? 'bin' : 'outdoorBin';
        o.stock ??= o.kind === 'dumpster' ? 8 : 3;
      }
      if (!o.src) continue;
      const cx = o.x + Math.floor(o.w/2);
      const cy = o.y + Math.floor(o.h/2);
      const stock=o.loot||PANTRY[o.kind]||DEFAULT_LOOT;
      SOURCES.push({
        obj: o, key: o.src,
        label: SOURCE_LABEL[o.kind] || '容器',
        floor,
        tx: cx, ty: cy,
        x: cx*TILE + TILE/2,
        y: cy*TILE + TILE/2,
        stock: o.stock || 6,
        per: [...stock],
        searchTime: 0.55,
        noise: 9,
        open: 0, searching: 0,
        loot: [...stock]
      });
    }
  };
  walkObjs(MAP[0].objs, 0);
  walkObjs(MAP[1].objs, 1);

  /* ---- 2) 一定有的几个"公共"来源（街上） ---- */
  const extras = [
    { key:'sewer', label:'排水口', floor:0, tx:4,  ty:25, stock:8,
      per:['glow','glow','milk','glow','cheese'], searchTime:0.46, noise:2, open:1 }
  ];
  for (const d of extras){
    SOURCES.push({ ...d,
      x: d.tx*TILE+TILE/2, y: d.ty*TILE+TILE/2,
      open: d.open || 0, searching: 0, loot:[...d.per] });
  }
}

const DEFAULT_LOOT = ['cheese','cheese','milk','chili','glow','cheese','milk'];
const PANTRY={
  trash:['cheese','milk','chili'],
  dumpster:['cheese','milk','chili','fish','glow','rice','coffee','milk'],
  fridge:['milk','fish','soda','chili','ice','durian'],
  freezer:['ice','milk','glow','soda','fish','chili'],
  coffee:['banana','coffee','durian','rainbow','glow','rice'],
  cabinet:['chili','rice','cheese','coffee','milk','rainbow'],
  jar:['fish','chili','rice','cheese','glow','fish'],
  desk:['coffee','cheese','milk','glow','rice','chili']
};

/* 容器类型 → 显示名 */
const SOURCE_LABEL = {
  trash:'垃圾桶', dumpster:'街边垃圾箱',
  fridge: '冰箱', cabinet: '橱柜', bin: '垃圾桶', desk: '抽屉',
  shelf: '货架', freezer: '冰柜', counter2: '柜台', island: '料理台',
  coffee: '果盘', garden: '花池', atticShelf: '旧书架', atticChest: '旧衣柜',
  jar: '腌菜罐', trunk: '旧木箱', gutter: '排水沟',
  /* 下面这几个以前没写，界面上直接显示成"容器" —— 名字对不上物件。 */
  bookshelf: '书架', counter: '料理台', washer: '洗衣机',
  nightstand: '床头柜', boxes: '纸箱', crate: '木箱',
  toybox: '玩具箱', deskL: '书桌', sideboard: '边柜', shoerack: '鞋柜',
  stove: '灶台', tub: '浴缸', bins: '垃圾桶'
};

/* 道具 */
function buildItems(){
  G.items.length = 0;
  const defs = [
    // 一层
    { id:'fan',     name:'落地扇',   verb:'打开落地扇', floor:0, tx:HX(25), ty:HY(12), hint:'吹一阵，把猫推远' },
    { id:'toy',     name:'玩具鼠',   verb:'按响玩具鼠', floor:0, tx:HX(5),  ty:HY(6),  hint:'吱吱叫，把猫引过去' },
    { id:'can',     name:'猫罐头',   verb:'打开猫罐头', floor:0, tx:HX(20), ty:HY(3),  hint:'开一罐，掉出吃的' },
    { id:'box',     name:'纸箱',     verb:'钻进纸箱',   floor:0, tx:HX(2),  ty:HY(17), hint:'钻进去，猫看不见你' },
    { id:'yarn',    name:'毛线球',   verb:'拨动毛线球', floor:0, tx:HX(16), ty:HY(13), hint:'猫会盯着它发呆' },
    { id:'slipper', name:'拖鞋',     verb:'踢飞拖鞋',   floor:0, tx:HX(11), ty:HY(3),  hint:'踢出去，声音很大' },
    { id:'remote',  name:'遥控器',   verb:'按遥控器',   floor:0, tx:HX(19), ty:HY(9),  hint:'电视一开，屋里变亮' },
    { id:'bucket',  name:'水桶',     verb:'踢翻水桶',   floor:0, tx:HX(4),  ty:HY(10), hint:'踢翻，冲淡地上的味道' },
    { id:'pot',     name:'汤锅',     verb:'敲响汤锅',   floor:0, tx:HX(17), ty:HY(5),  hint:'锅盖一响，猫先愣一下' },
    { id:'boots',   name:'雨靴',     verb:'钻进雨靴',   floor:0, tx:HX(5),  ty:HY(13), hint:'踩进去，动静小一半' },
    { id:'pfan',    name:'遮阳伞',   verb:'撑开遮阳伞', floor:0, tx:HX(14), ty:HY(16), hint:'支起来挡一段视线' },
    // 二层
    { id:'fan2',    name:'老吊扇',   verb:'打开老吊扇', floor:1, tx:HX(6),  ty:HY(6),  hint:'转起来，灰都飞了' },
    { id:'box2',    name:'旧木箱',   verb:'钻进旧木箱', floor:1, tx:HX(10), ty:HY(5),  hint:'钻进去，猫看不见你' },
    { id:'can2',    name:'饼干盒',   verb:'打开饼干盒', floor:1, tx:HX(18), ty:HY(2),  hint:'开一盒，掉出吃的' },
    { id:'lamp2',   name:'煤油灯',   verb:'点亮煤油灯', floor:1, tx:HX(2),  ty:HY(13), hint:'点亮，猫怕光' },
    { id:'clock',   name:'老座钟',   verb:'敲响老座钟', floor:1, tx:HX(10), ty:HY(3),  hint:'敲一声，把猫引过来' },
    { id:'bell',    name:'风铃',     verb:'摇响风铃',   floor:1, tx:HX(19), ty:HY(3),  hint:'响一下，猫会竖起耳朵' }
  ];
  for (const d of defs){
    G.items.push({ ...d, x:d.tx*TILE+TILE/2, y:d.ty*TILE+TILE/2, cd:0, flash:0, state:0 });
  }
}

/* 打开一个容器翻一份出来 */
function searchSource(src){
  if (!src || src.searching > 0) return false;
  if (src.stock <= 0){ note(src.label + ' 空了'); return false; }

  src.searching = src.searchTime;
  src.open = 1;
  src.noiseK = src.noise;
  addText(src.x, src.y - 30, '翻' + src.label + '…', '#d8c8a8', 12);
  sfx.click();
  return true;
}

/* 翻完，真正掉一份出来 */
function finishSearch(src){
  src.searching = 0;
  if (src.stock <= 0){ note(src.label + ' 空了'); return; }
  let bx = src.x, by = src.y, ok = false;
  for (let k=0;k<28;k++){
    const a = rnd(0, TAU), d = rnd(44, 78);
    const x = src.x + Math.cos(a)*d, y = src.y + Math.sin(a)*d + 8;
    if (isBlockedAt(x, y, 12) || (src.city && !lineOfSight(rat.x,rat.y,x,y))) continue;
    if (dist(x, y, rat.x, rat.y) < 34) continue;
    bx = x; by = y; ok = true; break;
  }
  if (!ok){
    for (let k=0;k<24;k++){
      const a = rnd(0, TAU), d = rnd(30, 56);
      const x = src.x + Math.cos(a)*d, y = src.y + Math.sin(a)*d + 12;
      if (!isBlockedAt(x, y, 12) && (!src.city || lineOfSight(rat.x,rat.y,x,y))){ bx = x; by = y; ok = true; break; }
    }
  }
  if (!ok){ note('这里放不下'); return; }
  src.stock--;
  Casebook.event('find',src);
  if(src.obj?.kind==='coffee')window.TideDynamics?.fruit();
  const type = src.loot.length ? src.loot.shift() : pick(src.per?.length?src.per:DEFAULT_LOOT);
  if (src.city) questTick('citysearch',1);

  const food={ x:bx, y:by, type, floor:src.floor, born:0, pop:0, seed:Math.random()*TAU };
  G.foods.push(food);
  G.evt?.onSearch?.(food,src);
  addNoise(src.noiseK || 8, src.x, src.y);
  ring(bx, by, FOOD[type].hex, 5, 30, 0.35);
  sfx.click();
  if (src.stock === 0) addText(src.x, src.y-46, '见底了', '#9c9080', 11);
}
