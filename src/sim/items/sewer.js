// 一次入井只领一次。经过地铁口再折返时沿用同一组阀门、物资和已拾取状态。
function sewerStations({stations,buddies,food}){
  const cache=stations.find(s=>s.id==='cache');
  const valves=stations.filter(s=>s.name);
  const remaining=()=>valves.filter(s=>!s.done).map(s=>s.name).join('、');
  function use(s){
    if(s.id==='crew'||(s===cache&&remaining()))return {kind:'tip'};
    s.done=true;
    s.started=G.t;
    if(s.name)return {kind:'valve'};
    rat.stamina=CFG.staminaMax;
    const before=rat.gut;
    feedGut(40);
    return {kind:'supply',gain:rat.gut-before};
  }
  function depart(){
    if(!cache.done||cache.claimed)return;
    G.quietT=Math.max(G.quietT,30);
    G.washT=Math.max(G.washT,30);
    cache.claimed=true;
  }
  function collect(x,z){
    const item=food.find(f=>Math.hypot(x-f.lx,z-f.lz)<1.15);
    if(!item)return;
    ItemStore.take(item,food);
    feedGut(34);
    return item;
  }
  return {stations,cache,buddies,food,remaining,use,depart,collect};
}
