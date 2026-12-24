const DailyScene = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const makeModel=StreetModels.modelFactory('全城奇遇 · ');
  // ---- 昼夜时段专属建模（纯道具，人物由 EventNPCs 真实托管） ----
  function makeMorningTreeMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 清晨喊山老槐树';
    const tree=makeModel('公园老槐树',(box,cyl,sph)=>{
      cyl(0x6b472b,0,1.45,0,.34,2.9);
      sph(0x3f8f48,0,3.2,0,1.65,1.15,1.65);
      sph(0x4ea655,-.75,2.85,.45,.95,.8,.95);
      sph(0x4ea655,.78,2.95,-.35,.95,.8,.95);
    });
    g.tree=tree;g.add(tree);
    return g;
  }

  function makeNoonLockersMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 午高峰外卖柜';
    const cab=makeModel('智能外卖柜',(box)=>{
      box(0xffc61a,0,1.1,0,2.5,2.2,.68);
      box(0x222933,0,1.25,.36,.42,.62,.04);
      box(0xff3b3b,0,1.42,.39,.28,.12,.02);
    });
    const doors=[];
    for(let r=0;r<3;r++)for(let c=0;c<4;c++){
      const d=makeModel('外卖柜门',(box)=>{box(0xf4b41a,.2,0,0,.4,.42,.04);});
      d.position.set(-1.12+c*.56,.45+r*.58,.36);
      doors.push(d);g.add(d);
    }
    g.cab=cab;g.doors=doors;g.add(cab);
    return g;
  }

  function makeDuskCrayfishMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 黄昏树脂道具龙虾桌';
    const table=makeModel('大排档折叠桌与龙虾盆',(box,cyl,sph)=>{
      box(0x2e82c8,0,.68,0,1.65,.08,1.05);
      cyl(0xd93838,0,.85,0,.48,.22);
      sph(0xe84228,0,.98,0,.42,.18,.42);
      cyl(0x2d8a4e,.55,.88,.25,.08,.32);
      cyl(0x2d8a4e,-.55,.88,-.22,.08,.32);
      box(0xd93838,-1.15,.22,0,.34,.44,.34);
      box(0xd93838,1.15,.22,0,.34,.44,.34);
    });
    const oilPool=makeModel('散落塑料虾壳',(box,cyl)=>{cyl(0xd93b1c,0,.03,0,1.6,.04);});
    oilPool.visible=false;
    g.table=table;g.oilPool=oilPool;g.add(table,oilPool);
    return g;
  }

  function makeNightDrunkMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 深夜加班程序员路灯';
    const lamp=makeModel('深夜写字楼路灯',(box,cyl)=>{
      cyl(0x3a4856,0,1.5,0,.08,3.0);
      box(0xffe178,0,3.05,.25,.45,.12,.25);
      box(0x222830,.35,.12,.35,.46,.08,.34); // 地上的笔记本电脑
    });
    g.lamp=lamp;g.add(lamp);
    return g;
  }

  function makeNightSnackCartMesh(){
    const g=new THREE.Group();
    g.name='时段奇遇 · 深夜刺客烧烤摊';
    const cart=makeModel('发光小吃三轮车',(box,cyl)=>{
      box(0xc93b3b,0,.78,-.2,1.35,.85,1.85);
      box(0xffe178,0,1.85,-.2,1.45,.42,1.88);
      cyl(0x3a4856,-.62,1.38,-1.0,.04,1.05);
      cyl(0x3a4856,.62,1.38,-1.0,.04,1.05);
      cyl(0x3a4856,-.62,1.38,.65,.04,1.05);
      cyl(0x3a4856,.62,1.38,.65,.04,1.05);
      box(0x222830,0,.62,1.15,.55,.22,.9);
      cyl(0x1b2026,0,.28,1.5,.28,.12,0,0,P/2);
      cyl(0x1b2026,-.72,.28,-.65,.28,.12,0,0,P/2);
      cyl(0x1b2026,.72,.28,-.65,.28,.12,0,0,P/2);
    });
    g.cart=cart;g.add(cart);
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
    const car=new THREE.Group();
    car.add(StreetModels.vehicle('sedan','#f3f6fa',RoadFleet.variants.drivingSchool));
    const kit=[],glow=[];
    for(const s of [-1,1]){
      RIG.addPart(kit,RIG.boxG(.03,.11,2.85),'#d93838',s*.79,.66,-.04); // 教练车红腰线
      RIG.addPart(kit,RIG.boxG(.12,.08,.07),'#222830',s*.91,1.02,.52); // 教练辅助副后视镜
    }
    RIG.addPart(kit,FORM3.bevel(.78,.05,.32,.01),'#252c34',0,1.30,-.06);
    RIG.addPart(glow,FORM3.bevel(.72,.20,.26,.03),'#ffdf4f',0,1.42,-.06); // 驾校发光顶灯
    car.add(new THREE.Mesh(RoadModels.bakeTrim(kit),RoadModels.vehicleFinish()),new THREE.Mesh(RIG.bake(glow),RIG.matGlow()));
    g.car=car;g.add(car);
    return g;
  }

  function makeMagicBoxMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 猜碗戏法摊';
    const boxM=makeModel('红黑魔术桌',(box)=>{
      box(0x1d222b,0,.52,0,1.25,1.04,.95);
      box(0xd93838,0,.52,.49,1.05,.88,.04);
      box(0xffd24c,0,1.06,0,1.3,.06,.98);
    });
    const popRat=makeModel('潮湾保险小传单',(box)=>{box(0xffe159,0,1.14,0,.45,.04,.35);});
    popRat.visible=false;
    g.boxM=boxM;g.popRat=popRat;g.add(boxM,popRat);
    return g;
  }

  function makeBronzeStatueMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 金色铜人底座';
    const ped=makeModel('铜人底座',(box)=>{box(0x3a424d,0,.18,0,1.15,.36,1.15);});
    g.ped=ped;g.add(ped);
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
    const drone=makeModel('送钻戒无人机',(box,cyl)=>{
      box(0xf4f7fa,0,0,0,.62,.14,.62);
      cyl(0x28323e,-.38,.08,-.38,.22,.03);cyl(0x28323e,.38,.08,-.38,.22,.03);
      cyl(0x28323e,-.38,.08,.38,.22,.03);cyl(0x28323e,.38,.08,.38,.22,.03);
      box(0xd93838,0,-.34,0,.22,.18,.22);
    });
    drone.position.set(0,2.35,0);
    g.candles=candles;g.drone=drone;g.add(candles,drone);
    return g;
  }

  function makeBarberStallMesh(){
    const g=new THREE.Group();
    g.name='街头奇遇 · 露天理发椅';
    const chair=makeModel('老式露天理发椅',(box,cyl)=>{
      cyl(0x8899a8,0,.22,0,.38,.44);
      box(0xb53838,0,.52,0,.66,.16,.66);
      box(0xb53838,0,.95,-.32,.66,.82,.12);
    });
    const cape=makeModel('飞出理发围布',(box)=>{box(0xf4f7fa,0,1.2,0,1.05,.06,1.15);});
    cape.visible=false;
    g.chair=chair;g.cape=cape;g.add(chair,cape);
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
    g.name='室内奇遇 · 健身房蛋白粉桶';
    const tub=makeModel('巨型蛋白粉桶与哑铃',(box,cyl)=>{
      cyl(0x1f252e,.85,.34,.35,.26,.58);
      cyl(0xe83b3b,.85,.66,.35,.27,.1);
      cyl(0x3a424d,-.45,.12,.3,.12,.42,0,0,P/2);
    });
    const snow=makeModel('洒满地面蛋白粉',(box,cyl)=>{cyl(0xfaf8f2,0,.03,0,2.0,.05);});
    snow.visible=false;
    g.tub=tub;g.snow=snow;g.add(tub,snow);
    return g;
  }

  function makeHospitalNeedleMesh(){
    const g=new THREE.Group();
    g.name='室内奇遇 · 医院大厅立柱';
    const pillar=makeModel('医院大厅立柱',(box,cyl)=>{cyl(0xdbe6f0,0,1.4,0,.34,2.8);});
    g.pillar=pillar;g.add(pillar);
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

  return {makeAptCabbageMesh, makeArchRollMesh, makeBarberStallMesh, makeBronzeStatueMesh, makeCarwashFoamMesh, makeClawMachineMesh, makeDrivingSchoolMesh, makeDuskCrayfishMesh, makeGymProteinMesh, makeHospitalNeedleMesh, makeHotelLuggageMesh, makeMagicBoxMesh, makeMorningTreeMesh, makeNightDrunkMesh, makeNightSnackCartMesh, makeNoonLockersMesh, makeProposalDroneMesh};
})();
