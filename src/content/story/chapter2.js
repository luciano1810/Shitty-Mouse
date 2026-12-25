function createChapter2Arcade(services){
  'use strict';
  const {C3,CITYGAME,CL3,CONTACT3,Casebook,EventNPCs,Claims,R3,StoryKit,StoryRoutes,TideStory,TideWorldSystems,UI3,WorldManager,npcMakeCrowd}=services;
  const {spawnStreet:spawnUnified,disposeGroup,clearOwner}=StoryKit;
  const T=TILE;
  const PI=Math.PI;

  const TEA={x:191.5,z:40.5};        // 山海茶铺南侧开阔广场（辟谣直播间）
  const CINEMA=StoryRoutes.starlight,central=StoryRoutes.trips.central;

  // 唯一一段进区引导路径（逐点验证 100% 无建筑阻挡的主干道走廊 → 山海茶铺南侧广场）
  const PATH_TO_TEA=[[86.2,22.5],[135.0,22.5],[179.5,22.5],[179.5,39.5],[189.5,40.5]];

  // 潮湾保险「零鼠患」大喇叭宣传车 100% 真实柏油马路直达路线（逐格校验 0 偏离，从广场旁马路一路沿真马路开到星光影城正门口停靠！）
  const VAN_LOOP=[
    [181.5,41.5],[186.5,44.5],[193.5,47.5],[200.5,50.5],[207.5,53.5],
    [213.5,56.5],[216.0,60.0],[216.0,76.5],[327.0,76.5],[327.0,95.5],[356.0,95.5]
  ];

  // 0=未开启, 1=组长进区引子, 2=山海茶铺直播间(特效屎多米诺), 3=街头伏击洗地宣传车, 4=甩保安冲星光影城首映, 5=第2章完结
  let activeStage=0;

  // 2-1 进区逃窜引导者（仅此一次）
  let runner=null;
  let runnerIdx=0;
  let runnerNextBark=0;
  let lastDropPos=null;
  let dropGroup=null;

  // 2-2 山海茶铺「紧急辟谣直播间」
  let teaRoot=null,teaBoard=null,teaLed=null,teaBuilt=false,teaDone=false,teaDoneAt=-99;
  let teaTableKicked=false,teaAirdropKO=false,teaPoopCount=0,teaRefillT=0,teaNextBark=0;
  let teaVictims=new Set();
  let prAgent=null,teaCrowd=[];

  // 2-3 潮湾保险「零鼠患」大喇叭洗地宣传车（接入真实 RoadModels.vehicleMesh('pickup') + G.cars 车辆系统）
  let van=null; // {x,y,ang,wpIdx,state:'patrol'|'skid'|'wrecked',skidT,vx,vy,spin,nextBark,nextHorn,lastFlyer,wheelRoll,steer}
  let vanCar=null;
  let vanView=null,vanDriver=null;
  let vanBuilt=false,vanDone=false,vanOldPoops=new Set(),cinemaHeard=false;

  // 2-4 星光影城：门外红毯爆米花车（绝不在雨里搭露天白板！）+ 真正进入星光影城室内 F1 大堂 → F2/F3 真放映厅巨幕首映！
  let cinEntryRoot=null,cinEntryBuilt=false;
  let projector=null,cinHallBeamDwell=0;
  let cinHallKey='',cinHallPos=null; // {projX,projZ,screenX,screenZ,screenW,baseY,level,scope}
  let cinDone=false,cinDoneAt=-99,cinMovieSeen=false;
  let cinEntryCrowd=[],cinGuards=[],cinLobbyActors=[],cinHallCrowd=[];
  let cinLobbyKey='';

  // 统一 EventNPCs 宿主句柄（所有第 2 章室外与室内角色 100% 接入 EventNPCs）
  let teaNpcOwner=null,vanNpcOwner=null,cinNpcOwner=null,cinLobbyOwner=null,cinHallOwner=null;

  function releaseList(list){
    for(const a of list){
      if(!a)continue;
      if(a.post&&a.post._ch2)a.post=null;
      a._ch2Actor=false;
      if(a.fleeGoal&&a===runner){a.fleeGoal=null;a.fleeWait=false;}
    }
  }

  function clearProjector(){
    projector?.dispose();
    projector=null;
    cinHallBeamDwell=0;
  }

  function cleanupIndoorCinema(){
    clearProjector();
    clearOwner(cinLobbyOwner);clearOwner(cinHallOwner);
    cinLobbyOwner=cinHallOwner=null;
    releaseList([...cinLobbyActors,...cinHallCrowd]);
    cinLobbyActors=[];cinHallCrowd=[];
    cinLobbyKey='';cinHallKey='';cinHallPos=null;
  }

  function clearEntrance(){
    disposeGroup(cinEntryRoot);
    clearOwner(cinNpcOwner);
    releaseList([...cinEntryCrowd,...cinGuards]);
    cinEntryRoot=cinNpcOwner=null;
    cinEntryCrowd=[];cinGuards=[];
    cinEntryBuilt=false;
  }
  function cleanup(){
    clearEntrance();
    disposeGroup(dropGroup);disposeGroup(teaRoot);disposeGroup(vanView?.root);
    dropGroup=teaRoot=teaBoard=teaLed=vanView=null;
    if(vanCar&&Array.isArray(G.cars)){
      const ci=G.cars.indexOf(vanCar);
      if(ci>=0)G.cars.splice(ci,1);
    }
    vanCar=null;
    cleanupIndoorCinema();
    clearOwner(teaNpcOwner);clearOwner(vanNpcOwner);
    teaNpcOwner=vanNpcOwner=null;
    releaseList([runner,prAgent,...teaCrowd,vanDriver]);
    runner=prAgent=vanDriver=null;
    teaCrowd=[];
    van=null;
    teaBuilt=vanBuilt=false;
  }

  function reset(){
    cleanup();
    activeStage=0;
    runnerIdx=0;runnerNextBark=0;lastDropPos=null;
    teaDone=vanDone=cinDone=cinMovieSeen=false;
    teaDoneAt=cinDoneAt=-99;
    vanOldPoops=new Set();
    cinemaHeard=false;
    teaTableKicked=teaAirdropKO=false;
    teaPoopCount=0;teaRefillT=0;teaNextBark=0;
    teaVictims=new Set();
  }

  // 沿途掉落红章拒赔单 / 宣传车洗地传单作为物理面包屑
  function dropBreadcrumb(x,y,color=0xffd2cc){
    if(R3.scene)dropGroup=StoryProps.receipt(dropGroup,x,y,CITYGAME.groundYAt(x,y),color);
  }

  // 由第 1 章东广场收官无缝调用：唯一一次跟人跑，把玩家带进骑楼「山海茶铺」开启第 2 章三大事件！
  function startFromEastPlaza(adjusterNpc){
    if(activeStage>=1)return;
    ensureTeaScene();
    runner=adjusterNpc&&!adjusterNpc.dead?adjusterNpc:null;
    runnerIdx=0;
    runnerNextBark=0;
    activeStage=runner?1:2;
    lastDropPos=runner?{x:runner.x,y:runner.y}:null;
    if(runner){
      if(runner.post)runner.post=null;
      runner.fleeWait=false;
      dropBreadcrumb(runner.x,runner.y,0xffd2cc);
      runner.bubble={txt:'老城彻底守不住了！！快往北上大路逃进东边骑楼直播间求救！！',life:4.2,max:4.2};
    }
  }

  // ==================== Event 2-2: 山海茶铺「紧急辟谣直播间」+ 免费特种食物筐 ====================
  function spawnTeaFreeFoods(){
    const spots=[
      ['durian',(TEA.x-0.95)*T,(TEA.z-0.65)*T],
      ['banana',(TEA.x-0.85)*T,(TEA.z+0.85)*T],
      ['soda',(TEA.x-0.75)*T,(TEA.z+1.55)*T],
      ['chili',(TEA.x-1.15)*T,(TEA.z+0.10)*T]
    ];
    for(const [kind,fx,fz] of spots){
      const exists=G.foods.some(f=>f.floor===0&&f.type===kind&&Math.hypot(f.x-fx,f.y-fz)<2.5*T);
      if(!exists)ItemStore.gift(kind,fx,fz,0);
    }
  }

  function ensureTeaScene(){
    if(teaBuilt)return;
    teaBuilt=true;
    if(R3.scene){
      const gy=CITYGAME.groundYAt(TEA.x*T,TEA.z*T);
      ({teaRoot,teaBoard,teaLed}=ArcadeStage.tea(TEA,gy,()=>{
        for(const kind of ['banana','durian','soda'])TideWorldSystems.dropRealFood(TEA.x*T,TEA.z*T,kind,1);
        TideWorldSystems.spawnLoose('can',TEA.x,gy,TEA.z,'street',2,3.2);
        if(!teaTableKicked&&!teaDone)kickTeaTable();
      }));
    }

    teaNpcOwner={x:TEA.x*T,y:TEA.z*T};
    prAgent=spawnUnified(teaNpcOwner,{
      baseKind:'commuter',look:'influencer',name:'骑楼辟谣主播',
      x:(TEA.x+0.36)*T,y:TEA.z*T,ang:PI,seed:2101
    });
    if(prAgent){
      prAgent._ch2Actor=true;
      prAgent.post={x:(TEA.x+0.36)*T,y:TEA.z*T,ang:PI,type:'queue',clock:0,duration:9999,_ch2:true};
    }
    // 5 位聚拢看直播的茶铺排队市民：统一接入 EventNPCs + G.npcs！
    const crowdPos=[[-1.9,-1.1,'shopper'],[-2.2,-0.2,'worker'],[-1.8,0.8,'shopper'],[-2.5,1.2,'elder'],[-1.5,-1.8,'worker']];
    for(let i=0;i<crowdPos.length;i++){
      const [ox,oz,lookKind]=crowdPos[i];
      const look=Math.atan2(-oz,-ox);
      const n=spawnUnified(teaNpcOwner,{
        baseKind:i%2?'shopper':'walker',look:lookKind,
        x:(TEA.x+ox)*T,y:(TEA.z+oz)*T,ang:look,seed:2110+i
      });
      if(!n)continue;
      n._ch2Actor=true;
      n.post={x:(TEA.x+ox)*T,y:(TEA.z+oz)*T,ang:look,type:'queue',clock:0,duration:9999,_ch2:true};
      teaCrowd.push(n);
    }
    spawnTeaFreeFoods();
  }

  function kickTeaTable(){
    if(!teaBuilt||teaDone)return false;
    const x=TEA.x*T,y=TEA.z*T;
    teaTableKicked=true;
    burst(x,y,14,'#fff5d8',145);
    AU.noise(AU.now(),0.16,1350,0.11,'lowpass');
    AU.tone(AU.now()+0.02,250,96,0.20,'triangle',0.07);
    C3.kick(0.14,0.11);
    if(prAgent&&!prAgent.dead){
      if(prAgent.post&&prAgent.post._ch2)prAgent.post=null;
      prAgent.state='slip';prAgent.slipT=1.6;prAgent.slipVx=-45;prAgent.slipVy=15;
      prAgent.bubble={txt:'哎哟我的补光灯！！快扶起来直播还开着呢！！',life:3.2,max:3.2};
      teaVictims.add(prAgent);
    }
    spawnTeaFreeFoods();
    if(teaVictims.size>=3||teaPoopCount>=1){
      completeTeaLivestream('booth');
    }else {
      UI3.toast('掀翻了直播台！顺手吃口榴莲/香蕉往人群里拉一坨，彻底搞崩直播间！','good',3.4);
    }
    return true;
  }

  function completeTeaLivestream(mode){
    if(teaDone)return;
    teaDone=true;teaDoneAt=G.t||0;
    teaTableKicked=true;
    const x=TEA.x*T,y=TEA.z*T;
    burst(x,y,22,'#ffe98a',175);
    AU.noise(AU.now(),0.22,1250,0.12,'lowpass');
    AU.tone(AU.now()+0.02,280,84,0.28,'triangle',0.09);
    C3.kick(0.20,0.15);
    releaseList([prAgent,...teaCrowd]);
    npcMakeCrowd(x,y,14*T,'tea',0.85);
    if(prAgent&&!prAgent.dead){
      prAgent.state='slip';prAgent.slipT=2.2;
      prAgent.bubble={txt:mode==='airdrop'
        ?'天降一坨直接糊镜头上了！！全网直播全看见了！！'
        :'完了直播忘关了！！全员踩屎滑倒冲上热搜第一了！！',life:4.2,max:4.2};
    }
    for(const n of teaCrowd){
      if(!n||n.dead)continue;
      n.cameraman=true;n.flash=1;
      n.bubble={txt:'哈哈哈哈辟谣主播当场踩屎！听说保险公司派出大喇叭宣传车来洗地了！',life:4.0,max:4.0};
    }
    Claims.record('satire','ch2Tea',{
      at:{x:TEA.x,z:TEA.z},
      asset:{quote:[6800,mode==='airdrop'?'骑楼辟谣直播遭天降空投一坨封神':'骑楼「紧急辟谣」直播间遭特种屎团灭']}
    });
    TideStory.onAction(mode==='airdrop'?'airdropHit':'streetChaos',x,y,0,{forcedWitness:true,camera:true});
    // 不再追逃跑者！立刻派出 2-3「洗地宣传车」沿骑楼大道大喇叭巡游！
    ensurePropagandaVan();
    activeStage=3;
    UI3.toast('辟谣直播全网社死！潮湾保险气急败坏派出了「零鼠患」大喇叭宣传车！','good',4.4);
  }

  function updateTeaLivestream(dt){
    if(!teaBuilt||teaDone)return;
    const now=G.t||0;
    if(teaLed){
      const blink=Math.sin(now*7)>0;
      teaLed.visible=blink;
    }
    // 免费特效食物被吃光自动补货，确保玩家随时能玩特效屎
    if(now>=teaRefillT){
      teaRefillT=now+6.0;
      spawnTeaFreeFoods();
    }
    // 主播每隔几秒举喇叭吹牛，自带听觉与对话吸引
    if(prAgent&&!prAgent.dead&&prAgent.state!=='slip'&&now>=teaNextBark){
      teaNextBark=now+4.4;
      const dRat=Math.hypot(rat.x-prAgent.x,rat.y-prAgent.y);
      if(dRat<24*T){
        const lines=[
          '家人们看好了！老城全是P图！潮湾连续七年零鼠患！',
          '桌上有免费香蕉榴莲汽水，大家放心吃，绝对没有老鼠！',
          '榜一大哥问刚才那只毛团？那是扫地机穿了貂！'
        ];
        prAgent.bubble={txt:lines[Math.floor(now*0.3)%lines.length],life:3.2,max:3.2};
      }
    }

    const tx=TEA.x*T,tz=TEA.z*T;
    // 1. 扫描玩家在直播广场拉的屎（尤其是空中空投直接砸主播/直播台！）
    if(Array.isArray(G.poops)){
      let count=0;
      for(const p of G.poops){
        if(!p||!p.fromRat||p.floor)continue;
        const d=Math.hypot(p.x-tx,p.y-tz);
        if(d<6.5*T)count++;
        if(p.airdrop&&d<3.4*T){
          teaAirdropKO=true;
        }
      }
      teaPoopCount=Math.max(teaPoopCount,count);
    }
    // 2. 统计真实受影响社死的围观群众/主播/组长（滑倒 / 榴莲熏晕 / 埋屎）；若有屎落在脚边，松开定岗让他们惊慌四散踩屎打滑！
    if(Array.isArray(G.npcs)){
      for(const n of G.npcs){
        if(!n||n.dead||n.floor)continue;
        if(Math.hypot(n.x-tx,n.y-tz)>11.5*T)continue;
        if(n.post&&n.post._ch2&&Array.isArray(G.poops)&&G.poops.some(p=>p&&p.fromRat&&!p.floor&&Math.hypot(p.x-n.x,p.y-n.y)<2.6*T)){
          n.post=null;
        }
        const victim=n.state==='slip'||n.state==='downed'||n.state==='poopBuried'||(n.stinkUntil&&n.stinkUntil>now);
        if(victim&&!teaVictims.has(n)){
          teaVictims.add(n);
          n.flash=1;
          if(!n.bubble||n.bubble.life<0.6){
            n.bubble={txt:n.stinkUntil>now?'呕——谁放的榴莲味毒气弹！！直播间要炸了！！':'啊我踩屎滑倒了！！别拍我！！',life:2.8,max:2.8};
          }
        }
      }
    }
    if(teaAirdropKO){
      completeTeaLivestream('airdrop');
    }else if(teaVictims.size>=3||(teaTableKicked&&teaPoopCount>=1)){
      completeTeaLivestream('domino');
    }
  }

  // ==================== Event 2-3: 街头伏击「零鼠患」大喇叭洗地宣传车 ====================
  // 进场拐弯路径：先从广场西北侧真马路拐角外 (148, 21.5) 沿真马路驶来，转入 x=179.5 停在广场马路边播音，再沿真马路一路开到星光影城正门口！
  const VAN_ENTRY=[[179.5,21.5],[179.5,39.5]];


  function ensurePropagandaVan(){
    if(vanBuilt)return;
    vanBuilt=true;
    // 记录宣传车出动前已有的旧屎（确保开到茶铺门口停播时不会误踩 2-2 残留屎秒翻，必须由玩家主动新拉屎伏击！）
    vanOldPoops=new Set(Array.isArray(G.poops)?G.poops:[]);
    van={
      x:148.0*T,y:21.5*T,ang:0,entryIdx:0,wpIdx:0,
      state:'patrol',skidT:0,vx:0,vy:0,spin:0,
      holdT:0,greeted:false,arrivedCinema:false,wheelRoll:0,steer:0,speed:0,
      nextBark:0,nextHorn:0,lastFlyer:{x:148.0*T,y:21.5*T}
    };
    // 1. 接入真实 G.cars 车辆系统（真实大灯照明、真实引擎空间声、真实车身碰撞、真实车顶可跳、真实路人避让！）
    vanCar={
      _storyCar:true,
      kind:'pickup',def:CARS.van,dir:0,turnYaw:PI/2,
      x:van.x,y:van.y,w:4.15*T,h:1.66*T,
      speed:0,baseSpeed:195,brake:0,
      color:'#e8b328',
      slipT:0,slipA:0,slipSpin:0,
      crashed:false,crashT:0,burning:0,exploded:false,
      honkT:99,bob:0,roadRow:null,roadCol:null,turnCool:0
    };
    G.cars.push(vanCar);
    // 远处先响起一阵渐近的大喇叭号角，告诉玩家宣传车正从街角开过来
    {
      const t0=AU.now();
      AU.tone(t0,392,523,0.16,'triangle',0.045);
      AU.tone(t0+0.18,523,659,0.20,'triangle',0.045);
    }
    // 2. 复用真实城市高精车型 RoadModels.vehicleMesh('pickup')（车漆光泽 + 曲面玻璃 + 镀铬件 + 自发光车灯 + 可转可打方向真轮胎）
    if(R3.scene){
      vanView=CampaignVan.build(vanCar,CITYGAME.groundYAt(van.x,van.y));
      vanCar.mount=vanView.mount;
    }

    // 真实 EventNPCs 宣传车广播员：站在真实皮卡敞篷货斗内，持大喇叭持续发出高清 2D 气泡播报电影首映信息！
    const gy0=(CITYGAME.groundYAt(van.x,van.y)||0);
    vanNpcOwner={x:van.x,y:van.y,yaw:PI/2-van.ang,groundY:gy0};
    vanDriver=spawnUnified(vanNpcOwner,{
      baseKind:'commuter',look:'sales',name:'洗地宣传车广播员',
      ai:'pitchman',idleActivity:'explain',
      x:van.x,y:van.y,ang:van.ang,seed:2250,
      followOffset:{dx:0,dz:-1.14},
      deckY:ev=>(ev.groundY||0)+0.95
    });
    if(vanDriver){
      vanDriver._ch2Actor=true;
      vanDriver._vanBubbleSuppressed=true;
    }
  }

  const VAN_MOVIE_LINES=[
    '免费放映《零鼠患公益大片》！',
    '看首映领爆米花！',
    '免费观影已经开场！'
  ];
  const movieAd=()=>'免费看电影！快去'+StoryRoutes.cinema().venue+'看《零鼠患公益大片》！';

  function vanBubble(){
    if(activeStage!==3||!vanBuilt||!van||van.state!=='patrol'||vanDone)return null;
    if(G.inBuilding||G.floor!==0)return null;
    const now=G.t||0;
    const screen=StoryRoutes.cinema();
    const txt=van.arrivedCinema&&screen===CINEMA?'📢【已抵达】快去'+screen.venue+'免费看《零鼠患公益大片》！':
      '📢 '+screen.venue+'，'+VAN_MOVIE_LINES[Math.floor(now*.28)%VAN_MOVIE_LINES.length];
    const gy=(CITYGAME.groundYAt(van.x,van.y)||0);
    return {x:van.x/T,y:gy+2.55,z:van.y/T,txt,loud:true,maxR:52};
  }

  function wreckVan(mode){
    if(!van||van.state!=='patrol'||vanDone)return false;
    vanDone=true;
    van.state='skid';
    van.skidT=1.15;
    const sp=260;
    van.vx=Math.cos(van.ang)*sp;
    van.vy=Math.sin(van.ang)*sp;
    van.spin=(Math.random()<0.5?1:-1)*7.6;
    if(vanCar){vanCar.slipT=1.15;vanCar.crashed=true;vanCar.speed=0;}
    if(vanDriver){vanDriver._megaphone=false;vanDriver._vanBubbleSuppressed=false;}

    // 若是按 E 贴车塞屎，顺手在车轮下留下一坨真实屎！
    if(mode==='sabotage'&&Array.isArray(G.poops)){
      G.poops.push({x:van.x,y:van.y,size:20,type:'banana',slipLife:18,fresh:1,fromRat:true,floor:0,seed:Math.random()*6.28});
    }

    {
      burst(van.x,van.y,26,'#fff5d8',190);
      burst(van.x,van.y,14,'#ffb44c',150);
    }
    {
      const t0=AU.now();
      AU.tone(t0,820,260,0.42,'sawtooth',0.08);       // 急刹轮胎尖叫
      AU.noise(t0+0.25,0.34,950,0.14,'lowpass');      // 翻车轰隆巨响
      AU.tone(t0+0.28,150,52,0.38,'triangle',0.11);
    }
    C3.kick(0.28,0.22);

    // 漫天飞散洗地传单 + 车厢里滚出补给零食
    for(let i=0;i<10;i++){
      dropBreadcrumb(van.x+(Math.random()-0.5)*4.5*T,van.y+(Math.random()-0.5)*4.5*T,i%2?0xffd2cc:0xfff6dc);
    }
    ItemStore.gift('banana',van.x+1.4*T,van.y,0);
    ItemStore.gift('durian',van.x-1.4*T,van.y+0.6*T,0);
    ItemStore.gift('cheese',van.x,van.y-1.4*T,0);

    // 广播员通过统一 EventNPCs.disrupt 解除载具绑定并甩落地面翻滚喊救命！
    if(vanNpcOwner)EventNPCs.disrupt(vanNpcOwner,'wreck');
    if(vanDriver&&!vanDriver.dead){
      if(vanDriver.eventNpc)vanDriver.eventNpc.ai='native';
      vanDriver.deckY=null;
      if(vanDriver.post&&vanDriver.post._ch2)vanDriver.post=null;
      vanDriver.x=van.x+Math.cos(van.ang+PI/2)*2.1*T;
      vanDriver.y=van.y+Math.sin(van.ang+PI/2)*2.1*T;
      vanDriver.state='slip';vanDriver.slipT=2.4;
      vanDriver.slipVx=Math.cos(van.ang+PI/2)*95;
      vanDriver.slipVy=Math.sin(van.ang+PI/2)*95;
      vanDriver.bubble={txt:mode==='airdrop'
        ?'挡风玻璃糊屎了！！看不见路啦——保安快护住星光影城首映！！'
        :'谁在车道拉的屎！！方向盘失控啦——保安快拦住那只大老鼠！！',life:4.4,max:4.4};
    }
    npcMakeCrowd(van.x,van.y,15*T,'van',0.85);
    G.carSlips=(G.carSlips||0)+1;

    Claims.record('satire','ch2Van',{
      at:{x:van.x/T,z:van.y/T},
      asset:{quote:[11800,mode==='airdrop'?'洗地宣传车遭空投糊窗当街翻车':'潮湾保险「零鼠患」洗地宣传车踩屎翻车']}
    });
    TideStory.onAction('carExplode',van.x,van.y,0,{forcedWitness:true,camera:true});

    // 立刻进入 Event 2-4：只靠世界内声画与线索间接引导（宣传车播音+地上传单+红毯爆米花人流），不再弹命令式提示！
    cinemaHeard=true;
    ensureCinemaEntryScene();
    spawnReinforcementGuards(van.x/T,van.y/T);
    activeStage=4;
    return true;
  }

  function updatePropagandaVan(dt){
    if(!van||!vanBuilt)return;
    const now=G.t||0;
    if(van.state==='patrol'){
      const entering=van.entryIdx<VAN_ENTRY.length;
      const wp=entering?VAN_ENTRY[van.entryIdx]:VAN_LOOP[Math.min(van.wpIdx,VAN_LOOP.length-1)];
      const gx=wp[0]*T,gy=wp[1]*T;
      const dx=gx-van.x,dy=gy-van.y;
      const dist=Math.hypot(dx,dy);
      if(van.arrivedCinema){
        // 已沿真马路开到星光影城门口停靠，原地继续播音（仍可按 E 或拉屎搞翻，或直接进影城）
        van.speed=0;van.steer*=Math.max(0,1-dt*8);
      }else if(van.holdT>0){
        // 首次从街角沿真马路开到广场旁停 3.2 秒狂喊免费电影广播撒传单，再沿真马路开往星光影城！
        van.holdT-=dt;
        van.speed=0;van.steer*=Math.max(0,1-dt*8);
      }else if(dist<1.8*T){
        van.speed=0;
        if(entering){
          van.entryIdx++;
          if(van.entryIdx>=VAN_ENTRY.length&&!van.greeted){
            van.greeted=true;
            van.holdT=3.2;
            if((vanDriver&&!vanDriver.dead)){
              TideSpeech.npc(vanDriver,movieAd(),'chat');
            }
            for(let i=0;i<5;i++)dropBreadcrumb(van.x+(Math.random()-0.5)*2.6*T,van.y+(Math.random()-0.5)*2.6*T,0xfff6dc);
          }
        }else if(van.wpIdx<VAN_LOOP.length-1){
          van.wpIdx++;
        }else{
          // 抵达星光影城正门口 (356, 95.5) 靠边停稳！
          van.arrivedCinema=true;
          van.ang=0;
          ensureCinemaEntryScene();
        }
      }else{
        const targetAng=Math.atan2(dy,dx);
        let diff=targetAng-van.ang;
        while(diff>PI)diff-=2*PI;
        while(diff<-PI)diff+=2*PI;
        const turn=Math.max(-4.2*dt,Math.min(4.2*dt,diff));
        van.ang+=turn;
        van.steer=Math.max(-0.42,Math.min(0.42,-diff*0.85));
        // 礼让同层前方及侧方真实 CL3 城市车流与行人，绝不车穿车、不穿人！
        let yieldFactor=1.0;
        const gyNow=(CITYGAME.groundYAt(van.x,van.y)||0);
        const fx=Math.cos(van.ang),fy=Math.sin(van.ang);
        CL3.nearCars(van.x/T+fx*3.0,van.y/T+fy*3.0,4.2,(c)=>{
          if(!c || Math.abs((c.y||0)-gyNow)>1.5)return;
          const ddx=c.x-van.x/T,ddz=c.z-van.y/T;
          const ahead=ddx*fx+ddz*fy;
          const side=Math.abs(ddx*fy-ddz*fx);
          if(ahead>-0.5&&ahead<7.2&&side<2.15)yieldFactor=Math.min(yieldFactor,ahead<4.2?0.0:0.35);
        });
        for(const grp of [G.npcs,G.cats,G.owners]){
          if(!grp)continue;
          for(const a of grp){
            if(!a||a.dead||a.floor>0||a===vanDriver)continue;
            const ddx=(a.x-van.x)/T,ddz=(a.y-van.y)/T;
            const ahead=ddx*fx+ddz*fy,side=Math.abs(ddx*fy-ddz*fx);
            if(ahead>0.6&&ahead<5.0&&side<1.45)yieldFactor=Math.min(yieldFactor,ahead<3.0?0.0:0.35);
          }
        }
        const wantSp=(entering?270:210)*yieldFactor;
        van.speed+=(wantSp-(van.speed||0))*Math.min(1,dt*6);
        van.x+=Math.cos(van.ang)*van.speed*dt;
        van.y+=Math.sin(van.ang)*van.speed*dt;
        if(vanView?.wheel)van.wheelRoll+=van.speed/T*dt/Math.max(.2,vanView.wheel.R);
      }
      // 同步真实 G.cars 车辆状态（大灯、空间引擎声、碰撞箱、车顶落脚、路人避让）
      if(vanCar){
        vanCar.x=van.x;vanCar.y=van.y;
        vanCar.turnYaw=PI/2-van.ang;
        vanCar.speed=van.speed||0;
        vanCar.brake=van.speed<40?1:0;
      }
      // 必须玩家视角真正看到宣传车（镜头视野内且无建筑遮挡，或近到贴身 <5.5m）才触发「看到宣传车后」切换影城引导！
      if(!cinemaHeard){
        const dVan=Math.hypot(van.x-rat.x,van.y-rat.y);
        let seenVan=dVan<5.5*T;
        if(!seenVan&&dVan<52*T&&ScreenProjection.visible(C3.camera,van.x/T,1.45,van.y/T,.88,.5)){
          // 射线留在车身外侧，避免把宣传车自己的碰撞盒算成遮挡物。
          const frac=Math.max(.1,(dVan-2.6*T)/dVan);
          seenVan=lineOfSight(rat.x,rat.y,rat.x+(van.x-rat.x)*frac,rat.y+(van.y-rat.y)*frac);
        }
        if(seenVan){
          cinemaHeard=true;
          ensureCinemaEntryScene();
        }
      }
      // 同步 vanNpcOwner 供 EventNPCs.move 统一驱动车斗上的广播员（不抢 updateNPCs 控制权！）
      const gyVan=(CITYGAME.groundYAt(van.x,van.y)||0);
      if(vanNpcOwner){vanNpcOwner.x=van.x;vanNpcOwner.y=van.y;vanNpcOwner.yaw=PI/2-van.ang;vanNpcOwner.groundY=gyVan;}
      // 车顶大喇叭直接通过 Chapter2Arcade.vanBubble() 持续吐出高清 2D 免费电影广播气泡，这里同步语音播报
      if(vanDriver&&!vanDriver.dead&&now>=van.nextBark){
        van.nextBark=now+4.5;
        TideSpeech.npc(vanDriver,movieAd(),'chat');
      }
      // 距离 65 格内响起大喇叭提示音，离得稍远也能靠广播喇叭声听出方位
      if(now>=van.nextHorn&&Math.hypot(van.x-rat.x,van.y-rat.y)<65*T){
        van.nextHorn=now+4.4;
        {
          const t0=AU.now();
          AU.tone(t0,440,520,0.14,'triangle',0.055);
          AU.tone(t0+0.16,520,660,0.18,'triangle',0.05);
        }
      }
      // 车尾不断撒洗地传单
      if(!van.lastFlyer||Math.hypot(van.x-van.lastFlyer.x,van.y-van.lastFlyer.y)>5.5*T){
        van.lastFlyer={x:van.x,y:van.y};
        dropBreadcrumb(van.x-Math.cos(van.ang)*1.8*T,van.y-Math.sin(van.ang)*1.8*T,0xfff6dc);
      }
      // 检测车轮踩中玩家新设的车道屎陷阱 / 空中空投砸中挡风玻璃！
      if(Array.isArray(G.poops)){
        for(const p of G.poops){
          if(!p||!p.fromRat||p.floor||vanOldPoops.has(p))continue;
          const d=Math.hypot(p.x-van.x,p.y-van.y);
          if(p.airdrop&&d<2.8*T){
            wreckVan('airdrop');
            break;
          }
          if(d<2.15*T&&(p.slipLife>0||p.fresh>0)){
            wreckVan('poop');
            break;
          }
        }
      }
      vanView?.drive(now,van.wheelRoll,van.steer);
    }else if(van.state==='skid'){
      van.skidT-=dt;
      const damp=Math.max(0,van.skidT/1.15);
      const nx=van.x+van.vx*damp*dt;
      const ny=van.y+van.vy*damp*dt;
      const hitWall=(CONTACT3.ready&&CONTACT3.vehicleBlocked)
        ? CONTACT3.vehicleBlocked(nx,ny,1.05*T,1.8,vanCar)
        : (isBlockedAt(nx,ny,18));
      if(!hitWall){
        van.x=nx;van.y=ny;
      }else{
        van.vx*=-0.25;van.vy*=-0.25;
      }
      van.ang+=van.spin*damp*dt;
      if(vanCar){vanCar.x=van.x;vanCar.y=van.y;vanCar.turnYaw=PI/2-van.ang;vanCar.slipT=van.skidT;}
      vanView?.skid(1-damp);
      if(van.skidT<=0)van.state='wrecked';
    }else if(van.state==='wrecked'){
      vanView?.wreck(now);
    }

    // 实时车身 OBB 推离：即使直播/宣传车行驶中撞向静止老鼠或路人/猫/屋主，也平滑推到车身外侧，绝不吞进车底穿模！
    if(!G.inBuilding&&G.floor===0){
      const yaw=PI/2-van.ang;
      const sy=Math.sin(yaw),cy=Math.cos(yaw);
      const halfL=2.18,halfW=0.98;
      const pushOut=(actor,rPad=0)=>{
        const dx=actor.x/T-van.x/T,dz=actor.y/T-van.y/T;
        const localZ=dx*sy+dz*cy;
        const localX=dx*cy-dz*sy;
        const hl=halfL+rPad,hw=halfW+rPad;
        if(Math.abs(localZ)>=hl||Math.abs(localX)>=hw)return;
        const penX=hw-Math.abs(localX),penZ=hl-Math.abs(localZ);
        let px=localX,pz=localZ;
        if(penX<=penZ)px=(localX>=0?1:-1)*hw;
        else pz=(localZ>=0?1:-1)*hl;
        const wx=(van.x/T+pz*sy+px*cy)*T;
        const wz=(van.y/T+pz*cy-px*sy)*T;
        if(!isBlockedAt(wx,wz,10)){
          actor.x=wx;actor.y=wz;
        }
      };
      if((rat.jumpY||0)<0.95&&!rat.deck)pushOut(rat,0);
      for(const grp of [G.npcs,G.cats,G.owners]){
        if(!grp)continue;
        for(const a of grp){
          if(!a||a.dead||a.floor>0||a.deckY!=null||a===vanDriver)continue;
          pushOut(a,0.18);
        }
      }
    }

    vanView?.place(CITYGAME.groundYAt(van.x,van.y));
  }

  // ==================== Event 2-4: 甩开增援保安 · 冲进星光影城「十米巨鼠首映」 ====================
  function openRoadSpot(tx,tz,fx,fz){
    if(!isBlockedAt(tx*T,tz*T,14))return [tx,tz];
    return [fx,fz];
  }

  function spawnReinforcementGuards(wx,wz){
    if(!cinNpcOwner)cinNpcOwner={x:CINEMA.x*T,y:CINEMA.z*T};
    // 4 名 100% 接入统一 EventNPCs ('story_guard') 的真实制服捕鼠保安（沿开阔主路前后刷出，绝不卡进路边商铺！）
    const fwd=van?van.ang:PI/2;
    const [g1x,g1z]=openRoadSpot(wx+Math.cos(fwd)*3.2,wz+Math.sin(fwd)*3.2,wx,wz);
    const [g2x,g2z]=openRoadSpot(wx-Math.cos(fwd)*3.2,wz-Math.sin(fwd)*3.2,wx,wz);
    const spots=[
      [g1x,g1z,2401,true],
      [g2x,g2z,2402,true],
      [CINEMA.x-2.4,CINEMA.z-2.5,2403,false],
      [CINEMA.x+2.4,CINEMA.z-2.5,2404,false]
    ];
    for(const [gx,gz,seed,immediateChase] of spots){
      const n=spawnUnified(cinNpcOwner,{
        baseKind:'guard',look:'guard',name:'骑楼捕鼠保安',
        ai:'story_guard',aggroR:15*T,persistentChase:immediateChase,
        x:gx*T,y:gz*T,ang:-PI/2,seed,
        disruptLines:['站住！！别靠近星光影城放映机！！']
      });
      if(!n)continue;
      n._ch2Actor=true;
      n.grudge=2;
      if(immediateChase){
        if(n.eventNpc)n.eventNpc.disrupted=true;
        n.bubble={txt:'抓住那只大老鼠！！别让它冲进星光影城毁了首映！！',life:3.6,max:3.6};
      }else{
        n.bubble={txt:'护住放映机！今晚《零鼠患公益大片》绝不能出岔子！',life:3.6,max:3.6};
      }
      cinGuards.push(n);
    }
  }

  function ensureCinemaEntryScene(){
    // 门外红毯与售票厅门口只布置写实入口氛围（绝不在雨里支露天白板！），引导玩家顺着红毯和爆米花人流真正走进星光影城室内！
    if(cinEntryBuilt||!StoryRoutes.canVisit(CINEMA))return;
    cinEntryBuilt=true;
    if(R3.scene)cinEntryRoot=ArcadeStage.cinema(CINEMA,CITYGAME.groundYAt(CINEMA.x*T,CINEMA.z*T));

    if(!cinNpcOwner)cinNpcOwner={x:CINEMA.x*T,y:CINEMA.z*T};
    // 门口排队的 2 位观影市民自然聊起「二楼放映厅免费放零鼠患公益大片、送奶酪爆米花」作为纯间接引导！
    const doorSpecs=[
      {ox:-1.3,oz:-1.3,look:'shopper',kind:'shopper',seed:2310,ai:'pitchman',loud:true,line:'📢 星光影城正免费放《零鼠患公益大片》！'},
      {ox:1.3,oz:-1.2,look:'worker',kind:'walker',seed:2311,ai:'pitchman',loud:false,line:'快进星光影城看首映领爆米花！'}
    ];
    for(const sp of doorSpecs){
      const n=spawnUnified(cinNpcOwner,{
        baseKind:sp.kind,look:sp.look,ai:sp.ai,
        x:(CINEMA.x+sp.ox)*T,y:(CINEMA.z+sp.oz)*T,ang:PI/2,seed:sp.seed,
        idleLines:[sp.line]
      });
      if(!n)continue;
      n._ch2Actor=true;
      if(sp.loud)n._megaphone=true;
      n.post={x:(CINEMA.x+sp.ox)*T,y:(CINEMA.z+sp.oz)*T,ang:PI/2,type:'queue',clock:0,duration:9999,_ch2:true};
      n.bubble={txt:sp.line,life:4.4,max:4.4};
      cinEntryCrowd.push(n);
    }
  }

  function inCinema(){
    return G.inBuilding&&StoryRoutes.isCinema(G.inBuilding.building);
  }

  // 进入星光影城 F1 大堂：检票员 + 地上爆米花引导玩家上 F2 / F3 真放映厅！
  function syncIndoorCinemaLobby(b,plan){
    const key=b.id+':lobby';
    if(cinLobbyKey===key)return;
    clearOwner(cinLobbyOwner);
    cinLobbyActors=[];
    cinLobbyKey=key;
    const cx=(plan.x0+plan.w*0.5)*T,cy=(plan.y0+4.2)*T;
    cinLobbyOwner={x:cx,y:cy};
    {
      const usher=EventNPCs.spawn(cinLobbyOwner,{
        indoor:true,floor:0,baseKind:'commuter',look:'worker',name:'影城检票员',
        ai:'pitchman',x:cx,y:cy,ang:-PI/2,seed:2350,
        idleLines:['《潮湾保险：七年零鼠患》公益首映在'+b.venue+'！','楼上放映厅刚开场，进厅还送免费爆米花！']
      });
      if(usher){
        usher._ch2Actor=true;
        usher.bubble={txt:'《零鼠患公益大片》开映啦！请到'+b.venue+'入座！',life:4.4,max:4.4};
        cinLobbyActors.push(usher);
      }
    }
    ItemStore.gift('cheese',cx-1.4*T,cy+0.8*T,0);
    ItemStore.gift('soda',cx+1.4*T,cy+0.8*T,0);
  }


  // 真正进入星光影城 F2 / F3 室内放映厅：复用建筑真实 10 米 cinemaScreen + 红绒 cinemaBank 座椅！
  function syncIndoorCinemaHall(b,plan,lv,hall){
    const key=b.id+':hall:'+lv;
    if(cinHallKey===key)return;
    clearProjector();
    clearOwner(cinHallOwner);
    cinHallCrowd=[];
    cinHallKey=key;

    const {projX,projZ,screenX,screenZ}=hall;
    const banks=plan.objs.filter(o=>o.kind==='cinemaBank'&&!o.broken);
    const baseY=CITYGAME.floorBaseY();
    const scope=WorldManager.layer();
    cinHallPos={...hall,baseY,scope};
    cinMovieSeen=true;

    if(R3.scene){
      projector=CinemaHall.build(cinHallPos,central,G.t,cinDone,cinDoneAt,()=>{
        if(!cinDone&&StoryRoutes.screenReady(hall))triggerCinema('indoor');
      });
    }

    // 在真实红绒座椅上入座 6 位观影市民（闲聊 + 爆场对白全程自然引导玩家坐地铁去大闹海湾新城 CBD！）
    cinHallOwner={x:projX*T,y:projZ*T};
    {
      const seats=[];
      for(const bk of banks.slice(0,6)){
        seats.push({x:bk.x+(bk.w||5)*0.5,z:bk.y+0.45,tier:bk.tier||0});
      }
      if(!seats.length){
        seats.push({x:screenX-2.2,z:screenZ-3.2,tier:0},{x:screenX+2.2,z:screenZ-3.2,tier:0},
          {x:screenX-2.2,z:screenZ-5.2,tier:1},{x:screenX+2.2,z:screenZ-5.2,tier:1});
      }
      const chatLines=[
        '片子里说潮湾保险砸八十万包了海湾中央站 12 米大屏搞剪彩呢！',
        '看完电影去海湾中央站看剪彩，约吗？',
        '听说海湾新城铁港大厦路演、都会广场黄金防鼠展、南湾酒店婚宴都在同时办！',
        '这宣传片还在吹海湾新城零鼠患呢，待会儿去海湾中央站看看真假！'
      ];
      const panicLines=[
        '月亮上那是十米巨鼠！！刚才片子还在吹海湾新城零鼠患呢！！',
        '快去海湾中央站北侧 12 米大屏看热闹！八十万剪彩肯定要炸锅！！',
        '铁港大厦和都会广场都在海湾中央站附近！',
        '爆米花全飞了！！潮湾保险副总这会儿还在海湾新城 12 米大屏下剪彩呢！'
      ];
      for(let i=0;i<seats.length;i++){
        const st=seats[i];
        const n=EventNPCs.spawn(cinHallOwner,{
          indoor:true,floor:0,baseKind:i%2?'shopper':'walker',look:i%3===0?'elder':i%2?'shopper':'worker',
          ai:'seated_victim',seated:true,
          x:st.x*T,y:st.z*T,ang:PI/2,seed:2370+i,
          deckY:baseY+0.12+st.tier*0.12,
          idleLines:[cinDone?panicLines[i%panicLines.length]:chatLines[i%chatLines.length]],
          disruptLines:[panicLines[i%panicLines.length],panicLines[(i+1)%panicLines.length]]
        });
        if(n){n._ch2Actor=true;cinHallCrowd.push(n);}
      }
    }
    // 过道旁留几份影院零食（榴莲/香蕉/芝士），方便玩家在暗黑放映厅搞特种屎或补充材料！
    ItemStore.gift('cheese',(projX-1.0)*T,(projZ+1.2)*T,0);
    ItemStore.gift('durian',(projX+1.0)*T,(projZ+1.2)*T,0);
  }

  function triggerCinema(via='indoor',screen){
    if(cinDone)return false;
    cinDone=true;cinDoneAt=G.t||0;
    activeStage=5;
    const tx=screen?screen.x:cinHallPos.projX*T;
    const ty=screen?screen.y:cinHallPos.projZ*T;
    projector?.premiere(cinDoneAt);
    burst(tx,ty,26,'#fff0a4',185);
    AU.tone(AU.now(),110,55,0.45,'triangle',0.11);
    AU.noise(AU.now()+0.05,0.25,1800,0.10,'bandpass');
    C3.kick(0.24,0.18);
    if(cinHallOwner)EventNPCs.disrupt(cinHallOwner,'cinema');
    const cbdBarks=[
      '月亮上那是十米巨鼠！！快去海湾中央站北侧 12 米大屏看八十万剪彩炸锅！！',
      central.text+'，潮湾保险副总正剪彩呢！！',
      '海湾新城的铁港大厦、都会广场、南湾酒店都在搞零鼠患庆典，这下全要翻车了！！',
      '爆米花全飞了！！快发全城热搜，海湾新城 CBD 今晚要大乱了！！'
    ];
    for(let i=0;i<cinHallCrowd.length;i++){
      const n=cinHallCrowd[i];
      if(!n||n.dead)continue;
      n.deckY=null;n.seatMix=0;n.cameraman=true;n.flash=1;
      n.bubble={txt:cbdBarks[i%cbdBarks.length],life:5.4,max:5.4};
    }
    // 同步更新一楼大堂检票员台词：玩家下楼出门时自然引导去骑楼站坐地铁大闹 CBD！
    for(const u of cinLobbyActors){
      if(!u||u.dead)continue;
      const line='大银幕映出十米巨鼠啦！海湾中央站北侧的八十万 12 米大屏剪彩要出大事！';
      if(u.eventNpc)u.eventNpc.idleLines=[line];
      u.bubble={txt:line,life:5.5,max:5.5};
    }
    releaseList([...cinEntryCrowd,...cinGuards]);
    npcMakeCrowd(tx,ty,16*T,'cinema',0.9);
    for(const gd of cinGuards){
      if(!gd||gd.dead)continue;
      if(gd.eventNpc)gd.eventNpc.ai='native';
      gd.grudge=0;gd.state='slip';gd.slipT=2.0;
      gd.bubble={txt:'完了完了影厅里全拍下来了，我奖金没了！！',life:3.8,max:3.8};
    }
    Claims.record('satire','ch2Cinema',{
      at:{x:tx/T,z:ty/T},
      asset:{quote:[18500,(screen?'骑楼露天影院':G.inBuilding.building.name+'放映厅')+
        (via==='poop'?'镜头遭拉屎投出十米巨鼠':'《零鼠患》首映惊现十米巨鼠剪影')]}
    });
    TideStory.onAction('shadowCinema',tx,ty,0,{forcedWitness:true,camera:true});
    Casebook.event('commercialCinema');
    return true;
  }

  // 露天影院的放映光束也能触发同一章结尾。
  function onOutdoorCinema(screen){
    if(activeStage>=1&&!cinDone&&!TideStory.state.interrupted)triggerCinema('outdoor',screen);
  }

  // [E] 交互提示：室外 2-2 茶铺直播台 / 2-3 贴车往车轮塞屎；室内 2-4 星光影城放映厅光束！
  function offer(){
    if((G.over||G.inHole))return null;
    if(G.inBuilding){
      if(inCinema()&&cinHallPos&&!cinDone){
        const x=cinHallPos.projX*T,y=cinHallPos.projZ*T,d=Math.hypot(rat.x-x,rat.y-y);
        if(d<=3.4*T){
          return {
            kind:'ch2Cinema',
            label:'钻进放映光束 · 投出十米巨鼠剪影',
            name:G.inBuilding.building.name+'放映机',
            x,y,d,
            anchor:{x:cinHallPos.projX,z:cinHallPos.projZ,base:cinHallPos.baseY+1.1,r:0.75,h:0.5}
          };
        }
      }
      return null;
    }
    if(G.floor!==0)return null;
    if(teaBuilt&&!teaDone&&!teaTableKicked){
      const x=TEA.x*T,y=TEA.z*T,d=Math.hypot(rat.x-x,rat.y-y);
      if(d<=3.0*T)return {kind:'ch2Tea',label:'掀翻「紧急辟谣」直播台',name:'骑楼辟谣直播间',x,y,d,anchor:{x:TEA.x,z:TEA.z,base:0.8,r:0.8,h:0.6}};
    }
    if(vanBuilt&&van&&van.state==='patrol'&&!vanDone){
      const d=Math.hypot(rat.x-van.x,rat.y-van.y);
      if(d<=3.4*T)return {kind:'ch2Van',label:'往车轮下猛塞一坨 · 搞崩洗地宣传车',name:'潮湾保险洗地宣传车',x:van.x,y:van.y,d,anchor:{x:van.x/T,z:van.y/T,base:1.1,r:1.1,h:0.7}};
    }
    return null;
  }

  function use(target){
    if(!target)return false;
    if(target.kind==='ch2Tea')return kickTeaTable();
    if(target.kind==='ch2Van')return wreckVan('sabotage');
    if(target.kind==='ch2Cinema')return triggerCinema('indoor');
    return false;
  }

  function currentSpot(){
    if(activeStage===1||activeStage===2)return [TEA.x,TEA.z,'山海茶铺 · 辟谣直播'];
    if(activeStage===3&&van)return [+(van.x/T).toFixed(1),+(van.y/T).toFixed(1),'洗地宣传车（巡游中）'];
    if(activeStage===4){
      const s=StoryRoutes.cinema();
      return s?[s.x,s.z,s.venue]:null;
    }
    return null;
  }

  // 间接引导原则：只在玩家感知范围内（正在眼前逃跑的组长 / 附近响着大喇叭的宣传车 / 已走进星光影城后的放映厅）给出克制近景标点，绝不跨全城强塞 GPS 任务点！
  function activeMarker(){
    if((!G.running||G.over||G.inHole))return null;
    if(G.inBuilding){
      if(inCinema()&&!cinDone){
        if(cinHallPos)return {x:cinHallPos.projX,z:cinHallPos.projZ,y:2.1,label:'放映机光束'};
        const site=StoryRoutes.cinemaAt(G.inBuilding.id);
        if(!site)return null;
        const p=CITYGAME.current().plan;
        const {x,y}=(p.elevator||p.stairs||p.arrivalStairs).approach;
        return {x:x/T,z:y/T,y:1.8,label:site.venue};
      }
      return null;
    }
    if(activeStage<=0||activeStage>=5)return null;
    const cinema=StoryRoutes.cinema();
    if(!cinema)return null;
    const rx=rat.x/T,rz=rat.y/T;
    if(G.floor!==0)return null;
    if(activeStage===1&&runner&&!runner.dead){
      const d=Math.hypot(runner.x/T-rx,runner.y/T-rz);
      if(d<=36){
        const hasBub=!!(runner.bubble&&runner.bubble.life>0.05);
        return {x:runner.x/T,z:runner.y/T,y:hasBub?3.45:2.55,label:'逃跑查勘组长',maxDist:36};
      }
    }
    if(activeStage===2&&!teaDone){
      if(Math.hypot(TEA.x-rx,TEA.z-rz)<=36)return {x:TEA.x,z:TEA.z,y:3.55,label:'破坏：LIVE 辟谣直播间',maxDist:36,destroy:true};
      return null;
    }
    if(activeStage===3&&van&&van.state==='patrol'){
      // 玩家视角真正看到宣传车后切到「星光影城（免费电影）」；未看到宣传车前给宣传车清晰标点（≤95m），方便顺着标点转头看到它！
      if(cinemaHeard){
        return {x:cinema.x,z:cinema.z,y:2.8,label:cinema.name+'（免费电影）',maxDist:320};
      }
      if(Math.hypot(van.x/T-rx,van.y/T-rz)<=95){
        return {x:van.x/T,z:van.y/T,y:3.6,label:'破坏：洗地宣传车（大喇叭）',maxDist:95,destroy:true};
      }
      return null;
    }
    if(activeStage===4&&!cinDone){
      if(cinemaHeard||Math.hypot(cinema.x-rx,cinema.z-rz)<=42){
        return {x:cinema.x,z:cinema.z,y:2.8,label:cinema.name+'（免费电影）',maxDist:320};
      }
    }
    return null;
  }

  // 情境化玩法提示：离目标远了自动消失，靠近目标时显示当前场景玩法与实时进度
  function tutorialPrompt(){
    if((!G.running||G.over||G.inHole))return '';
    if(G.inBuilding){
      if(inCinema()){
        if(cinDone){
          return '首映爆场！'+central.text+'，砸掉 12 米大屏八十万剪彩！';
        }
        if(cinHallPos)return '放映厅 · 走进放映光束按空格跳起来（或空格+左键喷屎跳更高）！';
        const site=StoryRoutes.cinemaAt(G.inBuilding.id);
        return site?'前往'+site.venue+'！':'这里的放映厅已损毁，改去'+StoryRoutes.cinema().venue+'。';
      }
      return '';
    }
    if(activeStage<=0||activeStage>=5)return '';
    const cinema=StoryRoutes.cinema();
    if(!cinema)return '';
    if(TideStory.chapter>=3)return '';
    if(G.floor!==0)return '';
    const rx=rat.x/T,rz=rat.y/T;
    if(activeStage===1){
      if(!runner||runner.dead||Math.hypot(runner.x/T-rx,runner.y/T-rz)>36)return '';
      return '顺着红纸片追查勘组长';
    }
    if(activeStage===2){
      if(Math.hypot(TEA.x-rx,TEA.z-rz)>36)return '';
      return `辟谣直播中（已社死 ${Math.min(3,teaVictims.size)}/3）· 偷吃榴莲/香蕉拉特效屎，或空投砸主播`;
    }
    if(activeStage===3){
      const nearVan=!!(van&&Math.hypot(van.x/T-rx,van.y/T-rz)<=42);
      const nearCin=cinemaHeard&&Math.hypot(cinema.x-rx,cinema.z-rz)<=36;
      if(!nearVan&&!nearCin)return '';
      if(cinemaHeard)return '车道拉屎/空投可搞翻宣传车 · 或直接去'+cinema.name+'钻进放映光束！';
      return '洗地宣传车正开过来！超到车前车道拉屎设陷阱，或空投砸挡风玻璃';
    }
    if(activeStage===4&&!cinDone){
      if(Math.hypot(cinema.x-rx,cinema.z-rz)>38)return '';
      return '甩开保安！去'+cinema.name+'钻进放映光束';
    }
    return '';
  }

  // 唯一一次逃窜引导更新（2-1 老城东广场 → 山海茶铺）
  function updateRunner(dt){
    if(!runner)return;
    if(runner.dead){
      runner=null;
      if(activeStage===1)activeStage=2;
      return;
    }
    if(runner.state==='slip'||runner.state==='downed'||runner.state==='burn'||runner.state==='poopBuried')return;
    const wp=PATH_TO_TEA[Math.min(runnerIdx,PATH_TO_TEA.length-1)];
    const gx=wp[0]*T,gy=wp[1]*T;
    const dGoal=Math.hypot(runner.x-gx,runner.y-gy);
    const dEnd=Math.hypot(runner.x-TEA.x*T,runner.y-TEA.z*T);
    const now=G.t||0;

    if(dEnd<4.2*T||(runnerIdx===PATH_TO_TEA.length-1&&dGoal<3.0*T)){
      const arrived=runner;
      arrived.fleeGoal=null;arrived.fleeWait=false;arrived.state='walk';arrived.fear=0.2;
      arrived._ch2Actor=true;
      if(activeStage<2)activeStage=2;
      // 到站后留在直播间旁保持角色对峙，绝不瞬间变成闲逛路人！
      arrived.post={x:(TEA.x-1.25)*T,y:(TEA.z-0.55)*T,ang:0,type:'queue',clock:0,duration:9999,_ch2:true};
      teaCrowd.push(arrived);
      arrived.bubble={txt:'主播快关直播！老城那只大老鼠一路杀进骑楼了！！',life:4.2,max:4.2};
      if(prAgent&&!prAgent.dead){
        prAgent.bubble={txt:'别慌！家人们看好了这全是P图——哎你别往榴莲筐那边窜啊！！',life:4.2,max:4.2};
      }
      runner=null;
      return;
    }
    if(dGoal<3.2*T&&runnerIdx<PATH_TO_TEA.length-1)runnerIdx++;

    const cur=PATH_TO_TEA[Math.min(runnerIdx,PATH_TO_TEA.length-1)];
    runner.fleeGoal={x:cur[0]*T,y:cur[1]*T};
    runner.state='flee';
    runner.fear=Math.max(runner.fear||0,1.15);
    runner.t=Math.min(runner.t||0,1.5);

    const dRat=Math.hypot(runner.x-rat.x,runner.y-rat.y);
    const lostSight=dRat>5.0*T&&!lineOfSight(rat.x,rat.y,runner.x,runner.y);
    if(dRat>10.5*T||lostSight){
      runner.fleeWait=true;
      if(now>=runnerNextBark){
        runnerNextBark=now+3.2;
        runner.bubble={txt:'呼…呼…往东边山海茶铺找辟谣直播间！它没跟上来吧？！',life:3.0,max:3.0};
      }
    }else{
      runner.fleeWait=false;
    }
    if(!lastDropPos||Math.hypot(runner.x-lastDropPos.x,runner.y-lastDropPos.y)>3.5*T){
      lastDropPos={x:runner.x,y:runner.y};
      dropBreadcrumb(runner.x,runner.y,0xffd2cc);
    }
  }

  function updateCinema(dt){
    if(cinEntryBuilt&&!StoryRoutes.canVisit(CINEMA))clearEntrance();
    const now=G.t||0;
    // 动态接管星光影城真实室内楼层（F1 大堂 / F2 & F3 真实红绒放映厅）！
    if(inCinema()){
      const {plan}=CITYGAME.current(),lv=plan.level;
      const site=StoryRoutes.cinemaAt(plan.buildingId);
      const hall=site?.halls[lv-1];
      if(!site||lv>0&&!StoryRoutes.screenReady(hall)){
        if(cinHallKey||cinLobbyKey)cleanupIndoorCinema();
        return;
      }
      if(lv===0){
        if(cinHallKey)cleanupIndoorCinema();
        syncIndoorCinemaLobby(site,plan);
      }else{
        if(cinLobbyKey||cinHallPos&&cinHallPos.scope!==WorldManager.layer())cleanupIndoorCinema();
        syncIndoorCinemaHall(site,plan,lv,hall);
      }
      // 实时光学计算：只有老鼠「跳起来」穿过高处放映光束，大银幕上才会映出实时跃起黑鼠剪影（地上走绝不出影子！）
      let liveProj=null;
      if(cinHallPos&&(G.inBuilding.level||0)>=1){
        const rx=rat.x/T,rz=rat.y/T;
        const lensZ=cinHallPos.projZ+0.44;
        const scrZ=cinHallPos.screenZ-0.185;
        const beamLen=Math.max(1.5,scrZ-lensZ);
        const dz=rz-lensZ;
        const dx=rx-cinHallPos.projX;
        const tBeam=dz/beamLen;
        const halfCone=0.45+Math.max(0,tBeam)*1.85;
        const jumpH=Math.max(0,(rat.jumpY||0)+(rat.prankLift||0));
        const airborne=jumpH>=0.16;
        if(airborne&&dz>=-0.35&&dz<=beamLen-0.15&&Math.abs(dx)<=halfCone){
          const normDist=Math.max(0.18,Math.min(1.0,Math.max(0.18,dz)/beamLen));
          const projWorldX=cinHallPos.projX+dx/normDist;
          const halfScr=cinHallPos.movieW*.5;
          const canvasX=Math.max(180,Math.min(1740,960-((projWorldX-cinHallPos.screenX)/halfScr)*820));
          const canvasY=Math.max(165,Math.min(540,490-jumpH*225/Math.sqrt(normDist)));
          const silScale=Math.max(0.75,Math.min(2.45,0.88/normDist));
          liveProj={
            x:canvasX,y:canvasY,scale:silScale,
            hop:Math.min(1,jumpH*1.3),
            flipX:Math.cos(rat.ang||0)>0
          };
          // 在放映镜头前光束内起跳即可直接点燃「十米巨鼠跃月首映」！
          if(!cinDone&&dz<=3.8&&Math.abs(dx)<=1.45&&jumpH>=0.20){
            cinHallBeamDwell+=dt||0.016;
            if(cinHallBeamDwell>=0.08){
              triggerCinema('beam');
            }
          }
        }else{
          cinHallBeamDwell=Math.max(0,cinHallBeamDwell-(dt||0.016)*3);
        }
        // 电影画面与跳起实时剪影平滑刷新
        projector?.refresh(now,liveProj,cinDone,cinDoneAt);
      }
      // 玩家在真实室内放映机旁拉屎同样直接投出十米巨鼠剪影！
      if(cinHallPos&&!cinDone&&Array.isArray(G.poops)){
        const px=cinHallPos.projX*T,py=cinHallPos.projZ*T;
        for(const p of G.poops){
          if(!p||!p.fromRat)continue;
          if(Math.hypot(p.x-px,p.y-py)<2.4*T){
            triggerCinema('poop');
            break;
          }
        }
      }
      projector?.animate(now,cinDone,cinDoneAt);
    }else if(cinHallKey||cinLobbyKey){
      cleanupIndoorCinema();
    }
  }

  function update(dt){
    // 自由沙盒直接打进第 2 章但没走东广场，靠近骑楼时同样自动开启三大事件！
    if(activeStage===0&&TideStory.chapter>=2){
      if(!G.inBuilding&&G.floor===0){
        const rx=rat.x/T,rz=rat.y/T;
        if(Math.hypot(rx-TEA.x,rz-TEA.z)<85){ensureTeaScene();activeStage=2;}
        else{
          const screen=StoryRoutes.cinema();
          if(screen&&Math.hypot(rx-screen.x,rz-screen.z)<75){ensureCinemaEntryScene();activeStage=4;}
        }
      }
    }
    if(activeStage===0){
      if(inCinema())updateCinema(dt);
      else if(cinHallKey||cinLobbyKey)cleanupIndoorCinema();
      return;
    }

    // 仅当玩家大幅绕路提前独自冲进山海茶铺（组长不在场或远远落后）时，才提前切入 2-2，避免抢在组长进站对白前一帧切阶段
    if(!G.inBuilding&&G.floor===0){
      const rx=rat.x/T,rz=rat.y/T;
      const runnerFar=!runner||runner.dead||Math.hypot(runner.x-TEA.x*T,runner.y-TEA.z*T)>16*T;
      if(activeStage===1&&runnerFar&&Math.hypot(rx-TEA.x,rz-TEA.z)<7.5)activeStage=2;
    }

    updateRunner(dt);
    if(activeStage===2)updateTeaLivestream(dt);
    updatePropagandaVan(dt);
    updateCinema(dt);

    const outVis=!G.inBuilding&&G.floor===0;
    if(teaRoot)teaRoot.visible=outVis;
    if(vanView)vanView.root.visible=outVis;
    if(cinEntryRoot)cinEntryRoot.visible=outVis;
    if(dropGroup)dropGroup.visible=outVis;

    const now=G.t||0;
    if(teaTableKicked&&teaBoard){
      const u=Math.min(1,Math.max(0.15,(now-(teaDoneAt>0?teaDoneAt:now-0.3))/0.3));
      teaBoard.rotation.z=Math.min(1,u)*(PI*0.48);
    }
  }

  return {
    cleanup,reset,update,offer,use,startFromEastPlaza,onOutdoorCinema,tutorialPrompt,activeMarker,currentSpot,vanBubble,
    TEA,CINEMA,VAN_LOOP,
    get stage(){return activeStage;},
    get teaBuilt(){return teaBuilt;},
    get teaDone(){return teaDone;},
    get teaVictimCount(){return teaVictims.size;},
    get vanBuilt(){return vanBuilt;},
    get vanDone(){return vanDone;},
    get van(){return van;},
    get cinBuilt(){return cinEntryBuilt;},
    get cinemaHeard(){return cinemaHeard;},
    get cinHallPos(){return cinHallPos;},
    get cinDone(){return cinDone;},
    get movieSeen(){return cinMovieSeen;},
    get runner(){return runner;},
    get prAgent(){return prAgent;},
    get guards(){return cinGuards;}
  };
}
