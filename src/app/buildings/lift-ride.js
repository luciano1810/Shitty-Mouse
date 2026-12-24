function liftRide(space,passage,landing,transfer){
  const {floorAt,currentFloorY,pitchY,boarding,follow,disembark}=passage;
  const {byLift,canChoose,aperture,requestLift,easeInOut}=landing;
  const {prepareFloor,activate}=transfer;
  function useLift(){
    if(!space.lift || space.ride || space.climb)return false;
    if(!canChoose()){
      if(byLift())return requestLift();
      UI3.toast('走到电梯前按 E 开门，走进轿厢后按 E 选层');
      return false;
    }
    const {building,level,plan}=space.current;
    PlayInput.clear(true);
    rat.vx=rat.vy=rat.dashT=0;
    return CITYUI.showFloorPicker(building,level,lv=>{
      if(space.current?.plan!==plan)return;
      if(lv===building.floors.length)ROOFS3.visit(building);
      else enterFloor(lv);
    });
  }
  function enterFloor(to){
    if(!G.inBuilding || !canChoose() || !Number.isInteger(to) || !space.current.building.floors[to])return false;
    if(to===space.current.level)return true;
    const {building,level}=space.current;
    const room=CityRooms.acquire(building,to),{plan}=room;
    const e=plan?.elevator,g=space.current.plan.lift;
    if(!e || e.x!==g.x || e.y!==g.z || e.w!==space.current.plan.elevator.w || e.h!==space.current.plan.elevator.h){
      CityRooms.put(room);
      return false;
    }
    PlayInput.clear(true);
    rat.vx=rat.vy=rat.dashT=0;
    // 不把厅外的猫吸进来。只有追到门线的猫才可能随行。
    const cats=boarding(2.5,c=>c.y/TILE<g.front+.045 && c.y/TILE>g.rear &&
      Math.abs(c.x/TILE-g.x)<g.inner);
    space.ride={...room,cats,from:level,to,t:0,phase:'close',y:currentFloorY(),fromY:currentFloorY(),
      toY:floorAt(to),duration:.56+Math.min(3.6,Math.abs(to-level)*.145),
      grid:room.grid||interiorGrid(plan)};
    G.inBuilding.riding=true;
    return true;
  }
  function updateRide(dt){
    const {ride,elevatorRig:rig}=space;
    ride.t+=dt;
    if(ride.phase==='close'){
      const k=Math.min(1,ride.t/.54);
      aperture(1-easeInOut(k));
      const g=space.current.plan.lift;
      for(const c of ride.cats){
        const z=Math.min(c.entry.y,(g.door-.39)*TILE);
        follow(c,c.x,c.entry.y+(z-c.entry.y)*Math.min(k*2,1),ride.y,dt);
      }
      if(k<1)return;
      prepareFloor(ride).group.visible=false;
      ride.phase='move';ride.t=0;
    }else if(ride.phase==='move'){
      const k=easeInOut(Math.min(1,ride.t/ride.duration));
      ride.y=ride.fromY+(ride.toY-ride.fromY)*k;
      rig.setCarY(ride.y);
      const number=space.current.plan.newBay?space.current.building.floors.reduce((n,f,i)=>Math.abs(f.y-ride.y)<Math.abs(floorAt(n)-ride.y)?i:n,0):Math.round(ride.y/pitchY())+(space.current.building.streetLevel||0);
      if(number!==rig.level)rig.setLevel(number);
      for(const c of ride.cats)follow(c,c.x,c.y,ride.y,dt);
      if(k<1)return;
      // 楼层更替只更新环境，保持玩家进厢时的偏移、朝向和镜头。
      activate(ride,{riding:true,walk:true});
      space.lift.level=ride.to;
      landing.remember(space.lift.level);
      ride.phase='open';ride.t=0;
    }else{
      const k=Math.min(1,ride.t/.51);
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
