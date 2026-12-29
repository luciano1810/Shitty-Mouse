function liftRide(space,passage,landing,transfer){
  const {floorAt,currentFloorY,boarding,follow,disembark}=passage;
  const {byLift,canChoose,aperture,requestLift,easeInOut}=landing;
  const {prepareFloor,activate}=transfer;
  function useLift(){
    if(!space.lift || space.ride || space.climb)return false;
    if(!canChoose())return byLift()&&requestLift();
    const {building,level,plan}=space.current;
    PlayInput.clear(true);
    rat.vx=rat.vy=rat.dashT=0;
    return CITYUI.showFloorPicker(building,level,lv=>{
      if(space.current?.plan!==plan)return;
      if(lv===building.floors.length)ROOFS3.visit(building);
      else enterFloor(lv);
    },plan.lift.wing);
  }
  function enterFloor(to){
    if(!G.inBuilding || !canChoose() || !Number.isInteger(to))return false;
    const stop=space.current.building.floors[to];
    if(!stop || stop.liftStop===false || stop.enterable===false)return false;
    if(to===space.current.level)return true;
    if(space.current.plan.skyline&&to>space.current.plan.elevator.last)return false;
    const {building,level}=space.current;
    if(space.current.plan.museum&&WorldManager.concourse()?.peer===MuseumPlan.id)
      WorldManager.releaseConcourse();
    const room=CityRooms.acquire(building,to),{plan}=room;
    const current=space.current.plan,g=current.lift;
    if(g.frame)LANDING3.selectLift(plan,g.wing);
    if(!BuildingDamage.aligned(current,plan,'elevator')||
       !BuildingDamage.landing(current,'elevator')||!BuildingDamage.landing(plan,'elevator')){
      CityRooms.put(room);
      return false;
    }
    // 不把厅外的猫吸进来。只有追到门线的猫才可能随行。
    const cats=boarding(2.5,c=>LANDING3.inCab(g,c.x/TILE,c.y/TILE,g.front+.045*g.face));
    space.ride={...room,cats,from:level,to,t:0,phase:'close',y:currentFloorY(),fromY:currentFloorY(),
      toY:floorAt(to),duration:.56+Math.min(building.hospital?4.2:3.6,landing.travelTime(level,to)),
      grid:room.grid||interiorGrid(plan)};
    G.inBuilding.riding=true;
    return true;
  }
  function updateRide(dt){
    const {ride,elevatorRig:rig}=space;
    ride.t+=dt;
    if(ride.phase==='close'){
      // 门还没关好就走回门线，留在原层并回开，不能把厅外的角色带进井道。
      if(!landing.inCar()){
        CityRooms.put(ride);
        space.ride=null;
        G.inBuilding.riding=false;
        disembark(ride);
        space.lift.phase='opening';
        space.lift.time=0;
        return;
      }
      const k=Math.min(1,ride.t/.54);
      aperture(1-easeInOut(k));
      const g=space.current.plan.lift;
      for(const c of ride.cats){
        const start=LANDING3.local(g,c.entry.x/TILE,c.entry.y/TILE);
        const z=g.face*Math.min(start.z*g.face,g.door*g.face-.39);
        const end=LANDING3.world(g,start.x,start.z+(z-start.z)*Math.min(k*2,1));
        follow(c,end.x*TILE,end.z*TILE,ride.y,dt);
      }
      if(k<1)return;
      prepareFloor(ride).group.visible=false;
      // 从首层起步时和楼梯一样撤下街景外壳，避免转角窗框和壁柱伸入贴墙的轿厢。
      if(space.current.plan.atrium&&ride.building.production==='standard'&&ride.from===0){
        CBAY.setIndoor(ride.building.id);
        CB3.setIndoor(ride.building.id);
      }
      ride.phase='move';ride.t=0;
    }else if(ride.phase==='move'){
      const k=easeInOut(Math.min(1,ride.t/ride.duration));
      ride.y=ride.fromY+(ride.toY-ride.fromY)*k;
      rig.setCarY(ride.y);
      if(!ride.sealed&&Math.abs(ride.y-ride.fromY)>2.55){
        const doors=space.current.built.group.getObjectByName(space.current.plan.lift.shell||'ci3:lift-shell');
        if(doors)doors.visible=true;
        ride.sealed=true;
      }
      // 轿厢显示距离当前标高最近的停靠层，跨过的非停靠层不进入显示序列。
      const number=landing.nearestStop(ride.from,ride.to,ride.y);
      if(number!==rig.level)rig.setLevel(number);
      for(const c of ride.cats)follow(c,c.x,c.y,ride.y,dt);
      if(k<1)return;
      // 楼层更替只更新环境，保留玩家当前的位置、速度和朝向。
      if(ride.plan.lift.fixedLanding)ride.plan.liftAway=false;
      rig.showLanding(ride.built.group);
      activate(ride,{riding:true,walk:true});
      space.lift.level=ride.to;
      landing.remember(space.lift.level);
      // 先让目标层的角色和道具完成几帧更新，再露出门缝。
      ride.phase='open';ride.t=ride.plan.lift.fixedLanding?-.12:0;
    }else{
      const k=clamp(ride.t/.51,0,1);
      aperture(easeInOut(k));
      for(const c of ride.cats)follow(c,c.x,c.y,ride.y,dt);
      if(k<1)return;
      space.lift.time=0;space.lift.phase='open';
      G.inBuilding.riding=false;
      disembark(ride);
      space.ride=null;
    }
  }
  return {useLift,enterFloor,updateRide};
}
