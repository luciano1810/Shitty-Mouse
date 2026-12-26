function trafficImpact(car,a){
  if(G.pursuit && a.hunt && Capture.active())return false;
  return !car.crashed && !car.launched && car.speed>10 && !a.dead && !a.launched &&
    (playerSkid(car) || trafficRisk(a));
}

// 只收集已进入道路或已迈步过街的角色。在路旁等车的人不能把整条街拦停。
// 直街与曲线路网共用像素坐标，路面高度则沿用场景的米制标高。
function streetParticipants(){
  const list=[];
  let lastTick=-1,population;
  return function roadUsers(){
    const tick=G._npcTick;
    if(G.inBuilding){
      list.length=0;population=null;
      return list;
    }
    if(population===G.npcs&&((tick-lastTick)&1023)<3)return list;
    population=G.npcs;lastTick=tick;
    list.length = 0;
    const rx = rat.x, ry = rat.y, maxD2 = (145 * TILE) * (145 * TILE);
    function add(group,radius){
      if(!group)return;
      for(let i=0;i<group.length;i++){
        const a=group[i];
        if(a.floor>0 || a.rail || a.dead || a.launched || a.state==='sleep' || trafficRisk(a))continue;
        const dx=a.x-rx,dy=a.y-ry;
        if(dx*dx+dy*dy>maxD2)continue;
        const crossing=a.state==='cross' && a.crossDir?.committed;
        const vx=a.vx||0,vy=a.vy||0;
        if(!crossing && !isRoadPoint(a.x,a.y) && !isRoadPoint(a.x+vx*.32,a.y+vy*.32))continue;
        const height=NpcSafety.heightAt(a);
        list.push({x:a.x,y:a.y,vx,vy,radius,height});
      }
    }
    add(G.npcs,12);add(G.cats,17);add(G.owners,13);
    add(PATROL3.policeList(),12);
    if(G.pursuit)for(const u of G.pursuit.units){
      // 执勤警员也在追捕队列里，只保留一次占道记录。
      if(u.role==='police'||u.dead||u.launched||u.altitude||u.floor>0)continue;
      const dx=u.x-rx,dy=u.y-ry;
      if(dx*dx+dy*dy>maxD2)continue;
      const height=NpcSafety.heightAt(u);
      if(u.role==='tank'){
        const ca=Math.cos(u.ang||0),sa=Math.sin(u.ang||0);
        const vx=u.vx||0,vy=u.vy||0;
        list.push({x:u.x+ca*1.2*TILE,y:u.y+sa*1.2*TILE,vx,vy,radius:1.7*TILE,height});
        list.push({x:u.x-ca*1.2*TILE,y:u.y-sa*1.2*TILE,vx,vy,radius:1.7*TILE,height});
        continue;
      }
      const vx=u.vx||0,vy=u.vy||0;
      if(!isRoadPoint(u.x,u.y) && !isRoadPoint(u.x+vx*.32,u.y+vy*.32))continue;
      list.push({x:u.x,y:u.y,vx,vy,radius:u.role==='dog'?15:13,height});
    }
    Response3.blocks(list);
    WorldEncounters.blocks(list);
    DeliveryTraffic.blocks(list);
    return list;
  };
}

function carOverPoint(c,x,y,padR=0){
  return CONTACT3.carHit(x-c.x,y-c.y,c.w,c.h,carYaw(c),padR);
}

// 直街车辆与救援车都先扫过相对轨迹，只有平面相交才需要查询角色所处的承载层。
function carHitsActor(c,actor,pad,tolerance){
  return CONTACT3.carActor(c,actor,c.x,c.y,c.w,c.h,carYaw(c),Math.min(pad,10))&&
    NpcSafety.sameLevel(actor,{scope:'street',base:c.deckY??0},tolerance);
}
