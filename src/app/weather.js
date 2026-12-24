// 天气按实际遮蔽判断。雨雪、地面积水、火焰和打滑共用同一地点查询。
const outdoorTiles = new Set(['=','y','c','a','z','g','o','t','w2','pit']);
function weatherOutside(x,z,floor=0,actor=null){
  if(!MAP.ground.grid)return false;
  if(!floor){
    const cover=TIDE_MARINA.shelter(x,z);
    if(cover!==null)return !cover;
  }
  if(G.inBuilding)return CITYGAME.current().plan.program==='roof'&&!G.inBuilding.riding;
  if(actor){
    if(BAYRAIL.active())return false;
    if(actor.deck)return true;
  }
  if(Number.isFinite(W3.ceilingAt(x,z,floor)))return false;
  if(floor)return true;
  return outdoorTiles.has(tileFloorKindStatic(Math.floor(x),Math.floor(z)));
}
function streetExposed(x,y){
  return !G.inBuilding&&!G.floor&&weatherOutside(x/TILE,y/TILE);
}
function surfaceWetness(x,y,base=0,scope='street'){
  const outside=scope==='street'&&(base>.55||streetExposed(x,y));
  return Math.max(outside?G.weather.wetness:0,CITYDAMAGE.wetAt(x/TILE,y/TILE,base,scope));
}
const WX = createWeather(G, rat, {
  TILE, ROWS, COLS,
  isRoadPoint,
  inYard: (x,z,pad)=>CITY3D.worksite.contains(x,z,pad),
  forward: ()=>C3.forward(),
  lightning: (x,y,floor)=>CX.lightning(x,y,floor),
  outdoorAt:(x,y,floor,actor)=>weatherOutside(x/TILE,y/TILE,floor,actor)
});
