function blastResponse({policeTargets,disengage,ignite,killEnt,crashCar,sameLevel}){
  function apply(x,y,floor,R,power,opts,out,point){
    const fromRat=!!opts.source?.ratCrash;
    /* ---- 人（普通 NPC + 执勤警察） ---- */
    const humans = policeTargets();
    const peopleGroups=[{list:G.npcs,police:false},{list:humans,police:true}];
    for (const grp of peopleGroups){
      for (const n of grp.list){
        if (n.dead || (n.floor||0)!==floor || n.vehicleSeat) continue;
        // 坦克炮弹的友军误伤由 detonateTankShell 统一按冲击波掀翻（slipT）处理，避免直接秒杀跳过掀翻。
        if (opts.from === 'tank' && grp.police && n.role && n.role !== 'police') continue;
        const d = dist(x, y, n.x, n.y);
        if (d > R * 1.45 || !sameLevel(n,point,1.3)) continue;
        const a = Math.atan2(n.y - y, n.x - x);
        const k = 1 - Math.min(1, d / (R * 1.45));
        if(grp.police)disengage(n);
        if (d < R * 0.62){
          killEnt(n, opts.from === 'lightning' ? 'lightning' : 'blast',
            grp.police ? { quiet: false, respawn: 11 } : { quiet: true });
          out.npcs++;
        } else {
          const imp = {
            vx: Math.cos(a) * (180 + 260 * power) * (0.4 + k),
            vy: Math.sin(a) * (180 + 260 * power) * (0.4 + k),
            vz: 2.4 + 5.2 * power * (0.4 + k),
            z: 0.2, spin: rnd(-7, 7), rot: 0, t: 0
          };
          launchImpulse(n,imp);
          n.state = 'launched';
          n.t = 0;
          n.slipT = 0;
          n.fear = 3.2; n.mood = 3;
          n.culpritT = 4;
          n.deathKind = 'blast';
          if (grp.police && power >= 1.6 && d < R * 0.95) n._fatalLaunch = 1;
          out.npcs++;
          if (Math.random() < 0.55) ignite(n, { dur: rnd(2.2, 4), src: 'blast' });
        }
      }
    }

    /* ---- 猫 ---- */
    for (const c of G.cats){
      if (c.dead || (c.floor||0)!==floor || c.vehicleSeat) continue;
      const d = dist(x, y, c.x, c.y);
      if (d > R * 1.35 || !sameLevel(c,point,1.3)) continue;
      const a = Math.atan2(c.y - y, c.x - x);
      const k = 1 - Math.min(1, d / (R * 1.35));
      if (d < R * 0.58){
        killEnt(c, opts.from === 'lightning' ? 'lightning' : 'blast', { quiet: true });
        out.cats++;
      } else {
        const imp = {
          vx: Math.cos(a) * (220 + 300 * power) * (0.4 + k),
          vy: Math.sin(a) * (220 + 300 * power) * (0.4 + k),
          vz: 2.8 + 5.5 * power * (0.4 + k),
          z: 0.15, spin: rnd(-10, 10), rot: 0, t: 0
        };
        launchImpulse(c,imp);
        c.state = 'launched';
        c.stun = Math.max(c.stun || 0, 1.6);
        c.deathKind = 'blast';
        out.cats++;
      }
    }
    // 住户
    for (const o of G.owners){
      if (!o || o.dead || (o.floor||0)!==floor || o.vehicleSeat) continue;
      const d = dist(x, y, o.x, o.y);
      if (d > R * 1.2 || !sameLevel(o,point,1.3)) continue;
      if (d < R * 0.55){
        killEnt(o, opts.from === 'lightning' ? 'lightning' : 'blast', { quiet: true });
        out.owners++;
      } else {
        launchImpulse(o,{ vx: (o.x - x) * 2.2, vy: (o.y - y) * 2.2, vz: 3.4,
                       z: 0.2, spin: rnd(-5, 5), rot: 0, t: 0 });
        o.state = 'downed'; o.downT = 2.4; o.t = 0;
        o.torch = 0;
        out.owners++;
      }
    }
    /* 在写入抛飞和清零车速前检查来源。环境爆炸不能借二次碰撞引发车祸。 */
    const hitCars=opts.from!=='lightning' && (!G.pursuit || fromRat);
    if(point.scope==='street'&&hitCars){
      for (const c of G.cars){
        if (c === opts.source || c.crashed || c.dead || c.exploded || c.tow || c.towed || Math.abs((c.deckY??0)-point.base)>1.3) continue;
        const d = dist(x, y, c.x, c.y);
        if (d > R * 1.15) continue;
        const a = Math.atan2(c.y - y, c.x - x);
        const imp = {
          auto:false,vx: Math.cos(a) * (120 + 160 * power),
          vy: Math.sin(a) * (120 + 160 * power),
          vz: 2.0 + 4.4 * power * (1 - Math.min(1, d / (R * 1.5))),
          z: 0.1, spin: rnd(-3, 3), rot: 0, t: 0
        };
        // 处在清障任务中的板车仍由其车架解支撑，载荷在拖带解除后独立落地。
        if(c.kind!=='flatbed')launchImpulse(c,imp);
        if (fromRat) c.ratCrash=true;
        c.speed = 0; c.baseSpeed = 0;
        out.cars++;
        crashCar(c,'boom');
        if(c.burning)c.burning=Math.min(c.burning,rnd(.55,1.5));
      }
    }
    return hitCars;
  }
  return apply;
}
