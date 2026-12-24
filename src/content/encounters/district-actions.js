function districtActions(api){
  'use strict';
  const P=Math.PI, TAU2=TAU, T=TILE;
  const {Casebook, EventNPCs, addFX, addNoise, dropFood, emitNews, emitQuote, knockPerson, nearbyCats, nearbyPeople, nearbyPursuers, now, registerCommercialHit, slowPursuer, sound, stunCat, tell} = api;
  function disruptEvent(ev,trigger='use'){
    if(!ev||ev.part?.broken||ev.disrupted)return false;
    ev.disrupted=true;
    ev.disruptAt=now();
    ev.expire=now()+11;
    ev.mode=trigger;
    EventNPCs.disrupt(ev,trigger);
    const spot={x:ev.x,y:ev.y,floor:G.floor};
    const people=nearbyPeople(ev.x,ev.y,5.2*T);
    const cats=nearbyCats(ev.x,ev.y,5.5*T);
    const pur=nearbyPursuers(ev.x,ev.y,5.6*T);
    addNoise(30,ev.x,ev.y);

    switch(ev.id){
      case 'hygiene_award':{
        if(ev.mesh?.redFlag)ev.mesh.redFlag.visible=false;
        if(ev.mesh?.whiteFlag)ev.mesh.whiteFlag.visible=true;
        sound(ev,'crash');
        tell(ev,'评委：一票否决！！红旗变白旗！','#ff9c8a',18);
        for(const n of people)knockPerson(n,ev,'评比全毁了！',2.4);
        emitNews('hygieneAward',spot);emitQuote('honor');
        break;
      }
      case 'steamer_stall':{
        sound(ev,'crash');
        tell(ev,'热包子滚满街！街坊抢疯了！','#ffe08a',17);
        burst(ev.x,ev.y,20,'#ffffff',120);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+30);
        for(let i=0;i<6;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,i%2?'rice':'cheese');
        for(const n of people)knockPerson(n,ev,'我的大肉包！',2.4);
        emitNews('steamerStall',spot);
        break;
      }
      case 'quilt_line':{
        sound(ev,'whoosh');
        tell(ev,'大花被子罩头变幽灵！咸鱼归猫了！','#ff85a2',17);
        if(ev.mesh?.fish)ev.mesh.fish.visible=false;
        dropFood(ev.x-24,ev.y+28,'fish');dropFood(ev.x+24,ev.y-24,'fish');
        const victim=cats[0]||people[0]||pur[0];
        if(victim){
          ev.victim=victim;
          if(cats.includes(victim))stunCat(victim,5.0,'谁把灯关了？！');
          else if(pur.includes(victim))slowPursuer(victim,5.0,'被子套头啦！');
          else knockPerson(victim,ev,'谁关灯了？！',4.5);
        }
        emitNews('quiltGhost',spot);
        break;
      }
      case 'inflatable_cat':{
        sound(ev,'boom');
        tell(ev,'充气招财猫泄气狂抽全场！！','#ffd84d',18);
        ring(ev.x,ev.y,'#ffd84d',18,210,.55);
        for(const n of people)knockPerson(n,ev,'被招财猫扇飞了！',2.8);
        for(const c of cats)stunCat(c,3.6,'招财猫发疯了！');
        for(const u of pur)slowPursuer(u,3.4,'躲开那只充气猫！');
        registerCommercialHit(people);
        // 即使周围真实路人少，现场观众也会计入连环效果
        if(people.length<3)Casebook.event('commercialChain',3);
        emitNews('inflatableCat',spot);emitQuote('inflatable');
        break;
      }
      case 'nightmarket_tasting':{
        sound(ev,'poof');
        tell(ev,'辣椒烟幕爆棚！试吃长龙多米诺倒地！','#ff6347',18);
        burst(ev.x,ev.y,28,'#ff5630',155);
        ring(ev.x,ev.y,'#ff5630',14,190,.6);
        const menu=['chili','banana','durian','soda','rainbow'];
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*120,ev.y+(Math.random()-.5)*120,menu[i]);
        for(const n of people)knockPerson(n,ev,'阿嚏！好辣！',2.8);
        for(const c of cats)stunCat(c,3.0,'辣鼻子！');
        registerCommercialHit(people);
        if(people.length<3)Casebook.event('commercialChain',3);
        emitNews('chiliSmoke',spot);
        break;
      }
      case 'street_busker':{
        sound(ev,'turn');
        if(trigger==='poop'){
          tell(ev,'观众鼓掌：神级喜剧！艺人当场破防！','#ff85d8',18);
          for(let i=0;i<10;i++){
            const coin=encounterPart('打赏金币',(box,cyl)=>{cyl(0xffd84d,0,0,0,.09,.03);});
            const a=i/10*TAU2;
            addFX(coin,1.8,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*2.2*(1-u),(ev.baseY||0)+.2+Math.sin(u*P)*1.5,ev.y/T+Math.sin(a)*2.2*(1-u));});
          }
        }else{
          tell(ev,'切换魔性鼠叫电音！全场鬼畜摇摆！','#52e0ff',18);
          for(const c of cats)stunCat(c,4.0,'不由自主摇起来了！');
          for(const u of pur)slowPursuer(u,3.6,'这节奏停不下来！');
        }
        for(const n of people)knockPerson(n,ev,trigger==='poop'?'太有才了！':'这什么魔性BGM！',2.6);
        registerCommercialHit(people);
        if(people.length<3)Casebook.event('commercialChain',3);
        emitNews('buskerChaos',spot);
        break;
      }
      case 'square_dance':{
        sound(ev,'turn');
        tell(ev,'音响飙上 2 倍速！大妈进入陀螺模式！','#ff7aa2',18);
        for(const n of people)knockPerson(n,ev,'拍子太快转晕啦！',2.6);
        for(const c of cats)stunCat(c,3.4,'被大妈转飞了！');
        for(const u of pur)slowPursuer(u,3.0,'阵型挡路了！');
        Casebook.event('westEvent');
        emitNews('squareDance',spot);
        break;
      }
      case 'dog_leash_tangle':{
        sound(ev,'whoosh');
        tell(ev,'牵引绳打结成麻花！警犬都停下看戏！','#ffd166',18);
        for(const n of people)knockPerson(n,ev,'别绕了勒住啦！',3.0);
        for(const u of pur)slowPursuer(u,u.role==='dog'?3.8:2.5,u.role==='dog'?'警犬看戏中…':'被牵引绳绊倒！');
        Casebook.event('westEvent');
        emitNews('leashMummy',spot);
        break;
      }
      case 'matchmaking_corner':{
        sound(ev,'poof');
        tell(ev,'三十份「有房无贷」简历漫天飞舞！','#ffffff',18);
        for(let i=0;i<28;i++){
          const sheet=encounterPart('相亲简历',(box)=>{box(0xfffef5,0,0,0,.22,.01,.3);});
          const a=Math.random()*TAU2,d=1.2+Math.random()*5.2,h=1.2+Math.random()*2.6;
          addFX(sheet,3.4,(m,u)=>{
            m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.15)+h*Math.sin(u*P),ev.y/T+Math.sin(a)*d*u);
            m.rotation.set(u*7+i,u*5,u*9);
          });
        }
        for(const n of people)knockPerson(n,ev,'简历糊脸上了！',3.4);
        for(const c of cats)stunCat(c,3.4,'满脸是纸！');
        for(const u of pur)slowPursuer(u,3.8,'谁把简历糊我眼上了！');
        Casebook.event('westEvent');
        emitNews('resumeStorm',spot);emitQuote('resume');
        break;
      }
      case 'ribbon_cut':{
        if(ev.mesh?.ribbon)ev.mesh.ribbon.visible=false;
        sound(ev,'boom');
        tell(ev,'红绸提前崩断！高管鼓掌定格巨鼠大片！','#ff6b81',18);
        burst(ev.x,ev.y,26,'#ff384d',150);
        for(const n of people)knockPerson(n,ev,'剪了个寂寞！！',2.6);
        for(const u of pur)slowPursuer(u,2.8,'镜头里全是鼠！');
        Casebook.event('downtownEvent');
        emitNews('ribbonCut',spot);emitQuote('ribbon');
        break;
      }
      case 'coffee_relay':{
        sound(ev,'splash');
        tell(ev,'冰美式芭蕾连环滑！提神咖啡豆管够！','#d9a066',18);
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,'coffee');
        for(const n of people)knockPerson(n,ev,'我的冰美式全浇头上了！',2.8);
        for(const c of cats)stunCat(c,2.8,'被冰美式淋成花猫！');
        Casebook.event('downtownEvent');
        emitNews('coffeeRelay',spot);
        break;
      }
      case 'soap_bubble':{
        sound(ev,'splash');
        tell(ev,'彩虹泡泡溜冰场启动！盒饭从天而降！','#7fe2ff',18);
        ring(ev.x,ev.y,'#7fe2ff',18,220,.65);
        for(let i=0;i<14;i++){
          const bub=encounterPart('彩虹泡泡',(box,cyl,sph)=>{sph(i%2?0x87e8ff:0xffa3e2,0,0,0,.22,.22,.22);});
          const a=Math.random()*TAU2,d=1+Math.random()*4.8;
          addFX(bub,3.6,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.3)+u*3.2,ev.y/T+Math.sin(a)*d*u);});
        }
        const menu=['rice','cheese','soda','ice'];
        for(let i=0;i<4;i++)dropFood(ev.x+(Math.random()-.5)*100,ev.y+(Math.random()-.5)*100,menu[i]);
        for(const n of people)knockPerson(n,ev,'广场变溜冰场了！',3.2);
        for(const c of cats)stunCat(c,3.4,'满地肥皂泡打滑！');
        for(const u of pur)slowPursuer(u,3.4,'脚底全在吐泡泡！');
        Casebook.event('downtownEvent');
        emitNews('soapBubble',spot);
        break;
      }
      case 'chess_disaster':{
        sound(ev,'crash');
        tell(ev,'象棋子变满地绊脚雷！大爷互喊你悔棋！','#ffe08a',18);
        for(let i=0;i<18;i++){
          const piece=encounterPart('象棋子',(box,cyl)=>{cyl(i%2?0xe8d0a0:0x4a3423,0,.04,0,.11,.06);});
          const a=Math.random()*TAU2,d=.8+Math.random()*4.5;
          addFX(piece,4.5,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*Math.min(1,u*3),(pY(ev)+.04)+Math.abs(Math.sin(u*16+i))*.4*(1-Math.min(1,u*2)),ev.y/T+Math.sin(a)*d*Math.min(1,u*3));});
        }
        for(const n of people)knockPerson(n,ev,'谁踩了我的老将！',2.8);
        for(const c of cats)stunCat(c,3.2,'踩象棋劈叉了！');
        for(const u of pur)slowPursuer(u,3.0,'满地都是象棋子！');
        Casebook.event('banyanEvent');
        emitNews('chessDisaster',spot);emitQuote('chess');
        break;
      }
      case 'school_balloons':{
        sound(ev,'whoosh');
        tell(ev,'五彩气球齐飞上天！学生：老鼠真吃我作业了！','#ff85c0',18);
        dropFood(ev.x-30,ev.y+25,'rainbow');dropFood(ev.x+30,ev.y-25,'soda');
        for(const n of people)knockPerson(n,ev,'快看天上气球！',3.6);
        for(const c of cats)stunCat(c,3.8,'猫抬头看气球看呆了！');
        for(const u of pur)slowPursuer(u,3.8,'哇好大的气球串…');
        Casebook.event('banyanEvent');
        emitNews('schoolBalloons',spot);
        break;
      }
      case 'viaduct_top':{
        sound(ev,'boing');
        tell(ev,'巨型大陀螺失控暴走！！全场弹飞！','#ff9642',18);
        ring(ev.x,ev.y,'#ff9642',15,210,.5);
        for(const n of people)knockPerson(n,ev,'大陀螺冲过来啦！',2.8);
        for(const c of cats)stunCat(c,3.6,'被陀螺抽飞转圈！');
        for(const u of pur)slowPursuer(u,3.4,'这陀螺太危险了！');
        Casebook.event('banyanEvent');
        emitNews('viaductTop',spot);
        break;
      }
      case 'taichi_squad':{
        sound(ev,'whoosh');
        tell(ev,'0.25 倍慢动作太极连环滑倒！以柔克刚！','#f5f2e6',18);
        for(const n of people)knockPerson(n,ev,'以柔克刚……哎哟我腰！',3.6);
        for(const c of cats)stunCat(c,3.0,'也被慢动作带偏了！');
        Casebook.event('mirrorEvent');
        emitNews('taichiSquad',spot);emitQuote('taichi');
        break;
      }
      case 'lake_wedding':{
        sound(ev,'click');
        tell(ev,'湖畔婚纱大片定格：新人与深情拉屎的鼠！','#ffffff',18);
        for(const n of people)knockPerson(n,ev,'反光板扣头上了！',2.8);
        Casebook.event('mirrorEvent');
        emitNews('lakeWedding',spot);emitQuote('lakePhoto');
        break;
      }
      case 'goose_patrol':{
        sound(ev,'turn');
        tell(ev,'嘎嘎嘎！！大白鹅反向暴揍追兵与猫！','#fff2a8',18);
        for(const c of cats)stunCat(c,5.0,'鹅大哥别拧我屁股！！');
        for(const u of pur)slowPursuer(u,5.0,'大白鹅冲过来啦！！');
        for(const n of people)knockPerson(n,ev,'快跑！公园大鹅发威了！',2.6);
        Casebook.event('mirrorEvent');
        emitNews('goosePatrol',spot);
        break;
      }
      case 'forklift_drift':{
        sound(ev,'crash');
        tell(ev,'叉车 360° 急刹甩货！全场喜提快递箱！','#f5ae29',18);
        dropFood(ev.x+35,ev.y+25,'fish');dropFood(ev.x-30,ev.y-25,'ice');
        for(const n of people)knockPerson(n,ev,'谁把我装进纸箱了！',3.2);
        for(const c of cats)stunCat(c,3.6,'纸箱从天而降！');
        for(const u of pur)slowPursuer(u,3.6,'我被打包进快递箱了！');
        Casebook.event('indEvent');
        emitNews('forkliftDrift',spot);emitQuote('repack');
        break;
      }
      case 'paint_spill':{
        if(ev.mesh?.pool)ev.mesh.pool.visible=true;
        sound(ev,'splash');
        tell(ev,'荧光彩虹油漆洒满街！全员赛博花猫！','#ff66cc',18);
        ring(ev.x,ev.y,'#ff4db8',16,215,.6);
        for(const n of people)knockPerson(n,ev,'鞋子变荧光粉了！',3.0);
        for(const c of cats)stunCat(c,3.4,'变赛博荧光花猫！');
        for(const u of pur)slowPursuer(u,3.2,'满身都是霓虹漆！');
        Casebook.event('indEvent');
        emitNews('paintSpill',spot);
        break;
      }
      case 'blindbox_qc':{
        sound(ev,'boing');
        tell(ev,'弹簧橡皮鸭炸满街！盖章「鼠鼠质检合格」！','#ffe14d',18);
        for(let i=0;i<14;i++){
          const duck=encounterPart('弹跳橡皮鸭',(box,cyl,sph)=>{sph(i%2?0xffe14d:0xff78c8,0,.14,0,.15,.14,.18);});
          const a=Math.random()*TAU2,d=1.2+Math.random()*5.2;
          addFX(duck,3.2,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.14)+Math.abs(Math.sin(u*16+i))*1.8*(1-u*.5),ev.y/T+Math.sin(a)*d*u);});
        }
        dropFood(ev.x+22,ev.y+22,'rainbow');
        for(const n of people)knockPerson(n,ev,'被橡皮鸭弹晕了！',2.8);
        for(const c of cats)stunCat(c,3.4,'橡皮鸭弹满脸！');
        for(const u of pur)slowPursuer(u,3.4,'质检合格章盖我脑门了！');
        Casebook.event('indEvent');
        emitNews('blindboxQC',spot);emitQuote('qc');
        break;
      }
      case 'fish_escape':{
        sound(ev,'splash');
        tell(ev,'活鱼越狱满街乱蹦！追击猫全员倒戈追鱼！','#52d4ff',18);
        for(let i=0;i<12;i++){
          const f=encounterPart('越狱海鱼',(box,cyl,sph)=>{sph(i%2?0xff8c42:0xd8f0ff,0,.12,0,.22,.1,.08);});
          const a=Math.random()*TAU2,d=1.2+Math.random()*5.4;
          addFX(f,3.8,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.12)+Math.abs(Math.sin(u*18+i))*.48,ev.y/T+Math.sin(a)*d*u);});
        }
        dropFood(ev.x+26,ev.y+26,'fish');dropFood(ev.x-26,ev.y-20,'fish');
        for(const n of people)knockPerson(n,ev,'鱼滑脚底了！',3.0);
        for(const c of cats)stunCat(c,4.5,'有鱼吃谁还追老鼠！');
        for(const u of pur)slowPursuer(u,3.4,'满地都是活鱼！');
        Casebook.event('wfEvent');
        emitNews('fishEscape',spot);emitQuote('seafood');
        break;
      }
      case 'crab_auction':{
        sound(ev,'boom');
        tell(ev,'成交 ¥88,888！帝王蟹越狱横着满场夹脚！','#ff5a3d',18);
        for(const n of people)knockPerson(n,ev,'帝王蟹夹我脚脖子啦！',3.2);
        for(const c of cats)stunCat(c,3.6,'被帝王蟹钳住了！');
        for(const u of pur)slowPursuer(u,3.6,'谁放的大螃蟹！');
        Casebook.event('wfEvent');
        emitNews('crabAuction',spot);emitQuote('auction');
        break;
      }
      case 'seagull_raid':{
        sound(ev,'whoosh');
        tell(ev,'海鸥空军总攻俯冲！！啄退全场追兵！','#ffffff',18);
        dropFood(ev.x+24,ev.y+20,'fish');dropFood(ev.x-24,ev.y+18,'cheese');
        for(const c of cats)stunCat(c,4.0,'海鸥啄我头！！');
        for(const u of pur)slowPursuer(u,4.0,'天上全是海鸥！！');
        for(const n of people)knockPerson(n,ev,'我的海鲜卷被叼走了！',2.8);
        Casebook.event('wfEvent');
        emitNews('seagullRaid',spot);
        break;
      }
      case 'dried_fish':{
        sound(ev,'crash');
        tell(ev,'咸鱼哗啦啦落地！全村猫瞬间叛变抢鱼！','#9fd4ff',18);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+35);
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,'fish');
        for(const c of cats)stunCat(c,4.8,'有咸鱼谁还抓耗子！');
        for(const n of people)knockPerson(n,ev,'我的头茬大咸鱼！',2.6);
        Casebook.event('villageEvent');
        emitNews('driedFish',spot);
        break;
      }
      case 'sandcastle_contest':{
        sound(ev,'boom');
        tell(ev,'冠军沙堡加盖违章建筑！评委跪地痛哭！','#f2d68a',18);
        burst(ev.x,ev.y,26,'#e8d094',150);
        for(const n of people)knockPerson(n,ev,'我们的冠军沙堡啊！！',3.0);
        Casebook.event('villageEvent');
        emitNews('sandcastleRuined',spot);emitQuote('sandcastle');
        break;
      }
      case 'shrimp_paste':{
        sound(ev,'splash');
        tell(ev,'百年虾酱生化鲜香核爆！警犬鼻子当场过载！','#ff7854',18);
        ring(ev.x,ev.y,'#ff7854',18,240,.7);
        for(const n of people){knockPerson(n,ev,'又香又臭受不了啦！！',3.2);n.stinkUntil=now()+6;n.stinkFrom={x:ev.x,y:ev.y};}
        for(const u of pur)slowPursuer(u,u.role==='dog'?5.0:3.4,u.role==='dog'?'嗅觉彻底过载失灵！':'好冲的虾酱味！');
        for(const c of cats)stunCat(c,3.6,'太鲜上头了！');
        Casebook.event('villageEvent');
        emitNews('shrimpBomb',spot);
        break;
      }
      case 'birdwatching_masters':{
        sound(ev,'click');
        tell(ev,'白鹭振翅齐飞！老法师连拍三十张「濒危水鼠」！','#ffffff',18);
        for(const n of people)knockPerson(n,ev,'拍到了！世界罕见大水鼠！',3.2);
        for(const c of cats)stunCat(c,3.6,'抬头追着飞天白鹭看！');
        Casebook.event('capeEvent');
        emitNews('birdMasters',spot);emitQuote('telephoto');
        break;
      }
      case 'wetland_sketch':{
        sound(ev,'splash');
        tell(ev,'水彩泼满地！画布印出完美抽象鼠掌——老师打 100 分！','#ff85c0',18);
        burst(ev.x,ev.y,26,'#52c8ff',150);
        for(const n of people)knockPerson(n,ev,'好狂野的笔触！100 分！',2.8);
        for(const c of cats)stunCat(c,3.0,'爪子沾满水彩颜料！');
        Casebook.event('capeEvent');
        emitNews('wetlandArt',spot);
        break;
      }
      case 'camping_mattress':{
        sound(ev,'whoosh');
        tell(ev,'充气床垫噗咻变火箭蹿飞 8 米！野餐篮管够！','#52c8ff',18);
        dropFood(ev.x+28,ev.y+24,'banana');dropFood(ev.x-28,ev.y+22,'rainbow');dropFood(ev.x,ev.y-28,'ice');
        for(const n of people)knockPerson(n,ev,'床垫飞走啦！！',3.0);
        for(const c of cats)stunCat(c,3.4,'被飞天床垫扫进草丛！');
        for(const u of pur)slowPursuer(u,3.4,'天上飞来一张充气床！');
        Casebook.event('capeEvent');
        emitNews('campingRocket',spot);
        break;
      }
      case 'cliff_meditation':{
        sound(ev,'boom');
        tell(ev,'导师：「好浓郁的大地气息…」下一秒五人盘腿蛙跳逃跑！！','#fff1c2',18);
        for(const n of people)knockPerson(n,ev,'我的心灵疗愈破功啦！！',3.2);
        for(const c of cats)stunCat(c,3.2,'人类怎么盘着腿像青蛙一样跳？');
        Casebook.event('strandEvent');
        emitNews('meditationFrog',spot);emitQuote('meditation');
        break;
      }
      case 'wig_escape':{
        sound(ev,'whoosh');
        tell(ev,'金色大波浪假发精准扣在追猫头上！绅士：还我头发！！','#ffd84d',18);
        ev.victim=cats[0]||pur[0]||people[0]||null;
        for(const c of cats)stunCat(c,4.5,'我头上怎么长出人类大波浪了？！');
        for(const u of pur)slowPursuer(u,4.2,'谁的假发扣我眼上了！！');
        for(const n of people)knockPerson(n,ev,'把我的高级假发还给我！！',3.2);
        Casebook.event('strandEvent');
        emitNews('wigCat',spot);emitQuote('wig');
        break;
      }
      case 'tidal_selfie':{
        if(ev.mesh?.wave)ev.mesh.wave.visible=true;
        sound(ev,'splash');
        tell(ev,'4 米望潮大白浪拍脸！顺手甩出活鱼和海星！','#52d4ff',18);
        burst(ev.x,ev.y,30,'#8ae8ff',175);
        dropFood(ev.x+24,ev.y+24,'fish');dropFood(ev.x-24,ev.y+18,'fish');
        for(const n of people)knockPerson(n,ev,'海星糊我一脸！！',3.4);
        for(const c of cats)stunCat(c,4.0,'被 4 米大浪拍成湿猫！');
        for(const u of pur)slowPursuer(u,3.8,'大浪来了先撤！');
        Casebook.event('strandEvent');
        emitNews('tidalSlap',spot);
        break;
      }
      case 'rc_regatta':{
        sound(ev,'boing');
        tell(ev,'遥控帆船集体叛变！冲上岸追着人猫脚后跟狂顶！','#52c8ff',18);
        for(const n of people)knockPerson(n,ev,'船怎么开到陆地上来了！！',3.0);
        for(const c of cats)stunCat(c,3.8,'被遥控帆船顶屁股！');
        for(const u of pur)slowPursuer(u,3.6,'谁在遥控这艘小船！');
        Casebook.event('sailNorthEvent');
        emitNews('rcRegatta',spot);emitQuote('rcboat');
        break;
      }
      case 'kindergarten_walk':{
        sound(ev,'click');
        tell(ev,'萌娃欢呼投喂满零食！老师：别摸那是野生大老鼠！！','#ffe14d',18);
        rat.gut=CFG.gutMax;
        dropFood(ev.x+25,ev.y+25,'rainbow');dropFood(ev.x-25,ev.y+25,'milk');dropFood(ev.x,ev.y-25,'cheese');
        for(const n of people)knockPerson(n,ev,'老师救命萌宠跑过来啦！',2.6);
        Casebook.event('sailNorthEvent');
        emitNews('kinderPet',spot);
        break;
      }
      case 'windchime_alley':{
        sound(ev,'boom');
        tell(ev,'百串风铃高频魔音共振！！全场猫捂耳滚地！','#8ae8ff',18);
        ring(ev.x,ev.y,'#8ae8ff',16,230,.65);
        for(const c of cats)stunCat(c,4.2,'风铃魔音太上头了！');
        for(const u of pur)slowPursuer(u,3.6,'耳朵震得受不了！');
        for(const n of people)knockPerson(n,ev,'这风铃怎么像防空警报！',2.8);
        Casebook.event('sailNorthEvent');
        emitNews('windchimeBlast',spot);
        break;
      }
      case 'symphony_tuba':{
        sound(ev,'boom');
        tell(ev,'大号爆出震天低音闷屁！指挥家落泪：好浑厚的低音部！','#ffd84d',18);
        for(const n of people)knockPerson(n,ev,'笑得站不稳了！',3.0);
        for(const c of cats)stunCat(c,3.6,'大号震耳欲聋！');
        Casebook.event('sailCityEvent');
        emitNews('symphonyTuba',spot);emitQuote('tuba');
        break;
      }
      case 'robot_launch':{
        sound(ev,'crash');
        tell(ev,'“绝不跌倒”机器人原地劈叉狂跳霹雳舞！老板崩溃！','#52e0ff',18);
        ring(ev.x,ev.y,'#52e0ff',16,220,.6);
        for(const n of people)knockPerson(n,ev,'防摔机器人把老板扫飞了！',3.2);
        for(const c of cats)stunCat(c,3.8,'被铁疙瘩霹雳舞扫飞！');
        for(const u of pur)slowPursuer(u,3.8,'这机器人失控了快躲！');
        Casebook.event('sailCityEvent');
        emitNews('robotFlip',spot);emitQuote('robotPR');
        break;
      }
      case 'art_heist_swap':{
        if(ev.mesh?.swap)ev.mesh.swap.visible=true;
        sound(ev,'click');
        tell(ev,'百万名画变成鼠屁股特写！收藏家激动狂出高价！','#ffdf78',18);
        for(const n of people)knockPerson(n,ev,'我出一百万买这幅后现代真迹！',3.2);
        Casebook.event('sailCityEvent');
        emitNews('artSwap',spot);
        break;
      }
      case 'zero_days_sign':{
        if(ev.mesh?.ok)ev.mesh.ok.visible=false;
        if(ev.mesh?.zero)ev.mesh.zero.visible=true;
        sound(ev,'boom');
        tell(ev,'滴——！安全生产天数瞬间清零变 0000 天！主管跪地！','#ff4d4d',18);
        for(const n of people)knockPerson(n,ev,'三千六百五十天白干了！！',3.4);
        emitNews('zeroDaysReset',spot);emitQuote('zeroDays');
        break;
      }
      case 'geiger_panic':{
        sound(ev,'boom');
        tell(ev,'哔哔哔哔！！巡检员：那坨屎在发绿光！！','#6bff4d',18);
        burst(ev.x,ev.y,22,'#6bff4d',140);
        for(const n of people)knockPerson(n,ev,'头盔都跑掉了快撤！！',3.4);
        for(const c of cats)stunCat(c,3.4,'被计数器尖叫吓懵！');
        emitNews('geigerPanic',spot);
        break;
      }
      case 'delay_lunchbox':{
        sound(ev,'crash');
        tell(ev,'航空锡纸盒饭洒满广场！延误旅客瞬间忘怒哄抢！','#ffe178',18);
        rat.gut=CFG.gutMax;
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,i%2?'rice':'cheese');
        for(const n of people)knockPerson(n,ev,'别抢我的牛肉饭！！',2.8);
        for(const u of pur)slowPursuer(u,3.4,'被哄抢盒饭的旅客绊倒！');
        emitNews('delayLunch',spot);
        break;
      }
      case 'vip_honor_guard':{
        sound(ev,'turn');
        tell(ev,'仪仗队全体立正敬礼吹响《迎宾曲》！追猫当场看傻！','#ffd84d',18);
        for(const c of cats)stunCat(c,4.2,'这老鼠居然是游轮 VIP？！');
        for(const u of pur)slowPursuer(u,3.8,'等等…难道真是贵宾？');
        emitNews('vipHonor',spot);emitQuote('honorGuard');
        break;
      }
    }
    return true;
  }
  const pY=ev=>ev.baseY||0;
  return {disruptEvent};
}
