// 现场趣闻读取已发生的事件，吐槽报价会正式记入理赔账本并在结案附单列出。
const Satire=(()=>{
  'use strict';
  const quotes={
    cat:['猫咪尊严修复费',800],suit:['西装男心理建设费',1200],
    mop:['拖把报废',35],resign:['保洁员辞职补偿',4500],
    shoes:['受害者新鞋购置费',699],crowd:['围观群众误工费',360],
    lounge:['机场贵宾厅去味服务',12000],meal:['保险公司加班餐费',88],
    expert:['专家鉴定该物体确实为屎',3600],grant:['鼠类行为研究专项经费',50000],
    honor:['精神荣誉受损费',1800],sorting:['垃圾重新分类人工费',420],
    inflatable:['充气招财猫抢救费',2400],resume:['相亲简历打捞复印费',520],
    cinema:['影厅巨幕心理疏导费',3200],pigeon:['鸽群空投干洗费',680],
    ribbon:['剪彩仪式重办费',6600],broadcast:['直播事故公关费',8800],
    artValue:['当代艺术品估价费',28000],chess:['绝世残局复盘费',1500],
    taichi:['太极练功服干洗费',980],lakePhoto:['湖畔婚纱精修抠图费',2200],
    fossil:['古生物真伪鉴定费',15000],repack:['物流重新装箱费',1380],
    qc:['盲盒质检返工费',2600],concrete:['混凝土返工铲除费',4800],
    seafood:['逃逸海鲜回购费',3400],auction:['天价误拍撤单违约金',8888],
    sandcastle:['沙堡重建与心理安抚费',2100],telephoto:['长焦镜头洗镜与惊吓费',3800],
    meditation:['心灵疗愈重修费',5800],wig:['高级定制假发追回费',3900],
    maritime:['海事频道误报澄清费',11000],rcboat:['遥控帆船修船与精神损失费',3200],
    angler:['钓鱼佬六小时沉没成本费',1200],tuba:['交响乐团大号清洗与调音费',4600],
    robotPR:['发布会机器人重启公关费',12800],zeroDays:['安全生产天数清零重绘费',4500],
    honorGuard:['贵宾仪仗误迎道歉费',3600],
    buskerCase:['吉他琴盒精神洗刷费',1680],briefcase:['早高峰公文包夹扁理赔',890],
    ebike:['外卖超时好评补偿费',380],
    waterTruck:['洒水车KPI达标补偿费',1880],botLidar:['无人车礼貌死锁心理疏导费',2600],
    weddingConvoy:['租借婚车超时押金纠纷费',5200],sofaMovers:['大沙发路中工伤认定费',1600],
    rainSuit:['绝对防滑大理石磨合期公关费',1480],selfieZap:['雷暴1%电量三连流量折损费',3200],
    cakePhoto:['拍菜一小时未动筷情绪补偿费',1280],bossPPT:['季度画大饼会议中止损失费',4200],
    eggSlip:['限购特价鸡蛋秩序维护费',960],windowSoap:['零拒赔横幅折叠成零赔公关费',1980],
    wantedPoster:['抽象通缉令重绘审稿费',680],championPoodle:['冠军犬尊严与造型重塑费',2800],
    morningTree:['晨练喊山团复读走偏纠偏费',760],noonLockers:['外卖柜无差别盲盒换餐费',1240],
    duskCrayfish:['树脂模型龙虾情绪价值折损费',1580],nightDrunk:['测试环境复现Bug工单处理费',920],
    nightSnackCart:['烧烤成本价泄露公关封口费',1120],clawMachine:['不可抗鼠力拒绝退币律师费',2100],
    archRoll:['最后三天清仓拱门延期重印费',2400],drivingSchool:['科目二教练心理重建费',3100],
    magicBox:['街头戏法托儿集体解约费',1800],bronzeStatue:['时薪三十铜人辞职违约金',1350],
    proposalDrone:['二十四期分期钻戒追猫打捞费',6800],barberStall:['托尼只剪一点点信任修复费',2980],
    carwashFoam:['终生会员三个月到期解释费',1750],hotelLuggage:['大堂撑场面空箱子重排费',3400],
    gymProtein:['摆拍四十分钟滤镜重调费',1420],hospitalNeedle:['尊重生命晕针壮汉安抚费',1860],
    aptCabbage:['消防通道留缝纸条补印费',580],
    icecreamVan:['反诈宣传车尾贷款广告清理费',1620],armoredCash:['百万支票背面小字曝光公关费',2888],
    dogWalker:['宠物心理师狩猎自信评估费',1460],streetSweeper:['行政区落叶界牌重立费',1540],
    fruitPickup:['批发苹果高山有机金标补打费',1380],lionDance:['舞狮误拜招租空铺精神损失费',2250],
    fortuneTeller:['花呗算命一分钱改卦差价费',888],karaokeBooth:['付费尖叫亭提前治愈退费争议费',2480],
    sugarArt:['抽奖转盘防风磁铁拆卸费',1180],massageChair:['按摩椅深度穴位挽留解锁费',1920],
    pancakeFlip:['黄牛代购煎饼概不退换公证费',460],bubbleTeaLine:['限量最后十杯后厨保密违约金',1320],
    droneShow:['低空示范欠费返航公关费',3600],treadmillDemo:['移居火星退卡条款遮挡修复费',2340],
    cottonCandy:['一克白糖梦想破灭心理费',980],photobooth:['AI高定西装仓鼠版权费',520],
    trampolinePromo:['三百一节教走路仿生示范费',1680],manholeSteam:['两年未挖坑施工牌除草费',2150],
    balloonClown:['促销小丑提前下班绩效扣款补差',840],fogMimic:['两米能见度政绩合影修图费',1080],
    rainDuckBoat:['猫员工全勤打卡撤销审批费',960],heatIceblock:['心静自然凉冷风机断电公关费',1140],
    morningJianbing:['拒收扫码找零僵局调解费',640],noonHammock:['睁眼眼罩午休塌陷工伤费',780],
    nightProjector:['免费电影黑屏留白好评公关费',1260],cafeLatte:['限定暗黑鼠拿铁涨价公证费',1180],
    officeCoffeeFlood:['日限半杯咖啡机溢满损耗费',2680],mallMannequin:['省电不开空调保安惊醒安抚费',2120],
    hotelChoco:['五星大堂纯蜡甜品咬痕修复费',4600],gymYogaBalls:['私教今日业绩为零截图公关费',1340],
    aptMahjong:['自摸清一色惨遭洗牌心理抚慰费',1880]
  };
  const excuses=[
    '经鉴定，该事件具有明显的鼠为因素。',
    '事故发生时，地板未佩戴防滑装备。',
    '被保险人未能证明该坨屎属于本年度。',
    '该猫在事故发生前已存在情绪问题。',
    '您投保的是财产保险，尊严不属于财产。',
    '本公司对气味传播范围存在异议。',
    '经现场调查，受损建筑已不存在，无法核实损失。',
    '由于事故现场存在老鼠，本公司拒绝前往事故现场。',
    '本案涉及不可抗鼠力。',
    '本次赔付金额不足以覆盖本次理赔手续费。'
  ];
  const mishaps=new Set(['catSlips','npcSlips','ownerSlips','catTrip','carSlips','carCrashes',
    'catHits','ownerHits','npcHitsMine','broken','wallsBroken','rail','train']);
  const roomCare=new Set(['linenWash','sofaWash','flush']);
  let run;
  function sync(){
    if(run?.owner===G.pursuit)return;
    run={owner:G.pursuit,requests:new Set(),offices:new Map(),hotels:new Map(),crowds:new WeakMap(),
      incident:null,witness:null,alibiUntil:-1,collapsed:false};
  }
  function priceOf(key){
    const q=quotes[key];
    if(!q)return null;
    const mult=(typeof WorldEncounters!=='undefined'&&WorldEncounters.theme?(WorldEncounters.theme().quoteMult||1):1)
      *(typeof TideStory!=='undefined'&&TideStory.claimMultiplier?TideStory.claimMultiplier():1);
    return [Math.round(q[1]*mult),q[0]];
  }
  function ask(key,at,billNow=true){
    sync();
    if(!quotes[key]||run.requests.has(key))return;
    run.requests.add(key);
    if(billNow&&G.pursuit&&G.running&&!G.over&&G3.started){
      const q=priceOf(key);
      const pos=at&&Number.isFinite(at.x+at.z)?at:{x:rat.x/TILE,z:rat.y/TILE};
      if(q)PURSUIT.record('satire',key,{at:pos,asset:{quote:q},source:Evidence.active});
    }
  }
  const earn=(id,n)=>Casebook.anecdote(id,n);
  function attachment(){
    sync();
    const mult=(typeof WorldEncounters!=='undefined'&&WorldEncounters.theme?(WorldEncounters.theme().quoteMult||1):1)
      *(typeof TideStory!=='undefined'&&TideStory.claimMultiplier?TideStory.claimMultiplier():1);
    return Array.from(run.requests,k=>{
      const q=quotes[k];
      return mult>1?[q[0],Math.round(q[1]*mult)]:q;
    });
  }
  function denial(seed){
    sync();
    const eligible=excuses.filter((line,i)=>{
      if(i===1)return run.requests.has('shoes')||run.requests.has('cat');
      if(i===2||i===5)return run.requests.has('expert');
      if(i===3||i===4)return run.requests.has('cat');
      if(i===6)return run.collapsed;
      return true;
    });
    return eligible[seed%eligible.length];
  }
  function indoors(root,key,at,amount){
    const here=G.inBuilding,b=here?.building;
    if(!b||here.riding||root.scope!==WRECK3.layer()||at?.scope&&at.scope!==root.scope)return;
    if(b.use==='hotel'&&b.landmark&&roomCare.has(key)){
      let found=run.hotels.get(b.id);
      if(!found)run.hotels.set(b.id,found=new Set());
      found.add(key);
      earn('review',found.size);
    }
    if(b.kind==='office'||b.kind==='tower'&&b.use!=='hotel'||b.floors?.[here.level]?.program==='office'){
      const value=(run.offices.get(b.id)||0)+amount;
      run.offices.set(b.id,value);
      if(value>=100000)earn('salary');
    }
    if(b.airport&&here.level===1&&key==='poops'&&Luggage.vip(root.x-b.x0,root.z-b.y0))ask('lounge');
  }
  function nearby(a){
    return a&&a.scope===WRECK3.layer()&&!G.inHole&&!G.inPipe&&
      Math.hypot(rat.x/TILE-a.x,rat.y/TILE-a.z)<=12;
  }
  function watching(a){
    if(!nearby(a))return false;
    const p=C3.screenOf(a.x*TILE,a.z*TILE,a.y+.45);
    return p&&p.z>=-1&&p.z<=1&&p.x>=0&&p.x<=window.innerWidth&&p.y>=0&&p.y<=window.innerHeight;
  }
  function major(root,key,asset,at){
    const car=key==='carCrashes'&&Number.isFinite(asset?.x+asset?.y);
    const a={id:root.id,scope:at?.scope??root.scope,x:car?asset.x/TILE:at?.x??root.x,
      z:car?asset.y/TILE:at?.z??root.z,y:car?(asset.deckY||0):at?.base??at?.y??0,time:G.t};
    run.incident=a;
    run.alibiUntil=G.t+5;
    if(run.witness?.id===root.id)run.witness.time=G.t;
    else if(!run.witness&&watching(a))run.witness=a;
  }
  function bill({root,key,kind,amount,at,asset}){
    if(key==='satire')return;
    // 首坨拉屎记入附单报价，不立刻改变单次 ¥50 基础计费；三人连环滑倒请出专家时再正式定损。
    if(key==='poops')ask('expert',at,false);
    if(key==='catSlips')ask('cat',at);
    if(key==='npcSlips'||key==='ownerSlips'||key==='catTrip')ask('shoes',at);
    if(key==='broken'&&kind==='building')run.collapsed=true;
    const loss=G.pursuit.loss;
    if(loss>=150000&&loss-amount<150000){
      ask('meal');
      CITY_NEWS.special('profit');
    }
    if(loss>=1000000&&loss-amount<1000000){
      ask('grant');
      CITY_NEWS.special('influence');
    }
    if(root.kind==='drop'){
      if(root.total>1000000)earn('whale');
      if(G.t-root.born>=15&&mishaps.has(key))earn('late');
    }
    if(G.inBuilding)indoors(root,key,at,amount);
    // A bill belongs to the player already. Never infer a chain from two nearby hits.
    if(key==='carCrashes'||key==='train'||key==='broken'&&kind==='building'||
       root.total>=30000&&root.total-amount<30000){
      major(root,key,asset,at);
    }else if(run.witness?.id===root.id)run.witness.time=G.t;
  }
  function slip({n,p,cleaning}){
    if(cleaning){ask('resign');ask('mop');earn('recursive');}
    const root=Evidence.of(p);
    if(!n||root?.kind!=='drop')return;
    let team=run.crowds.get(root);
    if(!team)run.crowds.set(root,team={people:new WeakSet(),count:0});
    if(team.people.has(n))return;
    team.people.add(n);
    if(++team.count!==3)return;
    if(G.pursuit&&G.running&&!G.over&&G3.started&&!run.expertBilled){
      run.expertBilled=true;
      const q=priceOf('expert');
      if(q)PURSUIT.record('satire','expert',{at:{x:root.x,z:root.z},asset:{quote:q},source:p});
    }
    if(root.scope==='street'){
      CITY_NEWS.serial(root.title,root.where);
    }
    CITY_NEWS.special('skating');
  }
  function emit(kind,data={}){
    if(!G.pursuit||!G3.started||G3.paused||!G.running||G.over)return;
    sync();
    switch(kind){
      case 'bill':bill(data);break;
      case 'drop':{
        const r=Tide.railState();
        if(r?.mode==='train'&&r.train?.line)earn('civil',r.train.line.id);
        break;
      }
      case 'hole':if(G.t<=run.alibiUntil)earn('alibi');break;
      case 'eat':
        if(G.pursuit.level===6)CITY_NEWS.special('snack');
        if(rat.hero==='capybara'&&nearby(run.incident)&&G.t-run.incident.time<=6)earn('calm');
        break;
      case 'catSlip':if(data.p?.fromRat)earn('equal',data.c?.id);break;
      case 'npcSlip':slip(data);break;
      case 'crowd':if(data.count>=3)ask('crowd');break;
      case 'boxRooms':earn('parcel');break;
      case 'agentSlip':earn('winter');break;
      case 'suitSlip':ask('suit');break;
      case 'dirtyMop':ask('mop');CITY_NEWS.special(kind);break;
      case 'mopSlip':ask('mop');ask('resign');earn('recursive');break;
      case 'robot':case 'buffet':case 'wedding':case 'copy':case 'officeChair':
      case 'shopping':case 'vending':case 'escalator':case 'treadmill':case 'turnstile':
      case 'footprints':case 'fanSplat':case 'hygieneAward':case 'steamerStall':case 'quiltGhost':
      case 'pigeonStrike':case 'teaFlood':case 'pollenCloud':case 'inflatableCat':case 'chiliSmoke':
      case 'buskerChaos':case 'shadowCinema':case 'shutterBonk':case 'durianBowl':
      case 'squareDance':case 'leashMummy':case 'resumeStorm':case 'sprinklerSoak':
      case 'seesawLaunch':case 'trashWarden':case 'ribbonCut':case 'coffeeRelay':
      case 'soapBubble':case 'liveHijack':case 'modernArt':case 'insSignFlip':
      case 'chessDisaster':case 'schoolBalloons':case 'viaductTop':case 'ratDunk':
      case 'flourBoom':case 'mazeDecoy':
      case 'taichiSquad':case 'lakeWedding':case 'goosePatrol':case 'dinoFossil':
      case 'hospitalBed':case 'lakeFountain':case 'quietAlarm':
      case 'forkliftDrift':case 'paintSpill':case 'blindboxQC':case 'conveyorRush':
      case 'magnetLift':case 'cryoFreeze':case 'wetConcrete':case 'portaPotty':
      case 'craneSwing':case 'siteAlarm':case 'fishEscape':case 'crabAuction':
      case 'seagullRaid':case 'fishTankBreak':case 'champagneSpray':
      case 'portFoghorn':case 'driedFish':case 'sandcastleRuined':case 'shrimpBomb':
      case 'operaGong':case 'saltAvalanche':case 'fishNetTrap':
      case 'birdMasters':case 'wetlandArt':case 'campingRocket':
      case 'protectedRat':case 'typhoonWave':case 'reedBounce':
      case 'meditationFrog':case 'wigCat':case 'tidalSlap':
      case 'morseSOS':case 'vinylSpin':case 'sailGlide':
      case 'rcRegatta':case 'kinderPet':case 'windchimeBlast':
      case 'lifeboatSled':case 'weatherBalloon':case 'anglerCry':
      case 'symphonyTuba':case 'robotFlip':case 'artSwap':
      case 'windTunnelBlast':case 'conductorMix':case 'cuckooBonk':
      case 'zeroDaysReset':case 'geigerPanic':case 'hazmatBall':case 'glowCheese':
      case 'delayLunch':case 'vipHonor':
      case 'metroBusker':case 'metroRushDoor':case 'metroCabinSwing':case 'ebikeCrash':
      case 'waterTruck':case 'botDeadlock':case 'weddingConvoy':case 'sofaMovers':
      case 'rainFountain':case 'stormSelfie':case 'foodPhoto':case 'bossPPT':
      case 'eggRush':case 'windowSoap':case 'wantedPoster':case 'championPoodle':
      case 'morningTree':case 'noonLockers':case 'duskCrayfish':case 'nightDrunk':
      case 'nightSnackCart':case 'clawMachine':case 'archRoll':case 'drivingSchool':
      case 'magicBox':case 'bronzeStatue':case 'proposalDrone':case 'barberStall':
      case 'carwashFoam':case 'hotelLuggage':case 'gymProtein':case 'hospitalNeedle':
      case 'aptCabbage':
      case 'icecreamVan':case 'armoredCash':case 'dogWalker':case 'streetSweeper':
      case 'fruitPickup':case 'lionDance':case 'fortuneTeller':case 'karaokeBooth':
      case 'sugarArt':case 'massageChair':case 'pancakeFlip':case 'bubbleTeaLine':
      case 'droneShow':case 'treadmillDemo':case 'cottonCandy':case 'photobooth':
      case 'trampolinePromo':case 'manholeSteam':case 'balloonClown':case 'fogMimic':
      case 'rainDuckBoat':case 'heatIceblock':case 'morningJianbing':case 'noonHammock':
      case 'nightProjector':case 'cafeLatte':case 'officeCoffeeFlood':case 'mallMannequin':
      case 'hotelChoco':case 'gymYogaBalls':case 'aptMahjong':
        CITY_NEWS.special(kind,data.at);break;
      case 'quote':if(data.key&&quotes[data.key])ask(data.key,data.at);break;
    }
  }
  function update(dt){
    if(!G.pursuit||!G.running||!G3.started||G3.paused||G.over||!dt)return;
    sync();
    const a=run.witness;
    if(!a)return;
    if(!watching(a))run.witness=null;
    else if(G.t-a.time>=4){earn('witness');run.witness=null;}
  }
  return {emit,update,attachment,denial,priceOf};
})();
