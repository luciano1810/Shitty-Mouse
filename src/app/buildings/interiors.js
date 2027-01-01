// 单次生成户型。靠近门口时分帧准备，直接进楼时完成相同的生成器。
const CI3=(()=>{
  const kit=interiorKit(CONTACT3,OldFixtures.kit.partFinish);
  const {Batch,finishBatch}=kit;
  const {buildThinEnvelope,buildWalls,buildDoorFrames}=interiorWalls(kit);
  const {buildFloor,buildCeiling,ceilingPanels}=interiorFloors(kit);
  const {buildAtrium,mallFountain}=interiorAtrium(kit,CONTACT3);
  const {buildLanding,buildStairs,streetStairs}=interiorStairs(kit);
  const {buildLiftShaft,buildElevatorRig}=interiorElevator(kit);
  const {addLights,lightLayout,windowLights}=interiorLights(buildThinEnvelope,ceilingPanels);
  const {buildFurnitureSteps}=roomFurniture(kit,OldFixtures,CONTACT3,roomProps(kit));

  // A breached street facade has no mounted room. Keep the same floor
  // finishes and instance transforms, with a small cut around the opening.
  BreachTrim.furnish((root,plan,visible,supported,furnished,landing,openings,street)=>{
    const owned={geos:[],texs:[],mats:[]},batch=new Batch();
    kit.ensureGeo();
    if(plan.skyline){
      kit.ensureMats();
      const preview={...plan,slabs:[]};
      if(!preview.skyLifts||!preview.flight)LANDING3.layout(preview);
      SKYLINE3.room(root,preview,owned,true);
      skylineCoreView(root,preview,owned,kit);
      return ()=>kit.release(owned);
    }
    batch.preview=true;
    buildFloor(plan,batch,null,supported);
    if(plan.planningHall){
      PlanningFit.windowDisplay(plan,batch,kit.ensureGeo(),landing);
      if(landing>0){
        plan.slabs=[];
        buildCeiling(plan,batch);
      }
      buildLiftShaft(plan,batch);
      buildLanding(plan.lift,batch);
    }
    if(street){
      // 外墙和窗扇由楼壳持有。隔断、门套、井道和灯具按室内尺寸合批，不登记碰撞。
      if(!plan.meta.thinWalls||!plan.atrium&&plan.doors.length){
        buildWalls(plan,batch,null,supported);
        buildDoorFrames(plan,batch,supported);
      }
      const s=plan.flight;
      if(s&&supported(s.x,(s.front+s.back)/2))streetStairs(plan,batch,s);
      if(plan.lift&&supported(plan.lift.x,plan.lift.z)){
        buildLiftShaft(plan,batch);
        buildLanding(plan.lift,batch);
      }
    }
    if(plan.ceiling){
      const put=street?(x,z,height,range,power,gate,owner,outdoor,dx,dz)=>{
        const bar=LIGHT3.bar(root,plan.x0+x,height,plan.y0+z,dx,dz,power,null,owner,height+.35);
        bar.color=FloorPlans.PROGRAMS[plan.program].light;
        bar.streetRoom=true;
      }:windowLights(plan,root,openings);
      ceilingPanels(plan,batch,put,visible,street);
    }
    root.add(finishBatch(batch,'wreck:finishes',owned,plan.previewBounds));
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

  function mountLanding(group,plan,owned,batch){
    buildLiftShaft(plan,batch);
    const doors=new Batch();
    buildLanding(plan.lift,doors);
    group.add(finishBatch(doors,'ci3:lift-shell',owned));
  }
  function museumLights(root,plan,cx,cz){
    const lights=new THREE.Group();
    lights.position.set(-cx,plan.floorY,-cz);
    addLights(plan,lights,MarinaInterior);
    root.add(lights);
  }
  // 两翼各有自己的常驻井道。一跑楼梯在上下层同时可见时仍只画一次。
  function hospitalCore(source){
    kit.ensureMats();
    const plan={...source,slabs:[]},group=new THREE.Group(),owned={geos:[],texs:[],mats:[]};
    group.position.y=plan.floorY;
    group.name='中央医院 / '+plan.label+' 交通核';
    if(plan.lift){
      const batch=new Batch();
      batch.preview=true;
      // 圆角井壁、灯带和按钮由医院房间模型绘制，活动轿门沿用同一门洞。
      buildLanding(plan.lift,batch);
      group.add(finishBatch(batch,'ci3:lift-shell',owned));
    }
    for(const s of [plan.flight,plan.arrivalFlight]){
      if(!s)continue;
      const start=plan.slabs.length,stairs=new THREE.Group(),batch=new Batch();
      batch.preview=true;
      if(s.mirror)hospitalFlight(plan,s,batch);
      else buildStairs(plan,stairs,batch,owned,s);
      stairs.add(finishBatch(batch,'ci3:hospital-stairs',owned));
      if(s.mirror){
        stairs.scale.z=-1;stairs.position.z=s.mirror;
        for(const slab of plan.slabs.slice(start)){
          slab.z=s.mirror-slab.z;
          if(slab.inclined)slab.sp=-slab.sp;
        }
      }
      group.add(stairs);
    }
    addLights(plan,group,MarinaInterior);
    return {group,slabs:plan.slabs,doors:group.getObjectByName('ci3:lift-shell')};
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
    if(plan.skyline){
      kit.ensureGeo();
      SKYLINE3.room(group,plan,owned);
      skylineCoreView(group,plan,owned,kit);
      yield;
      group.add(yield* buildFurnitureSteps(plan,owned,null));
      return lobbyView(group,plan,owned,kit.release,addLights(plan,group,MarinaInterior),()=>{});
    }
    if(plan.hospital){
      HOSPITAL.bindFurniture(plan);
      hospitalPanels(plan,CONTACT3);
      // 活动轿厢只切换当前层的厅门，常驻井壁与踏步不随房间缓存进出。
      if(plan.lift){
        const doors=new THREE.Group();
        doors.name='ci3:lift-shell';
        group.add(doors);
      }
      yield;
      return lobbyView(group,plan,owned,kit.release,[],()=>{});
    }
    if(plan.museum){
      MUSEUM.bindFurniture(plan);
      museumPanels(plan,CONTACT3);
      yield;
      group.add(yield* buildFurnitureSteps(plan,owned,null));
      return lobbyView(group,plan,owned,kit.release,[],()=>{},MUSEUM.activate);
    }
    if(plan.tvTower||plan.policeStation){
      const venue=plan.policeStation?POLICE_STATION:TVTOWER;
      venue.bindFurniture(plan);
      if(plan.policeStation)policePanels(plan,CONTACT3,venue.garage);
      else tvTowerPanels(plan,CONTACT3);
      yield;
      // 清岬楼梯、井道、层门与楼板常驻。通行与轿厢仍交给公共楼宇系统。
      if(!plan.policeStation){
        const core=new Batch();
        core.preview=true;
        mountLanding(group,plan,owned,core);
        buildStairs(plan,group,core,owned);
        group.add(finishBatch(core,'ci3:tv-core',owned));
      }
      yield;
      group.add(yield* buildFurnitureSteps(plan,owned,null));
      return lobbyView(group,plan,owned,kit.release,addLights(plan,group,MarinaInterior),()=>{},venue.activate);
    }
    if(plan.airport){
      yield;
      const landing=new Batch();
      mountLanding(group,plan,owned,landing);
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
      if(building.production==='standard'){
        plan.opaqueWindows=opaqueDowntownWindows(building);
        const shell=CBAY.shellFor(building.id);
        plan.windowRows=shell?streetWindowRows(building,shell).filter(row=>row.level===plan.level):
          CB3.windowRows(building.id,plan.level);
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
    if(plan.elevator)mountLanding(group,plan,owned,batch);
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
    if(!building.jinghu&&!plan.marina&&!plan.newBay&&!plan.wanxinli&&!plan.planningHall){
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
  return {prepare,hospitalCore,museumLights,buildElevatorRig,build:(building,plan)=>prepare(building,plan)(true),
    lightLayout:plan=>lightLayout(plan,MarinaInterior)};
})();
