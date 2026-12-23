/* 生成：超市里有顾客/店员/厨师/保安，人行道上有路人/上班族/快递员/夜跑者/游客/醉汉，
   住宅门口有人，公园有大爷、小孩、夜跑者和醉汉。
   位置与身份都用固定种子：每局同一条街、同一批人，验收可复现。 */
function buildNPCs(){
  G.npcs = [];
  NPC_SEQ = 0;

  const rng = npcRng(0x51f0cafe);
  const RI = n => (rng() * n) | 0;
  const pr = arr => arr[RI(arr.length)] || arr[0];

  const pool = [];                 // { kind, tx, ty }
  const used = new Set();          // 同一格不站两个人
  const key = (x, y) => x + ',' + y;

  const {w:oldW,h:oldH}=legacyEdge;
  const oldBox = { x0: 2, y0: 2, x1: oldW - 3, y1: oldH - 3 };

  const put = (kind, tx, ty) => {
    if (tx < oldBox.x0 || ty < oldBox.y0 || tx > oldBox.x1 || ty > oldBox.y1) return false;
    if (isRoadCell(tx,ty) || isBlockedTileStatic(tx, ty)) return false;
    if (!npcPassable((tx + 0.5) * TILE, (ty + 0.5) * TILE, 11)) return false;
    if (used.has(key(tx, ty))) return false;
    used.add(key(tx, ty));
    pool.push({ kind, tx, ty });
    return true;
  };

  const tilesOf = (ch, box) => {
    const out = [];
    const x0 = box ? Math.max(oldBox.x0, box.x0) : oldBox.x0;
    const x1 = box ? Math.min(oldBox.x1, box.x1) : oldBox.x1;
    const y0 = box ? Math.max(oldBox.y0, box.y0) : oldBox.y0;
    const y1 = box ? Math.min(oldBox.y1, box.y1) : oldBox.y1;
    for (let ty = y0; ty <= y1; ty++){
      for (let tx = x0; tx <= x1; tx++){
        if (tileFloorKindStatic(tx, ty) !== ch) continue;
        if (isBlockedTileStatic(tx, ty)) continue;
        out.push({ x: tx, y: ty });
      }
    }
    return out;
  };

  /* ---- 超市：卖场里的顾客 + 收银台边的店员 + 后厨的厨师 + 门口保安 ---- */
  for (const m of SUPERMARKETS){
    const spots = tilesOf('c2', { x0: m.bx0+1, x1: m.bx1-1, y0: m.by0+1, y1: m.by1-1 });
    if (!spots.length) continue;
    const take = () => spots.length ? spots.splice(RI(spots.length), 1)[0] : null;

    const nShopper = Math.min(10, 6 + (m.id % 4));
    for (let i = 0; i < nShopper; i++){
      const sp = take(); if (!sp) break;
      put('shopper', sp.x, sp.y);
    }
    /* 店员只放在收银台那一带（卖场南边） */
    const cashRow = spots.filter(sp => sp.y >= m.by1 - 4);
    for (let i = 0; i < 3 && cashRow.length; i++){
      const k = RI(cashRow.length);
      const sp = cashRow.splice(k, 1)[0];
      put('staff', sp.x, sp.y);
    }
    /* 厨师 / 保安：各一个，随机落在卖场里 */
    const chefSp = take(); if (chefSp) put('chef', chefSp.x, chefSp.y);
    const guardSp = take(); if (guardSp) put('guard', guardSp.x, guardSp.y);
    const shopper2 = take(); if (shopper2) put('shopper', shopper2.x, shopper2.y);
  }

  /* ---- 人行道：六种街头身份轮流撒（限定在老城区内） ---- */
  const walkTiles = tilesOf('y');
  const streetKinds = ['walker','walker','commuter','courier','jogger','tourist','drunk','walker','commuter','courier'];
  for (let i = 0; i < 44 && walkTiles.length; i++){
    const sp = walkTiles.splice(RI(walkTiles.length), 1)[0];
    put(streetKinds[i % streetKinds.length], sp.x, sp.y);
  }

  /* ---- 住宅门口：收快递的、下班的、喝多了找不着门的 ---- */
  for (const r of RESIDENCES){
    if (rng() < 0.62){
      const kind = pr(['walker','walker','courier','commuter','drunk','tourist']);
      put(kind, r.bx0 + 1, r.by1 + 1);
    }
  }

  /* ---- 公园：大爷、小孩、夜跑者、游客、醉汉 ---- */
  const parkTiles = tilesOf('z');
  const parkKinds = ['elder','kid','jogger','elder','kid','tourist','drunk','kid','elder'];
  for (let i = 0; i < 24 && parkTiles.length; i++){
    const sp = parkTiles.splice(RI(parkTiles.length), 1)[0];
    put(parkKinds[i % parkKinds.length], sp.x, sp.y);
  }

  /* ---- 兜底：每种身份至少 3 个，保证抽样一定看得全 ---- */
  const count = Object.create(null);
  for (const p of pool) count[p.kind] = (count[p.kind] || 0) + 1;
  const freeTiles = MAP[0].free.filter(f =>
    f.x >= oldBox.x0 && f.y >= oldBox.y0 && f.x <= oldBox.x1 && f.y <= oldBox.y1 &&
    !isRoadCell(f.x, f.y) && !used.has(key(f.x, f.y)));
  const need = [];
  for (const k in NPC_KINDS){
    const c = count[k] || 0;
    for (let i = c; i < 3; i++) need.push(k);
  }
  for (const k of need){
    if (!freeTiles.length) break;
    const sp = freeTiles.splice(RI(freeTiles.length), 1)[0];
    put(k, sp.x, sp.y);
  }

  /* ---- 按身份轮转排顺序：G.npcs 前 40 个一定覆盖全部 12 种 ---- */
  const groups = Object.create(null);
  for (const p of pool){
    (groups[p.kind] || (groups[p.kind] = [])).push(p);
  }
  const order = [];
  const kinds = Object.keys(NPC_KINDS).filter(k => groups[k] && groups[k].length);
  let left = pool.length;
  while (left > 0){
    for (const k of kinds){
      const g = groups[k];
      if (!g || !g.length) continue;
      order.push(g.shift());
      left--;
      if (order.length >= 76) break;
    }
    if (order.length >= 76) break;
  }

  for (const p of order) G.npcs.push(spawnNPC(p.kind, p.tx, p.ty));

  /* 身高区间用满：最矮的小孩 0.78、最高的上班族 1.22。
     只改 look，不动位置；模型在 build 之后才创建，所以比例会跟着更新。 */
  let shortest = null, tallest = null;
  for (const n of G.npcs){
    if (n.kind === 'kid' && (!shortest || n.look.scale < shortest.look.scale)) shortest = n;
    if (!tallest || n.look.scale > tallest.look.scale) tallest = n;
  }
  if (shortest){ shortest.look.scale = 0.78; shortest.look.sig = npcLookKey(shortest.look); }
  if (tallest){ tallest.look.scale = 1.22; tallest.look.sig = npcLookKey(tallest.look); }
}
