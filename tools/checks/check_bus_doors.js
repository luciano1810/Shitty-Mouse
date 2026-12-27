// 真实车流中走到司机身旁操作驾驶台，再用同一扇门验证范围伤害、冲刺撞击和临停。
(()=>{
  tideBoot();
  tideTick(1/60,JSON.stringify([['start','home']]));
  const fleet=CL3.busNetwork().runs.flatMap(r=>r.cars);
  const car=fleet.find(c=>{
    const b=c.bus;
    if(!c.active||!b.inService||busDwelling(b)||c.mode!=='drive'||c._inNode||c.effect?.crashed||
       Math.abs(c.y)>.3||c.edge.guided||b.run.legs[b.i].lane.total-c.s<18||
       b.next.i===b.i&&b.next.s-c.s<12)return false;
    const pose=VehicleSupport.road(c);
    return [0,.75,1.5].every(d=>{
      const p=RigidSupport.point(pose,BusCabin.edge(c),0,BusCabin.rear*c.scale+d);
      return BusPassengers.surface(p.x,p.z,p.y);
    });
  });
  assert.ok(car,'需要一辆可以在路边落脚的运营车');
  CITYGAME.goto(car.x,car.z);
  const b=car.bus,k=car.scale,next=b.next,count=b.passengers.length;
  const [front,rear]=b.doors;
  assert.ok(front!==rear&&rear.family==='cabin'&&DamageMaterial.material(rear.type)==='glass');
  const tick=()=>{G.t+=.05;CL3.update(.05,null,{player:{x:rat.x/TILE,z:rat.y/TILE}});};
  function ride(){
    playerSupport({car,source:'traffic',moving:true,cabin:true,lx:0,lz:BusCabin.rear*k,
      h:BusCabin.floor*k,yaw:car.yaw});
    TrafficContact.carryRider('traffic');
  }
  function outward(distance){
    const yaw=rat.ride.yaw,x=-Math.cos(yaw),y=Math.sin(yaw);
    rat.vx=x*distance*TILE/.03;rat.vy=y*distance*TILE/.03;
    assert.ok(BusRide.move(.03,{x,y}));
  }
  function along(z){
    const yaw=rat.ride.yaw,x=Math.sin(yaw),y=Math.cos(yaw),d=z*k-rat.ride.lz;
    rat.vx=x*d*TILE/.03;rat.vy=y*d*TILE/.03;
    assert.ok(BusRide.move(.03,{x:x*d,y:y*d}));
    rat.vx=rat.vy=0;
  }
  function stopped(){
    for(let i=0;i<50&&b.door<1;i++){
      tick();
      assert.ok(!b.door||car.speed<.22,'尚未停稳时开门');
    }
    assert.ok(b.door===1&&!b.request&&!b.call&&b.next===next,'临停不能冒充进站');
    assert.equal(b.passengers.length,count,'临停不能交换乘客');
  }
  ride();
  car.speed=3;
  assert.equal(Interactions.scan(),null,'后门不能遥控开门');
  Tide.command(['key','KeyE',true]);
  assert.ok(!b.request);
  along(BusCabin.front);
  assert.equal(Interactions.scan(),null,'前门不能遥控开门');
  along(BusCabin.driver.z);
  const target=Interactions.scan().t;
  assert.equal(target.kind,'busButton');
  FocusView.update();
  assert.ok(Tide.focus?.label==='按开门按钮'||Tide.prompt==='E 按开门按钮','司机旁缺少开门操作提示');
  along(BusCabin.rear);
  FocusView.update();
  assert.ok(!Tide.focus&&!Tide.prompt,'离开司机后不能保留开门提示');
  BusRide.pressButton(target);
  assert.ok(!b.request,'离开司机后旧交互应失效');
  along(BusCabin.driver.z);
  Tide.command(['key','KeyE',true]);
  assert.ok(b.request&&!b.door&&car.speed===3);
  along(BusCabin.rear);
  outward(1.5);
  assert.ok(BusRide.active()&&rat.ride.lx===BusCabin.limit(car),'行驶中穿过关闭的后门');
  stopped();
  outward(.15);
  assert.ok(BusRide.active()&&rat.ride.lx<BusCabin.limit(car));
  b.hold=.5;
  outward(0);tick();
  assert.ok(b.door===1&&b.hold>.7,'门槛上有人时不能夹人');
  outward(1);
  assert.ok(!BusRide.active()&&!rat.onCar&&Number.isFinite(playerGround()),'临停无法走下车');
  for(let i=0;i<30&&busDwelling(b);i++)tick();
  assert.ok(!busDwelling(b)&&!b.call&&b.next===next,'自动关门后站序错误');
  ride();
  const pos=BusCabin.point(car,BusCabin.doorX,BusCabin.floor,BusCabin.rear);
  const impact={...pos,base:pos.y,scope:'street'};
  const targets=CITYDAMAGE.targets(impact,.1,{blast:1});
  assert.ok(targets.has(rear)&&!targets.has(front),'范围查询应只命中后门');
  assert.ok(!CITYDAMAGE.targets({...impact,base:pos.y-5},.1,{blast:1}).has(rear),'不能跨层命中');
  const total=CITYDAMAGE.stats().total;
  CITYDAMAGE.area(impact,.1,true,{cars:false,amount:CITYDAMAGE.strength(rear.type)-1});
  assert.ok(!rear.broken&&!b.request,'非致命撞击不应触发临停');
  car.speed=2;
  outward(1);
  rat.dashT=.1;rat.smashCool=0;
  ratSmashCheck();
  assert.ok(rear.broken&&!front.broken&&b.request&&!b.door,'车内冲刺没有通过统一耐久击破后门');
  assert.ok(!BusCabin.clearDoor(car,BusCabin.front*k)&&BusCabin.clearDoor(car,BusCabin.rear*k));
  assert.ok(!CITYDAMAGE.damage(rear,99,false,true,impact));
  assert.equal(CITYDAMAGE.stats().total,total+1,'同一扇门只能结算一次');
  assert.ok(!car.effect?.crashed&&fleet.every(c=>c===car||!c.bus.doors?.some(o=>o.broken)));
  const group=new THREE.Group(),view=busFittings({group,textures:[]},buildBusGeo());
  function draw(c){
    view.add(c,c.x,c.y,c.z,c.yaw,0,0,c.scale);
    view.finish();
    return group.children[0].children.filter(m=>m.isInstancedMesh).map(m=>m.count);
  }
  assert.deepEqual(draw(car),[4,4],'折叠门框和玻璃应一起移除');
  assert.deepEqual(draw(fleet.find(c=>c!==car&&c.bus.inService)),[8,8],'同一渲染位置换车后不应沿用破损');
  stopped();
  outward(1);
  assert.ok(!BusRide.active()&&rear.broken);
  Tide.resetRound();Tide.beginRun('home');tideTick(1/60,'[]');tideTick(1/60,'[]');
  assert.ok(!rear.broken&&CL3.busNetwork().runs.every(r=>r.cars.every(c=>
    !c.bus.inService||c.bus.doors.every(o=>!o.broken&&o!==rear))),'新局应复原车门');
})();
