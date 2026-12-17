/* =========================================================
   house —— 房子（一楼 + 二楼）
   ---------------------------------------------------------
   房子只占街区网格里左上角那一块地（bi=0, bj=0）。
   内部用局部坐标画（1..33 / 1..15），再整体偏移 HOUSE.dx/dy，
   这样房子和街区其他部分互不干扰。

   一楼：两室两厅 + 南面院子 + 院墙（能撞开）
   二楼：同一套房间骨架 + 南面露台
   ========================================================= */

const ATTIC_GRID = [];
const ATTIC_OBJS = [];

/* 局部坐标 → 世界格 */
function HX(lx){ return HOUSE.dx + lx; }
function HY(ly){ return HOUSE.dy + ly; }

function buildHouseGround(g){
  /* ---- 外墙：北墙 + 西墙 ----
     街区最外一圈本来是人行道；房子要贴着自己的地界，
     先把北边一行、西边一列改回实心墙，房间再往内收一格。 */
  const wx0 = HX(0), wy0 = HY(0);
  const wx1 = HX(HOUSE.iw), wy1 = HY(17);
  for (let x = wx0; x <= wx1; x++) g[wy0][x] = '#';
  for (let y = wy0; y <= wy1; y++) g[y][wx0] = '#';

  /* ---- 房间 ---- */
  carve(g, HX(1),  HY(1),  11, 7, '.');    // 卧室
  carve(g, HX(13), HY(1),  12, 7, ',');    // 厨房
  carve(g, HX(1),  HY(9),  11, 6, '.');    // 盥洗走廊
  carve(g, HX(13), HY(9),  12, 6, ',');    // 客厅
  carve(g, HX(1),  HY(16), 32, 2, 'o');    // 院子（2 行，北/西墙各让出一格）

  const doors = [
    [12, 4, 1, 2, '.'], [5, 8, 2, 1, '.'], [17, 8, 2, 1, ','],
    [12, 11, 1, 2, ','], [5, 15, 2, 1, 'o'], [18, 15, 2, 1, ',']
  ];
  for (const d of doors) carve(g, HX(d[0]), HY(d[1]), d[2], d[3], d[4]);

  /* ---- 屋里的东西 ---- */
  const objs = [
    { kind:'bed',      x:HX(1),  y:HY(1),  w:4, h:3 },
    { kind:'wardrobe', x:HX(7),  y:HY(1),  w:3, h:1 },
    { kind:'desk',     x:HX(2),  y:HY(5),  w:2, h:1, src:'desk' },
    { kind:'rug',      x:HX(5),  y:HY(4),  w:3, h:2, solid:false },

    { kind:'counter',  x:HX(13), y:HY(1),  w:4, h:1 },
    { kind:'cabinet',  x:HX(18), y:HY(1),  w:2, h:1, src:'cabinet' },
    { kind:'fridge',   x:HX(22), y:HY(1),  w:2, h:2, src:'fridge' },
    { kind:'island',   x:HX(16), y:HY(4),  w:2, h:2 },

    { kind:'tub',      x:HX(1),  y:HY(9),  w:3, h:2 },
    { kind:'sink',     x:HX(9),  y:HY(9),  w:1, h:1 },
    { kind:'bin',      x:HX(9),  y:HY(13), w:1, h:1, src:'bin' },
    { kind:'stairs',   x:HX(3),  y:HY(12), w:1, h:2, solid:false, to:1, label:'上楼' },
    { kind:'pipe',     x:HX(6),  y:HY(11), w:1, h:1, solid:false, pair:'A', label:'管道' },

    { kind:'sofa',     x:HX(13), y:HY(9),  w:3, h:1 },
    { kind:'tv',       x:HX(19), y:HY(9),  w:2, h:1 },
    { kind:'coffee',   x:HX(16), y:HY(11), w:2, h:1, solid:false, src:'coffee' },
    { kind:'planter',  x:HX(23), y:HY(13), w:1, h:1 },
    { kind:'pipe',     x:HX(22), y:HY(13), w:1, h:1, solid:false, pair:'B', label:'管道' },

    /* ---- 院子 ---- */
    { kind:'hedge',    x:HX(2),  y:HY(16), w:2, h:1 },
    { kind:'planter',  x:HX(28), y:HY(16), w:2, h:1, breakable:true, hp:4 },
    { kind:'hole',     x:HX(25), y:HY(16), w:1, h:1, solid:false, label:'洞' },
    { kind:'garden',   x:HX(31), y:HY(16), w:2, h:1, src:'garden' },

    /* 院墙：能撞开，撞开就直通街面 */
    { kind:'fence', x:HX(1),  y:HY(17), w:1, h:1, breakable:true, hp:3 },
    { kind:'fence', x:HX(5),  y:HY(17), w:1, h:1, breakable:true, hp:3 },
    { kind:'fence', x:HX(12), y:HY(17), w:1, h:1, breakable:true, hp:3 },
    { kind:'fence', x:HX(19), y:HY(17), w:1, h:1, breakable:true, hp:3 },
    { kind:'fence', x:HX(24), y:HY(17), w:1, h:1, breakable:true, hp:3 },
    { kind:'fence', x:HX(30), y:HY(17), w:1, h:1, breakable:true, hp:3 },
    { kind:'barrel', x:HX(8),  y:HY(16), w:1, h:1, breakable:true, hp:4 },
    { kind:'crate',  x:HX(20), y:HY(16), w:2, h:2, breakable:true, hp:5 }
  ];

  for (const o of objs){
    o.floor = 0;
    if (o.breakable){ o.hp = o.hp || 3; o.maxHp = o.hp; o.broken = false; }
    // 记下原本的格子类型，打烂后还原
    const cx = clamp(o.x + (o.w>>1), 1, COLS-2);
    const cy = clamp(o.y + o.h, 1, ROWS-2);
    o.floorCh = g[cy] ? g[cy][cx] : '.';
    if (BLOCK.has(o.floorCh)) o.floorCh = '.';
    CITY_OBJS.push(o);
    if (o.solid !== false) markObj(g, o);
  }
}

function buildHouseAttic(g){
  const W33 = HOUSE.iw, H15 = HOUSE.ih;
  /* ---- 房间（二楼） ---- */
  carve(g, HX(1),  HY(1),  11, 7, 'w');    // 储藏间
  carve(g, HX(13), HY(1),  12, 7, 'b');    // 晾衣区
  carve(g, HX(1),  HY(9),  11, 6, '*');    // 过道
  carve(g, HX(13), HY(9),  12, 6, 'r');    // 阁楼卧室
  carve(g, HX(1),  HY(16), 33, 2, 't');    // 露台

  const doors = [
    [12, 4, 1, 2, 'w'], [5, 8, 2, 1, 'w'], [17, 8, 2, 1, 'b'],
    [12, 11, 1, 2, '*'], [5, 15, 2, 1, 't'], [18, 15, 2, 1, 't']
  ];
  for (const d of doors) carve(g, HX(d[0]), HY(d[1]), d[2], d[3], d[4]);

  const objs = [
    { kind:'atticShelf', x:HX(4), y:HY(3), w:1, h:1, solid:false, src:'atticShelf' },
    { kind:'boxes', x:HX(2),  y:HY(6),  w:2, h:1 },
    { kind:'crate', x:HX(9),  y:HY(2),  w:1, h:2, breakable:true, hp:4 },
    { kind:'junk',  x:HX(6),  y:HY(6),  w:2, h:1 },

    { kind:'beam',      x:HX(13), y:HY(3),  w:9, h:1, solid:false },
    { kind:'boxes',     x:HX(20), y:HY(5),  w:2, h:2 },   // 让开北侧那道横梁
    { kind:'atticChest',x:HX(15), y:HY(6),  w:1, h:1, solid:false, src:'atticChest' },
    { kind:'junk',      x:HX(18), y:HY(6),  w:2, h:1 },

    { kind:'stairs', x:HX(3),  y:HY(12), w:1, h:2, solid:false, to:0, label:'下楼' },
    { kind:'pipe',   x:HX(6),  y:HY(11), w:1, h:1, solid:false, pair:'A', label:'管道' },
    { kind:'pipe',   x:HX(22), y:HY(13), w:1, h:1, solid:false, pair:'B', label:'管道' },

    { kind:'bed',      x:HX(20), y:HY(10), w:4, h:3 },
    { kind:'wardrobe', x:HX(13), y:HY(10), w:2, h:1 },
    { kind:'table',    x:HX(17), y:HY(13), w:2, h:1 },
    { kind:'jar',      x:HX(23), y:HY(13), w:1, h:1, solid:false, src:'jar' },

    // 露台在世界行 20..21（TERRACE），南边第 22 行是街面：栏杆放 21
    { kind:'rail',      x:HX(1),  y:HY(17), w:33, h:1, solid:false },
    { kind:'planter',   x:HX(3),  y:HY(16), w:2, h:1, breakable:true, hp:4 },
    { kind:'beam',      x:HX(12), y:HY(16), w:8, h:1, solid:false },
    { kind:'crate',     x:HX(26), y:HY(16), w:2, h:1, breakable:true, hp:5 },  // 高度收成 1，避开y17的栏杆
    { kind:'trunk',     x:HX(31), y:HY(16), w:1, h:1, solid:false, src:'trunk' }
  ];

  for (const o of objs){
    o.floor = 1;
    if (o.breakable){ o.hp = o.hp || 3; o.maxHp = o.hp; o.broken = false; }
    const cx = clamp(o.x + (o.w>>1), 1, COLS-2);
    const cy = clamp(o.y + o.h, 1, ROWS-2);
    o.floorCh = g[cy] ? g[cy][cx] : '*';
    if (BLOCK.has(o.floorCh) || o.floorCh === 'V') o.floorCh = '*';
    ATTIC_OBJS.push(o);
    if (o.solid !== false) markObj(g, o);
  }

  // 把生成的网格交回去
  for (let y=0;y<ROWS;y++) ATTIC_GRID[y] = g[y];
}

/* =========================================================
   街区建筑：生成器
   ---------------------------------------------------------
   三种房子，布局完全不同：
     residence   住宅 —— 三个变体（一居 / 两居 / 带阳台小楼）
     supermarket 超市 —— 大卖场：货架成排、收银台、停车场
     mall        商场 —— 两层，中间挑空，一层卖场二层餐饮

   所有墙都是 '#'（可撞穿），门开在南侧对着马路。
   ========================================================= */

/* ---- 通用：画外墙 + 开南门 ---- */
function shell(g, bx0, by0, bx1, by1, floorCh, doorW){
  // 边界保护：地块太小就跳过，避免写到网格外
  bx0 = clamp(bx0, 2, COLS-3); bx1 = clamp(bx1, bx0+4, COLS-3);
  by0 = clamp(by0, 2, ROWS-3); by1 = clamp(by1, by0+4, ROWS-3);
  // 顺带把不存在的行补出来（ROWS 改大后旧数组可能短一截）
  for (let y=by0-1; y<=by1+1; y++){
    if (!g[y]) { g[y] = new Array(COLS).fill('#'); }
  }

  for (let x=bx0; x<=bx1; x++){ g[by0][x] = '#'; g[by1][x] = '#'; }
  for (let y=by0; y<=by1; y++){ g[y][bx0] = '#'; g[y][bx1] = '#'; }
  carve(g, bx0+1, by0+1, bx1-bx0-1, by1-by0-1, floorCh);

  const w = bx1 - bx0 + 1;
  const n = Math.max(1, Math.floor(w / doorW / 3));
  for (let k=0;k<n;k++){
    const dx = bx0 + 1 + Math.floor((k + 0.5) * (w - doorW - 1) / n);
    carve(g, dx, by1, doorW, 1, floorCh);
  }
}

/* ---- 内墙：带门洞 ---- */
function innerWallH(g, x0, x1, y, floorCh, gapAt, gapW){
  if (!g[y]) return;
  for (let x=Math.max(1,x0); x<=Math.min(COLS-2,x1); x++) g[y][x] = '#';
  if (gapAt !== undefined) carve(g, gapAt, y, gapW || 2, 1, floorCh);
}
function innerWallV(g, y0, y1, x, floorCh, gapAt, gapH){
  if (x < 1 || x > COLS-2) return;
  for (let y=Math.max(1,y0); y<=Math.min(ROWS-2,y1); y++){
    if (g[y]) g[y][x] = '#';
  }
  if (gapAt !== undefined) carve(g, x, gapAt, 1, gapH || 2, floorCh);
}

/* =========================================================
   住宅：全部手工设计（见 designs.js）
   ---------------------------------------------------------
   以前这里按 bi/bj 切两刀、按规则撒家具，所以"邻居家"看起来
   跟出生点那栋完全不是一个档次。现在每块住宅地对应一份
   写死的户型，品质和出生点那栋一致。
   ========================================================= */
function makeResidence(bi, bj, x0, y0, x1, y1){
  const g = CURRENT_GRID;
  const key = bi + ',' + bj;
  const D = RESIDENCE_DESIGNS[key];

  /* 户型声明的 size 是**内部**尺寸，外墙由这里外扩一格。
     （以前把户型直接贴在 shell() 的外框上，户型第一行地板正好
     盖掉北墙 —— 于是房间"没有墙、家具露到街上"。） */
  const iw = D ? D.size[0] : (x1 - x0 - 3);
  const ih = D ? D.size[1] : (y1 - y0 - 3);

  const bx0 = x0 + 1, by0 = y0 + 1;               // 外墙西北角
  const bx1 = Math.min(bx0 + iw + 1, x1 - 1);     // 外墙东南角
  const by1 = Math.min(by0 + ih + 1, y1 - 1);
  const w = bx1 - bx0 + 1, h = by1 - by0 + 1;
  if (w < 9 || h < 8) return;

  const ix0 = bx0 + 1, iy0 = by0 + 1;             // 内部西北角
  const ix1 = bx1 - 1, iy1 = by1 - 1;
  const realW = ix1 - ix0 + 1, realH = iy1 - iy0 + 1;

  /* ---- 外墙四面，里面先铺成室内底板 ---- */
  for (let x = bx0; x <= bx1; x++){ g[by0][x] = '#'; g[by1][x] = '#'; }
  for (let y = by0; y <= by1; y++){ g[y][bx0] = '#'; g[y][bx1] = '#'; }
  carve(g, ix0, iy0, realW, realH, 'c2');

  /* ---- 户型的房间 / 内墙 / 家具 / 内门 ---- */
  if (D) stampDesign(g, ix0, iy0, D);

  /* ---- 大门开在南墙：位置由户型指定（内部 x，宽 2） ---- */
  const fronts = (D && D.front && D.front.length) ? D.front : [3];
  const doorXs = [];
  for (const fx of fronts){
    if (fx < 0 || fx + 1 >= realW) continue;
    carve(g, ix0 + fx, by1, 2, 1, 'h2');
    doorXs.push(ix0 + fx);
  }
  if (!doorXs.length){
    const mid = ix0 + ((realW / 2) | 0) - 1;
    carve(g, mid, by1, 2, 1, 'h2');
    doorXs.push(mid);
  }

  /* 院子杂物：只放在房子南侧那一行空地（院子），
     并且避开大门正前方两格，不挡路。 */
  const yardY = by1 + 1;
  if (yardY <= ROWS - 2){
    const freeYard = [];
    for (let x = bx0; x <= bx1; x++){
      if (x < 1 || x > COLS - 2) continue;
      if (doorXs.some(dx => x === dx || x === dx + 1)) continue;
      if (g[yardY][x] === '#' || g[yardY][x] === 'X') continue;
      freeYard.push(x);
    }
    if (freeYard.length >= 2){
      addProp('barrel', freeYard[0], yardY);
      addProp('crate',  freeYard[freeYard.length - 1], yardY);
    }
    if (freeYard.length >= 4){
      addProp('bin', freeYard[1], yardY);
    }
    /* 地块边角再放一个垃圾箱：贴着地块外侧、不在屋里 */
    const dumpX = clamp(x0 + 1, 1, COLS - 2);
    const dumpY = clamp(y1 - 1, 1, ROWS - 2);
    if (dumpY > by1 && dumpX < bx0) addProp('dumpster', dumpX, dumpY);
  }

  /* 主人的床：找这栋房子里最后摆下的那张床，睡在旁边空地。
     房间地板是 b2/h2/k2 这类材质，不能再只认 '.' 和 'c2'。 */
  let bedX = ix0 + 1, bedY = iy0 + 1;
  const beds = CITY_OBJS.filter(o => o.kind === 'bed' &&
    o.x >= ix0 && o.x <= ix1 && o.y >= iy0 && o.y <= iy1);
  if (beds.length){
    const b = beds[beds.length-1];
    const cand = [
      { x: b.x + Math.floor(b.w/2), y: b.y + b.h     },
      { x: b.x + b.w,               y: b.y + (b.h>>1) },
      { x: b.x - 1,                 y: b.y + (b.h>>1) },
      { x: b.x + Math.floor(b.w/2), y: b.y - 1        }
    ];
    let ok = null;
    for (const c of cand){
      if (c.x < ix0 || c.x > ix1 || c.y < iy0 || c.y > iy1) continue;
      if (isBlockedTileStatic(c.x, c.y)) continue;
      ok = c; break;
    }
    if (ok){ bedX = ok.x; bedY = ok.y; }
    else { bedX = b.x + Math.floor(b.w/2); bedY = b.y + b.h; }
  }

  RESIDENCES.push({
    id: bi*10 + bj,
    bx0, by0, bx1, by1,          // 外墙
    ix0, iy0, ix1, iy1,          // 内部
    bed: { x: bedX, y: bedY },
    ownerName: D ? D.owner : '住户',
    who: D ? D.who : '住户',
    door: { x: doorXs[0], y: by1 }
  });
}

/* =========================================================
   超市
   ---------------------------------------------------------
   地块里：北边是大卖场，南边是停车场（画线停车位 + 停着的车）。
   卖场内部：中间过道，两侧成排货架，每排货架都能翻。
   ========================================================= */
function makeSupermarket(bi, bj, x0, y0, x1, y1){
  const g = CURRENT_GRID;
  const w = x1-x0, h = y1-y0;
  const tag = bi*10 + bj;

  /* ---------- 停车场：南边 3 行 ---------- */
  const parkH = 3;
  const parkY0 = y1 - parkH + 1;
  carve(g, x0+1, parkY0, w-1, parkH-1, 'a');
  drawParkingLot(g, x0+1, parkY0, x1-1, y1-1);

  /* ---------- 卖场本体 ---------- */
  const bx0 = x0+1, by0 = y0+1;
  const bx1 = x1-1, by1 = parkY0-1;
  shell(g, bx0, by0, bx1, by1, 'c2', 4);

  // 入口开大一点（对着停车场）
  const mid = bx0 + Math.floor((bx1-bx0)/2) - 1;
  carve(g, mid, by1, 4, 1, 'c2');

  const iw = bx1 - bx0 - 1;        // 内部可用宽
  const ih = by1 - by0 - 1;        // 内部可用高

  // 老城东南店净 12×8 米。北墙冷柜两端卸货，短货架之间的通道
  // 与入口同向。保留原来左右各两架的编号和补货表。
  const left=bx0+1,top=by0+1,right=bx1-1;
  const cashY=by1-3;
  // 防滑铺装不刷随机顾客，尤其要保留四米入口和购物车停放区。
  carve(g,left,top,iw,1,'a');
  carve(g,left,by1-1,iw,1,'a');
  carve(g,mid,cashY-1,4,3,'a');
  addHouseProp('freezer',left+2,top,{w:iw-4,h:1,
    src:'fresh'+tag,stock:22,loot:['milk','milk','cheese','glow']});
  // 更深的地块保留水产与肉类柜台，日配冷柜只在额外留足侧向通道时出现。
  if(Math.round(ih*.22)>=3){
    addHouseProp('counter2',left+1,top+2,{w:3,h:1,src:'fish'+tag});
    if(left+6<bx1)addHouseProp('counter2',left+6,top+2,{w:3,h:1,src:'meat'+tag});
  }
  const dairy=iw>=14&&ih>=8, shelfDepth=Math.max(2,Math.min(4,ih-6));
  const shelfY=cashY-shelfDepth-1;
  for(let i=0;i<2;i++){
    // 货架开口朝东，货物抽出后仍可从另一侧绕行。
    addHouseProp('shelf',left+i*3,shelfY,{w:1,h:shelfDepth,
      src:'shelfL'+tag+'_'+i,stock:12,
      loot:['cheese','milk','chili','glow','cheese','milk']});
    addHouseProp('shelf',right-4-(dairy?2:0)+i*3,shelfY,{w:1,h:shelfDepth,
      src:'shelfR'+tag+'_'+i,stock:12,
      loot:['cheese','chili','milk','glow','milk','cheese']});
  }
  if(dairy)addHouseProp('freezer',right,shelfY,{w:1,h:shelfDepth,
    src:'dairy'+tag,stock:16,loot:['milk','milk','cheese']});

  // 收银岛靠两侧，长台和快捷台之间各有一条结账通道，中间保持四米净宽。
  for(const [x,width] of [[left,2],[left+3,1],[right-3,1],[right-1,2]])
    addHouseProp('counter2',x,cashY,{w:width,h:1});
  for(const x of [left,left+1,right-1,right]){
    addProp('cart',x,by1-1,1,1,{floorCh:'a'});
    addProp('crate',x,top,1,1,{breakable:true,hp:4,floorCh:'a'});
  }

  // --- 停车场：油桶、购物车、路灯 ---
  addProp('barrel', x0+1, y1-1, 1, 1, { breakable:true, hp:4 });
  addProp('barrel', x0+2, y1-1, 1, 1, { breakable:true, hp:4 });
  addProp('cart', x1-2, y1-1);
  addProp('trash', x1-1, parkY0);
  addProp('lamp', x0+1, parkY0);

  SUPERMARKETS.push({ id: tag, bx0, by0, bx1, by1, x0, y0, x1, y1 });
}

/* 停车场：画车位、停几辆车 */
function drawParkingLot(g, x0, y0, x1, y1){
  if(typeof CONTACT3!=='undefined'){
    // 路边平行泊车。两车之间是卖场四格宽的出入口，两侧各留余量。
    for(const sx of [x0,x1-4]){
      addProp('parkingline',sx,y0,4,2,{solid:false});
      addProp('parkedcar',sx,y0,4,2,{solid:false,breakable:true,hp:9,maxHp:9});
    }
    addProp('barrel',x1,y0,1,1,{breakable:true,hp:4});
    return;
  }
  // 车位：每隔 3 格一条线，线之间停一辆车
  const spots = Math.max(2, Math.floor((x1-x0) / 3));
  for (let i=0;i<spots;i++){
    const sx = x0 + i*3;
    if (sx + 2 > x1) break;
    addProp('parkingline', sx, y0+1, { solid:false });
    // 不是每个位都停满，留几个空位显得真实
    if ((i % 3) === 1) continue;
    addProp('parkedcar', sx, y0+2, 2, 1, { solid:false, breakable:true, hp:9, maxHp:9 });
  }
  // 停车场入口的一个油桶，方便被撞后起火
  addProp('barrel', x1-1, y0, { breakable:true, hp:4 });
}

/* =========================================================
   商场
   ---------------------------------------------------------
   两层：一层卖场（货架 + 收银），二层餐饮（桌椅 + 柜台），
   靠东北角一个楼梯连接。中间掏一个挑空。
   ========================================================= */
function makeMall(bi, bj, x0, y0, x1, y1){
  const g = CURRENT_GRID;
  const bx0 = x0+1, by0 = y0+1, bx1 = x1-1, by1 = y1-1;
  shell(g, bx0, by0, bx1, by1, 'c2', 4);

  const w = bx1-bx0, h = by1-by0;
  const midX = bx0 + (w>>1);

  // 中庭扶梯沿原方向上到 2.15 米夹层。水平行程从 1.88 米增至 3.88 米，
  // 扶梯坡度约 29°。OLDSTAIRS3 与 F3 使用同一占地计算踏步和夹层。
  const left=bx0+1,top=by0+1,right=bx1-1;
  const ay0=by0+Math.max(2,Math.floor(h*.22));
  carve(g,midX-4,ay0,10,5,'a');
  addProp('escalator',midX-2,ay0+1,4,2,{solid:false});

  // 两翼各两组短岛，中央和两端都有横向通路。旧货源 ID 取自原排号，
  // 与现在陈列架的位置分开，保证原存量、掉落表与探店记录可继续使用。
  const stands=[
    [left,right-3,top+3],[left+6,right-9,top+3],
    [left,right-3,top+6],[left+7,right-10,top+6]
  ];
  for(const [i,[lx,rx,y]] of stands.entries()){
    const sourceRow=by0+2+i*2;
    for(const [side,x] of [['L',lx],['R',rx]])
      addHouseProp('shelf',x,y,{w:4,h:1,src:'mall'+side+bi+bj+'_'+sourceRow,
        stock:9,loot:['cheese','milk','glow','chili']});
  }
  addHouseProp('freezer',left+1,top,{w:10,h:1,src:'mallFreeze'+bi+bj,stock:18});

  // 两个四米主入口向内保留三米过厅，收银台分布在门洞两侧。
  for(const x of [left,left+4,left+11,right-12,right-5,right-1])
    addHouseProp('counter2',x,by1-2,{w:2,h:1});

  // 门口广场：花坛、长椅、树、垃圾桶
  const py = by1 + 1;
  for (let i=0;i<Math.max(2, Math.floor(w/6));i++){
    const px2 = bx0+2 + i*6;
    if (px2 > x1-1) break;
    addProp(i%2 ? 'bench' : 'planter', px2, py);
  }
  addProp('tree', bx0+1, py);
  addProp('tree', bx1-1, py);
  addProp('trash', bx0+3, py);
  addProp('hydrant', bx1-3, py);
  addProp('lamp', midX, py);
}

/* 在房子里放东西（自动记录地面类型，打烂后能还原） */
function addHouseProp(kind, tx, ty, extra){
  const o = Object.assign({
    kind, x:tx, y:ty, w:1, h:1, floor:0,
    breakable: ['crate','junk','wardrobe','bin','shelf','freezer','counter2','cart'].includes(kind),
    hp: 4, maxHp: 4, broken:false
  }, extra || {});
  if (o.breakable){ o.hp = o.hp || 4; o.maxHp = o.hp; }
  o.floor = G && G.floor !== undefined ? 0 : 0;

  const g = CURRENT_GRID;
  const cx = clamp(tx, 1, COLS-2), cy = clamp(ty, 1, ROWS-2);
  o.floorCh = g[cy] ? g[cy][cx] : '.';
  if (BLOCK.has(o.floorCh) || o.floorCh === 'V') o.floorCh = '.';

  CITY_OBJS.push(o);
  if (o.solid !== false && !PASSABLE.has(o.kind)) markObj(g, o);
  return o;
}
