const WorldScene = (() => {
  'use strict';
  const P=Math.PI;
  const makeModel=StreetModels.modelFactory('全城奇遇 · ');
  // 12 个新增随机事件 3D 建模器

  // #1 市政洒水车《致爱丽丝》巡游
  function makeWaterTruckMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 市政洒水车';
    const truck=StreetModels.vehicle('waterTruck','#2b88cc',RoadFleet.variants.water);
    if(truck.userData.wheelMesh)truck.userData.wheelMesh.visible=false;
    const wheels=[];
    const wSpec=truck.userData.wheel;
    const wheelGeo=RoadModels.roadWheel(true),wheelMat=RoadModels.vehicleFinish();
    for(const wz of wSpec.axles){
      for(const s of [-1,1]){
        const w=new THREE.Mesh(wheelGeo,wheelMat);
        w.scale.set(wSpec.tire,wSpec.R,wSpec.R);
        w.position.set(s*wSpec.track,wSpec.R,wz);
        w.castShadow=w.receiveShadow=true;
        wheels.push(w);g.add(w);
      }
    }
    const beacon=new THREE.Group();
    const bTrim=[],bGlow=[];
    RIG.addPart(bTrim,RIG.cylG(.15,.17,.06,12),'#262c34',0,0,0);
    RIG.addPart(bGlow,RIG.cylG(.11,.13,.16,12),'#ffb422',0,.11,0);
    RIG.addPart(bGlow,RIG.boxG(.06,.11,.18),'#fff2b2',0,.11,.05);
    beacon.add(new THREE.Mesh(RoadModels.bakeTrim(bTrim),RoadModels.vehicleFinish()),new THREE.Mesh(RIG.bake(bGlow),RIG.matGlow()));
    beacon.position.set(0,(truck.userData.roof||1.92)+.18,1.42);
    const spray=new THREE.Group();
    spray.userData.effect=true;
    const mistMat=new THREE.MeshBasicMaterial({color:0x8be4ff,transparent:true,opacity:.38,side:THREE.DoubleSide,depthWrite:false});
    const fanL=new THREE.Mesh(new THREE.ConeGeometry(1.4,4.2,10,1,true),mistMat);
    fanL.position.set(-2.3,.55,-2.15);fanL.rotation.z=-P/2-.22;
    const fanR=new THREE.Mesh(new THREE.ConeGeometry(1.4,4.2,10,1,true),mistMat);
    fanR.position.set(2.3,.55,-2.15);fanR.rotation.z=P/2+.22;
    spray.add(fanL,fanR);
    g.truck=truck;g.beacon=beacon;g.wheels=wheels;g.spray=spray;g.fanL=fanL;g.fanR=fanR;
    g.add(truck,beacon,spray);
    return g;
  }

  // #2 无人配送小车路口死锁互怼（带真实盲冲撞击、破坏墙体/路产与翻车残骸）
  function makeDeliveryBot(brandCol,tag){
    const g=new THREE.Group();
    const body=makeModel('无人配送车_'+tag,(box,cyl)=>{
      box(brandCol,0,.46,0,.84,.48,1.08);
      box(0x2a313a,0,.26,0,.88,.14,1.14); // 底部防撞保险杠
      box(0x1d2530,0,.54,.55,.64,.2,.05); // 前脸表情屏
      for(const [wx,wz] of [[-.4,.32],[.4,.32],[-.4,-.32],[.4,-.32]]){
        cyl(0x1e2228,wx,.16,wz,.16,.1,0,0,P/2);
        cyl(0x7c8794,wx,.16,wz,.07,.11,0,0,P/2);
      }
    });
    const eyesOk=makeModel('无人车正常眼_'+tag,(box)=>{
      box(0x52d8e8,-.15,.55,.58,.13,.07,.02);
      box(0x52d8e8,.15,.55,.58,.13,.07,.02);
    });
    const eyesErr=makeModel('无人车报错红眼_'+tag,(box)=>{
      box(0xff3b3b,-.15,.55,.58,.15,.08,.02);
      box(0xff3b3b,.15,.55,.58,.15,.08,.02);
    });
    eyesErr.visible=false;
    const lid=makeModel('无人车哑光顶盖_'+tag,(box,cyl)=>{
      box(0xc6c3ba,0,.04,.44,.8,.07,.92); // 哑光灰白顶盖，避免刺眼过曝
      cyl(0x28323e,0,.16,.44,.13,.16); // 激光雷达底座
      cyl(0xd9483b,0,.2,.44,.14,.04); // 雷达扫描环
    });
    lid.position.set(0,.7,-.44);
    g.body=body;g.eyesOk=eyesOk;g.eyesErr=eyesErr;g.lid=lid;
    g.add(body,eyesOk,eyesErr,lid);
    return g;
  }
  function makeBotsDeadlockMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 无人配送车死锁';
    const botA=makeDeliveryBot(0xffc61a,'A');
    botA.position.set(0,0,-.95);
    const botB=makeDeliveryBot(0x2a9df4,'B');
    botB.position.set(0,0,.95);
    botB.rotation.y=P;
    g.botA=botA;g.botB=botB;g.add(botA,botB);
    return g;
  }

  // #3 敞篷婚车巡游车队
  function makeWeddingConvoyMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 敞篷婚车巡游车队';
    const lead=new THREE.Group();
    const leadBase=StreetModels.vehicle('z4','#fbf7f0',RoadFleet.variants.wedding);
    const decor=makeModel('婚车玫瑰花饰',(box,cyl,sph)=>{
      // 车头心形玫瑰花束 + 两侧缎带（敞篷 Z4 车顶敞开，不遮挡珊瑚红内饰）
      sph(0xe83b62,0,.78,1.12,.36,.12,.30);
      sph(0xff6b8c,-.22,.82,1.20,.20,.12,.20);
      sph(0xff4a72,.22,.82,1.20,.20,.12,.20);
      sph(0xfff0f4,0,.84,1.06,.14,.10,.14);
      for(const s of [-1,1]){
        box(0xff7d9b,s*.34,.73,.78,.05,.02,.96,s*.34,0,0);
        sph(0xff5c82,s*.82,.82,.05,.08,.07,.08); // 后视镜彩球
      }
    });
    lead.add(leadBase,decor);
    function makeEscort(){
      const e=new THREE.Group();
      e.add(StreetModels.vehicle('sedan','#202630',RoadFleet.variants.wedding.trailers[0]));
      e.add(makeModel('伴郎车缎带',(box,cyl,sph)=>{
        sph(0xff5c82,0,.86,1.12,.18,.1,.16);
        for(const s of [-1,1])box(0xff84a2,s*.28,.82,.88,.04,.02,.76,s*.34,0,0);
      }));
      return e;
    }
    const car2=makeEscort();
    car2.position.set(0,0,-RoadFleet.variants.wedding.trailers[0].back);
    const car3=makeEscort();
    car3.position.set(0,0,-RoadFleet.variants.wedding.trailers[1].back);
    g.lead=lead;g.car2=car2;g.car3=car3;
    g.add(lead,car2,car3);
    return g;
  }

  // #4 搬家师傅大沙发横穿马路（人物由 EventNPCs 真实托管）
  function makeSofaMoversMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 搬家大沙发过街';
    const sofa=makeModel('三米布艺大沙发',(box)=>{
      box(0xd96b43,0,.48,0,2.8,.42,1.02);
      box(0xc45832,0,.85,-.4,2.8,.62,.24);
      box(0xc45832,-1.35,.68,0,.24,.58,1.02);
      box(0xc45832,1.35,.68,0,.24,.58,1.02);
      box(0xffdf78,-.65,.76,-.18,.44,.36,.16);
      box(0x63c8d8,.65,.76,-.18,.44,.36,.16);
    });
    sofa.position.set(0,.45,0);
    g.sofa=sofa;g.add(sofa);
    return g;
  }

  // #6 雨天“绝对防滑大理石”验收现场（人物由 EventNPCs 真实托管）
  function makeRainPuddleMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 雨天绝对防滑大理石';
    const puddle=makeModel('防滑示范大理石板',(box,cyl)=>{
      cyl(0x3f88b8,0,.03,0,1.95,.05);
      box(0xf4f7fa,0,.78,-1.55,1.2,.62,.08);
      cyl(0x4f5a66,0,.38,-1.55,.05,.76);
    });
    const brownPuddle=makeModel('湿滑镜面大理石',(box,cyl)=>{
      cyl(0x63b2e0,0,.04,0,2.05,.06);
    });
    brownPuddle.visible=false;
    g.puddle=puddle;g.brownPuddle=brownPuddle;
    g.add(puddle,brownPuddle);
    return g;
  }

  // #9 雷暴天金属自拍杆网红（人物由 EventNPCs 真实托管）
  function makeStormSelfieMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 雷暴自拍杆架';
    const stick=makeModel('两米金属自拍杆',(box,cyl)=>{
      cyl(0xd8e2ec,.25,1.55,0,.035,2.4,0,0,-.15);
      box(0x222830,.25,2.75,-.18,.26,.16,.06);
    });
    const bolt=makeModel('劈下闪电光柱',(box,cyl)=>{
      cyl(0xfff599,0,5.2,0,.18,10.4);
      cyl(0x88e8ff,0,5.2,0,.34,10.2);
    });
    bolt.visible=false;
    g.stick=stick;g.bolt=bolt;
    g.add(stick,bolt);
    return g;
  }

  // #10 室内餐厅 · 网红拍菜一小时（人物由 EventNPCs 真实托管）
  function makeFoodPhotoMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 网红拍菜一小时';
    const table=makeModel('网红甜品餐桌',(box,cyl)=>{
      cyl(0x6e472b,0,.38,0,.09,.76);
      cyl(0xfaf5ee,0,.78,0,.78,.08);
      cyl(0x526070,-1.05,.65,.2,.04,1.3);
      cyl(0xfff2c2,-1.05,1.42,.2,.32,.07,0,0,P/2);
    });
    const cake=makeModel('三层精致奶油蛋糕',(box,cyl,sph)=>{
      cyl(0xfff6f0,0,.92,0,.32,.18);
      cyl(0xffb8cc,0,1.08,0,.22,.16);
      cyl(0xfff6f0,0,1.22,0,.13,.12);
      sph(0xe83b48,0,1.33,0,.06,.06,.06);
    });
    const splat=makeModel('糊烂奶油蛋糕',(box,cyl,sph)=>{
      cyl(0xfff1e8,0,.85,0,.52,.07);
      sph(0xff8fa8,.18,.88,.1,.18,.08,.16);
      sph(0x7c4623,-.08,.91,-.06,.16,.11,.16);
    });
    splat.visible=false;
    g.table=table;g.cake=cake;g.splat=splat;
    g.add(table,cake,splat);
    return g;
  }

  // #11 室内写字楼 · 老板激情画大饼 PPT 会议（人物由 EventNPCs 真实托管）
  function makeBossPPTMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 老板画大饼会议';
    const board=makeModel('会议室大饼白板',(box,cyl)=>{
      box(0x3a4856,0,.95,-1.25,.12,1.9,.12);
      box(0xf4f7fa,0,1.52,-1.2,2.1,1.15,.08);
      cyl(0xffc61a,0,1.52,-1.14,.38,.04,0,0,P/2);
      box(0x5c3c24,0,.42,.2,2.2,.84,1.1);
    });
    const ratScreen=makeModel('全屏鼠鼠下班PPT',(box)=>{
      box(0xff3b4d,0,1.52,-1.13,1.96,1.02,.05);
      box(0xffe159,0,1.52,-1.09,1.25,.35,.03);
    });
    ratScreen.visible=false;
    g.board=board;g.ratScreen=ratScreen;
    g.add(board,ratScreen);
    return g;
  }

  // #12 室内便利店/超市 · 特价鸡蛋限购抢购潮（人物由 EventNPCs 真实托管）
  function makeEggRushMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 特价鸡蛋抢购潮';
    const stand=makeModel('超市特价促销台',(box)=>{
      box(0xd93838,0,.42,0,1.9,.84,1.1);
      box(0xffdf4f,0,1.55,0,1.65,.42,.08);
      box(0x4f5a66,-.72,1.1,0,.07,.9,.07);
      box(0x4f5a66,.72,1.1,0,.07,.9,.07);
    });
    const eggStack=makeModel('鸡蛋山堆头',(box)=>{
      for(let y=0;y<3;y++){
        box(0xd8bc90,0,.92+y*.16,0,1.45-y*.22,.14,.84-y*.12);
        box(0xfff5de,0,1.0+y*.16,0,1.35-y*.22,.05,.74-y*.12);
      }
    });
    const yolkPool=makeModel('蛋液溜冰场',(box,cyl)=>{
      cyl(0xfff1c2,0,.025,0,2.1,.04);
      cyl(0xffb824,-.45,.04,.35,.42,.04);
      cyl(0xffb824,.55,.04,-.25,.38,.04);
    });
    yolkPool.visible=false;
    g.stand=stand;g.eggStack=eggStack;g.yolkPool=yolkPool;
    g.add(stand,eggStack,yolkPool);
    return g;
  }

  // #13 高空外墙“零拒赔”横幅施工吊篮
  function makeWindowRigMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 外墙横幅施工吊篮';
    const anchor=makeModel('安全绳地桩与警示锥',(box,cyl)=>{
      cyl(0xf5ae29,0,.22,0,.26,.44);
      cyl(0xff6b2b,-.85,.28,.4,.2,.56);
      cyl(0xff6b2b,.85,.28,.4,.2,.56);
      cyl(0x525c66,-.95,2.2,0,.025,4.4);
      cyl(0x525c66,.95,2.2,0,.025,4.4);
    });
    const gondola=new THREE.Group();
    gondola.position.set(0,3.8,0);
    gondola.add(makeModel('黄色施工吊篮与横幅',(box,cyl)=>{
      box(0xf5c429,0,0,0,2.2,.16,.92);
      box(0xf5c429,0,.48,.44,2.2,.85,.07);
      box(0xf5c429,0,.48,-.44,2.2,.85,.07);
      box(0xd93838,0,.48,.52,2.1,.62,.04);
      box(0xffe159,0,.48,.55,1.5,.22,.02);
    }));
    const foam=makeModel('折成零赔横幅碎片',(box)=>{
      box(0xd93838,0,.06,.35,1.4,.05,.65);
    });
    foam.visible=false;
    g.anchor=anchor;g.gondola=gondola;g.foam=foam;
    g.add(anchor,gondola,foam);
    return g;
  }

  // #14 极丑老鼠通缉令张贴现场（大叔由 EventNPCs 真实托管）
  function makeWantedPosterMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 极丑老鼠通缉令';
    const pole=makeModel('电线杆与抽象通缉令',(box,cyl,sph)=>{
      cyl(0x5c6670,0,1.65,0,.15,3.3);
      box(0xfff4d6,0,1.25,.18,.68,.92,.04);
      box(0xd93838,0,1.58,.21,.54,.12,.02);
      sph(0x3a3a3e,0,1.22,.22,.16,.18,.03);
      sph(0x3a3a3e,-.16,1.38,.22,.09,.09,.03);
      sph(0x3a3a3e,.16,1.38,.22,.09,.09,.03);
    });
    const stamp=makeModel('当事鼠认证章',(box,cyl,sph)=>{sph(0x7c4623,0,1.18,.24,.18,.14,.08);});
    stamp.visible=false;
    const bucketFloor=makeModel('浆糊桶',(box,cyl)=>{
      cyl(0xd8dde3,.85,.24,.65,.22,.42);
      cyl(0xfff8e6,.85,.46,.65,.19,.04);
    });
    g.pole=pole;g.stamp=stamp;g.bucketFloor=bucketFloor;
    g.add(pole,stamp,bucketFloor);
    return g;
  }

  // #15 ¥2,800 冠军贵宾犬走秀（狗主由 EventNPCs 真实托管）
  function makeChampionPoodleMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 冠军贵宾犬走秀';
    const poodle=new THREE.Group();
    poodle.position.set(.62,0,.22);
    poodle.add(makeModel('棉花糖冠军贵宾犬',(box,cyl,sph)=>{
      sph(0xffffff,0,.58,.12,.28,.26,.3);
      sph(0xffffff,0,.52,-.24,.18,.16,.24);
      sph(0xffffff,0,.86,.32,.22,.22,.22);
      sph(0xfafafa,-.2,.76,.32,.11,.18,.11);
      sph(0xfafafa,.2,.76,.32,.11,.18,.11);
      sph(0xffffff,0,.78,-.48,.14,.14,.14);
      for(const [lx,lz] of [[-.14,.18],[.14,.18],[-.14,-.28],[.14,-.28]]){
        cyl(0xf6f6f6,lx,.24,lz,.045,.42);
        sph(0xffffff,lx,.14,lz,.09,.09,.09);
      }
      box(0xffd24c,0,.74,.22,.3,.08,.3);
    }));
    const mudSpots=makeModel('泥塑破相斑点',(box,cyl,sph)=>{
      sph(0x6d3b1e,0,.64,.38,.16,.14,.16);
      sph(0x7c4623,.18,.88,.4,.12,.12,.12);
      sph(0x5e3218,-.16,.62,.25,.14,.12,.14);
      sph(0x7c4623,0,.82,-.48,.12,.12,.12);
    });
    mudSpots.visible=false;
    poodle.add(mudSpots);
    g.poodle=poodle;g.mudSpots=mudSpots;
    g.add(poodle);
    return g;
  }

  return {makeBossPPTMesh, makeBotsDeadlockMesh, makeChampionPoodleMesh, makeEggRushMesh, makeFoodPhotoMesh, makeRainPuddleMesh, makeSofaMoversMesh, makeStormSelfieMesh, makeWantedPosterMesh, makeWaterTruckMesh, makeWeddingConvoyMesh, makeWindowRigMesh};
})();
