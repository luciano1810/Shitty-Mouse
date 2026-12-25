// 路面细节、天气和选址使用同一套地块字符。水面和坑洞受雨淋，不铺街面杂物。
// x 既用于旧城露天地面，也用于独立房间的裸地，遮蔽和室内布置各按所在场景判断。
const SurfaceTiles=(()=>{
  const footway=new Set(['y','c','a','z','g','o','t']);
  const street=new Set([...footway,'=']);
  const outdoor=new Set([...street,'w2','pit']);
  const exposed=new Set([...outdoor,'x']);
  const interior=new Set(['.',',','r','*','w','b','c2','k2','b2','h2','x']);
  return {footway,street,outdoor,exposed,interior};
})();

// 区域和高度必须同时相同。按火焰、冲击或水面的厚度取容差。
function sameSurface(point,space,base,range=.86){
  return point.scope===space&&Math.abs(point.base-base)<range;
}

// 普通地面和桥面即便投影重合也不能互相踩到。车厢、站台和升降设备由轨交核对各自空间。
function sameWalkLayer(a,b,tolerance=.46){
  if(a.floor!==b.floor || a.rail || b.rail)return false;
  return a.deckY==null ? b.deckY==null : b.deckY!=null && Math.abs(a.deckY-b.deckY)<=tolerance;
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
