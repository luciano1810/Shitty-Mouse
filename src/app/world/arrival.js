function cityArrival(space,entry,passage,landing,transfer){
  const {disembark}=passage;
  const {leaveBuilding}=transfer;
  function goto(tx, tz){
    playerSupport();
    rat.bayTunnel=false;
    if(rat.stairway){disembark(rat.stairway);rat.stairway=null;}
    rat.deck=null;
    SITE3.clear(rat);
    BAYRAIL.reset();
    if (G.inBuilding) leaveBuilding();
    let x = clamp(tx, CITY3D.fringe ? CITY3D.fringe.left+1 : 2, COLS-3);
    let y = clamp(tz, CITY3D.fringe ? CITY3D.fringe.top+1 : 2, ROWS-3);
    let px = (x + 0.5) * TILE, py = (y + 0.5) * TILE;
    if(isBlockedAt(px,py,10)){
      const sp=nearestFreeSpot(px,py,0);
      if(sp){px=sp.x;py=sp.y;}
    }
    rat.x = px; rat.y = py; rat.vx = 0; rat.vy = 0;
    space.climb = null; space.climbLift = 0;
    C3.snap();
    return true;
  }

  function afterReset(){
    rat.deck=null;
    CitySources.reset();
    entry.forgetDoor();
    space.opened.clear();
    space.insideTicks=space.outsideTicks=0;
    CITYACT.reset();
    if(space.view)space.view.showCarOnly(null);
    BAYRAIL.reset(true);
    passage.clear();
    transfer.reset();
    landing.reset();
    CITYDAMAGE.reset();
    TIDE_AIRPORT.reset();
    TIDE_ISLES.reset();
    TIDE_MARINA.reset();
    // 特殊入口在重置时可能归还最后一间预览。全部归还后再清空缓存。
    CityRooms.clear();
    G.newBay=null;
    WANXINLI.reset();
    TVTOWER.reset();
    POLICE_STATION.reset();
    MUSEUM.reset();
    JinghuMatch.reset();
    CitySources.ensure();
  }
  return {goto,afterReset};
}
