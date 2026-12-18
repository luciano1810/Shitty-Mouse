// 阶段一核心底座：全城真实交互原型、元素物理连锁（水/电/粉尘/油/刚体）与 NPC 收拾/维修/抢钱/疏散 AI。
// 严格按真实比例触发：小件造成局部狼藉与滑倒，水+电/粉尘+火/消防喷淋才引发高额与大范围连锁。
const TideWorldSystems = (() => {
  'use strict';

  const T = typeof TILE !== 'undefined' ? TILE : 40;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => (typeof G !== 'undefined' && G ? G.t || 0 : 0);
  const currentScope = () => (typeof WRECK3 !== 'undefined' && WRECK3.layer ? WRECK3.layer() : 'street');
  const currentBase = () => {
    if (typeof G !== 'undefined' && G.inBuilding && typeof CITYGAME !== 'undefined' && CITYGAME.floorBaseY) {
      return CITYGAME.floorBaseY() || 0;
    }
    if (typeof G !== 'undefined' && G.floor === 1 && typeof FLOOR1_Y !== 'undefined') return FLOOR1_Y;
    return (typeof CITYGAME !== 'undefined' && CITYGAME.groundYAt && typeof rat !== 'undefined')
      ? (CITYGAME.groundYAt(rat.x, rat.y) || 0) : 0;
  };
  const tell = (x, y, s, col = '#ffe192', sz = 14) => {
    if (typeof addText === 'function' && typeof rat !== 'undefined' && Math.hypot(x - rat.x, y - rat.y) < 26 * T) {
      addText(x, y - 32, s, col, sz);
    }
  };
  const sfxAt = (id, x, y, gain = 0.56) => {
    try { if (typeof AU !== 'undefined' && AU.playEvent) AU.playEvent(id, { x, y, gain }); } catch (_) {}
  };

  // 可调预算：配合阶段二实机压测调参
  const BUDGET = {
    maxSpawnedLoose: 20,
    maxRepairTasks: 24,
    maxCashPiles: 10,
    maxAttractZones: 8,
    looseReclaimDist: 44
  };

  // 状态容器（新局 reset 清空）
  let runOwner = null;
  const repairTasks = [];      // { id, rec, x, y, wx, wz, base, scope, kind, label, claimer, progress, dur, born }
  const cashPiles = [];        // { id, x, y, wx, wz, base, scope, life, maxLife, mesh, bills, grabbers }
  const attractZones = [];     // { id, x, y, wx, wz, scope, kind, life, r, label }
  const evacScopes = new Map();// scope -> untilTime
  const spawnedLooseKeys = []; // { key, obj, scope, born }
  const dashHitCooldown = new WeakMap();
  let fxRoot = null;
  let lastSolidSync = -9;
  let seq = 1;

  // 全部 57 种商店操作台 + 室外/室内物件的真实系统映射（保留全部丰富外观，底层接入真实机制）
  const ACTIVITY_PROFILE = {
    // 水源类
    brew:      { proto: 'water', scale: 'small',  food: null,     label: '滚烫茶水洒了一地', claim: 220 },
    spray:     { proto: 'water', scale: 'medium', food: null,     label: '喷雾管爆裂！地面全湿了', claim: 460 },
    chill:     { proto: 'water', scale: 'medium', food: 'ice',    label: '冷风机化冰溢水', claim: 680 },
    // 粉尘类（面粉/茶末等有机粉尘可被明火或辣椒屎20%概率闪燃；粉笔/陶土/化石不可燃）
    flour:     { proto: 'dust',  scale: 'medium', food: 'rice',   label: '面粉腾空！遇明火极易闪燃', claim: 360, color: 0xfff3dc, flammable: true },
    knead:     { proto: 'dust',  scale: 'medium', food: 'rice',   label: '面粉堆炸开一片白雾！', claim: 320, color: 0xfae7c0, flammable: true },
    mill:      { proto: 'dust',  scale: 'small',  food: null,     label: '茶末扬起一片粉尘', claim: 260, color: 0x9cd498, flammable: true },
    chalk:     { proto: 'dust',  scale: 'small',  food: null,     label: '粉笔灰弥漫整个教室', claim: 120, color: 0xd9f0e8, flammable: false },
    clay:      { proto: 'dust',  scale: 'small',  food: null,     label: '陶土罐碎成满地泥粉', claim: 340, color: 0xc28a64, flammable: false },
    fossil:    { proto: 'dust',  scale: 'small',  food: null,     label: '化石展台扬起千年灰尘', claim: 1800, color: 0xd8c399, flammable: false },
    // 食用油/汤水/糖浆仅超滑不可燃；仅松节油颜料/化学溶剂属于易燃液
    boil:      { proto: 'oil',   scale: 'medium', food: 'chili',  label: '火锅红油泼了一地！超级打滑！', claim: 780, flammable: false },
    grill:     { proto: 'oil',   scale: 'medium', food: 'fish',   label: '煎台热油四溅！烤鱼飞了出来', claim: 620, flammable: false },
    noodles:   { proto: 'oil',   scale: 'small',  food: 'rice',   label: '滚烫面汤洒了一地', claim: 240, flammable: false },
    syrup:     { proto: 'oil',   scale: 'small',  food: 'rainbow',label: '糖浆瓶碎了一地，黏滑无比', claim: 360, flammable: false },
    paint:     { proto: 'oil',   scale: 'small',  food: null,     label: '松节油颜料泼了一地', claim: 540, flammable: true },
    sample:    { proto: 'oil',   scale: 'medium', food: 'glow',   label: '化学样品瓶摔碎！易燃溶剂外泄', claim: 1200, flammable: true },
    // 电器/屏幕/机台类（普通E乱操作，泼水/拉稀屎/重撞短路漏电）
    count:     { proto: 'cash',  scale: 'medium', food: null,     label: '点钞机疯转！钞票漫天飞舞！', claim: 1600 },
    reboot:    { proto: 'electric', scale: 'medium', food: null,  label: '控制台被踩乱！屏幕冒烟短路', claim: 2400 },
    test:      { proto: 'electric', scale: 'small',  food: null,  label: '检测仪过载冒火花', claim: 1400 },
    pulse:     { proto: 'electric', scale: 'small',  food: null,  label: '心率仪狂飙警报！', claim: 680 },
    sport:     { proto: 'electric', scale: 'small',  food: null,  label: '计时器疯响短路', claim: 420 },
    scan:      { proto: 'electric', scale: 'small',  food: null,  label: '扫码枪死机狂响', claim: 380 },
    checkin:   { proto: 'electric', scale: 'small',  food: null,  label: '登记终端蓝屏重启', claim: 650 },
    drill:     { proto: 'electric', scale: 'medium', food: null,  label: '台钻空转飙火花！', claim: 920 },
    project:   { proto: 'electric', scale: 'small',  food: null,  label: '放映机卡带冒烟', claim: 1200 },
    print:     { proto: 'paper_elec', scale: 'small', food: null, label: '彩印机疯吐废纸卡纸！', claim: 420 },
    copy:      { proto: 'paper_elec', scale: 'small', food: null, label: '复印机狂吐十六份鼠臀特写！', claim: 880 },
    receipt:   { proto: 'paper_elec', scale: 'small', food: null, label: '收银小票像瀑布一样狂喷！', claim: 320 },
    ticket:    { proto: 'paper_elec', scale: 'small', food: null, label: '取票机狂吐三百张排队号！', claim: 340 },
    report:    { proto: 'paper_elec', scale: 'small', food: null, label: '报告机把体检单全撕碎了！', claim: 520 },
    key:       { proto: 'paper_elec', scale: 'small', food: null, label: '房卡像扑克一样飞满大堂！', claim: 480 },
    // 强风类（真正吹散污迹/粉尘/推开猫与纸片）
    fan:       { proto: 'gust',  scale: 'medium', food: null,     label: '通风机呼啸！把附近污物和粉尘全吹飞了', claim: 340 },
    air:       { proto: 'gust',  scale: 'medium', food: null,     label: '高压气泵拔管！气浪掀翻四周', claim: 420 },
    // 声光聚众/警报类
    listen:    { proto: 'crowd', scale: 'small',  food: null,     label: '电唱机魔音贯耳！猫和路人都凑过来了', claim: 360 },
    record:    { proto: 'crowd', scale: 'medium', food: null,     label: '对着麦克风一声尖叫！全场广播回荡', claim: 620 },
    bell:      { proto: 'alarm', scale: 'medium', food: null,     label: '电铃狂响！整层楼乱成一锅粥', claim: 480 },
    // 真实食材供给类
    steam:     { proto: 'food',  scale: 'small',  food: 'rice',   label: '蒸笼盖掀飞！热包子滚了出来', claim: 180 },
    bake:      { proto: 'food',  scale: 'small',  food: 'cheese', label: '烤炉飘香！奶酪面包滚落在地', claim: 220 },
    bag:       { proto: 'food',  scale: 'small',  food: 'banana', label: '零食袋咬穿！香甜果干撒一地', claim: 160 },
    shave:     { proto: 'food',  scale: 'small',  food: 'ice',    label: '刨冰机喷出一堆碎冰和甜筒', claim: 240 },
    grind:     { proto: 'food',  scale: 'small',  food: 'coffee', label: '磨豆机掀翻！咖啡豆滚满地板', claim: 280 },
    coffee:    { proto: 'food',  scale: 'small',  food: 'coffee', label: '手冲壶打翻！热咖啡香气四溢', claim: 260 },
    // 物理推倒/真刚体掉落类
    catalog:   { proto: 'knock', scale: 'small',  loose: 'carton', label: '目录抽屉翻倒！档案盒滚了一地', claim: 340 },
    stamp:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '红印泥打翻！踩一脚全是红印', claim: 180 },
    vinyl:     { proto: 'knock', scale: 'small',  loose: 'carton', label: '唱片箱翻倒！黑胶滑得像冰面', claim: 680 },
    wrap:      { proto: 'knock', scale: 'small',  loose: 'bucket', label: '花束与花桶撞翻！水撒一地', claim: 320 },
    weigh:     { proto: 'knock', scale: 'small',  loose: 'apple',  label: '台秤踩翻！水果滚得满地都是', claim: 260, food: 'banana' },
    measure:   { proto: 'knock', scale: 'small',  loose: 'can',    label: '卷尺弹飞打到货架！', claim: 160 },
    sew:       { proto: 'knock', scale: 'small',  loose: 'can',    label: '缝纫机线轴乱缠一团！', claim: 420 },
    chop:      { proto: 'knock', scale: 'small',  loose: 'bucket', label: '菜盆踩翻！菜叶与食材滚满地', claim: 280, food: 'chili' },
    books:     { proto: 'knock', scale: 'small',  loose: 'carton', label: '作业架撞倒！书本砸了一地', claim: 240 },
    blocks:    { proto: 'knock', scale: 'small',  loose: 'carton', label: '建筑模型台彻底塌了！', claim: 960 },
    frame:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '画架翻倒，颜料瓶滚落', claim: 680 },
    gauze:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '纱布架与药瓶撞翻一地！', claim: 480, food: 'glow' },
    tray:      { proto: 'knock', scale: 'small',  loose: 'can',    label: '餐盘架撞翻！叮当响彻全厅', claim: 320 },
    exhibit:   { proto: 'knock', scale: 'medium', loose: 'crate',  label: '展柜撞歪！珍贵船模滚落', claim: 2400 },
    scope:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '显微镜切片摔碎！荧光样本漏出', claim: 1400, food: 'glow' },
    view:      { proto: 'knock', scale: 'small',  loose: 'can',    label: '观景望远镜被撞歪了', claim: 680 }
  };

  // 按区与摊位变体匹配真实 12 种食材
  function foodForCityAct(rec) {
    const t = rec.type, k = rec.variant?.key || '';
    if (t === 'activity') return ACTIVITY_PROFILE[k]?.food || null;
    if (t === 'vending' || t === 'vendingIndoor') {
      if (k === 'soda') return 'soda';
      if (k === 'snack') return Math.random() < 0.5 ? 'banana' : 'rainbow';
      if (k === 'umbrella') return null;
      return Math.random() < 0.5 ? 'soda' : 'milk';
    }
    if (t === 'foodStall') {
      if (k === 'skewer') return 'chili';
      if (k === 'pancake') return Math.random() < 0.5 ? 'rice' : 'cheese';
      if (k === 'coffee') return 'coffee';
      if (k === 'seafood') return 'fish';
      const d = typeof CITY3D !== 'undefined' && CITY3D.districtAt ? CITY3D.districtAt(rec.px / T, rec.py / T)?.id : '';
      if (d === 'waterfront' || d === 'cape-village' || d === 'sail-quay') return 'fish';
      if (d === 'commercial' || d === 'oldtown') return Math.random() < 0.45 ? 'durian' : 'chili';
      return 'cheese';
    }
    if (t === 'coffeeCounter') return 'coffee';
    if (t === 'trash') return Math.random() < 0.35 ? 'durian' : (Math.random() < 0.5 ? 'fish' : 'milk');
    if (t === 'parcel') return Math.random() < 0.4 ? 'cheese' : (Math.random() < 0.5 ? 'rainbow' : 'banana');
    if (t === 'drawerUnit') return Math.random() < 0.45 ? 'coffee' : 'cheese';
    return null;
  }

  function isElectricalRec(rec) {
    if (!rec) return false;
    if (['atm', 'vending', 'vendingIndoor', 'powerBank', 'coffeeCounter', 'phone'].includes(rec.type)) return true;
    if (rec.type === 'activity') {
      const p = ACTIVITY_PROFILE[rec.variant?.key || '']?.proto;
      return p === 'electric' || p === 'paper_elec' || p === 'cash';
    }
    return false;
  }

  function ensureFxRoot() {
    if (fxRoot || typeof R3 === 'undefined' || !R3.scene) return;
    fxRoot = new THREE.Group();
    fxRoot.name = '潮湾世界交互特效';
    R3.scene.add(fxRoot);
  }

  function syncRun() {
    const owner = typeof G !== 'undefined' ? G.pursuit : null;
    if (owner && owner !== runOwner) {
      reset();
      runOwner = owner;
    }
  }

  function reset() {
    repairTasks.length = 0;
    for (const c of cashPiles) if (c.mesh && fxRoot) fxRoot.remove(c.mesh);
    cashPiles.length = 0;
    attractZones.length = 0;
    evacScopes.clear();
    spawnedLooseKeys.length = 0;
    if (fxRoot) {
      while (fxRoot.children.length) fxRoot.remove(fxRoot.children[0]);
      if (typeof R3 !== 'undefined' && R3.scene) R3.scene.remove(fxRoot);
      fxRoot = null;
    }
    runOwner = typeof G !== 'undefined' ? G.pursuit : null;
  }

  function dropRealFood(x, y, type, count = 1) {
    if (!type || !Array.isArray(G.foods) || typeof FOOD === 'undefined' || !FOOD[type]) return 0;
    let added = 0;
    for (let i = 0; i < count && G.foods.length < 96; i++) {
      const a = (typeof rat !== 'undefined' ? Math.atan2(rat.y - y, rat.x - x) : 0) + (i - (count - 1) / 2) * 0.65;
      let fx = x + Math.cos(a) * (28 + i * 9);
      let fy = y + Math.sin(a) * (28 + i * 9);
      if (typeof isBlockedAt === 'function' && isBlockedAt(fx, fy, 10)) {
        fx = typeof rat !== 'undefined' ? rat.x : x;
        fy = typeof rat !== 'undefined' ? rat.y : y;
      }
      G.foods.push({
        x: fx, y: fy, type, floor: G.floor || 0,
        born: 0, pop: 0, seed: Math.random() * Math.PI * 2
      });
      added++;
    }
    return added;
  }

  // 生成真正的 Jolt 物理刚体，受流式上限管控并自动回收远处未动刚体
  function spawnLoose(kind, wx, baseY, wz, scope, count = 1, scatterSpeed = 2.4) {
    if (typeof TideDynamics === 'undefined' || !TideDynamics.spawn) return [];
    const out = [];
    // 超出预算时先回收最老且离玩家较远的生成物
    while (spawnedLooseKeys.length >= BUDGET.maxSpawnedLoose) {
      const oldest = spawnedLooseKeys.shift();
      if (oldest?.obj && !oldest.obj.broken && TideDynamics.destroy) {
        try { TideDynamics.destroy(oldest.obj); } catch (_) {}
      }
    }
    for (let i = 0; i < count; i++) {
      let sx = null, sz = null;
      const baseA = (typeof rat !== 'undefined' ? Math.atan2(rat.y / T - wz, rat.x / T - wx) : 0) + i * 1.1;
      for (const off of [0, 0.7, -0.7, 1.5, -1.5, Math.PI]) {
        const a = baseA + off;
        const r = 0.35 + i * 0.16;
        const tx = wx + Math.cos(a) * r;
        const tz = wz + Math.sin(a) * r;
        if (!(typeof isBlockedAt === 'function' && isBlockedAt(tx * T, tz * T, 10))) {
          sx = tx; sz = tz; break;
        }
      }
      if (sx == null && typeof rat !== 'undefined') { sx = rat.x / T; sz = rat.y / T; }
      if (sx == null) continue;
      const a = Math.atan2(sz - wz, sx - wx) || (i * 2.1);
      const key = 'ws/' + (++seq) + '/' + kind;
      const obj = TideDynamics.spawn(key, kind, sx, baseY + 0.08 + i * 0.05, sz, scope, baseY);
      if (!obj) continue;
      if (TideDynamics.impulse) {
        TideDynamics.impulse(obj, Math.cos(a) * scatterSpeed, 1.35 + Math.random() * 1.1, Math.sin(a) * scatterSpeed, 4.5, true, false);
      }
      spawnedLooseKeys.push({ key, obj, scope, born: now() });
      out.push(obj);
    }
    return out;
  }

  function bookClaim(key, fallbackPrice, label, rec, wx, baseY, wz, scope) {
    if (typeof bookIncident !== 'function') return '';
    const at = { x: wx, z: wz, base: baseY, scope };
    const cause = typeof Evidence !== 'undefined' && Evidence.begin
      ? Evidence.begin('impact', label || rec?.name || '设施破坏', rec || at, at) : null;
    const runBook = () => bookIncident(key, fallbackPrice, null, { at, asset: rec });
    return cause && typeof Evidence !== 'undefined' && Evidence.within
      ? Evidence.within(cause, runBook) : runBook();
  }

  // 注册一个需要真实 NPC 前来扶正/清扫/关阀/抢修的任务
  function queueRepair(rec, kind, label, dur = 3.6) {
    if (!rec) return null;
    const existing = repairTasks.find(t => t.rec === rec);
    if (existing) {
      existing.kind = kind;
      existing.label = label;
      existing.progress = 0;
      return existing;
    }
    if (repairTasks.length >= BUDGET.maxRepairTasks) {
      const old = repairTasks.shift();
      if (old?.rec && typeof CITYACT !== 'undefined' && CITYACT.restoreRec) CITYACT.restoreRec(old.rec);
      if (old?.rec?.obstacleId && typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.removeFallenObstacle(old.rec.obstacleId);
    }
    const scope = rec.indoor ? currentScope() : 'street';
    const base = rec.indoor ? currentBase() : (rec.baseY || 0);
    const task = {
      id: 'rep:' + (++seq),
      rec, kind, label,
      x: rec.px, y: rec.py,
      wx: rec.px / T, wz: rec.py / T, base, scope,
      claimer: null, progress: 0, dur, born: now()
    };
    rec.needsNpcRepair = true;
    rec.repairTask = task;
    repairTasks.push(task);
    return task;
  }

  // 制造真实的“满地钞票堆”，吸引附近最多 8 位路人冲过来疯抢形成人墙
  function spawnCashRush(wx, baseY, wz, scope, rec, amount = 18) {
    ensureFxRoot();
    if (cashPiles.length >= BUDGET.maxCashPiles) {
      const old = cashPiles.shift();
      if (old?.mesh && fxRoot) fxRoot.remove(old.mesh);
    }
    let mesh = null;
    if (fxRoot && typeof THREE !== 'undefined') {
      mesh = new THREE.Group();
      mesh.position.set(wx, baseY + 0.035, wz);
      const geo = new THREE.BoxGeometry(0.18, 0.012, 0.09);
      const mat = new THREE.MeshLambertMaterial({ color: 0x76d687 });
      for (let i = 0; i < Math.min(18, amount); i++) {
        const bill = new THREE.Mesh(geo, mat);
        const a = i * 2.399, r = 0.25 + (i % 5) * 0.42;
        bill.position.set(Math.cos(a) * r, (i % 3) * 0.01, Math.sin(a) * r);
        bill.rotation.y = a + 0.5;
        mesh.add(bill);
      }
      fxRoot.add(mesh);
    }
    const pile = {
      id: 'cash:' + (++seq),
      x: wx * T, y: wz * T, wx, wz, base: baseY, scope,
      life: 18, maxLife: 18, mesh, grabbers: new Set()
    };
    cashPiles.push(pile);
    const fee = bookClaim('cashRush', 2400, '钞票满地引发路人疯抢', rec, wx, baseY, wz, scope);
    tell(wx * T, wz * T, '钞票飞满地！路人冲过来疯抢！' + (fee ? ' ' + fee : ''), '#8bff9c', 16);
    if (typeof Comedy !== 'undefined' && Comedy.emit) {
      try { Comedy.emit('cashRush', { at: { x: wx * T, y: wz * T } }); } catch (_) {}
    }
    return pile;
  }

  function addAttract(wx, wz, scope, kind, r = 16, life = 11, label = '') {
    if (attractZones.length >= BUDGET.maxAttractZones) attractZones.shift();
    attractZones.push({ id: 'att:' + (++seq), x: wx * T, y: wz * T, wx, wz, scope, kind, r, life, label, visitors: new Set() });
  }

  // 短路一台电器：产生真实电击区、跳闸路口红绿灯、登记高额赔付 + NPC 抢修任务
  function triggerElectricShort(rec, wx, baseY, wz, scope, reason = '电器短路漏电！') {
    if (rec && rec.shorted) return false;
    if (rec) rec.shorted = true;
    const pt = { x: wx, z: wz, base: baseY, y: baseY + 0.45, scope };
    const isLarge = rec && (rec.type === 'atm' || rec.variant?.key === 'reboot' || rec.type === 'vending' || rec.type === 'server' || rec.highVoltage);
    const highVoltage = !!(rec && (rec.variant?.key === 'reboot' || rec.type === 'server' || rec.highVoltage));
    if (typeof CITYDAMAGE !== 'undefined' && CITYDAMAGE.addElectricZone) {
      CITYDAMAGE.addElectricZone(pt, true, { r: isLarge ? 3.8 : 2.6, life: isLarge ? 13 : 9, tripRadius: 28, highVoltage });
    }
    if (typeof WRECK3 !== 'undefined') WRECK3.scatter(pt, 'fire', 9, 1.05);
    sfxAt('spark', wx * T, wz * T, 0.72);
    const fee = bookClaim('electricShort', isLarge ? 3600 : 1400, reason, rec, wx, baseY, wz, scope);
    tell(wx * T, wz * T, reason + (fee ? ' ' + fee : ''), '#7ee8ff', 16);
    if (rec) queueRepair(rec, 'electric', '电路抢修', 5.2);
    return true;
  }

  // 强风吹飞附近屎迹/粉尘/猫/轻刚体
  function triggerGust(wx, baseY, wz, scope, rec) {
    const px = wx * T, py = wz * T;
    const dirA = typeof rat !== 'undefined' ? Math.atan2(py - rat.y, px - rat.x) : 0;
    let blown = 0;
    for (const p of G.poops || []) {
      if (!p || p.floor !== G.floor) continue;
      if (Math.hypot(p.x - px, p.y - py) < 4.5 * T) {
        p.x += Math.cos(dirA) * 2.4 * T;
        p.y += Math.sin(dirA) * 2.4 * T;
        p.r = Math.min(48, (p.r || 20) * 1.35);
        p.smear = Math.max(p.smear || 0, 0.9);
        blown++;
      }
    }
    for (const c of G.cats || []) {
      if (c.floor !== G.floor || c.dead) continue;
      if (Math.hypot(c.x - px, c.y - py) < 5.5 * T) {
        c.stun = Math.max(c.stun || 0, 1.35);
        const a = Math.atan2(c.y - py, c.x - px);
        if (typeof CONTACT3 !== 'undefined' && CONTACT3.ready) CONTACT3.move(c, Math.cos(a) * 65, Math.sin(a) * 65, 13);
        else { c.x += Math.cos(a) * 65; c.y += Math.sin(a) * 65; }
      }
    }
    if (typeof TideDynamics !== 'undefined' && TideDynamics.nearProps && TideDynamics.impulse) {
      for (const o of TideDynamics.nearProps(wx, baseY, wz, 4.5, scope)) {
        const a = Math.atan2(o.z - wz, o.x - wx);
        TideDynamics.impulse(o, Math.cos(a) * 4.2, 1.6, Math.sin(a) * 4.2, 7, true, false);
      }
    }
    tell(px, py, blown ? '强风把污迹吹得满墙满地都是！' : '呼——狂风卷起满地碎屑！', '#a8e6ff', 15);
    if (blown) bookClaim('prankFan', 1200, '强风吹散污物污染周边', rec, wx, baseY, wz, scope);
  }

  // 主入口：响应 CITYACT 按 E 交互（同时兼容 Shift 冲撞传入 mode='dash'）
  function onCityActUse(rec, opts = {}) {
    syncRun();
    if (!rec || rec.broken) return null;
    const mode = opts.mode || 'use';
    const scope = rec.indoor ? currentScope() : 'street';
    const baseY = rec.indoor ? currentBase() : (rec.baseY || 0);
    const wx = rec.px / T, wz = rec.py / T;
    const pt = { x: wx, z: wz, base: baseY, y: baseY + 0.4, scope };

    // 已经坏掉且正在等 NPC 修理的战术设备：按真实逻辑不再凭空生效！
    if (rec.shorted) {
      tell(rec.px, rec.py, '已经短路烧坏了，等市政/维修员来修', '#9bc7e6', 13);
      return { skipLegacyAct: true, msg: '已短路损坏 · 等待维修' };
    }
    if (rec.sprinklered && rec.type === 'fireCabinet') {
      tell(rec.px, rec.py, '喷淋已经全开了，正满层下雨呢！', '#88ddff', 13);
      return { skipLegacyAct: true, msg: '喷淋运行中' };
    }

    // 1) 57 种商店/室内活动台
    if (rec.type === 'activity') {
      const k = rec.variant?.key || '';
      const prof = ACTIVITY_PROFILE[k] || { proto: 'knock', scale: 'small', loose: 'carton', label: rec.label, claim: 180 };
      const wetHere = typeof CITYDAMAGE !== 'undefined' ? CITYDAMAGE.wetAt(wx, wz, baseY, scope) : 0;

      if (prof.proto === 'water') {
        if (typeof CITYDAMAGE !== 'undefined') {
          CITYDAMAGE.addWetZone(pt, prof.scale === 'medium' ? 4.2 : 2.8, 18);
          if (rec.indoor && G.inBuilding?.level > 0) {
            CITYDAMAGE.addCrossFloorLeak(G.inBuilding.id, G.inBuilding.level - 1, wx, wz, 28, true);
          }
        }
        if (prof.food) dropRealFood(rec.px, rec.py, prof.food, 1);
        onWetSpread(wx, wz, baseY, 4.2, scope, true);
        bookClaim('broken', prof.claim, prof.label, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '拖干积水', 3.4);
        tell(rec.px, rec.py, prof.label, '#84dbff', 14);
        return { skipLegacyAct: true, msg: prof.label };
      }

      if (prof.proto === 'dust') {
        if (typeof CITYDAMAGE !== 'undefined') {
          CITYDAMAGE.addDustZone(pt, true, { r: prof.scale === 'medium' ? 3.2 : 2.2, scale: prof.scale, color: prof.color, life: 24, flammable: !!prof.flammable });
        }
        if (prof.food) dropRealFood(rec.px, rec.py, prof.food, mode === 'dash' ? 2 : 1);
        bookClaim('broken', prof.claim, prof.label, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '清扫粉尘', 3.6);
        tell(rec.px, rec.py, prof.label, '#fff0c8', 14);
        return { skipLegacyAct: true, msg: prof.label };
      }

      if (prof.proto === 'oil') {
        if (typeof CITYDAMAGE !== 'undefined') {
          CITYDAMAGE.addOilZone(pt, true, { r: prof.scale === 'medium' ? 3.2 : 2.3, scale: prof.scale, flammable: !!prof.flammable });
        }
        if (prof.food) dropRealFood(rec.px, rec.py, prof.food, mode === 'dash' ? 2 : 1);
        bookClaim('broken', prof.claim, prof.label, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '清理油污', 4.0);
        tell(rec.px, rec.py, prof.label, '#ffbe6b', 14);
        return { skipLegacyAct: true, msg: prof.label };
      }

      if (prof.proto === 'cash') {
        if (rec.cashDrained) {
          tell(rec.px, rec.py, '点钞机已经吐空了', '#a8d6b4', 13);
          return { skipLegacyAct: true, msg: '钞票已吐空' };
        }
        rec.cashDrained = true;
        spawnCashRush(wx, baseY, wz, scope, rec, 16);
        queueRepair(rec, 'cleanup', '收拾散落钞票', 4.5);
        return { skipLegacyAct: true, msg: prof.label };
      }

      if (prof.proto === 'electric' || prof.proto === 'paper_elec') {
        if (mode === 'dash' || wetHere > 0.35 || rec.bashed) {
          triggerElectricShort(rec, wx, baseY, wz, scope, rec.name + '短路冒火花！');
          return { skipLegacyAct: true, msg: rec.name + '短路漏电！' };
        }
        rec.bashed = true; // 下次再撞或泼水直接短路
        if (prof.proto === 'paper_elec') {
          spawnLoose('carton', wx, baseY, wz, scope, 1, 2.0);
          bookClaim(k === 'copy' ? 'prankCopy' : 'broken', prof.claim, prof.label, rec, wx, baseY, wz, scope);
          for (const n of G.npcs || []) {
            if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 6 * T) npcStartle(n, 0.8);
          }
          queueRepair(rec, 'cleanup', '整理散落单据', 3.2);
        } else {
          triggerElectricShort(rec, wx, baseY, wz, scope, prof.label);
        }
        tell(rec.px, rec.py, prof.label, '#9ad8ff', 14);
        return { skipLegacyAct: true, msg: prof.label };
      }

      if (prof.proto === 'gust') {
        triggerGust(wx, baseY, wz, scope, rec);
        return { skipLegacyAct: true, msg: prof.label };
      }

      if (prof.proto === 'crowd' || prof.proto === 'alarm') {
        addNoise(prof.proto === 'alarm' ? 32 : 24, rec.px, rec.py);
        if (prof.proto === 'alarm') {
          if (rec.indoor) evacScopes.set(scope, now() + 14);
          for (const n of G.npcs || []) {
            if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 12 * T) npcPanic(n, 1, true);
          }
        } else {
          addAttract(wx, wz, scope, 'music', 15, 12, prof.label);
          for (const c of G.cats || []) {
            if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 14 * T) lureCat(c, rec.px, rec.py, 5);
          }
        }
        bookClaim('broken', prof.claim, prof.label, rec, wx, baseY, wz, scope);
        tell(rec.px, rec.py, prof.label, '#ffd978', 15);
        return { skipLegacyAct: true, msg: prof.label };
      }

      if (prof.proto === 'food') {
        const cnt = mode === 'dash' ? 3 : 1;
        dropRealFood(rec.px, rec.py, prof.food || 'cheese', cnt);
        if (mode === 'dash') {
          spawnLoose('can', wx, baseY, wz, scope, 2, 2.8);
          bookClaim('stallCrash', prof.claim * 2, '撞翻' + rec.name, rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '收拾货台', 3.8);
        } else {
          bookClaim('broken', prof.claim, prof.label, rec, wx, baseY, wz, scope);
        }
        tell(rec.px, rec.py, prof.label, '#ffdf85', 14);
        return { skipLegacyAct: true, msg: prof.label };
      }

      // knock（物理推倒 + 真刚体 + 计入理赔 + NPC收拾）
      spawnLoose(prof.loose || 'carton', wx, baseY, wz, scope, mode === 'dash' ? 2 : 1, 2.6);
      if (prof.food) dropRealFood(rec.px, rec.py, prof.food, 1);
      if (k === 'wrap') {
        if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addWetZone(pt, 2.4, 12);
      }
      bookClaim('broken', prof.claim, prof.label, rec, wx, baseY, wz, scope);
      queueRepair(rec, 'cleanup', '扶起并整理' + rec.name, 3.5);
      tell(rec.px, rec.py, prof.label, '#ffd48a', 14);
      return { skipLegacyAct: true, msg: prof.label };
    }

    // 2) 室外 / 室内高频标准设施
    switch (rec.type) {
      case 'hydrant': {
        if (rec.flooding) {
          tell(rec.px, rec.py, '消防栓还在狂喷！水洼已经漫到路上了', '#84dbff', 13);
          return { skipLegacyAct: true, msg: '消防栓持续喷涌中' };
        }
        rec.flooding = true;
        if (typeof CITYDAMAGE !== 'undefined') {
          CITYDAMAGE.addGeyser(pt, true, 16);
          CITYDAMAGE.addWetZone(pt, 6.2, 24);
        }
        onWetSpread(wx, wz, baseY, 6.2, scope, true);
        G.washT = Math.max(G.washT || 0, 8);
        const fee = bookClaim('hydrantFlood', 1800, '拧爆街头消防栓', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'hydrant', '关闭消防栓阀门', 4.6);
        tell(rec.px, rec.py, '消防栓爆喷！路面水滑且冲飞追兵！' + (fee ? ' ' + fee : ''), '#7ee8ff', 16);
        return { skipLegacyAct: true, msg: '消防栓爆喷 · 路面水滑' };
      }

      case 'waterDispenser': {
        if (typeof rat !== 'undefined' && typeof CFG !== 'undefined') {
          rat.stamina = Math.min(CFG.staminaMax, (rat.stamina || 0) + 28);
        }
        if (mode === 'dash' || rec.bashed) {
          if (typeof CITYDAMAGE !== 'undefined') {
            CITYDAMAGE.addWetZone(pt, 3.4, 18);
            if (rec.indoor && G.inBuilding?.level > 0) {
              CITYDAMAGE.addCrossFloorLeak(G.inBuilding.id, G.inBuilding.level - 1, wx, wz, 28, true);
            }
          }
          onWetSpread(wx, wz, baseY, 3.4, scope, true);
          spawnLoose('bucket', wx, baseY, wz, scope, 1, 2.2);
          bookClaim('broken', 420, '撞翻饮水机水桶溢水', rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '扶起饮水机并拖地', 3.8);
          tell(rec.px, rec.py, '饮水机撞翻！满地积水！', '#84dbff', 15);
          return { skipLegacyAct: true, msg: '饮水机打翻积水' };
        }
        rec.bashed = true;
        if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addWetZone(pt, 2.0, 10);
        tell(rec.px, rec.py, '咕嘟咕嘟喝水回体力 · 水撒了一滩', '#84dbff', 13);
        return { skipLegacyAct: true, msg: '回体力并洒出水洼' };
      }

      case 'atm': {
        if (mode === 'dash' || (typeof CITYDAMAGE !== 'undefined' && CITYDAMAGE.wetAt(wx, wz, baseY, scope) > 0.35)) {
          triggerElectricShort(rec, wx, baseY, wz, scope, 'ATM 受潮撞击短路漏电！');
          if (!rec.cashDrained) { rec.cashDrained = true; spawnCashRush(wx, baseY, wz, scope, rec, 20); }
          return { skipLegacyAct: true, msg: 'ATM 短路并狂吐钞票！' };
        }
        if (rec.cashDrained) {
          tell(rec.px, rec.py, 'ATM 钞箱空了，等运钞/维修员来补', '#9bc7e6', 13);
          return { skipLegacyAct: true, msg: 'ATM 钞箱已空' };
        }
        rec.cashDrained = true;
        spawnCashRush(wx, baseY, wz, scope, rec, 18);
        queueRepair(rec, 'electric', '检修ATM并回收散落钞票', 5.4);
        return { skipLegacyAct: true, msg: 'ATM 疯吐钞票引发路人疯抢！' };
      }

      case 'fireCabinet': {
        if (rec.indoor) {
          rec.sprinklered = true;
          if (typeof CITYDAMAGE !== 'undefined') {
            CITYDAMAGE.addSprinklerZone(pt, true, { r: 12, life: 18, buildingId: G.inBuilding?.id, level: G.inBuilding?.level ?? 0 });
          }
          evacScopes.set(scope, now() + 18);
          for (const n of G.npcs || []) {
            if (!n.dead && n.floor === G.floor) npcPanic(n, 1, true);
          }
          const fee = bookClaim('fireSprinkler', 5400, '拉响楼层火警触发全层喷淋', rec, wx, baseY, wz, scope);
          queueRepair(rec, 'hydrant', '复位消防报警与关闭喷淋', 5.5);
          tell(rec.px, rec.py, '火警拉响！全层喷淋开启 + 人群疏散！' + (fee ? ' ' + fee : ''), '#ff7b54', 16);
          return { skipLegacyAct: true, msg: '全层消防喷淋开启！' };
        }
        spawnLoose('can', wx, baseY, wz, scope, 2, 2.5);
        bookClaim('broken', 880, '破坏室外消防箱', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '整理消防箱', 3.5);
        return { skipLegacyAct: true, msg: '消防箱弹开' };
      }

      case 'trash':
      case 'plantPot': {
        if (rec.toppled) {
          tell(rec.px, rec.py, '已经翻倒了，正等保洁来收拾', '#c9bda6', 12);
          return { skipLegacyAct: true, msg: '已翻倒 · 等待保洁' };
        }
        rec.needsNpcRepair = true;
        const looseKind = rec.type === 'trash' ? 'can' : 'bucket';
        spawnLoose(looseKind, wx, baseY, wz, scope, 2, 2.8);
        if (rec.type === 'trash') {
          spawnLoose('bottle', wx, baseY, wz, scope, 1, 2.4);
          const f = foodForCityAct(rec);
          if (f) dropRealFood(rec.px, rec.py, f, 1);
          if (!rec.indoor && typeof CITYDAMAGE !== 'undefined') {
            const ob = CITYDAMAGE.addFallenObstacle(pt, true, { r: 1.15, heavy: false, life: 140 });
            rec.obstacleId = ob.id;
          }
        }
        bookClaim('broken', rec.type === 'trash' ? 80 : 160, '撞翻' + rec.name, rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '扶起并清扫' + rec.name, 3.4);
        addNoise(18, rec.px, rec.py);
        for (const n of G.npcs || []) {
          if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 4.5 * T) {
            if (n.kind === 'staff' || n.kind === 'guard' || n.siteWorker || n.persona?.mop) continue;
            npcStartle(n, 0.9);
          }
        }
        return { skipLegacyAct: true, msg: rec.name + '翻倒一地狼藉！' };
      }

      case 'cone':
      case 'barrier': {
        if (rec.toppled) return { skipLegacyAct: true, msg: '路障已移位' };
        rec.needsNpcRepair = true;
        spawnLoose(rec.type === 'cone' ? 'cone' : 'crate', wx, baseY, wz, scope, rec.type === 'barrier' ? 2 : 1, 3.6);
        if (!rec.indoor && typeof CITYDAMAGE !== 'undefined') {
          const ob = CITYDAMAGE.addFallenObstacle(pt, true, { r: rec.type === 'barrier' ? 1.85 : 1.1, heavy: rec.type === 'barrier', life: 160 });
          rec.obstacleId = ob.id;
        }
        bookClaim('broken', rec.type === 'barrier' ? 320 : 60, '踢飞' + rec.name + '阻挡通道', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '重新摆好' + rec.name, 3.2);
        tell(rec.px, rec.py, rec.type === 'barrier' ? '路障被撞上车道！来车要急刹打滑！' : '路锥滚出去了！', '#ffaa55', 14);
        return { skipLegacyAct: true, msg: '已滚出挡路' };
      }

      case 'bike': {
        rec.needsNpcRepair = true;
        if (!rec.indoor && typeof CITYDAMAGE !== 'undefined') {
          const ob = CITYDAMAGE.addFallenObstacle(pt, true, { r: 1.55, heavy: false, life: 150 });
          rec.obstacleId = ob.id;
        }
        addAttract(wx, wz, scope, 'bell', 14, 7, '车铃叮当乱响');
        for (const c of G.cats || []) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 13 * T) lureCat(c, rec.px, rec.py, 4.5);
        }
        bookClaim('broken', 180, '撞倒路边共享单车', rec, wx, baseY, wz, scope);
        queueRepair(rec, 'cleanup', '扶起共享单车', 3.0);
        return { skipLegacyAct: true, msg: '车铃狂响 · 单车倒地挡路' };
      }

      case 'vending':
      case 'vendingIndoor':
      case 'foodStall':
      case 'coffeeCounter': {
        const wetHere = typeof CITYDAMAGE !== 'undefined' ? CITYDAMAGE.wetAt(wx, wz, baseY, scope) : 0;
        if (wetHere > 0.35 && rec.type !== 'foodStall') {
          triggerElectricShort(rec, wx, baseY, wz, scope, rec.name + '进水短路漏电！');
          return { skipLegacyAct: true, msg: rec.name + '进水短路！' };
        }
        const f = foodForCityAct(rec);
        if (rec.variant?.key === 'umbrella') {
          rat.hidden = Math.max(rat.hidden || 0, 5.0);
          G.quietT = Math.max(G.quietT || 0, 8.0);
          tell(rec.px, rec.py, '撑起应急伞 · 潜行隐蔽！', '#d3b8ff', 14);
          return { skipLegacyAct: true, msg: '应急伞隐蔽' };
        }
        const count = mode === 'dash' ? 3 : 1;
        if (f) dropRealFood(rec.px, rec.py, f, count);
        if (rec.type === 'coffeeCounter' || rec.type === 'foodStall') {
          rat.stamina = Math.min(CFG.staminaMax, (rat.stamina || 0) + 18);
        }
        if (mode === 'dash') {
          spawnLoose(rec.type === 'foodStall' ? 'bottle' : 'can', wx, baseY, wz, scope, 3, 3.2);
          if (rec.type === 'foodStall' && typeof CITYDAMAGE !== 'undefined') {
            CITYDAMAGE.addOilZone(pt, true, { r: 2.5, scale: 'small', flammable: false });
          }
          bookClaim('stallCrash', rec.type === 'foodStall' ? 680 : 1200, '猛撞' + rec.name + '震落一地货', rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '收拾散落货品', 4.0);
          for (const n of G.npcs || []) {
            if (!n.dead && n.floor === G.floor && Math.hypot(n.x - rec.px, n.y - rec.py) < 6 * T) npcStartle(n, 1.0);
          }
          tell(rec.px, rec.py, '咣当！撞出一整批' + (FOOD[f]?.name || '食材') + '！', '#ffd56a', 15);
        } else {
          tell(rec.px, rec.py, '顺走了一份' + (FOOD[f]?.name || '补给') + '！', '#ffe694', 13);
        }
        return { skipLegacyAct: true, msg: '掉出真实食材' };
      }

      case 'phone': {
        addAttract(wx, wz, scope, 'phone', 18, 12, '电话亭铃声大作');
        addNoise(20, rec.px, rec.py);
        for (const c of G.cats || []) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 13 * T) lureCat(c, rec.px, rec.py, 4.5);
        }
        tell(rec.px, rec.py, '叮铃铃——附近路人和猫正循声走来接电话！', '#ffe08a', 14);
        return { skipLegacyAct: true, msg: '铃声引来路人与猫' };
      }

      case 'piano': {
        addAttract(wx, wz, scope, 'music', 20, 14, '街头独奏');
        addNoise(26, rec.px, rec.py);
        for (const c of G.cats || []) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 15 * T) lureCat(c, rec.px, rec.py, 5.5);
        }
        tell(rec.px, rec.py, '叮咚乱弹一曲！路人停步围观，猫也凑过来了！', '#ffe8a8', 14);
        return { skipLegacyAct: true, msg: '吸引人群围观与猫' };
      }

      case 'powerBank': {
        const wetHere = typeof CITYDAMAGE !== 'undefined' ? CITYDAMAGE.wetAt(wx, wz, baseY, scope) : 0;
        if (mode === 'dash' || wetHere > 0.35 || rec.bashed) {
          triggerElectricShort(rec, wx, baseY, wz, scope, '充电宝机柜过载短路漏电！');
          return { skipLegacyAct: true, msg: '充电宝机柜短路！' };
        }
        rec.bashed = true;
        rat.dashCd = 0;
        rat.stamina = CFG.staminaMax;
        tell(rec.px, rec.py, '满电蓄能！体力回满、冲刺立刻就绪！', '#8cffb5', 14);
        return { skipLegacyAct: true, msg: '满电回满体力' };
      }

      case 'parcel':
      case 'drawerUnit':
      case 'mailbox':
      case 'newsstand':
      case 'newsRack': {
        spawnLoose(rec.type === 'parcel' ? 'carton' : 'can', wx, baseY, wz, scope, mode === 'dash' ? 2 : 1, 2.5);
        const f = foodForCityAct(rec);
        if (f) dropRealFood(rec.px, rec.py, f, 1);
        if (mode === 'dash' || rec.type === 'parcel' || rec.type === 'newsstand') {
          bookClaim('broken', rec.type === 'parcel' ? 260 : 120, '弄乱' + rec.name, rec, wx, baseY, wz, scope);
          queueRepair(rec, 'cleanup', '整理' + rec.name, 3.2);
        }
        return { skipLegacyAct: true, msg: f ? '翻出' + FOOD[f].name + '与包裹！' : '散落一地' };
      }

      case 'deskBell': {
        addAttract(wx, wz, scope, 'bell', 14, 9, '前台狂按铃');
        addNoise(22, rec.px, rec.py);
        for (const c of G.cats || []) {
          if (!c.dead && c.floor === G.floor && Math.hypot(c.x - rec.px, c.y - rec.py) < 13 * T) lureCat(c, rec.px, rec.py, 4.5);
        }
        return { skipLegacyAct: true, msg: '铃声引来值班员和猫' };
      }
    }
    return null;
  }

  // 当水洼/喷泉/喷淋蔓延到某区域时，自动检查附近电器是否短路导电！
  function onWetSpread(wx, wz, baseY, r, scope, fromRat = true) {
    if (typeof CITYACT === 'undefined') return;
    const list = scope === 'street' ? (CITYACT.outdoorRecs ? CITYACT.outdoorRecs() : []) : (CITYACT.indoorRecs ? CITYACT.indoorRecs() : []);
    for (const rec of list) {
      if (!rec || rec.broken || rec.shorted || !isElectricalRec(rec)) continue;
      const rx = rec.px / T, rz = rec.py / T;
      if (Math.hypot(rx - wx, rz - wz) <= r + 1.1) {
        triggerElectricShort(rec, rx, baseY, rz, scope, '积水蔓延导致' + rec.name + '短路！');
      }
    }
    // 室内家具里的 server / workstation / tv 遇到大水洼也会短路！
    if (scope !== 'street' && typeof CITYGAME !== 'undefined' && CITYGAME.current) {
      const plan = CITYGAME.current()?.plan;
      if (plan?.objs) {
        for (const o of plan.objs) {
          if (o.broken || o._shorted) continue;
          if (!/^(server|workstation|tv|fridge|freezer|rack)$/i.test(o.kind || '')) continue;
          const ox = o.x + (o.w || 1) * 0.5, oz = o.y + (o.h || 1) * 0.5;
          if (Math.hypot(ox - wx, oz - wz) <= r + 0.9) {
            o._shorted = true;
            if (typeof CITYDAMAGE !== 'undefined') {
              CITYDAMAGE.addElectricZone({ x: ox, z: oz, base: baseY, scope }, fromRat, { r: o.kind === 'server' ? 4.2 : 2.6, life: 12, highVoltage: /^(server|rack)$/i.test(o.kind || '') });
            }
            const price = o.kind === 'server' ? 28000 : o.kind === 'workstation' ? 4200 : 2200;
            bookClaim('electricShort', price, '积水烧毁室内' + o.kind, o, ox, baseY, oz, scope);
            tell(ox * T, oz * T, o.kind === 'server' ? '服务器机柜进水短路！巨额赔付！' : '设备进水冒烟短路！', '#7ee8ff', 16);
          }
        }
      }
    }
  }

  // 响应排便落地：湿/稀屎短路电器、辣椒屎点燃粉尘/油/食摊、榴莲屎熏散摊位与抢钱人群
  function onPoop(p) {
    syncRun();
    if (!p || p.debris || p.floor !== G.floor) return;
    const scope = currentScope();
    const baseY = currentBase();
    const px = p.x / T, pz = p.y / T;
    const isWet = p.type === 'milk' || p.type === 'chilmilk' || p.type === 'glowmilk' || p.type === 'latte' || (p.runny || 0) >= 0.65;
    const isChili = p.type === 'chili' || p.type === 'chilmilk' || p.type === 'hotfish';
    const isDurian = p.type === 'durian';
    const isSticky = p.type === 'rice' || p.type === 'fishrice';

    if (typeof CITYACT !== 'undefined') {
      const list = scope === 'street' ? (CITYACT.outdoorRecs ? CITYACT.outdoorRecs() : []) : (CITYACT.indoorRecs ? CITYACT.indoorRecs() : []);
      for (const rec of list) {
        if (!rec || rec.broken) continue;
        const rx = rec.px / T, rz = rec.py / T;
        if (Math.hypot(rx - px, rz - pz) > 2.0) continue;
        if (isWet && isElectricalRec(rec) && !rec.shorted) {
          triggerElectricShort(rec, rx, baseY, rz, scope, '稀屎渗入' + rec.name + '引发短路！');
        } else if (isChili && rec.type === 'foodStall') {
          if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.addOilZone({ x: rx, z: rz, base: baseY, scope }, true, { r: 2.6, scale: 'small', flammable: false });
          tell(rec.px, rec.py, '辣椒屎溅进食摊油锅！油滑一地呛得直咳嗽！', '#ffaa55', 14);
        } else if (isSticky && (rec.type === 'atm' || rec.type === 'vending' || rec.type === 'vendingIndoor')) {
          tell(rec.px, rec.py, '糯米黏屎糊死了取物口！', '#f5dca0', 13);
          queueRepair(rec, 'cleanup', '清理卡住的机口', 3.5);
        }
      }
    }
    if (isDurian) {
      // 榴莲毒气瞬间熏散附近正在抢钱或围观的人群
      for (const pile of cashPiles) {
        if (pile.scope === scope && Math.hypot(pile.wx - px, pile.wz - pz) < 6) {
          pile.life = Math.min(pile.life, 0.5);
          tell(pile.x, pile.y, '榴莲味太冲！抢钱人群捂鼻四散！', '#b8f066', 15);
        }
      }
    }
  }

  // Shift 冲刺直接撞翻/撞响附近的 CITYACT（无需停下来按 E！）
  function checkDashHits() {
    if (typeof rat === 'undefined' || !(rat.dashT > 0) || typeof CITYACT === 'undefined') return;
    const scope = currentScope();
    const list = scope === 'street' ? (CITYACT.outdoorRecs ? CITYACT.outdoorRecs() : []) : (CITYACT.indoorRecs ? CITYACT.indoorRecs() : []);
    const t = now();
    for (const rec of list) {
      if (!rec || rec.broken || rec.type === 'manhole' || rec.type === 'elevatorButton' || rec.type === 'doorButton') continue;
      if (Math.hypot(rec.px - rat.x, rec.py - rat.y) > 1.35 * T) continue;
      if ((dashHitCooldown.get(rec) || 0) > t) continue;
      dashHitCooldown.set(rec, t + 1.4);
      const dir = rat.x < rec.px ? 1 : -1;
      if (['trash', 'plantPot', 'cone', 'barrier', 'bike'].includes(rec.type) && !rec.toppled) {
        CITYACT.toppleRec(rec, dir);
      }
      onCityActUse(rec, { mode: 'dash' });
      sfxAt('knock', rec.px, rec.py, 0.62);
      G.shake = Math.max(G.shake || 0, 0.32); G.shakeT = 0.08;
      break;
    }
  }

  // 辅助：移动 NPC 朝指定点行走一步（遵守碰撞且复用现有步伐动画）
  function steerNpcToward(n, tx, ty, speed, dt) {
    const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
    if (d < 4) { n.vx = 0; n.vy = 0; return d; }
    const step = Math.min(d, speed * dt);
    const vx = (dx / d) * speed, vy = (dy / d) * speed;
    n.vx = vx; n.vy = vy;
    n.ang = Math.atan2(dy, dx);
    if (typeof CONTACT3 !== 'undefined' && CONTACT3.ready) {
      CONTACT3.move(n, (dx / d) * step, (dy / d) * step, 12);
    } else {
      n.x += (dx / d) * step; n.y += (dy / d) * step;
    }
    if (typeof humanStride === 'function') humanStride(n, speed / T, dt);
    return Math.hypot(tx - n.x, ty - n.y);
  }

  function sayBubble(n, text, dur = 2.6) {
    if (!n) return;
    n.bubble = { text, life: dur, max: dur };
  }

  // NPC 真实响应式 AI 钩子：在 game/npc.js updateNPCs 顶部调用
  function moveNpc(n, dt, background) {
    if (background || !n || n.dead || n.rail || n.airportStaff || n.eventNpc || n.ebikeRiding || n.state === 'mop') return false;
    if (n.burning || n.onFire || n.launched || n.state === 'slip' || n.state === 'downed' || n.state === 'poopBuried' || n.state === 'poopFaint') {
      // 被滑倒/击倒时释放手头维修任务
      if (n._wsTask && n._wsTask.claimer === n) n._wsTask.claimer = null;
      n._wsTask = null;
      n._wsMode = null;
      return false;
    }
    const scope = currentScope();

    // 1) 室内火警/喷淋疏散
    const evacUntil = evacScopes.get(scope) || 0;
    if (G.inBuilding && evacUntil > now()) {
      const plan = typeof CITYGAME !== 'undefined' ? CITYGAME.current()?.plan : null;
      const ex = plan?.exit || plan?.stairs;
      if (ex) {
        const tx = ((ex.gx ?? ex.x) + 0.5) * T, ty = ((ex.gy ?? ex.y) + 0.5) * T;
        if ((n._evacLine || 0) < now()) {
          n._evacLine = now() + 4.2;
          sayBubble(n, Math.random() < 0.5 ? '喷淋开了！快往楼梯口撤！' : '火警响了！别管文件了快跑！', 2.4);
        }
        const d = steerNpcToward(n, tx, ty, 132, dt);
        if (d < 1.2 * T) { n.vx = 0; n.vy = 0; }
        return true;
      }
    }

    // 2) 钞票疯抢（最高优先级人群奇观：形成天然人墙）
    if (cashPiles.length) {
      let pile = n._wsCash;
      if (pile && (!cashPiles.includes(pile) || pile.scope !== scope || pile.life <= 0)) {
        pile.grabbers?.delete(n);
        n._wsCash = null; pile = null;
      }
      if (!pile) {
        for (const p of cashPiles) {
          if (p.scope !== scope || p.grabbers.size >= 8) continue;
          if (Math.hypot(p.x - n.x, p.y - n.y) < 18 * T) {
            p.grabbers.add(n); n._wsCash = p; pile = p;
            sayBubble(n, Math.random() < 0.5 ? '哇！满地真钞！先捡为敬！' : '别挤别挤！那张百元大钞我的！', 2.8);
            break;
          }
        }
      }
      if (pile) {
        const idx = Array.from(pile.grabbers).indexOf(n);
        const a = (idx * 2.399) + Math.sin(now() * 1.6 + idx) * 0.35;
        const tx = pile.x + Math.cos(a) * 1.15 * T;
        const ty = pile.y + Math.sin(a) * 1.15 * T;
        const d = steerNpcToward(n, tx, ty, 128, dt);
        if (d < 0.45 * T) {
          n.ang = Math.atan2(pile.y - n.y, pile.x - n.x);
          if ((n._cashShout || 0) < now()) {
            n._cashShout = now() + 3.4;
            sayBubble(n, Math.random() < 0.5 ? '捡到两张！' : '这 ATM 发疯了！', 2.0);
          }
        }
        return true;
      }
    }

    // 3) NPC 真实扶正 / 清理 / 关阀 / 抢修任务（受惊吓的店员/保洁也会立刻过来收拾，除非真的吓跑 flee）
    if (repairTasks.length && n.state === 'walk') {
      let task = n._wsTask;
      if (task && (!repairTasks.includes(task) || task.scope !== scope || task.claimer !== n)) {
        n._wsTask = null; task = null;
      }
      if (!task && (!n._wsClaimCd || n._wsClaimCd < now())) {
        const prefer = n.kind === 'staff' || n.kind === 'guard' || n.kind === 'chef' || n.siteWorker || n.persona?.mop;
        const maxDist = prefer ? 22 * T : 13 * T;
        let best = null, bestD = maxDist;
        for (const rt of repairTasks) {
          if (rt.scope !== scope || rt.claimer) continue;
          const d = Math.hypot(rt.x - n.x, rt.y - n.y);
          if (d < bestD) { bestD = d; best = rt; }
        }
        if (best) {
          best.claimer = n;
          n._wsTask = best;
          task = best;
          sayBubble(n, best.kind === 'hydrant' ? '谁把消防栓拧开了！快去关阀！'
            : best.kind === 'electric' ? '冒火花了！先断电抢修！'
            : '唉，谁又弄翻了，我去扶起来…', 2.8);
        } else {
          n._wsClaimCd = now() + 1.4;
        }
      }
      if (task) {
        const d = steerNpcToward(n, task.x, task.y, 92, dt);
        if (d <= 1.55 * T) {
          n.vx = 0; n.vy = 0;
          n.ang = Math.atan2(task.y - n.y, task.x - n.x);
          task.progress += dt;
          if ((n._repShout || 0) < now()) {
            n._repShout = now() + 2.2;
            sayBubble(n, task.label + '中…', 1.8);
          }
          if (task.progress >= task.dur) {
            completeRepair(task, n);
            n._wsTask = null;
          }
        }
        return true;
      }
    }

    // 4) 电话亭 / 街头钢琴 / 唱机吸引路人驻足互动
    if (attractZones.length && n.state === 'walk' && !(n.fear > 0.5)) {
      for (const az of attractZones) {
        if (az.scope !== scope) continue;
        const cap = az.kind === 'phone' ? 2 : 5;
        if (!az.visitors.has(n) && az.visitors.size >= cap) continue;
        const d = Math.hypot(az.x - n.x, az.y - n.y);
        if (d > az.r * T) continue;
        az.visitors.add(n);
        if (d > 1.8 * T) {
          steerNpcToward(n, az.x, az.y, 82, dt);
        } else {
          n.vx = 0; n.vy = 0;
          n.ang = Math.atan2(az.y - n.y, az.x - n.x);
          if ((n._attShout || 0) < now()) {
            n._attShout = now() + 4.5;
            sayBubble(n, az.kind === 'phone' ? '喂？谁打公用电话啊？' : '嘿，这曲子挺带劲！', 2.4);
          }
        }
        return true;
      }
    }

    return false;
  }

  function completeRepair(task, npc) {
    const idx = repairTasks.indexOf(task);
    if (idx >= 0) repairTasks.splice(idx, 1);
    const rec = task.rec;
    if (rec) {
      if (rec.obstacleId && typeof CITYDAMAGE !== 'undefined') {
        CITYDAMAGE.removeFallenObstacle(rec.obstacleId);
        rec.obstacleId = null;
      }
      if (typeof CITYACT !== 'undefined' && CITYACT.restoreRec) CITYACT.restoreRec(rec);
      rec.repairTask = null;
    }
    if (npc) sayBubble(npc, '总算收拾好了！', 2.2);
    tell(task.x, task.y, 'NPC 已' + task.label + '完毕', '#a8e6b8', 12);
  }

  // 通用全场景动态模型自动纳管：确保所有剧情摊位/查勘台/第二章/发布会/奇遇 3D 模型全部带实心碰撞与完全可破坏！
  const AUTO_CONTAINERS = /^(潮湾区域奇遇|潮湾全城流动与室内奇遇|潮湾发布会|潮湾恶作剧)/;
  const AUTO_SINGLE_PROPS = /^(story:|chapter2:|ch2:|press:|arcade:|opening:)/;
  function inferDynamicType(name) {
    const s = String(name || '');
    if (/车|van|car|truck|scooter|bike/i.test(s)) return 'van';
    if (/柜|locker|机|atm|tv|屏|台|server/i.test(s)) return 'kiosk';
    if (/桌|摊|亭|station|booth|counter|plaza|bar|stall|arch/i.test(s)) return 'booth';
    if (/箱|crate|box|山|塔|金字塔/i.test(s)) return 'crate';
    return 'booth';
  }
  function syncDynamicSolids(sceneObj) {
    const sc = sceneObj || (typeof R3 !== 'undefined' ? R3.scene : null);
    if (!sc || typeof CITYPARTS === 'undefined' || !CITYPARTS.registerGroup) return;
    const scope = currentScope();
    const list = CITYPARTS.dynamicSolids();
    // 1) 同步已注册模型的位置变化并清理已从场景移除的模型
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (!o || !o._dynEntry) continue;
      if (!o.group || !o.group.parent) {
        CITYPARTS.unregisterGroup(o.group);
        continue;
      }
      if (!o.broken && o.group.visible) CITYPARTS.syncDynamicBox(o);
    }
    // 2) 扫描 R3.scene 中的剧情/事件独立道具模型（跳过传单/面包屑/下水道/主体城市/光照/主角）
    const registerCandidate = (node, propScope) => {
      if (!node || !node.visible || node.isLight || node._noDynamicSolid) return;
      const nm = String(node.name || '');
      if (/flyer|trail|breadcrumb|fx|decal|shadow|water|sewer|下水道|特效|脚印/i.test(nm)) return;
      const existing = list.find(o => o.group === node);
      if (existing) return;
      const type = inferDynamicType(nm);
      const reg = CITYPARTS.registerGroup(node, {
        type,
        scope: propScope,
        beforeBreak: () => {
          const b = reg?.box;
          if (!b) return;
          const cx = (b.x0 + b.x1) * 0.5, cz = (b.z0 + b.z1) * 0.5;
          spawnLoose('carton', cx, b.y0, cz, propScope, 2, 3.0);
          if (/ch2_tea_booth/i.test(nm)) {
            dropRealFood(cx * T, cz * T, 'banana', 1);
            dropRealFood(cx * T, cz * T, 'durian', 1);
            dropRealFood(cx * T, cz * T, 'soda', 1);
            spawnLoose('can', cx, b.y0, cz, propScope, 2, 3.2);
          }
          if (/east_plaza|opening_booth/i.test(nm) && typeof OpeningScene !== 'undefined' && OpeningScene.offer) {
            try {
              const off = OpeningScene.offer();
              if (off) OpeningScene.use(off);
            } catch (_) {}
          }
          if (/ch2_/i.test(nm) && typeof Chapter2Arcade !== 'undefined' && Chapter2Arcade.offer) {
            try {
              const off = Chapter2Arcade.offer();
              if (off) Chapter2Arcade.use(off);
            } catch (_) {}
          }
        }
      });
    };
    for (const ch of sc.children) {
      if (!ch || !ch.visible || ch.isLight) continue;
      const nm = String(ch.name || '');
      if (AUTO_SINGLE_PROPS.test(nm)) {
        registerCandidate(ch, 'street');
      } else if (AUTO_CONTAINERS.test(nm) && ch.children?.length) {
        for (const sub of ch.children) {
          if (!sub || !sub.visible) continue;
          const snm = String(sub.name || '');
          // 跳过贴地脚印/纸片小特效，只纳管实体道具组
          if (sub.children?.length || /摊|桌|车|柜|机|拱门|椅|亭|台|架|塔|山|树|灯|雕像|锅|箱/.test(snm)) {
            registerCandidate(sub, scope);
          }
        }
      }
    }
  }

  // 每帧更新
  function update(dt) {
    syncRun();
    if (!(dt > 0) || typeof G === 'undefined' || !G.running || G.over) return;

    if (now() - lastSolidSync >= 0.25) {
      lastSolidSync = now();
      syncDynamicSolids();
    }
    checkDashHits();

    // 更新钞票堆生命周期
    for (let i = cashPiles.length - 1; i >= 0; i--) {
      const p = cashPiles[i];
      p.life -= dt;
      if (p.mesh) {
        p.mesh.visible = p.scope === currentScope();
        if (p.life < 2) p.mesh.scale.setScalar(Math.max(0.05, p.life / 2));
      }
      if (p.life <= 0) {
        if (p.mesh && fxRoot) fxRoot.remove(p.mesh);
        cashPiles.splice(i, 1);
      }
    }

    // 更新声光吸引区
    for (let i = attractZones.length - 1; i >= 0; i--) {
      attractZones[i].life -= dt;
      if (attractZones[i].life <= 0) attractZones.splice(i, 1);
    }

    // 清理已失去认领者（死亡/离场）的维修任务，并回收远离玩家的旧刚体
    for (let i = repairTasks.length - 1; i >= 0; i--) {
      const rt = repairTasks[i];
      if (rt.claimer && (rt.claimer.dead || !G.npcs.includes(rt.claimer))) {
        rt.claimer = null;
      }
      // 极久未有人修（比如玩家早已跑远 3 分钟以上）才安静归位，避免泄漏
      if (now() - rt.born > 180 && typeof rat !== 'undefined' && Math.hypot(rt.x - rat.x, rt.y - rat.y) > 55 * T) {
        completeRepair(rt, null);
      }
    }

    if (typeof rat !== 'undefined' && spawnedLooseKeys.length) {
      const rx = rat.x / T, rz = rat.y / T;
      for (let i = spawnedLooseKeys.length - 1; i >= 0; i--) {
        const s = spawnedLooseKeys[i];
        if (!s.obj || s.obj.broken) { spawnedLooseKeys.splice(i, 1); continue; }
        if (s.scope === 'street' && Math.hypot(s.obj.x - rx, s.obj.z - rz) > BUDGET.looseReclaimDist && now() - s.born > 25) {
          try { TideDynamics.destroy(s.obj); } catch (_) {}
          spawnedLooseKeys.splice(i, 1);
        }
      }
    }
  }

  function emit(kind, data = {}) {
    if (kind === 'reset') { reset(); return; }
    if (kind === 'drop' && data.p) onPoop(data.p);
  }

  function setBudget(patch = {}) {
    Object.assign(BUDGET, patch);
    return { ...BUDGET };
  }

  function stats() {
    return {
      repairTasks: repairTasks.length,
      cashPiles: cashPiles.length,
      attractZones: attractZones.length,
      spawnedLoose: spawnedLooseKeys.length,
      budget: { ...BUDGET }
    };
  }

  return {
    onCityActUse, onWetSpread, onPoop, moveNpc, update, emit, reset, syncDynamicSolids,
    spawnCashRush, spawnLoose, queueRepair, triggerElectricShort, dropRealFood,
    addAttract, setBudget, stats, ACTIVITY_PROFILE
  };
})();

if (typeof window !== 'undefined') window.TideWorldSystems = TideWorldSystems;
