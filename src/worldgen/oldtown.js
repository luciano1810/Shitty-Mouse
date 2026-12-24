// 街具、园林、码头与人群共用同一套投影和净空。投影只移动地标，
// 市场摊位、车辆和家具的尺寸仍以米计。
const STREET_SPACE=(()=>{
  const city=CITY3D;
  const east=city?.site?.x || (u=>u), south=city?.site?.z || (v=>v);
  const market={x0:Math.floor(east(441)),x1:Math.floor(east(444)),
    y0:Math.floor(south(135)),y1:Math.floor(south(150))};
  const approach=new Set(),stride=COLS+128;
  for(const b of city.allBuildings){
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
  OldTownBuildings.stamp(g,OldTownBuildings.home);

  /* ---- 新城与老城外缘接缝 ---- */
  CITY3D.paintGround(g);
  // 只连接室外边界一圈，保留下一格楼体和物件的碰撞。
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

  /* 新城门口：把建筑外墙上的门洞那一格挖成可走地面。
     实体滑门和门框提供碰撞，E 控制门扇。跨过门线后原地启用室内交互。 */
  for (const b of CITY3D.allBuildings){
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

  MAP.ground.grid = g;
  MAP.ground.objs = prepareDurability(CITY_OBJS);
  makeFree('ground');
}

/* 单个街区的内容 */
function buildBlock(g, bi, bj, x0, x1, y0, y1){
  const building=OldTownBuildings.at(bi,bj);
  if(building){
    // 出生屋连着露台，待四边的人行道铺完后一起画。
    if(building!==OldTownBuildings.home)OldTownBuildings.stamp(g,building);
    return;
  }
  const kind = LOT_PLAN[bj][bi];
  const w = x1-x0+1, h = y1-y0+1;

  switch (kind){
    case 'park': {
      carve(g, x0, y0, w, h, 'z');
      fillPark(g, bi, bj, x0, y0, x1, y1, w, h);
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
  OldTownBuildings.stamp(blankGrid(),OldTownBuildings.home,1);
  MAP.attic.grid = ATTIC_GRID.slice();
  MAP.attic.objs = prepareDurability(ATTIC_OBJS);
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
  const outdoor=name==='ground';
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
  const outdoor=name==='ground';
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
    if(!outdoor&&BuildingDamage.missing(OldTownBuildings.home.id,1,x,y))continue;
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
