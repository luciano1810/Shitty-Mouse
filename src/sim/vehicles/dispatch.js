// 事故调度只持有道路、车辆和任务。真实车辆继续走普通车道、路口和碰撞流程。
function roadDispatch({edges, cars, lanes, clock, walkHeight, inView, edgeY, laneClearance,
                       polySpawnClear, placeStreetCar, notify}) {
  const {STREET_CARS} = StreetCapacity;
  const {dist, dist2} = CityMath;
  const {laneOf, polyAt, projectOnLine} = lanes;
  const _pA = {};
  const ambulances = [], engines = [];
  const rescueLength=RoadFleet.dimensions.fireTruck.len*RoadFleet.heavyScale;

  // 从现场向外反向搜索。消防车须有到达路线，救护车也可从邻近街道驶入。
  function routeTo(tx, tz, base = 0, {clearance=1.55,range=115,link=5.5,length=rescueLength,radius=26}={}){
    let targetEdge = null, bestProj = null, bestDist = radius;
    for (let i = 0; i < edges.length; i++){
      const e = edges[i];
      if (laneClearance(e,length) < clearance) continue;
      if (Math.abs(edgeY(e) - base) > 2.2) continue;
      if (!e.laneF || !e.laneB || e.laneF.total < 6.5 || e.laneB.total < 6.5) continue;
      const isDeadStub = (e.a.edges.length <= 1 || e.b.edges.length <= 1) && e.len < 8.5;
      if (isDeadStub) continue;
      const reach = e.len * 0.5 + bestDist + 4;
      if (dist2(e.midX, e.midZ, tx, tz) > reach * reach) continue;
      const pF = projectOnLine(e.laneF, tx, tz);
      const pB = projectOnLine(e.laneB, tx, tz);
      const useF = pF && (!pB || pF.dist <= pB.dist);
      const chosenP = useF ? pF : pB;
      if (!chosenP || chosenP.dist >= bestDist) continue;
      const sampleLane = useF ? e.laneF : e.laneB;
      const sp = polyAt(sampleLane.pts, sampleLane.cum, chosenP.t, _pA);
      const projY = sp.y != null ? sp.y : edgeY(e);
      if (Math.abs(projY - base) > 2.6) continue;
      bestDist = chosenP.dist;
      targetEdge = e;
      bestProj = { pF, pB };
    }
    if (!targetEdge) return null;
    const distMap = new Map();
    const nextMap = new Map();
    const clearMap = new Map();
    const targetClr = laneClearance(targetEdge);
    const frontier = [];
    const pushNode = (node, cost, step, minClr) => {
      if (!node || cost > range) return;
      const prev = distMap.get(node.id);
      if (prev != null && prev <= cost) return;
      distMap.set(node.id, cost);
      nextMap.set(node.id, step);
      clearMap.set(node.id, minClr);
      frontier.push({ node, cost });
    };
    const sF = bestProj.pF ? bestProj.pF.t : targetEdge.laneF.total * 0.5;
    const sB = bestProj.pB ? bestProj.pB.t : targetEdge.laneB.total * 0.5;
    pushNode(targetEdge.a, Math.max(0, sF), { edge: targetEdge, dir: 1 }, targetClr);
    pushNode(targetEdge.b, Math.max(0, sB), { edge: targetEdge, dir: -1 }, targetClr);
    while (frontier.length){
      let bestI = 0;
      for (let i = 1; i < frontier.length; i++){
        if (frontier[i].cost < frontier[bestI].cost) bestI = i;
      }
      const cur = frontier[bestI];
      frontier[bestI] = frontier[frontier.length - 1];
      frontier.pop();
      if (cur.cost > distMap.get(cur.node.id) + 1e-4) continue;
      const curClr = clearMap.get(cur.node.id) || targetClr;
      const nEdges = cur.node.edges || [];
      for (let i = 0; i < nEdges.length; i++){
        const e = nEdges[i];
        if (e === targetEdge) continue;
        const eClr = laneClearance(e,length);
        if (eClr < clearance) continue;
        if (Math.abs(edgeY(e) - base) > 3.5) continue;
        const nearTarget = dist2(e.midX, e.midZ, tx, tz) < (e.len * 0.5 + 12) ** 2;
        if (e._blocked && !nearTarget) continue;
        const dir = e.b === cur.node ? 1 : (e.a === cur.node ? -1 : 0);
        if (!dir) continue;
        const prevNode = dir > 0 ? e.a : e.b;
        const lane = laneOf(e, dir);
        if (!lane || lane.total < link) continue;
        const nextCost = cur.cost + lane.total;
        if (nextCost <= range){
          pushNode(prevNode, nextCost, { edge: e, dir }, Math.min(curClr, eClr));
        }
      }
    }
    return { targetEdge, sF, sB, distMap, nextMap, clearMap };
  }

  // 指定行程和救援派车共用车道图。短接缝允许通行，起终点仍选能停车的路段。
  function trip(kind,origin,stops){
    const {wid,len}=RoadFleet.dimensions[kind];
    const options={clearance:RoadFlow.requiredWidth(wid),length:len,link:0,range:0};
    const start=routeTo(origin.x,origin.z,0,options);
    if(!start)return null;
    const edge=start.targetEdge;
    let prev=origin;
    const legs=[];
    for(const stop of stops){
      options.range=dist(prev.x,prev.z,stop.x,stop.z)*2+30;
      const plan=routeTo(stop.x,stop.z,0,options);
      if(!plan)return null;
      legs.push(plan);
      prev=stop;
    }
    const costs=legs[0].distMap;
    const dir=(costs.get(edge.a.id)??Infinity)<(costs.get(edge.b.id)??Infinity)?-1:1;
    return {edge,dir,s:dir===1?start.sF:start.sB,legs};
  }

  function callAmbulance(tx, tz, victim){
    const now = clock();
    const base = victim?.deckY ?? (walkHeight(tx, tz) || 0);
    const calls = ambulances;
    if (calls.some(c => dist(c.tx, c.tz, tx, tz) < 18)) return false;
    if (cars.some(c => c.active && c.ambJob && c.ambJob.state !== 'crashed' && dist(c.ambJob.tx, c.ambJob.tz, tx, tz) < 18)) return false;
    calls.push({ tx, tz, base, victim: victim || null, spawnAt: now + 2.8 });
    return true;
  }
  function chainCb(prev, next){
    if (!next) return prev;
    if (!prev) return next;
    return function(...args){ prev(...args); next(...args); };
  }
  function callFireTruck(tx, tz, base = 0, opts = {}){
    // 高架或隔离的火场交给既有的延时响应。
    if (!routeTo(tx, tz, base || 0)) return false;
    const now = clock();
    const calls = engines;
    const existingCar = cars.find(c => c.active && c.fireJob && c.fireJob.state !== 'crashed' &&
      c.fireJob.state !== 'done' && c.fireJob.state !== 'timeout' &&
      Math.abs((c.fireJob.base || 0) - base) < 2.2 && dist(c.fireJob.tx, c.fireJob.tz, tx, tz) < 16);
    if (existingCar){
      if (opts.onSpawn) opts.onSpawn(existingCar);
      existingCar.fireJob.onDone = chainCb(existingCar.fireJob.onDone, opts.onDone);
      existingCar.fireJob.onCrash = chainCb(existingCar.fireJob.onCrash, opts.onCrash);
      return true;
    }
    const pending = calls.find(c => Math.abs((c.base || 0) - base) < 2.2 && dist(c.tx, c.tz, tx, tz) < 16);
    if (pending){
      pending.onSpawn = chainCb(pending.onSpawn, opts.onSpawn);
      pending.onDone = chainCb(pending.onDone, opts.onDone);
      pending.onCrash = chainCb(pending.onCrash, opts.onCrash);
      return true;
    }
    calls.push({
      tx, tz, base: base || 0,
      onSpawn: opts.onSpawn || null,
      onDone: opts.onDone || null,
      onCrash: opts.onCrash || null,
      spawnAt: now + (opts.immediate ? 0 : 0.6)
    });
    return true;
  }


  function available(job, player) {
    const {x,z} = player || {x:job.tx,z:job.tz};
    let farthest = null, best = 55*55;
    for (let i = 0; i < STREET_CARS; i++) {
      const car = cars[i];
      if (car.bus) continue;
      if (!car.active) return car;
      if (car.effect || car.ambJob || car.fireJob || car.type==='ambulance' || car.type==='fireTruck') continue;
      const d = dist2(car.x,car.z,x,z);
      if (d > best && !inView(car.x,car.z,4,car.y+1.3)) {
        best = d;
        farthest = car;
      }
    }
    return farthest;
  }

  function origin(job, slot, plan, fire, minD, maxD) {
    const {targetEdge,sF,sB,distMap,nextMap,clearMap} = plan || {};
    const targetClr = fire ? laneClearance(targetEdge) : 0;
    let best = null, bestScore = -Infinity;
    for (const e of edges) {
      const eClr = laneClearance(e,rescueLength);
      if (eClr < 1.55 || Math.abs(edgeY(e)-job.base) > (fire ? 3.5 : 3.2)) continue;
      const dMid = dist(e.midX,e.midZ,job.tx,job.tz);
      if (!fire && (dMid < minD-14 || dMid > maxD+14)) continue;
      if (e._blocked && !(fire && (e===targetEdge || dMid < e.len*.5+12))) continue;
      for (const dir of [1,-1]) {
        const lane = laneOf(e,dir);
        if (lane.total < 6.5) continue;
        const startNode = dir > 0 ? e.a : e.b, endNode = dir > 0 ? e.b : e.a;
        const m0 = (startNode.clearR || 3.05) + 2, m1 = (endNode.clearR || 3.05) + 2.4;
        if (lane.total - m0 - m1 < 1) continue;
        let s, roadDist, minClr;
        if (fire && e === targetEdge){
          const stopPos = dir > 0 ? sF : sB;
          const maxS = Math.min(lane.total - m1, stopPos - 14);
          if (maxS < m0) continue;
          s = Math.max(m0, Math.min(maxS, stopPos - 34));
          roadDist = Math.max(0, stopPos - s);
          minClr = targetClr;
        } else if (fire) {
          const nodeDist = distMap.get(endNode.id);
          if (nodeDist == null) continue;
          // 若起点正好反向离开目标则跳过
          const plannedFromEnd = nextMap.get(endNode.id);
          if (plannedFromEnd && plannedFromEnd.edge === e && plannedFromEnd.dir === -dir) continue;
          s = m0 + (lane.total - m0 - m1) * 0.5;
          roadDist = (lane.total - s) + nodeDist;
          minClr = Math.min(eClr, clearMap.get(endNode.id) || targetClr, targetClr);
        } else {
          s = m0 + (lane.total - m0 - m1) * 0.5;
        }
        const p = polyAt(lane.pts,lane.cum,s,_pA);
        const distance = dist(p.x,p.z,job.tx,job.tz);
        if (!fire) roadDist = distance;
        if (roadDist < minD || roadDist > maxD || distance < Math.min(14,minD*.7)) continue;
        if (inView(p.x,p.z,4,(p.y ?? edgeY(e))+1.3) || !polySpawnClear(e,dir,s,slot)) continue;
        const align = (p.dx*(job.tx-p.x)+p.dz*(job.tz-p.z))/distance;
        const score = fire
          ? align*22 - Math.abs(roadDist-40)*.9 + (e===targetEdge ? 8 : 0)
          : align*38 - Math.abs(distance-44)*.75 + (plan && (e===targetEdge || distMap.has(endNode.id)) ? 28 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = {e,dir,s,minClr,p:{...p}};
        }
      }
    }
    return best;
  }

  function send(job, player, fire) {
    const plan = routeTo(job.tx,job.tz,job.base);
    if (fire && !plan) return false;
    const car = available(job,player);
    if (!car) return false;
    const start = origin(job,car,plan,fire,fire?24:26,fire?82:85)
               || origin(job,car,plan,fire,fire?18:20,fire?120:128);
    if (!start) return false;
    const type = fire ? 'fireTruck' : 'ambulance';
    if (!placeStreetCar(car,start.e,start.dir,start.s,start.p,null,type,start.minClr)) return false;
    car.cruise *= fire ? 1.28 : 1.24;
    car.speed = Math.max(car.speed,car.cruise*(fire ? .82 : .8));
    car.grace = fire ? .20 : .25;
    const {tx,tz,base} = job;
    const task = {tx,tz,base,targetEdge:plan?.targetEdge ?? null,nextMap:plan?.nextMap ?? null,
                  state:'enroute',born:clock(),minD:Infinity};
    if (fire) {
      car.fireJob = {...task,sprayT:0,spraying:false,wet:false,safe:false,stuckT:0,
                     onDone:job.onDone,onCrash:job.onCrash};
      job.onSpawn?.(car);
      if (!player || dist(player.x,player.z,tx,tz)<42) notify(tx,tz,'消防车已出车，正沿道路赶往火场！','#ff8c66');
    } else {
      car.ambJob = {...task,victim:job.victim,stopT:0};
      notify(tx,tz,'救护车已出车，正从远处赶来！','#9fd8ff');
    }
    return true;
  }

  function process(calls, player, fire) {
    const now = clock();
    for (let i = calls.length-1; i>=0; i--) {
      const job = calls[i];
      if (now < job.spawnAt) continue;
      if (!send(job,player,fire)) {
        if (now <= job.spawnAt+8) continue;
        job.onCrash?.(null);
      }
      calls.splice(i,1);
    }
  }

  return {
    routeTo, trip, callAmbulance, callFireTruck,
    step(player){ process(ambulances,player,false); process(engines,player,true); },
    reset(){ ambulances.length = engines.length = 0; }
  };
}
