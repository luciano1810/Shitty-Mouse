const CX=(()=>{
  const MAX_BLASTS=12;
  const {blastDebris,scorch}=impactDebris;
  const {deathText,pushKill,advance}=disasterBulletins(()=>performance.now());
  function policeTargets(){
    const out=PATROL3.policeList();
    if(G.pursuit)for(const u of G.pursuit.units){
      if(u.role!=='tank'&&!u.altitude&&!out.includes(u))out.push(u);
    }
    return out;
  }
  function casualty(ent,cause,wasCat,quiet){
    if(!quiet){
      const info=deathText(ent,cause);
      advanceCombo();
      const claimKey = cause === 'fire' ? 'casualtyFire' : cause === 'blast' ? 'casualtyBlast' : cause === 'crush' ? 'casualtyCrush' : 'casualtyOther';
      const fee = bookIncident(claimKey, null, { at: { x: ent.x / TILE, z: ent.y / TILE, base: ent.deckY || 0 } });
      if (fee) popText(ent.x, ent.y - 48, fee, info.color, 24);
      pushKill(info.text, cause === 'fire' ? '烧死' : (cause === 'blast' ? '炸死' : '横死'),
                   info.color, cause || 'blast', ent.x, ent.y, ent.floor || 0);
      burst(ent.x, ent.y, 16, cause === 'fire' ? '#ff9a4a' : '#ffd0a0', 210);
      ring(ent.x, ent.y, info.color, 6, 60, 0.45);
      AU.emit('scream', { x: ent.x, y: ent.y, kind: wasCat ? 'cat' : 'human' });
    }
    G.chaosKills = (G.chaosKills || 0) + 1;
    if (wasCat){
      G.catHits = (G.catHits || 0) + 1;
      Assignments.tick('cathit', 1);
    }
    hud();
  }
  const actors=injuryResponse({
    policeTargets,disengage:PATROL3.disengage,localFire:NpcSafety.localFire,
    touchingLevel:NpcSafety.touchingLevel,sound:AU.emit,casualty,
    wetness:n=>surfaceWetness(n.x,n.y,NpcSafety.heightAt(n),NpcSafety.spaceAt(n)),
    light(n,dx,dy,size){
      TideFire.light({x:(n.x+dx)/TILE,z:(n.y+dy)/TILE,
        base:NpcSafety.heightAt(n),scope:NpcSafety.spaceAt(n)},size,false);
    }
  });
  const hitActors=blastResponse({policeTargets,disengage:PATROL3.disengage,crashCar,
    ignite:actors.ignite,killEnt:actors.killEnt});
  // 地面和高架共用同一套致死圈与外围冲击波。坐标、半径均为像素。
  function blastRat(x,y,R,power,opts){
    if(G.over||G.inHole)return;
    const d=dist(x,y,rat.x,rat.y);
    if(d>=R*1.8)return;
    if(opts.from==='car'&&opts.base!=null&&WorldManager.layer()==='street'&&
       Math.abs(WorldManager.playerBase()-opts.base)>1.3)return;
    const lethal=opts.lethal??R*(opts.from==='car'?.8:.95);
    const evaded=opts.from==='tank' && (rat.dashT||0)>0;
    if(d<=lethal&&(rat.inv||0)<=0&&!evaded){
      ratDies(opts.from==='lightning'?'lightning':opts.from==='tank'?'tank':'explosion');
      return;
    }
    const a=Math.atan2(rat.y-y,rat.x-x);
    rat.vx+=Math.cos(a)*220*power;
    rat.vy+=Math.sin(a)*220*power;
    rat.dazed=Math.max(rat.dazed||0,.45);
  }
  function blast(x, y, floor, opts){
    opts = opts || {};
    floor = floor || 0;
    const fromRat = !!opts.source?.ratCrash;
    const R = opts.R || 120;
    const power = opts.power || 1;
    const out = { npcs: 0, cats: 0, owners: 0, cars: 0, objs: 0, walls: 0, debris: 0 };

    /* 爆点事件：破坏/装饰层每帧轮询这个队列，只做视觉，不重复算物理 */
    const blastRec = {
      id: ++G.incidentSequence, x: x, y: y, floor: floor, R: R, power: power,
      t: G.t, from: opts.from || 'blast'
    };
    G.blasts.push(blastRec);
    while (G.blasts.length > MAX_BLASTS) G.blasts.shift();

    G.flash = Math.max(G.flash || 0, Math.min(1, 0.24 + power * 0.28));
    G.hitStop = Math.max(G.hitStop || 0, Math.min(0.14, 0.04 + power * 0.06));
    impactShake(1.1 + power * 0.7);
    addNoise(40 + power * 40, x, y);
    ring(x, y, '#ffd9a0', 8, R * 1.6, 0.7);
    burst(x, y, Math.round(18 + 18 * power), '#ffb060', 380);
    const hitCars=hitActors(x,y,floor,R,power,opts,out);
    // The same damage path owns the old grid, streamed props and walls.
    // Its return value also feeds the news ticker. A renderer never bills.
    if(floor===G.floor){
      const base=opts.base??(G.inBuilding?CITYGAME.floorBaseY():floor?FLOOR1_Y:streetGround(x,y));
      const p={x:x/TILE,z:y/TILE,y:base+.42,base,scope:WorldManager.layer(),fromRat};
      // Only the detonation owns terrain damage. Lightning also uses the
      // area damage routine but has no ground-level explosion.
      if(opts.from!=='lightning')RoadDamage.blast(p,R/TILE,power);
      const objects=G.broken,walls=G.wallsBroken,cars=G.carCrashes;
      CITYDAMAGE.area(p,R/TILE,fromRat,{blast:power,source:opts.source,
        facades:opts.from==='lightning'?0:power>=1.85?3:power>=1.5?2:1,cars:hitCars?'traffic':false});
      out.objs=G.broken-objects;out.walls=G.wallsBroken-walls;
      out.cars+=G.carCrashes-cars;
      if(opts.ignite!==false)TideFire.burstAt(p,R/TILE,fromRat);
    }

    /* ---- 碎片 与 焦痕 ---- */
    out.debris = blastDebris(x, y, floor, {
      n: Math.round(14 + 22 * power), power: power,
      kind: opts.debrisKind
    });
    AU.emit('debris',{x,y,n:out.debris,power});
    scorch(x, y, floor, Math.max(24, R * 0.55), opts.from === 'lightning' ? 'lightning' : 'blast');

    if(G.floor===floor)blastRat(x,y,R,power,opts);

    /* ---- 连坐播报：一次炸死/炸飞多个人时给一条汇总，避免刷屏 ---- */
    const victimCount = out.npcs + out.cats + out.owners;
    if (victimCount > 0){
      advanceCombo();
      if (victimCount >= 2){
        pushKill('一次爆炸带走了 ' + victimCount + ' 个', '连环伤亡',
                     '#ffd06a', 'blast', x, y, floor);
      }
    }
    if(power>=1.2 || victimCount>=2 || opts.from==='lightning')
      CITY_NEWS.blast(x,y,floor,out,opts.from==='lightning');
    npcBlastShock(x,y,floor,R,power);
    AU.emit('blast', { x: x, y: y, power: power, R: R });
    FX3.blast(x, y, floor, {
      R: R, power: power, ignite: opts.ignite !== false,
      from: opts.from || 'blast', source: opts.source || null
    });
    hud();
    return out;
  }
  function lightning(x, y, floor){
    floor = floor || 0;
    G.flash = 1;
    G.hitStop = Math.max(G.hitStop || 0, 0.09);
    impactShake(2.4);
    addNoise(95, x, y);
    scorch(x, y, floor, 52, 'lightning');
    AU.emit('thunder', { x: x, y: y, dist: 0 });
    AU.emit('lightning', { x: x, y: y });
    const hit = blast(x, y, floor, {
      R: 76, power: 1.15, ignite: true, from: 'lightning', debrisKind: 'stone'
    });
    /* 雷击点正中：额外补一圈火和焦黑。暴雨里这几团火会被雨很快浇灭 */
    for (let i = 0; i < 3; i++){
      addFire(x + rnd(-18, 18), y + rnd(-18, 18), floor, rnd(14, 24));
    }
    burst(x, y, 30, '#cfe8ff', 420);
    ring(x, y, '#cfe8ff', 4, 130, 0.55);
    return hit;
  }

  function update(dt){
    if(dt<=0)return;
    dt=Math.min(.05,dt);
    const burning=actors.update(dt);
    landVehicles(dt,crashCar);
    impactDebris.update(dt);
    advance();
    if(disasterLevel(dt,burning,CL3.countBurning())){
      CITY_NEWS.alert();
      AU.emit('siren',{level:G.chaosLevel});
    }
  }
  return {ignite:actors.ignite,blast,blastRat,lightning,update,get lastBlast(){return G.blasts.at(-1);}};
})();
