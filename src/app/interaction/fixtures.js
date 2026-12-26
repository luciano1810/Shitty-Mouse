// 直接操作已登记的室内设备。选取与执行均使用原房间实例和物件的可视锚点。
function anchoredFixtureActions(field,actions){
  function nearby(plan){
    const targets=[];
    if(CITYGAME.onStairs())return targets;
    for(const o of plan.objs){
      if(!o[field]||o.broken)continue;
      const {x,z,y,r}=o.anchor;
      if(Math.hypot(x-rat.x/TILE,z-rat.y/TILE)>r)continue;
      targets.push({kind:'street',label:actions[o[field]][0],
        x:x*TILE,y:z*TILE,r:r*TILE,ref:{[field]:o[field],fixture:o,owner:o},
        anchor:{x,z,base:plan.floorY,h:y,r:.32}});
    }
    return targets;
  }
  function use(o){
    const p=CITYGAME.current()?.plan;
    if(!p||!p.objs.includes(o)||!o[field]||o.broken||G.inBuilding.riding||CITYGAME.onStairs())return false;
    const {x,z,y,r}=o.anchor;
    if(Math.hypot(x-rat.x/TILE,z-rat.y/TILE)>r||!CONTACT3.sight(rat.x,rat.y,x*TILE,z*TILE,o,1.03,y))return false;
    return CITYDAMAGE.damage(o,o.maxHp,false,true,{x,z,y:p.floorY+y,base:p.floorY,scope:WorldManager.layer()});
  }
  return {nearby,use};
}
