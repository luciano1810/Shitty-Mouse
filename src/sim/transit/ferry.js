// 120 秒往返时钟。延迟收板只影响实际航行时间，不改变两岸的固定坐标。
function ferryService(site,deck){
  const {ports}=site,stop=24,leg=60,period=leg*2,passage=leg-stop;
  const lip=p=>[p.x,p.z+deck.lip],length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  // Stay outside the airport seawall, including both extremities of the
  // hull. Round the turns and measure the resulting curve in metres.
  // Keep the first 25 m straight so the stern clears the full width of
  // the landing before the hull begins to swing out into the harbour.
  const way=[lip(ports[0]),...[[904,lip(ports[0])[1]-site.moveZ],[896,548],[903,577],[937,674],
    [990,793],[1018,818],[1070,818],[1108,801],[1340,465],[1351,414]].map(([x,z])=>site.quay(x,z)),
    // Stand off the rocky eastern headland, then berth sideways at the jetty.
    [ports[1].x+27,366],[ports[1].x+64,233],[ports[1].x+58,165],
    [ports[1].x+33,ports[1].z+deck.lip],lip(ports[1])];
  const route=[way[0]],chain=[0];
  for(let i=1;i<way.length-1;i++){
    const a=way[i-1],b=way[i],c=way[i+1];
    const r=Math.min(length(a,b)*.44,length(b,c)*.44,42);
    const p=mix(b,a,r/length(a,b)),q=mix(b,c,r/length(b,c));
    for(let j=0;j<=12;j++){
      const t=j/12;route.push(mix(mix(p,b,t),mix(b,q,t),t));
    }
  }
  route.push(way.at(-1));
  for(let i=1;i<route.length;i++)chain.push(chain[i-1]+length(route[i],route[i-1]));
  const total=chain.at(-1);
  function at(s){
    if(s<=0)return route[0];
    if(s>=total)return route.at(-1);
    let lo=0,hi=chain.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(s<chain[m])hi=m;else lo=m;}
    return mix(route[lo],route[hi],(s-chain[lo])/(chain[hi]-chain[lo]));
  }
  function sample(time){
    const t=time%period,from=t<leg?0:1,elapsed=t%leg;
    const f=ease((elapsed-stop)/passage),s=(from?1-f:f)*total;
    const [x,z]=at(s),a=at(s-4.4),b=at(s+4.4);
    return {x,z,y:.025*Math.sin(time*1.5),yaw:Math.atan2(a[1]-b[1],b[0]-a[0]),
      berth:elapsed<stop?from:-1,from,elapsed,f};
  }
  // The two landings face the same side of the double-ended vessel.
  // u runs down the deck, +v leads up the gangway to the jetty. Only the
  // boat follows a timetable. The passenger walks in this moving frame.
  const lead=.92,closing=stop-1.55;
  const canCross=b=>b.berth>=0&&b.elapsed>=lead&&b.elapsed<closing;
  const open=b=>b.berth<0?0:ease(b.elapsed/lead)*ease((stop-.1-b.elapsed)/(stop-.1-closing));
  let heldTime=0;
  const clock=t=>t-heldTime;
  const place=i=>[ports[i].x,ports[i].z-1.7];
  function advance(prev,dt,onRamp){
    if(dt>0&&prev.berth>=0&&onRamp&&prev.elapsed+dt>=closing)
      heldTime+=Math.max(0,prev.elapsed+dt-closing);
  }
  return {place,route,period,passage,stop,sample,clock,canCross,open,advance,reset(){heldTime=0;}};
}
