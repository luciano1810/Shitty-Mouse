// 先预留交互点，再按材质合批。每件街具的灯泡、光池和表面用同一个损坏状态。
function streetScenery(city,roads,below,cityPart,signal,dedicatedLots){
  const items=[];
  const catalog=streetCatalog(city);
  const curbs=streetCurbs(city,roads,catalog);
  const sites=streetFixtureSites(city,roads,below,items,catalog,curbs);
  const junctions=streetJunctions(city,catalog,curbs,sites);
  const industry=streetIndustry(city,items,catalog,curbs,sites);
  const avenues=streetAvenues(city,catalog,curbs,sites,junctions);
  const lots=streetLots(city,items,catalog,curbs,sites);
  const anchors=streetAnchors(items,catalog,sites);
  const signs=fixtureSigns(city,catalog);
  const kit=streetMeshKit(cityPart,catalog,curbs,signs);
  fixtureLamps(cityPart,kit);
  fixtureShops(kit);
  fixtureCargo(kit);
  fixtureStreet(kit);
  fixtureCorners(kit);
  const chunks=fixtureChunks(signal,items,catalog,signs,kit);
  const {districtColours}=catalog;
  const {buildEntranceMask, designedLots, occupiedCell, streetRoom}=sites;
  const {computeIntersections, placeCrosswalkSigns, placeIntersectionFurniture}=junctions;
  const {placeConstructionExtras, placeConstructionSet, placeIndustrialSetPieces, placeScaffolds,
    placeWaterfrontBollards}=industry;
  const {placeBillboards, placeBusStops, placeCivicSculptures, placeInteractivePlazas, placeLampposts,
    placeParkFences, placePlaygrounds, placeStreetTrees, placeStructuredStreetFurniture,
    placeTaxiStands}=avenues;
  const {fillVacancies, placeFillerCompanions, placeRandomFurniture, placeUnderDeckSets,
    placeWaterEdgeSets}=lots;
  const {allItems, collectInteractables, setMarketFixtures}=anchors;
  const {nearLights,render,update,cull}=chunks;
  function build(){
    for(const kind of dedicatedLots())designedLots.add(kind);
    districtColours(city);
    buildEntranceMask();
    computeIntersections();
    placeIntersectionFurniture();
    placeCrosswalkSigns();
    placeIndustrialSetPieces();
    placeConstructionSet();
    placeWaterfrontBollards();
    placeBusStops();
    placeTaxiStands();
    placeScaffolds();
    placeConstructionExtras();
    placeLampposts();
    placeStreetTrees();
    placeStructuredStreetFurniture();
    placePlaygrounds();
    placeParkFences();
    placeBillboards();
    placeCivicSculptures();
    placeInteractivePlazas();
    placeRandomFurniture();
    placeWaterEdgeSets();
    placeUnderDeckSets();
    placeFillerCompanions();
    fillVacancies();
    const root=render();
    PlanningFit.landscape(root,city.getBuilding(PlanningHall.id),false,cityPart);
    return root;
  }
  return {build,update,cull,nearLights,get items(){return allItems();},setMarketFixtures,
    interactables:collectInteractables,roomFor:(x,z,r)=>streetRoom(x,z,'',r),occupiedCell};
}
