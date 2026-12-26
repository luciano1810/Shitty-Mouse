// 根据租户用途选择整套陈设。专用场所沿用普通楼的占地及通行规则。
const RoomSuites = (() => {
  'use strict';
  const {clamp}=CityMath;
  const {entranceCell,rectsOverlap}=RoomLayout;
  const {furnishing,bayRect}=RoomFurnishing;
  const {fitLobby,fitSpecialist}=WorkLayout;
  const {fitShopFloor,fitShopFloorGround,shopDevice,fitHaijiao,fitAuditorium}=ShopLayout;
  function furnishShopSuite(p,rng){
    const {guest,service,wallY}=p.shopSuite;
    const hall=furnishing(p,{x:0,y:0,w:p.w,h:wallY},rng);
    const lounge=furnishing(p,guest,rng),back=furnishing(p,service,rng);
    const food=p.program==='restaurant'||['茶室','咖啡馆','面包房'].includes(p.kit);
    const quick=['面馆','铁板烧'].includes(p.kit);
    const style=(p.seed>>>15)%3;
    const bakery=['面包房','披萨店'].includes(p.kit);
    const guestName={早茶:'雅座厅',火锅店:'合桌厅',面馆:'快餐区',铁板烧:'铁板吧',茶室:'茶室',
      咖啡馆:'咖啡座',面包房:'试吃区',披萨店:'堂食区',冰室:'卡座区'};
    const prepName={面包房:'烘焙间',披萨店:'制饼间',火锅店:'配菜间',咖啡馆:'咖啡吧',面馆:'制面间',早茶:'点心间'};
    const reading=p.kit==='书屋',flowers=p.kit==='花店',music=['唱片行','放映厅'].includes(p.kit);
    const cold=['便利店','生鲜市场'].includes(p.kit);
    const near=service.x?1:0,far=1-near,north=[0,-1],south=[0,1];
    Object.assign(guest,{kind:'salon',finish:'r',label:food?(guestName[p.kit]||'包间'):
      reading?'阅览室':flowers?'花艺室':music?'试听室':'陈列室'});
    Object.assign(service,{kind:'prep',finish:food?',':'c',label:food?(prepName[p.kit]||'备餐间'):flowers?'包花间':
      p.kit==='裁缝店'?'缝纫间':cold?'备货间':'工作间'});

    // 每个分区先放核心设施，再从靠墙陈列、桌椅和小件中按剩余面积补齐。
    hall.put(food&&p.program==='restaurant'?'hoststand':'counter',near,.51,2);
    // 把易碰翻的花盆放在客区，柜台铃和后台设备分开，给主题物件另留操作面。
    if(!flowers){
      shopDevice(hall,'deskBell',near,.42);
      shopDevice(lounge,'plantPot',far,1,true);
    }
    if(p.w*p.h>=225)shopDevice(hall,food?'waterDispenser':'powerBank',far,.32);
    if(food){
      back.kitchen(bakery?near:style/2,0);
      const bar=(room,u,v,n)=>room.near(u,v,[
        {kind:'counter',x:0,y:0,w:n,h:1},
        ...[0,n-1].map(x=>({kind:'barstool',x,y:1,w:1,h:1,access:south}))
      ],true,3);
      if(bakery){
        back.put('counter',far,.58,3,1,south);
        hall.put('shelf',far,0,3,1,south);
        lounge.table(.5,.55,true);lounge.table(near,.5);
      }else if(quick){
        bar(lounge,.5,.35,p.kit==='铁板烧'?4:3)||lounge.table(.5,.5);
        if(p.kit==='面馆')bar(hall,far,0,3);
        lounge.table(far,.7);
      }else if(p.kit==='咖啡馆'||p.kit==='冰室'){
        lounge.seating(far,.6)||lounge.table(far,.55,true);
        lounge.table(near,.4);
        bar(hall,.5,0,3);
      }else if(p.kit==='火锅店'){
        lounge.table(0,.25,true);lounge.table(1,.78,true);
        lounge.put('sideboard',.5,1,2,1,north,true);
        hall.put('freezer',far,0);
      }else if(p.kit==='早茶'){
        for(const u of [0,1])lounge.table(u,.45,true);
        lounge.put('sideboard',.5,0,2,1,south);
        hall.put('counter',far,.15,3,1,south);
      }else{
        lounge.table(.22,.56,true);
        if(guest.w>=6)lounge.table(.94,.58,p.kit==='茶室'||style!==1);
      }
      back.put('sideboard',.48,1,2,1,north,true);
      back.put('shelf',near,.53,2);
      lounge.put('cabinet',far,1,2,1,north,true);
      lounge.put('plantbig',near,1);
      const row=[[.2,.76],[.32,.67],[.18,.58]][style];
      for(const u of row)hall.table(u,bakery?.56:.22,!quick&&p.kit!=='咖啡馆');
      if(quick)hall.table(.5,.28);
      hall.put('sideboard',.5,0,2);
      hall.waiting(far,.68);
      if(guest.w>=7)lounge.put('armchair',.55,1,1,1,north,true);
      back.put('freezer',far,1);back.put('crate',near,1);
      if(p.w*p.h>=220){
        hall.table(.5,.31,false);
        hall.put('plantbig',near,0);
        hall.put('bench',far,.97,2,1,north,true);
        lounge.put('bookshelf',.5,1,2,1,north,true);
        back.put('cabinet',near,.2);
      }
    }else{
      const goods=reading?'bookshelf':'shelf';
      if(p.kit==='裁缝店'){
        lounge.put('wardrobe',far,.35,2);lounge.put('bench',near,.7,2);
        back.put('counter',.5,1,3,1,north,true);
      }else if(p.kit==='文具店'){
        lounge.desk(far,.45);back.put('files',near,1,2);
      }else if(cold){
        for(const u of p.kit==='生鲜市场'?[0,.5,1]:[far])hall.put('freezer',u,0);
      }else if(reading)lounge.desk(far,.43);
      if(style===1)hall.put(goods,.5,.36,3,1,south);
      if(style===2)hall.put('counter',far,.65,2);
      if(reading||music){
        lounge.put(music?'tv':'bookshelf',.5,0,2);
        lounge.put('sofa',.5,1,2,1,north,true);
        lounge.put('coffee',.5,.55);
        lounge.put('armchair',far,.4);
      }else if(flowers){
        lounge.put('counter',.5,1,2,1,north,true);
        for(const x of [0,1]){
          shopDevice(lounge,'plantPot',x,.5,false,x?'rose':'daisy');
          lounge.put('plantbig',x,0);lounge.put('plantlittle',x,1);
        }
      }else{
        for(const x of [0,1])lounge.put('shelf',x,1,2,1,north,true);
        lounge.put('shelf',.5,.4,2);
      }
      if(cold){
        back.put('fridge',0,0);back.put('freezer',1,0);
        back.put('counter',.5,1,2,1,north,true);
      }else back.desk(.5,.26);
      back.put(p.kit==='裁缝店'?'wardrobe':goods,0,1,2,1,north,true);
      back.put('boxes',1,1);back.put('crate',near,.56);
      lounge.put('plantbig',near,.1);
      for(const x of [[.22,.7],[.06,.94],[.38,.8]][style]){
        hall.put(goods,x,0,3,1,south);
        hall.put(flowers?'plantbig':goods,x,.57,2);
      }
      hall.waiting(far,.95);
      hall.put('plantbig',near,.8);
      if(p.w*p.h>=200){
        back.put('cabinet',far,.45);
        lounge.put(goods,near,.68,2);
        hall.put('bench',.5,.8,2);
      }
    }
    // 大房间把零碎的空墙留给等候区和陈列，始终避开所有门前操作面。
    const extra=Math.floor((p.w*p.h-145)/65);
    for(let i=0;i<extra;i++){
      const u=(i+.5)/extra;
      if(food)hall.table(u,.78,i%2===1);
      else hall.put(reading?'bookshelf':'shelf',u,.42,2);
      (i%2?lounge:back).put(i%2?'plantbig':'boxes',u,.8);
    }
  }
  function fitSuite(p,rng){
    if(p.shopSuite)return furnishShopSuite(p,rng);
    const {program,w,h}=p,margin=p.meta.thinWalls?0:1;
    const whole={x:margin,y:margin,w:w-2*margin,h:h-2*margin};
    const rooms=p._rooms||[],features=p._featureRooms ||= [];
    if(p.kit==='放映厅'&&program!=='lobby'&&fitAuditorium(p,whole,rng))return;
    const publicArea={...whole};
    for(const r of rooms){
      if(r.w>=whole.w-4){
        if(r.side==='N'){
          const a=r.y+r.h+1;
          publicArea.h-=Math.max(0,a-publicArea.y);publicArea.y=a;
        }else publicArea.h=Math.min(publicArea.h,r.y-1-publicArea.y);
      }
    }
    const main=furnishing(p,publicArea,rng),all=furnishing(p,whole,rng);
    const left=rng()<.5?0:1;
    const style=(p.seed>>>8)%3;
    const arrival=entranceCell(p);
    const entry=clamp((arrival.gy-margin)/Math.max(1,whole.h-1),0,1);
    const receive=clamp((arrival.gx-margin)/Math.max(1,whole.w-1),0,1);
    for(const bath of features)if(bath.kind==='bath')furnishing(p,bath,rng).bathroom();
    if((program==='retail'||program==='restaurant')&&fitHaijiao(p,main))return;
    if(!p.level&&(program==='retail'||program==='restaurant')){
      fitShopFloorGround(p,whole,rng,features.find(f=>f.singleShopBack));
      return;
    }
    if(program==='apartment'||program==='hotel'||program==='medical'){
      const medical=program==='medical',hotel=program==='hotel';
      for(const r of rooms){
        if(r.study){
          const study=furnishing(p,r,rng);
          study.desk(0,0);study.put('bookshelf',1,0,2);study.put('armchair',1,1,1,1,[0,-1],true);
          study.put('plantbig',0,1);study.put('rug',.5,.5,2,2);
          features.push({...r,kind:'study',label:'书房',finish:'r'});
          continue;
        }
        if(medical){
          const roles={门诊部:['诊室','配药间','检查室','诊室'],检验科:['检验室','样品间','采样室','检验室'],
            住院部:['病房','护士站','病房','病房'],急诊部:['急诊室','处置室','观察室','急诊室'],
            护理站:['护理室','护士站','观察室','护理室']};
          r.label=roles[p.kit]?.[rooms.indexOf(r)]||'诊室';
          const bay=furnishing(p,r,rng);
          if(['检验室','样品间','配药间','护士站'].includes(r.label)){
            bay.put('sink',0,0);bay.put('counter',.5,0,3,1,[0,1]);
            if(r.label==='护士站'){bay.desk(0,.6);bay.put('files',1,1,2);}
            else{bay.put('fridge',1,0);bay.put('shelf',0,1,2,1,[0,-1],true);bay.desk(1,.65);}
            bay.put('cabinet',.5,1,2);
          }else{
            bay.bedroom(false,true);
            bay.put('ivStand',0,.5);bay.put('locker',1,1);
            if(r.h>=8)bay.waiting(.5,.5);
          }
        }else furnishing(p,r,rng).bedroom(hotel,false);
        features.push({...r,kind:medical?'ward':hotel?'guest':'bedroom',label:medical?r.label:hotel?'客房':'卧室',
          finish:medical?',':hotel?'r':'.'});
      }
      if(!rooms.length&&(p.level||p.storeys===1||hotel||medical))all.bedroom(hotel,medical);
      if(medical){
        main.put('counter',.5,0,3,1,[0,1]);
        main.waiting(.5,1,true);main.put('locker',1-receive,0);
      }else if(hotel){
        // 客房层只在电梯厅一侧设等候区，房门之间不摆成排沙发。
        const liftSide=(p.elevator||p.stairs)?.gx<w/2?0:1;
        main.waiting(liftSide,.5);
        if(publicArea.w>=14)main.seating(1-liftSide,.5);
      }else{
        const kitchen=main.kitchen(left,0);
        const cookSide=kitchen?Number(kitchen[0].x-p.x0>=w/2):left;
        if(p.buildingId==='arcade-113')shopDevice(main,'newsRack',.95,.64,true);
        if(p.buildingId==='arcade-117')shopDevice(main,'waterDispenser',.69,.44);
        main.lounge(1-cookSide,style===2?1:0,publicArea.w>=12);
        if(!main.table(cookSide,publicArea.h>=8?(!p.level?.42:.5):(!p.level?.75:1),publicArea.w*publicArea.h>=(!p.level?65:70))){
          const dining=[{kind:'table',x:0,y:0,w:1,h:1},{kind:'chair',x:0,y:1,w:1,h:1,extra:{flip:true}}];
          main.near(cookSide,1,dining,true,w+h);
        }
        if(!p.level){
          const entryU=clamp((arrival.gx-publicArea.x)/Math.max(1,publicArea.w-1),0,1);
          const entryV=clamp((arrival.gy-publicArea.y)/Math.max(1,publicArea.h-1),0,1);
          main.foyerRun(entryU,entryV>.5?1:0,entryV>.5);
          main.put('bin',cookSide,.18);
        }
        for(const r of features.filter(f=>f.kind==='utility')){
          const wash=furnishing(p,r,rng),back=r.side==='N'?0:1;
          wash.put('washer',0,back,1,1,back?[0,-1]:[0,1],!!back);
          wash.put('laundrybasket',1,back);
          if(r.h>=3)wash.put('cabinet',1,.5);
        }
        if(!rooms.length)main.desk(1-left,1);
        if(publicArea.w*publicArea.h>=80 && rooms.length && style===1)main.desk(.5,0);
        if(!p.level){
          main.put('sideboard',cookSide,.78,2,1,[0,-1],true)||main.put('cabinet',cookSide,0,2);
          main.wallConsole(1-cookSide,style===2?0:1,'bookshelf',2,style!==2);
          if(publicArea.w*publicArea.h>=120){
            main.readingNook(.5,0,false)||main.loungeIsland(.5,.35,false)||main.readingNook(cookSide,1,true);
            main.sideRun(0,.55,'sideboard',2);
            main.sideRun(1,.55,'bookshelf',2);
            main.put('plantbig',.5,1);
          }
        }else{
          main.near(1-cookSide,style===2?0:1,[{kind:'bookshelf',x:0,y:0,w:2,h:1,access:[0,1]},
            {kind:'armchair',x:0,y:2,w:1,h:1,access:[0,-1],extra:{flip:true}}],'private',2);
          main.put('cabinet',cookSide,0,2);
        }
        if(publicArea.h>=5)features.push({...publicArea,kind:'living'});
      }
    }else if(program==='school'){
      if(p.use==='gym'){
        for(const [i,r] of rooms.entries()){
          const bay=furnishing(p,r,rng);
          r.label=i%2?'力量区':'有氧区';
          for(const u of [.1,.5,.9]){
            if(i%2)bay.put('weights',u,.24,1,2);
            else bay.put('treadmill',u,.24,2,1,[0,1]);
          }
          bay.put('bench',0,1,2);bay.put('locker',1,1,2);
        }
        main.waiting(left,.5,true);main.put('counter',1-left,0,3);
        return;
      }
      const companion={科学教室:'普通教室',普通教室:'阅览教室',阅览教室:'美术教室',美术教室:'阅览教室',幼儿活动室:'美术教室'};
      for(const [i,r] of rooms.entries()){
        r.label=i%2?(companion[p.kit]||p.kit):p.kit;
        furnishing(p,r,rng).classroom(r.label);
        features.push({...r,kind:'classroom'});
      }
      main.put('bookshelf',left,1,3,1,[0,-1],true);
      main.put('whiteboard',1-left,0,3);
      if(!rooms.length)all.classroom();
      main.near(left,0,[{kind:'locker',x:0,y:0,w:2,h:1,access:[0,1]},
        {kind:'locker',x:2,y:0,w:2,h:1,access:[0,1]}],true,2);
      main.waiting(1-left,0);
    }else if(program==='office'){
      fitSpecialist(p,main,left);
      for(const [i,r] of rooms.entries()){
        const room=furnishing(p,r,rng);
        if(i===style%rooms.length){
          if(room.conference(.5,.5)||room.conference(.5,.5,false))features.push({...r,kind:'meeting'});
          else room.desk(.5,0);
        }else{room.desk(0,0);room.desk(1,0);room.put('files',0,1);}
      }
      main.desk(.2,0);main.desk(.8,0);main.put('files',1,0);
      if(!rooms.length)main.conference(1-left,1);
      if(publicArea.w>=14)main.deskPair(left,1);
      main.put('bookshelf',0,0,2);
    }else if(program==='lobby'){
      fitLobby(p,publicArea,rng);
    }else if(program==='restaurant'){
      const kitchen=features.find(o=>o.kind==='kitchen');
      const line=kitchen?furnishing(p,kitchen,rng):all;
      const run=line.kitchen(.5,0);
      // 后厨的冷柜和出餐台紧邻备餐线。开放式后厨让出门厅与就餐区。
      if(kitchen){
        line.put('shelf',0,1,2);line.put('freezer',1,1);
        main.put('counter',kitchen.x<w/2?0:1,kitchen.y<h/2?.28:.72,2);
      }else if(run){
        const x=run[0].x-p.x0,y=run[0].y-p.y0;
        for(const i of [x-1,x+run.length]){
          if(p._place('freezer',i,y,1,1,{access:[0,1]}))break;
        }
      }
      main.put('hoststand',receive,entry);
      // 快餐用双人桌，火锅和早茶以合桌为主。
      const shared=['火锅店','早茶','茶室'].includes(p.kit);
      const quick=['面馆','铁板烧'].includes(p.kit);
      // 餐桌沿两侧排列，中央留出送餐通道。大桌模型自带座椅。
      const cols=Math.max(1,Math.floor((whole.w-2)/4)),rows=Math.max(1,Math.floor((whole.h-2)/5));
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const zone=bayRect(whole,i,j,cols,rows);
        const large=shared||(!quick&&(style===0 || (style===1?i===0:i===cols-1)));
        furnishing(p,zone,rng).table(i<cols/2?.25:.75,.5,large);
      }
      if(!p.objs.some(o=>o.kind==='table'||o.kind==='diningtable'))main.table(.5,.5,true);
    }else if(program==='retail'){
      const store=features.find(o=>o.kind==='stock');
      if(store){
        const stock=furnishing(p,store,rng);
        stock.put('shelf',0,0,3);stock.put('crate',0,1);stock.put('pallet',1,1,2);
      }
      main.put('counter',receive,entry,2);
      if(fitShopFloor(p,main,left))return;
      if(p.kit==='生鲜市场'||['market','restaurant','retail'].includes(p.use)){
        main.near(left,0,['fridge','freezer'].map((kind,x)=>({kind,x,y:0,w:1,h:1,access:[0,1]})),true,2);
      }
      const span=2+p.seed%3;
      for(let y=margin+2;y<h-margin-1;y+=3)for(let x=margin+1;x<w-margin-2;x+=span+2){
        const length=Math.min(span,w-margin-x-1);
        if(store && y>=store.y && y<store.y+store.h && x<store.x+store.w && x+length>store.x)continue;
        p._place('shelf',x,y,length,1,{access:[0,1]});
      }
      main.waiting(1-receive,entry);
    }else{
      // 工业、设备、车库、屋面等保留专用模型和成排布置，同样走连通校核。
      specialFloor(p,rng,whole,features);
    }
  }
  function specialFloor(p,rng,zone,features){
    switch(p.program){
      case 'gym':decorateGym(p,rng,features,zone);break;
      case 'data':decorateData(p,rng,features,zone);break;
      case 'parking':decorateParking(p,rng,features,zone);break;
      case 'industrial':decorateIndustrial(p,rng,features,zone);break;
      case 'mechanical':decorateMechanical(p,rng,features,zone);break;
      case 'roof':decorateRoof(p,rng,zone);break;
      case 'club':decorateClub(p,rng,features,zone);break;
      case 'observatory':decorateObservatory(p,rng,zone);break;
    }
  }

  function decorateGym(plan,rng,features,zone){
    const locker=features.find(f=>f.kind==='locker'),studio=features.find(f=>f.kind==='studio');
    const changing=furnishing(plan,locker||zone,rng),gym=furnishing(plan,zone,rng);
    changing.put('locker',0,0,3,1,[0,1]);
    changing.put('bench',0,locker?1:.2,2);
    if(locker)changing.put('sink',1,0,1,1,[0,1]);
    if(studio){
      const room=furnishing(plan,studio,rng);
      room.put('tv',.5,0,2,1,[0,1]);room.put('rug',.5,.65,3,2);
    }
    // 有氧器械沿窗同向排放，力量训练区在另一侧，长凳靠器械。
    const cols=Math.max(2,Math.floor(zone.w/4));
    for(let i=0;i<cols;i++){
      const bay=furnishing(plan,bayRect(zone,i,0,cols,1),rng);
      bay.near(.5,.15,[{kind:'treadmill',x:0,y:0,w:2,h:1,access:[0,1]}],true,2);
      bay.near(.5,.85,[{kind:'weights',x:0,y:0,w:1,h:2},
        {kind:'bench',x:1,y:0,w:2,h:1,access:[0,1]}],true,2);
    }
    gym.put('counter',1,0,2);
  }

  function decorateData(plan,rng,features,zone){
    const noc=features.find(f=>f.kind==='noc');
    const admin=furnishing(plan,noc||zone,rng);
    admin.desk(0,0);admin.put('whiteboard',1,0,2);
    for(let y=zone.y+1;y<zone.y+zone.h-2;y+=4){
      for(let x=zone.x+1;x<zone.x+zone.w-3;x+=4){
        const bay={x,y,w:3,h:2};
        if(noc&&rectsOverlap(bay,noc))continue;
        plan._group([{kind:'rack',x,y,w:1,h:2,access:[1,0]},
          {kind:'server',x:x+2,y,w:1,h:2,access:[-1,0]}]);
      }
    }
  }

  function decorateParking(plan,rng,features,zone){
    const booth=features.find(f=>f.kind==='booth');
    const guard=furnishing(plan,booth||zone,rng);
    guard.desk(0,0,1);guard.put('locker',1,0);
    if(!plan.level){
      // 首层按走廊拆成南北双停车带，紧贴南北墙对向排车位，中央留出笔直车道。
      const c=plan._corridor,bands=[];
      if(!plan.meta.thinWalls){
        const nx0=plan.stairs?plan.stairs.gx+plan.stairs.w+1:zone.x;
        const nx1=plan.elevator?plan.elevator.gx-1:zone.x+zone.w;
        if(c.walkY-zone.y>=4&&nx1-nx0>=3)bands.push({x:nx0,y:zone.y,w:nx1-nx0,h:c.walkY-zone.y,alignTop:true});
        if(zone.y+zone.h-(c.walkY2+1)>=4)bands.push({x:zone.x,y:c.walkY2+1,w:zone.w,h:zone.y+zone.h-(c.walkY2+1),alignTop:false});
      }else bands.push({x:zone.x,y:zone.y,w:zone.w,h:zone.h,alignTop:true});
      for(const band of bands){
        const yRows=band.h>=10?[band.y,band.y+band.h-4]:[band.alignTop?band.y:band.y+band.h-4];
        for(const y of yRows){
          if(y<zone.y||y+4>zone.y+zone.h)continue;
          for(let x=band.x;x+3<=band.x+band.w;x+=4){
            if(booth&&rectsOverlap({x,y,w:3,h:4},{x:booth.x-1,y:booth.y-1,w:booth.w+2,h:booth.h+2}))continue;
            plan._group([{kind:'parkingline',x,y,w:1,h:4},{kind:'car',x:x+1,y,w:2,h:4}]);
          }
        }
      }
      const util=furnishing(plan,zone,rng);
      util.put('locker',1,0,2,1,[0,1]);util.put('rack',0,1,1,2);
      util.put('bin',1,1);util.wallDevice('vendingIndoor',0,0);
      return;
    }
    for(let y=zone.y+1;y+4<=zone.y+zone.h;y+=6){
      for(let x=zone.x+1;x+3<=zone.x+zone.w;x+=4){
        if(booth&&rectsOverlap({x,y,w:3,h:4},booth))continue;
        plan._group([{kind:'parkingline',x,y,w:1,h:4},{kind:'car',x:x+1,y,w:2,h:4}]);
      }
    }
  }

  function decorateIndustrial(plan, rng, features, zone){
    const office=features.find(f=>f.kind==='office');
    if(office){
      const admin=furnishing(plan,office,rng);
      admin.desk(.5,0);admin.put('whiteboard',.5,1,2);
      admin.put('locker',0,.5);admin.put('counter',1,.5);
    }
    // Longitudinal loading aisles, with the two-metre cross aisle between
    // shafts still reserved by buildOcc. Avoid random boxes in the office.
    const bay=furnishing(plan,zone,rng),reverse=rng()<.5;
    const edge=reverse?1:0;
    bay.put('shelf',edge,0,3,1,[0,1]);
    bay.put('locker',1-edge,0,1,2);bay.put('bench',1-edge,.1,2);
    bay.put('counter',.5,0,2,1,[0,1]);
    if(plan.kit==='冷库'){
      for(const u of [0,.33,.67,1])bay.put('freezer',u,1,1,1,[0,-1],true);
    }else if(plan.kit==='物流仓'){
      bay.put('pallet',edge,1,2);bay.put('boxes',1-edge,1,2);
    }else{
      bay.put('tank',edge,1,2,2);
      bay.put('pipe',edge,.9,1,Math.min(4,zone.h-2));
    }
    if(plan.kit==='质检室'){
      bay.desk(edge,.4);bay.put('sink',edge,.2);bay.put('counter',.5,.45,3,1,[0,1]);
    }else if(plan.kit==='装配间'){
      for(const u of [.2,.75])bay.near(u,.5,[{kind:'counter',x:0,y:0,w:3,h:1,access:[0,1]},
        {kind:'rack',x:3,y:0,w:1,h:1,access:[0,1]}],true,3);
    }
    // Work in short rows that face a common picking aisle. Each bay has
    // its own reachable face. The forklift lane never becomes a dead end.
    const stock=[['pallet',2],['crate',1],['boxes',2]];
    const columns=Math.floor((zone.w+1)/4);
    for(let i=0;i<columns;i++){
      const u=columns===1 ? .5 : i/(columns-1);
      for(let j=0;j<zone.h-2;j+=4){
        const v=(j+1)/(zone.h-1);
        const [kind,w]=stock[(i+j)%stock.length];
        const x=Math.round(zone.x+u*(zone.w-3)),z=zone.y+j+1;
        if(features.some(f=>f.feature&&rectsOverlap({x,y:z,w:3,h:2},f)))continue;
        const items=[{kind,x:0,y:0,w,h:1,access:[0,1]}];
        if(w===2)items.push({kind:'crate',x:2,y:0,w:1,h:1,access:[0,1]});
        else items.push({kind:'boxes',x:1,y:0,w:2,h:1,access:[0,1]});
        bay.near(u,v,items,false,1);
      }
    }
    bay.put('shelf',1-edge,1,3);
    if(zone.w>=20&&plan.level===0)bay.put('car',1-edge,1,2,4);
    bay.put('parkingline',.5,.5,1,4);
  }

  function decorateMechanical(plan,rng,features,zone){
    const ctrl=features.find(f=>f.kind==='control');
    const admin=furnishing(plan,ctrl||zone,rng);
    admin.desk(0,0,1);admin.put('locker',1,0);
    const room=furnishing(plan,zone,rng);
    for(const u of [0,.5,1]){
      room.near(u,1,[{kind:'tank',x:0,y:0,w:2,h:2},{kind:'pipe',x:2,y:0,w:1,h:3}],true,2);
      room.near(u,0,[{kind:'rack',x:0,y:0,w:1,h:2},{kind:'server',x:1,y:0,w:1,h:2}],true,2);
    }
  }

  function decorateRoof(plan,rng,zone){
    const room=furnishing(plan,zone,rng);
    for(const u of [0,.5,1])room.waiting(u,0);
    room.near(0,1,[{kind:'tank',x:0,y:0,w:2,h:2},{kind:'pipe',x:2,y:0,w:1,h:3}],true,2);
    room.seating(1,1);
  }

  function decorateClub(plan,rng,features,zone){
    const vip=features.find(f=>f.kind==='vip');
    const room=furnishing(plan,zone,rng);
    if(vip){
      const quiet=furnishing(plan,vip,rng);
      quiet.seating(.5,.5)||quiet.desk(.5,0);
    }
    if(plan.use==='library'){
      for(const u of [0,.5,1]){
        room.put('bookshelf',u,0,3,1,[0,1]);room.desk(u,.7);
      }
      room.seating(0,1);
    }else if(plan.use==='museum'){
      const art=plan.kit==='美术展厅',music=plan.kit==='音乐展厅',archive=plan.kit==='海图展厅';
      const exhibit=art?'easel':music?'tv':archive?'bookshelf':plan.kit==='自然展厅'?'fossilStand':'displayCase';
      const width=art?1:2;
      for(const [i,r] of features.filter(f=>f.kind==='gallery').entries()){
        const gallery=furnishing(plan,r,rng);
        r.label=i?(art?'画室':music?'试听室':archive?'阅图室':'研究室'):plan.kit;
        if(i){
          if(music){gallery.put('tv',.5,0,2);gallery.put('sofa',.5,1,2,1,[0,-1],true);}
          else{gallery.desk(0,.45);gallery.put(art?'easel':'bookshelf',1,.6,art?1:2);}
          gallery.put('cabinet',.5,0,2);
        }else{
          gallery.put(exhibit,0,.25,width);gallery.put(exhibit,1,.75,width);
          gallery.put('bench',.5,.5,2);
        }
      }
      for(const u of plan.level%2?[.12,.45,.85]:[.24,.58,.94]){
        room.put(exhibit,u,.22,width);room.put('bench',u,.72,2);
        room.put(art?'easel':archive?'files':music?'sofa':'displayCase',u,1,width,1,[0,-1],true);
      }
      room.put('reception',.5,0,2);
    }else if(plan.kind==='civic'){
      room.put('counter',.5,0,3);
      room.waiting(0,.5);room.waiting(1,.5);
      room.conference(.5,1,false);
    }else{
      room.near(.5,0,[{kind:'counter',x:0,y:0,w:4,h:1},
        {kind:'barstool',x:0,y:1,w:1,h:1},{kind:'barstool',x:2,y:1,w:1,h:1}],true,2);
      room.seating(0,1);room.seating(1,1);room.table(.5,.5);
    }
  }

  function decorateObservatory(plan,rng,zone){
    const room=furnishing(plan,zone,rng);
    for(const u of [0,.5,1]){
      room.put('telescope',u,0,2,2);room.waiting(u,1);
    }
  }

  return {fitSuite};
})();
if (typeof module !== 'undefined') module.exports = RoomSuites;
