const {sprayBlocked,beginSpray,sprayInput,advanceSpray}=sprayMotion({
  rail:()=>Tide.railState(),onRail:()=>BAYRAIL.active(),onPassage,rearPoint,
  locked:()=>Capture.active()||TIDE_RUNAWAY.active()||TIDE_ISLES.locked(),
  inLift:()=>CITYGAME.isRiding()||CITYUI.isPickerOpen(),
  dash:()=>sfx.dash(),
  land(t,point,rail,passage,angle){
    const p=t.root;
    Evidence.attach(point,p);
    placePile(point,rail,passage);
    if(!rail && !passage)poopCoverDowned(point,true);
    if(t.full)FX3.spray(point.x/TILE,point.y/TILE,angle,HERO3.active.body.height,t.spicy?'#ff6820':POO[p.type].light);
    else if(!rail && !passage)burst(point.x,point.y,2,POO[p.type].light,64);
    if(t.spicy && !rail && !passage){
      const scope=WorldManager.layer();
      const base=point.deckY??WorldManager.playerBase();
      const pt={x:point.x/TILE,z:point.y/TILE,base,y:base+.25,scope};
      TideFire.light(pt,22,true,0,true);
      TideFire.igniteFuelAt(pt.x,base,pt.z,2.2,scope,true);
      if(scope==='street')CITYDAMAGE.heatCars(pt,2.4,true,3.2,true);
      for(const list of [G.cats,G.npcs,G.owners]){
        for(const e of list){
          if(e.dead||e.onFire||e.floor!==G.floor||Math.hypot(e.x-point.x,e.y-point.y)>=2.2*TILE)continue;
          if(NpcSafety.sameLevel(e,pt)&&TideFire.clearPath(pt,e.x/TILE,e.y/TILE)){
            CX.ignite(e,{src:'blast',dur:3.2});
          }
        }
      }
    }
  }
});
