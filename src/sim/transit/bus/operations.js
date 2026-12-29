// 运营只决定走哪一段、何处停靠和何时发车。跟车、路口、车身接触及事故仍由道路车流推进。
function cityBuses(S,{lanes,closures,riders,asset,riding,inView}){
  const {runs,lines,stops}=S.busNetwork;
  const {dist2,wrap,clamp}=CityMath;
  const fleet=[];
  let revision=-1,dispatchAt=0;
  for(const run of runs){
    // 占用原街面车池。短线每方向两车，长线按里程和设计班距给车，每方向最多六车。
    const size=clamp(Math.round(run.length/Math.max(630,run.line.headway*8)),2,6);
    for(let i=0;i<size;i++){
      const car=S.cars[fleet.length];
      car.bus={run,passengers:[],door:0};
      run.cars.push(car);
      fleet.push(car);
    }
  }

  function start(){
    for(const st of stops)st.arrival=0;
    for(const line of lines)line.closed=closures.has(line.id);
    for(const run of runs)for(const q of run.calls)q.duration=q.interval+2.6;
    revision=-1;
    dispatchAt=S.simTime+3;
    for(const car of fleet){
      const b=car.bus,{run}=b;
      b.call=null;b.door=0;b.hold=0;b.inService=false;b.request=false;
      if(!run.line.closed)dispatch(car,(run.cars.indexOf(car)+S.rng()*.45)/run.cars.length,true);
    }
  }
  function visible(car){
    const {x,z}=S.playerRef;
    return riding(car)||dist2(car.x,car.z,x,z)<85*85||inView(car.x,car.z,8,car.y+1.5);
  }
  function dispatch(car,fraction,initial){
    const b=car.bus,{run}=b;
    const distance=fraction*run.length;
    for(let k=0;k<32;k++){
      const at=wrap(distance+Math.ceil(k/2)*(k%2?1:-1)*9,run.length);
      const i=run.legs.findIndex(l=>at<l.offset+l.lane.total);
      const leg=run.legs[i],s=at-leg.offset;
      if(s<8||s>leg.lane.total-8)continue;
      const p=lanes.lanePos(leg.edge,leg.dir,s,{});
      if(!initial&&(dist2(p.x,p.z,S.playerRef.x,S.playerRef.z)<90*90||inView(p.x,p.z,9,p.y+1.6)))continue;
      if(fleet.some(c=>c.active&&Math.abs(c.y-p.y)<1.8&&dist2(p.x,p.z,c.x,c.z)<25*25))continue;
      if(!S.population.placeStreetCar(car,leg.edge,leg.dir,s,p,null,'bus',run.line.clearance))continue;
      b.i=i;b.call=null;b.door=0;b.hold=0;b.at=at;b.inService=true;
      // 渲染车位会复用，部件和耐久只属于本次出车。
      b.doors=BusCabin.doorZ.map(z=>Object.assign(asset('glassDoor','cabin'),{vehicle:car,z}));
      b.request=false;
      b.next=run.calls.reduce((a,q)=>wrap(q.at-at,run.length)<wrap(a.at-at,run.length)?q:a);
      b.pace=1;b.leftAt=null;b.still=0;
      car.colorHex=run.line.color;
      car.lineId=run.line.id;
      car.cruise=leg.speed;
      car.speed=Math.min(car.speed,car.cruise);
      riders.seed(car);
      return;
    }
  }
  function available(car){
    return car.active&&car.bus.inService&&!car.drop&&!car.effect?.crashed&&
      !car.effect?.brakeFailed&&!car.effect?.tow&&!car.effect?.park;
  }
  function depart(b){
    b.leftAt=b.call?S.simTime:null;
    if(b.call)b.call.stop.arrival--;
    b.call=null;b.next=b.next.next;b.hold=0;
  }
  function withdraw(car){
    const b=car.bus;
    if(b.call)b.call.stop.arrival--;
    b.inService=false;b.door=0;b.hold=0;b.call=null;b.request=false;
    riders.evacuate(car);
  }
  function update(car,dt){
    const b=car.bus,{run}=b;
    if(!available(car)){
      if(b.inService)withdraw(car);
      return;
    }
    if(run.line.closed){
      if(car.speed<.15)withdraw(car);
      return;
    }
    // 连续车身检测可能回退一次过弯，只有真实提交后才换路段。
    const leg=run.legs[b.i];
    if(car.edge!==leg.edge||car.dir!==leg.dir){
      if(b.next.i===b.i)depart(b); // 打滑越站
      b.i=(b.i+1)%run.legs.length;
      car.cruise=run.legs[b.i].speed;
    }
    b.at=run.legs[b.i].offset+car.s;
    const next=b.next;
    if(busDwelling(b)){
      // 已在过门的人先走完。尚未乘降时站台损毁，取消本次开门。
      if(b.call&&b.served!==b.call&&!busStopOpen(b.call.stop,run.line))b.hold=0;
      else b.hold=Math.max(0,b.hold-dt);
      b.door=clamp(b.door+(b.hold>.48?1:-1)*dt*2.6,0,1);
      if(!b.hold&&!b.door&&b.call)depart(b);
    }else if(next.i===b.i&&car.mode==='drive'){
      const ds=next.s-car.s;
      if(!busStopOpen(next.stop,run.line)||ds<-.6)depart(b);
      else if(ds<=.1&&car.speed<.22&&!car.effect?.slipT){
        b.call=next;
        b.request=false;
        b.hold=BUS_DWELL;
        b.call.stop.arrival++;
        if(b.leftAt!=null){
          const elapsed=(S.simTime-b.leftAt)*S.wf;
          const typical=clamp(elapsed,next.interval*.6,next.interval*2.5+6);
          next.duration=CityMath.lerp(next.duration,typical,.4);
        }
        car.speed=0;
      }
    }
    if(busStopping(car)&&car.speed<.22&&!car.effect?.slipT){
      car.speed=0;
      b.request=false;
      b.hold=BUS_DWELL;
    }
    // 乘客过门是计划停车，不能带着解堵优先权驶离。
    if(busDwelling(b))car.stuckT=0;
    b.still=car.speed<.4&&!busDwelling(b)?b.still+dt:0;
    if(!S.seeding)riders.update(car,dt);
  }
  function regulate(run){
    // 缩小速度差，防止同向列车式跟驰。补车只从最大空档进入，不在站前临时放车。
    let gap=-1,from=0;
    for(const car of run.cars){
      if(!available(car))continue;
      const b=car.bus;
      let front=run.length;
      for(const other of run.cars)if(other!==car&&available(other))
        front=Math.min(front,wrap(other.bus.at-b.at,run.length));
      b.pace=clamp(.52+front*run.cars.length/run.length*.6,.58,1);
      if(front>gap){gap=front;from=b.at;}
    }
    const replacement=run.cars.find(c=>!c.active);
    if(replacement)dispatch(replacement, gap<0?S.rng():(from+gap*.5)/run.length,false);
  }
  function advance(dt){
    if(RoadCuts.edgeRevision!==revision){
      revision=RoadCuts.edgeRevision;
      for(const line of lines)if(!line.closed&&busRouteCut(line,S.city,lanes)){
        closures.add(line.id);
        line.closed=true;
      }
    }
    for(const car of fleet){
      update(car,dt);
      if(car.active&&!car.bus.inService&&!car.effect&&!visible(car)){
        S.junctions.releaseNode(car);
        car.active=false;
      }
    }
    if(S.simTime>=dispatchAt){
      dispatchAt=S.simTime+3;
      riders.retire();
      for(const run of runs)if(!run.line.closed)regulate(run);
    }
  }
  function approach(car){
    const b=car.bus,next=b.next;
    if(busDwelling(b)||!b.inService||b.run.line.closed)return car.s;
    return next.i===b.i&&busStopOpen(next.stop,b.run.line)?next.s:null;
  }
  function following(car){
    const {run,i}=car.bus;
    return run.legs[(i+1)%run.legs.length];
  }
  function clear(){
    for(const car of fleet)riders.clear(car);
  }
  return {start,advance,approach,following,available,clear,fleet};
}
