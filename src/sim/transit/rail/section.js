// 站台、轨面与列车共用米制断面。运行里程和受损状态由运营系统维护。
const RailSection=(()=>{
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const recesses=[-12,17];
  // 检修梯占两块一米站台板。开口和身体留边分开，腾空时可以跨过侧沿。
  const serviceSteps=Object.freeze({half:1,toe:2.51,end:3.87});
  const serviceU=(u,inset=0)=>recesses.find(g=>Math.abs(g-u)<serviceSteps.half-inset);
  // 直轨采样的切线可能带有浮点误差，沿站台边缘平移不能触发跨轨或乘降。
  function lateralStep(p,dx,dz){
    const dv=dz*p.dx-dx*p.dz;
    return Math.abs(dv)<1e-9?0:dv;
  }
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
    const {toe,end}=serviceSteps;
    const u=clamp((w-toe)*profile.steps/(end-toe)+.44,0,profile.steps);
    const i=Math.floor(u),t=clamp((u-i)/.44,0,1);
    return Math.min(profile.platform,stepTop(i)+.002+(stepTop(Math.min(i+1,profile.steps))-stepTop(i))*t);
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
  // 付费区止于梯前平台。侧式站台各设一进一出，岛式中央梯在两股出站客流之间进站。
  // 侧面连桥如果开到梯口旁，闸机组内收，沿外侧保留通向公共站厅的走道。
  function fareGates(st,sideEnd=0){
    if(st.island)return [{side:0,u:st.hallLeft+1.9,posts:[-1.44,-.48,.48,1.44],
      width:.24,entry:0,exit:.96}];
    return [-1,1].map(side=>{
      const aisle=side===st.side&&sideEnd>station.start-2.9;
      const posts=(aisle?[4.16,5.26,6.40]:[4.31,5.41,6.75]).map(v=>v*side);
      return {side,u:station.start-1.9,posts,width:aisle?.24:.30,aisle,
        entry:(posts[1]+posts[2])/2,exit:(posts[0]+posts[1])/2};
    });
  }
  // 偏置的连桥在闸外转弯。导向线和旅客都从同一处绕过机身。
  function gateBypass(st,u=st.exitOffset){
    const row=st.gates?.find(g=>g.aisle);
    if(!row||u<=row.u-1.35)return null;
    return {turn:row.u-1.35,v:row.side*7.05,entry:row.entry};
  }
  const carFloor=.587,carOrigin=profile.platform-carFloor,wheelRadius=.188;
  const carriage={length:6.90,width:2.08,belly:.31,roof:2.8,carFloor,carOrigin,wheelRadius,axleY:profile.railTop-carOrigin+wheelRadius,
    seatU:2.14,seatV:.754,poleU:1.035,poleV:.54};
  return {profile,station,fareGates,gateBypass,carriage,recesses,serviceSteps,serviceU,lateralStep,footing,stepTop,stairY,spread,pathOffset};
})();
