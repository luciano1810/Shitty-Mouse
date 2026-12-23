// 室内的外观可以重建，维修任务、库存和动作冷却始终引用同一件设施。
function fixtureInventory(catalogue,FOCUS_PX,REACH_PX){
  const {TYPE_BY_KEY}=catalogue;
  const rooms=new Map();
  let recSeq = 0;
  function makeRec(type, variant, px, py, rot, baseY, isIndoor, planKey){
    const def = TYPE_BY_KEY[type];
    if (!def) return null;
    const rec = {
      __act: true,
      id: 'ca-' + (isIndoor ? 'i' : 'o') + '-' + (++recSeq),
      type: type, def: def, variant: variant || def.variants[0],
      px: px, py: py, rot: rot || 0, baseY: baseY || 0,
      indoor: !!isIndoor, planKey: planKey || null,
      r: isIndoor ? 30 : 34,
      label: (variant || def.variants[0]).label,
      hint: (variant || def.variants[0]).hint,
      name: variant?.name || def.name,
      lastUse: -99, nextRewardAt: -99,
      anim: null, toppled: false, recoverAt: 0, respawnAt: 0,
      parts: {}
    };
    rec.target = {
      kind: 'cityact', ref: rec, x: px, y: py, r: rec.r,
      label: rec.label, hint: rec.hint, name: rec.name, action: rec.label,
      focusRange: FOCUS_PX, reachRange: REACH_PX
    };
    return rec;
  }

  function mounted(key,type,variant,px,py,rot,baseY,planKey){
    if(!rooms.has(key)){
      const rec=makeRec(type,variant,px,py,rot,baseY,true,planKey);
      rec.wreckKey='fixture:'+key;
      rooms.set(key,rec);
    }
    return rooms.get(key);
  }
  function reward(rec,now){
    if(now<rec.nextRewardAt||!rec.def.pts)return 0;
    rec.nextRewardAt=now+42;
    return rec.def.pts;
  }
  return {makeRec,mounted,reward,clear(){rooms.clear();}};
}
