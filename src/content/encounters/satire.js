function SatireEncounters(api){
  'use strict';
  const P=Math.PI, TAU2=TAU, T=TILE;
  const {addFX, dropFood, emitNews, emitQuote, groundAt, knockPerson, now, openSpot, slowPursuer, sound, stunCat, tell, tickRovingVehicle, triggerImpact} = api;
  const MORE_SPECS={
    roving_icecream_van:{id:'roving_icecream_van',vehicle:RoadFleet.variants.campaign,kind:'roving',name:'车尾贴满贷款单的反诈宣传车',label:'挠松胶带令车尾贷款单撒满街',announce:'反诈宣传车正高喊“切勿轻信高息贷款”，车尾却被人贴满零首付贷款小广告。',build:SatireScene.makeAntiFraudVanMesh,speed:3.9,
      npcs:[{name:'反诈宣传员',look:'guard',ai:'chaser_guard',dx:1.3,dz:0,followOffset:{dx:1.3,dz:0},idleLines:['切勿轻信零首付高息贷款！'],disruptLines:['车尾怎么贴满贷款小广告？！']}]},
    roving_armored_cash:{id:'roving_armored_cash',vehicle:RoadFleet.variants.cheque,kind:'roving',name:'潮湾保险“理赔一百万”泡沫支票花车',label:'翻开支票背面露出 ¥12.50 免责小字',announce:'潮湾保险拉着两米宽“理赔一百万”巨型支票巡游公关，背面印着密密麻麻的小字。',build:SatireScene.makeGiantCheckCarMesh,speed:3.4,
      npcs:[{name:'保险公关经理',look:'boss',ai:'fleeing_scammer',dx:1.3,dz:-.3,followOffset:{dx:1.3,dz:-.3},idleLines:['潮湾保险，理性理赔一百万！'],disruptLines:['背面免责小字别拍！！快遮住！']},
        {name:'围观市民',look:'shopper',ai:'protester',dx:-1.4,dz:-.4,followOffset:{dx:-1.4,dz:-.4},idleLines:['真赔一百万？'],disruptLines:['实际只赔十二块五？！别跑！']}]},
    roving_dog_walker:{id:'roving_dog_walker',propType:null,kind:'roving',name:'年薪三十万宠物情绪心理师',label:'刺激柴犬打破情绪量表评估',announce:'西装宠物心理师正拿着心理学量表，为一条柴犬进行“分离焦虑疏导”。',build:SatireScene.makePetTherapistMesh,speed:3.2,
      npcs:[{name:'宠物情绪心理师',look:'therapist',ai:'cat_blocker',dx:0,dz:-1.05,followOffset:{dx:0,dz:-1.05},idleLines:['这叫分离焦虑，先填量表。'],disruptLines:['客户狩猎自信爆棚！猫别打扰疗程！']}]},
    roving_street_sweeper:{id:'roving_street_sweeper',vehicle:RoadFleet.variants.sweeper,kind:'roving',name:'跨区互吹落叶的迎检环卫车',label:'踢倒行政区界牌引发两区混战',announce:'为迎接上级检查，环卫车正一丝不苟地把本区落叶全部扫过白线推去隔壁区。',build:SatireScene.makeBorderSweeperMesh,speed:3.5,
      npcs:[{name:'东区迎检环卫员',look:'cleaner',role:'cleaner',ai:'sweeper_rival',dx:1.1,dz:.9,idleLines:['扫过白线就归西区管了！'],disruptLines:['界牌倒了！落叶全吹回西区！']},
        {name:'西区迎检环卫员',look:'cleaner',role:'cleaner',ai:'sweeper_rival',dx:1.8,dz:-.3,idleLines:['休想往我们这边吹落叶！'],disruptLines:['这堆落叶明明是你们区的！']}]},
    roving_fruit_pickup:{id:'roving_fruit_pickup',vehicle:RoadFleet.variants.fruit,kind:'roving',name:'批发水果现场贴“高山有机”金标车',label:'掀翻金标贴纸卷揭穿现场造假',announce:'货车后厢工人正忙着给批发塑料筐苹果逐个贴上“¥68/个·高山有机”金标。',build:SatireScene.makeOrganicLabelTruckMesh,speed:3.6,
      npcs:[{name:'贴标水果商',look:'vendor',ai:'fleeing_scammer',dx:1.25,dz:-.8,followOffset:{dx:1.25,dz:-.8},idleLines:['贴上金标立刻升级六十八一个！'],disruptLines:['产地证明忘带了！先撤！']}]},
    roving_lion_dance:{id:'roving_lion_dance',kind:'street',name:'“开业大吉”紧挨“旺铺招租”现场',label:'搅乱队列让舞狮对着空铺磕头',announce:'左店敲锣打鼓请舞狮盛大开业，右店正在拆招牌搬家，魔幻商业生态尽收眼底。',build:SatireScene.makeOpeningVsRentMesh,
      npcs:[{name:'开业新店老板',look:'boss',ai:'boss_lecture',dx:-1.1,dz:.3,idleLines:['开业大吉！今年必成网红店！'],disruptLines:['拜错门了！隔壁昨天刚倒闭！！']},
        {name:'舞狮鼓手',look:'performer' in {}?'artist':'artist',ai:'performer',dx:-.5,dz:-.9,idleLines:['咚咚锵！招财进宝！'],disruptLines:['老板你没说拜哪边啊！']}]},
    street_fortune_teller:{id:'street_fortune_teller',kind:'street',name:'支持花呗分期的赛博算命摊',label:'踩倒收款码触发 0.01 元改卦',announce:'赛博算命摊声称路人血光之灾须购 ¥999 挡灾符，贴心支持十二期免息分期。',build:SatireScene.makeCyberFortuneMesh,
      npcs:[{name:'赛博算命大师',look:'sales',ai:'pitchman',dx:0,dz:-.85,idleLines:['血光之灾九九九，支持十二期免息！'],disruptLines:['收款一分钱……小凶也能凑合过！']}]},
    street_karaoke_booth:{id:'street_karaoke_booth',kind:'street',name:'情绪宣泄付费尖叫亭（¥20/分钟）',label:'抢先吱一声触发“已治愈”结束计费',announce:'社畜刚扫码准备在付费尖叫亭大哭一场，分贝感应器已进入待机状态。',build:SatireScene.makeScreamBoothMesh,
      npcs:[{name:'扫码哭泣社畜',look:'worker',ai:'seated_victim',dx:0,dz:0,idleLines:['刚付了二十块，让我酝酿下眼泪…'],disruptLines:['我还没来得及哭怎么就已治愈了？！']}]},
    street_sugar_art:{id:'street_sugar_art',propType:'crate',kind:'street',name:'“100%中奖”暗箱磁铁抽奖摊',label:'踢掉底座磁铁令转盘真的中特等奖',announce:'号称百分百中奖的街头大转盘，指针已经连续三十次精准停在“谢谢惠顾”。',build:SatireScene.makeRiggedWheelMesh,
      npcs:[{name:'暗箱抽奖摊主',look:'vendor',ai:'fleeing_scammer',dx:0,dz:-.9,idleLines:['百分百中奖！再来一次！'],disruptLines:['系统维护！本摊依法当场注销！']},
        {name:'连续三十次惠顾路人',look:'shopper',ai:'protester',dx:.9,dz:.9,idleLines:['怎么又是谢谢惠顾？'],disruptLines:['磁铁掉出来了！别跑赔钱！']}]},
    street_massage_chair:{id:'street_massage_chair',kind:'street',name:'“起身需付38元”霸王扫码按摩椅',label:'咬断电源线解救被夹腿路人',announce:'路人坐上“免费体验 1 分钟”按摩椅后被气囊夹住腿，屏幕弹窗催缴解锁费。',build:SatireScene.makeTrapChairMesh,
      npcs:[{name:'被夹腿路人',look:'worker',ai:'seated_victim',tag:'flee',dx:0,dz:.15,seated:true,idleLines:['救命！起不来了还要收三十八！'],disruptLines:['谢谢鼠恩人救命！再也不坐免费椅！']}]},
    street_pancake_flip:{id:'street_pancake_flip',kind:'street',name:'十人九黄牛的网红代购煎饼摊',label:'当面叼走双倍代购价煎饼',announce:'网红煎饼摊前排着十个人，其中九个都是黄牛，正熟练向唯一真顾客报出翻倍价。',build:SatireScene.makeScalperPancakeMesh,
      npcs:[{name:'代购黄牛甲',look:'sales',ai:'fleeing_scammer',dx:1.0,dz:.25,idleLines:['现成煎饼加价两倍拿走！'],disruptLines:['代购商品概不退换！溜了！']},
        {name:'代购黄牛乙',look:'sales',ai:'fleeing_scammer',dx:1.8,dz:.25,idleLines:['不用排队，双倍立取！'],disruptLines:['被老鼠叼走了不归我管！']},
        {name:'唯一真顾客',look:'shopper',ai:'protester',dx:2.6,dz:.25,idleLines:['你们前面九个全是黄牛？！'],disruptLines:['花两倍价钱就闻了个味儿！别跑！']}]},
    street_bubble_tea_line:{id:'street_bubble_tea_line',kind:'street',name:'排队三小时“最后十杯”奶茶长龙',label:'碰倒限购牌打破稀缺性幻觉',announce:'“每日限购最后十杯”招牌前已排队三小时，其实后厨冰柜里堆满了同款原料。',build:SatireScene.makeBubbleTeaLineMesh,
      npcs:[{name:'排三小时打卡族',look:'influencer',ai:'queue_mob',dx:1.0,dz:0,idleLines:['听说只剩最后十杯了！'],disruptLines:['后厨全是原料？！白排三小时！']},
        {name:'奶茶跟风顾客',look:'shopper',ai:'queue_mob',dx:1.85,dz:0,idleLines:['买到必须发朋友圈！'],disruptLines:['合着最后十杯每天补八百次啊！']},
        {name:'排队打工人',look:'worker',ai:'queue_mob',dx:2.7,dz:0,idleLines:['快轮到我了吧…'],disruptLines:['突然觉得也没那么好喝，散了！']}]},
    street_drone_show:{id:'street_drone_show',propType:'kiosk',kind:'street',name:'“低空经济示范”无人机返航现场',label:'踩断中继箱触发“欠费返航”播报',announce:'老板正对镜头吹嘘全自主低空经济，六架示范无人机全靠脚边廉价中继箱续命。',build:SatireScene.makeLowAltDroneMesh,
      npcs:[{name:'低空示范老板',look:'boss',ai:'fleeing_scammer',dx:1.0,dz:0,idleLines:['全自主低空生态！颠覆行业！'],disruptLines:['别拍别拍！那是测试版续费提示！']},
        {name:'跟拍媒体记者',look:'reporter',ai:'photographer',dx:-1.2,dz:1.1,idleLines:['正在直播低空示范现场！'],disruptLines:['无人机全掉老板头上了！快拍！']}]},
    street_treadmill_demo:{id:'street_treadmill_demo',kind:'street',name:'“退卡需移民证明”健身地推摊',label:'掀翻立牌露出背面退卡霸王条款',announce:'健身地推小哥堵住人行道狂吹“办年卡立减两千”，死活不让人看立牌背面。',build:SatireScene.makeGymContractMesh,
      npcs:[{name:'健身地推小哥',look:'sales',ai:'pitchman',dx:0,dz:.85,idleLines:['帅哥游泳健身了解一下！立减两千！'],disruptLines:['猫猫你也办张宠物年卡呗！']}]},
    street_cotton_candy:{id:'street_cotton_candy',kind:'street',name:'¥58“纯手工古早味”空气棉花糖',label:'一爪拍扁还原一克白糖真相',announce:'售价 ¥58 的“零添加手作棉花糖”大如气球，其实 99% 的体积都是优质空气。',build:SatireScene.makeAirCottonMesh,
      npcs:[{name:'空气棉花糖摊主',look:'vendor',ai:'pitchman',dx:0,dz:-.9,idleLines:['纯手工零添加五十八一根！'],disruptLines:['我们卖的是蓬松的梦想！']}]},
    street_photobooth:{id:'street_photobooth',kind:'street',name:'¥99“AI智绘精英证件照”自助亭',label:'按错风格键把顾客修成西装仓鼠',announce:'自助亭号称用 AI 赋予普通人高管精英气质，收费 ¥99 且不支持预览退款。',build:SatireScene.makeAIPhotoBoothMesh,
      npcs:[{name:'拍精英照顾客',look:'worker',ai:'photographer',dx:.6,dz:1.2,idleLines:['九十九块能修出高管气质吗？'],disruptLines:['修成西装仓鼠了……居然比本人精神！']}]},
    street_trampoline_promo:{id:'street_trampoline_promo',kind:'street',name:'¥300/节“教孩子正确走路”早教摊',label:'上垫子示范标准步态抢尽风头',announce:'早教机构正收取 ¥300 一节的体能课，严肃教授小朋友“如何迈出左脚再迈右脚”。',build:SatireScene.makeWalkClassMesh,
      npcs:[{name:'步态早教教练',look:'sales',ai:'pitchman',dx:-1.25,dz:0,idleLines:['三百一节，专业教迈左脚和右脚！'],disruptLines:['这是仿生核心训练！别学老鼠！']},
        {name:'录课家长',look:'shopper',ai:'photographer',dx:1.3,dz:.9,idleLines:['老师迈左脚真的要三百一节吗？'],disruptLines:['老鼠走得比外教还标准！快录！']}]},
    street_manhole_steam:{id:'street_manhole_steam',kind:'street',name:'“工期三天”已围挡两年的复古护栏',label:'碰倒围挡揭穿里面根本没挖坑',announce:'路边围挡上挂着“文明施工·三天完工”，里面的杂草已经比施工牌还高。',build:SatireScene.makeTwoYearFenceMesh,
      npcs:[{name:'论证期负责人',look:'boss',ai:'boss_lecture',dx:1.5,dz:.4,idleLines:['工期三天，目前正处于充分论证阶段。'],disruptLines:['护栏怎么倒了！快把杂草挡住！']}]},
    street_balloon_arch_clown:{id:'street_balloon_arch_clown',kind:'street',name:'“带病坚持微笑服务”促销小丑',label:'扎破气球帮疲惫小丑提前下班',announce:'面具画着夸张大笑的促销小丑正不停叹气：“什么时候才能发完这堆气球下班。”',build:SatireScene.makeTiredClownMesh,
      npcs:[{name:'渴望下班的促销小丑',look:'clown',ai:'slacker_worker',dx:-.35,dz:0,idleActivity:'yawnStretch',idleLines:['什么时候才能发完气球下班……'],disruptLines:['谢谢你！我终于能摘下面具下班了！']}]},
    wx_fog_mimic:{id:'wx_fog_mimic',kind:'weather',weather:['fog'],name:'大雾天能见度2米强拍政绩合影',label:'蹲进白雾镜头正中抢占C位',announce:'大雾里两米外啥都看不见，摄影师仍对着白雾高喊“非常好，领导表情很清晰”。',build:SatireScene.makeFogPhotoCrewMesh,
      npcs:[{name:'微笑合影团长',look:'boss',ai:'boss_lecture',dx:0,dz:-.95,idleLines:['保持微笑！雾再大也要拍出精气神！'],disruptLines:['很有发展意境！这张放首页！']},
        {name:'随行干事',look:'worker',ai:'queue_mob',dx:-.85,dz:-.95,idleLines:['两米外啥也看不见啊…'],disruptLines:['镜头里多了一只老鼠领导！']},
        {name:'大雾摄影师',look:'reporter',ai:'photographer',dx:.55,dz:1.25,idleLines:['非常好！领导表情很清晰！'],disruptLines:['成片白茫茫一片，意境拉满！']}]},
    wx_rain_delivery_boat:{id:'wx_rain_delivery_boat',kind:'weather',weather:['rain','storm'],name:'雨天“绝不调休”硬核打卡点',label:'碰歪人脸机让追猫刷成全勤员工',announce:'积水漫过脚踝，HR 仍举着人脸识别打卡机喊“迟到一分钟按旷工半天处理”。',build:SatireScene.makeRainCheckinMesh,
      npcs:[{name:'撑伞监督HR',look:'guard',ai:'chaser_guard',tag:'hr',dx:.95,dz:0,hasUmb:true,idleLines:['暴雨绝不调休！迟到扣半天！'],disruptLines:['叮！那只猫已打卡，不许早退！']}]},
    wx_heat_iceblock:{id:'wx_heat_iceblock',kind:'weather',weather:['clear'],name:'高温天“心静自然凉”露天团建课',label:'踢断老板专属冷风机电源',announce:'老板坐在遮阳伞下吹冷风机，台下暴晒员工正齐声朗诵“我爱工作不觉得热”。',build:SatireScene.makeHeatTeambuildMesh,
      npcs:[{name:'伞下冷风老板',look:'boss',ai:'boss_lecture',dx:0,dz:-.8,idleLines:['心静自然凉！年轻人要吃得苦！'],disruptLines:['冷风机停了！热死了立刻回空调房！']},
        {name:'暴晒员工甲',look:'worker',ai:'slacker_worker',dx:-.8,dz:1.15,idleActivity:'yawnStretch',idleLines:['我爱工作不觉得热……好晕…'],disruptLines:['老板破防了！冲回空调房！']},
        {name:'暴晒员工乙',look:'worker',ai:'slacker_worker',dx:.8,dz:1.15,idleActivity:'yawnStretch',idleLines:['心静自然凉……汗进眼睛了…'],disruptLines:['团建散伙啦！谢谢鼠鼠！']}]},
    time_morning_jianbing:{id:'time_morning_jianbing',kind:'time',timeOfDay:'morning',name:'“只收现金但找不开零钱”倔强早点摊',label:'当面叼走油条打破找零僵局',announce:'早点摊主坚持复古拒收扫码却也找不开百元大钞，整条早高峰队列彻底僵持。',build:SatireScene.makeCashOnlyBreakfastMesh,
      npcs:[{name:'倔强早点摊主',look:'vendor',ai:'pitchman',dx:0,dz:-.85,idleLines:['只收现金！扫码没有烟火气！'],disruptLines:['油条被叼走了！那两块钱算了！']},
        {name:'早高峰僵持上班族',look:'worker',ai:'queue_mob',dx:1.1,dz:.7,idleLines:['我只有一百块，大哥扫个码吧！'],disruptLines:['终于破局了！上班要迟到了！']}]},
    time_noon_nap_hammock:{id:'time_noon_nap_hammock',kind:'time',timeOfDay:'noon',name:'“午休半小时但禁闭眼”折叠椅',label:'碰松支架吓醒戴假眼罩的白领',announce:'打工人躲在树荫折叠椅上戴着“画了睁眼”的眼罩偷睡，随时准备回复收到。',build:SatireScene.makeNoonFoldChairMesh,
      npcs:[{name:'戴假眼罩白领',look:'worker',ai:'slacker_worker',dx:0,dz:.15,seated:true,idleActivity:'doze',idleLines:['呼…收到老板…呼…'],disruptLines:['收到老板马上改！吓死我了！']}]},
    time_night_square_projector:{id:'time_night_square_projector',kind:'time',timeOfDay:'night',name:'每三分钟插播保险广告的免费电影',label:'踩掉电源线换来观众起立鼓掌',announce:'广场免费放电影，但每三分钟插播两分钟潮湾保险广告，观众早已麻木。',build:SatireScene.makeAdMovieMesh,
      npcs:[{name:'麻木观影市民甲',look:'shopper',ai:'slacker_worker',dx:-.8,dz:1.6,idleActivity:'doze',idleLines:['怎么又是潮湾保险广告…'],disruptLines:['终于黑屏清净了！鼓掌！！']},
        {name:'麻木观影市民乙',look:'elder',ai:'slacker_worker',dx:.8,dz:1.6,idleActivity:'doze',idleLines:['正片一共就三分钟吧…'],disruptLines:['这黑屏节奏比广告好看多了！']}]},
    indoor_cafe_latte_art:{id:'indoor_cafe_latte_art',kind:'indoor',room:'dining',name:'¥88“大师屏息手冲拉花”仪式',label:'打个喷嚏令天鹅变抽象鼠头',announce:'精品咖啡师正要求全场保持绝对肃静，以观赏 ¥88 一杯的灵魂拉花仪式。',build:SatireScene.makeCafeLatteMesh,
      npcs:[{name:'手冲拉花大师',look:'barista',ai:'performer',dx:0,dz:-.75,idleLines:['请全场屏息，感受八十八块的灵魂拉花…'],disruptLines:['限定暗黑鼠拿铁，改价一百二十八！']}]},
    indoor_office_coffee_flood:{id:'indoor_office_coffee_flood',propType:'kiosk',kind:'indoor',room:'office',name:'“刷工牌日限0.5杯”抠门咖啡机',label:'连按故障键替全层员工续满杯',announce:'写字楼号称无限量免费咖啡，但刷工牌每天限额 0.5 杯，员工正集体研究卡 Bug。',build:SatireScene.makeOfficeCoffeeLimitMesh,
      npcs:[{name:'卡Bug程序员',look:'programmer',ai:'slacker_worker',dx:-.95,dz:.85,idleActivity:'phoneCheck',idleLines:['每天限额零点五杯也太抠了…'],disruptLines:['喝上整杯免费咖啡了！谢谢鼠总！']},
        {name:'续杯白领',look:'worker',ai:'slacker_worker',dx:.95,dz:.85,idleActivity:'phoneCheck',idleLines:['刷两次工牌都出不来水…'],disruptLines:['快接满！行政部明天肯定改新规！']}]},
    indoor_mall_mannequin:{id:'indoor_mall_mannequin',propType:null,kind:'indoor',room:'retail',name:'省电不开空调站着睡着的真保安',label:'推倒假人砸醒被试戴帽子的保安',announce:'商场为省电关掉空调，巡逻保安靠墙站着睡着，已被两位顾客当成假人试戴帽子。',build:SatireScene.makeMallGuardMannequinMesh,
      npcs:[{name:'站着打盹的真保安',look:'guard',ai:'slacker_worker',dx:1.17,dz:0,idleActivity:'doze',idleLines:['呼……商场不开空调好闷……'],disruptLines:['谁给我戴的遮阳帽？！谁推的假人！']}]},
    indoor_hotel_buffet_choco:{id:'indoor_hotel_buffet_choco',propType:'crate',kind:'indoor',room:'hotel',name:'“仅供合影严禁食用”纯蜡甜品塔',label:'当场啃出蜡块揭穿大堂摆设',announce:'五星酒店大堂摆着奢华五层巧克力甜品塔，底座贴着极小字样：“纯石蜡工艺品”。',build:SatireScene.makeHotelWaxDessertMesh,
      npcs:[{name:'大堂值班经理',look:'boss',ai:'chaser_guard',dx:1.25,dz:0,idleLines:['仅供尊贵宾客拍照，切勿触碰。'],disruptLines:['底部明明贴了三毫米石蜡提示！']}]},
    indoor_gym_yoga_balls:{id:'indoor_gym_yoga_balls',propType:'kiosk',kind:'indoor',room:'gym',name:'买了私教课但教练全程刷手机',label:'滚球撞飞手机露出“今日业绩0”',announce:'学员正花着 ¥500 一节私教费独自做深蹲，旁边私教专心刷手机丝毫没抬头。',build:SatireScene.makeGymSlackingCoachMesh,
      npcs:[{name:'全程刷手机私教',look:'sales',ai:'fleeing_scammer',dx:1.2,dz:-.7,idleActivity:'phoneCheck',idleLines:['继续深蹲，我在云端看你心率呢…'],disruptLines:['今日卖课业绩零别被拍到！！']},
        {name:'花五百一节的学员',look:'shopper',ai:'protester',dx:-1.1,dz:.75,idleLines:['教练我姿势对吗？你怎么不抬头？'],disruptLines:['五百一节请你站旁边刷短视频？！']}]},
    indoor_apt_mahjong:{id:'indoor_apt_mahjong',kind:'indoor',room:'residential',name:'自动麻将桌自摸清一色瞬间',label:'一爪拍下洗牌键吞掉绝世大胡',announce:'屋里刚喊出“自摸清一色！”，自动麻将桌中央那枚绿色洗牌键显得格外诱人。',build:SatireScene.makeAptMahjongMesh,
      npcs:[{name:'自摸清一色牌友',look:'elder',ai:'seated_victim',dx:1.12,dz:0,seated:true,idleLines:['自摸！清一色！！快给钱！'],disruptLines:['我等了一辈子的清一色被洗没了！！']},
        {name:'暗暗点赞牌友甲',look:'shopper',ai:'slacker_worker',dx:-1.12,dz:0,seated:true,idleActivity:'greet',idleLines:['完了这把要输惨…'],disruptLines:['哎呀太可惜了（暗暗点赞）！']},
        {name:'暗暗点赞牌友乙',look:'worker',ai:'slacker_worker',dx:0,dz:1.12,seated:true,idleActivity:'greet',idleLines:['能不能重洗啊…'],disruptLines:['天意如此！谢谢好老鼠！']}]}
  };

  // 31 个事件冷峻讽刺结算
  const RESULTS={
    roving_icecream_van:['click','#ffe159','反诈宣传车尾贷款小广告撒满街！巡逻员一边高喊防诈骗一边狂捡贷款单！','这反诈车怎么自己发贷款广告？！','被满街贷款单糊住了眼！','别捡传单了先抓老鼠！','icecreamVan','icecreamVan',[]],
    roving_armored_cash:['crash','#ffd84d','两米“理赔一百万”支票翻面露出小字：“实际赔付 ¥12.50，其余为精神额度”！','潮湾保险果然还是老配方！','围观嘘声震得猫耳朵发麻！','快把支票翻回去别让记者拍！','armoredCash','armoredCash',[]],
    roving_dog_walker:['click','#ffae52','柴犬挣脱绳索狂追主角！年薪三十万心理师淡定记录：“客户今日狩猎自信爆棚。”','心理师你先拉住狗再做笔记啊！','两条腿的心理师和四条腿的狗撞一起了！','他说这叫自然情绪释放！','dogWalker','dogWalker',[]],
    roving_street_sweeper:['crash','#63e28f','行政区界牌倒地！两区环卫员隔着白线互吹同一堆落叶陷入僵局！','这堆落叶明明是你们区的！','被两台吹风机夹在中间吹成中分！','快停下别往我鞋上吹落叶！','streetSweeper','streetSweeper',[]],
    roving_fruit_pickup:['click','#ffd24c','“¥68高山有机”金标卷翻倒，一张精准贴在追击猫脑门上变“高山有机猫”！','好家伙批发苹果现场升级高山有机！','脑门贴金标看不清前面了！','这批苹果产地证明先查一下！','fruitPickup','fruitPickup',['banana']],
    roving_lion_dance:['crash','#ff5252','舞狮队走错门对着隔壁“旺铺招租”空铺连磕三个响头，新店老板脸绿了！','拜错门了隔壁昨天刚倒闭！！','被锣鼓和老板的叹气声震懵！','这招租牌比新招牌还显眼！','lionDance','lionDance',[]],
    street_fortune_teller:['click','#63e2ff','收款码播报“收款 0.01 元”！大师面无表情改口：“其实小凶也能凑合过。”','给一分钱就把血光之灾改小凶了？！','被大师变脸速度看呆了！','这算命还带动态定价的？！','fortuneTeller','fortuneTeller',[]],
    street_karaoke_booth:['click','#3cd48c','主角抢先吱了一声！尖叫亭立刻弹门结账：“恭喜您已彻底治愈，欢迎下次消费！”','我花二十块还没来得及哭呢！！','被突然弹开的亭门顶了个跟头！','机器坚称他已经被一只老鼠治愈了！','karaokeBooth','karaokeBooth',[]],
    street_sugar_art:['click','#ffe159','踢掉暗藏磁铁后转盘首次停在特等奖！摊主立刻挂牌：“系统维护，本摊依法注销。”','中奖了你怎么当场注销摊位啊！！','追击猫被维权路人挤出摊外！','摊主称磁铁属于“防风配重”！','sugarArt','sugarArt',[]],
    street_massage_chair:['click','#ff7896','主角咬断电源救出被夹腿路人！路人边逃边热泪盈眶：“谢谢鼠恩人救命！”','免费一分钟起身要三十八太黑了！','被逃跑路人顺脚绊了一跤！','客服声称“夹腿属于深度穴位挽留”！','massageChair','massageChair',[]],
    street_pancake_flip:['click','#ffe07a','主角当面叼走刚付完双倍代购价的煎饼！九个黄牛异口同声：“代购商品概不退换。”','我花两倍价钱就闻了个味儿？！','九个黄牛一哄而散堵住了路！','全队十个人里九个是职业黄牛！','pancakeFlip','pancakeFlip',['rice']],
    street_bubble_tea_line:['crash','#ff7896','限购牌倒地露出后厨满柜同款原料，排了三小时的长龙瞬间沉默散伙！','合着“最后十杯”每天补八百次啊！','散伙的人群把追击猫挤成猫饼！','大家突然觉得这奶茶也没那么好喝！','bubbleTeaLine','bubbleTeaLine',['milk','coffee']],
    street_drone_show:['click','#63f0ff','中继箱断电！六架低空示范无人机齐刷刷落回老板头顶播报：“电量不足请续费。”','这就是号称全自主的低空经济？！','无人机精准降落把追猫逼退！','老板正忙着挡住镜头不让拍！','droneShow','droneShow',[]],
    street_treadmill_demo:['crash','#ffae52','立牌翻面露出“退卡需提供移居火星证明”！围观路人作鸟兽散，销售转头向猫递传单！','这退卡条款是给人写的吗？！','销售居然问我办不办宠物年卡！','别塞传单了我在追老鼠！','treadmillDemo','treadmillDemo',[]],
    street_cotton_candy:['click','#ffb8d0','一爪拍扁 ¥58 网红棉花糖瞬间缩成硬币大小！顾客盯着手里一克白糖陷入沉默。','五十八块买了一袋高质量空气……','围观路人笑得挡住了去路！','摊主解释“卖的是蓬松的梦想”！','cottonCandy','cottonCandy',[]],
    street_photobooth:['click','#63f0ff','¥99 AI 证件照把顾客修成一只西装仓鼠，顾客端详三秒竟满意点赞：“比本人有精神！”','这 AI 审美居然挺客观的！','屏幕上的西装仓鼠把追猫看愣了！','顾客决定就用这张去投简历！','photobooth','photobooth',[]],
    street_trampoline_promo:['click','#42a8f5','主角在 ¥300 一节的“教走路早教垫”上走了段猫步，家长惊呼：“比我家娃体态标准！”','三百一节教走路不如报老鼠班！','家长正举手机拍主角示范步态！','外教坚称这是“仿生核心训练”！','trampolinePromo','trampolinePromo',[]],
    street_manhole_steam:['crash','#f5ae29','挂着“工期三天”已围挡两年的护栏倒下——里面根本没挖坑，只长了一人高杂草！','围了两年感情一铲子都没挖过？！','被杂草里的铁锹绊了个跟头！','负责人称“正处于充分论证阶段”！','manholeSteam','manholeSteam',[]],
    street_balloon_arch_clown:['click','#ffe159','扎破最后一束气球帮促销小丑提前下班！小丑真诚鞠躬道谢并顺手挡住了追兵！','谢谢你，我终于能摘下面具回家了！','小丑居然故意站在路中间发传单挡我！','这小丑怎么在帮老鼠指路？！','balloonClown','balloonClown',[]],
    wx_fog_mimic:['click','#cbd8e6','主角蹲进大雾政绩合影正中！团长盯着一团白雾欣慰称赞：“很有发展意境！”','两米外啥也看不见拍个寂寞啊！','追击猫在浓雾里撞上了三脚架！','摄影师坚持说已拍清全员笑脸！','fogMimic','fogMimic',[]],
    wx_rain_delivery_boat:['click','#3cd48c','雨天人脸打卡机被碰歪，把路过的追击猫识别成了“本月全勤模范员工”！','叮！打卡成功！全勤奖两百元！','我一只猫怎么突然要上班了喵？！','HR 坚持猫已经打卡就不能早退！','rainDuckBoat','rainDuckBoat',[]],
    wx_heat_iceblock:['click','#8be4ff','踢断老板专属冷风机电源后，刚才还在讲“心静自然凉”的老板秒改口：“立刻回空调房！”','原来老板的心也不够静啊！','员工欢呼冲回室内把追猫挤飞！','这团建鸡汤凉得比冰扇还快！','heatIceblock','heatIceblock',[]],
    time_morning_jianbing:['click','#ffc64c','主角当面叼走一根油条，终于打破“拒收扫码又找不开零钱”的早高峰死锁！','算了算了那两块钱我不要了快走吧！','早高峰排队的人群终于散开了！','老板坚持称“扫码没有烟火气”！','morningJianbing','morningJianbing',['rice']],
    time_noon_nap_hammock:['crash','#52c8a8','折叠椅塌陷吓醒戴“画睁眼眼罩”的白领，他落地瞬间条件反射高喊：“收到老板马上改！”','吓死我了以为老板来巡查午睡了！','被折叠椅腿夹住尾巴！','这年头午睡都得装睁着眼！','noonHammock','noonHammock',[]],
    time_night_square_projector:['click','#ffe178','踩掉电源线令满屏保险广告瞬间黑屏，全场免费观影群众竟起立鼓掌：“比广告好看！”','终于清净了！这黑屏节奏真好！','起立鼓掌的观众把追猫挡得严严实实！','主办方称黑屏属于“沉浸式留白”！','nightProjector','nightProjector',[]],
    indoor_cafe_latte_art:['splat','#c8884e','一个喷嚏吓抖 ¥88 拉花大师！天鹅变鼠头，大师灵机一动改名“限定暗黑鼠拿铁 ¥128”！','涨价四十块就因为多了一只老鼠？！','浇了一脑门精品耶加雪菲！','居然真有顾客扫码买单了！','cafeLatte','cafeLatte',['coffee','milk']],
    indoor_office_coffee_flood:['splash','#fff5e6','主角卡坏“日限 0.5 杯”抠门咖啡机，全层打工人终于泪目喝上了人生第一整杯免费咖啡！','公司终于舍得给满杯了！谢谢鼠总！','抢咖啡的员工把追猫挤出门外！','行政部正连夜起草限额 0.25 杯新规！','officeCoffeeFlood','officeCoffeeFlood',['coffee']],
    indoor_mall_mannequin:['crash','#ff7896','假人倒下砸醒省电不开空调站着睡着的真保安，他头顶还戴着顾客刚试戴的遮阳帽！','这尊假人怎么还会打呼噜还说话？！','保安醒来一头雾水差点抓错同事！','物业解释不开空调是为了低碳环保！','mallMannequin','mallMannequin',[]],
    indoor_hotel_buffet_choco:['click','#6e3818','主角当众啃出一块纯石蜡！五星酒店大堂五层奢华甜品塔竟是纯蜡摆设，宾客瞬间破防！','我刚才还差点伸手沾草莓吃呢！！','啃了一口蜡块的追猫原地怀疑猫生！','大堂经理强调“底部贴了三毫米提醒”！','hotelChoco','hotelChoco',[]],
    indoor_gym_yoga_balls:['crash','#9e63ff','滚球撞飞全程刷手机的私教手机，屏幕赫然显示“今日卖课业绩：0”，学员彻底醒悟！','我花五百一节请你站旁边刷短视频？！','被滚落的瑜伽球绊得东倒西歪！','私教辩称“是在云端监控您的心率”！','gymYogaBalls','gymYogaBalls',[]],
    indoor_apt_mahjong:['crash','#2d8a58','自动麻将桌洗牌键被拍下！瞬间吞掉“自摸清一色”，全屋牌友悲鸣响彻整栋楼！','我等了一辈子的清一色被老鼠洗没了！！','满屋悲痛牌友把门口堵得水泄不通！','另外三家表面安慰实则暗暗点赞！','aptMahjong','aptMahjong',[]]
  };

  function disruptMore(ev,ctx){
    const cfg=RESULTS[ev.id];
    if(!cfg)return false;
    const [sfxId,col,msg,pMsg,cMsg,uMsg,newsId,quoteId,foods]=cfg;
    const {spot,people,cats,pur,foodMult,catStunMult}=ctx;
    const impactIds=new Set(['street_drone_show','street_manhole_steam','indoor_mall_mannequin','indoor_gym_yoga_balls','street_treadmill_demo']);
    if(impactIds.has(ev.id)){
      triggerImpact(ev,ev.x,ev.y,{
        r:ev.id==='street_drone_show'?2.1:1.75,amount:ev.id==='street_drone_show'?10:7,
        blast:ev.id==='street_drone_show',glass:ev.id==='indoor_mall_mannequin'||ev.id==='street_drone_show',
        // 翻牌冲击仍作用于周围物品，翻转中的展牌只排除本次自身命中。
        exclude:ev.id==='street_treadmill_demo'?ev.part:null,
        shake:.35,col,sfx:sfxId,label:ev.name
      });
    }else{
      sound(ev,sfxId);
      ring(ev.x,ev.y,col,14,175,.42);
    }
    if(ev.kind==='roving'&&ev.id!=='roving_dog_walker'){
      ev.runDrift=(Math.random()<.5?1:-1)*.32;
    }
    tell(ev,msg,col,18);
    if(ev.mesh?.screen)ev.mesh.screen.visible=true;
    if(ev.mesh?.blackOut)ev.mesh.blackOut.visible=true;
    if(ev.mesh?.foam)ev.mesh.foam.visible=true;
    if(ev.mesh?.bunch)ev.mesh.bunch.visible=false;
    for(const fk of foods){
      for(let i=0;i<foodMult;i++)dropFood(ev.x+(Math.random()-.5)*120,ev.y+(Math.random()-.5)*120,fk);
    }
    if(ev.id==='roving_icecream_van'){
      for(let i=0;i<8;i++){
        const bill=encounterPart('贷款小广告',(box)=>{box(0xffe159,0,0,0,.22,.02,.14);});
        const ang=i/8*TAU2,sx=ev.x/T,sz=ev.y/T;
        addFX(bill,1.3,(m,u)=>{
          m.position.set(sx+Math.cos(ang)*2.8*u,ev.baseY+1.2+Math.sin(u*P)*1.6-u*.6,sz+Math.sin(ang)*2.8*u);
          m.rotation.set(u*7,u*8,u*5);
        });
      }
    }
    for(const n of people)knockPerson(n,ev,pMsg,2.8);
    for(const c of cats)stunCat(c,4.5*catStunMult,cMsg);
    for(const u of pur)slowPursuer(u,3.8,uMsg);
    emitNews(newsId,spot);emitQuote(quoteId);
    return true;
  }
  function tickMore(ev,dt){
    const t=now(),m=ev.mesh;
    if(!m||!MORE_SPECS[ev.id])return false;
    if(ev.kind==='roving'){
      if(ev.id==='roving_dog_walker'){
        const spd=ev.disrupted?5.5:ev.speed;
        const nx=ev.x+Math.sin(ev.yaw)*spd*dt*T,ny=ev.y+Math.cos(ev.yaw)*spd*dt*T;
        if(openSpot(nx,ny,16)){ev.x=nx;ev.y=ny;}else ev.yaw+=P*.5;
        ev.baseY=groundAt(ev.x,ev.y);
        m.position.set(ev.x/T,ev.baseY,ev.y/T);
        m.rotation.y=ev.yaw;
        if(m.dog)m.dog.position.y=Math.abs(Math.sin(t*(ev.disrupted?16:7)))*.1;
        return true;
      }
      // 反诈宣传车 / 百万支票花车 / 迎检环卫车 / 贴标水果货车：全走真实失控碰撞与破坏！
      tickRovingVehicle(ev,dt,{
        runSpeed:8.8,radius:2.5,amount:14,maxRun:2.3,
        label:ev.name+'失控撞毁',
        crashMsg:ev.id==='roving_armored_cash'
          ?'百万支票花车一头撞毁路边设施，车身贴着“理性理赔”四个大字！'
          :ev.id==='roving_icecream_van'
          ?'反诈宣传车失控撞停，大喇叭仍在循环播报“请保持冷静”！'
          :'失控作业车一头撞毁沿街设施停稳，冒起阵阵白烟！'
      });
      if(m.check&&ev.disrupted)m.check.rotation.y+=(P-m.check.rotation.y)*Math.min(1,dt*8);
      if(m.flyers&&ev.disrupted)m.flyers.visible=false;
      if(m.sign&&ev.disrupted){
        const a=m.sign.rotation.z+=(1.35-m.sign.rotation.z)*Math.min(1,dt*9);
        m.sign.position.x=1.45*(1-Math.cos(a));
        MeshKit.rest(m.sign);
      }
      return true;
    }
    if(ev.id==='roving_lion_dance'){
      if(!ev.disrupted){if(m.head)m.head.position.y=Math.abs(Math.sin(t*7))*.2;}
      else if(m.head){m.head.rotation.y+=(P/2-m.head.rotation.y)*Math.min(1,dt*8);m.head.rotation.x=Math.sin(t*8)*.35;}
    }else if(ev.id==='street_sugar_art'&&m.wheel){
      m.wheel.rotation.z+=dt*(ev.disrupted?14:2.2);
    }else if(ev.id==='street_karaoke_booth'&&m.door&&ev.disrupted){
      m.door.rotation.y+=(-1.45-m.door.rotation.y)*Math.min(1,dt*10);
    }else if(ev.id==='street_fortune_teller'&&m.qr&&ev.disrupted){
      m.qr.rotation.x+=(1.42-m.qr.rotation.x)*Math.min(1,dt*10);
      MeshKit.rest(m.qr,.88);
    }else if(ev.id==='street_bubble_tea_line'&&ev.disrupted){
      if(m.sign){
        m.sign.rotation.x+=(1.45-m.sign.rotation.x)*Math.min(1,dt*10);
        MeshKit.rest(m.sign);
      }
    }else if(ev.id==='street_drone_show'&&m.drones){
      m.drones.forEach((d,i)=>{
        const a=t*1.6+i/6*TAU2;
        if(!ev.disrupted)d.position.set(Math.cos(a)*1.4,2.6+Math.sin(a)*.25,Math.sin(a)*1.4);
        else d.position.set(.82+(i-2.5)*.22,Math.max(1.65,d.position.y-dt*1.8),0);
      });
    }else if(ev.id==='street_treadmill_demo'&&m.board&&ev.disrupted){
      m.board.rotation.y+=(P-m.board.rotation.y)*Math.min(1,dt*9);
    }else if(ev.id==='street_cotton_candy'&&m.puff&&ev.disrupted){
      m.puff.scale.set(1,.12,1);
      m.puff.position.y=1.146;
    }else if(ev.id==='street_manhole_steam'&&m.fence&&ev.disrupted){
      m.fence.rotation.x+=(1.42-m.fence.rotation.x)*Math.min(1,dt*9);
      MeshKit.rest(m.fence);
    }else if(ev.id==='time_noon_nap_hammock'&&m.chair&&ev.disrupted){
      m.chair.rotation.z+=(.52-m.chair.rotation.z)*Math.min(1,dt*10);
      MeshKit.rest(m.chair);
    }else if(ev.id==='indoor_mall_mannequin'&&m.dummies&&ev.disrupted){
      m.dummies.forEach((d,i)=>{
        d.rotation.x+=((i%2?1.413:-1.413)-d.rotation.x)*Math.min(1,dt*(8-i));
        MeshKit.rest(d);
      });
    }else if(ev.id==='indoor_gym_yoga_balls'&&m.balls&&ev.disrupted){
      m.balls.forEach((b,i)=>{
        b.position.z=Math.min(2.2+(i%2)*.4,b.position.z+dt*(2.0+(i%2)*.6));
        if(b.position.z<2.1)b.rotation.x+=dt*5;
        MeshKit.rest(b);
      });
    }
    return true;
  }
  return {specs:MORE_SPECS, disrupt:disruptMore, tick:tickMore};
}
