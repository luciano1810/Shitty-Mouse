/* 街区里的角色、物品和楼层。沿用老城的 NPC、猫、屋主和道具状态机；
   街区只负责摆放和休眠。坐标从规划格转为游戏像素只在生成时做一次。 */
'use strict';
const CITYPLAY = (function(){
  const SIDE = 18, WAKE = 48, SLEEP = 66;
  const publicLife = {
    residential: [['elder','walker','kid','courier'], ['yarn','toy','slipper','boots']],
    commercial:  [['shopper','chef','courier','staff'], ['pot','box','pfan','can']],
    civic:       [['jogger','tourist','kid','elder'], ['toy','pfan','boots','yarn']],
    industrial:  [['guard','courier','staff','walker'], ['bucket','box','boots','fan']],
    waterfront:  [['tourist','courier','drunk','walker'], ['bucket','pot','box','pfan']],
    downtown:    [['commuter','shopper','staff','jogger'], ['box','pfan','fan','can']]
  };
  const districts = new Map(), awake = new Set(), rooms = new Map();
  let templates, outdoor, currentFloor, lastX, lastZ;
  const arrays = ['npcs','cats','items','owners','cars','foods','poops','fires','debris',
                  'scorch','blasts','parts','texts','rings'];
  const local = arrays.concat(['owner','wokeHouse','lampOn','lampGlow','fireGlow','wallHp']);
  const cellDistance = (p,x,z) => Math.hypot(p.x+.5-x,p.y+.5-z);
  const choose = (list,random) => list[Math.floor(random()*list.length)];

  function rememberItems(){
    if (!templates) templates = new Map(G.items.map(it=>[it.id,{...it}]));
  }
  function placeItem(id,p){
    const it = templates.get(id);
    if (!it) return;
    const obj = {...it, city:true, x:(p.x+.5)*TILE, y:(p.y+.5)*TILE,
      tx:p.x, ty:p.y, floor:0, cd:0, flash:0, state:0 };
    G.items.push(obj);
    return obj;
  }
  function person(kind,p,random){
    const n = spawnNPC(kind,p.x,p.y,{seed:Math.floor(random()*4294967296)});
    n.cityHome = p;
    G.npcs.push(n);
    return n;
  }
  function isOld(x,z){
    return x>=0 && z>=0 && x<CITY3D.LEGACY.w && z<CITY3D.LEGACY.h;
  }

  // Use the same access points as the actual street furniture. The clickable
  // point is on the pavement, the highlight sits on the model itself.
  const services={
    bench:['歇脚','恢复体力，缓解疲劳','rest'],
    cafeTable:['喝杯咖啡','恢复体力，冲刺准备就绪','coffee'],
    hydrant:['拧开消防栓','冲洗附近的地面','hydrant'],
    phoneBooth:['拨响电话','电话铃能把猫引过来','phone'],
    bikeRack:['拨车铃','响铃引开猫，当心整排车倒下','bike'],
    parkingMeter:['敲停车咪表','叮当声会惊动路人','cone'],
    playground:['钻进滑梯','在滑梯下藏一会儿','hide'],
    trafficCone:['敲交通锥','吓跑附近的行人','cone'],
    sculpture:['躲到雕塑后','暂时避开追赶','hide'],
    wayfinding:['查导览图','打开全城地图','route'],
    taxiStand:['看乘车指引','打开全城地图','route'],
    busStop:['看换乘指引','打开全城地图','route']
  };
  const anchors=new Map(), reserved=new Set(), cooldown=new Map();
  function reserve(x,z){
    reserved.add(Math.floor(x)+','+Math.floor(z));
  }
  function register(){
    anchors.clear(); reserved.clear();
    if(typeof CP3!=='undefined'){
      for(const it of CP3._debug.items){
        reserve(it.x,it.z);
        for(const cell of (it.cells||[])) reserve(cell%CITY3D.COLS,Math.floor(cell/CITY3D.COLS));
      }
      for(const a of CP3.interactables()){
        const def=services[a.type];
        if(!def) continue;
        const key=Math.floor(a.x/10)+','+Math.floor(a.z/10);
        if(!anchors.has(key)) anchors.set(key,[]);
        anchors.get(key).push({kind:'street',ref:a,label:def[0],hint:def[1],x:a.wx,y:a.wz,r:a.radius*TILE});
      }
    }
    if(typeof CITYACT!=='undefined'){
      for(const t of CITYACT.listOutdoor()) reserve(t.x/TILE,t.y/TILE);
    }
  }
  function nearby(){
    const x=Math.floor(rat.x/TILE/10), z=Math.floor(rat.y/TILE/10), out=[];
    for(let i=x-1;i<=x+1;i++) for(let j=z-1;j<=z+1;j++){
      const list=anchors.get(i+','+j);
      if(list) for(const t of list){
        if(t.ref.destroyed || dist(t.x,t.y,rat.x,rat.y)>7*TILE || cooldown.get(t.ref.id)>G.t) continue;
        out.push(t);
      }
    }
    return out;
  }
  // 行人也会看真实的路牌、车站和雕塑。只查相邻街区，绕开已损坏的设施。
  function landmark(n,range,preferred,action){
    if(G.inBuilding)return null;
    const x=Math.floor(n.x/(10*TILE)),z=Math.floor(n.y/(10*TILE));
    const tourist=n.kind==='tourist';
    let best=null;
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const list=anchors.get(i+','+j);
      if(!list)continue;
      for(const a of list){
        if(a.ref.destroyed || a.ref.broken || a.ref.id===n.lastStop)continue;
        const landmark=a.ref.type;
        if(preferred ? !preferred.includes(landmark) : tourist ? !['sculpture','wayfinding','cafeTable'].includes(landmark):
          !['busStop','taxiStand','wayfinding','phoneBooth'].includes(landmark))continue;
        const gap=Math.hypot(a.x-n.x,a.y-n.y);
        if(gap<68 || gap>range)continue;
        best={x:a.x,y:a.y,id:a.ref.id,ref:a.ref,action:action||(tourist?'photo':'survey')};
        range=gap;
      }
    }
    return best;
  }
  function use(t){
    const a=t.ref;
    if(a.destroyed || G.inBuilding || BAYRAIL.active() || cooldown.get(a.id)>G.t) return false;
    const kind=services[a.type][2];
    if(kind==='bike')Commute.ringRack(a);
    cooldown.set(a.id,G.t+(kind==='route'?2:12));
    let msg;
    if(kind==='route'){
      CITYUI.openMap();
      return true;
    }else if(kind==='rest' || kind==='coffee'){
      rat.stamina=Math.min(CFG.staminaMax,rat.stamina+CFG.staminaMax*.6);
      rat.tired=Math.max(0,rat.tired-.42);
      if(kind==='coffee') rat.dashCd=0;
      msg=kind==='coffee'?'咖啡提神 · 可以冲刺':'歇了会儿 · 恢复体力';
    }else if(kind==='hide'){
      rat.hidden=Math.max(rat.hidden,4);
      msg='藏好了 · 暂时安全';
    }else if(kind==='hydrant'){
      const pt={x:a.wx/TILE,z:a.wz/TILE,base:0,scope:'street'};
      if(typeof CITYDAMAGE!=='undefined'){
        CITYDAMAGE.addGeyser(pt,true,15);
        CITYDAMAGE.addWetZone(pt,6.0,22);
      }
      if(typeof TideWorldSystems!=='undefined')TideWorldSystems.onWetSpread(pt.x,pt.z,0,6.0,'street',true);
      G.washT=Math.max(G.washT||0,8);
      if(typeof bookIncident==='function')bookIncident('hydrantFlood',1800,null,{at:pt});
      msg='消防栓爆喷！路面水滑且冲飞追兵！';
    }else if(kind==='phone'){
      if(typeof TideWorldSystems!=='undefined')TideWorldSystems.addAttract(a.wx/TILE,a.wz/TILE,'street','phone',18,12,'电话亭铃声大作');
      act({type:kind,px:a.wx,py:a.wz});
      msg='叮铃铃——吸引附近路人与猫走来！';
    }else if(kind==='cone' || kind==='bike'){
      const pt={x:a.wx/TILE,z:a.wz/TILE,base:0,scope:'street'};
      if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.addFallenObstacle(pt,true,{r:kind==='bike'?1.55:1.15,heavy:false,life:120});
      if(typeof TideWorldSystems!=='undefined')TideWorldSystems.spawnLoose(kind==='bike'?'can':'cone',pt.x,0,pt.z,'street',1,3.2);
      act({type:kind,px:a.wx,py:a.wz});
      msg=kind==='bike'?'整排单车哗啦倒下挡住通道！':'路锥踢飞挡在路边！';
    }else{
      act({type:kind,px:a.wx,py:a.wz});

    }
    if(msg)addText(a.wx,a.wz-22,msg,'#9ee3d5',13);
    ring(a.wx,a.wz,kind==='hydrant'?'#8cdcff':'#ffda87',8,kind==='hydrant'?145:52,.5);
    sfx.click();
    questTick('cityact',1);
    return true;
  }

  function spawnableCell(x,z){
    // 机场铺面同样标成了 c，但只接纳独立布置的地勤、安保和设备。
    if (CITY3D.site.airfield(x+.5,z+.5) || CITY3D.railMarginAt(x,z) || CITY3D.stationApproachAt(x,z))return false;
    const ch = x<0 || z<0 ? CITY3D.fringe.cell(x,z) : MAP[0].grid[z]?.[x];
    return 'yzcga'.includes(ch);
  }
  // 连续的可走地面，避开行车道、桥墩、车站出入口和建筑门前的通道。
  function streetSpot(x,z){
    if(typeof newBayRoads!=='undefined'&&newBayRoads.site(x+.5,z+.5))return false;
    // 工地有自己的班组和物料点，不能在车辆、梯井或进场通道上随机摆摊。
    if(CITY3D.worksite?.contains(x,z,1) || CITY3D.worksite?.access(x,z) || CITY3D.site.designed(x,z))return false;
    if (isOld(x,z) || reserved.has(x+','+z) || !spawnableCell(x,z)) return false;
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
  let placeGrid=null, placeCount=-1;
  function placeAnchorsFor(i,j){
    if(typeof CL3==='undefined' || !CL3.placeAnchors) return null;
    const all=CL3.placeAnchors();
    if(!all.length) return null;
    if(!placeGrid || placeCount!==all.length){
      placeGrid=new Map(); placeCount=all.length;
      for(const a of all){
        if(isOld(a.x,a.z) || CITY3D.site.airfield(a.x,a.z)) continue;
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
  function placeCrew(group){
    const list=placeAnchorsFor(group.i,group.j);
    if(!list || !list.length) return 0;
    const seenFiller=Object.create(null);
    let added=0;
    for(const a of list){
      if(added>=6) break;
      const fkey=a.fillerId || a.stop?.id || a.id;
      const cap=anchorFillerCap[a.type] || 2;
      if((seenFiller[fkey]||0)>=cap) continue;
      const px=a.x*TILE, py=a.z*TILE;
      if(group.npcs.some(o=>Math.hypot(o.x-px,o.y-py)<.85*TILE) ||
         G.npcs.some(o=>Math.hypot(o.x-px,o.y-py)<.85*TILE)) continue;
      if(a.pose!=='sit' && !npcPassable(px,py,11)) continue;
      const rnd=npcRng(npcHash32('anchor|'+a.id+'|'+(a.identity||'')));
      const type=anchorRoles[a.identity] || (NPC_KINDS[a.identity]?a.identity:'walker');
      const n=person(type,{x:Math.floor(a.x),y:Math.floor(a.z)},rnd);
      n.anchorId=a.id;
      n.dailyRole=a.postType==='vendor'?'staff':(DAILY3.identities[a.identity]||type);
      n.x=px; n.y=py; n.ang=Math.PI/2-(a.yaw||0);
      const loop=a.loop;
      const points=loop?.pts.map(q=>({x:q.x*TILE,y:q.z*TILE}));
      const pace=a.postType==='play'?1.95:(a.postType==='carry'?0.82:0.92);
      const benchKey=a.bench?'bench:'+a.bench.x.toFixed(3)+':'+a.bench.z.toFixed(3):null;
      const benchGone=!!benchKey && typeof CITYDAMAGE!=='undefined' && !!CITYDAMAGE.destroyed?.(benchKey);
      const stopKey=a.stop?'busstop:'+a.stop.x.toFixed(3)+':'+a.stop.z.toFixed(3):null;
      const stopGone=!!stopKey && typeof CITYDAMAGE!=='undefined' && !!CITYDAMAGE.destroyed?.(stopKey);
      if((a.pose==='sit' && benchGone) || stopGone){
        n.post=null; n.seatMix=0;
      }else{
        n.post={type:a.postType,x:px,y:py,ang:n.ang,group:fkey,points,
          index:points&&points.length>1?1:0,duration:6+n.seed%7,clock:(n.seed%23)*.21,
          phone:!!a.phone,pace:pace*TILE,benchKey,stopKey};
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
    if(CITY3D.site&&typeof newBayRoads!=='undefined'){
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
    }
    TIDE_STAFF.outside(group,SIDE);
    const anchored=placeCrew(group);
    if(!spots.length) return group;
    const zone = CITY3D.districtAt(spots[0].x,spots[0].y);
    const [people,props] = publicLife[zone && zone.kind] || publicLife.residential;
    const used = new Set();
    const give = id => {
      if(!spots.length || used.has(id)) return;
      used.add(id);
      const it = placeItem(id,spots.shift());
      if(it) group.items.push(it);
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
  // 与街区休眠分开保存离班人员。只在视野外进出场，保留外观、互动和物品状态。
  const offDuty=new Set();
  let streetMinute=-1;
  function streetHours(){
    const m=DAILY3.minute();
    if(m===streetMinute)return;
    streetMinute=m;
    const away=n=>(n.routine.id==='home' && n.post?.type!=='queue') || n.kind==='kid' && n.routine.id==='study' ||
      n.siteWorker && n.routine.id==='standby' && n.post?.type==='carry';
    const hidden=n=>{
      const d=Math.hypot(n.x-rat.x,n.y-rat.y)/TILE;
      return d>9 && (d>160 || !CL3.inView(n.x/TILE,n.y/TILE,CITY3D.walkHeightAt?.(n.x/TILE,n.y/TILE)||0));
    };
    for(const n of offDuty){
      DAILY3.assign(n);
      if(!away(n) && hidden(n)){offDuty.delete(n);G.npcs.push(n);}
    }
    for(let i=G.npcs.length-1;i>=0;i--){
      const n=G.npcs[i];
      if(n.airportStaff||n.fromCrowd||n.ebikeTemp||n.eventTemp||n.state!=='walk'||n.dead||n.meeting||n.onFire||n.burning||n.launched||n.alarm||n.fear>0)continue;
      DAILY3.assign(n);
      if(away(n) && hidden(n)){offDuty.add(n);G.npcs.splice(i,1);}
    }
  }
  function retire(group){
    for(const n of group.npcs)offDuty.delete(n);
    for(const key of ['npcs','items']){
      for(const obj of group[key]){
        const i=G[key].indexOf(obj);
        if(i>=0) G[key].splice(i,1);
      }
    }
    awake.delete(group);
  }
  function update(){
    if(G.floor!==0 || G.inBuilding || G.inPipe || rat.bayTunnel || BAYRAIL.height() < -2) return;
    const x=rat.x/TILE, z=rat.y/TILE;
    if(Math.hypot(x-lastX,z-lastZ)<3){streetHours();return;}
    lastX=x; lastZ=z;
    rememberItems();
    for(const g of awake){
      if(Math.hypot((g.i+.5)*SIDE-x,(g.j+.5)*SIDE-z)<SLEEP) continue;
      // A chase can leave its home block. Don't disappear in front of the player.
      if(g.npcs.some(a=>{
        const ax=a.x/TILE,az=a.y/TILE,d=Math.hypot(ax-x,az-z);
        return d<WAKE || (d<160 && CL3.inView(ax,az,CITY3D.walkHeightAt?.(ax,az)||0));
      })) continue;
      retire(g);
    }
    const strict=typeof Tide!=='undefined'&&!!Tide.strictVerify;
    let built=0,pending=false;
    const toBuild=[];
    for(let i=Math.floor((x-WAKE)/SIDE);i<=Math.floor((x+WAKE)/SIDE);i++){
      for(let j=Math.floor((z-WAKE)/SIDE);j<=Math.floor((z+WAKE)/SIDE);j++){
        const d=Math.hypot((i+.5)*SIDE-x,(j+.5)*SIDE-z);
        if(d>WAKE) continue;
        if(isOld(i*SIDE,j*SIDE) && isOld((i+1)*SIDE-1,(j+1)*SIDE-1)) continue;
        const key=i+','+j;
        let g=districts.get(key);
        if(!g){
          toBuild.push({i,j,key,d});
        } else if(!awake.has(g)){
          for(const k of ['npcs','items']) G[k].push(...g[k].filter(o=>!o.broken&&!o.prankVisitor));
          awake.add(g);
        }
      }
    }
    if(toBuild.length){
      if(!strict)toBuild.sort((a,b)=>a.d-b.d);
      for(const c of toBuild){
        if(!strict && built>=1){pending=true;break;}
        const g=populate(c.i,c.j,x,z);
        districts.set(c.key,g);
        awake.add(g);
        built++;
      }
    }
    if(pending){lastX=-1e9;lastZ=-1e9;}
    streetMinute=-1;streetHours();
  }

  // The city uses MAP[0] for every interior. Switch the *whole* spatial state
  // with the grid so a spill, search or pursuer never crosses a concrete floor.
  function capture(){
    const saved={};
    for(const key of local) saved[key]=G[key];
    for(const p of saved.poops)Stains.park(p);
    return saved;
  }
  function restore(saved){
    Object.assign(G,saved);
    for(const p of G.poops)Stains.resume(p);
  }
  function clearTarget(){
    G.nearItem=G.nearStair=G.nearPipe=null;
    rat.hidden=0; rat.trail.length=0;
    if(typeof useTarget!=='undefined') useTarget=null;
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
  function talk(n){
    if(!G.inBuilding || G.inBuilding.riding || !G.npcs.includes(n) || !n.floorRole ||
       n.dead || n.launched || n.burning || n.state==='downed' || n.state==='slip')return false;
    const {plan,building}=CITYGAME.current();
    const [,role,greeting]=n.floorRole;
    const transit=plan.marina&&plan.level<3;
    const replies=plan.airport||transit?n.floorRole.slice(2):[n.post?.reply||greeting];
    if(plan.airport){
      const o=n.terminalDesk;
      if(o?.gate&&!TIDE_STRUCTURE.available(o.gate))replies.splice(0,replies.length,o.gate+' 号机位暂停登机，请留意航班信息。');
      else if(o?.broken)replies.splice(0,replies.length,'这里的设备损坏了，请到问讯处寻求帮助。');
      else if(o?.service==='bagHelp'){
        const trip=TIDE_AIRPORT.state();
        if(trip.checkedBag)replies[0]='您的托运行李在 '+trip.bagGate+' 号转盘，请核对行李牌。';
      }
    }else if(!transit){
      if(plan.work?.type==='lobby'){
        const floor=building.floors.find(f=>f.work?.type==='meeting');
        if(floor)replies.push('会议室在'+(floor.level+1)+'楼。');
      }
      const device=CITYACT.listIndoor(plan)[0];
      if(device)replies.push('这层可以'+device.label+'。');
      const pantry=building.floors.find(f=>f.work?.type==='pantry');
      if(pantry && pantry.level!==plan.level)replies.push('喝咖啡去'+(pantry.level+1)+'楼。');
    }
    const line=replies[(n.asked||0)%replies.length];
    n.asked=(n.asked||0)+1;
    npcLook(n,rat.x,rat.y,.56,1.6);
    n.bubble={txt:line,life:2.6,max:2.6};
    if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,line,'talk');
    UI3.toast((plan.level+1)+'F '+role+'「'+line+'」','info');
    return true;
  }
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
      info:['问讯员','乘电梯或楼梯上二楼值机，行李提取在一楼。','去帆影码头？上二楼，沿紫色 A 线走到机场站。'],
      travel:['交通服务员','机场快线直达帆影码头，可以换乘海湾线。','出租车在一楼接机区，出门就能看到。'],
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
      for(const [index,g] of gates.entries()){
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
      place(18,16,Math.PI,'同行旅客',['从一楼上二楼，就能搭机场快线了。']);
      place(45,11,0,'提取行李的旅客',['刚才的箱子和我的真像，还好看了行李牌。'],null,5);
      place(54,31,Math.PI,'提取行李的旅客',['我的箱子还在二号转盘上呢。'],null,-4);
      place(21,32,half,'换乘旅客',['去海湾新城，先坐轻轨到帆影码头换乘。']);
      place(23,32,Math.PI,'同行旅客',['机场站和二楼出发厅是连通的。']);
    }
  }
  // 两座商业枢纽共用净空检查。工作人员跟着柜台，顾客只走预留通道。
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
      n.kindName=title;n.name=n.name.slice(0,1)+title;
      n.dailyRole=role;n.floorRole=[kind,title,text];n.ang=ang;n.carries=false;
      n.post={type:kind==='staff'||kind==='chef'?'vendor':'queue',x:n.x,y:n.y,
        ang,clock:n.seed%67*.11,duration:8,phone:role==='passenger'};
      if(kind==='staff')workClothes(n,'lobby',true);
      Object.assign(n.look,{hasUmb:false,prop:'none',bag:false,takeaway:false});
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
        if(!a?.object||a.object.broken)continue;
        for(const side of [1,-1]){
          const chef=key==='cook',kind=chef?'chef':'staff';
          const n=place(a.gx+side*1.2,a.gz,half*a.front+side*a.front*.5,kind,title,text,kind);
          if(n){n.post.fixture=a.object;break;}
        }
      }
      // Place people from the same local frame as each shop. Narrow
      // counter aisles use precise body clearance, not rounded grid centres.
      if(l>=2)for(let i=0;i<6;i++){
        const {s,x,z,style:[name,,color]}=BAY_INTERIORS.store(l-2,i);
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
    function sit(o,x,z,side,kind,title,text){
      const table=o.kind==='diningtable',ang=side*half;
      const landing=table?z-side*.893:z+side*.962;
      const n=place(x,landing,ang,kind,title,text,table?'shopper':'passenger');
      if(!n)return;
      const seat={seed:o.seed,obj:o,wreckKey:o.wreckKey,marina:true,dining:table,x:(x0+x)*TILE,y:(y0+z)*TILE};
      const home={x:n.x,y:n.y,ang};
      Object.assign(n.post,{office:true,seat,home,docked:true,type:'sit',task:'rest'});
      if(table)n.post.clock=o.seed%97*.11;
      Object.assign(n.look,{phone:!table,hat:null,hatKind:null});
      n.look.sig=npcLookKey(n.look);
      n.x=seat.x;n.y=seat.y;n.seatMix=1;
    }
    const info=plan.objs.find(o=>!o.broken&&o.x===x0+22&&o.y===y0+20&&o.w===5);
    const infoHost=info?place(24.5,21.5,-half,'staff',['旅客服务员','家居顾问','餐厅领位员'][l],
      ['南门出去就是客轮，往北走可以换地铁和机场快线。','亲子阅读区在西边，东边可以体验新产品。','两边靠窗的桌子都能看到海，您想坐哪边？'][l],'host'):null;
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
          s===1?'shopper':'tourist','用餐客人',groups%2?'吃完可以直接去北翼换乘机场快线。':'坐窗边正好可以看船进港。');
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
        ['去外海的船停在南门外面。','换机场快线请穿过中庭，北边的直梯能到站台。']:
        ['沿金色地线走到南门，再上木栈桥。','等跳板放下再走，船还会再来。']];
      actor.dailyRole='host';actor.ang=-Math.PI/2;actor.carries=false;
      actor.post={type:'vendor',x:actor.x,y:actor.y,ang:actor.ang,clock:0,duration:8};
      actor.ferryDesk=desk.kind;
      workClothes(actor,'lobby',true);
      Object.assign(actor.look,{shirt:ticket?'#214662':'#16696a',accent:'#ecc27b',phone:false});
      actor.look.sig=npcLookKey(actor.look);
    }
    const concourse=plan.marina&&level<3;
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
    const choices=home ? ['slipper','yarn','remote','clock','toy'] : shop ?
      ['pot',lowCeiling?'bell':'can','bucket','box'] : roof ? ['pfan','boots','box'] :
      ['fan','box',lowCeiling?'bell':'clock','lamp2'];
    const ids=plan.newBay?[]:[seed%2?'box':'can',choose(choices,random),'toy'];
    for(const id of new Set(ids.slice(0,free.length>=66?3:2))){
      p=take(1.6);
      if(p){
        const obj=placeItem(id,p);
        if(obj && id==='bell' && plan.ceilY!=null) obj.ceilH=plan.ceilY-plan.floorY;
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
  // 从门外或楼梯先看到这一层，首次踏入时再布置其他角色和道具。
  function previewCats(b,level,plan,makeCats){
    const key=b.id+':'+level;
    if(!rooms.has(key)){
      if(plan.program!=='apartment')return [];
      rooms.set(key,{previewOnly:true,cats:makeCats()});
    }
    return rooms.get(key).cats;
  }
  function enter(b,level,plan){
    rememberItems();
    const fromStreet=!outdoor;
    if(!outdoor) outdoor=capture();
    else rooms.set(currentFloor,capture());
    currentFloor=b.id+':'+level;
    clearTarget();
    const room=rooms.get(currentFloor);
    if(room && !room.previewOnly) restore(room);
    else {
      for(const key of arrays) G[key]=[];
      if(room) G.cats=room.cats;
      if(G.pursuit) CITYCATS.ensureArea();
      Object.assign(G,{owner:null,wokeHouse:null,lampGlow:0,lampOn:false,fireGlow:0,wallHp:{}});
      stockFloor(b,level,plan,currentFloor);
      // Generic registration would replace the T1 roster with retail shifts
      // and discard its posts. The normal NPC tick still drives DAILY3.atPost.
      if(plan.marina&&level<3){
        // Do not send seated passengers and the all-day ferry team through
        // ordinary shop opening hours. Keep DAILY3 shifts for shop staff,
        // chefs and wandering customers, restoring their assigned stations.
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
      }else if(!plan.work&&!plan.airport)DAILY3.register(plan);
      if(plan.airport)TIDE_STAFF.inside(plan);
    }
    if(plan.work)OFFICE3.sync(0,true);
    else DAILY3.syncRoom(true);
    if(fromStreet&&b.complex&&!level)Pranks.enterMall(plan,outdoor);
    rat.inv=Math.max(rat.inv,1);
  }
  function leave(){
    if(!outdoor) return;
    if(G.inBuilding?.building?.complex&&!G.inBuilding.level)Pranks.exitMall(outdoor);
    rooms.set(currentFloor,capture());
    restore(outdoor);
    currentFloor=outdoor=null;
    clearTarget();
    rat.inv=Math.max(rat.inv,1);
    lastX=lastZ=NaN;
  }
  function reset(){
    leave();
    Pranks.reset();
    Stains.reset();
    // reset() rebuilds MAP.ground before CITYGAME.afterReset disposes the meshes.
    // Restore the alias now so buildNPCs and buildSources see the new grid.
    MAP[0]=MAP.ground;
    G.inBuilding=null;
    streetMinute=-1;offDuty.clear();
    generation++; cooldown.clear(); districts.clear(); awake.clear(); rooms.clear();
    placeGrid=null; placeCount=-1;
    templates=null; lastX=lastZ=NaN;
  }

  // Animate the prop and apply the corresponding game action on the same use.
  const treats = {vending:'milk',foodStall:'chili',trash:'cheese',parcel:'cheese',
    coffeeCounter:'glow',drawerUnit:'cheese',vendingIndoor:'milk',newsstand:'glow'};
  function act(rec){
    const type=rec.type, x=rec.px, y=rec.py;
    const choice=rec.variant?.key;
    const effect=rec.variant?.effect;
    if(effect){
      // 声响吸引猫，飞溅和散落物惊动视线内的近邻。仍用原有的追逐、噪声和食物系统。
      const loud=['noise','music','ding'].includes(effect);
      const radius=loud?174:115;
      for(const n of G.npcs){
        if(!n.dead&&dist(n.x,n.y,x,y)<radius&&lineOfSight(x,y,n.x,n.y))npcStartle(n,1);
      }
      if(loud){
        for(const c of G.cats){
          if(c.dead||c.floor!==0||c.stun>0||dist(c.x,c.y,x,y)>=520)continue;
          lureCat(c,x,y,4);
        }
      }
      if(!['fish','milk','cheese','glow','rice','coffee','chili'].includes(effect)){
        addNoise(loud?27:effect==='dust'?19:14,x,y);
        return;
      }
    }
    if (['cone','barrier','trash','plantPot'].includes(type)) PURSUIT.record('cleanup');
    if(choice==='umbrella'){
      rat.hidden=Math.max(rat.hidden,4.5);
      G.quietT=Math.max(G.quietT,8);
    }else if(treats[type]||effect){
      const meal=effect||{soda:'milk',snack:'cheese',coffee:'glow',pancake:'cheese',seafood:'milk'}[choice]||treats[type];
      const a=Math.atan2(rat.y-y,rat.x-x);
      let px=rat.x,py=rat.y;
      for(const angle of [a,a+.8,a-.8,a+1.6,a-1.6]){
        const u=x+Math.cos(angle)*33,v=y+Math.sin(angle)*33;
        if(!isBlockedAt(u,v,11) && lineOfSight(rat.x,rat.y,u,v) && dist(u,v,rat.x,rat.y)>20){
          px=u;py=v;break;
        }
      }
      G.foods.push({x:px,y:py,type:meal,floor:0,born:0,pop:0,seed:Math.random()*TAU});
      addNoise(type==='trash'?16:7,x,y);
    } else if(['hydrant','fireCabinet','waterDispenser'].includes(type)){
      G.washT=Math.max(G.washT,7);
      for(let i=G.poops.length-1;i>=0;i--){
        const p=G.poops[i];
        if(p.floor===0 && dist(p.x,p.y,x,y)<150) G.poops.splice(i,1);
      }
    } else if(['piano','phone','deskBell','doorButton','bike','elevatorButton'].includes(type)){
      for(const c of G.cats){
        if(c.floor!==0 || c.stun>0 || dist(c.x,c.y,x,y)>520) continue;
        if(!c.dead)lureCat(c,x,y,4);
      }
      addNoise(type==='piano'?28:15,x,y);
    } else if(['cone','barrier','manhole','plantPot','mailbox'].includes(type)){
      addNoise(22,x,y);
      for(const n of G.npcs){
        if(!n.dead && dist(n.x,n.y,x,y)<135 && lineOfSight(x,y,n.x,n.y)) npcStartle(n,1);
      }
    } else if(type==='powerBank'){
      rat.dashCd=0;
      rat.stamina=CFG.staminaMax;
    } else {
      G.quietT=Math.max(G.quietT,5);
    }
  }

  const streetActors=()=>outdoor || G;
  // 全城所有室外行人与场所角色均统一直接生成为 G.npcs（不再保留 CL3 视觉替身转正路径）。
  function detach(p){
    if(!p?.actor) return;
    const list=streetActors().npcs;
    const ix=list.indexOf(p.actor);
    if(ix>=0)list.splice(ix,1);
    p.actor=null;
    p.umbrella=undefined;p.lying=false;
  }
  function pedestrian(){ return false; }

  // The polyline traffic renderer already has the exact wheelbase, bearing and
  // deck height. Use them for contact, keeping one copy of each visible car.
  let generation=0;
  function vehicleBody(car,mesh){
    const ux=Math.sin(car.yaw),uy=Math.cos(car.yaw);
    const body=car.effect || {generation,kind:car.type,claimAsset:car.claimAsset,slipCount:0};
    return Object.assign(body,{x:car.x*TILE,y:car.z*TILE,w:mesh.len*car.scale*TILE,h:mesh.wid*car.scale*TILE,
      deckY:car.y,yaw:car.yaw,dir:(Math.round(Math.atan2(uy,ux)*2/Math.PI)+4)%4,
      speed:car.speed*TILE,vx:ux*car.speed*TILE,vy:uy*car.speed*TILE});
  }
  function crashTraffic(car,mesh,fromRat,cause='impact'){
    if(!car.active || G.pursuit && !fromRat)return false;
    if(car.effect?.crashed){
      if(!car.effect.exploded && (cause==='car'||cause==='boom'||cause==='fire')){
        car.effect.ratCrash=!!(fromRat || car.effect.ratCrash);
        crashCar(car.effect,cause);
        return true;
      }
      return false;
    }
    const body=vehicleBody(car,mesh);
    body.impactSpeed=Math.max(body.impactSpeed||0,car.speed*TILE);
    body.ratCrash=!!(fromRat || body.ratCrash);
    car.effect=body;
    car.speed=0;
    crashCar(body,cause);
    return true;
  }
  // 冲刺撞到行驶中车辆：不再直接秒炸，改为急刹或打滑失控，取决于当前车速。
  function nudgeTraffic(car,mesh,fromRat){
    if(!car.active || !mesh || G.pursuit && !fromRat)return false;
    const body=vehicleBody(car,mesh);
    if(body.crashed){
      if(body.exploded)return false;
      const p={x:car.x,z:car.z,base:car.y,y:car.y+.45,scope:'street'};
      sfx.hitBreak();
      if(body.burning>0){
        body.burning=Math.max(.35,body.burning-.45);
        WRECK3.scatter(p,'fire',8,1.0);
        addText(body.x,body.y-32,'火势加大！','#ff8a42',13);
        return true;
      }
      // 纯靠冲撞绝不引爆已抛锚车辆：仅刮擦凹陷，提示钻车底咬破油箱再拉辣椒屎引燃
      body.bashHits=(body.bashHits||0)+1;
      WRECK3.scatter(p,'glass',6,.88);
      if(body.fuelLeaking){
        addText(body.x,body.y-30,'油箱正在漏油！拉辣椒屎或引明火即可点燃！','#ffae5c',13);
      }else{
        addText(body.x,body.y-30,'纯撞击引不燃！钻车底咬破油箱再拉辣椒屎！','#e0d2bc',13);
      }
      return true;
    }
    const spd=car.speed||0;
    car.effect=body;
    body.ratCrash=!!(fromRat||body.ratCrash);
    const root=Evidence.active||Evidence.begin('impact','冲撞车辆',body,{x:car.x,z:car.z});
    Evidence.attach(body,root);
    sfx.horn();
    addNoise(14,body.x,body.y);
    G.shake=Math.max(G.shake,.38);G.shakeT=.1;
    if(car.type==='fuelTruck' && typeof TideFire!=='undefined' && TideFire.spillFuel){
      TideFire.spillFuel(car.x,car.y,car.z,'street',1.65,fromRat);
    }
    // 极低速车惊吓急刹，常规行驶车被撞立刻急打方向失控打滑
    if(spd<(car.type==='ambulance'||car.type==='fireTruck'?2.0:2.8)){
      car.speed=Math.max(0,spd*.22);
      car.grace=Math.max(car.grace||0,.4);
      body.brakeCool=G.t+.6;
      addText(body.x,body.y-34,'叭！急刹！','#ffe0a0',14);
      WRECK3.scatter({x:car.x,z:car.z,base:car.y,y:car.y+.36,scope:'street'},'glass',5,.72);
      return true;
    }
    // 中高速车急打方向打滑，车速越快越容易失控撞墙、撞车甚至冲下高架
    const side=Math.random()<.5?-1:1;
    const slipDur=clamp(.82+(spd-4.8)*.15,.85,CFG.car.slipTime);
    body.slipT=slipDur;
    body.slipA=Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0])+side*rnd(.55,1.02);
    body.turn=Math.sign(Math.sin(body.slipA-Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0])))||side;
    body.impactSpeed=Math.max(body.impactSpeed||0,spd*TILE);
    body.ratIncidentUntil=G.t+slipDur+.35;
    if(car.highway && spd>=8.2 && CITYIMPACT.skid(car,mesh,body))return true;
    sfx.carSkid();
    addText(body.x,body.y-42,'急刹打滑！','#ffd67a',16);
    WRECK3.scatter({x:car.x,z:car.z,base:car.y,y:car.y+.36,scope:'street'},'stone',7,.82);
    return true;
  }
  function skidTraffic(car,mesh,fromRat,label='水滑打滑！'){
    if(!car.active || !mesh || car.effect?.crashed || car.effect?.slipT>0 || (car.speed||0)<3.6)return false;
    if(G.pursuit && !fromRat)return false;
    const body=vehicleBody(car,mesh);
    car.effect=body;
    body.ratCrash=!!(fromRat||body.ratCrash);
    const root=Evidence.active||Evidence.begin('impact',label,body,{x:car.x,z:car.z});
    Evidence.attach(body,root);
    const side=Math.random()<.5?-1:1;
    const slipDur=clamp(.78+(car.speed-3.6)*.14,.8,CFG.car.slipTime);
    body.slipT=slipDur;
    body.slipA=Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0])+side*rnd(.5,.95);
    body.turn=Math.sign(Math.sin(body.slipA-Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0])))||side;
    body.impactSpeed=Math.max(body.impactSpeed||0,car.speed*TILE);
    body.ratIncidentUntil=G.t+slipDur+.35;
    sfx.carSkid();
    if(Math.hypot(car.x-rat.x/TILE,car.z-rat.y/TILE)<26)addText(body.x,body.y-40,label,'#9de2ff',15);
    return true;
  }
  function traffic(car,mesh,dt){
    if(!mesh || !G3.started || G3.paused || !G.running || G.over || G.floor!==0 || G.inBuilding || BAYRAIL.active() || G.inPipe) return false;
    if(car.effect && car.effect.generation!==generation) car.effect=null;
    let body=car.effect;
    if(body && body.fireHeat>0 && !(body.burning>0)){
      body.fireHeat=Math.max(0,body.fireHeat-dt*.45);
    }
    const BRAKE_SLIP_SPEED=3.2;
    if(body && body.brakeCut && !body.brakeFailed && !body.crashed && !(body.slipT>0)){
      if((car.speed||0)>=BRAKE_SLIP_SPEED){
        if(triggerBrakeFailureSkid(car,mesh,body)) return true;
      }
    }
    if(body && body.crashed){
      body.crashT+=dt;
      if(!body.exploded && body.burning>0){
        const wet=!(body.deckY>.55)?CX.wet(body.x,body.y):(G.weather?.wetness||0);
        if(body.rainProof===undefined)body.rainProof=Math.random()<.62;
        if(wet>.55 && !body.rainProof){
          body.douseT=(body.douseT||0)+dt*wet*.72;
          body.burning-=dt*.55;
          if(body.douseT>=2.2)extinguishCar(body);
          else if(body.burning<=0){
            explodeCar(body);
          }
        }else{
          body.douseT=Math.max(0,(body.douseT||0)-dt*.4);
          body.burning-=dt;
          if(body.burning<1.1 && !body.warned){
            body.warned=true;
            WRECK3.scatter({x:car.x,z:car.z,base:car.y,y:car.y+.52,scope:'street'},'fire',12,1.2);
          }
          if(body.burning<=0){
            explodeCar(body);
          }
        }
      }
      if(body.towed){
        car.active=false;car.effect=null;
      }
      return true;
    }
    if(!body && !car.fireJob && !car.ambJob && (Math.abs(car.x-rat.x/TILE)>21 || Math.abs(car.z-rat.y/TILE)>21)) return false;
    if(!body && (car.grace>0 || car.speed<.3)) return false;
    const surface=a=>a===rat && a.deck ? a.deck.y : a.deckY ?? (CITY3D.walkHeightAt(a.x/TILE,a.y/TILE)||0);
    // 玩家在高架桥面时，地面车辆仍需正常处理地面屎堆与地面行人/猫碰撞，不再整体跳过。
    if(!body && !(car.highway && rat.deck) && Math.abs(car.y-surface(rat))>1.3 && car.y>1.2 && !G.poops.some(p=>
      p.deckY!=null && Math.abs(car.y-p.deckY)<.46 && Math.abs(car.x-p.x/TILE)<6 && Math.abs(car.z-p.y/TILE)<6))return false;
    body=vehicleBody(car,mesh);
    const {x,y,w,h}=body,ux=Math.sin(car.yaw),uy=Math.cos(car.yaw);
    const hit=(a,r)=>{
      const dx=a.x-x, dy=a.y-y;
      if(Math.abs(car.y-surface(a))>=.48)return false;
      return window.CONTACT3 ? CONTACT3.carActor(car,a,x,y,w,h,car.yaw+(body.skid||0),r)
        : Math.abs(dx*ux+dy*uy)<w*.49+r && Math.abs(dx*uy-dy*ux)<h*.47+r;
    };
    const nudgeActor=(a,yawNow)=>{
      const sy=Math.sin(yawNow),cy=Math.cos(yawNow);
      const dx=a.x-x,dy=a.y-y;
      const lx=dx*cy-dy*sy;
      const side=lx>=0?1:-1;
      const ox=a.x,oy=a.y;
      a.x+=cy*side*10; a.y-=sy*side*10;
      if(typeof resolveTile==='function')resolveTile(a,11,ox,oy);
    };
    if(!body.slipT && car.speed>.6){
      for(const p of G.poops){
        if(p.floor!==0 || p.onRoad===false || !canSkidOn(car,p) || !hit(p,w3px(poopRadius3(p)))) continue;
        pooVsCar(body,p,car);
        if(body.slipT){
          if(car.highway && CITYIMPACT.skid(car,mesh,body))return true;
          car.effect=body;
          body.turn=Math.sign(Math.sin(body.slipA-Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0])));
          break;
        }
      }
    }
    const safeSpd=window.CONTACT3?.CAR_SAFE_SPEED ?? 2.2;
    const ratGroundY=surface(rat);
    const ratWorldY=ratGroundY+(rat.jumpY||0);
    if(car.speed>.05 && !G.inHole && rat.inv<=0 && rat.hidden<=0){
      const yawNow=car.yaw+(body.skid||0);
      const sc=car.scale||1,L=mesh.len*sc,W=mesh.wid*sc;
      const dxM=rat.x/TILE-car.x,dzM=rat.y/TILE-car.z;
      const sy=Math.sin(yawNow),cy=Math.cos(yawNow);
      const lzM=dxM*sy+dzM*cy,lxM=dxM*cy-dzM*sy;
      const localTop=window.CONTACT3?.carSurfaceHeight
        ? CONTACT3.carSurfaceHeight(car.type,mesh.len,mesh.wid,mesh.roof,sc,lxM,lzM,!!body.exploded)
        : (mesh.roof||1.2)*sc;
      const apexY=ratWorldY+Math.max(0,rat.jumpVy||0)**2/32.4;
      const activeVault=!rat.carFling && (rat.jumpVy||0)>.45 && (rat.jumpY||0)>.06 && apexY>=car.y+localTop-.18;
      const onOrAboveCar=rat.rideCar===car || activeVault ||
        (rat.jumpY||0)>.14 && ratWorldY>=car.y+localTop-.28 ||
        ratWorldY>=car.y+localTop-.18;
      if(!onOrAboveCar && (rat.deck || onRoad(rat.x,rat.y) || Math.abs(lzM)<=L*.54 && Math.abs(lxM)<=W*.56)){
        if(car.speed<=safeSpd){
          // 静止或低速车辆绝不碾死玩家；仅在低速顶到卡皮巴拉或轮子碰触时轻柔推开。
          if(Math.abs(car.y-ratGroundY)<.48){
            const isCapy=rat.hero==='capybara';
            const touched=isCapy ? hit(rat,CFG.car.hitR)
              : (window.CONTACT3?.carWheelHit
                ? CONTACT3.carWheelHit(car,rat,x,y,w,h,yawNow,mesh.wheel,sc)
                : false);
            if(touched) nudgeRatFromSlowCar(x,y,yawNow,lxM,lzM);
          }
        }else if(rat.hero==='capybara'){
          // 卡皮巴拉不能钻车底：第一次被高速车撞飞（距离随车速调整），短时间内再撞才会死。
          if(hit(rat,CFG.car.hitR)){
            if(launchCapybaraFromCar(car,x,y,yawNow,car.speed,w,h)) return true;
          }
        }else{
          // 花枝鼠/金丝熊可钻车下，只有高速转动的轮子接地碾压才会致死，轴间底盘安全。
          const wheelR=mesh.wheel ? mesh.wheel.R*sc : W*.171;
          if(Math.abs(car.y-ratGroundY)<.48 && ratWorldY<car.y+Math.max(.14,wheelR*.75)){
            const wheeled=window.CONTACT3?.carWheelHit
              ? CONTACT3.carWheelHit(car,rat,x,y,w,h,yawNow,mesh.wheel,sc)
              : hit(rat,CFG.car.hitR);
            if(wheeled){
              ratDies('car');
              return true;
            }
            // 从头顶疾驰而过时给轻微震动感（在车底中间安全通过）
            if(Math.abs(lzM)<L*.46 && Math.abs(lxM)<W*.42){
              G.shake=Math.max(G.shake||0,Math.min(.22,car.speed*.018));
              G.shakeT=Math.max(G.shakeT||0,.05);
            }
          }else if(Math.abs(car.y-ratGroundY)<.48 && hit(rat,CFG.car.hitR)){
            // 站在路沿或跳起撞到高车身侧面（未跃过车顶/引擎盖）：顺势弹开，不穿模也不误判碾死。
            nudgeRatFromSlowCar(x,y,yawNow,lxM,lzM,1.6);
          }
        }
      }
    }
    if(car.speed>.6){
      const skidding=playerSkid(body);
      const yawNow=car.yaw+(body.skid||0);
      for(const n of G.npcs){
        if(n.floor>0 || n.dead || n.launched || !hit(n,7)) continue;
        if(!skidding && !onRoad(n.x,n.y)) continue;
        if(trafficImpact(body,n)){ npcGetHitByCar(n,body); break; }
        car.speed=Math.min(car.speed,.4);
        nudgeActor(n,yawNow);
      }
      if(!body.crashed && typeof PATROL3!=='undefined' && PATROL3.policeList){
        for(const u of PATROL3.policeList()){
          if(u.dead || u.launched || u.floor>0 || !hit(u,8)) continue;
          if(!skidding && !onRoad(u.x,u.y)) continue;
          if(trafficImpact(body,u)){ npcGetHitByCar(u,body); break; }
          car.speed=Math.min(car.speed,.4);
          nudgeActor(u,yawNow);
        }
      }
      if(!body.crashed && G.pursuit?.units?.length){
        for(const u of G.pursuit.units){
          if(!u || u.dead || u.launched || u.altitude || (u.floor||0)>0) continue;
          if(u.role==='tank'){
            const dxM=u.x/TILE-car.x, dzM=u.y/TILE-car.z;
            if(Math.abs(car.y-surface(u))<.9 && dxM*dxM+dzM*dzM<((w/TILE)*.5+2.6)**2){
              if(carObbOverlap(car.x,car.z,w/TILE,h/TILE,yawNow,u.x/TILE,u.y/TILE,4.9,3.3,Math.PI/2-(u.ang||0))){
                // 仅玩家引发失控的车才撞毁，普通车遇坦克只刹停不无故制造事故
                if((skidding || body.ratCrash) && car.speed>3.2){ crashCar(body,'car'); break; }
                car.speed=0;
              }
            }
            continue;
          }
          if(u.role==='police') continue; // already handled via PATROL3.policeList
          if(!hit(u,8)) continue;
          if(!skidding && !onRoad(u.x,u.y)) continue;
          if(skidding){
            u.slipT=Math.max(u.slipT||0,2.4); u.state='slip';
            const sx=Math.cos(yawNow),sz=-Math.sin(yawNow);
            u.vx=sx*120; u.vy=sz*120;
            sfx.carHit?.();
          }else{
            car.speed=Math.min(car.speed,.4);
            nudgeActor(u,yawNow);
          }
        }
      }
      if(!body.crashed && car.highway) TRANSIT_CATS.hitCar(body,hit);
      if(!body.crashed) for(const c of G.cats){
        if(c.floor!==0 || c.dead || c.inv>0 || !hit(c,8)) continue;
        if(!skidding && !catOnRoad(c)) continue;
        if(trafficImpact(body,c)){ catGetHit(c,body); break; }
        car.speed=Math.min(car.speed,.4);
        nudgeActor(c,yawNow);
      }
      if(!body.crashed) for(const o of G.owners){
        if(o.floor!==0 || o.state==='downed' || o.state==='sleep' || !hit(o,9)) continue;
        if(!skidding && !onRoad(o.x,o.y)) continue;
        if(trafficImpact(body,o)){ ownerGetHit(o,body); break; }
        car.speed=Math.min(car.speed,.4);
        nudgeActor(o,yawNow);
      }
    }
    if(body.slipT>0 && !body.crashed){
      const ratCaused=!!(body.ratCrash || playerSkid(body));
      // 每次打滑按车速与诱因掷一次失控概率：并非每次打滑都必撞，可控摆尾会减速回正，失控侧滑才会甩偏撞墙/撞车
      if(body.spinout===undefined){
        const spdNow=car.speed||0;
        const volatile=car.type==='ambulance'||car.type==='fireTruck'||car.type==='fuelTruck';
        const spinChance=body.brakeFailed ? .85
          : (volatile || body.chiliSlip || spdNow>=8.5) ? .62
          : clamp(.24+(spdNow-3.5)*.055,.22,.52);
        body.spinout=ratCaused && Math.random()<spinChance;
      }
      body.impactSpeed=Math.max(body.impactSpeed||0,car.speed*TILE);
      body.slipT=Math.max(0,body.slipT-dt);
      car.speed*=Math.exp((body.spinout ? -1.12 : -1.55)*dt);
      body.skid=.77*body.turn*Math.sin(Math.PI*body.slipT/CFG.car.slipTime);
      const ahead=car.yaw+body.skid;
      const sa=Math.sin(ahead),ca=Math.cos(ahead);
      // 失控侧滑产生大幅横向偏移，可控摆尾只小幅晃动并迅速减速回正
      const latMax=body.spinout ? (car.highway && (car.y||0)>=1.8 ? 2.2 : 3.2) : .72;
      const latGain=body.spinout ? .62 : .20;
      const prevLat=body.latOff||0;
      const latSpd=Math.max(2.0,car.speed)*Math.sin(body.skid)*latGain;
      const nextLat=clamp(prevLat+latSpd*dt,-latMax,latMax);
      const dLat=nextLat-prevLat;
      body.latOff=nextLat;
      if(dLat){
        const cy0=Math.cos(car.yaw),sy0=Math.sin(car.yaw);
        car.x+=cy0*dLat;
        car.z-=sy0*dLat;
        body.x=car.x*TILE;
        body.y=car.z*TILE;
      }
      const bx=body.x,by=body.y;
      const ax=(bx+sa*w*.53)/TILE,az=(by+ca*w*.53)/TILE;
      if(ratCaused && !car.highway && typeof CITY3D!=='undefined' && CITY3D.isSea?.(ax,az)){
        const gap=typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.seawallGapNear?.(ax,az,4.8);
        if(gap && typeof CITYIMPACT!=='undefined' && CITYIMPACT.plungeSea(car,mesh,body,gap))return true;
      }
      if(ratCaused && body.spinout && !car.highway){
        const hasVBlk=typeof CONTACT3!=='undefined' && CONTACT3.ready && CONTACT3.vehicleBlocked;
        const probePts=[
          [bx+sa*w*.52, by+ca*w*.52],
          [bx+sa*w*.44+ca*h*.42, by+ca*w*.44-sa*h*.42],
          [bx+sa*w*.44-ca*h*.42, by+ca*w*.44+sa*h*.42]
        ];
        for(const [px,py] of probePts){
          const hitWall=hasVBlk ? CONTACT3.vehicleBlocked(px,py,5.0,1.65,car) : isBlockedAt(px,py,6);
          if(hitWall){ crashCar(body,'wall'); break; }
        }
      }else if(ratCaused && body.spinout && car.highway && Math.abs(body.skid)>.42 && car.speed>3.5){
        // 高架打滑未飞出桥面时，车身偏移加甩尾宽度触及护栏即判撞护栏停车，不再穿模。
        const cornerLat=Math.abs(body.latOff||0)+Math.abs(Math.sin(body.skid))*(w*.5/TILE)+Math.cos(body.skid)*(h*.5/TILE);
        if(cornerLat>2.05) crashCar(body,'wall');
      }
      if(ratCaused && !body.crashed && typeof CL3!=='undefined' && CL3.nearCars){
        const lenM=w/TILE, widM=h/TILE;
        CL3.nearCars(car.x,car.z,lenM+4.8,(other,om)=>{
          if(other===car || body.crashed || !other.active || !om || Math.abs((other.y||0)-car.y)>=1.12)return;
          const osc=other.scale||1, oLen=om.len*osc, oWid=om.wid*osc, oYaw=other.yaw+(other.effect?.skid||0);
          if(!carObbOverlap(car.x,car.z,lenM,widM,ahead,other.x,other.z,oLen,oWid,oYaw))return;
          crashCar(body,'car');
          crashTraffic(other,om,true,'car');
        });
      }
      if(!(body.slipT>0)) body.spinout=undefined;
    }else if(body && !body.crashed){
      body.spinout=undefined;
      if(body.latOff){
        // 若打滑结束仍未撞毁，平滑回正到车道中心线，避免单帧瞬移
        body.latOff*=Math.exp(-3.2*dt);
        if(Math.abs(body.latOff)<.02) body.latOff=0;
      }
    }
    if(body.crashed){
      car.speed=0; car.effect=body;
      return true;
    }
    if(car.effect && !body.slipT && !(body.latOff) && !(body.fireHeat>0) && !(body.brakeCool>G.t) &&
       !body.brakeCut && !body.brakeFailed && !body.fuelLeaking && !(body.burning>0) && !(body.sabotageCount>0)) car.effect=null;
    return false;
  }

  function carObbOverlap(ax,az,aLen,aWid,aYaw,bx,bz,bLen,bWid,bYaw){
    const dx=bx-ax,dz=bz-az;
    const fx=Math.sin(aYaw),fz=Math.cos(aYaw),ox=Math.sin(bYaw),oz=Math.cos(bYaw);
    const c=Math.abs(fx*ox+fz*oz),s=Math.abs(fx*oz-fz*ox);
    const l=aLen*.5,w=aWid*.5,ol=bLen*.5,ow=bWid*.5;
    return l+c*ol+s*ow-Math.abs(dx*fx+dz*fz)>0 &&
           w+s*ol+c*ow-Math.abs(dx*fz-dz*fx)>0 &&
           ol+c*l+s*w-Math.abs(dx*ox+dz*oz)>0 &&
           ow+s*l+c*w-Math.abs(dx*oz-dz*ox)>0;
  }
  function triggerBrakeFailureSkid(car,mesh,body){
    body.brakeFailed=true;
    const spd=car.speed||0;
    const side=Math.random()<.5?-1:1;
    const slipDur=clamp(.95+(spd-3.2)*.12,1.0,CFG.car.slipTime);
    body.slipT=slipDur;
    body.slipA=Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0])+side*rnd(.5,.95);
    body.turn=Math.sign(Math.sin(body.slipA-Math.atan2(DIRV[body.dir][1],DIRV[body.dir][0])))||side;
    body.impactSpeed=Math.max(body.impactSpeed||0,spd*TILE);
    body.ratIncidentUntil=G.t+slipDur+.5;
    if(!body.brakeSlipBooked){
      body.brakeSlipBooked=true;
      const root=Evidence.of(body)||Evidence.active||Evidence.begin('impact','车底咬断刹车线',body,{x:car.x,z:car.z});
      Evidence.attach(body,root);
      Evidence.within(root,()=>bookIncident('carSlips',CFG.car.slipScore||400,null,{asset:body}));
    }
    if(car.highway && spd>=8.2 && mesh && CITYIMPACT.skid(car,mesh,body))return true;
    if(sfx.horn) sfx.horn();
    sfx.carSkid();
    if(Math.hypot(car.x-rat.x/TILE,car.z-rat.y/TILE)<36){
      addText(body.x,body.y-40,'刹车失灵！打滑失控！','#ffae5c',17);
    }
    return true;
  }

  function nudgeRatFromSlowCar(cx,cy,yaw,lx,lz,scale=1){
    const rx=Math.cos(yaw),ry=-Math.sin(yaw);
    const ux=Math.sin(yaw),uy=Math.cos(yaw);
    const side=lx>=0?1:-1;
    let px=rx*side,py=ry*side;
    if(Math.abs(lz)>Math.abs(lx)*1.35){
      const f=lz>=0?1:-1;
      px=ux*f*.7+rx*side*.7;
      py=uy*f*.7+ry*side*.7;
    }
    const n=Math.hypot(px,py)||1;
    const step=5.5*scale;
    const ox=rat.x,oy=rat.y;
    rat.x+=px/n*step;
    rat.y+=py/n*step;
    if(typeof resolveTile==='function') resolveTile(rat,11,ox,oy);
  }

  // 卡皮巴拉被行驶中车辆撞击：首撞按车速决定撞飞距离与腾空高度；短时间内再次被撞才会致死。
  function launchCapybaraFromCar(car,x,y,yaw,spdMeters,lenPx,widPx){
    if(G.over || G.inHole || rat.inv>0 || rat.hidden>0) return false;
    const sameCar=rat.carHitBy===car;
    if(sameCar && G.t<(rat.carHitGraceUntil||0)) return false;
    if(!sameCar && G.t<(rat.carHitSameFrameUntil||0)) return false;
    if(G.t<(rat.carBatteredUntil||0)){
      ratDies('car');
      return true;
    }
    const ux=Math.sin(yaw),uy=Math.cos(yaw);
    const rx=Math.cos(yaw),ry=-Math.sin(yaw);
    const dx=rat.x-x,dy=rat.y-y;
    const lx=dx*rx+dy*ry,lz=dx*ux+dy*uy;
    const side=lx>=0?1:-1;
    let kx,ky;
    if(lz>lenPx*.14){
      kx=ux*.76+rx*side*.65;
      ky=uy*.76+ry*side*.65;
    }else{
      kx=ux*.44+rx*side*.90;
      ky=uy*.44+ry*side*.90;
    }
    const kn=Math.hypot(kx,ky)||1;
    kx/=kn; ky/=kn;
    const spd=Math.max(2.2,spdMeters||3);
    // 撞飞距离严格随车速递增（约 2.4m ~ 12.5m）
    const flyDistTiles=clamp(.85+spd*.72,2.2,12.5);
    const upVy=clamp(2.8+spd*.36,3.4,7.6);
    const flightT=Math.max(.36,2*upVy/16.2);
    const horizSpeed=(flyDistTiles*TILE)/flightT;
    rat.rideCar=null; rat.onCar=false; rat.carTopY=0;
    rat.dashT=0; rat.charging=false; rat.charge=0; rat.pushed=null;
    rat.jumpY=Math.max(rat.jumpY||0,.14);
    rat.jumpVy=upVy;
    rat.carFling={vx:kx*horizSpeed,vy:ky*horizSpeed,speed:spd,dist:flyDistTiles,t:flightT+.22};
    rat.dazed=.85;
    rat.carBatteredUntil=G.t+3.5;
    rat.carHitGraceUntil=G.t+.65;
    rat.carHitSameFrameUntil=G.t+.14;
    rat.carHitBy=car;
    // 先轻推出保险杠外缘，避免首帧重复卡在车体内部
    const ox=rat.x,oy=rat.y;
    rat.x+=kx*14; rat.y+=ky*14;
    if(typeof resolveTile==='function') resolveTile(rat,11,ox,oy);
    if(car && typeof car.speed==='number' && car.speed>0) car.speed*=0.75;
    sfx.carHit();
    if(sfx.horn) sfx.horn();
    G.shake=Math.max(G.shake||0,clamp(.65+spd*.06,.7,1.45));
    G.shakeT=Math.max(G.shakeT||0,.18);
    G.hitStop=Math.max(G.hitStop||0,.04);
    burst(rat.x,rat.y,16,'#d6c8b0',240);
    ring(rat.x,rat.y,'#ffd76a',8,125,.45);
    addText(rat.x,rat.y-36,'撞飞了！再撞要命！','#ffb85c',16);
    return true;
  }

  // 查询玩家脚下可落脚/可乘骑的车辆顶面（含 CL3 行驶/停靠车、路边停放车、停车场车、残骸、旧版 G.cars）。
  function carSupportAt(wx,wz,baseY,curJumpY=0,jumpVy=0,currentRide=null){
    if(G.inBuilding || G.floor!==0 || G.inHole || G.inPipe || G.fall ||
       (typeof BAYRAIL!=='undefined' && BAYRAIL.active())) return null;
    const surfFn=window.CONTACT3?.carSurfaceHeight;
    let best=null;
    function consider(carRef,kind,cx,cy,cz,len,wid,roof,scale,yaw,exploded,moving,mesh){
      if(currentRide!==carRef && Math.abs(cy-baseY)>1.35) return;
      const sc=scale||1,L=len*sc,W=wid*sc;
      const dx=wx-cx,dz=wz-cz;
      const sy=Math.sin(yaw),cyw=Math.cos(yaw);
      const lz=dx*sy+dz*cyw,lx=dx*cyw-dz*sy;
      const pad=currentRide===carRef ? .14 : .08;
      if(Math.abs(lz)>L*.5+pad || Math.abs(lx)>W*.5+pad) return;
      const localTop=surfFn ? surfFn(kind,len,wid,roof,sc,lx,lz,exploded) : (roof||wid*.82)*sc;
      const absTop=cy+localTop;
      const relTop=Math.max(0,absTop-baseY);
      if(currentRide===carRef){
        if(curJumpY<relTop-.32) return;
      }else{
        // 必须主动起跳或已处于足够高度才能落到车顶，站地上平走不会瞬移上车
        if(curJumpY<=.06 && jumpVy<=0) return;
        const margin=jumpVy<=1.2 ? .22 : .06;
        if(curJumpY<relTop-margin) return;
      }
      if(!best || relTop>best.top){
        best={top:relTop,absTop,car:carRef,mesh,kind,cx,cy,cz,yaw,len,wid,roof,scale:sc,lx,lz,moving,exploded};
      }
    }
    if(typeof CL3!=='undefined' && CL3.nearCars){
      CL3.nearCars(wx,wz,7.5,(c,mesh)=>{
        if(!c.active || !mesh || c.drop>0) return;
        consider(c,c.type,c.x,c.y,c.z,mesh.len,mesh.wid,mesh.roof,c.scale||1,
          c.yaw+(c.effect?.skid||0),!!c.effect?.exploded,true,mesh);
      });
    }
    for(const c of G.cars||[]){
      if(c.dead) continue;
      const yaw=window.CONTACT3?.carYaw ? CONTACT3.carYaw(c) : (Math.PI/2-(c.dir||0)*Math.PI/2);
      consider(c,c.kind||'sedan',c.x/TILE,c.deckY||0,c.y/TILE,c.w/TILE,c.h/TILE,null,1,yaw,!!c.exploded,true,null);
    }
    const objs=MAP[0]?.objs;
    if(objs){
      for(const o of objs){
        if(o.broken || !o._carPose) continue;
        const p=o._carPose;
        if(Math.abs(p.x-wx)>6 || Math.abs(p.z-wz)>6) continue;
        consider(o,p.kind||'sedan',p.x,p.y||0,p.z,p.len,p.wid,null,1,p.yaw||0,false,false,null);
      }
    }
    if(typeof CITYPARTS!=='undefined' && CITYPARTS.query){
      for(const o of CITYPARTS.query(wx,baseY-.2,wz,5.5,2.5,'street')){
        if(!o || o.destroyed || !o.vehiclePose) continue;
        const p=o.vehiclePose;
        consider(o,p.kind||'sedan',p.x,p.y||0,p.z,p.len,p.wid,null,1,p.yaw||0,false,false,null);
      }
    }
    if(typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.parkedWrecks){
      for(const w of CITYDAMAGE.parkedWrecks()){
        if(w.towed || w.scope!=='street' || (w.tow && w.tow.lift>.35)) continue;
        if(Math.abs(w.x-wx)>6 || Math.abs(w.z-wz)>6) continue;
        consider(w,w.kind||'sedan',w.x,w.base??0,w.z,w.len,w.wid,null,1,w.yaw||0,!!w.exploded,false,null);
      }
    }
    return best;
  }

  // 行驶中的车辆推进时同步搭载车顶上的主角，避免 1 帧滞后或滑落。
  function carryRider(car,oldX,oldZ,oldYaw,mesh){
    if(rat.rideCar!==car) return;
    if(!car || !car.active || car.drop>0 || car.effect?.exploded || G.over || G.inHole || G.inPipe || G.inBuilding){
      const pop=!!(car?.effect?.exploded || car?.effect?.crashed);
      rat.rideCar=null; rat.onCar=false; rat.carTopY=0;
      if(pop) rat.jumpVy=Math.max(rat.jumpVy||0,3.2);
      return;
    }
    const dx=rat.x/TILE-oldX,dz=rat.y/TILE-oldZ;
    const os=Math.sin(oldYaw),oc=Math.cos(oldYaw);
    const lx=dx*oc-dz*os,lz=dx*os+dz*oc;
    const newYaw=car.yaw+(car.effect?.skid||0);
    const ns=Math.sin(newYaw),nc=Math.cos(newYaw);
    const nx=car.x+lx*nc+lz*ns,nz=car.z-lx*ns+lz*nc;
    rat.x=nx*TILE; rat.y=nz*TILE;
    const dYaw=Math.atan2(Math.sin(newYaw-oldYaw),Math.cos(newYaw-oldYaw));
    if(Number.isFinite(dYaw)) rat.ang-=dYaw;
    const baseY=rat.deck ? rat.deck.y : (typeof CITYGAME!=='undefined' && CITYGAME.groundYAt ? (CITYGAME.groundYAt(rat.x,rat.y)||0) : 0);
    const sc=car.scale||1;
    const localTop=window.CONTACT3?.carSurfaceHeight && mesh
      ? CONTACT3.carSurfaceHeight(car.type,mesh.len,mesh.wid,mesh.roof,sc,lx,lz,!!car.effect?.exploded)
      : (mesh?.roof||1.2)*sc;
    const relTop=Math.max(0,car.y+localTop-baseY);
    if(rat.onCar && !(rat.jumpVy>.1)){
      rat.jumpY=relTop;
      rat.carTopY=relTop;
    }
    rat._carCarried=true;
  }

  // 仅花枝鼠与金丝熊可钻到车底，检测当前是否正处于任意未炸毁车辆底盘下方。
  function underCar(){
    if(rat.hero==='capybara') return null;
    if(G.inBuilding || G.floor!==0 || G.inHole || G.inPipe || G.fall || rat.onCar || (rat.jumpY||0)>.12 ||
       (typeof BAYRAIL!=='undefined' && BAYRAIL.active())) return null;
    const wx=rat.x/TILE,wz=rat.y/TILE;
    const baseY=rat.deck ? rat.deck.y : (typeof CITYGAME!=='undefined' && CITYGAME.groundYAt ? (CITYGAME.groundYAt(rat.x,rat.y)||0) : 0);
    let found=null;
    function inside(cx,cy,cz,len,wid,scale,yaw){
      if(Math.abs(cy-baseY)>.68) return false;
      const sc=scale||1,L=len*sc,W=wid*sc;
      const dx=wx-cx,dz=wz-cz;
      const sy=Math.sin(yaw),cyw=Math.cos(yaw);
      const lz=dx*sy+dz*cyw,lx=dx*cyw-dz*sy;
      return Math.abs(lz)<=L*.49 && Math.abs(lx)<=W*.47;
    }
    if(typeof CL3!=='undefined' && CL3.nearCars){
      CL3.nearCars(wx,wz,6.5,(c,mesh)=>{
        if(found || !c.active || !mesh || c.effect?.exploded || c.drop>0) return;
        const yaw=c.yaw+(c.effect?.skid||0);
        if(!inside(c.x,c.y,c.z,mesh.len,mesh.wid,c.scale||1,yaw)) return;
        found={kind:'traffic',car:c,mesh,x:c.x*TILE,y:c.z*TILE,baseY:c.y,
          crashed:!!c.effect?.crashed,burning:(c.effect?.burning||0)>0,
          sabotaged:c.effect?.sabotageCount||0,cooldown:c.effect?.sabotageCool||0};
      });
    }
    if(!found) for(const c of G.cars||[]){
      if(c.dead || c.exploded) continue;
      const yaw=window.CONTACT3?.carYaw ? CONTACT3.carYaw(c) : (Math.PI/2-(c.dir||0)*Math.PI/2);
      if(!inside(c.x/TILE,c.deckY||0,c.y/TILE,c.w/TILE,c.h/TILE,1,yaw)) continue;
      found={kind:'legacy',car:c,x:c.x,y:c.y,baseY:c.deckY||0,
        crashed:!!c.crashed,burning:(c.burning||0)>0,
        sabotaged:c.sabotageCount||0,cooldown:c.sabotageCool||0};
      break;
    }
    if(!found && MAP[0]?.objs){
      for(const o of MAP[0].objs){
        if(o.broken || !o._carPose) continue;
        const p=o._carPose;
        if(!inside(p.x,p.y||0,p.z,p.len,p.wid,1,p.yaw||0)) continue;
        found={kind:'parkedObj',obj:o,pose:p,x:p.x*TILE,y:p.z*TILE,baseY:p.y||0,
          sabotaged:o._sabotageCount||0,cooldown:o._sabotageCool||0};
        break;
      }
    }
    if(!found && typeof CITYPARTS!=='undefined' && CITYPARTS.query){
      for(const o of CITYPARTS.query(wx,baseY-.2,wz,5,2.5,'street')){
        if(!o || o.destroyed || !o.vehiclePose) continue;
        const p=o.vehiclePose;
        if(!inside(p.x,p.y||0,p.z,p.len,p.wid,1,p.yaw||0)) continue;
        found={kind:'parkedPart',obj:o,pose:p,x:p.x*TILE,y:p.z*TILE,baseY:p.y||0,
          sabotaged:o._sabotageCount||0,cooldown:o._sabotageCool||0};
        break;
      }
    }
    if(!found && typeof CITYDAMAGE!=='undefined' && CITYDAMAGE.parkedWrecks){
      for(const w of CITYDAMAGE.parkedWrecks()){
        if(w.towed || w.exploded || w.scope!=='street') continue;
        if(!inside(w.x,w.base??0,w.z,w.len,w.wid,1,w.yaw||0)) continue;
        found={kind:'wreck',wreck:w,x:w.x*TILE,y:w.z*TILE,baseY:w.base??0,
          burning:(w.burning||0)>0,sabotaged:w._sabotageCount||0,cooldown:w._sabotageCool||0};
        break;
      }
    }
    rat.underCar=found;
    return found;
  }

  function underCarOffer(){
    const u=underCar();
    if(!u || u.cooldown>G.t) return null;
    let label='车底破坏';
    if(u.kind==='traffic' || u.kind==='legacy'){
      if(u.burning) label='咬破油管助燃';
      else if(u.crashed || u.sabotaged>0) label='咬破油箱漏油';
      else label='咬断刹车线';
    }else if(u.kind==='wreck'){
      label=u.burning ? '咬破油管助燃' : '咬破油箱漏油';
    }else{
      label=u.sabotaged>0 ? '咬破油箱漏油' : '咬断车底线路';
    }
    return {
      kind:'carSabotage', ref:u, x:rat.x, y:rat.y, r:48, label, button:'E',
      anchor:{x:rat.x/TILE,z:rat.y/TILE,base:u.baseY,r:.34,h:.26}
    };
  }

  function sabotageUnderCar(target){
    if(rat.hero==='capybara') return false;
    const u=target || underCar();
    if(!u || u.cooldown>G.t) return false;
    if(u.kind==='traffic'){
      const car=u.car,mesh=u.mesh;
      if(!car || !car.active || !mesh || car.effect?.exploded) return false;
      const body=vehicleBody(car,mesh);
      car.effect=body;
      body.ratCrash=true;
      body.sabotageCool=G.t+.45;
      body.sabotageCount=(body.sabotageCount||0)+1;
      const p={x:car.x,z:car.z,base:car.y,y:car.y+.22,scope:'street'};
      sfx.hitBreak();
      addNoise(24,body.x,body.y);
      G.shake=Math.max(G.shake||0,.42); G.shakeT=.12;
      if(body.crashed){
        if(body.burning>0){
          body.burning=Math.max(.35,body.burning-.75);
          WRECK3.scatter(p,'fire',10,1.05);
          addText(body.x,body.y-36,'油管爆裂！火势猛增！','#ff8a42',15);
        }else{
          body.fuelLeaking=true;
          if(typeof TideFire!=='undefined' && TideFire.spillFuel){
            TideFire.spillFuel(car.x,car.y,car.z,'street',1.85,true);
          }
          WRECK3.scatter(p,'water',10,.85);
          addText(body.x,body.y-36,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',15);
        }
        return true;
      }
      if(body.sabotageCount===1 && !body.brakeCut && !body.brakeFailed){
        const root=Evidence.active||Evidence.of(body)||Evidence.begin('impact','车底咬断刹车线',body,{x:car.x,z:car.z});
        Evidence.attach(body,root);
        WRECK3.scatter(p,'glass',10,.9);
        if(car.type==='fuelTruck' && typeof TideFire!=='undefined' && TideFire.spillFuel){
          body.fuelLeaking=true;
          TideFire.spillFuel(car.x,car.y,car.z,'street',1.65,true);
        }
        body.brakeCut=true;
        if((car.speed||0)>=3.2){
          triggerBrakeFailureSkid(car,mesh,body);
        }else{
          // 静止或刚起步的车被咬断刹车线后不会原地冲出，等它正常加速跑起来才会刹车失灵打滑！
          addText(body.x,body.y-36,'刹车线已咬断！等它跑起来就会失控！','#ffd67a',15);
        }
        return true;
      }
      // 第二次钻车底破坏：咬破油箱漏油（需辣椒屎或明火点燃，不再直接秒燃）
      body.fuelLeaking=true;
      car.speed=0; body.brakeCut=false; body.brakeFailed=false;
      if(typeof TideFire!=='undefined' && TideFire.spillFuel){
        TideFire.spillFuel(car.x,car.y,car.z,'street',1.85,true);
      }
      WRECK3.scatter(p,'water',10,.85);
      addText(body.x,body.y-40,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',16);
      return true;
    }
    if(u.kind==='legacy'){
      const c=u.car;
      if(!c || c.dead || c.exploded) return false;
      c.sabotageCool=G.t+.45;
      c.sabotageCount=(c.sabotageCount||0)+1;
      c.ratCrash=true;
      sfx.hitBreak();
      addNoise(24,c.x,c.y);
      if(c.crashed || c.sabotageCount>=2){
        c.fuelLeaking=true;
        c.speed=0;
        if(typeof TideFire!=='undefined' && TideFire.spillFuel){
          TideFire.spillFuel(c.x/TILE,c.deckY||0,c.y/TILE,'street',1.85,true);
        }
        addText(c.x,c.y-36,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',15);
      }else{
        c.brakeCut=true;
        if((c.speed||0)>=3.2*TILE){
          const side=Math.random()<.5?-1:1;
          c.brakeFailed=true;
          c.slipT=clamp(1.2,1.0,CFG.car.slipTime);
          c.slipA=Math.atan2(DIRV[c.dir||0][1],DIRV[c.dir||0][0])+side*rnd(.5,.9);
          c.ratIncidentUntil=G.t+c.slipT+.5;
          sfx.carSkid();
          addText(c.x,c.y-36,'刹车失灵！失控打滑！','#ffae5c',16);
        }else{
          addText(c.x,c.y-36,'刹车线已咬断！等它跑起来就会失控！','#ffd67a',15);
        }
      }
      return true;
    }
    if(u.kind==='parkedObj' || u.kind==='parkedPart'){
      const o=u.obj,pose=u.pose;
      if(!o || o.broken || o.destroyed) return false;
      o._sabotageCool=G.t+.45;
      o._sabotageCount=(o._sabotageCount||0)+1;
      const p={x:pose.x,z:pose.z,base:pose.y||0,y:(pose.y||0)+.24,scope:'street'};
      sfx.hitBreak();
      if(sfx.horn) sfx.horn();
      addNoise(28,pose.x*TILE,pose.z*TILE);
      G.shake=Math.max(G.shake||0,.45); G.shakeT=.12;
      if(o._sabotageCount>=2){
        o._fuelPunctured=true;
        if(typeof TideFire!=='undefined' && TideFire.spillFuel){
          TideFire.spillFuel(pose.x,pose.y||0,pose.z,'street',1.85,true);
        }
        WRECK3.scatter(p,'water',10,.85);
        addText(pose.x*TILE,pose.z*TILE-36,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',16);
      }else{
        WRECK3.scatter(p,'glass',9,.9);
        addText(pose.x*TILE,pose.z*TILE-36,'咬断车底线束！警报狂响！（再咬可刺破油箱）','#ffd67a',15);
      }
      return true;
    }
    if(u.kind==='wreck'){
      const w=u.wreck;
      if(!w || w.towed || w.exploded) return false;
      w._sabotageCool=G.t+.45;
      w._sabotageCount=(w._sabotageCount||0)+1;
      const p={x:w.x,z:w.z,base:w.base??0,y:(w.base??0)+.25,scope:w.scope||'street'};
      sfx.hitBreak();
      if(w.burning>0 && w.delayEntry){
        w.delayEntry.delay=Math.max(.35,w.delayEntry.delay-.65);
        w.burning=w.delayEntry.delay;
        WRECK3.scatter(p,'fire',10,1.0);
        addText(w.x*TILE,w.z*TILE-36,'油管爆裂！火势猛增！','#ff7b42',15);
      }else{
        w.fuelLeaking=true;
        if(typeof TideFire!=='undefined' && TideFire.spillFuel){
          TideFire.spillFuel(w.x,w.base??0,w.z,w.scope||'street',1.85,true);
        }
        WRECK3.scatter(p,'water',10,.85);
        addText(w.x*TILE,w.z*TILE-36,'油箱咬破漏油了！拉辣椒屎或引明火即可点燃！','#ffae5c',15);
      }
      return true;
    }
    return false;
  }

  // Caught on an island? Keep the player in the same reachable neighbourhood.
  function escape(from,distance){
    if(G.floor!==0 || (!G.inBuilding && isOld(rat.x/TILE,rat.y/TILE))) return null;
    const x=Math.floor(rat.x/TILE), y=Math.floor(rat.y/TILE);
    let best={x,y}, score=-1;
    const q=[best], seen=new Set([x+','+y]);
    for(let i=0;i<q.length && i<360;i++){
      const p=q[i], d=dist((p.x+.5)*TILE,(p.y+.5)*TILE,from.x,from.y);
      if(d>score && (G.inBuilding || !isRoadCell(p.x,p.y))){
        if(d>=distance) return p;
        best=p; score=d;
      }
      for(const [dx,dy] of DIRV){
        const a=p.x+dx,b=p.y+dy,k=a+','+b;
        if(seen.has(k) || BLOCK.has(tileFloorKind(a,b))) continue;
        seen.add(k); q.push({x:a,y:b});
      }
    }
    return best;
  }
  // 室内透过窗户或破墙看室外时，后台继续推进街面行人（复用 updateNPCs 的 background 模式），
  // 避免室外市民在室内视角下定格；街面寻路与碰撞临时切回 MAP.ground，结束后完整还原室内状态。
  function tickOutdoor(dt){
    if(!outdoor || !G.inBuilding || typeof MAP==='undefined' || !MAP.ground || !(dt>0)) return;
    if(typeof updateNPCs!=='function') return;
    const savedInBuilding=G.inBuilding, savedFloor=G.floor, savedMap0=MAP[0];
    const keys=['npcs','owners','cats','cars','foods','poops','items'];
    const saved={};
    for(const key of keys) saved[key]=G[key];
    G.inBuilding=null; G.floor=0; MAP[0]=MAP.ground;
    for(const key of keys) G[key]=outdoor[key];
    try {
      for(const n of G.npcs){
        if(!n || n.dead || n.launched || n.burning) continue;
        if(n.state==='flee'){
          n.fear=Math.max(0,(n.fear||0)-dt*.35);
          if(n.fear<.35){n.state='walk';n.t=0;n.pathT=0;}
        }else if(n.state==='notice'||n.state==='curious'||n.state==='watch'||
            n.state==='smug'||n.state==='petgo'||n.state==='pet'||n.state==='rage'){
          n.state='walk';n.t=0;n.pathT=0;n.watchPt=n.watchSource=null;
        }else if(n.state==='shelter' && n.wxType!=='storm' && n.wxType!=='rain'){
          n.state='walk';n.t=0;n.shelter=null;n.path=[];
        }
      }
      updateNPCs(dt,true);
    } finally {
      for(const key of keys) G[key]=saved[key];
      G.inBuilding=savedInBuilding; G.floor=savedFloor; MAP[0]=savedMap0;
    }
  }
  return {reset,update,tickOutdoor,pedestrian,detach,streetActors,register,nearby,landmark,use,previewCats,enter,leave,act,talk,traffic,crashTraffic,nudgeTraffic,skidTraffic,vehicleBody,carSupportAt,carryRider,underCar,underCarOffer,sabotageUnderCar,launchCapybaraFromCar,nudgeRatFromSlowCar,escape,inside:()=>!!outdoor};
})();
