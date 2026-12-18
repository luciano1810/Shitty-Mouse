// 第 2 章：《骑楼巨幕与糊图时代》—— 1 次进区引导 + 3 种完全不同玩法的事件
// 2-1 进区引子：老城东广场(86,28) ─[唯一一次跟人跑]→ 山海茶铺(181.8,29.5)
// 2-2 特效屎闹直播间：偷吃免费香蕉/榴莲/汽水，在围观长龙制造 ≥3 人社死多米诺（或直接空投砸翻主播）
// 2-3 街头伏击洗地宣传车：大喇叭宣传车沿骑楼主干道巡游，跑到车道拉屎设陷阱 / 跳起空投砸挡风玻璃让它当街翻车！
// 2-4 甩开捕鼠保安冲影城：翻车刷出增援保安追捕，甩开/滑倒保安冲进星光影城(356,97.5)投出十米巨鼠剪影 → 逼出第3章 80万大屏！
const Chapter2Arcade=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
  const PI=Math.PI;

  const TEA={x:181.8,z:29.5};        // 山海茶铺正门西侧人行道（辟谣直播间）
  const CINEMA={x:356.0,z:97.5};     // 星光影城正门北侧广场（露天首映）

  // 唯一一段进区引导路径（逐点验证 100% 无建筑阻挡的主干道走廊）
  const PATH_TO_TEA=[[86.2,22.5],[135.0,22.5],[179.5,22.5],[179.5,29.5],[181.5,29.5]];

  // 潮湾保险「零鼠患」大喇叭洗地宣传车巡游环线（逐点验证 r=24 宽幅主干道 100% 畅通，从山海茶铺北口直接开到玩家脸前停播再南下！）
  const VAN_LOOP=[
    [180.5,29.2],[180.5,76.5],[273.5,76.5],[355.0,76.5],
    [355.0,95.5],[273.5,95.5],[273.5,76.5],[180.5,76.5]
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

  // 2-3 潮湾保险「零鼠患」大喇叭洗地宣传车
  let van=null; // {x,y,ang,wpIdx,state:'patrol'|'skid'|'wrecked',skidT,vx,vy,spin,nextBark,nextHorn,lastFlyer}
  let vanRoot=null,vanBody=null,vanWheels=[],vanStrobe=null,vanWaveRing=null,vanDriver=null;
  let vanBuilt=false,vanDone=false,vanDoneAt=-99,vanOldPoops=new Set(),cinemaHeard=false;

  // 2-4 星光影城：门外红毯爆米花车（绝不在雨里搭露天白板！）+ 真正进入星光影城室内 F1 大堂 → F2/F3 真放映厅巨幕首映！
  let cinEntryRoot=null,cinEntryBuilt=false;
  let cinHallRoot=null,cinHallShadow=null,cinHallBeam=null,cinHallPopcorn=null;
  let cinHallKey='',cinHallPos=null; // {projX,projZ,screenX,screenZ,baseY,level}
  let cinDone=false,cinDoneAt=-99;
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
    disposeGroup(cinHallRoot);
    cinHallRoot=cinHallShadow=cinHallBeam=cinHallPopcorn=null;
    clearOwner(cinLobbyOwner);clearOwner(cinHallOwner);
    cinLobbyOwner=cinHallOwner=null;
    releaseList([...cinLobbyActors,...cinHallCrowd]);
    cinLobbyActors=[];cinHallCrowd=[];
    cinLobbyKey='';cinHallKey='';cinHallPos=null;
  }

  function cleanup(){
    disposeGroup(dropGroup);disposeGroup(teaRoot);disposeGroup(vanRoot);disposeGroup(cinEntryRoot);
    dropGroup=teaRoot=teaBoard=teaLed=vanRoot=vanBody=vanStrobe=vanWaveRing=cinEntryRoot=null;
    vanWheels=[];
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
    teaDone=vanDone=cinDone=false;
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
      box(0xd93030,0,0.40,0,0.68,0.76,1.82);
      box(0xfff7e2,0,0.80,0,0.74,0.06,1.88);
      box(0xffcb38,-0.35,0.52,0,0.04,0.24,1.56);
      cyl(0x1f2429,-0.12,0.96,0,0.025,0.30);     // 桌面电容麦支架
      cyl(0x2a323c,-0.12,1.14,0,0.06,0.12);      // 话筒防喷海绵
      box(0x9a6b3b,0,0.93,0.56,0.46,0.24,0.48);
      cyl(0xffe047,-0.08,1.08,0.50,0.08,0.14);   // 香蕉
      cyl(0x88b83c,0.08,1.09,0.62,0.10,0.16);    // 榴莲
      cyl(0x3ab8e8,0.0,0.98,-0.56,0.07,0.20);    // 汽水罐
      // 直播间背后龙门桁架 + 顶部灯箱框
      for(const sz of [-1.42,1.42])box(0x252d36,0.55,1.42,sz,0.12,2.84,0.12);
      box(0x252d36,0.55,2.78,0,0.16,0.16,3.02);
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

      // 背后自发光《● LIVE 紧急辟谣直播间》高清文字背景墙 + 顶牌！
      let signMat=new THREE.MeshBasicMaterial({color:0xfff4d6});
      if(typeof document!=='undefined'&&document.createElement){
        try{
          const cv=document.createElement('canvas');
          cv.width=640;cv.height=320;
          const ctx=cv.getContext('2d');
          ctx.fillStyle='#163d59';ctx.fillRect(0,0,640,320);
          ctx.fillStyle='#e02828';ctx.fillRect(0,0,640,98);
          ctx.fillStyle='#ffcb38';ctx.fillRect(0,98,640,12);
          ctx.fillStyle='#ffffff';
          ctx.beginPath();ctx.arc(62,49,18,0,PI*2);ctx.fill();
          ctx.font='900 50px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
          ctx.fillText('LIVE  紧急辟谣直播间',96,52);
          ctx.fillStyle='#fff6db';ctx.textAlign='center';
          ctx.font='900 62px sans-serif';
          ctx.fillText('潮湾连续七年零鼠患',320,178);
          ctx.fillStyle='#ffd252';ctx.font='700 34px sans-serif';
          ctx.fillText('现场免费试吃 · 绝无鼠患 全是P图',320,256);
          const tex=new THREE.CanvasTexture(cv);
          signMat=new THREE.MeshBasicMaterial({map:tex});
        }catch(_){}
      }
      const backdrop=new THREE.Mesh(RIG.boxG(0.10,1.58,2.84),signMat);
      backdrop.position.set(0.52,2.02,0);
      g.add(backdrop);

      // 顶部巨大闪烁红球 ON AIR 直播提示灯
      teaLed=new THREE.Mesh(RIG.sphG(0.20,10,8),new THREE.MeshBasicMaterial({color:0xff2424}));
      teaLed.position.set(0.42,3.02,0.0);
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
      x:(TEA.x-0.6)*T,y:TEA.z*T,ang:PI,seed:2101
    });
    if(prAgent){
      prAgent._ch2Actor=true;
      prAgent.post={x:(TEA.x-0.6)*T,y:TEA.z*T,ang:PI,type:'queue',clock:0,duration:9999,_ch2:true};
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
  // 进场拐弯路径：先从茶铺西侧主干道拐角外 (148, 22.5) 开过来，绝不凭空刷在玩家脸上！
  const VAN_ENTRY=[[180.5,22.5],[180.5,29.2]];

  function ensurePropagandaVan(){
    if(vanBuilt)return;
    vanBuilt=true;
    // 记录宣传车出动前已有的旧屎（确保开到茶铺门口停播时不会误踩 2-2 残留屎秒翻，必须由玩家主动新拉屎伏击！）
    vanOldPoops=new Set(Array.isArray(G.poops)?G.poops:[]);
    van={
      x:148.0*T,y:22.5*T,ang:0,entryIdx:0,wpIdx:1,
      state:'patrol',skidT:0,vx:0,vy:0,spin:0,
      holdT:0,greeted:false,
      nextBark:0,nextHorn:0,lastFlyer:{x:148.0*T,y:22.5*T}
    };
    // 远处先响起一阵渐近的大喇叭号角，告诉玩家有大车正从街角开过来
    if(typeof AU!=='undefined'&&AU.now){
      const t0=AU.now();
      AU.tone(t0,392,523,0.16,'triangle',0.045);
      AU.tone(t0+0.18,523,659,0.20,'triangle',0.045);
    }
    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const root=new THREE.Group();
      root.name='story:ch2_propaganda_van';
      root._noDynamicSolid=true; // 防止车顶发光招牌/声波环产生巨大空气墙
      const body=new THREE.Group();
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,0);
      const cyl=(c,x,y,z,r,h,rx=0,rz=0)=>RIG.addPart(parts,RIG.cylG(r,r,h,10),c,x,y,z,rx,0,rz);
      // 极高辨识度的「亮黄 + 猩红 + 奶白」游街大喇叭宣传花车（雨夜也一眼认出，绝不混进普通路人车流！）
      box(0xffc933,0,0.48,0,2.10,0.48,4.15);        // 亮黄加宽底盘
      box(0xd93030,0,0.70,0.0,2.14,0.14,4.18);      // 猩红腰线
      box(0xffc933,0,1.06,1.20,2.00,1.12,1.62);     // 亮黄前部驾驶室
      box(0xfffaf0,0,1.14,1.20,2.04,0.38,1.44);     // 奶油白涂装带
      box(0xa6dcff,0,1.20,2.00,1.64,0.46,0.08);     // 挡风玻璃
      box(0xfff18a,-0.70,0.60,2.06,0.38,0.24,0.08); // 左前大灯
      box(0xfff18a,0.70,0.60,2.06,0.38,0.24,0.08);  // 右前大灯
      box(0xff3838,-0.70,0.64,-2.06,0.38,0.22,0.08);// 尾灯
      box(0xff3838,0.70,0.64,-2.06,0.38,0.22,0.08);
      // 后部敞篷广播平台护栏（z=-2.02 .. -0.35，平台面 y=0.72）
      box(0xfffaf0,-0.98,0.94,-1.18,0.09,0.46,1.66);
      box(0xfffaf0,0.98,0.94,-1.18,0.09,0.46,1.66);
      box(0xd93030,0,0.94,-2.00,2.02,0.46,0.09);
      // 车顶超显眼双大号扩音喇叭
      cyl(0xfff5d8,-0.62,1.82,1.45,0.26,0.66,PI/2,0);
      cyl(0xfff5d8,0.62,1.82,1.45,0.26,0.66,PI/2,0);
      cyl(0xd93030,-0.62,1.82,1.76,0.28,0.08,PI/2,0);
      cyl(0xd93030,0.62,1.82,1.76,0.28,0.08,PI/2,0);
      const mesh=RIG.meshOf(parts,RIG.matBody());
      mesh.castShadow=true;mesh.receiveShadow=true;
      body.add(mesh);

      // 自发光巨幅双面《连续七年零鼠患 · 星光影城首映》车顶高清文字灯箱招牌（雨天也极其醒目！）
      const signFrame=new THREE.Mesh(RIG.boxG(2.12,1.46,0.20),new THREE.MeshBasicMaterial({color:0xd93030}));
      signFrame.position.set(0,2.28,0.26);
      body.add(signFrame);
      let vanSignMat=new THREE.MeshBasicMaterial({color:0xfff7dc});
      if(typeof document!=='undefined'&&document.createElement){
        try{
          const cv=document.createElement('canvas');
          cv.width=640;cv.height=360;
          const ctx=cv.getContext('2d');
          ctx.fillStyle='#fff7dc';ctx.fillRect(0,0,640,360);
          ctx.fillStyle='#d93030';ctx.fillRect(0,0,640,104);
          ctx.fillStyle='#ffcb38';ctx.fillRect(0,104,640,12);
          ctx.fillStyle='#ffffff';ctx.font='900 54px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
          ctx.fillText('潮湾保险 · 辟谣宣传车',320,54);
          ctx.fillStyle='#163d59';ctx.font='900 66px sans-serif';
          ctx.fillText('连续七年零鼠患',320,192);
          ctx.fillStyle='#c93030';ctx.font='800 38px sans-serif';
          ctx.fillText('星光影城二楼免费放公益大片！',320,286);
          vanSignMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv)});
        }catch(_){}
      }
      const signFace=new THREE.Mesh(RIG.boxG(1.94,1.26,0.24),vanSignMat);
      signFace.position.set(0,2.28,0.26);
      body.add(signFace);

      // 车顶高频闪烁红金双警示灯
      vanStrobe=new THREE.Mesh(RIG.sphG(0.28,10,8),new THREE.MeshBasicMaterial({color:0xff4422}));
      vanStrobe.position.set(0,3.16,0.26);
      body.add(vanStrobe);

      // 车顶大喇叭周期扩散声波环（纯视觉提示这辆车在疯狂广播！）
      vanWaveRing=new THREE.Mesh(
        new THREE.RingGeometry(0.45,0.62,20),
        new THREE.MeshBasicMaterial({color:0xffe46b,transparent:true,opacity:0.65,side:THREE.DoubleSide,depthWrite:false})
      );
      vanWaveRing.rotation.x=-PI/2;
      vanWaveRing.position.set(0,2.05,1.45);
      body.add(vanWaveRing);

      // 4 个会转的车轮
      vanWheels=[];
      const wGeo=RIG.cylG(0.38,0.38,0.26,12);
      const wMat=new THREE.MeshLambertMaterial({color:0x1b2026});
      for(const [wx,wz] of [[-1.02,1.32],[1.02,1.32],[-1.02,-1.32],[1.02,-1.32]]){
        const w=new THREE.Mesh(wGeo,wMat);
        w.rotation.z=PI/2;
        w.position.set(wx,0.38,wz);
        body.add(w);
        vanWheels.push(w);
      }

      root.add(body);
      const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
      root.position.set(van.x/T,gy,van.y/T);
      R3.add(root);
      vanRoot=root;
      vanBody=body;
    }

    // 真实 EventNPCs 宣传车广播员：站在敞篷后斗里通过 EventNPCs followOffset + deckY 同步挥手广播，翻车时由 EventNPCs.disrupt 甩落地面！
    const gy0=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
    vanNpcOwner={x:van.x,y:van.y,yaw:PI/2-van.ang,groundY:gy0};
    vanDriver=spawnUnified(vanNpcOwner,{
      baseKind:'commuter',look:'sales',name:'洗地宣传车广播员',
      ai:'pitchman',idleActivity:'explain',
      x:van.x,y:van.y,ang:van.ang,seed:2250,
      followOffset:{dx:0,dz:-1.10},
      deckY:ev=>(ev.groundY||0)+0.72
    });
    if(vanDriver)vanDriver._ch2Actor=true;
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
      const wp=entering?VAN_ENTRY[van.entryIdx]:VAN_LOOP[van.wpIdx%VAN_LOOP.length];
      const gx=wp[0]*T,gy=wp[1]*T;
      const dx=gx-van.x,dy=gy-van.y;
      const dist=Math.hypot(dx,dy);
      if(van.holdT>0){
        // 首次从街角开到山海茶铺门前停 3.2 秒狂喊广播撒传单，再缓缓起步南下！
        van.holdT-=dt;
      }else if(dist<1.8*T){
        if(entering){
          van.entryIdx++;
          if(van.entryIdx>=VAN_ENTRY.length&&!van.greeted){
            van.greeted=true;
            van.holdT=3.2;
            if(vanDriver&&!vanDriver.dead){
              const intro='【大喇叭】茶铺直播系AI换脸！今晚星光影城二楼免费放《零鼠患大片》！';
              if(typeof EventNPCs!=='undefined'&&EventNPCs.speak)EventNPCs.speak(vanDriver,intro,3.8,'chat');
              else vanDriver.bubble={txt:intro,life:3.8,max:3.8};
            }
            for(let i=0;i<5;i++)dropBreadcrumb(van.x+(Math.random()-0.5)*2.6*T,van.y+(Math.random()-0.5)*2.6*T,0xfff6dc);
          }
        }else{
          van.wpIdx=(van.wpIdx+1)%VAN_LOOP.length;
        }
      }else{
        const targetAng=Math.atan2(dy,dx);
        let diff=targetAng-van.ang;
        while(diff>PI)diff-=2*PI;
        while(diff<-PI)diff+=2*PI;
        van.ang+=Math.max(-3.6*dt,Math.min(3.6*dt,diff));
        // 进场拐弯段稍快(270)迅速驶到街角入镜，巡游段保持舒缓(195)方便玩家超前拉屎设陷阱！
        const sp=entering?270:195;
        van.x+=Math.cos(van.ang)*sp*dt;
        van.y+=Math.sin(van.ang)*sp*dt;
      }
      // 玩家靠近宣传车听到大喇叭播音后，立刻解锁星光影城入口与标点（因果自然得知电影院首映！）
      if(!cinemaHeard&&typeof rat!=='undefined'&&Math.hypot(van.x-rat.x,van.y-rat.y)<18*T){
        cinemaHeard=true;
        ensureCinemaEntryScene();
        if(vanDriver&&!vanDriver.dead){
          const line='【大喇叭】各位市民请移步东南边星光影城二楼，免费看《零鼠患》首映领爆米花！';
          if(typeof EventNPCs!=='undefined'&&EventNPCs.speak)EventNPCs.speak(vanDriver,line,3.8,'chat');
          else vanDriver.bubble={txt:line,life:3.8,max:3.8};
        }
      }
      // 同步 vanNpcOwner 供 EventNPCs.move 统一驱动车斗上的广播员（不抢 updateNPCs 控制权！）
      const gyVan=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(van.x,van.y)||0):0;
      if(vanNpcOwner){vanNpcOwner.x=van.x;vanNpcOwner.y=van.y;vanNpcOwner.yaw=PI/2-van.ang;vanNpcOwner.groundY=gyVan;}
      if(vanDriver&&!vanDriver.dead&&now>=van.nextBark){
        van.nextBark=now+4.2;
        const lines=[
          '【广播】茶铺直播纯属AI换脸！潮湾连续七年零鼠患！',
          '【广播】请市民远离谣言，买份防鼠险安心睡午觉！',
          '【广播】今晚星光影城放映《零鼠患公益大片》，欢迎围观！'
        ];
        const line=lines[Math.floor(now*0.25)%lines.length];
        if(typeof EventNPCs!=='undefined'&&EventNPCs.speak)EventNPCs.speak(vanDriver,line,3.4,'chat');
        else vanDriver.bubble={txt:line,life:3.4,max:3.4};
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
      for(const w of vanWheels)w.rotation.x+=dt*9.0;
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
      if(typeof isBlockedAt!=='function'||!isBlockedAt(nx,ny,18)){
        van.x=nx;van.y=ny;
      }
      van.ang+=van.spin*damp*dt;
      if(vanBody){
        const u=1-damp;
        vanBody.rotation.z=u*1.28; // 侧翻倒地！
        vanBody.position.y=Math.sin(u*PI)*0.45+u*0.22;
      }
      if(van.skidT<=0)van.state='wrecked';
    }else if(van.state==='wrecked'){
      if(vanStrobe)vanStrobe.visible=Math.sin(now*3)>0.5;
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
      {ox:-1.3,oz:-1.3,look:'shopper',kind:'shopper',seed:2310,line:'听说二楼放映厅今晚免费放《零鼠患公益大片》，还送奶酪爆米花！'},
      {ox:1.3,oz:-1.2,look:'worker',kind:'walker',seed:2311,line:'走走走，快进星光影城上二楼放映厅占前排座！'}
    ];
    for(const sp of doorSpecs){
      const n=spawnUnified(cinNpcOwner,{
        baseKind:sp.kind,look:sp.look,
        x:(CINEMA.x+sp.ox)*T,y:(CINEMA.z+sp.oz)*T,ang:PI/2,seed:sp.seed,
        idleLines:[sp.line]
      });
      if(!n)continue;
      n._ch2Actor=true;
      n.post={x:(CINEMA.x+sp.ox)*T,y:(CINEMA.z+sp.oz)*T,ang:PI/2,type:'queue',clock:0,duration:9999,_ch2:true};
      n.bubble={txt:sp.line,life:4.0,max:4.0};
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

  // 真正进入星光影城 F2 / F3 室内放映厅：复用建筑真实 10 米 cinemaScreen + 红绒 cinemaBank 座椅！
  function syncIndoorCinemaHall(b,plan,lv){
    const key=b.id+':hall:'+lv;
    if(cinHallKey===key)return;
    disposeGroup(cinHallRoot);
    cinHallRoot=cinHallShadow=cinHallBeam=cinHallPopcorn=null;
    clearOwner(cinHallOwner);
    cinHallCrowd=[];
    cinHallKey=key;

    const objs=plan.objs||[];
    const scr=objs.find(o=>o.kind==='cinemaScreen');
    const banks=objs.filter(o=>o.kind==='cinemaBank');
    const screenX=scr?(scr.x+(scr.w||10)*0.5):(plan.x0+plan.w*0.5);
    const screenZ=scr?(scr.y+0.5):(plan.y0+plan.h-2.5);
    const projX=screenX;
    const projZ=Math.max(plan.y0+6.5,screenZ-8.2); // 放在红绒座椅后排中央过道，光束斜照向真实银幕！
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():(lv*3.2);
    cinHallPos={projX,projZ,screenX,screenZ,baseY,level:lv};

    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch2_indoor_cinema_hall';
      g._noDynamicSolid=true; // 严禁在放映机与大银幕的光束之间产生空气墙，老鼠可自由穿过光束直奔大银幕！
      g.position.set(0,baseY,0);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,0);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z);
      // 室内放映厅后排放映机台（跳上去按 E 或往镜头拉屎，直接把十米巨鼠投射到真实室内大银幕！）
      box(0x28313b,projX,0.52,projZ,0.92,1.02,0.72);
      box(0x181e26,projX,1.22,projZ,0.58,0.44,0.64);
      cyl(0xd0dae2,projX-0.18,1.52,projZ,0.18,0.06);
      cyl(0xd0dae2,projX+0.18,1.52,projZ,0.18,0.06);
      cyl(0xffe699,projX,1.22,projZ+0.36,0.10,0.12);
      const m=RIG.meshOf(parts,RIG.matBody());
      m.castShadow=true;m.receiveShadow=true;
      g.add(m);

      // 穿过昏暗放映厅射向真实 10 米大银幕的柔和暖白放映光束！
      const beamLen=Math.max(2.5,(screenZ-projZ)-0.6);
      const beamMat=new THREE.MeshBasicMaterial({color:0xfff1be,transparent:true,opacity:0.19,depthWrite:false});
      cinHallBeam=new THREE.Mesh(RIG.cylG(0.16,2.15,beamLen,14),beamMat);
      cinHallBeam.position.set(projX,1.38,projZ+0.36+beamLen*0.5);
      cinHallBeam.rotation.x=PI*0.5;
      g.add(cinHallBeam);

      // 投射在真实室内 cinemaScreen 表面的巨大黑鼠剪影（触发后显现！）
      const sp=[];
      const sz=screenZ-0.28;
      RIG.addPart(sp,RIG.sphG(1,10,8),0x161a20,screenX,1.32,sz,0,0,0,1.65,0.88,0.04);
      RIG.addPart(sp,RIG.sphG(1,9,7),0x161a20,screenX+1.35,1.62,sz,0,0,0,0.68,0.46,0.04);
      RIG.addPart(sp,RIG.sphG(1,8,6),0x161a20,screenX+1.05,2.04,sz,0,0,0,0.38,0.34,0.04);
      RIG.addPart(sp,RIG.sphG(1,8,6),0x161a20,screenX+1.52,2.00,sz,0,0,0,0.34,0.30,0.04);
      RIG.addPart(sp,RIG.boxG(2.2,0.16,0.04),0x161a20,screenX-2.15,1.02,sz,0,0,0.28);
      cinHallShadow=RIG.meshOf(sp,new THREE.MeshBasicMaterial({color:0x14181e}));
      cinHallShadow.visible=!!cinDone;
      g.add(cinHallShadow);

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

    // 在真实红绒座椅上入座 6 位观影市民（100% 接入统一 EventNPCs，seated: true，受扰乱立刻弹起尖叫拍糊图！）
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
        '嘘！《潮湾保险：七年零鼠患》公益大片开始了！',
        '这宣传片吹得也太假了吧，刚才街上还闹鼠患呢…',
        '免费爆米花真香，别说话好好看电影！'
      ];
      for(let i=0;i<seats.length;i++){
        const st=seats[i];
        const n=EventNPCs.spawn(cinHallOwner,{
          indoor:true,floor:0,baseKind:i%2?'shopper':'walker',look:i%3===0?'elder':i%2?'shopper':'worker',
          ai:'seated_victim',seated:true,
          x:st.x*T,y:st.z*T,ang:PI/2,seed:2370+i,
          deckY:baseY+0.12+st.tier*0.12,
          idleLines:[chatLines[i%chatLines.length]],
          disruptLines:['大银幕上怎么爬过去一只十米巨鼠！！','爆米花全飞了！！快拍下来发热搜！！','潮湾保险这回彻底捂不住了！！']
        });
        if(n){n._ch2Actor=true;cinHallCrowd.push(n);}
      }
    }
    // 过道旁留几份影院零食（榴莲/香蕉/芝士），方便玩家在暗黑放映厅搞特种屎或补充材料！
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('cheese',(projX-1.1)*T,(projZ+1.2)*T,0));
      G.foods.push(makeFood('durian',(projX+1.1)*T,(projZ+1.2)*T,0));
    }
  }

  function ensureCinemaScene(){
    ensureCinemaEntryScene();
  }

  function triggerCinema(via='indoor'){
    if(cinDone)return false;
    cinDone=true;cinDoneAt=G.t||0;
    activeStage=5;
    const tx=cinHallPos?cinHallPos.projX*T:CINEMA.x*T;
    const ty=cinHallPos?cinHallPos.projZ*T:(CINEMA.z-2.2)*T;
    if(cinHallShadow)cinHallShadow.visible=true;
    if(typeof burst==='function')burst(tx,ty,26,'#fff0a4',185);
    if(typeof AU!=='undefined'&&AU.now){
      AU.tone(AU.now(),110,55,0.45,'triangle',0.11);
      AU.noise(AU.now()+0.05,0.25,1800,0.10,'bandpass');
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    if(cinHallOwner&&typeof EventNPCs!=='undefined')EventNPCs.disrupt(cinHallOwner,'cinema');
    for(const n of cinHallCrowd){
      if(!n||n.dead)continue;
      n.deckY=null;n.seatMix=0;n.cameraman=true;n.flash=1;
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
    if(activeStage<=0||activeStage>=5)return null;
    const rx=rat.x/T,rz=rat.y/T;
    if(G.inBuilding){
      if(isInStarlightBuilding()&&!cinDone){
        if(cinHallPos)return {x:cinHallPos.projX,z:cinHallPos.projZ,y:2.1,label:'放映机光束'};
        const p=typeof CITYGAME!=='undefined'&&CITYGAME.current?CITYGAME.current()?.plan:null;
        if(p?.elevator)return {x:p.elevator.x+0.5,z:p.elevator.y+1.5,y:1.8,label:'二楼放映厅'};
      }
      return null;
    }
    if(G.floor!==0)return null;
    if(activeStage===1&&runner&&!runner.dead){
      const d=Math.hypot(runner.x/T-rx,runner.y/T-rz);
      if(d<44){
        const hasBub=!!(runner.bubble&&runner.bubble.life>0.05);
        return {x:runner.x/T,z:runner.y/T,y:hasBub?3.45:2.55,label:'逃跑查勘组长'};
      }
    }
    if(activeStage===2&&!teaDone){
      return {x:TEA.x,z:TEA.z,y:3.55,label:'LIVE 辟谣直播间'};
    }
    if(activeStage===3&&van&&van.state==='patrol'){
      // 宣传车还没搞翻前，标点牢牢锁在亮黄大喇叭宣传车上（绝不抢先切走让玩家漏掉宣传车！），只有玩家主动走到影城门口附近才切去影城
      if(cinemaHeard&&Math.hypot(CINEMA.x-rx,CINEMA.z-rz)<38){
        return {x:CINEMA.x,z:CINEMA.z,y:2.8,label:'星光影城（二楼放映厅）'};
      }
      return {x:van.x/T,z:van.y/T,y:4.15,label:'洗地宣传车（大喇叭）'};
    }
    if(activeStage===4&&!cinDone){
      if(cinemaHeard||Math.hypot(CINEMA.x-rx,CINEMA.z-rz)<35){
        return {x:CINEMA.x,z:CINEMA.z,y:2.8,label:'星光影城（二楼放映厅）'};
      }
    }
    return null;
  }

  // 情境化玩法提示：不发空洞命令，而是给出当前场景的玩法机制与实时进度（社死进度 / 宣传车陷阱 / 室内放映厅）
  function tutorialPrompt(){
    if(typeof G==='undefined'||!G.running||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return '';
    if(activeStage<=0||activeStage>=5)return '';
    if(typeof TideStory!=='undefined'&&TideStory.chapter>=3)return '';
    if(G.inBuilding){
      if(isInStarlightBuilding()&&!cinDone){
        if(cinHallPos)return '放映厅 · 按 E 钻进放映光束，或往放映镜头拉屎投出十米巨鼠！';
        return '星光影城大堂 · 乘电梯或走楼梯上二楼放映厅！';
      }
      return '';
    }
    if(G.floor!==0)return '';
    if(activeStage===1)return '顺着红纸片追查勘组长进山海茶铺';
    if(activeStage===2){
      return `辟谣直播中（已社死 ${Math.min(3,teaVictims.size)}/3）· 偷吃榴莲/香蕉拉特效屎，或空投砸主播`;
    }
    if(activeStage===3){
      if(cinemaHeard)return '车道拉屎/空投可搞翻宣传车 · 或直接去星光影城二楼放映厅！';
      return '洗地宣传车正开过来！超到车前车道拉屎设陷阱，或空投砸挡风玻璃';
    }
    if(activeStage===4&&!cinDone){
      return '甩开捕鼠保安！走进星光影城上二楼放映厅大闹首映';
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
        }else{
          syncIndoorCinemaHall(b,plan,lv);
          if(cinHallRoot)cinHallRoot.visible=true;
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
        cinHallBeam.visible=!cinDone||((now-cinDoneAt)<12);
        if(cinHallBeam.material)cinHallBeam.material.opacity=0.16+Math.sin(now*6)*0.04;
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
        if(cinHallShadow&&cinHallShadow.visible){
          const pulse=1+Math.sin(now*8)*0.05;
          cinHallShadow.scale.set(pulse,pulse,1);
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
    if(activeStage===0)return;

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
    reset,update,offer,use,startFromEastPlaza,onIndoorCinema,tutorialPrompt,activeMarker,currentSpot,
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
    get runner(){return runner;},
    get prAgent(){return prAgent;},
    get guards(){return cinGuards;}
  };
})();
