// 事故占用和设施损坏会改变选路。接收本局路网，不持有场景对象。
function streetHazards(S, projectOnLine, activeCause) {
  const {dist2}=CityMath;
  const {STREET_CARS}=StreetCapacity;
  S.brokenSignalNodes=[];
  S.hazards=[];
  const temporary=new Map();
  function clear(){
    S.hazards.length=0;
    temporary.clear();
    S.brokenSignalNodes.length=0;
    for(const edge of S.net.edges){
      edge._blocked=false;
      edge._hazards=null;
    }
    for(const node of S.net.nodes){
      node._hazard=false;
      node.signalBroken=false;
      node.signalFromRat=false;
      node.signalCause=null;
    }
  }
  // 路侧灯柱偏离停止线。与破坏半径相交的节点中，优先匹配灯柱所属的路口中心。
  const controllers=new WeakMap();
  function signal(lamp,vertical){
    if(!controllers.has(lamp)){
      let node=null,nearest=Infinity;
      for(const n of S.net.nodes){
        if(!RoadSignals.controlled(n)||dist2(n.x,n.z,lamp.x,lamp.z)>15*15)continue;
        const d=dist2(n.x,n.z,lamp.junction.x,lamp.junction.z);
        if(d<nearest){node=n;nearest=d;}
      }
      controllers.set(lamp,node);
    }
    const n=controllers.get(lamp);
    // 步行街等未接行车路网的路口仅闪黄灯。
    if(!n)return S.simTime%1<.5?1:-1;
    return RoadSignals.indication(S.simTime,n,vertical,RoadSignals.rush(n,S.planRush));
  }

  function breakSignal(x, z, fromRat = true, radius = 15){
    const r2 = radius * radius;
    const cause = activeCause();
    let hit = 0;
    for (let i = 0; i < S.net.nodes.length; i++){
      const n = S.net.nodes[i];
      if(!RoadSignals.controlled(n))continue;
      if (dist2(n.x, n.z, x, z) > r2) continue;
      if (!n.signalBroken){
        n.signalBroken = true;
        S.brokenSignalNodes.push(n);
      }
      n.signalFromRat = !!(n.signalFromRat || fromRat);
      if (cause && !n.signalCause) n.signalCause = cause;
      hit++;
    }
    return hit;
  }

  function restoreSignal(x, z, radius = 15){
    if (!S.brokenSignalNodes.length) return 0;
    const r2 = radius * radius;
    let fixed = 0;
    for (let i = S.brokenSignalNodes.length - 1; i >= 0; i--){
      const n = S.brokenSignalNodes[i];
      if (dist2(n.x, n.z, x, z) > r2) continue;
      n.signalBroken = false;
      n.signalFromRat = false;
      n.signalCause = null;
      S.brokenSignalNodes.splice(i, 1);
      fixed++;
    }
    return fixed;
  }

  function covers(h,n){
    const nr=h.r+(n.clearR||3)*.55;
    return dist2(n.x,n.z,h.x,h.z)<=nr*nr;
  }
  // 同一地点可以同时有车祸、倒伏物和永久断口。清场仅移除属于该物体的占用。
  function refresh(occupied){
    for(const [owner,{h,edges}] of temporary){
      if(occupied(owner))continue;
      temporary.delete(owner);
      S.hazards.splice(S.hazards.indexOf(h),1);
      for(const e of edges){
        e._hazards.splice(e._hazards.findIndex(a=>a.ref===h),1);
        if(!e._hazards.length){e._hazards=null;e._blocked=false;}
      }
      for(const n of S.net.nodes)if(n._hazard&&covers(h,n))
        n._hazard=S.hazards.some(other=>covers(other,n));
    }
  }
  function markHazard(x,z,r=5.2,y=0,owner=null){
    if(Math.abs(y)>2)return;
    const entry=temporary.get(owner);
    let rec=owner?entry?.h:S.hazards.find(h=>!h.temporary&&dist2(h.x,h.z,x,z)<2.8*2.8);
    const touched=owner?(entry?.edges||[]):null;
    if(rec)rec.r=Math.max(rec.r,r);
    else{
      rec={x,z,r,y,temporary:!!owner};
      S.hazards.push(rec);
      if(owner)temporary.set(owner,{h:rec,edges:touched});
    }
    const edges = S.net.edges;
    for (let i = 0; i < edges.length; i++){
      const e = edges[i];
      if (Math.abs((e.y || 0) - y) > 1.6) continue;
      const reach = e.len * 0.5 + rec.r + (e.width || 4) + 2;
      if (dist2(e.midX, e.midZ, x, z) > reach * reach) continue;
      const pF = projectOnLine(e.laneF, x, z);
      const pB = projectOnLine(e.laneB, x, z);
      const thresh = rec.r + (e.width || 4) * 0.42;
      if ((pF && pF.dist <= thresh) || (pB && pB.dist <= thresh)){
        e._blocked = true;
        if (!e._hazards) e._hazards = [];
        const link=e._hazards.find(a=>a.ref===rec);
        if(link)link.r=rec.r;
        else{
          e._hazards.push({ref:rec,x,z,r:rec.r,
            sF:pF?.t??e.laneF.total*.5,sB:pB?.t??e.laneB.total*.5});
          touched?.push(e);
        }
      }
    }
    for(const n of S.net.nodes)if(covers(rec,n))n._hazard=true;
    // 已规划进入事故路段的车辆立刻重新选路
    for (let i = 0; i < STREET_CARS; i++){
      const c = S.cars[i];
      if (!c || !c.active || c.highway || c.mode !== 'drive') continue;
      if (c.next && (c.next.edge._blocked || (c.dir > 0 ? c.edge.b : c.edge.a)._hazard || (c.next.dir > 0 ? c.next.edge.b : c.next.edge.a)._hazard)){
        c.next = null;
      }
    }
  }

  return {markHazard, refresh, signal, breakSignal, restoreSignal, clear};
}
