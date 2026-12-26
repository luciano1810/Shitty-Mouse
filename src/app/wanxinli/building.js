// 西关站沿用铁路的站厅和检修口。只在越过门槛时交接室内世界。
const WANXINLI=(()=>{
  let model,building;
  const open=[];
  const state=()=>G.wanxinli??={hits:{}};
  function reset(){G.wanxinli={hits:{}};}
  function build(scene,city){
    building=city.getBuilding(city.stationIndex.hubs.get('west').buildingId);
    const shell={get broken(){return CITYBREACH.ruined(building.id);}};
    model=wanxinliBuilding(city,(...args)=>CONTACT3.cityPart(...args,shell));
    model.trays=[];
    for(const level of [0,2]){
      const p=FloorPlans.generate(building,level);
      p.objs.forEach((o,i)=>{
        if(o.tray)model.trays.push([model.parts[o.tray],AssetDamage.fixtureKey(p,o,i)]);
      });
    }
    return model.root;
  }
  function enter(id,x,z){
    if(!building||!StationEntry.wanxinliGate(id,x,z))return false;
    const level=id==='west'?4:3;
    if(BuildingDamage.floor(building.id,level)?.gap(x,z))return false;
    return CITYGAME.enterBuilding(building,level,{passage:true});
  }
  function step(){
    const here=G.inBuilding;
    if(!here?.building.wanxinli||here.riding||CITYGAME.onStairs()||![3,4].includes(here.level))return;
    const id=here.level===3?'west-g':'west',x=rat.x/TILE,z=rat.y/TILE;
    const gate=StationEntry.wanxinliGate(id,x,z);
    if(!gate||gate.distance(x,z)>0)return;
    const status=BAYRAIL.stationStatus(id);
    if(!status.ruined&&!status.entryRuined&&CITYGAME.leaveBuilding({curb:true})){
      if(BAYRAIL.wanxinliBridge(id,x,z))return;
      CITYGAME.enterBuilding(building,here.level,{passage:true});
    }
    if(gate.nx){rat.x=(gate.x+gate.nx*.32)*TILE;rat.vx=0;}
    else{rat.y=(gate.z+gate.nz*.32)*TILE;rat.vy=0;}
  }
  const {nearby,use}=anchoredFixtureActions('wanxinli',wanxinliActivities);
  // 报时锤可以震落三楼原来那一叠碟。即使三楼已卸载，也按房间的稳定键只结算一次。
  function rattlePlates(fromRat){
    const p=FloorPlans.generate(building,2),slot=p.objs.findIndex(o=>o.wanxinli==='plates');
    const o=p.objs[slot],{x,z,y}=o.anchor,key=AssetDamage.fixtureKey(p,o,slot);
    if(AssetDamage.destroyed(key)||BuildingDamage.floor(building.id,2)?.lost(x,z))return false;
    AssetDamage.remove(key);
    CityRooms.invalidate(building.id,2);
    CITYDAMAGE.record(o.kind,{x,z,y:p.floorY+y,base:p.floorY,scope:building.id+':2'},true,fromRat);
    state().hits.plates=G.t;
    return true;
  }
  function broken(o,fromRat){
    const key=o.wanxinli,s=state();
    if(key==='jam'||key==='weight')s.clockHour??=CityTime.hour;
    s.hits[key]=G.t;
    let text=wanxinliActivities[key][1];
    if(key==='hammer'){
      if(rattlePlates(fromRat))text='钟响了！三楼的瓷碟也震碎了。';
      streetCue('towerBell',1);
    }
    if(fromRat)UI3.toast(text,'info',2.8);
  }
  function update(eye){
    if(!model)return;
    const {root,parts}=model;
    root.visible=(!G.inBuilding||G.inBuilding.id===building.id)&&!CITYBREACH.ruined(building.id)&&
      (eye.y>14||Math.abs(eye.x-220)<360&&Math.abs(eye.z-90)<360);
    const s=state(),minute=CityTime.minute();
    if(s.minute!==minute){
      const hour=CityTime.hour;
      // 跳转时间不追补报时。报时、营业和轮班均读取同一城市时钟。
      const strike=minute%60===0&&minute===s.minute+1&&hour>=7&&hour<=21&&
        s.hits.hammer==null&&s.clockHour==null&&!CITYBREACH.ruined(building.id);
      if(strike){
        s.chimedAt=G.t;
        const d=Math.hypot(rat.x/TILE-223.55,rat.y/TILE-91.13);
        if(d<95&&(!G.inBuilding||G.inBuilding.id===building.id))streetCue('towerBell',.68*(1-d/95));
      }
      s.minute=minute;
      for(const f of building.floors)open[f.level]=RoomShifts.during(f.hours,minute);
    }
    if(!root.visible)return;
    wanxinliClockPose(parts,s,G.t,CityTime.hour);
    wanxinliArcadePose(parts,s,G.t,open);
    for(const [mesh,key] of model.trays)mesh.visible=!AssetDamage.destroyed(key);
    parts.shopOpen.visible=open[4];
    parts.shopClosed.visible=!open[4];
    parts.brokenTea.visible=G.t-s.hits.plates>=.7;
  }
  return {get root(){return model?.root;},get parts(){return model?.parts;},reset,build,enter,step,nearby,use,broken,update};
})();
