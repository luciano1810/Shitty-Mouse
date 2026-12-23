// 第 1 章开局场景引导：老宅南门外正对面马路边的「潮湾保险 · 七年零鼠患」地推小摊 + 早点蒸笼摊
// 100% 接入正常 G.npcs 系统（真实行人、真实滑倒/惊慌/围观/拍照/避火/保龄球），零假人、零UI任务框。
const OpeningScene=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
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

  let runOwner=null;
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
  let tutDone={poop:false,eat:false,ownerStormed:false,ownerInRoom:false,exited:false,booth:false,car:false,plaza:false};
  let tutToastStage=0;
  let houseActionAt=-99;
  let boothNpcOwner=null;
  let plazaNpcOwner=null;

  function cleanup(){
    if(root&&typeof R3!=='undefined'&&R3.scene){
      try{R3.scene.remove(root);}catch(_){}
      try{if(typeof RIG!=='undefined'&&RIG.disposeModel)RIG.disposeModel(root);}catch(_){}
    }
    if(trailGroup&&typeof R3!=='undefined'&&R3.scene){
      try{R3.scene.remove(trailGroup);}catch(_){}
      try{if(typeof RIG!=='undefined'&&RIG.disposeModel)RIG.disposeModel(trailGroup);}catch(_){}
    }
    if(plazaRoot&&typeof R3!=='undefined'&&R3.scene){
      try{R3.scene.remove(plazaRoot);}catch(_){}
      try{if(typeof RIG!=='undefined'&&RIG.disposeModel)RIG.disposeModel(plazaRoot);}catch(_){}
    }
    root=null;boardMesh=null;flyersGroup=null;steamGroup=null;trailGroup=null;plazaRoot=null;plazaCaseMesh=null;
    if(typeof EventNPCs!=='undefined'){
      if(boothNpcOwner){boothNpcOwner._removed=true;EventNPCs.clear(boothNpcOwner);}
      if(plazaNpcOwner){plazaNpcOwner._removed=true;EventNPCs.clear(plazaNpcOwner);}
    }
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
    runOwner=typeof G!=='undefined'?G.pursuit:null;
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
    tutDone={poop:false,eat:false,ownerStormed:false,ownerInRoom:false,exited:false,booth:false,car:false,plaza:false};
    tutToastStage=0;
    houseActionAt=-99;
  }

  function onPlayerEvent(kind){
    const now=(typeof G!=='undefined'?G.t:0)||0;
    if(kind==='drop'||kind==='poop'){
      tutDone.poop=true;
      if(houseActionAt<0&&inOldHouseNow())houseActionAt=now;
    }
    if(kind==='eat'){
      tutDone.eat=true;
      if(inOldHouseNow())houseActionAt=Math.min(houseActionAt<0?now:houseActionAt,now);
    }
    if(kind==='ownerSlip')tutDone.ownerInRoom=true;
    if(kind==='carSlip'||kind==='carCrash'||kind==='carExplode')tutDone.car=true;
  }

  function inOldHouseNow(){
    if(typeof G==='undefined'||G.inBuilding||G.floor!==0||typeof rat==='undefined'||typeof HX!=='function'||typeof HY!=='function')return false;
    const rx=rat.x/T,rz=rat.y/T;
    return rx>=HX(0)&&rx<=HX(HOUSE.iw)&&rz>=HY(0)&&rz<=HY(HOUSE.ih);
  }

  // 接入现有下方 HUD 提示（result.hud.prompt）：随第 1 章 6 幕剧情自然弹出，做完即切换/消失，绝不锁操作！
  function tutorialPrompt(){
    if(typeof G==='undefined'||!G.running||G.over||G.inPipe||G.inHole||G.inBuilding||G.floor!==0)return '';
    if(typeof rat==='undefined'||tutDone.plaza)return '';
    if(typeof TideStory!=='undefined'&&TideStory.chapter>=2)return '';
    const now=G.t||0;
    if(now<1.0)return '';

    const inHouse=inOldHouseNow();
    if(!inHouse&&rat.y/T>=21.2)tutDone.exited=true;
    if(G.total>0||(Array.isArray(G.poops)&&G.poops.some(p=>p.fromRat)))tutDone.poop=true;
    if(G.carSlips>0||G.carCrashes>0||G.carExplodes>0)tutDone.car=true;
    const homeOwner=Array.isArray(G.owners)?G.owners.find(o=>o&&o.houseLabel==='你自己的窝'):null;
    // 严格同步真实房东位置：只有房东真的踏进客厅或进入 chase 追击状态，才显示“房东抄起扫把冲出来了！”
    if(homeOwner&&!homeOwner.dead){
      const inLiving=typeof HX==='function'&&homeOwner.x>=HX(12.2)*T&&homeOwner.y>=HY(8.0)*T;
      if(homeOwner.state==='chase'||(tutDone.ownerStormed&&inLiving)){
        tutDone.ownerInRoom=true;
      }
    }

    // 1-1：客厅正对电视播报《七年零鼠患》时，引导拉出第一坨！
    if(inHouse&&!tutDone.poop){
      return '左键拉屎 · 长按蓄力拉大坨';
    }
    // 1-2：拉完第一坨后，引导靠近茶几果盘按 E 找吃的
    if(inHouse&&!tutDone.eat&&!tutDone.ownerInRoom&&!(G.pursuit&&G.pursuit.loss>=1000)){
      return '去茶几果盘按 E 找点吃的，吃多拉多';
    }
    // 1-3：房东真的冲进客厅追击时提示冲刺跳跃逃出门口；房东还在走来途中则提示从门口溜出去！
    if(inHouse){
      if(tutDone.ownerInRoom){
        return '房东闻着味冲出来了！Shift 冲刺 · 空格跳出门口';
      }
      if(tutDone.ownerStormed){
        return '房东闻着味冲出来了！ · 从门口溜出去';
      }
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
      if(!tutDone.car){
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
    if(typeof G==='undefined'||!G.running||G.over||G.inBuilding||G.floor!==0||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(tutDone.plaza)return null;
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

  function buildMesh(){
    if(typeof THREE==='undefined'||typeof R3==='undefined'||!R3.scene||typeof RIG==='undefined')return null;
    const g=new THREE.Group();
    g.name='story:opening_booth';
    const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(BOOTH.x*T,BOOTH.z*T)||0):0;
    g.position.set(BOOTH.x,gy,BOOTH.z);

    const parts=[];
    const box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
    const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z);

    // 1. 潮湾保险折叠地推桌 + 蓝色桌布 + 一叠传单 + 赠品鸡蛋纸箱
    box(0x1b4e6e,0,0.40,0,1.46,0.72,0.56);         // 深蓝桌布裙摆
    box(0xf4ead2,0,0.78,0,1.52,0.06,0.60);         // 桌面
    box(0xd99b38,0,0.52,-0.29,1.22,0.22,0.03);     // 桌前金字横条装饰
    // 桌面宣传单与小喇叭
    box(0xfff8e8,-0.34,0.84,-0.04,0.30,0.06,0.22);
    box(0xfff8e8,0.02,0.83,0.05,0.26,0.04,0.20,0,0.18);
    // 赠品土鸡蛋盒
    box(0xc89a64,0.44,0.92,0,0.38,0.22,0.28);
    for(let i=-1;i<=1;i++){
      cyl(0xf2d9b1,0.44+i*0.09,1.05,-0.05,0.035,0.06);
      cyl(0xf2d9b1,0.44+i*0.09,1.05,0.05,0.035,0.06);
    }

    // 2. 紧挨在西侧 3.3 米处的老街早点蒸笼摊（拆成独立子组，各自具备紧贴实心碰撞与独立可破坏！）
    const fx=BOOTH.foodX-BOOTH.x,fz=BOOTH.foodZ-BOOTH.z;
    const baseMesh=RIG.meshOf(parts,RIG.matBody());
    baseMesh.name='story:opening_pr_table';
    baseMesh.castShadow=true;baseMesh.receiveShadow=true;
    g.add(baseMesh);

    const sParts=[];
    const sBox=(c,x,y,z,w,h,d)=>RIG.addPart(sParts,RIG.boxG(w,h,d),c,x,y,z,0,0,0);
    const sCyl=(c,x,y,z,r,h)=>RIG.addPart(sParts,RIG.cylG(r,r,h,12),c,x,y,z);
    sBox(0x7c4e2e,0,0.42,0,1.15,0.84,0.58);
    sBox(0xd6bfa0,0,0.86,0,1.22,0.06,0.64);
    for(const ox of [-0.26,0.22]){
      for(let s=0;s<3;s++){
        sCyl(0xcba168,ox,0.96+s*0.14,0,0.19,0.13);
      }
      sCyl(0xdeb980,ox,1.35,0,0.195,0.04);
    }
    const steamerMesh=RIG.meshOf(sParts,RIG.matBody());
    steamerMesh.name='story:opening_steamer_stall';
    steamerMesh.position.set(fx,0,fz);
    steamerMesh.castShadow=true;steamerMesh.receiveShadow=true;
    g.add(steamerMesh);
    g._noDynamicSolid=true; // 由两个独立子摊各自注册紧贴碰撞与独立破坏，避免两摊中间产生空气墙
    if(typeof CITYPARTS!=='undefined'&&CITYPARTS.registerGroup){
      g.updateMatrixWorld?.(true);
      CITYPARTS.registerGroup(baseMesh,{type:'booth',scope:'street',beforeBreak:()=>{if(!knocked)use({kind:'openingBooth'});}});
      CITYPARTS.registerGroup(steamerMesh,{type:'foodStall',scope:'street'});
    }

    // 3. 独立可扑倒的「七年零鼠患」A字立牌（被扑翻时会真的向前拍倒在地上！）
    const bParts=[];
    const bBox=(c,x,y,z,w,h,d,rx=0)=>RIG.addPart(bParts,RIG.boxG(w,h,d),c,x,y,z,rx,0,0);
    bBox(0x163d59,0,0.68,0,0.88,1.24,0.07,0.12);
    bBox(0xf7edd5,0,0.70,-0.04,0.78,1.06,0.03,0.12);
    bBox(0xc93b3b,0,0.98,-0.05,0.72,0.22,0.03,0.12); // 顶部醒目红条「零鼠患」
    bBox(0xd99b38,0,0.52,-0.05,0.66,0.12,0.03,0.12);
    bBox(0x163d59,0,0.64,0.22,0.84,1.18,0.05,-0.16); // 后支架
    boardMesh=RIG.meshOf(bParts,RIG.matBody());
    boardMesh.position.set(-1.12,0,0.04);
    boardMesh.castShadow=true;boardMesh.receiveShadow=true;
    g.add(boardMesh);

    // 4. 扑翻时漫天飞散的传单碎片
    flyersGroup=new THREE.Group();
    flyersGroup.visible=false;
    for(let i=0;i<10;i++){
      const sheet=new THREE.Mesh(RIG.boxG(0.20,0.005,0.15),new THREE.MeshLambertMaterial({color:0xfff6de}));
      flyersGroup.add(sheet);
    }
    g.add(flyersGroup);

    // 5. 早点蒸笼顶部轻柔白汽（克制写实，纯生活气息）
    steamGroup=new THREE.Group();
    steamGroup.position.set(fx,1.46,fz);
    for(let i=0;i<4;i++){
      const puff=new THREE.Mesh(
        RIG.sphG(0.11,7,5),
        new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.28,depthWrite:false})
      );
      steamGroup.add(puff);
    }
    g.add(steamGroup);

    R3.add(g);
    return g;
  }

  function spawnUnified(owner,opts){
    if(typeof EventNPCs!=='undefined'&&EventNPCs.spawn){
      return EventNPCs.spawn(owner,{indoor:false,floor:0,ai:'native',...opts});
    }
    if(typeof spawnNPC!=='function'||typeof G==='undefined'||!Array.isArray(G.npcs))return null;
    const n=spawnNPC(opts.baseKind||'commuter',opts.x/T,opts.y/T,{seed:opts.seed});
    if(n){n.x=opts.x;n.y=opts.y;n.floor=0;if(opts.name)n.name=opts.name;if(opts.ang!=null)n.ang=opts.ang;G.npcs.push(n);}
    return n;
  }

  function spawnNormalNpcs(){
    boothNpcOwner={x:BOOTH.x*T,y:BOOTH.z*T};

    // 1. 潮湾保险地推员：100% 接入统一 EventNPCs + G.npcs 系统，站在地推桌东侧开阔人行道上（避开桌体碰撞与车道），绝不会被车提前撞走或卡墙！
    promoter=spawnUnified(boothNpcOwner,{
      baseKind:'commuter',look:'sales',name:'保险地推员',
      x:(BOOTH.x+1.05)*T,y:25.48*T,ang:-PI/2,seed:1001
    });
    if(promoter){
      promoter._openingBooth=true;
      promoter.post={x:(BOOTH.x+1.05)*T,y:25.48*T,ang:-PI/2,type:'queue',clock:0,duration:9999,_opening:true};
    }

    // 2. 两名围观听吹牛的正常老街街坊：站在地推摊西侧听讲，把东侧逃跑通道完全留空！
    const spots=[
      {kind:'walker',look:'elder',x:BOOTH.x-1.65,z:25.38,seed:1002},
      {kind:'shopper',look:'shopper',x:BOOTH.x-0.65,z:25.25,seed:1003}
    ];
    for(const sp of spots){
      const look=Math.atan2((BOOTH.z-0.38)-sp.z,BOOTH.x-sp.x);
      const n=spawnUnified(boothNpcOwner,{
        baseKind:sp.kind,look:sp.look,x:sp.x*T,y:sp.z*T,ang:look,seed:sp.seed
      });
      if(!n)continue;
      n._openingBooth=true;
      n.post={x:sp.x*T,y:sp.z*T,ang:look,type:'queue',clock:0,duration:9999,_opening:true};
      neighbors.push(n);
    }

    // 3. 在早点蒸笼摊旁放 1 份真实可偷吃的街头食物，满足老鼠出门本能！
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      const f=makeFood('cheese',BOOTH.foodX*T,(BOOTH.foodZ-0.45)*T,0);
      if(f)G.foods.push(f);
    }
  }

  function ensureBuilt(){
    if(built)return true;
    root=buildMesh();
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
    if(typeof THREE==='undefined'||typeof R3==='undefined'||!R3.scene||typeof RIG==='undefined')return;
    if(!trailGroup){
      trailGroup=new THREE.Group();
      trailGroup.name='story:promoter_flyer_trail';
      R3.add(trailGroup);
    }
    if(trailGroup.children.length>=16)return;
    const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(x,y)||0):0;
    const sheet=new THREE.Mesh(
      RIG.boxG(0.24,0.005,0.17),
      new THREE.MeshLambertMaterial({color:0xfff6dc})
    );
    sheet.position.set(x/T+(Math.random()-0.5)*0.35,gy+0.015,y/T+(Math.random()-0.5)*0.35);
    sheet.rotation.y=Math.random()*PI;
    trailGroup.add(sheet);
  }

  // 老城东口广场（86.2, 28.8）：推销员逃来求救的「潮湾保险老城查勘点」，同样 100% 接入正常 G.npcs！
  function ensureEastPlaza(){
    if(plazaBuilt)return;
    plazaBuilt=true;
    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:east_plaza_station';
      const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(EAST_PLAZA.x*T,EAST_PLAZA.z*T)||0):0;
      g.position.set(EAST_PLAZA.x,gy,EAST_PLAZA.z);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,0);
      // 查勘折叠工作台 + 蓝白遮阳亭架 + 保险徽标板
      box(0x1b4e6e,0,0.42,0,1.6,0.76,0.68);
      box(0xf4ead2,0,0.82,0,1.66,0.06,0.74);
      box(0xd99b38,0,0.56,-0.35,1.3,0.20,0.03);
      for(const sx of [-0.95,0.95])for(const sz of [-0.55,0.55]){
        box(0x2d3a48,sx,1.15,sz,0.06,2.3,0.06);
      }
      box(0x163d59,0,2.32,0,2.15,0.14,1.35);
      box(0xf4ead2,0,2.24,0,2.05,0.05,1.25);
      const base=RIG.meshOf(parts,RIG.matBody());
      base.castShadow=true;base.receiveShadow=true;
      g.add(base);

      // 桌上可踢翻的查勘工具箱与成摞理赔拒赔单
      const cParts=[];
      RIG.addPart(cParts,RIG.boxG(0.46,0.28,0.32),0xc93b3b,-0.32,0.98,0);
      RIG.addPart(cParts,RIG.boxG(0.36,0.14,0.26),0xfff6dc,0.34,0.91,0.04,0,0.15,0);
      plazaCaseMesh=RIG.meshOf(cParts,RIG.matBody());
      plazaCaseMesh.castShadow=true;
      g.add(plazaCaseMesh);
      R3.add(g);
      plazaRoot=g;
      if(typeof CITYPARTS!=='undefined'&&CITYPARTS.registerGroup){
        g.updateMatrixWorld?.(true);
        CITYPARTS.registerGroup(g,{type:'booth',scope:'street',beforeBreak:()=>{if(!plazaKnocked)useEastPlaza();}});
      }
    }

    plazaNpcOwner={x:EAST_PLAZA.x*T,y:EAST_PLAZA.z*T};
    adjuster=spawnUnified(plazaNpcOwner,{
      baseKind:'commuter',look:'boss',name:'老城查勘组长',
      x:EAST_PLAZA.x*T,y:(EAST_PLAZA.z-0.65)*T,ang:PI,seed:1051
    });
    if(adjuster){
      adjuster._openingBooth=true;
      adjuster.post={x:EAST_PLAZA.x*T,y:(EAST_PLAZA.z-0.65)*T,ang:PI,type:'queue',clock:0,duration:9999,_opening:true};
    }
    const spots=[
      {kind:'walker',look:'worker',x:EAST_PLAZA.x-1.9,z:EAST_PLAZA.z+0.8,seed:1052},
      {kind:'shopper',look:'shopper',x:EAST_PLAZA.x+1.7,z:EAST_PLAZA.z+0.6,seed:1053}
    ];
    for(const sp of spots){
      const look=Math.atan2(EAST_PLAZA.z-sp.z,EAST_PLAZA.x-sp.x);
      const n=spawnUnified(plazaNpcOwner,{
        baseKind:sp.kind,look:sp.look,x:sp.x*T,y:sp.z*T,ang:look,seed:sp.seed
      });
      if(!n)continue;
      n._openingBooth=true;
      n.post={x:sp.x*T,y:sp.z*T,ang:look,type:'queue',clock:0,duration:9999,_opening:true};
      plazaCrowd.push(n);
    }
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
    if(typeof G==='undefined'||G.inBuilding||G.floor!==0||G.over||G.inHole||G.inPipe)return null;
    if(typeof rat==='undefined')return null;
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
    if(typeof burst==='function'){
      burst(bx,bz,16,'#fff6dc',150);
      burst((BOOTH.x+0.4)*T,bz,10,'#ffd252',130); // 赠品鸡蛋全碎了！
    }
    if(typeof AU!=='undefined'&&AU.now){
      const t0=AU.now();
      AU.noise(t0,0.18,1400,0.12,'lowpass');
      AU.tone(t0+0.03,240,95,0.22,'triangle',0.08);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.18,0.14);

    // 2. 释放岗位，推销员短暂摔倒后立刻开启「往东广场逃窜」引导，街坊正常围观拍糊图！
    releaseNpcPosts();
    if(typeof npcMakeCrowd==='function'){
      npcMakeCrowd(bx,bz-0.5*T,12*T,'booth',0.85);
    }
    if(promoter&&!promoter.dead){
      promoter.state='slip';
      promoter.slipT=1.05;
      promoter.slipVx=85;  // 顺着人行道往东滑倒（绝不滑进北侧机动车道被车撞飞），起身立刻向东狂奔！
      promoter.slipVy=0;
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
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('cheese',(BOOTH.x+0.6)*T,(BOOTH.z-0.45)*T,0));
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','openingBooth',{at:{x:BOOTH.x,z:BOOTH.z},asset:{quote:[3200,'老街「零鼠患」地推摊遭掀翻']}});
    }
    if(typeof TideStory!=='undefined'&&TideStory.onAction){
      TideStory.onAction('openingBooth',bx,bz,0,{forcedWitness:true,camera:true});
    }
    tutDone.booth=true;
    return true;
  }

  function useEastPlaza(){
    if(!plazaBuilt||plazaKnocked)return false;
    plazaKnocked=true;
    plazaKnockedAt=G.t||0;
    tutDone.plaza=true;
    const px=EAST_PLAZA.x*T,pz=EAST_PLAZA.z*T;
    if(typeof burst==='function')burst(px,pz,18,'#fff6dc',165);
    if(typeof AU!=='undefined'&&AU.now){
      const t0=AU.now();
      AU.noise(t0,0.2,1200,0.13,'lowpass');
      AU.tone(t0+0.02,210,82,0.24,'triangle',0.09);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.2,0.15);

    for(const a of [adjuster,...plazaCrowd]){
      if(!a||a.dead)continue;
      a._openingBooth=false;
      if(a.post&&a.post._opening)a.post=null;
    }
    if(typeof npcMakeCrowd==='function')npcMakeCrowd(px,pz,14*T,'plaza',0.85);
    if(adjuster&&!adjuster.dead){
      adjuster.state='slip';
      adjuster.slipT=1.05;
      adjuster.slipVx=0;adjuster.slipVy=-55; // 顺势朝北侧主干道摔去，起身立刻沿大路向东狂奔，全程在玩家视野内
      adjuster.bubble={txt:'我的拒赔档案全飞了！！快往北上大路逃进东边骑楼找外派公关！！',life:4.2,max:4.2};
    }
    for(const n of plazaCrowd){
      if(!n||n.dead)continue;
      n.cameraman=true;n.flash=1;
      n.bubble={txt:'全拍下来了！！东边骑楼和中央站 12 米大屏马上要炸锅了！！',life:4.0,max:4.0};
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','eastPlaza',{at:{x:EAST_PLAZA.x,z:EAST_PLAZA.z},asset:{quote:[12800,'老城查勘点档案箱遭当众踢翻']}});
    }
    if(typeof TideStory!=='undefined'&&TideStory.onAction){
      TideStory.onAction('eastPlaza',px,pz,0,{forcedWitness:true,camera:true});
    }
    if(typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.startFromEastPlaza){
      Chapter2Arcade.startFromEastPlaza(adjuster);
    }
    if(typeof UI3!=='undefined'&&UI3.toast){
      UI3.toast('老城防线彻底崩溃！追着逃跑的查勘组长杀进东边骑楼街市！','good',4.2);
    }
    return true;
  }

  function update(dt){
    if(typeof G==='undefined'||!G.running||G.over)return;
    if(runOwner!==G.pursuit){
      reset();
      return;
    }

    // 玩家在老城区附近（95格内）即保持老街地推摊存在
    const rx=typeof rat!=='undefined'?rat.x/T:BOOTH.x;
    const rz=typeof rat!=='undefined'?rat.y/T:BOOTH.z;
    const dBooth=Math.hypot(rx-BOOTH.x,rz-BOOTH.z);
    if(dBooth<95&&!built)ensureBuilt();
    if(!built)return;

    if(root)root.visible=!G.inBuilding&&G.floor===0;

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

    // 第 1 章 1-1 / 1-2 轻度反馈提示（绝不刷屏）
    if(tutToastStage===0&&tutDone.poop&&inOldHouseNow()){
      tutToastStage=1;
      if(typeof UI3!=='undefined'&&UI3.toast)UI3.toast('干得漂亮！第一坨留在地毯上了','good',2.2);
    }else if(tutToastStage===1&&tutDone.eat&&inOldHouseNow()){
      tutToastStage=2;
      if(typeof UI3!=='undefined'&&UI3.toast)UI3.toast('吃饱补料了！味道正飘进卧室…','good',2.4);
    }
    // 玩家在客厅拉了屎并吃料/惹了扫地机后，真正驱动老宅房东从卧室/厨房抄起扫把冲进客厅查看并追击！
    const roomMessy=tutDone.poop&&(tutDone.eat||(G.pursuit&&G.pursuit.loss>=1000)||(houseActionAt>=0&&now-houseActionAt>=4.0));
    if(inOldHouseNow()&&roomMessy&&!tutDone.ownerStormed){
      const homeOwner=Array.isArray(G.owners)?G.owners.find(o=>o&&!o.dead&&o.houseLabel==='你自己的窝'):null;
      if(homeOwner){
        tutDone.ownerStormed=true;
        homeOwner.state='patrol';
        homeOwner.t=0;
        homeOwner.awakeT=0;
        homeOwner.path=[];
        homeOwner.pathT=0;
        homeOwner.torch=1;
        homeOwner.scriptGoal={x:HX(18.5)*T,y:HY(11.5)*T};
        homeOwner.bubble={txt:'客厅什么味道这么冲？！谁把我家地毯弄脏了？！',life:3.8,max:3.8};
        if(typeof sfx!=='undefined'&&sfx.ownerWake)sfx.ownerWake();
        if(typeof TideStory!=='undefined'&&TideStory.onAction){
          TideStory.onAction('ownerWake',homeOwner.x,homeOwner.y,0,{wokeOwner:true});
        }
      }
    }

    // 若玩家还在老宅客厅里迟迟没出门（>=7.5s 或刚碰过屋里东西），门外地推员自然隔空吆喝一声，把视线温柔引向南门
    const inHouse=typeof HX==='function'&&typeof HY==='function'&&!G.inBuilding&&G.floor===0&&
      rx>=HX(0)&&rx<=HX(HOUSE.iw)&&rz>=HY(0)&&rz<=HY(HOUSE.ih);
    if(!knocked&&inHouse&&!outsideCuePlayed&&now>=nextHorn){
      outsideCuePlayed=true;
      if(promoter&&!promoter.dead){
        promoter.bubble={txt:'潮湾保险！老城七年零鼠患，出门办单送土鸡蛋啦！',life:4.2,max:4.2};
      }
      if(typeof AU!=='undefined'&&AU.now){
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
          const dRat=typeof rat!=='undefined'?Math.hypot(promoter.x-rat.x,promoter.y-rat.y):0;
          const lostSight=dRat>5.0*T&&typeof lineOfSight==='function'&&typeof rat!=='undefined'&&!lineOfSight(rat.x,rat.y,promoter.x,promoter.y);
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

    if(plazaRoot)plazaRoot.visible=!G.inBuilding&&G.floor===0;
    if(trailGroup)trailGroup.visible=!G.inBuilding&&G.floor===0;
    if(plazaKnocked&&plazaCaseMesh){
      const u=Math.min(1,(now-plazaKnockedAt)/0.3);
      plazaCaseMesh.position.y=-u*0.75;
      plazaCaseMesh.rotation.z=u*1.35;
    }

    // 摊位正常营业期间，地推员与两位街坊自然一唱一和（会根据玩家是否真弄脏老宅切换台词！）
    if(!knocked&&dBooth<30&&now>=nextTalk){
      nextTalk=now+4.0;
      const messed=typeof TideStory!=='undefined'&&!!TideStory.state?.facts?.homeMess;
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
    reset,update,offer,use,onPlayerEvent,tutorialPrompt,activeMarker,BOOTH,EAST_PLAZA,FLEE_PATH,
    get built(){return built;},
    get knocked(){return knocked;},
    get fleeActive(){return fleeActive;},
    get fleeArrived(){return fleeArrived;},
    get plazaBuilt(){return plazaBuilt;},
    get plazaKnocked(){return plazaKnocked;},
    get promoter(){return promoter;},
    get adjuster(){return adjuster;},
    get neighbors(){return neighbors;},
    get tutDone(){return tutDone;}
  };
})();
