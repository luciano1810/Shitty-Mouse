// 街面公共查询。车流和活动共用落点、声音、掉落物与临时模型，各自维护生命周期。
const StreetScene=(()=>{
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const now=()=>G.t;
  const tell=(o,s,c='#ffe192',sz=15)=>addText(o.x,o.y-34,s,c,sz);
  const emitNews=(topic,at)=>Comedy.emit(topic,{at});
  const local=o=>o&&o.floor===G.floor&&!o.rail&&o.deckY==null&&!o.dead&&!o.launched;
  const visible=()=>!G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active()&&
    !TIDE_FERRY.riding()&&!TIDE_RUNAWAY.active()&&!TIDE_SWARM.active();
  const playing=()=>G.running&&G3.started&&!G.over;
  const available=()=>playing()&&!G3.paused&&!G.inPipe&&!G.inHole&&!G.fall&&visible()&&!G3.catchState();
  const groundAt=(x,y)=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:CITYGAME.groundYAt(x,y)||0;
  const isRoad=SpawnSites.road;
  function openSpot(x,y,r=10,vehicle=null,height=.55){
    if(!CONTACT3.ready)return !isBlockedAt(x,y,r);
    return vehicle?!CONTACT3.vehicleBlocked(x,y,r,height,vehicle):!CONTACT3.blocked(x,y,r,G.floor,height);
  }

  function effects(group,{gain,foodLimit,scatter,fxLimit}){
    const effects=[];
    function sound(o,id='click'){AU.playEvent(id,{x:o.x,y:o.y,gain});}
    function dropFood(x,y,type){
      if(G.foods.length>=foodLimit)return null;
      const f={x,y,type,floor:G.floor,fresh:1,t:0,vx:(Math.random()-.5)*scatter,vy:(Math.random()-.5)*scatter};
      G.foods.push(f);
      return f;
    }
    function addFX(mesh,life,tick){
      const root=group();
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
    return {sound,dropFood,addFX,updateFX,clear(){effects.length=0;}};
  }
  return {gap,now,tell,emitNews,local,visible,playing,available,groundAt,isRoad,openSpot,effects};
})();
