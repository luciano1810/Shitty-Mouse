function createChapter3CBD(services){
  'use strict';
  const {BAYRAIL,C3,CITYGAME,Chapter2Arcade,EventNPCs,Claims,R3,StoryKit,StoryRoutes,TideBoard,TideStory,UI3,npcMakeCrowd}=services;
  const {spawnUnified,disposeGroup,clearOwner}=StoryKit;
  const roomStage=StoryKit.indoor(buildIndoorLobby,buildIndoorF2);
  const T=TILE;
  const PI=Math.PI;

  const PLAZA={x:621.5,z:198.5};
  const ARCADE_ST=StoryRoutes.entrance('market'),central=StoryRoutes.trips.central;
  const CINEMA_OUT={x:356.0,z:97.5};
  const SITES={
    finance:{targetLevel:1,cbd:true,copier:'alternate',id:'bld-downtown-004',name:'铁港大厦',door:'北门',short:'铁港大厦北门 · 破坏路演台',obj:'投资者路演台 / 复印机',entX:582,entZ:138},
    mall:   {targetLevel:1,cbd:true,id:'bld-downtown-016',name:'都会广场',door:'西门',short:'都会广场西门 · 破坏黄金防鼠展',obj:'¥9,999 黄金防鼠盒展台',entX:684,entZ:175},
    hotel:  {targetLevel:1,cbd:true,id:'bld-downtown-006',name:'南湾酒店',door:'东门',short:'南湾酒店东门 · 破坏婚宴蛋糕塔',obj:'三层婚礼蛋糕与香槟塔',entX:673,entZ:112},
    tower:  {targetLevel:1,cbd:true,copier:'optional',id:'bld-downtown-010',name:'中央广播塔',door:'东门',short:'中央广播塔东门 · 劫持 12 米大屏',obj:'12米大屏导播总控台',entX:737,entZ:195}
  };

  // 0=未开启, 1=前往/正在大屏广场剪彩, 2=三大室内据点自由大闹(完成>=2处解锁广播塔), 3=中央广播塔劫持12米大屏, 4=第3章完结
  let activeStage=0;
  let ribbonDone=false,ribbonDoneAt=-99,metroEntered=false;
  let financeDone=false,mallDone=false,hotelDone=false,towerDone=false;
  let towerCopyDone=false; // 广播塔内两步法（踩复印机搅乱编辑部 / 劫持大屏总控台）

  // 室外大屏剪彩舞台 + 门外引导标牌
  let plazaRoot=null,plazaRibbon=null,plazaLed=null,plazaBuilt=false;
  let plazaNpcOwner=null,plazaActors=[];

  function cleanup(){
    disposeGroup(plazaRoot);
    plazaRoot=plazaRibbon=plazaLed=null;
    clearOwner(plazaNpcOwner);
    plazaNpcOwner=null;plazaActors=[];
    plazaBuilt=false;
    roomStage.clear();
  }

  function reset(){
    cleanup();
    activeStage=0;
    ribbonDone=false;ribbonDoneAt=-99;metroEntered=false;
    financeDone=mallDone=hotelDone=towerDone=false;
    towerCopyDone=false;
  }

  const stops={finance:SITES.finance,mall:SITES.mall,hotel:SITES.hotel};
  function financeTargets(){
    if(!StoryRoutes.mainReady(SITES.finance))return '按 E 踩爆复印机';
    return (StoryRoutes.copyReady(SITES.finance)?'踩复印机或':'')+'冲上路演台';
  }
  function directTower(){
    return (financeDone||StoryRoutes.canVisit(stops.finance))+
      (mallDone||StoryRoutes.canVisit(stops.mall))+(hotelDone||StoryRoutes.canVisit(stops.hotel))<2;
  }
  function indoorCount(){
    return (financeDone?1:0)+(mallDone?1:0)+(hotelDone?1:0);
  }

  function siteKeyOfBuilding(b){
    if(!b)return null;
    for(const k of Object.keys(SITES)){
      if(b.id===SITES[k].id||b.name===SITES[k].name)return k;
    }
    return null;
  }

  // ==================== Event 3-1: 12米大屏广场「八十万广告剪彩盛典」 ====================
  function ensurePlazaScene(){
    if(plazaBuilt)return;
    plazaBuilt=true;
    const site=TideBoard.site();
    const px=site?site.watchX:PLAZA.x;
    const pz=site?site.watchZ:PLAZA.z;
    PLAZA.x=px;PLAZA.z=pz;

    if(R3.scene){
      ({plazaRoot,plazaRibbon,plazaLed}=DowntownStage.plaza(px,pz,CITYGAME.groundYAt(px*T,pz*T)));
    }

    plazaNpcOwner={x:px*T,y:pz*T};
    const vp=spawnUnified(plazaNpcOwner,{
      indoor:false,baseKind:'commuter',look:'boss',name:'潮湾公关副总裁',
      x:px*T,y:(pz-0.45)*T,ang:PI/2,seed:3101,
      idleLines:[
        '八十万大屏正式亮屏！今晚我们在铁港大厦办路演、都会广场开快闪、南湾酒店办庆功婚宴！',
        '大屏总控就在东边中央广播塔二楼新闻部，绝对稳如泰山！'
      ]
    });
    if(vp){
      vp.post={x:px*T,y:(pz-0.45)*T,ang:PI/2,type:'queue',clock:0,duration:9999,_ch3:true};
      vp.bubble={txt:'八十万大屏亮屏剪彩！铁港路演、都会展台、南湾婚宴今晚全城同庆！',life:4.4,max:4.4};
      plazaActors.push(vp);
    }
    const crowdSpecs=[
      [-1.5,1.2,'reporter','commuter',3110],
      [-0.5,1.5,'reporter','walker',3111],
      [0.6,1.5,'worker','commuter',3112],
      [1.6,1.1,'shopper','shopper',3113]
    ];
    for(const [ox,oz,lk,bk,sd] of crowdSpecs){
      const n=spawnUnified(plazaNpcOwner,{
        indoor:false,baseKind:bk,look:lk,
        x:(px+ox)*T,y:(pz+oz)*T,ang:-PI/2,seed:sd
      });
      if(n){
        n.cameraman=lk==='reporter';
        n.post={x:(px+ox)*T,y:(pz+oz)*T,ang:-PI/2,type:'queue',clock:0,duration:9999,_ch3:true};
        plazaActors.push(n);
      }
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
    for(const a of plazaActors){
      if(!a||a.dead)continue;
      if(a.post&&a.post._ch3)a.post=null;
    }
    npcMakeCrowd(x,y,15*T,'cbdRibbon',0.9);
    if(plazaActors[0]&&!plazaActors[0].dead){
      const vp=plazaActors[0];
      vp.state='slip';vp.slipT=2.2;
      vp.bubble={txt:'剪彩绸带被大老鼠啃断了！！快护住铁港大厦路演、都会广场展台和南湾酒店婚宴！！',life:4.6,max:4.6};
    }
    for(let i=1;i<plazaActors.length;i++){
      const n=plazaActors[i];
      if(!n||n.dead)continue;
      n.cameraman=true;n.flash=1;
      n.bubble={txt:i%2?'八十万大屏剪彩当场翻车！！快拍下来！！':'听副总裁喊，铁港大厦、都会广场和南湾酒店二楼全有活动！',life:4.2,max:4.2};
    }
    Claims.record('satire','ch3Ribbon',{at:{x:PLAZA.x,z:PLAZA.z},asset:{quote:[14200,'八十万 12 米大屏剪彩红绸遭当众冲断']}});
    TideStory.onAction('streetChaos',x,y,0,{forcedWitness:true,camera:true});
    UI3.toast('剪彩礼炸锅！去铁港大厦、都会广场或南湾酒店二楼继续搅局，再端中央广播塔！','good',4.6);
    return true;
  }

  // ==================== 4 栋真实 CBD 室内据点构建（F1 迎宾引导 → F2 高能实景） ====================
  function buildIndoorLobby(siteKey,plan){
    const msgMap={
      finance:'潮湾保险「股价涨停投资者路演会」正在二楼投资研究部举行，请上二楼！',
      mall:'「¥9,999 防鼠黄金保险盒」快闪展就在二楼时装区，免费试吃香蕉榴莲！',
      hotel:'潮湾保险高管「零鼠患庆功婚宴」就在二楼铁板工坊，请上二楼吃喜宴！',
      tower:'12 米大屏直播导播总控台就在二楼新闻编辑部！外人免进，保安看紧楼层入口！'
    };
    StoryKit.lobby(roomStage,plan,{site:{siteKey},line:msgMap[siteKey],name:SITES[siteKey].name+'接待员',
      look:siteKey==='tower'?'reporter':'worker',seed:3200+siteKey.length*11});
  }

  function buildIndoorF2(siteKey,{x:mx,z:mz,subX,subZ}){
    const baseY=CITYGAME.floorBaseY();
    roomStage.state={siteKey,level:1,baseY,mainX:mx,mainZ:mz,subX,subZ};
    roomStage.owner={x:mx*T,y:mz*T};

    if(R3.scene){
      const alreadyDone=(siteKey==='finance'&&financeDone)||(siteKey==='mall'&&mallDone)||(siteKey==='hotel'&&hotelDone)||(siteKey==='tower'&&towerDone);
      Object.assign(roomStage,DowntownStage.room(roomStage.state,SITES[siteKey],alreadyDone));
    }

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
    }else if(siteKey==='tower'){
      const dir=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'大屏总导播',ai:'boss_lecture',x:mx*T,y:(mz-1.2)*T,ang:PI/2,seed:3601,idleLines:['保持八十万广告全屏输出！绝不能切错信号！'],disruptLines:['谁按的切播键！！全城 12 米大屏全变成鼠臀特写了！！']});
      if(dir)roomStage.actors.push(dir);
      for(let i=0;i<3;i++){
        const n=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'reporter',ai:'photographer',x:(mx-1.6+i*1.6)*T,y:(mz+1.4)*T,ang:-PI/2,seed:3610+i,idleLines:['编辑部正在全网控评，保住八十万大屏！'],disruptLines:['导播台被一只大老鼠踩爆了！！股价直接腰斩！！']});
        if(n)roomStage.actors.push(n);
      }
      for(let i=0;i<2;i++){
        const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'guard',look:'guard',name:'导播厅保安',ai:'story_guard',aggroR:13*T,x:(mx+(i?2.1:-2.1))*T,y:(mz+0.2)*T,ang:i?PI:0,seed:3620+i,disruptLines:['拦住它！！千万别让它踩上大屏导播台！！']});
        if(gd)roomStage.guards.push(gd);
      }
      if(StoryRoutes.copyReady(SITES[siteKey]))ItemStore.gift('banana',(subX+0.9)*T,subZ*T,0);
      ItemStore.gift('durian',(mx+1.6)*T,(mz+1.1)*T,0);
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
      if(!n||n.dead)continue;
      n.seatMix=0;n.cameraman=true;n.flash=1;
    }
    for(const gd of roomStage.guards){
      if(!gd||gd.dead)continue;
      if(gd.eventNpc)gd.eventNpc.ai='native';
      gd.state='slip';gd.slipT=2.0;
    }

    if(siteKey==='finance'&&!financeDone){
      financeDone=true;
      Claims.record('satire','ch3Finance',{at:{x:x/T,z:y/T},asset:{quote:[16800,'铁港大厦路演会遭复印机狂印百份鼠臀 K 线图']}});
      TideStory.onAction('copy',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='mall'&&!mallDone){
      mallDone=true;
      Claims.record('satire','ch3Mall',{at:{x:x/T,z:y/T},asset:{quote:[15400,'都会广场 ¥9,999 防鼠黄金盒快闪展当众翻车']}});
      TideStory.onAction('shopping',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='hotel'&&!hotelDone){
      hotelDone=true;
      Claims.record('satire','ch3Hotel',{at:{x:x/T,z:y/T},asset:{quote:[21000,'南湾酒店高管零鼠患庆功婚宴蛋糕塔当众崩塌']}});
      TideStory.onAction('wedding',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='tower'&&!towerDone){
      towerDone=true;
      activeStage=4;
      Claims.record('satire','ch3Tower',{at:{x:x/T,z:y/T},asset:{quote:[28000,'中央广播塔 12 米大屏总控台遭劫持 · 八十万洗地广告秒变鼠臀特写']}});
      TideStory.onAction('liveHijack',x,y,0,{forcedWitness:true,camera:true});
      TideStory.onAction('insSignFlip',x,y,0,{forcedWitness:true,camera:true});
      UI3.toast('八十万 12 米大屏全城翻车！！潮湾保险股价腰斩，已急聘专家团赶赴南边镜湖博物馆！','good',5.0);
      return true;
    }

    if(activeStage<3&&indoorCount()>=2){
      activeStage=3;
      UI3.toast('CBD 彻底炸锅！现在去东边中央广播塔二楼劫持 12 米大屏导播总控台！','good',4.6);
    }
    return true;
  }

  function triggerTowerCopier(){
    if(towerCopyDone||!roomStage.state||roomStage.state.siteKey!=='tower')return false;
    towerCopyDone=true;
    const x=roomStage.state.subX*T,y=roomStage.state.subZ*T;
    burst(x,y,20,'#fff6dc',175);
    AU.noise(AU.now(),0.18,1600,0.11,'bandpass');
    for(const gd of roomStage.guards){
      if(!gd||gd.dead)continue;
      gd.state='slip';gd.slipT=2.4;
      gd.bubble={txt:'哎哟满天飞的鼠臀头条糊眼睛了！！',life:3.2,max:3.2};
    }
    UI3.toast('复印机喷出满屋鼠臀头条糊晕了保安！趁现在冲上 12 米大屏导播总控台！','good',3.8);
    return true;
  }

  // ==================== [E] 交互分发 ====================
  function offer(){
    if((G.over||G.inHole))return null;
    if(activeStage<=0||activeStage>=4)return null;

    if(G.inBuilding&&roomStage.state&&roomStage.state.level>=1){
      const k=roomStage.state.siteKey;
      const mx=roomStage.state.mainX*T,mz=roomStage.state.mainZ*T,dm=Math.hypot(rat.x-mx,rat.y-mz);
      const {subX,subZ,copyReady}=roomStage.state;
      const ds=copyReady?Math.hypot(rat.x-subX*T,rat.y-subZ*T):Infinity;
      if(k==='finance'&&!financeDone){
        if(ds<=3.0*T)return {kind:'ch3Finance',copier:true,label:'踩爆复印机 · 狂印百份鼠臀 K 线图',name:'金融部复印机',x:subX*T,y:subZ*T,d:ds,anchor:{x:roomStage.state.subX,z:roomStage.state.subZ,base:roomStage.state.baseY+0.9,r:0.7,h:0.5}};
        if(roomStage.state.mainReady&&dm<=3.2*T)return {kind:'ch3Finance',label:'冲上路演台 · 搅翻涨停 PPT',name:'投资者路演台',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+0.9,r:0.8,h:0.5}};
      }
      if(k==='mall'&&!mallDone&&dm<=3.4*T){
        return {kind:'ch3Mall',label:'掀翻 ¥9,999 黄金防鼠盒展台',name:'奢华防鼠快闪展',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.0,r:0.9,h:0.5}};
      }
      if(k==='hotel'&&!hotelDone&&dm<=3.4*T){
        return {kind:'ch3Hotel',label:'扑倒三层婚礼蛋糕与香槟塔',name:'庆功婚宴蛋糕塔',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
      }
      if(k==='tower'&&!towerDone){
        if(!towerCopyDone&&ds<=3.0*T){
          return {kind:'ch3TowerCopy',label:'踩爆编辑部复印机 · 糊晕值班保安',name:'编辑部复印机',x:subX*T,y:subZ*T,d:ds,anchor:{x:roomStage.state.subX,z:roomStage.state.subZ,base:roomStage.state.baseY+0.9,r:0.7,h:0.5}};
        }
        if(dm<=3.4*T){
          return {kind:'ch3Tower',label:'踩下切播红键 · 劫持 12 米大屏直播！',name:'12米大屏导播总控台',x:mx,y:mz,d:dm,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.0,r:0.9,h:0.5}};
        }
      }
      return null;
    }

    if(!G.inBuilding&&G.floor===0&&plazaBuilt&&!ribbonDone){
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
    if(target.kind==='ch3TowerCopy')return triggerTowerCopier();
    if(target.kind==='ch3Tower')return completeIndoorSite('tower','use');
    return false;
  }

  function nextUnfinishedSite(){
    if(activeStage===1)return {x:PLAZA.x,z:PLAZA.z,y:3.6,label:'破坏：12米大屏剪彩台',destroy:true,site:null};
    if((activeStage===3||activeStage===2&&directTower())&&!towerDone)return {x:SITES.tower.entX,z:SITES.tower.entZ,y:2.9,label:SITES.tower.short,destroy:true,site:SITES.tower};
    if(activeStage===2){
      const rx=(rat.x/T);
      const rz=(rat.y/T);
      const cands=[];
      if(!financeDone&&StoryRoutes.canVisit(SITES.finance))cands.push(SITES.finance);
      if(!mallDone&&StoryRoutes.canVisit(SITES.mall))cands.push(SITES.mall);
      if(!hotelDone&&StoryRoutes.canVisit(SITES.hotel))cands.push(SITES.hotel);
      if(cands.length){
        cands.sort((a,b)=>Math.hypot(a.entX-rx,a.entZ-rz)-Math.hypot(b.entX-rx,b.entZ-rz));
        const pick=cands[0];
        return {x:pick.entX,z:pick.entZ,y:2.9,label:pick.short,destroy:true,site:pick};
      }
      return {x:SITES.tower.entX,z:SITES.tower.entZ,y:2.9,label:SITES.tower.short,destroy:true,site:SITES.tower};
    }
    return null;
  }

  function currentSpot(){
    if(activeStage<=0||activeStage>=4)return null;
    const t=nextUnfinishedSite();
    return t?[t.x,t.z,t.label]:null;
  }

  function activeMarker(){
    if((!G.running||G.over||G.inHole))return null;
    if(activeStage<=0||activeStage>=4)return null;
    if(G.inBuilding&&roomStage.state){
      const k=roomStage.state.siteKey;
      const done=(k==='finance'&&financeDone)||(k==='mall'&&mallDone)||(k==='hotel'&&hotelDone)||(k==='tower'&&towerDone);
      if(done)return null;
      if(roomStage.state.level===0)return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:1.8,label:`上二楼 · 破坏${SITES[k].obj}`};
      if(k==='tower'&&!towerCopyDone&&roomStage.state.copyReady){
        const dSub=Math.hypot(roomStage.state.subX-rat.x/T,roomStage.state.subZ-rat.y/T);
        const dMain=Math.hypot(roomStage.state.mainX-rat.x/T,roomStage.state.mainZ-rat.y/T);
        if(dSub<=dMain+2.5)return {x:roomStage.state.subX,z:roomStage.state.subZ,y:2.0,label:'破坏：编辑部复印机（糊晕保安）',destroy:true};
      }
      if(k==='finance'&&roomStage.state.copyReady){
        const dSub=Math.hypot(roomStage.state.subX-rat.x/T,roomStage.state.subZ-rat.y/T);
        const dMain=Math.hypot(roomStage.state.mainX-rat.x/T,roomStage.state.mainZ-rat.y/T);
        if(!roomStage.state.mainReady||dSub<dMain)return {x:roomStage.state.subX,z:roomStage.state.subZ,y:2.0,label:'破坏：金融部复印机',destroy:true};
      }
      const lbl=k==='finance'?'破坏：投资者路演台':k==='mall'?'破坏：¥9,999 黄金防鼠盒展台':k==='hotel'?'破坏：三层婚礼蛋糕香槟塔':'破坏：12米大屏导播总控台';
      return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:2.3,label:lbl,destroy:true};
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
      const done=(k==='finance'&&financeDone)||(k==='mall'&&mallDone)||(k==='hotel'&&hotelDone)||(k==='tower'&&towerDone);
      if(done){
        if(activeStage===2){
          const rem=2-indoorCount();
          const nxt=nextUnfinishedSite();
          return `${SITES[k].name}已破坏！离开大楼，还差 ${rem} 处 → 去【${nxt?.site?nxt.site.name+nxt.site.door:'下一处 CBD 目标'}】二楼继续破坏！`;
        }
        if(activeStage===3)return `${SITES[k].name}已破坏！离开大楼 → 去【中央广播塔东门】上二楼劫持 12 米大屏总控台！`;
        return '';
      }
      if(roomStage.state.level===0)return `${SITES[k].name}大堂 · 跟着标点上二楼，去破坏【${SITES[k].obj}】！`;
      if(k==='finance'&&!financeDone)return '铁港大厦 F2 · '+financeTargets()+'！';
      if(k==='mall'&&!mallDone)return '都会广场 F2 · 跟着红金准星掀翻【¥9,999 黄金防鼠盒展台】（按 E 或拉屎破坏）！';
      if(k==='hotel'&&!hotelDone)return '南湾酒店 F2 · 跟着红金准星扑倒【三层婚礼蛋糕与香槟塔】（按 E 或拉屎破坏）！';
      if(k==='tower'&&!towerDone){
        if(!roomStage.state.copyReady)return '中央广播塔 F2 · 直接冲上 12 米大屏导播总控台，按 E 劫持直播！';
        if(!towerCopyDone)return '中央广播塔 F2 · 先按 E 踩复印机糊晕保安，再冲向红金准星劫持 12 米大屏总控台！';
        return '保安被糊晕了！冲向红金准星【12米大屏导播总控台】，按 E 或拉屎劫持全城直播！';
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
        return `CBD 彻底炸锅！${dirTxt} ${distTxt} 进【中央广播塔东门】上二楼，劫持 12 米大屏导播总控台！`;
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

  function checkPoopTriggerAt(px,pz,rad,cb){
    if(!Array.isArray(G.poops))return false;
    for(const p of G.poops){
      if(!p||!p.fromRat)continue;
      if(Math.hypot(p.x-px,p.y-pz)<rad){cb();return true;}
    }
    return false;
  }

  function update(dt){
    // 严格因果解锁：完成星光影城首映或进入第 3 章后立刻无延迟启动 CBD 5 幕主线（绝不出现 11 秒 HUD 空白！）
    if(activeStage===0){
      const ch2Done=Chapter2Arcade.cinDone;
      const ch3Ready=ch2Done||((TideStory.chapter>=3||TideStory.state.facts.cbdAdBought));
      if(ch3Ready&&!(TideStory.state.ch3AdFlipped)){
        activeStage=1;
      }else{
        return;
      }
    }
    if(activeStage>=4)return;

    const now=G.t||0;
    // 1. 室外 12 米大屏剪彩舞台（靠近 120 格即构建）
    if((!G.inBuilding&&G.floor===0)){
      if(!plazaBuilt&&Math.hypot(rat.x/T-PLAZA.x,rat.y/T-PLAZA.z)<125)ensurePlazaScene();
      if(plazaRoot)plazaRoot.visible=true;
      if(plazaLed)plazaLed.visible=Math.sin(now*8)>0;
      if(plazaRibbon&&ribbonDone){
        const u=Math.min(1,(now-ribbonDoneAt)/0.35);
        plazaRibbon.scale.y=Math.max(0.05,1-u);
        plazaRibbon.position.y=-u*0.85;
        plazaRibbon.visible=u<0.95;
      }
      if(plazaBuilt&&!ribbonDone){
        checkPoopTriggerAt(PLAZA.x*T,PLAZA.z*T,3.2*T,()=>triggerPlazaRibbon('poop'));
      }
    }else if(plazaRoot){
      plazaRoot.visible=false;
    }

    // 2. 四栋真实 CBD 室内大楼动态接管（F1 接待引导 / F2 高能实景玩法）
    const sk=activeStage>=2&&siteKeyOfBuilding(G.inBuilding?.building);
    if(roomStage.sync(SITES[sk],sk)){
      // 在 F2 主场景直接拉屎/特种屎同样触发高能收尾！
      if(roomStage.state.level===1){
        const s=roomStage.state;
        s.mainReady=StoryRoutes.mainReady(SITES[sk]);
        s.copyReady=StoryRoutes.copyReady(SITES[sk]);
        if(roomStage.main)roomStage.main.visible=s.mainReady;
        if(roomStage.copier)roomStage.copier.visible=s.copyReady;
        const mx=s.mainX*T,mz=s.mainZ*T;
        if(sk==='finance'&&!financeDone&&s.mainReady)checkPoopTriggerAt(mx,mz,3.2*T,()=>completeIndoorSite('finance','poop'));
        else if(sk==='mall'&&!mallDone)checkPoopTriggerAt(mx,mz,3.2*T,()=>completeIndoorSite('mall','poop'));
        else if(sk==='hotel'&&!hotelDone)checkPoopTriggerAt(mx,mz,3.4*T,()=>completeIndoorSite('hotel','poop'));
        else if(sk==='tower'&&!towerDone)checkPoopTriggerAt(mx,mz,3.0*T,()=>completeIndoorSite('tower','poop'));
      }
      if(roomStage.ring&&roomStage.state){
        const skNow=roomStage.state.siteKey;
        const isDoneNow=(skNow==='finance'&&financeDone)||(skNow==='mall'&&mallDone)||(skNow==='hotel'&&hotelDone)||(skNow==='tower'&&towerDone);
        DowntownStage.mark(roomStage,isDoneNow,now);
      }
      if(roomStage.fx&&roomStage.fxAt>0)StoryProps.papers(roomStage.fx,now-roomStage.fxAt,roomStage.state);
    }
  }

  return {
    cleanup,reset,update,offer,use,tutorialPrompt,activeMarker,currentSpot,
    PLAZA,SITES,directTower,financeTargets,
    owns:b=>activeStage>0&&activeStage<4&&!!siteKeyOfBuilding(b),
    get stage(){return activeStage;},
    get plazaBuilt(){return plazaBuilt;},
    get ribbonDone(){return ribbonDone;},
    get financeDone(){return financeDone;},
    get mallDone(){return mallDone;},
    get hotelDone(){return hotelDone;},
    get towerDone(){return towerDone;},
    get indoorCount(){return indoorCount();},
    get indoorState(){return roomStage.state;}
  };
}
