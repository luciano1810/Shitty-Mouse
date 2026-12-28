// 家具在同一局可能重建多次。由摆放键识别已经触发的机关，不持有旧网格或模型。
function indoorStock(){
  const seen=new Set(),landmarks=new Map(),ceilingDebris=[];
  const used=o=>seen.has(o.wreckKey);
  const mark=o=>seen.add(o.wreckKey);
  function nearest(ctx,hook,radius,x,y){
    if(!hook)return;
    let best;
    for(const o of ctx.plan.objs){
      if(o.broken||o.skyStory||used(o)||!hook.kinds.includes(o.kind))continue;
      if(ctx.plan.programFixture&&o.programFixture!==ctx.plan.programFixture)continue;
      const wx=o.centerX??o.x+(o.w||1)*.5,wz=o.frontZ??o.centerZ??o.y+(o.h||1)*.5,d=Math.hypot(wx*TILE-x,wz*TILE-y);
      if(d>=radius)continue;
      if(ctx.visible&&!ctx.visible(o,wx,wz))continue;
      radius=d;
      best={o,wx,wz};
    }
    return best;
  }
  function recordCeilingDrop(buildingId, level, x, z) {
    if (!buildingId || level < 0) return;
    ceilingDebris.push({ buildingId, level, x, z });
    if (ceilingDebris.length > 24) ceilingDebris.shift();
  }

  function drop(ctx,onDrop){
    for(let i=0;i<ceilingDebris.length;){
      const cd=ceilingDebris[i];
      if(cd.buildingId!==ctx.building.id||cd.level!==ctx.level){i++;continue;}
      ceilingDebris.splice(i,1);
      onDrop(cd);
    }
  }
  function clear(){seen.clear();landmarks.clear();ceilingDebris.length=0;}
  return {used,mark,landmarks,recordCeilingDrop,drop,clear,nearest};
}
