const Response3=(()=>{
  const {TRUCK_SPEC}=Flatbed;
  const {elevatedAt,surface}=VehicleRoad;
  const world={
    elevatedAt,scene:()=>R3.scene,walkHeightAt:VehicleRoad.street,
    surface,footprint:FlatbedModel.footprint,
    started:()=>G3.started,outdoor,
    gap:(...args)=>RoadDamage.gap(...args),
    hasFire:(x,z,base)=>TideFire.hotAt(x,base,z,'street',3.1),
    water:(x,z)=>CITY3D.isSea(x,z),
    hasDeck(x,z,base){
      const bridge=CITY3D.bridgeAt(x,z);
      const y=CITYDECK.below(x,z,base+2)?.y??bridge?.roadY(bridge.along(x,z));
      return y!=null&&!RoadCuts.gap(x,z,y);
    },
    travel:CONTACT3.vehicleTravel,remember:CONTACT3.remember,
    addVehicle:WorldManager.addVehicle,removeVehicle:WorldManager.removeVehicle,
    road:isRoadPoint,sanctuary:TIDE_SITE.sanctuary,
    visible:(...args)=>CL3.inView(...args),
    nearCars:(...args)=>CL3.nearCars(...args),
    callFireTruck:(...args)=>CL3.callFireTruck(...args),
    parkedWrecks:()=>CITYDAMAGE.parkedWrecks(),
    safety:NpcSafety,slide:npcSlide,avoidFire:npcAvoidFire,slipCheck:npcSlipCheck
  };
  const {dispatch,...service}=recoveryJobs(world,{
    repair,skid,hitActorsDuringSkid,stopSkidVehicle,retire,relocate:TrafficContact.relocate,
    damage:TrafficContact.updateVehicleDamage,tickCrash:tickCrashedCar,
    douse:(...args)=>TideFire.douse(...args),panic:npcPanic,
    draw:(job,i)=>RecoveryView.draw(job,i,world),
    drawWorker:(n,i,dt)=>RecoveryView.drawWorker(n,i,dt,world),hide:RecoveryView.hide,
    beginService:()=>CONTACT3.vehicles.beginService(),
    solid:(truck,cargo)=>CONTACT3.vehicles.serviceVehicle(truck,TRUCK_SPEC,cargo)
  });
  const repairable=/^(streetlamp|trafficlight|wayfinding|crosswalkSign|parkingMeter|busStop|taxiStand|gardenLamp|lotLamp|cornerLamp|bench|trashBin|bollard|streetBin|planter|hydrant|lamp|signpost)$/i;
  function outdoor(){
    return !G.inBuilding&&!G.floor&&!BAYRAIL.active();
  }
  function fixture(o,p){
    if(o.family!=='props'||!o.box||!o.indexed||!repairable.test(o.type)||!o.fragments?.length||o._hidden||o.wreckKey||o.core)return;
    dispatch(p.x,p.z,p.base||0,false,null,o);
  }
  function obstruction(p){
    if(p.scope==='street'&&!G.inBuilding&&!G.floor)
      return dispatch(p.x,p.z,p.base||0,true,p.wreck,null,!!(p.fire||p.wreck?.exploded));
  }
  function repair(j){
    let fixed=0;
    // Do not trap a body inside the part that is about to be restored.
    for(let i=j.props.length-1;i>=0;i--){
      const o=j.props[i],b=o.box;
      const inside=a=>!a.dead&&!a.floor&&!a.rail&&Math.abs((a.deckY||0)-j.base)<.65&&
        a.x/TILE>b.x0-.55&&a.x/TILE<b.x1+.55&&a.y/TILE>b.z0-.55&&a.y/TILE<b.z1+.55;
      if(inside(rat)||G.npcs.some(inside)||G.cats.some(inside)||G.owners.some(inside)||G.pursuit?.units?.some(inside))continue;
      if(CITYPARTS.repair(o)){
        // One original asset per round. Replacements cannot be farmed for claims.
        o.core=true;fixed++;TideDynamics.invalidate();
        if(/^trafficlight$/i.test(o.type)){
          CL3.restoreSignal((b.x0+b.x1)/2,(b.z0+b.z1)/2,15);
        }
      }
      j.props.splice(i,1);
    }
    if(j.props.length){j.fixAt=G.t+1;j.end=Math.max(j.end,j.fixAt+8);}
    return fixed;
  }
  function retire(v){
    CITYDAMAGE.serviceWreck({...v.pose.center,model:RecoveryView.truckModel(),base:v.deckY,
      len:TRUCK_SPEC.len,wid:TRUCK_SPEC.wid},v.ratCrash,v.exploded);
  }
  function hitActorsDuringSkid(v){
    const at={scope:'street',base:v.deckY};
    const hit=(a,r)=>NpcSafety.sameLevel(a,at,.55)&&carOverPoint(v,a.x,a.y,r*TILE,a);
    for(const list of [G.npcs,PATROL3.policeList()])for(const n of list){
      if(!n.dead&&!n.launched&&hit(n,.22))npcGetHitByCar(n,v);
    }
    for(const cat of G.cats){
      if(!cat.dead&&!(cat.inv>0)&&hit(cat,.22))catGetHit(cat,v);
    }
    for(const o of G.owners){
      if(o.state!=='downed'&&o.state!=='sleep'&&hit(o,.24))ownerGetHit(o,v);
    }
    if(G.over||G.inHole||rat.inv>0||rat.hidden>0||v.speed<=CONTACT3.CAR_SAFE_SPEED*TILE||rat.ride?.car===v)return;
    const base=playerGround();
    if(Math.abs(base-v.deckY)>=.55||base+rat.jumpY>=v.deckY+TRUCK_SPEC.roof-.25||
       !carOverPoint(v,rat.x,rat.y,.18*TILE))return;
    if(rat.hero==='capybara'){
      TrafficContact.launchCapybaraFromCar(v,v.x,v.y,v.yaw,v.speed/TILE,v.w,v.h);
    }else if(rat.jumpY<.14&&rat.jumpVy<=.45&&
      CONTACT3.carWheelHit(v,rat,v.x,v.y,v.w,v.h,v.yaw,TRUCK_SPEC.tires))ratDies('car');
  }
  function stopSkidVehicle(v,hit){
    Evidence.within(v,()=>{
      if(hit?.traffic)TrafficContact.crashTraffic(hit.traffic,hit.mesh,!!v.ratCrash,'car');
      const other=hit?.vehicle||(hit?.wreck?.w?hit.wreck:null);
      if(other&&!other.exploded){
        other.ratCrash||=v.ratCrash;
        crashCar(other,'car');
      }
      const collision=hit&&(hit.kind==='car'||hit.kind==='wreck'||hit.kind==='service');
      crashCar(v,collision?'car':hit?'wall':'impact');
      if(hit)CITYDAMAGE.area({x:hit.x,z:hit.z,base:v.deckY,y:v.deckY+.5,scope:'street'},
        2.35,!!v.ratCrash,{facades:2,cars:false,guards:v.deckY>.55});
    });
  }
  function skid(j,sk,p,wp){
    if(!p)return;
    const root=Evidence.of(p)||Evidence.active||Evidence.begin('drop','板车打滑',p,{x:wp.x,z:wp.z});
    Evidence.attach(sk,root);
    Evidence.within(root,()=>{
      const fee=recordVehicleSkid(sk,p);
      popText(wp.x*TILE,wp.z*TILE-48,'板车打滑 '+fee,'#ff9a6a',26);
      addText(wp.x*TILE,wp.z*TILE-74,'救援板车打滑甩尾！车拖不走了！','#ffcf7a',16);
      ring(p.x,p.y,'#ffe0a0',8,120,.55);
      burst(p.x,p.y,14,'#e8d0a0',260);
      sfx.carSkid();
      G.shake=Math.max(G.shake,.85);G.shakeT=.16;
      addNoise(28,wp.x*TILE,wp.z*TILE,{scope:'street',base:j.base});
      WRECK3.scatter({x:wp.x,z:wp.z,base:j.base,y:j.base+.45,scope:'street'},sk.chiliSlip?'fire':'dust',14,1.35);
    });
  }
  // 有独立模型的车辆仍使用原来的外壳和轮子，姿态交给清障车架。
  function frame(car,model,profile,roll){
    const {x,y,yaw,deckY}=car;
    car.rest={x:x/TILE,z:y/TILE,yaw};
    car.surface=VehicleRoad.surface({...car.rest,base:deckY});
    RecoveryLoad.frame(car,profile,ImpactModels.hull(model),roll);
    RecoveryView.bind(car,model);
  }
  function crash(car){
    // 在空中登记会把拖车派到起飞点。落地或爆炸时再按最终车架位置派车。
    if(car.kind!=='flatbed'&&!car.launched)service.crash(car);
  }
  function update(dt){
    service.update(dt);
    TrafficContact.carryRider('recovery');
  }
  return {...service,crash,frame,fixture,obstruction,update};
})();
