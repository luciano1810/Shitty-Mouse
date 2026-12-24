const TIDE_MARINA_ARCADE=marinaArcade(eatIngredient);
const TIDE_MARINA_GLASSHOUSE={
  ...railGarden(CITYPARTS,CONTACT3.wall),
  ...gardenCamera(BAYRAIL.departure,TIDE_MARINA.open)
};
const TIDE_MARINA_FERRY=ferryGate({
  view:marinaPier(CITYPARTS,LIGHT3.bar),ruined:CITYBREACH.ruined,open:TIDE_MARINA.open,
  rail:BAYRAIL,guide:RailGuide,arcade:TIDE_MARINA_ARCADE,glasshouse:TIDE_MARINA_GLASSHOUSE,
  world:CITYGAME,place:TIDE_FERRY.place,waypoint:CITYUI.setWaypoint
});
const TIDE_MARINA_GARDEN=gardenObjects(MarinaGardenView,CITYPARTS,CONTACT3,()=>DAY3.view?.lamps||0);
const MarinaInterior=marinaInterior({
  contacts:CONTACT3,destroyed:CITYDAMAGE.destroyed,ferry:TIDE_MARINA_FERRY,
  garden:TIDE_MARINA_GARDEN,market:TIDE_MARINA_MARKET
});

const MarinaVisitors=venueVisitors(NpcSafety,CITYDAMAGE.destroyed,CONTACT3.move);
const TIDE_MARINA_VISITORS=marinaVisitors({
  visitors:MarinaVisitors,current:CITYGAME.current,benches:TIDE_MARINA_GLASSHOUSE.fixtures,
  open:TIDE_MARINA.open,railActive:BAYRAIL.active
});
const TIDE_MARINA_STATION=marinaStation({
  assets:CITYPARTS,localSpace:CONTACT3.localSpace,open:TIDE_MARINA.open,lightBar:LIGHT3.bar,
  makeVisitors:(root,people,deck,level,uniform)=>stationVisitors(root,people,deck,level,MarinaVisitors,uniform)
});
