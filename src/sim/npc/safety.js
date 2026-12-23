// 行动前先看脚下和目标，避险时再根据角色的警戒距离选择撤离方向。
// 地面危险由当前空间查询，职业逻辑只决定任务目标与后续动作。
function npcSafety(unit,query){
  const {floorAt,spaceAt,clear,warningSources}=query;
  function safePoint(x,y,base,space){
    return clear(x/unit,y/unit,base,space);
  }
  // 班次的路线坐标以米计，在屏幕外也持续推进。其他角色直接使用当前脚下的像素坐标。
  function canStand(n,origin){
    if(!query.hazards())return true;
    const space=spaceAt(n);
    if(origin)return clear(origin.x,origin.z,origin.y,space);
    return safePoint(n.x,n.y,n.deckY??floorAt(n.x,n.y,n.floor),space);
  }
  function canApproach(n,x,y,base,space=spaceAt(n),origin){
    if(!query.hazards())return true;
    return canStand(n,origin)&&safePoint(x,y,base??floorAt(x,y,n.floor),space);
  }
  function canWorkOn(n,vehicle){
    return canStand(n)&&query.supported(vehicle,clear);
  }
  function canBoard(n,x,y,base,space,origin){
    return NpcRoster.mobile(n)&&canApproach(n,x,y,base,space,origin);
  }
  // 碰撞滑移可能把角色推离路线。只撤销主动迈入危险区的一步，避险和受力位移仍能离开。
  function enteringDanger(n,fromX,fromY){
    if(!query.hazards()||canStand(n))return false;
    return safePoint(fromX,fromY,floorAt(fromX,fromY,n.floor),spaceAt(n));
  }
  function finishStep(n,fromX,fromY){
    if(!NpcRoster.mobile(n)||!enteringDanger(n,fromX,fromY))return;
    n.x=fromX;n.y=fromY;n.vx=n.vy=0;
    n.path=[];n.pathT=0;
  }
  function warning(n,x,y,pad=0,role='person'){
    let closest=null,minD=Infinity,rx=0,ry=0;
    warningSources(n,x,y,role,(hx,hy,r,kind)=>{
      const dx=x-hx,dy=y-hy,d=Math.hypot(dx,dy);
      if(d>=r+pad)return;
      const w=1/Math.max(role==='cat'?16:18,d);
      if(d>1){rx+=dx/d*w;ry+=dy/d*w;}
      else{rx-=Math.cos(n.ang)*w;ry-=Math.sin(n.ang)*w;}
      if(d<minD){minD=d;closest={x:hx,y:hy,r:r+pad,kind};}
    });
    return closest&&{closest,minD,rx,ry};
  }
  return {safePoint,canStand,canApproach,canWorkOn,canBoard,warning,enteringDanger,finishStep};
}
