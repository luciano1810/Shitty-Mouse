// 相机只查询当前空间。公共碰撞网格与渡轮甲板各用自己的坐标系。
const C3=chaseCamera({
  contacts:CONTACT3,
  ground(){
    if(TideSewer.active())return TideSewer.height();
    if(TIDE_RUNAWAY.active())return TIDE_RUNAWAY.state().y;
    if(G.fall)return G.fall.height;
    if(rat.stairway)return rat.stairway.y;
    if(!G.inBuilding)return CONTACT3.playerSupport(playerGround())+(G.floor===1?FLOOR1_Y:0);
    const y=CITYGAME.floorBaseY();
    if(G.inBuilding.id!==TIDE_SITE.terminal.id)return y;
    const x=rat.x/TILE-TIDE_SITE.terminal.x0,z=rat.y/TILE-TIDE_SITE.terminal.y0;
    return y+(G.inBuilding.level===1
      ? TIDE_T1.deck(z,x)+TIDE_AIRPORT.seatHeight()
      : TIDE_T1.arrivalsFloor(x,z)+Luggage.lift());
  },
  fraction(from,to,base,radius){
    if(TIDE_FERRY.riding())return TIDE_FERRY.cameraFraction(from,to,radius);
    if(!CONTACT3.ready)return 1;
    const room=G.inBuilding;
    if(room?.building?.wanxinli&&!room.riding&&(room.level===3||room.level===4)){
      const id=room.level===3?'west-g':'west',dx=to.x-from.x,dz=to.z-from.z;
      const lag=Math.min(.35,Math.hypot(from.x-rat.x/TILE,from.z-rat.y/TILE));
      const aperture=StationEntry.wanxinliView(id,from.x,from.z,dx,dz,1,-1,lag);
      const {redWest,redNorth}=StationEntry.wanxinli;
      const bridge=aperture?.gate===redWest;
      if(aperture?.gate.hall||bridge){
        const {levels,lineOf,hubOf}=CITY3D.stationIndex,st=levels.get(id);
        if(st.hallSpace&&!st._ruined&&!hubOf(st)._entryRuined){
          // 门外的网格归车站管理。仍按站厅实物检测闸机、立柱和售货机。
          const {u,v,c,s}=StationEntry.hallLocal(st,lineOf(st),from.x,from.z);
          const limit=st.hallSpace.limit(u,v,dx*c+dz*s,dz*c-dx*s,to.y-base,from.y-base,radius);
          let through=aperture.at+2.51*aperture.extra/Math.hypot(dx,dz);
          // 连桥外栏是实物边界，站厅与连桥的接缝则允许镜头通过。
          if(bridge){
            through=Math.min(through,(redNorth.bridgeEnd-from.x-radius)/dx);
            if(dz<0)through=Math.min(through,(redWest.z0+radius-from.z)/dz);
            through=Math.max(aperture.at,through);
          }
          return Math.min(limit,through,CONTACT3.cameraFraction(from,to,base,radius,aperture.gate));
        }
      }
    }
    return CONTACT3.cameraFraction(from,to,(room||G.floor===1)?base:0,radius);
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
    if(BusRide.active())return BusRide.camera(camera,dt);
    BAYRAIL.camera(camera,dt);
    CITYIMPACT.camera(camera,dt);
    TIDE_MARINA_GLASSHOUSE.camera(camera);
    TIDE_RUNAWAY.camera(camera);
  }
});
