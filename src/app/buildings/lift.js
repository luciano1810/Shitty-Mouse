function liftLanding(space,passage,entry){
  const {currentFloorY,floorAt}=passage;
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
  function travelTime(from,to){
    // 遇到地下层或无停站设备井，按楼板的实际高度差运行。
    if(space.current.plan.hospital||space.current.plan.policeStation)return Math.abs(floorAt(to)-floorAt(from))*.113;
    const steps=space.current.plan.lift.fixedLanding?Math.abs(floorAt(to)-floorAt(from))/3.2:Math.abs(to-from);
    return steps*.145;
  }
  function nearestStop(from,to,y){
    let number=Math.min(from,to);
    for(let i=number+1;i<=Math.max(from,to);i++){
      if(space.current.building.floors[i].liftStop===false)continue;
      if(Math.abs(floorAt(i)-y)<Math.abs(floorAt(number)-y))number=i;
    }
    return number;
  }
  // 呼梯不接管玩家。只有轿厢停妥、门完全打开且全身已入内，才允许选层。
  function aperture(k){
    space.current.plan.aperture=k;
    space.elevatorRig.setDoor(k,true);
  }
  function stopKey(){
    const {building,plan}=space.current;
    return plan.lift?.wing?building.id+':south':building.id;
  }
  function remember(level){
    liftStops.set(stopKey(),level);
  }
  function parkLift(){
    const {plan,built}=space.current,g=plan.lift;
    if(g?.frame&&space.elevatorRig?.wing!==g.wing)buildElevator(space.current.building,plan);
    if(!space.elevatorRig || !g){
      if(space.elevatorRig)space.elevatorRig.group.visible=false;
      space.lift=null;
      return;
    }
    const level=liftStops.get(stopKey())??plan.streetLevel??0;
    space.lift={level,phase:'closed',time:0};
    if(g.fixedLanding){
      // 从楼梯到达时，轿厢仍在原停靠层。厅门关闭，直至实际呼梯运行结束。
      plan.liftAway=level!==space.current.level;
    }
    space.elevatorRig.showLanding(built.group);
    space.elevatorRig.group.visible=!plan.liftAway;
    space.elevatorRig.setLevel(level);
    space.elevatorRig.setCarY(g.fixedLanding?floorAt(level):currentFloorY());
    aperture(0);
  }
  function inCar(){
    return !!space.lift && !space.climb && space.lift.level===space.current.level &&
      LANDING3.aboard(space.current.plan.lift,rat.x/TILE,rat.y/TILE,rat.ang,HERO3.active.body);
  }
  function canChoose(){
    if(space.current?.plan.lift?.fixedLanding&&(rat.jumpY>.025||rat.jumpVy>.05))return false;
    return !space.ride && space.lift?.phase==='open' && space.current.plan.aperture===1 && inCar();
  }
  function byLift(){
    return !!space.lift && !space.climb && !space.ride && LANDING3.atDoor(space.current.plan.lift,rat.x/TILE,rat.y/TILE);
  }
  function requestLift(){
    if(!space.lift || space.ride || space.climb || !BuildingDamage.landing(space.current.plan,'elevator'))return false;
    if(space.lift.phase==='closed'){
      space.lift.time=0;
      space.lift.wait=.35+Math.min(2.65,travelTime(space.lift.level,space.current.level));
      space.lift.phase=space.lift.level===space.current.level?'opening':'calling';
    }else if(space.lift.phase==='closing')space.lift.phase='opening';
    else if(space.lift.phase==='open')space.lift.time=0;
    return true;
  }
  // 白帆之门只有裙楼和连桥能换翼。两个厅门与停靠层各自保留，换翼不移动角色。
  function selectWing(){
    const {plan,built}=space.current;
    if(!plan.skyLifts?.[1]||space.climb||space.ride)return;
    const side=rat.y/TILE-plan.site.z;
    if(Math.abs(side)<.5||plan.lift.wing===(side>0?1:0))return;
    const previous=built.group.getObjectByName(plan.lift.shell);
    if(previous)previous.visible=true;
    LANDING3.selectLift(plan,side>0?1:0);
    parkLift();
    const active=built.group.getObjectByName(plan.lift.shell);
    if(active)active.visible=!!plan.liftAway;
  }
  function tickLift(dt){
    if(space.current.plan.skyLifts)selectWing();
    if(space.lift.phase==='closed')return;
    const g=space.current.plan.lift;
    space.lift.time+=dt;
    if(space.lift.phase==='calling'){
      const t=Math.min(1,space.lift.time/space.lift.wait);
      const from=space.lift.level,to=space.current.level;
      let n;
      if(g.fixedLanding){
        const y=floorAt(from)+(floorAt(to)-floorAt(from))*easeInOut(t);
        space.elevatorRig.setCarY(y);
        n=nearestStop(from,to,y);
      }else n=Math.round(from+(to-from)*easeInOut(t));
      if(space.elevatorRig.level!==n)space.elevatorRig.setLevel(n);
      if(t<1)return;
      if(g.fixedLanding){
        space.current.plan.liftAway=false;
        const hall=space.current.built.group.getObjectByName(g.shell||'ci3:lift-shell');
        if(hall)hall.visible=false;
        space.elevatorRig.group.visible=true;
      }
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
    const beam=(p,r)=>{
      const {x,z}=LANDING3.local(g,p.x/TILE,p.y/TILE);
      // 宽轿厢两侧超出门口光束。靠边站立也应保持选层与出厢通道。
      if(x>=g.left&&x<=g.right&&(z-g.rear)*g.face>=0&&(z-g.front)*g.face<=0)return true;
      return Math.abs(x-g.x)<g.gap+r && (z-g.front)*g.face<r+.096 && (z-g.back)*g.face>0;
    };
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
    const {x,z}=LANDING3.local(g,rat.x/TILE,rat.y/TILE);
    return Math.abs(x-g.x)<g.gap+.06 && (z-g.back)*g.face>0 && (z-g.front)*g.face<.65 &&
      !doorTarget()?.doorFocus;
  }
  function liftTarget(){
    if(!space.lift || space.ride || space.climb || !BuildingDamage.landing(space.current.plan,'elevator'))return null;
    const inside=canChoose();
    if(!inside && (!byLift() || !['closed','closing'].includes(space.lift.phase) || doorTarget()?.doorFocus))return null;
    const g=space.current.plan.lift;
    const label=inside?'选择楼层':space.lift.level===space.current.level?'打开电梯门':'呼叫电梯';
    const target=LANDING3.world(g,g.x,g.front+.34*g.face),pin=LANDING3.world(g,g.x,inside?g.z:g.front);
    return {kind:'elevator',label,ref:{building:space.current.building,plan:space.current.plan},
      x:inside?rat.x:target.x*TILE,y:inside?rat.y:target.z*TILE,r:52,
      anchor:{x:pin.x,z:pin.z,base:currentFloorY(),r:g.gap,h:1.33}};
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
  return {remember,reset,clearElevator,buildElevator,easeInOut,travelTime,nearestStop,aperture,parkLift,inCar,canChoose,byLift,
    requestLift,callLift,tickLift,liftState,atLiftGate,liftTarget};
}
