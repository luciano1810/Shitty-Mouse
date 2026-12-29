const DowntownStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter({stripe:18,header:62,ink:'#fff9e8',accent:'#ffd65a',baseline:416});
  const PI=Math.PI;
  const gold=0xf6b638,edge=0xffe596,bronze=0x9e5020,wine=0x671628,ink=0x291d27;
  // 立柱和保险盒共用一套分级网格。低视角首先看到的是台座正面的禁鼠章。
  function goldCase({part,box,rod,lod}){
    const n=[32,16,10][lod];
    const disc=(c,x,y,z,r,h)=>part(new THREE.CylinderGeometry(r,r,h,n),c,x,y,z,'metal',PI/2);
    const rim=(c,y,z,r,t)=>part(RIG.torusG(r,t,lod?4:7,n),c,0,y,z,'metal');
    box(ink,0,.077,0,.68,.102,.68,'metal');
    box(gold,0,.134,0,.65,.034,.65,'metal');
    box(0xffedc9,0,.497,0,.58,.708,.58,'ceramic');
    box(wine,0,.49,.29,.354,.692,.016,'gloss');
    box(bronze,0,.853,0,.63,.06,.63,'metal');
    box(edge,0,.887,0,.667,.023,.667,'metal');
    box(wine,0,.926,0,.676,.066,.676,'cloth');
    for(const s of [-1,1]){
      box(gold,s*.179,.492,.299,.014,.69,.012,'metal');
      if(lod<2)for(const k of [-1,1])
        box(gold,s*.274,.494,k*.274,.044,.698,.044,'metal');
    }
    disc(gold,0,.515,.306,.157,.022);
    disc(0xfff0cb,0,.515,.321,.14,.012);
    if(lod<2){
      rim(0xc52423,.515,.33,.125,.012);
      // 尖鼻、圆耳与弯尾，压在红色斜杠后面。
      part(RIG.sphG(1,12,7).clone().scale(.065,.042,.009),ink,.009,.504,.329);
      part(RIG.coneG(.035,.066,10).clone().scale(1,1,.22),ink,-.06,.503,.33,'matte',0,0,PI/2);
      disc(ink,-.039,.548,.336,.026,.012);
      part(FORM3.tube([[.061,.493],[.09,.48],[.101,.512],[.078,.551],[.09,.569]]
        .map(([x,y])=>new THREE.Vector3(x,y,.332)),.006,6),ink,0,0,0);
      rod(0xd42024,.012,[-.088,.603,.345],[.088,.427,.345]);
      if(!lod)for(const y of [.246,.784])box(edge,0,y,.307,.045,.045,.008,'metal',0,0,PI/4);
    }

    // 箱身、包边、密封缝和收肩箱盖分层，前锁和背铰链都跨过盖缝。
    box(bronze,0,.978,0,.478,.04,.363,'metal');
    box(gold,0,1.087,0,.49,.2,.37,'metal');
    box(ink,0,1.19,0,.488,.015,.368,'rubber');
    box(edge,0,1.205,0,.506,.023,.38,'metal');
    part(FORM3.loft('y',[[1.214,.25,.187],[1.24,.25,.187],[1.278,.222,.16],[1.286,.204,.144]],n,.25),gold,0,0,0,'metal');
    for(const s of [-1,1]){
      const x=s*.16;
      box(bronze,x,1.178,.188,.054,.105,.019,'metal');
      box(edge,x,1.181,.2,.039,.08,.013,'metal');
      box(bronze,s*.098,1.297,0,.05,.026,.06,'metal');
      if(lod===2)continue;
      box(edge,x,1.188,-.189,.093,.032,.029,'metal');
      box(wine,x,1.181,.209,.021,.025,.009,'gloss');
      for(const k of [-1,1])box(edge,s*.225,1.084,k*.166,.045,.182,.044,'metal');
      if(!lod){
        for(const k of [-1,1])disc(bronze,x,1.181+k*.028,.208,.005,.006);
        box(bronze,s*.245,1.093,0,.012,.114,.218,'metal');
        box(gold,s*.252,1.093,0,.008,.096,.201,'metal');
        for(let i=-2;i<=2;i++)box(edge,s*.257,1.093,.032*i,.005,.068,.009,'metal');
      }
    }
    part(FORM3.tube([[-.098,1.303],[-.093,1.34],[-.072,1.351],[.072,1.351],[.093,1.34],[.098,1.303]]
      .map(([x,y])=>new THREE.Vector3(x,y,0)),.014,8),wine,0,0,0,'gloss');
    disc(bronze,0,1.107,.19,.082,.025);
    disc(wine,0,1.107,.206,.069,.014);
    if(lod<2){
      rim(edge,1.107,.213,.066,.006);
      if(!lod)for(let i=0;i<12;i++){
        const a=i*PI/6;
        box(edge,.053*Math.sin(a),1.107+.053*Math.cos(a),.215,.004,.011,.005,'metal',0,0,-a);
      }
    }
    disc(edge,0,1.107,.22,.039,.022);
    disc(ink,0,1.115,.233,.012,.006);
    box(ink,0,1.1,.233,.013,.026,.006);
  }

  function plaza({x:px,z:pz},gy){
    const g=new THREE.Group();
    g.name='story:ch3_jumbotron_ceremony';
    g.position.set(px,gy,pz);
    const {parts,box,cyl}=RIG.partList(10);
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
    g.add(m);

    // 自发光高清中文龙门牌：《八十万大屏剪彩盛典》
    const boardMat=makeSignMat('#163d59','#d93030','潮湾保险 · 八十万大屏剪彩','零拒赔守护每寸安宁','铁港路演 · 都会展台 · 南湾婚宴同步开启');
    const board=StoryProps.board(4.1,1.35,0.16,boardMat);
    board.position.set(0,2.52,-1.25);
    g.add(board);

    // 绷紧的大红绸带 + 巨型金红花球（触发后瞬间扯断飞散！）
    const rParts=[];
    RIG.addPart(rParts,RIG.boxG(3.6,0.16,0.04),0xe62929,0,1.02,0.45);
    for(const sx of [-0.9,0,0.9])RIG.addPart(rParts,RIG.sphG(0.18,8,6),0xffcb38,sx,1.02,0.46);
    const plazaRibbon=RIG.meshOf(rParts,RIG.matBody());
    g.add(plazaRibbon);

    const plazaLed=new THREE.Mesh(RIG.sphG(0.20,10,8),new THREE.MeshBasicMaterial({color:0xff3b30}));
    plazaLed.position.set(0,3.42,-1.25);
    g.add(plazaLed);

    R3.add(g);
    return {root:g,ribbon:plazaRibbon,led:plazaLed};
  }
  function room({siteKey,baseY,mainX:mx,mainZ:mz,subX,subZ},site,alreadyDone){
    const g=new THREE.Group(),view={root:g};
    g.name='story:ch3_indoor_'+siteKey;
    g.position.set(mx,baseY,mz);
    const {parts,box,cyl}=RIG.partList(10);

    const main=view.main=new THREE.Group();
    g.add(main);
    if(siteKey==='finance'){
      // 3-2 铁港大厦 F2：红蓝金融路演台 + 巨型发光股价 PPT 幕布 + 可狂印鼠臀 K 线图的复印机！
      box(0x163d59,0,0.015,0,4.6,0.025,3.8);
      box(0x283645,0,0.50,-1.2,1.6,0.96,0.68); // 路演讲台
      main.add(RIG.meshOf(parts,RIG.matBody()));
      const scr=StoryProps.board(3.8,1.75,0.12,makeSignMat('#102838','#1f8a5b','潮湾保险 · 投资者路演','股价涨停 零鼠患奇迹','分析师：绝对不会跌停'));
      scr.position.set(0,1.75,-1.75);
      main.add(scr);
    }else if(siteKey==='mall'){
      // 碰撞与碎片采样只用展台和箱体轮廓，扣件不参与寻路。
      const display=StoryProps.fixture(goldCase);
      display.name='story:gold-case';
      for(const [ox,oz] of [[-1.5,-0.5],[0,-0.8],[1.5,-0.5]]){
        box(0xf4ead2,ox,0.48,oz,0.68,0.96,0.68);
        box(gold,ox,1.123,oz,.50,.326,.38);
        const stand=ox?display.clone():display;
        stand.position.set(ox,0,oz);
        main.add(stand);
      }
      main.add(StoryProps.fixture(({box})=>{
        box(0x8e1e2b,0,.015,0,4.8,.025,4.2,'cloth');
        for(const s of [-1,1]){
          box(gold,s*2.31,.029,0,.026,.003,4.05,'metal');
          box(gold,0,.029,s*2.01,4.61,.003,.026,'metal');
          box(bronze,s*1.81,.79,-1.85,.062,1.53,.062,'metal');
          box(gold,s*1.81,.069,-1.85,.29,.081,.32,'metal');
          box(edge,s*1.81,.842,-1.814,.018,1.31,.012,'metal');
        }
      }));
      const arch=StoryProps.board(3.9,1.32,0.14,makeSignMat('#2e1a24','#d93030','潮湾奢侈防鼠快闪展','黄金防鼠盒 ¥9,999','限量发售 · 假一赔零'));
      arch.position.set(0,2.15,-1.85);
      main.add(arch);
    }else if(siteKey==='hotel'){
      // 3-4 南湾酒店 F2：豪华三层婚礼蛋糕塔 + 香槟金字塔 + 喜宴拱门
      box(0xa62632,0,0.015,0,4.8,0.025,4.0);
      box(0xfff5e4,0,0.42,-0.4,2.2,0.82,1.15);          // 宴会主桌
      cyl(0xfff8eb,-0.35,1.02,-0.4,0.52,0.36);         // 蛋糕底层
      cyl(0xffdce4,-0.35,1.34,-0.4,0.36,0.30);         // 蛋糕中层
      cyl(0xfff8eb,-0.35,1.60,-0.4,0.22,0.24);         // 蛋糕顶层
      cyl(0xffd24c,0.55,1.02,-0.4,0.34,0.42);         // 香槟塔底座
      cyl(0xfff2a6,0.55,1.36,-0.4,0.20,0.32);         // 香槟塔顶
      main.add(RIG.meshOf(parts,RIG.matBody()));
      const arch=StoryProps.board(3.9,1.32,0.14,makeSignMat('#4f1a24','#c93048','南湾酒店 · 庆功婚宴','高管大喜 & 零鼠患庆典','百年好合 · 永久零赔付'));
      arch.position.set(0,2.22,-1.75);
      main.add(arch);
    }

    if(site.copier){
      const copy=view.copyParts=[];
      RIG.addPart(copy,RIG.boxG(.96,1.02,.82),0xdbe3ea,0,.52,0);
      RIG.addPart(copy,RIG.boxG(.88,.08,.74),0x222c36,0,1.06,0);
      if(siteKey==='finance')RIG.addPart(copy,RIG.boxG(.12,.05,.1),0x56d892,.34,1.09,.25);
      view.copier=RIG.meshOf(copy,RIG.matBody());
      view.copier.position.set(subX-mx,0,subZ-mz);
      g.add(view.copier);
    }

    // 爆散特效粒子组（飞散的 K 线鼠臀纸 / 蛋糕香槟碎 / 头条传单）
    const fxCol=siteKey==='hotel'?0xffdce4:siteKey==='mall'?0xffd24c:0xfff6dc;
    view.fx=StoryProps.fragments(g,22,.24,.015,.18,i=>i%3?fxCol:0xff5a5a);
    // 醒目地面朱红+金破坏目标脉冲光环，直接圈出二楼要砸的核心展台/蛋糕塔！
    view.ring=new THREE.Group();
    const ringA=new THREE.Mesh(new THREE.RingGeometry(1.15,1.38,32),new THREE.MeshBasicMaterial({color:0xff4433,transparent:true,opacity:0.78,side:THREE.DoubleSide,depthWrite:false}));
    ringA.rotation.x=-PI/2;ringA.position.y=0.05;
    const ringB=new THREE.Mesh(new THREE.RingGeometry(1.48,1.62,32),new THREE.MeshBasicMaterial({color:0xffcf40,transparent:true,opacity:0.62,side:THREE.DoubleSide,depthWrite:false}));
    ringB.rotation.x=-PI/2;ringB.position.y=0.055;
    view.ring.add(ringA,ringB);
    view.ring.visible=!alreadyDone;
    g.add(view.ring);
    view.parts=parts;
    R3.add(g);
    return view;
  }
  function mark({ring,state},done,now){
    if(!state.mainReady)ring.position.set(state.subX-state.mainX,0,state.subZ-state.mainZ);
    ring.visible=!done;
    if(ring.visible){
      const pulse=1+Math.sin(now*5.2)*.09;
      ring.scale.set(pulse,1,pulse);
    }
  }

  return {plaza, room, mark};
})();
