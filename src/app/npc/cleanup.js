// 住户按自家边界选目标，街面清洁工按可达范围选目标。工作中持续核对原污迹。
function cleanable(n,p){
  return p && p.floor===n.floor && !p.debris && !p.expired && p.deckY==null &&
    (G.inBuilding || n.floor!==0 || !isRoadPoint(p.x,p.y)) &&
    NpcSafety.canApproach(n,p.x,p.y);
}
function nearestPoopTo(n,x,y,limit,box){
  let best=null;
  for(const p of G.poops){
    if(!cleanable(n,p))continue;
    if(box && (p.x<box.x0*TILE-60 || p.x>(box.x1+1)*TILE+60 ||
               p.y<box.y0*TILE-60 || p.y>(box.y1+1)*TILE+60))continue;
    const d=dist(p.x,p.y,x,y);
    if(d<limit){limit=d;best=p;}
  }
  return best;
}
