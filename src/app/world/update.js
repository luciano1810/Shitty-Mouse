function cityFrame(space,entry,passage,landing,journey,stairs){
  const {bayPassage,updateDoor,followThroughDoor,tryCross}=entry;
  const {followFootway}=passage;
  const {tickLift}=landing;
  const {updateRide}=journey;
  const {updateClimb}=stairs;
  function updateVertical(dt){
    if(!dt)return;
    if(rat.stairway)return followFootway(rat.stairway,dt);
    if(!space.current)return;
    if(space.climb&&!space.climb.gallery)updateClimb(dt);
    else if(space.ride)updateRide(dt);
    else if(space.lift)tickLift(dt);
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

    const {current,view}=space;
    const previewing = Tide.editorPreview && Tide.inspectionCamera;
    const camera = previewing ? Tide.inspectionCamera : R3.camera;
    const p = rat;
    const inT1 = !previewing && !!current?.plan.airport;
    const eye = inT1 ? TIDE_FRAME.camera(camera.position) : camera.position;
    const streetXY = previewing ? [eye.x, eye.z] : (inT1 ? TIDE_FRAME.at(p.x / TILE, p.y / TILE) : [p.x / TILE, p.y / TILE]);
    TIDE_TERMINAL.update(eye, previewing ? null : current?.plan);
    TIDE_AIRFIELD.update(dt, eye, !previewing && !!G.inBuilding);
    if(view.groups.islands)TIDE_ISLES.draw(eye);
    TIDE_MARINA.update(eye);
    const wave=previewing||TIDE_DISTRICT.show();
    if(view.groups.newBay)view.groups.newBay.visible=(!G.inBuilding||current?.plan.newBay)&&
      (!!wave||Math.abs(eye.x-628)<360&&Math.abs(eye.z-215)<360);
    if(view.groups.newBay?.userData.mall)view.groups.newBay.userData.mall.visible=!CITYBREACH.ruined('xinwancheng');
    if(view.groups.quay)TIDE_MARINA_FERRY.update(dt,eye);
    profile?.mark('c.air_marina');
    const indoor=!!G.inBuilding;
    // 观察镜头与角色分离。窗外和新湾城敞廊沿用同一套街景。
    const street={player:{x:streetXY[0],z:streetXY[1]},wave,camera,paused:!!G.paused};

    CBAY.update(dt,street);
    view.showCarOnly(BAYRAIL.rideFrame());
    profile?.mark('c.cbay');
    if(indoor){
      current.built.update(dt);
      if(space.elevatorRig)space.elevatorRig.update(dt);
    }

    // 窗外沿用同一套街景。新湾城敞廊的两侧要同时保留建筑细节。
    const arcade=indoor&&current.plan.newBay&&current.level===current.building.streetLevel;
    CR3.update(dt,camera.position,street);
    profile?.mark('c.cr3');
    if(!indoor||arcade)CB3.update(dt,arcade?eye:camera.position,street);
    profile?.mark('c.cb3');
    CP3.update(dt,street);
    profile?.mark('c.cp3');

    // 室内隔帧更新车流。玻璃外墙、贯通的门洞和老城室外保持全速。
    const slow=indoor
      ? !(arcade||current.plan.airport||current.plan.marina||CITYBREACH.entrances(current.building.id).length)
      : !previewing&&!rat.deck&&!BAYRAIL.active()&&Number.isFinite(W3.ceilingAt(p.x/TILE,p.y/TILE,G.floor));
    const tick=indoor?++space.insideTicks:++space.outsideTicks;
    if(!slow||(tick&1))CL3.update(slow?dt*2:dt,camera,street);
    profile?.mark('c.cl3');
    CWATER.update(dt);
    CG3.update(dt,eye);
    profile?.mark('c.water_green');
    CW3.update(dt,camera.position);
    CITYACT.update(dt,{player:p,indoor});

    CITYUI.update(dt,street);
    if(profile)profile.since=parent;
  }
  return {updateVertical,update};
}
