// 第 3 章：《八十万大屏与大闹 CBD》（海湾新城 downtown）—— 厚实 5 幕实景 + 地铁跨区 + 4 栋真实可进大楼 + 100% 统一 EventNPCs
// 动线：骑楼站乘蓝线「中央线」直达海湾中央站 → 3-1 12米大屏广场八十万剪彩礼(621.5,198.5) →
//       自由破坏 CBD 三大室内据点（≥2 处即开启总攻，全做完奖励拉满）：
//         3-2 铁港大厦 F2 投资研究部（零鼠患投资者路演会 · 踩复印机狂印鼠臀 K 线图）
//         3-3 都会广场 F2 时装与配饰（¥9,999 防鼠黄金盒快闪展 · 躲保安掀奢华展台/特种屎群控）
//         3-4 南湾酒店 F2 铁板工坊（高管零鼠患庆功婚宴 · 辣椒/榴莲轰炸三层蛋糕香槟塔）
//       → 3-5 终章高潮：中央广播塔 F2 新闻编辑部（两步法：先搅乱编辑部/滑倒保安 → 劫持 12 米大屏总控台，让 80 万大屏当场翻车！）
const Chapter3CBD=(()=>{
  'use strict';
  const T=typeof TILE!=='undefined'?TILE:40;
  const PI=Math.PI;

  const PLAZA={x:621.5,z:198.5};
  const ARCADE_ST={x:234.8,z:22.1};
  const CINEMA_OUT={x:356.0,z:97.5};
  const SITES={
    finance:{id:'bld-downtown-004',name:'铁港大厦',door:'北门',short:'铁港大厦北门 · 破坏路演台',obj:'投资者路演台 / 复印机',entX:582,entZ:138},
    mall:   {id:'bld-downtown-016',name:'都会广场',door:'西门',short:'都会广场西门 · 破坏黄金防鼠展',obj:'¥9,999 黄金防鼠盒展台',entX:684,entZ:175},
    hotel:  {id:'bld-downtown-006',name:'南湾酒店',door:'东门',short:'南湾酒店东门 · 破坏婚宴蛋糕塔',obj:'三层婚礼蛋糕与香槟塔',entX:673,entZ:112},
    tower:  {id:'bld-downtown-010',name:'中央广播塔',door:'东门',short:'中央广播塔东门 · 劫持 12 米大屏',obj:'12米大屏导播总控台',entX:737,entZ:195}
  };

  let runOwner=null;
  // 0=未开启, 1=前往/正在大屏广场剪彩, 2=三大室内据点自由大闹(完成>=2处解锁广播塔), 3=中央广播塔劫持12米大屏, 4=第3章完结
  let activeStage=0;
  let ribbonDone=false,ribbonDoneAt=-99,metroEntered=false;
  let financeDone=false,mallDone=false,hotelDone=false,towerDone=false;
  let towerCopyDone=false; // 广播塔内两步法（踩复印机搅乱编辑部 / 劫持大屏总控台）

  // 室外大屏剪彩舞台 + 门外引导标牌
  let plazaRoot=null,plazaRibbon=null,plazaLed=null,plazaBuilt=false;
  let plazaNpcOwner=null,plazaActors=[];

  // 当前所在室内楼层状态（随进出 4 栋大楼动态重建与清理，绝不串楼层、绝不留空气墙）
  let indoorKey='';
  let indoorRoot=null,indoorFx=null,indoorFxAt=-99,indoorRing=null;
  let indoorOwner=null,indoorActors=[],indoorGuards=[];
  let indoorState=null; // {siteKey,level,baseY,mainX,mainZ,subX,subZ,victims:Set,pedestals:[]}

  function disposeGroup(g){
    if(g&&typeof R3!=='undefined'&&R3.scene){
      try{R3.scene.remove(g);}catch(_){}
      try{if(typeof RIG!=='undefined'&&RIG.disposeModel)RIG.disposeModel(g);}catch(_){}
    }
  }

  function clearOwner(owner){
    if(owner&&typeof EventNPCs!=='undefined'){
      owner._removed=true;
      EventNPCs.clear(owner);
    }
  }

  function makeSignMat(bg,topBg,topTxt,mainTxt,subTxt){
    let mat=new THREE.MeshBasicMaterial({color:0xfff5dc});
    if(typeof document!=='undefined'&&document.createElement){
      try{
        const cv=document.createElement('canvas');
        cv.width=1024;cv.height=512;
        const ctx=cv.getContext('2d');
        ctx.fillStyle=bg;ctx.fillRect(0,0,1024,512);
        ctx.fillStyle=topBg;ctx.fillRect(0,0,1024,148);
        ctx.fillStyle='#ffcb38';ctx.fillRect(0,148,1024,18);
        ctx.fillStyle='#ffffff';ctx.font='900 62px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(topTxt,512,76);
        ctx.fillStyle='#fff9e8';ctx.font='900 84px sans-serif';
        ctx.fillText(mainTxt,512,286);
        ctx.fillStyle='#ffd65a';ctx.font='800 46px sans-serif';
        ctx.fillText(subTxt,512,416);
        const tex=new THREE.CanvasTexture(cv);
        tex.encoding=THREE.sRGBEncoding;
        tex.generateMipmaps=true;
        tex._releaseCanvas=true;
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
    disposeGroup(indoorRoot);
    indoorRoot=indoorFx=indoorRing=null;
    clearOwner(indoorOwner);
    indoorOwner=null;
    indoorActors=[];indoorGuards=[];
    indoorKey='';indoorState=null;
  }

  function cleanup(){
    disposeGroup(plazaRoot);
    plazaRoot=plazaRibbon=plazaLed=null;
    clearOwner(plazaNpcOwner);
    plazaNpcOwner=null;plazaActors=[];
    plazaBuilt=false;
    cleanupIndoor();
  }

  function reset(){
    cleanup();
    runOwner=typeof G!=='undefined'?G.pursuit:null;
    activeStage=0;
    ribbonDone=false;ribbonDoneAt=-99;metroEntered=false;
    financeDone=mallDone=hotelDone=towerDone=false;
    towerCopyDone=false;
  }

  function indoorCount(){
    return (financeDone?1:0)+(mallDone?1:0)+(hotelDone?1:0);
  }

  function siteKeyOfBuilding(b){
    if(!b)return null;
    for(const k of Object.keys(SITES)){
      if(b.id===SITES[k].id||b.name===SITES[k].name)return k;
    }
    return null;
  }

  // ==================== Event 3-1: 12米大屏广场「八十万广告剪彩盛典」 ====================
  function ensurePlazaScene(){
    if(plazaBuilt)return;
    plazaBuilt=true;
    const site=typeof TideBoard!=='undefined'&&TideBoard.site?TideBoard.site():null;
    const px=site?site.watchX:PLAZA.x;
    const pz=site?site.watchZ:PLAZA.z;
    PLAZA.x=px;PLAZA.z=pz;

    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch3_jumbotron_ceremony';
      g._noDynamicSolid=true; // 严禁在剪彩红绸与舞台间产生空气墙！
      const gy=typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?(CITYGAME.groundYAt(px*T,pz*T)||0):0;
      g.position.set(px,gy,pz);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,0);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,10),c,x,y,z);
      // 醒目红金剪彩红毯 + 龙门架
      box(0xa8202c,0,0.018,0,4.6,0.03,3.2);
      box(0xffcb38,0,0.022,-1.56,4.6,0.032,0.10);
      box(0xffcb38,0,0.022,1.56,4.6,0.032,0.10);
      for(const sx of [-2.1,2.1])box(0x232d38,sx,1.62,-1.25,0.14,3.24,0.14);
      box(0x232d38,0,3.18,-1.25,4.45,0.16,0.16);
      // 左右鎏金剪彩立柱 + 香槟自助点心桌
      for(const sx of [-1.85,1.85]){
        cyl(0xffcb38,sx,0.58,0.45,0.05,1.16);
        cyl(0x2a2420,sx,0.05,0.45,0.18,0.10);
      }
      box(0xd93030,1.65,0.40,-0.45,1.35,0.78,0.68);
      box(0xfff7e2,1.65,0.82,-0.45,1.42,0.06,0.74);
      const m=RIG.meshOf(parts,RIG.matBody());
      m.castShadow=true;m.receiveShadow=true;
      g.add(m);

      // 自发光高清中文龙门牌：《八十万大屏剪彩盛典》
      const boardMat=makeSignMat('#163d59','#d93030','潮湾保险 · 八十万大屏剪彩','零拒赔守护每寸安宁','铁港路演 · 都会展台 · 南湾婚宴同步开启');
      const board=new THREE.Mesh(RIG.boxG(4.1,1.35,0.16),boardMat);
      board.position.set(0,2.52,-1.25);
      g.add(board);

      // 绷紧的大红绸带 + 巨型金红花球（触发后瞬间扯断飞散！）
      const rParts=[];
      RIG.addPart(rParts,RIG.boxG(3.6,0.16,0.04),0xe62929,0,1.02,0.45);
      for(const sx of [-0.9,0,0.9])RIG.addPart(rParts,RIG.sphG(0.18,8,6),0xffcb38,sx,1.02,0.46);
      plazaRibbon=RIG.meshOf(rParts,RIG.matBody());
      g.add(plazaRibbon);

      plazaLed=new THREE.Mesh(RIG.sphG(0.20,10,8),new THREE.MeshBasicMaterial({color:0xff3b30}));
      plazaLed.position.set(0,3.42,-1.25);
      g.add(plazaLed);

      R3.add(g);
      plazaRoot=g;
    }

    plazaNpcOwner={x:px*T,y:pz*T};
    const vp=spawnUnified(plazaNpcOwner,{
      indoor:false,baseKind:'commuter',look:'boss',name:'潮湾公关副总裁',
      x:px*T,y:(pz-0.45)*T,ang:PI/2,seed:3101,
      idleLines:[
        '八十万大屏正式亮屏！今晚我们在铁港大厦办路演、都会广场开快闪、南湾酒店办庆功婚宴！',
        '大屏总控就在东边中央广播塔二楼新闻部，绝对稳如泰山！'
      ]
    });
    if(vp){
      vp.post={x:px*T,y:(pz-0.45)*T,ang:PI/2,type:'queue',clock:0,duration:9999,_ch3:true};
      vp.bubble={txt:'八十万大屏亮屏剪彩！铁港路演、都会展台、南湾婚宴今晚全城同庆！',life:4.4,max:4.4};
      plazaActors.push(vp);
    }
    const crowdSpecs=[
      [-1.5,1.2,'reporter','commuter',3110],
      [-0.5,1.5,'reporter','walker',3111],
      [0.6,1.5,'worker','commuter',3112],
      [1.6,1.1,'shopper','shopper',3113]
    ];
    for(const [ox,oz,lk,bk,sd] of crowdSpecs){
      const n=spawnUnified(plazaNpcOwner,{
        indoor:false,baseKind:bk,look:lk,
        x:(px+ox)*T,y:(pz+oz)*T,ang:-PI/2,seed:sd
      });
      if(n){
        n.cameraman=lk==='reporter';
        n.post={x:(px+ox)*T,y:(pz+oz)*T,ang:-PI/2,type:'queue',clock:0,duration:9999,_ch3:true};
        plazaActors.push(n);
      }
    }
    // 广场点心桌旁放免费香蕉/榴莲/辣椒，方便进广场直接开演！
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('durian',(px+1.6)*T,(pz+0.35)*T,0));
      G.foods.push(makeFood('banana',(px-1.6)*T,(pz+0.35)*T,0));
      G.foods.push(makeFood('chili',(px+0.8)*T,(pz+0.55)*T,0));
    }
  }

  function triggerPlazaRibbon(via='use'){
    if(ribbonDone)return false;
    ribbonDone=true;ribbonDoneAt=G.t||0;
    if(activeStage<2)activeStage=2;
    const x=PLAZA.x*T,y=PLAZA.z*T;
    if(typeof burst==='function'){
      burst(x,y,24,'#ffcb38',190);
      burst(x,y,16,'#ff4444',165);
    }
    if(typeof AU!=='undefined'&&AU.now){
      AU.noise(AU.now(),0.20,1450,0.13,'lowpass');
      AU.tone(AU.now()+0.02,320,90,0.28,'triangle',0.09);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.22,0.16);
    for(const a of plazaActors){
      if(!a||a.dead)continue;
      if(a.post&&a.post._ch3)a.post=null;
    }
    if(typeof npcMakeCrowd==='function')npcMakeCrowd(x,y,15*T,'cbdRibbon',0.9);
    if(plazaActors[0]&&!plazaActors[0].dead){
      const vp=plazaActors[0];
      vp.state='slip';vp.slipT=2.2;
      vp.bubble={txt:'剪彩绸带被大老鼠啃断了！！快护住铁港大厦路演、都会广场展台和南湾酒店婚宴！！',life:4.6,max:4.6};
    }
    for(let i=1;i<plazaActors.length;i++){
      const n=plazaActors[i];
      if(!n||n.dead)continue;
      n.cameraman=true;n.flash=1;
      n.bubble={txt:i%2?'八十万大屏剪彩当场翻车！！快拍下来！！':'听副总裁喊，铁港大厦、都会广场和南湾酒店二楼全有活动！',life:4.2,max:4.2};
    }
    if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
      PURSUIT.record('satire','ch3Ribbon',{at:{x:PLAZA.x,z:PLAZA.z},asset:{quote:[14200,'八十万 12 米大屏剪彩红绸遭当众冲断']}});
    }
    if(typeof TideStory!=='undefined'&&TideStory.onAction){
      TideStory.onAction('streetChaos',x,y,0,{forcedWitness:true,camera:true});
    }
    if(typeof UI3!=='undefined'&&UI3.toast){
      UI3.toast('剪彩礼炸锅！去铁港大厦、都会广场或南湾酒店二楼继续搅局，再端中央广播塔！','good',4.6);
    }
    return true;
  }

  // ==================== 4 栋真实 CBD 室内据点构建（F1 迎宾引导 → F2 高能实景） ====================
  function buildIndoorLobby(siteKey,b,plan){
    const s=SITES[siteKey];
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():0;
    const sx=plan.spawn?plan.spawn.x:(plan.x0+plan.w*0.5)*T;
    const sy=plan.spawn?plan.spawn.y:(plan.y0+plan.h*0.5)*T;
    const cx=plan.elevator?(plan.elevator.x+0.5)*T:(plan.x0+plan.w*0.5)*T;
    const cy=plan.elevator?(plan.elevator.y+1.8)*T:(plan.y0+plan.h*0.5)*T;
    const ux=(sx+cx)*0.5,uy=(sy+cy)*0.5;
    indoorOwner={x:ux,y:uy};
    const msgMap={
      finance:'潮湾保险「股价涨停投资者路演会」正在二楼投资研究部举行，请乘电梯上二楼！',
      mall:'「¥9,999 防鼠黄金保险盒」快闪展就在二楼时装区，免费试吃香蕉榴莲！',
      hotel:'潮湾保险高管「零鼠患庆功婚宴」就在二楼铁板工坊，请乘电梯上二楼吃喜宴！',
      tower:'12 米大屏直播导播总控台就在二楼新闻编辑部！外人免进，保安看紧电梯口！'
    };
    const guide=spawnUnified(indoorOwner,{
      indoor:true,baseKind:'commuter',look:siteKey==='tower'?'reporter':'worker',
      name:s.name+'接待员',ai:'pitchman',
      x:ux,y:uy,ang:Math.atan2(sy-uy,sx-ux),seed:3200+siteKey.length*11,
      idleLines:[msgMap[siteKey]]
    });
    if(guide){
      guide.bubble={txt:msgMap[siteKey],life:4.4,max:4.4};
      indoorActors.push(guide);
    }
    if(Array.isArray(G.foods)&&typeof makeFood==='function'){
      G.foods.push(makeFood('cheese',ux-1.0*T,uy+0.6*T,0));
    }
    indoorState={siteKey,level:0,baseY,mainX:cx/T,mainZ:cy/T};
  }

  function pickOpenIndoorCenter(plan){
    // 商场带中庭天井（如都会广场 F2）时，绝对不能把展台摆在玻璃栏杆围死的中庭悬空洞里！自动摆在中庭北侧宽敞可走主廊道中央！
    if(plan.atrium){
      const ax=plan.x0+plan.atrium.x+plan.atrium.w*0.5;
      const northH=plan.atrium.y;
      const southH=plan.h-(plan.atrium.y+plan.atrium.h);
      if(northH>=6){
        return {x:ax,z:plan.y0+Math.min(northH-3.0,Math.max(4.5,northH*0.60))};
      }
      if(southH>=6){
        return {x:ax,z:plan.y0+plan.atrium.y+plan.atrium.h+Math.max(3.2,southH*0.42)};
      }
    }
    const cx=plan.x0+plan.w*0.5, cz=plan.y0+plan.h*0.5;
    const elx=plan.elevator?plan.elevator.x:cx, elz=plan.elevator?plan.elevator.y:cz;
    // 选离电梯有足够距离的室内中央开阔区，避免堵住电梯口！
    const tx=elx>cx?plan.x0+plan.w*0.36:plan.x0+plan.w*0.64;
    const tz=elz>cz?plan.y0+plan.h*0.38:plan.y0+plan.h*0.62;
    return {x:tx,z:tz};
  }

  function buildIndoorF2(siteKey,b,plan){
    const baseY=typeof CITYGAME!=='undefined'&&CITYGAME.floorBaseY?CITYGAME.floorBaseY():3.2;
    const ctr=pickOpenIndoorCenter(plan);
    const mx=ctr.x, mz=ctr.z;
    const subX=mx-2.4, subZ=mz+1.8;
    indoorState={siteKey,level:1,baseY,mainX:mx,mainZ:mz,subX,subZ,victims:new Set(),pedestalsDone:0};
    indoorOwner={x:mx*T,y:mz*T};

    if(typeof THREE!=='undefined'&&typeof R3!=='undefined'&&R3.scene&&typeof RIG!=='undefined'){
      const g=new THREE.Group();
      g.name='story:ch3_indoor_'+siteKey;
      g._noDynamicSolid=true; // 室内所有主线布景绝不生成空气墙！
      g.position.set(0,baseY,0);
      const parts=[];
      const box=(c,x,y,z,w,h,d,rx=0,ry=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,0);
      const cyl=(c,x,y,z,r,h)=>RIG.addPart(parts,RIG.cylG(r,r,h,10),c,x,y,z);

      if(siteKey==='finance'){
        // 3-2 铁港大厦 F2：红蓝金融路演台 + 巨型发光股价 PPT 幕布 + 可狂印鼠臀 K 线图的复印机！
        box(0x163d59,mx,0.015,mz,4.6,0.025,3.8);
        box(0x283645,mx,0.50,mz-1.2,1.6,0.96,0.68); // 路演讲台
        // 办公区大型复印机（副互动/主互动均可引爆！）
        box(0xdbe3ea,subX,0.52,subZ,0.96,1.02,0.82);
        box(0x222c36,subX,1.06,subZ,0.88,0.08,0.74);
        box(0x56d892,subX+0.34,1.09,subZ+0.25,0.12,0.05,0.10);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const scr=new THREE.Mesh(
          RIG.boxG(3.8,1.75,0.12),
          makeSignMat('#102838','#1f8a5b','潮湾保险 · 投资者路演','股价涨停 零鼠患奇迹','分析师：绝对不会跌停')
        );
        scr.position.set(mx,1.75,mz-1.75);
        g.add(scr);
      }else if(siteKey==='mall'){
        // 3-3 都会广场 F2：红金奢华防鼠盒快闪展 + 3 座发光黄金展示柱
        box(0x8e1e2b,mx,0.015,mz,4.8,0.025,4.2);
        for(const [ox,oz] of [[-1.5,-0.5],[0,-0.8],[1.5,-0.5]]){
          box(0xf4ead2,mx+ox,0.48,mz+oz,0.68,0.96,0.68);
          box(0xffcb38,mx+ox,1.12,mz+oz,0.42,0.30,0.42); // 黄金防鼠盒展品
        }
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const arch=new THREE.Mesh(
          RIG.boxG(3.9,1.32,0.14),
          makeSignMat('#2e1a24','#d93030','潮湾奢侈防鼠快闪展','黄金防鼠盒 ¥9,999','限量发售 · 假一赔零')
        );
        arch.position.set(mx,2.15,mz-1.85);
        g.add(arch);
      }else if(siteKey==='hotel'){
        // 3-4 南湾酒店 F2：豪华三层婚礼蛋糕塔 + 香槟金字塔 + 喜宴拱门
        box(0xa62632,mx,0.015,mz,4.8,0.025,4.0);
        box(0xfff5e4,mx,0.42,mz-0.4,2.2,0.82,1.15);          // 宴会主桌
        cyl(0xfff8eb,mx-0.35,1.02,mz-0.4,0.52,0.36);         // 蛋糕底层
        cyl(0xffdce4,mx-0.35,1.34,mz-0.4,0.36,0.30);         // 蛋糕中层
        cyl(0xfff8eb,mx-0.35,1.60,mz-0.4,0.22,0.24);         // 蛋糕顶层
        cyl(0xffd24c,mx+0.55,1.02,mz-0.4,0.34,0.42);         // 香槟塔底座
        cyl(0xfff2a6,mx+0.55,1.36,mz-0.4,0.20,0.32);         // 香槟塔顶
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const arch=new THREE.Mesh(
          RIG.boxG(3.9,1.32,0.14),
          makeSignMat('#4f1a24','#c93048','南湾酒店 · 庆功婚宴','高管大喜 & 零鼠患庆典','百年好合 · 永久零赔付')
        );
        arch.position.set(mx,2.22,mz-1.75);
        g.add(arch);
      }else if(siteKey==='tower'){
        // 3-5 中央广播塔 F2：12米大屏直播导播总控台 + 副目标新闻复印机！
        box(0x1b2430,mx,0.015,mz,4.8,0.025,4.0);
        box(0x202b38,mx,0.48,mz-0.6,2.8,0.92,0.92);          // 弧形导播主控台
        box(0x3a4858,mx,1.00,mz-0.6,2.5,0.12,0.62);          // 切换键盘矩阵
        box(0xff3838,mx-0.6,1.08,mz-0.6,0.24,0.08,0.18);     // 红色主切播大按钮
        // 新闻编辑部复印机（先踩复印机用漫天鼠臀头条把编辑部全员搅乱！）
        box(0xdbe3ea,subX,0.52,subZ,0.96,1.02,0.82);
        box(0x222c36,subX,1.06,subZ,0.88,0.08,0.74);
        const m=RIG.meshOf(parts,RIG.matBody());m.castShadow=true;m.receiveShadow=true;g.add(m);
        const wall=new THREE.Mesh(
          RIG.boxG(4.1,1.48,0.14),
          makeSignMat('#101c28','#e02828','● ON AIR  12米大屏总控','海湾中央站直播信号中枢','切播键盘 · 严禁任何鼠类靠近')
        );
        wall.position.set(mx,2.08,mz-1.75);
        g.add(wall);
      }

      // 爆散特效粒子组（飞散的 K 线鼠臀纸 / 蛋糕香槟碎 / 头条传单）
      indoorFx=new THREE.Group();
      indoorFx.visible=false;
      const fxCol=siteKey==='hotel'?0xffdce4:siteKey==='mall'?0xffd24c:0xfff6dc;
      for(let i=0;i<22;i++){
        const bit=new THREE.Mesh(RIG.boxG(0.24,0.015,0.18),new THREE.MeshBasicMaterial({color:i%3?fxCol:0xff5a5a}));
        indoorFx.add(bit);
      }
      g.add(indoorFx);
      // 醒目地面朱红+金破坏目标脉冲光环，直接圈出二楼要砸的核心展台/蛋糕塔/总控台！
      const alreadyDone=(siteKey==='finance'&&financeDone)||(siteKey==='mall'&&mallDone)||(siteKey==='hotel'&&hotelDone)||(siteKey==='tower'&&towerDone);
      indoorRing=new THREE.Group();
      const ringA=new THREE.Mesh(new THREE.RingGeometry(1.15,1.38,32),new THREE.MeshBasicMaterial({color:0xff4433,transparent:true,opacity:0.78,side:THREE.DoubleSide,depthWrite:false}));
      ringA.rotation.x=-PI/2;ringA.position.y=0.05;
      const ringB=new THREE.Mesh(new THREE.RingGeometry(1.48,1.62,32),new THREE.MeshBasicMaterial({color:0xffcf40,transparent:true,opacity:0.62,side:THREE.DoubleSide,depthWrite:false}));
      ringB.rotation.x=-PI/2;ringB.position.y=0.055;
      indoorRing.add(ringA,ringB);
      indoorRing.position.set(mx,0,mz);
      indoorRing.visible=!alreadyDone;
      g.add(indoorRing);
      R3.add(g);
      indoorRoot=g;
    }

    // 生成真实统一 EventNPCs 室内角色 + 警卫 + 免费特种食物补给！
    if(siteKey==='finance'){
      const host=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'首席分析师',ai:'boss_lecture',x:mx*T,y:(mz-0.5)*T,ang:PI/2,seed:3301,idleLines:['看这根涨停线！潮湾保险零鼠患稳赚不赔！'],disruptLines:['复印机怎么喷出满屋鼠臀 K 线图！！快停机！！']});
      if(host)indoorActors.push(host);
      for(let i=0;i<4;i++){
        const n=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:i%2?'worker':'sales',ai:'seated_victim',seated:true,x:(mx-1.6+i*1.05)*T,y:(mz+1.3)*T,ang:-PI/2,seed:3310+i,idleLines:['买买买！满仓潮湾保险！'],disruptLines:['天哪鼠臀 K 线跌停了！！快抛售！！']});
        if(n)indoorActors.push(n);
      }
      const g1=spawnUnified(indoorOwner,{indoor:true,baseKind:'guard',look:'guard',name:'路演保安',ai:'story_guard',aggroR:11*T,x:(mx+2.1)*T,y:(mz+0.6)*T,ang:PI,seed:3320,disruptLines:['抓住那只大老鼠！！别让它碰复印机和路演屏！！']});
      if(g1)indoorGuards.push(g1);
      if(Array.isArray(G.foods)&&typeof makeFood==='function'){
        G.foods.push(makeFood('durian',(mx+1.2)*T,(mz+0.4)*T,0));
        G.foods.push(makeFood('chili',(subX+1.0)*T,subZ*T,0));
      }
    }else if(siteKey==='mall'){
      for(let i=0;i<4;i++){
        const n=spawnUnified(indoorOwner,{indoor:true,baseKind:'shopper',look:i%2?'shopper':'elder',ai:'queue_mob',x:(mx-1.6+i*1.05)*T,y:(mz+1.2)*T,ang:-PI/2,seed:3410+i,idleLines:['九千九买个防鼠黄金盒，真管用吗？'],disruptLines:['防鼠盒里都能钻出大老鼠？！退钱！！']});
        if(n)indoorActors.push(n);
      }
      for(let i=0;i<2;i++){
        const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'guard',look:'guard',name:'快闪展保安',ai:'story_guard',aggroR:12*T,x:(mx+(i?2.2:-2.2))*T,y:(mz+0.3)*T,ang:i?PI:0,seed:3420+i,disruptLines:['站住！！这盒值九千九！！']});
        if(gd)indoorGuards.push(gd);
      }
      if(Array.isArray(G.foods)&&typeof makeFood==='function'){
        G.foods.push(makeFood('banana',(mx-1.4)*T,(mz+0.4)*T,0));
        G.foods.push(makeFood('durian',(mx+1.4)*T,(mz+0.4)*T,0));
        G.foods.push(makeFood('soda',mx*T,(mz+1.9)*T,0));
      }
    }else if(siteKey==='hotel'){
      const groom=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'groom',name:'保险高管新郎',ai:'boss_lecture',x:(mx-0.5)*T,y:(mz-1.0)*T,ang:PI/2,seed:3501,idleLines:['感谢各位来宾！我司连续七年零鼠患，今日双喜临门！'],disruptLines:['我的三层婚礼蛋糕！！我的西装全糊了！！']});
      const bride=spawnUnified(indoorOwner,{indoor:true,baseKind:'walker',look:'bride',name:'新娘',ai:'queue_mob',x:(mx+0.6)*T,y:(mz-1.0)*T,ang:PI/2,seed:3502,idleLines:['亲爱的，你确定这里绝对没有老鼠吧？'],disruptLines:['啊！！大老鼠跳进蛋糕里了！！我不结了！！']});
      if(groom)indoorActors.push(groom);
      if(bride)indoorActors.push(bride);
      for(let i=0;i<4;i++){
        const n=spawnUnified(indoorOwner,{indoor:true,baseKind:'shopper',look:i%2?'shopper':'worker',ai:'seated_victim',seated:true,x:(mx-1.8+i*1.2)*T,y:(mz+1.3)*T,ang:-PI/2,seed:3510+i,idleLines:['这喜宴菜色不错，来点辣椒！'],disruptLines:['新郎一头栽进蛋糕塔里了！！快发同城群！！']});
        if(n)indoorActors.push(n);
      }
      if(Array.isArray(G.foods)&&typeof makeFood==='function'){
        G.foods.push(makeFood('chili',(mx+1.5)*T,(mz-0.2)*T,0));
        G.foods.push(makeFood('durian',(mx-1.5)*T,(mz-0.2)*T,0));
        G.foods.push(makeFood('cheese',mx*T,(mz+0.6)*T,0));
      }
    }else if(siteKey==='tower'){
      const dir=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'boss',name:'大屏总导播',ai:'boss_lecture',x:mx*T,y:(mz-1.2)*T,ang:PI/2,seed:3601,idleLines:['保持八十万广告全屏输出！绝不能切错信号！'],disruptLines:['谁按的切播键！！全城 12 米大屏全变成鼠臀特写了！！']});
      if(dir)indoorActors.push(dir);
      for(let i=0;i<3;i++){
        const n=spawnUnified(indoorOwner,{indoor:true,baseKind:'commuter',look:'reporter',ai:'photographer',x:(mx-1.6+i*1.6)*T,y:(mz+1.4)*T,ang:-PI/2,seed:3610+i,idleLines:['编辑部正在全网控评，保住八十万大屏！'],disruptLines:['导播台被一只大老鼠踩爆了！！股价直接腰斩！！']});
        if(n)indoorActors.push(n);
      }
      for(let i=0;i<2;i++){
        const gd=spawnUnified(indoorOwner,{indoor:true,baseKind:'guard',look:'guard',name:'导播厅保安',ai:'story_guard',aggroR:13*T,x:(mx+(i?2.1:-2.1))*T,y:(mz+0.2)*T,ang:i?PI:0,seed:3620+i,disruptLines:['拦住它！！千万别让它踩上大屏导播台！！']});
        if(gd)indoorGuards.push(gd);
      }
      if(Array.isArray(G.foods)&&typeof makeFood==='function'){
        G.foods.push(makeFood('banana',(subX+0.9)*T,subZ*T,0));
        G.foods.push(makeFood('durian',(mx+1.6)*T,(mz+1.1)*T,0));
      }
    }
  }

  function completeIndoorSite(siteKey,via='use'){
    if(!indoorState)return false;
    const x=indoorState.mainX*T,y=indoorState.mainZ*T;
    indoorFxAt=G.t||0;
    if(typeof burst==='function')burst(x,y,26,'#ffe46b',190);
    if(typeof AU!=='undefined'&&AU.now){
      AU.noise(AU.now(),0.24,1350,0.13,'lowpass');
      AU.tone(AU.now()+0.02,240,76,0.32,'triangle',0.10);
    }
    if(typeof C3!=='undefined'&&C3.kick)C3.kick(0.24,0.18);
    if(indoorOwner&&typeof EventNPCs!=='undefined')EventNPCs.disrupt(indoorOwner,via);
    for(const n of indoorActors){
      if(!n||n.dead)continue;
      n.seatMix=0;n.cameraman=true;n.flash=1;
    }
    for(const gd of indoorGuards){
      if(!gd||gd.dead)continue;
      if(gd.eventNpc)gd.eventNpc.ai='native';
      gd.state='slip';gd.slipT=2.0;
    }

    if(siteKey==='finance'&&!financeDone){
      financeDone=true;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
        PURSUIT.record('satire','ch3Finance',{at:{x:x/T,z:y/T},asset:{quote:[16800,'铁港大厦路演会遭复印机狂印百份鼠臀 K 线图']}});
      }
      if(typeof TideStory!=='undefined'&&TideStory.onAction)TideStory.onAction('copy',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='mall'&&!mallDone){
      mallDone=true;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
        PURSUIT.record('satire','ch3Mall',{at:{x:x/T,z:y/T},asset:{quote:[15400,'都会广场 ¥9,999 防鼠黄金盒快闪展当众翻车']}});
      }
      if(typeof TideStory!=='undefined'&&TideStory.onAction)TideStory.onAction('shopping',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='hotel'&&!hotelDone){
      hotelDone=true;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
        PURSUIT.record('satire','ch3Hotel',{at:{x:x/T,z:y/T},asset:{quote:[21000,'南湾酒店高管零鼠患庆功婚宴蛋糕塔当众崩塌']}});
      }
      if(typeof TideStory!=='undefined'&&TideStory.onAction)TideStory.onAction('wedding',x,y,0,{forcedWitness:true,camera:true});
    }else if(siteKey==='tower'&&!towerDone){
      towerDone=true;
      activeStage=4;
      if(typeof PURSUIT!=='undefined'&&PURSUIT.record){
        PURSUIT.record('satire','ch3Tower',{at:{x:x/T,z:y/T},asset:{quote:[28000,'中央广播塔 12 米大屏总控台遭劫持 · 八十万洗地广告秒变鼠臀特写']}});
      }
      if(typeof TideStory!=='undefined'&&TideStory.onAction){
        TideStory.onAction('liveHijack',x,y,0,{forcedWitness:true,camera:true});
        TideStory.onAction('insSignFlip',x,y,0,{forcedWitness:true,camera:true});
      }
      if(typeof UI3!=='undefined'&&UI3.toast){
        UI3.toast('八十万 12 米大屏全城翻车！！潮湾保险股价腰斩，已急聘专家团赶赴南边镜湖博物馆！','good',5.0);
      }
      return true;
    }

    if(activeStage<3&&indoorCount()>=2){
      activeStage=3;
      if(typeof UI3!=='undefined'&&UI3.toast){
        UI3.toast('CBD 彻底炸锅！现在去东边中央广播塔二楼劫持 12 米大屏导播总控台！','good',4.6);
      }
    }
    return true;
  }

  function triggerTowerCopier(){
    if(towerCopyDone||!indoorState||indoorState.siteKey!=='tower')return false;
    towerCopyDone=true;
    const x=indoorState.subX*T,y=indoorState.subZ*T;
    if(typeof burst==='function')burst(x,y,20,'#fff6dc',175);
    if(typeof AU!=='undefined'&&AU.now)AU.noise(AU.now(),0.18,1600,0.11,'bandpass');
    for(const gd of indoorGuards){
      if(!gd||gd.dead)continue;
      gd.state='slip';gd.slipT=2.4;
      gd.bubble={txt:'哎哟满天飞的鼠臀头条糊眼睛了！！',life:3.2,max:3.2};
    }
    if(typeof UI3!=='undefined'&&UI3.toast){
      UI3.toast('复印机喷出满屋鼠臀头条糊晕了保安！趁现在冲上 12 米大屏导播总控台！','good',3.8);
    }
    return true;
  }

  // ==================== [E] 交互分发 ====================
  function offer(){
    if(typeof G==='undefined'||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(activeStage<=0||activeStage>=4)return null;

    if(G.inBuilding&&indoorState&&indoorState.level>=1){
      const k=indoorState.siteKey;
      const mx=indoorState.mainX*T,mz=indoorState.mainZ*T,dm=Math.hypot(rat.x-mx,rat.y-mz);
      const sx=indoorState.subX*T,sz=indoorState.subZ*T,ds=Math.hypot(rat.x-sx,rat.y-sz);
      if(k==='finance'&&!financeDone){
        if(ds<=3.0*T)return {kind:'ch3Finance',label:'踩爆复印机 · 狂印百份鼠臀 K 线图',name:'金融部复印机',x:sx,y:sz,d:ds,anchor:{x:indoorState.subX,z:indoorState.subZ,base:indoorState.baseY+0.9,r:0.7,h:0.5}};
        if(dm<=3.2*T)return {kind:'ch3Finance',label:'冲上路演台 · 搅翻涨停 PPT',name:'投资者路演台',x:mx,y:mz,d:dm,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+0.9,r:0.8,h:0.5}};
      }
      if(k==='mall'&&!mallDone&&dm<=3.4*T){
        return {kind:'ch3Mall',label:'掀翻 ¥9,999 黄金防鼠盒展台',name:'奢华防鼠快闪展',x:mx,y:mz,d:dm,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.0,r:0.9,h:0.5}};
      }
      if(k==='hotel'&&!hotelDone&&dm<=3.4*T){
        return {kind:'ch3Hotel',label:'扑倒三层婚礼蛋糕与香槟塔',name:'庆功婚宴蛋糕塔',x:mx,y:mz,d:dm,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.1,r:0.9,h:0.6}};
      }
      if(k==='tower'&&!towerDone){
        if(!towerCopyDone&&ds<=3.0*T){
          return {kind:'ch3TowerCopy',label:'踩爆编辑部复印机 · 糊晕值班保安',name:'编辑部复印机',x:sx,y:sz,d:ds,anchor:{x:indoorState.subX,z:indoorState.subZ,base:indoorState.baseY+0.9,r:0.7,h:0.5}};
        }
        if(dm<=3.4*T){
          return {kind:'ch3Tower',label:'踩下切播红键 · 劫持 12 米大屏直播！',name:'12米大屏导播总控台',x:mx,y:mz,d:dm,anchor:{x:indoorState.mainX,z:indoorState.mainZ,base:indoorState.baseY+1.0,r:0.9,h:0.5}};
        }
      }
      return null;
    }

    if(!G.inBuilding&&G.floor===0&&plazaBuilt&&!ribbonDone){
      const px=PLAZA.x*T,pz=PLAZA.z*T,d=Math.hypot(rat.x-px,rat.y-pz);
      if(d<=3.4*T){
        return {kind:'ch3Ribbon',label:'冲断八十万大屏剪彩红绸',name:'大屏剪彩台',x:px,y:pz,d,anchor:{x:PLAZA.x,z:PLAZA.z,base:1.0,r:0.9,h:0.6}};
      }
    }
    return null;
  }

  function use(target){
    if(!target)return false;
    if(target.kind==='ch3Ribbon')return triggerPlazaRibbon('use');
    if(target.kind==='ch3Finance')return completeIndoorSite('finance','use');
    if(target.kind==='ch3Mall')return completeIndoorSite('mall','use');
    if(target.kind==='ch3Hotel')return completeIndoorSite('hotel','use');
    if(target.kind==='ch3TowerCopy')return triggerTowerCopier();
    if(target.kind==='ch3Tower')return completeIndoorSite('tower','use');
    return false;
  }

  function nextUnfinishedSite(){
    if(activeStage===1)return {x:PLAZA.x,z:PLAZA.z,y:3.6,label:'破坏：12米大屏剪彩台',destroy:true,site:null};
    if(activeStage===3&&!towerDone)return {x:SITES.tower.entX,z:SITES.tower.entZ,y:2.9,label:SITES.tower.short,destroy:true,site:SITES.tower};
    if(activeStage===2){
      const rx=typeof rat!=='undefined'?rat.x/T:PLAZA.x;
      const rz=typeof rat!=='undefined'?rat.y/T:PLAZA.z;
      const cands=[];
      if(!financeDone)cands.push(SITES.finance);
      if(!mallDone)cands.push(SITES.mall);
      if(!hotelDone)cands.push(SITES.hotel);
      if(cands.length){
        cands.sort((a,b)=>Math.hypot(a.entX-rx,a.entZ-rz)-Math.hypot(b.entX-rx,b.entZ-rz));
        const pick=cands[0];
        return {x:pick.entX,z:pick.entZ,y:2.9,label:pick.short,destroy:true,site:pick};
      }
      return {x:SITES.tower.entX,z:SITES.tower.entZ,y:2.9,label:SITES.tower.short,destroy:true,site:SITES.tower};
    }
    return null;
  }

  function currentSpot(){
    if(activeStage<=0||activeStage>=4)return null;
    const t=nextUnfinishedSite();
    return t?[t.x,t.z,t.label]:null;
  }

  function activeMarker(){
    if(typeof G==='undefined'||!G.running||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return null;
    if(activeStage<=0||activeStage>=4)return null;
    if(G.inBuilding&&indoorState){
      const k=indoorState.siteKey;
      const done=(k==='finance'&&financeDone)||(k==='mall'&&mallDone)||(k==='hotel'&&hotelDone)||(k==='tower'&&towerDone);
      if(done)return null;
      if(indoorState.level===0)return {x:indoorState.mainX,z:indoorState.mainZ,y:1.8,label:`乘电梯上二楼 · 破坏${SITES[k].obj}`};
      if(k==='tower'&&!towerCopyDone){
        const dSub=Math.hypot(indoorState.subX-rat.x/T,indoorState.subZ-rat.y/T);
        const dMain=Math.hypot(indoorState.mainX-rat.x/T,indoorState.mainZ-rat.y/T);
        if(dSub<=dMain+2.5)return {x:indoorState.subX,z:indoorState.subZ,y:2.0,label:'破坏：编辑部复印机（糊晕保安）',destroy:true};
      }
      if(k==='finance'){
        const dSub=Math.hypot(indoorState.subX-rat.x/T,indoorState.subZ-rat.y/T);
        const dMain=Math.hypot(indoorState.mainX-rat.x/T,indoorState.mainZ-rat.y/T);
        if(dSub<dMain)return {x:indoorState.subX,z:indoorState.subZ,y:2.0,label:'破坏：金融部复印机',destroy:true};
      }
      const lbl=k==='finance'?'破坏：投资者路演台':k==='mall'?'破坏：¥9,999 黄金防鼠盒展台':k==='hotel'?'破坏：三层婚礼蛋糕香槟塔':'破坏：12米大屏导播总控台';
      return {x:indoorState.mainX,z:indoorState.mainZ,y:2.3,label:lbl,destroy:true};
    }
    const inRail=typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active();
    const t=nextUnfinishedSite();
    // 一进地铁，任务标点立刻切到海湾新城接下来要破坏的建筑/目标（不再指向刚进来的骑楼站！）
    if(inRail){
      metroEntered=true;
      return t?{...t,maxDist:9999}:null;
    }
    if(G.inBuilding||G.floor!==0)return null;
    const rx=rat.x/T,rz=rat.y/T;
    // 海湾新城 CBD 几栋核心写字楼间距 70~120m，放宽同片区可视半径至 185m 确保出门不丢标点（离开 CBD 仍自动隐藏）
    const maxR=185;
    if(t&&Math.hypot(t.x-rx,t.z-rz)<=maxR)return {...t,maxDist:maxR};
    // 还没进地铁前，在骑楼片区给出「骑楼站（蓝线 → 海湾中央站）」入口标点；进过地铁后改指 CBD 目标建筑
    const postCinema=typeof Chapter2Arcade!=='undefined'&&(Chapter2Arcade.cinDone||Chapter2Arcade.movieSeen);
    if(activeStage===1&&postCinema&&!metroEntered&&Math.hypot(ARCADE_ST.x-rx,ARCADE_ST.z-rz)<=185){
      return {x:ARCADE_ST.x,z:ARCADE_ST.z,y:2.9,label:'骑楼站（蓝线 → 海湾中央站）',maxDist:185};
    }
    return null;
  }

  function tutorialPrompt(){
    if(typeof G==='undefined'||!G.running||G.over||G.inHole||G.inPipe||typeof rat==='undefined')return '';
    if(activeStage<=0||activeStage>=4)return '';
    if(typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active()){
      if(activeStage===1)return '蓝线「中央线」行驶中 · 到海湾中央站下车出站，直奔北侧 12 米大屏八十万剪彩台！';
      return '';
    }
    if(G.inBuilding&&indoorState){
      const k=indoorState.siteKey;
      const done=(k==='finance'&&financeDone)||(k==='mall'&&mallDone)||(k==='hotel'&&hotelDone)||(k==='tower'&&towerDone);
      if(done){
        if(activeStage===2){
          const rem=2-indoorCount();
          const nxt=nextUnfinishedSite();
          return `${SITES[k].name}已破坏！离开大楼，还差 ${rem} 处 → 去【${nxt?.site?nxt.site.name+nxt.site.door:'下一处 CBD 目标'}】二楼继续破坏！`;
        }
        if(activeStage===3)return `${SITES[k].name}已破坏！离开大楼 → 去【中央广播塔东门】上二楼劫持 12 米大屏总控台！`;
        return '';
      }
      if(indoorState.level===0)return `${SITES[k].name}大堂 · 跟着标点乘电梯上二楼，去破坏【${SITES[k].obj}】！`;
      if(k==='finance'&&!financeDone)return '铁港大厦 F2 ·踩复印机或冲路演台（按 E 或拉屎破坏）！';
      if(k==='mall'&&!mallDone)return '都会广场 F2 · 跟着红金准星掀翻【¥9,999 黄金防鼠盒展台】（按 E 或拉屎破坏）！';
      if(k==='hotel'&&!hotelDone)return '南湾酒店 F2 · 跟着红金准星扑倒【三层婚礼蛋糕与香槟塔】（按 E 或拉屎破坏）！';
      if(k==='tower'&&!towerDone){
        if(!towerCopyDone)return '中央广播塔 F2 · 先按 E 踩复印机糊晕保安，再冲向红金准星劫持 12 米大屏总控台！';
        return '保安被糊晕了！冲向红金准星【12米大屏导播总控台】，按 E 或拉屎劫持全城直播！';
      }
      return '';
    }
    if(G.inBuilding||G.floor!==0)return '';
    const rx=rat.x/T,rz=rat.y/T;
    const t=nextUnfinishedSite();
    const dTarget=t?Math.hypot(t.x-rx,t.z-rz):9999;
    if(t&&dTarget<=185){
      const dirTxt=typeof TideStory!=='undefined'&&TideStory.dirPhrase?TideStory.dirPhrase(t.x,t.z):'前方';
      const distTxt=Math.max(1,Math.round(dTarget))+'m';
      if(activeStage===1){
        return dTarget<=35
          ?'12 米大屏下正办八十万剪彩礼 · 跟着红金准星按 E 冲断红绸或空投搅翻现场！'
          :`${dirTxt} ${distTxt} · 直奔【12米大屏剪彩台】，按 E 冲断红绸破坏剪彩！`;
      }
      if(activeStage===2){
        const rem=Math.max(1,2-indoorCount());
        const sn=t.site?`${t.site.name}${t.site.door}`:t.label;
        const ob=t.site?t.site.obj:'目标展台';
        return `CBD 破坏进度 ${indoorCount()}/2（还差 ${rem} 处）· ${dirTxt} ${distTxt} 进【${sn}】上二楼破坏${ob}！`;
      }
      if(activeStage===3){
        return `CBD 彻底炸锅！${dirTxt} ${distTxt} 进【中央广播塔东门】上二楼，劫持 12 米大屏导播总控台！`;
      }
    }
    // 刚在星光影城看完电影/投出巨鼠剪影出门后，立刻在 HUD 提示接下来的 CBD 任务与蓝线乘车路线！
    const postCinema=typeof Chapter2Arcade!=='undefined'&&(Chapter2Arcade.cinDone||Chapter2Arcade.movieSeen);
    if(activeStage===1&&postCinema){
      const dSt=Math.hypot(ARCADE_ST.x-rx,ARCADE_ST.z-rz);
      const dCin=Math.hypot(CINEMA_OUT.x-rx,CINEMA_OUT.z-rz);
      if(dSt<=55)return '前面就是骑楼站！进站乘蓝线「中央线」两站直达海湾中央站，砸掉 12 米大屏八十万剪彩！';
      if(dCin<=220||dSt<=220)return '接下来：去骑楼站乘蓝线「中央线」两站直达海湾中央站，砸掉 12 米大屏八十万剪彩！（按 J 可锁定标记）';
    }
    return '';
  }

  function checkPoopTriggerAt(px,pz,rad,cb){
    if(!Array.isArray(G.poops))return false;
    for(const p of G.poops){
      if(!p||!p.fromRat)continue;
      if(Math.hypot(p.x-px,p.y-pz)<rad){cb();return true;}
    }
    return false;
  }

  function update(dt){
    if(typeof G==='undefined'||!G.running||G.over)return;
    if(runOwner!==G.pursuit){
      reset();
      return;
    }

    // 严格因果解锁：完成星光影城首映或进入第 3 章后立刻无延迟启动 CBD 5 幕主线（绝不出现 11 秒 HUD 空白！）
    if(activeStage===0){
      const ch2Done=typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.cinDone;
      const ch3Ready=ch2Done||(typeof TideStory!=='undefined'&&(TideStory.chapter>=3||TideStory.state?.facts?.cbdAdBought));
      if(ch3Ready&&!(typeof TideStory!=='undefined'&&TideStory.state?.ch3AdFlipped)){
        activeStage=1;
      }else{
        return;
      }
    }
    if(activeStage>=4)return;

    const now=G.t||0;
    // 1. 室外 12 米大屏剪彩舞台（靠近 120 格即构建）
    if(!G.inBuilding&&G.floor===0&&typeof rat!=='undefined'){
      if(!plazaBuilt&&Math.hypot(rat.x/T-PLAZA.x,rat.y/T-PLAZA.z)<125)ensurePlazaScene();
      if(plazaRoot)plazaRoot.visible=true;
      if(plazaLed)plazaLed.visible=Math.sin(now*8)>0;
      if(plazaRibbon&&ribbonDone){
        const u=Math.min(1,(now-ribbonDoneAt)/0.35);
        plazaRibbon.scale.y=Math.max(0.05,1-u);
        plazaRibbon.position.y=-u*0.85;
        plazaRibbon.visible=u<0.95;
      }
      if(plazaBuilt&&!ribbonDone){
        checkPoopTriggerAt(PLAZA.x*T,PLAZA.z*T,3.2*T,()=>triggerPlazaRibbon('poop'));
      }
    }else if(plazaRoot){
      plazaRoot.visible=false;
    }

    // 2. 四栋真实 CBD 室内大楼动态接管（F1 接待引导 / F2 高能实景玩法）
    if(G.inBuilding){
      const b=G.inBuilding.building,lv=G.inBuilding.level||0;
      const sk=siteKeyOfBuilding(b);
      if(sk&&(activeStage>=2||(sk==='tower'&&activeStage>=3))){
        const key=b.id+':'+lv;
        if(indoorKey!==key){
          cleanupIndoor();
          const cur=typeof CITYGAME!=='undefined'&&CITYGAME.current?CITYGAME.current():null;
          const plan=cur?.plan||(typeof CI3!=='undefined'&&CI3.plan?CI3.plan(b,lv):null);
          if(plan){
            indoorKey=key;
            if(lv===0)buildIndoorLobby(sk,b,plan);
            else buildIndoorF2(sk,b,plan);
          }
        }
        // 在 F2 主场景直接拉屎/特种屎同样触发高能收尾！
        if(indoorState&&indoorState.level>=1){
          const mx=indoorState.mainX*T,mz=indoorState.mainZ*T;
          if(sk==='finance'&&!financeDone)checkPoopTriggerAt(mx,mz,3.2*T,()=>completeIndoorSite('finance','poop'));
          else if(sk==='mall'&&!mallDone)checkPoopTriggerAt(mx,mz,3.2*T,()=>completeIndoorSite('mall','poop'));
          else if(sk==='hotel'&&!hotelDone)checkPoopTriggerAt(mx,mz,3.4*T,()=>completeIndoorSite('hotel','poop'));
          else if(sk==='tower'&&!towerDone)checkPoopTriggerAt(mx,mz,3.0*T,()=>completeIndoorSite('tower','poop'));
        }
        if(indoorRing&&indoorState){
          const skNow=indoorState.siteKey;
          const isDoneNow=(skNow==='finance'&&financeDone)||(skNow==='mall'&&mallDone)||(skNow==='hotel'&&hotelDone)||(skNow==='tower'&&towerDone);
          indoorRing.visible=!isDoneNow;
          if(indoorRing.visible){
            const sPulse=1+Math.sin(now*5.2)*0.09;
            indoorRing.scale.set(sPulse,1,sPulse);
          }
        }
        if(indoorFx&&indoorFxAt>0){
          const age=now-indoorFxAt;
          indoorFx.visible=age>=0&&age<3.5;
          if(indoorFx.visible&&indoorState){
            const u=age/3.5;
            indoorFx.children.forEach((p,i)=>{
              const a=i*0.32;
              const r=0.4+u*(3.0+(i%4)*0.6);
              const h=1.1+Math.sin(Math.min(1,u*1.3)*PI)*(1.6+(i%3)*0.3)-u*1.1;
              p.position.set(indoorState.mainX+Math.cos(a)*r,Math.max(0.08,h),indoorState.mainZ+Math.sin(a)*r);
              p.rotation.set(age*4+i,age*3,age*5);
            });
          }
        }
      }else if(indoorKey){
        cleanupIndoor();
      }
    }else if(indoorKey){
      cleanupIndoor();
    }
  }

  return {
    reset,update,offer,use,tutorialPrompt,activeMarker,currentSpot,
    PLAZA,SITES,
    get stage(){return activeStage;},
    get plazaBuilt(){return plazaBuilt;},
    get ribbonDone(){return ribbonDone;},
    get financeDone(){return financeDone;},
    get mallDone(){return mallDone;},
    get hotelDone(){return hotelDone;},
    get towerDone(){return towerDone;},
    get indoorCount(){return indoorCount();},
    get indoorState(){return indoorState;}
  };
})();
