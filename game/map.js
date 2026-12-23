/* =========================================================
   map —— 世界骨架 / 格子 / 破坏
   ---------------------------------------------------------
   世界：4 x 5 个街区（99 x 94 格，40px 一格）
   x 轴： 路(3) 房(34) 路(3) 楼(16) 路(3) 楼(16) 路(3) 楼(16) 路(3)
   y 轴： 路(3) 房(18) 路(3) 楼(14) 路(3) 楼(14) 路(3) 楼(14) 路(3) 楼(14) 路(3)

   房子在左上角那块地里。其余 19 块按类型生成：
   公园 / 楼群 / 空地 / 工地 / 广场。

   承重墙是可破坏的：格子里的 '#' 也能被打穿。
   ========================================================= */

const TILE = 40;
/* 滨海城市：CITY3D 必须在 game/map.js 之前加载。
   旧城 99×94 仍是左上角那一块，COLS/ROWS 只扩大世界边界。 */
const COLS = (typeof CITY3D !== 'undefined' && CITY3D.COLS) ? CITY3D.COLS : 99;
const ROWS = (typeof CITY3D !== 'undefined' && CITY3D.ROWS) ? CITY3D.ROWS : 94;
const W = COLS*TILE, H = ROWS*TILE;
let VW = 0, VH = 0, DPR = 1;
const cam = { x:0, y:0, zoom:1 };

// 街具、园林、码头与人群共用同一套投影和净空。投影只移动地标，
// 市场摊位、车辆和家具的尺寸仍以米计。
const STREET_SPACE=(()=>{
  const city=typeof CITY3D==='undefined'?null:CITY3D;
  const east=city?.site?.x || (u=>u), south=city?.site?.z || (v=>v);
  const market={x0:Math.floor(east(441)),x1:Math.floor(east(444)),
    y0:Math.floor(south(135)),y1:Math.floor(south(150))};
  const approach=new Set(),stride=COLS+128;
  for(const b of city?.allBuildings || []){
    const e=b.entrance;
    if(!e)continue;
    const dx=e.dir==='W'?-1:e.dir==='E'?1:0;
    const dz=e.dir==='N'?-1:e.dir==='S'?1:0;
    for(let n=0;n<(b.path||1);n++){
      const x=Math.floor(e.x)+n*dx,z=Math.floor(e.y)+n*dz;
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)approach.add((z+j)*stride+x+i);
    }
  }
  function clearway(x,z){
    return city?.site?.airfield(x,z) || city?.site?.designed(x,z) || city?.stationApproachAt?.(x,z) || city?.shorePathAt?.(x,z) ||
      approach.has(Math.floor(z)*stride+Math.floor(x));
  }
  function inMarket(x,z){
    return x>=market.x0 && x<market.x1+1 && z>=market.y0 && z<market.y1+1;
  }
  function reservedLot(f){
    // 场区向东、向南延伸，东南角是地块最早进入机场范围的点。
    if(city?.site?.airfield(f.x1+.99,f.y1+.99))return true;
    return f.x0<=market.x1 && f.x1>=market.x0 && f.y0<=market.y1 && f.y1>=market.y0;
  }
  return {east,south,market,clearway,inMarket,reservedLot};
})();

/* ---------- 城市网格 ---------- */
const CITY = {
  roadsX: [[1,3],[38,40],[57,59],[76,78],[95,97]],
  roadsY: [[1,3],[22,24],[39,41],[56,58],[73,75],[90,92]],
  blocksX: [[4,37],[41,56],[60,75],[79,94]],
  blocksY: [[4,21],[25,38],[42,55],[59,72],[76,89]]
};

/* 把新城的连续路网并入模拟车流。旧城原有的 5 纵 6 横不能重复。 */
if (typeof CITY3D !== 'undefined' && CITY3D){
  const addSpans = (dst, src) => {
    if (!src) return;
    for (const s of src){
      if (!s || s.length < 2) continue;
      const a = s[0], b = s[1];
      if (dst.some(r => r[0] === a && r[1] === b)) continue;
      dst.push([a, b]);
    }
  };
  addSpans(CITY.roadsX, CITY3D.roadSpansX);
  addSpans(CITY.roadsY, CITY3D.roadSpansY);
}

/* 房子的位置：内部局部坐标 1..33 / 1..15，整体偏移到地块里 */
const HOUSE = { dx:4, dy:4, iw:33, ih:15 };
/* 二楼露台：局部 y16..17 */
const TERRACE = { r0: 20, r1: 21, x0: 5, x1: 37 };
/* 房子南边那条马路（东西向第 2 条），车道线由 laneY() 统一算 */
const SIDEWALK = { r0: 21, r1: 21 };

const BLOCK = new Set(['#','X','V','~']);  // 外海不可涉水，老城的 w2 仍是浅水

function blankGrid(){
  const g = [];
  for (let y=0;y<ROWS;y++) g.push(new Array(COLS).fill('#'));
  return g;
}
function carve(g, x, y, w, h, ch){
  // 行/列越界一律忽略，永远不往不存在的行里写
  for (let j=y;j<y+h;j++){
    if (j < 1 || j > ROWS-2) continue;
    const row = g[j];
    if (!row) continue;
    for (let i=x;i<x+w;i++){
      if (i < 1 || i > COLS-2) continue;
      row[i] = ch;
    }
  }
}
function markObj(g, o){
  for (let j=o.y;j<o.y+o.h;j++) for (let i=o.x;i<o.x+o.w;i++){
    if (i>0 && i<COLS-1 && j>0 && j<ROWS-1) g[j][i] = 'X';
  }
}
function unmarkObj(g, o){
  for (let j=o.y;j<o.y+o.h;j++) for (let i=o.x;i<o.x+o.w;i++){
    if (i>0 && i<COLS-1 && j>0 && j<ROWS-1) g[j][i] = o.floorCh || '.';
  }
}

const MAP = {
  ground:{ grid:null, objs:[], free:[] },
  attic: { grid:[], objs:[], free:[] }
};
MAP[0] = MAP.ground;
MAP[1] = MAP.attic;
const SOURCES = [];

/* 街上所有可破坏/可交互的物件都进这里（房子里的在 house.js 里 push） */
const CITY_OBJS = [];
const RESIDENCES = [];   // 每个住宅一条：床的位置 + 门牌
const SUPERMARKETS = [];  // 每个超市一条：货架范围
let CURRENT_GRID = null;   // 生成期间指向正在写的网格

/* =========================================================
   一楼 = 街区
   ========================================================= */
function buildGround(){
  const g = blankGrid();
  CURRENT_GRID = g;
  CITY_OBJS.length = 0;
  RESIDENCES.length = 0;
  SUPERMARKETS.length = 0;

  /* ---- 路面 ---- */
  for (const [a,b] of CITY.roadsX) carve(g, a, 1, b-a+1, ROWS-2, '=');
  for (const [a,b] of CITY.roadsY) carve(g, 1, a, COLS-2, b-a+1, '=');

  /* ---- 街区地块 ---- */
  for (let bi=0; bi<CITY.blocksX.length; bi++){
    for (let bj=0; bj<CITY.blocksY.length; bj++){
      const [x0,x1] = CITY.blocksX[bi];
      const [y0,y1] = CITY.blocksY[bj];
      buildBlock(g, bi, bj, x0, x1, y0, y1);
    }
  }

  /* ---- 人行道：贴着街区的四边一条 ---- */
  for (const [x0,x1] of CITY.blocksX){
    for (const [y0,y1] of CITY.blocksY){
      carve(g, x0, y0, x1-x0+1, 1, 'y');
      carve(g, x0, y1, x1-x0+1, 1, 'y');
      carve(g, x0, y0, 1, y1-y0+1, 'y');
      carve(g, x1, y0, 1, y1-y0+1, 'y');
    }
  }

  /* ---- 房子 + 自己的院子（最后覆盖，优先级最高） ---- */
  buildHouseGround(g);

  /* ---- 新城与老城外缘接缝 ---- */
  if (typeof CITY3D !== 'undefined' && CITY3D && CITY3D.paintGround){
    try {
      CITY3D.paintGround(g);
      // 原地图最外一圈是封图边界。扩城后四面都已接到地面，不再把空地当墙。
      // 只改室外这一圈，保留下一格真实楼体/物件的碰撞，室内和原版 2D 不受影响。
      if(CITY3D.fringe && CITY3D.LEGACY){
        const {x1,y1}=CITY3D.LEGACY;
        function join(x,y,next){
          if(g[y][x] === '#' || g[y][x] === '=') g[y][x] = next==='=' ? '=' : 'y';
        }
        for(let x=0;x<=x1;x++){
          join(x,0,CITY3D.fringe.cell(x,-1));
          join(x,y1,g[y1+1][x]);
        }
        for(let y=1;y<y1;y++){
          join(0,y,CITY3D.fringe.cell(-1,y));
          join(x1,y,g[y][x1+1]);
        }
      }
    }
    catch (e){ console.warn('[map] CITY3D.paintGround 失败', e); }
  }

  /* 新城门口：把建筑外墙上的门洞那一格挖成可走地面。
     实体滑门和门框提供碰撞，E 控制门扇。跨过门线后原地启用室内交互。 */
  if (typeof CITY3D !== 'undefined' && CITY3D && CITY3D.buildings){
    for (const b of CITY3D.allBuildings || CITY3D.buildings){
      const e = b.entrance;
      if (!e) continue;
      const d = String(e.dir || '').toUpperCase().charAt(0);
      let tx = null, ty = null;
      if (d === 'W'){ tx = b.x0; ty = e.y; }
      else if (d === 'E'){ tx = b.x1; ty = e.y; }
      else if (d === 'N'){ tx = e.x; ty = b.y0; }
      else if (d === 'S'){ tx = e.x; ty = b.y1; }
      if (tx == null || ty == null) continue;
      if (b.fringe){ CITY3D.fringe.setCell(tx,ty,'c'); continue; }
      if (tx < 1 || ty < 1 || tx > COLS - 2 || ty > ROWS - 2) continue;
      if (tx <= CITY3D.LEGACY.x1 && ty <= CITY3D.LEGACY.y1) continue;
      g[ty][tx] = 'c';
    }
  }

  MAP.ground.grid = g;
  MAP.ground.objs = CITY_OBJS;
  makeFree('ground');
}

/* 单个街区的内容 */
function buildBlock(g, bi, bj, x0, x1, y0, y1){
  // 左上角那块地是房子，交给 buildHouseGround
  if (bi === 0 && bj === 0) return;

  const kind = LOT_PLAN[bj][bi];
  const w = x1-x0+1, h = y1-y0+1;

  switch (kind){
    case 'park': {
      carve(g, x0, y0, w, h, 'z');
      fillPark(g, bi, bj, x0, y0, x1, y1, w, h);
      break;
    }
    case 'residence': {
      carve(g, x0, y0, w, h, 'c');
      /* 房子、院子杂物全部在 makeResidence 里放 ——
         只有那里知道房子的真实边界，写死坐标会把垃圾桶
         压到外墙甚至室内（以前就是这样）。 */
      makeResidence(bi, bj, x0, y0, x1, y1);
      break;
    }
    case 'mall': {
      carve(g, x0, y0, w, h, 'a');
      const start=CITY_OBJS.length;
      makeMall(bi, bj, x0, y0, x1, y1);
      alignShopfront(g,CITY_OBJS.slice(start),x0,x1,y1,y1);
      break;
    }
    case 'supermarket': {
      carve(g, x0, y0, w, h, 'c');
      const start=CITY_OBJS.length;
      makeSupermarket(bi, bj, x0, y0, x1, y1);
      alignShopfront(g,CITY_OBJS.slice(start),x0,x1,y1-2,y1-1);
      break;
    }
    case 'lot': {
      carve(g, x0, y0, w, h, 'a');
      fillLot(g, bi, bj, x0, y0, x1, y1, w, h);
      break;
    }
    case 'construction': {
      carve(g, x0, y0, w, h, 'g');
      fillConstruction(g, bi, bj, x0, y0, x1, y1, w, h);
      break;
    }
    default: {   // 'square'
      carve(g, x0, y0, w, h, 'y');
      fillSquare(g, bi, bj, x0, y0, x1, y1, w, h);
      break;
    }
  }
}

// 商场、超市原来的陈设按点摆放。三维车身和双人椅占多格，优先给
// 门洞、沿街车位和向外的通道留位，再把原物件移到最近的空位。
function alignShopfront(g,objects,x0,x1,top,bottom){
  if(typeof CITY3D==='undefined' || typeof CONTACT3==='undefined')return;
  const open=new Set(), waiting=[];
  for(let y=top;y<=bottom;y++)for(let x=x0+1;x<x1;x++){
    if(g[top-1][x]==='#' && !CITY3D.stationApproachAt?.(x,y))open.add(y*COLS+x);
  }
  for(const o of objects){
    if(o.y<top || o.y>bottom || o.kind==='parkingline')continue;
    if(o.kind==='parkedcar'){
      for(let y=o.y;y<o.y+o.h;y++)for(let x=o.x;x<o.x+o.w;x++)open.delete(y*COLS+x);
      continue;
    }
    if(o.solid && g[o.y][o.x]==='X')g[o.y][o.x]='a';
    waiting.push(o);
  }
  // 双车位边缘只放灯柱和小垃圾桶，两车之间保持完整的入口宽度。
  if(top!==bottom)for(const x of [x0,x1]){
    if(!CITY3D.stationApproachAt?.(x,top))open.add(top*COLS+x);
  }
  for(const o of waiting){
    const w=o.kind==='bench'?2:o.w;
    let best=null,dist=Infinity;
    for(const i of open){
      const x=i%COLS,y=Math.floor(i/COLS);
      if((x===x0||x===x1) && !['lamp','trash'].includes(o.kind))continue;
      if(w===2&&!open.has(i+1))continue;
      const d=Math.abs(o.x-x)+Math.abs(o.y-y);
      if(d<dist){best=i;dist=d;}
    }
    if(best!==null){
      o.x=best%COLS;o.y=Math.floor(best/COLS);o.w=w;
      for(let i=0;i<w;i++)open.delete(best+i);
    }
    o.floorCh=top===bottom?'y':'a';
    if(o.solid)markObj(g,o);
  }
}

/* 4 x 5 的街区类型表（行 = 南北，列 = 东西） */
/* 4 x 5 街区：住宅为主，配少量公园/广场/空地 */
const LOT_PLAN = [
  ['house',        'residence', 'park',       'residence'],
  ['mall',         'park',      'residence',  'square'],
  ['residence',    'residence', 'lot',        'park'],
  ['park',         'square',    'residence',  'lot'],
  ['residence',    'residence', 'park',       'supermarket']
];

/* 住宅地块的宽度限制
   ---------------------------------------------------------
   出生点那栋房子内部有 33x15，房间是 11x7 / 12x7 这种大格；
   而 4x5 街区里靠右的三列地块只有 16 格宽，扣掉两侧院墙和边距
   只剩 13 格，切出来每间房 7x5 —— 放不下 4x3 的床和 3x2 的浴缸，
   所以邻居家看起来必然比出生点那栋"矮一档"。

   解决办法：把住宅地块横向合并成两格宽（16+16+中间的路一起算），
   让住宅内部也能有 20~28 格的宽度。合并后这块地上只放一栋房子，
   密度反而更接近出生点那栋。
   --------------------------------------------------------- */
const RESIDENCE_WIDE = true;

function addProp(kind, tx, ty, w, h, extra){
  const o = Object.assign({
    kind, x:tx, y:ty, w:w||1, h:h||1, floor:0,
    breakable: PROP_HP[kind] !== undefined,
    hp: PROP_HP[kind] || 0, maxHp: PROP_HP[kind] || 0,
    broken:false, solid: !PASSABLE.has(kind)
  }, extra || {});
  if (kind === 'parkedcar') o.solid = false;
  if (o.solid) markObj(CURRENT_GRID, o);
  CITY_OBJS.push(o);
  return o;
}
function addTree(tx, ty){
  addProp('tree', tx, ty);
}
function addBuilding(tx, ty, w, h){
  if (w < 3 || h < 3) return;
  addProp('building', tx, ty, w, h);
}

/* 可破坏物的血量 */
const PROP_HP = {
  fence: 3, crate: 5, barrel: 4, planter: 4, vending: 8,
  parkedcar: 7, trash: 2, tree: 6, bench: 3, dumpster: 6,
  hydrant: 4, trafficlight: 6, scaffold: 5,
  cart: 3, shelf: 4, counter2: 6, freezer: 7,
  container: 14, bricks: 4, pond: 999, pitmark: 999, rock: 5,
  parkingline: 999, fountain: 999, escalator: 999, sand: 999
};
const PASSABLE = new Set([
  'tree','bench','trash','hydrant','parkedcar','parkedcar2','rail','beam','rug',
  'hole','sewer','lamp','stairs','pipe','cart','parkingline','escalator',
  'coffee','garden','freezer','sand','pond','pitmark','rug','stool','plantlittle','trashcan',
  'mirror','bathmat','papers','hood','frame','nightstand','tvstand','bookshelf','washer','basin'
]);
const FLAMMABLE = new Set([
  'tree','fence','crate','barrel','bench','trash','vending','building','scaffold',
  'dumpster','planter','shelf','freezer','cart','container','hedge'
]);

/* =========================================================
   二楼：只有房子 + 露台，外面是空的
   ========================================================= */
function buildAttic(){
  ATTIC_OBJS.length = 0;
  buildHouseAttic(blankGrid());
  MAP.attic.grid = ATTIC_GRID.slice();
  MAP.attic.objs = ATTIC_OBJS;
  makeFree('attic');
}

/* =========================================================
   可达格
   ========================================================= */
/* 可达格。BFS 每 1.25 秒会在受损后重算一次，整张 1920×1024 网格要扫两遍：
   一次查可达，一次查街道净空。净空只取决于城市静态规划（机场、港区、站口、
   步道），所以按格缓存；栈与 visited 复用，遍历顺序保持原来的后进先出，
   MAP.free 的内容与顺序和原来逐项一致。 */
const FREE_BLOCK_CODE=new Uint8Array(128);
for(const ch of BLOCK)if(ch.charCodeAt(0)<128)FREE_BLOCK_CODE[ch.charCodeAt(0)]=1;
const FREE_CELLS=COLS*ROWS;
let freeSeenMap={ground:new Uint8Array(FREE_CELLS),attic:new Uint8Array(FREE_CELLS)};
let freeStack=new Int32Array(1<<20),freeClear=null,freeProps=new Set();
let freeCellObj=null,freeObjPool=[];
function makeFree(name){
  const g = MAP[name].grid;
  const seed = name === 'ground'
    ? [HOUSE.dx + 18, HOUSE.dy + 12]
    : [HOUSE.dx + 18, HOUSE.dy + 11];
  let freeSeen = freeSeenMap[name];
  if(!freeSeen||freeSeen.length!==FREE_CELLS)freeSeen=freeSeenMap[name]=new Uint8Array(FREE_CELLS);
  else freeSeen.fill(0);
  let sp=0;
  freeStack[sp++]=seed[1]*COLS + seed[0];
  const out = [];
  const outdoor=name==='ground' && typeof CITY3D!=='undefined';
  const props=freeProps;
  props.clear();
  if(outdoor){
    for(const o of CITY_OBJS){
      if(o.solid || o.broken || o.floor || o.kind==='parkingline')continue;
      for(let j=o.y;j<o.y+o.h;j++)for(let i=o.x;i<o.x+o.w;i++)props.add(j*COLS+i);
    }
    if(!freeClear||freeClear.length!==FREE_CELLS)freeClear=new Uint8Array(FREE_CELLS);
  }
  while (sp>0){
    const cur = freeStack[--sp];
    const y = (cur / COLS) | 0, x = cur - y * COLS;
    if (x<1||y<1||x>COLS-2||y>ROWS-2) continue;
    if (freeSeen[cur]) continue;
    const ch = g[y][x];
    if (ch && (ch.charCodeAt(0)<128 ? FREE_BLOCK_CODE[ch.charCodeAt(0)] : BLOCK.has(ch))) continue;
    freeSeen[cur] = 1;
    let take = !outdoor;
    if(outdoor && !props.has(cur)){
      // 1 = 街道净空（原 clearway 为真），2 = 可作落点。净空只取决于静态城市规划。
      let v=freeClear[cur];
      if(v===0){v=STREET_SPACE.clearway(x,y)?1:2;freeClear[cur]=v;}
      take = v!==1;
    }
    if(take){
      // 同一格复用同一个 {x,y} 对象，避免每次重算分配十万个短命对象。
      let oi=freeCellObj?freeCellObj[cur]:0;
      if(oi){out.push(freeObjPool[oi-1]);}
      else{
        if(!freeCellObj)freeCellObj=new Int32Array(FREE_CELLS);
        const o={x,y};freeObjPool.push(o);freeCellObj[cur]=freeObjPool.length;out.push(o);
      }
    }
    if(sp+4>freeStack.length){const bigger=new Int32Array(freeStack.length*2);bigger.set(freeStack);freeStack=bigger;}
    freeStack[sp++]=cur+1;freeStack[sp++]=cur-1;freeStack[sp++]=cur+COLS;freeStack[sp++]=cur-COLS;
  }
  MAP[name].free = out;
}

function expandFree(floor, rects){
  const name = floor === 1 ? 'attic' : 'ground';
  const freeSeen = freeSeenMap[name];
  const out = MAP[name]?.free;
  const g = MAP[name]?.grid;
  if(!freeSeen||!out||!g||!rects||!rects.length){makeFree(name);return;}
  const outdoor=name==='ground' && typeof CITY3D!=='undefined';
  if(outdoor && (!freeClear||freeClear.length!==FREE_CELLS))freeClear=new Uint8Array(FREE_CELLS);
  let sp=0;
  for(let ri=0;ri<rects.length;ri++){
    const [x0,y0,x1,y1]=rects[ri];
    const ax=Math.max(1,x0|0),ay=Math.max(1,y0|0),bx=Math.min(COLS-2,x1|0),by=Math.min(ROWS-2,y1|0);
    for(let y=ay;y<=by;y++){
      const row=y*COLS;
      for(let x=ax;x<=bx;x++){
        const cur=row+x;
        if(freeSeen[cur])continue;
        if(freeSeen[cur-1]||freeSeen[cur+1]||freeSeen[cur-COLS]||freeSeen[cur+COLS]){
          freeStack[sp++]=cur;
        }
      }
    }
  }
  while(sp>0){
    const cur=freeStack[--sp];
    const y=(cur/COLS)|0,x=cur-y*COLS;
    if(x<1||y<1||x>COLS-2||y>ROWS-2)continue;
    if(freeSeen[cur])continue;
    const ch=g[y][x];
    if(ch&&(ch.charCodeAt(0)<128?FREE_BLOCK_CODE[ch.charCodeAt(0)]:BLOCK.has(ch)))continue;
    freeSeen[cur]=1;
    let take=!outdoor;
    if(outdoor){
      let v=freeClear[cur];
      if(v===0){v=STREET_SPACE.clearway(x,y)?1:2;freeClear[cur]=v;}
      take=v!==1;
    }
    if(take){
      let oi=freeCellObj?freeCellObj[cur]:0;
      if(oi){out.push(freeObjPool[oi-1]);}
      else{
        if(!freeCellObj)freeCellObj=new Int32Array(FREE_CELLS);
        const o={x,y};freeObjPool.push(o);freeCellObj[cur]=freeObjPool.length;out.push(o);
      }
    }
    if(sp+4>freeStack.length){const bigger=new Int32Array(freeStack.length*2);bigger.set(freeStack);freeStack=bigger;}
    if(!freeSeen[cur+1])freeStack[sp++]=cur+1;
    if(!freeSeen[cur-1])freeStack[sp++]=cur-1;
    if(!freeSeen[cur+COLS])freeStack[sp++]=cur+COLS;
    if(!freeSeen[cur-COLS])freeStack[sp++]=cur-COLS;
  }
}

function refreshFree(floor){
  makeFree(floor === 1 ? 'attic' : 'ground');
}

function isBlockedTile(cx, cy){
  return BLOCK.has(tileFloorKind(cx,cy));
}
function tileFloorKind(cx, cy){
  const g = MAP[G.floor]?.grid;
  if (!g || !Number.isFinite(cx) || !Number.isFinite(cy)) return '#';
  if (G.inBuilding) return g[cy]?.[cx] ?? '#';
  if ((cx<0 || cy<0) && G.floor===0 && typeof CITY3D!=='undefined' && CITY3D.fringe)
    return CITY3D.fringe.cell(cx,cy);
  if (cx<0||cy<0||cy>=g.length||cx>=COLS||cy>=ROWS) return '#';
  return g[cy]?.[cx] ?? '#';
}

const FLOOR_NAME = ['一层 · 街上', '二层 · 阁楼'];

/* =========================================================
   路面判定
   ========================================================= */
function isRoadTileX(cx){
  for (const [a,b] of CITY.roadsX) if (cx >= a && cx <= b) return true;
  return false;
}
function isRoadTileY(cy){
  for (const [a,b] of CITY.roadsY) if (cy >= a && cy <= b) return true;
  return false;
}
/* 旧城采用完整纵横街。扩展区只有实际落在路面上的格子算车道。 */
function isRoadCell(x, y){
  if (typeof G!=='undefined' && G.inBuilding) return false;
  if ((x<0 || y<0) && typeof CITY3D!=='undefined' && CITY3D.fringe) return CITY3D.fringe.cell(x,y)==='=';
  if (typeof CITY3D !== 'undefined' && CITY3D){
    const {x1,y1}=CITY3D.LEGACY;
    if(x===0||y===0||x>=x1||y>=y1){
      // 原封图边界的一格已接到街道和人行道。按实际拼接后的路面判断。
      const rows=x<=x1 && y<=y1 && MAP.ground.grid ? MAP.ground.grid : CITY3D._ground;
      return rows[Math.floor(y)]?.[Math.floor(x)]==='=';
    }
  }
  return isRoadTileX(x) || isRoadTileY(y);
}
/* 是不是站在车道上（世界坐标） */
function onRoad(x, y){
  // 取整后再查道路区间，避免把最外侧车道的格子内部误判为路外。
  return G.floor === 0 && !G.inBuilding && isRoadPoint(x, y);
}
function onTerraceEdge(){
  if (G.floor !== 1) return false;
  const cy = rat.y / TILE;
  return cy >= TERRACE.r1 - 0.35 && cy <= TERRACE.r1 + 1.2;
}

/* =========================================================
   破坏
   ========================================================= */
const BREAK_SCORE = {
  fence: 70, crate: 120, barrel: 100, planter: 90, vending: 300,
  parkedcar: 180, trash: 50, tree: 220, bench: 80, dumpster: 260,
  hydrant: 120, trafficlight: 240, scaffold: 160, wall: 60
};

/* 物件被砸
   indirect=true 表示不是玩家亲手砸的（车撞 / 火 / 爆炸连锁），
   这种给的分要打折，否则一次爆炸白送一千多。 */
function damageObject(o, amount, indirect, fromRat = !indirect){
  if (!o || !o.breakable || o.broken) return false;
  if(typeof CITYDAMAGE!=='undefined' && !CITYDAMAGE.canDamageVehicle(o,fromRat))return false;
  if(o.family==='room' && typeof CITYDAMAGE!=='undefined')
    return CITYDAMAGE.damage(o,amount,indirect,fromRat);
  o.hp -= amount;
  o.hitFlash = 0.22;
  if(window.TideDynamics && o.hp>0 && !indirect)TideDynamics.dent({x:o.x+o.w/2,z:o.y+o.h/2,y:(G.floor?3.2:0)+.37},o.kind==='parkedcar'||o.kind==='parkedcar2'?'metal':'wood',o.hp);

  const px = (o.x + o.w/2)*TILE;
  const py = (o.y + o.h/2)*TILE;
  burst(px, py, 6, '#c8b596', 150);
  addNoise(9, px, py);

  if (o.hp > 0){
    if(indirect)return false;
    sfx.hitBreak();
    addText(px, py - 24, Math.max(1, Math.ceil(o.hp)) + ' 下', '#e0cba8', 11);
    G.shake = Math.max(G.shake, 0.3); G.shakeT = 0.07;
    return false;
  }

  const wasSolid = o.solid !== false;
  o.broken = true;
  o.solid = false;
  const name = o.floor === 1 ? 'attic' : 'ground';
  if (!G.pursuit || wasSolid) unmarkObj(MAP[name].grid, o);
  if(typeof CITYDAMAGE==='undefined')refreshFree(o.floor);
  else if(wasSolid)CITYDAMAGE.dirtyFloor(o.floor||0,o.x,o.y,o.x+(o.w||1)-1,o.y+(o.h||1)-1);
  breakReward(o, px, py, indirect, fromRat);
  if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.legacy(o,indirect,fromRat);
  return true;
}

function breakReward(o, px, py, indirect, fromRat){
  const base = BREAK_SCORE[o.kind] || 100;
  // 自己砸的算全价；被车/火带走的只有三成
  const gain = indirect ? Math.round(base * 0.3) : base;
  const fee=bookIncident(fromRat && 'broken',gain,o.kind,{indirect,at:{x:px/TILE,z:py/TILE}});
  if (G.pursuit && fee && !indirect) G.pursuit.directBroken++;
  G.broken = (G.broken || 0) + 1;

  if (!G.pursuit && !indirect) popText(px, py - 20, '砸烂 ' + fee, '#ffd08a', 22);
  burst(px, py, 16, '#b8a288', 260);
  burst(px, py, 8, '#8a7458', 180);
  ring(px, py, '#e8d0a8', 4, 60, 0.35);
  sfx.crashBreak();
  G.shake = Math.max(G.shake, 0.7); G.shakeT = 0.12;
  G.hitStop = 0.03;
  addNoise(14, px, py);

  // 碎片
  for (let i=0;i<6;i++){
    const a = rnd(0, TAU), d = rnd(10, 44);
    addDebris(px + Math.cos(a)*d, py + Math.sin(a)*d, o.floor);
  }
}

function addDebris(x, y, floor){
  Stains.add({
    x, y, type:'debris', r: rnd(5, 9), life:0, runny:0,
    seed: rnd(0,TAU), smear:0, fresh:1, floor,
    washed:0, grip:0, hot:0, debris:true,
    onRoad:false, slipChance:0, flat:true
  });
}

/* ---- 墙：格子里的 '#' 也能打穿 ---- */
function damageWall(cx, cy, amount, indirect, fromRat = !indirect){
  if(typeof CITYDAMAGE!=='undefined'){
    if(G.inBuilding)return CITYDAMAGE.roomWall(cx,cy,amount,indirect,fromRat);
    if(!G.floor){
      const b=CITY3D.buildingAt(cx,cy);
      if(b)return CITYBREACH.hit(b,cx,cy,amount,indirect,fromRat);
    }
  }
  const g = MAP[G.floor].grid;
  if (cy<1||cy>ROWS-2||cx<1||cx>COLS-2) return false;
  if (g[cy][cx] !== '#') return false;

  const key = G.floor*ROWS*COLS + cy*COLS + cx;
  G.wallHp = G.wallHp || {};
  const before = G.wallHp[key] ?? 5, hp = before - amount;
  const px = cx*TILE + TILE/2, py = cy*TILE + TILE/2;

  if (hp > 0){
    G.wallHp[key] = hp;
    // 老宅隔断只有约 21 厘米厚。从朝向玩家的墙面弹出碎屑，避免埋在墙心。
    // 持续火烤只在初次受损和跌破半血时喷屑，冲撞则每次反馈。
    if(typeof WRECK3!=='undefined' && (!indirect || before===5 || before>2.5&&hp<=2.5)){
      const {w,d}=CONTACT3.partition(cx,cy),base=G.floor?FLOOR1_Y:0;
      const dx=(rat.x-px)/TILE,dz=(rat.y-py)/TILE;
      const len=Math.max(.001,Math.hypot(dx,dz));
      const scale=.5/Math.max(.001,Math.abs(dx)/w,Math.abs(dz)/d)+.055/len;
      const p={x:cx+.5+dx*scale,z:cy+.5+dz*scale,y:base+.46,base,dx:dx/len,dz:dz/len};
      WRECK3.scatter(p,'stone',indirect?3:8,indirect?.58:.97);
      if(!indirect)window.TideDynamics?.dent(p,'stone',hp);
    }
    if(indirect)return false;
    burst(px, py, 5, '#8f8b86', 130);
    sfx.hitBreak();
    addNoise(10, px, py);
    return false;
  }

  // 打穿：变成地板
  g[cy][cx] = 'x';
  window.TideDynamics?.invalidate();
  if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.wallDust(cx,cy);
  if(typeof CONTACT3!=='undefined' && CONTACT3.ready)CONTACT3.breach(cx,cy);
  delete G.wallHp[key];
  if(typeof CITYDAMAGE==='undefined')refreshFree(G.floor);
  else CITYDAMAGE.dirtyFloor(G.floor,cx,cy,cx,cy);

  const gain = BREAK_SCORE.wall;
  const fee = bookIncident(fromRat && 'wallsBroken',gain,'wall',{indirect,at:{x:px/TILE,z:py/TILE}});
  if (G.pursuit && fee && !indirect) G.pursuit.directWalls++;
  G.wallsBroken = (G.wallsBroken || 0) + 1;
  if (!G.pursuit && fee) popText(px, py - 16, '墙穿了 ' + fee, '#ffd0a0', 20);
  burst(px, py, 14, '#a8a49c', 240);
  burst(px, py, 7, '#6a665f', 170);
  ring(px, py, '#c8c2b6', 4, 52, 0.34);
  sfx.crashBreak();
  G.shake = Math.max(G.shake, 0.75); G.shakeT = 0.12;
  G.hitStop = 0.03;
  addNoise(20, px, py);
  for (let i=0;i<5;i++) addDebris(px + rnd(-26,26), py + rnd(-26,26), G.floor);
  return true;
}

/* 老鼠冲刺撞物件（撞人另有一套：ratHitNPCs） */
function ratSmashCheck(){
  if (rat.dashT <= 0 || G.inPipe) return;
  if (rat.smashCool > 0) return;
  if (typeof CONTACT3!=='undefined' && CONTACT3.ready) return CONTACT3.smash();

  const r = 18;
  for (const o of MAP[G.floor].objs){
    if (!o.breakable || o.broken) continue;
    const ox = o.x*TILE, oy = o.y*TILE, ow = o.w*TILE, oh = o.h*TILE;
    const nx = clamp(rat.x, ox, ox+ow);
    const ny = clamp(rat.y, oy, oy+oh);
    if ((rat.x-nx)*(rat.x-nx) + (rat.y-ny)*(rat.y-ny) > r*r) continue;

    rat.smashCool = 0.35;
    damageObject(o, G.pursuit ? 2 : 1);
    rat.dashT = 0;
    rat.vx *= -0.45; rat.vy *= -0.45;
    burst(rat.x, rat.y, 5, '#d8c8a8', 120);
    return;
  }

  // 冲刺撞墙：按冲刺方向找一个"够近"的墙格去磨
  const cx = Math.floor(rat.x/TILE), cy = Math.floor(rat.y/TILE);
  const fwd = Math.hypot(rat.vx, rat.vy) > 20
    ? Math.atan2(rat.vy, rat.vx)
    : rat.ang;
  // 冲刺方向优先，其次是四邻
  const cand = [
    [Math.round(Math.cos(fwd)), Math.round(Math.sin(fwd))],
    [Math.sign(Math.cos(fwd)) || 1, 0],
    [0, Math.sign(Math.sin(fwd)) || 1],
    [1,0], [-1,0], [0,1], [0,-1]
  ];
  for (const [dx,dy] of cand){
    if (!dx && !dy) continue;
    // 沿这个方向找最多两格，命中就砸
    for (let step=1; step<=2; step++){
      const tx = cx + dx*step, ty = cy + dy*step;
      if (tileFloorKind(tx, ty) !== '#') continue;
      rat.smashCool = 0.35;
      damageWall(tx, ty, G.pursuit ? 2 : 1);
      rat.dashT = 0;
      rat.vx *= -0.45; rat.vy *= -0.45;
      return;
    }
  }
}

/* =========================================================
   视口 / 相机
   ========================================================= */
function resize(){
  DPR = Math.min(2, window.devicePixelRatio || 1);
  const r = cvs.getBoundingClientRect();
  VW = r.width || window.innerWidth;
  VH = r.height || window.innerHeight;
  cvs.width = Math.round(VW*DPR);
  cvs.height = Math.round(VH*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);

  // 世界比一屏大得多：相机跟着老鼠走。
  // zoom 下限保证一个房间看得清，上限避免在小屏上糊成一片。
  /* zoom 决定"视野有多大"和"东西看起来多大"。
     0.9 的时候一屏能看到 20x14 格，但家具只有 36px 宽，
     老鼠在屏幕上也显得慢。提到 1.15：一屏 15x11 格，
     刚好一栋房子的大小，家具 46px，动作幅度看起来才够。 */
  cam.zoom = clamp(Math.max(VW/COLS/TILE, VH/ROWS/TILE) * 2.2, 1.05, 1.7);
  clampCam();
}
window.addEventListener('resize', () => { resize(); });

function clampCam(){
  const vw = VW/cam.zoom, vh = VH/cam.zoom;
  cam.x = (vw >= W) ? (W-vw)*0.5 : clamp(cam.x, 0, W-vw);
  cam.y = (vh >= H) ? (H-vh)*0.5 : clamp(cam.y, 0, H-vh);
}

/* 某个世界坐标是不是落在路上（横路或纵路都算）
   只看坐标，不看楼层：二楼露台往下扔东西时也要用它判落点。 */
function isRoadPoint(x, y){
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
  return isRoadCell(cx, cy);
}
