const WorldEncounters=Encounters.register({
  gain:.6,foodLimit:95,scatter:65,slip:2.5,push:150,fxLimit:64
},function register(api){
  'use strict';
  const {now,gap,available,sync,updateFX,nearbyPeople,nearbyCats,nearbyPursuers}=api;
  const T=TILE, P=Math.PI;
  const driveway=()=>NewBayDrive.inDriveway();
  const allowed=()=>!driveway()&&available();
  let root=null, outdoorEvts=[], indoorEvt=null;
  let nextOutT=0, lastIndoorKey='', recentOut=[], currentTheme=null;
  let pendingIndoor=null,pendingStreet=null,nextIndoorT=0;
  const MAX_OUTDOOR=7;
  function rollTheme(forceId){
    const picked=forceId?CityThemes.find(t=>t.id===forceId):CityThemes[Math.floor(Math.random()*CityThemes.length)];
    currentTheme=picked||CityThemes[0];
    if(G3.started&&!G.over)CITY_NEWS.banner(currentTheme.title,currentTheme.desc,'info','#ffd84d');
    return currentTheme;
  }
  const activeTheme=()=>{if(G.pursuit&&G3.started)sync();return currentTheme||CityThemes[0];};
  function clearRoot(){
    while(outdoorEvts.length)removeOutdoorAt(outdoorEvts.length-1);
    despawnIndoor();
    EncounterScene.close(root);
    root=null;
    lastIndoorKey='';
  }
  const content={...api,...rovingTraffic(api)};
  const SPECS={},programs={};
  const city=CityEncounters({...content,vehicles:CONTACT3.vehicles,EncounterFleet,Evidence,hitBot,
    impactCars:CL3.impactCars});
  for(const plugin of [city,DailyEncounters(content),SatireEncounters(content)]){
    for(const [id,spec] of Object.entries(plugin.specs)){
      SPECS[id]=spec;
      programs[id]=plugin;
    }
  }

  // Keep random stalls and their crowds off the station forecourts and
  // portal approaches. The complex has its own floor-specific encounters.
  const stationSite=(x,z)=>newBayRoads.site(x,z);
  function spacedFromEvents(spot){
    const district=DistrictPlay.activeEvent();
    return !outdoorEvts.some(o=>gap(o,spot)<18*T)&&(!district||gap(district,spot)>=16*T);
  }
  function pickStreetSpot(shape){
    const rx=rat.x/T,rz=rat.y/T,test=SpawnSites.street(shape);
    for(let i=0;i<80;i++){
      const a=Math.random()*TAU,d=18+Math.random()*20;
      const x=(rx+Math.cos(a)*d)*T,y=(rz+Math.sin(a)*d)*T;
      const spot={x,y,yaw:Math.floor(Math.random()*4)*P/2};
      if(spacedFromEvents(spot)&&test(x,y,spot.yaw))return spot;
    }
    return null;
  }
  function hitBot(bot,fromRat){
    if(!fromRat||bot.crashed)return false;
    bot.hit=true;
    return true;
  }
  function hitRoadVehicle(ev,fromRat){
    return fromRat&&disrupt(ev,'impact');
  }
  function removeOutdoorAt(idx){
    const ev=outdoorEvts[idx];
    if(!ev)return;
    EncounterFleet.release(ev);
    api.remove(ev);
    outdoorEvts.splice(idx,1);
  }
  function despawnIndoor(){
    if(!indoorEvt)return;
    api.remove(indoorEvt);
    indoorEvt=null;
  }
  function leaveRoom(){
    if(!lastIndoorKey)return;
    despawnIndoor();lastIndoorKey='';pendingIndoor=null;
    nextOutT=Math.max(nextOutT,now()+6);
  }
  function spawnEncounter(evId,overridePos){
    const spec=SPECS[evId];
    if(driveway()||!spec||spec.kind==='indoor'&&hasFittedShops(G.inBuilding?.building))return null;
    const isIndoor=spec.kind==='indoor';
    const maxOut=activeTheme().maxOutdoor||MAX_OUTDOOR;
    const traffic=spec.vehicle&&spec.kind==='roving';
    // 大厅已有真实承重柱。仅在柱旁的空地未入镜时让原班角色进场，不再生成第二根柱。
    const clinic=evId==='indoor_hospital_needle'&&G.inBuilding?.id===HospitalPlan.id&&!G.inBuilding.level;
    const pillar=HospitalPlan.pillar;
    if(clinic&&!overridePos){
      const {x,z}=pillar;
      if(Math.hypot(rat.x/T-x,rat.y/T-z)<3||SpawnView.visible({x0:x+.25,x1:x+2.2,z0:z-.6,z1:z+.6,top:2.4},CITYGAME.floorBaseY())||
         [x+.84,x+1.75].some(u=>CONTACT3.blocked(u*T,z*T,13,0,2)||G.npcs.some(n=>Math.hypot(n.x/T-u,n.y/T-z)<.67)))return null;
    }
    const placed=clinic?{spot:{x:pillar.x*T,y:pillar.z*T,yaw:P/2},mesh:new THREE.Group()}:StreetModels.assemble(spec,spec.npcs,spec.build,shape=>{
      if(overridePos)return overridePos;
      if(isIndoor)return SpawnSites.interior(shape);
      if(!traffic)return pickStreetSpot(shape);
      const p=SpawnSites.pullout(shape,spec.vehicle);
      return p&&spacedFromEvents(p)?p:null;
    });
    if(!placed)return null;
    const {spot}=placed;
    if(!isIndoor&&stationSite(spot.x/T,spot.y/T))return null;

    if(isIndoor)despawnIndoor();
    else while(outdoorEvts.length>=maxOut)removeOutdoorAt(0);
    const ev=EncounterScene.mount(root,spec,placed,isIndoor?90:62,{
      kind:spec.kind,speed:spec.speed||0,entry:spot.entry,vehicle:spec.vehicle,nextPulse:0,shoutCd:now()+2
    });
    if(spec.vehicle)CONTACT3.vehicles.attach(ev,spec.vehicle,hitRoadVehicle);
    else if(!clinic)api.prop(ev,spec.propType);
    if(isIndoor){
      indoorEvt=ev;
      if(G.inBuilding)lastIndoorKey=roomKey();
    }else{
      outdoorEvts.push(ev);
      recentOut.push(spec.id);
      if(recentOut.length>10)recentOut.shift();
    }
    EncounterScene.cast(ev,clinic?spec.npcs.map((n,i)=>({...n,dx:0,dz:i?1.75:.84})):spec.npcs,isIndoor);
    return ev;
  }

  function disrupt(ev,via='use'){
    if(!api.beginDisruption(ev,via))return false;
    const spot={x:ev.x,y:ev.y,floor:G.floor};
    const people=nearbyPeople(ev.x,ev.y,6.5*T);
    const cats=nearbyCats(ev.x,ev.y,6.5*T);
    const pur=nearbyPursuers(ev.x,ev.y,6.5*T);
    const th=activeTheme();
    const dctx={spot,people,cats,pur,foodMult:th.foodMult||1,catStunMult:th.catStunMult||1};
    return programs[ev.id].disrupt(ev,dctx);
  }
  function tickOne(ev,dt){
    if(!ev.crashed&&!ev.bots)StreetModels.detail(ev.mesh,gap(ev,rat)/T);
    programs[ev.id].tick(ev,dt);
    if(ev.kind==='roving'&&!ev.disrupted)EventNPCs.syncVehicle(ev);
    if(!ev.disrupted&&rat.dashT>0&&allowed()&&gap(rat,ev)<2.1*T){
      disrupt(ev,'dash');
    }
  }
  function begin(){
    pendingIndoor=pendingStreet=null;
    nextOutT=now()+4+Math.random()*4;
    recentOut=[];
    root=EncounterScene.group('潮湾全城流动与室内奇遇');
    rollTheme();
  }
  const roomKey=()=>G.inBuilding.id+'/'+(G.inBuilding.level||0);
  function localEvents(){
    if(!G.inBuilding)return G.floor?[]:outdoorEvts;
    return indoorEvt&&lastIndoorKey===roomKey()?[indoorEvt]:[];
  }
  function emit(kind,data){
    if(kind!=='drop')return;
    for(const ev of localEvents()){
      if(!ev.disrupted&&gap(data.p,ev)<3.4*T)disrupt(ev,'poop');
    }
  }
  function offer(){return EncounterScene.offer('worldEncounter',localEvents(),2.35,.7);}
  function use(t){
    return disrupt(t.ref,'use');
  }
  function hide(){
    if(root)root.visible=false;
  }
  function update(dt){
    if(!EncounterScene.visible(root,dt,!driveway()))return;
    const t=now();
    // 室内奇遇调度（覆盖 7 大类室内建筑）
    if(G.inBuilding){
      for(const o of outdoorEvts)if(o.mesh)o.mesh.visible=false;
      const ikey=roomKey();
      if(ikey!==lastIndoorKey){
        lastIndoorKey=ikey;
        const bld=G.inBuilding?.building;
        const rk=StoryRoutes.reserved(bld)?null:indoorRoomKind(G.inBuilding);
        if(rk&&Math.random()<.72){
          const choices=RoomEncounters[rk];
          pendingIndoor=choices[Math.floor(Math.random()*choices.length)];
          nextIndoorT=t+6;
        }
      }
      if(pendingIndoor&&t>=nextIndoorT&&allowed()&&api.ready()){
        if(spawnEncounter(pendingIndoor))pendingIndoor=null;
        else nextIndoorT=t+4;
      }
      if(indoorEvt){
        if(indoorEvt.part?.broken)encounterScatter(indoorEvt,api.addFX,WorldManager.layer);
        if(indoorEvt.part?.broken||t>=indoorEvt.expire)despawnIndoor();
        else tickOne(indoorEvt,dt);
      }
    }else{
      for(const o of outdoorEvts)if(o.mesh)o.mesh.visible=!G.floor&&!o.part?.broken;
      if(!G.floor&&allowed()){
        const maxOut=activeTheme().maxOutdoor||MAX_OUTDOOR;
        if(outdoorEvts.length<maxOut&&t>=nextOutT&&api.streetReady()){
          const key=EncounterDraw.currentTimeOfDay()+'/'+G.weather?.type+'/'+activeTheme().id;
          if(pendingStreet?.key!==key)pendingStreet={key,id:EncounterDraw.pickOutdoorId(SPECS,outdoorEvts,recentOut,activeTheme())};
          if(spawnEncounter(pendingStreet.id)){
            pendingStreet=null;nextOutT=t+9+Math.random()*8;
          }else nextOutT=t+4;
        }
        for(let i=outdoorEvts.length-1;i>=0;i--){
          const ev=outdoorEvts[i];
          const awaitingTow=EncounterFleet.awaiting(ev);
          if(!awaitingTow&&(ev.part?.broken||t>=ev.expire||EncounterFleet.cleared(ev)||gap(ev,rat)>78*T)){
            if(ev.part?.broken)encounterScatter(ev,api.addFX,WorldManager.layer);
            removeOutdoorAt(i);
            nextOutT=Math.max(nextOutT,t+8+Math.random()*6);
          }else{
            tickOne(ev,dt);
          }
        }
      }
    }
    updateFX();
  }

  function blocks(users){
    if(G.inBuilding||G.floor)return;
    function block(v){
      if(v.towWreck?.towed||v.towWreck?.tow)return;
      const yaw=v.heading??v.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
      const speed=v.crashed?0:(v.speed||0)*T,vx=s*speed,vy=c*speed;
      for(const offset of [-1.2*T,1.2*T]){
        users.push({x:v.x+s*offset,y:v.y+c*offset,vx,vy,radius:1.25*T,height:v.baseY});
      }
    }
    for(const ev of outdoorEvts){
      if(ev.part?.broken)continue;
      if(ev.convoy)for(const v of ev.convoy)block(v);
      else if(ev.speed>0||ev.crashed||ev.disrupted)block(ev);
    }
  }
  return {
    root:()=>root,begin,allowed,clearRoot,hide,update,emit,offer,use,
    api:{
      blocks,leaveRoom,ids:()=>Object.keys(SPECS),
      themes:()=>CityThemes.slice(),
      theme:activeTheme,
      setTheme:rollTheme,
      active:()=>G.inBuilding?indoorEvt:(outdoorEvts[0]||null),
      activeList:()=>localEvents().slice(),
      debugSpawn:(evId,pos)=>{sync();return spawnEncounter(evId,pos);}
    }
  };
});
