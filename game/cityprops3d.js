/* =========================================================
   cityprops3d —— 20× 城市街道 / 工业道具层
   ---------------------------------------------------------
   · 只消费 window.CITY3D 或传入的 city，绝不生成建筑 / 道路
   · 支持新路网 roads[].class + points 折线，也兼容旧矩形 roads
   · 32×32 格分块；静态道具按材质合并，灯泡按 chunk 实例化
   · 路灯 = 发光球 + 地面暖色光池贴片；不新增任何 PointLight
   · 按 district.kind 分布：downtown / commercial / residential /
     civic / industrial / waterfront；避让建筑入口 3 格与车道
   · 路灯/行道树/公交站/信号灯沿折线两侧采样，曲线路同样成立
   · 贴图全部 canvas 程序化，无外部资源
   · 1.2.0：读 CITY3D.fillers 给 34 类填充物挂配套（市集桌/串灯/园灯/
     场边长椅/围挡/系缆桩/渔网/救生圈…）；沿 waterRects 岸线每 4–7 格
     布防撞轮胎/系缆桩/渔具/货箱/码头灯；桥下补防撞墩/涂鸦板/暗角灯；
     全部地面光池改为 1 个全局实例化网格，按镜头距离逐片淡出。

   接口：
     CP3.build(scene, city) -> THREE.Group
     CP3.update(dt, cameraPos, state)
     CP3.stats()
     CP3.audit()            // 验收用：越界 / 入口 / 车道 / 类型 / 重叠
     CP3.interactables()    // 可交互街具锚点（wx/wz 为 40px 模拟坐标）
     CP3.nearestInteractive(px, pz, maxDist)
   ========================================================= */
(function () {
'use strict';

const VERSION = '1.2.0';
const CHUNK = 32;
const PX_PER_TILE = 40;      // 模拟层 40px/格
const COLS_DEF = 495, ROWS_DEF = 376;
const LEGACY_X1 = 98, LEGACY_Y1 = 93;
/* 东港鱼市临水步道：CWATER 独占布景，CP3 任何道具（含树/长椅/灯/报刊亭）都不落进去 */
const {east,south,market:MARKET_APRON,inMarket:inMarketApron}=STREET_SPACE;
/* 鱼市两侧窄带：小物可放，但码头灯/系缆桩归 CWATER，CP3 不重复 */
const DOCK_FIXTURE_BAND = {...MARKET_APRON,x0:MARKET_APRON.x0-2,x1:MARKET_APRON.x1+2};
function inDockFixtureBand(tx, tz){
  return tx >= DOCK_FIXTURE_BAND.x0 && tx <= DOCK_FIXTURE_BAND.x1 &&
         tz >= DOCK_FIXTURE_BAND.y0 && tz <= DOCK_FIXTURE_BAND.y1;
}
const VIEW_DIST = 90;
const VIS_INTERVAL = 0.16;
const ANIM_INTERVAL = 0.10;      // 10 Hz，灯泡呼吸 / 广告牌滚动
const WORLD_SEED = 20261214;
const PI = Math.PI;

const DEFS = {
  streetlamp:          { fw: 1, fd: 1, pad: 0 },
  trafficlight:        { fw: 1, fd: 1, pad: 0 },
  crosswalkSign:       { fw: 1, fd: 1, pad: 0 },
  busStop:             { fw: 3.28, fd: 1.76, pad: 0 },
  bench:               { fw: 2, fd: 1, pad: 0 },
  trash:               { fw: 1, fd: 1, pad: 0 },
  hydrant:             { fw: 1, fd: 1, pad: 0 },
  tree:                { fw: 1, fd: 1, pad: 0 },
  planter:             { fw: 1, fd: 1, pad: 0 },
  bollard:             { fw: 1, fd: 1, pad: 0 },
  bikeRack:            { fw: 2, fd: 1, pad: 0 },
  newspaperBox:        { fw: 1, fd: 1, pad: 0 },
  phoneBooth:          { fw: 1, fd: 1, pad: 0 },
  vendingMachine:      { fw: 1, fd: 1, pad: 0 },
  billboard:           { fw: 5.2, fd: 1, pad: 0 },
  neonSign:            { fw: 1.36, fd: .5, pad: 0 },
  foodStall:           { fw: 2.32, fd: 1.53, pad: 0 },
  cafeTable:           { fw: 2.36, fd: 2.36, pad: 0 },
  parkFence:           { fw: 2, fd: 1, pad: 0 },
  playground:          { fw: 3, fd: 3, pad: 0 },
  constructionScaffold:{ fw: 4, fd: 1, pad: 0 },
  crane:               { fw: 7, fd: 3, pad: 0 },
  container:           { fw: 6, fd: 2, pad: 0 },
  barrel:              { fw: 1, fd: 1, pad: 0 },
  pallet:              { fw: 2, fd: 1, pad: 0 },
  railCar:             { fw: 8, fd: 2, pad: 0 },
  pipeRack:            { fw: 5, fd: 2, pad: 0 },
  siloPipe:            { fw: 2, fd: 2, pad: 0 },
  parkingMeter:        { fw: 1, fd: 1, pad: 0 },
  wayfinding:          { fw: 1, fd: 1, pad: 0 },
  taxiStand:           { fw: 2.7, fd: 1.1, pad: 0 },
  sculpture:           { fw: 2, fd: 2, pad: 0 },
  trafficCone:         { fw: 1, fd: 1, pad: 0 },
  parcelLocker:        { fw: 2, fd: 1, pad: 0 },
  utilityCabinet:      { fw: 1, fd: 1, pad: 0 },
  drawerUnit:          { fw: 1, fd: 1, pad: 0 },

  /* 1.2.0 填充物配套 / 水岸 / 桥下小物 */
  stallTable:          { fw: 1, fd: 1, pad: 0 },
  stringLight:         { fw: 1, fd: 1, pad: 0 },
  crate:               { fw: 1, fd: 1, pad: 0 },
  gardenLamp:          { fw: 1, fd: 1, pad: 0 },
  drinkingFountain:    { fw: 1, fd: 1, pad: 0 },
  courtBench:          { fw: 2, fd: 1, pad: 0 },
  waterBucket:         { fw: 1, fd: 1, pad: 0 },
  ball:                { fw: 1, fd: 1, pad: 0 },
  lotLamp:             { fw: 1, fd: 1, pad: 0 },
  hoarding:            { fw: 3, fd: 1, pad: 0 },
  warningSign:         { fw: 1, fd: 1, pad: 0 },
  materialPile:        { fw: 3, fd: 2, pad: 0 },
  mooringBollard:      { fw: 1, fd: 1, pad: 0 },
  fishingNet:          { fw: 2, fd: 1, pad: 0 },
  lifeRing:            { fw: 1, fd: 1, pad: 0 },
  tireBumper:          { fw: 1, fd: 1, pad: 0 },
  crashBarrier:        { fw: 3, fd: 1, pad: 0 },
  graffitiBoard:       { fw: 3, fd: 1, pad: 0 },
  cornerLamp:          { fw: 1, fd: 1, pad: 0 },
  dockLight:           { fw: 1, fd: 1, pad: 0 }
};

const TYPE_NAMES = Object.keys(DEFS);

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

/* 供主控/交互模块接线的街具锚点；不依赖 city3d.js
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
  for(const d of c.districts||[]){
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

/* ---------------- 基础工具 ---------------- */
function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
function frac(v){ return v - Math.floor(v); }
function hash2(x, y){
  const s = Math.sin(x * 127.1 + y * 311.7 + WORLD_SEED * 0.0001) * 43758.5453123;
  return s - Math.floor(s);
}
function hash3(x, y, z){ return frac(hash2(x + z * 17.13, y - z * 9.71)); }
function pickHash(seed, salt){ return hash2(seed * 0.017 + salt * 13.37, seed * 0.031 - salt * 7.11); }
function rng(seed, salt){ return pickHash(seed, salt == null ? 0 : salt); }
function snap90(a){
  const q = Math.round(a / (PI / 2)) * (PI / 2);
  return Math.abs(q - Math.round(q / (2 * PI)) * 2 * PI) < 0.001 ? 0 : q;
}

const _colorCache = new Map();
function rgb(hex){
  if (Array.isArray(hex)) return hex;
  let c = _colorCache.get(hex);
  if (!c){
    const t = new THREE.Color(hex);
    c = [t.r, t.g, t.b];
    _colorCache.set(hex, c);
  }
  return c;
}
function mix(a, b, t){
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function tint(hex, k){
  const c = rgb(hex);
  return [c[0] * k, c[1] * k, c[2] * k];
}
function shade(hex, k){
  const c = new THREE.Color();
  if (Array.isArray(hex)) c.setRGB(hex[0], hex[1], hex[2]);
  else c.setHex(hex);
  c.multiplyScalar(k);
  return [Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)];
}

/* ---------------- 程序化贴图 ---------------- */
function makeCanvas(w, h){
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function roundRect(g, x, y, w, h, r){
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

let TEX = null;
function makePoolTexture(){
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 63);
  grd.addColorStop(0, 'rgba(255,236,196,0.82)');
  grd.addColorStop(0.20, 'rgba(255,206,140,0.52)');
  grd.addColorStop(0.50, 'rgba(255,172,92,0.20)');
  grd.addColorStop(0.80, 'rgba(255,140,58,0.05)');
  grd.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
}

function makeBillboardTexture(variant){
  const W = 768, BAND = 448, N = 4, H = BAND * N;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H);

  const ADS = {
    city:   { bg: ['#081826', '#12344e', '#06121d'], accent: '#7fe3ff', glow: '#4fe6ff', title: '潮湾', sub: '不夜城', box: 'BAY CITY', foot: 'SHITTY MOUSE · NIGHT DISTRICT', titleSize: 156 },
    sky:    { bg: ['#0a1d24', '#184a52', '#071318'], accent: '#8ff5e4', glow: '#3fe0c8', title: '360°', sub: '观景塔', box: 'SKY DECK', foot: '城市全景 · 顶层观景台', titleSize: 132 },
    arcade: { bg: ['#101a0c', '#274a18', '#081006'], accent: '#b8ff7a', glow: '#65e02e', title: 'PLAY', sub: '电玩城', box: 'ARCADE 24H', foot: 'TOKEN · 2F · 霓虹街机', titleSize: 146 },
    neon:   { bg: ['#1a0a22', '#3a1048', '#130718'], accent: '#ff9ed8', glow: '#ff49b0', title: 'NEON', sub: '夜行 · 拉面', box: 'OPEN 24H', foot: 'NOODLE BAR · 2F · 观景平台', titleSize: 132 },
    hotel:  { bg: ['#1c1408', '#4a3410', '#120c05'], accent: '#ffe3af', glow: '#ffb23e', title: 'HOTEL', sub: '白帆旅馆', box: 'VACANCY', foot: '24H FRONT DESK · 电梯直达', titleSize: 120 },
    market: { bg: ['#06181c', '#0c3a42', '#041013'], accent: '#bff7ff', glow: '#36cfe0', title: '鱼市', sub: '东埠水产', box: 'FRESH DAILY', foot: 'PIER 3 · 05:00 · 码头直送', titleSize: 128 }
  };
  const order = variant === 0
    ? ['city', 'sky', 'arcade', 'neon']
    : ['neon', 'city', 'hotel', 'market'];

  function drawAd(i, key){
    const A = ADS[key], y0 = i * BAND;
    g.save();
    g.beginPath(); g.rect(0, y0, W, BAND); g.clip();

    const grd = g.createLinearGradient(0, y0, W, y0 + BAND);
    grd.addColorStop(0, A.bg[0]);
    grd.addColorStop(0.55, A.bg[1]);
    grd.addColorStop(1, A.bg[2]);
    g.fillStyle = grd; g.fillRect(0, y0, W, BAND);

    /* 网格 + 扫描线 */
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 2;
    for (let gy = 0; gy <= BAND; gy += 28){
      g.beginPath(); g.moveTo(0, y0 + gy); g.lineTo(W, y0 + gy); g.stroke();
    }
    for (let gx = 0; gx <= W; gx += 48){
      g.beginPath(); g.moveTo(gx, y0); g.lineTo(gx, y0 + BAND); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.10)';
    for (let sy = 0; sy < BAND; sy += 4) g.fillRect(0, y0 + sy, W, 1);

    /* 简单图形：城市剪影 / 面碗 / 塔尖 / 街机 */
    g.save();
    g.globalAlpha = 0.30;
    g.fillStyle = A.accent;
    if (key === 'city' || key === 'sky'){
      for (let b = 0; b < 9; b++){
        const bw = 36 + (b * 17) % 52;
        const bh = 70 + (b * 53) % 160;
        g.fillRect(60 + b * 72, y0 + BAND - 60 - bh, bw, bh);
      }
    } else if (key === 'neon' || key === 'market'){
      g.beginPath(); g.arc(W - 120, y0 + 120, 60, 0, PI * 2); g.fill();
      g.strokeStyle = A.accent; g.lineWidth = 8;
      g.beginPath(); g.arc(W - 120, y0 + 120, 92, 0.2, PI - 0.2); g.stroke();
    } else if (key === 'arcade'){
      for (let k = 0; k < 7; k++){
        g.beginPath(); g.arc(W - 110, y0 + 90 + k * 34, 10, 0, PI * 2); g.fill();
      }
    } else {
      g.fillRect(W - 240, y0 + 84, 150, 70);
      g.fillRect(W - 250, y0 + 160, 170, 12);
    }
    g.restore();

    /* 标题与文字 */
    g.save();
    g.textAlign = 'center';
    g.shadowBlur = 24;
    g.shadowColor = A.glow;
    g.fillStyle = A.accent;
    g.font = '900 ' + A.titleSize + 'px "Arial Black", "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(A.title, W / 2, y0 + 184);

    g.shadowColor = A.glow;
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.font = '800 58px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillText(A.sub, W / 2, y0 + 258);

    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,.88)';
    g.lineWidth = 6;
    g.strokeRect(W / 2 - 168, y0 + 290, 336, 74);
    g.fillStyle = 'rgba(255,255,255,.96)';
    g.font = '800 46px "PingFang SC", "Arial", sans-serif';
    g.fillText(A.box, W / 2, y0 + 342);

    g.shadowBlur = 10;
    g.shadowColor = A.glow;
    g.fillStyle = 'rgba(255,255,255,.66)';
    g.font = '600 24px "PingFang SC", "Arial", sans-serif';
    g.fillText(A.foot, W / 2, y0 + 406);
    g.restore();

    /* 分隔边框 */
    g.strokeStyle = A.accent;
    g.globalAlpha = 0.78;
    g.lineWidth = 9;
    g.strokeRect(5, y0 + 5, W - 10, BAND - 10);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.09)';
    g.fillRect(0, y0, W, 8);
    g.restore();
  }

  for (let i = 0; i < N; i++) drawAd(i, order[i]);

  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeNeonTexture(){
  const CW = 256, H = 512, W = CW * 4;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);

  function frame(ox, color, glow){
    g.save();
    g.shadowBlur = 20;
    g.shadowColor = glow;
    g.strokeStyle = color;
    g.lineWidth = 7;
    g.strokeRect(ox + 10, 10, CW - 20, H - 20);
    g.restore();
  }
  function text(ox, txt, y, size, color, glow, weight){
    g.save();
    g.textAlign = 'center';
    g.shadowBlur = 22;
    g.shadowColor = glow;
    g.fillStyle = color;
    g.font = (weight || 900) + ' ' + size + 'px "PingFang SC", "Microsoft YaHei", "Arial", sans-serif';
    g.fillText(txt, ox + CW / 2, y);
    g.restore();
  }

  /* 0 拉面 */
  frame(0, '#ff6db4', '#ff3d9a');
  text(0, '拉面', 138, 92, '#ffd6ea', '#ff2d8e');
  text(0, 'RAMEN', 200, 44, '#c9f7ff', '#20d7ff', 800);
  g.save();
  g.strokeStyle = '#ffd6ea'; g.lineWidth = 6; g.shadowBlur = 18; g.shadowColor = '#ff3d9a';
  g.beginPath(); g.arc(CW / 2, 258, 46, 0.15, Math.PI - 0.15); g.stroke();
  g.beginPath(); g.moveTo(CW / 2 - 52, 252); g.lineTo(CW / 2 + 52, 252); g.stroke();
  for (let i = 0; i < 3; i++){
    g.beginPath();
    g.moveTo(CW / 2 - 26 + i * 26, 236);
    g.quadraticCurveTo(CW / 2 - 14 + i * 26, 214, CW / 2 - 2 + i * 26, 236);
    g.stroke();
  }
  g.restore();
  text(0, '24H', 358, 52, '#fff3c4', '#ffd34d', 800);
  text(0, 'OPEN', 402, 28, '#c9f7ff', '#20d7ff', 700);

  /* 1 酒吧 */
  const ox1 = CW;
  frame(ox1, '#7fe3ff', '#20b7ff');
  text(ox1, '酒吧', 138, 92, '#d9f8ff', '#20d7ff');
  text(ox1, 'BAR', 202, 46, '#ffd6ea', '#ff3d9a', 800);
  g.save();
  g.strokeStyle = '#d9f8ff'; g.lineWidth = 6; g.shadowBlur = 18; g.shadowColor = '#20b7ff';
  g.beginPath(); g.moveTo(ox1 + 76, 228); g.lineTo(ox1 + 180, 228); g.lineTo(ox1 + 128, 286); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(ox1 + 128, 286); g.lineTo(ox1 + 128, 318); g.stroke();
  g.beginPath(); g.moveTo(ox1 + 100, 318); g.lineTo(ox1 + 156, 318); g.stroke();
  g.restore();
  text(ox1, 'COCKTAIL', 368, 27, '#c9f7ff', '#20d7ff', 700);
  text(ox1, 'OPEN', 414, 30, '#ffd6ea', '#ff3d9a', 800);

  /* 2 旅馆 */
  const ox2 = CW * 2;
  frame(ox2, '#ffc45e', '#ff9a2e');
  text(ox2, '旅馆', 138, 92, '#fff2d2', '#ff9a2e');
  text(ox2, 'HOTEL', 202, 40, '#ffe3af', '#ff9a2e', 800);
  g.save();
  g.strokeStyle = '#fff2d2'; g.lineWidth = 6; g.shadowBlur = 16; g.shadowColor = '#ff9a2e';
  g.strokeRect(ox2 + 54, 246, 148, 62);
  g.beginPath(); g.moveTo(ox2 + 54, 278); g.lineTo(ox2 + 202, 278); g.stroke();
  g.beginPath(); g.arc(ox2 + 94, 264, 14, 0, Math.PI * 2); g.stroke();
  g.restore();
  text(ox2, 'VACANCY', 362, 27, '#ffe3af', '#ff9a2e', 700);
  text(ox2, '24H', 412, 36, '#fff2d2', '#ff9a2e', 800);

  /* 3 电玩 */
  const ox3 = CW * 3;
  frame(ox3, '#7dff9e', '#20c96a');
  text(ox3, '电玩', 138, 92, '#d9ffe3', '#20c96a');
  text(ox3, 'ARCADE', 202, 34, '#c9ffd8', '#20c96a', 800);
  g.save();
  g.strokeStyle = '#d9ffe3'; g.lineWidth = 6; g.shadowBlur = 18; g.shadowColor = '#20c96a';
  g.beginPath(); g.arc(ox3 + 94, 278, 30, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(ox3 + 164, 268, 18, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(ox3 + 54, 318); g.lineTo(ox3 + 202, 318); g.stroke();
  g.restore();
  text(ox3, 'PLAY', 366, 34, '#c9ffd8', '#20c96a', 800);
  text(ox3, 'TOKEN', 412, 24, '#d9ffe3', '#20c96a', 700);

  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeSignAtlas(){
  const S = 512, cell = 128, c = makeCanvas(S, S*2), g = c.getContext('2d');
  g.fillStyle = '#10151a'; g.fillRect(0, 0, S, S*2);

  function base(i, bg, fg, label, sub){
    const x = (i % 4) * cell, y = Math.floor(i / 4) * cell;
    g.fillStyle = bg; g.fillRect(x, y, cell, cell);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
    g.strokeRect(x + 4, y + 4, cell - 8, cell - 8);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.font = '800 30px "PingFang SC", "Microsoft YaHei", sans-serif';
    if (label) g.fillText(label, x + cell / 2, y + cell - 22);
    if (sub){
      g.font = '600 15px "Arial", sans-serif';
      g.fillText(sub, x + cell / 2, y + cell - 6);
    }
  }
  function cellXY(i){ return { x: (i % 4) * cell, y: Math.floor(i / 4) * cell }; }

  /* 0 公交 */
  base(0, '#1557a0', '#eaf4ff', 'BUS', '');
  {
    const p = cellXY(0);
    g.fillStyle = '#f3f8ff';
    roundRect(g, p.x + 24, p.y + 26, 80, 50, 9); g.fill();
    g.fillStyle = '#1557a0';
    g.fillRect(p.x + 30, p.y + 34, 26, 16);
    g.fillRect(p.x + 62, p.y + 34, 26, 16);
    g.fillStyle = '#0c2748';
    g.beginPath(); g.arc(p.x + 42, p.y + 78, 8, 0, PI * 2); g.fill();
    g.beginPath(); g.arc(p.x + 86, p.y + 78, 8, 0, PI * 2); g.fill();
    g.fillStyle = '#ffd34d'; g.fillRect(p.x + 20, p.y + 18, 88, 6);
  }

  /* 1 导览 */
  base(1, '#1c7e77', '#effffb', 'MAP', 'BAY CITY');
  {
    const p = cellXY(1);
    g.strokeStyle = 'rgba(240,255,252,.8)'; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(p.x + 28, p.y + 80); g.lineTo(p.x + 52, p.y + 46);
    g.lineTo(p.x + 74, p.y + 62); g.lineTo(p.x + 102, p.y + 28);
    g.stroke();
    g.fillStyle = '#ffd34d';
    g.beginPath(); g.arc(p.x + 102, p.y + 28, 8, 0, PI * 2); g.fill();
  }

  /* 2 出租 */
  base(2, '#f2c53d', '#1a1510', 'TAXI', '');
  {
    const p = cellXY(2);
    g.fillStyle = '#151515';
    for (let i = 0; i < 8; i++) g.fillRect(p.x + 16 + (i % 2) * 8, p.y + 66 + Math.floor(i / 4) * 8, 8, 8);
    g.fillStyle = '#1a1510'; g.fillRect(p.x + 26, p.y + 46, 76, 16);
  }

  /* 3 人行横道 */
  base(3, '#1b5fa8', '#f2f8ff', '', 'CROSS');
  {
    const p = cellXY(3);
    g.fillStyle = '#f2f8ff';
    for (let i = 0; i < 4; i++) g.fillRect(p.x + 18 + i * 24, p.y + 88, 16, 22);
    g.beginPath(); g.arc(p.x + 64, p.y + 28, 10, 0, PI * 2); g.fill();
    g.fillRect(p.x + 58, p.y + 38, 12, 26);
    g.save(); g.translate(p.x + 64, p.y + 56); g.rotate(-0.45); g.fillRect(-4, 0, 8, 24); g.restore();
    g.save(); g.translate(p.x + 64, p.y + 56); g.rotate(0.5); g.fillRect(-4, 0, 8, 24); g.restore();
    g.save(); g.translate(p.x + 64, p.y + 62); g.rotate(-0.9); g.fillRect(-4, 0, 8, 24); g.restore();
    g.save(); g.translate(p.x + 64, p.y + 62); g.rotate(0.9); g.fillRect(-4, 0, 8, 24); g.restore();
  }

  /* 4 停车 */
  base(4, '#1b5fa8', '#f2f8ff', 'P', 'PARKING');
  {
    const p = cellXY(4);
    g.font = '900 72px "Arial Black", sans-serif';
    g.fillStyle = '#f2f8ff';
    g.fillText('P', p.x + 64, p.y + 92);
  }

  /* 5 咖啡 */
  base(5, '#5a3524', '#ffead8', 'CAFE', '');
  {
    const p = cellXY(5);
    g.strokeStyle = '#ffead8'; g.lineWidth = 5;
    roundRect(g, p.x + 34, p.y + 44, 52, 38, 8); g.stroke();
    g.beginPath(); g.arc(p.x + 88, p.y + 60, 16, -PI / 2, PI / 2); g.stroke();
    g.beginPath(); g.moveTo(p.x + 46, p.y + 30); g.quadraticCurveTo(p.x + 54, p.y + 16, p.x + 62, p.y + 30); g.stroke();
  }

  /* 6 拉面 */
  base(6, '#a5232b', '#fff2e8', '拉面', 'RAMEN');
  {
    const p = cellXY(6);
    g.fillStyle = '#fff2e8';
    g.beginPath(); g.arc(p.x + 64, p.y + 56, 34, 0, PI); g.fill();
    g.fillRect(p.x + 26, p.y + 52, 76, 7);
    g.strokeStyle = '#fff2e8'; g.lineWidth = 4;
    for (let i = 0; i < 3; i++){
      g.beginPath(); g.moveTo(p.x + 46 + i * 16, p.y + 26);
      g.quadraticCurveTo(p.x + 54 + i * 16, p.y + 12, p.x + 62 + i * 16, p.y + 26); g.stroke();
    }
  }

  /* 7 24H */
  base(7, '#0c1a14', '#63f5a8', '24H', 'OPEN');
  {
    const p = cellXY(7);
    g.strokeStyle = '#63f5a8'; g.lineWidth = 4;
    g.strokeRect(p.x + 14, p.y + 14, cell - 28, cell - 28);
  }

  /* 8 地铁 */
  base(8, '#2a2d33', '#f3f5f8', 'M', 'METRO');
  {
    const p = cellXY(8);
    g.font = '900 74px "Arial Black", sans-serif';
    g.fillStyle = '#f3f5f8'; g.fillText('M', p.x + 64, p.y + 90);
  }

  /* 9 公园 */
  base(9, '#2f6b39', '#e9ffe6', 'PARK', '');
  {
    const p = cellXY(9);
    g.fillStyle = '#e9ffe6';
    g.beginPath(); g.arc(p.x + 64, p.y + 44, 25, 0, PI * 2); g.fill();
    g.fillRect(p.x + 59, p.y + 60, 10, 34);
    g.fillStyle = '#2f6b39';
    g.beginPath(); g.arc(p.x + 56, p.y + 38, 7, 0, PI * 2); g.fill();
  }

  /* 10 警示条 */
  {
    const p = cellXY(10);
    g.fillStyle = '#e8b02a'; g.fillRect(p.x, p.y, cell, cell);
    g.fillStyle = '#151515';
    for (let i = -4; i < 10; i++){
      g.save(); g.translate(p.x + i * 20, p.y); g.rotate(-0.6);
      g.fillRect(0, -20, 11, 200); g.restore();
    }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(p.x + 4, p.y + 4, cell - 8, cell - 8);
    g.fillStyle = '#ffe9a8'; g.font = '800 24px "PingFang SC", sans-serif';
    g.textAlign = 'center'; g.fillText('施工', p.x + 64, p.y + 74);
  }

  /* 11 促销 */
  base(11, '#d83f86', '#fff2f8', 'SALE', '');
  {
    const p = cellXY(11);
    g.fillStyle = '#fff2f8'; g.font = '900 54px "Arial Black", sans-serif';
    g.fillText('50%', p.x + 64, p.y + 70);
  }

  /* 12 电话 */
  base(12, '#1c6b68', '#e9fffb', 'TEL', '');
  {
    const p = cellXY(12);
    g.strokeStyle = '#e9fffb'; g.lineWidth = 6;
    roundRect(g, p.x + 34, p.y + 26, 60, 50, 10); g.stroke();
    g.beginPath(); g.arc(p.x + 64, p.y + 48, 10, 0, PI * 2); g.stroke();
    g.beginPath(); g.moveTo(p.x + 52, p.y + 62); g.quadraticCurveTo(p.x + 64, p.y + 72, p.x + 76, p.y + 62); g.stroke();
  }

  /* 13 鱼市 */
  base(13, '#1d6c8c', '#e8f9ff', '鱼市', 'FISH');
  {
    const p = cellXY(13);
    g.fillStyle = '#e8f9ff';
    g.beginPath(); g.ellipse(p.x + 58, p.y + 54, 30, 17, 0, 0, PI * 2); g.fill();
    g.beginPath(); g.moveTo(p.x + 84, p.y + 54); g.lineTo(p.x + 104, p.y + 40); g.lineTo(p.x + 104, p.y + 68); g.closePath(); g.fill();
    g.fillStyle = '#1d6c8c'; g.beginPath(); g.arc(p.x + 44, p.y + 50, 4, 0, PI * 2); g.fill();
  }

  /* 14 酒店 */
  base(14, '#5a3b8c', '#f2ecff', 'HOTEL', '');
  {
    const p = cellXY(14);
    g.fillStyle = '#f2ecff';
    for (let i = 0; i < 3; i++) g.fillRect(p.x + 26 + i * 26, p.y + 38, 18, 42);
    g.fillRect(p.x + 20, p.y + 80, 88, 6);
  }

  /* 15 营业 */
  base(15, '#101c22', '#5fe8ff', 'OPEN', '');
  {
    const p = cellXY(15);
    g.strokeStyle = '#5fe8ff'; g.lineWidth = 4;
    g.strokeRect(p.x + 12, p.y + 12, cell - 24, cell - 24);
  }

  // 仍使用同一张站牌图集。街区名使用完整地块归属，避免把白帆北岸等
  // 地名折叠成与主城相同的“住宅区”，也不为每块地名牌创建新材质。
  for(const d of getCity()?.districts||[]){
    const panel=districtPalettes.get(d.id)?.plate;
    if(!panel)continue;
    const p=cellXY(panel);
    g.fillStyle='#183039';g.fillRect(p.x,p.y,cell,cell);
    g.fillStyle=d.color;g.fillRect(p.x+3,p.y+46,5,36);
    g.fillStyle='#fff5db';g.font='700 26px "PingFang SC", sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    g.fillText(d.name,p.x+67,p.y+64,109);
  }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

function cellUV(cell){
  const col = cell % 4, row = Math.floor(cell / 4);
  const pad = 0.006, trim=cell>=16?44/1024:pad*.5;
  return [
    col / 4 + pad, 1 - (row + 1) / 8 + trim,
    (col + 1) / 4 - pad, 1 - row / 8 - trim
  ];
}

function buildTextures(){
  if (TEX) return TEX;
  TEX = {
    pool: makePoolTexture(),
    billboard0: makeBillboardTexture(0),
    billboard1: makeBillboardTexture(1),
    neon: makeNeonTexture(),
    sign: makeSignAtlas()
  };
  return TEX;
}

/* ---------------- 几何缓存与合批 ---------------- */
let _base = null;
function bases(){
  if (_base) return _base;
  function nonIdx(g){ return g.index ? g.toNonIndexed() : g; }
  _base = {
    box: nonIdx(new THREE.BoxGeometry(1, 1, 1)),
    rounded: nonIdx(FORM3.bevel(1,1,1,.031)),
    trunk: nonIdx(FORM3.loft('y',[[0,1.4,1.35],[.06,1.15,1.15],[.18,.95,.95],[.7,.76,.77,.08],[1,.58,.58,-.115]],9)),
    plane: nonIdx(new THREE.PlaneGeometry(1, 1)),
    sphere0: nonIdx(new THREE.IcosahedronGeometry(1, 0)),
    sphere1: nonIdx(new THREE.IcosahedronGeometry(1, 1)),
    cone: nonIdx(new THREE.ConeGeometry(1, 1, 7, 1)),
    torus: nonIdx(new THREE.TorusGeometry(1, 0.18, 5, 14)),
    cyl: {}
  };
  for (const n of [5,6,7,8,9,10,12,14,16]){
    _base.cyl[n] = nonIdx(new THREE.CylinderGeometry(1, 1, 1, n, 1, false));
  }
  return _base;
}

function newBucket(){ return { pos: [], nrm: [], uv: [], col: [], verts: 0 }; }

const _m = new THREE.Matrix4();
const _lm = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _n = new THREE.Vector3();

const CHUNK_LIMITS = { billboard: 2, crosswalkSign: 3, playground: 2, taxiStand: 2, crane: 2, siloPipe: 2, railCar: 2, foodStall: 2, parcelLocker: 2, utilityCabinet: 2, drawerUnit: 2, vendingMachine: 3, trafficCone: 6,
  stringLight: 3, lotLamp: 3, hoarding: 4, materialPile: 2, graffitiBoard: 2, crashBarrier: 4, dockLight: 4, fishingNet: 3, gardenLamp: 8, stallTable: 6, courtBench: 4 };
let chunkLimits = new Map();
function limitKey(type, cx, cz){ return type + ':' + Math.floor(cx / CHUNK) + ',' + Math.floor(cz / CHUNK); }

// 街具按区块合批，按零件记录无贴图材质。木长凳、漆面和水泥柱
// 共用一个 solid 绘制批次。示意牌与广告仍然保留原来的图集坐标。
function solidFinish(item, color){
  const codes=SURFACE3.codes, pal=item.pal;
  if(color===pal.wood || color===pal.trunk)return codes.wood;
  if(color===pal.metal || color===pal.metal2)return codes.metal;
  if(color===pal.concrete)return codes.stone;
  if(color===pal.foliage || color===pal.foliage2)return codes.foliage;
  switch(item.type){
    case 'tree':case 'pallet':case 'crate':return codes.wood;
    case 'hydrant':case 'barrel':case 'vendingMachine':case 'parcelLocker':return codes.gloss;
    case 'drinkingFountain':case 'planter':case 'bollard':return codes.stone;
    default:return codes.matte;
  }
}

function emit(bucket, geo, m, color, uvRect){
  const surface=bucket.solid ? solidFinish(bucket.item,color) : 0;
  if (typeof color === 'number') color = rgb(color);
  if (!color || !isFinite(color[0]) || !isFinite(color[1]) || !isFinite(color[2])) color = [1, 0, 1];
  const pa = geo.attributes.position.array;
  const na = geo.attributes.normal.array;
  const ca = geo.attributes.color?.array;
  const ua = geo.attributes.uv ? geo.attributes.uv.array : null;
  const p = bucket.pos, nr = bucket.nrm, uv = bucket.uv, cl = bucket.col;
  const cr = color[0], cg = color[1], cb = color[2];
  _nm.getNormalMatrix(m);
  const e = _nm.elements;
  const u0 = uvRect ? uvRect[0] : 0, v0 = uvRect ? uvRect[1] : 0;
  const u1 = uvRect ? uvRect[2] : 1, v1 = uvRect ? uvRect[3] : 1;
  for (let i = 0, j = 0; i < pa.length; i += 3, j += 2){
    const x = pa[i], y = pa[i + 1], z = pa[i + 2];
    p.push(
      m.elements[0] * x + m.elements[4] * y + m.elements[8] * z + m.elements[12],
      m.elements[1] * x + m.elements[5] * y + m.elements[9] * z + m.elements[13],
      m.elements[2] * x + m.elements[6] * y + m.elements[10] * z + m.elements[14]
    );
    const nx = na[i], ny = na[i + 1], nz = na[i + 2];
    let tx = e[0] * nx + e[3] * ny + e[6] * nz;
    let ty = e[1] * nx + e[4] * ny + e[7] * nz;
    let tz = e[2] * nx + e[5] * ny + e[8] * nz;
    const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
    nr.push(tx / l, ty / l, tz / l);
    if (surface)uv.push(surface,0);
    else if (ua){
      uv.push(u0 + ua[j] * (u1 - u0), v0 + ua[j + 1] * (v1 - v0));
    } else {
      uv.push(0, 0);
    }
    const occlusion=bucket.shaded ? 1-.09*Math.max(0,-ty/l)-
      .16*Math.max(0,1-Math.abs(p[p.length-2]-bucket.item.gy)*5) : 1;
    if(ca)cl.push(cr*ca[i]*occlusion,cg*ca[i+1]*occlusion,cb*ca[i+2]*occlusion);
    else cl.push(cr*occlusion, cg*occlusion, cb*occlusion);
  }
  bucket.verts += pa.length / 3;
}

function ChunkBuilder(cx, cz){
  this.cx = cx; this.cz = cz;
  this.buckets = {};
  this.bulbs = [];
  this.pools = 0;
  this.poolData = [];
  this.item = null;
  this.itemM = new THREE.Matrix4();
}

ChunkBuilder.prototype.begin = function (it){
  this.item = it;
  this.itemM.compose(
    _v.set(it.x, it.gy, it.z),
    _q.setFromEuler(_e.set(0, it.rot || 0, 0, 'YXZ')),
    _s.set(1, 1, 1)
  );
};

ChunkBuilder.prototype.bucket = function (name){
  let b = this.buckets[name];
  if (!b){
    b = this.buckets[name] = newBucket();
    b.solid = name==='solid';
    b.shaded = b.solid || name==='metal';
  }
  b.item=this.item;
  return b;
};

ChunkBuilder.prototype.localM = function (x, y, z, sx, sy, sz, ry, rx, rz){
  _lm.compose(
    _v.set(x, y, z),
    _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YXZ')),
    _s.set(sx, sy, sz)
  );
  return _m.multiplyMatrices(this.itemM, _lm);
};

ChunkBuilder.prototype.box = function (name, x, y, z, sx, sy, sz, color, ry, rx, rz){
  const m=this.localM(x,y,z,sx,sy,sz,ry,rx,rz),e=m.elements;
  if(name!=='glow' && name!=='leaf' && !rx && !rz)
    window.CONTACT3?.cityPart(e[12],e[14],sx,sz,e[13]-sy/2,sy,(this.item.rot||0)+(ry||0),false,this.item);
  const small=Math.min(sx,sy,sz);
  const round=small>.125 && Math.max(sx,sy,sz)<small*5.5 && (name==='solid'||name==='metal');
  emit(this.bucket(name),round?bases().rounded:bases().box,m,color,null);
};
ChunkBuilder.prototype.cyl = function (name, x, y, z, r, h, color, seg, ry, rx, rz){
  const n=r>=.19?Math.max(12,seg||0):seg||7;
  const g=bases().cyl[n] || bases().cyl[12];
  const m=this.localM(x,y,z,r,h,r,ry,rx,rz),e=m.elements;
  if(name!=='glow'){
    if(!rx && !rz)window.CONTACT3?.cityPart(e[12],e[14],2*r,2*r,e[13]-h/2,h,0,true,this.item);
    else if(r>.071 && (Math.abs(Math.cos(rx||0))<.001 || Math.abs(Math.cos(rz||0))<.001)){
      const alongX=Math.abs(Math.cos(rz||0))<.001;
      window.CONTACT3?.cityPart(e[12],e[14],alongX?h:2*r,alongX?2*r:h,e[13]-r,2*r,
        (this.item.rot||0)+(ry||0),false,this.item);
    }
  }
  emit(this.bucket(name),g,m,color,null);
};
ChunkBuilder.prototype.sphere = function (name, x, y, z, rx, ry, rz, color, detail){
  const g = name==='foliage' ? P3.kit.leafyCrown(detail===1?1:2) :
    detail===1 ? bases().sphere1 : bases().sphere0;
  emit(this.bucket(name), g, this.localM(x, y, z, rx, ry, rz, 0, 0, 0), color, null);
};
ChunkBuilder.prototype.cone = function (name, x, y, z, r, h, color, ry, rx, rz){
  emit(this.bucket(name), bases().cone, this.localM(x, y, z, r, h, r, ry, rx, rz), color, null);
};
ChunkBuilder.prototype.torus = function (name, x, y, z, r, color, ry, rx, rz){
  emit(this.bucket(name), bases().torus, this.localM(x, y, z, r, r, r, ry, rx, rz), color, null);
};
ChunkBuilder.prototype.panel = function (name, x, y, z, w, h, color, ry, uvRect, rx){
  emit(this.bucket(name), bases().plane, this.localM(x, y, z, w, h, 1, ry, rx || 0, 0), color, uvRect || null);
};
ChunkBuilder.prototype.sign = function (x, y, z, w, h, cell, color, ry, rx){
  this.panel('sign', x, y, z, w, h, color, ry, cellUV(cell), rx);
};
ChunkBuilder.prototype.bulb = function (lx, ly, lz, color, phase, size, extra){
  const p = new THREE.Vector3(lx, ly, lz).applyMatrix4(this.itemM);
  const rec = { x: p.x, y: p.y, z: p.z, c: color, phase: phase, s: size || 0.17 };
  if (extra) Object.assign(rec, extra);
  this.bulbs.push(rec);
};
ChunkBuilder.prototype.pool = function (lx, lz, r, color){
  this.pools++;
  const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(this.itemM);
  // 悬臂灯的光心常在低于灯座的车道上。跨路缘的大光斑让较高的铺面自然遮挡。
  let floor=baseYAt(p.x,p.z);
  if(floor>.05){
    const d=r*.84;
    floor=Math.min(floor,baseYAt(p.x-d,p.z),baseYAt(p.x+d,p.z),
      baseYAt(p.x,p.z-d),baseYAt(p.x,p.z+d));
  }
  const y = floor + .008;
  this.poolData.push({ x: p.x, y: y, z: p.z, r: r, c: color });
};

ChunkBuilder.prototype.finalize = function (mats){
  const group = new THREE.Group();
  group.name = 'cp3:chunk:' + this.cx + ',' + this.cz;
  group.userData = { cx: this.cx, cz: this.cz, items: this.itemCount || 0 };
  const order = ['solid', 'metal', 'foliage', 'glass', 'glow', 'sign', 'bb0', 'bb1', 'neon'];
  const meshes = [];
  for (const name of order){
    const b = this.buckets[name];
    if (!b || !b.verts) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    geo.computeBoundingSphere();
    const mat = mats[name];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'cp3:' + name + ':' + this.cx + ',' + this.cz;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.renderOrder = (name === 'neon') ? 3 : 1;
    group.add(mesh);
    meshes.push({ name: name, mesh: mesh, tris: b.verts / 3, material: mat });
  }
  if (this.bulbs.length){
    const geo = new THREE.SphereGeometry(1, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const im = new THREE.InstancedMesh(geo, mat, this.bulbs.length);
    im.name = 'cp3:bulbs:' + this.cx + ',' + this.cz;
    im.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < this.bulbs.length; i++){
      const bl = this.bulbs[i];
      dummy.position.set(bl.x, bl.y, bl.z);
      dummy.scale.set(bl.s, bl.s, bl.s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      c.setRGB(bl.c[0], bl.c[1], bl.c[2]);
      im.setColorAt(i, c);
      bl.base = [bl.c[0], bl.c[1], bl.c[2]];
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor){
      im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      im.instanceColor.needsUpdate = true;
    }
    im.frustumCulled = false;
    group.add(im);
    meshes.push({ name: 'bulbs', mesh: im, tris: this.bulbs.length * 40 / 3, material: mat, instanced: true });
  }
  const box = new THREE.Box3();
  for (let i = 0; i < meshes.length; i++){
    const m = meshes[i];
    if (!m.instanced && m.mesh.geometry){
      if (!m.mesh.geometry.boundingBox) m.mesh.geometry.computeBoundingBox();
      if (m.mesh.geometry.boundingBox && !m.mesh.geometry.boundingBox.isEmpty()){
        box.union(m.mesh.geometry.boundingBox);
      }
    }
  }
  for (let i = 0; i < this.bulbs.length; i++){
    const bl = this.bulbs[i];
    box.expandByPoint(new THREE.Vector3(bl.x, bl.y, bl.z));
  }
  group.matrixAutoUpdate = false;
  group.updateMatrixWorld(true);
  group.matrixWorldAutoUpdate = false;
  if (!box.isEmpty()){
    box.expandByScalar(1.2);
    group._cullSphere = box.getBoundingSphere(new THREE.Sphere());
    group._cullCast = false;
  }
  return { group: group, meshes: meshes };
};

/* ---------------- 道具几何 ---------------- */
const BUILDERS = {};

function itR(it, salt){ return rng(it.seed, salt); }
function itPhase(it, salt){ return itR(it, salt == null ? 3 : salt) * PI * 2; }
function colMix(a, b, t){ return mix(rgb(a), rgb(b), t); }

BUILDERS.streetlamp = function (B, it){
  const P = it.pal, kind = it.kind;
  const tall = kind === 'downtown' ? 6.4 : kind === 'industrial' ? 5.9 : kind === 'waterfront' ? 5.2 : kind === 'civic' ? 4.9 : 4.4;
  const double = kind === 'downtown' || (kind === 'commercial' && itR(it, 2) < 0.5);
  const arm = kind === 'downtown' ? 1.0 : 0.78;
  const metal = P.metal, dark = P.metal2;
  B.cyl('metal', 0, 0.16, 0, 0.23, 0.32, dark, 8);
  B.cyl('metal', 0, tall / 2, 0, 0.075, tall, metal, 7);
  B.cyl('metal', 0, 0.55, 0, 0.11, 0.24, metal, 7);
  const sides = double ? [1, -1] : [1];
  for (const s of sides){
    B.cyl('metal', s * arm / 2, tall - 0.16, 0, 0.055, arm, metal, 6, 0, 0, PI / 2);
    B.cyl('metal', s * arm, tall - 0.30, 0, 0.045, 0.30, metal, 6);
    B.box('metal', s * (arm + 0.10), tall - 0.34, 0, 0.52, 0.14, 0.30, dark, 0, 0, 0);
    B.box('glow', s * (arm + 0.10), tall - 0.42, 0, 0.38, 0.05, 0.22, P.sodium, 0, 0, 0);
    B.bulb(s * (arm + 0.10), tall - 0.53, 0, P.sodium, itPhase(it, s + 4), kind === 'downtown' ? 0.22 : 0.18);
    B.pool(s * (arm + 0.10), 0, kind === 'downtown' ? 3.6 : kind === 'industrial' ? 3.1 : 2.8, P.pool);
  }
  if (kind === 'downtown' || kind === 'commercial'){
    B.box('metal', 0, tall - 1.45, 0, 0.08, 0.08, 0.08, dark, 0, 0, 0);
    B.box('solid', 0.34, tall - 1.75, 0, 0.03, 0.62, 0.52, P.accent, 0, 0, 0);
    B.box('solid', 0.34, tall - 1.75, 0, 0.035, 0.16, 0.54, [0.92, 0.92, 0.88], 0, 0, 0);
  }
  if (kind === 'residential'){
    B.box('metal', 0, tall - 1.2, 0, 0.05, 0.55, 0.36, dark, 0, 0, 0);
    B.sign(0, tall - 1.2, 0.19, 0.30, 0.34, 9, [1, 1, 1], 0, 0);
  }
};

BUILDERS.trafficlight = function (B, it){
  const P = it.pal;
  const H = 4.35;
  B.cyl('metal', 0, 0.14, 0, 0.24, 0.28, P.metal2, 8);
  B.cyl('metal', 0, H / 2, 0, 0.085, H, P.metal, 8);
  B.cyl('metal', 1.25, H - 0.12, 0, 0.065, 2.5, P.metal, 7, 0, 0, PI / 2);
  B.box('metal', 0, H - 0.08, 0, 0.12, 0.12, 0.12, P.metal2, 0, 0, 0);
  B.box('solid', 2.30, H - 0.68, -0.02, 0.46, 1.16, 0.10, [0.05, 0.06, 0.06], 0, 0, 0);
  B.box('solid', 2.30, H - 0.68, 0.06, 0.38, 1.04, 0.32, [0.08, 0.09, 0.09], 0, 0, 0);
  const sigColors = [[1.0, 0.24, 0.12], [1.0, 0.78, 0.18], [0.22, 0.96, 0.46]];
  const axis = Math.abs(Math.cos(it.rot || 0)) > 0.7 ? 0 : 1;
  for (let i = 0; i < 3; i++){
    const y = H - 0.31 - i * 0.34;
    B.cyl('solid', 2.30, y, 0.23, 0.13, 0.035, [0.10, 0.11, 0.10], 10, 0, PI / 2);
    B.bulb(2.30, y, 0.25, sigColors[i], 0, 0.115, { signal: i, axis: axis });
  }
  B.box('solid', 0.32, 2.55, 0.24, 0.30, 0.46, 0.14, [0.06, 0.07, 0.07], 0, 0, 0);
  B.bulb(0.32, 2.50, 0.32, [0.25, 1.0, 0.55], 0, 0.085, { signal: 2, axis: 1 - axis });
  B.sign(0.32, 2.86, 0.31, 0.22, 0.22, 3, [1, 1, 1], 0, 0);
  B.pool(0, 0, 1.8, [1.0, 0.55, 0.28]);
};

BUILDERS.crosswalkSign = function (B, it){
  const P = it.pal;
  B.cyl('metal', 0, 0.10, 0, 0.16, 0.20, P.metal2, 7);
  B.cyl('metal', 0, 1.25, 0, 0.055, 2.5, P.metal, 7);
  B.box('solid', 0, 2.14, -0.02, 0.72, 0.72, 0.08, [0.05, 0.06, 0.07], 0, 0, 0);
  B.sign(0, 2.14, 0.035, 0.64, 0.64, 3, [1, 1, 1], 0, 0);
  B.sign(0, 1.52, 0.03, 0.60, 0.30, 10, [1, 1, 1], 0, 0);
  B.sphere('glow', 0, 2.58, 0, 0.08, 0.08, 0.08, [1.0, 0.82, 0.30], 0);
  B.pool(0, 0, 0.9, [1.0, 0.82, 0.36]);
};

BUILDERS.busStop = function (B, it){
  const P = it.pal;
  const metal = P.metal, dark = P.metal2;
  B.box('solid', 0, 0.035, 0, 3.15, 0.05, 1.25, [0.18, 0.19, 0.20], 0, 0, 0);
  for (const s of [-1, 1]){
    B.cyl('metal', s * 1.35, 1.25, -0.42, 0.06, 2.5, metal, 7);
  }
  B.box('metal', 0, 2.55, -0.10, 3.25, 0.12, 1.55, dark, 0, 0, 0);
  B.box('solid', 0, 2.64, -0.10, 3.05, 0.05, 1.35, P.accent, 0, 0, 0);
  B.box('glass', 0, 1.45, -0.64, 2.75, 1.85, 0.05, [0.52, 0.74, 0.80], 0, 0, 0);
  B.box('metal', 0, 2.35, -0.64, 2.85, 0.08, 0.08, metal, 0, 0, 0);
  B.box('metal', 0, 0.95, -0.64, 2.85, 0.06, 0.06, metal, 0, 0, 0);
  B.box('solid', -.45, 0.46, -0.12, 1.5, 0.09, 0.48, P.wood, 0, 0, 0);
  for(const s of [-1,1])B.box('metal',-.45+s*.58,.224,-.12,.08,.448,.42,dark);
  B.box('solid', 1.48, 1.55, -0.42, 0.16, 2.3, 0.62, P.accent, 0, 0, 0);
  B.sign(1.48, 1.62, -0.10, 0.54, 0.98, 0, [1, 1, 1], 0, 0);
  B.sign(-.26,2.10,-.602,1.45,.44,P.plate||0,[1,1,1],0,0);
  B.box('glow', 0, 2.47, 0.55, 2.4, 0.035, 0.06, [1.0, 0.92, 0.72], 0, 0, 0);
  B.bulb(0, 2.44, 0.55, [1.0, 0.90, 0.70], itPhase(it, 5), 0.09);
  B.pool(0, 0, 1.8, [1.0, 0.84, 0.52]);
};

BUILDERS.bench = function (B, it){
  const P = it.pal;
  const wood = P.wood, metal = P.metal2;
  const back = itR(it, 2) > 0.32;
  for (let i = 0; i < 3; i++){
    B.box('solid', 0, 0.44, -0.17 + i * 0.17, 1.78, 0.055, 0.14, wood, 0, 0, 0);
  }
  if (back){
    for (let i = 0; i < 3; i++){
      B.box('solid', 0, 0.62 + i * 0.17, -0.30 - i * 0.035, 1.78, 0.11, 0.055, wood, 0, 0.10, 0);
    }
    B.box('metal', -0.70, 0.65, -0.36, 0.07, 0.62, 0.07, metal, 0, 0.10, 0);
    B.box('metal', 0.70, 0.65, -0.36, 0.07, 0.62, 0.07, metal, 0, 0.10, 0);
  }
  for (const s of [-1, 1]){
    B.box('metal', s * 0.72, 0.22, 0.02, 0.08, 0.42, 0.52, metal, 0, 0, 0);
    B.box('metal', s * 0.72, 0.40, 0.02, 0.12, 0.05, 0.64, metal, 0, 0, 0);
    B.box('metal', s * 0.88, 0.52, 0.02, 0.06, 0.08, 0.58, metal, 0, 0, 0);
  }
};

BUILDERS.trash = function (B, it){
  const P = it.pal;
  const body = itR(it, 1) > 0.5 ? [0.16, 0.28, 0.22] : [0.20, 0.24, 0.30];
  B.cyl('solid',0,.442,0,.34,.859,body,16);
  B.cyl('metal',0,.035,0,.35,.07,P.metal2,16);
  B.cyl('solid', 0, 0.89, 0, 0.36, 0.09, [0.10, 0.11, 0.12], 9);
  B.cyl('metal', 0, 0.96, 0, 0.12, 0.10, P.metal, 7);
  B.box('solid', 0, 0.80, 0.30, 0.34, 0.20, 0.06, [0.06, 0.07, 0.07], 0, 0, 0);
  B.cyl('metal', 0, 0.22, 0, 0.35, 0.04, P.metal2, 9);
  B.box('solid',.101,.529,.321,.135,.135,.019,[.65,.75,.55],.298,0,0);
};

BUILDERS.hydrant = function (B, it){
  const red = itR(it, 1) > 0.35 ? 0xb8372c : 0xc47a24;
  const P = it.pal;
  B.cyl('solid', 0, 0.10, 0, 0.27, 0.20, [0.36, 0.36, 0.34], 8);
  B.cyl('solid', 0, 0.48, 0, 0.19, 0.62, red, 9);
  B.sphere('solid', 0, 0.80, 0, 0.20, 0.16, 0.20, red, 0);
  B.cyl('solid', 0, 0.90, 0, 0.08, 0.10, [0.74, 0.62, 0.28], 7);
  for (const s of [-1, 1]){
    B.cyl('solid', s * 0.22, 0.52, 0, 0.09, 0.16, red, 7, 0, 0, PI / 2);
    B.cyl('solid', s * 0.29, 0.52, 0, 0.11, 0.04, [0.80, 0.70, 0.38], 8, 0, 0, PI / 2);
  }
  B.cyl('solid', 0, 0.48, 0.20, 0.075, 0.12, red, 7, 0, PI / 2, 0);
  B.box('solid', 0, 0.48, 0, 0.34, 0.04, 0.34, [0.78, 0.72, 0.54], 0, 0, 0);
  B.sphere('glow', 0, 0.93, 0.02, 0.045, 0.03, 0.045, [1.0, 0.55, 0.22], 0);
};

BUILDERS.tree = function (B, it){
  const P = it.pal, kind = it.kind;
  const big = kind === 'residential' ? 1.0 : kind === 'civic' ? 1.1 : kind === 'waterfront' ? 0.9 : 0.72;
  const s = big * (0.82 + itR(it, 1) * 0.45);
  const h = Math.max(2.09,(kind==='waterfront'?2.68:2.2)*s);
  const trunk = P.trunk;
  const stem=.118*s,pose=B.localM(0,0,0,stem,h,stem);
  emit(B.bucket('solid'),bases().trunk,pose,trunk,null);
  const e=pose.elements;
  window.CONTACT3?.cityPart(e[12],e[14],2.56*stem,2.56*stem,e[13],.12*h,0,true,it);
  window.CONTACT3?.cityPart(e[12],e[14],1.92*stem,1.92*stem,e[13]+.12*h,.88*h,0,true,it);
  if (kind === 'waterfront' && itR(it, 8) < 0.4){
    /* 滨水棕榈：高干 + 放射叶 */
    for(let j=0;j<5;j++)B.cyl('solid',0,h*(.14+j*.153),0,stem*(1.085-j*.069),.023,shade(trunk,.79),9);
    for (let i = 0; i < 6; i++){
      const a = i / 6 * PI * 2 + itR(it, i) * 0.4;
      emit(B.bucket('foliage'),FORM3.frond(),B.localM(0,h,0,s,s,s,-a,0,.14*(i%3)),
        i%2?P.foliage:P.foliage2,null);
    }
    B.sphere('foliage', 0, h + 0.1, 0, 0.42 * s, 0.28 * s, 0.42 * s, shade(P.foliage2, 0.9), 0);
    return;
  }
  const vk = 0.76 + itR(it, 12) * 0.34;
  const c1 = shade(P.foliage, vk), c2 = shade(P.foliage2, vk * 0.96);
  // 每个树冠下都有承托的枝杈。按树的固定种子改变冠幅和分叉方向。
  const a=itR(it,16)*2*PI;
  for(let i=0;i<3;i++){
    const angle=a+i*2.094+.37*itR(it,i+18),c=Math.cos(angle),q=Math.sin(angle);
    const run=s*(.43+.21*itR(it,i+21)),rise=s*(.65+.16*itR(it,i+25));
    const start=h-s*(.49-.079*i);
    B.cyl('solid',run*c/2,start+rise/2,run*q/2,.05*s,Math.hypot(run,rise),
      trunk,5,-angle,0,-Math.atan2(run,rise));
    emit(B.bucket('foliage'),P3.kit.leafyCrown(2),B.localM(run*c,start+rise+.24*s,run*q,
      .789*s,.683*s,.753*s,-angle),i===1?c2:c1,null);
  }
  emit(B.bucket('foliage'),P3.kit.leafyCrown(0),B.localM(.12*s,h+1.04*s,-.09*s,
    .93*s,.894*s,.91*s,-a),shade(c2,1.15),null);
  if (kind !== 'industrial') B.box('solid', 0, 0.02, 0, 0.95, 0.025, 0.95, [0.12, 0.12, 0.11], 0, 0, 0);
};

BUILDERS.planter = function (B, it){
  const P = it.pal;
  const w = 0.86, d = 0.58, h = 0.48;
  B.box('solid', 0, h / 2, 0, w, h, d, P.concrete, 0, 0, 0);
  B.box('solid', 0, h + 0.035, 0, w - 0.10, 0.07, d - 0.10, [0.20, 0.15, 0.10], 0, 0, 0);
  B.sphere('foliage', 0, h + 0.28, 0, 0.33, 0.28, 0.25, P.foliage2, 0);
  B.sphere('foliage', 0.22, h + 0.20, 0.08, 0.24, 0.22, 0.20, P.foliage, 0);
  B.sphere('foliage', -0.22, h + 0.22, -0.06, 0.22, 0.20, 0.19, P.foliage2, 0);
  const fl = itR(it, 4) > 0.5 ? [0.95, 0.55, 0.24] : [0.92, 0.35, 0.50];
  for (let i = 0; i < 4; i++){
    B.sphere('foliage', -0.28 + i * 0.18, h + 0.42 + (i % 2) * 0.06, 0.10 - (i % 3) * 0.08, 0.056, 0.042, 0.056, fl, 0);
  }
};

BUILDERS.bollard = function (B, it){
  const P = it.pal;
  const moor = it.kind === 'waterfront' && itR(it, 1) > 0.45;
  if (moor){
    B.cyl('metal', 0, 0.08, 0, 0.32, 0.16, P.metal2, 9);
    B.cyl('metal', 0, 0.48, 0, 0.19, 0.78, [0.24, 0.25, 0.24], 9);
    B.sphere('metal', 0, 0.88, 0, 0.24, 0.16, 0.24, [0.28, 0.29, 0.27], 0);
    B.cyl('solid', 0, 0.62, 0, 0.205, 0.06, [0.70, 0.52, 0.26], 9);
  } else {
    B.cyl('metal', 0, 0.04, 0, 0.20, 0.08, P.metal2, 8);
    B.cyl('metal', 0, 0.46, 0, 0.10, 0.86, P.metal, 8);
    B.sphere('metal', 0, 0.92, 0, 0.12, 0.09, 0.12, P.metal, 0);
    B.cyl('solid', 0, 0.69, 0, 0.112, 0.08, P.accent, 8);
    B.cyl('glow', 0, 0.69, 0, 0.117, 0.025, [1.0, 0.88, 0.52], 8);
  }
};

BUILDERS.bikeRack = function (B, it){
  const P = it.pal;
  for (let i = 0; i < 2; i++){
    const x = -0.45 + i * 0.9;
    B.cyl('metal', x - 0.28, 0.38, 0, 0.035, 0.76, P.metal, 7);
    B.cyl('metal', x + 0.28, 0.38, 0, 0.035, 0.76, P.metal, 7);
    B.cyl('metal', x, 0.76, 0, 0.035, 0.62, P.metal, 7, 0, 0, PI / 2);
  }
  if (itR(it, 2) > 0.45){
    const x = 0.1;
    B.torus('solid', x - 0.46, 0.36, 0, 0.31, [0.10, 0.11, 0.12], 0, 0, 0);
    B.torus('solid', x + 0.46, 0.36, 0, 0.31, [0.10, 0.11, 0.12], 0, 0, 0);
    B.box('solid', x, 0.42, 0, 0.82, 0.035, 0.035, P.accent, 0, 0, 0.25);
    B.box('solid', x - 0.10, 0.62, 0, 0.035, 0.42, 0.035, P.accent, 0, 0, -0.28);
    B.box('solid', x + 0.32, 0.58, 0, 0.035, 0.36, 0.035, P.accent, 0, 0, 0.18);
    B.box('solid', x + 0.05, 0.72, 0, 0.34, 0.03, 0.03, P.accent, 0, 0, 0);
    B.box('solid', x, 0.70, 0, 0.20, 0.035, 0.10, [0.08, 0.08, 0.08], 0, 0, 0);
  }
};

BUILDERS.newspaperBox = function (B, it){
  const P = it.pal;
  const body = [0.18, 0.34, 0.52];
  B.box('metal', 0, 0.15, 0, 0.44, 0.26, 0.38, P.metal2, 0, 0, 0);
  B.box('solid', 0, 0.65, 0, 0.56, 0.82, 0.46, body, 0, 0, 0);
  B.box('glass', 0, 0.70, 0.235, 0.38, 0.34, 0.02, [0.54, 0.68, 0.70], 0, 0, 0);
  B.box('solid', 0, 0.45, 0.24, 0.40, 0.12, 0.02, [0.82, 0.80, 0.72], 0, 0, 0);
  B.box('solid', 0, 0.36, 0.25, 0.20, 0.03, 0.01, [0.05, 0.05, 0.05], 0, 0, 0);
  B.box('solid', 0, 0.98, 0.0, 0.58, 0.16, 0.48, [0.10, 0.12, 0.16], 0, 0, 0);
  B.cyl('metal', 0.18, 1.08, 0.0, 0.04, 0.16, P.metal, 6);
};

BUILDERS.phoneBooth = function (B, it){
  const P = it.pal;
  const red = itR(it, 1) > 0.5 ? [0.55, 0.09, 0.10] : [0.08, 0.35, 0.34];
  for (const s of [-1, 1]){
    for (const t of [-1, 1]){
      B.box('metal', s * 0.42, 1.16, t * 0.38, 0.075, 2.32, 0.075, P.metal2, 0, 0, 0);
    }
  }
  B.box('solid', 0, 0.10, 0, 0.96, 0.20, 0.88, P.metal2, 0, 0, 0);
  B.box('solid', 0, 2.40, 0, 1.04, 0.16, 0.96, red, 0, 0, 0);
  B.box('glass', 0, 1.35, 0.38, 0.74, 1.70, 0.02, [0.58, 0.76, 0.76], 0, 0, 0);
  B.box('glass', -0.425, 1.35, 0, 0.02, 1.70, 0.66, [0.58, 0.76, 0.76], 0, 0, 0);
  B.box('glass', 0.425, 1.35, 0, 0.02, 1.70, 0.66, [0.58, 0.76, 0.76], 0, 0, 0);
  B.box('glass', 0, 1.35, -0.38, 0.74, 1.70, 0.02, [0.44, 0.58, 0.58], 0, 0, 0);
  B.box('solid', 0, 2.16, 0.385, 0.92, 0.22, 0.03, red, 0, 0, 0);
  B.sign(0, 2.16, 0.405, 0.60, 0.19, 12, [1, 1, 1], 0, 0);
  B.box('metal', 0.32, 1.12, 0.40, 0.05, 0.36, 0.05, P.metal, 0, 0, 0);
  B.box('glow', 0, 2.28, 0.10, 0.42, 0.025, 0.20, [1.0, 0.92, 0.68], 0, 0, 0);
  B.bulb(0, 2.24, 0.10, [1.0, 0.86, 0.60], itPhase(it, 2), 0.10);
  B.pool(0, 0, 1.0, [1.0, 0.80, 0.48]);
};

BUILDERS.vendingMachine = function (B, it){
  const P = it.pal;
  const body = itR(it, 1) > 0.55 ? [0.55, 0.10, 0.12] : [0.10, 0.22, 0.38];
  B.box('solid', 0, 0.08, 0, 0.86, 0.16, 0.62, P.metal2, 0, 0, 0);
  B.box('solid', 0, 1.04, 0, 0.90, 1.88, 0.66, body, 0, 0, 0);
  /* 背面检修板：避免从背面看是一整块纯色盒子 */
  B.box('metal', 0, 1.06, -0.338, 0.72, 1.58, 0.02, [0.20, 0.21, 0.22], 0, 0, 0);
  for (let i = 0; i < 6; i++){
    B.box('solid', 0, 0.42 + i * 0.20, -0.352, 0.46, 0.035, 0.012, [0.10, 0.10, 0.10], 0, 0, 0);
  }
  B.box('solid', 0, 1.86, -0.352, 0.34, 0.10, 0.015, [0.84, 0.84, 0.76], 0, 0, 0);
  B.box('glass', 0, 1.20, 0.338, 0.64, 1.14, 0.02, [0.62, 0.80, 0.84], 0, 0, 0);
  for (let r = 0; r < 3; r++){
    const cc = r === 0 ? [0.90, 0.78, 0.25] : r === 1 ? [0.85, 0.28, 0.24] : [0.22, 0.65, 0.42];
    for (let i = 0; i < 4; i++) B.box('solid', -0.24 + i * 0.16, 1.56 - r * 0.30, 0.348, 0.10, 0.18, 0.02, cc, 0, 0, 0);
  }
  B.box('glow', 0, 1.94, 0.34, 0.68, 0.05, 0.02, [0.70, 0.95, 1.0], 0, 0, 0);
  B.box('solid', 0.35, 0.76, 0.345, 0.12, 0.36, 0.02, [0.10, 0.11, 0.12], 0, 0, 0);
  B.box('solid', 0, 0.38, 0.345, 0.30, 0.14, 0.02, [0.06, 0.06, 0.07], 0, 0, 0);
  B.bulb(0, 1.90, 0.40, [0.72, 0.94, 1.0], itPhase(it, 3), 0.08);
  B.pool(0, 0, 1.2, [0.60, 0.86, 1.0]);
};

BUILDERS.billboard = function (B, it){
  const P = it.pal;
  const w = it.kind === 'industrial' ? 5.4 : 4.8;
  const h = it.kind === 'industrial' ? 3.0 : 2.75;
  const top = 6.0;
  B.box('metal', -w * 0.34, 2.2, -0.10, 0.16, 4.4, 0.16, P.metal2, 0, 0, 0);
  B.box('metal', w * 0.34, 2.2, -0.10, 0.16, 4.4, 0.16, P.metal2, 0, 0, 0);
  B.box('metal', 0, 4.42, -0.14, w * 0.72, 0.14, 0.14, P.metal2, 0, 0, 0);
  B.box('metal', 0, 2.05, -0.14, w * 0.72, 0.12, 0.12, P.metal2, 0, 0, 0);
  B.box('solid', 0, 4.30, -0.22, w + 0.28, h + 0.28, 0.16, [0.15, 0.16, 0.17], 0, 0, 0);
  const bucket = it.variant % 2 === 0 ? 'bb0' : 'bb1';
  const backBucket = bucket === 'bb0' ? 'bb1' : 'bb0';
  const v0 = (it.variant % 4) * 0.25;
  const vb = ((it.variant + 2) % 4) * 0.25;
  B.panel(bucket, 0, 4.30, -0.12, w, h, [1, 1, 1], 0, [0, v0, 1, v0 + 0.25]);
  B.panel(backBucket, 0, 4.30, -0.305, w, h, [1, 1, 1], PI, [0, vb, 1, vb + 0.25]);
  B.box('metal', -w / 2 - 0.12, 4.30, -0.20, 0.10, h + 0.3, 0.14, P.metal, 0, 0, 0);
  B.box('metal', w / 2 + 0.12, 4.30, -0.20, 0.10, h + 0.3, 0.14, P.metal, 0, 0, 0);
  B.box('metal', 0, 5.72, -0.20, w + 0.3, 0.10, 0.16, P.metal, 0, 0, 0);
  B.box('metal', 0, 2.88, -0.20, w + 0.3, 0.10, 0.16, P.metal, 0, 0, 0);
  for (let i = 0; i < 4; i++){
    const x = -w / 2 + 0.55 + i * (w - 1.1) / 3;
    B.box('metal', x, 5.86, 0.20, 0.12, 0.10, 0.46, P.metal2, 0, 0, 0);
    B.box('glow', x, 5.78, 0.36, 0.16, 0.035, 0.12, [1.0, 0.90, 0.72], 0, 0, 0);
    B.bulb(x, 5.78, 0.40, [1.0, 0.86, 0.64], itPhase(it, i + 7), 0.075);
  }
  B.box('metal', w * 0.42, 3.9, -0.28, 0.06, 2.4, 0.06, P.metal, 0, 0, 0);
  for (let i = 0; i < 5; i++) B.box('metal', w * 0.42, 3.0 + i * 0.42, -0.28, 0.28, 0.035, 0.035, P.metal, 0, 0, 0);
  B.box('solid', 0, 0.08, 0, w * 0.78, 0.16, 0.8, [0.22, 0.22, 0.20], 0, 0, 0);
  B.pool(0, 0, 2.4, [1.0, 0.72, 0.34]);
};

BUILDERS.neonSign = function (B, it){
  const P = it.pal;
  const w = 1.02, h = 2.7;
  B.cyl('metal', -w / 2 - 0.10, 1.65, 0, 0.055, 3.3, P.metal2, 7);
  B.cyl('metal', w / 2 + 0.10, 1.65, 0, 0.055, 3.3, P.metal2, 7);
  B.box('metal', 0, 3.32, 0, w + 0.28, 0.10, 0.16, P.metal, 0, 0, 0);
  B.box('metal', 0, 0.24, 0, w + 0.22, 0.42, 0.18, P.metal2, 0, 0, 0);
  B.box('solid', 0, 1.80, -0.06, w - 0.02, h, 0.10, [0.05, 0.06, 0.07], 0, 0, 0);
  const nu = (it.variant % 4) * 0.25;
  B.panel('neon', 0, 1.80, 0.015, w - 0.08, h - 0.10, [1, 1, 1], 0, [nu, 0, nu + 0.25, 1]);
  B.panel('neon', 0, 1.80, -0.115, w - 0.08, h - 0.10, [1, 1, 1], PI, [nu + 0.25, 0, nu, 1]);
  B.box('metal', -w / 2, 1.80, 0, 0.055, h, 0.14, P.metal, 0, 0, 0);
  B.box('metal', w / 2, 1.80, 0, 0.055, h, 0.14, P.metal, 0, 0, 0);
  B.box('glow', 0, 0.46, 0, w * 0.62, 0.035, 0.03, [1.0, 0.30, 0.62], 0, 0, 0);
  B.bulb(0, 0.52, 0.02, [1.0, 0.34, 0.66], itPhase(it, 6), 0.10);
  B.pool(0, 0, 1.7, [1.0, 0.28, 0.60]);
};

BUILDERS.foodStall = function (B, it){
  const P = it.pal;
  const cart=[.69,.374,.146],ink=[.085,.093,.105],rim=[.68,.72,.76],cream=[.91,.867,.758];
  // 不锈钢工作台距地 97 cm。箱体落在轮轴上，锁扣、踢脚和轮毂随车架一起旋转。
  B.box('metal',0,.238,0,2.084,.085,1.039,P.metal2);
  B.box('solid',0,.583,0,2.111,.65,1.039,cart);
  B.box('metal',0,.937,0,2.259,.064,1.164,rim);
  for(const s of [-1,1]){
    B.box('solid',s*.452,.591,.528,.864,.474,.032,[.587,.292,.127]);
    B.box('metal',s*.149,.721,.554,.145,.025,.03,rim);
    B.cyl('metal',s*.685,.217,0,.034,1.19,P.metal2,8,0,PI/2);
    for(const t of [-1,1]){
      B.cyl('metal',s*.685,.217,t*.562,.217,.089,ink,16,0,PI/2);
      B.cyl('metal',s*.685,.217,t*.61,.151,.011,rim,16,0,PI/2);
      B.cyl('metal',s*.685,.217,t*.621,.119,.014,P.metal2,12,0,PI/2);
      B.cyl('metal',s*.685,.217,t*.643,.054,.038,rim,10,0,PI/2);
      B.cyl('metal',s*1.014,1.618,t*.479,.026,1.313,P.metal,8);
      B.box('metal',s*1.049,.58,t*.51,.038,.668,.039,rim);
    }
    B.box('metal',s*1.014,2.187,0,.045,.042,1.054,P.metal2);
    // 锅沿、锅盖、两只短把手。
    B.box('metal',-.374+s*.229,1.17,.11,.099,.041,.074,ink);
  }
  B.box('metal',-.374,1.018,.11,.546,.098,.439,P.metal2);
  B.cyl('metal',-.374,1.165,.11,.201,.197,rim,16);
  B.cyl('metal',-.374,1.256,.11,.22,.023,P.metal,16);
  B.sphere('metal',-.374,1.265,.11,.205,.052,.205,rim,1);
  B.cyl('solid',-.374,1.332,.11,.041,.049,ink,9);
  B.box('solid',.372,.987,.105,.64,.036,.394,P.wood);
  for(let i=0;i<3;i++){
    const x=.209+.166*i;
    B.cyl('solid',x,1.105,.04,.058,.207,[cream,[.727,.213,.08],[.815,.626,.152]][i],10);
    B.cyl('solid',x,1.221,.04,.048,.035,ink,10);
    B.cyl('metal',x,1.257,.04,.012,.041,rim,7);
  }
  for(let j=0;j<6;j++)B.cyl('solid',.469,1.019+.02*j,.31,.094,.027,cream,12);
  const stripes = [[0.86, 0.22, 0.18], [0.92, 0.89, 0.80]];
  for (let i = 0; i < 5; i++){
    B.box('solid',-.92+i*.46,2.287,0,.46,.054,1.42,stripes[i%2],0,.10,0);
    B.box('solid',-.92+i*.46,2.146,.692,.46,.131,.033,stripes[i%2]);
  }
  B.box('solid', 0, 2.18, -0.70, 2.25, 0.10, 0.10, P.metal2, 0, 0, 0);
  B.sign(-0.62, 1.76, -0.58, 0.78, 0.62, 6, [1, 1, 1], 0, 0);
  B.sign(0.62, 1.76, -0.58, 0.62, 0.52, 11, [1, 1, 1], 0, 0);
  B.box('glow', 0, 2.16, 0.62, 1.8, 0.04, 0.05, [1.0, 0.78, 0.40], 0, 0, 0);
  for (let i = 0; i < 4; i++) B.bulb(-0.78 + i * 0.52, 2.10, 0.62, [1.0, 0.72, 0.36], itPhase(it, i), 0.065);
  B.pool(0, 0, 2.2, [1.0, 0.66, 0.28]);
};

BUILDERS.cafeTable = function (B, it){
  const P = it.pal;
  const umbrella = itR(it, 2) > 0.52;
  B.cyl('metal', 0, 0.36, 0, 0.055, 0.72, P.metal2, 7);
  B.cyl('metal', 0, 0.03, 0, 0.28, 0.06, P.metal2, 9);
  B.cyl('solid', 0, 0.74, 0, 0.48, 0.06, P.wood, 12);
  B.cyl('solid', 0, 0.78, 0, 0.50, 0.015, [0.30, 0.22, 0.15], 12);
  const chairCol = itR(it, 5) > 0.5 ? P.metal : P.wood;
  for (let i = 0; i < 2; i++){
    const a = i * PI + itR(it, 9) * 0.4;
    const c=Math.cos(a),s=Math.sin(a),cx=c*.756,cz=s*.756;
    for(const side of [-1,1])for(const t of [-1,1]){
      const h=t>0?.817:.427;
      B.cyl('metal',cx+c*t*.159-s*side*.157,h/2,cz+s*t*.159+c*side*.157,.019,h,P.metal2,7);
    }
    B.box('solid',cx,.448,cz,.414,.048,.414,chairCol,-a);
    for(const y of [.654,.787])B.box('solid',cx+c*.168,y,cz+s*.168,.039,.102,.408,chairCol,-a);
    const mug=itR(it,3)>.5?[.832,.716,.534]:[.477,.577,.677];
    B.cyl('solid',.296*c,.843,.296*s,.046,.115,mug,12);
    B.cyl('solid',.296*c,.901,.296*s,.039,.004,[.205,.111,.093],10);
  }
  if (umbrella){
    B.cyl('metal', 0, 1.65, 0, 0.035, 1.9, P.metal, 6);
    B.cone('solid', 0, 2.42, 0, 1.18, 0.36, P.accent, 0, 0, 0);
    B.cyl('solid', 0, 2.24, 0, 0.10, 0.06, [0.90, 0.88, 0.80], 8);
    B.bulb(0, 2.16, 0, [1.0, 0.76, 0.46], itPhase(it, 4), 0.07);
  }
  B.pool(0, 0, umbrella ? 1.5 : 0.9, [1.0, 0.70, 0.34]);
};

BUILDERS.parkFence = function (B, it){
  const P = it.pal;
  const c = [0.12, 0.20, 0.15];
  for (const s of [-1, 1]){
    B.cyl('metal', s * 0.98, 0.45, 0, 0.045, 0.90, c, 6);
    B.sphere('metal', s * 0.98, 0.92, 0, 0.07, 0.08, 0.07, c, 0);
  }
  for (const y of [0.34, 0.72]){
    B.cyl('metal', 0, y, 0, 0.032, 1.96, c, 6, 0, 0, PI / 2);
  }
  for (let i = 0; i < 7; i++){
    B.box('metal', -0.84 + i * 0.28, 0.45, 0, 0.045, 0.82, 0.045, c, 0, 0, 0);
    B.cone('metal', -0.84 + i * 0.28, 0.89, 0, 0.055, 0.14, c, 0, 0, 0);
  }
  B.box('solid', 0, 0.04, 0, 2.0, 0.05, 0.28, [0.40, 0.39, 0.34], 0, 0, 0);
};

BUILDERS.playground = function (B, it){
  const P = it.pal;
  const red = [0.82, 0.20, 0.18], yellow = [0.92, 0.70, 0.18], blue = [0.15, 0.40, 0.68], green = [0.18, 0.58, 0.40];
  B.box('solid', 0, 0.025, 0, 2.96, 0.05, 2.96, [0.16, 0.22, 0.24], 0, 0, 0);
  /* 滑梯 */
  B.box('solid', -0.85, 0.10, 0.15, 1.35, 0.06, 1.35, [0.50, 0.20, 0.18], 0, 0, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]){
    B.cyl('metal', -0.85 + s * 0.48, 0.85, 0.15 + t * 0.48, 0.05, 1.7, blue, 6);
  }
  B.box('solid', -0.85, 1.60, 0.15, 1.0, 0.08, 1.0, yellow, 0, 0, 0);
  B.box('solid', -0.85, 1.86, 0.15, 1.0, 0.05, 1.0, red, 0, 0, 0);
  B.box('solid', -1.28, 1.10, -0.32, 0.06, 0.98, 0.72, [0.85, 0.85, 0.80], 0, 0, 0.10);
  B.box('solid', -0.05, 0.72, 0.62, 1.55, 0.08, 0.62, yellow, 0, 0, -0.46);
  B.box('solid', 0.70, 0.42, 0.90, 0.10, 0.52, 0.66, [0.85, 0.85, 0.80], 0, 0, -0.46);
  /* 秋千 */
  for (const z of [-1.05, 0.30]){
    B.cyl('metal', 1.15, 0.95, z, 0.055, 1.9, blue, 6);
    B.cyl('metal', 1.15, 1.86, z, 0.045, 1.55, blue, 6, 0, 0, PI / 2);
  }
  B.cyl('metal', 1.15, 1.92, -0.38, 0.05, 1.55, blue, 6, 0, 0, PI / 2);
  for (const s of [-1, 1]){
    B.box('metal', 1.15, 1.28, -0.38 + s * 0.30, 0.025, 0.78, 0.025, [0.72, 0.72, 0.68], 0, 0, 0);
    B.box('solid', 1.15, 0.86, -0.38 + s * 0.30, 0.34, 0.05, 0.16, red, 0, 0, 0);
  }
  /* 弹簧摇椅 */
  B.cyl('metal', 0.85, 0.26, 1.12, 0.07, 0.44, [0.55, 0.55, 0.52], 7);
  B.box('solid', 0.85, 0.56, 1.12, 0.55, 0.12, 0.28, green, 0, 0, 0);
  B.box('solid', 0.85, 0.74, 1.24, 0.48, 0.34, 0.05, green, 0, 0, 0);
  B.bulb(-0.85, 1.98, 0.15, [1.0, 0.86, 0.54], itPhase(it, 2), 0.08);
};

BUILDERS.constructionScaffold = function (B, it){
  const P = it.pal;
  const H = it.kind === 'industrial' ? 5.8 : 7.2;
  const green = [0.16, 0.36, 0.24];
  for (const x of [-1.78, -0.60, 0.60, 1.78]){
    for (const z of [-0.42, 0.42]){
      B.cyl('metal', x, H / 2, z, 0.045, H, P.metal, 6);
    }
  }
  for (let lvl = 0; lvl < 4; lvl++){
    const y = 1.75 + lvl * 1.7;
    for (const z of [-0.42, 0.42]){
      B.cyl('metal', 0, y, z, 0.035, 3.6, P.metal, 6, 0, 0, PI / 2);
    }
    B.box('solid', 0, y + 0.10, 0.10, 3.55, 0.07, 0.72, P.wood, 0, 0, 0);
  }
  for (let i = 0; i < 3; i++){
    const x = -1.4 + i * 1.4;
    B.box('metal', x, 2.6, 0.46, 0.055, 3.4, 0.055, P.metal, 0, 0, 0.62);
  }
  B.box('glass', 0, 4.6, 0.48, 3.3, 3.1, 0.02, green, 0, 0, 0);
  for (let i = 0; i < 4; i++){
    B.box('metal', -1.6 + i * 1.07, 4.6, 0.49, 0.035, 3.1, 0.035, [0.28, 0.30, 0.26], 0, 0, 0);
  }
  B.sign(-1.2, 1.25, 0.52, 0.72, 0.62, 10, [1, 1, 1], 0, 0);
  B.box('solid', 0.5, 1.0, 0.50, 1.2, 0.55, 0.10, [0.58, 0.46, 0.30], 0, 0, 0);
  B.box('metal', 1.55, H + 0.06, 0.42, 0.10, 0.12, 0.10, P.metal2, 0, 0, 0);
  B.sphere('glow', 1.55, H + 0.14, 0.42, 0.09, 0.09, 0.09, [1.0, 0.45, 0.10], 0);
  B.bulb(1.55, H + 0.16, 0.42, [1.0, 0.42, 0.10], itPhase(it, 1), 0.09);
};

BUILDERS.crane = function (B, it){
  const P = it.pal;
  const H = it.kind === 'waterfront' ? 10.2 : 8.8;
  const span = 6.4, depth = 2.10;
  const yellow = [0.86, 0.62, 0.12], dark = P.metal2;
  for (const s of [-1, 1]){
    for (const t of [-1, 1]){
      B.box('solid', s * span / 2, H / 2, t * depth / 2, 0.30, H, 0.30, yellow, 0, 0, 0);
      B.box('solid', s * span / 2, 0.35, t * depth / 2, 0.55, 0.70, 0.55, [0.26, 0.26, 0.24], 0, 0, 0);
      B.box('solid', s * span / 2, 3.2, t * depth / 2, 0.33, 0.30, 0.33, [0.10, 0.10, 0.09], 0, 0, 0);
      B.box('solid', s * span / 2, 6.4, t * depth / 2, 0.33, 0.30, 0.33, [0.10, 0.10, 0.09], 0, 0, 0);
    }
  }
  for (const t of [-1, 1]){
    B.box('solid', 0, H, t * depth / 2, span + 0.7, 0.46, 0.34, yellow, 0, 0, 0);
    B.box('solid', 0, H - 0.7, t * depth / 2, span + 0.3, 0.16, 0.20, [0.42, 0.40, 0.30], 0, 0, 0);
  }
  B.box('solid', 0, H + 0.30, 0, 7.1, 0.26, 0.55, yellow, 0, 0, 0);
  for (const s of [-1, 1]){
    B.box('metal', s * span / 2, H + 0.55, 0, 0.12, 0.55, 0.12, P.metal, 0, 0, 0);
  }
  B.box('solid', 0.9, H + 0.02, 0, 0.85, 0.48, 0.70, [0.20, 0.21, 0.20], 0, 0, 0);
  B.box('solid', 1.12, H + 0.06, 0.36, 0.32, 0.26, 0.03, [0.50, 0.68, 0.72], 0, 0, 0);
  B.box('metal', 0.9, H - 1.4, 0, 0.035, 2.8, 0.035, [0.10, 0.10, 0.10], 0, 0, 0);
  B.box('solid', 0.9, 5.35, 0, 0.32, 0.34, 0.24, [0.26, 0.24, 0.18], 0, 0, 0);
  B.box('metal', 0.9, 5.10, 0, 0.05, 0.18, 0.05, [0.10, 0.10, 0.10], 0, 0, 0);
  B.box('solid', 0.9, 3.75, 0, 1.9, 0.12, 0.55, yellow, 0, 0, 0);
  B.box('solid', 0.9, 2.62, 0, 1.75, 2.1, 0.42, [0.55, 0.18, 0.12], 0, 0, 0);
  for (let i = 0; i < 6; i++){
    B.box('solid', 0.10 + i * 0.27, 2.62, 0.22, 0.05, 2.0, 0.03, [0.45, 0.14, 0.10], 0, 0, 0);
  }
  B.sign(span / 2, 2.1, depth / 2 + 0.17, 0.62, 0.52, 10, [1, 1, 1], 0, 0);
  B.bulb(-span / 2, H + 0.72, 0, [1.0, 0.38, 0.10], itPhase(it, 1), 0.12);
  B.pool(0, 0, 4.2, [1.0, 0.62, 0.26]);
};

BUILDERS.container = function (B, it){
  const P = it.pal;
  const cols = [[0.55, 0.16, 0.13], [0.12, 0.28, 0.50], [0.16, 0.42, 0.30], [0.16, 0.44, 0.52], [0.62, 0.38, 0.14], [0.42, 0.18, 0.14]];
  const col = cols[it.variant % cols.length];
  const stack = itR(it, 2) > 0.62;
  const L = 5.8, Wd = 2.30, Ht = 2.55;
  const y0 = 0.03;
  function one(offY, k){
    const c = k ? shade(col, 0.86) : col;
    B.box('solid', 0, offY + Ht / 2, 0, L, Ht, Wd, c, 0, 0, 0);
    B.box('metal', 0, offY + 0.04, 0, L + 0.10, 0.16, Wd + 0.08, [0.18, 0.18, 0.16], 0, 0, 0);
    B.box('metal', 0, offY + Ht - 0.04, 0, L + 0.10, 0.16, Wd + 0.08, [0.18, 0.18, 0.16], 0, 0, 0);
    for (const s of [-1, 1]){
      B.box('metal', s * (L / 2 - 0.06), offY + Ht / 2, 0, 0.12, Ht + 0.1, 0.14, [0.20, 0.20, 0.18], 0, 0, 0);
      for (let i = 0; i < 9; i++){
        B.box('solid', -L / 2 + 0.42 + i * 0.61, offY + Ht / 2, s * (Wd / 2 + 0.015), 0.10, Ht - 0.26, 0.035, shade(col, 1.10), 0, 0, 0);
      }
    }
    /* 端门 */
    B.box('solid', L / 2 + 0.01, offY + Ht / 2, 0, 0.05, Ht - 0.20, Wd - 0.18, shade(col, 0.92), 0, 0, 0);
    B.box('metal', L / 2 + 0.035, offY + Ht / 2, 0, 0.035, Ht - 0.22, 0.05, [0.30, 0.30, 0.27], 0, 0, 0);
    for (const s of [-1, 1]){
      for (let i = 0; i < 2; i++){
        B.cyl('metal', L / 2 + 0.05, offY + 1.05 + i * 0.45, s * 0.45, 0.025, 0.44, [0.62, 0.60, 0.52], 5);
      }
    }
    /* 编号 / 标识 */
    B.box('solid', 0.8, offY + 1.65, Wd / 2 + 0.045, 1.05, 0.10, 0.012, [0.86, 0.86, 0.78], 0, 0, 0);
    B.box('solid', 0.8, offY + 1.45, Wd / 2 + 0.045, 0.65, 0.05, 0.012, [0.80, 0.80, 0.72], 0, 0, 0);
    for (let i = 0; i < 3; i++){
      B.box('solid', -1.9 + i * 0.7, offY + 0.55, Wd / 2 + 0.045, 0.34, 0.26, 0.012, [0.84, 0.82, 0.70], 0, 0, 0);
    }
  }
  one(y0, 0);
  if (stack) one(y0 + Ht + 0.02, 1);
  B.pool(0, 0, 2.1, [1.0, 0.56, 0.26]);
};

BUILDERS.barrel = function (B, it){
  const P = it.pal;
  const cols = [[0.16, 0.30, 0.48], [0.46, 0.20, 0.13], [0.68, 0.50, 0.10], [0.18, 0.32, 0.24]];
  const c = cols[it.variant % cols.length];
  const lying = itR(it, 3) > 0.68;
  if (lying){
    B.cyl('solid', 0, 0.34, 0, 0.34, 1.05, c, 10, 0, PI / 2);
    for (const s of [-1, 1]){
      B.cyl('metal', 0, 0.34, s * 0.30, 0.355, 0.05, [0.36, 0.34, 0.28], 10, 0, PI / 2);
    }
    B.cyl('solid', 0, 0.34, 0.535, 0.36, 0.03, [0.28, 0.26, 0.22], 10, 0, PI / 2);
  } else {
    B.cyl('solid', 0, 0.54, 0, 0.33, 1.06, c, 10);
    B.cyl('metal', 0, 0.24, 0, 0.352, 0.05, [0.34, 0.33, 0.28], 10);
    B.cyl('metal', 0, 0.84, 0, 0.352, 0.05, [0.34, 0.33, 0.28], 10);
    B.cyl('solid', 0, 1.08, 0, 0.31, 0.035, [0.28, 0.27, 0.23], 10);
    B.cyl('metal', 0.10, 1.09, 0.06, 0.06, 0.04, [0.58, 0.56, 0.50], 7);
    B.box('solid', 0, 0.55, 0.335, 0.34, 0.24, 0.012, [0.82, 0.78, 0.58], 0, 0, 0);
  }
};

BUILDERS.pallet = function (B, it){
  const P = it.pal;
  const wood = [0.52, 0.40, 0.24];
  const stack = 1 + (itR(it, 2) > 0.55 ? 1 : 0);
  for (let k = 0; k < stack; k++){
    const y0 = 0.03 + k * 0.15;
    for (let i = 0; i < 3; i++) B.box('solid', -0.72 + i * 0.72, y0 + 0.035, 0, 0.14, 0.07, 1.08, shade(wood, 0.88), 0, 0, 0);
    for (let i = 0; i < 5; i++) B.box('solid', 0, y0 + 0.095, -0.44 + i * 0.22, 1.72, 0.035, 0.14, wood, 0, 0, 0);
    for (const s of [-1, 1]) B.box('solid', s * 0.78, y0 + 0.07, 0, 0.06, 0.10, 1.02, shade(wood, 0.80), 0, 0, 0);
  }
  const yTop = 0.03 + stack * 0.15;
  const cargo = itR(it, 4);
  if (cargo > 0.45){
    const h = 0.55 + cargo * 0.35;
    B.box('solid', 0, yTop + h / 2, 0, 1.35, h, 0.95, [0.55, 0.45, 0.31], 0, 0, 0);
    B.box('solid', 0, yTop + h / 2, 0.48, 1.30, h * 0.92, 0.02, [0.48, 0.39, 0.27], 0, 0, 0);
    B.box('solid', 0, yTop + h - 0.02, 0, 0.22, 0.02, 0.98, [0.82, 0.78, 0.60], 0, 0, 0);
  } else {
    B.cyl('metal', 0.2, yTop + 0.30, 0, 0.29, 0.58, [0.30, 0.34, 0.38], 10);
    B.cyl('metal', -0.35, yTop + 0.26, 0.2, 0.24, 0.50, [0.34, 0.30, 0.22], 10);
  }
};

BUILDERS.railCar = function (B, it){
  const P = it.pal;
  const L = 7.6;
  B.box('solid', 0, 0.015, 0, L + 0.4, 0.03, 2.05, [0.16, 0.15, 0.13], 0, 0, 0);
  for (const s of [-1, 1]){
    B.box('metal', 0, 0.07, s * 0.55, L + 0.4, 0.07, 0.09, [0.34, 0.33, 0.30], 0, 0, 0);
  }
  for (let i = 0; i < 10; i++){
    B.box('solid', -L / 2 + 0.3 + i * 0.80, 0.045, 0, 0.24, 0.05, 1.9, [0.27, 0.22, 0.16], 0, 0, 0);
  }
  const tank = itR(it, 2) > 0.55;
  const bodyCol = itR(it, 3) > 0.5 ? [0.42, 0.16, 0.12] : [0.20, 0.26, 0.32];
  if (tank){
    B.cyl('solid', 0, 1.55, 0, 1.05, 6.5, [0.50, 0.52, 0.52], 12, 0, 0, PI / 2);
    B.sphere('solid', 0, 1.55, 0, 0.02, 0.02, 0.02, [0.4, 0.4, 0.4], 0);
    B.box('solid', 0, 0.55, 0, 6.3, 0.22, 1.8, [0.22, 0.22, 0.20], 0, 0, 0);
    B.cyl('solid', 0, 2.55, 0, 0.30, 0.20, [0.46, 0.48, 0.48], 9);
    B.box('metal', 1.6, 1.55, 1.02, 0.05, 1.0, 0.05, [0.30, 0.30, 0.28], 0, 0, 0);
    for (let i = 0; i < 5; i++) B.box('metal', 1.6, 1.1 + i * 0.20, 1.02, 0.28, 0.03, 0.03, [0.30, 0.30, 0.28], 0, 0, 0);
  } else {
    B.box('solid', 0, 1.72, 0, 6.5, 2.55, 2.35, bodyCol, 0, 0, 0);
    B.box('metal', 0, 0.42, 0, 6.6, 0.18, 2.0, [0.18, 0.18, 0.17], 0, 0, 0);
    for (let i = 0; i < 8; i++){
      B.box('solid', -3.0 + i * 0.86, 1.72, 1.185, 0.08, 2.35, 0.03, shade(bodyCol, 1.12), 0, 0, 0);
    }
    B.box('solid', 1.2, 1.55, 1.20, 1.75, 1.85, 0.04, shade(bodyCol, 0.88), 0, 0, 0);
    B.box('metal', 0, 2.30, 1.22, 1.85, 0.06, 0.04, [0.30, 0.30, 0.27], 0, 0, 0);
    B.box('solid', -2.6, 2.95, 0, 0.55, 0.20, 0.55, [0.34, 0.32, 0.28], 0, 0, 0);
  }
  for (const s of [-1, 1]){
    for (const t of [-1, 1]){
      B.cyl('metal', s * 2.5, 0.36, t * 0.55, 0.30, 0.14, [0.12, 0.12, 0.12], 9, 0, PI / 2);
    }
    B.box('metal', s * 3.55, 0.52, 0, 0.30, 0.18, 0.42, [0.20, 0.20, 0.18], 0, 0, 0);
  }
};

BUILDERS.pipeRack = function (B, it){
  const P = it.pal;
  const L = 4.7;
  const c = [0.36, 0.37, 0.34];
  for (const s of [-1, 1]){
    for (const t of [-1, 1]){
      B.box('metal', s * L / 2, 1.60, t * 0.80, 0.14, 3.2, 0.14, c, 0, 0, 0);
      B.box('solid', s * L / 2, 0.14, t * 0.80, 0.34, 0.28, 0.34, [0.42, 0.40, 0.34], 0, 0, 0);
    }
    B.box('metal', s * L / 2, 2.72, 0, 0.16, 0.16, 1.8, c, 0, 0, 0);
    B.box('metal', s * L / 2, 1.55, 0, 0.12, 0.12, 1.8, c, 0, 0, 0);
  }
  const pipes = [
    { y: 2.30, z: -0.42, r: 0.22, c: [0.46, 0.48, 0.48] },
    { y: 2.28, z: 0.24, r: 0.18, c: [0.58, 0.42, 0.22] },
    { y: 1.86, z: 0.60, r: 0.14, c: [0.30, 0.42, 0.34] }
  ];
  for (const p of pipes){
    B.cyl('metal', 0, p.y, p.z, p.r, L + 0.4, p.c, 12, 0, 0, PI / 2);
    for (const s of [-1, 1]){
      B.cyl('metal', s * (L / 2 - 0.05), p.y, p.z, p.r + 0.045, 0.10, [0.30, 0.30, 0.27], 12, 0, 0, PI / 2);
      B.box('metal', s * (L / 2 - 0.05), p.y + p.r * 0.8, p.z, 0.10, 0.10, 0.28, [0.34, 0.34, 0.30], 0, 0, 0);
    }
  }
  B.torus('solid', 0.6, 2.30 + 0.28, -0.42, 0.28, [0.68, 0.18, 0.14], 0, PI / 2, 0);
  B.sign(-L / 2, 1.1, 0.86, 0.44, 0.52, 10, [1, 1, 1], 0, 0);
};

BUILDERS.siloPipe = function (B, it){
  const P = it.pal;
  const H = 6.4;
  const c = [0.62, 0.62, 0.58];
  for (const s of [-1, 1]){
    for (const t of [-1, 1]){
      B.box('metal', s * 0.72, 0.55, t * 0.72, 0.14, 1.1, 0.14, [0.34, 0.34, 0.31], 0, 0, 0);
      B.box('solid', s * 0.72, 0.08, t * 0.72, 0.34, 0.16, 0.34, [0.30, 0.30, 0.27], 0, 0, 0);
    }
  }
  B.cyl('solid', 0, 1.15, 0, 0.92, 0.90, c, 14);
  B.cone('solid', 0, 0.78, 0, 1.02, 0.72, c, 0, PI, 0);
  B.cyl('solid', 0, H / 2 + 0.55, 0, 1.18, H, c, 14);
  B.cyl('solid', 0, H + 0.58, 0, 1.22, 0.12, [0.46, 0.47, 0.44], 14);
  B.sphere('solid', 0, H + 0.72, 0, 1.10, 0.30, 1.10, [0.54, 0.55, 0.52], 0);
  B.cyl('solid', 0, H * 0.70, 0, 1.19, 0.14, [0.72, 0.56, 0.16], 14);
  B.cyl('solid', 0, H * 0.40, 0, 1.19, 0.10, [0.22, 0.22, 0.20], 14);
  for (let i = 0; i < 6; i++) B.box('solid', 0, 2.0 + i * 0.72, 1.20, 1.2, 0.10, 0.035, [0.55, 0.55, 0.50], 0, 0, 0);
  B.box('metal', 0, 2.0, 1.24, 0.05, 4.4, 0.05, [0.30, 0.30, 0.28], 0, 0, 0);
  B.box('metal', -0.55, 2.0, 1.24, 0.05, 4.4, 0.05, [0.30, 0.30, 0.28], 0, 0, 0);
  for (let i = 0; i < 12; i++) B.box('metal', -0.275, 1.95 + i * 0.36, 1.24, 0.60, 0.035, 0.035, [0.34, 0.34, 0.30], 0, 0, 0);
  /* 出料管 */
  B.cyl('metal', 1.32, 3.4, 0.25, 0.18, 5.8, [0.46, 0.42, 0.34], 10);
  B.cyl('metal', 1.32, 0.70, 0.78, 0.18, 1.4, [0.46, 0.42, 0.34], 10, 0, PI / 2);
  B.sphere('metal', 1.32, 0.70, 0.25, 0.24, 0.24, 0.24, [0.42, 0.40, 0.32], 0);
  B.torus('solid', 1.32, 1.65, 0.25, 0.30, [0.62, 0.18, 0.12], 0, PI / 2, 0);
  B.sign(0, 1.45, 1.31, 0.62, 0.58, 10, [1, 1, 1], 0, 0);
};

BUILDERS.parkingMeter = function (B, it){
  const P = it.pal;
  B.cyl('metal', 0, 0.55, 0, 0.045, 1.10, P.metal2, 7);
  B.box('solid', 0, 1.30, 0, 0.26, 0.50, 0.24, [0.32, 0.34, 0.36], 0, 0, 0);
  B.box('solid', 0, 1.57, 0, 0.30, 0.08, 0.28, [0.22, 0.23, 0.24], 0, 0, 0);
  B.box('glow', 0, 1.42, 0.125, 0.16, 0.10, 0.01, [0.35, 0.85, 0.60], 0, 0, 0);
  B.box('solid', 0, 1.20, 0.125, 0.12, 0.18, 0.02, [0.12, 0.12, 0.12], 0, 0, 0);
  B.cyl('metal', 0.16, 1.20, 0, 0.035, 0.10, [0.58, 0.58, 0.50], 6, 0, 0, PI / 2);
  B.sphere('glow', 0, 1.62, 0, 0.06, 0.04, 0.06, [0.30, 0.80, 0.95], 0);
};

BUILDERS.wayfinding = function (B, it){
  const P = it.pal;
  B.box('solid', 0, 0.06, 0, 0.94, 0.12, 0.52, [0.22, 0.22, 0.21], 0, 0, 0);
  for (const s of [-1, 1]) B.cyl('metal', s * 0.38, 1.20, 0, 0.055, 2.4, P.metal2, 7);
  B.box('solid', 0, 1.34, 0, 0.88, 1.62, 0.22, P.metal2, 0, 0, 0);
  B.sign(0, 1.36, 0.125, 0.72, 1.38, 1, [1, 1, 1], 0, 0);
  B.sign(0, 1.36, -0.125, 0.72, 1.38, 1, [1, 1, 1], PI, 0);
  B.box('solid', 0, 2.25, 0, 0.96, 0.26, 0.30, P.accent, 0, 0, 0);
  for(const s of [-1,1])B.sign(0,2.25,s*.155,.82,.244,P.plate||7,[1,1,1],s>0?0:PI,0);
  B.box('solid', 0, 2.48, 0, 1.02, 0.08, 0.44, P.metal, 0, 0, 0);
  B.box('glow', 0, 2.40, 0.24, 0.66, 0.025, 0.02, [1.0, 0.88, 0.60], 0, 0, 0);
  B.bulb(0, 2.38, 0.30, [1.0, 0.82, 0.52], itPhase(it, 2), 0.07);
  B.pool(0, 0, 1.2, [1.0, 0.82, 0.44]);
};

BUILDERS.taxiStand = function (B, it){
  const P = it.pal;
  const yellow = [0.92, 0.70, 0.16];
  B.box('solid', 0, 0.015, 0, 2.0, 0.025, 0.30, [0.82, 0.62, 0.12], 0, 0, 0);
  B.cyl('metal', -0.70, 1.30, 0, 0.055, 2.6, P.metal2, 7);
  B.box('solid', -0.70, 2.42, 0, 0.86, 0.62, 0.10, yellow, 0, 0, 0);
  B.sign(-0.70, 2.42, 0.055, 0.76, 0.54, 2, [1, 1, 1], 0, 0);
  B.sphere('glow', -0.70, 2.80, 0, 0.07, 0.07, 0.07, [1.0, 0.82, 0.28], 0);
  for (const s of [-1, 1]){
    B.cyl('metal', 0.30 + s * 0.42, 0.55, -0.12, 0.035, 1.10, P.metal2, 6);
    B.cyl('metal', 0.30 + s * 0.42, 1.10, -0.12, 0.035, 0.90, P.metal2, 6, 0, 0, PI / 2);
  }
  B.box('metal', 0.30, 1.08, -0.12, 1.0, 0.10, 0.10, P.metal, 0, 0, 0);
  B.box('solid', 0.30, 0.46, -0.30, 1.15, 0.09, 0.46, P.wood, 0, 0, 0);
  B.box('metal', -0.20, 0.24, -0.30, 0.07, 0.48, 0.40, P.metal2, 0, 0, 0);
  B.box('metal', 0.80, 0.24, -0.30, 0.07, 0.48, 0.40, P.metal2, 0, 0, 0);
  B.box('solid', 1.28, 0.72, 0.10, 0.10, 1.42, 0.10, yellow, 0, 0, 0);
  B.sign(1.28, 1.30, 0.10, 0.42, 0.42, 2, [1, 1, 1], PI / 2, 0);
  B.pool(0, 0, 1.8, [1.0, 0.72, 0.28]);
};

BUILDERS.sculpture = function (B, it){
  const P = it.pal;
  const v = it.variant % 3;
  const bronze = [0.46, 0.33, 0.18];
  const stone = [0.68, 0.65, 0.58];
  B.box('solid', 0, 0.18, 0, 1.42, 0.36, 1.42, stone, 0, 0, 0);
  B.box('solid', 0, 0.39, 0, 1.20, 0.10, 1.20, [0.56, 0.55, 0.50], 0, 0, 0);
  if (v === 0){
    B.torus('solid', 0, 1.30, 0, 0.62, bronze, 0, 0, 0.15);
    B.torus('solid', 0, 1.78, 0, 0.48, shade(0x75542c, 1.1), 0, PI / 2, 0.2);
    B.torus('solid', 0, 2.20, 0, 0.34, bronze, 0, 0, -0.4);
    B.cyl('metal', 0, 2.70, 0, 0.07, 0.90, bronze, 7);
    B.sphere('solid', 0, 3.18, 0, 0.16, 0.16, 0.16, bronze, 0);
  } else if (v === 1){
    B.box('solid', 0, 1.25, 0, 0.78, 1.60, 0.78, [0.78, 0.76, 0.70], 0, 0, 0);
    B.box('solid', 0, 2.15, 0, 0.60, 0.35, 0.60, stone, 0, 0, 0);
    B.cone('solid', 0, 3.02, 0, 0.45, 1.40, [0.54, 0.56, 0.54], 8);
    B.sphere('glow', 0, 3.80, 0, 0.10, 0.10, 0.10, [1.0, 0.82, 0.42], 0);
  } else {
    B.torus('solid', 0, 1.65, 0, 0.90, [0.34, 0.36, 0.34], -0.30, 0, PI / 2);
    B.sphere('solid', 0, 2.55, 0, 0.48, 0.48, 0.48, bronze, 1);
    B.cyl('metal', 0.55, 1.00, 0.25, 0.08, 0.80, [0.40, 0.42, 0.40], 7, 0, 0, -0.3);
    B.sphere('solid', -0.55, 1.10, -0.20, 0.26, 0.26, 0.26, stone, 1);
  }
  B.sphere('glow', 0, 0.46, 0, 0.10, 0.06, 0.10, [1.0, 0.78, 0.42], 0);
  B.bulb(0, 0.58, 0, [1.0, 0.74, 0.38], itPhase(it, 3), 0.11);
  B.pool(0, 0, 1.8, [1.0, 0.66, 0.30]);
};

BUILDERS.trafficCone = function (B, it){
  B.box('solid', 0, 0.035, 0, 0.48, 0.07, 0.48, [0.12, 0.12, 0.11], 0, 0, 0);
  B.cone('solid', 0, 0.36, 0, 0.22, 0.62, [0.92, 0.30, 0.08], 0, 0, 0);
  B.cyl('solid', 0, 0.40, 0, 0.155, 0.095, [0.94, 0.92, 0.84], 10);
  B.cyl('solid', 0, 0.24, 0, 0.19, 0.055, [0.94, 0.92, 0.84], 10);
  B.box('solid', 0, 0.68, 0, 0.10, 0.04, 0.10, [0.96, 0.48, 0.12], 0, 0, 0);
};

BUILDERS.parcelLocker = function (B, it){
  const P = it.pal;
  const body = itR(it, 2) > 0.5 ? [0.86, 0.52, 0.10] : [0.10, 0.32, 0.52];
  const door = [0.22, 0.24, 0.26];
  B.box('solid', 0, 0.07, 0, 1.98, 0.14, 0.82, [0.12, 0.12, 0.11], 0, 0, 0);
  B.box('solid', 0, 1.02, 0, 1.92, 1.92, 0.72, body, 0, 0, 0);
  B.box('metal', 0, 2.02, 0, 2.02, 0.08, 0.82, P.metal2, 0, 0, 0);
  for (let r = 0; r < 3; r++){
    for (let c = 0; c < 3; c++){
      const x = -0.62 + c * 0.62, y = 0.40 + r * 0.52;
      B.box('solid', x, y, 0.368, 0.52, 0.44, 0.03, door, 0, 0, 0);
      B.box('metal', x + 0.18, y, 0.392, 0.10, 0.02, 0.025, [0.62, 0.62, 0.56], 0, 0, 0);
      B.box('glow', x, y + 0.10, 0.386, 0.30, 0.018, 0.01, [0.25, 0.90, 0.65], 0, 0, 0);
      B.box('solid', x, y - 0.10, 0.386, 0.24, 0.012, 0.01, [0.74, 0.74, 0.66], 0, 0, 0);
    }
  }
  B.box('glow', 0, 1.72, 0.395, 0.34, 0.14, 0.02, [0.30, 0.78, 1.0], 0, 0, 0);
  B.box('solid', 0.52, 1.70, 0.395, 0.18, 0.18, 0.02, [0.08, 0.09, 0.10], 0, 0, 0);
  B.sign(0, 1.96, 0.38, 0.86, 0.20, 7, [1, 1, 1], 0, 0);
  B.box('glow', 0, 2.09, 0.10, 1.5, 0.03, 0.04, [1.0, 0.88, 0.56], 0, 0, 0);
  B.bulb(0, 2.10, 0.20, [1.0, 0.82, 0.46], itPhase(it, 3), 0.07);
  B.pool(0, 0, 1.4, [1.0, 0.68, 0.32]);
};

BUILDERS.utilityCabinet = function (B, it){
  const P = it.pal;
  const body = [0.32, 0.34, 0.32];
  B.box('metal', 0, 0.04, 0, 0.86, 0.08, 0.66, P.metal2, 0, 0, 0);
  B.box('solid', 0, 0.76, 0, 0.80, 1.42, 0.58, body, 0, 0, 0);
  B.box('metal', 0, 1.50, 0, 0.86, 0.08, 0.64, P.metal, 0, 0, 0);
  B.box('solid', 0, 0.76, 0.30, 0.70, 1.26, 0.03, [0.26, 0.28, 0.27], 0, 0, 0);
  for (let i = 0; i < 5; i++){
    B.box('solid', 0, 0.42 + i * 0.11, 0.318, 0.34, 0.025, 0.012, [0.10, 0.11, 0.10], 0, 0, 0);
  }
  B.sign(0, 1.22, 0.323, 0.34, 0.26, 10, [1, 1, 1], 0, 0);
  B.cyl('metal', 0.22, 0.92, 0.33, 0.07, 0.06, [0.62, 0.56, 0.30], 8, 0, PI / 2);
  B.box('glow', -0.22, 1.42, 0.322, 0.08, 0.05, 0.01, [0.30, 0.90, 0.50], 0, 0, 0);
  B.box('solid', 0.32, 0.20, 0.32, 0.18, 0.24, 0.02, [0.66, 0.62, 0.42], 0, 0, 0);
};

BUILDERS.drawerUnit = function (B, it){
  const P = it.pal;
  const body = [0.30, 0.32, 0.30];
  B.box('metal', 0, 0.04, 0, 0.82, 0.08, 0.60, P.metal2, 0, 0, 0);
  B.box('solid', 0, 0.62, 0, 0.78, 1.18, 0.54, body, 0, 0, 0);
  B.box('metal', 0, 1.24, 0, 0.84, 0.06, 0.60, P.metal, 0, 0, 0);
  for (let i = 0; i < 4; i++){
    const y = 0.24 + i * 0.25;
    B.box('solid', 0, y, 0.278, 0.68, 0.21, 0.03, [0.36, 0.38, 0.35], 0, 0, 0);
    B.box('metal', 0, y, 0.300, 0.30, 0.035, 0.03, [0.64, 0.62, 0.50], 0, 0, 0);
    B.box('solid', 0.26, y + 0.07, 0.302, 0.10, 0.035, 0.012, [0.72, 0.68, 0.42], 0, 0, 0);
  }
  B.sign(0, 1.04, 0.303, 0.28, 0.20, 10, [1, 1, 1], 0, 0);
  B.cyl('metal', 0.28, 0.60, 0.292, 0.05, 0.05, [0.60, 0.56, 0.32], 8, 0, PI / 2);
  B.box('glow', -0.24, 1.16, 0.303, 0.07, 0.045, 0.01, [0.30, 0.90, 0.50], 0, 0, 0);
};

/* =========================================================
   1.2.0 配套小物
   ---------------------------------------------------------
   共同口径：矮、轮廓清楚、带一盏小灯。设计上按 1 格≈1m，
   最大高度都低于常规桥下净空（deckY 4.65 → 允许 3.65m）。
   ========================================================= */

BUILDERS.stallTable = function (B, it){
  const P = it.pal, metal = P.metal2;
  const top = itR(it, 1) > 0.5 ? [0.70, 0.53, 0.29] : [0.58, 0.42, 0.23];
  B.box('solid', 0, 0.70, 0, 0.94, 0.07, 0.64, top, 0, 0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]){
    B.box('metal', sx * 0.36, 0.35, sz * 0.24, 0.05, 0.70, 0.05, metal, 0, 0, 0);
  }
  for (const s of [-1, 1]){
    B.cyl('metal', s * 0.68, 0.24, 0, 0.04, 0.48, metal, 6);
    B.cyl('solid', s * 0.68, 0.50, 0, 0.20, 0.06, P.wood, 9);
  }
  B.cyl('solid', -0.17, 0.77, 0.10, 0.15, 0.05, [0.86, 0.80, 0.66], 10);
  B.cyl('solid', 0.17, 0.77, -0.12, 0.12, 0.04, [0.78, 0.42, 0.22], 9);
  B.cyl('metal', 0.37, 0.86, -0.20, 0.02, 0.28, metal, 5);
  B.sphere('glow', 0.37, 1.02, -0.20, 0.075, 0.09, 0.075, [1.0, 0.66, 0.30], 0);
  B.bulb(0.37, 1.02, -0.20, [1.0, 0.72, 0.36], itPhase(it, 2), 0.07);
  B.pool(0, 0, 1.25, [1.0, 0.62, 0.28]);
};

BUILDERS.stringLight = function (B, it){
  const P = it.pal, metal = P.metal2;
  B.cyl('metal', 0, 0.10, 0, 0.22, 0.20, metal, 8);
  B.cyl('metal', 0, 1.80, 0, 0.06, 3.60, metal, 7);
  B.box('metal', 0, 3.52, 0, 1.90, 0.06, 0.06, metal, 0, 0, 0);
  B.sign(0, 3.28, 0.05, 0.42, 0.24, 4, [1, 1, 1], 0, 0);
  const N = 7;
  for (let i = 0; i < N; i++){
    const t = i / (N - 1), x = -1.70 + t * 3.40;
    const sag = Math.sin(t * PI) * 0.34;
    B.sphere('glow', x, 3.46 - sag, 0, 0.065, 0.075, 0.065, i % 2 ? [1.0, 0.62, 0.26] : [1.0, 0.84, 0.46], 0);
    B.bulb(x, 3.46 - sag, 0, [1.0, 0.74, 0.34], itPhase(it, i), 0.055);
  }
  B.box('glow', 0, 3.56, 0, 1.70, 0.018, 0.018, [1.0, 0.62, 0.25], 0, 0, 0);
  B.pool(0, 0, 2.60, [1.0, 0.60, 0.24]);
};

BUILDERS.crate = function (B, it){
  const P = it.pal;
  const wood = [0.62, 0.46, 0.26], dark = [0.36, 0.26, 0.14], s = 0.62;
  B.box('solid', 0, 0.30, 0, s, 0.58, s, wood, 0, 0, 0);
  for (const y of [0.12, 0.30, 0.48]){
    for (const face of [-1, 1]){
      B.box('solid', 0, y, face * (s / 2 + 0.012), s + 0.01, 0.06, 0.02, dark, 0, 0, 0);
      B.box('solid', face * (s / 2 + 0.012), y, 0, 0.02, 0.06, s + 0.01, dark, 0, 0, 0);
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]){
    B.box('metal', sx * (s / 2 - 0.02), 0.30, sz * (s / 2 - 0.02), 0.05, 0.64, 0.05, P.metal2, 0, 0, 0);
  }
  B.box('solid', 0, 0.34, s / 2 + 0.025, 0.26, 0.16, 0.01, [0.80, 0.72, 0.54], 0, 0, 0);
  if (itR(it, 3) > 0.55){
    B.box('solid', 0.10, 0.72, 0.04, 0.38, 0.28, 0.38, [0.50, 0.36, 0.20], 0, 0, 0);
    B.box('solid', 0.10, 0.81, 0.04, 0.40, 0.04, 0.40, dark, 0, 0, 0);
  }
};

BUILDERS.gardenLamp = function (B, it){
  const P = it.pal;
  B.cyl('metal', 0, 0.06, 0, 0.16, 0.12, P.metal2, 8);
  B.cyl('metal', 0, 0.72, 0, 0.045, 1.44, P.metal2, 7);
  B.cyl('metal', 0, 1.46, 0, 0.13, 0.08, P.metal, 8);
  B.sphere('glow', 0, 1.56, 0, 0.14, 0.16, 0.14, [1.0, 0.86, 0.58], 0);
  B.sphere('solid', 0, 1.71, 0, 0.16, 0.05, 0.16, P.metal, 0);
  B.bulb(0, 1.56, 0, [1.0, 0.80, 0.46], itPhase(it, 1), 0.10);
  B.pool(0, 0, 1.70, [1.0, 0.72, 0.34]);
};

BUILDERS.drinkingFountain = function (B, it){
  const P = it.pal, stone = [0.70, 0.70, 0.66];
  B.cyl('solid', 0, 0.12, 0, 0.34, 0.24, stone, 10);
  B.cyl('solid', 0, 0.44, 0, 0.26, 0.44, stone, 10);
  B.cyl('solid', 0, 0.68, 0, 0.32, 0.07, [0.56, 0.58, 0.55], 10);
  B.cyl('metal', 0, 0.78, 0, 0.10, 0.14, P.metal, 8);
  B.sphere('solid', 0, 0.86, 0, 0.12, 0.08, 0.12, P.metal, 0);
  B.cyl('glow', 0, 0.98, 0.12, 0.025, 0.18, [0.55, 0.85, 1.0], 5);
  B.cyl('glow', 0, 0.72, 0.16, 0.10, 0.012, [0.45, 0.75, 0.95], 9);
  B.bulb(0, 1.06, 0.12, [0.60, 0.90, 1.0], itPhase(it, 2), 0.05);
  B.pool(0, 0, 0.90, [0.40, 0.70, 0.95]);
};

BUILDERS.courtBench = function (B, it){
  const P = it.pal;
  const col = itR(it, 1) > 0.5 ? P.accent : [0.16, 0.34, 0.62];
  for (let i = 0; i < 3; i++){
    B.box('solid', 0, 0.42, -0.16 + i * 0.16, 1.90, 0.06, 0.13, P.wood, 0, 0, 0);
  }
  for (let i = 0; i < 2; i++){
    B.box('solid', 0, 0.62 + i * 0.18, -0.30 - i * 0.04, 1.90, 0.12, 0.05, col, 0, 0.10, 0);
  }
  for (const s of [-1, 1]){
    B.box('metal', s * 0.78, 0.22, 0, 0.07, 0.44, 0.50, P.metal2, 0, 0, 0);
    B.box('metal', s * 0.78, 0.62, -0.34, 0.07, 0.50, 0.07, P.metal2, 0, 0.10, 0);
  }
  B.box('solid', -0.55, 0.52, 0.02, 0.22, 0.12, 0.14, [0.82, 0.32, 0.20], 0, 0, 0);
  B.cyl('solid', 0.55, 0.54, 0.05, 0.05, 0.20, [0.35, 0.62, 0.30], 7);
  B.box('metal', 0.0, 0.72, -0.48, 0.04, 0.44, 0.04, P.metal2, 0, 0, 0);
  B.sign(0, 0.95, -0.48, 0.50, 0.28, 5, [1, 1, 1], 0, 0);
};

BUILDERS.waterBucket = function (B, it){
  B.cyl('solid', 0, 0.20, 0, 0.20, 0.38, [0.20, 0.34, 0.52], 9);
  B.cyl('metal', 0, 0.40, 0, 0.21, 0.03, [0.55, 0.60, 0.62], 10);
  B.cyl('glow', 0, 0.395, 0, 0.165, 0.012, [0.40, 0.72, 0.95], 9);
  for (let i = 0; i < 3; i++){
    const a = i / 3 * PI * 2;
    B.cyl('solid', Math.cos(a) * 0.32, 0.13, Math.sin(a) * 0.32, 0.055, 0.26,
      i % 2 ? [0.30, 0.55, 0.30] : [0.55, 0.55, 0.58], 7);
  }
};

BUILDERS.ball = function (B, it){
  const basket = itR(it, 1) > 0.40;
  const col = basket ? [0.88, 0.40, 0.14] : [0.78, 0.86, 0.22];
  const r = basket ? 0.19 : 0.11;
  B.sphere('solid', 0, r + 0.02, 0, r, r, r, col, 1);
  if (basket){
    B.torus('solid', 0, r + 0.02, 0, r * 0.98, [0.12, 0.08, 0.05], 0, PI / 2, 0);
    B.torus('solid', 0, r + 0.02, 0, r * 0.98, [0.12, 0.08, 0.05], 0, 0, 0);
  }
  B.sphere('solid', 0.42, 0.13, 0.18, 0.12, 0.12, 0.12, basket ? [0.80, 0.84, 0.24] : [0.86, 0.86, 0.80], 0);
};

BUILDERS.lotLamp = function (B, it){
  const P = it.pal, H = 5.4;
  B.cyl('metal', 0, 0.14, 0, 0.26, 0.28, P.metal2, 8);
  B.cyl('metal', 0, H / 2, 0, 0.075, H, P.metal, 7);
  B.box('metal', 0, H - 0.10, 0.38, 0.16, 0.10, 0.85, P.metal2, 0, 0, 0);
  B.box('metal', 0, H - 0.20, 0.78, 0.76, 0.10, 0.44, P.metal2, 0, 0, 0);
  B.box('glow', 0, H - 0.27, 0.78, 0.62, 0.04, 0.34, [1.0, 0.86, 0.60], 0, 0, 0);
  B.bulb(0, H - 0.34, 0.78, [1.0, 0.84, 0.54], itPhase(it, 1), 0.16);
  B.box('metal', 0, H - 1.65, 0.08, 0.05, 0.80, 0.05, P.metal2, 0, 0, 0);
  B.sign(0, H - 1.25, 0.10, 0.44, 0.44, 5, [1, 1, 1], 0, 0);
  B.pool(0, 0, 3.20, [1.0, 0.70, 0.34]);
};

BUILDERS.hoarding = function (B, it){
  const P = it.pal;
  const W = 2.9, H = 2.3;
  const panel = itR(it, 2) > 0.5 ? [0.10, 0.34, 0.46] : [0.42, 0.44, 0.40];
  for (const s of [-1, 1]){
    B.box('metal', s * (W / 2 - 0.05), H / 2, 0, 0.09, H, 0.10, P.metal2, 0, 0, 0);
  }
  B.box('solid', 0, H / 2, 0, W, H, 0.07, panel, 0, 0, 0);
  for (let i = 0; i < 6; i++){
    B.box('solid', -W / 2 + 0.28 + i * 0.47, H / 2, 0.045, 0.04, H - 0.10, 0.02, shade(panel, 1.18), 0, 0, 0);
  }
  for (let i = 0; i < 5; i++){
    B.box('solid', -W / 2 + 0.32 + i * 0.58, 0.30, 0.06, 0.30, 0.16, 0.02,
      i % 2 ? [0.92, 0.72, 0.16] : [0.10, 0.10, 0.10], 0, 0, 0.5);
  }
  B.sign(-0.62, 1.55, 0.05, 0.66, 0.78, 6, [1, 1, 1], 0, 0);
  B.sign(0.55, 1.35, 0.05, 0.58, 0.52, 11, [1, 1, 1], 0, 0);
  B.box('glow', W / 2 - 0.20, H - 0.12, 0.10, 0.12, 0.06, 0.06, [1.0, 0.78, 0.36], 0, 0, 0);
  B.bulb(W / 2 - 0.20, H - 0.12, 0.10, [1.0, 0.78, 0.40], itPhase(it, 4), 0.05);
  B.pool(0, 0, 1.40, [1.0, 0.66, 0.30]);
};

BUILDERS.warningSign = function (B, it){
  const P = it.pal;
  for (const s of [-1, 1]){
    B.box('metal', s * 0.28, 0.45, 0.12, 0.05, 0.90, 0.05, P.metal2, 0, 0.28, 0);
    B.box('metal', s * 0.28, 0.45, -0.10, 0.05, 0.90, 0.05, P.metal2, 0, -0.18, 0);
  }
  B.box('solid', 0, 0.78, 0.02, 0.66, 0.62, 0.05, [0.92, 0.76, 0.14], 0, 0, 0);
  B.box('solid', 0, 0.78, 0.05, 0.56, 0.52, 0.01, [0.10, 0.10, 0.10], 0, 0, 0);
  B.box('glow', 0, 0.95, 0.062, 0.40, 0.03, 0.008, [1.0, 0.90, 0.55], 0, 0, 0);
  B.box('glow', 0, 0.62, 0.062, 0.28, 0.03, 0.008, [1.0, 0.90, 0.55], 0, 0, 0.6);
  B.pool(0, 0, 0.85, [1.0, 0.70, 0.25]);
};

BUILDERS.materialPile = function (B, it){
  B.cone('solid', 0, 0.30, 0, 1.15, 0.60, [0.56, 0.48, 0.34], 0, 0, 0);
  B.cone('solid', 0.55, 0.24, 0.20, 0.85, 0.46, [0.48, 0.44, 0.36], 0, 0, 0);
  for (let i = 0; i < 3; i++){
    B.cyl('metal', -0.75, 0.16 + i * 0.22, -0.35, 0.12, 1.90, [0.40, 0.42, 0.40], 7, 0, 0, PI / 2);
  }
  for (let i = 0; i < 3; i++){
    B.box('solid', 0.45 + i * 0.32, 0.16, 0.55, 0.30, 0.28, 0.24, [0.62, 0.58, 0.44], 0, 0, 0);
  }
  B.box('solid', 0, 0.62, 0, 1.25, 0.05, 0.95, [0.16, 0.28, 0.36], 0, 0, 0.03);
  B.box('solid', 0, 0.10, 0, 1.40, 0.06, 1.10, [0.22, 0.22, 0.20], 0, 0, 0);
  B.box('glow', 0.70, 0.66, 0.60, 0.10, 0.06, 0.10, [1.0, 0.70, 0.30], 0, 0, 0);
};

BUILDERS.mooringBollard = function (B, it){
  B.cyl('solid', 0, 0.06, 0, 0.34, 0.12, [0.30, 0.28, 0.24], 9);
  B.cyl('metal', 0, 0.38, 0, 0.18, 0.60, [0.20, 0.21, 0.20], 9);
  B.sphere('metal', 0, 0.70, 0, 0.22, 0.14, 0.22, [0.24, 0.25, 0.23], 0);
  B.cyl('solid', 0, 0.94, 0, 0.11, 0.06, [0.58, 0.44, 0.22], 9);
  B.torus('solid', 0.28, 0.10, 0.10, 0.22, [0.58, 0.48, 0.30], 0, PI / 2, 0);
  B.torus('solid', 0.34, 0.10, -0.08, 0.18, [0.54, 0.44, 0.26], 0, PI / 2, 0);
};

BUILDERS.fishingNet = function (B, it){
  const P = it.pal, W = 1.9;
  for (const s of [-1, 1]){
    B.cyl('metal', s * W / 2, 0.75, 0, 0.05, 1.50, [0.34, 0.32, 0.28], 6);
  }
  B.cyl('metal', 0, 1.47, 0, 0.04, W, [0.34, 0.32, 0.28], 6, 0, 0, PI / 2);
  /* 网面只留绳线，不放实心背板，远处也能读成渔网 */
  for (let i = 0; i < 7; i++){
    B.box('solid', -W / 2 + 0.18 + i * 0.26, 0.78, 0.015, 0.018, 1.10, 0.012, [0.46, 0.56, 0.50], 0, 0, 0);
    B.box('solid', 0, 0.30 + i * 0.15, 0.015, W - 0.20, 0.014, 0.010, [0.46, 0.56, 0.50], 0, 0, 0);
  }
  B.box('solid', 0, 0.78, 0.02, W * 1.12, 0.014, 0.008, [0.52, 0.58, 0.52], 0, 0, 0.72);
  B.box('solid', 0, 0.78, 0.02, W * 1.12, 0.014, 0.008, [0.52, 0.58, 0.52], 0, 0, -0.72);
  for (let i = 0; i < 4; i++){
    B.sphere('solid', -W / 2 + 0.25 + i * 0.48, 1.36, 0.05, 0.08, 0.08, 0.08,
      i % 2 ? [0.90, 0.48, 0.16] : [0.86, 0.84, 0.70], 0);
  }
  B.cyl('solid', 0.70, 0.14, 0.42, 0.24, 0.26, [0.46, 0.38, 0.26], 8);
  B.cyl('metal', 0, 0.02, 0, 0.22, 0.04, P.metal2, 8);
  B.pool(0, 0, 1.00, [0.30, 0.60, 0.72]);
};

BUILDERS.lifeRing = function (B, it){
  B.cyl('metal', 0, 0.90, 0, 0.055, 1.80, [0.70, 0.68, 0.60], 7);
  B.torus('solid', 0, 1.55, 0.06, 0.34, [0.92, 0.42, 0.14], 0, 0, 0);
  for (let i = 0; i < 4; i++){
    const a = i * PI / 2;
    B.box('solid', Math.cos(a) * 0.34, 1.55 + Math.sin(a) * 0.34, 0.10, 0.13, 0.10, 0.05,
      [0.92, 0.90, 0.82], 0, 0, a);
  }
  B.sign(0, 1.00, 0.06, 0.34, 0.26, 6, [1, 1, 1], 0, 0);
  B.box('metal', 0, 1.15, 0.05, 0.03, 0.50, 0.03, [0.40, 0.40, 0.38], 0, 0, 0);
};

BUILDERS.tireBumper = function (B, it){
  B.cyl('solid', 0, 0.42, 0, 0.36, 0.16, [0.09, 0.09, 0.10], 12, 0, PI / 2, 0);
  B.torus('solid', 0, 0.42, 0.10, 0.36, [0.14, 0.14, 0.15], 0, 0, 0);
  B.cyl('metal', -0.42, 0.50, 0, 0.045, 1.00, [0.30, 0.31, 0.30], 6);
  B.cyl('metal', 0.42, 0.50, 0, 0.045, 1.00, [0.30, 0.31, 0.30], 6);
  B.torus('solid', 0.35, 0.20, 0.12, 0.18, [0.58, 0.48, 0.28], 0, PI / 2, 0);
  B.box('glow', 0, 0.72, 0.02, 0.30, 0.03, 0.02, [1.0, 0.82, 0.42], 0, 0, 0);
  B.pool(0, 0, 0.70, [0.90, 0.62, 0.28]);
};

BUILDERS.crashBarrier = function (B, it){
  const L = 2.6;
  /* 新泽西护栏断面：黑色橡胶底 + 宽基座 + 斜面 + 窄顶；双面黄黑导向条 */
  B.box('solid', 0, 0.08, 0, L, 0.16, 0.72, [0.26, 0.26, 0.24], 0, 0, 0);
  B.box('solid', 0, 0.40, 0, L, 0.52, 0.60, [0.62, 0.61, 0.57], 0, 0, 0);
  for (const s of [-1, 1]){
    B.box('solid', 0, 0.44, s * 0.30, L, 0.56, 0.07, [0.58, 0.57, 0.53], 0, s * 0.50, 0);
  }
  B.box('solid', 0, 0.74, 0, L, 0.12, 0.26, [0.68, 0.67, 0.62], 0, 0, 0);
  for (const face of [-1, 1]){
    for (let i = 0; i < 4; i++){
      B.box('glow', -L / 2 + 0.45 + i * 0.58, 0.44, face * 0.315, 0.28, 0.10, 0.02,
        i % 2 ? [1.0, 0.80, 0.30] : [0.12, 0.12, 0.11], 0, 0, 0.55);
    }
  }
  for (const s of [-1, 1]){
    B.box('metal', s * (L / 2 - 0.18), 0.06, 0, 0.18, 0.12, 0.74, [0.18, 0.18, 0.17], 0, 0, 0);
    B.box('solid', s * (L / 2 - 0.04), 0.48, 0, 0.06, 0.42, 0.62, [0.54, 0.53, 0.49], 0, 0, 0);
  }
  B.pool(0, 0, 1.20, [0.90, 0.66, 0.30]);
};

BUILDERS.graffitiBoard = function (B, it){
  const P = it.pal;
  const W = 2.5, H = 1.9;
  for (const s of [-1, 1]){
    B.box('metal', s * (W / 2 - 0.06), H / 2, 0, 0.10, H, 0.12, P.metal2, 0, 0, 0);
  }
  B.box('solid', 0, H / 2, 0, W, H, 0.10, [0.16, 0.17, 0.18], 0, 0, 0);
  const cols = [[0.92, 0.30, 0.55], [0.20, 0.85, 0.80], [0.95, 0.72, 0.18], [0.40, 0.55, 0.95]];
  for (let i = 0; i < 8; i++){
    const c = cols[i % 4];
    B.box('solid', -W / 2 + 0.35 + itR(it, i) * (W - 0.70), 0.45 + itR(it, i + 11) * (H - 0.90), 0.06,
      0.35 + itR(it, i + 3) * 0.50, 0.10 + itR(it, i + 7) * 0.22, 0.01, c, 0, 0, (itR(it, i + 5) - 0.5) * 0.9);
  }
  /* 背面也喷：桥下镜头经常从背面看板，不能是一块纯灰 */
  for (let i = 0; i < 7; i++){
    const c = cols[(i + 2) % 4];
    B.box('solid', -W / 2 + 0.40 + itR(it, i + 31) * (W - 0.80), 0.50 + itR(it, i + 37) * (H - 1.0), -0.06,
      0.30 + itR(it, i + 41) * 0.46, 0.10 + itR(it, i + 43) * 0.18, 0.01, c, 0, 0, (itR(it, i + 47) - 0.5) * 0.8);
  }
  B.box('solid', 0, H - 0.20, -0.06, W - 0.42, 0.045, 0.012, [0.86, 0.86, 0.80], 0, 0, 0);
  B.box('solid', 0, H - 0.18, 0.06, W - 0.30, 0.05, 0.01, [0.90, 0.48, 0.18], 0, 0, 0);
  B.box('glow', W / 2 - 0.15, H + 0.05, 0.10, 0.20, 0.05, 0.06, [0.55, 0.85, 0.95], 0, 0, 0);
  B.bulb(W / 2 - 0.15, H + 0.02, 0.10, [0.45, 0.80, 0.95], itPhase(it, 4), 0.08);
  B.pool(0, 0, 1.30, [0.30, 0.55, 0.75]);
};

BUILDERS.cornerLamp = function (B, it){
  const P = it.pal, H = 2.15;
  B.cyl('metal', 0, 0.08, 0, 0.16, 0.16, P.metal2, 8);
  B.cyl('metal', 0, H / 2, 0, 0.05, H, [0.24, 0.26, 0.28], 7);
  for (const s of [-1, 1]){
    B.box('glow', s * 0.055, 1.55, 0, 0.025, 0.55, 0.03, [0.35, 0.68, 0.92], 0, 0, 0);
  }
  B.box('metal', 0, H, 0.14, 0.10, 0.08, 0.34, P.metal2, 0, 0, 0);
  B.box('glow', 0, H - 0.06, 0.30, 0.20, 0.06, 0.10, [0.42, 0.72, 0.92], 0, 0, 0);
  B.bulb(0, H - 0.10, 0.30, [0.38, 0.68, 0.92], itPhase(it, 1), 0.075);
  B.pool(0, 0, 1.25, [0.26, 0.46, 0.70]);
};

BUILDERS.dockLight = function (B, it){
  const P = it.pal, H = 3.3;
  B.cyl('metal', 0, 0.12, 0, 0.20, 0.24, P.metal2, 8);
  B.cyl('metal', 0, H / 2, 0, 0.065, H, P.metal, 7);
  B.cyl('metal', 0, H - 0.10, 0, 0.28, 0.06, P.metal2, 8);
  B.sphere('glow', 0, H + 0.02, 0, 0.20, 0.18, 0.20, [1.0, 0.80, 0.48], 0);
  B.sphere('solid', 0, H + 0.16, 0, 0.22, 0.06, 0.22, P.metal, 0);
  B.bulb(0, H + 0.02, 0, [1.0, 0.76, 0.40], itPhase(it, 2), 0.15);
  B.box('metal', 0.22, H - 0.55, 0, 0.04, 0.50, 0.04, P.metal, 0, 0, 0);
  B.pool(0, 0, 2.50, [1.0, 0.66, 0.30]);
};

/* ---------------- 城市数据 / 占地规划 ---------------- */
let city = null;
let sceneRef = null;
let root = null;
let mats = null;
let ground = null;
let roadRects = [];
let roadGrid = new Map();
let roadBlocks = [], roadQuery = 0, nearestCache = null;
let entranceTiles = [];
let entranceMask = null;
let occ = null;
let items = [];
let chunkList = [];
let chunkMap = new Map();
let intersections = [];
let buildMs = 0;
let statsCache = null;
let interactCache = null;
// The street renderer only owns items. The activity planners also need
// the real stall footprints and counter owners built by the green layer.
let playableItems = null;
let vacancyCache = null;
let buildAt = 0;
let poolMesh = null, poolData = [], poolMat = null;
const POOL_FADE_START = 58, POOL_FADE_END = 118;

let time = 0;
let animAcc = 0;
let visTimer = 0;
let lastCamX = 1e9, lastCamZ = 1e9;
let lastVisible = -1;
let lastUpdateAt = 0;

const _frustum = new THREE.Frustum();
const _projScreen = new THREE.Matrix4();
const _sphere = new THREE.Sphere(new THREE.Vector3(), 23);

/* 世界尺寸以 CITY3D 为准。 */
const COLS = (typeof window !== 'undefined' && window.CITY3D && window.CITY3D.COLS) || COLS_DEF;
const ROWS = (typeof window !== 'undefined' && window.CITY3D && window.CITY3D.ROWS) || ROWS_DEF;

function getCity(){
  if (city) return city;
  if (typeof CITY3D !== 'undefined') return CITY3D;
  return null;
}
function charAt(x, z){
  if (!ground || x < 0 || z < 0 || x >= COLS || z >= ROWS) return null;
  const row = ground[z];
  return row ? row[x] : null;
}
function inLegacy(x, z){ return x >= 0 && x <= LEGACY_X1 && z >= 0 && z <= LEGACY_Y1; }
function inNew(x, z){ return x >= 0 && x < COLS && z >= 0 && z < ROWS && !inLegacy(x, z); }
function idx(x, z){ return z * COLS + x; }

function computeGround(){
  const c = getCity();
  if (c && c._ground && c._ground.length) return c._ground;
  if (typeof MAP !== 'undefined' && MAP && MAP[0] && MAP[0].grid) return MAP[0].grid;
  return null;
}

/* =========================================================
   道路统一成“折线 + 宽度”：
   · 新 CITY3D.roads 若带 points/class，则按折线工作
   · 旧矩形 roads 自动转成中心线折线，保持兼容
   · 所有距离查询都基于折线，不再假设只有水平/垂直
   ========================================================= */
const ROAD_CELL = 8;

function normWidth(v){
  v = +v;
  if (!isFinite(v) || v <= 0) return null;
  return v;
}
function makeSeg(ax, az, bx, bz){
  const dx = bx - ax, dz = bz - az;
  const len = Math.sqrt(dx * dx + dz * dz);
  if (len < 0.001) return null;
  const tx = dx / len, tz = dz / len;
  return { ax: ax, az: az, bx: bx, bz: bz, tx: tx, tz: tz, nx: -tz, nz: tx, len: len };
}
function classOf(r){
  return String((r && (r.class || r.roadClass || r.kind)) || 'street').toLowerCase();
}
function isWalkableRoad(r){
  const cls = classOf(r);
  return !r.elevated && !/highway|express|motorway|freeway|ramp/.test(cls);
}
const WALK_DEFAULT = { highway: 0.0, expressway: 0.0, arterial: 1.1, street: 0.9, local: 0.7, ramp: 0.1 };
const VERGE_DEFAULT = { highway: 0.0, expressway: 0.0, arterial: 1.2, street: 0.55, local: 0.3, ramp: 0.0 };
function isMajorRoad(r){
  const cls = classOf(r);
  return /highway|express|arterial|primary|trunk|avenue|main|secondary|collector|boulevard|street/.test(cls) || r.kind === 'avenue';
}

function computeRoads(){
  const out = [];
  const c = getCity();
  if (!c || !c.roads) return out;
  for (let ri = 0; ri < c.roads.length; ri++){
    const r = c.roads[ri];
    if (!r || r.legacy) continue;
    let pts = [];
    if (Array.isArray(r.points) && r.points.length >= 2){
      for (const p of r.points){
        let x, z, w, elev = NaN;
        if (Array.isArray(p)){
          x = p[0]; z = p[1]; elev = p[2]; w = p[3];
        } else if (p){
          x = p.x;
          z = (p.z != null ? p.z : p.y);
          elev = (p.h != null ? p.h : (p.elev != null ? p.elev : (p.z != null ? p.y : NaN)));
          w = p.w;
        }
        // 以米为单位的道路允许跨过 x=900，不按坐标数值猜单位。
        x = +x; z = +z; elev = +elev;
        if (isFinite(x) && isFinite(z)) pts.push({ x: x, z: z, w: normWidth(w), elev: isFinite(elev) ? elev : 0 });
      }
    }
    let rect = false, x0 = 0, y0 = 0, x1 = 0, y1 = 0;
    if (pts.length < 2 && isFinite(r.x0) && isFinite(r.y0) && isFinite(r.x1) && isFinite(r.y1)){
      rect = true;
      x0 = Math.min(r.x0, r.x1); x1 = Math.max(r.x0, r.x1);
      y0 = Math.min(r.y0, r.y1); y1 = Math.max(r.y0, r.y1);
      if (x1 < 0 || y1 < 0 || x0 >= COLS || y0 >= ROWS) continue;
      const cz = (y0 + y1 + 1) / 2, cx = (x0 + x1 + 1) / 2;
      pts = (r.axis === 'y')
        ? [{ x: cx, z: y0 }, { x: cx, z: y1 + 1 }]
        : [{ x: x0, z: cz }, { x: x1 + 1, z: cz }];
    }
    if (pts.length < 2) continue;

    let width = normWidth(r.width);
    if (!width){
      const ws = pts.map(p => p.w).filter(v => v && isFinite(v));
      width = ws.length ? ws[Math.floor(ws.length / 2)] : 3;
    }
    width = clamp(width, 1.6, 30);

    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++){
      const s = makeSeg(pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z);
      if (!s) continue;
      s.s0 = total;
      total += s.len;
      segs.push(s);
    }
    if (!segs.length || total < 0.5) continue;

    let minX = 1e9, minZ = 1e9, maxX = -1e9, maxZ = -1e9;
    for (const p of pts){
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
    }
    const cls = classOf(r);
    const walk = clamp(+(r.walk != null ? r.walk : (r.sidewalk != null ? r.sidewalk : (WALK_DEFAULT[cls] != null ? WALK_DEFAULT[cls] : 0.8))), 0, 4);
    const verge = clamp(+(r.verge != null ? r.verge : (VERGE_DEFAULT[cls] != null ? VERGE_DEFAULT[cls] : 0.3)), 0, 6);
    let elevated = !!(r.elevated || r.bridge || r.flyover || r.deckY > 0.5);
    for (const p of pts){ if (p.elev > 0.5) elevated = true; }
    out.push({
      id: r.id || ('rd-' + ri), name: r.name || '', kind: r.kind || (isMajorRoad(r) ? 'avenue' : 'street'),
      class: cls, axis: r.axis || 'curve', legacy: false, rect: rect,
      walk: walk, verge: verge, curb: +(r.curb || 0.18), lamps: +(r.lamps || 0), elevated: elevated,
      x0: clamp(minX, 0, COLS), y0: clamp(minZ, 0, ROWS),
      x1: clamp(maxX, 0, COLS), y1: clamp(maxZ, 0, ROWS),
      width: width, pts: pts, segs: segs, total: total,
      walkable: isWalkableRoad({ class: cls, elevated: elevated, kind: r.kind }), major: isMajorRoad(r)
    });
  }
  return out;
}

function buildRoadGrid(){
  roadGrid = new Map();
  roadBlocks = [];
  roadQuery = 0;
  let order = 0;
  for (const r of roadRects){
    if (r.elevated) continue;
    const pad = r.width / 2 + 2;
    let block = null;
    for (const s of r.segs){
      // 一段中心线只建一个索引对象。邻格共享访问标记和原始遍历顺序。
      const entry = {r, s, order: order++, seen: 0};
      if (!block || block.entries.length === 16){
        block = {x0:s.ax, z0:s.az, x1:s.ax, z1:s.az, entries:[]};
        roadBlocks.push(block);
      }
      block.entries.push(entry);
      block.x0 = Math.min(block.x0, s.ax, s.bx);
      block.z0 = Math.min(block.z0, s.az, s.bz);
      block.x1 = Math.max(block.x1, s.ax, s.bx);
      block.z1 = Math.max(block.z1, s.az, s.bz);
      const ax = Math.min(s.ax, s.bx) - pad, bx = Math.max(s.ax, s.bx) + pad;
      const az = Math.min(s.az, s.bz) - pad, bz = Math.max(s.az, s.bz) + pad;
      const cx0 = Math.floor(ax / ROAD_CELL), cx1 = Math.floor(bx / ROAD_CELL);
      const cz0 = Math.floor(az / ROAD_CELL), cz1 = Math.floor(bz / ROAD_CELL);
      for (let cz = cz0; cz <= cz1; cz++){
        for (let cx = cx0; cx <= cx1; cx++){
          const k = cx + ',' + cz;
          let arr = roadGrid.get(k);
          if (!arr){ arr = []; roadGrid.set(k, arr); }
          arr.push(entry);
        }
      }
    }
  }
}

function distSeg(px, pz, s, out){
  const dx = s.bx - s.ax, dz = s.bz - s.az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - s.ax) * dx + (pz - s.az) * dz) / l2 : 0;
  t = clamp(t, 0, 1);
  const x = s.ax + dx * t, z = s.az + dz * t;
  const ddx = px - x, ddz = pz - z;
  const q = out || {};
  q.d = Math.sqrt(ddx * ddx + ddz * ddz);
  q.x = x; q.z = z; q.t = t; q.s = s;
  return q;
}

// 网格已按半幅路宽再加 2 米扩边。判断占地时单格即可覆盖所有
// 可能命中的路面。保留 roadAtPoint 原有的路口归属规则供外部查询。
function onCarriage(px, pz, pad=.03){
  if(window.CR3?.carriageAt?.(px,pz))return true;
  const arr = roadGrid.get(Math.floor(px / ROAD_CELL) + ',' + Math.floor(pz / ROAD_CELL));
  if (!arr) return false;
  const q = {};
  for (const it of arr){
    if (distSeg(px, pz, it.s, q).d <= it.r.width / 2 + pad) return true;
  }
  return false;
}

function roadAtPoint(px, pz){
  const gx = Math.floor(px / ROAD_CELL), gz = Math.floor(pz / ROAD_CELL);
  let best = null;
  for (let oz = -1; oz <= 1; oz++){
    for (let ox = -1; ox <= 1; ox++){
      const arr = roadGrid.get((gx + ox) + ',' + (gz + oz));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++){
        const it = arr[i], q = distSeg(px, pz, it.s);
        if (q.d <= it.r.width / 2 + 0.03 && (!best || q.d < best.q.d)) best = { r: it.r, q: q };
      }
    }
  }
  if (!best) return null;
  const r = best.r, q = best.q, s = q.s;
  return {
    road: r, id: r.id, kind: r.kind, class: r.class, axis: r.axis,
    distance: q.d, centerX: q.x, centerZ: q.z,
    dx: q.x - px, dz: q.z - pz,
    laneCenter: q.d < r.width * 0.22,
    tangent: { x: s.tx, z: s.tz }, normal: { x: s.nx, z: s.nz }
  };
}

/* 供外部/验收使用的道路查询；优先用 city.roadAt，再做折线兜底 */
function roadAt(tx, tz){
  if (typeof tx !== 'number' || typeof tz !== 'number') return null;
  const c = getCity();
  if (c && typeof c.roadAt === 'function'){
    try {
      const r = c.roadAt(tx, tz);
      if (r) return r;
    } catch (e){}
  }
  return roadAtPoint(tx + 0.5, tz + 0.5);
}

function nearestRoadPoint(px, pz){
  // 同一候选点的朝向、边距和地面高度会重复查询。哈希只用于选槽，
  // 必须精确匹配原坐标，不能把弯道两侧的结果归并到同一格。
  const slot = (Math.floor(px * 8) + 131 * Math.floor(pz * 8)) & 2047;
  const cached = nearestCache && nearestCache[slot];
  if (cached && cached.x === px && cached.z === pz) return cached.value;
  const gx = Math.floor(px / ROAD_CELL), gz = Math.floor(pz / ROAD_CELL);
  const stamp = ++roadQuery, q = {};
  let best = null, d = Infinity, x, z;
  function scan(entries){
    if (!entries) return;
    for (const it of entries){
      if (it.seen === stamp) continue;
      it.seen = stamp;
      distSeg(px, pz, it.s, q);
      if (!best || q.d < d || (q.d === d && it.order < best.order)){
        best = it; d = q.d; x = q.x; z = q.z;
      }
    }
  }
  // 只在已证明未搜索区域更远时早停。每个线段的索引至少外扩了
  // 2 米，因此漏在网格外的线段到查询点的距离必大于下界。
  const edge = Math.min(px-gx*ROAD_CELL, (gx+1)*ROAD_CELL-px,
    pz-gz*ROAD_CELL, (gz+1)*ROAD_CELL-pz) + 2;
  scan(roadGrid.get(gx + ',' + gz));
  if (d >= edge){
    for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++){
      if (ox || oz) scan(roadGrid.get((gx+ox) + ',' + (gz+oz)));
    }
    // 公园、海岸或机坪中可能没有邻近道路。按原始折线的分段包围盒
    // 继续查找，不能把查不到的相邻格当作最近距离无穷大。
    if (d >= edge + ROAD_CELL) for (const b of roadBlocks){
      const limit = d + 1e-7;
      if (b.x0 > px+limit || b.x1 < px-limit || b.z0 > pz+limit || b.z1 < pz-limit) continue;
      scan(b.entries);
    }
  }
  if (!best) return null;
  const dx = x - px, dz = z - pz, road = best.r, seg = best.s;
  const value = {
    d, px:x, pz:z, dx, dz, d2: dx * dx + dz * dz, road, seg, axis:road.axis,
    tangent: {x:seg.tx, z:seg.tz}, normal: {x:seg.nx, z:seg.nz},
    clearance: d - road.width / 2
  };
  if (nearestCache) nearestCache[slot] = {x:px, z:pz, value};
  return value;
}

function nearestRoad(cx, cz){ return nearestRoadPoint(cx, cz); }

function baseYAt(cx, cz){
  // 灯座、道具本体、碰撞体共用实铺高度；规划图的门前净空也可能是平地。
  const c=getCity();
  return (c?.walkHeightAt ? c.walkHeightAt(cx,cz) : window.CR3?.pavingYAt?.(cx,cz)) ?? .013;
}

function computeEntrances(){
  entranceTiles = [];
  const c = getCity();
  let list = c?._entranceList;
  if (c && !list){
    if (typeof c.entrancesNear === 'function'){
      try { list = c.entrancesNear(0,0,Math.hypot(COLS,ROWS)*PX_PER_TILE); } catch (e){}
    }
  }
  if (!list) return;
  const seen = new Set();
  for (const e of list){
    if (!e) continue;
    let ex = e.x, ez = e.y;
    if (!isFinite(ex) && isFinite(e.wx)) ex = Math.floor(e.wx / PX_PER_TILE);
    if (!isFinite(ez) && isFinite(e.wz)) ez = Math.floor(e.wz / PX_PER_TILE);
    if (!isFinite(ex) || !isFinite(ez)) continue;
    ex = Math.floor(ex); ez = Math.floor(ez);
    const key = ex + ',' + ez;
    if (seen.has(key)) continue;
    seen.add(key);
    entranceTiles.push({ x: ex, z: ez, buildingId: e.buildingId || '', name: e.name || '' });
  }
}

function buildEntranceMask(){
  entranceMask = new Uint8Array(COLS * ROWS);
  for (const e of entranceTiles){
    for (let dz = -3; dz <= 3; dz++){
      for (let dx = -3; dx <= 3; dx++){
        const x = e.x + dx, z = e.z + dz;
        if (x < 0 || z < 0 || x >= COLS || z >= ROWS) continue;
        entranceMask[idx(x, z)] = 1;
      }
    }
  }
  // 骑楼同一条檐廊串联几间店面。连续留出三米，背墙和山墙保留一米，
  // 让转角商铺的橱窗、立柱和雨篷都在街具净空内。
  for(const b of city?.allBuildings||city?.buildings||[]){
    if(b.district!=='commercial')continue;
    const dir=b.entrance?.dir;
    const x0=Math.max(0,b.x0-(dir==='W'?3:1)),x1=Math.min(COLS-1,b.x1+(dir==='E'?3:1));
    const z0=Math.max(0,b.y0-(dir==='N'?3:1)),z1=Math.min(ROWS-1,b.y1+(dir==='S'?3:1));
    for(let z=z0;z<=z1;z++)entranceMask.fill(1,idx(x0,z),idx(x1,z)+1);
  }
  // 公共步道到市集边线之间没有建筑入口，仍须为客流保留三米通道。
  for(const f of city?.fillers||[]){
    if(f.district!=='commercial'||!f.marketEntry)continue;
    const [x,z]=f.marketEntry.map(Math.floor);
    const u=clamp(x,f.x0,f.x1),v=clamp(z,f.y0,f.y1);
    const dx=Math.sign(x-u),dz=Math.sign(z-v);
    for(let j=1;j<=Math.max(Math.abs(x-u),Math.abs(z-v));j++){
      for(let i=-1;i<=1;i++){
        const a=u+j*dx+i*dz,b=v+j*dz-i*dx;
        if(inNew(a,b))entranceMask[idx(a,b)]=1;
      }
    }
  }
  // 楼梯井、底层折返平台和电梯轿厢跟随实际朝向。即使靠岸的小件
  // 可以借用栈桥铺面，也不可放进这些入口和独立楼梯的净空。
  if(city?.entryLocal)for(const st of city.stations||[]){
    const sx=Math.floor(st.shaft.x),sz=Math.floor(st.shaft.z);
    for(let z=Math.max(0,sz-12);z<=Math.min(ROWS-1,sz+12);z++){
      for(let x=Math.max(0,sx-12);x<=Math.min(COLS-1,sx+12);x++){
        const p=city.entryLocal(st,x+.5,z+.5);
        if(p.a>-2.66&&p.a<5.69&&p.b>-2.49&&p.b<3.99 ||
           Math.abs(p.a)<2.53&&p.b>=3.99&&p.b<9.36)entranceMask[idx(x,z)]=1;
      }
    }
  }
}

/* 任意角度的占地检查；返回被占格索引数组，失败返回 null */
function areaFreeRot(cx, cz, fw, fd, rot, allow, opts){
  if (fw < 0.2 || fd < 0.2) return null;
  const shore = !!(opts && opts.shore);
  const rail = !!(opts && opts.rail);
  const cos = Math.cos(rot || 0), sin = Math.sin(rot || 0);
  // 分离轴检查每个被旋转矩形覆盖的米格。只比较格心会漏掉斜牌架、
  // 亭棚和长椅的两端，甚至在灯柱恰落在两格之间时漏掉整个物件。
  const hx = (Math.abs(cos) * fw + Math.abs(sin) * fd) / 2 - .005;
  const hz = (Math.abs(sin) * fw + Math.abs(cos) * fd) / 2 - .005;
  const halfCell=.495*(Math.abs(cos)+Math.abs(sin));
  const tx0 = Math.floor(cx - hx), tx1 = Math.floor(cx + hx);
  const tz0 = Math.floor(cz - hz), tz1 = Math.floor(cz + hz);
  const cells = [];
  const c = getCity();
  for (let tz = tz0; tz <= tz1; tz++){
    for (let tx = tx0; tx <= tx1; tx++){
      const px = tx + 0.5, pz = tz + 0.5;
      const dx = px - cx, dz = pz - cz;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) >= fw / 2 + halfCell || Math.abs(lz) >= fd / 2 + halfCell) continue;
      if (!inNew(tx, tz)) return null;
      if (inMarketApron(tx, tz) || STREET_SPACE.clearway(tx,tz)) return null;
      const i = idx(tx, tz);
      const ch = charAt(tx, tz);
      const relax = (shore && ch === 'y') || (rail && ch === 'g');
      if (c?.isReserved?.(tx,tz) && (!relax||c.site))return null;
      if (occ[i] || entranceMask[i]) return null;
      if((c?.railMarginAt?.(tx,tz)||c?.railBedAt?.(tx,tz))&&c.districtAt(tx,tz)?.id==='commercial')return null;
      if (!ch || allow.indexOf(ch) < 0) return null;
      if (c && c.buildingAt && c.buildingAt(tx, tz)) return null;
      if (onCarriage(px,pz,relax ? .03 : .38)) return null;
      cells.push(i);
    }
  }
  const cch0 = charAt(Math.floor(cx), Math.floor(cz));
  const relaxC = (shore && cch0 === 'y') || (rail && cch0 === 'g');
  if (onCarriage(cx, cz)) return null;
  const nrc = nearestRoadPoint(cx, cz);
  if (nrc && nrc.clearance < 0.34 && !relaxC) return null;
  const ccx = Math.floor(cx), ccz = Math.floor(cz);
  if (ccx < 0 || ccz < 0 || ccx >= COLS || ccz >= ROWS) return null;
  if (inMarketApron(ccx, ccz)) return null;
  if (entranceMask[idx(ccx, ccz)]) return null;
  const cch = charAt(ccx, ccz);
  if (!cch || allow.indexOf(cch) < 0) return null;
  return cells.length ? cells : null;
}

function markCells(cells, pad){
  for (let i = 0; i < cells.length; i++) occ[cells[i]] = 1;
  const p = pad || 0;
  if (!p) return;
  for (let i = 0; i < cells.length; i++){
    const x = cells[i] % COLS, z = Math.floor(cells[i] / COLS);
    for (let dz = -p; dz <= p; dz++){
      for (let dx = -p; dx <= p; dx++){
        const tx = x + dx, tz = z + dz;
        if (tx < 0 || tz < 0 || tx >= COLS || tz >= ROWS) continue;
        occ[idx(tx, tz)] = 1;
      }
    }
  }
}

// 每件街具除实体占地外，需留一段能转身、看路的净空。用同一索引
// 约束最后的空地补放过程，避免刚刚清开的路口再次被填满。
const streetSpace=new Map();
const streetStride=Math.ceil(COLS/8)+5;
const designedLots=new Set();
const freightEquipment=new Set(['railCar','crane','container','siloPipe','pipeRack']);
const margins={streetlamp:2.75,trafficlight:1.55,crosswalkSign:1.52,busStop:2.6,bench:1.53,
  trash:1.02,hydrant:1.1,tree:1.79,planter:1.23,bikeRack:1.46,newspaperBox:1.12,phoneBooth:1.56,
  vendingMachine:1.29,billboard:3.1,neonSign:2,foodStall:1.65,cafeTable:1.43,parkingMeter:1.45,
  wayfinding:1.6,taxiStand:2.3,parcelLocker:1.34,drawerUnit:1.12};
const repeats={streetlamp:14,billboard:31,neonSign:15,busStop:32,taxiStand:31,wayfinding:22,
  parcelLocker:15,foodStall:14,vendingMachine:14,playground:23,sculpture:22,tree:4.6,
  bench:5.7,newspaperBox:13,phoneBooth:19,bikeRack:10,parkFence:6.8,hydrant:11};
function streetRoom(cx,cz,type,r){
  const bx=Math.floor(cx/8),bz=Math.floor(cz/8);
  const interval=repeats[type]||0;
  const reach=Math.max(1,Math.ceil(Math.max(interval,r+4.44)/8));
  for(let v=bz-reach;v<=bz+reach;v++)for(let u=bx-reach;u<=bx+reach;u++){
    const batch=streetSpace.get(v*streetStride+u);
    if(!batch)continue;
    for(const q of batch){
      const rad=type===q.type?Math.max(interval,r+q.r):r+q.r;
      if((q.x-cx)**2+(q.z-cz)**2<rad*rad)return false;
    }
  }
  return true;
}
// 在现有的桥面、匝道及轨道空间索引上检查净空。边缘细杆用悬臂的
// 长度，树木用树冠宽度，宽大图板采用实际外框而非两根立柱之间的距离。
function overhead(x,z,y,h,r){
  if(window.CR3?.overheadBlocked?.(x,z,y,h,r))return true;
  return typeof CITYDECK!=='undefined' && !!CITYDECK.below(x,z,y+h+1);
}
function raisedPartBlocked(x,z,r){
  for(let a=0;a<8;a++){
    const px=x+r*Math.cos(a*PI/4),pz=z+r*Math.sin(a*PI/4);
    if(city.buildingAt?.(px,pz)||STREET_SPACE.clearway(px,pz)||charAt(Math.floor(px),Math.floor(pz))==='V')return true;
  }
  return false;
}
function tryPlaceCenter(type, cx, cz, rot, opts){
  const def = DEFS[type];
  if (!def) return null;
  rot = rot || 0;
  const allow = (opts && opts.allow) || 'yczg';
  if ((type === 'mooringBollard' || type === 'dockLight') &&
      inDockFixtureBand(Math.floor(cx), Math.floor(cz))) return null;
  const c = getCity(),space=margins[type]||(.44+.5*Math.max(def.fw,def.fd));
  if(STREET_SPACE.clearway(cx,cz)||designedLots.has(c?.fillAt?.(cx,cz)?.kind))return null;
  if(entranceMask[idx(Math.floor(cx),Math.floor(cz))])return null;
  if(!streetRoom(cx,cz,type,space))return null;
  const cells = areaFreeRot(cx, cz, def.fw, def.fd, rot, allow, opts);
  if (!cells) return null;
  if(type!=='trafficlight' && type!=='crosswalkSign'){
    const at=nearestRoadPoint(cx,cz);
    if(at){
      const nx=at.dx/(at.d||1),nz=at.dz/(at.d||1),cos=Math.cos(rot),sin=Math.sin(rot);
      const reach=(Math.abs(nx*cos-nz*sin)*def.fw+Math.abs(nx*sin+nz*cos)*def.fd)*.5;
      const foot=(type==='streetlamp'||type==='bollard'||type==='parkingMeter') ? .78 : 1.18;
      if(at.clearance<foot+reach)return null;
    }
  }
  if(c?.worksite && (c.worksite.contains(cx,cz,1.35) || c.worksite.access(cx,cz)))return null;
  const district = c && c.districtAt ? c.districtAt(cx, cz) : null;
  if (!district || district.kind === 'oldtown') return null;
  // 帆影是客运码头，东埠港和南港才安排大型货运设备。
  if(district.id==='sail-quay'&&freightEquipment.has(type))return null;
  const gy=baseYAt(cx,cz);
  const radius=type==='streetlamp'?1.37:type==='trafficlight'?2.58:
    type==='tree'?1.99:Math.hypot(def.fw,def.fd)*.5;
  if(overhead(cx,cz,gy,propHeight(type),radius))return null;
  if((type==='tree'||type==='streetlamp') && raisedPartBlocked(cx,cz,radius))return null;
  /* 桥下净空：fillers[].under 的地块，道具净高必须 < deckY-1。
     检查全部占地格，避免长条道具从低净空地跨进另一块桥下。 */
  if (c && typeof c.fillAt === 'function'){
    for (const ci of cells){
      const ux = ci % COLS, uz = Math.floor(ci / COLS);
      const uf = c.fillAt(ux, uz);
      if (uf && designedLots.has(uf.kind)) return null;
      if (uf && uf.under && uf.deckY != null && propHeight(type) > uf.deckY - 1) return null;
    }
  }
  if (CHUNK_LIMITS[type]){
    const lk = limitKey(type, cx, cz);
    if ((chunkLimits.get(lk) || 0) >= CHUNK_LIMITS[type]) return null;
  }
  const seed = Math.floor(hash2(cx * 1.37 + cz * 9.13, cx * 7.11 - cz * 3.17) * 1e6) + 1;
  const it = {
    type: type, x: cx, z: cz, gy,
    rot: rot, kind: district.kind, district: district.id,
    seed: seed, variant: Math.floor(rng(seed, 1) * 6),
    fw: def.fw, fd: def.fd, cells: cells.slice()
  };
  it.pal = districtPalettes.get(it.district) || PALETTES[it.kind] || PALETTES.downtown;
  if(INTERACTIVE[type]){
    it.anchor=anchorFor(it,INTERACTIVE[type]);
    if(!it.anchor)return null;
  }
  markCells(cells, def.pad || 0);
  if(it.anchor)occ[idx(Math.floor(it.anchor.x),Math.floor(it.anchor.z))]=1;
  if (CHUNK_LIMITS[type]){
    const lk = limitKey(type, cx, cz);
    chunkLimits.set(lk, (chunkLimits.get(lk) || 0) + 1);
  }
  const key=Math.floor(cz/8)*streetStride+Math.floor(cx/8);
  if(!streetSpace.has(key))streetSpace.set(key,[]);
  streetSpace.get(key).push({x:cx,z:cz,type,r:space});
  items.push(it);
  if (opts && opts.count) opts.count.n++;
  return it;
}

/* 兼容旧的“左上角格”调用：统一转成格中心 */
function tryPlace(type, x, z, rot, opts){
  return tryPlaceCenter(type, x + 0.5, z + 0.5, rot, opts);
}

function faceRot(x, z){
  const n = nearestRoadPoint(x + 0.5, z + 0.5);
  if (!n || (Math.abs(n.dx) < 0.001 && Math.abs(n.dz) < 0.001)) return 0;
  return Math.atan2(n.dx, n.dz);
}
function armRot(x, z){
  const n = nearestRoadPoint(x + 0.5, z + 0.5);
  if (!n || (Math.abs(n.dx) < 0.001 && Math.abs(n.dz) < 0.001)) return 0;
  return Math.atan2(-n.dz, n.dx);
}
function alongRot(x, z){
  const n = nearestRoadPoint(x + 0.5, z + 0.5);
  if (!n) return randRot(x * 3 + z * 5);
  return Math.atan2(-n.tangent.z, n.tangent.x);
}
function randRot(seed){ return [0, PI / 2, PI, -PI / 2][Math.floor(rng(seed, 2) * 4) % 4]; }

function typeRot(type, x, z, seed){
  switch (type){
    case 'streetlamp': return armRot(x, z);
    case 'billboard': case 'neonSign': case 'phoneBooth': case 'vendingMachine':
    case 'busStop': case 'taxiStand': case 'wayfinding': case 'parkingMeter': case 'parcelLocker': case 'drawerUnit':
      return faceRot(x, z);
    case 'bench': case 'bikeRack': case 'pallet': case 'container':
    case 'railCar': case 'pipeRack': case 'parkFence':
      return alongRot(x, z);
    case 'constructionScaffold':
      return alongRot(x, z);
    default:
      return randRot(seed);
  }
}

/* ---------------- 结构化的街道 / 工业布置 ---------------- */
function segHit(a, b){
  const rX = a.bx - a.ax, rZ = a.bz - a.az;
  const sX = b.bx - b.ax, sZ = b.bz - b.az;
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-7) return null;
  const t = ((b.ax - a.ax) * sZ - (b.az - a.az) * sX) / den;
  const u = ((b.ax - a.ax) * rZ - (b.az - a.az) * rX) / den;
  // A crossing may also be a control point on both streets. Intersections
  // are deduplicated by location below, including shared segment ends.
  if (t < -1e-7 || t > 1+1e-7 || u < -1e-7 || u > 1+1e-7) return null;
  return { x: a.ax + rX * t, z: a.az + rZ * t };
}

function computeIntersections(){
  intersections = [];
  const seen = new Map(), projection = {};
  function add(x, z, idA, idB){
    if (!inNew(x, z) || inLegacy(x, z)) return;
    const k = Math.round(x / 5) + ':' + Math.round(z / 5);
    let j = seen.get(k);
    if (!j){
      j = { x: x, z: z, cx: x, cz: z, roads: [], half: 0 };
      seen.set(k, j);
      intersections.push(j);
    }
    if (j.roads.indexOf(idA) < 0) j.roads.push(idA);
    if (j.roads.indexOf(idB) < 0) j.roads.push(idB);
  }
  for (let i = 0; i < roadRects.length; i++){
    const a = roadRects[i];
    if (a.elevated) continue;
    for (let j = i + 1; j < roadRects.length; j++){
      const b = roadRects[j];
      if (b.elevated) continue;
      // 除中心线交点外还要保留两端按路宽吸附的丁字路口。
      const reach = (a.width + b.width) / 2 + .8;
      const pad = reach + 1e-7;
      if (a.x1 + pad < b.x0 || b.x1 + pad < a.x0 ||
          a.y1 + pad < b.y0 || b.y1 + pad < a.y0) continue;
      for (const sa of a.segs){
        // 长路的包围盒可能覆盖整个街区，中心线只需检查经过另一条路的段。
        if (Math.max(sa.ax,sa.bx) < b.x0 || Math.min(sa.ax,sa.bx) > b.x1 ||
            Math.max(sa.az,sa.bz) < b.y0 || Math.min(sa.az,sa.bz) > b.y1) continue;
        for (const sb of b.segs){
          const hit = segHit(sa, sb);
          if (hit) add(hit.x, hit.z, a.id, b.id);
        }
      }
      /* T 形 / 端点接入 / 曲线汇入：端点落在另一条路的宽度带内 */
      for (const ep of [a.pts[0], a.pts[a.pts.length - 1]]){
        for (const sb of b.segs){
          const q = distSeg(ep.x, ep.z, sb, projection);
          if (q.d <= reach) add(q.x, q.z, a.id, b.id);
        }
      }
      for (const ep of [b.pts[0], b.pts[b.pts.length - 1]]){
        for (const sa of a.segs){
          const q = distSeg(ep.x, ep.z, sa, projection);
          if (q.d <= reach) add(q.x, q.z, a.id, b.id);
        }
      }
    }
  }
  for (const j of intersections){
    let half = 1.5;
    for (const r of roadRects){
      if (j.roads.indexOf(r.id) >= 0) half = Math.max(half, r.width / 2);
    }
    j.half = half;
    j.x = j.cx; j.z = j.cz;
  }
}

function nearIntersection(x, z, r){
  const rr = r == null ? 2.2 : r;
  for (let i = 0; i < intersections.length; i++){
    const it = intersections[i];
    const dx = x - it.x, dz = z - it.z;
    if (dx * dx + dz * dz <= rr * rr) return true;
  }
  return false;
}

function placeIntersectionFurniture(){
  const c = getCity();
  if (!c) return;
  for (let i = 0; i < intersections.length; i++){
    const it = intersections[i];
    const d = c.districtAt ? c.districtAt(it.x, it.z) : null;
    if (!d || d.kind === 'oldtown') continue;
    const gate = hash2(it.x * 0.73 + i * 2.1, it.z * 0.41 + 3.3);
    const limit = (d.kind === 'downtown' || d.kind === 'commercial') ? 0.78 : 0.52;
    if (gate > limit) continue;
    const nr = nearestRoadPoint(it.x, it.z);
    if (!nr) continue;
    const baseAng = Math.atan2(nr.tangent.z, nr.tangent.x);
    const nearA = it.half + 1.75;
    const nearB = it.half + 2.75;
    let placed = null, placedAng = 0;
    for (const R of [nearA, nearB]){
      for (const k of [0, 1, 2, 3]){
        const ang = baseAng + PI * 0.25 + k * PI * 0.5;
        const px = it.x + Math.cos(ang) * R;
        const pz = it.z + Math.sin(ang) * R;
        if (!inNew(Math.floor(px), Math.floor(pz))) continue;
        const rot = Math.atan2(-(it.z - pz), it.x - px);
        if (tryPlaceCenter('trafficlight', px, pz, rot, { allow: 'yczgao' })){
          placed = { x: px, z: pz }; placedAng = ang; break;
        }
      }
      if (placed) break;
    }
    if (!placed) continue;
    const oppAng = placedAng + PI;
    const ox = it.x + Math.cos(oppAng) * (it.half + 2.2);
    const oz = it.z + Math.sin(oppAng) * (it.half + 2.2);
    const rot2 = Math.atan2(it.x - ox, it.z - oz);
    tryPlaceCenter('crosswalkSign', ox, oz, rot2, { allow: 'yczgao' });
  }
}

function placeCrosswalkSigns(){
  const c = getCity();
  if (!c) return;
  for (let i = 0; i < intersections.length; i++){
    const it = intersections[i];
    const d = c.districtAt ? c.districtAt(it.x, it.z) : null;
    if (!d || d.kind === 'oldtown') continue;
    if (hash2(it.x * 0.91 + i * 1.3, it.z * 0.57 + 7.1) > 0.78) continue;
    const nr = nearestRoadPoint(it.x, it.z);
    if (!nr) continue;
    const baseAng = Math.atan2(nr.tangent.z, nr.tangent.x);
    let done = false;
    for (const R of [it.half + 1.55, it.half + 2.35]){
      for (let k = 0; k < 4; k++){
        const ang = baseAng + PI * 0.25 + k * PI * 0.5;
        const px = it.x + Math.cos(ang) * R;
        const pz = it.z + Math.sin(ang) * R;
        if (tryPlaceCenter('crosswalkSign', px, pz, faceRotAt(px, pz), { allow: 'yczgao' })){ done = true; break; }
      }
      if (done) break;
    }
  }
}

function placeIndustrialSetPieces(){
  const c = getCity();
  if (!c) return;
  let cranes = 0, silos = 0, rails = 0;
  for (let z = Math.floor(south(286)); z < ROWS - 3; z += 8){
    for (let x = 2; x < COLS - 9; x += 8){
      const d = c.districtAt(x + 4, z + 3);
      if (!d || d.kind !== 'industrial') continue;
      const h = hash2(x * 0.37 + 11.7, z * 0.71 + 5.1);
      if (h < 0.055 && cranes < 16){
        if (tryPlace('crane', x, z, 0, { allow: 'g' })){ cranes++; continue; }
      }
      if (h > 0.055 && h < 0.105 && silos < 14){
        if (tryPlace('siloPipe', x + 1, z, 0, { allow: 'g' })){ silos++; continue; }
      }
      if (h > 0.105 && h < 0.17 && rails < 14){
        if (tryPlace('railCar', x, z, 0, { allow: 'g', rail: true })){ rails++; continue; }
      }
    }
  }
  /* 滨水龙门吊 + 货运 */
  for (let z = 20; z < ROWS - 10; z += 46){
    const d = c.districtAt(east(430), z);
    if (!d || d.kind !== 'waterfront') continue;
    for (let k = 0; k < 3; k++){
      const x = Math.floor(east(408 + hash2(z, k) * 46));
      if (tryPlace('crane', x, z + k * 3, 0, { allow: 'c' })) break;
    }
  }
}

function placeWaterfrontBollards(){
  const c = getCity();
  if (!c) return;
  /* 水边系缆桩：贴着水岸的 c/y 格 */
  for (let z = 1; z < ROWS - 1; z++){
    for (let x = 1; x < COLS - 1; x++){
      if (charAt(x, z) !== 'w2') continue;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const dd of dirs){
        const tx = x + dd[0], tz = z + dd[1];
        if (!inNew(tx, tz)) continue;
        const ch = charAt(tx, tz);
        if (ch !== 'c' && ch !== 'y') continue;
        if (hash2(tx * 1.31, tz * 2.17) > 0.32) continue;
        tryPlace('bollard', tx, tz, randRot(tx * 3 + tz), { allow: 'cy' });
      }
    }
  }
  /* 码头货箱 / 油桶带 */
  let n = 0;
  for (let z = 16; z < ROWS - 8; z += 11){
    for (let x = Math.floor(east(398)); x < COLS - 7; x += 11){
      const d = c.districtAt(x + 3, z + 2);
      if (!d || d.kind !== 'waterfront') continue;
      const h = hash2(x * 0.53, z * 0.29 + 8.1);
      if (h < 0.12){
        if (tryPlace('container', x, z, 0, { allow: 'c' })) n++;
      } else if (h < 0.20){
        tryPlace('barrel', x, z, randRot(x + z), { allow: 'c' });
      }
      if (n > 14) break;
    }
  }
}

function placeScaffolds(){
  const c = getCity();
  if (!c || !c.buildings) return;
  let n = 0;
  for (const b of c.buildings){
    if (n >= 26) break;
    if (!b || b.airport || !['downtown','commercial','residential','civic'].includes(c.districtAt(b.x0,b.y0)?.kind)) continue;
    if (!b.floors || b.floors.length < 3) continue;
    if (hash2(b.x0 * 0.91 + 4.4, b.y0 * 1.17 + 2.2) > 0.24) continue;
    const sides = [];
    if (b.entrance && b.entrance.dir) sides.push(b.entrance.dir);
    for (const s of ['S', 'N', 'E', 'W']) if (sides.indexOf(s) < 0) sides.push(s);
    /* 入口所在边放最后；优先背面/侧面 */
    sides.reverse();
    for (const side of sides){
      let x0 = 0, z0 = 0, rot = 0;
      if (side === 'S'){ x0 = b.x0 + 1; z0 = b.y1 + 1; rot = 0; }
      else if (side === 'N'){ x0 = b.x0 + 1; z0 = b.y0 - 1; rot = 0; }
      else if (side === 'E'){ x0 = b.x1 + 1; z0 = b.y0 + 1; rot = PI / 2; }
      else { x0 = b.x0 - 1; z0 = b.y0 + 1; rot = PI / 2; }
      const span = (side === 'S' || side === 'N') ? (b.x1 - b.x0 - 2) : (b.y1 - b.y0 - 2);
      if (span < 4) continue;
      const off = Math.floor(hash2(x0 + n, z0 + 1.7) * (span - 3));
      const ax = (side === 'S' || side === 'N') ? x0 + off : x0;
      const az = (side === 'S' || side === 'N') ? z0 : z0 + off;
      if (tryPlace('constructionScaffold', ax, az, rot, { allow: 'yczgao' })){ n++; break; }
    }
  }
}

/* 工地整套：塔吊 + 围挡 + 材料堆 + 锥桶/警示牌。
   放在随机街具之前，保证大件有完整空地。 */
function placeConstructionSet(){
  const c = getCity();
  if (!c || !c.fillers) return;
  for (const f of c.fillers){
    if (f.kind !== 'construction' || f.under) continue;
    const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
    tryPlaceCenter('crane', cx, cz, 0, { allow: 'ycga' });
    const hoard = [
      { x: f.x0 + 1.6, z: f.y0 + 0.6, rot: 0 },
      { x: f.x0 + 1.6, z: f.y1 + 0.6, rot: 0 },
      { x: f.x0 + 0.6, z: f.y0 + 1.6, rot: PI / 2 }
    ];
    for (const p of hoard) tryPlaceCenter('hoarding', p.x, p.z, p.rot, { allow: 'ycga' });
    tryPlaceCenter('materialPile', f.x1 - 1.6, f.y0 + 1.3, randRot(f.seed), { allow: 'ycga' });
    tryPlaceCenter('warningSign', f.x0 + 0.6, f.y1 + 0.5, 0, { allow: 'ycga' });
    for (let k = 0; k < 4; k++){
      tryPlaceCenter('trafficCone', f.x0 + 1.2 + k * 2.2, f.y1 + 0.5, 0, { allow: 'ycga' });
    }
  }
}

/* 工地大件兜底：城市不一定抽到 construction filler，就沿已有脚手架 /
   卸货区 / 露天仓储补围挡与材料堆，并在工业 'g' 空地上补一台塔吊。 */
function placeConstructionExtras(){
  const c = getCity();
  if (!c) return;
  const has = t => items.some(it => it.type === t);
  const scaffolds = [];
  for (const it of items) if (it.type === 'constructionScaffold') scaffolds.push(it);
  let hp = 0, mp = 0;
  for (const s of scaffolds){
    for (const off of [[2.3, 0.2], [0.2, 2.0], [-2.0, 0.2], [0.2, -2.0]]){
      const x = s.x + off[0], z = s.z + off[1];
      if (hp < 5 && tryPlaceCenter('hoarding', x, z, alongRotAt(x, z), { allow: 'ycga' })) hp++;
      if (mp < 5 && tryPlaceCenter('materialPile', x + 0.8, z + 0.8, randRot(s.seed), { allow: 'ycga' })) mp++;
    }
    if (hp >= 5 && mp >= 5) break;
  }
  if (!has('hoarding') || !has('materialPile') || !has('crane')){
    for (const f of c.fillers){
      if (['loading', 'openstorage', 'containeryard', 'wastetransfer'].indexOf(f.kind) < 0) continue;
      const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
      if (!has('crane') && f.w >= 7 && f.h >= 5) tryPlaceCenter('crane', cx, cz, 0, { allow: 'ycga' });
      if (!has('hoarding')) tryPlaceCenter('hoarding', f.x0 + 1.6, f.y0 + 0.6, 0, { allow: 'ycga' });
      if (!has('materialPile')) tryPlaceCenter('materialPile', f.x1 - 1.6, cz, randRot(f.seed), { allow: 'ycga' });
      if (!has('pipeRack') && f.w >= 5 && f.h >= 2){
        tryPlaceCenter('pipeRack', cx, cz, 0, { allow: 'ycga' });
        tryPlaceCenter('pipeRack', cx, f.y0 + 1, 0, { allow: 'ycga' });
      }
      if (has('hoarding') && has('materialPile') && has('crane') && has('pipeRack')) return;
    }
  }
  if (!has('crane')){
    for (let z = 4; z < ROWS - 8 && !has('crane'); z += 9){
      for (let x = 4; x < COLS - 12 && !has('crane'); x += 9){
        const d = c.districtAt(x, z);
        if (!d || d.kind !== 'industrial') continue;
        const ch = charAt(x, z);
        if (ch !== 'g' && ch !== 'c' && ch !== 'a') continue;
        tryPlaceCenter('crane', x + 3.5, z + 1.5, 0, { allow: 'ycga' });
      }
    }
  }
  if (!has('pipeRack')){
    for (let z = 4; z < ROWS - 4 && !has('pipeRack'); z += 7){
      for (let x = 4; x < COLS - 7 && !has('pipeRack'); x += 7){
        const d = c.districtAt(x, z);
        if (!d || d.kind !== 'industrial') continue;
        const ch = charAt(x, z);
        if (ch !== 'g' && ch !== 'c' && ch !== 'a') continue;
        tryPlaceCenter('pipeRack', x + 2.5, z + 1, 0, { allow: 'ycga' });
      }
    }
  }
  /* 铁路侧线 / 堆场兜底：保证 railCar / siloPipe / pipeRack 至少各 1 件 */
  if (!has('railCar') || !has('siloPipe') || !has('pipeRack') || !has('crane')){
    const yards = ['railsiding', 'openstorage', 'containeryard', 'loading', 'wastetransfer'];
    for (const f of c.fillers){
      if (yards.indexOf(f.kind) < 0) continue;
      const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
      if (!has('railCar') && f.w >= 8 && f.h >= 2){
        tryPlaceCenter('railCar', cx, cz, 0, { allow: 'ycga', rail: true });
        tryPlaceCenter('railCar', cx, cz, PI / 2, { allow: 'ycga', rail: true });
      }
      if (!has('siloPipe') && f.w >= 3 && f.h >= 3) tryPlaceCenter('siloPipe', cx, cz, 0, { allow: 'ycga' });
      if (!has('pipeRack') && f.w >= 5 && f.h >= 2){
        tryPlaceCenter('pipeRack', cx, cz, 0, { allow: 'ycga' });
        tryPlaceCenter('pipeRack', cx, cz, PI / 2, { allow: 'ycga' });
      }
      if (!has('crane') && f.w >= 7 && f.h >= 5) tryPlaceCenter('crane', cx, cz, 0, { allow: 'ycga' });
      if (has('railCar') && has('siloPipe') && has('pipeRack') && has('crane')) break;
    }
  }
  /* 工业区任意 filler 兜底：只保 siloPipe 这类容易抽不到的窄高件 */
  if (!has('siloPipe')){
    for (const f of c.fillers){
      if (f.w < 3 || f.h < 3) continue;
      const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
      const d = c.districtAt(cx, cz);
      if (!d || d.kind !== 'industrial') continue;
      tryPlaceCenter('siloPipe', cx, cz, 0, { allow: 'ycga', rail: true });
      if (!has('siloPipe')) tryPlaceCenter('siloPipe', f.x0 + 1.5, f.y0 + 1.5, 0, { allow: 'ycga', rail: true });
      if (!has('siloPipe')) tryPlaceCenter('siloPipe', f.x1 - 1.5, f.y1 - 1.5, 0, { allow: 'ycga', rail: true });
      if (has('siloPipe')) break;
    }
  }
}

function sampleRoadAt(road, s){
  if (!road || !road.segs.length) return null;
  s = clamp(s, 0, road.total);
  for (let i = 0; i < road.segs.length; i++){
    const seg = road.segs[i];
    if (s <= seg.s0 + seg.len + 0.0001){
      const t = clamp((s - seg.s0) / seg.len, 0, 1);
      return {
        x: seg.ax + (seg.bx - seg.ax) * t,
        z: seg.az + (seg.bz - seg.az) * t,
        tx: seg.tx, tz: seg.tz, nx: seg.nx, nz: seg.nz, seg: seg
      };
    }
  }
  return null;
}

function sidePoint(p, road, side, extra){
  const walk = road.walk != null ? road.walk : 0.8;
  const off = road.width / 2 + Math.max(0.35, walk + .32) + (extra || 0);
  return { x: p.x + p.nx * side * off, z: p.z + p.nz * side * off };
}

function faceRotAt(px, pz){
  const n = nearestRoadPoint(px, pz);
  if (!n || (Math.abs(n.dx) < 0.001 && Math.abs(n.dz) < 0.001)) return 0;
  return Math.atan2(n.dx, n.dz);
}
function armRotAt(px, pz){
  const n = nearestRoadPoint(px, pz);
  if (!n || (Math.abs(n.dx) < 0.001 && Math.abs(n.dz) < 0.001)) return 0;
  return Math.atan2(-n.dz, n.dx);
}
function alongRotAt(px, pz){
  const n = nearestRoadPoint(px, pz);
  if (!n) return 0;
  return Math.atan2(-n.tangent.z, n.tangent.x);
}

function placeLampposts(){
  const c = getCity();
  if (!c) return;
  const density = { downtown: 0.96, commercial: 0.92, residential: 0.66, civic: 0.82, industrial: 0.62, waterfront: 0.84 };
  for (let ri = 0; ri < roadRects.length; ri++){
    const r = roadRects[ri];
    if (!r.walkable || r.total < 24) continue;
    const step = r.width>=5?29:34;
    const off = 7 + hash2(ri * 1.7, 3.3) * 8;
    for (const side of [-1, 1]){
      for (let s = off+(side>0?step*.5:0); s < r.total - 5; s += step){
        const p = sampleRoadAt(r, s);
        if (!p) continue;
        const d0 = c.districtAt(p.x, p.z);
        if (!d0 || d0.kind === 'oldtown') continue;
        if (hash2(p.x * 0.71 + ri, p.z * 1.13 + side * 3.7) > (density[d0.kind] || 0.7)) continue;
        for (const extra of [0.0, 0.8, 1.5]){
          const q = sidePoint(p, r, side, extra);
          if (nearIntersection(q.x, q.z, 4.75)) continue;
          const d = c.districtAt(q.x, q.z);
          if (!d || d.kind === 'oldtown') continue;
          const rot = Math.atan2(-(p.z - q.z), p.x - q.x);
          if (tryPlaceCenter('streetlamp', q.x, q.z, rot, { allow: 'yczgao' })) break;
        }
      }
    }
  }
}

function placeStreetTrees(){
  const c = getCity();
  if (!c) return;
  for (let ri = 0; ri < roadRects.length; ri++){
    const r = roadRects[ri];
    if (!r.walkable || r.total < 30) continue;
    const side = ri % 2 === 0 ? -1 : 1;
    const step = 30;
    const off = 15 + hash2(ri, 7.1) * 8;
    for (let s = off; s < r.total - 4; s += step){
      const p = sampleRoadAt(r, s);
      if (!p) continue;
      const d0 = c.districtAt(p.x, p.z);
      if (!d0 || ['residential', 'civic', 'waterfront'].indexOf(d0.kind) < 0) continue;
      if (hash2(p.x * 2.3, p.z * 1.9) > 0.82) continue;
      for (const extra of [0.9, 1.7, 2.5]){
        const q = sidePoint(p, r, side, extra);
        if (nearIntersection(q.x, q.z, 2.2)) continue;
        const rot = randRot(p.x * 5 + p.z * 3 + ri);
        if (tryPlaceCenter('tree', q.x, q.z, rot, { allow: 'yczao' })) break;
      }
    }
  }
}

function placeBusStops(){
  const c = getCity();
  if (!c) return;
  for (let ri = 0; ri < roadRects.length; ri++){
    const r = roadRects[ri];
    if (!r.walkable || !r.major || r.total < 70) continue;
    for (const frac of [0.28, 0.68]){
      const s = r.total * frac + hash2(ri, frac * 100) * 8 - 4;
      const p = sampleRoadAt(r, s);
      if (!p) continue;
      const d0 = c.districtAt(p.x, p.z);
      if (!d0 || d0.kind === 'oldtown' || d0.kind === 'industrial') continue;
      const side = (ri + Math.floor(frac * 10)) % 2 === 0 ? -1 : 1;
      for (const extra of [0.55, 1.3, 2.1]){
        const q = sidePoint(p, r, side, extra);
        const rot = Math.atan2(p.x-q.x,p.z-q.z);
        if (tryPlaceCenter('busStop', q.x, q.z, rot, { allow: 'cyzao' })) break;
      }
    }
  }
}

/* 沿折线两侧补街具：长椅/花坛/垃圾桶/停车表/导览/霓虹等 */
const STREET_POOL = {
  downtown: [['planter', 3], ['bench', 2], ['trash', 2], ['bollard', 2], ['bikeRack', 1.4], ['newspaperBox', 1], ['vendingMachine', 1], ['neonSign', 1.6], ['parkingMeter', 1.5], ['wayfinding', 1], ['phoneBooth', 0.35], ['parcelLocker', 1.2], ['trafficCone', 0.3]],
  commercial: [['planter', 2], ['bench', 2], ['trash', 2.2], ['bollard', 1], ['bikeRack', 1.5], ['newspaperBox', 1.4], ['vendingMachine', 1.2], ['neonSign', 2], ['parkingMeter', 1.4], ['wayfinding', 1], ['phoneBooth', 0.4], ['parcelLocker', 1.5], ['trafficCone', 0.4]],
  residential: [['tree', 3], ['planter', 2.2], ['bench', 1.5], ['trash', 1.4], ['hydrant', 0.8], ['bikeRack', 1], ['parkingMeter', 1], ['wayfinding', 0.6], ['parcelLocker', 1.0], ['trafficCone', 0.2]],
  civic: [['tree', 3], ['planter', 1.6], ['bench', 2], ['trash', 1.2], ['bollard', 1], ['bikeRack', 1], ['wayfinding', 1]],
  industrial: [['bollard', 1.6], ['trash', 0.8], ['hydrant', 0.6], ['wayfinding', 0.8], ['parkingMeter', 0.7], ['barrel', 0.7], ['trafficCone', 1.4], ['utilityCabinet', 0.9], ['drawerUnit', 0.7]],
  waterfront: [['bollard', 2.4], ['bench', 1.4], ['trash', 1.2], ['planter', 1.2], ['wayfinding', 1], ['neonSign', 0.8], ['barrel', 0.7], ['pallet', 0.5], ['trafficCone', 0.8], ['utilityCabinet', 0.8], ['drawerUnit', 0.6]]
};
function streetType(d, r01){
  const local=districtStreet[d.id];
  if(local && r01<.56)return local[Math.floor(local.length*r01/.56)];
  if(local)r01=(r01-.56)/.44;
  const arr = STREET_POOL[d.kind];
  if (!arr) return null;
  let total = 0;
  for (const a of arr) total += a[1];
  const target = clamp(r01, 0, 0.9999) * total;
  let acc = 0;
  for (const a of arr){ acc += a[1]; if (target <= acc) return a[0]; }
  return arr[arr.length - 1][0];
}

function placeStructuredStreetFurniture(){
  const c = getCity();
  if (!c) return;
  for (let ri = 0; ri < roadRects.length; ri++){
    const r = roadRects[ri];
    if (!r.walkable || r.total < 36) continue;
    const step = r.major?24:28;
    const off = 9 + hash2(ri * 2.7, 11.1) * 9;
    for (const side of [-1, 1]){
      for (let s = off+(side>0?step*.5:0); s < r.total - 5; s += step){
        const p = sampleRoadAt(r, s);
        if (!p) continue;
        const d0 = c.districtAt(p.x, p.z);
        if (!d0 || d0.kind === 'oldtown') continue;
        const gate = hash2(p.x * 1.31 + ri * 2.3, p.z * 0.77 + side * 5.1);
        if (gate > 0.62) continue;
        const type = streetType(d0,hash2(p.x*2.7,p.z*3.1+side*1.97));
        if (!type) continue;
        for (const extra of [0.35, 1.05, 1.8]){
          const q = sidePoint(p, r, side, extra);
          if (nearIntersection(q.x, q.z, 2.3)) continue;
          const rot = Math.atan2(p.x-q.x,p.z-q.z);
          const allow = type === 'tree' ? 'ycz' : (type === 'barrel' || type === 'pallet') ? 'cg' : 'yczg';
          if (tryPlaceCenter(type, q.x, q.z, rot, { allow: allow })) break;
        }
      }
    }
  }
}

// 地面站口斜前方优先布置本区导览。等候点必须正对一条可上客的
// 地面道路；按到站口的距离择优，不能沿旧地图的一个矩形集中投放。
function placeTaxiStands(){
  const c=getCity();
  if(!c)return;
  for(const hub of c.stations||[]){
    if(!c.entryPoint||hub.id===c.site?.terminal?.station)continue;
    let placed=false;
    for(const a of [6.7,9.3,12.4]){
      for(const b of [-7.2,8.4,-9.5,11.6]){
        const q=c.entryPoint(hub,a,b);
        const angle=Math.atan2(hub.entrance.x+.5-q.x,hub.entrance.y+.5-q.z);
        if(tryPlaceCenter('wayfinding',q.x,q.z,angle,{allow:'cyz'})){placed=true;break;}
      }
      if(placed)break;
    }
  }
  const ranked=new Map();
  for(const r of roadRects){
    if(!r.walkable||r.total<43||r.width<3)continue;
    for(let s=14;s<r.total-10;s+=21){
      const p=sampleRoadAt(r,s);
      if(!p||nearIntersection(p.x,p.z,r.width*.5+4))continue;
      const d=c.districtAt(p.x,p.z);
      if(!d||!['downtown','commercial','waterfront'].includes(d.kind))continue;
      let score=r.major?0:22,distance=Infinity;
      for(const hub of c.stations||[])
        distance=Math.min(distance,Math.hypot(hub.entrance.x+.5-p.x,hub.entrance.y+.5-p.z));
      score+=distance;
      if(!ranked.has(d.id))ranked.set(d.id,[]);
      ranked.get(d.id).push({p,r,score});
    }
  }
  for(const [id,points] of ranked){
    points.sort((a,b)=>a.score-b.score);
    let remaining=id==='downtown'||id==='commercial'?2:1;
    for(const {p,r} of points){
      for(const side of [-1,1]){
        const q=sidePoint(p,r,side,1.04);
        if(c.districtAt(q.x,q.z)?.id!==id)continue;
        if(tryPlaceCenter('taxiStand',q.x,q.z,Math.atan2(p.x-q.x,p.z-q.z),{allow:'cy'})){
          remaining--;break;
        }
      }
      if(!remaining)break;
    }
  }
}

function placePlaygrounds(){
  const c = getCity();
  if (!c) return;
  let n = 0;
  const limit=new Map();
  for(let z=4;z<ROWS-6 && n<26;z+=10){
    for (let x = 4; x < COLS - 6 && n < 26; x += 10){
      const d = c.districtAt(x + 1, z + 1);
      if (!d || (d.kind !== 'residential' && d.kind !== 'civic')) continue;
      if (charAt(x + 1, z + 1) !== 'z') continue;
      if (hash2(x * 0.77 + 3.1, z * 0.31 + 9.7) > 0.18) continue;
      const count=limit.get(d.id)||0;
      if(count<4 && tryPlace('playground',x,z,0,{allow:'z'})){
        n++;limit.set(d.id,count+1);
      }
    }
  }
}

function placeParkFences(){
  let perChunk = new Map();
  for (let z = 1; z < ROWS - 2; z++){
    for (let x = 1; x < COLS - 2; x++){
      if (charAt(x, z) !== 'z') continue;
      const northEdge = charAt(x, z - 1) !== 'z' && charAt(x, z - 1) !== null;
      const westEdge = charAt(x - 1, z) !== 'z' && charAt(x - 1, z) !== null;
      if (!northEdge && !westEdge) continue;
      if (hash2(x * 0.53 + 8.1, z * 0.91) > 0.20) continue;
      const key = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
      const cnt = perChunk.get(key) || 0;
      if (cnt >= 2) continue;
      const rot = northEdge ? 0 : PI / 2;
      if (tryPlace('parkFence', x, z, rot, { allow: 'z' })){
        perChunk.set(key, cnt + 1);
      }
    }
  }
}

function placeBillboards(){
  const c = getCity();
  if (!c) return;
  let n = 0;
  const limit=new Map();
  for (let z = 3; z < ROWS - 4 && n < 42; z += 9){
    for (let x = 2; x < COLS - 4 && n < 42; x += 9){
      const d = c.districtAt(x + 1, z + 1);
      if (!d || ['downtown', 'commercial', 'waterfront'].indexOf(d.kind) < 0) continue;
      if (hash2(x * 0.93 + 2.7, z * 0.37 + 4.1) > 0.10) continue;
      const count=limit.get(d.id)||0;
      if(count>=(d.kind==='waterfront'?3:7))continue;
      const nr=nearestRoadPoint(x+.5,z+.5);
      if(!nr||nr.clearance>9||nearIntersection(x,z,9))continue;
      if(tryPlace('billboard',x,z,faceRot(x,z),{allow:'cg'})){
        n++;limit.set(d.id,count+1);
      }
    }
  }
}

function placeCivicSculptures(){
  const c=getCity();
  if(!c)return;
  for(const d of c.districts||[]){
    if(d.kind!=='civic')continue;
    let remaining=3;
    for(let z=d.y0+3;z<d.y1-1&&remaining;z+=11)
      for(let x=d.x0+3;x<d.x1-1&&remaining;x+=11){
        if(c.districtAt(x,z)?.id!==d.id||charAt(x,z)!=='z'||hash2(x*.41,z*.83)>.29)continue;
        if(tryPlace('sculpture',x,z,0,{allow:'z'}))remaining--;
      }
  }
}

function placeInteractivePlazas(){
  const c=getCity();
  if(!c)return;
  // 商业街、码头优先食品车，社区优先快递柜，工业区保留饮料机。
  // 以分区边界收集候选点，按固定种子取样，避免配额全部落在北边几条街。
  const quotas={residential:[0,4,2],commercial:[3,3,3],downtown:[2,2,3],
    waterfront:[2,1,3],civic:[1,0,3],industrial:[0,1,2]};
  const types=['foodStall','parcelLocker','vendingMachine'];
  for(const d of c.districts||[]){
    if(!quotas[d.kind])continue;
    const qty=quotas[d.kind].slice(),points=[];
    if(d.id==='cape-village')qty[0]=1;
    for(let z=d.y0+2;z<=d.y1;z+=6)for(let x=d.x0+2;x<=d.x1;x+=6){
      const ch=charAt(x,z);
      if(!ch||!'czyg'.includes(ch)||c.districtAt(x,z)?.id!==d.id||occ[idx(x,z)]||
         entranceMask[idx(x,z)]||c.isReserved?.(x,z)||designedLots.has(c.fillAt?.(x,z)?.kind))continue;
      points.push({x,z,order:hash2(x*1.13+9.1,z*.81+4.7)});
    }
    points.sort((a,b)=>a.order-b.order);
    for(const {x,z} of points){
      if(!qty.some(Boolean))break;
      const offset=Math.floor(hash2(x*2.1,z*3.3)*3);
      for(let k=0;k<3;k++){
        const i=(offset+k)%3;
        if(!qty[i])continue;
        const allow=i===0?'cz':d.kind==='industrial'?'cgy':'czy';
        if(tryPlace(types[i],x,z,faceRot(x,z),{allow})){qty[i]--;break;}
      }
    }
  }
}

/* 按区加权的随机街具 */
const poolCache = new Map();
function poolFor(kind, ch){
  const key = kind + '|' + ch;
  if (poolCache.has(key)) return poolCache.get(key);
  const arr = (POOLS[kind] || []).filter(p => p.chars.indexOf(ch) >= 0);
  let total = 0;
  for (const p of arr) total += p.w;
  const out = { arr: arr, total: total };
  poolCache.set(key, out);
  return out;
}
function pickType(pool, r){
  let acc = 0;
  for (const p of pool.arr){
    acc += p.w;
    if (r <= acc) return p.t;
  }
  return pool.arr.length ? pool.arr[pool.arr.length - 1].t : null;
}

const FALLBACK = {
  downtown: ['trash', 'planter', 'bollard'],
  commercial: ['trash', 'planter', 'bollard'],
  residential: ['trash', 'planter', 'bench'],
  civic: ['trash', 'planter', 'bench'],
  industrial: ['barrel', 'pallet', 'bollard'],
  waterfront: ['bollard', 'barrel', 'trash']
};

function placeRandomFurniture(){
  const c = getCity();
  if (!c) return;
  for (let z = 0; z < ROWS; z++){
    for (let x = 0; x < COLS; x++){
      if (!inNew(x, z)) continue;
      const ch = charAt(x, z);
      if (ch !== 'y' && ch !== 'c' && ch !== 'z' && ch !== 'g') continue;
      const i = idx(x, z);
      if (occ[i] || entranceMask[i] || c.isReserved?.(x,z)) continue;
      const d = c.districtAt(x, z);
      if (!d || d.kind === 'oldtown') continue;
      const dens = DENSITY[d.kind];
      if (!dens) continue;
      const p = dens[ch];
      if (!p) continue;
      if (hash2(x * 1.13 + 7.7, z * 0.71 + 3.9) > p) continue;
      const pool = poolFor(d.kind, ch);
      if (!pool.arr.length) continue;
      const type = pickType(pool, hash2(x * 3.1 + 0.7, z * 1.7 + 8.3) * pool.total);
      if (!type) continue;
      const rot = typeRot(type, x, z, x * 13 + z * 7);
      if (tryPlace(type, x, z, rot, { allow: ch })) continue;
      const fb = FALLBACK[d.kind];
      if (fb){
        const ft = fb[Math.floor(hash2(x * 2.3, z * 4.1) * fb.length) % fb.length];
        tryPlace(ft, x, z, randRot(x + z * 3), { allow: ch });
      }
    }
  }
}

/* =========================================================
   1.2.0 填充物配套 / 水岸 / 桥下
   ---------------------------------------------------------
   放置顺序：岸线 → 桥下 → 每块 filler 的配套 → 空地补位。
   所有落点仍走 tryPlaceCenter（不压 '='、不挡入口 3 格、不进建筑）。
   ========================================================= */

const FILLER_KIT = {
  market:          ['stallTable', 'trash', 'stringLight', 'crate'],
  nightmarket:     ['stallTable', 'stringLight', 'trash', 'crate', 'stringLight'],
  tempmarket:      ['stallTable', 'crate', 'stringLight', 'trash'],
  fishmarket:      ['stallTable', 'crate', 'trash', 'fishingNet'],
  pocketpark:      ['bench', 'gardenLamp', 'trash', 'bikeRack'],
  setbackgarden:   ['gardenLamp', 'bench', 'trash', 'bikeRack'],
  communitygarden: ['bench', 'gardenLamp', 'trash', 'bikeRack'],
  allotment:       ['gardenLamp', 'bench', 'trash', 'bikeRack'],
  dogpark:         ['bench', 'gardenLamp', 'trash', 'bikeRack'],
  maze:            ['gardenLamp', 'bench', 'trash', 'bikeRack'],
  opencinema:      ['bench', 'gardenLamp', 'trash', 'bikeRack'],
  playground:      ['bench', 'drinkingFountain', 'trash'],
  basketball:      ['courtBench', 'waterBucket', 'ball'],
  tennis:          ['courtBench', 'waterBucket', 'ball'],
  skate:           ['courtBench', 'waterBucket', 'ball'],
  underskate:      ['courtBench', 'waterBucket', 'ball'],
  parking:         ['lotLamp', 'parkingMeter', 'trafficCone'],
  construction:    ['hoarding', 'trafficCone', 'warningSign', 'materialPile'],
  dock:            ['mooringBollard', 'crate', 'fishingNet', 'lifeRing'],
  boardwalk:       ['mooringBollard', 'crate', 'fishingNet', 'lifeRing'],
  pier:            ['mooringBollard', 'crate', 'fishingNet', 'lifeRing'],
  plaza:           ['cafeTable', 'planter', 'newspaperBox', 'trash'],
  cafe:            ['cafeTable', 'planter', 'newspaperBox', 'trash'],
  newsstands:      ['newspaperBox', 'trash', 'bench'],
  bikeshare:       ['bikeRack', 'trash', 'newspaperBox'],
  art:             ['bench', 'planter', 'trash', 'newspaperBox'],
  fountain:        ['bench', 'planter', 'trash', 'cafeTable'],
  pool:            ['bench', 'planter', 'trash', 'cafeTable'],
  steps:           ['bench', 'planter', 'trash', 'cafeTable'],
  courtyard:       ['bench', 'planter', 'trash', 'bikeRack'],
  loading:         ['pallet', 'crate', 'trafficCone', 'barrel'],
  openstorage:     ['crate', 'barrel', 'pallet', 'trafficCone'],
  containeryard:   ['crate', 'barrel', 'pallet', 'trafficCone'],
  railsiding:      ['crate', 'barrel', 'pallet', 'trafficCone'],
  compost:         ['crate', 'barrel', 'pallet', 'warningSign'],
  wastetransfer:   ['trash', 'crate', 'trafficCone', 'warningSign'],
  substation:      ['warningSign', 'trafficCone', 'crate', 'utilityCabinet'],
  walled:          ['bench', 'planter', 'trash', 'bikeRack'],
  busterminal:     ['bench', 'trash', 'wayfinding', 'lotLamp'],
  _default:        ['trash', 'bench', 'planter']
};
const UNDER_KIT = ['crashBarrier', 'graffitiBoard', 'cornerLamp', 'crate', 'trafficCone'];
const FILLER_TINY = ['trash', 'crate', 'newspaperBox', 'gardenLamp', 'ball', 'waterBucket',
  'tireBumper', 'lifeRing', 'mooringBollard', 'warningSign', 'trafficCone', 'stallTable'];

const fillerCellCache = new Map();
function fillerCells(f){
  let list = fillerCellCache.get(f.id);
  if (list) return list;
  list = [];
  for (let z = f.y0; z <= f.y1; z++){
    for (let x = f.x0; x <= f.x1; x++){
      list.push({
        x: x + 0.5, z: z + 0.5,
        edge: (x === f.x0 || x === f.x1 || z === f.y0 || z === f.y1) ? 0 : 1,
        h: hash2(x * 1.37 + f.seed * 0.0001, z * 0.91 - f.seed * 0.0002)
      });
    }
  }
  list.sort((a, b) => a.edge - b.edge || a.h - b.h);
  fillerCellCache.set(f.id, list);
  return list;
}

function fillerRot(type, x, z, salt){
  if (type === 'hoarding' || type === 'crashBarrier' || type === 'graffitiBoard' ||
      type === 'fishingNet' || type === 'parkFence') return alongRotAt(x, z);
  if (type === 'bench' || type === 'courtBench' || type === 'stallTable' || type === 'lifeRing') return faceRotAt(x, z);
  return randRot(salt);
}

function placeFillerCompanions(){
  const c = getCity();
  if (!c || !c.fillers || !c.fillers.length) return;
  const list = c.fillers;
  for (let i = 0; i < list.length; i++){
    const f = list[i];
    if(designedLots.has(f.kind)||STREET_SPACE.reservedLot(f))continue;
    const area = (f.w || 1) * (f.h || 1);
    const kit = f.under ? UNDER_KIT : (FILLER_KIT[f.kind] || FILLER_KIT._default);
    const shore = f.kind === 'dock' || f.kind === 'boardwalk' || f.kind === 'pier';
    let want = f.under ? 3 : (area <= 6 ? 1 : area <= 24 ? 2 : area <= 96 ? 3 : 4);
    if (!f.under && ['market', 'nightmarket', 'tempmarket', 'fishmarket', 'dock', 'boardwalk', 'playground'].indexOf(f.kind) >= 0) want += 2;
    const cells = fillerCells(f);
    if (!cells.length) continue;
    let placed = 0;
    const off = f.under ? 0 : Math.floor(rng(f.seed, 7) * kit.length);
    const base = Math.floor(rng(f.seed, 9) * cells.length);
    const stride = Math.max(1, Math.floor(cells.length / Math.max(1, want)));
    for (let k = 0; k < want; k++){
      const type = kit[(off + k) % kit.length];
      if (f.under && f.deckY != null && propHeight(type) > f.deckY - 1) continue;
      for (let t = 0; t < 10; t++){
        const p = cells[(base + k * stride + t * 3) % cells.length];
        if (tryPlaceCenter(type, p.x, p.z, fillerRot(type, p.x, p.z, f.seed + k), { allow: 'yczga', shore: shore })){
          placed++;
          break;
        }
      }
    }
  }
}

/* 岸线：沿每个 waterRects 的陆地边缘走，每 4–7 格放一件，循环
   防撞轮胎 / 系缆桩 / 货箱 / 渔具 / 救生圈；每 3 个锚点补一盏码头灯。 */
function placeWaterEdgeSets(){
  const c = getCity();
  if (!c || !c.waterRects) return;
  const cycle = ['tireBumper', 'mooringBollard', 'crate', 'fishingNet', 'lifeRing'];
  let seq = 0;
  for (const r of c.waterRects){
    const per = [];
    for (let x = r.x0; x <= r.x1; x++) per.push({ x: x, z: r.y0 - 1, ix: 0, iz: -1 });
    for (let z = r.y0; z <= r.y1; z++) per.push({ x: r.x1 + 1, z: z, ix: 1, iz: 0 });
    for (let x = r.x1; x >= r.x0; x--) per.push({ x: x, z: r.y1 + 1, ix: 0, iz: 1 });
    for (let z = r.y1; z >= r.y0; z--) per.push({ x: r.x0 - 1, z: z, ix: -1, iz: 0 });
    const land = per.filter(p => {
      if (!inNew(p.x, p.z)) return false;
      const ch = charAt(p.x, p.z);
      if (ch !== 'y' && ch !== 'c' && ch !== 'g' && ch !== 'a' && ch !== 'z') return false;
      return charAt(p.x - p.ix, p.z - p.iz) === 'w2';
    });
    if (!land.length) continue;
    const cx = (r.x0 + r.x1 + 1) / 2, cz = (r.y0 + r.y1 + 1) / 2;
    let s = 0;
    while (s < land.length){
      const cell = land[s];
      const type = cycle[seq % cycle.length];
      seq++;
      const rot = Math.atan2(cx - cell.x - 0.5, cz - cell.z - 0.5);
      let placed = false;
      const cands = [
        { x: cell.x + 0.5, z: cell.z + 0.5 },
        { x: cell.x + 0.5 + cell.ix * 0.9, z: cell.z + 0.5 + cell.iz * 0.9 },
        { x: cell.x + 0.5 + cell.ix * 1.8, z: cell.z + 0.5 + cell.iz * 1.8 },
        { x: cell.x + 0.5 - cell.ix * 0.6, z: cell.z + 0.5 - cell.iz * 0.6 }
      ];
      for (const p of cands){
        if (tryPlaceCenter(type, p.x, p.z, rot, { allow: 'ycga', shore: true })){ placed = true; break; }
      }
      if (placed && seq % 3 === 0){
        const lx = cell.x + 0.5 + cell.ix * 0.9, lz = cell.z + 0.5 + cell.iz * 0.9;
        tryPlaceCenter('dockLight', lx, lz, rot, { allow: 'ycga', shore: true });
      }
      s += 4 + Math.floor(hash2(r.x0 + s * 0.7, r.y0 - s * 1.3) * 4);
    }
  }
}

/* 高架桥下：沿 deck 中心线采样，在桥面投影内、靠桥墩一侧放
   防撞墩 + 涂鸦板 + 暗角灯；这些件净高都 < 2.3m，低于 deckY-1。 */
function placeUnderDeckSets(){
  const c = getCity();
  if (!c || !c.highways) return;
  let n = 0;
  for (const h of c.highways){
    if (h.kind !== 'deck' || !h.points || h.points.length < 12) continue;
    const pts = h.points;
    for (let i = 10; i < pts.length - 10 && n < 42; i += 16){
      const p = pts[i], q = pts[Math.min(i + 2, pts.length - 1)];
      let dx = q.x - p.x, dz = q.z - p.z;
      const L = Math.hypot(dx, dz) || 1;
      dx /= L; dz /= L;
      const nx = -dz, nz = dx, half = (p.w || 8) * 0.5;
      if ((p.y || 0) < 3.8) continue;
      const rot = Math.atan2(dx, dz);
      const offs = [-(half - 1.0), half - 1.0, -(half - 2.2), half - 2.2];
      for (const off of offs){
        if (Math.abs(off) > half - 0.4) continue;
        const px = p.x + nx * off, pz = p.z + nz * off;
        const tx = Math.floor(px), tz = Math.floor(pz);
        if (!inNew(tx, tz)) continue;
        const ch = charAt(tx, tz);
        if (ch !== 'c' && ch !== 'a' && ch !== 'y' && ch !== 'g' && ch !== 'z') continue;
        if (tryPlaceCenter('crashBarrier', px, pz, rot + PI / 2, { allow: 'ycga' })){
          tryPlaceCenter('graffitiBoard', px + nx * 1.5, pz + nz * 1.5, rot, { allow: 'ycga' });
          tryPlaceCenter('cornerLamp', px - dx * 1.3, pz - dz * 1.3, rot, { allow: 'ycga' });
          n++;
          break;
        }
      }
    }
  }
}

/* ---------- filler 覆盖率（2 格内至少 1 件 CP3 道具） ---------- */
function makeItemGrid(){
  const grid = new Map();
  for (const it of items){
    const k = Math.floor(it.x) + ',' + Math.floor(it.z);
    let arr = grid.get(k);
    if (!arr){ arr = []; grid.set(k, arr); }
    arr.push(it);
  }
  return grid;
}
function fillerIsCovered(f, grid){
  const x0 = f.x0, x1 = f.x1 + 1, z0 = f.y0, z1 = f.y1 + 1;
  for (let z = Math.floor(z0) - 2; z <= Math.floor(z1) + 2; z++){
    for (let x = Math.floor(x0) - 2; x <= Math.floor(x1) + 2; x++){
      const arr = grid.get(x + ',' + z);
      if (!arr) continue;
      for (const it of arr){
        const dx = it.x < x0 ? x0 - it.x : it.x > x1 ? it.x - x1 : 0;
        const dz = it.z < z0 ? z0 - it.z : it.z > z1 ? it.z - z1 : 0;
        if (dx * dx + dz * dz <= 4.0001) return true;
      }
    }
  }
  return false;
}
function computeFillerCoverage(){
  const c = getCity();
  if (!c || !c.fillers) return { total: 0, covered: 0, ratio: 1, byKind: {}, missing: [] };
  const grid = makeItemGrid();
  let covered = 0;
  const byKind = {}, missing = [];
  for (const f of c.fillers){
    const bk = byKind[f.kind] || (byKind[f.kind] = { total: 0, covered: 0 });
    bk.total++;
    if (fillerIsCovered(f, grid)){ covered++; bk.covered++; }
    else if (missing.length < 80) missing.push(f.id);
  }
  return { total: c.fillers.length, covered: covered, ratio: covered / c.fillers.length, byKind: byKind, missing: missing };
}
function coverMissingFillers(){
  const c = getCity();
  if (!c || !c.fillers) return 0;
  let grid = makeItemGrid();
  let added = 0;
  for (const f of c.fillers){
    if (fillerIsCovered(f, grid)) continue;
    const cells = fillerCells(f);
    if (!cells.length) continue;
    const shore = f.kind === 'dock' || f.kind === 'boardwalk' || f.kind === 'pier';
    const off = Math.floor(rng(f.seed, 13) * FILLER_TINY.length);
    let ok = false;
    for (let k = 0; k < FILLER_TINY.length && !ok; k++){
      const type = FILLER_TINY[(off + k) % FILLER_TINY.length];
      if (f.under && f.deckY != null && propHeight(type) > f.deckY - 1) continue;
      for (let t = 0; t < 8; t++){
        const p = cells[(Math.floor(rng(f.seed, t + 21) * cells.length) + t * 5) % cells.length];
        const made = tryPlaceCenter(type, p.x, p.z, fillerRot(type, p.x, p.z, f.seed + k), { allow: 'yczga', shore: shore });
        if (made){
          added++;
          ok = true;
          const key = Math.floor(made.x) + ',' + Math.floor(made.z);
          let arr = grid.get(key);
          if (!arr){ arr = []; grid.set(key, arr); }
          arr.push(made);
          break;
        }
      }
    }
  }
  return added;
}

/* 20×20 窗口补类别：只给仍缺第 3 类的窗口补一件对应类别小物。 */
const CATEGORY_TYPES = {
  green: ['planter', 'tree'],
  street: ['wayfinding', 'streetlamp'],
  retail: ['newspaperBox', 'cafeTable'],
  industry: ['crate', 'barrel', 'trafficCone'],
  art: ['graffitiBoard', 'sculpture'],
  furniture: ['bench', 'trash']
};
function fillBadWindows(vac){
  if (!vac){
    vacancyCache = null;
    vac = computeVacancy();
  }
  if (!vac.badWindows) return 0;
  let added = 0;
  for (const w of vac.badWindowList){
    const have = {};
    for (const c of w.cats) have[c] = 1;
    let ok = false;
    for (const cat in CATEGORY_TYPES){
      if (have[cat]) continue;
      const types = CATEGORY_TYPES[cat];
      for (let t = 0; t < types.length && !ok; t++){
        for (let n = 0; n < 24 && !ok; n++){
          const x = w.x + 2 + Math.floor(hash2(w.x * 1.7 + n * 3.1, w.z * 0.9 + n * 1.3) * 16);
          const z = w.z + 2 + Math.floor(hash2(w.x * 0.8 + n * 2.3, w.z * 1.9 + n * 4.1) * 16);
          if (tryPlaceCenter(types[t], x + 0.5, z + 0.5, randRot(n + w.x), { allow: 'yczga' })){
            added++;
            ok = true;
          }
        }
      }
      if (ok) break;
    }
  }
  vacancyCache = null;
  return added;
}

/* ---------------- 场景构建 ---------------- */
function makeMaterials(){
  const t = buildTextures();
  const std = (rough, metal, flat) => new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: rough, metalness: metal, flatShading: !!flat
  });
  return {
    solid: std(0.80, 0.16, false),
    metal: std(0.46, 0.58, false),
    foliage: std(.94,.02,false),
    glass: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.18, metalness: 0.12,
      transparent: true, opacity: 0.42, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false
    }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    sign: new THREE.MeshBasicMaterial({
      map: t.sign, vertexColors: true, side: THREE.DoubleSide, toneMapped: false
    }),
    bb0: new THREE.MeshBasicMaterial({ map: t.billboard0, side: THREE.DoubleSide, toneMapped: false }),
    bb1: new THREE.MeshBasicMaterial({ map: t.billboard1, side: THREE.DoubleSide, toneMapped: false }),
    neon: new THREE.MeshBasicMaterial({
      map: t.neon, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.FrontSide, toneMapped: false
    }),
    pool: new THREE.MeshBasicMaterial({
      map: t.pool, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, vertexColors: true, toneMapped: false,
      opacity: 0.86
    })
  };
}

function ensureChunk(cx, cz){
  const key = cx + ',' + cz;
  let ch = chunkMap.get(key);
  if (!ch){
    ch = {
      cx: cx, cz: cz, key: key, group: null, meshes: [],
      items: [], itemCount: 0, bulbs: 0, pools: 0,
      visible: false, phase: hash2(cx * 1.7, cz * 2.3) * PI * 2,
      bulbMesh: null, bulbData: null, poolMat: null,
      tris: 0
    };
    chunkMap.set(key, ch);
    chunkList.push(ch);
  }
  return ch;
}

function buildChunks(){
  for (const it of items){
    const cx = clamp(Math.floor(it.x / CHUNK), 0, Math.ceil(COLS / CHUNK) - 1);
    const cz = clamp(Math.floor(it.z / CHUNK), 0, Math.ceil(ROWS / CHUNK) - 1);
    const ch = ensureChunk(cx, cz);
    ch.items.push(it);
  }
  for (const ch of chunkList){
    const B = new ChunkBuilder(ch.cx, ch.cz);
    for (const it of ch.items){
      const fn = BUILDERS[it.type];
      if (!fn) continue;
      // 记录合批前后的区间，碰撞时只折断命中的这一件，保留邻居和光池。
      const before={};
      for(const [name,b] of Object.entries(B.buckets))before[name]=b.pos.length;
      const bulb=B.bulbs.length,pool=B.poolData.length;
      B.begin(it);
      try { fn(B, it); } catch (e){
        if (typeof console !== 'undefined' && console.warn) console.warn('CP3 prop failed', it.type, e);
      }
      it.slices=[];
      for(const [name,b] of Object.entries(B.buckets)){
        const first=before[name]||0;
        if(b.pos.length!==first)it.slices.push({name,first,end:b.pos.length});
      }
      for(let j=bulb;j<B.bulbs.length;j++)B.bulbs[j].owner=it;
      if(B.bulbs.length>bulb)it.slices.push({name:'bulbs',first:bulb*16,end:B.bulbs.length*16});
      if(B.poolData.length>pool)it.pools=B.poolData.slice(pool);
      B.itemCount++;
    }
    ch.pools = B.poolData.length;
    ch.poolData = B.poolData;
    const built = B.finalize(mats);
    ch.group = built.group;
    ch.meshes = built.meshes;
    for (const m of built.meshes){
      ch.tris += m.tris;
      if (m.name === 'bulbs'){
        ch.bulbMesh = m.mesh;
        ch.bulbData = B.bulbs;
        ch.bulbs = B.bulbs.length;
      }
    }
    ch.group.visible = false;
    root.add(ch.group);
  }
  buildPoolMesh();
  for(const ch of chunkList)for(const it of ch.items){
    if(!it.slices?.length)continue;
    it.family='props';
    it.fragments=[];
    for(const a of it.slices){
      const m=ch.meshes.find(m=>m.name===a.name);
      if(m)CITYPARTS.bind(it,m.instanced?m.mesh.instanceMatrix:m.mesh.geometry.attributes.position,a.first,a.end,m.instanced?m.mesh.instanceColor:m.mesh.geometry.attributes.color);
    }
    if(poolMesh && it.pools)for(const p of it.pools)
      CITYPARTS.bind(it,poolMesh.instanceMatrix,p.index*16,(p.index+1)*16);
    CITYPARTS.bounds(it,it.x,it.gy,it.z,it.fw||1,propHeight(it.type),it.fd||1);
  }
}

/* 全城光池合成 1 个 InstancedMesh：加色圆片，y≥0.045，按镜头距离逐片淡出。
   这样地块再多也只有 1 个 draw call，且远处光池不会糊成一片。 */
function buildPoolMesh(){
  poolData = [];
  for (const ch of chunkList){
    if (ch.poolData && ch.poolData.length){
      for (const p of ch.poolData) poolData.push(p);
    }
  }
  if (!poolData.length) return;
  const geo = new THREE.PlaneGeometry(1, 1);
  poolMat = new THREE.MeshBasicMaterial({
    map: TEX.pool, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, opacity: 0.62
  });
  const im = new THREE.InstancedMesh(geo, poolMat, poolData.length);
  im.name = 'cp3:pools';
  im.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const dummy = new THREE.Object3D();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0, 'YXZ'));
  const c = new THREE.Color();
  for (let i = 0; i < poolData.length; i++){
    const p = poolData[i];p.index=i;
    dummy.position.set(p.x, p.y, p.z);
    dummy.quaternion.copy(q);
    dummy.scale.set(p.r * 2, p.r * 2, 1);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    c.setRGB(p.c[0], p.c[1], p.c[2]);
    im.setColorAt(i, c);
    p.base = [p.c[0], p.c[1], p.c[2]];
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor){
    im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor.needsUpdate = true;
  }
  im.frustumCulled = false;
  im.renderOrder = 3;
  root.add(im);
  poolMesh = im;
}

function clearAll(){
  if (root){
    root.traverse(o => {
      if (o.isMesh){
        if (o.geometry) o.geometry.dispose();
        if (o.material) { try { o.material.dispose(); } catch (e){} }
      }
    });
    if (root.parent) root.parent.remove(root);
  }
  if (mats){
    for (const k in mats){
      try { mats[k].dispose(); } catch (e){}
    }
  }
  if (TEX){
    for (const k in TEX){ try { TEX[k].dispose(); } catch (e){} }
    TEX = null;
  }
  root = null; mats = null; city = null; ground = null;
  roadRects = []; roadGrid = new Map(); entranceTiles = []; entranceMask = null; occ = null;
  roadBlocks = []; nearestCache = null;
  items = []; playableItems=null; chunkList = []; chunkMap = new Map(); intersections = []; chunkLimits = new Map();
  fillerCellCache.clear();
  poolMesh = null; poolData = []; poolMat = null;
  statsCache = null; interactCache = null; vacancyCache = null; lastCamX = lastCamZ = 1e9; lastVisible = -1;
  time = 0; animAcc = 0; visTimer = 0;
}

function buildAll(){
  streetSpace.clear();
  // 完整的球场、园林、车场和工地由各自模块一次布置。
  designedLots.clear();
  for(const layer of [window.CG3,window.CW3]){
    for(const kind of layer?.KINDS||[])designedLots.add(kind);
  }
  const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const c = getCity();
  if (!c){
    root = new THREE.Group();
    root.name = 'cp3:root:empty';
    return root;
  }
  city = c;
  districtColours(c);
  ground = computeGround();
  if (!ground){
    root = new THREE.Group();
    root.name = 'cp3:root:empty';
    return root;
  }
  roadRects = computeRoads();
  buildRoadGrid();
  nearestCache = new Array(2048);
  computeEntrances();
  buildEntranceMask();
  occ = new Uint8Array(COLS * ROWS);
  chunkLimits = new Map();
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
  // 新城保留空地和轴线，避免为了统计覆盖率把活动场地重新塞满。
  if (!c.site && computeFillerCoverage().ratio < 0.96) coverMissingFillers();
  vacancyCache = null;
  if(!c.site){
    const vac0 = computeVacancy();
    if (vac0.badWindows > 0) fillBadWindows(vac0);
  }

  nearestCache = null;
  mats = makeMaterials();
  window.SURFACE3?.group(mats,{solid:'mixedProp',metal:'metal',foliage:'foliage',glass:'glass'});
  root = new THREE.Group();
  root.name = 'cp3:root';
  root.matrixAutoUpdate = false;
  buildChunks();
  buildMs = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
  buildAt = Date.now();
  return root;
}

/* ---------------- 可见性 / 动画 ---------------- */
function updateVisibility(camX, camZ, state){
  let useFrustum = false;
  const cam = state && state.camera;
  if (cam && cam.isCamera && cam.projectionMatrix){
    try {
      cam.updateMatrixWorld();
      _projScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      _frustum.setFromProjectionMatrix(_projScreen);
      useFrustum = true;
    } catch (e){ useFrustum = false; }
  }
  let visible = 0;
  const streetRange = state?.wave ? 175 : VIEW_DIST;
  const vd2 = streetRange * streetRange;
  const retain2 = (streetRange + 6) ** 2;
  for (let i = 0; i < chunkList.length; i++){
    const ch = chunkList[i];
    const cx = ch.cx * CHUNK + CHUNK / 2, cz = ch.cz * CHUNK + CHUNK / 2;
    const dx = Math.max(0, Math.abs(camX - cx) - CHUNK / 2);
    const dz = Math.max(0, Math.abs(camZ - cz) - CHUNK / 2);
    // 出界多保留几格，避免在街角来回移动时反复闪现。
    let vis = dx * dx + dz * dz <= (ch.visible ? retain2 : vd2);
    if (vis && useFrustum){
      _sphere.center.set(cx, 8, cz);
      _sphere.radius = 24;
      vis = _frustum.intersectsSphere(_sphere);
    }
    if (ch.group) ch.group.visible = vis;
    ch.visible = vis;
    if (vis) visible++;
  }
  lastVisible = visible;
  lastCamX = camX; lastCamZ = camZ;
}

function ease01(x){ x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
function billboardOffset(t, phase, cycle){
  const x = (t + phase) / cycle;
  const idx = Math.floor(x), f = x - idx;
  const slide = ease01((f - 0.90) / 0.10);
  return ((idx + slide) * 0.25) % 1;
}

function animate(speed){
  const lamps=globalThis.DAY3?.view.lamps??1;
  if(poolMat)poolMat.opacity=.62*lamps;
  if(mats?.glow)mats.glow.color.setScalar(.48+.8*lamps);
  time += speed;
  if (TEX){
    if (TEX.billboard0) TEX.billboard0.offset.y = billboardOffset(time, 0.0, 4.8);
    if (TEX.billboard1) TEX.billboard1.offset.y = billboardOffset(time, 1.7, 5.5);
    if (mats && mats.neon) mats.neon.opacity = (.24+.76*lamps)*(.93+.07*Math.sin(time*3.1));
  }
  const c = new THREE.Color();
  for (let i = 0; i < chunkList.length; i++){
    const ch = chunkList[i];
    if (!ch.visible) continue;
    if (ch.bulbMesh && ch.bulbData && ch.bulbMesh.instanceColor){
      const arr = ch.bulbData;
      const sigT = ((typeof G !== 'undefined' && G.t) ? G.t : time) % 16;
      const axis0State = sigT < 6.5 ? 2 : sigT < 8.0 ? 1 : 0; // 2=绿 1=黄 0=红
      const axis1State = sigT < 8.0 ? 0 : sigT < 14.5 ? 2 : 1;
      for (let j = 0; j < arr.length; j++){
        const bl = arr[j];
        if (bl.signal != null){
          const active = (bl.axis === 0 ? axis0State : axis1State) === bl.signal;
          const k = active ? 1.35 : 0.08;
          c.setRGB(bl.base[0] * k, bl.base[1] * k, bl.base[2] * k);
        } else {
          const pulse = (.28+.94*lamps)*(.88+.12*Math.sin(time*1.55+bl.phase));
          c.setRGB(bl.base[0] * pulse, bl.base[1] * pulse, bl.base[2] * pulse);
        }
        ch.bulbMesh.setColorAt(j, c);
      }
      ch.bulbMesh.instanceColor.needsUpdate = true;
    }
  }
  if (poolMesh && poolMesh.instanceColor && poolData.length){
    const cx = lastCamX, cz = lastCamZ;
    const f0 = POOL_FADE_START, f1 = POOL_FADE_END;
    const c = new THREE.Color();
    for (let i = 0; i < poolData.length; i++){
      const p = poolData[i];
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      let f = 1;
      if (d2 > f0 * f0){
        const d = Math.sqrt(d2);
        f = d >= f1 ? 0 : 1 - (d - f0) / (f1 - f0);
      }
      const pulse = 0.93 + 0.07 * Math.sin(time * 0.9 + i * 0.73);
      c.setRGB(p.base[0] * f * pulse, p.base[1] * f * pulse, p.base[2] * f * pulse);
      poolMesh.setColorAt(i, c);
    }
    poolMesh.instanceColor.needsUpdate = true;
  }
}

/* ---------------- 统计 / 验收 ---------------- */
function anchorBlockedAt(ax, az){
  const tx = Math.floor(ax), tz = Math.floor(az);
  if (!inNew(tx, tz) || (city && city.isReserved && city.isReserved(tx,tz))) return true;
  if(occ[idx(tx,tz)]||entranceMask[idx(tx,tz)]||STREET_SPACE.clearway(ax,az)||
     inMarketApron(ax,az)||designedLots.has(city?.fillAt?.(tx,tz)?.kind))return true;
  const ch = charAt(tx, tz);
  if (!ch || !'yczgao.'.includes(ch)) return true;
  const c = getCity();
  if (c && c.buildingAt && c.buildingAt(tx, tz)) return true;
  if (onCarriage(ax,az,.30))return true;
  return false;
}

function anchorFor(it, cfg){
  const def = DEFS[it.type] || { fw: 1, fd: 1 };
  const reach = cfg.anchor || Math.max(0.8, Math.max(def.fw, def.fd) * 0.55 + 0.35);
  const dirs = [];
  const nr = nearestRoadPoint(it.x, it.z);
  if (nr){
    const l = Math.hypot(nr.dx, nr.dz);
    if (l > 1e-4) dirs.push([nr.dx / l, nr.dz / l]);
  }
  const fx = Math.sin(it.rot || 0), fz = Math.cos(it.rot || 0);
  dirs.unshift([fx,fz]);
  dirs.push([-fx, -fz], [fz, -fx], [-fz, fx]);
  const seen = new Set();
  for (const d of dirs){
    const k = Math.round(d[0] * 100) + ',' + Math.round(d[1] * 100);
    if (seen.has(k)) continue;
    seen.add(k);
    const proj=Math.abs(d[0]*fx+d[1]*fz)*def.fd+Math.abs(d[0]*fz-d[1]*fx)*def.fw;
    const gap=Math.max(reach,.5*proj+.34);
    for (const extra of [0, 0.55]){
      const ax = it.x + d[0] * (gap + extra);
      const az = it.z + d[1] * (gap + extra);
      if (!anchorBlockedAt(ax, az)) return { x: ax, z: az };
    }
  }
  return null;
}

const FEATURE_CATEGORY = {
  tree: 'green', planter: 'green', parkFence: 'green', playground: 'green', sculpture: 'art',
  foodStall: 'retail', cafeTable: 'retail', vendingMachine: 'retail', parcelLocker: 'retail',
  newspaperBox: 'retail', phoneBooth: 'retail', neonSign: 'retail',
  streetlamp: 'street', trafficlight: 'street', crosswalkSign: 'street', wayfinding: 'street',
  busStop: 'street', taxiStand: 'street', parkingMeter: 'street',
  container: 'industry', barrel: 'industry', pallet: 'industry', crane: 'industry',
  siloPipe: 'industry', pipeRack: 'industry', railCar: 'industry',
  constructionScaffold: 'industry', utilityCabinet: 'industry', drawerUnit: 'industry', trafficCone: 'industry',
  bench: 'furniture', bollard: 'furniture', bikeRack: 'furniture', trash: 'furniture', hydrant: 'furniture',
  stallTable: 'retail', stringLight: 'street', gardenLamp: 'street', lotLamp: 'street',
  dockLight: 'street', cornerLamp: 'street', crate: 'industry', materialPile: 'industry',
  hoarding: 'industry', warningSign: 'industry', crashBarrier: 'industry',
  graffitiBoard: 'art', mooringBollard: 'furniture', tireBumper: 'furniture',
  lifeRing: 'furniture', fishingNet: 'industry', courtBench: 'furniture',
  drinkingFountain: 'furniture', waterBucket: 'furniture', ball: 'furniture'
};
function featureCategory(type){ return FEATURE_CATEGORY[type] || 'other'; }

function buildCoverMask(radius){
  const r = radius == null ? 6 : radius;
  const m = new Uint8Array(COLS * ROWS);
  for (const it of items){
    const cx = Math.floor(it.x), cz = Math.floor(it.z);
    for (let dz = -r; dz <= r; dz++){
      for (let dx = -r; dx <= r; dx++){
        const x = cx + dx, z = cz + dz;
        if (x >= 0 && z >= 0 && x < COLS && z < ROWS) m[z * COLS + x] = 1;
      }
    }
  }
  return m;
}

const CLUSTER_THEMES = {
  pocket: [['tree', 0, 0], ['bench', 2, 0], ['planter', -2, 0], ['parkFence', 0, 2], ['trash', 2, 2]],
  plaza:  [['planter', -2, 0], ['bench', 2, 0], ['cafeTable', 0, 2], ['sculpture', 0, -2], ['wayfinding', 2, -2]],
  market: [['foodStall', 0, 0], ['cafeTable', 3, 0], ['planter', -2, 1], ['trash', 2, -2], ['neonSign', -2, -2]],
  garden: [['planter', -2, 0], ['planter', 2, 0], ['planter', 0, 2], ['tree', 0, 0], ['parkFence', 0, -2]],
  play:   [['playground', 0, 0], ['bench', 4, 0], ['planter', -2, 1], ['trash', 3, 2]],
  build:  [['trafficCone', -2, 1], ['pallet', 2, 1], ['barrel', -2, -1], ['utilityCabinet', 2, -1], ['drawerUnit', 0, 2]],
  park:   [['parkingMeter', -2, 0], ['parkingMeter', 2, 0], ['bollard', -2, 2], ['bollard', 2, 2], ['wayfinding', 0, -2]]
};
const SMALL_TYPES = {
  green: ['planter', 'tree'],
  retail: ['vendingMachine', 'cafeTable'],
  street: ['wayfinding', 'parkingMeter'],
  furniture: ['trash', 'bench'],
  industry: ['barrel', 'pallet'],
  art: ['sculpture']
};
function themeFor(kind, r){
  if (kind === 'industrial') return r < 0.45 ? 'build' : (r < 0.72 ? 'park' : 'pocket');
  if (kind === 'waterfront') return r < 0.35 ? 'market' : (r < 0.62 ? 'park' : 'pocket');
  if (kind === 'residential') return r < 0.40 ? 'play' : (r < 0.70 ? 'garden' : 'pocket');
  if (kind === 'civic') return r < 0.45 ? 'plaza' : (r < 0.72 ? 'garden' : 'pocket');
  if (kind === 'commercial') return r < 0.42 ? 'market' : (r < 0.70 ? 'plaza' : 'pocket');
  return r < 0.42 ? 'plaza' : (r < 0.70 ? 'market' : 'pocket');
}
function clusterRot(type, px, pz, seed){
  if (type === 'bench' || type === 'bikeRack' || type === 'pallet' || type === 'parkFence') return alongRotAt(px, pz);
  if (type === 'vendingMachine' || type === 'neonSign' || type === 'wayfinding' || type === 'foodStall' || type === 'cafeTable' || type === 'parkingMeter' || type === 'taxiStand') return faceRotAt(px, pz);
  return randRot(seed);
}
function placeClusterAt(cx, cz, kind, theme){
  const list = CLUSTER_THEMES[theme] || CLUSTER_THEMES.pocket;
  let placed = 0;
  const cats = new Set();
  for (let i = 0; i < list.length; i++){
    const t = list[i][0], px = cx + list[i][1], pz = cz + list[i][2];
    const rot = clusterRot(t, px, pz, cx * 13 + cz * 7 + i);
    const it = tryPlaceCenter(t, px, pz, rot, { allow: 'cozgay.' });
    if (it){ placed++; cats.add(featureCategory(t)); }
  }
  return { placed: placed, cats: cats };
}
function categoriesInWindow(x0, z0, W){
  const s = new Set();
  for (const it of items){
    if (it.x >= x0 && it.x < x0 + W && it.z >= z0 && it.z < z0 + W) s.add(featureCategory(it.type));
  }
  return s;
}
function markNearMask(m, x, z, r){
  const x0 = Math.max(0, x - r), x1 = Math.min(COLS - 1, x + r);
  const z0 = Math.max(0, z - r), z1 = Math.min(ROWS - 1, z + r);
  for (let zz = z0; zz <= z1; zz++){
    const row = zz * COLS;
    for (let xx = x0; xx <= x1; xx++) m[row + xx] = 1;
  }
}

function fillVacancies(){
  const c = getCity();
  if (!c) return;
  let added = 0;
  // 分摊补植和小集市名额，避免逐行扫描时在抵达两个岛之前就耗尽。
  const land=(c.districts||[]).reduce((n,d)=>n+(d.kind==='oldtown'?0:d.area||0),0);
  const perDistrict=new Map();
  const nearMask = new Uint8Array(COLS * ROWS);
  for (const it of items) markNearMask(nearMask, Math.floor(it.x), Math.floor(it.z), 6);
  /* 1) 纯空地按 7 格网格补口袋公园/市集/施工/停车/花园 */
  for (let z = 4; z < ROWS - 4; z += 7){
    for (let x = 4; x < COLS - 4; x += 7){
      if (!inNew(x, z)) continue;
      const ch = charAt(x, z);
      if (ch !== 'c' && ch !== 'o' && ch !== '.') continue;
      if (nearMask[idx(x, z)]) continue;
      const d = c.districtAt ? c.districtAt(x, z) : null;
      if (!d || d.kind === 'oldtown') continue;
      const count=perDistrict.get(d.id)||0;
      if(c.site&&land&&count>=Math.max(15,Math.floor(1000*d.area/land)))continue;
      const theme = themeFor(d.kind, hash2(x * 0.71 + 2.3, z * 0.43 + 9.1));
      const r = placeClusterAt(x + 0.5, z + 0.5, d.kind, theme);
      if (r.placed){
        added += r.placed;
        perDistrict.set(d.id,count+r.placed);
        markNearMask(nearMask, x, z, 6);
      }
      if (added > 1100) break;
    }
    if (added > 1100) break;
  }
  if(c.site)return;
  /* 2) 低类别 20×20 窗口补 3 类小件 */
  const W = 20;
  let trio = 0;
  for (let z = 0; z + W <= ROWS && trio < 260; z += 10){
    for (let x = 0; x + W <= COLS && trio < 260; x += 10){
      let buildable = 0;
      for (let zz = z; zz < z + W; zz += 2){
        for (let xx = x; xx < x + W; xx += 2){
          if (!inNew(xx, zz)) continue;
          const ch = charAt(xx, zz);
          if (ch === 'c' || ch === 'o' || ch === 'z' || ch === 'g' || ch === 'a' || ch === 'y' || ch === '.') buildable += 4;
        }
      }
      if (buildable < 180) continue;
      const cats = categoriesInWindow(x, z, W);
      if (cats.size >= 3) continue;
      const d = c.districtAt ? c.districtAt(x + W / 2, z + W / 2) : null;
      if (!d || d.kind === 'oldtown') continue;
      const missing = ['green', 'retail', 'street', 'furniture', 'industry', 'art']
        .filter(k => !cats.has(k));
      const chosen = [];
      for (const k of ['green', 'retail', 'street', 'furniture', 'industry', 'art']){
        if (cats.has(k) || chosen.length >= 3) continue;
        const types = SMALL_TYPES[k] || [];
        if (types.length) chosen.push(types[0]);
      }
      const spots = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [4, 1], [-4, 1], [1, 4], [1, -4]];
      let put = 0;
      for (const t of chosen){
        for (const s of spots){
          const px = x + W / 2 + s[0], pz = z + W / 2 + s[1];
          const rot = clusterRot(t, px, pz, px * 3 + pz);
          if (tryPlaceCenter(t, px, pz, rot, { allow: 'cozgay.' })){
            put++; added++;
            markNearMask(nearMask, Math.floor(px), Math.floor(pz), 6);
            break;
          }
        }
      }
      if (put) trio++;
    }
  }
  /* 3) 残余连续空地：每 5 格补一棵树/花坛，专治 >10 的长条 */
  for (let pass = 0; pass < 2; pass++){
    let put = 0;
    for (let z = 3; z < ROWS - 3; z += 5){
      for (let x = 3; x < COLS - 3; x += 5){
        if (!inNew(x, z)) continue;
        const ch = charAt(x, z);
        if (ch !== 'c' && ch !== 'o' && ch !== '.') continue;
        if (nearMask[idx(x, z)]) continue;
        const d = c.districtAt ? c.districtAt(x, z) : null;
        if (!d || d.kind === 'oldtown') continue;
        const type = d.kind === 'industrial' ? 'barrel' : (d.kind === 'waterfront' ? 'bollard' : 'planter');
        if (tryPlaceCenter(type, x + 0.5, z + 0.5, randRot(x + z * 3), { allow: 'cozgay.' })){
          added++; put++;
          markNearMask(nearMask, x, z, 6);
          if (put > 180) break;
        }
      }
      if (put > 180) break;
    }
    if (!put) break;
  }
  /* 4) 半径 6 覆盖空洞：按 3 格网格补最小件，直接对齐 vacancy 口径 */
  {
    let put = 0;
    for (let z = 3; z < ROWS - 3 && put < 2200; z += 3){
      for (let x = 3; x < COLS - 3 && put < 2200; x += 3){
        if (!inNew(x, z)) continue;
        const ch = charAt(x, z);
        if (ch !== 'c' && ch !== 'o' && ch !== '.') continue;
        if (nearMask[idx(x, z)]) continue;
        const d = c.districtAt ? c.districtAt(x, z) : null;
        if (!d || d.kind === 'oldtown') continue;
        const type = d.kind === 'industrial' ? 'barrel' : (d.kind === 'waterfront' ? 'bollard' : 'planter');
        if (tryPlaceCenter(type, x + 0.5, z + 0.5, randRot(x + z * 3), { allow: 'cozgay.' })){
          added++;
          put++;
          markNearMask(nearMask, x, z, 6);
        }
      }
    }
  }
  /* 5) 无功能 32×32 街区兜底：每块至少 1 件 */
  {
    const has = new Set();
    for (const it of items){
      has.add(Math.floor(it.x / CHUNK) + ',' + Math.floor(it.z / CHUNK));
    }
    for (let cz = 0; cz < Math.ceil(ROWS / CHUNK); cz++){
      for (let cx = 0; cx < Math.ceil(COLS / CHUNK); cx++){
        if (has.has(cx + ',' + cz)) continue;
        let done = false;
        for (let z = cz * CHUNK + 2; z < Math.min(ROWS - 2, (cz + 1) * CHUNK - 2) && !done; z += 3){
          for (let x = cx * CHUNK + 2; x < Math.min(COLS - 2, (cx + 1) * CHUNK - 2) && !done; x += 3){
            if (!inNew(x, z)) continue;
            const ch = charAt(x, z);
            if (ch !== 'c' && ch !== 'o' && ch !== 'z' && ch !== 'a' && ch !== 'g' && ch !== 'y') continue;
            const d = c.districtAt ? c.districtAt(x, z) : null;
            if (!d || d.kind === 'oldtown') continue;
            const type = d.kind === 'industrial' ? 'barrel' : (d.kind === 'waterfront' ? 'bollard' : 'planter');
            if (tryPlaceCenter(type, x + 0.5, z + 0.5, randRot(x + z), { allow: 'cozgay.' })){
              added++;
              done = true;
            }
          }
        }
      }
    }
  }
  interactCache = null;
  vacancyCache = null;
  statsCache = null;
}

function computeVacancy(){
  if (vacancyCache) return vacancyCache;
  const c = getCity();
  const cover = buildCoverMask(6);
  const vacMask = new Uint8Array(COLS * ROWS);
  let newCells = 0, bareCells = 0, vacantCells = 0;
  for (let z = 0; z < ROWS; z++){
    for (let x = 0; x < COLS; x++){
      if (!inNew(x, z)) continue;
      if (c && c.isReserved && c.isReserved(x, z)) continue;
      newCells++;
      const ch = charAt(x, z);
      const bare = ch === 'c' || ch === 'o' || ch === '.';
      if (!bare) continue;
      bareCells++;
      if (!cover[z * COLS + x]){ vacantCells++; vacMask[z * COLS + x] = 1; }
    }
  }
  let maxEmptyRun = 0;
  for (let z = 0; z < ROWS; z++){
    let run = 0;
    for (let x = 0; x < COLS; x++){
      if (vacMask[z * COLS + x]) run++; else run = 0;
      if (run > maxEmptyRun) maxEmptyRun = run;
    }
  }
  for (let x = 0; x < COLS; x++){
    let run = 0;
    for (let z = 0; z < ROWS; z++){
      if (vacMask[z * COLS + x]) run++; else run = 0;
      if (run > maxEmptyRun) maxEmptyRun = run;
    }
  }

  const itemChunk = new Map();
  for (const it of items){
    const cx = Math.floor(it.x / CHUNK), cz = Math.floor(it.z / CHUNK);
    const k = cx + ',' + cz;
    itemChunk.set(k, (itemChunk.get(k) || 0) + 1);
  }
  const blockList = [];
  let blockTotal = 0, blocksWithoutFeature = 0;
  for (let cz = 0; cz < Math.ceil(ROWS / CHUNK); cz++){
    for (let cx = 0; cx < Math.ceil(COLS / CHUNK); cx++){
      let buildable = 0;
      for (let z = cz * CHUNK; z < Math.min(ROWS, (cz + 1) * CHUNK); z++){
        for (let x = cx * CHUNK; x < Math.min(COLS, (cx + 1) * CHUNK); x++){
          if (!inNew(x, z)) continue;
          if (c && c.isReserved && c.isReserved(x, z)) continue;
          const ch = charAt(x, z);
          if (ch === 'c' || ch === 'o' || ch === 'z' || ch === 'g' || ch === 'a' || ch === 'y' || ch === '.') buildable++;
        }
      }
      if (buildable < 120) continue;
      blockTotal++;
      if (!(itemChunk.get(cx + ',' + cz) || 0)){
        blocksWithoutFeature++;
        if (blockList.length < 16) blockList.push({ cx: cx, cz: cz, x: cx * CHUNK + 16, z: cz * CHUNK + 16, buildable: buildable });
      }
    }
  }

  const W = 20, STEP = 10;
  let windowTotal = 0, badWindows = 0, minCategories = 99;
  const badWindowList = [];
  for (let z = 0; z + W <= ROWS; z += STEP){
    for (let x = 0; x + W <= COLS; x += STEP){
      let buildable = 0;
      for (let zz = z; zz < z + W; zz++){
        for (let xx = x; xx < x + W; xx++){
          if (!inNew(xx, zz)) continue;
          if (c && c.isReserved && c.isReserved(xx, zz)) continue;
          const ch = charAt(xx, zz);
          if (ch === 'c' || ch === 'o' || ch === 'z' || ch === 'g' || ch === 'a' || ch === 'y' || ch === '.') buildable++;
        }
      }
      if (buildable < 200) continue;
      const cats = new Set();
      for (const it of items){
        if (it.x >= x && it.x < x + W && it.z >= z && it.z < z + W) cats.add(featureCategory(it.type));
      }
      windowTotal++;
      if (cats.size < minCategories) minCategories = cats.size;
      if (cats.size < 3){
        badWindows++;
        if (badWindowList.length < 20) badWindowList.push({ x: x, z: z, cats: Array.from(cats), buildable: buildable });
      }
    }
  }
  if (!windowTotal) minCategories = 0;
  vacancyCache = {
    scope: 'new-city',
    coverRadius: 6,
    windowSize: W,
    blockSize: CHUNK,
    newCells: newCells,
    bareCells: bareCells,
    vacantCells: vacantCells,
    vacantRatio: newCells ? +(vacantCells / newCells * 100).toFixed(2) : 0,
    maxEmptyRun: maxEmptyRun,
    blocks: blockTotal,
    blocksWithoutFeature: blocksWithoutFeature,
    blockList: blockList,
    windowTotal: windowTotal,
    badWindows: badWindows,
    minCategories: minCategories,
    badWindowList: badWindowList
  };
  return vacancyCache;
}

function collectInteractables(){
  if (interactCache) return interactCache;
  const out = [];
  const usedIds = new Set();
  for (const it of playableItems||items){
    const cfg=INTERACTIVE[it.type];
    if (!cfg) continue;
    const p = it.anchor || anchorFor(it, cfg);
    if (!p) continue;
    let id = 'cp3:' + it.type + ':' + Math.round(it.x * 10) + ':' + Math.round(it.z * 10);
    if (usedIds.has(id)){
      let k = 2;
      while (usedIds.has(id + '#' + k)) k++;
      id += '#' + k;
    }
    usedIds.add(id);
    out.push({
      id: id, type: it.type, action: cfg.action, label: it.marketStock?.label||cfg.label,
      x: p.x, z: p.z, wx: p.x * PX_PER_TILE, wz: p.z * PX_PER_TILE,
      cx:it.x, cz:it.z, width:it.fw, depth:it.fd, owner:it, get destroyed(){return !!it.broken;},
      radius: cfg.radius, district: it.district, kind: it.kind, rot: it.rot || 0
    });
  }
  interactCache = out;
  return out;
}

function freshStats(){
  const byType = {}, byDistrict = {}, byKind = {}, byKindChar = {};
  for (const it of items){
    byType[it.type] = (byType[it.type] || 0) + 1;
    byDistrict[it.district] = (byDistrict[it.district] || 0) + 1;
    byKind[it.kind] = (byKind[it.kind] || 0) + 1;
  }
  let visibleChunks = 0, drawCalls = 0, visTris = 0, meshCount = 0, bulbTotal = 0, poolTotal = 0;
  for (const ch of chunkList){
    meshCount += ch.meshes.length;
    bulbTotal += ch.bulbs;
    poolTotal += ch.pools;
    if (ch.visible){
      visibleChunks++;
      drawCalls += ch.meshes.length;
      visTris += ch.tris;
    }
  }
  const top = chunkList.slice().sort((a, b) => b.items.length - a.items.length).slice(0, 12).map(ch => {
    const kinds = {};
    for (const it of ch.items) kinds[it.kind] = (kinds[it.kind] || 0) + 1;
    return { cx: ch.cx, cz: ch.cz, x: ch.cx * CHUNK + 16, z: ch.cz * CHUNK + 16, items: ch.items.length, kinds: kinds };
  });
  const types = Object.keys(byType);
  const missing = TYPE_NAMES.filter(t => !byType[t]);
  const anchors = collectInteractables();
  const byAction = {};
  for (const a of anchors) byAction[a.action] = (byAction[a.action] || 0) + 1;
  const fcov = computeFillerCoverage();
  return {
    version: VERSION,
    ready: !!root,
    chunkSize: CHUNK,
    chunks: chunkList.length,
    visibleChunks: visibleChunks,
    meshes: meshCount,
    drawCalls: drawCalls,
    maxDrawCalls: meshCount,
    trianglesVisible: Math.round(visTris),
    props: items.length,
    types: types.length,
    typeList: TYPE_NAMES.length,
    missingTypes: missing,
    byType: byType,
    byDistrict: byDistrict,
    byKind: byKind,
    fillerCoverage: {
      total: fcov.total, covered: fcov.covered, ratio: fcov.ratio,
      missingCount: Math.max(0, fcov.total - fcov.covered),
      byKind: fcov.byKind, missingSample: fcov.missing
    },
    poolsMesh: poolData.length,
    bulbs: bulbTotal,
    pools: poolTotal,
    pointLights: 0,
    interactables: anchors.length,
    interactiveTypes: Object.keys(INTERACTIVE).filter(t => byType[t] > 0).length,
    byAction: byAction,
    roads: roadRects.length,
    curvedRoads: roadRects.filter(r => r.pts && r.pts.length > 2).length,
    roadClasses: roadRects.reduce((m, r) => { m[r.class] = (m[r.class] || 0) + 1; return m; }, {}),
    vacantRatio: computeVacancy().vacantRatio,
    maxEmptyRun: computeVacancy().maxEmptyRun,
    blocksWithoutFeature: computeVacancy().blocksWithoutFeature,
    badWindows: computeVacancy().badWindows,
    vacancy: computeVacancy(),
    animationHz: 10,
    tilePx: PX_PER_TILE,
    buildMs: Math.round(buildMs * 10) / 10,
    viewDist: VIEW_DIST,
    topChunks: top,
    createdAt: buildAt
  };
}

function entranceDistance(x, z){
  let best = 1e9;
  for (const e of entranceTiles){
    const d = Math.max(Math.abs(x - e.x), Math.abs(z - e.z));
    if (d < best) best = d;
  }
  return best;
}

function audit(){
  const checks = [];
  function check(name, ok, detail){
    checks.push({ name: name, ok: !!ok, detail: detail == null ? '' : String(detail) });
    return !!ok;
  }
  const byType = {}, byDistrict = {};
  let roadBad = 0, entranceBad = 0, buildingBad = 0, legacyBad = 0, charBad = 0, pointLights = 0;
  let roadCellBad = 0, entrance2Bad = 0, apronBad = 0, underHeightBad = 0;
  const observed = new Set();
  const cellOwners = new Map();
  for (let ii = 0; ii < items.length; ii++){
    const it = items[ii];
    byType[it.type] = (byType[it.type] || 0) + 1;
    byDistrict[it.district] = (byDistrict[it.district] || 0) + 1;
    observed.add(it.type);
    const tx = Math.floor(it.x), tz = Math.floor(it.z);
    if (inLegacy(tx, tz)) legacyBad++;
    if (roadAtPoint(it.x, it.z)) roadBad++;
    if (entranceDistance(tx, tz) <= 3) entranceBad++;
    if (city && city.buildingAt && city.buildingAt(tx, tz)) buildingBad++;
    const ch = charAt(tx, tz);
    if (ch !== 'y' && ch !== 'c' && ch !== 'z' && ch !== 'g' && ch !== 'o' && ch !== 'a') charBad++;
    const cells = it.cells && it.cells.length ? it.cells : [idx(tx, tz)];
    let hasRoadCell = false, hasEntrance2 = false;
    let hasApron = false, hasUnderHigh = false;
    for (const ci of cells){
      const cx = ci % COLS, cz = Math.floor(ci / COLS);
      if (charAt(cx, cz) === '=') hasRoadCell = true;
      if (roadAtPoint(cx + 0.5, cz + 0.5)) hasRoadCell = true;
      if (inMarketApron(cx, cz)) hasApron = true;
      if (city && typeof city.fillAt === 'function'){
        const uf = city.fillAt(cx, cz);
        if (uf && uf.under && uf.deckY != null && propHeight(it.type) > uf.deckY - 1) hasUnderHigh = true;
      }
      for (const e of entranceTiles){
        if (Math.max(Math.abs(cx - e.x), Math.abs(cz - e.z)) <= 2){ hasEntrance2 = true; break; }
      }
      let arr = cellOwners.get(ci);
      if (!arr){ arr = []; cellOwners.set(ci, arr); }
      arr.push(ii);
    }
    if (hasRoadCell) roadCellBad++;
    if (hasEntrance2) entrance2Bad++;
    if (hasApron) apronBad++;
    if (hasUnderHigh) underHeightBad++;
  }
  /* 道具间占地交集 / 较小者格数 > 30% 视为重叠 */
  const pairShared = new Map();
  for (const arr of cellOwners.values()){
    if (arr.length < 2) continue;
    for (let i = 0; i < arr.length; i++){
      for (let j = i + 1; j < arr.length; j++){
        const a = Math.min(arr[i], arr[j]), b = Math.max(arr[i], arr[j]);
        const key = a + ':' + b;
        pairShared.set(key, (pairShared.get(key) || 0) + 1);
      }
    }
  }
  let overlap30 = 0;
  const overlapDetail = [];
  for (const ent of pairShared){
    const p = ent[0].split(':'), ai = +p[0], bi = +p[1];
    const ca = (items[ai].cells && items[ai].cells.length) || 1;
    const cb = (items[bi].cells && items[bi].cells.length) || 1;
    const ratio = ent[1] / Math.min(ca, cb);
    if (ratio > 0.30){
      overlap30++;
      if (overlapDetail.length < 8) overlapDetail.push(items[ai].type + '@' + ai + ' × ' + items[bi].type + '@' + bi + '=' + Math.round(ratio * 100) + '%');
    }
  }
  if (root){
    root.traverse(o => { if (o.isPointLight || o.isSpotLight || o.isDirectionalLight) pointLights++; });
  }
  const missing = TYPE_NAMES.filter(t => !observed.has(t));
  check('道具类型 >= 24', observed.size >= 24, 'types=' + observed.size + ' / list=' + TYPE_NAMES.length);
  check('全部 ' + TYPE_NAMES.length + ' 种道具都有实例', missing.length === 0, missing.length ? 'missing=' + missing.join(',') : 'all placed');
  check('不侵入旧城', legacyBad === 0, 'legacyViolations=' + legacyBad);
  check('不放在车道', roadBad === 0, 'roadViolations=' + roadBad);
  check('全占地扫描：压 "=" 格 = 0', roadCellBad === 0, 'propsOnRoadCell=' + roadCellBad);
  check('不挡建筑入口 3 格', entranceBad === 0, 'entranceViolations=' + entranceBad);
  check('全占地扫描：入口 2 格内 = 0', entrance2Bad === 0, 'propsNearEntrance=' + entrance2Bad);
  check('东港鱼市步道无重复道具', apronBad === 0, 'propsInApron=' + apronBad);
  check('桥下道具净高 < deckY-1', underHeightBad === 0, 'propsTooTall=' + underHeightBad);
  check('道具间重叠 > 30% = 0', overlap30 === 0, 'pairs=' + overlap30 + (overlapDetail.length ? ' ' + overlapDetail.join('; ') : ''));
  check('不压在建筑 footprint', buildingBad === 0, 'buildingViolations=' + buildingBad);
  check('只落在人行道/广场/公园/场地/绿化带', charBad === 0, 'badGround=' + charBad);
  check('不新增动态点光', pointLights === 0, 'lights=' + pointLights);
  check('32×32 分块', chunkList.every(c => c.cx >= 0 && c.cz >= 0 && c.cx * CHUNK < COLS && c.cz * CHUNK < ROWS), 'chunks=' + chunkList.length);
  let big = 0;
  for (const k in byDistrict) if (byDistrict[k] > 0) big++;
  check('至少 6 个区有道具', big >= 6, JSON.stringify(byDistrict));

  const industrialOk = ['container', 'barrel', 'pallet', 'pipeRack', 'crane', 'railCar', 'siloPipe'].filter(t => byType[t] > 0);
  const residentialOk = ['tree', 'planter', 'bench', 'playground'].filter(t => byType[t] > 0);
  const downtownOk = ['neonSign', 'billboard', 'taxiStand', 'streetlamp'].filter(t => byType[t] > 0);
  const civicOk = ['bench', 'sculpture', 'streetlamp'].filter(t => byType[t] > 0);
  const waterOk = ['bollard', 'container'].filter(t => byType[t] > 0);
  check('工业区有集装箱/油桶/货盘/管道/起重机/铁轨/筒仓', industrialOk.length >= 6, industrialOk.join(','));
  check('住宅区有树/花坛/长椅/儿童设施', residentialOk.length >= 4, residentialOk.join(','));
  check('市中心有霓虹/广告/出租车候车/路灯', downtownOk.length >= 4, downtownOk.join(','));
  check('公园区有长椅/雕塑/路灯', civicOk.length >= 3, civicOk.join(','));
  check('滨水区有系缆桩/货箱', waterOk.length >= 2, waterOk.join(','));
  const interCount = items.reduce((n, it) => n + (INTERACTIVE[it.type] ? 1 : 0), 0);
  check('可交互街具 >= 300', interCount >= 300, 'interactables=' + interCount);
  check('有快递柜/锥桶/配电柜/抽屉柜', byType.parcelLocker > 0 && byType.trafficCone > 0 && byType.utilityCabinet > 0 && byType.drawerUnit > 0,
    'parcel=' + (byType.parcelLocker || 0) + ' cone=' + (byType.trafficCone || 0) + ' cabinet=' + (byType.utilityCabinet || 0) + ' drawer=' + (byType.drawerUnit || 0));

  const vac = computeVacancy();
  check('纯空地率 <= 8%', vac.vacantRatio <= 8, 'vacantRatio=' + vac.vacantRatio + '%');
  check('最大连续空地 <= 10 格', vac.maxEmptyRun <= 10, 'maxEmptyRun=' + vac.maxEmptyRun);
  check('无功能街区 = 0', vac.blocksWithoutFeature === 0, 'blocksWithoutFeature=' + vac.blocksWithoutFeature + '/' + vac.blocks);
  check('20×20 窗口 >= 3 类填充物', vac.badWindows === 0, 'badWindows=' + vac.badWindows + '/' + vac.windowTotal + ' minCats=' + vac.minCategories);

  const anchors = collectInteractables();
  const interactiveItems = (playableItems||items).reduce((n, it) => n + (INTERACTIVE[it.type] ? 1 : 0), 0);
  const anchorIds = new Set();
  const anchorByAction = {};
  let anchorEntranceBad = 0, anchorRoadBad = 0, anchorBuildingBad = 0, anchorDup = 0, anchorUnitBad = 0, anchorFieldBad = 0;
  for (const a of anchors){
    if (entranceDistance(a.x, a.z) < 3) anchorEntranceBad++;
    if (roadAtPoint(a.x, a.z)) anchorRoadBad++;
    const tx = Math.floor(a.x), tz = Math.floor(a.z);
    if (city && city.buildingAt && city.buildingAt(tx, tz)) anchorBuildingBad++;
    if (anchorIds.has(a.id)) anchorDup++;
    anchorIds.add(a.id);
    if (Math.abs(a.wx - a.x * PX_PER_TILE) > 1e-6 || Math.abs(a.wz - a.z * PX_PER_TILE) > 1e-6) anchorUnitBad++;
    if (!a.action || !a.label || typeof a.action !== 'string') anchorFieldBad++;
    anchorByAction[a.action] = (anchorByAction[a.action] || 0) + 1;
  }
  check('每个可交互物件只产出一个锚点', anchors.length === interactiveItems, 'anchors=' + anchors.length + ' items=' + interactiveItems);
  check('交互锚点离建筑入口 >= 3 格', anchorEntranceBad === 0, 'bad=' + anchorEntranceBad);
  check('交互锚点不在车道/建筑内', anchorRoadBad === 0 && anchorBuildingBad === 0, 'road=' + anchorRoadBad + ' building=' + anchorBuildingBad);
  check('交互锚点 ID 唯一、wx/wz 为 40px', anchorDup === 0 && anchorUnitBad === 0, 'dup=' + anchorDup + ' unitBad=' + anchorUnitBad);
  check('交互 action 稳定、label 中文动宾', anchorFieldBad === 0, 'bad=' + anchorFieldBad);

  const ok = checks.every(c => c.ok);
  const fcov = computeFillerCoverage();
  check('fillers 2 格内至少 1 件道具 >= 90%', fcov.ratio >= 0.90,
    'covered=' + fcov.covered + '/' + fcov.total + ' (' + (fcov.ratio * 100).toFixed(1) + '%)');
  const waterKinds = ['tireBumper', 'mooringBollard', 'crate', 'fishingNet', 'lifeRing', 'dockLight'];
  const waterCount = waterKinds.reduce((n, t) => n + (byType[t] || 0), 0);
  check('水岸配套（轮胎/系缆桩/渔具/货箱/救生圈/码头灯）>= 60', waterCount >= 60, 'n=' + waterCount);
  const underCount = (byType.crashBarrier || 0) + (byType.graffitiBoard || 0) + (byType.cornerLamp || 0);
  check('桥下配套（防撞墩/涂鸦板/暗角灯）>= 120', underCount >= 120, 'n=' + underCount);
  return {
    ok: checks.every(c => c.ok),
    checks: checks,
    types: observed.size,
    missing: missing,
    byType: byType,
    byDistrict: byDistrict,
    violations: {
      legacy: legacyBad, road: roadBad, entrance: entranceBad, building: buildingBad, char: charBad,
      roadCellProps: roadCellBad, entrance2Props: entrance2Bad, overlap30Pairs: overlap30,
      marketApronProps: apronBad, underHeightProps: underHeightBad
    },
    pointLights: pointLights,
    anchors: anchors.length,
    byAction: anchorByAction,
    fillerCoverage: { total: fcov.total, covered: fcov.covered, ratio: fcov.ratio, byKind: fcov.byKind },
    stats: freshStats()
  };
}

/* ---------------- 公共接口 ---------------- */
const CP3 = {
  // Replacing the previous list keeps repeated loads from duplicating
  // interactions. No second geometry, collision or breakable is created.
  setMarketFixtures(fixtures){
    playableItems=fixtures?.length?items.concat(fixtures):null;
    interactCache=null;
    statsCache=null;
  },
  nearLights(x,z,visit){
    for(const ch of chunkList){
      if(!ch.visible || !ch.bulbData || Math.abs((ch.cx+.5)*CHUNK-x)>CHUNK*.5+16 ||
         Math.abs((ch.cz+.5)*CHUNK-z)>CHUNK*.5+16)continue;
      for(const b of ch.bulbData)if(Math.abs(b.x-x)<14 && Math.abs(b.z-z)<14)visit(b,b.owner);
    }
  },
  VERSION: VERSION,
  build: function (scene, c){
    clearAll();
    if (c) city = c;
    sceneRef = scene || null;
    return buildAll();
  },
  update: function (dt, cameraPos, state){
    if (!root) return;
    dt = +dt;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.1) dt = 0.1;
    let camX = null, camZ = null;
    if (cameraPos && isFinite(cameraPos.x) && isFinite(cameraPos.z)){
      camX = cameraPos.x; camZ = cameraPos.z;
    } else if (state && state.player && isFinite(state.player.x)){
      camX = state.player.x; camZ = state.player.z;
    }
    if (camX == null) return;

    visTimer += dt;
    const moved = Math.abs(camX - lastCamX) + Math.abs(camZ - lastCamZ);
    if (visTimer >= VIS_INTERVAL || moved > 4 || lastVisible < 0){
      visTimer = 0;
      updateVisibility(camX, camZ, state);
    }
    animAcc += dt;
    if (animAcc >= ANIM_INTERVAL){
      const s = animAcc;
      animAcc = 0;
      animate(s);
    }
    lastUpdateAt = Date.now();
  },
  stats: function (){
    if (!root) return { ready: false, version: VERSION, props: 0, types: 0 };
    if (!statsCache) statsCache = freshStats();
    else {
      let visibleChunks = 0, drawCalls = 0, visTris = 0;
      for (const ch of chunkList){
        if (ch.visible){ visibleChunks++; drawCalls += ch.meshes.length; visTris += ch.tris; }
      }
      statsCache.visibleChunks = visibleChunks;
      statsCache.drawCalls = drawCalls;
      statsCache.trianglesVisible = Math.round(visTris);
    }
    return statsCache;
  },
  audit: audit,
  roomFor: (x,z,r)=>streetRoom(x,z,'',r),
  // 园林在街具之后合批，给互动站位和弯路路缘保留同一片净空。
  occupiedCell(x,z){
    if(!inNew(x,z))return true;
    const i=idx(x,z);
    return !!(occ?.[i]||entranceMask?.[i]||roadGrid&&onCarriage(x+.5,z+.5,.23));
  },
  vacancyReport: computeVacancy,
  interactables: collectInteractables,
  getInteractables: collectInteractables,
  hitStreet: function(x,y,z,r,hit){
    for(const ch of chunkList){
      if(Math.abs((ch.cx+.5)*CHUNK-x)>CHUNK*.5+r+5 || Math.abs((ch.cz+.5)*CHUNK-z)>CHUNK*.5+r+5)continue;
      for(const it of ch.items){
        if(it.broken || !it.slices?.length || y<it.gy-.35 || y>it.gy+propHeight(it.type)+.03)continue;
        const c=Math.cos(it.rot),s=Math.sin(it.rot),ax=x-it.x,az=z-it.z;
        const dx=Math.max(0,Math.abs(ax*c-az*s)-.44*(it.fw||1));
        const dz=Math.max(0,Math.abs(ax*s+az*c)-.44*(it.fd||1));
        if(dx*dx+dz*dz>r*r)continue;
        hit(it,it.fragments);
      }
    }
  },
  nearestInteractive: function (px, pz, maxDist){
    const list = collectInteractables();
    let best = null;
    const md = maxDist == null ? 120 : maxDist;
    for (const it of list){
      if(it.destroyed)continue;
      const d = Math.hypot(it.wx - px, it.wz - pz);
      if (d <= md && (!best || d < best.distance)) best = { distance: d, item: it };
    }
    return best;
  },
  dispose: function (){
    clearAll();
  },
  /* 调试：便于截图/验收定位 */
  _debug: {
    get city(){ return city; },
    get items(){ return playableItems||items; },
    get chunks(){ return chunkList; },
    get ground(){ return ground; },
    get roads(){ return roadRects; },
    get entrances(){ return entranceTiles; },
    roadAt: roadAt,
    charAt: charAt,
    nearestRoad: nearestRoad,
    types: TYPE_NAMES,
    palettes: PALETTES
  }
};

if (typeof window !== 'undefined') window.CP3 = CP3;
if (typeof globalThis !== 'undefined') globalThis.CP3 = CP3;

})();
