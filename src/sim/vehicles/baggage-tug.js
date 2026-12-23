// Wheel locations are resolved by arc length, so the carts track one
// another around bends without extending or collapsing their drawbars.
function baggageTug({world,servicePath},vehicles,docks,place){
  const route=servicePath.map(([u,v])=>world(u,v));
  const lengths=[0],end=route.length-1;
  for(let i=1;i<=end;i++){
    const p=route[i-1],q=route[i];
    lengths.push(lengths[i-1]+Math.hypot(p[0]-q[0],p[1]-q[1]));
  }
  const total=lengths[end];
  function at(s){
    s=(s%total+total)%total;
    let i=1;
    while(i<end&&lengths[i]<s)i++;
    const a=route[i-1],b=route[i],f=(s-lengths[i-1])/(lengths[i]-lengths[i-1]);
    return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
  }
  // All stops are measured on the straight service lane behind T1. Align
  // the first trailer (not the tractor nose) with the baggage carousel.
  const stops=docks.map(d=>lengths[12]+d.u-servicePath[12][0]+vehicles[1].d);
  const state={vehicles,loaded:true,dock:-1,progress:0};
  const dwell=5.4;
  let station,speed,next,timer;
  const reset=()=>{
    station=38;speed=timer=0;
    next=stops.findIndex(s=>s>station);
    if(next<0)next=0;
    state.dock=-1;state.loaded=next===1;state.progress=0;
  };
  reset();
  function advance(dt){
    const [ax,az]=at(station+2.243),[bx,bz]=at(station+3.715);
    let blocked=vehicles.some(v=>v.o.broken);
    if(!blocked&&!G.inBuilding&&!G.floor&&!rat.deck){
      const x=rat.x/TILE,z=rat.y/TILE;
      blocked=Math.hypot(x-ax,z-az)<1.72||Math.hypot(x-bx,z-bz)<1.31;
    }
    if(timer>0){
      timer=Math.max(0,timer-dt);
      state.progress=1-timer/dwell;
      if(!timer || docks[next].owner.broken || vehicles[1].o.broken){
        if(state.progress>.52)state.loaded=next===0;
        timer=0;state.dock=-1;next=(next+1)%stops.length;
      }
    }else{
      const remaining=(stops[next]-station+total)%total;
      const goal=blocked?0:Math.min(2.623,Math.sqrt(2*1.51*remaining));
      speed+=clamp(goal-speed,-dt*3.703,dt*1.257);
      if(remaining<=speed*dt+.0001){
        station=stops[next];speed=0;
        if(!docks[next].owner.broken && state.loaded===(next===1)){
          timer=dwell;state.dock=next;state.progress=0;
        }else next=(next+1)%stops.length;
      }else station=(station+dt*speed)%total;
    }
    for(const v of vehicles){
      const {o,d}=v;
      // Once a coupling is lost the following trailers stay where they were.
      if(o.broken)break;
      const s=station-d,[x,z]=at(s),front=at(s+1),back=at(s-1);
      const yaw=Math.atan2(back[0]-front[0],back[1]-front[1]);
      o.x=x;o.z=z;
      place(v,x,z,yaw);
    }
  }
  return {advance,reset,state};
}
