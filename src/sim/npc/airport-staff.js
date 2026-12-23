// 跟随街区或楼层更新，岗位、拦截候选人与可见性使用同一组在场人员。
function airportStaff(config,world,actions){
  function post(x,z,id,indoor){
    // 留出完整身宽，避开行李车、座椅和灯杆。
    for(let r=0;r<=3;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
      const a=Math.floor(x)+i,b=Math.floor(z)+j,px=(a+.5)*TILE,py=(b+.5)*TILE;
      if(isBlockedTile(a,b) || contactWorld.aiBlocked(a,b,0) || onRoad(px,py) ||
          contactWorld.blocked(px,py,13,0,1.7) ||
          G.npcs.some(n=>Math.hypot(n.x-px,n.y-py)<TILE))continue;
      const n=spawnNPC('guard',a,b,{seed:npcHash32('T1:'+id)});
      config.uniform(n,indoor);
      n.duty={x:px,y:py};n.cityHome={x:a,y:b};n.carries=false;
      G.npcs.push(n);
      return n;
    }
  }
  function outside(group,side){
    config.posts.forEach(([x,z],id)=>{
      if(Math.floor(x/side)!==group.i || Math.floor(z/side)!==group.j)return;
      const n=post(x,z,id,false);
      if(n)group.npcs.push(n);
    });
  }
  function inside(plan){
    actions.luggage(plan);
    config.inside(plan,post);
  }
  const ready=n=>NpcRoster.mobile(n)&&!n.jetLift&&!(n.stun>0);
  let anyIntercept=false;
  function assign(){
    // A quiet walk through departures does not cause an interception.
    // Apron patrols and responses to actual incidents remain in place.
    const visible=world.active() && (!G.inBuilding||G.inBuilding.level!==1||(G.pursuit.region?.heat||0)>0) &&
      !G.inHole && !G.inPipe && !rat.stairway && !rat.jetLift &&
      rat.hidden<=0 && !world.held();
    if(!visible && !anyIntercept)return;
    anyIntercept=false;
    const candidates=[];
    for(const n of G.npcs){
      if(!n.airportStaff)continue;
      const prior=n.intercept;
      n.intercept=false;
      if(!visible || !ready(n))continue;
      const d=Math.hypot(n.x-rat.x,n.y-rat.y)/TILE;
      const reach=G.inBuilding?15:26;
      if(d>reach+(prior?3:0) || Math.hypot(n.duty.x-rat.x,n.duty.y-rat.y)>36*TILE)continue;
      const clear=lineOfSight(n.x,n.y,rat.x,rat.y);
      if(!clear)continue;
      const inFov=prior || d<4.5 || ((rat.x-n.x)*Math.cos(n.ang||0)+(rat.y-n.y)*Math.sin(n.ang||0))>=d*TILE*-.35;
      if(!inFov)continue;
      candidates.push({n,prior,d:d-(prior?3:0)});
    }
    candidates.sort((a,b)=>a.d-b.d);
    for(const {n,prior} of candidates.slice(0,G.pursuit.level>=3?2:1)){
      n.intercept=true;
      anyIntercept=true;
      if(prior)continue;
      n.pathT=0;n.reaction=.62;
      n.bubble={txt:'发现老鼠！',life:1.35,max:1.35};
      if((G.pursuit.staffAlert||0)<G.t){
        actions.alert(n);
        G.pursuit.staffAlert=G.t+6;
      }
    }
  }
  function step(n,dt){
    const px=n.x,py=n.y;
    world.move(n,n.vx*dt,n.vy*dt,11);
    world.finishStep(n,px,py);
    const travel=Math.hypot(n.x-px,n.y-py);
    n.walkSpeed=dt>0?travel/dt:0;
    humanStride(n,travel/TILE,dt);
    if(travel>.01)n.ang=Math.atan2(n.y-py,n.x-px);
    return travel;
  }
  function move(n,dt,background){
    const chase=n.intercept && !background,goal=chase?rat:n.duty;
    if(n.meeting)actions.endMeeting(n);
    if(n.state==='chase' && !chase){n.path=[];n.pathT=0;}
    n.state=chase?'chase':'walk';
    const d=Math.hypot(goal.x-n.x,goal.y-n.y);
    const held=world.held();
    n.reaction=Math.max(0,(n.reaction||0)-dt);
    if(!held&&!background&&actions.avoidFire(n,dt))return step(n,dt);
    // 非追捕状态下附近有明火或屎时先判滑再主动避开，不在危险或污迹旁站桩。
    if(!held && !background && !chase){
      actions.slip(n,dt);
      if(n.state==='slip')return;
      if(actions.avoidPoop(n,dt))return step(n,dt);
      if(world.unsafeGoal(n,n.duty.x,n.duty.y,12)||npcPoopAt(n,n.duty.x,n.duty.y,106)){
        n.vx=n.vy=n.walkSpeed=0;
        humanStride(n,0,dt);
        return;
      }
    }
    if(held || !chase && d<10 || chase && n.reaction>0){
      n.vx=n.vy=n.walkSpeed=0;
      if(chase)n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
      humanStride(n,0,dt);
      if(!held && !background)actions.slip(n,dt);
      return;
    }
    const px=n.x,py=n.y;
    n.pathT-=dt;
    // 视线可越过低矮柜台/行李车/护栏，若连续受阻则必须切换寻路绕行，绝不死顶低障碍。
    const directClear=(n._staffStuck||0)<.25 && lineOfSight(n.x,n.y,goal.x,goal.y) &&
      world.clearPath(n,goal);
    if(directClear){
      n.path=[goal];
    }else if(n.pathT<=0 || !n.path.length || n.path[0]===goal){
      n.path=chase?world.chaseRoute(n):findPath(px,py,goal.x,goal.y,0,false,world.avoidCells(n,0))||[];
      n.pathT=chase?.33:1.2;
      if(n.path.length)n._staffStuck=0;
    }
    actions.follow(n,dt,chase?198:68);
    const travel=step(n,dt);
    n._staffStuck=travel<18*dt?(n._staffStuck||0)+dt:0;
    if(background)return;
    actions.traffic(n);
    actions.slip(n,dt);
    if(chase && ready(n) && rat.dashT<=0 && rat.inv<=0 && !rat.rideCar && (rat.jumpY||0)<=.48 &&
       Math.hypot(rat.x-n.x,rat.y-n.y)<world.catchRange(n,26) &&
       lineOfSight(n.x,n.y,rat.x,rat.y))actions.catchStaff(n);
  }
  return {outside,inside,assign,move};
}
