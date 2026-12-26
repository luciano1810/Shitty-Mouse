const SailStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter();
  function tank({x,z},gy){
    const g=new THREE.Group();
    g.name='story:ch9_riot_tank';
    g.position.set(x,gy,z);
    // 车体、履带和炮塔与追击坦克复用；标牌留在展位，不随车身打转。
    const hull=new THREE.Group(),tower=new THREE.Group(),pivot=new THREE.Group(),barrel=new THREE.Group();
    g.add(hull);hull.add(tower);tower.add(pivot);pivot.add(barrel);
    tower.position.set(0,1.16,.08);pivot.position.set(0,.52,1.24);
    tower.rotation.y=-.42;
    const roll=TankParts.fit(hull,tower,pivot,barrel);
    const {parts,box}=RIG.partList();
    for(const s of [-1,1])box(0x344248,s*1.28,1.68,-2.22,.064,3.36,.064);
    g.add(RIG.meshOf(parts,RIG.matMetal()));
    const sign=StoryProps.board(2.9,1.35,0.04,makeSignMat('#222e1d','#cc2b2b','● 潮湾保险特雇防暴坦克','全岛戒严清场专车','白帆岛安保联合巡展'));
    sign.position.set(0,3.23,-2.14);
    g.add(sign);
    R3.add(g);
    let wreck;
    return {root:g,spin(age){
      if(!wreck){hull.rotation.y=age*5.4;roll(age*3.5);}
    },disable(){
      if(wreck)return;
      hull.visible=false;
      wreck=TankParts.wreck();
      wreck.rotation.y=hull.rotation.y;
      g.add(wreck);
    }};
  }
  function room(key,{mainX:mx,baseY,mainZ:mz}){
    const g=new THREE.Group();
    let fx;
    g.name='story:ch9_indoor_'+key;
    g.position.set(mx,baseY,mz);
    const {parts,box,cyl}=RIG.partList();

    if(key==='art'){
      // 金边红丝绒隔离展台 + 五百万空白画布
      box(0x22262c,0,0.42,0,2.2,0.84,1.6);
      box(0xfcfaf2,0,0.88,0,1.75,0.08,1.25);
      box(0xd9a734,0,0.87,0,1.88,0.05,1.38);
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#1d1d22','#a87d1a','● 海风美术馆 · 顶级拍卖','¥500万极简空白画布','拍品 09 · 布面综合材料'),3.5,-1.05);
      fx=StoryExhibits.fragments(g,key,14);
    }else if(key==='starbank'){
      // 全球卫星转播导播台
      box(0x1f2b38,0,0.58,0,2.8,1.16,1.1);
      box(0x18a0e8,0,1.35,-0.25,2.4,0.85,0.12);
      cyl(0xe63946,0.9,1.22,0.2,0.18,0.14);
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#12263a','#cc2233','● 全球卫星直播总控室','白帆岛新闻直播间','星岸中心 · 卫星频道'),3.5,-0.75);
      fx=StoryExhibits.fragments(g,key,12);
    }else if(key==='gate'){
      // 潮湾保险终极董事会金色圆桌 + 纯金零赔付巨印
      box(0x881e2a,0,0.02,0,4.8,0.04,3.4);
      box(0x3a2417,0,0.52,0,3.2,0.92,1.5);
      cyl(0xf0bd32,0,1.22,0,0.38,0.44);
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#3a1016','#b81d28','● 潮湾保险 · 最终董事会','绝不赔付五十块誓师大会','白帆之门 · 股东特别会议'),3.6,-1.15);
      fx=StoryExhibits.fragments(g,key,16);
    }
    R3.add(g);
    return {root:g,fx,parts};
  }

  return {tank, room};
})();
