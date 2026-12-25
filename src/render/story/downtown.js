const DowntownStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter({stripe:18,header:62,ink:'#fff9e8',accent:'#ffd65a',baseline:416});
  const PI=Math.PI;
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
    const board=new THREE.Mesh(RIG.boxG(4.1,1.35,0.16),boardMat);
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
      const scr=new THREE.Mesh(
        RIG.boxG(3.8,1.75,0.12),
        makeSignMat('#102838','#1f8a5b','潮湾保险 · 投资者路演','股价涨停 零鼠患奇迹','分析师：绝对不会跌停')
      );
      scr.position.set(0,1.75,-1.75);
      main.add(scr);
    }else if(siteKey==='mall'){
      // 3-3 都会广场 F2：红金奢华防鼠盒快闪展 + 3 座发光黄金展示柱
      box(0x8e1e2b,0,0.015,0,4.8,0.025,4.2);
      for(const [ox,oz] of [[-1.5,-0.5],[0,-0.8],[1.5,-0.5]]){
        box(0xf4ead2,ox,0.48,oz,0.68,0.96,0.68);
        box(0xffcb38,ox,1.12,oz,0.42,0.30,0.42); // 黄金防鼠盒展品
      }
      main.add(RIG.meshOf(parts,RIG.matBody()));
      const arch=new THREE.Mesh(
        RIG.boxG(3.9,1.32,0.14),
        makeSignMat('#2e1a24','#d93030','潮湾奢侈防鼠快闪展','黄金防鼠盒 ¥9,999','限量发售 · 假一赔零')
      );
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
      const arch=new THREE.Mesh(
        RIG.boxG(3.9,1.32,0.14),
        makeSignMat('#4f1a24','#c93048','南湾酒店 · 庆功婚宴','高管大喜 & 零鼠患庆典','百年好合 · 永久零赔付')
      );
      arch.position.set(0,2.22,-1.75);
      main.add(arch);
    }else if(siteKey==='tower'){
      // 3-5 中央广播塔 F2：12米大屏直播导播总控台 + 副目标新闻复印机！
      box(0x1b2430,0,0.015,0,4.8,0.025,4.0);
      box(0x202b38,0,0.48,-0.6,2.8,0.92,0.92);          // 弧形导播主控台
      box(0x3a4858,0,1.00,-0.6,2.5,0.12,0.62);          // 切换键盘矩阵
      box(0xff3838,-0.6,1.08,-0.6,0.24,0.08,0.18);     // 红色主切播大按钮
      main.add(RIG.meshOf(parts,RIG.matBody()));
      const wall=new THREE.Mesh(
        RIG.boxG(4.1,1.48,0.14),
        makeSignMat('#101c28','#e02828','● ON AIR  12米大屏总控','海湾中央站直播信号中枢','切播键盘 · 严禁任何鼠类靠近')
      );
      wall.position.set(0,2.08,-1.75);
      main.add(wall);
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
    // 醒目地面朱红+金破坏目标脉冲光环，直接圈出二楼要砸的核心展台/蛋糕塔/总控台！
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
