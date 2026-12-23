function pedestrianWeather(sheltered,npcPassable){
  /* 找一处屋檐：贴着墙 / 承重墙 / 物件的空地，跑过去躲雨 */
  function npcShelterPoint(n){
    const cx = Math.floor(n.x / TILE), cy = Math.floor(n.y / TILE);
    let best = null, bd = 1e9;
    for (let r = 1; r <= 8; r++){
      for (let dy = -r; dy <= r; dy++){
        for (let dx = -r; dx <= r; dx++){
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const tx = cx + dx, ty = cy + dy;
          if (tx < pathLeft || ty < pathTop || tx > COLS-3 || ty > ROWS-3) continue;
          if (isBlockedTileStatic(tx, ty)) continue;
          if (isRoadCell(tx, ty)) continue;
          const wx = tx*TILE + TILE/2, wy = ty*TILE + TILE/2;
          if (!npcPassable(wx, wy, 11)) continue;
          let wall = false;
          for (let k = 0; k < 4; k++){
            const ox = tx + (k === 0 ? 1 : k === 1 ? -1 : 0);
            const oy = ty + (k === 2 ? 1 : k === 3 ? -1 : 0);
            const ch = tileFloorKindStatic(ox, oy);
            if (ch === '#' || ch === 'V' || ch === 'X'){ wall = true; break; }
          }
          if (!wall) continue;
          const d = dx*dx + dy*dy;
          if (d < bd){ bd = d; best = { x: wx, y: wy }; }
        }
      }
      if (best) break;
    }
    return best;
  }

  /* 天气反应：只改视觉通道，不改移动状态（躲雨在状态机里做） */
  function npcWeather(n, dt){
    const w0 = G.weather;
    if (!G.inBuilding && !n.rail && (!w0 || (w0.type === 'clear' && !(w0.wetness > 0.001) && !(w0.windSpeed > 0.01))) &&
        n.wxType === 'clear' && !(n.wet > 0.001) && !(n.snow > 0.001) && !(n.shiver > 0.001) &&
        !(n.cover > 0.001) && !(n.squint > 0.001) && !(n.umb > 0.001) && !(n.umbFlipped > 0.001) && !(n.windLean > 0.001)){
      return 'clear';
    }
    const oldIndoorCh = !G.inBuilding && !n.floor ? tileFloorKindStatic(Math.floor(n.x/TILE), Math.floor(n.y/TILE)) : null;
    const inOldRoom = oldIndoorCh === 'c2' || oldIndoorCh === '.' || oldIndoorCh === 'w' || oldIndoorCh === 'b' || oldIndoorCh === 'h2' || oldIndoorCh === 'k2' || oldIndoorCh === 'r' || oldIndoorCh === 'b2';
    const indoors = (G.inBuilding || n.rail || inOldRoom ||
      (!n.floor && sheltered(n.x/TILE,n.y/TILE)));
    const w = indoors?null:G.weather;
    if (indoors) n.umb = n.umbFlipped = 0;
    const type = (w && w.type) || 'clear';
    const inten = clamp(npcNum(w && w.intensity, 1), 0, 1);
    const wetness = clamp(npcNum(w && w.wetness, 0), 0, 1);
    const rain = (type === 'rain' || type === 'storm') ? Math.max(0.35, inten) : 0;
    const snowing = type === 'snow' ? Math.max(0.35, inten) : 0;
    const ashy = type === 'ash' ? Math.max(0.35, inten) : 0;
    const foggy = type === 'fog' ? Math.max(0.4, inten) : 0;
    const gale = type === 'gale' ? Math.max(0.4, inten) : 0;
    n.wxType = type;

    /* 湿透：下雨直接淋湿，晴天慢慢干；地面湿也会溅到裤脚 */
    const tWet = clamp(Math.max(rain, wetness * 0.9), 0, 1);
    n.wet = npcDamp(n.wet, tWet, tWet > n.wet ? 0.42 : 0.10, dt);
    n.snow = npcDamp(n.snow, snowing ? 0.95 : 0, snowing ? 0.30 : 0.10, dt);
    n.shiver = npcDamp(n.shiver, (snowing || (rain > 0.3 && (n.wet > 0.65 || npcNum(n.umb, 0) < 0.2))) ? 1 : 0, 1.6, dt);
    n.cover = npcDamp(n.cover, ashy, 2.0, dt);
    n.squint = npcDamp(n.squint, foggy, 2.0, dt);

    /* 伞：有伞 + 下雨才撑；风大时会被吹翻一下 */
    /* 雷暴里收伞（抱头跑），普通下雨才撑 */
    const wantUmb = !!(n.look && n.look.hasUmb) && rain > 0.2 && type !== 'storm' &&
                    n.state !== 'shelter' && !n.burning && !n.umbBurned &&
                    !n.dead && !n.launched;
    n.umb = npcDamp(n.umb, wantUmb ? 1 : 0, wantUmb ? 2.6 : 3.4, dt);
    n.umbFlipped = npcDamp(npcNum(n.umbFlipped, 0), (gale && n.umb > 0.35) ? 1 : 0, 1.4, dt);
    if (gale && n.umb > 0.5 && Math.random() < dt * 0.18){
      n.umb = Math.min(n.umb, 0.3);
    }

    const windSpeed = npcNum(w && w.windSpeed, 0);
    n.windLean = npcDamp(n.windLean, clamp(windSpeed / 10 + gale * 0.6, 0, 1), 1.2, dt);
    return type;
  }
  return {npcShelterPoint,npcWeather};
}
