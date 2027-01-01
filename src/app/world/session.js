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
      if(rat.ride?.cabin||rat.deck||rat.siteY!=null||rat.bayTunnel)return playerBase();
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
  const busClosures=new Set();
  const rooms=new Map(),windows=new Map();
  let outdoor,currentFloor,concourse;
  const arrays = ['npcs','cats','items','owners','cars','foods','poops','fires','debris',
                  'blasts','parts','texts','rings'];
  // 街面和楼层在同一帧各更新一次。各自保留降频计数，否则六帧轮转会永久跳过一半角色。
  const clocks=['_npcTick','npcSpreadT'];
  const background=['npcs','owners','cats','cars','foods','poops','items','fires',...clocks];
  const local = arrays.concat(clocks,['owner','wokeHouse','lampOn','lampGlow','fireGlow','wallHp']);
  const streetActors=()=>outdoor || G;
  // 仅供绘制。临街层与街面共用世界坐标，碰撞、交互和调度仍按 layer() 隔离。
  function streetVisible(){
    const here=G.inBuilding,b=here?.building;
    return !G.floor&&(here?!!b&&!b.airport&&here.level===(b.streetLevel??0):!BAYRAIL.active());
  }
  function roomActors(id,level){
    const key=id+':'+level;
    if(currentFloor===key)return G;
    const room=rooms.get(key);
    return room?.previewOnly?null:room;
  }
  const usesEntry=(n,id)=>!!id&&n.post?.points?.some(p=>p.entryDoorId===id);
  // 接团人员的排班和步行始终归门厅。只有实际越过本入口的人才加入街面接触，
  // 不挪进街道名单，也不参与第二次行人更新。碰撞收集期间不能嵌套发射视线探针。
  function contactNpcs(){
    const local=G.npcs||[],inside=G.inBuilding;
    if(G.floor||rat.deck||rat.bayTunnel||rat.stairway||inside?.riding||
       (inside?!inside.building?.liveInterior||inside.level:!concourse?.complete||concourse.plan.level))return local;
    const id=inside?inside.id:concourse.plan.buildingId,door=CITYGAME.doorState();
    if(door.building!==id||!inside&&door.preview!==id||CITYBREACH.ruined(id))return local;
    const {cx,cz,nx,nz}=BuildingDoors.threshold(inside?inside.building:CITY3D.getBuilding(id));
    const gap=o=>(o.x/TILE-cx)*nx+(o.y/TILE-cz)*nz;
    const side=o=>(o.x/TILE-cx)*nz-(o.y/TILE-cz)*nx;
    const from=gap(rat);
    let result=local;
    for(const n of inside?local:concourse.state.npcs){
      if(!usesEntry(n,id))continue;
      const to=gap(n);
      if(!inside&&to<0)continue;
      // 两端分处门线两侧时，线段必须穿过已打开的门洞，不能穿过两边的玻璃。
      const blocked=(from<0)!==(to<0)&&(door.k<.43||
        Math.abs((side(rat)*to-side(n)*from)/(to-from))>=.51);
      if(inside&&blocked){
        if(result===local)result=local.slice();
        result.splice(result.indexOf(n),1);
      }else if(!inside&&!blocked&&!result.includes(n)){
        if(result===local)result=local.slice();
        result.push(n);
      }
    }
    return result;
  }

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
  function refreshConcourse(){
    // 门厅和梯口由通行系统挂载，站厅或连廊的另一端由这里借用楼层缓存。
    const preview=G.inBuilding?CITYGAME.stairPlan():!G.floor&&CITYGAME.previewPlan();
    const mounted=preview?.liveInterior||preview?.stadium||!G.inBuilding&&preview?.jinghuParking;
    const here=G.inBuilding;
    // 二三楼隔栏相望。在楼梯或轿厢接管前，使用和实走相同的演员与物品清单。
    const overlook=here?.building.museum&&!here.riding&&(here.level===1||here.level===2);
    const peer=!mounted&&here&&(overlook?here.id:CITYGAME.current()?.plan.adjoining);
    // 从高处可直接望进球场。门厅、车站或连廊优先占用相邻房间预览。
    const field=!G.inBuilding&&!G.floor&&!mounted&&!BAYRAIL.active()&&JinghuMatch.preview();
    if(concourse||BAYRAIL.active()||mounted||peer||field)tickConcourse(mounted?preview:null,peer,field);
  }
  // 北侧通高窗从街对面就能看到鉴定会。除当前层和通行系统接管的邻层，
  // 其余窗口也借用 rooms 的同一份名单，只模拟背景，不在街面登记室内互动。
  function refreshWindows(){
    const {id,cx,cz}=MuseumPlan;
    const here=G.inBuilding;
    const distance=here?0:Math.hypot(rat.x/TILE-cx,rat.y/TILE-cz);
    if((here?here.id!==id:G.floor||BAYRAIL.active()||distance>64)||CITYBREACH.ruined(id)){
      windows.clear();return;
    }
    if(here?.riding&&!CITYGAME.onStairs())return;
    const b=CITY3D.getBuilding(id);
    if(!b)return;
    for(const level of [1,2,0,3]){
      const key=id+':'+level;
      if(currentFloor===key||concourse?.key===key){windows.delete(level);continue;}
      let view=windows.get(level);
      const first=!view||view.state!==rooms.get(key)||!CityRooms.valid(view.source);
      if(first){
        const room=CityRooms.acquire(b,level);
        room.grid??=interiorGrid(room.plan);
        CityRooms.build(room);
        const {plan,grid}=room;
        if(!rooms.has(key))rooms.set(key,emptyRoom());
        view={key,plan,source:room,state:rooms.get(key),complete:true,
          map:{grid:grid.grid,free:grid.free,objs:plan.objs},at:G.t};
        CityRooms.put(room);
        windows.set(level,view);
      }
      const dt=G.t-view.at;
      if(!first&&dt<.09)continue;
      view.at=G.t;
      tickPreview(view,b,first,false,Math.min(dt,.1));
      // 远处每帧只准备一层。近距离读档或直接抵达时则在首次绘制前全部就绪。
      if(first&&distance>41)break;
    }
  }
  function* windowViews(){
    // 楼梯可能在本帧余下的物理步中接管一层。渲染时再按身份去重。
    for(const v of windows.values())
      if(v.key!==currentFloor&&v.key!==concourse?.key&&v.state===rooms.get(v.key))yield v;
  }
  function update(){
    refreshConcourse();
    refreshWindows();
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
  function emptyRoom(){
    const state={owner:null,wokeHouse:null,lampGlow:0,lampOn:false,fireGlow:0,wallHp:{}};
    for(const key of arrays)state[key]=[];
    for(const key of clocks)state[key]=0;
    return state;
  }
  function clearTarget(){
    rat.hidden=0; rat.trail.length=0;
  }
  // 已预览的完整楼层直接取原名单，住宅可以只预览住猫。
  function previewCats(b,level,plan,makeCats){
    const key=b.id+':'+level;
    if(!rooms.has(key)){
      if(plan.program!=='apartment')return [];
      rooms.set(key,{previewOnly:true,cats:makeCats()});
    }
    return rooms.get(key).cats;
  }
  function enter(b,level,plan){
    if(concourse?.peer)releaseConcourse();
    const fromStreet=!outdoor;
    if(!outdoor) outdoor=capture();
    else storeRoom();
    currentFloor=b.id+':'+level;
    clearTarget();
    const room=rooms.get(currentFloor);
    // 门厅或梯口已经看见的居民仍在走路、入座或离岗。交接时只换空间引用。
    const live=concourse?.plan===plan&&concourse.state===room&&concourse.complete;
    if(live)releaseConcourse();
    if(room && !room.previewOnly){
      restore(room);
      if(plan.liveInterior||b.jinghu)CITYACT.listIndoor(plan);
      if(!live)RoomShifts.resume(room.links,plan,n=>TIDE_PASSENGERS.leave(n));
    }else {
      Object.assign(G,emptyRoom());
      if(room) G.cats=room.cats;
      if(G.pursuit) CITYCATS.ensureArea();
      if(room?.npcs){
        G.npcs=room.npcs;
        RoomShifts.resume(room.links,plan);
        Equipment.remotes(plan.objs);
        CITYACT.listIndoor(plan);
      }else CityPopulation.stockRoom(b,level,plan,currentFloor);
    }
    RoomShifts.update(0,!live);
    StoryKit.prepareRoom(plan);
    if(fromStreet&&b.complex&&!level)Pranks.enterMall(plan,outdoor);
    // 同层常开门两侧沿用站厅预览。跨门当帧对调主次，客流和设备仍归各自楼层。
    if(plan.adjoining)tickConcourse(null,plan.adjoining);
    rat.inv=Math.max(rat.inv,1);
  }
  function leave(){
    if(!outdoor) return;
    if(concourse?.peer||concourse?.complete)releaseConcourse();
    if(G.inBuilding?.building?.complex&&!G.inBuilding.level)Pranks.exitMall(outdoor);
    storeRoom();
    restore(outdoor);
    currentFloor=outdoor=null;
    // 步行出门后到本帧绘制前未必还会 update，立即让门口预览接管刚存下的大堂。
    const lobby=CITYGAME.previewPlan();
    if(lobby?.liveInterior)tickConcourse(lobby);
    clearTarget();
    rat.inv=Math.max(rat.inv,1);
    DistrictPopulation.invalidate();
  }
  function reset(){
    leave();
    releaseConcourse();
    Pranks.reset();
    Stains.reset();
    // reset() rebuilds MAP.ground before CITYGAME.afterReset disposes the meshes.
    // Restore the alias now so buildNPCs and buildSources see the new grid.
    MAP[0]=MAP.ground;
    G.inBuilding=null;
    DistrictPopulation.reset();
    rooms.clear();windows.clear();
    busClosures.clear();
    CL3.reset();
    BusPassengers.reset();
    CityPopulation.reset();
    CityFixtures.reset();
    TrafficContact.reset();
  }

  // 西关的商街在常驻外壳里。中央站门后的工位和超市设备属于实际房间，
  // 在站厅一侧先挂上这一层，跨过门槛再把原模型和班表交给室内世界。
  function releaseConcourse(){
    if(concourse?.room)CityRooms.put(concourse.room);
    concourse=null;
  }
  function tickConcourse(mounted,peer,field){
    const s=Tide.railState(),id=s?.st?.id;
    const bay=id==='central'||id==='central-b';
    // 观众环廊接在体育场口最上一站，按实际轿底/踏步标高准备共用房间。
    const venue=field||(s?.entry?.branch==='stadium'&&Math.abs(s.y-s.entry.accessLevels.at(-1).y)<2.3
      ?StationEntry.jinghu.venue:null);
    const attach=!!peer||!mounted&&(bay||!!venue);
    const peerLevel=peer===MuseumPlan.id?3-G.inBuilding.level:peer&&G.inBuilding?.building.hospital?G.inBuilding.level:peer===JinghuSite.stadium?JinghuSite.link.stadiumLevel:JinghuSite.link.level;
    const level=peer?peerLevel:mounted?mounted.level:venue?venue.level:bay?(id==='central'?6:0):id==='west-g'?3:id==='west'?4:null;
    // B3 站厅到 B2 超市的整段台阶仍由站厅控制，脚下标高会逐渐离开站厅。
    if(G.inBuilding&&!peer&&!mounted||G.floor||level==null||!peer&&!mounted&&!field&&(s.st._ruined||s.mode==='train'||
       (!venue&&s.mode!=='hall'&&Math.abs(s.y-s.st.hallHeight)>1.4)))return releaseConcourse();
    const b=CITY3D.getBuilding(peer||mounted?.buildingId||venue?.id||(bay?'xinwancheng':CITY3D.stationIndex.hubs.get('west').buildingId));
    if(!b||CITYBREACH.ruined(b.id))return releaseConcourse();
    const key=b.id+':'+level;
    const first=concourse?.key!==key||mounted&&concourse.plan!==mounted||concourse.room&&!CityRooms.valid(concourse.room);
    if(first){
      releaseConcourse();
      const room=mounted?{plan:mounted}:CityRooms.acquire(b,level);
      room.grid??=interiorGrid(room.plan);
      if(!mounted){
        const built=CityRooms.build(room);
        if(attach){
          built.setActive(false);
          R3.scene.add(built.group);
        }else CityRooms.put(room);
      }
      // 透过玻璃和楼梯能看见整层。该房间在初次预览时即持有完整的本局状态。
      const {plan,grid}=room,complete=!!plan.liveInterior||!!plan.stadium;
      let state=rooms.get(key);
      if(!state){
        state=emptyRoom();
        if(!complete)state.previewOnly=true;
        rooms.set(key,state);
      }
      concourse={key,plan,state,peer,complete,room:attach?room:null,map:{grid:grid.grid,free:grid.free,objs:plan.objs},at:G.t};
    }
    const dt=Math.min(.1,G.t-concourse.at);
    if(!first&&dt<.045)return;
    concourse.at=G.t;
    tickPreview(concourse,b,first,attach||!!mounted,dt);
  }
  function tickPreview(view,b,first,full,dt){
    const {state,plan,map,key}=view,{level}=plan,previous=MAP[0],previousBuilding=G.inBuilding,saved={};
    const previousFloor=G.floor,previousPlan=previousBuilding?CITYGAME.current()?.plan:null;
    const fields=view.complete||view.peer?local:background;
    for(const k of fields){saved[k]=G[k];G[k]=state[k];}
    G.floor=0;
    G.inBuilding={id:b.id,level,building:b,entrance:b.entrance,riding:false};
    MAP[0]=map;
    try{
      CONTACT3.setRoom(plan);
      if(first){
        if(state.links){
          if(full)CITYACT.listIndoor(plan);
          RoomShifts.resume(state.links,plan);
        }else CityPopulation.stockRoom(b,level,plan,key,!full);
        // 刚离开这一层，或原班表换了一份模型时，不能截断尚未走完的离岗路线。
        const shift=fields===local&&RoomShifts.current();
        RoomShifts.update(0,!shift||shift.day!==CityTime.days||shift.minute!==CityTime.minute());
        // 排班保留物件槽位，楼层模型被替换后仍可重新绑定。
        state.links=RoomShifts.park();
        RoomShifts.resume(state.links,plan);
      }
      StoryKit.prepareRoom(plan);
      if(plan.program==='pitch'||plan.musicHall)jinghuAudience.update(plan);
      if(dt>0){
        if(view.complete&&!plan.stadium)updateNPCs(dt,true);
        else tickBackground(dt);
      }
    }finally{
      for(const k of fields===local?fields:clocks)state[k]=G[k];
      for(const k of fields)G[k]=saved[k];
      MAP[0]=previous;G.floor=previousFloor;G.inBuilding=previousBuilding;CONTACT3.setRoom(previousPlan);
    }
  }

  // 室内透过窗户或破墙看室外时，后台继续推进街面行人（复用 updateNPCs 的 background 模式），
  // 避免室外市民在室内视角下定格；街面寻路与碰撞临时切回 MAP.ground，结束后完整还原室内状态。
  function tickOutdoor(dt){
    if(!outdoor||!G.inBuilding||dt<=0)return;
    onStreet(tickBackground,dt);
  }
  function onStreet(step,dt){
    if(!outdoor||!G.inBuilding)return step(dt);
    const savedInBuilding=G.inBuilding, savedFloor=G.floor, savedMap0=MAP[0];
    const saved={};
    for(const key of background) saved[key]=G[key];
    G.inBuilding=null; G.floor=0; MAP[0]=MAP.ground;
    for(const key of background) G[key]=outdoor[key];
    try {step(dt);} finally {
      for(const key of clocks) outdoor[key]=G[key];
      for(const key of background) G[key]=saved[key];
      G.inBuilding=savedInBuilding; G.floor=savedFloor; MAP[0]=savedMap0;
    }
  }
  function tickBackground(dt){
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
  }
  return {busClosures,layer,layerHeight,groundAt,standingHeight,playerBase,playerSurface,reset,update,enter,leave,previewCats,inside:()=>!!outdoor,streetVisible,streetActors,roomActors,usesEntry,contactNpcs,addVehicle,removeVehicle,tickOutdoor,onStreet,refreshConcourse,releaseConcourse,windowViews,concourse:()=>concourse};
})();
