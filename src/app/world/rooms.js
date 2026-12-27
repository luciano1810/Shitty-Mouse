// 本局人物、物品与损毁不属于模型缓存。只接收离场后脱离场景的模型和导航栅格。
const CityRooms=(()=>{
  const cache=new Map(),capacity=12;
  const key=(id,level)=>id+':'+level;
  function signature(b){
    // 普通家具只在当前层或门口预览内受损。中庭水池、外墙和登机桥会影响其他层。
    let sig=(BuildingDamage.states.get(b.id)?.revision||0)+':'+CITYDAMAGE.destroyed(b.id+':pool');
    if(b.airport)for(const gate of TIDE_T1.gates)sig+=TIDE_STRUCTURE.available(gate.id)?'1':'0';
    return sig;
  }
  const valid=room=>!CITYBREACH.ruined(room.building.id)&&room.sig===signature(room.building);
  function discard(k){
    const entry=cache.get(k);
    if(!entry)return;
    cache.delete(k);
    entry.built.dispose();
  }
  function put(room){
    const {building:b,level,plan,built,grid,sig}=room;
    if(!built){
      room.advance?.cancel();
      return;
    }
    if(!valid(room))return built.dispose();
    const k=key(b.id,level);
    built.group.removeFromParent();
    built.setActive(false);
    if(plan.lift)plan.aperture=0;
    discard(k);
    cache.set(k,{building:b,level,plan,built,grid,sig});
    if(cache.size>capacity)discard(cache.keys().next().value);
  }

  // 所有入口独占取出同一份房间。准备中的楼梯、轿厢、门外预览不再占缓存槽。
  function acquire(building,level){
    const k=key(building.id,level),room=cache.get(k),sig=signature(building);
    if(room){
      cache.delete(k);
      if(room.sig===sig){
        CITYBREACH.applyRoom(room.plan);
        if(room.plan.marina&&(level===0||level===2))TIDE_MARINA_FERRY.attach(room.built.group,room.plan);
        return room;
      }
      room.built.dispose();
    }
    const plan=CITYDAMAGE.roomPlan(FloorPlans.generate(building,level));
    return {building,level,plan,built:null,grid:null,sig};
  }

  function build(room,finish=true){
    if(!room.built){
      room.advance??=CI3.prepare(room.building,room.plan);
      room.built=room.advance(finish);
      if(!room.built)return;
      room.advance=null;
    }
    DamagedRooms.bind(room.plan,room.built);
    return room.built;
  }

  function warm(){
    const targets=[['bld-downtown-016',0],['marina-tod',0],['marina-tod',3],[TIDE_SITE.terminal.id,1]];
    for(const [id,level] of targets){
      if(cache.has(key(id,level))||CITYBREACH.ruined(id))continue;
      const room=acquire(CITY3D.getBuilding(id),level);
      room.grid=interiorGrid(room.plan);
      SceneSubmit.prewarmGpu(build(room).group);
      put(room);
    }
  }
  function invalidate(id,level){
    // 相连楼梯与挑空同时影响上下相邻层。整栋倒塌时丢弃该楼的全部模型。
    for(const [k,entry] of cache)if(entry.building.id===id&&
        (level==null||Math.abs(entry.level-level)<=1))discard(k);
  }
  function clear(){for(const k of cache.keys())discard(k);}
  return {acquire,build,put,clear,warm,invalidate,valid};
})();
