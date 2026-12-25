const CoastStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter();
  function wetland({x,z},gy){
    const g=new THREE.Group();
    g.name='story:ch8_wetland';
    g.position.set(x,gy,z);
    const {parts,box,cyl}=RIG.partList();
    // 木质观鸟栈道地台 + 3 台长焦生态三脚架相机 + 标志牌支架
    box(0x6d4a2b,0,0.08,0,5.2,0.16,3.4);
    box(0x885f39,0,0.17,0,4.9,0.04,3.1);
    for(const sx of [-1.8,0,1.8]){
      cyl(0x283038,sx,0.62,1.15,0.035,1.1);
      box(0x1f252b,sx,1.22,1.15,0.22,0.18,0.52);
      cyl(0x46525e,sx,1.22,0.82,0.07,0.34);
    }
    box(0x234c33,0,1.55,-1.55,3.8,1.95,0.10);
    g.add(RIG.meshOf(parts,RIG.matBody()));
    const sign=new THREE.Mesh(RIG.boxG(3.6,1.82,0.04),makeSignMat('#12452b','#0c7a43','● 国家生态普查观测点','寻访绝迹「黄金水鼠」','按 E 或在镜头前拉屎认证一级保护！'));
    sign.position.set(0,1.55,-1.48);
    g.add(sign);
    R3.add(g);
    return {root:g};
  }
  function room(key,{mainX:mx,baseY,mainZ:mz}){
    const g=new THREE.Group();
    let fx;
    g.name='story:ch78_indoor_'+key;
    g.position.set(mx,baseY,mz);
    const {parts,box,cyl}=RIG.partList();

    if(key==='crab'){
      // 巨型玻璃海鲜帝王蟹霸权水箱 + 活水泵
      box(0x1f3a4f,0,0.45,0,3.2,0.9,1.25);
      box(0x2898c8,0,1.42,0,3.0,1.05,1.08);
      for(const cx of [-0.9,0,0.9])box(0xd94828,cx,1.18,0.1,0.42,0.18,0.34);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.2,1.55,0.04),makeSignMat('#0e324a','#10789e','● 东埠港海鲜冷库','帝王蟹活水霸权池','按 E 或拉屎爆缸放生帝王蟹！'));
      sign.position.set(0,2.58,-0.68);g.add(sign);
      fx=StoryProps.fragments(g,14,0.32,0.14,0.24,i=>i%2?0xd94828:0x66d8ff,THREE.MeshLambertMaterial);
    }else if(key==='cryo'){
      // 零下30度液氮冷链主控台 + 压力阀 + 冷库货箱
      box(0x2c4154,0,0.68,0,2.4,1.36,1.1);
      cyl(0x3ad5ff,0,1.55,0,0.42,0.28);
      box(0xe63946,0,1.58,0.45,0.52,0.34,0.16);
      for(const sx of [-1.7,1.7])box(0x7ca2bd,sx,0.55,-0.2,0.85,1.1,0.85);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.2,1.55,0.04),makeSignMat('#112c42','#1780a8','● 零下30℃冷链主阀','冰封鼠迹直供专线','按 E 或拉屎泄压全仓冰面漂移！'));
      sign.position.set(0,2.52,-0.62);g.add(sign);
      fx=StoryProps.fragments(g,14,0.34,0.05,0.34,()=>0xbef3ff);
    }else if(key==='hotel'){
      // 金色红毯港务签约长桌 + 万亿合同夹 + 玉玺
      box(0x8e2430,0,0.02,0,4.8,0.04,3.0);
      box(0x52311d,0,0.52,0,3.0,0.92,1.15);
      box(0xf9f3e0,0,1.02,0,0.92,0.04,0.62);
      cyl(0xd9a834,0.75,1.14,0,0.12,0.24);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.3,1.62,0.04),makeSignMat('#4a121b','#b8222e','● 万亿港务签约晚宴','东埠港·绝对零鼠患','按 E 或拉屎在合同盖鼠王大印！'));
      sign.position.set(0,2.35,-0.88);g.add(sign);
      fx=StoryProps.fragments(g,12,0.28,0.015,0.20,()=>0xfff7df,THREE.MeshLambertMaterial);
    }else if(key==='theatre'){
      // 黄金水鼠授勋红毯颁奖台 + 巨型金牌抱枕
      box(0x9a2030,0,0.14,0,4.4,0.28,2.6);
      box(0x6b1420,0,0.68,0,1.15,0.82,0.85);
      cyl(0xf2c230,0,1.22,0,0.34,0.12);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#114028','#c89214','● 国家一级保护动物','「黄金水鼠」授勋表彰会','按 E 或拉屎登台受勋封神！'));
      sign.position.set(0,2.48,-1.22);g.add(sign);
      fx=StoryProps.fragments(g,14,0.18,0.18,0.02,i=>i%2?0xffd540:0xff4455);
    }else if(key==='hotpot'){
      // 沸腾红油鸳鸯火锅直播对质长桌
      box(0x4b2a19,0,0.52,0,2.8,0.92,1.6);
      cyl(0xc8cfd6,0,1.08,0,0.58,0.24);
      cyl(0xd62820,0,1.19,0,0.50,0.05);
      g.add(RIG.meshOf(parts,RIG.matBody()));
      const sign=new THREE.Mesh(RIG.boxG(3.5,1.72,0.04),makeSignMat('#3a1414','#c92828','● 生态局 VS 潮湾保险','紧急对质直播火锅宴','按 E 或拉屎掀锅引爆全网互殴！'));
      sign.position.set(0,2.42,-1.15);g.add(sign);
      fx=StoryProps.fragments(g,12,0.24,0.14,0.24,i=>i%2?0xff3b20:0xffaa20);
    }
    R3.add(g);
    return {root:g,fx,parts};
  }

  return {wetland, room};
})();
