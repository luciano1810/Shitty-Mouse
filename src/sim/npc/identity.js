// 身份、个性、姓名与外观由原有种子决定，序号由每局第一次布置街道时重置。
/* ---------- 身份 ----------
   speed  正常步速 px/s          tops   上衣类型池（见 TOP_TYPES）
   props  道具池                 scale  身高倍率区间（全局 0.78–1.22）
   girth  胖瘦区间               reach  贴脸动手的距离
   hat    固定帽子               apron  固定围裙
   gait   步态：normal/old/run/bouncy/drunk
   carry  手里拎的食物池
*/
const NPC_KINDS = {
  shopper: { name:'顾客', speed: 56, shirt:['#5a7a9a','#8a6a8a','#7a8a5a','#a86a6a','#c8b090'],
    tops:['coat','sweater','shirt','raincoat'], props:['shopping','bag','umbrella','none'],
    scale:[0.90,1.10], girth:[0.92,1.26], reach:30, gait:'normal' },
  walker:  { name:'路人', speed: 74, shirt:['#6a6a7a','#8a5a5a','#5a6a5a','#7a6a4a','#4a5a72'],
    tops:['tee','hoodie','shirt','coat'], props:['bag','headphones','umbrella','none','none'],
    scale:[0.92,1.16], girth:[0.86,1.20], reach:34, gait:'normal' },
  staff:   { name:'店员', speed: 46, shirt:['#c8c0b0','#b8b0a0','#7a8a72'],
    tops:['apron','shirt','uniform'], props:['none'], apron:true,
    scale:[0.92,1.06], girth:[0.94,1.20], reach:28, gait:'normal', pants:'#4a4038' },
  elder:   { name:'大爷', speed: 44, shirt:['#8a8a78','#7a7a6a','#9a8a7a','#6a7060'],
    tops:['sweater','coat','shirt'], props:['cane','bag','none','none'],
    scale:[0.84,1.00], girth:[0.96,1.26], reach:30, gait:'old' },
  kid:     { name:'小孩', speed: 104, shirt:['#d88a5a','#5a9ad8','#8ad85a','#e0c05a','#c85a9a'],
    tops:['tee','hoodie','jersey'], props:['bag','none','none'],
    scale:[0.78,0.90], girth:[0.80,1.06], reach:26, gait:'bouncy', hat:[0.0,0.0] },
  courier: { name:'快递员', speed: 132, shirt:['#e0b032','#3a6ea8','#d86a3a','#2f8a6a'],
    tops:['vest','raincoat','uniform'], props:['deliverybox'],
    scale:[0.94,1.14], girth:[0.88,1.14], reach:32, gait:'run', hat:'helmet', pants:'#2f3038' },
  jogger:  { name:'夜跑者', speed: 118, shirt:['#4a7ab0','#c85a6a','#58a89a','#8a8a5a'],
    tops:['jersey','tee'], props:['headphones','headphones','none'],
    scale:[0.90,1.08], girth:[0.78,0.96], reach:33, gait:'run' },
  commuter:{ name:'上班族', speed: 88, shirt:['#3f4a68','#4a3f52','#40503f','#5a4a3a','#2f3a4a'],
    tops:['suit','shirt','coat'], props:['briefcase','umbrella','none'],
    scale:[0.96,1.18], girth:[0.88,1.12], reach:32, gait:'normal', pants:'#2f3340' },
  chef:    { name:'厨师', speed: 62, shirt:['#f0ece0','#e8e2d4'],
    tops:['apron','uniform'], props:['none'], apron:true, hat:'toque',
    scale:[0.94,1.12], girth:[1.00,1.30], reach:30, gait:'normal', pants:'#3a3630' },
  guard:   { name:'保安', speed: 52, shirt:['#2f3a52','#3a4258','#26303f'],
    tops:['uniform','vest'], props:['none'], hat:'guardcap',
    scale:[0.96,1.16], girth:[0.94,1.20], reach:34, gait:'normal', pants:'#232a3a' },
  tourist: { name:'游客', speed: 40, shirt:['#e07a5a','#f0c05a','#58a8c8','#c86a8a'],
    tops:['floral','tee','shirt'], props:['camera','umbrella','bag'], hat:[0.55,0.55],
    scale:[0.88,1.06], girth:[0.90,1.22], reach:30, gait:'normal' },
  drunk:   { name:'醉汉', speed: 34, shirt:['#7a6a5a','#8a5a4a','#5a6a7a'],
    tops:['shirt','coat','tee'], props:['bottle','bottle','none'],
    scale:[0.90,1.12], girth:[1.02,1.30], reach:28, gait:'drunk' }
};

/* ---------- 性格 ----------
   reactR  发现距离
   flee    逃跑倾向 0..1.5
   chase   会不会追着打
   watch   会不会蹲下来研究你
   mop     会不会去收拾地上的东西
   spread  惊慌传染系数
   oblivious 走神，反应极慢
   speedK  移动速度系数
   stagger 走路发飘（醉汉）
*/
const NPC_PERSONAS = {
  timid:   { key:'timid',   label:'胆小',  reactR:150, flee:1.5, chase:0, watch:0, mop:0, spread:1.0, color:'#9ec8e8' },
  hothead: { key:'hothead', label:'暴躁',  reactR:112, flee:0.4, chase:1, watch:0, mop:0, spread:0.7, color:'#f08a6a' },
  curious: { key:'curious', label:'好奇',  reactR:172, flee:0.0, chase:0, watch:1, mop:0, spread:1.2, color:'#e8d08a' },
  cold:    { key:'cold',    label:'冷漠',  reactR:54,  flee:0.2, chase:0, watch:0, mop:0, spread:0.2, color:'#a8a8b0' },
  clean:   { key:'clean',   label:'洁癖',  reactR:178, flee:1.2, chase:0, watch:0, mop:1, spread:1.3, color:'#9ee0c0' },
  phone:   { key:'phone',   label:'手机党',reactR:34,  flee:0.3, chase:0, watch:0, mop:0, spread:0.3, oblivious:1, color:'#b8a8d8' },
  gossip:  { key:'gossip',  label:'八卦',  reactR:158, flee:1.0, chase:0, watch:0, mop:0, spread:1.6, color:'#f0b0c8' },
  elder:   { key:'elder',   label:'遛弯',  reactR:118, flee:0.4, chase:0, watch:1, mop:0, spread:0.6, speedK:0.66, color:'#c8c0a0' },
  lazy:    { key:'lazy',    label:'懒散',  reactR:86,  flee:0.35,chase:0, watch:0, mop:0, spread:0.3, speedK:0.82, color:'#c8c8a8' },
  athlete: { key:'athlete', label:'好动',  reactR:140, flee:1.1, chase:0, watch:0, mop:0, spread:1.0, speedK:1.2,  color:'#8ad8c0' },
  drunk:   { key:'drunk',   label:'醉醺醺',reactR:70,  flee:0.3, chase:0, watch:1, mop:0, spread:0.4, speedK:0.7, stagger:1, color:'#d8a878' }
};

/* 身份 → 容易成为哪种性格（权重表，重复就是权重） */
const PERSONA_POOL = {
  shopper: ['timid','timid','cold','phone','gossip','curious','lazy'],
  walker:  ['timid','timid','hothead','cold','phone','gossip','clean','curious'],
  staff:   ['cold','clean','gossip','phone','lazy'],
  elder:   ['elder','elder','clean','gossip','cold'],
  kid:     ['curious','curious','timid','hothead'],
  courier: ['hothead','lazy','curious','cold','athlete'],
  jogger:  ['athlete','athlete','cold','phone'],
  commuter:['cold','phone','lazy','gossip','hothead'],
  chef:    ['hothead','clean','lazy','gossip'],
  guard:   ['cold','cold','hothead','lazy'],
  tourist: ['curious','gossip','phone','timid'],
  drunk:   ['drunk','drunk','gossip','hothead','curious']
};
const NPC_SURNAME = [
  '王','李','张','刘','陈','杨','赵','周','吴','徐',
  '孙','马','朱','胡','郭','何','高','林','罗','郑',
  '梁','谢','宋','唐','许','韩','冯','邓','曹','彭',
  '曾','肖','田','董','潘','袁','蔡','蒋','余','杜',
  '叶','程','苏','魏','吕','丁','沈','姚','卢','傅'
];
const NPC_GIVEN_M = [
  '浩然','宇轩','明哲','志强','俊杰','文博','思远','嘉豪','子涵','天宇',
  '海涛','振华','建明','晓东','鹏飞','成龙','俊熙','泽宇','宇航','博涛',
  '明辉','家乐','一鸣','宏伟','志远','瑞霖','凯旋','峻熙','锦程','致远',
  '浩','磊','涛','杰','伟','勇','超','峰','强','军','辉','斌','翔','洋'
];
const NPC_GIVEN_F = [
  '雨晴','诗涵','梦琪','晓彤','佳怡','欣怡','婉清','若汐','婧琪','雅静',
  '思琪','语嫣','紫涵','可欣','梦瑶','雪怡','美琳','晨曦','嘉欣','心怡',
  '文静','怡然','淑芬','海燕','小梅','佩珊','明月','依诺','安琪','子萱',
  '敏','静','婷','娜','芳','燕','琳','雪','颖','洁','霞','丹','倩','蕾'
];
const NPC_GIVEN_ELDER = [
  '建国','建军','国强','卫国','德华','福海','永福','振邦','明德','长青',
  '秀兰','桂芳','淑珍','玉梅','桂英','秀英','兰英','翠花','凤兰','素芬',
  '金莲','春花','宝珍','月娥','富贵','有才','万福','保国','顺发','文海'
];
const NPC_GIVEN_KID = [
  '乐乐','豆豆','轩轩','朵朵','辰辰','果果','糖糖','阳阳','可可','天天',
  '小宇','小涵','安安','宁宁','佳佳','萌萌','浩浩','彤彤','悠悠','糯米'
];
function pickNpcRealName(kind, look, pk, rng){
  const surname = pk(NPC_SURNAME);
  if (kind === 'elder') return surname + pk(NPC_GIVEN_ELDER);
  if (kind === 'kid') return surname + pk(NPC_GIVEN_KID);
  const femaleHint = !look.beard && (
    ['long','bun','ponytail','bob'].includes(look.hairStyle) ||
    (!['buzz','bald','mohawk'].includes(look.hairStyle) && rng() < 0.48)
  );
  return surname + pk(femaleHint ? NPC_GIVEN_F : NPC_GIVEN_M);
}

/* 8 种肤色 / 6 种发色 / 12 种发型 / 12 类上衣 */
const SKIN_TONES = ['#f0d0b4','#d8ae8e','#c8a184','#b58a68','#e0c0a4','#9c7350','#7a5638','#e8c8a8'];
const HAIR_TONES = ['#2b2320','#3a2c22','#1e1c22','#5a4636','#8a7a62','#b8b0a0'];
const PANTS_TONES = ['#3a3540','#4a4038','#2f3a4a','#5a4a3a','#2a2a30',
                     '#4a4a52','#6a5a48','#33404a','#584a56','#3e4a3a'];
const HAIR_STYLES = ['short','buzz','bowl','bob','long','bun',
                     'ponytail','topknot','curly','mohawk','bald','wild'];
const TOP_TYPES = {
  tee:      { label:'短袖',     pattern:'solid' },
  shirt:    { label:'衬衫',     pattern:'stripe' },
  suit:     { label:'西装',     pattern:'solid' },
  hoodie:   { label:'卫衣',     pattern:'solid' },
  raincoat: { label:'雨衣',     pattern:'solid' },
  apron:    { label:'围裙',     pattern:'solid' },
  vest:     { label:'反光背心', pattern:'reflect' },
  floral:   { label:'花衬衫',   pattern:'floral' },
  coat:     { label:'外套',     pattern:'solid' },
  sweater:  { label:'毛衣',     pattern:'stripe' },
  uniform:  { label:'制服',     pattern:'solid' },
  jersey:   { label:'运动服',   pattern:'number' }
};
const HAT_KINDS = ['cap','beanie','sunhat','helmet','toque','guardcap'];
const HAT_TONES = ['#8a4a3a','#3a4a6a','#4a4a4a','#6a5a3a','#2f5a48','#8a2f3a','#c8b070'];
const UMB_TONES = ['#2f3a52','#8a3a42','#3a5a48','#6a5a3a','#4a4a5a','#8a6a2f','#b8b0a0'];
const PROP_TYPES = ['none','bag','briefcase','shopping','camera','headphones','umbrella',
                    'cane','bottle','deliverybox'];

/* =========================================================
   确定性随机：同一个 (身份, 格子, 序号) 永远长成同一个人
   ========================================================= */
let NPC_SEQ = 0;

function npcHash32(str){
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++){
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function npcRng(seed){
  let s = (seed >>> 0) || 0x9e3779b9;
  return function(){
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;  s >>>= 0;
    return s / 4294967296;
  };
}

/* 外观签名：验收用。同一套字段 → 同一个字符串。 */
function npcLookKey(n){
  const L = (n && n.look) || n || {};
  return [L.top || 'shirt', L.pattern || 'solid',
          L.skinIdx === undefined ? L.skin : ('s' + L.skinIdx),
          L.hairStyle || 'short',
          L.hatKind || (L.hat ? 'cap' : '-'),
          L.prop || '-', L.beard || '-', L.mask ? 'mask' : '-',
          L.glasses ? 'g' : '-',
          Math.round((L.scale || 1) * 100)].join('|');
}

function npcScaleOf(look){
  return clamp((look && look.scale) || 1, 0.78, 1.22);
}

/* =========================================================
   生成
   ========================================================= */

function spawnNPC(kind, tx, ty, opts){
  opts = opts || {};
  const def = NPC_KINDS[kind] || NPC_KINDS.walker;
  const seed = (opts.seed !== undefined && opts.seed !== null)
    ? (opts.seed >>> 0)
    : npcHash32(kind + '|' + tx + ',' + ty + '|' + (NPC_SEQ++));
  const rng = npcRng(seed);
  const rr = (a, b) => a + (b - a) * rng();
  const pk = arr => arr[(rng() * arr.length) | 0] || arr[0];

  const pkey = pk(PERSONA_POOL[kind] || PERSONA_POOL.walker);
  const persona = NPC_PERSONAS[pkey] || NPC_PERSONAS.timid;

  const top = pk(def.tops || ['shirt']);
  const topDef = TOP_TYPES[top] || TOP_TYPES.shirt;
  const skinIdx = (rng() * SKIN_TONES.length) | 0;
  const hairIdx = (rng() * HAIR_STYLES.length) | 0;
  const hairStyle = HAIR_STYLES[hairIdx];

  /* 帽子：身份固定帽 > 身份概率帽 > 随机（部分发型自带帽） */
  let hatKind = null;
  if (typeof def.hat === 'string') hatKind = def.hat;
  else if (Array.isArray(def.hat) && rng() < def.hat[0]) hatKind = pk(HAT_KINDS);
  else if (rng() < 0.16) hatKind = pk(['cap','beanie','sunhat','cap']);
  const hatColor = pk(HAT_TONES);

  /* 胖瘦：身份区间 + 个体抖动；小孩/夜跑者偏瘦，厨师/醉汉偏胖 */
  const girth = clamp(rr(def.girth[0], def.girth[1]) * (0.94 + rng() * 0.12), 0.76, 1.36);

  /* 身高：身份区间；最后硬夹到 0.78–1.22 */
  const scale = clamp(rr(def.scale[0], def.scale[1]), 0.78, 1.22);

  /* 上衣图案：基础由类型决定，衬衫/毛衣/外套再随机换成条纹或格子 */
  let pattern = topDef.pattern;
  if (pattern === 'solid' && rng() < 0.30){
    pattern = pk(['stripe','plaid','dots']);
  } else if ((top === 'shirt' || top === 'sweater') && rng() < 0.35){
    pattern = 'plaid';
  }
  const patternColor = pattern === 'solid' ? null : pk(['#e8e0d0','#2f3a52','#8a3a42',
    '#d8b070','#4a6a58','#c8b8a8','#553a4a']);

  /* 道具：身份池；雨伞另外有 20% 的“备一把”概率 */
  let prop = pk(def.props || ['none']);
  const hasUmb = prop === 'umbrella' || rng() < 0.20;
  const umbColor = pk(UMB_TONES);

  /* 胡子 / 口罩 / 眼镜 / 手机 */
  let beard = null;
  const beardK = rng();
  if (beardK < 0.30) beard = 'stubble';
  else if (beardK < 0.44) beard = 'goatee';
  else if (beardK < 0.52) beard = 'full';
  if (kind === 'kid') beard = null;
  const mask = rng() < (kind === 'courier' ? 0.35 : 0.13);
  const glasses = rng() < (kind === 'commuter' ? 0.46 : (kind === 'elder' ? 0.52 : 0.24));
  const glassesKind = pk(['square','round','sun']);
  const phone = persona.key === 'phone' || rng() < 0.18;

  const look = {
    /* ---- 旧字段（2D 版与旧 rig 都读这些，一个都不能少） ---- */
    skin: SKIN_TONES[skinIdx],
    shirt: pk(def.shirt || ['#6a6a7a']),
    pants: def.pants || pk(PANTS_TONES),
    hair: pk(HAIR_TONES),
    hairStyle: hatKind ? (hairStyle === 'bald' ? 'bald' : hairStyle) : hairStyle,
    hat: hatKind ? hatColor : null,
    hatColor,
    glasses,
    bag: prop === 'bag',
    phone,
    apron: !!def.apron || top === 'apron',
    scale,
    /* ---- 新字段 ---- */
    seed,
    skinIdx,
    hairIdx,
    top,
    topLabel: topDef.label,
    pattern,
    patternColor,
    girth,
    hatKind,
    glassesKind,
    mask,
    maskColor: pk(['#f0ece4','#cfe0ee','#2f3a48']),
    beard,
    prop,
    hasUmb,
    umbColor,
    gait: def.gait || 'normal',
    shoe: pk(['#2a2622','#3a3028','#4a3a30','#20242a']),
    bagColor: pk(['#5a4232','#6a4c38','#3a4a5a','#7a5a42','#2f3a34']),
    accent: pk(['#d8d0c0','#c84a3a','#4a7ab0','#e0b032','#58a87a']),
    hand: rng() < 0.5 ? 'left' : 'right',       // 拎东西的手
    stride: 0.82 + rng() * 0.4,                  // 步幅
    hunch: kind === 'elder' || kind === 'drunk' ? 0.10 + rng() * 0.08 : rng() * 0.04,
    sig: ''
  };
  look.takeaway=kind==='commuter'&&!phone&&!hasUmb&&(prop==='none'||prop==='briefcase'&&look.hand==='left');
  look.sig = npcLookKey(look);
  return {
    ...humanCondition(),
    kind, kindName: def.name, def, persona, look, floor: 0,
    seed,
    name: pickNpcRealName(kind, look, pk, rng),
    x: tx*TILE + TILE/2, y: ty*TILE + TILE/2,
    vx:0, vy:0, ang: rnd(0, TAU),
    state: 'walk', t: 0,
    path: [], pathT: 0,
    // 视线、短时记忆和动作提示随本人保留，远近模型切换不能重置这些值。
    attention:0, lookAngle:0, lookDown:0, evidence:0, seenT:0, seesRat:false,
    socialCd:1+(seed%47)*.074, meeting:null, activity:null,
    yieldSide:0, yieldT:0, shoulder:0, turnAhead:0, travel:0,
    bob: rnd(0, TAU),
    carry: pick(['cheese','milk','chili','chili','banana','banana','soda','soda','durian','durian','glow','coffee','rice','fish','rainbow','ice']),
    carries: true, dropped: false,
    stolen:0,
    watchPt: null, watchT: 0, photoT: 0, flash: 0,
    crossT: 0, crossDir: null, crossCd: rnd(3, 12), crossWait: 0, lookBoth: 0,
    mopTarget: null, mopT: 0,
    sayCd: 0,
    home: { x: tx, y: ty },
    shelter: null, shelterT: 0, shelterCd: rnd(2, 8),
  };
}

// 新行人和复岗的警员从相同的受击、天气和起身状态开始。
function humanCondition(){
  return {
    fear: 0,                 // 0..1，越怕越乱
    mood: 0,                 // 0 平静 / 1 注意 / 2 慌 / 3 崩
    grudge: 0,               // 0..3 记仇
    bubble: null,
    reactCd:0,
    slipVx:0, slipVy:0, slipT: 0,
    dead: false, deadT: 0, deathAng: 0, deathKind: '',
    culpritT: 0,             // 这期间被撞算玩家的
    kickCd: 0,

    /* ---- 天气反应（rig 读这些字段摆姿态） ---- */
    wet: 0,                  // 0..1 衣服湿透程度
    snow: 0,                 // 0..1 肩上积雪
    umb: 0,                  // 0..1 伞张开程度
    umbBurned: false,        // 伞被烧了
    umbFlipped: 0,           // 伞被风吹翻
    shiver: 0,               // 0..1 缩脖搓手
    cover: 0,                // 0..1 捂口鼻
    squint: 0,               // 0..1 眯眼
    wxType: 'clear',
    windLean: 0,

    /* ---- 火 / 爆炸（CX 与 rig 都读这些字段） ---- */
    onFire: null,            // {t,dur,src} —— CX.ignite 写
    burning: 0,              // 本地闩锁：一旦着了就烧到底
    burnT: 0,
    burnDur: 0,
    burnedOut: false,
    charred: false,
    scorch: 0,
    launched: null,          // {vx,vy,vz,z,spin,rot,...}
    bounceT: 0,
    igniteCd: 0,
    burnSayCd: 0,
    fireCd: 0
  };
}
