// Street service works on existing wrecks and removable street fixtures only.
// Stop points use the same world height as trafficGap, including flyovers.
const Response3=(()=>{
  const jobs=[],crews=[];
  const repairable=/^(streetlamp|trafficlight|wayfinding|crosswalkSign|parkingMeter|busStop|taxiStand|gardenLamp|lotLamp|cornerLamp|bench|trashBin|bollard|streetBin|planter|hydrant|lamp|signpost)$/i;
  let cleared=0,fixed=0,evacuated=0;
  function reset(){
    for(const c of crews)c.group.visible=false;
    jobs.length=0;cleared=fixed=evacuated=0;
  }
  function outdoor(){
    return !G.inBuilding&&!G.floor&&!G.inPipe&&!BAYRAIL.active();
  }
  function dispatch(x,z,base,road,car=null,prop=null){
    if(TIDE_SITE.sanctuary(x,z))return;
    if(!Number.isFinite(x+z+base)||G.over||!G3.started)return;
    let j=jobs.find(a=>G.t-a.at<5&&Math.abs(a.base-base)<.46&&Math.hypot(x-a.x,z-a.z)<(road?2.32:1.49));
    if(!j){
      if(jobs.length>=24)return;
      j={x,z,base,road:false,at:G.t,clearAt:0,fixAt:0,end:0,cars:[],props:[],scared:new WeakSet(),next:0};
      jobs.push(j);
    }
    if(road){
      if(!j.road){
        j.at=G.t;j.yaw=Math.atan2(car?.vx||0,car?.vy||0);
        j.clearAt=j.at+39;j.road=true;j.swept=false;
      }
      if(car){car.responding=true;j.cars.push(car);}
    }
    if(prop){
      j.props.push(prop);j.fixAt=G.t+26;
    }
    j.end=Math.max(j.clearAt+1,j.fixAt+8,G.t+8);
  }
  function crash(c){dispatch(c.x/TILE,c.y/TILE,c.deckY||0,true,c);}
  function fixture(o,p){
    if(o.family!=='props'||!o.box||!o.indexed||!repairable.test(o.type)||!o.fragments?.length||o._hidden||o.wreckKey||o.core)return;
    dispatch(p.x,p.z,p.base||0,false,null,o);
  }
  function obstruction(p){
    if(p.scope==='street'&&!G.inBuilding&&!G.floor)return dispatch(p.x,p.z,p.base||0,true,p.wreck);
  }
  function blocks(users){
    for(const j of jobs){
      if(!j.road||j.clearAt<G.t-1.7)continue;
      users.push({x:j.x*TILE,y:j.z*TILE,height:j.base,radius:1.34*TILE,vx:0,vy:0});
    }
  }
  function evacuate(j){
    if(j.base>.6||G.t>j.at+5.5||G.t<j.next)return;
    j.next=G.t+.44;
    const x=j.x*TILE,y=j.z*TILE,r=j.road?4.1:2.08;
    for(const n of G.npcs){
      if(n.floor||n.rail||n.dead||n.burning||n.launched||j.scared.has(n)||
        ['slip','downed','rage','flee'].includes(n.state)||dist(x,y,n.x,n.y)>r*TILE)continue;
      if(!lineOfSight(n.x,n.y,x,y))continue;
      j.scared.add(n);npcPanic(n,2,false,{x,y});evacuated++;
    }
  }
  function removeWrecks(j){
    for(const c of j.cars){
      if(!c.exploded&&!c.lost&&G.t-j.at<45)continue;
      c.towed=true;cleared++;
    }
    j.cars=j.cars.filter(c=>!c.towed);
    if(j.cars.length){j.clearAt=G.t+1;j.end=Math.max(j.end,G.t+3);return;}
    j.swept=true;
    // Keep fresh playable traps and do not touch evidence belonging to another floor.
    for(let i=G.poops.length-1;i>=0;i--){
      const p=G.poops[i];
      if(p.floor||Math.abs((p.deckY||0)-j.base)>.45||p.grip>0&&p.fresh>0)continue;
      if(Math.hypot(p.x/TILE-j.x,p.y/TILE-j.z)<2.6)G.poops.splice(i,1);
    }
  }
  function repair(j){
    // Do not trap a body inside the part that is about to be restored.
    for(let i=j.props.length-1;i>=0;i--){
      const o=j.props[i],b=o.box;
      const inside=a=>!a.dead&&!a.floor&&!a.rail&&Math.abs((a.deckY||0)-j.base)<.65&&
        a.x/TILE>b.x0-.55&&a.x/TILE<b.x1+.55&&a.y/TILE>b.z0-.55&&a.y/TILE<b.z1+.55;
      if(inside(rat)||G.npcs.some(inside)||G.cats.some(inside)||G.owners.some(inside)||G.pursuit?.units?.some(inside))continue;
      if(CITYPARTS.repair(o)){
        // One original asset per round. Replacements cannot be farmed for claims.
        o.core=true;fixed++;TideDynamics.invalidate();
      }
      j.props.splice(i,1);
    }
    if(j.props.length){j.fixAt=G.t+1;j.end=Math.max(j.end,j.fixAt+8);}
  }
  const ramp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{const u=ramp(t);return u*u*(3-2*u);};
  function vehicle(fire){
    const group=new THREE.Group(),parts=[],color=fire?0xd82e22:0xe59218;
    const box=(x,y,z,w,h,d,c)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z);
    box(0,.46,0,1.82,.28,4.35,0x303641);
    box(0,1.05,1.27,1.92,1.14,1.67,color);
    box(0,1.68,1.27,1.87,.64,1.58,0x263f52);
    box(0,2.05,1.27,1.95,.14,1.71,0xf4eddb);
    box(0,.86,2.12,1.04,.34,.08,0x343d49);
    box(0,.57,2.18,1.97,.16,.12,0xbcc7c8);
    box(0,1,-.9,1.88,fire?1.55:.48,2.59,color);
    for(const k of [-1,1]){
      box(k*.76,.91,2.14,.3,.19,.09,0xfff2bd);
      box(k*.96,1.23,1.28,.04,.13,1.68,0xffefb4);
      for(const z of [-1.41,1.42]){
        box(k*.9,.39,z,.31,.76,.76,0x20252c);
        box(k*1.07,.39,z,.05,.36,.36,0x939fa5);
      }
      if(fire){
        for(let n=0;n<6;n++)box(k*.95,.87+n*.135,-.93,.04,.105,2.19,0xc7cdcc);
        box(k*.31,1.87,-.95,.065,.09,2.45,0xdde0dc);
      }else box(k*.58,1.49,-.21,.14,1.49,.17,0x343a40);
    }
    if(fire){
      for(let n=0;n<9;n++)box(0,1.88,-2+n*.26,.62,.07,.06,0xc6d2d2);
      box(0,2.22,.55,.23,.74,.23,0x566673);
      box(0,2.53,1,.2,.2,1.14,0xb72e21);
    }else{
      box(0,2.16,-.21,1.44,.16,.21,color);
      box(0,.46,-2.83,.24,.18,1.68,0x545c66);
    }
    const beacon=new THREE.Mesh(RIG.boxG(1.27,.19,.32),new THREE.MeshBasicMaterial({color:fire?0xff3825:0xffbf27}));
    beacon.position.set(0,2.22,1.54);
    group.add(new THREE.Mesh(RIG.bake(parts),new THREE.MeshLambertMaterial({vertexColors:true})),beacon);
    return {group,beacon};
  }
  function makeCrew(index){
    const group=new THREE.Group(),barrier=new THREE.Group();
    group.name='市政抢修';group.add(barrier);R3.scene.add(group);
    const worker=A3.createHuman({seed:413+index,shirt:'#de6726',accent:'#ffdc40',pants:'#264059',
      hat:'#edaa2d',top:'reflective',hairStyle:'short'},{});
    group.add(worker.group);
    const pieces=[],lights=[];
    for(const side of [-1,1]){
      const z=1.73*side;
      for(const x of [-.74,.74]){
        RIG.addPart(pieces,RIG.boxG(.32,.066,.32),0x333c4d,x,.034,z);
        RIG.addPart(pieces,RIG.cylG(.048,.133,.47,10),0xf17328,x,.279,z);
        RIG.addPart(pieces,RIG.cylG(.07,.087,.086,10),0xffedcb,x,.362,z);
      }
      for(let i=-3;i<=3;i++)
        RIG.addPart(pieces,RIG.boxG(.222,.128,.053),i%2?0xffbd33:0x26333a,i*.22,.407,z);
      RIG.addPart(lights,RIG.boxG(.118,.096,.083),0xffac26,0,.548,z);
    }
    const lamp=new THREE.Mesh(RIG.bake(lights),new THREE.MeshBasicMaterial({vertexColors:true}));
    barrier.add(new THREE.Mesh(RIG.bake(pieces),new THREE.MeshLambertMaterial({vertexColors:true})),lamp);
    const engine=vehicle(true),truck=vehicle(false);
    const water=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshBasicMaterial({color:0xbdeaff}),32);
    water.frustumCulled=false;
    group.add(engine.group,truck.group,water);
    return {group,barrier,worker,lamp,engine,truck,water,matrix:new THREE.Matrix4()};
  }
  // The actor belongs to the job, not the pooled model. Pausing the work
  // clock also holds the truck, barriers and repair deadline during a fall.
  function stepWorker(j,dt){
    const t=G.t-j.at,start=j.road?18:2,leave=j.road?26:j.fixAt-j.at;
    if(t<=start||t>=leave+4){j.worker=null;return;}
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    const walk=1-ease((t-start)/4)+ease((t-leave)/4);
    const side=j.road?1.52:.86,along=walk*(j.road?5:9);
    const x=(j.x+c*side+s*along)*TILE,y=(j.z-s*side+c*along)*TILE;
    if(!j.worker){
      const n=spawnNPC('walker',x/TILE-.5,y/TILE-.5,{seed:413});
      // Deck traffic uses absolute heights. Street stains below it have no deckY.
      const street=CR3.rawPaving(j.x,j.z)??0;
      j.worker=Object.assign(n,{x,y,serviceCrew:true,persona:NPC_PERSONAS.clean,
        carries:false,look:{top:'reflective'},deckY:j.base>street+1.1?j.base:null});
    }
    const n=j.worker;
    if(n.state==='slip'||n.recovering){
      j.at+=dt;j.end+=dt;
      if(j.clearAt)j.clearAt+=dt;
      if(j.fixAt)j.fixAt+=dt;
      if(n.state==='slip'){
        n.t+=dt;
        npcSlide(n,dt,n.x,n.y);
        if(n.t>=n.slipT){
          n.state='walk';n.t=n.slipT=0;n.recovering=true;
        }
        return;
      }
      const d=Math.hypot(x-n.x,y-n.y),k=Math.min(1,dt*65/Math.max(.01,d));
      n.ang=Math.atan2(y-n.y,x-n.x);
      n.vx=(x-n.x)*k/dt;n.vy=(y-n.y)*k/dt;
      n.x+=n.vx*dt;n.y+=n.vy*dt;
      n.recovering=d>1;
    }else{
      n.x=x;n.y=y;n.state=walk>0?'walk':'mop';
      n.ang=(t>=leave?Math.PI/2:walk>0?-Math.PI/2:Math.PI)-yaw;
      n.vx=Math.cos(n.ang)*(walk>0?48:0);n.vy=Math.sin(n.ang)*(walk>0?48:0);
    }
    npcSlipCheck(n,dt);
  }
  function draw(j,i,dt){
    const c=crews[i]??=makeCrew(i),t=G.t-j.at;
    c.group.position.set(j.x,j.base+.017,j.z);
    c.group.rotation.y=j.yaw||0;
    c.group.visible=true;
    const {engine,truck,water,worker,barrier}=c;
    engine.group.visible=j.road&&t<17;
    engine.group.position.z=-5.6-31*(1-ease((t-1)/5)+ease((t-12)/5));
    engine.beacon.visible=t*4%1<.58;
    truck.group.visible=j.road&&t>=13&&t<39;
    truck.group.position.z=5+31*(1-ease((t-13)/6)+ease((t-30)/9));
    truck.beacon.visible=t*3%1<.62;
    water.visible=j.road&&t>=6&&t<12;
    if(water.visible){
      for(let k=0;k<32;k++){
        const u=(k/32+t*1.7)%1,r=.08+.075*u;
        c.matrix.makeScale(r,r,r*1.6);
        c.matrix.setPosition(u*(Math.sin(t*3)*.6+.13*Math.sin(k*8)),2.53+.84*u-3.18*u*u,-4.03+4.1*u);
        water.setMatrixAt(k,c.matrix);
      }
      water.instanceMatrix.needsUpdate=true;
    }
    const n=j.worker;
    worker.group.visible=!!n;
    barrier.visible=j.road&&t>19&&t<30;
    barrier.scale.setScalar(Math.min(ease(t-19),ease(30-t)));
    c.lamp.visible=(t*2)%1<.57;
    if(!worker.group.visible)return;
    const yaw=j.yaw||0,dx=n.x/TILE-j.x,dz=n.y/TILE-j.z;
    const ground=n.deckY??CITY3D.walkHeightAt(n.x/TILE,n.y/TILE)??j.base;
    worker.group.position.set(dx*Math.cos(yaw)-dz*Math.sin(yaw),ground-j.base,dx*Math.sin(yaw)+dz*Math.cos(yaw));
    worker.group.rotation.y=Math.PI/2-n.ang-yaw;
    worker.update(n,dt);
  }
  function service(j){
    const t=G.t-j.at;
    if(t>=6.5&&!j.wet){
      j.wet=true;TideFire.douse(j.x,j.base,j.z,2.3,'street');
    }
    if(t>=10&&!j.safe){
      j.safe=true;TideFire.douse(j.x,j.base,j.z,5,'street');
    }
    if(t>=12&&t<30&&G.fires.some(f=>f.scope==='street'&&Math.abs(f.base-j.base)<.86&&
        f.life>0&&Math.hypot(f.x/TILE-j.x,f.y/TILE-j.z)<2.6)){
      j.at=G.t-6;j.clearAt=j.at+39;j.end=j.clearAt+1;j.safe=j.wet=false;
      for(const c of j.cars)c.tow=null;
      return;
    }
    if(t>=24){
      const d=31*ease((t-30)/9);
      for(const c of j.cars)c.tow={x:d*Math.sin(j.yaw),z:d*Math.cos(j.yaw),lift:.34*ease((t-24)/4)};
    }
    if(G.t>=j.clearAt)removeWrecks(j);
  }
  function update(dt){
    let count=0;
    if(outdoor()&&!G.over&&G3.started){
      for(let i=jobs.length-1;i>=0;i--){
        const j=jobs[i],d=Math.hypot(j.x-rat.x/TILE,j.z-rat.y/TILE);
        if(j.road&&RoadDamage.gap(j.x,j.z,j.base)){
          for(const car of j.cars)car.responding=false;
          jobs.splice(i,1);continue;
        }
        if(dt>0){
          if(d<26)evacuate(j);
          if(d<40||j.worker)stepWorker(j,dt);
          if(j.road&&!j.swept)service(j);
          if(j.props.length&&G.t>=j.fixAt&&j.worker?.state!=='slip'&&!j.worker?.recovering)repair(j);
          if(j.end<=G.t){jobs.splice(i,1);continue;}
        }
        if(d<40&&G.t>j.at+1&&count<6){
          draw(j,count++,dt);
        }
      }
    }
    for(let i=count;i<crews.length;i++)crews[i].group.visible=false;
  }
  return {reset,crash,fixture,obstruction,blocks,update,stats:()=>({jobs:jobs.length,cleared,fixed,evacuated,
    slipping:jobs.filter(j=>j.worker?.state==='slip').length})};
})();
