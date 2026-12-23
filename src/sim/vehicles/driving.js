function streetDriving(S,{lanes,state,playerBody,intersections,gapGrid,service,riding,inView,onStreet,marinaX,stopBroken}) {
  const {clamp,dist,dist2,lerp,wrap} = CityMath;
  const {ROAD_CLASS_INFO, highwayAt, laneOf, lanePos, polyAt} = lanes;
  const {PHASE_DENSITY,STREET_Y,edgeY,laneClearance,normDensityKind,bodyDepth} = RoadFlow;
  const {airportStop,releaseNode,hasExitedNode,claimNode,exitLaneClear,canEnterNode,
         turnSpeed,vehicleGap,hazardAheadOnLane,signalGreenPoly} = intersections;
  const PI = Math.PI;
  const TAU = PI * 2;
  function angleDiff(a, b){
    let d = (b - a + PI) % TAU;
    if (d < 0) d += TAU;
    return d - PI;
  }
  function angleLerp(a, b, t){
    return a + angleDiff(a, b) * t;
  }
  const _pA = { x: 0, z: 0, y: 0, dx: 0, dz: 1, yaw: 0, seg: 0 };
  const _pB = { x: 0, z: 0, y: 0, dx: 0, dz: 1, yaw: 0, seg: 0 };
  const _pC = { x: 0, z: 0, y: 0, dx: 0, dz: 1, yaw: 0, seg: 0 };
  function stepStreetTraffic(car,dt,player){
    const nearby=car._nearBodies;
    if(!nearby.length || car.effect?.brakeFailed || car.effect?.slipT>0){
      stepPolyCar(car,dt,player,car._near);
      car.stuckT = (car.speed || 0) < 0.18 && (car.mode === 'turn' || car._inNode) ? (car.stuckT || 0) + dt : 0;
      return;
    }
    const {x,y,z,yaw,s,edge,dir,mode,conn,connS,next}=car;
    stepPolyCar(car,dt,player,car._near);
    if((x===car.x && z===car.z && yaw===car.yaw) || car._inNode?.signalBroken){
      if (car.mode === 'turn' || car._inNode) car.stuckT = (car.stuckT || 0) + dt;
      return;
    }
    // 前车间距只用于预判。提交转弯和直行位移前再用同帧实际车身检查，含横向车和车尾。
    for(let i=0;i<nearby.length;i++){
      const o=nearby[i];
      if(!o.active || o.drop || Math.abs(o.y-car.y)>1.75)continue;
      const reach=(car.length3+o.length3+car.width3+o.width3)*.5+.04;
      if(dist2(car.x,car.z,o.x,o.z)>reach*reach)continue;
      const depth=bodyDepth(car,car.x,car.z,car.yaw,o);
      const prevDepth=bodyDepth(car,x,z,yaw,o);
      if(depth<=-.025 || depth<=prevDepth)continue;
      const sameLaneAhead = o.mode === 'drive' && mode === 'drive' && o.edge === edge && o.dir === dir && o.s > s;
      // 1. 同边对向直行车辆（窄路/弯道大车会车轻微擦边）：允许平滑错车通过，绝不对头永久僵死
      if(mode==='drive' && o.mode==='drive' && edge===o.edge && dir===-o.dir && Math.cos(yaw-o.yaw)<-0.25 &&
         (depth<0.55 || (car.stuckT||0)>0.6))continue;
      // 2. 已在路口转弯的车被停止线外静止车角擦边卡死（如老城窄路公交右转 vs 等待面包车）：超时后让转弯车清空路口
      if(mode==='turn' && conn && (car.stuckT||0)>1.4 && (o.speed||0)<0.25 &&
         !(o.mode==='drive' && o.edge===conn.toEdge && o.dir===conn.toDir))continue;
      // 3. 通用双向卡死破局：与 leaderGap 使用完全一致的优先级（弯内 > 正在驶离路口 > 持锁 > id大），避免两处决胜不一致导致永久僵持
      if(!sameLaneAhead && (o.speed||0)<0.25 && (car.stuckT||0)>1.8){
        const cPri = (mode === 'turn' ? 8 : 0) + (mode === 'drive' && !next && s < 18 ? 4 : 0) + (car._inNode ? 2 : 0);
        const oPri = (o.mode === 'turn' ? 8 : 0) + (o.mode === 'drive' && !o.next && o.s < 18 ? 4 : 0) + (o._inNode ? 2 : 0);
        if (cPri > oPri || (cPri === oPri && car.id > o.id) || (car.stuckT || 0) > 4.5) continue;
      }
      if(prevDepth>-.025 && (o.speed||0)<.35 && Math.abs(Math.cos(yaw-o.yaw))<.72 &&
         dist2(car.x,car.z,o.x,o.z)>dist2(x,z,o.x,o.z)+.0004 &&
         ((car._inNode && !o._inNode) || (!o._inNode && car.id>o.id)))continue;
      // 同步退回车道或弯道进度，保留已选出口和路口通行权，下一帧从原地起步。
      car.x=x;car.y=y;car.z=z;car.yaw=yaw;car.s=s;
      car.edge=edge;car.dir=car.sign=dir;car.mode=mode;
      car.conn=conn;car.connS=connS;car.next=next||car.next;
      car.speed=0;car.yawRate=0;car.steer=0;car.roll=0;
      car.stuckT=(car.stuckT||0)+dt;
      return;
    }
    // 仅当车辆真正恢复流畅行驶（速度 >= 0.85 且有实质前进）才清零 stuckT，防止 2cm 微蠕动反复重置死锁计时器
    const moved2 = dist2(car.x, car.z, x, z);
    if ((car.speed || 0) >= 0.85 && moved2 > (0.55 * dt) * (0.55 * dt)){
      car.stuckT = 0;
    } else if (car.mode === 'turn' || car._inNode || moved2 < (0.15 * dt) * (0.15 * dt)){
      car.stuckT = (car.stuckT || 0) + dt;
    }
  }
  function makeMidEdgeUturn(car, maxForward = 3.6){
    const edge = car.edge, dir = car.dir;
    const fromLane = laneOf(edge, dir);
    const toLane = laneOf(edge, -dir);
    const p0 = polyAt(fromLane.pts, fromLane.cum, car.s, _pA);
    const oppS = clamp(toLane.total - car.s, 0.4, Math.max(0.4, toLane.total - 0.4));
    const p3 = polyAt(toLane.pts, toLane.cum, oppS, _pB);
    const chord = dist(p0.x, p0.z, p3.x, p3.z);
    const h = clamp(Math.min(chord * 1.15, maxForward), 1.0, 3.6);
    const x1 = p0.x + p0.dx * h, z1 = p0.z + p0.dz * h;
    const x2 = p3.x - p3.dx * h, z2 = p3.z - p3.dz * h;
    const lut = car._turnLut || (car._turnLut = new Float32Array(9));
    lut[0] = 0;
    let px = p0.x, pz = p0.z, total = 0;
    for (let i = 1; i <= 8; i++){
      const u = i * 0.125, m = 1 - u, m2 = m * m, u2 = u * u;
      const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
      const nx = b0 * p0.x + b1 * x1 + b2 * x2 + b3 * p3.x;
      const nz = b0 * p0.z + b1 * z1 + b2 * z2 + b3 * p3.z;
      total += Math.hypot(nx - px, nz - pz);
      lut[i] = total;
      px = nx; pz = nz;
    }
    const conn = car._conn || (car._conn = {});
    conn.x0 = p0.x; conn.z0 = p0.z;
    conn.x1 = x1; conn.z1 = z1;
    conn.x2 = x2; conn.z2 = z2;
    conn.x3 = p3.x; conn.z3 = p3.z;
    conn.lut = lut; conn.total = Math.max(0.5, total);
    conn.toEdge = edge; conn.toDir = -dir;
    conn.trimOut = oppS;
    conn.y0 = p0.y; conn.y1 = p3.y;
    conn.turn = 'U';
    conn.maxSpeed = clamp(Math.min(Math.sqrt(total * 2.0), 1.25 * total / PI), 1.5, 3.6);
    releaseNode(car);
    car.mode = 'turn';
    car.fromY = edgeY(edge);
    car.toY = edgeY(edge);
    car.conn = conn;
    car.connS = 0;
    car.next = null;
    car.stuckT = 0;
  }

  function isFireTargetEdge(e, job){
    if (!e || !job) return false;
    if (e === job.targetEdge) return true;
    if (e._hazards && e._hazards.some(h => dist2(h.x, h.z, job.tx, job.tz) < 12 * 12)) return true;
    const reach = (e.len || 0) * 0.5 + 12;
    return dist2(e.midX, e.midZ, job.tx, job.tz) <= reach * reach;
  }

  const _turnOpts = [];
  function chooseNextPoly(car, player){
    const edge = car.edge, dir = car.dir;
    const node = dir > 0 ? edge.b : edge.a;
    const lane = laneOf(edge, dir);
    const ip = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pA);
    const inX = ip.dx, inZ = ip.dz;
    const phase = S.planPhase || 'day';
    const phaseTbl = PHASE_DENSITY[phase] || PHASE_DENSITY.day;
    let toPx = 0, toPz = 0, useNearBias = false, ambBias = false;
    const fireEnroute = !!(car.fireJob && car.fireJob.state === 'enroute');
    const ambEnroute = !!(car.ambJob && car.ambJob.state === 'enroute');
    let chosenEdge = edge, chosenDir = -dir, chosenTurn = 'U', chosenAng = PI;
    let routePicked = false;
    const activeRoute = fireEnroute ? car.fireJob : (ambEnroute ? car.ambJob : null);
    if (activeRoute && activeRoute.nextMap && activeRoute.nextMap.has(node.id)){
      const planned = activeRoute.nextMap.get(node.id);
      if (planned && planned.edge && (planned.dir > 0 ? planned.edge.a === node : planned.edge.b === node) &&
          laneClearance(planned.edge) >= car.width3 * 1.062 + .064 &&
          (!planned.edge._blocked || (fireEnroute && isFireTargetEdge(planned.edge, car.fireJob)))){
        chosenEdge = planned.edge;
        chosenDir = planned.dir;
        if (chosenEdge === edge && chosenDir === -dir){
          chosenTurn = 'U'; chosenAng = PI;
        } else {
          const ol = laneOf(chosenEdge, chosenDir);
          const op = polyAt(ol.pts, ol.cum, 0.02, _pB);
          const cross = inX * op.dz - inZ * op.dx;
          const dot = inX * op.dx + inZ * op.dz;
          chosenAng = Math.atan2(cross, dot);
          chosenTurn = Math.abs(chosenAng) < 0.42 ? 'S' : (cross > 0 ? 'R' : 'L');
        }
        routePicked = true;
      }
    }
    if (!routePicked){
      if (fireEnroute){
        toPx = car.fireJob.tx - node.x;
        toPz = car.fireJob.tz - node.z;
        const d2 = toPx * toPx + toPz * toPz;
        if (d2 > 1){
          const inv = 1 / Math.sqrt(d2);
          toPx *= inv; toPz *= inv;
          ambBias = true;
        }
      } else if (car.ambJob && car.ambJob.state === 'enroute'){
        toPx = car.ambJob.tx - node.x;
        toPz = car.ambJob.tz - node.z;
        const d2 = toPx * toPx + toPz * toPz;
        if (d2 > 1){
          const inv = 1 / Math.sqrt(d2);
          toPx *= inv; toPz *= inv;
          ambBias = true;
        }
      } else if (player){
        toPx = player.x - node.x;
        toPz = player.z - node.z;
        const d2 = toPx * toPx + toPz * toPz;
        if (d2 > 42 * 42 && d2 < 195 * 195){
          const inv = 1 / Math.sqrt(d2);
          toPx *= inv; toPz *= inv;
          useNearBias = true;
        }
      }
      let optCount = 0, wSum = 0;
      const allowHazardNode = fireEnroute && dist2(node.x, node.z, car.fireJob.tx, car.fireJob.tz) < 24 * 24;
      if (!node._hazard || allowHazardNode){
        for (let i = 0; i < node.edges.length; i++){
          const e = node.edges[i];
          if (e.roadId==='bay-park'&&!activeRoute)continue;
          if (e === edge || (e._blocked && !(fireEnroute && isFireTargetEdge(e, car.fireJob))) ||
              laneClearance(e) < car.width3 * 1.062 + .064) continue;
          let od = 0;
          if (e.a === node) od = 1;
          else if (e.b === node) od = -1;
          else continue;
          const farNode = od > 0 ? e.b : e.a;
          // 绝不拐进 2.5m–7m 的断头短支路（否则只能立刻掉头反冲回四岔路口）
          if (farNode.edges.length <= 1 && e.len < 7.5) continue;
          const ol = laneOf(e, od);
          const op = polyAt(ol.pts, ol.cum, 0.02, _pB);
          const cross = inX * op.dz - inZ * op.dx;
          const dot = inX * op.dx + inZ * op.dz;
          const ang = Math.atan2(cross, dot);
          const turn = Math.abs(ang) < 0.42 ? 'S' : (cross > 0 ? 'R' : 'L');
          let w = turn === 'S' ? 0.56 : (turn === 'R' ? 0.25 : 0.19);
          w *= (ROAD_CLASS_INFO[e.cls] || ROAD_CLASS_INFO.street).weight;
          // 提前一跳规避：若该边终点路口是事故点或出口全被事故封死，大幅降权实现提前绕路
          const ownTarget = fireEnroute && isFireTargetEdge(e, car.fireJob);
          if (!ownTarget){
            if (farNode._hazard){
              w *= 0.04;
            } else if (farNode.edges.length > 1){
              let openNext = 0;
              for (let k = 0; k < farNode.edges.length; k++){
                const ne = farNode.edges[k];
                if (ne !== e && !ne._blocked) openNext++;
              }
              if (openNext === 0) w *= 0.06;
            }
          }
          // 温和的高峰片区偏好（不强制锁死或掉头，车流始终自由随机行驶）
          const dk = normDensityKind(e.dkind);
          const pd = phaseTbl[dk] || 1;
          w *= 0.72 + 0.14 * pd;
          // 中距离环带轻度偏向朝向玩家区域的出口，自然提升玩家周边遇车概率
          if (ambBias){
            // 出车赶往现场的应急车辆在路口优先拐向目标方向
            const align = op.dx * toPx + op.dz * toPz;
            w *= 0.15 + 7.5 * Math.max(0, align);
            if (ownTarget) w *= 4.0;
          } else if (useNearBias){
            const align = op.dx * toPx + op.dz * toPz;
            w *= 1.15 + 0.45 * align;
          }
          if (w < 0.02) w = 0.02;
          let slot = _turnOpts[optCount];
          if (!slot) slot = _turnOpts[optCount] = { edge: null, dir: 1, turn: 'S', ang: 0, w: 0 };
          slot.edge = e; slot.dir = od; slot.turn = turn; slot.ang = ang; slot.w = w;
          optCount++;
          wSum += w;
        }
      }
      if (optCount > 0){
        let r = S.rng() * wSum;
        let pickIdx = optCount - 1;
        for (let i = 0; i < optCount; i++){
          r -= _turnOpts[i].w;
          if (r <= 0){ pickIdx = i; break; }
        }
        const c = _turnOpts[pickIdx];
        chosenEdge = c.edge; chosenDir = c.dir; chosenTurn = c.turn; chosenAng = c.ang;
      }
    }
    const nextLane = laneOf(chosenEdge, chosenDir);
    let trimIn = 0, trimOut = 0;
    if (node.airportSignal && chosenTurn !== 'S'){
      trimIn = trimOut = Math.min(4.25, lane.total * .25, nextLane.total * .25);
    } else if (chosenTurn === 'U'){
      trimIn = trimOut = Math.min(1.5, lane.total * .22);
    } else if (chosenTurn !== 'S'){
      const wAvg = ((edge.width || 4) + (chosenEdge.width || 4)) * 0.5;
      const maxTrim = Math.max(1.5, (node.clearR || 3.85) - 0.72);
      // 紧凑转向起止点，确保出弯车身在到达对向停车线 clearR 之前已完全摆正，不扫刮等待车
      const baseTrim = chosenTurn === 'R' ? Math.max(1.65, wAvg * 0.46) : Math.max(1.95, wAvg * 0.52);
      trimIn = Math.min(baseTrim, maxTrim, lane.total * 0.36);
      trimOut = Math.min(baseTrim, maxTrim, nextLane.total * 0.36);
    } else {
      const tS = Math.min(1.25, lane.total * 0.20, nextLane.total * 0.20);
      trimIn = tS; trimOut = tS;
    }
    const res = car._nextBuf || (car._nextBuf = { edge: null, dir: 1, turn: 'S', ang: 0, trim: 0, trimOut: 0 });
    res.edge = chosenEdge; res.dir = chosenDir; res.turn = chosenTurn; res.ang = chosenAng;
    res.trim = trimIn; res.trimOut = trimOut;
    return res;
  }
  function evalBezierTurn(conn, s, out){
    const lut = conn.lut;
    const clamped = clamp(s, 0, conn.total);
    let idx = 0;
    while (idx < 7 && lut[idx + 1] < clamped) idx++;
    const segLen = lut[idx + 1] - lut[idx];
    const frac = segLen > 1e-5 ? (clamped - lut[idx]) / segLen : 0;
    const u = (idx + frac) * 0.125;
    const m = 1 - u, m2 = m * m, u2 = u * u;
    const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
    out.x = b0 * conn.x0 + b1 * conn.x1 + b2 * conn.x2 + b3 * conn.x3;
    out.z = b0 * conn.z0 + b1 * conn.z1 + b2 * conn.z2 + b3 * conn.z3;
    const dx = 3 * m2 * (conn.x1 - conn.x0) + 6 * m * u * (conn.x2 - conn.x1) + 3 * u2 * (conn.x3 - conn.x2);
    const dz = 3 * m2 * (conn.z1 - conn.z0) + 6 * m * u * (conn.z2 - conn.z1) + 3 * u2 * (conn.z3 - conn.z2);
    const l = Math.hypot(dx, dz) || 1;
    out.dx = dx / l; out.dz = dz / l;
    out.yaw = Math.atan2(out.dx, out.dz);
    return out;
  }

  function makeConnectorPoly(car, next){
    const edge = car.edge, dir = car.dir;
    const trimIn = next.trim || 0;
    const trimOut = next.trimOut != null ? next.trimOut : trimIn;
    const fromLane = laneOf(edge, dir);
    const p0 = polyAt(fromLane.pts, fromLane.cum, Math.max(0, fromLane.total - trimIn), _pA);
    const toLane = laneOf(next.edge, next.dir);
    const p3 = polyAt(toLane.pts, toLane.cum, Math.min(toLane.total, trimOut), _pB);
    const dx = p3.x - p0.x, dz = p3.z - p0.z;
    const chord = Math.hypot(dx, dz);
    if (chord < 0.08 && next.turn !== 'U'){
      car.edge = next.edge;
      car.dir = next.dir;
      car.sign = next.dir;
      car.s = trimOut;
      car.mode = 'drive';
      car.next = null;
      return;
    }
    let h0, h3;
    if (next.turn === 'U'){
      // 紧凑前探掉头弧线，严格落在路口净空半径内不扫撞横街等待车
      const h = clamp(chord * 0.86, 1.35, 2.35);
      h0 = h; h3 = h;
    } else {
      const det = p0.dx * p3.dz - p0.dz * p3.dx;
      let solved = false;
      if (Math.abs(det) > 0.16){
        const s0 = (dx * p3.dz - dz * p3.dx) / det;
        const s3 = (p0.dx * dz - p0.dz * dx) / det;
        if (s0 > 0.32 && s3 > 0.32 && s0 < chord * 2.2 && s3 < chord * 2.2){
          // 右转略前倾收弯、出弯更早摆正车身；长车拐进窄路时进一步提早摆正，减少前悬扫刮对向等待车
          const longTight = (car.length3 || 3.8) > 5.2 && (next.edge?.width || 4) <= 3.5;
          const k0 = next.turn === 'R' ? (longTight ? 0.44 : 0.50) : 0.58;
          const k3 = next.turn === 'R' ? (longTight ? 0.76 : 0.68) : (longTight ? 0.66 : 0.58);
          h0 = clamp(s0 * k0, 0.32, chord * 0.62);
          h3 = clamp(s3 * k3, 0.38, chord * 0.76);
          solved = true;
        }
      }
      if (!solved){
        const h = clamp(chord * 0.42, 0.32, 4.4);
        h0 = h; h3 = h;
      }
    }
    const x1 = p0.x + p0.dx * h0, z1 = p0.z + p0.dz * h0;
    const x2 = p3.x - p3.dx * h3, z2 = p3.z - p3.dz * h3;
    const lut = car._turnLut || (car._turnLut = new Float32Array(9));
    lut[0] = 0;
    let px = p0.x, pz = p0.z, total = 0;
    for (let i = 1; i <= 8; i++){
      const u = i * 0.125, m = 1 - u, m2 = m * m, u2 = u * u;
      const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
      const nx = b0 * p0.x + b1 * x1 + b2 * x2 + b3 * p3.x;
      const nz = b0 * p0.z + b1 * z1 + b2 * z2 + b3 * p3.z;
      total += Math.hypot(nx - px, nz - pz);
      lut[i] = total;
      px = nx; pz = nz;
    }
    if (total < 0.18){
      car.edge = next.edge;
      car.dir = next.dir;
      car.sign = next.dir;
      car.s = trimOut;
      car.mode = 'drive';
      car.next = null;
      return;
    }
    const conn = car._conn || (car._conn = {});
    conn.x0 = p0.x; conn.z0 = p0.z;
    conn.x1 = x1; conn.z1 = z1;
    conn.x2 = x2; conn.z2 = z2;
    conn.x3 = p3.x; conn.z3 = p3.z;
    conn.lut = lut; conn.total = total;
    conn.toEdge = next.edge; conn.toDir = next.dir;
    conn.trimOut = trimOut;
    conn.y0 = p0.y; conn.y1 = p3.y;
    conn.turn = next.turn;
    const turnAngle = next.turn === 'U' ? PI : Math.abs(angleDiff(p0.yaw, p3.yaw));
    // 按弯道弧长与真实最大角速度（~1.25 rad/s）限速，窄街急弯柔和慢过、宽路大弯顺畅通过
    const maxByOmega = turnAngle > 0.15 ? (1.25 * total / turnAngle) : car.cruise;
    conn.maxSpeed = next.turn === 'S' ? Math.min(car.cruise, maxByOmega) :
      (next.turn === 'U' ? clamp(Math.min(Math.sqrt(total * 2.1), maxByOmega), 1.4, 4.0) :
        clamp(Math.min(Math.sqrt(total * 3.4), maxByOmega), 1.6, Math.min(car.cruise * 0.80, 7.6)));
    car.mode = 'turn';
    car.fromY = edgeY(edge);
    car.toY = edgeY(next.edge);
    car.conn = conn;
    car.connS = 0;
    car.s = Math.max(0, fromLane.total - trimIn);
  }

  function updateSteerAndRoll(car, prevYaw, dt, near){
    if (!near || dt <= 0){
      car.yawRate = 0; car.steer = 0; car.roll = 0;
      return;
    }
    const rawRate = clamp(angleDiff(prevYaw, car.yaw) / dt, -2.8, 2.8);
    const k = Math.min(1, dt * 10);
    const rate = car.yawRate = lerp(car.yawRate || 0, Math.abs(rawRate) < 0.03 ? 0 : rawRate, k);
    const v = car.speed || 0;
    const effRate = Math.abs(rate) < 0.035 ? 0 : rate;
    const targetSteer = v > 0.25 && effRate ? clamp(Math.atan(effRate * 2.35 / Math.max(v, 2.2)), -0.44, 0.44) : 0;
    car.steer = lerp(car.steer || 0, targetSteer, Math.min(1, dt * 12));
    const targetRoll = effRate ? clamp(effRate * Math.min(v, 14) * 0.0056, -0.068, 0.068) : 0;
    car.roll = lerp(car.roll || 0, targetRoll, Math.min(1, dt * 9));
  }

  function stepPolyCar(car, dt, player, near){
    if (!car.active || car.highway) return;
    const prevYaw = car.yaw;
    if (car.mode === 'turn' && car.conn){
      const conn = car.conn;
      const targetTurn = conn.maxSpeed * (S.wf || 1);
      let speed = turnSpeed(car, dt, Math.max(1.2, targetTurn));
      if ((car.stuckT || 0) > 2.2 && (car.gap == null || car.gap > 0.35)) speed = Math.max(speed, 1.15);
      car.connS += speed * dt;
      if (car.connS >= conn.total){
        const over = car.connS - conn.total;
        car.edge = conn.toEdge;
        car.dir = conn.toDir;
        car.sign = conn.toDir;
        const nextLane = laneOf(car.edge, car.dir);
        car.s = Math.min(nextLane.total, conn.trimOut + over);
        car.mode = 'drive';
        car.conn = null;
        car.next = null;
        car.speed = Math.min(car.cruise, speed);
        const p = lanePos(car.edge, car.dir, car.s, _pA);
        car.x = p.x; car.z = p.z;
        car.y = STREET_Y + (p.y != null ? p.y : edgeY(car.edge));
        car.yaw = angleLerp(car.yaw, p.yaw, Math.min(1, dt * 24));
      } else {
        const p = evalBezierTurn(conn, car.connS, _pA);
        car.x = p.x; car.z = p.z;
        const frac = clamp(car.connS / conn.total, 0, 1);
        const yy = (conn.y0 != null && conn.y1 != null) ? lerp(conn.y0, conn.y1, frac) : lerp(car.fromY || 0, car.toY || 0, frac);
        car.y = STREET_Y + yy;
        // C1 解析切线严格无滞后，避免出弯斜角扫刮对向等待车
        car.yaw = frac > 0.12 ? p.yaw : angleLerp(car.yaw, p.yaw, Math.min(1, dt * 36));
        car.speed = speed;
      }
      const turnLat = car.effect?.latOff || 0;
      if (turnLat){
        car.x += Math.cos(car.yaw) * turnLat;
        car.z -= Math.sin(car.yaw) * turnLat;
      }
      updateSteerAndRoll(car, prevYaw, dt, near);
      return;
    }

    if (car._inNode && hasExitedNode(car, car._inNode)){
      releaseNode(car);
    }
    const response = (car.ambJob || car.fireJob) && service(car,dt);
    if (response==='parked') {
      updateSteerAndRoll(car,prevYaw,dt,near);
      return;
    }

    const edge = car.edge;
    const dir = car.dir;
    const lane = laneOf(edge, dir);
    let target = car.cruise * (S.wf || 1);
    if (S.planRush && edge._hot) target *= 0.78;
    if (car.fireJob && car.fireJob.state === 'enroute'){
      const dFire = dist(car.x, car.z, car.fireJob.tx, car.fireJob.tz);
      if (dFire < 18){
        const approachV = Math.max(1.8, (dFire - 6.5) * 0.85);
        if (approachV < target) target = approachV;
      }
    }
    const rem = lane.total - car.s;

    // 路面前方有车祸爆炸焦痕/事故点/脱轨列车：提前减速并平稳掉头绕路，不碾压也不死等
    const haz = edge._hazards ? hazardAheadOnLane(edge, dir, car.s, car.length3) : null;
    let stopS = null;
    const ownFireHaz = !!(haz && car.fireJob && car.fireJob.state === 'enroute' &&
      dist2(haz.x, haz.z, car.fireJob.tx, car.fireJob.tz) < 12 * 12);
    const checkOppBusy = () => {
      const oppLane = laneOf(edge, -dir);
      const oppS = oppLane ? oppLane.total - car.s : 0;
      const gcx = Math.floor(car.x / 20), gcz = Math.floor(car.z / 20);
      for (let ix = gcx - 1; ix <= gcx + 1; ix++){
        const row = (ix + 2048) * 4096;
        for (let iz = gcz - 1; iz <= gcz + 1; iz++){
          const list = gapGrid.get(row + (iz + 2048));
          if (!list) continue;
          for (let k = 0; k < list.length; k++){
            const o = list[k];
            if (o === car || !o.active || o.highway) continue;
            if (Math.abs((o.y || 0) - (car.y || 0)) > 1.75) continue;
            const d2 = dist2(o.x, o.z, car.x, car.z);
            if (o.edge === edge && o.dir === -dir && d2 < 16 * 16){
              const dsOpp = o.s - oppS;
              if (dsOpp > -14 && dsOpp < 6.5 && (dsOpp > -5.5 || (o.speed || 0) > 0.5)) return true;
            }
            if (o.mode === 'turn' && o.conn && o.conn.toEdge === edge && o.conn.toDir === -dir && d2 < 11 * 11) return true;
          }
        }
      }
      return false;
    };
    const canMidUturn = (car.length3 || 3.8) <= 5.2 || laneClearance(edge) >= 2.0;
    if (haz){
      if (!ownFireHaz && haz.dist <= 13 && haz.dist > 7.5){
        target = Math.min(target, Math.max(2.6, (haz.dist - 5.5) * 1.1));
      }
      if (!ownFireHaz && canMidUturn && haz.dist <= 7.5 && haz.dist >= 0.1 && car.s > 0.6 && lane.total - car.s > 0.8){
        // 确认对向车道足够空旷后平滑掉头绕行，且掉头弧线前探不超过事故距离
        if (!checkOppBusy()){
          makeMidEdgeUturn(car, Math.max(1.1, Math.min(3.2, haz.dist + 0.75)));
          car.fireLeave = null;
          updateSteerAndRoll(car, prevYaw, dt, near);
          return;
        }
      }
      stopS = Math.min(stopS ?? Infinity, car.s <= haz.stopS + 0.35 ? haz.stopS : car.s);
    } else if (car.fireLeave){
      const nowT = state.t;
      const dxL = car.fireLeave.tx - car.x, dzL = car.fireLeave.tz - car.z;
      const dL2 = dxL * dxL + dzL * dzL;
      if (nowT > car.fireLeave.until || dL2 > 15 * 15){
        car.fireLeave = null;
      } else if (canMidUturn && car.gap != null && car.gap < 3.4 && car.s > 0.6 && lane.total - car.s > 0.8){
        const dL = Math.sqrt(dL2) || 1;
        const fx = car._fx ?? Math.sin(car.yaw), fz = car._fz ?? Math.cos(car.yaw);
        if ((fx * dxL + fz * dzL) > 0.45 * dL && dL < 12 && !checkOppBusy()){
          makeMidEdgeUturn(car, Math.max(1.4, Math.min(2.6, car.gap + 0.6)));
          car.fireLeave = null;
          updateSteerAndRoll(car, prevYaw, dt, near);
          return;
        }
      }
    }

    if (!car.next && rem < 16) car.next = chooseNextPoly(car, player);

    const node = dir > 0 ? edge.b : edge.a;
    const isJunction = node.edges && node.edges.length >= 3;
    const emergencyEnroute = !!((car.fireJob && car.fireJob.state === 'enroute') || (car.ambJob && car.ambJob.state === 'enroute'));
    let junctionBlocked = false;
    if (car.next && node.airportSignal){
      const p = polyAt(lane.pts, lane.cum, lane.total, _pB);
      const gap = airportStop(car, node, Math.abs(p.dz) > Math.abs(p.dx) ? 'y' : 'x', rem, dt);
      if (isFinite(gap)) stopS = Math.min(stopS ?? Infinity, car.s + gap);
    } else if (car.next && (isJunction || car.next.turn === 'U')){
      const rawClearR = node.clearR || 4.45;
      const clearR = Math.min(rawClearR, Math.max((node.crossR || 1.8) + 0.4, lane.total * 0.35));
      const trim = car.next.trim || 0;
      const lineS = Math.min(lane.total - trim - 0.12, Math.max(0.25, lane.total - clearR - (car.length3 || 3.8) * 0.5));
      // 尚未认领路口：无论所在位置如何，都必须通过信号灯与路口互斥检查，绝不无锁强闯路口
      if (car._inNode !== node){
        const red = isJunction && !emergencyEnroute && !signalGreenPoly(node, edge, dir);
        const inYaw = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pB).yaw;
        if (red || !canEnterNode(car, node, car.next, inYaw)){
          junctionBlocked = true;
          stopS = Math.min(stopS ?? Infinity, car.s <= lineS + 0.35 ? lineS : car.s);
          // 长时间绿灯却因所选出口受堵停在路口前，重新择路换一条畅通出口，避免一条堵死拖垮整条街
          if (!red && car.speed < 0.25){
            car._jWait = (car._jWait || 0) + dt;
            if (car._jWait > 6.0 && node.edges.length >= 3 && !car.fireJob && !car.ambJob){
              car._jWait = 0;
              car.next = null;
            }
          } else {
            car._jWait = 0;
          }
        } else if (car.s >= lineS - Math.max(0.95, car.speed * dt + 0.4) && (car.gap == null || car.gap > 1.1)){
          car._jWait = 0;
          claimNode(car, node, car.next.turn, inYaw);
        }
      }
    } else if (car.next && node.edges && node.edges.length === 2){
      // 2-边衔接节点（如老城外缘 2.5m 短接缝或 2.9m 衔接段）：若前方紧邻短段+真路口，提前在此节点外等待
      const nl = laneOf(car.next.edge, car.next.dir);
      if (nl.total < (car.length3 || 3.8) + 4.5 && !exitLaneClear(car, car.next)){
        const trim = car.next.trim || 0;
        const seamStop = Math.min(lane.total - trim - 0.15, Math.max(0.25, lane.total - (car.length3 || 3.8) * 0.5 - 1.1));
        junctionBlocked = true;
        stopS = Math.min(stopS ?? Infinity, car.s <= seamStop + 0.35 ? seamStop : car.s);
      }
    }

    if (car.next && car.next.turn !== 'S'){
      const distToTurn = Math.max(0, rem - (car.next.trim || 0));
      if (distToTurn < 12){
        const cornerV = car.next.turn === 'U' ? 3.2 : 4.8;
        const preV = Math.sqrt(cornerV * cornerV + 2 * 3.8 * distToTurn);
        if (preV < target) target = preV;
      }
    }

    const evtCar = state.floor === 0 && car.y < 1.8 && (state.evt?.traffic || state.evt?.spacing) &&
      dist2(car.x, car.z, playerBody.x / 40, playerBody.y / 40) < 196 ? state.evt : null;
    if (evtCar?.traffic) target *= evtCar.traffic;
    const gap=vehicleGap(car);
    if (gap < 18){
      const damp = Math.min(1, (state.weather?.wetness || 0) + (state.weather?.snow || 0));
      const spK = evtCar?.spacing || 1;
      const lim = Math.max(0, (gap - 1.08 * spK - .47 * damp) / (0.86 + .44 * damp));
      if (lim < target) target = lim;
    }
    /* 公交到站：提前平滑减速进站，再靠边停稳 */
    if (car.type === 'bus'){
      car.busCooldown = Math.max(0, (car.busCooldown || 0) - dt);
      if (car.busHold > 0){
        car.busHold -= dt;
        target = 0;
        if (car.busHold <= 0){
          car.busHold = 0;
          car.busCooldown = 11;
          car.busStop = null;
        }
      } else if (car.busCooldown <= 0 && edge._busStops){
        const stops = edge._busStops;
        const bfx = car._fx ?? Math.sin(car.yaw), bfz = car._fz ?? Math.cos(car.yaw);
        let nearSt = null, nd = 13.0;
        for (let si = 0; si < stops.length; si++){
          const st = stops[si];
          if (st.cooldown > 0 || stopBroken(st)) continue;
          const dx = st.x - car.x, dz = st.z - car.z;
          const fwd = dx * bfx + dz * bfz;
          const lat = Math.abs(dx * -bfz + dz * bfx);
          if (fwd > -1.5 && fwd < nd && lat < 5.5){ nd = fwd; nearSt = st; }
        }
        if (nearSt){
          if (nd <= 3.6 && car.speed <= 4.5){
            car.busHold = 1.5;
            car.busStop = nearSt;
            nearSt.arrival = 1.8;
            nearSt.cooldown = 16;
            target = 0;
          } else if (nd > 0){
            target = Math.min(target, Math.max(1.6, Math.sqrt(5.2 * nd)));
          }
        }
      }
    }
    if (response==='brake') target = 0;
    // The raised track and expressway cross here as well. Only the street
    // lanes yield to pedestrians on the ground-level station crossing.
    if (near && edge.roadId === 'sail-loop' && onStreet() &&
        Math.abs(player.x - marinaX) < 3.65 && Math.abs(player.z - 604.75) < 5.4 &&
        Math.abs(car.z - 604.75) < 5.8 && Math.abs(car.x - marinaX) < 25){
      const tangent = polyAt(lane.pts, lane.cum, car.s, _pB).dx;
      const distance = (marinaX - car.x) * Math.sign(tangent) - 4.28 - .5 * car.length3;
      if (distance >= -.25) stopS = Math.min(stopS ?? Infinity, car.s + Math.max(0, distance));
    }
    const skidding = !!(car.effect?.slipT > 0 && car.effect?.spinout);
    const outOfControl = !!(car.effect?.brakeFailed || skidding);
    if (car.effect?.brakeFailed){
      stopS = null;
      target = Math.max(target, (car.cruise || 7) * 1.35);
    } else if (skidding){
      // 踩屎/水滑失控期间失去精准刹车：不再自动停在红灯/前车后方，保留惯性滑行
      stopS = null;
    } else if (stopS != null && car.s + car.speed * dt > stopS) target = 0;
    else if (stopS != null){
      const lim = Math.max(0, (stopS - car.s) * 1.9);
      if (lim < target) target = lim;
    }

    if (!skidding || car.effect?.brakeFailed){
      const accel = car.effect?.brakeFailed ? 9.5 : 5.8, brake = car.effect?.brakeFailed ? 0.5 : 13.5;
      if (car.speed < target) car.speed = Math.min(target, car.speed + accel * dt);
      else car.speed = Math.max(target, car.speed - brake * dt);
    }

    if (dt > 0 && !outOfControl) car.speed = Math.min(car.speed, Math.max(0, gap - .178) / dt);
    // 停止线或短接缝已在车后时只刹停，不倒退到上一帧之前。
    const startS=car.s;
    car.s += car.speed * dt;
    if (stopS != null && !outOfControl && car.s > stopS){
      car.s = Math.max(startS,stopS);
      car.speed = 0;
    }

    const trim = car.next ? (car.next.trim || 0) : 0;
    if (!junctionBlocked && car.s >= lane.total - trim - 0.02){
      const n = car.next || chooseNextPoly(car, player);
      if (!outOfControl && (isJunction || n.turn === 'U') && !node.airportSignal && car._inNode !== node){
        const inYaw = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pB).yaw;
        if ((isJunction && !emergencyEnroute && !signalGreenPoly(node, edge, dir)) || !canEnterNode(car, node, n, inYaw)){
          car.next = n;
          car.s = Math.max(startS,Math.min(car.s, lane.total - trim - 0.05));
          car.speed = 0;
          junctionBlocked = true;
        } else {
          claimNode(car, node, n.turn, inYaw);
        }
      }
      if (!junctionBlocked){
        car.next = null;
        car.fromY = edgeY(edge);
        car.toY = edgeY(n.edge);
        makeConnectorPoly(car, n);
        if (car.mode === 'turn'){
          updateSteerAndRoll(car, prevYaw, dt, near);
          return;
        }
      }
    }

    const p = lanePos(car.edge, car.dir, car.s, _pA);
    car.x = p.x;
    car.z = p.z;
    car.y = STREET_Y + (p.y != null ? p.y : edgeY(car.edge));
    // 按前后轴中心差分求航向，在折线弯道上严格 C1 连续，消除过顶点抖动
    let wantYaw = p.yaw;
    if (near && lane.total > 2.4){
      const half = Math.min(1.15, (car.length3 || 3.6) * 0.32);
      const s0 = Math.max(0, car.s - half), s1 = Math.min(lane.total, car.s + half);
      if (s1 - s0 > 0.4){
        const p0 = lanePos(car.edge, car.dir, s0, _pB);
        const p1 = lanePos(car.edge, car.dir, s1, _pC);
        wantYaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      }
    }
    car.yaw = angleLerp(car.yaw, wantYaw, Math.min(1, dt * (near ? 14 : 16)));
    const latOff = car.effect?.latOff || 0;
    if (latOff){
      car.x += Math.cos(car.yaw) * latOff;
      car.z -= Math.sin(car.yaw) * latOff;
    }
    updateSteerAndRoll(car, prevYaw, dt, near);
  }

  // 高速车辆驶抵下匝道/落地衔接处时，无缝切入地面城市路网（保留位置、朝向、车速与车顶骑乘状态，零瞬移消失）
  function handoffHighwayToStreet(car){
    if (!S || !S.net || !S.net.edges || !S.net.edges.length) return false;
    const cx = car.x, cz = car.z;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    const carW = car.width3 || 1.6, carL = car.length3 || 4.0;
    const edges = S.net.edges;
    const cands = [];
    for (let i = 0; i < edges.length; i++){
      const e = edges[i];
      if (e._blocked || e.elevated) continue;
      if (laneClearance(e) < Math.min(carW, 1.55) * 0.90) continue;
      // 快速包围盒过滤
      const minX = Math.min(e.a.x, e.b.x) - 10, maxX = Math.max(e.a.x, e.b.x) + 10;
      const minZ = Math.min(e.a.z, e.b.z) - 10, maxZ = Math.max(e.a.z, e.b.z) + 10;
      if (cx < minX || cx > maxX || cz < minZ || cz > maxZ) continue;
      for (const dir of [1, -1]){
        const lane = laneOf(e, dir);
        if (!lane || lane.total < 6.0) continue;
        // 在车道折线上找离当前位置最近的点
        let bestS = -1, bestD2 = 8.5 * 8.5;
        const pts = lane.pts, cum = lane.cum;
        for (let k = 0; k < pts.length - 1; k++){
          const a = pts[k], b = pts[k + 1];
          const abx = b.x - a.x, abz = b.z - a.z;
          const ab2 = abx * abx + abz * abz || 1;
          const t = clamp(((cx - a.x) * abx + (cz - a.z) * abz) / ab2, 0, 1);
          const px = a.x + abx * t, pz = a.z + abz * t;
          const d2 = (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
          if (d2 < bestD2){
            bestD2 = d2;
            bestS = cum[k] + (cum[k + 1] - cum[k]) * t;
          }
        }
        if (bestS < 0 || lane.total - bestS < 4.5) continue;
        const p = polyAt(lane.pts, lane.cum, bestS, _pB);
        const dot = fx * p.dx + fz * p.dz;
        if (dot < -0.35) continue;
        const d = Math.sqrt(bestD2);
        cands.push({ edge: e, dir, lane, s: bestS, x: p.x, z: p.z, y: p.y, dx: p.dx, dz: p.dz, yaw: p.yaw, d, dot });
      }
    }
    if (!cands.length) return false;
    // 优先选方向最顺且距离最近的落地车道；横街双方向分数相近时随机左右分流
    cands.sort((a, b) => (a.d - a.dot * 4.2) - (b.d - b.dot * 4.2));
    let pick = null;
    const topScore = cands[0].d - cands[0].dot * 4.2;
    const pool = cands.filter(c => (c.d - c.dot * 4.2) <= topScore + 1.4);
    const startIdx = pool.length > 1 ? Math.floor(S.rng() * pool.length) : 0;
    for (let k = 0; k < pool.length; k++){
      const c = pool[(startIdx + k) % pool.length];
      // 检查目标汇入点是否被已有街面车辆占据
      const targetS = Math.min(c.lane.total - 0.8, c.s + (c.dot > 0.75 && c.d < 1.2 ? 0.5 : 4.2));
      const tp = polyAt(c.lane.pts, c.lane.cum, targetS, _pC);
      let clear = true;
      const gcx = Math.floor(tp.x / 20), gcz = Math.floor(tp.z / 20);
      for (let ix = gcx - 1; ix <= gcx + 1 && clear; ix++){
        const row = (ix + 2048) * 4096;
        for (let iz = gcz - 1; iz <= gcz + 1 && clear; iz++){
          const list = gapGrid.get(row + (iz + 2048));
          if (!list) continue;
          for (let j = 0; j < list.length; j++){
            const o = list[j];
            if (o === car || !o.active || o.highway) continue;
            if (Math.abs((o.y || 0) - STREET_Y) > 1.6) continue;
            const minSep = (carL + (o.length3 || 3.8)) * 0.5 + 1.0;
            if (dist2(o.x, o.z, tp.x, tp.z) < minSep * minSep){ clear = false; break; }
          }
        }
      }
      if (clear){ pick = { ...c, targetS, tp }; break; }
    }
    if (!pick) return false;

    const info = ROAD_CLASS_INFO[pick.edge.cls] || ROAD_CLASS_INFO.street;
    car.highway = false;
    car.loop = null;
    car.loopId = null;
    car._exitedHw = true;
    car.edge = pick.edge;
    car.dir = pick.dir;
    car.sign = pick.dir;
    car.lineId = pick.edge.roadId || null;
    car.zone = pick.edge._zone || null;
    car.cls = pick.edge.cls || 'street';
    car.dkind = pick.edge.dkind || car.dkind || 'downtown';
    car.deckY = 0;
    car.slope = 0;
    car.next = null;
    car._inNode = null;
    car._nodeTurn = null;
    car.stuckT = 0;
    car._jWait = 0;
    car.cruise = clamp(info.speed * (0.9 + S.rng() * 0.2), 5.5, 13.5);
    car.speed = clamp(car.speed || 7.5, 2.8, car.cruise);

    const chord = Math.hypot(pick.tp.x - cx, pick.tp.z - cz);
    if (pick.d < 0.7 && pick.dot > 0.88){
      car.mode = 'drive';
      car.conn = null;
      car.s = clamp(pick.s, 0.2, pick.lane.total - 0.8);
      car.x = pick.x; car.z = pick.z;
      car.y = STREET_Y + (pick.y != null ? pick.y : edgeY(pick.edge));
      car.yaw = pick.yaw;
      return true;
    }
    // 用 C1 三次贝塞尔曲线从下匝道当前位姿平滑拐入目标街面车道，无跳变无瞬移
    const h = clamp(chord * 0.45, 0.8, 4.2);
    const x1 = cx + fx * h, z1 = cz + fz * h;
    const x2 = pick.tp.x - pick.tp.dx * h, z2 = pick.tp.z - pick.tp.dz * h;
    const lut = car._turnLut || (car._turnLut = new Float32Array(9));
    lut[0] = 0;
    let px = cx, pz = cz, total = 0;
    for (let i = 1; i <= 8; i++){
      const u = i * 0.125, m = 1 - u, m2 = m * m, u2 = u * u;
      const b0 = m2 * m, b1 = 3 * m2 * u, b2 = 3 * m * u2, b3 = u2 * u;
      const nx = b0 * cx + b1 * x1 + b2 * x2 + b3 * pick.tp.x;
      const nz = b0 * cz + b1 * z1 + b2 * z2 + b3 * pick.tp.z;
      total += Math.hypot(nx - px, nz - pz);
      lut[i] = total;
      px = nx; pz = nz;
    }
    const conn = car._conn || (car._conn = {});
    conn.x0 = cx; conn.z0 = cz;
    conn.x1 = x1; conn.z1 = z1;
    conn.x2 = x2; conn.z2 = z2;
    conn.x3 = pick.tp.x; conn.z3 = pick.tp.z;
    conn.lut = lut; conn.total = Math.max(0.5, total);
    conn.toEdge = pick.edge; conn.toDir = pick.dir;
    conn.trimOut = pick.targetS;
    conn.y0 = Math.max(0, (car.y || 0) - STREET_Y);
    conn.y1 = pick.tp.y != null ? pick.tp.y : edgeY(pick.edge);
    conn.turn = pick.dot > 0.72 ? 'S' : ((fx * pick.tp.dz - fz * pick.tp.dx) > 0 ? 'R' : 'L');
    conn.maxSpeed = clamp(Math.min(car.cruise, Math.sqrt(total * 3.4)), 2.5, 7.6);
    car.mode = 'turn';
    car.fromY = conn.y0;
    car.toY = conn.y1;
    car.conn = conn;
    car.connS = 0;
    car.s = pick.s;
    return true;
  }

  function stepHighwayCar(car, dt, near){
    const loop = car.loop;
    if (!loop) return;
    const prevYaw = car.yaw;
    let target = car.cruise * (S.wf || 1);
    const s = car.s;
    let stop = Infinity;
    if (loop.airport){
      if (loop.gates) for (const {node, s: gs, axis} of loop.gates){
        const rem = wrap(gs - s, loop.total);
        const lookAhead = Math.max(24, car.speed * car.speed / 22 + 8);
        if (rem < lookAhead){
          if (rem < 24) stop = Math.min(stop, airportStop(car, node, axis, rem, dt));
          else if (node.clearing || !RoadSignals.green(S.simTime, node, axis === 'y')) stop = Math.min(stop, Math.max(0, rem - 4.25 - car.length3 * .5));
        }
      }
      if (isFinite(stop)) target = Math.min(target, Math.sqrt(7.5 * stop), 1.9 * stop);
      const ahead = wrap(loop.curbS - s, loop.total);
      const nearCurb = Math.min(ahead, loop.total - ahead);
      if (nearCurb < 80) target = Math.min(target, 5.2 + Math.max(0, nearCurb - 27) * .12);
      if (nearCurb > 46) car.curbPassed = false;
      if (!car.curbPassed && ahead < 22){
        target = Math.min(target, Math.sqrt(5.4 * ahead));
        if (ahead < .35 || car.speed * dt >= ahead){
          car.busHold = 2.6 + S.rng() * 2.0;
          car.curbPassed = true;
          car.speed = 0;
        }
      }
      if (car.busHold > 0){
        car.busHold = Math.max(0, car.busHold - dt);
        target = 0;
      }
    }
    if (loop.through){
      const p = highwayAt(loop, s, _pA), q = highwayAt(loop, loop.open ? Math.min(loop.total, s + 14) : s + 14, _pB);
      const dot = p.dx * q.dx + p.dz * q.dz;
      // 高速车整体大幅提速，只在急弯或落地接驳段减速
      if (dot < .92) target = Math.min(target, dot < .75 ? 19 : 29);
      if ((loop.airport || loop.open) && Math.min(p.y, q.y) < 2.7) target = Math.min(target, 12);
    } else if ((s > loop.total - 12) || (s < 12)) target = Math.min(target, 12);
    if (S.hazards && S.hazards.length && (car.y || 0) < 2.0){
      const fx = car._fx !== undefined ? car._fx : Math.sin(car.yaw);
      const fz = car._fz !== undefined ? car._fz : Math.cos(car.yaw);
      const halfLen = (car.length3 || 4.2) * 0.5;
      const halfWid = (car.width3 || 1.6) * 0.5;
      for (let hi = 0; hi < S.hazards.length; hi++){
        const h = S.hazards[hi];
        if (Math.abs((car.y || 0) - (h.y || 0)) > 1.8) continue;
        const dx = h.x - car.x, dz = h.z - car.z;
        const fwd = dx * fx + dz * fz;
        if (fwd <= -h.r * 0.3 || fwd > 28) continue;
        const lat = Math.abs(dx * -fz + dz * fx);
        if (lat > h.r + halfWid) continue;
        const clear = Math.max(0, fwd - h.r - halfLen - 0.8);
        if (clear < stop) stop = clear;
      }
      if (isFinite(stop)) target = Math.min(target, Math.sqrt(7.5 * stop), 1.9 * stop);
    }
    const hSkidding = !!(car.effect?.slipT > 0 && car.effect?.spinout);
    const hOut = !!(car.effect?.brakeFailed || hSkidding);
    if (!hOut && car.gap != null){
      const brakeDist = Math.max(26, car.speed * car.speed / 24 + 8);
      if (car.gap < brakeDist){
        const safeGap = Math.max(0, car.gap - 2.6);
        target = Math.min(target, Math.sqrt(20 * safeGap), safeGap * 1.45);
      }
    }
    if (!hSkidding || car.effect?.brakeFailed){
      if (car.speed < target) car.speed = Math.min(target, car.speed + 11.5 * dt);
      else car.speed = Math.max(target, car.speed - 17 * dt);
    }
    if (dt > 0 && !hOut) car.speed = Math.min(car.speed, Math.max(0, car.gap - .35) / dt, stop / dt);
    if (loop.open){
      car.s += car.speed * dt;
      // 港城高架西口 / 西港接线落地时无缝汇入地面街道（不再凭空消失），仅在出口长期被堵死且视锥外才回收
      if (car.s >= loop.total - 5.0){
        if (handoffHighwayToStreet(car)) return;
        if (car.s >= loop.total - 1.2){
          car.s = loop.total - 1.2;
          car.speed = 0;
          car.stuckT = (car.stuckT || 0) + dt;
          const onBoard = riding(car);
          if (!onBoard && car.stuckT > 2.5 && (!S.viewValid || !inView(car.x, car.z, 6, (car.y || 0) + 1))){
            car.active = false;
            car.stuckT = 0;
          }
          return;
        }
      }
    } else {
      car.s = wrap(car.s + car.speed * dt, loop.total);
    }
    const p = highwayAt(loop, car.s, _pA);
    car.x = p.x;
    car.z = p.z;
    car.y = loop.through ? p.y : loop.y;
    car.deckY = loop.through && p.y != null ? p.y : loop.y;
    // 辅路/立交出口下匝道落地（新城北、白帆、望潮街、鹭湾、镜湖南）：约半数车辆及玩家骑乘的车辆真正驶下高速进入地面路网！
    if (loop.local && !loop.open && !loop.airport && (car.y || 0) < 0.35 && !car.effect){
      const nowT = S ? S.simTime : 0;
      if (nowT >= (car._exitRollAt || 0)){
        car._exitRollAt = nowT + 10;
        const onBoard = riding(car);
        if ((onBoard || S.rng() < 0.55) && handoffHighwayToStreet(car)) return;
      }
    }
    let wantYaw = p.yaw;
    if (loop.through){
      const half = Math.min(1.4, (car.length3 || 4.2) * 0.34);
      const p0 = highwayAt(loop, car.s - half, _pB);
      const p1 = highwayAt(loop, car.s + half, _pC);
      const hdx = p1.x - p0.x, hdz = p1.z - p0.z, hl = Math.hypot(hdx, hdz);
      if (hl > 0.3){
        wantYaw = Math.atan2(hdx, hdz);
        const wantSlope = Math.atan2((p1.y || 0) - (p0.y || 0), hl);
        car.slope = lerp(car.slope || 0, wantSlope, Math.min(1, dt * 12));
      }
    }
    car.yaw = angleLerp(car.yaw, wantYaw, Math.min(1, dt * 14));
    const hLat = car.effect?.latOff || 0;
    if (hLat){
      car.x += Math.cos(car.yaw) * hLat;
      car.z -= Math.sin(car.yaw) * hLat;
    }
    updateSteerAndRoll(car, prevYaw, dt, near);
  }

  return {stepStreetTraffic,stepHighwayCar};
}
