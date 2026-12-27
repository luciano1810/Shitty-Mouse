// node tools/checks/verify_wildlife.cjs tools/checks/check_districts.js
(()=>{
  'use strict';
  const dt=1/60;
  const step=n=>{for(let i=0;i<n;i++){G.t+=dt;G.livedTime+=dt;Comedy.update(dt);CITY_NEWS.update();}};
  const finite=obj=>{
    if(!obj)return;
    obj.updateMatrixWorld(true);
    obj.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),'finite matrix: '+(o.name||o.type)));
  };

  R3.init();
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:20,livedTime:20,floor:0,inBuilding:null,inHole:false,
    news:[],killfeed:[],fires:[],foods:[],cars:[],npcs:[],cats:[],owners:[],poops:[],items:[],quest:null});
  Object.assign(rat,{x:50*TILE,y:47*TILE,ang:0,hero:'rat',deck:null,hidden:0,inv:2,dashT:0,gut:80});

  PURSUIT.reset();Casebook.reset();DistrictPlay.reset();DistrictPlay.mountVenues();Burrow.reset();

  // 1. Verify permanent props built across all 7 districts + South Quay worksite
  const allProps=DistrictPlay.props();
  for(const kind of ['pigeons','teapot','pollen','cinema','shutter','durianRack','sprinkler','seesaw','trashStation','sewerVisual',
                     'newsVan','artPedestal','insSign','basketball','flourSack','hedgeMaze',
                     'dinoFossil','hospitalBed','lakeFountain','quietBoard',
                     'conveyorBelt','magnetCrane','cryoValve','wetConcrete','portaPotty','towerCraneCtrl','siteMegaphone',
                     'fishTank','champagnePier','foghorn',
                     'operaGong','saltPile','fishNetTrap',
                     'birdStation','waveTank','reedBounce',
                     'morseKey','vinylDeck','sailWindmill',
                     'lifeboatSled','weatherBalloon','anglerBucket',
                     'windTunnel','conductor','cuckooClock',
                     'hazmatInflate','glowMicrowave']){
    assert.ok(allProps.some(p=>p.kind===kind),'should build permanent prop: '+kind);
  }
  // The civic-park stadium retains its parcel key across venue renames.
  const gymBld=CITY3D.getBuilding(JinghuSite.stadium);
  assert.ok(gymBld.stadium&&gymBld.floors.some(f=>f.program==='gym')&&
    gymBld.floors.some(f=>f.program==='pitch'),'镜湖足球场 has training and match floors');
  const archBld=CITY3D.allBuildings.find(b=>b.name==='市政档案馆');
  assert.ok(archBld&&archBld.floors.some(f=>f.work),'市政档案馆 unlocked office work');
  const holes=DistrictPlay.holes();
  assert.equal(holes.length,5,'should register 5 sewer holes (3 west + 2 sail-north)');

  const flocks=allProps.filter(p=>p.kind==='pigeons');
  assert.equal(flocks.length,3);
  for(const p of flocks){
    assert.ok(!isRoadCell(Math.floor(p.x/TILE),Math.floor(p.y/TILE)));
    assert.ok(!isBlockedAt(p.x,p.y,1.4*TILE),'whole flock fits on walkable ground');
  }
  const flock=flocks[0], lead=flock.mesh.birds[0];
  rat.x=flock.x;rat.y=flock.y;
  const offer=DistrictPlay.offer();
  assert.equal(offer?.ref,flock);
  assert.ok(DistrictPlay.use(offer));
  step(1);
  assert.ok(lead.visible&&lead.position.y<.15,'no teleport on takeoff');
  step(35);
  assert.ok(lead.position.y>1&&lead.position.x>1&&flock.mesh.drop.visible);
  assert.ok(!G.poops.some(p=>p.pigeon));
  step(32);
  const deposits=G.poops.filter(p=>p.pigeon);
  assert.equal(deposits.length,1);
  assert.ok(deposits[0].grip>0&&poopRadius3(deposits[0])>=1);
  assert.ok(!flock.mesh.drop.visible&&!DistrictPlay.use(offer));
  assert.ok(!isBlockedAt(flock.x,flock.y,12));
  finite(flock.mesh);
  rat.x=50*TILE;rat.y=47*TILE;

  // 2. Verify district random events spawn, animate cleanly, and disrupt via interaction
  const specs=[
    ['oldtown','hygiene_award',50,47],
    ['oldtown','steamer_stall',52,47],
    ['oldtown','quilt_line',54,47],
    ['commercial','inflatable_cat',260,225],
    ['commercial','nightmarket_tasting',265,225],
    ['commercial','street_busker',270,225],
    ['residential-west','square_dance',150,250],
    ['residential-west','dog_leash_tangle',114,168],
    ['residential-west','matchmaking_corner',160,260],
    ['downtown','ribbon_cut',620,180],
    ['downtown','coffee_relay',630,190],
    ['downtown','soap_bubble',640,185],
    ['residential-mid','chess_disaster',390,410],
    ['residential-mid','school_balloons',395,425],
    ['residential-mid','viaduct_top',300,340],
    ['civic-park','taichi_squad',730,490],
    ['civic-park','lake_wedding',720,480],
    ['civic-park','goose_patrol',740,495],
    ['industrial','forklift_drift',140,580],
    ['industrial','paint_spill',160,590],
    ['industrial','blindbox_qc',180,585],
    ['waterfront','fish_escape',960,210],
    ['waterfront','crab_auction',940,350],
    ['waterfront','seagull_raid',950,360],
    ['cape-village','dried_fish',340,830],
    ['cape-village','sandcastle_contest',350,840],
    ['cape-village','shrimp_paste',360,835],
    ['cape-park','birdwatching_masters',755,825],
    ['cape-park','wetland_sketch',745,830],
    ['cape-park','camping_mattress',760,835],
    ['cape-strand','cliff_meditation',960,760],
    ['cape-strand','wig_escape',980,800],
    ['cape-strand','tidal_selfie',970,890],
    ['sail-north','rc_regatta',1300,150],
    ['sail-north','kindergarten_walk',1330,120],
    ['sail-north','windchime_alley',1360,140],
    ['sail-city','symphony_tuba',1300,380],
    ['sail-city','robot_launch',1350,360],
    ['sail-city','art_heist_swap',1280,340],
    ['sail-energy','zero_days_sign',1474,146],
    ['sail-energy','geiger_panic',1490,126],
    ['sail-quay','delay_lunchbox',1320,620],
    ['sail-quay','vip_honor_guard',1290,680]
  ];
  for(const [distId,evId,tx,tz] of specs){
    const pt={x:tx*TILE,y:tz*TILE};
    rat.x=pt.x;rat.y=pt.y;
    const n=spawnNPC('commuter',tx+1,tz);
    const c=makeCat('orange',tx-1,tz,0);
    G.npcs.push(n);G.cats=[c];
    const ev=DistrictPlay.debugSpawn(distId,evId,pt);
    assert.ok(ev&&ev.id===evId,'spawned '+evId);
    finite(ev.mesh);
    const offer=DistrictPlay.offer();
    assert.ok(offer&&offer.isEvent&&offer.ref===ev,'offer matches '+evId);
    assert.ok(DistrictPlay.use(offer),'use disrupted '+evId);
    assert.ok(ev.disrupted,evId+' marked disrupted');
    step(15);
    finite(ev.mesh);
    NpcRoster.remove(G.npcs,n);
  }

  // 3. Verify permanent gags + Commercial challenge ('commercial')
  const cinemaProp=allProps.find(p=>p.kind==='cinema');
  assert.ok(cinemaProp,'has outdoor cinema prop');
  rat.x=cinemaProp.x;rat.y=cinemaProp.y;
  const offerCin=DistrictPlay.offer();
  assert.ok(offerCin&&DistrictPlay.use(offerCin),'triggered cinema shadow rat');
  assert.ok(cinemaProp.mesh.shadowRat.visible,'giant shadow rat visible on screen');
  finite(cinemaProp.mesh);
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='commercial')[3],'commercial challenge completed');

  // 4. Verify West challenge ('west'): sprinkler soak + event + sewer hole
  const spr=allProps.find(p=>p.kind==='sprinkler');
  assert.ok(spr,'has garden sprinkler');
  rat.x=spr.x;rat.y=spr.y;
  const cat=makeCat('orange',spr.x/TILE+.8,spr.y/TILE,0);
  G.cats=[cat];
  const offerSpr=DistrictPlay.offer();
  assert.ok(offerSpr&&DistrictPlay.use(offerSpr),'triggered sprinkler');
  step(5);
  assert.ok(cat.stun>2,'cat stunned & soaked by sprinkler');
  // Enter west sewer hole
  const h=holes[0];
  rat.x=h.x;rat.y=h.y;
  DistrictPlay.emit('hole',{});
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='west')[3],'west challenge completed');

  // 4b. Verify Downtown challenge ('downtown'): newsVan + artPedestal + event
  const van=allProps.find(p=>p.kind==='newsVan');
  const art=allProps.find(p=>p.kind==='artPedestal');
  const sign=allProps.find(p=>p.kind==='insSign');
  assert.ok(van&&art&&sign,'downtown permanent gags exist');
  rat.x=van.x;rat.y=van.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered newsVan');
  rat.x=art.x;rat.y=art.y;
  const guard={x:art.x,y:art.y,floor:0,role:'police',cooldown:0};
  G.pursuit.units.push(guard);
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered artPedestal');
  assert.ok(PURSUIT.checkSlip(guard,.25)&&guard.slipT===3.75&&guard.cooldown===5,
    '城区机关命中后，追捕循环应暂停行动并保留额外冷却');
  NpcRoster.remove(G.pursuit.units,guard);
  rat.x=sign.x;rat.y=sign.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered insSign');
  assert.ok(sign.mesh.bad.visible,'insSign flipped to 绝不赔付');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='downtown')[3],'downtown challenge completed');

  // 4c. Verify Banyan challenge ('banyan'): event + basketball dunk + flourSack
  const hoop=allProps.find(p=>p.kind==='basketball');
  const flour=allProps.find(p=>p.kind==='flourSack');
  const maze=allProps.find(p=>p.kind==='hedgeMaze');
  assert.ok(hoop&&flour&&maze,'residential-mid permanent gags exist');
  rat.x=hoop.x;rat.y=hoop.y;
  const hoopCat=makeCat('orange',hoop.x/TILE+2,hoop.y/TILE,0);
  G.cats=[hoopCat];
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered basketball dunk');
  assert.ok(hoopCat.stun>2,'basketball dunk stunned cat');
  rat.x=flour.x;rat.y=flour.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered flourSack');
  rat.x=maze.x;rat.y=maze.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered hedgeMaze');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='banyan')[3],'banyan challenge completed');

  // 4d. Verify Civic-Park challenge ('mirror'): fossil + fountain/bed + event
  const fossil=allProps.find(p=>p.kind==='dinoFossil');
  const bed=allProps.find(p=>p.kind==='hospitalBed');
  const fount=allProps.find(p=>p.kind==='lakeFountain');
  const quiet=allProps.find(p=>p.kind==='quietBoard');
  assert.ok(fossil&&bed&&fount&&quiet,'civic-park permanent gags exist');
  rat.x=fossil.x;rat.y=fossil.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered dinoFossil');
  rat.x=fount.x;rat.y=fount.y;
  G.cats=[makeCat('orange',fount.x/TILE+1,fount.y/TILE,0)];
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered lakeFountain');
  rat.x=bed.x;rat.y=bed.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered hospitalBed');
  rat.x=quiet.x;rat.y=quiet.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered quietBoard');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='mirror')[3],'mirror challenge completed');

  // 4e. Verify Industrial challenge ('industrial') + 4 worksite gags + SITE3 column/machine fix
  const conv=allProps.find(p=>p.kind==='conveyorBelt');
  const mag=allProps.find(p=>p.kind==='magnetCrane');
  const cryo=allProps.find(p=>p.kind==='cryoValve');
  assert.ok(conv&&mag&&cryo,'industrial permanent gags exist');
  rat.x=conv.x;rat.y=conv.y;
  G.cats=[makeCat('orange',conv.x/TILE+1,conv.y/TILE,0)];
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered conveyorBelt');
  rat.x=mag.x;rat.y=mag.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered magnetCrane');
  rat.x=cryo.x;rat.y=cryo.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered cryoValve');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='industrial')[3],'industrial challenge completed');
  for(const k of ['wetConcrete','portaPotty','towerCraneCtrl','siteMegaphone']){
    const pr=allProps.find(p=>p.kind===k);
    assert.ok(pr,'worksite gag exists: '+k);
    rat.x=pr.x;rat.y=pr.y;
    assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered worksite gag: '+k);
  }
  // Test SITE3.build + machine operate & 4-column smash collapse
  const siteRoot=new THREE.Group();
  SITE3.build(siteRoot);
  CITYPARTS.commit();
  const st=SITE3.state();
  assert.ok(st.vehicles.length===6&&st.columns.length>=4,'worksite has 6 vehicles and >=4 columns');
  const v0=st.vehicles[0];
  rat.x=(v0.chassis.x0-.5)*TILE;rat.y=((v0.chassis.z0+v0.chassis.z1)*.5)*TILE;rat.siteY=st.grade;
  const nearMach=SITE3.nearby().find(a=>a.ref?.machine===v0);
  assert.ok(nearMach,'SITE3.nearby detects machine reliably');
  assert.ok(SITE3.operate(v0),'SITE3.operate succeeds');
  for(let i=0;i<4;i++){
    const col=st.columns[i];
    rat.x=(col.box.x0-.4)*TILE;rat.y=(col.box.z0-.4)*TILE;rat.siteY=st.grade;
    assert.ok(SITE3.nearby().some(a=>a.ref?.column===col),'SITE3.nearby detects ground column '+i);
    assert.ok(SITE3.smashColumn(col),'SITE3.smashColumn succeeds '+i);
  }
  assert.ok(SITE3.state().collapsed,'smashing 4 columns collapses the 5F worksite frame');

  // 4f. Verify Waterfront challenge ('waterfront'): fishTank + foghorn/champagne + event
  const tank=allProps.find(p=>p.kind==='fishTank');
  const horn=allProps.find(p=>p.kind==='foghorn');
  const champ=allProps.find(p=>p.kind==='champagnePier');
  assert.ok(tank&&horn&&champ,'waterfront permanent gags exist');
  rat.x=tank.x;rat.y=tank.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered fishTank');
  rat.x=horn.x;rat.y=horn.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered foghorn');
  rat.x=champ.x;rat.y=champ.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered champagnePier');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='waterfront')[3],'waterfront challenge completed');

  // 4g. Verify Cape-Village challenge ('village'): operaGong + salt/net + event
  const gong=allProps.find(p=>p.kind==='operaGong');
  const salt=allProps.find(p=>p.kind==='saltPile');
  const net=allProps.find(p=>p.kind==='fishNetTrap');
  assert.ok(gong&&salt&&net,'cape-village permanent gags exist');
  rat.x=gong.x;rat.y=gong.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered operaGong');
  rat.x=net.x;rat.y=net.y;
  G.cats=[makeCat('orange',net.x/TILE+1,net.y/TILE,0)];
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered fishNetTrap');
  rat.x=salt.x;rat.y=salt.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered saltPile');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='village')[3],'village challenge completed');

  // 4h. Verify Cape-Park challenge ('cape') + articulated animated White Egrets
  const bs=allProps.find(p=>p.kind==='birdStation');
  const wt=allProps.find(p=>p.kind==='waveTank');
  const rb=allProps.find(p=>p.kind==='reedBounce');
  assert.ok(bs&&wt&&rb,'cape-park permanent gags exist');
  assert.ok(bs.mesh.birds.length===3,'birdStation has 3 articulated egrets');
  const eg0=bs.mesh.birds[0];
  assert.ok(eg0.wingL&&eg0.wingR&&eg0.neck&&eg0.legL&&eg0.legR,'egret has articulated wings, neck and legs');
  const prevNeck=eg0.neck.rotation.y, prevWing=eg0.wingL.rotation.z;
  step(20);
  assert.ok(eg0.neck.rotation.y!==prevNeck,'egret animates head/neck while wading');
  rat.x=bs.x;rat.y=bs.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered birdStation');
  step(1);
  assert.ok(eg0.position.y>0&&eg0.position.y<.25);
  step(15);
  assert.ok(eg0.position.y>1.5&&eg0.wingL.rotation.z!==prevWing,'egrets take off and flap wings smoothly');
  finite(bs.mesh);
  rat.x=wt.x;rat.y=wt.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered waveTank');
  rat.x=rb.x;rat.y=rb.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered reedBounce');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='cape')[3],'cape challenge completed');

  // 4i. Verify Cape-Strand challenge ('strand'): morseKey + vinylDeck + event
  const mk=allProps.find(p=>p.kind==='morseKey');
  const vd=allProps.find(p=>p.kind==='vinylDeck');
  const wm=allProps.find(p=>p.kind==='sailWindmill');
  assert.ok(mk&&vd&&wm,'cape-strand permanent gags exist');
  rat.x=mk.x;rat.y=mk.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered morseKey');
  rat.x=vd.x;rat.y=vd.y;
  G.cats=[makeCat('orange',vd.x/TILE+1,vd.y/TILE,0)];
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered vinylDeck');
  rat.x=wm.x;rat.y=wm.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered sailWindmill');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='strand')[3],'strand challenge completed');

  // 4j. Verify Sail-North challenge ('sailNorth'): weatherBalloon + lifeboat/angler + event
  const wb=allProps.find(p=>p.kind==='weatherBalloon');
  const lb=allProps.find(p=>p.kind==='lifeboatSled');
  const ab=allProps.find(p=>p.kind==='anglerBucket');
  assert.ok(wb&&lb&&ab,'sail-north permanent gags exist');
  rat.x=wb.x;rat.y=wb.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered weatherBalloon');
  rat.x=lb.x;rat.y=lb.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered lifeboatSled');
  rat.x=ab.x;rat.y=ab.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered anglerBucket');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='sailNorth')[3],'sailNorth challenge completed');

  // 4k. Verify Sail-City challenge ('sailCity'): windTunnel + conductor/cuckoo + event
  const tun=allProps.find(p=>p.kind==='windTunnel');
  const cond=allProps.find(p=>p.kind==='conductor');
  const cuck=allProps.find(p=>p.kind==='cuckooClock');
  assert.ok(tun&&cond&&cuck,'sail-city permanent gags exist');
  rat.x=tun.x;rat.y=tun.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered windTunnel');
  rat.x=cuck.x;rat.y=cuck.y;
  G.cats=[makeCat('orange',cuck.x/TILE+1,cuck.y/TILE,0)];
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered cuckooClock');
  step(8);
  assert.ok(cuck.mesh.cuckoo.visible,'cuckoo bird popped out');
  finite(cuck.mesh);
  rat.x=cond.x;rat.y=cond.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered conductor');
  assert.ok(Casebook.snapshot().challenges.find(r=>r[0]==='sailCity')[3],'sailCity challenge completed');

  // 4l. Verify Sail-Energy non-lethal gags
  const haz=allProps.find(p=>p.kind==='hazmatInflate');
  const mic=allProps.find(p=>p.kind==='glowMicrowave');
  assert.ok(haz&&mic,'sail-energy permanent gags exist');
  rat.x=haz.x;rat.y=haz.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered hazmatInflate');
  rat.x=mic.x;rat.y=mic.y;
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered glowMicrowave');

  // 4m. Verify Metro Platform & Cabin Random Encounters (busker, rush_door, cabin_swing)
  const prevRailActive=BAYRAIL.active, prevRailState=Tide.railState;
  const fakeCar=new THREE.Object3D();
  fakeCar.position.set(100,4,100);
  fakeCar.fittings={};
  fakeCar.rotation.set(0,.35,0,'YXZ');
  fakeCar.updateMatrixWorld(true);
  let curRailMode='platform';
  BAYRAIL.active=()=>true;
  const stop={...CITY3D.stationIndex.stops.find(s=>!s.island),platformSpace:CONTACT3.localSpace()};
  const line=CITY3D.stationIndex.lineOf(stop);
  const platform=line.at(stop.s,4);
  platform.y+=RailSection.station.platformY;
  // 乘客站位都空闲但推车撞柱，必须拒绝全组。移走立柱后原位才可用。
  const pole={broken:false};
  const cabin=RailCabin.space(fakeCar);
  cabin.box(.15,-.1,.06,.06,0,1.9,true,pole);
  rat.x=105*TILE;rat.y=100*TILE;
  const spec=MetroEvents.metro_cabin_swing;
  const onlyCar={mode:'train',train:{cars:[fakeCar]}};
  const fitsTrolley=()=>StreetModels.assemble(spec,spec.npcs,spec.build,shape=>metroEncounterSite(spec,onlyCar,shape));
  assert.ok(!fitsTrolley(),'手推车与立柱重叠时延后整组出场');
  pole.broken=true;
  assert.equal(fitsTrolley().spot.car,fakeCar,'清场后同一个过道可以容纳整组奇遇');
  const passengers=BAYRAIL.actors().people;
  const floorPoint=RailTrain.floorPoint(fakeCar,0,0);
  const rider={x:floorPoint.x*TILE,y:floorPoint.z*TILE,deckY:floorPoint.y,railCar:fakeCar};
  passengers.push(rider);
  assert.ok(!fitsTrolley(),'车厢里已有乘客时不能把推车放在其身上');
  rider.railCar={};
  assert.ok(fitsTrolley(),'投影相同的另一车厢不占本车的空间');
  passengers.pop();
  const flame={x:rider.x,y:rider.y,base:rider.deckY,scope:'metro',r:18,life:5};
  G.fires.push(flame);
  assert.ok(!fitsTrolley(),'着火的过道不得生成奇遇');
  flame.base+=6;
  assert.ok(fitsTrolley(),'上层火源不能封锁本车过道');
  G.fires.pop();
  const localTrain={line,cars:[fakeCar,{},{}]};
  Tide.railState=()=>({mode:curRailMode,y:platform.y,st:stop,dir:1,along:RailSection.profile.spacing,
    train:curRailMode==='train'?localTrain:null});
  for(const [mId,mode] of [['metro_busker','platform'],['metro_rush_door','platform'],['metro_cabin_swing','train']]){
    curRailMode=mode;
    rat.x=(mode==='train'?105:platform.x)*TILE;rat.y=(mode==='train'?100:platform.z)*TILE;
    const mev=DistrictPlay.debugMetro(mId,mode==='train'?null:
      {x:rat.x,y:rat.y,baseY:platform.y,yaw:Math.atan2(-platform.dz,platform.dx)});
    assert.equal(mev.mesh.parent.parent,R3.scene,'现场实际挂在游戏场景 '+mId);
    assert.ok(Array.isArray(mev.npcs)&&mev.npcs.length>=3,'metro event spawned real EventNPCs: '+mId);
    const railBuf=BAYRAIL.actors().people;EventNPCs.syncRail(1/30,railBuf);
    assert.ok(railBuf.includes(mev.npcs[0]),'EventNPCs.syncRail feeds metro EventNPCs into transit.people: '+mId);
    if(mode==='train'){
      const checkDeck=()=>{
        const expected=(x,z)=>new THREE.Vector3(x,.587,z).applyQuaternion(fakeCar.quaternion).add(fakeCar.position);
        const cart=expected(mev.localX,mev.localZ);
        assert.ok(mev.mesh.position.distanceTo(cart)<1e-6,'trolley on cabin floor');
        rat.x=cart.x*TILE;rat.y=cart.z*TILE;
        const a=DistrictPlay.metroOffer().anchor;
        assert.ok(Math.hypot(a.x-cart.x,a.base-cart.y,a.z-cart.z)<1e-6,'prompt follows current car pose');
        for(const n of mev.npcs){
          const {dx,dz}=n.eventNpc.followOffset,v=expected(dx,dz);
          assert.ok(Math.hypot(n.x/TILE-v.x,n.deckY-v.y,n.y/TILE-v.z)<1e-6,'rider on cabin floor');
        }
      };
      checkDeck();
      mev.npcs[0].stun=1;
      fakeCar.position.set(104,5,102);
      fakeCar.rotation.set(0,.65,.08);
      fakeCar.updateMatrixWorld(true);
      DistrictPlay.syncMetroCar();
      EventNPCs.syncRail(dt,railBuf);
      checkDeck();

      // 连续跨过多个三帧缓存周期，验证真正交给 HUD 的屏幕坐标。
      const prevTarget=BAYRAIL.target;
      const cam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.035,340);
      C3.init(cam);
      try{
        BAYRAIL.target=DistrictPlay.metroOffer;
        for(let frame=0;frame<12;frame++){
          fakeCar.position.x+=.32;
          fakeCar.position.z+=.12;
          DistrictPlay.syncMetroCar();
          EventNPCs.syncRail(dt,railBuf);
          rat.x=mev.x;rat.y=mev.y;
          cam.position.set(mev.x/TILE,mev.baseY+.65,mev.y/TILE+3);
          cam.updateMatrixWorld(true);
          FocusView.update();
          const focus=Tide.focus;
          assert.equal(focus?.label,mev.label,'moving train retains trolley prompt');
          assert.ok(Math.abs(focus.screen.x-innerWidth*.5)<.01&&Math.abs(focus.screen.y-innerHeight*.5)<.01,
            'co-moving prompt stays centered on frame '+frame);
        }
        BAYRAIL.target=()=>null;
        FocusView.update();
        assert.equal(Tide.focus,null,'rail prompt clears on the first frame out of reach');
      }finally{
        BAYRAIL.target=prevTarget;
      }
    }
    rat.x=mev.x;rat.y=mev.y;
    const neighbor={x:mev.x,y:mev.y,deckY:mev.baseY,railCar:localTrain.cars[2],state:'walk'};
    railBuf.push(neighbor);
    const wrongSpace={fromRat:true,floor:0,x:mev.x,y:mev.y,deckY:mev.baseY,railCar:neighbor.railCar};
    DistrictPlay.emit('drop',{p:wrongSpace});
    assert.ok(!mev.disrupted,'相同投影下另一车厢的污迹不触发 '+mId);
    const offer=DistrictPlay.metroOffer();
    assert.ok(offer&&offer.isMetroEvent,'metroOffer returns prompt for '+mId);
    if(mode==='train'){
      const guest=mev.npcs[1],saved=guest.bubble;
      guest.bubble={txt:'到站了！',life:2};
      Object.assign(neighbor,{rail:true,x:guest.x,y:guest.y,deckY:guest.deckY});
      neighbor.railCanSee=BAYRAIL.reachable(Tide.railState(),neighbor);
      neighbor.bubble={txt:'隔壁车厢',life:2};
      C3.camera.position.set(guest.x/TILE,guest.deckY+1.7,guest.y/TILE+3);
      C3.camera.updateMatrixWorld(true);
      const speech=visibleSpeech(C3.camera);
      assert.ok(speech.some(b=>b.txt===guest.bubble.txt&&Math.abs(b.sx-innerWidth/2)<.1),
        '移动后同车厢乘客的对白仍跟随本人');
      assert.ok(!speech.some(b=>b.txt===neighbor.bubble.txt),'相邻车厢不能串出对白');
      guest.bubble=saved;
      DistrictPlay.emit('drop',{p:{...wrongSpace,railCar:mev.car}});
      assert.ok(!DistrictPlay.metroOffer(),'同车厢污迹触发后不再显示交互');
    }else assert.ok(DistrictPlay.metroUse(),'metroUse disrupts '+mId);
    assert.ok(mev.disrupted,'metro event disrupted: '+mId);
    assert.equal(neighbor.state,'walk','nearby occupants in a different car are unaffected');
    railBuf.pop();
    assert.ok(mev.npcs.every(n=>n.state==='slip'),'impact passed to the actual cast');
    if(mode==='train'){
      const guest=mev.npcs[0],v=new THREE.Vector3();
      let sliding=false;
      for(let i=0;i<270;i++){
        fakeCar.position.z+=.2;
        fakeCar.rotation.set(.115*Math.sin(i/36),i/60,.085*Math.cos(i/28),'YXZ');
        fakeCar.updateMatrixWorld(true);
        EventNPCs.syncRail(dt,railBuf);
        fakeCar.worldToLocal(v.set(guest.x/TILE,guest.deckY,guest.y/TILE));
        assert.ok(Math.abs(v.y-RailSection.carriage.carFloor)<1e-6,'guest stays on moving cabin floor');
        if(guest.railFall?.body){
          sliding||=Math.abs(v.x-guest.eventNpc.followOffset.dx)>.05;
          assert.ok(FallBody.clear(RailCabin.space(fakeCar),guest.railFall.body,v.x,v.z),'guest clears poles and seats');
        }
      }
      assert.ok(sliding&&!guest.railFall&&guest.state==='walk','guest slides, stands and rejoins the act');
      assert.equal(Passengers.riding(guest),fakeCar);
    }
    if(mId==='metro_busker')assert.ok(mev.mesh.poopInCase.visible,'busker case received poop');
    step(8);
    finite(mev.mesh);
  }
  BAYRAIL.active=prevRailActive;
  Tide.railState=prevRailState;
  step(2);

  // 4o. Verify WorldEncounters (all 60 roving / weather / time / indoor / street events + 16 daily themes + spaced 2x/3x concurrency)
  assert.ok(typeof WorldEncounters!=='undefined','WorldEncounters loaded');
  const weIds=WorldEncounters.ids();
  assert.equal(weIds.length,60,'60 WorldEncounters registered');
  assert.equal(WorldEncounters.themes().length,16,'16 daily city themes registered');
  // Test 2 simultaneous outdoor encounters (and 3 under chaos_overload) kept well spaced
  G.inBuilding=null;
  WorldEncounters.setTheme('delivery_free');
  const sim1=WorldEncounters.debugSpawn('roving_sprinkler',{x:40*TILE,y:40*TILE,yaw:0,baseY:0});
  const sim2=WorldEncounters.debugSpawn('street_claw_machine',{x:80*TILE,y:40*TILE,yaw:0,baseY:0});
  assert.equal(WorldEncounters.activeList().length,2,'2 outdoor encounters run simultaneously');
  assert.ok(sim1&&sim2,'both concurrent encounters spawned');
  WorldEncounters.setTheme('chaos_overload');
  const sim3=WorldEncounters.debugSpawn('street_drone_show',{x:120*TILE,y:40*TILE,yaw:0,baseY:0});
  assert.equal(WorldEncounters.activeList().length,3,'3 outdoor encounters run under chaos_overload');
  assert.ok(sim3,'3rd concurrent encounter spawned under chaos_overload');
  const prevInB=G.inBuilding;
  // 用独立行程车辆的真实车身横放在路线前方。和正式运行一样从所在街面登记、移除。
  function crossTraffic(v,distance,frames){
    const {len,wid}=RoadFleet.dimensions.sedan;
    const car=ScriptedTraffic.enter({
      kind:'sedan',w:len*TILE,h:wid*TILE,ang:-v.yaw,
      x:v.x+Math.sin(v.yaw)*distance*TILE,y:v.y+Math.cos(v.yaw)*distance*TILE
    });
    step(frames);
    ScriptedTraffic.remove(car);
  }
  for(const id of weIds){
    const isIndoor=id.startsWith('indoor_');
    G.inBuilding=isIndoor?{id:'b-test',level:0,building:{use:'restaurant',kind:'shop',name:'测试店'}}:null;
    rat.x=52*TILE;rat.y=52*TILE;
    const wev=WorldEncounters.debugSpawn(id,{x:52*TILE,y:52*TILE,yaw:0,baseY:0});
    assert.ok(wev&&wev.mesh,'spawned WorldEncounter '+id);
    step(5);
    finite(wev.mesh);
    rat.x=wev.x;rat.y=wev.y;
    const woff=WorldEncounters.offer();
    assert.ok(woff&&woff.kind==='worldEncounter','WorldEncounters.offer returns prompt for '+id);
    assert.ok(WorldEncounters.use(woff),'WorldEncounters.use disrupts '+id);
    assert.ok(wev.disrupted,'WorldEncounter disrupted: '+id);
    if(id==='roving_bots_deadlock'){
      assert.ok(Array.isArray(wev.bots)&&wev.bots.length===2,'roving_bots_deadlock spawns 2 physics-driven runaway bots');
      crossTraffic(wev.bots[0],1.5,15);
      assert.ok(wev.bots[0].crashed,'runaway delivery bot physically crashes on collision instead of clipping');
      assert.ok(wev.bots[0].mesh.eyesErr.visible,'blinded bot displays red error eyes');
    }
    if(id==='street_driving_school'||id==='roving_sprinkler'||id==='roving_armored_cash'){
      crossTraffic(wev,1.6,18);
      assert.ok(wev.crashed,'runaway vehicle physically crashes on collision: '+id);
    }
    step(8);
    finite(wev.mesh);
  }
  G.inBuilding=prevInB;
  step(2);
  // Test insurance_audit theme 1.5x satirical quote multiplier
  WorldEncounters.setTheme('delivery_free');
  const baseAmt=Satire.attachment().find(q=>q[0]==='冠军犬尊严与造型重塑费')[1];
  WorldEncounters.setTheme('insurance_audit');
  const auditAmt=Satire.attachment().find(q=>q[0]==='冠军犬尊严与造型重塑费')[1];
  assert.equal(auditAmt,Math.round(baseAmt*1.5),'insurance_audit theme inflates satirical quotes 1.5x');
  WorldEncounters.setTheme('delivery_free');

  // 4p. Verify EventNPCs unified G.npcs integration & registered AI behaviors
  assert.ok(typeof EventNPCs!=='undefined','EventNPCs loaded');
  assert.deepEqual(EventNPCs.aiModes().sort(),[
    'pitchman','photographer','boss_lecture','slacker_worker','queue_mob',
    'protester','fleeing_scammer','cat_blocker','sweeper_rival','performer',
    'seated_victim','mover_slacker','chaser_guard','elder_echo','medical_chase',
    'rider_passenger','story_guard','native'
  ].sort(),'event NPC AI modes registered');
  // Permanent prop NPCs (newsVan reporter & anglerBucket angler) are real G.npcs
  const nvProp=DistrictPlay.props().find(p=>p.kind==='newsVan');
  const abProp=DistrictPlay.props().find(p=>p.kind==='anglerBucket');
  assert.ok(nvProp?.npcs?.length===1&&G.npcs.includes(nvProp.npcs[0]),'newsVan reporter is a real G.npcs actor');
  assert.ok(abProp?.npcs?.length===1&&G.npcs.includes(abProp.npcs[0]),'anglerBucket angler is a real G.npcs actor');
  // District event spawns real G.npcs
  const chessEv=DistrictPlay.debugSpawn('residential-mid','chess_disaster',{x:54*TILE,y:54*TILE});
  assert.ok(chessEv&&chessEv.npcs&&chessEv.npcs.length>=3,'chess_disaster spawns real EventNPCs');
  assert.ok(G.npcs.includes(chessEv.npcs[0])&&chessEv.npcs[0].eventNpc.ai==='elder_echo','chess grandpa in G.npcs with elder_echo AI');
  // AI Test 1: cat_blocker (time_night_drunk) actively rushes & stuns nearest cat after disruption
  G.inBuilding=null;
  const drunkEv=WorldEncounters.debugSpawn('time_night_drunk',{x:56*TILE,y:56*TILE,yaw:0,baseY:0});
  assert.ok(drunkEv.npcs.length>=1&&G.npcs.includes(drunkEv.npcs[0]),'time_night_drunk spawns real G.npcs');
  const blocker=drunkEv.npcs[0];
  assert.equal(blocker.eventNpc.ai,'cat_blocker','programmer uses cat_blocker AI');
  const testCat=makeCat('orange',blocker.x/TILE+1.2,blocker.y/TILE,0);
  testCat.stun=0;G.cats=[testCat];
  rat.x=drunkEv.x;rat.y=drunkEv.y;
  WorldEncounters.use(WorldEncounters.offer());
  for(let i=0;i<30;i++){G.t+=1/30;updateNPCs(1/30);}
  assert.ok(testCat.stun>0,'cat_blocker AI actively rushed & stunned nearby cat');
  G.cats=[];
  // AI Test 2: protester chases fleeing_scammer (street_sugar_art)
  const wheelEv=WorldEncounters.debugSpawn('street_sugar_art',{x:96*TILE,y:56*TILE,yaw:0,baseY:0});
  const scammer=wheelEv.npcs.find(n=>n.eventNpc.ai==='fleeing_scammer');
  const protester=wheelEv.npcs.find(n=>n.eventNpc.ai==='protester');
  assert.ok(scammer&&protester&&protester.eventNpc.targetNpc===scammer,'protester auto-locked onto group fleeing_scammer');
  const sc0x=scammer.x, sc0y=scammer.y;
  rat.x=wheelEv.x;rat.y=wheelEv.y;
  WorldEncounters.use(WorldEncounters.offer());
  for(let i=0;i<25;i++){G.t+=1/30;updateNPCs(1/30);}
  assert.ok(Math.hypot(scammer.x-sc0x,scammer.y-sc0y)>10,'fleeing_scammer physically fled via updateNPCs');
  // AI Test 3: elder_echo (time_morning_tree) emits echo speech bubble after disruption
  const treeEv=WorldEncounters.debugSpawn('time_morning_tree',{x:136*TILE,y:56*TILE,yaw:0,baseY:0});
  const echoElder=treeEv.npcs[0];
  assert.equal(echoElder.eventNpc.ai,'elder_echo','morning tree elder uses elder_echo AI');
  rat.x=treeEv.x;rat.y=treeEv.y;
  Object.assign(guard,{x:treeEv.x,y:treeEv.y,cooldown:0,slipT:0});
  G.pursuit.units.push(guard);
  WorldEncounters.use(WorldEncounters.offer());
  assert.ok(PURSUIT.checkSlip(guard,.8)&&guard.slipT===3&&guard.cooldown===0,
    '全城奇遇与城区机关使用同一行动计时，保留各自的恢复条件');
  PURSUIT.checkSlip(guard,3);
  assert.equal(guard.slipT,0,'受阻时间结束后允许追捕');
  NpcRoster.remove(G.pursuit.units,guard);
  G.t+=5;echoElder.eventNpc.nextTalk=0;
  updateNPCs(1/30);
  assert.ok(echoElder.bubble&&echoElder.bubble.txt.includes('我健康'),'elder_echo AI emitted satirical echo bubble');
  // AI Test 4: slacker_worker seated -> stands up on disruption (indoor_boss_ppt) & mall guard + 3 plastic mannequins
  G.inBuilding={id:'b-test',level:0,building:{use:'office',kind:'office',name:'测试大厦'}};
  const pptEv=WorldEncounters.debugSpawn('indoor_boss_ppt',{x:52*TILE,y:52*TILE,yaw:0,baseY:0});
  const slacker=pptEv.npcs.find(n=>n.eventNpc.ai==='slacker_worker');
  assert.ok(slacker&&slacker.seatMix===1,'indoor_boss_ppt slacker starts seated');
  rat.x=pptEv.x;rat.y=pptEv.y;
  WorldEncounters.use(WorldEncounters.offer());
  assert.equal(slacker.seatMix,0,'slacker_worker stood up immediately on PPT disruption');
  const mallEv=WorldEncounters.debugSpawn('indoor_mall_mannequin',{x:52*TILE,y:52*TILE,yaw:0,baseY:0});
  assert.equal(mallEv.mesh.dummies.length,3,'mall_mannequin keeps 3 real plastic mannequin props');
  assert.ok(mallEv.npcs.length===1&&G.npcs.includes(mallEv.npcs[0]),'4th sleeping guard is a real G.npcs actor');
  // AI Test 5: medical_chase (indoor_hospital_needle) giant flees while nurse pursues
  const hospEv=WorldEncounters.debugSpawn('indoor_hospital_needle',{x:52*TILE,y:52*TILE,yaw:0,baseY:0});
  const giant=hospEv.npcs.find(n=>n.eventNpc.tag==='giant');
  const nurse=hospEv.npcs.find(n=>n.eventNpc.tag==='nurse');
  assert.ok(giant&&nurse&&nurse.eventNpc.targetNpc===giant,'medical_chase nurse locked onto giant');
  rat.x=hospEv.x;rat.y=hospEv.y;
  WorldEncounters.use(WorldEncounters.offer());
  const g0x=giant.x,g0y=giant.y;
  for(let i=0;i<20;i++){G.t+=1/30;updateNPCs(1/30);}
  assert.ok(Math.hypot(giant.x-g0x,giant.y-g0y)>10,'medical_chase giant physically sprinted away');
  G.inBuilding=null;
  // AI Test 6: Clean teardown leaves zero leaked eventTemp NPCs
  EventNPCs.clearAll();
  assert.equal(G.npcs.filter(n=>n.eventTemp).length,0,'EventNPCs.clearAll leaves zero leaked event NPCs in G.npcs');

  // 4q. Verify outdoor street NPCs keep walking when player is indoors (e.g. looking through a broken wall)
  const testBld=CITY3D.allBuildings.find(b=>!b.airport&&!b.marina&&b.entrance&&b.floors?.length>=1&&b.x1-b.x0>=5&&b.y1-b.y0>=5);
  assert.ok(testBld,'found city building for indoor->outdoor NPC motion check');
  rat.x=(testBld.entrance.x+.5)*TILE;rat.y=(testBld.entrance.y+.5)*TILE;
  const outdoorWalker=spawnNPC('walker',Math.floor(testBld.entrance.x),Math.floor(testBld.entrance.y),{seed:99101});
  outdoorWalker.x=(testBld.entrance.x+1.5)*TILE;outdoorWalker.y=(testBld.entrance.y+2.5)*TILE;
  outdoorWalker.state='walk';outdoorWalker.post=null;outdoorWalker.restT=0;
  const outdoorNotice=spawnNPC('commuter',Math.floor(testBld.entrance.x),Math.floor(testBld.entrance.y),{seed:99102});
  outdoorNotice.x=(testBld.entrance.x-1.5)*TILE;outdoorNotice.y=(testBld.entrance.y+2.5)*TILE;
  outdoorNotice.state='notice';outdoorNotice.post=null;outdoorNotice.restT=0;
  G.npcs.push(outdoorWalker,outdoorNotice);
  WorldManager.enter(testBld,0,{x0:testBld.x0,y0:testBld.y0,w:testBld.x1-testBld.x0,h:testBld.y1-testBld.y0,program:'shop',objs:[],free:[{x:testBld.x0+1,y:testBld.y0+1}],spawn:{x:(testBld.x0+1.5)*TILE,y:(testBld.y0+1.5)*TILE}});
  G.inBuilding={id:testBld.id,level:0,building:testBld};
  const savedIndoorNpcs=G.npcs;
  const savedIndoorMap=MAP[0];
  const w0x=outdoorWalker.x,w0y=outdoorWalker.y,w0p=outdoorWalker.stepPhase||0;
  const n0x=outdoorNotice.x,n0y=outdoorNotice.y;
  for(let i=0;i<45;i++){G.t+=1/30;WorldManager.tickOutdoor(1/30);}
  assert.equal(G.npcs,savedIndoorNpcs,'tickOutdoor preserves indoor G.npcs reference');
  assert.equal(MAP[0],savedIndoorMap,'tickOutdoor preserves indoor MAP[0] reference');
  assert.equal(G.inBuilding.id,testBld.id,'tickOutdoor preserves G.inBuilding');
  assert.ok(Math.hypot(outdoorWalker.x-w0x,outdoorWalker.y-w0y)>12,'outdoor walker physically moves while player is indoors');
  assert.ok((outdoorWalker.stepPhase||0)!==w0p,'outdoor walker stride phase advances while player is indoors');
  assert.equal(outdoorNotice.state,'walk','outdoor notice NPC relaxes to walk instead of freezing');
  assert.ok(Math.hypot(outdoorNotice.x-n0x,outdoorNotice.y-n0y)>8,'relaxed outdoor NPC resumes moving while player is indoors');
  WorldManager.leave();
  G.inBuilding=null;
  for(const rm of [outdoorWalker,outdoorNotice]){const ix=G.npcs.indexOf(rm);if(ix>=0)G.npcs.splice(ix,1);}

  // 5. Verify satire quotes recorded & dynamic 4-part serial outside Oldtown
  const quotes=Satire.attachment().map(q=>q[0]);
  for(const name of ['精神荣誉受损费','影厅巨幕心理疏导费','相亲简历打捞复印费','剪彩仪式重办费','直播事故公关费','当代艺术品估价费','绝世残局复盘费','太极练功服干洗费','湖畔婚纱精修抠图费','古生物真伪鉴定费','物流重新装箱费','盲盒质检返工费','混凝土返工铲除费','逃逸海鲜回购费','天价误拍撤单违约金','沙堡重建与心理安抚费','长焦镜头洗镜与惊吓费','心灵疗愈重修费','高级定制假发追回费','海事频道误报澄清费','遥控帆船修船与精神损失费','钓鱼佬六小时沉没成本费','交响乐团大号清洗与调音费','发布会机器人重启公关费','安全生产天数清零重绘费','贵宾仪仗误迎道歉费','吉他琴盒精神洗刷费','早高峰公文包夹扁理赔','洒水车KPI达标补偿费','无人车礼貌死锁心理疏导费','租借婚车超时押金纠纷费','大沙发路中工伤认定费','绝对防滑大理石磨合期公关费','雷暴1%电量三连流量折损费','拍菜一小时未动筷情绪补偿费','季度画大饼会议中止损失费','限购特价鸡蛋秩序维护费','零拒赔横幅折叠成零赔公关费','抽象通缉令重绘审稿费','冠军犬尊严与造型重塑费','晨练喊山团复读走偏纠偏费','外卖柜无差别盲盒换餐费','树脂模型龙虾情绪价值折损费','测试环境复现Bug工单处理费','烧烤成本价泄露公关封口费','不可抗鼠力拒绝退币律师费','最后三天清仓拱门延期重印费','科目二教练心理重建费','街头戏法托儿集体解约费','时薪三十铜人辞职违约金','二十四期分期钻戒追猫打捞费','托尼只剪一点点信任修复费','终生会员三个月到期解释费','大堂撑场面空箱子重排费','摆拍四十分钟滤镜重调费','尊重生命晕针壮汉安抚费','消防通道留缝纸条补印费','反诈宣传车尾贷款广告清理费','百万支票背面小字曝光公关费','宠物心理师狩猎自信评估费','行政区落叶界牌重立费','批发苹果高山有机金标补打费','舞狮误拜招租空铺精神损失费','花呗算命一分钱改卦差价费','付费尖叫亭提前治愈退费争议费','抽奖转盘防风磁铁拆卸费','按摩椅深度穴位挽留解锁费','黄牛代购煎饼概不退换公证费','限量最后十杯后厨保密违约金','低空示范欠费返航公关费','移居火星退卡条款遮挡修复费','一克白糖梦想破灭心理费','AI高定西装仓鼠版权费','三百一节教走路仿生示范费','两年未挖坑施工牌除草费','促销小丑提前下班绩效扣款补差','两米能见度政绩合影修图费','猫员工全勤打卡撤销审批费','心静自然凉冷风机断电公关费','拒收扫码找零僵局调解费','睁眼眼罩午休塌陷工伤费','免费电影黑屏留白好评公关费','限定暗黑鼠拿铁涨价公证费','日限半杯咖啡机溢满损耗费','省电不开空调保安惊醒安抚费','五星大堂纯蜡甜品咬痕修复费','私教今日业绩为零截图公关费','自摸清一色惨遭洗牌心理抚慰费']){
    assert.ok(quotes.includes(name),'quote recorded: '+name);
  }

  const p={x:260*TILE,y:225*TILE,floor:0,fromRat:true,type:'banana',fresh:1,grip:3,runny:0,r:14};
  Evidence.begin('drop','香蕉便便',p,{scope:'street',x:260,z:225,where:'骑楼街市'});
  for(let i=0;i<3;i++){
    const walker=spawnNPC('commuter',260+i,225);
    Satire.emit('npcSlip',{n:walker,p,cleaning:false});
  }
  G.t+=20;CITY_NEWS.update();
  const serial=G.news.find(n=>n.topic==='serial');
  assert.ok(serial&&serial.text.startsWith('骑楼街市发现一坨不明物体'),'dynamic district serial news works outside oldtown');

  // 6. Verify targets exist for all new challenges
  assert.ok(DistrictPlay.target('commercial'),'commercial waypoint target');
  assert.ok(DistrictPlay.target('west'),'west waypoint target');
  assert.ok(DistrictPlay.target('downtown'),'downtown waypoint target');
  assert.ok(DistrictPlay.target('banyan'),'banyan waypoint target');
  assert.ok(DistrictPlay.target('mirror'),'mirror waypoint target');
  assert.ok(DistrictPlay.target('industrial'),'industrial waypoint target');
  assert.ok(DistrictPlay.target('waterfront'),'waterfront waypoint target');
  assert.ok(DistrictPlay.target('village'),'village waypoint target');
  assert.ok(DistrictPlay.target('cape'),'cape waypoint target');
  assert.ok(DistrictPlay.target('strand'),'strand waypoint target');
  assert.ok(DistrictPlay.target('sailNorth'),'sailNorth waypoint target');
  assert.ok(DistrictPlay.target('sailCity'),'sailCity waypoint target');

  // Exercise real placement without forced coordinates. Check world-space bounds independently.
  const checkStreet=ev=>{
    assert.ok(Math.hypot(ev.x-rat.x,ev.y-rat.y)>=14*TILE,ev.id+' 靠近玩家生成');
    assert.ok(!onRoad(ev.x,ev.y),ev.id+' anchor on road');
    const box=new THREE.Box3().setFromObject(ev.mesh);
    for(let x=Math.floor(box.min.x);x<=Math.floor(box.max.x);x++){
      for(let z=Math.floor(box.min.z);z<=Math.floor(box.max.z);z++){
        assert.ok(!isRoadCell(x,z),ev.id+' scenery overlaps road');
      }
    }
    for(const n of ev.npcs)assert.ok(!onRoad(n.x,n.y),ev.id+' NPC on road');
  };
  const random=Math.random, savedRat={x:rat.x,y:rat.y,ang:rat.ang};
  let seed=20261219;
  try{
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    Object.assign(G,{floor:0,inBuilding:null});
    Object.assign(rat,{x:49.5*TILE,y:62.5*TILE,ang:0});
    // 已到刷新时间也不能在切区当帧出场。六个相机平面覆盖采样区时不应强塞候选。
    SpawnView.reset();Encounters.reset();DistrictPlay.reset();WorldEncounters.reset();
    const all=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().makeOrthographic(-180,180,180,-180,-180,180));
    G.t+=90;
    Encounters.update(dt);
    assert.equal(WorldEncounters.active(),null,'抵达当帧不新增街头事件');
    assert.equal(DistrictPlay.activeEvent(),null,'跨区时不贴脸补刷');
    const away=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().makeOrthographic(400,500,180,-180,-180,180));
    SpawnView.remember(away,G.t-.1);
    SpawnView.remember(all,G.t);
    assert.equal(WorldEncounters.debugSpawn('street_claw_machine'),null,'当前可见区留空');
    SpawnView.remember(away,G.t+.1);
    assert.equal(WorldEncounters.debugSpawn('roving_wedding_convoy'),null,'刚离开镜头的整支车队也不能突然出现');
    SpawnView.remember(away,G.t+3);
    for(const variant of [seed,73591,49201,1583]){
      seed=variant;
      let streetCount=0,trafficCount=0;
      for(const id of weIds){
        if(id.startsWith('indoor_'))continue;
        WorldEncounters.reset();
        let ev;
        for(let i=0;i<8&&!ev;i++)ev=WorldEncounters.debugSpawn(id);
        assert.ok(ev,'could not place '+id);
        checkStreet(ev);
        if(ev.entry){
          const {length,side}=ev.entry,fx=Math.sin(ev.yaw),fz=Math.cos(ev.yaw);
          assert.ok(onRoad(ev.x+(fx*length+fz*side)*TILE,ev.y+(fz*length-fx*side)*TILE),id+' 无法并入车道');
          trafficCount++;
        }else streetCount++;
      }
      assert.equal(streetCount,40,'包括遛狗和路侧配送机器人');
      assert.equal(trafficCount,7,'机动车均从路侧起步');
    }
    const spray=WorldScene.makeWaterTruckMesh(),other=WorldScene.makeWaterTruckMesh();
    spray.beacon.rotation.y=1;
    spray.spray.visible=false;
    assert.ok(spray.fanL.geometry===other.fanR.geometry&&spray.fanR.material===other.fanL.material&&
      spray.beacon.children[1].geometry===other.beacon.children[1].geometry&&
      other.beacon.rotation.y===0&&other.spray.visible,'水雾和警灯复用模型，每辆车独立开关与旋转');
    const award=DistrictPlay.debugSpawn('oldtown','hygiene_award');
    assert.ok(award,'district random placement');
    checkStreet(award);
    const detail=award.mesh.cart.geometry;
    StreetModels.detail(award.mesh,40);
    assert.ok(award.mesh.cart.geometry.index.count<detail.index.count,'远处推车降低几何细分');
    StreetModels.detail(award.mesh,10);
    assert.equal(award.mesh.cart.geometry,detail,'近景恢复原车模型');
    const next=DistrictPlay.debugSpawn('oldtown','hygiene_award',{x:award.x,y:award.y});
    assert.ok(next.mesh.cart.geometry===detail&&next.mesh.cart!==award.mesh.cart,'共用几何，动画状态独立');
    assert.ok(!award.mesh.parent&&award.npcs.every(n=>!G.npcs.includes(n)),'退场释放模型挂载和原名单中的角色');
    // 试吃可以从路边发现，但不能贴着玩家或摆进车道。
    const tasting=EVENTS.find(e=>e.id==='tasting');
    const foodsBefore=G.foods;
    G.foods=[];
    rat.x=39.5*TILE;
    let spots=[];
    for(let z=7.5;z<90&&spots.length<2;z+=4){
      rat.y=z*TILE;
      spots=SpawnSites.samples();
    }
    assert.ok(tasting.when({spots}),'老城路旁能找到试吃空地');
    Encounters.reset();Encounters.update(dt);
    assert.ok(!tasting.when(eventScene()),'传送当帧不能在身边刷新试吃');
    G.t+=7;SpawnView.remember(all,G.t);
    assert.ok(!tasting.when(eventScene()),'视野内没有试吃落点');
    SpawnView.remember(away,G.t+.5);
    assert.ok(!tasting.when(eventScene()),'刚转过身也不能补刷');
    G.t+=3;SpawnView.remember(away,G.t);
    const scene=eventScene();
    assert.ok(tasting.when(scene));
    tasting.apply(scene);
    assert.equal(G.foods.length,2);
    for(const f of G.foods){
      assert.ok(!SpawnSites.road(f.x/TILE,f.y/TILE));
      assert.ok(Math.hypot(f.x-rat.x,f.y-rat.y)>3*TILE);
    }
    G.foods=foodsBefore;
    // Move the sampling area entirely outside the map. No fallback to invalid terrain.
    rat.x=rat.y=1e6*TILE;
    assert.equal(WorldEncounters.debugSpawn('street_claw_machine'),null);

    // B09: 同帧快速 180° 转镜（未调用 SceneSubmit.draw）应通过 SpawnView.syncCamera 立即拦截视野内生成。
    SpawnView.reset();
    const rapidCam=new THREE.PerspectiveCamera(60,16/9,.1,200);
    const rx=100,rz=100;
    rapidCam.position.set(rx,2,rz);
    rapidCam.lookAt(rx,1,rz+20);
    SpawnView.syncCamera(rapidCam);
    assert.ok(SpawnView.visible({x0:rx-1,x1:rx+1,z0:rz+10,z1:rz+12,top:2},0),
      '转镜当帧实时视锥应立即命中前方目标');
    rapidCam.lookAt(rx,1,rz-20);
    SpawnView.syncCamera(rapidCam);
    assert.ok(SpawnView.visible({x0:rx-1,x1:rx+1,z0:rz-12,z1:rz-10,top:2},0),
      '180° 快速转镜后同帧新前方也应被拦截');

    // B09: 连续 20 次跨街区边界切换与清理，不得残留孤儿奇遇实体或失效引用。
    const boundaryPoints=[[96,60],[120,60],[500,200],[610,210]];
    for(let i=0;i<20;i++){
      const [bx,bz]=boundaryPoints[i%boundaryPoints.length];
      rat.x=bx*TILE;rat.y=bz*TILE;
      Encounters.update(.05);
      if(i%4===0){
        const ev=DistrictPlay.debugSpawn('oldtown','hygiene_award',{x:50*TILE,y:47*TILE});
        const target={kind:'district',ref:ev};
        assert.ok(ev?.mesh.parent&&Interactions.valid(target));
        assert.ok(ev.part&&CITYPARTS.dynamicSolids().includes(ev.part));
        DistrictPlay.reset();
        assert.ok(!ev.mesh.parent&&!DistrictPlay.activeEvent());
        assert.equal(Interactions.valid(target),false,'奇遇清理后交互目标应立即失效');
        assert.ok(!CITYPARTS.dynamicSolids().includes(ev.part),'退场应移除同一物件的碰撞体');
      }
    }
    WorldEncounters.reset();DistrictPlay.reset();
  }finally{
    SpawnView.reset();
    Math.random=random;
    Object.assign(rat,savedRat);
    WorldEncounters.reset();
    DistrictPlay.reset();
  }
})();
