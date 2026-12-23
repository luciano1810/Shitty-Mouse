// 像素坐标与格坐标在这里交接。地图生成前和地图外都没有露天格。
const outdoorTiles = new Set(['=','y','c','a','z','g','o','t','w2','pit']);
const WX = createWeather(G, rat, {
  TILE, ROWS, COLS,
  isRoadPoint,
  inYard: (x,z,pad)=>CITY3D.worksite.contains(x,z,pad),
  forward: ()=>C3.forward(),
  lightning: (x,y,floor)=>CX.lightning(x,y,floor),
  outdoorAt(x,y,floor){
    if (!floor && typeof TIDE_MARINA !== 'undefined'){
      const cover = TIDE_MARINA.shelter(x/TILE,y/TILE);
      if (cover !== null) return !cover;
    }
    const tile = MAP[floor]?.grid?.[Math.floor(y/TILE)]?.[Math.floor(x/TILE)];
    return outdoorTiles.has(tile);
  }
});
