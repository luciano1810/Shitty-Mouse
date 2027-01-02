// 沿用行人索引的更新频率。警戒区宽于火焰，住户有独立反应距离。
const NpcSafety=(()=>{
  const burning=[],crashed=[];
  let hasTraffic=false;
  function begin(){
    burning.length=crashed.length=0;
    hasTraffic=!G.inBuilding&&CL3.hasCrashedCars();
    for(const c of G.cars)if(!c.tow&&!c.towed&&((c.crashed&&!c.exploded)||c.burning||c.onFire))crashed.push(c);
  }
  function spaceAt(n){
    if(n.rail)return 'metro';
    if(G.inBuilding)return WorldManager.layer();
    return n.floor?'attic':'street';
  }
  // 跨层通路和载具使用角色当前承载面。普通步行沿目的地地形取样。
  function heightAt(n,x=n.x,y=n.y,floor=n.floor){
    if(n.post?.type==='patient')return WorldManager.groundAt(x,y,floor)+HospitalCare.height(n.post);
    return n.deckY??n.deck?.y??WorldManager.groundAt(x,y,floor);
  }
  function location(n){
    return {scope:spaceAt(n),base:heightAt(n)};
  }
  function fireNear(n,x,y,margin){
    if(!G.fires.length)return false;
    const space=spaceAt(n),base=heightAt(n,x,y);
    return TideFire.near(x,y,base,space,margin);
  }
  function warningSources(n,x,y,profile,visit){
    const floor=n.floor??0;
    const base=heightAt(n,x,y);
    const space=spaceAt(n);
    for(const f of G.fires){
      if(!TideFire.danger(f,space,base))continue;
      visit(f.x,f.y,profile.fire+f.r,'fire');
    }
    if(!profile.peer)return;
    // 住户可能在本帧的行人索引更新前醒来。
    for(const o of profile.house?G.npcs:burning){
      if(o===n||o.dead||o.floor!==floor||(!o.burning&&!o.onFire))continue;
      if(spaceAt(o)!==space||Math.abs(heightAt(o)-base)>1.25)continue;
      visit(o.x,o.y,profile.peer,'peer');
    }
    if(!profile.car||space!=='street')return;
    for(const c of crashed){
      if(Math.abs((c.deckY??0)-base)>1.25)continue;
      visit(c.x,c.y,profile.car,'car');
    }
    if(hasTraffic)CL3.eachCarNear(x/TILE,y/TILE,6.5,p=>{
      if(p.crashed&&!p.exploded&&Math.abs((p.ref.y??0)-base)<=1.25)visit(p.x,p.y,profile.car,'car');
    });
  }
  function alerts(n,profile){
    return G.fires.length||profile.peer&&(burning.length||profile.house)||
      profile.car&&!n.floor&&(crashed.length||hasTraffic);
  }
  function passable(n,x,y,role){
    if(role==='cat'&&n.deck)return !!CITYDECK.catPoint(n,x,y);
    // 允许从火圈内部逐步撤出，断口和缺失楼板始终不可用。
    if((G.inBuilding||n.floor||RoadCuts.sites.length)&&
       !supportsSurface(x/TILE,y/TILE,heightAt(n,x,y),spaceAt(n)))return false;
    if(role==='sidewalk')return npcPassable(x,y,11);
    if(role==='cat')return !CITYCATS.forbidden(x/TILE,y/TILE)&&!isBlockedAt(x,y,8);
    if(role==='visitor')return !contactWorld.ready||!contactWorld.blocked(x,y,11,0,1.65);
    // 送货、碰撞和过街会让人置身车道。允许在原车道内撤离，路边的人仍按人行道选路。
    if(role!=='owner')return isRoadPoint(n.x,n.y)?npcGroundClear(x,y,11):npcPassable(x,y,11);
    const b=n.box;
    if(onRoad(x,y)||b&&!G.inBuilding&&(x<b.x0*TILE-40||x>(b.x1+1)*TILE+40||
        y<b.y0*TILE-40||y>(b.y1+1)*TILE+40))return false;
    return contactWorld.ready?!contactWorld.blocked(x,y,13,n.floor,1.42):!isBlockedAt(x,y,13);
  }
  function hazards(){
    if(G.fires.length||RoadCuts.sites.length)return true;
    return G.inBuilding?BuildingDamage.floor(G.inBuilding.id,G.inBuilding.level)?.removed:
      BuildingDamage.floor(OldTownBuildings.home.id,1)?.removed;
  }
  const safety=npcSafety(TILE,{
    heightAt,spaceAt,clear:safeSurface,alerts,warningSources,passable,
    hazards,
    supported:CONTACT3.vehicles.supported
  });
  function unsafeGoal(n,x,y,pad=0){
    if(safety.warning(n,x,y,pad))return true;
    return !!hazards()&&!safety.safePoint(x,y,heightAt(n,x,y),spaceAt(n));
  }
  function avoidCells(n,floor,excluded){
    if(!hazards())return excluded;
    const space=spaceAt(n);
    return (x,y)=>excluded?.(x,y)||!safeSurface(x,y,heightAt(n,x*TILE,y*TILE,floor),space);
  }
  function sameLevel(n,point,range){
    return sameSurface(point,spaceAt(n),heightAt(n),range);
  }
  function touchingLevel(a,b){
    return spaceAt(a)===spaceAt(b)&&Math.abs(heightAt(a)-heightAt(b))<.86;
  }
  function localFire(n,f){
    return TideFire.danger(f,spaceAt(n),heightAt(n));
  }
  // 岗位、领地或任务可以再限制通行范围，不能替掉火场和缺口的过滤。
  function route(n,x,y,floor=n.floor,avoidRoad=true,excluded,budget){
    // Only the outdoor walking graph excludes the basin. The rat can still
    // use the existing rim and water heights, including after a knockback.
    const {pool,inPool}=musicHallDefinition.terrace;
    const close=!floor&&!G.inBuilding&&Math.abs(n.x/TILE-pool.x)<48&&Math.abs(n.y/TILE-pool.z)<48;
    const avoid=avoidCells(n,floor,close?(u,v)=>inPool(u,v,.32)||excluded?.(u,v):excluded);
    if(n.skyline&&n.skyline===G.inBuilding?.building?.skyline){
      const nav=SkylineWalk.active();
      if(nav)return nav.route(n,x,y,avoid,budget);
    }
    return findPath(n.x,n.y,x,y,floor,avoidRoad,avoid,budget)||[];
  }
  return {...safety,spaceAt,heightAt,location,begin,burning,passable,unsafeGoal,avoidCells,sameLevel,touchingLevel,localFire,fireNear,route};
})();
