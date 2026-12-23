// 第 7 章：《东埠港冷链与海鲜霸权》（waterfront 三栋真实建筑）
// 第 8 章：《清岬岛 · 国家一级保护水鼠》（cape-park 湿地观测点 + cape-strand 望潮剧院/灯塔酒店）
// 100% 真实建筑 + 100% 统一 EventNPCs + 零空气墙 + 自发光高清中文招牌 + 真实地铁播报
const Chapter78PortCape=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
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

  let runOwner=null;
  // 0=未开启, 1=第7章东埠港(完成>=2处即开第8章), 2=第8章清岬岛(湿地→望潮剧院→灯塔酒店), 3=完结(开第9章)
  let activeStage=0;
  let crabDone=false,cryoDone=false,hotelDone=false;
  let wetlandDone=false,theatreDone=false,hotpotDone=false;

  let indoorKey='',indoorRoot=null,indoorFx=null,indoorFxAt=-99;
  let indoorOwner=null,indoorActors=[],indoorGuards=[],indoorState=null;

  let wetlandBuilt=false,wetlandGroup=null,wetlandOwner=null,wetlandActors=[],wetlandTalkAt=0,wetlandTalkIdx=0;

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
  function cleanupWetland(){
    disposeGroup(wetlandGroup);wetlandGroup=null;
    clearOwner(wetlandOwner);wetlandOwner=null;
    wetlandActors=[];wetlandBuilt=false;
  }
  function cleanup(){
    cleanupIndoor();
    cleanupWetland();
  }
  function reset(){
    cleanup();
    runOwner=typeof G!=='undefined'?G.pursuit:null;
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

  // ===== 第 8 章 8-1：室外清岬湿地公园观鸟观测点 =====
  function ensureWetland(){
    if(wetlandBuilt)return;
    const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(WETLAND.x*T,WETLAND.z*T)||0):0;
    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch8_wetland';
      g._noDynamicSolid=true;
      g.position.set(WETLAND.x,gy,WETLAND.z);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z);
      // 木质观鸟栈道地台 + 3 台长焦生态三脚架相机 + 标志牌支架
      box(0x6d4a2b,0,0.08,0,5.2,0.16,3.4);
      box(0x885f39,0,0.17,0,4.9,0.04,3.1);
      for(const sx of [-1.8,0,1.8]){
        cyl(0x283038,sx,0.62,1.15,0.035,1.1);
        box(0x1f252b,sx,1.22,1.15,0.22,0.18,0.52);
        cyl(0x46525e,sx,1.22,0.82,0.07,0.34);
      }
      box(0x234c33,0,1.55,-1.55,3.8,1.95,0.10);
      const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
      const sign=new THREE.Mesh(RIG.boxG(3.6,1.82,0.04),makeSignMat('#12452b','#0c7a43','● 国家生态普查观测点','寻访绝迹「黄金水鼠」','按 E 或在镜头前拉屎认证一级保护！'));
      sign.position.set(0,1.55,-1.48);
      g.add(sign);
      R3.add(g);
      wetlandGroup=g;
    }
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
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('banana',(WETLAND.x-1.2)*T,(WETLAND.z+0.2)*T,0));
    }
    wetlandBuilt=true;
  }

  function triggerWetland(){
    if(wetlandDone)return false;
    wetlandDone=true;
    if(typeof burst==='function')burst(WETLAND.x*T,WETLAND.z*T,24,'#ffd84a',170);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    for(let i=0;i<wetlandActors.length;i++){
      const a=wetlandActors[i];
      if(!a||a.dead)continue;
      a.flash=1;
      a.bubble={txt:i===0?'天呐！！真是国家一级保护「黄金水鼠」！！立刻护送它去望潮剧院授勋！！':'拍到了！！谁敢动这只国宝鼠就是违法！！',life:4.8,max:4.8};
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','protectedRat',{at:{x:WETLAND.x,z:WETLAND.z},asset:{quote:[24000,'冒充国家一级保护「黄金水鼠」通过生态鉴定']}});
    }
    if(typeof TideStory!=='undefined'){
      if(TideStory.state)TideStory.state.protectedActive=true;
      TideStory.onAction('protectedRat',WETLAND.x*T,WETLAND.z*T,0,{camera:true});
      if(TideStory.pushNews)TideStory.pushNews('生态局特讯：全城通缉鼠获评国家一级保护「黄金水鼠」！','请市民立即礼让！望潮剧院二楼紧急举办荣誉市民授勋表彰大会，保安已改为仪仗护卫！',6.8);
    }
    if(typeof FX!=='undefined'&&FX.say)FX.say('你现在是国家一级保护「黄金水鼠」了！快去望潮剧院二楼领奖！',4.8);
    return true;
  }

  // ===== 室内楼层搭建（Ch7 三栋 + Ch8 两栋） =====
  function buildLobby(info,plan){
    const s=info.site;
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():0;
    const sx=plan.spawn?plan.spawn.x:(plan.x0+plan.w*0.5)*T;
    const sy=plan.spawn?plan.spawn.y:(plan.y0+plan.h*0.5)*T;
    const cx=plan.elevator?(plan.elevator.x+0.5)*T:(plan.x0+plan.w*0.5)*T;
    const cy=plan.elevator?(plan.elevator.y+1.8)*T:(plan.y0+plan.h*0.5)*T;
    const ux=(sx+cx)*0.5,uy=(sy+cy)*0.5;
    indoorOwner={x:ux,y:uy};
    const msg=info.key==='hotel'?'东港大酒店二楼正在举办「万亿港务零鼠患签约晚宴」，快乘电梯上二楼！'
      :info.key==='theatre'?'尊敬的国宝「黄金水鼠」驾到！荣誉授勋表彰大会在二楼放映厅，请乘电梯！'
      :'生态局和潮湾保险正在二楼港湾火锅直播对质吵翻天了，快乘电梯上二楼！';
    const g=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'worker',name:s.name+'迎宾员',ai:'pitchman',x:ux,y:uy,ang:Math.atan2(sy-uy,sx-ux),seed:7100+info.key.length*11,idleLines:[msg]});
    if(g){g.bubble={txt:msg,life:4.4,max:4.4};indoorActors.push(g);}
    if(Array.isArray(G.foods)&&typeof makeFood==='function')G.foods.push(makeFood(info.key==='hotpot'?'chili':'cheese',ux-0.8*T,uy+0.6*T,0));
    indoorState={ch:info.ch,key:info.key,level:0,baseY,mainX:cx/T,mainZ:cy/T};
  }

  function buildEventFloor(info,plan,lvl){
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():(lvl*3.2);
    const c=pickCenter(plan);
    const mx=c.x,mz=c.z;
    indoorState={ch:info.ch,key:info.key,level:lvl,baseY,mainX:mx,mainZ:mz};
    indoorOwner={x:mx*T,y:mz*T};

    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch78_indoor_'+info.key;
      g._noDynamicSolid=true;
      g.position.set(mx,baseY,mz);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z);

      if(info.key==='crab'){
        // 巨型玻璃海鲜帝王蟹霸权水箱 + 活水泵
        box(0x1f3a4f,0,0.45,0,3.2,0.9,1.25);
        box(0x2898c8,0,1.42,0,3.0,1.05,1.08);
        for(const cx of [-0.9,0,0.9])box(0xd94828,cx,1.18,0.1,0.42,0.18,0.34);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.2,1.55,0.04),makeSignMat('#0e324a','#10789e','● 东埠港海鲜冷库','帝王蟹活水霸权池','按 E 或拉屎爆缸放生帝王蟹！'));
        sign.position.set(0,2.58,-0.68);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<14;i++){
          const cr=new THREE.Mesh(RIG.boxG(0.32,0.14,0.24),new THREE.MeshLambertMaterial({color:i%2?0xd94828:0x66d8ff}));
          fx.add(cr);
        }
        g.add(fx);indoorFx=fx;
      }else if(info.key==='cryo'){
        // 零下30度液氮冷链主控台 + 压力阀 + 冷库货箱
        box(0x2c4154,0,0.68,0,2.4,1.36,1.1);
        cyl(0x3ad5ff,0,1.55,0,0.42,0.28);
        box(0xe63946,0,1.58,0.45,0.52,0.34,0.16);
        for(const sx of [-1.7,1.7])box(0x7ca2bd,sx,0.55,-0.2,0.85,1.1,0.85);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.2,1.55,0.04),makeSignMat('#112c42','#1780a8','● 零下30℃冷链主阀','冰封鼠迹直供专线','按 E 或拉屎泄压全仓冰面漂移！'));
        sign.position.set(0,2.52,-0.62);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<14;i++){
          const ic=new THREE.Mesh(RIG.boxG(0.34,0.05,0.34),new THREE.MeshBasicMaterial({color:0xbef3ff}));
          fx.add(ic);
        }
        g.add(fx);indoorFx=fx;
      }else if(info.key==='hotel'){
        // 金色红毯港务签约长桌 + 万亿合同夹 + 玉玺
        box(0x8e2430,0,0.02,0,4.8,0.04,3.0);
        box(0x52311d,0,0.52,0,3.0,0.92,1.15);
        box(0xf9f3e0,0,1.02,0,0.92,0.04,0.62);
        cyl(0xd9a834,0.75,1.14,0,0.12,0.24);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.3,1.62,0.04),makeSignMat('#4a121b','#b8222e','● 万亿港务签约晚宴','东埠港·绝对零鼠患','按 E 或拉屎在合同盖鼠王大印！'));
        sign.position.set(0,2.35,-0.88);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<12;i++){
          const p=new THREE.Mesh(RIG.boxG(0.28,0.015,0.20),new THREE.MeshLambertMaterial({color:0xfff7df}));
          fx.add(p);
        }
        g.add(fx);indoorFx=fx;
      }else if(info.key==='theatre'){
        // 黄金水鼠授勋红毯颁奖台 + 巨型金牌抱枕
        box(0x9a2030,0,0.14,0,4.4,0.28,2.6);
        box(0x6b1420,0,0.68,0,1.15,0.82,0.85);
        cyl(0xf2c230,0,1.22,0,0.34,0.12);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#114028','#c89214','● 国家一级保护动物','「黄金水鼠」授勋表彰会','按 E 或拉屎登台受勋封神！'));
        sign.position.set(0,2.48,-1.22);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<14;i++){
          const cf=new THREE.Mesh(RIG.boxG(0.18,0.18,0.02),new THREE.MeshBasicMaterial({color:i%2?0xffd540:0xff4455}));
          fx.add(cf);
        }
        g.add(fx);indoorFx=fx;
      }else if(info.key==='hotpot'){
        // 沸腾红油鸳鸯火锅直播对质长桌
        box(0x4b2a19,0,0.52,0,2.8,0.92,1.6);
        cyl(0xc8cfd6,0,1.08,0,0.58,0.24);
        cyl(0xd62820,0,1.19,0,0.50,0.05);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#3a1414','#c92828','● 生态局 VS 潮湾保险','紧急对质直播火锅宴','按 E 或拉屎掀锅引爆全网互殴！'));
        sign.position.set(0,2.42,-1.15);g.add(sign);
        const fx=new THREE.Group();fx.visible=false;
        for(let i=0;i<12;i++){
          const sp=new THREE.Mesh(RIG.boxG(0.24,0.14,0.24),new THREE.MeshBasicMaterial({color:i%2?0xff3b20:0xffaa20}));
          fx.add(sp);
        }
        g.add(fx);indoorFx=fx;
      }
      R3.add(g);
      indoorRoot=g;
    }

    // 统一 EventNPCs 角色
    if(info.key==='crab'){
      for(let i=0;i<2;i++){
        const f=spawnUnified(indoorOwner,{indoor:true,baseKind:'walker',look:'worker',name:'冷库海鲜技师',ai:'pitchman',x:(mx+(i===0?-1.5:1.5))*T,y:(mz+1.35)*T,ang:-PI/2,seed:7201+i,idleLines:['这批帝王蟹每只标价八千，潮湾保险承保零损！','冷库恒温全自动，绝无鼠患！']});
        if(f)indoorActors.push(f);
      }
      const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'guard',name:'冷库巡检保镖',ai:'story_guard',x:(mx+2.2)*T,y:(mz+0.4)*T,ang:PI,seed:7209,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'SHITTY MOUSE 摸进冷库了！守住帝王蟹水箱！！',idleLines:['严防老鼠靠近帝王蟹水箱！']});
      if(gd){indoorActors.push(gd);indoorGuards.push(gd);}
      if(Array.isArray(G.foods)&&typeof makeFood==='function')G.foods.push(makeFood('fish',(mx-2.0)*T,(mz+0.6)*T,0));
    }else if(info.key==='cryo'){
      for(let i=0;i<2;i++){
        const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'guard',name:'冷链保镖',ai:'story_guard',x:(mx+(i===0?-1.9:1.9))*T,y:(mz+1.1)*T,ang:PI/2,seed:7301+i,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'不许那只老鼠碰零下30℃主阀！！',idleLines:['守住冷链主阀，绝不能泄压结冰！']});
        if(gd){indoorActors.push(gd);indoorGuards.push(gd);}
      }
    }else if(info.key==='hotel'){
      const boss=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'港务总裁',ai:'boss_lecture',x:mx*T,y:(mz-1.15)*T,ang:PI/2,seed:7401,idleLines:['各位东埠港股东，今天签署万亿零鼠患战略协议！','只要这页合同签完，全港保费翻倍！']});
      if(boss)indoorActors.push(boss);
      for(let i=0;i<4;i++){
        const sx=mx-1.6+i*1.05;
        const v=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:i%2?'sales':'shopper',name:'签约代表',ai:'seated_victim',x:sx*T,y:(mz+1.45)*T,ang:-PI/2,seed:7410+i,idleLines:['拍手！万亿大单落笔！','东埠港绝对安全！']});
        if(v)indoorActors.push(v);
      }
      const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'guard',name:'宴会保镖',ai:'story_guard',x:(mx+2.1)*T,y:(mz+0.2)*T,ang:PI,seed:7420,guardReach:8.5*T,guardChaseSpeed:2.35*T,guardAlertLine:'拦住它！别让它踩上万亿合同！！',idleLines:['严格保护签约长桌！']});
      if(gd){indoorActors.push(gd);indoorGuards.push(gd);}
    }else if(info.key==='theatre'){
      const dir=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'生态局局长',ai:'boss_lecture',x:mx*T,y:(mz-0.95)*T,ang:PI/2,seed:8201,idleLines:['热烈欢迎国家一级保护「黄金水鼠」驾临望潮剧院！','快请国宝上台领取金牌勋章！']});
      if(dir)indoorActors.push(dir);
      // 2 名改为友善仪仗队的护卫（绝对不追咬主角！）
      for(let i=0;i<2;i++){
        const fg=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'guard',name:'仪仗护卫',ai:'pitchman',x:(mx+(i===0?-2.2:2.2))*T,y:(mz+1.1)*T,ang:i===0?0:PI,seed:8205+i,idleLines:['立正敬礼！恭迎国家一级保护黄金水鼠登台！','谁敢抓国宝我们直接拷走！']});
        if(fg)indoorActors.push(fg);
      }
      for(let i=0;i<5;i++){
        const v=spawnUnified(indoorOwner,{indoor:true,baseKind:'walker',look:i%2?'photographer':'shopper',name:'欢呼市民',ai:'seated_victim',x:(mx-2.0+i*1.0)*T,y:(mz+2.3)*T,ang:-PI/2,seed:8210+i,idleLines:['黄金水鼠好可爱！！','快看！它走上颁奖台了！！']});
        if(v)indoorActors.push(v);
      }
    }else if(info.key==='hotpot'){
      const eco=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'生态局局长',ai:'boss_lecture',x:(mx-1.35)*T,y:(mz-0.7)*T,ang:0,seed:8301,idleLines:['潮湾保险听好了！这是国家一级保护黄金水鼠，谁敢抓它就是违法！']});
      const ins=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'sales',name:'潮湾保险副总',ai:'boss_lecture',x:(mx+1.35)*T,y:(mz-0.7)*T,ang:PI,seed:8302,idleLines:['荒谬！它赔掉我们几十万，绝不是什么保护动物！']});
      if(eco)indoorActors.push(eco);
      if(ins)indoorActors.push(ins);
      for(let i=0;i<4;i++){
        const rp=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'reporter',name:'直播记者',ai:'photographer',x:(mx-1.5+i*1.0)*T,y:(mz+1.65)*T,ang:-PI/2,seed:8310+i,idleLines:['全网直播中！两方快打起来了！','等等！主角本鼠亲自上火锅桌了！！']});
        if(rp)indoorActors.push(rp);
      }
    }
  }

  function releaseGuards(msg){
    for(const g of indoorGuards){
      if(!g||g.dead)continue;
      if(g.eventNpc)g.eventNpc.ai='native';
      g.state='slip';g.slipT=2.8;
      g.bubble={txt:msg,life:3.8,max:3.8};
    }
  }

  function completeCh7Site(key){
    const mx=indoorState?indoorState.mainX:CH7_SITES[key].entX;
    const mz=indoorState?indoorState.mainZ:CH7_SITES[key].entZ;
    indoorFxAt=G.t||0;
    if(typeof burst==='function')burst(mx*T,mz*T,24,key==='cryo'?'#99eeff':'#ffaa33',170);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    if(key==='crab'){
      crabDone=true;
      releaseGuards('帝王蟹全跑出来夹我裤腿了！！救命！！');
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','fishTankBreak',{at:{x:mx,z:mz},asset:{quote:[26000,'东埠港帝王蟹霸权水箱连环爆缸']}});
      if(typeof TideStory!=='undefined')TideStory.onAction('fishTankBreak',mx*T,mz*T,0,{});
      if(typeof FX!=='undefined'&&FX.say)FX.say('帝王蟹水箱爆缸！几十只八千元帝王蟹满地横行！',4.0);
    }else if(key==='cryo'){
      cryoDone=true;
      releaseGuards('零下30度结冰了！站不住脚全漂移了！！');
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','cryoFreeze',{at:{x:mx,z:mz},asset:{quote:[28000,'东埠港冷链主阀泄压全仓冰面漂移']}});
      if(typeof TideStory!=='undefined')TideStory.onAction('cryoFreeze',mx*T,mz*T,0,{});
      if(typeof FX!=='undefined'&&FX.say)FX.say('冷链主阀泄压！整个仓库结成溜冰场！',4.0);
    }else if(key==='hotel'){
      hotelDone=true;
      releaseGuards('万亿港务合同被盖了鼠王大印！！完了！！');
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','crabAuction',{at:{x:mx,z:mz},asset:{quote:[32000,'东港大酒店万亿港务合同遭鼠王签字作废']}});
      if(typeof TideStory!=='undefined')TideStory.onAction('crabAuction',mx*T,mz*T,0,{});
      if(typeof FX!=='undefined'&&FX.say)FX.say('万亿港务签约合同被盖上鼠王大印，全场沸腾！',4.2);
    }
    for(const a of indoorActors){
      if(!a||a.dead||indoorGuards.includes(a))continue;
      a.state='slip';a.slipT=2.2;
      a.bubble={txt:key==='crab'?'帝王蟹全跑啦！！':'SHITTY MOUSE 连东埠港也拿下了！！',life:3.6,max:3.6};
    }
    if(ch7Count()>=2&&activeStage<2){
      activeStage=2;
      if(typeof TideStory!=='undefined'&&TideStory.state){
        TideStory.state.chapter=Math.max(TideStory.state.chapter,8);
        if(TideStory.pushNews)TideStory.pushNews('第 8 章 · 清岬湿地惊现绝迹「黄金水鼠」？','乘蓝线「中央线」或绿线「南北线」至【青岬站】，前往清岬湿地公园观鸟观测点，借生态认证摇身变国宝！',7.4);
      }
    }
    return true;
  }

  function completeCh8Indoor(key){
    const mx=indoorState?indoorState.mainX:CH8_SITES[key].entX;
    const mz=indoorState?indoorState.mainZ:CH8_SITES[key].entZ;
    indoorFxAt=G.t||0;
    if(typeof burst==='function')burst(mx*T,mz*T,24,key==='theatre'?'#ffd84a':'#ff4422',175);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    if(key==='theatre'){
      theatreDone=true;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','birdMasters',{at:{x:mx,z:mz},asset:{quote:[30000,'望潮剧院国宝「黄金水鼠」授勋礼现场拉屎留念']}});
      if(typeof TideStory!=='undefined')TideStory.onAction('birdMasters',mx*T,mz*T,0,{});
      for(const a of indoorActors){
        if(!a||a.dead)continue;
        a.bubble={txt:'快鼓掌！国宝鼠在金牌上留下了神圣印记！！快去灯塔酒店对质宴！',life:4.2,max:4.2};
      }
      if(typeof FX!=='undefined'&&FX.say)FX.say('授勋礼圆满封神！生态局和潮湾保险正在隔壁灯塔酒店 F2 直播对质！',4.5);
    }else if(key==='hotpot'){
      hotpotDone=true;
      activeStage=3;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','hotpotSpill',{at:{x:mx,z:mz},asset:{quote:[34000,'灯塔酒店生态局与潮湾保险直播对质火锅宴互殴']}});
      if(typeof TideStory!=='undefined'){
        TideStory.onAction('hotpotSpill',mx*T,mz*T,0,{});
        if(TideStory.state)TideStory.state.chapter=Math.max(TideStory.state.chapter,9);
        if(TideStory.pushNews)TideStory.pushNews('第 9 章 · 潮湾保险雇退役防暴坦克封锁白帆岛！','请乘红线「海湾线」至【白帆站】，先闯海风美术馆 F2 在五百万空白画布上艺术封神，再让防暴坦克踩屎漂移！',7.8);
      }
      for(const a of indoorActors){
        if(!a||a.dead)continue;
        a.state='slip';a.slipT=2.4;
        a.bubble={txt:a.name==='潮湾保险副总'?'忍无可忍！我自费雇退役防暴坦克去白帆岛清场！！':'直播全拍下来了！保险副总把火锅扣局长头上了！！',life:4.6,max:4.6};
      }
      if(typeof FX!=='undefined'&&FX.say)FX.say('直播互殴引爆全城！保险公司雇退役坦克奔赴白帆岛！乘红线去白帆站！',5.0);
    }
    return true;
  }

  function offer(){
    if(activeStage<1||activeStage>=3||typeof G==='undefined'||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    // 室外湿地公园观测点（8-1）
    if(activeStage===2&&!wetlandDone&&!G.inBuilding&&G.floor===0&&wetlandBuilt){
      const d=Math.hypot(rat.x-WETLAND.x*T,rat.y-WETLAND.z*T);
      if(d<=3.8*T){
        return {kind:'ch8Wetland',label:'摆拍冒充一级保护「黄金水鼠」',name:WETLAND.name,x:WETLAND.x*T,y:WETLAND.z*T,d,anchor:{x:WETLAND.x,z:WETLAND.z,base:1.1,r:0.9,h:0.8}};
      }
    }
    if(!G.inBuilding||!indoorState)return null;
    const st=indoorState;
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
    if(!crabDone)return CH7_SITES.crab;
    if(!cryoDone)return CH7_SITES.cryo;
    if(!hotelDone)return CH7_SITES.hotel;
    return null;
  }

  function outdoorTarget(){
    if(activeStage===1){
      const s=nextCh7Site();
      return s?{x:s.entX,z:s.entZ,y:2.4,label:s.short}:null;
    }
    if(activeStage===2){
      if(!wetlandDone)return {x:WETLAND.x,z:WETLAND.z,y:2.3,label:'清岬湿地·国宝观测点'};
      if(!theatreDone)return {x:CH8_SITES.theatre.entX,z:CH8_SITES.theatre.entZ,y:2.4,label:CH8_SITES.theatre.short};
      if(!hotpotDone)return {x:CH8_SITES.hotpot.entX,z:CH8_SITES.hotpot.entZ,y:2.4,label:CH8_SITES.hotpot.short};
    }
    return null;
  }

  function activeMarker(){
    if(activeStage<1||activeStage>=3||typeof G==='undefined'||typeof rat==='undefined')return null;
    if(G.inBuilding&&indoorState){
      const info=siteInfoOf(G.inBuilding.building||G.inBuilding);
      if(info){
        const done=(info.key==='crab'&&crabDone)||(info.key==='cryo'&&cryoDone)||(info.key==='hotel'&&hotelDone)||(info.key==='theatre'&&theatreDone)||(info.key==='hotpot'&&hotpotDone);
        if(!done){
          if(indoorState.level!==info.site.targetLevel)return {x:indoorState.mainX,z:indoorState.mainZ,y:indoorState.baseY+1.6,label:'乘电梯上二楼'};
          return {x:indoorState.mainX,z:indoorState.mainZ,y:indoorState.baseY+1.9,label:'破坏：'+info.site.short,destroy:true};
        }
      }
      return null;
    }
    const inRail=typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active();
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
    if(activeStage<1||activeStage>=3||typeof G==='undefined'||typeof rat==='undefined')return '';
    if(activeStage===1){
      const s=nextCh7Site();
      if(!s)return '';
      if(G.inBuilding&&indoorState&&siteInfoOf(G.inBuilding.building||G.inBuilding)){
        if(indoorState.level!==s.targetLevel)return '乘电梯前往二楼：'+s.short;
        return '靠近目标按 E 或拉屎引爆：'+s.short+'（'+ch7Count()+'/2）';
      }
      if(G.inBuilding||G.floor!==0||Math.hypot(s.entX-rat.x/T,s.entZ-rat.y/T)>45)return '';
      return '靠近入口进入 '+s.short+'（'+ch7Count()+'/2）';
    }
    if(activeStage===2){
      if(G.inBuilding&&indoorState&&siteInfoOf(G.inBuilding.building||G.inBuilding)){
        const info=siteInfoOf(G.inBuilding.building||G.inBuilding);
        if(indoorState.level!==info.site.targetLevel)return '乘电梯上二楼：'+info.site.short;
        if(info.key==='theatre'&&!theatreDone)return '望潮剧院 F2：按 E 或拉屎登台领取「黄金水鼠」金牌！';
        if(info.key==='hotpot'&&!hotpotDone)return '灯塔酒店 F2：按 E 或拉屎掀翻生态局与潮湾保险的直播对质宴！';
        return '';
      }
      if(G.inBuilding||G.floor!==0)return '';
      const t=outdoorTarget();
      if(!t||Math.hypot(t.x-rat.x/T,t.z-rat.y/T)>45)return '';
      if(!wetlandDone)return '清岬湿地公园观鸟镜头前按 E 或拉屎，认证国家一级保护水鼠！';
      if(!theatreDone)return '已获评国宝「黄金水鼠」！仪仗保安护送：进望潮剧院 F2 按 E 或拉屎登台授勋！';
      if(!hotpotDone)return '进灯塔酒店 F2 港湾火锅：按 E 或拉屎掀翻生态局与潮湾保险的直播对质宴！';
    }
    return '';
  }

  function update(dt){
    if(typeof G==='undefined'||!G.running||G.over)return;
    if(runOwner!==G.pursuit){reset();return;}
    if(typeof TideStory==='undefined')return;

    // 严格因果门禁：只有在第 6 章喊出「I AM SHITTY MOUSE.」（TideStory.revealed === true）后才激活第 7 章！
    if(activeStage===0&&TideStory.revealed){
      activeStage=1;
      if(TideStory.state&&TideStory.state.chapter<7)TideStory.state.chapter=7;
    }
    if(activeStage<1||activeStage>=3){
      if(indoorRoot||wetlandBuilt)cleanup();
      return;
    }

    // 第 8 章室外湿地公园观测点管理
    if(activeStage===2&&!G.inBuilding&&G.floor===0&&typeof rat!=='undefined'){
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
    if(!validForStage){
      if(indoorKey)cleanupIndoor();
      return;
    }
    const lvl=G.inBuilding.level||0;
    const key=info.key+':'+lvl;
    if(indoorKey!==key){
      cleanupIndoor();
      const cur=typeof CITYGAME!=='undefined'&&CITYGAME.current?CITYGAME.current():null;
      const plan=cur?.plan||(typeof CI3!=='undefined'&&CI3.plan?CI3.plan(bObj,lvl):null);
      if(plan){
        indoorKey=key;
        if(lvl===info.site.targetLevel)buildEventFloor(info,plan,lvl);
        else if(lvl===0)buildLobby(info,plan);
      }
    }

    // 拉屎也可自动引爆当前室内节点
    if(indoorState&&indoorState.level===info.site.targetLevel){
      const done=(info.key==='crab'&&crabDone)||(info.key==='cryo'&&cryoDone)||(info.key==='hotel'&&hotelDone)||(info.key==='theatre'&&theatreDone)||(info.key==='hotpot'&&hotpotDone);
      if(!done&&hasPoopNear(indoorState.mainX,indoorState.mainZ,3.4)){
        if(info.ch===7)completeCh7Site(info.key);
        else completeCh8Indoor(info.key);
      }
    }

    // 飞散特效动画
    if(indoorFx){
      const age=(G.t||0)-indoorFxAt;
      indoorFx.visible=age>=0&&age<3.4;
      if(indoorFx.visible){
        const u=age/3.4;
        indoorFx.children.forEach((b,i)=>{
          const ang=i*0.52+0.2;
          const r=0.45+u*(2.2+(i%3)*0.45);
          const h=1.05+Math.sin(Math.min(1,u*1.3)*PI)*1.1-u*0.9;
          b.position.set(Math.cos(ang)*r,Math.max(0.15,h),Math.sin(ang)*r);
          b.rotation.set(age*3+i,age*2.2,age*3.5);
        });
      }
    }
  }

  return {
    reset,update,offer,use,activeMarker,currentSpot,tutorialPrompt,
    STORY_BUILDING_IDS:[
      CH7_SITES.crab.id,CH7_SITES.cryo.id,CH7_SITES.hotel.id,
      CH8_SITES.theatre.id,CH8_SITES.hotpot.id
    ],
    get activeStage(){return activeStage;},
    get crabDone(){return crabDone;},
    get cryoDone(){return cryoDone;},
    get hotelDone(){return hotelDone;},
    get wetlandDone(){return wetlandDone;},
    get theatreDone(){return theatreDone;},
    get hotpotDone(){return hotpotDone;}
  };
})();
