function cityFrame(space,entry,passage,landing,journey,stairs,transfer){
  const {bayPassage,updateDoor,followThroughDoor,tryCross}=entry;
  const {followFootway}=passage;
  const {tickLift}=landing;
  const {updateRide}=journey;
  const {updateClimb}=stairs;
  const bayClip=new THREE.Frustum(),bayMatrix=new THREE.Matrix4(),bayPort=new THREE.Sphere();
  function updateVertical(dt){
    if(!dt)return;
    if(rat.stairway)return followFootway(rat.stairway,dt);
    if(!space.current)return;
    if(space.climb&&!space.climb.gallery){
      const origin=space.current;
      updateClimb(dt);
      // 身后已经呼叫的电梯仍驶向出发层，楼梯不冻结它的厅门。
      if(origin.plan.lift?.fixedLanding&&space.current===origin&&space.climb&&space.lift)tickLift(dt);
    }
    else if(space.ride)updateRide(dt);
    else if(space.lift)tickLift(dt);
  }
  function streetPosition(previewing,camera){
    if(previewing)return {x:camera.position.x,z:camera.position.z};
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!space.current?.plan.airport)return {x,z};
    const [u,v]=TIDE_FRAME.at(x,z);
    return {x:u,z:v};
  }
  // 先推进车辆及其承载者，再取相机和骨架姿态。实例提交仍使用本帧最终视锥。
  function updateTraffic(dt){
    if(!space.view)return;
    const {current}=space,previewing=Tide.editorPreview&&Tide.inspectionCamera;
    const camera=previewing||R3.camera;
    const arcade=current?.plan.newBay&&current.level===current.building.streetLevel;
    const slow=G.inBuilding
      ? !(arcade||current.plan.airport||current.plan.marina||CITYBREACH.entrances(current.building.id).length)
      : !previewing&&!rat.onCar&&!rat.deck&&!BAYRAIL.active()&&Number.isFinite(W3.ceilingAt(rat.x/TILE,rat.y/TILE,G.floor));
    const tick=G.inBuilding?++space.insideTicks:++space.outsideTicks;
    if(!slow||(tick&1))CL3.update(slow?dt*2:dt,camera,{player:streetPosition(previewing,camera),paused:!!G.paused});
  }
  function update(dt, opts){
    if (!space.view) return;
    const profile=Tide.benchMode?Tide.prof:null;
    const parent=profile?.since;
    profile?.start();
    CITYDAMAGE.update(dt);
    if(!opts?.verticalDone)updateVertical(dt);
    bayPassage();
    updateDoor(dt);
    followThroughDoor(dt);
    tryCross();
    profile?.mark('c.dmg_door');
    TIDE_AIRPORT.step(dt);
    TIDE_MARINA.step(dt);
    WANXINLI.step();
    JINGHU.step();
    transfer.crossHospital();

    const {current,view}=space;
    const previewing = Tide.editorPreview && Tide.inspectionCamera;
    const camera = previewing ? Tide.inspectionCamera : R3.camera;
    const p = rat;
    const inT1 = !previewing && !!current?.plan.airport;
    const eye = inT1 ? TIDE_FRAME.camera(camera.position) : camera.position;
    TIDE_TERMINAL.update(eye, previewing ? null : current?.plan);
    TIDE_AIRFIELD.update(dt, eye, !previewing && !!G.inBuilding);
    if(view.groups.islands)TIDE_ISLES.draw(eye);
    TIDE_MARINA.update(eye);
    WANXINLI.update(eye);
    TVTOWER.update(eye);
    POLICE_STATION.update(eye,dt);
    HOSPITAL.update(eye);
    MUSEUM.update(eye,dt);
    JINGHU.update(dt,eye);
    // 高空、长焦和全城事件需要更多街区。相同的镜头共用同一套距离，
    // 包括进门时的反打、编辑器取景和正常跟随，避免低机位提交全城交通。
    const panorama=!!TIDE_DISTRICT.show()||camera.isOrthographicCamera||eye.y>14||
      camera.projectionMatrix.elements[5]>3.15;
    if(view.groups.newBay)view.groups.newBay.visible=(!G.inBuilding||current?.plan.newBay)&&
      (panorama||Math.abs(eye.x-628)<360&&Math.abs(eye.z-215)<360);
    // The basement is closed by two separate structural floors. Damage to
    // the lower one opens B1 to B2, without making the street visible.
    const adjacent=WorldManager.concourse()?.room;
    const insideBay=!!current?.plan.newBay,grade=BuildingDamage.floor('xinwancheng',2);
    const under=insideBay&&eye.y<-.69&&newBayRoads.underground(1,eye.x,eye.z);
    const openFloor=!!grade?.removed;
    const shaft=under&&newBayCore.some(([l,t,r,b])=>
      eye.x>l-1.1&&eye.x<r+1.1&&eye.z>t-1.1&&eye.z<b+1.1);
    const undergroundOnly=under&&!shaft&&(!openFloor||!grade.viewCuts?.some(c=>{
      const {center:p,extents:e}=c;
      return Math.hypot(Math.max(0,Math.abs(p.x-eye.x)-e.x),Math.max(0,Math.abs(p.z-eye.z)-e.z))<18;
    }));
    // The atrium, two street porches and real wall breaches are the only
    // through views from the ground floor. A broken shop ceiling on its own
    // does not make the entire city visible from the garage.
    let enclosed=undergroundOnly;
    if(!enclosed&&insideBay&&eye.y<3.38&&eye.z>212&&eye.z<237.1&&eye.x>594&&eye.x<643){
      camera.updateMatrixWorld();
      bayClip.setFromProjectionMatrix(bayMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const through=(x,z,r,y=1.76)=>{
        bayPort.center.set(x,y,z);bayPort.radius=r;
        if(!bayClip.intersectsSphere(bayPort))return false;
        if(!under||shaft)return true;
        const fraction=-eye.y/(y+1.73-eye.y);
        return !!grade?.viewCuts?.some(({center:p,extents:e})=>
          Math.abs(eye.x+fraction*(x-eye.x)-p.x)<e.x+1+r*fraction&&
          Math.abs(eye.z+fraction*(z-eye.z)-p.z)<e.z+1+r*fraction);
      };
      enclosed=!newBayArcades.some(a=>through(newBayFrame.x,a.cz,8.6));
      const state=BuildingDamage.states.get('xinwancheng');
      if(enclosed&&state){
        for(const h of state.holes.values())if(h.lv<3&&through(h.cx,h.cz,3.75,h.base+1.54)){
          enclosed=false;break;
        }
        if(grade?.sections?.some(s=>s.bay))enclosed=false;
      }
    }
    view.surface.visible=!enclosed;
    // B2 只隔绝地上街景。站厅和超市之间有敞开的下行楼梯。
    if(view.groups.bay)view.groups.bay.visible=!enclosed||insideBay&&current.level===0;
    if(view.groups.newBay?.userData.mall){
      const bay=view.groups.newBay.userData;
      bay.mall.visible=!CITYBREACH.ruined('xinwancheng');
      if(view.groups.newBay.visible)
        bay.detail?.(eye,insideBay||!!adjacent?.plan.newBay||!!(rat.bayTunnel&&space.preview?.plan.newBay),BuildingDamage.states.has('xinwancheng'),
          camera.projectionMatrix.elements[5],undergroundOnly,openFloor);
    }
    if(view.groups.quay)TIDE_MARINA_FERRY.update(dt,eye);
    profile?.mark('c.air_marina');
    const indoor=!!G.inBuilding;
    // 观察镜头与角色分离。窗外和新湾城敞廊沿用同一套街景。
    const street={player:streetPosition(previewing,camera),wave:panorama,camera,paused:!!G.paused};

    CBAY.update(dt,street);
    view.showCarOnly(BAYRAIL.rideFrame());
    profile?.mark('c.cbay');
    if(indoor){
      current.built.update(dt);
      if(space.elevatorRig)space.elevatorRig.update(dt);
    }
    adjacent?.built.update(dt);

    // 窗外沿用同一套街景。新湾城敞廊的两侧要同时保留建筑细节。
    CR3.update(dt,camera.position,street);
    profile?.mark('c.cr3');
    // 电梯、楼梯和街边入口也会改变窗外楼群的视点。封闭地下层保持休眠。
    if(!enclosed&&!inT1)CB3.update(dt,eye,street);
    profile?.mark('c.cb3');
    CP3.update(dt,street);
    profile?.mark('c.cp3');

    CL3.present(camera);
    profile?.mark('c.cl3');
    CWATER.update(dt);
    CG3.update(dt,eye);
    profile?.mark('c.water_green');
    CW3.update(dt,camera.position);
    const transferPlan=space.climb?.plan||space.ride?.plan;
    const lobby=space.preview?.plan.liveInterior||space.preview?.building.jinghu?space.preview.plan:null;
    CITYACT.update(dt,{player:p,indoor,showStreet:current?.plan.liveInterior&&(!insideBay||current.level===current.building.streetLevel),
      previewPlan:(transferPlan?.liveInterior||transferPlan?.stadium)&&transferPlan!==current?.plan?transferPlan:adjacent?.plan||lobby,
      warmPlan:!indoor&&!space.preview?space.staged?.plan:null});

    CITYUI.update(dt,street);
    if(profile)profile.since=parent;
  }
  return {updateVertical,updateTraffic,update};
}
