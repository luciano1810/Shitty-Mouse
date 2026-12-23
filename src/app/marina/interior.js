const TIDE_MARINA_GARDEN=gardenObjects(MarinaGardenView,CITYPARTS,CONTACT3,()=>DAY3.view?.lamps||0);
const MarinaInterior=marinaInterior({
  contacts:CONTACT3,destroyed:CITYDAMAGE.destroyed,ferry:TIDE_MARINA_FERRY,
  garden:TIDE_MARINA_GARDEN,market:TIDE_MARINA_MARKET
});
