// 仅在同一地面空间施加吸力，穿过进气面的移动量计入当前步长。
function jetIntake({active,collect,policeList,heldByGuard,move,die,accident}){
  const nearby=[],lifted=new Map();
  let warning=null;

  function release(o){
    o.jetLift=0;
    lifted.delete(o);
  }
  function reset(){
    for(const o of lifted.keys())release(o);
    warning=null;
    nearby.length=0;
  }
  function releaseEngine(owner){
    for(const [actor,a] of lifted)if(a.m.owner===owner)release(actor);
  }
  function alert(m,d,pulling){
    const danger=Math.min(1,.12+.88*(1-d/(9+m.speed*.6)));
    warning={danger,distance:d,x:m.x,z:m.z,moving:m.moving,pulling};
  }
  // Once inside the lip the actor leaves the ground. Keep the last fraction
  // of a second relative to the aircraft so a taxiing jet cannot outrun it.
  function lift(o,a,dt){
    const {m}=a;
    const k=Math.min(1,(a.time+=dt)/.23);
    o.vx=o.vy=0;
    o.x=m.x*TILE+a.dx*(1-k);
    o.y=m.z*TILE+a.dy*(1-k);
    o.jetLift=(m.y-(o===rat ? .12 : .85))*k*k;
    if(o===rat){
      rat.dashT=0;
      alert(m,0,true);
    }
    if(k<1)return;
    if(o===rat){
      G.lives=0;
      die('engine');
    }else{
      release(o);
      accident(o,m,releaseEngine);
    }
  }
  function affect(o,dt){
    if(o.dead || o.launched || o.floor>0 || o.deckY!=null || o.rail || o.altitude || o.role==='dog')return;
    const caught=lifted.get(o);
    if(caught)return lift(o,caught,dt);
    const x=o.x/TILE,z=o.y/TILE;
    let best=null,d=Infinity;
    for(const m of nearby){
      if(m.owner?.broken)continue;
      const dx=x-m.x,dz=z-m.z;
      const ahead=dx*m.dx+dz*m.dz,side=Math.abs(dx*m.dz-dz*m.dx);
      // Warn earlier on the runway, but don't pull from farther away.
      // At runway speed the mouth may travel farther than its own diameter
      // in a tick. Include a crossing of its plane during that tick.
      const crossed=ahead<0 && ahead>=-m.speed*dt && side<.94;
      if((ahead<-.55 && !crossed) || side>Math.min(3.8,1.65+Math.max(0,ahead)*.4))continue;
      const r=Math.hypot(dx,dz);
      if(r>=d || r>(o===rat?9+m.speed*.6:5.5))continue;
      if(!lineOfSight(o.x,o.y,m.x*TILE,m.z*TILE))continue;
      best=m;d=crossed?0:r;
    }
    if(!best)return;
    if(o===rat)alert(best,d,d<5.5);
    if(d>=5.5)return;
    // Walk or sprint sideways out of the weak outer flow. Resolve ground
    // motion normally so equipment and landing gear still provide cover.
    const speed=18*(1-d/5.5)**2;
    const k=Math.min(1,speed*dt/Math.max(.01,d));
    const tx=best.x*TILE,ty=best.z*TILE;
    if(k>0)move(o,(tx-o.x)*k,(ty-o.y)*k,o===rat?11:12);
    const dx=o.x-tx,dy=o.y-ty;
    if(Math.hypot(dx,dy)>.97*TILE)return;
    const a={m:best,time:0,dx,dy};
    lifted.set(o,a);
    lift(o,a,dt);
  }
  function update(dt){
    if(!dt || G.over || G.paused)return;
    if(!active()||G.inBuilding||G.floor||G.inPipe||G.inHole||rat.deck||rat.stairway){
      reset();return;
    }
    nearby.length=0;
    collect(nearby,dt);
    warning=null;
    const held=heldByGuard(),police=policeList();
    for(const [o,a] of lifted){
      const absent=o===rat ? held : !G.npcs.includes(o) && !G.owners.includes(o) && !G.pursuit.units.includes(o) && !police.includes(o);
      if(!nearby.includes(a.m) || o.dead || o.launched || absent)release(o);
    }
    if(!nearby.length)return;
    for(const list of [G.npcs,G.owners,G.pursuit.units,police]){
      for(let i=list.length-1;i>=0;i--)affect(list[i],dt);
    }
    if(!held)affect(rat,dt);
  }
  return {update,reset,warning:()=>warning};
}
