// Directors keep their own clocks, cooldowns, probability tables and scene roots.
const Encounters=(()=>{
  'use strict';
  let readyAt=Infinity,prevSpace,prevX,prevY;
  const {gap,now,tell,emitNews,local,visible,playing,available,groundAt,isRoad,openSpot}=StreetScene;
  function arrived(space){
    return space!==prevSpace||Math.hypot(rat.x-prevX,rat.y-prevY)>16*TILE;
  }
  // 定时效果在本帧的奇遇更新前结算，传送当帧也要核对所在空间。
  const ready=()=>now()>=readyAt&&!arrived(WorldManager.layer());
  const streetReady=()=>!G.inBuilding&&!G.floor&&ready();
  const nearbyPeople=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.npcs,G.owners);
  const nearbyCats=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.cats);
  const nearbyPursuers=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.pursuit.units);

  // 只有真实道具参与物件碰撞。角色、车辆、地面效果和投影光束各自保留原有行为。
  function prop(owner,type='booth'){
    if(!type||!owner.mesh)return;
    const scope=WorldManager.layer();
    owner.part=CITYPARTS.registerGroup(owner.mesh,{type,scope,layerY:WorldManager.layerHeight(),beforeBreak(){
      const b=owner.part.box;
      TideWorldSystems.spawnLoose('carton',(b.x0+b.x1)/2,b.y0,(b.z0+b.z1)/2,scope,2,3);
      if(!owner.disrupted)EventNPCs.disrupt(owner,'damage');
    }});
  }
  function remove(owner){
    owner._removed=true;
    EventNPCs.clear(owner);
    if(owner.part)CITYPARTS.unregisterGroup(owner.part.group);
    owner.mesh?.removeFromParent();
  }
  // 一次触发只通知原班角色一次。城区现场从触发时重新计时，车厢和全城现场只缩短余时。
  function beginDisruption(ev,via,districtEvent=false){
    if(!ev||ev.part?.broken||ev.disrupted)return false;
    ev.disrupted=true;
    ev.disruptAt=now();
    if(districtEvent){
      ev.expire=ev.disruptAt+11;
      ev.mode=via;
    }else ev.expire=Math.min(ev.expire,ev.disruptAt+16);
    EventNPCs.disrupt(ev,via);
    return true;
  }
  function register({district=false,gain,foodLimit,scatter,slip,push,fxLimit},registerContent){
    const {sound,dropFood,addFX,updateFX,clear}=StreetScene.effects(()=>content.root(),{gain,foodLimit,scatter,fxLimit});
    let run;
    const reactions=EventNPCs.reactions({district,slip,push},tell);
    function reset(){
      content.clearRoot();
      clear();
      run=G.pursuit;
      content.begin();
    }
    function sync(){
      if(run!==G.pursuit||!content.root())reset();
    }
    const content=registerContent({gap,now,tell,sound,emitNews,available,visible,groundAt,openSpot,streetReady,
      isRoad,addFX,updateFX,dropFood,nearbyPeople,nearbyCats,nearbyPursuers,...reactions,sync,prop,remove,ready,beginDisruption,
      triggerImpact:encounterImpact(sound,district),
      emitQuote:(key,at)=>Comedy.emit('quote',{key,at})});
    return {
      ...content.api,reset,
      emit(kind,data={}){
        if(!G.pursuit||!playing())return;
        sync();
        if(kind==='drop'){
          const p=data.p;
          if(!p?.fromRat||p.trail)return;
          if(p.railStation||p.railCar||p.railLift){
            content.railDrop?.(p);
            return;
          }
          if(p.floor!==G.floor||p.deckY!=null||p.lift||!visible())return;
        }
        content.emit(kind,data);
      },
      offer(){
        if(!content.allowed())return null;
        sync();
        return content.offer();
      },
      use(target){
        if(!target?.ref||!content.allowed())return false;
        sync();
        return content.use(target);
      },
      update(dt){
        if(!playing())return content.hide();
        if(run!==G.pursuit)reset();
        content.update(dt);
      }
    };
  }
  function reset(){readyAt=Infinity;}
  function update(dt){
    if(typeof R3!=='undefined'&&R3.camera)SpawnView.syncCamera(R3.camera);
    // 进门、出站和远距离传送后留出观察时间。原有现场照常推进。
    if(G.inHole||G.fall||!visible())reset();
    else{
      const space=WorldManager.layer();
      if(readyAt===Infinity||arrived(space))readyAt=now()+(G.inBuilding?6:4);
      prevSpace=space;prevX=rat.x;prevY=rat.y;
    }
    DistrictPlay.update(dt);
    WorldEncounters.update(dt);
  }
  return {register,reset,update,ready};
})();
