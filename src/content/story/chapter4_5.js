function createChapter45MirrorMetro(services){
  'use strict';
  const {BAYRAIL,C3,CITYGAME,EventNPCs,METRO_CATS,Claims,R3,StoryKit,StoryRoutes,TideStory,UI3}=services;
  const {spawnUnified,clearOwner}=StoryKit;
  const roomStage=StoryKit.indoor(buildLobby,buildF2);
  const T=TILE;
  const PI=Math.PI;

  const SITES={
    museum:  {targetLevel:1,id:'bld-civic-park-120',name:'自然博物馆',short:'自然博物馆 F2 鉴定会',entX:638,entZ:567},
    archive: {targetLevel:1,id:'bld-civic-park-121',name:'市政档案馆',short:'市政档案馆 F2 假档案室',entX:630,entZ:559},
    concert: {targetLevel:1,id:'bld-civic-park-123',name:'城市音乐厅',short:'城市音乐厅 F2 交响乐',entX:605,entZ:483}
  };
  const MIRROR_ST=StoryRoutes.entrance('mirror'),press=StoryRoutes.trips.press;
  const CENTRAL_ST={x:619,z:217,name:'海湾中央站（北侧12米大屏）'};

  // 0=未开启, 1=第4章镜湖三处文化建筑(完成>=2处或含博物馆+任意1处即引爆第5章), 2=第5章地面封锁→冲进镜湖站, 3=第5章真实地铁车厢甩猫→海湾中央站, 4=冲出中央站闸机→正式开启第6章澄清发布会, 5=完结
  let activeStage=0;
  let museumDone=false,archiveDone=false,concertDone=false;
  let metroBoarded=false,gateGuardsSpawned=false;

  let streetGuardOwner=null,streetGuards=[];

  function cleanup(){
    roomStage.clear();
    clearOwner(streetGuardOwner);streetGuardOwner=null;streetGuards=[];
  }
  function reset(){
    cleanup();
    activeStage=0;
    museumDone=archiveDone=concertDone=false;
    metroBoarded=gateGuardsSpawned=false;
  }

  function ch4Count(){return (museumDone?1:0)+(archiveDone?1:0)+(concertDone?1:0);}
  function siteKeyOf(b){
    if(!b)return null;
    for(const k of Object.keys(SITES))if(b.id===SITES[k].id||b.name===SITES[k].name)return k;
    return null;
  }

  function buildLobby(sk,plan){
    const s=SITES[sk];
    const msg=sk==='museum'?'国际鼠害专家团正在二楼自然展厅鉴定「史前非鼠异象」，上二楼！'
      :sk==='archive'?'潮湾保险把这七年的真实鼠患报案全锁在二楼业务运营部档案柜里了！'
      :'潮湾保险在二楼音乐厅办「市民定心交响音乐会」，快上二楼！';
    StoryKit.lobby(roomStage,plan,{site:{siteKey:sk},line:msg,name:s.name+'导览员',seed:4100+sk.length*7});
  }

  function buildF2(sk,c){
    const baseY=CITYGAME.floorBaseY();
    const mx=c.x,mz=c.z;
    roomStage.state={siteKey:sk,level:1,baseY,mainX:mx,mainZ:mz};
    roomStage.owner={x:mx*T,y:mz*T};

    if(R3.scene)Object.assign(roomStage,MirrorStage.room(roomStage.state));

    if(sk==='museum'){
      const exp=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'therapist',name:'首席鼠害专家',ai:'boss_lecture',x:mx*T,y:(mz+0.2)*T,ang:PI/2,seed:4201,idleLines:['经本专家团严谨鉴定，糊图里的是史前翼龙，不是老鼠！'],disruptLines:['恐龙骨塌了！！这他妈就是只大老鼠，潮湾保险你们快赔钱！！']});
      if(exp)roomStage.actors.push(exp);
      for(let i=0;i<3;i++){
        const n=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'reporter',ai:'photographer',x:(mx-1.4+i*1.4)*T,y:(mz+1.5)*T,ang:-PI/2,seed:4210+i,idleLines:['专家您确定那是翼龙吗？'],disruptLines:['特大新闻！！保险高薪请来的专家现场撕毁聘书反水了！！']});
        if(n)roomStage.actors.push(n);
      }
      const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'guard',look:'guard',name:'展厅保安',ai:'story_guard',aggroR:11*T,x:(mx+2.2)*T,y:(mz+0.5)*T,ang:PI,seed:4220,disruptLines:['别碰恐龙化石！！']});
      if(gd)roomStage.guards.push(gd);
      ItemStore.gift('durian',(mx-1.6)*T,(mz+0.3)*T,0);
      ItemStore.gift('banana',(mx+1.6)*T,(mz+0.3)*T,0);
    }else if(sk==='archive'){
      const clerk=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'档案主管',ai:'boss_lecture',x:mx*T,y:(mz+0.3)*T,ang:PI/2,seed:4301,idleLines:['这三百份五十块拒赔底档绝不能流出去！'],disruptLines:['全飞出来了！！七年间驳回的鼠患理赔单全曝光了！！']});
      if(clerk)roomStage.actors.push(clerk);
      for(let i=0;i<2;i++){
        const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'guard',look:'guard',name:'档案馆保安',ai:'story_guard',aggroR:12*T,x:(mx+(i?2.1:-2.1))*T,y:(mz+0.6)*T,ang:i?PI:0,seed:4320+i,disruptLines:['站住！！不许翻绝密档案！！']});
        if(gd)roomStage.guards.push(gd);
      }
      ItemStore.gift('chili',(mx-1.3)*T,(mz+1.2)*T,0);
      ItemStore.gift('durian',(mx+1.3)*T,(mz+1.2)*T,0);
    }else if(sk==='concert'){
      const cond=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'boss',name:'首席指挥家',ai:'boss_lecture',x:mx*T,y:(mz+0.2)*T,ang:PI/2,seed:4401,idleLines:['各位市民请安心聆听，潮湾绝对没有鼠患！'],disruptLines:['大号里吹出的是什么味道！！呕——停演停演！！']});
      if(cond)roomStage.actors.push(cond);
      for(let i=0;i<5;i++){
        const n=spawnUnified(roomStage.owner,{indoor:true,baseKind:'shopper',look:i%2?'shopper':'elder',ai:'seated_victim',seated:true,x:(mx-2.0+i*1.0)*T,y:(mz+1.6)*T,ang:-PI/2,seed:4410+i,idleLines:['好优雅的交响乐…'],disruptLines:['臭气从大号里喷出来了！！快逃！！']});
        if(n)roomStage.actors.push(n);
      }
      ItemStore.gift('durian',(mx-1.5)*T,(mz+0.3)*T,0);
      ItemStore.gift('soda',(mx+1.5)*T,(mz+0.3)*T,0);
    }
  }

  function completeCh4Site(sk,via='use'){
    if(!roomStage.state)return false;
    const x=roomStage.state.mainX*T,y=roomStage.state.mainZ*T;
    roomStage.fxAt=G.t||0;
    burst(x,y,26,'#ffe46b',190);
    AU.noise(AU.now(),0.24,1200,0.13,'lowpass');
    AU.tone(AU.now()+0.02,sk==='concert'?95:210,52,0.42,'triangle',0.11);
    C3.kick(0.24,0.18);
    if(roomStage.owner)EventNPCs.disrupt(roomStage.owner,via);
    for(const n of roomStage.actors){if(n&&!n.dead){n.seatMix=0;n.cameraman=true;n.flash=1;}}
    for(const gd of roomStage.guards){if(gd&&!gd.dead){if(gd.eventNpc)gd.eventNpc.ai='native';gd.state='slip';gd.slipT=2.0;}}

    if(sk==='museum'&&!museumDone){
      museumDone=true;
      Claims.record('satire','ch4Museum',{at:{x:x/T,z:y/T},asset:{quote:[24000,'自然博物馆恐龙骨倒塌 · 国际专家当场反水喊赔钱']}});
      TideStory.onAction('dinoFossil',x,y,0,{forcedWitness:true,camera:true});
    }else if(sk==='archive'&&!archiveDone){
      archiveDone=true;
      Claims.record('satire','ch4Archive',{at:{x:x/T,z:y/T},asset:{quote:[19500,'市政档案馆七年虚假零鼠患拒赔底档全面曝光']}});
      TideStory.onAction('mirrorChaos',x,y,0,{forcedWitness:true,camera:true});
    }else if(sk==='concert'&&!concertDone){
      concertDone=true;
      Claims.record('satire','ch4Concert',{at:{x:x/T,z:y/T},asset:{quote:[22000,'城市音乐厅大号喷出臭气交响尾音 · 贵宾团灭']}});
      TideStory.onAction('symphonyTuba',x,y,0,{forcedWitness:true,camera:true});
    }

    // 完成博物馆 + 至少 1 处其他文化点（或任意 >=2 处），正式引爆第 5 章全城地面封锁与地铁突围！
    if(activeStage===1&&ch4Count()>=2){
      activeStage=2;
      TideStory.state.groundLockdown=true;
      if(TideStory.state.chapter<5)TideStory.state.chapter=5;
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
    if(k==='museum'&&!museumDone)return {kind:'ch4Museum',label:'推倒恐龙骨架 · 逼国际专家现场反水！',name:'恐龙化石展台',x:mx,y:mz,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
    if(k==='archive'&&!archiveDone)return {kind:'ch4Archive',label:'掀翻绝密档案柜 · 曝光七年拒赔单！',name:'绝密档案柜',x:mx,y:mz,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
    if(k==='concert'&&!concertDone)return {kind:'ch4Concert',label:'往巨型低音大号里塞屎 · 吹爆音乐厅！',name:'交响乐低音大号',x:mx,y:mz,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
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
    if(!museumDone&&StoryRoutes.canVisit(SITES.museum))return {x:SITES.museum.entX,z:SITES.museum.entZ,y:2.9,label:SITES.museum.short};
    const rem=[];
    if(!archiveDone&&StoryRoutes.canVisit(SITES.archive))rem.push(SITES.archive);
    if(!concertDone&&StoryRoutes.canVisit(SITES.concert))rem.push(SITES.concert);
    if(rem.length){
      rem.sort((a,b)=>Math.hypot(a.entX-rx,a.entZ-rz)-Math.hypot(b.entX-rx,b.entZ-rz));
      return {x:rem[0].entX,z:rem[0].entZ,y:2.9,label:rem[0].short};
    }
    return null;
  }

  const groundRoute=()=>!press.usable;
  const groundHint='地铁路线中断，请沿地面前往海湾中央站北侧大屏。';

  function currentSpot(){
    if(activeStage===1){const t=nextCh4Target();return t?[t.x,t.z,t.label]:null;}
    if((activeStage===2||activeStage===3)&&groundRoute())return [CENTRAL_ST.x,CENTRAL_ST.z,'海湾中央站 · 地面路线'];
    if(activeStage===2)return [MIRROR_ST.x,MIRROR_ST.z,MIRROR_ST.name+' · '+press.brief];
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
        const done=(k==='museum'&&museumDone)||(k==='archive'&&archiveDone)||(k==='concert'&&concertDone);
        if(done)return null;
        if(roomStage.state.level===0)return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:1.8,label:'上二楼'};
        const lbl=k==='museum'?'破坏：恐龙化石鉴定台':k==='archive'?'破坏：绝密假档案柜':'破坏：交响乐低音大号';
        return {x:roomStage.state.mainX,z:roomStage.state.mainZ,y:2.3,label:lbl,destroy:true};
      }
      const t=nextCh4Target();
      if(inRail)return t?{...t,maxDist:9999,destroy:true}:null;
      if(!G.inBuilding&&G.floor===0&&t&&Math.hypot(t.x-rat.x/T,t.z-rat.y/T)<=maxR)return {...t,maxDist:maxR,destroy:true};
      return null;
    }
    if((activeStage===2||activeStage===3)&&groundRoute()){
      return G.inBuilding||G.floor!==0?null:{x:CENTRAL_ST.x,z:CENTRAL_ST.z,y:2.9,label:'海湾中央站 · 地面路线',maxDist:9999};
    }
    if(inRail){
      return {x:CENTRAL_ST.x,z:CENTRAL_ST.z,y:2.9,label:'海湾中央站 · 澄清发布会',maxDist:9999};
    }
    if(activeStage===2&&!G.inBuilding&&G.floor===0&&Math.hypot(MIRROR_ST.x-rat.x/T,MIRROR_ST.z-rat.y/T)<=45){
      return {...MIRROR_ST,y:2.9,label:'镜湖站入口 · '+press.brief,maxDist:45};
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
        if(k==='museum'&&!museumDone)return '自然博物馆 F2 · 按 E 或拉屎推倒恐龙骨，逼国际专家现场反水！';
        if(k==='archive'&&!archiveDone)return '市政档案馆 F2 · 滑倒保安，按 E 或辣椒屎炸出七年拒赔底档！';
        if(k==='concert'&&!concertDone)return '城市音乐厅 F2 · 按 E 或拉榴莲屎塞爆低音大号！';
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
      if(G.inBuilding||G.floor!==0||Math.hypot(MIRROR_ST.x-rat.x/T,MIRROR_ST.z-rat.y/T)>45)return '';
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
    const sk=activeStage===1&&siteKeyOf(G.inBuilding?.building);
    if(roomStage.sync(SITES[sk],sk)){
      if(roomStage.state.level===1){
        const mx=roomStage.state.mainX*T,mz=roomStage.state.mainZ*T;
        for(const p of G.poops){
          if(!p||!p.fromRat)continue;
          if(Math.hypot(p.x-mx,p.y-mz)<3.2*T){
            if((sk==='museum'&&!museumDone)||(sk==='archive'&&!archiveDone)||(sk==='concert'&&!concertDone)){
              completeCh4Site(sk,'poop');
              break;
            }
          }
        }
      }
      if(roomStage.fx&&roomStage.fxAt>0)StoryProps.papers(roomStage.fx,now-roomStage.fxAt,roomStage.state,true);
    }

    // 第 5 章：真实地铁突围（镜湖站上车 → 地铁真大橘猫紧追但追不上 → 回到海湾中央站冲进第 6 章澄清发布会！）
    if(activeStage===2||activeStage===3||activeStage===4){
      const inRail=BAYRAIL.active();
      if(activeStage===2&&!groundRoute()&&(inRail||(Math.hypot(rat.x/T-MIRROR_ST.x,rat.y/T-MIRROR_ST.z)<14))){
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
    cleanup,reset,update,offer,use,tutorialPrompt,activeMarker,currentSpot,SITES,MIRROR_ST,CENTRAL_ST,
    groundRoute,groundHint,
    owns:b=>activeStage===1&&!!siteKeyOf(b),
    get stage(){return activeStage;},
    get museumDone(){return museumDone;},
    get archiveDone(){return archiveDone;},
    get concertDone(){return concertDone;},
    get ch4Count(){return ch4Count();},
    get metroBoarded(){return metroBoarded;},
    get indoorState(){return roomStage.state;}
  };
}
