function assignmentArea(){
  const here=G.inBuilding,rail=Tide.railState(),x=rat.x/TILE,z=rat.y/TILE;
  const street=!here&&!G.floor&&!rail&&!rat.deck;
  const home=street&&x<99&&z<94&&x>=0&&z>=0;
  const walk=!rail&&!here?.riding&&!rat.deck;
  const [ax,az]=TIDE_SITE.terminal.entrance;
  const airport=here?.building?.airport||street&&Math.hypot(x-ax,z-az)<58;
  const air=airport&&TIDE_T1.gates.some(g=>TIDE_STRUCTURE.available(g.id));
  const shops=walk&&!G.floor&&SOURCES.some(a=>a.city&&a.stock>0&&(!here?!a.buildingId:a.buildingId===here.id&&a.level===here.level));
  const owner=walk,host=owner&&G.owners.some(o=>!o.dead&&o.floor===G.floor&&dist(rat.x,rat.y,o.x,o.y)<26*TILE);
  const metro=rail?(rail.train?!rail.train.disabled&&!BAYTRACK.hold(rail.train.line):BAYTRACK.served(rail.st)):
    street&&CITY3D.stationIndex.entries.some(st=>!st._entryRuined&&BAYTRACK.served(st)&&Math.hypot(st.entrance.x-x,st.entrance.y-z)<22);
  return {any:true,home,walk,metro,air,checkin:air&&!TIDE_AIRPORT.state().walkGate,shops,
    food:walk&&!air,road:street||!!rat.deck,oldRoad:home&&host,host,owner,
    attic:!here&&G.floor===1,street,cats:walk,sleep:host&&G.owners.some(o=>o.state==='sleep'),
    people:!!rail||!G.floor&&G.npcs.some(n=>!n.dead),city:walk&&!home&&!G.floor&&!air,
    site:street&&CITY3D.worksite.contains(x,z,3)&&SITE3.state().vehicles.some(o=>!o.broken),
    loose:walk&&TideDynamics.hasTargets()};
}

const Assignments=shortAssignments(QUESTS,{
  area:assignmentArea,
  paused:()=>G3.paused,
  playing:()=>G3.started,
  known:id=>Casebook.known(id),
  stamp:(id,n)=>Casebook.stamp(id,n),
  reward:()=>sfx.quest(),
  quiet:()=>Preferences.get('tide.quietTasks')==='1',
  saveQuiet:hidden=>Preferences.set('tide.quietTasks',hidden?'1':'0')
});
