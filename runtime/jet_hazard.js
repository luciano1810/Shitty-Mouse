// One pair of intakes per airframe. All geometry here is in street metres.
// Cabin passengers, the boarding bridge and the station use separate floors.
const TIDE_JET_HAZARD=(()=>{
  'use strict';
  const pairs=new WeakMap(),nearby=[],lifted=new Map();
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
  function collect(matrix,speed,owner){
    const e=matrix.elements;
    if(Math.hypot(e[12]-rat.x/TILE,e[14]-rat.y/TILE)>65)return;
    let pair=pairs.get(matrix);
    if(!pair){
      pair=[new THREE.Vector3(),new THREE.Vector3()];
      pairs.set(matrix,pair);
    }
    const mount=TIDE_JET.engine,len=Math.hypot(e[8],e[10]);
    for(let i=0;i<2;i++){
      const m=pair[i];
      m.set(i?mount.x:-mount.x,mount.y,mount.z+mount.lip).applyMatrix4(matrix);
      // The aircraft nose points along local -Z, not the direction of the
      // airport survey line. Only the inlet side draws an actor towards it.
      m.dx=-e[8]/len;m.dz=-e[10]/len;
      m.owner=owner;m.frame=matrix;
      m.moving=speed!=null;m.speed=speed||0;
      nearby.push(m);
    }
  }
  function alert(m,d,pulling){
    const danger=Math.min(1,.12+.88*(1-d/(9+m.speed*.6)));
    warning={danger,distance:d,x:m.x,z:m.z,moving:m.moving,pulling};
  }
  // Freeze the five ignition points in world space on the impact frame.
  function aircraftHull(frame,base){
    return [[0,2],[0,-10],[0,14],[-10,4],[10,4]].map(([u,v])=>{
      const {x,y,z}=new THREE.Vector3(u,.45,v).applyMatrix4(frame);
      return {x,y,z,base,scope:'street'};
    });
  }
  function wreckAircraft(m,lip){
    if(!CITYPARTS.remove(m.owner))return;
    // Stop both intakes, including any lift in progress on the opposite wing.
    for(const [actor,a] of lifted)if(a.m.owner===m.owner)release(actor);
    CITYDAMAGE.record('aircraft',lip,true,false);
    const bridge=TIDE_STRUCTURE.breakBridge(m.owner);
    const hull=TIDE_WRECKAGE.rupture(m.frame,lip,{links:bridge,speed:m.speed});
    // Keep the fire on the apron, including below the collapsed bridge.
    TideFire.burstAt({...hull[0],sceneryOnly:true},10,false);
    for(const p of [lip,...hull.slice(1),...bridge])
      TideFire.light({...p,sceneryOnly:true},43,false,0,true);
    sfx.blast({x:lip.x*TILE,y:lip.z*TILE,power:2,R:26*TILE});
    const distance=Math.hypot(lip.x-rat.x/TILE,lip.z-rat.y/TILE);
    if(distance<45)C3.kick(1.72*(1-distance/45),.62);
  }
  function accident(o,m){
    // Hide the actor before the effect. Never invoke the general blast
    // routine that launches or ignites nearby people.
    if(o.meeting)npcEndMeeting(o);
    Object.assign(o,{dead:true,deadT:9,deathKind:'engine',state:'dead',vx:0,vy:0,
      onFire:null,burning:0,launched:null,attack:null,bubble:null,path:[]});
    G3.releaseCaptor(o);
    const p=G.pursuit,i=p.units.indexOf(o);
    if(i!==-1){
      p.units.splice(i,1);
      p.spawnIn=Math.max(p.spawnIn,3);
    }
    const at={x:m.x,y:m.y,z:m.z,base:.03,scope:'street',dx:m.dx,dz:m.dz};
    if(o.airportStaff && m.owner)return wreckAircraft(m,at);
    const distance=Math.hypot(o.x-rat.x,o.y-rat.y)/TILE;
    TideDynamics.emit('blast',at,24,2);
    WRECK3.scatter(at,'fire',16,1.34);
    WRECK3.plume(at,'wreck',2.5,1.13);
    sfx.blast({x:o.x,y:o.y,power:1.08,R:3*TILE});
    if(distance<12)C3.kick(.9*(1-distance/12),.28);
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
      gameOver(false,'engine');
    }else{
      release(o);
      accident(o,m);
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
    if(k>0)CONTACT3.move(o,(tx-o.x)*k,(ty-o.y)*k,o===rat?11:12);
    const dx=o.x-tx,dy=o.y-ty;
    if(Math.hypot(dx,dy)>.97*TILE)return;
    const a={m:best,time:0,dx,dy};
    lifted.set(o,a);
    lift(o,a,dt);
  }
  function update(dt){
    if(!dt || G.over || G.paused)return;
    if(TIDE_RUNAWAY.active() || G.inBuilding || G.floor || G.inPipe || G.inHole || rat.deck || rat.stairway ||
       BAYRAIL.active() || !TIDE_SITE.airfield(rat.x/TILE,rat.y/TILE)){
      reset();return;
    }
    nearby.length=0;
    for(const jet of TIDE_JET.parked)if(!jet.owner?.broken&&!jet.owner?._hidden)collect(jet.matrix,null,jet.owner);
    TIDE_AIRFIELD.groundJets(collect,dt);
    warning=null;
    const held=G3.catchState();
    const police=typeof PATROL3!=='undefined' && PATROL3.policeList ? PATROL3.policeList() : [];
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
  return {update,reset,aircraftHull,warning:()=>warning};
})();
