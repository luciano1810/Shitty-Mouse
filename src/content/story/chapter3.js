function createChapter3CBD(services){
  'use strict';
  const {BAYRAIL,C3,Chapter2Arcade,EventNPCs,Claims,StoryKit,StoryRoutes,TideBoard,TideStory,UI3,npcMakeCrowd}=services;
  const {spawnUnified,hasPoopNear}=StoryKit;
  const roomStage=StoryKit.indoor(buildIndoorLobby,buildIndoorF2);
  const T=TILE;
  const PI=Math.PI;

  const PLAZA={x:621.5,z:198.5};
  const ARCADE_ST=StoryRoutes.entrance('market'),central=StoryRoutes.trips.central;
  const CINEMA_OUT={x:356.0,z:97.5};
  const SITES={
    finance:{targetLevel:1,dropRadius:3.2,cbd:true,copier:'alternate',id:'bld-downtown-004',name:'铁港大厦',door:'北门',short:'铁港大厦北门 · 破坏路演台',obj:'投资者路演台 / 复印机'},
    mall:   {targetLevel:1,dropRadius:3.2,cbd:true,id:'bld-downtown-016',name:'都会广场',door:'西门',short:'都会广场西门 · 破坏黄金防鼠展',obj:'¥9,999 黄金防鼠盒展台'},
    hotel:  {targetLevel:1,dropRadius:3.4,cbd:true,id:'bld-downtown-006',name:'南湾酒店',door:'东门',short:'南湾酒店东门 · 破坏婚宴蛋糕塔',obj:'三层婚礼蛋糕与香槟塔'},
    tower:  {targetLevel:1,dropRadius:3,cbd:true,copier:'optional',id:'bld-downtown-010',name:'中央电视塔',door:'东门',short:'中央电视塔东门 · 劫持 12 米大屏',obj:'12米大屏导播总控台'}
  };

  // 0=未开启, 1=前往/正在大屏广场剪彩, 2=三大室内据点自由大闹(完成>=2处解锁电视塔), 3=中央电视塔劫持12米大屏, 4=第3章完结
  let activeStage=0;
  let ribbonDone=false,ribbonDoneAt=-99,metroEntered=false;
  const venues=StoryVenue.progress(SITES);
  const {done:cleared}=venues;
  // 切播不依赖复印机。满屋飞纸只持续到保安起身，离开再回来也不能再踩一次。
  let towerCopyAt=null;
  const paperSeconds=2.4;

  // 室外大屏剪彩舞台 + 门外引导标牌
  const plaza=StoryKit.outdoor(PLAZA,DowntownStage.plaza,populatePlaza,125);

  function cleanup(){
    plaza.clear();
    roomStage.clear();
  }

  function reset(){
    cleanup();
    activeStage=0;
    ribbonDone=false;ribbonDoneAt=-99;metroEntered=false;
    venues.reset();
    towerCopyAt=null;
  }

  const stops={finance:SITES.finance,mall:SITES.mall,hotel:SITES.hotel};
  function financeTargets(){
    if(!StoryRoutes.mainReady(SITES.finance))return '按 E 踩爆复印机';
    return (StoryRoutes.copyReady(SITES.finance)?'踩复印机或':'')+'冲上路演台';
  }
  const directTower=()=>venues.count(stops,StoryRoutes.canVisit)<2;
  const indoorCount=()=>venues.count(stops);

  // ==================== Event 3-1: 12米大屏广场「八十万广告剪彩盛典」 ====================
  function populatePlaza(spawn){
    const {x:px,z:pz}=PLAZA;
    const vp=spawn({
      baseKind:'commuter',look:'boss',name:'潮湾公关副总裁',
      x:px*T,y:(pz-0.45)*T,ang:PI/2,seed:3101,
      idleLines:[
        '八十万大屏正式亮屏！今晚我们在铁港大厦办路演、都会广场开快闪、南湾酒店办庆功婚宴！',
        '大屏总控就在东边中央电视塔二楼新闻部，绝对稳如泰山！'
      ]
    });
    vp.post={x:px*T,y:(pz-0.45)*T,ang:PI/2,type:'queue',clock:0,duration:9999,_ch3:true};
    vp.bubble={txt:'八十万大屏亮屏剪彩！铁港路演、都会展台、南湾婚宴今晚全城同庆！',life:4.4,max:4.4};
    const crowdSpecs=[
      [-1.5,1.2,'reporter','commuter',3110],
      [-0.5,1.5,'reporter','walker',3111],
      [0.6,1.5,'worker','commuter',3112],
      [1.6,1.1,'shopper','shopper',3113]
    ];
    for(const [ox,oz,lk,bk,sd] of crowdSpecs){
      const n=spawn({
        baseKind:bk,look:lk,
        x:(px+ox)*T,y:(pz+oz)*T,ang:-PI/2,seed:sd
      });
      n.cameraman=lk==='reporter';
      n.post={x:(px+ox)*T,y:(pz+oz)*T,ang:-PI/2,type:'queue',clock:0,duration:9999,_ch3:true};
    }
    // 广场点心桌旁放免费香蕉/榴莲/辣椒，方便进广场直接开演！
    ItemStore.gift('durian',(px+1.6)*T,(pz+0.35)*T,0);
    ItemStore.gift('banana',(px-1.6)*T,(pz+0.35)*T,0);
    ItemStore.gift('chili',(px+0.8)*T,(pz+0.55)*T,0);
  }

  function triggerPlazaRibbon(via='use'){
    if(ribbonDone)return false;
    ribbonDone=true;ribbonDoneAt=G.t||0;
    if(activeStage<2)activeStage=2;
    const x=PLAZA.x*T,y=PLAZA.z*T;
    {
      burst(x,y,24,'#ffcb38',190);
      burst(x,y,16,'#ff4444',165);
    }
    AU.noise(AU.now(),0.20,1450,0.13,'lowpass');
    AU.tone(AU.now()+0.02,320,90,0.28,'triangle',0.09);
    C3.kick(0.22,0.16);
    const {actors}=plaza;
    for(const a of actors){
      if(!a.dead&&a.post?._ch3)a.post=null;
    }
    npcMakeCrowd(x,y,15*T,'cbdRibbon',0.9);
    if(!actors[0].dead){
      const vp=actors[0];
      beginHumanSlip(vp,2.2);
      vp.bubble={txt:'剪彩绸带被大老鼠啃断了！！快护住铁港大厦路演、都会广场展台和南湾酒店婚宴！！',life:4.6,max:4.6};
    }
    for(let i=1;i<actors.length;i++){
      const n=actors[i];
      if(n.dead)continue;
      n.cameraman=true;n.flash=1;
      n.bubble={txt:i%2?'八十万大屏剪彩当场翻车！！快拍下来！！':'听副总裁喊，铁港大厦、都会广场和南湾酒店二楼全有活动！',life:4.2,max:4.2};
    }
    Claims.record('satire','ch3Ribbon',{at:{x:PLAZA.x,z:PLAZA.z},asset:{quote:[14200,'八十万 12 米大屏剪彩红绸遭当众冲断']}});
    TideStory.onAction('streetChaos',x,y,0,{forcedWitness:true,camera:true});
    UI3.toast('剪彩礼炸锅！去铁港大厦、都会广场或南湾酒店二楼继续搅局，再端中央电视塔！','good',4.6);
    return true;
  }

  // ==================== 4 栋真实 CBD 室内据点构建（F1 迎宾引导 → F2 高能实景） ====================
  function buildIndoorLobby(siteKey,plan){
    const msgMap={
      finance:'潮湾保险「股价涨停投资者路演会」正在二楼投资研究部举行，请上二楼！',
      mall:'「¥9,999 防鼠黄金保险盒」快闪展就在二楼时装区，免费试吃香蕉榴莲！',
      hotel:'潮湾保险高管「零鼠患庆功婚宴」就在二楼铁板工坊，请上二楼吃喜宴！',
      tower:'12 米大屏由二楼西北角的导播室控制。保安正在值班，非工作人员请留步。'
    };
    // 门外已经能看到接待人员。白天由迎宾员引导，夜间交给巡视大堂的保安。
    let host;
    if(siteKey==='tower'){
      const staff=G.npcs.filter(n=>!n.dead&&!n.launched&&!n.burning&&n.state==='walk');
      host=staff.find(n=>n.storyGuide==='tower')||staff.find(n=>n.kind==='guard')||
        staff.find(n=>n.dailyRole==='host')||null;
      if(!host)UI3.toast(msgMap.tower,'info',4.4);
    }
    StoryKit.lobby(roomStage,plan,{site:{siteKey},line:msgMap[siteKey],name:SITES[siteKey].name+'接待员',
      host,seed:3200+siteKey.length*11});
  }

  // 预览与实际入住由 WorldManager 在同一份二楼名单上调用。只登记本局一次的现场演员和食物。
  function prepareRoom(plan){
    const site=SITES.tower;
    if(plan.buildingId!==site.id||plan.level!==site.targetLevel||activeStage<2||activeStage>=4||
      TideStory.state.interrupted||cleared.tower)return;
    roomStage.prepare(site,populateTower);
  }
  function populateTower(owner,{x:mx,z:mz,subX,subZ}){
    spawnUnified(owner,{indoor:true,baseKind:'commuter',look:'boss',name:'大屏总导播',
      ai:'boss_lecture',x:mx*T,y:(mz-1.62)*T,ang:PI/2,seed:3601,
      idleLines:['保持八十万广告全屏输出！绝不能切错信号！'],
      disruptLines:['谁按的切播键！！全城 12 米大屏全变成鼠臀特写了！！']});
    // 摄影记者在西廊和南侧采编区采访。导播、主播和编辑仍由楼层的日常排班管理。
    const {x0,y0,w,d}=G.inBuilding.building;
    const reporters=[[-5.35,-2.25],[-6.72,1.33],[4.12,4.86]];
    for(const [i,[dx,dz]] of reporters.entries()){
      spawnUnified(owner,{indoor:true,baseKind:'commuter',look:'reporter',kindName:'摄影记者',
        ai:'photographer',x:(x0+w/2+dx)*T,y:(y0+d/2+dz)*T,ang:-PI/2,seed:3610+i,
        idleLines:['编辑部正在全网控评，保住八十万大屏！'],
        disruptLines:['导播台被一只大老鼠踩爆了！！股价直接腰斩！！']});
    }
    const posts=[[subX,subZ-1.52],[subX+.19,subZ+3.17]];
    for(const [i,[x,z]] of posts.entries()){
      spawnUnified(owner,{indoor:true,baseKind:'guard',look:'guard',name:'导播厅保安',
        ai:'story_guard',tag:'indoor',aggroR:13*T,x:x*T,y:z*T,ang:i?PI:0,seed:3620+i,
        disruptLines:['拦住它！！千万别让它踩上大屏导播台！！']});
    }
    if(StoryKit.equipmentIntact(SITES.tower,'copier'))ItemStore.gift('banana',(subX-1.04)*T,subZ*T,0);
    ItemStore.gift('durian',(mx+1.6)*T,(mz+1.85)*T,0);
  }

  function buildIndoorF2(siteKey){
    // 电视塔的总控台与复印机是房间的常设设备，不再叠放临时展台。
    if(siteKey==='tower'){
      roomStage.prepare(SITES.tower,populateTower);
      roomStage.mount({siteKey});
      return;
    }
    const {x:mx,z:mz,subX,subZ}=roomStage.mount({siteKey},
      state=>DowntownStage.room(state,SITES[siteKey],cleared[siteKey]));

    // 只剩复印机仍能完成路演时，不再给失去支撑的展台补人、补货。
    if(!StoryRoutes.mainReady(SITES[siteKey]))return;
    if(siteKey==='finance'){
      const host=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'首席分析师',ai:'boss_lecture',x:mx*T,y:(mz-0.5)*T,ang:PI/2,seed:3301,idleLines:['看这根涨停线！潮湾保险零鼠患稳赚不赔！'],disruptLines:['复印机怎么喷出满屋鼠臀 K 线图！！快停机！！']});
      if(host)roomStage.actors.push(host);
      for(let i=0;i<4;i++){
        const n=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:i%2?'worker':'sales',ai:'seated_victim',seated:true,x:(mx-1.6+i*1.05)*T,y:(mz+1.3)*T,ang:-PI/2,seed:3310+i,idleLines:['买买买！满仓潮湾保险！'],disruptLines:['天哪鼠臀 K 线跌停了！！快抛售！！']});
        if(n)roomStage.actors.push(n);
      }
      const g1=spawnUnified(roomStage.owner,{indoor:true,baseKind:'guard',look:'guard',name:'路演保安',ai:'story_guard',aggroR:11*T,x:(mx+2.1)*T,y:(mz+0.6)*T,ang:PI,seed:3320,disruptLines:['抓住那只大老鼠！！别让它碰复印机和路演屏！！']});
      if(g1)roomStage.guards.push(g1);
      ItemStore.gift('durian',(mx+1.2)*T,(mz+0.4)*T,0);
      if(StoryRoutes.copyReady(SITES[siteKey]))ItemStore.gift('chili',(subX+1.0)*T,subZ*T,0);
    }else if(siteKey==='mall'){
      for(let i=0;i<4;i++){
        const n=spawnUnified(roomStage.owner,{indoor:true,baseKind:'shopper',look:i%2?'shopper':'elder',ai:'queue_mob',x:(mx-1.6+i*1.05)*T,y:(mz+1.2)*T,ang:-PI/2,seed:3410+i,idleLines:['九千九买个防鼠黄金盒，真管用吗？'],disruptLines:['防鼠盒里都能钻出大老鼠？！退钱！！']});
        if(n)roomStage.actors.push(n);
      }
      for(let i=0;i<2;i++){
        const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'guard',look:'guard',name:'快闪展保安',ai:'story_guard',aggroR:12*T,x:(mx+(i?2.2:-2.2))*T,y:(mz+0.3)*T,ang:i?PI:0,seed:3420+i,disruptLines:['站住！！这盒值九千九！！']});
        if(gd)roomStage.guards.push(gd);
      }
      ItemStore.gift('banana',(mx-1.4)*T,(mz+0.4)*T,0);
      ItemStore.gift('durian',(mx+1.4)*T,(mz+0.4)*T,0);
      ItemStore.gift('soda',mx*T,(mz+1.9)*T,0);
    }else if(siteKey==='hotel'){
      const groom=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'groom',name:'保险高管新郎',ai:'boss_lecture',x:(mx-0.5)*T,y:(mz-1.0)*T,ang:PI/2,seed:3501,idleLines:['感谢各位来宾！我司连续七年零鼠患，今日双喜临门！'],disruptLines:['我的三层婚礼蛋糕！！我的西装全糊了！！']});
      const bride=spawnUnified(roomStage.owner,{indoor:true,baseKind:'walker',look:'bride',name:'新娘',ai:'queue_mob',x:(mx+0.6)*T,y:(mz-1.0)*T,ang:PI/2,seed:3502,idleLines:['亲爱的，你确定这里绝对没有老鼠吧？'],disruptLines:['啊！！大老鼠跳进蛋糕里了！！我不结了！！']});
      if(groom)roomStage.actors.push(groom);
      if(bride)roomStage.actors.push(bride);
      for(let i=0;i<4;i++){
        const n=spawnUnified(roomStage.owner,{indoor:true,baseKind:'shopper',look:i%2?'shopper':'worker',ai:'seated_victim',seated:true,x:(mx-1.8+i*1.2)*T,y:(mz+1.3)*T,ang:-PI/2,seed:3510+i,idleLines:['这喜宴菜色不错，来点辣椒！'],disruptLines:['新郎一头栽进蛋糕塔里了！！快发同城群！！']});
        if(n)roomStage.actors.push(n);
      }
      ItemStore.gift('chili',(mx+1.5)*T,(mz-0.2)*T,0);
      ItemStore.gift('durian',(mx-1.5)*T,(mz-0.2)*T,0);
      ItemStore.gift('cheese',mx*T,(mz+0.6)*T,0);
    }
  }

  function completeIndoorSite(siteKey,via='use'){
    if(!roomStage.state)return false;
    const s=roomStage.state;
    const alternate=siteKey==='finance'&&(!s.mainReady||via==='copy');
    const x=(alternate?s.subX:s.mainX)*T,y=(alternate?s.subZ:s.mainZ)*T;
    roomStage.fxAt=G.t||0;
    burst(x,y,26,'#ffe46b',190);
    AU.noise(AU.now(),0.24,1350,0.13,'lowpass');
    AU.tone(AU.now()+0.02,240,76,0.32,'triangle',0.10);
    C3.kick(0.24,0.18);
    if(roomStage.owner)EventNPCs.disrupt(roomStage.owner,via);
    for(const n of roomStage.actors){
      if(!n||n.dead||!G.npcs.includes(n))continue;
      n.seatMix=0;n.cameraman=true;n.flash=1;
    }
    for(const gd of roomStage.guards){
      if(!gd||gd.dead||!G.npcs.includes(gd))continue;
      if(gd.eventNpc)gd.eventNpc.ai='native';
      beginHumanSlip(gd,2.0);
    }

    if(siteKey==='finance'&&!cleared.finance){
      cleared.finance=true;
      Claims.record('satire','ch3Finance',{at:{x:x/T,z:y/T},asset:{quote:[16800,'铁港大厦路演会遭复印机狂印百份鼠臀 K 线图']}});
      TideStory.onAction('copy',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='mall'&&!cleared.mall){
      cleared.mall=true;
      Claims.record('satire','ch3Mall',{at:{x:x/T,z:y/T},asset:{quote:[15400,'都会广场 ¥9,999 防鼠黄金盒快闪展当众翻车']}});
      TideStory.onAction('shopping',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='hotel'&&!cleared.hotel){
      cleared.hotel=true;
      Claims.record('satire','ch3Hotel',{at:{x:x/T,z:y/T},asset:{quote:[21000,'南湾酒店高管零鼠患庆功婚宴蛋糕塔当众崩塌']}});
      TideStory.onAction('wedding',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='tower'&&!cleared.tower){
      cleared.tower=true;
      activeStage=4;
      // 值班主播沿用本人的座位和反应，不再生成另一对主持人。
      const anchors=G.npcs.filter(n=>n.post?.task==='broadcast'&&n.seatMix>.6&&
        !n.dead&&!n.launched&&!n.burning&&n.state==='walk');
      const speaker=anchors.find(n=>n.activity==='explain')||anchors[0];
      if(speaker)EventNPCs.speak(speaker,'画面切错了！导播，快切回来！',3,'panic');
      for(const n of anchors)StoryKit.witness(n,roomStage.owner);
      Claims.record('satire','ch3Tower',{at:{x:x/T,z:y/T},asset:{quote:[28000,'中央电视塔 12 米大屏总控台遭劫持 · 八十万洗地广告秒变鼠臀特写']}});
      TideStory.onAction('liveHijack',x,y,0,{forcedWitness:true,camera:true});
      TideStory.onAction('insSignFlip',x,y,0,{forcedWitness:true,camera:true});
      UI3.toast('八十万 12 米大屏全城翻车！！潮湾保险股价腰斩，专家团正赶往镜湖的潮湾自然博物馆！','good',5.0);
      return true;
    }

    if(activeStage<3&&indoorCount()>=2){
      activeStage=3;
      UI3.toast('CBD 彻底炸锅！现在去东边中央电视塔二楼劫持 12 米大屏导播总控台！','good',4.6);
    }
    return true;
  }

  function triggerTowerCopier(){
    if(towerCopyAt!==null||cleared.tower||roomStage.state?.siteKey!=='tower'||!roomStage.state.copyReady)return false;
    towerCopyAt=G.t;
    const x=roomStage.state.subX*T,y=roomStage.state.subZ*T;
    burst(x,y,20,'#fff6dc',175);
    AU.noise(AU.now(),0.18,1600,0.11,'bandpass');
    for(const gd of roomStage.guards){
      if(!gd||gd.dead||!G.npcs.includes(gd))continue;
      beginHumanSlip(gd,paperSeconds);
      EventNPCs.speak(gd,'哎哟满天飞的鼠臀头条糊眼睛了！！',3.2,'panic');
    }
    UI3.toast('复印机喷出满屋鼠臀头条糊晕了保安！趁现在冲上 12 米大屏导播总控台！','good',3.8);
    return true;
  }

  // ==================== [E] 交互分发 ====================
  function offer(){
    if(G.over||G.inHole||G.inBuilding?.riding)return null;
    if(activeStage<=0||activeStage>=4)return null;

    if(G.inBuilding&&roomStage.state&&roomStage.state.level>=1&&
      G.inBuilding.id===roomStage.site.id&&G.inBuilding.level===roomStage.state.level){
      const k=roomStage.state.siteKey;
      const mx=roomStage.state.mainX*T,mz=roomStage.state.mainZ*T,dm=Math.hypot(rat.x-mx,rat.y-mz);
      const {subX,subZ,copyReady}=roomStage.state;
      const ds=copyReady?Math.hypot(rat.x-subX*T,rat.y-subZ*T):Infinity;
      if(k==='finance'&&!cleared.finance){
        if(ds<=3.0*T)return {kind:'ch3Finance',copier:true,label:'踩爆复印机 · 狂印百份鼠臀 K 线图',name:'金融部复印机',x:subX*T,y:subZ*T,d:ds,anchor:{x:roomStage.state.subX,z:roomStage.state.subZ,base:roomStage.state.baseY+0.9,r:0.7,h:0.5}};
        if(roomStage.state.mainReady&&dm<=3.2*T)return {kind:'ch3Finance',label:'冲上路演台 · 搅翻涨停 PPT',name:'投资者路演台',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+0.9,r:0.8,h:0.5}};
      }
      if(k==='mall'&&!cleared.mall&&dm<=3.4*T){
        return {kind:'ch3Mall',label:'掀翻 ¥9,999 黄金防鼠盒展台',name:'奢华防鼠快闪展',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.0,r:0.9,h:0.5}};
      }
      if(k==='hotel'&&!cleared.hotel&&dm<=3.4*T){
        return {kind:'ch3Hotel',label:'扑倒三层婚礼蛋糕与香槟塔',name:'庆功婚宴蛋糕塔',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
      }
      if(k==='tower'&&!cleared.tower){
        if(towerCopyAt===null&&ds<dm&&ds<=3.0*T&&StoryKit.equipmentInSight(SITES.tower,'copier',subX*T,subZ*T,1.28)){
          return {kind:'ch3TowerCopy',label:'踩爆编辑部复印机 · 糊晕值班保安',name:'编辑部复印机',x:subX*T,y:subZ*T,d:ds,anchor:{x:subX,z:subZ,base:roomStage.state.baseY+1.1,r:0.52,h:0.27}};
        }
        if(roomStage.state.mainReady&&dm<=3.4*T&&StoryKit.equipmentInSight(SITES.tower,'main',mx,mz,1.175)){
          return {kind:'ch3Tower',label:'踩下切播红键 · 劫持 12 米大屏直播！',name:'12米大屏导播总控台',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.075,r:0.22,h:0.2}};
        }
      }
      return null;
    }

    if(!G.inBuilding&&G.floor===0&&plaza.owner&&!ribbonDone){
      const px=PLAZA.x*T,pz=PLAZA.z*T,d=Math.hypot(rat.x-px,rat.y-pz);
      if(d<=3.4*T){
        return {kind:'ch3Ribbon',label:'冲断八十万大屏剪彩红绸',name:'大屏剪彩台',x:px,y:pz,d,anchor:{x:PLAZA.x,z:PLAZA.z,base:1.0,r:0.9,h:0.6}};
      }
    }
    return null;
  }

  function use(target){
    if(!target)return false;
    if(target.kind==='ch3Ribbon')return triggerPlazaRibbon('use');
    if(target.kind==='ch3Finance')return completeIndoorSite('finance',target.copier?'copy':'use');
    if(target.kind==='ch3Mall')return completeIndoorSite('mall','use');
    if(target.kind==='ch3Hotel')return completeIndoorSite('hotel','use');
    if(target.kind==='ch3TowerCopy'||target.kind==='ch3Tower'){
      if(offer()?.kind!==target.kind)return false;
      return target.kind==='ch3TowerCopy'?triggerTowerCopier():completeIndoorSite('tower','use');
    }
    return false;
  }

  function nextUnfinishedSite(){
    if(activeStage===1)return {x:PLAZA.x,z:PLAZA.z,y:3.6,label:'破坏：12米大屏剪彩台',destroy:true,site:null};
    if((activeStage===3||activeStage===2&&directTower())&&!cleared.tower)return {x:SITES.tower.entrance.x,z:SITES.tower.entrance.y,y:2.9,label:SITES.tower.short,destroy:true,site:SITES.tower};
    if(activeStage===2){
      const rx=(rat.x/T);
      const rz=(rat.y/T);
      const cands=[];
      if(!cleared.finance&&StoryRoutes.canVisit(SITES.finance))cands.push(SITES.finance);
      if(!cleared.mall&&StoryRoutes.canVisit(SITES.mall))cands.push(SITES.mall);
      if(!cleared.hotel&&StoryRoutes.canVisit(SITES.hotel))cands.push(SITES.hotel);
      if(cands.length){
        cands.sort((a,b)=>Math.hypot(a.entrance.x-rx,a.entrance.y-rz)-Math.hypot(b.entrance.x-rx,b.entrance.y-rz));
        const pick=cands[0];
        return {x:pick.entrance.x,z:pick.entrance.y,y:2.9,label:pick.short,destroy:true,site:pick};
      }
      return {x:SITES.tower.entrance.x,z:SITES.tower.entrance.y,y:2.9,label:SITES.tower.short,destroy:true,site:SITES.tower};
    }
    return null;
  }

  function currentSpot(){
    if(activeStage<=0||activeStage>=4)return null;
    return StoryVenue.spot(nextUnfinishedSite());
  }

  function activeMarker(){
    if((!G.running||G.over||G.inHole))return null;
    if(activeStage<=0||activeStage>=4)return null;
    if(G.inBuilding&&roomStage.state){
      const k=roomStage.state.siteKey;
      if(cleared[k])return null;
      if(roomStage.state.level===0)return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:1.8,label:`上二楼 · 破坏${SITES[k].obj}`};
      const {copyReady,mainReady,subX,subZ,mainX,mainZ}=roomStage.state;
      if(copyReady&&(k==='finance'||k==='tower'&&towerCopyAt===null)){
        const dSub=Math.hypot(subX-rat.x/T,subZ-rat.y/T);
        const dMain=Math.hypot(mainX-rat.x/T,mainZ-rat.y/T);
        if(!mainReady||dSub<dMain){
          const label=k==='tower'?'破坏：编辑部复印机（糊晕保安）':'破坏：金融部复印机';
          return {x:subX,z:subZ,y:2.0,label,destroy:true};
        }
      }
      const lbl=k==='finance'?'破坏：投资者路演台':k==='mall'?'破坏：¥9,999 黄金防鼠盒展台':k==='hotel'?'破坏：三层婚礼蛋糕香槟塔':'破坏：12米大屏导播总控台';
      return {x:mainX,z:mainZ,y:2.3,label:lbl,destroy:true};
    }
    const inRail=BAYRAIL.active();
    const t=nextUnfinishedSite();
    // 一进地铁，任务标点立刻切到海湾新城接下来要破坏的建筑/目标（不再指向刚进来的骑楼站！）
    if(inRail){
      metroEntered=true;
      return t?{...t,maxDist:9999}:null;
    }
    if(G.inBuilding||G.floor!==0)return null;
    const rx=rat.x/T,rz=rat.y/T;
    // 海湾新城 CBD 几栋核心写字楼间距 70~120m，放宽同片区可视半径至 185m 确保出门不丢标点（离开 CBD 仍自动隐藏）
    const maxR=185;
    if(t&&Math.hypot(t.x-rx,t.z-rz)<=maxR)return {...t,maxDist:maxR};
    // 只在能从骑楼站出发时显示进站方向，已进站后直接指向下一目标。
    const postCinema=(Chapter2Arcade.cinDone||Chapter2Arcade.movieSeen);
    if(activeStage===1&&postCinema&&!metroEntered&&Math.hypot(ARCADE_ST.x-rx,ARCADE_ST.z-rz)<=185&&central.usable){
      return {...ARCADE_ST,y:2.9,label:'骑楼站 · '+central.brief,maxDist:185};
    }
    return null;
  }

  function tutorialPrompt(){
    if((!G.running||G.over||G.inHole))return '';
    if(activeStage<=0||activeStage>=4)return '';
    if(BAYRAIL.active()){
      if(activeStage===1)return central.aboard+'，直奔北侧 12 米大屏八十万剪彩台！';
      return '';
    }
    if(G.inBuilding&&roomStage.state){
      const k=roomStage.state.siteKey;
      if(cleared[k]){
        if(activeStage===2){
          const rem=2-indoorCount();
          const nxt=nextUnfinishedSite();
          return `${SITES[k].name}已破坏！离开大楼，还差 ${rem} 处 → 去【${nxt?.site?nxt.site.name+nxt.site.door:'下一处 CBD 目标'}】二楼继续破坏！`;
        }
        if(activeStage===3)return `${SITES[k].name}已破坏！离开大楼 → 去【中央电视塔东门】上二楼劫持 12 米大屏总控台！`;
        return '';
      }
      if(roomStage.state.level===0)return `${SITES[k].name}大堂 · 跟着标点上二楼，去破坏【${SITES[k].obj}】！`;
      if(k==='finance'&&!cleared.finance)return '铁港大厦 F2 · '+financeTargets()+'！';
      if(k==='mall'&&!cleared.mall)return '都会广场 F2 · 跟着红金准星掀翻【¥9,999 黄金防鼠盒展台】（按 E 或拉屎破坏）！';
      if(k==='hotel'&&!cleared.hotel)return '南湾酒店 F2 · 跟着红金准星扑倒【三层婚礼蛋糕与香槟塔】（按 E 或拉屎破坏）！';
      if(k==='tower'&&!cleared.tower){
        if(towerCopyAt===null&&roomStage.state.copyReady)return '中央电视塔 F2 · 去西北侧导播室按 E 切播，也可以先踩复印机糊晕保安！';
        return '中央电视塔 F2 · 到西北侧导播室，靠近总控台的红键按 E 或拉屎，劫持全城直播！';
      }
      return '';
    }
    if(G.inBuilding||G.floor!==0)return '';
    const rx=rat.x/T,rz=rat.y/T;
    const t=nextUnfinishedSite();
    const dTarget=t?Math.hypot(t.x-rx,t.z-rz):9999;
    if(t&&dTarget<=185){
      const dirTxt=TideStory.dirPhrase(t.x,t.z);
      const distTxt=Math.max(1,Math.round(dTarget))+'m';
      if(activeStage===1){
        return dTarget<=35
          ?'12 米大屏下正办八十万剪彩礼 · 跟着红金准星按 E 冲断红绸或空投搅翻现场！'
          :`${dirTxt} ${distTxt} · 直奔【12米大屏剪彩台】，按 E 冲断红绸破坏剪彩！`;
      }
      if(activeStage===2&&!directTower()){
        const rem=Math.max(1,2-indoorCount());
        const sn=t.site?`${t.site.name}${t.site.door}`:t.label;
        const ob=t.site?t.site.obj:'目标展台';
        return `CBD 破坏进度 ${indoorCount()}/2（还差 ${rem} 处）· ${dirTxt} ${distTxt} 进【${sn}】上二楼破坏${ob}！`;
      }
      if(activeStage===3||activeStage===2){
        return `CBD 彻底炸锅！${dirTxt} ${distTxt} 进【中央电视塔东门】上二楼，劫持 12 米大屏导播总控台！`;
      }
    }
    // 刚在星光影城看完电影/投出巨鼠剪影出门后，立刻在 HUD 提示接下来的 CBD 任务与地铁乘车路线！
    const postCinema=(Chapter2Arcade.cinDone||Chapter2Arcade.movieSeen);
    if(activeStage===1&&postCinema){
      const dSt=Math.hypot(ARCADE_ST.x-rx,ARCADE_ST.z-rz);
      const dCin=Math.hypot(CINEMA_OUT.x-rx,CINEMA_OUT.z-rz);
      if(dSt<=55)return central.text+'，砸掉 12 米大屏八十万剪彩！';
      if(dCin<=220||dSt<=220)return central.text+'，砸掉 12 米大屏八十万剪彩！（按 J 可锁定标记）';
    }
    return '';
  }

  function update(dt){
    // 严格因果解锁：完成星光影城首映或进入第 3 章后立刻无延迟启动 CBD 5 幕主线（绝不出现 11 秒 HUD 空白！）
    if(activeStage===0){
      const ch2Done=Chapter2Arcade.cinDone;
      const ch3Ready=ch2Done||((TideStory.chapter>=3||TideStory.state.facts.cbdAdBought));
      if(ch3Ready&&!(TideStory.state.ch3AdFlipped)){
        activeStage=1;
        const site=TideBoard.site();
        if(site){PLAZA.x=site.watchX;PLAZA.z=site.watchZ;}
      }else{
        return;
      }
    }
    if(activeStage>=4){
      if(plaza.owner)plaza.clear();
      const room=G.inBuilding;
      // 上下楼仍能从梯口回望刚刚的直播现场。先撤除任务，离塔后再清场。
      if(room?.building.id!==SITES.tower.id)roomStage.clear();
      else if(roomStage.key&&room.level!==SITES.tower.targetLevel)roomStage.sync(null);
      return;
    }

    const now=G.t;
    if(plaza.sync()){
      const {led,ribbon}=plaza.view||{};
      if(led)led.visible=Math.sin(now*8)>0;
      if(ribbon&&ribbonDone){
        const u=Math.min(1,(now-ribbonDoneAt)/0.35);
        ribbon.scale.y=Math.max(0.05,1-u);
        ribbon.position.y=-u*0.85;
        ribbon.visible=u<0.95;
      }
      if(!ribbonDone&&hasPoopNear(PLAZA.x,PLAZA.z,3.2))triggerPlazaRibbon('poop');
    }

    // 2. 四栋真实 CBD 室内大楼动态接管（F1 接待引导 / F2 高能实景玩法）
    const sk=activeStage>=2&&venues.keyOf(G.inBuilding?.building);
    if(roomStage.sync(SITES[sk],sk)){
      // 在 F2 主场景直接拉屎/特种屎同样触发高能收尾！
      if(roomStage.state.level===1){
        const s=roomStage.state;
        s.mainReady=StoryRoutes.mainReady(SITES[sk]);
        s.copyReady=StoryRoutes.copyReady(SITES[sk]);
        if(roomStage.main)roomStage.main.visible=s.mainReady;
        if(roomStage.copier)roomStage.copier.visible=s.copyReady;
        if(!cleared[sk]&&s.mainReady&&hasPoopNear(s.mainX,s.mainZ,SITES[sk].dropRadius))completeIndoorSite(sk,'poop');
      }
      if(roomStage.ring)DowntownStage.mark(roomStage,cleared[sk],now);
      if(roomStage.fx&&roomStage.fxAt>0)StoryProps.papers(roomStage.fx,now-roomStage.fxAt);
    }
  }

  return {
    cleanup,reset,update,offer,use,prepareRoom,tutorialPrompt,activeMarker,currentSpot,
    PLAZA,SITES,directTower,financeTargets,
    owns:b=>activeStage>0&&activeStage<4&&!!venues.keyOf(b),
    get stage(){return activeStage;},
    get plazaBuilt(){return !!plaza.owner;},
    get ribbonDone(){return ribbonDone;},
    get financeDone(){return cleared.finance;},
    get mallDone(){return cleared.mall;},
    get hotelDone(){return cleared.hotel;},
    get towerDone(){return cleared.tower||!!TideStory.state.ch3AdFlipped;},
    get towerCopyDone(){return towerCopyAt!==null;},
    get towerPaper(){return towerCopyAt!==null&&G.t-towerCopyAt<paperSeconds;},
    get indoorCount(){return indoorCount();},
    get indoorState(){return roomStage.state;}
  };
}
