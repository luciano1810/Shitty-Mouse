// 角色始终保留同一份身份、追踪状态和反应。视野、车厢坐标和行动效果由运行场景提供。
const CATPLACES=catPlaces(CITY3D,CR3.carriageAt,CITYDECK.below);
const CatQueries={
  capturing:()=>G3.catchState(),capture:c=>G3.catchCat(c),release:c=>G3.releaseCaptor(c),
  range:c=>HERO3.catchRange(c,19),
  inSewer:()=>TideSewer.active(),inRail:()=>BAYRAIL.active(),
  room:()=>CITYGAME.current(),earlyGrace:()=>TideStory.isEarlyQuestGrace(),
  sees:(c,d)=>Senses.sees(c,d),detect:(c,d,dt)=>Senses.cat(c,d,dt),
  ground:CITY3D.walkHeightAt, floorAt:(x,y)=>CITYGAME.groundYAt(x,y)||0,
  trainAt:BAYTRACK.trainAt,deckZone:CITYDECK.catZone,
  hit:catGetHit,onRoad:catOnRoad,crossing:chasingAcrossRoad,trafficImpact,playerSkid,
  contact:Stains.contact,slide:startSlide,chain:slideChain,slipTime:transitSlipTime,
  warning:c=>NpcSafety.warning(c,c.x,c.y,0,'cat'),
  enteringDanger(c){
    if(!RoadCuts.sites.length||G.floor||G.inBuilding)return false;
    return !NpcSafety.canStand(c)&&NpcSafety.safePoint(c.safeX,c.safeY,CITYGAME.groundYAt(c.safeX,c.safeY),'street');
  },
  canEnter:(c,p)=>NpcSafety.canBoard(c,p.x,p.y,p.h,'metro'),
  special:(c,dt)=>Antics.catStep(c,dt),
  bump:(c,hard)=>Antics.hit(c,hard),turn:(c,x,y)=>Antics.turn(c,x,y),
  bowling:(c,x,y)=>Antics.bowling(c,x,y),skid:(c,x,y)=>Mischief.slideCat(c,x,y),
  alert:()=>sfx.warn(),missedDoor:()=>sfx.catHit(),noise:addNoise
};
const CITYCATS=catTerritories(CATPLACES,CITY3D.site,CatQueries);
const METRO_CATS=stationCats(CITYCATS,BAYRAIL,VehicleFrame,CatQueries);
const TRANSIT_CATS=bridgeCats(CITYCATS,METRO_CATS,CatQueries,BridgeCatModels);
const {updateCat,checkCatch}=catHunt(CITYCATS,CatQueries);
