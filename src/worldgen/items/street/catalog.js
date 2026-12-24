function streetCatalog(city){
  const CHUNK = 32;
  const LEGACY_X1=WORLD_W-1,LEGACY_Y1=WORLD_H-1;
  /* 东港鱼市临水步道：CWATER 独占布景，CP3 任何道具（含树/长椅/灯/报刊亭）都不落进去 */
  const {east,south,market:MARKET_APRON,inMarket:inMarketApron}=STREET_SPACE;
  /* 鱼市两侧窄带：小物可放，但码头灯/系缆桩归 CWATER，CP3 不重复 */
  const DOCK_FIXTURE_BAND = {...MARKET_APRON,x0:MARKET_APRON.x0-2,x1:MARKET_APRON.x1+2};
  function inDockFixtureBand(tx, tz){
    return tx >= DOCK_FIXTURE_BAND.x0 && tx <= DOCK_FIXTURE_BAND.x1 &&
           tz >= DOCK_FIXTURE_BAND.y0 && tz <= DOCK_FIXTURE_BAND.y1;
  }
  const WORLD_SEED = 20261214;
  const DEFS = {
    streetlamp:          { fw: 1, fd: 1 },
    trafficlight:        { fw: 1, fd: 1 },
    crosswalkSign:       { fw: 1, fd: 1 },
    busStop:             { fw: 3.28, fd: 1.76 },
    bench:               { fw: 2, fd: 1 },
    trash:               { fw: 1, fd: 1 },
    hydrant:             { fw: 1, fd: 1 },
    tree:                { fw: 1, fd: 1 },
    planter:             { fw: 1, fd: 1 },
    bollard:             { fw: 1, fd: 1 },
    bikeRack:            { fw: 2, fd: 1 },
    newspaperBox:        { fw: 1, fd: 1 },
    phoneBooth:          { fw: 1, fd: 1 },
    vendingMachine:      { fw: 1, fd: 1 },
    billboard:           { fw: 5.2, fd: 1 },
    neonSign:            { fw: 1.36, fd: .5 },
    foodStall:           { fw: 2.32, fd: 1.53 },
    cafeTable:           { fw: 2.36, fd: 2.36 },
    parkFence:           { fw: 2, fd: 1 },
    playground:          { fw: 3, fd: 3 },
    constructionScaffold:{ fw: 4, fd: 1 },
    crane:               { fw: 7, fd: 3 },
    container:           { fw: 6, fd: 2 },
    barrel:              { fw: 1, fd: 1 },
    pallet:              { fw: 2, fd: 1 },
    railCar:             { fw: 8, fd: 2 },
    pipeRack:            { fw: 5, fd: 2 },
    siloPipe:            { fw: 2, fd: 2 },
    parkingMeter:        { fw: 1, fd: 1 },
    wayfinding:          { fw: 1, fd: 1 },
    taxiStand:           { fw: 2.7, fd: 1.1 },
    sculpture:           { fw: 2, fd: 2 },
    trafficCone:         { fw: 1, fd: 1 },
    parcelLocker:        { fw: 2, fd: 1 },
    utilityCabinet:      { fw: 1, fd: 1 },
    drawerUnit:          { fw: 1, fd: 1 },

    /* 1.2.0 填充物配套 / 水岸 / 桥下小物 */
    stallTable:          { fw: 1, fd: 1 },
    stringLight:         { fw: 1, fd: 1 },
    crate:               { fw: 1, fd: 1 },
    gardenLamp:          { fw: 1, fd: 1 },
    drinkingFountain:    { fw: 1, fd: 1 },
    courtBench:          { fw: 2, fd: 1 },
    waterBucket:         { fw: 1, fd: 1 },
    ball:                { fw: 1, fd: 1 },
    lotLamp:             { fw: 1, fd: 1 },
    hoarding:            { fw: 3, fd: 1 },
    warningSign:         { fw: 1, fd: 1 },
    materialPile:        { fw: 3, fd: 2 },
    mooringBollard:      { fw: 1, fd: 1 },
    fishingNet:          { fw: 2, fd: 1 },
    lifeRing:            { fw: 1, fd: 1 },
    tireBumper:          { fw: 1, fd: 1 },
    crashBarrier:        { fw: 3, fd: 1 },
    graffitiBoard:       { fw: 3, fd: 1 },
    cornerLamp:          { fw: 1, fd: 1 },
    dockLight:           { fw: 1, fd: 1 }
  };
  /* 道具近似净高（米）。桥下（fillers[].under）落物时用它卡 deckY-1。
     未列出的按 2.2m 处理——桥下默认只会放矮件。 */
  const PROP_H = {
    streetlamp: 6.6, trafficlight: 4.4, billboard: 6.3, crane: 11.0, siloPipe: 6.4,
    railCar: 3.2, container: 2.7, constructionScaffold: 7.4, busStop: 2.7,
    foodStall: 2.5, tree: 5.86, taxiStand: 2.89, sculpture: 3.9, neonSign: 3.4,
    wayfinding: 2.54, cafeTable: 2.67, bench: 1.06, planter: 1.04, bollard: .98,
    playground: 2.8, pipeRack: 2.0, hoarding: 2.4, materialPile: 1.3,
    stringLight: 3.8, lotLamp: 5.6, dockLight: 3.6, gardenLamp: 1.8,
    graffitiBoard: 2.2, crashBarrier: 0.95, fishingNet: 1.7, lifeRing: 1.95,
    drinkingFountain: 1.15, courtBench: 1.15
  };
  function propHeight(type){ const h = PROP_H[type]; return h == null ? 2.2 : h; }

  /* 街具锚点采用统一的模拟单位
     · wx/wz 一律为 40px 模拟坐标
     · action 为稳定英文 token；label 为中文动宾短语
     · anchor 为锚点离物件中心的距离（格）
     · 每个物件只产出一个锚点 */
  const INTERACTIVE = {
    vendingMachine: { action: 'buyDrink', label: '买汽水', radius: 1.5, anchor: 0.95 },
    foodStall:      { action: 'buyFood', label: '买小吃', radius: 1.8, anchor: 1.60 },
    trash:          { action: 'knockOver', label: '撞翻垃圾桶', radius: 1.2, anchor: 0.85 },
    bench:          { action: 'rest', label: '坐下休息', radius: 1.5, anchor: 1.20 },
    hydrant:        { action: 'spray', label: '拧开消防栓', radius: 1.2, anchor: 0.80 },
    parcelLocker:   { action: 'collectParcel', label: '取快递', radius: 1.8, anchor: 1.35 },
    utilityCabinet: { action: 'searchCabinet', label: '翻找配电柜', radius: 1.4, anchor: 0.90 },
    drawerUnit:     { action: 'searchDrawer', label: '拉开抽屉', radius: 1.3, anchor: 0.90 },
    newspaperBox:   { action: 'readNews', label: '读报纸', radius: 1.3, anchor: 0.85 },
    phoneBooth:     { action: 'callPhone', label: '打电话', radius: 1.4, anchor: 1.00 },
    parkingMeter:   { action: 'payParking', label: '缴停车费', radius: 1.3, anchor: 0.80 },
    taxiStand:      { action: 'hailTaxi', label: '招手叫车', radius: 2.0, anchor: 1.50 },
    trafficCone:    { action: 'knockOverCone', label: '踢翻交通锥', radius: 1.1, anchor: 0.70 },
    bikeRack:       { action: 'rentBike', label: '扫码骑车', radius: 1.4, anchor: 1.20 },
    playground:     { action: 'play', label: '玩滑梯', radius: 2.0, anchor: 2.20 },
    sculpture:      { action: 'admire', label: '端详雕塑', radius: 2.0, anchor: 1.70 },
    wayfinding:     { action: 'readMap', label: '查看导览图', radius: 1.5, anchor: 1.00 },
    busStop:        { action: 'waitBus', label: '等候公交', radius: 2.0, anchor: 1.90 },
    cafeTable:      { action: 'rest', label: '坐下喝咖啡', radius: 1.4, anchor: 1.00 }
  };

  /* 每个区的随机街具池：chars 表示允许落地的地面字符 */
  const POOLS = {
    downtown: [
      { t: 'tree', w: 5, chars: 'yzc' },
      { t: 'planter', w: 10, chars: 'yc' },
      { t: 'bench', w: 9, chars: 'cz' },
      { t: 'trash', w: 6, chars: 'yc' },
      { t: 'hydrant', w: 2, chars: 'y' },
      { t: 'bollard', w: 5, chars: 'yc' },
      { t: 'bikeRack', w: 3, chars: 'yc' },
      { t: 'newspaperBox', w: 3, chars: 'yc' },
      { t: 'phoneBooth', w: 1.2, chars: 'yc' },
      { t: 'vendingMachine', w: 2, chars: 'yc' },
      { t: 'billboard', w: 1.4, chars: 'c' },
      { t: 'neonSign', w: 5, chars: 'yc' },
      { t: 'cafeTable', w: 9, chars: 'c' },
      { t: 'foodStall', w: 1, chars: 'c' },
      { t: 'parkingMeter', w: 4, chars: 'y' },
      { t: 'wayfinding', w: 2.4, chars: 'yc' },
      { t: 'taxiStand', w: 1.2, chars: 'cy' },
      { t: 'sculpture', w: 0.3, chars: 'c' },
      { t: 'parcelLocker', w: 1.2, chars: 'cy' },
      { t: 'trafficCone', w: 0.5, chars: 'ycg' },
      { t: 'utilityCabinet', w: 0.4, chars: 'yg' }
    ],
    commercial: [
      { t: 'tree', w: 3, chars: 'yc' },
      { t: 'planter', w: 4, chars: 'yc' },
      { t: 'bench', w: 5, chars: 'cy' },
      { t: 'trash', w: 6, chars: 'yc' },
      { t: 'hydrant', w: 1.5, chars: 'y' },
      { t: 'bollard', w: 3, chars: 'yc' },
      { t: 'bikeRack', w: 4, chars: 'yc' },
      { t: 'newspaperBox', w: 4, chars: 'yc' },
      { t: 'phoneBooth', w: 1.4, chars: 'yc' },
      { t: 'vendingMachine', w: 3, chars: 'yc' },
      { t: 'billboard', w: 2, chars: 'c' },
      { t: 'neonSign', w: 10, chars: 'yc' },
      { t: 'cafeTable', w: 10, chars: 'c' },
      { t: 'foodStall', w: 4, chars: 'cy' },
      { t: 'parkingMeter', w: 4, chars: 'y' },
      { t: 'wayfinding', w: 3, chars: 'yc' },
      { t: 'taxiStand', w: 2, chars: 'cy' },
      { t: 'parcelLocker', w: 2.2, chars: 'cy' },
      { t: 'trafficCone', w: 0.6, chars: 'yc' }
    ],
    residential: [
      { t: 'tree', w: 30, chars: 'zy' },
      { t: 'planter', w: 8, chars: 'yz' },
      { t: 'bench', w: 7, chars: 'zy' },
      { t: 'trash', w: 4, chars: 'yz' },
      { t: 'hydrant', w: 2, chars: 'y' },
      { t: 'playground', w: 1.2, chars: 'z' },
      { t: 'bikeRack', w: 2, chars: 'yz' },
      { t: 'newspaperBox', w: 1, chars: 'y' },
      { t: 'vendingMachine', w: 0.8, chars: 'y' },
      { t: 'cafeTable', w: 1.5, chars: 'z' },
      { t: 'foodStall', w: 0.4, chars: 'z' },
      { t: 'parkingMeter', w: 2, chars: 'y' },
      { t: 'wayfinding', w: 1.4, chars: 'yz' },
      { t: 'parcelLocker', w: 2.0, chars: 'y' },
      { t: 'trafficCone', w: 0.3, chars: 'y' }
    ],
    civic: [
      { t: 'tree', w: 22, chars: 'zc' },
      { t: 'planter', w: 7, chars: 'zc' },
      { t: 'bench', w: 12, chars: 'zc' },
      { t: 'trash', w: 4, chars: 'zc' },
      { t: 'bollard', w: 4, chars: 'zc' },
      { t: 'playground', w: 1.8, chars: 'z' },
      { t: 'sculpture', w: 3.0, chars: 'cz' },
      { t: 'cafeTable', w: 1.5, chars: 'c' },
      { t: 'foodStall', w: 0.8, chars: 'c' },
      { t: 'wayfinding', w: 2.4, chars: 'zc' },
      { t: 'bikeRack', w: 2, chars: 'zc' },
      { t: 'parcelLocker', w: 0.7, chars: 'c' }
    ],
    industrial: [
      { t: 'container', w: 12, chars: 'g' },
      { t: 'barrel', w: 10, chars: 'g' },
      { t: 'pallet', w: 10, chars: 'g' },
      { t: 'pipeRack', w: 3, chars: 'g' },
      { t: 'railCar', w: 1, chars: 'g' },
      { t: 'siloPipe', w: 0.7, chars: 'g' },
      { t: 'crane', w: 0.35, chars: 'g' },
      { t: 'constructionScaffold', w: 0.8, chars: 'g' },
      { t: 'bollard', w: 2, chars: 'g' },
      { t: 'trash', w: 1, chars: 'yg' },
      { t: 'hydrant', w: 1, chars: 'y' },
      { t: 'tree', w: 0.6, chars: 'y' },
      { t: 'vendingMachine', w: 0.6, chars: 'g' },
      { t: 'wayfinding', w: 1, chars: 'y' },
      { t: 'parkingMeter', w: 1, chars: 'y' },
      { t: 'trafficCone', w: 2.2, chars: 'yg' },
      { t: 'utilityCabinet', w: 1.6, chars: 'yg' },
      { t: 'drawerUnit', w: 1.0, chars: 'g' }
    ],
    waterfront: [
      { t: 'container', w: 7, chars: 'cg' },
      { t: 'bollard', w: 11, chars: 'yc' },
      { t: 'barrel', w: 5, chars: 'cg' },
      { t: 'pallet', w: 5, chars: 'cg' },
      { t: 'crane', w: 0.8, chars: 'c' },
      { t: 'railCar', w: 0.5, chars: 'g' },
      { t: 'bench', w: 5, chars: 'cy' },
      { t: 'trash', w: 4, chars: 'cy' },
      { t: 'foodStall', w: 2, chars: 'c' },
      { t: 'cafeTable', w: 3, chars: 'c' },
      { t: 'neonSign', w: 2, chars: 'cy' },
      { t: 'billboard', w: 1, chars: 'c' },
      { t: 'planter', w: 3, chars: 'c' },
      { t: 'tree', w: 3, chars: 'cy' },
      { t: 'wayfinding', w: 2, chars: 'cy' },
      { t: 'parkingMeter', w: 1, chars: 'y' },
      { t: 'trafficCone', w: 1.2, chars: 'yg' },
      { t: 'utilityCabinet', w: 1.2, chars: 'yg' },
      { t: 'drawerUnit', w: 0.9, chars: 'g' }
    ]
  };

  const DENSITY = {
    downtown:   { y: 0.018, c: 0.026, z: 0.032, g: 0.028 },
    commercial: { y: 0.018, c: 0.028, z: 0.024, g: 0.024 },
    residential:{ y: 0.017, c: 0.022, z: 0.038, g: 0.024 },
    civic:      { y: 0.016, c: 0.030, z: 0.042, g: 0.024 },
    industrial: { y: 0.013, c: 0.016, z: 0.014, g: 0.045 },
    waterfront: { y: 0.016, c: 0.024, z: 0.024, g: 0.032 }
  };

  const PALETTES = {
    downtown: {
      metal: 0x555f6b, metal2: 0x2b3038, wood: 0x5d4832, concrete: 0x8d939b,
      glass: 0x7ea9bd, accent: 0x39c6d8, warn: 0xf0b24a,
      foliage: 0x18301c, foliage2: 0x22401f, trunk: 0x4b3a2b,
      sodium: [1.0, 0.72, 0.42], pool: [0.92, 0.58, 0.26]
    },
    commercial: {
      metal: 0x4a4d55, metal2: 0x272a31, wood: 0x62462c, concrete: 0x94918e,
      glass: 0x6f9cb5, accent: 0xe35a9c, warn: 0xf0b24a,
      foliage: 0x1c3522, foliage2: 0x284626, trunk: 0x4b3a2b,
      sodium: [1.0, 0.75, 0.48], pool: [0.92, 0.58, 0.28]
    },
    residential: {
      metal: 0x4b514c, metal2: 0x2d322e, wood: 0x7a5433, concrete: 0x9b978e,
      glass: 0x7c9b90, accent: 0xe0a24a, warn: 0xe8b04a,
      foliage: 0x1d351f, foliage2: 0x29461f, trunk: 0x5a422d,
      sodium: [1.0, 0.82, 0.58], pool: [0.88, 0.60, 0.30]
    },
    civic: {
      metal: 0x59615c, metal2: 0x303632, wood: 0x6a4f34, concrete: 0xb0aa9c,
      glass: 0x8aa9a5, accent: 0x58b8a7, warn: 0xe0a34a,
      foliage: 0x1b331d, foliage2: 0x264321, trunk: 0x54402d,
      sodium: [1.0, 0.86, 0.66], pool: [0.90, 0.62, 0.34]
    },
    industrial: {
      metal: 0x5c5e58, metal2: 0x33352f, wood: 0x6b543a, concrete: 0x77756c,
      glass: 0x6f7f79, accent: 0xd9a12f, warn: 0xf0a42e,
      foliage: 0x24351c, foliage2: 0x304424, trunk: 0x4a3928,
      sodium: [1.0, 0.60, 0.28], pool: [0.95, 0.52, 0.20]
    },
    waterfront: {
      metal: 0x4d575d, metal2: 0x2b3338, wood: 0x6a4c32, concrete: 0x8a8a82,
      glass: 0x739caf, accent: 0x3a9ec4, warn: 0xd8a03a,
      foliage: 0x20381f, foliage2: 0x2b4521, trunk: 0x4d3b2a,
      sodium: [1.0, 0.80, 0.55], pool: [0.90, 0.58, 0.28]
    }
  };

  // 按真实街区挑选沿街设施。西北旧城的既有布置由旧城场景维护。
  // 同为住宅的两处岛岸和西关里保留各自的街边活动与植被。
  const districtStreet={
    'residential-west':['bench','newspaperBox','bikeRack','phoneBooth','planter'],
    commercial:['foodStall','newspaperBox','vendingMachine','neonSign','cafeTable'],
    downtown:['wayfinding','parcelLocker','bikeRack','planter','parkingMeter'],
    'residential-mid':['tree','bikeRack','parcelLocker','bench','tree'],
    'civic-park':['drinkingFountain','bench','wayfinding','tree','gardenLamp'],
    industrial:['hydrant','utilityCabinet','drawerUnit','warningSign','bollard'],
    waterfront:['bollard','wayfinding','bench','foodStall','newspaperBox'],
    'sail-north':['bench','tree','bikeRack','drinkingFountain','planter'],
    'sail-city':['taxiStand','cafeTable','wayfinding','bikeRack','parcelLocker'],
    'sail-quay':['wayfinding','bench','cafeTable','newspaperBox','vendingMachine'],
    'cape-village':['bench','newspaperBox','bikeRack','foodStall','planter'],
    'cape-park':['bikeRack','wayfinding','bench','drinkingFountain','tree'],
    'cape-strand':['cafeTable','foodStall','neonSign','newspaperBox','bench']
  };
  const districtPalettes=new Map();
  function districtColours(c){
    districtPalettes.clear();
    for(const d of c.districts){
      const base=PALETTES[d.kind];
      if(!base)continue;
      const accent=parseInt((d.color||'').slice(1),16);
      const p={...base,accent:Number.isFinite(accent)?accent:base.accent};
      if(districtPalettes.size<16)p.plate=16+districtPalettes.size;
      if(d.id==='residential-west'||d.id==='cape-village')p.wood=0x855939;
      if(d.id==='sail-north'||d.id==='cape-park'){
        p.foliage=0x27463f;p.foliage2=0x365436;p.metal=0x546c71;
      }
      if(d.id==='sail-quay'||d.id==='sail-city'){
        p.metal2=0x264558;p.sodium=[.84,.91,.99];p.pool=[.57,.71,.85];
      }
      districtPalettes.set(d.id,p);
    }
  }
  function hash2(x, y){
    const s = Math.sin(x * 127.1 + y * 311.7 + WORLD_SEED * 0.0001) * 43758.5453123;
    return s - Math.floor(s);
  }
  function pickHash(seed, salt){ return hash2(seed * 0.017 + salt * 13.37, seed * 0.031 - salt * 7.11); }
  function rng(seed, salt){ return pickHash(seed, salt == null ? 0 : salt); }
  const CHUNK_LIMITS = { billboard: 2, crosswalkSign: 3, playground: 2, taxiStand: 2, crane: 2, siloPipe: 2, railCar: 2, foodStall: 2, parcelLocker: 2, utilityCabinet: 2, drawerUnit: 2, vendingMachine: 3, trafficCone: 6,
    stringLight: 3, lotLamp: 3, hoarding: 4, materialPile: 2, graffitiBoard: 2, crashBarrier: 4, dockLight: 4, fishingNet: 3, gardenLamp: 8, stallTable: 6, courtBench: 4 };
  const chunkLimits = new Map();
  function limitKey(type, cx, cz){ return type + ':' + Math.floor(cx / CHUNK) + ',' + Math.floor(cz / CHUNK); }
  const {COLS,ROWS,_ground:ground}=city;
  function charAt(x, z){
    if (x < 0 || z < 0 || x >= COLS || z >= ROWS) return null;
    const row = ground[z];
    return row[x];
  }
  function inLegacy(x, z){ return x >= 0 && x <= LEGACY_X1 && z >= 0 && z <= LEGACY_Y1; }
  function inNew(x, z){ return x >= 0 && x < COLS && z >= 0 && z < ROWS && !inLegacy(x, z); }
  function idx(x, z){ return z * COLS + x; }
  return {CHUNK, CHUNK_LIMITS, COLS, DEFS, DENSITY, INTERACTIVE, PALETTES, POOLS, ROWS, charAt,
    chunkLimits, districtColours, districtPalettes, districtStreet, east, hash2, idx,
    inDockFixtureBand, inMarketApron, inNew, limitKey, propHeight, rng, south};
}
