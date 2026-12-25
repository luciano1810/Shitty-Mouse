// 活动区域只切换 G 引用。布局、渲染缓存和本局实体的生命周期相互独立。
const WorldManager=(()=>{
  // 所在空间和高度分开。地铁使用车站与车厢自己的坐标，旧城阁楼不复用楼层编号。
  function layer(){
    if(G.inBuilding)return G.inBuilding.id+':'+G.inBuilding.level;
    if(G.floor)return 'attic';
    return BAYRAIL.active()?'metro':'street';
  }
  // 室内碰撞层以本层地面为零。街道层使用绝对海拔，和角色脚下道路高度分开。
  const layerHeight=()=>G.inBuilding?CITYGAME.floorBaseY():G.floor?FLOOR1_Y:0;
  // 普通地面按位置取样，显式承载面由车厢、桥面等运动控制方提供。
  function groundAt(x,y,floor=G.floor){
    return G.inBuilding?CITYGAME.floorBaseY():floor?FLOOR1_Y:streetGround(x,y);
  }
  function standingHeight(o){
    if(o.deckY!=null)return o.deckY;
    if(o===rat){
      if(rat.stairway)return rat.stairway.y;
      if(rat.deck||rat.siteY!=null||rat.bayTunnel)return playerBase();
    }
    const floor=o===rat?G.floor:o.floor??0;
    const offset=floor?FLOOR1_Y:G.inBuilding?CITYGAME.floorBaseY():0;
    return offset+CONTACT3.heightAt(o.x/TILE,o.y/TILE,floor);
  }
  function playerBase(){
    if(G.inBuilding)return CITYGAME.floorBaseY();
    if(G.floor)return FLOOR1_Y;
    return rat.siteY??playerGround();
  }
  function playerSurface(){
    return {scope:layer(),base:playerBase()};
  }
  const rooms=new Map();
  let outdoor,currentFloor;
  const arrays = ['npcs','cats','items','owners','cars','foods','poops','fires','debris',
                  'blasts','parts','texts','rings'];
  // 街面和楼层在同一帧各更新一次。各自保留降频计数，否则六帧轮转会永久跳过一半角色。
  const clocks=['_npcTick','npcSpreadT'];
  const background=['npcs','owners','cats','cars','foods','poops','items','fires',...clocks];
  const local = arrays.concat(clocks,['owner','wokeHouse','lampOn','lampGlow','fireGlow','wallHp']);
  const streetActors=()=>outdoor || G;

  // 剧情车和作业车由各自的行程驱动，实体只登记在所属街面，进楼期间退场也能找到原清单。
  function addVehicle(car){
    streetActors().cars.push(car);
    return car;
  }
  function removeVehicle(car){
    const {cars}=streetActors();
    const i=cars.indexOf(car);
    if(i>=0)cars.splice(i,1);
    car.lost=true;
  }

  const visible=(x,z)=>CL3.inView(x,z,CITY3D.walkHeightAt(x,z)||0);
  function update(){
    if(G.floor!==0||G.inBuilding||rat.bayTunnel||BAYRAIL.height()<-2)return;
    DistrictPopulation.update(G,rat.x/TILE,rat.y/TILE,TILE,Tide.strictVerify,CityPopulation,DAILY3,visible);
  }
  // The city uses MAP[0] for every interior. Switch the *whole* spatial state
  // with the grid so a spill, search or pursuer never crosses a concrete floor.
  function capture(){
    const saved={};
    for(const key of local)saved[key]=G[key];
    for(const p of saved.poops)Stains.park(p);
    return saved;
  }
  function storeRoom(){
    WorldEncounters.leaveRoom();
    Encounters.reset();
    const saved=capture();
    saved.links=RoomShifts.park();
    rooms.set(currentFloor,saved);
  }
  function restore(saved){
    for(const key of local)G[key]=saved[key];
    for(const p of G.poops)Stains.resume(p);
  }
  function clearTarget(){
    rat.hidden=0; rat.trail.length=0;
  }
  // 从门外或楼梯先看到这一层，首次踏入时再布置其他角色和道具。
  function previewCats(b,level,plan,makeCats){
    const key=b.id+':'+level;
    if(!rooms.has(key)){
      if(plan.program!=='apartment')return [];
      rooms.set(key,{previewOnly:true,cats:makeCats()});
    }
    return rooms.get(key).cats;
  }
  function enter(b,level,plan){
    const fromStreet=!outdoor;
    if(!outdoor) outdoor=capture();
    else storeRoom();
    currentFloor=b.id+':'+level;
    clearTarget();
    const room=rooms.get(currentFloor);
    if(room && !room.previewOnly){
      restore(room);
      RoomShifts.resume(room.links,plan);
    }else {
      for(const key of arrays) G[key]=[];
      for(const key of clocks) G[key]=0;
      if(room) G.cats=room.cats;
      if(G.pursuit) CITYCATS.ensureArea();
      Object.assign(G,{owner:null,wokeHouse:null,lampGlow:0,lampOn:false,fireGlow:0,wallHp:{}});
      CityPopulation.stockRoom(b,level,plan,currentFloor);
    }
    RoomShifts.update(0,true);
    if(fromStreet&&b.complex&&!level)Pranks.enterMall(plan,outdoor);
    rat.inv=Math.max(rat.inv,1);
  }
  function leave(){
    if(!outdoor) return;
    if(G.inBuilding?.building?.complex&&!G.inBuilding.level)Pranks.exitMall(outdoor);
    storeRoom();
    restore(outdoor);
    currentFloor=outdoor=null;
    clearTarget();
    rat.inv=Math.max(rat.inv,1);
    DistrictPopulation.invalidate();
  }
  function reset(){
    leave();
    Pranks.reset();
    Stains.reset();
    // reset() rebuilds MAP.ground before CITYGAME.afterReset disposes the meshes.
    // Restore the alias now so buildNPCs and buildSources see the new grid.
    MAP[0]=MAP.ground;
    G.inBuilding=null;
    DistrictPopulation.reset();
    rooms.clear();
    CityPopulation.reset();
    CityFixtures.reset();
    TrafficContact.reset();
  }

  // 室内透过窗户或破墙看室外时，后台继续推进街面行人（复用 updateNPCs 的 background 模式），
  // 避免室外市民在室内视角下定格；街面寻路与碰撞临时切回 MAP.ground，结束后完整还原室内状态。
  function tickOutdoor(dt){
    if(!outdoor||!G.inBuilding||dt<=0)return;
    const savedInBuilding=G.inBuilding, savedFloor=G.floor, savedMap0=MAP[0];
    const saved={};
    for(const key of background) saved[key]=G[key];
    G.inBuilding=null; G.floor=0; MAP[0]=MAP.ground;
    for(const key of background) G[key]=outdoor[key];
    try {
      for(const n of G.npcs){
        if(!n || n.dead || n.launched || n.burning) continue;
        if(n.state==='flee'){
          n.fear=Math.max(0,(n.fear||0)-dt*.35);
          if(n.fear<.35){n.state='walk';n.t=0;n.pathT=0;}
        }else if(n.state==='notice'||n.state==='curious'||n.state==='watch'||
            n.state==='smug'||n.state==='petgo'||n.state==='pet'||n.state==='rage'){
          n.state='walk';n.t=0;n.pathT=0;n.watchPt=n.watchSource=null;
        }else if(n.state==='shelter' && n.wxType!=='storm' && n.wxType!=='rain'){
          n.state='walk';n.t=0;n.shelter=null;n.path=[];
        }
      }
      updateNPCs(dt,true);
    } finally {
      for(const key of clocks) outdoor[key]=G[key];
      for(const key of background) G[key]=saved[key];
      G.inBuilding=savedInBuilding; G.floor=savedFloor; MAP[0]=savedMap0;
    }
  }
  return {layer,layerHeight,groundAt,standingHeight,playerBase,playerSurface,reset,update,enter,leave,previewCats,inside:()=>!!outdoor,streetActors,addVehicle,removeVehicle,tickOutdoor};
})();
