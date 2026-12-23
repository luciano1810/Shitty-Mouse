// 行动前先看脚下和目标，避险时再根据角色的警戒距离选择撤离方向。
// 地面危险由当前空间查询，职业逻辑只决定任务目标与后续动作。
function npcSafety(unit,query){
  const {floorAt,spaceAt,clear,warningSources}=query;
  function safePoint(x,y,base,space){
    return clear(x/unit,y/unit,base,space);
  }
  function canStand(n){
    if(!query.hazards())return true;
    return safePoint(n.x,n.y,n.deckY??floorAt(n.x,n.y,n.floor),spaceAt(n));
  }
  function canApproach(n,x,y,base,space=spaceAt(n)){
    if(!query.hazards())return true;
    return canStand(n)&&safePoint(x,y,base??floorAt(x,y,n.floor),space);
  }
  function canWorkOn(n,vehicle){
    return canStand(n)&&query.supported(vehicle,clear);
  }
  function canBoard(n,x,y,base,space){
    return NpcRoster.canBoard(n)&&canApproach(n,x,y,base,space);
  }
  function warning(n,x,y,pad=0,owner=false){
    let closest=null,minD=Infinity,rx=0,ry=0;
    warningSources(n,x,y,owner,(hx,hy,r,kind)=>{
      const dx=x-hx,dy=y-hy,d=Math.hypot(dx,dy);
      if(d>=r+pad)return;
      const w=1/Math.max(18,d);
      if(d>1){rx+=dx/d*w;ry+=dy/d*w;}
      else{rx-=Math.cos(n.ang)*w;ry-=Math.sin(n.ang)*w;}
      if(d<minD){minD=d;closest={x:hx,y:hy,r:r+pad,kind};}
    });
    return closest&&{closest,minD,rx,ry};
  }
  return {safePoint,canStand,canApproach,canWorkOn,canBoard,warning};
}
