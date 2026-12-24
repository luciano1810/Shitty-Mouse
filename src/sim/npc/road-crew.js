function roadCrew(leaving,{elevatedAt,visible,safety,slide,avoidFire,slipCheck}){
  const {flatbedWindow,ease,jobWorld}=Flatbed;
  // The actor belongs to the job, not the pooled model. Pausing the work
  // clock also holds the truck, barriers and repair deadline during a fall.
  // Keep the same worker on foot when a fixture job ends or a truck is lost.
  function walkAway(j){
    if(!j.worker)return;
    j.worker.boarding=0;
    leaving.push({worker:j.worker,x:j.x,z:j.z,at:G.t,base:j.base,yaw:j.yaw||0,road:false});
    j.worker=null;
  }
  function stepLeaving(j,dt){
    const n=j.worker;
    if(!visible(n.x/TILE,n.y/TILE,j.base))return false;
    if(dt<=0)return true;
    const x=n.x,y=n.y;
    if(!avoidFire(n,dt)){
      n.state='walk';
      n.vx=Math.cos(n.ang)*68;n.vy=Math.sin(n.ang)*68;
    }
    n.x+=n.vx*dt;n.y+=n.vy*dt;
    resolveTile(n,11,x,y);
    safety.finishStep(n,x,y);
    if(Math.hypot(n.x-x,n.y-y)<24*dt)n.ang+=Math.PI*.5;
    return true;
  }
  function stepWorker(j,dt){
    const win=j.road?flatbedWindow(j):null;
    const t=G.t-j.at,start=j.road?(win.arriveT+6):2,leave=j.road?(win.leaveT-4):j.fixAt-j.at;
    if(!j.road&&t>=leave+4){walkAway(j);return;}
    if(j.road&&(j.truckSkid||j.swept||j.boarded||j.truckZ==null||j.truckZ>j.stopZ+.25)){
      walkAway(j);return;
    }
    if(t<=start||(!j.worker&&t>=leave))return;
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    const returning=j.road&&t>=leave;
    const walk=1-ease((t-start)/4)+ease((t-leave)/4);
    const door=j.road?j.truckZ+2.2:9;
    const side=j.road?1.52:.86,along=returning?door:walk*door;
    const x=(j.x+c*side+s*along)*TILE,y=(j.z-s*side+c*along)*TILE;
    if(returning && j.worker){
      const n=j.worker,remaining=Math.hypot(x-n.x,y-n.y);
      if(remaining<(n.bestDoorDistance??Infinity)-2){n.bestDoorDistance=remaining;n.blockedFor=0;}
      else if(!n.boarding && n.state!=='slip' && !n.recovering){
        n.blockedFor=(n.blockedFor||0)+dt;
        // An inaccessible cab must not trap the crew at the scene forever.
        if(n.blockedFor>=3){walkAway(j);return;}
      }
    }
    if(returning && t>=win.leaveT-dt){
      // Hold the truck and all its deadlines while the worker walks to the cab.
      j.at+=dt;j.end+=dt;j.clearAt+=dt;
    }
    if(!j.worker){
      const n=spawnNPC('walker',x/TILE-.5,y/TILE-.5,{seed:413});
      // Deck traffic uses absolute heights. Street stains below it have no deckY.
      j.worker=Object.assign(n,{x,y,serviceCrew:true,persona:NPC_PERSONAS.clean,
        carries:false,look:{top:'reflective'},deckY:elevatedAt(j.x,j.z,j.base)?j.base:null});
    }
    const n=j.worker;
    if(returning&&n.boarding&&!safety.canApproach(n,x,y,j.base,'street'))n.boarding=0;
    if(returning&&(n.boarding||Math.hypot(x-n.x,y-n.y)<.48*TILE)&&
       safety.canBoard(n,x,y,j.base,'street')){
      n.boarding=Math.min(1,(n.boarding||0)+dt/.6);
      const seat=jobWorld(j,.46,door),u=ease(n.boarding);
      n.x=x+(seat.x*TILE-x)*u;n.y=y+(seat.z*TILE-y)*u;
      n.ang=Math.PI-yaw;n.vx=n.vy=0;
      if(n.boarding===1){j.boarded=true;j.worker=null;}
      return;
    }
    if(n.state==='slip'||n.recovering){
      if(!returning){
        j.at+=dt;j.end+=dt;
        if(j.clearAt)j.clearAt+=dt;
        if(j.fixAt)j.fixAt+=dt;
      }
      if(n.state==='slip'){
        n.t+=dt;
        slide(n,dt,n.x,n.y);
        if(n.t>=n.slipT){
          n.state='walk';n.t=n.slipT=0;n.recovering=true;
        }
        return;
      }
      const ox=n.x,oy=n.y;
      const d=Math.hypot(x-n.x,y-n.y),k=Math.min(1,dt*65/Math.max(.01,d));
      n.ang=Math.atan2(y-n.y,x-n.x);
      n.vx=(x-n.x)*k/dt;n.vy=(y-n.y)*k/dt;
      n.x+=n.vx*dt;n.y+=n.vy*dt;
      resolveTile(n,11,ox,oy);
      safety.finishStep(n,ox,oy);
      n.recovering=Math.hypot(x-n.x,y-n.y)>4 && Math.hypot(n.x-ox,n.y-oy)>.15;
    }else if(avoidFire(n,dt)){
      const ox=n.x,oy=n.y;
      n.x+=n.vx*dt;n.y+=n.vy*dt;
      resolveTile(n,11,ox,oy);
    }else{
      const ox=n.x,oy=n.y;
      const d=Math.hypot(x-ox,y-oy);
      if(d>4){
        const step=Math.min(d,(returning?102:72)*dt);
        const nx=ox+(x-ox)/d*step,ny=oy+(y-oy)/d*step;
        if(!safety.canApproach(n,nx,ny,j.base,'street'))return;
        n.x=nx;n.y=ny;
        resolveTile(n,11,ox,oy);
        safety.finishStep(n,ox,oy);
      }
      n.state=walk>0?'walk':'mop';
      n.ang=returning?Math.atan2(y-oy,x-ox):(t>=leave?Math.PI/2:walk>0?-Math.PI/2:Math.PI)-yaw;
      n.vx=Math.cos(n.ang)*(walk>0?48:0);n.vy=Math.sin(n.ang)*(walk>0?48:0);
    }
    slipCheck(n,dt);
  }
  return {walkAway,stepLeaving,stepWorker};
}
