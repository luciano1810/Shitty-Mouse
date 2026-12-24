// Exercise the real rider, cleaner, vehicle collision and pickup paths without a running event director.
(()=>{
  'use strict';
  const dt=1/60;
  const finite=obj=>{
    if(!obj)return;
    obj.updateMatrixWorld(true);
    obj.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),'finite matrix: '+(o.name||o.type)));
  };

  Object.assign(G3,{started:true,paused:false});
  Object.assign(G,{running:true,over:false,t:20,livedTime:20,floor:0,inBuilding:null,inHole:false,
    news:[],killfeed:[],fires:[],foods:[],cars:[],npcs:[],cats:[],owners:[],poops:[],items:[],quest:null});
  Object.assign(rat,{x:50*TILE,y:47*TILE,ang:0,hero:'rat',deck:null,hidden:0,inv:2,dashT:0,gut:80});

  PURSUIT.reset();Casebook.reset();Burrow.reset();

  DeliveryTraffic.reset();
  // 老城 57–59 列是车行道。原夹具 (52,50) 落在住宅室内，环卫员不能穿墙。
  rat.x=56.5*TILE;rat.y=52.5*TILE;
  G.foods=[];
  // Normal rider should be a real G.npcs entry and brake politely instead of crashing constantly
  const ebSafe=DeliveryTraffic.spawn({x:58.5*TILE,y:53.5*TILE,yaw:0,reckless:false,brand:'blue'});
  assert.ok(ebSafe&&ebSafe.mesh&&ebSafe.rider&&G.npcs.includes(ebSafe.rider),'spawned e-bike with real G.npcs rider');
  assert.equal(Passengers.riding(ebSafe.rider),ebSafe,'原车负责骑手位移');
  assert.equal(ebSafe.rider.seatMix,1,'rider seated on e-bike');
  const wheel0=ebSafe.mesh.frontWheel.rotation.x;
  for(let i=0;i<5;i++){G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);}
  assert.ok(ebSafe.mesh.frontWheel.rotation.x>wheel0,'e-bike wheels spin while cruising');
  G.cars=[{x:ebSafe.x,y:ebSafe.y+2.6*TILE,floor:0,crashed:false,speed:0,wait:2}];
  for(let i=0;i<15;i++){G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);}
  assert.equal(ebSafe.crashed,false,'normal e-bike brakes politely for cars ahead instead of crashing');
  finite(ebSafe.mesh);
  // Reckless rider after organic crash cooldown collides with car; rider & cleaner run through updateNPCs
  G.t+=60;
  const eb1=DeliveryTraffic.spawn({x:58.5*TILE,y:53.5*TILE,yaw:0,reckless:true,brand:'yellow'});
  const courier=eb1.rider;
  G.cars=[{x:eb1.x,y:eb1.y+1.2*TILE,floor:0,crashed:false,speed:5,wait:0}];
  for(let i=0;i<12;i++){G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);}
  assert.ok(eb1.crashed,'reckless e-bike collided with car after cooldown');
  assert.ok(!Passengers.riding(eb1.rider),'rider dismounted into normal G.npcs slip physics');
  assert.equal(eb1.rider.state,'slip','rider enters NPC slip state on crash');
  assert.ok(eb1.cleaner&&G.npcs.includes(eb1.cleaner),'sanitation cleaner spawned as real G.npcs entry');
  assert.ok(G.foods.length>=3,'e-bike crash spilled takeaway food onto street');
  // Follow the cleaner from a legal sidewalk location until the bike is upright.
  const cleaner=eb1.cleaner;
  assert.ok(!onRoad(cleaner.x,cleaner.y),'清场员从人行区域赶来');
  let sawMop=false;
  for(let i=0;i<360&&!eb1.righted;i++){
    G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);
    if(cleaner.state==='mop')sawMop=true;
  }
  assert.ok(sawMop,'cleaner ran NPC mop state at crash site');
  assert.ok(eb1.cleanedFood,'cleaner swept up spilled takeaway food');
  assert.ok(eb1.righted,'scooter righted after cleanup');
  finite(eb1.mesh);
  // 原车扶正后必须由同一人骑走，不能另刷骑手或让步行逻辑再推一次。
  G.cars.length=0;
  npcKnockDown(courier,0);
  for(let i=0;i<6;i++){G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);}
  assert.ok(!Passengers.riding(courier)&&courier.returnBike===eb1,'返回途中再次受扰时保留原车且不能立刻上车');
  for(let i=0;i<450&&!eb1.resumed;i++){
    G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);
  }
  assert.equal(Passengers.riding(courier),eb1,'保洁完成后原骑手重新上车');
  assert.equal(eb1.mesh.lid.rotation.x,0,'扶正复骑后保温箱盖合拢');
  // 路尽头允许先掉头，转向过程车轮静止。观察到行驶一米再结束。
  const wheel=eb1.mesh.frontWheel.rotation.x,bx=eb1.x,by=eb1.y;
  const seat=RoadFleet.dimensions.ebike.saddle,local=new THREE.Vector3();
  let distance=0;
  for(let i=0;i<90&&distance<TILE;i++){
    G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);
    distance=Math.hypot(eb1.x-bx,eb1.y-by);
    eb1.mesh.worldToLocal(local.set(courier.x/TILE,courier.vehicleSeat.y,courier.y/TILE));
    assert.ok(Math.hypot(local.x,local.y+Passengers.seatedHip-seat.hip,local.z-seat.z)<1e-6,
      '复骑后转向、侧倾和前进全程保持车座对齐');
  }
  assert.ok(distance>=TILE&&eb1.mesh.frontWheel.rotation.x>wheel,'原人原车复骑后继续行驶');
  DeliveryTraffic.reset();
  // Second e-bike triggered directly by player E ('吓翻外卖电动车') always works immediately
  const eb2=DeliveryTraffic.spawn({x:62.5*TILE,y:57.5*TILE,yaw:Math.PI/2,reckless:false,brand:'blue'});
  rat.x=eb2.x;rat.y=eb2.y;
  const ebOffer=DeliveryTraffic.offer();
  assert.ok(ebOffer&&ebOffer.kind==='ebike','offer detects nearby e-bike');
  assert.ok(DeliveryTraffic.use(ebOffer),'player E crashes e-bike immediately');
  assert.ok(eb2.crashed&&eb2.fromRat&&eb2.cleaner&&G.npcs.includes(eb2.cleaner),'player-caused crash flagged fromRat and summons G.npcs cleaner');
  assert.equal(Satire.attachment().filter(([title])=>title==='外卖超时好评补偿费').length,1,
    '玩家造成翻车保留原有补偿费');
  const returning=eb2.rider;
  assert.equal(returning.returnBike,eb2);
  const blast={x:eb2.x/TILE,z:eb2.y/TILE,base:eb2.baseY,scope:'street'};
  CITYDAMAGE.area({...blast,base:blast.base+6},.3,true,{blast:1});
  assert.ok(!eb2.destroyed,'另一层的爆炸不损毁街面电动车');
  CITYDAMAGE.area(blast,.3,true,{blast:1});
  assert.ok(eb2.destroyed&&!returning.returnBike&&G.npcs.includes(returning),'原车损毁，解除返回任务并保留附近骑手');
  function advance(seconds){
    for(let i=0;i<Math.round(30*seconds);i++){
      G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);
    }
  }
  advance(13);
  assert.ok(eb2.cleanedFood&&!eb2.righted&&!eb2.rider&&!Passengers.riding(returning),
    '车已毁时只清理掉落物，不能扶车或复骑');

  // Clear the spill, then let hazards change while the courier is walking back.
  DeliveryTraffic.reset();
  const interrupted=DeliveryTraffic.spawn({x:58.5*TILE,y:53.5*TILE,yaw:0,brand:'yellow'});
  rat.x=interrupted.x-TILE;rat.y=interrupted.y;
  const rider=interrupted.rider;
  assert.ok(DeliveryTraffic.use(DeliveryTraffic.offer()));
  for(let i=0;i<360&&!interrupted.righted;i++)advance(1/30);
  assert.ok(interrupted.righted&&rider.returnBike===interrupted);
  const at={scope:'street',x:interrupted.x/TILE,z:interrupted.y/TILE,base:interrupted.baseY};
  function tryReturn(){
    // 排除惊恐和距离的影响，骑手在车旁、扶正的等待期已过。
    const yaw=interrupted.heading;
    Object.assign(rider,{state:'walk',fear:0,alarm:null,
      x:interrupted.x+.88*TILE*Math.cos(yaw),y:interrupted.y-.88*TILE*Math.sin(yaw)});
    assert.equal(npcAssignment(rider,dt,false),false,'危险仍在时，返回任务应把移动交还给 NPC');
    assert.ok(!Passengers.riding(rider)&&rider.returnBike===interrupted);
  }
  assert.ok(TideFire.light(at,30,true,0,true));
  advance(4);
  assert.ok(!Passengers.riding(rider)&&!interrupted.resumed,'清场后车旁起火，不能上车');
  tryReturn();
  TideFire.douse(at.x,at.base,at.z,2,at.scope);
  RoadCuts.insert(RoadCuts.crater(at.x,at.base,at.z,2.4,.9));
  RoadCuts.settle(.52);
  assert.ok(safeSurface(at.x,at.z,at.base+6,'street'),'同一平面另一层仍可通行');
  assert.ok(!safeSurface(at.x,at.z,at.base-.9,'street'),'坑底和原路面均属于受损范围');
  advance(3);
  tryReturn();
  assert.ok(!interrupted.resumed&&rider.returnBike===interrupted,'车辆陷在坑中不能复骑');
  CITYDAMAGE.area(at,.5,true,{blast:1});
  RoadDamage.reset();
  advance(4);
  assert.ok(interrupted.destroyed&&!rider.returnBike&&!interrupted.rider&&!Passengers.riding(rider),
    '返回途中原车被炸毁，危险消除也不能重新绑定');
  DeliveryTraffic.reset();
  // Pouncing/knocking down a delivery rider must never make them vanish while visible/near the player
  const eb3=DeliveryTraffic.spawn({x:58.5*TILE,y:50.5*TILE,yaw:0,reckless:false,brand:'yellow'});
  const r3=eb3.rider;
  rat.x=r3.x;rat.y=r3.y-12;
  npcKnockDown(r3,Math.PI/2);
  G.t+=1/30;updateNPCs(1/30);DeliveryTraffic.update(1/30);
  assert.ok(eb3.crashed,'knocking down riding delivery npc crashes their e-bike');
  assert.ok(G.npcs.includes(r3),'delivery rider stays in G.npcs right after knockdown');
  assert.equal(r3.state,'slip','delivery rider transitions cleanly into slip');
  // Even after expire passes and cleaner finishes, rider must NOT vanish while player is nearby
  eb3.expire=G.t-1;
  for(let i=0;i<60;i++){G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);}
  assert.ok(G.npcs.includes(r3),'delivery rider does not vanish on screen after knockdown/expire');
  // Even if the crashed scooter is >68 tiles away, a rider near the player stays in G.npcs until out of sight
  eb3.x=rat.x+80*TILE;eb3.y=rat.y;
  r3.x=rat.x+TILE;r3.y=rat.y;
  G.t+=1/30;DeliveryTraffic.update(1/30);updateNPCs(1/30);
  assert.ok(eb3.retired&&!r3.returnBike&&G.npcs.includes(r3),'回收远车，附近骑手继续独立活动');
  // Once rider is far out of sight and calm, orphan cleanup detaches them
  r3.state='walk';r3.fear=0;r3.dead=false;r3.x=rat.x+75*TILE;r3.y=rat.y;
  G.t+=1/30;DeliveryTraffic.update(1/30);
  assert.equal(G.npcs.includes(r3),false,'detached delivery rider cleans up once far out of sight');
  G.cars=[];

  DeliveryTraffic.reset();
  // A boxed-in rider waits, then makes one continuous turn when the way back opens.
  {
    const blocked=isBlockedAt,poops=G.poops;
    const x=60*TILE,y=50*TILE;
    const bike=DeliveryTraffic.spawn({x,y,yaw:0,speed:1,reckless:false});
    const ride=frames=>{
      for(let i=0;i<frames;i++){G.t+=dt;DeliveryTraffic.update(dt);}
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
      for(let i=0;i<frames;i++){G.t+=dt;DeliveryTraffic.update(dt);}
    };
    try{
      G.poops=[];
      isRoadCell=()=>true;
      G.cars=[{x,y:y+2.6*TILE,dir:3,speed:4*TILE}];
      for(const sign of [1,-1,0]){
        isBlockedAt=px=>sign===0?Math.abs(px-x)>.1*TILE:sign<0&&px>x;
        const bike=DeliveryTraffic.spawn({x,y,yaw:0,speed:5,reckless:false});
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
      const bike=DeliveryTraffic.spawn({x,y,yaw:0,speed:5,reckless:false});
      ride(45);
      assert.ok(bike.x===x&&bike.yaw===0&&bike.curSpeed<.1,'wait for a brief stop');
      ride(125);
      assert.ok(bike.x>x+1.65*TILE&&bike.yaw===0,'bypass prolonged standstill');

      // On a three-tile road the rider can pass diagonally and merge back.
      isRoadCell=tx=>tx>=60&&tx<=62;
      const slow={x:x+.3*TILE,y:y+5*TILE,dir:1,speed:2*TILE};
      G.cars=[slow];
      const fast=DeliveryTraffic.spawn({x:slow.x,y,yaw:0,speed:6,reckless:false});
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
      const turning=DeliveryTraffic.spawn({x,y,yaw:0,speed:5,reckless:false});
      turning.nextRoute=G.t;
      ride(45);
      assert.ok(turning.yaw===-Math.PI/2&&turning.x<x,'take open junction before leaving the road');
    }finally{
      isBlockedAt=blocked;isRoadCell=road;G.cars=cars;G.poops=poops;
    }
  }

  DeliveryTraffic.reset();

})();
