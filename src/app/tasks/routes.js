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
  const connectivity=storyConnectivity({
    tile:TILE,
    reach:Interactions.reach/TILE,
    landingLevel:StructuralFalls.landingLevel,
    run:()=>G.pursuit,
    plan:(b,lv)=>FloorPlans.generate(b,lv),
    assetRev:()=>AssetDamage.roomDamage(),
    breaches:id=>CITYBREACH.entrances(id),
    wallOpen(b,level,x,z,fd){
      if(fd?.cleared(x,z))return true;
      const extLv=level-(b.streetLevel||0);
      if(BuildingDamage.open(b.id,extLv,x,z))return true;
      if(AssetDamage.destroyed(b.id+':'+level+':wall:'+x+','+z))return true;
      return false;
    },
    objBroken(plan,o,idx,fd){
      if(o.broken)return true;
      const key=AssetDamage.fixtureKey(plan,o,idx);
      if(AssetDamage.destroyed(key))return true;
      if(fd?.lost(o.x+(o.w||1)*.5,o.y+(o.h||1)*.5))return true;
      return false;
    },
    targetOpen(b,plan,lv,x,z,gx,gz,fd){
      if(x===gx&&z===gz)return true;
      const steps=Math.max(Math.abs(gx-x),Math.abs(gz-z));
      for(let i=1;i<steps;i++){
        const mx=Math.round(x+(gx-x)*i/steps),mz=Math.round(z+(gz-z)*i/steps);
        const ch=plan.grid[mz-plan.y0]?.[mx-plan.x0];
        if(ch==='#'&&!this.wallOpen(b,lv,mx,mz,fd))return false;
      }
      return true;
    },
    playerInside(id){
      if(G.inBuilding?.id!==id)return null;
      return {level:G.inBuilding.level,x:rat.x/TILE,z:rat.y/TILE};
    },
    terminalAccess(){
      const t=TIDE_SITE.terminal,[x,z]=t.entrance;
      const curb=CITYDECK.below(x,z,t.storey+.1);
      return {curb:curb?.h.id==='fy-dep'&&!RoadCuts.gap(x,z,t.storey),
        station:BAYRAIL.terminalOpen(t.stationV)};
    },
    specialEntries(b,street,access){
      const out=[];
      if(b.museum){
        for(const g of MuseumPlan.gates)out.push({level:0,x:g.x,z:g.z});
      }else if(b.newBay){
        for(const p of newBayArcades){
          for(const h of p.openings){
            out.push({level:2,x:Math.floor(h.cx-h.nx),z:Math.floor(h.cz-h.nz)});
          }
        }
        out.push({level:1,x:613,z:241});
      }else if(b.marina){
        out.push({level:0,x:b.x0+37,z:b.y1-1});
        out.push({level:2,x:b.x0+37,z:b.y0+2});
      }else if(b.airport){
        const t=TIDE_SITE.terminal;
        const z=b.y0+Math.floor(t.entranceV);
        out.push({level:0,x:Math.floor(street.sideExit.x),z:b.y0+1});
        out.push({level:0,x:b.x0+1,z});
        if(access.curb)out.push({level:1,x:b.x0+1,z});
        if(access.station)out.push({level:1,x:b.x1-1,z:b.y0+Math.floor(t.stationV)});
      }
      return out;
    },
    galleryLinks(b,lv,x,z){
      const {toe,top,offset}=newBayGallery,cx=newBayTree.x,out=[];
      for(const sign of [-1,1]){
        const axis=cx+sign*offset,ax=Math.floor(axis);
        if(x!==ax)continue;
        // 梯段在平面图上标为墙，连接的是梯前、梯后两块可站立的地面。
        if(lv<4&&z===toe-1&&StructuralFalls.galleryOpen(b.id,lv,lv+1,axis))out.push({level:lv+1,x:ax,z:top});
        if(lv>2&&z===top&&StructuralFalls.galleryOpen(b.id,lv,lv-1,axis))out.push({level:lv-1,x:ax,z:toe-1});
      }
      return out;
    }
  });
  function mainReady(site){
    if(AssetDamage.destroyed(equipmentKey(site,'main')))return false;
    const {x,z}=position(site);
    return connectivity.reachable(CITY3D.getBuilding(site.id),site.targetLevel,x,z,site.dropRadius);
  }
  function copyReady(site){
    if(!site.copier||AssetDamage.destroyed(equipmentKey(site,'copier')))return false;
    const {subX,subZ}=position(site);
    return connectivity.reachable(CITY3D.getBuilding(site.id),site.targetLevel,subX,subZ);
  }
  // 换乘、飞行及坠落中不能用正下方的岛屿替玩家选起点。
  const {journey,entrance,islands}=RailGuide;
  function connected(x,z){
    if(BAYRAIL.active()||TIDE_FERRY.riding()||TIDE_RUNAWAY.active()||G.fall)return true;
    const door=G.inBuilding?.building?.entrance;
    const from=door?islands.at(door.x,door.y):islands.at(rat.x/TILE,rat.y/TILE);
    return !!islands.path(from,islands.at(x,z));
  }
  function canVisit(site){
    if(CITYBREACH.ruined(site.id))return false;
    if(site.halls)return connected(site.x,site.z)&&site.halls.some(screenReady);
    if(!connected(site.entrance.x,site.entrance.y))return false;
    return mainReady(site)||site.copier==='alternate'&&copyReady(site);
  }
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
    if(floor&&(floor.lost(projX,projZ)||floor.lost(screenX,screenZ)))return false;
    const b=CITY3D.getBuilding(id);
    if(b?.floors?.length&&!connectivity.reachable(b,level,projX,projZ,hall.dropRadius))return false;
    return true;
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
    return screens.find(canVisit)||outdoor.find(p=>connected(p.x,p.z));
  }
  function flightPossible(){
    if(TIDE_RUNAWAY.active())return true;
    const term=CITY3D.getBuilding(TIDE_SITE.terminal.id);
    if(!term||CITYBREACH.ruined(term.id)||!connected(...TIDE_SITE.terminal.entrance))return false;
    return TIDE_T1.gates.some(g=>!TIDE_STRUCTURE.destroyed(g.id)&&
      connectivity.reachable(term,1,term.x0+g.x,term.y0+40));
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
  // 电视塔、火锅宴和董事会原本就能直接触发。只影响提示顺序的前置地点不设为硬门槛。
  function blocked(){
    const c2=Chapter2Arcade,c3=Chapter3CBD,c45=Chapter45MirrorMetro;
    const c78=Chapter78PortCape,c9=Chapter910SailFinale;
    if(c9.activeStage===1){
      if(!c9.boardDone&&!canVisit(c9.sites.gate))return [TideStory.chapter,'白帆之门董事会已毁或无法抵达'];
    }else if(c78.activeStage===2){
      if(!c78.hotpotDone&&!canVisit(c78.cape.hotpot))return [8,'灯塔酒店的对质宴会厅已毁或无法抵达'];
    }else if(c78.activeStage===1){
      if(c78.possible()<2)return [7,'东埠港可完成的现场已不足两处'];
    }else if(c45.stage>=2&&c45.stage<=4){
      if(!connected(c45.CENTRAL_ST.x,c45.CENTRAL_ST.z))return [TideStory.chapter,'海湾中央站的跨海通道已全部中断'];
    }else if(c45.stage===1){
      if(c45.possible()<2)return [4,'镜湖文化区可完成的现场已不足两处'];
    }else if(c3.stage>0&&c3.stage<4){
      if(!c3.towerDone&&!canVisit(c3.SITES.tower))return [3,'中央电视塔总控台已毁或无法抵达'];
    }else if(c2.stage>0&&!c2.cinDone&&!cinema()){
      return [2,'所有放映场地均已毁或无法抵达'];
    }
    return null;
  }
  return {position,equipmentKey,mainReady,copyReady,screenReady,screenIntact,cinemaAt,blocked,reserved,flightPossible,finaleHint,canVisit,trips,entrance,isCinema,cinema,outdoor,starlight};
})();
