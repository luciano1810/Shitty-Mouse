const OldTownStage = (() => {
  'use strict';
  function booth(spot,gy,beforeBreak){
    const g=new THREE.Group();
    g.name='story:opening_booth';
    g.position.set(spot.x,gy,spot.z);

    const {parts,box,cyl}=RIG.partList();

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
    const fx=spot.foodX-spot.x,fz=spot.foodZ-spot.z;
    const baseMesh=RIG.meshOf(parts,RIG.matBody());
    baseMesh.name='story:opening_pr_table';
    g.add(baseMesh);

    const {parts:sParts,box:sBox,cyl:sCyl}=RIG.partList();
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
    g.add(steamerMesh);
    g.updateMatrixWorld(true);
    CITYPARTS.registerGroup(baseMesh,{type:'booth',scope:'street',beforeBreak});
    CITYPARTS.registerGroup(steamerMesh,{type:'foodStall',scope:'street'});

    // 3. 独立可扑倒的「七年零鼠患」A字立牌（被扑翻时会真的向前拍倒在地上！）
    const {parts:bParts,box:bBox}=RIG.partList();
    bBox(0x163d59,0,0.68,0,0.88,1.24,0.07,0.12);
    bBox(0xf7edd5,0,0.70,-0.04,0.78,1.06,0.03,0.12);
    bBox(0xc93b3b,0,0.98,-0.05,0.72,0.22,0.03,0.12); // 顶部醒目红条「零鼠患」
    bBox(0xd99b38,0,0.52,-0.05,0.66,0.12,0.03,0.12);
    bBox(0x163d59,0,0.64,0.22,0.84,1.18,0.05,-0.16); // 后支架
    const boardMesh=RIG.meshOf(bParts,RIG.matBody());
    boardMesh.position.set(-1.12,0,0.04);
    g.add(boardMesh);

    // 4. 扑翻时漫天飞散的传单碎片
    const flyersGroup=StoryProps.fragments(g,10,.20,.005,.15,()=>0xfff6de,THREE.MeshLambertMaterial);

    // 5. 早点蒸笼顶部轻柔白汽（克制写实，纯生活气息）
    const steamGroup=new THREE.Group();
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
    return {root:g,boardMesh,flyersGroup,steamGroup};
  }
  function plaza(spot,gy,beforeBreak){
    const g=new THREE.Group();
    g.name='story:east_plaza_station';
    g.position.set(spot.x,gy,spot.z);
    const {parts,box}=RIG.partList();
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
    g.add(base);

    // 桌上可踢翻的查勘工具箱与成摞理赔拒赔单
    const cParts=[];
    RIG.addPart(cParts,RIG.boxG(0.46,0.28,0.32),0xc93b3b,-0.32,0.98,0);
    RIG.addPart(cParts,RIG.boxG(0.36,0.14,0.26),0xfff6dc,0.34,0.91,0.04,0,0.15,0);
    const plazaCaseMesh=RIG.meshOf(cParts,RIG.matBody());
    g.add(plazaCaseMesh);
    R3.add(g);
    g.updateMatrixWorld(true);
    CITYPARTS.registerGroup(g,{type:'booth',scope:'street',beforeBreak});
    return {plazaRoot:g,plazaCaseMesh};
  }

  return {booth, plaza};
})();
