const SatireScene = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const makeModel=StreetModels.modelFactory('全城奇遇 · ');
  const print=EncounterPrint;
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
      for(const x of [-.107,.107])box(0x1c3544,x,1.78,-.88,.027,1.28,2.63);
    });
    // 支票绕货斗中心转动，翻面时不会跑到驾驶室上。
    const pivot=new THREE.Group();
    pivot.position.z=-.88;check.position.z=.88;pivot.add(check);
    print(check,2.61,1.263,.125,1.78,-.88,'#153247','#ae332b',['潮湾保险  •  特别理赔','理赔一百万','保单编号   00001250'],P/2);
    print(check,2.61,1.263,-.125,1.78,-.88,'#1e3747','#386071',['赔付说明','实际赔付 ¥12.50','其余为精神额度'],-P/2);
    g.van=van;g.check=pivot;g.add(van,pivot);
    return g;
  }

  // 3. 年薪三十万“宠物情绪心理师”遛狗现场（心理师由 EventNPCs 真实托管）
  function makePetTherapistMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 宠物情绪心理师';
    const dog=encounterPet(makeModel)('接受疏导柴犬',0xd79643,0x834129,0x37918b);
    dog.scale.set(1.19,1.36,1.212);
    dog.position.z=.374;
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
      RIG.addPart(trim,RIG.cylG(.29,.34,.099,18),'#343e45',s*.48,.063,1.16);
      trim.at(-1).finish=SURFACE3.codes.rubber;
      RIG.addPart(trim,RIG.cylG(.251,.296,.054,18),'#e6b325',s*.48,.132,1.16);
      for(let j=0;j<12;j++){
        const a=j*P/6;
        RIG.addPart(trim,RIG.boxG(.046,.082,.043),'#667379',s*.48+.313*Math.cos(a),.062,1.16+.313*Math.sin(a),0,-a,-.35);
      }
      RIG.addPart(trim,RIG.boxG(.024,.062,1.003),'#ffdda2',s*.632,.972,-.423);
      for(let j=0;j<5;j++)RIG.addPart(trim,RIG.boxG(.019,.032,.293),'#24323a',s*.63,.641+.052*j,-.659);
      RIG.addPart(trim,RIG.boxG(.029,.063,.166),'#c5d3cf',s*.59,.811,.248);
      RIG.addPart(trim,RIG.boxG(.176,.033,.049),'#283644',s*.616,1.531,.832);
      RIG.addPart(trim,FORM3.bevel(.079,.196,.081,.017),'#283644',s*.676,1.45,.834);
      RIG.addPart(trim,RIG.cylG(.11,.11,.22,10),'#353d47',s*.48,.22,1.16);
      RIG.addPart(trim,RIG.boxG(.08,.06,.32),'#4d5762',s*.44,.32,.96);
      RIG.addPart(lights,FORM3.bevel(.18,.09,.04,.01),'#fff1c2',s*.38,.66,.96);
      RIG.addPart(lights,FORM3.bevel(.14,.08,.04,.01),'#ff3428',s*.44,.52,-1.0);
    }
    RIG.addPart(trim,RIG.cylG(.13,.15,.06,12),'#252c34',0,1.80,.44);
    RIG.addPart(lights,RIG.cylG(.10,.11,.15,12),'#ffae24',0,1.90,.44);
    const wMesh=RoadModels.runningGear({tire:.18,R:.26,axles:[-.58,.54],track:.60});
    body.add(RIG.meshOf(paint,RIG.matGloss()),new THREE.Mesh(RoadModels.bakeTrim(trim,glass),RoadModels.vehicleFinish()),
      new THREE.Mesh(RIG.bake(lights),RIG.matGlow()),wMesh);
    return body;
  });
  function makeBorderSweeperMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 跨区互吹落叶环卫车';
    const body=sweeperBody();
    const sign=makeModel('行政区分界牌',(box,cyl)=>{
      cyl(0x4f5a66,1.45,.664,0,.05,1.328);
      cyl(0x324054,1.45,.044,0,.172,.088);
      box(0x273c4c,1.45,1.52,0,.78,.42,.06);
    });
    const leaves=makeModel('界线落叶堆',(box,cyl,sph,form,coat)=>{
      coat('foliage',()=>{
        for(let j=0;j<31;j++){
          const a=j*2.4,r=.094*Math.sqrt(j);
          form(FORM3.loft('z',[[-.128,.009,.004,0,.017],[-.01,.066,.012],[.119,.006,.003,0,.022]],5),
            [0x976137,0xdd9f3f,0xcb6b34,0x9f9839][j%4],1.15+Math.cos(a)*r,.023+(1-r*1.67)*.113,.6+Math.sin(a)*r,a*2,.312*j);
        }
      });
    });
    for(const r of [-1,1])print(sign,.751,.397,1.45,1.52,.034*r,'#214255','#29675f',['市政环卫','区界','分段保洁'],r>0?0:P);
    g.body=body;g.sign=sign;g.leaves=leaves;g.add(body,sign,leaves);
    return g;
  }

  // 5. “¥68/个高山有机水果”货车现场换标造假
  function makeOrganicLabelTruckMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 高山有机贴标货车';
    const truck=StreetModels.vehicle('pickup','#3475c2',RoadFleet.variants.fruit);
    const crates=makeModel('塑料筐与金标贴纸卷',(box,cyl,sph,form,coat)=>{
      const {crate}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        crate(s*.36,.88,-.92,.637,.363,.717,s<0?0x388555:0xb63536);
        for(let i=0;i<12;i++)sph([0x9caf55,0xe48439,0xb44436][i%3],s*.36+(i%3-1)*.17,1.207+Math.sin(i)*.03,-1.172+Math.floor(i/3)*.165,.091,.089,.087);
      }
      cyl(0xeeba4e,0,1.117,-1.361,.224,.114,0,0,P/2);
      cyl(0x865726,0,1.117,-1.361,.079,.119,0,0,P/2);
    });
    g.truck=truck;g.crates=crates;g.add(truck,crates);
    return g;
  }

  // 6. “开业大吉”紧挨“旺铺招租”的对冲仪式
  function makeOpeningVsRentMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 开业与招租对冲现场';
    const head=makeModel('红金舞狮头',(box,cyl,sph,form,coat)=>{
      const {wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
      coat('cloth',()=>{
        lathe(0xbd4935,0,0,.65,[[.064,.29],[.142,.317],[.624,.258],[1.14,.263]],16);
        for(let i=0;i<6;i++)cyl(i%2?0xffcb61:0xe27e41,0,.326+i*.134,.65,.281,.056);
        sph(0xc53933,0,1.303,.612,.404,.379,.406);
        sph(0xeeaa39,0,1.511,.63,.263,.151,.224);
        for(const s of [-1,1]){
          sph(0xffdd83,s*.287,1.523,.704,.153,.119,.114);
          sph(0xfce6cd,s*.197,1.395,.911,.176,.177,.156);
          sph(0x383430,s*.193,1.411,1.033,.108,.109,.059);
          sph(0xfff5d6,s*.167,1.452,1.082,.034,.039,.019);
          wire(0xc34c3d,.035,[[s*.034,1.502,.981],[s*.172,1.586,.987],[s*.332,1.54,.903]],'cloth');
        }
        sph(0xda8336,0,1.233,.977,.177,.075,.117);
        sph(0x7d3231,0,1.127,.949,.253,.103,.122);
        for(let j=-4;j<=4;j++)cyl(0xffe2ae,j*.049,.981-.012*Math.abs(j),1.006-.036*Math.abs(j),.028,.236);
      });
    });
    const rentSign=makeModel('隔壁旺铺招租牌',(box)=>{
      for(const x of [1.24,2.06]){
        box(0x493a35,x,.145,0,.08,.29,.092);
        box(0x493a35,x,.029,0,.12,.058,.45);
      }
      box(0xd93838,1.65,1.15,0,1.15,1.85,.12);
      box(0xffe159,1.65,1.32,.08,.85,.42,.03);
    });
    print(rentSign,.83,.40,1.65,1.32,.099,'#fee096','#a4261f','旺铺招租');
    print(rentSign,1,.56,1.65,.716,.064,'#952e26','#ffd169','即日交铺');
    g.head=head;g.rentSign=rentSign;g.add(head,rentSign);
    return g;
  }

  // B. 街头黑色幽默名场面建模（13 个）
  // 7. 支持扫码分期的“赛博算命摊”（算命师由 EventNPCs 真实托管）
  function makeCyberFortuneMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 扫码分期赛博算命摊';
    const stall=makeModel('赛博算命桌',(box,cyl,sph,form,coat)=>{
      const {pad,wire,trestle,controls}=EncounterCraft(box,cyl,sph,form,coat);
      trestle(0,.788,0,1.35,.78);
      coat('wood',()=>pad(0x633e2a,0,.823,0,1.35,.074,.78));
      coat('cloth',()=>{
        pad(0x3a3657,0,.87,0,1.34,.022,.784);
        for(let i=-5;i<=5;i++){
          pad(i%2?0x4a3c62:0x36334b,.117*i,.633,.367,.142,.486,.088,i%2?.18:-.18);
          box(0xc08e52,.117*i,.433,.414,.123,.028,.008);
        }
      });
      controls(-.266,1.008,-.176,.391,.267);
      for(let i=0;i<3;i++){
        box(0xdbc39a,-.235+.132*i,.889,.136,.113,.014,.196,i*.184);
        box(0x95332c,-.235+.132*i,.899,.136,.047,.008,.071,i*.184,.11);
      }
    });
    const qr=makeModel('花呗分期收款码牌',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x368baf,0,.23,0,.339,.46,.048);
      box(0xfff5db,0,.268,.024,.241,.236,.012);
      for(let i=0;i<8;i++)for(let j=0;j<8;j++){
        if((i*13+j*27+i*j*7)%11>5)box(0x27373d,.028*(i-3.5),.268+.028*(j-3.5),.032,.027,.027,.005);
      }
      box(0xdae8e6,0,.066,.026,.234,.021,.008);
    });
    qr.position.set(.423,.877,.122);
    g.stall=stall;g.qr=qr;g.add(stall,qr);
    return g;
  }

  // 8. 付费情绪宣泄尖叫亭（¥20/分钟，社畜由 EventNPCs 真实托管）
  const boothPane=StreetModels.template(()=>encounterGlass(.021,1.122,1.201,0xa6d5dc,.23));
  const boothWindow=StreetModels.template(()=>encounterGlass(1.052,1.238,.019,0x83c6cd,.276));
  function makeScreamBoothMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 付费情绪宣泄尖叫亭';
    const booth=makeModel('情绪宣泄玻璃亭',(box,cyl,sph,form,coat)=>{
      const {pad,controls,grille}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0x3a4856,0,.181,0,1.417,.361,1.417);
        pad(0x435262,0,2.213,0,1.451,.221,1.461);
        for(const s of [-1,1]){
          for(const j of [-1,1])pad(0x516a78,s*.648,1.212,j*.648,.098,1.878,.093);
          pad(0x344957,s*.659,.65,0,.057,.634,1.31);
          pad(0x415665,s*.659,1.889,0,.058,.082,1.274);
        }
        pad(0x233843,0,1.17,-.644,1.249,1.899,.089);
      });
      pad(0x3c967f,0,2.1,.74,.95,.22,.04);
      controls(0,1.41,-.564,.758,.528);
      grille(0,.778,-.593,.878,.324,6);
      pad(0x97624d,0,.557,-.426,.713,.38,.376);
    });
    const door=new THREE.Group();
    const leaf=makeModel('自动弹开亭门',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        pad(0x6d929a,s*.551,1.172,0,.065,1.783,.062);
        pad(0x4f7986,0,1.18+s*.886,0,1.124,.069,.061);
      }
      pad(0x547e8b,0,.566,0,1.093,.531,.066);
      pad(0xcee3d5,.417,1.222,.053,.046,.374,.067);
      pad(0x668990,0,1.426,0,1.06,.031,.045);
    });
    leaf.position.x=.551;
    const glass=boothWindow();
    glass.position.set(.551,1.428,0);
    door.add(leaf,glass);
    door.position.set(-.551,0,.691);
    for(const s of [-1,1]){
      const side=boothPane();side.position.set(s*.653,1.52,0);booth.add(side);
    }
    print(booth,.931,.206,0,2.1,.764,'#113842','#a6f6cf','尖叫亭  ¥20 / 分');
    g.booth=booth;g.door=door;g.add(booth,door);
    return g;
  }

  // 9. “100% 中奖”暗箱磁铁抽奖摊
  function makeRiggedWheelMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 暗箱磁铁抽奖转盘';
    const stand=makeModel('抽奖摊底座与磁铁',(box,cyl,sph,form,coat)=>{
      const {cart,controls}=EncounterCraft(box,cyl,sph,form,coat);
      cart(0,0,1.4,.9,.82,0x9e3834);
      box(0x344652,0,1.208,-.339,.079,.67,.07);
      controls(0,.481,.407,.457,.283);
      box(0x27383f,0,.143,.412,.279,.116,.174);
    });
    const wheel=makeModel('谢谢惠顾大转盘',(box,cyl,sph,form,coat)=>{
      cyl(0xa72e32,0,0,0,.55,.079,0,0,P/2);
      cyl(0xf5c34e,0,0,.041,.492,.034,0,0,P/2);
      for(let j=0;j<12;j++){
        const a=P*j/6,x=Math.sin(a),y=Math.cos(a);
        box(0x822d25,x*.271,y*.271,.063,.018,.432,.011,0,-a);
        box(j===0?0xcb3739:0x976040,.346*Math.sin(a+.22),.346*Math.cos(a+.22),.066,.078,.117,.012,0,-a-.22);
        sph(0xffebc7,.516*x,.516*y,.043,.021,.021,.012);
      }
      cyl(0x374652,0,0,.074,.124,.065,0,0,P/2);
    });
    wheel.position.set(0,1.42,-.28);
    g.stand=stand;g.wheel=wheel;g.add(stand,wheel);
    return g;
  }

  // 10. “免费体验 1 分钟，起身需付 38 元”霸王按摩椅（被夹路人由 EventNPCs 真实托管）
  function makeTrapChairMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 霸王扫码按摩椅';
    const chair=makeModel('霸王按摩椅',(box,cyl,sph,form,coat)=>{
      const {pad,controls}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x232f3d,0,.246,0,.891,.492,1.006);
      coat('cloth',()=>{
        pad(0x663640,0,.564,.103,.828,.293,.858);
        pad(0x883b42,0,1.021,-.414,.949,.962,.256,0,0,-.22);
        for(const s of [-1,1]){
          pad(0xac4945,s*.362,1.043,-.286,.15,.808,.23,0,0,-.216);
          pad(0x34424e,s*.433,.542,.114,.184,.72,1.047);
          pad(0x944b4b,s*.193,.415,.57,.344,.467,.141,0,0,-.17);
          for(let i=0;i<3;i++)pad(0x974144,s*.157,.892+i*.158,-.27-i*.035,.289,.14,.103,0,0,-.22);
        }
      });
      pad(0xa92831,0,1.58,-.46,.82,.26,.061);
      controls(.432,.729,.629,.154,.244);
    });
    print(chair,.802,.239,0,1.58,-.425,'#9f2b29','#fff1af','起身服务 ¥38');
    g.chair=chair;g.add(chair);
    return g;
  }

  // 11. “网红排队代购加价两倍”黄牛煎饼摊（黄牛与顾客由 EventNPCs 真实托管）
  function makeScalperPancakeMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 黄牛代购煎饼摊';
    const stall=makeModel('网红煎饼摊',(box,cyl,sph,form,coat)=>{
      const {cart,bottle,pad}=EncounterCraft(box,cyl,sph,form,coat);
      cart(0,0,1.446,.94,.852,0xd5752d,0xe3bd78);
      cyl(0x272b32,-.122,.977,0,.38,.079);
      cyl(0xdab257,-.122,1.025,0,.343,.016);
      for(let i=0;i<13;i++){
        const a=i*2.4,r=.07*Math.sqrt(i);
        box(i%2?0x608334:0x933f28,-.122+r*Math.sin(a),1.042,r*Math.cos(a),.059,.012,.018,a);
      }
      bottle(.531,.94,-.226,0x963c2b,.267);
      bottle(.31,.94,-.226,0xcda44b,.294);
      pad(0x562e28,.463,.99,.163,.375,.091,.236);
      for(let i=0;i<4;i++)pad(0xe1ae5c,.453,1.066+i*.045,.17,.283,.044,.176,i*.22);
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
      for(const x of [-.32,.32]){
        box(0x253341,x,.124,0,.06,.248,.08);
        box(0x253341,x,.025,0,.1,.05,.38);
      }
    });
    print(sign,.66,.397,0,1.15,.104,'#fff3d6','#982f4d','每日限购');
    print(sign,.754,.582,0,.551,.075,'#8b3050','#bc466d',['海盐奶茶','最后十杯','手煮珍珠  •  限量供应']);
    g.sign=sign;g.add(sign);
    return g;
  }

  // 13. “低空经济示范”信号干扰集体返航现场（老板由 EventNPCs 真实托管）
  function makeLowAltDroneMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 低空经济无人机示范';
    const boss=makeModel('廉价信号中继箱',(box,cyl,sph,form,coat)=>{
      const {pad,controls,grille,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0x334859,0,.48,0,.75,.96,.52);
        for(const y of [.064,.886])pad(0x516677,0,y,0,.768,.058,.542);
      });
      controls(0,.63,.268,.599,.354);
      grille(0,.274,.26,.56,.236,5);
      for(const s of [-1,1])wire(0x273d50,.011,[[s*.269,.83,-.151],[s*.312,1.235,-.21]],'rubber',false);
    });
    const drones=[];
    for(let i=0;i<6;i++){
      const d=makeModel('示范无人机_'+i,(box,cyl,sph,form,coat)=>{
        const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
        pad(0x34414a,0,0,0,.198,.08,.264);
        coat('gloss',()=>sph([0xee4574,0x5cbdbe,0xe9b538][i%3],0,-.063,0,.085,.065,.083));
        for(const s of [-1,1])for(const j of [-1,1]){
          wire(0x333f48,.014,[[s*.068,0,j*.081],[s*.183,.025,j*.185]],'metal',false);
          cyl(0x5c676b,s*.182,.029,j*.186,.034,.052);
          box(0x252f37,s*.182,.066,j*.186,.217,.012,.032,s*j*.67);
        }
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
      for(const x of [-.55,.55]){
        box(0x273d4a,x,.05,0,.14,.098,.42);
        box(0xf4bb49,x,.115,0,.077,.046,.19);
      }
      box(0xf4f4f0,0,.95,-.08,1.15,1.45,.03); // 背面密密麻麻退卡条款
    });
    print(board,1.02,.413,0,1.35,.099,'#ffdf53','#932435','办卡季');
    print(board,1.164,.78,0,.684,.066,'#192e4c','#bf3534',
      ['潮湾健身  •  年卡','立减 2000','今日开练    /    会员招募']);
    print(board,1.08,1.355,0,.95,-.099,'#19384a','#af2f29',
      ['退卡须知','须出示移民证明','以柜台审核结果为准'],P);
    g.board=board;g.add(board);
    return g;
  }

  // 15. “纯手工零添加 ¥58 一根”空气棉花糖
  function makeAirCottonMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · ¥58网红空气棉花糖';
    const cart=makeModel('古早棉花糖推车',(box,cyl,sph,form,coat)=>{
      const {cart,lathe,bottle}=EncounterCraft(box,cyl,sph,form,coat);
      cart(0,0,1.304,.902,.826,0xb85572,0xe0919a);
      coat('metal',()=>lathe(0xd8d9c8,0,.902,0,[[0,.249],[.053,.305],[.154,.361],[.176,.348]],16));
      cyl(0xa0a9ad,0,1.083,0,.333,.018);
      cyl(0xf4d3a3,0,1.198,0,.021,.334,0,-.143);
      for(const s of [-1,1])bottle(s*.48,.902,-.101,s<0?0xb54665:0x75b5a1,.242);
    });
    const puff=makeModel('充气感棉花糖',(box,cyl,sph,form,coat)=>{
      coat('matte',()=>{
        sph(0xf6b0c8,0,0,0,.427,.539,.412);
        for(let i=0;i<10;i++){
          const a=i*2.4;
          sph([0xf7c2d7,0xe795b2,0xffcfd6][i%3],Math.sin(a)*.27,(i-4.5)*.075,.264*Math.cos(a),.224,.271,.229);
        }
      });
    });
    puff.position.y=1.636;
    print(cart,1.081,.48,0,.524,.415,'#a73260','#f7dfc5','手作棉花糖 ¥58');
    g.cart=cart;g.puff=puff;g.add(cart,puff);
    return g;
  }

  // 16. “AI 智绘高定证件照（¥99/张）”自助亭
  function makeAIPhotoBoothMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · AI高定证件照亭';
    const booth=makeModel('AI智绘拍照亭',(box,cyl,sph,form,coat)=>{
      const {pad,grille,controls}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x304762,.438,1.12,0,.631,2.218,1.202);
      pad(0x294458,-.713,1.116,0,.083,2.221,1.212);
      pad(0x1c2d43,0,1.105,-.571,1.476,2.132,.086);
      pad(0x253a4a,0,.08,0,1.5,.16,1.214);
      pad(0x438891,0,2.05,0,1.509,.353,1.282);
      coat('cloth',()=>{
        for(let i=0;i<6;i++)pad(i%2?0x944456:0xad5261,-.615+i*.078,1.084,.551,.101,1.536,.091,i%2?.38:-.38);
        pad(0xab8a6f,-.331,.395,-.199,.664,.441,.523);
      });
      controls(.451,.667,.611,.431,.332);
      grille(.455,.302,.609,.333,.138,4);
      cyl(0x1b2936,.454,1.732,.632,.084,.061,0,0,P/2);
      cyl(0x72adc1,.454,1.732,.666,.043,.038,0,0,P/2);
    });
    const screen=makeModel('西装仓鼠精修成片',(box,cyl,sph,form,coat)=>{
      box(0xfff4de,.441,1.251,.637,.493,.619,.031);
      coat('cloth',()=>{
        box(0x385064,.441,1.059,.664,.315,.152,.026);
        for(const s of [-1,1])box(0xe9e3d8,.441+s*.056,1.082,.681,.055,.118,.021,0,-s*.617);
      });
      sph(0xc79760,.441,1.265,.658,.148,.145,.042);
      for(const s of [-1,1]){
        sph(0x996136,.441+s*.118,1.384,.667,.058,.056,.029);
        sph(0x282922,.441+s*.061,1.284,.696,.015,.019,.01);
        sph(0xffefce,.441+s*.05,1.213,.696,.055,.053,.014);
      }
      sph(0x9f4645,.441,1.233,.711,.023,.016,.009);
    });
    screen.visible=false;
    print(booth,1.167,.255,0,2.05,.659,'#193752','#9ffff5','智绘证件照 ¥99');
    g.booth=booth;g.screen=screen;g.add(booth,screen);
    return g;
  }

  // 17. “少儿体能早教班 ¥300/节教走路”体验垫（教练与家长由 EventNPCs 真实托管）
  function makeWalkClassMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · ¥300一节教走路早教垫';
    const mat=makeModel('早教体验软垫',(box,cyl,sph,form,coat)=>{
      const {pad,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('rubber',()=>{
        pad(0x326487,0,.048,0,2.588,.096,1.591);
        for(let i=-1;i<=1;i++)pad(i?0x52a5c3:0x4f8fb2,i*.827,.106,0,.812,.062,1.514);
        box(0xf1cd63,0,.138,0,2.362,.009,.049);
      });
      fine('plastic',()=>{
        for(let i=0;i<8;i++){
          const s=i%2?-1:1,x=(i-3.5)*.286;
          sph(0xf1d4a8,x,.142,s*.231,.112,.007,.052);
          for(let j=-1;j<=1;j++)sph(0xf1d4a8,x+.126,.142,s*.231+j*.036,.019,.007,.017);
        }
      });
    });
    g.mat=mat;g.add(mat);
    return g;
  }

  // 18. “三天修完”已围挡两年的长草施工护栏
  function makeTwoYearFenceMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 围挡两年的三天施工牌';
    const fence=makeModel('生锈施工围挡',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        for(const s of [-1,1]){
          for(const v of [-.965,.957]){
            box(0x98633d,s*1.127,.49,v,.068,.958,.08);
            pad(0x35424b,s*1.127,.044,v,.203,.088,.189);
          }
          for(const h of [.134,.849]){
            box(0xe79229,s*1.135,h,0,.071,.143,2.097);
            box(0xe8a63c,0,h,-1.049,2.3,.143,.08);
          }
          for(let j=-4;j<=4;j++){
            box(0xc47228,s*1.129,.497,j*.212,.043,.657,.052);
            box(0x3b3d3c,s*1.137,.855,j*.212,.074,.143,.106,0,0,.238);
          }
        }
        for(let j=-5;j<=5;j++)box(0xb46a2d,j*.206,.49,-1.05,.049,.687,.043);
        pad(0x294765,0,1.25,-1.05,1.45,.46,.06);
        for(const x of [-.59,.59])box(0x66615b,x,.981,-1.05,.063,.245,.045);
      });
      for(let i=0;i<19;i++){
        const a=i*2.4,r=.145*Math.sqrt(i);
        const x=Math.cos(a)*r,z=Math.sin(a)*r,h=.285+.356*(i%5)/4;
        wire(i%2?0x628348:0x95a748,[.023,.043,.003],[[x,.002,z],[x,h*.63,z+.01],[x+.204*Math.sin(i),h,z+.128]],'foliage');
      }
      wire(0x93613c,.029,[[-.106,.08,0],[.159,1.128,0]],'wood',false);
      pad(0x606559,-.106,.136,0,.243,.263,.044,0,-.208);
    });
    print(fence,1.416,.439,0,1.25,-1.016,'#16437c','#f4e8c3','计划工期  •  三天');
    g.fence=fence;g.add(fence);
    return g;
  }

  // 19. “带病坚持微笑服务”促销小丑（小丑由 EventNPCs 真实托管）
  function makeTiredClownMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 渴望下班的微笑小丑';
    const bunch=makeModel('促销气球束',(box,cyl,sph,form,coat)=>{
      const {wire,lathe}=EncounterCraft(box,cyl,sph,form,coat);
      cyl(0x525c66,.55,.427,0,.027,.853);
      cyl(0x354451,.55,.041,0,.198,.082);
      const cols=[0xe6494a,0xf8c756,0x449c77,0x508dae];
      for(let i=0;i<6;i++){
        const a=i/6*TAU2,x=.55+.32*Math.cos(a),z=.32*Math.sin(a),y=1.48+(i%2)*.243;
        coat('gloss',()=>lathe(cols[i%4],x,y,z,[[-.231,.007],[-.125,.133],[.063,.182],[.178,.121],[.213,.059]],12));
        wire(0xd5cfa7,.006,[[.55,.808,0],[x,y-.212,z]],'cloth',false);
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
    const cam=makeModel('三脚架相机',(box,cyl,sph,form,coat)=>{
      const {wire,pad,lathe}=EncounterCraft(box,cyl,sph,form,coat);
      for(let i=0;i<3;i++){
        const a=i*TAU2/3;
        wire(0x383f42,[.014,.024,.038],[[.37*Math.sin(a),.01,1.25+.37*Math.cos(a)],[.174*Math.sin(a),.52,1.25+.174*Math.cos(a)],[0,1.125,1.25]],'metal',false);
      }
      cyl(0x414954,0,1.088,1.25,.078,.281);
      pad(0x2b3237,0,1.296,1.25,.334,.213,.211);
      pad(0x48525b,.029,1.417,1.25,.127,.054,.095);
      lathe(0x293037,.034,1.299,1.086,[[-.113,.091],[-.048,.115],[.08,.074]],14,0,0,P/2);
      coat('glass',()=>cyl(0x427683,.034,1.299,.969,.074,.013,0,0,P/2));
      pad(0x658ca0,-.031,1.299,1.362,.186,.123,.017);
    });
    g.cam=cam;g.add(cam);
    return g;
  }

  // 21. 雨天“绝不调休”硬核人脸打卡点（撑伞 HR 由 EventNPCs 真实托管）
  function makeRainCheckinMesh(){
    const g=new THREE.Group();
    g.name='天气奇遇 · 雨天绝不调休打卡点';
    const kiosk=makeModel('人脸识别打卡机',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,controls}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x354956,0,0,0,[[0,.281],[.069,.254],[.108,.083],[1.181,.053]],12);
      pad(0x313c42,0,1.351,0,.466,.613,.148);
      controls(0,1.311,.074,.383,.436);
      cyl(0x87b7bf,0,1.562,.087,.029,.042,0,0,P/2);
      for(const s of [-1,1])box(0xb8ecba,s*.108,1.37,.117,.014,.123,.012);
    });
    g.kiosk=kiosk;g.add(kiosk);
    return g;
  }

  // 22. 高温天“心静自然凉”露天团建鸡汤课（老板与暴晒员工由 EventNPCs 真实托管）
  function makeHeatTeambuildMesh(){
    const g=new THREE.Group();
    g.name='天气奇遇 · 心静自然凉露天团建';
    const bossZone=makeModel('老板遮阳伞与冰扇',(box,cyl,sph,form,coat)=>{
      const {lathe,pad,wire,grille}=EncounterCraft(box,cyl,sph,form,coat);
      lathe(0x525c66,0,0,-.8,[[0,.346],[.053,.322],[.108,.05],[2.314,.038]],14);
      coat('cloth',()=>lathe(0x3c85a7,0,2.264,-.8,[[-.234,1.242],[-.149,1.232],[.074,.649],[.129,.044]],12));
      for(let j=0;j<12;j++){
        const a=TAU2*j/12;
        wire(0xf3e6c3,.011,[[0,2.397,-.8],[.655*Math.sin(a),2.346,-.8+.655*Math.cos(a)],[1.24*Math.sin(a),2.119,-.8+1.24*Math.cos(a)]],'cloth');
      }
      pad(0xadcac7,.563,.544,-.453,.513,1.088,.492);
      grille(.563,.738,-.207,.392,.53,10);
      pad(0x587882,.563,.258,-.209,.369,.173,.046);
    });
    g.bossZone=bossZone;g.add(bossZone);
    return g;
  }

  // 23. 清晨“只收现金但找不开零钱”倔强早点摊
  function makeCashOnlyBreakfastMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 只收现金早点摊';
    const stall=makeModel('复古现金早点摊',(box,cyl,sph,form,coat)=>{
      const {cart,lathe,pad,bottle}=EncounterCraft(box,cyl,sph,form,coat);
      cart(0,0,1.451,.882,.817,0xb4633d,0xe3b364);
      coat('metal',()=>lathe(0x9aa6a7,-.327,.882,0,[[0,.244],[.034,.296],[.453,.31],[.474,.32],[.535,.061]],14));
      cyl(0x3d3930,-.327,1.438,0,.048,.054);
      for(let j=0;j<2;j++)for(let i=0;i<4;i++)pad(0xe4b65e,.112+.117*i,.931+j*.064,.063,.118,.067,.352,.139*i);
      bottle(.591,.882,-.251,0x702929,.323);
      for(const x of [-.42,.42])box(0x694832,x,1.197,-.36,.039,.644,.044);
      pad(0xb13838,0,1.59,-.36,.95,.32,.05);
    });
    print(stall,.92,.299,0,1.59,-.33,'#982825','#fff1d2','只收现金');
    g.stall=stall;g.add(stall);
    return g;
  }

  // 24. 中午“午休半小时但规定不许闭眼”楼下折叠椅（偷睡白领由 EventNPCs 真实托管）
  function makeNoonFoldChairMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 树荫偷睡折叠椅';
    const chair=makeModel('打工人折叠午休椅',(box,cyl,sph,form,coat)=>{
      const {trestle,pad}=EncounterCraft(box,cyl,sph,form,coat);
      trestle(0,.379,0,1.691,.673);
      coat('cloth',()=>{
        pad(0x365474,0,.414,0,1.748,.094,.686);
        for(let j=0;j<12;j++)pad(j%2?0x5c849c:0x577991,(j-5.5)*.14,.469,0,.131,.041,.633);
        pad(0xe0d5be,-.555,.527,0,.284,.081,.45);
        pad(0x353643,-.546,.577,0,.128,.028,.301);
        for(const s of [-1,1]){
          sph(0xf0e5da,-.547,.591,s*.073,.041,.011,.053);
          sph(0x353742,-.547,.603,s*.073,.021,.006,.021);
        }
      });
    });
    g.chair=chair;g.add(chair);
    return g;
  }

  // 25. 深夜“每三分钟插播潮湾保险广告”免费露天电影
  function makeAdMovieMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 全是广告的免费电影幕';
    const screen=makeModel('广场放映银幕',(box,cyl,sph,form,coat)=>{
      box(0x3a4856,-1.65,1.35,0,.12,2.7,.12);
      box(0x3a4856,1.65,1.35,0,.12,2.7,.12);
      box(0xffc61a,0,1.68,0,3.1,1.75,.06);
      for(const x of [-1.65,1.65])box(0x263342,x,.059,0,.48,.118,.86);
      for(const y of [.827,2.53])box(0x455361,0,y,-.046,3.26,.047,.041);
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        wire(0x718898,.022,[[s*1.639,1.164,0],[s*1.653,.086,-.384]],'metal');
        for(let i=0;i<6;i++)box(0xb7c2bd,s*1.583,.963+i*.283,0,.133,.013,.022);
        pad(0x303e49,s*1.671,.342,.094,.296,.443,.246);
        for(const y of [.274,.452])cyl(0x1f2a31,s*1.671,y,.229,.076,.041,0,0,P/2);
      }
    });
    const blackOut=makeModel('断电黑屏幕布',(box)=>{box(0x181c22,0,1.68,.052,3.06,1.7,.03);});
    blackOut.visible=false;
    print(screen,3.047,1.686,0,1.68,.034,'#102e4a','#b9382d',['潮湾保险  •  公益放映','连续七年零鼠患','安心生活    /    从今天开始']);
    g.screen=screen;g.blackOut=blackOut;g.add(screen,blackOut);
    return g;
  }

  // D. 室内黑色幽默多分支建模（6 个）
  function makeCafeLatteMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · ¥88手冲拉花大师';
    const bar=makeModel('精品手冲吧台',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,wire,cup}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        pad(0x503928,0,.446,0,1.687,.886,.732);
        pad(0xa46e43,0,.875,0,1.747,.09,.783);
        for(let j=-7;j<=7;j++)box(0x835538,.107*j,.451,.367,.089,.692,.026);
      });
      coat('ceramic',()=>lathe(0xe7dbb7,0,.921,.095,[[0,.117],[.036,.137],[.163,.178],[.192,.182]],16));
      cyl(0x794227,0,1.116,.095,.162,.008,0);
      wire(0xe0d1ad,.024,[[.15,.962,.095],[.232,.962,.095],[.254,1.031,.095],[.233,1.076,.095],[.145,1.076,.095]],'ceramic');
      for(let i=0;i<4;i++)sph(0xf6e4bd,0,1.124,.023+i*.043,.041+.018*i,.005,.026);
      for(const s of [-1,1]){
        coat('metal',()=>lathe(0x6b7973,s*.477,.917,-.086,[[0,.092],[.123,.106],[.18,.074],[.223,.114]],12));
        cup(s*.632,.915,.173,0xceb887);
      }
    });
    g.bar=bar;g.add(bar);
    return g;
  }

  function makeOfficeCoffeeLimitMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 限额半杯抠门咖啡机';
    const mach=makeModel('刷工牌限额咖啡机',(box,cyl,sph,form,coat)=>{
      const {pad,grille,controls,cup}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0x2e363b,0,.65,-.188,1.15,1.3,.403);
        pad(0x474c4e,0,1.066,.183,1.132,.449,.411);
        pad(0x303739,0,.189,.178,1.15,.377,.418);
        for(const s of [-1,1])pad(0x343b3e,s*.463,.643,.189,.2,.674,.383);
        pad(0x8b9693,0,.366,.191,.692,.047,.366);
        pad(0xa63c41,0,1.05,.41,.68,.24,.04);
        cyl(0x9da298,0,.791,.183,.062,.176);
      });
      cup(0,.391,.2,0xe8c5a1,.252,0x5c3421);
      controls(.47,.733,.387,.171,.287);
      grille(0,.178,.39,.609,.136,4);
    });
    const foam=makeModel('溢出咖啡杯阵',(box,cyl,sph,form,coat)=>{
      const {spill,cup}=EncounterCraft(box,cyl,sph,form,coat);
      coat('gloss',()=>spill(0x5f3726,1.65,4));
      for(let i=0;i<5;i++)cup((i-2)*.268,.012,.624+Math.sin(i)*.136,0xebd9b7,.219,0x6c3d24);
    });
    foam.visible=false;
    print(mach,.659,.218,0,1.05,.435,'#75202c','#ffd9ac','每日限额 0.5 杯');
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
      const d=makeModel('橱窗服装展示架_'+i,(box,cyl,sph,form,coat)=>{
        const {lathe,pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
        coat('wood',()=>lathe(0x704832,0,0,0,[[0,.28],[.047,.279],[.073,.24],[.106,.071]],16));
        cyl(0xa5b0ac,0,.758,0,.026,1.406);
        wire(0x908777,.018,[[-.243,1.33,0],[0,1.44,0],[.243,1.33,0]],'wood',false);
        coat('cloth',()=>{
          form(FORM3.loft('y',[[.733,.211,.093],[.816,.196,.097],[1.097,.141,.072],[1.29,.207,.094],[1.361,.183,.077],[1.397,.069,.04]],12,.59),clothCols[i],0,0,0);
          for(const s of [-1,1]){
            pad(clothCols[i],s*.211,1.169,0,.101,.412,.139,0,s*.181);
            pad(0xe8d6bb,s*.05,1.312,.082,.071,.168,.034,0,-s*.438);
            pad(0xe8d6bb,s*.246,.961,0,.112,.034,.142);
          }
          for(let j=0;j<4;j++)sph(0xe4bc73,0,1.168-j*.084,.092,.012,.013,.011);
          lathe(0x343947,0,1.421,0,[[0,.171],[.028,.169],[.039,.111],[.132,.107],[.161,.07]]);
        });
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
    const tower=makeModel('蜡质奢华甜品塔',(box,cyl,sph,form,coat)=>{
      const {lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>lathe(0x839397,0,0,0,[[0,.52],[.142,.581],[.217,.351],[.658,.321],[.759,.563],[.887,.681],[.923,.666]],20));
      for(let i=0;i<4;i++){
        const y=.926+i*.235,r=.53-i*.107;
        coat('gloss',()=>lathe(0x653420,0,y,0,[[0,r],[.035,r],[.078,r*.888],[.189,r*.743],[.235,r*.718]],16));
        for(let j=0;j<9;j++){
          const a=j*TAU2/9;
          sph(j%3?0x844726:0xd45038,Math.sin(a)*r*.909,y+.065,Math.cos(a)*r*.909,.047,.063,.046);
        }
      }
      for(let i=0;i<14;i++)pad(i%2?0xf8dfbd:0xc44439,Math.sin(i*.449)*.591,.956,Math.cos(i*.449)*.591,.079,.061,.088,i*.449);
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
      const b=makeModel('健身瑜伽球_'+i,(box,cyl,sph,form,coat)=>{
        const {wire}=EncounterCraft(box,cyl,sph,form,coat);
        coat('rubber',()=>sph(cols[i],0,0,0,.417,.417,.417));
        for(let j=-2;j<=2;j++){
          const y=j*.061,r=Math.sqrt(.415*.415-y*y);
          wire(i===1?0x235d9a:0xf7e2bd,.007,Array.from({length:19},(_,k)=>[r*Math.sin(k*TAU2/18),y,r*Math.cos(k*TAU2/18)]),'rubber');
        }
        sph(0x454d50,0,.417,0,.032,.008,.032);
      });
      b.position.set((i-1.5)*.838,.417,0);
      balls.push(b);g.add(b);
    }
    g.balls=balls;
    return g;
  }

  function makeAptMahjongMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 自动麻将桌自摸清一色';
    const table=makeModel('自动麻将桌',(box,cyl,sph,form,coat)=>{
      const {pad,fine}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0x323d47,0,.405,0,.476,.765,.477);
      pad(0x253242,0,.056,0,.824,.112,.824);
      pad(0x334152,0,.752,0,1.448,.145,1.448);
      coat('cloth',()=>pad(0x237858,0,.821,0,1.31,.031,1.31));
      cyl(0xb5b798,0,.849,0,.128,.022);
      for(let i=0;i<4;i++){
        const a=i*P/2,x=Math.sin(a),z=Math.cos(a);
        for(let j=0;j<12;j++){
          const d=(j-5.5)*.078,u=x*.478+z*d,v=z*.478-x*d;
          coat('ceramic',()=>pad(0xecdfbf,u,.882,v,.073,.087,.057,a));
          fine('plastic',()=>{
            box(0x206354,u-x*.03,.886,v-z*.03,.068,.082,.008,a);
            box(j%3?0x40625b:0xb63b34,u+x*.03,.888,v+z*.03,.022,.035,.006,a,j%2?.46:0);
          });
        }
        pad(0xeae2c8,x*.258,.861,z*.258,.085,.046,.108,a+.25*i);
      }
    });
    g.table=table;g.add(table);
    return g;
  }

  return {makeAIPhotoBoothMesh, makeAdMovieMesh, makeAirCottonMesh, makeAntiFraudVanMesh, makeAptMahjongMesh, makeBorderSweeperMesh, makeBubbleTeaLineMesh, makeCafeLatteMesh, makeCashOnlyBreakfastMesh, makeCyberFortuneMesh, makeFogPhotoCrewMesh, makeGiantCheckCarMesh, makeGymContractMesh, makeGymSlackingCoachMesh, makeHeatTeambuildMesh, makeHotelWaxDessertMesh, makeLowAltDroneMesh, makeMallGuardMannequinMesh, makeNoonFoldChairMesh, makeOfficeCoffeeLimitMesh, makeOpeningVsRentMesh, makeOrganicLabelTruckMesh, makePetTherapistMesh, makeRainCheckinMesh, makeRiggedWheelMesh, makeScalperPancakeMesh, makeScreamBoothMesh, makeTiredClownMesh, makeTrapChairMesh, makeTwoYearFenceMesh, makeWalkClassMesh};
})();
