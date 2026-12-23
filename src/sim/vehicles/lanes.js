// 车身前轴为局部 +z。沿三次曲线偏移，起点与终点均平行于行车方向。
const LaneChange=(()=>{
  const offset=(side,u)=>side*u*u*(3-2*u);
  function step(r,advance){
    const next=Math.min(r.length,r.progress+advance),u=next/r.length;
    const side=offset(r.side,u)-offset(r.side,r.progress/r.length);
    const front=next-r.progress;
    const steer=Math.atan(6*r.side*u*(1-u)/r.length);
    return {side,front,next,steer};
  }
  return {offset,step};
})();
