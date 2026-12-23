const TIDE_JET_HAZARD=(()=>{
  const accident=jetIncident({
    remove:CITYPARTS.remove,record:CITYDAMAGE.record,structure:TIDE_STRUCTURE,
    rupture:TIDE_WRECKAGE.rupture,fire:TideFire,kick:C3.kick,endMeeting:npcEndMeeting,
    releaseCaptor:Capture.releaseCaptor,emit:TideDynamics.emit,scatter:WRECK3.scatter,plume:WRECK3.plume
  });
  function collect(nearby,dt){
    const add=(matrix,speed,owner)=>JetGeometry.collect(nearby,matrix,speed,owner);
    for(const jet of TIDE_JET.parked)if(!jet.owner?.broken&&!jet.owner?._hidden)add(jet.matrix,null,jet.owner);
    TIDE_AIRFIELD.groundJets(add,dt);
  }
  const intake=jetIntake({
    active:()=>!TIDE_RUNAWAY.active()&&!BAYRAIL.active()&&TIDE_SITE.airfield(rat.x/TILE,rat.y/TILE),
    collect,policeList:PATROL3.policeList,heldByGuard:Capture.state,
    move:CONTACT3.move,die:gameOver,accident
  });
  return {...intake,aircraftHull:JetGeometry.aircraftHull};
})();
