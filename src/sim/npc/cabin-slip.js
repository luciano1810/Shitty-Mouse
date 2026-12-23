// 地铁内滑倒与被撞倒沿用 NPC 的初速度、时长和事件。只在本车厢内积分，
// 列车的世界位移不参加滑行。乘降队列等乘客起身、走回原路线后再接手。
const CabinSlip=(()=>{
  function begin(p){
    const n=p.actor,slip=n.state==='slip',yaw=p.car.rotation.y;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const vx=(slip?n.slipVx:n.vx)/TILE,vz=(slip?n.slipVy:n.vy)/TILE;
    const du=c*vx-s*vz,dv=s*vx+c*vz;
    // 身体顺过道放平，避免仰倒时头伸入侧墙。横向打滑时头朝空间较宽的一侧。
    const face=Math.abs(du)>.2?Math.sign(du):p.localX<0?-1:1;
    n.railFall={car:p.car,body:FallBody.size(n),phase:'slide',time:0,du,dv,
      yaw:face*Math.PI/2,timer:slip?'slipT':'downT'};
    n.vx=n.vy=n.slipVx=n.slipVy=n.walkSpeed=0;
    n.seatMix=n.surge=n.brace=n.brakeLean=n.doorway=0;
    n.canChat=false;n.activity=null;
    p.sit=p.brace=p.surge=p.threshold=p.pace=0;
    p.from=null;
  }
  // 靠墙或扶杆失足时，先在扶杆内侧收拢身体。损坏的座椅不再占据过道。
  function fit(space,body,x,z){
    if(FallBody.clear(space,body,x,z))return z;
    let clear=0,blocked=z;
    for(let i=0;i<7;i++){
      const mid=(clear+blocked)*.5;
      if(FallBody.clear(space,body,x,mid))clear=mid;
      else blocked=mid;
    }
    return clear;
  }
  function advance(p,dt){
    const n=p.actor,f=n.railFall,space=RailCabin.space(f.car),body=f.body;
    const growing=body.tilt<1;
    f.time+=dt;
    n[f.timer]=Math.max(0,n[f.timer]-dt);
    FallBody.pose(body,f.time,n[f.timer]);
    const end=3.29-body.reach-body.radius,side=.94-body.radius;
    let x=clamp(p.localX,-end,end),z=clamp(p.localZ,-side,side);
    if(growing)z=fit(space,body,x,z);
    // 步长小于扶杆连同人体半径的接触带，避免在低帧率下跳过窄障碍。
    const count=Math.max(1,Math.ceil(Math.hypot(f.du,f.dv)*dt/.09)),h=dt/count;
    const damp=Math.pow(.03,h);
    for(let i=0;i<count&&(f.du||f.dv);i++){
      f.du*=damp;f.dv*=damp;
      const tx=x+f.du*h,tz=z+f.dv*h;
      if(Math.abs(tx)<=end&&FallBody.clear(space,body,tx,z))x=tx;
      else f.du=0;
      if(Math.abs(tz)<=side&&FallBody.clear(space,body,x,tz))z=tz;
      else f.dv=0;
    }
    p.localX=x;p.localZ=z;
    if(!n[f.timer]){
      f.phase='return';f.body=null;
      n.state='flee';n.t=0;n.fear=.9;
    }
  }
  // 先回通道，再纵向走到原座位或车门旁，最后横移。此时车可能已经过站。
  function rejoin(p,x,z,dt){
    const step=dt*2.04,sideStep=dt*1.08,dx=x-p.localX;
    if(Math.abs(dx)>step){
      if(Math.abs(p.localZ)>sideStep)return {x:p.localX,z:p.localZ-Math.sign(p.localZ)*sideStep};
      return {x:p.localX+Math.sign(dx)*step,z:0};
    }
    if(Math.abs(z-p.localZ)>sideStep)return {x,z:p.localZ+Math.sign(z-p.localZ)*sideStep};
    p.actor.railFall=null;
    return {x,z};
  }
  return {begin,advance,rejoin};
})();
