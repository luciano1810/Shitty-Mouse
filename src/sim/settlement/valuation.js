/* 潮湾保险定损表，单位为元。日用品按替换费，设备按维修和复位费，
   车辆按折旧后的损失。大型资产只计本案核定的部分，避免单件封顶。 */
const VALUATION3 = (()=>{
  'use strict';

  const vehicles = {
    sedan:[32000,'轿车'], taxi:[42000,'出租车'], van:[36000,'面包车'],
    pickup:[48000,'皮卡'], truck:[68000,'货车'],
    container:[98000,'集装箱车'], bus:[120000,'巴士']
  };
  const rates = {
    poops:[50,'拉屎清洁费'], drips:[5,'零星污渍清理'], catSlips:[100,'猫滑倒'],
    flush:[30,'马桶疏通'], sofaWash:[160,'沙发深洗'], tableWash:[120,'餐桌消毒'],
    linenWash:[200,'床品换洗'], caseWash:[90,'行李清洗'], catTrip:[300,'猫撞倒人'],
    carSlips:[400,'车辆打滑'], carCrashes:[vehicles.sedan[0],'车辆报废'],
    carExplodes:[18000,'车辆爆炸损失'], catChain:[600,'猫连环滑倒补刀'],
    catHits:[1000,'猫被撞'], ownerHits:[2500,'住户被撞'],
    casualtyFire:[4800,'火场烧伤理赔'], casualtyBlast:[6800,'爆炸震飞急救'],
    casualtyCrush:[4200,'坍塌砸伤理赔'], casualtyOther:[3200,'现场伤亡理赔'],
    npcStartles:[30,'惊扰路人'], npcSteals:[100,'财物丢失'], npcSlips:[300,'行人滑倒'],
    npcHitsMine:[3500,'行人事故'], ownerSlips:[300,'追兵滑倒'],
    prankRobot:[1800,'扫地机全屋涂污清理'], prankFan:[2400,'电扇喷墙粉刷费'],
    prankCopy:[1600,'复印机臀印清理'], prankWedding:[18000,'婚礼抢镜重办赔偿'],
    prankBuffet:[6800,'自助餐整桌报废'], prankVending:[2200,'售货机暴吐货损'],
    prankChair:[900,'办公椅漂移工伤'], prankCart:[1500,'超市购物车横冲直撞'],
    prankTreadmill:[1200,'跑步机遛猫损耗'], prankDoor:[1100,'旋转门夹人急停维修'],
    foodSodaBlast:[1200,'汽水喷泉清场费'], foodDurianGas:[2600,'榴莲毒气踩踏理赔'],
    foodGiantPoop:[1500,'超重污物特种清运'], slamHit:[800,'屁股墩波及赔偿'],
    hydrantFlood:[1800,'消防栓爆喷积水抢修'], electricShort:[3600,'电路短路与信号故障'],
    dustBlast:[4800,'粉尘爆燃现场善后'], oilFire:[3200,'油污起火清理'],
    cashRush:[2400,'钞票散落踩踏秩序费'], fireSprinkler:[5400,'消防喷淋误触发水损'],
    ceilingLeak:[2800,'跨层渗水吊顶维修'], networkOutage:[3800,'办公断网蓝屏工损'],
    shelfDomino:[2200,'货架多米诺货损'], stallCrash:[680,'摊位翻倒损失'],
    airdropPoop:[150,'高空抛屎特种清理'], airdropHit:[1200,'高空精准空投赔偿'],
    satire:[1000,'特色附加理赔'],
    broken:[120,'其他物件'], wallsBroken:[1600,'墙体破损'],
    rail:[85000,'轨道维修'], train:[165000,'列车维修'], cleanup:[20,'设施复原']
  };

  // 同一种物件在老城、程序化楼层和物理场景中可能有不同的模型名。
  const property = Object.create(null);
  function item(price,label,keys){
    for(const key of keys.split(' '))property[key]=[price,label];
  }
  // 西关站骑楼、印坊与钟楼
  item(420,'茶票补印','billRoll');
  item(780,'蒸笼与点心','bambooSteam');
  item(4200,'套色木版','printingPlate');
  item(950,'洇墨纸张','inkTub');
  item(6800,'茶楼瓷器','dimSum');
  item(2400,'点心推车','dimSumTrolley');
  item(1600,'春茶货损','teaTin');
  item(3200,'盆栽老茶树','teaPlanter');
  item(1600,'铜壳座钟返修','watchCase');
  item(260,'竹编点心笼','snackBox');
  item(7900,'报时锤','clockHammer');
  item(18600,'钟楼齿轮组','clockGear');
  item(12800,'走时重锤与缆绳','clockWeight');
  // 随身小物和可推动的散件
  item(5,'水果','apple orange');
  item(5,'汽水罐','sodaCan');
  item(10,'玻璃瓶','bottle');
  item(10,'纸箱','box carton');
  item(20,'纸箱堆','boxes');
  item(20,'零食','can can2');
  item(20,'毛线球','yarn');
  item(30,'玩具','toy ball');
  item(30,'水桶','bucket waterBucket');
  item(30,'杂物','junk papers');
  item(40,'拖鞋','slipper');
  item(50,'铃铛','bell deskBell');
  item(60,'遥控器','remote');
  item(60,'储物罐','jar');
  item(80,'雨靴','boots');
  item(90,'煤油灯','lamp2');
  item(120,'汤锅','pot');
  item(160,'风扇','fan fan2');
  item(120,'矮凳','stool');
  item(280,'座钟','clock');
  item(320,'遮阳伞','umbrella pfan');
  item(480,'行李箱','luggage suitcase carryon case');
  item(680,'手推车','trolley');

  // 住宅、商铺和办公楼
  item(40,'浴垫','bathmat');
  item(60,'洗衣篮','laundrybasket');
  item(80,'垃圾桶','bin trashcan');
  item(90,'相框','frame');
  item(120,'书籍','books');
  item(120,'台灯','lampitem');
  item(140,'玩具箱','toybox');
  item(160,'衣帽架','coatrack');
  item(180,'椅子','chair');
  item(220,'高脚凳','barstool');
  item(350,'输液架','ivStand');
  item(3200,'骨架展台','fossilStand');
  item(4800,'放映银幕','cinemaScreen');
  item(1800,'阶梯座席','cinemaBank');
  item(2400,'文物展台','displayCase');
  item(240,'镜子','mirror');
  item(260,'床头柜','nightstand');
  item(280,'地毯','rug');
  item(320,'鞋柜','shoerack');
  item(360,'储物箱','trunk atticChest');
  item(420,'茶几','coffee');
  item(480,'置物架','shelf atticShelf newsRack');
  item(520,'抽屉柜','drawerUnit');
  item(600,'摇篮','cradle');
  item(650,'桌子','table');
  item(680,'书架','bookshelf');
  item(750,'书桌','desk');
  item(880,'单人沙发','armchair');
  item(900,'橱柜','cabinet sideboard');
  item(1050,'转角桌','deskL');
  item(1200,'餐桌','diningtable');
  item(1200,'厨房台面','counter2');
  item(1400,'床','bed');
  item(1500,'柜台','counter');
  item(1600,'衣柜','wardrobe');
  item(1800,'双层床','bunk');
  item(2000,'厨房岛台','island');
  item(2400,'沙发','sofa');
  item(550,'洗手盆','basin');
  item(680,'水槽','sink');
  item(900,'坐便器','toilet');
  item(1200,'炉灶','stove');
  item(1400,'油烟机','hood');
  item(760,'电视柜','tvstand');
  item(1800,'浴缸','tub');
  item(1800,'洗衣机','washer');
  item(2200,'电视','tv');
  item(2600,'冰箱','fridge');
  item(3600,'商用冰柜','freezer');
  item(1100,'迷你冰箱','minibar');
  item(350,'白板','whiteboard');
  item(640,'文件柜','files');
  item(850,'储物柜','locker');
  item(950,'迎宾台','hoststand');
  item(1800,'接待台','reception');
  item(2400,'会议桌','meeting');
  item(4200,'电脑工位','workstation');
  item(1600,'设备架','rack');
  item(28000,'服务器','server');
  item(2200,'储罐','tank');
  item(3200,'望远镜','telescope');
  item(800,'健身器材','weights');
  item(4200,'跑步机','treadmill');
  item(420,'饮水机','waterDispenser');
  item(880,'消防箱','fireCabinet');
  item(380,'门控按钮','doorButton');
  item(550,'电梯按钮','elevatorButton');
  item(1200,'充电宝机柜','powerBank');
  item(980,'操作台','activity');
  item(5800,'咖啡吧台','coffeeCounter');
  item(6800,'自动售货机','vending vendingIndoor vendingMachine');
  item(18000,'取款机','atm');
  item(9500,'钢琴','piano');
  item(450,'购物车','cart');
  item(3200,'玻璃门','glassDoor');
  item(26000,'扶梯检修','escalator');
  item(780,'玻璃隔断','window glass partition');
  item(1200,'木梁','beam');
  item(680,'栏杆','rail railing');
  item(260,'地面标线','parkingline');

  // 绿化、游乐和街道设施
  item(50,'小盆栽','plantlittle');
  item(120,'花卉','flowers');
  item(160,'盆栽','planter plantPot');
  item(320,'大型盆栽','plantbig');
  item(180,'灌木','bush shrub');
  item(240,'绿篱','hedge hedgeSeg');
  item(320,'花圃','garden gardenBed windrow');
  item(380,'景观石','rock');
  item(1600,'树木','tree');
  item(8500,'喷泉','fountain');
  item(12000,'雕塑','sculpture');
  item(680,'长椅','bench courtBench');
  item(850,'户外桌椅','cafeTable cafe');
  item(480,'摊桌','stallTable');
  item(3200,'摊位','stall foodStall');
  item(6800,'报刊亭','newsstand kiosk');
  item(260,'球网','net');
  item(1100,'摇摇椅','spring');
  item(1600,'篮球架','hoop');
  item(2200,'秋千','swing');
  item(2800,'攀爬架','dome');
  item(3600,'滑梯','slide');
  item(6500,'游乐设施','playground');
  item(60,'路锥','cone trafficCone');
  item(180,'路障','barrier');
  item(180,'车轮挡块','wheelStop chock');
  item(220,'街道垃圾桶','trash');
  item(300,'隔离柱','bollard');
  item(520,'井盖','manhole');
  item(420,'围栏','fence fenceSeg parkFence safetyFence chainFence');
  item(1200,'防撞护栏','crashBarrier');
  item(380,'路牌','sign signPost crosswalkSign warningSign siteSign');
  item(650,'导览牌','wayfinding graffitiBoard');
  item(750,'自行车架','bikeRack');
  item(580,'自行车','bike bicycle');
  item(450,'邮筒','mailbox');
  item(520,'报箱','newspaperBox');
  item(1600,'停车咪表','parkingMeter');
  item(1800,'直饮水台','drinkingFountain');
  item(2200,'消防栓','hydrant');
  item(2400,'电话亭','phoneBooth phone');
  item(3800,'快递柜','parcelLocker parcel');
  item(4500,'配电柜','utilityCabinet');
  item(6200,'交通信号灯','trafficlight');
  item(2200,'出租车站牌','taxiStand');
  item(8500,'公交站亭','busStop busstop');
  item(4800,'广告牌','billboard');
  item(1600,'霓虹招牌','neonSign');
  item(220,'灯串','stringLight stringLights');
  item(450,'吊灯','hangingLamp');
  item(780,'庭院灯','parkLamp gardenLamp cornerLamp workLamp');
  item(2400,'路灯','lamp streetlamp lotLamp dockLight lightPoles');
  item(14500,'道路龙门架','gantry');
  item(4800,'高架防撞挡墙','railParapet');
  item(6500,'接触网立柱','catenary');
  item(68000,'高架桥墩','viaductPier');
  item(92000,'高架桥面坍塌','viaductSpan');
  item(32000,'跨海大桥拉索','bridgeCable');
  item(185000,'跨海大桥桥塔','bridgeTower');
  item(360000,'跨海大桥主跨坍塌','bridgeCollapse');
  item(48000,'变电站主变压器','substationTransformer');
  item(26000,'加油机','fuelPump');

  // 工地、港口和交通工具
  item(120,'木箱','crate box2');
  item(90,'托盘','pallet woodPallet');
  item(300,'油桶','drum barrel');
  item(450,'砖垛','brickStack bricks blockPallet');
  item(600,'建材堆','materialPile gravelPile');
  item(750,'围挡','hoarding');
  item(950,'模板','formwork');
  item(1200,'脚手架','scaffold constructionScaffold buildScaffold');
  item(1300,'钢管','steelPipes');
  item(1600,'砌块墙','blockWall');
  item(1800,'钢筋笼','rebarCage');
  item(2400,'管架','pipeRack siloPipe');
  item(4800,'承重柱','concretePost');
  item(2400,'工地大门','siteGate');
  item(3800,'岗亭','siteBooth');
  item(4500,'棚屋','shed shelter');
  item(12000,'活动板房','siteOffice');
  item(1200,'大型垃圾箱','dumpsterBin dumpster');
  item(9800,'集装箱','container toolContainer');
  item(24000,'变压器','transformer');
  item(42000,'小型吊机','miniCrane buildMiniCrane');
  item(145000,'塔吊','crane towerCrane buildTowerCrane');
  item(32000,'叉车','forklift');
  item(86000,'压路机','roadRoller');
  item(95000,'自卸车','dumpTruck');
  item(105000,'装载机','wheelLoader');
  item(125000,'搅拌车','concreteMixer');
  item(145000,'油罐车','fuelTruck');
  item(165000,'救护车','ambulance');
  item(280000,'消防车','fireTruck');
  item(580000,'2012款宝马Z4敞篷跑车','z4');
  item(96000,'洒水车','waterTruck');
  item(150000,'挖掘机','excavator');
  item(180000,'正面吊','reachStacker');
  item(210000,'泵车','pumpTruck');
  item(1400,'三轮车','tricycle rickshaw');
  item(2200,'电动车','scooter');
  item(6800,'摩托车','motorbike motorcycle');
  item(100,'救生圈','lifeRing lifering');
  item(200,'防撞轮胎','tireBumper');
  item(360,'渔网','fishingNet');
  item(480,'浮标','buoy');
  item(650,'码头构件','dock');
  item(1200,'系缆桩','mooringBollard');
  item(24000,'航标','beacon');
  item(6000,'小艇','skiff');
  item(36000,'渔船','fishing');
  item(110000,'驳船','barge');
  item(160000,'游艇','yacht');
  item(280000,'潮声号客轮沉没','ferry');

  // 车站、车厢和白帆机场
  item(480,'车厢扶杆','pole');
  item(1600,'车厢座椅','seat');
  item(36000,'货运车厢','boxcar railCar');
  item(1800,'站台护栏','platformFence');
  item(1200,'站名牌','platformNameSign');
  item(4500,'站台显示牌','platformSign');
  item(28000,'站台控制柜','platformKiosk');
  item(12000,'闸机','turnstile');
  item(3200,'车站标牌','stationSign');
  item(4200,'车站玻璃幕墙','stationGlass');
  item(8500,'车站外墙','stationWall');
  item(18000,'车站雨棚','stationCanopy');
  item(24000,'车站承重柱','stationColumn');
  item(72000,'车站高架桥墩','stationPier');
  item(140000,'地铁出入口坍塌','stationEntryCollapse');
  item(360000,'地铁站坍塌','stationCollapse');
  item(800,'助航灯','light');
  item(3200,'雨棚立柱','canopyPost');
  item(320,'排队栏杆','rope');
  item(2800,'候机排椅','seats');
  item(3200,'服务台','serviceDesk');
  item(9500,'值机柜台','checkin');
  item(8200,'登机柜台','gateDesk');
  item(5200,'登机读卡器','reader');
  item(12500,'自助服务机','airportKiosk');
  item(7800,'航班显示屏','display');
  item(18000,'安检传送台','tray');
  item(38000,'行李转盘','carousel conveyor');
  item(4800,'客舱座椅','cabinSeat');
  item(16000,'机上厨房','galley');
  item(2800,'行李拖车','baggageCart');
  item(32000,'行李牵引车','tug tractor');
  item(26000,'行李装载机','beltLoader');
  item(18000,'货运设备','cargoKiosk');
  item(85000,'机库屋顶','hangarRoof');
  item(280000,'塔台','tower');
  item(96000,'登机廊桥','jetbridge');
  item(420000,'飞机检修','aircraft');

  // 只区分报价。碰撞、材质、耐久和交互仍使用对象原来的类型。
  function kindFor(o,type){
    if(o.family==='loose')return o.kind==='can'?'sodaCan':o.kind;
    if(o.family==='park' && type==='bed')return 'gardenBed';
    if(o.family==='airfield'||o.family==='life'){
      if(type==='trolley')return 'tug';
      if(type==='cart')return 'baggageCart';
    }
    if(o.terminal==='desk')return 'serviceDesk';
    if(o.terminal==='kiosk')return 'airportKiosk';
    return o.terminal && property[o.terminal] ? o.terminal : type;
  }

  function building(b){
    if(b?.airport)return [900000,'航站楼坍塌'];
    // 楼面面积开方后取整，按万元计。避免同样的几个破口在高楼刷出天价。
    const area=b?.legacy?(b.x1-b.x0)*(b.z1-b.z0)*b.floors.length:b?b.w*b.d*(b.floorCount||1):0;
    const units=area>0 ? Math.max(8,Math.min(60,Math.round(Math.sqrt(area)))) : 15;
    return [units*10000,'楼体坍塌'];
  }

  function quote(key,kind,asset,priceOf){
    if(key==='satire'){
      const q=asset?.quote || priceOf(kind);
      if(q)return q;
    }
    if(key==='carCrashes'){
      const vehicle=vehicles[asset?.kind||kind];
      return vehicle ? [vehicle[0],vehicle[1]+'报废'] : rates.carCrashes;
    }
    if(key==='wallsBroken' && asset?.b&&!asset.b.legacy)
      return asset.b.airport ? [6000,'航站楼幕墙'] : [3600,'外墙破损'];
    if(key!=='broken')return rates[key];
    if(kind==='building')return building(asset?.b||asset);
    if(kind==='section'){
      const [value]=building(asset.b);
      return [value*asset.structure.ratio,'局部坍塌'];
    }
    if(property[kind])return property[kind];
    if(kind==='car'||kind==='parkedcar'||kind==='parkedcar2')kind='sedan';
    const vehicle=vehicles[kind];
    if(vehicle)return [vehicle[0],'停放'+vehicle[1]];
    return rates.broken;
  }
  return {rates,quote,kindFor};
})();
