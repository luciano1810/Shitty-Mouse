function prewarmInterior(scene){
  const {samples,collect,finish}=interiorSamples(scene);
  CITYBREACH.prepareMaterials(samples);
  const {buildings,infill}=CITY3D;
  const tower=buildings.find(b=>b.enterable!==false && b.floors?.length>2);
  const mall=buildings.find(b=>b.complex);
  const house=infill.find(b=>b.w===3 && b.floors?.length>1);
  for(const [b,level] of [[tower,1],[tower,0],[mall,0],[house,0]]){
    if(!b)continue;
    let built;
    try{
      const plan=CITYDAMAGE.roomPlan(FloorPlans.generate(b,level));
      built=CI3.build(b,plan);
      built.group.traverse(collect);
    }finally{built?.dispose();}
  }
  finish();
}

function mountCity(space,scene){
  if(space.view)return true;
  const city=CITY3D;
  Openings.registerPassages(city);
  const view=space.view=cityStage(scene);
  const addGroup=(name,build)=>view.mount(name,build(scene,city));

  // 护栏开口和角色通行共用同一份桥面索引。
  CITYDECK.build(city);
  if(Tide.loading)__bridge(8,10);
  addGroup('roads',CR3.build);
  if(Tide.loading)__bridge(8,18);
  addGroup('buildings', CB3.build);
  if(Tide.loading)__bridge(8,35);
  addGroup('props',CP3.build);
  if(Tide.loading)__bridge(8,51);
  addGroup('water',buildWaterfront);
  if(Tide.loading)__bridge(8,56);
  addGroup('green',CG3.build);
  if(Tide.loading)__bridge(8,60);
  addGroup('works',CW3.build);
  if(Tide.loading)__bridge(8,68);
  addGroup('bay',CBAY.build);
  const landmarks=city.allBuildings.filter(b=>b.production==='special');
  const shells=city.catalog.generators(landmarks,null,{
    terminal:TIDE_TERMINAL.build,marina:TIDE_MARINA.build,newBay:NEWBAY.build,wanxinli:WANXINLI.build,skyline:SKYLINE3.build,tvTower:TVTOWER.build,policeStation:POLICE_STATION.build,
    hospital:HOSPITAL.east,hospitalWest:HOSPITAL.west,museum:MUSEUM.build,
    musicHall:JINGHU.music,parkingWing:JINGHU.garage,stadium:JINGHU.stadium
  });
  // 延续机场、岛屿和商场的装配顺序，保证同一种子下的陈设和人流不变。
  for(const building of landmarks){
    if(building.skyline){
      view.mount('skyline:'+building.id,SKYLINE3.build(building));
      continue;
    }
    const model=shells.get(building.id)(scene,city);
    view.mount(building.design,StreetExposure.landmark(city,building,model));
    if(building.airport){
      addGroup('airfield',TIDE_AIRFIELD.build);
      addGroup('islands',TIDE_ISLES.build);
    }
  }
  addGroup('quay',TIDE_MARINA_FERRY.build);
  if(Tide.loading)__bridge(8,78);
  addGroup('life',CL3.build);
  CITYACT.init(scene,city);
  // 远处桥面和侧壁由 CR3 的常驻网格补全，栏杆和标线随近景分块加载。
  CITYPARTS.commit();
  CitySources.street(city);
  WRECK3.build(scene);
  TIDE_WRECKAGE.prepare(scene);
  CITYBREACH.build(scene);
  prewarmInterior(scene);
  CityFixtures.register();
  DistrictPlay.mountVenues();
  return true;
}
