// 城市道路车流和街道实例。远近人物共用动态人口与身份，远处只取姿态绘制。
// 车流按道路权重及日程调节，入场前预热，运行时避开玩家和当前视野。
const CL3 = (function(){
  'use strict';

  const VERSION = '2.0.0';
  const PI = Math.PI;

  // 远景车辆分桶降频更新阈值（覆盖全部可见地面车 195 格 + 缓冲）
  const NEAR_SIM_R2 = 225 * 225;
  const FAR_BUCKETS = 4;
  const NEAR_R = 100;       // 近处统计半径
  const CLOSE_R = 80;       // “近处”统计半径
  const OPEN_Y = 0.055;
  const {TRAFFIC_PLAN_INTERVAL, edgeY, laneClearance, normDistrict, bodyDepth} = RoadFlow;
  const {buildHighwayLoops, buildPolyNetwork, laneOf, projectOnLine} = LaneGraph;
  const {clamp, dist, dist2, hashStr, mulberry32, num} = CityMath;
  const {MAX_BENCH, MAX_CARS, PED_CAPACITY, STREET_CARS} = StreetCapacity;
  let S = null;

  const IDENTITY_LABEL = {
    office: '上班族', tourist: '游客', worker: '工人', runner: '夜跑者',
    fisher: '渔民', child: '儿童+宠物', resident: '居民', shopper: '购物者'
  };

  function benchKeyOf(b){ return 'bench:' + b.x.toFixed(3) + ':' + b.z.toFixed(3); }
  function benchBroken(b){
    if (!b) return false;
    if (b.broken) return true;
    const key = b.wreckKey || benchKeyOf(b);
    return typeof CITYDAMAGE !== 'undefined' && !!CITYDAMAGE.destroyed?.(key);
  }
  function stopKeyOf(st){ return 'busstop:' + st.x.toFixed(3) + ':' + st.z.toFixed(3); }
  function stopBroken(st){
    if (!st) return false;
    if (st.broken) return true;
    const key = st.wreckKey || stopKeyOf(st);
    return typeof CITYDAMAGE !== 'undefined' && !!CITYDAMAGE.destroyed?.(key);
  }

  function syncBenches(player){
    S.benchOrigin={x:player.x,z:player.z};
    const cand = [];
    for (let i = 0; i < S.sites.anchors.length; i++){
      const a = S.sites.anchors[i];
      if (!a.bench || benchBroken(a.bench)) continue;
      const d2 = dist2(a.bench.x, a.bench.z, player.x, player.z);
      if (d2 <= 95 * 95) cand.push({ b: a.bench, y: a.y, d2 });
    }
    cand.sort((a, b) => a.d2 - b.d2);
    const next = [];
    for (let i = 0; i < cand.length && next.length < MAX_BENCH; i++){
      const { b, y } = cand[i];
      if (next.some(q => Math.abs(q.x - b.x) < 0.35 && Math.abs(q.z - b.z) < 0.35)) continue;
      next.push({ x: b.x, z: b.z, yaw: b.yaw || 0, y: y == null ? OPEN_Y : y });
    }
    const sig = next.map(q => q.x.toFixed(1) + ',' + q.z.toFixed(1)).join('|');
    if (sig !== S._benchSig){
      S._benchSig = sig;
      S.benches = next;
      S._benchGen = (S._benchGen || 0) + 1;
    }
  }

  // A car changes edges at every junction. Its original spawn line is
  // not authoritative once it has turned onto a ramp.
  function tunnelHeight(car,x,z){
    if(x<544||x>675||z<142||z>269)return null;
    if(!newBayRoads.routes[car.edge?.roadId]&&!newBayRoads.routes[car.conn?.toEdge?.roadId])return null;
    return newBayRoads.grade(x,z);
  }

  function clearHazards(){
    if (!S) return;
    S.obstructions.clear();
    S.dispatch.reset();
    let dirtyCars = false;
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (c.effect || c.drop || c.ambJob || c.fireJob || c.fireLeave){
        S.junctions.releaseNode(c);
        c.active = false;
        c.effect = null;
        c.drop = 0;
        c.ambJob = null;
        c.fireJob = null;
        c.fireLeave = null;
        c.speed = 0;
        c.grace = 0;
        dirtyCars = true;
      }
    }
    if (dirtyCars) S.instances.writeCars();
  }


  const _gapGrid = new Map(), _gapUsed = [];
  const _userGrid = new Map(), _userUsed = [];
  function updateCars(dt, player, camera, warm){
    const cars = S.cars;
    if (!warm && !S.seeding) S.dispatch.step(player);
    const px = player ? player.x : 49, pz = player ? player.z : 47;
    const tick = (S._carTick = ((S._carTick || 0) + 1));
    const bucket = tick % FAR_BUCKETS;
    const fullStep = !!(warm || S.seeding);

    /* 前车间距（用上一帧位置）：复用整数键空间桶，远景及视野外车分桶降频节省大量 CPU */
    const GAP_CELL = 20;
    for (let i = 0; i < _gapUsed.length; i++) _gapUsed[i].length = 0;
    _gapUsed.length = 0;
    let crashedCount = 0;
    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active) continue;
      if (car.effect?.crashed && !car.effect.exploded) crashedCount++;
      const dx = car.x - px, dz = car.z - pz;
      const d2 = dx * dx + dz * dz;
      const visCar = !S.viewValid || S.instances.inView(car.x, car.z, car.highway ? 10 : 6, (car.y || 0) + 1.5);
      const isNear = d2 <= 65 * 65 || (visCar && (d2 <= NEAR_SIM_R2 || (car.highway && d2 <= 290 * 290)));
      car._near = isNear;
      car._d2 = d2;
      if (fullStep || isNear || car.highway || car.effect || car.drop || car.ambJob || car.fireJob){
        car._stepNow = true;
        car._stepDt = dt + (car._farDt || 0);
        car._farDt = 0;
      } else {
        car._farDt = (car._farDt || 0) + dt;
        if ((i & (FAR_BUCKETS - 1)) === bucket){
          car._stepNow = true;
          car._stepDt = Math.min(0.16, car._farDt);
          car._farDt = 0;
        } else {
          car._stepNow = false;
        }
      }
      const cx = Math.floor(car.x / GAP_CELL), cz = Math.floor(car.z / GAP_CELL);
      car._gcx = cx; car._gcz = cz;
      if (car._yawCached !== car.yaw){
        car._fx = Math.sin(car.yaw);
        car._fz = Math.cos(car.yaw);
        car._yawCached = car.yaw;
      }
      const k = ((cx + 2048) * 4096) + (cz + 2048);
      let a = _gapGrid.get(k);
      if (!a){ a = []; _gapGrid.set(k, a); }
      if (a.length === 0) _gapUsed.push(a);
      a.push(car);
    }
    S._crashedCount = crashedCount;
    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active || !car._stepNow) continue;
      let best = 999;
      if (!car.highway) (car._nearBodies || (car._nearBodies=[])).length=0;
      const cx = car._gcx, cz = car._gcz;
      for (let ix = cx - 1; ix <= cx + 1; ix++){
        const row = (ix + 2048) * 4096;
        for (let iz = cz - 1; iz <= cz + 1; iz++){
          const list = _gapGrid.get(row + (iz + 2048));
          if (!list || !list.length) continue;
          const g = S.junctions.leaderGap(car, list);
          if (g < best) best = g;
        }
      }
      car.gap = best;
    }

    /* 高架前车间距（沿闭环顺序，复用排序数组零 GC） */
    for (let i = 0; i < S.highways.length; i++){
      const loop = S.highways[i];
      if (loop.gates) for (const {node} of loop.gates){
        const c = node.clearing;
        if (!c) continue;
        const now = S ? S.simTime : 0;
        const cFx = c._fx !== undefined ? c._fx : Math.sin(c.yaw);
        const cFz = c._fz !== undefined ? c._fz : Math.cos(c.yaw);
        const past = (c.x - node.x) * cFx + (c.z - node.z) * cFz;
        if ((c.speed || 0) < 0.25){
          if (node.clearingStallAt == null) node.clearingStallAt = now;
        } else {
          node.clearingStallAt = null;
        }
        const stalled = node.clearingStallAt != null && now - node.clearingStallAt > 3.2;
        const expired = node.clearingAt != null && now - node.clearingAt > 12;
        if (!c.active || c.effect?.crashed || Math.abs(c.y) > 1.9 ||
            past > 3.6 + c.length3 * .5 || stalled || expired ||
            dist2(c.x, c.z, node.x, node.z) > (7.8 + c.length3 * .5) ** 2){
          node.clearing = null;
          node.clearingAt = null;
          node.clearingStallAt = null;
        }
      }
      const list = loop._cars || (loop._cars = []);
      list.length = 0;
      for (let k = STREET_CARS; k < cars.length; k++){
        const c = cars[k];
        if (c.active && c.highway && c.loop === loop) list.push(c);
      }
      if (list.length > 1){
        list.sort(function(a, b){ return a.s - b.s; });
        const lastIdx = loop.open ? list.length - 1 : list.length;
        for (let k = 0; k < lastIdx; k++){
          const a = list[k], b = list[(k + 1) % list.length];
          let gap = b.s - a.s;
          if (!loop.open && k === list.length - 1) gap += loop.total;
          a.gap = Math.min(a.gap, gap - .5 * (a.length3 + b.length3));
        }
      }
    }

    // 近景与远景从同一份动态人口查询过街者。预热车流时没有活动的行人。
    const users=warm||S.seeding?null:roadUsers();
    const hasUsers=users&&users.length>0;
    const USER_CELL = 24;
    if (hasUsers){
      for (let i = 0; i < _userUsed.length; i++) _userUsed[i].length = 0;
      _userUsed.length = 0;
      for (let i = 0; i < users.length; i++){
        const u = users[i];
        const ux = Math.floor(u.x / (USER_CELL * 40)), uz = Math.floor(u.y / (USER_CELL * 40));
        const k = ((ux + 2048) * 4096) + (uz + 2048);
        let a = _userGrid.get(k);
        if (!a){ a = []; _userGrid.set(k, a); }
        if (a.length === 0) _userUsed.push(a);
        a.push(u);
      }
    }
    const hasDamage = RoadDamage.count > 0;
    for (let i = 0; i < cars.length; i++){
      const car = cars[i];
      if (!car.active || !car._stepNow) continue;
      const stepDt = car._stepDt;
      if (car.effect?.crashed && (G.inBuilding || BAYRAIL.active() || G.inPipe)) continue;
      if (hasDamage){
        const hole = RoadDamage.gap(car.x, car.z, car.y);
        if (hole){
          const mesh = S.meshes?.carGeo && (S.meshes.carGeo[car.type] || S.meshes.carGeo.sedan);
          if (!warm && !S.seeding && car.y > 1.8 && mesh && typeof CITYIMPACT !== 'undefined' && CITYIMPACT.dropCar(car, mesh, hole)) continue;
          car.drop = (car.drop || 0) + stepDt;
          if (car.drop > 1.65){ S.junctions.releaseNode(car); if (car.effect) car.effect.lost = true; car.active = false; car.drop = 0; car.effect = null; }
          continue;
        }
        car.drop = 0;
        const reach = car.length3 * .5 + .65;
        const farReach = reach + Math.min(18, Math.max(4, car.speed * 0.9));
        const aheadHole = !car.effect?.crashed && RoadDamage.gap(car.x + car._fx * reach, car.z + car._fz * reach, car.y);
        const warnHole = !aheadHole && !car.effect?.crashed && RoadDamage.gap(car.x + car._fx * farReach, car.z + car._fz * farReach, car.y);
        if (aheadHole){
          const fresh = typeof G !== 'undefined' && aheadHole.born != null && G.t - aheadHole.born < 1.05 && car.speed > 9.5;
          if (!fresh) car.gap = Math.min(car.gap ?? 999, 0.15);
        } else if (warnHole){
          car.gap = Math.min(car.gap ?? 999, Math.max(0.5, farReach - reach));
        }
      }
      if (hasUsers && car._d2 < 140 * 140 && !car.effect?.slipT){
        const ux = Math.floor(car.x / USER_CELL), uz = Math.floor(car.z / USER_CELL);
        const cx40 = car.x * 40, cz40 = car.z * 40, cl40 = car.length3 * 40, cw40 = car.width3 * 40, cs40 = car.speed * 40;
        for (let ix = ux - 1; ix <= ux + 1; ix++){
          const row = (ix + 2048) * 4096;
          for (let iz = uz - 1; iz <= uz + 1; iz++){
            const ulist = _userGrid.get(row + (iz + 2048));
            if (!ulist || !ulist.length) continue;
            const gap = trafficGap(ulist, cx40, cz40, car.y, car._fx, car._fz, cl40, cw40, cs40) / 40;
            if (gap < car.gap) car.gap = gap;
          }
        }
      }
      const carMesh = S.meshes && S.meshes.carGeo && (S.meshes.carGeo[car.type] || S.meshes.carGeo.sedan);
      const ridingThis = !warm && !S.seeding && typeof rat !== 'undefined' && rat.rideCar === car;
      const oldRideX = ridingThis ? car.x : 0, oldRideZ = ridingThis ? car.z : 0;
      const oldRideYaw = ridingThis ? car.yaw + (car.effect?.skid || 0) : 0;
      if (!warm && !S.seeding && (car._d2 < 24 * 24 || car.effect || ridingThis || car.fireJob || car.ambJob) && carMesh &&
          TrafficContact.traffic(car, carMesh, stepDt)){
        if (ridingThis) TrafficContact.carryRider(car, oldRideX, oldRideZ, oldRideYaw, carMesh);
        continue;
      }
      if (!warm && !S.seeding && car._d2 < 32 * 32)
        CONTACT3.remember(car, car.x * 40, car.z * 40, car.yaw + (car.effect?.skid || 0));
      if (car.highway){
        S.driving.stepHighwayCar(car, stepDt, car._near);
        car.grace = Math.max(0, (car.grace || 0) - stepDt);
        if (ridingThis)
          TrafficContact.carryRider(car, oldRideX, oldRideZ, oldRideYaw, carMesh);
        continue;
      }
      S.driving.stepStreetTraffic(car, stepDt, player);
      const tunnelY=tunnelHeight(car,car.x,car.z);
      if(tunnelY!=null)car.y=tunnelY+.0015;
      car.grace = Math.max(0, (car.grace || 0) - stepDt);
      if (ridingThis)
        TrafficContact.carryRider(car, oldRideX, oldRideZ, oldRideYaw, carMesh);
    }
    // 红绿灯失灵路口：检测交叉抢行车辆并触发连环碰撞
    if (!warm && !S.seeding && S.brokenSignalNodes && S.brokenSignalNodes.length && S.meshes && S.meshes.carGeo &&
        !(typeof G !== 'undefined' && (G.over || G.inBuilding || G.floor || G.inPipe))){
      for (let bi = 0; bi < S.brokenSignalNodes.length; bi++){
        const bn = S.brokenSignalNodes[bi];
        if (!bn.signalBroken || !bn.signalFromRat) continue;
        const zoneR = (bn.clearR || 3.4) + 2.2;
        const zoneR2 = zoneR * zoneR;
        const near = [];
        const gcx = Math.floor(bn.x / GAP_CELL), gcz = Math.floor(bn.z / GAP_CELL);
        for (let ix = gcx - 1; ix <= gcx + 1; ix++){
          const row = (ix + 2048) * 4096;
          for (let iz = gcz - 1; iz <= gcz + 1; iz++){
            const list = _gapGrid.get(row + (iz + 2048));
            if (!list) continue;
            for (let k = 0; k < list.length; k++){
              const c = list[k];
              if (!c.active || (c.highway && Math.abs(c.y || 0) >= 1.8)) continue;
              if (dist2(c.x, c.z, bn.x, bn.z) <= zoneR2) near.push(c);
            }
          }
        }
        for (let a = 0; a < near.length; a++){
          const c1 = near[a];
          for (let b = a + 1; b < near.length; b++){
            const c2 = near[b];
            if (c1.effect?.crashed && c2.effect?.crashed) continue;
            if ((c1.speed || 0) < 0.5 && (c2.speed || 0) < 0.5) continue;
            if (Math.abs((c1.y || 0) - (c2.y || 0)) > 1.2) continue;
            const cosYaw = Math.cos(c1.yaw - c2.yaw);
            if (cosYaw > 0.72 && !c1.effect?.crashed && !c2.effect?.crashed) continue;
            if (bodyDepth(c1, c1.x, c1.z, c1.yaw, c2) <= 0.05) continue;
            const m1 = S.meshes.carGeo[c1.type] || S.meshes.carGeo.sedan;
            const m2 = S.meshes.carGeo[c2.type] || S.meshes.carGeo.sedan;
            const runCrash = () => {
              TrafficContact.crashTraffic(c1, m1, !!bn.signalFromRat, 'car');
              TrafficContact.crashTraffic(c2, m2, !!bn.signalFromRat, 'car');
            };
            if (typeof Evidence !== 'undefined') Evidence.within(bn.signalCause || (bn.signalFromRat && typeof rat !== 'undefined' ? rat : null), runCrash);
            else runCrash();
            if (typeof addText === 'function' && typeof rat !== 'undefined' && dist2(bn.x, bn.z, rat.x / 40, rat.y / 40) < 35 * 35){
              addText(bn.x * 40, bn.z * 40 - 44, '信号失灵连环撞车！', '#ff9b52', 17);
            }
            break;
          }
        }
      }
    }
  }

  function dispose(){
    if (!S) return;
    S.instances.dispose();
    S = null;
  }

  function build(scene, city=CITY3D){
    dispose();

    S = {
      group: new THREE.Group(),
      city: city,
      rng: mulberry32(hashStr('citylife|' + (city.stats ? JSON.stringify(city.stats().seed || 0) : '') + '|2.0') || 0x9e3779b9),
      simTime: 0,
      wf: 1,
      ready: false,
      inited: false,
      paused: false,
      lastPlayer: null,
      camera: null,
      viewValid: false,
      cars: [],
      highways: [],
      meshes: {},
      textures: [],
      audit: newTrafficAudit(),
      seeding: false,
      benches: []
    };

    S.group.name='city20:life';
    S.net = buildPolyNetwork(city);
    S.sites=streetSites(city,S.net,{ground:MAP.ground,roomFor:CG3.roomFor,space:STREET_SPACE,rng:S.rng,OPEN_Y});
    S.obstructions=streetHazards(S,projectOnLine,()=>Evidence.active);
    S.highways=buildHighwayLoops(city,S.net.nodes);
    const riding=car=>rat.rideCar===car;
    const inView=(x,z,r,y)=>S.instances.inView(x,z,r,y);
    S.junctions=intersections(S,{lanes:LaneGraph,state:G,gapGrid:_gapGrid});
    S.population=trafficPopulation(S,{
      lanes:LaneGraph, hour:()=>DAY3.hour, riding, inView, districtKindAt:S.sites.districtKindAt,
      releaseNode:S.junctions.releaseNode
    });
    S.population.buildLineBuckets(city);

    S.instances=streetInstances(S,{
      streetActors:WorldManager.streetActors, clock:()=>G.t, contact:CONTACT3,
      inHall:TIDE_MARINA.inHall, tunnelHeight
    });
    const service=rescueService({
      clock:()=>G.t, buildingAt:city.buildingAt, ruined:CITYBREACH.ruined,
      horn:()=>sfx.horn(), addText, douse:TideFire.douse
    });
    S.driving=streetDriving(S,{
      lanes:LaneGraph, state:G, playerBody:rat, intersections:S.junctions, gapGrid:_gapGrid,
      service, riding, inView:S.instances.inView, stopBroken,
      onStreet:()=>!G.inBuilding && !G.floor && !rat.deck && !BAYRAIL.active(),
      marinaX:TIDE_MARINA_FORM.streetX
    });
    S.dispatch=roadDispatch({
      edges:S.net.edges, cars:S.cars, lanes:LaneGraph, clock:()=>G.t,
      walkHeight:city.walkHeightAt, inView:S.instances.inView, edgeY, laneClearance,
      polySpawnClear:S.population.polySpawnClear, placeStreetCar:S.population.placeStreetCar,
      notify:(x,z,text,color)=>addText(x*40,z*40-66,text,color,15)
    });
    S.ready = true;
    return S.group;
  }

  function newTrafficAudit(){
    return {carSpawns:0,carInView:0,carMinDist:999,carRecycle:0,carRecycleMin:999};
  }

  function respawnAll(player, camera){
    S.instances.prepareView(camera);
    S.audit=newTrafficAudit();
    S.playerRef=player;
    S.seeding = true;
    S.benches = []; S._benchSig = ''; S._benchGen = (S._benchGen || 0) + 1;
    clearHazards();
    for(const loop of S.highways)if(loop.gates)for(const g of loop.gates){g.node.clearing=null;g.node.clearingAt=null;g.node.clearingStallAt=null;}
    for (let i = 0; i < S.cars.length; i++){
      S.cars[i].active = false;
      S.cars[i].effect = null;
      S.cars[i].ambJob = null;
      S.cars[i].fireJob = null;
      S.cars[i].fireLeave = null;
    }
    S.population.initTraffic(player);
    S.lastPlayer = { x: player.x, z: player.z };
    warmup(14, player, camera);
    S.planT = TRAFFIC_PLAN_INTERVAL;
    S.seeding = false;
    syncBenches(player);
    S.instances.draw(0,true);
  }

  function warmup(seconds, player, camera){
    const steps = clamp(Math.ceil(seconds / 0.08), 80, 260);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++){
      S.simTime += dt;
      updateCars(dt, player, camera, true);
      for (let k = 0; k < S.sites.busStops.length; k++){
        const st = S.sites.busStops[k];
        if (st.arrival > 0) st.arrival = Math.max(0, st.arrival - dt);
        if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
      }
    }
    S.instances.draw(0,true);
  }

  function initLife(player, camera){
    respawnAll(player, camera);
    S.inited = true;
  }

  /* =========================================================
     12. 每帧 update
     ========================================================= */
  function weatherFactor(st){
    let w = st && st.weather;
    if (!w && typeof G !== 'undefined' && G.weather) w = G.weather;
    const type = typeof w === 'string' ? w : (w && (w.type || w.kind));
    S.weatherType = type || 'clear';
    S.wet = (type === 'rain' || type === 'storm' || type === 'snow');
    if (type === 'rain' || type === 'storm') return 0.86;
    if (type === 'snow') return 0.80;
    if (type === 'fog') return 0.90;
    if (type === 'gale') return 0.82;
    return 1;
  }

  function update(dt, camera, st){
    if (!S || !S.group) return;
    st = st || {};
    const indoor = !!st.indoor;
    if (indoor){
      S.group.visible = false;
      S.paused = true;
      S.indoor = true;
      return;
    }
    S.group.visible = true;
    S.indoor = false;
    if(S.inited && (st.paused || typeof G3!=='undefined' && G3.paused ||
        typeof G!=='undefined' && (!G.running || G.over))){
      S.paused = true;
      return;
    }
    S.paused = false;
    dt = clamp(num(dt, 0.016), 0, 0.06);
    if (dt <= 0) return;

    let player = st.player;
    if (!player || !isFinite(player.x) || !isFinite(player.z)){
      player = S.lastPlayer || { x: 49, z: 47 };
    }
    S.playerRef = player;
    S.wf = weatherFactor(st);

    S.instances.prepareView(camera);

    if (!S.inited){
      initLife(player, camera);
      return;
    }

    // 全域统一车流：玩家瞬移/跨区不会重置车流，车辆继续在全城各条道路上行驶。
    if (S.lastPlayer){
      S.lastPlayer.x = player.x; S.lastPlayer.z = player.z;
    } else {
      S.lastPlayer = { x: player.x, z: player.z };
    }

    S.simTime += dt;
    for (let i = 0; i < S.sites.busStops.length; i++){
      const st = S.sites.busStops[i];
      if (st.arrival > 0) st.arrival = Math.max(0, st.arrival - dt);
      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
    }
    if (!S.benchOrigin || dist(player.x, player.z, S.benchOrigin.x, S.benchOrigin.z) > 18){
      syncBenches(player);
    }
    if (!S.seeding) S.population.planTraffic(dt, player, false);
    updateCars(dt, player, camera, false);
    S.instances.draw(dt);
  }

  /* =========================================================
     13. 统计
     ========================================================= */
  function countDrawCalls(){
    if (!S || !S.group || !S.group.visible) return 0;
    let n = 0;
    S.group.traverse(function(o){
      if (o.isMesh && o.visible && o.count !== 0) n++;
    });
    return n;
  }

  function stats(){
    const out = {
      version: VERSION,
      built: !!(S && S.group),
      visible: !!(S && S.group && S.group.visible),
      paused: S ? !!S.paused : true,
      indoor: S ? !!S.indoor : false,
      cars: 0, streetCars: 0, highwayCars: 0,
      pedestrians: 0, peds: 0,
      nearCars: 0, closeCars: 0,
      nearPeds: 0, closePeds: 0,
      carBands: { r40: 0, r60: 0, r80: 0, r100: 0 },
      pedBands: { r40: 0, r60: 0, r80: 0, r100: 0 },
      nearRadius: NEAR_R, closeRadius: CLOSE_R,
      carTypes: { sedan: 0, taxi: 0, van: 0, truck: 0, bus: 0, container: 0, pickup: 0 },
      byClass: { highway: 0, expressway: 0, arterial: 0, street: 0, local: 0, ramp: 0 },
      avgSpeedByClass: {},
      carTypesByDistrict: {},
      roadClasses: {},
      identities: { office: 0, tourist: 0, worker: 0, runner: 0, fisher: 0, child: 0, resident: 0, shopper: 0 },
      identitiesByDistrict: {},
      identityLabels: IDENTITY_LABEL,
      pedPaths: { walk: 0, open: 0, post: 0, ring: 0 },
      byDistrict: {},
      anchorPeds: 0, streetPeds: 0, sitting: 0, queueing: 0, browsing: 0,
      carrying: 0, playing: 0, pets: 0, phones: 0,
      benches: 0, busStops: 0, anchorSites: 0,
      deck: { cars: 0, maxDeviation: 0, minY: 0, maxY: 0 },
      drawCalls: countDrawCalls(),
      netMode: S && S.net ? S.net.mode : 'none',
      edges: S && S.net ? S.net.edges.length : 0,
      nodes: S && S.net ? S.net.nodes.length : 0,
      roadLines: S && S.net && S.net.lines ? S.net.lines.length : 0,
      intersections: S && S.net ? (S.net.intersections || 0) : 0,
      walkPaths: S?.sites.walkPaths.length ?? 0,
      highways: S ? S.highways.length : 0,
      maxCars: MAX_CARS, maxPeds: PED_CAPACITY,
      simTime: S ? +S.simTime.toFixed(2) : 0,
      spawn: null
    };
    if (!S) return out;
    if (S.net && S.net.lines){
      for (let i = 0; i < S.net.lines.length; i++){
        const c = S.net.lines[i].cls || 'street';
        out.roadClasses[c] = (out.roadClasses[c] || 0) + 1;
      }
    }
    const p = S.playerRef || S.lastPlayer || { x: 49, z: 47 };
    const speedSum = {}, speedN = {};
    out.deck.minY = 999; out.deck.maxY = -999;
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (!c.active) continue;
      out.cars++;
      if (c.highway) out.highwayCars++; else out.streetCars++;
      if (out.carTypes[c.type] != null) out.carTypes[c.type]++;
      const dk = normDistrict(c.dkind);
      if (!out.carTypesByDistrict[dk]) out.carTypesByDistrict[dk] = { sedan: 0, taxi: 0, van: 0, truck: 0, bus: 0, container: 0, pickup: 0 };
      out.carTypesByDistrict[dk][c.type] = (out.carTypesByDistrict[dk][c.type] || 0) + 1;
      const cc = c.cls || 'street';
      if (out.byClass[cc] != null) out.byClass[cc]++;
      speedSum[cc] = (speedSum[cc] || 0) + (c.cruise || c.speed || 0);
      speedN[cc] = (speedN[cc] || 0) + 1;
      if (c.highway){
        out.deck.cars++;
        const dy = c.deckY != null ? c.deckY : (c.loop ? c.loop.y : c.y);
        const dev = Math.abs(c.y - dy);
        if (dev > out.deck.maxDeviation) out.deck.maxDeviation = dev;
        if (c.y < out.deck.minY) out.deck.minY = c.y;
        if (c.y > out.deck.maxY) out.deck.maxY = c.y;
      }
      const d = dist(c.x, c.z, p.x, p.z);
      if (d <= NEAR_R) out.nearCars++;
      if (d <= CLOSE_R) out.closeCars++;
      if (d <= 40) out.carBands.r40++;
      if (d <= 60) out.carBands.r60++;
      if (d <= 80) out.carBands.r80++;
      if (d <= 100) out.carBands.r100++;
    }
    for (const k in speedSum) out.avgSpeedByClass[k] = +(speedSum[k] / speedN[k]).toFixed(2);
    if (out.deck.cars === 0){ out.deck.minY = 0; out.deck.maxY = 0; }
    out.deck.maxDeviation = +out.deck.maxDeviation.toFixed(3);
    out.deck.minY = +out.deck.minY.toFixed(2);
    out.deck.maxY = +out.deck.maxY.toFixed(2);

    const liveNpcs = WorldManager.streetActors().npcs;
    for (let i = 0; i < liveNpcs.length; i++){
      const n = liveNpcs[i];
      if (!n || n.dead || n.floor === 1) continue;
      const nx = n.x / 40, nz = n.y / 40;
      const dkind = S.sites.districtKindAt(nx, nz);
      const qdk = normDistrict(dkind);
      const ident = n.kind || 'walker';
      out.pedestrians++;
      out.peds++;
      if (out.identities[ident] != null) out.identities[ident]++;
      if (!out.identitiesByDistrict[qdk]) out.identitiesByDistrict[qdk] = {};
      out.identitiesByDistrict[qdk][ident] = (out.identitiesByDistrict[qdk][ident] || 0) + 1;
      out.byDistrict[dkind] = (out.byDistrict[dkind] || 0) + 1;
      if (n.post) out.anchorPeds++; else out.streetPeds++;
      if ((n.seatMix || 0) > .5) out.sitting++;
      if (n.post && n.post.type === 'queue') out.queueing++;
      if (n.post && n.post.type === 'browse') out.browsing++;
      if (!n.dropped && n.look?.prop === 'crate') out.carrying++;
      if (n.post && n.post.type === 'play') out.playing++;
      if (n.pet) out.pets++;
      if (n.activity === 'phoneCheck') out.phones++;
      const d = dist(nx, nz, p.x, p.z);
      if (d <= NEAR_R) out.nearPeds++;
      if (d <= CLOSE_R) out.closePeds++;
      if (d <= 40) out.pedBands.r40++;
      if (d <= 60) out.pedBands.r60++;
      if (d <= 80) out.pedBands.r80++;
      if (d <= 100) out.pedBands.r100++;
    }
    out.benches = S.benches.length;
    out.busStops = S.sites.busStops.length;
    out.anchorSites = S.sites.anchors.length;
    out.drawn = {
      dogs: S.meshes.pedDog ? S.meshes.pedDog.count : 0,
      phones: S.meshes.pedPhone ? S.meshes.pedPhone.count : 0,
      umbrellas: S.meshes.pedUmbrella ? S.meshes.pedUmbrella.count : 0,
      benches: S.meshes.benchMesh ? S.meshes.benchMesh.count : 0,
      busSigns: S.meshes.busSignFace ? S.meshes.busSignFace.count : 0
    };
    out.spawn = {
      carSpawns: S.audit.carSpawns, carInView: S.audit.carInView,
      carMinDist: +S.audit.carMinDist.toFixed(1),
      carRecycle: S.audit.carRecycle, carRecycleMin: +S.audit.carRecycleMin.toFixed(1),
    };
    const lineCovered = new Set();
    let slowStreet = 0, movingStreet = 0, streetSpeedSum = 0, hwSpeedSum = 0, hwMoving = 0;
    let hotLines = 0, hotCars = 0, hotSlow = 0;
    if (S.lines) for (const b of S.lines) if (b.hot) hotLines++;
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (!c.active) continue;
      if (c.highway){ hwSpeedSum += c.speed || 0; hwMoving++; continue; }
      if (c.effect?.crashed) continue;
      const lid = c.edge ? c.edge.roadId : c.lineId;
      if (lid) lineCovered.add(lid);
      movingStreet++; streetSpeedSum += c.speed || 0;
      if ((c.speed || 0) < 1.2) slowStreet++;
      if (c.edge && c.edge._hot){ hotCars++; if ((c.speed || 0) < 1.2) hotSlow++; }
    }
    out.traffic = {
      phase: S.planPhase || 'day',
      rush: !!S.planRush, lines: S.lines ? S.lines.length : 0, coveredLines: lineCovered.size,
      hotLines, hotCars, hotSlow,
      targetStreet: S.zones ? S.zones.reduce(function(n, z){ return n + z.target; }, 0) : 0,
      activeStreet: out.streetCars, activeHighway: out.highwayCars,
      avgStreetSpeed: movingStreet ? +(streetSpeedSum / movingStreet).toFixed(2) : 0,
      avgHighwaySpeed: hwMoving ? +(hwSpeedSum / hwMoving).toFixed(2) : 0,
      slowStreet: slowStreet, audit: S.trafficAudit || null,
      zoneTargets: S.zones ? Object.fromEntries(S.zones.map(function(z){ return [z.id, z.target]; })) : {}
    };
    return out;
  }

  function debug(){
    const out = {
      stats: stats(),
      highways: S ? S.highways.map(function(h){ return { id: h.id, total: +h.total.toFixed(1), points: h.n, cars: h._n || 0 }; }) : [],
      player: S && S.playerRef ? { x: +S.playerRef.x.toFixed(2), z: +S.playerRef.z.toFixed(2) } : null,
      anchors: S ? S.sites.anchors.map(function(a){ return { id: a.id, type: a.type, post: a.postType, identity: a.identity, x: +a.x.toFixed(1), z: +a.z.toFixed(1), yaw: +(a.yaw || 0).toFixed(2), filler: a.fillerId, district: a.district, bench: !!a.bench }; }) : [],
      busStops: S ? S.sites.busStops.map(function(s){ return { id: s.id, x: +s.x.toFixed(1), z: +s.z.toFixed(1), yaw: +s.yaw.toFixed(2), district: s.district, arrival: +(s.arrival||0).toFixed(2) }; }) : [],
      cars: [], highwayCars: [], peds: [], carDists: [], pedDists: [], carAll: [], pedAll: []
    };
    if (S){
      for (let i = 0; i < S.cars.length; i++){
        const c = S.cars[i];
        if (!c.active) continue;
        const rec = { id: c.id, x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2), type: c.type, highway: !!c.highway, deck: c.loop ? c.loop.id : null, s: +(c.s || 0).toFixed(1) };
        if (c.highway){ if (out.highwayCars.length < 40) out.highwayCars.push(rec); }
        else if (out.cars.length < 12) out.cars.push(rec);
      }
      const pp = S.playerRef || { x: 49, z: 47 };
      for (let i = 0; i < S.cars.length; i++){
        const c = S.cars[i];
        if (!c.active) continue;
        out.carDists.push(+dist(c.x, c.z, pp.x, pp.z).toFixed(1));
        let nd = 0;
        if (!c.highway && c.edge && c.dir){
          const ln = laneOf(c.edge, c.dir);
          nd = Math.min(c.s || 0, ln.total - (c.s || 0));
        }
        out.carAll.push({ id: c.id, x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2), deckY: c.deckY != null ? +c.deckY.toFixed(2) : (c.loop ? +c.loop.y.toFixed(2) : null), yaw: +c.yaw.toFixed(3), speed: +(c.speed || 0).toFixed(2), cruise: +(c.cruise || 0).toFixed(2), mode: c.mode || '', type: c.type, color: c.colorHex || 0, dkind: c.dkind || '', zone: c.edge ? c.edge._zone : (c.zone || null), lineId: c.edge ? c.edge.roadId : (c.lineId || null), homeDistrict: c.homeDistrict || null, cls: c.cls || '', nodeDist: +nd.toFixed(1), highway: !!c.highway, deck: c.loop ? c.loop.id : null, active: !!c.active, busHold: +(c.busHold || 0).toFixed(2) });
      }
      out.carDists.sort(function(a, b){ return a - b; });
      const liveNpcs = WorldManager.streetActors().npcs;
      for (let i = 0; i < liveNpcs.length; i++){
        const n = liveNpcs[i];
        if (!n || n.dead || n.floor === 1) continue;
        const nx = n.x / 40, nz = n.y / 40, ny = S.city.walkHeightAt?.(nx, nz) || 0;
        out.pedDists.push(+dist(nx, nz, pp.x, pp.z).toFixed(1));
        const rec = { id: n.id, x: +nx.toFixed(2), y: +ny.toFixed(2), z: +nz.toFixed(2), yaw: +(PI / 2 - (n.ang || 0)).toFixed(3), identity: n.kind, kind: S.sites.districtKindAt(nx, nz), open: !!n.post?.points, wait: +(n.restT || 0).toFixed(2), postType: n.post ? n.post.type : null, routine: n.routine?.id, pose: (n.seatMix || 0) > .5 ? 'sit' : 'stand', phone: n.activity === 'phoneCheck', pet: !!n.pet, crate: !n.dropped && n.look?.prop === 'crate', arrived: true, anchorId: n.anchorId || null };
        out.pedAll.push(rec);
        if (out.peds.length < 12) out.peds.push({ id: rec.id, x: rec.x, y: rec.y, z: rec.z, yaw: rec.yaw, identity: rec.identity, kind: rec.kind, open: rec.open, wait: rec.wait });
      }
      out.pedDists.sort(function(a, b){ return a - b; });
    }
    return out;
  }

  /* ---------------- 导出 ---------------- */
  function focus(player){
    if (!S || !player) return;
    S.lastPlayer = { x: player.x, z: player.z };
    S.playerRef = player;
    syncBenches(player);
  }

  return {
    build: build,
    update: update,
    stats: stats,
    debug: debug,
    placeAnchors: ()=>S ? S.sites.anchors.concat(S.sites.busQueueAnchors(stopBroken)) : [],
    peopleGeometry: ()=>S?.meshes?.pedGeo,
    inView: (x,z,y=0,radius=1.6)=>!!S && S.instances.inView(x,z,radius,y+1),
    setActorModels(models){ if(S)S.models=models; },
    crossingBusy(conflict, ox, oz, rad, height = 0){
      if(!S)return false;
      for(const c of S.cars){
        if(!c.active || Math.abs((c.y || 0) - height) > 1.25)continue;
        if(ox != null && rad != null && (Math.abs(c.x-ox)>rad || Math.abs(c.z-oz)>rad))continue;
        const g=S.meshes.carGeo[c.type]||S.meshes.carGeo.sedan;
        if(conflict(c.x*40,c.z*40,Math.sin(c.yaw),Math.cos(c.yaw),c.speed*40,
            g.len*(c.scale||1)*40,g.wid*(c.scale||1)*40))return true;
      }
      return false;
    },
    // 供音效/光效/事件等只读消费方遍历附近统一车辆。
    eachCarNear(x, z, r, fn){
      if(!S || !fn)return;
      const r2=r*r;
      for(const c of S.cars){
        if(!c.active)continue;
        const dx=c.x-x, dz=c.z-z;
        if(dx*dx+dz*dz>r2)continue;
        const p = c._api || (c._api = { ref:c });
        p.x=c.x*40; p.y=c.z*40; p.speed=(c.speed||0)*40; p.kind=c.type;
        p.crashed=!!(c.effect?.crashed); p.exploded=!!(c.effect?.exploded);
        fn(p);
      }
    },
    anyCarNear(x, z, r){
      if(!S)return false;
      const r2=r*r;
      for(const c of S.cars){
        if(!c.active || c.effect?.crashed)continue;
        const dx=c.x-x, dz=c.z-z;
        if(dx*dx+dz*dz<=r2)return true;
      }
      return false;
    },
    countBurning(){
      if(!S)return 0;
      let n=0;
      for(const c of S.cars) if(c.active && c.effect?.crashed && !c.effect.exploded && c.effect.burning>0) n++;
      return n;
    },
    vehicleModel: kind=>S?.meshes?.carGeo?.[kind],
    hasCrashedCars: ()=>!!(S && S._crashedCount > 0),
    // 供跳跃踩车顶、车底破坏等实时读取附近统一车流车辆与对应网格参数。
    nearCars(x, z, r, fn){
      if(!S || !fn || !S.meshes?.carGeo)return;
      const r2=r*r;
      for(const c of S.cars){
        if(!c.active)continue;
        const dx=c.x-x, dz=c.z-z;
        if(dx*dx+dz*dz>r2)continue;
        fn(c, S.meshes.carGeo[c.type] || S.meshes.carGeo.sedan);
      }
    },
    // 只取与落点同层的车辆。飞出车道的车辆交由坠落模拟单独绘制。
    impactCars(x,y,z,r,hit){
      if(!S)return;
      for(const c of S.cars){
        if(c.active && Math.abs(c.y-y)<1.12 && Math.hypot(c.x-x,c.z-z)<r+.55)
          hit(c,S.meshes.carGeo[c.type] || S.meshes.carGeo.sedan);
      }
    },
    markHazard: (x,z,r,y)=>S?.obstructions.markHazard(x,z,r,y),
    clearHazards: clearHazards,
    callAmbulance: (x,z,victim)=>!!S && S.dispatch.callAmbulance(x,z,victim),
    callFireTruck: (x,z,base,opts)=>!!S && S.dispatch.callFireTruck(x,z,base,opts),
    hasNet: ()=>!!(S && S.net && S.net.edges && S.net.edges.length),
    breakSignal: (x,z,fromRat,r)=>S?.obstructions.breakSignal(x,z,fromRat,r) ?? 0,
    restoreSignal: (x,z,r)=>S?.obstructions.restoreSignal(x,z,r) ?? 0,
    brokenSignals: ()=>S?.brokenSignalNodes ? S.brokenSignalNodes.slice() : [],
    hazards: ()=>S?.hazards ? S.hazards.slice() : [],
    respawn: respawnAll,
    focus: focus,
    dispose: dispose,
    VERSION: VERSION,
    MAX_CARS: MAX_CARS,
    MAX_PEDS: PED_CAPACITY
  };
})();

if (typeof window !== 'undefined') window.CL3 = CL3;
if (typeof module !== 'undefined' && module.exports) module.exports = CL3;
