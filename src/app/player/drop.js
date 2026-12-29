function doPoop(force){
  if(Capture.active()||G3.paused||!G3.started)return false;
  const pile=releasePile(force);
  if(!pile)return false;
  ImpactFeedback.feedDrop(pile);
  if(!I3.busy())I3.play('poop',null,null);
  return true;
}

function releasePile(force, escaping=false){
  if(!G.running || G.over || TIDE_ISLES.locked() || TIDE_RUNAWAY.active())return false;
  if(escaping){
    if(!(rat.gut>0))return false;
  }else{
    if(rat.cd>0 || rat.spray)return false;
    if(rat.gut<CFG.gutEmpty)return noPoopLeft();
    force=clamp(force,0,availablePoopForce());
  }
  // 站在二楼露台最南边：这一坨直接越过栏杆掉到马路上
  const onRail=BAYRAIL.active(),changingFloor=onPassage();
  const overEdge=!onRail && !changingFloor && terraceDrop();
  const dropAt=overEdge || (onRail || changingFloor || G.inHole ?
    {x:rat.x,y:rat.y}:rearPoint(rat.x,rat.y,rat.ang));
  const {poo,noiseK}=createDrop(force,escaping,onRail,changingFloor,overEdge,dropAt);
  const {type:kind,airdrop:airborne,runny}=poo,base=POO[kind];
  Comedy.size(poo,escaping);
  Evidence.begin('drop','第 '+(G.total+1)+' 坨 · '+base.name,poo);
  placePile(poo,onRail,changingFloor);
  if(!escaping && !onRail && !changingFloor && !rat.deck && poo.floor===G.floor)poopLandedAtFeet(poo);
  if (overEdge){
    addText(dropAt.x, dropAt.y - 20, '越过栏杆，掉到马路上', '#c8d8ff', 12);
    ring(dropAt.x, dropAt.y, '#c8d8ff', 6, 46, 0.4);
    Assignments.tick('terrace', 1);
    Assignments.tick('carover', 1);
  } else if (rat.deck?.roof){
    Assignments.tick('terrace',1);
  } else if (!onRail && !BusRide.active() && !G.floor && !G.inBuilding && (rat.deck || onRoad(dropAt.x, dropAt.y))){
    Assignments.tick('carover', 1);
  }
  G.total++;
  Casebook.event('drop',kind,{poo,escaping});
  Evidence.within(poo,()=>G.evt?.onDrop?.(poo));

  // 连拉
  const liquid=runny>=CFG.runnyThreshold;
  if (liquid) Assignments.tick('runny', 1);
  Assignments.tick('poop', 1);

  G.combo = G.comboT > 0 ? G.combo + 1 : 1;
  G.comboT = 2.4;
  G.maxCombo = Math.max(G.maxCombo, G.combo);
  const fee=bookIncident('poops',null,{source:poo});
  Comedy.emit('drop',{p:poo,escaping});
  if(!escaping&&!airborne&&runny<1&&!overEdge&&!poo.onSupport&&!Tide.mobile&&slamSpace()!=null&&
      Math.hypot(rat.vx,rat.vy)<30&&!UI3.note()){
    UI3.teach('slam','试试屁股墩！原地跳起，脚下亮圈时再按空格');
  }
  if (airborne){
    const rising=boostInAir(runny);
    if(rising)AU.tone(AU.now(),210,740,.14,'sawtooth',.055);
    else AU.tone(AU.now(),440,195,.13,'triangle',.062);
    FX3.spray(rat.x/TILE,rat.y/TILE,rat.ang,rat.jumpY+.16,base.light);
    const airHits=hitByDrop(poo);
    if (airHits > 0){
      const hitFee = bookIncident('airdropHit', null, { source: poo, at: { x: dropAt.x / TILE, z: dropAt.y / TILE } });
      popText(dropAt.x, dropAt.y - 44, '天降正义空投命中！ ' + hitFee, '#ffda52', 28);
      ring(dropAt.x, dropAt.y, '#ffe066', 10, 120, 0.48);
      G.hitStop = Math.max(G.hitStop || 0, 0.045);
      G.shake = Math.max(G.shake || 0, 0.85); G.shakeT = 0.18;
      sfx.chain(4);
    } else {
      addText(rat.x, rat.y - 26, rising ? '喷射推进跳更高！' : '噗噗反推缓降！', rising ? '#ffba52' : '#8ef0c8', 16);
    }
  } else {
    addText(rat.x,rat.y-14,'清洁费 '+fee+(liquid?' 稀':''),liquid?'#7fd7a8':'#f2d9a0');
  }
  if(!escaping){
    Mischief.drop(poo);
    beginSpray(poo,!!overEdge);
  }
  if(!escaping&&!overEdge&&!onRail&&!rat.deck&&!changingFloor)checkCatChain(poo);
  // 落地的反馈：溅开一圈 + 轻微震感 + 连拉时更亮
  burst(poo.x, poo.y, 8 + Math.round(runny*10), base.light, 90+runny*130);
  ring(poo.x, poo.y, base.light, 6, 40 + runny*24, 0.34);
  if (G.combo >= 2){
    ring(poo.x, poo.y, '#ffe3a8', 12, 58 + Math.min(40, G.combo*4), 0.42);
  }
  G.shake = Math.max(G.shake, 0.25 + runny*0.30);
  G.shakeT = poo.giant?.16:.08;
  if(!poo.squeak)sfx.poop(kind, runny);
  if (G.combo >= 3) sfx.chain(G.combo);
  if(!onRail && !rat.deck && !changingFloor)addNoise(noiseK, rat.x, rat.y);
  hud();
  return poo;
}
