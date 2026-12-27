function createChapter45MirrorMetro(services){
  'use strict';
  const {BAYRAIL,C3,CITYGAME,EventNPCs,METRO_CATS,Claims,StoryKit,StoryRoutes,TideStory,UI3}=services;
  const {spawnUnified,clearOwner,hasPoopNear}=StoryKit;
  const roomStage=StoryKit.indoor(buildLobby,buildF2);
  const T=TILE;
  const PI=Math.PI;

  const SITES={
    museum:  {targetLevel:1,dropRadius:3.2,id:MuseumPlan.id,name:MuseumPlan.name,short:'潮湾自然博物馆 F2 鉴定会'},
    archive: {targetLevel:1,dropRadius:3.2,id:'bld-civic-park-121',name:'市政档案馆',short:'市政档案馆 F2 假档案室'},
    concert: {targetLevel:1,dropRadius:3.2,id:'bld-civic-park-123',name:'城市音乐厅',short:'城市音乐厅 F2 交响乐'}
  };
  const mirrorEntry=()=>StoryRoutes.entrance('mirror',rat.x/T,rat.y/T),press=StoryRoutes.trips.press;
  const CENTRAL_ST={x:619,z:217,name:'海湾中央站（北侧12米大屏）'};

  // 0=未开启, 1=第4章镜湖三处文化建筑(完成>=2处或含博物馆+任意1处即引爆第5章), 2=第5章地面封锁→冲进镜湖站, 3=第5章真实地铁车厢甩猫→海湾中央站, 4=冲出中央站闸机→正式开启第6章澄清发布会, 5=完结
  let activeStage=0;
  const venues=StoryVenue.progress(SITES);
  const {done:cleared}=venues;
  let metroBoarded=false,gateGuardsSpawned=false;

  let streetGuardOwner=null,streetGuards=[];

  function cleanup(){
    roomStage.clear();
    clearOwner(streetGuardOwner);streetGuardOwner=null;streetGuards=[];
  }
  function reset(){
    cleanup();
    activeStage=0;
    venues.reset();
    metroBoarded=gateGuardsSpawned=false;
  }

  const ch4Count=()=>venues.count();

  function buildLobby(sk,plan){
    const s=SITES[sk];
    const msg=sk==='museum'?'潮湾保险请来的专家正在二楼鉴定那张照片。讲台就在恐龙骨架前。'
      :sk==='archive'?'潮湾保险把这七年的真实鼠患报案全锁在二楼业务运营部档案柜里了！'
      :'潮湾保险在二楼音乐厅办「市民定心交响音乐会」，快上二楼！';
    const host=sk==='museum'?G.npcs.find(n=>n.museumGuide&&!n.dead):undefined;
    StoryKit.lobby(roomStage,plan,{site:{siteKey:sk},line:msg,name:s.name+'导览员',seed:4100+sk.length*7,host});
  }

  // 预览和到达共用同一场鉴定会。沿用记者、保安及剩余的食物，离开再回来不重复赠送。
  function prepareRoom(plan){
    if(!plan.museum||plan.level!==1||activeStage!==1||cleared.museum)return;
    roomStage.prepare(SITES.museum,populateMuseum);
  }
  function populateMuseum(owner){
    const {cx,cz}=MuseumPlan;
    const actor=(x,z,yaw,opts)=>spawnUnified(owner,{indoor:true,baseKind:'commuter',
      x:(cx+x)*T,y:(cz+z)*T,ang:PI/2-yaw,...opts});
    actor(1.975,-2.403,2.94,{look:'therapist',name:'首席鼠害专家',ai:'boss_lecture',seed:4201,
      tag:'lectern',lookOverrides:{prop:'none',bag:false,takeaway:false,hasUmb:false},
      idleLines:['请看照片里这道黑影。我们一致认定，这是翼龙的翅膀！'],
      disruptLines:['快躲开！我看清了，那是老鼠的尾巴！潮湾保险，赔钱！']});
    for(const [i,x] of [-5.29,-3.22,5.18].entries()){
      actor(x,i===2?-4.34:-4.68,x<0?.68:-.79,{look:'reporter',kindName:'摄影记者',ai:'photographer',seed:4210+i,
        idleLines:[['哪只翼龙会拖着这么细的尾巴？','三楼那具小家鼠骨架，尾巴跟照片里的一模一样。','请问鉴定费是谁出的？'][i]],
        disruptLines:['录下来了！保险公司请的专家当众改口了！']});
    }
    actor(6.83,-3.08,4.79,{baseKind:'guard',look:'guard',name:'展厅保安',ai:'story_guard',aggroR:11*T,
      seed:4220,disruptLines:['别碰恐龙化石！！']});
    ItemStore.gift('durian',(cx+.82)*T,(cz-3.78)*T,0);
    ItemStore.gift('banana',(cx+4.02)*T,(cz-3.18)*T,0);
  }

  function buildF2(sk){
    const plan=CITYGAME.current().plan;
    if(sk==='museum'){
      prepareRoom(plan);
      roomStage.mount({siteKey:sk,completed:cleared[sk]});
      return;
    }
    const stageRise=plan.stageCenter?.rise||0;
    const {x:mx,z:mz}=roomStage.mount({siteKey:sk,completed:cleared[sk],stageRise},MirrorStage.room);

    if(sk==='archive'){
      const clerk=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'档案主管',ai:'boss_lecture',x:mx*T,y:(mz+0.3)*T,ang:PI/2,seed:4301,idleLines:['这三百份五十块拒赔底档绝不能流出去！'],disruptLines:['全飞出来了！！七年间驳回的鼠患理赔单全曝光了！！']});
      if(clerk)roomStage.actors.push(clerk);
      for(let i=0;i<2;i++){
        const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'guard',look:'guard',name:'档案馆保安',ai:'story_guard',aggroR:12*T,x:(mx+(i?2.1:-2.1))*T,y:(mz+0.6)*T,ang:i?PI:0,seed:4320+i,disruptLines:['站住！！不许翻绝密档案！！']});
        if(gd)roomStage.guards.push(gd);
      }
      ItemStore.gift('chili',(mx-1.3)*T,(mz+1.2)*T,0);
      ItemStore.gift('durian',(mx+1.3)*T,(mz+1.2)*T,0);
    }else if(sk==='concert'){
      const cond=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'首席指挥家',ai:'boss_lecture',x:(mx-1.58)*T,y:(mz+0.2)*T,ang:PI/2,seed:4401,idleLines:['各位市民请安心聆听，潮湾绝对没有鼠患！'],disruptLines:['大号里吹出的是什么味道！！呕——停演停演！！']});
      if(cond)roomStage.actors.push(cond);
      // 主过道两边是五张保留票。排椅破损时，和影城共用脱座与疏散逻辑。
      for(const [i,seat] of plan.musicSeats.filter(s=>s.story).entries()){
        const row=plan.objs[seat.slot];
        if(row.broken||row._hidden)continue;
        const n=spawnUnified(roomStage.owner,{indoor:true,baseKind:'shopper',look:i%2?'shopper':'elder',
          ai:'seated_victim',tag:'flee',seated:true,x:seat.x*T,y:seat.z*T,ang:seat.ang,seed:4410+i,
          idleLines:['好优雅的交响乐…'],disruptLines:['臭气从大号里喷出来了！！快逃！！']});
        if(n){
          n.eventNpc.seatAnchor={row,y:plan.floorY+seat.rise};
          roomStage.actors.push(n);
        }
      }
      ItemStore.gift('durian',(mx-1.5)*T,(mz+0.3)*T,0);
      ItemStore.gift('soda',(mx+1.5)*T,(mz+0.3)*T,0);
    }
  }

  function completeCh4Site(sk,via='use'){
    if(!roomStage.state||cleared[sk]||roomStage.state.siteKey!==sk||roomStage.state.level!==1)return false;
    const x=roomStage.state.mainX*T,y=roomStage.state.mainZ*T;
    roomStage.fxAt=G.t||0;
    burst(x,y,26,'#ffe46b',190);
    AU.noise(AU.now(),0.24,1200,0.13,'lowpass');
    AU.tone(AU.now()+0.02,sk==='concert'?95:210,52,0.42,'triangle',0.11);
    C3.kick(0.24,0.18);
    if(roomStage.owner)EventNPCs.disrupt(roomStage.owner,via);
    for(const n of roomStage.actors){if(n&&!n.dead){n.seatMix=0;n.cameraman=true;n.flash=1;}}
    for(const gd of roomStage.guards){if(gd&&!gd.dead){if(gd.eventNpc)gd.eventNpc.ai='native';beginHumanSlip(gd,2.0);}}

    if(sk==='museum'&&!cleared.museum){
      if(via==='use')services.pounce();
      cleared.museum=true;
      Claims.record('satire','ch4Museum',{at:{x:x/T,z:y/T},asset:{quote:[24000,'潮湾自然博物馆恐龙骨架倒塌 · 专家当场要求理赔']}});
      TideStory.onAction('dinoFossil',x,y,0,{forcedWitness:true,camera:true});
    }else if(sk==='archive'&&!cleared.archive){
      cleared.archive=true;
      Claims.record('satire','ch4Archive',{at:{x:x/T,z:y/T},asset:{quote:[19500,'市政档案馆七年虚假零鼠患拒赔底档全面曝光']}});
      TideStory.onAction('mirrorChaos',x,y,0,{forcedWitness:true,camera:true});
    }else if(sk==='concert'&&!cleared.concert){
      cleared.concert=true;
      Claims.record('satire','ch4Concert',{at:{x:x/T,z:y/T},asset:{quote:[22000,'城市音乐厅大号喷出臭气交响尾音 · 贵宾团灭']}});
      TideStory.onAction('symphonyTuba',x,y,0,{forcedWitness:true,camera:true});
    }

    // 完成博物馆 + 至少 1 处其他文化点（或任意 >=2 处），正式引爆第 5 章全城地面封锁与地铁突围！
    if(activeStage===1&&ch4Count()>=2){
      activeStage=2;
      roomStage.finishBurst((fx,t)=>StoryProps.papers(fx,t,true));
      TideStory.state.facts.groundLockdown=1;
      TideStory.advanceTo(5);
      UI3.toast(groundRoute()?groundHint:'全城地面宣布封锁！'+press.text+'！','good',5.0);
    }
    return true;
  }

  function spawnCentralGateGuards(){
    if(gateGuardsSpawned)return;
    gateGuardsSpawned=true;
    streetGuardOwner={x:CENTRAL_ST.x*T,y:CENTRAL_ST.z*T};
    for(let i=0;i<2;i++){
      const gd=spawnUnified(streetGuardOwner,{
        indoor:false,baseKind:'guard',look:'guard',name:'中央站封锁保安',
        ai:'story_guard',aggroR:16*T,persistentChase:true,
        x:(CENTRAL_ST.x+(i?2.8:-2.8))*T,y:(CENTRAL_ST.z-4.5)*T,ang:PI/2,seed:5100+i,
        disruptLines:['它钻回海湾中央站了！！绝不能让它冲进北侧澄清发布会！！']
      });
      if(gd){
        gd.bubble={txt:'封锁地铁出口！！北侧 12 米大屏下正在开最终澄清发布会！！',life:4.2,max:4.2};
        streetGuards.push(gd);
      }
    }
  }

  function offer(){
    if((G.over||G.inHole))return null;
    if(activeStage!==1||!G.inBuilding||!roomStage.state||roomStage.state.level<1)return null;
    const k=roomStage.state.siteKey;
    const mx=roomStage.state.mainX*T,mz=roomStage.state.mainZ*T,d=Math.hypot(rat.x-mx,rat.y-mz);
    if(d>3.5*T)return null;
    if(k==='museum'&&!cleared.museum&&StoryKit.equipmentInSight(SITES.museum,'main',mx,mz,.84))return {kind:'ch4Museum',label:'踩下红钮，推倒恐龙骨架',name:'鉴定台机关',x:mx,y:mz,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+.74,r:.21,h:.14}};
    if(k==='archive'&&!cleared.archive)return {kind:'ch4Archive',label:'掀翻绝密档案柜 · 曝光七年拒赔单！',name:'绝密档案柜',x:mx,y:mz,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
    if(k==='concert'&&!cleared.concert){
      const {mainX,mainZ,baseY,stageRise}=roomStage.state;
      return {kind:'ch4Concert',label:'往巨型低音大号里塞屎 · 吹爆音乐厅！',name:'交响乐低音大号',x:mx,y:mz,d,
        anchor:{x:mainX-.27,z:mainZ-.7,base:baseY+stageRise+1.1,r:.59,h:.55}};
    }
    return null;
  }

  function use(t){
    if(!t)return false;
    if(t.kind==='ch4Museum')return completeCh4Site('museum','use');
    if(t.kind==='ch4Archive')return completeCh4Site('archive','use');
    if(t.kind==='ch4Concert')return completeCh4Site('concert','use');
    return false;
  }

  function nextCh4Target(){
    const rx=(rat.x/T),rz=(rat.y/T);
    if(!cleared.museum&&StoryRoutes.canVisit(SITES.museum))return {x:SITES.museum.entrance.x,z:SITES.museum.entrance.y,y:2.9,label:SITES.museum.short};
    const rem=[];
    if(!cleared.archive&&StoryRoutes.canVisit(SITES.archive))rem.push(SITES.archive);
    if(!cleared.concert&&StoryRoutes.canVisit(SITES.concert))rem.push(SITES.concert);
    if(rem.length){
      rem.sort((a,b)=>Math.hypot(a.entrance.x-rx,a.entrance.y-rz)-Math.hypot(b.entrance.x-rx,b.entrance.y-rz));
      return {x:rem[0].entrance.x,z:rem[0].entrance.y,y:2.9,label:rem[0].short};
    }
    return null;
  }

  const groundRoute=()=>!press.usable;
  const groundHint='地铁路线中断，请沿地面前往海湾中央站北侧大屏。';

  function currentSpot(){
    if(activeStage===1)return StoryVenue.spot(nextCh4Target());
    if((activeStage===2||activeStage===3)&&groundRoute())return [CENTRAL_ST.x,CENTRAL_ST.z,'海湾中央站 · 地面路线'];
    if(activeStage===2){
      const p=mirrorEntry();
      return [p.x,p.z,p.name+' · '+press.brief];
    }
    if(activeStage===3||activeStage===4)return [CENTRAL_ST.x,CENTRAL_ST.z,'海湾中央站 · 澄清发布会'];
    return null;
  }

  function activeMarker(){
    if((!G.running||G.over||G.inHole))return null;
    if(activeStage<=0||activeStage>=5||(TideStory.revealed))return null;
    const inRail=BAYRAIL.active();
    const maxR=165;
    if(activeStage===1){
      if(G.inBuilding&&roomStage.state){
        const k=roomStage.state.siteKey;
        if(cleared[k])return null;
        if(k==='museum'&&roomStage.state.level===0){
          if(G.inBuilding.riding||CITYGAME.onStairs())return null;
          const {flight,arrivalFlight,lift}=CITYGAME.current().plan;
          const stops=[flight,arrivalFlight].map(s=>({x:s.origin-s.axis*s.front,z:s.x-s.mid}));
          stops.push({x:lift.x,z:lift.front-.5});
          const distance=p=>Math.hypot(p.x-rat.x/T,p.z-rat.y/T);
          const closest=stops.reduce((a,b)=>distance(a)<distance(b)?a:b);
          return {...closest,y:1.5,label:'上二楼'};
        }
        if(roomStage.state.level===0)return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:1.8,label:'上二楼'};
        if(k==='concert')return {x:roomStage.state.mainX-.27,z:roomStage.state.mainZ-.7,
          y:roomStage.state.stageRise+2.3,label:'破坏：交响乐低音大号',destroy:true};
        const lbl=k==='museum'?'鉴定台旁的红钮':'破坏：绝密假档案柜';
        return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:2.3,label:lbl,destroy:true};
      }
      return StoryVenue.streetMarker(nextCh4Target(),inRail);
    }
    if((activeStage===2||activeStage===3)&&groundRoute()){
      return G.inBuilding||G.floor!==0?null:{x:CENTRAL_ST.x,z:CENTRAL_ST.z,y:2.9,label:'海湾中央站 · 地面路线',maxDist:9999};
    }
    if(inRail){
      return {x:CENTRAL_ST.x,z:CENTRAL_ST.z,y:2.9,label:'海湾中央站 · 澄清发布会',maxDist:9999};
    }
    if(activeStage===2&&!G.inBuilding&&G.floor===0){
      const p=mirrorEntry();
      if(Math.hypot(p.x-rat.x/T,p.z-rat.y/T)<=45)
        return {...p,y:2.9,label:p.name+' · '+press.brief,maxDist:45};
    }
    if((activeStage===3||activeStage===4)&&!G.inBuilding&&G.floor===0&&Math.hypot(CENTRAL_ST.x-rat.x/T,CENTRAL_ST.z-rat.y/T)<=maxR){
      return {x:CENTRAL_ST.x,z:CENTRAL_ST.z,y:2.9,label:'海湾中央站 · 澄清发布会',maxDist:maxR};
    }
    return null;
  }

  function tutorialPrompt(){
    if((!G.running||G.over||G.inHole))return '';
    if(activeStage<=0||activeStage>=5||(TideStory.revealed))return '';
    const inRail=BAYRAIL.active();
    if(activeStage===1){
      if(G.inBuilding&&roomStage.state){
        const k=roomStage.state.siteKey;
        if(roomStage.state.level===0)return `${SITES[k].name}大堂 · 上二楼！`;
        if(k==='museum'&&!cleared.museum)return '白垩纪展厅 · 靠近红钮按 E 跳上去，也可以在鉴定台旁拉屎。';
        if(k==='archive'&&!cleared.archive)return '市政档案馆 F2 · 滑倒保安，按 E 或辣椒屎炸出七年拒赔底档！';
        if(k==='concert'&&!cleared.concert)return '城市音乐厅 F2 · 按 E 或拉榴莲屎塞爆低音大号！';
        return '';
      }
      if(G.inBuilding||G.floor!==0)return '';
      const t=nextCh4Target();
      if(!t||Math.hypot(t.x-rat.x/T,t.z-rat.y/T)>45)return '';
      return `镜湖文化区进度（${ch4Count()}/2）· 前往${t.label}！`;
    }
    if((activeStage===2||activeStage===3)&&groundRoute()){
      if(inRail)return '请就近出站，沿地面前往海湾中央站。';
      return G.inBuilding||G.floor!==0?'':groundHint;
    }
    if(activeStage===2){
      const p=mirrorEntry();
      if(G.inBuilding||G.floor!==0||Math.hypot(p.x-rat.x/T,p.z-rat.y/T)>45)return '';
      return '地面全面封锁！'+press.text+'，甩掉追捕！';
    }
    if(activeStage===3){
      if(inRail)return press.aboard+'！小心追捕的大橘猫！';
      if(G.inBuilding||G.floor!==0||Math.hypot(CENTRAL_ST.x-rat.x/T,CENTRAL_ST.z-rat.y/T)>45)return '';
      return '前往海湾中央站北侧大屏！';
    }
    if(activeStage===4){
      if(G.inBuilding||G.floor!==0||Math.hypot(CENTRAL_ST.x-rat.x/T,CENTRAL_ST.z-rat.y/T)>45)return '';
      return '冲出中央站闸机！北侧 12 米大屏下《最终澄清发布会》已经开场！';
    }
    return '';
  }

  function update(dt){
    const stand=G.inBuilding?.building?.musicHall&&CITYGAME.current()?.plan.musicStand;
    if(stand)stand.visible=!cleared.concert&&StoryRoutes.mainReady(SITES.concert);
    if(activeStage===0){
      const ready=(TideStory.chapter>=4||TideStory.state.ch3AdFlipped||TideStory.state.facts.expertsHired);
      if(ready&&!(TideStory.revealed)){
        activeStage=1;
      }else return;
    }
    if(TideStory.revealed){
      if(activeStage<5){cleanup();activeStage=5;}
      return;
    }

    const now=G.t||0;
    // 第 4 章：3 栋真实室内文化建筑
    const sk=activeStage===1&&venues.keyOf(G.inBuilding?.building);
    if(roomStage.sync(SITES[sk],sk)){
      if(stand)stand.visible=false;
      const {level,mainX,mainZ}=roomStage.state;
      if(sk==='concert'&&level===1)for(const actor of roomStage.actors){
        const event=actor.eventNpc,row=event?.seatAnchor?.row;
        if(row&&!event.disrupted&&(row.broken||row._hidden)){
          event.disrupted=true;event.disruptAt=now;actor.seatMix=0;
        }
      }
      if(level===1&&!cleared[sk]&&hasPoopNear(mainX,mainZ,SITES[sk].dropRadius))completeCh4Site(sk,'poop');
      roomStage.fx?.cue?.(now);
      if(roomStage.fx&&roomStage.fxAt>=0)StoryProps.papers(roomStage.fx,now-roomStage.fxAt,true);
    }

    // 第 5 章：真实地铁突围（镜湖站上车 → 地铁真大橘猫紧追但追不上 → 回到海湾中央站冲进第 6 章澄清发布会！）
    if(activeStage===2||activeStage===3||activeStage===4){
      const inRail=BAYRAIL.active();
      // 音乐厅西门和地铁口相邻，不能在演出厅里隔着楼板触发进站。
      const gate=activeStage===2&&!G.inBuilding&&G.floor===0&&mirrorEntry();
      if(activeStage===2&&!groundRoute()&&(inRail||gate&&Math.hypot(rat.x/T-gate.x,rat.y/T-gate.z)<14)){
        activeStage=3;
        metroBoarded=true;
        TideStory.onAction('metroBoard',rat.x,rat.y,0,{hubId:'mirror',hasCat:true,camera:true});
      }
      if((activeStage===3&&inRail&&!groundRoute())){
        METRO_CATS.ensureStoryOrangeCat();
      }
      const nearCentral=(!G.inBuilding&&!inRail)&&Math.hypot(rat.x/T-CENTRAL_ST.x,rat.y/T-CENTRAL_ST.z)<95;
      if((activeStage===2||activeStage===3)&&nearCentral){
        activeStage=4;
        METRO_CATS.clearStoryOrangeCat();
        {
          TideStory.onAction('metroExit',rat.x,rat.y,0,{hubId:'central',camera:true});
          TideStory.openPressNow();
        }
        spawnCentralGateGuards();
        UI3.toast('突围成功！北侧 12 米大屏下《最终澄清发布会》正全球直播，冲上话筒台亮相！','good',5.0);
      }
    }
  }

  return {
    cleanup,reset,update,offer,use,prepareRoom,tutorialPrompt,activeMarker,currentSpot,SITES,CENTRAL_ST,
    get MIRROR_ST(){return mirrorEntry();},
    groundRoute,groundHint,
    owns:b=>activeStage===1&&!!venues.keyOf(b),
    get stage(){return activeStage;},
    get museumDone(){return cleared.museum;},
    get archiveDone(){return cleared.archive;},
    get concertDone(){return cleared.concert;},
    possible:()=>venues.count(SITES,StoryRoutes.canVisit),
    get ch4Count(){return ch4Count();},
    get metroBoarded(){return metroBoarded;},
    get indoorState(){return roomStage.state;}
  };
}
