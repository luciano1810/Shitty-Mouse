// 可达性只引用本局的永久损毁记录。楼层缓存、临时关门和场景可见性均不代表目标已毁。
const StoryRoutes=(()=>{
  // 只保留节目坐标和设备的稳定键。加载模型、是否正在放映都不决定本局目标的存亡。
  const positions=new WeakMap();
  function position(site){
    let spot=positions.get(site);
    if(!spot){
      const plan=FloorPlans.generate(CITY3D.getBuilding(site.id),site.targetLevel);
      spot=StoryVenue.position(plan,site);
      positions.set(site,spot);
    }
    return spot;
  }
  const equipmentKey=(site,name)=>StoryVenue.equipmentKey(site.id,site.targetLevel,name);
  function mainReady(site){
    if(AssetDamage.destroyed(equipmentKey(site,'main')))return false;
    const floor=BuildingDamage.floor(site.id,site.targetLevel);
    if(!floor?.removed)return true;
    const {x,z}=position(site);
    return !floor.lost(x,z);
  }
  function copyReady(site){
    if(!site.copier||AssetDamage.destroyed(equipmentKey(site,'copier')))return false;
    const {subX,subZ}=position(site);
    return !BuildingDamage.floor(site.id,site.targetLevel)?.lost(subX,subZ);
  }
  function canVisit(site){
    if(CITYBREACH.ruined(site.id))return false;
    if(site.halls)return site.halls.some(screenReady);
    return mainReady(site)||site.copier==='alternate'&&copyReady(site);
  }
  const {journey,entrance}=RailGuide;
  const trips={
    central:journey('market','central','海湾中央站北侧大屏'),
    mirror:journey('central','mirror','镜湖文化区'),
    press:journey('mirror','central','海湾中央站北侧大屏'),
    docks:journey('central','docks','东埠港'),
    cape:journey('docks','cape','清岬湿地公园'),
    sail:journey('cape','sail','白帆岛'),
    marina:journey('sail','marina','帆影码头'),
    airport:journey('sail','airport','白帆机场 T1')
  };
  const isCinema=b=>b.name==='星光影城'||b.use==='cinema';
  const screenReady=hall=>!AssetDamage.destroyed(hall.projectorKey)&&screenIntact(hall);
  function screenIntact(hall){
    const {id,level,screenKey,projX,projZ,screenX,screenZ}=hall;
    if(AssetDamage.destroyed(screenKey))return false;
    const floor=BuildingDamage.floor(id,level);
    return !floor||!floor.lost(projX,projZ)&&!floor.lost(screenX,screenZ);
  }
  const screens=CITY3D.allBuildings.filter(isCinema).map(b=>({
    id:b.id,name:b.name,x:b.entrance.x,z:b.entrance.y-.5,
    halls:b.floors.slice(1).map((_,i)=>StoryVenue.auditorium(FloorPlans.generate(b,i+1))),
    get hall(){return this.halls.find(screenReady);},
    get venue(){return this.name+' '+(this.hall.level+1)+'F 放映厅';}
  }));
  function cinemaAt(id){
    return screens.find(s=>s.id===id&&canVisit(s));
  }
  const starlight=screens.find(b=>b.name==='星光影城');
  const outdoor=CITY3D.fillers.filter(f=>f.district==='commercial'&&f.kind==='opencinema').slice(0,4)
    .map(f=>({name:'骑楼露天影院',venue:'骑楼露天影院',outdoor:true,x:f.x0+(f.w||8)*.5,z:f.y0+(f.h||8)*.35}));
  function cinema(){
    return screens.find(canVisit)||outdoor[0];
  }
  function flightPossible(){
    return TIDE_RUNAWAY.active()||!CITYBREACH.ruined(TIDE_SITE.terminal.id)&&
      TIDE_T1.gates.some(g=>!TIDE_STRUCTURE.destroyed(g.id));
  }
  function finaleHint(){
    const airport=flightPossible()?'，白帆机场 T1（'+trips.airport.brief+'）':'';
    return '帆影码头潮声号（'+trips.marina.brief+'）'+airport+'，或沿白帆北岛主路前往核电站。';
  }
  function reserved(b){
    if(!b||TideStory.state.interrupted)return false;
    return isCinema(b)||Chapter3CBD.owns(b)||Chapter45MirrorMetro.owns(b)||
      Chapter78PortCape.owns(b)||Chapter910SailFinale.owns(b);
  }
  // 导播塔、火锅宴和董事会原本就能直接触发。只影响提示顺序的前置地点不设为硬门槛。
  function blocked(){
    const c2=Chapter2Arcade,c3=Chapter3CBD,c45=Chapter45MirrorMetro;
    const c78=Chapter78PortCape,c9=Chapter910SailFinale;
    if(c9.activeStage===1){
      if(!c9.boardDone&&!canVisit(c9.sites.gate))return [TideStory.chapter,'白帆之门董事会已毁'];
    }else if(c78.activeStage===2){
      if(!c78.hotpotDone&&!canVisit(c78.cape.hotpot))return [8,'灯塔酒店的对质宴会厅已毁'];
    }else if(c78.activeStage===1){
      if(c78.possible()<2)return [7,'东埠港可完成的现场已不足两处'];
    }else if(c45.stage===1){
      if(c45.possible()<2)return [4,'镜湖文化区可完成的现场已不足两处'];
    }else if(c3.stage>0&&c3.stage<4){
      if(!c3.towerDone&&!canVisit(c3.SITES.tower))return [3,'中央广播塔总控台已毁'];
    }else if(c2.stage>0&&!c2.cinDone&&!cinema()){
      return [2,'所有放映场地均已毁'];
    }
    return null;
  }
  return {position,equipmentKey,mainReady,copyReady,screenReady,screenIntact,cinemaAt,blocked,reserved,flightPossible,finaleHint,canVisit,trips,entrance,isCinema,cinema,outdoor,starlight};
})();
