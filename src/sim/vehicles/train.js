// 运营时间由公共交通传入。车辆拥有里程、速度、停靠位置与门位。
// open 只表示允许登乘。疏散时只提高 door，不接受新乘客。
const RailTrain=(()=>{
  const {dwell,accel}=RailService;
  const sideOf=t=>(t.stop?.island?-1:1)*(t.leg.turn?-t.dir:t.dir);
  function runningTime(t,dt,clock,f){
    if(t.approachingGap&&!t.disabled)return t.stop?0:dt*.78;
    if(f)return t.stop?0:dt*clamp(1-(clock-f.at)/1.18,0,1);
    const a=t.slide;
    if(!a)return dt;
    const u=clamp((clock-a.start)/a.duration,0,1);
    return dt*(1-(a.severe ? .31*u : .24*Math.sin(Math.PI*u)));
  }
  function advance(t,dt,time,fault,occupied,physical,lastClock){
    const run=runningTime(t,dt,lastClock,fault);
    t.clock+=run;
    const now=(t.clock+t.phase)%t.period;
    t.cycle=Math.floor((t.clock+t.phase)/t.period);
    let leg=t.legs[0];
    for(const l of t.legs)if(now>=l.start)leg=l;
    const elapsed=now-leg.start;
    const f=clamp((elapsed-dwell)/leg.seconds,0,1), a=Math.min(.42,accel/leg.seconds);
    const progress=(f<a?f*f/(2*a):f>1-a?1-a-(1-f)*(1-f)/(2*a):f-a/2)/(1-a);
    t.leg=leg;t.dir=leg.dir;
    t.s=leg.st.s+progress*leg.distance*t.dir;
    t.speed=leg.distance/leg.seconds*Math.min(1,f/a,(1-f)/a)/(1-a);
    t.stop=elapsed<dwell?leg.platform:null;
    t.next=physical(leg.dest);
    t.left=dwell-elapsed;
    t.eta=dwell+leg.seconds-elapsed;
    t.door=clamp(Math.min(elapsed-.32,dwell-.32-elapsed)/.55,0,1);
    if(fault || t.slide)t.door=0;
    t.open=t.door>.999;
    // 停运时不再接受上车。已在别的列车中的玩家等车停稳后能从原车门疏散。
    const evacuate=fault && occupied;
    if(evacuate)t.door=clamp((time-fault.at-1.18)/.56,0,1);
    return run;
  }
  return {advance,sideOf};
})();
