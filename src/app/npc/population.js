// 现有日程、岗位、服装和室内陈设。只有街区或房间首次激活时布置。
const CityPopulation=(()=>{
  const {SIDE}=DistrictPopulation;
  const publicLife = {
    residential: [['elder','walker','kid','courier'], ['yarn','toy','slipper','boots']],
    commercial:  [['shopper','chef','courier','staff'], ['pot','box','pfan','can']],
    civic:       [['jogger','tourist','kid','elder'], ['toy','pfan','boots','yarn']],
    industrial:  [['guard','courier','staff','walker'], ['bucket','box','boots','fan']],
    waterfront:  [['tourist','courier','drunk','walker'], ['bucket','pot','box','pfan']],
    downtown:    [['commuter','shopper','staff','jogger'], ['box','pfan','fan','can']]
  };
  const cellDistance = (p,x,z) => Math.hypot(p.x+.5-x,p.y+.5-z);
  const choose = (list,random) => list[Math.floor(random()*list.length)];

  function person(kind,p,random){
    const n = spawnNPC(kind,p.x,p.y,{seed:Math.floor(random()*4294967296)});
    n.cityHome = p;
    G.npcs.push(n);
    return n;
  }
  function isOld(x,z){
    return x>=0 && z>=0 && x<CITY3D.LEGACY.w && z<CITY3D.LEGACY.h;
  }
  function spawnableCell(x,z){
    // 机场铺面同样标成了 c，但只接纳独立布置的地勤、安保和设备。
    if(musicHallDefinition.terrace.inPool(x+.5,z+.5,.36))return false;
    if (CITY3D.site.airfield(x+.5,z+.5) || CITY3D.railMarginAt(x,z) || CITY3D.stationApproachAt(x,z))return false;
    const ch = x<0 || z<0 ? CITY3D.fringe.cell(x,z) : MAP[0].grid[z]?.[x];
    return 'yzcga'.includes(ch);
  }
  // 连续的可走地面，避开行车道、桥墩、车站出入口和建筑门前的通道。
  function streetSpot(x,z){
    if(newBayRoads.site(x+.5,z+.5)||SpawnSites.disrupted(x,z))return false;
    // 工地有自己的班组和物料点，不能在车辆、梯井或进场通道上随机摆摊。
    if(CITY3D.worksite?.contains(x,z,1) || CITY3D.worksite?.access(x,z) || CITY3D.site.designed(x,z))return false;
    if (isOld(x,z) || CityFixtures.occupied(x,z) || !spawnableCell(x,z)) return false;
    if (spawnableCell(x-1,z)+spawnableCell(x+1,z)+spawnableCell(x,z-1)+spawnableCell(x,z+1)<2) return false;
    if (isBlockedAt((x+.5)*TILE,(z+.5)*TILE,14)) return false;
    if (CITY3D.entrancesNear((x+.5)*TILE,(z+.5)*TILE,1.9*TILE).length) return false;
    if (CITY3D.stations.some(st=>Math.hypot(st.entrance.x-x,st.entrance.y-z)<2.3)) return false;
    return true;
  }
  const siteShifts=[
    [[113.88,399.71],[112.06,399.74],[112.05,396.56],[112.06,399.74]],
    [[93.45,401.71],[98.89,401.71]],
    [[110.76,406.11],[110.81,411.73],[112.21,411.71],[112.22,406.13]],
    [[99.91,418.98],[102.22,418.99],[102.21,423.48],[99.94,423.42]],
    [[111.46,417.45],[115.88,417.41],[116.33,419.11],[112.18,419.07]]
  ];
  function siteCrew(group,random){
    if(!CITY3D.worksite)return;
    siteShifts.forEach((survey,index)=>{
      const route=survey.map(p=>CITY3D.worksite.world(...p));
      const [x,z]=route[0];
      if(Math.floor(x/SIDE)!==group.i || Math.floor(z/SIDE)!==group.j)return;
      const home={x:x-.5,y:z-.5};
      const n=person('staff',home,random),hat=index?'#ffc044':'#fff4df';
      n.kindName=index?'施工员':'现场负责人';
      n.siteWorker=true;
      Object.assign(n.look,{hatKind:'helmet',hat,hatColor:hat,shirt:index?'#f08c25':'#dec441',
        pants:'#334252',top:'reflective',topLabel:'反光背心',prop:index===1?'crate':'none',
        pattern:'solid',hasUmb:false,bag:false,apron:false,phone:false});
      n.look.sig=npcLookKey(n.look);
      n.post={type:index===1?'carry':'patrol',group:CITY3D.worksite.id,index:1,pace:36+index,
        x:n.x,y:n.y,ang:n.ang,clock:0,duration:9,points:route.map(([x,z])=>({x:x*TILE,y:z*TILE}))};
      group.npcs.push(n);
    });
  }
  const anchorRoles={child:'kid',office:'commuter',worker:'staff',runner:'jogger',fisher:'courier',resident:'walker'};
  const anchorOrder={vendor:0,carry:1,play:2,parent:3,sit:4,queue:5,work:6,stroll:7,browse:8};
  const anchorFillerCap={market:4,night:4,fish:4,bus:3,playground:2,dogpark:2,park:2,site:2,wharf:2,boardwalk:2};
  let placeGrid=null, places=null;
  function placeAnchorsFor(i,j){
    const all=CL3.placeAnchors();
    if(!all.length) return null;
    if(places!==all){
      placeGrid=new Map(); places=all;
      for(const a of all){
        if(!a.stop&&(isOld(a.x,a.z)||CITY3D.site.airfield(a.x,a.z)||CITY3D.site.sanctuary(a.x,a.z)))continue;
        const key=Math.floor(a.x/SIDE)+','+Math.floor(a.z/SIDE);
        if(!placeGrid.has(key)) placeGrid.set(key,[]);
        placeGrid.get(key).push(a);
      }
      for(const list of placeGrid.values()){
        list.sort((a,b)=>(anchorOrder[a.postType]??9)-(anchorOrder[b.postType]??9) || (b.front?1:0)-(a.front?1:0));
      }
    }
    return placeGrid.get(i+','+j) || null;
  }
  function hasQueue(i,j){
    return placeAnchorsFor(i,j)?.some(a=>a.stop);
  }
  // 重新激活街区时只补上已经随车离开的候车位，不能在开门时凭空补人。
  function placeCrew(group,vacancies){
    const list=placeAnchorsFor(group.i,group.j);
    if(!list || !list.length) return 0;
    const seenFiller=Object.create(null);
    let added=0;
    for(const a of list){
      if(added>=6) break;
      if(vacancies&&!vacancies.has(a.id))continue;
      const fkey=a.fillerId || a.stop?.id || a.id;
      const cap=anchorFillerCap[a.type] || 2;
      if((seenFiller[fkey]||0)>=cap) continue;
      const px=a.x*TILE, py=a.z*TILE;
      if(G.npcs.some(o=>Math.hypot(o.x-px,o.y-py)<.85*TILE&&Math.abs((o.deckY??0)-(a.y??0))<1.2))continue;
      let spot;
      if(a.stop){
        if(!busStopOpen(a.stop))continue;
        spot=BusPassengers.surface(a.x,a.z,a.y);
        if(!spot||(!spot.deck&&isRoadPoint(px,py)))continue;
      }else if(a.pose!=='sit'&&!npcPassable(px,py,11))continue;
      const rnd=npcRng(npcHash32('anchor|'+a.id+'|'+(vacancies?G.t:a.identity||'')));
      const type=anchorRoles[a.identity] || (NPC_KINDS[a.identity]?a.identity:'walker');
      const n=person(type,{x:Math.floor(a.x),y:Math.floor(a.z)},rnd);
      n.anchorId=a.id;
      if(spot?.deck){n.deck=spot.deck;n.deckY=spot.y;}
      n.dailyRole=a.postType==='vendor'?'staff':(DAILY3.identities[a.identity]||type);
      n.x=px; n.y=py; n.ang=Math.PI/2-(a.yaw||0);
      const loop=a.loop;
      const points=loop?.pts.map(q=>({x:q.x*TILE,y:q.z*TILE}));
      const pace=a.postType==='play'?1.95:(a.postType==='carry'?0.82:0.92);
      const benchKey=a.bench?.wreckKey;
      if(a.pose==='sit'&&benchKey&&CITYDAMAGE.destroyed(benchKey)){
        n.post=null; n.seatMix=0;
      }else{
        n.post={type:a.postType,x:px,y:py,ang:n.ang,group:fkey,points,
          index:points&&points.length>1?1:0,duration:6+n.seed%7,clock:(n.seed%23)*.21,
          phone:!!a.phone,pace:pace*TILE,benchKey,stopIndex:a.stop?.index};
        if(a.pose==='sit') n.seatMix=1;
      }
      if(a.pet) n.pet=true;
      if(a.identity==='worker'){
        Object.assign(n.look,{hatKind:'helmet',hat:'#f2c94c',hatColor:'#f2c94c',top:'reflective',topLabel:'反光背心'});
      }
      if(a.crate){n.look.prop='crate';n.look.bag=false;n.look.hasUmb=false;}
      if(a.phone && !a.crate){n.look.prop='none';n.look.bag=false;}
      n.look.sig=npcLookKey(n.look);
      DAILY3.assign(n);
      group.npcs.push(n);
      seenFiller[fkey]=(seenFiller[fkey]||0)+1;
      added++;
    }
    return added;
  }
  function populate(i,j,x,z){
    const seed = npcHash32('block:'+i+','+j), random = npcRng(seed);
    const spots = [];
    // Walk each block in a permuted order without retrying the same tile.
    for(let k=0;k<SIDE*SIDE && spots.length<14;k++){
      const idx=(seed+137*k)%(SIDE*SIDE);
      const a=i*SIDE+idx%SIDE, b=j*SIDE+Math.floor(idx/SIDE);
      if(!streetSpot(a,b) || spots.some(q=>cellDistance(q,a+.5,b+.5)<2.8)) continue;
      spots.push({x:a,y:b});
    }
    const group = {i,j,npcs:[],items:[]};
    siteCrew(group,random);
    // Use live townspeople, with the same reactions and daily shifts as other
    // street roles. Each route returns along the promenade, never diagonally
    // across the road mouth or through the building.
    newBayRoads.walks.forEach((path,index)=>{
      const [a,b]=path[0],last=path.at(-1);
      const [px,pz]=index%2?last:[a,b];
      if(Math.floor(px/SIDE)!==i||Math.floor(pz/SIDE)!==j)return;
      if(!npcPassable(px*TILE,pz*TILE,11))return;
      const pts=index%2?path.slice().reverse():path;
      const points=pts.concat(pts.slice(1,-1).reverse()).map(([u,v])=>({x:u*TILE,y:v*TILE}));
      const n=person(['commuter','shopper','tourist','walker'][index%4],{x:px-.5,y:pz-.5},random);
      n.post={type:'stroll',group:'xinwancheng',index:1,pace:39+index%5*3,
        x:n.x,y:n.y,ang:n.ang,clock:0,duration:9,points};
      group.npcs.push(n);
    });
    TIDE_STAFF.outside(group,SIDE);
    const anchored=placeCrew(group);
    if(!spots.length) return group;
    const zone = CITY3D.districtAt(spots[0].x,spots[0].y);
    const [people,props] = publicLife[zone && zone.kind] || publicLife.residential;
    const used = new Set();
    const give = id => {
      if(!spots.length || used.has(id)) return;
      used.add(id);
      group.items.push(Equipment.place(id,spots.shift()));
    };
    give(seed%2?'can':'box');
    const crowd = zone && ['commercial','downtown'].includes(zone.kind);
    const retail=crowd && CITY3D.buildings.some(b=>b.complex &&
      (b.cx-(i+.5)*SIDE)**2+(b.cy-(j+.5)*SIDE)**2<34*34);
    const target=Math.max(2,(retail?7:crowd?5:4)-Math.floor(anchored/2));
    const count=Math.min(target,Math.ceil(spots.length*(retail ? .64 : .46)));
    for(let k=0;k<count;k++){
      const p = spots.find(p=>cellDistance(p,x,z)>2 &&
        !group.npcs.some(o=>Math.hypot(o.x-(p.x+.5)*TILE,o.y-(p.y+.5)*TILE)<1.4*TILE));
      if (!p) break;
      spots.splice(spots.indexOf(p),1);
      const role=retail && k<3?['shopper','courier','tourist'][k]:choose(people,random);
      group.npcs.push(person(role,p,random));
    }
    give(choose(props,random));
    give(seed%3 ? (seed%2?'box':'can') : choose(['slipper','yarn','toy'],random));
    return group;
  }
  const hosts={
    lobby:['staff','前台','访客请先登记。'],
    desks:['commuter','职员','开会前得交报表。'],
    meeting:['commuter','项目经理','投影又没连上……'],
    pantry:['commuter','同事','刚煮好一壶咖啡。'],
    archive:['staff','档案员','借阅完记得归档。'],
    data:['staff','运维工程师','别碰那根网线！'],
    mechanical:['staff','维修员','我在查风机异响。'],
    roof:['guard','巡楼保安','别靠栏杆太近。'],
    hotel:['tourist','住客','我挂了请勿打扰呀。'],
    restaurant:['chef','厨师','刚出锅的，别烫着！'],
    gym:['jogger','教练','跑累了就歇一会儿。'],
    apartment:['elder','住户','轻点，家里有人睡觉。']
  };
  const staffBySector={
    finance:['commuter','分析师','收盘前要交研报。'],
    insurance:['commuter','理赔员','又是鼠害理赔？'],
    logistics:['commuter','调度员','这批货今天得发走。'],
    consulting:['commuter','顾问','方案改到第几版了？'],
    creative:['commuter','设计师','这张稿子刚定下来。'],
    shipping:['commuter','调度员','下一班船几点靠港？'],
    tech:['commuter','工程师','这次总算跑通了！'],
    media:['commuter','编辑','还有五分钟就播出。'],
    civic:['commuter','办事员','材料带齐了吗？'],
    law:['commuter','律师','合同还差一个签名。'],
    trade:['commuter','业务员','货单刚寄出去。']
  };
  function workClothes(n,type,onDuty){
    if(n.kind!=='commuter' && n.kind!=='staff')return;
    const uniform=type==='mechanical'||type==='data';
    const suit=!uniform && (onDuty||n.seed%2);
    const top=uniform?'uniform':suit?'suit':'shirt';
    Object.assign(n.look,{top,topLabel:TOP_TYPES[top].label,apron:false,pattern:'solid',
      shirt:uniform?'#446379':suit?'#304060':'#b7cbd9',pants:'#303848',
      prop:'none',bag:false,hasUmb:false,hat:null,hatKind:null});
    n.look.sig=npcLookKey(n.look);
  }
  function stockTerminal(plan,random){
    // The floor grid is in interior metres, not the rotated world frame.
    // Only authored positions are eligible. A blocked position is left empty
    // rather than spilling into the adjacent queue, doorway or platform.
    const free=new Set(MAP[0].free.map(q=>(q.y-plan.y0)*plan.w+q.x-plan.x0));
    const gates=TIDE_T1.gates,half=Math.PI/2;
    function point(i,j,actor=null){
      if(i<0||i>=plan.w||j<0||j>=TIDE_T1.hall||!free.has(j*plan.w+i))return null;
      const u=i+.5,v=j+.5;
      if(Math.abs(v-20.5)<2&&u<5 || v<15&&u>19&&u<34)return null;
      if(plan.level && (u>=50&&Math.abs(v-18.5)<2 ||
        v>18&&v<26&&TIDE_T1.screening.some(x=>Math.abs(u-x)<2.3) ||
        v>=26&&gates.some(g=>Math.abs(u-g.x)<2.3)))return null;
      const x=plan.x0+i,y=plan.y0+j,px=(x+.5)*TILE,py=(y+.5)*TILE;
      if(Math.hypot(px-rat.x,py-rat.y)<TILE || CONTACT3.blocked(px,py,13,0,1.7) ||
        G.npcs.some(n=>n!==actor&&Math.hypot(n.x-px,n.y-py)<1.19*TILE))return null;
      return {x,y};
    }
    function place(i,j,ang,title,lines,desk=null,walk=0){
      const p=point(i,j);
      if(!p)return;
      const kind=desk?'staff':choose(['commuter','tourist','walker'],random);
      const n=person(kind,p,random);
      // This is a public-facing role. Only TIDE_STAFF owns airportStaff,
      // patrols, pursuit and interception.
      n.floorRole=[kind,title,...lines];
      n.kindName=title;n.name=n.name.slice(0,1)+title;
      n.dailyRole=desk?'host':'passenger';n.ang=ang;
      n.carries=false;
      n.post={type:desk?'vendor':'queue',x:n.x,y:n.y,ang,clock:(n.seed%47)*.13,duration:8,phone:!desk,fixture:desk||null};
      if(desk){
        const baggage=desk.service==='bag'||desk.service==='bagHelp'||desk.service==='claim';
        n.terminalDesk=desk;
        workClothes(n,baggage?'mechanical':'lobby',true);
        Object.assign(n.look,{shirt:baggage?'#29767a':'#213e58',accent:'#e6bc6b',phone:false});
        n.persona=NPC_PERSONAS.cold;
      }else{
        const bag=kind!=='walker';
        Object.assign(n.look,{hasUmb:false,bag,prop:bag?'bag':'none',apron:false});
        n.persona=NPC_PERSONAS[n.seed%2?'phone':'lazy'];
        // Short paths run along the public side of a belt or a seating bay.
        // Validate the intermediate cells too, keeping the through aisle free.
        let clear=!!walk;
        for(let step=1;clear&&step<=Math.abs(walk);step++)clear=!!point(i+Math.sign(walk)*step,j,n);
        if(clear){
          n.post.points=[{x:n.x,y:n.y},{x:n.x+walk*TILE,y:n.y}];
          n.post.index=1;n.post.pace=34+n.seed%8;
        }
      }
      n.look.sig=npcLookKey(n.look);
      DAILY3.assign(n);
    }
    const desks={
      info:['问讯员','乘电梯或楼梯上二楼值机，行李提取在一楼。',RailGuide.airport],
      travel:['交通服务员',RailGuide.airport,'出租车在一楼接机区，出门就能看到。'],
      bagHelp:['行李服务员',...gates.map((g,i)=>g.flight+' 的托运行李在 '+(i+1)+' 号转盘。')],
      coffee:['咖啡师','赶飞机前喝杯咖啡，提提神吧。','在柜台可以补充体力。']
    };
    for(const o of plan.objs){
      if(o.broken||o._hidden)continue;
      const i=o.x-plan.x0,j=o.y-plan.y0;
      if(o.terminal==='checkin'){
        const g=gates[i<30?0:1],bag=o.service==='bag';
        place(i+1,j-1,half,bag?'行李托运员':'值机员',
          [o.plate+' 柜台办理 '+g.flight+'，飞往'+g.to+'。',bag?'行李托运后请带好随身物品。':'办好登机牌后，请过安检去 '+g.id+' 号登机口。'],o);
      }else if(o.terminal==='gateDesk'){
        const g=gates.find(g=>g.id===o.gate);
        if(g)place(i+1,j+1,-half,'登机口职员',
          [g.id+' 号口是飞往'+g.to+'的 '+g.flight+'。','在读卡器前验票，走到廊桥尽头向左转。'],o);
      }else if(o.terminal==='carousel'){
        place(i-2,j+2,0,'行李引导员',[gates[o.number-1].flight+' 在 '+o.number+' 号转盘提取行李。','行李没到？请去旁边的行李服务柜台。'],o);
      }else if((o.terminal==='desk'||o.terminal==='cafe')&&desks[o.service]){
        const [title,...lines]=desks[o.service];
        place(i+Math.floor(o.w/2),j+o.h,-half,title,lines,o);
      }
    }
    if(plan.level){
      TIDE_PASSENGERS.populate(plan,person,random);
      for(const g of gates){
        const u=Math.floor(g.x);
        place(u-4,33,Math.PI,'候机旅客',['我坐 '+g.flight+'，这里离 '+g.id+' 号口很近。']);
        place(u-6,33,0,'同行旅客',['廊桥那边就是去'+g.to+'的飞机。']);
      }
      place(56,27,0,'转机旅客',['航班信息屏上能查到登机口。'],null,4);
      place(62,33,half,'候机旅客',['等会儿去咖啡店买点吃的。']);
    }else{
      place(8,23,0,'接机人',['我在等海陵来的朋友。']);
      place(10,23,Math.PI,'接机人',['等人可以在这边长椅上坐会儿。']);
      place(16,16,0,'到达旅客',['朋友说在接机区等我。']);
      place(18,16,Math.PI,'同行旅客',[RailGuide.airport]);
      place(45,11,0,'提取行李的旅客',['刚才的箱子和我的真像，还好看了行李牌。'],null,5);
      place(54,31,Math.PI,'提取行李的旅客',['我的箱子还在二号转盘上呢。'],null,-4);
      place(21,32,half,'换乘旅客',[RailGuide.airport]);
      place(23,32,Math.PI,'同行旅客',['我在二楼出发厅等人。']);
    }
  }
  // 商业枢纽共用净空检查。工作人员跟着柜台，顾客只走预留通道。
  function stockConcourse(plan,random,places,occupied){
    const {x0,y0,level:l}=plan,half=Math.PI/2;
    const free=new Set(places.map(p=>(p.y-y0)*plan.w+p.x-x0));
    const space=(x,z,assigned=false)=>{
      const i=Math.floor(x),j=Math.floor(z);
      return i>=0&&j>=0&&i<plan.w&&j<plan.h&&(assigned||free.has(j*plan.w+i))&&
        !CONTACT3.blocked((x0+x)*TILE,(y0+z)*TILE,11,0,1.65)&&
        occupied.every(p=>cellDistance(p,x+x0,z+y0)>.97)&&
        G.cats.every(c=>c.dead||Math.hypot(c.x/TILE-x0-x,c.y/TILE-y0-z)>1.25);
    };
    function place(x,z,ang,kind,title,text,role,walk=0,assigned=false){
      if(!space(x,z,assigned))return;
      const p={x:x0+x-.5,y:y0+z-.5},n=person(kind,p,random);
      occupied.push(p);
      n.kindName=title;n.dailyRole=role;n.ang=ang;
      // 有问答职责的岗位显示职称，普通访客保留行人的姓名、随身物和互动。
      if(text!=null){
        n.name=n.name.slice(0,1)+title;
        n.floorRole=[kind,title,text];n.carries=false;
        Object.assign(n.look,{hasUmb:false,prop:'none',bag:false,takeaway:false});
      }
      n.post={type:kind==='staff'||kind==='chef'?'vendor':'queue',x:n.x,y:n.y,
        ang,clock:n.seed%67*.11,duration:8,phone:role==='passenger'};
      if(kind==='staff')workClothes(n,'lobby',true);
      if(kind==='staff')Object.assign(n.look,{shirt:l===2?'#654334':l?'#315968':'#295560',accent:'#eed192'});
      n.look.sig=npcLookKey(n.look);
      if(walk){
        const steps=[];
        for(let d=1;d<=Math.abs(walk);d++){
          const u=x+Math.sign(walk)*d;
          if(!space(u,z))return n;
          steps.push({x:x0+u-.5,y:y0+z-.5});
        }
        occupied.push(...steps);
        n.post.points=[{x:n.x,y:n.y},{x:n.x+walk*TILE,y:n.y}];
        n.post.index=1;n.post.pace=34+n.seed%7;
      }
      return n;
    }
    if(plan.skyline)return skylinePeople(plan,place,seatGuest);
    if(plan.planningHall)return planningHallPeople(plan,place,seatGuest);
    if(plan.museum)return museumPeople(plan,place,seatGuest);
    if(plan.policeStation)return policePeople(plan,place,seatGuest);
    if(plan.hospital)return hospitalPeople(plan,place,seatGuest);
    if(plan.tvTower)return tvTowerPeople(plan,place,seatGuest);
    if(plan.musicHall)return jinghuAudience(plan,random,place,sit);
    if(plan.stadium||plan.jinghuParking){
      if(plan.program==='pitch'){
        JinghuMatch.enter(plan,person);
        return jinghuAudience.stands(plan);
      }
      if(plan.stadium&&(plan.level===1||plan.teamRooms))JinghuMatch.backstage(plan,person);
      for(const [x,z,ang,title,text,staff,walk] of plan.posts){
        const kind=staff?'staff':plan.stadium&&plan.program==='gym'?'jogger':'shopper';
        const n=place(x-x0,z-y0,ang,kind,title,text,kind,walk,true);
        if(n)n.dutyHours=jinghuAudience.shift(plan,n,staff);
      }
      return;
    }
    if(plan.wanxinli){
      const point=(x,z)=>({x:x*TILE,y:z*TILE});
      // 各翼从最近的连通口进出，尤其是隔着站厅的两段 R 线商廊。
      function arrival(x,z){
        if(!l)return point(203.5,80.62);
        if(l===3){
          if(z>=94)return point(226.48,100.46);
          if(x>=227)return point(x<235?231.64:238.3,88.15);
          if(x>214)return point(223.53,88.67);
        }
        if(l===4){
          if(z>=94)return point(222.32,100.75);
          if(x>227)return point(227.5,93.51);
          return point(223.53,88.67);
        }
      }
      for(const [x,z,dir,kind,title,text,key,hours,route] of wanxinliPosts[l]){
        const fixture=key&&plan.objs.find(o=>o.wanxinli===key);
        if(fixture?.broken)continue;
        const role=l>=4&&kind==='staff'&&z<94?'technician':kind;
        const n=place(x-x0,z-y0,dir*half,kind,title,text,role,0,true);
        if(!n)continue;
        n.dutyHours=hours||plan.hours;
        n.shiftDoor=arrival(x,z);
        if(fixture)n.post.fixture=fixture;
        if(kind==='staff'){
          n.look.shirt=['#25635b','#36576a','#804123','#4c7c59','#264045','#46555e'][l];
          n.look.apron=l<5;
        }else if(kind==='courier'){
          n.look.prop='crate';
        }else if(kind==='tourist'||kind==='shopper'||kind==='commuter'&&n.seed%3){
          n.look.bag=true;n.look.prop='bag';
        }
        n.look.sig=npcLookKey(n.look);
        if(!route)continue;
        // 只预留各人的起点。过道可以共享，沿途由普通行人系统实时避让。
        const action=kind==='commuter'?'phoneCheck':kind==='shopper'?'browse':'survey';
        const points=[{...point(x,z),ang:n.ang,action,wait:1.6+n.seed%13*.17}];
        for(const [u,v,wait=0,face,activity='survey'] of route){
          const p=point(u,v);
          if(!CONTACT3.blocked(p.x,p.y,11,0,1.65))
            points.push({...p,wait,ang:face==null?undefined:face*half,action:activity});
        }
        if(points.length>1)Object.assign(n.post,{points,index:1,
          pace:(kind==='commuter'?56:kind==='elder'?29:40)+n.seed%11});
      }
      if(plan.waiting)for(const [i,kind,text,hours] of [
        [0,'elder','这班人多，等下一班。',[573,911]],
        [2,'commuter','快到了就给我电话。',[395,1182]],
        [4,'tourist','咱们在饼店旁边碰头。',[692,1308]]
      ]){
        const o=plan.waiting[i];
        const n=sit(o,o.x-x0,o.z-y0,-1,kind,'候车客',text,true);
        if(n){n.dutyHours=hours;n.shiftDoor=arrival(o.x,o.z);}
      }
      // 桌边终点在凳外，最后半步沿椅面方向入座。午市和晚市错开，不整层同时出现。
      for(const [i,s] of plan.teaSeats.entries()){
        const [start,end]=[[0,391],[17,345],[226,664],[354,819],[23,422],
          [153,564],[327,837],[259,759],[8,373],[456,821]][i];
        const from=plan.hours[0]+start;
        const n=place(s.x+.72*s.dx-x0,s.z+.72*s.dz-y0,Math.atan2(-s.dz,-s.dx),
          i%2?'shopper':'elder','茶客',i%2?'水滚了，劳驾添一壶。':'楼下刚出了一笼叉烧包。','shopper',0,true);
        if(!n)continue;
        n.dutyHours=[from,Math.min(plan.hours[1],plan.hours[0]+end)];
        n.shiftDoor=arrival(s.x,s.z);
        seatGuest(n,{dining:true,obj:s.stool,x:s.x*TILE,y:s.z*TILE});
      }
      return;
    }
    if(plan.newBay){
      const hosts=[
        [['weigh','理货员','称完蔬菜别急着上楼，东边干货铺还有海苔碎。'],['cold','水产店员','虾要先装进保温盒，配菜在东边称。']],
        [['bind','装帧师','散页放在寄存柜，西边书架上有原版折页。'],['bag','寄存员','凭条在一楼失物招领处领取。']],
        [['guide','问讯员','北门对着大屏，南边的客梯能到地下停车场。'],['lost','失物招领员','有本旅行手册散了页，能帮忙去楼下取回来吗？']],
        [['mix','录音师','把到站钟声和海浪声放进不同的音轨，再听听看。'],['sample','器材管理员','三音短促，四音悠长。两种都能在混音台回放。']],
        [['cook','厨师','先去备餐台清洗配菜，我来预热烤箱。'],['meal','取餐员','等焗饭出炉，来这里取餐。']]
      ][l];
      for(const [key,title,text] of hosts){
        const a=plan.bayPoints.find(q=>q.key===key);
        const fixture=plan.objs[a.slot];
        if(fixture.broken)continue;
        for(const side of [1,-1]){
          const chef=key==='cook',kind=chef?'chef':'staff';
          const n=place(a.gx+side*1.2,a.gz,half*a.front+side*a.front*.5,kind,title,text,kind);
          if(n){n.post.fixture=fixture;break;}
        }
      }
      // Place people from the same local frame as each shop. Narrow
      // counter aisles use precise body clearance, not rounded grid centres.
      if(l>=2)for(let i=0;i<6;i++){
        const {s,x,z,style:[name,,color]}=newBayShops.store(l-2,i);
        const chef=l===4&&i>=2&&i<=4,kind=chef?'chef':'staff';
        const title=[['花艺师','咖啡师','书报店员','烘焙师','便利店员','药师'],
          ['录音师','唱片店员','数码顾问','设计师','放映员','讲解员'],
          ['甜品师','茶艺师','厨师','面点师','厨师','果汁店员']][l-2][i];
        const greeting=[['今天的花束可以去店后自提。','手冲刚好，取餐请看柜台。','新到的报纸在门边。','刚烤好的面包还热着。','饮料机就在柜台前。','饮水机在店里，请自取。'],
          ['试试把进站钟声录下来。','新唱片可以先试听。','充电宝在柜台前。','样稿都收进抽屉了。','下一场快开了。','想听讲解可以按铃。'],
          ['冰淇淋要趁凉吃。','今天泡的是乌龙。','焗饭出炉会叫号。','面条现点现煮。','蒸笼烫，小心手。','果汁都是现榨的。']][l-2][i];
        const angle=s>0?0:Math.PI;
        for(const u of [0,.86,-.86]){
          const n=place(x-x0-s*3.78,z-y0-s*u,angle,kind,title,greeting,kind,0,true);
          if(!n)continue;
          n.shop=name;n.look.apron=true;
          if(!chef)n.look.shirt='#'+color.toString(16).padStart(6,'0');
          n.look.sig=npcLookKey(n.look);break;
        }
        for(const u of [2.48,-2.48]){
          const n=place(x-x0-s*.88,z-y0-s*u,Math.sign(u)*s*half,'shopper',
            l===4?'食客':'顾客',l===4?'吃完要把餐具送到店后。':'我在逛'+name+'。','shopper',s*2,true);
          if(!n)continue;
          n.shop=name;break;
        }
      }
      if(l<2)for(const [x,title,txt] of [[602.86,l?'书市店员':'蔬果店员',l?'旅行手册在靠南的书架。':'称重台在对面。'],
        [636.06,l?'文创店员':'饭团店员',l?'这一排有新到的折页。':'午饭时间可以到三楼坐坐。']]){
        place(x-x0,216-y0,half,'staff',title,txt,'staff');
      }
      if(l<2)place(604.5-x0,220.5-y0,0,'shopper',l?'读者':'顾客',
        l?'我在找一本旧版的旅行手册。':'刚买的菜可以带去三楼加工。','shopper',5);
      return;
    }
    // 采用现有坐下、受惊起身、返回和座椅损毁动作。入口是长椅正前方
    // 或餐椅背后的空地，寻路的终点始终在家具之外。
    function sit(o,x,z,side,kind,title,text,assigned=false){
      const table=o.kind==='diningtable',ang=side*half;
      const landing=table?z-side*.893:z+side*.962;
      const n=place(x,landing,ang,kind,title,text,table?'shopper':'passenger',0,assigned);
      if(!n)return;
      seatGuest(n,{seed:o.seed,obj:o,wreckKey:o.wreckKey,dining:table,x:(x0+x)*TILE,y:(y0+z)*TILE});
      return n;
    }
    function seatGuest(n,seat){
      const table=seat.dining||seat.sip;
      seat.publicSeat=true;
      const home={x:n.x,y:n.y,ang:n.ang};
      Object.assign(n.post,{office:true,seat,home,docked:true,type:'sit',task:'rest'});
      if(table)n.post.clock=(seat.seed??n.seed)%97*.11;
      Object.assign(n.look,{phone:!table,hat:null,hatKind:null});
      if(seat.sip){
        n.look.officeCup=true;
        n.cup=true;
      }
      n.look.sig=npcLookKey(n.look);
      n.x=seat.x;n.y=seat.y;n.seatMix=1;
    }
    const info=plan.objs.find(o=>!o.broken&&o.x===x0+22&&o.y===y0+20&&o.w===5);
    const infoHost=info?place(24.5,21.5,-half,'staff',['旅客服务员','家居顾问','餐厅领位员'][l],
      [()=> '南门出去就是客轮。'+RailGuide.marina(),'亲子阅读区在西边，东边可以体验新产品。','两边靠窗的桌子都能看到海，您想坐哪边？'][l],'host'):null;
    if(infoHost?.post)infoHost.post.fixture=info;
    if(!l){
      let row=0;
      for(const o of plan.objs){
        if(o.marinaService!=='wait')continue;
        const indices=[[-1,1],[2],[-1],[1],[-2,1],[0],[-1],[2]][row++]||[];
        if(o.broken)continue;
        for(const index of indices){
          const kind=choose(['commuter','tourist','walker','elder'],random);
          sit(o,o.x-x0+o.w*.5+index*.756,o.y-y0+.462,-1,kind,'候船旅客',
            choose(['南门那边能看见船靠岸。','我从机场快线下来，坐电梯到一楼就到了。','航线图在售票柜台上方。'],random));
        }
      }
      place(48.5,28.5,half,'tourist','候船旅客','我想等下一班去外海的船。','passenger');
      place(50.5,26.5,half,'commuter','换乘旅客','这回想坐个靠窗的位置。','passenger');
    }else if(l===1){
      place(3.5,17.5,-half,'shopper','读者','这边书架上有本潮湾旅行手册。','shopper');
      place(62.5,17.5,-half,'commuter','体验顾客','这台电脑能试用，先看看它的屏幕。','shopper');
    }else{
      let groups=0;
      for(const o of plan.objs){
        if(o.kind!=='diningtable'||o.broken||o.w!==2||o.h!==2)continue;
        const x=o.x-x0+1,z=o.y-y0+1;
        if(z!==17&&z!==22)continue;
        if((x<8||x>65)!==(z===17))continue;
        // mealTable 的两套餐具沿对角线相对，椅背在桌外。
        const reach=Math.min(1.91,o.w-.124)*.214;
        for(const s of [-1,1])sit(o,x+s*reach,z+s*.607,-s,
          s===1?'shopper':'tourist','用餐客人',groups%2?RailGuide.marina:'坐窗边正好可以看船进港。');
        groups++;
      }
      place(45.5,4.5,Math.PI,'tourist','转机旅客','前面三台导乘机能查各个方向的列车。','passenger');
    }
    // 值班点在收银设施背后，保留顾客一侧的互动位置和店铺正门。
    for(const [i,s] of plan.atrium.stores.entries()){
      if(l!==2&&i%2!==0)continue;
      const obj=plan.objs.find(o=>o.x===x0+s.x&&o.y===y0+s.y&&o.store===s.name);
      if(!obj||obj.broken)continue;
      const chef=l===2&&i%2===1;
      place(s.x+.5,s.y+.5-s.iy,s.iy*half,chef?'chef':'staff',chef?'厨师':'店员',
        chef?'欢迎来'+s.name+'，刚出锅的请趁热吃。':'欢迎光临'+s.name+'。',chef?'chef':'staff');
    }
    place(43.5,11.5,0,'shopper',l===2?'食客':'顾客',l===2?'我在找靠窗的餐厅。':'拐过中庭还有一排店。','shopper',5);
    place(62.5,12.5,Math.PI,'tourist','游客','沿内街走回中庭，就能看到换乘指引。','passenger',-4);
    place(17.5,27.5,0,'walker','访客','我和朋友约在中庭见面。','walker',5);
  }
  function stockFloor(b,level,plan,key){
    const free=MAP[0].free, seed=npcHash32(key), random=npcRng(seed);
    if(plan.airport||b.airport)return stockTerminal(plan,random);
    const program=b.floors[level].program;
    const home=b.kind==='house' || ['house','apartment','hotel','residence'].includes(program);
    const shop=b.complex || ['market','shop','retail','cafe','restaurant','food'].includes(program);
    const roof=program==='roof';
    // 先登记本层设备的真实碰撞，再从与入口连通的地面里选位置。
    CITYACT.listIndoor(plan);
    if(plan.skyline||plan.planningHall||plan.policeStation||plan.tvTower||plan.hospital||plan.museum||plan.musicHall||plan.stadium&&plan.program==='pitch'||plan.wanxinli)return stockConcourse(plan,random,[],[]);
    const entries=[plan.elevator?.approach,plan.stairs?.approach,plan.spawn].filter(Boolean);
    const gap=p=>Math.min(cellDistance(p,rat.x/TILE,rat.y/TILE),
      ...entries.map(e=>cellDistance(p,e.x/TILE,e.y/TILE)));
    const counters=plan.atrium?.stores||[];
    const places=free.filter(p=>gap(p)>.9 &&
      (!plan.newBay||newBayRoads.customers(level,p.x+.5,p.y+.5)) &&
      (!plan.marina||Math.abs(p.x+.5-TIDE_MARINA_FORM.axis)>2.65) &&
      !counters.some(s=>p.x===plan.x0+s.x+s.ix && p.y===plan.y0+s.y+s.iy) &&
      !CONTACT3.blocked((p.x+.5)*TILE,(p.y+.5)*TILE,11,0,1.65));
    for(let i=places.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [places[i],places[j]]=[places[j],places[i]];
    }
    const occupied=[];
    // The same physical counters drive the departure display, conversation,
    // and staff. Keep their north faces and the through aisle clear.
    for(const desk of plan.ferryDesks||[]){
      const p={x:plan.x0+Math.floor(desk.staffX),y:plan.y0+Math.floor(desk.staffZ)};
      const actor=person('staff',p,random),ticket=desk.kind==='ticket';
      occupied.push(p,{x:plan.x0+Math.floor(desk.x),y:plan.y0+Math.floor(desk.z)-1});
      actor.kindName=ticket?'客轮售票员':'码头检票员';
      actor.name=actor.name.slice(0,1)+actor.kindName;
      actor.floorRole=['staff',actor.kindName,...ticket?
        ['去外海的船停在南门外面。',RailGuide.marina]:
        ['沿金色地线走到南门，再上木栈桥。','等跳板放下再走，船还会再来。']];
      actor.dailyRole='host';actor.ang=-Math.PI/2;actor.carries=false;
      actor.post={type:'vendor',x:actor.x,y:actor.y,ang:actor.ang,clock:0,duration:8};
      actor.ferryDesk=desk.kind;
      workClothes(actor,'lobby',true);
      Object.assign(actor.look,{shirt:ticket?'#214662':'#16696a',accent:'#ecc27b',phone:false});
      actor.look.sig=npcLookKey(actor.look);
    }
    const concourse=plan.marina&&level<3;
    if(plan.stadium||plan.jinghuParking){
      stockConcourse(plan,random,places,occupied);
      const count=plan.stadium?[0,21,10,30,0][level]:level===3?0:4;
      let visiting=0;
      for(const q of places){
        if(visiting>=count)break;
        // 队务、裁判和队医区只安排岗位，不拿球员出口或更衣柜前的空格刷散客。
        if(plan.stadium){
          const x=q.x+.5,z=q.y+.5,{west,east,north,south,cross,transfer}=JinghuForm.concourse;
          if(level===1&&Math.abs(x-JinghuForm.squadDoor.x)<2.1&&z>442.34)continue;
          if(plan.teamRooms&&(x<west+1||Math.abs(x-east)<1||Math.abs(x-transfer)<1||
            Math.abs(z-cross)<1||Math.abs(z-north)<1||Math.abs(z-south)<1||
            x>transfer&&z>451.4||JinghuForm.gates.some(g=>g.lobby.some(([a,b])=>Math.hypot(x-a,z-b)<1.2))))continue;
        }
        if(gap(q)<1.6||occupied.some(o=>cellDistance(o,q.x+.5,q.y+.5)<1.46))continue;
        const visitor=person(plan.stadium&&plan.program==='gym'?'jogger':random()>.4?'shopper':'walker',q,random);
        visitor.dutyHours=jinghuAudience.shift(plan,visitor,false,visiting);
        occupied.push(q);visiting++;
      }
      return;
    }
    if(concourse||plan.newBay&&level<5)stockConcourse(plan,random,places,occupied);
    function take(distance){
      const p=places.find(q=>gap(q)>=Math.min(distance,1.55) &&
        cellDistance(q,rat.x/TILE,rat.y/TILE)>=distance &&
        G.cats.every(c=>c.dead || cellDistance(q,c.x/TILE,c.y/TILE)>1.6) &&
        occupied.every(o=>cellDistance(q,o.x+.5,o.y+.5)>1.6));
      if(p) occupied.push(p);
      return p;
    }
    let p;
    if(plan.work){
      const {type,sector}=plan.work;
      const role=(type==='desks' && staffBySector[sector])||hosts[type]||hosts.desks;
      OFFICE3.stock(plan,b,places,role,workClothes);
      return;
    }
    if(b.floorCount>=12){
      const role=hosts[program]||hosts.desks;
      p=take(2.5)||take(1.55)||take(.9);
      if(p){
        const host=person(role[0],p,random);
        host.floorRole=role;
        host.kindName=role[1];
        host.ang=Math.atan2(plan.spawn.y-host.y,plan.spawn.x-host.x);
        host.post={type:program==='lobby'?'vendor':'work',x:host.x,y:host.y,ang:host.ang,clock:0,duration:8};
      }
    }
    // 紧凑房间也先给住户或当班人员留位置，再摆散落道具。候选点已排除入口、井道和实体碰撞。
    p=take(4.5)||take(2.5)||take(1.55)||take(.9);
    let firstVisitor=0;
    if(p && !roof && !plan.newBay && (home || free.length>=60)){
      const owner=makeOwner((p.x+.5)*TILE,(p.y+.5)*TILE,seed,b);
      owner.name=home ? (program==='hotel'?'住客':'住户') : (shop?'店主':'值班员');
      owner.houseLabel=b.name+' '+(plan.newBay?plan.label:(level+1)+' 层');
      G.owners.push(owner); G.owner=owner;
    }else if(p&&!plan.newBay){
      person(DAILY3.roomKind(program,0,['staff']),p,random);
      firstVisitor=1;
    }
    const lowCeiling=!roof && !concourse && !plan.airport && !plan.marina &&
      plan.ceilY!=null && (plan.ceilY-plan.floorY)<=3.3;
    const choices=home ? ['slipper','yarn','clock','toy'] : shop ?
      ['pot',lowCeiling?'bell':'can','bucket','box'] : roof ? ['pfan','boots','box'] :
      ['fan','box',lowCeiling?'bell':'clock','lamp2'];
    const ids=plan.newBay?[]:[seed%2?'box':'can',choose(choices,random),'toy'];
    for(const id of new Set(ids.slice(0,free.length>=66?3:2))){
      p=take(1.6);
      if(p){
        const obj=Equipment.place(id,p);
        if(id==='bell' && plan.ceilY!=null) obj.ceilH=plan.ceilY-plan.floorY;
      }
    }
    const kinds=home?['elder','kid']:shop?['chef','shopper','staff']:['staff','guard','commuter'];
    const count=plan.newBay?3:concourse?2:b.complex?Math.min(9,2+Math.floor(free.length/16)):
      home?(free.length>88?1:0):Math.min(4,1+Math.floor(free.length/65));
    for(let n=0;n<count;n++){
      p=take(3);
      if(p){
        person(DAILY3.roomKind(program,n+firstVisitor,kinds),p,random);
      }
    }
  }
  function stockRoom(b,level,plan,key,preview=false){
    if(preview)stockConcourse(plan,npcRng(npcHash32(key)),[],[]);
    else{
      Equipment.remotes(plan.objs);
      stockFloor(b,level,plan,key);
    }
    // 帆影汇的乘客、船员与 T1 固定岗位不能被普通商铺排班替换。
    if(plan.marina&&level<3){
      const duty=[],posts=[];
      for(let i=G.npcs.length-1;i>=0;i--){
        const n=G.npcs[i];
        if(!n.post)continue;
        if(n.post.seat||n.dailyRole==='passenger'||n.dailyRole==='host'){
          duty.push(n);G.npcs.splice(i,1);
        }else posts.push([n,n.post,n.dailyRole]);
      }
      DAILY3.register(plan);
      for(const [n,post,role] of posts){n.post=post;n.dailyRole=role;}
      for(const n of duty){DAILY3.assign(n);G.npcs.push(n);}
    }else if(plan.skyline||!plan.work&&!plan.airport)DAILY3.register(plan);
    if(plan.hospital)HospitalAdmissions.register(plan,person);
    if(plan.airport)TIDE_STAFF.inside(plan);
  }
  function reset(){
    placeGrid=null;places=null;
  }
  return {reset,isOld,hasQueue,placeCrew,populate,stockRoom};
})();

// 开局只补近处人行道空位，保留先检查车辆、再按距离尝试两人的顺序。
function seedLocalLife(){
  const roadTiles=[];
  for(const {x,y} of MAP[0].free){
    if(MAP[0].grid[y][x]!=='y'||isRoadCell(x,y)||isBlockedTileStatic(x,y))continue;
    const wx=(x+.5)*TILE,wy=(y+.5)*TILE;
    const d=Math.hypot(wx-rat.x,wy-rat.y)/TILE;
    if(d<5||d>9.5||CL3.anyCarNear(x+.5,y+.5,2))continue;
    roadTiles.push({x,y,wx,wy,d});
  }
  roadTiles.sort((a,b)=>a.d-b.d);
  let added=0;
  for(const t of roadTiles){
    if(added>=2||G.npcs.length>=46)break;
    if(G.npcs.some(n=>Math.hypot(n.x-t.wx,n.y-t.wy)<TILE*1.2))continue;
    const n=spawnNPC(added%2?'shopper':'walker',t.x,t.y);
    if(n){n.home={x:t.x,y:t.y};G.npcs.push(n);added++;}
  }
}
