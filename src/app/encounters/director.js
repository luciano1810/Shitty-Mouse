// Directors keep their own clocks, cooldowns, probability tables and scene roots.
// Registration is ordered. Traffic needs world obstacles before district ones.
const Encounters=(()=>{
  'use strict';
  const directors=[];
  let streetAt=Infinity,prevX,prevY;
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const now=()=>G.t;
  const streetReady=()=>now()>=streetAt;
  const tell=(o,s,c='#ffe192',sz=15)=>addText(o.x,o.y-34,s,c,sz);
  const emitNews=(topic,at)=>Comedy.emit(topic,{at});
  const local=o=>o&&o.floor===G.floor&&!o.rail&&o.deckY==null&&!o.dead&&!o.launched;
  const visible=()=>!G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active();
  const playing=()=>G.running&&G3.started&&!G.over;
  const available=()=>playing()&&!G3.paused&&!G.inPipe&&!G.inHole&&!G.fall&&visible()&&!G3.catchState();
  const groundAt=(x,y)=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:CITYGAME.groundYAt(x,y)||0;
  const isRoad=(x,y)=>isRoadCell(Math.floor(x),Math.floor(y));
  const openSpot=(x,y,r=10)=>CONTACT3.ready?!CONTACT3.blocked(x,y,r,G.floor,.55):!isBlockedAt(x,y,r);

  const nearbyPeople=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.npcs,G.owners);
  const nearbyCats=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.cats);
  const nearbyPursuers=(x,y,r)=>NpcRoster.nearby(x,y,r,local,G.pursuit.units);

  function register({gain,foodLimit,scatter,slip,push,fxLimit},registerContent){
    const effects=[];
    let run;
    function sound(o,id='click'){AU.playEvent(id,{x:o.x,y:o.y,gain});}
    function dropFood(x,y,type){
      if(G.foods.length>=foodLimit)return null;
      const f={x,y,type,floor:G.floor,fresh:1,t:0,vx:(Math.random()-.5)*scatter,vy:(Math.random()-.5)*scatter};
      G.foods.push(f);
      return f;
    }
    function knockPerson(n,src,msg,dur=slip){
      if(!n||n.dead)return;
      const a=Math.atan2(n.y-src.y,n.x-src.x);
      if(n.state!==undefined){n.state='slip';n.slipT=Math.max(n.slipT||0,dur);}
      if(Number.isFinite(n.slipVx))n.slipVx=Math.cos(a)*push;
      if(Number.isFinite(n.slipVy))n.slipVy=Math.sin(a)*push;
      if(!n.role)npcPanic(n,1,false);
      if(msg)tell(n,msg,'#ffd582',14);
    }
    function addFX(mesh,life,tick){
      const root=content.root();
      if(!root||!mesh)return;
      if(effects.length>=fxLimit)root.remove(effects.shift().mesh);
      root.add(mesh);
      effects.push({mesh,start:now(),life,tick});
    }
    function updateFX(){
      const t=now();
      for(let i=effects.length-1;i>=0;i--){
        const f=effects[i],u=(t-f.start)/f.life;
        if(u>=1){f.mesh.removeFromParent();effects.splice(i,1);}
        else if(f.tick)f.tick(f.mesh,u);
      }
    }
    function reset(){
      content.clearRoot();
      effects.length=0;
      run=G.pursuit;
      content.begin();
    }
    function sync(){
      if(run!==G.pursuit||!content.root())reset();
    }
    const content=registerContent({gap,now,tell,sound,emitNews,available,visible,groundAt,openSpot,streetReady,
      isRoad,addFX,updateFX,dropFood,nearbyPeople,nearbyCats,nearbyPursuers,knockPerson,sync});
    const director={
      ...content.api,reset,blocks:content.blocks,
      emit(kind,data={}){
        if(kind==='reset')return reset();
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
    directors.push(director);
    return director;
  }
  function emit(kind,data){
    if(kind==='reset'){EncounterView.reset();streetAt=Infinity;}
    for(const d of directors)d.emit(kind,data);
  }
  function update(dt){
    // 进门、出站和远距离传送后留出观察时间。原有现场照常推进。
    if(G.inBuilding||G.floor||G.inPipe||G.inHole||!visible())streetAt=Infinity;
    else{
      if(streetAt===Infinity||Math.hypot(rat.x-prevX,rat.y-prevY)>16*TILE)streetAt=now()+4;
      prevX=rat.x;prevY=rat.y;
    }
    for(const d of directors)d.update(dt);
  }
  function blocks(users){for(let i=directors.length-1;i>=0;i--)directors[i].blocks(users);}
  return {register,emit,update,blocks};
})();
