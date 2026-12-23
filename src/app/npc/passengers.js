const BAYCOMMUTERS=railPassengers({
  entry:StationEntry, world:VehicleFrame.world,
  held:BAYTRACK.hold, routine:DAILY3.rail, say:npcSay,
  canTransfer:(n,from,to,space)=>NpcSafety.canBoard(n,to.x*TILE,to.z*TILE,to.y,space,from)
});
