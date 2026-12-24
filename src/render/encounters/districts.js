const DistrictScene = (() => {
  'use strict';
  const P=Math.PI, TAU2=TAU;
  const {makeArticulatedBird} = EncounterBirds;
  const eventModel=StreetModels.modelFactory('城区奇遇 · ');
  function buildEventMesh(id){
    const makeModel=eventModel;
    const g=new THREE.Group();
    g.name='随机奇遇 · '+id;
    switch(id){
      case 'hygiene_award':{
        const cart=makeModel('红旗评比车',(box,cyl)=>{
          box(0xf0e9d8,0,.45,0,1.2,.62,.75);
          cyl(0x2a2f36,-.45,.16,.36,.16,.08,0,0,P/2);
          cyl(0x2a2f36,.45,.16,.36,.16,.08,0,0,P/2);
          cyl(0xd8d8d8,0,1.35,0,.04,1.6);
        });
        const redFlag=makeModel('流动红旗',(box)=>{box(0xd92929,.42,1.88,0,.84,.58,.05);box(0xffe159,.42,1.88,.03,.42,.22,.02);});
        const whiteFlag=makeModel('投降白旗',(box)=>{box(0xeeeeee,.42,1.72,0,.84,.58,.05);});
        whiteFlag.visible=false;
        g.cart=cart;g.redFlag=redFlag;g.whiteFlag=whiteFlag;
        g.add(cart,redFlag,whiteFlag);
        return g;
      }
      case 'steamer_stall':{
        const cart=makeModel('早点蒸笼车',(box,cyl)=>{
          box(0xb56f36,0,.48,0,1.35,.82,.82);
          cyl(0xe2c086,-.28,1.08,0,.28,.38);
          cyl(0xe2c086,.28,1.12,0,.28,.44);
          box(0xd9453b,0,1.88,-.34,1.35,.32,.08);
        });
        g.cart=cart;g.add(cart);
        return g;
      }
      case 'quilt_line':{
        const poles=makeModel('晾衣竿架',(box,cyl)=>{
          cyl(0x6d5846,-1.6,1.2,0,.05,2.4);
          cyl(0x6d5846,1.6,1.2,0,.05,2.4);
          box(0x8c7b6b,0,2.28,0,3.2,.04,.04);
        });
        const quilt=makeModel('大花被子',(box)=>{
          box(0xe6496b,0,1.62,0,1.45,1.22,.1);
          box(0xffe066,-.35,1.72,.06,.3,.3,.02);
          box(0x7be088,.32,1.42,.06,.32,.32,.02);
        });
        const fish=makeModel('晾晒咸鱼',(box)=>{box(0x9fb5c7,.95,1.9,0,.16,.48,.06);box(0x8aa2b5,1.22,1.92,0,.16,.44,.06);});
        g.quilt=quilt;g.fish=fish;g.add(poles,quilt,fish);
        return g;
      }
      case 'inflatable_cat':{
        const base=makeModel('鼓风机底座',(box,cyl)=>{box(0x2e3947,0,.26,0,.95,.52,.95);cyl(0xd9483b,0,.54,0,.45,.1);});
        const body=makeModel('充气招财猫',(box,cyl,sph)=>{
          cyl(0xffc93b,0,1.65,0,.72,2.4);
          sph(0xffc93b,0,3.05,0,.74,.68,.72);
          box(0xd93838,0,2.25,.66,.55,.26,.1);
          box(0xffc93b,-.92,2.4,0,.35,.95,.32,0,.25);
          box(0xffc93b,.92,2.65,0,.35,1.05,.32,0,-.3);
          box(0x222222,-.24,3.15,.68,.12,.12,.06);
          box(0x222222,.24,3.15,.68,.12,.12,.06);
        });
        g.body=body;g.add(base,body);
        return g;
      }
      case 'nightmarket_tasting':{
        const stall=makeModel('试吃辣椒摊',(box,cyl)=>{
          box(0xc93b3b,0,.48,0,1.8,.84,.82);
          box(0xffe178,0,.94,0,1.6,.08,.7);
          cyl(0xff4229,-.45,1.08,0,.2,.24);
          cyl(0xff6b29,.1,1.08,0,.2,.24);
          box(0x9e2929,0,2.15,0,2.0,.18,1.2);
        });
        g.add(stall);
        return g;
      }
      case 'street_busker':{
        const boom=makeModel('蓝牙大音箱',(box,cyl)=>{
          box(0x222833,0,.36,0,.85,.62,.42);
          cyl(0x52e0ff,-.22,.36,.22,.18,.04,0,0,P/2);
          cyl(0xff52b7,.22,.36,.22,.18,.04,0,0,P/2);
          cyl(0x3a2a1e,1.1,.08,.4,.26,.14); // 打赏帽
        });
        g.boom=boom;g.add(boom);
        return g;
      }
      case 'square_dance':{
        const trike=makeModel('广场舞音响车',(box,cyl)=>{
          box(0xd93838,0,.44,0,1.2,.62,.78);
          box(0x1f252e,0,.95,0,.78,.58,.52);
          cyl(0xffdf4f,0,.95,.28,.2,.05,0,0,P/2);
        });
        g.trike=trike;g.add(trike);
        return g;
      }
      case 'dog_leash_tangle':{
        const d1=makeModel('宠物狗A',(box,cyl,sph)=>{box(0xd9a159,0,.24,0,.28,.24,.56);sph(0xd9a159,0,.38,.3,.14,.14,.16);});
        const d2=makeModel('宠物狗B',(box,cyl,sph)=>{box(0x8c5d38,0,.24,0,.28,.24,.56);sph(0x8c5d38,0,.38,.3,.14,.14,.16);});
        d1.position.set(-.65,0,.85);d2.position.set(.65,0,-.85);
        const rope=makeModel('牵引绳',(box)=>{box(0xff4242,0,.48,0,2.4,.04,.04);});
        g.dogs=[d1,d2];g.rope=rope;
        g.add(d1,d2,rope);
        return g;
      }
      case 'matchmaking_corner':{
        g.umbrellas=[];
        const cols=[0xe85d75,0x499be6,0xf2a63b];
        for(let i=0;i<3;i++){
          const umb=makeModel('相亲伞_'+i,(box,cyl,sph)=>{
            cyl(0x555c66,0,.78,0,.04,1.56);
            sph(cols[i],0,1.58,0,.95,.32,.95);
            for(let j=-1;j<=1;j++)box(0xfffef8,j*.36,1.18,.48,.24,.32,.03);
          });
          umb.position.set((i-1)*1.7,0,(i%2)*.4);
          g.umbrellas.push(umb);g.add(umb);
        }
        return g;
      }
      case 'ribbon_cut':{
        const carpet=makeModel('剪彩红毯',(box,cyl)=>{
          box(0xc92838,0,.02,0,3.8,.04,1.4);
          cyl(0xffd24c,-1.7,.55,0,.07,1.1);
          cyl(0xffd24c,1.7,.55,0,.07,1.1);
        });
        const ribbon=makeModel('剪彩红绸',(box)=>{box(0xff384d,0,.92,0,3.4,.12,.04);});
        g.ribbon=ribbon;g.add(carpet,ribbon);
        return g;
      }
      case 'coffee_relay':{
        const tray=makeModel('冰美式外带架',(box,cyl)=>{
          box(0x8c5b32,0,.42,0,.92,.08,.56);
          cyl(0x4a5562,0,.21,0,.08,.42);
          for(let i=-1;i<=1;i++)cyl(0x3a2417,i*.26,.6,0,.07,.24);
        });
        g.tray=tray;g.add(tray);
        return g;
      }
      case 'soap_bubble':{
        const buckets=makeModel('擦窗泡泡桶',(box,cyl)=>{
          box(0x4b5968,0,.26,0,1.5,.52,.85);
          cyl(0x52c8ff,-.38,.66,0,.26,.46);
          cyl(0xff78c8,.38,.66,0,.26,.46);
        });
        const drone=makeModel('送餐无人机',(box,cyl)=>{
          box(0x2d3540,0,0,0,.62,.14,.62);
          cyl(0x9ceeff,-.34,.1,.34,.22,.03);
          cyl(0x9ceeff,.34,.1,.34,.22,.03);
          cyl(0x9ceeff,-.34,.1,-.34,.22,.03);
          cyl(0x9ceeff,.34,.1,-.34,.22,.03);
          box(0xffb831,0,-.24,0,.4,.26,.32);
        });
        drone.position.set(0,2.35,0);
        g.drone=drone;g.add(buckets,drone);
        return g;
      }
      case 'chess_disaster':{
        const table=makeModel('象棋石桌',(box,cyl)=>{
          cyl(0x969ba1,0,.38,0,.22,.76);
          box(0xd8d3c5,0,.78,0,1.15,.1,1.15);
          box(0x8c5c32,0,.85,0,.82,.03,.82);
        });
        g.table=table;g.add(table);
        return g;
      }
      case 'school_balloons':{
        const stand=makeModel('氦气瓶架',(box,cyl)=>{cyl(0x4b749f,0,.48,0,.16,.96);});
        const bunch=new THREE.Group();
        const cols=[0xff5964,0xffd24c,0x52c8ff,0x6bd46b,0xd46bff,0xff9642];
        for(let i=0;i<8;i++){
          const b=makeModel('氦气球_'+i,(box,cyl,sph)=>{sph(cols[i%cols.length],0,0,0,.22,.26,.22);});
          const a=i/8*TAU2;
          b.position.set(Math.cos(a)*.42,2.15+(i%3)*.25,Math.sin(a)*.42);
          bunch.add(b);
        }
        g.bunch=bunch;g.add(stand,bunch);
        return g;
      }
      case 'viaduct_top':{
        const top=makeModel('巨型大陀螺',(box,cyl)=>{
          cyl(0xe85a3b,0,.46,0,.44,.52);
          cyl(0xffd24c,0,.12,0,.16,.24);
          cyl(0x47b59e,0,.58,0,.46,.12);
        });
        g.top=top;g.add(top);
        return g;
      }
      case 'taichi_squad':{
        const boom=makeModel('太极收音机',(box,cyl)=>{
          box(0x5c3c24,0,.22,0,.56,.34,.24);
          cyl(0xffe178,-.14,.22,.13,.09,.03,0,0,P/2);
          cyl(0xffe178,.14,.22,.13,.09,.03,0,0,P/2);
        });
        g.boom=boom;g.add(boom);
        return g;
      }
      case 'lake_wedding':{
        const arch=makeModel('湖畔婚纱反光板架',(box,cyl)=>{
          cyl(0x4a5562,.4,.65,1.55,.04,1.3);
          cyl(0xffef9e,.4,1.15,1.55,.48,.05,0,0,P/2);
          box(0xf8f8ff,0,.04,0,1.6,.04,1.4);
        });
        g.arch=arch;g.add(arch);
        return g;
      }
      case 'goose_patrol':{
        g.geese=[];
        for(let i=0;i<4;i++){
          const goose=makeModel('公园大白鹅_'+i,(box,cyl,sph)=>{
            sph(0xfafaf5,0,.3,0,.18,.16,.28);
            cyl(0xfafaf5,0,.54,.2,.055,.32);
            sph(0xfafaf5,0,.72,.22,.08,.08,.09);
            box(0xff8c24,0,.71,.33,.06,.04,.12);
          });
          goose.position.set((i-1.5)*.9,0,(i%2)*.6);
          g.geese.push(goose);g.add(goose);
        }
        return g;
      }
      case 'forklift_drift':{
        const lift=makeModel('工业叉车',(box,cyl)=>{
          box(0xf5ae29,0,.62,0,1.25,.88,1.9);
          box(0x28323e,0,1.35,.2,1.1,.85,.95);
          box(0x555c66,-.34,.22,1.4,.12,.06,1.1);
          box(0x555c66,.34,.22,1.4,.12,.06,1.1);
          box(0xc99c62,0,.66,1.45,.95,.75,.95);
          box(0xb5864c,0,1.35,1.45,.85,.6,.85);
        });
        g.lift=lift;g.add(lift);
        return g;
      }
      case 'paint_spill':{
        const cart=makeModel('荧光油漆车',(box,cyl)=>{
          box(0x5a6570,0,.38,0,1.35,.16,.88);
          cyl(0xff4db8,-.38,.66,0,.22,.42);
          cyl(0x4dff88,0,.66,0,.22,.42);
          cyl(0xffe14d,.38,.66,0,.22,.42);
        });
        const pool=makeModel('荧光油漆池',(box,cyl)=>{
          cyl(0xff4db8,-.4,.02,.2,.85,.03);
          cyl(0x4dff88,.45,.02,-.2,.9,.03);
          cyl(0xffe14d,0,.025,.4,.75,.03);
        });
        pool.visible=false;
        g.cart=cart;g.pool=pool;g.add(cart,pool);
        return g;
      }
      case 'blindbox_qc':{
        const crate=makeModel('易碎盲盒大木箱',(box)=>{
          box(0xc99c62,0,.68,0,1.36,1.36,1.36);
          box(0xd93838,0,.68,.7,.72,.26,.04);
        });
        g.crate=crate;g.add(crate);
        return g;
      }
      case 'fish_escape':{
        const crates=makeModel('海鲜鱼筐堆',(box,cyl)=>{
          box(0x3482b8,-.6,.28,0,.85,.56,.75);
          box(0x3482b8,.6,.28,0,.85,.56,.75);
          box(0xcceeff,0,.58,0,1.7,.1,.62); // 碎冰
        });
        g.crates=crates;g.add(crates);
        return g;
      }
      case 'crab_auction':{
        const stage=makeModel('海鲜拍卖台',(box)=>{
          box(0x6e4427,0,.45,0,1.8,.9,1.1);
          box(0xd93838,0,.94,0,1.6,.08,.9);
        });
        const crab=makeModel('巨型帝王蟹',(box,cyl,sph)=>{
          sph(0xe84830,0,1.15,0,.44,.22,.36);
          box(0xff5a3d,-.58,1.25,.25,.35,.14,.14,0,.4);
          box(0xff5a3d,.58,1.25,.25,.35,.14,.14,0,-.4);
        });
        g.crab=crab;g.add(stage,crab);
        return g;
      }
      case 'seagull_raid':{
        const table=makeModel('海滨小吃桌',(box,cyl)=>{
          cyl(0x7c5a3c,0,.42,0,.14,.84);
          cyl(0xf2ead8,0,.86,0,.68,.08);
          box(0xffd24c,0,.96,0,.38,.12,.26);
        });
        g.gulls=[];
        for(let i=0;i<5;i++){
          const gull=makeArticulatedBird('gull');
          const a=i/5*TAU2;
          gull.position.set(Math.cos(a)*1.8,2.6+(i%2)*.4,Math.sin(a)*1.8);
          g.gulls.push(gull);g.add(gull);
        }
        g.add(table);
        return g;
      }
      case 'dried_fish':{
        const rack=makeModel('晒咸鱼竹架',(box,cyl)=>{
          cyl(0x8c7046,-1.4,1.0,0,.06,2.0);
          cyl(0x8c7046,1.4,1.0,0,.06,2.0);
          box(0x9e8254,0,1.9,0,2.8,.06,.06);
          for(let i=-2;i<=2;i++)box(0x9db8cc,i*.52,1.52,0,.18,.52,.06);
        });
        g.rack=rack;g.add(rack);
        return g;
      }
      case 'sandcastle_contest':{
        const castle=makeModel('冠军大沙堡',(box,cyl)=>{
          box(0xe6cf98,0,.45,0,2.0,.9,1.8);
          cyl(0xdcc286,-.85,.95,-.75,.34,1.4);
          cyl(0xdcc286,.85,.95,-.75,.34,1.4);
          cyl(0xdcc286,-.85,.95,.75,.34,1.4);
          cyl(0xdcc286,.85,.95,.75,.34,1.4);
          cyl(0xf0daaa,0,1.25,0,.46,1.6);
          box(0xd93838,.28,2.15,0,.52,.28,.04); // 冠军小旗
        });
        g.castle=castle;g.add(castle);
        return g;
      }
      case 'shrimp_paste':{
        const jars=makeModel('百年虾酱坛',(box,cyl)=>{
          for(let i=-1;i<=1;i++){
            cyl(0x7c3e26,i*.85,.45,0,.34,.9);
            cyl(0xd9593b,i*.85,.92,0,.28,.08);
          }
        });
        g.jars=jars;g.add(jars);
        return g;
      }
      case 'birdwatching_masters':{
        g.birds=[];
        for(let i=0;i<3;i++){
          const lens=makeModel('长焦大炮三脚架_'+i,(box,cyl)=>{
            cyl(0x1f252e,0,.96,.12,.11,.92,0,0,P/2);
            cyl(0x3a424d,0,.48,0,.04,.95);
          });
          lens.position.set((i-1)*1.15,0,-1.05);
          g.add(lens);
        }
        for(let i=0;i<3;i++){
          const egret=makeArticulatedBird('egret');
          egret.position.set((i-1)*1.15,0,1.65+(i%2)*.55);
          egret.rotation.y=P+(i-1)*.3;
          g.birds.push(egret);g.add(egret);
        }
        return g;
      }
      case 'wetland_sketch':{
        g.easels=[];
        for(let i=0;i<3;i++){
          const e=makeModel('水彩画架_'+i,(box,cyl)=>{
            cyl(0x8c5b32,-.28,.7,0,.04,1.45,0,.12);
            cyl(0x8c5b32,.28,.7,0,.04,1.45,0,-.12);
            box(0xfffef8,0,1.08,.05,.72,.58,.04);
            box([0x4da6ff,0x6bd46b,0xff78a8][i],0,1.08,.08,.52,.36,.02);
          });
          e.position.set((i-1)*1.35,0,0);
          g.easels.push(e);g.add(e);
        }
        return g;
      }
      case 'camping_mattress':{
        const tent=makeModel('亮黄露营帐篷',(box,cyl)=>{
          box(0xf5c83b,0,.62,-.9,2.1,1.24,1.8);
          box(0x283545,0,.48,.02,.9,.85,.04);
        });
        const mat=makeModel('充气大床垫',(box)=>{
          box(0x47b5ff,0,.18,1.15,1.8,.32,1.1);
          box(0xfff5d7,-.68,.38,1.15,.36,.12,.85);
        });
        g.tent=tent;g.mat=mat;g.add(tent,mat);
        return g;
      }
      case 'cliff_meditation':{
        const bowl=makeModel('疗愈铜颂钵',(box,cyl)=>{
          cyl(0xd9a73b,0,.22,0,.36,.24);
          cyl(0x8c5b32,.36,.26,0,.05,.38,0,.5);
        });
        g.add(bowl);
        return g;
      }
      case 'wig_escape':{
        const table=makeModel('海风红酒小桌',(box,cyl)=>{
          cyl(0x5c3c24,0,.42,0,.06,.84);
          cyl(0xf2ead8,0,.86,0,.38,.05);
          cyl(0x8c1d32,0,.98,0,.06,.2);
        });
        const wig=makeModel('金色大波浪假发',(box,cyl,sph)=>{
          sph(0xf5c542,0,0,0,.22,.16,.24);
          sph(0xe8b22e,-.18,-.08,-.04,.1,.14,.14);
          sph(0xe8b22e,.18,-.08,-.04,.1,.14,.14);
        });
        wig.position.set(0,1.26,0);
        g.wig=wig;g.add(table,wig);
        return g;
      }
      case 'tidal_selfie':{
        const sign=makeModel('涨潮警告牌',(box,cyl)=>{
          cyl(0x4a5562,0,.6,0,.05,1.2);
          box(0xffd24c,0,1.25,0,.78,.58,.06);
          box(0xd93838,0,1.25,.04,.38,.32,.02);
        });
        const wave=makeModel('四米望潮大浪',(box,cyl,sph)=>{
          sph(0x4bc2ff,0,1.6,0,2.8,1.8,.85);
          sph(0xeefaff,0,3.2,.3,2.5,.48,.62);
        });
        wave.visible=false;
        g.sign=sign;g.wave=wave;g.add(sign,wave);
        return g;
      }
      case 'rc_regatta':{
        g.boats=[];
        for(let i=0;i<3;i++){
          const boat=makeModel('遥控帆船_'+i,(box,cyl)=>{
            box([0xe84830,0x499be6,0xffd24c][i],0,.12,0,.36,.18,.95);
            cyl(0xffffff,0,.62,0,.025,1.0);
            box(0xfafaf6,0,.65,.12,.04,.75,.52);
          });
          boat.position.set((i-1)*1.1,0,1.25);
          g.boats.push(boat);g.add(boat);
        }
        return g;
      }
      case 'kindergarten_walk':{
        const flag=makeModel('春游引导小黄旗',(box,cyl)=>{
          cyl(0x525c66,-1.2,.85,0,.03,1.7);
          box(0xffe14d,-.9,1.55,0,.58,.36,.04);
        });
        g.flag=flag;g.add(flag);
        return g;
      }
      case 'windchime_alley':{
        const arch=makeModel('百串风铃廊',(box,cyl)=>{
          cyl(0x7c5838,-1.5,1.2,0,.08,2.4);
          cyl(0x7c5838,1.5,1.2,0,.08,2.4);
          box(0x8c6642,0,2.35,0,3.2,.12,.14);
        });
        g.chimes=[];
        for(let i=0;i<7;i++){
          const c=makeModel('玻璃风铃_'+i,(box,cyl)=>{
            cyl([0x6bd4ff,0xff99cc,0xffe46b,0x99f2b8][i%4],0,-.35,0,.11,.24);
            box(0xffffff,0,-.62,0,.08,.24,.02);
          });
          c.position.set((i-3)*.42,2.28,0);
          g.chimes.push(c);g.add(c);
        }
        g.add(arch);
        return g;
      }
      case 'symphony_tuba':{
        const tuba=makeModel('金色大号',(box,cyl)=>{
          cyl(0xf0bd3b,0,.55,0,.22,.7);
          cyl(0xffe178,0,1.25,.18,.52,.45,0,0,.4); // 巨大喇叭口
        });
        g.add(tuba);
        return g;
      }
      case 'robot_launch':{
        const stage=makeModel('科技发布会红毯',(box)=>{box(0x283545,0,.12,0,3.2,.24,2.0);box(0x52c8ff,0,.26,0,2.8,.04,1.6);});
        const bot=makeModel('防摔人形机器人',(box,cyl,sph)=>{
          box(0xeef4fa,0,1.15,0,.52,.72,.32);
          sph(0x283545,0,1.72,0,.22,.2,.22);
          box(0x52e0ff,0,1.72,.2,.32,.08,.04); // 激光雷达眼
          box(0xc8d2dc,-.16,.48,0,.14,.7,.16);
          box(0xc8d2dc,.16,.48,0,.14,.7,.16);
        });
        g.bot=bot;g.add(stage,bot);
        return g;
      }
      case 'art_heist_swap':{
        const frame=makeModel('金框百万名画',(box)=>{
          box(0xd9a73b,0,1.15,0,1.8,1.4,.12);
          box(0x4a7ab5,0,1.15,.07,1.55,1.15,.03);
        });
        const swap=makeModel('鼠屁股后现代画',(box,cyl,sph)=>{
          box(0xfff5d7,0,1.15,.09,1.55,1.15,.02);
          sph(0x8c7b6b,0,1.15,.12,.45,.38,.08);
          sph(0x6d391e,0,.85,.13,.16,.14,.06);
        });
        swap.visible=false;
        g.frame=frame;g.swap=swap;g.add(frame,swap);
        return g;
      }
      case 'zero_days_sign':{
        const board=makeModel('安全生产电子牌',(box)=>{
          box(0x283545,-1.1,1.0,0,.12,2.0,.14);
          box(0x283545,1.1,1.0,0,.12,2.0,.14);
          box(0x1b232d,0,1.65,0,2.5,.95,.18);
        });
        const ok=makeModel('3650天绿屏',(box)=>{box(0x36c78c,0,1.65,.11,2.25,.7,.04);box(0xffdf4f,0,1.65,.14,1.6,.22,.02);});
        const zero=makeModel('0000天红屏',(box)=>{box(0xe83b3b,0,1.65,.11,2.25,.7,.04);box(0xffffff,0,1.65,.14,1.6,.22,.02);});
        zero.visible=false;
        g.ok=ok;g.zero=zero;g.add(board,ok,zero);
        return g;
      }
      case 'geiger_panic':{
        const counter=makeModel('便携盖革计数器箱',(box)=>{
          box(0x283545,0,.35,0,.46,.32,.52);
          box(0xffdf3b,0,.54,0,.28,.08,.36);
        });
        const helmet=makeModel('防化头盔',(box,cyl,sph)=>{sph(0xffdf3b,0,1.22,0,.22,.18,.22);});
        g.helmet=helmet;g.add(counter,helmet);
        return g;
      }
      case 'delay_lunchbox':{
        const cart=makeModel('航空延误盒饭车',(box)=>{
          box(0xc8d2dc,0,.55,0,1.5,.9,.85);
          for(let i=-1;i<=1;i++)box(0xffe178,i*.42,1.12,0,.36,.18,.52);
        });
        g.cart=cart;g.add(cart);
        return g;
      }
      case 'vip_honor_guard':{
        const carpet=makeModel('游轮VIP红毯',(box)=>{box(0xc92838,0,.02,0,1.6,.04,4.2);});
        g.add(carpet);
        return g;
      }
    }
    return g;
  }

  return {buildEventMesh};
})();
