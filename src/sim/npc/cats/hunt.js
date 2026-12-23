// 街面和房间共用感知与追猎，专属演出接管时本帧不再推进普通移动。
function catHunt(territory,query){
  function updateCat(c, dt){
    if (query.inSewer()){
      c.vx *= 0.85; c.vy *= 0.85;
      if (c.state === 'chase' || c.state === 'alert' || c.state === 'search'){ c.state = 'patrol'; c.path = []; }
      return;
    }
    if (c.floor !== G.floor){
      // 不在同一层的猫正常巡逻但不会追
      c.vx *= 0.9; c.vy *= 0.9;
      return;
    }
    const catStartX=c.x, catStartY=c.y;
    c.forcedStep=c.slideT>0 || c.stun>0 || c.chaos>0 && c.spicy;
    if (!c.dead && !G.floor && !G.inBuilding){
      contactWorld.remember(c,c.x,c.y);
      // 过街途中换了追击猫，已经冲到路上的那只仍会被来车撞到。
      if (territory.chasing(c) && query.crossing(c) && query.onRoad(c))
        c.ratIncidentUntil=Math.max(c.ratIncidentUntil||0,Math.min(rat.roadPass.until,G.t+1.25));
    }
    // 街区住猫退场后，本局不再补位。
    if (c.dead){
      c.deadT -= dt;
      return;
    }
    /* 着火：炸毛、乱窜、撞墙换方向；烧够时间由 CX 判死并留焦尸 */
    if (c.onFire){
      if (c.state !== 'burn'){ c.state = 'burn'; c.path = []; c.ang = rnd(0, TAU); }
      c.stun = Math.max(c.stun || 0, 0.2);
      const fsp = 150 + Math.sin((c.burnT || 0) * 18) * 60;
      c.x += Math.cos(c.ang) * fsp * dt;
      c.y += Math.sin(c.ang) * fsp * dt;
      const bx0 = c.x, by0 = c.y;
      resolveTile(c, 13, catStartX, catStartY);
      if (Math.hypot(c.x - bx0, c.y - by0) > 0.4){
        c.ang += Math.PI * rnd(0.45, 1.15);
      }
      c.ang += Math.sin((c.burnT || 0) * 13) * 0.9 * dt;
      c.bob += dt * 22;
      return;
    }
    c.inv = Math.max(0, (c.inv||0) - dt);
    c.bob += dt*(c.state === 'chase' ? 12 : 5);
    c.alert = Math.max(0, c.alert - dt*0.4);
    c.slipCd = Math.max(0, (c.slipCd||0) - dt);

    if(query.special(c,dt))return;

    /* ---- 滑行中：位置只由滑行速度决定，途中撞到别的屎继续连锁 ---- */
    if (c.slideT > 0){
      c.slides = c.slides || [];
      c.slides.push({ x:c.x, y:c.y, r:12, life:0.5, max:0.5 });
      if (c.slides.length > 18) c.slides.shift();
      c.slideT -= dt;
      c.x += c.slideVX*dt;
      c.y += c.slideVY*dt;
      const slideDamp = Math.exp(-0.9 * dt);
      c.slideVX *= slideDamp;
      c.slideVY *= slideDamp;
      if (Math.hypot(c.slideVX, c.slideVY) > 20) c.ang = Math.atan2(c.slideVY, c.slideVX);

      // 撞墙：按碰撞法向反射并结束滑行
      const bx = c.x, by = c.y;
      resolveTile(c, 15, catStartX, catStartY);
      const pushD = Math.hypot(c.x-bx, c.y-by);
      if (pushD > 1){
        query.bump(c,true);
        if(c.glassAt===G.t)return;
        const nx = (c.x - bx) / pushD, ny = (c.y - by) / pushD;
        const vn = c.slideVX * nx + c.slideVY * ny;
        if (vn < 0){
          c.slideVX -= 1.65 * vn * nx;
          c.slideVY -= 1.65 * vn * ny;
        }
        c.slideVX *= 0.48; c.slideVY *= 0.48;
        const sp = Math.hypot(c.slideVX, c.slideVY);
        if (sp > 5) c.ang = Math.atan2(c.slideVY, c.slideVX);
        c.x = clamp(c.x, minWorldX()+13, W-40); c.y = clamp(c.y, minWorldY()+13, H-40);
        if (sp < 90){ c.slideT = 0; }
        burst(c.x, c.y, 6, '#cbb6a0', 130);
        query.noise(3, c.x, c.y);
      }

      query.bowling(c,catStartX,catStartY);
      if(c.boxStill>G.t)return;
      query.skid(c,catStartX,catStartY);
      // 滑行中继续撞屎 → 连锁
      query.chain(c);

      if (c.slideT <= 0){
        c.vx = 0; c.vy = 0;
        if (G.chainBonus >= 3) addText(c.x, c.y-30, '又滑了一下', '#d8c8a8', 13);
        G.chainBonus = 0;
      }
      return;
    }

    if (c.stun > 0){
      c.stun -= dt;
      const stunDamp = Math.exp(-9 * dt);
      c.vx *= stunDamp; c.vy *= stunDamp;
      c.x += c.vx*dt; c.y += c.vy*dt;
      resolveTile(c, 15, catStartX, catStartY);
      return;
    }

    if (c.chaos > 0){
      c.chaos -= dt;
      const sp = c.def.speed*1.5;
      c.x += Math.cos(c.ang)*sp*dt;
      c.y += Math.sin(c.ang)*sp*dt;
      const bx = c.x, by = c.y;
      resolveTile(c, 15, catStartX, catStartY);
      if (Math.hypot(c.x-bx, c.y-by) > 1){
        query.bump(c,true);
        if(c.glassAt===G.t)return;
        c.ang += Math.PI*rnd(0.6,1.0);
        c.chaos = Math.max(0, c.chaos - 0.4);
        G.chaos++;
        addText(c.x, c.y-26, '撞墙', '#d9a15c', 12);
        burst(c.x, c.y, 6, '#cbb6a0', 110);
        query.noise(4, c.x, c.y);
      }
      return;
    }
    // 抓捕演出时保留扑抓姿势，别让猫把老鼠带走，也别让其他猫趁机围上来。
    if (query.capturing()){ c.vx=c.vy=0; return; }
    const d = dist(c.x, c.y, rat.x, rat.y);
    // 追击名额只决定谁能扑抓，转过街角后只搜索上次看到的位置。
    const canSee=query.detect(c,d,dt);

    // 状态转移
    if (canSee && (!G.evt?.mist || lineOfSight(c.x,c.y,rat.x,rat.y)) && !G.inHole && rat.hidden <= 0 && rat.inv <= 0){
      if (c.state !== 'chase'){
        c.state = 'chase';
        c.alert = 1;
        c.huntLv = Math.min(3, (c.huntLv || 0) + 0.34);
        addText(c.x, c.y-30, '!', '#e8b06a', 15);
        query.alert();
      }
      c.lost = 3.4;
    } else if (c.state === 'chase'){
      c.lost = 0;
      c.huntLv = Math.max(0, (c.huntLv || 0) - dt*0.22);
      c.state = 'patrol'; c.path = []; c.pathT = 0;
    }
    if (c.state === 'lured'){
      c.lureT -= dt;
      if (c.lureT <= 0){ c.state = 'patrol'; c.path = []; c.pathT = 0; }
    }

    // 目标
    const messSpd = 1 + G.mess/100 * 0.14;         // 屋子越脏，猫稍快一点
    let goalX = c.x, goalY = c.y, speed = c.def.patrol * messSpd;
    if(c.state!=='patrol')c.returning=false;
    if (c.state === 'chase'){
      goalX = rat.x; goalY = rat.y;
      speed = c.def.speed * messSpd * (G.evt?.catSpeed || 1);
    } else if (c.state === 'lured'){
      if(c.path.length){const p=c.path[0];goalX=p.x;goalY=p.y;}
      else c.ang+=dt*1.5;
      speed=c.def.patrol*1.1;
    } else if(c.state==='search'){
      if(c.path.length){const p=c.path[0];goalX=p.x;goalY=p.y;}
      speed=c.def.patrol*1.23;
    } else if(c.visit){
      // 跟到其他楼层的猫追丢后在本层附近缓慢溜达，不再永远僵在原地。
      if(!c.path.length && (c.pathT||0)<=0){
        const free=MAP[G.floor]?.free;
        if(free && free.length){
          const spot=pick(free);
          const gx=spot.x*TILE+TILE/2, gy=spot.y*TILE+TILE/2;
          c.path=findPath(c.x,c.y,gx,gy,G.floor,true)||[];
        }
        c.pathT=2.4;
      }
      if(c.path.length){goalX=c.path[0].x;goalY=c.path[0].y;}
      speed=c.def.patrol*.75;
    } else if(territory.needsReturn(c)){
      // 跨街追逐结束后沿路走回自己的地盘，不能隔着池塘或围墙直扑原点。
      if(!c.returning || !c.path.length && c.pathT<=0){
        c.path=territory.homePath(c);
        c.pathT=1;c.returning=true;
      }
      if(c.path.length){goalX=c.path[0].x;goalY=c.path[0].y;}
    } else if (d<2.5*TILE && (!c.hunt||rat.inv>0) && lineOfSight(c.x,c.y,rat.x,rat.y)){
      // 巡逻猫给老鼠让路，挣脱时也能从猫群中跑出去。
      c.returning=false;c.path.length=0;
      goalX+=c.x-rat.x; goalY+=c.y-rat.y;
    } else {
      if(c.returning){c.returning=false;c.path=[];}
      const pathDone = !c.path.length ||
        dist(c.x, c.y, c.path[c.path.length-1].x, c.path[c.path.length-1].y) < 30;

      if (pathDone){
        let goal = null;
        const cands = c.patrol || MAP[G.floor].free.filter(f => {
          const x = f.x*TILE+TILE/2, y = f.y*TILE+TILE/2;
          return !c.home || dist(x, y, c.home.x, c.home.y) <= c.roamR;
        });
        const spot = cands.length ? pick(cands) : pick(MAP[G.floor].free);
        if (spot) goal = { x: spot.x*TILE+TILE/2, y: spot.y*TILE+TILE/2 };
        if(goal)c.path=territory.direct(c,goal.x,goal.y,true)?[goal]:[];
        c.pathT = 0;
      }

      if (c.path.length){ const p = c.path[0]; goalX = p.x; goalY = p.y; }
    }

    // 追击时每 0.4 秒重算一次路径
    c.pathT = (c.pathT||0) - dt;
    if (c.state === 'chase' && c.pathT <= 0){
      c.pathT = 0.45;
      // 追你的时候不躲车：这样你才能把猫骗上马路
      c.path = territory.route(c);
      c.pathIdx = 0;
    }

    // 沿路径走，格子中心之间直线
    let dirX = goalX - c.x, dirY = goalY - c.y;
    if (c.state === 'chase'){
      if (territory.direct(c,rat.x,rat.y)){
        dirX = rat.x - c.x; dirY = rat.y - c.y;
      } else if (c.path.length){
        const p = c.path[0];
        dirX = p.x - c.x; dirY = p.y - c.y;
        if (Math.hypot(dirX,dirY) < 12) c.path.shift();
      } else dirX=dirY=0;
    } else if (c.path.length){
      const p = c.path[0];
      dirX = p.x - c.x; dirY = p.y - c.y;
      if (Math.hypot(dirX,dirY) < 12) c.path.shift();
    }

    const n = Math.hypot(dirX,dirY)||1;
    let tvx = dirX/n*speed, tvy = dirY/n*speed;
    // 猫主动绕开明火；巡逻状态下也会避开脚前的污迹（追击/被引诱时保留踩滑玩法）。
    const alarm=G.fires.length&&query.warning(c);
    c.avoidingFire=!!alarm;
    if(alarm){
      const speedAway=c.def.speed*1.35, length=Math.hypot(alarm.rx,alarm.ry)||1;
      tvx=alarm.rx/length*speedAway;tvy=alarm.ry/length*speedAway;
      c.path=[];
      if((c._fireHissCd||0)<G.t){
        c._fireHissCd=G.t+5;
        addText(c.x,c.y-26,'哈——！','#ffaa7a',12);
      }
    }
    if (!alarm && c.state === 'patrol' && G.poops && G.poops.length){
      for (const p of G.poops){
        if (p.floor !== c.floor || p.debris || p.expired || p.rail || p.deckY != null) continue;
        const pdx = c.x - p.x, pdy = c.y - p.y, pd = Math.hypot(pdx, pdy);
        if (pd >= 52 || !lineOfSight(c.x, c.y, p.x, p.y)) continue;
        const pl = pd > 1 ? pd : 1;
        tvx += (pdx / pl) * speed * 1.35;
        tvy += (pdy / pl) * speed * 1.35;
        break;
      }
    }
    for (const v of G.cats){
      if (v===c || v.dead) continue;
      const dx=c.x-v.x, dy=c.y-v.y, gap2=dx*dx+dy*dy;
      if (!gap2 || gap2>=30*30) continue;
      const k=speed*(1/Math.sqrt(gap2)-1/30);
      tvx+=dx*k; tvy+=dy*k;
    }
    query.turn(c,tvx,tvy);
    c.vx += (tvx-c.vx)*Math.min(1, 6*dt);
    c.vy += (tvy-c.vy)*Math.min(1, 6*dt);
    c.x += c.vx*dt; c.y += c.vy*dt;

    const bx = c.x, by = c.y;
    resolveTile(c, 15, catStartX, catStartY);
    if (Math.hypot(c.x-bx, c.y-by) > 1.2){
      if((c.state==='chase'||c.state==='search'||c.state==='lured')&&
         Math.hypot(c.vx,c.vy)>98&&!(G.t<c.bumpAfter)){
        query.bump(c,true);c.bumpAfter=G.t+1.7;
        if(c.glassAt===G.t)return;
      }
      c.stuck += dt;
      if (c.stuck > 0.7){ c.path = []; c.stuck = 0; }
    } else c.stuck = 0;

    if (Math.hypot(c.vx,c.vy) > 14) c.ang = Math.atan2(c.vy, c.vx);
    // 踩屎 → 滑出去。滑行途中撞到别的屎会接着滑，形成连锁
    if (c.slideT <= 0){
      for (let i=0;i<G.poops.length;i++){
        const p = G.poops[i];
        if (p.floor !== G.floor || p.debris || p.deckY!=null || p.grip<=0) continue;
        if (c.slipCd > 0) break;                  // 猫刚滑过，短时间内不会再被同一类东西带倒
        if (p.cool && p.cool[c.idx] > G.t) continue;

        if (query.contact(p,c,9)){
          // 顺着猫当前的移动方向甩出去（不是从屎心往外弹），才会一路撞下去
          const sp = Math.hypot(c.vx, c.vy);
          const dir = sp > 30 ? Math.atan2(c.vy, c.vx) : c.ang;
          query.slide(c, p, dir);
          break;
        }
      }
    }
  }
  function checkCatch(){
    if (G.over || G.inHole || G.inPipe || rat.inv > 0 || rat.hidden > 0 || rat.rideCar || (rat.jumpY || 0) > 0.48 || rat.dashT>0) return;
    const ratY = rat.siteY ?? query.floorAt(rat.x, rat.y);
    for (const c of G.cats){
      if (c.floor !== G.floor) continue;
      if (!territory.chasing(c)) continue;
      const catY = c.deckY ?? query.floorAt(c.x, c.y);
      if (Math.abs(ratY + (rat.jumpY || 0) - catY) > 0.65) continue;
      const reach=query.range(c);
      if (dist(c.x, c.y, rat.x, rat.y) < reach && lineOfSight(c.x,c.y,rat.x,rat.y)){
        query.capture(c);
        return;
      }
    }
  }

  return {updateCat,checkCatch};
}
