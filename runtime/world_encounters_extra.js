// 17 个新增全城随机奇遇（昼夜时段专属 5 个 + 街头名场面 8 个 + 酒店/健身房/医院/住宅室内偶遇 4 个）
// 由 WorldEncounters 自动合并加载，共享 makeModel / FX / 扰乱结算工具。
const WorldEncountersExtra=(()=>{
  'use strict';
  const P=Math.PI, TAU2=Math.PI*2;

  function register(api){
    const {makeModel,addFX,dropFood,tell,sound,emitNews,emitQuote,
      knockPerson,stunCat,slowPursuer,nearbyPeople,nearbyCats,nearbyPursuers,
      triggerImpact,tickRovingVehicle,openSpot,groundAt,now,gap,T}=api;

    // ---- 昼夜时段专属建模（5 个） ----
    function makeMorningTreeMesh(){
      const g=new THREE.Group();
      g.name='时段奇遇 · 清晨树干撞背团';
      const tree=makeModel('公园老槐树',(box,cyl,sph)=>{
        cyl(0x6b472b,0,1.45,0,.34,2.9);
        sph(0x3f8f48,0,3.2,0,1.65,1.15,1.65);
        sph(0x4ea655,-.75,2.85,.45,.95,.8,.95);
        sph(0x4ea655,.78,2.95,-.35,.95,.8,.95);
      });
      const actors=[];
      for(let i=0;i<3;i++){
        const a=i/3*TAU2;
        const u=makeModel('撞背晨练大爷_'+i,(box,cyl,sph)=>{
          cyl(0x2d3a4b,0,.38,0,.15,.62);cyl([0xf2f4f7,0xd8e8f5,0xeae0c8][i],0,.95,0,.22,.62);
          sph(0xf2cba4,0,1.42,0,.15,.16,.15);
        });
        u.position.set(Math.cos(a)*.82,0,Math.sin(a)*.82);
        u.rotation.y=-a-P/2;
        actors.push(u);g.add(u);
      }
      g.tree=tree;g.actors=actors;g.add(tree);
      return g;
    }

    function makeNoonLockersMesh(){
      const g=new THREE.Group();
      g.name='时段奇遇 · 午高峰外卖柜';
      const cab=makeModel('智能外卖柜',(box)=>{
        box(0xffc61a,0,1.1,0,2.5,2.2,.68);
        box(0x222933,0,1.25,.36,.42,.62,.04); // 红灯报错屏
        box(0xff3b3b,0,1.42,.39,.28,.12,.02);
      });
      const doors=[];
      for(let r=0;r<3;r++)for(let c=0;c<4;c++){
        const d=makeModel('外卖柜门',(box)=>{box(0xf4b41a,.2,0,0,.4,.42,.04);});
        d.position.set(-1.12+c*.56,.45+r*.58,.36);
        doors.push(d);g.add(d);
      }
      const actors=[];
      for(let i=0;i<3;i++){
        const a=makeModel('焦急社畜_'+i,(box,cyl,sph)=>{
          cyl(0x28323e,0,.38,0,.14,.62);cyl([0x3b6594,0x4f7868,0x7c5878][i],0,.95,0,.21,.62);sph(0xf2cba4,0,1.42,0,.15,.16,.15);
        });
        a.position.set((i-1)*.85,0,1.15);
        a.rotation.y=P;
        actors.push(a);g.add(a);
      }
      g.cab=cab;g.doors=doors;g.actors=actors;g.add(cab);
      return g;
    }

    function makeDuskCrayfishMesh(){
      const g=new THREE.Group();
      g.name='时段奇遇 · 黄昏麻辣小龙虾摊';
      const table=makeModel('大排档折叠桌与龙虾盆',(box,cyl,sph)=>{
        box(0x2e82c8,0,.68,0,1.65,.08,1.05);
        cyl(0xd93838,0,.85,0,.48,.22); // 铁盆
        sph(0xe84228,0,.98,0,.42,.18,.42); // 满盆红彤彤小龙虾
        cyl(0x2d8a4e,.55,.88,.25,.08,.32); // 冰啤酒瓶
        cyl(0x2d8a4e,-.55,.88,-.22,.08,.32);
        box(0xd93838,-1.15,.22,0,.34,.44,.34); // 红塑料凳
        box(0xd93838,1.15,.22,0,.34,.44,.34);
      });
      const oilPool=makeModel('麻辣红油滑道',(box,cyl)=>{
        cyl(0xd93b1c,0,.03,0,2.25,.05);
        cyl(0xff6b2b,.5,.05,-.3,.75,.04);
      });
      oilPool.visible=false;
      g.table=table;g.oilPool=oilPool;g.add(table,oilPool);
      return g;
    }

    function makeNightDrunkMesh(){
      const g=new THREE.Group();
      g.name='时段奇遇 · 夜晚微醺撸猫大叔';
      const uncle=makeModel('微醺摇晃大叔',(box,cyl,sph)=>{
        cyl(0x2b3645,0,.38,0,.16,.62);cyl(0xd9e3ed,0,.95,0,.23,.62);sph(0xffb8a8,0,1.42,0,.15,.16,.15); // 脸微红
        cyl(0x2d8a4e,.28,.88,.22,.07,.32,0,.4); // 酒瓶
      });
      const fakeDog=makeModel('怀里挣扎猫影',(box,cyl,sph)=>{
        sph(0xf0943b,0,1.05,.32,.24,.18,.26);
        sph(0xf0943b,.18,1.2,.38,.12,.12,.12);
      });
      fakeDog.visible=false;
      g.uncle=uncle;g.fakeDog=fakeDog;g.add(uncle,fakeDog);
      return g;
    }

    function makeNightSnackCartMesh(){
      const g=new THREE.Group();
      g.name='时段奇遇 · 深夜烤冷面三轮车';
      const cart=makeModel('发光小吃三轮车',(box,cyl)=>{
        box(0xc93b3b,0,.78,-.2,1.35,.85,1.85);
        box(0xffe178,0,1.85,-.2,1.45,.42,1.88); // 发光灯箱顶棚
        cyl(0x3a4856,-.62,1.38,-1.0,.04,1.05);
        cyl(0x3a4856,.62,1.38,-1.0,.04,1.05);
        cyl(0x3a4856,-.62,1.38,.65,.04,1.05);
        cyl(0x3a4856,.62,1.38,.65,.04,1.05);
        box(0x222830,0,.62,1.15,.55,.22,.9); // 三轮车头
        cyl(0x1b2026,0,.28,1.5,.28,.12,0,0,P/2);
        cyl(0x1b2026,-.72,.28,-.65,.28,.12,0,0,P/2);
        cyl(0x1b2026,.72,.28,-.65,.28,.12,0,0,P/2);
      });
      const vendor=makeModel('烤冷面老板',(box,cyl,sph)=>{
        cyl(0x28323e,0,.38,.9,.15,.62);cyl(0xf4f4f0,0,.95,.9,.22,.62);sph(0xf2cba4,0,1.42,.9,.15,.16,.15);
      });
      g.cart=cart;g.vendor=vendor;g.add(cart,vendor);
      return g;
    }

    // ---- 街头名场面建模（8 个） ----
    function makeClawMachineMesh(){
      const g=new THREE.Group();
      g.name='街头奇遇 · 3米巨型抓娃娃机';
      const frame=makeModel('巨型抓娃娃机壳',(box)=>{
        box(0xff5e8a,0,.55,0,2.2,1.1,2.2);
        box(0xffdf4f,0,2.95,0,2.3,.38,2.3);
        for(const [cx,cz] of [[-1.02,-1.02],[1.02,-1.02],[-1.02,1.02],[1.02,1.02]]){
          box(0xff5e8a,cx,1.95,cz,.14,1.9,.14);
        }
        box(0x28323e,0,.55,1.12,.72,.52,.12); // 取物口
      });
      const claw=new THREE.Group();
      claw.position.set(0,2.35,0);
      claw.add(makeModel('机械巨爪',(box,cyl)=>{
        cyl(0x9aa6b2,0,.35,0,.05,.7);
        cyl(0xffd24c,0,0,0,.26,.16);
        box(0xd8e2ec,-.24,-.28,0,.08,.48,.08,0,.4);
        box(0xd8e2ec,.24,-.28,0,.08,.48,.08,0,-.4);
        box(0xd8e2ec,0,-.28,.24,.08,.48,.08,0,0,-.4);
      }));
      const caughtCat=makeModel('被抓起半空猫',(box,cyl,sph)=>{
        sph(0xf0943b,0,-.52,0,.26,.22,.28);
        sph(0xf0943b,.22,-.38,0,.14,.14,.14);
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
      arch.add(makeModel('彩虹充气拱门',(box,cyl)=>{
        const cols=[0xff5252,0xffae24,0xffe159,0x52c878,0x42a8f5,0x9e63ff];
        for(let i=0;i<11;i++){
          const a=i/10*P;
          cyl(cols[i%cols.length],Math.cos(a)*2.25,Math.sin(a)*2.45+.35,0,.42,.72,0,0,a-P/2);
        }
      }));
      const bags=makeModel('沙袋锚绳',(box)=>{
        box(0xc8a46e,-2.25,.18,0,.52,.36,.52);
        box(0xc8a46e,2.25,.18,0,.52,.36,.52);
      });
      g.arch=arch;g.bags=bags;g.add(arch,bags);
      return g;
    }

    function makeDrivingSchoolMesh(){
      const g=new THREE.Group();
      g.name='街头奇遇 · 驾校科目二教练车';
      const car=makeModel('驾校教练车',(box,cyl)=>{
        box(0xf4f7fa,0,.55,0,1.72,.58,3.6);
        box(0xe2e8f0,0,1.06,-.15,1.46,.52,1.85);
        box(0xd93838,0,.62,0,1.75,.14,3.62); // 红腰线
        box(0xffdf4f,0,1.42,-.1,.75,.22,.32); // 驾校顶灯
        box(0x283645,0,1.05,.82,1.38,.42,.08,0,0,-.22);
        for(const [wx,wz] of [[-.88,1.15],[.88,1.15],[-.88,-1.15],[.88,-1.15]]){
          cyl(0x1f242b,wx,.32,wz,.32,.18,0,0,P/2);
        }
      });
      g.car=car;g.add(car);
      return g;
    }

    function makeMagicBoxMesh(){
      const g=new THREE.Group();
      g.name='街头奇遇 · 魔术师大变活人箱';
      const boxM=makeModel('红黑魔术箱',(box)=>{
        box(0x1d222b,0,.78,0,1.25,1.56,1.05);
        box(0xd93838,0,.78,.54,1.05,1.36,.04);
        box(0xffd24c,0,1.58,0,1.3,.08,1.1);
      });
      const magician=makeModel('高帽魔术师',(box,cyl,sph)=>{
        cyl(0x1a1e26,0,.38,0,.15,.62);cyl(0x1e2430,0,.95,0,.22,.62);sph(0xf2cba4,0,1.42,0,.15,.16,.15);
        cyl(0x181c24,0,1.76,0,.18,.38); // 魔术高礼帽
        cyl(0x181c24,0,1.58,0,.3,.04);
      });
      magician.position.set(1.25,0,.2);
      const popRat=makeModel('箱顶钻出巨鼠影',(box,cyl,sph)=>{
        sph(0x8a8f96,0,1.82,0,.28,.24,.28);
        sph(0xffa8b8,-.22,2.04,0,.12,.12,.06);
        sph(0xffa8b8,.22,2.04,0,.12,.12,.06);
      });
      popRat.visible=false;
      g.boxM=boxM;g.magician=magician;g.popRat=popRat;g.add(boxM,magician,popRat);
      return g;
    }

    function makeBronzeStatueMesh(){
      const g=new THREE.Group();
      g.name='街头奇遇 · 金色街头铜人';
      const ped=makeModel('铜人底座',(box)=>{box(0x3a424d,0,.18,0,1.15,.36,1.15);});
      const statue=makeModel('金色街头铜人',(box,cyl,sph)=>{
        cyl(0xd9a834,0,.72,0,.16,.66);
        cyl(0xe6b83e,0,1.32,0,.23,.64);
        sph(0xf0c448,0,1.8,0,.16,.17,.16);
        cyl(0xd9a834,-.34,1.52,.18,.07,.54,0,.45,.6); // 摆 Pose 手臂
        cyl(0xd9a834,.34,1.52,.18,.07,.54,0,-.45,-.6);
      });
      g.ped=ped;g.statue=statue;g.add(ped,statue);
      return g;
    }

    function makeProposalDroneMesh(){
      const g=new THREE.Group();
      g.name='街头奇遇 · 蜡烛求婚无人机';
      const candles=makeModel('爱心蜡烛圈',(box,cyl)=>{
        for(let i=0;i<10;i++){
          const a=i/10*TAU2;
          cyl(0xff527a,Math.cos(a)*1.45,.12,Math.sin(a)*1.45,.07,.24);
          cyl(0xffe159,Math.cos(a)*1.45,.28,Math.sin(a)*1.45,.04,.08);
        }
      });
      const couple=makeModel('单膝求婚情侣',(box,cyl,sph)=>{
        cyl(0x1f2833,-.55,.32,0,.18,.58);sph(0xf2cba4,-.55,.82,0,.15,.16,.15); // 单膝下跪男主
        cyl(0xff7896,.65,.78,0,.24,.95);sph(0xf2cba4,.65,1.42,0,.15,.16,.15); // 女主
      });
      const drone=makeModel('送钻戒无人机',(box,cyl)=>{
        box(0xf4f7fa,0,0,0,.62,.14,.62);
        cyl(0x28323e,-.38,.08,-.38,.22,.03);cyl(0x28323e,.38,.08,-.38,.22,.03);
        cyl(0x28323e,-.38,.08,.38,.22,.03);cyl(0x28323e,.38,.08,.38,.22,.03);
        box(0xd93838,0,-.34,0,.22,.18,.22); // 丝绒戒指盒
      });
      drone.position.set(0,2.35,0);
      g.candles=candles;g.couple=couple;g.drone=drone;g.add(candles,couple,drone);
      return g;
    }

    function makeBarberStallMesh(){
      const g=new THREE.Group();
      g.name='街头奇遇 · 露天理发摊';
      const chair=makeModel('老式露天理发椅',(box,cyl,sph)=>{
        cyl(0x8899a8,0,.22,0,.38,.44);
        box(0xb53838,0,.52,0,.66,.16,.66);
        box(0xb53838,0,.95,-.32,.66,.82,.12);
        cyl(0xf2f4f7,0,.78,.05,.3,.58); // 围布顾客
        sph(0xf2cba4,0,1.25,.05,.16,.17,.16);
      });
      const barber=makeModel('托尼理发师',(box,cyl,sph)=>{
        cyl(0x222830,0,.38,0,.15,.62);cyl(0x2b3645,0,.95,0,.22,.62);sph(0xf2cba4,0,1.42,0,.15,.16,.15);
      });
      barber.position.set(.75,0,-.22);
      const cape=makeModel('飞出理发围布',(box)=>{box(0xf4f7fa,0,1.2,0,1.05,.06,1.15);});
      cape.visible=false;
      g.chair=chair;g.barber=barber;g.cape=cape;g.add(chair,barber,cape);
      return g;
    }

    function makeCarwashFoamMesh(){
      const g=new THREE.Group();
      g.name='街头奇遇 · 自助洗车泡沫机';
      const kiosk=makeModel('自助洗车泡沫亭',(box,cyl)=>{
        box(0x2884d8,0,1.05,0,1.25,2.1,.78);
        box(0xffe159,0,1.72,.41,.92,.4,.05);
        cyl(0xd93838,.78,.95,.35,.08,.65,0,.5); // 泡沫喷枪
      });
      const volcano=new THREE.Group();
      for(let i=0;i<9;i++){
        const a=i/9*TAU2,r=.45+(i%3)*.58;
        const b=makeModel('泡沫山_'+i,(box,cyl,sph)=>{sph(0xffffff,0,0,0,.55,.45,.55);});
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
      const cart=makeModel('金光门童行李车',(box,cyl)=>{
        box(0xb52b2b,0,.22,0,1.25,.14,1.85);
        cyl(0xd9a834,-.58,1.15,-.88,.04,1.9);cyl(0xd9a834,.58,1.15,-.88,.04,1.9);
        cyl(0xd9a834,-.58,1.15,.88,.04,1.9);cyl(0xd9a834,.58,1.15,.88,.04,1.9);
        box(0xd9a834,0,2.1,0,1.22,.08,1.82);
      });
      const pile=new THREE.Group();
      const cols=[0x8c5b32,0xc89a5a,0x6e472b,0xd9a834,0x9e3b3b];
      for(let i=0;i<5;i++){
        const c=makeModel('奢华行李箱_'+i,(box)=>{box(cols[i],0,0,0,.86-i*.1,.32,.66-i*.06);});
        c.position.set((i%2?-.08:.08),.46+i*.33,0);
        pile.add(c);
      }
      g.cart=cart;g.pile=pile;g.add(cart,pile);
      return g;
    }

    function makeGymProteinMesh(){
      const g=new THREE.Group();
      g.name='室内奇遇 · 健身房猛男自拍';
      const lifter=makeModel('健美自拍肌霸',(box,cyl,sph)=>{
        cyl(0x222830,0,.38,0,.18,.62);
        cyl(0xe89c72,0,.98,0,.32,.64); // 壮硕上身
        sph(0xf2cba4,0,1.46,0,.16,.17,.16);
        cyl(0xe89c72,-.42,1.12,0,.12,.48,0,0,.7);
        cyl(0xe89c72,.42,1.12,0,.12,.48,0,0,-.7);
      });
      const tub=makeModel('巨型蛋白粉桶',(box,cyl)=>{
        cyl(0x1f252e,.85,.34,.35,.26,.58);
        cyl(0xe83b3b,.85,.66,.35,.27,.1);
      });
      const snow=makeModel('漫天蛋白粉雪地',(box,cyl)=>{cyl(0xfaf8f2,0,.03,0,2.2,.05);});
      snow.visible=false;
      g.lifter=lifter;g.tub=tub;g.snow=snow;g.add(lifter,tub,snow);
      return g;
    }

    function makeHospitalNeedleMesh(){
      const g=new THREE.Group();
      g.name='室内奇遇 · 医院怕打针壮汉';
      const pillar=makeModel('医院大厅立柱',(box,cyl)=>{cyl(0xdbe6f0,0,1.4,0,.34,2.8);});
      const giant=makeModel('抱柱哭泣两米壮汉',(box,cyl,sph)=>{
        cyl(0x3a4856,0,.44,.42,.2,.76);cyl(0x2e82c8,0,1.15,.42,.34,.78);sph(0xf2cba4,0,1.72,.42,.18,.19,.18);
      });
      const nurse=makeModel('拿针筒护士',(box,cyl,sph)=>{
        cyl(0xf4f7fa,0,.78,1.15,.22,.98);sph(0xf2cba4,0,1.42,1.15,.15,.16,.15);
        cyl(0xd8e2ec,.28,1.08,.95,.05,.44,0,0,P/2); // 大针筒
      });
      g.pillar=pillar;g.giant=giant;g.nurse=nurse;g.add(pillar,giant,nurse);
      return g;
    }

    function makeAptCabbageMesh(){
      const g=new THREE.Group();
      g.name='室内奇遇 · 楼道冬储大白菜山';
      const cabbages=[];
      for(let i=0;i<7;i++){
        const c=makeModel('大白菜_'+i,(box,cyl,sph)=>{
          sph(0x88cc52,0,.22,0,.22,.24,.26);
          sph(0xf4fae8,0,.22,-.12,.16,.18,.14);
        });
        c.position.set(((i%3)-1)*.46,Math.floor(i/3)*.34,(i%2?-.2:.2));
        cabbages.push(c);g.add(c);
      }
      g.cabbages=cabbages;
      return g;
    }

    // ---- 17 个事件定义表 ----
    const EXTRA_SPECS={
      time_morning_tree:{
        id:'time_morning_tree',kind:'time',timeOfDay:'morning',name:'“谁嗓门大谁长寿”晨练喊山团',
        label:'吓领头大爷喊破音带偏全场',
        announce:'清晨公园一排大爷正闭眼齐声呐喊“我健康！”，坚信嗓门分贝与寿命成正比。',
        build:makeMorningTreeMesh
      },
      time_noon_lockers:{
        id:'time_noon_lockers',kind:'time',timeOfDay:'noon',name:'午高峰外卖柜死机修罗场',
        label:'拍开总控触发无差别开盲盒',
        announce:'午高峰智能外卖柜红灯死机，五名社畜正互相质问谁拿走了自己的黄焖鸡。',
        build:makeNoonLockersMesh
      },
      time_dusk_crayfish:{
        id:'time_dusk_crayfish',kind:'time',timeOfDay:'dusk',name:'¥198“仅限拍照”树脂道具大排档',
        label:'当场啃一口揭穿塑料道具菜',
        announce:'网红打卡席推出 ¥198“出片专用小龙虾套餐”，附带温馨提示：请勿真吃。',
        build:makeDuskCrayfishMesh
      },
      time_night_drunk:{
        id:'time_night_drunk',kind:'time',timeOfDay:'night',name:'深夜加班出现幻觉的程序员',
        label:'伪装成“生产环境新Bug”拦猫',
        announce:'凌晨街角加班程序员对着路灯喃喃“本地明明能跑”，情绪已接近奇点。',
        build:makeNightDrunkMesh
      },
      time_night_snackcart:{
        id:'time_night_snackcart',kind:'time',timeOfDay:'night',name:'“扫码才报价”深夜刺客烧烤摊',
        label:'碰翻招牌露出背后手写进价',
        announce:'深夜烧烤摊菜单拒绝标价，结账一串土豆 ¥38，招牌背面似有手写批注。',
        build:makeNightSnackCartMesh
      },
      street_claw_machine:{
        id:'street_claw_machine',kind:'street',name:'“保证能抓到”松爪娃娃机维权',
        label:'钻机箱踢出奖品触发拒赔条款',
        announce:'顾客连投八十元爪子一抬就松，客服正解释“这是为了增加您的成就感”。',
        build:makeClawMachineMesh
      },
      street_arch_roll:{
        id:'street_arch_roll',kind:'street',name:'“清仓最后三天”褪色拱门（已挂三年）',
        label:'拔掉气泵露出下一张“最后两天”',
        announce:'商铺门口挂了三年的“挥泪清仓最后三天”褪色拱门仍在顽强鼓风。',
        build:makeArchRollMesh
      },
      street_driving_school:{
        id:'street_driving_school',kind:'roving',name:'科目二教练车顿挫巡游',
        label:'窜过车头引发教练灵魂拷问',
        announce:'前方驾校教练车以 2km/h 剧烈顿挫，车内传出“你考驾照是为了消灭我吗”。',
        build:makeDrivingSchoolMesh,speed:2.2
      },
      street_magic_box:{
        id:'street_magic_box',kind:'street',name:'“托儿比观众多”街头猜碗摊',
        label:'掀开道具碗揭穿潮湾保险传单',
        announce:'三位穿同款夹克的“热心路人”正在街头魔术摊轮流表演轻松赢钱。',
        build:makeMagicBoxMesh
      },
      street_bronze_statue:{
        id:'street_bronze_statue',kind:'street',name:'时薪三十元街头金色铜人',
        label:'爬上鞋面击穿打工人最后忍耐',
        announce:'街头铜人正一动不动维持职业微笑，但眼神里写满了对下班的渴望。',
        build:makeBronzeStatueMesh
      },
      street_proposal_drone:{
        id:'street_proposal_drone',kind:'street',name:'形式主义无人机求婚现场',
        label:'顶歪无人机把钻戒盒送给追猫',
        announce:'街头求婚排场拉满，无人机正吊着钻戒盒缓慢下降并同步开启多机位直播。',
        build:makeProposalDroneMesh
      },
      street_barber_stall:{
        id:'street_barber_stall',kind:'street',name:'托尼“只剪一点点”理发摊',
        label:'窜过椅脚终结最后的信任',
        announce:'理发椅上顾客再三叮嘱“真的只剪一点点”，托尼老师微笑着点了点头。',
        build:makeBarberStallMesh
      },
      street_carwash_foam:{
        id:'street_carwash_foam',kind:'street',name:'“终生免费洗车”门店连夜跑路',
        label:'绊倒搬设备跑路的老板',
        announce:'办卡享“终生免费洗车”门店卷帘门半拉，老板正抓紧把高压水枪装上面包车。',
        build:makeCarwashFoamMesh
      },
      indoor_hotel_luggage:{
        id:'indoor_hotel_luggage',kind:'indoor',room:'hotel',name:'只为拍照叠三米的行李金字塔',
        label:'抽掉最底下那只空箱子',
        announce:'大堂门童正小心推着三米高行李塔，其实下面四层全是用来撑场面的空箱。',
        build:makeHotelLuggageMesh
      },
      indoor_gym_protein:{
        id:'indoor_gym_protein',kind:'indoor',room:'gym',name:'锻炼五分钟修图两小时肌霸',
        label:'踢滚哑铃打断核心塑形摆拍',
        announce:'健身房落地镜前肌霸已连续摆拍四十分钟，哑铃至今一尘不染。',
        build:makeGymProteinMesh
      },
      indoor_hospital_needle:{
        id:'indoor_hospital_needle',kind:'indoor',room:'hospital',name:'医院大厅晕针两米壮汉',
        label:'窜过脚边触发条件反射逃逸',
        announce:'两米肌霸死死抱住挂号厅立柱哭诉“我不是怕疼我是尊重生命”。',
        build:makeHospitalNeedleMesh
      },
      indoor_apt_cabbage:{
        id:'indoor_apt_cabbage',kind:'indoor',room:'residential',name:'楼道“绝对不占消防通道”囤菜山',
        label:'推倒白菜山验证消防通道宽度',
        announce:'居民楼道堆满冬储大白菜，旁边贴着纸条：“已留出一只老鼠通过的缝隙”。',
        build:makeAptCabbageMesh
      }
    };

    // ---- 17 个事件讽刺与黑色幽默结算 ----
    function disruptExtra(ev,ctx){
      const {spot,people,cats,pur,foodMult,catStunMult}=ctx;
      const drop=(k,n=2)=>{for(let i=0;i<n*foodMult;i++)dropFood(ev.x+(Math.random()-.5)*120,ev.y+(Math.random()-.5)*120,k);};
      switch(ev.id){
        case 'time_morning_tree':{
          sound(ev,'click');
          tell(ev,'领头大爷受惊破音喊出“有老鼠！”，后排十人闭眼齐声复读“有老鼠！我健康！”','#8be86b',18);
          for(const c of cats)stunCat(c,4.4*catStunMult,'被十位大爷的立体声复读绕晕！');
          for(const u of pur)slowPursuer(u,3.8,'大爷们别复读了到底哪边有鼠！');
          emitNews('morningTree',spot);emitQuote('morningTree');
          return true;
        }
        case 'time_noon_lockers':{
          sound(ev,'crash');
          tell(ev,'外卖柜 20 格全开变无差别盲盒！拿到轻食沙拉的社畜当场破防！','#ffc61a',18);
          if(ev.mesh?.doors)ev.mesh.doors.forEach(d=>{d.rotation.y=-1.45;});
          drop('rice',2);drop('coffee',1);
          for(const n of people)knockPerson(n,ev,'谁把我的黄焖鸡换成了水煮鸡胸肉！！',2.8);
          for(const c of cats)stunCat(c,3.8*catStunMult,'被交换盲盒的社畜围在中间！');
          for(const u of pur)slowPursuer(u,3.6,'现场全是互相核对订单号的白领！');
          emitNews('noonLockers',spot);emitQuote('noonLockers');
          return true;
        }
        case 'time_dusk_crayfish':{
          sound(ev,'click');
          tell(ev,'主角一口啃出塑料脆响！网红们这才惊觉 ¥198 一盆龙虾全是树脂模型！','#ff5a36',18);
          if(ev.mesh?.oilPool)ev.mesh.oilPool.visible=true;
          for(const n of people)knockPerson(n,ev,'老板这龙虾怎么是塑料的啊？！',3.0);
          for(const c of cats)stunCat(c,4.2*catStunMult,'咬了一口塑料龙虾陷入怀疑！');
          for(const u of pur)slowPursuer(u,3.8,'摊主坚称“只卖情绪价值不卖真虾”！');
          emitNews('duskCrayfish',spot);emitQuote('duskCrayfish');
          return true;
        }
        case 'time_night_drunk':{
          sound(ev,'click');
          tell(ev,'加班程序员热泪盈眶以为复现了新 Bug，死死拦住追猫：“别动我的测试环境！”','#8be4ff',18);
          if(ev.mesh?.fakeDog)ev.mesh.fakeDog.visible=true;
          for(const c of cats)stunCat(c,5.8*catStunMult,'别拉我！我不是你的测试环境！！');
          for(const u of pur)slowPursuer(u,4.0,'这位程序员非要给老鼠提工单！');
          emitNews('nightDrunk',spot);emitQuote('nightDrunk');
          return true;
        }
        case 'time_night_snackcart':{
          sound(ev,'crash');
          tell(ev,'招牌翻面露出手写“土豆进价 3 毛”！刚付 ¥38 一串的食客瞬间围住摊主！','#ffe178',18);
          drop('chili',1);drop('rice',1);
          for(const n of people)knockPerson(n,ev,'进价三毛你卖我三十八？！退钱！！',2.8);
          for(const c of cats)stunCat(c,4.0*catStunMult,'被维权食客挤出烧烤摊！');
          for(const u of pur)slowPursuer(u,3.8,'摊主正解释“三十七块七是炭火情怀”！');
          emitNews('nightSnackCart',spot);emitQuote('nightSnackCart');
          return true;
        }
        case 'street_claw_machine':{
          sound(ev,'click');
          tell(ev,'主角踢出卡死奖品，客服立刻宣布：“遭遇不可抗鼠力，投币概不退还！”','#ff78a8',18);
          if(ev.mesh?.caughtCat)ev.mesh.caughtCat.visible=true;
          for(const n of people)knockPerson(n,ev,'投了八十块一只没抓上来还不退币？！',2.8);
          for(const c of cats)stunCat(c,4.4*catStunMult,'盯着机箱里打架的客服和顾客看愣了！');
          for(const u of pur)slowPursuer(u,3.6,'维权群众正拉着我评理！');
          emitNews('clawMachine',spot);emitQuote('clawMachine');
          return true;
        }
        case 'street_arch_roll':{
          sound(ev,'click');
          tell(ev,'挂了三年的“清仓最后三天”拱门瘪了下去，露出背面早就印好的“最后两天·明年继续”！','#ffae24',18);
          for(const n of people)knockPerson(n,ev,'你这最后三天怎么比我房贷还长？！',2.8);
          for(const c of cats)stunCat(c,4.0*catStunMult,'被瘪下去的旧拱门盖了个正着！');
          for(const u of pur)slowPursuer(u,3.6,'路人全停下来拍“最后两天”标语！');
          emitNews('archRoll',spot);emitQuote('archRoll');
          return true;
        }
        case 'street_driving_school':{
          sound(ev,'horn');
          ev.runDrift=(Math.random()<.5?1:-1)*.24;
          tell(ev,'学员受惊一脚把油门当刹车！教练车咆哮弹射冲向路边！！','#ffdf4f',18);
          for(const n of people)knockPerson(n,ev,'快离科目二教练车远点！',2.8);
          for(const c of cats)stunCat(c,4.0*catStunMult,'被教练车油门咆哮震慑！');
          for(const u of pur)slowPursuer(u,3.8,'教练车失控弹射了快躲开！');
          emitNews('drivingSchool',spot);emitQuote('drivingSchool');
          return true;
        }
        case 'street_magic_box':{
          sound(ev,'click');
          tell(ev,'掀开道具碗里面根本没球，只有一张潮湾保险传单！三个托儿对视一眼当场散伙！','#ffd84d',18);
          if(ev.mesh?.popRat)ev.mesh.popRat.visible=true;
          for(const n of people)knockPerson(n,ev,'合着刚才赢钱的全是你请的托儿？！',2.6);
          for(const c of cats)stunCat(c,4.2*catStunMult,'三个托儿逃跑时把追猫绊倒了！');
          for(const u of pur)slowPursuer(u,3.6,'现场全是假装互不认识的托儿！');
          emitNews('magicBox',spot);emitQuote('magicBox');
          return true;
        }
        case 'street_bronze_statue':{
          sound(ev,'crash');
          tell(ev,'时薪三十的金色铜人终于破功：“我不装了！加钱也不装了！”把游客吓翻一排！','#f0c448',18);
          for(const n of people)knockPerson(n,ev,'铜像不仅会动，还在吐槽时薪太低！',3.0);
          for(const c of cats)stunCat(c,4.0*catStunMult,'被破功辞职的铜人吓得后退！');
          emitNews('bronzeStatue',spot);emitQuote('bronzeStatue');
          return true;
        }
        case 'street_proposal_drone':{
          sound(ev,'crash');
          tell(ev,'无人机失衡把钻戒盒掉进猫嘴！新郎顾不上表白，全场改追猫抢钻戒！','#ff7896',18);
          for(const n of people)knockPerson(n,ev,'先别拍求婚了快追那只叼戒指的猫！！',2.6);
          for(const c of cats)stunCat(c,6.0*catStunMult,'别追我！这钻戒是无人机塞我嘴里的！');
          for(const u of pur)slowPursuer(u,4.2,'男主哭喊着“那戒指是分二十四期买的”！');
          emitNews('proposalDrone',spot);emitQuote('proposalDrone');
          return true;
        }
        case 'street_barber_stall':{
          sound(ev,'click');
          tell(ev,'托尼手一抖推成地中海，还诚恳安慰：“换个角度看，您显得更有资历了。”','#e6f4ff',18);
          if(ev.mesh?.cape)ev.mesh.cape.visible=true;
          for(const n of people)knockPerson(n,ev,'我只让你修一下刘海啊托尼！！',2.8);
          for(const c of cats)stunCat(c,4.4*catStunMult,'被顾客怒甩的理发围布蒙住了头！');
          emitNews('barberStall',spot);emitQuote('barberStall');
          return true;
        }
        case 'street_carwash_foam':{
          triggerImpact(ev,ev.x,ev.y,{r:1.9,amount:8,glass:true,shake:.32,col:'#7fe2ff',label:'跑路洗车设备砸毁门面'});
          tell(ev,'“终生免费洗车”老板搬设备跑路滑倒砸毁门面！车主追问：“你的终生才三个月？！”','#7fe2ff',18);
          if(ev.mesh?.volcano)ev.mesh.volcano.visible=true;
          for(const n of people)knockPerson(n,ev,'退我两千块终生会员费！！',3.0);
          for(const c of cats)stunCat(c,4.2*catStunMult,'被冲进来的维权车主堵在洗车亭！');
          for(const u of pur)slowPursuer(u,4.0,'老板辩称“是指店铺的终生，今天刚好到期”！');
          emitNews('carwashFoam',spot);emitQuote('carwashFoam');
          return true;
        }
        case 'indoor_hotel_luggage':{
          triggerImpact(ev,ev.x,ev.y,{r:1.9,amount:7,glass:true,shake:.3,col:'#d9a834',label:'酒店大堂行李塔倒塌'});
          tell(ev,'三米奢华行李塔一推全塌砸翻大堂摆设——下面四层全是撑场面的空箱子！','#d9a834',18);
          drop('cheese',1);drop('milk',1);
          for(const n of people)knockPerson(n,ev,'搞了半天全是摆拍用的空箱子啊！',2.8);
          for(const c of cats)stunCat(c,4.2*catStunMult,'被一堆空名牌箱子盖在大堂里！');
          emitNews('hotelLuggage',spot);emitQuote('hotelLuggage');
          return true;
        }
        case 'indoor_gym_protein':{
          sound(ev,'crash');
          tell(ev,'摆拍四十分钟一尘不染的肌霸脚滑打翻蛋白粉，最先抢救的是美颜手机！','#faf8f2',18);
          if(ev.mesh?.snow)ev.mesh.snow.visible=true;
          drop('milk',1);
          for(const n of people)knockPerson(n,ev,'我刚调好的滤镜和灯光全毁了！',2.8);
          for(const c of cats)stunCat(c,4.2*catStunMult,'呛了一嘴香草味蛋白粉！');
          emitNews('gymProtein',spot);emitQuote('gymProtein');
          return true;
        }
        case 'indoor_hospital_needle':{
          sound(ev,'crash');
          tell(ev,'“尊重生命”的晕针两米壮汉受惊狂奔，顺手把护士和追击猫带出挂号厅！','#7fe2ff',18);
          for(const n of people)knockPerson(n,ev,'别跑了你体检表还没盖章呢！！',2.8);
          for(const c of cats)stunCat(c,4.5*catStunMult,'被晕针壮汉带飞出大厅！');
          for(const u of pur)slowPursuer(u,4.0,'挡不住一位决心逃避打针的壮汉！');
          emitNews('hospitalNeedle',spot);emitQuote('hospitalNeedle');
          return true;
        }
        case 'indoor_apt_cabbage':{
          sound(ev,'crash');
          tell(ev,'冬储大白菜山倒塌彻底堵死楼道！纸条上“留出消防通道”的字样格外讽刺！','#88cc52',18);
          drop('banana',1);drop('rice',1);
          for(const n of people)knockPerson(n,ev,'早就说了消防通道不能堆白菜！！',2.8);
          for(const c of cats)stunCat(c,4.2*catStunMult,'被倒塌的大白菜堵在楼梯口！');
          for(const u of pur)slowPursuer(u,3.8,'物业正在现场补拍整改前照片！');
          emitNews('aptCabbage',spot);emitQuote('aptCabbage');
          return true;
        }
      }
      return false;
    }

    // ---- 17 个事件每帧动画 ----
    function tickExtra(ev,dt){
      const t=now(),m=ev.mesh;
      if(!m)return false;
      switch(ev.id){
        case 'time_morning_tree':
          if(m.actors)m.actors.forEach((u,i)=>{
            const a=i/3*TAU2,r=ev.disrupted?1.45:(.78+Math.abs(Math.sin(t*5+i))*.22);
            u.position.set(Math.cos(a)*r,ev.disrupted?Math.abs(Math.sin(t*14+i))*.25:0,Math.sin(a)*r);
          });
          if(m.tree&&ev.disrupted)m.tree.rotation.z=Math.sin(t*22)*.14;
          return true;
        case 'time_noon_lockers':
          if(m.actors&&ev.disrupted)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*14+i))*.26;});
          return true;
        case 'time_dusk_crayfish':
          if(m.table&&ev.disrupted)m.table.rotation.z+=(1.42-m.table.rotation.z)*Math.min(1,dt*10);
          return true;
        case 'time_night_drunk':
          if(m.uncle){
            m.uncle.rotation.z=Math.sin(t*3.2)*.14;
            if(ev.disrupted){m.uncle.position.x=Math.min(1.6,m.uncle.position.x+dt*1.4);if(m.fakeDog)m.fakeDog.position.x=m.uncle.position.x;}
          }
          return true;
        case 'time_night_snackcart':
          if(ev.disrupted&&m.cart){
            m.cart.rotation.z+=(.24-m.cart.rotation.z)*Math.min(1,dt*8);
          }
          return true;
        case 'street_claw_machine':
          if(m.claw){
            if(!ev.disrupted){m.claw.position.x=Math.sin(t*1.8)*.65;m.claw.position.z=Math.cos(t*1.3)*.65;}
            else{m.claw.position.y=2.55+Math.sin(t*6)*.22;m.claw.rotation.z=Math.sin(t*10)*.28;}
          }
          return true;
        case 'street_arch_roll':
          if(m.arch){
            if(!ev.disrupted)m.arch.rotation.z=Math.sin(t*2.6)*.04;
            else m.arch.scale.y=Math.max(.14,m.arch.scale.y-dt*2.2);
          }
          return true;
        case 'street_driving_school':{
          const jerk=Math.max(0,Math.sin(t*7.5))*ev.speed*1.6;
          tickRovingVehicle(ev,dt,{
            cruiseSpeed:jerk,runSpeed:10.5,radius:2.6,amount:14,maxRun:2.2,
            label:'科目二教练车油门当刹车撞毁',
            crashMsg:'教练车撞毁沿街设施熄火！教练长叹：“没事，你再补考一次我换台新车。”'
          });
          if(!ev.disrupted&&m.car)m.car.rotation.x=Math.sin(t*15)*.04;
          return true;
        }
        case 'street_magic_box':
          if(m.magician)m.magician.rotation.y=ev.disrupted?(t*10):Math.sin(t*2.5)*.4;
          if(m.popRat&&ev.disrupted)m.popRat.position.y=Math.abs(Math.sin(t*10))*.22;
          return true;
        case 'street_bronze_statue':
          if(m.statue&&ev.disrupted){
            m.statue.position.y=Math.abs(Math.sin(t*13))*.95;
            m.statue.rotation.y+=dt*8;
          }
          return true;
        case 'street_proposal_drone':
          if(m.drone){
            if(!ev.disrupted){m.drone.position.y=2.35+Math.sin(t*3)*.22;m.drone.rotation.y+=dt*2;}
            else{m.drone.position.x=Math.min(2.2,m.drone.position.x+dt*3.2);m.drone.position.y=Math.max(.35,m.drone.position.y-dt*2.4);m.drone.rotation.z+=(1.2-m.drone.rotation.z)*Math.min(1,dt*8);}
          }
          return true;
        case 'street_barber_stall':
          if(m.cape&&ev.disrupted){
            m.cape.position.z=Math.min(2.2,m.cape.position.z+dt*3.6);
            m.cape.position.y=Math.max(.18,1.2-(m.cape.position.z*.42));
          }
          return true;
        case 'street_carwash_foam':
          if(m.volcano&&ev.disrupted){
            const s=1+Math.sin(t*8)*.15+Math.min(.9,(t-ev.disruptAt)*.35);
            m.volcano.scale.set(s,s,s);
          }
          return true;
        case 'indoor_hotel_luggage':
          if(m.pile&&ev.disrupted){
            m.pile.children.forEach((c,i)=>{
              c.position.x+=((i%2?1:-1)*(1.1+i*.25)-c.position.x)*Math.min(1,dt*7);
              c.position.y+=(.18-c.position.y)*Math.min(1,dt*8);
              c.rotation.z+=((i%2?1.2:-1.2)-c.rotation.z)*Math.min(1,dt*7);
            });
          }
          return true;
        case 'indoor_gym_protein':
          if(ev.disrupted){
            if(m.lifter)m.lifter.rotation.x+=(1.42-m.lifter.rotation.x)*Math.min(1,dt*9);
            if(m.tub){m.tub.position.y=Math.max(.3,m.tub.position.y+dt*2.4);m.tub.rotation.z+=dt*10;}
          }
          return true;
        case 'indoor_hospital_needle':
          if(ev.disrupted){
            if(m.giant){m.giant.position.z=Math.min(2.4,m.giant.position.z+dt*3.5);m.giant.position.y=Math.abs(Math.sin(t*16))*.16;}
            if(m.nurse)m.nurse.position.z=Math.min(2.1,m.nurse.position.z+dt*3.2);
          }
          return true;
        case 'indoor_apt_cabbage':
          if(m.cabbages&&ev.disrupted){
            m.cabbages.forEach((c,i)=>{
              c.position.z=Math.min(2.2+(i%3)*.3,c.position.z+dt*(2.6+(i%3)*.5));
              c.position.y+=(.22-c.position.y)*Math.min(1,dt*10);
              if(c.position.z<2.1)c.rotation.x+=dt*8;
            });
          }
          return true;
      }
      return false;
    }

    return {specs:EXTRA_SPECS,disruptExtra,tickExtra};
  }

  return {register};
})();
