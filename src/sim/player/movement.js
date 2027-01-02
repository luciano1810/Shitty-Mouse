// 只在真正开始冲刺时扣体力、记录来源。键盘持续奔跑复用同一次起步。
function beginDash(direction,input,record){
  if (rat.bite?.n || rat.bite?.door || rat.bitePending?.door || rat.carFling || rat.slam?.diving || rat.spray || rat.dashCd > 0 || rat.dashT > 0) return;
  const dashCost=G.evt?.freeDash ? 0 : CFG.dashCost;
  if (rat.stamina < dashCost) return;
  let dx = 0, dy = 0;
  const m = direction || input(.016);
  if (m.x || m.y){ dx = m.x; dy = m.y; }
  else { dx = Math.cos(rat.ang); dy = Math.sin(rat.ang); }
  const n = Math.hypot(dx,dy)||1;
  rat.dashT = CFG.dashDur*(G.evt?.dashLength || 1); rat.dashCd = CFG.dashCd;
  rat.stamina -= dashCost;
  record();
  G.evt?.onDash?.();
  rat.dashVx = dx/n*CFG.dashSpeed;
  rat.dashVy = dy/n*CFG.dashSpeed;
  return true;
}

function pushMouse(angle,distance){
  if(G.inHole||G.fall||rat.stairway||G.inBuilding?.riding)return;
  rat.pushed={x:Math.cos(angle),y:Math.sin(angle),distance,time:.18};
}

function playerVelocity(m,dt,tryDash){
  const {x:dx,y:dy}=m;
  // 按住 Shift 配合 WASD 持续奔跑。起跑时保留一次短冲的撞击和闪避，
  // 持续奔跑不重复发动，也不会在松开方向键后继续往前冲。
  const sprinting = !!(m.run && (dx || dy));
  if(rat.slam?.diving){
    rat.vx=rat.vy=0;
    return;
  }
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
    const dragK=rat.bite?1/(1+.37*rat.bite.mass):1;
    const sp = dragK*windK*(sprinting ? CFG.runSpeed*(G.evt?.run || 1) : CFG.ratSpeed) * chargeK * slipK * tiredK * dazedK * (m.analog ?? 1);
    const n = Math.hypot(dx,dy);
    let tvx = n ? dx/n*sp : 0;
    let tvy = n ? dy/n*sp : 0;
    if(rat.bite?.n){
      const b=rat.bite,rx=rat.x-b.n.x,ry=rat.y-b.n.y,d=Math.hypot(rx,ry)||1;
      const extension=d/TILE-HERO3.active.body.front;
      const away=(tvx*rx+tvy*ry)/d;
      const limit=clamp(((b.down?.82:.37)-extension)*TILE/Math.max(dt,.001),0,sp);
      const radial=clamp(away,Math.min(0,(.05-extension)*TILE/Math.max(dt,.001)),limit);
      tvx+=(radial-away)*rx/d;tvy+=(radial-away)*ry/d;
    }
    // 以像素/秒²逼近目标速度。停下或反向时使用较大的减速度。
    const ACC = 4200, DEC = 5200;
    const dvx = tvx - rat.vx, dvy = tvy - rat.vy;
    const dv = Math.hypot(dvx, dvy);

    if (dv > 0.01){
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
}

// 速度只在 playerVelocity 里计算。小步跨过接缝后，在新地面继续走完本帧剩余的距离。
function walkSurface(dx,dz,step){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.042));
  for(let i=0;i<n;i++)if(step(dx/n,dz/n)===false)break;
  return true;
}

function playerFootsteps(dt,dx,dy,stepPX,stepPY,onStreet,onFerry,step){
  const sp=Math.hypot(rat.vx,rat.vy);
  const grip=G.weather.grip??1;
  if (grip < 0.82 && sp > 150 && rat.slipT <= 0 && !G.inHole &&
      Math.random() < dt * (1 - grip) * 1.25){
    rat.slipT = 0.12 + (1 - grip) * 0.18;
  }
  // 被墙挡住时没有实际位移，冲刺也不额外叠加脚步声。
  rat.stepT = Math.max(0, rat.stepT - dt);
  const stepMoved = Math.hypot(rat.x - stepPX, rat.y - stepPY);
  if(onStreet && !G.inBuilding && G.floor===0 && stepMoved>.5 &&
      !rat.deck?.roof && (dx || dy || rat.dashT>0) && (rat.deck || isRoadPoint(rat.x,rat.y))){
    rat.roadPass={x:rat.x,y:rat.y,deck:rat.deck?.h,until:G.t+(G.pursuit?3:2.5)};
  }
  if (rat.stepT <= 0 && stepMoved > 0.5 && sp > 26 && rat.dashT <= 0){
    rat.stepT = clamp(46 / Math.max(60, sp), 0.105, 0.34);
    step(sp,onFerry);
  }

  if(rat.bite?.n)rat.ang=Math.atan2(rat.bite.n.y-rat.y,rat.bite.n.x-rat.x);
  else if (!rat.bite?.door && sp > 18) rat.ang = Math.atan2(rat.vy, rat.vx);
  rat.bob += dt*(7 + sp*0.045);
  return sp;
}

function checkPlayerSlip(contact,samePoopSurface){
  if (!rat.spray && rat.slipT <= 0 && !(G.pursuit?.escapeUntil>G.t)){
    for (const p of G.poops){
      if (p.debris || p.grip<=0 || p.floor !== G.floor || !samePoopSurface(p)) continue;
      if (p.trailGroup===G.total && p.life<.32)continue;
      if (contact(p,rat,0,p.deckY==null)){
        rat.slipT = 0.16 + p.runny*0.12;
        break;
      }
    }
  }
}
