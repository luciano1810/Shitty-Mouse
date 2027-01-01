/* 楼房的实际损坏层。规划数据、可复用的户型、合批几何都不直接写死损伤。
   一个破口同时连接室内墙片、外墙渲染、街面占格和出入楼逻辑。 */
const CITYBREACH=(()=>{
  'use strict';
  const {states,state,open,ruined}=BuildingDamage;
  const {bearingInfo,edge}=CityWalls;
  const {build,invalidate}=BreachTrim;
  const {prepareMaterials,sync,setPortal,nearby,applyRoom,applyStructure,entrances}=Openings;
  const {impact,heat,domino}=facadePressure(hit,scheduleCollapse);
  const falls=buildingCollapse({point,domino});
  function point(b,h,impact=null){
    const inside=G.inBuilding?.id===b.id && G.inBuilding.level===h.lv+(b.streetLevel||0);
    // 碎片要从命中面弹回。厚墙室内侧比地块边界退进约 65 厘米。
    const offset=inside?((b.thin||h.glassTop)?-.13:-.73):.086,side=inside?-1:1;
    const u=impact?.u??0;
    const y=impact?.y??.42;
    const p={x:h.cx+h.nx*offset+(h.dx??h.nz)*u+(h.leanX??0)*y,y:h.base+y,
      z:h.cz+h.nz*offset+(h.dz??h.nx)*u+(h.leanZ??0)*y,base:h.base,
      scope:inside?b.id+':'+G.inBuilding.level:'street',dx:side*h.nx,dz:side*h.nz};
    return b.airport&&!inside?TIDE_FRAME.streetPoint(p):p;
  }
  function scheduleCollapse(rec,h,indirect,fromRat,chainDepth=0){
    if(rec.ruined || rec.pending?.collapse)return;
    const {b}=rec;
    WallDamage.schedule(rec,{cause:Evidence.active,collapse:true,at:G.t+.62,h,indirect,fromRat,chainDepth});
    const p=point(b,h);
    if(p.scope===WorldManager.layer() && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<28){
      for(const opening of rec.holes.values()){
        const q=point(b,opening);
        if(q.scope===p.scope)WRECK3.plume({...q,y:q.base+1.56},'dust',1.45,1.75);
      }
      TideDynamics.emit(b.airport?'panel_glass':'panel_stone',{...p,y:p.base+2.42},8,1.88);
      G.shake=Math.max(G.shake,.62);G.shakeT=.32;
      sfx.crashBreak();
    }
  }
  // 承重角全部断开才启动整楼流程。没有分区的街屋仍使用原外墙阈值。
  function stress(rec,h,info,indirect,fromRat,depth){
    const {b}=rec;
    if(rec.bearingBroken.size>=info.total){
      scheduleCollapse(rec,h,indirect,fromRat,depth);
      return;
    }
    if(StructuralDamage.supported(b)){
      if(!h.hp&&StructuralDamage.warn(rec,info,h,indirect,fromRat)){
        StructuralDamage.warnAt(point(b,h));
        return;
      }
    }else{
      const reason=WallDamage.imbalance(rec,info);
      if(reason){
        const p=point(b,h);
        if(p.scope===WorldManager.layer()&&Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<42)
          addText(p.x*TILE,p.z*TILE-42,reason==='face'?'整面外墙失稳！':'建筑结构失衡！','#ff8a42',17);
        scheduleCollapse(rec,h,indirect,fromRat,depth);
        return;
      }
    }
    const w=WallDamage.unsupported(rec,h,info);
    if(w){
      WallDamage.schedule(rec,{cause:Evidence.active,at:G.t+.26,h:w,indirect:true,fromRat,chainDepth:depth});
      WRECK3.plume(point(b,w),'dust',.55,.77);
    }
  }
  // The citywide collapse crosses a district in one pass. Keep the normal
  // damage flags, entrances, map and claims, but no remote physics blasts.
  function sweep(b){
    if(ruined(b.id))return;
    const rec=state(b);
    WallDamage.cancel(rec);
    falls.collapse(rec,{indirect:true,fromRat:true,wave:true});
  }
  function hit(b,x,z,amount,indirect,fromRat,lv=0,planSpace=false,opts=null){
    if(!b||ruined(b.id)||states.get(b.id)?.pending?.collapse||!(amount>0))return false;
    if(b.airport&&!planSpace&&!TIDE_FRAME.inside())[x,z]=TIDE_FRAME.plan(x,z);
    // 外墙层号始终相对街面。室内命中在调用处换算，避免站在地下时把街面爆破错记为 B2。
    if(b.streetLevel&&lv<0)return false;
    const h=edge(b,x,z,lv);
    if(b.streetLevel)h.base=b.floors[lv+b.streetLevel]?.y??h.base;
    if(open(b.id,lv,h.x,h.z))return false;
    const rec=state(b),info=bearingInfo(b);
    const inside=G.inBuilding?.id===b.id && G.inBuilding.level===lv+(b.streetLevel||0);
    if(b.airport)h.glassTop=TerminalEnvelope.paneTop(lv);
    if(b.marina)h.glassTop=MarinaFacade.glassY+MarinaFacade.glassH*.5;
    const contact=panelContact(h,opts?.at);
    h.impact=contact;
    const depth=opts?.depth??0;
    const result=WallDamage.damage(rec,h,info,amount,!indirect&&fromRat&&rat.hero==='capybara',!!opts?.thermal);
    if(result.changed)invalidate();
    // 玻璃沿首次命中点开裂，后续碎屑仍从本次击中处弹出。
    const pos=point(b,h,contact),material=h.glassTop?'glass':'stone';
    if(h.hp){
      if(result.stopped){
        if(result.changed)WRECK3.scatter(pos,material,2,.48);
        return false;
      }
      if(indirect&&!result.changed)WRECK3.scatter(pos,material,2,.54);
      else CITYDAMAGE.chip(pos,material,h.hp,indirect,!!h.glassTop);
      stress(rec,h,info,indirect,fromRat,depth);
      return false;
    }
    if(result.lostSupport&&pos.scope===WorldManager.layer()&&Math.hypot(pos.x-rat.x/TILE,pos.z-rat.y/TILE)<38)
      addText(pos.x*TILE,pos.z*TILE-36,'承重墙损毁 '+rec.bearingBroken.size+'/'+info.total,'#ffae52',16);
    Openings.breach(b,h,inside);
    // 墙脚碎屑、窗线断面以及从室内随气浪喷出的家具木片与物理杂物。
    WRECK3.scatter(pos,'glass',h.glassTop?26:14,1.72);
    WRECK3.scatter(pos,h.glassTop?'metal':'stone',h.glassTop?10:21,1.52);
    if(!h.glassTop)WRECK3.scatter({...pos,y:h.base+.85},'wood',7,1.45);
    TideDynamics.emit('panel_'+material,pos,5,1.42);
    const opening=point(b,h);
    if(pos.scope==='street' && lv<=1)TideDynamics.ejectFromBreach(opening,b.id+':'+result.tag,fromRat);
    WRECK3.plume(pos,'dust',h.glassTop?.58:1.45,h.glassTop?.55:1.32);
    WRECK3.scar(pos,material);
    CITYDAMAGE.record('wall',opening,indirect,fromRat,rec);
    stress(rec,h,info,indirect,fromRat,depth);
    return true;
  }
  function resolve(rec,pending){
    if(pending.collapse)Evidence.within(pending.cause,falls.collapse,rec,pending);
    else{
      const {h,fromRat,chainDepth}=pending;
      Evidence.within(pending.cause,hit,rec.b,h.x,h.z,WallDamage.durability(rec.b),true,fromRat,h.lv,true,{depth:chainDepth});
    }
  }
  function update(dt=1/60,deferView=false){
    WallDamage.advance(G.t,resolve);
    StructuralDamage.update();
    falls.advance(dt);
    if(!deferView)updateView();
  }
  function updateView(){
    BreachTrim.update(WorldManager.layer(),Openings.portal,Openings.wallMeshes,Tide.inspectionCamera||R3.camera,
      G.inBuilding?.building?.planningHall?CITYGAME.stairPlan():null);
  }
  function reset(){
    falls.reset();
    Openings.reset();
    StructuralDamage.reset();
    Ruins.reset();
    WallDamage.reset();
    states.clear();
    invalidate();
    BreachTrim.hide();
  }
  return {open,ruined,sync,hit,sweep,impact,heat,update,updateView,applyRoom,applyStructure,build,reset,setPortal,
    prepareMaterials,nearby,entrances,isCollapsing:falls.isCollapsing,
    bearingStatus:b=>WallDamage.status(b,bearingInfo(b)),
    stats:()=>({damaged:states.size,holes:Openings.count,unstable:WallDamage.pending,collapsing:falls.count,
      ruins:[...states.values()].filter(r=>r.ruined).length})};
})();
