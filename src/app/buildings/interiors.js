// 单次生成户型。靠近门口时分帧准备，直接进楼时完成相同的生成器。
const CI3=(()=>{
  const kit=interiorKit(CONTACT3,OldFixtures.kit.partFinish);
  const {Batch,finishBatch}=kit;
  const {buildThinEnvelope,buildWalls,buildDoorFrames}=interiorWalls(kit);
  const {buildFloor,buildCeiling,ceilingPanels}=interiorFloors(kit);
  const {buildAtrium,mallFountain}=interiorAtrium(kit,CONTACT3);
  const {buildLanding,buildStairs}=interiorStairs(kit);
  const {buildLiftTransom,buildElevatorRig}=interiorElevator(kit);
  const {addLights,lightLayout}=interiorLights(buildThinEnvelope,ceilingPanels);
  const {buildFurnitureSteps}=roomFurniture(kit,OldFixtures,CONTACT3,roomProps(kit));

  // A breached street facade has no mounted room. Keep the same floor
  // finishes and instance transforms, with a small cut around the opening.
  BreachTrim.furnish((root,plan,visible,supported,furnished)=>{
    const owned={geos:[],texs:[],mats:[]},batch=new Batch();
    kit.ensureGeo();
    batch.preview=true;
    buildFloor(plan,batch,null,supported);
    if(plan.ceiling)ceilingPanels(plan,batch,null,visible);
    root.add(finishBatch(batch,'wreck:finishes',owned));
    const steps=buildFurnitureSteps(plan,owned,null,furnished);
    let item;
    do item=steps.next();while(!item.done);
    root.add(item.value);
    return ()=>kit.release(owned);
  });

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
    if(!building.jinghu&&!plan.newBay&&!plan.wanxinli)buildFloor(plan,batch,MarinaInterior);
    yield;
    batch.shellPlan=plan;
    if(plan.musicHall){
      const peer=plan.level?CITYDAMAGE.roomPlan(FloorPlans.generate(building,3-plan.level)):null;
      MusicHall.interior(plan,group,CONTACT3,owned,peer);
    }else if(plan.stadium||plan.jinghuParking){
      jinghuInterior(plan,group,CONTACT3,owned);
    }else if(plan.wanxinli){
      wanxinliPanels(plan,CONTACT3.wall,CONTACT3.bayFixture);
    }else if(plan.newBay){
      NEWBAY.contacts(plan);
      newBayWallPanels(plan);
    }else if(plan.marina){
      TIDE_MARINA.roomContacts(plan);
      MarinaInterior.shell(plan,batch);
    }else{
      // 街侧的店面和停车楼已有自己的围护，室内墙不应填死窗洞或开敞车位。
      // 各面只拆分绘制批次，碰撞、承载和损毁仍登记在原图纸。
      const envelope=building.production==='standard'&&!building.complex?CB3.buildingAt(building.id):null;
      if(envelope&&(envelope.cat==='residential'||envelope.cat==='office'||envelope.isHotel)){
        if(!envelope.lod0Built)CB3.rooftop(building.id);
        plan.windowRows=envelope.shell?.windowView?.rows.filter(row=>row.level===plan.level);
      }else if(!envelope&&plan.meta.thinWalls&&!plan.atrium){
        plan.windowRows=streetWindowRows(building,plan,CBAY.shellFor(building.id));
      }
      const sides=new Map();
      const separate=plan.level===(building.streetLevel||0)&&
        (plan.meta.thinWalls||plan.program==='parking'||building.production==='standard');
      const sideBatch=separate?(x,z,nx,nz)=>{
        const key=2*nx+nz;
        if(!sides.has(key)){
          const lining=new Batch();
          lining.shellPlan=plan;
          sides.set(key,{x,z,nx,nz,lining});
        }
        return sides.get(key).lining;
      }:null;
      if(plan.meta.thinWalls)buildThinEnvelope(plan,batch,null,sideBatch);
      if(!plan.meta.thinWalls || (!plan.atrium&&plan.doors.length)){
        buildWalls(plan,batch,sideBatch);
        batch.partition=null;
        buildDoorFrames(plan,batch);
      }
      if(sides.size)group.userData.lining=Array.from(sides.values(),({x,z,nx,nz,lining},i)=>{
        const face=finishBatch(lining,'ci3:reveal-'+i,owned);
        group.add(face);
        return {x,z,nx,nz,face};
      });
    }
    batch.shellPlan=null;
    yield;
    if(plan.newBay)newBaySlabs(plan);
    else if(plan.marina)yield* MarinaInterior.fitOut(plan,group,batch,owned,
      {Batch,finishBatch,mallFountain,verticalOpenings,makeCanvas:inkCanvas});
    else if(plan.atrium)yield* buildAtrium(plan,group,batch,owned);
    else if(!plan.wanxinli&&!building.jinghu)buildCeiling(plan,batch);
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
    if(!building.jinghu&&!plan.marina&&!plan.newBay&&!plan.wanxinli){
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
    return lobbyView(group,plan,owned,kit.release,addLights(plan,group,MarinaInterior),animate);
  }
  return {prepare,buildElevatorRig,build:(building,plan)=>prepare(building,plan)(true),
    lightLayout:plan=>lightLayout(plan,MarinaInterior)};
})();
