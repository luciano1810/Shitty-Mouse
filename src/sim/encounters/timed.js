function eventHint(){
  const e=G.evt;
  if(!e)return null;
  const burst=rat.charging&&availablePoopForce()===1&&['gong','chargeback'].includes(e.id);
  const text=e.short||e.label.split(' · ').pop();
  return {text,burst,show:burst||e.dur-G.evtT<3.6};
}
function timedEventClock(EVENTS,eventScene,inDriveway,locked){
  function activeEvents(scene){
    return EVENTS.filter(e=>{
      if (rat.gut<CFG.gutEmpty && (e.group==='trap' || e.onDrop || e.charge || e.cooldown || e.freeMove || e.cost)) return false;
      return !e.when || e.when(scene);
    });
  }

  // 同一页面再来一局也接着轮换。优先没发生过的，再从最久没见的三项中抽。
  const recentEvents = [];
  function chooseEvent(scene){
    const eligible = activeEvents(scene);
    const fresh = eligible.filter(e=>!recentEvents.includes(e));
    const pool = fresh.length ? fresh : recentEvents.filter(e=>eligible.includes(e)).slice(0,3);
    const different = pool.filter(e=>e.group!==recentEvents.at(-1)?.group);
    const candidates = different.length ? different : pool;
    const groups = [...new Set(candidates.map(e=>e.group))];
    const group = pick(groups);
    const e = pick(candidates.filter(e=>e.group===group));
    const i = recentEvents.indexOf(e);
    if (i>=0) recentEvents.splice(i,1);
    recentEvents.push(e);
    return e;
  }

  function updateEvents(dt){
    // The surface crowd and the traffic below share map coordinates only.
    if(inDriveway()){
      if(G.evt){G.evt=null;G.evtT=0;}
      return;
    }
    if (G.evt){
      G.evtT = Math.max(0,G.evtT-dt);
      if (G.evtT>0) G.evt.tick?.(dt);
      if(!G.evtT)G.evt=null;
      return;
    }
    G.evtNext -= dt;
    if (G.evtNext>0 || G.over || G.inHole || G.inPipe || G.inBuilding?.riding || locked()) return;
    const scene = eventScene();
    const e = chooseEvent(scene);
    G.evt=e; G.evtT=e.dur; G.evtNext=rnd(11,18);
    e.apply?.(scene);
  }
  return updateEvents;
}
