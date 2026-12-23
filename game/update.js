/* ---------- 跳跃 / 扑跃（含土狼时间、预输入、噗噗反推缓降） ---------- */
function canRatJump(){
  if (!G.running || G.over || G.inHole || G.inPipe || G.fall || rat.jetLift) return false;
  if (typeof G3 !== 'undefined' && G3.catchState && G3.catchState()) return false;
  if (typeof TIDE_RUNAWAY !== 'undefined' && TIDE_RUNAWAY.active && TIDE_RUNAWAY.active()) return false;
  if (typeof TIDE_ISLES !== 'undefined' && TIDE_ISLES.locked && TIDE_ISLES.locked()) return false;
  if (G.inBuilding?.riding) return false;
  if (typeof CITYUI !== 'undefined' && CITYUI.isPickerOpen && CITYUI.isPickerOpen()) return false;
  return true;
}
function tryJump(){
  if (!canRatJump()) return false;
  rat.jumpBuf = 0.14;
  return true;
}
function ratBaseGroundY(){
  if (rat.deck) return rat.deck.y;
  if (G.inBuilding && typeof CITYGAME !== 'undefined' && CITYGAME.floorBaseY) return CITYGAME.floorBaseY() || 0;
  if (G.floor === 1) return FLOOR1_Y;
  return (typeof CITYGAME !== 'undefined' && CITYGAME.groundYAt) ? (CITYGAME.groundYAt(rat.x, rat.y) || 0) : 0;
}
function queryCarSupport(curY, vy, x=rat.x, y=rat.y){
  if (rat.deck?.roof || typeof TideSewer!=='undefined' && TideSewer.active()) return null;
  const ground=ratBaseGroundY();
  let sup=TrafficContact.carSupportAt(x/TILE,y/TILE,ground,curY,vy,rat.rideCar);
  const ecoSup=TideStreetEcology.supportAt(x/TILE,y/TILE,ground,curY,vy);
  if (ecoSup && (!sup || ecoSup.top > sup.top)) sup = ecoSup;
  return sup;
}
function syncCarSupportAfterMove(){
  if (!canRatJump()){
    rat.onCar = false; rat.rideCar = null; rat.carTopY = 0;
    return;
  }
  const sup = queryCarSupport(rat.jumpY || 0, rat.jumpVy || 0);
  if (sup && (rat.onCar || (rat.jumpVy || 0) <= 0.6 && (rat.jumpY || 0) <= sup.top + 0.08)){
    if ((rat.jumpVy || 0) <= 0.15){
      const wasAir = !rat.onCar && (rat.jumpY || 0) > sup.top + 0.04;
      rat.jumpY = sup.top;
      rat.jumpVy = 0;
      rat.glideT = 0;
      rat.airPoops = 0;
      rat.onCar = true;
      rat.onPlatform = !!sup.platform;
      rat.rideCar = sup.moving ? sup.car : null;
      rat.carTopY = sup.top;
      if (wasAir){
        rat.landSquash = Math.max(rat.landSquash || 0, 0.45);
        burst(rat.x, rat.y, rat.hero === 'capybara' ? 10 : 5, '#d6c8b0', 100);
      }
    }
  } else if (rat.onCar){
    rat.onCar = false;
    rat.onPlatform = false;
    rat.rideCar = null;
    rat.carTopY = 0;
  }
}
function updateJump(dt){
  if (!(dt > 0)) return;
  if (!canRatJump()){
    rat.jumpY = rat.jumpVy = rat.jumpBuf = rat.coyoteT = rat.glideT = rat.airPoops = 0;
    rat.landSquash = 0;
    rat.onCar = false; rat.rideCar = null; rat.carTopY = 0;
    return;
  }
  const preSup = queryCarSupport(rat.jumpY || 0, rat.jumpVy || 0);
  const floorY = preSup ? preSup.top : 0;
  const grounded = (rat.jumpY || 0) <= floorY + 0.025 && !(rat.jumpVy > 0.05);
  if (grounded){
    if (preSup){
      rat.jumpY = preSup.top;
      rat.jumpVy = 0;
      rat.onCar = true;
      rat.onPlatform = !!preSup.platform;
      rat.rideCar = preSup.moving ? preSup.car : null;
      rat.carTopY = preSup.top;
    } else if (rat.onCar){
      rat.onCar = false;
      rat.rideCar = null;
      rat.carTopY = 0;
    }
    rat.coyoteT = 0.10;
    rat.airPoops = 0;
  } else {
    rat.coyoteT = Math.max(0, (rat.coyoteT || 0) - dt);
    if (rat.onCar && ((rat.jumpY || 0) > floorY + 0.08 || (rat.jumpVy || 0) > 0.1)){
      rat.onCar = false;
      rat.rideCar = null;
      rat.carTopY = 0;
    }
  }
  if (rat.jumpBuf > 0){
    rat.jumpBuf = Math.max(0, rat.jumpBuf - dt);
    if ((grounded || rat.coyoteT > 0) && (rat.stamina || 0) >= 4){
      const v0 = rat.hero === 'capybara' ? 5.0 : rat.hero === 'hamster' ? 5.2 : 5.6;
      rat.jumpVy = v0;
      rat.jumpY = Math.max(rat.jumpY || 0, 0.015);
      rat.jumpBuf = 0;
      rat.coyoteT = 0;
      rat.glideT = 0;
      rat.onCar = false;
      rat.rideCar = null;
      rat.carTopY = 0;
      rat.stamina = Math.max(0, rat.stamina - 6);
      // 起跳时顺势带一点小扑跃加速
      if (Math.hypot(rat.vx, rat.vy) > 20){
        rat.vx *= 1.12;
        rat.vy *= 1.12;
      }
      burst(rat.x, rat.y, 5, '#dfd4be', 95);
      try {
        if (typeof AU !== 'undefined' && AU.tone){
          const baseHz = rat.hero === 'capybara' ? 190 : rat.hero === 'hamster' ? 340 : 270;
          AU.tone(AU.now(), baseHz, baseHz * 2.05, 0.085, 'sine', 0.068);
        }
      } catch (e){}
    }
  }
  const activeFloorY = (rat.jumpVy > 0) ? 0 : floorY;
  if (rat.jumpY > activeFloorY + 0.001 || rat.jumpVy > 0){
    const prevJumpY = rat.jumpY || 0;
    const baseG = 16.2;
    let effG = baseG;
    if (rat.glideT > 0){
      rat.glideT = Math.max(0, rat.glideT - dt);
      if (rat.jumpVy < 0) effG = baseG * 0.26;
    }
    rat.jumpVy -= effG * dt;
    if (rat.glideT > 0 && rat.jumpVy < -1.45) rat.jumpVy = -1.45;
    rat.jumpY += rat.jumpVy * dt;
    // 室内及车底/桌底防顶穿，跳到车顶之上后不再被车底净空压回
    let ceil = Infinity;
    if (typeof TideSewer!=='undefined' && TideSewer.atPipe()) ceil=.73-HERO3.active.body.height;
    else if (G.inBuilding || G.floor === 1){
      // The next gallery starts above its normal jump clearance during a fall.
      ceil = G.inBuilding?.building?.newBay ? Math.max(2.45,prevJumpY) : 2.45;
    }
    else if (CONTACT3.ready){
      const c = CONTACT3.clearance(rat.x / TILE, rat.y / TILE);
      if (Number.isFinite(c)){
        const hBody = (typeof HERO3 !== 'undefined' && HERO3.active?.body?.height) || 0.24;
        ceil = Math.max(0.03, c - hBody - 0.02);
      }
    }
    if (rat.jumpY > ceil){
      rat.jumpY = ceil;
      if (rat.jumpVy > 0) rat.jumpVy = 0;
    }
    const postSup = rat.jumpVy <= 0.8 ? queryCarSupport(Math.max(prevJumpY, rat.jumpY), rat.jumpVy) : null;
    const landY = postSup ? postSup.top : 0;
    if (rat.jumpY <= landY){
      const impactV = -rat.jumpVy;
      rat.jumpY = landY;
      rat.jumpVy = 0;
      rat.glideT = 0;
      rat.airPoops = 0;
      rat.onCar = !!postSup;
      rat.rideCar = postSup && postSup.moving ? postSup.car : null;
      rat.carTopY = postSup ? postSup.top : 0;
      rat.landSquash = clamp(impactV / 6.2, 0.32, 1.0);
      burst(rat.x, rat.y, rat.hero === 'capybara' ? 11 : 5, '#d6c8b0', 110);
      try {
        if (typeof AU !== 'undefined' && AU.tone){
          const toneHz = postSup ? (rat.hero === 'capybara' ? 150 : 210) : (rat.hero === 'capybara' ? 105 : 138);
          AU.tone(AU.now(), toneHz, 64, 0.075, 'triangle', 0.06);
        }
      } catch (e){}
      if (rat.hero === 'capybara' && impactV > 3.6){
        G.shake = Math.max(G.shake || 0, 0.35);
        G.shakeT = Math.max(G.shakeT || 0, 0.09);
        if (typeof TideDynamics !== 'undefined' && TideDynamics.rumble){
          const baseY = G.inBuilding ? CITYGAME.floorBaseY() : G.floor ? FLOOR1_Y : 0;
          TideDynamics.rumble({ x: rat.x, y: rat.y }, baseY);
        }
      }
    }
  }
  if (rat.landSquash > 0){
    rat.landSquash = Math.max(0, rat.landSquash - dt * 5.8);
  }
}

/* ---------- 老鼠移动 ---------- */
// 受击沿正常行走路径逐帧减速，站台和车厢仍使用各自的边界。
function pushMouse(angle,distance){
  if(G.inHole||G.inPipe||G.fall||rat.stairway||G.inBuilding?.riding)return;
  rat.pushed={x:Math.cos(angle),y:Math.sin(angle),distance,time:.18};
}
function moveRat(dt){
  const m = sprayInput(dt,G3.moveInput(dt));
  if(Burrow.rest(m,dt)){stopSpray();recoverMouse(dt,0);return;}
  let dx = m.x, dy = m.y;

  // 按住 Shift 配合 WASD 持续奔跑。起跑时保留一次短冲的撞击和闪避，
  // 持续奔跑不重复发动，也不会在松开方向键后继续往前冲。
  const sprinting = !!(m.run && (dx || dy));
  if (sprinting && !rat.sprinting && !rat.spray) tryDash(m);
  if (!sprinting && rat.sprinting) rat.dashT = 0;
  rat.sprinting = sprinting;
  if (rat.spray){
    const speed=dt>0 ? rat.spray.step/dt : 0;
    rat.vx=rat.spray.x*speed;
    rat.vy=rat.spray.y*speed;
  } else if (rat.dashT > 0){
    rat.vx = sprinting ? dx*CFG.dashSpeed : rat.dashVx;
    rat.vy = sprinting ? dy*CFG.dashSpeed : rat.dashVy;
  } else {
    const chargeK = rat.charging && !G.evt?.freeMove ? (1 - 0.35*poopChargeInfo().force) : 1;
    const slipK = rat.slipT > 0 ? 0.55 : 1;
    // 累了跑不快；松了不太影响跑，但会漏
    const tiredK = 1 - (rat.tired||0)*0.26;
    const dazedK = 1 - Math.min(0.65, (rat.dazed||0)*0.7);   // 被踹晕了，跑不快
    const windK=G.evt?.tailwind && G.weather.windDir ?
      1+.28*Math.max(0,dx*G.weather.windDir.x+dy*G.weather.windDir.y) : 1;
    const sp = windK*(sprinting ? CFG.runSpeed*(G.evt?.run || 1) : CFG.ratSpeed) * chargeK * slipK * tiredK * dazedK * (m.analog ?? 1);
    const n = Math.hypot(dx,dy);
    const tvx = n ? dx/n*sp : 0;
    const tvy = n ? dy/n*sp : 0;

    /* ---- 加减速：用固定加速度，不用指数逼近 ----
       以前是 rat.v += (target - rat.v) * acc*dt，本质是指数趋近：
       时间常数 1/acc ≈ 45ms，但走到 95% 要 3 倍时间常数 ≈ 135ms，
       而且速度永远追不上目标值 —— 指针一直动，它就一直在追，
       这就是"拖着一根橡皮筋"的来源。

       现在改成按 px/s² 加/减速，起步到满速的时间是确定的：
         满速 268 / 4200 ≈ 64ms
       反向急转（+268 → -268）≈ 128ms，能明显感到"立刻掉头"。
       松开指针时用更高的减速度（5200），停得干脆不滑。 */
    const ACC = 4200, DEC = 5200;
    const dvx = tvx - rat.vx, dvy = tvy - rat.vy;
    const dv = Math.hypot(dvx, dvy);

    if (dv > 0.01){
      /* 目标方向和当前方向夹角超过 90° 时按"刹车"的力度，
         这样掉头不是绕一个大弧，而是原地刹住再反向。 */
      const sp0 = Math.hypot(rat.vx, rat.vy);
      const turning = sp0 > 40 && (rat.vx*tvx + rat.vy*tvy) < 0;
      const rate = (n === 0 || turning) ? DEC : ACC;
      const step = rate * dt;
      if (step >= dv){
        rat.vx = tvx; rat.vy = tvy;
      } else {
        rat.vx += dvx/dv*step;
        rat.vy += dvy/dv*step;
      }
    } else {
      rat.vx = tvx; rat.vy = tvy;
    }
  }

  if(rat.pushed){
    const p=rat.pushed;
    p.time=Math.max(0,p.time-dt);
    const speed=2*p.time*p.distance/(.18*.18);
    rat.vx=p.x*speed;rat.vy=p.y*speed;
    if(!p.time)rat.pushed=null;
  }
  if(rat.carFling){
    const f=rat.carFling;
    f.t=Math.max(0,f.t-dt);
    const airborne=(rat.jumpY||0)>0.02 || (rat.jumpVy||0)>0;
    const drag=Math.exp((airborne ? -0.35 : -11.5)*dt);
    f.vx*=drag; f.vy*=drag;
    rat.vx=f.vx; rat.vy=f.vy;
    if(f.t<=0 || (!airborne && Math.hypot(f.vx,f.vy)<45)) rat.carFling=null;
  }
  const stepPX = rat.x, stepPY = rat.y;
  updateJump(dt);
  if(CONTACT3.ready)CONTACT3.remember(rat,stepPX,stepPY);
  // 站厅、楼梯和站台的高度是连续的，不能拿桥下街道碰撞来限制站内行走。
  const ferryMove = TIDE_FERRY.move(rat,dt);
  const railMove = ferryMove || !rat.deck && typeof BAYRAIL !== 'undefined' && BAYRAIL.move(rat,dt);
  const sewerMove = !railMove && !G.inBuilding && typeof TideSewer!=='undefined' && TideSewer.active() && TideSewer.move(rat,dt);
  const siteMove = !railMove && !sewerMove && !rat.deck && !G.inBuilding && G.floor===0 &&
    typeof SITE3!=='undefined' && SITE3.move(rat,dt);
  const deckMove = !railMove && !sewerMove && !siteMove && !G.inBuilding && G.floor===0 &&
    typeof CITYDECK !== 'undefined' && CITYDECK.move(rat,dt);
  const indoorMove = !sewerMove && G.inBuilding && typeof CITYGAME!=='undefined' && CITYGAME.moveVertical(dt,m);
  const oldStep=!railMove && !sewerMove && !deckMove && !siteMove && !G.inBuilding &&
    OLDSTAIRS3.move(dt,m);
  if (!railMove && !sewerMove && !deckMove && !siteMove && !indoorMove && !oldStep){
    rat.x += rat.vx*dt;
    rat.y += rat.vy*dt;
    resolveTile(rat, 11, stepPX, stepPY);
    if(G.inBuilding && (CITYGAME.dropThroughAtrium()||CITYGAME.jumpOffRoof()))return;
  }
  if (rat.carFling && dt > 0){
    const wantD = Math.hypot(rat.vx, rat.vy) * dt;
    const realD = Math.hypot(rat.x - stepPX, rat.y - stepPY);
    if (wantD > 4 && realD < wantD * 0.35){
      rat.carFling.vx *= 0.35;
      rat.carFling.vy *= 0.35;
    }
  }
  if (!sewerMove && !railMove) syncCarSupportAfterMove();
  if (!sewerMove && !railMove) TrafficContact.underCar();

  // 世界边界（外墙已经是墙格，这里只是兜底）
  const shore=G.floor===0 && typeof CITY3D!=='undefined' && CITY3D.fringe;
  if (!sewerMove) rat.x = clamp(rat.x, shore ? shore.left*TILE+12 : TILE+12, W-TILE-12);
  if (!sewerMove) rat.y = clamp(rat.y, shore ? shore.top*TILE+12 : TILE+12, H-TILE-12);

  const sp = Math.hypot(rat.vx, rat.vy);

  /* 雪地/湿地打滑：抓地力低时高速转向会滑一下，不夺控制权，只是漂 */
  try{
    const grip = (G.weather && typeof G.weather.grip === 'number') ? G.weather.grip : 1;
    if (grip < 0.82 && sp > 150 && rat.slipT <= 0 && !G.inHole &&
        Math.random() < dt * (1 - grip) * 1.25){
      rat.slipT = 0.12 + (1 - grip) * 0.18;
    }
  }catch(e){}

  /* ---- 音频埋点：脚步 ----
     用"实际位移"判断是不是真的在走（顶着墙原地推不出声），
     间隔随速度缩短；停下时位移接近 0，自然就不发了。
     冲刺有自己的声音，冲刺期间不叠脚步。 */
  rat.stepT = Math.max(0, (rat.stepT === undefined ? 0 : rat.stepT) - dt);
  const stepMoved = Math.hypot(rat.x - stepPX, rat.y - stepPY);
  if(!railMove && !sewerMove && !G.inBuilding && G.floor===0 && stepMoved>.5 &&
      !rat.deck?.roof && (dx || dy || rat.dashT>0) && (rat.deck || isRoadPoint(rat.x,rat.y))){
    rat.roadPass={x:rat.x,y:rat.y,deck:rat.deck?.h,until:G.t+(G.pursuit?3:2.5)};
  }
  if (rat.stepT <= 0 && stepMoved > 0.5 && sp > 26 && rat.dashT <= 0){
    rat.stepT = clamp(46 / Math.max(60, sp), 0.105, 0.34);
    Senses.steps(sp);
    AU.emit('footstep', {
      x:rat.x, y:rat.y,
      surface:ferryMove?'wood':surfaceAt(rat.x, rat.y, G.floor),
      speed:sp
    });
  }

  if (sp > 18) rat.ang = Math.atan2(rat.vy, rat.vx);
  rat.bob += dt*(7 + sp*0.045);

  advanceSpray(dt,stepPX,stepPY);
  recoverMouse(dt,sp);

  // 松到一定程度：不受控地一点点滴出来，滴滴答答，停不下来
  if (!railMove && !sewerMove && canDribble()){
    // 越松滴得越快
    const interval = 1.05 - (rat.slack-CFG.leakThreshold);
    if (rat.leakCd <= 0){
      rat.leakCd = interval;
      dribble();
    }
  }

  Burrow.step(m,sp,dt);
  if(G.inHole)return;

  // 反抗成功后留出起步距离，避免立即踩回刚拉的那一坨。
  if (!rat.spray && rat.slipT <= 0 && !(G.pursuit?.escapeUntil>G.t)){
    for (const p of G.poops){
      if (p.debris || p.grip<=0 || p.floor !== G.floor || railMove || sewerMove || !samePoopSurface(p)) continue;
      if (p.trailGroup===G.total && p.life<.32)continue;
      if (Stains.contact(p,rat,0,p.deckY==null)){
        rat.slipT = 0.16 + p.runny*0.12;
        break;
      }
    }
  }
}

function recoverMouse(dt,sp){
  rat.still = sp < 30 ? Math.min(2, rat.still + dt) : 0;
  // 停下不动，括约肌才收得回来、力气才回得来；一直跑就缓得很慢
  const resting = rat.still > 0.3;
  // 收不回来是慢的：站住了也只慢慢恢复
  const slackK = resting ? 0.045 : 0.012;
  const tiredK = resting ? 0.16 : 0.04;
  rat.slack = Math.max(0, (rat.slack||0) - dt*slackK);
  rat.tired = Math.max(0, (rat.tired||0) - dt*tiredK);

  rat.leakCd = Math.max(0, (rat.leakCd||0) - dt);
}

/* 站在二楼露台边：屎直接掉到马路上（这是二楼唯一真正有用的地方） */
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
  for (const [a,b] of CITY.roadsY){
    const cand = laneY(a, 1);
    const d = Math.abs(cand - rat.y);
    if (d < bd){ bd = d; best = cand; }
  }
  return {
    x: clamp(rat.x + rnd(-10, 10), 60, W-60),
    y: (best || rat.y) + rnd(-9, 9)
  };
}


/* 车道上的屎单独记一层标识：车只认落在路上的 */
function markRoadPoop(p){
  if(p.onSupport){p.onRoad=false;return p;}
  if(rat.deck && Math.hypot(rat.x-p.x,rat.y-p.y)<TILE)p.deckY=rat.deck.y;
  if(rat.bayTunnel&&p.fromRat&&p.deckY==null)p.deckY=newBayRoads.grade(p.x/TILE,p.y/TILE);
  p.onRoad = !rat.deck?.roof && (p.floor === 0) && (p.deckY!=null || isRoadPoint(p.x, p.y));
  if(rat.siteY>.31 && Math.hypot(rat.x-p.x,rat.y-p.y)<TILE)p.deckY=rat.siteY;
  // 落在路上：给它一个初始打滑概率（越稀越滑）
  if (p.onRoad && p.slipChance === undefined && !p.debris){
    p.slipChance = initialCarSlipChance(p);
  }
  return p;
}

/* ---------- 屋子的脏乱度 ----------
   屎只增不减 → 地上越多，屋子越脏。
   脏到最后，猫会变得烦躁（更快、更警觉），主人也更容易醒。
   所以"一直拉"既在涨分，也在给自己加难度。
   --------------------------------------------------------- */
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

/* 括约肌夹不住：一小滴一小滴往外渗。量小、滑度低，但会越攒越多 */
function dribble(){
  const kind = pooType();
  const base = POO[kind];
  const lift=G.inBuilding&&CITYGAME.onCarFloor();
  const {x:bx,y:by}=lift?rat:rearPoint(rat.x,rat.y,rat.ang);

  // 太密就并到最近的那一滩上，别把地图刷爆
  let host = null,best=Infinity;
  const piles=lift ? CITYGAME.transitPiles() : G.poops;
  for (const p of piles){
    if (p.floor !== G.floor || p.debris || p.expired)continue;
    if (lift ? !p.lift : !samePoopSurface(p))continue;
    const d=dist(p.x,p.y,bx,by);
    if(d>=11 || p.deckY==null && !lineOfSight(bx,by,p.x,p.y))continue;
    const score=d+(p.trail?11:0);
    if(score<best){host=p;best=score;}
  }
  if (host){
    // 小滴只补一点湿度。用原口味的软上限，不缩小大摊或削减高滑度。
    host.r += clamp(POO[host.type].slip*1.5-host.r,0,.9);
    host.runny = Math.min(1, Math.max(host.runny||0, 0.55) + 0.06);
    if(host.flat){host.flat=false;host.slipChance=0;}
    if((host.grip??2)<6)host.grip=(host.grip??2)+1;
    host.smear = Math.min(1, (host.smear||0) + 0.05);
    const duration=host.slipLife||POO[host.type].life;
    host.life=Math.max(0,Math.min(duration,(host.life||0)+(host.rinsed||0))-duration*.18);
    host.rinsed=0;
    Stains.age(host,0);
    if(lift)Stains.park(host);
  } else {
    const drip = {
      x: bx, y: by, type: kind,
      r: base.slip*0.32, life: 0, runny: 0.85,
      seed: Math.random()*TAU, smear: 0, fresh: 1, floor: G.floor,
      washed: 0, grip: 1, hot: 1, leak: 1, drip: 1,
      dripAngle: rat.ang, moving: Math.hypot(rat.vx||0, rat.vy||0) > 35
    };
    placePile(drip,false,lift);
    // 同一位置的滴漏会并入旧污渍，只有新增一摊才需要另付清理费。
    if (G.pursuit) PURSUIT.record('drips');
  }
  G.drips = (G.drips||0) + 1;
  questTick('drip', 1);

  // 滴的量小，但确实在耗料
  rat.gut = Math.max(0, rat.gut - CFG.dripCost);
  burst(bx, by, 2, base.light, 45);
  if (Math.random() < 0.5) sfx.drip();
}

/* 括约肌太松，自己漏了一小坨：不花料，但会在地上留下痕迹、还会露声 */
function leakPoop(){
  const kind = pooType();
  const base = POO[kind];
  const leak = {
    x: rat.x + rnd(-6,6), y: rat.y + 8, type: kind,
    r: base.slip*0.55, life: 0, runny: 0.9,
    seed: Math.random()*TAU, smear: 0, fresh: 1, floor: G.floor,
    washed: 0, grip: 1, hot: 1, leak: 1
  };
  placePile(leak,false,false);
  if (G.pursuit) PURSUIT.record('drips');
  rat.slack = Math.max(0, rat.slack - 0.30);
  rat.stamina = Math.max(0, rat.stamina - 3);
  addText(rat.x, rat.y - 30, '漏了一点…', '#c9a86a', 12);
  burst(rat.x, rat.y + 8, 4, base.light, 70);
  sfx.poop(kind, 0.8);
  addNoise(1.2, rat.x, rat.y);
}

/* 猫踩中一坨屎：消耗滑度、往某个方向甩出去 */
// 站台、电梯和高架由各自的移动控制器接管滑行，黏糯口味多留住追猫一会儿。
function transitSlipTime(p){return POO[p.type]?.sticky?2.65:1.65;}
function startSlide(c, p, dir){
  Casebook.catSlip(c.state==='chase'&&c.hunt&&p.fromRat);
  Evidence.attach(c,p);
  Mischief.beginSlide(c,p);
  c.slipClaimUntil=G.t+1.5;
  const def = POO[p.type];
  const wet = p.washed ? 0.5 : 1;
  p.grip = Math.max(0, (p.grip === undefined ? 2 : p.grip) - 1);
  p.smear = clamp(p.smear + 0.25, 0, 1);
  p.cool = p.cool || {};
  p.cool[c.idx] = G.t + 3.5;

  // 额外耐踩次数不提高猫滑出去的速度。
  const strength=p.grip-(p.bonusGrip||0);
  const power = strength <= 0 ? 0.35 : (0.55 + strength*0.30);
  const speed = (300 + 240*power) * wet * (def.sticky?.41:1);

  c.slideT = (0.42 + power*0.30)*(G.evt?.slide || 1);
  if(p.fromRat)c.ratIncidentUntil=Math.max(c.ratIncidentUntil||0,G.t+c.slideT);
  G.evt?.onSlip?.(c);
  c.slideVX = Math.cos(dir)*speed;
  c.slideVY = Math.sin(dir)*speed;
  Antics.slipCat(c,p);
  c.slideHits = 0;
  c.slideGroups=new Set();
  if(p.trailGroup!=null)c.slideGroups.add(p.trailGroup);
  // 滑倒后的缓冲：屋子越脏，猫越"习惯"脚下，越难连续带倒
  c.slipCd = 1.1 + clamp(G.mess/100,0,1)*1.4;
  c.stun = Math.max(c.stun, c.slideT*.75+(def.sticky?.88:0));
  c.state = 'patrol'; c.path = []; c.pathT = 0;

  // 计分与特效
  G.slips++;
  const fee = bookIncident('catSlips',null,{source:p});
  G.chainBonus = 0;

  popText(p.x, p.y - 24, fee, p.grip <= 0 ? '#f2d59a' : '#a8e0c0', 20);
  sfx.slip();
  burst(p.x, p.y, 10, def.light, 200);
  ring(p.x, p.y, def.light, 5, 52, 0.34);

  // 命中反馈：顿帧 + 一闪 + 震
  G.hitStop = 0.022;
  G.flash = Math.max(G.flash, 0.06);
  G.shake = Math.max(G.shake, Math.min(0.9, 0.35 + power*0.30));
  G.shakeT = 0.09;

  if (def.chaos){
    c.spicy=!!p.fromRat;
    questTick('chaos');
    c.chaos = Math.max(c.chaos, p.type==='chilmilk'?2.35:1.6);
    addText(p.x, p.y-40, '辣椒上头!', '#ff7a4a', 16);
    sfx.chaos();
  }
  questTick('slip', 1);
  addNoise(4, p.x, p.y);
}

/* 滑行中的连锁：还在滑，又撞上一坨 */
function slideChain(c){
  for (let i=0;i<G.poops.length;i++){
    const p = G.poops[i];
    if (p.floor !== G.floor || p.debris || p.deckY!=null || p.grip<=0) continue;
    if (p.cool && p.cool[c.idx] > G.t) continue;
    if (c.slideHits >= 4) break;   // 一次滑行最多带倒 4 坨
    if (c.slideGroups?.has(p.trailGroup)||!Stains.contact(p,c,9))continue;
    if(p.trailGroup!=null)c.slideGroups?.add(p.trailGroup);

    // 命中：这一坨也被踩开，方向顺着当前速度继续偏一点
    const def = POO[p.type];
    p.grip = Math.max(0, (p.grip === undefined ? 2 : p.grip) - 1);
    p.smear = clamp(p.smear + 0.25, 0, 1);
    p.cool = p.cool || {};
    p.cool[c.idx] = G.t + 3.5;

    c.slideHits++;
    c.slideT = Math.max(c.slideT, 0.22);
    if(p.fromRat)c.ratIncidentUntil=Math.max(c.ratIncidentUntil||0,G.t+c.slideT);
    // 每撞一次加速一点，方向略偏
    const sp = Math.hypot(c.slideVX, c.slideVY) * 1.12;
    const a = Math.atan2(c.slideVY, c.slideVX) + rnd(-0.35, 0.35);
    c.slideVX = Math.cos(a)*sp;
    c.slideVY = Math.sin(a)*sp;

    G.chainBonus = (G.chainBonus || 0) + 1;
    // 这次滑倒已在 startSlide 入账，滑行中碰到别的污渍只延长滑行。
    const fee = '连滑 ×'+(c.slideHits+1);
    if (!G.pursuit) G.slips++;

    popText(p.x, p.y - 26, fee, '#ffe0a8', 20 + Math.min(10, G.chainBonus*2));
    ring(p.x, p.y, def.light, 6, 66 + G.chainBonus*12, 0.42);
    burst(p.x, p.y, 8 + G.chainBonus*3, def.light, 240);
    if (def.chaos){c.spicy=!!p.fromRat;c.chaos = Math.max(c.chaos, 1.5);questTick('chaos');}
    sfx.chain(Math.min(8, G.chainBonus + 2));
    G.hitStop = Math.max(G.hitStop || 0, 0.030);
    G.flash = Math.max(G.flash, 0.04 + Math.min(0.08, G.chainBonus*0.02));
    G.shake = Math.max(G.shake, Math.min(1.0, 0.45 + G.chainBonus*0.12));
    G.shakeT = 0.10;
    return true;
  }
  return false;
}

/* ---------- 管道 ---------- */
function updatePipe(dt){
  const p=G.pipe;
  if(!p)return;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  p.elapsed+=dt;
  const align=smooth(p.elapsed/p.align);
  const progress=smooth((p.elapsed-p.align)/1.26);
  p.open=Math.min(align,smooth((p.align+1.46-p.elapsed)/.2));
  rat.x=p.initialX+(p.x-p.initialX)*align;
  rat.y=p.initialY+(p.y-p.initialY)*align;
  rat.vx=rat.vy=0;
  p.height=FLOOR1_Y*(p.from+(p.to-p.from)*progress);
  if(progress>=1&&G.floor!==p.to)switchFloor(p.to);
  if(p.elapsed<p.align+1.46)return;
  G.inPipe=false;G.pipe=null;
  rat.inv=Math.max(rat.inv,.7);
  sfx.pipeOut();
}

// 支撑物坍塌时保留脚下的世界坐标，直到落在同一位置的地面。
function updateFall(dt){
  const f=G.fall;
  const y=CITYGAME.groundYAt(rat.x,rat.y)||0;
  const previous=f.height;
  f.speed=Math.min(23,f.speed+18*dt);
  f.height=Math.max(y,f.height-f.speed*dt);
  rat.vx=rat.vy=0;
  if(ROOFS3.land(rat.x/TILE,rat.y/TILE,previous,f.height))return;
  if(f.height>y)return;
  G.fall=null;
  C3.kick(.38,.16);
}
function ageStain(p,dt){
  followPileSupport(p);
  Stains.age(p,dt);
}
function updatePoops(dt){
  Stains.tick(dt);
  for(const p of G.poops)ageStain(p,dt);
}
function updateFX(dt){
  for (let i=G.parts.length-1;i>=0;i--){
    const p = G.parts[i];
    p.life -= dt;
    if (p.life <= 0){ G.parts.splice(i,1); continue; }
    p.vy += 360*dt; p.x += p.vx*dt; p.y += p.vy*dt;
    p.vx *= 0.96;
  }
  for (let i=G.texts.length-1;i>=0;i--){
    const t = G.texts[i];
    t.life -= dt; t.y -= 24*dt;
    if (t.life <= 0) G.texts.splice(i,1);
  }
  for (let i=G.rings.length-1;i>=0;i--){
    const r = G.rings[i];
    r.life -= dt;
    if (r.life <= 0) G.rings.splice(i,1);
  }
  G.shakeT = Math.max(0, (G.shakeT||0) - dt);
  if (G.shakeT === 0) G.shake = (G.shake||0)*0.72;
  G.flash = Math.max(0, (G.flash||0) - dt*2);
}
