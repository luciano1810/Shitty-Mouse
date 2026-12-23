let _srcGrid = null, _srcGridLen = -1, _srcGridFirst = null;
const _SRC_CELL = 16*TILE;
function _nearbySources(rx, ry, floor, out){
  if (!SOURCES.length) return;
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
