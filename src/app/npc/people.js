// 核心步行和社交使用同一套路面、车流、可通行区与语音查询。
const {steerNpcToward,integrateWalk,npcClearPath,npcCross,npcCrossDir,npcFollowPath,npcSteer,
    npcNearestSidewalk,npcGroundClear,npcPassable}=pedestrianMotion({
  allowed(x,z){
    if(!G.inBuilding)return !musicHallDefinition.terrace.inPool(x,z,.32)&&!newBayRoads.ramp(x,z,.4)&&!CITY3D.stationApproachAt(x,z)&&!RoadDamage.openWater(x,z);
    return G.inBuilding.id!=='xinwancheng'||newBayRoads.customers(G.inBuilding.level,x,z);
  },
  walkDeck:(n,dt)=>CITYDECK.move(n,dt),
  crossingTraffic:CL3.crossingTraffic,
  safety:NpcSafety,speak:TideSpeech.npc
});
const {npcEndMeeting,npcBeginMeeting,npcTryMeeting,npcTalk}=pedestrianSocial({
  clearPath:npcClearPath,hour:()=>CityTime.hour,
  people:()=>BAYRAIL.actors().people,sameSpace:BAYRAIL.sameSpace,speak:TideSpeech.npc
});
const {npcFlee,npcAvoidPursuit,npcLeaveActivity,npcWithdraw}=pedestrianEscape({
  safety:NpcSafety,npcPassable,npcSteer,npcEndMeeting
});
const {npcShelterPoint,npcWeather}=pedestrianWeather(TIDE_MARINA.inHall,npcPassable);
