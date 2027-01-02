// 平台和家具按同样的边缘余量与落地条件承接跳跃，保留从下方跃上的空间。
const ItemPlatforms=(()=>{
  // 物品种类只决定能否承重，落点由模型的碰撞零件决定。车辆、桥面、
  // 栏杆和结构墙不进入这个集合，沿用各自的接触与移动规则。
  const furniture=new Set([
    'crate','carton','boxes','barrel','drum','pallet','bricks','materialPile','container',
    'bench','courtBench','chair','casterChair','armchair','stool','barstool','sofa','bed','bunk',
    'coffee','readingtable','linenpress','table','desk','deskL','diningtable','meeting','workstation','cafeTable','stallTable',
    'foodStall','taxiStand','counter','counter2','reception','island','hoststand','sideboard',
    'shelf','bookshelf','atticShelf','cabinet','wardrobe','nightstand','shoerack','toybox',
    'trunk','atticChest','drawerUnit','parcelLocker','utilityCabinet','newspaperBox',
    'garden','planter','trash','bin','dumpster','freezer','fridge','washer','stove','sink','toilet',
    'tub','drinkingFountain','treadmill','weights','scaffold','constructionScaffold'
  ]);
  const slatted=new Set(['garden','bench','courtBench','pallet','taxiStand','stallTable','constructionScaffold','scaffold']);
  function bearsWeight(b){
    if(b.parkTop)return true;
    const o=b.owner;
    if(!o||b.tile||b.hinge||o.panel||o.cameraOnly||o.parapet||o.broken||o.thrown||o.gone||o.toppled)return false;
    // 老城广场按池沿、水面和上盘登记实体。商场中庭的同名设施另有模型。
    if(o.kind==='fountain')return !o.fixture;
    const kind=furniture.has(o.kind)?o.kind:o.type;
    if(!furniture.has(kind))return false;
    if(b.kinetic){
      // Only settled cargo. A sideways drum is a roller, not a flat lid.
      if((kind==='drum'&&!b.disc)||Math.hypot(...o.velocity)>.18||Math.hypot(...o.spin)>.4)return false;
    }
    const short=Math.min(b.hw,b.hd),long=Math.max(b.hw,b.hd);
    if(short>=.095&&long>=.13)return true;
    // 横木允许窄至 8 厘米。侧向靠背、桌腿、箱角和铰链不作踏面。
    return slatted.has(kind)&&short>=.04&&long>=.19&&b.high-b.low<=.105;
  }
  const canLand=(y,vy,top)=>y>=top-.18&&(vy<=.6||y>=top-.06);
  function supports(x,z,y,vy,cx,cz,hw,hd,top){
    return Math.abs(x-cx)<=hw+.14&&Math.abs(z-cz)<=hd+.14&&canLand(y,vy,top);
  }
  function place(def,wx,wz,yaw,baseY){
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    return def.platforms.map(([lx, lz, hw, hd, topY, coverUnder]) => {
      const px = wx + lx * cos + lz * sin;
      const pz = wz - lx * sin + lz * cos;
      const effHw = Math.abs(hw * cos) + Math.abs(hd * sin);
      const effHd = Math.abs(hw * sin) + Math.abs(hd * cos);
      return { x: px, z: pz, hw: effHw, hd: effHd, top: topY, base: baseY, coverUnder };
    });
  }
  function supportAt(stalls,wx,wz,baseY,curJumpY,jumpVy){
    let best = null;
    for (const vig of stalls.values()) {
      if (Math.abs(vig.wx - wx) > 2.6 || Math.abs(vig.wz - wz) > 2.6) continue;
      for (const pl of vig.platforms) {
        const top=pl.top+pl.base-baseY;
        if(top<=.1||best&&top<=best.top)continue;
        if(supports(wx,wz,curJumpY,jumpVy,pl.x,pl.z,pl.hw,pl.hd,top)){
          best={top,moving:false,car:null,platform:pl,stallKey:vig.key};
        }
      }
    }
    return best;
  }
  return {bearsWeight,canLand,supports,place,supportAt};
})();
