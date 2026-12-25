// node tools/checks/verify_wildlife.cjs tools/checks/check_satire.js
// Runs in an isolated simulation. Uses an in-memory camera and preferences.
(()=>{
  'use strict';
  const start=()=>{
    Object.assign(G3,{started:true,paused:false});
    Object.assign(G,{running:true,over:false,t:0,livedTime:0,floor:0,inBuilding:null,inHole:false,
      news:[],killfeed:[],fires:[],npcPanics:0,quest:null,npcs:[],cats:[],owners:[],poops:[]});
    Object.assign(rat,{x:12*TILE,y:13*TILE,hero:'rat',deck:null,stairway:null,jetLift:null});
    PURSUIT.reset();Casebook.reset();
  };
  const advance=t=>{G.t+=t;G.livedTime+=t;};
  const drop=()=>{
    const p={x:rat.x,y:rat.y,fromRat:true};
    Evidence.begin('drop','第 1 坨 · 普通',p);
    PURSUIT.record('poops',null,{source:p});
    return p;
  };
  const badge=id=>Casebook.snapshot().badges.find(r=>r.id===id);
  const cleared=id=>assert.ok(badge(id).unlocked,id);
  const rail=Tide.railState;
  try{
    start();
    const rows=Casebook.snapshot().badges;
    assert.equal(rows.filter(r=>r.group==='奇闻轶事').length,12);
    assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
    const p=drop(),n={};
    Satire.emit('npcSlip',{n,p});
    Satire.emit('npcSlip',{n,p});
    Satire.emit('npcSlip',{n:{},p});
    advance(1.1);CITY_NEWS.update();
    assert.notEqual(G.news.at(-1)?.topic,'serial','one person cannot fill two places');
    Satire.emit('npcSlip',{n:{},p});
    for(let i=0;i<4;i++){advance(6.1);CITY_NEWS.update();}
    assert.equal(G.pursuit.incidents.length,4);
    assert.ok(G.pursuit.incidents[3].text.includes('第四名'));
    const expertFee=Satire.priceOf('expert')[0],shoesFee=Satire.priceOf('shoes')[0];
    assert.equal(G.pursuit.loss,50+expertFee,'三人连环滑倒请出专家应正式计入吐槽定损');
    PURSUIT.record('npcSlips',null,{source:p});cleared('late');
    gameOver('cat');
    const paid=Tide.conclusion;
    assert.ok(paid.entry.rate>=2&&paid.entry.rate<=20&&!paid.entry.denial);
    assert.equal(paid.entry.s,50+expertFee+300+shoesFee);assert.equal(paid.report.requests.length,2);
    start();
    assert.equal(Satire.attachment().length,0);
    const source=drop();
    Satire.emit('npcSlip',{n,p:source,cleaning:true});
    Satire.emit('boxRooms',{c:{}});Satire.emit('agentSlip',{});
    Satire.emit('suitSlip',{});Satire.emit('crowd',{count:3});
    for(const id of ['recursive','parcel','winter'])cleared(id);
    for(const id of Object.keys(CATS))Satire.emit('catSlip',{c:{id},p:source});
    cleared('equal');
    for(const line of CITY3D.railways){
      Tide.railState=()=>({mode:'train',train:{line}});
      Satire.emit('drop',{p:source});Satire.emit('drop',{p:source});
    }
    Tide.railState=rail;cleared('civil');
    const hotel=CITY3D.allBuildings.find(b=>b.landmark&&b.use==='hotel');
    assert.ok(hotel,'five-star hotel on this map');
    G.inBuilding={id:hotel.id,building:hotel,level:3};
    for(const k of ['linenWash','sofaWash','sofaWash'])PURSUIT.record(k);
    assert.equal(badge('review').value,2,'distinct care jobs');
    G.inBuilding.level++;
    PURSUIT.record('flush');cleared('review');
    const office=CITY3D.allBuildings.find(b=>b.kind==='office');
    G.inBuilding={id:office.id,building:office,level:0};
    PURSUIT.record('broken','building');cleared('salary');
    const air=CITY3D.getBuilding(TIDE_SITE.terminal.id);
    G.inBuilding={id:air.id,building:air,level:1};
    rat.x=(air.x0+59)*TILE;rat.y=(air.y0+33)*TILE;drop();
    G.inBuilding=null;rat.x=source.x;rat.y=source.y;
    const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.035,340);
    C3.init(camera);
    camera.position.set(source.x/TILE,.45,source.y/TILE+4);
    camera.updateMatrixWorld(true);
    Satire.update(.016);
    const bill=k=>PURSUIT.record(k,null,{source});
    bill('catSlips');bill('npcSlips');
    for(let i=0;i<6;i++)bill('carCrashes');
    Satire.emit('hole');cleared('alibi');
    rat.hero='capybara';Satire.emit('eat');cleared('calm');
    advance(4.1);Satire.update(.016);cleared('witness');
    assert.ok(!badge('whale').unlocked,'other sources do not count towards one drop');
    for(let i=0;i<8;i++)PURSUIT.record('carCrashes','bus',{source});
    cleared('whale');
    assert.equal(Satire.attachment().length,10);
    const actual=G.pursuit.loss;
    gameOver('cat');
    const {entry,report}=Tide.conclusion;
    assert.equal(report.items.reduce((s,r)=>s+r.amount,0),actual);
    assert.equal(report.requests.length,10);
    assert.equal(entry.rate,0);assert.equal(entry.payout,0);assert.ok(entry.denial);
    assert.equal(loadClaims().find(r=>r.d===entry.d&&r.s===actual).denial,entry.denial);
    const archive=Preferences.json('tide.casebook.v1');
    assert.equal(archive.lines.length,4);assert.equal(archive.breeds.length,Object.keys(CATS).length);
    assert.equal(new Set(archive.unlocked).size,archive.unlocked.length);
    start();
    const fresh=Casebook.snapshot();
    assert.equal(fresh.newBadges.length,0);
    assert.ok(fresh.badges.filter(row=>row.group==='奇闻轶事').every(row=>row.unlocked&&!row.fresh));
    Satire.emit('boxRooms',{c:{}});
    assert.equal(Casebook.snapshot().newBadges.length,0,'never announce an old award twice');
  }finally{Tide.railState=rail;}

  // Exercise T1's real service targets, locally rendered props and a collision
  // adapter that records each incremental move without a running 3D stage.
  const current=CITYGAME.current,move=CONTACT3.move;
  try{
    start();
    const b=CITY3D.getBuilding(TIDE_SITE.terminal.id),p=FloorPlans.generate(b,0),depart=FloorPlans.generate(b,1);
    TIDE_AIRPORT.reset();
    G.inBuilding={id:b.id,building:b,level:0};
    Object.assign(rat,{x:(b.x0+TIDE_T1.baggage)*TILE,y:(b.y0+TIDE_T1.feeds[0])*TILE,stairway:null,
      vx:0,vy:0,dashT:0,charging:false,spray:null,hidden:0});
    CITYGAME.current=()=>({plan:G.inBuilding.level?depart:p});
    CONTACT3.move=(actor,dx,dz)=>{
      assert.ok(Math.hypot(dx,dz)<=4.21*TILE/60,'bag travel bounded by current frame');
      actor.x+=dx;actor.y+=dz;
    };
    const s=TIDE_AIRPORT.state();
    const bag=TIDE_AIRPORT.nearby(p).find(r=>r.ref.service==='hideInBag');
    assert.ok(bag&&bag.doorFocus&&TIDE_AIRPORT.use(bag.ref));
    for(let i=0;i<254;i++){advance(1/60);Luggage.update(1/60);}
    assert.ok(!s.luggage.ride&&Math.abs(rat.y/TILE-b.y0-TIDE_T1.feeds[1])<.04,'travel from belt 1 to 2');
    advance(1.1);CITY_NEWS.update();
    assert.ok(!TideChannel.now().breaking,'minor bag ride does not hijack breaking news');
    assert.ok(Luggage.use(false));
    rat.vx=32;advance(1/60);Luggage.update(1/60);
    assert.ok(!s.luggage.ride,'walking releases control immediately');
    const pile=drop(),before=G.pursuit.loss;
    G.poops.push(pile);Luggage.emit('drop',{p:pile});
    assert.ok(s.luggage.belt[2]&&!G.poops.includes(pile)&&G.pursuit.loss===before,'move one paid drop to baggage belt');
    const root=new THREE.Group(),tasks=[];
    Luggage.arrivals(root,tasks);
    Luggage.carousel({group:root,number:2},tasks,d=>[Math.sin(d),Math.cos(d),d],16);
    const step=()=>{for(const fn of tasks)fn(G.t,s);};
    step();advance(.7);step();
    const cargo=root.getObjectByName('无主行李');
    assert.ok(cargo.visible&&root.getObjectByName('鼠先生'));
    const pos=cargo.position.clone();advance(1);step();
    assert.ok(cargo.position.distanceTo(pos)>.1);
    G.inBuilding.level=1;rat.x=(b.x0+18.5)*TILE;rat.y=(b.y0+21)*TILE;
    Luggage.scanner({group:root},tasks,18.5);
    s.cooldown=0;
    assert.ok(!TIDE_AIRPORT.use({airport:true,service:'screen'}));
    assert.ok(TIDE_AIRPORT.use({airport:true,service:'tray'}));
    step();
    assert.ok(root.getObjectByName('鼠类骨架与奶酪').visible);
    Luggage.call();advance(4);Luggage.update(.016);
    assert.ok(UI3.note()[0].includes('身高约十五厘米'));
    assert.ok(Luggage.vip(62,33)&&!Luggage.vip(18,22));
    assert.ok(depart.rooms.some(r=>r.name==='贵宾休息室'));
  }finally{CONTACT3.move=move;CITYGAME.current=current;G.inBuilding=null;}
})();
