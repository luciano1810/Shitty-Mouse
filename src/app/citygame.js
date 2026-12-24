// 街道、门厅、楼层与换层过程的装配入口。世界管理负责跨空间保存本局实体。
const CITYGAME=(()=>{
  const space={
    view:null,current:null,saved:null,
    preview:null,staged:null,opened:new Set(),
    doorState:{building:null,insideX:0,insideY:0,k:0,target:0,near:false},
    lift:null,elevatorRig:null,ride:null,climb:null,climbLift:0,
    insideTicks:0,outsideTicks:0
  };
  const passage=floorPassages(space);
  const lobby=lobbyPreview(space);
  const entry=cityEntrance(space,lobby);
  const landing=liftLanding(space,passage,entry);
  const transfer=floorTransfer(space,passage,entry,landing,lobby);
  const journey=liftRide(space,passage,landing,transfer);
  const look=passageViewpoint(space,passage,landing);
  const stairs=cityStairs(space,passage,look,transfer);

  const {previewCats,previewPlan,refreshStructure}=lobby;
  const {readDoor,openLobbyDoor,shatterDoor}=entry;
  const {enterBuilding,leaveBuilding,dropFloor,jumpOffRoof}=transfer;
  const {callLift,liftState,atLiftGate,liftTarget}=landing;
  const {enterFloor,useLift}=journey;
  const {climbFloor,moveVertical}=stairs;
  const {passageHint,passageView,stairHeading,fitStairTurn,stairSlope,stairTail,onStairs,stairPlan}=look;
  const {floorBaseY,transitPiles,onCarFloor,dropInTransit,transitCats,arrivalCats,landingCatY,
    footwayCats,finishFootway}=passage;
  return {
    get ready(){return !!space.view;},
    build:scene=>mountCity(space,scene),groups:()=>space.view.groups,current:()=>space.current,
    applyAtmosphere:()=>cityAtmosphere(R3,!!G.inBuilding,G.weather?.fogDensity||0),
    groundYAt:streetGround,ratGroundY:playerGround,floorBaseY,
    previewCats,previewPlan,refreshStructure,doorState:readDoor,openLobbyDoor,shatterDoor,
    enterBuilding,leaveBuilding,dropFloor,jumpOffRoof,
    elevatorRig:()=>space.elevatorRig,isRiding:()=>!!space.ride,
    callLift,liftState,atLiftGate,liftTarget,enterFloor,useLift,climbFloor,moveVertical,
    passageHint,passageView,stairHeading,fitStairTurn,stairSlope,stairTail,onStairs,stairPlan,
    transitPiles,onCarFloor,dropInTransit,transitCats,arrivalCats,landingCatY,footwayCats,finishFootway,
    ...cityActions(space,entry,landing,journey),
    ...cityArrival(space,entry,passage,landing,transfer),
    ...cityFrame(space,entry,passage,landing,journey,stairs)
  };
})();
