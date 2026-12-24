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
  let portal=null;
  function prepareMaterials(group){
    BuildingCuts.warm(group,CB3.facadeMaterials(),CBAY.facadeMaterials());
  }
  function sync(id,root){
    const rec=states.get(id);
    const lobby=portal?.id===id;
    if(lobby || rec&&!rec.ruined&&(rec.holes.size||rec.shellCuts?.length))root.traverse(m=>{
      if(rec?.shellCuts)for(const cut of rec.shellCuts)aperture(m,cut);
      if(lobby)aperture(m,portal);
      if(rec)for(const h of rec.holes.values())
        if(!rec.structure?.floors[h.lv+(rec.b.streetLevel||0)]?.cleared(h.x,h.z))aperture(m,h);
    });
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
  function setPortal(b,door){
    if(portal && b?.id===portal.id)return;
    if(portal)unpatch(portal);
    portal=null;invalidate();
    if(!b || ruined(b.id))return;
    portal={...door,door:true,id:b.id,meshes:new Set()};
    const pad=CBAY.shellFor(b.id)?.length ? .085 : .036;
    BuildingCuts.lobby.set(b.x0+pad,b.y0+pad,b.x1+1-pad,b.y1+1-pad);
    cutShell(b.id,portal);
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
    if(panel){
      for(const {positions,start,end} of panel.ranges){
        positions.array.fill(0,start,end);positions.needsUpdate=true;
      }
      panel.broken=true;
    }
    if(h.lv===0){
      const row=plan.grid[h.z-plan.y0];
      if(row[h.x-plan.x0]==='#'){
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
      if(restore)restores.push(restore);
    }else if(b.marina)TIDE_MARINA.section(cut,floor);
    else if(b.airport){
      if(cut)TIDE_STRUCTURE.removeWing(floor);
      TIDE_AIRPORT.clearPreview();
      TIDE_TERMINAL.section(cut,floor);
    }
    else if(cut)cutShell(b.id,cut);
    if(cut){
      if(level===(b.streetLevel||0)&&!b.airport&&!b.marina){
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
      if(!b.airport)clearTile(h.x,h.z);
      passages.push(h);
    }
    if(inside&&!b.marina)clearPanel(CITYGAME.current().plan,h);
    else if(!lv && CITYGAME.previewPlan()?.buildingId===b.id)clearPanel(CITYGAME.previewPlan(),h);
    if(b.marina)TIDE_MARINA.broken(h);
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
    CITYGAME.invalidateRooms(b.id);
    if(portal?.id===b.id)setPortal(null);
    if(b.airport||b.marina){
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
    BuildingCuts.reset();
    for(const rec of states.values())if(rec.ruined){
      if(!rec.b.legacy){CB3.ruin(rec.b.id,false);CBAY.ruin(rec.b.id,false);}
    }
    for(const fn of restores.reverse())fn();
    restores.length=passages.length=0;
    if(states.size)CITYUI.invalidateDamage();
  }
  return {sync,applyRoom,applyStructure,setPortal,prepareMaterials,nearby,breach,removeBlock,ruin,reset,
    entrances:id=>passages.filter(h=>h.id===id&&!ruined(id)),
    get count(){return passages.length;},get portal(){return portal;}};
})();
