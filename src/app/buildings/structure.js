// 局部失稳先于整楼处理。把支撑、预警与损失保存在建筑记录上，不绑定室内缓存寿命。
const StructuralDamage=(()=>{
  const active=new Set();
  const breaches=[];
  function frame(rec){
    return rec.structure??=buildingStructure(buildingFrame(rec.b));
  }
  function supported(b){
    return b.jinghu||b.newBay||b.wanxinli||(b.skyline||b.hospital||b.tvTower||b.policeStation||b.museum)||b.airport||b.marina||b.production==='standard'&&b.floors?.length>1&&b.w>=6&&b.d>=6;
  }
  function warn(rec,info,h,indirect,fromRat){
    const level=h.lv+(rec.b.streetLevel||0);
    if(level<0||level>=rec.b.floors.length)return false;
    const affected=failedSupports(rec,info,h);
    if(!affected.size)return false;
    const job={at:G.t+.62,h,fromRat,indirect,cause:Evidence.active};
    let changed=false;
    for(const zone of affected)if(frame(rec).warn(zone,level,job))changed=true;
    if(changed)active.add(rec);
    return changed;
  }
  function warnAt(p){
    if(p.scope!==WorldManager.layer()||Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)>42)return;
    WRECK3.plume({...p,y:p.base+2.25},'dust',1.2,1.55);
    addText(p.x*TILE,p.z*TILE-42,'承重区开裂，快离开！','#ff9845',16);
    G.shake=Math.max(G.shake,.46);G.shakeT=.27;
    sfx.crashBreak();
  }
  function apply(rec,job,change){
    const {b,structure}=rec;
    const {level,region,delta}=change;
    const x=region.x??(region.x0+region.x1)/2,z=region.z??(region.z0+region.z1)/2;
    const base=structure.floors[level].base;
    const inside=G.inBuilding?.id===b.id&&G.inBuilding.level===level;
    const scope=inside?b.id+':'+level:b.legacy&&level?'attic':'street';
    const location={x,z,base,y:base+.28,scope,dx:job.h?.nx||0,dz:job.h?.nz||0};
    const spot=b.airport&&!TIDE_FRAME.inside()?TIDE_FRAME.streetPoint(location):location;
    rec.revision++;
    const plan=CITYGAME.current()?.plan;
    if(inside)for(const o of plan.objs){
      if(!o.broken&&o.breakable&&!o.core&&structure.floors[level].lost(o.x+(o.w||1)*.5,o.y+(o.h||1)*.5))
        CITYDAMAGE.damage(o,o.maxHp,true,job.fromRat);
    }
    if(b.legacy)OldTownDamage.apply(rec,job,change);
    else{
      CityRooms.invalidate(b.id,level);
      CITYBREACH.applyStructure(rec,change);
    }
    StructuralFalls.contents(b,level);
    if(level&&!b.legacy)StructuralFalls.contents(b,level-1);
    CITYUI.invalidateDamage();
    TideDynamics.invalidate();
    if(delta)CITYDAMAGE.record('section',spot,job.indirect,job.fromRat,rec);
    if(spot.scope===WorldManager.layer()&&Math.hypot(spot.x-rat.x/TILE,spot.z-rat.y/TILE)<52){
      const p=spot;
      WRECK3.plume(p,'dust',region.bay?2.3:1.5,1.75);
      WRECK3.scatter({...p,y:base+.7},'stone',region.bay?23:12,1.55);
      if(region.bay){
        TideDynamics.emit('panel_stone',{...p,y:base+1.85},6,1.46);
        G.shake=Math.max(G.shake,.74);G.shakeT=.22;
        sfx.crashBreak();addNoise(22,p.x*TILE,p.z*TILE,p);
      }
    }
  }
  function update(){
    for(const rec of active){
      if(!rec.ruined&&!rec.pending?.collapse){
        rec.structure.advance(G.t,(job,change)=>Evidence.within(job.cause,apply,rec,job,change));
        if(rec.structure.pending)continue;
      }
      active.delete(rec);
    }
  }
  function addFloorBreach(id,level,x,z,r=1.6,atrium=false,fromRat=false){
    if(level<1||BuildingDamage.ruined(id))return null;
    const rec=BuildingDamage.state(CITY3D.getBuilding(id));
    const near=breaches.find(h=>h.buildingId===id&&h.level===level&&h.atrium===atrium&&Math.hypot(h.x-x,h.z-z)<1.2);
    if(near&&near.r>=r)return near;
    const h=near||{buildingId:id,level,x,z,r,scope:id+':'+level,atrium};
    if(!atrium){
      const change=frame(rec).blast(level,h.x,h.z,r);
      if(!change)return near||null;
      apply(rec,{fromRat,indirect:true},change);
    }
    h.r=r;
    if(!near)breaches.push(h);
    if(!near&&G.inBuilding?.id===id&&G.inBuilding.level===level)
      addText(x*TILE,z*TILE-32,atrium?'中庭护栏破口！可抛落！':'楼板被炸穿了！','#ffcf7a',16);
    return h;
  }
  function mapSections(){
    const zones=[],seen=new Set();
    for(const rec of BuildingDamage.states.values()){
      if(rec.ruined||!rec.structure)continue;
      for(const floor of rec.structure.floors)for(const r of floor.sections){
        if(!r.bay)continue;
        const {x0,z0,x1,z1}=r;
        const key=x0+','+z0+':'+x1+','+z1;
        if(seen.has(key))continue;
        seen.add(key);
        const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
        zones.push(rec.b.airport?corners.map(([x,z])=>TIDE_FRAME.at(x,z)):corners);
      }
    }
    return zones;
  }
  function reset(){active.clear();breaches.length=0;StructuralFalls.reset();}
  return {mapSections,supported,warn,warnAt,update,addFloorBreach,breaches,reset};
})();
