// 只在抽取时收集现场，桥面、轨交和室内不能借用街道上的目标。
function eventTransit(){
  return !StreetScene.visible()||NewBayDrive.inDriveway();
}
function eventScene(){
  const transit=eventTransit();
  const nearby=(o,range)=>dist(o.x,o.y,rat.x,rat.y)<range*TILE;
  const local=(o,range)=>!transit && o.floor===G.floor && nearby(o,range);
  const cats=G.cats.filter(c=>local(c,10) && !c.dead && !c.onFire && c.stun<=0 && c.slideT<=0);
  const foods=G.foods.filter(f=>f.deckY==null&&local(f,6) && lineOfSight(rat.x,rat.y,f.x,f.y));
  const walkers=transit || G.floor ? [] : G.npcs.filter(n=>StreetScene.local(n) && !n.burning && !['downed','slip','rage'].includes(n.state) && nearby(n,7) && lineOfSight(rat.x,rat.y,n.x,n.y));
  const people=walkers.filter(n=>n.carries&&!n.dropped&&
    (G.inBuilding||!SpawnSites.road(n.x/TILE,n.y/TILE)));
  const tools=G.items.filter(i=>local(i,8));
  const items=tools.filter(i=>i.cd>1 && i.left!==0);
  const tins=tools.filter(i=>i.id==='can' || i.id==='can2');
  const piles=G.poops.filter(p=>local(p,6) && !p.debris && p.deckY==null && p.grip>0);
  const sources=transit ? [] : SOURCES.filter(s=>local(s,7) && !s.obj?.broken && !s.owner?.broken &&
    (G.inBuilding ? s.buildingId===G.inBuilding.id && s.level===G.inBuilding.level : s.buildingId==null));
  const units=transit ? [] : (G.pursuit?.units || []).filter(u=>local(u,12));
  const fires=G.fires.filter(f=>local(f,9)&&TideFire.local(f));
  const traffic=!transit && !G.inBuilding && !G.floor && CL3.anyCarNear(rat.x/TILE, rat.y/TILE, 14);
  const weather=!transit && !G.inBuilding && !G.floor ? G.weather.type : '';
  const rain=weather==='rain' || weather==='storm';
  const spots=!transit&&G.foods.length<=78&&Encounters.ready()?SpawnSites.samples():[];
  return {cats,foods,people,walkers,tools,items,tins,piles,sources,units,fires,traffic,weather,rain,spots};
}
function stunLocalCats(x,y,range,seconds,except){
  if (eventTransit()) return;
  for (const c of G.cats){
    if (c!==except && !c.dead && c.floor===G.floor && dist(x,y,c.x,c.y)<range*TILE && lineOfSight(x,y,c.x,c.y)){
      c.stun=Math.max(c.stun,seconds);
    }
  }
  ring(x,y,'#ffc976',5,range*TILE,.38);
}
function canFollowLaser(c,x,y){
  return G.pursuit ? CITYCATS.direct(c,x,y,true) : lineOfSight(c.x,c.y,x,y);
}
function lureCats(s,x,y){
  for (const c of s.cats){
    if (!canFollowLaser(c,x,y)) continue;
    Senses.decoy(c);c.state='lured'; c.laser=true; c.lureT=5; c.path=[{x,y}];
  }
  ring(x,y,'#ff6655',5,42,.55);
}

const eventLocked=()=>TIDE_RUNAWAY.active()||Capture.active();
const EVENTS=timedEffects({
  locked:eventLocked,extinguish:TideFire.extinguish,eventTransit,stunLocalCats,canFollowLaser,lureCats,
  addNoise,npcDropFood,npcMakeCrowd,npcPanic
});
const updateEvents=timedEventClock(EVENTS,eventScene,()=>NewBayDrive.inDriveway(),eventLocked);
