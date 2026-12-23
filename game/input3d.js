/* =========================================================
   输入（3D 版）—— 模拟层需要的最小接口
   ---------------------------------------------------------
   鼠标和键盘由 runtime/controls.js 转发给 game/game3d.js。
   这里保留模拟层需要的指针、目标及蓄力状态。
   ========================================================= */

const ptr = {
  x:0, y:0, sx:0, sy:0, has:false,
  down:false, downT:0, charging:false,
  lastClickT:-9, lastClickX:0, lastClickY:0
};
let hover = null;
const clicks = [];

function screenToWorld(sx, sy){
  return { x: sx/cam.zoom + cam.x, y: sy/cam.zoom + cam.y };
}

let _srcGrid = null, _srcGridLen = -1, _srcGridFirst = null;
const _SRC_CELL = 640; // 16 * TILE
function _nearbySources(rx, ry, floor, out){
  if (!SOURCES || !SOURCES.length) return;
  if (!_srcGrid || _srcGridLen !== SOURCES.length || _srcGridFirst !== SOURCES[0]){
    _srcGrid = new Map();
    _srcGridLen = SOURCES.length;
    _srcGridFirst = SOURCES[0];
    for (let i = 0; i < SOURCES.length; i++){
      const s = SOURCES[i];
      const cx = Math.floor(s.x / _SRC_CELL), cy = Math.floor(s.y / _SRC_CELL);
      const k = ((cx + 2048) * 4096) + (cy + 2048);
      let cell = _srcGrid.get(k);
      if (!cell){ cell = []; _srcGrid.set(k, cell); }
      cell.push(s);
    }
  }
  const cx0 = Math.floor(rx / _SRC_CELL), cy0 = Math.floor(ry / _SRC_CELL);
  for (let ix = cx0 - 1; ix <= cx0 + 1; ix++){
    const row = (ix + 2048) * 4096;
    for (let iy = cy0 - 1; iy <= cy0 + 1; iy++){
      const cell = _srcGrid.get(row + (iy + 2048));
      if (!cell) continue;
      for (let i = 0; i < cell.length; i++){
        const s = cell[i];
        if (s.floor !== floor) continue;
        if (Math.abs(s.x - rx) > 320 || Math.abs(s.y - ry) > 320) continue;
        if (s.stock <= 0 || s.obj?.broken) continue;
        out.push({ kind:'source', ref:s, x:s.x, y:s.y, r:34, label:s.label });
      }
    }
  }
}

/* ---- 可交互物清单：道具 / 楼梯 / 管道 / 洞 / 街上的人 ---- */
function interactables(){
  const out = [];
  // 城市室内的容器由 CITYGAME 提供。人物和道具已随楼层切换。
  if(G.inPipe||G.fall)return out;
  if(rat.deck?.h?.id==='fy-dep')return TIDE_AIRPORT.nearby(null);
  if(rat.deck || rat.stairway || G.inBuilding?.riding)return out;
  if(typeof BAYRAIL!=='undefined' && BAYRAIL.active()){
    const t=BAYRAIL.target();return t?[t]:out;
  }
  const entrance=Burrow.focus();
  if(entrance)return [entrance];
  const rx = rat.x, ry = rat.y;
  if (!G.inBuilding) _nearbySources(rx, ry, G.floor, out);
  for (let i = 0; i < G.items.length; i++){
    const it = G.items[i];
    if (it.floor !== G.floor || it.cd > 0) continue;
    if (Math.abs(it.x - rx) > 320 || Math.abs(it.y - ry) > 320) continue;
    out.push({ kind:'item', ref:it, x:it.x, y:it.y, r:26, label:it.name });
  }
  if (G.floor === 0 && G.npcs){
    for (let i = 0; i < G.npcs.length; i++){
      const n = G.npcs[i];
      if (n.dead || n.state === 'slip') continue;
      if (Math.abs(n.x - rx) > 320 || Math.abs(n.y - ry) > 320) continue;
      if(n.floorRole){
        if(!n.launched && !n.burning && n.state!=='downed')
          out.push({kind:'npc',ref:n,x:n.x,y:n.y,r:22,talk:true,label:'询问'+n.floorRole[1]});
        continue;
      }
      out.push({
        kind:'npc', ref:n, x:n.x, y:n.y, r:22,
        label: n.name + ' · ' + (n.state==='walk' && n.routine ? n.kindName+' · '+(n.shiftExit?'离开':n.routine.label) : n.persona.label) +
               (n.carries ? '（拎着' + FOOD[n.carry].name + '）' : '')
      });
    }
  }
  if (!G.inBuilding && rx < 110 * TILE && ry < 110 * TILE){
    const fl = MAP[G.floor];
    let pipes = fl?._pipes;
    if (fl && !pipes){
      pipes = [];
      for (let i = 0; i < fl.objs.length; i++){
        const o = fl.objs[i];
        if (o.solid === false && o.kind === 'pipe') pipes.push(o);
      }
      fl._pipes = pipes;
    }
    if (pipes) for (let i = 0; i < pipes.length; i++){
      const o = pipes[i];
      if (o.broken) continue;
      const px = o.x * TILE + TILE / 2, py = o.y * TILE + TILE / 2;
      if (Math.abs(px - rx) > 320 || Math.abs(py - ry) > 320) continue;
      out.push({ kind:o.kind, ref:o, x:px, y:py, r:.98*TILE, label:'管道' });
    }
  }
  /* 20× 城市：建筑入口 / 电梯 / 出口 / 楼梯是虚拟目标，
     由 city3d 提供，不依赖 MAP.objs。 */
  for(const t of CITYGAME.interactables())out.push(t);
  return out;
}

function withinReach(t){return Interactions.reachable(t);}

/* 3D 里没有「鼠标世界坐标」，这两个函数保持空实现，
   由 game3d 用镜头射线/近距离判定代替。 */
function syncPointer(){}
function updateHover(){ hover = null; }

function endCharge(){
  if (ptr.down) ptr.down = false;
  if (ptr.charging){ ptr.charging = false; releaseCharge(); }
}

/* 3D 的移动由 game3d 覆盖 */
function moveInput(){ return { x:0, y:0 }; }
