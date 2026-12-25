function createChapter78PortCape(services){
  'use strict';
  const {BAYRAIL,C3,CITYGAME,Claims,R3,StoryKit,StoryRoutes,TideStory,UI3}=services;
  const {spawnUnified,disposeGroup,clearOwner,hasPoopNear}=StoryKit;
  const roomStage=StoryKit.indoor(buildLobby,buildEventFloor);
  const T=TILE;
  const PI=Math.PI;

  const CH7_SITES={
    crab:  {id:'bld-waterfront-161',name:'水产品冷库',short:'水产品冷库 F1 帝王蟹缸',entX:970,entZ:554,targetLevel:0},
    cryo:  {id:'bld-waterfront-160',name:'冷链物流仓',short:'冷链物流仓 F1 零下主阀',entX:1031,entZ:70,targetLevel:0},
    hotel: {id:'bld-waterfront-012',name:'东港大酒店',short:'东港大酒店 F2 签约晚宴',entX:1045,entZ:63,targetLevel:1}
  };
  const WETLAND={x:746,z:800,name:'清岬湿地公园 · 观鸟观测点'};
  const CH8_SITES={
    theatre:{id:'bld-cape-strand-261',name:'望潮剧院',short:'望潮剧院 F2 保护动物授勋',entX:979,entZ:745,targetLevel:1},
    hotpot: {id:'bld-cape-strand-258',name:'灯塔酒店',short:'灯塔酒店 F2 对质火锅宴',entX:1007,entZ:728,targetLevel:1}
  };

  // 0=未开启, 1=第7章东埠港(完成>=2处即开第8章), 2=第8章清岬岛(湿地→望潮剧院→灯塔酒店), 3=完结(开第9章)
  let activeStage=0;
  let crabDone=false,cryoDone=false,hotelDone=false;
  let wetlandDone=false,theatreDone=false,hotpotDone=false;

  let wetlandBuilt=false,wetlandGroup=null,wetlandOwner=null,wetlandActors=[],wetlandTalkAt=0,wetlandTalkIdx=0;

  function cleanupWetland(){
    disposeGroup(wetlandGroup);wetlandGroup=null;
    clearOwner(wetlandOwner);wetlandOwner=null;
    wetlandActors=[];wetlandBuilt=false;
  }
  function cleanup(){
    roomStage.clear();
    cleanupWetland();
  }
  function reset(){
    cleanup();
    activeStage=0;
    crabDone=cryoDone=hotelDone=false;
    wetlandDone=theatreDone=hotpotDone=false;
    wetlandTalkAt=0;wetlandTalkIdx=0;
  }

  function ch7Count(){return (crabDone?1:0)+(cryoDone?1:0)+(hotelDone?1:0);}
  function siteInfoOf(b){
    if(!b)return null;
    for(const k of Object.keys(CH7_SITES))if(b.id===CH7_SITES[k].id||b.name===CH7_SITES[k].name)return {ch:7,key:k,site:CH7_SITES[k]};
    for(const k of Object.keys(CH8_SITES))if(b.id===CH8_SITES[k].id||b.name===CH8_SITES[k].name)return {ch:8,key:k,site:CH8_SITES[k]};
    return null;
  }

  // ===== 第 8 章 8-1：室外清岬湿地公园观鸟观测点 =====
  function ensureWetland(){
    if(wetlandBuilt)return;
    const gy=(CITYGAME.groundYAt(WETLAND.x*T,WETLAND.z*T)||0);
    if(R3.scene)wetlandGroup=CoastStage.wetland(WETLAND,gy);
    wetlandOwner={x:WETLAND.x*T,y:WETLAND.z*T};
    const spots=[[-1.9,1.8],[-0.6,2.1],[0.7,2.1],[1.9,1.8]];
    for(let i=0;i<spots.length;i++){
      const [ox,oz]=spots[i];
      const ang=Math.atan2(-oz,-ox);
      const ph=spawnUnified(wetlandOwner,{
        indoor:false,baseKind:'walker',look:'photographer',name:i===0?'生态科考队队长':'湿地观鸟大爷',
        ai:'photographer',x:(WETLAND.x+ox)*T,y:(WETLAND.z+oz)*T,ang,seed:8100+i,
        idleLines:['快调焦！听说清岬湿地惊现百年难遇的黄金水鼠！','只要拍清正脸就能立刻上报为国家一级保护动物！']
      });
      if(ph)wetlandActors.push(ph);
    }
    ItemStore.gift('banana',(WETLAND.x-1.2)*T,(WETLAND.z+0.2)*T,0);
    wetlandBuilt=true;
  }

  function triggerWetland(){
    if(wetlandDone)return false;
    wetlandDone=true;
    burst(WETLAND.x*T,WETLAND.z*T,24,'#ffd84a',170);
    C3.kick(0.24,0.18);
    for(let i=0;i<wetlandActors.length;i++){
      const a=wetlandActors[i];
      if(!a||a.dead)continue;
      a.flash=1;
      a.bubble={txt:i===0?'天呐！！真是国家一级保护「黄金水鼠」！！立刻护送它去望潮剧院授勋！！':'拍到了！！谁敢动这只国宝鼠就是违法！！',life:4.8,max:4.8};
    }
    Claims.record('satire','protectedRat',{at:{x:WETLAND.x,z:WETLAND.z},asset:{quote:[24000,'冒充国家一级保护「黄金水鼠」通过生态鉴定']}});
    {
      TideStory.state.protectedActive=true;
      TideStory.onAction('protectedRat',WETLAND.x*T,WETLAND.z*T,0,{camera:true});
      TideStory.pushNews('生态局特讯：全城通缉鼠获评国家一级保护「黄金水鼠」！','请市民立即礼让！望潮剧院二楼紧急举办荣誉市民授勋表彰大会，保安已改为仪仗护卫！',6.8);
    }
    UI3.toast(StoryRoutes.canVisit(CH8_SITES.theatre)?'你现在是国家一级保护「黄金水鼠」了！快去望潮剧院二楼领奖！':'你已获保护，前往灯塔酒店二楼。','good',4.8);
    return true;
  }

  // ===== 室内楼层搭建（Ch7 三栋 + Ch8 两栋） =====
  function buildLobby(info,plan){
    const s=info.site;
    const msg=info.key==='hotel'?'东港大酒店二楼正在举办「万亿港务零鼠患签约晚宴」，快上二楼！'
      :info.key==='theatre'?'尊敬的国宝「黄金水鼠」驾到！荣誉授勋表彰大会在二楼放映厅，请乘电梯！'
      :'生态局和潮湾保险正在二楼港湾火锅直播对质吵翻天了，快上二楼！';
    StoryKit.lobby(roomStage,plan,{site:{ch:info.ch,key:info.key},line:msg,name:s.name+'迎宾员',seed:7100+info.key.length*11});
  }

  function buildEventFloor(info,c,lvl){
    const baseY=CITYGAME.floorBaseY();
    const mx=c.x,mz=c.z;
    roomStage.state={ch:info.ch,key:info.key,level:lvl,baseY,mainX:mx,mainZ:mz};
    roomStage.owner={x:mx*T,y:mz*T};

    if(R3.scene)Object.assign(roomStage,CoastStage.room(info.key,roomStage.state));

    // 统一 EventNPCs 角色
    if(info.key==='crab'){
      for(let i=0;i<2;i++){
        const f=spawnUnified(roomStage.owner,{indoor:true,baseKind:'walker',look:'worker',name:'冷库海鲜技师',ai:'pitchman',x:(mx+(i===0?-1.5:1.5))*T,y:(mz+1.35)*T,ang:-PI/2,seed:7201+i,idleLines:['这批帝王蟹每只标价八千，潮湾保险承保零损！','冷库恒温全自动，绝无鼠患！']});
        if(f)roomStage.actors.push(f);
      }
      const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'guard',name:'冷库巡检保镖',ai:'story_guard',x:(mx+2.2)*T,y:(mz+0.4)*T,ang:PI,seed:7209,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'SHITTY MOUSE 摸进冷库了！守住帝王蟹水箱！！',idleLines:['严防老鼠靠近帝王蟹水箱！']});
      if(gd){roomStage.actors.push(gd);roomStage.guards.push(gd);}
      ItemStore.gift('fish',(mx-2.0)*T,(mz+0.6)*T,0);
    }else if(info.key==='cryo'){
      for(let i=0;i<2;i++){
        const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'guard',name:'冷链保镖',ai:'story_guard',x:(mx+(i===0?-1.9:1.9))*T,y:(mz+1.1)*T,ang:PI/2,seed:7301+i,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'不许那只老鼠碰零下30℃主阀！！',idleLines:['守住冷链主阀，绝不能泄压结冰！']});
        if(gd){roomStage.actors.push(gd);roomStage.guards.push(gd);}
      }
    }else if(info.key==='hotel'){
      const boss=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'港务总裁',ai:'boss_lecture',x:mx*T,y:(mz-1.15)*T,ang:PI/2,seed:7401,idleLines:['各位东埠港股东，今天签署万亿零鼠患战略协议！','只要这页合同签完，全港保费翻倍！']});
      if(boss)roomStage.actors.push(boss);
      for(let i=0;i<4;i++){
        const sx=mx-1.6+i*1.05;
        const v=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:i%2?'sales':'shopper',name:'签约代表',ai:'seated_victim',x:sx*T,y:(mz+1.45)*T,ang:-PI/2,seed:7410+i,idleLines:['拍手！万亿大单落笔！','东埠港绝对安全！']});
        if(v)roomStage.actors.push(v);
      }
      const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'guard',name:'宴会保镖',ai:'story_guard',x:(mx+2.1)*T,y:(mz+0.2)*T,ang:PI,seed:7420,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'拦住它！别让它踩上万亿合同！！',idleLines:['严格保护签约长桌！']});
      if(gd){roomStage.actors.push(gd);roomStage.guards.push(gd);}
    }else if(info.key==='theatre'){
      const dir=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'生态局局长',ai:'boss_lecture',x:mx*T,y:(mz-0.95)*T,ang:PI/2,seed:8201,idleLines:['热烈欢迎国家一级保护「黄金水鼠」驾临望潮剧院！','快请国宝上台领取金牌勋章！']});
      if(dir)roomStage.actors.push(dir);
      // 2 名改为友善仪仗队的护卫（绝对不追咬主角！）
      for(let i=0;i<2;i++){
        const fg=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'guard',name:'仪仗护卫',ai:'pitchman',x:(mx+(i===0?-2.2:2.2))*T,y:(mz+1.1)*T,ang:i===0?0:PI,seed:8205+i,idleLines:['立正敬礼！恭迎国家一级保护黄金水鼠登台！','谁敢抓国宝我们直接拷走！']});
        if(fg)roomStage.actors.push(fg);
      }
      for(let i=0;i<5;i++){
        const v=spawnUnified(roomStage.owner,{indoor:true,baseKind:'walker',look:i%2?'photographer':'shopper',name:'欢呼市民',ai:'seated_victim',x:(mx-2.0+i*1.0)*T,y:(mz+2.3)*T,ang:-PI/2,seed:8210+i,idleLines:['黄金水鼠好可爱！！','快看！它走上颁奖台了！！']});
        if(v)roomStage.actors.push(v);
      }
    }else if(info.key==='hotpot'){
      const eco=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'生态局局长',ai:'boss_lecture',x:(mx-1.35)*T,y:(mz-0.7)*T,ang:0,seed:8301,idleLines:['潮湾保险听好了！这是国家一级保护黄金水鼠，谁敢抓它就是违法！']});
      const ins=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'sales',name:'潮湾保险副总',ai:'boss_lecture',x:(mx+1.35)*T,y:(mz-0.7)*T,ang:PI,seed:8302,idleLines:['荒谬！它赔掉我们几十万，绝不是什么保护动物！']});
      if(eco)roomStage.actors.push(eco);
      if(ins)roomStage.actors.push(ins);
      for(let i=0;i<4;i++){
        const rp=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'reporter',name:'直播记者',ai:'photographer',x:(mx-1.5+i*1.0)*T,y:(mz+1.65)*T,ang:-PI/2,seed:8310+i,idleLines:['全网直播中！两方快打起来了！','等等！主角本鼠亲自上火锅桌了！！']});
        if(rp)roomStage.actors.push(rp);
      }
    }
  }

  function releaseGuards(msg){
    for(const g of roomStage.guards){
      if(!g||g.dead)continue;
      if(g.eventNpc)g.eventNpc.ai='native';
      g.state='slip';g.slipT=2.8;
      g.bubble={txt:msg,life:3.8,max:3.8};
    }
  }

  function completeCh7Site(key){
    const mx=roomStage.state?roomStage.state.mainX:CH7_SITES[key].entX;
    const mz=roomStage.state?roomStage.state.mainZ:CH7_SITES[key].entZ;
    roomStage.fxAt=G.t||0;
    burst(mx*T,mz*T,24,key==='cryo'?'#99eeff':'#ffaa33',170);
    C3.kick(0.24,0.18);
    if(key==='crab'){
      crabDone=true;
      releaseGuards('帝王蟹全跑出来夹我裤腿了！！救命！！');
      Claims.record('satire','fishTankBreak',{at:{x:mx,z:mz},asset:{quote:[26000,'东埠港帝王蟹霸权水箱连环爆缸']}});
      TideStory.onAction('fishTankBreak',mx*T,mz*T,0,{});
      UI3.toast('帝王蟹水箱爆缸！几十只八千元帝王蟹满地横行！','good',4.0);
    }else if(key==='cryo'){
      cryoDone=true;
      releaseGuards('零下30度结冰了！站不住脚全漂移了！！');
      Claims.record('satire','cryoFreeze',{at:{x:mx,z:mz},asset:{quote:[28000,'东埠港冷链主阀泄压全仓冰面漂移']}});
      TideStory.onAction('cryoFreeze',mx*T,mz*T,0,{});
      UI3.toast('冷链主阀泄压！整个仓库结成溜冰场！','good',4.0);
    }else if(key==='hotel'){
      hotelDone=true;
      releaseGuards('万亿港务合同被盖了鼠王大印！！完了！！');
      Claims.record('satire','crabAuction',{at:{x:mx,z:mz},asset:{quote:[32000,'东港大酒店万亿港务合同遭鼠王签字作废']}});
      TideStory.onAction('crabAuction',mx*T,mz*T,0,{});
      UI3.toast('万亿港务签约合同被盖上鼠王大印，全场沸腾！','good',4.2);
    }
    for(const a of roomStage.actors){
      if(!a||a.dead||roomStage.guards.includes(a))continue;
      a.state='slip';a.slipT=2.2;
      a.bubble={txt:key==='crab'?'帝王蟹全跑啦！！':'SHITTY MOUSE 连东埠港也拿下了！！',life:3.6,max:3.6};
    }
    if(ch7Count()>=2&&activeStage<2){
      activeStage=2;
      TideStory.state.chapter=Math.max(TideStory.state.chapter,8);
      TideStory.pushNews('第 8 章 · 清岬湿地惊现绝迹「黄金水鼠」？',StoryRoutes.trips.cape.text+'，前往湿地公园观鸟观测点，借生态认证摇身变国宝！',7.4);
    }
    return true;
  }

  function completeCh8Indoor(key){
    const mx=roomStage.state?roomStage.state.mainX:CH8_SITES[key].entX;
    const mz=roomStage.state?roomStage.state.mainZ:CH8_SITES[key].entZ;
    roomStage.fxAt=G.t||0;
    burst(mx*T,mz*T,24,key==='theatre'?'#ffd84a':'#ff4422',175);
    C3.kick(0.24,0.18);
    if(key==='theatre'){
      theatreDone=true;
      Claims.record('satire','birdMasters',{at:{x:mx,z:mz},asset:{quote:[30000,'望潮剧院国宝「黄金水鼠」授勋礼现场拉屎留念']}});
      TideStory.onAction('birdMasters',mx*T,mz*T,0,{});
      for(const a of roomStage.actors){
        if(!a||a.dead)continue;
        a.bubble={txt:'快鼓掌！国宝鼠在金牌上留下了神圣印记！！快去灯塔酒店对质宴！',life:4.2,max:4.2};
      }
      UI3.toast('授勋礼圆满封神！生态局和潮湾保险正在隔壁灯塔酒店 F2 直播对质！','good',4.5);
    }else if(key==='hotpot'){
      hotpotDone=true;
      activeStage=3;
      Claims.record('satire','hotpotSpill',{at:{x:mx,z:mz},asset:{quote:[34000,'灯塔酒店生态局与潮湾保险直播对质火锅宴互殴']}});
      {
        TideStory.onAction('hotpotSpill',mx*T,mz*T,0,{});
        TideStory.state.chapter=Math.max(TideStory.state.chapter,9);
        TideStory.pushNews('第 9 章 · 潮湾保险雇退役防暴坦克封锁白帆岛！',StoryRoutes.trips.sail.text+'，突破封锁，闯进白帆之门董事会！',7.8);
      }
      for(const a of roomStage.actors){
        if(!a||a.dead)continue;
        a.state='slip';a.slipT=2.4;
        a.bubble={txt:a.name==='潮湾保险副总'?'忍无可忍！我自费雇退役防暴坦克去白帆岛清场！！':'直播全拍下来了！保险副总把火锅扣局长头上了！！',life:4.6,max:4.6};
      }
      UI3.toast('直播互殴引爆全城！'+StoryRoutes.trips.sail.text+'！','good',5.0);
    }
    return true;
  }

  function offer(){
    if(((activeStage<1||activeStage>=3)||G.over||G.inHole))return null;
    // 室外湿地公园观测点（8-1）
    if(activeStage===2&&!wetlandDone&&!G.inBuilding&&G.floor===0&&wetlandBuilt){
      const d=Math.hypot(rat.x-WETLAND.x*T,rat.y-WETLAND.z*T);
      if(d<=3.8*T){
        return {kind:'ch8Wetland',label:'摆拍冒充一级保护「黄金水鼠」',name:WETLAND.name,x:WETLAND.x*T,y:WETLAND.z*T,d,anchor:{x:WETLAND.x,z:WETLAND.z,base:1.1,r:0.9,h:0.8}};
      }
    }
    if(!G.inBuilding||!roomStage.state)return null;
    const st=roomStage.state;
    const info=siteInfoOf(G.inBuilding.building||G.inBuilding);
    if(!info||st.level!==info.site.targetLevel)return null;
    const done=(st.key==='crab'&&crabDone)||(st.key==='cryo'&&cryoDone)||(st.key==='hotel'&&hotelDone)||(st.key==='theatre'&&theatreDone)||(st.key==='hotpot'&&hotpotDone);
    if(done)return null;
    const d=Math.hypot(rat.x-st.mainX*T,rat.y-st.mainZ*T);
    if(d>3.6*T)return null;
    const map={
      crab:   {kind:'ch7Crab',    label:'踹爆帝王蟹霸权水箱'},
      cryo:   {kind:'ch7Cryo',    label:'扳开零下30℃冷链主阀'},
      hotel:  {kind:'ch7Contract',label:'在万亿港务合同盖鼠王大印'},
      theatre:{kind:'ch8Award',   label:'登台领取「黄金水鼠」金牌'},
      hotpot: {kind:'ch8Hotpot',  label:'掀翻直播对质红油火锅'}
    };
    const m=map[st.key];
    return {kind:m.kind,label:m.label,name:info.site.name,x:st.mainX*T,y:st.mainZ*T,d,anchor:{x:st.mainX,z:st.mainZ,base:st.baseY+1.1,r:0.8,h:0.6}};
  }

  function use(target){
    if(!target)return false;
    if(target.kind==='ch8Wetland')return triggerWetland();
    if(target.kind==='ch7Crab')return completeCh7Site('crab');
    if(target.kind==='ch7Cryo')return completeCh7Site('cryo');
    if(target.kind==='ch7Contract')return completeCh7Site('hotel');
    if(target.kind==='ch8Award')return completeCh8Indoor('theatre');
    if(target.kind==='ch8Hotpot')return completeCh8Indoor('hotpot');
    return false;
  }

  function nextCh7Site(){
    if(!crabDone&&StoryRoutes.canVisit(CH7_SITES.crab))return CH7_SITES.crab;
    if(!cryoDone&&StoryRoutes.canVisit(CH7_SITES.cryo))return CH7_SITES.cryo;
    if(!hotelDone&&StoryRoutes.canVisit(CH7_SITES.hotel))return CH7_SITES.hotel;
    return null;
  }

  function outdoorTarget(){
    if(activeStage===1){
      const s=nextCh7Site();
      return s?{x:s.entX,z:s.entZ,y:2.4,label:s.short}:null;
    }
    if(activeStage===2){
      if(!wetlandDone)return {x:WETLAND.x,z:WETLAND.z,y:2.3,label:'清岬湿地·国宝观测点'};
      if(!theatreDone&&StoryRoutes.canVisit(CH8_SITES.theatre))return {x:CH8_SITES.theatre.entX,z:CH8_SITES.theatre.entZ,y:2.4,label:CH8_SITES.theatre.short};
      if(!hotpotDone)return {x:CH8_SITES.hotpot.entX,z:CH8_SITES.hotpot.entZ,y:2.4,label:CH8_SITES.hotpot.short};
    }
    return null;
  }

  function activeMarker(){
    if(activeStage<1||activeStage>=3)return null;
    if(G.inBuilding&&roomStage.state){
      const info=siteInfoOf(G.inBuilding.building||G.inBuilding);
      if(info){
        const done=(info.key==='crab'&&crabDone)||(info.key==='cryo'&&cryoDone)||(info.key==='hotel'&&hotelDone)||(info.key==='theatre'&&theatreDone)||(info.key==='hotpot'&&hotpotDone);
        if(!done){
          if(roomStage.state.level!==info.site.targetLevel)return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:roomStage.state.baseY+1.6,label:'上二楼'};
          return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:roomStage.state.baseY+1.9,label:'破坏：'+info.site.short,destroy:true};
        }
      }
      return null;
    }
    const inRail=BAYRAIL.active();
    const t=outdoorTarget();
    if(inRail)return t?{...t,maxDist:9999,destroy:true}:null;
    if(G.floor!==0)return null;
    const maxR=165;
    if(!t||Math.hypot(t.x-rat.x/T,t.z-rat.y/T)>maxR)return null;
    return {...t,maxDist:maxR,destroy:true};
  }

  function currentSpot(){
    const t=outdoorTarget();
    if(!t)return null;
    return [t.x,t.z,t.label];
  }

  function tutorialPrompt(){
    if(activeStage<1||activeStage>=3)return '';
    if(activeStage===1){
      const s=roomStage.state?CH7_SITES[roomStage.state.key]:nextCh7Site();
      if(!s)return '';
      if(roomStage.state){
        if(roomStage.state.level!==s.targetLevel)return '前往二楼：'+s.short;
        return '靠近目标按 E 或拉屎引爆：'+s.short+'（'+ch7Count()+'/2）';
      }
      if(G.inBuilding||G.floor!==0||Math.hypot(s.entX-rat.x/T,s.entZ-rat.y/T)>45)return '';
      return '靠近入口进入 '+s.short+'（'+ch7Count()+'/2）';
    }
    if(activeStage===2){
      if(G.inBuilding&&roomStage.state&&siteInfoOf(G.inBuilding.building||G.inBuilding)){
        const info=siteInfoOf(G.inBuilding.building||G.inBuilding);
        if(roomStage.state.level!==info.site.targetLevel)return '上二楼：'+info.site.short;
        if(info.key==='theatre'&&!theatreDone)return '望潮剧院 F2：按 E 或拉屎登台领取「黄金水鼠」金牌！';
        if(info.key==='hotpot'&&!hotpotDone)return '灯塔酒店 F2：按 E 或拉屎掀翻生态局与潮湾保险的直播对质宴！';
        return '';
      }
      if(G.inBuilding||G.floor!==0)return '';
      const t=outdoorTarget();
      if(!t||Math.hypot(t.x-rat.x/T,t.z-rat.y/T)>45)return '';
      if(!wetlandDone)return '清岬湿地公园观鸟镜头前按 E 或拉屎，认证国家一级保护水鼠！';
      if(!theatreDone&&StoryRoutes.canVisit(CH8_SITES.theatre))return '已获评国宝「黄金水鼠」！仪仗保安护送：进望潮剧院 F2 按 E 或拉屎登台授勋！';
      if(!hotpotDone)return '进灯塔酒店 F2 港湾火锅：按 E 或拉屎掀翻生态局与潮湾保险的直播对质宴！';
    }
    return '';
  }

  function update(dt){
    // 严格因果门禁：只有在第 6 章喊出「I AM SHITTY MOUSE.」（TideStory.revealed === true）后才激活第 7 章！
    if(activeStage===0&&TideStory.revealed){
      activeStage=1;
      if(TideStory.state.chapter<7)TideStory.state.chapter=7;
    }
    if(activeStage<1||activeStage>=3){
      if(roomStage.root||wetlandBuilt)cleanup();
      return;
    }

    // 第 8 章室外湿地公园观测点管理
    if((activeStage===2&&!G.inBuilding&&G.floor===0)){
      const dw=Math.hypot(rat.x/T-WETLAND.x,rat.y/T-WETLAND.z);
      if(dw<120&&!wetlandBuilt)ensureWetland();
      if(wetlandBuilt){
        if(wetlandGroup)wetlandGroup.visible=true;
        if(!wetlandDone){
          if(hasPoopNear(WETLAND.x,WETLAND.z,3.8))triggerWetland();
          const now=G.t||0;
          if(dw<30&&now>=wetlandTalkAt){
            wetlandTalkAt=now+4.2;
            const a=wetlandActors[wetlandTalkIdx++%Math.max(1,wetlandActors.length)];
            if(a&&!a.dead)a.bubble={txt:wetlandTalkIdx%2?'长焦镜头架好了！快看湿地里是不是绝迹的黄金水鼠！':'拍到它就是国家一级保护动物，谁都不敢抓它！',life:3.2,max:3.2};
          }
        }
      }
    }else if(wetlandGroup){
      wetlandGroup.visible=false;
    }

    // 室内建筑同步
    const bObj=G.inBuilding?(G.inBuilding.building||G.inBuilding):null;
    const info=bObj?siteInfoOf(bObj):null;
    const validForStage=info&&((activeStage===1&&info.ch===7)||(activeStage===2&&info.ch===8&&wetlandDone));
    if(!roomStage.sync(validForStage&&info.site,info))return;

    // 拉屎也可自动引爆当前室内节点
    if(roomStage.state.level===info.site.targetLevel){
      const done=(info.key==='crab'&&crabDone)||(info.key==='cryo'&&cryoDone)||(info.key==='hotel'&&hotelDone)||(info.key==='theatre'&&theatreDone)||(info.key==='hotpot'&&hotpotDone);
      if(!done&&hasPoopNear(roomStage.state.mainX,roomStage.state.mainZ,3.4)){
        if(info.ch===7)completeCh7Site(info.key);
        else completeCh8Indoor(info.key);
      }
    }

    if(roomStage.fx)StoryProps.burst(roomStage.fx,G.t-roomStage.fxAt,.52,.2,2.2);
  }

  return {
    cleanup,reset,update,offer,use,activeMarker,currentSpot,tutorialPrompt,
    port:CH7_SITES,cape:CH8_SITES,
    owns:b=>activeStage>0&&activeStage<3&&!!siteInfoOf(b),
    get activeStage(){return activeStage;},
    get crabDone(){return crabDone;},
    get cryoDone(){return cryoDone;},
    get hotelDone(){return hotelDone;},
    get wetlandDone(){return wetlandDone;},
    get theatreDone(){return theatreDone;},
    get hotpotDone(){return hotpotDone;}
  };
}
