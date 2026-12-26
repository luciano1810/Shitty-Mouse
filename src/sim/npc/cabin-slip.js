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
  // 靠墙或扶杆失足时，先在扶杆内侧收拢身体；中央立杆挡路时向外搜寻最近净空。损坏的座椅不再占据过道。
  function fit(space,body,x,z,end=3.29,side=.94){
    let clear=0,blocked=z;
    for(let i=0;i<7;i++){
      const mid=(clear+blocked)*.5;
      if(FallBody.clear(space,body,x,mid))clear=mid;
      else blocked=mid;
    }
    if(FallBody.clear(space,body,x,clear))return {x,z:clear};
    for(let r=.08;r<=.92;r+=.08){
      for(let a=0;a<12;a++){
        const ang=a*Math.PI/6;
        const tx=clamp(x+Math.cos(ang)*r,-end,end);
        const tz=clamp(z+Math.sin(ang)*r,-side,side);
        if(FallBody.clear(space,body,tx,tz))return {x:tx,z:tz};
      }
    }
    return {x,z:clear};
  }
  // 乘客与猫都在随车坐标系滑动，按各自的朝向、体型和阻尼检测同一组构件。
  function slide(space,f,localX,localZ,dt,drag){
    const {body}=f;
    const end=3.29-body.radius-body.reach*Math.abs(body.axisX??1);
    const side=.94-body.radius-body.reach*Math.abs(body.axisZ??0);
    let x=clamp(localX,-end,end),z=clamp(localZ,-side,side);
    if(!FallBody.clear(space,body,x,z)){
      const spot=fit(space,body,x,z,end,side);
      x=spot.x;z=spot.z;
    }
    // 步长小于扶杆连同人体半径的接触带，避免在低帧率下跳过窄障碍。
    const count=Math.max(1,Math.ceil(Math.hypot(f.du,f.dv)*dt/.09)),h=dt/count;
    const damp=Math.exp(-drag*h);
    for(let i=0;i<count&&(f.du||f.dv);i++){
      f.du*=damp;f.dv*=damp;
      const tx=x+f.du*h,tz=z+f.dv*h;
      if(Math.abs(tx)<=end&&FallBody.clear(space,body,tx,z))x=tx;
      else f.du=0;
      if(Math.abs(tz)<=side&&FallBody.clear(space,body,x,tz))z=tz;
      else f.dv=0;
    }
    return {x,z};
  }
  function advance(p,dt){
    const n=p.actor,f=n.railFall,space=RailCabin.space(f.car),body=f.body;
    f.time+=dt;
    n[f.timer]=Math.max(0,n[f.timer]-dt);
    FallBody.pose(body,f.time,n[f.timer]);
    const spot=slide(space,f,p.localX,p.localZ,dt,-Math.log(.03));
    p.localX=spot.x;p.localZ=spot.z;
    if(!n[f.timer]){
      f.phase='return';f.body=null;
      n.state='flee';n.t=0;n.fear=.9;
    }
  }
  // 先回通道，再纵向走到原座位或车门旁，最后横移；沿途绕开立杆与完好座椅。
  function rejoin(p,x,z,dt){
    const step=dt*2.04,sideStep=dt*1.08,dx=x-p.localX;
    const space=RailCabin.space(p.car);
    const open=(u,v)=>Math.abs(u)<=3.1&&Math.abs(v)<=.78&&!space.blocked(u,v,.22);
    const pick=(tx,tz)=>{
      if(open(tx,tz))return {x:tx,z:tz};
      for(const off of [sideStep,-sideStep,sideStep*2,-sideStep*2]){
        const altZ=clamp(tz+off,-.76,.76);
        if(open(tx,altZ))return {x:tx,z:altZ};
      }
      if(open(p.localX,tz))return {x:p.localX,z:tz};
      if(open(tx,p.localZ))return {x:tx,z:p.localZ};
      return {x:p.localX,z:p.localZ};
    };
    if(Math.abs(dx)>step){
      if(Math.abs(p.localZ)>sideStep)return pick(p.localX,p.localZ-Math.sign(p.localZ)*sideStep);
      return pick(p.localX+Math.sign(dx)*step,0);
    }
    if(Math.abs(z-p.localZ)>sideStep)return pick(x,p.localZ+Math.sign(z-p.localZ)*sideStep);
    p.actor.railFall=null;
    return {x,z};
  }
  return {begin,advance,rejoin,slide};
})();
