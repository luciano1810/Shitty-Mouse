const CX=(()=>{
  const MAX_BLASTS=12;
  const {blastDebris}=impactDebris;
  const {deathText,pushKill,advance}=disasterBulletins(()=>performance.now());
  function policeTargets(){
    const out=PATROL3.policeList();
    if(G.pursuit?.map===MAP[G.floor])for(const u of G.pursuit.units){
      if(u.role!=='tank'&&!u.altitude&&!out.includes(u))out.push(u);
    }
    return out;
  }
  function casualty(ent,cause,wasCat,quiet){
    if(!quiet){
      const info=deathText(ent,cause);
      advanceCombo();
      const claimKey = cause === 'fire' ? 'casualtyFire' : cause === 'blast' ? 'casualtyBlast' : cause === 'crush' ? 'casualtyCrush' : 'casualtyOther';
      const fee = bookIncident(claimKey, null, { at: { x: ent.x / TILE, z: ent.y / TILE, base: NpcSafety.heightAt(ent) } });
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
    ignite:actors.ignite,killEnt:actors.killEnt,sameLevel:NpcSafety.sameLevel});
  // 地面和高架共用同一套致死圈与外围冲击波。坐标、半径均为像素。
  function blastRat(x,y,R,power,opts){
    if(G.over||G.inHole)return;
    const d=dist(x,y,rat.x,rat.y);
    if(d>=R*1.8)return;
    const lethal=opts.lethal??R*(opts.from==='car'?.8:.95);
    const evaded=opts.from==='tank' && (rat.dashT||0)>0;
    if(d<=lethal&&(rat.inv||0)<=0&&!evaded){
      ratDies(opts.from==='lightning'?'lightning':opts.from==='tank'?'tank':'explosion');
      return;
    }
    const a=Math.atan2(rat.y-y,rat.x-x);
    rat.vx+=Math.cos(a)*220*power;
    rat.vy+=Math.sin(a)*220*power;
    if(power>=1&&d>lethal)tumblePlayer(a,Math.min(440,190*power),Math.min(6,2.8*power));
    rat.dazed=Math.max(rat.dazed||0,.45);
  }
  function blast(x,y,floor=0,opts={}){
    const fromRat = !!opts.source?.ratCrash;
    const R = opts.R || 120;
    const power = opts.power || 1;
    const base=opts.base??WorldManager.groundAt(x,y,floor);
    const p={x:x/TILE,z:y/TILE,y:base+.42,base,scope:opts.scope??WorldManager.layer(),fromRat};
    const here=G.floor===floor&&p.scope===WorldManager.layer()&&p.scope!=='metro'&&!G.inBuilding?.riding;
    const separate=p.scope==='street'&&Math.abs(base)>=.55;
    const reachesPlayer=here&&(p.scope!=='street'||Math.abs(WorldManager.playerBase()-base)<=1.3);
    if(reachesPlayer&&power>=1.25)AccidentTime.start(p,24);
    const out = { npcs: 0, cats: 0, owners: 0, cars: 0, objs: 0, walls: 0, debris: 0 };

    if(!floor&&opts.from!=='lightning'&&p.scope==='street'){
      out.tanks=PursuitTank.blast(p,R/TILE);
      if(Chapter910SailFinale.blastTank(p,R/TILE))out.tanks++;
    }
    // 立交和隧道使用对应车身已有的世界空间特效。桥面被炸断前，按起爆一刻的位置结算。
    if(!here||separate){
      if(here)hitActors(x,y,floor,R,power,opts,out,p);
      if(reachesPlayer)blastRat(x,y,R,power,opts);
      affectWorld(p,R/TILE,power,opts,out,here?'traffic':true,true);
      return out;
    }
    // 旧城区的格子、装饰与家具还需同步同层的焦痕与动效。
    const blastRec = {
      id: ++G.incidentSequence, x: x, y: y, floor: floor, R: R, power: power,
      t: G.t, from: opts.from || 'blast'
    };
    G.blasts.push(blastRec);
    while (G.blasts.length > MAX_BLASTS) G.blasts.shift();

    G.flash = Math.max(G.flash || 0, Math.min(1, 0.24 + power * 0.28));
    G.hitStop = Math.max(G.hitStop || 0, Math.min(0.14, 0.04 + power * 0.06));
    impactShake(1.1 + power * 0.7);
    addNoise(40+power*40,x,y,p);
    ring(x, y, '#ffd9a0', 8, R * 1.6, 0.7);
    burst(x, y, Math.round(18 + 18 * power), '#ffb060', 380);
    const hitCars=hitActors(x,y,floor,R,power,opts,out,p);
    affectWorld(p,R/TILE,power,opts,out,hitCars?'traffic':false,false);

    OldFixtures.blast(p,floor,R/TILE,power);
    out.debris = blastDebris(x, y, floor, {
      n: Math.round(14 + 22 * power), power: power,
      kind:opts.debrisKind,base,scope:p.scope
    });
    AU.emit('debris',{x,y,n:out.debris,power});

    if(reachesPlayer)blastRat(x,y,R,power,opts);

    /* ---- 连坐播报：一次炸死/炸飞多个人时给一条汇总，避免刷屏 ---- */
    const victimCount = out.npcs + out.cats + out.owners;
    if(victimCount>=2)AccidentTime.start(p);
    if (victimCount > 0){
      advanceCombo();
      if (victimCount >= 2){
        pushKill('一次爆炸带走了 ' + victimCount + ' 个', '连环伤亡',
                     '#ffd06a', 'blast', x, y, floor);
      }
    }
    if(power>=1.2 || victimCount>=2 || opts.from==='lightning')
      CITY_NEWS.blast(x,y,floor,out,opts.from==='lightning');
    npcBlastShock(x,y,p,R);
    AU.emit('blast', { x: x, y: y, power: power, R: R });
    FX3.blast(x,y,base,R,power);
    hud();
    return out;
  }
  function affectWorld(p,r,power,opts,out,cars,guards){
    const bolt=opts.from==='lightning';
    if(!bolt)RoadDamage.blast(p,r,power);
    const objects=G.broken,walls=G.wallsBroken,crashes=G.carCrashes;
    CITYDAMAGE.area(p,r,p.fromRat,{blast:power,source:opts.source,guards,cars,
      facades:bolt?0:power>=1.85?3:power>=1.5?2:1});
    out.objs=G.broken-objects;out.walls=G.wallsBroken-walls;
    out.cars+=G.carCrashes-crashes;
    if(opts.ignite!==false)TideFire.burstAt(p,r,p.fromRat);
  }
  function lightning(x, y, floor){
    floor = floor || 0;
    G.flash = 1;
    G.hitStop = Math.max(G.hitStop || 0, 0.09);
    impactShake(2.4);
    addNoise(95, x, y);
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
  return {ignite:actors.ignite,blast,lightning,update,get lastBlast(){return G.blasts.at(-1);}};
})();
