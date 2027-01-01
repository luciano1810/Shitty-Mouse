// 破口挂接到墙体、地块、室内与临时大堂。冷却后的室内重建时仍从同一记录恢复。
const CityWalls=wallLayout({
  corner:(x,z)=>TIDE_MARINA.corner(x,z),
  closest:(level,x,z)=>TIDE_MARINA.closest(level,x,z),
  hasPane:(level,x,z)=>TIDE_STRUCTURE.hasPane(level,x,z)
});
const Openings=(()=>{
  const {states,key,ruined}=BuildingDamage;
  const {aperture,unpatch}=BuildingCuts;
  const {invalidate}=BreachTrim;
  const {edge}=CityWalls;
  const restores=[],passages=[];
  let permanentCount=0;
  function registerPassages(city){
    const entries=city.allBuildings.flatMap(b=>b.passages||[]);
    passages.splice(0,permanentCount,...entries);
    permanentCount=entries.length;
  }
  let portal=null;
  // 临时开门由 portal 管理。碎门的裁切随本局受损记录保留，只裁门扇所在的实例。
  const shattered=new Map();
  function shatterEntry(b){
    if(shattered.has(b.id))return;
    const {px,pz,nx,nz}=BuildingDoors.mounting(b);
    if(b.skyline){
      const cut=BuildingCuts.box(px,pz,0,3.02,nx?.29:3,nx?3:.29);
      shattered.set(b.id,cut);
      SKYLINE3.root(b.id)?.getObjectByName('entry-skyline')?.traverse(m=>aperture(m,cut));
      return;
    }
    // 同一裁切贯穿背衬、卷帘底杆、门扇和双面五金，保留固定侧板和门楣。
    const cut=BuildingCuts.box(px,pz,.01,2.28,nx?.58:1.08,nx?1.08:.58);
    shattered.set(b.id,cut);
    BreachTrim.shatter(b);
    const model=CB3.buildingAt(b.id);
    if(model?.entryInstance)aperture(model.entryInstance.mesh,cut);
    // 中景楼身是实心盒。只切本楼的中景网格，避免墙皮出现在碎门后面。
    if(model?.lod1&&b.kind!=='parking')aperture(model.lod1,cut);
    for(const m of model?.shell?.children||[])if(m.name.startsWith('entry-'))aperture(m,cut);
    for(const {mesh} of CBAY.shellFor(b.id)||[])if(mesh.name.startsWith('bay:entry-'))aperture(mesh,cut);
  }
  function prepareMaterials(group){
    BuildingCuts.warm(group,CB3.facadeMaterials(),CBAY.facadeMaterials());
  }
  function sync(id,root){
    const rec=states.get(id);
    const lobby=portal?.id===id&&!portal.staticEntry;
    // 远处受损的楼房首次装配近景时也要应用局部楼板破口。
    if(rec?.structure&&!rec.ruined&&rec.b.production==='standard'){
      const slab=root.getObjectByName('cb3-wall:'+id);
      if(slab)for(const f of rec.structure.floors)
        for(const cut of f.viewCuts||[])aperture(slab,cut);
    }
    const broken=shattered.get(id);
    if(broken)root.traverse(m=>{if(m.name.startsWith('entry-'))aperture(m,broken);});
    if(lobby || rec&&!rec.ruined&&(rec.holes.size||rec.shellCuts?.length))root.traverse(m=>{
      if(rec?.shellCuts)for(const cut of rec.shellCuts)aperture(m,cut);
      if(lobby)aperture(m,portal);
      if(rec)for(const h of rec.holes.values())
        if(!rec.structure?.floors[h.lv+(rec.b.streetLevel||0)]?.cleared(h.x,h.z))aperture(m,h);
    });
  }

  function wallMeshes(id,inside,glass){
    if(glass)return (glass.index!=null?TIDE_MARINA:TIDE_STRUCTURE).paneOwner(glass);
    if(states.get(id)?.b.skyline)return SKYLINE3.walls(id);
    if(states.get(id)?.b.museum||states.get(id)?.b.policeStation){
      const walls=[];
      for(const part of (states.get(id).b.museum?MUSEUM:POLICE_STATION).walls())part.traverse(m=>{if(m.isMesh)walls.push(m);});
      return walls;
    }
    if(states.get(id)?.b.hospital)return HOSPITAL.walls(id);
    if(states.get(id)?.b.tvTower){
      const walls=[];
      // 只将裂纹挂到裙楼和观景舱，不把损伤投到电梯井、桅杆和室内设备。
      for(const part of [TVTOWER.parts?.base,TVTOWER.parts?.pod])
        part?.traverse(m=>{if(m.isMesh)walls.push(m);});
      return walls;
    }
    if(states.get(id)?.b.jinghu){
      const walls=[];
      JINGHU.root(id)?.traverse(m=>{if(m.isMesh&&m._kitBaked)walls.push(m);});
      return walls;
    }
    if(states.get(id)?.b.wanxinli){
      // 骑楼内外共用这两层窗墙。门侧花格在外景批次，机芯与活动陈设不挂墙面裂纹。
      const {f1,f2}=WANXINLI.parts||{},walls=[];
      for(const group of [f1,f2,f1?.parent])for(const mesh of group?.children||[])
        if(mesh._kitBaked)walls.push(mesh);
      return walls;
    }
    if(inside){
      const walls=[];
      CITYGAME.current()?.built?.group.traverse(m=>{
        if(m.isMesh&&/^ci3:(shell|reveal-\d+):rough$/.test(m.name))walls.push(m);
      });
      return walls;
    }
    const wall=CB3.buildingAt(id)?.shell?.getObjectByName('cb3-wall:'+id);
    if(wall)return [wall];
    const hosts=new Set();
    for(const {mesh} of CBAY.shellFor(id)||[]){
      if(/^bay:(structure|shop-frame|street-frame):/.test(mesh?.name))hosts.add(mesh);
    }
    return [...hosts];
  }
  function cutShell(id,cut){
    const shell=CBAY.shellFor(id);
    if(shell)for(const it of shell)aperture(it.mesh,cut);
    else{
      const model=CB3.buildingAt(id);
      if(model)sync(id,model.group);
    }
  }
  // 只有当前可见大堂临时切开静态门面。门洞与永久破口分开登记，关门不会补墙。
  function setPortal(b,door,moving=true){
    // 街上接近破口只启用交互。闭门和碎门继续显示原实例，连门框、灯和损伤都不切换。
    const entryOnly=!!b&&!G.inBuilding&&BreachTrim.sharedStreet(b);
    const staticEntry=entryOnly&&!moving;
    if(portal&&b?.id===portal.id&&entryOnly===portal.entryOnly&&staticEntry===portal.staticEntry)return;
    if(portal?.skyDoor)portal.skyDoor.visible=true;
    if(portal)unpatch(portal);
    portal=null;invalidate();
    if(!b || ruined(b.id))return;
    portal={...door,building:b,entryOnly,staticEntry,base:0,door:true,openDeck:CB3.buildingAt(b.id)?.kind==='parking',id:b.id,meshes:new Set()};
    if(staticEntry)return;
    if(b.skyline){
      // 外壳已经有真实的三米宽门洞。近景只用同尺寸活动门替换静态门扇。
      portal.skyDoor=SKYLINE3.root(b.id)?.getObjectByName('entry-skyline');
      if(portal.skyDoor)portal.skyDoor.visible=false;
      return;
    }
    const pad=CBAY.shellFor(b.id)?.length ? .085 : .036;
    BuildingCuts.lobby.set(b.x0+pad,b.y0+pad,b.x1+1-pad,b.y1+1-pad);
    cutShell(b.id,portal);
    const entry=CB3.buildingAt(b.id)?.entryInstance;
    if(entry)aperture(entry.mesh,portal);
  }
  function clearTile(x,z){
    if(x<0 || z<0){
      const f=CITY3D.fringe;
      if(f.cell(x,z)!=='#')return;
      f.setCell(x,z,'c');
      restores.push(()=>f.setCell(x,z,'#'));
    }else{
      const row=MAP.ground.grid[z];
      if(row?.[x]!=='#')return;
      row[x]='c';
      restores.push(()=>{if(row[x]==='c')row[x]='#';});
    }
  }
  function clearPanel(plan,h){
    const panel=plan.panels?.get(h.x+','+h.z);
    if(panel)CITYPARTS.remove(panel,true);
    if(h.lv===0||!plan.skyline&&plan.level&&
        (h.x===plan.x0||h.x===plan.x1||h.z===plan.y0||h.z===plan.y1)){
      const row=plan.grid[h.z-plan.y0];
      if(row?.[h.x-plan.x0]==='#'){
        row[h.x-plan.x0]='x';
        if(plan===CITYGAME.current()?.plan)MAP[0].grid[h.z][h.x]='x';
      }
    }
  }
  function applyRoom(plan){
    DamagedRooms.apply(plan);
    if(plan.marina)return;
    const rec=states.get(plan.buildingId);
    if(rec)for(const h of rec.holes.values())if(plan.level===h.lv+(rec.b.streetLevel||0))clearPanel(plan,h);
  }
  function applyStructure(rec,change){
    const {b}=rec,{level,region}=change;
    const floor=rec.structure.floors[level];
    const cut=region.bay?SectionView.building(rec,change):null;
    if(b.newBay){
      const restore=NEWBAY.section(cut,floor);
      if(level===b.streetLevel)for(const mesh of CITYGAME.groups()?.roads?.userData.gradeCover||[])
        for(const gap of floor.viewCuts||[])aperture(mesh,gap);
      if(restore)restores.push(restore);
    }else if(b.skyline){
      const root=SKYLINE3.root(b.id);
      SectionView.floorCuts(root,floor,true);
      if(cut)root?.traverse(mesh=>aperture(mesh,cut));
    }else if(b.hospital||b.tvTower||b.policeStation||b.museum){
      const venue=b.hospital?HOSPITAL.at(b.id):b.policeStation?POLICE_STATION:b.museum?MUSEUM:TVTOWER;
      // 同一层的承台、收边和地坪共享一组裁切体，避免下一次 floorCuts 清掉上一组。
      const [first,...others]=venue.layers(level);
      SectionView.floorCuts(first,floor,true,.62,b.tvTower&&level===1?TVTowerPlan.stage.h+.01:undefined);
      for(const part of others)part?.traverse(mesh=>{
        for(const gap of floor.viewCuts)aperture(mesh,gap);
      });
      if(cut)venue.root?.traverse(mesh=>aperture(mesh,cut));
    }else if(b.jinghu){
      const root=JINGHU.root(b.id);
      if(root)SectionView.floorCuts(root,floor,true,.4);
      if(cut)root?.traverse(mesh=>aperture(mesh,cut));
    }else if(b.wanxinli){
      // 整跨破坏同步切开裙楼檐口，局部孔只裁本层常驻模型，车站另有自己的楼板。
      const part=level<4?'f'+(level+1):level===4?'workshop':'room';
      // 五楼修配廊与四楼茶园之间另有一层裙楼顶板，沿同一破口贯穿。
      const depth=level===4?floor.base-b.floors[3].y-b.floors[3].height+.39:.39;
      SectionView.floorCuts(WANXINLI.parts?.[part]||WANXINLI.root,floor,true,depth);
      if(level===4)WANXINLI.parts?.podium?.traverse(mesh=>{
        for(const gap of floor.viewCuts)aperture(mesh,gap);
      });
      if(cut)WANXINLI.root?.traverse(mesh=>aperture(mesh,cut));
    }else if(b.marina)TIDE_MARINA.section(cut,floor);
    else if(b.airport){
      if(cut)TIDE_STRUCTURE.removeWing(floor);
      TIDE_AIRPORT.clearPreview();
      TIDE_TERMINAL.section(cut,floor);
    }
    else{
      if(cut)cutShell(b.id,cut);
      // LOD0 的楼板已并入墙体批次。整跨失稳仍由 shellCuts 处理。
      if(b.production==='standard'&&(!cut||floor.viewCuts?.length)){
        const slab=CB3.buildingAt(b.id)?.shell?.getObjectByName('cb3-wall:'+b.id);
        SectionView.floorCuts(slab,floor,true);
      }
    }
    if(cut){
      if(level===(b.streetLevel||0)&&!b.airport&&!b.marina){
        if(b.production==='standard')BreachTrim.exposeGround(b);
        // 倒下的外墙沿原门槛进出。地块内部仍归室内，不能在街层穿入剩余半栋。
        for(let z=region.z0;z<region.z1;z++)for(let x=region.x0;x<region.x1;x++){
          if(x!==b.x0&&x!==b.x1&&z!==b.y0&&z!==b.y1)continue;
          // 新湾城的曲面退进街面地块。门槛仍在原地块边缘，穿过后沿实测内衬通行。
          if(!b.newBay&&!floor.exposed(x,z))continue;
          const h=edge(b,x,z,0);
          if(h.x!==x||h.z!==z||rec.holes.has(key(0,x,z)))continue;
          clearTile(x,z);
          passages.push(h);
        }
        CITYDAMAGE.dirtyFloor(0,region.x0,region.z0,region.x1-1,region.z1-1);
      }
      for(const h of rec.holes.values())if(h.lv+(b.streetLevel||0)===level&&floor.cleared(h.x,h.z))unpatch(h);
    }
    invalidate();
    CITYGAME.refreshStructure(rec,level);
  }
  function breach(b,h,inside){
    const {lv}=h;
    if(b.newBay){
      const restore=NEWBAY.breach(h);
      if(restore)restores.push(restore);
    }
    if(!lv&&!b.marina){
      if(b.production==='standard')BreachTrim.exposeGround(b);
      if(!b.airport)clearTile(h.x,h.z);
      if(h.facets)passages.push(...h.facets);
      else passages.push(h);
    }
    if(inside&&!b.marina)clearPanel(CITYGAME.current().plan,h);
    else if(!lv && CITYGAME.previewPlan()?.buildingId===b.id)clearPanel(CITYGAME.previewPlan(),h);
    if(b.skyline||b.wanxinli||b.jinghu||b.hospital||b.tvTower||b.policeStation||b.museum){
      for(const mesh of wallMeshes(b.id,inside))aperture(mesh,h);
    }else if(b.marina)TIDE_MARINA.broken(h);
    else if(b.airport){
      TIDE_TERMINAL.changeExterior(h);
      const p=TIDE_AIRPORT.preview()?.plan;
      if(p?.level===lv)clearPanel(p,h);
    }
    else cutShell(b.id,h);
  }
  function removeBlock(rec){
    const {b}=rec;
    invalidate();
    if(rec.shellCuts)BuildingCuts.release(rec.shellCuts);
    if((b.production==='standard'||b.skyline||b.wanxinli||b.jinghu||b.hospital||b.tvTower||b.policeStation||b.museum)&&rec.structure)
      for(const f of rec.structure.floors)if(f.viewCuts)BuildingCuts.release(f.viewCuts);
    CityRooms.invalidate(b.id);
    if(portal?.id===b.id)setPortal(null);
    if(b.groundCells){
      let mx0=1e9,my0=1e9,mx1=-1e9,my1=-1e9;
      for(const [i,j] of b.groundCells){clearTile(i,j);if(i<mx0)mx0=i;if(j<my0)my0=j;if(i>mx1)mx1=i;if(j>my1)my1=j;}
      CITYDAMAGE.dirtyFloor(0,mx0,my0,mx1,my1);
    }else{
      for(let j=b.y0;j<=b.y1;j++)for(let i=b.x0;i<=b.x1;i++)clearTile(i,j);
      CITYDAMAGE.dirtyFloor(0,b.x0,b.y0,b.x1,b.y1);
    }
  }
  function ruin({b,holes}){
    for(const opening of holes.values())unpatch(opening);
    CB3.ruin(b.id,true);CBAY.ruin(b.id,true);
  }
  function nearby(x,z){
    let best=null,d2=42;
    for(const h of passages){
      if(ruined(h.id)||h.id===TIDE_SITE.terminal.id)continue;
      const dx=x-h.cx,dz=z-h.cz,dist=dx*dx+dz*dz;
      if(dist<d2){best=h;d2=dist;}
    }
    return best;
  }
  function reset(){
    setPortal(null);
    shattered.clear();
    BreachTrim.resetOpenings();
    BuildingCuts.reset();
    for(const rec of states.values())if(rec.ruined){
      if(!rec.b.legacy){CB3.ruin(rec.b.id,false);CBAY.ruin(rec.b.id,false);}
    }
    for(const fn of restores.reverse())fn();
    restores.length=0;passages.length=permanentCount;
    if(states.size)CITYUI.invalidateDamage();
  }
  return {registerPassages,sync,shatterEntry,wallMeshes,applyRoom,applyStructure,setPortal,prepareMaterials,nearby,breach,removeBlock,ruin,reset,
    entrances:id=>passages.filter(h=>h.id===id&&!ruined(id)),
    get count(){return passages.length-permanentCount;},get portal(){return portal;}};
})();
