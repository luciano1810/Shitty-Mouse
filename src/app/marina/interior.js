const TIDE_MARINA_ARCADE=marinaArcade(eatIngredient);
const TIDE_MARINA_GLASSHOUSE={
  ...railGarden(CITYPARTS,CONTACT3.wall),
  ...gardenCamera(BAYRAIL.departure,TIDE_MARINA.open)
};
const TIDE_MARINA_FERRY=ferryGate({
  view:marinaPier(CITYPARTS,LIGHT3.bar),ruined:CITYBREACH.ruined,open:TIDE_MARINA.open,
  rail:BAYRAIL,arcade:TIDE_MARINA_ARCADE,glasshouse:TIDE_MARINA_GLASSHOUSE,
  world:CITYGAME,place:TIDE_FERRY.place,waypoint:CITYUI.setWaypoint
});
const TIDE_MARINA_GARDEN=gardenObjects(MarinaGardenView,CITYPARTS,CONTACT3,()=>DAY3.view?.lamps||0);
const MarinaInterior=marinaInterior({
  contacts:CONTACT3,destroyed:CITYDAMAGE.destroyed,ferry:TIDE_MARINA_FERRY,
  garden:TIDE_MARINA_GARDEN,market:TIDE_MARINA_MARKET
});
