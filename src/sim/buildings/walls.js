// 每面墙只在首次击穿时记损。破口、承重角和延迟失稳都写回原楼栋记录。
const WallDamage=(()=>{
  const {key,beside,states}=BuildingDamage;
  const unstable=new Set();
  // 小房子（老街屋、边区小楼或 <=4 层普通建筑）在大型爆炸/列车/高架坠落直击时会直接坍塌。
  const isSmallBuilding=b=>!b.airport&&!b.marina&&!b.complex&&!b.landmark&&
    (b.infill||b.fringe||b.floors.length<=4);
  // 薄墙和玻璃幕墙可被持续热量烧穿。
  const isThinWall=b=>b.infill||b.fringe||b.airport||b.marina;
  function durability(b,bearing=false){
    let base;
    if(b.infill||b.fringe)base=5;
    else if(b.airport||b.marina)base=6;
    else if(b.landmark||b.complex||b.floors.length>=13)base=13;
    else base=9;
    return bearing?Math.round(base*1.3):base;
  }
  // 小爆炸/油桶：3 格；普通车爆炸：5 格；大型车爆炸/列车/高架坠落：小房子直接坍塌，大房子重创 7 格并可击毁命中承重墙。
  const pressure=[
    [9, 6, 3],
    [16, 12, 8, 5, 3],
    [28, 22, 16, 11, 8, 5, 3]
  ];
  function cancel(rec){
    rec.pending=null;
    unstable.delete(rec);
  }
  function schedule(rec,pending){
    rec.pending=pending;
    unstable.add(rec);
  }
  function advance(time,resolve){
    let budget=3;
    for(const rec of unstable){
      const pending=rec.pending;
      if(time<pending.at)continue;
      cancel(rec);
      resolve(rec,pending);
      if(!--budget)break;
    }
  }
  function damage(rec,h,info,amount,capy,thermal){
    const {b}=rec;
    const tag=key(h.lv,h.x,h.z),zones=info.cellToZones.get(tag);
    const previous=rec.wounds.get(tag);
    const limit=durability(b,!!zones),before=previous?.hp??limit;
    const thin=isThinWall(b);
    // 卡皮巴拉直接撞击厚墙时增伤。热量可烧穿薄墙，混凝土只会被削弱到两成。
    let hp=before-amount*(capy&&!thin?1.8:1);
    const minimum=Math.ceil(limit*.2);
    const stopped=thermal&&!thin&&hp<=minimum;
    if(stopped)hp=Math.min(before,minimum);
    if(hp>0){
      h.hp=hp;h.stage=1+Math.floor(3*(1-hp/limit));
      h.impact=previous?.impact??h.impact;
      rec.wounds.set(tag,h);
      return {changed:previous?.stage!==h.stage,stopped};
    }
    if(rec.pending){
      const w=rec.pending.h;
      if(tag===key(w.lv,w.x,w.z))cancel(rec);
    }
    rec.wounds.delete(tag);
    rec.holes.set(tag,h);
    rec.revision++;
    const count=rec.bearingBroken.size;
    if(zones)for(const id of zones)rec.bearingBroken.add(id);
    return {tag,changed:true,lostSupport:count!==rec.bearingBroken.size};
  }

  // 无分区的街屋沿用原外墙失稳阈值。成片相连的缺口还会削弱夹在中间的墙段。
  function imbalance(rec,info){
    const {faces,perimeterCells,total}=info;
    if(!perimeterCells.length)return;
    if(faces.some(face=>face.every(k=>rec.holes.has(k))))return 'face';
    let count=0;
    for(const k of perimeterCells)if(rec.holes.has(k))count++;
    const ratio=count/perimeterCells.length;
    if(ratio>=.65||ratio>=.45&&rec.bearingBroken.size>=total-1)return 'perimeter';
  }
  function unsupported(rec,h,info){
    if(rec.pending||rec.holes.size<2)return;
    for(const w of rec.wounds.values()){
      if(w.lv!==h.lv||w.nx!==h.nx||w.nz!==h.nz)continue;
      if(info.cellToZones.has(key(w.lv,w.x,w.z)))continue;
      if(w.hp>durability(rec.b)*.4)continue;
      if(rec.holes.has(beside(w,-1))&&rec.holes.has(beside(w,1)))return w;
    }
  }
  function status(b,info){
    const rec=states.get(b.id),broken=rec?.bearingBroken;
    return {total:info.total,broken:broken?.size||0,zones:Array.from(info.zones,
      ([id,cells])=>({id,cells:[...cells],broken:!!broken?.has(id)}))};
  }
  return {isSmallBuilding,durability,pressure,damage,imbalance,unsupported,status,schedule,cancel,advance,
    get pending(){return unstable.size;},reset:()=>unstable.clear()};
})();
