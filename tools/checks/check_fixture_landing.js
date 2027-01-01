// node tools/checks/verify_wildlife.cjs tools/checks/check_fixture_landing.js
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:20,inBuilding:null,inHole:false,fall:null,floor:0,
    cars:[],npcs:[],owners:[],cats:[],items:[],poops:[],weather:{type:'clear',wind:{x:8,y:4},wetness:0}});
  Object.assign(rat,{hero:'rat',deck:null,siteY:null,bayTunnel:false,stairway:null,stamina:100,
    ride:null,onCar:false,onPlatform:false,jumpY:0,jumpVy:0,glideT:0,vx:0,vy:0,ang:0,hidden:0});
  CONTACT3.vehicles.beginCars();
  const kit=OldFixtures.kit,models=streetModels(kit,CONTACT3,()=>{});
  const signs=streetSigns(kit,models);
  signs.build(MAP[0].objs);
  assert.ok(signs.list.length>0);
  const meshes=[signs.mesh,signs.plates,signs.arrows],snapshot=()=>meshes.map(m=>Array.from(m.instanceMatrix.array));
  const steady=snapshot(),version=meshes.map(m=>m.instanceMatrix.version);
  const pole=signs.list[0];
  signs.shakeNear(pole.x+1.8,pole.z,1,2);
  for(let i=0;i<120;i++)signs.update(1/60,G.weather.wind);
  assert.deepEqual(snapshot(),steady,'ordinary wind or distant blast moved a sign');
  assert.deepEqual(meshes.map(m=>m.instanceMatrix.version),version,'idle sign upload');
  signs.shakeNear(pole.x-.1,pole.z,1,2);
  signs.update(.05);
  const flex=snapshot();
  assert.ok(flex[0][4]>0&&flex[0][4]<.004);
  assert.deepEqual(flex[0],flex[1]);
  for(const j of [0,1,2,8,9,10,12,13,14])assert.equal(flex[0][j],steady[0][j],'unanchored foot');
  for(let i=0;i<36;i++)signs.update(1/60);
  assert.deepEqual(snapshot(),steady,'sign failed to settle');

  // Reuse the actual assembly path and a clear patch of road for repeatable run-ups.
  let x,z;
  const grid=MAP[0].grid;
  outer:for(let j=5;j<100;j++)for(let i=7;i<100;i++){
    if([-2,-1,0,1,2].every(k=>grid[j][i+k]==='=')){
      x=i+.5;z=j+.5;break outer;
    }
  }
  assert.ok(x&&z);
  const box={kind:'crate',x:x-.5,y:z-.5,w:1,h:1};
  MAP[0].objs.push(box);
  const bake=new kit.Bake();
  bake.origin(x,0,z).beginObj(box);
  models.crate(new kit.Kit(bake,1,1,box));
  bake.endObj();
  CONTACT3.bindLegacy();
  const at=(x,z,y=1,vy=-1)=>CONTACT3.fixtureSupportAt(x,z,0,y,vy);
  const close=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' != '+b);
  assert.equal(at(x,z,0,0),null);
  assert.equal(at(x,z,.64,2),null);
  close(at(x,z).top,.68);
  assert.equal(at(x+.55,z),null);
  const dt=1/60;
  function tick(dx=0){
    G.t+=dt;
    rat.vx=dx*TILE/dt;
    updateJump(dt);
    CONTACT3.move(rat,dx*TILE,0,11);
    syncCarSupportAfterMove();
  }
  rat.x=(x-1.23)*TILE;rat.y=z*TILE;
  for(let n=0;n<19;n++)tick(.05);
  assert.ok(rat.x/TILE<x-.45&&!rat.onPlatform,'walked through side wall');
  assert.ok(tryJump());
  for(let n=0;n<50;n++)tick(Math.min(.052,Math.max(0,x-rat.x/TILE)));
  assert.ok(rat.onPlatform,'failed to jump onto wooden crate');
  close(WorldManager.playerBase()+rat.jumpY,.68);
  assert.ok(tryJump());
  tick();
  assert.ok(rat.jumpVy>4&&!rat.onPlatform,'cannot jump again from lid');
  for(let n=0;n<49;n++)tick();
  assert.ok(rat.onPlatform);
  for(let n=0;n<13;n++)tick(.05);
  assert.ok(!rat.onPlatform&&rat.jumpVy<0&&rat.jumpY>0,'walking off lid did not release support');
  rat.x=x*TILE;rat.jumpY=.68;rat.jumpVy=0;
  tick();
  assert.ok(rat.onPlatform);
  box.broken=true;
  tick();
  assert.ok(!rat.onPlatform&&rat.jumpVy<0,'broken crate still supporting player');
  for(let n=0;n<30;n++)tick();
  close(rat.jumpY,0);

  // Actual instanced room templates may include several overlapping surfaces.
  const plan={level:0,surfaceY:0};
  G.inBuilding={level:0,building:{}};
  CONTACT3.setRoom(plan);
  const samples=[
    ['stool',1,1,.575],['nightstand',1,1,.564],['toybox',1,1,.544],
    ['coffee',2,1,.407],['desk',2,1,.756],['table',2,1,.756],
    ['bench',2,1,.49],['barrel',1,1,.91],['bricks',2,1,.54],['crate',2,1,.68],
    ['chair',1,1],['sofa',2,1],['bed',2,2],['boxes',1,1],['washer',1,1]
  ];
  const room=CONTACT3.room(plan);
  for(const [i,[kind,w,d,h]] of samples.entries()){
    const model=OldFixtures.template(kind,w,d,!OldFixtures.has(kind)).userData.bake.collider;
    const o={kind,x:i*4,y:1,w,h:d},u=o.x+w/2,v=o.y+d/2;
    room.object(o,model,u,v);
    const hit=at(u,v,1.35);
    assert.equal(hit?.platform,o,'missing '+kind);
    if(h)close(hit.top,h);
    o.broken=true;
    assert.equal(at(u,v,1.35),null,kind+' after destruction');
  }
  CONTACT3.setRoom(null);
  G.inBuilding=null;
  const marker={type:'wayfinding'},pallet={type:'pallet'},load={type:'crate'};
  CONTACT3.cityPart(x,z,1,.6,0,.5,0,false,marker);
  assert.equal(at(x,z),null);
  CONTACT3.cityPart(x,z,1.6,.14,.23,.04,.64,false,pallet);
  CONTACT3.cityPart(x,z,.5,.48,.27,.52,.64,false,load);
  close(at(x,z).top,.79);
  close(at(x+.57*Math.cos(.64),z-.57*Math.sin(.64)).top,.27);
  load.broken=true;
  close(at(x,z).top,.27);
  const chest={kind:'atticChest',x:10,y:10,w:1,h:1};
  MAP[1].objs.push(chest);
  const cargo={kind:'crate',x,y:.25,z,size:[.6,.5,.6],rotation:[0,0,0,1],velocity:[0,0,0],spin:[0,0,0]};
  const footprint=RigidBodies.footprint(cargo,0);
  assert.ok(ItemPlatforms.bearsWeight(footprint));
  cargo.spin[0]=1;
  assert.ok(!ItemPlatforms.bearsWeight(footprint));
  const lids=fixtureHinges(kit,CONTACT3,furnitureModels(kit,CONTACT3));
  lids.addHingedParts(new THREE.Group(),chest);
  CONTACT3.bindLegacy();
  G.floor=1;
  close(CONTACT3.fixtureSupportAt(10.5,10.5,FLOOR1_Y,1,-1).top,.676);
  lids.anim(chest).set(1);
  assert.equal(CONTACT3.fixtureSupportAt(10.5,10.5,FLOOR1_Y,1,-1),null);
})();
