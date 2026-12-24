// 打滑后滑进路边空位。步进过程中车身、车轮和救援仍使用原路网车辆。
function taxiParking({bay,free,overlap,blocked,arrive,crash,visible}){
  const duration=.92;
  function clear(car,c,q,x,y){
    const hits=(o,r)=>overlap(o.x-x,o.y-y,c.w,c.h,car.yaw,r);
    if(hits(rat,14)||G.cars.some(o=>hits(o,o.w*.45)))return false;
    for(const list of [G.npcs,G.cats,G.owners,G.pursuit.units]){
      for(const n of list){
        if(n.dead||n.floor||n.rail||n.altitude||n.deckY!=null)continue;
        if(hits(n,list===G.cats?12:16))return false;
      }
    }
    const {ux,uy}=q;
    if(blocked(car,c,x,y))return false;
    for(let j=-2;j<=2;j++)for(const side of [-1,1]){
      const px=x+j*ux*c.w*.2-uy*c.h*.25*side,py=y+j*uy*c.w*.2+ux*c.h*.25*side;
      if(!free(car,px,py,c.h*.26))return false;
    }
    return true;
  }
  function enter(car,c){
    if(car.mode!=='drive'||car._inNode||car.highway||Math.abs(car.y)>.35||c.park)return false;
    const ux=Math.sin(car.yaw),uy=Math.cos(car.yaw);
    const side=c.h*1.35,along=Math.min(.68*c.w,c.speed*.49);
    const q={ux,uy,x:c.x,y:c.y,dx:ux*along-uy*side,dy:uy*along+ux*side,t:0};
    for(const end of [-.4,0,.4]){
      if(!bay(q.x+q.dx+ux*c.w*end,q.y+q.dy+uy*c.w*end))return false;
    }
    for(let i=1;i<=6;i++){
      if(!clear(car,c,q,q.x+q.dx*i/6,q.y+q.dy*i/6))return false;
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
    const u=q.t/duration,k=1-(1-u)**2;
    const x=q.x+q.dx*k,y=q.y+q.dy*k;
    if(!clear(car,c,q,x,y)){
      crash(c,'offroad');
      car.speed=0;
      return;
    }
    c.x=x;c.y=y;c.speed=Math.hypot(q.dx,q.dy)*2*(1-u)/duration;
    car.x=x/TILE;car.z=y/TILE;car.speed=c.speed/TILE;
    c.slipT=duration-q.t;
    c.skid=.28*Math.sin(Math.PI*u);
    if(u===1){
      c.skid=0;c.impactSpeed=0;c.brake=1;c.ratIncidentUntil=q.arrived=G.t;
      arrive(c);
    }
  }
  return {enter,advance};
}
