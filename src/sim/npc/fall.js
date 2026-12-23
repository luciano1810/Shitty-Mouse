// 以髋为中心，沿通道纵轴给头、肩、手和脚留出空间。按实际体型取样，单位为米。
const FallBody=(()=>{
  function size(n){
    const s=n.look.scale;
    // 失衡时的肘、手在躯干前方。握手机和杯子的手也要计入躺平前的净空。
    const arms=.32*s;
    return {length:.69*s,arms,reach:arms,radius:.37*s,tilt:0};
  }
  function clear(space,body,x,z,c=1,s=0,reach=body.reach){
    for(let i=-3;i<=3;i++){
      const d=reach*i/3;
      if(space.blocked(x+c*d,z+s*d,body.radius,.55))return false;
    }
    return true;
  }
  // 位置和动作由同一段模拟时间控制。远近模型切换后仍从同一姿势接续。
  function tilt(elapsed,remaining){
    const t=clamp(Math.min((elapsed-.08)/.37,remaining/.4),0,1);
    return t*t*(3-2*t);
  }
  function pose(body,time,left){
    body.tilt=tilt(time,left);
    body.reach=body.arms+(body.length-body.arms)*Math.sin(body.tilt*Math.PI*.5);
  }
  return {size,clear,pose};
})();
