// 增援的步行追兵在同一条移动路径上追踪或避险，使用碰撞后的实际步幅。
function createPursuitWalk({npcClearPath,route,forbidden,finishStep}){
  const {stand:stop}=PursuitRules;
  function chase(u, def, dt, clear, d){
    if(clear)u.state = 'chase';
    // 远程追兵保持距离，给近身角色留位置。
    if (clear && d < def.range * .67){ stop(u); return; }
    u.pathT -= dt;
    let x = rat.x, y = rat.y;
    if(!clear){
      if(!u.path.length){stop(u);u.activity='survey';u.activityPhase=(G.t%2)*.5;return;}
      x=u.path[0].x;y=u.path[0].y;
    }else if (u.stuck > .16 || !npcClearPath(u,rat)){
      if (u.pathT<=0 || !u.path.length){
        u.pathT = .36;
        u.path = route(u);
      }
      while (u.path.length && dist(u.x,u.y,u.path[0].x,u.path[0].y)<12) u.path.shift();
      if (u.path.length){ x = u.path[0].x; y = u.path[0].y; }
    } else {
      u.path.length = 0;
      u.pathT = 0;
    }
    let dx=x-u.x, dy=y-u.y;
    const norm = Math.max(1,Math.hypot(dx,dy));
    dx/=norm; dy/=norm;
    for (const v of G.pursuit.units){
      if (u===v || v.altitude) continue;
      const gap = dist(v.x,v.y,u.x,u.y);
      const minSep = v.role==='tank' ? 115 : 36;
      if (gap>=minSep || !gap) continue;
      const push = (minSep-gap)/(gap*(v.role==='tank'?14:23));
      dx += (u.x-v.x)*push; dy += (u.y-v.y)*push;
    }
    // 接近同伴会逐渐放慢或错开，拐角实测位移带动步幅，撞到墙时不会原地跑。
    const factor=clear?1:(u.state==='search'?.72:.48);
    const k=factor*def.speed/Math.max(1,Math.hypot(dx,dy)),response=1-Math.exp(-dt*13);
    u.vx+=(dx*k-u.vx)*response;u.vy+=(dy*k-u.vy)*response;
    step(u,dt,def,dx,dy,response);
  }
  function evade(u,dt,def){
    step(u,dt,def,u.vx,u.vy,1);
  }
  function step(u,dt,def,dx,dy,response){
    const px=u.x, py=u.y;
    u.x += u.vx*dt; u.y += u.vy*dt;
    resolveTile(u,12,px,py);
    if(!G.inBuilding && !G.floor && forbidden(u.x/TILE,u.y/TILE)){
      u.x=px; u.y=py;
    }
    finishStep(u,px,py);
    const distance=dist(px,py,u.x,u.y);
    u.stuck=distance<def.speed*dt*.2?u.stuck+dt:0;
    u.walkSpeed=distance/dt;
    humanStride(u,distance/TILE,dt);
    const angle=Math.atan2(dy,dx)-u.ang;
    u.ang+=Math.atan2(Math.sin(angle),Math.cos(angle))*response;
    u.bob=u.stepPhase||0;
  }
  return {chase,evade};
}
