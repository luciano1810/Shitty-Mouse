'use strict';
function storyJournalView({chapters,StoryRoutes,sync,recentDeedText,style,inOldHouse,dirPhrase,TideBoard}){
  const {trips}=StoryRoutes;
  const {CHAPTERS}=StoryScript;
  const T=TILE;
  // 极克制的地图小报实况：同样严格只描述本局真实发生过的局面！
  function mapNote(){
    const s=sync();
    if(s.interrupted)return {chapter:s.interrupted.chapter,total:CHAPTERS.length,title:'本局主线中断',
      area:'自由探索',note:s.interrupted.reason+'。下局可重新挑战。',style:style(),revealed:s.revealed,pressOpen:false,spot:null};
    const ch=CHAPTERS[Math.max(0,Math.min(CHAPTERS.length-1,s.chapter-1))];
    let note='老城一片平静，电视正播报潮湾保险连续七年零鼠患。';
    const routes=[];
    let spot=null;
    if(s.pressOpen&&!s.revealed){
      note=`全城直播：潮湾保险因「${recentDeedText(2)||'近期丑闻'}」在海湾中央站北侧大屏下召开澄清发布会。${trips.press.explain(routes)}。`;
      {
        const p=chapters.PressConference.site();
        if(p)spot=[+p.x.toFixed(1),+p.z.toFixed(1),'澄清发布会'];
      }
    }else if(s.chapter>=11){
      note='最终总攻，任选一处！'+StoryRoutes.finaleHint();
      spot=chapters.Chapter910SailFinale.currentSpot();
    }else if(chapters.Chapter910SailFinale.activeStage===1){
      spot=chapters.Chapter910SailFinale.currentSpot();
      note=`白帆岛戒严！${trips.sail.explain(routes)}。${spot?.[2]||'直奔白帆之门董事会'}`;
    }else if(chapters.Chapter78PortCape.activeStage===2){
      spot=chapters.Chapter78PortCape.currentSpot();
      note=s.protectedActive?'国宝反转！'+(spot?.[2]||'前往灯塔酒店 F2 掀翻直播对质火锅宴！'):
        `清岬湿地普查：${trips.cape.explain(routes)}，前往清岬湿地公园观鸟镜头前认证国家一级保护水鼠！`;
    }else if(chapters.Chapter78PortCape.activeStage===1){
      note=`全城皆知 SHITTY MOUSE！${trips.docks.explain(routes)}，大闹东埠港任意两处现场！`;
      spot=chapters.Chapter78PortCape.currentSpot();
    }else if(chapters.Chapter45MirrorMetro.stage>=1&&chapters.Chapter45MirrorMetro.stage<=4){
      note=chapters.Chapter45MirrorMetro.stage===1
        ?`专家鉴定会：${trips.mirror.explain(routes)}，大闹镜湖文化区任意两处现场！`
        :chapters.Chapter45MirrorMetro.groundRoute()?chapters.Chapter45MirrorMetro.groundHint:trips.press.explain(routes)+'，杀进 12 米大屏下方最终澄清发布会！';
      spot=chapters.Chapter45MirrorMetro.currentSpot();
    }else if(s.protectedActive){
      note='生态反转：清岬湿地已将主角封为国家一级保护水鼠，保险公司与生态局正电视对骂';
    }else if(s.revealed){
      note=`全城皆知 SHITTY MOUSE！此前「${recentDeedText(2)||'发布会亮相'}」令保险股价暴跌。${trips.docks.explain(routes)}。`;
    }else if(s.chapter>=4){
      note=`舆论失控：「${recentDeedText(2)||'市中心丑闻'}」刷屏热搜，${trips.mirror.explain(routes)}迎战国际专家团。`;
    }else if(s.chapter===3){
      note=`公关洗地：潮湾保险砸八十万包下海湾中央站 12 米大屏。${trips.central.explain(routes)}。`;
      if(chapters.Chapter3CBD.currentSpot&&chapters.Chapter3CBD.currentSpot()){
        spot=chapters.Chapter3CBD.currentSpot();
      }else {
        const b=TideBoard.site();
        if(b)spot=[+b.x.toFixed(1),+b.z.toFixed(1),'12米大屏'];
      }
    }else if(s.chapter<=1&&(chapters.OpeningScene.fleeActive||chapters.OpeningScene.plazaBuilt)&&!chapters.OpeningScene.plazaKnocked){
      note='老城小报：老街「零鼠患」地推员仓皇向东逃往老城东广场查勘点求援';
      spot=[chapters.OpeningScene.EAST_PLAZA.x,chapters.OpeningScene.EAST_PLAZA.z,'老城东广场 · 查勘点'];
    }else if(s.chapter<=2&&chapters.Chapter2Arcade.currentSpot&&chapters.Chapter2Arcade.currentSpot()){
      note=`老城小报：「${recentDeedText(1)||'老城查勘站失守'}」传遍街坊，保险查勘员与外派公关正往东边骑楼撤退`;
      spot=chapters.Chapter2Arcade.currentSpot();
    }else if(s.chapter===2){
      note=`老城小报：「${recentDeedText(1)||'老城异动'}」引发街坊热议，保险公司派公关进骑楼紧急辟谣`;
    }
    return {chapter:s.chapter,total:CHAPTERS.length,title:ch.title,area:ch.area,
      note,style:style(),revealed:s.revealed,pressOpen:s.pressOpen,spot,routes};
  }
  // 供任务本「主线任务」Tab 使用的【仅当前阶段 + 沉浸故事卷宗】快照
  // 严格只返回玩家当前正在经历的章节故事与当前 1~3 个活跃目标，绝不剧透后续章节，也绝不把未做过的事标成已完成！
  function storyJournal(){
    const s=sync();
    if(s.interrupted)return {chapter:s.interrupted.chapter,title:'第 '+s.interrupted.chapter+' 章 · 本局主线中断',
      story:s.interrupted.reason+'，本局无法继续主线。你可以自由探索，完成其他任务，下局重新挑战。',
      recap:'',quests:[],pinned:''};
    const os=chapters.OpeningScene;
    const c2=chapters.Chapter2Arcade;
    const c3=chapters.Chapter3CBD;
    const c45=chapters.Chapter45MirrorMetro;
    const c78=chapters.Chapter78PortCape;
    const c910=chapters.Chapter910SailFinale;

    const quests=[];
    const add=(id,title,desc,x,z,y,label,destroy=false)=>{
      let fullDesc=desc;
      if(Number.isFinite(x+z)&&!inOldHouse(rat.x,rat.y,G.floor||0)){
        const dm=Math.max(1,Math.round(Math.hypot(x-rat.x/T,z-rat.y/T)));
        if(dm>=8)fullDesc=`【${dirPhrase(x,z)} ${dm}m】${desc}`;
      }
      quests.push({
        id,title,desc:fullDesc,
        x:+Number(x).toFixed(1),z:+Number(z).toFixed(1),y:y||2.6,label:label||title,
        destroy:!!destroy,
        done:false,active:true,pinned:s.pinnedQuestId===id
      });
    };
    function addVenue(id,title,desc,site,y,label,destroy){
      add(id,title,desc,site.entrance.x,site.entrance.y,y,label,destroy);
    }

    let ch=1,arcTitle='七年零鼠患',story='',recap='';
    const recent=recentDeedText(1);
    if(recent)recap='前情回顾：「'+recent+'」已传开。';

    // 严格按真实章节模块当前活跃状态 + 本局真实已发生事件生成故事文案（绝不描述任何还没发生过的事！）
    const inHouseNow=inOldHouse(rat.x,rat.y,G.floor||0);
    if(os&&!os.plazaKnocked&&!(c2&&c2.stage>=1)&&s.chapter<=1){
      ch=1;
      const home=os.home;
      if(inHouseNow&&!os.knocked&&!os.fleeActive){
        arcTitle='第 1 章 · 七年零鼠患';
        if(!home.poop){
          story='客厅电视正循环播报潮湾保险的专题广告：「连续七年零鼠患，市民放心敞开放果盘」。你正蹲在客厅地毯上盯着电视屏幕，肚子里的料已经攒满了。';
          add('ch1_home_poop','在客厅地毯上留下第一坨','按左键拉屎（长按蓄力可以拉出大坨）',HX(19.5),HY(11.6),0.8,'客厅地毯');
        }else if(!home.ownerStormed&&!home.ownerInRoom){
          story='客厅地毯上已经留下了一坨醒目的「纪念品」，电视里却仍在吹嘘「连续七年零鼠患」。旁边茶几果盘上摆着水果，扫地机器人也在客厅里晃悠。';
          const tray=fixtureCenter(HOUSE_COFFEE);
          add('ch1_home_eat','偷吃茶几果盘补料（或逗扫地机）','靠近茶几果盘按 E 补料，把客厅动静再闹大一点',tray.x,tray.z,0.9,'茶几果盘');
        }else if(!home.ownerInRoom){
          story='客厅里的气味和动静已经飘进了里屋，老宅房东正皱着眉头朝客厅走来查看！趁他还没堵住客厅，先往南门溜出去。';
          add('ch1_home_exit','趁房东走来前溜出南门','朝客厅南侧房门方向移动，先离开屋子',HX(19),HY(15.5),1.2,'老宅南门');
        }else{
          story='老宅房东走进客厅看到了地毯上的杰作，气得抄起扫把朝你冲了过来！按 Shift 冲刺、空格跳跃，赶紧冲出南门！';
          add('ch1_home_exit','冲出老宅南门甩开房东','Shift 冲刺 · 空格跳跃，冲出南门逃到街上',HX(19),HY(15.5),1.2,'老宅南门');
        }
      }else if(!os.knocked&&!os.fleeActive){
        arcTitle='第 1 章 · 街对面的「零鼠患」摊';
        story=home.ownerInRoom
          ?'你刚甩开抄着扫把的老宅房东冲出南门，抬头就看见街对面摆着潮湾保险的「连续七年零鼠患」地推摊，推销员正拿喇叭向街坊兜售防鼠险。'
          :home.poop
            ?'你在老宅客厅地毯留下一坨后溜出了南门，街对面正好摆着潮湾保险的「连续七年零鼠患」地推摊，推销员还在跟街坊吹牛。'
            :'你溜出老宅南门来到老街上，街对面正摆着潮湾保险的「连续七年零鼠患」地推摊，推销员拿着喇叭向街坊兜售防鼠险。';
        add('ch1_booth','扑翻老街「零鼠患」地推摊','靠近街对面地推摊按 E 扑翻，或空格+左键空中空投砸翻立牌',os.BOOTH.x,os.BOOTH.z,2.0,'零鼠患地推摊');
      }else{
        arcTitle='第 1 章 · 追击保险推销员';
        const fleeing=os.fleeActive&&!os.fleeArrived&&os.promoter&&!os.promoter.dead;
        story=fleeing
          ?'「零鼠患」地推摊被你当街掀翻！推销员吓得丢下传单一路向东狂奔，嘴里喊着要去东边找查勘组长救命。'
          :'逃跑的推销员已经钻进老城东广场，正拉着老城查勘组长死守查勘箱和一摞拒赔单。';
        add('ch1_plaza',
          fleeing?'追上逃跑的保险推销员':'踢翻老城东广场查勘箱',
          fleeing?'顺着白色传单往东追至老城东广场（顺脚可在车道拉屎看车打滑）':'老城东广场查勘点 · 按 E 踢翻查勘箱，闹翻老城',
          fleeing?os.promoter.x/T:os.EAST_PLAZA.x,fleeing?os.promoter.y/T:os.EAST_PLAZA.z,2.8,
          fleeing?'逃跑推销员':'东广场查勘箱');
      }
    }else if(c2&&c2.stage>=1&&c2.stage<5&&!c2.cinDone){
      ch=2;
      if(c2.stage===1){
        arcTitle='第 2 章 · 追击查勘组长';
        const chasing=c2.runner&&!c2.runner.dead;
        story='老城东广场的查勘箱被你当众踢翻！老城查勘组长抱头鼠窜，一边掉着红纸片一边朝东边骑楼方向逃去，嘴里喊着要找外派公关压热搜。';
        add('ch2_tea','顺着红纸片追击查勘组长','紧跟逃跑查勘组长前往东边骑楼山海茶铺南侧广场',
          chasing?c2.runner.x/T:c2.TEA.x,chasing?c2.runner.y/T:c2.TEA.z,3.4,
          chasing?'逃跑查勘组长':'山海茶铺南侧广场');
      }else if(c2.stage===2){
        arcTitle='第 2 章 · 骑楼辟谣直播间';
        story='你追到了山海茶铺南侧广场，潮湾保险的外派公关正对着补光灯紧急开直播辟谣，一口咬定刚才老城闹鼠纯属 AI 换脸。';
        add('ch2_tea','炸掉广场「紧急辟谣」直播间','偷吃广场免费榴莲/香蕉/汽水拉特效屎放倒 ≥3 人（或空投砸主播）',
          c2.TEA.x,c2.TEA.z,3.4,'广场辟谣直播间');
      }else{
        const screen=StoryRoutes.cinema();
        arcTitle=c2.cinemaHeard?'第 2 章 · '+screen.name+'免费首映':'第 2 章 · 街头洗地宣传车';
        story=c2.cinemaHeard
          ?(c2.vanDone?'广场辟谣直播和游街宣传车接连翻车！':'潮湾保险宣传车正用大喇叭循环广播，')+
            screen.venue+'正在免费放映《零鼠患公益大片》。'
          :'广场辟谣直播刚被你掀翻，西侧马路拐角忽然传来刺耳的大喇叭声——一辆潮湾保险宣传车正沿马路朝这边开过来！';
        if(c2.stage===3&&c2.van&&!c2.vanDone){
          add('ch2_van','搞翻游街「零鼠患」宣传车','沿真实马路一路开往星光影城，超前车道拉屎或贴车按 E 搞翻它',
            c2.van.x/T,c2.van.y/T,3.6,'洗地宣传车');
        }
        if(screen&&(c2.cinemaHeard||c2.stage===4)){
          if(screen!==c2.CINEMA)story='星光影城已无法放映，去'+screen.venue+'也能完成首映。';
          add('ch2_cinema','闯入'+screen.name+' · 投出十米巨鼠',
            screen.outdoor?'接近露天银幕，钻进放映光束':'前往'+screen.venue+'，钻进放映光束',
            screen.x,screen.z,2.8,screen.name+'（免费电影）');
        }
      }
    }else if(c3&&c3.stage>=1&&c3.stage<4){
      ch=3;
      const ch3Cause=s.facts.shadowCinema?'星光影城的十米巨鼠剪影刷爆了全城热搜':'近期街头接连爆发的怪事刷爆了热搜';
      if(c3.stage===1){
        arcTitle='第 3 章 · 八十万大屏洗地';
        story=`${ch3Cause}！潮湾保险急忙砸下八十万包下海湾中央站北侧 12 米巨幕强行洗地，正在大屏下举办剪彩仪式。${trips.central.text}。`;
        add('ch3_ribbon','破坏：12 米大屏八十万剪彩台','海湾中央站北侧大屏广场 → 按 E 冲断红绸或空中空投砸翻剪彩台',
          c3.PLAZA.x,c3.PLAZA.z,3.6,'破坏：12米大屏剪彩台',true);
      }else if(c3.stage===2&&!c3.directTower()){
        const rem=Math.max(1,2-c3.indoorCount);
        arcTitle='第 3 章 · 闹翻海湾新城 CBD';
        story=`12 米大屏剪彩台被你当众冲垮！副总裁仍在周边写字楼办着路演、黄金防鼠展与庆功婚宴——再破坏任意 ${rem} 处（当前 ${c3.indoorCount}/2）即可解锁东边中央电视塔总攻！点击下方任务可锁定 3D 方向标记。`;
        if(!c3.financeDone&&StoryRoutes.canVisit(c3.SITES.finance))addVenue('ch3_finance','铁港大厦 F2 · '+c3.financeTargets(),'铁港大厦北门进大堂 → 上二楼 → '+c3.financeTargets(),c3.SITES.finance,2.8,'铁港大厦北门 · '+c3.financeTargets(),true);
        if(!c3.mallDone&&StoryRoutes.canVisit(c3.SITES.mall))addVenue('ch3_mall','都会广场 F2 · 破坏黄金防鼠盲盒展','都会广场西门进大堂 → 上二楼 → 按 E 或拉屎掀翻 ¥9,999 黄金防鼠盒展台',c3.SITES.mall,2.8,'都会广场西门 · 破坏黄金防鼠展',true);
        if(!c3.hotelDone&&StoryRoutes.canVisit(c3.SITES.hotel))addVenue('ch3_hotel','南湾酒店 F2 · 破坏高管庆功婚宴','南湾酒店东门进大堂 → 上二楼 → 按 E 或拉屎扑倒三层婚礼蛋糕香槟塔',c3.SITES.hotel,2.8,'南湾酒店东门 · 破坏婚宴蛋糕塔',true);
      }else{
        arcTitle='第 3 章 · 劫持 12 米全城大屏';
        story=c3.directTower()?'已有多处会场被毁，仍可直接前往中央电视塔导播室。':'海湾新城接连出丑，潮湾保险却仍霸着 12 米大屏滚动播放「绝对零鼠患」。控制直播信号的导播室就在中央电视塔二楼。';
        addVenue('ch3_tower','中央电视塔 F2 · 劫持 12 米大屏','从东门进大堂，上二楼，沿西侧走廊进导播室。靠近总控台红键按 E 切播。'+(!c3.towerCopyDone&&StoryRoutes.copyReady(c3.SITES.tower)?'也可以先踩复印机糊晕保安。':''),
          c3.SITES.tower,2.9,'中央电视塔东门 · 劫持 12 米大屏',true);
      }
    }else if(c45&&c45.stage>=1&&c45.stage<4&&!s.revealed){
      if(c45.stage===1){
        ch=4;
        arcTitle='第 4 章 · 国际鼠害专家团反水';
        story=`八十万 12 米大屏已当众翻车，潮湾保险股价腰斩，首席拒赔官连夜高薪请来「国际专家团」赴镜湖文化区辟谣。${trips.mirror.text}（已完成 ${c45.ch4Count}/2 处）。`;
        if(!c45.museumDone&&StoryRoutes.canVisit(c45.SITES.museum))addVenue('ch4_museum','潮湾自然博物馆 F2 · 搅乱鉴定会','从两侧楼梯或西侧客梯上二楼。在恐龙骨架前找到讲台，按 E 踩下红钮，或在台旁拉屎，让专家当众改口。',c45.SITES.museum,2.8,'潮湾自然博物馆 F2');
        if(!c45.archiveDone&&StoryRoutes.canVisit(c45.SITES.archive))addVenue('ch4_archive','市政档案馆 F2 · 曝光七年拒赔底档','市政档案馆二楼业务运营部，滑倒保安炸开绝密假档案柜',c45.SITES.archive,2.8,'市政档案馆 F2');
        if(!c45.concertDone&&StoryRoutes.canVisit(c45.SITES.concert))addVenue('ch4_concert','城市音乐厅 F2 · 塞爆交响乐低音大号',
          (trips.mirror.usable?'从镜湖站音乐厅口出站，穿过西门上二楼，':'到北岸城市音乐厅二楼，')+'往巨型低音大号里塞屎搅翻定心音乐会',c45.SITES.concert,2.8,'城市音乐厅 F2');
      }else{
        ch=5;
        if(c45.groundRoute()){
          arcTitle='第 5 章 · 地面突围';
          story=c45.groundHint;
          add('ch5_metro','沿地面前往海湾中央站','从地面接近海湾中央站，前往北侧大屏',
            c45.CENTRAL_ST.x,c45.CENTRAL_ST.z,2.9,'海湾中央站 · 地面路线');
        }else{
          arcTitle='第 5 章 · 地铁甩猫突围';
          const toCentral=c45.stage>=3;
          const goal=toCentral?c45.CENTRAL_ST:c45.MIRROR_ST;
          story='镜湖文化区的专家全线反水，潮湾保险联合物业封锁了地面路口！'+trips.press.text+'，冲出闸机重返地面。';
          add('ch5_metro',
            toCentral?'前往海湾中央站冲出地面':'钻进镜湖站乘地铁突围',
            trips.press.text+'，冲出闸机重返地面',
            goal.x,goal.z,2.9,toCentral?'海湾中央站':goal.name);
        }
      }
    }else if(s.pressOpen&&!s.revealed){
      ch=6;
      arcTitle='第 6 章 · 最终澄清发布会';
      const whoWait=s.facts.homeMess?'老宅房东也举着发霉地毯在台下讨要五十块清洗费':'台下苦主和记者正举着长枪短炮逼问赔偿';
      story=`全城退保潮彻底失控，潮湾保险被迫在海湾中央站北侧 12 米大屏下搭台召开最终澄清发布会，${whoWait}，首席拒赔官仍在台上咬死「绝无此鼠、坚持零赔付」。`;
      const p=chapters.PressConference.site();
      if(p)add('ch6_press','冲上澄清发布会演讲台抢话筒','海湾中央站北侧 12 米大屏正下方舞台，突破红毯保镖按 E 正式亮相！',p.podiumX,p.podiumZ,2.6,'澄清发布会话筒');
    }else if(c78&&c78.activeStage===1){
      ch=7;
      arcTitle='第 7 章 · 东埠港冷链与海鲜霸权';
      const cnt=(c78.crabDone?1:0)+(c78.cryoDone?1:0)+(c78.hotelDone?1:0);
      story=`你在澄清发布会上那句「I AM SHITTY MOUSE.」已传遍全城！潮湾保险急忙把重心转往东埠港靠海鲜与冷链保单回血。${trips.docks.text}（已完成 ${cnt}/2 处）。`;
      if(!c78.crabDone&&StoryRoutes.canVisit(c78.port.crab))addVenue('ch7_crab','水产品冷库 F1 · 爆缸放生帝王蟹',trips.docks.text+'，进水产品冷库一楼踹爆帝王蟹霸权水箱',c78.port.crab,2.4,'水产品冷库 F1');
      if(!c78.cryoDone&&StoryRoutes.canVisit(c78.port.cryo))addVenue('ch7_cryo','冷链物流仓 F1 · 冰封全仓大漂移','东埠港冷链物流仓一楼，扳开零下 30℃ 主阀让保镖全员冰面漂移',c78.port.cryo,2.4,'冷链物流仓 F1');
      if(!c78.hotelDone&&StoryRoutes.canVisit(c78.port.hotel))addVenue('ch7_hotel','东港大酒店 F2 · 万亿港务签约宴','进东港大酒店上二楼，在万亿零鼠患合同上盖下鼠王大印',c78.port.hotel,2.4,'东港大酒店 F2');
    }else if(c78&&c78.activeStage===2){
      ch=8;
      if(!c78.wetlandDone){
        arcTitle='第 8 章 · 清岬湿地生态普查';
        story='东埠港接连失守，西装理赔员正满城追捕 SHITTY MOUSE。清岬湿地公园的科考队正在寻访绝迹的「黄金水鼠」。'+trips.cape.text+'。';
        add('ch8_wetland','前往清岬湿地观测点认证国宝',trips.cape.text+'，在观鸟长焦镜头前按 E 或拉屎获封国家一级保护水鼠',c78.wetlandSite.x,c78.wetlandSite.z,2.3,'清岬湿地观测点');
      }else if(!c78.theatreDone&&StoryRoutes.canVisit(c78.cape.theatre)){
        arcTitle='第 8 章 · 国家一级保护水鼠授勋';
        story='神反转！生态局已正式盖章你是全球仅存一只国家一级保护「黄金水鼠」，还反手罚了潮湾保险两千万！望潮剧院二楼正举办荣誉市民授勋大会，保安也已改为仪仗护卫。';
        addVenue('ch8_theatre','望潮剧院 F2 · 登台领取荣誉金牌','望潮剧院二楼放映厅，仪仗护卫列队敬礼，按 E 或拉屎上台受勋',c78.cape.theatre,2.4,'望潮剧院 F2');
      }else{
        arcTitle='第 8 章 · 生态局 VS 潮湾保险直播对质';
        story='望潮剧院授勋礼刚刚落幕，气急败坏的潮湾保险副总正和生态局局长在隔壁灯塔酒店二楼港湾火锅开直播对质，两方已经快吵翻天了。';
        if(!c78.theatreDone)story='望潮剧院已毁。生态局与潮湾保险的对质宴仍在灯塔酒店二楼进行。';
        addVenue('ch8_hotpot','灯塔酒店 F2 · 掀翻直播对质火锅宴','灯塔酒店二楼港湾火锅，按 E 或拉屎引爆生态局与保险副总直播互殴',c78.cape.hotpot,2.4,'灯塔酒店 F2');
      }
    }else if(c910.activeStage===1&&s.chapter<11){
      ch=s.chapter===10?10:9;
      if(!c910.artDone&&StoryRoutes.canVisit(c910.sites.art)){
        arcTitle=`第 ${ch} 章 · 白帆岛戒严与艺术馆`;
        story='火锅宴直播互殴后，失控的潮湾保险副总自费雇来退役防暴坦克封锁白帆岛！'+trips.sail.text+'，海风美术馆二楼正拍卖一幅 ¥500 万的纯白画布。';
        addVenue('ch9_art','海风美术馆 F2 · 空白画布拍卖会',trips.sail.text+'，在海风美术馆二楼空白画布按 E 或拉屎留作',c910.sites.art,2.6,'海风美术馆 F2');
      }else if(!c910.tankDone&&c910.tankReachable()){
        arcTitle=`第 ${ch} 章 · 星岸中心防暴坦克`;
        story='你在海风美术馆留下的《零赔付的凝视》已当场拍出八百万天价！潮湾保险雇来的 40 吨退役防暴坦克正停在星岸中心门前耀武扬威。';
        if(!c910.artDone){
          story='海风美术馆已毁，星岸中心二楼的导播室仍可切断直播。';
          const booth=c910.sites.starbank;
          addVenue('ch9_tank','星岸中心 · 锁死直播','进入二楼导播室锁死直播',booth,2.8,'星岸中心导播室');
        }else{
          const choice=StoryRoutes.canVisit(c910.sites.starbank)?'（也可进 F2 导播室锁死直播）':'';
          if(c910.tankWrecked){
            story='星岸中心门前的退役防暴坦克已被炸毁，现场画面尚未公开。';
            add('ch9_tank','星岸中心 · 直播坦克残骸','在星岸中心门前的残骸旁按 E'+choice,c910.TANK_SPOT.x,c910.TANK_SPOT.z,2.8,'星岸中心坦克');
          }else add('ch9_tank','星岸中心 · 让防暴坦克原地漂移','在星岸中心门前坦克履带前拉屎或按 E'+choice,c910.TANK_SPOT.x,c910.TANK_SPOT.z,2.8,'星岸中心坦克');
        }
      }else{
        arcTitle=`第 ${ch} 章 · 终极董事会清算`;
        story=(c910.tankWrecked?'防暴坦克爆炸现场登上全球热搜！':'防暴坦克踩屎大漂移已登上全球热搜第一！')+'潮湾保险董事长与法务总监正躲在白帆之门二楼召开最后保命董事会，仍死守着「纯金零赔付巨印」。';
        if(!c910.tankDone)story='美术馆与导播室已毁，仍可直接进入白帆之门的董事会。';
        addVenue('ch9_gate','白帆之门 F2 · 砸碎纯金零赔付巨印','进白帆之门上二楼最终董事会，按 E 或拉屎砸碎巨印',c910.sites.gate,2.6,'白帆之门 F2');
      }
    }else if(c910.activeStage>=2||s.chapter>=11){
      ch=11;
      arcTitle='第 11 章 · 三大终极禁地总攻';
      story=c910.boardDone
        ?'白帆之门董事会崩盘，纯金零赔付巨印已被砸碎！法务总监慌乱中喊漏了嘴：全城只剩帆影码头潮声号、白帆机场 T1 与东北角核电站三处终极禁地还在死守。'
        :'全城已拉响最高级别戒严，市民纷纷议论帆影码头潮声号、白帆机场 T1 与东北角核电站已全面进入战备状态。';
      // 沿用地图已锁定的任务 ID，章节标题以本局的实际进度为准。
      add('ch10_marina','禁地 A · 帆影码头潮声号客轮',trips.marina.text+'，登船撞翻货箱偏转船舵（真结局 A）',c910.FINALES[0].x,c910.FINALES[0].z,3.2,'帆影码头潮声号');
      if(StoryRoutes.flightPossible())add('ch10_airport','禁地 B · 白帆机场 T1 客机',trips.airport.text+'，收齐四张飞行笔记驾机冲天（真结局 B）',c910.FINALES[1].x,c910.FINALES[1].z,3.2,'白帆机场 T1');
      if(!StoryRoutes.flightPossible())story='机场已无法起飞，仍可前往帆影码头或核电站。';
      add('ch10_plant','禁地 C · 东北角核电站红按钮','白帆北岛主路直冲东北角核电站，踩下红色终极按钮（真结局 C）',c910.FINALES[2].x,c910.FINALES[2].z,3.2,'东北角核电站');
    }else{
      ch=s.chapter;
      arcTitle=`第 ${ch} 章 · 潮湾风暴进行中`;
      story='潮湾市的街巷暗流涌动，看看电视新闻或打开大地图追踪最新热点事件！';
    }

    return {chapter:ch,title:arcTitle,story,recap,quests,pinned:s.pinnedQuestId};
  }

  function questList(){
    return storyJournal().quests;
  }
  return {mapNote, storyJournal, questList};
}
