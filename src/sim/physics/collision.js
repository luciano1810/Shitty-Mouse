/* =========================================================
   6. 碰撞
   ========================================================= */
// clearLegacy 到 bindLegacy 之间，开局/重开选出生点与路径探测只有地图数据。
// 绑定后同一入口使用场景碰撞，纯地图查询仍可在离线规划时工作。
function nearestFreeSpot(x, y, floor){
  const m = MAP[floor===undefined?G.floor:floor];
  const free3 = contactWorld.ready
    ? (a,b)=>!contactWorld.blocked((a+.5)*TILE,(b+.5)*TILE,13,floor,.53) : null;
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
  if(contactWorld.ready){
    // 旧脱困圆比老鼠和猫的躯干宽，不能把已经贴墙站稳的角色瞬移到其他格。
    const body=o===rat?contactWorld.mouse:null;
    const radius=body?body.waist*TILE*.95:(o.def?.eye!=null||o.stray!=null)?4.3:r*.68;
    if(!contactWorld.blocked(o.x,o.y,radius,o.floor??G.floor,body?.height??.245))return false;
  }else if (!isBlockedAt(o.x, o.y, r)) return false;
  const sp = nearestFreeSpot(o.x, o.y, o.floor);
  if (!sp) return false;
  o.x = sp.x; o.y = sp.y;
  o.vx = 0; o.vy = 0;
  return true;
}

function isBlockedAt(x, y, r){
  if (contactWorld.ready) return contactWorld.blocked(x,y,r);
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
  if (contactWorld.ready) return contactWorld.resolve(o,r,fromX,fromY);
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
function lineOfSight(x0,y0,x1,y1,fromH=.28,toH=.28){
  if(!Number.isFinite(x0+y0+x1+y1))return false;
  if (contactWorld.ready) return contactWorld.sight(x0,y0,x1,y1,null,fromH,toH);
  const d = Math.hypot(x1-x0, y1-y0);
  const steps = Math.ceil(d/14);
  for (let i=1;i<steps;i++){
    const t = i/steps;
    const x = x0+(x1-x0)*t, y = y0+(y1-y0)*t;
    if (BLOCK.has(tileFloorKind(Math.floor(x/TILE), Math.floor(y/TILE)))) return false;
  }
  return true;
}

// 角色看主角时使用真实眼高与主角实际高度（含跳到车顶/高台后的 jumpY），
// 避免贴地 0.28m 射线被玩家脚下的车身截断。
function actorEyeHeight(a){
  if (!a) return .28;
  if (a.role==='dog') return .52;
  if(a.post?.type==='patient')return HospitalCare.height(a.post)+.28;
  if (a.def?.eye!=null || a.stray!=null) return .32;
  return a.seatMix>.5 ? 1.15 : 1.55;
}
function ratSightHeight(){
  return (rat.jumpY || 0) + .28;
}
function actorSeesRat(a){
  return lineOfSight(a.x, a.y, rat.x, rat.y, actorEyeHeight(a), ratSightHeight());
}
