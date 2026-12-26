function cityActions(space,entry,landing,journey){
  const {doorTarget,toggleDoor}=entry;
  const {liftTarget}=landing;
  const {useLift}=journey;
  function interactables(){
    if (!space.view) return [];
    if (G.inBuilding && G.inBuilding.riding) return [];
    const p = rat;
    if (!G.inBuilding){
      /* 街头可交互物（CITYACT）：自动售货机、食摊、垃圾桶、井盖…… */
      if(rat.deck || BAYRAIL.active())return [];
      const transit=BAYRAIL.nearby(p);
      const door=doorTarget();
      if(door)transit.push(door);
      transit.push(...SITE3.nearby());
      transit.push(...TIDE_DISTRICT.nearby());
      transit.push(...NEWBAY.nearby(null));
      transit.push(...TIDE_AIRPORT.nearby(null));
      const hall=TIDE_MARINA_FERRY.nearby();
      if(hall)transit.push(hall);
      transit.push(...CityFixtures.nearby());
      return CITYACT.pushNearbyOutdoor(p.x,p.y,540,transit);
    }
    if (!space.current) return [];
    const plan = space.current.plan;
    const out = plan.stadium?JINGHU.nearby(plan):plan.wanxinli?WANXINLI.nearby(plan):plan.newBay?NEWBAY.nearby(plan):plan.airport?TIDE_AIRPORT.nearby(plan):[];
    if(plan.newBay&&plan.level===2)out.push(...BAYRAIL.nearby(p));
    if(plan.marina){
      const desk=TIDE_MARINA_FERRY.nearby();
      if(desk)out.push(desk);
    }
    const liftAction=liftTarget();
    if(liftAction)out.push(liftAction);
    const door=doorTarget();
    if(door)out.push(door);
    /* 室内可翻的冰箱/货架/柜台/储物柜/机柜/行李…… */
    for(const src of space.current.citySources){
      if(!ItemStore.searchable(src)||Math.hypot(src.x-rat.x,src.y-rat.y)>300)continue;
      out.push({kind:'source',ref:src,x:src.x,y:src.y,r:34,label:src.label});
    }
    /* 室内可交互物（咖啡柜台 / 报刊架 / 充电宝 / 前台铃……） */
    out.push(...CITYACT.listIndoor(plan));
    return out;
  }
  function useTarget(t){
    if (!t) return false;
    if(t.kind==='marinaService'){
      const message=TIDE_MARINA_FERRY.use(t);
      if(message)UI3.toast(message,'info',4);
      return !!message;
    }
    if(t.ref?.jinghu)return JINGHU.use(t.ref.fixture);
    if(t.ref?.wanxinli)return WANXINLI.use(t.ref.fixture);
    if(t.ref?.newBay)return !t.ref.fixture?.broken && NEWBAY.use(t.ref.newBay);
    if(t.kind==='airportService')return TIDE_AIRPORT.use(t.ref);
    if(t.kind==='street' && t.ref?.machine)return SITE3.operate(t.ref.machine);
    if(t.kind==='street' && t.ref?.column)return SITE3.smashColumn(t.ref.column);
    if(t.kind==='street' && t.ref?.plant)return TIDE_DISTRICT.use(t.ref);
    if(t.kind==='street')return CityFixtures.use(t);
    if(t.kind==='station')return BAYRAIL.enter(t.ref);
    if(t.kind==='building' || t.kind==='exit')return toggleDoor(t);
    if(!G.inBuilding)return false;
    if(t.kind==='elevator' && t.ref?.plan===space.current?.plan)return useLift();
    return false;
  }
  return {interactables,useTarget};
}
