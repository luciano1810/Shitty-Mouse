/* =========================================================
   cityinteract3d —— 街头 / 室内可交互物（window.CITYACT）
   ---------------------------------------------------------
   为什么单独一层：
     CP3 的街头物件是「看得见的布景」，CITYGAME 的电梯/楼梯是
     「换层入口」，两者都不负责“按一下会发生什么”。这一层把
     ≥15 种街头 + ≥11 种室内小物做成真正能用的交互：
       · 2.5 格内给动词短语提示（买汽水 / 撞翻垃圾桶）
       · 前摇 → 命中 → 收势（I3 的 reach / pickup / leap 三段）
       · 命中帧才有反馈：粒子、程序化音效、HUD 飘字
       · 每件 1.5s 冷却，同一件不能连刷分
   底线：
     · classic script + window.CITYACT，无 import/export、无外部资源
     · 只读 window.CITY3D，不生成城市、不改 MAP / G.npcs / G.cars
     · 交互冷却结束后的成功动作交由 CITYPLAY 处理
     · 不新增动态 PointLight：自发光 + 加色片 + 地面光池
   ========================================================= */

const CITYACT = (function(){
  'use strict';

  const VERSION = '1.0.0';
  const TILE = 40;               // 模拟层 40px/格
  const FOCUS_TILES = 2.5;       // 提示距离（格）
  const FOCUS_PX = FOCUS_TILES * TILE;
  const REACH_PX = 2.7 * TILE;   // 命中判定略放 0.2 格，避免“提示了按不动”
  const COOLDOWN = 1.5;          // 每件冷却（秒）
  const REWARD_GAP = 42;         // 同一件再次给分的最小间隔（秒）
  const VIEW_TILES = 53;        // 超过这个距离整件隐藏（格）

  const api = { version: VERSION, focusRangePx: FOCUS_PX, reachRangePx: REACH_PX };

  let scene = null;
  let city = null;
  let root = null;               // 室外根组
  let indoorRoot = null;         // 室内根组
  let now = 0;
  let player = { x: 0, y: 0 };
  let playerKnown = false;
  let lastIndoor = false;

  let outdoorBuilt = false;
  let outdoorRecs = [];
  let outdoorTargets = [];
  let byKind = {};
  const roomRewards = new Map();
  let lastUsed = null;
  let useCount = 0;

  const indoor = {
    key: null, plan: null, group: null, recs: [], targets: [],
    level: 0, baseY: 0
  };

  const pending = [];            // I3 缺席时的本地命中计时
  const anims = [];              // 正在播放的对象动画
  const cdById = new Map();
  const recById = new Map();

  /* =========================================================
     目录
     ---------------------------------------------------------
     label 是动词短语（提示文案），name 是物件名，hint 写清结果。
     show 选 I3 的招式：item = pickup / source = reach / npc = leap。
     ========================================================= */
  const OUT_TYPES = [
    {
      type: 'vending', name: '自动售货机', show: 'item', pts: 2, glass: true,
      variants: [
        { key: 'soda', label: '买汽水', hint: '冰镇汽水 · 罐子滚出来', tint: 0x6fd6ff },
        { key: 'snack', label: '买零食', hint: '薯片卡在货道上', tint: 0xffb45e },
        { key: 'umbrella', label: '买雨伞', hint: '透明应急伞 · 雨天有用', tint: 0xc7a8ff }
      ]
    },
    {
      type: 'foodStall', name: '食摊', show: 'item', pts: 3, stamina: 3,
      variants: [
        { key: 'skewer', label: '买烤串', hint: '炭火烤串 · 趁热', tint: 0xff8a4a },
        { key: 'pancake', label: '买煎饼', hint: '加蛋加脆饼', tint: 0xffce6a },
        { key: 'coffee', label: '买咖啡', hint: '纸杯热咖啡 · 提神', tint: 0xd8b48a },
        { key: 'seafood', label: '买海鲜', hint: '铁板鱿鱼 · 滋滋响', tint: 0x7fd6c8 }
      ]
    },
    { type: 'trash', name: '垃圾桶', show: 'npc', pts: 1,
      variants: [{ key: 'bin', label: '撞翻垃圾桶', hint: '纸片撒一地 · 会自己立回来', tint: 0x7fd6c8 }] },
    { type: 'mailbox', name: '邮筒', show: 'item', pts: 1,
      variants: [{ key: 'letter', label: '寄封信', hint: '投进邮筒 · 听个响', tint: 0xffce6a }] },
    { type: 'parcel', name: '快递柜', show: 'source', pts: 3,
      variants: [{ key: 'parcel', label: '取快递', hint: '柜门弹开 · 小纸箱', tint: 0xffb45e }] },
    { type: 'bike', name: '共享单车', show: 'item', pts: 1,
      variants: [{ key: 'share', label: '拨动车铃', hint: '车铃能引开附近的猫', tint: 0xd9ff57 }] },
    { type: 'hydrant', name: '消防栓', show: 'npc', pts: 2,
      variants: [{ key: 'spray', label: '拧开消防栓', hint: '喷出水柱，冲净四周地面', tint: 0x6fd6ff }] },
    { type: 'cone', name: '锥桶', show: 'npc', pts: 1,
      variants: [{ key: 'kick', label: '踢飞锥桶', hint: '飞出去 · 五秒后回来', tint: 0xff8a4a }] },
    { type: 'phone', name: '电话亭', show: 'source', pts: 1,
      variants: [{ key: 'call', label: '打个电话', hint: '电话铃能引来附近的猫', tint: 0xffce6a }] },
    { type: 'atm', name: 'ATM', show: 'item', pts: 2,
      variants: [{ key: 'cash', label: '取点现金', hint: '吐钞 · 取出现金', tint: 0x9cffb0 }] },
    { type: 'piano', name: '街头钢琴', show: 'item', pts: 3,
      variants: [{ key: 'play', label: '弹一曲', hint: '琴声会引来附近的猫', tint: 0xffe6ae }] },
    { type: 'newsstand', name: '报刊亭', show: 'item', pts: 1,
      variants: [{ key: 'paper', label: '买份报纸', hint: '今日头条 · 油墨味', tint: 0xffb45e }] },
    { type: 'busStop', name: '公交站牌', show: 'item', pts: 1,
      variants: [{ key: 'wait', label: '看公交牌', hint: '末班 23:40 · 别等了', tint: 0x9cc2ff }] },
    { type: 'manhole', name: '井盖', show: 'source', pts: 2,
      variants: [{ key: 'sewer', label: '钻进下水道', hint: '掀盖进入地下管网 · 洗味甩追兵并跨街穿行', tint: 0x9cffb0 }] },
    { type: 'barrier', name: '施工路障', show: 'npc', pts: 1,
      variants: [{ key: 'push', label: '挪开路障', hint: '挡路的横杆 · 挪开一条缝', tint: 0xff8a4a }] }
  ];

  const IN_TYPES = [
    { type: 'coffeeCounter', name: '咖啡柜台', show: 'item', pts: 2, glass: true, stamina: 3,
      variants: [{ key: 'latte', label: '买杯咖啡', hint: '蒸汽噗噗 · 纸杯烫手', tint: 0xffce6a }] },
    { type: 'newsRack', name: '报刊架', show: 'item', pts: 1,
      variants: [{ key: 'read', label: '翻翻报纸', hint: '纸页哗啦 · 夹着旧广告', tint: 0xffb45e }] },
    { type: 'powerBank', name: '共享充电宝', show: 'source', pts: 2,
      variants: [{ key: 'borrow', label: '借充电宝', hint: '仓门弹开 · 指示灯变绿', tint: 0x9cffb0 }] },
    { type: 'doorButton', name: '自动门按钮', show: 'item', pts: 1,
      variants: [{ key: 'open', label: '按开门', hint: '门铃响 · 玻璃门滑开', tint: 0x9cffb0 }] },
    { type: 'fireCabinet', name: '消防箱', show: 'source', pts: 1, glass: true,
      variants: [{ key: 'open', label: '开消防箱', hint: '玻璃门弹开 · 灭火器还在', tint: 0xff6b4a }] },
    { type: 'elevatorButton', name: '电梯召唤按钮', show: 'item', pts: 0,
      variants: [{ key: 'call', label: '呼叫电梯', hint: '走入轿厢后按 E 选层', tint: 0xffb45e }] },
    { type: 'plantPot', name: '绿植盆', show: 'npc', pts: 1,
      variants: [{ key: 'topple', label: '撞倒绿植', hint: '花盆翻倒 · 土撒出来', tint: 0x7fd6a8 }] },
    { type: 'deskBell', name: '前台铃', show: 'item', pts: 1,
      variants: [{ key: 'ding', label: '按铃', hint: '铃声会惊动附近的住户和猫', tint: 0xffd27a }] },
    { type: 'drawerUnit', name: '抽屉柜', show: 'source', pts: 2,
      variants: [{ key: 'search', label: '翻抽屉', hint: '抽屉滑开 · 有回形针', tint: 0xd8b48a }] },
    { type: 'waterDispenser', name: '饮水机', show: 'item', pts: 1, glass: true, stamina: 4,
      variants: [{ key: 'water', label: '接杯水', hint: '咕嘟咕嘟 · 回一点体力', tint: 0x7fd6ff }] },
    { type: 'vendingIndoor', name: '室内售货机', show: 'item', pts: 2, glass: true,
      variants: [{ key: 'drink', label: '买饮料', hint: '罐子掉进取物口', tint: 0x6fd6ff }] }
  ];

  // 型号、动作、反馈和游戏效果分开。相同机型可使用不同的声音、产物和颜色。
  const activities={};
  function activity(key,name,label,model,effect,tint){
    activities[key]={key,name,label,hint:'',model,effect,tint};
  }
  activity('flour','面粉袋','咬破面粉袋','sack','dust',0xffdfac);
  activity('steam','蒸点炉','掀飞笼盖','steam','rice',0xf5ab52);
  activity('mill','茶碾','扒飞茶末','mill','dust',0x89ca85);
  activity('brew','茶炉','撞洒茶水','pot','wash',0x5dba92);
  activity('catalog','目录柜','扯出索引卡','books','paper',0xdeb06e);
  activity('stamp','盖章台','乱踩印泥','press','ink',0xe25847);
  activity('vinyl','唱片箱','扒飞唱片','records','discs',0xc381d7);
  activity('listen','电唱机','乱拨唱针','turntable','music',0xe87999);
  activity('spray','喷雾花架','咬破喷雾管','garden','wash',0x5acfa6);
  activity('wrap','包装台','扒散花束','flowers','petals',0xff729a);
  activity('print','彩印机','踩住打印键','printer','paper',0x49b8ba);
  activity('weigh','台秤','跳上秤盘','scale','ding',0xf9b436);
  activity('bag','打包机','咬穿零食袋','press','cheese',0xf59d50);
  activity('shave','刨冰机','扒飞碎冰','mill','snow',0x63cff2);
  activity('syrup','糖浆架','撞倒糖浆瓶','bottles','milk',0xf76778);
  activity('grind','磨豆机','撞翻咖啡豆','mill','coffee',0xcc895a);
  activity('coffee','手冲壶','拱翻咖啡壶','pot','coffee',0xc78f6b);
  activity('scan','扫码台','乱踩扫码器','screen','ding',0x47d8af);
  activity('receipt','收银机','扯爆小票卷','printer','paper',0x58c6aa);
  activity('measure','量尺台','弹飞卷尺','scale','ding',0xebbe5a);
  activity('sew','缝纫机','缠乱线轴','press','noise',0xe48893);
  activity('knead','面粉堆','钻进面粉堆','sack','dust',0xfaca76);
  activity('bake','烤炉','偷叼面包','oven','cheese',0xff9241);
  activity('noodles','煮面炉','掀翻面碗','pot','rice',0xf6ae62);
  activity('boil','火锅炉','扒翻辣椒碟','pot','chili',0xf45e3e);
  activity('chop','备菜台','踩翻菜盆','scale','ding',0x88d078);
  activity('grill','煎台','叼走烤鱼','oven','fish',0xef9557);
  activity('ticket','取票机','狂扯号码纸','printer','paper',0xf3ab4b);
  activity('checkin','登记机','乱踩登记键','screen','ding',0x71cdd4);
  activity('key','房卡机','扒飞房卡','printer','cards',0xead18b);
  activity('chalk','粉笔盒','踩碎粉笔','chalk','dust',0x93cab5);
  activity('bell','电铃','乱敲电铃','bell','noise',0xe05643);
  activity('books','作业架','扒落作业本','books','paper',0x61aaa3);
  activity('paint','颜料架','打翻颜料','bottles','ink',0xd94b77);
  activity('clay','陶艺台','撞歪陶罐','clay','dust',0xb97249);
  activity('blocks','模型台','推倒积木','blocks','ding',0xdb9a47);
  activity('frame','小画架','抓花画布','frame','ink',0x6fc39c);
  activity('fossil','化石台','刨出骨头','fossil','dust',0xd2b681);
  activity('gauze','纱布架','扯开纱布卷','gauze','paper',0x6dc1bc);
  activity('tray','托盘架','撞翻托盘','tray','ding',0xa4cdd1);
  activity('exhibit','展柜','撞歪船模','ship','ding',0x77ccc9);
  activity('project','放映机','乱拨放映机','projector','noise',0xad93ed);
  activity('pulse','心率仪','蹦上心率仪','screen','ding',0xf16880);
  activity('sport','计时器','乱按计时器','screen','ding',0x77cc7b);
  activity('report','报告机','撕碎报告','printer','paper',0x83d8af);
  activity('sample','样品架','撞翻样品瓶','bottles','ink',0x69ccdb);
  activity('scope','显微镜','扒落切片','scope','glow',0x64b6e4);
  activity('air','充气泵','拔掉气管','fan','gust',0xf0b24a);
  activity('view','观景镜','撞歪镜筒','scope','ding',0x5abcc6);
  activity('test','检测台','乱拨仪表','screen','ding',0x72d5be);
  activity('fan','通风机','把碎纸塞进风机','fan','gust',0x6cd2dc);
  activity('reboot','控制台','乱踩控制台','screen','noise',0x67d5f7);
  activity('count','点钞机','扯飞钞票','printer','cash',0x71cc84);
  activity('record','录音台','对着麦克风尖叫','turntable','music',0xe27567);
  activity('copy','复印机','复印鼠屁股','printer','paper',0xa0b3d4);
  activity('chill','冷风机','扒出冰碴','fan','snow',0x8be4ff);
  activity('drill','台钻','乱踩台钻开关','press','noise',0xeeb04b);
  IN_TYPES.push({type:'activity',name:'操作台',show:'item',pts:2,variants:Object.values(activities)});

  const TYPE_BY_KEY = {};
  for (const t of OUT_TYPES) TYPE_BY_KEY[t.type] = t;
  for (const t of IN_TYPES) TYPE_BY_KEY[t.type] = t;

  /* =========================================================
     小工具
     ========================================================= */
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = k => k * k * (3 - 2 * k);
  const easeOut = k => 1 - (1 - k) * (1 - k);

  function hash32(x){
    x = x | 0;
    x = Math.imul(x ^ (x >>> 16), 2246822507);
    x = Math.imul(x ^ (x >>> 13), 3266489909);
    return (x ^ (x >>> 16)) >>> 0;
  }
  function hash01(seed, x, y){
    return hash32(seed ^ Math.imul(x + 17, 73856093) ^ Math.imul(y + 31, 19349663)) / 4294967296;
  }
  function distPx(ax, ay, bx, by){ return Math.hypot(ax - bx, ay - by); }
  function groundChar(x, y){
    if((x<0||y<0) && city && city.fringe)return city.fringe.cell(x,y);
    try {
      if (city && city._ground && city._ground[y]) {
        const r = city._ground[y];
        return (typeof r === 'string') ? r[x] : r[x];
      }
      if (typeof MAP !== 'undefined' && MAP && MAP[0] && MAP[0].grid && MAP[0].grid[y]) {
        const r = MAP[0].grid[y];
        return (typeof r === 'string') ? r[x] : r[x];
      }
    } catch (e){}
    return null;
  }
  const SURFACE_Y = { '=': 0.02, 'y': 0.145, 'a': 0.02, 'c': 0.03, 'z': 0.03, 'g': 0.03, 'w2': 0.02, 'V': 0.02 };
  function groundYAt(px, py){
    try {
      if (typeof CITYGAME !== 'undefined' && CITYGAME && CITYGAME.groundYAt){
        const y = CITYGAME.groundYAt(px, py);
        if (typeof y === 'number' && isFinite(y)) return y;
      }
    } catch (e){}
    const ch = groundChar(Math.floor(px / TILE), Math.floor(py / TILE));
    return SURFACE_Y[ch] != null ? SURFACE_Y[ch] : 0;
  }
  function w3x(px){ return px / TILE; }
  function w3z(py){ return py / TILE; }

  /* =========================================================
     几何积木：一个对象按「实体 / 发光 / 玻璃」三种材质合并
     ---------------------------------------------------------
     每个小物 1-3 个 mesh，76 件也就是 150 个左右的 draw call；
     同屏再按距离剔除，不会把整机预算吃穿。
     ========================================================= */
  const GB = {};
  function baseGeo(){
    if (GB.box) return GB;
    GB.box = new THREE.BoxGeometry(1, 1, 1);
    GB.cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    GB.cyl6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
    GB.cone = new THREE.ConeGeometry(0.5, 1, 10);
    GB.sphere = new THREE.SphereGeometry(0.5, 8, 6);
    GB.plane = new THREE.PlaneGeometry(1, 1);
    GB.circle = new THREE.CircleGeometry(0.5, 14);
    GB.torus = new THREE.TorusGeometry(0.5, 0.075, 5, 14);
    return GB;
  }

  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _n3 = new THREE.Matrix3();
  const _col = new THREE.Color();

  function Kit(){
    baseGeo();
    this.p = []; this.n = []; this.c = [];
  }
  Kit.prototype.add = function(geo, x, y, z, sx, sy, sz, rx, ry, rz, color){
    baseGeo();
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _v.set(x, y, z);
    _s.set(sx, sy, sz);
    _m4.compose(_v, _q, _s);
    if(geo===GB.box || geo===GB.cyl || geo===GB.cyl6 || geo===GB.cone)
      window.CONTACT3?.capture(this,_m4,geo===GB.box?0:.5);
    if(geo===GB.box && Math.min(sx,sy,sz)>.016 && Math.max(sx,sy,sz)>.06){
      geo=FORM3.bevel(sx,sy,sz);
      _m4.compose(_v,_q,_s.set(1,1,1));
    }
    _n3.getNormalMatrix(_m4);
    _col.set(color == null ? 0xffffff : color);
    const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index;
    const count = idx ? idx.count : pos.count;
    for (let i = 0; i < count; i++){
      const k = idx ? idx.getX(i) : i;
      _v.fromBufferAttribute(pos, k).applyMatrix4(_m4);
      this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(nor, k).applyMatrix3(_n3).normalize();
      this.n.push(_v.x, _v.y, _v.z);
      const ca=geo.attributes.color;
      if(ca)this.c.push(_col.r*ca.getX(k),_col.g*ca.getY(k),_col.b*ca.getZ(k));
      else this.c.push(_col.r,_col.g,_col.b);
    }
    return this;
  };
  Kit.prototype.box = function(w, h, d, x, y, z, color, ry, rx, rz){
    return this.add(GB.box, x, y, z, w, h, d, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.cyl = function(r, h, x, y, z, color, seg, ry, rx, rz){
    return this.add(seg === 6 ? GB.cyl6 : GB.cyl, x, y, z, r * 2, h, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.cone = function(r, h, x, y, z, color, ry, rx, rz){
    return this.add(GB.cone, x, y, z, r * 2, h, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.sphere = function(r, x, y, z, color){
    return this.add(GB.sphere, x, y, z, r * 2, r * 2, r * 2, 0, 0, 0, color);
  };
  Kit.prototype.ring = function(r, x, y, z, color, ry, rx, rz){
    return this.add(GB.torus, x, y, z, r * 2, r * 2, r * 2, rx || 0, ry || 0, rz || 0, color);
  };
  Kit.prototype.plane = function(w, h, x, y, z, color, ry, rx){
    return this.add(GB.plane, x, y, z, w, h, 1, rx || 0, ry || 0, 0, color);
  };
  Kit.prototype.circle = function(r, x, y, z, color, rx){
    return this.add(GB.circle, x, y, z, r * 2, r * 2, 1, rx == null ? -Math.PI / 2 : rx, 0, 0, color);
  };
  Kit.prototype.empty = function(){ return this.p.length === 0; };

  const MAT = {};
  function materials(){
    if (MAT.solid) return MAT;
    MAT.solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness:.66, metalness:.09 });
    MAT.glass = new THREE.MeshStandardMaterial({ roughness:.17,metalness:.12,
      vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false,
      side: THREE.DoubleSide
    });
    window.SURFACE3?.group(MAT,{solid:'plaster',glass:'glass'},true);
    MAT.glow = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.96, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide
    });
    return MAT;
  }
  function kitMesh(kit, mat, name){
    if (!kit || kit.empty()) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(kit.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(kit.n, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(kit.c, 3));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.name = name || '';
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }

  /* 地面光池：径向渐变贴图 + 加色，obj 内最多 1 个 draw call */
  let poolTex = null;
  const poolMats = {};
  function poolTexture(){
    if (poolTex) return poolTex;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.38)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    poolTex = new THREE.CanvasTexture(cv);
    poolTex.encoding = THREE.sRGBEncoding;
    return poolTex;
  }
  function addPool(group, color, size, y){
    const key = String(color);
    let mat = poolMats[key];
    if (!mat){
      mat = new THREE.MeshBasicMaterial({
        map: poolTexture(), color: color, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      });
      poolMats[key] = mat;
    }
    const mesh = new THREE.Mesh(GB.plane, mat);
    mesh.scale.set(size, size, 1);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, (y == null ? 0.015 : y), 0);
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  }

  /* 组装一个小物：pivot 用于倒地/翻飞，不破坏朝向 */
  function assemble(rec, parts){
    const group = new THREE.Group();
    group.name = 'cityact:' + rec.id;
    const pivot = new THREE.Group();
    group.add(pivot);
    materials();
    const meshes = [];
    if (parts.solid && !parts.solid.empty()){
      const m = kitMesh(parts.solid, MAT.solid, 'solid');
      if (m) { pivot.add(m); meshes.push(m); }
    }
    if (parts.glass && !parts.glass.empty()){
      const m = kitMesh(parts.glass, MAT.glass, 'glass');
      if (m) { pivot.add(m); meshes.push(m); }
    }
    if (parts.glow && !parts.glow.empty()){
      const m = kitMesh(parts.glow, MAT.glow, 'glow');
      if (m) { pivot.add(m); meshes.push(m); }
    }
    rec.group = group;
    rec.pivot = pivot;
    rec.meshes = meshes;
    return group;
  }

  /* =========================================================
     程序化音效：优先走现有 AUD（AU.tone / AU.noise），
     没有就自己开一个最小 AudioContext。全部短音，不加载文件。
     ========================================================= */
  let ac = null, noiseBuf = null, audioFailed = false;
  function useAU(){
    return (typeof AU !== 'undefined' && AU && AU.ok && AU.ctx);
  }
  function fallbackCtx(){
    if (useAU()) return null;
    if (audioFailed) return null;
    if (ac) {
      if (ac.state === 'suspended') { try { ac.resume(); } catch (e){} }
      return ac;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { audioFailed = true; return null; }
      ac = new AC();
      const len = Math.floor(ac.sampleRate * 0.4);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    } catch (e){ audioFailed = true; return null; }
    return ac;
  }
  function tone(f0, f1, dur, type, gain){
    if (useAU()){
      try { AU.tone(AU.now(), f0, f1, dur, type || 'sine', gain == null ? 0.06 : gain); } catch (e){}
      return;
    }
    const c = fallbackCtx();
    if (!c) return;
    try {
      const t = c.currentTime + 0.005;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(30, f0), t);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (gain == null ? 0.06 : gain) * 0.5), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e){}
  }
  function noise(dur, freq, gain, type){
    if (useAU()){
      try { AU.noise(AU.now(), dur, freq, gain == null ? 0.05 : gain, type || 'bandpass'); } catch (e){}
      return;
    }
    const c = fallbackCtx();
    if (!c || !noiseBuf) return;
    try {
      const t = c.currentTime + 0.005;
      const s = c.createBufferSource(); s.buffer = noiseBuf;
      const f = c.createBiquadFilter();
      f.type = type || 'bandpass'; f.frequency.value = Math.max(60, freq || 900); f.Q.value = 0.8;
      const g = c.createGain();
      g.gain.setValueAtTime(Math.max(0.0002, (gain == null ? 0.05 : gain) * 0.7), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(c.destination);
      s.start(t); s.stop(t + dur + 0.02);
    } catch (e){}
  }
  function volumeAt(rec){
    if (!playerKnown) return 1;
    const d = distPx(player.x, player.y, rec.px, rec.py);
    return clamp(1.15 - d / 620, 0.18, 1);
  }
  function cue(rec, name){
    const v = volumeAt(rec);
    if (name === 'buy'){
      tone(660, 880, 0.08, 'triangle', 0.05 * v);
      tone(990, 1320, 0.09, 'triangle', 0.035 * v);
      noise(0.10, 2400, 0.03 * v, 'highpass');
    } else if (name === 'can'){
      tone(180, 90, 0.12, 'square', 0.05 * v);
      noise(0.18, 1800, 0.05 * v, 'bandpass');
      tone(620, 500, 0.10, 'triangle', 0.03 * v);
    } else if (name === 'knock'){
      noise(0.22, 1000, 0.07 * v, 'bandpass');
      tone(120, 62, 0.22, 'sine', 0.08 * v);
      tone(300, 180, 0.08, 'square', 0.025 * v);
    } else if (name === 'water'){
      noise(0.45, 1600, 0.06 * v, 'bandpass');
      tone(320, 180, 0.35, 'sine', 0.02 * v);
    } else if (name === 'bell'){
      tone(1320, 1320, 0.22, 'sine', 0.055 * v);
      tone(1980, 1980, 0.18, 'sine', 0.03 * v);
      tone(2640, 2400, 0.12, 'sine', 0.018 * v);
    } else if (name === 'piano'){
      const seq = [523, 659, 784, 1046];
      for (let i = 0; i < seq.length; i++){
        setTimeout(() => tone(seq[i], seq[i] * 1.002, 0.24, 'triangle', 0.045 * v), i * 85);
      }
    } else if (name === 'atm'){
      tone(880, 880, 0.06, 'square', 0.035 * v);
      tone(1170, 1170, 0.06, 'square', 0.03 * v);
      noise(0.20, 2200, 0.035 * v, 'highpass');
      tone(420, 300, 0.12, 'triangle', 0.03 * v);
    } else if (name === 'locker'){
      tone(240, 320, 0.10, 'square', 0.03 * v);
      setTimeout(() => { noise(0.10, 900, 0.04 * v, 'bandpass'); tone(160, 110, 0.12, 'sine', 0.05 * v); }, 120);
    } else if (name === 'phone'){
      tone(880, 880, 0.16, 'sine', 0.03 * v);
      setTimeout(() => tone(880, 880, 0.16, 'sine', 0.03 * v), 220);
      setTimeout(() => tone(660, 660, 0.12, 'sine', 0.025 * v), 480);
    } else if (name === 'bike'){
      tone(1560, 1560, 0.16, 'sine', 0.04 * v);
      tone(2340, 2340, 0.12, 'sine', 0.022 * v);
      noise(0.05, 1600, 0.02 * v, 'highpass');
    } else if (name === 'mail'){
      noise(0.14, 2600, 0.035 * v, 'highpass');
      tone(260, 180, 0.10, 'triangle', 0.025 * v);
    } else if (name === 'bus'){
      tone(392, 392, 0.18, 'triangle', 0.03 * v);
      tone(523, 523, 0.20, 'triangle', 0.026 * v);
    } else if (name === 'manhole'){
      noise(0.32, 700, 0.06 * v, 'lowpass');
      tone(90, 200, 0.16, 'sawtooth', 0.03 * v);
      noise(0.4, 380, 0.03 * v, 'lowpass');
    } else if (name === 'plant'){
      noise(0.18, 600, 0.05 * v, 'lowpass');
      tone(150, 80, 0.14, 'sine', 0.05 * v);
    } else if (name === 'drawer'){
      noise(0.24, 900, 0.035 * v, 'bandpass');
      tone(220, 160, 0.10, 'triangle', 0.02 * v);
    } else if (name === 'power'){
      tone(520, 760, 0.10, 'square', 0.03 * v);
      tone(1040, 1040, 0.08, 'sine', 0.02 * v);
    } else if (name === 'door'){
      tone(784, 1046, 0.12, 'sine', 0.04 * v);
      noise(0.10, 1200, 0.02 * v, 'bandpass');
    } else if (name === 'watercup'){
      noise(0.30, 900, 0.04 * v, 'lowpass');
      tone(360, 420, 0.18, 'sine', 0.02 * v);
    } else {
      tone(520, 380, 0.10, 'triangle', 0.03 * v);
    }
  }

  /* =========================================================
     粒子：优先 FX3.burst；没有 FX3 时（preview / 单测）用自带 Points
     ========================================================= */
  const parts = {
    max: 420, list: [], points: null, pos: null, col: null, geo: null, dirty: false
  };
  const _pc = new THREE.Color();
  function ownParticles(){
    if (typeof THREE === 'undefined') return null;
    if (parts.points) return parts.points;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(parts.max * 3);
    const col = new Float32Array(parts.max * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setDrawRange(0, 0);
    const mat = new THREE.PointsMaterial({
      size: 0.11, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
      toneMapped: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    if (scene) scene.add(pts);
    parts.points = pts; parts.geo = geo; parts.pos = pos; parts.col = col;
    return pts;
  }
  function ownBurst(wx, wy, wz, color, count, power, kind){
    if (!ownParticles()) return;
    const c = _pc.set(color == null ? 0xffffff : color);
    const n = Math.min(60, Math.max(1, count | 0));
    const spd = (power || 120) / 38;
    for (let i = 0; i < n && parts.list.length < parts.max; i++){
      let vx, vy, vz;
      if (kind === 'jet'){
        vx = (Math.random() - 0.5) * 0.9;
        vy = 1.6 + Math.random() * 2.4;
        vz = (Math.random() - 0.5) * 0.9;
      } else if (kind === 'up'){
        const a = Math.random() * Math.PI * 2;
        vx = Math.cos(a) * spd * 0.5; vz = Math.sin(a) * spd * 0.5;
        vy = 1.6 + Math.random() * 2.6;
      } else {
        const a = Math.random() * Math.PI * 2;
        vx = Math.cos(a) * spd * (0.3 + Math.random() * 0.8);
        vz = Math.sin(a) * spd * (0.3 + Math.random() * 0.8);
        vy = 0.8 + Math.random() * 2.0;
      }
      parts.list.push({
        x: wx, y: wy + 0.16 + Math.random() * 0.2, z: wz,
        vx: vx, vy: vy, vz: vz,
        life: 0.35 + Math.random() * 0.45, max: 0.8,
        r: c.r, g: c.g, b: c.b
      });
    }
    parts.dirty = true;
  }
  function emit(rec, color, count, power, kind){
    const wx = w3x(rec.px), wz = w3z(rec.py);
    const wy = (rec.baseY || 0)+(rec.variant?.effect ? .88 : 0);
    /* 室内用自带粒子：FX3 的 y 是地面高度，会把室内粒子撒到楼外 */
    if (!rec.indoor && typeof FX3 !== 'undefined' && FX3 && FX3.burst){
      try { FX3.burst(wx, wz, color, count, power); return; } catch (e){}
    }
    ownBurst(wx, wy, wz, color, count, power, kind);
  }
  function ring(rec, color, r0, r1, dur){
    if (rec.indoor) return;
    if (typeof FX3 !== 'undefined' && FX3 && FX3.ring){
      try { FX3.ring(w3x(rec.px), w3z(rec.py), color, r0, r1, dur); return; } catch (e){}
    }
  }
  function floatText(rec, str, color, size){
    if (rec.indoor) return;                       // 室内用 toast，不把字飘到室外地面
    if (typeof FX3 !== 'undefined' && FX3 && FX3.text){
      try { FX3.text(w3x(rec.px), w3z(rec.py), str, color || '#ffe6ae', size || 1.1); } catch (e){}
    }
  }
  function updateOwnParticles(dt){
    if (!parts.points) return;
    const list = parts.list;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--){
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0){ list.splice(i, 1); continue; }
      p.vy -= 6.2 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05){ p.y = 0.05; p.vy *= -0.22; p.vx *= 0.6; p.vz *= 0.6; }
    }
    n = list.length;
    for (let i = 0; i < n; i++){
      const p = list[i];
      parts.pos[i * 3] = p.x; parts.pos[i * 3 + 1] = p.y; parts.pos[i * 3 + 2] = p.z;
      parts.col[i * 3] = p.r; parts.col[i * 3 + 1] = p.g; parts.col[i * 3 + 2] = p.b;
    }
    parts.geo.setDrawRange(0, n);
    parts.geo.attributes.position.needsUpdate = true;
    parts.geo.attributes.color.needsUpdate = true;
  }
  function clearParticles(){
    parts.list.length = 0;
    if (parts.geo) parts.geo.setDrawRange(0, 0);
  }

  /* 小飞物：汽水罐 / 纸片 / 纸箱 / 钞票 / 音符牌 */
  const debris = [];
  const debrisGeo = {};
  const debrisMat = {};
  function dgeo(kind){
    if (debrisGeo[kind]) return debrisGeo[kind];
    baseGeo();
    if (kind === 'disc') debrisGeo[kind]=new THREE.CylinderGeometry(.174,.174,.018,14);
    else if(kind==='lid')debrisGeo[kind]=new THREE.CylinderGeometry(.26,.26,.052,14);
    else if(kind==='petal')debrisGeo[kind]=new THREE.SphereGeometry(.051,5,4);
    else if (kind === 'can') debrisGeo[kind] = new THREE.CylinderGeometry(0.045, 0.045, 0.13, 8);
    else if (kind === 'paper') debrisGeo[kind] = new THREE.PlaneGeometry(0.18, 0.24);
    else if (kind === 'box') debrisGeo[kind] = new THREE.BoxGeometry(0.22, 0.16, 0.18);
    else if (kind === 'cash') debrisGeo[kind] = new THREE.PlaneGeometry(0.20, 0.09);
    else if (kind === 'food') debrisGeo[kind] = new THREE.BoxGeometry(0.16, 0.10, 0.06);
    else if (kind === 'pebble') debrisGeo[kind] = new THREE.DodecahedronGeometry(0.07, 0);
    else debrisGeo[kind] = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    return debrisGeo[kind];
  }
  function dmat(color){
    const k = String(color);
    if (debrisMat[k]) return debrisMat[k];
    const m = new THREE.MeshLambertMaterial({ color: color, transparent: true, opacity: 0.98 });
    debrisMat[k] = m;
    return m;
  }
  function spawnDebris(rec, kind, color, n, opts){
    if (!scene) return;
    opts = opts || {};
    const wx=w3x(rec.px),wz=w3z(rec.py),base=rec.baseY||0,wy=base+(opts.height??.5);
    for (let i = 0; i < n && debris.length < 26; i++){
      const mesh = new THREE.Mesh(dgeo(kind), dmat(color));
      mesh.position.set(wx + (Math.random() - 0.5) * 0.3, wy, wz + (Math.random() - 0.5) * 0.3);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      mesh.scale.setScalar(0.9 + Math.random() * 0.5);
      mesh.renderOrder = 2;
      scene.add(mesh);
      const spread=opts.spread||1.2;
      debris.push({
        mesh: mesh, ground:base+.03, t: 0, life: opts.life || 1.5,
        vx: (opts.vx || 0) + (Math.random() - 0.5) * spread,
        vy: 1.8 + Math.random() * 2.2,
        vz: (opts.vz || 0) + (Math.random() - 0.5) * spread,
        spin: (Math.random() - 0.5) * 9
      });
    }
  }
  function updateDebris(dt){
    for (let i = debris.length - 1; i >= 0; i--){
      const d = debris[i];
      d.t += dt;
      d.vy -= 7.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.spin * dt;
      d.mesh.rotation.z += d.spin * 0.7 * dt;
      if (d.mesh.position.y < d.ground){
        d.mesh.position.y = d.ground;
        d.vy = Math.abs(d.vy) * 0.28;
        d.vx *= 0.72; d.vz *= 0.72;
      }
      if (d.t > d.life || !scene){
        scene.remove(d.mesh);
        debris.splice(i, 1);
      }
    }
  }
  function clearDebris(){
    for (const d of debris){ if (scene) scene.remove(d.mesh); }
    debris.length = 0;
  }

  /* 漂浮的简单高光片（路灯/霓虹靠它，不用点光） */
  function beacon(kit, color, x, y, z, r){
    kit.sphere(r, x, y, z, color);
    kit.sphere(r * 1.8, x, y, z, color);
  }

  /* =========================================================
     室外 15 种：造型 / 发光 / 可动件
     ---------------------------------------------------------
     统一约定：原点在占地中心、y=0 是地面、正面朝 +Z。
     ========================================================= */
  const C = {
    ink: 0x141b21, body: 0x24313a, body2: 0x2f3d46, metal: 0x8a99a4,
    warm: 0xffce8a, amber: 0xffb45e, cream: 0xf4efe4, cyan: 0x6fd6ff,
    acid: 0xd9ff57, green: 0x9cffb0, red: 0xff6b4a, deep: 0xa83b2c,
    wood: 0x4a3325, wood2: 0x6b4a33, paper: 0xe8dfc8, glass: 0x9fd6e8
  };

  function newParts(){ return { solid: new Kit(), glow: new Kit(), glass: new Kit() }; }

  function buildVending(rec, P){
    const v = rec.variant.tint, glass = P.glass, s = P.solid, g = P.glow;
    s.box(0.96, 1.86, 0.68, 0, 0.95, 0, C.body);
    s.box(0.99, 0.10, 0.71, 0, 1.90, 0, C.ink);
    s.box(0.86, 0.06, 0.04, 0, 0.04, 0.34, C.ink);
    glass.box(0.68, 0.98, 0.04, -0.08, 1.20, 0.355, C.glass);
    s.box(0.70, 0.05, 0.06, -0.08, 0.68, 0.36, C.metal);
    for (let r = 0; r < 3; r++){
      for (let c = 0; c < 3; c++){
        s.cyl(0.045, 0.13, -0.28 + c * 0.20, 0.92 + r * 0.24, 0.30, r === 1 ? C.cream : v);
      }
    }
    g.box(0.74, 0.20, 0.035, -0.08, 1.70, 0.365, v);
    g.box(0.12, 0.10, 0.02, 0.36, 1.22, 0.36, C.green);
    s.box(0.12, 0.30, 0.05, 0.36, 0.98, 0.35, C.ink);
    s.box(0.30, 0.15, 0.06, 0.30, 0.45, 0.35, C.ink);
    s.box(0.06, 0.55, 0.06, 0.30, 0.30, 0.34, C.metal);
    g.box(0.24, 0.04, 0.02, 0.30, 0.55, 0.39, v);
    // 取物口
    s.box(0.34, 0.18, 0.06, -0.16, 0.30, 0.35, 0x0b1014);
    addPool(P.group, v, 2.1, 0.02);
    return { pool: v };
  }

  function buildFoodStall(rec, P){
    const v = rec.variant.tint, s = P.solid, g = P.glow;
    // 车体
    s.box(1.72, 0.92, 0.82, 0, 0.52, 0, C.body);
    s.box(1.80, 0.08, 0.90, 0, 1.02, 0, C.wood2);
    s.box(1.30, 0.10, 0.55, 0, 1.08, 0, 0x2a2018);
    // 炉子与锅
    s.box(0.62, 0.16, 0.40, -0.26, 1.18, 0.02, C.ink);
    g.box(0.48, 0.06, 0.30, -0.26, 1.29, 0.02, rec.variant.key === 'coffee' ? 0xff9a4a : 0xff6b2a);
    s.cyl(0.17, 0.18, 0.30, 1.22, 0.05, 0x3a3f42);
    s.cyl(0.14, 0.04, 0.30, 1.32, 0.05, 0x1a1e20);
    // 烤串 / 煎饼 / 咖啡 / 海鲜 的区分
    if (rec.variant.key === 'skewer'){
      for (let i = 0; i < 6; i++) s.cyl(0.018, 0.42, -0.42 + i * 0.09, 1.34, -0.02, 0x8a5a32, 6, 0, Math.PI / 2, 0);
      for (let i = 0; i < 6; i++) s.box(0.05, 0.06, 0.06, -0.42 + i * 0.09, 1.36, 0.06, 0xc86a3a);
    } else if (rec.variant.key === 'pancake'){
      s.cyl(0.22, 0.03, -0.26, 1.34, 0.02, 0xd9a85a, 12);
      s.cyl(0.10, 0.04, -0.26, 1.37, 0.02, 0xffce6a, 10);
    } else if (rec.variant.key === 'coffee'){
      s.box(0.34, 0.26, 0.26, -0.26, 1.40, 0.02, C.metal);
      s.box(0.26, 0.10, 0.20, -0.26, 1.30, 0.10, 0x1b1d20);
      for (let i = 0; i < 3; i++) s.cyl(0.05, 0.12, 0.30 + i * 0.11, 1.18, 0.15, C.cream);
    } else {
      s.box(0.50, 0.10, 0.34, -0.26, 1.35, 0.02, 0x39454a);
      for (let i = 0; i < 4; i++) s.box(0.07, 0.05, 0.18, -0.42 + i * 0.10, 1.40, 0.02, 0xe8c8a8);
    }
    // 雨棚
    for (let i = 0; i < 5; i++){
      s.box(0.37, 0.06, 1.05, -0.74 + i * 0.37, 2.02, -0.04, i % 2 ? C.cream : v, 0, 0, 0.10);
    }
    s.box(1.86, 0.05, 0.06, 0, 1.96, 0.47, C.ink);
    s.cyl(0.035, 1.02, -0.84, 1.50, -0.34, C.metal);
    s.cyl(0.035, 1.02, 0.84, 1.50, -0.34, C.metal);
    // 招牌
    g.box(0.88, 0.18, 0.035, 0, 1.80, 0.44, v);
    s.box(0.94, 0.24, 0.05, 0, 1.80, 0.41, C.ink);
    // 轮子
    for (const dx of [-0.62, 0.62]){
      s.cyl(0.20, 0.08, dx, 0.22, 0.38, 0x15191c, 8, 0, 0, Math.PI / 2);
    }
    addPool(P.group, v, 2.8, 0.02);
    return { pool: v };
  }

  function buildTrash(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.29, 0.82, 0, 0.47, 0, 0x2c3b3e, 10);
    s.cyl(0.31, 0.06, 0, 0.90, 0, 0x1a2326, 10);
    s.cyl(0.26, 0.05, 0, 0.94, 0, 0x3d4a44, 10);
    s.box(0.10, 0.10, 0.02, 0, 0.98, 0.24, C.ink);
    g.box(0.34, 0.10, 0.02, 0, 0.58, 0.285, C.green);
    s.cyl(0.16, 0.20, 0.24, 1.02, 0.06, 0x1f2a26, 8, 0, 0.2, 0.5);
    s.box(0.06, 0.86, 0.06, 0.26, 0.44, 0.20, 0x39454a);
    s.cyl(0.24, 0.02, 0, 0.03, 0, 0x151a1c, 12);
    rec.parts.lid = null;
    addPool(P.group, C.green, 1.5, 0.02);
    return { pool: C.green };
  }

  function buildMailbox(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.54, 0.70, 0.44, 0, 0.66, 0, 0x2c4a63);
    s.sphere(0.27, 0, 1.01, 0, 0x2c4a63);
    s.box(0.44, 0.04, 0.02, 0, 0.88, 0.225, 0x0d1418);
    s.box(0.62, 0.05, 0.50, 0, 0.31, 0, 0x1a252c);
    s.box(0.06, 0.26, 0.06, -0.20, 0.15, 0, C.metal);
    s.box(0.06, 0.26, 0.06, 0.20, 0.15, 0, C.metal);
    g.box(0.20, 0.12, 0.02, 0, 0.72, 0.23, C.warm);
    g.box(0.44, 0.03, 0.02, 0, 1.06, 0.22, C.amber);
    s.box(0.30, 0.16, 0.03, 0, 0.52, 0.23, 0x10202a);
    addPool(P.group, C.amber, 1.5, 0.02);
    return { pool: C.amber };
  }

  function buildParcel(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(1.58, 1.96, 0.62, 0, 1.02, 0, 0x22313a);
    s.box(1.64, 0.10, 0.68, 0, 2.04, 0, C.ink);
    const doorCols = [0x2f444f, 0x344a55, 0x2a3d47, 0x38505a];
    for (let r = 0; r < 4; r++){
      for (let c = 0; c < 4; c++){
        const w = 0.31, h = 0.33;
        s.box(w, h, 0.04, -0.54 + c * 0.36, 0.42 + r * 0.40, 0.33, doorCols[(r + c) % 4]);
        s.box(0.20, 0.025, 0.02, -0.54 + c * 0.36, 0.29 + r * 0.40, 0.36, C.metal);
      }
    }
    glass.box(0.40, 0.24, 0.03, 0.36, 1.62, 0.34, C.glass);
    g.box(0.34, 0.16, 0.02, 0.36, 1.62, 0.37, C.cyan);
    /* 可弹开的小柜门（命中帧开，动画结束自己合上） */
    const door = new THREE.Group();
    door.position.set(0.23, 1.34, 0.355);
    const dk = new Kit();
    dk.box(0.26, 0.20, 0.03, 0.13, 0, 0, 0x2f444f);
    dk.box(0.06, 0.025, 0.02, 0.22, 0, 0.03, C.metal);
    const dm = kitMesh(dk, MAT.solid, 'parcelDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    for (let i = 0; i < 5; i++) s.box(0.06, 0.02, 0.02, -0.58 + i * 0.07, 1.84, 0.35, C.metal);
    addPool(P.group, C.cyan, 2.4, 0.02);
    return { pool: C.cyan };
  }

  function buildBike(rec, P){
    const s=P.solid,g=P.glow,v=rec.variant.tint;
    s.add(A3.bicycle(v,s,.12,0),.12,0,0,1,1,1,0,0,0,0xffffff);
    // 车筐和座杆之间留出前轮的转向空间。
    s.box(.304,.019,.25,.12,.708,.525,0x475451);
    for(const k of [-1,1]){
      s.box(.306,.015,.017,.12,.905,.525+k*.123,0x475451);
      s.box(.017,.015,.259,.12+k*.146,.905,.525,0x475451);
      for(let j=-2;j<=2;j++){
        s.box(.009,.204,.008,.12+j*.072,.805,.525+k*.123,0x536160);
        s.box(.008,.204,.009,.12+k*.146,.805,.525+j*.054,0x536160);
      }
    }
    s.box(.056,.056,.124,.12,.745,.373,0x475451);
    g.box(.083,.045,.024,.12,.883,.667,C.warm);
    // 停车桩
    s.box(0.22, 0.72, 0.22, 0.62, 0.38, 0.04, 0x2a343a);
    g.box(0.14, 0.12, 0.02, 0.62, 0.58, 0.16, C.acid);
    s.box(0.06, 0.36, 0.04, 0.44, 0.42, 0.04, C.metal);
    addPool(P.group, v, 2.2, 0.02);
    return { pool: v };
  }

  function buildHydrant(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.13, 0.52, 0, 0.34, 0, C.deep, 10);
    s.cyl(0.19, 0.08, 0, 0.08, 0, 0x7a2a20, 10);
    s.sphere(0.15, 0, 0.64, 0, C.deep);
    s.cyl(0.07, 0.09, 0, 0.72, 0, 0x6a241c, 8);
    s.cyl(0.06, 0.28, 0, 0.44, 0, C.deep, 8, 0, 0, Math.PI / 2);
    s.cyl(0.09, 0.04, -0.17, 0.44, 0, 0x8a3a2c, 8, 0, 0, Math.PI / 2);
    s.cyl(0.09, 0.04, 0.17, 0.44, 0, 0x8a3a2c, 8, 0, 0, Math.PI / 2);
    g.box(0.10, 0.05, 0.02, 0, 0.52, 0.14, C.warm);
    // 水柱（默认隐藏）
    const jet = new THREE.Group();
    jet.position.set(0.0, 0.55, 0.18);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, 1.1, 8, 1, true), new THREE.MeshBasicMaterial({
      color: 0xbfe8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    }));
    mesh.position.y = 0.55;
    mesh.rotation.x = 0.32;
    jet.add(mesh);
    jet.visible = false;
    P.group.add(jet);
    rec.parts.jet = jet;
    // 积水
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({
      color: 0x2a5a72, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false
    }));
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.y = 0.035;
    puddle.visible = false;
    P.group.add(puddle);
    rec.parts.puddle = puddle;
    addPool(P.group, C.cyan, 1.8, 0.02);
    return { pool: C.cyan };
  }

  function buildCone(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.34, 0.05, 0.34, 0, 0.03, 0, 0x2a2018);
    s.cone(0.17, 0.62, 0, 0.36, 0, 0xd9742a);
    s.cyl(0.115, 0.09, 0, 0.42, 0, C.cream, 10);
    g.box(0.05, 0.05, 0.02, 0, 0.20, 0.15, C.amber);
    addPool(P.group, C.amber, 1.2, 0.02);
    return { pool: C.amber };
  }

  function buildPhone(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.94, 0.12, 0.94, 0, 0.06, 0, 0x20282d);
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.42, 0.42]){
      s.box(0.08, 2.18, 0.08, dx, 1.18, dz, 0x2c3a42);
    }
    s.box(1.00, 0.12, 1.00, 0, 2.28, 0, 0x20282d);
    s.box(0.98, 0.20, 0.06, 0, 2.40, 0.46, 0x2c3a42);
    g.box(0.80, 0.12, 0.02, 0, 2.40, 0.50, C.warm);
    glass.box(0.76, 1.90, 0.03, 0, 1.20, 0.44, 0xcfe8f0);
    glass.box(0.76, 1.90, 0.03, 0, 1.20, -0.44, 0xcfe8f0);
    glass.box(0.03, 1.90, 0.80, 0.44, 1.20, 0, 0xcfe8f0);
    // 话机
    s.box(0.28, 0.46, 0.20, -0.18, 1.28, -0.28, 0x1a2226);
    s.box(0.16, 0.30, 0.06, -0.18, 1.30, -0.16, C.ink);
    s.box(0.22, 0.06, 0.06, -0.18, 1.50, -0.28, 0x9aa4a8);
    g.box(0.12, 0.06, 0.02, 0.12, 1.62, -0.30, C.cyan);
    s.box(0.30, 0.06, 0.30, 0.10, 0.96, -0.20, 0x2a343a);
    s.box(0.04, 0.86, 0.04, 0.10, 0.53, -0.20, C.metal);
    addPool(P.group, C.warm, 2.2, 0.02);
    return { pool: C.warm };
  }

  function buildATM(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.86, 1.78, 0.68, 0, 0.92, 0, 0x22323c);
    s.box(0.92, 0.10, 0.74, 0, 1.84, 0, C.ink);
    s.box(0.90, 0.30, 0.04, 0, 1.62, 0.35, 0x2f4652);
    g.box(0.50, 0.18, 0.02, 0, 1.62, 0.38, C.cyan);
    glass.box(0.56, 0.26, 0.02, 0, 1.62, 0.375, C.glass);
    s.box(0.46, 0.28, 0.05, 0, 1.22, 0.35, 0x182228);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++){
      s.box(0.07, 0.05, 0.02, -0.12 + c * 0.12, 1.14 + r * 0.09, 0.38, 0x5a6a70);
    }
    s.box(0.34, 0.05, 0.03, -0.12, 1.10, 0.39, C.green);
    s.box(0.44, 0.05, 0.10, 0, 0.72, 0.38, 0x10181c);
    g.box(0.36, 0.03, 0.02, 0, 0.72, 0.40, C.green);
    s.box(0.10, 0.10, 0.04, 0.30, 0.42, 0.36, C.metal);
    g.box(0.06, 0.40, 0.02, 0.42, 1.30, 0.34, C.amber);
    addPool(P.group, C.cyan, 2.2, 0.02);
    return { pool: C.cyan };
  }

  function buildPiano(rec, P){
    const s = P.solid, g = P.glow;
    s.box(1.36, 0.78, 0.58, 0, 0.80, -0.10, C.wood);
    s.box(1.44, 0.08, 0.64, 0, 1.22, -0.10, C.wood2);
    s.box(1.30, 0.16, 0.30, 0, 1.06, 0.26, 0x1a1210);
    for (let i = 0; i < 12; i++){
      s.box(0.085, 0.03, 0.22, -0.50 + i * 0.091, 1.05, 0.26, C.cream);
    }
    for (let i = 0; i < 8; i++){
      if (i % 7 === 2 || i % 7 === 6) continue;
      s.box(0.045, 0.05, 0.14, -0.45 + i * 0.11, 1.09, 0.24, 0x0e0c0b);
    }
    s.box(1.40, 0.06, 0.20, 0, 1.34, -0.30, C.wood2);
    s.box(0.06, 0.42, 0.06, -0.58, 0.30, 0.30, C.wood);
    s.box(0.06, 0.42, 0.06, 0.58, 0.30, 0.30, C.wood);
    s.box(0.06, 0.70, 0.50, -0.58, 0.48, -0.28, C.wood);
    s.box(0.06, 0.70, 0.50, 0.58, 0.48, -0.28, C.wood);
    g.box(1.12, 0.06, 0.02, 0, 1.30, 0.22, C.warm);
    g.box(0.50, 0.10, 0.02, 0, 1.44, -0.18, C.amber);
    s.box(0.08, 0.20, 0.08, 0.46, 1.36, -0.10, 0xb08a4a);
    g.sphere(0.05, 0.46, 1.50, -0.10, 0xffe6ae);
    addPool(P.group, C.warm, 2.6, 0.02);
    return { pool: C.warm };
  }

  function buildNewsstand(rec, P){
    const s = P.solid, g = P.glow;
    s.box(1.90, 1.90, 0.86, 0, 0.98, 0, 0x2b302f);
    s.box(1.96, 0.10, 0.92, 0, 1.98, 0, 0x1a1f1f);
    for (let i = 0; i < 4; i++) s.box(0.42, 0.06, 0.30, -0.66 + i * 0.44, 1.84, 0.50, i % 2 ? C.cream : 0xd9742a, 0, 0, 0.08);
    for (let r = 0; r < 3; r++){
      for (let c = 0; c < 4; c++){
        s.box(0.34, 0.34, 0.04, -0.66 + c * 0.44, 0.60 + r * 0.38, 0.45, 0x3c4744);
        s.plane(0.26, 0.28, -0.66 + c * 0.44, 0.60 + r * 0.38, 0.475, (r + c) % 3 === 0 ? 0xe8dfc8 : 0xc8b48a);
      }
    }
    g.box(1.30, 0.16, 0.03, 0, 1.52, 0.46, C.amber);
    g.box(0.10, 0.42, 0.02, -0.90, 1.20, 0.45, C.warm);
    s.box(1.96, 0.06, 0.10, 0, 2.06, 0.48, 0x1a1f1f);
    for (let i = 0; i < 6; i++) g.sphere(0.035, -0.78 + i * 0.31, 2.02, 0.51, 0xffce8a);
    addPool(P.group, C.amber, 3.0, 0.02);
    return { pool: C.amber };
  }

  function buildBusStop(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.06, 2.55, 0, 1.30, 0, 0x3a464e, 8);
    s.box(0.86, 0.62, 0.07, 0, 2.42, 0.04, 0x1e2a33);
    g.box(0.78, 0.50, 0.02, 0, 2.42, 0.09, 0x9cc2ff);
    s.box(0.62, 0.04, 0.02, 0, 2.60, 0.11, 0x0d1418);
    s.box(0.48, 0.03, 0.02, 0, 2.50, 0.11, 0x0d1418);
    s.box(0.36, 0.03, 0.02, 0, 2.40, 0.11, 0x0d1418);
    s.box(0.22, 0.30, 0.04, 0, 2.20, 0.09, 0x101a20);
    g.box(0.16, 0.20, 0.02, 0, 2.20, 0.12, 0x6fd6ff);
    s.box(0.10, 0.10, 0.10, 0, 2.68, 0, 0xd9742a);
    g.box(0.05, 0.05, 0.02, 0, 2.72, 0.06, C.warm);
    // 长椅
    s.box(0.92, 0.06, 0.34, 0, 0.44, -0.30, C.wood2);
    s.box(0.92, 0.26, 0.05, 0, 0.60, -0.46, C.wood2);
    s.box(0.06, 0.42, 0.30, -0.38, 0.22, -0.30, C.metal);
    s.box(0.06, 0.42, 0.30, 0.38, 0.22, -0.30, C.metal);
    addPool(P.group, 0x9cc2ff, 2.4, 0.02);
    return { pool: 0x9cc2ff };
  }

  function buildManhole(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.52, 0.06, 0, 0.03, 0, 0x262c2e, 16);
    const cover = new THREE.Group();
    const ck = new Kit();
    ck.cyl(0.42, 0.05, 0, 0, 0, 0x3a4245, 16);
    for (let i = 0; i < 5; i++) ck.box(0.36, 0.015, 0.03, 0, 0.03, -0.18 + i * 0.09, 0x1c2224);
    const cm = kitMesh(ck, MAT.solid, 'cover');
    if (cm) cover.add(cm);
    cover.position.set(0, 0.07, 0);
    P.group.add(cover);
    rec.parts.cover = cover;
    const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.52, 20), new THREE.MeshBasicMaterial({
      color: 0x7dffb0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    }));
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.08;
    P.group.add(glowRing);
    rec.parts.ring = glowRing;
    g.box(0.06, 0.03, 0.02, 0, 0.08, 0.50, C.green);
    addPool(P.group, C.green, 1.6, 0.02);
    return { pool: C.green };
  }

  function buildBarrier(rec, P){
    const s = P.solid, g = P.glow;
    const v = 0xd9742a;
    for (const dx of [-0.62, 0.62]){
      s.box(0.08, 0.90, 0.08, dx, 0.45, 0, 0x3a4448);
      s.box(0.36, 0.06, 0.10, dx, 0.04, 0, 0x222a2e);
    }
    for (let i = 0; i < 4; i++) s.box(0.34, 0.20, 0.07, -0.51 + i * 0.34, 0.76, 0, i % 2 ? C.cream : v);
    s.box(1.40, 0.05, 0.09, 0, 0.60, 0, 0x3a4448);
    g.box(0.10, 0.10, 0.02, 0.62, 0.94, 0.06, C.amber);
    g.box(0.04, 0.04, 0.02, -0.62, 0.94, 0.06, C.red);
    addPool(P.group, v, 1.8, 0.02);
    return { pool: v };
  }

  /* ---------- 室内 ---------- */
  const shopMischief={
    vendingIndoor:{label:'撞下汽水罐',effect:'milk'},
    newsRack:{label:'扯飞报纸',effect:'paper'},
    powerBank:{label:'乱拔充电线',effect:'noise'},
    deskBell:{label:'跳踩前台铃',effect:'ding'},
    drawerUnit:{label:'扒乱抽屉',effect:'paper'},
    waterDispenser:{label:'拧开水龙头',effect:'wash'}
  };
  const shopVariants={
    bao:{name:'竹笼蒸点台',label:'偷叼包子',hint:'',tint:0xffbd68,effect:'rice'},
    tea:{name:'功夫茶席',label:'扫落茶杯',hint:'',tint:0x98d4b8,effect:'wash'},
    ice:{name:'刨冰吧台',label:'打翻红豆冰',hint:'',tint:0x84e1fa,effect:'milk'},
    rose:{name:'玫瑰花盆',label:'撞翻玫瑰',hint:'花瓣和泥土会撒出来',tint:0xf55674},
    daisy:{name:'雏菊花盆',label:'撞翻雏菊',hint:'花瓣和泥土会撒出来',tint:0xffdf80}
  };

  function buildShopCounter(rec,P){
    const s=P.solid,v=rec.variant.tint,wood=0x935635,porcelain=0xfff2d6;
    s.box(1.72,.88,.68,0,.44,0,wood);
    for(let i=-4;i<=4;i++)s.box(.16,.68,.04,i*.18,.46,.35,v);
    s.box(1.85,.08,.8,0,.92,0,0x402e28);
    if(rec.variant.key==='bao'){
      for(const x of [-.51,0,.51]){
        const n=x===0?1:2;
        for(let i=0;i<n;i++){
          s.cyl(.227,.14,x,1.03+i*.14,0,0xe6ae64,16);
          s.cyl(.236,.022,x,1.09+i*.14,0,wood,16);
        }
        for(const [dx,dz] of [[-.09,.06],[.09,.06],[0,-.095]]){
          s.sphere(.082,x+dx,.99+n*.14,dz,porcelain);
          s.cone(.043,.05,x+dx,1.075+n*.14,dz,porcelain);
        }
      }
    }else if(rec.variant.key==='tea'){
      s.box(1.34,.055,.56,0,.99,0,0xb87742);
      s.sphere(.16,-.33,1.15,0,0x9b4933);
      s.cyl(.115,.04,-.33,1.29,0,wood,12);
      s.sphere(.036,-.33,1.33,0,wood);
      s.cyl(.047,.23,-.13,1.19,0,0x9b4933,8,0,0,-1);
      s.ring(.102,-.51,1.16,0,wood,0,Math.PI/2);
      for(const x of [.12,.33,.54])for(const z of [-.12,.12]){
        s.cyl(.072,.078,x,1.055,z,porcelain,12);
        s.cyl(.061,.006,x,1.095,z,0xb06328,12);
      }
    }else{
      for(const x of [-.52,0,.52]){
        s.cyl(.19,.13,x,1.03,0,v,14);
        s.sphere(.17,x,1.11,0,0xe8faff);
        for(let i=0;i<7;i++)s.sphere(.031,x+.09*Math.cos(i),1.26,.09*Math.sin(i),0x902c43);
        s.cyl(.014,.29,x+.13,1.32,0,0xed8298,6,0,0,-.36);
      }
      P.glass.box(1.78,.47,.025,0,1.2,.34,0xbdedfa);
    }
    P.glow.box(1.62,.032,.02,0,.84,.38,v);
    addPool(P.group,v,1.7,.02);
  }

  function buildCoffeeCounter(rec, P){
    if(rec.variant.effect)return buildShopCounter(rec,P);
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(1.28, 0.92, 0.62, 0, 0.48, 0, C.wood2);
    s.box(1.22, 0.62, 0.04, 0, 0.46, 0.33, 0x3a281c);
    s.box(1.44, 0.06, 0.76, 0, 0.99, 0.02, 0x2a2018);
    /* 两把高脚凳：让它在 390 竖屏里也读成“咖啡吧台”，不是售货机 */
    for (const dx of [-0.38, 0.38]){
      s.cyl(0.15, 0.05, dx, 0.34, 0.62, 0x2a2018, 10);
      s.cyl(0.045, 0.30, dx, 0.17, 0.62, 0x5a4a3a, 8);
      s.cyl(0.13, 0.04, dx, 0.05, 0.62, 0x1a1512, 10);
    }
    s.box(0.52, 0.42, 0.40, -0.28, 1.20, -0.02, C.metal);
    s.box(0.42, 0.10, 0.32, -0.28, 1.42, -0.02, 0x2c363c);
    g.box(0.30, 0.06, 0.02, -0.28, 1.36, 0.18, C.warm);
    s.cyl(0.04, 0.16, -0.10, 1.14, 0.18, C.metal);
    s.box(0.12, 0.06, 0.10, -0.10, 1.05, 0.18, 0x1a1e20);
    for (let i = 0; i < 3; i++) s.cyl(0.05, 0.13, 0.18 + i * 0.12, 1.06, 0.10, C.cream);
    s.box(0.30, 0.06, 0.30, 0.34, 1.00, -0.10, 0x2a3a40);
    g.box(1.10, 0.05, 0.03, 0, 1.02, 0.34, C.warm);
    glass.box(0.50, 0.30, 0.03, -0.28, 1.20, 0.19, 0xcfe8f0);
    /* 后吧台 + 菜单灯箱 + 甜点柜：390 宽下也能一眼认出是咖啡柜台 */
    s.box(0.05, 0.72, 0.05, -0.54, 1.33, -0.20, C.wood);
    s.box(0.05, 0.72, 0.05, 0.54, 1.33, -0.20, C.wood);
    s.box(1.16, 0.05, 0.26, 0, 1.69, -0.20, C.wood2);
    g.box(0.96, 0.24, 0.02, 0, 1.82, -0.07, C.warm);
    s.box(1.00, 0.30, 0.04, 0, 1.82, -0.09, 0x241a12);
    for (let i = 0; i < 3; i++) s.cyl(0.045, 0.10, -0.30 + i * 0.12, 1.77, -0.18, C.cream);
    s.box(0.40, 0.12, 0.34, 0.32, 1.03, 0.12, 0x2a3032);
    glass.box(0.42, 0.28, 0.36, 0.32, 1.22, 0.12, 0xcfe8f0);
    s.box(0.10, 0.06, 0.10, 0.25, 1.12, 0.14, C.amber);
    s.box(0.10, 0.05, 0.10, 0.39, 1.11, 0.14, 0xd8b48a);
    addPool(P.group, C.warm, 2.2, 0.02);
    return { pool: C.warm };
  }
  function buildNewsRack(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.78, 1.10, 0.30, 0, 0.62, 0, 0x3a4042);
    for (let r = 0; r < 3; r++){
      s.box(0.72, 0.04, 0.28, 0, 0.38 + r * 0.30, 0.02, 0x2a3032);
      for (let c = 0; c < 2; c++) s.plane(0.28, 0.24, -0.18 + c * 0.36, 0.54 + r * 0.30, 0.16, c ? 0xd8c8a8 : 0xe8dfc8, 0, -0.22);
    }
    g.box(0.60, 0.10, 0.02, 0, 1.10, 0.16, C.amber);
    s.box(0.82, 0.05, 0.34, 0, 1.18, 0, 0x22282a);
    addPool(P.group, C.amber, 1.6, 0.02);
    return { pool: C.amber };
  }
  function buildPowerBank(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.66, 1.46, 0.34, 0, 0.76, 0, 0x25313a);
    s.box(0.70, 0.08, 0.38, 0, 1.52, 0, C.ink);
    for (let r = 0; r < 4; r++){
      s.box(0.46, 0.08, 0.05, 0, 0.42 + r * 0.22, 0.18, 0x11181c);
      g.box(0.10, 0.03, 0.02, -0.14, 0.42 + r * 0.22, 0.21, C.green);
    }
    g.box(0.40, 0.16, 0.02, 0, 1.22, 0.18, C.cyan);
    s.box(0.46, 0.20, 0.06, 0, 1.22, 0.15, 0x101a20);
    const door = new THREE.Group();
    door.position.set(-0.28, 0.30, 0.195);
    const dk = new Kit();
    dk.box(0.56, 0.34, 0.025, 0.28, 0, 0, 0x1a252c);
    dk.box(0.10, 0.03, 0.02, 0.48, 0, 0.02, C.green);
    const dm = kitMesh(dk, MAT.solid, 'bankDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    addPool(P.group, C.cyan, 1.6, 0.02);
    return { pool: C.cyan };
  }
  function buildDoorButton(rec, P){
    const s = P.solid, g = P.glow;
    if(rec.mounted){
      // 嵌在靠门把手一侧的门框内，盖板不伸到开口中间。
      s.box(.098,.194,.036,0,1.12,0,C.ink);
      s.box(.078,.095,.016,0,1.108,.019,0x24323b);
      g.cyl(.027,.009,0,1.108,.03,C.green,12,0,Math.PI/2,0);
      g.box(.043,.008,.005,0,1.185,.021,C.warm);
      return;
    }
    s.box(0.24, 0.34, 0.07, 0, 1.25, 0, 0x2e3a42);
    s.box(0.16, 0.16, 0.03, 0, 1.25, 0.045, 0x151d22);
    g.cyl(0.055, 0.035, 0, 1.25, 0.075, C.green, 12, 0, Math.PI / 2, 0);
    g.box(0.10, 0.03, 0.02, 0, 1.37, 0.05, C.warm);
    /* 不是每个门边都有可贴的墙：加一根细立柱，按钮不会悬空 */
    s.box(0.07, 1.12, 0.07, 0, 0.56, -0.01, 0x1a2226);
    s.cyl(0.14, 0.05, 0, 0.025, -0.01, 0x2a3034, 10);
  }
  function buildFireCabinet(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.78, 1.02, 0.32, 0, 0.54, 0, 0xa83b2c);
    s.box(0.82, 0.06, 0.36, 0, 1.07, 0, 0x7a2a20);
    s.cyl(0.10, 0.52, -0.16, 0.55, 0.02, 0xd94a3a, 10);
    s.cyl(0.05, 0.12, -0.16, 0.86, 0.02, 0x2a3032, 8);
    s.box(0.22, 0.06, 0.16, -0.16, 0.30, 0.02, 0x2a3032);
    g.box(0.20, 0.08, 0.02, 0, 1.02, 0.19, C.cream);
    s.box(0.04, 0.18, 0.04, 0.30, 0.62, 0.18, C.metal);
    g.box(0.46, 0.04, 0.02, 0, 0.16, 0.19, C.red);
    /* 玻璃门：左侧合页，命中后弹开 */
    const door = new THREE.Group();
    door.position.set(-0.39, 0.56, 0.17);
    const dk = new Kit();
    dk.box(0.72, 0.84, 0.03, 0.36, 0.02, 0, 0xcfe8f0);
    dk.box(0.04, 0.84, 0.04, 0.02, 0.02, 0, C.cream);
    dk.box(0.04, 0.84, 0.04, 0.70, 0.02, 0, C.cream);
    dk.box(0.72, 0.04, 0.04, 0.36, 0.42, 0, C.cream);
    dk.box(0.72, 0.04, 0.04, 0.36, -0.38, 0, C.cream);
    dk.box(0.06, 0.16, 0.04, 0.60, 0.04, 0.04, C.metal);
    const dm = kitMesh(dk, MAT.glass, 'fireDoor');
    if (dm) door.add(dm);
    P.group.add(door);
    rec.parts.door = door;
    addPool(P.group, C.red, 1.8, 0.02);
    return { pool: C.red };
  }
  function buildElevatorButton(rec, P){
    const s = P.solid, g = P.glow;
    if(rec.mounted){
      // CI3 已把召唤面板装在门套上。这里只点亮原有两枚按键。
      for(const dy of [-1,1])g.box(.034,.032,.003,0,.879+dy*.05,.002,C.warm);
      return;
    }
    s.box(0.20, 0.42, 0.07, 0, 1.30, 0, 0x2e3a42);
    s.box(0.12, 0.10, 0.04, 0, 1.38, 0.05, 0x151d22);
    s.box(0.12, 0.10, 0.04, 0, 1.22, 0.05, 0x151d22);
    g.box(0.10, 0.045, 0.02, 0, 1.40, 0.08, C.amber);
    g.box(0.10, 0.045, 0.02, 0, 1.22, 0.08, C.warm);
    g.box(0.05, 0.05, 0.02, 0, 1.30, 0.08, C.green);
    s.box(0.06, 1.20, 0.06, 0, 0.60, -0.01, 0x1a2226);
    s.cyl(0.13, 0.05, 0, 0.025, -0.01, 0x2a3034, 10);
  }
  function buildPlantPot(rec, P){
    const s = P.solid, g = P.glow;
    s.cyl(0.26, 0.40, 0, 0.22, 0, 0x8a5a3a, 10);
    s.cyl(0.29, 0.06, 0, 0.44, 0, 0xa8764e, 10);
    s.cyl(0.23, 0.04, 0, 0.46, 0, 0x3a2a1e, 10);
    s.cyl(0.04, 0.42, 0, 0.66, 0, 0x5a4030, 6);
    for (let i = 0; i < 7; i++){
      const a = i / 7 * Math.PI * 2;
      s.cone(0.13, 0.44, Math.cos(a) * 0.16, 0.90 + (i % 2) * 0.10, Math.sin(a) * 0.16, i % 2 ? 0x4a7a4a : 0x5a8a52, a, 0, 0.8);
    }
    if(rec.variant.key==='rose'||rec.variant.key==='daisy'){
      for(let i=0;i<5;i++){
        const x=.18*Math.cos(i*1.257),z=.18*Math.sin(i*1.257),y=1.1+.08*(i%2);
        s.cyl(.014,.36,x,y-.18,z,0x448449,5);
        for(let j=0;j<6;j++)s.sphere(.044,x+.063*Math.cos(j*1.047),y,z+.063*Math.sin(j*1.047),rec.variant.tint);
        g.sphere(.046,x,y+.026,z,0xffae36);
      }
    }else g.sphere(0.05, 0, 1.14, 0, 0x9cffb0);
    addPool(P.group, 0x7fd6a8, 1.4, 0.02);
    return { pool: 0x7fd6a8 };
  }
  function buildDeskBell(rec, P){
    const s = P.solid, g = P.glow;
    /* 落地小台座，保证从站立视角也看得见；不是悬空的小点 */
    s.cyl(0.24, 0.05, 0, 0.025, 0, 0x2a2018, 14);
    s.cyl(0.13, 0.34, 0, 0.22, 0, 0x3a2a1e, 10);
    s.cyl(0.21, 0.04, 0, 0.41, 0, 0x2a2018, 14);
    s.sphere(0.17, 0, 0.50, 0, 0xc8a040);
    s.cyl(0.045, 0.09, 0, 0.65, 0, 0x8a6a20, 8);
    g.ring(0.13, 0, 0.51, 0, 0xffd27a, 0, Math.PI / 2, 0);
  }
  function buildDrawerUnit(rec, P){
    const s = P.solid, g = P.glow;
    s.box(0.78, 0.92, 0.50, 0, 0.48, 0, 0x3a4042);
    s.box(0.82, 0.05, 0.54, 0, 0.95, 0, 0x2a3032);
    s.box(0.06, 0.92, 0.06, -0.40, 0.48, -0.20, C.metal);
    s.box(0.06, 0.92, 0.06, 0.40, 0.48, -0.20, C.metal);
    /* 三层抽屉做成独立子件：命中后整组滑出 */
    const drawer = new THREE.Group();
    const dk = new Kit(), dg = new Kit();
    for (let i = 0; i < 3; i++){
      dk.box(0.66, 0.22, 0.04, 0, 0.28 + i * 0.26, 0.26, i === 1 ? 0x4a5254 : 0x424a4c);
      dk.box(0.20, 0.035, 0.03, 0, 0.28 + i * 0.26, 0.30, C.metal);
      dg.box(0.06, 0.02, 0.02, 0.24, 0.34 + i * 0.26, 0.29, C.amber);
    }
    const dm = kitMesh(dk, MAT.solid, 'drawers');
    if (dm) drawer.add(dm);
    const dgm = kitMesh(dg, MAT.glow, 'drawerGlow');
    if (dgm) drawer.add(dgm);
    P.group.add(drawer);
    rec.parts.drawer = drawer;
    addPool(P.group, C.amber, 1.6, 0.02);
    return { pool: C.amber };
  }
  function buildWaterDispenser(rec, P){
    const s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.50, 1.02, 0.48, 0, 0.53, 0, 0xdfe4e2);
    s.box(0.54, 0.06, 0.52, 0, 1.06, 0, 0xb8c0bc);
    glass.cyl(0.20, 0.44, 0, 1.28, 0, 0x8fd6e8, 12);
    s.cyl(0.06, 0.08, 0, 1.52, 0, 0x4a6a78, 8);
    s.box(0.20, 0.14, 0.06, 0, 0.86, 0.26, 0x2a3438);
    s.box(0.06, 0.10, 0.04, -0.05, 0.74, 0.28, C.red);
    s.box(0.06, 0.10, 0.04, 0.05, 0.74, 0.28, 0x3a7ac8);
    g.box(0.10, 0.04, 0.02, 0, 0.94, 0.30, C.green);
    s.box(0.30, 0.03, 0.22, 0, 0.62, 0.30, 0x9aa4a8);
    addPool(P.group, 0x7fd6ff, 1.6, 0.02);
    return { pool: 0x7fd6ff };
  }
  function buildVendingIndoor(rec, P){
    const v = rec.variant.tint, s = P.solid, g = P.glow, glass = P.glass;
    s.box(0.80, 1.62, 0.58, 0, 0.83, 0, 0x22323c);
    s.box(0.84, 0.08, 0.62, 0, 1.66, 0, C.ink);
    glass.box(0.56, 0.80, 0.03, -0.06, 1.06, 0.305, C.glass);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
      s.cyl(0.04, 0.11, -0.22 + c * 0.16, 0.84 + r * 0.21, 0.27, r === 1 ? C.cream : v);
    g.box(0.62, 0.16, 0.03, -0.06, 1.50, 0.31, v);
    s.box(0.10, 0.24, 0.04, 0.30, 1.10, 0.30, 0x101a20);
    g.box(0.05, 0.05, 0.02, 0.30, 1.18, 0.33, C.green);
    s.box(0.28, 0.14, 0.04, 0.24, 0.34, 0.29, 0x0b1014);
    addPool(P.group, v, 1.9, 0.02);
    return { pool: v };
  }

  function buildActivity(rec,P){
    const s=P.solid,g=P.glow,{model,tint:v}=rec.variant;
    const dark=0x293946,cream=0xfff0ce,wood=0xa36b48,metal=0xaabfc8;
    const box=(...args)=>s.box(...args),disc=(r,h,x,y,z,c)=>s.cyl(r,h,x,y,z,c,12);
    box(.72,.12,.61,0,.08,0,dark);
    box(.68,.64,.56,0,.44,0,['books','garden','flowers','records','steam'].includes(model)?wood:dark);
    box(.61,.52,.04,0,.44,.285,v);
    box(.8,.075,.69,0,.8,0,cream);
    g.box(.31,.033,.022,0,.65,.315,cream);
    switch(model){
      case 'sack':
        for(const x of [-.176,.176]){
          s.sphere(.18,x,1,0,0xdba96e);disc(.138,.145,x,1.13,0,0xdba96e);
          disc(.15,.025,x,1.2,0,wood);s.sphere(.128,x,1.18,0,cream);
        }
        break;
      case 'mill':
        disc(.21,.31,0,1,0,v);disc(.24,.055,0,1.17,0,dark);
        s.cone(.17,.23,0,1.3,0,metal,0,0,Math.PI);
        box(.2,.035,.04,.23,1.18,0,metal);disc(.035,.14,.32,1.25,0,wood);break;
      case 'steam':
        for(let i=0;i<3;i++){disc(.283,.107,0,.895+i*.114,0,wood);disc(.29,.025,0,.94+i*.114,0,v);}
        for(const x of [-.1,.1])for(const z of [-.1,.1])s.sphere(.092,x,1.21,z,cream);
        break;
      case 'books':case 'records':
        for(let i=0;i<7;i++){
          const x=(i-3)*.094;
          box(.081,.32+i%3*.04,.32,x,1+i%3*.02,0,[v,0x49868e,0xc05e44,cream][i%4]);
          box(.05,.032,.012,x,1,.163,cream);
        }
        if(model==='records'){
          s.cyl(.202,.036,0,1.16,.208,dark,16,0,Math.PI/2);
          s.cyl(.065,.04,0,1.16,.212,v,12,0,Math.PI/2);
        }break;
      case 'turntable':
        if(rec.variant.key==='record'){
          disc(.147,.052,0,.867,0,dark);disc(.025,.35,0,1.055,0,metal);
          s.sphere(.121,0,1.26,0,dark);g.box(.099,.032,.05,0,1.26,.105,v);break;
        }
        box(.71,.11,.54,0,.90,0,wood);disc(.231,.027,-.07,.973,0,dark);disc(.08,.035,-.07,.98,0,v);
        box(.045,.045,.32,.158,1.026,0,metal,.4);disc(.039,.065,.28,.988,.16,v);
        for(const x of [-.14,.14])s.cyl(.105,.038,x,.39,.32,dark,12,0,Math.PI/2);
        break;
      case 'flowers':case 'garden':
        for(const x of [-.22,0,.22]){
          disc(.096,.15,x,.915,0,model==='flowers'?cream:wood);
          for(const dx of [-.058,.049]){
            const h=dx<0?.24:.34;
            disc(.012,h,x+dx,.99+h/2,0,0x308445);
            s.sphere(.071,x+dx,.99+h,0,dx<0?v:0xffc23f);
            s.sphere(.048,x+dx*.6,1.09,.035,0x659849);
          }
        }break;
      case 'bottles':
        for(const [i,x] of [-.23,0,.23].entries()){
          disc(.084,.29,x,.99,0,[v,0xeaa61e,0x59be87][i]);disc(.047,.16,x,1.19,0,cream);
          disc(.089,.087,x,1,0,cream);disc(.052,.047,x,1.28,0,dark);
        }break;
      case 'pot':
        disc(.238,.06,0,.88,0,dark);disc(.215,.198,0,1.006,0,v);
        disc(.226,.038,0,1.125,0,metal);s.sphere(.048,0,1.17,0,dark);
        for(const x of [-.26,.26])box(.12,.043,.06,x,1.06,0,dark);
        break;
      case 'press':
        box(.56,.052,.45,0,.87,0,metal);box(.12,.47,.19,-.2,1.11,-.1,v);
        box(.44,.117,.24,-.035,1.3,-.04,v);disc(.042,.185,.114,1.16,0,metal);
        disc(.081,.037,.114,1.06,0,dark);box(.33,.018,.27,.083,.92,.036,cream);break;
      case 'printer':case 'oven':
        box(.65,.411,.52,0,1.05,0,metal);box(.58,.25,.04,0,1.03,.26,dark);
        if(model==='printer'){
          box(.37,.031,.23,0,1,.315,cream);box(.42,.19,.032,0,1.32,-.165,cream);
        }else{
          g.box(.48,.13,.02,0,1.035,.29,v);box(.45,.032,.06,0,1.207,.29,dark);
        }
        g.box(.095,.044,.04,.215,1.21,.26,v);break;
      case 'fan':case 'projector':
        box(.63,.48,.35,0,1.083,0,v);
        for(const x of model==='fan'?[0]:[-.17,.17]){
          const r=model==='fan'?.21:.14,y=model==='fan'?1.08:1.33;
          s.cyl(r,.088,x,y,.195,dark,14,0,Math.PI/2);
          for(let i=0;i<3;i++)box(r*1.55,.032,.024,x,y,.248,metal,0,0,i*Math.PI/3);
        }
        if(model==='projector')g.sphere(.096,0,1.02,.192,cream);
        break;
      case 'chalk':
        box(.57,.09,.35,0,.88,0,wood);
        for(let i=-2;i<=2;i++)box(.058,.058,.29,i*.1,.95,0,[cream,0xf5c668,v][(i+2)%3]);
        break;
      case 'bell':
        disc(.24,.09,0,.88,0,dark);s.sphere(.19,0,.99,0,v);disc(.05,.09,0,1.19,0,metal);break;
      case 'clay':
        disc(.22,.06,0,.87,0,wood);s.sphere(.2,0,1.07,0,v);
        disc(.11,.14,0,1.25,0,v);disc(.15,.04,0,1.32,0,cream);break;
      case 'blocks':
        for(let i=-1;i<=1;i++)box(.19,.2,.19,i*.21,.94,0,[v,0x4087ac,0xcc6641][i+1]);
        box(.2,.2,.2,0,1.14,0,0x76bb7e);s.cone(.15,.23,0,1.35,0,v);break;
      case 'frame':
        box(.12,.61,.12,0,1.13,-.08,wood);box(.64,.49,.08,0,1.18,0,wood);
        box(.57,.42,.035,0,1.18,.05,cream);box(.51,.18,.035,0,1.11,.08,v);
        s.sphere(.066,.13,1.29,.075,0xf69042);break;
      case 'fossil':
        box(.62,.08,.4,0,.89,0,v);box(.41,.08,.09,0,1,0,cream);
        for(const x of [-.21,.21])for(const z of [-.06,.06])s.sphere(.085,x,1,z,cream);
        break;
      case 'gauze':
        for(const x of [-.17,.17]){
          disc(.137,.31,x,1,0,cream);disc(.055,.012,x,1.16,0,wood);
          disc(.14,.085,x,1,0,v);
        }
        break;
      case 'tray':
        for(let i=0;i<4;i++)box(.61,.05,.41,i%2*.05,.87+i*.065,0,i%2?metal:v);
        disc(.094,.16,-.14,1.18,0,cream);break;
      case 'ship':
        box(.56,.115,.185,0,.93,0,wood);disc(.014,.48,-.01,1.19,0,dark);
        s.cone(.17,.33,.05,1.231,0,cream);P.glass.box(.715,.64,.47,0,1.16,0,0xaadcec);break;
      case 'scope':
        disc(.22,.055,0,.87,0,dark);disc(.041,.38,0,1.06,0,metal);
        s.cyl(.089,.475,0,1.28,0,v,10,0,1.16);s.cyl(.064,.093,0,1.163,-.245,dark,10,0,1.16);break;
      case 'scale':
        box(.57,.18,.47,0,.932,0,v);disc(.248,.038,0,1.05,0,metal);
        box(.25,.11,.03,0,.942,.247,dark);g.box(.17,.046,.017,0,.942,.268,cream);break;
      case 'screen':
        box(.55,.421,.121,0,1.166,-.11,dark);box(.12,.14,.108,0,.91,-.11,metal);
        for(let i=0;i<6;i++){
          const h=.07+(.045*((i*5+rec.variant.key.length)%4));
          g.box(.048,h,.02,(i-2.5)*.075,1.04+h/2,-.041,v);
        }
        box(.43,.043,.169,0,.87,.144,metal);break;
    }
  }

  const BUILDERS = {
    activity: buildActivity,
    vending: buildVending, foodStall: buildFoodStall, trash: buildTrash, mailbox: buildMailbox,
    parcel: buildParcel, bike: buildBike, hydrant: buildHydrant, cone: buildCone,
    phone: buildPhone, atm: buildATM, piano: buildPiano, newsstand: buildNewsstand,
    busStop: buildBusStop, manhole: buildManhole, barrier: buildBarrier,
    coffeeCounter: buildCoffeeCounter, newsRack: buildNewsRack, powerBank: buildPowerBank,
    doorButton: buildDoorButton, fireCabinet: buildFireCabinet, elevatorButton: buildElevatorButton,
    plantPot: buildPlantPot, deskBell: buildDeskBell, drawerUnit: buildDrawerUnit,
    waterDispenser: buildWaterDispenser, vendingIndoor: buildVendingIndoor
  };

  /* =========================================================
     摆放：街头
     ---------------------------------------------------------
     只认 CITY3D 的地面字符与建筑入口，不自己生成城市：
       · 立面人行道 'y' / 广场 'c'，紧贴建筑 '#'
       · 离任何建筑入口 ≥3 格（不挡门）
       · 离车道 '=' 至少本身不在车道上；公交牌才贴路缘
       · 与 CP3 已有街具保持 ≥2.5 格，避免两套模型叠在一起
       · 全城按区分配，保证 15 种都出现
     ========================================================= */
  const OUT_SEED = 0x1c17ac7;
  /* 不写死区名/区数：按 district.kind 分配，世界尺寸读 CITY3D.COLS/ROWS。
     新增 sail-* / cape-* 这类分区只要 kind 落在 KIND_PLAN 里就自动有内容。 */
  const DEFAULT_PLAN = ['trash', 'vending', 'hydrant', 'mailbox', 'bike',
    'busStop', 'foodStall', 'newsstand', 'cone', 'manhole'];
  /* 按 district.kind 分配，而不是按区名：CITY3D 以后再加区，
     只要 kind 落在这些类里就自动有内容；未知 kind 走 DEFAULT_PLAN。 */
  const KIND_PLAN = {
    downtown: ['vending', 'atm', 'phone', 'busStop', 'trash', 'newsstand', 'piano', 'hydrant', 'foodStall', 'mailbox', 'manhole'],
    commercial: ['vending', 'foodStall', 'newsstand', 'atm', 'bike', 'phone', 'trash', 'busStop', 'piano', 'barrier', 'manhole'],
    residential: ['trash', 'mailbox', 'parcel', 'bike', 'hydrant', 'vending', 'cone', 'busStop', 'manhole'],
    civic: ['piano', 'foodStall', 'bike', 'trash', 'mailbox', 'newsstand', 'hydrant', 'busStop', 'manhole'],
    industrial: ['cone', 'barrier', 'hydrant', 'trash', 'vending', 'foodStall', 'mailbox', 'manhole'],
    waterfront: ['foodStall', 'bike', 'piano', 'newsstand', 'trash', 'atm', 'phone', 'busStop', 'manhole']
  };
  function buildingKindOf(b){ return (b && b.kind) || ''; }

  function collectOutdoorCandidates(){
    const list = [];
    // 先把所有门前的净空存起来，避免每个候选位置都重扫上千个入口。
    const buildings = city?.allBuildings || city?.buildings || [];
    const clear = new Set();
    for (const {entrance:e} of buildings){
      if (!e) continue;
      for(let y=e.y-2;y<=e.y+2;y++) for(let x=e.x-2;x<=e.x+2;x++) clear.add(x+','+y);
    }
    const seen = new Set();
    const add = (x, y, rot, b) => {
      const key = x + ',' + y;
      if (seen.has(key) || (city.isReserved && city.isReserved(x,y))) return;
      const ch = groundChar(x, y);
      if (!['y','c','g','z'].includes(ch)) return;
      if (clear.has(key)) return;
      const n = [groundChar(x + 1, y), groundChar(x - 1, y), groundChar(x, y + 1), groundChar(x, y - 1)];
      const d = (city.districtAt ? city.districtAt(x, y) : null);
      if (!d || (d.id === 'oldtown' && x>=0 && y>=0)) return;
      if (!n.some(c=>['y','c','g','z','a'].includes(c))) return;
      seen.add(key);
      list.push({
        x: x, y: y, rot: rot, district: d.id, dkind: d.kind || '', bkind: buildingKindOf(b),
        plaza: ch === 'c', road: n.indexOf('=') >= 0,
        park: ch==='z' || n.indexOf('z') >= 0, yard: ch==='g' || n.indexOf('g') >= 0,
        hash: hash01(OUT_SEED, x, y)
      });
    };
    for (const b of buildings){
      if (!b || !isFinite(b.x0) || !isFinite(b.y1)) continue;
      const x0 = b.x0, y0 = b.y0, x1 = b.x1, y1 = b.y1;
      for (let x = x0 - 1; x <= x1 + 1; x++){
        add(x, y0 - 1, Math.PI, b);
        add(x, y1 + 1, 0, b);
      }
      for (let y = y0; y <= y1; y++){
        add(x0 - 1, y, -Math.PI / 2, b);
        add(x1 + 1, y, Math.PI / 2, b);
      }
    }
    // 海滨、湖畔、工业堆场和新开的西北街巷也要有活动。
    for(let y=city.fringe?city.fringe.top:0;y<city.ROWS-1;y+=3){
      for(let x=city.fringe?city.fringe.left:0;x<city.COLS-1;x+=3){
        if(x>=0 && y>=0 && x<99 && y<94)continue;
        const ch=groundChar(x,y);
        if(!['y','c','z','g'].includes(ch))continue;
        const q=hash01(OUT_SEED^0x51ed,x,y);
        add(x,y,Math.floor(q*4)*Math.PI/2,null);
      }
    }
    return list;
  }

  function planOutdoor(){
    const cands = collectOutdoorCandidates();
    if (!cands.length) return [];
    // Reserve real footprints once. Nearby bins keep selection linear even
    // when thousands of existing benches, kiosks and bins are on the map.
    const occupied=new Map();
    function mark(x,y,r){
      const id=Math.floor(x/9)+','+Math.floor(y/9);
      if(!occupied.has(id))occupied.set(id,[]);
      occupied.get(id).push({x,y,r});
    }
    if(typeof CP3!=='undefined' && CP3._debug){
      for(const a of CP3._debug.items)mark(a.x,a.z,.8+.45*Math.max(a.fw||1,a.fd||1));
    }
    for(const st of city.stations||[])mark(st.entrance.x+.5,st.entrance.y+.5,3.5);
    const chosen=[];
    const okay = (c,gap) => {
      const x=c.x+.5,y=c.y+.5,i=Math.floor(x/9),j=Math.floor(y/9);
      for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
        const bin=occupied.get(u+','+v);
        if(!bin)continue;
        for(const a of bin){
          const r=a.r || gap;
          if((a.x-x)**2+(a.y-y)**2<r*r)return false;
        }
      }
      return true;
    };
    const filterFor = (type, c) => {
      if (type === 'piano') return c.plaza || c.park;
      if (type === 'foodStall') return c.plaza || c.bkind === 'shop' || c.bkind === 'mall' || c.bkind === 'market';
      if (type === 'newsstand') return c.plaza || c.bkind === 'shop' || c.bkind === 'mall' || c.bkind === 'office';
      if (type === 'busStop') return c.road;
      if (type === 'bike') return c.park || c.plaza || c.bkind === 'apartment' || c.bkind === 'office';
      if (type === 'parcel') return ['apartment', 'house', 'hotel', 'dorm', 'office'].indexOf(c.bkind) >= 0 || c.bkind === '';
      if (type === 'atm') return ['tower', 'office', 'mall', 'shop', 'hotel', 'bank'].indexOf(c.bkind) >= 0;
      if (type === 'phone') return c.dkind === 'downtown' || c.dkind === 'commercial' || c.bkind === 'shop' || c.bkind === 'hotel';
      if (type === 'cone' || type === 'barrier') return c.yard || c.dkind === 'industrial';
      return true;
    };
    // Choose within blocks so the edges of a district are as useful as its
    // centre. The shuffle is deterministic, independent of building order.
    const blocks=new Map();
    for(const c of cands){
      const side=c.dkind==='commercial'||c.dkind==='downtown'?16:21;
      const key=c.district+'|'+Math.floor(c.x/side)+','+Math.floor(c.y/side);
      if(!blocks.has(key))blocks.set(key,[]);
      blocks.get(key).push(c);
    }
    function place(c,type){
      mark(c.x+.5,c.y+.5,0);
      const def=TYPE_BY_KEY[type];
      c.type=type; c.variant=def.variants[Math.floor(hash01(OUT_SEED^0x9e37,c.x,c.y)*def.variants.length)];
      chosen.push(c);
    }
    for(const list of blocks.values()){
      list.sort((a,b)=>a.hash-b.hash);
      const want=KIND_PLAN[list[0].dkind] || DEFAULT_PLAN;
      const start=Math.floor(hash01(OUT_SEED^0x3c21,list[0].x,list[0].y)*want.length);
      for(let i=0;i<want.length;i++){
        const type=want[(start+i)%want.length];
        const c=list.find(v=>filterFor(type,v) && okay(v,8.5));
        if(!c)continue;
        place(c,type); break;
      }
    }
    for(const def of OUT_TYPES){
      if(chosen.some(c=>c.type===def.type))continue;
      const c=cands.find(c=>filterFor(def.type,c)&&okay(c,4.5));
      if(c)place(c,def.type);
    }
    return chosen;
  }

  /* =========================================================
     摆放：室内
     ---------------------------------------------------------
     设备按墙面摆，正面朝房间。通道、门、已预留的家具操作位和地毯不放设备。
     入口和电梯用模型上已有的门框与召唤面板，不再生成独立的按钮立柱。
     ========================================================= */
  const indoorRear={coffeeCounter:.36,newsRack:.17,powerBank:.19,fireCabinet:.18,
    plantPot:.29,deskBell:.24,drawerUnit:.27,waterDispenser:.26,vendingIndoor:.31};
  const indoorOrder={
    apartment:['drawerUnit','plantPot','waterDispenser'],
    hotel:['waterDispenser','plantPot','newsRack','fireCabinet','powerBank'],
    lobby:['deskBell','plantPot','powerBank','newsRack','coffeeCounter','fireCabinet'],
    restaurant:['deskBell','waterDispenser','plantPot','coffeeCounter','powerBank'],
    retail:['powerBank','plantPot','vendingIndoor','deskBell','waterDispenser'],
    medical:['waterDispenser','plantPot','newsRack','fireCabinet'],
    office:['drawerUnit','waterDispenser','plantPot','newsRack'],
    school:['waterDispenser','plantPot','drawerUnit','fireCabinet'],
    gym:['waterDispenser','vendingIndoor','powerBank','plantPot'],
    club:['powerBank','plantPot','waterDispenser'],
    roof:['plantPot','vendingIndoor'],
    service:['fireCabinet','waterDispenser','drawerUnit','vendingIndoor'],
    atrium:['powerBank','vendingIndoor','coffeeCounter','plantPot']
  };
  const privateRooms=new Set(['bedroom','guest','bath','utility','study','ward','kitchen',
    'locker','stock','studio','classroom']);
  const insideNormals=[[0,1,0,'N'],[0,-1,Math.PI,'S'],[1,0,Math.PI/2,'W'],[-1,0,-Math.PI/2,'E']];
  function indoorCells(plan){
    const {w,h,grid,meta}=plan,thin=meta?.thinWalls;
    const at=(x,y)=>y*w+x,valid=(x,y)=>x>=0&&y>=0&&x<w&&y<h;
    const open=(x,y)=>valid(x,y)&&!['#','X','V','~'].includes(grid[y][x]);
    const occ=new Uint8Array(w*h);
    function block(r,pad=0){
      if(!r)return;
      const x=r.gx??r.x,y=r.gy??r.y;
      for(let j=Math.max(0,y-pad);j<Math.min(h,y+(r.h||1)+pad);j++)
        for(let i=Math.max(0,x-pad);i<Math.min(w,x+(r.w||1)+pad);i++)occ[at(i,j)]=1;
    }
    for(const r of [plan.elevator,plan.stairs,plan.exit,plan.spawn])block(r,2);
    for(const r of plan.activities||[])block(r,1);
    for(const d of plan.doors||[])block(d,1);
    for(const [x,y] of plan._entryPath||[])block({x,y});
    for(const r of plan._featureRooms||[])if(privateRooms.has(r.kind))block(r);
    // 一字厨房的瓷砖范围包括灶台、冰箱和水池前的操作面。
    for(const r of plan.finishes||[])if(r.finish===',')block(r);
    const desks=[];
    for(const o of plan.objs||[]){
      const r={x:o.x-(plan.x0||0),y:o.y-(plan.y0||0),w:o.w||1,h:o.h||1};
      // 软装仍能走，不能把落地机器插进软装。开间没有独立房门时也留出床边。
      block(r,o.core||o.kind==='bed'?2:o.solid?1:0);
      if(['reception','hoststand','counter','counter2'].includes(o.kind))desks.push(r);
    }
    if(plan.atrium){
      block(plan.atrium,1);
      for(const s of plan.atrium.stores||[])block({x:s.x+s.ix,y:s.y+s.iy},1);
    }
    if(plan._corridor&&!thin){
      const {walkY,walkY2}=plan._corridor;
      block({x:0,y:walkY,w,h:walkY2-walkY+1});
    }
    const spare=(x,y)=>open(x,y)&&!occ[at(x,y)]&&!plan.lanes?.[at(x,y)];
    const cells=[];
    const entrance=plan.entrance?.dir||plan.exit?.side;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(!spare(x,y))continue;
      for(const [nx,ny,rot,side] of insideNormals){
        const bx=x-nx,by=y-ny;
        const edge=!valid(bx,by);
        if(edge ? !thin : grid[by][bx]!=='#')continue;
        const outer=edge||(!thin&&(bx===0||by===0||bx===w-1||by===h-1));
        // 一截隔墙的端面只有 20 厘米，不能当作整面背墙。
        if(!outer&&grid[by+nx]?.[bx-ny]!=='#'&&grid[by-nx]?.[bx+ny]!=='#')continue;
        const u=nx?y:x;
        // 薄外墙贴地块边界，常规外墙和隔墙沿格心。避开玻璃、窗帘和凸出的窗台。
        const windowed=outer&&!plan.atrium&&(edge ? !!nx||u%3===1 :
          side===entrance ? Math.abs(u-((nx?plan.exit?.gy:plan.exit?.gx)??Math.floor((nx?h:w)/2)))<=3 : u%4===0);
        const setback=edge ? (windowed ? .28 : .42) : outer ? (windowed ? .82 : .85) : .90;
        // 机器靠墙后，两侧原本可走的格子都应能从正面绕过去，不能截断一格宽的路。
        function clear(width){
          for(let j=-width;j<=width;j++){
            const a=x+ny*j,b=y-nx*j;
            if(!spare(a,b)||!open(a+nx,b+ny))return false;
            // 咖啡台两侧有高脚凳，连凳子前一排也不能占用家具操作面。
            if(width&&(!spare(a+nx,b+ny)||!open(a+nx*2,b+ny*2)||
              (!edge&&grid[b-ny]?.[a-nx]!=='#')))return false;
          }
          for(const j of [-width-1,width+1]){
            const a=x+ny*j,b=y-nx*j;
            if(open(a,b)&&!open(a+nx,b+ny))return false;
          }
          return true;
        }
        if(!clear(0))continue;
        const byDesk=desks.some(d=>x>=d.x-2&&x<d.x+d.w+2&&y>=d.y-2&&y<d.y+d.h+2);
        cells.push({x,y,nx,ny,rot,setback,wall:true,windowed,byDesk,
          wide:!windowed&&clear(1),hash:hash01(plan.seed||1,x,y)});
        break;
      }
    }
    return cells;
  }

  function indoorPanels(plan,chosen){
    // 门框平面和电梯前脸均由 CI3 生成。挂件留在已存在的框面之内，
    // 交互中心、模型和呼梯距离都按同一套米制坐标取值。
    const lift=plan.lift||(plan.elevator&&typeof LANDING3!=='undefined'&&LANDING3.lift(plan.elevator));
    if(lift){
      const x=lift.x-plan.x0+(lift.half+lift.gap)*.5;
      const y=lift.front-plan.y0+.085;
      chosen.push({type:'elevatorButton',x:plan.elevator.gx,y:plan.elevator.gy,
        cx:x,cy:y,rot:0,mounted:true});
    }
    const e=plan.exit;
    if(!e||plan.level||plan.program==='apartment')return;
    const side=e.side||plan.entrance?.dir;
    const face=insideNormals.find(n=>n[3]===side);
    if(!face)return;
    const [nx,ny,rot]=face,thin=plan.meta?.thinWalls;
    const depth=thin ? .121 : .689,offset=thin ? .47 : .46;
    const cx=nx?(nx>0?depth:plan.w-depth):e.gx+.5+ny*offset;
    const cy=ny?(ny>0?depth:plan.h-depth):e.gy+.5-nx*offset;
    chosen.push({type:'doorButton',x:e.gx,y:e.gy,cx,cy,rot,mounted:true});
  }

  function planIndoor(plan){
    if(plan.airport)return [];
    if(plan.workDevice){
      const d=plan.workDevice;
      const chosen=[{...d,variant:TYPE_BY_KEY[d.type].variants[0]}];
      indoorPanels(plan,chosen);
      return chosen;
    }
    if(plan.shopDevices){
      const chosen=plan.shopDevices.map(d=>{
        const variant=d.theme?{key:d.theme,...shopVariants[d.theme]}:
          {...TYPE_BY_KEY[d.type].variants[0],...shopMischief[d.type]};
        return {...d,variant:{...variant,hint:'',shop:true}};
      });
      indoorPanels(plan,chosen);
      return chosen;
    }
    const cells=indoorCells(plan),chosen=[];
    const order=plan.atrium?indoorOrder.atrium:(indoorOrder[plan.program]||indoorOrder.service);
    const budget=plan.atrium?4:Math.max(1,Math.min(plan.program==='apartment'?2:6,Math.floor(plan.w*plan.h/75)));
    const minGap=plan.meta?.thinWalls?3.4:3;
    for(const type of order){
      if(chosen.length>=budget)break;
      let best=null,score=-Infinity;
      for(const cell of cells){
        if(cell.windowed&&type!=='plantPot')continue;
        if(type==='deskBell'&&!cell.byDesk)continue;
        if(type==='coffeeCounter'&&!cell.wide)continue;
        const gap=chosen.reduce((d,o)=>Math.min(d,Math.hypot(o.x-cell.x,o.y-cell.y)),8);
        if(gap<minGap)continue;
        const rank=gap+cell.hash+(type==='plantPot'&&cell.windowed?2:0);
        if(rank>score){score=rank;best=cell;}
      }
      if(!best)continue;
      const {x,y,rot,nx,ny,setback}=best;
      const offset=indoorRear[type]+.05-setback;
      chosen.push({x,y,rot,cx:x+.5+nx*offset,cy:y+.5+ny*offset,type,cell:best,
        variant:TYPE_BY_KEY[type].variants[0]});
    }
    indoorPanels(plan,chosen);
    return chosen;
  }

  /* =========================================================
     记录 / 建模
     ========================================================= */
  let recSeq = 0;
  function makeRec(type, variant, px, py, rot, baseY, isIndoor, planKey){
    const def = TYPE_BY_KEY[type];
    if (!def) return null;
    const rec = {
      __act: true,
      id: 'ca-' + (isIndoor ? 'i' : 'o') + '-' + (++recSeq),
      type: type, def: def, variant: variant || def.variants[0],
      px: px, py: py, rot: rot || 0, baseY: baseY || 0,
      indoor: !!isIndoor, planKey: planKey || null,
      r: isIndoor ? 30 : 34,
      label: (variant || def.variants[0]).label,
      hint: (variant || def.variants[0]).hint,
      name: variant?.name || def.name,
      lastUse: -99, nextRewardAt: -99, committed: false, token: 0,
      anim: null, toppled: false, recoverAt: 0, respawnAt: 0,
      parts: {}
    };
    rec.target = {
      kind: 'cityact', ref: rec, x: px, y: py, r: rec.r,
      label: rec.label, hint: rec.hint, name: rec.name, action: rec.label,
      focusRange: FOCUS_PX, reachRange: REACH_PX
    };
    return rec;
  }

  function buildRec(rec, parent){
    const group = new THREE.Group();
    group.name = 'cityact:' + rec.id;
    const pivot = new THREE.Group();
    group.add(pivot);
    rec.group = group;
    rec.pivot = pivot;
    materials();
    const parts = newParts();
    const P = { solid: parts.solid, glow: parts.glow, glass: parts.glass, group: group, pivot: pivot, rec: rec };
    let meta = null;
    try { meta = (BUILDERS[rec.type] || function(){ return null; })(rec, P); }
    catch (e){ console.warn('CITYACT 造型失败 ' + rec.type, e); }
    if (parts.solid && !parts.solid.empty()){
      const m = kitMesh(parts.solid, MAT.solid, 'solid');
      if (m) pivot.add(m);
    }
    if (parts.glass && !parts.glass.empty()){
      const m = kitMesh(parts.glass, MAT.glass, 'glass');
      if (m) { m.renderOrder = 1; pivot.add(m); }
    }
    if (parts.glow && !parts.glow.empty()){
      const m = kitMesh(parts.glow, MAT.glow, 'glow');
      if (m) { m.renderOrder = 2; pivot.add(m); }
    }
    group.position.set(w3x(rec.px), rec.baseY, w3z(rec.py));
    group.rotation.y = rec.rot;
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    group._cullSphere = new THREE.Sphere(new THREE.Vector3(w3x(rec.px), rec.baseY + 1.15, w3z(rec.py)), 2.9);
    group.userData.cityact = rec;
    window.CONTACT3?.fixture(rec,[parts.solid,parts.glass],indoor.plan);
    if (parent) parent.add(group);
    return group;
  }

  function disposeGroup(group){
    if (group?.userData.cityact)window.CONTACT3?.releaseFixture(group.userData.cityact);
    if (!group || !group.parent) return;
    group.parent.remove(group);
    group.traverse(o => {
      if (o.isMesh && o.geometry && !o.geometry.__shared) {
        try { o.geometry.dispose(); } catch (e){}
      }
    });
  }

  /* =========================================================
     室外构建
     ========================================================= */
  function ensureOutdoor(){
    if (outdoorBuilt || !scene) return;
    outdoorBuilt = true;
    const list = planOutdoor();
    for (const c of list){
      const px = (c.x + 0.5) * TILE, py = (c.y + 0.5) * TILE;
      const rec = makeRec(c.type, c.variant, px, py, c.rot, groundYAt(px, py), false, null);
      if (!rec) continue;
      // 实物在接近该街坊时创建，远处只保留它的位置和冷却状态。
      outdoorRecs.push(rec);
      outdoorTargets.push(rec.target);
      byKind[rec.type] = (byKind[rec.type] || 0) + 1;
    }
    /* 统一登记一次，方便调试与验收 */
    for (const r of outdoorRecs) recById.set(r.id, r);
    if (outdoorRecs.length && root) root.visible = true;
  }

  /* =========================================================
     室内构建（按 plan 缓存当前一层）
     ========================================================= */
  function planKeyOf(plan){
    return [plan.buildingId || 'b', plan.level || 0, plan.seed || 0, plan.w, plan.h].join('|');
  }
  function ensureIndoor(plan){
    if (!plan || !plan.grid || !scene) return;
    const key = planKeyOf(plan);
    if (indoor.key === key && indoor.plan===plan) return;
    if (indoor.group){
      disposeGroup(indoor.group);
      indoor.group = null;
    }
    indoor.key = key;
    indoor.plan = plan;
    indoor.level = plan.level || 0;
    indoor.baseY = (plan.floorY != null ? plan.floorY : indoor.level * ((city && city.FLOOR_H) || 3.2));
    for (const r of indoor.recs) recById.delete(r.id);
    indoor.recs = [];
    indoor.targets = [];
    const group = new THREE.Group();
    group.name = 'cityact:indoor:' + key;
    indoorRoot.add(group);
    indoor.group = group;
    const source=plan.template||plan;
    const list=planIndoor(source);
    for(const d of source.activities||[])list.push({...d,variant:activities[d.theme]});
    for (const c of list){
      const px = ((plan.x0 || 0) + (c.cx??(c.x+.5))) * TILE;
      const py = ((plan.y0 || 0) + (c.cy??(c.y+.5))) * TILE;
      const rec = makeRec(c.type, c.variant, px, py, c.rot, indoor.baseY, true, key);
      if (!rec) continue;
      rec.mounted=!!c.mounted;
      if(c.type==='elevatorButton')rec.target.reachRange=72;
      rec.rewardKey=key+'|'+c.type+'|'+c.x+','+c.y;
      rec.wreckKey='fixture:'+rec.rewardKey;
      if(CITYDAMAGE.destroyed(rec.wreckKey))continue;
      rec.nextRewardAt=roomRewards.get(rec.rewardKey) || -99;
      buildRec(rec, group);
      indoor.recs.push(rec);
      indoor.targets.push(rec.target);
      recById.set(rec.id, rec);
    }
    group.visible = !!lastIndoor;
  }

  /* =========================================================
     使用：I3 前摇 → 命中 commit → 收势
     ========================================================= */
  function i3Busy(){
    try { return (typeof I3 !== 'undefined' && I3 && I3.busy) ? !!I3.busy() : false; }
    catch (e){ return false; }
  }
  function i3Target(rec){
    return { kind: 'cityact', ref: rec, x: rec.px, y: rec.py, r: rec.r, label: rec.label };
  }

  function startUse(rec, force){
    if (!rec || rec.broken || !rec.__act || !rec.def) return false;
    if (!rec.indoor && !rec.group && root) buildRec(rec,root);
    if (now - rec.lastUse < COOLDOWN) return false;
    if (!force && playerKnown && distPx(player.x, player.y, rec.px, rec.py) > REACH_PX) return false;
    if (!force && i3Busy()) return false;
    rec.lastUse = now;
    rec.committed = false;
    const token = ++rec.token;

    const commit = function(){
      if (rec.token !== token || rec.committed) return;
      rec.committed = true;
      commitUse(rec, true);
    };

    let played = false;
    try {
      if (typeof I3 !== 'undefined' && I3 && I3.play){
        played = I3.play(rec.def.show, i3Target(rec), commit) === true;
      }
    } catch (e){ played = false; }

    if (!played){
      /* I3 缺席 / 正忙：保留同样的三段节奏，0.20s 命中 */
      pending.push({ rec: rec, t: 0, impact: 0.20, token: token });
    }
    return true;
  }

  function award(rec){
    const def = rec.def;
    let pts = 0;
    if (now >= rec.nextRewardAt){
      pts = clamp(Math.round(def.pts || 0), 0, 5);
      rec.nextRewardAt = now + (pts > 0 ? REWARD_GAP : 1e9);
      if(rec.rewardKey)roomRewards.set(rec.rewardKey,rec.nextRewardAt);

    }
    /* 咖啡 / 水 / 食物：回一点体力（≤4） */
    if (pts && def.stamina && !rec.variant.shop){
      try {
        if (typeof rat !== 'undefined' && rat && typeof CFG !== 'undefined' && CFG.staminaMax){
          rat.stamina = Math.min(CFG.staminaMax, num(rat.stamina, 0) + def.stamina);
        }
      } catch (e){}
    }
    return pts;
  }

  let lastFeedback = '';

  function say(rec, text, kind){
    if(rec.variant.shop)return;
    lastFeedback = text;
    const result=text.startsWith(rec.label+' · ')?text.slice(rec.label.length+3):text;
    if(result!==rec.label && !['飞了','纸片飞了','水柱喷出来了','土撒了','又踢了一脚','大堂门已打开','小纸箱','叮'].includes(result)
       && typeof UI3 !== 'undefined' && UI3.toast){
      UI3.toast(result,kind||'info');
    }
    if (typeof api.onFeedback === 'function'){
      try { api.onFeedback(text, kind || 'info', rec); } catch (e){}
    }
  }
  function feed(rec, name, power){
    if (rec.indoor) return;
    try {
      if (typeof G3 !== 'undefined' && G3 && G3.feed){
        G3.feed(name, { x: rec.px, y: rec.py, power: power == null ? 0.6 : power });
      }
    } catch (e){}
  }

  function prank(rec){
    const {key,effect,tint}=rec.variant;
    const sound={music:'piano',ding:'bell',paper:'mail',wash:'water',noise:'manhole',discs:'knock',
      gust:'power',snow:'watercup',cash:'atm',dust:'knock',petals:'plant',ink:'water',cards:'locker'};
    cue(rec,sound[effect]||'knock');
    const scatter=(kind,color,n,spread=4)=>spawnDebris(rec,kind,color,n,{height:1.17,spread});
    const jet=effect==='wash'||effect==='snow'||effect==='ink';
    emit(rec,effect==='wash'?0x83dbff:tint,effect==='dust'?52:jet?34:16,jet?86:104,jet?'jet':null);
    switch(effect){
      case 'cash':scatter('cash',0x84ce88,16);break;
      case 'cards':scatter('cash',tint,9);break;
      case 'paper':case 'gust':scatter('paper',C.paper,13,effect==='gust'?6:4);break;
      case 'petals':scatter('petal',tint,12);scatter('petal',0xffdb67,7);break;
      case 'discs':scatter('disc',0x292638,5);break;
      case 'music':scatter('note',tint,6);break;
      case 'snow':scatter('pebble',0xcbf5ff,10);break;
      case 'dust':scatter('petal',tint,16);break;
      case 'ding':case 'noise':case 'ink':break;
      case 'wash':if(key==='tea')scatter('pebble',0xfff5cf,5);break;
      default:scatter('food',tint,5);
    }
    if(key==='steam')scatter('lid',0xbd7c45,1);
    if(rec.type==='vendingIndoor')scatter('can',tint,3);
    if(rec.type==='drawerUnit'){startAnim(rec,'slide',1.4);return;}
    if(rec.type==='powerBank'){startAnim(rec,'open',.65);return;}
    startAnim(rec,'rattle',.52,{dir:playerKnown&&player.x<rec.px?1:-1});
  }

  function commitUse(rec, viaI3){
    if(rec.broken)return;
    if(!auto.on && typeof G!=='undefined' && (!!G.inBuilding!==rec.indoor ||
       (rec.indoor && rec.planKey!==indoor.key))) return;
    const pts = award(rec);
    if (!auto.on && rec.type === 'manhole' && typeof TideSewer !== 'undefined' && TideSewer.enterFromManhole){
      startAnim(rec, 'cover', 2.4, {});
      emit(rec, 0x7dffb0, 14, 60, 'up');
      cue(rec, 'manhole');
      if (TideSewer.enterFromManhole(rec)){
        lastUsed = { id: rec.id, type: rec.type, label: rec.label, name: rec.name, indoor: false, pts: pts, t: +now.toFixed(2) };
        useCount++;
        return;
      }
    }
    const sysRes = (!auto.on && typeof TideWorldSystems !== 'undefined' && TideWorldSystems.onCityActUse)
      ? TideWorldSystems.onCityActUse(rec, { pts: pts, viaI3: viaI3 })
      : null;
    if(pts && !auto.on && typeof CITYPLAY!=='undefined' && !(sysRes && sysRes.skipLegacyAct)){
      CITYPLAY.act(rec);
      questTick('cityact',1);
    } else if (pts && !auto.on && sysRes && sysRes.skipLegacyAct){
      questTick('cityact',1);
    }
    const v = rec.variant.tint;
    if(rec.variant.effect)prank(rec);
    else switch (rec.type){
      case 'vending':
        spawnDebris(rec, 'can', v, 1, { vx: 0, vz: 0.6 });
        spawnDebris(rec, 'can', C.cream, 1, { vx: 0.2 });
        emit(rec, v, 10, 70, 'up');
        ring(rec, v, 0.2, 1.1, 0.35);
        cue(rec, 'can');
        say(rec, pts ? rec.label : rec.label + ' · 货道空了');
        break;
      case 'foodStall':
        spawnDebris(rec, 'food', v, 2, { vx: 0, vz: 0.5 });
        emit(rec, 0xffb45e, 14, 90, 'up');
        emit(rec, 0xf4efe4, 10, 50, 'up');
        ring(rec, v, 0.25, 1.2, 0.4);
        cue(rec, 'buy');
        say(rec, pts ? rec.label : rec.label + ' · 老板摆摆手');
        break;
      case 'trash':
        startAnim(rec, 'topple', 0.55, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        spawnDebris(rec, 'paper', C.paper, 6, { vx: 0, vz: 0.2 });
        spawnDebris(rec, 'pebble', 0x5a5040, 3, {});
        emit(rec, 0x9aa4a8, 12, 80);
        cue(rec, 'knock');
        say(rec, pts ? rec.label + ' · 纸片飞了' : rec.label + ' · 已经翻过了');
        break;
      case 'mailbox':
        spawnDebris(rec, 'paper', C.cream, 1, { vx: 0, vz: 0.8 });
        emit(rec, 0xffce8a, 8, 55, 'up');
        cue(rec, 'mail');
        say(rec, pts ? rec.label + ' · 寄给谁呢' : rec.label + ' · 邮筒塞满了');
        break;
      case 'parcel':
        spawnDebris(rec, 'box', 0xc8a06a, 1, { vx: 0.3, vz: 0.5 });
        emit(rec, 0xffb45e, 10, 65, 'up');
        startAnim(rec, 'open', 0.5, {});
        cue(rec, 'locker');
        say(rec, pts ? rec.label + ' · 小纸箱' : rec.label + ' · 柜门是空的');
        break;
      case 'bike':
        startAnim(rec, 'lean', 0.7, {});
        emit(rec, v, 8, 50, 'up');
        cue(rec, 'bike');
        say(rec, pts ? rec.label + ' · 车锁开了' : rec.label + ' · 车锁没反应');
        break;
      case 'hydrant':
        rec.parts.jet && (rec.parts.jet.visible = true);
        rec.parts.puddle && (rec.parts.puddle.visible = true);
        startAnim(rec, 'jet', rec.needsNpcRepair ? 16.0 : 5.4, {});
        emit(rec, 0xbfe8ff, 22, 150, 'jet');
        ring(rec, 0x6fd6ff, 0.3, 1.6, 0.5);
        cue(rec, 'water');
        say(rec, sysRes?.msg || (pts ? rec.label + ' · 水柱喷出来了' : rec.label + ' · 水还在流'));
        break;
      case 'cone':
        startAnim(rec, 'kick', 0.6, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        emit(rec, 0xff8a4a, 8, 80);
        cue(rec, 'knock');
        say(rec, pts ? rec.label + ' · 飞了' : rec.label + ' · 又踢了一脚');
        break;
      case 'phone':
        emit(rec, 0xffce8a, 8, 45, 'up');
        ring(rec, 0xffce8a, 0.2, 1.0, 0.4);
        cue(rec, 'phone');
        say(rec, pts ? rec.label + ' · 忙音' : rec.label + ' · 还是忙音');
        break;
      case 'atm':
        spawnDebris(rec, 'cash', 0x9cffb0, 4, { vx: 0, vz: 0.7 });
        emit(rec, 0x9cffb0, 10, 60, 'up');
        cue(rec, 'atm');
        say(rec, pts ? rec.label + ' · 吐钞了' : rec.label + ' · 余额不足');
        break;
      case 'piano':
        emit(rec, 0xffe6ae, 12, 55, 'up');
        spawnDebris(rec, 'paper', 0xffe6ae, 3, { vx: 0.2, vz: 0.3, life: 2.2 });
        ring(rec, 0xffce8a, 0.2, 1.6, 0.6);
        cue(rec, 'piano');
        say(rec, pts ? rec.label + ' · 街边独奏' : rec.label + ' · 琴键卡住了');
        break;
      case 'newsstand':
        spawnDebris(rec, 'paper', C.paper, 2, { vx: 0.2, vz: 0.4 });
        emit(rec, 0xffb45e, 8, 45, 'up');
        cue(rec, 'mail');
        say(rec, pts ? rec.label + ' · 油墨味' : rec.label + ' · 卖完了');
        break;
      case 'busStop':
        ring(rec, 0x9cc2ff, 0.2, 1.3, 0.5);
        emit(rec, 0x9cc2ff, 8, 40, 'up');
        cue(rec, 'bus');
        say(rec, pts ? rec.label + ' · 末班 23:40' : rec.label + ' · 末班已经走了');
        break;
      case 'manhole':
        startAnim(rec, 'cover', 3.2, {});
        emit(rec, 0x7dffb0, 16, 70, 'up');
        emit(rec, 0x6a7a70, 10, 40, 'up');
        cue(rec, 'manhole');
        say(rec, pts ? rec.label + ' · 下面一股潮气' : rec.label + ' · 下面太黑了');
        break;
      case 'barrier':
        startAnim(rec, 'nudge', 0.5, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        emit(rec, 0xd9742a, 8, 60);
        cue(rec, 'knock');
        say(rec, pts ? rec.label + ' · 挪开一条缝' : rec.label + ' · 纹丝不动');
        break;
      case 'coffeeCounter':
        spawnDebris(rec, 'can', C.cream, 1, { vx: 0.2, vz: 0.4 });
        emit(rec, 0xf4efe4, 10, 40, 'up');
        cue(rec, 'buy');
        say(rec, pts ? rec.label + ' · 烫手' : rec.label + ' · 咖啡机坏了');
        break;
      case 'newsRack':
        spawnDebris(rec, 'paper', C.paper, 2, { vx: 0.1, vz: 0.3 });
        cue(rec, 'mail');
        say(rec, pts ? rec.label + ' · 旧广告' : rec.label + ' · 都是过期的');
        break;
      case 'powerBank':
        emit(rec, 0x9cffb0, 8, 40, 'up');
        startAnim(rec, 'open', 0.6, {});
        cue(rec, 'power');
        say(rec, pts ? rec.label + ' · 满电' : rec.label + ' · 都被借走了');
        break;
      case 'doorButton':
        emit(rec, 0x9cffb0, 6, 30, 'up');
        ring(rec, 0x9cffb0, 0.1, 0.6, 0.35);
        cue(rec, 'door');
        say(rec, CITYGAME.openLobbyDoor() ? '大堂门已打开' : '大堂门已开着');
        break;
      case 'fireCabinet':
        startAnim(rec, 'open', 0.7, {});
        emit(rec, 0xff6b4a, 8, 40, 'up');
        cue(rec, 'locker');
        say(rec, pts ? rec.label + ' · 灭火器还在' : rec.label + ' · 只剩空架子');
        break;
      case 'elevatorButton':
        emit(rec, 0xffb45e, 6, 30, 'up');
        ring(rec, 0xffb45e, 0.1, 0.5, 0.3);
        cue(rec, 'door');
        if(CITYGAME.callLift(rec))UI3.toast('已呼梯 · 进入轿厢后按 E 选层');
        break;
      case 'plantPot':
        startAnim(rec, 'topple', 0.55, { dir: playerKnown && player.x < rec.px ? 1 : -1 });
        emit(rec, v, 12, 60);
        spawnDebris(rec, 'pebble', 0x5a4030, 4, {});
        if(rec.variant.shop)spawnDebris(rec,'petal',v,12,{height:1.12,spread:3});
        cue(rec, 'plant');
        say(rec, pts ? rec.label + ' · 土撒了' : rec.label + ' · 早就倒了');
        break;
      case 'deskBell':
        ring(rec, 0xffd27a, 0.1, 0.5, 0.35);
        emit(rec, 0xffd27a, 6, 30, 'up');
        cue(rec, 'bell');
        say(rec, pts ? rec.label + ' · 叮' : rec.label + ' · 铃声未落');
        break;
      case 'drawerUnit':
        startAnim(rec, 'slide', 1.6, {});
        spawnDebris(rec, 'paper', C.cream, 2, { vx: 0.1, vz: 0.2 });
        cue(rec, 'drawer');
        say(rec, pts ? rec.label + ' · 回形针' : rec.label + ' · 空的');
        break;
      case 'waterDispenser':
        emit(rec, 0x7fd6ff, 12, 50, 'jet');
        cue(rec, 'watercup');
        say(rec, pts ? rec.label + ' · 解渴' : rec.label + ' · 桶空了');
        break;
      case 'vendingIndoor':
        spawnDebris(rec, 'can', v, 1, { vx: 0, vz: 0.4 });
        emit(rec, v, 8, 45, 'up');
        cue(rec, 'can');
        say(rec, pts ? rec.label : rec.label + ' · 货道空了');
        break;
      default:
        emit(rec, v, 8, 45, 'up');
        cue(rec, 'buy');
        say(rec, sysRes?.msg || (pts ? rec.label : rec.label + ' · 没反应'));
    }
    if (sysRes && sysRes.msg && rec.type !== 'hydrant' && rec.variant.effect){
      say(rec, sysRes.msg);
    }
    /* I3 命中帧会自己发一次 G3.feed；只有 I3 缺席/被占用时才补一次，
       否则同一次交互会震两下、喷两批粒子。 */
    if (!viaI3){
      feed(rec, rec.def.show === 'npc' ? 'pounce' : rec.def.show === 'source' ? 'flip' : 'pickup', 0.45);
    }
    if (!pts) floatText(rec, '……', '#9cc2ff', 0.9);
    lastUsed = {
      id: rec.id, type: rec.type, label: rec.label, name: rec.name,
      indoor: !!rec.indoor, pts: pts, t: +now.toFixed(2)
    };
    useCount++;
  }

  /* =========================================================
     对象动画
     ========================================================= */
  function startAnim(rec, mode, dur, opts){
    opts = opts || {};
    rec.anim = {
      mode: mode, t: 0, dur: dur || 0.5, dir: opts.dir || 1,
      acc: 0, baseRot: rec.pivot ? rec.pivot.rotation.z : 0
    };
    if (mode === 'cover' && rec.parts && rec.parts.cover){
      rec.parts.coverBase = { x: rec.parts.cover.position.x, y: rec.parts.cover.position.y };
    }
  }

  function resetPivot(rec){
    if (!rec.pivot) return;
    rec.pivot.rotation.set(0, 0, 0);
    rec.pivot.position.set(0, 0, 0);
    rec.pivot.visible = true;
    window.CONTACT3?.syncFixture(rec);
  }

  function updateAnim(rec, dt){
    if (rec.toppled && !rec.anim && !rec.needsNpcRepair && rec.recoverAt && now >= rec.recoverAt){
      startAnim(rec, 'recover', 0.55, {});
      rec.toppled = false;
    }
    if (rec.respawnAt && !rec.needsNpcRepair && now >= rec.respawnAt){
      rec.respawnAt = 0;
      resetPivot(rec);
      emit(rec, 0xd9742a, 6, 30, 'up');
    }
    const a = rec.anim;
    if (!a) return;
    a.t += dt;
    const k = clamp(a.t / a.dur, 0, 1);
    if(a.mode==='rattle'){
      const shake=Math.sin(k*Math.PI*5)*(1-k);
      rec.pivot.rotation.z=shake*.115*a.dir;
      rec.pivot.position.y=Math.abs(shake)*.058;
      if(k>=1){resetPivot(rec);rec.anim=null;}
    }else if (a.mode === 'topple'){
      const e = easeOut(k);
      rec.pivot.rotation.z = a.dir * 1.28 * e;
      rec.pivot.position.y = 0.20 * e;
      if (k >= 1){ rec.toppled = true; rec.recoverAt = rec.needsNpcRepair ? 0 : now + 9.0; rec.anim = null; }
    } else if (a.mode === 'recover'){
      const e = smooth(k);
      rec.pivot.rotation.z = a.dir * 1.28 * (1 - e);
      rec.pivot.position.y = 0.20 * (1 - e);
      if (k >= 1){ resetPivot(rec); rec.anim = null; }
    } else if (a.mode === 'kick'){
      const e = k;
      rec.pivot.position.x = a.dir * 1.9 * e;
      rec.pivot.position.y = Math.sin(e * Math.PI) * 1.25;
      rec.pivot.rotation.x = e * 4.2;
      rec.pivot.rotation.z = a.dir * e * 1.2;
      if (k >= 1){
        rec.pivot.visible = false;
        rec.toppled = true;
        rec.respawnAt = rec.needsNpcRepair ? 0 : now + 4.2;
        rec.anim = null;
      }
    } else if (a.mode === 'lean'){
      rec.pivot.rotation.x = Math.sin(k * Math.PI) * 0.28;
      if (k >= 1){ resetPivot(rec); rec.anim = null; }
    } else if (a.mode === 'nudge'){
      rec.pivot.rotation.y = Math.sin(k * Math.PI) * 0.24 * a.dir;
      if (k >= 1){ resetPivot(rec); rec.anim = null; }
    } else if (a.mode === 'open'){
      const open = k < 0.25 ? k / 0.25 : (k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1);
      rec.pivot.rotation.y = 0.0;
      if (rec.parts && rec.parts.door) rec.parts.door.rotation.y = -open * 1.25;
      if (k >= 1){ rec.anim = null; }
    } else if (a.mode === 'slide'){
      const open = k < 0.18 ? k / 0.18 : (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
      if (rec.parts && rec.parts.drawer) rec.parts.drawer.position.z = open * 0.30;
      if (k >= 1){ rec.anim = null; }
    } else if (a.mode === 'cover'){
      const open = k < 0.22 ? k / 0.22 : (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1);
      const cv = rec.parts && rec.parts.cover;
      if (cv){
        const b = rec.parts.coverBase || { x: 0, y: 0.07 };
        cv.position.x = b.x + open * 0.62;
        cv.position.y = b.y + open * 0.03;
        cv.rotation.z = -open * 0.25;
      }
      if (rec.parts && rec.parts.ring) rec.parts.ring.material.opacity = 0.8 * open;
      if (k >= 1){
        if (cv){ cv.position.x = (rec.parts.coverBase || {}).x || 0; cv.position.y = (rec.parts.coverBase || {}).y || 0.07; cv.rotation.z = 0; }
        if (rec.parts && rec.parts.ring) rec.parts.ring.material.opacity = 0;
        rec.anim = null;
      }
    } else if (a.mode === 'jet'){
      a.acc += dt;
      if (a.acc > 0.14){
        a.acc = 0;
        emit(rec, 0xbfe8ff, 5, 90, 'jet');
      }
      if (rec.parts && rec.parts.jet){
        rec.parts.jet.rotation.z = Math.sin(now * 7) * 0.08;
      }
      if (k >= 1){
        if (rec.parts && rec.parts.jet) rec.parts.jet.visible = false;
        if (rec.parts && rec.parts.puddle) rec.parts.puddle.visible = true;
        rec.anim = null;
      }
    } else {
      if (k >= 1) rec.anim = null;
    }
    if(['topple','recover','kick','lean','nudge','rattle'].includes(a.mode))
      window.CONTACT3?.syncFixture(rec,a.mode==='topple'||a.mode==='recover');
  }

  /* 记录里的子件登记：柜门 / 抽屉在造型时补出来 */
  function registerMovingParts(rec, group){
    if (rec.type === 'drawerUnit'){
      const drawer = group.children.find(o => o.userData && o.userData.drawer);
      if (drawer) rec.parts.drawer = drawer;
    }
    if (rec.type === 'parcel' || rec.type === 'powerBank' || rec.type === 'fireCabinet'){
      rec.parts.door = null;
    }
  }

  /* =========================================================
     每帧
     ========================================================= */
  function setIndoorVisible(v){
    lastIndoor = !!v;
    if (root) root.visible = !lastIndoor;
    if (indoorRoot) indoorRoot.visible = lastIndoor;
  }

  let prevVisX = -1e9, prevVisY = -1e9, prevVisIndoor = null, prevVisLen = -1, pendingVisBuild = false;
  function updateVisibility(){
    if (indoor.group) indoor.group.visible = lastIndoor;
    if (playerKnown && !pendingVisBuild && prevVisIndoor === lastIndoor && prevVisLen === outdoorRecs.length &&
        Math.abs(player.x - prevVisX) < 12 && Math.abs(player.y - prevVisY) < 12){
      return;
    }
    const jumped = playerKnown && (Math.abs(player.x - prevVisX) > 320 || Math.abs(player.y - prevVisY) > 320);
    const firstBoot = prevVisX < -1e8 || jumped;
    prevVisX = playerKnown ? player.x : -1e9;
    prevVisY = playerKnown ? player.y : -1e9;
    prevVisIndoor = lastIndoor;
    prevVisLen = outdoorRecs.length;
    pendingVisBuild = false;
    const maxD = VIEW_TILES * TILE, maxD2 = maxD * maxD;
    let builtThisFrame = 0;
    for (let i = 0; i < outdoorRecs.length; i++){
      const rec = outdoorRecs[i];
      const dx = player.x - rec.px, dy = player.y - rec.py;
      const inRange = playerKnown && !lastIndoor && (dx * dx + dy * dy < maxD2);
      if (!rec.group && inRange){
        if (firstBoot || builtThisFrame < 1){
          buildRec(rec, root);
          builtThisFrame++;
        } else {
          pendingVisBuild = true;
          continue;
        }
      }
      if (!rec.group) continue;
      if (rec._hidden || rec.broken){ rec.group.visible = false; continue; }
      if (!playerKnown){ rec.group.visible = !lastIndoor; continue; }
      rec.group.visible = inRange;
    }
  }

  function updateInteractions(dt){
    /* I3 缺席时的本地命中帧 */
    for (let i = pending.length - 1; i >= 0; i--){
      const p = pending[i];
      p.t += dt;
      if (p.t >= p.impact){
        pending.splice(i, 1);
        if (p.rec && p.rec.token === p.token && !p.rec.committed){
          p.rec.committed = true;
          commitUse(p.rec, false);
        }
      }
      if (p.t > 1.2) pending.splice(i, 1);
    }
    for (const rec of outdoorRecs) updateAnim(rec, dt);
    for (const rec of indoor.recs) updateAnim(rec, dt);
    if (pending.length > 32) pending.splice(0, pending.length - 32);
  }

  /* 调试自动触发全部：preview 按钮用，不影响正式玩法 */
  const auto = { on: false, t: 0, gap: 0.62, idx: 0, list: [] };
  function autoStep(dt){
    if (!auto.on) return;
    auto.t -= dt;
    if (auto.t > 0) return;
    auto.t = auto.gap;
    while (auto.idx < auto.list.length){
      const rec = auto.list[auto.idx++];
      if (!rec || !rec.__act) continue;
      if (now - rec.lastUse < COOLDOWN) continue;
      if (i3Busy()){ auto.idx--; return; }
      player = { x: rec.px, y: rec.py + 24 };
      playerKnown = true;
      if (startUse(rec, true)) return;
    }
    auto.on = false;
  }

  api.init = function(sc, ct, opts){
    scene = sc || scene;
    city = ct || (typeof CITY3D !== 'undefined' ? CITY3D : city);
    if (!scene) return api;
    materials();
    if (!root){
      root = new THREE.Group();
      root.name = 'cityact:outdoor';
      root.visible = true;
      scene.add(root);
    } else if (!root.parent){
      scene.add(root);
    }
    if (!indoorRoot){
      indoorRoot = new THREE.Group();
      indoorRoot.name = 'cityact:indoor';
      indoorRoot.visible = false;
      scene.add(indoorRoot);
    } else if (!indoorRoot.parent){
      scene.add(indoorRoot);
    }
    ownParticles();
    if (!opts || !opts.preview) ensureOutdoor();
    return api;
  };

  api.nearFixtures=function(x,z,r,inside=false){
    const out=[];
    for(const rec of inside?indoor.recs:outdoorRecs){
      if(!rec.broken && !rec._hidden && Math.hypot(x-rec.px/TILE,z-rec.py/TILE)<r+.28)out.push(rec);
    }
    return out;
  };
  api.hitStreet = function(x,z,r,hit){
    for(const rec of outdoorRecs){
      if(rec.broken || !rec.group || Math.hypot(x-rec.px/40,z-rec.py/40)>r+.58)continue;
      hit(rec);
      rec.group.visible=false;rec.anim=null;
    }
  };

  let nearWinX = -1e9, nearWinY = -1e9, nearWinLen = -1;
  const nearWinTargets = [];
  api.pushNearbyOutdoor = function(px, py, range, out){
    if (lastIndoor) return out;
    ensureOutdoor();
    if (nearWinLen !== outdoorTargets.length || Math.abs(px - nearWinX) > 64 || Math.abs(py - nearWinY) > 64){
      nearWinX = px; nearWinY = py; nearWinLen = outdoorTargets.length;
      nearWinTargets.length = 0;
      const pad = range + 96;
      for (let i = 0; i < outdoorTargets.length; i++){
        const t = outdoorTargets[i];
        if (Math.abs(t.x - px) < pad && Math.abs(t.y - py) < pad) nearWinTargets.push(t);
      }
    }
    for (let i = 0; i < nearWinTargets.length; i++){
      const t = nearWinTargets[i];
      if (!t.ref.broken && Math.abs(t.x - px) < range && Math.abs(t.y - py) < range) out.push(t);
    }
    return out;
  };

  api.prewarm = function(px, py, extraTiles = 24){
    ensureOutdoor();
    if (!root || !Number.isFinite(px) || !Number.isFinite(py)) return 0;
    const maxD = (VIEW_TILES + extraTiles) * TILE, maxD2 = maxD * maxD;
    let built = 0;
    for (let i = 0; i < outdoorRecs.length; i++){
      const rec = outdoorRecs[i];
      if (rec.group) continue;
      const dx = px - rec.px, dy = py - rec.py;
      if (dx * dx + dy * dy <= maxD2){
        buildRec(rec, root);
        built++;
      }
    }
    prevVisX = -1e9;
    return built;
  };

  api.listOutdoor = function(){
    if (lastIndoor) return [];
    ensureOutdoor();
    return outdoorTargets.filter(t=>!t.ref.broken);
  };

  api.listIndoor = function(plan){
    if (!plan) return [];
    ensureIndoor(plan);
    return indoor.targets.filter(t=>!t.ref.broken);
  };

  api.isTarget = function(t){
    return !!(t && t.kind === 'cityact' && t.ref && t.ref.__act);
  };

  api.use = function(t){
    if (!api.isTarget(t) || t.ref.broken) return false;
    return startUse(t.ref, false);
  };

  api.update = function(dt, state){
    dt = Math.min(0.05, Math.max(0, num(dt, 0.016)));
    now += dt;
    if (state){
      if (state.player && isFinite(state.player.x) && isFinite(state.player.y)){
        player = { x: state.player.x, y: state.player.y };
        playerKnown = true;
      }
      const ind = state.indoor != null ? !!state.indoor : (typeof G !== 'undefined' && G && G.inBuilding ? true : false);
      if (ind !== lastIndoor) setIndoorVisible(ind);
    } else if (typeof G !== 'undefined' && G && G.inBuilding){
      if (!lastIndoor) setIndoorVisible(true);
    }
    autoStep(dt);
    updateInteractions(dt);
    updateDebris(dt);
    updateOwnParticles(dt);
    updateVisibility();
  };

  api.catalog = function(){
    const map = def => ({
      type: def.type, name: def.name, indoor: IN_TYPES.indexOf(def) >= 0,
      show: def.show, pts: def.pts || 0, stamina: def.stamina || 0,
      variants: def.variants.map(v => ({ key: v.key, label: v.label, hint: v.hint, tint: v.tint }))
    });
    return OUT_TYPES.map(map).concat(IN_TYPES.map(map));
  };

  api.state = function(){
    const total = outdoorRecs.length + indoor.recs.length;
    return {
      outdoor: outdoorRecs.length,
      indoor: indoor.recs.length,
      counts: { outdoor: outdoorRecs.length, indoor: indoor.recs.length, total: total },
      byKind: Object.assign({}, byKind, (function(){
        const m = {};
        for (const r of outdoorRecs) m[r.type] = (m[r.type] || 0) + 1;
        return m;
      })()),
      byIndoorKind: indoor.recs.reduce((m, r) => { m[r.type] = (m[r.type] || 0) + 1; return m; }, {}),
      lastUsed: lastUsed ? Object.assign({}, lastUsed) : null,
      lastFeedback: lastFeedback,
      uses: useCount,
      cooldown: COOLDOWN,
      version: VERSION,
      indoorKey: indoor.key,
      indoorLevel: indoor.level,
      player: playerKnown ? { x: player.x, y: player.y } : null
    };
  };

  /* =========================================================
     验收 / 预览辅助（正式玩法不调用）
     ========================================================= */
  function nodeVisible(o){
    let p = o;
    while (p){ if (p.visible === false) return false; p = p.parent; }
    return true;
  }
  api.stats = function(){
    let meshes = 0, visible = 0, tris = 0, visibleTris = 0, lights = 0;
    const groups = [root, indoorRoot];
    for (const g of groups){
      if (!g) continue;
      const on = nodeVisible(g);
      g.traverse(o => {
        if (o.isPointLight) lights++;
        if (!o.isMesh || !o.geometry) return;
        meshes++;
        const geo = o.geometry;
        const n = (geo.index ? geo.index.count : (geo.attributes.position ? geo.attributes.position.count : 0)) / 3;
        tris += n;
        if (on && nodeVisible(o)){ visible++; visibleTris += n; }
      });
    }
    return { meshes: meshes, visibleMeshes: visible, triangles: Math.round(tris),
      visibleTriangles: Math.round(visibleTris), pointLights: lights };
  };

  api.cancel = function(){
    try { if (typeof I3 !== 'undefined' && I3 && I3.cancel) I3.cancel(); } catch (e){}
    pending.length = 0;
    return true;
  };

  api.reset = function(){
    roomRewards.clear();
    for (const rec of outdoorRecs.concat(indoor.recs)){
      rec.lastUse = -99; rec.nextRewardAt = -99; rec.committed = false;
      rec.anim = null; rec.toppled = false; rec.recoverAt = 0; rec.respawnAt = 0;
      rec.needsNpcRepair = false; rec.shorted = false; rec.flooding = false;
      rec.sprinklered = false; rec.cashDrained = false; rec.bashed = false;
      rec.obstacleId = null; rec.repairTask = null;
      if (rec.parts){
        if (rec.parts.jet) rec.parts.jet.visible = false;
        if (rec.parts.puddle) rec.parts.puddle.visible = false;
        if (rec.parts.ring) rec.parts.ring.material.opacity = 0;
        if (rec.parts.cover && rec.parts.coverBase){
          rec.parts.cover.position.x = rec.parts.coverBase.x;
          rec.parts.cover.position.y = rec.parts.coverBase.y;
          rec.parts.cover.rotation.z = 0;
        }
        if (rec.parts.door) rec.parts.door.rotation.y = 0;
        if (rec.parts.drawer) rec.parts.drawer.position.z = 0;
      }
      if (rec.pivot)resetPivot(rec);
    }
    pending.length = 0; auto.on = false;
    lastUsed = null; lastFeedback = ''; useCount = 0;
    clearDebris(); clearParticles();
    return true;
  };
  api.outdoorRecs = function(){ ensureOutdoor(); return outdoorRecs; };
  api.indoorRecs = function(){ return indoor.recs; };
  api.toppleRec = function(rec, dir){
    if (!rec || rec.broken || rec.toppled) return false;
    rec.needsNpcRepair = true;
    startAnim(rec, 'topple', 0.52, { dir: dir || 1 });
    return true;
  };
  api.restoreRec = function(rec){
    if (!rec) return false;
    rec.needsNpcRepair = false; rec.shorted = false; rec.flooding = false;
    rec.sprinklered = false; rec.cashDrained = false; rec.bashed = false;
    rec.respawnAt = 0; rec.recoverAt = 0; rec.nextRewardAt = now + 2;
    if (rec.parts){
      if (rec.parts.jet) rec.parts.jet.visible = false;
      if (rec.parts.puddle) rec.parts.puddle.visible = false;
    }
    if (rec.toppled && rec.pivot){
      rec.toppled = false;
      if (!rec.pivot.visible){ resetPivot(rec); }
      else startAnim(rec, 'recover', 0.55, { dir: rec.anim?.dir || 1 });
    } else if (rec.pivot){
      resetPivot(rec);
    }
    return true;
  };
  api.emitFx = function(rec, color, count, power, kind){ emit(rec, color, count, power, kind); };

  api.debugPlan = function(){
    const list = planOutdoor();
    const byDistrict = {}, byType = {};
    for (const c of list){
      byDistrict[c.district] = (byDistrict[c.district] || 0) + 1;
      byType[c.type] = (byType[c.type] || 0) + 1;
    }
    return {
      count: list.length,
      districts: (city && city.districts) ? city.districts.length : 0,
      byDistrict: byDistrict,
      byType: byType,
      items: list.map(c => ({ type: c.type, district: c.district, x: c.x, y: c.y }))
    };
  };

  api.debugSpawnAll = function(opts){
    opts = opts || {};
    const cols = opts.cols || 5;
    const gap = opts.gap || 3.0;
    const x0 = (opts.x != null ? opts.x : 40) * TILE;
    const y0 = (opts.y != null ? opts.y : 40) * TILE;
    if (!scene) return 0;
    if (!root){
      root = new THREE.Group();
      root.name = 'cityact:outdoor';
      scene.add(root);
    }
    for (const rec of outdoorRecs) disposeGroup(rec.group);
    outdoorRecs = []; outdoorTargets = []; byKind = {};
    const seq = [
      ['vending', 0], ['vending', 1], ['vending', 2], ['foodStall', 0],
      ['foodStall', 1], ['foodStall', 2], ['foodStall', 3], ['trash', 0],
      ['mailbox', 0], ['parcel', 0], ['bike', 0], ['hydrant', 0],
      ['cone', 0], ['phone', 0], ['atm', 0], ['piano', 0],
      ['newsstand', 0], ['busStop', 0], ['manhole', 0], ['barrier', 0]
    ];
    for (let i = 0; i < seq.length; i++){
      const def = TYPE_BY_KEY[seq[i][0]];
      const variant = def.variants[seq[i][1] % def.variants.length];
      const cx = i % cols, cy = Math.floor(i / cols);
      const px = x0 + cx * gap * TILE;
      const py = y0 + cy * gap * TILE;
      const rec = makeRec(seq[i][0], variant, px, py, 0, 0, false, 'debug');
      buildRec(rec, root);
      outdoorRecs.push(rec);
      outdoorTargets.push(rec.target);
      recById.set(rec.id, rec);
      byKind[rec.type] = (byKind[rec.type] || 0) + 1;
    }
    outdoorBuilt = true;
    return outdoorRecs.length;
  };

  api._indoorCells = indoorCells;
  api.debugIndoor = function(plan){
    if (!plan) return 0;
    ensureIndoor(plan);
    return indoor.recs.length;
  };

  api.debugAuto = function(gap, which){
    ensureOutdoor();
    auto.list = (which === 'indoor' ? indoor.recs : which === 'outdoor' ? outdoorRecs : outdoorRecs.concat(indoor.recs)).slice();
    auto.idx = 0;
    auto.t = 0;
    auto.gap = gap || 0.62;
    auto.on = auto.list.length > 0;
    return auto.list.length;
  };
  api.debugStop = function(){ auto.on = false; return true; };
  api.debugHide = function(id, hidden){
    const rec = recById.get(id);
    if (!rec) return false;
    rec._hidden = !!hidden;
    if (rec.group) rec.group.visible = !rec._hidden && !rec.broken;
    return true;
  };
  api.debugAutoState = function(){
    return { on: auto.on, idx: auto.idx, total: auto.list.length };
  };
  api.debugRecs = function(which){
    const list = which === 'indoor' ? indoor.recs : outdoorRecs;
    return list.map(r => ({
      id: r.id, type: r.type, name: r.name, label: r.label, hint: r.hint,
      x: r.px, y: r.py, px: r.px, py: r.py, baseY: r.baseY,
      variant: r.variant.key, indoor: !!r.indoor
    }));
  };
  api.debugClear = function(){
    for (const rec of outdoorRecs) disposeGroup(rec.group);
    outdoorRecs = []; outdoorTargets = []; byKind = {};
    if (indoor.group) disposeGroup(indoor.group);
    indoor.group = null; indoor.key = null; indoor.recs = []; indoor.targets = [];
    clearDebris(); clearParticles(); pending.length = 0; auto.on = false;
    return true;
  };
  api.debugUse = function(index, which){
    const list = which === 'indoor' ? indoor.recs : outdoorRecs;
    const rec = list[index | 0];
    if (!rec) return false;
    player = { x: rec.px, y: rec.py + 20 };
    playerKnown = true;
    return startUse(rec, true);
  };
  api.debugUseAll = function(){
    ensureOutdoor();
    for (const rec of outdoorRecs.concat(indoor.recs)) startUse(rec, true);
    return true;
  };

  return api;
})();

if (typeof window !== 'undefined') window.CITYACT = CITYACT;
