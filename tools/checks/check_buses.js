// 从实际路网和场景碰撞体检查双向站序、站台可达性、分层停运与地图联动。
(()=>{
  tideBoot();
  // 出生点在室内，街面车流每两帧推进一次。
  const step=()=>{for(let i=0;i<2;i++)tideTick(1/60,'[]');};
  tideTick(1/60,JSON.stringify([['start','home']]));
  const network=CL3.busNetwork();
  const {lines,runs,stops}=network;
  const run=id=>lines.find(l=>l.id===id).runs[0];
  const via=id=>run(id).calls.map(q=>q.stop.name);
  const fleet=runs.flatMap(r=>r.cars);
  assert.ok(new Set(fleet).size===fleet.length&&fleet.length<=60,'常规车池内限额配车');
  assert.ok(fleet.every(c=>!c.active||c.type==='bus'&&c.bus.run.line.id===c.lineId));
  assert.ok(runs.every(r=>r.cars.some(c=>c.active&&c.bus.passengers.some(n=>
    n.vehicleSeat?.to&&Passengers.riding(n)===c&&!G.npcs.includes(n)))),'运营方向缺车或乘客归属不正确');
  const unreachable=stops.filter(st=>!st.calls.length||!BusPassengers.landing(st,1)||!BusPassengers.landing(st,-1));
  assert.equal(unreachable.length,0,'没有可用的出口 '+unreachable.map(st=>st.id+' '+st.name).join(', '));
  for(const r of runs){
    const car=r.cars.find(c=>c.active);
    let distance=0;
    for(let i=0;i<r.legs.length;i++){
      const leg=r.legs[i],next=r.legs[(i+1)%r.legs.length];
      assert.ok((leg.dir>0?leg.edge.b:leg.edge.a)===(next.dir>0?next.edge.a:next.edge.b),
        r.line.id+' 断路 '+leg.edge.roadId+' → '+next.edge.roadId);
    }
    for(const q of r.calls){
      const {lane}=r.legs[q.i],st=q.stop;
      const at=LaneGraph.polyAt(lane.pts,lane.cum,q.s);
      const along=(st.x-at.x)*at.dx+(st.z-at.z)*at.dz;
      const side=(at.x-st.x)*at.dz-(at.z-st.z)*at.dx;
      assert.ok(side>car.width3*.5&&side<5&&along>BusCabin.rear*car.scale&&along<BusCabin.front*car.scale&&Math.abs(at.y-st.y)<.5,
        r.line.id+' 站牌不在两门之间或高度不符 '+st.id+' '+[along,side,at.y,st.y]);
      // 每扇门都查门中心和靠近两侧门框的路缘，覆盖不同车长和高架站台。
      const pose=VehicleSupport.road(at);
      for(const door of [BusCabin.front,BusCabin.rear])for(const offset of [-.16,0,.16]){
        const p=RigidSupport.point(pose,BusCabin.edge(car),0,(door+offset)*car.scale);
        assert.ok(BusPassengers.surface(p.x,p.z,p.y),r.line.id+' '+st.id+' 门外阻塞 '+door+' / '+offset);
      }
      const time=CL3.busArrivals(q);
      assert.ok(time.here||Number.isFinite(time.seconds)&&time.seconds>=0,'到站时间 '+st.id);
      distance+=CityMath.wrap(q.next.at-q.at,r.length);
    }
    assert.ok(Math.abs(distance-r.length)<.01,r.line.id+' 站序倒置或在一圈中重复折返');
  }
  for(const id of ['07','09'])assert.ok(['白帆站','空港大道','帆影汇'].every(n=>via(id).includes(n)));
  for(const id of ['X1','10']){
    const r=run(id),upper=r.calls.find(q=>q.stop.id==='P153');
    assert.equal(upper.next.stop.id,'P150');
    assert.ok(upper.next.at-upper.at<185&&upper.next.at-upper.at>160,'机场绕行');
    assert.ok(!via(id).includes('白帆站')&&!via(id).includes('空港大道'));
  }
  assert.deepEqual(via('X1'),['新湾城东','T1 出发层','T1 到达层']);
  assert.deepEqual(via('C1').slice(1),via('C2').slice(1).reverse());
  const map=JSON.parse(tideMap()).bus;
  assert.deepEqual(map.runs.map(r=>r.stops),runs.map(r=>r.calls.map(c=>c.stop.id)));
  const express=run('X1'),upper=express.calls[1],lane=express.legs[upper.i].lane;
  upper.stop.broken=true;
  const outage=busMapLive(network);
  assert.equal(outage.diversions[runs.indexOf(express)+'_0'],'T1 到达层','下一站未跳过损毁站牌');
  assert.ok(!('arrivals' in outage),'公交地图不应请求站牌倒计时');
  assert.ok(!outage.down.length&&!busStopOpen(upper.stop),'单独站牌损毁误停整线');
  upper.stop.broken=false;
  // 重叠路障各自退场。失效的临时记录不能让沿固定路线行驶的车永远停在路口。
  const curb=express.legs[express.calls[0].i].edge;
  const node=curb.a,wreck={crashed:true},tree=DamageUtilities.api.addFallenObstacle(node,false);
  CL3.markHazard(node.x,node.z,4,0,wreck);
  CL3.markHazard(node.x,node.z,4,0,tree);
  DamageUtilities.api.removeFallenObstacle(tree.id);
  step();
  assert.ok(node._hazard&&curb._blocked&&curb._hazards.length===1,'清理倒伏物不应解除事故车占用');
  wreck.towed=true;step();
  assert.ok(!node._hazard&&!curb._blocked&&!curb._hazards,'清场后车道或路口仍被封锁');
  // 二层断路只中断两条快线，不能把一层接驳线一起停掉。
  const pos=LaneGraph.polyAt(lane.pts,lane.cum,upper.s);
  const collapse=y=>{RoadCuts.insert(RoadCuts.crater(pos.x,y,pos.z,2,1));RoadCuts.settle(.5);step();};
  collapse(pos.y);
  assert.deepEqual(busMapLive(network).down.sort(),['10','X1']);
  assert.equal(busTimeText(upper,CL3.busArrivals(upper)),'本局停运');
  RoadCuts.reset();step();
  assert.ok(run('10').line.closed&&run('X1').line.closed,'清除路障不能恢复本局服务');
  collapse(0);
  assert.ok(run('09').line.closed&&!run('07').line.closed,'一层断路影响范围');
  RoadCuts.reset();
  const oldRiders=fleet.flatMap(car=>car.bus.passengers);
  Tide.resetRound();Tide.beginRun('home');step();
  assert.ok(!WorldManager.busClosures.size&&CL3.busNetwork().lines.every(l=>!l.closed),'新局仍在停运');
  assert.ok(oldRiders.every(n=>!Passengers.riding(n)),'重开后上局乘客仍占用车内座位');
  assert.ok(CL3.busNetwork().runs.every(r=>r.cars.some(c=>c.active&&c.bus.passengers.length>1)),
    '重开后有线路未重新载客');
})();
