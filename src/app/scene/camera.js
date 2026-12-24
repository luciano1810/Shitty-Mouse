// 相机只查询当前空间。公共碰撞网格与渡轮甲板各用自己的坐标系。
const C3=chaseCamera({
  contacts:CONTACT3,
  ground(){
    if(TideSewer.active())return TideSewer.height();
    if(TIDE_RUNAWAY.active())return TIDE_RUNAWAY.state().y;
    if(G.pipe||G.fall)return (G.pipe||G.fall).height;
    if(rat.stairway)return rat.stairway.y;
    if(!G.inBuilding)return playerGround()+(G.floor===1?FLOOR1_Y:0);
    const y=CITYGAME.floorBaseY();
    if(G.inBuilding.id!==TIDE_SITE.terminal.id)return y;
    const x=rat.x/TILE-TIDE_SITE.terminal.x0,z=rat.y/TILE-TIDE_SITE.terminal.y0;
    return y+(G.inBuilding.level===1
      ? TIDE_T1.deck(z,x)+TIDE_AIRPORT.seatHeight()
      : TIDE_T1.arrivalsFloor(x,z)+Luggage.lift());
  },
  fraction(from,to,base,radius){
    if(TIDE_FERRY.riding())return TIDE_FERRY.cameraFraction(from,to,radius);
    return CONTACT3.ready?CONTACT3.cameraFraction(from,to,(G.inBuilding||G.floor===1)?base:0,radius):1;
  },
  passage(x,z){
    if(G.inBuilding)return CITYGAME.passageView(x,z);
    return rat.siteY!=null?SITE3.stairView(x,z):OLDSTAIRS3.view(x,z);
  },
  ceiling:(x,z)=>W3.ceilingAt(x,z,0),
  inTrain:()=>BAYRAIL.active(),
  get sewer(){return TideSewer;},
  aim:(position,look,pitch)=>TideBoard.aim(position,look,pitch),
  finish(camera,dt){
    BAYRAIL.camera(camera,dt);
    CITYIMPACT.camera(camera,dt);
    TIDE_MARINA_GLASSHOUSE.camera(camera);
    TIDE_RUNAWAY.camera(camera);
  }
});
