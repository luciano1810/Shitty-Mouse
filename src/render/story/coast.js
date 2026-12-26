const CoastStage = (() => {
  'use strict';
  const makeSignMat=StoryProps.signPainter();
  function wetland({x,z},gy){
    const g=new THREE.Group();
    g.name='story:ch8_wetland';
    g.position.set(x,gy-.17,z);
    const cameras=StoryExhibits.build('wetland');
    g.add(cameras);
    const sign=StoryProps.board(3.6,1.82,0.04,makeSignMat('#12452b','#0c7a43','● 国家生态普查观测点','寻访绝迹「黄金水鼠」','清岬湿地公园 · 候鸟迁徙季'));
    sign.position.set(0,1.55,-1.48);
    g.add(sign);
    R3.add(g);
    let last=G.incidentSequence;
    return {root:g,pose(now){
      // On foot, blast records carry the actual radius in pixels. Vehicles
      // and building collapse can also emit a standalone world-space wave.
      for(const b of G.blasts)if(b.id>last){
        last=b.id;
        if(!b.floor&&now-b.t<.38)ExhibitMotion.cameras(cameras,g.position,now,
          {born:b.t,dur:.19,x:b.x/TILE,z:b.y/TILE,y:gy+.42,maxR:b.R/TILE});
      }
      ExhibitMotion.cameras(cameras,g.position,now,Tide.shockWave);
    }};
  }
  function room(key,{mainX:mx,baseY,mainZ:mz,completed}){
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
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#0e324a','#10789e','● 东埠港海鲜冷库','帝王蟹活水霸权池','深海直达 · 恒温鲜活'),3.2,-0.68);
      fx=StoryExhibits.fragments(g,key,14,completed);
    }else if(key==='cryo'){
      // 零下30度液氮冷链主控台 + 压力阀 + 冷库货箱
      box(0x2c4154,0,0.68,0,2.4,1.36,1.1);
      cyl(0x3ad5ff,0,1.55,0,0.42,0.28);
      box(0xe63946,0,1.58,0.45,0.52,0.34,0.16);
      for(const sx of [-1.7,1.7])box(0x7ca2bd,sx,0.55,-0.2,0.85,1.1,0.85);
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#112c42','#1780a8','● 零下30℃冷链主阀','冰封鼠迹直供专线','东埠港冷链 · 全程温控'),3.2,-0.62);
      fx=StoryExhibits.fragments(g,key,14,completed);
    }else if(key==='hotel'){
      // 金色红毯港务签约长桌 + 万亿合同夹 + 玉玺
      box(0x8e2430,0,0.02,0,4.8,0.04,3.0);
      box(0x52311d,0,0.52,0,3.0,0.92,1.15);
      box(0xf9f3e0,0,1.02,0,0.92,0.04,0.62);
      cyl(0xd9a834,0.75,1.14,0,0.12,0.24);
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#4a121b','#b8222e','● 万亿港务签约晚宴','东埠港·绝对零鼠患','潮湾保险与港务集团联合主办'),3.3,-1.954);
      fx=StoryExhibits.fragments(g,key,12,completed);
    }else if(key==='theatre'){
      CinemaHall.pauseFor(g);
      // 黄金水鼠授勋红毯颁奖台 + 巨型金牌抱枕
      box(0x9a2030,0,0.14,0,4.4,0.28,2.6);
      box(0x6b1420,0,0.68,0,1.15,0.82,0.85);
      cyl(0xf2c230,0,1.22,0,0.34,0.12);
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#114028','#c89214','● 国家一级保护动物','「黄金水鼠」授勋表彰会','望潮剧院 · 年度生态盛典'),3.5,-1.22);
      fx=StoryExhibits.fragments(g,key,14,completed);
    }else if(key==='hotpot'){
      // 沸腾红油鸳鸯火锅直播对质长桌
      box(0x4b2a19,0,0.52,0,2.8,0.92,1.6);
      cyl(0xc8cfd6,0,1.08,0,0.58,0.24);
      cyl(0xd62820,0,1.19,0,0.50,0.05);
      g.add(StoryExhibits.build(key));
      StoryProps.stand(g,makeSignMat('#3a1414','#c92828','● 生态局 VS 潮湾保险','紧急对质直播火锅宴','灯塔酒店 · 海湾宴会厅'),3.5,-1.15);
      fx=StoryExhibits.fragments(g,key,12,completed);
    }
    R3.add(g);
    return {root:g,fx,parts};
  }

  return {wetland, room};
})();
