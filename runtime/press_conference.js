// 第 6 章写实 3D《潮湾保险澄清新闻发布会》实景舞台与「I AM SHITTY MOUSE.」首次公开亮相演出
// 位于海湾中央站北侧 12 米潮湾新闻大屏正下方广场：零夸张光柱，纯写实舞台、人群与交互演出。
const PressConference=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
  const PI=Math.PI;

  let runOwner=null;
  let stageGroup=null;
  let paperBits=null;
  let actors=[];
  let denier=null;
  let protester=null;
  let loc=null;
  let built=false;
  let triggered=false;
  let triggerAt=-99;
  let lineIdx=0;
  let nextTalk=0;
  let nextMicCue=0;
  let carpetNoticed=false;
  let flashTimer=0;
  let flashWaves=0;
  let pressNpcOwner=null;

  function dialogues(){
    if(typeof TideStory!=='undefined'&&TideStory.pressDialogues)return TideStory.pressDialogues();
    return {
      denier:['经我司权威认证，近期乱象纯属市民集体幻觉，坚持零赔付！'],
      reporters:['请问拒赔官，现场监控都拍到了，贵司真的不赔吗？'],
      hasLandlord:false,
      protesterName:'倒霉车主',
      protesterLines:['赔我修车费！！'],
      protesterRevealLine:'就是它！！赔钱！！'
    };
  }

  function site(){
    if(loc)return loc;
    if(typeof TideBoard==='undefined'||!TideBoard.site)return null;
    const b=TideBoard.site();
    if(!b)return null;
    // 紧贴 12 米大屏正下方广场，面向南侧(+Z)海湾中央站方向，方便玩家路过一眼看见
    const sx=b.watchX;
    const sz=Math.min(b.watchZ-1.2,b.z+4.2);
    loc={
      x:sx,
      z:sz,
      podiumX:sx,
      podiumZ:sz+0.35,
      groundY:typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(sx*T,sz*T)||0):0
    };
    return loc;
  }

  function cleanup(){
    if(stageGroup&&typeof R3!=='undefined'&&R3.scene){
      try{R3.scene.remove(stageGroup);}catch(_){}
      try{if(typeof RIG!=='undefined'&&RIG.disposeModel)RIG.disposeModel(stageGroup);}catch(_){}
    }
    stageGroup=null;
    paperBits=null;
    if(typeof EventNPCs!=='undefined'&&pressNpcOwner){
      pressNpcOwner._removed=true;
      EventNPCs.clear(pressNpcOwner);
    }
    pressNpcOwner=null;
    if(Array.isArray(actors)&&actors.length&&typeof G!=='undefined'&&Array.isArray(G.npcs)){
      for(const a of actors){
        const i=G.npcs.indexOf(a);
        if(i>=0)G.npcs.splice(i,1);
      }
    }
    actors=[];
    denier=null;
    protester=null;
    built=false;
  }

  function reset(){
    cleanup();
    runOwner=typeof G!=='undefined'?G.pursuit:null;
    loc=null;
    triggered=false;
    triggerAt=-99;
    lineIdx=0;
    nextTalk=0;
    nextMicCue=0;
    carpetNoticed=false;
    flashTimer=0;
    flashWaves=0;
  }

  function buildStageMesh(p){
    if(typeof THREE==='undefined'||typeof R3==='undefined'||!R3.scene||typeof RIG==='undefined')return null;
    const group=new THREE.Group();
    group.name='story:press_conference';
    group._noDynamicSolid=true;
    group.position.set(p.x,p.groundY,p.z);

    const parts=[];
    const box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
    const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z);

    // 1. 低矮写实木质发布会地台 + 前后两级台阶（方便老鼠直接走上去或一跃而上）
    box(0x283544,0,0.12,0,4.8,0.24,2.5);
    box(0x3a4d61,0,0.25,0,4.6,0.03,2.3);
    box(0x8c2f39,0,0.268,0.05,4.2,0.014,2.0); // 舞台深红地毯
    // 南侧与东西侧低台阶
    box(0x334456,0,0.07,1.42,2.2,0.14,0.38);
    box(0x334456,-2.56,0.07,0.1,0.34,0.14,1.2);
    box(0x334456,2.56,0.07,0.1,0.34,0.14,1.2);

    // 2. 写实蓝白企业新闻背板（潮湾保险澄清说明会）
    box(0x163854,0,1.38,-1.06,4.5,2.24,0.12);
    box(0xf4ead3,0,1.44,-0.99,4.24,1.86,0.04); // 米白主版面
    box(0x185272,0,2.06,-0.96,4.24,0.44,0.04); // 顶部深蓝标头带
    box(0xd99b38,0,1.81,-0.95,4.24,0.07,0.04); // 金色细分割条
    // 背板上的克制几何徽记（潮湾保险纯金印章装饰）
    for(let i=-2;i<=2;i++){
      box(0x24678a,i*0.72,1.25,-0.96,0.46,0.14,0.03);
      box(0xd8ccb2,i*0.72,0.92,-0.96,0.52,0.06,0.02);
    }
    // 两侧立柱支撑脚
    for(const s of [-1,1]){
      box(0x1d2630,s*2.26,1.34,-1.04,0.10,2.3,0.18);
      box(0x1d2630,s*2.26,0.28,-0.88,0.12,0.08,0.52);
    }

    // 3. 中央木质演讲台 + 5 支银色麦克风 + 一叠白纸澄清稿
    box(0x5b3b24,0,0.78,0.35,0.88,1.04,0.54);
    box(0x734b2f,0,1.32,0.37,0.98,0.08,0.62,0.12); // 略微倾斜的讲台桌面
    box(0xd99b38,0,0.98,0.63,0.46,0.34,0.03);      // 讲台正面金色铭牌
    box(0xf8f3e6,0.02,1.37,0.35,0.36,0.02,0.26,0.12); // 澄清演讲稿
    // 5 支银色麦克风与黑色防风棉
    for(let i=-2;i<=2;i++){
      const mx=i*0.13;
      cyl(0xbfc8d0,mx,1.49,0.24,0.011,0.24);
      cyl(0x24292e,mx,1.61,0.22,0.028,0.06);
    }

    // 4. 延伸向南侧的红毯与 6 根金色隔离柱 + 折椅记者席
    box(0x9b2d38,0,0.015,3.55,1.8,0.02,4.1);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const rz=2.1+j*1.35;
        cyl(0xd9a742,s*1.25,0.42,rz,0.03,0.82);
        cyl(0x232930,s*1.25,0.02,rz,0.13,0.04);
        if(j<2)box(0x9e2b36,s*1.25,0.68,rz+0.68,0.03,0.03,1.32);
      }
    }
    // 记者区两排写实折叠椅
    for(let row=0;row<2;row++){
      for(const sx of [-2.4,-1.7,1.7,2.4]){
        const cz=2.8+row*1.25;
        box(0x3a4654,sx,0.42,cz,0.46,0.05,0.44);
        box(0x2b3642,sx,0.72,cz+0.20,0.46,0.58,0.05);
      }
    }

    const mesh=RIG.meshOf(parts,RIG.matBody());
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    group.add(mesh);

    // 自发光高清新闻发布会大背板招牌（1024×512 + PlaneGeometry 正立 + sRGB + Mipmaps）
    let backMat=new THREE.MeshBasicMaterial({color:0xf8eed4});
    if(typeof document!=='undefined'&&document.createElement){
      try{
        const cv=document.createElement('canvas');cv.width=1024;cv.height=512;
        const ctx=cv.getContext('2d');
        ctx.fillStyle='#133652';ctx.fillRect(0,0,1024,512);
        ctx.fillStyle='#cc2233';ctx.fillRect(0,0,1024,142);
        ctx.fillStyle='#ffcb38';ctx.fillRect(0,142,1024,14);
        ctx.fillStyle='#ffffff';ctx.font='900 58px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText('● LIVE 潮湾保险 · 最终澄清发布会',512,72);
        ctx.fillStyle='#fff9eb';ctx.font='900 84px sans-serif';
        ctx.fillText('绝无鼠患 · 坚持零赔付',512,286);
        ctx.fillStyle='#ffd858';ctx.font='800 46px sans-serif';
        ctx.fillText('全城百万在线直播 · 冲上演讲台抢话筒！',512,416);
        const tex=new THREE.CanvasTexture(cv);
        tex.encoding=THREE.sRGBEncoding;tex.generateMipmaps=true;tex._releaseCanvas=true;
        backMat=new THREE.MeshBasicMaterial({map:tex});
      }catch(_){}
    }
    const backSign=new THREE.Mesh(new THREE.PlaneGeometry(4.26,1.92),backMat);
    backSign.position.set(0,1.44,-0.91);
    group.add(backSign);

    // 5. 抢话筒时漫天飞散的澄清演讲稿纸片（初始隐藏）
    const papers=new THREE.Group();
    papers.visible=false;
    for(let i=0;i<14;i++){
      const bit=new THREE.Mesh(RIG.boxG(0.22,0.006,0.16),new THREE.MeshLambertMaterial({color:0xfaf5e6}));
      papers.add(bit);
    }
    group.add(papers);
    paperBits=papers;

    R3.add(group);
    return group;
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

  function spawnPressActors(p){
    pressNpcOwner={x:p.x*T,y:p.z*T};
    // 1. 台上念稿的首席拒赔官（统一 EventNPCs + boss 西装外观）
    denier=spawnUnified(pressNpcOwner,{
      baseKind:'commuter',look:'boss',name:'首席拒赔官',
      x:p.x*T,y:(p.z-0.18)*T,ang:PI/2,seed:6001
    });
    if(denier){
      denier.pressActor=true;
      denier.pressRole='denier';
      denier.state='watch';
      denier.watchLook=PI/2;
      denier.watchT=9999;
      denier.t=0;
      denier.vx=denier.vy=0;
      denier.post={x:p.x*T,y:(p.z-0.18)*T,ang:PI/2,type:'queue',clock:0,duration:9999};
      actors.push(denier);
    }

    // 2. 台下 6 名围观举相机的记者（统一 EventNPCs + reporter 外观）
    const spots=[
      [-2.1,3.2],[-1.1,3.9],[0.0,4.3],[1.1,3.9],[2.1,3.2],[-0.5,5.1]
    ];
    for(let i=0;i<spots.length;i++){
      const [ox,oz]=spots[i];
      const look=Math.atan2((p.z+0.35)-(p.z+oz),(p.x)-(p.x+ox));
      const rep=spawnUnified(pressNpcOwner,{
        baseKind:i%2?'commuter':'walker',look:'reporter',name:'发布会记者',
        x:(p.x+ox)*T,y:(p.z+oz)*T,ang:look,seed:6010+i
      });
      if(!rep)continue;
      rep.pressActor=true;
      rep.pressRole='reporter';
      rep.cameraman=true;
      rep.state='watch';
      rep.watchT=9999;
      rep.t=0;
      rep.photoT=0.8+i*0.45;
      rep.watchLook=look;
      rep.watchPt={x:(p.x+ox)*T,y:(p.z+oz)*T};
      rep.watchSource={x:p.podiumX*T,y:p.podiumZ*T};
      actors.push(rep);
    }

    // 3. 角落维权苦主（统一 EventNPCs：老宅房东或倒霉车主）
    const dlg=dialogues();
    const protAng=Math.atan2(-2.2,3.1);
    protester=spawnUnified(pressNpcOwner,{
      baseKind:'walker',look:dlg.hasLandlord?'elder':'worker',name:dlg.protesterName,
      x:(p.x-3.1)*T,y:(p.z+2.2)*T,ang:protAng,seed:6099
    });
    if(protester){
      protester.pressActor=true;
      protester.pressRole='protester';
      protester.state='watch';
      protester.watchT=9999;
      protester.t=0;
      protester.watchLook=protAng;
      protester.watchPt={x:(p.x-3.1)*T,y:(p.z+2.2)*T};
      actors.push(protester);
    }

    // 4. 红毯外围 2 名潮湾保险护卫（统一 EventNPCs + story_guard，绕开或一坨屎放倒即可冲上讲台）
    for(let i=0;i<2;i++){
      const gx=(p.x+(i===0?-2.55:2.55))*T,gz=(p.z+2.75)*T;
      const g=spawnUnified(pressNpcOwner,{
        baseKind:'commuter',look:'guard',name:'发布会保镖',ai:'story_guard',
        x:gx,y:gz,ang:PI/2,seed:6080+i,
        guardReach:9.0*T,guardChaseSpeed:2.35*T,guardAlertLine:'不许那只肥鼠冲上演讲台抢麦！！',
        idleLines:['全员封锁红毯！绝不能让那只老鼠上镜！','首席拒赔官正在做最终零赔付宣言！']
      });
      if(g){g.pressActor=true;g.pressRole='guard';actors.push(g);}
    }
  }

  function ensureBuilt(){
    if(built)return true;
    const p=site();
    if(!p)return false;
    stageGroup=buildStageMesh(p);
    spawnPressActors(p);
    built=true;
    return true;
  }

  function active(){
    if(typeof TideStory==='undefined')return false;
    return !!TideStory.pressOpen&&!TideStory.revealed&&!triggered;
  }

  function playShutterStorm(){
    if(typeof AU==='undefined'||!AU.now)return;
    const t=AU.now();
    // 电影级低频重音定格
    AU.tone(t,82,44,0.65,'triangle',0.12);
    AU.tone(t+0.02,164,88,0.42,'sine',0.08);
    // 密集机械快门咔嚓连拍声（模拟钢铁侠发布会镁光灯海）
    for(let i=0;i<11;i++){
      const at=t+0.32+i*0.11+Math.random()*0.04;
      AU.noise(at,0.032,3400+Math.random()*1200,0.09,'highpass');
      AU.tone(at+0.012,1850,920,0.025,'square',0.03);
    }
  }

  // 供 game/game3d.js 拾取的 [E] 交互提示：走到演讲台话筒前即弹出
  function offer(){
    if(!active()||!built||typeof G==='undefined'||G.inBuilding||G.floor!==0||G.over||G.inHole||G.inPipe)return null;
    if(typeof rat==='undefined')return null;
    const p=site();
    if(!p)return null;
    const dx=rat.x-p.podiumX*T,dy=rat.y-p.podiumZ*T;
    const d=Math.hypot(dx,dy);
    if(d>3.6*T)return null;
    return {
      kind:'pressConference',
      label:'抢占话筒 · 正式亮相',
      name:'澄清发布会演讲台',
      x:p.podiumX*T,
      y:p.podiumZ*T,
      d,
      anchor:{x:p.podiumX,z:p.podiumZ,base:p.groundY+1.35,r:0.55,h:0.45}
    };
  }

  // 按下 E 抢占话筒：上演致敬钢铁侠的「I AM SHITTY MOUSE.」首次公开亮相！
  function use(){
    if(!active())return false;
    const p=site();
    if(!p)return false;
    triggered=true;
    triggerAt=G.t||0;
    flashTimer=0.05;
    flashWaves=10;

    // 1. 主角站上讲台正中话筒后，面朝南侧(+Z)镜头与记者群
    if(typeof rat!=='undefined'){
      rat.x=p.podiumX*T;
      rat.y=(p.podiumZ-0.06)*T;
      rat.vx=0;rat.vy=0;
      rat.ang=PI/2;
      rat.jumpY=1.35;
      rat.jumpVy=0;
    }

    // 2. 戏剧慢镜定格 + 演讲稿纸片漫天飞散 + 快门连拍音效
    G.hitStop=Math.max(G.hitStop||0,0.28);
    if(typeof burst==='function')burst(p.podiumX*T,p.podiumZ*T,18,'#fff6dc',145);
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.22,0.16);
    playShutterStorm();

    // 3. 弹出致敬钢铁侠的电影宽银幕大字幕！
    if(typeof TideStory!=='undefined'){
      TideStory.startCinema('I AM SHITTY MOUSE.','—— 潮湾全城同步高清直播 · 实时在线 1,280,000 人 ——',4.8);
      TideStory.onAction('pressReveal',p.podiumX*T,p.podiumZ*T,0,{camera:true});
    }

    // 4. 首席拒赔官当场脚滑摔飞破防，老宅房东与台下记者彻底沸腾
    if(denier&&!denier.dead){
      denier.pressActor=false;
      denier.post=null;
      denier.state='slip';
      denier.slipT=3.2;
      denier.slipVx=75;
      denier.slipVy=-95;
      denier.bubble={txt:'切画面！！快把直播信号掐了！！',life:4.2,max:4.2};
    }
    const dlg=dialogues();
    if(protester&&!protester.dead){
      protester.pressActor=false;
      protester.post=null;
      protester.watchT=6;
      protester.t=0;
      protester.bubble={txt:dlg.protesterRevealLine,life:4.4,max:4.4};
    }
    const cheers=[
      'I AM SHITTY MOUSE！！它承认了！！',
      '拍到了！史上第一张高清正脸！！',
      '太嚣张了！头版头条直接发！！',
      '直播间一百三十万人全炸锅了！！'
    ];
    let ci=0;
    for(const a of actors){
      if(!a||a.dead)continue;
      if(a.pressRole==='guard'){
        a.pressActor=false;
        if(a.eventNpc)a.eventNpc.ai='native';
        a.state='slip';a.slipT=2.4;
        a.bubble={txt:'完了！它已经抢到麦宣布名字了！！',life:3.6,max:3.6};
        continue;
      }
      if(a.pressRole!=='reporter')continue;
      a.pressActor=false;
      a.watchT=7;
      a.t=0;
      a.flash=1;
      a.bubble={txt:cheers[ci++%cheers.length],life:4.0,max:4.0};
    }

    // 5. 正式记一笔高光定损（符合潮湾荒诞黑色幽默）
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','pressReveal',{at:{x:p.podiumX,z:p.podiumZ},asset:{quote:[28000,'澄清发布会遭 SHITTY MOUSE 抢占话筒']}});
    }
    return true;
  }

  function update(dt){
    if(typeof G==='undefined'||!G.running||G.over)return;
    if(runOwner!==G.pursuit){
      reset();
      return;
    }
    if(typeof TideStory==='undefined')return;

    // 严格因果门禁：只有前置破坏足够逼出澄清发布会（TideStory.pressOpen===true）才会搭起实景舞台！
    const shouldExist=(!!TideStory.pressOpen&&!TideStory.revealed)||(triggered&&G.t-triggerAt<18);
    if(!shouldExist){
      if(built)cleanup();
      return;
    }

    const p=site();
    if(!p)return;
    // 玩家在主城室外 130 格范围内即加载舞台，远处不占开销
    if(typeof rat!=='undefined'&&!G.inBuilding&&G.floor===0){
      const d=Math.hypot(rat.x/T-p.x,rat.y/T-p.z);
      if(d<130&&!built)ensureBuilt();
    }
    if(!built)return;

    // 室内或切楼层时隐藏室外舞台模型
    if(stageGroup)stageGroup.visible=!G.inBuilding&&G.floor===0;

    // 亮相前：首席拒赔官、记者与苦主轮流围绕玩家「本局真实破坏记录」对峙，绝不编造未发生的事件
    const now=G.t||0;
    if(!triggered&&typeof rat!=='undefined'&&!G.inBuilding&&G.floor===0){
      const dStage=Math.hypot(rat.x/T-p.podiumX,rat.y/T-p.podiumZ);
      // 1. 42 格内传来极克制的话筒轻敲/演讲微声，自然吸引附近玩家听声寻来
      if(dStage<42&&now>=nextMicCue){
        nextMicCue=now+5.5;
        if(typeof AU!=='undefined'&&AU.now){
          const g=Math.max(0.012,(1-dStage/42)*0.045);
          const t0=AU.now();
          AU.tone(t0,1920,1860,0.06,'sine',g*0.55);
          AU.noise(t0+0.04,0.025,2600,g,'bandpass');
        }
      }
      // 2. 踏上红毯/靠近讲台 9.5 格时，前排记者突然侧头对焦惊呼，自然把玩家目光推上演讲台话筒
      if(!carpetNoticed&&dStage<9.5){
        carpetNoticed=true;
        const rep=actors.find(a=>a&&!a.dead&&a.pressRole==='reporter');
        if(rep){
          rep.flash=1;
          rep.ang=Math.atan2(rat.y-rep.y,rat.x-rep.x);
          rep.bubble={txt:'哎？红毯上什么灰影蹿上讲台了？！快对焦！！',life:3.2,max:3.2};
        }
      }
    }
    if(!triggered&&now>=nextTalk){
      nextTalk=now+3.4;
      const step=lineIdx++;
      const dlg=dialogues();
      if(step%3===0&&denier&&!denier.dead){
        const txt=dlg.denier[Math.floor(step/3)%dlg.denier.length];
        denier.bubble={txt,life:3.2,max:3.2};
      }else if(step%3===1){
        const reps=actors.filter(a=>a&&!a.dead&&a.pressRole==='reporter');
        if(reps.length){
          const r=reps[step%reps.length];
          r.flash=1;
          r.bubble={txt:dlg.reporters[Math.floor(step/3)%dlg.reporters.length],life:2.9,max:2.9};
        }
      }else if(protester&&!protester.dead){
        protester.bubble={txt:dlg.protesterLines[Math.floor(step/3)%dlg.protesterLines.length],life:3.0,max:3.0};
      }
    }

    // 亮相后 2.5 秒内持续触发镁光灯连闪 + 演讲稿漫天飞散动画
    if(triggered){
      const age=now-triggerAt;
      if(flashWaves>0){
        flashTimer-=dt;
        if(flashTimer<=0){
          flashWaves--;
          flashTimer=0.14+Math.random()*0.12;
          for(const a of actors){
            if(a&&!a.dead&&a.pressRole==='reporter'&&Math.random()<0.65)a.flash=1;
          }
          if(typeof TideStory!=='undefined'&&TideStory.state){
            TideStory.state.flashAlpha=Math.max(TideStory.state.flashAlpha,0.34);
          }
        }
      }
      if(paperBits){
        paperBits.visible=age>=0&&age<3.4;
        if(paperBits.visible){
          const u=age/3.4;
          paperBits.children.forEach((bit,i)=>{
            const ang=i*0.52+0.3;
            const r=0.35+u*(1.8+(i%4)*0.45);
            const h=1.42+Math.sin(Math.min(1,u*1.35)*PI)*(0.95+(i%3)*0.32)-u*1.25;
            bit.position.set(Math.cos(ang)*r,Math.max(0.28,h),0.35+Math.sin(ang)*r);
            bit.rotation.set(age*3.2+i,age*2.1+i*0.7,age*4.1);
          });
        }
      }
    }
  }

  function tutorialPrompt(){
    if(!active())return '';
    const p=site();
    if(!p)return '';
    if(typeof rat!=='undefined'&&!G.inBuilding&&G.floor===0){
      const d=Math.hypot(rat.x/T-p.podiumX,rat.y/T-p.podiumZ);
      if(d<3.8)return '按 E 抢占发布会话筒！';
      if(d<=45)return '绕过红毯保镖（或拉屎放倒）冲上大屏下方演讲台按 E 抢麦！';
    }
    return '';
  }

  return {
    reset,update,offer,use,site,active,tutorialPrompt,
    get built(){return built;},
    get triggered(){return triggered;}
  };
})();
