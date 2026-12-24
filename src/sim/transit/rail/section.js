// 站台、轨面与列车共用米制断面。运行里程和受损状态由运营系统维护。
const RailSection=(()=>{
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const recesses=[-12,17];
  const serviceU=u=>recesses.find(g=>Math.abs(g-u)<.72);
  // 轨头、轮对、检修梯和角色脚底共用同一纵向基准。
  const profile=Object.freeze({railTop:.13,railWidth:.117,railHeight:.042,
    sleeperTop:.0245,halfGauge:.6,platform:.655,trackEdge:2.43,platformEdge:2.71,platformEnd:18.57,steps:5,
    spacing:7.24,bogie:2.16,axle:.432});
  function footing(offset,flare=0){
    const d=Math.abs(Math.abs(Math.abs(offset)-flare-1.36)-profile.halfGauge);
    const t=clamp((.23-d)/.116,0,1);
    return profile.sleeperTop+.002+(profile.railTop-profile.sleeperTop)*t*t*(3-2*t);
  }
  const stepTop=i=>profile.sleeperTop+(profile.platform-profile.sleeperTop)*i/profile.steps;
  function stairY(w){
    const u=clamp((w-2.51)*profile.steps/1.36+.44,0,profile.steps);
    const i=Math.floor(u),t=clamp((u-i)/.44,0,1);
    return stepTop(i)+.002+(stepTop(Math.min(i+1,profile.steps))-stepTop(i))*t;
  }
  // 转向架的横向位置和实际渲染使用同一条渡线，不能只看时刻表中的行车方向。
  // Fan the two tracks out over a smooth approach. Rails, bogies, overhead
  // wire and the car bodies use the same centreline through the island.
  const bayStops=new WeakMap();
  function spread(line,d){
    if(!bayStops.has(line))bayStops.set(line,line.stations.find(s=>s.hubId==='central')||null);
    const st=bayStops.get(line);
    if(!st)return 0;
    const k=clamp((55-Math.abs(d-st.s))/34,0,1);
    return 3.6*k*k*(3-2*k);
  }
  function pathOffset(t,d){
    if(!t.leg.turn)return t.dir*(1.36+spread(t.line,d));
    const k=clamp(((d-t.leg.st.s)*t.dir-17)/22,0,1);
    return 1.36*t.dir*(2*k*k*(3-2*k)-1);
  }
  // 岛式站台的候车、乘降和跌落横坐标从同侧轨道向站台中心增长。
  const station={islandSpan:6.32,islandEdge:3.37,islandSeats:[-3.7,4.4],platformY:profile.platform,start:6,end:15.7,stairV:6.08,stringer:1.27,beamWidth:.18};
  const carFloor=.587,carOrigin=profile.platform-carFloor,wheelRadius=.188;
  const carriage={length:6.90,width:2.08,belly:.31,roof:2.8,carFloor,carOrigin,wheelRadius,axleY:profile.railTop-carOrigin+wheelRadius,
    seatU:2.14,seatV:.754,poleU:1.035,poleV:.54};
  return {profile,station,carriage,recesses,serviceU,footing,stepTop,stairY,spread,pathOffset};
})();
