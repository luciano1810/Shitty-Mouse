// 只改当前楼层的运行时副本。重新进楼也从同一份结构记录应用破口和失去支撑的物品。
const DamagedRooms=(()=>{
  function erase(plan,o){
    const grid=plan.grid;
    function free(x,z){
      const row=grid[z-plan.y0],i=x-plan.x0;
      if(row?.[i]!=='X')return;
      const floor=o.floorCh||'x';
      row[i]=floor;
      if(plan===CITYGAME.current()?.plan){
        MAP[0].grid[z][x]=floor;
        MAP[0].free.push({x,y:z});
      }
    }
    // 弯曲或斜放的家具可共占一格。最后一个实体离开才把该格还给寻路。
    if(o.occupiedCells){
      for(const {x,z,slots} of o.occupiedCells)if(slots.every(i=>plan.slots[i].broken))free(x,z);
    }else for(let z=o.y;z<o.y+(o.h||1);z++)for(let x=o.x;x<o.x+(o.w||1);x++)free(x,z);
  }
  function apply(plan){
    const floor=BuildingDamage.floor(plan.buildingId,plan.level);
    if(!floor?.removed)return;
    plan.loss=floor;
    for(const o of plan.objs){
      if(o.broken||o.core||!floor.lost(o.centerX??o.x+(o.w||1)*.5,o.centerZ??o.y+(o.h||1)*.5))continue;
      if(plan.panels){
        CITYPARTS.remove(o,true);
        ItemStore.detach(o);
      }else o.broken=true;
      o.solid=false;
      erase(plan,o);
    }
    for(const r of floor.sections)for(let z=r.z0;z<r.z1;z++)for(let x=r.x0;x<r.x1;x++){
      const row=plan.grid[z-plan.y0],i=x-plan.x0;
      if(r.bay||row[i]==='X')row[i]='x';
      if(r.bay){
        const panel=plan.panels?.get(x+','+z);
        if(panel)CITYPARTS.remove(panel,true);
      }
    }
  }
  function bind(plan,built){
    const rec=BuildingDamage.states.get(plan.buildingId);
    if(!rec?.structure||plan.boundRevision===rec.revision)return;
    apply(plan);
    const floor=plan.loss;
    if(floor){
      CONTACT3.room(plan).excise(floor);
      if(plan===CITYGAME.current()?.plan){
        const cur=CITYGAME.current();
        cur.grid=interiorGrid(plan);
        MAP[0].free=cur.grid.free;
        MAP[0].grid=cur.grid.grid;
      }
    }
    SectionView.room(plan,built.group);
    plan.boundRevision=rec.revision;
  }
  function refresh(rec,level,rooms){
    for(const room of rooms){
      if(room?.plan?.buildingId!==rec.b.id||!room.built)continue;
      const {plan,built}=room;
      if(plan.level>level||plan.level<level-1){
        // 远层只有回廊模型需要刷新，避免重置当前层接触面和寻路。
        if(plan.atrium&&!plan.marina)SectionView.room(plan,built.group);
        continue;
      }
      bind(plan,built);
      if(room!==CITYGAME.current())room.grid=interiorGrid(plan);
    }
  }
  return {apply,bind,refresh,erase};
})();
