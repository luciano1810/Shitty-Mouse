// Directors keep their own clocks, cooldowns, probability tables and scene roots.
const Encounters=(()=>{
  'use strict';
  let streetAt=Infinity,prevX,prevY;
  const {gap,now,tell,emitNews,local,visible,playing,available,groundAt,isRoad,openSpot}=StreetScene;
  const streetReady=()=>now()>=streetAt;
  const nearbyPeople=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.npcs,G.owners);
  const nearbyCats=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.cats);
  const nearbyPursuers=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.pursuit.units);

  function register({gain,foodLimit,scatter,slip,push,fxLimit},registerContent){
    const {sound,dropFood,addFX,updateFX,clear}=StreetScene.effects(()=>content.root(),{gain,foodLimit,scatter,fxLimit});
    let run;
    function knockPerson(n,src,msg,dur=slip){
      if(!n||n.dead)return;
      const a=Math.atan2(n.y-src.y,n.x-src.x);
      if(n.state!==undefined){n.state='slip';n.slipT=Math.max(n.slipT||0,dur);}
      if(Number.isFinite(n.slipVx))n.slipVx=Math.cos(a)*push;
      if(Number.isFinite(n.slipVy))n.slipVy=Math.sin(a)*push;
      if(!n.role)npcPanic(n,1,false);
      if(msg)tell(n,msg,'#ffd582',14);
    }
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
      isRoad,addFX,updateFX,dropFood,nearbyPeople,nearbyCats,nearbyPursuers,knockPerson,sync});
    return {
      ...content.api,reset,
      emit(kind,data={}){
        if(!G.pursuit||!playing())return;
        sync();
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
  function reset(){streetAt=Infinity;}
  function update(dt){
    // 进门、出站和远距离传送后留出观察时间。原有现场照常推进。
    if(G.inBuilding||G.floor||G.inPipe||G.inHole||!visible())streetAt=Infinity;
    else{
      if(streetAt===Infinity||Math.hypot(rat.x-prevX,rat.y-prevY)>16*TILE)streetAt=now()+4;
      prevX=rat.x;prevY=rat.y;
    }
    DistrictPlay.update(dt);
    WorldEncounters.update(dt);
  }
  return {register,reset,update};
})();
