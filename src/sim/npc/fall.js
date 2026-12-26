// 连续受击延长已有的眩晕。固定时长的演出与滑行动画仍由各自的动作负责。
function stunNPC(n,duration){
  n.stun=Math.max(n.stun||0,duration);
}
// 倒地后由滑行速度接管位移，不能把上一次倒地的速度带到下一次。
function beginHumanSlip(n,duration,vx=0,vy=0){
  n.state='slip';
  n.slipT=duration;
  n.t=n.vx=n.vy=n.getUp=0;
  n.slipVx=vx;
  n.slipVy=vy;
}
function slideImpulse(n,dt,drag){
  const damping=Math.pow(drag,dt);
  n.slipVx*=damping;
  n.slipVy*=damping;
  n.x+=n.slipVx*dt;
  n.y+=n.slipVy*dt;
}

// 以髋为中心，沿通道纵轴给头、肩、手和脚留出空间。按实际体型取样，单位为米。
const FallBody=(()=>{
  function size(n){
    const s=n.look.scale;
    // 失衡时的肘、手在躯干前方。握手机和杯子的手也要计入躺平前的净空。
    const arms=.32*s;
    return {length:.69*s,arms,reach:arms,radius:.37*s,tilt:0};
  }
  function clear(space,body,x,z,c=body.axisX??1,s=body.axisZ??0,reach=body.reach){
    for(let i=-3;i<=3;i++){
      const d=reach*i/3;
      if(space.blocked(x+c*d,z+s*d,body.radius,.55))return false;
    }
    return true;
  }
  // 位置和动作由同一段模拟时间控制。远近模型切换后仍从同一姿势接续。
  function tilt(elapsed,remaining){
    return CityMath.smooth01(Math.min((elapsed-.08)/.37,remaining/.4));
  }
  function pose(body,time,left){
    body.tilt=tilt(time,left);
    body.reach=body.arms+(body.length-body.arms)*Math.sin(body.tilt*Math.PI*.5);
  }
  return {size,clear,pose};
})();
