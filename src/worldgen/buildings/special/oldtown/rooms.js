/* =========================================================
   house —— 房子（一楼 + 二楼）
   ---------------------------------------------------------
   房子只占街区网格里左上角那一块地（bi=0, bj=0）。
   房屋和院子用地块局部坐标画，再整体偏移 HOUSE.dx/dy，
   这样房子和街区其他部分互不干扰。

   一楼：卧室、厨房、独立卫浴、楼梯玄关、餐客厅和东南两面院子
   二楼：楼梯厅直通画室、洗衣间、卧室和南面露台
   ========================================================= */

const ATTIC_GRID = [];
const ATTIC_OBJS = [];

// 两层分别登记净空、地面和门洞。二楼的洗衣间和卧室各自从楼梯厅进入。
const HOUSE_ROOMS=[
  [1,1,11,7,'.'],[13,1,12,7,','],[13,9,12,6,','],
  // 西南为 L 形门厅。卫浴只向楼梯平台开门，南面的走道直达餐客厅。
  [1,9,6,6,'.'],[7,13,5,2,'.'],[8,9,4,3,',']
];
const LOFT_ROOMS=[
  [1,1,11,7,'w'],[13,1,12,7,'b'],[1,9,14,6,'*'],[16,9,9,6,'r']
];
const HOUSE_DOORS=[
  [5,8,2,1,'.'],[7,10,1,2,'.'],[17,8,2,1,','],[12,13,1,2,','],
  [5,15,2,1,'o'],[18,15,2,1,','],[HOUSE.iw,10,1,2,'t']
];
const LOFT_DOORS=[
  [5,8,2,1,'w'],[13,8,2,1,'b'],[15,11,1,2,'r'],
  [5,15,2,1,'t'],[18,15,2,1,'t']
];

// 两层的井口、踏步和结构缺口必须使用同一块占地。
const HOUSE_STAIRS={kind:'stairs',x:HX(1),y:HY(10),w:3,h:5,solid:false};

// 只共享图纸。每局重新生成茶几实例，盘中的散件和第一章目标都按桌面中心定位。
const HOUSE_COFFEE={kind:'coffee',x:HX(21),y:HY(11),w:2,h:1,solid:false,src:'coffee'};

function buildHouseGround(g){
  /* ---- 外墙：北墙 + 西墙 ----
     街区最外一圈本来是人行道；房子要贴着自己的地界，
     先把北边一行、西边一列改回实心墙，房间再往内收一格。 */
  const wx0 = HX(0), wy0 = HY(0);
  const wx1 = HX(HOUSE.iw), wy1 = HY(17);
  for (let x = wx0; x <= wx1; x++) g[wy0][x] = '#';
  for (let y = wy0; y <= wy1; y++) g[y][wx0] = '#';

  /* ---- 房间 ---- */
  for(const r of HOUSE_ROOMS)carve(g,HX(r[0]),HY(r[1]),r[2],r[3],r[4]);
  carve(g, HX(1),  HY(16), 32, 2, 'o');    // 院子（2 行，北/西墙各让出一格）
  // 保留临街人行道。东门外横向铺到街口，沿墙的小径通往南院。
  const east=wx1+1, yardWidth=OldTownBuildings.home.lot.x1-east;
  carve(g,east,HY(1),yardWidth,HOUSE.ih,'z');
  carve(g,east,HY(10),yardWidth,2,'t');
  carve(g,east,HY(12),2,5,'t');

  for(const d of HOUSE_DOORS)carve(g,HX(d[0]),HY(d[1]),d[2],d[3],d[4]);

  /* ---- 屋里的东西 ---- */
  const objs = [
    // 北墙从西到东为床头、窗下书桌和衣柜。床尾至房门留出整块活动区。
    { kind:'bed', x:HX(3), y:HY(1), w:2, h:3, cover:0xa34e3c, wood:0x6c3828 },
    { kind:'nightstand', x:HX(2), y:HY(1), w:1, h:1, insetX:.24, insetZ:-.09, lamp:true },
    { kind:'nightstand', x:HX(5), y:HY(1), w:1, h:1, insetX:-.24, insetZ:-.09, lamp:true },
    { kind:'rug', x:HX(2), y:HY(3), w:4, h:2, solid:false, woven:true, inner:0x813f36 },
    { kind:'desk', x:HX(7), y:HY(1), w:2, h:1, insetZ:-.08, src:'desk' },
    { kind:'chair', x:HX(7), y:HY(2), w:1, h:1, insetX:.32, insetZ:-.29, flip:true },
    { kind:'wardrobe', x:HX(10), y:HY(1), w:2, h:1 },
    { kind:'plantbig', x:HX(1), y:HY(1), w:1, h:1 },
    { kind:'toybox', x:HX(2), y:HY(7), w:2, h:1, insetZ:.46 },
    { kind:'armchair', x:HX(8), y:HY(7), w:1, h:1, insetZ:.32, flip:true },
    { kind:'nightstand', x:HX(9), y:HY(7), w:1, h:1, insetZ:.32, lamp:true },
    { kind:'bookshelf', x:HX(1), y:HY(3), w:1, h:3, insetX:-.25 },

    // 北窗下洗切、灶台两边留台面。东侧食品柜与冰箱并列，南侧门前不摆凳子。
    { kind:'counter', x:HX(13), y:HY(1), w:4, h:1, insetZ:-.14, wash:true },
    { kind:'stove', x:HX(17), y:HY(1), w:1, h:1, insetZ:-.14, hood:true },
    { kind:'counter', x:HX(18), y:HY(1), w:2, h:1, insetZ:-.14 },
    { kind:'cabinet', x:HX(20), y:HY(1), w:2, h:1, insetX:-.14, src:'cabinet' },
    { kind:'fridge', x:HX(22), y:HY(1), w:1, h:1, insetX:-.19, src:'fridge' },
    { kind:'plantbig', x:HX(24), y:HY(1), w:1, h:1 },
    { kind:'island', x:HX(16), y:HY(4), w:2, h:2, insetZ:.33 },
    { kind:'stool', x:HX(16), y:HY(6), w:1, h:1, insetZ:-.28 },
    { kind:'bin', x:HX(13), y:HY(2), w:1, h:1, src:'bin' },
    { kind:'sideboard', x:HX(13), y:HY(5), w:1, h:3, insetX:-.56 },
    { kind:'plantlittle', x:HX(24), y:HY(7), w:1, h:1 },
    { kind:'diningtable', x:HX(22), y:HY(5), w:2, h:2, breakfast:true },
    { kind:'rug', x:HX(21), y:HY(5), w:4, h:2, woven:true, inner:0x346258, solid:false },

    // 浴室的水管集中在北墙，东侧放浴缸，门口留出转身空间。
    { kind:'sink', x:HX(8), y:HY(9), w:1, h:1, insetZ:-.41 },
    { kind:'toilet', x:HX(9), y:HY(9), w:1, h:1, insetX:.21, insetZ:-.44 },
    { kind:'tub', x:HX(11), y:HY(9), w:1, h:2, insetX:.26, insetZ:-.18 },
    { kind:'bathmat', x:HX(10), y:HY(9), w:1, h:2, insetX:.12, solid:false },
    { kind:'laundrybasket', x:HX(11), y:HY(11), w:1, h:1, insetZ:.33 },

    // 楼梯靠西，北端横厅连卧室和第一阶。南门至卧室的轴线不放高柜。
    { ...HOUSE_STAIRS, to:1, label:'上楼' },
    { kind:'shoerack', x:HX(8), y:HY(13), w:2, h:1, insetZ:-.61 },
    { kind:'coatrack', x:HX(10), y:HY(13), w:1, h:1, insetZ:-.48 },
    { kind:'rug', x:HX(5), y:HY(13), w:2, h:2, woven:true, inner:0x315c59, solid:false },
    { kind:'sideboard', x:HX(1), y:HY(9), w:2, h:1, insetZ:-.55 },
    { kind:'clock', x:HX(2), y:HY(9), w:1, h:1, insetZ:-.42, solid:false },
    { kind:'plantbig', x:HX(4), y:HY(14), w:1, h:1, insetZ:.28 },

    // 书柜移至新门洞北侧。南侧留出进客厅的走道及扫地机的转弯半径。
    { kind:'sideboard', x:HX(13), y:HY(9), w:1, h:2, insetX:-.55 },
    { kind:'diningtable',x:HX(14),y:HY(9), w:2, h:2 },
    { kind:'plantbig', x:HX(16), y:HY(9), w:1, h:1 },
    { kind:'bookshelf', x:HX(13), y:HY(11), w:1, h:2, insetX:-.61 },
    { kind:'armchair', x:HX(15), y:HY(14), w:1, h:1, flip:true },
    { kind:'nightstand', x:HX(14), y:HY(14), w:1, h:1, lamp:true },

    // 东侧窗前的双人沙发朝北，茶几和电视共用中线，沙发后留一米通道。
    { kind:'sofa',     x:HX(21), y:HY(13), w:2, h:1, flip:true },
    { kind:'tv',       x:HX(21), y:HY(9),  w:2, h:1 },
    { ...HOUSE_COFFEE },
    { kind:'planter',  x:HX(24), y:HY(9),  w:1, h:1 },

    /* ---- 东院：树下长椅、沿街矮篱和菜畦，东南角留给露台落地 ---- */
    { kind:'hedge',    x:HX(26), y:HY(1),  w:3, h:1 },
    { kind:'hedge',    x:HX(30), y:HY(1),  w:3, h:1 },
    { kind:'tree',     x:HX(30), y:HY(4),  w:1, h:1 },
    { kind:'bench',    x:HX(28), y:HY(5),  w:2, h:1 },
    { kind:'hedge',    x:HX(32), y:HY(5),  w:1, h:4 },
    { kind:'garden',   x:HX(26), y:HY(7),  w:1, h:2 },
    { kind:'planter',  x:HX(30), y:HY(9),  w:2, h:1 },
    { kind:'garden',   x:HX(30), y:HY(13), w:2, h:1 },
    { kind:'hedge',    x:HX(32), y:HY(12), w:1, h:3 },

    /* ---- 南院 ---- */
    { kind:'hedge',    x:HX(2),  y:HY(16), w:2, h:1 },
    { kind:'planter',  x:HX(29), y:HY(15), w:2, h:1, breakable:true, hp:4 },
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
    const cy = clamp(o.y, 1, ROWS-2);
    o.floorCh = g[cy] ? g[cy][cx] : '.';
    if (BLOCK.has(o.floorCh)) o.floorCh = '.';
    CITY_OBJS.push(o);
    if (o.solid !== false) markObj(g, o);
  }
}

function buildHouseAttic(g){
  /* ---- 房间（二楼） ---- */
  for(const [x,y,w,h,ch] of LOFT_ROOMS)carve(g,HX(x),HY(y),w,h,ch);
  carve(g,TERRACE.x0,TERRACE.r0,HOUSE.iw,2,'t');

  for(const [x,y,w,h,ch] of LOFT_DOORS)carve(g,HX(x),HY(y),w,h,ch);

  // 长栏和梁按原图纸连续装配，每个支点只归自己脚下的一格。仍共用楼层合批。
  function row(kind,x,y,length){
    return Array.from({length},(_,i)=>({kind,x:HX(x+i),y:HY(y),w:1,h:1,solid:false,
      support:kind==='beam'?'ceiling':'floor',edge:i===0?-1:i===length-1?1:0,
      lamp:kind==='beam'&&i===Math.floor(length/2)}));
  }
  const objs = [
    // 北窗下画画，右侧收纳画材和旧箱。门口留出通往窗边的直路。
    { kind:'atticShelf', x:HX(8), y:HY(1), w:3, h:1, solid:false, src:'atticShelf' },
    { kind:'desk', x:HX(5), y:HY(1), w:2, h:1 },
    { kind:'chair', x:HX(5), y:HY(2), insetZ:-0.24, w:1, h:1, flip:true },
    { kind:'easel', x:HX(3), y:HY(2), w:1, h:1 },
    { kind:'stool', x:HX(3), y:HY(3), w:1, h:1 },
    { kind:'plantbig', x:HX(1), y:HY(1), w:1, h:1 },
    { kind:'boxes', x:HX(1), y:HY(5), w:2, h:2 },
    { kind:'crate', x:HX(3), y:HY(6), w:1, h:2, breakable:true, hp:4 },
    { kind:'crate', x:HX(8), y:HY(7), w:2, h:1, breakable:true, hp:5 },
    { kind:'boxes', x:HX(10), y:HY(7), w:2, h:1 },
    { kind:'trunk', x:HX(11), y:HY(3), w:1, h:1, solid:false, src:'trunk' },

    // 东北洗衣间。洗、晾、叠依次沿北窗和东墙展开。南墙收纳，门前不放衣篮。
    ...row('beam',13,3,12),
    { kind:'laundrybasket', x:HX(14), y:HY(1), w:1, h:1 },
    { kind:'washer', x:HX(15), y:HY(1), w:1, h:1 },
    { kind:'sink', x:HX(16), y:HY(1), w:1, h:1 },
    { kind:'linenpress', x:HX(17), y:HY(1), w:3, h:1 },
    { kind:'plantbig', x:HX(24), y:HY(1), w:1, h:1 },
    { kind:'dryingrack', x:HX(21), y:HY(2), w:3, h:1 },
    { kind:'laundrybasket', x:HX(20), y:HY(2), w:1, h:1 },
    { kind:'bathmat', x:HX(15), y:HY(2), w:2, h:1, solid:false },
    { kind:'coatrack', x:HX(24), y:HY(7), w:1, h:1 },
    { kind:'atticChest', x:HX(23), y:HY(7), w:1, h:1, solid:false, src:'atticChest' },
    { kind:'linenpress', x:HX(24), y:HY(4), w:1, h:3 },

    // 南窗阅读区。楼梯、画室与露台之间的纵向通道和通往卧室的横向通道在地毯西北角相交。
    { ...HOUSE_STAIRS, to:0, label:'下楼' },
    { kind:'sideboard', x:HX(2), y:HY(9), insetZ:-.55, w:2, h:1 },
    { kind:'bookshelf', x:HX(7), y:HY(9), insetZ:-0.66, w:3, h:1 },
    { kind:'desk', x:HX(10), y:HY(9), insetZ:-0.51, w:2, h:1 },
    { kind:'chair', x:HX(10), y:HY(10), insetZ:-.56, insetX:.13, w:1, h:1, flip:true },
    { kind:'rug', x:HX(7), y:HY(12), insetZ:0.55, w:5, h:2, solid:false, inner:0x35625c, woven:true },
    { kind:'sofa', x:HX(8), y:HY(14), w:2, h:1, flip:true },
    { kind:'nightstand', x:HX(7), y:HY(14), w:1, h:1, lamp:true },
    { kind:'readingtable', x:HX(8), y:HY(13), insetZ:-.35, w:2, h:1 },
    { kind:'armchair', x:HX(11), y:HY(14), w:1, h:1, flip:true },
    { kind:'plantbig', x:HX(12), y:HY(14), w:1, h:1 },
    { kind:'jar', x:HX(13), y:HY(14), w:2, h:1, src:'jar', insetZ:.49 },

    // 卧室只有西侧入口和私人露台门。西侧更衣梳妆，东侧床组与床尾地毯居中对齐。
    { kind:'wardrobe', x:HX(16), y:HY(9), insetZ:-0.39, w:2, h:1 },
    { kind:'table', x:HX(18), y:HY(9), insetZ:-0.41, w:2, h:1, vanity:true },
    { kind:'stool', x:HX(18), y:HY(10), insetZ:-.53, insetX:.5, w:1, h:1 },
    { kind:'bed', x:HX(21), y:HY(9), insetZ:-0.39, w:2, h:3, cover:0x497881 },
    { kind:'nightstand', x:HX(20), y:HY(9), insetZ:-0.49, w:1, h:1, lamp:true },
    { kind:'nightstand', x:HX(23), y:HY(9), insetZ:-0.49, w:1, h:1, lamp:true },
    { kind:'rug', x:HX(20), y:HY(11), insetZ:-.14, w:4, h:2, solid:false, inner:0x315866, woven:true },
    { kind:'plantbig', x:HX(24), y:HY(14), w:1, h:1 },

    // 露台在世界行 20..21。东端留作起跳区。
    ...row('rail',1,17,HOUSE.iw),
    { kind:'rail', x:TERRACE.x1, y:TERRACE.r0, w:1, h:2, solid:false, support:'floor' },
    { kind:'planter', x:HX(3), y:HY(16), w:2, h:1, breakable:true, hp:4 },
    ...row('beam',12,16,8)
  ];

  for (const o of objs){
    o.floor = 1;
    if (o.breakable){ o.hp = o.hp || 3; o.maxHp = o.hp; o.broken = false; }
    const cx = clamp(o.x + (o.w>>1), 1, COLS-2);
    const cy = clamp(o.y, 1, ROWS-2);
    o.floorCh = g[cy] ? g[cy][cx] : '*';
    if (BLOCK.has(o.floorCh) || o.floorCh === 'V') o.floorCh = '*';
    ATTIC_OBJS.push(o);
    if (o.solid !== false) markObj(g, o);
  }

  // 把生成的网格交回去
  for (let y=0;y<ROWS;y++) ATTIC_GRID[y] = g[y];
}

// 住宅与商店共用外墙。住宅先写户型，避免内装覆盖门洞。
function oldTownShell(g,b){
  const {x0:bx0,z0:by0}=b,bx1=b.x1-1,by1=b.z1-1;
  for(let x=bx0;x<=bx1;x++)g[by0][x]=g[by1][x]='#';
  for(let y=by0;y<=by1;y++)g[y][bx0]=g[y][bx1]='#';
  carve(g,bx0+1,by0+1,bx1-bx0-1,by1-by0-1,'c2');
  if(b.shop){
    const w=bx1-bx0+1,n=Math.max(1,Math.floor(w/12));
    for(let k=0;k<n;k++){
      const x=bx0+1+Math.floor((k+.5)*(w-5)/n);
      carve(g,x,by1,4,1,'c2');
    }
  }
  return {bx0,by0,bx1,by1};
}

function makeResidence(g,building){
  const {layout:D,lot:{bi,bj}}=building;
  const {bx0,by0,bx1,by1}=oldTownShell(g,building);
  const ix0=bx0+1,iy0=by0+1,ix1=bx1-1,iy1=by1-1;
  stampDesign(g,ix0,iy0,D);
  const doorXs=D.front.map(fx=>ix0+fx);
  for(const x of doorXs)carve(g,x,by1,2,1,'h2');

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
    id: bi*10 + bj,buildingId:building.id,
    bx0, by0, bx1, by1,          // 外墙
    ix0, iy0, ix1, iy1,          // 内部
    bed: { x: bedX, y: bedY },
    ownerName:D.owner,who:D.who,
    door: { x: doorXs[0], y: by1 }
  });
}

/* =========================================================
   超市
   ---------------------------------------------------------
   地块里：北边是大卖场，南边是停车场（画线停车位 + 停着的车）。
   卖场内部：中间过道，两侧成排货架，每排货架都能翻。
   ========================================================= */
function makeSupermarket(g,building){
  const {bi,bj,x0,y0,x1,y1}=building.lot,w=x1-x0;
  const tag = bi*10 + bj;

  /* ---------- 停车场：南边 3 行 ---------- */
  const parkH = 3;
  const parkY0 = y1 - parkH + 1;
  carve(g, x0+1, parkY0, w-1, parkH-1, 'a');
  drawParkingLot(x0+1, parkY0, x1-1);

  /* ---------- 卖场本体 ---------- */
  const {bx0,by0,bx1,by1}=oldTownShell(g,building);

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
  addMarketProp('freezer',left+2,top,{w:iw-4,h:1,
    src:'fresh'+tag,stock:22,loot:['milk','milk','cheese','glow']});
  // 更深的地块保留水产与肉类柜台，日配冷柜只在额外留足侧向通道时出现。
  if(Math.round(ih*.22)>=3){
    addMarketProp('counter2',left+1,top+2,{w:3,h:1,src:'fish'+tag});
    if(left+6<bx1)addMarketProp('counter2',left+6,top+2,{w:3,h:1,src:'meat'+tag});
  }
  const dairy=iw>=14&&ih>=8, shelfDepth=Math.max(2,Math.min(4,ih-6));
  const shelfY=cashY-shelfDepth-1;
  for(let i=0;i<2;i++){
    // 货架开口朝东，货物抽出后仍可从另一侧绕行。
    addMarketProp('shelf',left+i*3,shelfY,{w:1,h:shelfDepth,
      src:'shelfL'+tag+'_'+i,stock:12,
      loot:['cheese','milk','chili','glow','cheese','milk']});
    addMarketProp('shelf',right-4-(dairy?2:0)+i*3,shelfY,{w:1,h:shelfDepth,
      src:'shelfR'+tag+'_'+i,stock:12,
      loot:['cheese','chili','milk','glow','milk','cheese']});
  }
  if(dairy)addMarketProp('freezer',right,shelfY,{w:1,h:shelfDepth,
    src:'dairy'+tag,stock:16,loot:['milk','milk','cheese']});

  // 收银岛靠两侧，长台和快捷台之间各有一条结账通道，中间保持四米净宽。
  for(const [x,width] of [[left,2],[left+3,1],[right-3,1],[right-1,2]])
    addMarketProp('counter2',x,cashY,{w:width,h:1});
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

  SUPERMARKETS.push({ id:tag,buildingId:building.id, bx0, by0, bx1, by1, x0, y0, x1, y1 });
}

/* 停车场：画车位、停几辆车 */
function drawParkingLot(x0, y0, x1){
  // 路边平行泊车。两车之间是卖场四格宽的出入口，两侧各留余量。
  for(const sx of [x0,x1-4]){
    addProp('parkingline',sx,y0,4,2,{solid:false});
    addProp('parkedcar',sx,y0,4,2,{solid:false,breakable:true,hp:9,maxHp:9});
  }
  addProp('barrel',x1,y0,1,1,{breakable:true,hp:4});
}

/* =========================================================
   商场
   ---------------------------------------------------------
   两层：一层卖场（货架 + 收银），二层餐饮（桌椅 + 柜台），
   靠东北角一个楼梯连接。中间掏一个挑空。
   ========================================================= */
function makeMall(g,building){
  const {bi,bj,x1}=building.lot;
  const {bx0,by0,bx1,by1}=oldTownShell(g,building);

  const w = bx1-bx0, h = by1-by0;
  const midX = bx0 + (w>>1);

  // 中庭扶梯沿原方向上到 2.15 米夹层。水平行程从 1.88 米增至 3.88 米，
  // 扶梯坡度约 29°。OLDSTAIRS3 与 室内家具 使用同一占地计算踏步和夹层。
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
      addMarketProp('shelf',x,y,{w:4,h:1,src:'mall'+side+bi+bj+'_'+sourceRow,
        stock:9,loot:['cheese','milk','glow','chili']});
  }
  addMarketProp('freezer',left+1,top,{w:10,h:1,src:'mallFreeze'+bi+bj,stock:18});

  // 两个四米主入口向内保留三米过厅，收银台分布在门洞两侧。
  for(const x of [left,left+4,left+11,right-12,right-5,right-1])
    addMarketProp('counter2',x,by1-2,{w:2,h:1});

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

function addMarketProp(kind,x,z,options){
  addHouseProp(kind,x,z,{...options,retail:true});
}

/* 在房子里放东西（自动记录地面类型，打烂后能还原） */
function addHouseProp(kind, tx, ty, extra){
  const o = Object.assign({
    kind, x:tx, y:ty, w:1, h:1, floor:0,
    breakable: ['crate','junk','wardrobe','bin','shelf','freezer','counter2','cart'].includes(kind),
    hp: 4, maxHp: 4, broken:false
  }, extra || {});
  if (o.breakable){ o.hp = o.hp || 4; o.maxHp = o.hp; }

  const g = CURRENT_GRID;
  const cx = clamp(tx, 1, COLS-2), cy = clamp(ty, 1, ROWS-2);
  o.floorCh = g[cy] ? g[cy][cx] : '.';
  if (BLOCK.has(o.floorCh) || o.floorCh === 'V') o.floorCh = '.';

  CITY_OBJS.push(o);
  if (o.solid !== false && !PASSABLE.has(o.kind)) markObj(g, o);
  return o;
}
