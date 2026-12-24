// 栈桥边缘、护栏开口与海面读取同一份城市地格。深水区之外不沿岛屿岸线加墙。
function waterfrontPlan(city){
  const {COLS:worldCols,ROWS:worldRows,_ground:grid,waterRects}=city;
  const WALKABLE = { 'y': 1, 'c': 1, 'g': 1, 'z': 1, 'a': 1, '.': 1 };
  const {east,south}=STREET_SPACE;
  const openings=[];
  const PIER_SPECS = [];
  const STAIR_SPECS = [
    { rect: 2, side: 'W', x: Math.floor(east(445)), y: Math.floor(south(147)), w: 2.2 },
    { rect: 5, side: 'W', x: Math.floor(east(464)), y: Math.floor(south(269)), w: 2.0 }
  ];
  // 可见木板、碰撞面和步行高度均由同一个栈桥范围决定。
  for(const p of city.piers){
    const axis=p.x1-p.x0>=p.y1-p.y0?'x':'z';
    const rect={'pier-fish':2,'pier-cargo':5,'pier-yacht':6,'pier-heron':7}[p.id];
    if(rect==null)continue;
    PIER_SPECS.push({id:p.id,rect,axis,x0:p.x0,x1:p.x1+1,z0:p.y0,z1:p.y1+1,
      rootSide:axis==='x'?'W':p.id==='pier-heron'?'N':'S'});
  }
  const waterOwner=new Int16Array(worldCols*worldRows);
  waterOwner.fill(-1);
  const cellAt=(x,z)=>x<0||z<0||x>=worldCols||z>=worldRows?'#':grid[z][x];
  const isWater=(x,z)=>cellAt(x,z)==='w2';
  const rectInfo=waterRects.map(({x0,y0,x1,y1},index)=>{
    const cells=[];
    for(let y=Math.max(0,y0);y<=Math.min(y1,worldRows-1);y++){
      for(let x=Math.max(0,x0);x<=Math.min(x1,worldCols-1);x++){
        const i=y*worldCols+x;
        if(!isWater(x,y)||waterOwner[i]!==-1)continue;
        waterOwner[i]=index;
        cells.push({x,y});
      }
    }
    return {cells};
  });
  for (let i = 0; i < STAIR_SPECS.length; i++) {
    const s = STAIR_SPECS[i];
    openings.push({ rect: s.rect, side: s.side, a: s.y - s.w / 2 - 0.5, b: s.y + s.w / 2 + 0.5, kind: 'stairs' });
  }
  for (let i = 0; i < PIER_SPECS.length; i++) {
    const p = PIER_SPECS[i];
    const horiz = (p.rootSide === 'W' || p.rootSide === 'E');
    openings.push({
      rect: p.rect, side: p.rootSide,
      a: (horiz ? p.z0 : p.x0) - 0.7,
      b: (horiz ? p.z1 : p.x1) + 0.7,
      kind: 'pier'
    });
  }
  /* ---------------- 岸线 ---------------- */
  function waterDepth(x, y, dx, dy, max) {
    let d = 1;
    for (let i = 1; i < max; i++) {
      if (!isWater(x + dx * i, y + dy * i)) break;
      d++;
    }
    return d;
  }

  function collectShoreEdges() {
    const edges = [];
    const dirs = [['W', -1, 0], ['E', 1, 0], ['N', 0, -1], ['S', 0, 1]];
    for (let cy = 0; cy < worldRows; cy++) {
      for (let cx = 0; cx < worldCols; cx++) {
        if (cellAt(cx, cy) !== 'w2') continue;
        const ri = waterOwner[cy * worldCols + cx];
        for (let k = 0; k < 4; k++) {
          const side = dirs[k][0], dx = dirs[k][1], dy = dirs[k][2];
          const nx = cx + dx, ny = cy + dy;
          if (isWater(nx, ny)) continue;
          if (nx < 0 || ny < 0 || nx >= worldCols || ny >= worldRows) continue;
          const depth = waterDepth(cx, cy, -dx, -dy, 4);
          edges.push({
            x: cx, y: cy, side: side, rect: ri, inRect: ri >= 0, depth: depth,
            land: cellAt(nx, ny),
            open: ri >= 0 ? isOpening(ri, side, side === 'W' || side === 'E' ? cy : cx) : false
          });
        }
      }
    }
    return edges;
  }

  function isOpening(rect, side, coord) {
    for (let i = 0; i < openings.length; i++) {
      const o = openings[i];
      if (o.rect === rect && o.side === side && coord >= o.a && coord < o.b) return true;
    }
    return false;
  }
  /* 每段的实际水深：取段内边缘的最小值，浅滩不硬护栏 */
  function depthForRun(g, a0, a1) {
    let d = 0;
    for (let a = a0; a <= a1; a++) {
      const x = (g.side === 'W' || g.side === 'E') ? g.fixed : a;
      const y = (g.side === 'W' || g.side === 'E') ? a : g.fixed;
      const dx = g.side === 'W' ? 1 : (g.side === 'E' ? -1 : 0);
      const dy = g.side === 'N' ? 1 : (g.side === 'S' ? -1 : 0);
      const v = waterDepth(x, y, dx, dy, 4);
      if (v > d) d = v;
    }
    return d;
  }
  return {WALKABLE,worldCols,worldRows,waterRects,cellAt,waterOwner,rectInfo,isWater,
    collectShoreEdges,depthForRun,piers:PIER_SPECS,stairs:STAIR_SPECS};
}
