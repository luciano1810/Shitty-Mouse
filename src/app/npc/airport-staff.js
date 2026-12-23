const TIDE_STAFF=airportStaff(airportStaffPosts(TIDE_SITE),{
  active(){
    return G.inBuilding?G.inBuilding.id===TIDE_SITE.terminal.id&&!G.inBuilding.riding:
      !G.floor&&!rat.deck&&!BAYRAIL.active()&&TIDE_SITE.airfield(rat.x/TILE,rat.y/TILE);
  },
  held:Capture.state,catchRange:HERO3.catchRange,move:CONTACT3.move,
  clearPath:npcClearPath,chaseRoute:CITYCATS.humanRoute,
  finishStep:NpcSafety.finishStep,avoidCells:NpcSafety.avoidCells,unsafeGoal:NpcSafety.unsafeGoal
},{
  luggage:Luggage.staff,endMeeting:npcEndMeeting,
  alert:n=>UI3.toast(n.kindName+'发现了你，绕开追捕！','warn',2),
  catchStaff:Capture.catchStaff,traffic:npcVsCars,slip:npcSlipCheck,
  follow:npcFollowPath,avoidFire:npcAvoidFire,avoidPoop:npcAvoidPoop
});
