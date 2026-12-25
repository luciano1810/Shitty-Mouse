// 旧城街区边界、道路等级、桥面与街区样式。单位为米。
const RoadDesign = (() => {
  'use strict';
  const Y_BASE=.010,Y_COARSE=.013;
  const NEW_X=WORLD_W,NEW_Y=WORLD_H;
  const inOldCity=(x,z)=>x>=0&&z>=0&&x<NEW_X&&z<NEW_Y;
  const terrainY=(x,z)=>inOldCity(x,z)?0:Y_COARSE;
  const PAINT_LIFT = .003;    // 薄层路漆，不给每条分道线另垫一块高台
  const BANK_LIMIT = .38;     // 与城市规划的实心路堤起点一致
  const ARRIVAL_Y = .032;
  const ARRIVAL_STREETS = new Set(['air-curb','air-arrive','airlink','sail-09']);
  const deckMinimum = h => h.access?.group==='fy-airport' ? ARRIVAL_Y : .04;
  const DECK_T = 0.72;
  /* 地区街景：路面/人行道色、车道线密度、排水口、路灯密度 */
  const KIND_STYLE = {
    downtown: {
      asphalt: 0x60646b, walk: 0x858990, curb: 0x62666c,
      laneDash: 3.0, laneGap: 3.0, center: 'double',
      crosswalk: 0.55, drainStep: 30, drainSkip: 0.18,
      sidewalkLine: true
    },
    commercial: {
      asphalt: 0x61656b, walk: 0x878b8e, curb: 0x63656a,
      laneDash: 2.8, laneGap: 3.2, center: 'double',
      crosswalk: 0.55, drainStep: 32, drainSkip: 0.22,
      sidewalkLine: true
    },
    residential: {
      asphalt: 0x5a5e64, walk: 0x7f8286, curb: 0x5e6166,
      laneDash: 2.4, laneGap: 3.8, center: 'dash',
      crosswalk: 0.5, drainStep: 38, drainSkip: 0.35,
      sidewalkLine: false
    },
    civic: {
      asphalt: 0x5f636a, walk: 0x8d8b84, curb: 0x66645f,
      laneDash: 2.6, laneGap: 3.4, center: 'double',
      crosswalk: 0.6, drainStep: 34, drainSkip: 0.28,
      sidewalkLine: true
    },
    industrial: {
      asphalt: 0x5f5e58, walk: 0x7d7b75, curb: 0x5c5a56,
      laneDash: 3.4, laneGap: 3.0, center: 'double',
      crosswalk: 0.5, drainStep: 26, drainSkip: 0.12,
      sidewalkLine: false
    },
    waterfront: {
      asphalt: 0x585e64, walk: 0x7f8386, curb: 0x606468,
      laneDash: 2.8, laneGap: 3.4, center: 'double',
      crosswalk: 0.55, drainStep: 30, drainSkip: 0.2,
      sidewalkLine: true
    },
    oldtown: {
      asphalt: 0x55575c, walk: 0x827f79, curb: 0x585550,
      laneDash: 2.2, laneGap: 4.0, center: 'dash',
      crosswalk: 0.45, drainStep: 40, drainSkip: 0.4,
      sidewalkLine: false
    }
  };


  /* 道路层级：宽度 / 人行道 / 绿化 / 车道 / 路灯密度 / 标线 */
  const CLASS_STYLE = {
    highway:    { width: 11, walk: 0.00, verge: 0.00, lanes: 4, lamps: 26, elevated: true,  mark: 'highway', dash: 4.2, gap: 4.4, deck: 'deck' },
    expressway: { width: 9,  walk: 0.00, verge: 0.00, lanes: 4, lamps: 30, elevated: true,  mark: 'expressway', dash: 4.0, gap: 4.2, deck: 'deck' },
    arterial:   { width: 7,  walk: 1.10, verge: 1.20, lanes: 4, lamps: 34, elevated: false, mark: 'arterial', dash: 3.2, gap: 3.4, deck: 'ramp' },
    street:     { width: 4,  walk: 0.90, verge: 0.55, lanes: 2, lamps: 44, elevated: false, mark: 'street',   dash: 2.6, gap: 3.8, deck: 'ramp' },
    local:      { width: 3,  walk: 0.70, verge: 0.30, lanes: 2, lamps: 0,  elevated: false, mark: 'local',    dash: 2.2, gap: 4.4, deck: 'ramp' },
    ramp:       { width: 5,  walk: 0.10, verge: 0.00, lanes: 2, lamps: 0,  elevated: true,  mark: 'ramp',     dash: 3.0, gap: 3.0, deck: 'ramp' }
  };
  const CLASS_ORDER = ['highway', 'expressway', 'arterial', 'street', 'local', 'ramp'];
  function classOf(r){
    const c = String((r && (r.class || r.roadClass || r.kind)) || '').toLowerCase();
    if (c === 'highway' || c === 'motorway' || c === 'freeway') return 'highway';
    if (c === 'expressway' || c === 'express' || c === 'trunk') return 'expressway';
    if (c === 'arterial' || c === 'avenue' || c === 'primary') return 'arterial';
    if (c === 'street' || c === 'secondary' || c === 'collector') return 'street';
    if (c === 'ramp' || c === 'slip') return 'ramp';
    return 'local';
  }
  function classStyle(cls){ return CLASS_STYLE[cls] || CLASS_STYLE.local; }
  function newClassStats(){
    const o = {};
    for (const c of CLASS_ORDER) o[c] = { count: 0, length: 0 };
    return o;
  }

  // 路网与滨海桥板共用六个接地节间，路面和人行道在同一位置开口。
  function bridgeJoint(b){return 6*b.length/Math.ceil(b.length/1.38);}
  function protectedApron(h,x,z){
    if(h.id!=='fy-dep')return false;
    const t=TIDE_SITE.terminal;
    return Math.abs(x-t.origin[0])<t.d+12&&Math.abs(z-t.origin[1])<t.d+12;
  }
  return {Y_BASE,Y_COARSE,inOldCity,terrainY,bridgeJoint,protectedApron,ARRIVAL_STREETS, ARRIVAL_Y, BANK_LIMIT, CLASS_ORDER, DECK_T, KIND_STYLE, NEW_X, NEW_Y, PAINT_LIFT, classOf, classStyle, deckMinimum, newClassStats};
})();
