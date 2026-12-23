// Constant-acceleration interpolation between surveyed control points.
// The complete circuit returns offshore, outside the reclaimed strip, so
// neither end of a flight needs a disappearing model or a teleport.
function flightSchedule(runway,cabinHeight){
  const {axis,L,north,south,turn,offset,apron,eastLoop,westLoop,toApron,atApron,offApron,toThreshold}=runway;
  const PI=Math.PI,quarter=PI*.5,smooth=CityMath.smooth01;
  const samples=[];
  const taxiSpeed=6.2,rotation=221,flare=47,far=760,returnAt=-360;
  const rise=(v,blend,slope)=>slope*Math.max(0,v>blend?v-blend/2:v>0?v*v/(2*blend):0);
  function add(s,t,speed,phase,height=0,pitch=0,roll=0){
    const [x,z]=axis(s,t),prev=samples.at(-1);
    const length=prev?Math.hypot(x-prev.x,z-prev.z,height-prev.height):0;
    if(prev&&length<.0001)return;
    const time=prev?prev.time+2*length/(speed+prev.speed):0;
    samples.push({x,z,s,t,speed,time,height,pitch,roll,phase});
  }
  function curve(pts,phase='滑行'){
    for(const [s,t] of pts)add(s,t,taxiSpeed,phase);
  }
  function series(from,to,spacing,fn){
    const n=Math.max(1,Math.ceil(Math.abs(from-to)/spacing));
    for(let i=0;i<=n;i++)fn(from+(to-from)*i/n,i/n);
  }
  function approach(s){
    const height=rise(flare-s,74,.173);
    const pitch=.073*smooth((s+61)/84)*smooth((97-s)/50)-.046*smooth((-s-32)/114);
    const speed=taxiSpeed+(48-taxiSpeed)*Math.sqrt(clamp((L-43-s)/275,0,1))+10*smooth(-s/285);
    add(s,0,speed,s<flare?'进近':'落地减速',height,pitch);
  }
  series(returnAt,flare,3.3,approach);
  const touchdown=samples.at(-1);
  series(flare,L-22,3.3,approach);
  curve(eastLoop);
  const vacated=samples.at(-1).time;
  series(L-22,south+turn,6.61,(s,q)=>add(s,offset,taxiSpeed+5*Math.sin(PI*q),'平行滑行道'));
  curve(toApron);
  series(offset+turn,apron-turn,4.6,t=>add(south,t,taxiSpeed,'南联络滑行道'));
  curve(atApron);
  series(south-turn,north+turn,4.8,(s,q)=>add(s,apron,taxiSpeed+2.3*Math.sin(PI*q),'通过机坪'));
  curve(offApron);
  // Keep the nose 1.1 m behind the illuminated stop bar at the bend.
  // Decelerate from the straight's tangent, wait, and power out again.
  const stopT=offset+turn+15.8;
  add(north,stopT,0,'等候放行');
  const queued=samples.length-1;
  add(north,offset+turn,taxiSpeed,'北联络滑行道');
  curve(toThreshold);
  add(22,offset,taxiSpeed,'滑行');
  const lineUp=samples.at(-1).time;
  curve(westLoop);
  series(22,far,3.44,s=>{
    const u=s-rotation;
    const height=rise(u,99,.226);
    const speed=Math.sqrt(taxiSpeed**2+10.73*Math.min(s-22,373))+9*smooth(u/345);
    const pitch=.183*smooth((u+27)/82)-.117*smooth((u-262)/230);
    add(s,0,speed,u<=0?'滑跑':'爬升',height,pitch);
  });
  const high=rise(far-rotation,99,.226);
  const low=rise(flare-returnAt,74,.173);
  const radius=235;
  series(quarter,-quarter,.064,(a,q)=>{
    add(far+Math.cos(a)*radius,radius*(Math.sin(a)-1),72,'外海转弯',high+7*smooth(q),
      .066-.044*smooth(q),.365*Math.sin(q*PI));
  });
  series(far,returnAt,22,(s,q)=>add(s,-2*radius,72,'外海巡航',high+7-(high-87)*smooth(q),.022-.064*smooth(q)));
  series(-quarter,-3*quarter,.064,(a,q)=>{
    add(returnAt+Math.cos(a)*radius,radius*(Math.sin(a)-1),72-14*smooth(q),'进近转弯',
      94-(94-low)*smooth(q),-.042-.004*smooth(q),.344*Math.sin(q*PI));
  });
  // The other service is half a circuit ahead. Holding for h seconds
  // shifts runway entry by only h/2 relative to its predecessor.
  const wait=Math.max(6,2*(vacated+2.2-lineUp)+samples.at(-1).time);
  samples.splice(queued+1,0,{...samples[queued],phase:'获准滑行'});
  for(let i=queued+1;i<samples.length;i++)samples[i].time+=wait;
  const end=samples.length-1,duration=samples[end].time;
  for(let i=0;i<=end;i++){
    const prev=samples[i===0?end-1:i-1],next=samples[i===end?1:i+1],o=samples[i];
    o.yaw=Math.atan2(prev.x-next.x,prev.z-next.z);
  }
  function place(seconds){
    let lo=0,hi=end;
    seconds=(seconds%duration+duration)%duration;
    while(hi>lo+1){
      const mid=(lo+hi)>>1;
      if(samples[mid].time<seconds)lo=mid;else hi=mid;
    }
    const a=samples[lo],b=samples[hi],f=(seconds-a.time)/(b.time-a.time);
    const u=a.speed+b.speed>0?f*(2*a.speed+f*(b.speed-a.speed))/(a.speed+b.speed):0;
    const lerp=key=>a[key]+(b[key]-a[key])*u;
    const dyaw=b.yaw-a.yaw;
    return {x:lerp('x'),z:lerp('z'),s:lerp('s'),t:lerp('t'),
      yaw:a.yaw+Math.atan2(Math.sin(dyaw),Math.cos(dyaw))*u,phase:a.phase,
      sinceTouch:seconds-touchdown.time,holding:lo===queued,
      speed:a.speed+(b.speed-a.speed)*f,height:lerp('height'),roll:lerp('roll'),pitch:lerp('pitch')};
  }
  const apronTime=samples.find(o=>o.phase==='通过机坪'&&o.s<south-turn-8).time;
  const exitTime=samples.find(a=>a.phase==='落地减速'&&a.s>=L-22-.05).time;
  const release=samples[queued+1].time;
  const rejoin=samples.find(a=>a.phase==='爬升'&&a.s>=490);
  return {duration,place,apronTime,exitTime,release,rejoin,wait,clearance:lineUp+wait-duration*.5-vacated,
    touchS:touchdown.s-2.029*Math.cos(touchdown.pitch)+(cabinHeight-.449)*Math.sin(touchdown.pitch)};
}
