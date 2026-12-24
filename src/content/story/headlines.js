'use strict';
function storyHeadlines({chapters,StoryRoutes,checkPressConferenceEligibility,enqueueEvent,recentDeedText,sync}){
  const {DEED_META}=StoryScript;
  function evaluateCausalBeats(kind,deedKey,x,y,w,st){
    const s=sync();
    const loss=G.pursuit?G.pursuit.loss:0;
    const level=G.pursuit?G.pursuit.level:0;
    const ghost=st==='ghost';

    // 1. 第 1 章中段事件（老宅闹事/出门被看见/掀翻零鼠患地推摊）：打破「七年零鼠患」平静、播报第 1 章突发快讯，
    //    但不草草结束第 1 章！让玩家完整体验 6 幕序章（拉屎→吃料→房东追出门→掀摊空投→追逃推销员滑车→端掉东广场查勘站）！
    if(!s.ch1Triggered){
      s.ch1Triggered=true;
      const messedHome=!!s.facts.homeMess;
      const boothHit=deedKey==='openingBooth'||!!s.facts.openingBooth;
      enqueueEvent({
        dedupeKey:'ch1_spark',
        chapter:1,
        witness:w.owner||w.npc,
        immediateBubble:messedHome&&w.owner
          ?'我的地毯！！喂，潮湾保险吗，我要赔五十块清洗费！'
          :boothHit?'零鼠患立牌被大老鼠当街掀翻了！！'
          :'卧槽！刚才哪儿钻出来这么只大老鼠？！',
        rumorDelay:4.0,
        mediaDelay:9.5,
        where:'老城区',
        topic:'poops',
        headline:boothHit
          ?'老街「七年零鼠患」地推摊遭当众掀翻，保险坚称系野猫'
          :messedHome
            ?(ghost?'老宅反锁惊现地毯污渍，潮湾保险拒赔五十元':'老宅突发不明毛团窜逃，潮湾保险拒赔五十元')
            :'老城街头惊现不明毛团，潮湾保险否认存在鼠患',
        detail:messedHome
          ?'查勘员用滴管测量后坚称系扫地机自主艺术创作，与鼠无关'
          :'发言人称市民眼花，重申连续七年零鼠患纪录完好无损'
      });
    }

    // 1b. 第 1 章 → 第 2 章（正式走出厚实的 6 幕序章！）：
    //     严格条件：踢翻老城东广场查勘站（eastPlaza），绝不允许在地铁站蹭闸机/站台就跳过第 1 章！
    const ch1Complete=deedKey==='eastPlaza';
    if(s.chapter<2&&ch1Complete){
      const label='老城东广场查勘站失守';
      enqueueEvent({
        dedupeKey:'ch2_ignite',
        chapter:2,
        witness:w.npc,
        immediateBubble:'老城防线彻底炸锅了！快发同城群，骑楼和市中心全要听说了！！',
        rumorDelay:4.5,
        mediaDelay:10.0,
        where:'老城区 · 东广场',
        topic:'chaos',
        headline:`老城失守！「${label}」刷屏同城群，糊图传遍骑楼`,
        detail:'潮湾保险老城查勘组紧急撤回骑楼街市与海湾新城请求增援'
      });
      return;
    }

    // 2. 第 2 章 → 第 3 章（潮湾保险被迫砸八十万包 12 米大屏洗地）：
    //    严格前提：必须完成星光影城首映巨鼠剪影（shadowCinema / Chapter2Arcade.cinDone）才推进第 3 章，绝不因坐地铁、碰闸机或途中炸车跳章！
    if(!s.facts.cbdAdBought&&deedKey==='shadowCinema'){
      const deedLabel=DEED_META[deedKey].short;
      enqueueEvent({
        dedupeKey:'ch3_cbd_ad',
        chapter:3,
        witness:w.npc,
        immediateBubble:'银幕上怎么爬过去一只十米巨鼠影子？！快拍！',
        rumorDelay:5.0,
        mediaDelay:11.0,
        where:'老城 · 骑楼',
        topic:'chaos',
        headline:`热搜发酵！「${deedLabel}」刷屏，保险砸八十万包中央站 12 米大屏！`,
        get detail(){return '市民可'+StoryRoutes.trips.central.text+'，围观八十万大屏剪彩盛典';},
        onCommit:stObj=>{stObj.facts.cbdAdBought=1;}
      });
    }

    // 3. CBD 重大丑闻（婚礼/复印机/商场/直播车/霓虹牌）：
    //    必须先完成第 2 章星光影城并进入第 3 章主线，且第 3 章主线未劫持 12 米大屏总控台前不抢先跳过到第 4 章！
    const ch2DoneNow=chapters.Chapter2Arcade.cinDone;
    const ch3Guided=chapters.Chapter3CBD.stage>=1&&chapters.Chapter3CBD.stage<=3;
    const canFlipAd=ch2DoneNow&&(['liveHijack','insSignFlip'].includes(deedKey)||(!ch3Guided&&s.chapter>=3&&['wedding','copier','mall'].includes(deedKey)));
    if(!s.ch3AdFlipped&&canFlipAd){
      const deedLabel=DEED_META[deedKey].short;
      if(s.facts.cbdAdBought||loss>=25000){
        s.ch3AdFlipped=true;
        const adLine=s.facts.cbdAdBought
          ?`八十万广告位翻车！「${deedLabel}」霸屏，潮湾保险股价腰斩`
          :`市中心突发「${deedLabel}」，潮湾保险口碑崩盘股价大跌`;
        enqueueEvent({
          dedupeKey:'ch4_cbd_flip',
          chapter:4,
          witness:w.npc,
          immediateBubble:`全拍进直播间了！！「${deedLabel}」直接把潮湾保险脸打肿了！！`,
          rumorDelay:4.0,
          mediaDelay:8.5,
          where:'海湾新城',
          topic:'influence',
          headline:adLine,
          detail:'首席拒赔官震怒：紧急高薪聘请权威学者赴镜湖自然博物馆召开鉴定会辟谣',
          onCommit:stObj=>{stObj.facts.stockCrashed=1;stObj.facts.expertsHired=1;}
        });
      }else{
        enqueueEvent({
          dedupeKey:'cbd_early_'+deedKey,
          chapter:Math.max(s.chapter,2),
          witness:w.npc,
          immediateBubble:`天呐！「${deedLabel}」全被手机拍下来了！`,
          rumorDelay:4.5,
          mediaDelay:10.0,
          where:'海湾新城',
          topic:'chaos',
          headline:`市中心惊现「${deedLabel}」，潮湾保险坚称与鼠无关`,
          detail:`发言人称系${DEED_META[deedKey].excuse}，暂不予理赔`
        });
      }
    }

    // 4. 镜湖学术大反转：
    //    因果分流：只有【潮湾保险真的请了专家（facts.expertsHired）】才触发“保险花钱请的专家反水”；
    //    否则只是独立学术奇闻，绝不无中生有说“保险请的专家反水”！
    if(['dinoFossil','modernArt','mirrorChaos'].includes(deedKey)&&!s.pending.some(j=>j.dedupeKey==='ch5_academic')){
      const isFossil=deedKey==='dinoFossil';
      const hired=!!s.facts.expertsHired;
      enqueueEvent({
        dedupeKey:'ch5_academic',
        chapter:hired?5:s.chapter,
        witness:w.npc,
        immediateBubble:isFossil
          ?(hired?'天呐！！白垩纪灭绝巨鼠活化石！！保险公司你们骗我！！':'天呐！！博物馆展台上趴着一只白垩纪活化石！！')
          :'这叛逆的构图！三百万起拍，谁也别拦我！！',
        rumorDelay:4.5,
        mediaDelay:10.5,
        where:'镜湖',
        topic:isFossil?'dinoFossil':'modernArt',
        headline:hired
          ?(isFossil?'镜湖鉴定会大翻车！保险请的专家现场反水封其为活化石':'镜湖艺术圈沸腾！保险请的专家当众反水盛赞创作者')
          :(isFossil?'镜湖奇闻！自然博物馆惊现活体白垩纪巨鼠，教授连夜写论文':'镜湖雕塑台惊现神秘先锋作品，艺术圈估价三百万'),
        detail:hired
          ?'潮湾保险气急败坏，紧急联合物业封锁海湾新城地面路口'
          :'围观市民纷纷掏出手机连拍，消息迅速传遍主城',
        onCommit:stObj=>{if(hired)stObj.facts.groundLockdown=1;}
      });
    }

    // 5. 地铁跨站：
    //    因果分流：只有【真处于第 5 章地面封锁（groundLockdown）】才推进第 5 章“封锁破产”；
    //    平时坐一趟地铁（即使带追击）绝不跳章！
    if(deedKey==='metroEscape'){
      const ch5Lockdown=!!s.facts.groundLockdown&&s.chapter>=4;
      if(ch5Lockdown){
        enqueueEvent({
          dedupeKey:'metro_cctv',
          chapter:Math.max(s.chapter,5),
          witness:w.npc,
          rumorDelay:4.0,
          mediaDelay:9.5,
          where:'轨道交通',
          topic:'rail',
          headline:s.ch5MetroCat
            ?'地铁监控流出：嫌犯熟练换乘甩脱追猫，专家估其智商 180'
            :'地铁监控惊现不明乘客自主换乘，地面封锁宣告破产',
          detail:'全城退保潮持续发酵，舆论逼问潮湾保险为何始终不敢露面回应'
        });
      }else{
        enqueueEvent({
          dedupeKey:'metro_casual',
          chapter:s.chapter,
          witness:w.npc,
          rumorDelay:4.5,
          mediaDelay:9.5,
          where:'轨道交通',
          topic:'rail',
          headline:'地铁站奇闻：一只老鼠淡定排队乘车跨站下车',
          detail:'站务员称其未逃票也未插队，暂不好界定是否违规'
        });
      }
    }

    // 6. 严格判定是否达到「逼潮湾保险开澄清发布会」的真实条件！
    checkPressConferenceEligibility(w);

    // 7. 南港 / 东埠鱼市 / 鹭湾渔村：
    //    因果分流：只有【已公开亮相（revealed）或保险股价已崩（stockCrashed）且定损≥¥10万】才触发“财经做空潮湾港股”；
    //    前期闲逛去鱼市只触发接地气的港口奇闻，绝不胡说做空金融市场！
    if(['portChaos','fishMarket','villageChaos'].includes(deedKey)){
      const deedLabel=DEED_META[deedKey].short;
      if((s.revealed||s.facts.stockCrashed)&&loss>=100000){
        const who=s.revealed?'SHITTY MOUSE':'神秘嫌犯';
        enqueueEvent({
          dedupeKey:'ch8_port_short',
          chapter:s.revealed?Math.max(s.chapter,8):Math.max(s.chapter,7),
          witness:w.npc,
          immediateBubble:`「${deedLabel}」全崩了！！财经台说 ${who} 正在做空潮湾港股！！`,
          rumorDelay:4.5,
          mediaDelay:10.5,
          where:'南港 · 东埠',
          topic:deedKey==='fishMarket'?'fishTankBreak':'cryoFreeze',
          headline:`财经惊魂！${who} 引发「${deedLabel}」，疑似做空潮湾港股`,
          detail:'潮湾保险股价跌穿发行价，五级西装理赔员全城倾巢出动',
          onCommit:stObj=>{stObj.facts.shortSellPanic=1;}
        });
      }else{
        enqueueEvent({
          dedupeKey:'port_local_'+deedKey,
          chapter:s.chapter,
          witness:w.npc,
          immediateBubble:`不好了！「${deedLabel}」全乱套了！！`,
          rumorDelay:4.5,
          mediaDelay:10.0,
          where:'南港 · 东埠',
          topic:deedKey==='fishMarket'?'fishTankBreak':'cryoFreeze',
          headline:`港口突发「${deedLabel}」，现场商户紧急清点损失`,
          detail:`潮湾保险查勘员称系${DEED_META[deedKey].excuse}，暂不受理`
        });
      }
    }

    // 8. 清岬湿地一级保护水鼠大反转（严格只在玩家真去了清岬湿地触发！且根据是否亮相/脏老宅精确匹配台词）
    if(deedKey==='wetlandProtected'&&!s.protectedActive){
      const who=s.revealed?'会开发布会的 ':'野生';
      const landlordLine=s.facts.homeMess
        ?'老宅房东连线崩溃：国宝拉在我家地毯上，你们到底谁赔那五十块？！'
        :'追兵听闻广播立正敬礼，生态局与潮湾保险在电视上分屏对骂';
      enqueueEvent({
        dedupeKey:'ch9_protected',
        chapter:Math.max(s.chapter,s.revealed?8:4),
        witness:w.npc,
        immediateBubble:`快通知生态局！是全球仅存一只${who}国家一级保护水鼠！！`,
        rumorDelay:3.8,
        mediaDelay:9.0,
        where:'清岬岛 · 芦湾湿地',
        topic:'protectedRat',
        headline:s.revealed
          ?'神反转！生态局封 SHITTY MOUSE 为一级保护水鼠，罚潮湾保险两千万'
          :'生态奇闻！清岬湿地发现国家一级保护水鼠，广播严禁惊扰',
        detail:landlordLine,
        onCommit:stObj=>{stObj.protectedActive=true;}
      });
    }

    // 9. 外岛挑衅 / 重装升级 → 保险总裁雇坦克上街：
    //    严格前提：必须已有重大金融/舆论危机（已亮相 OR 港股做空恐慌 OR 定损 ≥ ¥250,000）才可能气到雇坦克！
    const islandSpark=['lighthouseSOS','artSwap','weatherBalloon'].includes(deedKey);
    const desperate=(s.revealed||s.facts.shortSellPanic||loss>=250000);
    if((islandSpark&&desperate)||(desperate&&level>=5)){
      const deedLabel=DEED_META[deedKey]?.short||'全城失控';
      enqueueEvent({
        dedupeKey:'ch10_tanks',
        chapter:Math.max(s.chapter,10),
        witness:w.npc,
        immediateBubble:`「${deedLabel}」彻底引爆高层！保险总裁掏空小金库雇坦克上街了！！`,
        rumorDelay:4.5,
        mediaDelay:10.5,
        where:'清岬岛 · 白帆岛',
        topic:deedKey==='lighthouseSOS'?'morseSOS':'tankDeploy',
        headline:`事态失控！「${deedLabel}」后保险总裁自费雇佣装甲坦克上街`,
        detail:'法务部声明：坦克误伤市民住宅属不可抗力，依旧零赔付',
        onCommit:stObj=>{stObj.martialActive=true;}
      });
    }else if(islandSpark){
      // 危机还不够大时逛到灯塔/美术馆：只播接地气的海岛奇闻，绝不凭空把坦克拉出来！
      const deedLabel=DEED_META[deedKey].short;
      enqueueEvent({
        dedupeKey:'island_local_'+deedKey,
        chapter:s.chapter,
        witness:w.npc,
        immediateBubble:`离谱！「${deedLabel}」刚在外岛发生，快拍下来！`,
        rumorDelay:4.5,
        mediaDelay:10.0,
        where:'清岬岛 · 白帆岛',
        topic:deedKey==='lighthouseSOS'?'morseSOS':'chaos',
        headline:`海岛奇闻！「${deedLabel}」震惊游客与值班人员`,
        detail:`潮湾保险回应称系${DEED_META[deedKey].excuse}，不在承保范围`
      });
    }

    // 10. 拆塌大楼 / 戏耍 5 级理赔员或坦克 / 定损破 50 万 → 全城最高戒严恐慌暴露三大禁地！
    //     严格前提：必须已处于重装危机或高追击/高定损（martialActive OR level >= 5 OR loss >= 400000）
    const heavyEscalation=deedKey==='buildingCollapse'||kind==='agentSlip'||kind==='tankSlip'||loss>=500000;
    if(heavyEscalation&&(s.martialActive||level>=5||loss>=400000)){
      enqueueEvent({
        dedupeKey:'ch11_panic',
        chapter:11,
        witness:w.npc,
        immediateBubble:'完了！专家说它要去帆影码头、白帆机场或白帆岛东北角核电站！！',
        rumorDelay:3.5,
        mediaDelay:7.5,
        where:'潮湾市',
        topic:'tankDeploy',
        headline:'最高级别戒严！专家研判主谋瞄准码头客轮、机场与核电站',
        detail:'全城市民惊慌奔逃，潮湾保险大楼在自家炮火中摇摇欲坠'
      });
    }
  }

  // 主事件入口：所有玩法事件上报于此，严格校验目击与事实账本
  return {evaluateCausalBeats};
}
