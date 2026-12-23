// 第 4 章：《国际鼠害专家团》（镜湖文化区 civic-park）+ 第 5 章：《全城封锁与地铁甩猫》（蓝线中央线 镜湖站 → 海湾中央站）
// 100% 真实可进建筑 + 100% 统一 EventNPCs + 零空气墙 + 自发光高清中文招牌 + 真实地铁播报
const Chapter45MirrorMetro=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
  const PI=Math.PI;

  const SITES={
    museum:  {id:'bld-civic-park-120',name:'自然博物馆',short:'自然博物馆 F2 鉴定会',entX:638,entZ:567},
    archive: {id:'bld-civic-park-121',name:'市政档案馆',short:'市政档案馆 F2 假档案室',entX:630,entZ:559},
    concert: {id:'bld-civic-park-123',name:'城市音乐厅',short:'城市音乐厅 F2 交响乐',entX:605,entZ:483}
  };
  const MIRROR_ST={x:741,z:493,name:'镜湖站（蓝线中央线）'};
  const CENTRAL_ST={x:619,z:217,name:'海湾中央站（北侧12米大屏）'};

  let runOwner=null;
  // 0=未开启, 1=第4章镜湖三处文化建筑(完成>=2处或含博物馆+任意1处即引爆第5章), 2=第5章地面封锁→冲进镜湖站, 3=第5章真实地铁车厢甩猫→海湾中央站, 4=冲出中央站闸机→正式开启第6章澄清发布会, 5=完结
  let activeStage=0;
  let museumDone=false,archiveDone=false,concertDone=false;
  let metroBoarded=false,gateGuardsSpawned=false;

  let indoorKey='',indoorRoot=null,indoorFx=null,indoorFxAt=-99;
  let indoorOwner=null,indoorActors=[],indoorGuards=[],indoorState=null;

  let streetGuardOwner=null,streetGuards=[];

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
        ctx.fillStyle='#ffffff';ctx.font='900 66px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(topTxt,512,76);
        ctx.fillStyle='#fff9eb';ctx.font='900 88px sans-serif';
        ctx.fillText(mainTxt,512,286);
        ctx.fillStyle='#ffd858';ctx.font='800 48px sans-serif';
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
  function cleanup(){
    cleanupIndoor();
    clearOwner(streetGuardOwner);streetGuardOwner=null;streetGuards=[];
  }
  function reset(){
    cleanup();
    runOwner=typeof G!=='undefined'?G.pursuit:null;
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
  function pickCenter(plan){
    const cx=plan.x0+plan.w*0.5,cz=plan.y0+plan.h*0.5;
    const elx=plan.elevator?plan.elevator.x:cx,elz=plan.elevator?plan.elevator.y:cz;
    return {x:elx>cx?plan.x0+plan.w*0.38:plan.x0+plan.w*0.62,z:elz>cz?plan.y0+plan.h*0.40:plan.y0+plan.h*0.60};
  }

  function buildLobby(sk,plan){
    const s=SITES[sk];
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():0;
    const sx=plan.spawn?plan.spawn.x:(plan.x0+plan.w*0.5)*T;
    const sy=plan.spawn?plan.spawn.y:(plan.y0+plan.h*0.5)*T;
    const cx=plan.elevator?(plan.elevator.x+0.5)*T:(plan.x0+plan.w*0.5)*T;
    const cy=plan.elevator?(plan.elevator.y+1.8)*T:(plan.y0+plan.h*0.5)*T;
    const ux=(sx+cx)*0.5,uy=(sy+cy)*0.5;
    indoorOwner={x:ux,y:uy};
    const msg=sk==='museum'?'国际鼠害专家团正在二楼自然展厅鉴定「史前非鼠异象」，乘电梯上二楼！'
      :sk==='archive'?'潮湾保险把这七年的真实鼠患报案全锁在二楼业务运营部档案柜里了！'
      :'潮湾保险在二楼音乐厅办「市民定心交响音乐会」，快上二楼！';
    const g=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'worker',name:s.name+'导览员',ai:'pitchman',x:ux,y:uy,ang:Math.atan2(sy-uy,sx-ux),seed:4100+sk.length*7,idleLines:[msg]});
    if(g){g.bubble={txt:msg,life:4.4,max:4.4};indoorActors.push(g);}
    if(Array.isArray(G.foods)&&typeof makeFood==='function')G.foods.push(makeFood('cheese',ux-0.9*T,uy+0.6*T,0));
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
      g.name='story:ch4_indoor_'+sk;
      g._noDynamicSolid=true;
      g.position.set(0,baseY,0);
      const parts=[];
      const box=(col,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),col,x,y,z,rx,ry,0);
      const cyl=(col,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,10),col,x,y,z);

      if(sk==='museum'){
        // 4-1 自然博物馆 F2：巨型恐龙化石骨架多米诺 + 国际专家鉴定台
        box(0x283542,mx,0.02,mz,5.0,0.03,4.0);
        box(0x5c4738,mx,0.35,mz-0.6,3.4,0.68,1.15); // 化石展台
        for(let i=-3;i<=3;i++){
          box(0xf4ead2,mx+i*0.36,1.35+Math.cos(i*0.4)*0.32,mz-0.6,0.22,0.18,0.18); // 脊柱骨
          box(0xe8dcc0,mx+i*0.36,1.02,mz-0.6,0.09,0.52,0.58);                      // 肋骨
        }
        box(0xf4ead2,mx+1.45,1.88,mz-0.6,0.68,0.44,0.38);                          // 恐龙头骨
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const scr=new THREE.Mesh(RIG.boxG(4.1,1.38,0.14),makeSignMat('#1a2c3a','#c97a24','国际鼠害专家团 · 权威鉴定会','此乃史前翼龙 · 绝非老鼠','保险公司：不在理赔范围内'));
        scr.position.set(mx,2.35,mz-1.8);g.add(scr);
      }else if(sk==='archive'){
        // 4-2 市政档案馆 F2：红章密封《七年零鼠患》铁皮档案柜阵
        box(0x2d3844,mx,0.02,mz,4.8,0.03,3.8);
        for(const ox of [-1.4,0,1.4]){
          box(0x475666,mx+ox,0.92,mz-0.7,0.95,1.84,0.62);
          box(0xd93030,mx+ox,1.32,mz-0.38,0.72,0.22,0.04); // 绝密红封条
        }
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const scr=new THREE.Mesh(RIG.boxG(4.0,1.32,0.14),makeSignMat('#242024','#c93030','市政档案馆 · 绝密封存区','七年零鼠患真实拒赔底档','严禁鼠类与记者翻阅'));
        scr.position.set(mx,2.38,mz-1.75);g.add(scr);
      }else if(sk==='concert'){
        // 4-3 城市音乐厅 F2：指挥台 + 巨型金色低音大号（往喇叭口塞榴莲/汽水屎！）
        box(0x6e1f2c,mx,0.02,mz,5.0,0.03,4.0);
        box(0x3a2820,mx,0.28,mz-0.7,2.4,0.54,1.4);  // 指挥台
        cyl(0xffcb38,mx,1.25,mz-0.7,0.55,0.24);     // 巨型大号喇叭口
        cyl(0xd9a838,mx,0.82,mz-0.7,0.22,0.68);     // 铜管身
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const scr=new THREE.Mesh(RIG.boxG(4.1,1.35,0.14),makeSignMat('#2a1524','#d99b38','潮湾保险 · 市民定心音乐会','和平安宁交响曲','请勿在场内发出任何吱吱声'));
        scr.position.set(mx,2.35,mz-1.8);g.add(scr);
      }

      indoorFx=new THREE.Group();indoorFx.visible=false;
      const fxCol=sk==='museum'?0xf4ead2:sk==='archive'?0xfff6dc:0x9ae85c;
      for(let i=0;i<20;i++){
        indoorFx.add(new THREE.Mesh(RIG.boxG(0.24,0.08,0.20),new THREE.MeshBasicMaterial({color:i%3?fxCol:0xff5a5a})));
      }
      g.add(indoorFx);
      R3.add(g);
      indoorRoot=g;
    }

    if(sk==='museum'){
      const exp=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'therapist',name:'首席鼠害专家',ai:'boss_lecture',x:mx*T,y:(mz+0.2)*T,ang:PI/2,seed:4201,idleLines:['经本专家团严谨鉴定，糊图里的是史前翼龙，不是老鼠！'],disruptLines:['恐龙骨塌了！！这他妈就是只大老鼠，潮湾保险你们快赔钱！！']});
      if(exp)indoorActors.push(exp);
      for(let i=0;i<3;i++){
        const n=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'reporter',ai:'photographer',x:(mx-1.4+i*1.4)*T,y:(mz+1.5)*T,ang:-PI/2,seed:4210+i,idleLines:['专家您确定那是翼龙吗？'],disruptLines:['特大新闻！！保险高薪请来的专家现场撕毁聘书反水了！！']});
        if(n)indoorActors.push(n);
      }
      const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'guard',look:'guard',name:'展厅保安',ai:'story_guard',aggroR:11*T,x:(mx+2.2)*T,y:(mz+0.5)*T,ang:PI,seed:4220,disruptLines:['别碰恐龙化石！！']});
      if(gd)indoorGuards.push(gd);
      if(Array.isArray(G.foods)&&typeof makeFood==='function'){
        G.foods.push(makeFood('durian',(mx-1.6)*T,(mz+0.3)*T,0));
        G.foods.push(makeFood('banana',(mx+1.6)*T,(mz+0.3)*T,0));
      }
    }else if(sk==='archive'){
      const clerk=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'档案主管',ai:'boss_lecture',x:mx*T,y:(mz+0.3)*T,ang:PI/2,seed:4301,idleLines:['这三百份五十块拒赔底档绝不能流出去！'],disruptLines:['全飞出来了！！七年间驳回的鼠患理赔单全曝光了！！']});
      if(clerk)indoorActors.push(clerk);
      for(let i=0;i<2;i++){
        const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'guard',look:'guard',name:'档案馆保安',ai:'story_guard',aggroR:12*T,x:(mx+(i?2.1:-2.1))*T,y:(mz+0.6)*T,ang:i?PI:0,seed:4320+i,disruptLines:['站住！！不许翻绝密档案！！']});
        if(gd)indoorGuards.push(gd);
      }
      if(Array.isArray(G.foods)&&typeof makeFood==='function'){
        G.foods.push(makeFood('chili',(mx-1.3)*T,(mz+1.2)*T,0));
        G.foods.push(makeFood('durian',(mx+1.3)*T,(mz+1.2)*T,0));
      }
    }else if(sk==='concert'){
      const cond=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'首席指挥家',ai:'boss_lecture',x:mx*T,y:(mz+0.2)*T,ang:PI/2,seed:4401,idleLines:['各位市民请安心聆听，潮湾绝对没有鼠患！'],disruptLines:['大号里吹出的是什么味道！！呕——停演停演！！']});
      if(cond)indoorActors.push(cond);
      for(let i=0;i<5;i++){
        const n=spawnUnified(indoorOwner,{indoor:true,baseKind:'shopper',look:i%2?'shopper':'elder',ai:'seated_victim',seated:true,x:(mx-2.0+i*1.0)*T,y:(mz+1.6)*T,ang:-PI/2,seed:4410+i,idleLines:['好优雅的交响乐…'],disruptLines:['臭气从大号里喷出来了！！快逃！！']});
        if(n)indoorActors.push(n);
      }
      if(Array.isArray(G.foods)&&typeof makeFood==='function'){
        G.foods.push(makeFood('durian',(mx-1.5)*T,(mz+0.3)*T,0));
        G.foods.push(makeFood('soda',(mx+1.5)*T,(mz+0.3)*T,0));
      }
    }
  }

  function completeCh4Site(sk,via='use'){
    if(!indoorState)return false;
    const x=indoorState.mainX*T,y=indoorState.mainZ*T;
    indoorFxAt=G.t||0;
    if(typeof burst==='function')burst(x,y,26,'#ffe46b',190);
    if(typeof AU!=='undefined'&&AU.now){
      AU.noise(AU.now(),0.24,1200,0.13,'lowpass');
      AU.tone(AU.now()+0.02,sk==='concert'?95:210,52,0.42,'triangle',0.11);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    if(indoorOwner&&typeof EventNPCs!=='undefined')EventNPCs.disrupt(indoorOwner,via);
    for(const n of indoorActors){if(n&&!n.dead){n.seatMix=0;n.cameraman=true;n.flash=1;}}
    for(const gd of indoorGuards){if(gd&&!gd.dead){if(gd.eventNpc)gd.eventNpc.ai='native';gd.state='slip';gd.slipT=2.0;}}

    if(sk==='museum'&&!museumDone){
      museumDone=true;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','ch4Museum',{at:{x:x/T,z:y/T},asset:{quote:[24000,'自然博物馆恐龙骨倒塌 · 国际专家当场反水喊赔钱']}});
      if(typeof TideStory!=='undefined'&&TideStory.onAction)TideStory.onAction('dinoFossil',x,y,0,{forcedWitness:true,camera:true});
    }else if(sk==='archive'&&!archiveDone){
      archiveDone=true;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','ch4Archive',{at:{x:x/T,z:y/T},asset:{quote:[19500,'市政档案馆七年虚假零鼠患拒赔底档全面曝光']}});
      if(typeof TideStory!=='undefined'&&TideStory.onAction)TideStory.onAction('mirrorChaos',x,y,0,{forcedWitness:true,camera:true});
    }else if(sk==='concert'&&!concertDone){
      concertDone=true;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record)PURSUIT.record('satire','ch4Concert',{at:{x:x/T,z:y/T},asset:{quote:[22000,'城市音乐厅大号喷出臭气交响尾音 · 贵宾团灭']}});
      if(typeof TideStory!=='undefined'&&TideStory.onAction)TideStory.onAction('symphonyTuba',x,y,0,{forcedWitness:true,camera:true});
    }

    // 完成博物馆 + 至少 1 处其他文化点（或任意 >=2 处），正式引爆第 5 章全城地面封锁与地铁突围！
    if(activeStage===1&&ch4Count()>=2){
      activeStage=2;
      if(typeof TideStory!=='undefined'&&TideStory.state){
        TideStory.state.groundLockdown=true;
        if(TideStory.state.chapter<5)TideStory.state.chapter=5;
      }
      if(typeof UI3!=='undefined'&&UI3.toast){
        UI3.toast('全城地面宣布封锁！快钻进东边「镜湖站」乘蓝线地铁突围回海湾中央站！','good',5.0);
      }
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
        disruptLines:['它坐地铁钻回海湾中央站了！！绝不能让它冲进北侧澄清发布会！！']
      });
      if(gd){
        gd.bubble={txt:'封锁地铁出口！！北侧 12 米大屏下正在开最终澄清发布会！！',life:4.2,max:4.2};
        streetGuards.push(gd);
      }
    }
  }

  function offer(){
    if(typeof G==='undefined'||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(activeStage!==1||!G.inBuilding||!indoorState||indoorState.level<1)return null;
    const k=indoorState.siteKey;
    const mx=indoorState.mainX*T,mz=indoorState.mainZ*T,d=Math.hypot(rat.x-mx,rat.y-mz);
    if(d>3.5*T)return null;
    if(k==='museum'&&!museumDone)return {kind:'ch4Museum',label:'推倒恐龙骨架 · 逼国际专家现场反水！',name:'恐龙化石展台',x:mx,y:mz,d,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.1,r:0.9,h:0.6}};
    if(k==='archive'&&!archiveDone)return {kind:'ch4Archive',label:'掀翻绝密档案柜 · 曝光七年拒赔单！',name:'绝密档案柜',x:mx,y:mz,d,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.1,r:0.9,h:0.6}};
    if(k==='concert'&&!concertDone)return {kind:'ch4Concert',label:'往巨型低音大号里塞屎 · 吹爆音乐厅！',name:'交响乐低音大号',x:mx,y:mz,d,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.1,r:0.9,h:0.6}};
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
    const rx=typeof rat!=='undefined'?rat.x/T:638,rz=typeof rat!=='undefined'?rat.y/T:567;
    if(!museumDone)return {x:SITES.museum.entX,z:SITES.museum.entZ,y:2.9,label:SITES.museum.short};
    const rem=[];
    if(!archiveDone)rem.push(SITES.archive);
    if(!concertDone)rem.push(SITES.concert);
    if(rem.length){
      rem.sort((a,b)=>Math.hypot(a.entX-rx,a.entZ-rz)-Math.hypot(b.entX-rx,b.entZ-rz));
      return {x:rem[0].entX,z:rem[0].entZ,y:2.9,label:rem[0].short};
    }
    return null;
  }

  function currentSpot(){
    if(activeStage===1){const t=nextCh4Target();return t?[t.x,t.z,t.label]:null;}
    if(activeStage===2)return [MIRROR_ST.x,MIRROR_ST.z,'镜湖站（乘蓝线突围）'];
    if(activeStage===3||activeStage===4)return [CENTRAL_ST.x,CENTRAL_ST.z,'海湾中央站 · 澄清发布会'];
    return null;
  }

  function activeMarker(){
    if(typeof G==='undefined'||!G.running||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(activeStage<=0||activeStage>=5||(typeof TideStory!=='undefined'&&TideStory.revealed))return null;
    const inRail=typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active();
    const maxR=165;
    if(activeStage===1){
      if(G.inBuilding&&indoorState){
        const k=indoorState.siteKey;
        const done=(k==='museum'&&museumDone)||(k==='archive'&&archiveDone)||(k==='concert'&&concertDone);
        if(done)return null;
        if(indoorState.level===0)return {x:indoorState.mainX,z:indoorState.mainZ,y:1.8,label:'乘电梯上二楼'};
        const lbl=k==='museum'?'破坏：恐龙化石鉴定台':k==='archive'?'破坏：绝密假档案柜':'破坏：交响乐低音大号';
        return {x:indoorState.mainX,z:indoorState.mainZ,y:2.3,label:lbl,destroy:true};
      }
      const t=nextCh4Target();
      if(inRail)return t?{...t,maxDist:9999,destroy:true}:null;
      if(!G.inBuilding&&G.floor===0&&t&&Math.hypot(t.x-rat.x/T,t.z-rat.y/T)<=maxR)return {...t,maxDist:maxR,destroy:true};
      return null;
    }
    // 进了地铁立刻把标记从镜湖站入口切到终点海湾中央站澄清发布会！
    if(inRail){
      return {x:CENTRAL_ST.x,z:CENTRAL_ST.z,y:2.9,label:'海湾中央站 · 澄清发布会',maxDist:9999};
    }
    if(activeStage===2&&!G.inBuilding&&G.floor===0&&Math.hypot(MIRROR_ST.x-rat.x/T,MIRROR_ST.z-rat.y/T)<=45){
      return {x:MIRROR_ST.x,z:MIRROR_ST.z,y:2.9,label:'镜湖站入口（蓝线地铁）',maxDist:45};
    }
    if((activeStage===3||activeStage===4)&&!G.inBuilding&&G.floor===0&&Math.hypot(CENTRAL_ST.x-rat.x/T,CENTRAL_ST.z-rat.y/T)<=maxR){
      return {x:CENTRAL_ST.x,z:CENTRAL_ST.z,y:2.9,label:'海湾中央站 · 澄清发布会',maxDist:maxR};
    }
    return null;
  }

  function tutorialPrompt(){
    if(typeof G==='undefined'||!G.running||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return '';
    if(activeStage<=0||activeStage>=5||(typeof TideStory!=='undefined'&&TideStory.revealed))return '';
    const inRail=typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active();
    if(activeStage===1){
      if(G.inBuilding&&indoorState){
        const k=indoorState.siteKey;
        if(indoorState.level===0)return `${SITES[k].name}大堂 · 乘电梯上二楼！`;
        if(k==='museum'&&!museumDone)return '自然博物馆 F2 · 按 E 或拉屎推倒恐龙骨，逼国际专家现场反水！';
        if(k==='archive'&&!archiveDone)return '市政档案馆 F2 · 滑倒保安，按 E 或辣椒屎炸出七年拒赔底档！';
        if(k==='concert'&&!concertDone)return '城市音乐厅 F2 · 按 E 或拉榴莲屎塞爆低音大号！';
        return '';
      }
      if(G.inBuilding||G.floor!==0)return '';
      const t=nextCh4Target();
      if(!t||Math.hypot(t.x-rat.x/T,t.z-rat.y/T)>45)return '';
      return `镜湖文化区进度（${ch4Count()}/2）· 闯进自然博物馆 / 市政档案馆 / 城市音乐厅二楼！`;
    }
    if(activeStage===2){
      if(G.inBuilding||G.floor!==0||Math.hypot(MIRROR_ST.x-rat.x/T,MIRROR_ST.z-rat.y/T)>45)return '';
      return '地面全面封锁！快钻进镜湖站乘蓝线「中央线」地铁甩掉追捕回海湾中央站！';
    }
    if(activeStage===3){
      if(inRail)return '正在蓝线地铁突围！用香蕉屎甩掉大橘猫，坐 1 站到「海湾中央站」冲上地面！';
      if(G.inBuilding||G.floor!==0||Math.hypot(CENTRAL_ST.x-rat.x/T,CENTRAL_ST.z-rat.y/T)>45)return '';
      return '正在蓝线地铁突围！坐 1 站到「海湾中央站」冲上地面！';
    }
    if(activeStage===4){
      if(G.inBuilding||G.floor!==0||Math.hypot(CENTRAL_ST.x-rat.x/T,CENTRAL_ST.z-rat.y/T)>45)return '';
      return '冲出中央站闸机！北侧 12 米大屏下《最终澄清发布会》已经开场！';
    }
    return '';
  }

  function update(dt){
    if(typeof G==='undefined'||!G.running||G.over)return;
    if(runOwner!==G.pursuit){reset();return;}

    if(activeStage===0){
      const ready=typeof TideStory!=='undefined'&&(TideStory.chapter>=4||TideStory.state?.ch3AdFlipped||TideStory.state?.facts?.expertsHired);
      if(ready&&!(typeof TideStory!=='undefined'&&TideStory.revealed)){
        activeStage=1;
      }else return;
    }
    if(typeof TideStory!=='undefined'&&TideStory.revealed){
      if(activeStage<5){cleanup();activeStage=5;}
      return;
    }

    const now=G.t||0;
    // 第 4 章：3 栋真实室内文化建筑
    if(activeStage===1&&G.inBuilding){
      const b=G.inBuilding.building,lv=G.inBuilding.level||0;
      const sk=siteKeyOf(b);
      if(sk){
        const key=b.id+':'+lv;
        if(indoorKey!==key){
          cleanupIndoor();
          const cur=typeof CITYGAME!=='undefined'&&CITYGAME.current?CITYGAME.current():null;
          const plan=cur?.plan||(typeof CI3!=='undefined'&&CI3.plan?CI3.plan(b,lv):null);
          if(plan){indoorKey=key;if(lv===0)buildLobby(sk,plan);else buildF2(sk,plan);}
        }
        if(indoorState&&indoorState.level>=1&&Array.isArray(G.poops)){
          const mx=indoorState.mainX*T,mz=indoorState.mainZ*T;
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
        if(indoorFx&&indoorFxAt>0){
          const age=now-indoorFxAt;
          indoorFx.visible=age>=0&&age<3.5;
          if(indoorFx.visible&&indoorState){
            const u=age/3.5;
            indoorFx.children.forEach((p,i)=>{
              const a=i*0.34,r=0.5+u*(3.2+(i%4)*0.6);
              p.position.set(indoorState.mainX+Math.cos(a)*r,Math.max(0.08,1.2+Math.sin(Math.min(1,u*1.3)*PI)*1.5-u*1.1),indoorState.mainZ+Math.sin(a)*r);
              p.rotation.set(age*4+i,age*3,age*5);
            });
          }
        }
      }else if(indoorKey)cleanupIndoor();
    }else if(indoorKey){
      cleanupIndoor();
    }

    // 第 5 章：真实地铁突围（镜湖站上车 → 蓝线真大橘猫紧追但追不上 → 回到海湾中央站冲进第 6 章澄清发布会！）
    if(activeStage===2||activeStage===3||activeStage===4){
      const inRail=typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active();
      if(activeStage===2&&(inRail||(typeof rat!=='undefined'&&Math.hypot(rat.x/T-MIRROR_ST.x,rat.y/T-MIRROR_ST.z)<14))){
        activeStage=3;
        metroBoarded=true;
        if(typeof TideStory!=='undefined'&&TideStory.onAction){
          TideStory.onAction('metroBoard',rat.x,rat.y,0,{hubId:'mirror',hasCat:true,camera:true});
        }
      }
      if(activeStage===3&&inRail&&typeof METRO_CATS!=='undefined'&&METRO_CATS.ensureStoryOrangeCat){
        METRO_CATS.ensureStoryOrangeCat();
      }
      const nearCentral=!G.inBuilding&&!inRail&&typeof rat!=='undefined'&&Math.hypot(rat.x/T-CENTRAL_ST.x,rat.y/T-CENTRAL_ST.z)<95;
      if((activeStage===2||activeStage===3)&&nearCentral){
        activeStage=4;
        if(typeof METRO_CATS!=='undefined'&&METRO_CATS.clearStoryOrangeCat)METRO_CATS.clearStoryOrangeCat();
        if(typeof TideStory!=='undefined'){
          if(TideStory.onAction)TideStory.onAction('metroExit',rat.x,rat.y,0,{hubId:'central',camera:true});
          if(TideStory.openPressNow)TideStory.openPressNow();
        }
        spawnCentralGateGuards();
        if(typeof UI3!=='undefined'&&UI3.toast){
          UI3.toast('突围成功！北侧 12 米大屏下《最终澄清发布会》正全球直播，冲上话筒台亮相！','good',5.0);
        }
      }
    }
  }

  return {
    reset,update,offer,use,tutorialPrompt,activeMarker,currentSpot,SITES,MIRROR_ST,CENTRAL_ST,
    get stage(){return activeStage;},
    get museumDone(){return museumDone;},
    get archiveDone(){return archiveDone;},
    get concertDone(){return concertDone;},
    get ch4Count(){return ch4Count();},
    get metroBoarded(){return metroBoarded;},
    get indoorState(){return indoorState;}
  };
})();
