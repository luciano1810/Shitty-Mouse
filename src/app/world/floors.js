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
    if(plan.liveInterior)CITYACT.listIndoor(plan);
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
      if(level===(building.streetLevel||0))
        rat.ang=({N:Math.PI/2,S:-Math.PI/2,W:0,E:Math.PI})[building.entrance.dir] ?? rat.ang;
      rat.path=[];
    }
    WorldManager.enter(building,level,plan);
    StructuralFalls.arrive(plan.buildingId,plan.level);
    StructuralFalls.contents(building,level);

    if(!opts.walk)C3.snap();
    // 老城本身也在城市天际线里。只有老宅自己的室内和 T1 局部坐标系需要隔离。
    W3.setVisible(!building.legacy&&!building.airport);
    const away=level!==(building.streetLevel||0)?building.id:null;
    CBAY.setIndoor(away);
    CB3.setIndoor(away);
    CITYUI.setIndoor({building,level,plan});
  }
  // 桥中心左右各有一米重叠。借用已预览的同层房间，不经过离楼、落地或出生点逻辑。
  function crossHospital(){
    const p=space.current?.plan;
    if(!p?.hospital||!p.adjoining||space.ride||space.climb||G.fall)return;
    const {x,z,half}=HospitalPlan.bridge;
    const dx=rat.x/TILE-x,dir=p.hospitalWest?1:-1;
    if(dir*dx<=0||Math.abs(rat.y/TILE-z)>half)return;
    const b=CITY3D.getBuilding(p.adjoining),level=p.level;
    if(CITYBREACH.ruined(b.id)||BuildingDamage.floor(b.id,level)?.gap(rat.x/TILE,rat.y/TILE)){
      rat.x=(x-dir*.01)*TILE;rat.vx=0;return;
    }
    WorldManager.releaseConcourse();
    const room=CityRooms.acquire(b,level);
    prepareFloor(room);
    clearElevator();
    activate(room,{walk:true});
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
    // 预览层归还原缓存后即可由下面的 acquire 原样接手，也允许从车站直接传送到别处。
    const view=WorldManager.concourse();
    const handoff=opts.walk&&view?.complete&&view.plan===space.preview?.plan&&space.preview.building===b&&
      (level??space.preview.level)===space.preview.level;
    if(!handoff)WorldManager.releaseConcourse();
    if(BAYRAIL.active())BAYRAIL.reset();
    if(space.current)leaveBuilding();
    if(rat.stairway){disembark(rat.stairway);rat.stairway=null;}
    if(rat.deck?.roof)rat.deck=null;
    const street=b.streetLevel||0;
    const lv=clamp(level===undefined?street:level|0,0,b.floors.length-1);
    const cross=opts.walk&&space.preview?.building===b&&space.preview.level===lv&&
      (lv===street||b.newBay&&lv===1&&opts.passage);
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
    else if(!walk&&lv===street)updateDoor(0);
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
    if(to===(b.streetLevel||0))updateDoor(0);
    return true;
  }

  // 破墙和电视塔翻栏共用同一次交接。保留脚下世界标高和起跳速度，
  // 坠落期间由 updateFall 处理屋面、残骸、街道以及落地伤害。
  function launchFall(ux,uz,distance,lipEnd=0,lipY=0){
    const height=floorBaseY()+rat.jumpY,speed=-(rat.jumpVy||0);
    const duration=2*distance/Math.max(CFG.ratSpeed/TILE,(ux*rat.vx+uz*rat.vy)/TILE);
    leaveBuilding({curb:true});
    playerSupport();
    rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.coyoteT=rat.dashT=rat.glideT=0;
    const launch={x:rat.x,y:rat.y,ux,uz,distance,duration,t:0,lipEnd,lipY};
    G.fall={height,speed,cause:'fall',launch};
    return true;
  }
  function clearDistance(b,x,z,ux,uz){
    let distance=1;
    while(distance<32&&SkylinePlan.footprint(b,x+ux*distance,z+uz*distance))distance+=.5;
    return distance;
  }
  function throughBreach(p,b,x,z){
    const level=p.level-(b.streetLevel||0);
    if(level<=0||!(p.skyline||p.tvTower||b.production==='standard'||b.infill||b.fringe))return false;
    const holes=BuildingDamage.states.get(b.id)?.holes;
    if(!holes?.size)return false;
    for(const h of holes.values()){
      if(h.lv!==level)continue;
      for(const q of h.facets||[h]){
        const u=x-q.cx,v=z-q.cz,depth=u*q.nx+v*q.nz;
        if(depth<=0||depth>1||Math.abs(u*q.nz-v*q.nx)>(q.half??.5)+.025)continue;
        // 两翼、连桥和阳台可能在窗外继续承重。先走到楼板的实际尽头。
        if(p.skyline){
          const a=x-p.site.x,c=z-p.site.z;
          if(p.design.parts.some(t=>SkylinePlan.contains(t.loop,a,c))||
             p.design.decks.some(d=>SkylinePlan.contains(d,a,c)))return false;
          return launchFall(q.nx,q.nz,clearDistance(b,x,z,q.nx,q.nz));
        }
        if(p.tvTower&&TVTowerPlan.contains(level,x,z))return false;
        return launchFall(q.nx,q.nz,p.tvTower?2.5:1.25);
      }
    }
    return false;
  }
  function jumpOffRoof(){
    if(!space.current||space.ride||space.climb||!space.saved||G.fall)return false;
    const {plan:p,building:b}=space.current,x=rat.x/TILE,z=rat.y/TILE;
    if(throughBreach(p,b,x,z))return true;
    // 已被挤到封闭楼层外时，从本层可达格找回落脚点，不能沿街道继续空走。
    if(outsideEnclosedFloor(p,x,z)){
      const spot=nearestFreeSpot(rat.x,rat.y,0)||space.current.grid.spawn;
      rat.x=spot.x;rat.y=spot.y;
      rat.vx=rat.vy=rat.dashT=0;
      playerSupport();
      return false;
    }
    const terrace=p.skyline&&p.design.decks.length||p.policeStation&&p.level===3||p.hospital&&p.level===4;
    if((p.program!=='roof'&&!p.roofEdges&&!terrace)||!(rat.jumpY>0))return false;
    const inset=p.meta.thinWalls?0:.5;
    // 西翼屋面接连廊，过桥由 crossHospital 处理。其余边界按实际弧形栏杆取外法线。
    if(p.hospital){
      const w=p.hospitalWest;
      if(HospitalPlan.contains(w,p.level,x,z))return false;
      const [u,v,width,d,r]=HospitalPlan.boundary(w,p.level);
      const a=x-HospitalPlan.cx-u,b=z-HospitalPlan.cz-v;
      const dx=a-clamp(a,r-width/2,width/2-r),dz=b-clamp(b,r-d/2,d/2-r),len=Math.hypot(dx,dz);
      const ux=dx/len,uz=dz/len,height=floorBaseY()+rat.jumpY,speed=-(rat.jumpVy||0);
      const distance=w?1.16:3.66,duration=2*distance/Math.max(CFG.ratSpeed/TILE,(ux*rat.vx+uz*rat.vy)/TILE);
      leaveBuilding({curb:true});
      playerSupport();
      rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.coyoteT=rat.dashT=rat.glideT=0;
      G.fall={height,speed,cause:'fall',launch:{x:rat.x,y:rat.y,ux,uz,distance,duration,t:0,lipEnd:.38,lipY:p.floorY+.38}};
      return true;
    }
    if(p.policeStation&&terrace){
      if(PolicePlan.contains(3,x,z))return false;
      // 取圆角护栏的外法线，沿当前跳跃轨迹离开平台。落地仍由统一坠落逻辑判定。
      const [u,v,w,d,r]=PolicePlan.terrace;
      const a=x-PolicePlan.cx-u,b=z-PolicePlan.cz-v;
      const dx=a-clamp(a,r-w/2,w/2-r),dz=b-clamp(b,r-d/2,d/2-r),len=Math.hypot(dx,dz);
      const ux=dx/len,uz=dz/len,height=floorBaseY()+rat.jumpY,speed=-(rat.jumpVy||0);
      const distance=1.56,duration=2*distance/Math.max(CFG.ratSpeed/TILE,(ux*rat.vx+uz*rat.vy)/TILE);
      leaveBuilding({curb:true});
      playerSupport();
      rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.coyoteT=rat.dashT=rat.glideT=0;
      G.fall={height,speed,cause:'fall',launch:{x:rat.x,y:rat.y,ux,uz,distance,duration,t:0,
        lipEnd:.79,lipY:PolicePlan.heights[3]+.28}};
      return true;
    }
    if(p.skyline){
      const {site,design}=p;
      if(!design.decks.length||design.decks.some(d=>SkylinePlan.contains(d,x-site.x,z-site.z))||
         design.parts.some(t=>SkylinePlan.contains(t.loop,x-site.x,z-site.z)))return false;
      // 按跨越的实际栏杆向外抛出，直到避开首层退台。保留离开栏杆时的方向和高度。
      const rail=p.fittings.find(f=>f.type==='rail'&&Math.hypot(f.x-x,f.z-z)<.69);
      if(!rail)return false;
      const ux=-Math.sin(rail.yaw),uz=-Math.cos(rail.yaw);
      return launchFall(ux,uz,clearDistance(b,x,z,ux,uz),.18,p.floorY+.91);
    }
    if(p.tvTower){
      const {cx,cz,roofRadius,radii}=TVTowerPlan;
      const radius=Math.hypot(x-cx,z-cz);
      if(radius<roofRadius)return false;
      // 露台比裙楼收进了数米。越过栏杆后继续向外走抛物线，避开下方的挑檐；
      // 屋顶出口不能像矩形楼那样直接吸到“下一格”，那里仍然是塔身。
      const ux=(x-cx)/radius,uz=(z-cz)/radius,[a,b]=radii[0];
      const rim=1/Math.hypot(ux/a,uz/b),distance=rim+1-radius;
      // 外圈银色压顶高 35 厘米，最外侧装饰环的半径为 9.455 米。
      return launchFall(ux,uz,distance,9.46-radius,TVTowerPlan.levels.roof+.35);
    }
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
    const openExit=level===(building.streetLevel||0)||building.newBay&&level===1&&opts.passage;
    const walk=!!opts.walk&&openExit&&!space.ride&&!space.climb&&!CITYBREACH.ruined(building.id);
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
    if(snap)C3.snap();
    CITYUI.setIndoor(null);
    return true;
  }
  // 折返、离开和到达共用梯段还原，缓存中的目标层不能残留隐藏的梯段。
  function restoreStairs(){
    for(const layer of space.climb.proxies)layer.visible=true;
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
  return {prepareFloor,activate,crossHospital,enterBuilding,leaveBuilding,dropFloor,jumpOffRoof,restoreStairs,reset};
}
