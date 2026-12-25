// 街区用途、占地范围和设施密度。用地规则与可放置区域分开维护。
const PlotUses = (() => {
  'use strict';
  const {mulberry32}=CityMath;
  const FILL_KIND = {
    plaza:           { theme: 'paving',  char: 'c', label: '广场' },
    steps:           { theme: 'paving',  char: 'c', label: '台阶广场' },
    cafe:            { theme: 'paving',  char: 'c', label: '露天咖啡座' },
    newsstands:      { theme: 'paving',  char: 'c', label: '报刊亭群' },
    bikeshare:       { theme: 'paving',  char: 'c', label: '共享单车站' },
    art:             { theme: 'paving',  char: 'c', label: '公共艺术' },
    fountain:        { theme: 'paving',  char: 'c', label: '喷泉' },
    pool:            { theme: 'paving',  char: 'c', label: '水池' },
    market:          { theme: 'paving',  char: 'c', label: '露天市集' },
    nightmarket:     { theme: 'paving',  char: 'c', label: '夜市' },
    tempmarket:      { theme: 'paving',  char: 'c', label: '临时集市' },
    fishmarket:      { theme: 'paving',  char: 'c', label: '水产市场' },
    courtyard:       { theme: 'paving',  char: 'c', label: '社区内院' },
    playground:      { theme: 'paving',  char: 'c', label: '儿童游乐场' },
    basketball:      { theme: 'paving',  char: 'c', label: '篮球场' },
    tennis:          { theme: 'paving',  char: 'c', label: '网球场' },
    skate:           { theme: 'paving',  char: 'c', label: '滑板场' },
    setbackgarden:   { theme: 'grass',   char: 'z', label: '退线绿带' },
    pocketpark:      { theme: 'grass',   char: 'z', label: '口袋公园' },
    communitygarden: { theme: 'dirt',    char: 'z', label: '社区花园' },
    allotment:       { theme: 'dirt',    char: 'z', label: '社区菜地' },
    maze:            { theme: 'grass',   char: 'z', label: '绿篱迷宫' },
    dogpark:         { theme: 'grass',   char: 'z', label: '宠物公园' },
    opencinema:      { theme: 'grass',   char: 'z', label: '露天影院' },
    parking:         { theme: 'asphalt', char: 'a', label: '停车场' },
    construction:    { theme: 'dirt',    char: 'g', label: '施工工地' },
    loading:         { theme: 'asphalt', char: 'a', label: '卸货区' },
    busterminal:     { theme: 'asphalt', char: 'a', label: '公交总站' },
    wastetransfer:   { theme: 'asphalt', char: 'a', label: '垃圾中转站' },
    substation:      { theme: 'gravel',  char: 'g', label: '变电站' },
    walled:          { theme: 'gravel',  char: 'g', label: '围墙院落' },
    openstorage:     { theme: 'gravel',  char: 'g', label: '露天仓储' },
    containeryard:   { theme: 'asphalt', char: 'g', label: '集装箱堆场' },
    railsiding:      { theme: 'gravel',  char: 'g', label: '铁路侧线' },
    compost:         { theme: 'dirt',    char: 'g', label: '堆肥场' },
    underparking:    { theme: 'asphalt', char: 'a', label: '桥下停车场' },
    understorage:    { theme: 'asphalt', char: 'a', label: '桥下仓储' },
    underskate:      { theme: 'paving',  char: 'c', label: '桥下滑板场' },
    undergreen:      { theme: 'grass',   char: 'z', label: '桥下绿化' },
    dock:            { theme: 'wood',    char: 'y', label: '码头' },
    boardwalk:       { theme: 'wood',    char: 'y', label: '滨水栈道' },
    pier:            { theme: 'wood',    char: null, label: '栈桥' }
  };

  /* 每个区允许的填充物：[kind, 权重, 最小面积, 最大面积, 最小宽, 最小高] */
  const FILL_TABLE = {
    downtown: [
      ['plaza', 11, 20, 420, 4, 4], ['cafe', 9, 12, 90, 3, 3],
      ['newsstands', 6, 4, 24, 2, 2], ['bikeshare', 5, 3, 16, 2, 2],
      ['art', 5, 4, 26, 2, 2], ['market', 6, 30, 280, 5, 5],
      ['pocketpark', 8, 28, 340, 4, 4], ['steps', 5, 40, 320, 5, 5],
      ['parking', 9, 90, 900, 7, 6], ['construction', 4, 120, 800, 8, 6]
    ],
    commercial: [
      ['market', 12, 24, 320, 5, 5], ['nightmarket', 8, 60, 420, 6, 6],
      ['tempmarket', 6, 40, 340, 5, 5], ['plaza', 9, 20, 320, 4, 4],
      ['cafe', 10, 12, 90, 3, 3], ['opencinema', 4, 60, 320, 7, 6],
      ['parking', 8, 80, 620, 7, 6], ['newsstands', 6, 4, 20, 2, 2],
      ['bikeshare', 5, 3, 14, 2, 2], ['busterminal', 3, 70, 300, 10, 8]
    ],
    residential: [
      ['pocketpark', 12, 20, 320, 4, 4], ['communitygarden', 8, 40, 320, 5, 5],
      ['allotment', 6, 40, 320, 5, 5], ['playground', 9, 32, 240, 5, 5],
      ['basketball', 5, 40, 240, 8, 6], ['dogpark', 4, 36, 220, 5, 5],
      ['parking', 7, 60, 520, 6, 5], ['courtyard', 6, 18, 180, 4, 4],
      ['maze', 3, 60, 280, 6, 6], ['setbackgarden', 8, 4, 70, 2, 2]
    ],
    civic: [
      ['fountain', 7, 16, 130, 4, 4], ['pool', 4, 60, 320, 6, 5],
      ['tennis', 6, 45, 240, 8, 6], ['basketball', 6, 40, 240, 8, 6],
      ['playground', 7, 30, 240, 5, 5], ['plaza', 10, 20, 420, 4, 4],
      ['art', 7, 6, 32, 2, 2], ['steps', 5, 40, 320, 5, 5],
      ['pocketpark', 9, 24, 360, 4, 4], ['opencinema', 3, 60, 320, 7, 6]
    ],
    industrial: [
      ['parking', 10, 60, 900, 6, 5], ['construction', 7, 80, 820, 8, 6],
      ['loading', 9, 22, 320, 4, 4], ['openstorage', 8, 40, 520, 5, 5],
      ['containeryard', 6, 90, 720, 8, 6], ['railsiding', 4, 90, 720, 10, 6],
      ['compost', 4, 40, 320, 5, 5], ['walled', 5, 30, 320, 5, 5],
      ['substation', 5, 24, 220, 4, 4], ['wastetransfer', 4, 30, 260, 4, 4],
      ['busterminal', 5, 70, 340, 10, 8]
    ],
    waterfront: [
      ['dock', 10, 28, 320, 4, 4], ['boardwalk', 10, 14, 220, 3, 3],
      ['fishmarket', 7, 40, 280, 5, 5], ['openstorage', 7, 40, 420, 5, 5],
      ['parking', 6, 60, 520, 6, 5], ['market', 6, 24, 220, 5, 5],
      ['containeryard', 5, 90, 620, 8, 6], ['pocketpark', 5, 24, 260, 4, 4]
    ]
  };
  function fillMeta(kind, w, h, seed) {
    var rng = mulberry32(seed), m = {};
    if (kind === 'parking' || kind === 'underparking') {
      m.aisle = 6 + Math.floor(rng() * 2);
      m.bay = 5.2;
      m.fill = 0.52 + rng() * 0.38;
      m.rows = Math.max(1, Math.floor((h - 2) / (m.bay * 2 + m.aisle)));
    } else if (kind === 'market' || kind === 'nightmarket' || kind === 'tempmarket' || kind === 'fishmarket') {
      m.stallW = 3.2; m.stallD = 2.6;
      m.aisles = Math.max(1, Math.floor((h - 3) / 6));
      m.wet = kind === 'fishmarket';
    } else if (kind === 'playground') {
      m.kit = ['slide', 'swing', 'sandbox', 'spring', 'climb'];
    } else if (kind === 'basketball') { m.court = 'basketball'; m.hoops = 2; }
    else if (kind === 'tennis') { m.court = 'tennis'; m.net = true; }
    else if (kind === 'skate' || kind === 'underskate') { m.ramps = 3 + Math.floor(rng() * 3); }
    else if (kind === 'construction') { m.crane = 1; m.floors = 4 + Math.floor(rng() * 12); m.hoarding = true; }
    else if (kind === 'containeryard') { m.stackRows = 3; m.high = 2 + Math.floor(rng() * 2); }
    else if (kind === 'railsiding') { m.cars = 2 + Math.floor(rng() * 2); }
    else if (kind === 'compost') { m.windrows = Math.max(1, Math.floor(h / 6)); }
    else if (kind === 'dock' || kind === 'boardwalk' || kind === 'pier') { m.plank = true; }
    else if (kind === 'pool' || kind === 'fountain') { m.water = true; }
    else if (kind === 'maze') { m.cells = 4; }
    else if (kind === 'busterminal') { m.bays = 2 + Math.floor(rng() * 2); }
    else if (kind === 'steps') { m.tiers = 3; }
    return m;
  }
  // 按原表的权重区间抽一次，避免为每格地块复制若干份同名候选。
  function pickFillKind(districtKind,w,h,rng){
    const table=FILL_TABLE[districtKind];
    if(!table)return null;
    const area=w*h,options=[];
    let total=0;
    for(const entry of table){
      const [,weight,low,high,minW,minH]=entry;
      if(area<low||area>high||w<minW||h<minH)continue;
      total+=weight;
      options.push(entry);
    }
    if(!total)return null;
    let draw=Math.floor(rng()*total);
    for(const [kind,weight] of options){
      if(draw<weight)return kind;
      draw-=weight;
    }
  }

  return {FILL_KIND, pickFillKind, fillMeta};
})();
if (typeof module !== 'undefined') module.exports = PlotUses;
