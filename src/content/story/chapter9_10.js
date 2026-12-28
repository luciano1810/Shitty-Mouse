function createChapter910SailFinale(services){
  'use strict';
  const {BAYRAIL,C3,Chapter78PortCape,Claims,StoryKit,StoryRoutes,TideStory,UI3}=services;
  const {spawnUnified,hasPoopNear}=StoryKit;
  const roomStage=StoryKit.indoor(buildLobby,buildF2);
  const T=TILE;
  const PI=Math.PI;

  const CH9_SITES={
    art:      {id:'bld-sail-city-196',name:'海风美术馆',short:'海风美术馆 F2 空白画布',targetLevel:1,dropRadius:3.4},
    starbank: {id:'bld-sail-city-197',name:'星岸中心',short:'星岸中心 · 坦克漂移直播',targetLevel:1,dropRadius:3.4},
    gate:     {id:'bld-sail-city-013',name:'白帆之门',short:'白帆之门 F2 最终董事会',targetLevel:1,dropRadius:3.4}
  };
  const TANK_SPOT={x:1197,z:327,name:'星岸中心门前 · 退役防暴坦克'};
  const FINALES=[
    {id:'marina',  x:1289.5,z:636,name:'帆影码头 · 潮声号客轮',short:'禁地A · 帆影码头潮声号'},
    {id:'airport', x:1370,  z:574,name:'白帆机场 T1 客机',     short:'禁地B · 白帆机场T1客机'},
    {id:'plant',   x:1472,  z:143,name:'东北角核电站红按钮（白帆北岛主路）',       short:'禁地C · 核电站红按钮'}
  ];

  // 0 未开启，1 白帆岛和重装戒严，2 董事会崩盘后的三处终局。
  let activeStage=0;
  const venues=StoryVenue.progress(CH9_SITES);
  const {done:cleared}=venues;

  const tank=StoryKit.outdoor(TANK_SPOT,SailStage.tank,populateTank);
  let tankSpinAt=-99,tankDestroyed=false;

  function cleanup(){
    roomStage.clear();
    tank.clear();
  }
  function reset(){
    cleanup();
    activeStage=0;
    venues.reset();
    tankSpinAt=-99;tankDestroyed=false;
  }


  // ===== 室外：星岸中心门前退役防暴装甲车/坦克 =====
  function populateTank(spawn){
    spawn({
      baseKind:'commuter',look:'reporter',name:'战地直播记者',ai:'photographer',
      x:(TANK_SPOT.x-2.4)*T,y:(TANK_SPOT.z+2.2)*T,ang:Math.atan2(-2.2,2.4),seed:9201,
      idleLines:['天呐！保险公司把退役防暴坦克开上白帆岛了！！','快看！SHITTY MOUSE 正往坦克履带前冲过去！！']
    });
    spawn({
      baseKind:'commuter',look:'guard',name:'坦克指挥官',ai:'story_guard',
      x:(TANK_SPOT.x+2.4)*T,y:(TANK_SPOT.z+1.5)*T,ang:PI,seed:9202,
      guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'不许那只老鼠往我履带前拉香蕉屎！！',
      idleLines:['装甲坦克碾压一切！绝不会踩屎打滑！']
    });
    ItemStore.gift('banana',(TANK_SPOT.x-1.6)*T,(TANK_SPOT.z+2.6)*T,0);
  }

  function blastTank(p,r){
    if(activeStage!==1||tankDestroyed||!tank.view?.root.visible||p.scope!=='street'||
       Math.abs(p.base-tank.view.root.position.y)>1.3||Math.hypot(p.x-TANK_SPOT.x,p.z-TANK_SPOT.z)>r)return false;
    tankDestroyed=true;
    tank.view.disable();
    if(cleared.art&&!cleared.starbank)triggerTankDrift('blast');
    return true;
  }

  function triggerTankDrift(source){
    if(cleared.starbank)return false;
    if(source==='indoor')roomStage.fxAt=G.t||0;
    cleared.starbank=true;
    tankSpinAt=tankDestroyed?-99:G.t||0;
    const mx=source==='indoor'&&roomStage.state?roomStage.state.mainX:TANK_SPOT.x;
    const mz=source==='indoor'&&roomStage.state?roomStage.state.mainZ:TANK_SPOT.z;
    burst(mx*T,mz*T,28,'#ffdd44',190);
    C3.kick(0.28,0.22);
    for(const a of tank.actors){
      if(!a||a.dead)continue;
      if(a.eventNpc)a.eventNpc.ai='native';
      beginHumanSlip(a,3.0);
      a.bubble={txt:tankDestroyed?'直播还开着！坦克只剩残骸了！':a.name==='坦克指挥官'?'卧槽！！四十吨履带踩屎原地三百六十度大漂移了！！':'全球热搜第一！！防暴坦克踩屎漂移撞倒路灯！！',life:4.8,max:4.8};
    }
    for(const a of roomStage.actors){
      if(!a||a.dead)continue;
      beginHumanSlip(a,2.4);
      a.bubble={txt:tankDestroyed?'卫星直播拍到了坦克爆炸现场！':'卫星直播信号锁死了！全球十亿人都在看坦克踩屎漂移！！',life:4.5,max:4.5};
    }
    Claims.record('satire','liveHijack',{at:{x:mx,z:mz},asset:{quote:[50000,tankDestroyed?'退役防暴坦克爆炸全球直播':'退役防暴坦克踩屎原地漂移全球直播']}});
    {
      TideStory.onAction('liveHijack',mx*T,mz*T,0,{camera:true});
      TideStory.pushNews(tankDestroyed?'全球直播拍下白帆岛防暴坦克爆炸现场！':'全球奇观：潮湾保险特雇防暴坦克踩屎原地漂移！','潮湾保险董事长与法务总监正躲在【白帆之门 F2】召开最终绝密董事会！',7.2);
    }
    UI3.toast((tankDestroyed?'坦克爆炸画面已播出！':'防暴坦克踩屎原地大漂移！')+'快闯白帆之门 F2 砸掉最终董事会！','good',4.8);
    return true;
  }

  // ===== 室内楼层搭建（海风美术馆 / 星岸中心 / 白帆之门） =====
  function buildLobby(sk,plan){
    const s=CH9_SITES[sk];
    const msg=sk==='art'?'二楼美术展厅正在拍卖价值五百万的极简空白画布，快上二楼！'
      :sk==='starbank'?'二楼新闻编辑部正在全球同步转播防暴坦克清场，快上二楼锁死直播台！'
      :'潮湾保险董事长和法务总监躲在二楼召开最终保命董事会，快上二楼！';
    StoryKit.lobby(roomStage,plan,{site:{siteKey:sk},line:msg,name:s.name+'接待员',seed:9100+sk.length*9});
  }

  function prepareRoom(plan){
    const site=CH9_SITES.gate;
    if(activeStage!==1||cleared.gate||TideStory.state.interrupted||
      plan.buildingId!==site.id||plan.level!==site.targetLevel)return;
    roomStage.prepare(site,owner=>StoryKit.staffRoom(plan,owner,[
      {baseKind:'commuter',look:'boss',name:'潮湾保险董事长',ai:'boss_lecture',ang:PI/2,seed:9501,
        idleLines:['就算全城破产，最初那五十块地毯清洗费也绝不赔付！']},
      {baseKind:'commuter',look:'sales',name:'法务总监',ai:'boss_lecture',ang:PI/2,seed:9502,
        idleLines:['董事长放心！只要守住帆影码头潮声号、白帆机场和东北角核电站，我们就稳了！']},
      ...[0,1].map(i=>({baseKind:'guard',look:'guard',name:'董事长亲卫',ai:'story_guard',
        ang:i?PI:0,seed:9510+i,aggroR:9*T,idleLines:['誓死守护零赔付纯金巨印！']}))
    ]));
  }

  function buildF2(sk,plan){
    if(sk==='gate'){
      prepareRoom(plan);
      roomStage.mount({siteKey:sk});
      return;
    }
    const {x:mx,z:mz}=roomStage.mount({siteKey:sk},state=>SailStage.room(sk,state));

    if(sk==='art'){
      const cur=spawnUnified(roomStage.owner,{indoor:true,baseKind:'walker',look:'artist',name:'策展大师',ai:'boss_lecture',x:mx*T,y:(mz-1.1)*T,ang:PI/2,seed:9301,idleLines:['各位顶级藏家，这幅价值五百万的纯白画布，就差一笔直击灵魂的当代注解！']});
      if(cur)roomStage.actors.push(cur);
      for(let i=0;i<4;i++){
        const col=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:i%2?'boss':'shopper',name:'亿万藏家',ai:'seated_victim',x:(mx-1.6+i*1.05)*T,y:(mz+1.6)*T,ang:-PI/2,seed:9310+i,idleLines:['太极简了！我出五百万！','快看！那是 SHITTY MOUSE 亲自走上画布了！！']});
        if(col)roomStage.actors.push(col);
      }
    }else if(sk==='starbank'){
      const dir=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'reporter',name:'全球导播',ai:'boss_lecture',x:mx*T,y:(mz-0.95)*T,ang:PI/2,seed:9401,idleLines:['正在切换全球十亿观众直播信号！别让那只老鼠碰总控台！']});
      if(dir)roomStage.actors.push(dir);
      const gd=spawnUnified(roomStage.owner,{indoor:true,baseKind:'commuter',look:'guard',name:'演播室保镖',ai:'story_guard',x:(mx+2.1)*T,y:(mz+0.8)*T,ang:PI,seed:9405,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'拦住它！别让它锁死全球坦克漂移画面！！',idleLines:['严守直播总控台！']});
      if(gd){roomStage.actors.push(gd);roomStage.guards.push(gd);}
    }
  }

  function completeArt(){
    if(cleared.art)return false;
    cleared.art=true;
    roomStage.fxAt=G.t||0;
    const mx=roomStage.state?roomStage.state.mainX:CH9_SITES.art.entrance.x;
    const mz=roomStage.state?roomStage.state.mainZ:CH9_SITES.art.entrance.y;
    burst(mx*T,mz*T,26,'#ffd84a',180);
    C3.kick(0.24,0.18);
    for(const a of roomStage.actors){
      if(!a||a.dead)continue;
      a.bubble={txt:a.name==='策展大师'?'神作！！《零赔付的凝视》！当场拍出八百万天价！！':'我出八百万买下这坨艺术史奇迹！！',life:4.8,max:4.8};
    }
    Claims.record('satire','artSwap',{at:{x:mx,z:mz},asset:{quote:[45000,'海风美术馆空白画布变《零赔付的凝视》拍出八百万']}});
    {
      TideStory.onAction('artSwap',mx*T,mz*T,0,{camera:true});
      TideStory.onAction('modernArt',mx*T,mz*T,0,{camera:true});
      TideStory.pushNews('艺术界封神！SHITTY MOUSE 画布作品《零赔付的凝视》拍出 ¥800 万！',tankDestroyed?'星岸中心门前的防暴坦克已被炸毁，现场影像尚未公开。':'潮湾保险雇来的退役防暴坦克已开到【星岸中心】门前。',7.0);
    }
    UI3.toast(tankDestroyed?'前往星岸中心直播坦克残骸！':'作品《零赔付的凝视》拍出 ¥800 万！下一站：星岸中心门前戏耍防暴坦克！','good',4.8);
    return true;
  }

  function completeBoardroom(){
    if(cleared.gate)return false;
    cleared.gate=true;
    activeStage=2;
    StoryKit.audience(roomStage.owner,'board','巨印碎了！快停会！');
    StoryKit.breakEquipment('main');
    roomStage.fxAt=G.t||0;
    const mx=roomStage.state?roomStage.state.mainX:CH9_SITES.gate.entrance.x;
    const mz=roomStage.state?roomStage.state.mainZ:CH9_SITES.gate.entrance.y;
    burst(mx*T,mz*T,32,'#ffaa22',210);
    C3.kick(0.30,0.24);
    for(const g of roomStage.guards){
      if(!g||g.dead)continue;
      if(g.eventNpc)g.eventNpc.ai='native';
      beginHumanSlip(g,3.2);
      g.bubble={txt:'纯金零赔付巨印被炸飞了！！',life:4.2,max:4.2};
    }
    for(const a of roomStage.actors){
      if(!a||a.dead||roomStage.guards.includes(a))continue;
      beginHumanSlip(a,3.0);
      a.bubble={txt:a.name==='法务总监'?'完了！！快锁死帆影码头潮声号、白帆机场 T1 和东北角核电站红按钮！！':'绝不能让它碰到那三座终极禁地！！',life:5.2,max:5.2};
    }
    Claims.record('satire','buildingCollapse',{at:{x:mx,z:mz},asset:{quote:[60000,'白帆之门最终董事会崩盘 · 纯金零赔付巨印粉碎']}});
    {
      TideStory.state.martialActive=true;
      TideStory.advanceTo(11);
      TideStory.onAction('buildingCollapse',mx*T,mz*T,0,{camera:true});
      TideStory.pushNews('第 11 章 · 三大终极禁地全面拉响警报！','法务总监漏嘴！任选一处终结这笔五十块理赔案。'+StoryRoutes.finaleHint(),9.0);
    }
    UI3.toast('最终章开启！任选禁地总攻：帆影码头 / '+(StoryRoutes.flightPossible()?'白帆机场 T1 / ':'')+'东北角核电站！','good',5.5);
    return true;
  }

  function nearestFinale(){

    const rx=rat.x/T,rz=rat.y/T;
    let best=FINALES[0],bd=1e9;
    for(const f of FINALES){
      if(f.id==='airport'&&!StoryRoutes.flightPossible())continue;
      const d=Math.hypot(f.x-rx,f.z-rz);
      if(d<bd){bd=d;best=f;}
    }
    return best;
  }

  function offer(){
    if((activeStage<1||G.over||G.inHole))return null;
    if(activeStage===1&&cleared.art&&!cleared.starbank&&!G.inBuilding&&G.floor===0&&tank.owner){
      const d=Math.hypot(rat.x-TANK_SPOT.x*T,rat.y-TANK_SPOT.z*T);
      if(d<=4.2*T){
        return {kind:'ch9Tank',label:tankDestroyed?'直播坦克残骸':'塞香蕉屎让防暴坦克原地漂移！',name:TANK_SPOT.name,x:TANK_SPOT.x*T,y:TANK_SPOT.z*T,d,anchor:{x:TANK_SPOT.x,z:TANK_SPOT.z,base:1.4,r:1.2,h:0.8}};
      }
    }
    if(activeStage===1&&G.inBuilding&&!G.inBuilding.riding&&roomStage.state&&roomStage.state.level>=1&&
      G.inBuilding.id===roomStage.site.id&&G.inBuilding.level===roomStage.state.level){
      const sk=roomStage.state.siteKey;
      if(cleared[sk])return null;
      const d=Math.hypot(rat.x-roomStage.state.mainX*T,rat.y-roomStage.state.mainZ*T);
      if(d>3.6*T)return null;
      if(sk==='art')return {kind:'ch9Art',label:'在 ¥500 万空白画布创作《零赔付的凝视》',name:'空白画布展台',x:roomStage.state.mainX*T,y:roomStage.state.mainZ*T,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
      if(sk==='starbank')return {kind:'ch9Broadcast',label:tankDestroyed?'播出坦克爆炸画面':'锁死全球卫星直播：坦克踩屎漂移！',name:'全球直播总控台',x:roomStage.state.mainX*T,y:roomStage.state.mainZ*T,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
      if(sk==='gate'&&StoryKit.equipmentInSight(CH9_SITES.gate,'main',roomStage.state.mainX*T,roomStage.state.mainZ*T,1.4))return {kind:'ch9Board',label:'砸碎「绝不赔付五十块」纯金巨印！',name:'最终董事会巨印',x:roomStage.state.mainX*T,y:roomStage.state.mainZ*T,d,anchor:{x:roomStage.state.mainX,z:roomStage.state.mainZ,base:roomStage.state.baseY+1.1,r:0.9,h:0.6}};
    }
    return null;
  }

  function use(target){
    if(!target)return false;
    if(target.kind==='ch9Art')return completeArt();
    if(target.kind==='ch9Tank')return triggerTankDrift('outdoor');
    if(target.kind==='ch9Broadcast')return triggerTankDrift('indoor');
    if(target.kind==='ch9Board')return offer()?.kind===target.kind&&completeBoardroom();
    return false;
  }

  // 正门前的坦克不依赖楼体。原有室内导播台也能独立完成这一段。
  const tankReachable=()=>cleared.art||StoryRoutes.canVisit(CH9_SITES.starbank);
  function outdoorTarget(){
    if(activeStage===1){
      if(!cleared.art&&StoryRoutes.canVisit(CH9_SITES.art))return {x:CH9_SITES.art.entrance.x,z:CH9_SITES.art.entrance.y,y:2.6,label:CH9_SITES.art.short};
      if(!cleared.starbank&&!cleared.art&&tankReachable())return {x:CH9_SITES.starbank.entrance.x,z:CH9_SITES.starbank.entrance.y,y:2.8,label:'星岸中心导播室'};
      if(!cleared.starbank&&cleared.art)return {x:TANK_SPOT.x,z:TANK_SPOT.z,y:2.8,label:'星岸中心 · 退役防暴坦克'};
      if(!cleared.gate)return {x:CH9_SITES.gate.entrance.x,z:CH9_SITES.gate.entrance.y,y:2.6,label:CH9_SITES.gate.short};
    }
    if(activeStage===2){
      const f=nearestFinale();
      return {x:f.x,z:f.z,y:3.2,label:f.short};
    }
    return null;
  }

  function activeMarker(){
    if(activeStage<1)return null;
    if(activeStage===1&&G.inBuilding&&roomStage.state){
      const {siteKey}=roomStage.state;
      return cleared[siteKey]?null:StoryVenue.roomMarker(roomStage.state,CH9_SITES[siteKey]);
    }
    return StoryVenue.streetMarker(outdoorTarget(),BAYRAIL.active());
  }
  const currentSpot=()=>StoryVenue.spot(outdoorTarget());

  function tutorialPrompt(){
    if(activeStage<1)return '';
    if(activeStage===1){
      if(G.inBuilding&&roomStage.state){
        const sk=roomStage.state.siteKey;
        if(roomStage.state.level===0)return CH9_SITES[sk].name+'大堂 · 上二楼！';
        if(sk==='art'&&!cleared.art)return '海风美术馆 F2：按 E 或拉屎在 ¥500 万空白画布封神！';
        if(sk==='starbank'&&!cleared.starbank)return '星岸中心 F2：按 E 或拉屎锁死全球防暴坦克漂移直播！';
        if(sk==='gate'&&!cleared.gate)return '白帆之门 F2：按 E 或拉屎砸碎纯金零赔付巨印！';
        return '';
      }
      if(G.inBuilding||G.floor!==0)return '';
      const t=outdoorTarget();
      if(!t||Math.hypot(t.x-rat.x/T,t.z-rat.y/T)>45)return '';
      if(!cleared.art&&StoryRoutes.canVisit(CH9_SITES.art))return '进入海风美术馆 F2：按 E 或拉屎在 ¥500 万空白画布封神！';
      if(!cleared.starbank&&tankReachable()){
        if(!cleared.art)return '进入星岸中心 F2 导播室锁死直播！';
        if(tankDestroyed)return '在星岸中心门前按 E 直播坦克残骸';
        return '在星岸中心防暴坦克履带前拉屎或按 E'+(StoryRoutes.canVisit(CH9_SITES.starbank)?'（也可去 F2 导播室）':'')+'！';
      }
      if(!cleared.gate)return '进入白帆之门 F2 最终董事会：按 E 或拉屎砸碎纯金零赔付巨印！';
    }
    if(activeStage===2){
      if(G.inBuilding||G.floor!==0)return '';
      const f=nearestFinale();
      if(Math.hypot(f.x-rat.x/T,f.z-rat.y/T)>45)return '';
      return '终极禁地 → '+f.name;
    }
    return '';
  }

  function update(dt){
    // 严格因果门禁：只有在完成第 8 章（或进入第 10 章自由高危态）后才激活！
    const ch8Done=Chapter78PortCape.activeStage>=3;
    if(activeStage===0&&(ch8Done||TideStory.chapter>=10)){
      activeStage=TideStory.chapter>=11?2:1;
    }
    if(activeStage<1){
      if(roomStage.key||tank.owner)cleanup();
      return;
    }

    // 室外防暴坦克管理
    if(activeStage===1&&tank.sync()){
      if(tankDestroyed)tank.view?.disable();
      if(!cleared.starbank&&cleared.art&&hasPoopNear(TANK_SPOT.x,TANK_SPOT.z,4.2)){
        triggerTankDrift('outdoor');
      }
      if(tank.view&&cleared.starbank&&tankSpinAt>0){
        const age=G.t-tankSpinAt;
        if(age>=0&&age<5.0)tank.view.spin(age);
      }
    }else if(activeStage===2&&tank.owner)tank.clear();

    // 室内三栋楼同步
    const bObj=G.inBuilding?(G.inBuilding.building||G.inBuilding):null;
    const sk=venues.keyOf(bObj);
    if(roomStage.sync(activeStage===1&&CH9_SITES[sk],sk)){
      if(roomStage.state.level===1){
        if(!cleared[sk]&&hasPoopNear(roomStage.state.mainX,roomStage.state.mainZ,CH9_SITES[sk].dropRadius)){
          if(sk==='art')completeArt();
          else if(sk==='starbank')triggerTankDrift('indoor');
          else if(sk==='gate')completeBoardroom();
        }
      }
      if(roomStage.fx)StoryProps.burst(roomStage.fx,G.t-roomStage.fxAt,.48,.25,2.3);
    }
  }

  return {
    cleanup,reset,update,offer,use,prepareRoom,activeMarker,currentSpot,tutorialPrompt,FINALES,
    sites:CH9_SITES,TANK_SPOT,tankReachable,blastTank,
    owns:b=>activeStage===1&&!!venues.keyOf(b),
    get activeStage(){return activeStage;},
    get artDone(){return cleared.art;},
    get tankDone(){return cleared.starbank;},
    get tankWrecked(){return tankDestroyed;},
    get boardDone(){return cleared.gate;}
  };
}
