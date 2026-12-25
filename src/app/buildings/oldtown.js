// 老城区楼层共享同一张街区网格，没有进门换场。通过门牌把旧墙格接到楼面和账本。
const OldTownDamage=(()=>{
  const {home,buildings}=OldTownBuildings;
  function wall(x,z,lv,indirect,fromRat){
    const b=lv?home:buildings.find(b=>x>=b.x0&&x<b.x1&&z>=b.z0&&z<b.z1);
    if(!b||lv&&(x<b.x0||x>=b.x1||z<b.z0||z>=b.z1))return;
    const rec=BuildingDamage.state(b);
    const support=rec.support??=[];
    const info=support[lv]??=oldTownSupports(b,MAP[lv].grid);
    const h={x,z,lv,nx:x===b.x0?-1:x===b.x1-1?1:0,nz:z===b.z0?-1:z===b.z1-1?1:0};
    rec.holes.set(BuildingDamage.key(lv,x,z),h);
    if(StructuralDamage.warn(rec,info,h,indirect,fromRat))
      StructuralDamage.warnAt({x:x+.5,z:z+.5,base:lv?FLOOR1_Y:0,scope:lv?'attic':'street'});
    return rec;
  }
  function apply(rec,job,change){
    const {b,structure}=rec,{level,region}=change,floor=structure.floors[level];
    const layer=level?MAP.attic:MAP.ground;
    if(region.bay)for(let z=region.z0;z<region.z1;z++)for(let x=region.x0;x<region.x1;x++){
      if(!floor.exposed(x,z)||layer.grid[z][x]!=='#')continue;
      layer.grid[z][x]='x';
      delete G.wallHp[level*ROWS*COLS+z*COLS+x];
    }
    for(const o of layer.objs){
      if(!o.breakable)continue;
      const x=o.x+o.w*.5,z=o.y+o.h*.5;
      if(x<region.x0||x>=region.x1||z<region.z0||z>=region.z1)continue;
      if(!(o.support==='ceiling'?floor.cleared(x,z):floor.lost(x,z)))continue;
      // 结构件随本跨计价，家具仍按原件定损。已打开的柜壳也要失去支撑。
      if(o.support)o.broken=true;
      else if(!o.broken)CITYDAMAGE.damage(o,o.hp,true,job.fromRat);
      if(o.broken)OldFixtures.collapse(o,level);
    }
    if(level)layer.free=layer.free.filter(p=>!floor.lost(p.x,p.y));
    CITYDAMAGE.dirtyFloor(level,region.x0,region.z0,region.x1-1,region.z1-1);
    W3.invalidateWalls();
    W3.removeFloor(b,floor);
    BreachTrim.invalidate();
  }
  return {wall,apply};
})();
