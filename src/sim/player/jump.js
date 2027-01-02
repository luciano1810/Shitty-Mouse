// 车顶、家具、摊位共用脚下支撑。换层和离地必须一起清除支撑物与乘车状态。
function playerSupport(support=null){
  rat.slam=null;
  rat.onCar=!!support;
  rat.onPlatform=!!support?.platform;
  rat.ride=support?.moving?support:null;
  rat.carTopY=support?.top??0;
}

function jumpMotion({slam,canRatJump,queryCarSupport,inSewerPipe,takeoff,land,rumble,dropFloor}){
  const groundTolerance=.025;
  function tryJump(){
    if (rat.carFling||!canRatJump()) return false;
    if(slam.dive())return true;
    rat.jumpBuf = 0.14;
    return true;
  }

  function syncCarSupportAfterMove(){
    if (!canRatJump()){
      playerSupport();
      return;
    }
    const sup = queryCarSupport(rat.jumpY || 0, rat.jumpVy || 0);
    // 从叠箱或桌沿走向低一级的物体时保留下落过程。车顶仍跟随车身。
    const follow=rat.onCar&&(!rat.onPlatform||!sup?.platform);
    if (sup && (follow || (rat.jumpVy || 0) <= 0.6 && (rat.jumpY || 0) <= sup.top + 0.08)){
      if ((rat.jumpVy || 0) <= 0.15){
        const wasAir = !rat.onCar && (rat.jumpY || 0) > sup.top + 0.04;
        rat.jumpY = sup.top;
        rat.jumpVy = 0;
        rat.glideT = 0;
        rat.airPoops = 0;
        playerSupport(sup);
        if (wasAir){
          rat.landSquash = Math.max(rat.landSquash || 0, 0.45);
          burst(rat.x, rat.y, rat.hero === 'capybara' ? 10 : 5, '#d6c8b0', 100);
        }
      }
    } else if (rat.onCar){
      playerSupport();
    }
  }
  function updateJump(dt){
    if (!(dt > 0)) return;
    if (!canRatJump()){
      rat.jumpY = rat.jumpVy = rat.jumpBuf = rat.coyoteT = rat.glideT = rat.airPoops = 0;
      rat.landSquash = 0;
      playerSupport();
      return;
    }
    const preSup = queryCarSupport(rat.jumpY || 0, rat.jumpVy || 0);
    const floorY = preSup ? preSup.top : 0;
    const grounded = (rat.jumpY || 0) <= floorY + groundTolerance && !(rat.jumpVy > 0.05);
    if (grounded){
      rat.slam=null;
      if (preSup){
        rat.jumpY = preSup.top;
        rat.jumpVy = 0;
        playerSupport(preSup);
      } else if (rat.onCar){
        playerSupport();
      }
      rat.coyoteT = 0.10;
      rat.airPoops = 0;
    } else {
      rat.coyoteT = Math.max(0, (rat.coyoteT || 0) - dt);
      if (rat.onCar && ((rat.jumpY || 0) > floorY + 0.08 || (rat.jumpVy || 0) > 0.1)){
        playerSupport();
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
        playerSupport();
        rat.stamina = Math.max(0, rat.stamina - 6);
        // 起跳时顺势带一点小扑跃加速
        if (Math.hypot(rat.vx, rat.vy) > 20){
          rat.vx *= 1.12;
          rat.vy *= 1.12;
        }
        burst(rat.x, rat.y, 5, '#dfd4be', 95);
        slam.takeoff();
        takeoff();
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
      if (inSewerPipe()) ceil=.73-HERO3.active.body.height;
      else if (G.inBuilding || G.floor === 1){
        // The next gallery starts above its normal jump clearance during a fall.
        ceil = Math.max(2.45,prevJumpY);
      }
      else if (contactWorld.ready){
        const c = contactWorld.clearance(rat.x / TILE, rat.y / TILE);
        if (Number.isFinite(c)){
          const hBody = HERO3.active.body.height;
          ceil = Math.max(0.03, c - hBody - 0.02);
        }
      }
      if (rat.jumpY > ceil){
        rat.jumpY = ceil;
        if (rat.jumpVy > 0) rat.jumpVy = 0;
      }
      const postSup = rat.jumpVy <= 0.8 ? queryCarSupport(Math.max(prevJumpY, rat.jumpY), rat.jumpVy) : null;
      const landY = postSup ? postSup.top : 0;
      // 急坠进入接地容差就结算，否则下一帧会先清掉本次飞行。
      if (rat.jumpY <= landY + (rat.slam?.diving ? groundTolerance : 0)){
        if((G.inBuilding||G.floor)&&!postSup&&dropFloor())return;
        const impactV = -rat.jumpVy;
        rat.jumpY = landY;
        rat.jumpVy = 0;
        rat.glideT = 0;
        rat.airPoops = 0;
        const flight=rat.slam;
        playerSupport(postSup);
        rat.landSquash = clamp(impactV / 6.2, 0.32, 1.0);
        burst(rat.x, rat.y, rat.hero === 'capybara' ? 11 : 5, '#d6c8b0', 110);
        land(postSup);
        if(!postSup)slam.land(flight);
        if (rat.hero === 'capybara' && impactV > 3.6){
          G.shake = Math.max(G.shake || 0, 0.35);
          G.shakeT = Math.max(G.shakeT || 0, 0.09);
          rumble();
        }
      }
    }
    if (rat.landSquash > 0){
      rat.landSquash = Math.max(0, rat.landSquash - dt * 5.8);
    }
  }
  return {tryJump, syncCarSupportAfterMove, updateJump};
}
