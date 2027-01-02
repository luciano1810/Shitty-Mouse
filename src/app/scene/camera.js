// 相机只查询当前空间。公共碰撞网格与渡轮甲板各用自己的坐标系。
const C3=chaseCamera({
  contacts:CONTACT3,
  accident:()=>AccidentTime.shot(),
  ground(x,z){
    const y=rat.jetLift||(playerSceneGround(x,z)+(rat.prankLift||0));
    return TIDE_FRAME.inside()?TIDE_AIRPORT.seatHeight(y):y;
  },
  layerHeight:WorldManager.layerHeight,
  ceiling(){
    if(G.inBuilding){
      if(CITYGAME.isRiding())return CITYGAME.floorBaseY()+2.39;
      // 梯段穿过楼板开口，交由两层的实际板面裁切。
      if(CITYGAME.onStairs())return Infinity;
      const plan=CITYGAME.current()?.plan;
      return plan?.ceiling?plan.ceilY:Infinity;
    }
    if(G.fall||rat.deck||rat.stairway||BAYRAIL.active()||BusRide.active()||TideSewer.active()||TIDE_FERRY.riding())return Infinity;
    return W3.ceilingAt(rat.x/TILE,rat.y/TILE,G.floor);
  },
  fraction(from,to,base,radius){
    if(TIDE_FERRY.riding())return TIDE_FERRY.cameraFraction(from,to,radius);
    if(BusRide.active()||TideSewer.active()||!CONTACT3.ready)return 1;
    const room=G.inBuilding;
    if(room?.building?.museum&&CITYGAME.onStairs()){
      // 旋转到端墙拐角时，镜头不能从墙边绕到楼号背面。只在梯段内延续
      // 墙面，走出楼梯后展厅仍按实际墙宽避障。
      const plan=CITYGAME.current().plan,s=from.x<MuseumPlan.cx?plan.arrivalFlight:plan.flight;
      const step=s.axis*(to.x-from.x),gap=-s.board-s.axis*(from.x-s.origin)-radius;
      const limit=step>0?Math.max(0,gap/step):1;
      return Math.min(limit,CONTACT3.cameraFraction(from,to,base,radius));
    }
    if(room?.building?.stadium&&room.level===StationEntry.jinghu.venue.level&&!room.riding){
      const limit=BAYRAIL.jinghuLens(from,to,radius);
      if(limit!=null){
        const gate={distance:x=>StationEntry.jinghu.venue.x-x};
        return Math.min(limit,CONTACT3.cameraFraction(from,to,base,radius,gate));
      }
    }
    const adjacent=room&&!room.riding&&WorldManager.concourse();
    if(adjacent?.peer&&adjacent.peer!==MuseumPlan.id){
      const {x0,x1,z}=JinghuSite.link;
      if(Math.max(from.x,to.x)+radius>x0&&Math.min(from.x,to.x)-radius<x1&&
         Math.max(from.z,to.z)+radius>z&&Math.min(from.z,to.z)-radius<z){
        // 门槛两侧只检查自己半边的实墙、车身和设备，不把邻厅的空白网格看作墙。
        const side=room.building.stadium?-1:1;
        const local=CONTACT3.cameraFraction(from,to,base,radius,{distance:(x,v)=>side*(v-z)});
        const map=MAP[0],plan=CITYGAME.current().plan;
        try{
          MAP[0]=adjacent.map;
          CONTACT3.setRoom(adjacent.plan);
          return Math.min(local,CONTACT3.cameraFraction(from,to,base,radius,{distance:(x,v)=>side*(z-v)}));
        }finally{
          MAP[0]=map;
          CONTACT3.setRoom(plan);
        }
      }
    }
    const bay=room?.building?.newBay&&(room.level===6||room.level===0);
    const west=room?.building?.wanxinli&&(room.level===3||room.level===4);
    if((bay||west)&&!room.riding){
      const id=bay?(room.level===6?'central':'central-b'):(room.level===3?'west-g':'west');
      const dx=to.x-from.x,dz=to.z-from.z;
      const lag=Math.min(.35,Math.hypot(from.x-rat.x/TILE,from.z-rat.y/TILE));
      const aperture=StationEntry.openingView(id,from.x,from.z,dx,dz,1,-1,lag);
      const {redWest,redNorth}=StationEntry.wanxinli;
      const bridge=aperture?.gate===redWest;
      if(aperture?.gate.hall||bridge){
        const {levels,lineOf,hubOf}=CITY3D.stationIndex,st=levels.get(id);
        if(st.hallSpace&&!st._ruined&&!hubOf(st)._entryRuined){
          // 门外的网格归车站管理。仍按站厅实物检测闸机、立柱和售货机。
          const roomLimit=CONTACT3.cameraFraction(from,to,base,radius,aperture.gate);
          const reach=bay?1-aperture.at:2.51/Math.hypot(dx,dz);
          let through=aperture.at+reach*aperture.extra;
          // 地下站厅低一层，镜头在楼梯上方只受本层的栏板约束。
          if(id==='central-b')return Math.min(roomLimit,through);
          const {u,v,c,s}=StationEntry.hallLocal(st,lineOf(st),from.x,from.z);
          const limit=st.hallSpace.limit(u,v,dx*c+dz*s,dz*c-dx*s,to.y-base,from.y-base,radius);
          // 连桥外栏是实物边界，站厅与连桥的接缝则允许镜头通过。
          if(bridge){
            through=Math.min(through,(redNorth.bridgeEnd-from.x-radius)/dx);
            if(dz<0)through=Math.min(through,(redWest.z0+radius-from.z)/dz);
            through=Math.max(aperture.at,through);
          }
          return Math.min(limit,through,roomLimit);
        }
      }
    }
    return CONTACT3.cameraFraction(from,to,base,radius);
  },
  carried(){
    const mode=Tide.railState()?.mode;
    return CITYGAME.isRiding()||mode==='lift'||mode==='train';
  },
  // 这些空间各自检测舱壁和设施，不再把同坐标的街具当成障碍。
  ownSpace:()=>BAYRAIL.active()||BusRide.active()||TIDE_FERRY.riding(),
  get sewer(){return TideSewer;},
  aim:(position,look,pitch)=>TideBoard.aim(position,look,pitch),
  finish(camera,dt){
    if(BusRide.active())return BusRide.camera(camera,dt);
    roofCamera(camera,dt);
    if(G.inBuilding?.building.policeStation)POLICE_STATION.portrait(camera);
    BAYRAIL.camera(camera,dt);
    CITYIMPACT.camera(camera,dt);
    TIDE_MARINA_GLASSHOUSE.camera(camera);
    TIDE_RUNAWAY.camera(camera);
    TIDE_ISLES.camera(camera);
  }
});

// 用同一台镜头越过栏杆，退出时回到当帧避障后的跟拍位置。
const roofCamera=(()=>{
  const eye=new THREE.Vector3(),angles=new THREE.Euler(0,0,0,'YXZ'),rotation=new THREE.Quaternion();
  let room=null,blend=0;
  return (camera,dt)=>{
    const launch=G.fall?.launch;
    if(launch){
      // 刚翻出时把跟拍臂平滑转向侧面，避免下降时镜头留在塔冠玻璃后面。
      const out=Math.atan2(launch.ux,launch.uz),delta=C3.yaw-out;
      const k=1-Math.exp(-10*dt);
      if(Math.cos(delta)<.15)C3.yaw=CityMath.angleLerp(C3.yaw,out+Math.sign(Math.sin(delta)||1)*1.37,k);
      C3.pitch+=Math.max(0,.55-C3.pitch)*k;
    }
    if(room!==G.inBuilding){room=null;blend=0;}
    const view=G.inBuilding?.roofView;
    if(view){
      room=G.inBuilding;
      const {anchor,ux,uz}=view;
      eye.set(anchor.x+ux*1.55,anchor.base+1,anchor.z+uz*1.55);
    }else if(!blend)return;
    const last=CityMath.smooth01(blend);
    blend=clamp(blend+(view?dt/.38:-dt/.22),0,1);
    const k=CityMath.smooth01(blend);
    if(view&&last<1){
      view.startMix??=last;
      const step=(k-last)/(1-view.startMix);
      C3.yaw+=view.turn*step;
      C3.pitch+=view.tilt*step;
    }
    camera.position.lerp(eye,k);
    rotation.setFromEuler(angles.set(-C3.pitch,C3.yaw,0));
    camera.quaternion.slerp(rotation,k);
    camera.updateMatrixWorld();
  };
})();
