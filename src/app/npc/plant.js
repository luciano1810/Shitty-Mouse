// 工作地点固定在街面，玩家进屋时也不用屋内的碰撞层推移厂区值班员。
function avoidOnShift(n,dt){
  const x=n.x,y=n.y;
  const street=!G.inBuilding&&!G.floor&&!BAYRAIL.active()&&!G.inPipe;
  if(street&&npcAvoidFire(n,dt)){
    n.returnPoint??={x,y};
    n.yaw=Math.atan2(n.vx,n.vy);
    stepPedestrian(n,n.vx*dt,n.vy*dt,10);
    NpcSafety.finishStep(n,x,y);
    return true;
  }
  const target=n.returnPoint;
  if(!target)return false;
  if(!street||!NpcSafety.canApproach(n,target.x,target.y,0))return true;
  const dx=target.x-x,dy=target.y-y,step=dt*165/Math.max(dt*165,Math.hypot(dx,dy));
  n.yaw=Math.atan2(dx,dy);
  stepPedestrian(n,dx*step,dy*step,10);
  NpcSafety.finishStep(n,x,y);
  if(Math.hypot(target.x-n.x,target.y-n.y)<.5)n.returnPoint=null;
  return true;
}
