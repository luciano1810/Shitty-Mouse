const actorInView=actorVisibility(TILE,()=>G3.started ? R3.camera : null,
  (x,y)=>G.inBuilding ? CITYGAME.floorBaseY() :
    G.floor===1 ? FLOOR1_Y : CITY3D.walkHeightAt(x/TILE,y/TILE)||0);
