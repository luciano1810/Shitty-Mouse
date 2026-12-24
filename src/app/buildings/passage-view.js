function passageViewpoint(space,passage,landing){
  const {floorAt,floorLabel}=passage;
  const {byLift,canChoose}=landing;
  // 航站楼另有到达层楼梯。在入口选定梯段，转弯时保持原路径。
  function flightAt(plan,x,z){
    if(space.climb)return space.climb.s;
    const a=plan.arrivalFlight;
    return a&&Math.abs(x-a.x)<a.half+1.5&&z>a.back-1&&z<a.front+2?a:plan.flight;
  }
  function passageHint(){
    if(!space.current)return OLDSTAIRS3.hint();
    const {plan,level}=space.current,x=rat.x/TILE,z=rat.y/TILE;
    if(space.ride){
      const dest=floorLabel(space.ride.to);
      if(space.ride.phase==='open')return dest+' 到达 · 正在开门';
      if(space.ride.phase==='close')return '正在关门 · 前往 '+dest;
      return (space.ride.to>space.ride.from?'↑ ':'↓ ')+floorLabel(space.elevatorRig.level)+'  ·  前往 '+dest;
    }
    if(space.climb?.gallery)return '中庭步梯 · '+floorLabel(space.climb.to);
    const s=flightAt(plan,x,z);
    if(space.climb){
      if(z<=s.turn-HERO3.active.body.waist)
        return '半层平台 · 横穿平台，沿另一侧折返';
      return (space.climb.to>level?'上楼':'下楼')+' · '+floorLabel(level)+' → '+floorLabel(space.climb.to);
    }
    if(s && z>s.front-.04 && z<s.front+.94 && Math.abs(x-s.x)<s.half+.15){
      if(s.arrivals)return level?'到达旅客 · 右侧下楼到行李提取厅':'到达单向出口 · 出发请走公共大厅';
      const up=level<plan.storeys-1;
      return '楼梯 · '+(up?'左侧上楼':'')+(up && level?'，':'')+(level?'右侧下楼':'');
    }
    const g=plan.lift;
    if(g && (byLift() || Math.abs(x-g.x)<g.inner && z>g.rear && z<g.front)){
      if(space.lift?.phase==='calling')return '已呼梯 · 电梯在 '+floorLabel(space.elevatorRig.level);
      if(space.lift?.phase==='opening')return '电梯开门中';
      if(space.lift?.phase==='open' && !canChoose())return '走进轿厢后按 E 选层';
    }
    return '';
  }
  // u 从敞开的楼梯口指向半层平台，v 横跨两跑。入口外也留出镜头过渡距离。
  function passageView(x,z){
    if(!space.current)return null;
    const s=flightAt(space.current.plan,x,z);
    if(s && !space.ride && (!s.arrivals||space.current.level||space.climb)){
      const u=s.front-z,v=x-s.x;
      if(space.climb)return {s,u,v};
      if(u<=0 && u>-1.2 && Math.abs(v)<s.lane+.15 &&
          (v<0?space.current.level<space.current.plan.storeys-1:space.current.level>0))return {s,u,v,gap:-u};
    }
    const g=space.current.plan.lift;
    if(!g || x<g.left || x>g.right || z<g.rear || z>g.front+.84)return null;
    const out=Math.max(0,z-g.front),opening=space.current.plan.aperture;
    const edge=clamp((g.inner-Math.abs(x-g.x))/.14,0,1);
    const approach=out>0?opening*edge*(1-out/.84):1;
    if(approach<=0)return null;
    return {left:g.left,right:g.right,rear:g.rear,front:g.door,above:g.half<.6?1.24:1.68,
      opening:g.gap*opening,blend:approach*approach*(3-2*approach)};
  }
  function stairHeading(p,yaw,prev){
    return space.climb&&!space.climb.gallery?LANDING3.heading(space.climb.s,p.x,p.z,yaw,prev,HERO3.active.body):yaw;
  }
  function fitStairTurn(p,yaw){
    if(!space.climb)return;
    if(!space.climb.gallery)LANDING3.fitTurn(space.climb.s,p,yaw,HERO3.active.body);
    if(!space.current.plan.newBay)return;
    // 前爪越过踏步边沿时按梯级高度过渡。
    const n=space.climb.gallery?newBayGallery.steps:2*space.climb.s.count;
    const rise=space.climb.gallery?space.climb.rise:Math.abs(floorAt(space.climb.to)-floorAt(space.climb.from));
    const step=(space.climb.to>space.climb.from?space.climb.k:1-space.climb.k)*n;
    const t=step-Math.floor(step),ramp=clamp(t/.55,0,1);
    p.y+=(ramp*ramp*(3-2*ramp)-t)*rise/n;
  }
  function stairSlope(x,z){
    if(space.climb?.gallery){
      const {toe,top}=newBayGallery;
      return space.climb.rise/(top-toe)*clamp(Math.min(z-toe,top-z)/.22,0,1);
    }
    if(!space.climb)return 0;
    const {s}=space.climb;
    const fading=clamp(Math.min(z-s.turn,s.front-z)/.121,0,1);
    return Math.sign(x-s.x)*fading*Math.abs(floorAt(space.climb.to)-floorAt(space.climb.from))*.5/s.run;
  }
  function stairTail(p,r){
    if(!space.climb)return;
    if(space.climb.gallery){
      const {toe,top,steps,rail}=newBayGallery;
      const t=clamp((p.z-toe)/(top-toe),0,1);
      p.y=Math.max(p.y,space.climb.base+Math.ceil(t*steps-.00001)*space.climb.rise/steps+r+.008);
      if(t>0&&t<1)p.x=clamp(p.x,space.climb.axis-rail+.05+r,space.climb.axis+rail-.05-r);
      return;
    }
    const {s,from,to}=space.climb;
    p.x=clamp(p.x,s.x-s.lane+r,s.x+s.lane-r);
    p.z=Math.max(p.z,s.back+s.side+r);
    if(p.z>s.turn-r && rat.y/TILE>s.turn-r){
      p.x=rat.x/TILE<s.x?Math.min(p.x,s.x-s.center-r):Math.max(p.x,s.x+s.center+r);
    }
    const tick=2*s.count;
    const k=Math.ceil(LANDING3.height(s,p.x,p.z)*tick-.00001)/tick;
    p.y=Math.max(p.y,floorAt(Math.min(from,to)+k)+r+.018);
  }
  const onStairs=()=>!!space.climb;
  const stairPlan=()=>space.climb?.plan;
  return {flightAt,passageHint,passageView,stairHeading,fitStairTurn,stairSlope,stairTail,onStairs,stairPlan};
}
