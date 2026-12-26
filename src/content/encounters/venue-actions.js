function venueActions(api){
  'use strict';
  const P=Math.PI, TAU2=TAU, T=TILE;
  const {Casebook, EventNPCs, addFX, addNoise, groundAt, triggerImpact, dropFood, emitNews, emitQuote, gap, knockPerson, nearbyCats, nearbyPeople, nearbyPursuers, now, npcMakeCrowd, onOutdoorCinema, openSpot, registerCommercialHit, slowPursuer, sound, stunCat, tell} = api;
  // 沿当前方向推走道具。路径、沿途命中和终点撞击都使用同一个可达距离。
  function slideProp(p,mesh,{length,width,reach,range,seconds,person,cat,pursuer,impact}){
    const dir=rat.ang,dx=Math.cos(dir)*T,dy=Math.sin(dir)*T;
    let distance=length,hit=false;
    for(let s=1;s<=length;s+=.75){
      if(!openSpot(p.x+dx*s,p.y+dy*s,width)){distance=Math.max(1.2,s-.5);break;}
    }
    // 特效复用现场网格，冷却时只让留在现场的底座继续显示。
    const boat=p.kind==='lifeboatSled';
    mesh.visible=true;
    p.slideUntil=now()+1.4;
    addFX(mesh,1.4,(m,u)=>{
      const d=distance*Math.min(1,u*1.25);
      const x=p.x+dx*d,y=p.y+dy*d;
      const leave=boat?Math.max(0,1-d/1.7):0;
      m.position.set(x/T,groundAt(x,y)+leave*.345,y/T);
      m.rotation.set(.149*leave,(boat?P/2:0)-dir,0,'YXZ');
    });
    for(let s=1.5;s<=distance;s+=2.2){
      const x=p.x+dx*s,y=p.y+dy*s;
      for(const n of nearbyPeople(x,y,reach*T))knockPerson(n,{x,y},person,2.8);
      for(const c of nearbyCats(x,y,range*T)){stunCat(c,seconds,cat);hit=true;}
      for(const u of nearbyPursuers(x,y,range*T)){slowPursuer(u,seconds,pursuer);hit=true;}
    }
    triggerImpact(p,p.x+dx*distance,p.y+dy*distance,{...impact,glass:true,crashCars:true});
    return hit;
  }
  function triggerProp(p){
    if(!p||p.part?.broken||p.cool>now())return false;
    const t=now();
    const spot={x:p.x,y:p.y,floor:G.floor};
    p.lastUse=t;
    switch(p.kind){
      case 'pigeons':{
        p.cool=t+18;p.flyUntil=t+17;p.dropPending=true;
        sound(p,'whoosh');addNoise(22,p.x,p.y);
        tell(p,'鸽群报复性空投！','#ffffff',16);
        emitNews('pigeonStrike',spot);emitQuote('pigeon');
        return true;
      }
      case 'teapot':{
        p.cool=t+14;
        sound(p,'splash');addNoise(18,p.x,p.y);
        tell(p,'滚烫功夫茶滑道！','#ffb85c',16);
        ring(p.x,p.y,'#d88c3a',10,128,.45);
        for(const poo of G.poops){
          if(poo.floor===G.floor&&gap(poo,p)<4.2*T){poo.r=Math.min(poo.r*1.45,42);poo.grip=(poo.grip||1)+2;poo.smear=.85;}
        }
        for(const n of nearbyPeople(p.x,p.y,3.8*T))knockPerson(n,p,'茶好滑！',2.4);
        for(const c of nearbyCats(p.x,p.y,3.8*T))stunCat(c,2.6,'烫爪子！');
        emitNews('teaFlood',spot);
        return true;
      }
      case 'pollen':{
        p.cool=t+15;
        sound(p,'poof');addNoise(16,p.x,p.y);
        tell(p,'超级花粉喷嚏云！','#ffe457',16);
        burst(p.x,p.y,22,'#ffe457',135);
        ring(p.x,p.y,'#ffe457',12,165,.55);
        for(const n of nearbyPeople(p.x,p.y,4.4*T)){
          knockPerson(n,p,'阿嚏！阿嚏！阿嚏！',3.2);
        }
        for(const c of nearbyCats(p.x,p.y,4.4*T))stunCat(c,3.2,'阿嚏！');
        for(const u of nearbyPursuers(p.x,p.y,4.4*T))slowPursuer(u,3.2,'阿嚏！');
        emitNews('pollenCloud',spot);
        return true;
      }
      case 'cinema':{
        p.cool=t+14;p.activeUntil=t+5.5;
        if(p.mesh?.shadowRat)p.mesh.shadowRat.visible=true;
        sound(p,'boom');addNoise(34,p.x,p.y);
        tell(p,'十米巨幕皮影鼠首映！！','#ffe46b',18);
        burst(p.x,p.y,26,'#fff1b5',160);
        // 爆米花雪崩
        for(let i=0;i<18;i++){
          const pop=encounterPart('爆米花',(box,cyl,sph)=>{sph(0xfff0aa,0,0,0,.09,.08,.09);});
          const a=Math.random()*TAU2,d=.6+Math.random()*4.2;
          addFX(pop,2.8,(m,u)=>{
            m.position.set(p.x/T+Math.cos(a)*d*Math.min(1,u*2.4),(p.baseY||0)+.08+Math.abs(Math.sin(u*9+i))*1.4*(1-u),p.y/T+Math.sin(a)*d*Math.min(1,u*2.4));
          });
        }
        for(let i=0;i<3;i++)dropFood(p.x+(Math.random()-.5)*60,p.y+(Math.random()-.5)*60,i%2?'cheese':'rainbow');
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'银幕上那是什么东西！！',2.6);
        emitNews('shadowCinema',spot);emitQuote('cinema');
        Casebook.event('commercialCinema');
        onOutdoorCinema(p);
        return true;
      }
      case 'shutter':{
        p.cool=t+11;p.closedUntil=t+8.5;
        sound(p,'clang');addNoise(32,p.x,p.y);
        tell(p,'卷帘门精准落闸！','#ffd27d',16);
        const cats=nearbyCats(p.x,p.y,3.2*T);
        for(const c of cats){c.glassAt=t;stunCat(c,3.2,'撞成二维扁脸！');}
        for(const u of nearbyPursuers(p.x,p.y,3.2*T))slowPursuer(u,3.0,'门掉下来了！');
        for(let i=0;i<8;i++){
          const f=encounterPart('宣传彩页_'+(i%2),(box)=>{
            box(i%2?0xd77977:0xdab651,0,0,0,.18,.009,.24);
            for(let j=0;j<3;j++)box(0xfce8b8,0,.006,.017+j*.023,.13-j*.022,.003,.012);
            box(0x484451,0,.006,-.052,.108,.003,.05);
          });
          const ox=(Math.random()-.5)*2.4,oz=(Math.random()-.5)*1.4;
          addFX(f,2.2,(m,u)=>{m.position.set(p.x/T+ox,(p.baseY||0)+2.4*(1-u)+.05,p.y/T+oz);m.rotation.set(u*6,u*4,u*5);});
        }
        emitNews('shutterBonk',spot);
        return true;
      }
      case 'durianRack':{
        p.cool=t+20;
        sound(p,'crash');addNoise(28,p.x,p.y);
        tell(p,'榴莲保龄球全速滚动！','#c5e34b',16);
        const dir=rat.ang;
        const hitList=[];
        for(let i=0;i<5;i++){
          const ang=dir+(i-2)*.18;
          const ball=DistrictModels.durian();
          const from=p.mesh.fruit.children[i].position;
          const distM=11+i*1.4;
          addFX(ball,2.1,(m,u)=>{
            const leave=Math.max(0,1-u*8);
            const bx=p.x/T+from.x*leave+Math.cos(ang)*distM*u,bz=p.y/T+from.z*leave+Math.sin(ang)*distM*u;
            const h=groundAt(bx*T,bz*T);
            m.position.set(bx,h+.204+(from.y-.204)*leave+Math.abs(Math.sin(u*14+i))*.28*(1-leave),bz);
            m.rotation.set(u*16,ang,0);
          });
          // 沿路径判定命中路人与猫并扩散榴莲臭气
          for(let s=2;s<=12;s+=2.5){
            const hx=p.x+Math.cos(ang)*s*T,hy=p.y+Math.sin(ang)*s*T;
            for(const n of nearbyPeople(hx,hy,1.7*T)){
              knockPerson(n,{x:hx,y:hy},'好臭好痛！',2.4);
              n.stinkUntil=t+5;n.stinkFrom={x:hx,y:hy};
              hitList.push(n);
            }
            for(const c of nearbyCats(hx,hy,1.7*T))stunCat(c,2.6,'被榴莲顶飞了！');
          }
        }
        dropFood(p.x+Math.cos(dir)*70,p.y+Math.sin(dir)*70,'durian');
        dropFood(p.x+Math.cos(dir+.4)*50,p.y+Math.sin(dir+.4)*50,'banana');
        registerCommercialHit(hitList);
        emitNews('durianBowl',spot);
        return true;
      }
      case 'sprinkler':{
        p.cool=t+14;p.sprayUntil=t+10;p.nextPulse=t;
        sound(p,'splash');addNoise(22,p.x,p.y);
        tell(p,'360° 高压洒水启动！顺手拔了大萝卜！','#87e4ff',16);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+42);
        dropFood(p.x+34,p.y+22,'cheese');
        emitNews('sprinklerSoak',spot);
        return true;
      }
      case 'seesaw':{
        p.cool=t+9;p.kickUntil=t+1.4;
        sound(p,'boing');addNoise(20,p.x,p.y);
        tell(p,'翘翘板强力弹射！','#ffae4c',16);
        const cats=nearbyCats(p.x,p.y,3.8*T);
        const pur=nearbyPursuers(p.x,p.y,3.6*T);
        for(const c of cats){
          stunCat(c,3.4,'飞天猫转三圈半！');
          const fly=encounterPart('飞天特效',(box,cyl,sph)=>{sph(0xffdf78,0,0,0,.18,.18,.18);});
          addFX(fly,1.2,(m,u)=>{m.position.set(c.x/T,(p.baseY||0)+.4+Math.sin(u*P)*3.6,c.y/T);m.rotation.y=u*18;});
        }
        for(const u of pur)slowPursuer(u,2.8,'被翘翘板弹歪了！');
        if(cats.length||pur.length)emitNews('seesawLaunch',spot);
        return true;
      }
      case 'trashStation':{
        p.cool=t+20;p.tippedUntil=t+14;
        sound(p,'crash');addNoise(26,p.x,p.y);
        tell(p,'督导员：你把厨余和有害混一起了！！','#ff8c7a',17);
        dropFood(p.x-28,p.y+34,'banana');
        dropFood(p.x+32,p.y+28,'durian');
        // 生成真实 EventNPC 垃圾分类督导员冲过来抓狂巡查
        {
          EventNPCs.clear(p);
          p.npcs=EventNPCs.spawnGroup(p,[{
            name:'红袖章分类督导员',look:'cleaner',role:'cleaner',ai:'chaser_guard',
            x:p.x+1.3*T,y:p.y+.6*T,indoor:false,
            disruptLines:['你把厨余和有害混一起了！！','站住！重新分类！']
          }]);
          p.tempNpc=true;
          EventNPCs.disrupt(p,'use');
        }
        for(const n of nearbyPeople(p.x,p.y,4.8*T))knockPerson(n,p,'快逃，督导员发飙了！',1.8);
        emitNews('trashWarden',spot);emitQuote('sorting');
        return true;
      }
      case 'newsVan':{
        p.cool=t+15;p.panicUntil=t+5;
        sound(p,'turn');addNoise(30,p.x,p.y);
        tell(p,'记者：导播快切画面！！快切！！','#ff6e82',18);
        EventNPCs.disrupt(p,'use');
        npcMakeCrowd(p.x,p.y,7.5*T,'event',1);
        for(const u of nearbyPursuers(p.x,p.y,5*T))slowPursuer(u,2.4,'等等我在上电视！');
        emitNews('liveHijack',spot);emitQuote('broadcast');
        Casebook.event('downtownLive');
        return true;
      }
      case 'artPedestal':{
        p.cool=t+15;p.praiseUntil=t+4.5;
        sound(p,'click');addNoise(14,p.x,p.y);
        tell(p,'鉴赏家：太先锋了！这才是当代艺术！','#ffe285',17);
        ring(p.x,p.y,'#ffe285',14,190,.55);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'大师之作！！',3.6);
        for(const c of nearbyCats(p.x,p.y,6*T))stunCat(c,4.0,'猫也看呆了…');
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,4.0,'这难道是当代艺术？');
        emitNews('modernArt',spot);emitQuote('artValue');
        Casebook.event('downtownArt');
        return true;
      }
      case 'insSign':{
        p.cool=t+14;p.brokenUntil=t+16;
        if(p.mesh?.good)p.mesh.good.visible=false;
        if(p.mesh?.bad)p.mesh.bad.visible=true;
        sound(p,'boom');addNoise(28,p.x,p.y);
        tell(p,'霓虹牌短路闪变：「绝不赔付」！','#ff5757',18);
        burst(p.x,p.y,22,'#ffe457',145);
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'他们居然说真话了！',2.4);
        for(const u of nearbyPursuers(p.x,p.y,5.5*T))slowPursuer(u,3.2,'招牌怎么说漏嘴了！');
        emitNews('insSignFlip',spot);
        return true;
      }
      case 'basketball':{
        p.cool=t+7;
        sound(p,'boing');addNoise(22,p.x,p.y);
        const targetActor=nearbyCats(p.x,p.y,9*T)[0]||nearbyPursuers(p.x,p.y,9*T)[0];
        const tx=targetActor?targetActor.x:p.x+Math.cos(rat.ang)*8*T;
        const ty=targetActor?targetActor.y:p.y+Math.sin(rat.ang)*8*T;
        const shot=p.mesh.ball.clone();
        const lift=shot.position.y;
        shot.visible=true;
        addFX(shot,.75,(m,u)=>{
          const bx=(p.x+(tx-p.x)*u)/T,bz=(p.y+(ty-p.y)*u)/T;
          m.position.set(bx,(p.baseY||0)+lift*(1-u)+.222*u+Math.sin(u*P)*2.6,bz);
          m.rotation.x=u*18;
        });
        if(targetActor){
          if(G.cats.includes(targetActor))stunCat(targetActor,3.4,'被鼠鼠暴扣砸晕！');
          else slowPursuer(targetActor,3.4,'好球！脸接三分球！');
          tell(p,'好球！！这鼠比我会打！！','#ff9c42',18);
          emitNews('ratDunk',spot);
          Casebook.event('banyanDunk');
        }else{
          tell(p,'空心三分刷网！球友齐声喝彩！','#ff9c42',16);
        }
        return true;
      }
      case 'flourSack':{
        p.cool=t+15;p.burstUntil=t+5;
        sound(p,'poof');addNoise(24,p.x,p.y);
        tell(p,'面粉白雾大爆炸！全员变白面幽灵！','#ffffff',18);
        burst(p.x,p.y,30,'#ffffff',165);
        ring(p.x,p.y,'#ffffff',16,210,.6);
        dropFood(p.x+28,p.y+28,'rice');
        for(const n of nearbyPeople(p.x,p.y,5.2*T))knockPerson(n,p,'咳咳！看不见路了！',3.6);
        for(const c of nearbyCats(p.x,p.y,5.2*T))stunCat(c,4.0,'变白猫了！咳咳！');
        for(const u of nearbyPursuers(p.x,p.y,5.2*T))slowPursuer(u,4.0,'满脸都是面粉！');
        emitNews('flourBoom',spot);
        Casebook.event('banyanFlour');
        return true;
      }
      case 'hedgeMaze':{
        p.cool=t+12;
        sound(p,'turn');addNoise(26,p.x,p.y);
        tell(p,'假声口哨骗追兵撞树篱！顺手啃大奶酪！','#ffe066',16);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+28);
        for(const c of nearbyCats(p.x,p.y,8*T))stunCat(c,3.5,'迷路撞树篱了！');
        for(const u of nearbyPursuers(p.x,p.y,8*T))slowPursuer(u,3.5,'口哨声从哪来的？');
        emitNews('mazeDecoy',spot);
        return true;
      }
      case 'dinoFossil':{
        p.cool=t+15;p.activeUntil=t+6;
        if(p.mesh?.monument)p.mesh.monument.visible=true;
        sound(p,'click');addNoise(16,p.x,p.y);
        tell(p,'新发现：白垩纪巨鼠化石！！专家掏出放大镜！','#ffe285',18);
        ring(p.x,p.y,'#ffe285',14,190,.55);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'太珍贵了快拍照！',3.4);
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,3.8,'这是文物不能碰！');
        emitNews('dinoFossil',spot);emitQuote('fossil');
        Casebook.event('mirrorFossil');
        return true;
      }
      case 'hospitalBed':{
        p.cool=t+11;
        sound(p,'whoosh');addNoise(26,p.x,p.y);
        tell(p,'空推床自动接诊！！直达急诊科！','#87e4ff',18);
        const flying=p.mesh.bed.clone();
        const hitTarget=slideProp(p,flying,{
          length:12,width:14,reach:2,range:2.2,seconds:3.6,
          person:'我没挂号啊！！',cat:'顺路送去宠物急诊！',pursuer:'躺平直达急诊科！',
          impact:{r:1.9,amount:8,shake:.32,label:'暴走医院推床撞毁'}
        });
        emitNews('hospitalBed',spot);
        if(hitTarget)Casebook.event('mirrorTrick');
        return true;
      }
      case 'lakeFountain':{
        p.cool=t+14;p.sprayUntil=t+7;
        if(p.mesh?.jets)p.mesh.jets.visible=true;
        sound(p,'splash');addNoise(28,p.x,p.y);
        tell(p,'音乐喷泉水压 MAX！冲天彩虹炮！','#7fe2ff',18);
        ring(p.x,p.y,'#7fe2ff',18,220,.65);
        const cats=nearbyCats(p.x,p.y,5.5*T);
        const pur=nearbyPursuers(p.x,p.y,5.5*T);
        for(const c of cats)stunCat(c,3.8,'被喷泉顶上天了！');
        for(const u of pur)slowPursuer(u,4.0,u.role==='dog'?'气味全冲没了！':'全身湿透！');
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'喷泉暴走啦！',2.6);
        emitNews('lakeFountain',spot);
        if(cats.length||pur.length)Casebook.event('mirrorTrick');
        return true;
      }
      case 'quietBoard':{
        p.cool=t+14;p.alarmUntil=t+5;
        if(p.mesh?.calm)p.mesh.calm.visible=false;
        if(p.mesh?.loud)p.mesh.loud.visible=true;
        sound(p,'boom');addNoise(45,p.x,p.y);
        tell(p,'999 dB 广播：「请——保——持——安——静——！！！」','#ff5757',18);
        ring(p.x,p.y,'#ff4d4d',16,240,.6);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'耳朵要震聋了！！',3.2);
        for(const c of nearbyCats(p.x,p.y,6.5*T))stunCat(c,3.6,'广播比鼠还吵！');
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,3.6,'别喊保持安静了！');
        emitNews('quietAlarm',spot);
        return true;
      }
      case 'conveyorBelt':{
        p.cool=t+11;
        sound(p,'whoosh');addNoise(24,p.x,p.y);
        tell(p,'传送带 MAX 逆向狂飙！加急发往外海！','#ffb831',18);
        // 顺势给主角一段弹射加速
        rat.vx=Math.cos(rat.ang)*320;rat.vy=Math.sin(rat.ang)*320;
        const cats=nearbyCats(p.x,p.y,4.8*T);
        const pur=nearbyPursuers(p.x,p.y,4.8*T);
        for(const c of cats)stunCat(c,3.8,'贴上加急发往外海标签！');
        for(const u of pur)slowPursuer(u,3.8,'别给我贴快递单！');
        for(const n of nearbyPeople(p.x,p.y,4.5*T))knockPerson(n,p,'货物全倒流了！',2.6);
        emitNews('conveyorRush',spot);
        if(cats.length||pur.length)Casebook.event('indDevice');
        return true;
      }
      case 'magnetCrane':{
        p.cool=t+14;p.activeUntil=t+3.6;
        sound(p,'boom');addNoise(30,p.x,p.y);
        tell(p,'工业电磁大吸盘通电！！金属全起飞！','#ffdf4f',18);
        ring(p.x,p.y,'#ffdf4f',18,210,.55);
        const cats=nearbyCats(p.x,p.y,5.2*T);
        const pur=nearbyPursuers(p.x,p.y,5.5*T);
        for(const c of cats)stunCat(c,3.6,'被铁桶砸晕了！');
        for(const u of pur)slowPursuer(u,4.2,'装备被吸上天啦！！');
        for(const n of nearbyPeople(p.x,p.y,5.2*T))knockPerson(n,p,'钥匙手机全飞了！',2.6);
        emitNews('magnetLift',spot);
        if(cats.length||pur.length)Casebook.event('indDevice');
        return true;
      }
      case 'cryoValve':{
        p.cool=t+14;
        sound(p,'splash');addNoise(24,p.x,p.y);
        tell(p,'冷库急冻液氮喷发！！5 米全冻成滑冰场！','#a8ecff',18);
        burst(p.x,p.y,28,'#c8f4ff',155);
        ring(p.x,p.y,'#9be7ff',14,205,.65);
        dropFood(p.x+28,p.y+22,'ice');dropFood(p.x-28,p.y-22,'ice');
        for(const n of nearbyPeople(p.x,p.y,5.2*T))knockPerson(n,p,'好滑！脚冻住了！',3.4);
        for(const c of nearbyCats(p.x,p.y,5.2*T))stunCat(c,4.0,'冻成滑冰冰雕！');
        for(const u of nearbyPursuers(p.x,p.y,5.2*T))slowPursuer(u,4.0,'鞋底结冰啦！');
        emitNews('cryoFreeze',spot);
        Casebook.event('indCryo');
        return true;
      }
      case 'wetConcrete':{
        p.cool=t+20;p.signed=true;
        if(p.mesh?.statue)p.mesh.statue.visible=true;
        sound(p,'splat');addNoise(20,p.x,p.y);
        tell(p,'工头崩溃：我刚拿抹子抹了两个小时！！','#ffd27d',18);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'我的平整水泥面！！',3.0);
        emitNews('wetConcrete',spot);emitQuote('concrete');
        return true;
      }
      case 'portaPotty':{
        p.cool=t+16;p.tippedUntil=t+12;
        sound(p,'crash');addNoise(32,p.x,p.y);
        tell(p,'蓝色移动厕所翻车！工友提着裤子狂奔！','#52b8ff',18);
        {
          EventNPCs.clear(p);
          p.npcs=EventNPCs.spawnGroup(p,[{
            name:'提裤工友',look:'mover',ai:'fleeing_scammer',
            x:p.x+1.0*T,y:p.y+.3*T,indoor:false,
            disruptLines:['里面有人啊！！别拍！！']
          }]);
          p.tempNpc=true;
          EventNPCs.disrupt(p,'use');
        }
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'里面有人啊！！',2.8);
        for(const c of nearbyCats(p.x,p.y,5.5*T))stunCat(c,3.2,'被厕所门拍飞！');
        emitNews('portaPotty',spot);
        return true;
      }
      case 'towerCraneCtrl':{
        p.cool=t+16;
        addNoise(36,p.x,p.y);
        tell(p,'24 米塔吊 360° 狂甩水泥袋砸毁沿边设施！！','#ffae4c',18);
        burst(p.x,p.y,30,'#e8e4d8',175);
        triggerImpact(p,p.x,p.y,{r:2.6,amount:14,blast:true,crashCars:true,shake:.55,col:'#e8e4d8',scatter:'stone',label:'塔吊水泥袋坠落砸毁'});
        dropFood(p.x+35,p.y+25,'rice');dropFood(p.x-35,p.y-25,'cheese');
        for(let i=0;i<8;i++){
          const hat=encounterPart('飞天安全帽',(box,cyl,sph,form,coat)=>{
            const {lathe,pad}=EncounterCraft(box,cyl,sph,form,coat);
            coat('plastic',()=>{
              lathe(0xe8a23a,0,0,0,[[-.06,.168],[-.034,.164],[.078,.133],[.118,.07]]);
              pad(0xe8a23a,0,-.054,.096,.318,.024,.243);
              pad(0xe8a23a,0,.111,0,.047,.029,.169);
            });
          });
          const a=i/8*TAU2;
          addFX(hat,2.2,(m,u)=>{m.position.set(p.x/T+Math.cos(a)*6.5*u,(p.baseY||0)+Math.max(.12,5.5*(1-u*u)),p.y/T+Math.sin(a)*6.5*u);});
        }
        for(const c of nearbyCats(p.x,p.y,9*T))stunCat(c,3.8,'被安全帽砸晕！');
        for(const u of nearbyPursuers(p.x,p.y,9*T))slowPursuer(u,3.8,'高空坠安全帽！');
        emitNews('craneSwing',spot);
        return true;
      }
      case 'siteMegaphone':{
        p.cool=t+14;
        sound(p,'boom');addNoise(40,p.x,p.y);
        tell(p,'大喇叭：「紧急通知！甲方来查安全帽了！！」','#ffe159',18);
        ring(p.x,p.y,'#ffe159',16,240,.6);
        for(const n of nearbyPeople(p.x,p.y,11*T))knockPerson(n,p,'快戴安全帽！甲方来了！',3.4);
        for(const u of nearbyPursuers(p.x,p.y,9*T))slowPursuer(u,3.2,'我也得捂好脑袋！');
        emitNews('siteAlarm',spot);
        return true;
      }
      case 'fishTank':{
        p.cool=t+16;p.spillUntil=t+6;
        sound(p,'splash');addNoise(28,p.x,p.y);
        tell(p,'活鱼缸大解放！海水+活鱼滑道启动！','#52d4ff',18);
        ring(p.x,p.y,'#52d4ff',16,225,.65);
        for(let i=0;i<10;i++){
          const f=DistrictModels.marketFish(i);
          const a=Math.random()*TAU2,d=1+Math.random()*5;
          addFX(f,3.6,(m,u)=>{m.position.set(p.x/T+Math.cos(a)*d*u,(p.baseY||0)+.12+1.65*Math.max(0,1-4.5*u)+Math.abs(Math.sin(u*18+i))*.42,p.y/T+Math.sin(a)*d*u);m.rotation.set(.56*Math.sin(u*25+i),-a,.47*Math.sin(u*18+i));});
        }
        dropFood(p.x+30,p.y+24,'fish');dropFood(p.x-28,p.y-24,'fish');
        for(const n of nearbyPeople(p.x,p.y,5.6*T))knockPerson(n,p,'踩鱼比踩屎还滑！！',3.2);
        for(const c of nearbyCats(p.x,p.y,7.5*T))stunCat(c,4.5,'追鱼去啦不管鼠了！');
        for(const u of nearbyPursuers(p.x,p.y,5.6*T))slowPursuer(u,3.4,'满地都是活鱼！');
        emitNews('fishTankBreak',spot);
        Casebook.event('wfTank');
        return true;
      }
      case 'champagnePier':{
        p.cool=t+14;
        sound(p,'poof');addNoise(26,p.x,p.y);
        tell(p,'香槟泡沫喷射 8 米！橙色救生圈精准套猫！','#ffdf78',18);
        burst(p.x,p.y,28,'#fff4c2',165);
        const dir=rat.ang;
        const buoy=DistrictModels.buoy();
        addFX(buoy,1.4,(m,u)=>{m.position.set(p.x/T-.67*(1-u)+Math.cos(dir)*7*u,(p.baseY||0)+.656-.285*u+Math.sin(u*P)*2.2,p.y/T+Math.sin(dir)*7*u);m.rotation.x=u*12;});
        const cats=nearbyCats(p.x,p.y,7*T);
        const pur=nearbyPursuers(p.x,p.y,7*T);
        for(const c of cats)stunCat(c,3.8,'脖子被救生圈套住啦！');
        for(const u of pur)slowPursuer(u,3.6,'全身都是香槟泡沫！');
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'变泡沫雪人了！',2.8);
        emitNews('champagneSpray',spot);
        if(cats.length||pur.length)Casebook.event('wfHorn');
        return true;
      }
      case 'foghorn':{
        p.cool=t+15;
        sound(p,'boom');addNoise(50,p.x,p.y);
        tell(p,'远洋雾笛：「呜————————！！」全港猫炸毛起跳！','#ffcf59',19);
        ring(p.x,p.y,'#ffcf59',20,280,.75);
        const cats=nearbyCats(p.x,p.y,10.5*T);
        const pur=nearbyPursuers(p.x,p.y,10*T);
        for(const c of cats)stunCat(c,4.2,'吓得垂直起跳炸毛！');
        for(const u of pur)slowPursuer(u,3.6,'谁拉的远洋货轮雾笛！');
        for(const n of nearbyPeople(p.x,p.y,10*T))knockPerson(n,p,'耳朵嗡嗡响！',2.6);
        emitNews('portFoghorn',spot);
        Casebook.event('wfHorn');
        return true;
      }
      case 'operaGong':{
        p.cool=t+14;p.ringUntil=t+3.5;
        sound(p,'boom');addNoise(44,p.x,p.y);
        tell(p,'哐————！！！台下戏迷全体起立喊好！','#ffd84d',19);
        ring(p.x,p.y,'#ffd84d',18,240,.65);
        for(const n of nearbyPeople(p.x,p.y,8*T))knockPerson(n,p,'好一段鼠大侠翻跟头！！',2.8);
        for(const c of nearbyCats(p.x,p.y,8*T))stunCat(c,4.0,'锣声震得猫转圈！');
        for(const u of nearbyPursuers(p.x,p.y,8*T))slowPursuer(u,3.4,'这戏台锣太响了！');
        emitNews('operaGong',spot);
        Casebook.event('villageGong');
        return true;
      }
      case 'saltPile':{
        p.cool=t+15;p.slideUntil=t+5;
        sound(p,'splash');addNoise(26,p.x,p.y);
        tell(p,'雪白盐山雪崩 6 米！腌成咸追兵！','#ffffff',18);
        burst(p.x,p.y,28,'#ffffff',165);
        ring(p.x,p.y,'#f0f4fa',16,220,.65);
        const cats=nearbyCats(p.x,p.y,6.2*T);
        const pur=nearbyPursuers(p.x,p.y,6.2*T);
        for(const c of cats)stunCat(c,4.0,'猫被埋进盐堆里！');
        for(const u of pur)slowPursuer(u,4.0,'鞋子全灌满海盐了！');
        for(const n of nearbyPeople(p.x,p.y,6.2*T))knockPerson(n,p,'海盐雪崩啦！',2.8);
        emitNews('saltAvalanche',spot);
        if(cats.length||pur.length)Casebook.event('villageTrap');
        return true;
      }
      case 'fishNetTrap':{
        p.cool=t+14;p.trapUntil=t+4.5;
        if(p.mesh?.bag)p.mesh.bag.visible=true;
        sound(p,'whoosh');addNoise(24,p.x,p.y);
        tell(p,'大渔网嗖地收口！打包吊成海鲜网兜！','#e8c27a',18);
        const cats=nearbyCats(p.x,p.y,4.6*T);
        const pur=nearbyPursuers(p.x,p.y,4.6*T);
        for(const c of cats)stunCat(c,4.2,'被打包成海鲜网兜猫！');
        for(const u of pur)slowPursuer(u,4.2,'谁把我兜进渔网了！！');
        for(const n of nearbyPeople(p.x,p.y,4.6*T))knockPerson(n,p,'渔网收口啦！',2.8);
        emitNews('fishNetTrap',spot);
        if(cats.length||pur.length)Casebook.event('villageTrap');
        return true;
      }
      case 'birdStation':{
        p.cool=t+15;p.activeUntil=t+5.5;
        if(p.mesh?.badge)p.mesh.badge.visible=true;
        sound(p,'turn');addNoise(22,p.x,p.y);
        tell(p,'观鸟站广播：「国家一级保护神秘水鼠！禁止抓捕！」','#ffe27a',18);
        ring(p.x,p.y,'#ffe27a',16,230,.65);
        for(const n of nearbyPeople(p.x,p.y,7.5*T))knockPerson(n,p,'快给保护动物让路！',3.6);
        for(const c of nearbyCats(p.x,p.y,7.5*T))stunCat(c,4.2,'白鹭起飞看呆了！');
        for(const u of nearbyPursuers(p.x,p.y,8*T))slowPursuer(u,4.5,'敬礼！保护动物不能抓！');
        emitNews('protectedRat',spot);
        Casebook.event('capeBird');
        return true;
      }
      case 'waveTank':{
        p.cool=t+14;p.waveUntil=t+4.5;
        if(p.mesh?.wave)p.mesh.wave.visible=true;
        sound(p,'splash');addNoise(32,p.x,p.y);
        tell(p,'十级台风模拟启动！！滔天巨浪冲出 7 米！','#52d4ff',18);
        burst(p.x,p.y,30,'#7fe2ff',175);
        ring(p.x,p.y,'#52d4ff',18,255,.7);
        for(const n of nearbyPeople(p.x,p.y,7.2*T))knockPerson(n,p,'科研巨浪把鞋冲走了！',3.2);
        for(const c of nearbyCats(p.x,p.y,7.2*T))stunCat(c,4.0,'台风冲走啦！');
        for(const u of nearbyPursuers(p.x,p.y,7.2*T))slowPursuer(u,4.0,'十级大浪挡不住！');
        emitNews('typhoonWave',spot);
        Casebook.event('capeWave');
        return true;
      }
      case 'reedBounce':{
        p.cool=t+8;p.bounceUntil=t+1.4;
        sound(p,'boing');addNoise(18,p.x,p.y);
        tell(p,'弹簧芦苇荡超级起跳！！飞跃 9 米！','#8ee878',18);
        rat.vx=Math.cos(rat.ang)*340;rat.vy=Math.sin(rat.ang)*340;
        for(const c of nearbyCats(p.x,p.y,4.4*T))stunCat(c,3.4,'被芦苇弹成抛物线！');
        for(const u of nearbyPursuers(p.x,p.y,4.4*T))slowPursuer(u,3.0,'追进芦苇荡弹飞了！');
        emitNews('reedBounce',spot);
        return true;
      }
      case 'morseKey':{
        p.cool=t+15;p.flashUntil=t+5.5;
        if(p.mesh?.beam)p.mesh.beam.visible=true;
        sound(p,'turn');addNoise(36,p.x,p.y);
        tell(p,'灯塔广播：「SOS！本岛被 15cm 生物占领！速送十吨奶酪！」','#ffe46b',18);
        ring(p.x,p.y,'#ffe46b',18,260,.7);
        for(const n of nearbyPeople(p.x,p.y,9*T))knockPerson(n,p,'十吨奶酪什么鬼电报？！',3.2);
        for(const c of nearbyCats(p.x,p.y,9*T))stunCat(c,4.0,'被灯塔爆闪晃懵了！');
        for(const u of nearbyPursuers(p.x,p.y,9.5*T))slowPursuer(u,4.0,'总部问灯塔是不是坏了…');
        emitNews('morseSOS',spot);emitQuote('maritime');
        Casebook.event('strandMorse');
        return true;
      }
      case 'vinylDeck':{
        p.cool=t+12;p.turboUntil=t+4.5;
        sound(p,'boing');addNoise(30,p.x,p.y);
        tell(p,'780 转鬼畜搓碟启动！！离心甩飞！','#ff6ec7',18);
        ring(p.x,p.y,'#ff6ec7',14,205,.55);
        const cats=nearbyCats(p.x,p.y,4.8*T);
        const pur=nearbyPursuers(p.x,p.y,4.8*T);
        for(const c of cats)stunCat(c,4.2,'被 780 转黑胶甩飞转圈！');
        for(const u of pur)slowPursuer(u,4.0,'DJ 别搓碟啦头好晕！');
        for(const n of nearbyPeople(p.x,p.y,4.8*T))knockPerson(n,p,'这黑胶转速超标了！',2.8);
        emitNews('vinylSpin',spot);
        if(cats.length||pur.length)Casebook.event('strandVinyl');
        return true;
      }
      case 'sailWindmill':{
        p.cool=t+10;p.spinUntil=t+3.5;
        sound(p,'whoosh');addNoise(24,p.x,p.y);
        tell(p,'兜满海风滑翔 12 米！帆杆回弹抽飞追兵！','#6bd4ff',18);
        rat.vx=Math.cos(rat.ang)*380;rat.vy=Math.sin(rat.ang)*380;
        for(const c of nearbyCats(p.x,p.y,4.8*T))stunCat(c,3.6,'被回弹帆杆抽进花坛！');
        for(const u of nearbyPursuers(p.x,p.y,4.8*T))slowPursuer(u,3.6,'帆杆弹回来了！');
        emitNews('sailGlide',spot);
        return true;
      }
      case 'lifeboatSled':{
        p.cool=t+13;
        sound(p,'whoosh');addNoise(28,p.x,p.y);
        tell(p,'教学救生艇顺坡狂滑！一路撞毁沿街护栏把追兵铲进船里！','#ff7a3b',18);
        const sled=p.mesh.boat.clone();
        slideProp(p,sled,{
          length:10.5,width:16,reach:2.2,range:2.4,seconds:3.8,
          person:'我怎么上船了？！',cat:'被铲进救生艇兜风！',pursuer:'快停船！晕船啦！',
          impact:{r:2.2,amount:11,shake:.4,label:'失控救生艇撞毁路产'}
        });
        emitNews('lifeboatSled',spot);
        Casebook.event('sailNorthTrick');
        return true;
      }
      case 'weatherBalloon':{
        p.cool=t+16;p.flyUntil=t+6.5;
        sound(p,'whoosh');addNoise(22,p.x,p.y);
        tell(p,'气象探空气球带着鼠鼠横幅升空！全场抬头看天！','#ffffff',18);
        dropFood(p.x+24,p.y+24,'cheese');dropFood(p.x-24,p.y+24,'milk');
        for(const n of nearbyPeople(p.x,p.y,9*T))knockPerson(n,p,'天上那气球画的什么玩意！',3.6);
        for(const c of nearbyCats(p.x,p.y,9*T))stunCat(c,4.5,'猫抬头盯着大气球看呆了！');
        for(const u of nearbyPursuers(p.x,p.y,9*T))slowPursuer(u,4.2,'气象球上怎么有横幅？');
        emitNews('weatherBalloon',spot);
        Casebook.event('sailNorthBalloon');
        return true;
      }
      case 'anglerBucket':{
        p.cool=t+15;p.tippedUntil=t+8;
        sound(p,'splash');addNoise(20,p.x,p.y);
        tell(p,'钓鱼佬崩溃：「我坐了六个小时就钓这一条！！」','#87e4ff',18);
        EventNPCs.disrupt(p,'use');
        dropFood(p.x+28,p.y+22,'fish');
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'我的唯一小鱼啊！！',3.2);
        for(const c of nearbyCats(p.x,p.y,6.5*T))stunCat(c,3.8,'白嫖一条小鱼！');
        emitNews('anglerCry',spot);emitQuote('angler');
        Casebook.event('sailNorthTrick');
        return true;
      }
      case 'windTunnel':{
        p.cool=t+14;p.blastUntil=t+4.5;
        sound(p,'whoosh');addNoise(36,p.x,p.y);
        tell(p,'12 级飓风测风档启动！！8 米内全员变风筝倒飞！','#7fe2ff',18);
        ring(p.x,p.y,'#7fe2ff',18,260,.7);
        for(const n of nearbyPeople(p.x,p.y,8.2*T))knockPerson(n,p,'头发鞋子全吹跑啦！！',3.4);
        for(const c of nearbyCats(p.x,p.y,8.2*T))stunCat(c,4.2,'被 12 级狂风吹成毛绒风筝！');
        for(const u of nearbyPursuers(p.x,p.y,8.5*T))slowPursuer(u,4.2,'风太大站不住脚！');
        emitNews('windTunnelBlast',spot);
        Casebook.event('sailCityWind');
        return true;
      }
      case 'conductor':{
        p.cool=t+13;p.playUntil=t+4.5;
        sound(p,'turn');addNoise(34,p.x,p.y);
        tell(p,'《命运交响曲》混搭鼠叫！全场被迫原地跳机械舞！','#ffe46b',18);
        const cats=nearbyCats(p.x,p.y,7.5*T);
        const pur=nearbyPursuers(p.x,p.y,7.5*T);
        for(const n of nearbyPeople(p.x,p.y,7.5*T))knockPerson(n,p,'身体不受控制跟着打拍子！',3.6);
        for(const c of cats)stunCat(c,4.0,'猫也被交响乐催眠打拍子！');
        for(const u of pur)slowPursuer(u,4.0,'动次打次停不下来！');
        emitNews('conductorMix',spot);
        if(cats.length||pur.length)Casebook.event('sailCityTrick');
        return true;
      }
      case 'cuckooClock':{
        p.cool=t+12;p.popUntil=t+3.2;
        if(p.mesh?.cuckoo)p.mesh.cuckoo.visible=true;
        sound(p,'boing');addNoise(28,p.x,p.y);
        tell(p,'布谷！布谷！巨大机械布谷鸟冲门撞飞！','#ff9c42',18);
        const cats=nearbyCats(p.x,p.y,5*T);
        const pur=nearbyPursuers(p.x,p.y,5*T);
        for(const c of cats)stunCat(c,4.0,'被巨大布谷鸟一头顶飞！');
        for(const u of pur)slowPursuer(u,3.8,'几点了被布谷鸟撞懵！');
        for(const n of nearbyPeople(p.x,p.y,5*T))knockPerson(n,p,'好大一只机械鸟！！',2.8);
        emitNews('cuckooBonk',spot);
        if(cats.length||pur.length)Casebook.event('sailCityTrick');
        return true;
      }
      case 'hazmatInflate':{
        p.cool=t+14;p.puffUntil=t+4.2;
        sound(p,'poof');addNoise(28,p.x,p.y);
        tell(p,'防化服膨胀成两米大黄球！值班员被撞飞滚动！','#ffe13b',18);
        ring(p.x,p.y,'#ffe13b',16,225,.6);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'防化服成精啦！！',3.8);
        for(const c of nearbyCats(p.x,p.y,6.5*T))stunCat(c,4.0,'被大黄球压扁滚动！');
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,4.0,'滚开这只米其林大黄球！');
        emitNews('hazmatBall',spot);
        return true;
      }
      case 'glowMicrowave':{
        p.cool=t+18;
        sound(p,'click');addNoise(14,p.x,p.y);
        tell(p,'啃下核能级荧光奶酪！肚量 100% + 荧光配方！','#6bff4d',18);
        rat.gut=CFG.gutMax;
        mixFood('glow');
        dropFood(p.x+24,p.y+22,'glow');
        burst(p.x,p.y,20,'#6bff4d',135);
        emitNews('glowCheese',spot);
        return true;
      }
    }
    return false;
  }
  return {triggerProp};
}
