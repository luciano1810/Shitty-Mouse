// Street service works on existing wrecks and removable street fixtures only.
// Stop points use the same world height as trafficGap, including flyovers.
const Response3=(()=>{
  const jobs=[],crews=[],leaving=[],waiting=new Map();
  const repairable=/^(streetlamp|trafficlight|wayfinding|crosswalkSign|parkingMeter|busStop|taxiStand|gardenLamp|lotLamp|cornerLamp|bench|trashBin|bollard|streetBin|planter|hydrant|lamp|signpost)$/i;
  let cleared=0,fixed=0,evacuated=0,skiddedEngines=0,skiddedTrucks=0,explodedResponse=0;
  function reset(){
    for(const j of jobs){
      if(j.fireCar&&j.fireCar.fireJob){j.fireCar.fireJob=null;j.fireCar.fireLeave=null;}
    }
    for(const c of crews)c.group.visible=false;
    waiting.clear();leaving.length=0;
    jobs.length=0;cleared=fixed=evacuated=skiddedEngines=skiddedTrucks=explodedResponse=0;
  }
  function outdoor(){
    return !G.inBuilding&&!G.floor&&!G.inPipe&&!BAYRAIL.active();
  }
  const hasFire=(x,z,base)=>G.fires.some(f=>f.scope==='street'&&Math.abs(f.base-base)<.86&&
    f.life>0&&Math.hypot(f.x/TILE-x,f.y/TILE-z)<3.1);
  function flatbedWindow(j){
    const arriveT=j.truckStartAt??(j.fire?13:1),extra=j.exitDelay||0;
    if(!j.fire)return {arriveT,loadT:arriveT+10,leaveT:arriveT+15,endT:arriveT+24+extra};
    return {arriveT,loadT:arriveT+11,leaveT:arriveT+17,endT:arriveT+26+extra};
  }
  function dispatchFireEngine(j){
    if(!j.road||!j.fire||j.fireDispatched)return;
    if(typeof CL3!=='undefined'&&CL3.hasNet&&CL3.hasNet()&&CL3.callFireTruck){
      const ok=CL3.callFireTruck(j.x,j.z,j.base,{
        onSpawn:car=>{j.fireCar=car;},
        onDone:()=>{
          j.fireDone=true;j.wet=true;j.safe=true;
          const start=Math.max(1,(G.t-j.at)+.8);
          if(j.truckStartAt==null||j.truckStartAt>start)j.truckStartAt=start;
          const win=flatbedWindow(j);
          j.clearAt=Math.max(j.clearAt,j.at+win.endT);
          j.end=Math.max(j.end,j.clearAt+2);
        },
        onCrash:()=>{
          if(!j.fireFailed){
            j.fireFailed=true;
            if(!j.fireSlipped)skiddedEngines++;
          }
        }
      });
      if(ok){
        j.fireDispatched=true;
        j.fireDispatchMode='cl3';
        return;
      }
    }
    // 无 CL3 路网或高架桥面等无法沿街网到达的火场兜底（不渲染假车模，只保留定时灭火回调）
    j.fireDispatched=true;
    j.fireDispatchMode='headless';
  }
  function escalateFire(j){
    if(j.fireCar&&j.fireCar.fireJob){j.fireCar.fireJob=null;j.fireCar.fireLeave=null;}
    j.fire=true;j.at=G.t;j.clearAt=j.at+39;j.end=Math.max(j.end,j.clearAt+1);
    j.safe=j.wet=false;j.fireDispatched=false;j.fireDispatchMode=null;j.fireCar=null;
    j.fireDone=false;j.fireFailed=false;j.fireSlipped=false;
    // Escalating an incident must not despawn an approaching flatbed.
    j.truckStartAt=j.truckZ==null?null:0;
    j.truckSkid=null;j.boarded=false;j.exitDelay=0;j.dockZ=null;
    // A secondary fire can interrupt winching. Keep the existing load in place.
    if(j.cars.some(c=>c.tow))j.dockZ=j.truckZ;
    dispatchFireEngine(j);
  }
  function dispatch(x,z,base,road,car=null,prop=null,fire=false){
    if(car?.towed||car?.lost)return;
    if(car?.responding){
      const current=jobs.find(j=>j.cars.includes(car));
      if(current){
        if(fire&&!current.fire&&!current.truckSkid)escalateFire(current);
        return;
      }
    }
    if(!car&&TIDE_SITE.sanctuary(x,z))return;
    if(!Number.isFinite(x+z+base)||G.over||!G3.started)return;
    let j=jobs.find(a=>!a.swept&&!a.truckSkid&&G.t-a.at<5&&Math.abs(a.base-base)<.46&&Math.hypot(x-a.x,z-a.z)<(road?2.32:1.49));
    if(!j){
      if(jobs.length>=24){
        if(car)waiting.set(car,{x,z,base,fire});
        return;
      }
      j={x,z,base,road:false,fire:false,at:G.t,clearAt:0,fixAt:0,end:0,cars:[],props:[],scared:new WeakSet(),next:0};
      jobs.push(j);
    }
    if(road){
      const needsFire=!!(fire||car?.burning>0||car?.exploded||hasFire(x,z,base));
      if(!j.road){
        j.at=G.t;
        const rawYaw=(car&&Math.hypot(car.vx||0,car.vy||0)>1)?Math.atan2(car.vx,car.vy):(car?.yaw??0);
        const app=bestApproachPath(x,z,base,rawYaw);
        j.yaw=app.yaw;
        j.truckMaxZ=app.maxZ;
        j.truckZ=null;
        j.fire=needsFire;
        j.clearAt=j.at+(j.fire?39:25);j.road=true;j.swept=false;
        if(j.fire)dispatchFireEngine(j);
      }else if(needsFire&&!j.fire){
        escalateFire(j);
      }
      if(car){waiting.delete(car);car.responding=true;j.cars.push(car);}
    }
    if(prop){
      j.props.push(prop);j.fixAt=G.t+26;
    }
    j.end=Math.max(j.clearAt+1,j.fixAt+8,G.t+8);
  }
  function crash(c){dispatch(c.x/TILE,c.y/TILE,c.deckY||0,true,c,null,!!(c.burning>0||c.exploded));}
  function fixture(o,p){
    if(o.family!=='props'||!o.box||!o.indexed||!repairable.test(o.type)||!o.fragments?.length||o._hidden||o.wreckKey||o.core)return;
    dispatch(p.x,p.z,p.base||0,false,null,o);
  }
  function obstruction(p){
    if(p.scope==='street'&&!G.inBuilding&&!G.floor)
      return dispatch(p.x,p.z,p.base||0,true,p.wreck,null,!!(p.fire||p.wreck?.exploded));
  }
  function blocks(users){
    for(const j of jobs){
      if(!j.road||j.clearAt<G.t-1.7)continue;
      users.push({x:j.x*TILE,y:j.z*TILE,height:j.base,radius:1.34*TILE,vx:0,vy:0});
      if(j.truckSkid&&!j.truckSkid.exploded){
        const p=serviceWorldCenter(j,j.truckSkid.curLx??0,j.truckSkid.curLz??j.truckSkid.lz,j.truckSkid.curYaw??0,TRUCK_SPEC);
        users.push({x:p.x*TILE,y:p.z*TILE,height:j.base,radius:2.2*TILE,vx:0,vy:0});
      }else if(!j.truckSkid){
        const t=G.t-j.at;
        const {arriveT,leaveT,endT}=flatbedWindow(j);
        if(t>=arriveT&&t<endT){
          const lz=j.truckZ??truckLocalZ(t,arriveT,leaveT,j.truckMaxZ);
          const p=serviceWorldCenter(j,0,lz,0,TRUCK_SPEC);
          const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
          users.push({x:(p.x+s*1.6)*TILE,y:(p.z+c*1.6)*TILE,height:j.base,radius:1.55*TILE,vx:0,vy:0});
          users.push({x:(p.x-s*1.6)*TILE,y:(p.z-c*1.6)*TILE,height:j.base,radius:1.55*TILE,vx:0,vy:0});
        }
      }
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
      if(c.burning>0&&!c.exploded&&!c.lost&&G.t-j.at<45)continue;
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
        if(/^trafficlight$/i.test(o.type) && typeof CL3!=='undefined' && CL3.restoreSignal){
          CL3.restoreSignal((b.x0+b.x1)/2,(b.z0+b.z1)/2,15);
        }
      }
      j.props.splice(i,1);
    }
    if(j.props.length){j.fixAt=G.t+1;j.end=Math.max(j.end,j.fixAt+8);}
  }
  const ramp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{const u=ramp(t);return u*u*(3-2*u);};
  const truckLocalZ=(t,arriveT,leaveT,maxZ=31)=>3.4+(maxZ??31)*(1-ease((t-arriveT)/6)+ease((t-leaveT)/9));
  function bestApproachPath(x,z,base,fallbackYaw){
    const street=typeof CR3!=='undefined'&&CR3.rawPaving?(CR3.rawPaving(x,z)??0):0;
    const elevated=base>street+1.1;
    if(elevated)return {yaw:fallbackYaw,maxZ:28};
    const cands=[fallbackYaw,fallbackYaw+Math.PI,0,Math.PI*.5,Math.PI,-Math.PI*.5];
    let bestYaw=fallbackYaw, bestClear=-1, bestMaxZ=10;
    const hasC3=typeof CONTACT3!=='undefined'&&CONTACT3.ready&&CONTACT3.vehicleBlocked;
    for(const yaw of cands){
      const s=Math.sin(yaw),c=Math.cos(yaw);
      let clearDist=0, roadBonus=0;
      for(let d=4;d<=34;d+=2){
        const px=x+s*d, pz=z+c*d;
        const b=typeof CITY3D!=='undefined'&&CITY3D.buildingAt?.(Math.floor(px),Math.floor(pz));
        if((b&&!(typeof CITYBREACH!=='undefined'&&CITYBREACH.ruined?.(b.id)))||
           (typeof CITY3D!=='undefined'&&CITY3D.isSea?.(px,pz))||
           (hasC3?CONTACT3.vehicleBlocked(px*TILE,pz*TILE,14,1.8):false))break;
        clearDist=d;
        if(typeof isRoadPoint==='function'&&isRoadPoint(px*TILE,pz*TILE))roadBonus+=1.5;
      }
      const score=clearDist+roadBonus+(yaw===fallbackYaw?2:0);
      if(score>bestClear){
        bestClear=score;
        bestYaw=yaw;
        bestMaxZ=Math.max(6,Math.min(31,clearDist-3.4));
      }
    }
    return {yaw:bestYaw,maxZ:bestMaxZ};
  }
  function jobWorld(j,lx,lz){
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    return {x:j.x+lx*c+lz*s,z:j.z-lx*s+lz*c};
  }
  function explodeServiceVehicle(j,sk,label,radiusTiles,power){
    if(sk.exploded)return;
    sk.exploded=true;sk.burning=0;
    explodedResponse++;
    // The flatbed is drawn by this job only until detonation. Its wreck
    // needs a separate job, just like the vehicles it failed to collect.
    const pose=serviceWorldCenter(j,sk.curLx,sk.curLz,sk.curYaw,TRUCK_SPEC);
    CITYDAMAGE.serviceWreck({...pose,model:crews[0]?.truck.model,base:j.base,len:TRUCK_SPEC.len,wid:TRUCK_SPEC.wid},sk.ratCrash);
    const ep=sk.endPos||jobWorld(j,sk.side*3.5,sk.lz+(sk.isTruck?-4.2:4.2));
    const wx=ep.x*TILE,wy=ep.z*TILE;
    Evidence.within(sk,()=>{
      G.carExplodes=(G.carExplodes||0)+1;
      questTick('carexplode',1);
      const gain=CFG.car.explodeScore||2200;
      if(!G.pursuit)G.score+=gain;
      popText(wx,wy-54,label+'！','#ff6e42',32);
      burst(wx,wy,36,'#ffd070',400);
      burst(wx,wy,24,'#ff6a30',310);
      ring(wx,wy,'#ffb060',12,Math.round(radiusTiles*TILE*1.12),.8);
      sfx.carExplode();
      G.shake=Math.max(G.shake,1.85);G.shakeT=.28;
      G.flash=Math.max(G.flash,.36);
      addNoise(70,wx,wy);
      if(typeof CX!=='undefined' && CX.blast){
        CX.blast(wx,wy,0,{R:Math.round(radiusTiles*TILE),power,ignite:true,from:'car',source:sk,base:j.base});
      }else if(typeof TideFire!=='undefined'){
        TideFire.light({x:ep.x,z:ep.z,base:j.base,scope:'street'},24,sk.ratCrash);
      }
    });
  }
  function tickSkidBurn(j,sk,dt,label,burnLabel,radiusTiles,power){
    if(!sk || sk.exploded)return;
    if(!(sk.burning>0))return;
    sk.burning-=dt;
    if(sk.burning<0.95 && !sk.warned){
      sk.warned=true;
      const ep=sk.endPos||jobWorld(j,sk.side*3.5,sk.lz+(sk.isTruck?-4.2:4.2));
      if(typeof WRECK3!=='undefined'){
        WRECK3.scatter({x:ep.x,z:ep.z,base:j.base,y:j.base+.52,scope:'street'},'fire',14,1.3);
      }
      addText(ep.x*TILE,ep.z*TILE-56,burnLabel,'#ff8c3a',15);
    }
    if(sk.burning<=0)explodeServiceVehicle(j,sk,label,radiusTiles,power);
  }
  const TRUCK_SPEC={
    isTruck:true,centerZ:-.55,hl:3.45,hw:.96,len:7.0,wid:2.18,roof:2.35,slideX:3.6,slideZ:4.2,
    burnLabel:'板车马上要炸了！',fireLabel:'板车液压油起火！要炸了！',
    crashLabel:'板车撞墙起火！要炸了！',carCrashLabel:'板车打滑撞车了！要炸了！',
    blastLabel:'板车爆炸',blastR:6.0,blastPow:1.9
  };
  function serviceWorldCenter(j,lx,lz,localYaw,spec){
    const ap=jobWorld(j,lx,lz),wy=(j.yaw||0)+localYaw;
    return {x:ap.x+Math.sin(wy)*spec.centerZ,z:ap.z+Math.cos(wy)*spec.centerZ,yaw:wy};
  }
  function serviceHullPoints(j,lx,lz,localYaw,spec){
    const c=serviceWorldCenter(j,lx,lz,localYaw,spec);
    const s=Math.sin(c.yaw),co=Math.cos(c.yaw);
    const hl=spec.hl-.22,hw=spec.hw-.14;
    const pts=[];
    for(const v of [-hl,0,hl]){
      for(const u of [-hw,0,hw]){
        pts.push({x:c.x+co*u+s*v,z:c.z-s*u+co*v});
      }
    }
    for(const v of [-hl*.5,hl*.5]){
      for(const u of [-hw,hw]){
        pts.push({x:c.x+co*u+s*v,z:c.z-s*u+co*v});
      }
    }
    return {center:c,pts};
  }
  function carHitPoint(px,pz,cx,cz,len,wid,yaw,pad){
    if(typeof CONTACT3!=='undefined' && CONTACT3.carHit)return CONTACT3.carHit(px-cx,pz-cz,len,wid,yaw,pad);
    const s=Math.sin(yaw),c=Math.cos(yaw),dx=px-cx,dz=pz-cz;
    const u=Math.max(0,Math.abs(dx*s+dz*c)-len*.5),v=Math.max(0,Math.abs(dx*c-dz*s)-wid*.5);
    return u*u+v*v<=pad*pad;
  }
  function probeServiceCollision(j,sk,lx,lz,localYaw,spec,elevated,ignoreStaticMask){
    const {center,pts}=serviceHullPoints(j,lx,lz,localYaw,spec);
    const cx=center.x,cz=center.z;
    // 1. 检测与行驶中/停靠车流车辆的碰撞
    if(typeof CL3!=='undefined' && CL3.nearCars){
      let hitCar=null;
      CL3.nearCars(cx,cz,spec.hl+4.6,(c,mesh)=>{
        if(hitCar || !c.active || !mesh || c.drop>0 || Math.abs(c.y-j.base)>=1.15)return;
        if(c.effect && j.cars.includes(c.effect) && c.effect.tow)return;
        const sc=c.scale||1,len=mesh.len*sc,wid=mesh.wid*sc,yaw=c.yaw+(c.effect?.skid||0);
        for(let i=0;i<pts.length;i++){
          if(carHitPoint(pts[i].x,pts[i].z,c.x,c.z,len,wid,yaw,.24)){
            hitCar={kind:'car',x:pts[i].x,z:pts[i].z,traffic:c,mesh};
            return;
          }
        }
      });
      if(hitCar)return hitCar;
    }
    // 2. 检测与旧版车流 G.cars 的碰撞
    for(const c of G.cars||[]){
      if(c.dead || Math.abs((c.deckY||0)-j.base)>=1.15)continue;
      const yaw=typeof CONTACT3!=='undefined'&&CONTACT3.carYaw?CONTACT3.carYaw(c):(Math.PI/2-(c.dir||0)*Math.PI/2);
      for(let i=0;i<pts.length;i++){
        if(carHitPoint(pts[i].x,pts[i].z,c.x/TILE,c.y/TILE,c.w/TILE,c.h/TILE,yaw,.24)){
          return {kind:'car',x:pts[i].x,z:pts[i].z,legacy:c};
        }
      }
    }
    // 3. 检测与事故残骸车（含当前任务抛锚车与停车场残骸）的碰撞
    for(const c of j.cars){
      if(!c || c.towed || c.tow)continue;
      const cy=c.deckY??c.base??0;
      if(Math.abs(cy-j.base)>=1.15)continue;
      const isPx=c.w!=null && c.h!=null;
      const wx=isPx?c.x/TILE:c.x,wz=isPx?c.y/TILE:c.z;
      const len=isPx?c.w/TILE:(c.len||3.2),wid=isPx?c.h/TILE:(c.wid||1.4);
      const yaw=(c.yaw??0)+(c.skid||0);
      for(let i=0;i<pts.length;i++){
        if(carHitPoint(pts[i].x,pts[i].z,wx,wz,len,wid,yaw,.22)){
          return {kind:'wreck',x:pts[i].x,z:pts[i].z,wreck:c};
        }
      }
    }
    if(typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.parkedWrecks){
      for(const w of CITYDAMAGE.parkedWrecks()){
        if(!w || w.towed || w.tow || w.scope!=='street' || Math.abs((w.base??0)-j.base)>=1.15)continue;
        for(let i=0;i<pts.length;i++){
          if(carHitPoint(pts[i].x,pts[i].z,w.x,w.z,w.len||3.2,w.wid||1.4,w.yaw||0,.22)){
            return {kind:'wreck',x:pts[i].x,z:pts[i].z,parkedWreck:w};
          }
        }
      }
    }
    // 4. 检测与其他救援任务的板车碰撞，避免多台板车互穿
    for(const other of jobs){
      if(other===j || !other.road || Math.abs(other.base-j.base)>=1.15)continue;
      const ot=G.t-other.at;
      const ow=flatbedWindow(other);
      const oActive=other.truckSkid?!other.truckSkid.exploded&&ot<ow.endT:(ot>=ow.arriveT&&ot<ow.endT);
      if(!oActive)continue;
      const olx=other.truckSkid?(other.truckSkid.curLx??0):0;
      const olz=other.truckSkid?(other.truckSkid.curLz??other.truckSkid.lz):(other.truckZ??truckLocalZ(ot,ow.arriveT,ow.leaveT,other.truckMaxZ));
      const oyaw=other.truckSkid?(other.truckSkid.curYaw??0):0;
      const oc=serviceWorldCenter(other,olx,olz,oyaw,TRUCK_SPEC);
      for(let i=0;i<pts.length;i++){
        if(carHitPoint(pts[i].x,pts[i].z,oc.x,oc.z,TRUCK_SPEC.len,TRUCK_SPEC.wid,oc.yaw,.22)){
          return {kind:'service',x:pts[i].x,z:pts[i].z};
        }
      }
    }
    // 5. 检测建筑墙体（跳过已坍塌废墟）、固定障碍物、停放车、高架护栏及海面边界
    if(elevated){
      if(Math.abs(lx)>2.35)return {kind:'wall',x:cx,z:cz};
      for(let i=0;i<pts.length;i++){
        if(typeof CITY3D!=='undefined' && CITY3D.bridgeAt && !CITY3D.bridgeAt(pts[i].x,pts[i].z)){
          return {kind:'wall',x:pts[i].x,z:pts[i].z};
        }
      }
    }else{
      const hasC3=typeof CONTACT3!=='undefined' && CONTACT3.ready && CONTACT3.vehicleBlocked;
      for(let i=0;i<pts.length;i++){
        if(ignoreStaticMask && ignoreStaticMask[i])continue;
        const px=pts[i].x,pz=pts[i].z;
        if(typeof CITY3D!=='undefined' && CITY3D.isSea?.(px,pz))return {kind:'sea',x:px,z:pz};
        const b=typeof CITY3D!=='undefined' && CITY3D.buildingAt?.(Math.floor(px),Math.floor(pz));
        if(b && !(typeof CITYBREACH!=='undefined' && CITYBREACH.ruined?.(b.id)))return {kind:'wall',x:px,z:pz};
        const hitStatic=hasC3 ? CONTACT3.vehicleBlocked(px*TILE,pz*TILE,10,1.85)
          : (typeof isBlockedAt==='function' && isBlockedAt(px*TILE,pz*TILE,10));
        if(hitStatic)return {kind:'wall',x:px,z:pz};
      }
    }
    return null;
  }
  function staticOverlapMask(j,lx,lz,localYaw,spec,elevated){
    if(elevated)return null;
    const {pts}=serviceHullPoints(j,lx,lz,localYaw,spec);
    const hasC3=typeof CONTACT3!=='undefined' && CONTACT3.ready && CONTACT3.vehicleBlocked;
    const mask=new Array(pts.length);
    for(let i=0;i<pts.length;i++){
      const px=pts[i].x,pz=pts[i].z;
      mask[i]=!!((typeof CITY3D!=='undefined' && CITY3D.buildingAt?.(Math.floor(px),Math.floor(pz))) ||
        (hasC3 ? CONTACT3.vehicleBlocked(px*TILE,pz*TILE,10,1.85) : (typeof isBlockedAt==='function' && isBlockedAt(px*TILE,pz*TILE,10))));
    }
    return mask;
  }
  function hitActorsDuringSkid(j,sk,spec,spdMeters){
    const c=serviceWorldCenter(j,sk.curLx,sk.curLz,sk.curYaw,spec);
    const wx=c.x*TILE,wy=c.z*TILE,lenPx=spec.len*TILE,widPx=spec.wid*TILE;
    const body={x:wx,y:wy,w:lenPx,h:widPx,deckY:j.base,yaw:c.yaw,speed:spdMeters*TILE,
      vx:Math.sin(c.yaw)*spdMeters*TILE,vy:Math.cos(c.yaw)*spdMeters*TILE,
      ratCrash:!!sk.ratCrash,slipT:1,crashed:false,kind:sk.kind};
    Evidence.attach(body,Evidence.of(sk));
    const roadNpcs=typeof PATROL3!=='undefined' && PATROL3.policeList
      ? (G.npcs||[]).concat(PATROL3.policeList()) : (G.npcs||[]);
    for(const n of roadNpcs){
      if(n.floor>0 || n.dead || n.launched || n.rail)continue;
      if(Math.abs((n.deckY??0)-j.base)>.55)continue;
      if(!carHitPoint(n.x/TILE,n.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.22))continue;
      if(typeof npcGetHitByCar==='function')npcGetHitByCar(n,body);
    }
    for(const cat of G.cats||[]){
      if(cat.floor!==0 || cat.dead || cat.inv>0)continue;
      if(Math.abs((cat.deckY??0)-j.base)>.55)continue;
      if(!carHitPoint(cat.x/TILE,cat.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.22))continue;
      if(typeof catGetHit==='function')catGetHit(cat,body);
    }
    for(const o of G.owners||[]){
      if(o.floor!==0 || o.state==='downed' || o.state==='sleep')continue;
      if(Math.abs((o.deckY??0)-j.base)>.55)continue;
      if(!carHitPoint(o.x/TILE,o.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.24))continue;
      if(typeof ownerGetHit==='function')ownerGetHit(o,body);
    }
    if(!G.over && !G.inHole && rat.inv<=0 && rat.hidden<=0 && spdMeters>2.2){
      const ratG=rat.deck?rat.deck.y:(typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(rat.x,rat.y)||0):0);
      const ratY=ratG+(rat.jumpY||0);
      if(Math.abs(ratG-j.base)<.55 && ratY<j.base+spec.roof-.25 &&
         carHitPoint(rat.x/TILE,rat.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.18)){
        if(rat.hero==='capybara' && typeof CITYPLAY!=='undefined' && CITYPLAY.launchCapybaraFromCar){
          CITYPLAY.launchCapybaraFromCar(sk,wx,wy,c.yaw,spdMeters,lenPx,widPx);
        }else if((rat.jumpY||0)<.14 && !(rat.jumpVy>.45)){
          const dx=rat.x/TILE-c.x,dz=rat.y/TILE-c.z;
          const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw);
          const lx=dx*cy-dz*sy,lz=dx*sy+dz*cy;
          if(Math.abs(Math.abs(lx)-.85)<.26 && (Math.abs(lz-2.2)<.5 || Math.abs(lz+1.7)<1.0)){
            ratDies('car');
          }
        }
      }
    }
  }
  function stopSkidVehicle(j,sk,spec,hit){
    sk.stopped=true;
    sk.hitObstacle=!!hit;
    sk.hitKind=hit?.kind||null;
    const ep=sk.endPos=jobWorld(j,sk.curLx,sk.curLz);
    sk.x=ep.x*TILE;sk.y=ep.z*TILE;
    sfx.carCrash();
    G.shake=Math.max(G.shake||0,hit?1.4:1.0);G.shakeT=Math.max(G.shakeT||0,.2);
    addNoise(hit?46:34,ep.x*TILE,ep.z*TILE);
    if(hit){
      if(hit.traffic && typeof CITYPLAY!=='undefined' && CITYPLAY.crashTraffic){
        Evidence.within(sk,()=>CITYPLAY.crashTraffic(hit.traffic,hit.mesh,!!sk.ratCrash,'car'));
      }
      if(hit.legacy && typeof crashCar==='function'){
        Evidence.within(sk,()=>{hit.legacy.ratCrash=!!(sk.ratCrash||hit.legacy.ratCrash);crashCar(hit.legacy,'car');});
      }
      if(hit.wreck && !hit.wreck.exploded && hit.wreck.w!=null && typeof crashCar==='function'){
        Evidence.within(sk,()=>crashCar(hit.wreck,'car'));
      }
      if(typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.area){
        Evidence.within(sk,()=>CITYDAMAGE.area(
          {x:hit.x,z:hit.z,base:j.base,y:j.base+.5,scope:'street'},2.35,!!sk.ratCrash,
          {facades:2,cars:true,guards:j.base>.55}));
      }
      if(typeof WRECK3!=='undefined'){
        WRECK3.scatter({x:hit.x,z:hit.z,base:j.base,y:j.base+.55,scope:'street'},'glass',14,1.3);
      }
    }
    sk.burning=sk.chili?rnd(1.0,1.45):rnd(1.4,2.0);
    const msg=hit ? ((hit.kind==='car'||hit.kind==='wreck'||hit.kind==='service')?spec.carCrashLabel:spec.crashLabel) : spec.fireLabel;
    addText(ep.x*TILE,ep.z*TILE-62,msg,'#ff8a3a',16);
    if(typeof WRECK3!=='undefined'){
      WRECK3.plume({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',1.65,1.45);
      WRECK3.scatter({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',14,1.3);
    }
    if(typeof TideFire!=='undefined'){
      Evidence.within(sk,()=>TideFire.light({x:ep.x,z:ep.z,base:j.base,scope:'street'},20,sk.ratCrash));
    }
  }
  function stepServiceSkid(j,sk,dt,spec){
    const dur=1.25;
    const prevT=sk.t;
    sk.t+=dt;
    if(!sk.stopped){
      const street=typeof CR3!=='undefined'&&CR3.rawPaving?(CR3.rawPaving(j.x,j.z)??0):0;
      const elevated=j.base>street+1.1;
      const u0=ease(prevT/dur),u1=ease(sk.t/dur);
      const goalLx=sk.side*spec.slideX;
      const goalLz=sk.lz+(sk.dirZ??(spec.isTruck?-1:1))*spec.slideZ;
      const goalYaw=sk.side*sk.spinYaw;
      const dLx=goalLx*(u1-u0),dLz=(goalLz-sk.lz)*(u1-u0),dYaw=goalYaw*(u1-u0);
      const distMove=Math.hypot(dLx,dLz);
      const steps=Math.max(1,Math.ceil(distMove/.24+Math.abs(dYaw)*spec.hl/.24));
      let collided=null;
      for(let s=1;s<=steps;s++){
        const candLx=sk.curLx+dLx/steps;
        const candLz=sk.curLz+dLz/steps;
        const candYaw=sk.curYaw+dYaw/steps;
        const movedFromStart=Math.hypot(candLx,candLz-sk.lz);
        const mask=movedFromStart<.45 ? sk.startMask : null;
        const hit=probeServiceCollision(j,sk,candLx,candLz,candYaw,spec,elevated,mask);
        if(hit){
          collided=hit;
          break;
        }
        sk.curLx=candLx;
        sk.curLz=candLz;
        sk.curYaw=candYaw;
      }
      sk.roll=-sk.side*.09*Math.sin(u1*Math.PI);
      const epNow=jobWorld(j,sk.curLx,sk.curLz);
      sk.x=epNow.x*TILE;sk.y=epNow.z*TILE;
      const spd=dt>0?distMove/dt:0;
      if(spd>1.5)hitActorsDuringSkid(j,sk,spec,spd);
      if(collided){
        stopSkidVehicle(j,sk,spec,collided);
      }else if(sk.t>=1.05){
        stopSkidVehicle(j,sk,spec,null);
      }
    }else if(sk.roll){
      // 撞停后车身侧倾迅速阻尼回落，不再穿模滑动
      sk.roll*=Math.exp(-8*dt);
      if(Math.abs(sk.roll)<.002)sk.roll=0;
    }
    tickSkidBurn(j,sk,dt,spec.blastLabel,spec.burnLabel,spec.blastR,spec.blastPow);
  }
  function stepFireTruck(j,dt){
    if(!j.road||!j.fire)return;
    if(!j.fireDispatched)dispatchFireEngine(j);
    if(j.fireDispatchMode!=='cl3')return;
    const fc=j.fireCar;
    const t=G.t-j.at;
    if(fc){
      if(fc.effect?.slipT>0&&!j.fireSlipped){
        j.fireSlipped=true;
        skiddedEngines++;
      }
      if(fc.effect?.crashed&&!j.fireFailed){
        j.fireFailed=true;
        if(!j.fireSlipped)skiddedEngines++;
      }
      const fj=fc.fireJob;
      if(fj){
        if(fj.wet)j.wet=true;
        if(fj.safe)j.safe=true;
        if(fj.state==='done')j.fireDone=true;
        if(j.truckZ==null&&fc.active&&(fj.state==='enroute'||fj.state==='spraying')&&t<30){
          const want=t+1.4;
          if(j.truckStartAt==null||j.truckStartAt<want)j.truckStartAt=want;
          const win=flatbedWindow(j);
          j.clearAt=Math.max(j.clearAt,j.at+win.endT);
          j.end=Math.max(j.end,j.clearAt+2);
        }
      }
    }
  }
  // 道路救援平板拖车（板车）同样受路面屎堆影响：极易打滑甩尾、丢下事故车，并很快液压油起火爆炸。
  function truckInView(j,z){
    const p=serviceWorldCenter(j,0,z,0,TRUCK_SPEC);
    return CL3.inView(p.x,p.z,j.base,4.2);
  }
  function stepTruck(j,dt){
    if(!j.road)return;
    const t=G.t-j.at;
    const {arriveT,leaveT,endT}=flatbedWindow(j);
    if(j.truckSkid){
      stepServiceSkid(j,j.truckSkid,dt,TRUCK_SPEC);
      return;
    }
    if(t>=endT && j.truckZ!=null && j.dockZ!=null){
      // Keep driving until the rear of the loaded truck leaves the camera.
      if(truckInView(j,j.truckZ)){
        j.exitDelay=(j.exitDelay||0)+t-endT+dt;
        j.clearAt=G.t+dt;j.end=Math.max(j.end,j.clearAt+1);
      }else{j.truckZ=null;return;}
    }else if(t<arriveT||t>=endT){j.truckZ=null;return;}
    let wantZ=truckLocalZ(t,arriveT,leaveT,j.truckMaxZ)+(j.dockZ==null?0:j.dockZ-3.4)+(j.exitDelay||0)*5;
    if(j.dockZ!=null && t<leaveT)wantZ=j.dockZ;
    if(j.dockZ==null && j.truckZ!=null)wantZ=Math.min(wantZ,j.truckZ);
    const prevZ=j.truckZ??wantZ;
    let curZ=wantZ;
    const street=typeof CR3!=='undefined'&&CR3.rawPaving?(CR3.rawPaving(j.x,j.z)??0):0;
    const elevated=j.base>street+1.1;
    // 正常进出场时同样探测前方车辆与障碍，遇堵暂停等待而不是直接车穿车/穿墙
    if(Math.abs(wantZ-prevZ)>.02){
      let stepZ=prevZ+Math.sign(wantZ-prevZ)*Math.min(Math.abs(wantZ-prevZ),Math.max(.35,dt*10));
      // A long tick must not skip over the winching position into the wreck.
      if(prevZ>7 && stepZ<6.95)stepZ=6.95;
      const hit=probeServiceCollision(j,null,0,stepZ,0,TRUCK_SPEC,elevated,null);
      if(hit && hit.kind!=='wreck')curZ=prevZ;
      else curZ=stepZ;
    }
    j.truckZ=curZ;
    j.truckPrevZ=curZ;
    if(!G.poops?.length||Math.abs(curZ-prevZ)<.02)return;
    const zMin=Math.min(prevZ,curZ)-3.0,zMax=Math.max(prevZ,curZ)+3.0;
    const yaw=j.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw);
    for(const p of G.poops){
      if(!p||p.debris||p.expired||p.flat||p.leak||(p.grip??0)<=0||p.floor!==0||p.rail)continue;
      if(G.pursuit&&!p.fromRat)continue;
      if(elevated?(p.deckY==null||Math.abs(p.deckY-j.base)>.46):(p.deckY!=null))continue;
      const dx=p.x/TILE-j.x,dz=p.y/TILE-j.z;
      const lx=dx*c-dz*s,lz=dx*s+dz*c;
      const pr=typeof poopRadius3==='function'?poopRadius3(p):(p.r||24)/TILE;
      if(Math.abs(lx)>1.55+pr||lz<zMin-pr||lz>zMax+pr)continue;
      p.flat=true;p.slipChance=0;p.grip=0;p.r*=.66;
      p.smear=clamp((p.smear||0)+.35,0,1);
      const hitLz=clamp(lz,Math.min(prevZ,curZ),Math.max(prevZ,curZ));
      const wp=jobWorld(j,0,hitLz);
      const side=Math.random()<.5?-1:1;
      const chili=p.type==='chili'||p.type==='chilmilk'||p.type==='hotfish';
      const dirZ=curZ>=prevZ?1:-1;
      for(const car of j.cars)car.tow=null;
      const sk=j.truckSkid={
        kind:'flatbed',isTruck:true,at:G.t,t:0,lz:hitLz,curLx:0,curLz:hitLz,curYaw:0,roll:0,dirZ,side,
        spinYaw:1.75+Math.random()*.8,
        startMask:staticOverlapMask(j,0,hitLz,0,TRUCK_SPEC,elevated),
        x:wp.x*TILE,y:wp.z*TILE,deckY:j.base,
        chili,stopped:false,burning:0,exploded:false,ratCrash:!!p.fromRat
      };
      skiddedTrucks++;
      const root=Evidence.of(p)||Evidence.active||Evidence.begin('drop','板车打滑',p,{x:wp.x,z:wp.z});
      Evidence.attach(sk,root);
      Evidence.within(root,()=>{
        G.carSlips=(G.carSlips||0)+1;
        questTick('carslip',1);
        const runnyK=.45+(p.runny||0)*1.25;
        const gain=Math.round(CFG.car.slipScore*runnyK*1.35);
        const fee=bookIncident('carSlips',gain,null,{asset:sk,source:p,at:{x:wp.x,z:wp.z,base:j.base}});
        popText(wp.x*TILE,wp.z*TILE-48,'板车打滑 '+fee,'#ff9a6a',26);
        addText(wp.x*TILE,wp.z*TILE-74,'救援板车打滑甩尾！车拖不走了！','#ffcf7a',16);
        ring(p.x,p.y,'#ffe0a0',8,120,.55);
        burst(p.x,p.y,14,'#e8d0a0',260);
        sfx.carSkid();
        G.shake=Math.max(G.shake,.85);G.shakeT=.16;
        addNoise(28,wp.x*TILE,wp.z*TILE);
        if(typeof WRECK3!=='undefined'){
          WRECK3.scatter({x:wp.x,z:wp.z,base:j.base,y:j.base+.45,scope:'street'},chili?'fire':'dust',14,1.35);
        }
      });
      break;
    }
  }
  function vehicle(fire){
    const group=new THREE.Group();
    const paint=[],trim=[],glass=[],lights=[],strobeA=[],strobeB=[];
    const V=THREE.Vector3,PI=Math.PI;
    const bodyCol=fire?'#d6261d':'#e88e14';
    const bodyDark=fire?'#a31a14':'#bc6a0d';
    const white='#f4f1e6',chrome='#c5cdd2',steel='#88939c',dark='#262c34',rubber='#1d2128',glassCol='#274252',brass='#d8a846';
    const box=(set,w,h,d,c,x,y,z,rx=0,ry=0,rz=0)=>RIG.addPart(set,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
    const bev=(set,w,h,d,r,c,x,y,z,rx=0,ry=0,rz=0)=>RIG.addPart(set,FORM3.bevel(w,h,d,r),c,x,y,z,rx,ry,rz);
    const cyl=(set,rt,rb,h,seg,c,x,y,z,rx=0,ry=0,rz=0)=>RIG.addPart(set,RIG.cylG(rt,rb,h,seg),c,x,y,z,rx,ry,rz);
    const seg=(set,p0,p1,r0,r1,c,n=8)=>RIG.addSeg(set,new V(...p0),new V(...p1),r0,r1,c,n);

    // 共用精细化商用重卡驾驶室（曲面车头、斜风挡、A/B柱、雨刮、双臂后视镜、镀铬格栅与保险杠）
    function buildCab(zFront,cabLen,wheelZ,wheelR){
      const zBack=zFront-cabLen,zMid=(zFront+zBack)*.5;
      const wCab=1.94,hw=wCab*.5;
      const belt=1.34,roof=2.14;
      // 下车身轮廓放样：前脸微弧、侧腰收肩、预留前轮拱开口
      const arch=wheelR*1.12;
      const zs=[zBack,zBack+.08,wheelZ-arch-.05,wheelZ+arch+.05,zFront-.12,zFront];
      for(let j=0;j<=8;j++)zs.push(wheelZ+Math.cos(j*PI/8)*arch);
      zs.sort((a,b)=>a-b);
      const rows=[];
      for(let i=0;i<zs.length;i++){
        const z=zs[i];
        if(i&&z-zs[i-1]<.004)continue;
        let bot=.42;
        const da=Math.abs(z-wheelZ);
        if(da<arch+.001)bot=Math.max(bot,wheelR+Math.sqrt(Math.max(0,arch*arch-da*da)));
        const nose=Math.max(0,(z-(zFront-.18))/.18);
        const top=belt-.05*nose*nose;
        const rw=hw*(1-.035*nose*nose);
        rows.push([z,rw,Math.max(.05,(top-bot)*.5),0,(top+bot)*.5]);
      }
      RIG.addPart(paint,FORM3.loft('z',rows,16,.24,(i,x,y)=>{
        const low=Math.max(0,-y),k=.98+.07*y-.22*low;
        return [k,k,k];
      }),bodyCol);

      // 上驾驶室（带圆角车顶、倾角前风挡与四柱框架）
      const upBack=zBack+.04,upFront=zFront-.05,topBack=zBack+.08,topFront=zFront-.24;
      bev(paint,wCab*.96,.09,cabLen-.12,.03,bodyCol,0,belt+.02,zMid);
      bev(paint,wCab*.93,.15,topFront-topBack+.14,.05,white,0,roof-.02,(topBack+topFront)*.5);
      bev(paint,wCab*.95,.08,topFront-topBack+.06,.025,bodyCol,0,roof-.09,(topBack+topFront)*.5);
      // 车顶前遮阳板
      bev(paint,wCab*.94,.07,.18,.02,bodyDark,0,roof-.12,topFront+.06,.24,0,0);
      // 驾驶室后围板
      bev(paint,wCab*.94,roof-belt-.06,.1,.02,bodyCol,0,(belt+roof)*.5-.02,upBack+.04);
      // 左右 A 柱、B 柱与后角柱
      const pillarH=roof-belt-.05;
      const aAngle=Math.atan2(upFront-topFront,pillarH);
      const aLen=Math.hypot(upFront-topFront,pillarH);
      for(const s of [-1,1]){
        bev(paint,.095,aLen,.11,.02,bodyCol,s*(hw-.065),(belt+roof)*.5-.02,(upFront+topFront)*.5,-aAngle,0,0);
        bev(trim,.05,aLen*.92,.04,.01,rubber,s*(hw-.105),(belt+roof)*.5-.02,(upFront+topFront)*.5+.025,-aAngle,0,0);
        bev(paint,.08,pillarH,.14,.02,bodyCol,s*(hw-.055),(belt+roof)*.5-.02,upBack+.08);
        if(fire){
          // 消防车双排座中柱（B 柱）
          bev(paint,.07,pillarH,.12,.015,bodyCol,s*(hw-.055),(belt+roof)*.5-.02,zMid+.06);
        }
        // 车窗玻璃（侧窗 + 门框胶条）
        const winL=upFront-upBack-.24,winZ=(upFront+upBack)*.5-.02;
        box(glass,.035,pillarH*.84,winL,glassCol,s*(hw-.055),(belt+roof)*.5-.03,winZ);
        box(trim,.045,.04,winL+.04,rubber,s*(hw-.048),belt+.045,winZ);
        box(trim,.045,.04,winL+.04,rubber,s*(hw-.048),roof-.11,winZ);
        // 门缝、门把手与反光腰线
        box(trim,.012,.76,.014,dark,s*(hw+.003),.94,zBack+.2);
        if(fire)box(trim,.012,.76,.014,dark,s*(hw+.003),.94,zMid+.06);
        bev(trim,.045,.04,.16,.01,chrome,s*(hw+.012),1.16,zFront-.72);
        if(fire)bev(trim,.045,.04,.16,.01,chrome,s*(hw+.012),1.16,zBack+.42);
        // 车身侧反光条
        box(trim,.022,.11,cabLen-.06,fire?white:'#ffd84d',s*(hw+.006),1.18,zMid);
        if(fire)box(trim,.024,.035,cabLen-.06,'#e8dc42',s*(hw+.009),1.11,zMid);
        // 轮拱圆滑黑色橡胶护眉（弧形连续管材）与上车踏板
        for(let k=0;k<8;k++){
          const a0=k*PI/8,a1=(k+1)*PI/8,ar=arch+.025;
          seg(trim,[s*(hw+.015),wheelR+Math.sin(a0)*ar,wheelZ+Math.cos(a0)*ar],
            [s*(hw+.015),wheelR+Math.sin(a1)*ar,wheelZ+Math.cos(a1)*ar],.038,.038,rubber,6);
        }
        box(trim,.16,.04,.44,steel,s*(hw-.05),.36,wheelZ-.62);
        box(trim,.04,.24,.04,rubber,s*(hw-.02),.46,wheelZ-.44);
        box(trim,.04,.24,.04,rubber,s*(hw-.02),.46,wheelZ-.8);
        // 重卡外摆双臂后视镜（主镜 + 下广角镜）
        const mz=zFront-.28;
        seg(trim,[s*(hw-.02),roof-.18,mz],[s*(hw+.17),roof-.18,mz+.05],.014,.014,dark,6);
        seg(trim,[s*(hw-.02),belt+.06,mz],[s*(hw+.17),belt+.08,mz+.05],.014,.014,dark,6);
        seg(trim,[s*(hw+.17),roof-.18,mz+.05],[s*(hw+.17),belt+.08,mz+.05],.015,.015,dark,6);
        bev(trim,.065,.34,.11,.015,dark,s*(hw+.17),belt+.39,mz+.05);
        box(glass,.012,.3,.085,chrome,s*(hw+.17),belt+.39,mz-.008);
        bev(trim,.06,.11,.095,.015,dark,s*(hw+.17),belt+.15,mz+.05);
        // 前风挡雨刮
        const wx=s*.32;
        seg(trim,[wx-.08,belt+.05,upFront+.015],[wx+.12,belt+.26,upFront-.04],.01,.008,rubber,5);
        seg(trim,[wx-.14,belt+.24,upFront-.038],[wx+.26,belt+.28,upFront-.045],.009,.009,rubber,5);
      }
      // 前风挡玻璃 + 橡胶密封框 + 中立柱
      box(glass,wCab*.84,aLen*.86,.04,glassCol,0,(belt+roof)*.5-.02,(upFront+topFront)*.5+.005,-aAngle,0,0);
      box(trim,.035,aLen*.88,.045,rubber,0,(belt+roof)*.5-.02,(upFront+topFront)*.5+.012,-aAngle,0,0);
      box(trim,wCab*.87,.05,.05,rubber,0,belt+.04,upFront+.01);
      box(trim,wCab*.86,.05,.05,rubber,0,roof-.11,topFront+.02);

      // 前脸格栅（镀铬外框 + 深色散热网 + 5 条水平亮条 + 车标）
      bev(trim,1.22,.46,.08,.025,chrome,0,.98,zFront+.01);
      box(trim,1.12,.38,.06,dark,0,.98,zFront+.03);
      for(let i=-2;i<=2;i++)box(trim,1.08,.028,.028,chrome,0,.98+i*.072,zFront+.055);
      bev(trim,.16,.12,.03,.015,fire?brass:chrome,0,1.04,zFront+.065);

      // 前重型保险杠 + 雾灯 + 拖车钩 + 车牌
      bev(trim,wCab+.08,.24,.18,.035,fire?chrome:dark,0,.52,zFront+.08);
      bev(trim,wCab+.02,.08,.05,.015,rubber,0,.43,zFront+.16);
      box(trim,.34,.1,.02,'#f2c94c',0,.53,zFront+.175);
      for(const s of [-1,1]){
        // 前大灯总成（深色灯碗 + 主近光 LED + 外侧琥珀转向灯）
        bev(trim,.36,.2,.08,.02,dark,s*.75,.86,zFront+.01);
        bev(lights,.23,.13,.04,.01,'#fff4d2',s*.71,.86,zFront+.045);
        bev(lights,.09,.13,.04,.01,'#ff9b24',s*.87,.86,zFront+.045);
        // 保险杠雾灯 + 拖车钩环
        bev(lights,.16,.08,.03,.01,'#ffe9b3',s*.72,.53,zFront+.165);
        bev(trim,.07,.07,.09,.015,steel,s*.46,.46,zFront+.15);
        // 车顶气喇叭（消防车镀铬双管，板车工作喇叭）
        if(fire){
          cyl(trim,.048,.02,.38,10,chrome,s*.52,roof+.07,zMid+.34,PI/2,0,0);
          cyl(trim,.024,.024,.06,8,dark,s*.52,roof+.02,zMid+.18);
        }
        // 前轮后橡胶挡泥板
        box(trim,.32,.36,.03,rubber,s*.86,.26,wheelZ-arch-.02);
      }
      // 车顶示廓灯（5 颗琥珀色示高灯）
      for(let i=-2;i<=2;i++)bev(lights,.075,.04,.05,.01,'#ffad2e',i*.26,roof+.04,topFront+.04);
      // 车头中网红蓝/琥珀频闪预警灯
      for(const s of [-1,1]){
        bev(s<0?strobeA:strobeB,.15,.065,.035,.008,fire?(s<0?'#ff2d22':'#288eff'):'#ffae1f',s*.34,.96,zFront+.065);
      }
      // 驾驶室后立式镀铬排气管（板车）或底盘低位镀铬排气尾管（消防车，避开中置泵房）
      if(!fire){
        cyl(trim,.052,.052,1.52,10,chrome,-.88,1.36,zBack-.08);
        cyl(trim,.078,.078,.78,10,steel,-.88,1.26,zBack-.08);
        cyl(trim,.052,.046,.16,10,chrome,-.88,2.15,zBack-.12,-.42,0,0);
      }else{
        cyl(trim,.045,.045,.34,10,chrome,.86,.32,.66,0,0,PI/2);
      }
    }

    const wheelSpecs=[];
    if(fire){
      // =====================================================
      // 消防车（重型主战泡沫水罐车：双排驾驶室 + 卷帘器材厢 + 泵房控制板 + 车顶云梯 + 车载水炮）
      // =====================================================
      const wR=.40;
      // 梯形钢梁底盘 + 储气罐/油箱
      box(trim,.86,.22,4.68,dark,0,.44,-.06);
      for(const s of [-1,1])box(trim,.12,.22,4.62,rubber,s*.42,.44,-.06);
      buildCab(2.32,1.74,1.48,wR);

      // 中部泵房控制区（驾驶室与器材厢之间）
      bev(trim,1.92,1.42,.44,.025,steel,0,1.22,.34);
      for(const s of [-1,1]){
        box(trim,.04,.94,.38,dark,s*.955,1.18,.34);
        // 压力表盘组
        for(let g=0;g<3;g++){
          cyl(trim,.046,.046,.02,10,white,s*.975,1.44,.22+g*.12,0,0,PI/2);
          cyl(trim,.054,.054,.014,10,chrome,s*.97,1.44,.22+g*.12,0,0,PI/2);
        }
        // 彩标阀门拉杆 + 黄铜水带接口
        const vCols=['#e53935','#2980b9','#f1c40f'];
        for(let v=0;v<3;v++){
          cyl(trim,.022,.022,.08,8,vCols[v],s*.985,1.22,.22+v*.12,0,0,PI/2);
          cyl(trim,.065,.065,.09,12,brass,s*.985,.92,.22+v*.12,0,0,PI/2);
        }
      }

      // 后部主消防器材厢（带圆角包边、顶部护栏槽与后轮拱切口）
      bev(paint,1.96,1.52,2.56,.04,bodyCol,0,1.27,-1.18);
      bev(paint,1.92,.14,2.54,.03,white,0,2.04,-1.18);
      // 车顶两侧水带槽护墙板与镀铬扶手
      for(const s of [-1,1]){
        bev(paint,.11,.18,2.5,.025,bodyCol,s*.90,2.14,-1.18);
        seg(trim,[s*.90,2.27,-2.35],[s*.90,2.27,.02],.018,.018,chrome,8);
        for(const pz of [-2.3,-.95,.0])cyl(trim,.016,.016,.1,6,chrome,s*.90,2.22,pz);
        // 器材厢顶部白/黄反光警示边线
        box(trim,.022,.11,2.52,white,s*.985,1.94,-1.18);
        box(trim,.024,.038,2.52,'#e8dc42',s*.988,1.86,-1.18);
        // 3 个凹嵌式铝合金卷帘门（前高厢、轮拱上浅厢、后高厢）
        const bays=[{z:-.28,len:.72,y0:.62,y1:1.78},{z:-1.44,len:1.02,y0:1.08,y1:1.78},{z:-2.18,len:.48,y0:.62,y1:1.78}];
        for(const b of bays){
          const bh=b.y1-b.y0,by=(b.y0+b.y1)*.5;
          box(trim,.035,bh+.06,b.len+.06,dark,s*.972,by,b.z);
          const slats=Math.max(4,Math.round(bh/.105));
          for(let k=0;k<slats;k++){
            const sy=b.y0+(k+.5)*bh/slats;
            box(trim,.03,bh/slats-.016,b.len,k%2?'#cfd6da':'#bac3c8',s*.985,sy,b.z);
          }
          // 卷帘底部镀铬拉杆把手
          bev(trim,.045,.032,b.len*.72,.008,chrome,s*.998,b.y0+.06,b.z);
        }
        // 后轮拱圆滑黑色橡胶护眉 + 橡胶挡泥板 + 下侧蹬车踏板
        for(let k=0;k<8;k++){
          const a0=k*PI/8,a1=(k+1)*PI/8,ar=.49;
          seg(trim,[s*.985,wR+Math.sin(a0)*ar,-1.44+Math.cos(a0)*ar],
            [s*.985,wR+Math.sin(a1)*ar,-1.44+Math.cos(a1)*ar],.038,.038,rubber,6);
        }
        box(trim,.46,.38,.03,rubber,s*.82,.26,-1.94);
        bev(trim,.16,.045,.82,.01,steel,s*.95,.51,-.28);
        // 侧面示廓灯
        for(const lz of [-2.25,-.28])bev(lights,.03,.05,.12,.008,lz<-1?'#ff3628':'#ffad2e',s*.99,.56,lz);
      }

      // 尾部防滑踏板、NFPA 红黄反光警示条、后卷帘、尾灯组与攀爬扶梯
      bev(trim,1.98,.12,.26,.02,steel,0,.53,-2.52);
      box(trim,1.72,.04,.04,rubber,0,.49,-2.65);
      // 尾部双色斜纹警示块
      for(let i=-3;i<=3;i++){
        box(trim,.22,.28,.025,i%2?'#e8dc42':bodyCol,i*.25,.76,-2.47);
      }
      // 后中卷帘门
      box(trim,.96,.98,.035,dark,0,1.44,-2.465);
      for(let k=0;k<8;k++)box(trim,.9,.095,.03,k%2?'#cfd6da':'#b8c1c6',0,1.02+k*.115,-2.475);
      bev(trim,.66,.032,.04,.008,chrome,0,.99,-2.49);
      // 右后部垂直登顶梯（避开外侧尾灯组）+ 左侧镀铬扶手
      for(const x of [.50,.70])seg(trim,[x,.62,-2.52],[x,2.12,-2.52],.016,.016,chrome,6);
      for(let k=0;k<6;k++)seg(trim,[.50,.78+k*.24,-2.52],[.70,.78+k*.24,-2.52],.014,.014,chrome,6);
      seg(trim,[-.88,.92,-2.51],[-.88,1.76,-2.51],.016,.016,chrome,6);
      for(const s of [-1,1]){
        // 后组合尾灯（红刹车 + 琥珀转向 + 白倒车）
        bev(trim,.15,.38,.05,.015,dark,s*.86,1.16,-2.47);
        box(lights,.10,.12,.03,'#ff2c24',s*.86,1.27,-2.495);
        box(lights,.10,.09,.03,'#ff9f24',s*.86,1.15,-2.495);
        box(lights,.10,.08,.03,'#f5f7fa',s*.86,1.05,-2.495);
        // 顶部后爆闪警示灯
        bev(s<0?strobeB:strobeA,.22,.09,.06,.015,s<0?'#ff2d22':'#ffae1f',s*.76,2.04,-2.48);
      }

      // 车顶伸缩铝合金救援云梯（双主梁 + 11 级防滑横档 + 固定支架）
      for(const x of [-.54,-.12]){
        bev(trim,.055,.11,2.64,.012,'#dce2e6',x,2.24,-1.08);
        bev(trim,.03,.05,2.58,.008,steel,x,2.31,-1.08);
      }
      for(let k=0;k<11;k++)cyl(trim,.018,.018,.42,8,chrome,-.33,2.24,-2.28+k*.235,0,0,PI/2);
      for(const bz of [-2.05,-.18])box(trim,.56,.08,.09,dark,-.33,2.14,bz);
      // 车顶右侧硬质吸水管
      cyl(trim,.085,.085,2.36,12,dark,.58,2.22,-1.15,PI/2,0,0);
      for(const cz of [-2.32,.02])cyl(trim,.098,.098,.11,12,brass,.58,2.22,cz,PI/2,0,0);

      // 车载高射水炮（底座法兰 + 竖管 + 旋转轭架 + 弯管 + 炮筒 + 黄铜喷嘴，喷口精确定位于 (0, 2.53, 1.57)）
      cyl(trim,.22,.26,.12,14,steel,0,2.13,.46);
      cyl(trim,.105,.115,.36,12,bodyCol,0,2.35,.46);
      bev(trim,.26,.16,.24,.03,dark,0,2.52,.46);
      cyl(trim,.065,.065,.28,10,chrome,.15,2.52,.46,0,0,PI/2); // 仰俯调节手轮轴
      RIG.addPart(trim,RIG.torusG(.11,.018,6,14),chrome,.25,2.52,.46,0,PI/2,0);
      cyl(trim,.088,.102,.96,14,bodyCol,0,2.53,.98,PI/2,0,0);
      cyl(trim,.102,.102,.08,12,chrome,0,2.53,.72,PI/2,0,0);
      cyl(trim,.068,.085,.18,12,brass,0,2.53,1.49,PI/2,0,0); // 喷嘴尖端 z = 1.49 + 0.08 = 1.57

      // 驾驶室顶部红白蓝多腔应急长排警灯条
      bev(trim,1.46,.07,.32,.02,dark,0,2.22,1.62);
      bev(trim,1.4,.04,.28,.01,chrome,0,2.25,1.62);
      bev(strobeA,.46,.14,.26,.025,'#ff2820',-.46,2.33,1.62);
      bev(strobeB,.46,.14,.26,.025,'#2688ff',.46,2.33,1.62);
      bev(strobeA,.22,.13,.24,.02,'#ffffff',0,2.33,1.62);
      bev(strobeB,.22,.13,.24,.02,'#ff3828',-.16,2.33,1.62);
      bev(strobeA,.22,.13,.24,.02,'#3498ff',.16,2.33,1.62);

      // 车轮配置：前单轮 + 后双联重卡轮
      wheelSpecs.push(
        {x:-.88,y:wR,z:1.48,R:wR,tire:.27},{x:.88,y:wR,z:1.48,R:wR,tire:.27},
        {x:-.94,y:wR,z:-1.44,R:wR,tire:.23},{x:-.67,y:wR,z:-1.44,R:wR,tire:.23},
        {x:.67,y:wR,z:-1.44,R:wR,tire:.23},{x:.94,y:wR,z:-1.44,R:wR,tire:.23}
      );
    }else{
      // =====================================================
      // 道路救援平板拖车（板车：精致商用驾驶室 + 液压清障大梁 + 龙门绞盘 + 防滑低平板 + 尾斜坡）
      // =====================================================
      const fR=.36,rR=.31;
      // 纵贯主钢梁底盘 + 横梁 + 液压推杆（举升/滑移机构）
      for(const s of [-1,1]){
        box(trim,.12,.22,6.2,dark,s*.42,.43,-.22);
        // 底盘下可见液压油缸（黑色缸筒 + 亮铬活塞杆）
        seg(trim,[s*.36,.44,-.85],[s*.36,.58,.42],.055,.055,dark,10);
        seg(trim,[s*.36,.52,-.22],[s*.36,.62,.92],.034,.034,chrome,8);
      }
      for(let k=0;k<6;k++)box(trim,.86,.12,.1,steel,0,.43,-2.8+k*.95);
      buildCab(3.04,1.66,2.24,fR);

      // 驾驶室与平板之间：底盘侧面工具箱（左）与圆筒柴油箱（右）+ 蓄电池箱
      bev(trim,.36,.42,.92,.025,steel,-.84,.48,.22);
      bev(trim,.03,.08,.18,.008,chrome,-1.03,.54,.22);
      cyl(trim,.19,.19,.86,14,chrome,.84,.45,.22,PI/2,0,0);
      for(const tz of [-.02,.46])cyl(trim,.205,.205,.045,14,dark,.84,.45,tz,PI/2,0,0);
      bev(trim,.32,.28,.48,.02,dark,.84,.44,-.48);

      // 加强型平板托盘（顶面精确保持在 y = 0.69，确保被拖事故车轮胎严丝合缝贴合板面）
      bev(trim,2.14,.09,4.58,.02,'#3c434c',0,.645,-1.22);
      // 两侧车轮防滑冲孔钢板滑道 + 交叉防滑筋条
      for(const s of [-1,1]){
        box(trim,.56,.02,4.46,'#56606b',s*.62,.696,-1.22);
        for(let n=0;n<14;n++){
          box(trim,.50,.016,.09,n%2?'#6b7682':'#333a42',s*.62,.705,-3.3+n*.32);
        }
        // 中央防滑花纹条
        box(trim,.64,.014,4.36,'#464e58',0,.695,-1.22);
        // 安全橙色平板侧护栏（带倒角、绑带孔与示廓灯）
        bev(paint,.1,.16,4.62,.02,bodyCol,s*1.08,.74,-1.22);
        box(trim,.02,.04,4.52,'#ffd84d',s*1.132,.74,-1.22);
        for(let k=0;k<6;k++){
          const pz=-3.15+k*.78;
          box(trim,.035,.06,.14,dark,s*1.13,.66,pz);
          if(k===0||k===3||k===5)bev(lights,.025,.045,.1,.008,k===0?'#ff3628':'#ffad2e',s*1.135,.74,pz);
        }
        // 双后桥上方低矮防溅裙板 + 橡胶挡泥板
        box(trim,.56,.06,2.12,rubber,s*.82,.60,-1.76);
        box(trim,.54,.30,.03,rubber,s*.82,.22,-2.66);
      }

      // 尾部低倾角登车斜板（rx 为负值：从平板后端 y=0.65, z=-3.50 平滑下斜落地至 y=0.18, z=-4.38）
      const rampAng=-.48;
      bev(trim,2.12,.08,1.02,.02,'#4c5560',0,.42,-3.94,rampAng,0,0);
      for(let n=0;n<4;n++){
        const u=(n+.5)/4;
        box(trim,1.88,.02,.08,'#6a7582',0,.64-.41*u,-3.53-.83*u,rampAng,0,0);
      }
      for(const s of [-1,1]){
        bev(paint,.09,.11,1.02,.018,bodyCol,s*1.06,.46,-3.94,rampAng,0,0);
        // 斜板尾部下滚轮（落地防刮）
        cyl(trim,.07,.07,.18,12,steel,s*.72,.13,-4.34,0,0,PI/2);
      }
      // 后防撞保险杠 + 嵌入式 LED 尾灯组 + 红白反光警示条 + 车牌
      bev(trim,1.98,.16,.14,.02,dark,0,.40,-3.46);
      for(let i=-3;i<=3;i++)box(trim,.22,.08,.025,i%2?white:'#e53935',i*.26,.40,-3.535);
      box(trim,.32,.1,.02,'#f2c94c',0,.34,-3.54);
      for(const s of [-1,1]){
        cyl(lights,.06,.06,.03,10,'#ff2c24',s*.82,.42,-3.535,PI/2,0,0);
        cyl(lights,.055,.055,.03,10,'#ff9f24',s*.68,.42,-3.535,PI/2,0,0);
        cyl(lights,.045,.045,.03,10,'#f4f7fa',s*.55,.42,-3.535,PI/2,0,0);
      }

      // 驾驶室后重型龙门防撞架（A 字斜撑 + 防护格栅 + 后射工作照明灯 + 顶置工程警灯条）
      bev(paint,1.92,.14,.2,.025,bodyCol,0,2.16,1.18);
      for(const s of [-1,1]){
        bev(paint,.15,1.42,.18,.025,bodyCol,s*.88,1.42,1.18,0,0,s*-.05);
        seg(trim,[s*.88,1.88,1.16],[s*.96,.78,.68],.045,.045,dark,8); // 向前倾力斜撑杆
        // 龙门侧挂链钩架
        for(let c=0;c<2;c++)cyl(trim,.022,.022,.14,8,chrome,s*.96,1.18+c*.2,1.12,PI/2,0,0);
        // 龙门朝后 LED 作业探照灯（照亮装载区）
        bev(trim,.18,.12,.1,.018,dark,s*.58,2.02,1.08);
        bev(lights,.14,.08,.03,.01,'#fff6dc',s*.58,2.02,1.025);
      }
      // 防护横梁与护网竖条
      for(let k=0;k<4;k++)box(trim,1.64,.045,.045,dark,0,1.44+k*.17,1.18);
      for(let i=-3;i<=3;i++)box(trim,.035,.64,.035,dark,i*.22,1.70,1.18);

      // 电动液压牵引绞盘（低矮布置于平板最前端 z = 0.96，不遮挡被拖车头）
      bev(trim,.86,.08,.36,.015,dark,0,.74,.96);
      for(const s of [-1,1])bev(trim,.09,.28,.3,.015,steel,s*.36,.88,.96);
      cyl(trim,.115,.115,.62,14,'#5a6470',0,.89,.96,0,0,PI/2); // 钢丝绳卷筒
      for(let w=0;w<9;w++)cyl(trim,.123,.123,.024,14,chrome,-.24+w*.06,.89,.96,0,0,PI/2);
      cyl(trim,.105,.105,.24,12,dark,.50,.89,.96,0,0,PI/2); // 液压马达
      bev(trim,.32,.08,.08,.015,chrome,0,.80,.78); // 导绳滚轮口
      seg(trim,[0,.80,.76],[0,.74,.32],.014,.014,chrome,6); // 牵引钢缆与红色拖钩
      bev(paint,.09,.06,.16,.015,'#d93829',0,.74,.25);

      // 龙门顶置全宽工程琥珀爆闪警灯条
      bev(trim,1.56,.07,.3,.02,dark,0,2.26,1.18);
      bev(strobeA,.46,.14,.24,.025,'#ffae19',-.48,2.36,1.18);
      bev(strobeB,.46,.14,.24,.025,'#ff8c12',.48,2.36,1.18);
      bev(strobeA,.28,.13,.22,.02,'#ffe480',0,2.36,1.18);
      bev(strobeB,.22,.13,.22,.02,'#ffaa18',-.18,2.36,1.18);
      bev(strobeA,.22,.13,.22,.02,'#ffaa18',.18,2.36,1.18);

      // 车轮配置：前重卡轮 + 后双桥低扁平并装轮（严格低于平板底面，零穿模）
      wheelSpecs.push(
        {x:-.88,y:fR,z:2.24,R:fR,tire:.26},{x:.88,y:fR,z:2.24,R:fR,tire:.26},
        {x:-.94,y:rR,z:-1.24,R:rR,tire:.22},{x:-.68,y:rR,z:-1.24,R:rR,tire:.22},
        {x:.68,y:rR,z:-1.24,R:rR,tire:.22},{x:.94,y:rR,z:-1.24,R:rR,tire:.22},
        {x:-.94,y:rR,z:-2.26,R:rR,tire:.22},{x:-.68,y:rR,z:-2.26,R:rR,tire:.22},
        {x:.68,y:rR,z:-2.26,R:rR,tire:.22},{x:.94,y:rR,z:-2.26,R:rR,tire:.22}
      );
    }

    for(const part of trim){
      if(part.c===rubber||part.c===dark)part.finish=SURFACE3.codes.rubber;
    }
    const paintMesh=RIG.meshOf(paint,RIG.matGloss());
    const trimMesh=new THREE.Mesh(A3.bakeTrim(trim,glass),A3.vehicleFinish());
    trimMesh.castShadow=trimMesh.receiveShadow=true;
    const lightMesh=new THREE.Mesh(RIG.bake(lights),RIG.matGlow());
    lightMesh.castShadow=false;
    const beacon=new THREE.Mesh(RIG.bake(strobeA),RIG.matGlow());
    beacon.castShadow=false;
    const beaconB=new THREE.Mesh(RIG.bake(strobeB),RIG.matGlow());
    beaconB.castShadow=false;

    const wheelMesh=new THREE.InstancedMesh(A3.roadWheel(true),A3.vehicleFinish(),wheelSpecs.length);
    wheelMesh.castShadow=wheelMesh.receiveShadow=true;
    wheelMesh.frustumCulled=false;
    wheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const wm=new THREE.Matrix4(),ws=new THREE.Vector3();
    function spinWheels(roll){
      for(let i=0;i<wheelSpecs.length;i++){
        const w=wheelSpecs[i];
        ws.set(w.tire,w.R,w.R);
        wm.makeRotationX(roll*(.38/w.R)).scale(ws);
        wm.setPosition(w.x,w.y,w.z);
        wheelMesh.setMatrixAt(i,wm);
      }
      wheelMesh.instanceMatrix.needsUpdate=true;
    }
    spinWheels(0);
    group.add(paintMesh,trimMesh,lightMesh,beacon,beaconB,wheelMesh);
    return {group,beacon,beaconB,spinWheels,roll:0,lastZ:null,model:{paintMesh,trimMesh,len:TRUCK_SPEC.len,wid:TRUCK_SPEC.wid}};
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
    const truck=vehicle(false);
    const water=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshBasicMaterial({color:0xbdeaff}),32);
    water.frustumCulled=false;
    group.add(truck.group,water);
    return {group,barrier,worker,lamp,truck,water,matrix:new THREE.Matrix4()};
  }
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
    if(!CL3.inView(n.x/TILE,n.y/TILE,j.base))return false;
    if(dt<=0)return true;
    const x=n.x,y=n.y;
    n.state='walk';
    n.vx=Math.cos(n.ang)*68;n.vy=Math.sin(n.ang)*68;
    n.x+=n.vx*dt;n.y+=n.vy*dt;
    resolveTile(n,11,x,y);
    if(Math.hypot(n.x-x,n.y-y)<24*dt)n.ang+=Math.PI*.5;
    return true;
  }
  function stepWorker(j,dt){
    const win=j.road?flatbedWindow(j):null;
    const t=G.t-j.at,start=j.road?(win.arriveT+6):2,leave=j.road?(win.leaveT-4):j.fixAt-j.at;
    if(!j.road&&t>=leave+4){walkAway(j);return;}
    if(j.road&&(j.truckSkid||j.swept||j.boarded||j.truckZ==null||j.truckZ>7)){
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
      const street=CR3.rawPaving(j.x,j.z)??0;
      j.worker=Object.assign(n,{x,y,serviceCrew:true,persona:NPC_PERSONAS.clean,
        carries:false,look:{top:'reflective'},deckY:j.base>street+1.1?j.base:null});
    }
    const n=j.worker;
    if(returning && n.state!=='slip' && (n.boarding || Math.hypot(x-n.x,y-n.y)<.48*TILE)){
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
        npcSlide(n,dt,n.x,n.y);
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
      if(typeof resolveTile==='function')resolveTile(n,11,ox,oy);
      n.recovering=Math.hypot(x-n.x,y-n.y)>4 && Math.hypot(n.x-ox,n.y-oy)>.15;
    }else if(typeof npcAvoidFire==='function' && npcAvoidFire(n,dt)){
      const ox=n.x,oy=n.y;
      n.x+=n.vx*dt;n.y+=n.vy*dt;
      if(typeof resolveTile==='function')resolveTile(n,11,ox,oy);
    }else{
      const ox=n.x,oy=n.y;
      const d=Math.hypot(x-ox,y-oy);
      if(d>4){
        const step=Math.min(d,(returning?102:72)*dt);
        n.x=ox+(x-ox)/d*step; n.y=oy+(y-oy)/d*step;
        if(typeof resolveTile==='function')resolveTile(n,11,ox,oy);
      }
      n.state=walk>0?'walk':'mop';
      n.ang=returning?Math.atan2(y-oy,x-ox):(t>=leave?Math.PI/2:walk>0?-Math.PI/2:Math.PI)-yaw;
      n.vx=Math.cos(n.ang)*(walk>0?48:0);n.vy=Math.sin(n.ang)*(walk>0?48:0);
    }
    npcSlipCheck(n,dt);
  }
  function draw(j,i,dt){
    const c=crews[i]??=makeCrew(i),t=G.t-j.at;
    c.group.position.set(j.x,j.base+.017,j.z);
    c.group.rotation.y=j.yaw||0;
    c.group.visible=true;
    const {truck,water,worker,barrier}=c;
    const needFire=j.road&&j.fire;
    const win=flatbedWindow(j);
    const {arriveT,leaveT,endT}=win;
    if(j.truckSkid){
      const sk=j.truckSkid;
      truck.group.visible=j.road&&!sk.exploded&&t<endT;
      truck.group.position.set(sk.curLx??0,0,sk.curLz??sk.lz);
      truck.group.rotation.set(0,sk.curYaw??0,sk.roll??0);
    }else{
      truck.group.visible=j.road&&t>=arriveT&&t<endT;
      const lz=j.truckZ??truckLocalZ(t,arriveT,leaveT,j.truckMaxZ);
      const tp=serviceWorldCenter(j,0,lz,0,TRUCK_SPEC);
      const street=typeof CR3!=='undefined'&&CR3.rawPaving?(CR3.rawPaving(j.x,j.z)??0):0;
      const elevated=j.base>street+1.1;
      const ty=!elevated&&typeof CR3!=='undefined'&&CR3.pavingYAt?(CR3.pavingYAt(tp.x,tp.z)??j.base):j.base;
      truck.group.position.set(0,ty-j.base,lz);
      truck.group.rotation.set(0,0,0);
    }
    const truckOn=!j.truckSkid?.exploded;
    const tPhase=(t*3.8)%1;
    truck.beacon.visible=truckOn && tPhase<.52;
    if(truck.beaconB)truck.beaconB.visible=truckOn && tPhase>=.48;
    if(truck.group.visible && truck.spinWheels){
      const tz=truck.group.position.z;
      if(truck.lastZ!=null){
        const dz=tz-truck.lastZ;
        if(Math.abs(dz)>.0005 && Math.abs(dz)<8){
          truck.roll+=dz/.36;
          truck.spinWheels(truck.roll);
        }
      }
      truck.lastZ=tz;
    }else truck.lastZ=null;
    const fc=j.fireCar;
    const spraying=!!(needFire&&fc&&fc.active&&fc.fireJob&&fc.fireJob.state==='spraying'&&fc.fireJob.spraying&&!fc.effect?.crashed&&!fc.effect?.slipT);
    water.visible=spraying;
    if(spraying){
      const sc=fc.scale||1;
      const spec=typeof A3!=='undefined'&&A3.fleet?.fireTruck?A3.fleet.fireTruck:{len:4.42,wid:1.36};
      const nozY=spec.wid*1.59*sc,nozZ=spec.len*.27*sc;
      const fSin=Math.sin(fc.yaw),fCos=Math.cos(fc.yaw);
      const wx0=fc.x+fSin*nozZ,wy0=fc.y+nozY,wz0=fc.z+fCos*nozZ;
      const jYaw=j.yaw||0,jSin=Math.sin(jYaw),jCos=Math.cos(jYaw);
      const dx0=wx0-j.x,dz0=wz0-j.z;
      const p0x=dx0*jCos-dz0*jSin,p0y=wy0-(j.base+.017),p0z=dx0*jSin+dz0*jCos;
      const p1x=0,p1y=.45,p1z=0;
      const distArc=Math.hypot(p1x-p0x,p1z-p0z);
      const arcH=Math.min(2.6,Math.max(.85,distArc*.22));
      const invLen=1/Math.max(.01,distArc);
      const perpX=-(p1z-p0z)*invLen,perpZ=(p1x-p0x)*invLen;
      for(let k=0;k<32;k++){
        const u=(k/32+t*1.8)%1,r=.08+.075*u;
        const sweep=(Math.sin(t*3.2)*.55+.13*Math.sin(k*8))*u;
        c.matrix.makeScale(r,r,r*1.6);
        c.matrix.setPosition(
          p0x+(p1x-p0x)*u+perpX*sweep,
          p0y+(p1y-p0y)*u+4*arcH*u*(1-u),
          p0z+(p1z-p0z)*u+perpZ*sweep
        );
        water.setMatrixAt(k,c.matrix);
      }
      water.instanceMatrix.needsUpdate=true;
    }
    const n=j.worker;
    worker.group.visible=!!n;
    const barStart=arriveT+6,barEnd=leaveT;
    barrier.visible=j.road&&t>barStart&&t<barEnd;
    barrier.scale.setScalar(Math.min(ease(t-barStart),ease(barEnd-t)));
    c.lamp.visible=(t*2)%1<.57;
    if(!worker.group.visible)return;
    const yaw=j.yaw||0,dx=n.x/TILE-j.x,dz=n.y/TILE-j.z;
    const ground=n.deckY??CITY3D.walkHeightAt(n.x/TILE,n.y/TILE)??j.base;
    worker.group.position.set(dx*Math.cos(yaw)-dz*Math.sin(yaw),ground-j.base,dx*Math.sin(yaw)+dz*Math.cos(yaw));
    if(n.boarding)worker.group.position.y+=.46*ease(n.boarding);
    worker.group.rotation.y=Math.PI/2-n.ang-yaw;
    worker.update(n,dt);
  }
  // A blocked truck cannot winch a wreck from across the street. Re-dispatch
  // on the longest free stretch beside the incident instead of advancing load time.
  function retryApproach(j,t){
    // Let a visible truck wait in place and keep probing the same lane.
    // Only replace an approach when both ends of the change are out of view.
    const original=j.yaw;
    const keepTruck=()=>{
      j.yaw=original;
      j.truckStartAt=t-6;
      j.clearAt=j.at+flatbedWindow(j).endT;
      j.end=Math.max(j.end,j.clearAt+1);
    };
    if(j.truckZ!=null && truckInView(j,j.truckZ))return keepTruck();
    const elevated=j.base>(CR3.rawPaving(j.x,j.z)??0)+1.1;
    let best=0,yaw=original;
    for(const offset of elevated?[0,Math.PI]:[0,Math.PI,Math.PI/2,-Math.PI/2]){
      j.yaw=original+offset;
      for(let z=6.5;z<=24;z+=1.5){
        const hit=probeServiceCollision(j,null,0,z,0,TRUCK_SPEC,elevated,null);
        if(hit&&hit.kind!=='wreck')break;
        if(z>best){best=z;yaw=j.yaw;}
      }
    }
    j.yaw=yaw;
    if(j.truckZ!=null && (!best || truckInView(j,best)))return keepTruck();
    walkAway(j);j.boarded=false;j.exitDelay=0;j.dockZ=null;
    j.truckZ=null;
    j.truckStartAt=t+1;
    j.truckMaxZ=best?best-3.4:j.truckMaxZ;
    j.clearAt=j.at+flatbedWindow(j).endT;
    j.end=Math.max(j.end,j.clearAt+1);
  }
  function service(j,dt){
    const t=G.t-j.at;
    const activeFire=hasFire(j.x,j.z,j.base)||j.cars.some(c=>c.burning>0||c.exploded);
    stepTruck(j,dt);
    if(!j.fire){
      // 无火小事故（打滑抛锚等）直接由平板拖车清场；若中途突发二次起火或爆炸（且板车未在燃烧倒计时中），升级呼叫消防车。
      if(t<16&&activeFire&&(!j.truckSkid||j.truckSkid.exploded)){escalateFire(j);return;}
    }else stepFireTruck(j,dt);
    if(j.fire && j.fireDispatchMode==='headless'){
      if(t>=6.5&&!j.wet){
        j.wet=true;TideFire.douse(j.x,j.base,j.z,2.3,'street');
      }
      if(t>=10&&!j.safe){
        j.safe=true;TideFire.douse(j.x,j.base,j.z,5,'street');
      }
      if(t>=12&&t<30&&hasFire(j.x,j.z,j.base)){
        escalateFire(j);
        return;
      }
    }
    if(j.truckSkid)return;
    const {loadT,endT}=flatbedWindow(j);
    if(t<loadT)return;
    const pending=j.cars.some(c=>!c.lost&&!c.towed&&!c.tow);
    if(pending && (j.truckZ==null || j.truckZ>7)){
      retryApproach(j,t);
      return;
    }
    if(j.truckZ!=null){
      j.dockZ??=j.truckZ;
      const load=ease((t-loadT)/4);
      for(const c of j.cars){
        if(c.lost||c.towed||c.burning>0&&!c.exploded&&t<45)continue;
        const progress=Math.max(load,c.tow?.align??0);
        const d=(j.truckZ-1.5)*progress;
        c.tow={x:d*Math.sin(j.yaw),z:d*Math.cos(j.yaw),lift:.68*progress,yaw:j.yaw,align:progress};
      }
    }
    if(t>=endT)removeWrecks(j);
  }
  function update(dt){
    let count=0;
    if(typeof CONTACT3!=='undefined' && CONTACT3.beginService)CONTACT3.beginService();
    if(outdoor()&&!G.over&&G3.started){
      if(dt>0)for(const [car,p] of waiting){
        if(jobs.length>=24)break;
        waiting.delete(car);
        dispatch(p.x,p.z,p.base,true,car,null,p.fire);
      }
      for(let i=jobs.length-1;i>=0;i--){
        const j=jobs[i],d=Math.hypot(j.x-rat.x/TILE,j.z-rat.y/TILE);
        if(j.road&&RoadDamage.gap(j.x,j.z,j.base)){
          for(const car of j.cars)car.responding=false;
          walkAway(j);jobs.splice(i,1);continue;
        }
        if(dt>0){
          if(d<26)evacuate(j);
          if(d<40||j.worker)stepWorker(j,dt);
          if(j.road&&!j.swept)service(j,dt);
          if(j.props.length&&G.t>=j.fixAt&&j.worker?.state!=='slip'&&!j.worker?.recovering)repair(j);
          if(j.end<=G.t){
            for(const car of j.cars){
              car.tow=null;car.responding=false;
              if(!car.towed&&!car.lost)waiting.set(car,{x:j.x,z:j.z,base:j.base,fire:car.burning>0});
            }
            walkAway(j);jobs.splice(i,1);continue;
          }
        }
        if((d<40||j.worker||j.exitDelay||(j.truckZ!=null&&truckInView(j,j.truckZ)))&&(G.t>j.at+1||j.truckZ!=null)){
          draw(j,count++,dt);
        }
        // 为可见/打滑中的板车登记实体碰撞盒（消防车已由 CL3.writeCars -> CONTACT3.car 统一登记）
        if(j.road && d<28 && typeof CONTACT3!=='undefined' && CONTACT3.serviceVehicle){
          const t=G.t-j.at;
          const {arriveT,leaveT,endT}=flatbedWindow(j);
          if(j.truckSkid?!j.truckSkid.exploded&&t<endT:(t>=arriveT&&t<endT)){
            const lx=j.truckSkid?(j.truckSkid.curLx??0):0;
            const lz=j.truckSkid?(j.truckSkid.curLz??j.truckSkid.lz):(j.truckZ??truckLocalZ(t,arriveT,leaveT,j.truckMaxZ));
            const lyaw=j.truckSkid?(j.truckSkid.curYaw??0):0;
            const tc=serviceWorldCenter(j,lx,lz,lyaw,TRUCK_SPEC);
            CONTACT3.serviceVehicle(tc.x,tc.z,j.base,TRUCK_SPEC.wid,TRUCK_SPEC.len,tc.yaw,TRUCK_SPEC.roof);
          }
        }
      }
      for(let i=leaving.length-1;i>=0;i--){
        if(stepLeaving(leaving[i],dt))draw(leaving[i],count++,dt);
        else leaving.splice(i,1);
      }
    }
    for(let i=count;i<crews.length;i++)crews[i].group.visible=false;
  }
  return {reset,crash,fixture,obstruction,blocks,update,stats:()=>({jobs:jobs.length,cleared,fixed,evacuated,skiddedEngines,skiddedTrucks,explodedResponse,
    fireJobs:jobs.filter(j=>j.road&&j.fire).length,
    flatbedJobs:jobs.filter(j=>j.road&&!j.fire).length,
    engineSkids:jobs.filter(j=>!!(j.fireSlipped||j.fireFailed||j.fireCar?.effect?.crashed||(j.fireCar?.effect?.slipT>0))).length,
    truckSkids:jobs.filter(j=>!!j.truckSkid).length,
    fireTrucks:jobs.map(j=>j.fireCar?{active:j.fireCar.active,x:j.fireCar.x,y:j.fireCar.y,z:j.fireCar.z,yaw:j.fireCar.yaw,speed:j.fireCar.speed,mode:j.fireCar.mode,state:j.fireCar.fireJob?.state||(j.fireDone?'done':'free'),crashed:!!j.fireCar.effect?.crashed,slipT:j.fireCar.effect?.slipT||0}:null),
    skidStates:jobs.map(j=>({
      truck:j.truckSkid?{curLx:j.truckSkid.curLx,curLz:j.truckSkid.curLz,curYaw:j.truckSkid.curYaw,stopped:j.truckSkid.stopped,hitObstacle:j.truckSkid.hitObstacle,hitKind:j.truckSkid.hitKind,endPos:j.truckSkid.endPos}:null,
      engine:j.fireCar?{x:j.fireCar.x,z:j.fireCar.z,yaw:j.fireCar.yaw,crashed:!!j.fireCar.effect?.crashed,slipT:j.fireCar.effect?.slipT||0}:null
    })),
    workers:jobs.filter(j=>j.worker).length,walkingAway:leaving.length,boarding:jobs.filter(j=>j.worker?.boarding).length,boarded:jobs.filter(j=>j.boarded).length,
    slipping:jobs.filter(j=>j.worker?.state==='slip').length})};
})();
