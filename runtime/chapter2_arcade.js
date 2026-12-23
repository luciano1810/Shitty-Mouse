// 第 2 章：《骑楼巨幕与糊图时代》—— 1 次进区引导 + 3 种完全不同玩法的事件
// 2-1 进区引子：老城东广场(86,28) ─[唯一一次跟人跑]→ 山海茶铺(181.8,29.5)
// 2-2 特效屎闹直播间：偷吃免费香蕉/榴莲/汽水，在围观长龙制造 ≥3 人社死多米诺（或直接空投砸翻主播）
// 2-3 街头伏击洗地宣传车：大喇叭宣传车沿骑楼主干道巡游，跑到车道拉屎设陷阱 / 跳起空投砸挡风玻璃让它当街翻车！
// 2-4 甩开捕鼠保安冲影城：翻车刷出增援保安追捕，甩开/滑倒保安冲进星光影城(356,97.5)投出十米巨鼠剪影 → 逼出第3章 80万大屏！
const Chapter2Arcade=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
  const PI=Math.PI;

  const TEA={x:191.5,z:40.5};        // 山海茶铺南侧开阔广场（辟谣直播间）
  const CINEMA={x:356.0,z:97.5};     // 星光影城正门北侧广场（露天首映）

  // 唯一一段进区引导路径（逐点验证 100% 无建筑阻挡的主干道走廊 → 山海茶铺南侧广场）
  const PATH_TO_TEA=[[86.2,22.5],[135.0,22.5],[179.5,22.5],[179.5,39.5],[189.5,40.5]];

  // 潮湾保险「零鼠患」大喇叭宣传车 100% 真实柏油马路直达路线（逐格校验 0 偏离，从广场旁马路一路沿真马路开到星光影城正门口停靠！）
  const VAN_LOOP=[
    [181.5,41.5],[186.5,44.5],[193.5,47.5],[200.5,50.5],[207.5,53.5],
    [213.5,56.5],[216.0,60.0],[216.0,76.5],[327.0,76.5],[327.0,95.5],[356.0,95.5]
  ];

  let runOwner=null;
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

  // 2-3 潮湾保险「零鼠患」大喇叭洗地宣传车（接入真实 A3.vehicleMesh('pickup') + G.cars 车辆系统）
  let van=null; // {x,y,ang,wpIdx,state:'patrol'|'skid'|'wrecked',skidT,vx,vy,spin,nextBark,nextHorn,lastFlyer,wheelRoll,steer}
  let vanCar=null;
  let vanRoot=null,vanBody=null,vanWheelMesh=null,vanWheelSpec=null,vanStrobe=null,vanWaveRing=null,vanDriver=null;
  let vanBuilt=false,vanDone=false,vanDoneAt=-99,vanOldPoops=new Set(),cinemaHeard=false;

  // 2-4 星光影城：门外红毯爆米花车（绝不在雨里搭露天白板！）+ 真正进入星光影城室内 F1 大堂 → F2/F3 真放映厅巨幕首映！
  let cinEntryRoot=null,cinEntryBuilt=false;
  let cinHallRoot=null,cinHallProjGroup=null,cinHallMovieScreen=null,cinHallBeam=null,cinHallPopcorn=null;
  let cinMovieCanvas=null,cinMovieTex=null,cinMovieLastT=-99,cinMovieForce=true,cinHallBeamDwell=0;
  let cinHallKey='',cinHallPos=null; // {projX,projZ,screenX,screenZ,screenW,baseY,level,scope}
  let cinDone=false,cinDoneAt=-99,cinMovieSeen=false;
  let cinEntryCrowd=[],cinGuards=[],cinLobbyActors=[],cinHallCrowd=[];
  let cinLobbyKey='';

  // 统一 EventNPCs 宿主句柄（所有第 2 章室外与室内角色 100% 接入 EventNPCs）
  let teaNpcOwner=null,vanNpcOwner=null,cinNpcOwner=null,cinLobbyOwner=null,cinHallOwner=null;

  function spawnUnified(owner,opts){
    if(typeof EventNPCs!=='undefined'&&EventNPCs.spawn){
      return EventNPCs.spawn(owner,{indoor:false,floor:0,ai:'native',...opts});
    }
    if(typeof spawnNPC!=='function'||typeof G==='undefined'||!Array.isArray(G.npcs))return null;
    const n=spawnNPC(opts.baseKind||'commuter',opts.x/T,opts.y/T,{seed:opts.seed});
    if(n){n.x=opts.x;n.y=opts.y;n.floor=0;if(opts.name)n.name=opts.name;if(opts.ang!=null)n.ang=opts.ang;G.npcs.push(n);}
    return n;
  }

  function clearOwner(owner){
    if(owner&&typeof EventNPCs!=='undefined'){
      owner._removed=true;
      EventNPCs.clear(owner);
    }
  }

  function disposeGroup(g){
    if(g&&typeof R3!=='undefined'&&R3.scene){
      try{R3.scene.remove(g);}catch(_){}
      try{if(typeof RIG!=='undefined'&&RIG.disposeModel)RIG.disposeModel(g);}catch(_){}
    }
  }

  function releaseList(list){
    for(const a of list){
      if(!a)continue;
      if(a.post&&a.post._ch2)a.post=null;
      a._ch2Actor=false;
      if(a.fleeGoal&&a===runner){a.fleeGoal=null;a.fleeWait=false;}
    }
  }

  function cleanupIndoorCinema(){
    if(cinHallProjGroup&&typeof CITYPARTS!=='undefined'&&CITYPARTS.unregisterGroup){
      try{CITYPARTS.unregisterGroup(cinHallProjGroup);}catch(_){}
    }
    disposeGroup(cinHallProjGroup);
    disposeGroup(cinHallRoot);
    if(cinMovieCanvas&&cinMovieCanvas.ink&&typeof __ink==='function'){
      try{__ink(-1,cinMovieCanvas.ink);cinMovieCanvas.ink=0;}catch(_){}
    }
    if(cinMovieTex){try{cinMovieTex.dispose();}catch(_){}}
    cinHallRoot=cinHallProjGroup=cinHallMovieScreen=cinHallBeam=cinHallPopcorn=null;
    cinMovieCanvas=cinMovieTex=null;
    cinMovieLastT=-99;cinMovieForce=true;cinHallBeamDwell=0;
    clearOwner(cinLobbyOwner);clearOwner(cinHallOwner);
    cinLobbyOwner=cinHallOwner=null;
    releaseList([...cinLobbyActors,...cinHallCrowd]);
    cinLobbyActors=[];cinHallCrowd=[];
    cinLobbyKey='';cinHallKey='';cinHallPos=null;
  }

  function cleanup(){
    disposeGroup(dropGroup);disposeGroup(teaRoot);disposeGroup(vanRoot);disposeGroup(cinEntryRoot);
    dropGroup=teaRoot=teaBoard=teaLed=vanRoot=vanBody=vanWheelMesh=vanWheelSpec=vanStrobe=vanWaveRing=cinEntryRoot=null;
    if(vanCar&&typeof G!=='undefined'&&Array.isArray(G.cars)){
      const ci=G.cars.indexOf(vanCar);
      if(ci>=0)G.cars.splice(ci,1);
    }
    vanCar=null;
    cleanupIndoorCinema();
    clearOwner(teaNpcOwner);clearOwner(vanNpcOwner);clearOwner(cinNpcOwner);
    teaNpcOwner=vanNpcOwner=cinNpcOwner=null;
    releaseList([runner,prAgent,...teaCrowd,vanDriver,...cinEntryCrowd,...cinGuards]);
    runner=prAgent=vanDriver=null;
    teaCrowd=[];cinEntryCrowd=[];cinGuards=[];
    van=null;
    teaBuilt=vanBuilt=cinEntryBuilt=false;
  }

  function reset(){
    cleanup();
    runOwner=typeof G!=='undefined'?G.pursuit:null;
    activeStage=0;
    runnerIdx=0;runnerNextBark=0;lastDropPos=null;
    teaDone=vanDone=cinDone=cinMovieSeen=false;
    teaDoneAt=vanDoneAt=cinDoneAt=-99;
    vanOldPoops=new Set();
    cinemaHeard=false;
    teaTableKicked=teaAirdropKO=false;
    teaPoopCount=0;teaRefillT=0;teaNextBark=0;
    teaVictims=new Set();
  }

  // 沿途掉落红章拒赔单 / 宣传车洗地传单作为物理面包屑
  function dropBreadcrumb(x,y,color=0xffd2cc){
    if(typeof THREE==='undefined'||typeof R3==='undefined'||!R3.scene||typeof RIG==='undefined')return;
    if(!dropGroup){
      dropGroup=new THREE.Group();
      dropGroup.name='story:ch2_breadcrumbs';
      R3.add(dropGroup);
    }
    if(dropGroup.children.length>=72)return;
    const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(x,y)||0):0;
    const m=new THREE.Mesh(RIG.boxG(0.26,0.005,0.18),new THREE.MeshLambertMaterial({color}));
    m.position.set(x/T+(Math.random()-0.5)*0.45,gy+0.016,y/T+(Math.random()-0.5)*0.45);
    m.rotation.y=Math.random()*PI;
    dropGroup.add(m);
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
    if(typeof G==='undefined'||!Array.isArray(G.foods)||typeof makeFood!=='function')return;
    const spots=[
      ['durian',(TEA.x-0.95)*T,(TEA.z-0.65)*T],
      ['banana',(TEA.x-0.85)*T,(TEA.z+0.85)*T],
      ['soda',(TEA.x-0.75)*T,(TEA.z+1.55)*T],
      ['chili',(TEA.x-1.15)*T,(TEA.z+0.10)*T]
    ];
    for(const [kind,fx,fz] of spots){
      const exists=G.foods.some(f=>f&&!f.eaten&&f.type===kind&&Math.hypot(f.x-fx,f.y-fz)<2.5*T);
      if(!exists)G.foods.push(makeFood(kind,fx,fz,0));
    }
  }

  function ensureTeaScene(){
    if(teaBuilt)return;
    teaBuilt=true;
    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch2_tea_booth';
      g._noDynamicSolid=true; // 防止拱门+补光灯之间出现空气墙，老鼠可自由跳上直播桌/吃赠品！
      const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(TEA.x*T,TEA.z*T)||0):0;
      g.position.set(TEA.x,gy,TEA.z);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,0);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,10),c,x,y,z);
      // 醒目的红金直播地毯舞台区
      box(0xa62632,-0.65,0.015,0,2.55,0.025,3.35);
      box(0xffcb38,-0.65,0.018,-1.64,2.55,0.028,0.08);
      box(0xffcb38,-0.65,0.018,1.64,2.55,0.028,0.08);
      // 亮色应急辟谣直播桌 + 专业大麦克风 + 免费榴莲/香蕉/汽水赠品筐
      box(0xd93030,-0.15,0.40,0,0.68,0.76,1.82);
      box(0xfff7e2,-0.15,0.80,0,0.74,0.06,1.88);
      box(0xffcb38,-0.50,0.52,0,0.04,0.24,1.56);
      cyl(0x1f2429,-0.26,0.96,0,0.025,0.30);     // 桌面电容麦支架
      cyl(0x2a323c,-0.26,1.14,0,0.06,0.12);      // 话筒防喷海绵
      box(0x9a6b3b,-0.15,0.93,0.56,0.46,0.24,0.48);
      cyl(0xffe047,-0.23,1.08,0.50,0.08,0.14);   // 香蕉
      cyl(0x88b83c,-0.07,1.09,0.62,0.10,0.16);    // 榴莲
      cyl(0x3ab8e8,-0.15,0.98,-0.56,0.07,0.20);   // 汽水罐
      // 直播间背后高挑龙门桁架 + 顶部横梁（架高到人物头顶上方，前后面看都绝不遮挡主播！）
      for(const sz of [-1.50,1.50])box(0x252d36,0.72,1.62,sz,0.12,3.24,0.12);
      box(0x252d36,0.72,3.20,0,0.16,0.16,3.16);
      // 两组高大三脚架专业直播机位 + 双侧柔光灯架
      for(const [lx,lz] of [[-1.35,-0.95],[-1.35,0.95]]){
        cyl(0x1f252c,lx,0.82,lz,0.035,1.64);
        box(0x1a1f26,lx,1.66,lz,0.16,0.44,0.44);
      }
      cyl(0x1f252c,-1.45,0.72,0.0,0.04,1.44);    // 主机位三脚架
      box(0x14181e,-1.42,1.46,0.0,0.24,0.18,0.16);// 专业摄像机机身
      cyl(0x323c48,-1.28,1.46,0.0,0.06,0.16);     // 摄像机镜头
      const m=RIG.meshOf(parts,RIG.matBody());
      m.castShadow=true;m.receiveShadow=true;
      g.add(m);

      // 自发光双环形补光灯（纯白亮环，隔一条街就能一眼认出是网红直播间！）
      const ringMat=new THREE.MeshBasicMaterial({color:0xfffef4,side:THREE.DoubleSide});
      for(const [lx,lz] of [[-1.26,-0.95],[-1.26,0.95],[-1.34,0.0]]){
        const ring=new THREE.Mesh(new THREE.RingGeometry(0.18,0.28,20),ringMat);
        ring.rotation.y=PI/2;
        ring.position.set(lx,lz===0?1.66:1.68,lz);
        g.add(ring);
      }

      // 背后高位自发光《● LIVE 紧急辟谣直播间》高清双面横幅（PlaneGeometry 保证文字绝对正立，1024×512 + sRGB + Mipmaps 清晰锐利，下沿抬高至 y=1.82 绝不遮挡主播！）
      let signMat=new THREE.MeshBasicMaterial({color:0xfff4d6});
      if(typeof document!=='undefined'&&document.createElement){
        try{
          const cv=document.createElement('canvas');
          cv.width=1024;cv.height=512;
          const ctx=cv.getContext('2d');
          ctx.fillStyle='#102a3d';ctx.fillRect(0,0,1024,512);
          ctx.fillStyle='#d42222';ctx.fillRect(0,0,1024,158);
          ctx.fillStyle='#ffcf3d';ctx.fillRect(0,158,1024,16);
          ctx.fillStyle='#ffffff';
          ctx.beginPath();ctx.arc(108,79,24,0,PI*2);ctx.fill();
          ctx.font='900 76px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
          ctx.fillStyle='#5c0808';ctx.fillText('LIVE  紧急辟谣直播间',156,86);
          ctx.fillStyle='#ffffff';ctx.fillText('LIVE  紧急辟谣直播间',152,82);
          ctx.textAlign='center';
          ctx.font='900 96px sans-serif';
          ctx.fillStyle='#06141f';ctx.fillText('潮湾连续七年零鼠患',515,296);
          ctx.fillStyle='#fffcf2';ctx.fillText('潮湾连续七年零鼠患',512,292);
          ctx.font='800 54px sans-serif';
          ctx.fillStyle='#06141f';ctx.fillText('现场免费试吃 · 绝无鼠患',514,424);
          ctx.fillStyle='#ffdc5e';ctx.fillText('现场免费试吃 · 绝无鼠患',512,421);
          const tex=new THREE.CanvasTexture(cv);
          tex.encoding=THREE.sRGBEncoding;
          tex.generateMipmaps=true;
          tex._releaseCanvas=true;
          signMat=new THREE.MeshBasicMaterial({map:tex});
        }catch(_){}
      }
      // 黑色金属背板 + 前后双面正立 PlaneGeometry 高清画面（抬高到 y=2.48，绝不旋转90度发糊、也不遮挡主播！）
      const backPlate=new THREE.Mesh(RIG.boxG(0.10,1.38,2.98),new THREE.MeshLambertMaterial({color:0x1b232b}));
      backPlate.position.set(0.72,2.48,0);
      g.add(backPlate);
      const frontSign=new THREE.Mesh(new THREE.PlaneGeometry(2.90,1.32),signMat);
      frontSign.rotation.y=-PI/2;
      frontSign.position.set(0.66,2.48,0);
      g.add(frontSign);
      const rearSign=new THREE.Mesh(new THREE.PlaneGeometry(2.90,1.32),signMat);
      rearSign.rotation.y=PI/2;
      rearSign.position.set(0.78,2.48,0);
      g.add(rearSign);

      // 顶部巨大闪烁红球 ON AIR 直播提示灯
      teaLed=new THREE.Mesh(RIG.sphG(0.20,10,8),new THREE.MeshBasicMaterial({color:0xff2424}));
      teaLed.position.set(0.72,3.44,0.0);
      g.add(teaLed);

      // 可扑倒的「全是P图 · 紧急辟谣直播」立牌
      const bp=[];
      RIG.addPart(bp,RIG.boxG(0.08,1.26,0.92),0x163d59,0,0.64,0);
      RIG.addPart(bp,RIG.boxG(0.04,1.04,0.80),0xfff5db,-0.04,0.66,0);
      RIG.addPart(bp,RIG.boxG(0.04,0.24,0.74),0xc93b3b,-0.05,0.96,0);
      teaBoard=RIG.meshOf(bp,RIG.matBody());
      teaBoard.position.set(0.05,0,-1.18);
      teaBoard.castShadow=true;
      g.add(teaBoard);

      R3.add(g);
      teaRoot=g;
      if(typeof CITYPARTS!=='undefined'&&CITYPARTS.registerGroup){
        g.updateMatrixWorld?.(true);
        CITYPARTS.registerGroup(g,{type:'booth',scope:'street',beforeBreak:()=>{
          if(typeof TideWorldSystems!=='undefined'){
            TideWorldSystems.dropRealFood(TEA.x*T,TEA.z*T,'banana',1);
            TideWorldSystems.dropRealFood(TEA.x*T,TEA.z*T,'durian',1);
            TideWorldSystems.dropRealFood(TEA.x*T,TEA.z*T,'soda',1);
            TideWorldSystems.spawnLoose('can',TEA.x,gy,TEA.z,'street',2,3.2);
          }
          if(!teaTableKicked&&!teaDone)kickTeaTable();
        }});
      }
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
    if(typeof burst==='function')burst(x,y,14,'#fff5d8',145);
    if(typeof AU!=='undefined'&&AU.now){
      AU.noise(AU.now(),0.16,1350,0.11,'lowpass');
      AU.tone(AU.now()+0.02,250,96,0.20,'triangle',0.07);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.14,0.11);
    if(prAgent&&!prAgent.dead){
      if(prAgent.post&&prAgent.post._ch2)prAgent.post=null;
      prAgent.state='slip';prAgent.slipT=1.6;prAgent.slipVx=-45;prAgent.slipVy=15;
      prAgent.bubble={txt:'哎哟我的补光灯！！快扶起来直播还开着呢！！',life:3.2,max:3.2};
      teaVictims.add(prAgent);
    }
    spawnTeaFreeFoods();
    if(teaVictims.size>=3||teaPoopCount>=1){
      completeTeaLivestream('booth');
    }else if(typeof UI3!=='undefined'&&UI3.toast){
      UI3.toast('掀翻了直播台！顺手吃口榴莲/香蕉往人群里拉一坨，彻底搞崩直播间！','good',3.4);
    }
    return true;
  }

  function completeTeaLivestream(mode){
    if(teaDone)return;
    teaDone=true;teaDoneAt=G.t||0;
    teaTableKicked=true;
    const x=TEA.x*T,y=TEA.z*T;
    if(typeof burst==='function')burst(x,y,22,'#ffe98a',175);
    if(typeof AU!=='undefined'&&AU.now){
      AU.noise(AU.now(),0.22,1250,0.12,'lowpass');
      AU.tone(AU.now()+0.02,280,84,0.28,'triangle',0.09);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.20,0.15);
    releaseList([prAgent,...teaCrowd]);
    if(typeof npcMakeCrowd==='function')npcMakeCrowd(x,y,14*T,'tea',0.85);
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
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','ch2Tea',{
        at:{x:TEA.x,z:TEA.z},
        asset:{quote:[6800,mode==='airdrop'?'骑楼辟谣直播遭天降空投一坨封神':'骑楼「紧急辟谣」直播间遭特种屎团灭']}
      });
    }
    if(typeof TideStory!=='undefined'&&TideStory.onAction){
      TideStory.onAction(mode==='airdrop'?'airdropHit':'streetChaos',x,y,0,{forcedWitness:true,camera:true});
    }
    // 不再追逃跑者！立刻派出 2-3「洗地宣传车」沿骑楼大道大喇叭巡游！
    ensurePropagandaVan();
    activeStage=3;
    if(typeof UI3!=='undefined'&&UI3.toast){
      UI3.toast('辟谣直播全网社死！潮湾保险气急败坏派出了「零鼠患」大喇叭宣传车！','good',4.4);
    }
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
      const dRat=typeof rat!=='undefined'?Math.hypot(rat.x-prAgent.x,rat.y-prAgent.y):9999;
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

  // 两侧与尾门共用一张画布，文字始终朝外，追车时也能看到任务标识。
  function campaignPanelMaterial(){
    const cv=document.createElement('canvas');
    cv.width=768;cv.height=256;
    const ctx=cv.getContext('2d');
    ctx.fillStyle='#fff5d9';
    ctx.fillRect(0,0,768,256);
    ctx.fillStyle='#bd2825';
    ctx.fillRect(246,0,522,256);
    ctx.fillStyle='#ffd04b';
    ctx.fillRect(246,0,12,256);
    const circle=(x,y,r,color)=>{
      ctx.fillStyle=color;
      ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
    };
    const ink='#192b39';
    circle(120,134,49,ink);
    circle(82,98,26,ink);
    circle(158,98,26,ink);
    for(const x of [104,136])circle(x,132,6,'#fff5d9');
    circle(120,155,8,'#ffac80');
    ctx.strokeStyle='#da3025';ctx.lineWidth=17;
    ctx.beginPath();ctx.arc(120,128,94,0,2*PI);ctx.stroke();
    ctx.beginPath();ctx.moveTo(54,62);ctx.lineTo(186,194);ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#ffdf80';ctx.font='bold 48px sans-serif';
    ctx.fillText('潮 湾 保 险',513,41);
    ctx.fillStyle='#fff9eb';ctx.font='900 148px sans-serif';
    ctx.fillText('零鼠患',513,154);
    const map=new THREE.CanvasTexture(cv);
    map.encoding=THREE.sRGBEncoding;
    map.generateMipmaps=true;
    map._releaseCanvas=true;
    const material=new THREE.MeshBasicMaterial({map});
    function releasePoster(){
      material.removeEventListener('dispose',releasePoster);
      map.dispose();
    }
    material.addEventListener('dispose',releasePoster);
    return material;
  }

  function fitBroadcastKit(body,roof){
    const kit=[],glow=[];
    const navy='#1c303f',cream='#fff4d8',red='#d62c25',steel='#a6b4b8';
    const part=(w,h,d,c,x,y,z,r=.012)=>RIG.addPart(kit,FORM3.bevel(w,h,d,r),c,x,y,z);
    const poster=campaignPanelMaterial();
    const panel=(x,z,yaw)=>{
      const face=new THREE.Mesh(new THREE.PlaneGeometry(1.38,.46),poster);
      face.position.set(x,1.245,z);
      face.rotation.y=yaw;
      body.add(face);
    };
    // 货斗围板下沿咬合原车护边，留出中间的广播员站位。
    for(const s of [-1,1]){
      part(.084,.54,1.54,navy,s*.756,1.245,-1.19,.025);
      panel(s*.801,-1.19,s*PI/2);
      part(.09,.035,1.53,steel,s*.756,1.515,-1.19);
      for(const z of [-1.92,-.46]){
        part(.096,.57,.054,cream,s*.756,1.247,z);
        for(const y of [1.06,1.44])RIG.addPart(kit,RIG.cylG(.015,.015,.012),navy,s*.806,y,z,0,0,PI/2);
      }
      // 腰线收在轮拱之间，避免切过轮胎。
      part(.106,.156,1.72,red,s*.784,.694,0);
      part(.108,.042,1.72,cream,s*.785,.788,0);
      for(let i=0;i<3;i++)RIG.addPart(kit,RIG.boxG(.014,.13,.076),cream,s*.841,.694,.38+i*.15,-.42);
    }
    part(1.51,.54,.082,navy,0,1.245,-1.948,.024);
    panel(0,-1.992,PI);
    part(1.5,.035,.086,steel,0,1.515,-1.948);

    // +Z 为车头。双横梁架在驾驶室顶，号筒由外壳、内壁和中心相位塞组成。
    for(const z of [-.05,.45]){
      for(const s of [-1,1])part(.12,.09,.115,navy,s*.447,roof+.022,z);
      part(1.15,.054,.09,steel,0,roof+.08,z);
    }
    const hornY=roof+.407;
    const shell=points=>new THREE.LatheGeometry(points.map(([r,z])=>new THREE.Vector2(r,z)),24);
    const outer=shell([[.089,0],[.108,.18],[.152,.32],[.267,.5]]);
    const inner=shell([[.254,.5],[.136,.32],[.092,.18],[.073,0]]);
    for(const s of [-1,1]){
      const x=s*.319;
      part(.12,.055,.62,navy,x,roof+.123,.2);
      part(.079,.21,.105,steel,x,roof+.239,.104);
      const axial=(geo,c,z)=>RIG.addPart(kit,geo,c,x,hornY,z,PI/2);
      axial(RIG.cylG(.12,.104,.21,14),navy,-.014);
      axial(RIG.cylG(.126,.126,.048,14),red,.052);
      axial(outer,cream,.086);
      axial(inner,'#774036',.086);
      axial(RIG.cylG(.047,.067,.35,14),navy,.26);
      axial(RIG.cylG(.03,.048,.046,14),steel,.456);
      RIG.addPart(kit,RIG.torusG(.26,.023,8,24),red,x,hornY,.586);
    }
    // 前檐分段灯条，中央灯沿用巡游和翻车的闪烁时序。
    part(1.09,.06,.14,navy,0,roof+.027,.672);
    for(const s of [-1,1])for(let i=0;i<3;i++){
      RIG.addPart(glow,FORM3.bevel(.124,.074,.115,.016),i===1?'#fff3b4':'#ff791a',s*(.18+i*.137),roof+.092,.672);
    }
    vanStrobe=new THREE.Mesh(FORM3.bevel(.2,.076,.118,.016),new THREE.MeshBasicMaterial({color:0xff4422}));
    vanStrobe.position.set(0,roof+.093,.672);
    const trim=new THREE.Mesh(A3.bakeTrim(kit),A3.vehicleFinish());
    trim.castShadow=trim.receiveShadow=true;
    body.add(trim,new THREE.Mesh(RIG.bake(glow),RIG.matGlow()),vanStrobe);
    vanWaveRing=new THREE.Mesh(
      new THREE.RingGeometry(.35,.41,40),
      new THREE.MeshBasicMaterial({color:0xffe46b,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false})
    );
    vanWaveRing.rotation.x=-PI/2;
    vanWaveRing.position.set(0,hornY,.63);
    body.add(vanWaveRing);
  }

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
    if(typeof G!=='undefined'&&Array.isArray(G.cars)){
      const def=(typeof CARS!=='undefined'&&(CARS.pickup||CARS.van))||{w:166,h:66,speed:[160,210],colors:['#e8b328']};
      vanCar={
        _storyCar:true,
        kind:'pickup',def,dir:0,turnYaw:PI/2,
        x:van.x,y:van.y,w:4.15*T,h:1.66*T,
        speed:0,baseSpeed:195,brake:0,
        color:'#e8b328',
        slipT:0,slipA:0,slipSpin:0,
        crashed:false,crashT:0,burning:0,exploded:false,
        honkT:99,bob:0,roadRow:null,roadCol:null,turnCool:0
      };
      G.cars.push(vanCar);
    }
    // 远处先响起一阵渐近的大喇叭号角，告诉玩家宣传车正从街角开过来
    if(typeof AU!=='undefined'&&AU.now){
      const t0=AU.now();
      AU.tone(t0,392,523,0.16,'triangle',0.045);
      AU.tone(t0+0.18,523,659,0.20,'triangle',0.045);
    }
    // 2. 复用真实城市高精车型 A3.vehicleMesh('pickup')（车漆光泽 + 曲面玻璃 + 镀铬件 + 自发光车灯 + 可转可打方向真轮胎）
    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const root=new THREE.Group();
      root.name='story:ch2_propaganda_van';
      root._noDynamicSolid=true;
      const body=new THREE.Group();

      if(typeof A3!=='undefined'&&A3.vehicleMesh){
        const base=A3.vehicleMesh('pickup','#e8b328',{len:4.15,wid:1.66});
        body.add(base);
        vanWheelMesh=base.userData.wheelMesh||null;
        vanWheelSpec=base.userData.wheel||null;
        fitBroadcastKit(body,base.userData.roof||1.55);
      }

      root.add(body);
      const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
      root.position.set(van.x/T,gy,van.y/T);
      R3.add(root);
      vanRoot=root;
      vanBody=body;
    }

    // 真实 EventNPCs 宣传车广播员：站在真实皮卡敞篷货斗内，持大喇叭持续发出高清 2D 气泡播报电影首映信息！
    const gy0=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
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
    '📢【免费看电影！】东南边星光影城二楼免费放映《零鼠患公益大片》！',
    '📢 免费电影别错过！快去东南边星光影城二楼放映厅看首映领爆米花！',
    '📢【星光影城免费观影】二楼放映厅已开场，快去星光影城看免费电影！'
  ];

  function vanBubble(){
    if(activeStage!==3||!vanBuilt||!van||van.state!=='patrol'||vanDone)return null;
    if(typeof G==='undefined'||G.inBuilding||G.floor!==0)return null;
    const now=G.t||0;
    const txt=van.arrivedCinema
      ?'📢【已抵达星光影城！】快进门上二楼放映厅免费看《零鼠患公益大片》！'
      :VAN_MOVIE_LINES[Math.floor(now*0.28)%VAN_MOVIE_LINES.length];
    const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
    return {x:van.x/T,y:gy+2.55,z:van.y/T,txt,loud:true,maxR:52};
  }

  function wreckVan(mode){
    if(!van||van.state!=='patrol'||vanDone)return false;
    vanDone=true;vanDoneAt=G.t||0;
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

    if(typeof burst==='function'){
      burst(van.x,van.y,26,'#fff5d8',190);
      burst(van.x,van.y,14,'#ffb44c',150);
    }
    if(typeof AU!=='undefined'&&AU.now){
      const t0=AU.now();
      AU.tone(t0,820,260,0.42,'sawtooth',0.08);       // 急刹轮胎尖叫
      AU.noise(t0+0.25,0.34,950,0.14,'lowpass');      // 翻车轰隆巨响
      AU.tone(t0+0.28,150,52,0.38,'triangle',0.11);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.28,0.22);

    // 漫天飞散洗地传单 + 车厢里滚出补给零食
    for(let i=0;i<10;i++){
      dropBreadcrumb(van.x+(Math.random()-0.5)*4.5*T,van.y+(Math.random()-0.5)*4.5*T,i%2?0xffd2cc:0xfff6dc);
    }
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('banana',van.x+1.4*T,van.y,0));
      G.foods.push(makeFood('durian',van.x-1.4*T,van.y+0.6*T,0));
      G.foods.push(makeFood('cheese',van.x,van.y-1.4*T,0));
    }

    // 广播员通过统一 EventNPCs.disrupt 解除载具绑定并甩落地面翻滚喊救命！
    if(vanNpcOwner&&typeof EventNPCs!=='undefined')EventNPCs.disrupt(vanNpcOwner,'wreck');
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
    if(typeof npcMakeCrowd==='function')npcMakeCrowd(van.x,van.y,15*T,'van',0.85);
    if(typeof G!=='undefined')G.carSlips=(G.carSlips||0)+1;

    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','ch2Van',{
        at:{x:van.x/T,z:van.y/T},
        asset:{quote:[11800,mode==='airdrop'?'洗地宣传车遭空投糊窗当街翻车':'潮湾保险「零鼠患」洗地宣传车踩屎翻车']}
      });
    }
    if(typeof TideStory!=='undefined'&&TideStory.onAction){
      TideStory.onAction('carExplode',van.x,van.y,0,{forcedWitness:true,camera:true});
    }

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
            if(vanDriver&&!vanDriver.dead&&typeof TideSpeech!=='undefined'&&TideSpeech.npc){
              try{TideSpeech.npc(vanDriver,'免费看电影！东南边星光影城二楼免费放映零鼠患公益大片！','chat');}catch(_){}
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
        const gyNow=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
        const fx=Math.cos(van.ang),fy=Math.sin(van.ang);
        if(typeof CL3!=='undefined'&&CL3.nearCars){
          CL3.nearCars(van.x/T+fx*3.0,van.y/T+fy*3.0,4.2,(c)=>{
            if(!c || Math.abs((c.y||0)-gyNow)>1.5)return;
            const ddx=c.x-van.x/T,ddz=c.z-van.y/T;
            const ahead=ddx*fx+ddz*fy;
            const side=Math.abs(ddx*fy-ddz*fx);
            if(ahead>-0.5&&ahead<7.2&&side<2.15)yieldFactor=Math.min(yieldFactor,ahead<4.2?0.0:0.35);
          });
        }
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
        if(vanWheelSpec)van.wheelRoll=(van.wheelRoll||0)+(van.speed/T)*dt/Math.max(0.2,vanWheelSpec.R);
      }
      // 同步真实 G.cars 车辆状态（大灯、空间引擎声、碰撞箱、车顶落脚、路人避让）
      if(vanCar){
        vanCar.x=van.x;vanCar.y=van.y;
        vanCar.turnYaw=PI/2-van.ang;
        vanCar.speed=van.speed||0;
        vanCar.brake=van.speed<40?1:0;
      }
      // 必须玩家视角真正看到宣传车（镜头视野内且无建筑遮挡，或近到贴身 <5.5m）才触发「看到宣传车后」切换影城引导！
      if(!cinemaHeard&&typeof rat!=='undefined'){
        const dVan=Math.hypot(van.x-rat.x,van.y-rat.y);
        let seenVan=dVan<5.5*T;
        if(!seenVan&&dVan<52*T&&typeof C3!=='undefined'&&C3.camera&&typeof THREE!=='undefined'){
          const v=new THREE.Vector3(van.x/T,1.45,van.y/T).applyMatrix4(C3.camera.matrixWorldInverse);
          if(v.z<-0.5){
            v.applyMatrix4(C3.camera.projectionMatrix);
            if(Math.abs(v.x)<=0.88&&Math.abs(v.y)<=0.88){
              // 射线终点停在宣传车外表面（提前 2.6m 收束），避免被宣传车自身的实心碰撞盒挡住视线！
              const frac=Math.max(0.1,(dVan-2.6*T)/Math.max(1,dVan));
              const tx=rat.x+(van.x-rat.x)*frac,ty=rat.y+(van.y-rat.y)*frac;
              const losOk=typeof lineOfSight!=='function'||lineOfSight(rat.x,rat.y,tx,ty);
              if(losOk)seenVan=true;
            }
          }
        }
        if(seenVan){
          cinemaHeard=true;
          ensureCinemaEntryScene();
        }
      }
      // 同步 vanNpcOwner 供 EventNPCs.move 统一驱动车斗上的广播员（不抢 updateNPCs 控制权！）
      const gyVan=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
      if(vanNpcOwner){vanNpcOwner.x=van.x;vanNpcOwner.y=van.y;vanNpcOwner.yaw=PI/2-van.ang;vanNpcOwner.groundY=gyVan;}
      // 车顶大喇叭直接通过 Chapter2Arcade.vanBubble() 持续吐出高清 2D 免费电影广播气泡，这里同步语音播报
      if(vanDriver&&!vanDriver.dead&&now>=van.nextBark){
        van.nextBark=now+4.5;
        if(typeof TideSpeech!=='undefined'&&TideSpeech.npc){
          try{TideSpeech.npc(vanDriver,'免费看电影！快去东南边星光影城二楼免费看零鼠患公益大片！','chat');}catch(_){}
        }
      }
      // 距离 65 格内响起大喇叭提示音，离得稍远也能靠广播喇叭声听出方位
      if(now>=van.nextHorn&&typeof rat!=='undefined'&&Math.hypot(van.x-rat.x,van.y-rat.y)<65*T){
        van.nextHorn=now+4.4;
        if(typeof AU!=='undefined'&&AU.now){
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
      if(vanWheelMesh&&vanWheelSpec&&typeof A3!=='undefined'&&A3.writeWheels){
        A3.writeWheels(vanWheelMesh,vanWheelSpec,0,van.wheelRoll||0,null,van.steer||0);
        vanWheelMesh.instanceMatrix.needsUpdate=true;
      }
      if(vanStrobe){
        const flash=Math.sin(now*12)>0;
        vanStrobe.material.color.setHex(flash?0xff3822:0xffe44d);
      }
      if(vanWaveRing){
        const u=(now*1.15)%1;
        vanWaveRing.visible=true;
        vanWaveRing.scale.setScalar(0.8+u*4.2);
        vanWaveRing.material.opacity=(1-u)*0.65;
      }
    }else if(van.state==='skid'){
      if(vanWaveRing)vanWaveRing.visible=false;
      van.skidT-=dt;
      const damp=Math.max(0,van.skidT/1.15);
      const nx=van.x+van.vx*damp*dt;
      const ny=van.y+van.vy*damp*dt;
      const hitWall=(typeof CONTACT3!=='undefined'&&CONTACT3.ready&&CONTACT3.vehicleBlocked)
        ? CONTACT3.vehicleBlocked(nx,ny,1.05*T,1.8,vanCar)
        : (typeof isBlockedAt==='function'&&isBlockedAt(nx,ny,18));
      if(!hitWall){
        van.x=nx;van.y=ny;
      }else{
        van.vx*=-0.25;van.vy*=-0.25;
      }
      van.ang+=van.spin*damp*dt;
      if(vanCar){vanCar.x=van.x;vanCar.y=van.y;vanCar.turnYaw=PI/2-van.ang;vanCar.slipT=van.skidT;}
      if(vanBody){
        const u=1-damp;
        vanBody.rotation.z=u*1.28; // 侧翻倒地！
        vanBody.position.y=Math.sin(u*PI)*0.45+u*0.22;
      }
      if(van.skidT<=0)van.state='wrecked';
    }else if(van.state==='wrecked'){
      if(vanStrobe)vanStrobe.visible=Math.sin(now*3)>0.5;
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
        if(typeof isBlockedAt!=='function'||!isBlockedAt(wx,wz,10)){
          actor.x=wx;actor.y=wz;
        }
      };
      if(typeof rat!=='undefined'&&(rat.jumpY||0)<0.95&&!rat.deck)pushOut(rat,0);
      for(const grp of [G.npcs,G.cats,G.owners]){
        if(!grp)continue;
        for(const a of grp){
          if(!a||a.dead||a.floor>0||a.deckY!=null||a===vanDriver)continue;
          pushOut(a,0.18);
        }
      }
    }

    if(vanRoot){
      const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
      vanRoot.position.set(van.x/T,gy,van.y/T);
      // vanBody 朝 +Z，2D 世界角 ang=0 朝 +X、ang=PI/2 朝 +Z → rotation.y = PI/2 - ang
      vanRoot.rotation.y=PI/2-van.ang;
    }
  }

  // ==================== Event 2-4: 甩开增援保安 · 冲进星光影城「十米巨鼠首映」 ====================
  function openRoadSpot(tx,tz,fx,fz){
    if(typeof isBlockedAt!=='function'||!isBlockedAt(tx*T,tz*T,14))return [tx,tz];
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
    if(cinEntryBuilt)return;
    cinEntryBuilt=true;
    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch2_starlight_entry';
      g._noDynamicSolid=true; // 防止红毯与立柱中间出现空气墙！
      const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(CINEMA.x*T,CINEMA.z*T)||0):0;
      g.position.set(CINEMA.x,gy,CINEMA.z);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,0);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,10),c,x,y,z);
      // 通往星光影城玻璃正门 (z=98) 的写实红毯 + 镀金礼宾隔离柱
      box(0x9e2431,0,0.015,-0.55,1.85,0.025,2.55);
      box(0xd9a838,-0.88,0.018,-0.55,0.08,0.028,2.55);
      box(0xd9a838,0.88,0.018,-0.55,0.08,0.028,2.55);
      for(const sx of [-1.05,1.05])for(const sz of [-1.55,-0.35]){
        cyl(0xd9a838,sx,0.44,sz,0.04,0.88);
        cyl(0x2a2420,sx,0.04,sz,0.14,0.08);
      }
      // 门边红白爆米花推车 + 洒落进门口的爆米花碎粒
      box(0xc93b3b,-2.1,0.50,-0.6,0.86,0.98,0.62);
      box(0xfff1a8,-2.1,1.10,-0.6,0.72,0.22,0.50);
      for(let i=0;i<6;i++){
        box(0xfff0a4,-1.4+i*0.26,0.04,-0.5+i*0.18,0.10,0.06,0.10);
      }
      const m=RIG.meshOf(parts,RIG.matBody());
      m.castShadow=true;m.receiveShadow=true;
      g.add(m);
      R3.add(g);
      cinEntryRoot=g;
    }

    if(!cinNpcOwner)cinNpcOwner={x:CINEMA.x*T,y:CINEMA.z*T};
    // 门口排队的 2 位观影市民自然聊起「二楼放映厅免费放零鼠患公益大片、送奶酪爆米花」作为纯间接引导！
    const doorSpecs=[
      {ox:-1.3,oz:-1.3,look:'shopper',kind:'shopper',seed:2310,ai:'pitchman',loud:true,line:'📢 星光影城二楼放映厅正免费放《零鼠患公益大片》！'},
      {ox:1.3,oz:-1.2,look:'worker',kind:'walker',seed:2311,ai:'pitchman',loud:false,line:'快进星光影城坐电梯上二楼放映厅看首映领爆米花！'}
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

  function isInStarlightBuilding(){
    const b=typeof G!=='undefined'?G.inBuilding?.building:null;
    return !!(b&&(b.name==='星光影城'||b.use==='cinema'));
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
    if(typeof EventNPCs!=='undefined'&&EventNPCs.spawn){
      const usher=EventNPCs.spawn(cinLobbyOwner,{
        indoor:true,floor:0,baseKind:'commuter',look:'worker',name:'影城检票员',
        ai:'pitchman',x:cx,y:cy,ang:-PI/2,seed:2350,
        idleLines:['《潮湾保险：七年零鼠患》公益首映就在二楼放映厅，请乘电梯或走楼梯上二楼！','二楼放映厅刚开场，进厅还送免费爆米花！']
      });
      if(usher){
        usher._ch2Actor=true;
        usher.bubble={txt:'《零鼠患公益大片》就在二楼放映厅开映啦！上二楼或三楼放映厅入座！',life:4.4,max:4.4};
        cinLobbyActors.push(usher);
      }
    }
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('cheese',cx-1.4*T,cy+0.8*T,0));
      G.foods.push(makeFood('soda',cx+1.4*T,cy+0.8*T,0));
    }
  }

  // 绘制回收加载界面 (boot_splash.png) 伏笔的「奶酪月亮 + 跃起巨鼠剪影」核心图形！
  function drawCheeseMoon(ctx,mx,my,r,bgCol){
    const grad=ctx.createRadialGradient(mx-r*0.22,my-r*0.24,r*0.1,mx,my,r);
    grad.addColorStop(0,'#ffe47a');
    grad.addColorStop(0.68,'#f8c648');
    grad.addColorStop(1,'#e5a32e');
    ctx.fillStyle=grad;
    ctx.beginPath();ctx.arc(mx,my,r,0,PI*2);ctx.fill();
    // 奶酪孔洞
    ctx.fillStyle='rgba(202,126,24,0.34)';
    for(const [ox,oy,cr] of [[-0.36,-0.34,0.12],[0.18,-0.52,0.07],[-0.56,0.22,0.09],[0.34,0.44,0.14],[0.02,0.58,0.08],[-0.16,0.34,0.06]]){
      ctx.beginPath();ctx.arc(mx+ox*r,my+oy*r,cr*r,0,PI*2);ctx.fill();
    }
    // 标志性右上角被咬掉一大口的锯齿缺口（100% 呼应加载画面 boot_splash.png！）
    ctx.fillStyle=bgCol;
    for(const [bx,by,br] of [[0.66,-0.62,0.26],[0.86,-0.38,0.20],[0.48,-0.82,0.18]]){
      ctx.beginPath();ctx.arc(mx+bx*r,my+by*r,br*r,0,PI*2);ctx.fill();
    }
  }

  function drawLeapingRatSilhouette(ctx,cx,cy,scale,hop,flipX){
    ctx.save();
    ctx.translate(cx,cy);
    if(flipX)ctx.scale(-1,1);
    ctx.scale(scale,scale);
    ctx.rotate(-0.08+hop*0.08);
    // 柔和放映机边缘投影晕染
    ctx.fillStyle='rgba(7,19,20,0.96)';
    ctx.strokeStyle='rgba(7,19,20,0.96)';
    ctx.lineCap='round';ctx.lineJoin='round';

    // 标志性打圈翘起的细长鼠尾（与加载界面同款卷曲弧线！）
    ctx.lineWidth=7.5;
    ctx.beginPath();
    ctx.moveTo(-64,12);
    ctx.bezierCurveTo(-102,16,-126,-16,-106,-34);
    ctx.bezierCurveTo(-88,-48,-76,-12,-104,4);
    ctx.bezierCurveTo(-124,14,-144,10,-156,0);
    ctx.stroke();

    // 流线型飞跃鼠身
    ctx.beginPath();
    ctx.ellipse(-6,4,66,33,-0.14,0,PI*2);
    ctx.fill();
    // 饱满后胯与前探肩颈
    ctx.beginPath();
    ctx.ellipse(-36,12,34,26,-0.25,0,PI*2);
    ctx.fill();

    // 前伸尖吻头部
    ctx.beginPath();
    ctx.moveTo(34,-22);
    ctx.quadraticCurveTo(78,-26,108,-14);
    ctx.quadraticCurveTo(92,8,44,12);
    ctx.closePath();
    ctx.fill();

    // 一大一小两只标志性大圆耳（与 boot_splash.png 一致）
    ctx.beginPath();ctx.arc(14,-36,24,0,PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(54,-32,17,0,PI*2);ctx.fill();

    // 飞跃舒展的四肢（后腿向后蹬、前爪向前扑）
    ctx.lineWidth=13;
    ctx.beginPath();ctx.moveTo(-44,24);ctx.quadraticCurveTo(-72,46,-96,52);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-26,26);ctx.quadraticCurveTo(-48,54,-66,64);ctx.stroke();
    ctx.lineWidth=11;
    ctx.beginPath();ctx.moveTo(38,14);ctx.quadraticCurveTo(70,22,96,12);ctx.stroke();
    ctx.beginPath();ctx.moveTo(30,22);ctx.quadraticCurveTo(64,36,88,26);ctx.stroke();

    // 三根锐利鼠须
    ctx.lineWidth=3.2;
    ctx.beginPath();
    ctx.moveTo(94,-16);ctx.lineTo(126,-26);
    ctx.moveTo(96,-11);ctx.lineTo(130,-10);
    ctx.moveTo(92,-6);ctx.lineTo(122,4);
    ctx.stroke();
    ctx.restore();
  }

  function renderCinemaMovie(now,liveProj){
    if(!cinMovieCanvas||!cinMovieTex)return;
    const ctx=cinMovieCanvas.getContext('2d');
    const W=1920,H=800; // 严格 2.40:1 CinemaScope 电影宽银幕比例，与 5.28m × 2.20m 物理银幕 1:1 正方像素（364 px/m 超清无拉伸！）
    const bgDeep='#0c2a27';

    ctx.fillStyle='#050f0f';
    ctx.fillRect(0,0,W,H);

    const drawSubtitleBar=(txt,bg='rgba(5,16,18,0.90)',col='#fff9eb')=>{
      ctx.fillStyle=bg;
      ctx.fillRect(0,664,W,92);
      ctx.fillStyle='#ffcf40';
      ctx.fillRect(0,660,W,5);
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='900 44px sans-serif';
      ctx.fillStyle='#040c0d';ctx.fillText(txt,W*0.5+3,713);
      ctx.fillStyle=col;ctx.fillText(txt,W*0.5,710);
    };

    if(cinDone){
      const rg=ctx.createRadialGradient(W*0.5,342,60,W*0.5,342,840);
      rg.addColorStop(0,'#184d46');rg.addColorStop(0.58,bgDeep);rg.addColorStop(1,'#051614');
      ctx.fillStyle=rg;ctx.fillRect(0,44,W,H-88);

      // 夜空星点
      ctx.fillStyle='rgba(255,242,190,0.65)';
      for(let i=0;i<36;i++){
        const sx=((i*197+83)%(W-120))+60,sy=((i*113+67)%520)+64;
        const sr=2.4+((i+Math.floor(now*4))%3)*1.2;
        ctx.beginPath();ctx.arc(sx,sy,sr,0,PI*2);ctx.fill();
      }

      // 完美正圆的被咬一口金色奶酪月亮（100% 还原加载画面 boot_splash.png！）
      drawCheeseMoon(ctx,W*0.5,332,232,bgDeep);

      // 左右两侧高对比复古影院标语
      ctx.textBaseline='middle';
      ctx.textAlign='left';
      ctx.font='900 50px sans-serif';
      ctx.fillStyle='#ffcf40';ctx.fillText('● 首映实拍爆场！',72,190);
      ctx.font='900 76px sans-serif';
      ctx.fillStyle='#a8221e';ctx.fillText('鼠害理赔案',76,294);
      ctx.fillStyle='#fff9eb';ctx.fillText('鼠害理赔案',72,290);
      ctx.font='800 36px sans-serif';
      ctx.fillStyle='#9fe3cf';ctx.fillText('十米巨鼠剪影惊现月亮银幕',72,380);

      ctx.textAlign='right';
      ctx.font='900 48px sans-serif';
      ctx.fillStyle='#ff6b57';ctx.fillText('总部紧急公关中 ▶',W-72,190);
      ctx.font='900 68px sans-serif';
      ctx.fillStyle='#fff9eb';ctx.fillText('海湾新城 CBD',W-72,290);
      ctx.font='800 36px sans-serif';
      ctx.fillStyle='#ffdf66';ctx.fillText('蓝线两站直达海湾中央站',W-72,380);

      // 触发后前 4.5 秒定格回放经典跃月剪影；之后跳进光束才会实时映出跃起剪影！
      const freezeReplay=(now-cinDoneAt)<4.5;
      if(liveProj){
        drawLeapingRatSilhouette(ctx,liveProj.x,liveProj.y,Math.max(1.35,Math.min(2.35,liveProj.scale)),liveProj.hop,liveProj.flipX);
      }else if(freezeReplay){
        drawLeapingRatSilhouette(ctx,W*0.5,332+Math.sin(now*6)*8,1.95,0.55,false);
      }

      // 底部滚动红底紧急公关播报条：引导玩家坐蓝线去大闹海湾新城 CBD！
      ctx.fillStyle='#c91e24';ctx.fillRect(0,664,W,92);
      ctx.fillStyle='#ffd24c';ctx.fillRect(0,660,W,5);
      ctx.font='900 42px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
      const ticker='● 紧急公关插播：海湾中央站北侧 12 米大屏「八十万剪彩盛典」照常举办！乘蓝线【中央线】两站直达海湾新城 CBD · 铁港大厦 / 都会广场 / 南湾酒店同步盛典！    ';
      const span=2960;
      const scroll=(now*170)%span;
      ctx.fillStyle='#fff9eb';
      ctx.fillText(ticker,W-scroll,712);
      ctx.fillText(ticker,W-scroll+span,712);
    }else{
      // 未触发前：循环播放《潮湾保险 · 零鼠患公益大片》2.40:1 超清三幕电影！
      const scene=Math.floor((now/6.0)%3);
      if(scene===0){
        // 第一幕：加载画面同款金色奶酪月亮夜空（等你跳进光束补齐月亮上的飞鼠剪影！）
        const rg=ctx.createRadialGradient(W*0.5,328,60,W*0.5,328,840);
        rg.addColorStop(0,'#174842');rg.addColorStop(0.62,bgDeep);rg.addColorStop(1,'#051614');
        ctx.fillStyle=rg;ctx.fillRect(0,44,W,H-88);
        ctx.fillStyle='rgba(255,244,196,0.58)';
        for(let i=0;i<32;i++){
          const sx=((i*227+59)%(W-120))+60,sy=((i*109+73)%510)+64;
          ctx.beginPath();ctx.arc(sx,sy,2.8,0,PI*2);ctx.fill();
        }
        drawCheeseMoon(ctx,W*0.5,326,224,bgDeep);

        ctx.textBaseline='middle';
        ctx.textAlign='left';
        ctx.fillStyle='#ffdf72';ctx.font='900 44px sans-serif';
        ctx.fillText('潮湾影业 · 公益首映大片',74,210);
        ctx.fillStyle='#fff9eb';ctx.font='900 68px sans-serif';
        ctx.fillText('《七年零鼠患》',66,312);
        ctx.fillStyle='#9fe3cf';ctx.font='800 36px sans-serif';
        ctx.fillText('权威认证 · 全城无鼠安眠',74,404);

        ctx.textAlign='right';
        ctx.fillStyle='#ffdf72';ctx.font='900 44px sans-serif';
        ctx.fillText('下站盛典预告 ▶',W-74,210);
        ctx.fillStyle='#fff9eb';ctx.font='900 64px sans-serif';
        ctx.fillText('海湾新城 12 米大屏',W-74,312);
        ctx.fillStyle='#ffd24c';ctx.font='800 36px sans-serif';
        ctx.fillText('八十万剪彩 · 副总裁亲临',W-74,404);

        drawSubtitleBar('「今夜月明无鼠——欢迎乘蓝线『中央线』两站赴海湾中央站见证八十万大屏剪彩！」');
      }else if(scene===1){
        // 第二幕：全景海湾新城 CBD 天际线 + 12 米大屏剪彩盛典 + 蓝线地铁直达路线！
        const sky=ctx.createLinearGradient(0,44,0,660);
        sky.addColorStop(0,'#0c2033');sky.addColorStop(1,'#1b425e');
        ctx.fillStyle=sky;ctx.fillRect(0,44,W,H-88);
        const sweep=Math.sin(now*2.2)*180;
        ctx.fillStyle='rgba(255,216,96,0.16)';
        ctx.beginPath();ctx.moveTo(390,660);ctx.lineTo(240+sweep,44);ctx.lineTo(500+sweep,44);ctx.closePath();ctx.fill();
        ctx.beginPath();ctx.moveTo(W-390,660);ctx.lineTo(W-500-sweep,44);ctx.lineTo(W-240-sweep,44);ctx.closePath();ctx.fill();
        const towers=[[48,118,410],[188,136,485],[346,112,360],[W-458,112,360],[W-324,136,485],[W-166,118,410]];
        for(const [bx,bw,bh] of towers){
          ctx.fillStyle='#0a1724';ctx.fillRect(bx,660-bh,bw,bh);
          ctx.fillStyle='rgba(255,226,142,0.45)';
          for(let wy=660-bh+32;wy<620;wy+=42)for(let wx=bx+18;wx<bx+bw-22;wx+=28)ctx.fillRect(wx,wy,14,22);
        }
        // 中央发光 12 米巨幕大屏
        ctx.fillStyle='#d42228';ctx.fillRect(510,126,900,310);
        ctx.strokeStyle='#ffcf40';ctx.lineWidth=10;ctx.strokeRect(510,126,900,310);
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle='#fff9eb';ctx.font='900 72px sans-serif';ctx.fillText('海湾中央站 · 12 米大屏',W*0.5,232);
        ctx.fillStyle='#ffdf66';ctx.font='900 54px sans-serif';ctx.fillText('潮湾保险豪掷八十万 · 剪彩盛典',W*0.5,350);
        // 蓝线地铁直达提示条
        ctx.fillStyle='#196eb8';ctx.fillRect(410,486,1100,114);
        ctx.strokeStyle='#7cc8ff';ctx.lineWidth=5;ctx.strokeRect(410,486,1100,114);
        ctx.fillStyle='#ffffff';ctx.font='900 46px sans-serif';
        ctx.fillText('蓝线「中央线」：骑楼站  →  两站直达海湾中央站！',W*0.5,544);

        drawSubtitleBar('「下站狂欢：海湾中央站北侧 12 米大屏广场，副总裁携全城媒体现场剪彩！」');
      }else{
        // 第三幕：海湾新城 CBD 三大庆典分会场导览！
        ctx.fillStyle='#102433';ctx.fillRect(0,44,W,H-88);
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle='#ffcf40';ctx.font='900 62px sans-serif';
        ctx.fillText('海湾新城 CBD · 零鼠患狂欢三大分会场',W*0.5,122);
        const cards=[
          ['铁港大厦 F2','投资者涨停路演','复印机 / 股价 PPT','#1d8a5a'],
          ['都会广场 F2','¥9,999 黄金防鼠展','限量纯金防鼠盲盒','#c92d2d'],
          ['南湾酒店 F2','高管零鼠患庆功宴','三层蛋糕香槟金字塔','#b52e56']
        ];
        cards.forEach(([t1,t2,t3,col],idx)=>{
          const cx=90+idx*595;
          ctx.fillStyle='#0a1924';ctx.fillRect(cx,198,550,398);
          ctx.fillStyle=col;ctx.fillRect(cx,198,550,126);
          ctx.strokeStyle='#ffcf40';ctx.lineWidth=6;ctx.strokeRect(cx,198,550,398);
          ctx.fillStyle='#ffffff';ctx.font='900 52px sans-serif';ctx.fillText(t1,cx+275,262);
          ctx.fillStyle='#ffe68c';ctx.font='900 46px sans-serif';ctx.fillText(t2,cx+275,408);
          ctx.fillStyle='#a8d8d0';ctx.font='800 36px sans-serif';ctx.fillText(t3,cx+275,508);
        });
        drawSubtitleBar('「从骑楼站乘蓝线两站直达海湾中央站，海湾新城三场零鼠患盛典同步开启！」');
      }

      // 实时光学投影：只有老鼠在光束内「跳起来」时，银幕上才会实时映出跃起黑鼠剪影！
      if(liveProj){
        drawLeapingRatSilhouette(ctx,liveProj.x,liveProj.y,liveProj.scale,liveProj.hop,liveProj.flipX);
      }
    }

    // 影院宽银幕胶片黑边与场次字样
    ctx.fillStyle='#050d0d';
    ctx.fillRect(0,0,W,44);
    ctx.fillRect(0,H-44,W,44);
    ctx.fillStyle='rgba(255,244,210,0.55)';
    ctx.font='700 24px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillText('STARLIGHT CINEMA · HALL 01 · 2.40:1 SCOPE',36,22);
    ctx.textAlign='right';
    ctx.fillText(cinDone?'LIVE ALERT · CBD 12M SCREEN':'REEL 02 · TIDE BAY INSURANCE',W-36,22);

    cinMovieTex.needsUpdate=true;
  }

  // 真正进入星光影城 F2 / F3 室内放映厅：复用建筑真实 10 米 cinemaScreen + 红绒 cinemaBank 座椅！
  function syncIndoorCinemaHall(b,plan,lv){
    const key=b.id+':hall:'+lv;
    if(cinHallKey===key)return;
    if(cinHallProjGroup&&typeof CITYPARTS!=='undefined'&&CITYPARTS.unregisterGroup){
      try{CITYPARTS.unregisterGroup(cinHallProjGroup);}catch(_){}
    }
    disposeGroup(cinHallProjGroup);
    disposeGroup(cinHallRoot);
    if(cinMovieCanvas&&cinMovieCanvas.ink&&typeof __ink==='function'){
      try{__ink(-1,cinMovieCanvas.ink);cinMovieCanvas.ink=0;}catch(_){}
    }
    if(cinMovieTex){try{cinMovieTex.dispose();}catch(_){}}
    cinHallRoot=cinHallProjGroup=cinHallMovieScreen=cinHallBeam=cinHallPopcorn=null;
    cinMovieCanvas=cinMovieTex=null;
    cinMovieLastT=-99;cinMovieForce=true;cinHallBeamDwell=0;
    clearOwner(cinHallOwner);
    cinHallCrowd=[];
    cinHallKey=key;

    const objs=plan.objs||[];
    const scr=objs.find(o=>o.kind==='cinemaScreen');
    const banks=objs.filter(o=>o.kind==='cinemaBank');
    const screenW=scr?Math.max(5,(scr.w||10)-0.14):9.86;
    const screenX=scr?(scr.x+(scr.w||10)*0.5):(plan.x0+plan.w*0.5);
    const screenZ=scr?(scr.y+0.5):(plan.y0+plan.h-2.5);
    // 严格居中放在 2m 宽中央过道内（避开北侧走廊墙与后排红绒座椅），并注册独立实体碰撞箱彻底杜绝穿模！
    const projX=screenX;
    const projZ=Math.max(plan.y0+12.2,screenZ-8.0);
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():(lv*3.2);
    const scope=typeof WRECK3!=='undefined'&&WRECK3.layer?WRECK3.layer():(b.id+':'+lv);
    cinHallPos={projX,projZ,screenX,screenZ,screenW,baseY,level:lv,scope};
    cinMovieSeen=true;

    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      // 1) 独立实体放映机台（加入 CITYPARTS 室内实体碰撞箱，老鼠撞上去绝不穿模，还可直接跳上机顶！）
      const pg=new THREE.Group();
      pg.name='story:ch2_cinema_projector';
      pg.position.set(projX,baseY,projZ);
      const pParts=[];
      const pBox=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>RIG.addPart(pParts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const pCyl=(c,x,y,z,r,h,rx=0,ry=0,rz=0)=>RIG.addPart(pParts,RIG.cylG(r,r,h,12),c,x,y,z,rx,ry,rz);
      pBox(0x28313b,0,0.46,0,0.84,0.92,0.66);        // 放映台底座
      pBox(0x3a4654,0,0.94,0,0.90,0.05,0.72);        // 金属台面
      pBox(0x181e26,0,1.18,0,0.52,0.40,0.56);        // 35mm 放映机机身
      pCyl(0xcbd6e0,-0.30,1.52,-0.08,0.18,0.05,0,0,PI*0.5); // 左后胶片盘
      pCyl(0xcbd6e0,-0.30,1.52,0.14,0.16,0.05,0,0,PI*0.5);  // 左前胶片盘
      pCyl(0x303a45,0,1.22,0.34,0.095,0.18,PI*0.5,0,0);     // 镜头筒（朝向 +Z 银幕）
      const pm=RIG.meshOf(pParts,RIG.matBody());
      pm.castShadow=true;pm.receiveShadow=true;
      pg.add(pm);
      const lensGlow=new THREE.Mesh(RIG.cylG(0.075,0.075,0.02,12),new THREE.MeshBasicMaterial({color:0xfff4c2}));
      lensGlow.rotation.x=PI*0.5;
      lensGlow.position.set(0,1.22,0.435);
      pg.add(lensGlow);
      R3.add(pg);
      pg.updateMatrixWorld?.(true);
      cinHallProjGroup=pg;
      if(typeof CITYPARTS!=='undefined'&&CITYPARTS.registerGroup){
        CITYPARTS.registerGroup(pg,{
          type:'kiosk',
          scope,
          beforeBreak:()=>{if(!cinDone)triggerCinema('indoor');}
        });
      }

      // 2) 非碰撞视觉组（光束 + 正在播映的 10 米动态电影画面 + 爆米花特效，保证放映机与银幕之间 0 空气墙！）
      const g=new THREE.Group();
      g.name='story:ch2_indoor_cinema_hall';
      g._noDynamicSolid=true;
      g.position.set(0,baseY,0);

      // 2.40:1 标准 CinemaScope 电影宽银幕（5.28m × 2.20m，匹配 1920×800 正方像素）+ 两侧影院红绒遮幅帷幕盖住原白板多余宽度！
      const movieW=Math.min(5.28,Math.max(4.2,screenW-0.6));
      const movieH=movieW/2.4;
      const maskParts=[];
      // 完整深色背框盖住原建筑 9.36×1.90 狭长白板，左右配经典影院红绒遮幅帘
      RIG.addPart(maskParts,RIG.boxG(Math.max(movieW+0.2,screenW-0.25),2.34,0.03),0x10131a,screenX,1.38,screenZ-0.165);
      const sideW=Math.max(0.25,(screenW-0.30-movieW)*0.5);
      for(const s of [-1,1]){
        const cx=screenX+s*(movieW*0.5+sideW*0.5);
        RIG.addPart(maskParts,RIG.boxG(sideW,2.38,0.08),0x6b1824,cx,1.38,screenZ-0.175);
        RIG.addPart(maskParts,RIG.boxG(0.08,2.38,0.10),0xd6a638,screenX+s*(movieW*0.5+0.04),1.38,screenZ-0.185);
      }
      const maskMesh=RIG.meshOf(maskParts,RIG.matBody());
      g.add(maskMesh);

      let screenMat=new THREE.MeshBasicMaterial({color:0x102a27});
      if(typeof document!=='undefined'&&document.createElement){
        try{
          cinMovieCanvas=document.createElement('canvas');
          cinMovieCanvas.width=1920;cinMovieCanvas.height=800;
          cinMovieTex=new THREE.CanvasTexture(cinMovieCanvas);
          cinMovieTex.encoding=THREE.sRGBEncoding;
          cinMovieTex.generateMipmaps=true;
          screenMat=new THREE.MeshBasicMaterial({map:cinMovieTex});
          renderCinemaMovie(G.t||0,null);
        }catch(_){}
      }
      cinHallMovieScreen=new THREE.Mesh(new THREE.PlaneGeometry(movieW,movieH),screenMat);
      cinHallMovieScreen.rotation.y=PI; // 正面朝北 (-Z) 面向观众席与放映机，2.40:1 比例完全端正不拉伸！
      cinHallMovieScreen.position.set(screenX,1.38,screenZ-0.195);
      g.add(cinHallMovieScreen);
      cinHallPos.movieW=movieW;cinHallPos.movieH=movieH;

      // 轻透暖白放映光束（在银幕前 0.65m 柔和收束，绝不像白雾一样糊住高清电影画面！）
      const beamLen=Math.max(2.0,(screenZ-0.85)-(projZ+0.44));
      const beamMat=new THREE.MeshBasicMaterial({color:0xfff3c8,transparent:true,opacity:0.06,depthWrite:false});
      cinHallBeam=new THREE.Mesh(RIG.cylG(0.10,1.38,beamLen,14),beamMat);
      cinHallBeam.position.set(projX,1.36,projZ+0.44+beamLen*0.5);
      cinHallBeam.rotation.x=PI*0.5;
      g.add(cinHallBeam);

      // 整个放映厅爆米花雪崩特效组
      cinHallPopcorn=new THREE.Group();
      cinHallPopcorn.visible=false;
      for(let i=0;i<22;i++){
        const p=new THREE.Mesh(RIG.sphG(0.09,6,5),new THREE.MeshLambertMaterial({color:0xfff0a4}));
        cinHallPopcorn.add(p);
      }
      g.add(cinHallPopcorn);

      R3.add(g);
      cinHallRoot=g;
    }

    // 在真实红绒座椅上入座 6 位观影市民（闲聊 + 爆场对白全程自然引导玩家坐蓝线去大闹海湾新城 CBD！）
    cinHallOwner={x:projX*T,y:projZ*T};
    if(typeof EventNPCs!=='undefined'&&EventNPCs.spawn){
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
        '看完电影从骑楼站坐蓝线「中央线」，两站就能直达海湾中央站看热闹！',
        '听说海湾新城铁港大厦路演、都会广场黄金防鼠展、南湾酒店婚宴都在同时办！',
        '这宣传片还在吹海湾新城零鼠患呢，待会儿去海湾中央站看看真假！'
      ];
      const panicLines=[
        '月亮上那是十米巨鼠！！刚才片子还在吹海湾新城零鼠患呢！！',
        '快去海湾中央站北侧 12 米大屏看热闹！八十万剪彩肯定要炸锅！！',
        '从骑楼站坐蓝线「中央线」两站就到海湾中央站，铁港大厦和都会广场都在那！',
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
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('cheese',(projX-1.0)*T,(projZ+1.2)*T,0));
      G.foods.push(makeFood('durian',(projX+1.0)*T,(projZ+1.2)*T,0));
    }
  }

  function ensureCinemaScene(){
    ensureCinemaEntryScene();
  }

  function triggerCinema(via='indoor'){
    if(cinDone)return false;
    cinDone=true;cinDoneAt=G.t||0;
    activeStage=5;
    cinMovieForce=true;
    const tx=cinHallPos?cinHallPos.projX*T:CINEMA.x*T;
    const ty=cinHallPos?cinHallPos.projZ*T:(CINEMA.z-2.2)*T;
    renderCinemaMovie(G.t||0,null);
    if(typeof burst==='function')burst(tx,ty,26,'#fff0a4',185);
    if(typeof AU!=='undefined'&&AU.now){
      AU.tone(AU.now(),110,55,0.45,'triangle',0.11);
      AU.noise(AU.now()+0.05,0.25,1800,0.10,'bandpass');
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    if(cinHallOwner&&typeof EventNPCs!=='undefined')EventNPCs.disrupt(cinHallOwner,'cinema');
    const cbdBarks=[
      '月亮上那是十米巨鼠！！快去海湾中央站北侧 12 米大屏看八十万剪彩炸锅！！',
      '从骑楼站坐蓝线「中央线」两站就到海湾中央站，潮湾保险副总正剪彩呢！！',
      '海湾新城的铁港大厦、都会广场、南湾酒店都在搞零鼠患庆典，这下全要翻车了！！',
      '爆米花全飞了！！快发全城热搜，海湾新城 CBD 今晚要大乱了！！'
    ];
    for(let i=0;i<cinHallCrowd.length;i++){
      const n=cinHallCrowd[i];
      if(!n||n.dead)continue;
      n.deckY=null;n.seatMix=0;n.cameraman=true;n.flash=1;
      n.bubble={txt:cbdBarks[i%cbdBarks.length],life:5.4,max:5.4};
    }
    // 同步更新一楼大堂检票员台词：玩家下楼出门时自然引导去骑楼站坐蓝线大闹 CBD！
    for(const u of cinLobbyActors){
      if(!u||u.dead)continue;
      const line='二楼大银幕映出十米巨鼠啦！总部海湾中央站的八十万 12 米大屏剪彩要出大事，快去骑楼站坐蓝线两站直达！';
      if(u.eventNpc)u.eventNpc.idleLines=[line];
      u.bubble={txt:line,life:5.5,max:5.5};
    }
    releaseList([...cinEntryCrowd,...cinGuards]);
    if(typeof npcMakeCrowd==='function')npcMakeCrowd(tx,ty,16*T,'cinema',0.9);
    for(const gd of cinGuards){
      if(!gd||gd.dead)continue;
      if(gd.eventNpc)gd.eventNpc.ai='native';
      gd.grudge=0;gd.state='slip';gd.slipT=2.0;
      gd.bubble={txt:'完了完了影厅里全拍下来了，我奖金没了！！',life:3.8,max:3.8};
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','ch2Cinema',{
        at:{x:tx/T,z:ty/T},
        asset:{quote:[18500,via==='poop'?'星光影城放映厅镜头遭拉屎投出十米巨鼠':'星光影城放映厅《零鼠患》首映惊现十米巨鼠剪影']}
      });
    }
    if(typeof TideStory!=='undefined'&&TideStory.onAction){
      TideStory.onAction('shadowCinema',tx,ty,0,{forcedWitness:true,camera:true});
    }
    if(typeof Casebook!=='undefined'&&Casebook.event)Casebook.event('commercialCinema');
    return true;
  }

  // 若玩家触发了 DistrictPlay 的室内放映厅光束，同样无缝同步完成第 2 章！
  function onIndoorCinema(){
    if(activeStage>=1&&!cinDone)triggerCinema('indoor');
  }

  // [E] 交互提示：室外 2-2 茶铺直播台 / 2-3 贴车往车轮塞屎；室内 2-4 星光影城放映厅光束！
  function offer(){
    if(typeof G==='undefined'||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(G.inBuilding){
      if(isInStarlightBuilding()&&cinHallPos&&!cinDone){
        const x=cinHallPos.projX*T,y=cinHallPos.projZ*T,d=Math.hypot(rat.x-x,rat.y-y);
        if(d<=3.4*T){
          return {
            kind:'ch2Cinema',
            label:'钻进放映光束 · 投出十米巨鼠剪影',
            name:'星光影城放映机',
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
    if(activeStage===4)return [CINEMA.x,CINEMA.z,'星光影城 · 二楼放映厅'];
    return null;
  }

  // 间接引导原则：只在玩家感知范围内（正在眼前逃跑的组长 / 附近响着大喇叭的宣传车 / 已走进星光影城后的放映厅）给出克制近景标点，绝不跨全城强塞 GPS 任务点！
  function activeMarker(){
    if(typeof G==='undefined'||!G.running||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(G.inBuilding){
      if(isInStarlightBuilding()&&!cinDone){
        if(cinHallPos)return {x:cinHallPos.projX,z:cinHallPos.projZ,y:2.1,label:'放映机光束'};
        const p=typeof CITYGAME!=='undefined'&&CITYGAME.current?CITYGAME.current()?.plan:null;
        if(p?.elevator)return {x:p.elevator.x+0.5,z:p.elevator.y+1.5,y:1.8,label:'二楼放映厅'};
      }
      return null;
    }
    if(activeStage<=0||activeStage>=5)return null;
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
        return {x:CINEMA.x,z:CINEMA.z,y:2.8,label:'星光影城（免费电影）',maxDist:320};
      }
      if(Math.hypot(van.x/T-rx,van.y/T-rz)<=95){
        return {x:van.x/T,z:van.y/T,y:3.6,label:'破坏：洗地宣传车（大喇叭）',maxDist:95,destroy:true};
      }
      return null;
    }
    if(activeStage===4&&!cinDone){
      if(cinemaHeard||Math.hypot(CINEMA.x-rx,CINEMA.z-rz)<=42){
        return {x:CINEMA.x,z:CINEMA.z,y:2.8,label:'星光影城（免费电影）',maxDist:320};
      }
    }
    return null;
  }

  // 情境化玩法提示：离目标远了自动消失，靠近目标时显示当前场景玩法与实时进度
  function tutorialPrompt(){
    if(typeof G==='undefined'||!G.running||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return '';
    if(G.inBuilding){
      if(isInStarlightBuilding()){
        if(cinDone){
          return '首映爆场！去骑楼站乘蓝线「中央线」两站到海湾中央站，砸掉 12 米大屏八十万剪彩！';
        }
        if(cinHallPos)return '放映厅 · 走进放映光束按空格跳起来（或空格+左键喷屎跳更高）！';
        return '星光影城大堂 · 乘电梯或走楼梯上二楼放映厅！';
      }
      return '';
    }
    if(activeStage<=0||activeStage>=5)return '';
    if(typeof TideStory!=='undefined'&&TideStory.chapter>=3)return '';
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
      const nearCin=cinemaHeard&&Math.hypot(CINEMA.x-rx,CINEMA.z-rz)<=36;
      if(!nearVan&&!nearCin)return '';
      if(cinemaHeard)return '车道拉屎/空投可搞翻宣传车 · 或直接去星光影城二楼放映厅！';
      return '洗地宣传车正开过来！超到车前车道拉屎设陷阱，或空投砸挡风玻璃';
    }
    if(activeStage===4&&!cinDone){
      if(Math.hypot(CINEMA.x-rx,CINEMA.z-rz)>38)return '';
      return '甩开保安！走进星光影城上二楼放映厅大闹首映';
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

    const dRat=typeof rat!=='undefined'?Math.hypot(runner.x-rat.x,runner.y-rat.y):0;
    const lostSight=dRat>5.0*T&&typeof lineOfSight==='function'&&typeof rat!=='undefined'&&!lineOfSight(rat.x,rat.y,runner.x,runner.y);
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
    const now=G.t||0;
    // 动态接管星光影城真实室内楼层（F1 大堂 / F2 & F3 真实红绒放映厅）！
    if(isInStarlightBuilding()){
      const cur=typeof CITYGAME!=='undefined'&&CITYGAME.current?CITYGAME.current():null;
      const b=G.inBuilding.building,lv=G.inBuilding.level||0;
      const plan=cur?.plan||(typeof CI3!=='undefined'&&CI3.plan?CI3.plan(b,lv):null);
      if(plan){
        if(lv===0){
          syncIndoorCinemaLobby(b,plan);
          if(cinHallRoot)cinHallRoot.visible=false;
          if(cinHallProjGroup)cinHallProjGroup.visible=false;
        }else{
          syncIndoorCinemaHall(b,plan,lv);
          if(cinHallRoot)cinHallRoot.visible=true;
          if(cinHallProjGroup)cinHallProjGroup.visible=true;
        }
      }
      // 实时光学计算：只有老鼠「跳起来」穿过高处放映光束，大银幕上才会映出实时跃起黑鼠剪影（地上走绝不出影子！）
      let liveProj=null;
      if(cinHallPos&&typeof rat!=='undefined'&&(G.inBuilding.level||0)>=1){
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
          const halfScr=Math.max(2.0,(cinHallPos.movieW||5.28)*0.5);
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
        const interval=liveProj?0.05:0.10;
        if(cinMovieForce||now-cinMovieLastT>=interval){
          cinMovieLastT=now;
          cinMovieForce=false;
          renderCinemaMovie(now,liveProj);
        }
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
      if(cinHallBeam){
        cinHallBeam.visible=true;
        if(cinHallBeam.material)cinHallBeam.material.opacity=(cinDone?0.075:0.055)+Math.sin(now*6)*0.015;
      }
      if(cinDone&&cinHallPopcorn&&cinHallPos){
        const age=now-cinDoneAt;
        cinHallPopcorn.visible=age>=0&&age<3.8;
        if(cinHallPopcorn.visible){
          const u=age/3.8;
          cinHallPopcorn.children.forEach((p,i)=>{
            const a=i*0.38;
            const r=0.5+u*(3.2+(i%4)*0.8);
            const h=1.2+Math.sin(Math.min(1,u*1.35)*PI)*(1.9+(i%3)*0.4)-u*1.2;
            p.position.set(cinHallPos.projX+Math.cos(a)*r,Math.max(0.08,h),cinHallPos.projZ+2.0+Math.sin(a)*r);
          });
        }
      }
    }else if(cinHallKey||cinLobbyKey){
      cleanupIndoorCinema();
    }
  }

  function update(dt){
    if(typeof G==='undefined'||!G.running||G.over)return;
    if(runOwner!==G.pursuit){
      reset();
      return;
    }

    // 自由沙盒直接打进第 2 章但没走东广场，靠近骑楼时同样自动开启三大事件！
    if(activeStage===0&&typeof TideStory!=='undefined'&&TideStory.chapter>=2){
      if(typeof rat!=='undefined'&&!G.inBuilding&&G.floor===0){
        const rx=rat.x/T,rz=rat.y/T;
        if(Math.hypot(rx-TEA.x,rz-TEA.z)<85){ensureTeaScene();activeStage=2;}
        else if(Math.hypot(rx-CINEMA.x,rz-CINEMA.z)<75){ensureCinemaScene();activeStage=4;}
      }
    }
    if(activeStage===0){
      if(isInStarlightBuilding())updateCinema(dt);
      else if(cinHallKey||cinLobbyKey)cleanupIndoorCinema();
      return;
    }

    // 仅当玩家大幅绕路提前独自冲进山海茶铺（组长不在场或远远落后）时，才提前切入 2-2，避免抢在组长进站对白前一帧切阶段
    if(typeof rat!=='undefined'&&!G.inBuilding&&G.floor===0){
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
    if(vanRoot)vanRoot.visible=outVis;
    if(cinEntryRoot)cinEntryRoot.visible=outVis;
    if(dropGroup)dropGroup.visible=outVis;

    const now=G.t||0;
    if(teaTableKicked&&teaBoard){
      const u=Math.min(1,Math.max(0.15,(now-(teaDoneAt>0?teaDoneAt:now-0.3))/0.3));
      teaBoard.rotation.z=Math.min(1,u)*(PI*0.48);
    }
  }

  return {
    reset,update,offer,use,startFromEastPlaza,onIndoorCinema,tutorialPrompt,activeMarker,currentSpot,vanBubble,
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
})();
