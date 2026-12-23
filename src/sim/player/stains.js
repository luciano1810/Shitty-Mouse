const POOP_MAX = 190;   // 地上同时存在的屎的上限
// 触顶时批量清理，优先留下正在起作用的污迹。
function prunePoops(){
  if(G.poops.length<=POOP_MAX)return;
  const inactive=p=>Number(!!(p.debris || p.flat || p.expired || p.grip<=0));
  const ranked=G.poops.slice().sort((a,b)=>inactive(b)-inactive(a) || b.life-a.life);
  const remove=new Set(ranked.slice(0,G.poops.length-POOP_MAX+12));
  let write=0;
  for(const p of G.poops)if(!remove.has(p))G.poops[write++]=p;
  G.poops.length=write;
}

// 模型、鞋底、猫爪共用同一个外沿。车厢、桥面与楼梯有各自的空间判定，
// 不查询投影位置下方的街道墙体。
function createStains({puddleAt,grade,daylight}){
  const exposedCells=new Set(['=','y','c','a','z','g','o','t','w2','pit','x']);
  const rugs=new WeakMap();
  const trailWidth=.62;
  const duration=seconds=>seconds*CFG.poopDurabilityPct/100;
  // 踩踏按整次结算。零头在本局内累积，避免给每一小滴都向上取整。
  let gripRemainder=0;
  function gripFor(amount){
    const scaled=amount*CFG.poopDurabilityPct+gripRemainder;
    gripRemainder=scaled%100;
    return Math.floor(scaled/100);
  }
  function contact(p,actor,extraPx,sameFloorGeometry=true){
    const dx=actor.x-p.x,dy=actor.y-p.y,r=w3px(poopRadius3(p));
    if(!(dx*dx+dy*dy<=(r+extraPx)**2))return false;
    if(p.trail&&!p.pellet){
      const angle=p.trailAngle||0,c=Math.cos(angle),s=Math.sin(angle);
      if(((dx*c+dy*s)/(r+extraPx))**2+((dy*c-dx*s)/(r*trailWidth+extraPx))**2>1)return false;
    }
    return !sameFloorGeometry || lineOfSight(p.x,p.y,actor.x,actor.y);
  }

  function onRug(map,x,z){
    if(!map?.objs)return false;
    let covers=rugs.get(map.objs);
    if(!covers){
      covers=map.objs.filter(o=>o.kind==='rug'||o.kind==='bathmat'||o.kind==='carpet'||o.kind==='mat');
      rugs.set(map.objs,covers);
    }
    return covers.some(o=>!o.broken && x>=o.x && x<o.x+(o.w||1) && z>=o.y && z<o.y+(o.h||1));
  }
  function surface(p,override){
    const x=p.x/TILE,z=p.y/TILE,map=MAP[p.floor];
    const ch=map?.grid?.[Math.floor(z)]?.[Math.floor(x)];
    p.exposed=!G.inBuilding && (override ?
      ['asphalt','puddle','water','grass'].includes(override):
      p.deckY!=null || exposedCells.has(ch) || x<0 || z<0 || x>=COLS || z>=ROWS);
    if(override)return override;
    if(p.deckY!=null)return 'asphalt';
    if(onRug(map,x,z))return 'carpet';
    if(p.exposed&&!p.floor && puddleAt(x,z))return 'puddle';
    return surfaceAt(p.x,p.y,p.floor);
  }
  function prepare(p,override){
    if(p.debris||p.stainSurface)return p;
    p.stainSurface=surface(p,override);
    p.grip??=2;
    p.fresh??=1;
    p.life??=0;
    p.slipLife=duration(p.slipLife??POO[p.type]?.life??10);
    if(p.stainSurface==='carpet'){
      p.r*=.76;p.slipLife*=.55;
      if(p.grip>1)p.grip--;
    }else if(p.stainSurface==='tile'){
      p.r*=1.14;
      if(!p.trail&&!p.drip&&p.grip>0)p.grip++;
    }else if(p.stainSurface==='puddle'||p.stainSurface==='water'){
      p.r*=1.34;p.slipLife*=.8;
      p.smear=Math.max(p.smear||0,.36);
    }
    const baseGrip=p.grip;
    p.grip=gripFor(baseGrip);
    p.bonusGrip=p.grip-baseGrip;
    return p;
  }
  /* 车道上的屎单独记一层标识：车只认落在路上的 */
  function markRoadPoop(p){
    if(p.onSupport){p.onRoad=false;return p;}
    if(rat.deck && Math.hypot(rat.x-p.x,rat.y-p.y)<TILE)p.deckY=rat.deck.y;
    if(rat.bayTunnel&&p.fromRat&&p.deckY==null)p.deckY=grade(p.x/TILE,p.y/TILE);
    p.onRoad = !rat.deck?.roof && (p.floor === 0) && (p.deckY!=null || isRoadPoint(p.x, p.y));
    if(rat.siteY>.31 && Math.hypot(rat.x-p.x,rat.y-p.y)<TILE)p.deckY=rat.siteY;
    // 落在路上：给它一个初始打滑概率（越稀越滑）
    if (p.onRoad && p.slipChance === undefined && !p.debris){
      p.slipChance = initialCarSlipChance(p);
    }
    return p;
  }

  function add(p){
    if(!p.debris){
      markRoadPoop(p);
      prepare(p);
    }
    G.poops.push(p);
    prunePoops();
    return p;
  }

  function age(p,dt){
    p.life=(p.life||0)+dt;
    if(p.debris)return;
    // Direct sunlight softens a sundae. Keep its original footprint as the
    // baseline so a second visit or a change of frame rate cannot compound it.
    if(p.type==='ice' && p.exposed && daylight()>.6 && !G.weather?.rain &&
       G.weather?.type!=='snow' && p.grip>0){
      p.frozenR??=p.r;
      p.thaw=Math.min(1,(p.thaw||0)+dt*daylight()/6);
      p.r=p.frozenR*(1+p.thaw*.85);
      p.smear=Math.max(p.smear||0,p.thaw*.85);
    }
    const lifetime=p.slipLife??duration(POO[p.type]?.life??10);
    // 露天雨水逐渐冲散污迹。雨停后保留已经冲淡的程度。
    const rain=p.exposed?G.weather?.rain:0;
    if(rain>0 && p.grip>0){
      p.rinsed=(p.rinsed||0)+dt*rain*1.4;
      p.smear=Math.min(1,(p.smear||0)+dt*rain*.11);
      if(p.rinsed>lifetime*.28)p.washed=1;
    }
    p.fresh=clamp(1-(p.life+(p.rinsed||0))/lifetime,0,1);
    // 铁轨上的污物由 BAYTRACK 按列车接触和清轨时间独立处理。
    if(!p.fresh&&!p.onTrack){p.grip=0;p.slipChance=0;}
  }
  // 楼梯、轿厢和已离开的房间不在当前 G.poops 里。只保留仍在变干的对象，
  // 返回房间后交还当前列表，避免重复计时或逐帧扫描所有楼层。
  const away=new Set();
  function park(p){if(!p.debris&&(p.fresh??1)>0)away.add(p);}
  function resume(p){away.delete(p);}
  function tick(dt){
    for(const p of away){
      age(p,dt);
      if(!p.fresh)away.delete(p);
    }
  }
  function reset(){away.clear();gripRemainder=0;}
  return {prepare,add,contact,trailWidth,age,park,resume,tick,reset,duration};
}

function updateMess(dt){
  // 按实际铺开的面积算，稀的占得更大
  let area = 0;
  for (const p of G.poops){
    const sp = p.r*(0.85 + (p.runny||0)*0.55) * (1 + clamp(p.smear||0,0,1)*0.5);
    area += sp*sp / 1400;
  }
  // 两层都算：整栋房子一起脏
  G.mess = Math.min(100, area*0.55 + G.poops.length*0.30);
}
function transitSlipTime(p){return POO[p.type]?.sticky?2.65:1.65;}
