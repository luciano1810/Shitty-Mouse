// 立交只裁取实际匝道和运营方向的外侧车道。沿用接机车道的靠边曲线和路口信号，
// 不把这些单向组合边加入随机车流可选的下一跳。
function terminalBusLanes(city,roads,loops){
  const {cumLine,projectOnLine,polyAt}=LaneGraph;
  const {dist2}=CityMath;
  const departures=loops.find(l=>l.id==='fy-departures');
  const arrivals=loops.find(l=>l.id==='fy-arrivals');
  const ramp=id=>city.highways.find(r=>r.id===id).points;
  const mirror=ramp('mirror-exit-3'),capeIn=ramp('cape-exit-0');
  const linkRamp=ramp('fy-curb-link'),capeOut=ramp('cape-exit-2');
  const [, ,entry,exit]=arrivals.gates;
  function nearest(loop,p){
    let best=Infinity,at=0;
    for(let i=0;i<loop.pts.length;i++){
      const q=loop.pts[i],d=dist2(q.x,q.z,p.x,p.z)+(q.y-p.y)**2;
      if(d<best){at=i;best=d;}
    }
    return at;
  }
  // 坡脚和普通道路中心线相交。沿路内实际车道线行驶，在最后几米过渡到匝道。
  function approach(id,toe,dir){
    let best,edge;
    for(const e of roads.get(id)){
      const h=projectOnLine(e,toe.x,toe.z);
      if(!best||h.dist<best.dist){best=h;edge=e;}
    }
    const lane=LaneGraph.laneOf(edge,dir);
    const cut=projectOnLine(lane,toe.x,toe.z);
    const start=dir>0?0:cut.t,end=dir>0?cut.t:lane.total;
    const pts=[];
    for(let d=start;d<end;d+=1){
      const p=polyAt(lane.pts,lane.cum,d);
      const mix=Math.max(0,1-Math.abs(cut.t-d)/7);
      pts.push({x:p.x+(toe.x-cut.x)*mix,z:p.z+(toe.z-cut.z)*mix,y:RoadFlow.STREET_Y});
    }
    if(dir<0)pts.push({...lane.pts.at(-1),y:RoadFlow.STREET_Y});
    return {node:edge.a,pts};
  }
  function link(id,a,b,sections){
    const pts=[];
    for(const part of sections)for(const p of part){
      const prev=pts.at(-1);
      if(prev&&dist2(prev.x,prev.z,p.x,p.z)<.01**2)continue;
      pts.push({x:p.x,z:p.z,y:p.y-RoadFlow.STREET_Y});
    }
    const laneF={pts,...cumLine(pts)};
    return {id,roadId:id,a,b,cls:'arterial',dkind:'commercial',len:laneF.total,
      width:4.8,laneOff:1.2,pts,cum:laneF.cum,laneF,guided:true};
  }
  const toCape=approach('cape-east',capeOut.at(-1),-1);
  const [ux,uz]=city.site.terminal.along;
  const nose=nearest(departures,ramp('fy-dep-out')[0]);
  const terminal=departures.pts.slice(0,nose+1).map(p=>p.busOffset?
    {...p,x:p.x+p.busOffset*ux,z:p.z+p.busOffset*uz}:p);
  const lower=arrivals.pts.slice(nearest(arrivals,linkRamp.at(-1)),exit.index+1);
  // 坡脚接道路中心，运行线接有横向偏移的接机车道，避免最后一帧横跳。
  const toe=linkRamp.at(-1);
  const descent=linkRamp.map(p=>{
    const t=CityMath.smooth01(1-(toe.s-p.s)/11);
    return t?{...p,x:p.x+(lower[0].x-toe.x)*t,z:p.z+(lower[0].z-toe.z)*t}:p;
  });
  function outbound(id,road,arm){
    const from=approach(road,arm[0],1);
    return link(id,from.node,exit.node,[from.pts,arm,
      departures.pts.slice(nearest(departures,arm.at(-1))),terminal,descent,lower]);
  }
  return {
    express:outbound('express','st-m6',mirror),
    departures:outbound('departures','cape-east',capeIn),
    arrivals:link('arrivals',entry.node,exit.node,[arrivals.pts.slice(entry.index,exit.index+1)]),
    cape:link('cape',exit.node,toCape.node,[
      arrivals.pts.slice(exit.index,nearest(arrivals,capeOut[0])+1),capeOut,toCape.pts])
  };
}

function busLeg(edge,dir,time,offset){
  const lane=LaneGraph.laneOf(edge,dir);
  const speed=edge.guided?15:LaneGraph.ROAD_CLASS_INFO[edge.cls].speed*.82;
  const exit=dir>0?edge.b:edge.a;
  let profile,seconds=lane.total/speed*1.18+(exit.edges.length>=3?2.35:.65);
  if(edge.guided){
    const count=Math.ceil(lane.total/6),size=lane.total/count;
    profile=[0];
    for(let i=0;i<count;i++){
      const s=(i+.5)*size;
      const p=LaneGraph.lanePos(edge,dir,s),ahead=LaneGraph.lanePos(edge,dir,s+9);
      const limit=busRampSpeed(p.y+RoadFlow.STREET_Y,p.yaw,ahead.yaw);
      profile.push(profile[i]+size/Math.min(speed,limit)*1.16);
    }
    seconds=profile[count];
  }
  return {edge,dir,lane,speed,offset,time,profile,seconds};
}

function buildBusNetwork(city,net,loops){
  const roads=new Map();
  for(const e of net.edges){
    if(!roads.has(e.roadId))roads.set(e.roadId,[]);
    roads.get(e.roadId).push(e);
  }
  const terminal=terminalBusLanes(city,roads,loops);
  const stops=BUS_PLAN.stops.map(([name,x,z,metro,y,yaw],i)=>({
    index:i,id:'P'+String(i+1).padStart(3,'0'),name,x,z,metro,yaw,y:y??StreetCapacity.WALK_Y,calls:[],arrival:0
  }));
  const lines=[],runs=[];
  function direction(line,path,order,reverse){
    const run={line,reverse,legs:[],cars:[],length:0,period:0};
    for(const [edge,dir] of path){
      const leg=busLeg(edge,dir,run.period,run.length);
      run.legs.push(leg);
      run.period+=leg.seconds;
      run.length+=leg.lane.total;
    }
    run.calls=order.map(([i,n],index)=>{
      const stop=stops[n-1],leg=run.legs[i];
      const hit=LaneGraph.projectOnLine(leg.lane,stop.x,stop.z,leg.edge.guided?stop.y:null);
      // 站牌位于两门之间。车身中心停在牌前，给后门留出沿路缘步行的净空。
      const s=hit.t-.64;
      const call={run,index,stop,i,s,at:leg.offset+s,time:busLegTime(leg,s)};
      if(!stop.calls.length)stop.roadId=leg.edge.roadId;
      stop.calls.push(call);
      return call;
    });
    for(const q of run.calls){
      q.next=run.calls[(q.index+1)%run.calls.length];
      q.next.interval=CityMath.wrap(q.next.time-q.time,run.period);
    }
    line.runs.push(run);runs.push(run);
  }
  for(const spec of BUS_PLAN.lines){
    const line={id:spec.id,name:spec.name,via:spec.via,color:spec.color,clearance:spec.clearance,
      headway:spec.headway,runs:[],closed:false};
    const path=[];
    for(const part of spec.path){
      if(typeof part==='string')path.push([terminal[part],1]);
      else{
        const [id,first,last=first]=part,edges=roads.get(id);
        for(let j=first;j<=last;j++)path.push([edges[Math.abs(j)-1],Math.sign(j)]);
      }
    }
    direction(line,path,spec.calls,false);
    if(spec.back)direction(line,path.reverse().map(([e,d])=>[e,-d]),spec.back,true);
    lines.push(line);
  }
  return {stops,lines,runs};
}
