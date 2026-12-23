// CL3 负责行车。这里保留任务车辆、交通参与者、打滑和事故的共享规则。
/* 方向：0=东 1=南 2=西 3=北 */
const DIRV = [[1,0],[0,1],[-1,0],[0,-1]];

/* 3D 中 3 格和 5 格宽的路都将两向车流分配到各自的半幅。
   路网从正 X 朝东、正 Y 朝南，和曲线路网一样靠右通行。 */
function gridLaneCenter(bands,start,positive){
  const band=bands.find(b=>b[0]===start);
  const width=band?band[1]-band[0]+1:3;
  return (start+width*(positive?.75:.25))*TILE;
}
function laneY(ry0, dir){
  return gridLaneCenter(CITY.roadsY,ry0,dir>0);
}
function laneX(rx0, dir){
  return gridLaneCenter(CITY.roadsX,rx0,dir<0);
}

/* 补车点是否在镜头画面里。是的话换一条路，
   避免车在玩家眼前“凭空出现”。 */
function carSpawnVisible(x, y){
  if(CL3.inView(x/TILE,y/TILE))return true;
  if (!C3.camera) return false;
  const cam = C3.camera;
  const fx = -Math.sin(C3.yaw), fz = -Math.cos(C3.yaw);
  const dx = w3x(x) - cam.position.x, dz = w3z(y) - cam.position.z;
  if (dx * fx + dz * fz < 1) return false;
  const sp = C3.screenOf(x, y, 0.6);
  if (!sp) return false;
  return sp.x > 40 && sp.x < window.innerWidth - 40 &&
         sp.y > 20 && sp.y < window.innerHeight - 20;
}

/* 车道方向上的前向单位向量 */
function carFwd(c){
  return DIRV[c.dir];
}

// 只认玩家刚走过的这段路。自动追击、随机引猫和桥下的活动不构成干预。
function chasingAcrossRoad(a){
  const pass=rat.roadPass;
  return !!(a.state==='chase' && pass && pass.until>G.t &&
    pass.deck===a.deck && Math.hypot(a.x-pass.x,a.y-pass.y)<(G.pursuit?7:6)*TILE);
}
function trafficRisk(a){
  if(a.ratIncidentUntil>G.t || chasingAcrossRoad(a))return true;
  return !G.pursuit && (a.slideT>0 || a.state==='slip' || a.state==='lured');
}
function playerSkid(c){
  return c && (c.ratIncidentUntil>G.t || c.slipT>0 && (!G.pursuit || c.ratIncidentUntil>0));
}
function trafficImpact(car,a){
  if(G.pursuit && a.hunt && G3.catchState())return false;
  return !car.crashed && !car.launched && car.speed>10 && !a.dead && !a.launched &&
    (playerSkid(car) || trafficRisk(a));
}

// 只收集已进入道路或已迈步过街的角色。在路旁等车的人不能把整条街拦停。
// 直街与曲线路网共用像素坐标，路面高度则沿用场景的米制标高。
let _roadUsersCache = [], _roadUsersTick = -99;
function roadUsers(){
  if(G.inBuilding){ _roadUsersCache.length = 0; return _roadUsersCache; }
  const tick = (typeof G._npcTick === 'number' ? G._npcTick : 0);
  if (tick === _roadUsersTick) return _roadUsersCache;
  if (_roadUsersTick >= 0 && ((tick - _roadUsersTick) & 1023) < 3) return _roadUsersCache;
  _roadUsersTick = tick;
  const list = _roadUsersCache;
  list.length = 0;
  const rx = rat.x, ry = rat.y, maxD2 = (145 * TILE) * (145 * TILE);
  function add(group,radius){
    if(!group)return;
    for(let i=0;i<group.length;i++){
      const a=group[i];
      if(a.floor>0 || a.rail || a.dead || a.launched || a.state==='sleep' || trafficRisk(a))continue;
      const dx=a.x-rx,dy=a.y-ry;
      if(dx*dx+dy*dy>maxD2)continue;
      const crossing=a.state==='cross' && a.crossDir?.committed;
      const vx=a.vx||0,vy=a.vy||0;
      if(!crossing && !isRoadPoint(a.x,a.y) && !isRoadPoint(a.x+vx*.32,a.y+vy*.32))continue;
      const height=a.deckY ?? (typeof CITY3D!=='undefined' && CITY3D.walkHeightAt?.(a.x/TILE,a.y/TILE) || 0);
      list.push({x:a.x,y:a.y,vx,vy,radius,height});
    }
  }
  add(G.npcs,12);add(G.cats,17);add(G.owners,13);
  if(typeof PATROL3!=='undefined' && PATROL3.policeList)add(PATROL3.policeList(),12);
  if(G.pursuit?.units?.length){
    for(const u of G.pursuit.units){
      if(!u || u.dead || u.launched || u.altitude || (u.floor||0)>0)continue;
      const dx=u.x-rx,dy=u.y-ry;
      if(dx*dx+dy*dy>maxD2)continue;
      const height=u.deckY ?? (typeof CITY3D!=='undefined' && CITY3D.walkHeightAt?.(u.x/TILE,u.y/TILE) || 0);
      if(u.role==='tank'){
        const ca=Math.cos(u.ang||0),sa=Math.sin(u.ang||0);
        const vx=u.vx||0,vy=u.vy||0;
        list.push({x:u.x+ca*1.2*TILE,y:u.y+sa*1.2*TILE,vx,vy,radius:1.7*TILE,height});
        list.push({x:u.x-ca*1.2*TILE,y:u.y-sa*1.2*TILE,vx,vy,radius:1.7*TILE,height});
        continue;
      }
      const vx=u.vx||0,vy=u.vy||0;
      if(!isRoadPoint(u.x,u.y) && !isRoadPoint(u.x+vx*.32,u.y+vy*.32))continue;
      list.push({x:u.x,y:u.y,vx,vy,radius:u.role==='dog'?15:13,height});
    }
  }
  Response3.blocks(list);
  Encounters.blocks(list);
  return list;
}

// 在车身局部坐标里预测行人能否进入车头前方，返回到达让行位置前的净距离。
function trafficGap(users,x,y,height,fx,fy,length,width,speed){
  let gap=Infinity;
  const reach=Math.max(3*TILE,speed*1.45)+length*.5;
  for(const a of users){
    if(Math.abs(a.height-height)>.48)continue;
    const dx=a.x-x,dy=a.y-y,front=dx*fx+dy*fy;
    if(front<0 || front>reach)continue;
    const side=dx*fy-dy*fx;
    const clear=front-length*.5-a.radius;
    const t=clamp(clear/Math.max(speed,1.5*TILE)+.18,.18,1.3);
    const futureSide=side+(a.vx*fy-a.vy*fx)*t;
    const half=width*.5+a.radius+3;
    if(side>half && futureSide>half || side< -half && futureSide< -half)continue;
    const approaching=Math.min(0,a.vx*fx+a.vy*fy);
    gap=Math.min(gap,clear+approaching*t);
  }
  return Math.max(0,gap);
}

/* =========================================================
   压到屎
   ========================================================= */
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

function isVolatileServiceCar(c){
  const k = c?.kind || c?.type || '';
  return k === 'ambulance' || k === 'fireTruck' || k === 'flatbed';
}

function pooVsCar(c,p,vehicle=c){
  if(!canSkidOn(vehicle,p))return;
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

  if (roll) carSlip(c, p);
  else carSquash(c, p);
}

function carSquash(c, p){
  if (p.squashCool && p.squashCool > G.t) return;
  p.squashCool = G.t + 1.6;
  p.smear = clamp((p.smear||0) + 0.12, 0, 1);
  burst(p.x, p.y, 3, POO[p.type].light, 90);
}

function carSlip(c, p){
  p.flat = true;
  p.slipChance = 0;
  p.grip = 0;
  p.r *= 0.66;
  p.smear = clamp((p.smear||0) + 0.32, 0, 1);

  const side = Math.random() < 0.5 ? -1 : 1;
  const volatile = isVolatileServiceCar(c);
  const bananaBoost = p.type === 'banana' ? 2.4 : 1;
  c.slipT = CFG.car.slipTime * bananaBoost * (volatile ? 1.28 : 1);
  c.slipA = Math.atan2(DIRV[c.dir][1], DIRV[c.dir][0]) + side * rnd(volatile ? 0.72 : 0.55, volatile ? 1.22 : 1.05);
  c.slipSpin = rnd(volatile ? -0.7 : -0.5, volatile ? 0.7 : 0.5) * (p.type === 'banana' ? 1.8 : 1);
  c.speed *= (volatile ? 1.22 : 1.15) * (p.type === 'banana' ? 1.35 : 1);

  if(Commute.tryBay(c))c.slipT=.92;
  c.ratIncidentUntil=G.t+c.slipT+.1;
  if(p.type==='chili'||p.type==='chilmilk'||p.type==='hotfish'){
    c.chiliSlip=true;
    c.chiliUntil=G.t+c.slipT+1.2;
  }
  G.carSlips++;
  questTick('carslip', 1);
  const runnyK = 0.45 + (p.runny || 0) * 1.25;
  /* 同一辆车短时间内反复打滑，分会递减：刷分刷不动 */
  c.slipCount = (c.slipCount || 0) + 1;
  const repeatK = Math.pow(0.55, c.slipCount - 1);
  const gain = Math.round(CFG.car.slipScore * runnyK * repeatK);
  Evidence.attach(c,p);
  const fee=bookIncident('carSlips',gain,null,{asset:c,source:p,at:{x:c.x/TILE,z:c.y/TILE,scope:'street'}});
  const slipLabel = (c.kind==='ambulance'||c.type==='ambulance') ? '救护车打滑 '
    : (c.kind==='fireTruck'||c.type==='fireTruck') ? '消防车打滑 ' : '打滑 ';
  popText(c.x, c.y - 44, slipLabel + fee, '#ffe08a', 26);
  if (c.kind==='fireTruck'||c.type==='fireTruck'){
    addText(c.x, c.y - 72, c.chiliSlip ? '消防车踩辣屎甩尾！没法灭火了！' : '消防车打滑甩尾！没法灭火了！', '#ffcf7a', 16);
  }
  ring(p.x, p.y, '#ffe0a0', 8, 110, 0.5);
  burst(p.x, p.y, 12, '#e8d0a0', 240);
  sfx.carSkid();
  G.shake = Math.max(G.shake, 0.75); G.shakeT = 0.14;
  G.hitStop = 0.03;
  G.flash = Math.max(G.flash, 0.10);
  addNoise(22, c.x, c.y);
}

/* =========================================================
   撞毁 / 起火 / 灭火 / 爆炸
   ========================================================= */
const CAR_HIGH_SPEED = 3.8 * TILE;

function igniteCar(c, cause, delay){
  if (!c || c.exploded || c.dead) return false;
  const burn = delay ?? (cause === 'boom' ? rnd(0.85, 1.45) : cause === 'fire' ? rnd(2.0, 3.0) : rnd(2.2, 3.2));
  if (c.burning > 0){
    c.burning = Math.min(c.burning, burn);
    return true;
  }
  c.burning = burn;
  c.burnMax = burn;
  c.warned = false;
  c.douseT = 0;
  c.rainProof = Math.random() < 0.62;
  c.extinguished = false;
  if (typeof CITYDAMAGE !== 'undefined') CITYDAMAGE.trafficFx(c, false, true);
  if (typeof TideFire !== 'undefined') TideFire.light({x:c.x/TILE, z:c.y/TILE, base:c.deckY||0, scope:'street'}, 18, !!c.ratCrash);
  if (typeof Response3 !== 'undefined' && Response3.crash) Response3.crash(c);
  if (cause !== 'boom') addText(c.x, c.y - 54, '起火了！要炸了！', '#ff9a42', 15);
  return true;
}

function extinguishCar(c){
  if (!c || c.exploded || !(c.burning > 0)) return false;
  c.burning = 0;
  c.warned = false;
  c.douseT = 0;
  c.extinguished = true;
  if (typeof WRECK3 !== 'undefined'){
    WRECK3.plume({x:c.x/TILE, z:c.y/TILE, y:(c.deckY||0)+.45, base:c.deckY||0, scope:'street'}, 'dust', 1.25, 1.3);
  }
  addText(c.x, c.y - 40, '火灭了', '#bdeaff', 14);
  return true;
}

function crashCar(c, cause, other){
  const fromRat=!!(c.ratCrash || playerSkid(c) || other?.ratCrash || playerSkid(other));
  if(G.pursuit && !fromRat)return;
  if (c.crashed){
    if (fromRat) c.ratCrash = true;
    // 已撞毁抛锚的车辆再次遭遇连环撞击、爆炸波及或持续大火时引燃爆炸
    if (!c.exploded && (cause === 'car' || cause === 'boom' || cause === 'fire')){
      const root=Evidence.active||Evidence.of(c)||Evidence.of(other)||
        Evidence.begin('impact','连环碰撞',null,{x:c.x/TILE,z:c.y/TILE});
      Evidence.attach(c,root);
      Evidence.within(root, igniteCar, c, cause);
    }
    return;
  }
  const root=Evidence.active||((playerSkid(c)||c.ratCrash)&&Evidence.of(c))||
    ((playerSkid(other)||other?.ratCrash)&&Evidence.of(other))||
    Evidence.begin('impact','车辆碰撞',null,{x:c.x/TILE,z:c.y/TILE});
  Evidence.attach(c,root);
  if(other&&!other.crashed)Evidence.attach(other,root);
  return Evidence.within(root,crashImpact,c,cause,other,fromRat);
}
function crashImpact(c,cause,other,fromRat){
  const kind = c.kind || c.type || 'sedan';
  const isFuelTruck = kind === 'fuelTruck';
  const isVolatile = isVolatileServiceCar(c);
  const isMixer = kind === 'concreteMixer';
  const isWaterTruck = kind === 'waterTruck';
  const impactSpeed = Math.max(c.impactSpeed || 0, c.speed || 0);
  const highSpeed = impactSpeed >= CAR_HIGH_SPEED;
  const hotSkid = !!(c.chiliSlip && (!c.chiliUntil || c.chiliUntil >= G.t));
  let shouldIgnite = cause === 'boom' || cause === 'car' || cause === 'fire' || hotSkid ||
    (highSpeed && (cause === 'wall' || cause === 'offroad' || cause === 'impact'));
  if (isFuelTruck || isVolatile) shouldIgnite = true;
  if (isWaterTruck && cause !== 'boom') shouldIgnite = false;

  c.crashed = true; c.crashT = 0; c.slipT = 0;
  c.park=null;
  c.burning = 0; c.burnMax = 0; c.warned = false; c.douseT = 0;
  if (shouldIgnite){
    c.burning = isVolatile ? rnd(1.35, 2.05) : isFuelTruck ? rnd(1.8, 2.5) : cause === 'boom' ? rnd(0.85, 1.45) : cause === 'fire' ? rnd(2.2, 3.2) : rnd(2.4, 3.5);
    c.burnMax = c.burning;
  }
  G.carCrashes++;
  questTick('carcrash', 1);

  const big = cause === 'car';
  const gain = Math.round(CFG.car.crashScore * (big ? 1.8 : 1));
  c.ratCrash = fromRat;
  Response3.crash(c);
  if (c.ratCrash && other) other.ratCrash=true;
  const indirect=cause==='boom' || (big && !other);
  const fee=bookIncident(c.ratCrash && 'carCrashes',gain,null,{indirect,asset:c,at:{x:c.x/TILE,z:c.y/TILE,scope:'street'}});
  if (fee) popText(c.x, c.y - 40, (big ? '连环撞 ' : shouldIgnite ? '高速撞毁 ' : '撞毁抛锚 ') + fee, shouldIgnite ? '#ff9a6a' : '#ffd28e', 30);
  burst(c.x, c.y, 22, '#ffb070', 300);
  if (shouldIgnite) burst(c.x, c.y, 10, '#ff6a3a', 220);
  ring(c.x, c.y, '#ffa860', 10, 160, 0.6);
  sfx.carCrash();
  G.shake = 1.3; G.shakeT = 0.20;
  G.hitStop = 0.06;
  G.flash = Math.max(G.flash, shouldIgnite ? 0.20 : 0.10);
  addNoise(38, c.x, c.y);

  // 撞毁当刻就把身边的东西撞烂；只有起火事故才点火并触发爆炸预警
  if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.trafficFx(c,false,shouldIgnite);
  carSmashAt(c.x, c.y, c, 30);
  const wx = c.x / TILE, wz = c.y / TILE, wy = c.deckY || 0;
  if (isFuelTruck && typeof TideFire !== 'undefined' && TideFire.spillFuel){
    // 油罐车事故泄漏长条燃油带
    const ang = c.yaw || 0;
    for (let k = -1; k <= 2; k++){
      TideFire.spillFuel(wx + Math.sin(ang) * k * 1.6, wy, wz + Math.cos(ang) * k * 1.6, 'street', 1.85, fromRat);
    }
    addText(c.x, c.y - 72, '油罐车漏油起火！快躲开！', '#ff7040', 17);
  } else if (isMixer && typeof CITYDAMAGE !== 'undefined' && CITYDAMAGE.addCementZone){
    CITYDAMAGE.addCementZone({x: wx, z: wz, base: wy, scope: 'street'}, 4.5, 25);
    addText(c.x, c.y - 62, '湿水泥倾泻！路面黏住了！', '#cfd6da', 16);
  } else if (isWaterTruck){
    if (typeof TideFire !== 'undefined') TideFire.douse(wx, wy, wz, 6.5, 'street');
    if (typeof CITYDAMAGE !== 'undefined' && CITYDAMAGE.addWetZone) CITYDAMAGE.addWetZone({x: wx, z: wz, base: wy, scope: 'street'}, 6.5, 16);
    if (typeof WRECK3 !== 'undefined'){
      WRECK3.plume({x: wx, z: wz, base: wy, y: wy + .5, scope: 'street'}, 'water', 2.6, 2.7);
      WRECK3.scatter({x: wx, z: wz, base: wy, y: wy + .7, scope: 'street'}, 'water', 28, 2.2);
    }
    addText(c.x, c.y - 62, '洒水车爆裂！水幕扑灭火势！', '#8ee6ff', 16);
  } else if (!shouldIgnite && typeof TideFire !== 'undefined' && TideFire.spillFuel){
    // 普通撞毁抛锚车会漏出一滩燃油，可被火花/油桶/火焰顺线引燃
    TideFire.spillFuel(wx, wy, wz, 'street', 1.65, fromRat);
  }
  if (shouldIgnite){
    TideFire.light({x:wx,z:wz,base:wy,scope:'street'},18,c.ratCrash);
    if (cause !== 'boom' && !isFuelTruck) addText(c.x, c.y - 62, kind === 'ambulance' ? '救护车氧气瓶起火！要炸了！' : kind === 'fireTruck' ? '消防车撞毁起火！要炸了！' : hotSkid ? '辣油打滑起火！要炸了！' : '起火了！要炸了！', '#ff9a42', 15);
  }

  if (big && other) crashCar(other, 'car');
}

/* 爆炸：炸开一圈，引燃一片 */
function explodeCar(c){return Evidence.within(c,explodeImpact,c);}
function explodeImpact(c){
  if(c.exploded)return;
  c.exploded = true;
  c.burning = 0;
  WRECK3.trafficWreck(c);
  Response3.crash(c);

  const gain = CFG.car.explodeScore || 2200;
  const fee = bookIncident(c.ratCrash && 'carExplodes', gain, null, { at: { x: c.x / TILE, z: c.y / TILE, base: c.deckY || 0 } });
  G.carExplodes = (G.carExplodes || 0) + 1;
  questTick('carexplode', 1);

  popText(c.x, c.y - 52, fee ? '车辆爆炸 ' + fee : '车辆爆炸', '#ff7a4a', 34);

  const isFuelTruck = c.kind === 'fuelTruck' || c.type === 'fuelTruck';
  const largeCar = isFuelTruck || isVolatileServiceCar(c) || c.kind === 'bus' || c.kind === 'truck' || c.kind === 'concreteMixer' || c.type === 'bus' || c.type === 'truck' || (c.w || 0) >= 128;
  const roll = CITYDAMAGE.blastRoll
    ? (isFuelTruck ? CITYDAMAGE.blastRoll(7.4, 2.25, 2.15, 2.45) : largeCar ? CITYDAMAGE.blastRoll(6.35, 1.96, 1.88, 2.18) : CITYDAMAGE.blastRoll(5.35, 1.65, 1.54, 1.82))
    : { r: isFuelTruck ? 7.4 : largeCar ? 6.35 : 5.35, power: isFuelTruck ? 2.25 : largeCar ? 1.96 : 1.65, scale: 1 };

  // 视觉
  burst(c.x, c.y, Math.round(40 * roll.scale), '#ffd070', 420 * roll.scale);
  burst(c.x, c.y, Math.round(26 * roll.scale), '#ff6a30', 320 * roll.scale);
  burst(c.x, c.y, Math.round(14 * roll.scale), '#6a6058', 200 * roll.scale);
  ring(c.x, c.y, '#ffb060', 12, Math.round(roll.r * TILE * 1.15), 0.8);
  ring(c.x, c.y, '#fff0c0', 6, Math.round(roll.r * TILE * 0.72), 0.45);
  sfx.carExplode();
  G.shake = 1.9; G.shakeT = 0.30;
  G.hitStop = 0.10;
  G.flash = Math.max(G.flash, 0.38);
  addNoise(70, c.x, c.y);

  const p=CITYDAMAGE.trafficFx(c,true,true,roll.r*.94);
  if(!(c.deckY>.55))c.launched={auto:false,vx:0,vy:0,vz:6.8,z:.1,spin:rnd(-4,4),rot:0,t:0};
  CITYDAMAGE.detonate(p,roll.r,roll.power,c);
  if(G.npcs && !G.floor && !G.inBuilding && !(c.deckY>.55)){
    for(const n of G.npcs){
      if(n.dead||n.launched||n.floor||n.deckY>.55)continue;
      const d=dist(c.x,c.y,n.x,n.y);
      if(d>=roll.r*TILE*1.45&&d<600)npcPanic(n,d<340?3:2,true,c);
    }
    npcMakeCrowd(c.x,c.y,450,'boom',.85);
    sfx.scream();
  }
}

/* 车打滑撞到东西：把周围物件/墙都撞烂一些 */
function carSmashAt(x,y,car,radius){return Evidence.within(car,smashImpact,x,y,car,radius);}
function smashImpact(x, y, car, radius){
  const R = radius || (car ? car.w*0.55 : 26);
  const fromRat = !!(car?.ratCrash || playerSkid(car));
  let hitAny = false;
  if(typeof CITYDAMAGE!=='undefined'){
    const p={x:x/TILE,z:y/TILE,y:car?.deckY||0,scope:'street'};
    hitAny=CITYDAMAGE.area(p,R/TILE,fromRat,{skipLegacy:true,cars:false,facades:1,guards:p.y>.55})>0;
    if(p.y>.55)return hitAny;
  }

  for (const o of MAP[0].objs){
    if (o.broken) continue;
    if (!o.breakable) continue;
    const ox = o.x*TILE, oy = o.y*TILE, ow = o.w*TILE, oh = o.h*TILE;
    if (x < ox - R || x > ox + ow + R) continue;
    if (y < oy - R || y > oy + oh + R) continue;
    damageObject(o, 99, true, fromRat);
    hitAny = true;
  }

  // 撞墙
  const cx = Math.floor(x/TILE), cy = Math.floor(y/TILE);
  for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++){
    if (tileFloorKind(cx+dx, cy+dy) !== '#') continue;
    if (typeof CITYDAMAGE!=='undefined' && CITY3D.buildingAt(cx+dx,cy+dy))continue;
    if (G.floor===0) damageWall(cx+dx, cy+dy, 99, true, fromRat);
    hitAny = true;
  }

  if (hitAny && car){
    car.slipT = Math.min(car.slipT, 0.12);
    G.shake = Math.max(G.shake, 0.9); G.shakeT = 0.14;
  }
  return hitAny;
}

/* =========================================================
   撞到角色
   ========================================================= */
function carOverPoint(c, x, y, padR, actor){
  if (CONTACT3.ready){
    const yaw=CONTACT3.carYaw(c);
    return actor ? CONTACT3.carActor(c,actor,c.x,c.y,c.w,c.h,yaw,Math.min(padR||0,10)) :
      CONTACT3.carHit(x-c.x,y-c.y,c.w,c.h,yaw,padR||0);
  }
  /* 车是绕中心旋转的：dir 1/3 是南北向，长边在 y 上，x 上只有车宽。
     旧版不分朝向，一律用 w 当 x 半宽 —— 竖着开的车会变成一条 58px 宽的
     “隐形墙”，老鼠从人行道上走过、离车身还有 20 多像素就被判撞。
     这里按朝向取真实半宽（0.5），padR 只留一点接触余量。 */
  const vertical = (c.dir === 1 || c.dir === 3);
  const halfX = (vertical ? c.h : c.w) * 0.5;
  const halfY = (vertical ? c.w : c.h) * 0.5;
  return Math.abs(c.x - x) < halfX + padR &&
         Math.abs(c.y - y) < halfY + padR;
}

// 路沿只要头或后腿已经进入车道就参与车身检测，尾巴留在人行道上不算。
function catOnRoad(c){
  if (isRoadPoint(c.x,c.y)) return true;
  if (!G.pursuit) return false;
  const x=Math.cos(c.ang)*TILE,y=Math.sin(c.ang)*TILE;
  return isRoadPoint(c.x+x*.32,c.y+y*.32) || isRoadPoint(c.x-x*.24,c.y-y*.24);
}

const CAT_HIT_SCORE = 900;
const OWNER_HIT_SCORE = 4200;
const CAT_RESPAWN = 7.5;
const OWNER_DOWN_TIME = 9;

function catGetHit(c, car, train=false){
  const mine=train ? c.state==='chase' || c.ratIncidentUntil>G.t : trafficRisk(c) || playerSkid(car);
  c.dead = true;
  c.hunt = false;
  const source=Evidence.actorHit(c,car);
  c.ratIncidentUntil=0;
  c.deadT = CAT_RESPAWN;
  c.state = 'patrol'; c.path = []; c.stun = 0; c.chaos = 0; c.slideT = 0;
  c.vx = 0; c.vy = 0;

  const fee=bookIncident(mine && 'catHits',CAT_HIT_SCORE,train?'train':undefined,{source});
  G.catHits = (G.catHits || 0) + 1;
  if(mine&&!train)questTick('catcar', 1);

  popText(c.x, c.y - 34, '猫被撞了 ' + fee, '#ffd76a', 30);
  burst(c.x, c.y, 20, c.def.body, 300);
  burst(c.x, c.y, 10, '#ffb070', 220);
  ring(c.x, c.y, '#ffd76a', 10, 150, 0.55);
  sfx.catHit();
  G.shake = 1.25; G.shakeT = 0.18;
  G.hitStop = 0.05;
  G.flash = Math.max(G.flash, 0.18);
  if(!train)addNoise(18, c.x, c.y);
  // 正常行驶的车撞猫后继续行驶。失控车辆仍会撞毁，避免普通碰撞引发整街连爆。
  if (car && (!G.pursuit || car.slipT>0)){
    if (mine) car.ratCrash=true;
    crashCar(car, 'cat');
  }
}

function ownerGetHit(o, car){
  const mine=trafficRisk(o) || playerSkid(car);
  if (mine && car) car.ratCrash=true;
  o.state = 'downed';
  o.t = 0;
  o.downT = OWNER_DOWN_TIME;
  o.torch = 0;
  o.path = [];
  o.anger = 0;
  o.vx = o.vy = 0;

  const fee=bookIncident(mine && 'ownerHits',OWNER_HIT_SCORE,null,{source:Evidence.actorHit(o,car)});
  G.ownerHits = (G.ownerHits || 0) + 1;
  if(mine)questTick('ownercar', 1);

  popText(o.x, o.y - 40, '住户被撞 ' + fee, '#ff9a5a', 34);
  addText(o.x, o.y - 64, '车主正在打电话', '#ffc9a0', 13);
  burst(o.x, o.y, 28, '#c8a184', 340);
  burst(o.x, o.y, 16, '#ffb070', 260);
  ring(o.x, o.y, '#ffa860', 12, 200, 0.7);
  sfx.ownerHit();
  G.shake = 1.6; G.shakeT = 0.24;
  G.hitStop = 0.08;
  G.flash = Math.max(G.flash, 0.28);
  addNoise(46, o.x, o.y);
  if (car) crashCar(car, 'owner');
}
