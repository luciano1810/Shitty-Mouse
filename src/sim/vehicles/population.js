// 生成名额、车型、回收和分区权重。每个车位只由城市车流分配一次。
function trafficPopulation(S,{lanes,hour,riding,inView,districtKindAt,releaseNode}){
  const {STREET_CARS, HIGHWAY_CARS} = StreetCapacity;
  const {clamp, dist, dist2, wrap} = CityMath;
  const {ROAD_CLASS_INFO, highwayAt, laneOf, lanePos, polyAt} = lanes;
  const {TRAFFIC_PLAN_INTERVAL,PHASE_DENSITY,STREET_Y,edgeY,laneClearance,normDensityKind,normDistrict,bodyDepth} = RoadFlow;
  const _pA={}, _pC={}, _pD={};
  const TRAFFIC_SPAWN_BATCH = 4;
  const TRAFFIC_RETIRE_BATCH = 4;
  const TRAFFIC_MIN_SPAWN_DIST = 68;
  const TRAFFIC_SPAWN_VIEW_PAD = 8.5;
  const PHASE_TARGET = {
    'morning-early': 420,
    'morning-peak':  470,
    'day':           340,
    'evening-early': 470,
    'evening-late':  430,
    'night-early':   265,
    'night-late':    175
  };
  const REGION_DENSITY = { mainland: 1, sail: 0.9, cape: 0.72, 'cat-island': 0.28 };
  const CLASS_DENSITY = { arterial: 1.85, street: 1.05, local: 0.62, ramp: 0.35, highway: 1.3, expressway: 1.4 };
  const AIRPORT_SPAWN_CLEARANCE = 10;
  /* =========================================================
     3. 配色 / 身份
     ========================================================= */
  const DISTRICT_CAR_COLORS = {
    downtown: [0x1b2430, 0x263442, 0x38465a, 0x7a2020, 0x1d3a5c, 0xb8bcc2, 0x2e2f36, 0x5c6270],
    commercial: [0x8a2a4a, 0x2a6a8a, 0xc85a2a, 0xe0d8c8, 0x32323c, 0x5a2a6a, 0x2a8a6a],
    residential: [0x6a7a8a, 0x8a5a4a, 0x4a6a5a, 0xc8c0b0, 0x3a4a5a, 0x9a8a6a],
    industrial: [0x8a6a3a, 0x5a6a7a, 0xc8c8c0, 0x3a4a5a, 0x8a3a32, 0x6a6a62],
    waterfront: [0x2a5a7a, 0x8a3a3a, 0xd8d8d0, 0x3a5a5a, 0x8a7a4a],
    civic: [0x3a4a5a, 0x6a7a8a, 0xb8b0a0, 0x4a5a4a, 0x8a5a3a],
    oldtown: [0x8a8a80, 0x6a5a4a, 0x4a5a6a, 0x9a8a6a, 0x5a4a42, 0xb8b0a0]
  };

  const CAR_TYPE_WEIGHTS = {
    downtown: [['sedan', 0.32], ['taxi', 0.28], ['z4', 0.08], ['van', 0.12], ['truck', 0.07], ['pickup', 0.04], ['container', 0.03]],
    commercial: [['sedan', 0.18], ['taxi', 0.10], ['z4', 0.05], ['van', 0.29], ['truck', 0.22], ['pickup', 0.06], ['container', 0.02]],
    residential: [['sedan', 0.35], ['taxi', 0.04], ['z4', 0.03], ['van', 0.24], ['truck', 0.08], ['pickup', 0.14], ['container', 0.02]],
    industrial: [['sedan', 0.08], ['taxi', 0.02], ['van', 0.18], ['truck', 0.28], ['pickup', 0.10], ['container', 0.30]],
    waterfront: [['sedan', 0.07], ['taxi', 0.03], ['z4', 0.07], ['van', 0.22], ['truck', 0.16], ['pickup', 0.31], ['container', 0.10]],
    civic: [['sedan', 0.27], ['taxi', 0.12], ['z4', 0.04], ['van', 0.17], ['truck', 0.06], ['pickup', 0.06], ['container', 0.04]],
    oldtown: [['sedan', 0.38], ['taxi', 0.08], ['z4', 0.02], ['van', 0.24], ['truck', 0.08], ['pickup', 0.10], ['container', 0.02]]
  };

  const Z4_COLORS = [0xf0f2f4, 0xd44f1a, 0x1e4c8a, 0xb52424, 0x22262e, 0xb2b8be];

  const CONTAINER_COLORS = [0x8a3a32, 0x2a6a72, 0xc07a3a, 0x3a5a7a, 0x6a7a5a, 0x9a8a6a, 0xb84a3a];
  /* =========================================================
     7. 生成 / 回收
     ========================================================= */
  function recordCar(x,z,player,y){
    if(S.seeding)return;
    const av=S.audit;
    av.carSpawns++;
    av.carMinDist=Math.min(av.carMinDist,dist(x,z,player.x,player.z));
    if(S.viewValid&&inView(x,z,2.4,y))av.carInView++;
  }

  const finishes={
    compact:[0x39b4ab,0xe97456,0x95c54f,0xf5bc40,0x829fd5],
    classic:[0xa92e28,0x228383,0x224069,0xe7ac5a,0x46816b],
    fastback:[0x296dba,0xb7212b,0xf08c26,0x343b48,0xb8c2cc],
    wagon:[0x23665d,0x9d3829,0x5b7697,0x384052,0xc7b69e],
    offroad:[0x57735a,0xe39537,0xbb4431,0xb2a079,0x2a4148],
    camper:[0x36a397,0xe7903d,0xb64842,0x4f8bb5],
    tipper:[0xe08a1d,0xb84827,0xe5b634],refuse:[0x379458,0x157b78,0x96b74a]
  };
  function pickCarType(dkind, cls){
    const dk = normDistrict(dkind);
    // 特殊功能车辆（油罐车/水泥搅拌车/洒水车）按道路等级和区特征自然出现（约 6%~9%）
    if (cls !== 'local'){
      const spRoll = S.rng();
      const spChance = (dk === 'industrial' || dk === 'waterfront') ? 0.09 : cls === 'arterial' || cls === 'highway' ? 0.075 : 0.055;
      if (spRoll < spChance){
        const k = spRoll / spChance;
        if (k < 0.36) return 'fuelTruck';
        if (k < 0.68) return 'concreteMixer';
        return 'waterTruck';
      }
    }
    /* 区特征优先：保证一眼能认出这是哪个区的车 */
    const pick = S.rng();
    // 沿用同一个随机样本，保留城区的出租车、集装箱和皮卡配额。
    if(cls!=='local'&&dk==='industrial'&&pick>=.62&&pick<.83)return pick<.758?'tipper':'refuse';
    if(dk==='waterfront'&&pick>=.52&&pick<.81)return pick<.68?'offroad':'camper';
    if(dk==='commercial'&&pick>=.48&&pick<.71)return pick<.63?'compact':cls==='local'?'wagon':'refuse';
    if(dk==='downtown'&&pick>=.58&&pick<.81)return pick<.697?'fastback':'compact';
    if(dk==='civic'&&pick>=.42&&pick<.68)return pick<.55?'wagon':'fastback';
    if(dk==='residential'&&pick<.41)return pick<.15?'wagon':pick<.247?'offroad':pick<.355?'compact':'camper';
    if(dk==='oldtown'&&pick<.39)return pick<.18?'classic':pick<.31?'compact':'wagon';
    if (dk === 'industrial' && cls !== 'local'){
      if (pick < 0.34) return 'container';
      if (pick < 0.62) return 'truck';
    } else if (dk === 'waterfront'){
      if (pick < 0.30) return 'pickup';
      if (pick < 0.52) return 'van';
    } else if (dk === 'downtown'){
      if (pick < 0.30) return 'taxi';
      if (pick < 0.58) return 'sedan';
    } else if (dk === 'commercial'){
      if (pick < 0.28) return 'van';
      if (pick < 0.48) return 'truck';
    } else if (dk === 'civic'){
      if (pick < 0.42) return 'sedan';
    }
    const table = CAR_TYPE_WEIGHTS[dk] || CAR_TYPE_WEIGHTS.downtown;
    const w = { sedan: 0, taxi: 0, van: 0, truck: 0, pickup: 0, container: 0 };
    for (let i = 0; i < table.length; i++) w[table[i][0]] = table[i][1];

    /* 道路等级决定车型：高架多箱货/卡车，支路多皮卡/面包，主干多出租 */
    if (cls === 'highway' || cls === 'expressway'){
      w.container += 0.15; w.truck += 0.08; w.van += 0.04;
      w.taxi *= 0.18; w.sedan *= 0.55; w.pickup *= 0.4;
    } else if (cls === 'arterial'){
      w.taxi += 0.04; w.container *= 1.1;
    } else if (cls === 'local'){
      w.pickup += 0.07; w.van += 0.05; w.truck *= 0.55; w.container *= 0.35;
    } else if (cls === 'street'){
      w.van += 0.03; w.container *= 0.75;
    }
    /* 区特征硬约束：工业一定有大车，滨水一定有皮卡，市中心一定有出租 */
    if (dk === 'industrial'){ w.container += 0.10; w.truck += 0.06; w.sedan *= 0.6; }
    if (dk === 'waterfront'){ w.pickup += 0.10; w.truck *= 0.8; w.container *= 0.8; }
    if (dk === 'downtown'){ w.taxi += 0.08; w.container *= 0.3; w.pickup *= 0.3; }
    if (dk === 'civic'){ w.container *= 0.4; }
    if (dk === 'commercial'){ w.van += 0.05; w.truck += 0.03; }
    if (dk === 'residential'){ w.sedan += 0.06; w.container *= 0.25; }

    for (const k in w) if (w[k] < 0) w[k] = 0;
    let sum = 0;
    for (const k in w) sum += w[k];
    if (sum <= 0) return 'sedan';
    let r = S.rng() * sum;
    for (const k in w){
      r -= w[k];
      if (r <= 0) return k;
    }
    return 'sedan';
  }

  function pickCarColor(dkind, type){
    const palette=finishes[type];
    if(palette)return palette[Math.floor(S.rng()*palette.length)];
    if (type === 'ambulance') return 0xf6f8fa;
    if (type === 'fireTruck') return 0xd6261d;
    if (type === 'z4') return Z4_COLORS[(S.rng() * Z4_COLORS.length) | 0];
    if (type === 'fuelTruck') return 0xd84632;
    if (type === 'concreteMixer') return 0xe39b28;
    if (type === 'waterTruck') return 0x2f8cc4;
    if (type === 'taxi') return 0xd8a83a;
    if (type === 'container') return CONTAINER_COLORS[(S.rng() * CONTAINER_COLORS.length) | 0];
    if (type === 'bus') return 0xffffff;
    if (type === 'pickup'){
      return ({ waterfront: 0xd8d8d0, industrial: 0x8a6a3a, residential: 0x6a7a8a, commercial: 0xc8c0b0 }[normDistrict(dkind)] || 0xd8d8d0);
    }
    const arr = DISTRICT_CAR_COLORS[normDistrict(dkind)] || DISTRICT_CAR_COLORS.downtown;
    return arr[(S.rng() * arr.length) | 0];
  }
  function sizeTraffic(car,edge,variation,maxClearance=null){
    // 每次重新出车都换一份定损记录。打滑动画结束、碰撞体被回收时仍属于同辆车。
    car.claimAsset={kind:car.type};
    const g=RoadFleet.dimensions[car.type];
    // 首次出车就固定比例，不随行驶中的路宽变化。后视镜也要留会车余量。
    const clr=maxClearance!=null?Math.min(laneClearance(edge),maxClearance):laneClearance(edge);
    const wide=car.highway||clr>=1.74;
    const special=g.cargo||car.type==='bus'||car.type==='container'||car.type==='fuelTruck'||car.type==='concreteMixer'||car.type==='waterTruck'||car.type==='ambulance'||car.type==='fireTruck';
    const nominal=special?(wide?RoadFleet.heavyScale:1.205):car.highway?1.34:wide?1.19:1;
    const maxWidth=car.highway?1.84:(clr-.065)/1.062;
    car.scale=Math.min(variation*nominal,maxWidth/g.wid);
    car.length3=g.len*car.scale;
    car.width3=g.wid*car.scale;
  }

  function polySpawnClear(edge, dir, s, self){
    // A car park is a destination. Keep moving traffic out of the lift crossing.
    if(edge.roadId==='bay-park')return false;
    const p = lanePos(edge, dir, s, _pD);
    for(const body of G.cars){
      if(body.lane&&dist2(body.lane.x,body.lane.z,p.x,p.z)<5.2*5.2)return false;
    }
    const airport = edge.a.airportSignal || edge.b.airportSignal;
    if (airport){
      const lane = laneOf(edge, dir);
      if ((dir > 0 ? edge.a : edge.b).airportSignal && s < AIRPORT_SPAWN_CLEARANCE ||
         (dir > 0 ? edge.b : edge.a).airportSignal && lane.total - s < AIRPORT_SPAWN_CLEARANCE) return false;
      if (!highwaySpace(self, p, STREET_Y)) return false;
    }
    for (let i = 0; i < S.cars.length; i++){
      const c = S.cars[i];
      if (!c.active || c === self || c.highway) continue;
      if (c.edge === edge && c.dir === dir && Math.abs((c.s || 0) - s) < .5 * (c.length3 || 3) + 6.8) return false;
      const d2 = dist2(c.x, c.z, p.x, p.z);
      if (d2 < 5.2 * 5.2) return false;
    }
    return true;
  }

  /* =========================================================
     7a. 全城统一车流：按城市早晚高峰分布生成，持续随机行驶（不传送）
     ========================================================= */
  function trafficPhase(){
    const h = hour();
    if (h >= 7.0 && h < 8.1) return 'morning-early';
    if (h >= 8.1 && h < 9.5) return 'morning-peak';
    if (h >= 9.5 && h < 17.0) return 'day';
    if (h >= 17.0 && h < 18.25) return 'evening-early';
    if (h >= 18.25 && h < 19.5) return 'evening-late';
    if (h >= 19.5 && h < 22.5) return 'night-early';
    return 'night-late';
  }
  function trafficRush(phase){
    const ph = phase || trafficPhase();
    return ph === 'morning-early' || ph === 'morning-peak' || ph === 'evening-early' || ph === 'evening-late';
  }
  function densityOfLine(b, phase){
    const table = PHASE_DENSITY[phase] || PHASE_DENSITY.day;
    const dens = table[b.kind] || 1;
    const reg = REGION_DENSITY[b.region] || 1;
    let cls = CLASS_DENSITY[b.cls] || 1;
    // 早晚高峰主干道和枢纽连接线承担通勤集散，额外加权
    const isRush = trafficRush(phase);
    if (isRush && b.cls === 'arterial') cls *= 1.38;
    const hotBoost = b.hot ? (phase === 'morning-peak' || phase === 'evening-early' ? 1.85 : (isRush ? 1.35 : 1.12)) : 1;
    return dens * reg * cls * (b.hub || 1) * hotBoost;
  }
  function buildLineBuckets(city){
    const byId = new Map();
    for (const e of S.net.edges){
      const id = e.roadId || ('edge-' + e.id);
      let b = byId.get(id);
      if (!b){
        const line = (S.net.lines || []).find(l => l.id === id);
        b = {
          id, cls: e.cls || 'street', dkind: e.dkind || 'downtown', kind: normDensityKind(e.dkind),
          district: e.district || null, region: e.region || 'mainland',
          edges: [], spawnEdges: [], length: 0, pts: line ? line.pts : null, cx: 0, cz: 0
        };
        b.zone = b.district || ('zone-' + b.kind);
        b.core = b.region === 'mainland' && (b.kind === 'downtown' || b.kind === 'commercial' || b.kind === 'civic');
        byId.set(id, b);
      }
      b.edges.push(e);
      const isDeadStub = (e.a.edges.length <= 1 || e.b.edges.length <= 1) && e.len < 8.5;
      if (!isDeadStub && e.laneF && e.laneF.total >= 7.5 && e.laneB && e.laneB.total >= 7.5) b.spawnEdges.push(e);
      b.length += e.len;
      b.cx += e.midX * e.len;
      b.cz += e.midZ * e.len;
      e._line = b; e._zone = b.zone; e._core = b.core;
    }
    const hubs = (city.stations || []).map(s => ({ x: s.x, z: s.z, interchange: ((s.lines && s.lines.length) || 0) > 1 }));
    const central = (city.stations || []).find(s => s.id === 'central');
    const dt = (city.districts || []).find(d => d.id === 'downtown');
    const hotAnchors = [central ? { x: central.x, z: central.z } : { x: 619, z: 217 },
      { x: dt && dt.labelX != null ? dt.labelX : 640, z: dt && dt.labelY != null ? dt.labelY : 120 }];
    const HOT_R2 = 85 * 85;
    for (const b of byId.values()){
      if (b.length > 0){ b.cx /= b.length; b.cz /= b.length; }
      let hub = 1;
      if (b.pts){
        for (const s of hubs){
          let near = false;
          for (let i = 0; i < b.pts.length && !near; i++){
            const p = b.pts[i];
            if ((p.x - s.x) * (p.x - s.x) + (p.z - s.z) * (p.z - s.z) < 28 * 28) near = true;
          }
          if (near) hub = Math.max(hub, s.interchange ? 1.45 : 1.2);
        }
      }
      b.hub = hub;
      let hot = false;
      if (b.core && b.pts){
        for (const a of hotAnchors){
          for (let i = 0; i < b.pts.length && !hot; i++){
            const p = b.pts[i];
            if ((p.x - a.x) * (p.x - a.x) + (p.z - a.z) * (p.z - a.z) < HOT_R2) hot = true;
          }
        }
      }
      b.hot = hot;
      for (const e of b.edges) e._hot = hot;
      b.weights = {};
      for (const ph in PHASE_DENSITY){
        b.weights[ph] = Math.max(4, Math.pow(b.length, 0.85)) * densityOfLine(b, ph);
      }
    }
    S.lines = Array.from(byId.values());
    const zones = new Map();
    for (const b of S.lines){
      let z = zones.get(b.zone);
      if (!z){
        z = { id: b.zone, kind: b.kind, region: b.region, lines: [], weights: {}, target: 0, cx: 0, cz: 0, len: 0 };
        for (const ph in PHASE_DENSITY) z.weights[ph] = 0;
        zones.set(b.zone, z);
      }
      z.lines.push(b);
      z.cx += b.cx * b.length; z.cz += b.cz * b.length; z.len += b.length;
      for (const ph in PHASE_DENSITY) z.weights[ph] += b.weights[ph];
    }
    for (const z of zones.values()){
      if (z.len > 0){ z.cx /= z.len; z.cz /= z.len; }
    }
    S.zones = Array.from(zones.values());
  }
  function recomputeTrafficTargets(phase){
    S.planPhase = phase;
    S.planRush = trafficRush(phase);
    if (!S.zones || !S.lines) return;
    const totalGoal = Math.min(STREET_CARS, PHASE_TARGET[phase] || PHASE_TARGET.day);
    // 每个区先保留与道路数相称的最低活跃基数，其余完全按早晚高峰片区规律分配
    let baseSum = 0;
    let wsum = 0;
    const minShare = phase === 'night-late' ? 0.35 : 0.65;
    for (const z of S.zones){
      z.base = Math.max(1, Math.round(z.lines.length * minShare));
      baseSum += z.base;
      z.w = z.weights[phase] || 1;
      wsum += z.w;
    }
    const extra = Math.max(0, totalGoal - baseSum);
    const remainders = [];
    let given = 0;
    for (const z of S.zones){
      const raw = extra * (z.w / (wsum || 1));
      const fl = Math.floor(raw);
      z.target = z.base + fl;
      given += fl;
      remainders.push({ z, frac: raw - fl });
    }
    remainders.sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < extra - given; i++) remainders[i % remainders.length].z.target++;
    S.targetStreet = S.zones.reduce((n, z) => n + z.target, 0);
  }
  function position(car,edge,dir,s,p){
    releaseNode(car);
    car.active = true;
    car.effect = null;
    car.highway = false;
    car.edge = edge;
    car.dir = dir;
    car.sign = dir;
    car.s = s;
    car.mode = 'drive';
    car.next = null;
    car.conn = null;
    car.connS = 0;
    car.x = p.x;
    car.z = p.z;
    car.y = STREET_Y + (p.y != null ? p.y : edgeY(edge));
    car.yaw = p.yaw;
    car.yawRate = 0;
    car.steer = 0;
    car.roll = 0;
    car._paveX = NaN;
    car._paveZ = NaN;
    car._paveY = NaN;
    car._paveSlope = NaN;
  }
  function placeStreetCar(car, edge, dir, s, p, line, dispType=null, maxClearance=null){
    position(car,edge,dir,s,p);
    car.dkind = edge.dkind;
    car.cls = edge.cls || 'street';
    car.lineId = edge.roadId;
    car.zone = edge._zone || (line && line.zone) || edge.district || null;
    car.type = dispType || pickCarType(edge.dkind, edge.cls);
    car.colorHex = pickCarColor(edge.dkind, car.type);
    sizeTraffic(car, edge, dispType ? 1 : .962 + S.rng() * .076, maxClearance);
    if(!dispType&&!RoadFlow.canContinue(edge,dir,car)){car.active=false;return false;}
    // 固定的生成间距不足以覆盖长车，车型确定后再核对实际轮廓。
    for(const o of S.cars){
      if(o===car || !o.active || Math.abs(o.y-car.y)>1.75 || dist2(o.x,o.z,car.x,car.z)>14*14)continue;
      if(bodyDepth(car,car.x,car.z,car.yaw,o)>-.025){
        car.active=false;
        return false;
      }
    }
    const mod = ({ downtown: 1.05, commercial: 1.0, residential: .88, industrial: .93, waterfront: .96, civic: .9, oldtown: .82 }[normDistrict(edge.dkind)] || 1);
    const clsSpeed = (ROAD_CLASS_INFO[edge.cls] || ROAD_CLASS_INFO.street).speed;
    car.cruise = clsSpeed * mod * (0.88 + S.rng() * 0.24);
    if (RoadFleet.fleet[car.type]?.cargo || car.type === 'truck' || car.type === 'fuelTruck' || car.type === 'concreteMixer' || car.type === 'waterTruck') car.cruise *= 0.80;
    if (car.type === 'fireTruck') car.cruise *= 0.86;
    if (car.type === 'container') car.cruise *= 0.76;
    if (car.type === 'pickup') car.cruise *= 0.94;
    if (car.type === 'taxi') car.cruise *= 1.08;
    car.wait = 0;
    car.grace = .8;
    car.outOfSight = 0;
    car.speed = Math.max(1.8, car.cruise * (.45 + S.rng() * .42));
    car.deckY = null;
    car.ambJob = null;
    car.fireJob = null;
    car.fireLeave = null;
    car.stuckT = 0;
    recordCar(p.x,p.z,S.playerRef||p,car.y);
    return true;
  }
  function spawnOnLine(car, b, player, initialSeed){
    const edges = b && b.spawnEdges && b.spawnEdges.length ? b.spawnEdges : (b && b.edges);
    if (!edges || !edges.length) return false;
    for (let k = 0; k < 10; k++){
      const e = edges[(S.rng() * edges.length) | 0];
      if (e._blocked) continue;
      let dir = S.rng() < .5 ? -1 : 1;
      const lane0 = laneOf(e, dir);
      if (lane0.total < 6.5) continue;
      // 在玩家附近 220 格内出车时，优先选择朝向玩家区域驶来的车道，让车自然开进视野
      const toPx = player.x - e.midX, toPz = player.z - e.midZ;
      const dMid2 = toPx * toPx + toPz * toPz;
      if (dMid2 > 28 * 28 && dMid2 < 230 * 230 && S.rng() < 0.76){
        const pm = polyAt(lane0.pts, lane0.cum, lane0.total * 0.5, _pC);
        if (pm.dx * toPx + pm.dz * toPz < 0) dir = -dir;
      }
      const lane = laneOf(e, dir);
      const startNode = dir > 0 ? e.a : e.b;
      const endNode = dir > 0 ? e.b : e.a;
      const m0 = (startNode.clearR || 3.05) + 2.2;
      const m1 = (endNode.clearR || 3.05) + 2.6;
      if (lane.total - m0 - m1 < 1.2) continue;
      const s = m0 + S.rng() * (lane.total - m0 - m1);
      const p = polyAt(lane.pts, lane.cum, s, _pA);
      const d = dist(p.x, p.z, player.x, player.z);
      const py = (p.y != null ? p.y : edgeY(e)) + 1.3;
      if (initialSeed){
        if (d < 16) continue;
        if (d < 46 && S.viewValid && inView(p.x, p.z, TRAFFIC_SPAWN_VIEW_PAD, py)) continue;
      } else {
        if (d < TRAFFIC_MIN_SPAWN_DIST) continue;
        if (!S.viewValid ? d < TRAFFIC_MIN_SPAWN_DIST + 42 : inView(p.x, p.z, TRAFFIC_SPAWN_VIEW_PAD, py)) continue;
      }
      if (!polySpawnClear(e, dir, s, car)) continue;
      return placeStreetCar(car, e, dir, s, p, b);
    }
    return false;
  }
  function playerProxBoost(cx, cz, player, initialSeed){
    if (!player) return 1;
    const d = dist(cx, cz, player.x, player.z);
    if (initialSeed){
      // 开局铺车：提高玩家周边 25–170 格的初始出车概率
      if (d < 170) return 3.8 - 1.8 * clamp(d / 170, 0, 1);
      if (d < 300) return 1.5;
      return 1;
    }
    // 运行时补车：强烈偏向玩家周边 70–210 格（视锥外，自然驶入玩家附近）
    if (d < TRAFFIC_MIN_SPAWN_DIST * 0.75) return 0.25;
    if (d < 190) return 4.6;
    if (d < 300) return 2.2;
    return 1;
  }
  function pickLineInZone(z, lineCounts, failed, phase, player, initialSeed){
    let totalW = 0;
    const cands = [];
    for (let i = 0; i < z.lines.length; i++){
      const b = z.lines[i];
      if ((failed && failed.has(b.id)) || !b.spawnEdges.length) continue;
      const baseW = (b.weights && b.weights[phase]) || 1;
      if (baseW <= 0) continue;
      const n = lineCounts.get(b.id) || 0;
      const prox = playerProxBoost(b.cx, b.cz, player, initialSeed);
      // 尚未有车的道路略微优先，但绝不移动已存在的车辆
      const emptyBoost = n === 0 ? 1.55 : 1 / (1 + n * 0.14);
      const w = baseW * prox * emptyBoost;
      cands.push({ w, b });
      totalW += w;
    }
    if (!cands.length || totalW <= 0) return null;
    let r = S.rng() * totalW;
    for (let i = 0; i < cands.length; i++){
      r -= cands[i].w;
      if (r <= 0) return cands[i].b;
    }
    return cands[cands.length - 1].b;
  }
  function allocateHighwayQuota(){
    const loops = S.highways || [];
    const q = new Array(loops.length).fill(0);
    if (!loops.length) return q;
    let left = HIGHWAY_CARS;
    for (let i = 0; i < loops.length && left > 0; i++){ q[i] = 2; left -= 2; }
    if (left < 0) left = 0;
    if (left > 0){
      const wsum = loops.reduce((s, l) => s + l.total * (l.airport ? 1.25 : 1), 0) || 1;
      const rem = [];
      let given = 0;
      for (let i = 0; i < loops.length; i++){
        const raw = left * (loops[i].total * (loops[i].airport ? 1.25 : 1)) / wsum;
        const fl = Math.floor(raw);
        q[i] += fl; given += fl; rem.push({ i, frac: raw - fl });
      }
      rem.sort((a, b) => b.frac - a.frac);
      for (let i = 0; i < left - given; i++) q[rem[i % rem.length].i]++;
    }
    return q;
  }
  function placeHighwayOnLoop(car, loop, player, initialSeed, slotIndex, slotCount){
    if (!loop) return false;
    // 开局均匀错开铺满整条高速/机场环路，避免扎堆与长空档
    if (initialSeed && slotCount > 0){
      const baseS = ((slotIndex + 0.5 + (S.rng() - 0.5) * 0.35) / slotCount) * loop.total;
      for (let k = 0; k < 10; k++){
        const s = wrap(baseS + k * 28, loop.total);
        const p = highwayAt(loop, s, _pA);
        if (dist(p.x, p.z, player.x, player.z) < 20) continue;
        if (!highwaySpace(car, p)) continue;
        return placeHighwayCar(car, loop, s);
      }
    }
    // 运行时补车优先挑玩家周边 85–260 格且驶向玩家一侧的视锥外位置
    let bestS = -1, bestScore = 1e9;
    const maxS = loop.open ? Math.max(10, loop.total - 35) : loop.total;
    for (let k = 0; k < 28; k++){
      const s = (loop.open && k < 6) ? (k * 16) : (S.rng() * maxS);
      const p = highwayAt(loop, s, _pA);
      const d = dist(p.x, p.z, player.x, player.z);
      if (d < TRAFFIC_MIN_SPAWN_DIST) continue;
      if (!S.viewValid ? d < TRAFFIC_MIN_SPAWN_DIST + 42 : inView(p.x, p.z, TRAFFIC_SPAWN_VIEW_PAD + .5, p.y + 1.4)) continue;
      if (!highwaySpace(car, p)) continue;
      const toward = (player.x - p.x) * p.dx + (player.z - p.z) * p.dz;
      const sc = d - toward * 0.45;
      if (sc < bestScore){ bestScore = sc; bestS = s; }
    }
    if (bestS >= 0) return placeHighwayCar(car, loop, bestS);
    return false;
  }
  function planHighwayTraffic(player, initialSeed){
    if (!S.highways || !S.highways.length) return;
    if (!S.hwQuota || S.hwQuota.length !== S.highways.length) S.hwQuota = allocateHighwayQuota();
    const cars = S.cars;
    // 回收已经驶下高速、在城市街面跑远且不在视野内的高速池槽位，保证高速配额持续充足
    if (!initialSeed){
      for (let i = STREET_CARS; i < cars.length; i++){
        const car = cars[i];
        if (!car.active || car.highway || !car._exitedHw || car.effect) continue;
        if (riding(car)) continue;
        const d2 = dist2(car.x, car.z, player.x, player.z);
        if (d2 > 110 * 110 && (!S.viewValid || !inView(car.x, car.z, TRAFFIC_SPAWN_VIEW_PAD, (car.y || 0) + 1))){
          releaseNode(car);
          car.active = false;
          car._exitedHw = false;
          car.highway = true;
          car.edge = null; car.conn = null; car.next = null;
          car.speed = 0; car.stuckT = 0;
        }
      }
    }
    const activeByLoop = new Array(S.highways.length).fill(0);
    for (let i = STREET_CARS; i < cars.length; i++){
      const car = cars[i];
      if (!car.active || !car.highway || !car.loop) continue;
      const li = S.highways.indexOf(car.loop);
      if (li >= 0) activeByLoop[li]++;
    }
    let made = 0;
    const limit = initialSeed ? HIGHWAY_CARS : 8;
    for (let i = 0; i < S.highways.length && made < limit; i++){
      const loop = S.highways[i];
      const quota = S.hwQuota[i];
      for (let k = activeByLoop[i]; k < quota && made < limit; k++){
        let slot = null;
        for (let j = STREET_CARS; j < cars.length; j++){
          if (!cars[j].active){ slot = cars[j]; break; }
        }
        if (!slot) return;
        if (placeHighwayOnLoop(slot, loop, player, initialSeed, k, quota)) made++;
        else break;
      }
    }
  }
  function planTraffic(dt, player, initialSeed){
    if (!S || !S.net || !S.lines || !S.lines.length) return;
    const phase = trafficPhase();
    S.planT = (S.planT == null ? 0 : S.planT) - dt;
    if (!initialSeed && S.planT > 0) return;
    S.planT = TRAFFIC_PLAN_INTERVAL;
    const flip = phase !== S.planPhase;
    if (flip || !S.planReady){ recomputeTrafficTargets(phase); S.planReady = true; }
    const lineCounts = new Map(), zoneCounts = new Map(), inactive = [];
    let activeTotal = 0;
    for (let i = 0; i < STREET_CARS; i++){
      const car = S.cars[i];
      if (!car || car.highway) continue;
      if (!car.active){ if(!car.bus)inactive.push(car); continue; }
      if (car.effect?.crashed) continue;
      activeTotal++;
      const e = car.edge;
      const zone = e ? e._zone : (car.zone || null);
      if (zone) zoneCounts.set(zone, (zoneCounts.get(zone) || 0) + 1);
      const lid = e ? e.roadId : car.lineId;
      if (lid) lineCounts.set(lid, (lineCounts.get(lid) || 0) + 1);
    }
    const targetTotal = S.targetStreet || 0;
    const batch = initialSeed ? STREET_CARS : (flip ? 8 : TRAFFIC_SPAWN_BATCH);
    const maxAttempts = initialSeed ? 1e9 : 14;
    let made = 0, retired = 0, attempts = 0;

    // 1. 仅在总数或分区低于配额时从空闲槽位自然生成（绝不传送已存在的车辆）
    if (initialSeed){
      // 开局铺车：先按片区配额与玩家周边加权在全城生成，并额外把一部分配额向玩家邻近区微倾
      const zoneOrder = S.zones.slice().sort((a, b) =>
        dist2(a.cx, a.cz, player.x, player.z) - dist2(b.cx, b.cz, player.x, player.z));
      for (let zi = 0; zi < zoneOrder.length && made < batch && inactive.length; zi++){
        const z = zoneOrder[zi];
        let def = z.target - (zoneCounts.get(z.id) || 0);
        // 玩家所在的最近片区开局略微多铺几辆，保证出门即见车流
        if (zi === 0 && activeTotal + made + 8 < STREET_CARS) def += 6;
        const failed = new Set();
        while (def > 0 && made < batch && inactive.length){
          const b = pickLineInZone(z, lineCounts, failed, phase, player, true);
          if (!b) break;
          const slot = inactive[inactive.length - 1];
          if (spawnOnLine(slot, b, player, true)){
            inactive.pop(); made++; activeTotal++;
            lineCounts.set(b.id, (lineCounts.get(b.id) || 0) + 1);
            zoneCounts.set(z.id, (zoneCounts.get(z.id) || 0) + 1);
            def--;
          } else failed.add(b.id);
        }
      }
    } else if (activeTotal < targetTotal && inactive.length){
      // 运行时补车（车祸清理或进入高峰增车）：按「缺口 × 玩家周边权重」抽区，不传送已有车
      const failedZones = new Set();
      while (activeTotal < targetTotal && made < batch && attempts < maxAttempts && inactive.length){
        let wSum = 0;
        const zCands = [];
        for (let zi = 0; zi < S.zones.length; zi++){
          const z = S.zones[zi];
          if (failedZones.has(z.id)) continue;
          const def = Math.max(0, z.target - (zoneCounts.get(z.id) || 0));
          const prox = playerProxBoost(z.cx, z.cz, player, false);
          // 即使某邻近区恰好满编，只要全城还缺车，仍给予温和权重让玩家周边有概率补进新车
          const w = (def > 0 ? (def + 1.5) : (prox > 2 ? 0.6 : 0)) * prox;
          if (w > 0){ zCands.push({ w, z }); wSum += w; }
        }
        if (!zCands.length || wSum <= 0) break;
        let r = S.rng() * wSum, picked = zCands[zCands.length - 1].z;
        for (let i = 0; i < zCands.length; i++){ r -= zCands[i].w; if (r <= 0){ picked = zCands[i].z; break; } }
        const failedLines = new Set();
        let spawned = false;
        while (attempts < maxAttempts){
          const b = pickLineInZone(picked, lineCounts, failedLines, phase, player, false);
          if (!b) break;
          attempts++;
          const slot = inactive[inactive.length - 1];
          if (spawnOnLine(slot, b, player, false)){
            inactive.pop(); made++; activeTotal++;
            lineCounts.set(b.id, (lineCounts.get(b.id) || 0) + 1);
            zoneCounts.set(picked.id, (zoneCounts.get(picked.id) || 0) + 1);
            spawned = true;
            break;
          } else failedLines.add(b.id);
        }
        if (!spawned) failedZones.add(picked.id);
      }
    }

    // 2. 高峰结束或深夜缩量时，只从距玩家最远且不在视野内的车辆中平滑退场
    if (!initialSeed && activeTotal > targetTotal + 6){
      const needRetire = Math.min(TRAFFIC_RETIRE_BATCH, activeTotal - targetTotal);
      for (let r = 0; r < needRetire; r++){
        let farCar = null, farD2 = -1;
        for (let i = 0; i < STREET_CARS; i++){
          const car = S.cars[i];
          if (!car.active || car.highway || car.bus || car.effect || car.ambJob || car.fireJob) continue;
          const d2 = dist2(car.x, car.z, player.x, player.z);
          if (d2 <= farD2 || d2 < TRAFFIC_MIN_SPAWN_DIST * TRAFFIC_MIN_SPAWN_DIST) continue;
          if (!S.viewValid ? d2 < (TRAFFIC_MIN_SPAWN_DIST + 42) ** 2 : inView(car.x, car.z, TRAFFIC_SPAWN_VIEW_PAD, car.y + 1)) continue;
          farCar = car; farD2 = d2;
        }
        if (!farCar) break;
        const e = farCar.edge;
        releaseNode(farCar);
        farCar.active = false; farCar.speed = 0; farCar.stuckT = 0;
        activeTotal--; retired++;
        if (e){
          lineCounts.set(e.roadId, Math.max(0, (lineCounts.get(e.roadId) || 1) - 1));
          if (e._zone) zoneCounts.set(e._zone, Math.max(0, (zoneCounts.get(e._zone) || 1) - 1));
        }
      }
    }

    planHighwayTraffic(player, initialSeed);
    S.trafficAudit = {
      phase, rush: S.planRush, made, retired, moved: 0, lines: S.lines.length,
      covered: S.lines.reduce((n, b) => n + ((lineCounts.get(b.id) || 0) > 0 ? 1 : 0), 0)
    };
  }
  function initTraffic(player){
    if (S.net && S.net.nodes) for (let i = 0; i < S.net.nodes.length; i++) if (S.net.nodes[i]._occ) S.net.nodes[i]._occ.length = 0;
    for (const car of S.cars){
      car.active = false; car.effect = null; car.edge = null; car.conn = null; car.next = null;
      car._inNode = null; car._nodeTurn = null; car._nodeYaw = 0;
      car.gap = 999; car.speed = 0; car.loop = null; car.loopId = null;
      car.yawRate = 0; car.steer = 0; car.roll = 0;
    }
    S.planReady = false; S.planT = 0; S.planRush = null; S.planPhase = null;
    S.hwQuota = allocateHighwayQuota();
    S.buses.start();
    planTraffic(0.016, player, true);
  }

  function placeHighwayCar(car, loop, s){
    if (!loop) return false;
    s = wrap(s, loop.total);
    const p = highwayAt(loop, s, _pA);
    const dk = districtKindAt(p.x, p.z);
    car.active = true;
    car.effect = null;
    car.highway = true;
    car._exitedHw = false;
    car._exitRollAt = 0;
    car.edge = null; car.conn = null; car.next = null; car.mode = 'drive';
    car._inNode = null; car._nodeTurn = null;
    car.loop = loop;
    car.loopId = loop.id;
    car.lineId = loop.id;
    car.zone = null;
    car.s = s;
    car.x = p.x;
    car.z = p.z;
    car.y = car.deckY = p.y;
    const next=loop.pts[(p.seg+1)%loop.pts.length],cur=loop.pts[p.seg];
    car.slope=Math.atan2((next.y||0)-(cur.y||0),Math.hypot(next.x-cur.x,next.z-cur.z));
    car.yaw = p.yaw;
    car.yawRate = 0;
    car.steer = 0;
    car.roll = 0;
    car.dkind = dk;
    car.cls = 'highway';
    car.type = loop.airport ? (S.rng() < .65 ? 'taxi' : 'sedan') : pickCarType(dk, 'highway');
    car.colorHex = pickCarColor(dk, car.type);
    sizeTraffic(car, null, .973 + S.rng() * .072);
    // 高速路车速显著高于地面：轿车/出租 40–47 格/秒，皮卡/面包 34–41，卡车/箱货/公交 27–35。
    const base = car.type === 'container' ? 29.0 : (RoadFleet.fleet[car.type]?.cargo || car.type === 'truck' || car.type === 'fuelTruck' || car.type === 'concreteMixer' || car.type === 'waterTruck') ? 31.0 :
      car.type === 'van' || car.type === 'camper' ? 36.0 : car.type === 'pickup' ? 38.0 : 43.0;
    car.cruise = base * (0.93 + S.rng() * 0.16);
    car.speed = car.cruise * (0.85 + S.rng() * 0.14);
    if (loop.gates && p.y < 2.7) car.speed = 6.5;
    car.gap = 999;
    car.grace = .8; car.outOfSight = 0;
    car.curbHold = 0;
    car.curbPassed = false;
    car.stuckT = 0;
    recordCar(p.x,p.z,S.playerRef||p,car.y);
    return true;
  }
  function highwaySpace(car,p){
    return !S.cars.some(c=>c!==car && c.active && Math.abs(c.y-p.y)<1.9 &&
      dist2(c.x,c.z,p.x,p.z)<90 && Math.abs((c.x-p.x)*p.dz-(c.z-p.z)*p.dx)<2.05);
  }
  for (let i = 0; i < STREET_CARS; i++){
    S.cars.push({
      id: i, active: false, highway: false, type: 'sedan', colorHex: 0xffffff,
      x: 0, z: 0, y: STREET_Y, yaw: 0, speed: 0, cruise: 8, scale: 1, gap: 999,
      lineId: null, zone: null, stuckT: 0
    });
  }
  for (let i = 0; i < HIGHWAY_CARS; i++){
    S.cars.push({
      id: STREET_CARS + i, active: false, highway: true, type: 'sedan', colorHex: 0xffffff,
      x: 0, z: 0, y: 6, yaw: 0, speed: 0, cruise: 20, scale: 1, gap: 999,
      loop: null, loopId: null, stuckT: 0
    });
  }

  return {buildLineBuckets, initTraffic, planTraffic, polySpawnClear, position, placeStreetCar};
}
