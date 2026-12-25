const SLIP_DECAY = 0.62;
const SLIP_FLOOR = 0.03;

function initialCarSlipChance(p){
  const base = (G.pursuit ? 0.40 : 0.35) + (p.runny || 0) * 0.25 + (p.smear || 0) * 0.05;
  if (p.type === 'banana') return clamp(base + 0.15, 0.55, 0.85);
  return clamp(base, 0.40, 0.70);
}

// 车身可能同时跨过同一条喷迹上的多个点。按车辆和本局排便序号去重，
// 失效的旧迹也不能挡住车轮接触下一摊。
function canSkidOn(vehicle,p){
  if(p.debris||p.expired||p.flat||p.leak||p.grip<=0||p.carCool>G.t||p.slipChance<SLIP_FLOOR)return false;
  if(G.pursuit && !p.fromRat)return false;
  return !((G.pursuit||G).skidTrails?.get(vehicle)?.get(p.trailGroup)>G.t);
}

// 同一接触只掷一次打滑概率，未打滑时也消耗抓地层。
function rollVehicleSkid(c,p,vehicle){
  if(p.trailGroup!=null){
    const trails=(G.pursuit||G).skidTrails??=new WeakMap();
    let crossed=trails.get(vehicle);
    if(!crossed)trails.set(vehicle,crossed=new Map());
    for(const [id,until] of crossed)if(until<=G.t)crossed.delete(id);
    crossed.set(p.trailGroup,G.t+2);
  }
  p.carCool=G.t+.55;
  if (p.slipChance === undefined) p.slipChance=initialCarSlipChance(p);
  const volatile = isVolatileServiceCar(c) || isVolatileServiceCar(vehicle);
  const effectiveChance = volatile
    ? clamp(Math.max(p.slipChance * 2.35, 0.58 + (p.runny || 0) * 0.35), 0, 0.96)
    : p.slipChance;
  const roll = Math.random() < effectiveChance;
  p.slipChance *= SLIP_DECAY;
  p.grip = Math.max(0, (p.grip === undefined ? 2 : p.grip) - 1);
  p.smear = clamp((p.smear||0) + 0.18, 0, 1);
  p.worn = (p.worn || 0) + 1;
  return roll;
}

function steerSkid(c,duration,minAngle,maxAngle){
  c.turn=Math.random()<.5?-1:1;
  c.slipT=duration;
  c.slipAngle=c.turn*rnd(minAngle,maxAngle);
}
function speedSkid(c,speed,duration,minAngle,maxAngle,liability){
  steerSkid(c,duration,minAngle,maxAngle);
  c.impactSpeed=Math.max(c.impactSpeed||0,speed*TILE);
  c.ratIncidentUntil=G.t+duration+liability;
}

function flattenSkidStain(p){
  p.flat = true;
  p.slipChance = 0;
  p.grip = 0;
  p.r *= 0.66;
  p.smear = clamp((p.smear||0) + 0.32, 0, 1);
}
function skidOnStain(c,p){
  flattenSkidStain(p);
  const volatile = isVolatileServiceCar(c);
  const bananaBoost = p.type === 'banana' ? 2.4 : 1;
  steerSkid(c,CFG.car.slipTime*bananaBoost*(volatile?1.28:1),
    volatile?.72:.55,volatile?1.22:1.05);
  c.slipSpin = rnd(volatile ? -0.7 : -0.5, volatile ? 0.7 : 0.5) * (p.type === 'banana' ? 1.8 : 1);
  c.speed *= (volatile ? 1.22 : 1.15) * (p.type === 'banana' ? 1.35 : 1);
}

// 普通摆尾仅在起滑时决定失控与否。刹车失灵后不再倒计时回正，也不再交还车道控制。
function advanceRoadSkid(car,body,dt){
  if(!(body.slipT>0)){
    if(body.latOff){
      body.latOff*=Math.exp(-3.2*dt);
      if(Math.abs(body.latOff)<.02)body.latOff=0;
    }
    return;
  }
  if(body.spinout===undefined){
    const speed=car.speed;
    const volatile=car.type==='ambulance'||car.type==='fireTruck'||car.type==='fuelTruck';
    const chance=volatile||body.chiliSlip||speed>=8.5?.62:clamp(.24+(speed-3.5)*.055,.22,.52);
    body.spinout=!!(body.ratCrash||playerSkid(body))&&Math.random()<chance;
  }
  body.impactSpeed=Math.max(body.impactSpeed||0,car.speed*TILE);
  body.slipT=Math.max(body.brakeFailed?CFG.car.slipTime*.5:0,body.slipT-dt);
  body.skid=.77*body.turn*Math.sin(Math.PI*body.slipT/CFG.car.slipTime);
  if(!body.brakeFailed)car.speed*=Math.exp((body.spinout?-1.12:-1.55)*dt);
  const limit=body.spinout?(car.highway&&car.y>=1.8?2.2:3.2):.72;
  const lateral=Math.max(2,car.speed)*Math.sin(body.skid)*(body.spinout?.62:.20);
  body.latOff=clamp((body.latOff||0)+lateral*dt,-limit,limit);
  if(!body.slipT)body.spinout=undefined;
}
