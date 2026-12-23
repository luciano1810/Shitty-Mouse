// 《鼠害理赔案》11 章严格因果主线引擎（100% 事实驱动 · 零上帝视野 · 零幻觉台词 · 零任务清单）
// 铁律：
// 1. 每一条新闻、街坊八卦、发布会狡辩与结局评语，都严格基于玩家本局实际干过的真实破坏账本（facts / highlights），绝不无中生有。
// 2. 没有前置真实破坏与足够舆论压力，绝不会凭空召开澄清发布会、封一级保护水鼠或出动戒严。
// 3. 传播链路：现场目击/暗中潜伏(T+0s) → 远方路人刷手机传话筒失真(T+5~9s) → 电视/12米大屏延迟播报(T+11~16s) → 人物AI与城市演变。
const TideStory=(()=>{
  'use strict';
  const ARCHIVE_KEY='sm3.story.archive.v1';
  const T=TILE;

  // 发布会召开的硬性因果门槛：没有前面真实破坏、定损和至少 2 起不同丑闻，潮湾保险绝不会搭台开发布会！
  const PRESS_MIN_LOSS=60000;
  const PRESS_MIN_SCANDALS=2;

  const CHAPTERS=[
    {id:1, code:'ch1_home',    title:'七年零鼠患',           area:'老城 · 家中'},
    {id:2, code:'ch2_oldtown', title:'街巷糊图初起',         area:'老城区 · 街巷'},
    {id:3, code:'ch3_cbd',     title:'公关广告洗地',         area:'海湾新城 · 12米大屏'},
    {id:4, code:'ch4_mirror',  title:'专家反水风波',         area:'镜湖 · 自然博物馆'},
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
    dinoFossil:      {short:'镜湖博物馆白垩纪化石',excuse:'老教授眼神不好看走眼',       question:'贵司花重金请去的镜湖教授当场反水说发现白垩纪活化石，怎么回应？'},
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

  let runOwner=null;
  let state=null;
  let archive=null;

  function loadArchive(){
    if(archive)return archive;
    let raw=null;
    try{raw=JSON.parse(localStorage.getItem(ARCHIVE_KEY)||'null');}catch(_){}
    const endings=Array.isArray(raw?.endings)?[...new Set(raw.endings.filter(k=>['shipwreck','airCrash','nuclear','speedrun'].includes(k)))]:[];
    archive={endings,pressReveals:Number(raw?.pressReveals)||0,bestChapter:Number(raw?.bestChapter)||1};
    return archive;
  }
  function saveArchive(){
    try{localStorage.setItem(ARCHIVE_KEY,JSON.stringify(loadArchive()));}catch(_){}
  }

  function freshState(){
    return {
      chapter:1,interrupted:null,
      rumorChapter:0,
      mediaChapter:0,
      seenScore:0,
      stealthScore:0,
      revealed:false,           // 是否已完成第 6 章发布会高清亮相
      pressScheduled:false,     // 发布会是否已满足前置破坏并进入筹备/召开状态
      pressOpen:false,          // 发布会舞台是否已正式开放（必须经过延迟通告后才搭台！）
      protectedActive:false,    // 只有真去了清岬湿地触发保护事件才会生效！
      martialActive:false,      // 只有真触发重装/大塌楼/高定损才会生效！
      facts:{},                 // 玩家本局真实干过的破坏事实账本（布尔/次数）
      highlights:[],            // 按时间顺序记录的已曝光重大丑闻 key 列表（绝不含未做过的事！）
      firstClaimDesc:'',        // 玩家第一笔真实被拒/出险事件描述（用于结局精准回收伏笔）
      verifiedCount:0,          // 已真实被活人目击或发现的事件总数
      ch1HomeTouched:false,
      ch1Triggered:false,
      ch3AdFlipped:false,
      ch3BoardSeen:false,
      ch5MetroBoarded:null,
      ch5MetroCat:false,
      pending:[],               // 异步传播队列：{at, kind, chapter, key, onFire}
      unseen:[],                // 无人目击的潜伏现场
      gossipCooldown:0,
      lastChapterAt:0,
      homeCuePlayed:false,      // 老宅门外街道轻度声景牵引
      finaleHints:{},           // 三大终局现场 NPC 自曝 Flag 台词（每处最多 1 次）
      pinnedQuestId:'',         // 玩家在任务本中手动锁定的主线任务 ID（锁定后全城持续显示方向标记）
      cinema:null,
      flashAlpha:0,
      ending:null,
      timeline:[]
    };
  }

  function sync(){
    const owner=G.pursuit;
    if(state && runOwner===owner)return state;
    runOwner=owner;
    state=freshState();
    return state;
  }

  function reset(){
    runOwner=G.pursuit;
    state=freshState();
  }

  function interrupt(chapter,reason){
    const s=sync();
    s.interrupted={chapter,reason};
    s.pending.length=s.unseen.length=0;
    s.pressOpen=s.pressScheduled=false;
    s.cinema=null;s.flashAlpha=0;
    unpin(s);
    const arc=loadArchive();
    if(chapter>arc.bestChapter){arc.bestChapter=chapter;saveArchive();}
    UI3.toast('本局主线中断 · '+reason+'。可继续自由探索，下局重新挑战。','warn',6);
  }

  function style(){
    const s=sync();
    return s.stealthScore>s.seenScore+1?'ghost':'spectacle';
  }

  function inOldHouse(x,y,floor){
    if(typeof HX!=='function'||typeof HY!=='function'||floor>1||G.inBuilding)return false;
    const gx=x/T,gy=y/T;
    return gx>=HX(0)&&gx<=HX(HOUSE.iw)&&gy>=HY(0)&&gy<=HY(HOUSE.ih+1);
  }

  function districtOf(x,y){
    if(typeof CITY3D==='undefined'||!CITY3D.districtAt)return '';
    const d=CITY3D.districtAt(x/T,y/T);
    return d?.id||d?.kind||'';
  }

  // 根据玩家当前位置计算到目标地标的真实中文方位词（零箭头，全靠路人嘴里自然带出方向）
  function dirPhrase(tx,tz){
    if(typeof rat==='undefined'||!Number.isFinite(tx+tz))return '前边';
    const dx=tx-rat.x/T,dz=tz-rat.y/T;
    const dist=Math.hypot(dx,dz);
    if(dist<22)return '就在眼前';
    if(dist<50)return '前面不远';
    // 地图坐标：+X 为东，-X 为西，+Z 为南，-Z 为北
    const ang=Math.atan2(dz,dx);
    const oct=Math.round(ang/(Math.PI/4));
    const names={'0':'东边','1':'东南边','2':'南边','3':'西南边','4':'西边','-4':'西边','-3':'西北边','-2':'北边','-1':'东北边'};
    return names[String(oct)]||'那边';
  }

  function landmarkCoords(key){
    if(typeof CITY3D==='undefined')return null;
    if(key==='press'&&typeof PressConference!=='undefined'&&PressConference.site){
      const p=PressConference.site();
      if(p)return [p.x,p.z];
    }
    if(key==='board'&&typeof TideBoard!=='undefined'&&TideBoard.site){
      const b=TideBoard.site();
      if(b)return [b.watchX,b.watchZ];
    }
    if(key==='marina'&&CITY3D.site?.marina)return [CITY3D.site.marina.axis,CITY3D.site.marina.y0];
    if(key==='airport'&&CITY3D.site?.terminal)return [CITY3D.site.terminal.x0,CITY3D.site.terminal.y0];
    if(key==='plant'&&CITY3D.site?.plant?.gate)return [CITY3D.site.plant.gate[0],CITY3D.site.plant.gate[1]];
    if(key==='metro'&&Array.isArray(CITY3D.stations)&&typeof rat!=='undefined'){
      let best=null,bestD=1e9;
      for(const st of CITY3D.stations){
        if(!st?.entrance)continue;
        const d=Math.hypot(st.entrance.x-rat.x/T,st.entrance.y-rat.y/T);
        if(d<bestD){bestD=d;best=[st.entrance.x,st.entrance.y];}
      }
      return best;
    }
    const dist=CITY3D.districts?.find(d=>(d.id||d.kind)===key);
    if(dist)return [(dist.x0+dist.x1)*0.5,(dist.y0+dist.y1)*0.5];
    return null;
  }

  function dirTo(key,fallback='那边'){
    const pt=landmarkCoords(key);
    return pt?dirPhrase(pt[0],pt[1]):fallback;
  }

  function recordFact(deedKey,isMajor=false){
    const s=sync();
    if(!deedKey||!DEED_META[deedKey])return false;
    const isNew=!s.facts[deedKey];
    s.facts[deedKey]=(s.facts[deedKey]||0)+1;
    if(!s.firstClaimDesc)s.firstClaimDesc=DEED_META[deedKey].short;
    if(isMajor&&!s.highlights.includes(deedKey)){
      s.highlights.push(deedKey);
    }
    return isNew;
  }

  // 把本局真实干过的丑闻拼成自然短语（绝不会编造玩家没干过的事！）
  function recentDeedText(limit=2){
    const s=sync();
    const list=s.highlights.length?s.highlights:Object.keys(s.facts);
    if(!list.length)return '';
    return list.slice(-limit).map(k=>DEED_META[k]?.short).filter(Boolean).join('与');
  }

  // 供发布会舞台直接读取「本局真实台词」，保证台上狡辩与台下提问 100% 对应玩家真实战绩！
  function pressDialogues(){
    const s=sync();
    const list=s.highlights.length?s.highlights:Object.keys(s.facts);
    const denier=[];
    const reporters=[];
    for(const k of list.slice(-4)){
      const m=DEED_META[k];
      if(!m)continue;
      denier.push(`各位记者，近期所谓「${m.short}」，经查纯属${m.excuse}！`);
      reporters.push(m.question);
    }
    if(list.length>=2){
      denier.unshift(`所谓「${recentDeedText(2)}」全无关联，潮湾市根本不存在什么涉案老鼠！坚持零赔付！`);
    }else if(list.length===1){
      denier.unshift(`针对近期「${DEED_META[list[0]].short}」，我司郑重声明世上绝无此鼠！`);
    }
    if(s.facts.homeMess){
      denier.push('请把角落那位举发霉地毯的房东先生请出去，那五十块绝不赔！');
    }
    if(!denier.length){
      denier.push('经我司权威认证，近期街头乱象纯属市民集体幻觉，坚持零赔付！');
    }
    if(!reporters.length){
      reporters.push('请问拒赔官，全城监控都拍到事故现场了，贵司真的不赔吗？');
    }
    reporters.push('等等…讲台后面是不是窜上来什么东西了？！');
    return {
      denier,
      reporters,
      hasLandlord:!!s.facts.homeMess,
      protesterName:s.facts.homeMess?'老宅房东':'倒霉车主',
      protesterLines:s.facts.homeMess
        ?['赔我五十块地毯清洗费！！','刚买完防鼠险就出事，你们拿滴管量地毯像话吗？！']
        :['赔我修车和医药费！！',`「${s.firstClaimDesc||'街头事故'}」都上热搜了还敢拒赔？！`],
      protesterRevealLine:s.facts.homeMess
        ?'就是它！！就是它拉在我家地毯上的！！赔我五十块！！'
        :`就是它！！「${s.firstClaimDesc||'街头大案'}」全是它干的！！赔钱！！`
    };
  }

  // 动态生成「只谈论本局真实发生过的事」的街坊八卦气泡
  function buildDynamicGossip(){
    const s=sync();
    const ghost=style()==='ghost';
    const lines=[];
    const deeds=s.highlights.length?s.highlights:Object.keys(s.facts);

    // 1. 先讲玩家真实干过的具体大事（严格不造假！）
    for(const k of deeds.slice(-3)){
      const m=DEED_META[k];
      if(!m)continue;
      if(s.revealed){
        lines.push(`真没想到「${m.short}」真是发布会那只 SHITTY MOUSE 干的！`);
      }else if(ghost){
        lines.push(`邪门了，「${m.short}」连个人影都没拍着，保险还赖说是${m.excuse}！`);
      }else{
        lines.push(`刚刷到糊图！「${m.short}」都闹上热搜了，潮湾保险还嘴硬说是${m.excuse}！`);
      }
    }

    // 2. 再按当前已真正解锁的世界阶段补充带真实相对方位的自然引导（严格检查前置事实，绝不超前剧透！）
    if(s.pressOpen&&!s.revealed){
      const dw=dirTo('press','中央站');
      lines.push(`快！往${dw}海湾中央站 12 米大屏下走，潮湾保险澄清发布会刚开场！`);
      lines.push(`${dw}大屏底下围满记者了，都在逼问「${recentDeedText(2)||'近期怪事'}」怎么赔！`);
    }else if(s.chapter===2){
      const dw=dirTo('commercial','东南边');
      lines.push(`听说${dw}骑楼街市影院和夜市那边人声鼎沸，满街都在刷老城糊图！`);
    }else if(s.facts.cbdAdBought&&!s.ch3AdFlipped){
      const dw=dirTo('board','东边');
      lines.push(`潮湾保险刚花八十万包下${dw}海湾中央站北侧 12 米大屏洗地，南湾酒店和环贸好热闹！`);
    }else if(s.facts.expertsHired&&!s.facts.dinoFossil&&!s.facts.modernArt){
      const dw=dirTo('civic-park','南边');
      lines.push(`听说潮湾保险请了权威专家去${dw}镜湖自然博物馆和雕塑广场开鉴定会辟谣！`);
    }else if(s.facts.groundLockdown&&!s.pressScheduled){
      const dw=dirTo('metro','旁边');
      lines.push(`地面路口全在查猫，大家正往${dw}地铁站入口钻呢，听说坐地铁照常通车！`);
    }else if(s.revealed&&!s.facts.shortSellPanic){
      const dwP=dirTo('industrial','南边'),dwF=dirTo('waterfront','东边');
      lines.push(`发布会那句 I AM SHITTY MOUSE 刷屏了！听说${dwP}南港冷库和${dwF}东埠鱼市都在提防它！`);
    }else if(s.revealed&&!s.protectedActive&&s.facts.shortSellPanic){
      const dw=dirTo('cape-park','南边');
      lines.push(`西装理赔员满街抓 SHITTY MOUSE，听说过桥去${dw}清岬岛湿地全是扛长焦的观鸟老头！`);
    }else if(s.protectedActive&&!s.martialActive){
      const dwL=dirTo('cape-strand','东南边'),dwS=dirTo('sail-city','东边');
      lines.push(`生态局把主角封成一级保护水鼠了！${dwL}青岬灯塔和${dwS}白帆美术馆都在热议！`);
    }else if(s.chapter>=11){
      const dwM=dirTo('marina','东南边'),dwA=dirTo('airport','东边'),dwP=dirTo('plant','东北角');
      lines.push(`完了！${dwM}帆影码头潮声号、${dwA}白帆机场 T1 和${dwP}白帆核电站全拉响最高警报了！`);
      lines.push(`保险总裁雇的坦克连自家大楼都敢轰，快看住${dwM}码头、${dwA}机场和${dwP}核电站红按钮！`);
    }
    return lines;
  }

  // 真实视野目击采样
  function sampleWitnesses(x,y,floor,meta={}){
    const out={count:0,camera:!!meta.camera,owner:null,npc:null};
    if(typeof G==='undefined')return out;
    const rad=(meta.radius||15)*T;
    if(!G.inBuilding&&floor===0&&Array.isArray(G.owners)){
      for(const o of G.owners){
        if(!o||o.dead||o.floor!==floor)continue;
        if(o.state==='sleep'&&!meta.wokeOwner)continue;
        const d=Math.hypot(o.x-x,o.y-y);
        if(d<rad&&(!meta.needSight||typeof lineOfSight!=='function'||lineOfSight(o.x,o.y,x,y))){
          out.count++;if(!out.owner)out.owner=o;
        }
      }
    }
    if(Array.isArray(G.npcs)){
      for(const n of G.npcs){
        if(!n||n.dead||n.floor!==floor)continue;
        const d=Math.hypot(n.x-x,n.y-y);
        if(d>rad)continue;
        const sees=(typeof Senses!=='undefined'&&Senses.sees&&d>2.4*T)?Senses.sees(n,d,true):
          (typeof lineOfSight!=='function'||lineOfSight(n.x,n.y,x,y));
        if(sees||d<3.2*T){
          out.count++;
          if(n.cameraman||n.photoT>0||n.state==='watch')out.camera=true;
          if(!out.npc)out.npc=n;
        }
      }
    }
    return out;
  }

  function speak(actor,txt,dur=2.6){
    if(!actor||!txt)return;
    actor.bubble={txt,life:dur,max:dur};
  }

  // 异步因果入队
  function enqueueEvent(opts){
    const s=sync();
    if(opts.dedupeKey&&s.pending.some(j=>j.dedupeKey===opts.dedupeKey))return;
    const now=G.t||0;
    const rumorDelay=opts.rumorDelay??5.0;
    const mediaDelay=opts.mediaDelay??11.0;

    if(opts.immediateBubble&&opts.witness){
      speak(opts.witness,opts.immediateBubble,3.0);
    }

    s.pending.push({
      at:now+rumorDelay,
      kind:'rumor',
      dedupeKey:opts.dedupeKey?opts.dedupeKey+':r':null,
      onFire:()=>{
        if(opts.chapter)s.rumorChapter=Math.max(s.rumorChapter,opts.chapter);
      }
    });

    s.pending.push({
      at:now+mediaDelay,
      kind:'media',
      dedupeKey:opts.dedupeKey||null,
      onFire:()=>{
        if(opts.chapter){
          s.mediaChapter=Math.max(s.mediaChapter,opts.chapter);
          if(opts.chapter>s.chapter){
            s.chapter=opts.chapter;
            s.lastChapterAt=G.t||0;
            const arc=loadArchive();
            if(opts.chapter>arc.bestChapter){arc.bestChapter=opts.chapter;saveArchive();}
          }
        }
        if(opts.onCommit)opts.onCommit(s);
        if(opts.headline){
          s.timeline.push({t:Math.floor(G.livedTime||G.t||0),ch:s.chapter,text:opts.headline});
          if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
            CITY_NEWS.breaking(opts.headline,opts.detail||'',{topic:opts.topic||'chaos',where:opts.where||'潮湾市'});
          }else if(typeof TideChannel!=='undefined'&&TideChannel.broadcast){
            TideChannel.broadcast(opts.topic||'chaos',opts.headline,opts.detail||'',opts.where||'潮湾市');
          }
        }
      }
    });
  }

  // 检查是否满足「召开澄清新闻发布会」的严格现实前提条件！
  // 必须同时满足：1. 尚未公开亮相  2. 真实定损 >= PRESS_MIN_LOSS (¥60,000)  3. 至少有 2 起不同真实丑闻曝光
  function checkPressConferenceEligibility(w){
    const s=sync();
    if(s.revealed||s.pressScheduled)return;
    // 主线推进中（第 1～5 章尚未全部走完时）：绝不因路上炸车/蹭闸机定损破六万就越级跳过整段剧情，严格等到第 5 章坐蓝线冲回海湾中央站后再开第 6 章发布会！
    const earlierNotDone=(typeof OpeningScene!=='undefined'&&!OpeningScene.plazaKnocked)
      ||(typeof Chapter2Arcade!=='undefined'&&!Chapter2Arcade.cinDone)
      ||(typeof Chapter3CBD!=='undefined'&&Chapter3CBD.stage<4)
      ||(typeof Chapter45MirrorMetro!=='undefined'&&Chapter45MirrorMetro.stage<4);
    if(earlierNotDone)return;
    const loss=typeof G!=='undefined'&&G.pursuit?G.pursuit.loss:0;
    const scandals=s.highlights.length;
    if(loss<PRESS_MIN_LOSS||scandals<PRESS_MIN_SCANDALS)return;

    s.pressScheduled=true;
    const summary=recentDeedText(2)||'多起离奇事故';
    enqueueEvent({
      dedupeKey:'open_press',
      chapter:6,
      witness:w?.npc||null,
      rumorDelay:4.0,
      mediaDelay:9.5,
      where:'海湾中央站',
      topic:'influence',
      headline:`舆论彻底失控！潮湾保险宣布召开澄清发布会`,
      detail:`针对「${summary}」引发的退保潮，将于中央站北侧大屏下直播辟谣（乘蓝线「中央线」至海湾中央站）`,
      onCommit:stObj=>{
        stObj.pressOpen=true;
        if(stObj.chapter<6)stObj.chapter=6;
      }
    });
  }

  function pushNews(headline,detail='',dur=6.5,where='潮湾市',topic='influence'){
    const s=sync();
    if(!headline)return;
    s.timeline.push({t:Math.floor((typeof G!=='undefined'&&(G.livedTime||G.t))||0),ch:s.chapter,text:headline});
    if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
      CITY_NEWS.breaking(headline,detail,{topic,where});
    }else if(typeof TideChannel!=='undefined'&&TideChannel.broadcast){
      TideChannel.broadcast(topic,headline,detail,where);
    }
  }

  // 第 5 章地铁突围回到海湾中央站后合法直接开启第 6 章澄清发布会舞台
  function openPressNow(){
    const s=sync();
    if(s.interrupted)return;
    if(s.revealed)return;
    s.pressScheduled=true;
    s.pressOpen=true;
    if(s.chapter<6)s.chapter=6;
    if(s.mediaChapter<6)s.mediaChapter=6;
    const summary=recentDeedText(2)||'连环丑闻';
    pushNews('突发直播：潮湾保险在中央站北侧 12 米大屏下召开最终澄清发布会！',
      `针对「${summary}」引发全城退保潮，首席拒赔官正坚持零赔付！立即冲上红毯演讲台抢麦亮相！`,7.2,'海湾中央站','influence');
  }

  // 映射玩法事件到真实事实账本 key
  function classifyDeed(kind,x,y,floor){
    const d=districtOf(x,y);
    if(inOldHouse(x,y,floor)){
      if(['poop','eat','prank','ownerSlip','ownerWake'].includes(kind))return {key:'homeMess',major:true};
      return {key:'homeEscape',major:false};
    }
    switch(kind){
      case 'openingBooth': return {key:'openingBooth',major:true};
      case 'eastPlaza': return {key:'eastPlaza',major:true};
      case 'carExplode': case 'carCrash': return {key:'carChaos',major:true};
      case 'airdropHit': return {key:'airdrop',major:true};
      case 'shadowCinema': return {key:'shadowCinema',major:true};
      case 'wedding': return {key:'wedding',major:true};
      case 'copy': return {key:'copier',major:true};
      case 'shopping': case 'vending': case 'officeChair': case 'treadmill':
        return {key:'mall',major:true};
      case 'turnstile':
        return {key:null,major:false};
      case 'liveHijack': return {key:'liveHijack',major:true};
      case 'insSignFlip': return {key:'insSignFlip',major:true};
      case 'dinoFossil': return {key:'dinoFossil',major:true};
      case 'modernArt': return {key:'modernArt',major:true};
      case 'hospitalBed': case 'lakeFountain': case 'goosePatrol':
        return {key:'mirrorChaos',major:true};
      case 'metroExit': case 'metroBusker': case 'metroRushDoor': case 'metroCabinSwing':
        return {key:'metroEscape',major:true};
      case 'cryoFreeze': case 'magnetLift': case 'forkliftDrift': case 'blindboxQC': case 'conveyorRush':
        return {key:'portChaos',major:true};
      case 'fishTankBreak': case 'crabAuction': case 'portFoghorn':
        return {key:'fishMarket',major:true};
      case 'operaGong': case 'saltAvalanche': case 'shrimpBomb':
        return {key:'villageChaos',major:true};
      case 'protectedRat': case 'birdMasters': case 'typhoonWave':
        return {key:'wetlandProtected',major:true};
      case 'morseSOS': case 'vinylSpin':
        return {key:'lighthouseSOS',major:true};
      case 'artSwap': case 'windTunnelBlast': case 'symphonyTuba': case 'cuckooBonk':
        return {key:'artSwap',major:true};
      case 'weatherBalloon':
        return {key:'weatherBalloon',major:true};
      case 'building':
        return {key:'buildingCollapse',major:true};
      default:
        if(d==='industrial'||d==='port')return {key:'portChaos',major:kind==='encounter'||kind==='prank'};
        if(d==='waterfront')return {key:'fishMarket',major:kind==='encounter'||kind==='prank'};
        if(d==='village')return {key:'villageChaos',major:kind==='encounter'||kind==='prank'};
        if(d==='cape-park'||d==='cape-wetland')return {key:'wetlandProtected',major:kind==='encounter'};
        if(d==='cape-village')return {key:'villageChaos',major:kind==='encounter'||kind==='prank'};
        if(d==='sail-city'||d==='sail-north')return {key:'artSwap',major:kind==='encounter'};
        if(d==='civic-park'||d==='mirror')return {key:'mirrorChaos',major:kind==='encounter'};
        if(kind==='encounter'||kind==='prank'||kind==='slip')return {key:'streetChaos',major:kind==='encounter'||kind==='prank'};
        return {key:null,major:false};
    }
  }

  function evaluateCausalBeats(kind,deedKey,x,y,w,st){
    const s=sync();
    const loss=typeof G!=='undefined'&&G.pursuit?G.pursuit.loss:0;
    const level=typeof G!=='undefined'&&G.pursuit?G.pursuit.level:0;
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
    const hasCh2Module=typeof Chapter2Arcade!=='undefined';
    const hasStreetCrisis=deedKey==='shadowCinema'||(!hasCh2Module&&s.chapter>=2&&loss>=32000&&s.highlights.length>=2);
    if(!s.facts.cbdAdBought&&hasStreetCrisis){
      const deedLabel=DEED_META[deedKey]?.short||recentDeedText(1)||'街头怪事';
      const excuse=DEED_META[deedKey]?.excuse||'司机情绪波动';
      enqueueEvent({
        dedupeKey:'ch3_cbd_ad',
        chapter:3,
        witness:w.npc,
        immediateBubble:deedKey==='shadowCinema'
          ?'银幕上怎么爬过去一只十米巨鼠影子？！快拍！'
          :deedKey==='airdrop'?'它跳起来还在半空滑翔！！拍到了但全糊了！'
          :ghost?`太邪门了！「${deedLabel}」连人影都没见着！`
          :`快拍！「${deedLabel}」全糊了但发群里肯定爆！`,
        rumorDelay:5.0,
        mediaDelay:11.0,
        where:'老城 · 骑楼',
        topic:'chaos',
        headline:`热搜发酵！「${deedLabel}」刷屏，保险砸八十万包中央站 12 米大屏！`,
        detail:'市民可从骑楼站乘蓝线「中央线」两站直达海湾中央站，围观八十万大屏剪彩盛典',
        onCommit:stObj=>{stObj.facts.cbdAdBought=1;}
      });
    }

    // 3. CBD 重大丑闻（婚礼/复印机/商场/直播车/霓虹牌）：
    //    必须先完成第 2 章星光影城并进入第 3 章主线，且第 3 章主线未劫持 12 米大屏总控台前不抢先跳过到第 4 章！
    const ch2DoneNow=typeof Chapter2Arcade==='undefined'||Chapter2Arcade.cinDone;
    const ch3Guided=typeof Chapter3CBD!=='undefined'&&Chapter3CBD.stage>=1&&Chapter3CBD.stage<=3;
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
  function onAction(kind,x,y,floor=0,meta={}){
    const s=sync();
    if(s.interrupted)return;
    if(typeof G==='undefined'||G.over)return;
    const px=Number.isFinite(x)?x:(typeof rat!=='undefined'?rat.x:0);
    const py=Number.isFinite(y)?y:(typeof rat!=='undefined'?rat.y:0);

    // 特殊：第 6 章发布会抢话筒（前提：发布会必须真的已经开放！）
    if(kind==='pressReveal'){
      if(!s.pressOpen||s.revealed)return;
      s.revealed=true;
      s.seenScore+=6;
      const arc=loadArchive();
      arc.pressReveals++;
      if(7>arc.bestChapter)arc.bestChapter=7;
      saveArchive();
      const protestDetail=s.facts.homeMess
        ?'首席拒赔官当场滑倒晕厥，老宅房东台下高喊赔我五十块'
        :`首席拒赔官当场滑倒晕厥，台下苦主高喊「${s.firstClaimDesc||'街头大案'}」赔钱`;
      enqueueEvent({
        dedupeKey:'press_revealed',
        chapter:7,
        rumorDelay:2.2,
        mediaDelay:3.0,
        where:'海湾中央站',
        topic:'liveHijack',
        headline:'全城直播炸锅！I AM SHITTY MOUSE！真凶冲上发布会抢话筒',
        detail:protestDetail+' · 乘红线「海湾线」至【东埠港站】开启第 7 章！'
      });
      return;
    }

    // 特殊：地铁乘车与换站（站在站台上绝不穿透到通用事件里疯狂刷屏或跳章！）
    if(kind==='metroBoard'){
      if(meta.hubId){
        s.ch5MetroBoarded=meta.hubId;
        if(meta.hasCat)s.ch5MetroCat=true;
      }
      return;
    }
    if(kind==='metroExit'){
      if(meta.hubId&&s.ch5MetroBoarded&&s.ch5MetroBoarded!==meta.hubId){
        s.ch5MetroBoarded='';
        s.postMetroGuideUntil=(G.t||0)+45;
        s.seenScore+=1;
        s.verifiedCount++;
        recordFact('metroEscape',false);
        evaluateCausalBeats('metroExit','metroEscape',px,py,{count:2,camera:true},style());
      }
      return;
    }

    // 特殊：第 3 章抬头看 12 米大屏
    if(kind==='watchBoard'){
      if(s.chapter>=3&&s.ch3AdFlipped&&!s.ch3BoardSeen)s.ch3BoardSeen=true;
      return;
    }

    const w=sampleWitnesses(px,py,floor,meta);
    const witnessed=w.count>0||w.camera||!!meta.forcedWitness;
    const {key:deedKey,major}=classifyDeed(kind,px,py,floor);

    // 1. 老宅内部：如果房东还在睡且无人看见，只记下老宅脏了但绝不改电视、不推进剧情！
    if(inOldHouse(px,py,floor)){
      if(['poop','eat','prank'].includes(kind)){
        s.ch1HomeTouched=true;
        recordFact('homeMess',false); // 先记事实，但未目击不入 highlights！
      }
      if(!witnessed){
        if(s.unseen.length<24)s.unseen.push({x:px,y:py,floor,kind,deedKey:deedKey||'homeMess',major:true,at:G.t||0,home:true});
        return;
      }
      s.seenScore++;
      s.verifiedCount++;
      if(s.ch1HomeTouched||kind==='ownerSlip'||kind==='poop')recordFact('homeMess',true);
      else recordFact('homeEscape',false);
      evaluateCausalBeats(kind,s.facts.homeMess?'homeMess':'homeEscape',px,py,w,'spectacle');
      return;
    }

    // 2. 街头无人目击：潜伏起来，等后来路人路过或踩中再触发暗影怪谈线！
    if(!witnessed){
      if(s.unseen.length<24)s.unseen.push({x:px,y:py,floor,kind,deedKey,major,at:G.t||0});
      return;
    }

    s.seenScore+=(w.camera?2:1);
    s.verifiedCount++;
    if(deedKey)recordFact(deedKey,major);
    evaluateCausalBeats(kind,deedKey,px,py,w,'spectacle');
  }

  // 无人目击现场后来被路人/房东发现或踩中（暗影怪谈分支）
  function onDiscover(kind,x,y,actor,deedKeyOverride=null,majorOverride=false){
    const s=sync();
    if(s.interrupted)return;
    if(typeof G==='undefined'||G.over)return;
    s.stealthScore+=2;
    s.verifiedCount++;
    const cls=deedKeyOverride?{key:deedKeyOverride,major:majorOverride}:classifyDeed(kind,x,y,0);
    if(cls.key)recordFact(cls.key,cls.major);
    const w={count:1,camera:false,owner:actor?.houseLabel?actor:null,npc:actor?.houseLabel?null:actor};
    evaluateCausalBeats(kind,cls.key,x,y,w,'ghost');
  }

  function update(dt){
    const s=sync();
    if(s.interrupted)return;
    if(!G.running||G.over)return;
    const now=G.t||0;

    // 1. 执行到点的异步传播事件
    for(let i=s.pending.length-1;i>=0;i--){
      const job=s.pending[i];
      if(now>=job.at){
        s.pending.splice(i,1);
        try{if(job.onFire)job.onFire();}catch(_){}
      }
    }

    // 2. 电影字幕与闪光衰减
    if(s.cinema){
      s.cinema.age+=dt;
      if(s.cinema.age>=s.cinema.duration)s.cinema=null;
    }
    if(s.flashAlpha>0)s.flashAlpha=Math.max(0,s.flashAlpha-dt*2.4);

    // 3. 第 1 章细微场景牵引：在老宅客厅逛了一会或碰过屋里东西后，南门外传来一声轻脆的街面喇叭与叫卖，自然把视线带向门外老街
    if(!s.homeCuePlayed&&s.chapter===1&&!G.inBuilding&&G.floor===0&&typeof rat!=='undefined'&&inOldHouse(rat.x,rat.y,0)){
      if((s.ch1HomeTouched&&now>=5.5)||now>=11.5){
        s.homeCuePlayed=true;
        if(typeof AU!=='undefined'&&AU.now){
          const t0=AU.now();
          AU.tone(t0,440,432,0.14,'triangle',0.025);
          AU.tone(t0+0.18,554,548,0.18,'triangle',0.022);
        }
        if(typeof addText==='function'&&typeof HX==='function'&&typeof HY==='function'){
          addText(HX(18.5)*T,HY(15.2)*T,'门外老街传来喧闹与早点香味…','#f6dfa2',13);
        }
      }
    }

    // 3b. 第 1 章：走出老宅进入老街并进入路人视线
    if(!s.ch1Triggered&&!G.inBuilding&&G.floor===0&&typeof rat!=='undefined'){
      if(!inOldHouse(rat.x,rat.y,0)){
        const w=sampleWitnesses(rat.x,rat.y,0,{radius:14});
        if(w.count>0){
          s.seenScore+=1;
          s.verifiedCount++;
          recordFact(s.ch1HomeTouched?'homeMess':'homeEscape',s.ch1HomeTouched);
          evaluateCausalBeats('streetSpot',s.ch1HomeTouched?'homeMess':'homeEscape',rat.x,rat.y,w,'spectacle');
        }
      }
    }

    // 3c. 三大终局现场「黑色幽默自曝 Flag」细微引导（零教程弹窗，纯现场值班员吐槽）
    if(typeof rat!=='undefined'&&!G.over){
      const rx=rat.x/T,rz=rat.y/T;
      // 帆影码头 · 潮声号
      if(!s.finaleHints.marina){
        const mp=landmarkCoords('marina');
        if(mp&&Math.hypot(rx-mp[0],rz-mp[1])<26&&typeof addText==='function'){
          s.finaleHints.marina=true;
          addText(rat.x,rat.y-42,'船员嘟囔：甲板那几个水果箱可别再翻了，一翻我就得离开驾驶室去收拾…','#ffe4a3',14);
        }
      }
      // 白帆机场 T1
      if(!s.finaleHints.airport){
        const inT1=G.inBuilding?.id==='sail-airport';
        const ap=landmarkCoords('airport');
        if((inT1||(ap&&Math.hypot(rx-ap[0],rz-ap[1])<22))&&typeof addText==='function'){
          s.finaleHints.airport=true;
          addText(rat.x,rat.y-42,'地勤叹气：机长又把四张起飞笔记落在这层和客舱里了，千万别让人捡走…','#ffe4a3',14);
        }
      }
      // 白帆核电站
      if(!s.finaleHints.plant){
        const pp=landmarkCoords('plant');
        if(pp&&Math.hypot(rx-pp[0],rz-pp[1])<34&&typeof addText==='function'){
          s.finaleHints.plant=true;
          addText(rat.x,rat.y-42,'值班员广播：只要外面两根冷却管和汽机大厅转轮不出事，我绝不离开红按钮总控台一步！','#ffd296',14);
        }
      }
    }

    // 4. 定期复核发布会门槛（例如玩家刚靠连锁定损冲破 ¥60,000 且已有 ≥2 起真实丑闻）
    if(!s.pressScheduled&&!s.revealed&&G.pursuit&&G.pursuit.loss>=PRESS_MIN_LOSS&&s.highlights.length>=PRESS_MIN_SCANDALS){
      checkPressConferenceEligibility(null);
    }

    // 5. 潜伏现场被后来路人或醒来房东发现（暗影怪谈线）
    if(s.unseen.length){
      for(let i=s.unseen.length-1;i>=0;i--){
        const u=s.unseen[i];
        if(now-u.at>90){s.unseen.splice(i,1);continue;}
        if(now-u.at<1.6)continue;
        let finder=null;
        if(u.home&&Array.isArray(G.owners)){
          for(const o of G.owners){
            if(!o||o.dead||o.state==='sleep')continue;
            if(Math.hypot(o.x-u.x,o.y-u.y)<9*T){finder=o;break;}
          }
        }
        if(!finder&&Array.isArray(G.npcs)){
          for(const n of G.npcs){
            if(!n||n.dead||n.floor!==u.floor)continue;
            if(Math.hypot(n.x-u.x,n.y-u.y)<7.5*T){finder=n;break;}
          }
        }
        if(finder){
          s.unseen.splice(i,1);
          onDiscover(u.kind,u.x,u.y,finder,u.deedKey,u.major);
        }
      }
    }
  }

  // 人物自然流向热点：严格只在对应事件真实发生后才形成人流！
  function crowdAttractPoint(){
    const s=sync();
    if(typeof CITY3D==='undefined')return null;
    if(s.pressOpen&&!s.revealed&&typeof PressConference!=='undefined'&&PressConference.site){
      const p=PressConference.site();
      if(p)return {x:p.x*T,y:(p.z+4.5)*T,radius:65*T,chance:0.42,watch:{x:p.x*T,y:p.z*T},kind:'press'};
    }
    if(s.chapter===3&&!s.ch3AdFlipped&&typeof TideBoard!=='undefined'&&TideBoard.site){
      const b=TideBoard.site();
      if(b)return {x:b.watchX*T,y:b.watchZ*T,radius:48*T,chance:0.22,watch:{x:b.x*T,y:b.z*T},kind:'board'};
    }
    if(s.chapter===5&&!s.pressOpen&&Array.isArray(CITY3D.stations)&&typeof rat!=='undefined'){
      let best=null,bestD=42*T;
      for(const st of CITY3D.stations){
        if(!st?.entrance)continue;
        const sx=st.entrance.x*T,sy=st.entrance.y*T;
        const d=Math.hypot(sx-rat.x,sy-rat.y);
        if(d<bestD){bestD=d;best={x:sx,y:sy,radius:42*T,chance:0.24,kind:'metro'};}
      }
      return best;
    }
    return null;
  }

  // 人物 AI 随真实剧情状态演化（被 game/npc.js 调用）
  function guideNpc(n,dt){
    const s=sync();
    if(s.interrupted)return false;
    if(!n||n.dead||n.floor!==0||G.inBuilding||n.fromCrowd||n.meeting||n.prankVisitor||n.pressActor)return false;
    if(n.state!=='walk'||n.fear>0.35||n.alarm)return false;
    const now=G.t||0;

    // 1. 远方街坊刷手机八卦气泡：只讲玩家真实干过的事 + 已真实发酵的阶段！
    if(s.rumorChapter>=2&&(!n.bubble||n.bubble.life<=0)&&now>=s.gossipCooldown&&typeof rat!=='undefined'){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat>3.2*T&&dRat<18*T&&Math.random()<dt*0.22){
        const pool=buildDynamicGossip();
        if(pool.length){
          speak(n,pool[Math.floor(Math.random()*pool.length)],3.4);
          s.gossipCooldown=now+4.2;
        }
      }
    }

    // 2. 仅当玩家真在清岬湿地触发一级保护水鼠后，路人才会立正敬礼！
    if(s.protectedActive&&typeof rat!=='undefined'&&!G.inHole&&!rat.hidden){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat<7.5*T&&(!n.storySaluteUntil||now>n.storySaluteUntil+14)){
        n.storySaluteUntil=now+3.2;
        n.vx=0;n.vy=0;
        n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
        speak(n,PROTECTED_LINES[Math.floor(Math.random()*PROTECTED_LINES.length)],3.0);
        return true;
      }
      if(n.storySaluteUntil&&now<n.storySaluteUntil){
        n.vx*=0.7;n.vy*=0.7;
        n.ang=Math.atan2(rat.y-n.y,rat.x-n.x);
        return true;
      }
    }

    // 3. 仅当玩家真在发布会高清亮相后，路人才会一眼认出 SHITTY MOUSE！
    if(s.revealed&&!s.protectedActive&&typeof rat!=='undefined'&&!G.inHole&&!rat.hidden){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat<8.5*T&&(!n.storyRecogAt||now-n.storyRecogAt>16)&&Math.random()<dt*0.9){
        n.storyRecogAt=now;
        n.flash=1;
        n.cameraman=true;
        speak(n,RECOGNIZE_LINES[Math.floor(Math.random()*RECOGNIZE_LINES.length)],2.8);
      }
    }

    // 4. 人群自然动线（发布会开放后：65格内直接汇入现场，更远处也有赶场记者顺着真实方位朝中央站跑去！）
    if((!n.storyDriftAt||now>n.storyDriftAt)&&!n.post){
      n.storyDriftAt=now+6+Math.random()*6;
      const spot=crowdAttractPoint();
      if(spot){
        const dSpot=Math.hypot(n.x-spot.x,n.y-spot.y);
        if(dSpot>5*T&&dSpot<spot.radius&&Math.random()<spot.chance){
          const a=Math.atan2(n.y-spot.y,n.x-spot.x)+(Math.random()-0.5)*0.9;
          const r=(2.5+Math.random()*4.2)*T;
          const tx=spot.x+Math.cos(a)*r,ty=spot.y+Math.sin(a)*r;
          n.post={x:tx,y:ty,ang:spot.watch?Math.atan2(spot.watch.y-ty,spot.watch.x-tx):a+Math.PI,
            type:spot.kind==='press'?'watch':'queue',clock:0,duration:spot.kind==='press'?14:7};
          n.path=[];n.pathT=0;
        }else if(spot.kind==='press'&&dSpot>=spot.radius&&dSpot<280*T&&Math.random()<0.18){
          // 远方街区的「赶场记者」：边朝海湾中央站真实方向迈步，边随口提醒发布会刚开场！
          const dir=Math.atan2(spot.y-n.y,spot.x-n.x);
          const stepD=14*T;
          n.cameraman=true;
          n.post={x:n.x+Math.cos(dir)*stepD,y:n.y+Math.sin(dir)*stepD,ang:dir,type:'queue',clock:0,duration:6};
          n.path=[];n.pathT=0;
          if((!n.bubble||n.bubble.life<=0)&&now>=s.gossipCooldown&&typeof rat!=='undefined'&&Math.hypot(n.x-rat.x,n.y-rat.y)<16*T){
            speak(n,`快！往${dirTo('press','中央站')}中央站大屏下赶，澄清发布会刚开场！`,3.2);
            s.gossipCooldown=now+5.0;
          }
        }
      }
    }

    // 5. 仅当真正进入全城最高戒严后，市民才惊慌喊出三大禁地
    if(s.chapter>=11&&(!n.storyPanicAt||now>n.storyPanicAt)&&typeof rat!=='undefined'){
      const dRat=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(dRat<16*T&&Math.random()<dt*0.18){
        n.storyPanicAt=now+12;
        const lines=[
          '快封锁帆影码头！别让它上潮声号客轮！',
          '白帆机场 T1 全面戒严！快藏好驾驶舱四张笔记！',
          '白帆岛东北角核电站谁去看住啊！别让它踩红按钮！'
        ];
        speak(n,lines[Math.floor(Math.random()*lines.length)],3.2);
      }
    }
    return false;
  }

  function cbdAdBroadcast(){
    const s=sync();
    if(s.interrupted)return null;
    if(s.facts.cbdAdBought&&!s.ch3AdFlipped){
      const t=Math.max(0,(typeof G!=='undefined'?G.t:0)||0);
      return {tag:'形象广告',kind:'city',scene:'ins_trophy',
        headline:'潮湾保险八十万大屏剪彩\n零拒赔守护每寸安宁',
        detail:'骑楼站乘蓝线「中央线」两站直达海湾中央站围观剪彩 · 绝无鼠患',
        place:'潮湾保险',breaking:false,progress:(t%10)/10};
    }
    return null;
  }

  function claimMultiplier(){
    const s=sync();
    if(s.revealed)return 1.25;
    if(s.facts.dinoFossil||s.facts.modernArt)return 1.15;
    return 1.0;
  }

  function startCinema(title,sub,duration=4.6){
    const s=sync();
    s.cinema={title,sub,age:0,duration};
    s.flashAlpha=1.0;
  }

  function cinemaSnapshot(){
    const s=sync();
    if(!s.cinema&&s.flashAlpha<=0.01)return null;
    return {
      title:s.cinema?.title||'',
      sub:s.cinema?.sub||'',
      age:s.cinema?+s.cinema.age.toFixed(3):0,
      duration:s.cinema?s.cinema.duration:0,
      flash:+s.flashAlpha.toFixed(3)
    };
  }

  // 极克制的地图小报实况：同样严格只描述本局真实发生过的局面！
  function mapNote(){
    const s=sync();
    if(s.interrupted)return {chapter:s.interrupted.chapter,total:CHAPTERS.length,title:'本局主线中断',
      area:'自由探索',note:s.interrupted.reason+'。下局可重新挑战。',style:style(),revealed:s.revealed,pressOpen:false,spot:null};
    const ch=CHAPTERS[Math.max(0,Math.min(CHAPTERS.length-1,s.chapter-1))];
    let note='老城一片平静，电视正播报潮湾保险连续七年零鼠患。';
    let spot=null;
    if(s.pressOpen&&!s.revealed){
      note=`全城直播：潮湾保险因「${recentDeedText(2)||'近期丑闻'}」在中央站北侧大屏下召开澄清发布会${StoryRoutes.running('blue')?'（蓝线「中央线」→ 海湾中央站）':'（请从地面前往）'}`;
      if(typeof PressConference!=='undefined'&&PressConference.site){
        const p=PressConference.site();
        if(p)spot=[+p.x.toFixed(1),+p.z.toFixed(1),'澄清发布会'];
      }
    }else if(s.chapter>=11){
      note='最终总攻：帆影码头潮声号（红线→帆影码头站）、白帆机场 T1（红线→白帆机场站）、东北角核电站已全面拉响警报！';
      if(typeof Chapter910SailFinale!=='undefined'&&Chapter910SailFinale.currentSpot&&Chapter910SailFinale.currentSpot()){
        spot=Chapter910SailFinale.currentSpot();
      }
    }else if(typeof Chapter910SailFinale!=='undefined'&&Chapter910SailFinale.activeStage===1){
      note='白帆岛戒严：红线「海湾线」→ 白帆站，先去海风美术馆 F2 封神，再戏耍星岸中心防暴坦克并砸掉白帆之门董事会！';
      spot=Chapter910SailFinale.currentSpot();
    }else if(typeof Chapter78PortCape!=='undefined'&&Chapter78PortCape.activeStage===2){
      note=s.protectedActive
        ?'国宝反转：已获评国家一级保护「黄金水鼠」！仪仗护送登台望潮剧院 F2 授勋，再去灯塔酒店 F2 掀翻直播对质火锅宴！'
        :'清岬湿地普查：乘蓝线「中央线」或绿线「南北线」至青岬站，前往清岬湿地公园观鸟镜头前认证国家一级保护水鼠！';
      spot=Chapter78PortCape.currentSpot();
    }else if(typeof Chapter78PortCape!=='undefined'&&Chapter78PortCape.activeStage===1){
      note=`全城皆知 SHITTY MOUSE！乘红线「海湾线」至东埠港站，大闹水产品冷库、冷链物流仓与东港大酒店 F2 签约宴！`;
      spot=Chapter78PortCape.currentSpot();
    }else if(typeof Chapter45MirrorMetro!=='undefined'&&Chapter45MirrorMetro.stage>=1&&Chapter45MirrorMetro.stage<=4){
      note=Chapter45MirrorMetro.stage===1
        ?'专家鉴定会：从海湾中央站乘蓝线「中央线」1 站直达镜湖站，大闹自然博物馆、市政档案馆与城市音乐厅 F2！'
        :Chapter45MirrorMetro.groundRoute()?Chapter45MirrorMetro.groundHint:'地面封锁突围：钻进镜湖站乘蓝线「中央线」甩猫直奔海湾中央站，杀进 12 米大屏下方最终澄清发布会！';
      if(Chapter45MirrorMetro.stage===1&&Chapter45MirrorMetro.groundRoute())note='蓝线本局停运，请沿地面前往镜湖文化区。';
      spot=Chapter45MirrorMetro.currentSpot();
    }else if(s.protectedActive){
      note='生态反转：清岬湿地已将主角封为国家一级保护水鼠，保险公司与生态局正电视对骂';
    }else if(s.revealed){
      note=`全城皆知 SHITTY MOUSE！此前「${recentDeedText(2)||'发布会亮相'}」令保险股价暴跌，红线直通东埠港与外岛`;
    }else if(s.chapter>=4){
      note=`舆论失控：「${recentDeedText(2)||'市中心丑闻'}」刷屏热搜，海湾中央站乘蓝线「中央线」1 站至镜湖站迎战国际专家团`;
    }else if(s.chapter===3){
      note=`公关洗地：潮湾保险砸八十万包下海湾中央站 12 米大屏（可从骑楼站乘蓝线「中央线」两站直达海湾中央站）`;
      if(typeof Chapter3CBD!=='undefined'&&Chapter3CBD.currentSpot&&Chapter3CBD.currentSpot()){
        spot=Chapter3CBD.currentSpot();
      }else if(typeof TideBoard!=='undefined'&&TideBoard.site){
        const b=TideBoard.site();
        if(b)spot=[+b.x.toFixed(1),+b.z.toFixed(1),'12米大屏'];
      }
    }else if(s.chapter<=1&&typeof OpeningScene!=='undefined'&&(OpeningScene.fleeActive||OpeningScene.plazaBuilt)&&!OpeningScene.plazaKnocked){
      note='老城小报：老街「零鼠患」地推员仓皇向东逃往老城东广场查勘点求援';
      spot=[OpeningScene.EAST_PLAZA.x,OpeningScene.EAST_PLAZA.z,'老城东广场 · 查勘点'];
    }else if(s.chapter<=2&&typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.currentSpot&&Chapter2Arcade.currentSpot()){
      note=`老城小报：「${recentDeedText(1)||'老城查勘站失守'}」传遍街坊，保险查勘员与外派公关正往东边骑楼撤退`;
      spot=Chapter2Arcade.currentSpot();
    }else if(s.chapter===2){
      note=`老城小报：「${recentDeedText(1)||'老城异动'}」引发街坊热议，保险公司派公关进骑楼紧急辟谣`;
    }
    return {chapter:s.chapter,total:CHAPTERS.length,title:ch.title,area:ch.area,
      note,style:style(),revealed:s.revealed,pressOpen:s.pressOpen,spot};
  }

  // 结局评语严格按本局真实事实账本（facts）动态回收伏笔，绝不写玩家没做过的事！
  function resolveEnding(deathCause){
    const s=sync();
    const arc=loadArchive();
    const ghost=style()==='ghost';
    const speedrun=(deathCause==='shipwreck'||deathCause==='airCrash'||deathCause==='nuclear')&&!s.revealed&&s.highlights.length<2;
    const who=s.revealed?'SHITTY MOUSE':(ghost?'潮湾神秘幽灵':'这只不明老鼠');
    const firstDeed=s.facts.homeMess?'最初那笔 ¥50 老宅地毯清洗费':`最初那笔「${s.firstClaimDesc||'街头事故'}」理赔单`;
    const recap=recentDeedText(2);
    let verdict=null;

    if(deathCause==='shipwreck'){
      const id=speedrun?'speedrun':'shipwreck';
      if(!arc.endings.includes('shipwreck'))arc.endings.push('shipwreck');
      if(speedrun&&!arc.endings.includes('speedrun'))arc.endings.push('speedrun');
      saveArchive();
      verdict=speedrun?{
        id,badge:'隐藏结局 · 越级速通',title:'还没来得及上热搜，船先沉了',
        note:'全城还以为今天只是个平凡的午后，潮湾保险还没来得及开澄清发布会，潮声号就已悄然侧翻。史学家称这为「史上最没有耐心的天灾」。'
      }:{
        id:'shipwreck',badge:'真结局 A · 海神鼠王',title:'海神鼠王',
        note:ghost
          ?`从「${recap||'街头奇案'}」一路演变成潮声号神秘侧翻，船员坚称货箱自己倒了、舵自己转了；潮湾保险将其定性为「海神个人情绪」，宣布全船零赔付。`
          :`海事与保险发布三百页白皮书，盛赞 ${who} 从「${recap||'全城大闹'}」一路完成跨海沉船金融闭环；监控原片显示，它只是想撞翻水果箱顺脚踩偏了船舵。`
      };
    }else if(deathCause==='airCrash'){
      const id=speedrun?'speedrun':'airCrash';
      if(!arc.endings.includes('airCrash'))arc.endings.push('airCrash');
      if(speedrun&&!arc.endings.includes('speedrun'))arc.endings.push('speedrun');
      saveArchive();
      verdict=speedrun?{
        id,badge:'隐藏结局 · 越级速通',title:'专家还没起好外号，飞机先上天了',
        note:'潮湾保险的零赔付纯金印章还擦得锃亮，白帆机场的客机便已被一只连热搜都没上的小鼠开向了云霄。'
      }:{
        id:'airCrash',badge:'真结局 B · 蓝天鼠长',title:'蓝天鼠长',
        note:ghost
          ?'无人驾驶的客机冲出跑道震惊全城；潮湾保险精算师含泪发表终审意见：因无法提供鼠类有效民航驾驶执照复印件，本次航空意外依法零赔付。'
          :`专家曾耗资千万研判 ${who} 在「${recap||'连环大案'}」后驾机飞往避税天堂的航线；黑匣子打捞后全城沉默十分钟——里面只有四声愉快的吱吱叫，和一块奶酪滚下操纵杆的声音。`
      };
    }else if(deathCause==='nuclear'){
      const id=speedrun?'speedrun':'nuclear';
      if(!arc.endings.includes('nuclear'))arc.endings.push('nuclear');
      if(speedrun&&!arc.endings.includes('speedrun'))arc.endings.push('speedrun');
      saveArchive();
      verdict=speedrun?{
        id,badge:'隐藏结局 · 越级速通',title:'还没来得及开新闻发布会，城就没了',
        note:'潮湾市甚至还没来得及搞清楚这只老鼠从哪来，白帆岛便亮起冲天火光。法务部最后一句留言：城市已消失，永久零赔付达成。'
      }:{
        id:'nuclear',badge:'真结局 C · 终极闭环',title:s.facts.homeMess?'五十块批准了':'理赔单终于批了',
        note:`警报拉响后 3 秒，潮湾保险法务部高兴宣布「只要整座城市物理消失即可合法零赔付」。然而在全城多米诺塌成废墟前 0.3 秒，失灵的审单 AI 竟手抖审批通过了${firstDeed}——短信刚亮起，整座城连同纯金印章便一同化为齑粉。`
      };
    }else{
      const ch=CHAPTERS[Math.max(0,Math.min(CHAPTERS.length-1,s.chapter-1))];
      verdict={
        id:'midrun',
        badge:`第 ${s.chapter} / ${CHAPTERS.length} 章 · ${s.revealed?'SHITTY MOUSE':(ghost?'潮湾幽灵':'糊图谜团')}`,
        title:ch.title,
        note:s.revealed
          ?`你在澄清发布会上留下了那句经典的「I AM SHITTY MOUSE.」。虽中途落网，全城仍在追问「${recap||'发布会现场'}」以及${firstDeed}到底赔不赔。`
          :recap
            ?`你的故事止步于此，全城仍在疯传「${recap}」却始终没拍清你的正脸。潮湾保险松了一口气，再次驳回了${firstDeed}。`
            :'客厅电视仍在循环播放《连续七年零鼠患》，潮湾保险的零赔付纯金印章今天又保住了。'
      };
    }

    const coreCount=['shipwreck','airCrash','nuclear'].filter(k=>arc.endings.includes(k)).length;
    s.ending={...verdict,chapter:s.chapter,total:CHAPTERS.length,style:style(),
      revealed:s.revealed,endingsCount:coreCount,endingsTotal:3,
      hasSpeedrun:arc.endings.includes('speedrun'),timeline:s.timeline.slice(-6)};
    return s.ending;
  }

  // 开局出门做主线引导期（第 1 章 / 第 2 章前半段，且追击 <= 2 级）：降低街猫追击概率，避免刚出门还没玩主线就被猫秒抓
  function isEarlyQuestGrace(){
    if(sync().interrupted)return false;
    if(!G.running||G.over||G.inBuilding||G.floor!==0)return false;
    const lv=G.pursuit?G.pursuit.level:0;
    if(lv>2)return false;
    if(typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.stage>=3)return false;
    const s=sync();
    if(s.chapter<=1)return true;
    if(typeof OpeningScene!=='undefined'&&(OpeningScene.fleeActive||!OpeningScene.plazaKnocked))return true;
    if(typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.stage>=1&&Chapter2Arcade.stage<=2)return true;
    return false;
  }

  // 供任务本「主线任务」Tab 使用的【仅当前阶段 + 沉浸故事卷宗】快照
  // 严格只返回玩家当前正在经历的章节故事与当前 1~3 个活跃目标，绝不剧透后续章节，也绝不把未做过的事标成已完成！
  function storyJournal(){
    const s=sync();
    if(s.interrupted)return {chapter:s.interrupted.chapter,title:'第 '+s.interrupted.chapter+' 章 · 本局主线中断',
      story:s.interrupted.reason+'，本局无法继续主线。你可以自由探索，完成其他任务，下局重新挑战。',
      recap:'',quests:[],pinned:''};
    const os=typeof OpeningScene!=='undefined'?OpeningScene:null;
    const c2=typeof Chapter2Arcade!=='undefined'?Chapter2Arcade:null;
    const c3=typeof Chapter3CBD!=='undefined'?Chapter3CBD:null;
    const c45=typeof Chapter45MirrorMetro!=='undefined'?Chapter45MirrorMetro:null;
    const c78=typeof Chapter78PortCape!=='undefined'?Chapter78PortCape:null;
    const c910=typeof Chapter910SailFinale!=='undefined'?Chapter910SailFinale:null;

    const quests=[];
    const add=(id,title,desc,x,z,y,label,destroy=false)=>{
      let fullDesc=desc;
      if(typeof rat!=='undefined'&&Number.isFinite(x+z)&&!inOldHouse(rat.x,rat.y,G.floor||0)){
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

    let ch=1,arcTitle='七年零鼠患',story='',recap='';
    const recent=recentDeedText(1);
    if(recent)recap='前情回顾：「'+recent+'」已传开。';

    // 严格按真实章节模块当前活跃状态 + 本局真实已发生事件生成故事文案（绝不描述任何还没发生过的事！）
    const inHouseNow=typeof rat!=='undefined'&&inOldHouse(rat.x,rat.y,G.floor||0);
    if(os&&!os.plazaKnocked&&!(c2&&c2.stage>=1)&&s.chapter<=1){
      ch=1;
      const tut=os.tutDone||{};
      if(inHouseNow&&!os.knocked&&!os.fleeActive){
        arcTitle='第 1 章 · 七年零鼠患';
        if(!tut.poop){
          story='客厅电视正循环播报潮湾保险的专题广告：「连续七年零鼠患，市民放心敞开放果盘」。你正蹲在客厅地毯上盯着电视屏幕，肚子里的料已经攒满了。';
          add('ch1_home_poop','在客厅地毯上留下第一坨','按左键拉屎（长按蓄力可以拉出大坨）',HX(19.5),HY(11.6),0.8,'客厅地毯');
        }else if(!tut.ownerStormed&&!tut.ownerInRoom){
          story='客厅地毯上已经留下了一坨醒目的「纪念品」，电视里却仍在吹嘘「连续七年零鼠患」。旁边茶几果盘上摆着水果，扫地机器人也在客厅里晃悠。';
          add('ch1_home_eat','偷吃茶几果盘补料（或逗扫地机）','靠近茶几果盘按 E 补料，把客厅动静再闹大一点',HX(19.5),HY(10.6),0.9,'茶几果盘');
        }else if(!tut.ownerInRoom){
          story='客厅里的气味和动静已经飘进了里屋，老宅房东正皱着眉头朝客厅走来查看！趁他还没堵住客厅，先往南门溜出去。';
          add('ch1_home_exit','趁房东走来前溜出南门','朝客厅南侧房门方向移动，先离开屋子',HX(20.0),HY(15.2),1.2,'老宅南门');
        }else{
          story='老宅房东走进客厅看到了地毯上的杰作，气得抄起扫把朝你冲了过来！按 Shift 冲刺、空格跳跃，赶紧冲出南门！';
          add('ch1_home_exit','冲出老宅南门甩开房东','Shift 冲刺 · 空格跳跃，冲出南门逃到街上',HX(20.0),HY(15.2),1.2,'老宅南门');
        }
      }else if(!os.knocked&&!os.fleeActive){
        arcTitle='第 1 章 · 街对面的「零鼠患」摊';
        story=tut.ownerInRoom
          ?'你刚甩开抄着扫把的老宅房东冲出南门，抬头就看见街对面摆着潮湾保险的「连续七年零鼠患」地推摊，推销员正拿喇叭向街坊兜售防鼠险。'
          :tut.poop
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
        arcTitle=c2.cinemaHeard?'第 2 章 · 星光影城免费首映':'第 2 章 · 街头洗地宣传车';
        story=c2.cinemaHeard
          ?(c2.vanDone
            ?'广场辟谣直播和游街宣传车接连翻车！刚才车上大喇叭反复广播东南边「星光影城二楼」正在免费放映《零鼠患公益大片》，影城门口已经刷出增援保安。'
            :'广场辟谣直播被你当众搅黄！驶来的潮湾保险宣传车正用大喇叭循环喊着「东南边星光影城二楼免费看《零鼠患公益大片》」，一路沿马路开往影城门口。')
          :'广场辟谣直播刚被你掀翻，西侧马路拐角忽然传来刺耳的大喇叭声——一辆潮湾保险宣传车正沿马路朝这边开过来！';
        if(c2.stage===3&&c2.van&&!c2.vanDone){
          add('ch2_van','搞翻游街「零鼠患」宣传车','沿真实马路一路开往星光影城，超前车道拉屎或贴车按 E 搞翻它',
            c2.van.x/T,c2.van.y/T,3.6,'洗地宣传车');
        }
        const screen=StoryRoutes.cinema();
        if(screen&&(c2.cinemaHeard||c2.stage===4)){
          if(screen!==c2.CINEMA)story='星光影城已毁，去'+screen.name+'也能完成放映。';
          add('ch2_cinema','闯入'+screen.name+' · 投出十米巨鼠',
            screen.outdoor?'接近露天银幕，钻进放映光束':'走进'+screen.name+'，乘电梯上二楼放映厅钻进放映光束',
            screen.x,screen.z,2.8,screen.name+'（免费电影）');
        }
      }
    }else if(c3&&c3.stage>=1&&c3.stage<4){
      ch=3;
      const ch3Cause=s.facts.shadowCinema?'星光影城的十米巨鼠剪影刷爆了全城热搜':'近期街头接连爆发的怪事刷爆了热搜';
      if(c3.stage===1){
        arcTitle='第 3 章 · 八十万大屏洗地';
        story=`${ch3Cause}！潮湾保险急忙砸下八十万包下海湾中央站北侧 12 米巨幕强行洗地，正在大屏下举办剪彩仪式。可从骑楼站乘蓝线「中央线」两站直达海湾中央站。`;
        if(!StoryRoutes.running('blue'))story=ch3Cause+'！蓝线本局停运，请沿地面前往海湾中央站北侧 12 米大屏。';
        add('ch3_ribbon','破坏：12 米大屏八十万剪彩台','海湾中央站北侧大屏广场 → 按 E 冲断红绸或空中空投砸翻剪彩台',
          c3.PLAZA.x,c3.PLAZA.z,3.6,'破坏：12米大屏剪彩台',true);
      }else if(c3.stage===2&&!c3.directTower()){
        const rem=Math.max(1,2-c3.indoorCount);
        arcTitle='第 3 章 · 闹翻海湾新城 CBD';
        story=`12 米大屏剪彩台被你当众冲垮！副总裁仍在周边写字楼办着路演、黄金防鼠展与庆功婚宴——再破坏任意 ${rem} 处（当前 ${c3.indoorCount}/2）即可解锁东边中央广播塔总攻！点击下方任务可锁定 3D 方向标记。`;
        if(!c3.financeDone&&StoryRoutes.canVisit(c3.SITES.finance))add('ch3_finance','铁港大厦 F2 · 破坏路演台与复印机','铁港大厦北门进大堂 → 乘电梯上二楼 → 按 E 或拉屎踩爆复印机/路演台',c3.SITES.finance.entX,c3.SITES.finance.entZ,2.8,'铁港大厦北门 · 破坏路演台',true);
        if(!c3.mallDone&&StoryRoutes.canVisit(c3.SITES.mall))add('ch3_mall','都会广场 F2 · 破坏黄金防鼠盲盒展','都会广场西门进大堂 → 乘电梯上二楼 → 按 E 或拉屎掀翻 ¥9,999 黄金防鼠盒展台',c3.SITES.mall.entX,c3.SITES.mall.entZ,2.8,'都会广场西门 · 破坏黄金防鼠展',true);
        if(!c3.hotelDone&&StoryRoutes.canVisit(c3.SITES.hotel))add('ch3_hotel','南湾酒店 F2 · 破坏高管庆功婚宴','南湾酒店东门进大堂 → 乘电梯上二楼 → 按 E 或拉屎扑倒三层婚礼蛋糕香槟塔',c3.SITES.hotel.entX,c3.SITES.hotel.entZ,2.8,'南湾酒店东门 · 破坏婚宴蛋糕塔',true);
      }else{
        arcTitle='第 3 章 · 劫持 12 米全城大屏';
        story=c3.directTower()?'已有多处会场被毁，中央广播塔总控台仍可直接进入。':'海湾新城接连出丑，潮湾保险却仍死霸着 12 米大屏滚动播放「绝对零鼠患」。东边中央广播塔东门进二楼新闻编辑部正是大屏的直播信号中枢！';
        add('ch3_tower','中央广播塔 F2 · 破坏 12 米大屏总控','中央广播塔东门进大堂 → 乘电梯上二楼 → 先踩复印机糊晕保安，再按 E 劫持导播台！',
          c3.SITES.tower.entX,c3.SITES.tower.entZ,2.9,'中央广播塔东门 · 劫持 12 米大屏',true);
      }
    }else if(c45&&c45.stage>=1&&c45.stage<4&&!s.revealed){
      if(c45.stage===1){
        ch=4;
        arcTitle='第 4 章 · 国际鼠害专家团反水';
        story=`八十万 12 米大屏已当众翻车，潮湾保险股价腰斩，首席拒赔官连夜高薪请来「国际专家团」赴镜湖文化区辟谣。从海湾中央站乘蓝线「中央线」1 站可达镜湖站（已完成 ${c45.ch4Count}/2 处）。`;
        if(c45.groundRoute())story='蓝线本局停运。沿地面前往镜湖文化区，在下列现场完成两处（已完成 '+c45.ch4Count+'/2）。';
        if(!c45.museumDone&&StoryRoutes.canVisit(c45.SITES.museum))add('ch4_museum','自然博物馆 F2 · 恐龙骨架鉴定会','自然博物馆二楼，推倒恐龙骨架逼专家改口',c45.SITES.museum.entX,c45.SITES.museum.entZ,2.8,'自然博物馆 F2');
        if(!c45.archiveDone&&StoryRoutes.canVisit(c45.SITES.archive))add('ch4_archive','市政档案馆 F2 · 曝光七年拒赔底档','市政档案馆二楼业务运营部，滑倒保安炸开绝密假档案柜',c45.SITES.archive.entX,c45.SITES.archive.entZ,2.8,'市政档案馆 F2');
        if(!c45.concertDone&&StoryRoutes.canVisit(c45.SITES.concert))add('ch4_concert','城市音乐厅 F2 · 塞爆交响乐低音大号','城市音乐厅二楼，往巨型低音大号里塞屎搅翻定心音乐会',c45.SITES.concert.entX,c45.SITES.concert.entZ,2.8,'城市音乐厅 F2');
      }else{
        ch=5;
        if(c45.groundRoute()){
          arcTitle='第 5 章 · 地面突围';
          story=c45.groundHint;
          add('ch5_metro','沿地面前往海湾中央站','从地面接近海湾中央站，前往北侧大屏',
            c45.CENTRAL_ST.x,c45.CENTRAL_ST.z,2.9,'海湾中央站 · 地面路线');
        }else{
          arcTitle='第 5 章 · 蓝线地铁甩猫突围';
          const toCentral=c45.stage>=3;
          story=toCentral
            ?'你已钻进蓝线「中央线」地铁！摆脱车厢里的追捕，坐 1 站就能回到海湾中央站地面。'
            :'镜湖文化区的专家全线反水，潮湾保险联合物业封锁了地面路口！听说镜湖站蓝线「中央线」地铁照常通车，可直达海湾中央站。';
          add('ch5_metro',
            toCentral?'乘蓝线至海湾中央站冲出地面':'钻进镜湖站乘蓝线地铁突围',
            toCentral?'蓝线「中央线」1 站直达海湾中央站，冲出闸机重返地面':'镜湖站入口（蓝线中央线）→ 坐 1 站回海湾中央站',
            toCentral?c45.CENTRAL_ST.x:c45.MIRROR_ST.x,toCentral?c45.CENTRAL_ST.z:c45.MIRROR_ST.z,2.9,
            toCentral?'海湾中央站':'镜湖站（蓝线）');
        }
      }
    }else if(s.pressOpen&&!s.revealed){
      ch=6;
      arcTitle='第 6 章 · 最终澄清发布会';
      const whoWait=s.facts.homeMess?'老宅房东也举着发霉地毯在台下讨要五十块清洗费':'台下苦主和记者正举着长枪短炮逼问赔偿';
      story=`全城退保潮彻底失控，潮湾保险被迫在海湾中央站北侧 12 米大屏下搭台召开最终澄清发布会，${whoWait}，首席拒赔官仍在台上咬死「绝无此鼠、坚持零赔付」。`;
      const p=typeof PressConference!=='undefined'&&PressConference.site?PressConference.site():null;
      if(p)add('ch6_press','冲上澄清发布会演讲台抢话筒','海湾中央站北侧 12 米大屏正下方舞台，突破红毯保镖按 E 正式亮相！',p.podiumX,p.podiumZ,2.6,'澄清发布会话筒');
    }else if(c78&&c78.activeStage===1){
      ch=7;
      arcTitle='第 7 章 · 东埠港冷链与海鲜霸权';
      const cnt=(c78.crabDone?1:0)+(c78.cryoDone?1:0)+(c78.hotelDone?1:0);
      story=`你在澄清发布会上那句「I AM SHITTY MOUSE.」已传遍全城！潮湾保险急忙把重心转往东埠港靠海鲜与冷链保单回血。可乘红线「海湾线」直达东埠港站（已完成 ${cnt}/2 处）。`;
      if(!c78.crabDone&&StoryRoutes.canVisit(c78.port.crab))add('ch7_crab','水产品冷库 F1 · 爆缸放生帝王蟹','红线「海湾线」→ 东埠港站，进水产品冷库一楼踹爆帝王蟹霸权水箱',970,554,2.4,'水产品冷库 F1');
      if(!c78.cryoDone&&StoryRoutes.canVisit(c78.port.cryo))add('ch7_cryo','冷链物流仓 F1 · 冰封全仓大漂移','东埠港冷链物流仓一楼，扳开零下 30℃ 主阀让保镖全员冰面漂移',1031,70,2.4,'冷链物流仓 F1');
      if(!c78.hotelDone&&StoryRoutes.canVisit(c78.port.hotel))add('ch7_hotel','东港大酒店 F2 · 万亿港务签约宴','进东港大酒店乘电梯上二楼，在万亿零鼠患合同上盖下鼠王大印',1045,63,2.4,'东港大酒店 F2');
    }else if(c78&&c78.activeStage===2){
      ch=8;
      if(!c78.wetlandDone){
        arcTitle='第 8 章 · 清岬湿地生态普查';
        story='东埠港接连失守，港股大跌，西装理赔员正满城追捕 SHITTY MOUSE。听说清岬湿地公园有一群生态科考老法师架着长焦寻访绝迹的「黄金水鼠」——可乘蓝线或绿线至青岬站。';
        add('ch8_wetland','前往清岬湿地观测点认证国宝','蓝线/绿线 → 青岬站，在观鸟长焦镜头前按 E 或拉屎获封国家一级保护水鼠',746,800,2.3,'清岬湿地观测点');
      }else if(!c78.theatreDone&&StoryRoutes.canVisit(c78.cape.theatre)){
        arcTitle='第 8 章 · 国家一级保护水鼠授勋';
        story='神反转！生态局已正式盖章你是全球仅存一只国家一级保护「黄金水鼠」，还反手罚了潮湾保险两千万！望潮剧院二楼正举办荣誉市民授勋大会，保安也已改为仪仗护卫。';
        add('ch8_theatre','望潮剧院 F2 · 登台领取荣誉金牌','望潮剧院二楼放映厅，仪仗护卫列队敬礼，按 E 或拉屎上台受勋',979,745,2.4,'望潮剧院 F2');
      }else{
        arcTitle='第 8 章 · 生态局 VS 潮湾保险直播对质';
        story='望潮剧院授勋礼刚刚落幕，气急败坏的潮湾保险副总正和生态局局长在隔壁灯塔酒店二楼港湾火锅开直播对质，两方已经快吵翻天了。';
        if(!c78.theatreDone)story='望潮剧院已毁。生态局与潮湾保险的对质宴仍在灯塔酒店二楼进行。';
        add('ch8_hotpot','灯塔酒店 F2 · 掀翻直播对质火锅宴','灯塔酒店二楼港湾火锅，按 E 或拉屎引爆生态局与保险副总直播互殴',1007,728,2.4,'灯塔酒店 F2');
      }
    }else if(c910&&c910.activeStage===1){
      ch=9;
      if(!c910.artDone&&StoryRoutes.canVisit(c910.sites.art)){
        arcTitle='第 9 章 · 白帆岛戒严与艺术馆';
        story='火锅宴直播互殴后，失控的潮湾保险副总自费雇来退役防暴坦克封锁白帆岛！可乘红线「海湾线」至白帆站，海风美术馆二楼正拍卖一幅 ¥500 万的纯白画布。';
        add('ch9_art','海风美术馆 F2 · 空白画布拍卖会','红线「海湾线」→ 白帆站，在海风美术馆二楼空白画布按 E 或拉屎留作',1266,316,2.6,'海风美术馆 F2');
      }else if(!c910.tankDone&&c910.tankReachable()){
        arcTitle='第 9 章 · 星岸中心防暴坦克';
        story='你在海风美术馆留下的《零赔付的凝视》已当场拍出八百万天价！潮湾保险雇来的 40 吨退役防暴坦克正停在星岸中心门前耀武扬威。';
        if(!c910.artDone){
          story='海风美术馆已毁，星岸中心二楼的导播室仍可切断直播。';
          const booth=c910.sites.starbank;
          add('ch9_tank','星岸中心 · 锁死直播','进入二楼导播室锁死直播',booth.entX,booth.entZ,2.8,'星岸中心导播室');
        }else{
          const choice=StoryRoutes.canVisit(c910.sites.starbank)?'（也可进 F2 导播室锁死直播）':'';
          add('ch9_tank','星岸中心 · 让防暴坦克原地漂移','在星岸中心门前坦克履带前拉屎或按 E'+choice,1197,327,2.8,'星岸中心坦克');
        }
      }else{
        arcTitle='第 9 章 · 终极董事会清算';
        story='防暴坦克踩屎大漂移已登上全球热搜第一！潮湾保险董事长与法务总监正躲在白帆之门二楼召开最后保命董事会，仍死守着「纯金零赔付巨印」。';
        if(!c910.tankDone)story='美术馆与导播室已毁，仍可直接进入白帆之门的董事会。';
        add('ch9_gate','白帆之门 F2 · 砸碎纯金零赔付巨印','进白帆之门乘电梯上二楼最终董事会，按 E 或拉屎砸碎巨印',1191,389,2.6,'白帆之门 F2');
      }
    }else if((c910&&c910.activeStage>=2)||s.chapter>=11){
      ch=10;
      arcTitle='第 10 章 · 三大终极禁地总攻';
      story=c910&&c910.boardDone
        ?'白帆之门董事会崩盘，纯金零赔付巨印已被砸碎！法务总监慌乱中喊漏了嘴：全城只剩帆影码头潮声号、白帆机场 T1 与东北角核电站三处终极禁地还在死守。'
        :'全城已拉响最高级别戒严，市民纷纷议论帆影码头潮声号、白帆机场 T1 与东北角核电站已全面进入战备状态。';
      add('ch10_marina','禁地 A · 帆影码头潮声号客轮','红线「海湾线」→ 帆影码头站，登船撞翻货箱偏转船舵（真结局 A）',1289.5,636,3.2,'帆影码头潮声号');
      if(StoryRoutes.flightPossible())add('ch10_airport','禁地 B · 白帆机场 T1 客机','红线「海湾线」→ 白帆机场站，收齐四张飞行笔记驾机冲天（真结局 B）',1370,574,3.2,'白帆机场 T1');
      if(!StoryRoutes.flightPossible())story='机场已无法起飞，仍可前往帆影码头或核电站。';
      add('ch10_plant','禁地 C · 东北角核电站红按钮','白帆北岛主路直冲东北角核电站，踩下红色终极按钮（真结局 C）',1472,143,3.2,'东北角核电站');
    }else{
      ch=Math.min(10,Math.max(1,s.chapter));
      arcTitle=`第 ${ch} 章 · 潮湾风暴进行中`;
      story='潮湾市的街巷暗流涌动，看看电视新闻或打开大地图追踪最新热点事件！';
    }

    return {chapter:ch,title:arcTitle,story,recap,quests,pinned:s.pinnedQuestId};
  }

  function questList(){
    return storyJournal().quests;
  }

  // 只撤销自己放置的目的地，途中玩家手动重标或改选短任务时保留新标记。
  function unpin(s){
    if(s.destination&&s.destination===CITYUI.getWaypoint())CITYUI.clearWaypoint();
    s.pinnedQuestId='';s.destination=null;
  }
  function pointTo(s,q){
    s.destination=CITYUI.setWaypoint(q.x,q.z,q.label);
  }
  function pinQuest(id){
    const s=sync(),same=s.pinnedQuestId===id;
    unpin(s);
    if(!id||same)return null;
    const q=questList().find(item=>item.id===id);
    if(!q)return null;
    s.pinnedQuestId=q.id;
    pointTo(s,q);
    return q;
  }
  function refreshPin(){
    const s=sync();
    if(!s.pinnedQuestId)return;
    const q=questList().find(item=>item.id===s.pinnedQuestId);
    if(!q){unpin(s);return;}
    const p=s.destination;
    if(p&&p===CITYUI.getWaypoint()&&q.label!==p.name)pointTo(s,q);
  }

  // 统一主线标点：若玩家在任务本锁定了某个主线任务，室外全城持续显示该锁定方向标记；未锁定时按近景感知距离自动显示/隐藏
  function activeMarker(){
    if(!G.running||G.over||G.inHole||G.inPipe)return null;
    const s=sync();
    if(s.interrupted)return null;
    // 1. 室内优先给出当前所在剧情楼层的电梯/目标标点
    if(G.inBuilding)return StoryKit.activeMarker();
    // 2. 室外若玩家在「主线任务」面板手动锁定了某个任务，全城无视距离持续锁定方向标点（完成后自动解锁）！
    if(s.pinnedQuestId&&G.floor===0){
      const q=questList().find(item=>item.id===s.pinnedQuestId);
      if(q){
        return {x:q.x,z:q.z,y:q.y||2.6,label:q.label,maxDist:9999,pinned:true,destroy:!!q.destroy};
      }
    }
    const marker=StoryKit.activeMarker();
    if(marker)return marker;
    if(G.floor!==0)return null;
    const opening=OpeningScene.activeMarker();
    if(opening)return opening;
    const inRail=BAYRAIL.active();
    if(s.pressOpen&&!s.revealed&&typeof PressConference!=='undefined'&&PressConference.site&&typeof rat!=='undefined'){
      const p=PressConference.site();
      const maxR=inRail?9999:((s.postMetroGuideUntil||0)>(G.t||0)?165:45);
      if(p&&(inRail||Math.hypot(p.podiumX-rat.x/T,p.podiumZ-rat.y/T)<=maxR))return {x:p.podiumX,z:p.podiumZ,y:2.6,label:'澄清发布会话筒',maxDist:maxR};
    }
    if(s.chapter===3&&s.facts.cbdAdBought&&!s.ch3AdFlipped&&typeof TideBoard!=='undefined'&&TideBoard.site&&typeof rat!=='undefined'){
      const b=TideBoard.site();
      const maxR=inRail?9999:((s.postMetroGuideUntil||0)>(G.t||0)?165:45);
      if(b&&(inRail||Math.hypot(b.watchX-rat.x/T,b.watchZ-rat.y/T)<=maxR))return {x:b.watchX,z:b.watchZ,y:3.6,label:'12米大屏',maxDist:maxR};
    }
    return null;
  }

  return {
    reset,sync,update,onAction,onDiscover,guideNpc,
    cbdAdBroadcast,claimMultiplier,pressDialogues,dirPhrase,dirTo,
    startCinema,cinemaSnapshot,mapNote,resolveEnding,isEarlyQuestGrace,activeMarker,
    storyJournal,questList,pinQuest,refreshPin,interrupt,
    openPressNow,pushNews,
    PRESS_MIN_LOSS,PRESS_MIN_SCANDALS,
    get state(){return sync();},
    get chapter(){return sync().chapter;},
    get revealed(){return sync().revealed;},
    get pressOpen(){return sync().pressOpen;},
    get protectedActive(){return sync().protectedActive;},
    get style(){return style();},
    CHAPTERS
  };
})();
