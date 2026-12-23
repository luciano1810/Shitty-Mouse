function stainSupport(ratBaseGroundY,queryCarSupport,carYaw,stallBroken){
  // 跳上物体后 jumpY 是相对脚下地面的高度，deckY 则是渲染用的世界高度。
  const pileSupports=new WeakMap();
  function samePoopSurface(p){
    if(rat.bayTunnel&&!rat.onCar)return p.deckY!=null&&Math.abs(p.deckY-ratBaseGroundY())<=.35;
    if(rat.onCar)return !!p.onSupport && Math.abs(p.deckY-ratBaseGroundY()-rat.jumpY)<=.35;
    return !p.onSupport && Math.abs((p.deckY??0)-(rat.deck?.y??rat.siteY??0))<=.35;
  }
  function landOnSupport(p){
    const base=ratBaseGroundY();
    let sup=queryCarSupport(rat.jumpY,0,p.x,p.y);
    // 尾巴伸出窄台面时收回到脚下，避免悬空。
    if(!sup || Math.abs(sup.top-rat.jumpY)>.18){
      p.x=rat.x;p.y=rat.y;
      sup=queryCarSupport(rat.jumpY,0);
    }
    p.onSupport=true;
    p.deckY=base+(sup?.top??rat.jumpY);
    if(sup?.moving){
      pileSupports.set(p,{car:sup.car,worldSpace:sup.worldSpace,lx:sup.lx,lz:sup.lz,h:p.deckY-sup.cy});
    }else if(sup?.stallKey){
      pileSupports.set(p,{stallKey:sup.stallKey});
    }else if(sup) pileSupports.set(p,{object:sup.platform||sup.car});
  }
  function followPileSupport(p){
    if(!p.onSupport)return;
    const support=pileSupports.get(p);
    if(!support)return;
    const {object,car,worldSpace,lx,lz,h,stallKey}=support;
    if(stallKey){
      if(!stallBroken(stallKey))return;
    }else if(object){
      if(!object.broken && !object.destroyed && !object.towed)return;
    }else if(worldSpace ? car.active && !car.drop && !car.effect?.exploded : !car.dead && !car.exploded){
      const yaw=worldSpace?car.yaw+(car.effect?.skid||0):carYaw(car);
      const c=Math.cos(yaw),s=Math.sin(yaw);
      p.x=(worldSpace?car.x*TILE:car.x)+(lx*c+lz*s)*TILE;
      p.y=(worldSpace?car.z*TILE:car.y)+(lz*c-lx*s)*TILE;
      p.deckY=(worldSpace?car.y:car.deckY??0)+h;
      return;
    }
    pileSupports.delete(p);
    delete p.deckY;
    delete p.onSupport;
    p.onRoad=p.floor===0 && isRoadPoint(p.x,p.y);
  }
  function rearPoint(x,y,ang,side=0){
    // 靠墙时从后胯向身体收回，绝不在墙的另一边寻找空地。
    const rear=HERO3.active.body.back*TILE;
    const dx=-Math.cos(ang)*rear-Math.sin(ang)*side,dy=-Math.sin(ang)*rear+Math.cos(ang)*side;
    if(rat.deck || rat.siteY>.31)return {x:x+dx,y:y+dy};
    for(const k of [1,.67,.33]){
      const u=x+dx*k,v=y+dy*k;
      if(!isBlockedAt(u,v,3) && (!contactWorld.ready || contactWorld.sight(x,y,u,v)))return {x:u,y:v};
    }
    return {x,y};
  }
  return {samePoopSurface, landOnSupport, followPileSupport, rearPoint};
}

function terraceDrop(){
  if (!onTerraceEdge() || G.floor !== 1) return null;

  // 老鼠在二楼某个 x，往下就是一层同 x 的那条竖路 / 横路。
  // 优先：正下方（同 x）的竖路；没有的话退到同 x 最近的横路。
  const cx = Math.floor(rat.x / TILE);

  if (isRoadTileX(cx)){
    // 正下方就是竖路：直接落在南向车道上
    return {
      x: (cx + 0.5) * TILE + rnd(-8, 8),
      y: laneX(cx, 1) + rnd(-9, 9)     // 用同一套车道规律
    };
  }

  // 否则找最近的东西向路，扔到它的东行车道上
  let best = null, bd = 1e9;
  for (const [a] of CITY.roadsY){
    const cand = laneY(a, 1);
    const d = Math.abs(cand - rat.y);
    if (d < bd){ bd = d; best = cand; }
  }
  return {
    x: clamp(rat.x + rnd(-10, 10), 60, W-60),
    y: (best || rat.y) + rnd(-9, 9)
  };
}
