// 本局人物、物品与损毁不属于模型缓存。只接收离场后脱离场景的模型和导航栅格。
function interiorCache(disposeBuilt){
  const cache=new Map(),capacity=12;
  const key=(id,level)=>id+':'+level;
  function signature(b){
    // 普通家具只在当前层或门口预览内受损。中庭水池、外墙和登机桥会影响其他层。
    let sig=(BuildingDamage.states.get(b.id)?.revision||0)+':'+CITYDAMAGE.destroyed(b.id+':pool');
    if(b.airport)for(const gate of TIDE_T1.gates)sig+=TIDE_STRUCTURE.available(gate.id)?'1':'0';
    return sig;
  }
  function discard(k){
    const entry=cache.get(k);
    if(!entry)return;
    cache.delete(k);
    disposeBuilt(entry.built);
  }
  function put(b,level,plan,built,grid){
    if(CITYBREACH.ruined(b.id))return disposeBuilt(built);
    const k=key(b.id,level);
    built.group.removeFromParent();
    if(cache.get(k)?.built!==built)discard(k);
    else cache.delete(k);
    cache.set(k,{building:b,level,plan,built,grid,sig:signature(b)});
    if(cache.size>capacity)discard(cache.keys().next().value);
  }
  function take(b,level){
    const k=key(b.id,level),entry=cache.get(k);
    if(!entry)return null;
    cache.delete(k);
    if(CITYBREACH.ruined(b.id)||entry.sig!==signature(b)){
      disposeBuilt(entry.built);
      return null;
    }
    return entry;
  }
  function warm(scene,findBuilding){
    const targets=[['bld-downtown-016',0],['marina-tod',0],['marina-tod',3],[TIDE_SITE.terminal.id,1]];
    for(const [id,level] of targets){
      if(cache.has(key(id,level))||CITYBREACH.ruined(id))continue;
      const b=findBuilding(id);
      const plan=CITYDAMAGE.roomPlan(FloorPlans.generate(b,level));
      const grid=interiorGrid(plan);
      const built=CI3.build(scene,b,level,plan);
      SceneSubmit.prewarmGpu(built.group);
      put(b,level,plan,built,grid);
    }
  }
  function invalidate(id,level){
    // 相连楼梯与挑空同时影响上下相邻层。整栋倒塌时丢弃该楼的全部模型。
    for(const [k,entry] of cache)if(entry.building.id===id&&
        (level==null||Math.abs(entry.level-level)<=1))discard(k);
  }
  function clear(){for(const k of cache.keys())discard(k);}
  return {put,take,clear,warm,invalidate};
}
