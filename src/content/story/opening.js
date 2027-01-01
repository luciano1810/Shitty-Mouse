function createOpeningScene(services){
  'use strict';
  const {C3,CITYGAME,Claims,R3,StoryKit,TideStory,UI3,WorldManager,npcMakeCrowd,startArcade}=services;
  const {spawnStreet:spawnUnified,disposeGroup,clearOwner}=StoryKit;
  const T=TILE;
  const PI=Math.PI;

  // 正对老宅南门 (x=22.5, y=19)，跨过院子(20..21)与老街3车道(22..24)，落在对面人行道(y=25)上
  const BOOTH={x:22.5,z:25.62,foodX:19.2,foodZ:25.55};
  // 推销员被扑倒后的逃窜路线：沿老街人行道中线(y=25.5)一路向东逃往老城东口查勘广场 (86.2, 28.8)
  const FLEE_PATH=[
    [36.5,25.5],
    [55.5,25.5],
    [74.5,25.5],
    [85.5,28.0]
  ];
  const EAST_PLAZA={x:86.2,z:28.8};

  const PROMO_CALM=[
    '潮湾保险！老城连续七年零鼠患，办单送土鸡蛋啦！',
    '街坊放心买防鼠险，咱们老街七年连根鼠毛都没见过！',
    '电视上刚播完，零出险零赔付，现在签单立领一盒蛋！'
  ];
  const PROMO_HOME_MESS=[
    '纯属造谣！对面老宅那是扫地机自己搞艺术，绝无鼠患！',
    '滴管量过啦，污渍不够大，按条款本来就不赔那五十块！'
  ];
  const NEIGHBOR_CALM=[
    '真的假的？刚才屋里电视也在播连续七年零鼠患呢！',
    '送土鸡蛋啊？那给我看看条款——字怎么小得看不清？'
  ];
  const NEIGHBOR_HOME_MESS=[
    '吹什么牛！刚才对面老宅房东气坏了，喊着家里遭鼠拒赔五十块！',
    '刚买完防鼠险就拿滴管拒赔？你们这立牌可真敢摆！'
  ];

  let root=null;
  let boardMesh=null;
  let flyersGroup=null;
  let steamGroup=null;
  let trailGroup=null;
  let plazaRoot=null;
  let plazaCaseMesh=null;
  let promoter=null;
  let neighbors=[];
  let adjuster=null;
  let plazaCrowd=[];
  let built=false;
  let plazaBuilt=false;
  let knocked=false;
  let knockedAt=-99;
  let fleeActive=false;
  let fleeIdx=0;
  let fleeArrived=false;
  let plazaKnocked=false;
  let plazaKnockedAt=-99;
  let lastTrailPos=null;
  let nextFleeBark=0;
  let nextTalk=0;
  let talkStep=0;
  let nextHorn=0;
  let outsideCuePlayed=false;
  const home={};
  let toastStage=0;
  let houseActionAt=-99;
  let boothNpcOwner=null;
  let plazaNpcOwner=null;

  function cleanup(){
    disposeGroup(root);disposeGroup(trailGroup);disposeGroup(plazaRoot);
    root=null;boardMesh=null;flyersGroup=null;steamGroup=null;trailGroup=null;plazaRoot=null;plazaCaseMesh=null;
    clearOwner(boothNpcOwner);clearOwner(plazaNpcOwner);
    boothNpcOwner=null;plazaNpcOwner=null;
    for(const a of [promoter,...neighbors,adjuster,...plazaCrowd]){
      if(!a)continue;
      if(a._openingBooth){
        a._openingBooth=false;
        if(a.post&&a.post._opening)a.post=null;
      }
      if(a.fleeGoal)a.fleeGoal=null;
      a.fleeWait=false;
    }
    promoter=null;
    neighbors=[];
    adjuster=null;
    plazaCrowd=[];
    built=false;
    plazaBuilt=false;
  }

  function reset(){
    cleanup();
    knocked=false;
    knockedAt=-99;
    fleeActive=false;
    fleeIdx=0;
    fleeArrived=false;
    plazaKnocked=false;
    plazaKnockedAt=-99;
    lastTrailPos=null;
    nextFleeBark=0;
    nextTalk=0;
    talkStep=0;
    nextHorn=7.5;
    outsideCuePlayed=false;
    home.poop=home.eat=home.ownerStormed=home.ownerInRoom=false;
    toastStage=0;
    houseActionAt=-99;
  }

  function onPlayerEvent(kind){
    if(kind==='drop')home.poop=true;
    if(kind==='eat')home.eat=true;
    if(houseActionAt<0&&inOldHouseNow())houseActionAt=G.t;
  }

  function inOldHouseNow(){
    if((G.inBuilding||G.floor!==0))return false;
    const rx=rat.x/T,rz=rat.y/T;
    return rx>=HX(0)&&rx<=HX(HOUSE.iw)&&rz>=HY(0)&&rz<=HY(HOUSE.ih);
  }

  // 随第 1 章老宅与老街进度返回底部剧情提示，只读取当前状态。
  function tutorialPrompt(){
    if(!G.running||G.over||G.inHole||G.inBuilding||G.floor!==0||
       plazaKnocked||TideStory.chapter>=2||G.t<1)return '';
    if(inOldHouseNow()){
      // 1-1：客厅正对电视播报《七年零鼠患》时，引导拉出第一坨
      if(!home.poop)return '左键拉屎 · 长按蓄力拉大坨';
      // 1-2：拉完第一坨后，引导靠近茶几果盘按 E 找吃的
      if(!home.eat&&!home.ownerInRoom&&!(G.pursuit&&G.pursuit.loss>=1000))
        return '去茶几果盘按 E 找点吃的，吃多拉多';
      // 1-3：房东冲进客厅追击时提示冲刺跳跃逃出门口；走来途中提示溜出去
      if(home.ownerInRoom)return '房东闻着味冲出来了！Shift 冲刺 · 空格跳出门口';
      if(home.ownerStormed)return '房东闻着味冲出来了！ · 从门口溜出去';
      return '出去看看街对面的地推摊';
    }
    const rx=rat.x/T,rz=rat.y/T;
    // 1-4：出门第一眼正对「七年零鼠患」地推摊，离远了(>24m)自动隐藏提示
    if(!knocked&&!fleeActive){
      if(Math.hypot(BOOTH.x-rx,BOOTH.z-rz)>24)return '';
      return '按 E 扑翻「零鼠患」地推摊 · 或按 空格 + 左键 跳起来卡空投';
    }
    // 1-5：推销员掉着传单往东逃窜，离推销员远了(>36m)自动隐藏提示
    if(fleeActive&&!fleeArrived){
      if(!promoter||promoter.dead||Math.hypot(promoter.x/T-rx,promoter.y/T-rz)>36)return '';
      if(!G.carSlips&&!G.carCrashes&&!G.carExplodes){
        return '追上推销员！';
      }
      return '顺着白色传单继续往东追进老城东广场';
    }
    // 1-6：抵达老城东广场查勘点，离远了(>32m)自动隐藏提示
    if(plazaBuilt&&!plazaKnocked){
      if(Math.hypot(EAST_PLAZA.x-rx,EAST_PLAZA.z-rz)>32)return '';
      return '老城东广场查勘点 · 按 E 踢翻查勘箱，闹翻老城！';
    }
    return '';
  }

  function activeMarker(){
    if((!G.running||G.over||G.inBuilding||G.floor!==0||G.inHole))return null;
    if(plazaKnocked)return null;
    if(inOldHouseNow())return null; // 屋内极近，全靠电视/果盘/房东自然引导，不需要浮标
    const rx=rat.x/T,rz=rat.y/T;
    if(!knocked&&!fleeActive){
      if(Math.hypot(BOOTH.x-rx,BOOTH.z-rz)<=24)return {x:BOOTH.x,z:BOOTH.z,y:1.95,label:'零鼠患地推摊',maxDist:24};
      return null;
    }
    if(fleeActive&&!fleeArrived){
      if(promoter&&!promoter.dead&&Math.hypot(promoter.x/T-rx,promoter.y/T-rz)<=36){
        const hasBub=!!(promoter.bubble&&promoter.bubble.life>0.05);
        return {x:promoter.x/T,z:promoter.y/T,y:hasBub?3.45:2.55,label:'逃跑推销员',maxDist:36};
      }
      return null;
    }
    if(plazaBuilt&&!plazaKnocked&&Math.hypot(EAST_PLAZA.x-rx,EAST_PLAZA.z-rz)<=32){
      return {x:EAST_PLAZA.x,z:EAST_PLAZA.z,y:2.85,label:'东广场查勘箱',maxDist:32};
    }
    return null;
  }


  function queueActor(owner,baseKind,look,x,z,ang,seed,name){
    const n=spawnUnified(owner,{baseKind,look,x:x*T,y:z*T,ang,seed,name});
    if(n){
      n._openingBooth=true;
      n.post={x:n.x,y:n.y,ang,type:'queue',clock:0,duration:9999,_opening:true};
    }
    return n;
  }
  function spectators(owner,x,z,spots){
    return spots.map(([kind,look,u,v,seed])=>queueActor(owner,kind,look,u,v,Math.atan2(z-v,x-u),seed))
      .filter(Boolean);
  }

  function spawnNormalNpcs(){
    boothNpcOwner={x:BOOTH.x*T,y:BOOTH.z*T};
    promoter=queueActor(boothNpcOwner,'commuter','sales',BOOTH.x+1.05,25.48,-PI/2,1001,'保险地推员');
    // 街坊在西侧围观，东侧留给推销员逃跑。
    neighbors=spectators(boothNpcOwner,BOOTH.x,BOOTH.z-.38,[
      ['walker','elder',BOOTH.x-1.65,25.38,1002],
      ['shopper','shopper',BOOTH.x-.65,25.25,1003]
    ]);
  }

  function ensureBuilt(){
    if(built)return true;
    if(R3.scene){
      const ground=CITYGAME.groundYAt(BOOTH.x*T,BOOTH.z*T);
      ({root,boardMesh,flyersGroup,steamGroup}=OldTownStage.booth(BOOTH,ground,()=>{
        if(!knocked)use({kind:'openingBooth'});
      }));
    }
    spawnNormalNpcs();
    built=true;
    return true;
  }

  function releaseNpcPosts(){
    for(const a of [promoter,...neighbors]){
      if(!a||a.dead)continue;
      if(a.post&&a.post._opening)a.post=null;
      a._openingBooth=false;
    }
  }

  // 推销员一路逃窜时在人行道掉落白色传单面包屑（写实物理线索，哪怕玩家稍落后也能一眼认出他往东逃了）
  function dropTrailFlyer(x,y){
    if(R3.scene)trailGroup=StoryProps.flyer(trailGroup,x,y,CITYGAME.groundYAt(x,y),0xfff6dc);
  }

  // 老城东口广场（86.2, 28.8）：推销员逃来求救的「潮湾保险老城查勘点」，同样 100% 接入正常 G.npcs！
  function ensureEastPlaza(){
    if(plazaBuilt)return;
    plazaBuilt=true;
    if(R3.scene){
      const ground=CITYGAME.groundYAt(EAST_PLAZA.x*T,EAST_PLAZA.z*T);
      ({plazaRoot,plazaCaseMesh}=OldTownStage.plaza(EAST_PLAZA,ground,()=>{
        if(!plazaKnocked)useEastPlaza();
      }));
    }

    const {x,z}=EAST_PLAZA;
    plazaNpcOwner={x:x*T,y:z*T};
    adjuster=queueActor(plazaNpcOwner,'commuter','boss',x,z-.65,PI,1051,'老城查勘组长');
    plazaCrowd=spectators(plazaNpcOwner,x,z,[
      ['walker','worker',x-1.9,z+.8,1052],
      ['shopper','shopper',x+1.7,z+.6,1053]
    ]);
  }

  function startPromoterFlee(){
    if(fleeActive||!promoter||promoter.dead)return;
    fleeActive=true;
    fleeIdx=0;
    fleeArrived=false;
    lastTrailPos={x:promoter.x,y:promoter.y};
    ensureEastPlaza();
  }

  // [E] 扑翻老宅门外「零鼠患」地推摊，或到老城东广场后踢翻查勘箱与拒赔档案！
  function offer(){
    if(G.inBuilding||G.floor!==0||G.over||G.inHole)return null;

    if(built&&!knocked){
      const bx=BOOTH.x*T,bz=(BOOTH.z-0.15)*T;
      const d=Math.hypot(rat.x-bx,rat.y-bz);
      if(d<=2.8*T){
        return {
          kind:'openingBooth',
          label:'扑翻「零鼠患」地推摊',
          name:'潮湾保险地推摊',
          x:bx,
          y:bz,
          d,
          anchor:{x:BOOTH.x-0.5,z:BOOTH.z,base:0.75,r:0.8,h:0.6}
        };
      }
    }
    if(plazaBuilt&&!plazaKnocked){
      const px=EAST_PLAZA.x*T,pz=EAST_PLAZA.z*T;
      const d=Math.hypot(rat.x-px,rat.y-pz);
      if(d<=3.0*T){
        return {
          kind:'openingPlaza',
          label:'踢翻查勘箱与拒赔档案',
          name:'老城查勘点',
          x:px,
          y:pz,
          d,
          anchor:{x:EAST_PLAZA.x,z:EAST_PLAZA.z,base:0.9,r:0.8,h:0.5}
        };
      }
    }
    return null;
  }

  function use(target){
    if(target?.kind==='openingPlaza')return useEastPlaza();
    if(!built||knocked)return false;
    knocked=true;
    knockedAt=G.t||0;
    const bx=BOOTH.x*T,bz=BOOTH.z*T;

    // 1. 音效、粒子与轻微镜头反馈
    {
      burst(bx,bz,16,'#fff6dc',150);
      burst((BOOTH.x+0.4)*T,bz,10,'#ffd252',130); // 赠品鸡蛋全碎了！
    }
    {
      const t0=AU.now();
      AU.noise(t0,0.18,1400,0.12,'lowpass');
      AU.tone(t0+0.03,240,95,0.22,'triangle',0.08);
    }
    C3.kick(0.18,0.14);

    // 2. 释放岗位，推销员短暂摔倒后立刻开启「往东广场逃窜」引导，街坊正常围观拍糊图！
    releaseNpcPosts();
    {
      npcMakeCrowd(bx,bz-0.5*T,12*T,'booth',0.85);
    }
    if(promoter&&!promoter.dead){
      beginHumanSlip(promoter,1.05,85,0); // 顺着人行道向东滑倒。
      promoter.bubble={txt:'我的零鼠患立牌！！快往东边老城广场找查勘组长救命！！',life:3.8,max:3.8};
      startPromoterFlee();
    }
    for(let i=0;i<neighbors.length;i++){
      const n=neighbors[i];
      if(!n||n.dead)continue;
      n.cameraman=true;
      n.flash=1;
      n.bubble={
        txt:i===0?'哈哈！他往东边老城广场跑了，快追上去看热闹！！':'快拍快拍！发同城群肯定爆！',
        life:3.6,max:3.6
      };
    }

    // 3. 掉落赠品零食 + 正式记账 + 上报真实目击到主线因果引擎！
    ItemStore.gift('cheese',(BOOTH.x+0.6)*T,(BOOTH.z-0.45)*T,0);
    Claims.record('satire','openingBooth',{at:{x:BOOTH.x,z:BOOTH.z},asset:{quote:[3200,'老街「零鼠患」地推摊遭掀翻']}});
    TideStory.onAction('openingBooth',bx,bz,0,{forcedWitness:true,camera:true});
    return true;
  }

  function useEastPlaza(){
    if(!plazaBuilt||plazaKnocked)return false;
    plazaKnocked=true;
    plazaKnockedAt=G.t||0;
    const px=EAST_PLAZA.x*T,pz=EAST_PLAZA.z*T;
    burst(px,pz,18,'#fff6dc',165);
    {
      const t0=AU.now();
      AU.noise(t0,0.2,1200,0.13,'lowpass');
      AU.tone(t0+0.02,210,82,0.24,'triangle',0.09);
    }
    C3.kick(0.2,0.15);

    for(const a of [adjuster,...plazaCrowd]){
      if(!a||a.dead)continue;
      a._openingBooth=false;
      if(a.post&&a.post._opening)a.post=null;
    }
    npcMakeCrowd(px,pz,14*T,'plaza',0.85);
    if(adjuster&&!adjuster.dead){
      beginHumanSlip(adjuster,1.05,0,-55); // 朝北侧主干道摔去。
      adjuster.bubble={txt:'我的拒赔档案全飞了！！快往北上大路逃进东边骑楼找外派公关！！',life:4.2,max:4.2};
    }
    for(const n of plazaCrowd){
      if(!n||n.dead)continue;
      n.cameraman=true;n.flash=1;
      n.bubble={txt:'全拍下来了！！东边骑楼和中央站 12 米大屏马上要炸锅了！！',life:4.0,max:4.0};
    }
    Claims.record('satire','eastPlaza',{at:{x:EAST_PLAZA.x,z:EAST_PLAZA.z},asset:{quote:[12800,'老城查勘点档案箱遭当众踢翻']}});
    TideStory.onAction('eastPlaza',px,pz,0,{forcedWitness:true,camera:true});
    startArcade(adjuster);
    UI3.toast('老城防线彻底崩溃！追着逃跑的查勘组长杀进东边骑楼街市！','good',4.2);
    return true;
  }

  function start(){
    // 早餐随本局街面一起登记。机场开局也应留在老街，人物和摊位按距离激活。
    ItemStore.dropFood({type:'cheese',x:BOOTH.foodX*T,y:(BOOTH.foodZ-.45)*T,floor:0},
      WorldManager.streetActors().foods);
  }

  function update(dt){
    // 玩家在老城区附近（95格内）即保持老街地推摊存在
    const rx=(rat.x/T);
    const rz=(rat.y/T);
    const dBooth=Math.hypot(rx-BOOTH.x,rz-BOOTH.z);
    if(dBooth<95&&!built)ensureBuilt();
    if(!built)return;

    const showStreet=WorldManager.streetVisible();
    if(root)root.visible=showStreet;

    // 蒸笼白汽缓慢飘动
    const now=G.t||0;
    if(steamGroup&&root?.visible){
      steamGroup.children.forEach((p,i)=>{
        const u=((now*0.45+i*0.25)%1);
        p.position.set(Math.sin(now*1.5+i*1.9)*0.12,u*0.75,Math.cos(now*1.3+i)*0.08);
        const s=0.6+u*1.1;
        p.scale.setScalar(s);
        p.material.opacity=(1-u)*0.28;
      });
    }

    const inHouse=inOldHouseNow();
    if(inHouse){
      if(!home.poop&&(G.total>0||G.poops.some(p=>p.fromRat)))home.poop=true;
      if(toastStage===0&&home.poop){
        toastStage=1;
        UI3.toast('干得漂亮！第一坨留在地毯上了','good',2.2);
      }else if(toastStage===1&&home.eat){
        toastStage=2;
        UI3.toast('吃饱补料了！味道正飘进卧室…','good',2.4);
      }
    }
    if(inHouse&&(!home.ownerStormed||!home.ownerInRoom)){
      const homeOwner=G.owners.find(o=>!o.dead&&o.houseLabel==='你自己的窝');
      const roomMessy=home.poop&&(home.eat||G.pursuit.loss>=1000||houseActionAt>=0&&now-houseActionAt>=4);
      if(homeOwner&&roomMessy&&!home.ownerStormed){
        home.ownerStormed=true;
        homeOwner.state='patrol';
        homeOwner.t=0;
        homeOwner.awakeT=0;
        homeOwner.path=[];
        homeOwner.pathT=0;
        homeOwner.torch=1;
        homeOwner.scriptGoal={x:HX(18.5)*T,y:HY(11.5)*T};
        homeOwner.bubble={txt:'客厅什么味道这么冲？！谁把我家地毯弄脏了？！',life:3.8,max:3.8};
        sfx.ownerWake();
        TideStory.onAction('ownerWake',homeOwner.x,homeOwner.y,0,{wokeOwner:true});
      }
      if(homeOwner&&(homeOwner.state==='chase'||homeOwner.state==='slip'||home.ownerStormed&&homeOwner.x>=HX(12.2)*T&&homeOwner.y>=HY(8)*T)){
        home.ownerInRoom=true;
      }
    }

    // 地推员在门外招呼街坊。
    if(!knocked&&inHouse&&!outsideCuePlayed&&now>=nextHorn){
      outsideCuePlayed=true;
      if(promoter&&!promoter.dead){
        promoter.bubble={txt:'潮湾保险！老城七年零鼠患，出门办单送土鸡蛋啦！',life:4.2,max:4.2};
      }
      {
        const t0=AU.now();
        AU.tone(t0,520,640,0.11,'triangle',0.032);
        AU.tone(t0+0.13,640,580,0.14,'triangle',0.028);
      }
    }

    // 玩家还没走出老宅前，保护门外地推员不被路过车辆噪音提前吓跑；走出门靠近地推摊后，若被拉屎/空投/撞摊吓倒也照常开启追逃！
    if(!knocked&&!fleeActive&&promoter&&!promoter.dead&&inHouse){
      promoter.fear=0;
    }
    if(!fleeActive&&!inHouse&&dBooth<18&&promoter&&!promoter.dead&&(promoter.state==='slip'||promoter.state==='flee'||promoter.fear>0.65)){
      releaseNpcPosts();
      startPromoterFlee();
    }

    // 推销员真实逃窜引导（100% 走正常 npcFlee 状态机 + 橡胶筋伴跑 + 沿途掉白传单 + 冲进老城东广场求救）
    if(fleeActive&&!fleeArrived&&promoter){
      if(promoter.dead){
        fleeActive=false;
      }else if(promoter.state!=='slip'&&promoter.state!=='downed'&&promoter.state!=='burn'&&promoter.state!=='poopBuried'){
        // 自动跳过已经越过的西侧路径点，防止被车撞飞或绕路后折返
        while(fleeIdx<FLEE_PATH.length-1&&promoter.x>=FLEE_PATH[fleeIdx][0]*T-2.2*T)fleeIdx++;
        const wp=FLEE_PATH[Math.min(fleeIdx,FLEE_PATH.length-1)];
        const gx=wp[0]*T,gy=wp[1]*T;
        const dGoal=Math.hypot(promoter.x-gx,promoter.y-gy);
        const dPlaza=Math.hypot(promoter.x-EAST_PLAZA.x*T,promoter.y-EAST_PLAZA.z*T);
        if(dPlaza<3.8*T||(fleeIdx===FLEE_PATH.length-1&&dGoal<2.8*T)){
          // 抵达老城东口查勘广场！留在组长身边持续对峙演出（绝不瞬间变成闲逛路人出戏！）
          fleeArrived=true;
          fleeActive=false;
          promoter.fleeGoal=null;
          promoter.fleeWait=false;
          promoter.state='walk';
          promoter.fear=0.2;
          promoter._openingBooth=true;
          promoter.post={x:(EAST_PLAZA.x-1.25)*T,y:(EAST_PLAZA.z-0.55)*T,ang:0,type:'queue',clock:0,duration:9999,_opening:true};
          promoter.bubble={txt:'组长！！老宅门口零鼠患摊被大老鼠掀了，它一路追到这儿了！！',life:4.2,max:4.2};
          if(adjuster&&!adjuster.dead){
            adjuster.bubble={txt:'慌什么！守住查勘箱不签字就还是零赔付——别让它往东边骑楼跑！！',life:4.2,max:4.2};
          }
          for(const n of plazaCrowd){
            if(!n||n.dead)continue;
            n.cameraman=true;n.flash=1;
            n.bubble={txt:'拍到了拍到了！！老城东广场也有这只大老鼠！！',life:3.6,max:3.6};
          }
        }else if(dGoal<2.6*T&&fleeIdx<FLEE_PATH.length-1){
          fleeIdx++;
        }
        if(fleeActive&&!fleeArrived){
          const cur=FLEE_PATH[Math.min(fleeIdx,FLEE_PATH.length-1)];
          promoter.fleeGoal={x:cur[0]*T,y:cur[1]*T};
          promoter.state='flee';
          promoter.fear=Math.max(promoter.fear||0,1.15);
          promoter.t=Math.min(promoter.t||0,1.5); // 防止在抵达广场前自动退出逃跑状态
          const dRat=Math.hypot(promoter.x-rat.x,promoter.y-rat.y);
          const lostSight=dRat>5.0*T&&!lineOfSight(rat.x,rat.y,promoter.x,promoter.y);
          // 橡胶筋伴跑 + 拐角视线等待：若玩家落后超过 10.5 格或脱离视线，推销员原地喘气回头喊话等玩家追近，绝不跑丢！
          if(dRat>10.5*T||lostSight){
            promoter.fleeWait=true;
            if(now>=nextFleeBark){
              nextFleeBark=now+3.2;
              promoter.bubble={txt:'呼…呼…快往东边老城查勘广场跑！那老鼠没追上来吧？！',life:2.9,max:2.9};
            }
          }else{
            if(promoter.fleeWait&&now>=nextFleeBark-1.0){
              nextFleeBark=now+3.0;
              promoter.bubble={txt:'妈呀它又追上来了！！东边查勘组长救命啊！！',life:2.8,max:2.8};
            }
            promoter.fleeWait=false;
          }
          // 每跑 4.5 格在人行道掉落一张白色宣传单，形成物理面包屑路径
          if(!lastTrailPos||Math.hypot(promoter.x-lastTrailPos.x,promoter.y-lastTrailPos.y)>4.5*T){
            lastTrailPos={x:promoter.x,y:promoter.y};
            dropTrailFlyer(promoter.x,promoter.y);
          }
        }
      }
    }

    // 推销员抵达东广场后，在玩家踢翻查勘箱前，与查勘组长持续保持角色对峙对话（绝不切回无感路人！）
    if(fleeArrived&&plazaBuilt&&!plazaKnocked&&now>=nextTalk){
      const dPl=Math.hypot(rx-EAST_PLAZA.x,rz-EAST_PLAZA.z);
      if(dPl<28){
        nextTalk=now+3.8;
        const step=talkStep++;
        if(step%2===0&&promoter&&!promoter.dead&&promoter.state==='walk'){
          promoter.bubble={txt:step%4===0?'组长它就在前面盯着咱们的查勘箱呢！！':'我的零鼠患立牌全碎了，这个月绩效完蛋了！！',life:3.4,max:3.4};
        }else if(adjuster&&!adjuster.dead&&adjuster.state==='walk'){
          adjuster.bubble={txt:step%4===1?'死守查勘箱！只要拒赔单没飞，对外就咬死零鼠患！':'别慌，我马上叫骑楼外派公关来压热搜！',life:3.4,max:3.4};
        }
      }
    }

    if(plazaRoot)plazaRoot.visible=showStreet;
    if(trailGroup)trailGroup.visible=showStreet;
    if(plazaKnocked&&plazaCaseMesh){
      const u=Math.min(1,(now-plazaKnockedAt)/0.3);
      plazaCaseMesh.position.y=-u*0.75;
      plazaCaseMesh.rotation.z=u*1.35;
    }

    // 摊位正常营业期间，地推员与两位街坊自然一唱一和（会根据玩家是否真弄脏老宅切换台词！）
    if(!knocked&&dBooth<30&&now>=nextTalk){
      nextTalk=now+4.0;
      const messed=!!TideStory.state.facts.homeMess;
      const step=talkStep++;
      if(step%2===0&&promoter&&!promoter.dead&&promoter.state==='walk'){
        const pool=messed?PROMO_HOME_MESS:PROMO_CALM;
        promoter.bubble={txt:pool[Math.floor(step/2)%pool.length],life:3.5,max:3.5};
      }else{
        const alive=neighbors.filter(n=>n&&!n.dead&&n.state==='walk');
        if(alive.length){
          const nb=alive[Math.floor(step/2)%alive.length];
          const pool=messed?NEIGHBOR_HOME_MESS:NEIGHBOR_CALM;
          nb.bubble={txt:pool[Math.floor(step/2)%pool.length],life:3.4,max:3.4};
        }
      }
    }

    // 被扑翻后的立牌倾倒与传单飞散动画
    if(knocked){
      const age=now-knockedAt;
      if(boardMesh){
        const u=Math.min(1,age/0.32);
        boardMesh.rotation.x=-u*(PI*0.48);
        boardMesh.position.y=0.04;
      }
      if(flyersGroup){
        flyersGroup.visible=age>=0&&age<3.5;
        if(flyersGroup.visible){
          const u=age/3.5;
          flyersGroup.children.forEach((s,i)=>{
            const a=i*0.64-1.2;
            const r=0.3+u*(1.6+(i%3)*0.45);
            const h=0.85+Math.sin(Math.min(1,u*1.3)*PI)*0.8-u*0.82;
            s.position.set(Math.cos(a)*r,Math.max(0.03,h),Math.sin(a)*r-0.3);
            s.rotation.set(age*3+i,age*2.2,age*4);
          });
        }
      }
    }
  }

  return {
    start,cleanup,reset,update,offer,use,onPlayerEvent,tutorialPrompt,activeMarker,BOOTH,EAST_PLAZA,FLEE_PATH,
    get built(){return built;},
    get knocked(){return knocked;},
    get fleeActive(){return fleeActive;},
    get fleeArrived(){return fleeArrived;},
    get plazaBuilt(){return plazaBuilt;},
    get plazaKnocked(){return plazaKnocked;},
    get promoter(){return promoter;},
    get adjuster(){return adjuster;},
    get neighbors(){return neighbors;},
    home
  };
}
