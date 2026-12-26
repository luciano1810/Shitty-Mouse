// 角色始终保留同一份身份、追踪状态和反应。视野、车厢坐标和行动效果由运行场景提供。
const CATPLACES=catPlaces(CITY3D,CR3.carriageAt,CITYDECK.below);
const CatQueries={
  capturing:()=>Capture.active(),capture:c=>Capture.catchCat(c),release:c=>Capture.releaseCaptor(c),
  range:c=>HERO3.catchRange(c,19),
  inSewer:()=>TideSewer.active(),inRail:()=>BAYRAIL.active(),
  room:()=>CITYGAME.current(),earlyGrace:()=>TideStory.isEarlyQuestGrace(),
  sees:(c,d)=>Senses.sees(c,d),detect:(c,d,dt)=>Senses.cat(c,d,dt),
  ground:CITY3D.walkHeightAt, floorAt:(x,y)=>CITYGAME.groundYAt(x,y)||0,
  trainAt:BAYTRACK.trainAt,deckZone:CITYDECK.catZone,
  deckPoint:CITYDECK.catPoint,
  walk:(c,dx,dy)=>NpcSafety.move(c,dx,dy,15),
  canStep:(c,x,y,h)=>NpcSafety.canApproach(c,x,y,h),
  route:NpcSafety.route,avoidCells:()=>NpcSafety.avoidCells({floor:G.floor},G.floor),
  noiseLevel:c=>surfaceNoiseAt(NpcSafety.spaceAt(c),NpcSafety.heightAt(c)),
  hit:catGetHit,onRoad:catOnRoad,crossing:chasingAcrossRoad,trafficImpact,playerSkid,
  slip:catStepOnStain,chain:slideChain,
  escape:c=>NpcSafety.escape(c,'cat'),
  enteringDanger:c=>NpcSafety.enteringDanger(c,c.safeX,c.safeY),
  canEnter:(c,p)=>NpcSafety.canBoard(c,p.x,p.y,p.h,'metro'),
  special:(c,dt)=>Antics.catStep(c,dt),
  bump:(c,hard)=>Antics.hit(c,hard),turn:(c,x,y)=>Antics.turn(c,x,y),
  bowling:(c,x,y)=>Antics.bowling(c,x,y),skid:(c,x,y)=>Mischief.slideCat(c,x,y),
  alert:()=>sfx.warn(),missedDoor:()=>sfx.catHit(),noise:addNoise
};
const CITYCATS=catTerritories(CATPLACES,CITY3D.site,CatQueries);
const METRO_CATS=stationCats(CITYCATS,BAYRAIL,CatQueries);
const TRANSIT_CATS=bridgeCats(CITYCATS,METRO_CATS,CatQueries,BridgeCatModels);
const {updateCat,checkCatch}=catHunt(CITYCATS,CatQueries);

// 激光点沿直线跟随。物品声源允许主动过街，仍要沿实际可走的路线前进。
function lureCat(c,x,y,duration,laser=false){
  const path=laser?[{x,y}]:NpcSafety.route(c,x,y,c.floor,!G.pursuit,G.pursuit?CITYCATS.forbidden:null);
  if(!path.length)return false;
  Senses.decoy(c);c.state='lured';c.laser=laser;c.lureT=duration;c.path=path;
  if(!laser&&G.pursuit)c.ratIncidentUntil=G.t+duration;
  return true;
}
function lureNearbyCats(at,range,duration,alertOnly=false){
  const x=at.x*TILE,y=at.z*TILE;
  for(const c of G.cats){
    if(c.dead||c.floor!==G.floor||alertOnly&&c.stun>0)continue;
    const d=Math.hypot(c.x-x,c.y-y);
    if((alertOnly?d<=range*TILE:d<range*TILE)&&NpcSafety.sameLevel(c,at))lureCat(c,x,y,duration);
  }
}
