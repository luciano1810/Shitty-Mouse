const restPlace=householdBeds(CONTACT3.active);
const DAILY3=dailyRoutines({
  restPlace,route:NpcSafety.route,
  landmark:(...args)=>CityFixtures.landmark(...args),
  entrances:(...args)=>CITY3D.entrancesNear(...args),
  blocked:(...args)=>CONTACT3.ready&&CONTACT3.blocked(...args),
  endMeeting:n=>npcEndMeeting(n),resetWalk:n=>npcResetWalk(n),
  seesRat:o=>ownerSeesRat(o),alert:()=>sfx.ownerSpot(),
  state:(o,state)=>setOwnerState(o,state),
  walk:(o,dt,speed)=>ownerWalkAlongPath(o,dt,speed),
  slip:o=>ownerSlipCheck(o)
});
