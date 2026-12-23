const WorldActivities = (() => {
  'use strict';
  // 全部 57 种商店操作台 + 室外/室内物件的真实系统映射（保留全部丰富外观，底层接入真实机制）
  const ACTIVITY_PROFILE = {
    // 水源类
    brew:      { proto: 'water', scale: 'small',  food: null,     label: '滚烫茶水洒了一地' },
    spray:     { proto: 'water', scale: 'medium', food: null,     label: '喷雾管爆裂！地面全湿了' },
    chill:     { proto: 'water', scale: 'medium', food: 'ice',    label: '冷风机化冰溢水' },
    // 粉尘类（面粉/茶末等有机粉尘可被明火或辣椒屎20%概率闪燃；粉笔/陶土/化石不可燃）
    flour:     { proto: 'dust',  scale: 'medium', food: 'rice',   label: '面粉腾空！遇明火极易闪燃', color: 0xfff3dc, flammable: true },
    knead:     { proto: 'dust',  scale: 'medium', food: 'rice',   label: '面粉堆炸开一片白雾！', color: 0xfae7c0, flammable: true },
    mill:      { proto: 'dust',  scale: 'small',  food: null,     label: '茶末扬起一片粉尘', color: 0x9cd498, flammable: true },
    chalk:     { proto: 'dust',  scale: 'small',  food: null,     label: '粉笔灰弥漫整个教室', color: 0xd9f0e8, flammable: false },
    clay:      { proto: 'dust',  scale: 'small',  food: null,     label: '陶土罐碎成满地泥粉', color: 0xc28a64, flammable: false },
    fossil:    { proto: 'dust',  scale: 'small',  food: null,     label: '化石展台扬起千年灰尘', color: 0xd8c399, flammable: false },
    // 食用油/汤水/糖浆仅超滑不可燃；仅松节油颜料/化学溶剂属于易燃液
    boil:      { proto: 'oil',   scale: 'medium', food: 'chili',  label: '火锅红油泼了一地！超级打滑！', flammable: false },
    grill:     { proto: 'oil',   scale: 'medium', food: 'fish',   label: '煎台热油四溅！烤鱼飞了出来', flammable: false },
    noodles:   { proto: 'oil',   scale: 'small',  food: 'rice',   label: '滚烫面汤洒了一地', flammable: false },
    syrup:     { proto: 'oil',   scale: 'small',  food: 'rainbow',label: '糖浆瓶碎了一地，黏滑无比', flammable: false },
    paint:     { proto: 'oil',   scale: 'small',  food: null,     label: '松节油颜料泼了一地', flammable: true },
    sample:    { proto: 'oil',   scale: 'medium', food: 'glow',   label: '化学样品瓶摔碎！易燃溶剂外泄', flammable: true },
    // 电器/屏幕/机台类（普通E乱操作，泼水/拉稀屎/重撞短路漏电）
    count:     { proto: 'cash',  scale: 'medium', food: null,     label: '点钞机疯转！钞票漫天飞舞！' },
    reboot:    { proto: 'electric', scale: 'medium', food: null,  label: '控制台被踩乱！屏幕冒烟短路' },
    test:      { proto: 'electric', scale: 'small',  food: null,  label: '检测仪过载冒火花' },
    pulse:     { proto: 'electric', scale: 'small',  food: null,  label: '心率仪狂飙警报！' },
    sport:     { proto: 'electric', scale: 'small',  food: null,  label: '计时器疯响短路' },
    scan:      { proto: 'electric', scale: 'small',  food: null,  label: '扫码枪死机狂响' },
    checkin:   { proto: 'electric', scale: 'small',  food: null,  label: '登记终端蓝屏重启' },
    drill:     { proto: 'electric', scale: 'medium', food: null,  label: '台钻空转飙火花！' },
    project:   { proto: 'electric', scale: 'small',  food: null,  label: '放映机卡带冒烟' },
    print:     { proto: 'paper_elec', scale: 'small', food: null, label: '彩印机疯吐废纸卡纸！' },
    copy:      { proto: 'paper_elec', scale: 'small', food: null, label: '复印机狂吐十六份鼠臀特写！' },
    receipt:   { proto: 'paper_elec', scale: 'small', food: null, label: '收银小票像瀑布一样狂喷！' },
    ticket:    { proto: 'paper_elec', scale: 'small', food: null, label: '取票机狂吐三百张排队号！' },
    report:    { proto: 'paper_elec', scale: 'small', food: null, label: '报告机把体检单全撕碎了！' },
    key:       { proto: 'paper_elec', scale: 'small', food: null, label: '房卡像扑克一样飞满大堂！' },
    // 强风类（真正吹散污迹/粉尘/推开猫与纸片）
    fan:       { proto: 'gust',  scale: 'medium', food: null,     label: '通风机呼啸！把附近污物和粉尘全吹飞了' },
    air:       { proto: 'gust',  scale: 'medium', food: null,     label: '高压气泵拔管！气浪掀翻四周' },
    // 声光聚众/警报类
    listen:    { proto: 'crowd', scale: 'small',  food: null,     label: '电唱机魔音贯耳！猫和路人都凑过来了' },
    record:    { proto: 'crowd', scale: 'medium', food: null,     label: '对着麦克风一声尖叫！全场广播回荡' },
    bell:      { proto: 'alarm', scale: 'medium', food: null,     label: '电铃狂响！整层楼乱成一锅粥' },
    // 真实食材供给类
    steam:     { proto: 'food',  scale: 'small',  food: 'rice',   label: '蒸笼盖掀飞！热包子滚了出来' },
    bake:      { proto: 'food',  scale: 'small',  food: 'cheese', label: '烤炉飘香！奶酪面包滚落在地' },
    bag:       { proto: 'food',  scale: 'small',  food: 'banana', label: '零食袋咬穿！香甜果干撒一地' },
    shave:     { proto: 'food',  scale: 'small',  food: 'ice',    label: '刨冰机喷出一堆碎冰和甜筒' },
    grind:     { proto: 'food',  scale: 'small',  food: 'coffee', label: '磨豆机掀翻！咖啡豆滚满地板' },
    coffee:    { proto: 'food',  scale: 'small',  food: 'coffee', label: '手冲壶打翻！热咖啡香气四溢' },
    // 物理推倒/真刚体掉落类
    catalog:   { proto: 'knock', scale: 'small',  loose: 'carton', label: '目录抽屉翻倒！档案盒滚了一地' },
    stamp:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '红印泥打翻！踩一脚全是红印' },
    vinyl:     { proto: 'knock', scale: 'small',  loose: 'carton', label: '唱片箱翻倒！黑胶滑得像冰面' },
    wrap:      { proto: 'knock', scale: 'small',  loose: 'bucket', label: '花束与花桶撞翻！水撒一地' },
    weigh:     { proto: 'knock', scale: 'small',  loose: 'apple',  label: '台秤踩翻！水果滚得满地都是', food: 'banana' },
    measure:   { proto: 'knock', scale: 'small',  loose: 'can',    label: '卷尺弹飞打到货架！' },
    sew:       { proto: 'knock', scale: 'small',  loose: 'can',    label: '缝纫机线轴乱缠一团！' },
    chop:      { proto: 'knock', scale: 'small',  loose: 'bucket', label: '菜盆踩翻！菜叶与食材滚满地', food: 'chili' },
    books:     { proto: 'knock', scale: 'small',  loose: 'carton', label: '作业架撞倒！书本砸了一地' },
    blocks:    { proto: 'knock', scale: 'small',  loose: 'carton', label: '建筑模型台彻底塌了！' },
    frame:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '画架翻倒，颜料瓶滚落' },
    gauze:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '纱布架与药瓶撞翻一地！', food: 'glow' },
    tray:      { proto: 'knock', scale: 'small',  loose: 'can',    label: '餐盘架撞翻！叮当响彻全厅' },
    exhibit:   { proto: 'knock', scale: 'medium', loose: 'crate',  label: '展柜撞歪！珍贵船模滚落' },
    scope:     { proto: 'knock', scale: 'small',  loose: 'bottle', label: '显微镜切片摔碎！荧光样本漏出', food: 'glow' },
    view:      { proto: 'knock', scale: 'small',  loose: 'can',    label: '观景望远镜被撞歪了' }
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
      const d = CITY3D.districtAt(rec.px/TILE,rec.py/TILE)?.id;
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

  return {ACTIVITY_PROFILE, foodForCityAct, isElectricalRec};
})();
