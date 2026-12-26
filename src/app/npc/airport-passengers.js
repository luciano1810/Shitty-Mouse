const TIDE_PASSENGERS=airportPassengers(TIDE_SITE.terminal,TIDE_T1,{
  available:TIDE_STRUCTURE.available,airframe:TIDE_STRUCTURE.airframe,inside:TerminalFrame.inside,
  playerSeat:()=>TIDE_AIRPORT.state().seated?.self,
  fittings:()=>CITYGAME.current().plan.objs,
  canApproach:(n,x,y)=>NpcSafety.canApproach(n,x,y),
  canStand:n=>NpcSafety.canStand(n),
  avoid:(n,dt)=>npcAvoidFire(n,dt)||npcAvoidPoop(n,dt),
  move:(n,x,y)=>NpcSafety.move(n,x,y),
  follow:(n,dt,speed)=>npcFollowPath(n,dt,speed),
  route:(n,x,y)=>NpcSafety.route(n,x,y,0),
  slip:(n,dt)=>npcSlipCheck(n,dt)
});
