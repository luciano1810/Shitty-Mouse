// 沿用行人索引的更新频率。警戒区宽于火焰，住户有独立反应距离。
const NpcSafety=(()=>{
  const burning=[],crashed=[];
  let hasTraffic=false;
  function begin(){
    burning.length=crashed.length=0;
    hasTraffic=!G.inBuilding&&CL3.hasCrashedCars();
    for(const c of G.cars)if((c.crashed&&!c.exploded)||c.burning||c.onFire)crashed.push(c);
  }
  function floorAt(x,y,floor){
    if(G.inBuilding)return CITYGAME.floorBaseY();
    return floor?FLOOR1_Y:CITYGAME.groundYAt(x,y);
  }
  function spaceAt(n){
    if(n.rail)return 'metro';
    if(G.inBuilding)return WRECK3.layer();
    return n.floor?'attic':'street';
  }
  function sameFire(f,base,space){
    return !f.sceneryOnly&&TideFire.same(f,space,base);
  }
  function fireNear(n,x,y,margin){
    if(!G.fires.length)return false;
    const space=spaceAt(n),base=floorAt(x,y,n.floor);
    return G.fires.some(f=>sameFire(f,base,space)&&Math.hypot(x-f.x,y-f.y)<(f.r??18)+margin);
  }
  function warningSources(n,x,y,role,visit){
    const owner=role==='owner',cat=role==='cat';
    const floor=n.floor??0;
    const base=(n.x===x&&n.y===y?n.deckY:null)??floorAt(x,y,floor);
    const space=spaceAt(n);
    for(const f of G.fires){
      if(!sameFire(f,base,space))continue;
      visit(f.x,f.y,cat?105+(f.r||18):(owner?135:155)+f.r,'fire');
    }
    if(cat)return;
    for(const o of owner?G.npcs:burning){
      if(o===n||o.dead||o.floor!==floor||(!o.burning&&!o.onFire))continue;
      if(Math.abs((o.deckY??floorAt(o.x,o.y,o.floor))-base)>1.25)continue;
      visit(o.x,o.y,owner?125:145,'peer');
    }
    if(owner||space!=='street')return;
    for(const c of crashed){
      if(Math.abs((c.deckY??0)-base)>1.25)continue;
      visit(c.x,c.y,220,'car');
    }
    if(hasTraffic)CL3.eachCarNear(x/TILE,y/TILE,6.5,p=>{
      if(p.crashed&&!p.exploded&&Math.abs((p.ref.y??0)-base)<=1.25)visit(p.x,p.y,220,'car');
    });
  }
  function alerts(n){
    return G.fires.length||burning.length||(!n.floor&&(crashed.length||hasTraffic));
  }
  const safety=npcSafety(TILE,{
    floorAt,spaceAt,clear:safeSurface,warningSources,
    hazards:()=>G.fires.length||RoadCuts.sites.length,
    supported:CONTACT3.vehicles.supported
  });
  function unsafeGoal(n,x,y,pad=0){
    if(alerts(n)&&safety.warning(n,x,y,pad))return true;
    return !!RoadCuts.sites.length&&spaceAt(n)==='street'&&!safety.safePoint(x,y,floorAt(x,y,0),'street');
  }
  function avoidCells(n,floor){
    if(!G.fires.length&&!RoadCuts.sites.length)return null;
    const space=spaceAt(n);
    return (x,y)=>!safeSurface(x,y,floorAt(x*TILE,y*TILE,floor),space);
  }
  function localFire(n,f){
    return sameFire(f,n.deckY??floorAt(n.x,n.y,n.floor),spaceAt(n));
  }
  function route(n,x,y){
    return findPath(n.x,n.y,x,y,n.floor,true,avoidCells(n,n.floor))||[];
  }
  return {...safety,begin,burning,alerts,unsafeGoal,avoidCells,localFire,fireNear,route};
})();
