/* =========================================================
   11. 主更新
   ========================================================= */
let lastHud = '';

/* =========================================================
   音频埋点（只发事件，不参与任何玩法判定）
   ---------------------------------------------------------
   · auEmit 双重保护：AU 尚未定义 / emit 抛错都静默吞掉
   · surfaceAt 只读地图格，不改 map.js 的任何既有函数
   ========================================================= */
let lastRainEmit = 0;

function auEmit(evt, data){
  try{
    if (typeof AU !== 'undefined' && AU && typeof AU.emit === 'function'){
      AU.emit(evt, data);
    }
  }catch(e){ /* 音频不可用时静默失败 */ }
}

/* 地块字符 → 契约里的 surface 词表（wood/tile/carpet/grass/asphalt/water） */
function surfaceAt(x, y, floor){
  const f = (floor === undefined) ? G.floor : floor;
  const m = (typeof MAP !== 'undefined') ? MAP[f] : null;
  const g = m && m.grid;
  if (!g) return 'asphalt';
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
  if (!G.inBuilding && (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS)) return 'asphalt';
  const ch = g[cy] ? g[cy][cx] : '#';
  switch (ch){
    case '.': case 'w': case 'b': case '*': case 'h2': case 'c2': return 'wood';
    case ',': case 'k2': case 'y': case 't': case 'c': case 'x': case 'pit': return 'tile';
    case 'r': case 'b2': return 'carpet';
    case 'z': case 'o': case 'g': return 'grass';
    case 'w2': return 'water';
    default: return 'asphalt';           // '=' 马路 / 'a' 巷道沥青
  }
}

function update(dt){
  const rawDt = dt;
  // 命中顿帧：重击瞬间干脆刹停（并同步暂停 Godot 物理与粒子），冲击感更强
  if (G.hitStop > 0){
    G.hitStop = Math.max(0, G.hitStop - dt);
    dt *= 0.04;
  }

  G.t += dt;

  /* 镜头在动，指针的屏幕位置对应的世界点每帧都在变。
     必须在移动之前刷新，否则老鼠追的是一个过期坐标。 */
  syncPointer();


  if (G.running && !G.over && !TIDE_RUNAWAY.fatal() && !TIDE_DISTRICT.fatal() && !TIDE_CAPSIZE.fatal()){
    G.livedTime += dt;
    if (G.pursuit) G.time = G.livedTime;
    else {
      G.time -= dt;
      if (G.time <= 0){ G.time = 0; gameOver(true); }
    }
  }

  if (weatherOwnsEvents()) WX.update(dt);
  updateEvents(dt);
  const event = G.evt;
  rat.cd = Math.max(0, rat.cd - rawDt*(event?.cooldown || 1));
  rat.inv = Math.max(0, rat.inv - dt);
  rat.dashT = Math.max(0, rat.dashT - dt);
  rat.dashCd = Math.max(0, rat.dashCd - rawDt*(event?.dash || 1));
  rat.hidden = Math.max(0, rat.hidden - dt);
  rat.slipT = Math.max(0, rat.slipT - dt);
  rat.dazed = Math.max(0, (rat.dazed||0) - dt);

  G.comboT = Math.max(0, G.comboT - dt);
  if (G.comboT === 0) G.combo = 0;
  G.chainT = Math.max(0, G.chainT - dt);
  if (G.chainT === 0) G.chain = 0;
  Casebook.update(dt);

  // 蓄力与存粮 / 体力
  updateGut(rawDt,event);
  if (!event?.cold || rat.still<.3) refill(CFG.staminaRegen*dt*(event?.stamina || 1));

  // 噪音衰减
  G.noise = Math.max(0, G.noise - CFG.noiseDecay*dt);
  G.tvT = Math.max(0, G.tvT - dt);
  G.washT = Math.max(0, G.washT - dt);
  G.quietT = Math.max(0, G.quietT - dt);
  G.lampBoost = Math.max(0, G.lampBoost - dt);

  /* 天气埋点：雨只在开/停的那一帧发一次 */
  if (G.evtRain !== lastRainEmit){
    lastRainEmit = G.evtRain;
    auEmit('weather', { rain: G.evtRain });
  }
  // 3D 在镜头和模型同步后再投影交互卡。俯视版仍在移动前处理鼠标。
  if (typeof G3 === 'undefined') updatePointer(dt);
  let aboard=typeof TIDE_ISLES!=='undefined' && TIDE_ISLES.tick(dt);
  const runaway=TIDE_RUNAWAY.active();
  if(rat.poopTrail && (runaway || G.inPipe || G.fall || aboard))stopSpray();
  if(runaway)TIDE_RUNAWAY.update(dt);
  else if(G.inPipe)updatePipe(dt);
  else if(G.fall)updateFall(dt);
  else if(!aboard||TIDE_FERRY.riding()&&!TIDE_CAPSIZE.active())moveRat(dt);
  // The step onto the ramp can change the active floor on this frame.
  if(TIDE_FERRY.riding())aboard=true;
  if(G.over)return;
  if(G.pursuit&&dt>0)PursuitRegions.sync(G.pursuit);
  const _bp=typeof Tide!=='undefined'&&Tide.benchMode;
  let _bt=_bp?performance.now():0;
  if (typeof CITYPLAY!=='undefined') CITYPLAY.update();
  if(_bp){const _n=performance.now();Tide.prof.add('u.cityplay',_n-_bt);_bt=_n;}

  /* 街面使用道路模拟，建筑使用本层的角色、物件和碰撞网格。 */
  const inDrain = typeof TideSewer!=='undefined' && TideSewer.active();
  const offStreet = inDrain || aboard || typeof BAYRAIL !== 'undefined' && BAYRAIL.active();
  const room = G.inBuilding && !G.inBuilding.riding &&
    typeof CITYPLAY!=='undefined' && CITYPLAY.inside();
  // 先结算主动冲撞，再计算行车伤害。建筑、桥面和车站各自查询这一层的物件。
  rat.smashCool = Math.max(0, (rat.smashCool||0) - dt);
  if(!runaway&&!inDrain&&!aboard&&!rat.deck?.roof&&!rat.stairway&&!G.inPipe&&!G.fall&&(!G.inBuilding || room))ratSmashCheck();
  if(runaway&&!G.inBuilding){
    updateCars(dt,true);
    updateNPCs(dt,true);
    if(TIDE_RUNAWAY.fatal())CX.update(dt);
  }else if (!offStreet && !rat.deck && !G.inBuilding){
    // 车流：任何时候都在跑，哪怕你还在屋里
    updateCars(dt);
  }else if(!G.inBuilding && (offStreet || rat.deck)){
    // 车窗外仍在通行，地面碰撞和拾取不应穿到另一层。
    updateCars(dt,true);
    updateNPCs(dt,true);
  }else if(G.inBuilding && typeof CITYPLAY!=='undefined' && CITYPLAY.tickOutdoor){
    // 室内透过窗户或破墙仍能看见室外，后台继续推进街面行人（不穿入室内碰撞/交互）。
    CITYPLAY.tickOutdoor(dt);
  }
  TideFire.tick(dt);
  if(_bp){const _n=performance.now();Tide.prof.add('u.cars_fire',_n-_bt);_bt=_n;}
  const walkable=!runaway && !offStreet && !G.fall && !rat.deck && !rat.stairway && (!G.inBuilding || room);
  if (G.pursuit){
    const transitCount=TRANSIT_CATS.update(dt);
    if (walkable) CITYCATS.update();
    else G.pursuit.nearCats=G.inBuilding?.riding || rat.stairway ? CITYGAME.transitCats().length : transitCount;
  }
  if(_bp){const _n=performance.now();Tide.prof.add('u.citycats',_n-_bt);_bt=_n;}
  if (walkable){
    ratHitNPCs();

    // 主人们：每家一个，都在自己的房子里
    /* 20× 地图：只更新玩家附近的 AI。远处住户/猫/NPC 保持原状，
       避免每帧对全城做 BFS 寻路。 */
    G._ownerTick = ((G._ownerTick || 0) + 1) & 1023;
    for (let oi = 0; oi < G.owners.length; oi++){
      const o = G.owners[oi];
      const odx = o.x - rat.x, ody = o.y - rat.y, od2 = odx * odx + ody * ody;
      if (od2 > (180 * TILE) * (180 * TILE)) continue;
      if (od2 > (42 * TILE) * (42 * TILE) && (o.state === 'sleep' || (o.state === 'routine' && !(o.heard > 0) && !(o.alert > 0)))){
        o._bgDt = (o._bgDt || 0) + dt;
        if ((oi + G._ownerTick) % 6 !== 0) continue;
        const odt = o._bgDt; o._bgDt = 0;
        updateOwner(odt, o);
      } else {
        const odt = dt + (o._bgDt || 0); o._bgDt = 0;
        updateOwner(odt, o);
      }
    }
    // HUD / 其他逻辑只关心"威胁最大的那个"
    G.owner = nearestThreatOwner();

    /* 全图亮度：有多少户醒着。每户自己的灯在 drawOwnerLamp 里画，
       这里只给地面/墙体一个整体的"这条街还亮着几盏灯"的感觉。 */
    let awake = 0, stir = 0;
    for (const o of G.owners){
      if (o.state !== 'sleep') awake++;
      else stir += clamp(o.heard || 0, 0, 1) * 0.25;
    }
    const wantGlow = clamp(awake * 0.28 + stir, 0, 1);
    G.lampGlow += (wantGlow - G.lampGlow) * Math.min(1, 2.2*dt);
    G.lampOn = awake > 0;

    if (G.wokeHouse){
      G.wokeHouse.t -= dt;
      if (G.wokeHouse.t <= 0) G.wokeHouse = null;
    }

    if(_bp){const _n=performance.now();Tide.prof.add('u.owners',_n-_bt);_bt=_n;}
    updateNPCs(dt);
    if(_bp){const _n=performance.now();Tide.prof.add('u.npcs',_n-_bt);_bt=_n;}

    for (const c of G.cats){
      if (Math.hypot(c.x - rat.x, c.y - rat.y) > (G.pursuit?36:180) * TILE) continue;
      updateCat(c, dt);
    }
    if(_bp){const _n=performance.now();Tide.prof.add('u.cats',_n-_bt);_bt=_n;}
    /* 火/爆炸/碎片/播报/灾难等级：必须放在所有 AI 之后，
       这样它在同一帧里写回的死亡、抛飞、焦黑不会被 AI 覆盖。 */
    if (typeof CX !== 'undefined' && CX && CX.update) CX.update(dt);
    if(G.pursuit)CITYCATS.finishMoves();
    checkCatch();
    if(_bp){const _n=performance.now();Tide.prof.add('u.cx_catch',_n-_bt);_bt=_n;}
  } else {
    G.owner = null;
  }

  if (G.pursuit){
    PURSUIT.update(dt,walkable&&(G.inBuilding||G.floor||!TIDE_SITE.sanctuary(rat.x/TILE,rat.y/TILE)));
    if(!aboard)TIDE_JET_HAZARD.update(dt);
    CITY_NEWS.update();
  }
  if(_bp){const _n=performance.now();Tide.prof.add('u.pursuit',_n-_bt);_bt=_n;}
  Response3.update(dt);
  if(_bp){const _n=performance.now();Tide.prof.add('u.response',_n-_bt);_bt=_n;}

  // 屏幕大字
  for (let i=G.pops.length-1;i>=0;i--){
    G.pops[i].life -= dt;
    if (G.pops[i].life <= 0) G.pops.splice(i,1);
  }

  // 猫的滑痕
  for (const c of G.cats){
    if (!c.slides) continue;
    for (let i=c.slides.length-1;i>=0;i--){
      c.slides[i].life -= dt;
      if (c.slides[i].life <= 0) c.slides.splice(i,1);
    }
  }

  // 冲刺残影
  if (rat.trail){
    if (rat.dashT > 0){
      rat.trail.push({ x:rat.x, y:rat.y, ang:rat.ang, life:0.26, max:0.26 });
      if (rat.trail.length > 14) rat.trail.shift();
    }
    for (let i=rat.trail.length-1;i>=0;i--){
      rat.trail[i].life -= dt;
      if (rat.trail[i].life <= 0) rat.trail.splice(i,1);
    }
  }

  updatePoops(dt);
  updateMess(dt);
  if (!runaway && !offStreet && !(G.inBuilding && G.inBuilding.riding)){
    updateFoods(dt);
    updateItems(dt);
  }
  updateFX(dt);
  updateCamera(dt);

  hud();
}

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
  let sup = (typeof CITYPLAY !== 'undefined' && CITYPLAY.carSupportAt)
    ? CITYPLAY.carSupportAt(x / TILE, y / TILE, ratBaseGroundY(), curY, vy, rat.rideCar)
    : null;
  const ecoSup = (typeof TideStreetEcology !== 'undefined' && TideStreetEcology.supportAt)
    ? TideStreetEcology.supportAt(x / TILE, y / TILE, ratBaseGroundY(), curY, vy)
    : null;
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
    else if (typeof CONTACT3 !== 'undefined' && CONTACT3.ready){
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
  const m = sprayInput(dt,moveInput(dt));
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
  if(typeof CONTACT3!=='undefined' && CONTACT3.ready)CONTACT3.remember(rat,stepPX,stepPY);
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
    typeof OLDSTAIRS3!=='undefined' && OLDSTAIRS3.move(dt,m);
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
  if (!sewerMove && !railMove && typeof CITYPLAY !== 'undefined' && CITYPLAY.underCar) CITYPLAY.underCar();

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
    auEmit('footstep', {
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

/* ---------- 猫 ---------- */
function updateCat(c, dt){
  if (typeof TideSewer !== 'undefined' && TideSewer.active()){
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
  if(G.pursuit)c.forcedStep=c.slideT>0 || c.stun>0 || c.chaos>0 && c.spicy;
  if (G.pursuit && !c.dead && !G.floor && !G.inBuilding){
    CONTACT3.remember(c,c.x,c.y);
    // 过街途中换了追击猫，已经冲到路上的那只仍会被来车撞到。
    if (CITYCATS.chasing(c) && chasingAcrossRoad(c) && catOnRoad(c))
      c.ratIncidentUntil=Math.max(c.ratIncidentUntil||0,Math.min(rat.roadPass.until,G.t+1.25));
  }
  // 猫平时不上马路（怕车），但追你的时候什么都不顾了
  if (!G.pursuit && onRoad(c.x, c.y) && c.state !== 'chase' && c.state !== 'lured'){
    const sp = nearestFreeSpot(c.x, c.y, c.floor);
    if (sp && !onRoad(sp.x, sp.y)){
      c.x += (sp.x - c.x) * Math.min(1, 6*dt);
      c.y += (sp.y - c.y) * Math.min(1, 6*dt);
    }
    c.path = [];
  }

  // 街区住猫退场后，本局不再补位。
  if (c.dead){
    c.deadT -= dt;
    if (!G.pursuit && c.deadT <= 0){
      const spot = c.cityHome || pick(MAP[0].free.filter(f => !isRoadCell(f.x, f.y)));
      c.dead = false;
      if (spot){ c.x = spot.x*TILE+TILE/2; c.y = spot.y*TILE+TILE/2; }
      unstick(c, 13);
      c.inv = 2.0; c.state = 'patrol'; c.path = [];
      c.stun = 0.6;
      addText(c.x, c.y - 26, '又爬起来了', '#c8b8a8', 11);
    }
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

  if(Antics.catStep(c,dt))return;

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
      Antics.hit(c,true);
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
      addNoise(3, c.x, c.y);
    }

    Antics.bowling(c,catStartX,catStartY);
    if(c.boxStill>G.t)return;
    Mischief.slideCat(c,catStartX,catStartY);
    // 滑行中继续撞屎 → 连锁
    if (slideChain(c)) { /* 已处理 */ }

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
      Antics.hit(c,true);
      if(c.glassAt===G.t)return;
      c.ang += Math.PI*rnd(0.6,1.0);
      c.chaos = Math.max(0, c.chaos - 0.4);
      G.chaos++;
      if (!G.pursuit) G.score += 40;
      addText(c.x, c.y-26, '撞墙', '#d9a15c', 12);
      burst(c.x, c.y, 6, '#cbb6a0', 110);
      addNoise(4, c.x, c.y);
    }
    return;
  }

  /* 流浪猫换地盘的计时每帧都走，不然它走完一条路之前不会改主意 */
  if (c.stray && c.state !== 'chase' && c.state !== 'lured'){
    c.wanderT = (c.wanderT || 0) - dt;
    if (c.wanderT <= 0) strayRoam(c, 0);
  }

  // 抓捕演出时保留扑抓姿势，别让猫把老鼠带走，也别让其他猫趁机围上来。
  if (G.pursuit && G3.catchState()){ c.vx=c.vy=0; return; }
  const d = dist(c.x, c.y, rat.x, rat.y);
  // 追击名额只决定谁能扑抓，转过街角后只搜索上次看到的位置。
  const canSee = G.pursuit
    ? Senses.cat(c,d,dt)
    : canCatSee(c, d);

  // 状态转移
  if (canSee && (!G.evt?.mist || lineOfSight(c.x,c.y,rat.x,rat.y)) && !G.inHole && rat.hidden <= 0 && rat.inv <= 0){
    if (c.state !== 'chase'){
      c.state = 'chase';
      c.alert = 1;
      c.huntLv = Math.min(3, (c.huntLv || 0) + 0.34);
      addText(c.x, c.y-30, '!', '#e8b06a', 15);
      sfx.warn();
    }
    c.lost = 3.4;
  } else if (c.state === 'chase'){
    c.lost = G.pursuit ? 0 : c.lost-dt;
    c.huntLv = Math.max(0, (c.huntLv || 0) - dt*0.22);
    if (c.lost <= 0){
      c.state = 'patrol'; c.path = []; c.pathT = 0;
    }
  }
  if (c.state === 'lured'){
    c.lureT -= dt;
    if (c.lureT <= 0){ c.state = 'patrol'; c.path = []; c.pathT = 0; }
  }

  // 目标
  const messSpd = 1 + G.mess/100 * 0.14;         // 屋子越脏，猫稍快一点
  let goalX = c.x, goalY = c.y, speed = c.def.patrol * messSpd;
  if(G.pursuit && c.state!=='patrol')c.returning=false;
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
  } else if(G.pursuit && c.visit){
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
  } else if(G.pursuit && CITYCATS.needsReturn(c)){
    // 跨街追逐结束后沿路走回自己的地盘，不能隔着池塘或围墙直扑原点。
    if(!c.returning || !c.path.length && c.pathT<=0){
      c.path=CITYCATS.homePath(c);
      c.pathT=1;c.returning=true;
    }
    if(c.path.length){goalX=c.path[0].x;goalY=c.path[0].y;}
  } else if (G.pursuit && d<2.5*TILE && (!c.hunt||rat.inv>0) && lineOfSight(c.x,c.y,rat.x,rat.y)){
    // 巡逻猫给老鼠让路，挣脱时也能从猫群中跑出去。
    c.returning=false;c.path.length=0;
    goalX+=c.x-rat.x; goalY+=c.y-rat.y;
  } else {
    if(c.returning){c.returning=false;c.path=[];}
    const pathDone = !c.path.length ||
      dist(c.x, c.y, c.path[c.path.length-1].x, c.path[c.path.length-1].y) < 30;

    if (pathDone){
      let goal = null;

      if (c.stray){
        /* 流浪猫：只认自己的新地盘，不跟着屎走 */
        strayRoam(c, dt);
        if (!c.path.length && c.home) goal = { x: c.home.x, y: c.home.y };
      } else {
        /* 家猫：只闻自己地盘里的屎 */
        const here = G.pursuit?[]:G.poops.filter(p => p.floor === G.floor && p.deckY==null &&
          (!c.home || dist(p.x, p.y, c.home.x, c.home.y) < c.roamR));
        if (here.length && Math.random() < 0.6){
          const p = pick(here);
          goal = { x: p.x + rnd(-40,40), y: p.y + rnd(-40,40) };
        } else {
          const cands = c.patrol || MAP[G.floor].free.filter(f => {
            const x = f.x*TILE+TILE/2, y = f.y*TILE+TILE/2;
            return !c.home || dist(x, y, c.home.x, c.home.y) <= c.roamR;
          });
          const spot = cands.length ? pick(cands) : pick(MAP[G.floor].free);
          if (spot) goal = { x: spot.x*TILE+TILE/2, y: spot.y*TILE+TILE/2 };
        }
      }

      if (goal){
        if (!G.pursuit) c.path = findPath(c.x,c.y,goal.x,goal.y,G.floor,true) || [];
        else if (CITYCATS.direct(c,goal.x,goal.y,true)) c.path=[goal];
        else c.path=[];
      }
      c.pathT = 0;
    }

    if (c.path.length){ const p = c.path[0]; goalX = p.x; goalY = p.y; }
  }

  // 追击时每 0.4 秒重算一次路径
  c.pathT = (c.pathT||0) - dt;
  if (c.state === 'chase' && c.pathT <= 0){
    c.pathT = 0.45;
    // 追你的时候不躲车：这样你才能把猫骗上马路
    c.path = G.pursuit ? CITYCATS.route(c) : findPath(c.x, c.y, rat.x, rat.y, G.floor) || [];
    c.pathIdx = 0;
  }

  // 沿路径走，格子中心之间直线
  let dirX = goalX - c.x, dirY = goalY - c.y;
  if (c.state === 'chase'){
    if (G.pursuit ? CITYCATS.direct(c,rat.x,rat.y) : lineOfSight(c.x,c.y,rat.x,rat.y)){
      dirX = rat.x - c.x; dirY = rat.y - c.y;
    } else if (c.path.length){
      const p = c.path[0];
      dirX = p.x - c.x; dirY = p.y - c.y;
      if (Math.hypot(dirX,dirY) < 12) c.path.shift();
    } else if(G.pursuit)dirX=dirY=0;
  } else if (c.path.length){
    const p = c.path[0];
    dirX = p.x - c.x; dirY = p.y - c.y;
    if (Math.hypot(dirX,dirY) < 12) c.path.shift();
  }

  const n = Math.hypot(dirX,dirY)||1;
  let tvx = dirX/n*speed, tvy = dirY/n*speed;
  // 猫主动绕开明火；巡逻状态下也会避开脚前的污迹（追击/被引诱时保留踩滑玩法）。
  let catFireAvoid = false;
  if (G.fires && G.fires.length){
    let frx = 0, fry = 0, fhits = 0;
    for (const f of G.fires){
      if (f.sceneryOnly || f.floor !== c.floor || (typeof TideFire !== 'undefined' && !TideFire.local(f))) continue;
      const fr = 105 + (f.r || 18);
      const fdx = c.x - f.x, fdy = c.y - f.y, fd = Math.hypot(fdx, fdy);
      if (fd >= fr) continue;
      const w = 1 / Math.max(16, fd);
      frx += (fd > 1 ? fdx/fd : -Math.cos(c.ang)) * w;
      fry += (fd > 1 ? fdy/fd : -Math.sin(c.ang)) * w;
      fhits++;
    }
    if (fhits){
      catFireAvoid = true;
      c.avoidingFire = true;
      const fl = Math.hypot(frx, fry) || 1;
      const fsp = c.def.speed * 1.35;
      tvx = frx / fl * fsp; tvy = fry / fl * fsp;
      c.path = [];
      if ((c._fireHissCd || 0) < G.t){
        c._fireHissCd = G.t + 5;
        addText(c.x, c.y - 26, '哈——！', '#ffaa7a', 12);
      }
    }
  }
  if (!catFireAvoid) c.avoidingFire = false;
  if (!catFireAvoid && c.state === 'patrol' && G.poops && G.poops.length){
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
  if (G.pursuit){
    for (const v of G.cats){
      if (v===c || v.dead) continue;
      const dx=c.x-v.x, dy=c.y-v.y, gap2=dx*dx+dy*dy;
      if (!gap2 || gap2>=30*30) continue;
      const k=speed*(1/Math.sqrt(gap2)-1/30);
      tvx+=dx*k; tvy+=dy*k;
    }
  }
  Antics.turn(c,tvx,tvy);
  c.vx += (tvx-c.vx)*Math.min(1, 6*dt);
  c.vy += (tvy-c.vy)*Math.min(1, 6*dt);
  c.x += c.vx*dt; c.y += c.vy*dt;

  const bx = c.x, by = c.y;
  resolveTile(c, 15, catStartX, catStartY);
  if (Math.hypot(c.x-bx, c.y-by) > 1.2){
    if((c.state==='chase'||c.state==='search'||c.state==='lured')&&
       Math.hypot(c.vx,c.vy)>98&&!(G.t<c.bumpAfter)){
      Antics.hit(c,true);c.bumpAfter=G.t+1.7;
      if(c.glassAt===G.t)return;
    }
    c.stuck += dt;
    if (c.stuck > 0.7){ c.path = []; c.stuck = 0; }
  } else c.stuck = 0;

  if (Math.hypot(c.vx,c.vy) > 14) c.ang = Math.atan2(c.vy, c.vx);

  if (!G.pursuit && unstick(c, 13)){ c.path = []; }

  // 踩屎 → 滑出去。滑行途中撞到别的屎会接着滑，形成连锁
  if (c.slideT <= 0){
    for (let i=0;i<G.poops.length;i++){
      const p = G.poops[i];
      if (p.floor !== G.floor || p.debris || p.deckY!=null || p.grip<=0) continue;
      if (c.slipCd > 0) break;                  // 猫刚滑过，短时间内不会再被同一类东西带倒
      if (p.cool && p.cool[c.idx] > G.t) continue;

      if (Stains.contact(p,c,9)){
        // 顺着猫当前的移动方向甩出去（不是从屎心往外弹），才会一路撞下去
        const sp = Math.hypot(c.vx, c.vy);
        const dir = sp > 30 ? Math.atan2(c.vy, c.vx) : c.ang;
        startSlide(c, p, dir);
        break;
      }
    }
  }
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
  const gain = Math.round((10 + G.combo*1.4) * power);
  const fee = bookIncident('catSlips',gain,null,{source:p});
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
    const bonus = Math.round(9 * G.chainBonus * (1 + G.chainBonus*0.22));
    // 这次滑倒已在 startSlide 入账，滑行中碰到别的污渍只延长滑行。
    const fee = G.pursuit ? '连滑 ×'+(c.slideHits+1) : bookIncident('catSlips',bonus);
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

/* 猫能不能发现老鼠
   ---------------------------------------------------------
   以前几乎发现不了，原因是三条叠在一起：
     · 视线全部要求 lineOfSight：老鼠一躲家具后面就永远安全
     · 视野只有正前方一个扇形（fov 约 0.9-1.2 rad）
     · 老鼠停着不动还会再打 0.75 折
   结果是猫在屋里瞎逛，玩家完全感觉不到威胁。

   现在改成：
     · 嗅觉：距离内绕开视线检查（猫是靠气味找老鼠的）
     · 听觉：老鼠在跑、在拉、在拆东西，会主动把猫引过去
     · 视觉：扇形放宽，追逐中接近全向
     · 猫也会"记仇"：被你耍过一次之后，下次更机警
   --------------------------------------------------------- */
function canCatSee(c, d){
  if (G.inHole) return false;

  const seeingLight = G.lampGlow > 0.35 || G.tvT > 0 || G.lampBoost > 0 || G.evtMoon > 0;
  const messK = 1 + G.mess/100 * 0.26;           // 屋子越脏，猫越兴奋
  const huntK = 1 + (c.huntLv || 0) * 0.18;      // 被耍过就更警觉

  /* ---- 1) 嗅觉：这是主路径 ---- */
  const smell = c.def.sight * 0.86 * messK * huntK
              * (rat.hidden > 0 ? 0.30 : 1)
              * (c.state === 'chase' ? 1.3 : 1);
  if (d < smell) return true;
  // 贴到跟前了，不看朝向也知道
  if (d < 78) return true;

  /* ---- 2) 听觉：跑动 / 拉屎 / 拆家都会暴露位置 ---- */
  const noiseR = 150 + G.noise * 3.8;
  const moving = Math.hypot(rat.vx, rat.vy) > 70 || rat.charging || rat.dashT > 0;
  if (moving && d < noiseR * huntK) return true;
  // 站着不动也有呼吸和心跳：快了能听见，但它得在你附近
  if (!moving && d < 130 + (c.huntLv||0)*40) return true;

  /* ---- 3) 视觉：扇形放宽，追逐时接近全向 ---- */
  const sight = (seeingLight ? c.def.sight*1.55 : c.def.sight)
              * messK * huntK
              * (rat.hidden > 0 ? 0.3 : 1)
              * (G.evtQuiet ? 0.9 : 1)
              * (rat.still > 1.2 && !seeingLight ? 0.8 : 1);
  if (d > sight) return false;
  if (!lineOfSight(c.x,c.y,rat.x,rat.y)) return false;

  const angTo = Math.atan2(rat.y-c.y, rat.x-c.x);
  let da = Math.abs(((angTo - c.ang + Math.PI) % TAU) - Math.PI);
  if (c.state === 'chase') da = Math.min(da, 0.45);
  return da < c.def.fov * 1.35;
}

function checkCatch(){
  if (G.over || G.inHole || G.inPipe || rat.inv > 0 || rat.hidden > 0 || rat.rideCar || (rat.jumpY || 0) > 0.48 || G.pursuit && rat.dashT>0) return;
  const ratY = rat.siteY ?? (typeof CITYGAME !== 'undefined' && CITYGAME.groundYAt ? (CITYGAME.groundYAt(rat.x, rat.y) || 0) : 0);
  for (const c of G.cats){
    if (c.floor !== G.floor) continue;
    if (G.pursuit ? !CITYCATS.chasing(c) : c.dead || c.onFire || c.stun>0 || c.slideT>0 || c.chaos>0) continue;
    const catY = c.deckY ?? (typeof CITYGAME !== 'undefined' && CITYGAME.groundYAt ? (CITYGAME.groundYAt(c.x, c.y) || 0) : 0);
    if (Math.abs(ratY + (rat.jumpY || 0) - catY) > 0.65) continue;
    const reach=typeof HERO3==='undefined'?19:HERO3.catchRange(c,19);
    if (dist(c.x, c.y, rat.x, rat.y) < reach && lineOfSight(c.x,c.y,rat.x,rat.y)){
      caught(c);
      return;
    }
  }
}

function caught(c){
  if (G.pursuit) return G3.catchCat(c);
  G.lives--;
  G.combo = 0; G.comboT = 0;
  rat.inv = 2.2;
  G.flash = 0.14;
  G.shake = 0.8; G.shakeT = 0.12;
  sfx.caught();
  addText(rat.x, rat.y-30, '被抓住了', '#e0876a', 14);

  c.stun = 1.4;
  c.state = 'patrol'; c.path = []; c.pathT = 0;

  rat.vx = rat.vy = 0;

  hud();
  if (G.lives <= 0) gameOver(false, 'cat');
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

/* ---------- 食物 / 屎 ---------- */
function updateFoods(dt){
  for (let i=G.foods.length-1;i>=0;i--){
    const f = G.foods[i];
    f.born += dt;
    f.pop = Math.min(1, f.pop + dt*5);
    if (f.floor !== G.floor) continue;
    if (!G.inHole && !G.inPipe && !G.fall && dist(f.x, f.y, rat.x, rat.y) < 18 && !G.over){
      eat(f, i);
    }
  }
  // 容器：搜索有进度，翻完才掉一份；不翻就没有
  for (const s of SOURCES){
    if (G.inBuilding && (s.buildingId!==G.inBuilding.id || s.level!==G.inBuilding.level)) continue;
    if (!s.open && !s.searching && s.key!=='sewer') continue;
    if (s.obj?.broken){ s.searching=0; continue; }
    if (s.searching > 0){
      s.searching -= dt*(G.evt?.search || 1);
      if (s.searching <= 0) finishSearch(s);
    } else {
      // 合上
      s.open = (s.key === 'sewer') ? 1 : Math.max(0, s.open - dt*2.2);
    }
  }
}

function eat(f, idx, foods=G.foods){
  // 吃东西只是"备料"，不给分 —— 分只能靠拉
  eatIngredient(f.type,CFG.eatGain);
  addText(f.x, f.y-16, FOOD[f.type].name + ' 下肚', FOOD[f.type].dark, 12);
  ring(f.x, f.y, FOOD[f.type].hex, 3, 22, 0.3);
  G.noise = Math.min(CFG.noiseMax, G.noise + 2.5);
  Senses.noise(f.x,f.y,2.5);
  sfx.eat();
  foods.splice(idx, 1);
  hud();
}

function ageStain(p,dt){
  followPileSupport(p);
  Stains.age(p,dt);
}
function updatePoops(dt){
  Stains.tick(dt);
  for(const p of G.poops)ageStain(p,dt);
}

function updateItems(dt){
  for (const it of G.items){
    it.cd = Math.max(0, it.cd - dt*(G.evt?.itemRate || 1));
    if (it.flash > 0) it.flash -= dt*2.2;
    if (it.state && it.id !== 'box' && it.id !== 'box2') it.state = 0;
  }
  // 触发提示
  G.nearItem = nearestItem();
  G.nearStair = nearestStair();
  G.nearPipe = nearestPipe();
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
  for (let i=clicks.length-1;i>=0;i--){
    clicks[i].life -= dt;
    if (clicks[i].life <= 0) clicks.splice(i,1);
  }
  G.shakeT = Math.max(0, (G.shakeT||0) - dt);
  if (G.shakeT === 0) G.shake = (G.shake||0)*0.72;
  G.flash = Math.max(0, (G.flash||0) - dt*2);
}

function updateCamera(dt){
  /* =========================================================
     镜头：高速跟随 + 极小死区
     ---------------------------------------------------------
     两个极端都不行，实测过：
       · 完全居中锁定 → 老鼠在屏幕上永远不动，指针相对它的偏移
         恒定，老鼠会一直朝一个方向跑却到不了（卡在 112px）
       · 大死区（屏幕 60%）→ 老鼠能跑到指针下面，但会跑到屏幕
         偏上/偏下的位置，视野偏得厉害，感觉镜头"迟钝"

     折中：给一个很小的死区（屏幕 8%），老鼠基本在中间活动，
     只有快要偏离中心时镜头才推一下。镜头速度设得足够快，
     所以不会有追不上的迟滞感。
     ========================================================= */
  const vw = VW/cam.zoom, vh = VH/cam.zoom;

  /* 期望位置：老鼠居中，略偏下（上方要多看一点墙） */
  const wantX = rat.x - vw*0.5;
  const wantY = rat.y - vh*0.58;

  /* 死区取屏幕 18%：老鼠在中间 64% 的宽度内自由活动，
     超出才拉回。实测这个值下：
       · 停下时老鼠稳定停在指针旁 15px，不会永远追不上
       · 老鼠离屏幕中心最多约 130px，看起来仍然"在中间"
     死区不能小于老鼠半径对应的屏幕尺寸，否则镜头每帧都被推、
     反而形成追逐循环（3% 时实测停在 79px 追不上）。 */
  const sx = (rat.x - cam.x) * cam.zoom;
  const sy = (rat.y - cam.y) * cam.zoom;
  const mx = VW * 0.18, myTop = VH * 0.14, myBot = VH * 0.12;

  let tx = cam.x, ty = cam.y;
  const cx = VW * 0.5, cy = VH * 0.58;
  if (sx > cx + mx)      tx = cam.x + (sx - (cx + mx)) / cam.zoom;
  else if (sx < cx - mx) tx = cam.x - ((cx - mx) - sx) / cam.zoom;
  if (sy > cy + myBot)   ty = cam.y + (sy - (cy + myBot)) / cam.zoom;
  else if (sy < cy - myTop) ty = cam.y - ((cy - myTop) - sy) / cam.zoom;

  /* 跟随速度足够快：满速老鼠 380px/s，镜头 2600px/s 意味着
     最多 0.15 秒就能追上，肉眼看是"贴着走"。 */
  const follow = 2600 * dt;
  const dx = tx - cam.x, dy = ty - cam.y;
  const d = Math.hypot(dx, dy);
  if (d <= follow || d < 0.5){
    cam.x = tx; cam.y = ty;
  } else {
    cam.x += dx/d*follow;
    cam.y += dy/d*follow;
  }
  clampCam();
}

