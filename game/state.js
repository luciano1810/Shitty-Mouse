/* =========================================================
   state —— 全局状态
   ========================================================= */

const G = {
  running:false, over:false, t:0, time:CFG.totalTime,
  score:0, lives:CFG.lives,
  combo:0, comboT:0, maxCombo:0,
  chain:0, chainT:0, bestChain:0,
  quest:null, questsDone:0, questHold:0,
  total:0, slips:0, chaos:0,
  floor:0,
  poops:[], foods:[], cats:[], items:[], cars:[],
  parts:[], texts:[], rings:[],
  holeSaves:0, campT:0, inHole:false,
  noise:0, lamp:0, lampOn:false, lampGlow:0, owner:null,
  mess:0, messGrow:0,            // 屋子脏乱度 0..100

  nearItem:null, nearStair:null, nearPipe:null,
  inPipe:false, pipe:null, fall:null,
  tvT:0, washT:0, quietT:0, lampBoost:0,
  hitStop:0, chainBonus:0, pops:[],
  evt:null, evtT:0, evtNext:22,
  evtWind:0, evtRain:0, evtMoon:0, evtQuiet:0,
  shake:0, shakeT:0, flash:0,

  /* ---- 新增统计 ---- */
  carSlips:0, carCrashes:0, ownerCatches:0, ownerSlips:0,
  catHits:0, ownerHits:0, carExplodes:0, broken:0, wallsBroken:0, npcStartles:0,
  npcSlips:0, npcSteals:0, npcHitsMine:0, npcHits:0, crowdPeak:0, npcPanics:0, npcMops:0,
  fires:[], fireCount:0, fireGlow:0, wallHp:{},
  /* ---- 混沌系统（game/chaos.js 维护） ---- */
  weather:{ type:'clear', prev:'clear', blend:1, intensity:0.12,
            wind:{ x:0.35, y:0.12 }, windSpeed:0.35, wetness:0.04,
            snow:0, temp:20, label:'晴天' },
  killfeed:[], news:[], debris:[], scorch:[], blasts:[],
  chaosKills:0, chaosLevel:0, chaosLevelF:0, steamPuff:0,
  livedTime:0, deathBy:''
};

/* 3D 版按发生的事故入账，2D 备份保留原有积分和浮字。空 key 表示不计赔。 */
function bookIncident(key, points, kind, options){
  if (!G.pursuit){
    G.score += points;
    return '+' + points;
  }
  const amount = key && PURSUIT.record(key, kind, options);
  return amount ? '+¥' + amount.toLocaleString('zh-CN') : '';
}

function peopleCanHunt(){
  return true;
}

const rat = {
  x:0, y:0, vx:0, vy:0, ang:0, cd:0, inv:0, bob:0,
  gut:CFG.gutStart, stamina:CFG.staminaMax,
  sprinting:false, dashT:0, dashCd:0, dashVx:0, dashVy:0,
  charging:false, charge:0, chargeSrc:null, spray:null, poopTrail:null,
  leakCd:0,
  still:0, hidden:0, slipT:0,
  slack:0,        // 肛门松弛度 0..1：拉多了一时收不住
  tired:0,        // 累 0..1：累了得歇
  jumpY:0, jumpVy:0, jumpBuf:0, coyoteT:0, glideT:0, landSquash:0, airPoops:0,
  onCar:false, rideCar:null, carTopY:0, underCar:null,
  carFling:null, carBatteredUntil:0, carHitGraceUntil:0, carHitBy:null,
  trail:[]
};

/* 主人：每家一个。id 用房子地块编号，方便追溯 */
function makeOwner(homeX, homeY, houseId, houseBox){
  return {
    houseId: houseId || 0,
    seed: ((houseId || 0)*37+11)>>>0, scale:1.04,
    name: OWNER_NAMES[(houseId||0) % OWNER_NAMES.length],
    x: homeX, y: homeY,
    home: { x: homeX, y: homeY },
    box: houseBox || null,   // 自家四壁：{x0,y0,x1,y1}，单位是格
    ang: 0.4, vx:0, vy:0,
    floor: 0,
    /* sleep  躺床上（默认：整局都是夜里，人都在睡）
       wake / patrol / chase / mop / slip / downed / return 见 owner.js */
    state: 'sleep',
    t: 0,               // 当前状态计时
    awakeT: 0,          // 醒着多久了
    anger: 0,           // 0..1，越气越快、越不容易放弃
    torch: 0,           // 手电亮度 0..1
    bob: 0,
    path: [], pathT: 0, goal: null,
    slipT: 0, slipVx:0, slipVy:0, downT: 0,
    mopTarget: null, mopScan: 0,
    caughtCd: 0,
    step: 0,
    /* 声音：他这一户听到多少。每个主人只听自己身边这一片，
       不共用一个全局值 —— 隔了两条街的响动不该把他吵醒。 */
    heard: 0,        // 0..1 归一化后的听觉刺激
    heardRaw: 0,     // 未归一化的累计值（内部用）
    heardT: 0,       // 上次听到声音是什么时候（用来画"嗯？"）
    stir: 0,         // 翻身 / 皱眉的动画量
    roomNoise: 0     // 自家房间这一片的嘈杂度，用于门牌上的提示
  };
}

/* 主人的名字：给各户住户随机分配真实中文姓名 */
const OWNER_NAMES = ['张建国','王秀英','李志强','赵淑芳','刘明华',
                     '陈桂兰','周文杰','吴丽华','郑海涛','孙玉梅'];
