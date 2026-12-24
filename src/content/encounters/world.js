function CityEncounters(api){
  'use strict';
  const P=Math.PI, T=TILE;
  const {EncounterFleet, Evidence, dropFood, emitNews, emitQuote, gap, groundAt, hitBot, impactCars,
    knockPerson, nearbyCats, now, openSpot,
    runawayContacts, slowPursuer, sound, stunCat, tell, tickRovingVehicle, triggerImpact, updateWreck, vehicles} = api;
  const botReaction={hitNpcMsg:'无人车失控撞人啦！！',hitPurMsg:'被失控无人车撞翻了！',hitCatMsg:'被失控无人车铲飞！'};
  const SPECS={
    roving_sprinkler:{
      id:'roving_sprinkler',vehicle:RoadFleet.variants.water,kind:'roving',name:'照常完成KPI的市政洒水车',
      label:'拧歪洒水车喷嘴',
      announce:'哪怕天气再怪，市政洒水车仍放着《致爱丽丝》一丝不苟地完成今日洒水 KPI。',
      build:WorldScene.makeWaterTruckMesh,speed:4.4
    },
    roving_bots_deadlock:{
      id:'roving_bots_deadlock',vehicle:RoadFleet.variants.botPair,kind:'street',name:'无人配送小车礼貌死锁',
      label:'糊住无人车激光雷达',
      announce:'两辆无人配送车在路口礼貌互让陷入无限死锁，反复播报“您先请，谢谢”。',
      build:WorldScene.makeBotsDeadlockMesh
    },
    roving_wedding_convoy:{
      id:'roving_wedding_convoy',vehicle:RoadFleet.variants.wedding,kind:'roving',name:'按分钟计费的租借婚车队',
      label:'挡路让租车超时计费',
      announce:'按分钟计费的豪车婚车队正焦急巡游，新郎频频看表担心超出一分钟扣押金。',
      build:WorldScene.makeWeddingConvoyMesh,speed:3.8,
      npcs:[{dx:0,dz:-.45,look:'groom',ai:'seated_victim',seated:true,followOffset:{dx:0,dz:-.45},kindName:'婚车新郎',
        idleLines:['快开！超时一分钟扣五百押金！'],disruptLines:['别管手捧花了！押金还能退吗？！']}]
    },
    roving_sofa_movers:{
      id:'roving_sofa_movers',kind:'street',name:'路边摆烂的搬家师傅',
      label:'碰倒脚手引发就地躺平',
      announce:'两位搬家师傅扛着三米沙发停在路边，正认真讨论“要不今天干脆不搬了”。',
      build:WorldScene.makeSofaMoversMesh,
      npcs:[
        {dx:-1.65,dz:0,look:'mover',ai:'mover_slacker',tag:'sitter',kindName:'搬家师傅',
          idleLines:['好沉啊，要不歇会儿？'],disruptLines:['今天不搬了，请按工伤走流程！']},
        {dx:1.65,dz:0,look:'mover',ai:'mover_slacker',kindName:'搬家师傅',
          idleLines:['再走两步腿断了…'],disruptLines:['行，我也下班刷手机去了！']}
      ]
    },
    wx_rain_puddle:{
      id:'wx_rain_puddle',propType:null,kind:'weather',weather:['rain','storm'],name:'“绝对防滑大理石”雨天验收现场',
      label:'帮验收员测试防滑系数',
      announce:'市政刚给“绝对防滑进口大理石”挂上验收牌，结果天公作美下起了雨。',
      build:WorldScene.makeRainPuddleMesh,
      npcs:[
        {dx:-1.7,dz:1.3,look:'boss',ai:'boss_lecture',hasUmb:true,kindName:'防滑验收主管',
          idleLines:['绝对防滑！进口大理石！'],disruptLines:['属正常磨合期！别拍我劈叉！']},
        {dx:1.7,dz:1.3,look:'worker',ai:'photographer',hasUmb:true,kindName:'验收摄影员',
          idleLines:['领导再笑一下！'],disruptLines:['防滑砖比冰面还滑啊！！']}
      ]
    },
    wx_storm_selfie:{
      id:'wx_storm_selfie',kind:'weather',weather:['storm'],name:'雷暴天“求一键三连”主播',
      label:'打断雷暴天博流量直播',
      announce:'雷暴天仍有主播举着两米金属自拍杆喊“只要点关注，天雷劈不到家人们”。',
      build:WorldScene.makeStormSelfieMesh,
      npcs:[{dx:0,dz:.2,look:'influencer',ai:'photographer',kindName:'雷暴流量主播',
        idleLines:['家人们点关注！雷劈不到我！'],disruptLines:['手机剩 1% 电量先点个三连再跑！']}]
    },
    indoor_food_photo:{
      id:'indoor_food_photo',kind:'indoor',room:'dining',name:'拍菜一小时不准动筷席',
      label:'替饥饿同伴先尝一口蛋糕',
      announce:'邻桌架着补光灯狂拍奶油蛋糕已满五十分钟，同伴面如死灰却不敢动叉。',
      build:WorldScene.makeFoodPhotoMesh,
      npcs:[
        {dx:.95,dz:-.45,look:'influencer',ai:'photographer',kindName:'拍菜网红',
          idleLines:['别动叉！光线还差两度！'],disruptLines:['我还没发朋友圈呢！！']},
        {dx:-.95,dz:-.45,look:'worker',ai:'seated_victim',seated:true,idleActivity:'doze',kindName:'饥饿同伴',
          idleLines:['拍了五十分钟我快低血糖了…'],disruptLines:['谢谢老鼠！终于能散伙去吃面了！']}
      ]
    },
    indoor_boss_ppt:{
      id:'indoor_boss_ppt',kind:'indoor',room:'office',name:'老板画大饼季度动员会',
      label:'窜上会议桌宣布提前散会',
      announce:'会议室里老板正论证“少发奖金是为了保护大家初心”，全员眼神放空。',
      build:WorldScene.makeBossPPTMesh,
      npcs:[
        {dx:.95,dz:-.85,look:'boss',ai:'boss_lecture',kindName:'画大饼老板',
          idleLines:['少发奖金是为了保护初心！','明年上市每人发期权！'],disruptLines:['都坐下！谁准你们提前下班的！']},
        {dx:-.8,dz:1.05,look:'worker',ai:'slacker_worker',seated:true,idleActivity:'doze',kindName:'摸鱼员工',
          idleLines:['又画大饼…'],disruptLines:['谢谢鼠总！提前下班啦！']},
        {dx:0,dz:1.05,look:'worker',ai:'slacker_worker',seated:true,idleActivity:'phoneCheck',shirt:'#6d9878',kindName:'摸鱼员工',
          disruptLines:['散会啦！猫别挡门！']},
        {dx:.8,dz:1.05,look:'worker',ai:'slacker_worker',seated:true,idleActivity:'doze',shirt:'#8c7098',kindName:'摸鱼员工',
          disruptLines:['感谢鼠总放假！']}
      ]
    },
    indoor_egg_rush:{
      id:'indoor_egg_rush',kind:'indoor',room:'retail',name:'限购特价鸡蛋抢购潮',
      label:'推倒促销台终结特价争夺',
      announce:'每人限购半斤的特价鸡蛋台前气氛剑拔弩张，像在抢最后一张诺亚方舟船票。',
      build:WorldScene.makeEggRushMesh,
      npcs:[
        {dx:1.4,dz:.4,look:'shopper',ai:'queue_mob',kindName:'抢鸡蛋市民',idleLines:['别插队！每人限半斤！'],disruptLines:['我的特价鸡蛋滚远啦！']},
        {dx:-1.4,dz:.5,look:'shopper',ai:'queue_mob',shirt:'#d98a3b',kindName:'抢鸡蛋市民',disruptLines:['蛋液太滑啦！']},
        {dx:0,dz:-1.3,look:'elder',ai:'queue_mob',kindName:'抢鸡蛋大爷',disruptLines:['我早上五点就来排了！']}
      ]
    },
    street_window_rig:{
      id:'street_window_rig',kind:'street',name:'外墙“零拒赔”横幅施工吊篮',
      label:'扯松边绳把“零拒赔”折成“零赔”',
      announce:'外墙吊篮正给潮湾保险挂“零拒赔”巨幅横幅，右边绳扣看着不太结实。',
      build:WorldScene.makeWindowRigMesh,
      npcs:[{dx:1.3,dz:.8,look:'worker',ai:'chaser_guard',kindName:'外墙督工',
        idleLines:['左边拉高点！把拒字露出来！'],disruptLines:['快把“拒”字拉平别让路人拍！']}]
    },
    street_wanted_poster:{
      id:'street_wanted_poster',kind:'street',name:'画风抽象的老鼠通缉令',
      label:'当面在自己抽象画像上签个到',
      announce:'物业大叔正往电线杆贴你的通缉令，画像抽象得连猫都认不出是哺乳动物。',
      build:WorldScene.makeWantedPosterMesh,
      npcs:[{dx:.75,dz:.65,look:'guard',ai:'chaser_guard',kindName:'物业大叔',
        idleLines:['照着这画像肯定一抓一个准！'],disruptLines:['通缉令正主就在脚边！画得根本不像啊！']}]
    },
    street_champion_poodle:{
      id:'street_champion_poodle',propType:null,kind:'street',name:'¥2,800 精致美容冠军犬',
      label:'免费赠送自然风泥点造型',
      announce:'刚花 ¥2,800 吹成几何圆球的冠军贵宾犬正在走秀，狗主称“它很有尊严”。',
      build:WorldScene.makeChampionPoodleMesh,
      npcs:[{dx:-.95,dz:0,look:'influencer',ai:'chaser_guard',kindName:'冠军犬主人',
        idleLines:['刚花两千八吹的造型！'],disruptLines:['我的两千八美容费和它的尊严啊！！']}]
    }
  };
  function disrupt(ev,{spot,people,cats,pur}){
    switch(ev.id){
      case 'roving_sprinkler':{
        sound(ev,'splash');
        ring(ev.x,ev.y,'#7fe2ff',18,220,.48);
        tell(ev,'洒水车喷嘴被拧歪，司机慌神猛打方向盘连车带水罐失控冲向路边！','#7fe2ff',18);
        ev.runDrift=(Math.random()<.5?1:-1)*.34;
        for(const poo of G.poops)if(poo&&poo.floor===G.floor&&gap(poo,ev)<7*T){poo.r=Math.min(poo.r*1.45,46);poo.smear=1;}
        for(const n of people)knockPerson(n,ev,'洒水车失控冲过来啦！！',3.0);
        for(const c of cats)stunCat(c,4.5,'落汤鸡彻底罢工！');
        for(const u of pur)slowPursuer(u,4.0,'被高压水柱冲飞了！');
        emitNews('waterTruck',spot);emitQuote('waterTruck');
        break;
      }
      case 'roving_bots_deadlock':{
        sound(ev,'crash');
        ring(ev.x,ev.y,'#ff784d',14,175,.42);
        tell(ev,'无人车激光雷达被糊！双车误判“前方畅通”全速盲冲撞向四周！！','#ffae52',18);
        const sy=Math.sin(ev.yaw),cy=Math.cos(ev.yaw);
        const mkBot=(mesh,localZ,initYaw,tiltSign)=>{
          if(mesh?.eyesOk)mesh.eyesOk.visible=false;
          if(mesh?.eyesErr)mesh.eyesErr.visible=true;
          const wx=ev.x+sy*localZ*T,wy=ev.y+cy*localZ*T;
          return {
            mesh,x:wx,y:wy,baseY:groundAt(wx,wy),
            yaw:initYaw,speed:9.6,crashed:false,crashAt:0,
            smokeT:0,tiltSign,life:0
          };
        };
        // 切换至世界坐标由物理碰撞驱动，杜绝原地画圈穿墙
        if(ev.mesh){
          ev.mesh.position.set(0,0,0);
          ev.mesh.rotation.set(0,0,0);
        }
        const bA=mkBot(ev.mesh?.botA,-.95,ev.yaw+.42,1);
        const bB=mkBot(ev.mesh?.botB,.95,ev.yaw+P+.42,-1);
        ev.bots=[bA,bB];
        vehicles.detach(ev);
        for(const b of ev.bots)vehicles.attach(b,RoadFleet.variants.deliveryBot,hitBot);
        ev.impactCause=Evidence.begin('impact','失控无人配送车',ev,{scope:'street',x:ev.x/T,z:ev.y/T});
        for(const b of ev.bots){
          if(b.mesh){b.mesh.position.set(b.x/T,b.baseY,b.y/T);b.mesh.rotation.set(0,b.yaw,0);}
        }
        emitNews('botDeadlock',spot);emitQuote('botLidar');
        break;
      }
      case 'roving_wedding_convoy':{
        triggerImpact(ev,ev.x,ev.y,{r:2.6,amount:12,blast:true,glass:true,crashCars:true,shake:.5,col:'#ff8fa8',label:'租借婚车连环追尾'});
        ev.crashed=true;ev.crashAt=now();
        EncounterFleet.pileup(ev,[ev.mesh.lead,ev.mesh.car2,ev.mesh.car3]);
        tell(ev,'租来的婚车急刹连环追尾！新郎第一句话问的不是新娘，而是“押金还能退吗”！','#ff8fa8',18);
        for(let i=0;i<3;i++)dropFood(ev.x+(Math.random()-.5)*130,ev.y+(Math.random()-.5)*130,i%2?'milk':'cheese');
        for(const n of people)knockPerson(n,ev,'租车超时每分钟加收五百啊！！',2.8);
        for(const c of cats)stunCat(c,3.8,'围观豪车押金纠纷看愣了！');
        for(const u of pur)slowPursuer(u,3.5,'新郎拉着我问能不能算车险！');
        emitNews('weddingConvoy',spot);emitQuote('weddingConvoy');
        break;
      }
      case 'roving_sofa_movers':{
        triggerImpact(ev,ev.x,ev.y,{r:1.7,amount:7,shake:.3,col:'#ffae52',scatter:'stone',label:'搬家大沙发砸地'});
        tell(ev,'搬家师傅松手砸落三米沙发并顺势躺平：“今天不搬了，请按工伤走流程。”','#ffae52',18);
        for(const n of people)knockPerson(n,ev,'师傅别把沙发甩马路中间啊！',2.6);
        for(const c of cats)stunCat(c,4.2,'被路中大沙发挡得怀疑猫生！');
        for(const u of pur)slowPursuer(u,3.8,'绕不开这张三米摆烂沙发！');
        emitNews('sofaMovers',spot);emitQuote('sofaMovers');
        break;
      }
      case 'wx_rain_puddle':{
        sound(ev,'splash');
        ring(ev.x,ev.y,'#7fe2ff',14,175,.45);
        tell(ev,'“绝对防滑大理石”遇雨即滑！验收员劈叉倒地仍举牌：“属正常磨合期！”','#8be4ff',18);
        if(ev.mesh?.puddle)ev.mesh.puddle.visible=false;
        if(ev.mesh?.brownPuddle)ev.mesh.brownPuddle.visible=true;
        for(const n of people)knockPerson(n,ev,'这防滑砖怎么比冰面还滑！！',3.0);
        for(const c of cats)stunCat(c,4.2,'在示范防滑砖上刹不住爪！');
        for(const u of pur)slowPursuer(u,4.0,'连验收员都站不起来了！');
        emitNews('rainFountain',spot);emitQuote('rainSuit');
        break;
      }
      case 'wx_storm_selfie':{
        triggerImpact(ev,ev.x,ev.y,{r:2.4,amount:14,blast:true,shake:.75,sfx:'boom',col:'#fff082',scatter:'fire',label:'雷暴自拍杆引雷'});
        tell(ev,'炸雷劈焦自拍杆砸裂路面！主播盯着 1% 电量喊：“家人们先点个关注！”','#fff082',18);
        if(ev.mesh?.afro)ev.mesh.afro.visible=true;
        if(ev.mesh?.bolt)ev.mesh.bolt.visible=true;
        for(const n of people)knockPerson(n,ev,'都劈焦了还在求一键三连啊！！',3.0);
        for(const c of cats)stunCat(c,4.4,'被天雷和敬业精神双重震慑！');
        for(const u of pur)slowPursuer(u,4.0,'先别管流量了躲雷吧！');
        emitNews('stormSelfie',spot);emitQuote('selfieZap');
        break;
      }
      case 'indoor_food_photo':{
        sound(ev,'splat');
        tell(ev,'精准空降三层奶油蛋糕！网红尖叫：我还没发朋友圈呢！！','#ff8fa8',18);
        if(ev.mesh?.cake)ev.mesh.cake.visible=false;
        if(ev.mesh?.splat)ev.mesh.splat.visible=true;
        rat.gut=CFG.gutMax;
        dropFood(ev.x+40,ev.y,'cheese');dropFood(ev.x-40,ev.y,'milk');
        for(const n of people)knockPerson(n,ev,'拍了一小时一口没吃上啊！！',2.8);
        for(const c of cats)stunCat(c,3.8,'糊了一脸奶油！');
        emitNews('foodPhoto',spot);emitQuote('cakePhoto');
        break;
      }
      case 'indoor_boss_ppt':{
        sound(ev,'click');
        tell(ev,'大饼 PPT 被切屏！全屋打工人欢呼“提前下班啦！”顺手挡住追兵！！','#ffd84d',18);
        if(ev.mesh?.ratScreen)ev.mesh.ratScreen.visible=true;
        for(const n of people)knockPerson(n,ev,'散会啦！感谢鼠总！！',2.4);
        for(const c of cats)stunCat(c,4.6,'被下班人潮挤在门外！');
        for(const u of pur)slowPursuer(u,4.2,'全是欢呼下班的员工过不去！');
        emitNews('bossPPT',spot);emitQuote('bossPPT');
        break;
      }
      case 'indoor_egg_rush':{
        sound(ev,'crash');
        ring(ev.x,ev.y,'#ffdf4f',14,175,.42);
        tell(ev,'特价鸡蛋山崩塌！整片通道变身金黄“蛋液溜冰场”！！','#ffdf4f',18);
        if(ev.mesh?.eggStack)ev.mesh.eggStack.visible=false;
        if(ev.mesh?.yolkPool)ev.mesh.yolkPool.visible=true;
        dropFood(ev.x+35,ev.y+25,'cheese');dropFood(ev.x-35,ev.y-25,'milk');
        for(const n of people)knockPerson(n,ev,'我的限购鸡蛋滑出三米远！！',3.0);
        for(const c of cats)stunCat(c,4.2,'蛋液太滑根本刹不住爪！');
        for(const u of pur)slowPursuer(u,3.8,'满地蛋液原地劈叉！');
        emitNews('eggRush',spot);emitQuote('eggSlip');
        break;
      }
      case 'street_window_rig':{
        triggerImpact(ev,ev.x,ev.y,{r:2.1,amount:10,glass:true,shake:.4,col:'#ffd84d',scatter:'stone',label:'外墙吊篮坠落砸损'});
        tell(ev,'边绳崩断吊篮重重砸落！潮湾保险“零拒赔”横幅折成“零赔”，路人鼓掌称诚实！','#ffd84d',18);
        if(ev.mesh?.foam)ev.mesh.foam.visible=true;
        for(const n of people)knockPerson(n,ev,'快拍下来！潮湾保险终于诚实了一次！',3.0);
        for(const c of cats)stunCat(c,4.2,'被坠落吊篮和围观人群堵在原地！');
        for(const u of pur)slowPursuer(u,3.8,'别拍了！快把“拒”字拉平！');
        emitNews('windowSoap',spot);emitQuote('windowSoap');
        break;
      }
      case 'street_wanted_poster':{
        sound(ev,'click');
        tell(ev,'当事鼠当面往极丑通缉令盖章！物业大叔吓得把浆糊桶扣自己头上！！','#ffe159',18);
        if(ev.mesh?.stamp)ev.mesh.stamp.visible=true;
        if(ev.mesh?.bucketFloor)ev.mesh.bucketFloor.visible=false;
        if(ev.mesh?.bucketOnHead)ev.mesh.bucketOnHead.visible=true;
        for(const n of people)knockPerson(n,ev,'通缉令上的老鼠就在脚边！！',2.6);
        for(const c of cats)stunCat(c,3.8,'盯着抽象画像认不出真鼠！');
        for(const u of pur)slowPursuer(u,3.4,'这画像画得像谁啊？！');
        emitNews('wantedPoster',spot);emitQuote('wantedPoster');
        break;
      }
      case 'street_champion_poodle':{
        sound(ev,'splat');
        ring(ev.x,ev.y,'#8a522a',12,155,.4);
        tell(ev,'¥2,800 棉花糖贵宾犬秒变泥点造型！狗主捂胸倒地：我的美容费！！','#ff9c5a',18);
        if(ev.mesh?.mudSpots)ev.mesh.mudSpots.visible=true;
        for(const n of people)knockPerson(n,ev,'冠军犬甩了一地泥点子！！',2.8);
        for(const c of cats)stunCat(c,4.0,'被甩毛贵宾犬糊了一身！');
        for(const u of pur)slowPursuer(u,3.4,'别挡着冠军犬甩毛！');
        emitNews('championPoodle',spot);emitQuote('championPoodle');
        break;
      }
    }
    return true;
  }
  function tick(ev,dt){
    const t=now(),m=ev.mesh;
    if(ev.id==='roving_sprinkler'){
      if(m.beacon)m.beacon.rotation.y+=dt*10;
      tickRovingVehicle(ev,dt,{
        runSpeed:8.6,radius:2.7,amount:14,maxRun:2.4,
        label:'失控洒水车撞毁路产',
        crashMsg:'洒水车撞毁路边设施翻停，水箱彻底决堤：“今日洒水 KPI 超额完成！”'
      });
      if(m.wheels&&!ev.crashed)m.wheels.forEach(w=>{w.rotation.x+=dt*(ev.disrupted?8.6:ev.speed)*3;});
      if(m.spray){
        m.spray.visible=!ev.towWreck?.tow&&!ev.towWreck?.towed;
        const sc=ev.crashed?2.2:(ev.disrupted?(1.8+Math.sin(t*14)*.4):(1+Math.sin(t*8)*.12));
        m.spray.scale.set(sc,1,sc);
        if(ev.disrupted&&!ev.crashed)m.spray.rotation.y=Math.sin(t*9)*.7;
      }
      if(!ev.towWreck?.tow&&!ev.towWreck?.towed&&t>=ev.nextPulse){
        ev.nextPulse=t+.55;
        for(const poo of G.poops)if(poo&&poo.floor===0&&gap(poo,ev)<4.2*T){poo.r=Math.min(poo.r*1.12,42);poo.smear=.85;}
        for(const c of nearbyCats(ev.x,ev.y,4.4*T))stunCat(c,3.0,'被洒水车冲成落汤鸡！');
      }
      if(!ev.crashed&&t>=ev.shoutCd&&gap(ev,rat)<20*T){ev.shoutCd=t+8;tell(ev,'♪ 致爱丽丝~ 请注意避让洒水车 ♪','#8be4ff',13);}
    }else if(ev.id==='roving_bots_deadlock'){
      if(!ev.disrupted){
        if(m.botA)m.botA.position.z=-.95+Math.sin(t*7)*.07;
        if(m.botB)m.botB.position.z=.95-Math.sin(t*7)*.07;
        if(t>=ev.shoutCd&&gap(ev,rat)<16*T){ev.shoutCd=t+5.5;tell(ev,'您先请！不，您先请！正在为您礼貌死锁！','#63f0ff',13);}
      }else if(Array.isArray(ev.bots)){
        const wreckBot=(b,hitX,hitY,reason,hitCar,hitMesh)=>{
          if(b.crashed)return;
          b.crashed=true;b.crashAt=t;b.speed=0;
          // 撞击点轻微回弹，绝不穿进墙体内部
          b.x-=Math.sin(b.yaw)*.28*T;b.y-=Math.cos(b.yaw)*.28*T;
          b.baseY=groundAt(b.x,b.y);
          if(b.mesh.lid)b.mesh.lid.rotation.x=-.68;
          triggerImpact(ev,hitX,hitY,{origin:b,hitCar,hitMesh,blast:true,glass:true,r:2.25,
            amount:12,col:'#ff7a45',radius:175,shake:.48,duration:.22});
          const foods=['coffee','cheese','rice','banana'];
          for(let k=0;k<2;k++)dropFood(b.x+(Math.random()-.5)*75,b.y+(Math.random()-.5)*75,foods[Math.floor(Math.random()*foods.length)]);
          tell(b,reason==='car'?'失控无人车撞上轿车：“抱歉，已送达！”':reason==='wall'?'失控无人车撞毁墙体设施：“已为您破墙配送，请给五星！”':'无人车过热翻车：“配送完成，谢谢惠顾。”','#ffae52',16);
          EncounterFleet.wreck(b,RoadFleet.variants.deliveryBot,b.tiltSign*.52);
        };
        for(const b of ev.bots){
          if(!b.mesh)continue;
          if(b.crashed){updateWreck(b,t,true);continue;}
          b.life+=dt;
          // 轻微偏航盲冲，模拟传感器失灵
          b.yaw+=b.tiltSign*dt*.42;
          const step=b.speed*dt*T;
          const nx=b.x+Math.sin(b.yaw)*step,ny=b.y+Math.cos(b.yaw)*step;
          const {hitCar,hitMesh}=runawayContacts(b,nx,ny,botReaction,true);
          if(hitCar){
            wreckBot(b,nx,ny,'car',hitCar,hitMesh);
            continue;
          }
          // 真实检测撞墙 / 撞街面设施（绝不穿模！）
          if(b.hit||!openSpot(nx,ny,15,b)){
            wreckBot(b,nx,ny,'wall',null,null);
            continue;
          }
          b.x=nx;b.y=ny;b.baseY=groundAt(b.x,b.y);
          b.mesh.position.set(b.x/T,b.baseY,b.y/T);
          b.mesh.rotation.set(0,b.yaw,Math.sin(t*18)*.06);
          if(b.life>=2.8)wreckBot(b,b.x,b.y,'burnout',null,null);
        }
      }
    }else if(ev.id==='roving_wedding_convoy'){
      if(!ev.disrupted){
        tickRovingVehicle(ev,dt,{cruiseSpeed:ev.speed});
        if(m.groom)m.groom.position.y=Math.abs(Math.sin(t*5))*.12;
      }else{
        for(const v of ev.convoy)EncounterFleet.place(v);
      }
    }else if(ev.id==='roving_sofa_movers'){
      if(!ev.disrupted){
        if(m.sofa)m.sofa.position.y=.45+Math.abs(Math.sin(t*8))*.06;
      }else{
        if(m.sofa)m.sofa.position.y+=(0-m.sofa.position.y)*Math.min(1,dt*12);
        if(m.moverL){
          m.moverL.position.x+=(0-m.moverL.position.x)*Math.min(1,dt*8);
          m.moverL.position.y+=(.78-m.moverL.position.y)*Math.min(1,dt*8);
          m.moverL.rotation.z+=(1.48-m.moverL.rotation.z)*Math.min(1,dt*8);
        }
        if(m.moverR)m.moverR.rotation.x+=(1.35-m.moverR.rotation.x)*Math.min(1,dt*8);
        // 丢在车道上的三米大沙发会真实逼停/撞翻来车！
        if(!ev.sofaHitCar){
          impactCars(ev.x/T,ev.baseY,ev.y/T,1.65,(car,mesh)=>{
            if(ev.sofaHitCar||!car?.active||car.effect?.crashed)return;
            ev.sofaHitCar=true;
            triggerImpact(ev,ev.x,ev.y,{r:2.0,amount:10,glass:true,shake:.45,hitCar:car,hitMesh:mesh,label:'轿车撞上路中大沙发'});
          });
        }
      }
    }else if(ev.id==='wx_rain_puddle'){
      if(ev.disrupted&&m.fountain){
        m.fountain.rotation.y+=dt*5;
        m.fountain.scale.y=Math.max(.2,1.1+Math.sin(t*14)*.25-(t-ev.disruptAt)*.06);
      }
      if(!ev.disrupted&&m.actors)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*3+i))*.04;});
    }else if(ev.id==='wx_storm_selfie'){
      if(ev.disrupted){
        if(m.bolt)m.bolt.visible=(t-ev.disruptAt)<.45;
        if(m.stick)m.stick.rotation.z+=(1.35-m.stick.rotation.z)*Math.min(1,dt*12);
        if(m.streamer){
          const a=(t-ev.disruptAt)*8;
          m.streamer.position.set(Math.cos(a)*1.6,Math.abs(Math.sin(t*18))*.24,Math.sin(a)*1.6);
          if(m.afro)m.afro.position.copy(m.streamer.position);
        }
      }else if(m.stick){
        m.stick.rotation.y=Math.sin(t*2.4)*.35;
      }
    }else if(ev.id==='indoor_food_photo'&&m.actors){
      if(ev.disrupted)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*16+i))*.24;});
    }else if(ev.id==='indoor_boss_ppt'){
      if(!ev.disrupted&&m.boss)m.boss.rotation.y=Math.sin(t*3)*.35;
      if(ev.disrupted&&m.workers)m.workers.forEach((w,i)=>{w.position.y=Math.abs(Math.sin(t*14+i))*.36;});
    }else if(ev.id==='indoor_egg_rush'&&m.shoppers){
      if(!ev.disrupted)m.shoppers.forEach((s,i)=>{s.position.y=Math.abs(Math.sin(t*7+i))*.08;});
      else m.shoppers.forEach((s,i)=>{s.rotation.x+=(1.35-s.rotation.x)*Math.min(1,dt*8);s.rotation.y+=dt*6*(i%2?1:-1);});
    }else if(ev.id==='street_window_rig'&&m.gondola){
      if(!ev.disrupted){
        m.gondola.position.y=3.8+Math.sin(t*2.1)*.28;
        m.gondola.rotation.z=Math.sin(t*1.7)*.05;
      }else{
        m.gondola.position.y+=(1.65-m.gondola.position.y)*Math.min(1,dt*9);
        m.gondola.rotation.z+=(.48-m.gondola.rotation.z)*Math.min(1,dt*9);
      }
    }else if(ev.id==='street_wanted_poster'&&m.uncle){
      if(ev.disrupted)m.uncle.position.y=Math.abs(Math.sin(t*14))*.2;
    }else if(ev.id==='street_champion_poodle'&&m.poodle){
      if(!ev.disrupted){
        m.poodle.position.y=Math.abs(Math.sin(t*6))*.08;
      }else{
        m.poodle.rotation.z=Math.sin(t*28)*.32; // 疯狂甩泥
        if(m.owner)m.owner.rotation.x+=(1.42-m.owner.rotation.x)*Math.min(1,dt*9);
      }
    }
  }
  return {specs:SPECS, disrupt, tick};
}
