// 行动前先看脚下和目标，避险时再根据角色的警戒距离选择撤离方向。
// 地面危险由当前空间查询，职业逻辑只决定任务目标与后续动作。
function npcSafety(unit,query){
  const {heightAt,spaceAt,clear,warningSources}=query;
  function safePoint(x,y,base,space){
    return clear(x/unit,y/unit,base,space);
  }
  // 班次的路线坐标以米计，在屏幕外也持续推进。其他角色直接使用当前脚下的像素坐标。
  function standing(n,origin){
    const space=spaceAt(n);
    if(origin)return clear(origin.x,origin.z,origin.y,space);
    return safePoint(n.x,n.y,heightAt(n),space);
  }
  function canStand(n){
    return !query.hazards()||standing(n);
  }
  function canApproach(n,x,y,base,space=spaceAt(n),origin){
    return !query.hazards()||standing(n,origin)&&safePoint(x,y,base??heightAt(n,x,y),space);
  }
  function canWorkOn(n,vehicle){
    return canStand(n)&&query.supported(vehicle,clear);
  }
  function canBoard(n,x,y,base,space,origin){
    return NpcRoster.mobile(n)&&canApproach(n,x,y,base,space,origin);
  }
  // 碰撞滑移可能把角色推离路线。只撤销主动迈入危险区的一步，避险和受力位移仍能离开。
  function enteringDanger(n,fromX,fromY){
    if(canStand(n))return false;
    return safePoint(fromX,fromY,heightAt(n,fromX,fromY),spaceAt(n));
  }
  function finishStep(n,fromX,fromY){
    if(!NpcRoster.mobile(n)||!enteringDanger(n,fromX,fromY))return;
    n.x=fromX;n.y=fromY;n.vx=n.vy=0;
    n.path=[];n.pathT=0;
  }
  // 专属路线也使用同一套碰撞与落脚检查。受力和载具带动由各自的物理步骤处理。
  function move(n,dx,dy,r=11){
    const x=n.x,y=n.y;
    stepPedestrian(n,dx,dy,r);
    finishStep(n,x,y);
  }
  // 距离均使用现有行为的像素单位。前探距离与体型有关，选路和受阻时的处理一致。
  const profiles={
    person:{fire:155,peer:145,car:220,step:26},
    owner:{fire:135,peer:125,step:28,house:true},
    cat:{fire:105,step:20},
    visitor:{fire:155,step:26},
    sidewalk:{step:24}
  };
  const turns=[0,.42,-.42,.85,-.85,1.3,-1.3,1.75,-1.75,2.35,-2.35,Math.PI];
  function warning(n,x,y,pad=0,role='person'){
    const profile=profiles[role];
    if(!query.alerts(n,profile))return null;
    let closest=null,minD=Infinity,rx=0,ry=0,fires=null;
    warningSources(n,x,y,profile,(hx,hy,r,kind)=>{
      const dx=x-hx,dy=y-hy,d=Math.hypot(dx,dy);
      if(kind==='fire' && d<110+profile.step)(fires??=[]).push({x:hx,y:hy});
      if(d>=r+pad)return;
      const w=1/Math.max(role==='cat'?16:18,d);
      if(d>1){rx+=dx/d*w;ry+=dy/d*w;}
      else{rx-=Math.cos(n.ang)*w;ry-=Math.sin(n.ang)*w;}
      if(d<minD){minD=d;closest={x:hx,y:hy,r:r+pad,kind};}
    });
    return closest&&{closest,minD,rx,ry,fires};
  }
  function escape(n,role='person',x=n.x,y=n.y){
    const threat=warning(n,x,y,0,role);
    return threat&&direction(n,threat,role,x,y);
  }
  // 反方向、转向代价和阻挡查询共用。不同威胁只补充自己的角度范围或落点评分。
  function direction(n,threat,role='sidewalk',x=n.x,y=n.y){
    const {rx,ry,closest,fires,offsets=turns,scoreAt}=threat;
    const angle=Math.hypot(rx,ry)>.0001?Math.atan2(ry,rx):n.ang+Math.PI;
    const {step}=profiles[role];
    let best=-Infinity,dx=0,dy=0;
    for(const turn of offsets){
      const ux=Math.cos(angle+turn),uy=Math.sin(angle+turn);
      const tx=x+ux*step,ty=y+uy*step;
      let score=Math.hypot(tx-closest.x,ty-closest.y)-Math.abs(turn)*14;
      if(fires)for(const f of fires){
        score-=Math.max(0,110-Math.hypot(tx-f.x,ty-f.y))*1.5;
      }
      if(scoreAt)score=scoreAt(tx,ty,angle+turn,score);
      if(score<=best||!query.passable(n,tx,ty,role))continue;
      dx=ux;dy=uy;best=score;
    }
    return {closest,minD:threat.minD,dx,dy};
  }
  return {safePoint,canStand,canApproach,canWorkOn,canBoard,warning,escape,direction,enteringDanger,finishStep,move};
}
