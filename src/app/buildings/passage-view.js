function passageViewpoint(space,passage,landing){
  const {floorAt,floorLabel}=passage;
  const {byLift}=landing;
  // 航站楼另有到达层楼梯。在入口选定梯段，转弯时保持原路径。
  function flightAt(plan,x,z){
    if(space.climb)return space.climb.s;
    const a=plan.arrivalFlight;
    if(plan.skyline)return a&&z>plan.site.z?a:plan.flight;
    if(plan.museum)return x<MuseumPlan.cx?a:plan.flight;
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
    if(space.climb?.gallery)return (space.climb.gallery.name||'中庭步梯')+' · '+floorLabel(space.climb.to);
    const s=flightAt(plan,x,z);
    if(space.climb){
      if(s.landings){
        const up=space.climb.to>level,index=space.climb.index;
        const done=up?index+1:s.landings-index;
        const turn=LANDING3.closedFront(s,x,index)&&z>=s.toe+HERO3.active.body.waist||
          z<=s.turn-HERO3.active.body.waist;
        return floorLabel(space.climb.to)+' · 第 '+done+' / '+s.landings+' 段 · '+
          (turn?'横穿平台折返':up?'上行':'下行');
      }
      if(LANDING3.local(s,x,z).z<=s.turn-HERO3.active.body.waist)
        return s.axis?'半层平台 · 从另一侧折返':'半层平台 · 横穿平台，沿另一侧折返';
      return (space.climb.to>level?'上楼':'下楼')+' · '+floorLabel(level)+' → '+floorLabel(space.climb.to);
    }
    if(plan.hospital&&s?.arrivals&&Math.abs(z-s.front)<1&&Math.abs(x-s.x)<s.half+.15)
      return level===8?'屋面梯 · 左侧上停机坪':'屋面梯 · 右侧下九楼';
    if(s?.arrivals && !s.axis && !s.frame && z>s.front-.04 && z<s.front+.94 && Math.abs(x-s.x)<s.half+.15)
      return level?'到达旅客 · 右侧下楼到行李提取厅':'到达单向出口 · 出发请走公共大厅';
    const g=plan.lift;
    if(g && (byLift() || LANDING3.inCab(g,x,z))){
      if(space.lift?.phase==='calling')return '已呼梯 · 电梯在 '+floorLabel(space.elevatorRig.level);
      if(space.lift?.phase==='opening')return '电梯开门中';
    }
    return '';
  }
  function stairHeading(p,yaw,prev){
    if(!space.climb||space.climb.gallery)return yaw;
    const {s}=space.climb,q=LANDING3.local(s,p.x,p.z);
    return LANDING3.worldYaw(s,LANDING3.heading(s,q.x,q.z,LANDING3.localYaw(s,yaw),LANDING3.localYaw(s,prev),HERO3.active.body));
  }
  function fitStairTurn(p,yaw){
    if(!space.climb)return;
    if(space.climb.s?.axis||space.climb.s?.mirror||space.climb.s?.frame){
      const {s,index}=space.climb,q=LANDING3.local(s,p.x,p.z);
      LANDING3.fitTurn(s,q,LANDING3.localYaw(s,yaw),HERO3.active.body,index);
      Object.assign(p,LANDING3.world(s,q.x,q.z));
      return;
    }
    if(!space.climb.gallery)LANDING3.fitTurn(space.climb.s,p,yaw,HERO3.active.body,
      (space.current.plan.hospital||space.current.plan.tvTower||space.current.plan.policeStation)?space.climb.index:undefined);
    if((space.current.plan.hospital||space.current.plan.tvTower||space.current.plan.policeStation))return; // fitFlight 按四爪的实际接触点校准高度。
    const upper=space.climb.to>space.climb.from?space.climb.plan:space.current.plan;
    if(!space.climb.gallery && upper.stairs?.downRise==null)return;
    // 前爪越过踏步边沿时按梯级高度过渡。
    const n=space.climb.gallery?space.climb.gallery.steps:2*space.climb.s.count*(space.climb.s.landings||1);
    const rise=space.climb.gallery?space.climb.rise:Math.abs(floorAt(space.climb.to)-floorAt(space.climb.from));
    const step=(space.climb.to>space.climb.from?space.climb.k:1-space.climb.k)*n;
    const t=step-Math.floor(step),ramp=clamp(t/.55,0,1);
    p.y+=(ramp*ramp*(3-2*ramp)-t)*rise/n;
  }
  function stairSlope(x,z,yaw=0){
    if(space.climb?.gallery){
      const g=space.climb.gallery,s=g.along(x,z);
      return space.climb.rise/g.run*clamp(Math.min(s,g.run-s)/.22,0,1)*Math.cos(yaw-g.yaw);
    }
    if(!space.climb)return 0;
    const {s}=space.climb;
    if(s.axis||s.mirror||s.frame){({x,z}=LANDING3.local(s,x,z));yaw=LANDING3.localYaw(s,yaw);}
    const fading=clamp(Math.min(z-s.turn,(s.toe??s.front)-z)/.121,0,1);
    return Math.sign(x-s.x)*fading*s.rise*.5/s.run*Math.cos(yaw);
  }
  function stairTail(p,r){
    if(!space.climb)return;
    if(space.climb.gallery){
      const g=space.climb.gallery,{steps,rail}=g;
      const s=g.along(p.x,p.z),t=clamp(s/g.run,0,1);
      p.y=Math.max(p.y,space.climb.base+Math.ceil(t*steps-.00001)*space.climb.rise/steps+r+.008);
      if(t>0&&t<1)[p.x,p.z]=g.point(s,clamp(g.cross(p.x,p.z),-rail+.05+r,rail-.05-r));
      return;
    }
    const {s,from,to}=space.climb;
    const bodyPos=LANDING3.local(s,rat.x/TILE,rat.y/TILE);
    if(s.axis||s.mirror||s.frame)Object.assign(p,LANDING3.local(s,p.x,p.z));
    p.x=clamp(p.x,s.x-s.lane+r,s.x+s.lane-r);
    p.z=Math.max(p.z,s.back+s.side+r);
    const closed=LANDING3.closedFront(s,bodyPos.x,space.climb.index);
    if(closed)p.z=Math.min(p.z,s.front-s.side-r);
    if(((space.current.plan.hospital||space.current.plan.tvTower||space.current.plan.policeStation)||s.axis||s.frame)&&Math.abs(p.x-s.x)<s.center+r){
      if(bodyPos.z<=s.turn-r)p.z=Math.min(p.z,s.turn-r);
      if(closed&&bodyPos.z>=s.toe+r)p.z=Math.max(p.z,s.toe+r);
    }
    if(p.z>s.turn-r && bodyPos.z>s.turn-r && (!closed||bodyPos.z<s.toe+r)){
      p.x=bodyPos.x<s.x?Math.min(p.x,s.x-s.center-r):Math.max(p.x,s.x+s.center+r);
    }
    if((space.current.plan.hospital||space.current.plan.tvTower||space.current.plan.policeStation)||s.axis||s.frame){
      // 下楼最后一级，身子已到平台，尾尖可能还在上一级。逐节取同一连续梯段的实际踏面。
      const n=s.landings||1;
      const body=LANDING3.height(s,bodyPos.x,bodyPos.z,space.climb.index)*n;
      const tread=LANDING3.tread(s,p.x,p.z)/s.rise;
      const k=clamp((tread+Math.round(body-tread))/n,0,1);
      p.y=Math.max(p.y,floorAt(Math.min(from,to)+k)+r+.006);
      if(s.axis||s.mirror||s.frame)Object.assign(p,LANDING3.world(s,p.x,p.z));
      return;
    }
    const tick=2*s.count*(s.landings||1);
    const k=s.landings&&rat.y/TILE>=s.toe?
      LANDING3.height(s,bodyPos.x,bodyPos.z,space.climb.index):
      Math.ceil(LANDING3.height(s,p.x,p.z,space.climb.index)*tick-.00001)/tick;
    p.y=Math.max(p.y,floorAt(Math.min(from,to)+k)+r+.018);
  }
  const onStairs=()=>!!space.climb;
  const stairPlan=()=>space.climb?.plan;
  return {flightAt,passageHint,stairHeading,fitStairTurn,stairSlope,stairTail,onStairs,stairPlan};
}
