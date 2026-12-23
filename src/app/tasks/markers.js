const challengeMall=b=>!!(b&&(b.complex||(b.kind==='mall'&&(b.district==='commercial'||b.district==='cape-strand')&&b.floorCount>=4)));
function markChallenge(id,run,cleared){
  if(!G3.paused||G.over)return;
  const x=rat.x/TILE,z=rat.y/TILE,p=CITYGAME.current()?.plan;
  const nearest=rows=>rows.sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z))[0];
  let target;
  if(id==='plant'){
    target=TIDE_DISTRICT.target();
  }else if(id==='shipwreck'){
    if(TIDE_FERRY.riding()){UI3.toast('先看看驾驶室门口是谁在值班','info');return;}
    target=[...TIDE_FERRY.place(0),'帆影码头 · 潮声号'];
  }else if(id==='old'){
    target=nearest(MAP.ground.objs.filter(o=>o.kind==='hole').map(o=>[o.x+.5,o.y+.5,'鼠洞']));
  }else if(id==='rail'){
    target=nearest(CITY3D.stations.filter(BAYTRACK.served).map(st=>[st.entrance.x+.5,st.entrance.y+.5,st.name]));
  }else if(id==='site'){
    const g=CITY3D.worksite.pedestrian;
    target=[g.x,g.z,CITY3D.worksite.name];
  }else if(DistrictGoals[id]){
    target=DistrictPlay.target(id);
  }else if(id==='mall'){
    if(challengeMall(G.inBuilding?.building)){
      if(cleared(p.buildingId)>=2&&p.level===0){
        const b=G.inBuilding.building;
        target=[b.entrance.x+.5,b.entrance.y+.5,'商场出口',p.buildingId,0];
      }else if(!(run.shops.get(p.buildingId)?.get(p.level)&1)){
        target=nearest(SOURCES.filter(s=>s.buildingId===p.buildingId&&s.level===p.level&&s.stock)
          .map(s=>[s.x/TILE,s.y/TILE,s.label,s.buildingId,s.level]));
      }
      if(!target&&p.elevator)target=[p.x0+p.elevator.gx+.5,p.y0+p.elevator.gy+.5,'商场电梯',p.buildingId,p.level];
    }
    if(!target)target=nearest(CITY3D.allBuildings.filter(b=>challengeMall(b)&&b.entrance&&!CITYBREACH.ruined(b.id))
      .map(b=>[b.entrance.x+.5,b.entrance.y+.5,b.name]));
  }else if(p?.airport&&TIDE_T1.gates.some(g=>TIDE_STRUCTURE.available(g.id))){
    const s=TIDE_AIRPORT.state();
    const cart=id==='airport'&&!run.airport&&p.objs.some(o=>o.service==='cart'&&!o.broken);
    const open=TIDE_T1.gates.filter(g=>TIDE_STRUCTURE.available(g.id));
    const g=open.find(q=>q.id===s.walkGate)||open.sort((a,b)=>
      Math.abs(a.x+p.x0-rat.x/TILE)-Math.abs(b.x+p.x0-rat.x/TILE))[0];
    if(cart)target=nearest(p.objs.filter(o=>o.service==='cart'&&!o.broken&&!o._hidden)
      .map(o=>[o.x+o.w*.5,o.y+o.h*.5,'行李车',p.buildingId,p.level]));
    else if(!p.level&&p.elevator)target=[p.x0+p.elevator.gx+.5,p.y0+p.elevator.gy+.5,'电梯',p.buildingId,p.level];
    else if(s.walkGate!==g.id)target=[p.x0+g.x,p.y0+42.5,g.id+' 号廊桥',p.buildingId,p.level];
    else if(id==='crash')target=TIDE_DECK.target(g,p);
    else target=nearest(p.objs.filter(o=>o.service==='seat'&&!o.broken&&!o._hidden&&o.gate===g.id&&!o.occupied)
      .map(o=>[o.x+o.w*.5,o.y+o.h*.5,'客舱',p.buildingId,p.level]));
  }else if(TIDE_T1.gates.some(g=>TIDE_STRUCTURE.available(g.id))){
    target=[...TIDE_SITE.terminal.entrance,'白帆机场'];
  }
  if(!target){UI3.toast('暂无可用目标','warn');return;}
  CITYUI.setWaypoint(...target);
}
