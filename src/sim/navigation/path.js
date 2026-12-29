/* 寻路缓存按访问批次复用。跨区格号超过 16 位，父节点必须保存完整索引。 */
const pathLeft = coastBounds ? coastBounds.left : 0;
const pathTop = coastBounds ? coastBounds.top : 0;
const pathWidth = COLS - pathLeft;
const pathSize = pathWidth * (ROWS-pathTop);
const pathParent = new Int32Array(pathSize);
const pathVisited = new Uint32Array(pathSize);
const pathQueue = new Int32Array(Math.min(pathSize,64001));
// Queue orthogonal neighbors first. The last field names the two open
// orthogonal directions required for a diagonal, in the same order.
const pathSteps=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],
  [1,1,1|4],[1,-1,1|8],[-1,1,2|4],[-1,-1,2|8]];
function pathIndex(x,y){ return x-pathLeft+(y-pathTop)*pathWidth; }
function minWorldX(){return G.floor===0 && coastBounds ? pathLeft*TILE : TILE;}
function minWorldY(){return G.floor===0 && coastBounds ? pathTop*TILE : TILE;}
let pathGeneration = 0;
/* avoidRoad = true 时，寻路不会经过车道上（猫、主人、行人都用这个） */
function findPath(sx, sy, tx, ty, floor, avoidRoad, avoidCell, budget=16000){
  const g = MAP[floor].grid;
  const s = [Math.floor(sx/TILE), Math.floor(sy/TILE)];
  const t = [Math.floor(tx/TILE), Math.floor(ty/TILE)];
  const edge=floor===0 && coastBounds;
  const left=edge?pathLeft:1, top=edge?pathTop:1;
  const checkProps = contactWorld.ready;
  function blocked(x,y){
    if(avoidCell && avoidCell(x+.5,y+.5))return true;
    if(checkProps && contactWorld.aiBlocked(x,y,floor))return true;
    if(x<left || y<top || x>=COLS-1 || y>=ROWS-1)return true;
    return BLOCK.has(!G.inBuilding && (x<0||y<0) ? edge.cell(x,y) : (g[y]?.[x]??'#'));
  }
  if (blocked(t[0],t[1])){
    // 目标在墙里：只在目标周围找最近可走格，不再全图扫 17 万格。
    let best = null, bd = 1e9;
    const R = 14;
    for (let dy = -R; dy <= R; dy++){
      const yy = t[1] + dy;
      if (yy < top || yy > ROWS - 2) continue;
      for (let dx = -R; dx <= R; dx++){
        const xx = t[0] + dx;
        const d = dx*dx + dy*dy;
        if (d>=bd || blocked(xx,yy)) continue;
        bd = d; best = { x: xx, y: yy };
      }
    }
    if (!best) return null;
    t[0] = best.x; t[1] = best.y;
  }
  if (s[0]<left || s[0]>=COLS || s[1]<top || s[1]>=ROWS) return null;
  // Within a single search the fire, road and obstacle probes are constant.
  // Even stamps denote enqueued cells, odd stamps denote impassable cells.
  pathGeneration = (pathGeneration + 2) >>> 0;
  if (!pathGeneration){ pathVisited.fill(0); pathGeneration = 2; }
  const closed=pathGeneration+1;
  const q = pathQueue, prev = pathParent;
  let tail = 1;
  q[0] = pathIndex(s[0],s[1]);
  prev[q[0]] = -2;
  pathVisited[q[0]] = pathGeneration;
  const goal = pathIndex(t[0],t[1]);
  const canStep = (x, y) => !blocked(x, y) && !(avoidRoad && floor === 0 && isRoadCell(x, y));
  function clearLine(x0, y0, x1, y1){
    const dx = x1 - x0, dy = y1 - y0;
    const steps = Math.ceil(Math.hypot(dx, dy) / (TILE * 0.42));
    if (steps <= 1) return true;
    const road0 = floor === 0 && isRoadCell(Math.floor(x0 / TILE), Math.floor(y0 / TILE));
    for (let i = 1; i < steps; i++){
      const u = i / steps;
      const gx = Math.floor((x0 + dx * u) / TILE);
      const gy = Math.floor((y0 + dy * u) / TILE);
      if (!canStep(gx, gy)) return false;
      // 跨过马路时保留路中路点，便于猫/人过街判定与避车
      if (floor === 0 && !avoidRoad && isRoadCell(gx, gy) !== road0) return false;
    }
    return true;
  }
  function smoothPath(raw){
    if (raw.length <= 2) return raw;
    const out = [];
    let anchorX = sx, anchorY = sy, i = 0;
    while (i < raw.length){
      let far = i;
      const lim = Math.min(raw.length - 1, i + 8);
      for (let j = lim; j > i; j--){
        if (clearLine(anchorX, anchorY, raw[j].x, raw[j].y)){ far = j; break; }
      }
      out.push(raw[far]);
      anchorX = raw[far].x; anchorY = raw[far].y;
      i = far + 1;
    }
    return out;
  }
  let head = 0;
  while (head < tail){
    const cur = q[head++];
    /* 全城 BFS 无上限会在长路径上卡住整帧。
       只展开起点周围 16000 格；城市里的追逐/巡逻都在这个范围内。 */
    if (head > budget) return null;
    if (cur === goal){
      const path = [];
      let c = cur;
      while (c !== -2 && prev[c] >= 0){
        path.push({ x:(c%pathWidth+pathLeft+.5)*TILE, y:(((c/pathWidth)|0)+pathTop+.5)*TILE });
        c = prev[c];
      }
      path.reverse();
      return smoothPath(path);
    }
    const cx = cur%pathWidth+pathLeft, cy = ((cur/pathWidth)|0)+pathTop;
    let open=0;
    for (let k=0;k<8;k++){
      const d = pathSteps[k];
      if((open&d[2])!==d[2])continue;
      const nx = cx + d[0], ny = cy + d[1];
      if(nx<left||ny<top||nx>=COLS-1||ny>=ROWS-1)continue;
      const ni = pathIndex(nx,ny);
      if(pathVisited[ni]===closed)continue;
      const visited=pathVisited[ni]===pathGeneration;
      // The start can be inside a blocked cell. It must never be enqueued
      // twice, and must still block cutting a diagonal corner.
      if((!visited||ni===q[0])&&!canStep(nx,ny)){
        if(!visited)pathVisited[ni]=closed;
        continue;
      }
      if(k<4)open|=1<<k;
      if(visited)continue;
      pathVisited[ni] = pathGeneration;
      prev[ni] = cur;
      q[tail++] = ni;
    }
  }
  return null;
}
