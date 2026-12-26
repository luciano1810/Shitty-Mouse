const DailyScene = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const makeModel=StreetModels.modelFactory('全城奇遇 · ');
  // ---- 昼夜时段专属建模（纯道具，人物由 EventNPCs 真实托管） ----
  function makeMorningTreeMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 清晨喊山老槐树';
    const tree=makeModel('公园老槐树',(box,cyl,sph,form)=>{
      cyl(0x6b472b,0,1.45,0,.34,2.9);
      for(let i=0;i<6;i++){
        const a=i*2.4,x=.75*Math.cos(a),z=.75*Math.sin(a);
        form(leafyCrown(i%3).clone().scale(.826,.85,.812),[0x438046,0x699a3c,0x83b459][i%3],
          x,2.77+.43*Math.sin(i),z);
        cyl(0x664833,x*.49,2.12,z*.49,.119,1.32,-a,.62);
      }
      form(leafyCrown(1).clone().scale(.954,.838,.982),0x76a043,0,3.39,0);
    });
    g.tree=tree;g.add(tree);
    return g;
  }

  function makeNoonLockersMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 午高峰外卖柜';
    const cab=makeModel('智能外卖柜',(box)=>{
      box(0x254451,0,1.1,0,2.5,2.2,.68);
      for(const s of [-1,1]){
        box(0xffbf27,s*1.171,1.1,0,.153,2.2,.68);
        for(let i=0;i<6;i++)box(0x395563,s*1.175,.24+i*.055,.342,.086,.019,.012);
      }
      box(0xf1b728,0,2.063,.337,2.426,.22,.062);
      for(let i=-2;i<=2;i++)box(0x274353,i*.163,2.057,.372,.105,.103,.017,0,.785);
      box(0x222933,0,1.25,.36,.42,.62,.04);
      box(0xff3b3b,0,1.42,.39,.28,.12,.02);
    });
    const doors=[];
    for(let r=0;r<3;r++)for(let c=0;c<4;c++){
      const d=makeModel('外卖柜门',(box)=>{
        box(0xf4b41a,.2,0,0,.4,.42,.04);
        box(0xffda65,.2,.198,.02,.371,.012,.006);
        box(0x3b464d,.338,.042,.021,.066,.121,.012);
        box(0xc3c9c6,.338,.046,.028,.025,.068,.004);
        box(0xf4eee1,.108,.126,.021,.149,.061,.007);
        for(let j=0;j<4;j++)box(0x2c4b53,.059+.026*j,.126,.025,j%2?.009:.016,.035,.002);
        box(0x4f655c,.105,-.14,.021,.121,.014,.007);
      });
      d.position.set(-1.12+c*.56,.45+r*.58,.36);
      doors.push(d);g.add(d);
    }
    g.cab=cab;g.doors=doors;g.add(cab);
    return g;
  }

  function makeDuskCrayfishMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 黄昏树脂道具龙虾桌';
    const table=makeModel('大排档折叠桌与龙虾盆',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,fine,trestle,wire,bottle}=EncounterCraft(box,cyl,sph,form,coat);
      coat('plastic',()=>pad(0x307eba,0,.68,0,1.65,.08,1.05));
      trestle(0,.64,0,1.65,1.05);
      coat('metal',()=>lathe(0xc9c6b7,0,.72,0,[[0,.315],[.036,.361],[.144,.45],[.158,.467],[.173,.456]],20));
      cyl(0x9b321a,0,.896,0,.428,.014);
      for(const s of [-1,1]){
        bottle(s*.61,.72,s*.253,0x287051);
        fine('wood',()=>{for(const j of [-1,1])box(0xf9d398,s*.537+j*.015,.728,-s*.18,.011,.016,.417,-.24);});
      }
      for(let i=0;i<7;i++){
        const a=i*2.4,k=i===6?0:.268,x=k*Math.sin(a),z=k*Math.cos(a),y=.928+(i===6?.059:0);
        const c=[0xd74323,0xfb7133,0xc33523][i%3];
        form(FORM3.loft('z',[[-.132,.033,.014,0,.031],[-.064,.049,.044],[.064,.059,.048],[.097,.032,.035]],8),c,x,y,z,a);
        fine('gloss',()=>{
          for(const s of [-1,1]){
            const u=Math.sin(a+s*.72),v=Math.cos(a+s*.72);
            sph(c,x+.133*u,y+.01,z+.133*v,.038,.031,.044);
            sph(0x492b1a,x+.085*Math.sin(a+s*.33),y+.024,z+.085*Math.cos(a+s*.33),.012,.012,.012);
          }
          box(i%2?0x849430:0xffce5d,x+.025,y+.052,z-.061,.034,.016,.06,a);
        });
      }
    });
    for(const s of [-1,1]){
      const stool=makeModel('大排档方凳',(box,cyl,sph,form,coat)=>{
        const {pad}=EncounterCraft(box,cyl,sph,form,coat);
        coat('plastic',()=>{
          pad(0xb63429,0,.415,0,.34,.05,.34);
          for(const u of [-1,1]){
            box(0xa5392e,0,.125,u*.128,.249,.042,.028);
            for(const v of [-1,1])box(0xc84938,.128*u,.2,v*.128,.053,.4,.053);
          }
        });
      });
      stool.position.x=s*1.15;
      g.add(stool);
    }
    const oilPool=makeModel('散落塑料虾壳',(box,cyl,sph,form,coat)=>{
      const {spill,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('gloss',()=>spill(0xb94b20,1.6));
      for(let i=0;i<14;i++){
        const a=i*2.4,r=.44+(i%5)*.217,x=r*Math.sin(a),z=r*Math.cos(a);
        wire(i%3?0xde482b:0xfa902b,[.017,.046,.04,.024],[[x-.078,.04,z],[x,.049,z+.034],[x+.056,.051,z],[x+.055,.038,z-.056]],'plastic');
      }
    });
    oilPool.visible=false;
    g.table=table;g.oilPool=oilPool;g.add(table,oilPool);
    return g;
  }

  function makeNightDrunkMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 深夜加班程序员路灯';
    const lamp=makeModel('深夜写字楼路灯',(box,cyl,sph,form,coat)=>{
      const {pad,wire,lathe,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        lathe(0x3a4856,0,0,0,[[0,.142],[.19,.142],[.3,.083],[2.81,.061],[2.98,.07]]);
        wire(0x374654,.05,[[0,2.8,0],[0,2.98,0],[0,3.066,.088],[0,3.066,.25]],'metal',false);
        pad(0x30404c,0,3.071,.25,.45,.078,.25);
        pad(0x263439,.35,.022,.35,.46,.044,.34);
      });
      coat('glass',()=>pad(0xffe178,0,3.014,.25,.397,.057,.213));
      pad(0x637582,.35,.079,.33,.458,.034,.326,0,0,-.21);
      fine('metal',()=>box(0xffbf56,.35,.099,.326,.055,.004,.048,0,0,-.21));
    });
    g.lamp=lamp;g.add(lamp);
    return g;
  }

  function makeNightSnackCartMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 深夜刺客烧烤摊';
    const cart=makeModel('发光小吃三轮车',(box,cyl,sph,form,coat)=>{
      const {pad,bottle,fine,wire,wheel,grille}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0xab3432,0,.78,-.2,1.35,.85,1.85);
        pad(0xc4c3b3,0,1.189,-.2,1.399,.064,1.862);
        for(const s of [-1,1]){
          for(const z of [-1,.65])cyl(0x41525b,s*.62,1.52,z,.033,.675);
          pad(0xffecae,s*.676,.89,-.041,.02,.439,1.27);
          box(0xe68941,s*.687,.803,-.04,.012,.096,1.24);
          wire(0x31444c,.039,[[s*.17,.602,.65],[s*.053,.62,1.38],[s*.065,.306,1.5]],'metal',false);
          wire(0x52636c,.037,[[s*.064,.28,1.5],[0,1.041,1.32],[s*.32,1.041,1.32]],'metal',false);
        }
        pad(0x28323e,0,1.26,-.32,.781,.084,.68);
      });
      coat('cloth',()=>{
        pad(0xe8b444,0,1.926,-.2,1.448,.256,1.88);
        for(let i=0;i<9;i++)pad(i%2?0xf3d788:0xbf4237,(i-4)*.157,1.745,.71,.15,.194,.058);
        for(const s of [-1,1])for(let i=0;i<11;i++)pad(i%2?0xe84e38:0xeeb83a,.696*s,1.745,-1.044+i*.167,.056,.194,.162);
      });
      fine('wood',()=>{
        for(let i=0;i<7;i++){
          const x=(i-3)*.091;
          cyl(0xffcf8c,x,1.318,-.18,.009,.797,0,0,Math.PI/2);
          for(let j=0;j<4;j++)pad([0xb85734,0xf6b249,0x89a740][(j+i)%3],x,1.333,-.52+j*.12,.076,.065,.107,.23*j);
        }
      });
      for(let j=0;j<3;j++)bottle(.509,1.221,-.52+j*.239,[0x279e72,0xa83b2a,0xd09a22][j],.28);
      pad(0x263338,0,.781,.946,.425,.128,.331);
      cyl(0x465454,0,.641,.94,.043,.216);
      for(const s of [-1,1])wheel(s*.711,.28,-.65,.28,.102);
      wheel(0,.28,1.5,.28,.12);
      grille(.34,.658,.731,.337,.386,5);
    });
    g.cart=cart;g.add(cart);
    return g;
  }

  // ---- 街头名场面建模（8 个） ----
  function makeClawMachineMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 3米巨型抓娃娃机';
    const frame=makeModel('巨型抓娃娃机壳',(box,cyl,sph,form,coat)=>{
      const {pad,fine,grille}=EncounterCraft(box,cyl,sph,form,coat);
      coat('plastic',()=>{
        pad(0xbf4563,0,.55,0,2.2,1.1,2.2);
        pad(0xffc647,0,2.95,0,2.3,.38,2.3);
        for(const x of [-1.02,1.02])for(const z of [-1.02,1.02])pad(0xf06b85,x,1.95,z,.14,1.9,.14);
        pad(0x263442,0,.55,1.12,.72,.52,.12);
        pad(0x435063,0,.578,1.171,.62,.38,.032);
        pad(0xffcf59,0,.354,1.179,.623,.043,.031);
        for(const s of [-1,1])pad(0xffbe6e,0,.22,s*1.1,2.166,.08,.027);
      });
      grille(-.789,.64,1.099,.334,.339,5);
      fine('gloss',()=>{
        for(let i=-4;i<=4;i++)sph(i%2?0xffefe1:0xff896d,i*.224,2.945,1.149,.066,.066,.023);
        pad(0x35324d,.731,.681,1.1,.36,.55,.046);
        pad(0x82dedc,.731,.764,1.129,.3,.146,.026);
        pad(0xffd042,.727,.557,1.133,.092,.033,.021);
      });
      coat('cloth',()=>{
        for(let i=0;i<5;i++){
          const x=(i-2)*.339,z=.644-.693*(i%2),c=[0xffac62,0x91cdad,0xf9dcaf,0xcf6779,0x70a3c7][i];
          sph(c,x,1.262,z,.179,.167,.147);
          for(const s of [-1,1]){
            sph(c,x+s*.102,1.422,z,.058,.083,.05);
            sph(0x413845,x+s*.069,1.285,z+.132,.018,.026,.014);
          }
        }
      });
    });
    const claw=new THREE.Group();
    claw.position.set(0,2.35,0);
    claw.add(makeModel('机械巨爪',(box,cyl,sph,form,coat)=>{
      const {lathe,wire}=EncounterCraft(box,cyl,sph,form,coat);
      cyl(0x4a5863,0,.208,0,.026,.416);
      lathe(0xf3ba43,0,0,0,[[-.085,.216],[.054,.235],[.096,.138],[.135,.078]]);
      for(let i=0;i<3;i++){
        const a=i*TAU2/3,x=Math.sin(a),z=Math.cos(a);
        wire(0x9dabb0,.046,[[x*.14,.004,z*.14],[x*.327,-.186,z*.327],[x*.286,-.422,z*.286],[x*.15,-.56,z*.15]],'metal',false);
        sph(0x364c56,x*.327,-.186,z*.327,.06,.061,.06);
      }
    }));
    const caughtCat=makeModel('被抓起半空猫',(box,cyl,sph,form,coat)=>{
      coat('fur',()=>{
        sph(0xe39145,0,-.52,0,.246,.184,.259);
        sph(0xf5ac58,.156,-.447,.134,.156,.144,.161);
        for(const s of [-1,1]){
          form(RIG.cylG(.014,.062,.128,6),0xdf852b,.16+s*.089,-.336,.15,0,-s*.305);
          sph(0xffedc5,.16+s*.049,-.493,.272,.062,.043,.028);
          sph(0x3a362d,.16+s*.067,-.421,.274,.019,.026,.014);
          sph(0xffdfb4,s*.163,-.626,.172,.072,.075,.08);
        }
      });
      EncounterCraft(box,cyl,sph,form,coat).wire(0xd77739,[.036,.044,.042,.022],[[-.16,-.491,-.133],[-.259,-.36,-.217],[-.197,-.263,-.223],[-.137,-.263,-.172]],'fur',false);
    });
    caughtCat.visible=false;
    claw.add(caughtCat);
    g.frame=frame;g.claw=claw;g.caughtCat=caughtCat;g.add(frame,claw);
    return g;
  }

  function makeArchRollMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 5米彩虹充气拱门';
    const arch=new THREE.Group();
    arch.add(makeModel('彩虹充气拱门',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      const cols=[0xde665a,0xe69553,0xe9cf66,0x69b98b,0x588fc6,0x986bbc];
      const arch=a=>[Math.cos(a)*2.25,Math.sin(a)*2.45+.35,0];
      for(let i=0;i<12;i++){
        const a=i/12*P,b=(i+1)/12*P;
        wire(cols[i%cols.length],[.395,.432,.395],[arch(a-.006),arch((a+b)*.5),arch(b+.006)],'plastic',false);
        if(i)wire(0xf2d7aa,.406,[arch(a-.006),arch(a+.006)],'cloth');
      }
      for(const s of [-1,1])coat('plastic',()=>cyl(s>0?cols[0]:cols[5],s*2.25,.2,0,.411,.4));
    }));
    const bags=makeModel('沙袋锚绳',(box,cyl,sph,form,coat)=>{
      const {wire}=EncounterCraft(box,cyl,sph,form,coat);
      for(const j of [-1,1]){
        for(const s of [-1,1]){
          const x=s*2.25;
          coat('cloth',()=>form(FORM3.bevel(.532,.256,.24,.094),0xb99463,x,.128,j*.36,.08*j));
          wire(0x785041,.015,[[x-.148,.122,.474*j],[x,.239,.422*j],[x+.145,.093,.47*j]],'cloth');
          wire(0xe1d3b6,.014,[[x,.202,.428*j],[x-.035*s,.689,.358*j]],'cloth');
        }
      }
    });
    g.arch=arch;g.bags=bags;g.add(arch,bags);
    return g;
  }

  const makeDrivingSchoolTrim=StreetModels.trim((kit,glow)=>{
    for(const s of [-1,1]){
      RIG.addPart(kit,RIG.boxG(.03,.11,2.85),'#d93838',s*.79,.66,-.04); // 教练车红腰线
      RIG.addPart(kit,RIG.boxG(.12,.08,.07),'#222830',s*.91,1.02,.52); // 教练辅助副后视镜
    }
    RIG.addPart(kit,FORM3.bevel(.78,.05,.32,.01),'#252c34',0,1.30,-.06);
    RIG.addPart(glow,FORM3.bevel(.72,.20,.26,.03),'#ffdf4f',0,1.42,-.06); // 驾校发光顶灯
  });
  function makeDrivingSchoolMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 驾校科目二教练车';
    const car=new THREE.Group();
    car.add(StreetModels.vehicle('sedan','#f3f6fa',RoadFleet.variants.drivingSchool));
    car.add(makeDrivingSchoolTrim());
    g.car=car;g.add(car);
    return g;
  }

  function makeMagicBoxMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 猜碗戏法摊';
    const boxM=makeModel('红黑魔术桌',(box,cyl,sph,form,coat)=>{
      const {pad,lathe,fine,trestle}=EncounterCraft(box,cyl,sph,form,coat);
      trestle(0,1.034,0,1.27,.91);
      coat('cloth',()=>{
        pad(0x96313b,0,1.06,0,1.3,.06,.98);
        for(let i=-4;i<=4;i++){
          pad(i%2?0xa42637:0xc93543,i*.14,.627,.461,.178,.884,.099,-.145);
          pad(0xfcc663,i*.14,.201,.477,.156,.034,.106,-.145);
        }
        for(const s of [-1,1])pad(0x333645,s*.606,.653,0,.072,.811,.903);
      });
      for(let i=-1;i<=1;i++){
        coat('metal',()=>lathe(0xcb8636,i*.36,1.09,-.11,[[0,.134],[.022,.138],[.03,.121],[.169,.078],[.18,.089],[.205,.085]]));
        fine('metal',()=>cyl(0xffcc72,i*.36,1.162,-.11,.118,.022));
      }
    });
    const popRat=makeModel('潮湾保险小传单',(box,cyl,sph,form,coat)=>{
      box(0xf0ce69,0,1.097,.206,.379,.008,.242);
      box(0xbc4d4a,0,1.102,.148,.344,.006,.055);
      for(let i=0;i<3;i++)box(0x544258,-.03+i*.01,1.102,.216+i*.033,.28-i*.02,.006,.011);
    });
    popRat.visible=false;
    g.boxM=boxM;g.popRat=popRat;g.add(boxM,popRat);
    return g;
  }

  function makeBronzeStatueMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 金色铜人底座';
    const ped=makeModel('铜人底座',(box,cyl,sph,form,coat)=>{
      const {pad,fascia}=EncounterCraft(box,cyl,sph,form,coat);
      coat('stone',()=>{
        pad(0x445655,0,.035,0,1.15,.07,1.15);
        pad(0x2b3c3d,0,.198,0,1.032,.259,1.032);
        pad(0x576362,0,.33,0,1.108,.06,1.108);
      });
      coat('metal',()=>fascia(0,.196,.523,.561,.17,0xc18f51));
      for(let i=0;i<4;i++)box(0x564635,(i-1.5)*.09,.195,.546,.053,.061,.008,0,.24);
    });
    g.ped=ped;g.add(ped);
    return g;
  }

  function makeProposalDroneMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 蜡烛求婚无人机';
    const candles=makeModel('爱心蜡烛圈',(box,cyl,sph,form,coat)=>{
      const {lathe}=EncounterCraft(box,cyl,sph,form,coat);
      for(let i=0;i<18;i++){
        const a=i/18*TAU2,x=1.438*Math.sin(a)**3,z=.083*(5+13*Math.cos(a)-5*Math.cos(a*2)-2*Math.cos(a*3)-Math.cos(4*a));
        coat('ceramic',()=>cyl(i%3?0xdf535f:0xffb196,x,.099,z,.064,.198));
        lathe(0xffe78a,x,.201,z,[[0,.014],[.047,.036],[.104,.007]],7);
      }
    });
    const drone=makeModel('送钻戒无人机',(box,cyl,sph,form,coat)=>{
      const {pad,fine,wire}=EncounterCraft(box,cyl,sph,form,coat);
      coat('plastic',()=>pad(0xe3e6dd,0,0,0,.312,.135,.369));
      for(const s of [-1,1])for(const j of [-1,1]){
        wire(0x39414a,.035,[[s*.09,.01,j*.09],[s*.38,.026,j*.38]],'metal',false);
        cyl(0xf28a67,s*.38,.034,j*.38,.062,.086);
        pad(0x2e3d43,s*.38,.095,j*.38,.437,.019,.053,s*j*.83);
      }
      wire(0xc39d58,.012,[[0,-.041,0],[0,-.316,0]],'metal',false);
      coat('cloth',()=>pad(0xc43738,0,-.34,0,.22,.146,.22));
      fine('metal',()=>{
        box(0xffd070,0,-.34,0,.22,.016,.226);
        box(0xf1c461,0,-.34,0,.042,.151,.226);
      });
    });
    drone.position.set(0,2.35,0);
    g.candles=candles;g.drone=drone;g.add(candles,drone);
    return g;
  }

  function makeBarberStallMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 露天理发椅';
    const chair=makeModel('老式露天理发椅',(box,cyl,sph,form,coat)=>{
      const {lathe,pad,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>lathe(0xa9b8b7,0,0,0,[[0,.367],[.036,.38],[.093,.226],[.128,.129],[.322,.083],[.399,.172],[.444,.218]],18));
      coat('cloth',()=>{
        pad(0xac4143,0,.52,0,.66,.16,.66);
        pad(0x982e31,0,.927,-.29,.66,.718,.128,0,0,-.103);
        pad(0xc8554e,0,1.291,-.319,.331,.138,.136);
        for(const s of [-1,1])pad(0x553932,s*.292,.775,.032,.091,.083,.487);
      });
      for(const s of [-1,1])wire(0xb7c0bc,.023,[[s*.286,.488,.234],[s*.288,.746,.234],[s*.288,.75,-.229],[s*.29,.587,-.248]],'metal',false);
      fine('cloth',()=>{for(let i=-2;i<=2;i++)pad(0xb33f43,i*.105,.918,-.224,.099,.553,.046,0,0,-.105);});
    });
    const cape=makeModel('飞出理发围布',(box,cyl,sph,form,coat)=>{
      coat('cloth',()=>{
        for(let i=-4;i<=4;i++){
          const y=.033*Math.cos(i*2.1);
          form(FORM3.loft('z',[[-.561,.056,.013,0,.024],[-.268,.061,.022,0,.064],[.1,.061,.018],[.56,.059,.012,0,-.099]],8,.4),
            i%2?0xe8e5d8:0xfffbee,i*.113,y,0);
          box(0x506e7c,i*.113,y-.071,.436,.114,.043,.027);
        }
      });
    });
    cape.visible=false;
    cape.position.y=1.2;
    g.chair=chair;g.cape=cape;g.add(chair,cape);
    return g;
  }

  function makeCarwashFoamMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 自助洗车泡沫机';
    const kiosk=makeModel('自助洗车泡沫亭',(box,cyl,sph,form,coat)=>{
      const {pad,fascia,grille,wire,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('metal',()=>{
        pad(0x286797,0,1.05,0,1.25,2.1,.78);
        pad(0xc3d2c8,0,1.254,.383,1.075,1.466,.044);
        pad(0x304655,0,1.724,.417,.934,.386,.042);
        pad(0x45545c,0,.977,.415,.655,.891,.031);
      });
      fascia(0,1.742,.459,.834,.302,0xf4ca4b);
      grille(.004,.269,.394,.786,.23,6);
      fine('plastic',()=>{
        pad(0x709daf,0,1.115,.434,.537,.381,.024);
        for(let i=0;i<3;i++)cyl([0xc13e3a,0x31a85c,0xf6a341][i],(i-1)*.171,.767,.442,.049,.041,0,0,Math.PI/2);
        pad(0xc33c32,.684,1.01,.354,.164,.334,.147,0,.36);
      });
      wire(0x1a2b39,.032,[[.43,.657,.411],[.45,.241,.438],[.527,.093,.441],[.767,.115,.407],[.88,.326,.376],[.777,.942,.364]],'rubber',false);
      wire(0xb5c0c1,.037,[[.668,1.052,.358],[.87,1.259,.369],[.97,1.253,.373]],'metal',false);
    });
    const volcano=new THREE.Group();
    for(let i=0;i<9;i++){
      const a=i/9*TAU2,r=.45+(i%3)*.58;
      const b=makeModel('泡沫山_'+i,(box,cyl,sph,form,coat)=>{
        coat('gloss',()=>{
          sph(0xd9eaf2,0,0,0,.482,.418,.426);
          for(let j=0;j<6;j++){
            const a=i+j*2.39,d=.339;
            sph(j%2?0xf8f8ee:0xbecfdc,Math.sin(a)*d,Math.sin(j*1.74)*.278,Math.cos(a)*d,.215,.189,.22);
          }
        });
      });
      b.position.set(Math.cos(a)*r,.45+(i%3)*.55,Math.sin(a)*r+1.1);
      volcano.add(b);
    }
    volcano.visible=false;
    g.kiosk=kiosk;g.volcano=volcano;g.add(kiosk,volcano);
    return g;
  }

  // ---- 室内偶遇建模（4 个） ----
  function makeHotelLuggageMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 酒店行李金字塔车';
    const cart=makeModel('金光门童行李车',(box,cyl,sph,form,coat)=>{
      const {pad,wire,wheel}=EncounterCraft(box,cyl,sph,form,coat);
      coat('cloth',()=>pad(0x942d38,0,.22,0,1.25,.14,1.85));
      coat('metal',()=>{
        pad(0xbc8a33,0,.181,0,1.26,.059,1.867);
        box(0xc29142,0,2.083,0,.068,.067,1.77);
        for(const j of [-1,1]){
          const z=.876*j;
          wire(0xd7a745,.04,[[-.58,.23,z],[-.58,1.82,z],[-.521,1.996,z],[-.308,2.076,z],[.308,2.076,z],[.521,1.996,z],[.58,1.82,z],[.58,.23,z]],'metal',false);
          for(const s of [-1,1])cyl(0xf5d78d,s*.58,.338,z,.058,.126);
        }
      });
      for(const j of [-1,1])for(const s of [-1,1])wheel(s*.511,.086,j*.721,.086,.08);
    });
    const pile=new THREE.Group();
    const cols=[0x8c5b32,0xc89a5a,0x6e472b,0xd9a834,0x9e3b3b];
    for(let i=0;i<5;i++){
      const c=makeModel('奢华行李箱_'+i,(box,cyl,sph,form,coat)=>{
        EncounterCraft(box,cyl,sph,form,coat).valise(cols[i],.844-i*.1,.314,.633-i*.06);
      });
      c.position.set((i%2?-.08:.08),.456+i*.326,0);
      pile.add(c);
    }
    g.cart=cart;g.pile=pile;g.add(cart,pile);
    return g;
  }

  function makeGymProteinMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 健身房蛋白粉桶';
    const tub=makeModel('巨型蛋白粉桶与哑铃',(box,cyl,sph,form,coat)=>{
      const {lathe,fine}=EncounterCraft(box,cyl,sph,form,coat);
      coat('plastic',()=>lathe(0x182e38,0,0,0,[[0,.208],[.03,.247],[.502,.26],[.577,.211],[.607,.215],[.628,.19]],15));
      coat('plastic',()=>cyl(0xc43939,0,.659,0,.241,.103));
      fine('gloss',()=>{
        cyl(0xcf503a,0,.323,0,.26,.281);
        cyl(0xf3db94,0,.432,0,.262,.033);
        for(let i=0;i<15;i++){
          const a=i*TAU2/15;
          box(0x682a29,.24*Math.sin(a),.659,.24*Math.cos(a),.022,.081,.017,a);
          box(0xf4e7b8,.26*Math.sin(a),.312,.26*Math.cos(a),.055,i%2?.126:.059,.016,a,.35);
        }
      });
    });
    const snow=makeModel('洒满地面蛋白粉',(box,cyl,sph,form,coat)=>{
      EncounterCraft(box,cyl,sph,form,coat).spill(0xe9e2d2,2.0,2);
      for(let i=0;i<5;i++)sph(0xf7f1df,.563+Math.cos(2.4*i)*.34,.016,.32+Math.sin(i*2.4)*.281,.229,.062,.172);
    });
    snow.visible=false;
    tub.position.set(.85,0,.35);
    const weight=makeModel('镀铬短哑铃',(box,cyl,sph,form,coat)=>{
      cyl(0xa6b3b8,-.45,.12,.3,.037,.417,0,0,P/2);
      for(const s of [-1,1]){
        coat('rubber',()=>cyl(0x344044,-.45+s*.141,.12,.3,.12,.112,0,0,P/2));
        cyl(0xc3b782,-.45+s*.184,.12,.3,.084,.032,0,0,P/2);
      }
    });
    g.tub=tub;g.snow=snow;g.add(tub,weight,snow);
    return g;
  }

  function makeHospitalNeedleMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 医院大厅立柱';
    const pillar=makeModel('医院大厅立柱',(box,cyl,sph,form,coat)=>{
      const {lathe,pad,grille}=EncounterCraft(box,cyl,sph,form,coat);
      coat('ceramic',()=>lathe(0xdbe6ed,0,0,0,[[0,.34],[.183,.34],[.244,.309],[2.57,.309],[2.653,.339],[2.8,.339]],16));
      for(const y of [.204,1.28,1.33,2.552])cyl(0x367f82,0,y,0,.329,.027);
      pad(0x428890,0,1.79,.303,.388,.442,.055);
      for(const a of [0,P/2])box(0xfff8cd,0,1.824,.334,.23,.064,.018,0,a);
    });
    g.pillar=pillar;g.add(pillar);
    return g;
  }

  function makeAptCabbageMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 楼道冬储大白菜山';
    const cabbages=[];
    for(let i=0;i<7;i++){
      const c=makeModel('大白菜_'+i,(box,cyl,sph,form,coat)=>{
        const {wire}=EncounterCraft(box,cyl,sph,form,coat);
        coat('foliage',()=>{
          sph(0xbcd67b,0,0,0,.161,.179,.249);
          for(let j=0;j<7;j++){
            const a=j*TAU2/7+i*1.92,u=Math.cos(a),v=Math.sin(a);
            form(FORM3.loft('z',[[-.247,.054,.034,0,.068],[-.064,.101,.058,0,.139],[.151,.128,.048,0,.176],[.232,.068,.029,0,.15]],8),
              [0x648a43,0x94b85a,0xadca6b][(j+i)%3],0,0,0,0,a-P/2);
            wire(0xd8df9d,[.03,.018,.007],[[u*.083,v*.083,-.224],[u*.198,v*.198,-.067],[u*.221,v*.221,.133]],'foliage');
          }
          sph(0xe3e6bc,0,0,-.213,.105,.102,.048);
        });
      });
      c.position.set(((i%3)-1)*.446,.218+Math.floor(i/3)*.367,(i%2?-.116:.116));
      c.rotation.y=.216*Math.cos(i);
      cabbages.push(c);g.add(c);
    }
    g.cabbages=cabbages;
    return g;
  }

  return {makeAptCabbageMesh, makeArchRollMesh, makeBarberStallMesh, makeBronzeStatueMesh, makeCarwashFoamMesh, makeClawMachineMesh, makeDrivingSchoolMesh, makeDuskCrayfishMesh, makeGymProteinMesh, makeHospitalNeedleMesh, makeHotelLuggageMesh, makeMagicBoxMesh, makeMorningTreeMesh, makeNightDrunkMesh, makeNightSnackCartMesh, makeNoonLockersMesh, makeProposalDroneMesh};
})();
