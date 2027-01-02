/* =========================================================
   空间单位与可通行网格
   ---------------------------------------------------------
   老城区 4 x 5 个街区（99 x 94 格，40px 一格）
   x 轴： 路(3) 房(34) 路(3) 楼(16) 路(3) 楼(16) 路(3) 楼(16) 路(3)
   y 轴： 路(3) 房(18) 路(3) 楼(14) 路(3) 楼(14) 路(3) 楼(14) 路(3) 楼(14) 路(3)

   房子在左上角那块地里。其余 19 块按类型生成：
   公园 / 楼群 / 空地 / 工地 / 广场。

   承重墙是可破坏的：格子里的 '#' 也能被打穿。
   ========================================================= */

let COLS, ROWS, W, H, coastBounds, legacyEdge, roadGrid;
let contactWorld;

/* ---------- 城市网格 ---------- */
const CITY = {
  roadsX: [[1,3],[38,40],[57,59],[76,78],[95,97]],
  roadsY: [[1,3],[22,24],[39,41],[56,58],[73,75],[90,92]],
  blocksX: [[4,37],[41,56],[60,75],[79,94]],
  blocksY: [[4,21],[25,38],[42,55],[59,72],[76,89]]
};

// 每次加载地图数据时绑定一次。重开时复用尺寸、路网及接触查询，换层只替换 MAP 中的格子。
function installTerrain({cols,rows,coast,legacy,ground,roadsX,roadsY},contact){
  COLS=cols; ROWS=rows;
  W=cols*TILE; H=rows*TILE;
  coastBounds=coast; legacyEdge=legacy; roadGrid=ground;
  contactWorld=contact;
  function extend(dst,spans){
    for(const [a,b] of spans)if(!dst.some(r=>r[0]===a&&r[1]===b))dst.push([a,b]);
  }
  extend(CITY.roadsX,roadsX);
  extend(CITY.roadsY,roadsY);
}

/* 老宅东墙在局部 x=25，墙外至地块边界是露天侧院。 */
const HOUSE = { dx:4, dy:4, iw:25, ih:15 };
/* 二楼露台：局部 y16..17 */
const TERRACE = { r0:HY(16), r1:HY(17), x0:HX(1), x1:HX(HOUSE.iw) };

const BLOCK = new Set(['#','X','V','~']);  // 外海不可涉水，老城的 w2 仍是浅水

/* 局部坐标 → 世界格 */
function HX(lx){ return HOUSE.dx + lx; }
function HY(ly){ return HOUSE.dy + ly; }

const MAP = {
  ground:{ grid:null, objs:[], free:[] },
  attic: { grid:[], objs:[], free:[] }
};
MAP[0] = MAP.ground;
MAP[1] = MAP.attic;

/* 街上所有可破坏/可交互的物件都进这里（房子里的在 house.js 里 push） */
const CITY_OBJS = [];
const RESIDENCES = [];   // 每个住宅一条：床的位置 + 门牌
const SUPERMARKETS = [];  // 每个超市一条：货架范围
let CURRENT_GRID = null;   // 生成期间指向正在写的网格

function isBlockedTile(cx, cy){
  return BLOCK.has(tileFloorKind(cx,cy));
}
function tileFloorKind(cx, cy){
  const g = MAP[G.floor]?.grid;
  if (!g || !Number.isFinite(cx) || !Number.isFinite(cy)) return '#';
  if (G.inBuilding) return g[cy]?.[cx] ?? '#';
  if ((cx<0 || cy<0) && G.floor===0 && coastBounds)
    return coastBounds.cell(cx,cy);
  if (cx<0||cy<0||cy>=g.length||cx>=COLS||cy>=ROWS) return '#';
  return g[cy]?.[cx] ?? '#';
}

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
  if (G.inBuilding) return false;
  if ((x<0 || y<0) && coastBounds) return coastBounds.cell(x,y)==='=';
  const {x1,y1}=legacyEdge;
  if(x===0||y===0||x>=x1||y>=y1){
    // 原封图边界的一格已接到街道和人行道。按实际拼接后的路面判断。
    const rows=x<=x1 && y<=y1 && MAP.ground.grid ? MAP.ground.grid : roadGrid;
    return rows[Math.floor(y)]?.[Math.floor(x)]==='=';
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
// 露台南侧是街道，东侧是侧院。阁楼地图在楼板以外用 # 填充，那里没有实体墙。
function beyondTerrace(x,z){
  return x>=TERRACE.x0 && z>=TERRACE.r0 && (x>=TERRACE.x1+1 || z>=TERRACE.r1+1);
}
/* 某个世界坐标是不是落在路上（横路或纵路都算）
   只看坐标，不看楼层：二楼露台往下扔东西时也要用它判落点。 */
function isRoadPoint(x, y){
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
  return isRoadCell(cx, cy);
}

/* 建图期间也要能安全查格子（不依赖 G.floor）。
   建图时 CURRENT_GRID 指向正在写的那张，写完之后才落到 MAP 上。 */
function staticGrid(){
  if (G.inBuilding) return MAP[0].grid;
  return CURRENT_GRID || MAP[0].grid;
}
function isBlockedTileStatic(cx, cy){
  return BLOCK.has(tileFloorKindStatic(cx,cy));
}
function tileFloorKindStatic(cx, cy){
  if(cx<0 || cy<0)return coastBounds && !G.inBuilding ? coastBounds.cell(cx,cy) : '#';
  const g=staticGrid();
  return g && g[cy] && g[cy][cx] || '#';
}
