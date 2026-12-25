const Response3=(()=>{
  const {TRUCK_SPEC,serviceWorldCenter,jobWorld}=Flatbed;
  const {elevatedAt,surface}=VehicleRoad;
  const world={
    elevatedAt,scene:()=>R3.scene,walkHeightAt:VehicleRoad.street,
    surface,footprint:FlatbedModel.footprint,
    started:()=>G3.started,outdoor,
    gap:(...args)=>RoadDamage.gap(...args),
    water:(x,z)=>CITY3D.isSea(x,z),
    hasDeck(x,z,base){
      const bridge=CITY3D.bridgeAt(x,z);
      const y=CITYDECK.below(x,z,base+2)?.y??bridge?.roadY(bridge.along(x,z));
      return y!=null&&!RoadCuts.gap(x,z,y);
    },
    building(x,z){
      const b=CITY3D.buildingAt(Math.floor(x),Math.floor(z));
      return b&&!CITYBREACH.ruined(b.id);
    },
    blocked:(x,z,r,h)=>CONTACT3.ready?CONTACT3.vehicleBlocked(x*TILE,z*TILE,r,h):isBlockedAt(x*TILE,z*TILE,r),
    road:isRoadPoint,sanctuary:TIDE_SITE.sanctuary,
    visible:(...args)=>CL3.inView(...args),
    nearCars:(...args)=>CL3.nearCars(...args),
    callFireTruck:(...args)=>CL3.callFireTruck(...args),
    parkedWrecks:()=>CITYDAMAGE.parkedWrecks(),
    safety:NpcSafety,slide:npcSlide,avoidFire:npcAvoidFire,slipCheck:npcSlipCheck
  };
  const {dispatch,...service}=recoveryJobs(world,{
    repair,skid,tickSkidBurn,hitActorsDuringSkid,stopSkidVehicle,relocate:TrafficContact.relocate,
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
  function explodeServiceVehicle(j,sk,label,radiusTiles,power){
    if(sk.exploded)return;
    sk.exploded=true;sk.burning=0;
    // The flatbed is drawn by this job only until detonation. Its wreck
    // needs a separate job, just like the vehicles it failed to collect.
    const pose=serviceWorldCenter(j,sk.curLx,sk.curLz,sk.curYaw,TRUCK_SPEC);
    CITYDAMAGE.serviceWreck({...pose,model:RecoveryView.truckModel(),base:j.base,len:TRUCK_SPEC.len,wid:TRUCK_SPEC.wid},sk.ratCrash);
    const ep=sk.endPos;
    const wx=ep.x*TILE,wy=ep.z*TILE;
    Evidence.within(sk,()=>{
      G.carExplodes=(G.carExplodes||0)+1;
      Assignments.tick('carexplode',1);
      popText(wx,wy-54,label+'！','#ff6e42',32);
      burst(wx,wy,36,'#ffd070',400);
      burst(wx,wy,24,'#ff6a30',310);
      ring(wx,wy,'#ffb060',12,Math.round(radiusTiles*TILE*1.12),.8);
      sfx.carExplode();
      G.shake=Math.max(G.shake,1.85);G.shakeT=.28;
      G.flash=Math.max(G.flash,.36);
      addNoise(70,wx,wy);
    CX.blast(wx,wy,0,{R:Math.round(radiusTiles*TILE),power,ignite:true,from:'car',source:sk,base:j.base});
    });
  }
  function tickSkidBurn(j,sk,dt,label,burnLabel,radiusTiles,power){
    if(!sk || sk.exploded)return;
    if(!(sk.burning>0))return;
    sk.burning-=dt;
    if(sk.burning<0.95 && !sk.warned){
      sk.warned=true;
      const ep=sk.endPos;
      WRECK3.scatter({x:ep.x,z:ep.z,base:j.base,y:j.base+.52,scope:'street'},'fire',14,1.3);
      addText(ep.x*TILE,ep.z*TILE-56,burnLabel,'#ff8c3a',15);
    }
    if(sk.burning<=0){
      explodeServiceVehicle(j,sk,label,radiusTiles,power);
      return true;
    }
  }
  function carHitPoint(px,pz,cx,cz,len,wid,yaw,pad){
    return CONTACT3.carHit(px-cx,pz-cz,len,wid,yaw,pad);
  }
  function hitActorsDuringSkid(j,sk,spec,spdMeters){
    const c=serviceWorldCenter(j,sk.curLx,sk.curLz,sk.curYaw,spec);
    const wx=c.x*TILE,wy=c.z*TILE,lenPx=spec.len*TILE,widPx=spec.wid*TILE;
    const body={x:wx,y:wy,w:lenPx,h:widPx,deckY:j.base,yaw:c.yaw,speed:spdMeters*TILE,
      vx:Math.sin(c.yaw)*spdMeters*TILE,vy:Math.cos(c.yaw)*spdMeters*TILE,
      ratCrash:!!sk.ratCrash,slipT:1,crashed:false,kind:sk.kind};
    Evidence.attach(body,Evidence.of(sk));
    const roadNpcs=G.npcs.concat(PATROL3.policeList());
    for(const n of roadNpcs){
      if(n.floor>0 || n.dead || n.launched || n.rail)continue;
      if(Math.abs((n.deckY??0)-j.base)>.55)continue;
      if(!carHitPoint(n.x/TILE,n.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.22))continue;
      npcGetHitByCar(n,body);
    }
    for(const cat of G.cats||[]){
      if(cat.floor!==0 || cat.dead || cat.inv>0)continue;
      if(Math.abs((cat.deckY??0)-j.base)>.55)continue;
      if(!carHitPoint(cat.x/TILE,cat.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.22))continue;
      catGetHit(cat,body);
    }
    for(const o of G.owners||[]){
      if(o.floor!==0 || o.state==='downed' || o.state==='sleep')continue;
      if(Math.abs((o.deckY??0)-j.base)>.55)continue;
      if(!carHitPoint(o.x/TILE,o.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.24))continue;
      ownerGetHit(o,body);
    }
    if(!G.over && !G.inHole && rat.inv<=0 && rat.hidden<=0 && spdMeters>2.2){
      const ratG=playerGround();
      const ratY=ratG+(rat.jumpY||0);
      if(Math.abs(ratG-j.base)<.55 && ratY<j.base+spec.roof-.25 &&
         carHitPoint(rat.x/TILE,rat.y/TILE,c.x,c.z,spec.len,spec.wid,c.yaw,.18)){
        if(rat.hero==='capybara'){
          TrafficContact.launchCapybaraFromCar(sk,wx,wy,c.yaw,spdMeters,lenPx,widPx);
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
      if(hit.traffic){
        Evidence.within(sk,()=>TrafficContact.crashTraffic(hit.traffic,hit.mesh,!!sk.ratCrash,'car'));
      }
      if(hit.legacy){
        Evidence.within(sk,()=>{hit.legacy.ratCrash=!!(sk.ratCrash||hit.legacy.ratCrash);crashCar(hit.legacy,'car');});
      }
      if(hit.wreck && !hit.wreck.exploded && hit.wreck.w!=null){
        Evidence.within(sk,()=>crashCar(hit.wreck,'car'));
      }
      Evidence.within(sk,()=>CITYDAMAGE.area(
        {x:hit.x,z:hit.z,base:j.base,y:j.base+.5,scope:'street'},2.35,!!sk.ratCrash,
        {facades:2,cars:true,guards:j.base>.55}));
      WRECK3.scatter({x:hit.x,z:hit.z,base:j.base,y:j.base+.55,scope:'street'},'glass',14,1.3);
    }
    sk.burning=sk.chili?rnd(1.0,1.45):rnd(1.4,2.0);
    const msg=hit ? ((hit.kind==='car'||hit.kind==='wreck'||hit.kind==='service')?spec.carCrashLabel:spec.crashLabel) : spec.fireLabel;
    addText(ep.x*TILE,ep.z*TILE-62,msg,'#ff8a3a',16);
    WRECK3.plume({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',1.65,1.45);
    WRECK3.scatter({x:ep.x,z:ep.z,base:j.base,y:j.base+.45,scope:'street'},'fire',14,1.3);
    Evidence.within(sk,()=>TideFire.light({x:ep.x,z:ep.z,base:j.base,scope:'street'},20,sk.ratCrash));
  }
  function skid(j,sk,p,wp){
    const root=Evidence.of(p)||Evidence.active||Evidence.begin('drop','板车打滑',p,{x:wp.x,z:wp.z});
    Evidence.attach(sk,root);
    Evidence.within(root,()=>{
      G.carSlips=(G.carSlips||0)+1;
      Assignments.tick('carslip',1);
      const fee=bookIncident('carSlips',null,{asset:sk,source:p,at:{x:wp.x,z:wp.z,base:j.base}});
      popText(wp.x*TILE,wp.z*TILE-48,'板车打滑 '+fee,'#ff9a6a',26);
      addText(wp.x*TILE,wp.z*TILE-74,'救援板车打滑甩尾！车拖不走了！','#ffcf7a',16);
      ring(p.x,p.y,'#ffe0a0',8,120,.55);
      burst(p.x,p.y,14,'#e8d0a0',260);
      sfx.carSkid();
      G.shake=Math.max(G.shake,.85);G.shakeT=.16;
      addNoise(28,wp.x*TILE,wp.z*TILE);
      WRECK3.scatter({x:wp.x,z:wp.z,base:j.base,y:j.base+.45,scope:'street'},sk.chili?'fire':'dust',14,1.35);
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
    if(!car.launched)service.crash(car);
  }
  function update(dt){
    service.update(dt);
    TrafficContact.carryRider('wreck');
  }
  return {...service,crash,frame,fixture,obstruction,update};
})();
