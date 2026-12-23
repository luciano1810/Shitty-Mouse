/* =========================================================
   6. 碰撞
   ========================================================= */
function nearestFreeSpot(x, y, floor){
  const m = MAP[floor===undefined?G.floor:floor];
  const free3 = typeof CONTACT3!=='undefined' && CONTACT3.ready
    ? (a,b)=>!CONTACT3.blocked((a+.5)*TILE,(b+.5)*TILE,13,floor,.53) : null;
  let best = null, bd = 1e18;
  const cx = Math.floor(x/TILE), cy = Math.floor(y/TILE);
  // 附近的可走格优先，西北角在旧网格外，不在 m.free 列表中。
  if(coastBounds && m===MAP[0] && !G.inBuilding && (cx<2 || cy<2)){
    for(let b=cy-6;b<=cy+6;b++) for(let a=cx-6;a<=cx+6;a++){
      const d=(a-cx)**2+(b-cy)**2;
      if(d>=bd || BLOCK.has(a<0||b<0?coastBounds.cell(a,b):m.grid[b]?.[a]||'#'))continue;
      if(free3 && !free3(a,b))continue;
      best={x:a,y:b}; bd=d;
    }
    if(best)return {x:(best.x+.5)*TILE,y:(best.y+.5)*TILE};
  }
  for (const f of m.free){
    const d = (f.x-cx)*(f.x-cx) + (f.y-cy)*(f.y-cy);
    if (d < bd && (!free3 || free3(f.x,f.y))){ bd = d; best = f; }
  }
  if (!best) return null;
  return { x: best.x*TILE+TILE/2, y: best.y*TILE+TILE/2 };
}

function unstick(o, r){
  if(typeof CONTACT3!=='undefined' && CONTACT3.ready){
    // 旧脱困圆比老鼠和猫的躯干宽，不能把已经贴墙站稳的角色瞬移到其他格。
    const body=o===rat?CONTACT3.mouse:null;
    const radius=body?body.waist*TILE*.95:(o.def?.eye!=null||o.stray!=null)?4.3:r*.68;
    if(!CONTACT3.blocked(o.x,o.y,radius,o.floor??G.floor,body?.height??.245))return false;
  }else if (!isBlockedAt(o.x, o.y, r)) return false;
  const sp = nearestFreeSpot(o.x, o.y, o.floor);
  if (!sp) return false;
  o.x = sp.x; o.y = sp.y;
  o.vx = 0; o.vy = 0;
  return true;
}

function isBlockedAt(x, y, r){
  if (typeof CONTACT3!=='undefined' && CONTACT3.ready) return CONTACT3.blocked(x,y,r);
  const c0 = Math.floor((x-r)/TILE), c1 = Math.floor((x+r)/TILE);
  const r0 = Math.floor((y-r)/TILE), r1 = Math.floor((y+r)/TILE);
  for (let cy=r0; cy<=r1; cy++) for (let cx=c0; cx<=c1; cx++){
    if (!BLOCK.has(tileFloorKind(cx,cy))) continue;
    const nx = clamp(x, cx*TILE, cx*TILE+TILE);
    const ny = clamp(y, cy*TILE, cy*TILE+TILE);
    if ((x-nx)*(x-nx) + (y-ny)*(y-ny) < r*r) return true;
  }
  return false;
}

function resolveTile(o, r, fromX, fromY){
  if (typeof CONTACT3!=='undefined' && CONTACT3.ready) return CONTACT3.resolve(o,r,fromX,fromY);
  for (let pass=0; pass<2; pass++){
    const c0 = Math.floor((o.x-r)/TILE), c1 = Math.floor((o.x+r)/TILE);
    const r0 = Math.floor((o.y-r)/TILE), r1 = Math.floor((o.y+r)/TILE);
    for (let cy=r0; cy<=r1; cy++) for (let cx=c0; cx<=c1; cx++){
      const ch = tileFloorKind(cx, cy);
      if (!BLOCK.has(ch)) continue;
      const bx = cx*TILE, by = cy*TILE;
      const nx = clamp(o.x, bx, bx+TILE), ny = clamp(o.y, by, by+TILE);
      const dx = o.x-nx, dy = o.y-ny;
      const d2 = dx*dx+dy*dy;
      if (d2 > r*r) continue;
      if (d2 > 0.0001){
        const d = Math.sqrt(d2);
        o.x += dx/d*(r-d+0.01);
        o.y += dy/d*(r-d+0.01);
      } else {
        // 圆心在格子里：往最近的一边推
        const L = o.x-bx, R = bx+TILE-o.x, T = o.y-by, B = by+TILE-o.y;
        const m = Math.min(L,R,T,B);
        if (m === L) o.x = bx - r;
        else if (m === R) o.x = bx+TILE + r;
        else if (m === T) o.y = by - r;
        else o.y = by+TILE + r;
      }
    }
  }
}

/* 视线：格子 DDA，墙壁/家具挡视线 */
function lineOfSight(x0,y0,x1,y1){
  if(!Number.isFinite(x0+y0+x1+y1))return false;
  if (typeof CONTACT3!=='undefined' && CONTACT3.ready) return CONTACT3.sight(x0,y0,x1,y1);
  const d = Math.hypot(x1-x0, y1-y0);
  const steps = Math.ceil(d/14);
  for (let i=1;i<steps;i++){
    const t = i/steps;
    const x = x0+(x1-x0)*t, y = y0+(y1-y0)*t;
    if (BLOCK.has(tileFloorKind(Math.floor(x/TILE), Math.floor(y/TILE)))) return false;
  }
  return true;
}

/* 寻路缓存按访问批次复用。跨区格号超过 16 位，父节点必须保存完整索引。 */
const coastBounds = typeof CITY3D!=='undefined' && CITY3D.fringe;
const pathLeft = coastBounds ? coastBounds.left : 0;
const pathTop = coastBounds ? coastBounds.top : 0;
const pathWidth = COLS - pathLeft;
const pathSize = pathWidth * (ROWS-pathTop);
const pathParent = new Int32Array(pathSize);
const pathVisited = new Uint32Array(pathSize);
const pathQueue = new Int32Array(Math.min(pathSize,64001));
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
  const checkProps = typeof CONTACT3!=='undefined' && CONTACT3.ready;
  function blocked(x,y){
    if(avoidCell && avoidCell(x+.5,y+.5))return true;
    if(checkProps && CONTACT3.aiBlocked(x,y,floor))return true;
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
        if (blocked(xx,yy)) continue;
        const d = dx*dx + dy*dy;
        if (d < bd){ bd = d; best = { x: xx, y: yy }; }
      }
    }
    if (!best) return null;
    t[0] = best.x; t[1] = best.y;
  }
  if (s[0]<left || s[0]>=COLS || s[1]<top || s[1]>=ROWS) return null;
  pathGeneration = (pathGeneration + 1) >>> 0;
  if (!pathGeneration){ pathVisited.fill(0); pathGeneration = 1; }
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
  const DIRS8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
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
    for (let k=0;k<8;k++){
      const d = DIRS8[k];
      const nx = cx + d[0], ny = cy + d[1];
      if (!canStep(nx, ny)) continue;
      // 斜向移动必须确保两侧相邻正交格均无阻挡，避免切墙角穿模
      if (k >= 4 && (!canStep(cx + d[0], cy) || !canStep(cx, cy + d[1]))) continue;
      const ni = pathIndex(nx,ny);
      if (pathVisited[ni] === pathGeneration) continue;
      pathVisited[ni] = pathGeneration;
      prev[ni] = cur;
      q[tail++] = ni;
    }
  }
  return null;
}

