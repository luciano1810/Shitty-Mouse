function floorTransfer(space,passage,entry,landing,lobby){
  const {floorBaseY,currentFloorY,disembark}=passage;
  const {forgetDoor,updateDoor}=entry;
  const {buildElevator,clearElevator,parkLift}=landing;
  const {updateApertures}=lobby;
  function prepareFloor(room){
    room.grid??=interiorGrid(room.plan);
    const built=CityRooms.build(room);
    space.view.addRoom(built);
    return built;
  }
  function activate(room,opts){
    const {building,level,plan,grid,built}=room;
    TIDE_FRAME.street(space.view.root,!!building.airport);
    if(space.current){
      CitySources.leave(space.current);
      CityRooms.put(space.current);
    }
    MAP[0]={grid:grid.grid,objs:plan.objs,free:grid.free};
    G.floor=0;
    G.inBuilding={id:building.id,level,building,entrance:building.entrance,riding:!!opts.riding};
    space.current={building,level,plan,grid,built,sig:room.sig,citySources:[]};
    CONTACT3.setRoom(plan);
    if(!space.elevatorRig&&plan.elevator)buildElevator(building,plan);
    if(!space.ride)parkLift();
    CitySources.install(space.current,plan,building,level);
    built.setActive(true);

    if(!opts.walk){
      const hatch=opts.fromRoof&&plan.roofAccess;
      const sp=grid.spawn;
      if(hatch&&!plan.loss?.gap(hatch.x,hatch.z)){
        rat.x=hatch.x*TILE;rat.y=hatch.z*TILE;
      }else{
        rat.x=sp.x;rat.y=sp.y;
      }
      rat.vx=rat.vy=0;
      if(level===0)
        rat.ang=({N:Math.PI/2,S:-Math.PI/2,W:0,E:Math.PI})[building.entrance.dir] ?? rat.ang;
      rat.path=[];
    }
    WorldManager.enter(building,level,plan);
    StructuralFalls.arrive(plan.buildingId,plan.level);
    StructuralFalls.contents(building,level);

    C3.setIndoor(true);
    if(!opts.walk)C3.snap();
    W3.setVisible(false);
    CBAY.setIndoor(level?building.id:null);
    CB3.setIndoor(level?building.id:null);
    CITYUI.setIndoor({building,level,plan});
  }
  function findBuilding(id){
    if(typeof id==='object'&&id)return id;
    if(typeof id==='number')return CITY3D.buildings[id];
    return CITY3D.getBuilding(id)||CITY3D.allBuildings.find(b=>b.name===id);
  }
  function enterBuilding(id,level,opts={}){
    if(!space.view)return false;
    const b=findBuilding(id);
    if(!b||!b.floors?.length||CITYBREACH.ruined(b.id))return false;
    // 特殊入口的预览也可能由站台或路边提前取出。先接手它，再清空车站状态。
    // 直接进楼依旧走出生点，只有实际跨过门槛才保留脚下位置。
    const curb=b.airport?TIDE_AIRPORT.takePreview():b.marina?TIDE_MARINA.takePreview():null;
    if(BAYRAIL.active())BAYRAIL.reset();
    if(space.current)leaveBuilding();
    if(rat.stairway){disembark(rat.stairway);rat.stairway=null;}
    if(rat.deck?.roof)rat.deck=null;
    const street=b.streetLevel||0;
    const lv=clamp(level===undefined?street:level|0,0,b.floors.length-1);
    const cross=opts.walk&&lv===street&&space.preview?.building===b;
    if(!cross)forgetDoor();
    let room=cross?space.preview:curb;
    if(cross)space.preview=null;
    if(room&&room.level!==lv){
      CityRooms.put(room);
      room=null;
    }
    room??=CityRooms.acquire(b,lv);
    space.saved={map:MAP[0],floor:G.floor,x:rat.x,y:rat.y,ang:rat.ang};
    buildElevator(b,room.plan);
    prepareFloor(room);
    space.view.setIndoorVisible(true);
    const walk=!!(cross||opts.curb||opts.passage&&(b.newBay||b.wanxinli||b.jinghu));
    activate(room,{walk,fromRoof:opts.fromRoof});
    if(cross)updateApertures();
    else if(!walk&&!lv)updateDoor(0);
    return true;
  }

  // 楼板、原有中庭和通风口使用同一套换层动作，跨越真实标高时才交接碰撞层。
  function dropFloor(wx,wz){
    if(!space.current||!space.current.level||space.ride||space.climb||G.inHole)return false;
    const plan=space.current.plan,x=rat.x/TILE,z=rat.y/TILE;
    const vent=wx!==undefined;
    if(!vent&&(rat.jumpVy>0||rat.jumpY>.2||rat.onCar||!StructuralFalls.unsupported(plan,x,z)))return false;
    const b=space.current.building,to=space.current.level-1;
    const height=currentFloorY()+CONTACT3.footing(x,z,0)+(rat.jumpY||0);
    if(StructuralFalls.streetBelow(b,to,vent?wx:x,vent?wz:z)){
      const speed=-(rat.jumpVy||0);
      leaveBuilding({curb:true});
      if(vent){rat.x=wx*TILE;rat.y=wz*TILE;}
      playerSupport();
      rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.coyoteT=rat.dashT=0;
      G.fall={height,speed};
      return true;
    }
    const room=CityRooms.acquire(b,to);
    prepareFloor(room);
    activate(room,{walk:true});
    if(vent){rat.x=wx*TILE;rat.y=wz*TILE;}
    playerSupport();
    rat.jumpY=height-currentFloorY()-CONTACT3.footing(rat.x/TILE,rat.y/TILE,0);
    rat.coyoteT=0;
    if(!to)updateDoor(0);
    return true;
  }

  // 天台与街道使用同一平面坐标。只有越过矮墙且外侧有落脚空间时才切回街景。
  function jumpOffRoof(){
    const p=space.current?.plan;
    if((p?.program!=='roof'&&!p?.roofEdges) || space.ride || space.climb || !space.saved || !(rat.jumpY>0))return false;
    const x=rat.x/TILE,z=rat.y/TILE,inset=p.meta.thinWalls?0:.5;
    // 退台层并非矩形。街边矮墙的内侧格与下方街格共用同一个边界，
    // 站厅、连桥和中庭不会被当作街面。
    let dx=0,dz=0,i=Math.floor(x),j=Math.floor(z),parapet;
    if(p.roofEdges){
      for(const {axis,at,dir,min,max} of p.roofEdges){
        const horizontal=axis==='z',u=horizontal?x:z,d=((horizontal?z:x)-at)*dir;
        if(u<min||u>=max||d<0||d>1)continue;
        if(horizontal){dz=dir;j=at-(dir>0?1:0);}
        else{dx=dir;i=at-(dir>0?1:0);}
        parapet=true;
        break;
      }
    }else{
      dx=x<p.x0+inset?-1:x>p.x1+1-inset?1:0;
      dz=z<p.y0+inset?-1:z>p.y1+1-inset?1:0;
      i=clamp(i,p.x0,p.x1);j=clamp(j,p.y0,p.y1);
      parapet=p.panels.get(i+','+j)?.parapet;
    }
    if(!dx&&!dz)return false;
    const cell=space.saved.map.grid[j+dz]?.[i+dx];
    if(!parapet || !cell || BLOCK.has(cell)){
      const margin=inset+.18+HERO3.active.body.reach;
      if(dx)rat.x=(dx<0?i+margin:i+1-margin)*TILE;
      if(dz)rat.y=(dz<0?j+margin:j+1-margin)*TILE;
      return false;
    }
    const height=floorBaseY()+rat.jumpY,speed=-(rat.jumpVy||0);
    leaveBuilding({curb:true});
    playerSupport();
    if(dx)rat.x=(i+dx+.5)*TILE;
    if(dz)rat.y=(j+dz+.5)*TILE;
    rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.coyoteT=rat.dashT=0;
    G.fall={height,speed};
    return true;
  }

  function clearTransit(){
    const target=space.ride||space.climb;
    if(target?.built && target.built!==space.current.built)target.built.dispose();
    space.climb=null;
    space.climbLift=0;
    space.ride=space.lift=null;
    clearElevator();
  }

  function outside(walk){
    space.current=space.saved=G.inBuilding=null;
    CONTACT3.setRoom(null);
    TIDE_FRAME.street(space.view.root,false);
    space.view.setIndoorVisible(walk);
    W3.setVisible(true);
    CBAY.setIndoor(null);
    CB3.setIndoor(null);
  }
  function leaveBuilding(opts={}){
    if(!space.current)return false;
    const {building,level,plan}=space.current;
    const walk=!!opts.walk&&level===(building.streetLevel||0)&&!space.ride&&!space.climb&&!CITYBREACH.ruined(building.id);
    const snap=!walk&&!opts.curb&&!opts.collapse;
    CitySources.leave(space.current);
    if(space.climb)restoreStairs();
    if(walk){
      Casebook.outside(building);
      space.current.built.setActive(false);
      plan.aperture=0;
      space.preview=space.current;
    }else CityRooms.put(space.current);
    clearTransit();
    MAP[0]=space.saved.map;
    G.floor=space.saved.floor;
    if(snap){
      const e=building.entrance;
      rat.x=e?(e.wx??(e.x+.5)*TILE):space.saved.x;
      rat.y=e?(e.wz??(e.y+.5)*TILE):space.saved.y;
      rat.ang=space.saved.ang;
    }
    WorldManager.leave();
    outside(walk);
    if(walk)updateApertures();
    else{space.opened.delete(building.id);forgetDoor();}
    C3.setIndoor(false);
    if(snap)C3.snap();
    CITYUI.setIndoor(null);
    return true;
  }
  // 折返、离开和到达共用梯段还原，缓存中的目标层不能残留隐藏的梯段。
  function restoreStairs(){
    for(const layer of space.climb.proxies)layer.visible=true;
    if(space.climb.preview)space.climb.preview.visible=true;
    const label=space.current.built.group.userData.stairLabel;
    if(label)label.visible=true;
  }

  function reset(){
    if(!space.current)return;
    CitySources.leave(space.current);
    clearTransit();
    space.current.built.dispose();
    MAP[0]=MAP.ground;
    outside(false);
  }
  return {prepareFloor,activate,enterBuilding,leaveBuilding,dropFloor,jumpOffRoof,restoreStairs,reset};
}
