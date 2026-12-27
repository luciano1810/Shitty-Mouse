// 地图从已编译的行车道取线形和站序，站台编号在各方向间共用。几何只随底图发送一次。
function busMapData(network,path){
  const runs=[],lanes=[],indices=new Map();
  for(const run of network.runs){
    const line=run.line;
    const sections=run.legs.map(({lane,edge})=>{
      let index=indices.get(lane);
      if(index==null){
        index=lanes.length;
        const points=lane.pts.filter((p,i,a)=>{
          if(i===0||i===a.length-1)return true;
          const l=a[i-1],r=a[i+1];
          return Math.abs((l.x-p.x)*(r.z-p.z)-(l.z-p.z)*(r.x-p.x))>.0001;
        });
        lanes.push({path:path(points),offset:edge.laneOff,lines:[]});
        indices.set(lane,index);
      }
      if(!lanes[index].lines.includes(line.id))lanes[index].lines.push(line.id);
      return index;
    });
    runs.push({line:line.id,reverse:run.reverse,sections,stops:run.calls.map(q=>q.stop.id)});
  }
  return {runs,lanes,
    lines:network.lines.map(({id,name,via,color})=>({id,name,via,color:'#'+color.toString(16).padStart(6,'0')})),
    stops:network.stops.map(({id,x,z,name,y,metro})=>({id,x,z,name,y,metro}))};
}

// 大图显示全城车辆与跳站方向。小地图只传附近的车辆。
function busMapLive(network,local=false){
  const vehicles=[],diversions={};
  network.runs.forEach((run,i)=>{
    if(!local){
      for(const q of run.calls)if(AssetDamage.broken(q.next.stop))diversions[i+'_'+q.index]=busNextName(q.next);
    }
    for(const car of run.cars){
      if(!car.active||!car.bus.inService||run.line.closed)continue;
      if(local&&CityMath.dist2(car.x,car.z,rat.x/TILE,rat.y/TILE)>26**2)continue;
      vehicles.push([i,+car.x.toFixed(2),+car.z.toFixed(2),+car.yaw.toFixed(2),rat.ride?.car===car]);
    }
  });
  return {vehicles,diversions,down:network.lines.filter(l=>l.closed).map(l=>l.id),
    broken:network.stops.filter(AssetDamage.broken).map(s=>s.id)};
}
