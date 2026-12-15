// The catamaran, its boarding window and its walkable deck share one
// 120 s clock. Only the static route is shown on the public chart.
const TIDE_FERRY=(()=>{
  'use strict';
  const {ports}=TIDE_SITE,stop=24,leg=60,period=leg*2,passage=leg-stop;
  const {deck,steps,floor,lower,upper}=TIDE_VESSEL;
  const lip=p=>[p.x,p.z+deck.lip],length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  // Stay outside the airport seawall, including both extremities of the
  // hull. Round the turns and measure the resulting curve in metres.
  // Keep the first 25 m straight so the stern clears the full width of
  // the landing before the hull begins to swing out into the harbour.
  const way=[lip(ports[0]),...[[904,lip(ports[0])[1]-TIDE_SITE.moveZ],[896,548],[903,577],[937,674],
    [990,793],[1018,818],[1070,818],[1108,801],[1340,465],[1351,414]].map(([x,z])=>TIDE_SITE.quay(x,z)),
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
  let boat=sample(0),passenger=null,heldTime=0;
  const clock=t=>t-heldTime;
  const place=i=>[ports[i].x,ports[i].z-1.7];
  // Inspectable by the editor, never used as a player-facing clock.
  function status(){
    return {x:boat.x,z:boat.z,yaw:boat.yaw,berth:boat.berth,aboard:!!passenger,
      gangway:canCross(boat),wreck:TIDE_CAPSIZE.active()};
  }
  function interact(){
    if(passenger&&!passenger.upper&&boat.berth<0&&!TIDE_CAPSIZE.active())TIDE_CAPSIZE.use(boat,passenger);
  }
  function local(x,z){
    const dx=x-boat.x,dz=z-boat.z,c=Math.cos(boat.yaw),s=Math.sin(boat.yaw);
    return [dx*c-dz*s,dx*s+dz*c];
  }
  // Evaluate the moving tread in the ship frame. Its hinge and free end
  // are shared with the rendered gangway, including the vertical heave.
  function walkY(u,v){
    const y=boat.y+deck.y;
    const c=deck.climb;
    if(passenger&&(steps(passenger.u,passenger.v)||steps(u,v)&&
      (passenger.upper?passenger.u>c.end:passenger.u<c.start))){
      return boat.y+floor(clamp(u,c.start,c.end),c.v,0)+.002;
    }
    if(passenger?.upper)return boat.y+deck.roof;
    if(v>deck.hinge&&(passenger||Math.abs(u)<=deck.width*.5)&&fullyLowered()){
      const a=rampAngle(),d=(v-deck.hinge)/Math.cos(a);
      if(d>=deck.span)return deck.pier;
      return y-d*Math.sin(a)+.002/Math.cos(a);
    }
    return Math.max(y,boat.y+(deck.paving?.at(u,v)??deck.y));
  }
  const fullyLowered=()=>boat.berth>=0&&open(boat)>.999;
  function supportAt(x,z){
    if(!passenger&&(Math.abs(x-boat.x)>deck.width*.5||Math.abs(z-boat.z)>deck.release||!fullyLowered()))return null;
    const [u,v]=local(x,z);
    // During handoff, the nose or tail can still be on the plank while
    // the player pivot belongs to the pier. No deck heights under water.
    if(!passenger&&(v<deck.lip-.065||v>deck.hinge+deck.span||Math.abs(u)>deck.width*.5))return null;
    return walkY(u,v);
  }
  function ceiling(x,z,r){
    const [u,v]=local(x,z);
    return Math.max(walkY(u,v-r)+.003,walkY(u+r,v)+.003,boat.y+(deck.paving?.peak(u,v,r)??-Infinity));
  }
  function placeOnDeck(){
    const r=passenger,c=Math.cos(boat.yaw),s=Math.sin(boat.yaw);
    if(TIDE_CAPSIZE.active()){TIDE_CAPSIZE.feet(boat,r);return;}
    rat.x=(boat.x+c*r.u+s*r.v)*TILE;
    rat.y=(boat.z-s*r.u+c*r.v)*TILE;
    r.y=walkY(r.u,r.v);
    rat.inv=Math.max(rat.inv,.55);
  }
  let frame,back;
  function carry(prev){
    const delta=boat.yaw-prev.yaw,turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    const r=passenger,c=Math.cos(turn),s=Math.sin(turn);
    const y=r.y;
    placeOnDeck();
    // Apply the same rigid displacement to the normal camera pivot and
    // velocity. Only input causes footfalls, even around a fast bend.
    frame??=new THREE.Matrix4();back??=new THREE.Matrix4();
    frame.makeRotationY(turn).setPosition(boat.x,r.y-y,boat.z)
      .multiply(back.makeTranslation(-prev.x,0,-prev.z));
    C3.reframe(frame);C3.yaw+=turn;rat.ang-=turn;
    const vx=rat.vx;
    rat.vx=c*vx+s*rat.vy;rat.vy=c*rat.vy-s*vx;
  }
  function tick(dt){
    const prev=boat;
    // The gangway stays down for anyone standing on it. No scripted steps,
    // forced disembarkation or re-positioning, even at the scheduled departure.
    if(dt>0&&prev.berth>=0&&passenger?.v>deck.edge&&prev.elapsed+dt>=closing)
      heldTime+=Math.max(0,prev.elapsed+dt-closing);
    boat=TIDE_CAPSIZE.active()?TIDE_CAPSIZE.evolve():sample(clock(G.t));
    if(dt<=0)return !!passenger;
    TIDE_CAPSIZE.watch(boat,dt);
    if(passenger)carry(prev);
    if(TIDE_CAPSIZE.active())TIDE_CAPSIZE.step(boat,passenger);
    return !!passenger;
  }
  function blocked(a,u,v,pad){
    const c=deck.climb;
    // A point on the sloped passage can only enter from the correct landing.
    if(steps(u,v)){
      if(Math.abs(v-c.v)>c.half-pad-.044)return true;
      if(steps(a.u,a.v))return false;
      return a.upper?a.u<c.end:a.u>c.start;
    }
    if(steps(a.u,a.v)){
      if(u>=c.start&&u<=c.end)return true;
      return false;
    }
    if(!a.upper&&Math.abs(u-deck.cabin[1])<pad+.06&&Math.abs(v)<.84+pad&&Math.abs(v)+pad>.82*TIDE_CAPSIZE.open())return true;
    // Keep space for the camera between the guard and a stopped player
    // turning to face the passenger lounges.
    const guardReach=Math.max(.84,.47+HERO3.active.body.front);
    if(!a.upper&&!TIDE_CAPSIZE.away()&&Math.abs(v)<1.25&&u<deck.post+guardReach){
      // A returning crew member never traps the mouse inside the bridge.
      if(!TIDE_CAPSIZE.inside(a)&&a.u>=deck.cabin[1]&&(u<a.u||Math.abs(a.v)>=1.25))return true;
      if(!TIDE_CAPSIZE.inside(a)&&u<deck.cabin[1]+pad+.09&&u<=a.u)return true;
    }
    for(const [l,h,b,t] of a.upper?upper:lower){
      if(u>l-pad&&u<h+pad&&v>b-pad&&v<t+pad)return true;
    }
    return false;
  }
  function move(r,dt){
    if(dt<=0)return !!passenger;
    if(!passenger){
      if(!canCross(boat)||r.deck||G.inBuilding||G.floor||r.stairway||G.inHole||G.inPipe||G3.catchState()||BAYRAIL.active())return false;
      const p=ports[boat.berth],x=r.x/TILE,z=r.y/TILE;
      if(Math.abs(x-p.x)>deck.gate||z>p.z+.05||z+r.vy*dt/TILE<p.z+deck.lip-deck.release||r.vy<=0)return false;
      const [u,v]=local(x,z);
      passenger={u,v,y:deck.pier,upper:false};
      r.dashT=r.slipT=r.charge=0;r.charging=false;
    }
    const a=passenger,c=Math.cos(boat.yaw),s=Math.sin(boat.yaw);
    const rate=Math.min(1,(r.sprinting?7.1:4.6)*TILE/Math.max(1,Math.hypot(r.vx,r.vy)));
    const nSteps=Math.max(1,Math.ceil(7.1*dt/.052));
    const du=(c*r.vx-s*r.vy)*rate*dt/TILE/nSteps,dv=(s*r.vx+c*r.vy)*rate*dt/TILE/nSteps;
    const u0=a.u,v0=a.v,pad=Math.max(.16,HERO3.active.body.waist+.078);
    for(let n=0;n<nSteps;n++){
      const reach=a.upper?deck.skyEnd:a.v>deck.edge?deck.gate:deck.end;
      const u=clamp(a.u+du,-reach,reach);
      const wasSlope=steps(a.u,a.v);
      if(!blocked(a,u,a.v,pad)){
        a.u=u;
        if(wasSlope)a.upper=u>deck.climb.end;
        else if(steps(u,a.v))a.upper=false;
      }
      const cross=!a.upper&&Math.abs(a.u)<=deck.gate&&(canCross(boat)||a.v>deck.edge);
      const edge=a.upper?deck.skyEdge:deck.edge;
      const v=clamp(a.v+dv,-edge,cross?deck.release:edge);
      if(!blocked(a,a.u,v,pad))a.v=v;
    }
    r.vx=((a.u-u0)*c+(a.v-v0)*s)*TILE/dt;
    r.vy=((a.v-v0)*c-(a.u-u0)*s)*TILE/dt;
    placeOnDeck();
    if(!a.upper&&r.sprinting&&du>0&&a.u>deck.crate-.78)TIDE_CAPSIZE.knock(boat,a);
    if(a.v>=deck.release)passenger=null;
    return true;
  }
  function rampAngle(){
    const ramp=open(boat);
    const incline=ramp>0?Math.asin(clamp((deck.y-deck.pier+boat.y)/deck.span,-1,1)):0;
    return -Math.PI*.5+(Math.PI*.5+incline)*ramp;
  }
  function hitBox(axes,pad){
    let near=0,far=1;
    for(const [start,end,min,max] of axes){
      const d=end-start;
      if(Math.abs(d)<.0001){
        if(start<min-pad||start>max+pad)return 1;
      }else{
        const p=(min-pad-start)/d,q=(max+pad-start)/d;
        near=Math.max(near,Math.min(p,q));far=Math.min(far,Math.max(p,q));
        if(near>=far)return 1;
      }
    }
    return Math.max(.01,near);
  }
  // The follow arm sweeps past shoulders in the moving deck frame.
  // Round the contact near a silhouette, easing in on either side rather
  // than snapping the camera forward when a shoulder first grazes it.
  function crowdLimit(a,b,y,y2,pad,upper){
    const du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv);
    if(length<.001)return 1;
    const base=upper?deck.roof:deck.y;
    let safe=length;
    function person(u,v,seated,walking=false){
      const x=u-a[0],z=v-a[1],along=(x*du+z*dv)/length;
      if(along<=0||along>safe+.55)return;
      const side=Math.abs(x*dv-z*du)/length;
      if(side>1.15)return;
      // Allow an overhead view when the mouse is right at someone's feet.
      const r=Math.min((seated?.36:.41)+pad,Math.hypot(x,z)-.18);
      if(r<=0)return;
      const edge=Math.max(0,side-r);
      // Don't track a passing worker down the length of the aisle once
      // he has stepped out of the sightline.
      const near=along-r+side*side/(2*r)+(walking?760:16)*edge*edge;
      if(near>=safe)return;
      const height=y+(y2-y)*near/length-base;
      if(height< -pad||height>(seated?1.52:2.06)+pad)return;
      safe=near;
    }
    for(const p of TIDE_VESSEL.people)if(!!p.level===upper)person(p.u,p.v,p.sit);
    if(!upper){
      const g=TIDE_CAPSIZE.guard();
      person(g.u,g.v,false,g.phase!=='watch');
    }
    return Math.max(.01,safe/length);
  }
  // Test the camera arm in the moving wheelhouse and hinge frames. A
  // closed gangway is a wall, not an invisible floor the camera can cross.
  function cameraFraction(from,to,pad=0){
    if(!passenger||TIDE_CAPSIZE.active())return 1;
    const a=local(from.x,from.z),b=local(to.x,to.z);
    const y=from.y-boat.y,y2=to.y-boat.y;
    const sky=passenger.upper,crossing=steps(passenger.u,passenger.v);
    let hit=crowdLimit(a,b,y,y2,pad,sky);
    function box(l,h,lo,hi,base,top){
      hit=Math.min(hit,hitBox([[a[0],b[0],l,h],[a[1],b[1],lo,hi],[y,y2,base,top]],pad));
    }
    const base=sky?deck.roof:deck.y;
    for(const [l,h,lo,hi,height,wall] of sky?upper:lower){
      if(!wall||crossing&&l===deck.climb.end-.08)continue;
      box(l,h,lo,hi,base,base+height);
    }
    if(!sky&&!crossing){
      const tilt=TIDE_CAPSIZE.crateAngle();
      if(tilt>0){
        box(deck.crate-.38,deck.crate+.56,-.48,.56,deck.y,deck.y+.75*Math.sin(tilt)+.54*Math.cos(tilt));
      }
      box(-7.72,7.82,-2.03,3.4,deck.roof-.19,deck.roof);
      box(-11.75,-7.65,-2.16,2.16,deck.y+2.61,deck.y+2.84);
      if(TIDE_CAPSIZE.open()<.99)for(const s of [-1,1]){
        const edge=.84*TIDE_CAPSIZE.open();
        box(-7.72,-7.64,s<0?-.84:edge,s<0?-edge:.84,deck.y,deck.y+1.99);
      }
    }
    if(sky||open(boat)>.99||passenger.v>deck.edge)return hit;
    const angle=rampAngle(),s=Math.sin(angle),c=Math.cos(angle);
    const h=y-deck.y,k=y2-deck.y,v=a[1]-deck.hinge,v2=b[1]-deck.hinge;
    return Math.min(hit,hitBox([[a[0],b[0],-deck.width*.5,deck.width*.5],
      [c*h+s*v,c*k+s*v2,-.075,.005],[c*v-s*h,c*v2-s*k,-.01,deck.span+.01]],pad));
  }
  return {place,route,period,passage,stop,sample,clock,status,tick,interact,move,
    cameraFraction,deck,rampAngle,supportAt,ceiling,reset(){heldTime=0;passenger=null;boat=sample(0);TIDE_CAPSIZE.reset();},
    boat:()=>boat,passenger:()=>passenger,riding:()=>!!passenger,height:()=>passenger?.y};
})();
