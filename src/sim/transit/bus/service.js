// 只检查断口所在高度的行车线。路牌单独损毁时跳站，同一条线路的两个方向共用停运状态。
function busRouteCut(line,city,lanes){
  for(const site of RoadCuts.sites){
    for(const run of line.runs)for(const {lane,edge} of run.legs){
      if(!edge.guided&&CityMath.dist2(site.x,site.z,edge.midX,edge.midZ)>(edge.len*.5+site.r+12)**2)continue;
      const p=lanes.projectOnLine(lane,site.x,site.z,edge.guided?site.y:null);
      if(!p)continue;
      if(site.bridge?!RoadCuts.inside(site,p.x,p.z):RoadCuts.distance(site,p.x,p.z)>site.front)continue;
      if(edge.guided)return true;
      const bridge=city.bridgeAt(p.x,p.z);
      const height=bridge?bridge.height(bridge.along(p.x,p.z)):
        lanes.polyAt(lane.pts,lane.cum,p.t).y;
      if(Math.abs(height-site.y)<1.9)return true;
    }
  }
  return false;
}

// 乘降和报站检查本班车。候车只需同一站台仍有任意线路运营。
function busStopOpen(stop,line){
  return !!stop&&!AssetDamage.broken(stop)&&(line?!line.closed:stop.calls.some(c=>!c.run.line.closed));
}

// 站台损毁后保留行车里程和几何站序，车内屏、站牌、乘客目的地和地图只指向可停靠站。
function busCalling(first){
  let q=first;
  do{
    if(busStopOpen(q.stop,q.run.line))return q;
    q=q.next;
  }while(q!==first);
  return null;
}
function busNextName(first){
  return busCalling(first)?.stop.name??'暂停服务';
}

const BUS_DWELL=5;
// 按钮和车门受损都向同一个调度器请求停车。只有实际进站才设置 call、交换乘客和推进站序。
function busRequestStop(car){
  const b=car.bus;
  if(!b.inService||b.run.line.closed||car.effect?.crashed||car.effect?.brakeFailed)return false;
  if(busDwelling(b))b.hold=Math.max(b.hold,BUS_DWELL);
  else b.request=true;
  return true;
}
const busDwelling=b=>!!(b.call||b.hold||b.door);
const busStopping=car=>car.bus.request&&car.mode==='drive'&&!car._inNode;
function busRampSpeed(y,yaw,ahead){
  const bend=Math.abs(CityMath.angleDiff(yaw,ahead));
  return Math.min(Math.sqrt(24/Math.max(.08,bend)),y<2.7?7:16);
}

// 站间时间按沿途路段估算。机场组合段包含高速、连续弯道和慢行区，用各段实际限速积分。
function busLegTime(leg,s){
  const u=CityMath.clamp(s/leg.lane.total,0,1);
  if(!leg.profile)return leg.time+u*leg.seconds;
  const last=leg.profile.length-1,i=Math.min(last-1,Math.floor(u*last));
  return leg.time+CityMath.lerp(leg.profile[i],leg.profile[i+1],u*last-i);
}

// 实体站牌按实际车位估算到站时间。用之前完成的班次修正路口耗时，余程按当前位置折算。
function busArrivals(call,available,weather){
  const {run}=call;
  let here=null,seconds=Infinity,delayed=false;
  if(busStopOpen(call.stop,run.line))for(const car of run.cars){
    if(!available(car))continue;
    const b=car.bus;
    if(b.call===call){here=car;continue;}
    const leg=run.legs[b.i];
    const clock=busLegTime(leg,car.s);
    let q=b.call?b.call.next:b.next;
    const reached=q.i===b.i&&car.s>=q.s-.1&&!b.call;
    const remain=b.call?1:reached?0:Math.min(1,CityMath.wrap(q.time-clock,run.period)/q.interval);
    let eta=b.hold+remain*q.duration/(weather*Math.max(.8,b.pace));
    if(!b.call&&car.speed<.4*leg.speed)eta+=Math.min(12,2+b.still*.3);
    for(;q!==call;q=q.next){
      if(busStopOpen(q.stop,run.line))eta+=BUS_DWELL;
      eta+=q.next.duration/weather;
    }
    if(eta<seconds){seconds=eta;delayed=b.still>12;}
  }
  return {here,seconds:isFinite(seconds)?Math.ceil(seconds):null,delayed};
}

function busTimeText(call,info){
  if(call.run.line.closed)return '本局停运';
  if(!busStopOpen(call.stop,call.run.line))return '本站停用';
  if(info.here)return info.here.bus.hold>.8?'已到站':'即将发车';
  if(info.seconds==null)return '待发车';
  if(info.delayed)return '延误 · 约'+info.seconds+'秒';
  if(info.seconds<4)return '即将到站';
  return info.seconds<60?info.seconds+'秒':Math.floor(info.seconds/60)+'分'+String(info.seconds%60).padStart(2,'0')+'秒';
}
