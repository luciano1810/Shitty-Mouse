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
    });
  }
  function enterFloor(to){
    if(!G.inBuilding || !canChoose() || !Number.isInteger(to))return false;
    const stop=space.current.building.floors[to];
    if(!stop || stop.liftStop===false || stop.enterable===false)return false;
    if(to===space.current.level)return true;
    const {building,level}=space.current;
    const room=CityRooms.acquire(building,to),{plan}=room;
    const current=space.current.plan,g=current.lift;
    if(!BuildingDamage.aligned(current,plan,'elevator')||
       !BuildingDamage.landing(current,'elevator')||!BuildingDamage.landing(plan,'elevator')){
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
      // 轿厢显示距离当前标高最近的停靠层，跨过的非停靠层不进入显示序列。
      let number=Math.min(ride.from,ride.to);
      const last=Math.max(ride.from,ride.to);
      for(let i=number+1;i<=last;i++){
        if(space.current.building.floors[i].liftStop===false)continue;
        if(Math.abs(floorAt(i)-ride.y)<Math.abs(floorAt(number)-ride.y))number=i;
      }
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
