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
    W3.syncFixtures(W3.roofAt(x,z));
    if(StructuralDamage.warn(rec,info,h,indirect,fromRat))
      StructuralDamage.warnAt({x:x+.5,z:z+.5,base:lv?FLOOR1_Y:0,scope:lv?'attic':'street'});
    return rec;
  }
  function apply(rec,job,change){
    const {b,structure}=rec,{level,region}=change,floor=structure.floors[level];
    // 下层已经开始坠落。楼板断开时让承载物继承这段时间积累的速度。
    const vy=-IMPACT_GRAVITY*(job.delay||0);
    const layer=level?MAP.attic:MAP.ground,street=WorldManager.streetActors();
    if(region.bay)for(let z=region.z0;z<region.z1;z++)for(let x=region.x0;x<region.x1;x++){
      if(!floor.exposed(x,z)||layer.grid[z][x]!=='#')continue;
      layer.grid[z][x]='x';
      delete street.wallHp[level*ROWS*COLS+z*COLS+x];
    }
    const rx0=region.x0-1,rz0=region.z0-1,rx1=region.x1+1,rz1=region.z1+1;
    for(const o of layer.objs){
      if(!o.breakable)continue;
      const ow=o.w||1,oh=o.h||1;
      if(o.x+ow<=rx0||o.x>=rx1||o.y+oh<=rz0||o.y>=rz1)continue;
      const check=o.support==='ceiling'?((u,v)=>floor.cleared(u,v)):((u,v)=>floor.lost(u,v));
      let lostCells=0,totalCells=0;
      for(let tz=Math.floor(o.y);tz<o.y+oh;tz++)for(let tx=Math.floor(o.x);tx<o.x+ow;tx++){
        totalCells++;
        if(check(tx+.5,tz+.5))lostCells++;
      }
      if(!check(o.x+ow*.5,o.y+oh*.5)&&lostCells*2<totalCells)continue;
      // 结构件随本跨计价，家具仍按原件定损。已打开的柜壳也要失去支撑。
      if(o.support)o.broken=true;
      else if(!o.broken)CITYDAMAGE.damage(o,o.hp,true,job.fromRat);
      if(o.broken)OldFixtures.collapse(o,level,vy);
    }
    if(level){
      layer.free=layer.free.filter(p=>!floor.lost(p.x,p.y));
      TideDynamics.dropAttic(floor,vy);
    }
    CITYDAMAGE.dirtyFloor(level,region.x0,region.z0,region.x1-1,region.z1-1);
    W3.clearBayFixtures(floor);
    W3.removeFloor(b,floor);
    W3.invalidateWalls();
    W3.sync(0);
    BreachTrim.invalidate();
  }
  return {wall,apply};
})();
