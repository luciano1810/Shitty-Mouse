// 首层预览、已预热的门厅和当前楼层共用世界坐标与本局状态。
function lobbyPreview(space){
  const refreshStructure=(rec,level)=>{
    if(space.staged?.building===rec.b&&!space.staged.built)discardLobby();
    DamagedRooms.refresh(rec,level,[space.current,space.preview,space.staged,space.ride,space.climb]);
    if(space.preview?.building===rec.b)updateApertures();
  }
  const previewPlan=()=>space.preview?.plan;
  function previewCats(){
    if(!G.pursuit || G.floor)return [];
    // 一楼回望门外仍能看见街上的猫，不把它们加入本层的活动列表。
    if(G.inBuilding)return space.current&&space.current.level===(space.current.building.streetLevel||0) && !space.current.building.airport &&
      !space.climb && space.ride?.phase!=='move' && WorldManager.inside() ? WorldManager.streetActors().cats : [];
    if(!space.preview)return [];
    const {building,plan}=space.preview;
    if(!space.preview.cats){
      if(!space.preview.grid)space.preview.grid=interiorGrid(plan);
      space.preview.cats=WorldManager.previewCats(building,plan.level,plan,()=>
        CITYCATS.preview(building,plan.level,plan,space.preview.grid));
    }
    return space.preview.cats;
  }
  function releasePreview(keepNearby=false){
    if(space.preview){
      if(keepNearby){
        space.preview.built.group.removeFromParent();
        const {building,level,built,plan,grid,sig}=space.preview;
        space.staged={building,level,built,plan,grid,sig,warmed:true};
      }else CityRooms.put(space.preview);
      space.preview=null;
      if(!space.current)space.view.setIndoorVisible(false);
    }
    CITYBREACH.setPortal(null);
    CONTACT3.threshold(null);
  }
  function discardLobby(){
    if(space.staged)CityRooms.put(space.staged);
    space.staged=null;
  }

  // 远处先生成布局，靠近时分帧上传。真正开门就在这一份楼层上收尾。
  function prepareLobby(b,finish){
    if(space.staged&&space.staged.building!==b)discardLobby();
    if(!space.staged){
      space.staged=CityRooms.acquire(b,b.streetLevel||0);
      space.staged.warmed=!!space.staged.built;
    }
    const built=CityRooms.build(space.staged,finish);
    if(!built||finish)return;
    if(!space.staged.warmed){
      space.staged.warm??=SceneSubmit.createPrewarmer(built.group);
      space.staged.warmed=!space.staged.warm||space.staged.warm(2.2);
    }else space.staged.grid??=interiorGrid(space.staged.plan);
  }
  function showLobby(b){
    if(CITYBREACH.ruined(b.id))return false;
    if(!G.inBuilding&&space.preview?.building!==b){
      releasePreview();
      prepareLobby(b,true);
      space.preview=space.staged;
      space.staged=null;
      CITYBREACH.applyRoom(space.preview.plan);
      space.view.addRoom(space.preview.built);
      space.view.setIndoorVisible(true);
    }
    if(!b.newBay)CITYBREACH.setPortal(b,space.doorState.opening);
    return true;
  }
  function updateApertures(){
    const d=space.doorState;
    const p=space.current&&space.current.level===(space.current.building.streetLevel||0)?space.current.plan:space.preview?.plan;
    if(!p || !d.opening || p.buildingId!==d.building?.id || space.ride || space.climb){
      CONTACT3.threshold(null);
      return;
    }
    const openings=CITYBREACH.entrances(d.building.id);
    d.breaches=openings;
    CONTACT3.threshold(p,d.k>.035?[d.opening,...openings]:openings);
  }
  return {refreshStructure,previewPlan,previewCats,releasePreview,discardLobby,prepareLobby,showLobby,updateApertures};
}
