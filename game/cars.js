/* =========================================================
   cars —— 城市路网上的车
   ---------------------------------------------------------
   现在有 5 纵 6 横的道路，车不再只在一条路上跑：

     · 每条路都有自己的车道，车沿路直行
     · 进路口前挑选可达车道，断头路减速后掉头
     · 压到你的屎会打滑 → 甩出车道 → 撞墙、撞物件、撞房子
     · 撞毁后燃烧，可能爆炸 → 引燃周围的树/油桶/房子
     · 老鼠站车道上被撞就死；把猫和主人引上车也能撞

   一辆车能造成的破坏，基本等于你把那一整块地拆了。
   ========================================================= */

/* ---------- 车型 ---------- */
const CAR_VARIANTS = ['sedan','sedan','sedan','taxi','van','truck'];

/* 方向：0=东 1=南 2=西 3=北 */
const DIRV = [[1,0],[0,1],[-1,0],[0,-1]];

function roadCenterY(ry){ return (ry + 0.5) * TILE; }
function roadCenterX(rx){ return (rx + 0.5) * TILE; }

/* 3D 中 3 格和 5 格宽的路都将两向车流分配到各自的半幅。
   路网从正 X 朝东、正 Y 朝南，和曲线路网一样靠右通行。 */
function gridLaneCenter(bands,start,positive){
  const band=bands.find(b=>b[0]===start);
  const width=band?band[1]-band[0]+1:3;
  return (start+width*(positive?.75:.25))*TILE;
}
function laneY(ry0, dir){
  if(typeof CONTACT3!=='undefined')return gridLaneCenter(CITY.roadsY,ry0,dir>0);
  return (ry0 + (dir > 0 ? 0.5 : 1.5)) * TILE;
}
function laneX(rx0, dir){
  if(typeof CONTACT3!=='undefined')return gridLaneCenter(CITY.roadsX,rx0,dir<0);
  return (rx0 + (dir > 0 ? 0.5 : 1.5)) * TILE;
}

function pickRoadRow(){ return pick(CITY.roadsY); }   // [a,b]
function pickRoadCol(){ return pick(CITY.roadsX); }

/* 随机撒车会让出生点一条街都看不到车。
   75% 优先挑玩家附近的道路；玩家移动后再自然换到新街区。 */
function pickNearRow(){
  const near = CITY.roadsY.filter(r => Math.abs((r[0] + r[1]) * 0.5 * TILE - rat.y) < 120 * TILE);
  return (near.length && Math.random() < 0.75) ? pick(near) : pick(CITY.roadsY);
}
function pickNearCol(){
  const near = CITY.roadsX.filter(r => Math.abs((r[0] + r[1]) * 0.5 * TILE - rat.x) < 120 * TILE);
  return (near.length && Math.random() < 0.75) ? pick(near) : pick(CITY.roadsX);
}

/* 车的出生
   ---------------------------------------------------------
   两种放法：
     atEdge = true   从地图外的路口开进来（看起来像"路上本来就有车"）
     atEdge = false  直接摆在路中间（只用于开局铺车）

   两种情况都要先确认那一段路是空的：
   同车道前后留够距离，否则一开局就是一堆车叠在一起。
   --------------------------------------------------------- */

/* 车道占用检查：在 (x,y) 朝 dir 放一辆宽 w 的车，前后是否够空 */
function laneFreeFor(x, y, dir, w, aheadNeed, behindNeed){
  const [fx, fy] = DIRV[dir];
  const ah = aheadNeed === undefined ? 300 : aheadNeed;
  const bh = behindNeed === undefined ? 150 : behindNeed;
  for (const o of G.cars){
    if (o.crashed) continue;
    if (o.dir !== dir) continue;
    const dx = o.x - x, dy = o.y - y;
    const ahead = dx*fx + dy*fy;
    const side = Math.abs(dx*fy - dy*fx);
    if (side > 34) continue;                    // 对向车道 / 别的路
    const need = (o.w + w)*0.5 + 26;
    if (ahead > -need - bh && ahead < need + ah) return false;
  }
  return true;
}

/* 补车点是否在镜头画面里。是的话换一条路，
   避免车在玩家眼前“凭空出现”。 */
function carSpawnVisible(x, y){
  if(typeof CL3!=='undefined' && CL3.inView?.(x/TILE,y/TILE))return true;
  try {
    if (typeof C3 === 'undefined' || !C3.camera || !C3.screenOf) return false;
    const cam = C3.camera;
    const fx = -Math.sin(C3.yaw), fz = -Math.cos(C3.yaw);
    const dx = w3x(x) - cam.position.x, dz = w3z(y) - cam.position.z;
    if (dx * fx + dz * fz < 1) return false;
    const sp = C3.screenOf(x, y, 0.6);
    if (!sp) return false;
    return sp.x > 40 && sp.x < window.innerWidth - 40 &&
           sp.y > 20 && sp.y < window.innerHeight - 20;
  } catch (e) { return false; }
}

/* 直街模拟车只使用各自的有效路段。岛上和弯道由 CL3 沿实际中心线行驶。 */
function gridLaneExists(x, y, dir){
  if (typeof CITY3D === 'undefined' || !CITY3D || !CITY3D.roadSpanInfo) return true;
  const tx = Math.floor(x/TILE), ty = Math.floor(y/TILE);
  if (tx < 1 || ty < 1 || !isRoadCell(tx, ty)) return false;
  if (tx < 99 && ty < 94) return true;
  const spans = (dir & 1) ? CITY3D.roadSpanInfo.x : CITY3D.roadSpanInfo.y;
  return spans.some(s => tx >= s.x0 && tx <= s.x1 && ty >= s.y0 && ty <= s.y1);
}
function spawnCarOnRoad(atEdge){
  for (let attempt=0; attempt<40; attempt++){
    const kind = pick(CAR_VARIANTS);
    const def = CARS[kind];
    const dims=typeof A3!=='undefined' ? A3.fleet?.[kind] : null;
    const w=dims?dims.len*TILE:def.w, h=dims?dims.wid*TILE:def.h;
    const horizontal = Math.random() < 0.5;

    let x, y, dir, roadRow = null, roadCol = null;

    if (horizontal){
      const rr = pickNearRow();
      roadRow = rr;
      /* 在玩家附近 55–110 格处生成；东侧来车向西开，西侧来车向东开。
         这样大地图里出生点附近仍然有车流，又不会在镜头里凭空出现。 */
      const side = (Math.random() < 0.5) ? 1 : -1;
      dir = side > 0 ? 2 : 0;
      y = laneY(rr[0], dir === 0 ? 1 : -1);
      const baseX = atEdge ? (rat.x + side * rnd(55, 110) * TILE)
                           : (rat.x + rnd(-55, 55) * TILE);
      x = clamp(baseX, 3, W - 3);
    } else {
      const rc = pickNearCol();
      roadCol = rc;
      const side = (Math.random() < 0.5) ? 1 : -1;
      dir = side > 0 ? 3 : 1;
      x = laneX(rc[0], dir === 1 ? 1 : -1);
      const baseY = atEdge ? (rat.y + side * rnd(55, 110) * TILE)
                           : (rat.y + rnd(-55, 55) * TILE);
      y = clamp(baseY, 3, H - 3);
    }

    const [fx, fy] = DIRV[dir];
    if (!gridLaneExists(x, y, dir) || !gridLaneExists(x+fx*4*TILE, y+fy*4*TILE, dir)) continue;
    // 入口那段留给"刚开进来"的车：前面要空，后面也得空一点
    if (!laneFreeFor(x, y, dir, w, atEdge ? 260 : 190, atEdge ? 180 : 150)) continue;
    /* 只在离玩家足够远、且不在镜头里的地方补车 */
    if (atEdge && dist(x, y, rat.x, rat.y) < 18 * TILE) continue;
    if (atEdge && carSpawnVisible(x, y)) continue;

    const base = rnd(def.speed[0], def.speed[1]);
    G.cars.push({
      kind, def, dir,
      x, y,
      w,h,
      speed: base, baseSpeed: base, brake: 0,
      color: pick(def.colors),
      slipT: 0, slipA: 0, slipSpin: 0,
      crashed: false, crashT: 0,
      burning: 0, exploded: false,
      honkT: rnd(0.6, 2.4),
      bob: Math.random()*TAU,
      roadRow, roadCol,
      turnCool: 0
    });
    return true;
  }
  return false;
}

/* 车道方向上的前向单位向量 */
function carFwd(c){
  return DIRV[c.dir];
}

/* 正前方同一车道上最近的那辆车（中心距） */
function carAheadGap(c){
  const [fx, fy] = DIRV[c.dir];
  let best = 1e9, car = null;
  for (const o of G.cars){
    if (o === c || (o.crashed && typeof CONTACT3==='undefined')) continue;
    const dx = o.x - c.x, dy = o.y - c.y;
    const ahead = dx*fx + dy*fy;
    const side = Math.abs(dx*fy - dy*fx);
    const width=typeof CONTACT3!=='undefined'?(c.h+o.h)*.5:30;
    if (ahead <= 0 || side > width) continue;
    if (ahead < best){ best = ahead; car = o; }
  }
  return { gap: best, car };
}

function buildCars(){
  /* 旧城网格车流已并入 citylife3d.js 的全城统一车流。 */
  G.cars.length = 0;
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
  if(typeof WorldEncounters!=='undefined' && WorldEncounters.blocks)WorldEncounters.blocks(list);
  if(typeof DistrictPlay!=='undefined' && DistrictPlay.blocks)DistrictPlay.blocks(list);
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
   更新
   ========================================================= */
function updateCars(dt, background=false){
  /* 全城统一车流由 CL3 模拟和渲染；这里保留旧接口给遗留调用方，不再生成 G.cars。 */
  return;
}

function legacyUpdateCars(dt, background=false){
  const users=roadUsers();
  const grip=clamp(G.weather?.grip ?? 1,.25,1);
  for (let i=G.cars.length-1;i>=0;i--){
    const c = G.cars[i];
    if(typeof CONTACT3!=='undefined' && CONTACT3.ready)CONTACT3.remember(c,c.x,c.y,CONTACT3.carYaw(c));
    if(c._storyCar)continue;

    if(background && (c.crashed || c.slipT>0))continue;
    // 仅在远处且已经离开镜头时换车。路段尽头和屏幕边缘都不是出口。
    if (!c.crashed && G.cars.length > 12 &&
        Math.hypot(c.x - rat.x, c.y - rat.y) > 260 * TILE && !carSpawnVisible(c.x,c.y)){
      G.cars.splice(i, 1);
      continue;
    }

    if (c.crashed){
      c.crashT += dt;
      // 烧起来 → 预警一段时间后爆炸；雨天有概率浇不灭，仍会炸开
      if (c.burning > 0 && !c.exploded){
        const wet = !(c.deckY > .55) ? CX.wet(c.x, c.y) : (G.weather?.wetness || 0);
        if (c.rainProof === undefined) c.rainProof = Math.random() < 0.62;
        if (wet > 0.55 && !c.rainProof){
          c.douseT = (c.douseT || 0) + dt * wet * 0.72;
          c.burning -= dt * 0.55;
          if (c.douseT >= 2.2){ extinguishCar(c); }
          else if (c.burning <= 0) explodeCar(c);
        } else {
          c.douseT = Math.max(0, (c.douseT || 0) - dt * 0.4);
          c.burning -= dt;
          if (c.burning <= 0) explodeCar(c);
        }
      }
      if (c.towed) G.cars.splice(i,1);
      continue;
    }

    if(c.park){
      if(!background&&Commute.park(c,dt))G.cars.splice(i,1);
      continue;
    }
    /* ---- 打滑：不再听车道，横着甩 ---- */
    if (c.slipT > 0){
      c.turn=null;c.turnYaw=null;
      c.slipT -= dt;
      c.slipSpin += dt * 7.5;
      c.x += Math.cos(c.slipA) * c.speed * 0.80 * dt;
      c.y += Math.sin(c.slipA) * c.speed * 0.60 * dt;

      // 撞到东西
      carSmashAt(c.x, c.y, c);

      // 滑出行车道范围太大就算撞毁
      if (!isRoadPoint(c.x, c.y)){
        crashCar(c, 'offroad');
        continue;
      }
      if (c.slipT <= 0){
        // 稳住：回到最近的车道中心
        c.x += (roadCenterX(Math.floor(c.x/TILE)) - c.x) * 0.06;
      }
      continue;
    }

    /* ---- 正常行驶 ---- */
    const [fx, fy] = carFwd(c);
    c.turnCool=Math.max(0,(c.turnCool||0)-dt);
    const blocked=!c.turn && !maybeTurn(c,background);

    /* 跟车：前方同车道有车就减速排队，不会直接穿过去。
       车距按车身长度算，静止时也留一圈空隙。 */
    const ah = carAheadGap(c);
    const trafficEvent = !background && G.floor===0 && (G.evt?.spacing || G.evt?.traffic) &&
      dist(c.x,c.y,rat.x,rat.y)<14*TILE ? G.evt : null;
    const wantGap = (c.w + (ah.car ? ah.car.w : c.w))*0.5 + 24*(trafficEvent?.spacing || 1) + (1-grip)*TILE;
    // 湿滑路面主动限速、加大车距。正常车流不再随机脱离车道。
    let target = blocked?0:(c.baseSpeed || c.speed)*(.55+.45*grip)*(trafficEvent?.traffic || 1);
    if (c.turn)target=Math.min(target,c.turn.reverse?63:105);
    if (ah.gap < 1e8 && !c.turn){
      const d=ah.gap-wantGap;
      target=Math.min(target,Math.max(0,d*1.7+Math.min(ah.car.speed,Math.max(0,d*3))));
    }
    const ux=c.turnYaw==null?fx:Math.sin(c.turnYaw),uy=c.turnYaw==null?fy:Math.cos(c.turnYaw);
    const gap=trafficGap(users,c.x,c.y,c.deckY||0,ux,uy,c.w,c.h,c.speed);
    if(gap<Infinity)target=Math.min(target,Math.max(0,(gap-18)*1.9));
    c.speed += (target - c.speed) * Math.min(1, (target < c.speed ? 9 : 3) * dt);
    if(dt>0)c.speed=Math.min(c.speed,Math.max(0,gap-10)/dt);
    if(c.speed<.5 && target<.5)c.speed=0;
    c.brake=target+4<c.speed || gap<24 ? 1 : 0;

    if(c.turn)followCarTurn(c,dt);
    else {
      const step=Math.min(c.speed*dt,Math.max(0,ah.gap-wantGap+8));
      const x=c.x+fx*step,y=c.y+fy*step;
      if(!blocked && gridLaneExists(x,y,c.dir)){c.x=x;c.y=y;}
      else c.speed=0;
    }
    c.bob += dt * (6 + c.speed*0.02);
    if(background)continue;

    // 前方有障碍物 / 老鼠 → 按喇叭
    c.honkT -= dt;
    if (c.honkT <= 0){
      c.honkT = rnd(2.6, 6.0);
      if (ratOnLaneAhead(c)){
        sfx.horn();
        addText(c.x, c.y - c.h - 8, '叭！', '#ffe0a0', 13);
        addNoise(5, c.x, c.y);
      }
    }

    // 压到屎 → 判定
    for (const p of G.poops){
      if (p.floor !== 0 || p.debris || p.deckY!=null || c.speed<=10) continue;
      if (p.onRoad !== true || !canSkidOn(c,p)) continue;
      const spreadR=w3px(poopRadius3(p));
      if(typeof CONTACT3!=='undefined' && CONTACT3.ready){
        if(!CONTACT3.carHit(p.x-c.x,p.y-c.y,c.w*.79,c.h*.91,CONTACT3.carYaw(c),spreadR))continue;
      }else{
        if (Math.abs(p.x - c.x) > spreadR + c.w*0.36) continue;
        if (Math.abs(p.y - c.y) > spreadR*0.8 + c.h*0.30) continue;
      }
      pooVsCar(c, p);
      break;
    }

    // 出界回收
    const m = 140;
    if (c.x < -m || c.x > W+m || c.y < -m || c.y > H+m){
      G.cars.splice(i,1);
      continue;
    }

  }

  ensureTraffic(dt);
  if(!background){
    carHitActors();
    carHitRat();
  }
}

// 直街车在驶出当前车道之前选好出口。转向曲线首尾与两条车道相切，
// 即使前路中断也不会删车，目标车道被占时停在原车道等待。
function maybeTurn(c,quiet){
  const [fx,fy]=DIRV[c.dir],alongX=!!fx;
  const across=alongX?CITY.roadsX:CITY.roadsY;
  const along=alongX?CITY.roadsY:CITY.roadsX;
  const ahead=d=>gridLaneExists(c.x+fx*d,c.y+fy*d,c.dir);
  const end=!ahead(1.9*TILE);
  if(c.turnCool>0 && !end)return true;
  function plan(nd,x,y,r,reverse){
    const [dx,dy]=DIRV[nd];
    if(!gridLaneExists(x,y,nd) || !gridLaneExists(x+dx*2*TILE,y+dy*2*TILE,nd) ||
        !laneFreeFor(x,y,nd,c.w,60,46))return false;
    c.turn={u:0,dir:c.dir,nd,x0:c.x,y0:c.y,x1:c.x+fx*r,y1:c.y+fy*r,
      x2:x-dx*r,y2:y-dy*r,x3:x,y3:y,reverse};
    c.speed=Math.min(c.speed,reverse?78:128);
    if(!quiet && dist(c.x,c.y,rat.x,rat.y)<12*TILE)sfx.turn();
    return true;
  }
  for(const [a,b] of across){
    const toMid=((a+b+1)*TILE*.5-(alongX?c.x:c.y))*(fx+fy);
    if(toMid<.15*TILE || toMid>1.82*TILE)continue;
    const must=end || !ahead(toMid+(b-a+2)*TILE*.5);
    if(!must && Math.random()<.5){c.turnCool=1.15;return true;}
    const side=Math.random()<.5?1:-1;
    for(const k of [side,-side]){
      const nd=(c.dir+k+4)%4,[dx,dy]=DIRV[nd];
      const lane=alongX?laneX(a,dy):laneY(a,dx);
      const reach=(lane-(alongX?c.x:c.y))*(fx+fy);
      if(reach<TILE*.32)continue;
      const r=Math.min(reach,1.6*TILE);
      if(plan(nd,c.x+fx*reach+dx*r,c.y+fy*reach+dy*r,r*.59,false))return true;
    }
    if(!must){c.turnCool=.8;return true;}
  }
  if(!end)return true;
  const lateral=(alongX?c.y:c.x)/TILE;
  const band=along.find(([a,b])=>lateral>=a && lateral<b+1);
  if(!band)return false;
  const nd=(c.dir+2)%4;
  const x=alongX?c.x:laneX(band[0],-fy),y=alongX?laneY(band[0],-fx):c.y;
  const r=Math.max(.48*TILE,Math.min(.92*TILE,Math.hypot(x-c.x,y-c.y)*.76));
  if(!ahead(r*.76))return false;
  return plan(nd,x,y,r,true);
}

function followCarTurn(c,dt){
  const q=c.turn;
  function tangent(t,a,b,d,e){
    return 3*((1-t)*(1-t)*(b-a)+2*t*(1-t)*(d-b)+t*t*(e-d));
  }
  function point(t,a,b,d,e){
    const s=1-t;
    return s*s*s*a+3*s*s*t*b+3*s*t*t*d+t*t*t*e;
  }
  const vx=t=>tangent(t,q.x0,q.x1,q.x2,q.x3),vy=t=>tangent(t,q.y0,q.y1,q.y2,q.y3);
  const u=q.u=Math.min(1,q.u+c.speed*dt/Math.max(1,Math.hypot(vx(q.u),vy(q.u))));
  c.x=point(u,q.x0,q.x1,q.x2,q.x3);
  c.y=point(u,q.y0,q.y1,q.y2,q.y3);
  c.turnYaw=Math.atan2(vx(u),vy(u));
  if(u>=.5)c.dir=q.nd;
  if(u===1){c.turn=null;c.turnYaw=null;c.turnCool=.9;}
}

/* 补车：保持一个合理密度，不要铺满 */
let carSpawnT = 0;
function ensureTraffic(dt){
  carSpawnT -= dt;
  if (carSpawnT > 0) return;
  carSpawnT = 0.26;
  const want = CFG.car.trafficWant + Math.min(12, Math.floor(G.mess/16));
  if (G.cars.length >= want) return;
  // 只在确实有空位的时候才补车；补不进来就等下一轮
  spawnCarOnRoad(true);
}

/* 老鼠是不是在某辆车正前方的车道上（提示用） */
function ratOnLaneAhead(c){
  if (G.floor !== 0 || !onRoad(rat.x, rat.y)) return false;
  const [fx, fy] = DIRV[c.dir];
  const dx = rat.x - c.x, dy = rat.y - c.y;
  const ahead = dx*fx + dy*fy;
  const side = Math.abs(dx*fy - dy*fx);
  return ahead > 0 && ahead < 320 && side < 70;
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
  if (typeof CONTACT3!=='undefined' && CONTACT3.ready){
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

function carHitActors(){
  if (G.floor !== 0) return;

  for (const c of G.cats){
    if (c.floor !== 0 || c.dead || c.inv > 0) continue;
    for (const car of G.cars){
      if (!trafficImpact(car,c)) continue;
      if (!carOverPoint(car, c.x, c.y, 10,c)) continue;
      // 猫在自家地板上被撞是没有道理的：必须在路面上
      if (!catOnRoad(c)) continue;
      catGetHit(c, car);
      break;
    }
  }

  // 每个主人都要判：他们都在外面活动
  for (const o of G.owners){
    if (!o || o.floor !== 0 || o.state === 'downed' || o.state === 'sleep' || !isRoadPoint(o.x,o.y)) continue;
    for (const car of G.cars){
      if (!trafficImpact(car,o)) continue;
      if (!carOverPoint(car, o.x, o.y, 12,o)) continue;
      ownerGetHit(o, car);
      break;
    }
  }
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

/* 车撞老鼠 → 静止/低速不致死；跳上车顶安全；花枝鼠/金丝熊仅轮子碾死；卡皮巴拉首撞撞飞、短时再撞致死 */
function carHitRat(){
  if (G.over || G.deathBy) return;
  if (G.floor !== 0) return;
  if (G.inHole || rat.hidden > 0 || rat.inv > 0 || (typeof TideSewer !== 'undefined' && TideSewer.active())) return;

  const safeSpdPx = (typeof CONTACT3 !== 'undefined' && CONTACT3.CAR_SAFE_SPEED ? CONTACT3.CAR_SAFE_SPEED : 2.2) * TILE;
  const offRoad=G.pursuit && !isRoadPoint(rat.x,rat.y);
  const ratGroundY = rat.deck ? rat.deck.y : (typeof CITYGAME !== 'undefined' && CITYGAME.groundYAt ? (CITYGAME.groundYAt(rat.x, rat.y) || 0) : 0);
  const ratWorldY = ratGroundY + (rat.jumpY || 0);
  for (const c of G.cars){
    if (c.crashed || c.speed <= 2 || offRoad && !playerSkid(c)) continue;
    const yaw = (typeof CONTACT3 !== 'undefined' && CONTACT3.carYaw) ? CONTACT3.carYaw(c) : (Math.PI/2 - (c.dir||0)*Math.PI/2);
    const lenM = c.w / TILE, widM = c.h / TILE;
    const dxM = (rat.x - c.x) / TILE, dzM = (rat.y - c.y) / TILE;
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const lzM = dxM * sy + dzM * cy, lxM = dxM * cy - dzM * sy;
    const carY = c.deckY || 0;
    const localTop = (typeof CONTACT3 !== 'undefined' && CONTACT3.carSurfaceHeight)
      ? CONTACT3.carSurfaceHeight(c.kind || 'sedan', lenM, widM, null, 1, lxM, lzM, !!c.exploded)
      : widM * 0.82;
    const activeVault = !rat.carFling && (rat.jumpVy || 0) > 0.45 && (rat.jumpY || 0) > 0.06;
    const onOrAboveCar = rat.rideCar === c || activeVault ||
      (rat.jumpY || 0) > 0.14 && ratWorldY >= carY + localTop - 0.28 ||
      ratWorldY >= carY + localTop - 0.18;
    if (onOrAboveCar) continue;
    if (c.speed <= safeSpdPx){
      if (rat.hero === 'capybara' && carOverPoint(c, rat.x, rat.y, CFG.car.hitR, rat)){
        CITYPLAY?.nudgeRatFromSlowCar?.(c.x, c.y, yaw, lxM, lzM);
      }
      continue;
    }
    if (rat.hero === 'capybara'){
      if (!carOverPoint(c, rat.x, rat.y, CFG.car.hitR, rat)) continue;
      if (typeof CITYPLAY !== 'undefined' && CITYPLAY.launchCapybaraFromCar){
        if (CITYPLAY.launchCapybaraFromCar(c, c.x, c.y, yaw, c.speed / TILE, c.w, c.h)) return;
      } else {
        ratDies('car');
        return;
      }
      continue;
    }
    const wheelR = widM * 0.171;
    if (Math.abs(carY - ratGroundY) < 0.48 && ratWorldY < carY + Math.max(0.14, wheelR * 0.75)){
      const wheeled = (typeof CONTACT3 !== 'undefined' && CONTACT3.carWheelHit)
        ? CONTACT3.carWheelHit(c, rat, c.x, c.y, c.w, c.h, yaw, null, 1)
        : carOverPoint(c, rat.x, rat.y, CFG.car.hitR, rat);
      if (wheeled){
        ratDies('car');
        return;
      }
    }
  }
}
