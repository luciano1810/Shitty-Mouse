/* 潮湾快讯。只接收模拟层已经发生的事，不从播报反推物损。 */
const CITY_NEWS = (function(){
  const headlines = {
    boom:[
      '爆炸震动街区','爆炸现场散落碎片','巨响传来，现场确认发生爆炸','爆炸冲击波扫过街面',
      '爆炸在地面留下焦痕','爆炸现场腾起黑烟','轰鸣过后，现场一片狼藉','爆炸碎片四散，留意落点',
      '一声巨响震动街区','爆炸点附近请绕行','街区传出爆炸声','爆炸冲击波卷起尘土'
    ],
    chain:['爆炸接二连三','前一声没停，下一声又响了','接连发生爆炸','多次爆炸，现场仍有余烟','爆炸声响成一串','爆炸接连震动街区'],
    lightning:['雷电击中地面','闪电在地面留下一圈焦痕','雷声紧跟着白光落下','地面遭雷击，注意落雷预警','闪电落地，碎石飞溅'],
    chaos:['事故密集，理赔热线繁忙','多起险情相继传来','潮湾保险启动集中查勘','查勘员忙着核对现场','报案电话响个不停'],
    poops:['清洁队接到便便订单','地面出现可疑的棕色物体','保洁员申请加班费','现场取样只用了一张纸','保洁队提醒当心脚下'],
    drips:['地上留下点点污渍','清洁队沿着滴痕找到了线索','零星污渍也要逐笔登记'],
    catSlips:['涉事猫否认失足，称正在进行战术滑行','猫爪急刹，没刹住','家猫四脚打滑','猫在便便上滑出漂亮弧线','猫的落脚点选错了'],
    catTrip:['猫称已成功刹车，路人不同意','双方对刹车距离存在较大分歧'],
    skating:['市民自发组建临时花样滑冰队','裁判打出满分，随后也失去平衡'],
    flush:['本次投递已被原路退回','马桶拒绝签收，现已退至门口'],
    sofaWash:['沙发将于彻底晾干后恢复接待','坐垫翻面方案遭保洁否决'],
    tableWash:['整桌撤菜，账单照上','餐桌消毒，筷子先行撤离'],
    linenWash:['被窝发现不明暖源','床单已撤下，证词仍在发酵'],
    caseWash:['行李尚未抵达，气味已提前到港','奶酪出箱，行李留堂'],
    robot:['智能家居首次实现全屋均匀覆盖','扫地机器人坚持称已覆盖每个角落'],
    dirtyMop:['保洁已将一小块污渍拖成一大块'],
    footprints:['寻人启事，失主请沿本人脚印原路返回'],
    fanSplat:['风扇开到三档，墙面换了新色号'],
    wedding:['婚礼合照多出一位，双方亲友都不认识'],
    copy:['公司查获十六份臀印，原件在逃'],
    officeChair:['员工未离开工位，已抵达隔壁部门'],
    shopping:['购物车自行补货，货架表示不便回应'],
    vending:['售货机连出八件，顾客还在找零钱'],
    escalator:['不明物体搭上扶梯，暂时无人认领'],
    treadmill:['猫鼠追逐赛，两位选手共跑出零米'],
    turnstile:['追兵被困旋转门，追捕取得周期性进展'],
    taxiPark:['出租车打滑入库，司机坚称练过'],
    order:['外卖从天而降，收件人坚称没下单'],
    bikeRack:['一声车铃响，整排单车开始鞠躬'],
    bagTrip:['行李抵达转盘，乘客从里面出来了'],
    hygieneAward:['老城区卫生评比突发一票否决，流动红旗当场改挂白旗'],
    steamerStall:['早点蒸笼翻车，街坊边骂边抢包子连环打滑'],
    quiltGhost:['大花被子天降街头，疑似幽灵在巷口撞墙'],
    pigeonStrike:['广场鸽群启动报复性空投，多位路人被迫换发型'],
    teaFlood:['功夫茶壶遭偷袭，整条巷口飘起茶香滑道'],
    pollenCloud:['花铺爆出超级花粉云，现场人猫齐声打喷嚏'],
    inflatableCat:['开业充气招财猫突发泄气发疯，六名顾客被拍进花坛'],
    chiliSmoke:['夜市免费试吃变大型喷嚏现场，整排食客多米诺倒地'],
    buskerChaos:['街头艺人遭抢镜，观众鼓掌投币以为是神级喜剧'],
    shadowCinema:['影院大银幕突现十米巨鼠剪影，观众撒着爆米花狂奔'],
    shutterBonk:['骑楼卷帘门精准落闸，追击猫当场收获二维扁脸'],
    durianBowl:['果栏榴莲滚街保龄球，整条商街自发捂鼻绕行'],
    squareDance:['广场舞音响飙上二倍速，领队大妈进入陀螺状态'],
    leashMummy:['遛狗公园发生牵引绳麻花事故，警犬在旁看戏两秒'],
    resumeStorm:['西关里相亲角突遭鼠袭，三十份有房无贷简历漫天飞舞'],
    sprinklerSoak:['菜园洒水器暴走喷射，追击猫当场变落汤鸡罢工'],
    seesawLaunch:['儿童游乐场翘翘板突发弹射，一只猫在半空转出三圈半'],
    trashWarden:['四色分类桶混成一锅粥，督导员痛斥厨余混进有害'],
    ribbonCut:['海湾新城盛大剪彩，主宾竟是一只不请自来的鼠'],
    coffeeRelay:['CBD 早高峰上演冰美式芭蕾，整排白领淋成拿铁'],
    soapBubble:['写字楼广场突降彩虹泡泡雨，送餐无人机当场罢工'],
    liveHijack:['潮湾电视台街头直播遭强行抢镜，导播连喊三次切画面'],
    modernArt:['抽象雕塑台惊现神秘创作，鉴赏家连呼太先锋了'],
    insSignFlip:['潮湾保险零拒赔霓虹牌短路，当场闪变成绝不赔付'],
    chessDisaster:['榕荫里象棋残局突遭鼠袭，老将棋子至今下落不明'],
    schoolBalloons:['放学校门口气球齐飞上天，学生坚称老鼠吃了作业'],
    viaductTop:['西环立交桥下巨型陀螺暴走，广场路人集体起飞'],
    ratDunk:['球场巷惊现鼠鼠抢断暴扣，围观球友直呼比我会打'],
    flourBoom:['粮油店面粉袋突然炸开，整条巷口走出五名白面幽灵'],
    mazeDecoy:['树篱迷宫传出神秘口哨，追兵集体一头扎进死胡同'],
    taichiSquad:['镜湖太极方阵上演慢动作集体滑倒，裁判给出艺术满分'],
    lakeWedding:['镜湖婚纱照惊现神秘第三者，摄影师反光板扣在自己头上'],
    goosePatrol:['镜湖大白鹅接管公园治安，追击猫被迫爬树避险'],
    dinoFossil:['自然博物馆惊现白垩纪巨鼠化石，专家掏出放大镜研究'],
    hospitalBed:['中央医院无人推床自动接诊，路人被顺路推进急诊科'],
    lakeFountain:['镜湖音乐喷泉水压拉满，追兵集体喜提六米彩虹冲天洗'],
    quietAlarm:['图书馆静音喇叭爆出九百九十九分贝，馆前人猫全被震懵'],
    forkliftDrift:['南港货场叉车急刹漂移，三名安保当场被打包进快递箱'],
    paintSpill:['工业区荧光油漆桶翻车，街头惊现赛博霓虹花猫'],
    blindboxQC:['电商盲盒喷出满街橡皮鸭，质检员颤抖盖上鼠鼠合格章'],
    conveyorRush:['分拨中心传送带逆向狂飙，追兵被贴上加急发往外海'],
    magnetLift:['集装箱堆场电磁吸盘通电，追兵装备当场起飞'],
    cryoFreeze:['恒温冷库液氮阀被拧爆，五米内全员冻成滑冰冰雕'],
    wetConcrete:['南港工地刚抹平水泥地惊现永久鼠雕，工头崩溃痛哭'],
    portaPotty:['工地蓝色移动厕所突遭鼠袭，工友被迫提裤狂奔'],
    craneSwing:['二十四米塔吊狂甩水泥袋，工地安全帽如雨点落下'],
    siteAlarm:['工地大喇叭拉响甲方查安全帽假警报，全场抱头乱窜'],
    fishEscape:['东埠鱼市爆发活鱼越狱事件，全市追击猫临时倒戈'],
    crabAuction:['海鲜拍卖会误把不明物体拍出八万八，帝王蟹趁乱越狱'],
    seagullRaid:['贪吃海鸥空军编队俯冲码头，追兵抱头鼠窜'],
    fishTankBreak:['东埠鱼市发光活鱼缸大解放，地面变身超滑活鱼赛道'],
    champagneSpray:['游艇栈桥香槟泡沫喷出八米，追击猫喜提橙色救生圈'],
    portFoghorn:['远洋货轮雾笛突然拉响，全港猫原地垂直炸毛起跳'],
    driedFish:['鹭湾渔村晒咸鱼大阵倒塌，全村野猫瞬间叛变抢鱼'],
    sandcastleRuined:['沙滩冠军沙堡被加盖违章建筑，评委跪地痛哭'],
    shrimpBomb:['百年虾酱老坛翻倒，鲜香生化浪令警犬嗅觉当场过载'],
    operaGong:['鹭湾戏台惊现鼠大侠敲大锣，老戏迷全体起立喊好'],
    saltAvalanche:['海盐工坊爆发六米白盐雪崩，追兵喜提腌咸套餐'],
    fishNetTrap:['晒网场大渔网精准收口，追击猫被打包成海鲜网兜'],
    birdMasters:['芦湾湿地长焦老法师连拍三十张，误认老鼠为濒危水鼠'],
    wetlandArt:['湿地水彩写生画布喜提抽象鼠掌印，老师激动打出一百分'],
    campingRocket:['湿地充气大床垫拔阀变火箭，野餐篮零食洒满草坪'],
    protectedRat:['观鸟站广播宣布发现一级保护水鼠，追兵当场敬礼停步'],
    typhoonWave:['海洋研究院十级台风造浪实验外溢，路人被冲走一只鞋'],
    reedBounce:['芦湾弹簧芦苇荡弹飞追击猫，现场上演完美抛物线'],
    meditationFrog:['揽月湾冥想班突发信仰崩塌，五名学员盘腿像青蛙蹦出三百米'],
    wigCat:['风车巷妖风吹飞绅士金色大波浪假发，精准扣在追击猫头上'],
    tidalSlap:['礁石观潮团无视警告摆拍，喜提四米望潮大浪和活鱼拍脸'],
    morseSOS:['青岬灯塔乱发摩斯电码求救，称全岛被十五厘米生物占领'],
    vinylSpin:['潮声唱片巨型黑胶飙上七百八十转，追击猫遭离心甩飞'],
    sailGlide:['帆布商行大风车缆绳崩断，当事鼠兜满海风滑翔十二米'],
    rcRegatta:['风帆湾遥控帆船赛突发叛变，一艘帆船冲上岸追赶路人'],
    kinderPet:['白鹭幼儿园萌娃热情投喂大老鼠，老师崩溃大喊别摸'],
    windchimeBlast:['风铃巷百串风铃高频共振，追击猫当场变捂耳滚地猫'],
    lifeboatSled:['航海学堂教学救生艇擅自下海，沿途顺手铲起两名追兵'],
    weatherBalloon:['北角灯塔气象气球挂鼠鼠横幅升空，全区抬头呆看'],
    anglerCry:['风帆湾空军钓鱼佬痛失六小时唯一小鱼，现场情绪崩溃'],
    symphonyTuba:['东岛音乐厅大号突发惊天低音闷屁，指挥家落泪夸浑厚'],
    robotFlip:['全智能防摔机器人发布会原地劈叉跳霹雳舞，老板惨遭扫飞'],
    artSwap:['海风美术馆百万名画变鼠屁股特写，收藏家疯狂竞价'],
    windTunnelBlast:['国际帆船会馆测风风机飙至十二级，八米内全员倒飞'],
    conductorMix:['水上剧场响起命运交响曲混鼠叫，路人被迫原地机械舞'],
    cuckooBonk:['三米布谷鸟花钟整点弹射，机械巨鸟一头顶飞追击猫'],
    zeroDaysReset:['核电站三千六百五十天安全生产牌瞬间清零，主管跪地痛哭'],
    geigerPanic:['核电站盖革计数器对着绿光物体狂响，巡检员跑丢头盔'],
    hazmatBall:['正压防化服充气暴走变两米大黄球，值班员惨遭滚动撞飞'],
    glowCheese:['核电站茶水间超级荧光奶酪遭窃，当事鼠疑似自带核动力'],
    delayLunch:['航班延误免费航空盒饭翻车，旅客瞬间忘记晚点疯狂哄抢'],
    vipHonor:['帆影码头游轮仪仗队误把老鼠当贵宾，立正敬礼吹迎宾曲'],
    metroBusker:['地铁站台吉他琴盒收到重磅打赏，围观乘客盛赞先锋行为艺术'],
    metroRushDoor:['早高峰地铁挤门拉锯战突发打滑，一只公文包被夹在车门外随风摇摆'],
    metroCabinSwing:['地铁急刹买菜推车香蕉滚满过道，整排吊环乘客秒变大摆锤'],
    ebikeCrash:['潮湾街头外卖电动车急刹追尾轿车，骑手翻滚高呼千万别给差评'],
    waterTruck:['市政洒水车坚持在怪天气完成洒水KPI，顺手把半条街冲成滑道'],
    botDeadlock:['两辆无人配送车激光雷达被糊后盲冲撞毁沿街设施，残骸仍在播报已送达请给五星'],
    weddingConvoy:['按分钟计费的租借婚车队急刹追尾，新郎第一时间关切押金能否退还'],
    sofaMovers:['搬家师傅将三米沙发留在路口并顺势躺平，声明即日起按工伤走流程'],
    rainFountain:['绝对防滑示范大理石遇雨即滑，验收员劈叉倒地仍坚称属正常磨合期'],
    stormSelfie:['雷暴天主播自拍杆遭雷击焦黑，手机仅剩百分之一电量仍坚持求关注'],
    foodPhoto:['网红拍奶油蛋糕五十分钟不许动筷，当事鼠替饥饿同伴完成首次试吃'],
    bossPPT:['写字楼画大饼动员会遭鼠袭中断，全屋员工礼貌惊呼后迅速提前下班'],
    eggRush:['限购半斤特价鸡蛋台崩塌，现场秩序从诺亚方舟登船演变为自由抢购'],
    windowSoap:['潮湾保险外墙零拒赔巨幅横幅边绳松脱折成零赔，市民称赞终于诚实'],
    wantedPoster:['当事鼠当面在极丑悬赏通缉令上签到，物业大叔惊觉画像与实物不符'],
    championPoodle:['刚花两千八造型的冠军贵宾犬喜提自然泥点，狗主悲痛称其失去尊严'],
    morningTree:['公园喊山晨练团领头大爷受惊破音喊有老鼠，后排十人闭眼齐声复读'],
    noonLockers:['午高峰外卖柜死机后二十格全开变盲盒，领到水煮鸡胸肉的社畜破防'],
    duskCrayfish:['百九十八元网红打卡小龙虾遭鼠啃出塑料声，食客惊觉满桌全是树脂道具'],
    nightDrunk:['深夜加班程序员见鼠热泪盈眶，拦住追击猫高呼别动我的测试环境'],
    nightSnackCart:['扫码才报价的刺客烧烤摊招牌翻面露出三毛进价，摊主称其余是炭火情怀'],
    clawMachine:['松爪娃娃机卡死奖品被鼠踢出，客服当场宣布属不可抗鼠力不予退币'],
    archRoll:['挂了三年的清仓最后三天充气拱门泄气，露出背后印好的最后两天明年继续'],
    drivingSchool:['科目二教练车在路口剧烈顿挫后熄火，教练长叹称再补考一次就能换新车'],
    magicBox:['街头猜碗戏法摊道具碗被掀，仅剩潮湾保险传单，三名托儿对视后散伙'],
    bronzeStatue:['时薪三十元街头金色铜人遭鼠骚扰彻底破功，当街宣布加钱也不装了'],
    proposalDrone:['求婚无人机失衡把二十四期分期钻戒掉进猫嘴，全场改追猫抢回彩礼'],
    barberStall:['托尼老师只剪一点点手抖推成地中海，并诚恳安慰顾客显得更有资历'],
    carwashFoam:['终生免费洗车门店连夜搬设备跑路，老板辩称终生是指店铺寿命今日到期'],
    hotelLuggage:['五星酒店大堂三米奢华行李塔倒塌，宾客惊觉底下四层全是撑场面的空箱'],
    gymProtein:['健身房摆拍四十分钟的肌霸打翻蛋白粉，倒地瞬间最先抢救美颜手机'],
    hospitalNeedle:['自称尊重生命的晕针两米壮汉受惊狂奔，顺手把护士和追猫带出挂号厅'],
    aptCabbage:['居民楼道留缝囤菜山彻底堵死通道，物业赶到现场优先补拍整改前照片'],
    icecreamVan:['反诈宣传车尾被贴满零首付贷款小广告，巡逻员一边喊防诈一边狂捡传单'],
    armoredCash:['潮湾保险理赔一百万巨型泡沫支票翻面，露出实际赔付十二块五毛免责小字'],
    dogWalker:['柴犬挣脱绳索狂追老鼠，年薪三十万宠物心理师淡定记录其狩猎自信爆棚'],
    streetSweeper:['行政区分界牌被撞倒，两区迎检环卫员隔着白线互相将同一堆落叶吹回对方'],
    fruitPickup:['批发水果货车现场贴高山有机金标造假被掀，追击猫喜提脑门金标变有机猫'],
    lionDance:['新店请舞狮开业却走错门对着隔壁旺铺招租空铺连磕三头，老板脸色铁青'],
    fortuneTeller:['花呗分期赛博算命摊收款一分钱，大师面不改色将血光之灾下调为小凶凑合'],
    karaokeBooth:['二十元每分钟情绪尖叫亭遭鼠抢先吱一声，系统判定已治愈立刻弹门结账'],
    sugarArt:['百分百中奖抽奖转盘暗藏磁铁被踢掉首次中大奖，摊主宣布本摊已依法注销'],
    massageChair:['免费体验一分钟起身需付三十八元霸王按摩椅遭鼠断电，脱困路人含泪致谢'],
    pancakeFlip:['十人九黄牛的网红煎饼摊遭鼠叼走加价煎饼，九名黄牛异口同声称概不退换'],
    bubbleTeaLine:['每日限购最后十杯招牌倒地露出后厨满柜原料，三小时奶茶长龙沉默散伙'],
    droneShow:['低空经济示范无人机因中继箱断电集体落回老板头顶，齐声播报欠费请续费'],
    treadmillDemo:['健身地推立牌翻面露出退卡需移居火星证明，路人散尽后销售改向猫递传单'],
    cottonCandy:['五十八元纯手工古早棉花糖被鼠一爪拍扁成硬币大小，买主盯着一克糖沉默'],
    photobooth:['九十九元AI精英证件照将顾客修成西装仓鼠，顾客端详后称比本人更有精神'],
    trampolinePromo:['三百元一节教走路早教垫遭鼠走猫步抢镜，家长赞叹体态比自家孩子标准'],
    manholeSteam:['挂着工期三天已围挡两年的护栏倒塌，市民首次发现里面没挖坑只长满杂草'],
    balloonClown:['疲惫促销小丑气球被鼠扎破得以提前下班，临走真诚鞠躬致谢并顺手挡住追兵'],
    fogMimic:['能见度两米大雾天政绩合影遭鼠抢占C位，团长盯着一团白雾夸赞很有意境'],
    rainDuckBoat:['雨天绝不调休人脸打卡机被碰歪，路过追击猫喜提本月全勤模范员工称号'],
    heatIceblock:['露天团建讲心静自然凉的老板冷风机遭断电，三秒内改口宣布立刻回空调房'],
    morningJianbing:['拒收扫码却找不开零钱的早点摊陷入死锁，当事鼠叼走油条打破早高峰僵局'],
    noonHammock:['树荫戴画睁眼眼罩偷睡的白领折叠椅塌陷，落地瞬间条件反射高喊收到马上改'],
    nightProjector:['每三分钟插播潮湾保险广告的免费电影遭断电黑屏，全场观众起立鼓掌叫好'],
    cafeLatte:['八十八元天鹅手冲拉花被喷嚏吓成鼠头，咖啡师当场涨价至百二八称暗黑限定'],
    officeCoffeeFlood:['写字楼刷工牌日限半杯的抠门咖啡机故障溢出，全层员工泪目喝上人生整杯'],
    mallMannequin:['商场省电不开空调致保安站着睡着，被顾客当假人试戴帽子后遭多米诺砸醒'],
    hotelChoco:['五星酒店大堂五层奢华甜品塔被鼠啃出石蜡，经理强调底座贴有三毫米提醒'],
    gymYogaBalls:['健身房全程刷手机的私教遭瑜伽球撞飞手机，屏幕赫然显示今日业绩为零'],
    aptMahjong:['居民楼自动麻将桌洗牌键被鼠拍下吞掉自摸清一色，其余三家表面安慰暗自叫好'],
    buffet:['本店今日提前结束自助餐供应','厨师确认这道菜不在菜单上'],
    profit:['潮湾保险宣布本季度利润再创新高'],
    influence:['专家称这只老鼠的经济影响力超过部分上市公司'],
    snack:['全市进入紧急状态，当事鼠正在吃东西'],
    tankDeploy:['军队出动主战坦克围捕一只老鼠，沿街商户连夜买保险','潮湾街头现身主战坦克，目击者称目标身高不到二十厘米'],
    tankFire:['围捕坦克一炮打偏，老鼠毫发无损，半条街已进入定损流程','主战坦克精准命中目标身后的轿车与楼房，炮手表示目标太小','坦克高爆弹轰出路面弹坑，有关部门称属于可控围捕误损','军队坦克开火围捕，误拆沿街建筑，保险理赔员现场加印账单'],
    carSlips:['一坨不明物体掌握了早高峰的主动权','轮胎压中便便，车辆打滑','路面打滑，司机忙打方向','车轮失去抓地力','司机申请调取路面录像'],
    carCrashes:['事故车辆确认报废','拖车接到新订单','事故车进入报废清单','维修报价单改成了报废单','车主开始翻保单'],
    catHits:['车辆撞到猫','猫与车发生碰撞','道路上发生撞猫事故'],
    railCat:['列车撞到了追击猫','轨行区发生撞猫事故'],
    railPassenger:['乘客滑落轨道，被列车撞飞','站台乘客滑倒，列车事故已报案'],
    ownerHits:['住户遭遇交通事故','车辆撞到住户','住户在车道上出事了'],
    npcStartles:['路人被吓了一跳','街上传来一声惊呼','路人直呼吓得够呛','目击者表示毫无心理准备'],
    npcSteals:['随身食物不翼而飞','食物失主报了案','路人手里的吃的被抢了','一眨眼，手里的点心没了'],
    npcSlips:['行人踩滑，姿势不详','路人没躲开脚下那一坨','行人滑倒，鞋底留下证据','有人在平地上摔了一跤'],
    npcHitsMine:['行人事故进入理赔流程','行人受波及，已报案','行人事故新增一笔赔付'],
    ownerSlips:['追兵一脚踩空','追捕遇阻，追兵滑倒','追兵没防住脚下的陷阱','追兵滑倒，追捕短暂停顿'],
    broken:['大型设施突发报废，理赔员连夜出动','高价值设施当场受损，现场已拉警戒线','市政重器遭毁，保险公司紧急核价','重型设备惨遭摧毁，围观市民直呼太贵'],
    building:['原一楼住户现已获得露天庭院','整栋楼进入定损清单','建筑倒塌，原址只剩废墟'],
    stationCollapse:['地铁站主体结构坍塌，线路紧急停运','轨道车站化作废墟，潮湾交通紧急封站','地铁站承重柱尽毁，整座站体轰然倒塌'],
    wallsBroken:['墙上多了个大洞','墙体破损，两边通了','墙被撞穿，新增一条近路','施工队赶来补墙','房屋平面图需要重画'],
    rail:['本次延误原因体积小于一个鸡蛋','出轨列车撞坏铁轨，线路停运','列车侧滑脱轨，检修队赶往现场'],
    train:['列车碾过积污打滑出轨','列车打滑脱轨，车厢受损','车轮打滑，出轨列车需要检修'],
    cleanup:['公共设施需要复位','街面设施被碰倒','设施复原费用已入账'],
    escape:['有关部门表示目标仍在掌控范围之外','围捕落空，目标挣脱','追兵眼看着目标溜走','追捕现场上演绝地脱身'],
    fire:['明火开始蔓延','多处火点亮起','火势扩大，当心附近可燃物','查勘员提醒远离明火'],
    crowd:['人群陷入恐慌','街上有人慌忙逃跑','行人四散，路口请慢行'],
    clear:['天空放晴，能见度回升','云层散开，雨具可以收了'],
    rain:['降雨到来，露天火势受抑','雨点落下，路面开始变湿','雨水落下，车轮抓地力下降'],
    storm:['雷暴抵达，注意地面闪光','强降雨伴随雷电','雷云压境，留意落雷点'],
    fog:['雾气漫上街头','能见度下降，留意来车','浓雾笼罩潮湾'],
    snow:['雪花飘落，路面易滑','降雪开始，留意刹车距离','积雪将降低车轮抓地力'],
    ash:['灰烬飘落，注意火势','灰烬随风飘散','空气干燥，明火更容易蔓延'],
    gale:['强风过境，注意下风处','风势增强，火势可能加快蔓延','大风吹过潮湾']
  };
  const lead=new Set(['catSlips','catTrip','flush','sofaWash','tableWash','linenWash','caseWash',
    'robot','buffet','skating','building','rail','escape','carSlips']);
  const onSite=new Set(['flush','sofaWash','tableWash','linenWash','caseWash','buffet','snack','robot',
    'dirtyMop','footprints','fanSplat','wedding','copy','officeChair','shopping','vending','escalator',
    'treadmill','turnstile','taxiPark','order','bikeRack','bagTrip','hygieneAward','steamerStall',
    'quiltGhost','pigeonStrike','teaFlood','pollenCloud','inflatableCat','chiliSmoke','buskerChaos',
    'shadowCinema','shutterBonk','durianBowl','squareDance','leashMummy','resumeStorm',
    'sprinklerSoak','seesawLaunch','trashWarden','ribbonCut','coffeeRelay','soapBubble',
    'liveHijack','modernArt','insSignFlip','chessDisaster','schoolBalloons','viaductTop',
    'ratDunk','flourBoom','mazeDecoy','taichiSquad','lakeWedding','goosePatrol',
    'dinoFossil','hospitalBed','lakeFountain','quietAlarm','forkliftDrift','paintSpill',
    'blindboxQC','conveyorRush','magnetLift','cryoFreeze','wetConcrete','portaPotty',
    'craneSwing','siteAlarm','fishEscape','crabAuction','seagullRaid',
    'fishTankBreak','champagneSpray','portFoghorn','driedFish','sandcastleRuined',
    'shrimpBomb','operaGong','saltAvalanche','fishNetTrap','birdMasters','wetlandArt',
    'campingRocket','protectedRat','typhoonWave','reedBounce','meditationFrog','wigCat',
    'tidalSlap','morseSOS','vinylSpin','sailGlide','rcRegatta','kinderPet',
    'windchimeBlast','lifeboatSled','weatherBalloon','anglerCry','symphonyTuba','robotFlip',
    'artSwap','windTunnelBlast','conductorMix','cuckooBonk','zeroDaysReset','geigerPanic',
    'hazmatBall','glowCheese','delayLunch','vipHonor']);
  const updates=['发现一坨不明物体。','已有三名市民前往确认。','三名市民均已滑倒。','专家回应暂不建议第四名市民前往确认。'];
  const bags=new Map(), last=new Map();
  function headline(topic){
    const lines=headlines[topic];
    if(lines.length===1)return lines[0];
    let bag=bags.get(topic);
    if (!bag?.length){
      bag=lines.filter(line=>line!==last.get(topic));
      bags.set(topic,bag);
    }
    const line=bag.splice(Math.floor(Math.random()*bag.length),1)[0];
    last.set(topic,line);
    return line;
  }

  function district(x,z){
    if (TIDE_SITE.airfield(x,z)) return '白帆机场';
    return CITY3D.districtAt(x,z)?.name || '潮湾市';
  }
  function place(x,y,floor){
    if (G.inBuilding) return (G.inBuilding.building?.name || "室内")+' '+(G.inBuilding.level+1)+'层';
    if (floor===1) return '阁楼';
    return district(x/TILE,y/TILE);
  }

  // 只有大型破坏才会打断日常荒诞新闻、触发实时突发播报。
  const MAJOR_CLAIM_TOPICS=new Set(['building','stationCollapse','rail','train','carCrashes']);
  const MAJOR_BROKEN_KINDS=new Set([
    'building','stationCollapse','stationEntryCollapse','ferry','aircraft','tower',
    'jetbridge','hangarRoof','viaductSpan','viaductPier','crane','towerCrane','buildTowerCrane',
    'miniCrane','buildMiniCrane','yacht','barge','fishing','excavator','pumpTruck','reachStacker',
    'concreteMixer','wheelLoader','dumpTruck','roadRoller','forklift','transformer','server',
    'escalator','carousel','conveyor','stationPier','stationColumn','stationCanopy',
    'platformKiosk','beacon','tug','tractor','beltLoader','boxcar','railCar'
  ]);
  const MAJOR_SPECIAL_TOPICS=new Set([
    'tankDeploy','tankFire','profit','influence','snack',
    'zeroDaysReset','geigerPanic','craneSwing','typhoonWave',
    'saltAvalanche','cryoFreeze','magnetLift','liveHijack'
  ]);

  const pending=new Map(), aired=new Map();
  let run, next, fires, series;
  function syncRun(){
    if (run===G.pursuit) return;
    run=G.pursuit;
    pending.clear(); aired.clear();
    next=0; fires=0; series=null;
  }
  // 同类短时间内合并，留出一秒收齐连锁事故。积压的过时消息直接丢弃。
  function queue(topic, priority, fields={}){
    syncRun();
    if (G.t-(aired.get(topic)??-100)<(topic==='boom'?14:21)) return;
    let job=pending.get(topic);
    if (!job || G.t-job.at>16){
      job={topic,priority,at:G.t,count:0,amount:0,where:fields.where,object:fields.object};
      pending.set(topic,job);
    }
    job.priority=Math.max(priority,job.priority);
    job.count++;
    job.amount+=fields.amount||0;
    if (fields.where!==job.where) job.where='潮湾市';
    if (fields.object!==job.object) job.object=null;
    if(onSite.has(topic)||fields.spot){
      const spot=fields.spot||place(rat.x,rat.y,G.floor);
      job.spot=job.spot&&job.spot!==spot?'潮湾市':spot;
    }
    return job;
  }
  function claim(key,kind,amount,label,at,root){
    const topic=key==='broken' && kind==='building'?'building':
      (kind==='stationCollapse'||kind==='stationEntryCollapse')?'stationCollapse':key;
    const majorBroken=topic==='broken' && ((amount||0)>=20000 || MAJOR_BROKEN_KINDS.has(kind));
    if (!MAJOR_CLAIM_TOPICS.has(topic) && !majorBroken) return;
    if (!headlines[topic]) return;
    const priority=topic==='building'||topic==='stationCollapse'||topic==='rail'||topic==='train'?5:4;
    let spot=null;
    if(at&&Number.isFinite(at.x+at.z)){
      // Trains and street traffic keep moving while the player is indoors.
      const outside=at.scope==='street'||at.scope==='metro'||kind==='train'||
        ['rail','train','carCrashes'].includes(key);
      spot=outside?district(at.x,at.z):place(at.x*TILE,at.z*TILE,G.floor);
    }
    queue(topic,priority,{amount,spot,object:key==='broken'||key==='carCrashes'?label:null});
  }
  function special(topic,at){
    if(!MAJOR_SPECIAL_TOPICS.has(topic)||!headlines[topic])return;
    const priority=topic==='snack'||topic==='influence'||topic==='tankDeploy'||topic==='tankFire'?5:4;
    queue(topic,priority,at?{spot:place(at.x,at.y,at.floor)}:{});
  }
  // Only a confirmed three-person incident gets a four-part retrospective.
  // Store the source title alone so a bulletin never retains a live actor.
  function serial(title,where){
    syncRun();
    if(!series)series={title,where:where||'老城区',index:0};
  }
  function issuePart(){
    const i=series.index++,text=(i===0?series.where:'')+updates[i];
    const sub='连续报道 '+(i+1)+' / '+updates.length+'  ·  '+series.title;
    CX.news(text,sub,'chaos','#ffb060').topic='serial';
    TideChannel.broadcast('serial',text,sub,series.where,series.index===updates.length);
    G.pursuit.incidents.push({time:Math.floor(G.livedTime),text,sub});
    next=G.t+4.5;
  }
  function blast(x,y,floor,out,lightning){
    if (lightning && !(out.cars>0 || (out.objs||0)+(out.walls||0)>=2)) return;
    const job=queue(lightning?'lightning':'boom',5,{where:place(x,y,floor)});
    if (!job) return;
    job.cars=(job.cars||0)+out.cars;
    job.damage=(job.damage||0)+out.objs+out.walls;
    job.people=(job.people||0)+out.npcs+out.owners;
    job.cats=(job.cats||0)+out.cats;
  }
  function publish(job){
    const {topic,count,amount,where,object}=job;
    let kind='boom', color='#ffb060', detail=[];
    if (topic==='chaos' || topic==='fire' || topic==='tankDeploy' || topic==='tankFire'){
      kind='chaos'; color='#ff7a5a';
    }
    if (topic==='boom' || topic==='lightning'){
      if (count>1) detail.push(count+(topic==='boom'?'次爆炸':'次雷击'));
      if (job.cars) detail.push('车辆受冲击 '+job.cars+' 车次');
      if (job.damage) detail.push('物损 '+job.damage+' 处');
      if (job.people) detail.push(job.people+' 人受波及');
      if (job.cats) detail.push(job.cats+' 只猫受波及');
    } else if (amount){
      if (object) detail.push(object);
      if (count>1) detail.push('合并 '+count+' 笔');
      detail.push('定损 ¥'+amount.toLocaleString('zh-CN'));
    } else if (topic==='fire') detail.push('发现 '+job.total+' 处火点');
    const line=headline(topic==='boom' && count>1?'chain':topic);
    const item=CX.news((where?where+' · ':'')+line,detail.join('，'),kind,color);
    item.topic=topic;
    TideChannel.broadcast(topic,line,item.sub,where||job.spot);
    aired.set(topic,G.t);
    next=G.t+6;
  }
  function breaking(headline, sub='', opts={}){
    if (!headline || typeof CX==='undefined' || !CX.news) return null;
    syncRun();
    const topic=opts.topic || 'breaking';
    const kind=opts.kind || (topic==='tankDeploy' || topic==='tankFire' ? 'chaos' : 'boom');
    const color=opts.color || (kind==='chaos' ? '#ff7a5a' : '#ffb060');
    const prev=G.news?.at(-1);
    const keepFollow=!opts.follow && prev?.follow && G.t-prev.t<.25;
    const detail=keepFollow ? (sub ? sub+' · 点按切换跟随' : '点按新闻横幅切换跟随视角') : (sub || '');
    const item=CX.news(headline,detail,kind,color);
    if (!item) return null;
    item.topic=topic;
    if (opts.follow){ item.follow=opts.follow; if (opts.canFollow) item.canFollow=opts.canFollow; }
    else if (keepFollow){ item.follow=prev.follow; if (prev.canFollow) item.canFollow=prev.canFollow; }
    if (typeof TideChannel!=='undefined' && TideChannel.broadcast){
      TideChannel.broadcast(topic,headline,detail,opts.where || '');
    }
    aired.set(topic,G.t);
    next=Math.max(next||0,G.t+4.5);
    return item;
  }
  function update(){
    if (!G.pursuit || G.over) return;
    syncRun();
    if (G.fires.length>=6 && fires<6){
      const job=queue('fire',4);
      if (job) job.total=G.fires.length;
    }
    fires=G.fires.length;
    // 轨道、桥面不运行街区的 CX.update，也要让旧快讯按时离开。
    while (G.news.length && G.t-G.news[0].t>=9.5) G.news.shift();
    if (G.t<next || document.body.classList.contains('pursuit-alert')) return;
    if(series&&series.index<updates.length){
      if(!G3.catchState()&&G.t-(G.killfeed?.at(-1)?.t??-100)>=3.6)issuePart();
      return;
    }
    let best;
    for (const [key,job] of pending){
      const age=G.t-job.at;
      if (age>16){ pending.delete(key); continue; }
      if (age<1) continue;
      if (!best || job.priority>best.priority) best=job;
    }
    if (best){ pending.delete(best.topic); publish(best); }
  }
  return {claim,blast,special,serial,breaking,alert:()=>queue('chaos',3),update};
})();
