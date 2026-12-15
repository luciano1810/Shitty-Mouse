/* =========================================================
   steer —— 鼠标直接控制下的局部避障 + 吸附
   ---------------------------------------------------------
   玩家只给一个方向（朝指针），这里负责把方向"修"成能走的方向。
   不做全局寻路（那是之前"老鼠自己乱走"的根源），只做局部修正：

     1. 前方有 1~2 格的小障碍（家具、墙角、路障）
        → 沿障碍表面侧滑，绕过去继续朝指针走
     2. 被卡在墙角/家具缝里
        → 沿最空的一侧滑出，不会原地顶着墙
     3. 指针停在可交互物附近
        → 吸附到它的"使用位"（那件家具/容器旁边的空地），
          并自动进入够得着的距离

   所有修正都受"必须仍然朝指针那一侧"约束，
   所以不会出现老鼠自己往反方向跑的情况。
   ========================================================= */

/* ---------- 格子级工具 ---------- */
function tileBlocked(cx, cy){
  return BLOCK.has(tileFloorKind(cx,cy));
}

/* 以格子中心为准，半径 r 的圆能不能站在 (wx, wy) */
function canStand(wx, wy, r){
  return !isBlockedAt(wx, wy, r);
}

/* 从 (x,y) 朝 (dx,dy) 走一小步，是否被挡住 */
function probeBlocked(x, y, dx, dy, dist, r){
  return isBlockedAt(x + dx*dist, y + dy*dist, r);
}

/* =========================================================
   核心：把"想走的方向"修正成"实际能走的方向"
   ---------------------------------------------------------
   wantX/wantY 已归一化。返回 {x,y}，长度 1（或 0 表示停）。
   ========================================================= */
const STEER = {
  /* 侧滑候选角度：从正前方向两侧展开。
     先试小角度（贴着障碍擦过去），再试大角度（绕过一格宽的柱子）。 */
  angles: [
     0.16, -0.16,   // 9°  —— 贴着障碍微调，优先这个
     0.32, -0.32,   // 18°
     0.50, -0.50,   // 29°
     0.72, -0.72,   // 41°
     0.98, -0.98,   // 56°
     1.28, -1.28,   // 73°
     1.62, -1.62,   // 93°（绕过一格宽的家具）
     2.00, -2.00,   // 115°
     2.40, -2.40    // 138°（从死角退出）
  ],
  probe: 26        // 往前探多远（略大于老鼠半径 11 的两倍）
};

/* 尝试一个方向：看往前走会不会撞
   ---------------------------------------------------------
   近点只探"刚刚离开身体"的距离（r + 4），不要用 probe*0.45。
   老鼠贴着障碍侧滑时，身体边缘离障碍只有 1~2px，
   用 12px 的近点探测会把所有沿墙方向都判成"撞"，
   于是只能选大角度，左右来回翻 → 原地抖。
   近点用 r+4 之后，贴着墙也能正确识别"沿墙走是通的"。 */
function dirFree(x, y, ang, r){
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const near = r + 4;
  if (probeBlocked(x, y, dx, dy, near, r)) return false;
  if (probeBlocked(x, y, dx, dy, near + 14, r)) return false;
  if (probeBlocked(x, y, dx, dy, near + 30, r)) return false;
  return true;
}

/* 主入口：给一个想走的方向，返回修正后的方向
   ---------------------------------------------------------
   关键：绕行侧必须"粘住"。
   之前每帧都从 wantAng 重新左右试探，而左右两侧常常都勉强能通，
   于是每帧在 +1 和 -1 之间翻 —— 老鼠原地左右抖，永远过不去。
   现在记住上一次选的侧（sign），优先继续往那一侧绕，
   只有那一侧真的走不通才换边。前方恢复畅通时释放。 */
function steerAround(x, y, wantX, wantY, r){
  const wantAng = Math.atan2(wantY, wantX);

  /* 正前方畅通 → 直接走，并释放绕行侧。
     这是绝大多数情况，保证"指哪走哪"的直觉。 */
  if (dirFree(x, y, wantAng, r)){
    rat._steerSign = 0;
    return { x: wantX, y: wantY };
  }

  /* 按"粘住的侧"优先排序角度表 */
  const sign = rat._steerSign || 0;
  const ordered = [];
  for (const a of STEER.angles){
    if (sign > 0 && a > 0) ordered.push(a);
    else if (sign < 0 && a < 0) ordered.push(a);
  }
  for (const a of STEER.angles){
    if (!ordered.includes(a)) ordered.push(a);
  }

  /* 在"能走"的方向里，优先选**更接近目标**的那个，而不是第一个能走的。
     ---------------------------------------------------------
     只取第一个能通的方向会导致：贴着家具时只有 41°/73° 能走，
     于是老鼠被推着往侧面跑，越跑越偏离目标，绕完也不回来。
     这里给每个可行方向打分：偏离目标的角度越小越好，
     同时惩罚"需要绕很远"（大角度）。
     粘性侧仍然优先（加 0.35 弧度的折扣），避免左右翻。 */
  let best = null, bestScore = 1e9;
  for (const a of ordered){
    const ang = wantAng + a;
    if (!dirFree(x, y, ang, r)) continue;
    let score = Math.abs(a);                  // 偏离目标的角度
    if (sign > 0 && a > 0) score -= 0.35;     // 粘住的侧给折扣
    else if (sign < 0 && a < 0) score -= 0.35;
    if (score < bestScore){ bestScore = score; best = a; }
  }
  if (best !== null){
    const ang = wantAng + best;
    if (best > 0.05) rat._steerSign = 1;
    else if (best < -0.05) rat._steerSign = -1;
    return { x: Math.cos(ang), y: Math.sin(ang) };
  }

  /* 四面都堵（死角/家具缝）：朝"最开阔"的方向滑出去。
     用 8 个方向里能走最远的那一个。 */
  let bestAng = null, bestDist = 0;
  for (let i = 0; i < 8; i++){
    const ang = i * Math.PI / 4;
    let d = 0;
    while (d < 90 && !probeBlocked(x, y, Math.cos(ang), Math.sin(ang), d + 6, r)) d += 6;
    if (d > bestDist){ bestDist = d; bestAng = ang; }
  }
  if (bestAng !== null && bestDist >= 12){
    return { x: Math.cos(bestAng), y: Math.sin(bestAng) };
  }

  /* 四面都堵：说明老鼠已经卡在障碍里了。
     不要返回 0（那会僵住不动），而是朝最近的可站格推。 */
  rat._steerSign = 0;
  if (isBlockedAt(x, y, r)){
    const sp = nearestFreeSpot(x, y, G.floor);
    if (sp){
      const ddx = sp.x - x, ddy = sp.y - y;
      const dd = Math.hypot(ddx, ddy) || 1;
      return { x: ddx/dd, y: ddy/dd };
    }
  }

  return { x: 0, y: 0 };
}

/* =========================================================
   吸附：指针停在可交互物附近时，把目标点挪到"能用的位置"
   ---------------------------------------------------------
   以前是"指针在容器中心 34px 内就算悬停"，但容器是实心的，
   老鼠只能站在它旁边 —— 站在旁边时距离可能 40px 以上，
   于是玩家把鼠标放在冰箱上，老鼠却停在够不着的地方。
   这里给每个可交互物算一个"使用位"：它周围最近的空地，
   吸附就把目标点设在那里。
   ========================================================= */

/* 找出某个物件周围最好的落脚点（离物件最近、且能站人） */
function useSpotFor(t, r){
  const ref = t.ref;
  let box = null;
  if (t.kind === 'stairs' || t.kind === 'pipe' || t.kind === 'hole'){
    // 有实体几何的楼梯和管道要站在边沿，原俯视版仍以中心为使用位。
    if(typeof CONTACT3!=='undefined' && CONTACT3.ready)box=CONTACT3.sourceBox(ref);
    if(!box)return { x: t.x, y: t.y };
  }
  if (t.kind === 'source'){
    /* 食物源记录了中心格，但不知道容器多大；
       用它的格子反查地图上的物件来拿尺寸。 */
    box = sourceBox(ref);
  } else if (t.kind === 'item'){
    box = { x0: ref.x - TILE/2, y0: ref.y - TILE/2, x1: ref.x + TILE/2, y1: ref.y + TILE/2 };
  }
  if (!box){
    box = { x0: t.x - TILE/2, y0: t.y - TILE/2, x1: t.x + TILE/2, y1: t.y + TILE/2 };
  }

  /* 在物件四周一圈找能站的点，取离老鼠最近的那个
     （不是离物件最近 —— 老鼠从哪边过来就从哪边用） */
  const pad = r + 6;
  const cands = [];
  const steps = 6;
  for (let i = 0; i <= steps; i++){
    const k = i / steps;
    /* 上边、下边 */
    cands.push({ x: box.x0 + (box.x1-box.x0)*k, y: box.y0 - pad });
    cands.push({ x: box.x0 + (box.x1-box.x0)*k, y: box.y1 + pad });
    /* 左边、右边 */
    cands.push({ x: box.x0 - pad, y: box.y0 + (box.y1-box.y0)*k });
    cands.push({ x: box.x1 + pad, y: box.y0 + (box.y1-box.y0)*k });
  }

  /* 挑选规则：离"容器中心"最近的能站的点。
     ---------------------------------------------------------
     以前是"离老鼠最近"，问题是老鼠一移动，最近点就变了，
     目标点跟着跳 —— 老鼠会朝一个不断移动的点跑，永远差一点。
     （实测：到位判定差 35px 却永远进不去）
     改成按容器位置选，同一个容器永远返回同一个使用位。 */
  let best = null, bd = 1e9;
  for (const c of cands){
    if (!canStand(c.x, c.y, r)) continue;
    const d = dist(c.x, c.y, t.x, t.y);
    if (d < bd){ bd = d; best = c; }
  }
  if (best) return best;

  /* 四周都站不住（大件家具贴着墙）：退回物件中心，
     交给"够得着判定"用较大的半径兜住。 */
  return { x: t.x, y: t.y };
}

/* 食物源 → 它对应的容器矩形 */
function sourceBox(src){
  if(src.city) return src.box || null;
  const objs = MAP[src.floor].objs;
  for (const o of objs){
    if (!o.src || o.src !== src.key) continue;
    if (Math.abs(o.x + (o.w>>1) - src.tx) > 1) continue;
    if (Math.abs(o.y + (o.h>>1) - src.ty) > 1) continue;
    if(typeof CONTACT3!=='undefined' && CONTACT3.ready){
      const rect=CONTACT3.sourceBox(o);
      if(rect)return rect;
    }
    return {
      x0: o.x*TILE, y0: o.y*TILE,
      x1: (o.x+o.w)*TILE, y1: (o.y+o.h)*TILE
    };
  }
  return null;
}

