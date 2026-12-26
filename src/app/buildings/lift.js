function liftLanding(space,passage,entry){
  const {currentFloorY}=passage;
  const {doorTarget}=entry;
  const liftStops = new Map();
  function clearElevator(){
    if(space.elevatorRig)space.elevatorRig.dispose();
    space.elevatorRig=null;
  }

  function buildElevator(building, plan){
    clearElevator();
    if (!plan.elevator) return;
    space.elevatorRig=CI3.buildElevatorRig(space.view.scene,building,plan);
    space.elevatorRig.group.visible=false;
  }
  function easeInOut(k){ return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  // 呼梯不接管玩家。只有轿厢停妥、门完全打开且全身已入内，才允许选层。
  function aperture(k){
    space.current.plan.aperture=k;
    space.elevatorRig.setDoor(k,true);
  }
  function remember(level){
    liftStops.set(space.current.building.id,level);
  }
  function parkLift(){
    const g=space.current.plan.lift;
    if(!space.elevatorRig || !g){space.lift=null;return;}
    const level=liftStops.get(space.current.building.id)??0;
    space.lift={level,phase:'closed',time:0};
    space.elevatorRig.group.visible=true;
    space.elevatorRig.setLevel(level);
    space.elevatorRig.setCarY(currentFloorY());
    aperture(0);
  }
  function inCar(){
    return !!space.lift && !space.climb && space.lift.level===space.current.level &&
      LANDING3.aboard(space.current.plan.lift,rat.x/TILE,rat.y/TILE,rat.ang,HERO3.active.body);
  }
  function canChoose(){
    return !space.ride && space.lift?.phase==='open' && space.current.plan.aperture===1 && inCar();
  }
  function byLift(){
    return !!space.lift && !space.climb && !space.ride && LANDING3.atDoor(space.current.plan.lift,rat.x/TILE,rat.y/TILE);
  }
  function requestLift(){
    if(!space.lift || space.ride || space.climb || !BuildingDamage.landing(space.current.plan,'elevator'))return false;
    if(space.lift.phase==='closed'){
      space.lift.time=0;
      space.lift.wait=.35+Math.min(2.65,Math.abs(space.lift.level-space.current.level)*.145);
      space.lift.phase=space.lift.level===space.current.level?'opening':'calling';
    }else if(space.lift.phase==='closing')space.lift.phase='opening';
    else if(space.lift.phase==='open')space.lift.time=0;
    return true;
  }
  function tickLift(dt){
    if(space.lift.phase==='closed')return;
    const g=space.current.plan.lift;
    space.lift.time+=dt;
    if(space.lift.phase==='calling'){
      const t=Math.min(1,space.lift.time/space.lift.wait);
      const n=Math.round(space.lift.level+(space.current.level-space.lift.level)*easeInOut(t));
      if(space.elevatorRig.level!==n)space.elevatorRig.setLevel(n);
      if(t<1)return;
      space.lift.level=space.current.level;
      remember(space.current.level);
      space.lift.phase='opening';
    }
    if(space.lift.phase==='opening'){
      aperture(Math.min(1,space.current.plan.aperture+dt*1.95));
      if(space.current.plan.aperture===1){space.lift.phase='open';space.lift.time=0;}
      return;
    }
    // 有人站在门线或留在轿内就保持开启。已经关到一半也会回开。
    const beam=(p,r)=>Math.abs(p.x/TILE-g.x)<g.gap+r && p.y/TILE<g.front+r+.096 && p.y/TILE>g.back;
    const occupied=beam(rat,HERO3.active.body.reach) ||
      G.cats.some(c=>!c.dead && beam(c,.37)) || G.npcs.some(n=>!n.dead && beam(n,.22));
    if(occupied || CITYUI.isPickerOpen()){
      space.lift.time=0;
      if(space.lift.phase==='closing')space.lift.phase='opening';
    }else if(space.lift.phase==='open' && space.lift.time>(byLift()?5:1.45))space.lift.phase='closing';
    if(space.lift.phase==='closing'){
      aperture(Math.max(0,space.current.plan.aperture-dt*1.67));
      if(space.current.plan.aperture===0)space.lift.phase='closed';
    }
  }
  function liftState(){
    return space.lift && {phase:space.ride?.phase||space.lift.phase,level:space.lift.level,open:space.current.plan.aperture,
      inside:inCar(),canChoose:canChoose(),near:byLift()};
  }
  // 门正在打开或角色跨在门线上时，避免按 E 误触墙后的容器或路过的住户。
  function atLiftGate(){
    if(!space.lift || space.ride || space.climb || !['calling','opening','open'].includes(space.lift.phase))return false;
    const g=space.current.plan.lift;
    return Math.abs(rat.x/TILE-g.x)<g.gap+.06 && rat.y/TILE>g.back && rat.y/TILE<g.front+.65 &&
      !doorTarget()?.doorFocus;
  }
  function liftTarget(){
    if(!space.lift || space.ride || space.climb || !BuildingDamage.landing(space.current.plan,'elevator'))return null;
    const inside=canChoose();
    if(!inside && (!byLift() || !['closed','closing'].includes(space.lift.phase) || doorTarget()?.doorFocus))return null;
    const g=space.current.plan.lift;
    const label=inside?'选择楼层':space.lift.level===space.current.level?'打开电梯门':'呼叫电梯';
    return {kind:'elevator',label,ref:{building:space.current.building,plan:space.current.plan},
      x:inside?rat.x:g.x*TILE,y:inside?rat.y:(g.front+.34)*TILE,r:52,
      anchor:{x:g.x,z:inside?g.z:g.front,base:currentFloorY(),r:g.gap,h:1.33}};
  }
  function callLift(button){
    if(!button || button.type!=='elevatorButton' || !space.current || button.broken ||
       !button.planKey?.startsWith(space.current.building.id+'|'+space.current.level+'|') ||
       Math.hypot(button.px-rat.x,button.py-rat.y)>72)return false;
    return requestLift();
  }
  function reset(){
    liftStops.clear();
  }
  return {remember,reset,clearElevator,buildElevator,easeInOut,aperture,parkLift,canChoose,byLift,
    requestLift,callLift,tickLift,liftState,atLiftGate,liftTarget};
}
