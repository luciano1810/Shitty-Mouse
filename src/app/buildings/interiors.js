// 单次生成户型。靠近门口时分帧准备，直接进楼时完成相同的生成器。
const CI3=(()=>{
  const kit=interiorKit(CONTACT3,OldFixtures.kit.partFinish);
  const {Batch,finishBatch}=kit;
  const {recordPanel,buildThinEnvelope,buildWalls,buildDoorFrames}=interiorWalls(kit);
  const {buildFloor,buildCeiling,ceilingPanels}=interiorFloors(kit);
  const {buildAtrium,mallFountain}=interiorAtrium(kit,CONTACT3);
  const {buildLanding,buildStairs}=interiorStairs(kit);
  const {buildLiftTransom,buildElevatorRig}=interiorElevator(kit);
  const {addLights,lightLayout}=interiorLights(buildThinEnvelope,ceilingPanels);
  const {buildFurnitureSteps}=roomFurniture(kit,OldFixtures,CONTACT3,roomProps(kit));

  function prepare(building,plan){
    const owned={geos:[],texs:[],mats:[]};
    const steps=assemble(building,plan,owned);
    function advance(finish=false){
      let result;
      do{result=steps.next();}while(finish&&!result.done);
      return result.value;
    }
    // 中途离开入口时只释放这次生成的资源，公共模板继续复用。
    advance.cancel=()=>{steps.return();kit.release(owned);};
    return advance;
  }

  function mountLanding(group,plan,owned){
    const doors=new Batch();
    buildLanding(plan.lift,doors);
    group.add(finishBatch(doors,'ci3:lift-shell',owned));
  }
  function* assemble(building,plan,owned){
    kit.ensureMats();
    const group=new THREE.Group();
    group.name='ci3:'+plan.buildingId+':f'+plan.level;
    group.position.y=plan.floorY;
    CONTACT3.beginRoom(plan);
    LANDING3.walls(plan,CONTACT3.wall);
    plan.panels=new Map();
    plan.slabs=[];
    if(plan.airport){
      yield;
      mountLanding(group,plan,owned);
      const landing=new Batch();
      buildStairs(plan,group,landing,owned);
      buildStairs(plan,group,landing,owned,plan.arrivalFlight);
      group.add(finishBatch(landing,'T1 · 交通核心',owned));
      yield;
      const animate=TIDE_LOBBY.build(group,plan);
      return lobbyView(group,plan,owned,kit.release,addLights(plan,group,MarinaInterior),animate);
    }
    const batch=new Batch();
    if(!plan.newBay)buildFloor(plan,batch,MarinaInterior);
    yield;
    batch.shellPlan=plan;
    if(plan.newBay){
      NEWBAY.contacts(plan);
      newBayWallPanels(plan,recordPanel);
    }else if(plan.marina){
      TIDE_MARINA.roomContacts(plan);
      MarinaInterior.shell(plan,batch,recordPanel);
    }else{
      if(plan.meta.thinWalls)buildThinEnvelope(plan,batch);
      if(!plan.meta.thinWalls || (!plan.atrium&&plan.doors.length)){
        buildWalls(plan,batch);
        batch.partition=null;
        buildDoorFrames(plan,batch);
      }
    }
    batch.shellPlan=null;
    yield;
    if(plan.newBay)newBaySlabs(plan);
    else if(plan.marina)yield* MarinaInterior.fitOut(plan,group,batch,owned,
      {Batch,finishBatch,mallFountain,verticalOpenings,makeCanvas:inkCanvas});
    else if(plan.atrium)yield* buildAtrium(plan,group,batch,owned);
    else buildCeiling(plan,batch);
    if(plan.elevator){
      mountLanding(group,plan,owned);
      if(plan.ceiling)buildLiftTransom(plan,batch);
    }
    if(plan.flight)buildStairs(plan,group,batch,owned);
    // 无电梯小楼在顶层留检修标记，避开出入口、家具和楼梯。
    plan.roofAccess=ROOFS3.access(building,plan);
    if(plan.roofAccess)hatchMark(batch,plan.roofAccess);
    yield;
    group.add(finishBatch(batch,'ci3:shell',owned));
    yield;
    const furniture=yield* buildFurnitureSteps(plan,owned,NEWBAY.workbench);
    group.add(furniture);
    yield;
    const updateBay=plan.newBay&&NEWBAY.decorate(group,plan);
    if(!plan.marina&&!plan.newBay){
      const sign=interiorSign(plan,owned);
      if(sign)group.add(sign);
    }
    let t=0;
    function animate(dt){
      t+=dt;
      if(updateBay)updateBay(t);
      const atrium=group.userData.gallery?.group;
      if(atrium?.visible)atrium.userData.ripples?.(t);
    }
    return lobbyView(group,plan,owned,kit.release,addLights(plan,group,MarinaInterior),animate,furniture);
  }
  return {prepare,buildElevatorRig,build:(building,plan)=>prepare(building,plan)(true),
    lightLayout:plan=>lightLayout(plan,MarinaInterior)};
})();
