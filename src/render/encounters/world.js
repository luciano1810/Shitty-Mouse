const WorldScene = (() => {
  'use strict';
  const P=Math.PI;
  const makeModel=StreetModels.modelFactory('全城奇遇 · ');
  // 12 个新增随机事件 3D 建模器

  // #1 市政洒水车《致爱丽丝》巡游
  const makeBeacon=StreetModels.trim((bTrim,bGlow)=>{
    RIG.addPart(bTrim,RIG.cylG(.15,.17,.06,12),'#262c34',0,0,0);
    RIG.addPart(bGlow,RIG.cylG(.11,.13,.16,12),'#ffb422',0,.11,0);
    RIG.addPart(bGlow,RIG.boxG(.06,.11,.18),'#fff2b2',0,.11,.05);
  });
  const mist=StreetModels.cone(1.4,4.2,0x8be4ff,.38,10);
  function makeWaterTruckMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 市政洒水车';
    const truck=StreetModels.vehicle('waterTruck','#2b88cc',RoadFleet.variants.water);
    const {wheel,wheelMesh}=truck.userData;
    let angle=0;
    g.rollWheels=distance=>{
      angle=(angle+distance/wheel.R)%(P*2);
      RoadModels.writeWheels(wheelMesh,wheel,angle);
    };
    const beacon=makeBeacon();
    beacon.position.set(0,(truck.userData.roof||1.92)+.18,1.42);
    const spray=new THREE.Group();
    spray.userData.effect=true;
    const fanL=mist();
    fanL.position.set(-2.3,.55,-2.15);fanL.rotation.z=-P/2-.22;
    const fanR=mist();
    fanR.position.set(2.3,.55,-2.15);fanR.rotation.z=P/2+.22;
    spray.add(fanL,fanR);
    g.truck=truck;g.beacon=beacon;g.spray=spray;g.fanL=fanL;g.fanR=fanR;
    g.add(truck,beacon,spray);
    return g;
  }

  // #2 无人配送小车路口死锁互怼（带真实盲冲撞击、破坏墙体/路产与翻车残骸）
  function makeDeliveryBot(brandCol,tag){
    const g=new THREE.Group();
    const body=makeModel('无人配送车_'+tag,(box,cyl,sph,form,coat)=>{
      const {pad,wheel,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('plastic',()=>{
        pad(brandCol,0,.454,0,.837,.483,1.068);
        pad(0x242c34,0,.268,0,.873,.147,1.136);
        pad(0x182734,0,.534,.526,.657,.209,.078);
      });
      for(const j of [-1,1]){
        for(const s of [-1,1])wheel(s*.391,.16,j*.319,.16,.091);
        fine('metal',()=>{
          pad(0x434953,j*.417,.499,0,.014,.27,.902);
          pad(0x1c2a31,j*.37,.36,.543,.083,.096,.041);
          pad(0x98c6c8,j*.37,.36,.568,.049,.054,.015);
          for(let k=-2;k<=2;k++)pad(0x26363d,j*.435,.526,-.237+k*.042,.014,.099,.019);
          pad(brandCol,j*.426,.494,0,.012,.234,.844);
          pad(0xf1edce,j*.434,.525,.291,.009,.092,.167);
          pad(0x394143,j*.438,.445,-.06,.01,.048,.224);
          pad(0xf49c41,j*.341,.284,.57,.091,.05,.021);
          pad(0xc63833,j*.246,.521,-.534,.232,.06,.036);
        });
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
    const lid=makeModel('无人车哑光顶盖_'+tag,(box,cyl,sph,form,coat)=>{
      const {pad,lathe,fine}=EncounterCraft(box,cyl,sph,form,coat);
      pad(0xc6c3ba,0,.04,.44,.799,.071,.915);
      lathe(0x303f4c,0,.074,.44,[[0,.178],[.026,.179],[.046,.109],[.146,.12],[.16,.084]]);
      fine('glass',()=>cyl(0xdd4d39,0,.175,.44,.119,.022));
      for(const s of [-1,1])pad(0x4b5959,s*.236,.083,.204,.056,.031,.336);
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
    const decor=makeModel('婚车玫瑰花饰',(box,cyl,sph,form,coat)=>{
      const {fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('foliage',()=>{
        for(let i=0;i<13;i++){
          const a=i*2.4,r=.086*Math.sqrt(i),x=Math.cos(a)*r,z=1.17+Math.sin(a)*r*.774,y=.881-r*.242;
          const c=[0xbf3043,0xe05567,0xf8cbc0][i%3];
          sph(0x537c48,x,y-.056,z,.125,.069,.117);
          sph(c,x,y,z,.081,.076,.081);
          fine('cloth',()=>sph(0xf39caa,x-.024,y+.055,z+.017,.034,.027,.054));
        }
      });
      coat('cloth',()=>{
        for(const s of [-1,1]){
          box(0xff7d9b,s*.34,.73,.78,.05,.02,.96,s*.34);
          sph(0xe86777,s*.82,.82,.05,.08,.07,.08);
        }
      });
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
    const sofa=makeModel('三米布艺大沙发',(box,cyl,sph,form,coat)=>{
      const {pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>{
        pad(0x65392a,0,.289,0,2.847,.144,.929);
        for(const s of [-1,1])for(const j of [-1,1])form(RIG.cylG(.061,.047,.244,8),0x513423,s*1.272,.122,j*.388);
      });
      coat('cloth',()=>{
        pad(0xa94b34,0,.366,0,2.857,.191,1.017);
        for(let i=-1;i<=1;i++){
          pad(0xd4774f,i*.809,.545,.102,.802,.241,.797);
          pad(i?0xc6633f:0xca6742,i*.811,.85,-.345,.804,.622,.282,0,0,-.152);
          wire(0xf5b582,.011,[[i*.81-.381,.566,.497],[i*.81+.381,.566,.497]],'cloth');
        }
        for(const s of [-1,1]){
          pad(0xb14a32,s*1.34,.619,0,.26,.61,1.017);
          pad(0xdc7243,s*1.34,.924,0,.26,.118,1.017);
          pad(s===-1?0xe6ae63:0x558d94,s*.783,.84,-.052,.429,.374,.178,s*.23,s*.242,-.235);
        }
      });
    });
    sofa.position.set(0,.45,0);
    g.sofa=sofa;g.add(sofa);
    return g;
  }

  // #6 雨天“绝对防滑大理石”验收现场（人物由 EventNPCs 真实托管）
  function makeRainPuddleMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 雨天绝对防滑大理石';
    const puddle=makeModel('防滑示范大理石板',(box,cyl,sph,form,coat)=>{
      const {spill,pad,fascia}=EncounterCraft(box,cyl,sph,form,coat);
      coat('water',()=>spill(0x577f91,1.94));
      cyl(0x4f5a66,0,.38,-1.55,.043,.76);
      pad(0x3a4751,0,.049,-1.55,.611,.098,.415);
      fascia(0,.78,-1.55,1.2,.62,0xedb646);
      for(const s of [-1,1])box(0x363b3e,s*.124,.789,-1.52,.042,.435,.02,0,s*.606);
      box(0x363b3e,0,.612,-1.52,.544,.035,.02);
      box(0x3d3f40,0,.779,-1.52,.047,.126,.02);
      box(0x3d3f40,0,.671,-1.52,.047,.047,.02);
    });
    const brownPuddle=makeModel('湿滑镜面大理石',(box,cyl,sph,form,coat)=>{
      const {spill,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('water',()=>spill(0x528da8,2.05,3));
      for(let i=0;i<4;i++){
        const a=i*1.8;
        wire(0x8bb4c6,.007,[[Math.cos(a),.024,Math.sin(a)*.72],[Math.cos(a+.24),.024,Math.sin(a+.24)*.72],[Math.cos(a+.44),.024,Math.sin(a+.44)*.72]],'water');
      }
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
    const stick=makeModel('两米金属自拍杆',(box,cyl,sph,form,coat)=>{
      const {wire,pad,fine}=EncounterCraft(box,cyl,sph,form,coat);
      wire(0xcac4b2,[.025,.023,.012],[[.25,.011,0],[.25,1.33,0],[.25,2.682,-.142]],'metal',false);
      for(let i=0;i<3;i++){
        const a=i*2.094;
        wire(0x26394b,.019,[[.25,.53,0],[.25+Math.sin(a)*.23,.013,Math.cos(a)*.23]],'metal',false);
      }
      pad(0x263745,.25,2.75,-.18,.26,.16,.06);
      fine('glass',()=>{
        pad(0x5895a1,.25,2.75,-.146,.231,.128,.016);
        cyl(0x233431,.303,2.75,-.129,.028,.024,0,0,P/2);
      });
    });
    const bolt=makeModel('劈下闪电光柱',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      wire(0xffffbd,[.031,.078,.053,.077,.062,.074,.031],[[.25,.09,0],[.25,2.76,-.18],[-.32,4.4,0],[.41,4.54,0],[-.25,6.99,-.2],[.128,7.06,.04],[0,10.4,.06]],'gloss',false);
      wire(0xbaedff,[.014,.023,.042],[[-.68,2.21,-.39],[-.42,3.54,-.24],[-.321,4.416,0]],'gloss');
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
    const table=makeModel('网红甜品餐桌',(box,cyl,sph,form,coat)=>{
      const {lathe,wire,pad}=EncounterCraft(box,cyl,sph,form,coat);
      coat('wood',()=>lathe(0x653b2c,0,0,0,[[0,.365],[.058,.356],[.102,.16],[.132,.094],[.652,.065],[.755,.297]],16));
      coat('ceramic',()=>lathe(0xe5dcd0,0,.74,0,[[0,.754],[.034,.787],[.072,.787],[.08,.756]],22));
      cyl(0xbd934b,0,.782,0,.789,.012);
      cyl(0x435161,-1.05,.558,.2,.029,1.116);
      for(let i=0;i<3;i++)wire(0x283334,.018,[[-1.05,.472,.2],[-1.05+.257*Math.sin(i*2.094),.016,.2+.257*Math.cos(i*2.094)]],'metal',false);
      const ring=Array.from({length:21},(_,i)=>[-1.05+Math.cos(i*P/10)*.28,1.402+.28*Math.sin(i*P/10),.2]);
      wire(0x485963,.046,ring,'metal',false);
      wire(0xffedbc,.033,ring.map(([x,y,z])=>[x,y,z+.028]),'gloss');
      pad(0x283a47,-1.05,1.368,.2,.117,.204,.046);
      box(0x6995aa,-1.05,1.381,.226,.096,.162,.013);
      wire(0x293536,.019,[[-1.05,1.105,.2],[-1.05,1.31,.2]]);
    });
    const cake=makeModel('三层精致奶油蛋糕',(box,cyl,sph,form,coat)=>{
      const {lathe,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('ceramic',()=>lathe(0xb34454,0,.819,0,[[0,.302],[.012,.339],[.03,.382],[.035,.379]],20));
      for(let i=0;i<3;i++){
        const r=.31-.093*i,y=.849+i*.143;
        coat('matte',()=>{
          cyl(i===1?0xf1b7ba:0xffe9cc,0,y+.071,0,r,.142);
          cyl(0xb95441,0,y+.084,0,r+.003,.021);
        });
        fine('matte',()=>{
          for(let j=0;j<11-i*2;j++){
            const a=j*2*P/(11-i*2);
            sph(j%3===0?0xc34441:0xffecd6,.879*r*Math.sin(a),y+.142,.879*r*Math.cos(a),.041,.039,.041);
          }
        });
      }
      sph(0xd73945,0,1.324,0,.062,.07,.062);
    });
    const splat=makeModel('糊烂奶油蛋糕',(box,cyl,sph,form,coat)=>{
      coat('matte',()=>{
        cyl(0x8d3437,0,.831,0,.367,.016);
        for(let i=0;i<16;i++){
          const r=.129*Math.sqrt(i),a=i*2.4;
          sph([0xf6d3a7,0xffe4c3,0xbc4d40,0xf1b59b][i%4],r*Math.cos(a),.864,r*Math.sin(a),.143,.115-r*.146,.091);
        }
      });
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
    const board=makeModel('会议室大饼白板',(box,cyl,sph,form,coat)=>{
      const {pad,trestle,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        for(const s of [-1,1]){
          box(0x394656,s*.806,.784,-1.25,.046,1.563,.056);
          pad(0x54616a,s*.806,.032,-1.124,.124,.064,.36);
        }
        pad(0x475865,0,1.52,-1.2,2.1,1.15,.08);
        pad(0xece8d8,0,1.52,-1.158,2.043,1.081,.018);
        pad(0x32474b,0,.972,-1.083,1.128,.043,.183);
      });
      cyl(0xc28c36,-.568,1.52,-1.135,.337,.018,0,0,P/2);
      cyl(0xffce6b,-.568,1.52,-1.121,.303,.018,0,0,P/2);
      fine('matte',()=>{
        for(let i=0;i<12;i++){
          const a=i*2.4,r=.073*Math.sqrt(i);
          box(0xc66839,-.57+Math.sin(a)*r,1.52+Math.cos(a)*r,-1.104,.045,.016,.009,0,a);
        }
      });
      trestle(0,.759,.2,2.2,1.1);
      coat('wood',()=>pad(0x825739,0,.8,.2,2.2,.08,1.1));
      for(const s of [-1,1]){
        box(0xf5ebd3,.712*s,.846,.297,.262,.013,.359,.23*s);
        cyl(0xb7c7cd,.637*s,.944,-.064,.065,.209);
        cyl(0x354046,.637*s,1.041,-.064,.067,.043);
      }
    });
    const ratScreen=makeModel('全屏鼠鼠下班PPT',(box,cyl,sph,form,coat)=>{
      box(0x942e41,0,1.52,-1.077,1.987,1.034,.021);
    });
    EncounterPrint(board,1.033,.842,.362,1.518,-1.132,'#f0e7c9','#714230',['年度目标','再翻十倍','明年一定兑现']);
    EncounterPrint(ratScreen,1.964,1.012,0,1.52,-1.061,'#943342','#ffecb8',['鼠鼠事务所','下班啦','明日再议']);
    ratScreen.visible=false;
    g.board=board;g.ratScreen=ratScreen;
    g.add(board,ratScreen);
    return g;
  }

  // #12 室内便利店/超市 · 特价鸡蛋限购抢购潮（人物由 EventNPCs 真实托管）
  function makeEggRushMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 特价鸡蛋抢购潮';
    const stand=makeModel('超市特价促销台',(box,cyl,sph,form,coat)=>{
      const {pad,grille}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0x812e31,0,.385,0,1.882,.757,1.099);
        pad(0xf5ac3f,0,.786,0,1.906,.107,1.109);
        for(const s of [-1,1])box(0x46515b,s*.722,1.122,-.468,.052,.826,.049);
        pad(0xb44536,0,1.546,-.47,1.65,.421,.068);
      });
      for(let i=-4;i<=4;i++)pad(i%2?0xd34635:0xfae3a8,i*.207,.614,.552,.205,.238,.023);
      grille(0,.223,.55,1.302,.228,6);
    });
    const eggStack=makeModel('鸡蛋山堆头',(box,cyl,sph,form,coat)=>{
      const {pad}=EncounterCraft(box,cyl,sph,form,coat);
      for(let i=0;i<3;i++){
        const y=.841+i*.153,w=1.414-i*.23,d=.804-i*.147;
        pad(0xbc9965,0,y+.035,0,w,.069,d);
        coat('matte',()=>{
          for(let j=0;j<8-i;j++)for(let k=0;k<4-i;k++){
            const g=FORM3.loft('y',[[0,.023,.023],[.041,.064,.064],[.09,.055,.055],[.118,.02,.02]],7);
            g.streetFar=false;
            form(g,(i+j+k)%3?0xf2d8b7:0xfaf2dc,w*((j+.5)/(8-i)-.5),y+.033,d*((k+.5)/(4-i)-.5));
          }
        });
        for(const s of [-1,1])box(0xd5b580,0,y+.068,s*(d*.5-.023),w,.074,.043);
      }
    });
    const yolkPool=makeModel('蛋液溜冰场',(box,cyl,sph,form,coat)=>{
      const {spill}=EncounterCraft(box,cyl,sph,form,coat);
      coat('gloss',()=>{
        spill(0xf3dead,2.1);
        for(let i=0;i<8;i++){
          const a=i*2.4,r=(.71+.181*(i%4));
          sph(0xed9d28,r*Math.cos(a),.04,.94*r*Math.sin(a),.144,.061,.133);
        }
      });
    });
    EncounterPrint(stand,1.612,.392,0,1.547,-.429,'#b03831','#fff3c9','鲜鸡蛋   今日特价');
    yolkPool.visible=false;
    g.stand=stand;g.eggStack=eggStack;g.yolkPool=yolkPool;
    g.add(stand,eggStack,yolkPool);
    return g;
  }

  // #13 高空外墙“零拒赔”横幅施工吊篮
  function makeWindowRigMesh(){
    const g=new THREE.Group();
    g.name='全城奇遇 · 外墙横幅施工吊篮';
    const anchor=makeModel('安全绳地桩与警示锥',(box,cyl,sph,form,coat)=>{
      const {lathe,pad,wire}=EncounterCraft(box,cyl,sph,form,coat);
      for(const s of [-1,1]){
        const x=.85*s;
        pad(0x2c3438,x,.032,.4,.382,.064,.389);
        coat('plastic',()=>{
          lathe(0xe86334,x,.059,.4,[[0,.157],[.078,.126],[.48,.033],[.507,.039]]);
          lathe(0xefeada,x,.219,.4,[[0,.112],[.107,.088]]);
        });
        cyl(0x415163,s*.95,2.2,0,.014,4.4);
        pad(0xe49c36,s*.95,.129,0,.26,.26,.234);
        wire(0xd09625,.035,[[s*.96,.184,0],[s*.964,.366,0],[s*.89,.412,0],[s*.829,.302,0]]);
      }
    });
    const gondola=new THREE.Group();
    gondola.position.set(0,3.8,0);
    gondola.add(makeModel('黄色施工吊篮与横幅',(box,cyl,sph,form,coat)=>{
      const {pad,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0xc78d31,0,0,0,2.2,.16,.92);
        for(const s of [-1,1]){
          for(const h of [.134,.876])pad(0xdca438,0,h,s*.441,2.2,.058,.067);
          for(const j of [-1,1])box(0xe6ae37,s*1.06,.448,j*.43,.068,.879,.062);
          box(0xc39032,s*1.06,.856,0,.063,.063,.908);
          pad(0x3f4b58,s*.96,.45,0,.178,.522,.203);
          box(0xd69528,s*.979,.447,-.156,.162,.073,.662);
        }
        for(let i=-4;i<=4;i++)box(0x966735,i*.209,.488,-.434,.033,.74,.04);
      });
      coat('cloth',()=>pad(0xaa3038,0,.48,.496,2.1,.612,.04));
      for(const s of [-1,1])for(const j of [-1,1])wire(0xede3b6,.019,[[s*1.032,.48+j*.281,.538],[s*1.081,.48+j*.391,.443]]);
    }));
    EncounterPrint(gondola,2.065,.561,0,.48,.522,'#a83239','#ffe7a1','潮湾保险   零拒赔');
    const foam=makeModel('折成零赔横幅碎片',(box,cyl,sph,form,coat)=>{
      coat('cloth',()=>{
        for(let i=-3;i<=3;i++){
          const a=i*.178;
          box(i%2?0xd45444:0xb63436,a,.061,.35,.222,.038,.627,.108*i,i%2?.294:-.276);
          box(0xf2d177,a,.092,.331,.152,.014,.092,.108*i,i%2?.294:-.276);
        }
      });
    });
    EncounterPrint(foam,.518,.143,0,.116,.621,'#a53038','#ffe7a1','零赔').rotation.x=-Math.PI/2;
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
    EncounterPrint(pole,.523,.11,0,1.58,.226,'#a32a36','#ffeece','全 城 通 缉');
    EncounterPrint(pole,.569,.13,0,.914,.209,'#fff4d6','#71452f','悬赏   888 元');
    stamp.visible=false;
    const bucketFloor=makeModel('浆糊桶',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>lathe(0x9da6aa,.85,0,.65,[[0,.164],[.388,.215],[.412,.224],[.431,.224]],16));
      coat('gloss',()=>cyl(0xfff1ce,.85,.432,.65,.194,.015));
      wire(0x424451,.012,[[.632,.322,.65],[.677,.205,.829],[.85,.166,.867],[1.04,.211,.803],[1.056,.318,.65]]);
      wire(0x956a43,.028,[[.871,.316,.661],[1.032,.689,.668]],'wood',false);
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
    poodle.add(makeModel('棉花糖冠军贵宾犬',(box,cyl,sph,form,coat)=>{
      const {pad,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('fur',()=>{
        sph(0xe4d3bc,0,.545,.12,.246,.234,.263);
        sph(0xe3cba9,0,.506,-.17,.147,.131,.239);
        sph(0xdec3a5,0,.498,-.279,.182,.176,.178);
        sph(0xeed4b3,0,.806,.292,.191,.224,.209);
        sph(0xe7d6b9,0,.728,.467,.124,.092,.151);
        sph(0xead9bd,0,.973,.291,.214,.145,.187);
        for(const s of [-1,1]){
          sph(0xc58e61,s*.191,.792,.27,.102,.196,.125);
          sph(0xd7a770,s*.221,.684,.263,.102,.11,.124);
          for(const z of [.181,-.278]){
            const x=.127*s;
            wire(0xe3c5a1,.05,[[x,.058,z],[x,.235,z-.028],[x,.498,z]],'fur',false);
            sph(0xf2dec0,x,.139,z,.091,.103,.084);
            sph(0xe6ccb1,x,.044,z+.032,.063,.044,.078);
          }
        }
        wire(0xd9b894,.026,[[0,.538,-.398],[0,.64,-.49],[0,.799,-.512]],'fur',false);
        sph(0xeeddc7,0,.798,-.512,.128,.114,.111);
      });
      coat('eye',()=>{
        for(const s of [-1,1]){
          sph(0x342625,s*.088,.841,.478,.028,.032,.028);
          sph(0xfbeeda,s*.084,.851,.502,.008,.008,.007);
        }
        sph(0x342324,0,.765,.59,.056,.036,.042);
      });
      fine('cloth',()=>{
        cyl(0x8b3544,0,.697,.284,.185,.052);
        sph(0xad384f,.108,.964,.435,.058,.031,.043);
      });
      cyl(0xe9bc55,0,.654,.47,.064,.023,0,0,P/2);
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
