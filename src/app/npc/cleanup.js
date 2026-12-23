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

function tickMop(n,dt,background){
  if(!background && npcAvoidFire(n,dt)){ n.mopT = 0; return; }
  // 洁癖：走过去，把这一坨擦掉
  const tgt = n.mopTarget;
  if (!cleanable(n,tgt) || !G.poops.includes(tgt) || n.t > 12){
    n.mopTarget = null; n.mopT = 0; n.state = 'walk'; n.t = 0; n.path = []; return;
  }
  // 在污迹边缘停下伸手清扫，避免为了擦大摊污迹而走进中心。
  if (dist(n.x, n.y, tgt.x, tgt.y) > Math.max(26, humanSlipRadius(tgt)+6)){
    if (!n.path.length && n.pathT <= 0){
      n.path = npcFindPath(n, tgt.x, tgt.y, n.floor || 0, 0.9);
      if (!n.path.length){
        n.mopTarget = null; n.mopT = 0; n.state = 'walk'; n.t = 0; return;
      }
    }
    npcFollowPath(n, dt, 92);
  } else {
    n.vx = n.vy = 0;
    n.mopT += dt;
    if (n.mopT > 1.5){
      const i = G.poops.indexOf(tgt);
      if (i >= 0){G.poops.splice(i, 1);Antics.mopped(n,tgt);}
      n.mopT = 0; n.mopTarget = null;
      G.npcMops = (G.npcMops || 0) + 1;
      addText(tgt.x, tgt.y - 22, n.name + ' 擦掉了', '#a8c0d8', 11);
      burst(tgt.x, tgt.y, 6, '#9fc0e0', 90);
      sfx.mop();
      n.state = 'walk'; n.t = 0;
    }
  }
}
