// node tools/verify_wildlife.cjs tools/check_districts.js
(()=>{
  'use strict';
  const dt=1/60;
  const step=n=>{for(let i=0;i<n;i++){G.t+=dt;G.livedTime+=dt;Comedy.update(dt);CITY_NEWS.update();}};
  const finite=obj=>{
    if(!obj)return;
    obj.updateMatrixWorld(true);
    obj.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),'finite matrix: '+(o.name||o.type)));
  };

  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:20,livedTime:20,floor:0,inBuilding:null,inHole:false,inPipe:false,
    news:[],killfeed:[],fires:[],foods:[],cars:[],npcs:[],cats:[],owners:[],poops:[],items:[],quest:null});
  Object.assign(rat,{x:50*TILE,y:47*TILE,ang:0,hero:'rat',deck:null,hidden:0,inv:2,dashT:0,gut:80});

  PURSUIT.reset();Casebook.reset();DistrictPlay.reset();Burrow.reset();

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
  // Verify civic-park unlock fixes: 城市体育馆 has gym, 市政档案馆 has work
  const gymBld=CITY3D.allBuildings.find(b=>b.name==='城市体育馆');
  assert.ok(gymBld&&gymBld.floors.some(f=>f.program==='gym'),'城市体育馆 unlocked gym floor');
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

  // 2. Verify all 9 district random events spawn, animate cleanly, and disrupt via interaction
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
    G.npcs=[n];G.cats=[c];
    const ev=DistrictPlay.debugSpawn(distId,evId,pt);
    assert.ok(ev&&ev.id===evId,'spawned '+evId);
    finite(ev.mesh);
    const offer=DistrictPlay.offer();
    assert.ok(offer&&offer.isEvent&&offer.ref===ev,'offer matches '+evId);
    assert.ok(DistrictPlay.use(offer),'use disrupted '+evId);
    assert.ok(ev.disrupted,evId+' marked disrupted');
    step(15);
    finite(ev.mesh);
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
  assert.ok(DistrictPlay.use(DistrictPlay.offer()),'triggered artPedestal');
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
  SITE3.build(siteRoot,CITY3D.worksite);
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
  fakeCar.rotation.y=0.35;
  fakeCar.updateMatrixWorld(true);
  let curRailMode='platform';
  BAYRAIL.active=()=>true;
  Tide.railState=()=>({mode:curRailMode,y:4,st:{id:'st-test'},train:{line:{id:'L1'},cars:[fakeCar]}});
  for(const [mId,mode] of [['metro_busker','platform'],['metro_rush_door','platform'],['metro_cabin_swing','train']]){
    curRailMode=mode;
    rat.x=(mode==='train'?105:100)*TILE;rat.y=100*TILE;
    const mev=DistrictPlay.debugMetro(mId,mode==='train'?null:{x:rat.x+2*TILE,y:rat.y,baseY:4});
    assert.ok(mev&&mev.mesh,'spawned metro event '+mId);
    assert.ok(Array.isArray(mev.npcs)&&mev.npcs.length>=3,'metro event spawned real EventNPCs: '+mId);
    const railBuf=[];EventNPCs.syncRail(1/30,railBuf);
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
      C3.init(cam,document.createElement('canvas'));
      try{
        BAYRAIL.target=DistrictPlay.metroOffer;
        for(let frame=0;frame<12;frame++){
          fakeCar.position.x+=.32;
          fakeCar.position.z+=.12;
          DistrictPlay.syncMetroCar();
          rat.x=mev.x;rat.y=mev.y;
          cam.position.set(mev.x/TILE,mev.baseY+.65,mev.y/TILE+3);
          cam.updateMatrixWorld(true);
          G3.updatePointer(dt);
          const focus=Tide.focus;
          assert.equal(focus?.label,mev.label,'moving train retains trolley prompt');
          assert.ok(Math.abs(focus.screen.x-innerWidth*.5)<.01&&Math.abs(focus.screen.y-innerHeight*.5)<.01,
            'co-moving prompt stays centered on frame '+frame);
        }
        BAYRAIL.target=()=>null;
        G3.updatePointer(dt);
        assert.equal(Tide.focus,null,'rail prompt clears on the first frame out of reach');
      }finally{
        BAYRAIL.target=prevTarget;
      }
    }
    rat.x=mev.x;rat.y=mev.y;
    const offer=DistrictPlay.metroOffer();
    assert.ok(offer&&offer.isMetroEvent,'metroOffer returns prompt for '+mId);
    assert.ok(DistrictPlay.metroUse(),'metroUse disrupts '+mId);
    assert.ok(mev.disrupted,'metro event disrupted: '+mId);
    if(mode==='train')assert.ok(mev.npcs.every(n=>Number.isFinite(n.deckY)),'disruption preserves cabin height');
    if(mId==='metro_busker')assert.ok(mev.mesh.poopInCase.visible,'busker case received poop');
    step(8);
    finite(mev.mesh);
  }
  BAYRAIL.active=prevRailActive;
  Tide.railState=prevRailState;
  step(2);

  // 4n. Verify E-Bike Delivery Rider NPCs (unified G.npcs + updateNPCs rider & cleaner, low crash rate)
  rat.x=50*TILE;rat.y=50*TILE;
  G.foods=[];
  // Normal rider should be a real G.npcs entry and brake politely instead of crashing constantly
  const ebSafe=DistrictPlay.debugEbike({x:52*TILE,y:50*TILE,yaw:0,reckless:false,brand:'blue'});
  assert.ok(ebSafe&&ebSafe.mesh&&ebSafe.rider&&G.npcs.includes(ebSafe.rider),'spawned e-bike with real G.npcs rider');
  assert.equal(Passengers.riding(ebSafe.rider),ebSafe,'原车负责骑手位移');
  assert.equal(ebSafe.rider.seatMix,1,'rider seated on e-bike');
  const wheel0=ebSafe.mesh.frontWheel.rotation.x;
  for(let i=0;i<5;i++){G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);}
  assert.ok(ebSafe.mesh.frontWheel.rotation.x>wheel0,'e-bike wheels spin while cruising');
  G.cars=[{x:ebSafe.x,y:ebSafe.y+2.6*TILE,floor:0,crashed:false,speed:0,wait:2}];
  for(let i=0;i<15;i++){G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);}
  assert.equal(ebSafe.crashed,false,'normal e-bike brakes politely for cars ahead instead of crashing');
  finite(ebSafe.mesh);
  // Reckless rider after organic crash cooldown collides with car; rider & cleaner run through updateNPCs
  G.t+=60;
  const eb1=DistrictPlay.debugEbike({x:52*TILE,y:50*TILE,yaw:0,reckless:true,brand:'yellow'});
  const courier=eb1.rider;
  G.cars=[{x:eb1.x,y:eb1.y+1.2*TILE,floor:0,crashed:false,speed:5,wait:0}];
  for(let i=0;i<12;i++){G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);}
  assert.ok(eb1.crashed,'reckless e-bike collided with car after cooldown');
  assert.ok(!Passengers.riding(eb1.rider),'rider dismounted into normal G.npcs slip physics');
  assert.equal(eb1.rider.state,'slip','rider enters real npc.js slip state on crash');
  assert.ok(eb1.cleaner&&G.npcs.includes(eb1.cleaner),'sanitation cleaner spawned as real G.npcs entry');
  assert.ok(G.foods.length>=3,'e-bike crash spilled takeaway food onto street');
  // Advance ~9s with both DistrictPlay.update and updateNPCs: rider gets up, cleaner walks over & mops & clears food
  let sawMop=false;
  for(let i=0;i<270;i++){
    G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);
    if(eb1.cleaner.state==='mop')sawMop=true;
  }
  assert.ok(sawMop,'cleaner ran real npc.js mop state at crash site');
  assert.ok(eb1.cleanedFood,'cleaner swept up spilled takeaway food');
  assert.ok(eb1.righted,'scooter righted after cleanup');
  finite(eb1.mesh);
  // 原车扶正后必须由同一人骑走，不能另刷骑手或让步行逻辑再推一次。
  G.cars.length=0;
  for(let i=0;i<300&&!eb1.resumed;i++){
    G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);
  }
  assert.equal(Passengers.riding(courier),eb1,'保洁完成后原骑手重新上车');
  // 路尽头允许先掉头，转向过程车轮静止。观察到行驶一米再结束。
  const wheel=eb1.mesh.frontWheel.rotation.x,bx=eb1.x,by=eb1.y;
  let distance=0;
  for(let i=0;i<90&&distance<TILE;i++){
    G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);
    distance=Math.hypot(eb1.x-bx,eb1.y-by);
    assert.ok(Math.abs(Math.hypot(courier.x-eb1.x,courier.y-eb1.y)-.12*TILE)<1e-6,
      '复骑后转向和前进全程保持车座偏移');
  }
  assert.ok(distance>=TILE&&eb1.mesh.frontWheel.rotation.x>wheel,'原人原车复骑后继续行驶');
  // Second e-bike triggered directly by player E ('吓翻外卖电动车') always works immediately
  const eb2=DistrictPlay.debugEbike({x:50*TILE,y:50*TILE,yaw:Math.PI/2,reckless:false,brand:'blue'});
  rat.x=eb2.x;rat.y=eb2.y;
  const ebOffer=DistrictPlay.offer();
  assert.ok(ebOffer&&ebOffer.isEbike,'offer detects nearby e-bike');
  assert.ok(DistrictPlay.use(ebOffer),'player E crashes e-bike immediately');
  assert.ok(eb2.crashed&&eb2.fromRat&&eb2.cleaner&&G.npcs.includes(eb2.cleaner),'player-caused crash flagged fromRat and summons G.npcs cleaner');
  const returning=eb2.rider;
  assert.equal(returning.returnBike,eb2);
  const blast={x:eb2.x/TILE,z:eb2.y/TILE,base:eb2.baseY,scope:'street'};
  CITYDAMAGE.area({...blast,base:blast.base+6},.3,true,{blast:1});
  assert.ok(!eb2.destroyed,'另一层的爆炸不损毁街面电动车');
  CITYDAMAGE.area(blast,.3,true,{blast:1});
  assert.ok(eb2.destroyed&&!returning.returnBike&&G.npcs.includes(returning),'原车损毁，解除返回任务并保留附近骑手');
  // Pouncing/knocking down a delivery rider must never make them vanish while visible/near the player
  const eb3=DistrictPlay.debugEbike({x:54*TILE,y:50*TILE,yaw:0,reckless:false,brand:'yellow'});
  const r3=eb3.rider;
  rat.x=r3.x;rat.y=r3.y-12;
  npcKnockDown(r3,Math.PI/2);
  G.t+=1/30;updateNPCs(1/30);DistrictPlay.update(1/30);
  assert.ok(eb3.crashed,'knocking down riding delivery npc crashes their e-bike');
  assert.ok(G.npcs.includes(r3),'delivery rider stays in G.npcs right after knockdown');
  assert.equal(r3.state,'slip','delivery rider transitions cleanly into slip');
  // Even after expire passes and cleaner finishes, rider must NOT vanish while player is nearby
  eb3.expire=G.t-1;
  for(let i=0;i<60;i++){G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);}
  assert.ok(G.npcs.includes(r3),'delivery rider does not vanish on screen after knockdown/expire');
  // Even if the crashed scooter is >68 tiles away, a rider near the player stays in G.npcs until out of sight
  eb3.x=rat.x+80*TILE;eb3.y=rat.y;
  r3.x=rat.x+TILE;r3.y=rat.y;
  G.t+=1/30;DistrictPlay.update(1/30);updateNPCs(1/30);
  assert.ok(eb3.retired&&!r3.returnBike&&G.npcs.includes(r3),'回收远车，附近骑手继续独立活动');
  // Once rider is far out of sight and calm, orphan cleanup detaches them
  r3.state='walk';r3.fear=0;r3.dead=false;r3.x=rat.x+75*TILE;r3.y=rat.y;
  G.t+=1/30;DistrictPlay.update(1/30);
  assert.equal(G.npcs.includes(r3),false,'detached delivery rider cleans up once far out of sight');
  G.cars=[];

  // A boxed-in rider waits, then makes one continuous turn when the way back opens.
  {
    const blocked=isBlockedAt,poops=G.poops;
    const x=60*TILE,y=50*TILE;
    const bike=DistrictPlay.debugEbike({x,y,yaw:0,speed:1,reckless:false});
    const ride=frames=>{
      for(let i=0;i<frames;i++){G.t+=dt;DistrictPlay.update(dt);}
    };
    let boxed=true;
    try{
      G.poops=[];
      isBlockedAt=(px,py,r)=>Math.abs(px-x)<3*TILE&&Math.abs(py-y)<3*TILE
        ? boxed||py>=y||Math.abs(px-x)>.1*TILE : blocked(px,py,r);
      ride(25);
      assert.equal(bike.yaw,0,'no spinning when trapped');
      assert.equal(bike.mesh.frontWheel.rotation.x,0,'wheels stop while blocked');
      boxed=false;
      for(let i=0;i<75;i++){
        const prev=bike.yaw;
        ride(1);
        assert.ok(bike.yaw>=prev&&bike.yaw-prev<=4.2*dt+1e-8,'bounded continuous turn');
        assert.equal(bike.rider.ang,Math.PI/2-bike.mesh.rotation.y,'rider turns with bike');
      }
      assert.ok(bike.y<y&&bike.yaw===Math.PI,'rider leaves dead end');
      isBlockedAt=()=>false;
      G.poops=[{x:bike.x,y:bike.y,floor:0,fromRat:true}];
      ride(1);
      const skid=bike.skidT;
      ride(5);
      assert.ok(bike.skidT>0&&bike.skidT<skid,'same spill cannot restart a skid');
    }finally{
      isBlockedAt=blocked;
      G.poops=poops;
    }
  }

  // Face-to-face traffic must clear even when the car waits indefinitely.
  {
    const blocked=isBlockedAt,road=isRoadCell,cars=G.cars,poops=G.poops;
    const x=60*TILE,y=50*TILE;
    const ride=frames=>{
      for(let i=0;i<frames;i++){G.t+=dt;DistrictPlay.update(dt);}
    };
    try{
      G.poops=[];
      isRoadCell=()=>true;
      G.cars=[{x,y:y+2.6*TILE,dir:3,speed:4*TILE}];
      for(const sign of [1,-1,0]){
        isBlockedAt=px=>sign===0?Math.abs(px-x)>.1*TILE:sign<0&&px>x;
        const bike=DistrictPlay.debugEbike({x,y,yaw:0,speed:5,reckless:false});
        ride(1);
        assert.equal(bike.y,y,'oncoming speed is not a following speed');
        G.cars[0].speed=0;
        ride(155);
        assert.ok(!bike.crashed,'yield without crashing');
        if(sign){
          assert.ok((bike.x-x)*sign>1.65*TILE,'clear the car on the open side');
          assert.ok(bike.y>G.cars[0].y&&bike.yaw===0,'resume original heading past the car');
        }else assert.ok(bike.y<y&&bike.yaw===Math.PI,'turn back in a narrow lane');
      }
      isBlockedAt=()=>false;
      G.cars[0].dir=1;
      const bike=DistrictPlay.debugEbike({x,y,yaw:0,speed:5,reckless:false});
      ride(45);
      assert.ok(bike.x===x&&bike.yaw===0&&bike.curSpeed<.1,'wait for a brief stop');
      ride(125);
      assert.ok(bike.x>x+1.65*TILE&&bike.yaw===0,'bypass prolonged standstill');

      // On a three-tile road the rider can pass diagonally and merge back.
      isRoadCell=tx=>tx>=60&&tx<=62;
      const slow={x:x+.3*TILE,y:y+5*TILE,dir:1,speed:2*TILE};
      G.cars=[slow];
      const fast=DistrictPlay.debugEbike({x:slow.x,y,yaw:0,speed:6,reckless:false});
      fast.nextRoute=G.t;
      for(let i=0;i<24;i++){
        slow.y+=slow.speed*dt;
        ride(1);
      }
      assert.ok(fast.x>slow.x+.8*TILE&&fast.y>y+2*TILE,'overtake while moving forward');
      assert.ok(fast.mesh.rotation.y>0&&fast.rider.ang===Math.PI/2-fast.mesh.rotation.y,'lean into lane change');
      G.cars=[];
      ride(40);
      assert.ok(fast.x>slow.x+2*TILE,'pass on the left');
      ride(65);
      assert.ok(Math.abs(fast.x-slow.x)<.01*TILE,'merge back after passing');

      // A T-junction with only one open exit forces a deliberate right turn.
      isRoadCell=(tx,ty)=>tx>=59&&tx<=61&&ty<=50||tx<59&&ty>=49&&ty<=50;
      const turning=DistrictPlay.debugEbike({x,y,yaw:0,speed:5,reckless:false});
      turning.nextRoute=G.t;
      ride(45);
      assert.ok(turning.yaw===-Math.PI/2&&turning.x<x,'take open junction before leaving the road');
    }finally{
      isBlockedAt=blocked;isRoadCell=road;G.cars=cars;G.poops=poops;
    }
  }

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
      G.cars=[{x:wev.bots[0].x+Math.sin(wev.bots[0].yaw)*1.5*TILE,y:wev.bots[0].y+Math.cos(wev.bots[0].yaw)*1.5*TILE,floor:0,crashed:false,speed:0,wait:2}];
      step(15);
      assert.ok(wev.bots[0].crashed,'runaway delivery bot physically crashes on collision instead of clipping');
      assert.ok(wev.bots[0].mesh.eyesErr.visible,'blinded bot displays red error eyes');
      G.cars=[];
    }
    if(id==='street_driving_school'||id==='roving_sprinkler'||id==='roving_armored_cash'){
      G.cars=[{x:wev.x+Math.sin(wev.yaw)*1.6*TILE,y:wev.y+Math.cos(wev.yaw)*1.6*TILE,floor:0,crashed:false,speed:0,wait:2}];
      step(18);
      assert.ok(wev.crashed,'runaway vehicle physically crashes on collision: '+id);
      G.cars=[];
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
  WorldEncounters.use(WorldEncounters.offer());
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
  for(const name of ['精神荣誉受损费','影厅巨幕心理疏导费','相亲简历打捞复印费','剪彩仪式重办费','直播事故公关费','当代艺术品估价费','绝世残局复盘费','太极练功服干洗费','湖畔婚纱精修抠图费','古生物真伪鉴定费','物流重新装箱费','盲盒质检返工费','混凝土返工铲除费','逃逸海鲜回购费','天价误拍撤单违约金','沙堡重建与心理安抚费','长焦镜头洗镜与惊吓费','心灵疗愈重修费','高级定制假发追回费','海事频道误报澄清费','遥控帆船修船与精神损失费','钓鱼佬六小时沉没成本费','交响乐团大号清洗与调音费','发布会机器人重启公关费','安全生产天数清零重绘费','贵宾仪仗误迎道歉费','吉他琴盒精神洗刷费','早高峰公文包夹扁理赔','外卖超时好评补偿费','洒水车KPI达标补偿费','无人车礼貌死锁心理疏导费','租借婚车超时押金纠纷费','大沙发路中工伤认定费','绝对防滑大理石磨合期公关费','雷暴1%电量三连流量折损费','拍菜一小时未动筷情绪补偿费','季度画大饼会议中止损失费','限购特价鸡蛋秩序维护费','零拒赔横幅折叠成零赔公关费','抽象通缉令重绘审稿费','冠军犬尊严与造型重塑费','晨练喊山团复读走偏纠偏费','外卖柜无差别盲盒换餐费','树脂模型龙虾情绪价值折损费','测试环境复现Bug工单处理费','烧烤成本价泄露公关封口费','不可抗鼠力拒绝退币律师费','最后三天清仓拱门延期重印费','科目二教练心理重建费','街头戏法托儿集体解约费','时薪三十铜人辞职违约金','二十四期分期钻戒追猫打捞费','托尼只剪一点点信任修复费','终生会员三个月到期解释费','大堂撑场面空箱子重排费','摆拍四十分钟滤镜重调费','尊重生命晕针壮汉安抚费','消防通道留缝纸条补印费','反诈宣传车尾贷款广告清理费','百万支票背面小字曝光公关费','宠物心理师狩猎自信评估费','行政区落叶界牌重立费','批发苹果高山有机金标补打费','舞狮误拜招租空铺精神损失费','花呗算命一分钱改卦差价费','付费尖叫亭提前治愈退费争议费','抽奖转盘防风磁铁拆卸费','按摩椅深度穴位挽留解锁费','黄牛代购煎饼概不退换公证费','限量最后十杯后厨保密违约金','低空示范欠费返航公关费','移居火星退卡条款遮挡修复费','一克白糖梦想破灭心理费','AI高定西装仓鼠版权费','三百一节教走路仿生示范费','两年未挖坑施工牌除草费','促销小丑提前下班绩效扣款补差','两米能见度政绩合影修图费','猫员工全勤打卡撤销审批费','心静自然凉冷风机断电公关费','拒收扫码找零僵局调解费','睁眼眼罩午休塌陷工伤费','免费电影黑屏留白好评公关费','限定暗黑鼠拿铁涨价公证费','日限半杯咖啡机溢满损耗费','省电不开空调保安惊醒安抚费','五星大堂纯蜡甜品咬痕修复费','私教今日业绩为零截图公关费','自摸清一色惨遭洗牌心理抚慰费']){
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
    DistrictPlay.reset();
    // 已到刷新时间也不能在切区当帧出场。六个相机平面覆盖采样区时不应强塞候选。
    Encounters.emit('reset');
    const all=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().makeOrthographic(-180,180,180,-180,-180,180));
    G.t+=90;
    Encounters.update(dt);
    assert.equal(WorldEncounters.active(),null,'抵达当帧不新增街头事件');
    assert.equal(DistrictPlay.activeEvent(),null,'跨区时不贴脸补刷');
    EncounterView.remember(all,G.t);
    assert.equal(WorldEncounters.debugSpawn('street_claw_machine'),null,'当前可见区留空');
    const away=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().makeOrthographic(400,500,180,-180,-180,180));
    EncounterView.remember(away,G.t+.5);
    assert.equal(WorldEncounters.debugSpawn('roving_wedding_convoy'),null,'刚离开镜头的整支车队也不能突然出现');
    EncounterView.remember(away,G.t+3);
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
    const award=DistrictPlay.debugSpawn('oldtown','hygiene_award');
    assert.ok(award,'district random placement');
    checkStreet(award);
    const detail=award.mesh.cart.geometry;
    EncounterModels.detail(award.mesh,40);
    assert.ok(award.mesh.cart.geometry.index.count<detail.index.count,'远处推车降低几何细分');
    EncounterModels.detail(award.mesh,10);
    assert.equal(award.mesh.cart.geometry,detail,'近景恢复原车模型');
    const next=DistrictPlay.debugSpawn('oldtown','hygiene_award',{x:award.x,y:award.y});
    assert.ok(next.mesh.cart.geometry===detail&&next.mesh.cart!==award.mesh.cart,'共用几何，动画状态独立');
    assert.ok(!award.mesh.parent&&award.npcs.every(n=>!G.npcs.includes(n)),'退场释放模型挂载和原名单中的角色');
    // Move the sampling area entirely outside the map. No fallback to invalid terrain.
    rat.x=rat.y=1e6*TILE;
    assert.equal(WorldEncounters.debugSpawn('street_claw_machine'),null);
  }finally{
    EncounterView.reset();
    Math.random=random;
    Object.assign(rat,savedRat);
    WorldEncounters.reset();
    DistrictPlay.reset();
  }
})();
