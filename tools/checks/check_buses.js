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
  function compareNearbyBuses(){
    const {stops,runs}=CL3.busNetwork();
    const check=(x,z,r)=>{
      const all=[],buses=[];
      CL3.nearCars(x,z,r,c=>{if(c.bus)all.push(c.id);});
      CL3.nearBuses(x,z,r,c=>{buses.push(c.id);});
      assert.deepEqual(buses,all,'公交车的距离、拖运过滤和顺序应与完整车池一致');
    };
    for(const st of stops)check(st.x,st.z,34);
    for(const run of runs)for(const c of run.cars)if(c.active)check(c.x+34,c.z,34);
    check(0,0,Infinity);
  }
  compareNearbyBuses();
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
  // 从立交两端连接的道路独立量出直达里程，分岔和弯径改动后不用手填站间距离。
  const ramp=CITY3D.highways.find(h=>h.id==='fy-curb-link');
  const axis=({points:pts})=>({pts,...LaneGraph.cumLine(pts)});
  const deck=axis(CITY3D.highways.find(h=>h.id===ramp.links[0]));
  const curbRoad=axis(CITY3D.roads.find(h=>h.id===ramp.links[1]));
  const along=(road,p)=>LaneGraph.projectOnLine(road,p.x,p.z).t;
  let transfer;
  for(const id of ['X1','10']){
    const r=run(id),upper=r.calls.find(q=>q.stop.id==='P153');
    assert.equal(upper.next.stop.id,'P150');
    assert.equal(upper.i,upper.next.i,'两层之间应直达');
    const {lane}=r.legs[upper.i],distance=upper.next.at-upper.at;
    const direct=deck.total-along(deck,upper.stop)+ramp.length+
      along(curbRoad,upper.next.stop)-along(curbRoad,ramp.points.at(-1));
    // 接机道的半圈外弯多走 π × 横移量，另给靠边和并道的渐变段留 1 米。
    assert.ok(Math.abs(distance-direct)<Math.PI*TIDE_INTERCHANGE.berth.pullIn+1,
      id+' 机场绕行，车道 '+distance+' 米，道路中线 '+direct+' 米');
    if(transfer!=null)assert.ok(Math.abs(transfer-distance)<.01,'两线共用的 T1 车道里程不同');
    transfer=distance;
    const half=r.cars.find(c=>c.active).width3/2;
    let last=upper.s;
    for(const p of ramp.points){
      const y=p.y-RoadFlow.STREET_Y,hit=LaneGraph.projectOnLine(lane,p.x,p.z,y);
      assert.ok(hit&&hit.t>last&&hit.t<upper.next.s&&hit.dist+half<=p.w/2&&
        Math.abs(LaneGraph.polyAt(lane.pts,lane.cum,hit.t).y-y)<.05,
        id+' 车道偏离回转匝道或逆行，距分岔 '+p.s+' 米');
      last=hit.t;
    }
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
  const coach=express.cars.find(c=>c.bus.inService),b=coach.bus;
  const saved={call:b.call,door:b.door,served:b.served};
  Object.assign(b,{call:upper,door:1,served:null});
  BusPassengers.update(coach,0);
  assert.equal(b.served,null,'停稳后站牌才损坏时也不能开始乘降');
  Object.assign(b,saved);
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
  compareNearbyBuses();
  assert.deepEqual(busMapLive(network).down.sort(),['10','X1']);
  assert.ok(!busStopOpen(upper.stop)&&busStopOpen(upper.next.stop),'一层仍有接驳线时应保留候车');
  assert.equal(busTimeText(upper,CL3.busArrivals(upper)),'本局停运');
  RoadCuts.reset();step();
  assert.ok(run('10').line.closed&&run('X1').line.closed,'清除路障不能恢复本局服务');
  collapse(0);
  assert.ok(run('09').line.closed&&!run('07').line.closed,'一层断路影响范围');
  assert.ok(!busStopOpen(upper.next.stop),'全部停运后应解除候车');
  RoadCuts.reset();
  // 让街区系统在有候车亭的实际站台安排岗位，再通过统一损毁入口撞坏站杆。
  const shelters=new Map(CP3.interactables().filter(a=>a.type==='busStop').map(a=>[a.owner.platform,a]));
  const {SIDE}=DistrictPopulation;
  let group,waiter;
  for(const a of CL3.placeAnchors()){
    if(!a.stop||!shelters.has(a.stop.index)||!busStopOpen(a.stop))continue;
    group={i:Math.floor(a.x/SIDE),j:Math.floor(a.z/SIDE),npcs:[]};
    if(CityPopulation.placeCrew(group,new Set([a.id]))){waiter=group.npcs[0];break;}
  }
  assert.ok(waiter?.post?.type==='queue','未生成真实的候车岗位');
  const st=stops[waiter.post.stopIndex],shelter=shelters.get(st.index);
  CITYGAME.goto(st.x,st.z);
  assert.ok(!npcPostBroken(waiter)&&CityFixtures.landmarkOpen(shelter));
  assert.equal(CITYDAMAGE.damage(st,99,false,true,{base:st.y,scope:'street'}),true);
  assert.ok(CITYDAMAGE.destroyed(st.wreckKey)&&!busStopOpen(st)&&busMapLive(network).broken.includes(st.id));
  assert.ok(!CityFixtures.landmarkOpen(shelter),'完好的候车亭不能让已损毁的站台继续吸引行人');
  assert.ok(st.calls.every(q=>{
    const eta=CL3.busArrivals(q);
    return busCalling(q)!==q&&!eta.here&&eta.seconds===null;
  }));
  waiter.state='notice';
  updateNPCs(1/60,true);
  assert.ok(!waiter.post&&!Passengers.riding(waiter),'后台临时反应期间也要解除岗位');
  NpcRoster.remove(G.npcs,waiter);
  assert.equal(CityPopulation.placeCrew(group,new Set([waiter.anchorId])),0,'站牌损毁后不能补人');
  const oldRiders=fleet.flatMap(car=>car.bus.passengers);
  Tide.resetRound();Tide.beginRun('home');step();
  compareNearbyBuses();
  assert.ok(!CITYDAMAGE.destroyed(st.wreckKey)&&busStopOpen(CL3.busNetwork().stops[st.index]),'新局应恢复候车');
  assert.ok(!WorldManager.busClosures.size&&CL3.busNetwork().lines.every(l=>!l.closed),'新局仍在停运');
  assert.ok(oldRiders.every(n=>!Passengers.riding(n)),'重开后上局乘客仍占用车内座位');
  assert.ok(CL3.busNetwork().runs.every(r=>r.cars.some(c=>c.active&&c.bus.passengers.length>1)),
    '重开后有线路未重新载客');
})();
