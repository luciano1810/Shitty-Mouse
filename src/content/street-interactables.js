const StreetCatalogue = (() => {
  'use strict';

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
  function catalog(){
    const map = def => ({
      type: def.type, name: def.name, indoor: IN_TYPES.indexOf(def) >= 0,
      show: def.show, pts: def.pts || 0, stamina: def.stamina || 0,
      variants: def.variants.map(v => ({ key: v.key, label: v.label, hint: v.hint, tint: v.tint }))
    });
    return OUT_TYPES.map(map).concat(IN_TYPES.map(map));
  };

  return {OUT_TYPES, IN_TYPES, TYPE_BY_KEY, activities, shopMischief, shopVariants, catalog};
})();
if (typeof module !== 'undefined') module.exports = StreetCatalogue;
