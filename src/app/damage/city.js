// 旧城、楼层、散件和室外设施共用损耗、账本和移除入口。专属幕墙与轨道保留原来的结构规则。
const CITYDAMAGE=(()=>{
  const {kind,strength,parked,canDamageVehicle,material,sparkFire,explosive,canBreak}=DamageMaterial;
  const {destroyed,roomDamage}=AssetDamage;
  const {addFloorBreach,breaches:floorBreaches}=StructuralDamage;
  const {erase}=DamagedRooms;
  const chains=damageChains({
    surfaceWetness:(x,y,base,scope)=>surfaceWetness(x,y,base,scope),
    damage:(o,f)=>Evidence.within(f.cause,damage,o,99,true,f.fromRat),
    douse(p,rain){
      WRECK3.plume({...p,y:p.base+.45},'dust',1.25,1.3);
      addText(p.x*TILE,p.z*TILE-36,rain?'火被雨浇灭了':'火灭了','#bdeaff',14);
    },
    warning:p=>WRECK3.scatter(p,'fire',10,1.15)
  });
  const cars=vehicleDamage(chains,damage);
  const {extractCarPose,spawnParkedWreck,parkedWrecks}=cars;
  const contacts=damageContacts(damage,cars,chains);
  const {point}=contacts;
  const {detonate,chain}=Detonation;
  const stepPoops=stainDamage(contacts.targets,damage,cars);
  let total=0;
  const readingFixture=o=>o.__act&&o.type==='activity'&&
    ['records','turntable','books'].includes(o.variant?.model)?o:null;
  function chip(p,mat,hp,indirect,ownSurface=false,gear=null,reading=null){
    WRECK3.scatter(p,mat,6,.68,gear,reading);
    if(!ownSurface&&!gear)TideDynamics.dent(p,mat,hp);
    if(indirect)return;
    addNoise(8,p.x*TILE,p.z*TILE,p);
    addText(p.x*TILE,p.z*TILE-22,'再撞 '+Math.ceil(hp/(G.pursuit?2:1))+' 次','#f2d5ab',13);
    sfx.hitBreak();
    G.shake=Math.max(G.shake,.32);G.shakeT=.08;
    G.hitStop=Math.max(G.hitStop||0,.018);
  }
  function record(t,p,indirect,fromRat,asset){
    TideDynamics.invalidate();
    const wall=t==='wall';
    const fee=charge(t,p,indirect,fromRat,asset);
    if(!indirect){
      const x=p.x*TILE,y=p.z*TILE;
      if(!G.pursuit)popText(x,y-20,fee,'#ffd08a',21);
      sfx.crashBreak();addNoise(wall?20:14,x,y,p);
      G.shake=Math.max(G.shake,.78);G.shakeT=.14;
      G.hitStop=Math.max(G.hitStop||0,wall?.042:.034);
      C3.kick(wall?.62:.38,.18);
    }
  }
  function charge(t,p,indirect,fromRat,asset){
    const k=t==='wall'?'wallsBroken':'broken';
    const fee=bookIncident(fromRat && k,t,{indirect,asset,at:p});
    G[k]=(G[k]||0)+1;
    if(G.pursuit && fee && !indirect)G.pursuit[k==='wallsBroken'?'directWalls':'directBroken']++;
    total++;
    return fee;
  }
  function detach(o,fromRat){
    ItemStore.detach(o);
    if(o.__act)o.anim=null;
    if(o.family==='loose'){chains.forget(o);TideDynamics.destroy(o);}
    if(o.family==='site')SITE3.broken(o,fromRat);
    if(o.family==='ruin')Ruins.broken(o);
    if(o.bridgeRec)breakBridgePart(o,fromRat);
    if(o.family==='entry')CITYGAME.shatterDoor(o);
    if(o.family==='cabin'&&o.vehicle?.bus)busRequestStop(o.vehicle);
    if(G.target?.ref===o || G.target?.ref?.owner===o)G.target=null;
  }
  function finish(o,p,fromRat,indirect,realShards=null,gear=null){
    detach(o,fromRat);
    const t=kind(o),vehicle=parked(t);
    const mat=o.kind==='apple'||o.kind==='orange'?'green':o.kind==='ball'||o.kind==='cone'?'wood':material(t);
    const craft=o.family==='boat'?'boat':t==='aircraft'?'aircraft':/^(boxcar|railCar)$/i.test(t)?'train':null;
    const plane=craft==='aircraft'&&TIDE_JET.parked.find(j=>j.owner===o);
    if(craft&&!plane){
      const n={boat:12,aircraft:20,train:18}[craft];
      TideDynamics.emit('wreck_'+craft,{...p,y:p.base+(craft==='aircraft'?2.1:.86)},n,craft==='boat'?2.8:4);
      WRECK3.scatter(p,'glass',18,1.98);
      WRECK3.plume(p,craft==='boat'?'water':'dust',2.8,2.5);
    }else if(/^(bike|bicycle|tricycle|beltLoader|trolley|cart|tractor|rickshaw)$/i.test(t)||o.kind==='trolley'){
      const pose=extractCarPose(o,p);
      const wreck=CONTACT3.wreckParts({...pose,kind:t});
      if(wreck.spoked&&o.framePaint)wreck.paint=o.framePaint;
      TideDynamics.emit('wreck_car',p,7,1.65,wreck);
    }
    TideDynamics.breakParts(o,p,mat,realShards);
    const isCapy = rat.hero === 'capybara';
    const car=o.box && o.indexed && !craft;
    const center=car?{...p,x:(o.box.x0+o.box.x1)/2,z:(o.box.z0+o.box.z1)/2}:p;
    const canExplodeVehicle=!vehicle||craft==='aircraft'||indirect||isCapy||fromRat;
    const willAutoExplode=vehicle&&!craft?indirect:canExplodeVehicle;
    // 所有路边/停放车辆损毁后统一生成可拖车残骸并接入板车救援机制（无火直接派板车，起火再由消防车+板车协同清场）
    const wreck=vehicle && !craft ? spawnParkedWreck(extractCarPose(o,center),center,fromRat) : null;
    if(vehicle)Response3.obstruction({...center,fire:!!(willAutoExplode||wreck?.burning>0),wreck});
    else Response3.fixture(o,p);
    // 活动柜本身没有 Jolt 面板。原来的视觉碎屑按柜内实物换装，保持掉落数量和伤害规则。
    const reading=readingFixture(o);
    const chipFinish=o.flowerBox||reading?'wood':o.terminal==='tray'||o.marinaService==='wait'?'metal':mat;
    if(gear)WRECK3.scatter(p,chipFinish,16,1.12,gear);
    else{
      WRECK3.scatter(p,chipFinish,vehicle?24:realShards?.length?9:16,vehicle?1.38:1.12,null,reading);
      // 残架自带地上的碎木、余烬和瓷片，不再叠放一圈通用方块。
      if(!p.scorched){
        const clearMark=WRECK3.scar(p,reading?'wood':p.doorSkin?.finish||mat,reading);
        if(o.stationEquipment&&o.repairTask)o.repairTask.clearMark=clearMark;
      }
    }
    StreetDamage.utility(o,t,p,fromRat,indirect);
    if(mat==='water')StreetDamage.water(t,p,fromRat,indirect);
    else if(vehicle||explosive(t)||craft==='aircraft'){
      WRECK3.scatter(center,'glass',14,1.46);
      if(vehicle){
        G.carCrashes=(G.carCrashes||0)+1;Assignments.tick('carcrash',1);
      }
      // 停放车辆纯靠冲撞绝不自动爆炸：撞毁仅变报废残骸并漏油；只有咬破油箱后引火/辣椒屎，或被爆炸/大火波及才起火爆炸！
      if(vehicle && !craft && (o._fuelPunctured || indirect)){
        TideFire.spillFuel(center.x,center.base,center.z,center.scope,1.75,fromRat);
      }
      if(wreck && o._fuelPunctured)wreck.fuelLeaking=true;
      if(willAutoExplode){
        WRECK3.plume(center,'fire',1.76,1.19);
        const isPump=/^fuelPump$/i.test(t);
        const delay=isPump ? .45 : indirect
          ? .62+(vehicle ? .32 : 0)+Math.abs(Math.sin(p.x+p.z*3))*.28
          : 1.15;
        // Keep a disabled aircraft on the stand throughout the ignition delay.
        const air=plane?TIDE_WRECKAGE.hold(plane.matrix,{...center,fromRat},{links:TIDE_STRUCTURE.breakBridge(o)}):null;
        const entry={p:center,cause:Evidence.active,delay,fromRat,vehicle,air,wreck,large:/truck|bus|transformer|substationTransformer|fuelTank|fuelPump|aircraft/i.test(t)};
        chains.queue(entry);
        if(isPump){
          for(let k=0;k<3;k++)TideFire.spillFuel(center.x+Math.cos(k*2.1)*1.8,center.base,center.z+Math.sin(k*2.1)*1.8,center.scope,2.0,fromRat);
        }
        if(!indirect)addText(center.x*TILE,center.z*TILE-32,isPump?'加油机起火！地下油罐要炸了！':'高危设施起火！要炸了！','#ff9a42',isPump?18:17);
      }else{
        WRECK3.scatter(center,'metal',12,1.2);
        WRECK3.plume(center,'dust',1.45,1.35);
        addText(center.x*TILE,center.z*TILE-32,vehicle?'车辆撞毁成残骸（钻车底咬油箱+辣椒屎可引燃）':'设施损毁','#e0d2bc',14);
      }
    }else if(sparkFire(t)){
      WRECK3.scatter(p,'fire',8,1.0);
      WRECK3.plume(p,'dust',1.1,.85);
      // 炉灶/发电机/配电柜/服务器撞碎仅 20% 概率引燃局部小火苗，不再 100% 起大火
      if(Math.random()<0.20){
        TideFire.light(p,16,fromRat);
        if(!indirect)addText(p.x*TILE,p.z*TILE-30,'短路冒出小火苗！','#ffaa55',14);
      }else if(!indirect){
        addText(p.x*TILE,p.z*TILE-30,'跳闸冒烟！','#9be0ff',14);
      }
    }else if(gear||reading)return;
    else if(mat==='stone'||mat==='wood'||p.doorSkin?.finish==='wood')WRECK3.plume(p,'dust',.96,.78);
    else if(mat==='glass'||mat==='metal')WRECK3.scatter(p,'fire',7,.98);
  }
  function damage(o,amount,indirect=false,fromRat=!indirect,at=null){
    if(!canBreak(o) || !canDamageVehicle(o,fromRat))return false;
    // An open lobby can contribute furniture to street contacts. Only mutate
    // the owning copy, never an unrelated floor or an unloaded room.
    const plan=o.family==='room'?(CITYGAME.current()?.plan||CITYGAME.previewPlan()):null;
    if(o.family==='room'&&!plan?.objs.includes(o))return false;
    if(fromRat&&!indirect)Pranks.emit('impact',{o});
    if(o.family==='marina'&&o.pane){
      const broken=TIDE_MARINA.strike(o,amount,indirect,fromRat,{at});
      if(broken && G.inBuilding && G.inBuilding.level>=1){
        const mp=point(o,at);
        addFloorBreach(G.inBuilding.id,G.inBuilding.level,mp.x,mp.z,1.35,true);
      }
      return broken;
    }
    if(o.family==='curtain'||o.portal!=null&&o.family==='terminal')return TIDE_STRUCTURE.strike(o,amount,indirect,fromRat,at);
    if(!o.family&&!o.__act&&o.breakable&&(o.floor?MAP.attic:MAP.ground).objs.includes(o)){
      const base=o.floor?FLOOR1_Y:0;
      const position={x:o.x+o.w/2,z:o.y+o.h/2,y:base+.33,base,scope:o.floor?'attic':'street'};
      // 多处火点可先于慢速焦化烧毁家具。只向本次命中传递火因，扣完耐久才改变外观。
      if(at?.fireHit&&fixtureBurnFinish(o.kind))position.scorched=true;
      if(!damageOldObject(o,amount,indirect,fromRat,position))return false;
      finish(o,position,fromRat,indirect);
      return true;
    }
    const t=kind(o),p=point(o,at);
    if(o.doorSkin)p.doorSkin=o.doorSkin;
    if(!Number.isFinite(p.x+p.z+p.y))return false;
    if(o.wreckKey&&destroyed(o.wreckKey))return false;
    const direct=at?.directAnimal&&!indirect&&fromRat;
    const gear=G.items.indexOf(o);
    const debris=gear===-1?null:GearBreak.impact(o,p,at,ActorModels.tracked.items.get(o),ActorModels.itemLift.get(o));
    const temp=gear!==-1||o.indoor||o.family==='room'||o.family==='ruin';
    const floor=o.family==='room'?CITYGAME.floorBaseY():0;
    const wound=AssetDamage.hit(o,t,amount,direct,p,floor);
    if(wound){
      const {hp,dent,severity}=wound,reading=readingFixture(o);
      // 爆炸衰减和物理反馈继续沿用原锚点。仅给表面划痕保留命中时的局部坐标。
      if(o.family==='entry'&&o.impact)dent.entry=o.impact(at?.x??p.x,p.y,at?.z??p.z,dent);
      if(o.family==='ruin')Ruins.chip(o,p,severity);
      else if(CITYPARTS.deform(o,dent,severity,temp) && !reading &&
         (material(t)==='metal'||/lamp|light|vending|vendor|fridge|freezer|tv|kiosk|sign|neon|transformer/i.test(t))){
        WRECK3.scatter({...p,y:p.y+.28},'fire',7,.88);
      }
      if(/^(drum|barrel|fuelTank|fuelPump)$/i.test(t)){
        TideFire.spillFuel(p.x,p.base,p.z,p.scope,1.55,fromRat);
      }
      if(debris)ActorModels.tracked.items.get(o)?.markHit(debris);
      // 非致命撞击只从命中面剥落木屑，架上陈列仍在。活动柜没有用于金属凹痕的面板。
      if(reading)chip({...p,hitX:at?.x,hitZ:at?.z},material(t),hp,indirect,true,null,reading);
      else chip(p,o.flowerBox?'wood':material(t),hp,indirect,o.family==='entry'||o.flowerBox||t==='hedgeSeg',debris);
      return false;
    }
    const close=p.scope===WorldManager.layer()&&Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<=30;
    const realShards=close?CITYPARTS.extractShards(o,parked(t)?7:5,p,floor):null;
    CITYPARTS.remove(o,temp);
    if(o.family==='room'){
      o.solid=false;erase(plan,o);
    }
    if(gear!==-1){
      if(close){
        const floorY=o.city?p.base:o.floor?FLOOR1_Y:0;
        GearBreak.release(o,p,ActorModels.tracked.items.get(o),floorY,o.city?null:
          (x,z)=>OldTownView.surfaceYAt(x*TILE,z*TILE,o.floor));
      }
      ItemStore.take(o,G.items,gear);
      ActorModels.itemLift.delete(o);
    }
    // 整楼报价已经包含这块原楼板或断墙。二次破坏仍产生物理碎片，不再收一笔杂项。
    if(o.family!=='ruin')record(VALUATION3.kindFor(o,t),p,indirect,fromRat);
    if(o.jinghu)JINGHU.broken(o,fromRat);
    if(o.wanxinli)WANXINLI.broken(o,fromRat);
    finish(o,p,fromRat,indirect,realShards,debris);
    return true;
  }
  function update(dt){
    const elapsed=G.running && G3.started && !G.over && !G3.paused?Math.max(0,dt):0;
    if(elapsed){
      CITYBREACH.update(elapsed,true);
      StructuralFalls.update();
      DamageUtilities.update(elapsed);
      stepPoops(elapsed);
      DamagedPassages.update();
      const scope=WorldManager.layer();
      const ready=chains.advance(elapsed,scope);
      cars.update(elapsed,scope);
      if(ready)Evidence.within(ready.cause,chain,ready);
    }
    TIDE_WRECKAGE.update(elapsed);
    RoadDamage.update(elapsed);
    WRECK3.update(elapsed);
  }
  function reset(){
    total=0;parkedWrecks.length=0;
    AssetDamage.reset();DamagedPassages.reset();chains.reset();DamageUtilities.reset();TideFire.reset();
    RoadDamage.reset();CITYPARTS.reset();CITYBREACH.reset();TIDE_WRECKAGE.reset();WRECK3.reset();
    CL3.clearHazards();
    SITE3.reset();
  }
  function utilities(){
    return {...DamageUtilities.lists,floorBreaches};
  }
  function stats(){
    const counts={};
    for(const [name,list] of Object.entries(utilities()))counts[name]=list.length;
    return {total,waiting:chains.waiting(),parkedWrecks:parkedWrecks.length,
      roomDamage:roomDamage(),...counts,...CITYBREACH.stats()};
  }
  return {strength,destroyed,damage,charge,chip,record,blastRoll,detonate,
    addFloorBreach,dirtyFloor:DamagedPassages.dirtyFloor,...RoomDamage,...DamageUtilities.api,
    targets:contacts.targets,area:contacts.area,strike:contacts.strike,fuel:contacts.fuel,heatWalls:contacts.heatWalls,
    serviceWreck:cars.serviceWreck,carsAt:cars.carsAt,heatCars:cars.heatCars,douseVehicles:cars.douseVehicles,
    trafficFx:cars.trafficFx,parkedWrecks:()=>parkedWrecks,utilities,stats,update,reset};
})();
