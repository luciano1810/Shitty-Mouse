// 区域和高度必须同时相同。按火焰、冲击或水面的厚度取容差。
function sameSurface(point,space,base,range=.86){
  return point.scope===space&&Math.abs(point.base-base)<range;
}

/* 地块字符 → 契约里的 surface 词表（wood/tile/carpet/grass/asphalt/water） */
function surfaceAt(x, y, floor){
  const f = (floor === undefined) ? G.floor : floor;
  const m = MAP[f];
  const g = m && m.grid;
  if (!g) return 'asphalt';
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
  if (!G.inBuilding && (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS)) return 'asphalt';
  const ch = g[cy] ? g[cy][cx] : '#';
  switch (ch){
    case '.': case 'w': case 'b': case '*': case 'h2': case 'c2': return 'wood';
    case ',': case 'k2': case 'y': case 't': case 'c': case 'x': case 'pit': return 'tile';
    case 'r': case 'b2': return 'carpet';
    case 'z': case 'o': case 'g': return 'grass';
    case 'w2': return 'water';
    default: return 'asphalt';           // '=' 马路 / 'a' 巷道沥青
  }
}
