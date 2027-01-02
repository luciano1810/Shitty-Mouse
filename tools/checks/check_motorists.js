// node tools/checks/verify_wildlife.cjs tools/checks/check_motorists.js
(()=>{
  tideBoot();
  tideTick(1/60,JSON.stringify([['start','home']]));
  let seen=0;
  CL3.nearCars(rat.x/TILE,rat.y/TILE,70,car=>{
    if(car.bus||car.effect?.crashed)return;
    assert.ok(car.crew?.people[0].vehicleSeat.seat.driver,'出车时有司机');
    seen++;
  });
  assert.ok(seen>0);
  const near={x:58.5,z:53.5},dt=1/60;
  const state={group:new THREE.Group(),meshes:{},rng:npcRng(83),simTime:2};
  const occupants=trafficOccupants(state);
  const visible=()=>state.group.children.filter(g=>g.visible&&g.name.startsWith('cars-crew-'));
  const car={...near,active:true,id:900,type:'taxi',scale:1,length3:3.15,width3:1.28,
    y:0,yaw:0,speed:0,colorHex:0xd8a83a,claimAsset:{}};
  const advance=(frames=1,player=near)=>{
    for(let i=0;i<frames;i++)Motorists.advance([car],player,dt);
  };
  advance(60);
  const [driver,passenger]=car.crew.people;
  for(const n of [driver,passenger]){
    assert.equal(Passengers.riding(n),car,'普通停车不离座');
    assert.ok(!G.npcs.includes(n),'车内不参加街面碰撞');
  }
  Object.assign(car,{speed:7,yaw:.68,roll:-.11,slope:.18,scale:1.17,effect:{skid:.25}});
  advance();
  const {x,z,belt}=driver.vehicleSeat.seat;
  const pos=new THREE.Vector3(x,belt,z).multiplyScalar(car.scale)
    .applyEuler(new THREE.Euler(-car.slope,car.yaw+car.effect.skid,car.roll,'YXZ'));
  assert.ok(Math.hypot(pos.x+car.x-driver.x/TILE,pos.y-driver.vehicleSeat.y,pos.z+car.z-driver.y/TILE)<1e-6);
  occupants.begin();occupants.add(car,0);occupants.finish();
  const pair=visible();
  assert.equal(pair.length,2);
  for(const [i,g] of pair.entries()){
    const mesh=g.getObjectByName('human:body'),ticket=car.crew.people[i].vehicleSeat;
    assert.ok(mesh?.isSkinnedMesh&&mesh.skeleton.bones.length>12,'前排使用新版人物骨架');
    g.updateMatrixWorld(true);
    assert.ok(g.matrixWorld.elements.every(Number.isFinite));
    assert.ok(g.position.distanceTo(ticket)<1e-6);
    assert.equal(g.rotation.y,car.yaw+car.effect.skid);
    assert.equal(g.rotation.x,-car.slope);
    assert.equal(g.rotation.z,car.roll);
  }
  occupants.begin();occupants.add(car,1);occupants.finish();
  assert.ok(visible().every((g,i)=>g===pair[i])&&visible().length===2,'车身降档保留原乘员');
  advance(1,{x:300,z:300});
  assert.ok(!car.crew.near);
  advance();
  assert.equal(car.crew.people[0],driver);
  // 在真实 T1 出发层临停，不能把乘客放到桥下，司机保持在驾驶位。
  const b=TIDE_INTERCHANGE.berth,[cx,cz]=TIDE_SITE.world(b.walkU-1.03,b.door);
  const [fx,fz]=TIDE_SITE.world(b.walkU-1.03,b.door-1);
  Object.assign(car,{x:cx,y:TIDE_SITE.terminal.storey,z:cz,loop:{airport:true},curbHold:3,
    speed:0,roll:0,slope:0,scale:1,yaw:Math.atan2(fx-cx,fz-cz),effect:null});
  advance(60,car);
  assert.ok(G.npcs.includes(passenger)&&passenger.deck?.h.id==='fy-dep'&&!Passengers.riding(passenger));
  assert.equal(Passengers.riding(driver),car);
  // 无承载面时保留座位，落回道路后从车旁撤出。同一乘客不再重复入场。
  Object.assign(car,near,{loop:null,curbHold:0,y:70,yaw:0,effect:{crashed:true,x:near.x*TILE,y:near.z*TILE}});
  advance(40);
  assert.equal(Passengers.riding(driver),car);
  car.y=0;
  advance(80);
  assert.equal(driver.state,'flee');
  occupants.begin();occupants.finish();
  assert.equal(visible().length,0);
  assert.ok(pair.every(g=>!g.parent),'乘员离开后释放座舱模型');
  assert.ok(!Passengers.riding(driver)&&!car.crew.people.length);
  assert.ok(!CONTACT3.carHit(driver.x/TILE-car.x,driver.y/TILE-car.z,car.length3,car.width3,0,.32));
  for(const n of [driver,passenger])assert.equal(G.npcs.filter(a=>a===n).length,1);
  Object.assign(car,{claimAsset:{},effect:null});
  advance();
  const next=car.crew.people[0];
  assert.ok(next!==driver&&Passengers.riding(next)===car);
  car.effect={park:{arrived:G.t}};
  advance(75);
  assert.ok(G.npcs.includes(next)&&next.state==='walk'&&!car.crew.people.length);
  Object.assign(car,{claimAsset:{},effect:null});
  advance();
  const last=car.crew.people[0];
  car.active=false;
  advance();
  assert.ok(!Passengers.riding(last)&&!G.npcs.includes(last)&&!car.crew);

  // 在车身局部空间检查蒙皮边界。矮顶跑车、轿车和高顶货车共用这一套检查。
  const v=new THREE.Vector3(),other=v.clone();
  for(const [type,seats] of Object.entries(RoadFleet.frontSeats)){
    const people=seats.map((seat,i)=>({
      look:{...(i?passenger:driver).look,hairStyle:i?'wild':'mohawk',scale:i?1.22:.78,girth:i?1.36:.78},
      vehicleSeat:{seat,x:seat.x,y:seat.belt,z:seat.z}
    }));
    const unit={type,scale:1,crew:{people},roadPose:{yaw:0,roll:0,slope:0}};
    for(const steer of [-.5,.5]){
      unit.steer=steer;
      occupants.begin();occupants.add(unit,0);occupants.finish();
      state.group.updateMatrixWorld(true);
      const groups=visible();
      assert.equal(groups.length,2,type);
      for(const [j,g] of groups.entries()){
        const {geometry,skeleton}=g.getObjectByName('human:body');
        const {position,skinIndex,skinWeight}=geometry.attributes;
        const {wid,height,belt,wheel,driver}=seats[j];
        let crown=-Infinity;
        const grip=[Infinity,Infinity];
        for(let i=0;i<position.count;i++){
          v.fromBufferAttribute(position,i).applyMatrix4(skeleton.bones[skinIndex.getX(i)].matrixWorld);
          const weight=skinWeight.array[4*i+1];
          if(weight)v.lerp(other.fromBufferAttribute(position,i).applyMatrix4(skeleton.bones[skinIndex.getY(i)].matrixWorld),weight/255);
          const h=(v.y-belt)/height;
          crown=Math.max(crown,h);
          if(h>0)assert.ok(Math.abs(v.x)<wid*(.406-.053*h),type+' 穿出侧窗');
          if(!driver)continue;
          const x=v.x-wheel.x,y=v.y-belt-wheel.y,z=v.z-wheel.z;
          const up=y*Math.cos(wheel.tilt)+z*Math.sin(wheel.tilt);
          const depth=z*Math.cos(wheel.tilt)-y*Math.sin(wheel.tilt);
          const side=+(x>0);
          if(Math.abs(x)>.75*wheel.radius)
            grip[side]=Math.min(grip[side],Math.hypot(Math.hypot(x,up)-wheel.radius,depth));
        }
        assert.ok(crown>.62&&crown<1,type+' 窗线与车顶之间的头部高度 '+crown);
        if(driver)assert.ok(grip.every(v=>v<wheel.radius*.24),type+' 双手离开轮圈 '+grip);
      }
    }
    for(const n of people)Passengers.leave(n);
  }
  occupants.begin();occupants.finish();
  assert.equal(state.group.children.length,0);
})();
