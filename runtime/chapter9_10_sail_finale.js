// 第 9 章：《白帆岛艺术封神与坦克戒严》（sail-city 海风美术馆 + 星岸中心外防暴坦克/编辑部 + 白帆之门终极董事会）
// 第 10 章：《三大终极禁地自由总攻》（帆影码头潮声号 / 白帆机场 T1 / 东北角核电站）
// 100% 真实可进建筑 + 100% 统一 EventNPCs + 零空气墙 + 自发光高清中文招牌 + 真实地铁播报
const Chapter910SailFinale=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
  const PI=Math.PI;

  const CH9_SITES={
    art:      {id:'bld-sail-city-196',name:'海风美术馆',short:'海风美术馆 F2 空白画布',entX:1266,entZ:316,targetLevel:1},
    starbank: {id:'bld-sail-city-197',name:'星岸中心',short:'星岸中心 · 坦克漂移直播',entX:1195,entZ:327,targetLevel:1},
    gate:     {id:'bld-sail-city-013',name:'白帆之门',short:'白帆之门 F2 最终董事会',entX:1191,entZ:389,targetLevel:1}
  };
  const TANK_SPOT={x:1197,z:327,name:'星岸中心门前 · 退役防暴坦克'};
  const FINALES=[
    {id:'marina',  x:1289.5,z:636,name:'帆影码头 · 潮声号客轮（红线→帆影码头站）',short:'禁地A · 帆影码头潮声号'},
    {id:'airport', x:1370,  z:574,name:'白帆机场 T1 客机（红线→白帆机场站）',     short:'禁地B · 白帆机场T1客机'},
    {id:'plant',   x:1472,  z:143,name:'东北角核电站红按钮（白帆北岛主路）',       short:'禁地C · 核电站红按钮'}
  ];

  let runOwner=null;
  // 0=未开启, 1=第9章白帆岛(海风美术馆→星岸中心坦克/编辑部→白帆之门董事会), 2=第10章三大终极禁地自由总攻
  let activeStage=0;
  let artDone=false,tankDone=false,boardDone=false;

  let indoorKey='',indoorRoot=null,indoorFx=null,indoorFxAt=-99;
  let indoorOwner=null,indoorActors=[],indoorGuards=[],indoorState=null;

  let tankBuilt=false,tankGroup=null,tankOwner=null,tankActors=[],tankSpinAt=-99;

  function disposeGroup(g){
    if(g&&typeof R3!=='undefined'&&R3.scene){
      try{R3.scene.remove(g);}catch(_){}
      try{if(typeof RIG!=='undefined'&&RIG.disposeModel)RIG.disposeModel(g);}catch(_){}
    }
  }
  function clearOwner(o){if(o&&typeof EventNPCs!=='undefined'){o._removed=true;EventNPCs.clear(o);}}
  function makeSignMat(bg,topBg,topTxt,mainTxt,subTxt){
    let mat=new THREE.MeshBasicMaterial({color:0xfff5dc});
    if(typeof document!=='undefined'&&document.createElement){
      try{
        const cv=document.createElement('canvas');cv.width=1024;cv.height=512;
        const ctx=cv.getContext('2d');
        ctx.fillStyle=bg;ctx.fillRect(0,0,1024,512);
        ctx.fillStyle=topBg;ctx.fillRect(0,0,1024,148);
        ctx.fillStyle='#ffcb38';ctx.fillRect(0,148,1024,16);
        ctx.fillStyle='#ffffff';ctx.font='900 64px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(topTxt,512,76);
        ctx.fillStyle='#fff9eb';ctx.font='900 84px sans-serif';
        ctx.fillText(mainTxt,512,286);
        ctx.fillStyle='#ffd858';ctx.font='800 46px sans-serif';
        ctx.fillText(subTxt,512,418);
        const tex=new THREE.CanvasTexture(cv);
        tex.encoding=THREE.sRGBEncoding;tex.generateMipmaps=true;tex._releaseCanvas=true;
        mat=new THREE.MeshBasicMaterial({map:tex});
      }catch(_){}
    }
    return mat;
  }
  function spawnUnified(owner,opts){
    if(typeof EventNPCs!=='undefined'&&EventNPCs.spawn){
      return EventNPCs.spawn(owner,{floor:0,ai:'native',...opts});
    }
    if(typeof spawnNPC!=='function'||typeof G==='undefined'||!Array.isArray(G.npcs))return null;
    const n=spawnNPC(opts.baseKind||'commuter',opts.x/T,opts.y/T,{seed:opts.seed});
    if(n){n.x=opts.x;n.y=opts.y;n.floor=0;if(opts.name)n.name=opts.name;if(opts.ang!=null)n.ang=opts.ang;G.npcs.push(n);}
    return n;
  }
  function cleanupIndoor(){
    disposeGroup(indoorRoot);indoorRoot=indoorFx=null;
    clearOwner(indoorOwner);indoorOwner=null;
    indoorActors=[];indoorGuards=[];indoorKey='';indoorState=null;
  }
  function cleanupTank(){
    disposeGroup(tankGroup);tankGroup=null;
    clearOwner(tankOwner);tankOwner=null;
    tankActors=[];tankBuilt=false;
  }
  function cleanup(){
    cleanupIndoor();
    cleanupTank();
  }
  function reset(){
    cleanup();
    runOwner=typeof G!=='undefined'?G.pursuit:null;
    activeStage=0;
    artDone=tankDone=boardDone=false;
    tankSpinAt=-99;
  }

  function siteKeyOf(b){
    if(!b)return null;
    for(const k of Object.keys(CH9_SITES))if(b.id===CH9_SITES[k].id||b.name===CH9_SITES[k].name)return k;
    return null;
  }
  function pickCenter(plan){
    const cx=plan.x0+plan.w*0.5,cz=plan.y0+plan.h*0.5;
    const elx=plan.elevator?plan.elevator.x:cx,elz=plan.elevator?plan.elevator.y:cz;
    return {x:elx>cx?plan.x0+plan.w*0.38:plan.x0+plan.w*0.62,z:elz>cz?plan.y0+plan.h*0.40:plan.y0+plan.h*0.60};
  }
  function hasPoopNear(tx,tz,rad){
    if(typeof G==='undefined'||!Array.isArray(G.poops))return false;
    for(const p of G.poops){
      if(!p||p.gone||!p.fromRat)continue;
      if(Math.hypot(p.x/T-tx,p.y/T-tz)<=rad)return true;
    }
    return false;
  }

  // ===== 室外：星岸中心门前退役防暴装甲车/坦克 =====
  function ensureTank(){
    if(tankBuilt)return;
    const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(TANK_SPOT.x*T,TANK_SPOT.z*T)||0):0;
    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch9_riot_tank';
      g._noDynamicSolid=true;
      g.position.set(TANK_SPOT.x,gy,TANK_SPOT.z);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z);
      // 履带 + 橄榄军绿装甲车体 + 旋转炮塔 + 长炮管 + 警示灯
      box(0x222629,-1.05,0.34,0,0.48,0.68,3.4);
      box(0x222629,1.05,0.34,0,0.48,0.68,3.4);
      box(0x3a4d34,0,0.82,0,2.1,0.72,3.1);
      box(0x2f402a,0,1.42,-0.1,1.35,0.58,1.55);
      box(0x263423,0,1.46,1.45,0.18,0.18,1.95);
      cyl(0xff4422,0,1.82,-0.25,0.14,0.22);
      const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
      const sign=new THREE.Mesh(RIG.boxG(2.9,1.35,0.04),makeSignMat('#222e1d','#cc2b2b','● 潮湾保险特雇防暴坦克','全岛戒严清场专车','在履带前拉屎或按 E 看它原地漂移！'));
      sign.position.set(0,2.65,-0.2);
      g.add(sign);
      R3.add(g);
      tankGroup=g;
    }
    tankOwner={x:TANK_SPOT.x*T,y:TANK_SPOT.z*T};
    const rep=spawnUnified(tankOwner,{
      indoor:false,baseKind:'commuter',look:'reporter',name:'战地直播记者',ai:'photographer',
      x:(TANK_SPOT.x-2.4)*T,y:(TANK_SPOT.z+2.2)*T,ang:Math.atan2(-2.2,2.4),seed:9201,
      idleLines:['天呐！保险公司把退役防暴坦克开上白帆岛了！！','快看！SHITTY MOUSE 正往坦克履带前冲过去！！']
    });
    const gd=spawnUnified(tankOwner,{
      indoor:false,baseKind:'commuter',look:'guard',name:'坦克指挥官',ai:'story_guard',
      x:(TANK_SPOT.x+2.4)*T,y:(TANK_SPOT.z+1.5)*T,ang:PI,seed:9202,
      guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'不许那只老鼠往我履带前拉香蕉屎！！',
      idleLines:['装甲坦克碾压一切！绝不会踩屎打滑！']
    });
    if(rep)tankActors.push(rep);
    if(gd)tankActors.push(gd);
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('banana',(TANK_SPOT.x-1.6)*T,(TANK_SPOT.z+2.6)*T,0));
    }
    tankBuilt=true;
  }

  function triggerTankDrift(source){
    if(tankDone)return false;
    tankDone=true;
    tankSpinAt=G.t||0;
    const mx=source==='indoor'&&indoorState?indoorState.mainX:TANK_SPOT.x;
    const mz=source==='indoor'&&indoorState?indoorState.mainZ:TANK_SPOT.z;
    if(typeof burst==='function')burst(mx*T,mz*T,28,'#ffdd44',190);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.28,0.22);
    for(const a of tankActors){
      if(!a||a.dead)continue;
      if(a.eventNpc)a.eventNpc.ai='native';
      a.state='slip';a.slipT=3.0;
      a.bubble={txt:a.name==='坦克指挥官'?'卧槽！！四十吨履带踩屎原地三百六十度大漂移了！！':'全球热搜第一！！防暴坦克踩屎漂移撞倒路灯！！',life:4.8,max:4.8};
    }
    for(const a of indoorActors){
      if(!a||a.dead)continue;
      a.state='slip';a.slipT=2.4;
      a.bubble={txt:'卫星直播信号锁死了！全球十亿人都在看坦克踩屎漂移！！',life:4.5,max:4.5};
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','liveHijack',{at:{x:mx,z:mz},asset:{quote:[50000,'退役防暴坦克踩屎原地漂移全球直播']}});
    }
    if(typeof TideStory!=='undefined'){
      TideStory.onAction('liveHijack',mx*T,mz*T,0,{camera:true});
      if(TideStory.pushNews)TideStory.pushNews('全球奇观：潮湾保险特雇防暴坦克踩屎原地漂移！','潮湾保险董事长与法务总监正躲在【白帆之门 F2】召开最终绝密董事会！',7.2);
    }
    if(typeof FX!=='undefined'&&FX.say)FX.say('防暴坦克踩屎原地大漂移！快闯白帆之门 F2 砸掉最终董事会！',4.8);
    return true;
  }

  // ===== 室内楼层搭建（海风美术馆 / 星岸中心 / 白帆之门） =====
  function buildLobby(sk,plan){
    const s=CH9_SITES[sk];
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():0;
    const sx=plan.spawn?plan.spawn.x:(plan.x0+plan.w*0.5)*T;
    const sy=plan.spawn?plan.spawn.y:(plan.y0+plan.h*0.5)*T;
    const cx=plan.elevator?(plan.elevator.x+0.5)*T:(plan.x0+plan.w*0.5)*T;
    const cy=plan.elevator?(plan.elevator.y+1.8)*T:(plan.y0+plan.h*0.5)*T;
    const ux=(sx+cx)*0.5,uy=(sy+cy)*0.5;
    indoorOwner={x:ux,y:uy};
    const msg=sk==='art'?'二楼美术展厅正在拍卖价值五百万的极简空白画布，快乘电梯上二楼！'
      :sk==='starbank'?'二楼新闻编辑部正在全球同步转播防暴坦克清场，快上二楼锁死直播台！'
      :'潮湾保险董事长和法务总监躲在二楼召开最终保命董事会，快乘电梯上二楼！';
    const g=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'worker',name:s.name+'接待员',ai:'pitchman',x:ux,y:uy,ang:Math.atan2(sy-uy,sx-ux),seed:9100+sk.length*9,idleLines:[msg]});
    if(g){g.bubble={txt:msg,life:4.4,max:4.4};indoorActors.push(g);}
    if(Array.isArray(G.foods)&&typeof makeFood==='function')G.foods.push(makeFood('cheese',ux-0.8*T,uy+0.6*T,0));
    indoorState={siteKey:sk,level:0,baseY,mainX:cx/T,mainZ:cy/T};
  }

  function buildF2(sk,plan){
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():3.2;
    const c=pickCenter(plan);
    const mx=c.x,mz=c.z;
    indoorState={siteKey:sk,level:1,baseY,mainX:mx,mainZ:mz};
    indoorOwner={x:mx*T,y:mz*T};

    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch9_indoor_'+sk;
      g._noDynamicSolid=true;
      g.position.set(mx,baseY,mz);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z);

      if(sk==='art'){
        // 金边红丝绒隔离展台 + 五百万空白画布
        box(0x22262c,0,0.42,0,2.2,0.84,1.6);
        box(0xfcfaf2,0,0.88,0,1.75,0.08,1.25);
        box(0xd9a734,0,0.87,0,1.88,0.05,1.38);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#1d1d22','#a87d1a','● 海风美术馆 · 顶级拍卖','¥500万极简空白画布','按 E 或拉屎现场创作《零赔付的凝视》！'));
        sign.position.set(0,2.45,-1.05);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<14;i++){
          const cf=new THREE.Mesh(RIG.boxG(0.22,0.22,0.02),new THREE.MeshBasicMaterial({color:i%2?0xffd540:0xffffff}));
          fx.add(cf);
        }
        g.add(fx);indoorFx=fx;
      }else if(sk==='starbank'){
        // 全球卫星转播导播台
        box(0x1f2b38,0,0.58,0,2.8,1.16,1.1);
        box(0x18a0e8,0,1.35,-0.25,2.4,0.85,0.12);
        cyl(0xe63946,0.9,1.22,0.2,0.18,0.14);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#12263a','#cc2233','● 全球卫星直播总控室','锁定防暴坦克漂移画面','按 E 或拉屎把坦克出丑发向全世界！'));
        sign.position.set(0,2.55,-0.75);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<12;i++){
          const sp=new THREE.Mesh(RIG.boxG(0.24,0.08,0.24),new THREE.MeshBasicMaterial({color:0x44ccff}));
          fx.add(sp);
        }
        g.add(fx);indoorFx=fx;
      }else if(sk==='gate'){
        // 潮湾保险终极董事会金色圆桌 + 纯金零赔付巨印
        box(0x881e2a,0,0.02,0,4.8,0.04,3.4);
        box(0x3a2417,0,0.52,0,3.2,0.92,1.5);
        cyl(0xf0bd32,0,1.22,0,0.38,0.44);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.6,1.76,0.04),makeSignMat('#3a1016','#b81d28','● 潮湾保险 · 最终董事会','绝不赔付五十块誓师大会','按 E 或拉屎砸碎纯金零赔付巨印！'));
        sign.position.set(0,2.48,-1.15);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<16;i++){
          const gd=new THREE.Mesh(RIG.boxG(0.26,0.16,0.22),new THREE.MeshBasicMaterial({color:i%2?0xffd23a:0xfff6dc}));
          fx.add(gd);
        }
        g.add(fx);indoorFx=fx;
      }
      R3.add(g);
      indoorRoot=g;
    }

    if(sk==='art'){
      const cur=spawnUnified(indoorOwner,{indoor:true,baseKind:'walker',look:'artist',name:'策展大师',ai:'boss_lecture',x:mx*T,y:(mz-1.1)*T,ang:PI/2,seed:9301,idleLines:['各位顶级藏家，这幅价值五百万的纯白画布，就差一笔直击灵魂的当代注解！']});
      if(cur)indoorActors.push(cur);
      for(let i=0;i<4;i++){
        const col=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:i%2?'boss':'shopper',name:'亿万藏家',ai:'seated_victim',x:(mx-1.6+i*1.05)*T,y:(mz+1.6)*T,ang:-PI/2,seed:9310+i,idleLines:['太极简了！我出五百万！','快看！那是 SHITTY MOUSE 亲自走上画布了！！']});
        if(col)indoorActors.push(col);
      }
    }else if(sk==='starbank'){
      const dir=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'reporter',name:'全球导播',ai:'boss_lecture',x:mx*T,y:(mz-0.95)*T,ang:PI/2,seed:9401,idleLines:['正在切换全球十亿观众直播信号！别让那只老鼠碰总控台！']});
      if(dir)indoorActors.push(dir);
      const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'guard',name:'演播室保镖',ai:'story_guard',x:(mx+2.1)*T,y:(mz+0.8)*T,ang:PI,seed:9405,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'拦住它！别让它锁死全球坦克漂移画面！！',idleLines:['严守直播总控台！']});
      if(gd){indoorActors.push(gd);indoorGuards.push(gd);}
    }else if(sk==='gate'){
      const chm=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'潮湾保险董事长',ai:'boss_lecture',x:(mx-1.1)*T,y:(mz-1.05)*T,ang:PI/2,seed:9501,idleLines:['就算全城破产，最初那五十块地毯清洗费也绝不赔付！']});
      const law=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'sales',name:'法务总监',ai:'boss_lecture',x:(mx+1.1)*T,y:(mz-1.05)*T,ang:PI/2,seed:9502,idleLines:['董事长放心！只要守住帆影码头潮声号、白帆机场和东北角核电站，我们就稳了！']});
      if(chm)indoorActors.push(chm);
      if(law)indoorActors.push(law);
      for(let i=0;i<2;i++){
        const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'guard',name:'董事长亲卫',ai:'story_guard',x:(mx+(i===0?-2.2:2.2))*T,y:(mz+1.1)*T,ang:i===0?0:PI,seed:9510+i,guardReach:9.0*T,guardChaseSpeed:2.4*T,guardAlertLine:'SHITTY MOUSE 杀进最终董事会了！！保护纯金零赔付印章！！',idleLines:['誓死守护零赔付纯金巨印！']});
        if(gd){indoorActors.push(gd);indoorGuards.push(gd);}
      }
    }
  }

  function completeArt(){
    if(artDone)return false;
    artDone=true;
    indoorFxAt=G.t||0;
    const mx=indoorState?indoorState.mainX:CH9_SITES.art.entX;
    const mz=indoorState?indoorState.mainZ:CH9_SITES.art.entZ;
    if(typeof burst==='function')burst(mx*T,mz*T,26,'#ffd84a',180);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    for(const a of indoorActors){
      if(!a||a.dead)continue;
      a.bubble={txt:a.name==='策展大师'?'神作！！《零赔付的凝视》！当场拍出八百万天价！！':'我出八百万买下这坨艺术史奇迹！！',life:4.8,max:4.8};
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','artSwap',{at:{x:mx,z:mz},asset:{quote:[45000,'海风美术馆空白画布变《零赔付的凝视》拍出八百万']}});
    }
    if(typeof TideStory!=='undefined'){
      TideStory.onAction('artSwap',mx*T,mz*T,0,{camera:true});
      TideStory.onAction('modernArt',mx*T,mz*T,0,{camera:true});
      if(TideStory.pushNews)TideStory.pushNews('艺术界封神！SHITTY MOUSE 画布作品《零赔付的凝视》拍出 ¥800 万！','潮湾保险雇来的退役防暴坦克已开到【星岸中心】门前，快去让坦克履带踩屎漂移！',7.0);
    }
    if(typeof FX!=='undefined'&&FX.say)FX.say('作品《零赔付的凝视》拍出 ¥800 万！下一站：星岸中心门前戏耍防暴坦克！',4.8);
    return true;
  }

  function completeBoardroom(){
    if(boardDone)return false;
    boardDone=true;
    activeStage=2;
    indoorFxAt=G.t||0;
    const mx=indoorState?indoorState.mainX:CH9_SITES.gate.entX;
    const mz=indoorState?indoorState.mainZ:CH9_SITES.gate.entZ;
    if(typeof burst==='function')burst(mx*T,mz*T,32,'#ffaa22',210);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.30,0.24);
    for(const g of indoorGuards){
      if(!g||g.dead)continue;
      if(g.eventNpc)g.eventNpc.ai='native';
      g.state='slip';g.slipT=3.2;
      g.bubble={txt:'纯金零赔付巨印被炸飞了！！',life:4.2,max:4.2};
    }
    for(const a of indoorActors){
      if(!a||a.dead||indoorGuards.includes(a))continue;
      a.state='slip';a.slipT=3.0;
      a.bubble={txt:a.name==='法务总监'?'完了！！快锁死帆影码头潮声号、白帆机场 T1 和东北角核电站红按钮！！':'绝不能让它碰到那三座终极禁地！！',life:5.2,max:5.2};
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','buildingCollapse',{at:{x:mx,z:mz},asset:{quote:[60000,'白帆之门最终董事会崩盘 · 纯金零赔付巨印粉碎']}});
    }
    if(typeof TideStory!=='undefined'){
      if(TideStory.state){
        TideStory.state.martialActive=true;
        TideStory.state.chapter=11;
      }
      TideStory.onAction('buildingCollapse',mx*T,mz*T,0,{camera:true});
      if(TideStory.pushNews)TideStory.pushNews('第 10 章 · 最终总攻：三大终极禁地全面拉响警报！','法务总监漏嘴自曝三大目标：【帆影码头潮声号】(红线→帆影码头站)、【白帆机场 T1】(红线→白帆机场站)、【东北角核电站红按钮】！任选其一终结这笔五十块理赔案！',9.0);
    }
    if(typeof FX!=='undefined'&&FX.say)FX.say('最终章开启！任选三大禁地总攻：帆影码头 / 白帆机场 T1 / 东北角核电站！',5.5);
    return true;
  }

  function nearestFinale(){
    if(typeof rat==='undefined')return FINALES[0];
    const rx=rat.x/T,rz=rat.y/T;
    let best=FINALES[0],bd=1e9;
    for(const f of FINALES){
      const d=Math.hypot(f.x-rx,f.z-rz);
      if(d<bd){bd=d;best=f;}
    }
    return best;
  }

  function offer(){
    if(activeStage<1||typeof G==='undefined'||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(activeStage===1&&artDone&&!tankDone&&!G.inBuilding&&G.floor===0&&tankBuilt){
      const d=Math.hypot(rat.x-TANK_SPOT.x*T,rat.y-TANK_SPOT.z*T);
      if(d<=4.2*T){
        return {kind:'ch9Tank',label:'塞香蕉屎让防暴坦克原地漂移！',name:TANK_SPOT.name,x:TANK_SPOT.x*T,y:TANK_SPOT.z*T,d,anchor:{x:TANK_SPOT.x,z:TANK_SPOT.z,base:1.4,r:1.2,h:0.8}};
      }
    }
    if(activeStage===1&&G.inBuilding&&indoorState&&indoorState.level>=1){
      const sk=indoorState.siteKey;
      const done=(sk==='art'&&artDone)||(sk==='starbank'&&tankDone)||(sk==='gate'&&boardDone);
      if(done)return null;
      const d=Math.hypot(rat.x-indoorState.mainX*T,rat.y-indoorState.mainZ*T);
      if(d>3.6*T)return null;
      if(sk==='art')return {kind:'ch9Art',label:'在 ¥500 万空白画布创作《零赔付的凝视》',name:'空白画布展台',x:indoorState.mainX*T,y:indoorState.mainZ*T,d,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.1,r:0.9,h:0.6}};
      if(sk==='starbank')return {kind:'ch9Broadcast',label:'锁死全球卫星直播：坦克踩屎漂移！',name:'全球直播总控台',x:indoorState.mainX*T,y:indoorState.mainZ*T,d,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.1,r:0.9,h:0.6}};
      if(sk==='gate')return {kind:'ch9Board',label:'砸碎「绝不赔付五十块」纯金巨印！',name:'最终董事会圆桌',x:indoorState.mainX*T,y:indoorState.mainZ*T,d,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.1,r:0.9,h:0.6}};
    }
    return null;
  }

  function use(target){
    if(!target)return false;
    if(target.kind==='ch9Art')return completeArt();
    if(target.kind==='ch9Tank')return triggerTankDrift('outdoor');
    if(target.kind==='ch9Broadcast')return triggerTankDrift('indoor');
    if(target.kind==='ch9Board')return completeBoardroom();
    return false;
  }

  function outdoorTarget(){
    if(activeStage===1){
      if(!artDone)return {x:CH9_SITES.art.entX,z:CH9_SITES.art.entZ,y:2.6,label:CH9_SITES.art.short};
      if(!tankDone)return {x:TANK_SPOT.x,z:TANK_SPOT.z,y:2.8,label:'星岸中心 · 退役防暴坦克'};
      if(!boardDone)return {x:CH9_SITES.gate.entX,z:CH9_SITES.gate.entZ,y:2.6,label:CH9_SITES.gate.short};
    }
    if(activeStage===2){
      const f=nearestFinale();
      return {x:f.x,z:f.z,y:3.2,label:f.short};
    }
    return null;
  }

  function activeMarker(){
    if(activeStage<1||typeof G==='undefined'||typeof rat==='undefined')return null;
    if(activeStage===1&&G.inBuilding&&indoorState){
      const sk=indoorState.siteKey;
      const done=(sk==='art'&&artDone)||(sk==='starbank'&&tankDone)||(sk==='gate'&&boardDone);
      if(!done){
        if(indoorState.level===0)return {x:indoorState.mainX,z:indoorState.mainZ,y:indoorState.baseY+1.6,label:'乘电梯上二楼'};
        return {x:indoorState.mainX,z:indoorState.mainZ,y:indoorState.baseY+1.9,label:'破坏：'+CH9_SITES[sk].short,destroy:true};
      }
      return null;
    }
    const inRail=typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active();
    const t=outdoorTarget();
    if(inRail)return t?{...t,maxDist:9999,destroy:true}:null;
    if(G.inBuilding||G.floor!==0)return null;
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
    if(activeStage<1||typeof G==='undefined'||typeof rat==='undefined')return '';
    if(activeStage===1){
      if(G.inBuilding&&indoorState){
        const sk=indoorState.siteKey;
        if(indoorState.level===0)return CH9_SITES[sk].name+'大堂 · 乘电梯上二楼！';
        if(sk==='art'&&!artDone)return '海风美术馆 F2：按 E 或拉屎在 ¥500 万空白画布封神！';
        if(sk==='starbank'&&!tankDone)return '星岸中心 F2：按 E 或拉屎锁死全球防暴坦克漂移直播！';
        if(sk==='gate'&&!boardDone)return '白帆之门 F2：按 E 或拉屎砸碎纯金零赔付巨印！';
        return '';
      }
      if(G.inBuilding||G.floor!==0)return '';
      const t=outdoorTarget();
      if(!t||Math.hypot(t.x-rat.x/T,t.z-rat.y/T)>45)return '';
      if(!artDone)return '进入海风美术馆 F2：按 E 或拉屎在 ¥500 万空白画布封神！';
      if(!tankDone)return '在星岸中心防暴坦克履带前拉屎或按 E（也可闯 F2 导播室锁死直播）！';
      if(!boardDone)return '进入白帆之门 F2 最终董事会：按 E 或拉屎砸碎纯金零赔付巨印！';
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
    if(typeof G==='undefined'||!G.running||G.over)return;
    if(runOwner!==G.pursuit){reset();return;}
    if(typeof TideStory==='undefined')return;

    // 严格因果门禁：只有在完成第 8 章（或进入第 10 章自由高危态）后才激活！
    const ch8Done=typeof Chapter78PortCape!=='undefined'&&Chapter78PortCape.activeStage>=3;
    if(activeStage===0&&(ch8Done||TideStory.chapter>=10)){
      activeStage=TideStory.chapter>=11&&boardDone?2:1;
    }
    if(activeStage<1){
      if(indoorRoot||tankBuilt)cleanup();
      return;
    }

    // 室外防暴坦克管理
    if(activeStage===1&&!G.inBuilding&&G.floor===0&&typeof rat!=='undefined'){
      const dtank=Math.hypot(rat.x/T-TANK_SPOT.x,rat.y/T-TANK_SPOT.z);
      if(dtank<120&&!tankBuilt)ensureTank();
      if(tankBuilt&&tankGroup){
        tankGroup.visible=true;
        if(!tankDone&&artDone&&hasPoopNear(TANK_SPOT.x,TANK_SPOT.z,4.2)){
          triggerTankDrift('outdoor');
        }
        if(tankDone&&tankSpinAt>0){
          const age=(G.t||0)-tankSpinAt;
          if(age>=0&&age<5.0){
            tankGroup.rotation.y=age*5.4;
          }
        }
      }
    }else if(tankGroup){
      tankGroup.visible=false;
    }

    // 室内三栋楼同步
    const bObj=G.inBuilding?(G.inBuilding.building||G.inBuilding):null;
    const sk=bObj?siteKeyOf(bObj):null;
    if(activeStage===1&&sk){
      const lvl=G.inBuilding.level||0;
      const key=sk+':'+lvl;
      if(indoorKey!==key){
        cleanupIndoor();
        const cur=typeof CITYGAME!=='undefined'&&CITYGAME.current?CITYGAME.current():null;
        const plan=cur?.plan||(typeof CI3!=='undefined'&&CI3.plan?CI3.plan(bObj,lvl):null);
        if(plan){
          indoorKey=key;
          if(lvl===0)buildLobby(sk,plan);
          else buildF2(sk,plan);
        }
      }
      if(indoorState&&indoorState.level>=1){
        const done=(sk==='art'&&artDone)||(sk==='starbank'&&tankDone)||(sk==='gate'&&boardDone);
        if(!done&&hasPoopNear(indoorState.mainX,indoorState.mainZ,3.4)){
          if(sk==='art')completeArt();
          else if(sk==='starbank')triggerTankDrift('indoor');
          else if(sk==='gate')completeBoardroom();
        }
      }
      if(indoorFx){
        const age=(G.t||0)-indoorFxAt;
        indoorFx.visible=age>=0&&age<3.4;
        if(indoorFx.visible){
          const u=age/3.4;
          indoorFx.children.forEach((b,i)=>{
            const ang=i*0.48+0.25;
            const r=0.45+u*(2.3+(i%3)*0.45);
            const h=1.05+Math.sin(Math.min(1,u*1.3)*PI)*1.1-u*0.9;
            b.position.set(Math.cos(ang)*r,Math.max(0.15,h),Math.sin(ang)*r);
            b.rotation.set(age*3+i,age*2.2,age*3.5);
          });
        }
      }
    }else if(indoorKey){
      cleanupIndoor();
    }
  }

  return {
    reset,update,offer,use,activeMarker,currentSpot,tutorialPrompt,FINALES,
    STORY_BUILDING_IDS:[CH9_SITES.art.id,CH9_SITES.starbank.id,CH9_SITES.gate.id],
    get activeStage(){return activeStage;},
    get artDone(){return artDone;},
    get tankDone(){return tankDone;},
    get boardDone(){return boardDone;}
  };
})();
