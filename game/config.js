/* =========================================================
   config —— 所有可调数值
   ========================================================= */

const CFG = {
  /* 老鼠速度：268 的时候在屏幕上只有 241px/s（zoom 0.9），
     横穿一屏要 5 秒多 —— 玩家会觉得"它怎么追不上鼠标"。
     提到 380，屏幕速度约 342px/s，配合 zoom 1.1 接近 418px/s，
     指针挪到屏幕另一头大约 2 秒到位，跟手。
     主人追击速度同步上调，保持"跑得掉但很险"的比例。 */
  ratSpeed: 380, runSpeed: 510, dashSpeed: 640, dashDur: 0.19, dashCd: 0.66, dashCost: 22,
  stairSpeedScale: 1.08,
  poopCd: 0.30, poopCost: 13, poopScore: 5,
  poopDurabilityPct: 120, // 污迹的有效时长与耐踩次数
  chargeFull: 0.85, overhold: 0.70, sprayTime: 0.32, sprayDistance: 4,
  leakThreshold: 0.60, dripCost: 1, runnyThreshold: 0.70,
  gutMax: 144, gutStart: 95, gutEmpty: 12, gutDecay: 1.5, eatGain: 34,
  staminaMax: 120, staminaRegen: 17,
  totalTime: 150, lives: 4,
  noiseMax: 100, noiseDecay: 2.0,
  lampDur: 9,

  /* ---- 主人 ---- */
  owner: {
    wakeNeed: 100,        // 动静到这个值就醒
    wakePerMess: 0.34,    // 屋子每脏 1 点，醒来的门槛降这么多
    sleepHeal: 1.9,       // 睡着时动静消退更快（他睡得沉也不算）
    patrolSpeed: 210,
    chaseSpeed: 348,      // 比老鼠的 380 慢一点，跑得掉
    rageSpeed: 380,       // 被摔过一次之后会拼命
    catchR: 24,           // 抓到判定
    sight: 250,           // 手电照亮距离
    fov: 0.52,            // 半角
    lightDur: 0.25,
    awakeMax: 26,         // 醒着最多这么久就困了
    slipStun: 2.6,        // 摔倒后躺多久
    mopTime: 1.1,         // 拖一坨要多久
    mopKeep: 3,           // 一次最多拖几坨
    returnSpeed: 226,
    range: 460          // 归属半径：离床超过这个距离就不追了
  },

  /* ---- 车 ---- */
  car: {
    minGap: 210,          // 同车道最小间距
    slipScore: 55,
    crashScore: 320,
    explodeScore: 520,
    slipTime: 2.2,
    trafficWant: 46,      // 路上同时存在的车（上限）
    hitR: 4               // 老鼠被撞的判定半径（≈鼠身半宽；只算真碰上）
  }
};

const FOOD = {
  banana:{name:'香蕉',hex:'#ffd650',dark:'#74442c'},
  durian:{name:'榴莲',hex:'#ccce46',dark:'#567735'},
  soda:{name:'汽水',hex:'#47b6cb',dark:'#155570'},
  rainbow:{name:'彩虹糖',hex:'#ff728f',dark:'#984699'},
  ice:{name:'冰激凌',hex:'#ffbec2',dark:'#c98841'},
  cheese: { name:'奶酪',   hex:'#e8c153', dark:'#a9822a' },
  chili:  { name:'辣椒',   hex:'#d0412c', dark:'#8f2a1b' },
  milk:   { name:'过期奶', hex:'#e6dfcf', dark:'#a89c86' },
  glow:   { name:'荧光菇', hex:'#6fd8ac', dark:'#3a8f72' },
  fish:   { name:'咸鱼',   hex:'#93c6cd', dark:'#3f707f' },
  coffee: { name:'咖啡豆', hex:'#b37447', dark:'#552d20', energy:36 },
  rice:   { name:'糯米团', hex:'#fff1ce', dark:'#7d583d' }
};

// 图鉴和实际判定共用配方。混合口味与进食次序无关。
const RECIPES = {
  normal:['cheese'],chili:['chili'],milk:['milk'],glow:['glow'],
  chilmilk:['chili','milk'],glowmilk:['glow','milk'],
  fish:['fish'],coffee:['coffee'],rice:['rice'],
  fishrice:['fish','rice'],latte:['coffee','milk'],hotfish:['fish','chili'],
  banana:['banana'],durian:['durian'],soda:['soda'],rainbow:['rainbow'],ice:['ice']
};
const BLENDS=Object.keys(RECIPES).filter(id=>RECIPES[id].length===2);

const POO = {
  banana:{name:'香蕉',slip:32,life:16,dark:'#b47224',light:'#ffe16a',chaos:0,glow:0,smell:1,effect:'滑得更远'},
  durian:{name:'榴莲',slip:23,life:22,dark:'#767223',light:'#d0df66',chaos:0,glow:0,smell:3,effect:'路人绕行'},
  soda:{name:'气泡',slip:24,life:13,dark:'#277487',light:'#acf6eb',chaos:0,glow:0,smell:.7,effect:'起泡后爆开'},
  rainbow:{name:'彩虹',slip:24,life:18,dark:'#ad4980',light:'#ffa9c1',chaos:0,glow:1,smell:1,effect:'七彩拖尾'},
  ice:{name:'冰激凌',slip:20,life:21,dark:'#ba6973',light:'#ffe2bf',chaos:0,glow:0,smell:1,effect:'日晒化开'},
  normal:  { name:'普通',   slip:24, life:20, dark:'#3d2a16', light:'#a97c46', chaos:0, glow:0, smell:1.0 },
  chili:   { name:'辣椒',   slip:26, life:20, dark:'#6e2114', light:'#d4603c', chaos:1, glow:0, smell:1.4 },
  milk:    { name:'稀',     slip:40, life:9,  dark:'#5c4c30', light:'#cbbd92', chaos:0, glow:0, smell:1.7 },
  glow:    { name:'荧光',   slip:24, life:28, dark:'#2f6a58', light:'#66d3aa', chaos:0, glow:1, smell:0.6 },
  chilmilk:{ name:'辣稀',   slip:44, life:10, dark:'#7e3520', light:'#c15a34', chaos:1, glow:0, smell:2.0 },
  glowmilk:{ name:'荧光稀', slip:42, life:16, dark:'#3a6f5b', light:'#6fc79b', chaos:0, glow:1, smell:1.1 },
  fish:    { name:'鱼腥',   slip:21, life:19, dark:'#3b4844', light:'#a2b39b', chaos:0, glow:0, smell:2.5, effect:'引猫' },
  coffee:  { name:'浓咖',   slip:18, life:14, dark:'#3a221d', light:'#a8683b', chaos:0, glow:0, smell:.75, effect:'提神' },
  rice:    { name:'黏糯',   slip:21, life:32, dark:'#6c4e2e', light:'#ebc595', chaos:0, glow:0, smell:.55, sticky:1 },
  fishrice:{ name:'咸鱼饭', slip:27, life:29, dark:'#564830', light:'#d3be87', chaos:0, glow:0, smell:2.15, sticky:1, effect:'引猫黏脚' },
  latte:   { name:'拿铁',   slip:39, life:14, dark:'#583527', light:'#e2af77', chaos:0, glow:0, smell:1.25, effect:'提神' },
  hotfish: { name:'香辣鱼', slip:27, life:16, dark:'#79231b', light:'#e7824f', chaos:1, glow:0, smell:2.4, effect:'引猫失控' },
  // 被打烂的物件留下的碎屑：不滑、不发光，只是脏东西
  debris:  { name:'碎屑',   slip:0,  life:999, dark:'#5a5248', light:'#8a8272', chaos:0, glow:0, smell:0.2 }
};

const CATS = {
  orange: { name:'橘猫', body:'#c98a4a', dark:'#9d6830', eye:'#e0c86a',
            speed:162, patrol:88, sight:214, fov:1.00 },
  black:  { name:'黑猫', body:'#3a3640', dark:'#242029', eye:'#dcd05a',
            speed:140, patrol:82, sight:156, fov:0.92 },
  kitten: { name:'小猫', body:'#d7cdbd', dark:'#ab9f8d', eye:'#8fb8c9',
            speed:172, patrol:120, sight:138, fov:1.20 },
  tabby:  { name:'狸花', body:'#8a8272', dark:'#5e584c', eye:'#c8b05a',
            speed:184, patrol:104, sight:228, fov:1.10 },
  white:  { name:'白猫', body:'#d6d2c8', dark:'#a8a49a', eye:'#7fa8c0',
            speed:150, patrol:96,  sight:196, fov:1.05 },
  fat:    { name:'胖橘', body:'#c08040', dark:'#8e5c28', eye:'#e8c060',
            speed:126, patrol:64,  sight:246, fov:1.16 },
  gray:   { name:'灰猫', body:'#7a7880', dark:'#53515a', eye:'#a8c060',
            speed:168, patrol:92,  sight:204, fov:1.08 }
};

/* 全城同时存在多少只猫（每户住宅里一只 + 街上几只） */
const CAT_POP = {
  perHouse: 1,      // 每户住宅里至少一只
  street: 5,        // 街上游荡的
  maxTotal: 22
};

/* ---- 车 ----
   每个车型给一组尺寸、颜色、速度区间。
   车宽按像素算，跑在行号上。                       */
const CARS = {
  sedan: { w:58, h:27, speed:[172, 216], colors:['#b8443a','#3f5f8a','#8a7a52','#4a4a52','#7a3f62'] },
  taxi:  { w:60, h:28, speed:[150, 186], colors:['#d8a83a'] },
  truck: { w:92, h:33, speed:[122, 148], colors:['#7c7468','#5e6a72'] },
  van:   { w:78, h:31, speed:[138, 168], colors:['#c8c2b4','#6e7a5e'] }
};

/* ---- 评分等级 ----
   从低到高，越往后越离谱。名次靠分数硬卡，不随机。 */
const RANKS = [
  [0,      '老鼠实习生',       '还没搞明白自己该在哪儿拉'],
  [350,    '拉屎练习生',       '手忙脚乱，但方向对了'],
  [1000,   '地板上的小麻烦',   '至少有一块地板记住了你'],
  [2000,   '臭气学徒',         '屋里有味道了'],
  [3500,   '屎壳郎学徒',       '开始懂得囤积的艺术'],
  [5500,   '拖把克星',         '主人拎着拖把追你'],
  [8000,   '气味艺术家',       '每一坨都有构图'],
  [11000,  '深夜捣蛋鬼',       '整栋楼都听得见'],
  [15000,  '马路祸害',         '车开始躲你了'],
  [20000,  '屎界泰斗',         '这已经不是卫生问题'],
  [27000,  '车流恶梦',         '保险公司不赔这一片'],
  [36000,  '猫的梦魇',         '猫现在绕着你走'],
  [48000,  '这房子不能要了',   '中介来了三次，都没进门'],
  [64000,  '拆迁办在等你',     '房东开始考虑改行'],
  [85000,  '城市传说',         '你的事被写进了小区公告'],
  [110000, '市政工程级别',     '这条路要重新铺了'],
  [150000, '不可名状',         '已经没人敢提你的名字']
];
