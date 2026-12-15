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
    let j=jobs.find(a=>Math.abs(a.base-base)<.46&&Math.hypot(x-a.x,z-a.z)<(road?2.32:1.49));
    if(!j){
      if(jobs.length>=24)return;
      j={x,z,base,road:false,at:G.t,clearAt:0,fixAt:0,end:0,cars:[],props:[],scared:new WeakSet(),next:0};
      jobs.push(j);
    }
    if(road){
      j.road=true;j.swept=false;j.clearAt=G.t+14;
      if(car)j.cars.push(car);
    }
    if(prop){
      j.props.push(prop);j.fixAt=G.t+26;
    }
    j.end=Math.max(j.clearAt+2,j.fixAt+1,G.t+6);
  }
  function crash(c){dispatch(c.x/TILE,c.y/TILE,c.deckY||0,true,c);}
  function fixture(o,p){
    if(o.family!=='props'||!o.box||!o.indexed||!repairable.test(o.type)||!o.fragments?.length||o._hidden||o.wreckKey||o.core)return;
    dispatch(p.x,p.z,p.base||0,false,null,o);
  }
  function obstruction(p){
    if(p.scope==='street'&&!G.inBuilding&&!G.floor)dispatch(p.x,p.z,p.base||0,true);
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
      if(!c.exploded)continue;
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
    if(j.base<.46){
      for(const f of G.fires)if(!f.floor&&Math.hypot(f.x/TILE-j.x,f.y/TILE-j.z)<2.6)f.life=0;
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
    if(j.props.length){j.fixAt=G.t+1;j.end=Math.max(j.end,j.fixAt+1);}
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
    return {group,barrier,worker,lamp};
  }
  function draw(j,i,dt){
    const c=crews[i]??=makeCrew(i),t=G.t-j.at;
    c.group.position.set(j.x,j.base+.017,j.z);
    c.group.visible=true;c.barrier.visible=j.road&&G.t<j.clearAt+1.7;
    c.lamp.visible=(t*2)%1<.57;
    const car=j.cars[0],yaw=car?Math.atan2(car.vx||0,car.vy||0):j.yaw||0;
    j.yaw=yaw;c.barrier.rotation.y=yaw;
    const ready=t>4.5&&(!j.road||j.swept||t>7.2);
    c.worker.group.visible=ready;
    if(!ready)return;
    const a=yaw+1.57,offset=(j.road?1.34:.82)+Math.max(0,6-t)*.45;
    c.worker.group.position.set(Math.sin(a)*offset,0,Math.cos(a)*offset);
    c.worker.group.rotation.y=a+Math.PI;
    c.worker.update({state:t<6?'walk':'mop',vx:t<6?32:0,vy:0},dt);
  }
  function update(dt){
    let count=0;
    if(outdoor()&&!G.over&&G3.started){
      for(let i=jobs.length-1;i>=0;i--){
        const j=jobs[i],d=Math.hypot(j.x-rat.x/TILE,j.z-rat.y/TILE);
        if(dt>0){
          if(d<26)evacuate(j);
          if(j.road&&!j.swept&&G.t>=j.clearAt)removeWrecks(j);
          if(j.props.length&&G.t>=j.fixAt)repair(j);
          if(j.end<=G.t){jobs.splice(i,1);continue;}
        }
        if(d<21&&G.t>j.at+1.1&&count<3){
          draw(j,count++,dt);
        }
      }
    }
    for(let i=count;i<crews.length;i++)crews[i].group.visible=false;
  }
  return {reset,crash,fixture,obstruction,blocks,update,stats:()=>({jobs:jobs.length,cleared,fixed,evacuated})};
})();
