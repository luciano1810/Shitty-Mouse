// 打滑后滑进路边空位。步进过程中车身、车轮和救援仍使用原路网车辆。
function taxiParking({bay,free,overlap,blocked,arrive,crash,visible}){
  const duration=.92;
  // 预选车位和实际入库按同一条曲线、同一车身朝向检查。
  function pose(car,q,u){
    const k=1-(1-u)**2;
    return {x:(q.x+q.dx*k)/TILE,y:car.y,z:(q.y+q.dy*k)/TILE,yaw:car.yaw+.28*Math.sin(Math.PI*u)};
  }
  function clear(car,c,from,to){
    if(blocked(car,c,from,to))return false;
    const x=to.x*TILE,y=to.z*TILE;
    const hits=(o,r)=>overlap(o.x-x,o.y-y,c.w,c.h,to.yaw,r);
    if(rat.ride?.car!==car&&hits(rat,14))return false;
    for(const list of [G.npcs,G.cats,G.owners,G.pursuit.units]){
      for(const n of list){
        if(n.dead||n.floor||n.rail||n.altitude||Math.abs((n.deckY||0)-car.y)>1.25)continue;
        if(hits(n,list===G.cats?12:16))return false;
      }
    }
    const ux=Math.sin(to.yaw),uy=Math.cos(to.yaw);
    for(const j of [-.4,0,.4])for(const side of [-1,1]){
      const px=x+j*ux*c.w-uy*c.h*.4*side,py=y+j*uy*c.w+ux*c.h*.4*side;
      if(!free(car,px,py))return false;
    }
    return true;
  }
  function enter(car,c){
    if(car.mode!=='drive'||car._inNode||car.highway||Math.abs(car.y)>.35||c.park)return false;
    const ux=Math.sin(car.yaw),uy=Math.cos(car.yaw);
    const side=c.h*1.35,along=Math.min(.68*c.w,c.speed*.49);
    const q={x:c.x,y:c.y,dx:ux*along-uy*side,dy:uy*along+ux*side,t:0};
    for(const end of [-.4,0,.4]){
      if(!bay(q.x+q.dx+ux*c.w*end,q.y+q.dy+uy*c.w*end))return false;
    }
    let last=pose(car,q,0);
    for(let i=1;i<=6;i++){
      const next=pose(car,q,i/6);
      if(!clear(car,c,last,next))return false;
      last=next;
    }
    c.park=q;
    c.slipT=duration;
    c.impactSpeed=c.speed;
    return true;
  }
  function advance(car,c,dt){
    const q=c.park;
    if(q.arrived!=null){
      if(G.t-q.arrived>7&&dist(c.x,c.y,rat.x,rat.y)>14*TILE&&!visible(car,c)){
        car.active=false;car.effect=null;c.park=null;
      }
      return;
    }
    q.t=Math.min(q.t+dt,duration);
    const u=q.t/duration,to=pose(car,q,u);
    const from={x:car.x,y:car.y,z:car.z,yaw:car.yaw+(c.skid||0)};
    if(!clear(car,c,from,to)){
      crash(c,'offroad');
      car.speed=0;
      return;
    }
    c.x=to.x*TILE;c.y=to.z*TILE;c.speed=Math.hypot(q.dx,q.dy)*2*(1-u)/duration;
    car.x=to.x;car.z=to.z;car.speed=c.speed/TILE;
    c.slipT=duration-q.t;
    c.skid=to.yaw-car.yaw;
    if(u===1){
      c.skid=0;c.impactSpeed=0;c.brake=1;c.ratIncidentUntil=q.arrived=G.t;
      arrive(c);
    }
  }
  return {enter,advance};
}
