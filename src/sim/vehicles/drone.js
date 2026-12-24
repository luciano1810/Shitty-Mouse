// 飞行器沿全段可通过的直线飞行，保留到岗位的返航通道。
function patrolDrone({flyable,distance,openLine,move,steer}){
  function clear(x,y){
    return flyable(x/TILE,y/TILE);
  }
  function advance(u,dx,dy){
    if(clear(u.x+dx,u.y+dy)){
      u.x+=dx;u.y+=dy;
    }
  }
  function detour(u,goal){
    // 无人机直线回巢被遮挡时，沿两侧绕飞一个可达点，避免在半空永久悬停卡死。
    const baseA=Math.atan2(goal.y-u.y,goal.x-u.x);
    for(const off of [.65,-.65,1.25,-1.25,1.9,-1.9]){
      const cand={x:u.x+Math.cos(baseA+off)*3*TILE,y:u.y+Math.sin(baseA+off)*3*TILE};
      if(clear(cand.x,cand.y)&&openLine(u,cand))return [cand];
    }
    return [];
  }
  function chase(u,q,dt,def){
    // 每次只规划约一米，保留直线返航路径。移动时仍逐帧检查临时障碍物。
    u.pathT-=dt;
    if(u.pathT<=0){
      u.pathT=.2;
      const k=Math.min(1,def.speed*u.pathT/(distance(u,q)||1));
      const end={x:u.x+(q.x-u.x)*k,y:u.y+(q.y-u.y)*k};
      u.leg=openLine(u,end) && openLine({...u.home,altitude:u.altitude},end)?end:null;
    }
    if(u.leg)move(u,u.leg,def.speed,dt);
    else {u.stuck+=dt;u.vx=u.vy=u.walkSpeed=0;}
  }
  function returnHome(u,dt){
    u.state='idle';
    if(distance(u,u.home)>7){
      steer(u,u.home,105,dt);
    }else{
      PursuitRules.stand(u);
      // 无人机留在原岗位上空观察。
      u.ang+=(.22+.14*Math.sin(u.seed))*Math.sin(G.t*.64+u.seed)*dt;
    }
  }
  return {advance,detour,chase,returnHome};
}
