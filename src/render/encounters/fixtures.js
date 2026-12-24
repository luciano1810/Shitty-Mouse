const DistrictModels = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const {makeArticulatedBird} = EncounterBirds;
  function makePigeonFlockMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 广场鸽群';
    g.birds=[];
    for(let i=0;i<7;i++){
      const p=makeArticulatedBird('pigeon');
      const a=i/7*TAU2,rad=.45+(i%3)*.32;
      p.position.set(Math.cos(a)*rad,0,Math.sin(a)*rad);
      p.rotation.y=P/2-a;
      g.birds.push(p);
      g.add(p);
    }
    g.drop=encounterPart('鸽群空投',(box,cyl,sph)=>{
      sph(0xf6f6f0,0,0,0,.23,.32,.23);
      sph(0x77664e,0,-.14,0,.26,.2,.26);
    });
    g.drop.visible=false;
    g.add(g.drop);
    return g;
  }

  function makeTeapotMesh(){
    return encounterPart('功夫茶壶',(box,cyl,sph)=>{
      box(0x6f4326,0,.38,0,.78,.06,.56);
      box(0x52311b,-.32,.19,0,.07,.38,.48);
      box(0x52311b,.32,.19,0,.07,.38,.48);
      sph(0xa8472a,0,.53,0,.16,.13,.16);
      cyl(0xc85c39,0,.64,0,.07,.05);
      box(0xa8472a,.18,.55,0,.12,.05,.05,0,-.35);
      cyl(0xfff1d3,-.22,.46,.1,.055,.07);
      cyl(0xfff1d3,-.22,.46,-.12,.055,.07);
    });
  }

  function makePollenPotMesh(){
    return encounterPart('花粉花架',(box,cyl,sph)=>{
      box(0x8c5a34,0,.22,0,.95,.44,.48);
      cyl(0xb95335,-.28,.54,0,.16,.24);
      cyl(0xb95335,.28,.54,0,.16,.24);
      sph(0xf6c92d,-.28,.76,0,.22,.2,.22);
      sph(0xffdf4f,.28,.78,0,.24,.22,.24);
      sph(0x6aa34e,0,.68,0,.25,.12,.22);
    });
  }

  function makeProjectorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 放映机';
    const body=encounterPart('放映机台',(box,cyl)=>{
      box(0x28323e,0,.55,0,.55,1.1,.55);
      box(0x404f60,0,1.22,0,.46,.34,.62);
      cyl(0xffe178,0,1.24,.36,.13,.14,0,0,P/2);
      cyl(0x1b212a,-.26,1.42,-.06,.19,.06,0,0,P/2);
      cyl(0x1b212a,-.26,1.42,.18,.16,.06,0,0,P/2);
    });
    g.add(body);
    // 透光放映光锥 + 巨幕皮影画框
    const beam=new THREE.Mesh(
      new THREE.ConeGeometry(1.75,5.6,12,1,true),
      new THREE.MeshBasicMaterial({color:0xfff0b2,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false})
    );
    beam.position.set(0,1.65,3.1);
    beam.rotation.x=-P/2+.12;
    g.add(beam);
    const screen=encounterPart('银幕背板',(box)=>{
      box(0x1b2029,0,2.2,5.8,4.6,2.8,.18);
      box(0xf8f3e3,0,2.2,5.68,4.25,2.45,.05);
    });
    g.add(screen);
    // 巨型皮影鼠剪影（触发时亮出）
    const shadow=encounterPart('巨幕皮影鼠',(box,cyl,sph)=>{
      sph(0x181c24,0,1.75,5.61,.95,.72,.08);
      sph(0x181c24,.88,2.25,5.61,.45,.42,.08);
      sph(0x181c24,.72,2.72,5.61,.25,.28,.08);
      sph(0x181c24,1.15,2.68,5.61,.22,.26,.08);
      box(0x181c24,-1.25,1.55,5.61,.95,.14,.06,0,.35);
      sph(0x6d391e,-.85,1.15,5.61,.32,.24,.08);
    });
    shadow.visible=false;
    g.shadowRat=shadow;
    g.beam=beam;
    g.add(shadow);
    return g;
  }

  function makeShutterMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 骑楼卷帘门';
    const frame=encounterPart('卷帘门框',(box)=>{
      box(0x3b4856,-1.15,1.45,0,.16,2.9,.24);
      box(0x3b4856,1.15,1.45,0,.16,2.9,.24);
      box(0xc95a3d,0,2.85,0,2.52,.32,.34);
      box(0xe8d95a,1.28,1.05,.12,.14,.26,.12);
    });
    const blade=encounterPart('卷帘门叶',(box)=>{
      box(0x8899a8,0,0,0,2.14,2.45,.08);
      for(let y=-1.0;y<=1.0;y+=.35)box(0x5d6e7d,0,y,.05,2.14,.04,.02);
    });
    blade.position.set(0,2.35,0);
    blade.scale.y=.25;
    g.blade=blade;
    g.add(frame);g.add(blade);
    return g;
  }

  function makeDurianRackMesh(){
    return encounterPart('榴莲果架',(box,cyl,sph)=>{
      box(0x8f5b2d,0,.42,0,1.25,.84,.68);
      box(0xd9483b,0,.92,-.26,1.25,.26,.06);
      for(let i=-1;i<=1;i++){
        sph(0x9ab82e,i*.34,.96,.04,.18,.2,.18);
        sph(0xb4cb38,i*.24,.96,.22,.16,.18,.16);
      }
    });
  }

  function makeSprinklerMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 菜园洒水器';
    const base=encounterPart('洒水底座',(box,cyl,sph)=>{
      cyl(0x3c8a47,0,.04,0,.42,.08);
      cyl(0xd99b2e,0,.28,0,.07,.48);
      box(0xc93b3b,.16,.24,0,.2,.08,.08);
      // 旁边大胡萝卜
      cyl(0xe86e22,.65,.18,.35,.13,.38,0,.25);
      sph(0x3ca347,.65,.42,.35,.18,.12,.18);
    });
    const arm=encounterPart('洒水喷臂',(box)=>{
      box(0xe2b24c,0,.55,0,.62,.06,.06);
      box(0x87e4ff,-.42,.58,0,.28,.05,.05);
      box(0x87e4ff,.42,.58,0,.28,.05,.05);
    });
    g.arm=arm;
    g.add(base);g.add(arm);
    return g;
  }

  function makeSeesawMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 翘翘板';
    const stand=encounterPart('翘翘板支座',(box,cyl)=>{
      cyl(0x3a6e9c,0,.35,0,.16,.7);
      box(0x284e70,0,.06,0,.7,.12,.5);
    });
    const plank=encounterPart('翘翘板梁',(box)=>{
      box(0xff9c3b,0,0,0,2.8,.12,.42);
      box(0xe84d4d,-1.18,.16,0,.34,.22,.34);
      box(0x47b59e,1.18,.16,0,.34,.22,.34);
    });
    plank.position.set(0,.72,0);
    plank.rotation.z=.22;
    g.plank=plank;
    g.add(stand);g.add(plank);
    return g;
  }

  function makeTrashStationMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 四色垃圾分类亭';
    const colors=[0x2c74c9,0x3fa35b,0xd44545,0x646c75];
    g.bins=[];
    for(let i=0;i<4;i++){
      const bin=encounterPart('分类桶_'+i,(box)=>{
        box(colors[i],0,.42,0,.44,.84,.44);
        box(0x222a33,0,.86,0,.48,.08,.48);
      });
      bin.position.set((i-1.5)*.56,0,0);
      g.bins.push(bin);
      g.add(bin);
    }
    const sign=encounterPart('分类牌',(box)=>{
      box(0x2e4b3f,0,1.45,-.36,2.2,.44,.08);
      box(0x4f5a66,-.95,.7,-.36,.08,1.4,.08);
      box(0x4f5a66,.95,.7,-.36,.08,1.4,.08);
    });
    g.add(sign);
    return g;
  }

  function makeSewerGrateMesh(){
    return encounterPart('下水道鼠洞',(box,cyl)=>{
      box(0x4a525c,0,.04,0,.92,.08,.74);
      box(0x13161b,0,.09,0,.64,.06,.44);
      for(let i=-2;i<=2;i++)box(0x7c8691,i*.13,.11,0,.04,.04,.46);
      cyl(0x2a313a,0,.18,-.36,.32,.28,0,0,P/2);
      cyl(0x0b0e12,0,.16,-.32,.23,.24,0,0,P/2);
    });
  }

  function makeNewsVanMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 潮湾直播车';
    const van=new THREE.Group();
    van.name='潮湾直播车车身';
    const base=RoadModels.vehicleMesh('van','#f2f6fa',{len:4.05,wid:1.72});
    base.position.z=-.72;
    van.add(base);
    const rig=[],glow=[];
    for(const s of [-1,1])RIG.addPart(rig,RIG.boxG(.03,.24,3.4),'#d93838',s*.86,.86,-.72);
    // 车顶转播设备架 + 抛物面卫星锅 + 馈源高频头 + 红闪直播灯
    RIG.addPart(rig,FORM3.bevel(1.22,.06,2.3,.015),'#353d47',0,1.82,-.92);
    RIG.addPart(rig,RIG.cylG(.06,.08,.48,10),'#4b5563',0,2.06,-1.15);
    RIG.addPart(rig,RIG.sphCapG(.52,18,8,1.05),'#d4dde6',0,2.45,-1.15,-2.35,0,0);
    RIG.addPart(rig,RIG.cylG(.04,.04,.24,8),'#28303a',0,2.38,-1.02,.7,0,0);
    RIG.addPart(glow,RIG.cylG(.05,.05,.09,8),'#ff3428',0,2.44,-.92);
    van.add(new THREE.Mesh(RoadModels.bakeTrim(rig),RoadModels.vehicleFinish()),new THREE.Mesh(RIG.bake(glow),RIG.matGlow()));
    const cam=encounterPart('直播摄像机',(box,cyl)=>{
      cyl(0x232830,0,.58,0,.04,1.15);
      box(0x252d38,0,1.24,0,.28,.24,.48);
      cyl(0x11151b,0,1.24,.32,.1,.14,0,0,P/2);
      box(0xff2b2b,0,1.4,.12,.09,.07,.07); // 红灯
    });
    cam.position.set(-.45,0,2.05);
    cam.rotation.y=-.5;
    g.cam=cam;
    g.solidRoot=van;
    g.add(van,cam);
    return g;
  }

  function makeArtPedestalMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 抽象雕塑台';
    const base=encounterPart('美术馆底座',(box)=>{
      box(0xf4f1ea,0,.38,0,1.55,.76,1.55);
      box(0x2b323b,0,.38,.79,.46,.2,.04);
    });
    const art=encounterPart('抽象金属雕塑',(box,cyl,sph)=>{
      cyl(0xd8b150,0,1.42,0,.14,1.35,.2,.35);
      sph(0x49c9d8,.24,1.72,.12,.34,.22,.28);
      box(0xe85a4f,-.22,1.26,-.12,.52,.16,.52,.4,.5,.3);
    });
    g.art=art;g.add(base,art);
    return g;
  }

  function makeInsSignMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 保险霓虹牌';
    const frame=encounterPart('霓虹牌架',(box)=>{
      box(0x232c38,-1.2,1.1,0,.12,2.2,.16);
      box(0x232c38,1.2,1.1,0,.12,2.2,.16);
      box(0x1d2633,0,1.72,0,2.6,.95,.18);
    });
    const good=encounterPart('零拒赔灯面',(box)=>{
      box(0x36c78c,0,1.72,.11,2.38,.72,.04);
      box(0xfff1a8,0,1.72,.14,1.8,.22,.02);
    });
    const bad=encounterPart('绝不赔付灯面',(box)=>{
      box(0xd92929,0,1.72,.11,2.38,.72,.04);
      box(0xffe159,-.55,1.72,.14,.32,.42,.02);
      box(0xffe159,.55,1.72,.14,.32,.42,.02);
    });
    bad.visible=false;
    g.good=good;g.bad=bad;
    g.add(frame,good,bad);
    return g;
  }

  function makeBasketballMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 街头篮球';
    const ball=encounterPart('橙色篮球',(box,cyl,sph)=>{
      sph(0xe86f24,0,.22,0,.22,.22,.22);
      box(0x222222,0,.22,0,.45,.03,.03);
      box(0x222222,0,.22,0,.03,.45,.03);
    });
    g.ball=ball;g.add(ball);
    return g;
  }

  function makeFlourSackMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 面粉袋堆';
    const sacks=encounterPart('鼓囊面粉袋',(box,cyl,sph)=>{
      box(0x8c5b32,0,.08,0,1.25,.16,.85);
      sph(0xf5f0e1,-.26,.42,0,.32,.34,.28);
      sph(0xede6d3,.28,.42,.05,.32,.34,.28);
      sph(0xfaf6eb,0,.78,-.04,.3,.28,.26);
      box(0xc93b3b,-.26,.46,.28,.24,.12,.02);
    });
    g.sacks=sacks;g.add(sacks);
    return g;
  }

  function makeMazeDecoyMesh(){
    return encounterPart('迷宫大奶酪',(box,cyl,sph)=>{
      box(0x7c5838,0,.22,0,.74,.44,.74);
      cyl(0xffd24c,0,.58,0,.34,.28);
      sph(0xe3a825,.14,.62,.16,.08,.08,.08);
      sph(0xe3a825,-.15,.56,-.12,.07,.07,.07);
    });
  }

  // ---- ⑥ 镜湖公园常驻模型 ----
  function makeDinoFossilMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 化石展台';
    const ped=encounterPart('博物馆展台',(box)=>{
      box(0xf0ece1,0,.4,0,2.2,.8,1.3);
      box(0x2e4b3f,0,.42,.68,.88,.24,.04);
    });
    const bones=encounterPart('恐龙骨架',(box,cyl,sph)=>{
      box(0xeae2cc,0,1.25,0,1.4,.18,.22);
      sph(0xeae2cc,.85,1.52,0,.26,.2,.22);
      box(0xeae2cc,-.95,1.18,0,.65,.1,.1,0,0,-.3);
      for(let i=-2;i<=2;i++)cyl(0xe3dac2,i*.22,1.02,0,.04,.46);
    });
    const monument=encounterPart('白垩纪鼠标牌',(box,cyl,sph)=>{
      cyl(0xffd24c,0,1.72,0,.28,.06);
      sph(0x6d391e,0,1.08,.36,.24,.18,.24);
      box(0xff3b3b,0,1.98,0,1.1,.3,.06);
    });
    monument.visible=false;
    g.monument=monument;g.add(ped,bones,monument);
    return g;
  }

  function makeHospitalBedMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 医院推床';
    const bed=encounterPart('急诊推床',(box,cyl)=>{
      box(0xdbe8f0,0,.65,0,1.95,.18,.88);
      box(0xffffff,-.68,.8,0,.42,.12,.72);
      box(0x8899a8,0,.52,0,1.88,.08,.8);
      box(0x9aaab8,-.96,.9,0,.06,.55,.82);
      cyl(0x28323e,-.78,.2,.34,.14,.08,0,0,P/2);
      cyl(0x28323e,.78,.2,.34,.14,.08,0,0,P/2);
      cyl(0x28323e,-.78,.2,-.34,.14,.08,0,0,P/2);
      cyl(0x28323e,.78,.2,-.34,.14,.08,0,0,P/2);
    });
    g.bed=bed;g.add(bed);
    return g;
  }

  function makeFountainValveMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 音乐喷泉阀';
    const valve=encounterPart('喷泉控制阀',(box,cyl)=>{
      cyl(0x688091,0,.18,0,.55,.36);
      cyl(0xd93838,0,.52,0,.3,.07);
      box(0xffe159,0,.55,0,.54,.05,.05);
    });
    const jets=new THREE.Group();
    for(let i=0;i<5;i++){
      const a=i/5*TAU2;
      const jet=encounterPart('彩虹水柱_'+i,(box,cyl)=>{cyl(i%2?0x6be0ff:0xb4f3ff,0,2.2,0,.16,4.4);});
      jet.position.set(Math.cos(a)*.8,0,Math.sin(a)*.8);
      jets.add(jet);
    }
    jets.visible=false;
    g.jets=jets;g.add(valve,jets);
    return g;
  }

  function makeQuietBoardMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 图书馆分贝屏';
    const post=encounterPart('分贝监测柱',(box)=>{
      box(0x3a4856,0,.85,0,.18,1.7,.18);
      box(0x1b232d,0,1.78,0,1.3,.78,.2);
    });
    const calm=encounterPart('绿灯安静',(box)=>{box(0x3cd48c,0,1.78,.11,1.1,.56,.04);});
    const loud=encounterPart('红灯999dB',(box)=>{box(0xff2b2b,0,1.78,.11,1.1,.56,.04);box(0xffe159,0,1.78,.14,.8,.2,.02);});
    loud.visible=false;
    g.calm=calm;g.loud=loud;g.add(post,calm,loud);
    return g;
  }

  // ---- ⑦ 南港工业区 & 工地常驻模型 ----
  function makeConveyorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 物流传送带';
    const frame=encounterPart('滚筒传送带',(box,cyl)=>{
      box(0x3b4856,0,.45,0,3.6,.22,1.1);
      box(0xf5ae29,-1.7,.85,0,.22,.9,1.16);
      box(0x28323e,1.5,.95,0,.7,1.1,1.25); // 打包贴标口
      for(let i=-4;i<=4;i++)cyl(0x8899a8,i*.35,.58,0,.07,1.02,0,0,P/2);
    });
    g.frame=frame;g.add(frame);
    return g;
  }

  function makeMagnetCraneMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 电磁吸盘';
    const sw=encounterPart('通电脚踏',(box,cyl)=>{
      box(0x2e3947,0,.12,0,.72,.24,.72);
      cyl(0xe83b3b,0,.28,0,.24,.12);
    });
    const disc=encounterPart('工业电磁铁',(box,cyl)=>{
      cyl(0xf5ae29,0,0,0,.95,.32);
      cyl(0x28323e,0,-.18,0,.84,.08);
      cyl(0x6e7b87,0,1.2,0,.08,2.2);
    });
    disc.position.set(0,3.4,0);
    g.disc=disc;g.add(sw,disc);
    return g;
  }

  function makeCryoValveMesh(){
    return encounterPart('冷库液氮阀',(box,cyl)=>{
      cyl(0xb8d4e8,0,.75,0,.38,1.5);
      cyl(0x52c8ff,0,1.58,0,.24,.18);
      cyl(0xe84d4d,0,.95,.42,.22,.08,0,0,P/2);
    });
  }

  function makeWetConcreteMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 湿水泥坪';
    const slab=encounterPart('湿水泥地',(box)=>{
      box(0xa7adb3,0,.03,0,3.6,.06,2.8);
      box(0xf5ae29,-1.85,.35,-1.45,.12,.7,.12);
      box(0xf5ae29,1.85,.35,-1.45,.12,.7,.12);
      box(0xf5ae29,-1.85,.35,1.45,.12,.7,.12);
      box(0xf5ae29,1.85,.35,1.45,.12,.7,.12);
    });
    const statue=encounterPart('永久鼠雕塑',(box,cyl,sph)=>{
      sph(0x888f96,0,.22,0,.32,.24,.32);
      sph(0x7c838a,.28,.36,0,.16,.15,.16);
      box(0x6f757c,-.38,.12,.35,.2,.05,.2);
      box(0x6f757c,.35,.12,-.35,.2,.05,.2);
    });
    statue.position.y=.08;
    statue.visible=false;
    g.statue=statue;g.add(slab,statue);
    return g;
  }

  function makePortaPottyMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 移动厕所';
    const cabin=encounterPart('蓝棚移动厕所',(box)=>{
      box(0x2574b8,0,1.15,0,1.18,2.3,1.18);
      box(0xf4f4f0,0,2.34,0,1.24,.12,1.24);
      box(0x1b568a,0,1.08,.61,.88,1.95,.05);
      box(0xe84d4d,.32,1.12,.65,.12,.14,.04); // 有人红锁
    });
    g.add(cabin);
    return g;
  }

  function makeCraneCtrlMesh(){
    return encounterPart('塔吊操控箱',(box,cyl)=>{
      box(0xf5ae29,0,.62,0,.78,1.24,.56);
      box(0x28323e,0,.98,.3,.58,.32,.05);
      cyl(0xe83b3b,-.14,1.28,0,.06,.34,0,.25);
      cyl(0x3cd48c,.14,1.28,0,.06,.34,0,-.25);
    });
  }

  function makeSiteMegaphoneMesh(){
    return encounterPart('工地大喇叭',(box,cyl)=>{
      cyl(0x4f5a66,0,1.0,0,.07,2.0);
      cyl(0xf5ae29,.22,1.95,0,.26,.44,0,0,P/2);
      box(0xd93838,0,.85,.12,.26,.34,.14);
    });
  }

  // ---- ⑧ 东埠港常驻模型 ----
  function makeFishTankMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 发光活鱼缸';
    const stand=encounterPart('鱼缸底座',(box)=>{
      box(0x283847,0,.38,0,1.9,.76,.95);
      box(0x3bc8ff,0,1.18,0,1.78,.88,.84);
      box(0xd93838,.96,.52,0,.12,.14,.14); // 排水红塞
    });
    g.fish=[];
    for(let i=0;i<5;i++){
      const f=encounterPart('缸内活鱼_'+i,(box,cyl,sph)=>{sph(i%2?0xff944d:0xe8f4ff,0,0,0,.18,.09,.07);});
      f.position.set((i-2)*.3,1.15+(i%2)*.18,(i%3-.5)*.22);
      g.fish.push(f);g.add(f);
    }
    g.stand=stand;g.add(stand);
    return g;
  }

  function makeChampagnePierMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 香槟塔与救生圈';
    const tower=encounterPart('香槟塔',(box,cyl)=>{
      box(0xf4f0e6,0,.45,0,1.15,.9,.85);
      cyl(0xffe178,0,1.08,0,.32,.26);
      cyl(0xffefaa,0,1.32,0,.22,.22);
      cyl(0x2d6e47,.38,1.12,.15,.08,.36); // 香槟瓶
      cyl(0xff6b2b,-.72,.68,0,.34,.12,0,0,P/2); // 橙色救生圈
    });
    g.tower=tower;g.add(tower);
    return g;
  }

  function makeFoghornMesh(){
    return encounterPart('远洋黄铜雾笛',(box,cyl)=>{
      box(0x3a4856,0,.45,0,.78,.9,.72);
      cyl(0xd9a73b,0,1.25,0,.14,.75);
      cyl(0xe8bd4c,.32,1.58,0,.32,.65,0,0,P/2);
      box(0xd93838,-.38,.88,0,.1,.42,.1,0,.35); // 拉杆
    });
  }

  // ---- ⑨ 鹭湾渔村常驻模型 ----
  function makeOperaGongMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 戏台大铜锣';
    const stand=encounterPart('戏台锣架',(box)=>{
      box(0xb52b2b,-1.0,1.0,0,.14,2.0,.14);
      box(0xb52b2b,1.0,1.0,0,.14,2.0,.14);
      box(0xd93838,0,1.98,0,2.3,.18,.18);
    });
    const gong=encounterPart('大铜锣',(box,cyl)=>{
      cyl(0xf0bd3b,0,1.15,0,.64,.1,0,0,P/2);
      cyl(0xffe178,0,1.15,.05,.24,.06,0,0,P/2);
    });
    g.gong=gong;g.add(stand,gong);
    return g;
  }

  function makeSaltPileMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 晒盐盐山';
    const pile=encounterPart('巨型白盐山',(box,cyl,sph)=>{
      cyl(0xf6f7fa,0,.45,0,1.25,.9);
      sph(0xffffff,0,.95,0,.95,.65,.95);
      box(0x8c5b32,.95,.45,.4,.14,1.1,.14,0,.4); // 盐铲
    });
    g.pile=pile;g.add(pile);
    return g;
  }

  function makeFishNetTrapMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 弹力大渔网';
    const net=encounterPart('地面渔网',(box,cyl)=>{
      cyl(0xc8a46e,0,.04,0,1.65,.05);
      for(let i=-2;i<=2;i++){
        box(0x8c6d42,i*.45,.07,0,.04,.02,2.6);
        box(0x8c6d42,0,.07,i*.45,2.6,.02,.04);
      }
    });
    const post=encounterPart('渔网拉绳桩',box=>{
      box(0xd93838,1.55,.28,0,.22,.56,.22);
    });
    const bag=encounterPart('吊起渔网兜',(box,cyl,sph)=>{
      sph(0xc8a46e,0,1.45,0,.85,.95,.85);
      cyl(0x8c6d42,0,2.6,0,.05,1.2);
    });
    bag.visible=false;
    g.solidRoot=post;g.bag=bag;g.add(net,post,bag);
    return g;
  }

  // ---- ⑩ 清岬湿地常驻模型（含精细可动白鹭群） ----
  function makeBirdStationMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 观鸟站保护动物木桩';
    const deck=encounterPart('湿地观鸟台',(box,cyl)=>{
      cyl(0x7c5838,0,.38,0,.46,.76); // 伪装木桩
      cyl(0x3a4856,-1.6,.56,.2,.06,1.12);
      cyl(0x222c36,-1.6,1.16,.2,.14,.52,0,0,P/2); // 双筒观鸟镜
      box(0x2d6e47,1.4,.95,-.5,1.2,.58,.08);
      box(0x555c66,1.4,.42,-.5,.08,.85,.08);
    });
    const badge=encounterPart('一级保护水鼠标牌',(box)=>{
      box(0xffd24c,0,1.55,0,1.45,.42,.08);
      box(0xd93838,0,1.55,.05,1.1,.18,.02);
    });
    badge.visible=false;
    g.birds=[];
    for(let i=0;i<3;i++){
      const egret=makeArticulatedBird('egret');
      const a=i/3*TAU2;
      egret.position.set(Math.cos(a)*1.9,0,Math.sin(a)*1.9);
      egret.rotation.y=a+1.1;
      g.birds.push(egret);g.add(egret);
    }
    g.badge=badge;g.add(deck,badge);
    return g;
  }

  function makeWaveTankMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 海洋造浪实验池';
    const tank=encounterPart('透明造浪池',(box,cyl)=>{
      box(0x2b3e52,0,.35,0,2.8,.7,1.3);
      box(0x42c2ff,0,.88,0,2.62,.52,1.14);
      box(0xd93838,1.52,.65,0,.22,.42,.22); // 台风旋钮箱
    });
    const wave=encounterPart('十级巨浪',(box,cyl,sph)=>{
      sph(0x63d8ff,0,1.35,0,1.35,.75,.85);
      sph(0xe8f9ff,0,1.88,.2,1.1,.3,.45);
    });
    wave.visible=false;
    g.wave=wave;g.add(tank,wave);
    return g;
  }

  function makeReedBounceMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 弹簧芦苇荡';
    const reeds=encounterPart('弹性芦苇丛',(box,cyl,sph)=>{
      cyl(0x5b8a47,0,.08,0,1.15,.16);
      for(let i=0;i<9;i++){
        const a=i/9*TAU2,r=.35+(i%3)*.28;
        cyl(0x6da34e,Math.cos(a)*r,.68,Math.sin(a)*r,.04,1.25);
        sph(0xe8d9b5,Math.cos(a)*r,1.32,Math.sin(a)*r,.09,.2,.09); // 芦苇穗
      }
    });
    g.reeds=reeds;g.add(reeds);
    return g;
  }

  // ---- ⑪ 望潮街常驻模型 ----
  function makeMorseKeyMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 灯塔摩斯发报机';
    const boxM=encounterPart('黄铜电报箱',(box,cyl)=>{
      box(0x283545,0,.45,0,.85,.9,.65);
      box(0xd9a73b,0,.95,0,.62,.1,.42);
      cyl(0xe83b3b,.18,1.06,0,.11,.12); // 发报按键
      cyl(0xffe178,-.2,1.15,0,.12,.25); // 信号指示灯
    });
    const beam=new THREE.Mesh(
      new THREE.ConeGeometry(3.2,14,12,1,true),
      new THREE.MeshBasicMaterial({color:0xffe985,transparent:true,opacity:.24,side:THREE.DoubleSide,depthWrite:false})
    );
    beam.position.set(0,8.5,0);
    beam.rotation.z=P/2;
    beam.visible=false;
    g.beam=beam;g.add(boxM,beam);
    return g;
  }

  function makeVinylDeckMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 3米黑胶唱盘';
    const plinth=encounterPart('唱机底座',(box,cyl)=>{
      box(0x5c3c24,0,.2,0,3.4,.4,3.4);
      box(0xd9a73b,1.45,.48,1.25,.35,.18,.65); // 调速开关
      cyl(0xc8d2dc,1.35,.6,-1.1,.14,.42); // 唱臂轴
      box(0xdbe3ec,.75,.72,-.55,1.45,.07,.07,0,.55); // 唱臂
    });
    const disc=encounterPart('巨型黑胶唱片',(box,cyl)=>{
      cyl(0x181b20,0,.45,0,1.48,.08);
      cyl(0x262b33,0,.495,0,1.18,.02);
      cyl(0xe84830,0,.505,0,.46,.03);
      cyl(0xffd24c,0,.52,0,.12,.03);
      box(0xfff1d3,.78,.51,0,.48,.02,.08); // 旋转高光标
    });
    g.disc=disc;g.add(plinth,disc);
    return g;
  }

  function makeSailWindmillMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 海风大风车';
    const post=encounterPart('风车木塔',(box,cyl)=>{
      cyl(0x7c5838,0,1.65,0,.22,3.3);
      box(0xd93838,0,.62,.28,.24,.3,.18); // 系帆缆绳桩
    });
    const rotor=new THREE.Group();
    rotor.position.set(0,3.05,.25);
    for(let i=0;i<4;i++){
      const blade=encounterPart('帆布叶片_'+i,(box)=>{
        box(0x5c3c24,0,.85,0,.07,1.7,.07);
        box([0xff6b6b,0x52c8ff,0xffd24c,0x6bd46b][i],.28,1.05,0,.52,1.25,.04);
      });
      blade.rotation.z=i*P/2;
      rotor.add(blade);
    }
    g.rotor=rotor;g.add(post,rotor);
    return g;
  }

  // ---- ⑫ 白帆北常驻模型 ----
  function makeLifeboatSledMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 教学救生艇';
    const ramp=encounterPart('救生艇斜架',(box)=>{
      box(0x5c6875,0,.25,0,1.5,.16,2.8,0,0,.18);
      box(0xd93838,0,.55,-1.2,.24,.32,.24);
    });
    const boat=encounterPart('橙色充气救生艇',(box,cyl,sph)=>{
      sph(0xff6b2b,0,.62,0,.78,.32,1.35);
      box(0x283545,0,.68,0,.95,.14,1.65);
    });
    g.boat=boat;g.add(ramp,boat);
    return g;
  }

  function makeWeatherBalloonMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 气象探空气球';
    const anchor=encounterPart('气球锚桩',(box,cyl)=>{
      cyl(0x3a4856,0,.35,0,.24,.7);
      box(0xd93838,0,.65,.22,.22,.22,.12);
    });
    const sphere=new THREE.Group();
    sphere.add(encounterPart('白色探空气球',(box,cyl,sph)=>{
      sph(0xfafafa,0,3.2,0,.95,.95,.95);
      cyl(0xd8d8d8,0,1.5,0,.025,2.2);
      box(0xffdf4f,0,1.8,0,1.35,.48,.05); // 鼠鼠涂鸦横幅
    }));
    g.solidRoot=anchor;g.sphere=sphere;g.add(anchor,sphere);
    return g;
  }

  function makeAnglerBucketMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 钓鱼佬鱼桶';
    const stool=encounterPart('钓鱼马扎与鱼竿架',(box,cyl)=>{
      box(0x4f7858,0,.3,0,.44,.08,.44);
      cyl(0x525c66,-.16,.15,0,.03,.3);
      cyl(0x525c66,.16,.15,0,.03,.3);
      box(0x8c5b32,.24,.88,.95,.05,.05,2.1,0,0,-.3); // 钓竿
    });
    const bucket=encounterPart('唯一小鱼桶',(box,cyl,sph)=>{
      cyl(0x3a82c9,.85,.28,.35,.26,.52);
      sph(0x9fd4ff,.85,.56,.35,.14,.08,.06);
    });
    g.bucket=bucket;g.add(stool,bucket);
    return g;
  }

  // ---- ⑬ 白帆中心常驻模型 ----
  function makeWindTunnelMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 12级测风鼓风机';
    const housing=encounterPart('测风涡轮机壳',(box,cyl)=>{
      box(0x2d3b4d,0,.32,0,1.4,.64,1.3);
      cyl(0x52a8d8,0,1.25,0,.85,1.15,0,0,P/2);
      box(0xd93838,.85,.62,.4,.22,.34,.18); // 12级档位开关
    });
    const blades=new THREE.Group();
    blades.position.set(0,1.25,.58);
    for(let i=0;i<4;i++){
      const bl=encounterPart('涡轮桨叶_'+i,(box)=>{box(0xffd24c,0,.36,0,.16,.72,.05);});
      bl.rotation.z=i*P/2;
      blades.add(bl);
    }
    g.blades=blades;g.add(housing,blades);
    return g;
  }

  function makeConductorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 智能交响指挥台';
    const stand=encounterPart('交响指挥台',(box,cyl)=>{
      box(0x5c3624,0,.14,0,1.5,.28,1.2);
      cyl(0x28323e,0,.68,.35,.06,.88);
      box(0x1f252e,0,1.16,.38,.78,.46,.08,0,0,-.3);
      box(0xfffef8,0,1.2,.42,.62,.36,.03,0,0,-.3); // 乐谱
    });
    const baton=encounterPart('金指挥棒',(box)=>{box(0xffe159,0,.22,0,.04,.55,.04);});
    baton.position.set(0,1.35,.2);
    g.baton=baton;g.add(stand,baton);
    return g;
  }

  function makeCuckooClockMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 3米布谷鸟花钟';
    const house=encounterPart('复古花钟塔',(box,cyl)=>{
      box(0x7c4829,0,1.35,0,1.35,2.7,1.05);
      box(0xc93b3b,0,2.85,0,1.65,.42,1.25);
      cyl(0xfff5d7,0,1.25,.55,.46,.08,0,0,P/2);
      box(0x1f252e,0,1.4,.6,.05,.32,.02);
      box(0x1f252e,.14,1.25,.6,.28,.05,.02);
    });
    const bird=makeArticulatedBird('pigeon');
    bird.scale.setScalar(1.9);
    bird.position.set(0,2.05,.25);
    bird.visible=false;
    g.cuckoo=bird;g.add(house,bird);
    return g;
  }

  // ---- ⑭ 白帆核电站非致命常驻模型 ----
  function makeHazmatRackMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 防化服充气架';
    const rack=encounterPart('防化服更衣架',(box,cyl)=>{
      box(0x3a4856,0,1.45,0,1.6,.08,.08);
      cyl(0x3a4856,-.75,.72,0,.04,1.45);
      cyl(0x3a4856,.75,.72,0,.04,1.45);
      cyl(0xd93838,.95,.65,0,.18,.65); // 高压充气罐
    });
    const suit=encounterPart('明黄防化服',(box,cyl,sph)=>{
      sph(0xffdf3b,-.32,.78,0,.26,.52,.22);
      sph(0xffdf3b,.32,.78,0,.26,.52,.22);
      sph(0x283545,-.32,1.22,.08,.14,.14,.12);
      sph(0x283545,.32,1.22,.08,.14,.14,.12);
    });
    g.suit=suit;g.add(rack,suit);
    return g;
  }

  function makeGlowMicrowaveMesh(){
    return encounterPart('核能荧光微波炉',(box,cyl,sph)=>{
      box(0x5a6875,0,.42,0,1.0,.84,.72);
      box(0xdfe6ee,0,1.08,0,.86,.48,.58);
      box(0x3cff6b,-.08,1.08,.3,.48,.32,.04); // 幽幽绿光窗
      sph(0x6bff4d,-.08,1.04,.16,.14,.12,.14); // 荧光奶酪
      box(0x28323e,.28,1.08,.3,.14,.32,.04);
    });
  }

  return {makeAnglerBucketMesh, makeArtPedestalMesh, makeBasketballMesh, makeBirdStationMesh, makeChampagnePierMesh, makeConductorMesh, makeConveyorMesh, makeCraneCtrlMesh, makeCryoValveMesh, makeCuckooClockMesh, makeDinoFossilMesh, makeDurianRackMesh, makeFishNetTrapMesh, makeFishTankMesh, makeFlourSackMesh, makeFoghornMesh, makeFountainValveMesh, makeGlowMicrowaveMesh, makeHazmatRackMesh, makeHospitalBedMesh, makeInsSignMesh, makeLifeboatSledMesh, makeMagnetCraneMesh, makeMazeDecoyMesh, makeMorseKeyMesh, makeNewsVanMesh, makeOperaGongMesh, makePigeonFlockMesh, makePollenPotMesh, makePortaPottyMesh, makeProjectorMesh, makeQuietBoardMesh, makeReedBounceMesh, makeSailWindmillMesh, makeSaltPileMesh, makeSeesawMesh, makeSewerGrateMesh, makeShutterMesh, makeSiteMegaphoneMesh, makeSprinklerMesh, makeTeapotMesh, makeTrashStationMesh, makeVinylDeckMesh, makeWaveTankMesh, makeWeatherBalloonMesh, makeWetConcreteMesh, makeWindTunnelMesh};
})();
