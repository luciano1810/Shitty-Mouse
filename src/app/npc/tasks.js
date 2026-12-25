// 所有行人共用同一帧的寻路、出行和找屋檐次数。
const walkBudget={};
function resetWalkBudget(){
  walkBudget.paths=2;
  walkBudget.destinations=4;
  walkBudget.shelters=3;
}
resetWalkBudget();
function npcFindPath(n, gx, gy, floor, retryDelay = 0.6){
  if (walkBudget.paths > 0){
    walkBudget.paths--;
    n.pathT = retryDelay;
    return NpcSafety.route(n,gx,gy,floor);
  }
  n.pathT = 0.14;
  return n.path || [];
}
// 捡回食物和靠近玩家时持续跟踪目标。近处受阻要比远途行动更频繁地重选路点。
function npcApproach(n,target,dt,floor,speed,response){
  let p=target;
  if(npcClearPath(n,target))n.path=[];
  else{
    n.pathT-=dt;
    if(n.pathT<=0)n.path=npcFindPath(n,target.x,target.y,floor);
    while(n.path.length&&dist(n.x,n.y,n.path[0].x,n.path[0].y)<14)n.path.shift();
    p=n.path[0];
    if(!p)return false;
  }
  const dx=p.x-n.x,dy=p.y-n.y,d=Math.hypot(dx,dy)||1;
  npcSteer(n,dx/d,dy/d,speed,1-Math.exp(-response*dt));
  return true;
}
// 清扫和躲雨使用固定目的地。目标失效由对应任务决定如何退场。
function npcFollowTo(n,target,dt,speed){
  if(!n.path.length&&n.pathT<=0){
    n.path=npcFindPath(n,target.x,target.y,n.floor||0,.9);
    if(!n.path.length)return false;
  }
  npcFollowPath(n,dt,speed);
  return true;
}
// 同帧只允许一个专属任务接管移动。反应中的角色仍交给原有的通用行为。
function npcAssignment(n,dt,background){
  if(!NpcRoster.mobile(n)){
    if(n._wsTask)TideWorldSystems.releaseTask(n);
    return false;
  }
  if(n.ebikeCleaner || n.returnBike && n.state==='walk' && !(n.fear>.25) && !n.alarm){
    return DeliveryCrew.move(n,dt,background);
  }
  if(n.eventNpc && EventNPCs.move(n,dt,background))return true;
  return TideWorldSystems.moveNpc(n,dt,background);
}
