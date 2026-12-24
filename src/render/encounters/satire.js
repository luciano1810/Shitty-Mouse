const SatireScene = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const makeModel=StreetModels.modelFactory('全城奇遇 · ');

  // A. 流动型讽刺街头奇遇建模（6 个）
  // 1. “防诈骗宣传车”车尾贴满零首付贷款小广告
  const makeAntiFraudVanTrim=StreetModels.trim((kit,glow)=>{
    for(const s of [-1,1]){
      RIG.addPart(kit,RIG.boxG(.03,.24,3.2),'#f4f7fa',s*.81,.78,-.04); // 白色宣传腰带
      // 车顶宣传双高音大喇叭
      RIG.addPart(kit,RIG.cylG(.20,.05,.40,12),'#d93838',s*.36,1.86,.55,P/2,0,0);
      RIG.addPart(kit,RIG.cylG(.06,.06,.16,8),'#2c333c',s*.36,1.74,.45);
    }
    RIG.addPart(kit,FORM3.bevel(.84,.05,.20,.01),'#242b33',0,1.71,.92);
    RIG.addPart(glow,FORM3.bevel(.34,.11,.16,.02),'#288cff',-.22,1.79,.92);
    RIG.addPart(glow,FORM3.bevel(.34,.11,.16,.02),'#ff3228',.22,1.79,.92);
  });
  function makeAntiFraudVanMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 反诈宣传车与贷款小广告';
    const van=new THREE.Group();
    van.add(StreetModels.vehicle('van','#285894',RoadFleet.variants.campaign));
    van.add(makeAntiFraudVanTrim());
    const flyers=makeModel('车尾贷款小广告墙',(box)=>{
      for(let i=-2;i<=2;i++)box(i%2?0xffe159:0xff7896,i*.26,.92,-1.89,.22,.32,.03);
    });
    g.van=van;g.flyers=flyers;g.add(van,flyers);
    return g;
  }

  // 2. 潮湾保险“理赔一百万”巨型支票公关花车
  const makeGiantCheckCarTrim=StreetModels.trim((trim)=>{
    for(const s of [-1,1])RIG.addPart(trim,RIG.boxG(.03,.10,3.6),'#e0ae38',s*.83,.72,-.04);
  });
  function makeGiantCheckCarMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 潮湾保险百万支票花车';
    const van=new THREE.Group();
    van.add(StreetModels.vehicle('pickup','#1e3758',RoadFleet.variants.cheque));
    van.add(makeGiantCheckCarTrim());
    const check=makeModel('两米巨型泡沫支票',(box)=>{
      box(0xd9a834,0,1.78,-.88,.18,1.42,2.82); // 金色支票外框
      box(0xfcf6e3,0,1.78,-.88,.19,1.32,2.70);
      box(0xd93838,.105,2.02,-.88,.03,.30,1.82); // 正面“理赔一百万”红字
      box(0x28323e,-.105,1.78,-.88,.03,.86,2.22); // 背面密密麻麻免责条款
    });
    g.van=van;g.check=check;g.add(van,check);
    return g;
  }

  // 3. 年薪三十万“宠物情绪心理师”遛狗现场（心理师由 EventNPCs 真实托管）
  function makePetTherapistMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 宠物情绪心理师';
    const dog=makeModel('接受疏导柴犬',(box,cyl,sph)=>{
      box(0xd9943b,0,.34,.45,.3,.26,.62);
      sph(0xd9943b,0,.52,.78,.16,.15,.16);
      box(0xc88228,-.09,.68,.78,.06,.14,.04);
      box(0xc88228,.09,.68,.78,.06,.14,.04);
    });
    g.dog=dog;g.add(dog);
    return g;
  }

  // 4. “迎接检查把落叶扫去隔壁区”环卫分界线
  const sweeperBody=StreetModels.template(()=>{
    const body=new THREE.Group();
    const paint=[],trim=[],glass=[],lights=[];
    RIG.addPart(paint,FORM3.bevel(1.26,.82,1.12,.06),'#2aa56b',0,.76,-.42); // 后垃圾集尘箱
    RIG.addPart(paint,FORM3.bevel(1.18,.52,.86,.05),'#edf3f7',0,.62,.52); // 前驾驶室下体
    RIG.addPart(paint,FORM3.bevel(1.14,.10,.88,.03),'#2aa56b',0,1.72,.44); // 车顶盖
    RIG.addPart(trim,FORM3.bevel(1.22,.16,2.08,.03),'#272d36',0,.34,-.02); // 底盘保险杠
    RIG.addPart(glass,RIG.boxG(1.02,.76,.04),'#284454',0,1.26,.94,-.14,0,0); // 弧倾全景前风挡
    for(const s of [-1,1]){
      RIG.addPart(glass,RIG.boxG(.04,.70,.72),'#284454',s*.56,1.26,.46);
      RIG.addPart(trim,RIG.boxG(.06,.82,.06),'#242a32',s*.56,1.26,.86,-.12,0,0);
      RIG.addPart(trim,RIG.boxG(.06,.80,.06),'#242a32',s*.56,1.26,.08);
      // 前置双旋转扫地刷盘 + 刷臂
      RIG.addPart(trim,RIG.cylG(.32,.34,.14,14),'#e6b325',s*.48,.09,1.16);
      RIG.addPart(trim,RIG.cylG(.11,.11,.22,10),'#353d47',s*.48,.22,1.16);
      RIG.addPart(trim,RIG.boxG(.08,.06,.32),'#4d5762',s*.44,.32,.96);
      RIG.addPart(lights,FORM3.bevel(.18,.09,.04,.01),'#fff1c2',s*.38,.66,.96);
      RIG.addPart(lights,FORM3.bevel(.14,.08,.04,.01),'#ff3428',s*.44,.52,-1.0);
    }
    RIG.addPart(trim,RIG.cylG(.13,.15,.06,12),'#252c34',0,1.80,.44);
    RIG.addPart(lights,RIG.cylG(.10,.11,.15,12),'#ffae24',0,1.90,.44);
    const wMesh=new THREE.InstancedMesh(RoadModels.roadWheel(true),RoadModels.vehicleFinish(),4);
    const wm=new THREE.Matrix4(),ws=new THREE.Vector3(.18,.26,.26);
    let wi=0;
    for(const wz of [.54,-.58])for(const s of [-1,1]){
      wm.identity().scale(ws).setPosition(s*.60,.26,wz);
      wMesh.setMatrixAt(wi++,wm);
    }
    wMesh.instanceMatrix.needsUpdate=true;
    body.add(RIG.meshOf(paint,RIG.matGloss()),new THREE.Mesh(RoadModels.bakeTrim(trim,glass),RoadModels.vehicleFinish()),
      new THREE.Mesh(RIG.bake(lights),RIG.matGlow()),wMesh);
    return body;
  });
  function makeBorderSweeperMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 跨区互吹落叶环卫车';
    const body=sweeperBody();
    const sign=makeModel('行政区分界牌',(box,cyl)=>{
      cyl(0x4f5a66,1.45,.85,0,.05,1.7);
      box(0xf4f7fa,1.45,1.52,0,.78,.42,.06);
    });
    const leaves=makeModel('界线落叶堆',(box,cyl)=>{
      cyl(0xc88432,1.15,.08,.6,.65,.12);
    });
    g.body=body;g.sign=sign;g.leaves=leaves;g.add(body,sign,leaves);
    return g;
  }

  // 5. “¥68/个高山有机水果”货车现场换标造假
  function makeOrganicLabelTruckMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 高山有机贴标货车';
    const truck=StreetModels.vehicle('pickup','#3475c2',RoadFleet.variants.fruit);
    const crates=makeModel('塑料筐与金标贴纸卷',(box,cyl)=>{
      box(0x2e8b3c,-.36,1.06,-.92,.64,.36,.74);
      box(0xd93838,.36,1.06,-.92,.64,.36,.74);
      cyl(0xffd24c,0,1.32,-1.38,.22,.11,0,0,P/2); // 烫金有机标签大卷
    });
    g.truck=truck;g.crates=crates;g.add(truck,crates);
    return g;
  }

  // 6. “开业大吉”紧挨“旺铺招租”的对冲仪式
  function makeOpeningVsRentMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 开业与招租对冲现场';
    const head=makeModel('红金舞狮头',(box,cyl,sph)=>{
      sph(0xd92828,0,1.32,.65,.44,.4,.46);
      sph(0xffd24c,0,1.56,.72,.26,.15,.22);
      cyl(0xffe159,0,.58,.65,.22,.92);
    });
    const rentSign=makeModel('隔壁旺铺招租牌',(box)=>{
      box(0xd93838,1.65,1.15,0,1.15,1.85,.12);
      box(0xffe159,1.65,1.32,.08,.85,.42,.03);
    });
    g.head=head;g.rentSign=rentSign;g.add(head,rentSign);
    return g;
  }

  // B. 街头黑色幽默名场面建模（13 个）
  // 7. 支持扫码分期的“赛博算命摊”（算命师由 EventNPCs 真实托管）
  function makeCyberFortuneMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 扫码分期赛博算命摊';
    const stall=makeModel('赛博算命桌',(box)=>{
      box(0x4a3425,0,.48,0,1.35,.76,.78);
      box(0x28323e,-.25,.92,.05,.38,.06,.28); // 算命平板
    });
    const qr=makeModel('花呗分期收款码牌',(box)=>{
      box(0x2a9df4,.42,1.08,.12,.34,.46,.05);
      box(0xffffff,.42,1.12,.15,.22,.22,.02);
    });
    g.stall=stall;g.qr=qr;g.add(stall,qr);
    return g;
  }

  // 8. 付费情绪宣泄尖叫亭（¥20/分钟，社畜由 EventNPCs 真实托管）
  function makeScreamBoothMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 付费情绪宣泄尖叫亭';
    const booth=makeModel('情绪宣泄玻璃亭',(box)=>{
      box(0x3a4856,0,.18,0,1.42,.36,1.42);
      box(0x3a4856,0,2.22,0,1.46,.22,1.46);
      for(const [cx,cz] of [[-.66,-.66],[.66,-.66],[-.66,.66],[.66,.66]]){
        box(0x52657a,cx,1.2,cz,.09,1.9,.09);
      }
      box(0x3cd48c,0,2.1,.74,.95,.22,.04); // 计费灯牌
    });
    const door=makeModel('自动弹开亭门',(box)=>{box(0x9fc2d8,.55,1.18,.72,1.1,1.82,.05);});
    door.position.set(-.55,0,0);
    g.booth=booth;g.door=door;g.add(booth,door);
    return g;
  }

  // 9. “100% 中奖”暗箱磁铁抽奖摊
  function makeRiggedWheelMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 暗箱磁铁抽奖转盘';
    const stand=makeModel('抽奖摊底座与磁铁',(box)=>{
      box(0x8c3b3b,0,.48,0,1.4,.84,.82);
      box(0x28323e,0,.14,.44,.28,.16,.18); // 暗藏磁铁开关
    });
    const wheel=makeModel('谢谢惠顾大转盘',(box,cyl)=>{
      cyl(0xffe159,0,0,0,.55,.06,0,0,P/2);
      box(0xd93838,0,.04,.04,.07,.48,.04);
    });
    wheel.position.set(0,1.42,-.28);
    g.stand=stand;g.wheel=wheel;g.add(stand,wheel);
    return g;
  }

  // 10. “免费体验 1 分钟，起身需付 38 元”霸王按摩椅（被夹路人由 EventNPCs 真实托管）
  function makeTrapChairMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 霸王扫码按摩椅';
    const chair=makeModel('霸王按摩椅',(box)=>{
      box(0x28323e,0,.45,0,1.05,.62,1.28);
      box(0xc93b3b,0,1.02,-.42,1.02,.96,.28,0,0,-.22);
      box(0xff3b3b,0,1.58,-.46,.82,.26,.06); // “扫码解锁起身”红屏
    });
    g.chair=chair;g.add(chair);
    return g;
  }

  // 11. “网红排队代购加价两倍”黄牛煎饼摊（黄牛与顾客由 EventNPCs 真实托管）
  function makeScalperPancakeMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 黄牛代购煎饼摊';
    const stall=makeModel('网红煎饼摊',(box,cyl)=>{
      box(0xf4a428,0,.48,0,1.45,.92,.85);
      cyl(0x222830,0,.98,0,.38,.08);
    });
    g.stall=stall;g.add(stall);
    return g;
  }

  // 12. 网红奶茶“最后十杯”三小时长龙（排队年轻人由 EventNPCs 真实托管）
  function makeBubbleTeaLineMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 网红奶茶排队三小时';
    const sign=makeModel('限购最后十杯招牌',(box)=>{
      box(0xff7896,0,.78,0,.85,1.2,.14);
      box(0xfff5d6,0,1.15,.08,.68,.42,.04);
    });
    g.sign=sign;g.add(sign);
    return g;
  }

  // 13. “低空经济示范”信号干扰集体返航现场（老板由 EventNPCs 真实托管）
  function makeLowAltDroneMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 低空经济无人机示范';
    const boss=makeModel('廉价信号中继箱',(box)=>{
      box(0x28323e,0,.48,0,.75,.96,.52); // 信号中继箱
    });
    const drones=[];
    for(let i=0;i<6;i++){
      const d=makeModel('示范无人机_'+i,(box,cyl,sph)=>{
        box(0x222830,0,0,0,.32,.08,.32);
        sph([0xff5284,0x63f0ff,0xffe159][i%3],0,-.08,0,.1,.1,.1);
      });
      const a=i/6*TAU2;
      d.position.set(Math.cos(a)*1.4,2.6,Math.sin(a)*1.4);
      drones.push(d);g.add(d);
    }
    g.boss=boss;g.drones=drones;g.add(boss);
    return g;
  }

  // 14. “办年卡立减，退卡需移民证明”健身地推摊（推销小哥由 EventNPCs 真实托管）
  function makeGymContractMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 健身房退卡条款地推摊';
    const board=makeModel('健身办卡宣传板',(box)=>{
      box(0xd93838,0,.95,0,1.35,1.72,.12);
      box(0xffe159,0,1.35,.08,1.05,.45,.03); // 正面“立减2000”
      box(0xf4f4f0,0,.95,-.08,1.15,1.45,.03); // 背面密密麻麻退卡条款
    });
    g.board=board;g.add(board);
    return g;
  }

  // 15. “纯手工零添加 ¥58 一根”空气棉花糖
  function makeAirCottonMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · ¥58网红空气棉花糖';
    const cart=makeModel('古早棉花糖推车',(box,cyl)=>{
      box(0xff9eb8,0,.48,0,1.3,.84,.82);
      cyl(0xffffff,0,.96,0,.36,.16);
    });
    const puff=makeModel('充气感棉花糖',(box,cyl,sph)=>{sph(0xffc2d8,0,1.55,0,.52,.62,.52);});
    g.cart=cart;g.puff=puff;g.add(cart,puff);
    return g;
  }

  // 16. “AI 智绘高定证件照（¥99/张）”自助亭
  function makeAIPhotoBoothMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · AI高定证件照亭';
    const booth=makeModel('AI智绘拍照亭',(box)=>{
      box(0x2e4566,0,1.12,0,1.52,2.22,1.22);
      box(0x63f0ff,0,2.05,.63,1.2,.28,.05);
      box(0x1b2430,-.32,.98,.62,.72,1.62,.05);
    });
    const screen=makeModel('西装仓鼠精修成片',(box,cyl,sph)=>{
      box(0xf4f7fa,.38,1.25,.64,.48,.62,.04);
      sph(0xc89a64,.38,1.34,.67,.14,.14,.04);
    });
    screen.visible=false;
    g.booth=booth;g.screen=screen;g.add(booth,screen);
    return g;
  }

  // 17. “少儿体能早教班 ¥300/节教走路”体验垫（教练与家长由 EventNPCs 真实托管）
  function makeWalkClassMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · ¥300一节教走路早教垫';
    const mat=makeModel('早教体验软垫',(box)=>{
      box(0x42a8f5,0,.06,0,2.6,.12,1.6);
      box(0xffdf4f,0,.08,0,2.2,.12,.14); // 走路中线
    });
    g.mat=mat;g.add(mat);
    return g;
  }

  // 18. “三天修完”已围挡两年的长草施工护栏
  function makeTwoYearFenceMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 围挡两年的三天施工牌';
    const fence=makeModel('生锈施工围挡',(box,cyl)=>{
      box(0xf5ae29,-1.15,.48,0,.08,.96,2.1);
      box(0xf5ae29,1.15,.48,0,.08,.96,2.1);
      box(0xf5ae29,0,.48,-1.05,2.3,.96,.08);
      box(0x3a6eb8,0,1.25,-1.05,1.45,.46,.06); // “工期三天”蓝牌
      cyl(0x5b8a47,-.35,.28,.2,.18,.52); // 围挡内杂草
      cyl(0x6da34e,.45,.24,-.2,.16,.44);
      cyl(0x8c5b32,0,.58,0,.04,1.15,0,.25); // 孤零零一把铁锹
    });
    g.fence=fence;g.add(fence);
    return g;
  }

  // 19. “带病坚持微笑服务”促销小丑（小丑由 EventNPCs 真实托管）
  function makeTiredClownMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 渴望下班的微笑小丑';
    const bunch=makeModel('促销气球束',(box,cyl,sph)=>{
      cyl(0x525c66,.55,.72,0,.03,1.44);
      const cols=[0xff5252,0xffe159,0x52c878,0x42a8f5];
      for(let i=0;i<6;i++){
        const a=i/6*TAU2;
        sph(cols[i%cols.length],.55+Math.cos(a)*.3,1.5+(i%2)*.24,Math.sin(a)*.3,.18,.22,.18);
      }
    });
    g.bunch=bunch;g.add(bunch);
    return g;
  }

  // C. 天气 & 昼夜讽刺建模（6 个）
  // 20. 大雾天“能见度 2 米仍坚持拍政绩合影”剪彩团（合影团员由 EventNPCs 真实托管）
  function makeFogPhotoCrewMesh(){
    const g=new THREE.Group();
    g.name='天气奇遇 · 大雾强行拍政绩合影';
    const cam=makeModel('三脚架相机',(box,cyl)=>{
      cyl(0x28323e,0,.62,1.25,.05,1.24);
      box(0x1b2026,0,1.3,1.25,.32,.24,.28);
    });
    g.cam=cam;g.add(cam);
    return g;
  }

  // 21. 雨天“绝不调休”硬核人脸打卡点（撑伞 HR 由 EventNPCs 真实托管）
  function makeRainCheckinMesh(){
    const g=new THREE.Group();
    g.name='天气奇遇 · 雨天绝不调休打卡点';
    const kiosk=makeModel('人脸识别打卡机',(box,cyl)=>{
      cyl(0x3a4856,0,.62,0,.08,1.24);
      box(0x1f2833,0,1.35,0,.46,.62,.14);
      box(0x3cd48c,0,1.38,.08,.34,.44,.02);
    });
    g.kiosk=kiosk;g.add(kiosk);
    return g;
  }

  // 22. 高温天“心静自然凉”露天团建鸡汤课（老板与暴晒员工由 EventNPCs 真实托管）
  function makeHeatTeambuildMesh(){
    const g=new THREE.Group();
    g.name='天气奇遇 · 心静自然凉露天团建';
    const bossZone=makeModel('老板遮阳伞与冰扇',(box,cyl)=>{
      cyl(0x4f5a66,0,1.15,-.8,.06,2.3);
      cyl(0x2e82c8,0,2.3,-.8,1.25,.14); // 老板专属大遮阳伞
      cyl(0x8be4ff,.55,.65,-.45,.28,.95); // 老板专属冷风机
    });
    g.bossZone=bossZone;g.add(bossZone);
    return g;
  }

  // 23. 清晨“只收现金但找不开零钱”倔强早点摊
  function makeCashOnlyBreakfastMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 只收现金早点摊';
    const stall=makeModel('复古现金早点摊',(box,cyl)=>{
      box(0xc88e4e,0,.45,0,1.45,.88,.82);
      cyl(0xd8e2ec,-.32,1.12,0,.32,.56);
      box(0xffc64c,.35,.98,0,.52,.22,.42);
      box(0xd93838,0,1.45,-.36,.95,.32,.05); // “只收现金 谢绝扫码”
    });
    g.stall=stall;g.add(stall);
    return g;
  }

  // 24. 中午“午休半小时但规定不许闭眼”楼下折叠椅（偷睡白领由 EventNPCs 真实托管）
  function makeNoonFoldChairMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 树荫偷睡折叠椅';
    const chair=makeModel('打工人折叠午休椅',(box,cyl)=>{
      box(0x3b6594,0,.42,0,1.75,.12,.68);
      cyl(0x526070,-.72,.21,0,.04,.44);cyl(0x526070,.72,.21,0,.04,.44);
      box(0xffffff,-.55,.52,0,.22,.05,.38); // 画着睁眼的眼罩与枕头
    });
    g.chair=chair;g.add(chair);
    return g;
  }

  // 25. 深夜“每三分钟插播潮湾保险广告”免费露天电影
  function makeAdMovieMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 全是广告的免费电影幕';
    const screen=makeModel('广场放映银幕',(box)=>{
      box(0x3a4856,-1.65,1.35,0,.12,2.7,.12);
      box(0x3a4856,1.65,1.35,0,.12,2.7,.12);
      box(0xffc61a,0,1.68,0,3.1,1.75,.06); // 全屏黄色保险广告
    });
    const blackOut=makeModel('断电黑屏幕布',(box)=>{box(0x181c22,0,1.68,.04,3.06,1.7,.03);});
    blackOut.visible=false;
    g.screen=screen;g.blackOut=blackOut;g.add(screen,blackOut);
    return g;
  }

  // D. 室内黑色幽默多分支建模（6 个）
  function makeCafeLatteMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · ¥88手冲拉花大师';
    const bar=makeModel('精品手冲吧台',(box,cyl)=>{
      box(0x5c3c24,0,.46,0,1.75,.92,.78);
      cyl(0xfafafa,0,1.02,.1,.18,.18);
    });
    g.bar=bar;g.add(bar);
    return g;
  }

  function makeOfficeCoffeeLimitMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 限额半杯抠门咖啡机';
    const mach=makeModel('刷工牌限额咖啡机',(box)=>{
      box(0x222830,0,.65,0,1.15,1.3,.78);
      box(0xff3b3b,0,1.05,.41,.68,.24,.04); // “每日限额 0.5 杯”
    });
    const foam=makeModel('溢出咖啡杯阵',(box,cyl)=>{cyl(0x6e3f1f,0,.04,0,1.65,.05);});
    foam.visible=false;
    g.mach=mach;g.foam=foam;g.add(mach,foam);
    return g;
  }

  function makeMallGuardMannequinMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 省电不开空调打盹保安';
    // 3 座精致橱窗服装展示架（木质底座 + 镀铬支架 + 挂衣横杆与陈列帽托，绝不用粗糙圆柱小人假人！）；真保安由 EventNPCs 真实托管！
    const dummies=[];
    const clothCols=[0xd85c72,0x3b78b8,0xd9a838];
    for(let i=0;i<3;i++){
      const d=makeModel('橱窗服装展示架_'+i,(box,cyl)=>{
        cyl(0x3a2e25,0,.05,0,.28,.10);             // 木质圆形底座
        cyl(0xc8d2da,0,.76,0,.035,1.42);           // 镀铬立柱
        box(0xc8d2da,0,1.42,0,.56,.04,.04);        // 挂衣横杆
        box(clothCols[i],0,1.08,0,.44,.64,.14);    // 悬垂成衣
        box(0xf5efe0,0,1.34,0,.22,.12,.16);        // 领口衬衣
        cyl(0x28323e,0,1.56,0,.14,.10);            // 顶部试戴帽托
      });
      d.position.set((i-1.5)*.86,0,0);
      dummies.push(d);g.add(d);
    }
    g.dummies=dummies;
    return g;
  }

  function makeHotelWaxDessertMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 严禁食用的纯蜡甜品塔';
    const tower=makeModel('蜡质奢华甜品塔',(box,cyl)=>{
      cyl(0xd8e2ec,0,.45,0,.68,.9);
      for(let i=0;i<4;i++)cyl(0x5c2e14,0,1.02+i*.26,0,.52-i*.1,.22);
    });
    g.tower=tower;g.add(tower);
    return g;
  }

  function makeGymSlackingCoachMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 全程刷手机的私教角落';
    const balls=[];
    const cols=[0xff5e8a,0x42a8f5,0x6bd46b,0xffd24c];
    for(let i=0;i<4;i++){
      const b=makeModel('健身瑜伽球_'+i,(box,cyl,sph)=>{sph(cols[i],0,.42,0,.42,.42,.42);});
      b.position.set((i-1.5)*.82,0,0);
      balls.push(b);g.add(b);
    }
    g.balls=balls;
    return g;
  }

  function makeAptMahjongMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 自动麻将桌自摸清一色';
    const table=makeModel('自动麻将桌',(box)=>{
      box(0x28323e,0,.38,0,.48,.76,.48);
      box(0x2d8a58,0,.78,0,1.45,.12,1.45);
      box(0xf4f4f0,0,.86,0,.95,.05,.95);
    });
    g.table=table;g.add(table);
    return g;
  }

  return {makeAIPhotoBoothMesh, makeAdMovieMesh, makeAirCottonMesh, makeAntiFraudVanMesh, makeAptMahjongMesh, makeBorderSweeperMesh, makeBubbleTeaLineMesh, makeCafeLatteMesh, makeCashOnlyBreakfastMesh, makeCyberFortuneMesh, makeFogPhotoCrewMesh, makeGiantCheckCarMesh, makeGymContractMesh, makeGymSlackingCoachMesh, makeHeatTeambuildMesh, makeHotelWaxDessertMesh, makeLowAltDroneMesh, makeMallGuardMannequinMesh, makeNoonFoldChairMesh, makeOfficeCoffeeLimitMesh, makeOpeningVsRentMesh, makeOrganicLabelTruckMesh, makePetTherapistMesh, makeRainCheckinMesh, makeRiggedWheelMesh, makeScalperPancakeMesh, makeScreamBoothMesh, makeTiredClownMesh, makeTrapChairMesh, makeTwoYearFenceMesh, makeWalkClassMesh};
})();
