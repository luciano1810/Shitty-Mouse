const StoryScript = (() => {
  'use strict';
  const CHAPTERS=[
    {id:1, code:'ch1_home',    title:'七年零鼠患',           area:'老城 · 家中'},
    {id:2, code:'ch2_oldtown', title:'街巷糊图初起',         area:'老城区 · 街巷'},
    {id:3, code:'ch3_cbd',     title:'公关广告洗地',         area:'海湾新城 · 12米大屏'},
    {id:4, code:'ch4_mirror',  title:'专家反水风波',         area:'镜湖 · 潮湾自然博物馆'},
    {id:5, code:'ch5_metro',   title:'全城围堵与轨交',       area:'潮湾轨道交通'},
    {id:6, code:'ch6_press',   title:'I AM SHITTY MOUSE',   area:'海湾中央站北侧广场'},
    {id:7, code:'ch7_port',    title:'公开亮相与港口震荡',   area:'南港工业区 · 东埠鱼市'},
    {id:8, code:'ch8_wetland', title:'一级保护水鼠反转',     area:'清岬岛 · 芦湾湿地'},
    {id:9, code:'ch9_islands', title:'外岛警报与重装出动',   area:'青岬灯塔 · 白帆岛'},
    {id:10,code:'ch10_martial',title:'重装戒严失控',         area:'全城最高戒严'},
    {id:11,code:'ch11_finale', title:'最大的玩具',           area:'帆影码头 · 白帆机场 · 核电站'}
  ];

  // 每种真实破坏事件对应的短标题与媒体口径（只记录玩家真正做过的！）
  const DEED_META={
    homeMess:        {short:'老宅地毯污渍案',      excuse:'扫地机自主艺术创作',         question:'老宅房东刚买防鼠险就出事，五十块清洗费为什么拿滴管拒赔？'},
    homeEscape:      {short:'老城门缝窜出灰影',    excuse:'过堂风卷起的塑料袋',         question:'老城住户门口亲眼看到不明毛团冲出来，贵司怎么解释？'},
    openingBooth:    {short:'老街零鼠患地推摊遭掀翻',excuse:'路过野猫撞翻了折叠桌',     question:'老街刚吹完七年零鼠患，地推摊就被老鼠当街掀翻，这怎么圆？'},
    eastPlaza:       {short:'老城东广场查勘站失守',excuse:'查勘箱摆放不稳自然倾倒',     question:'推销员一路逃进老城东广场，连查勘组长都被老鼠端了，贵司还不认？'},
    carChaos:        {short:'马路连环炸车事故',    excuse:'司机个人情绪波动与路面热胀', question:'老街马路接连打滑炸车，监控都拍到地面异物了还算司机情绪？'},
    airdrop:         {short:'高空神秘坠物袭击',    excuse:'高空热气流与候鸟迁徙巧合',   question:'多名路人拍到空中坠物糊图，贵司坚称热气流是在糊弄市民吗？'},
    shadowCinema:    {short:'骑楼影院十米巨影',    excuse:'放映机镜头沾灰',             question:'骑楼影院大银幕上爬过去十米巨影，全场观众都疯了，这也是镜头沾灰？'},
    wedding:         {short:'南湾酒店婚礼抢镜',    excuse:'婚庆公司请的助兴嘉宾',       question:'南湾酒店婚礼直播里窜进不明生物，新娘当场破防怎么赔？'},
    copier:          {short:'环贸十六份屁股复印件',excuse:'办公设备墨粉受潮自检',       question:'请问拒赔官，环贸写字楼吐出来的十六份神秘臀印原件怎么解释？'},
    mall:            {short:'中城商场货架大乱',    excuse:'购物车惯性自主补货',         question:'中城商场购物车和售货机全乱套了，这也算顾客自己没扶稳？'},
    liveHijack:      {short:'街头直播车遭抢镜',    excuse:'电视台信号串台',             question:'潮湾电视台街头直播当众遭袭，全城几十万人看着还说没有真凶？'},
    insSignFlip:     {short:'零拒赔牌短路变绝不赔付',excuse:'霓虹灯管正常老化闪烁',     question:'贵司总部外墙零拒赔霓虹牌当众闪成绝不赔付，是不是大实话？'},
    dinoFossil:      {short:'潮湾自然博物馆鉴定风波',excuse:'老教授眼神不好看走眼',       question:'潮湾自然博物馆的现场视频里，老鼠的尾巴都拍清楚了。贵司怎么回应？'},
    modernArt:       {short:'广场雕塑台三百万作品',excuse:'先锋行为艺术自然落灰',       question:'美术圈给广场雕塑台上的神秘作品估价三百万，贵司还坚持是普通污渍？'},
    mirrorChaos:     {short:'镜湖公园连环整蛊',    excuse:'游园秩序临时波动',           question:'镜湖公园推床和喷泉全失控了，现场记者拍到的糊影到底是什么？'},
    metroEscape:     {short:'地铁换乘甩脱追兵',    excuse:'早高峰乘客拥挤错觉',         question:'站台监控拍到它熟练坐地铁跨站，专家都把智商估到一百八了！'},
    portChaos:       {short:'南港冷库与货场瘫痪',  excuse:'仓储设备季节性检修',         question:'南港冷库和货场刚瘫痪，潮湾港股就暴跌，是不是遭到精准做空？'},
    fishMarket:      {short:'东埠鱼市活鱼大逃亡',  excuse:'海鲜生命力过于旺盛',         question:'东埠鱼市八万八拍中不明物体、活鱼全逃海里了，贵司赔不赔？'},
    villageChaos:    {short:'鹭湾渔村大锣与盐崩',  excuse:'传统民俗热身彩排',           question:'鹭湾渔村戏台和盐山乱成一锅粥，现场全是市民拍的视频！'},
    wetlandProtected:{short:'清岬湿地一级保护水鼠',excuse:'观鸟老法师长焦虚焦误判',     question:'生态保护局已经盖章一级保护水鼠并罚了两千万，贵司还敢抓吗？'},
    lighthouseSOS:   {short:'青岬灯塔假摩斯电码',  excuse:'海风吹动发报按键',           question:'青岬灯塔发出全岛被占领的摩斯电码，海事局都拉响警报了！'},
    artSwap:         {short:'海风美术馆名画变特写',excuse:'馆方临时更换抽象展品',       question:'白帆海风美术馆百万名画变成屁股特写，藏家都报警了！'},
    weatherBalloon:  {short:'北角灯塔鼠鼠横幅气球',excuse:'气象局创意科普活动',         question:'半座城抬头都看见挂着横幅的气象气球飞上天了！'},
    buildingCollapse:{short:'城区大楼当街坍塌',    excuse:'建筑进入自然拆迁周期',       question:'整栋楼都在眼前塌了，潮湾保险还是那句不予理赔吗？'},
    streetChaos:     {short:'街头连环滑倒骚乱',    excuse:'市民走路低头未看脚下',       question:'老街接连爆发连环滑倒和路人骚乱，全网糊图都传疯了！'}
  };

  const RECOGNIZE_LINES=[
    '卧槽！是发布会那只 SHITTY MOUSE！！快拍！',
    '就是它！直播里抢话筒那位鼠大师！',
    'SHITTY MOUSE 本尊来了！别往我鞋上签名啊！',
    '快拍快拍！发朋友圈今天点赞稳破十万！'
  ];
  const PROTECTED_LINES=[
    '等等…那是一级保护水鼠！别动！',
    '生态局说惊扰罚款两千万，立正敬礼！',
    '国宝驾到！大家赶紧让道别踩着它！'
  ];

  return {CHAPTERS, DEED_META, RECOGNIZE_LINES, PROTECTED_LINES};
})();
