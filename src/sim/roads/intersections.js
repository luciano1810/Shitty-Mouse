// 路口占用、排队、信号和同车道间距。高度判定先于平面间距，避免桥上桥下互相阻挡。
function intersections(S,{lanes,state,gapGrid}){
  const {dist2} = CityMath;
  const {laneOf, polyAt} = lanes;
  const _pC={}, _pD={};
  // 两套车流共享停止线。已越线的车辆先清空路口，换相后再放横向车辆，
  // 也避免左转车与同相位直行车抢占同一块路面。只锁定已经到线的车辆。
  function airportStop(car,node,axis,rem,dt){
    const stop=rem-4.25-car.length3*.5;
    if(stop<-.01 || stop>14)return Infinity;
    if(node.clearing===car)return Infinity;
    if(node.clearing || !RoadSignals.green(S.simTime, node, axis === 'y'))return Math.max(0,stop);
    if(!car.highway && car.next && !exitLaneClear(car,car.next))return Math.max(0,stop);
    if(stop<=(car.speed+5.6*dt)*dt+.025 && (car.gap==null || car.gap>1.1)){
      node.clearing=car;
      node.clearingAt=S ? S.simTime : 0;
      node.clearingStallAt=null;
    }
    return Infinity;
  }

  function releaseNode(car){
    const n = car._inNode;
    if (!n) return;
    const occ = n._occ;
    if (occ){
      const idx = occ.indexOf(car);
      if (idx >= 0) occ.splice(idx, 1);
    }
    car._inNode = null;
    car._nodeTurn = null;
    car._claimEdge = null;
    car._claimDir = 0;
  }

  function hasExitedNode(c, node){
    if (c.mode !== 'drive') return false;
    // 只有已完成过弯并进入出口边（或掉头进入反向车道）才算离开路口；入弯前绝不能因距离提前删锁！
    const exited = c.edge !== c._claimEdge || c.dir !== c._claimDir;
    if (!exited) return false;
    const clear = (node.crossR || 1.8) + (c.length3 || 3.8) * 0.46;
    if (dist2(c.x, c.z, node.x, node.z) > clear * clear) return true;
    if (c.s > (node.crossR || 1.8) + 0.45 && c.speed < 0.25) return true;
    return false;
  }

  function pruneNodeOcc(node){
    const occ = node._occ;
    if (!occ || !occ.length) return;
    const now = S ? S.simTime : 0;
    for (let i = occ.length - 1; i >= 0; i--){
      const c = occ[i];
      if (!c.active || c.effect?.crashed || c._inNode !== node){
        occ.splice(i, 1);
        continue;
      }
      if (hasExitedNode(c, node)){
        releaseNode(c);
        continue;
      }
      // 仅当车辆在路口外彻底停死超时或转弯彻底卡死超时，才释放路口锁，并给 2.5s 冷却避免立刻抢回锁饿死其他方向
      const approaching = c.mode === 'drive' && c.edge === c._claimEdge && c.dir === c._claimDir;
      if (approaching && c.speed < 0.12 && now - (c._claimTime || 0) > 3.2){
        c._reclaimAfter = now + 2.5;
        releaseNode(c);
      } else if (!approaching && c.mode === 'drive' && c.speed < 0.12 && now - (c._claimTime || 0) > 6.5){
        c._reclaimAfter = now + 2.5;
        releaseNode(c);
      } else if (c.mode === 'turn' && (c.stuckT || 0) > 4.5 && now - (c._claimTime || 0) > 6.5){
        c._reclaimAfter = now + 2.5;
        releaseNode(c);
      }
    }
  }

  function claimNode(car, node, turn, inYaw){
    if (car._inNode === node) return;
    if (car._inNode) releaseNode(car);
    if (!node._occ) node._occ = [];
    node._occ.push(car);
    car._inNode = node;
    car._nodeTurn = turn;
    car._nodeYaw = inYaw;
    car._claimEdge = car.edge;
    car._claimDir = car.dir;
    car._claimTime = S ? S.simTime : 0;
  }

  function exitLaneClear(car, next){
    if (!next || !next.edge) return true;
    const nextLane = laneOf(next.edge, next.dir);
    const carLen = car.length3 || 3.8;
    const entryS = Math.min(nextLane.total, next.trimOut || 1.5);
    const p3 = polyAt(nextLane.pts, nextLane.cum, entryS, _pD);
    const isShort = nextLane.total < carLen + 4.5;
    const isTight = nextLane.total < 24;
    // 极短连接段（如 2.5m/2.9m/4m/6m 衔接段）：
    // 直行通过时要求远端同轴绿灯；但右转/左转进入垂直短段时，因远端路口与本路口相位同步（NS/EW 互斥），
    // 绝不可要求远端同时绿灯（否则转弯永远 0% 绿灯死锁），只需确保短段内无滞留车即可。
    if (isShort){
      const farNode = next.dir > 0 ? next.edge.b : next.edge.a;
      if (farNode && farNode.edges && farNode.edges.length >= 3 && !farNode.signalBroken){
        const fitLen = carLen + (farNode.clearR || 2.5) + 0.5;
        if (nextLane.total < fitLen){
          if (next.turn === 'S' && !signalGreenPoly(farNode, next.edge, next.dir)) return false;
          pruneNodeOcc(farNode);
          if (farNode._occ && farNode._occ.length > 0) return false;
        }
      }
    }
    const needS = isShort ? nextLane.total + 1 : Math.min(nextLane.total * 0.68, entryS + carLen + 0.85);
    const gcx = Math.floor(p3.x / 20), gcz = Math.floor(p3.z / 20);
    for (let ix = gcx - 1; ix <= gcx + 1; ix++){
      const row = (ix + 2048) * 4096;
      for (let iz = gcz - 1; iz <= gcz + 1; iz++){
        const list = gapGrid.get(row + (iz + 2048));
        if (!list || !list.length) continue;
        for (let k = 0; k < list.length; k++){
          const o = list[k];
          if (o === car || !o.active || o.highway) continue;
          if (Math.abs((o.y || 0) - (car.y || 0)) > 1.6) continue;
          if (o.edge === next.edge && o.dir === next.dir && o.mode === 'drive'){
            if (isShort) return false;
            const oRear = o.s - (o.length3 || 3.8) * 0.5;
            if (oRear < entryS + carLen * 0.5 + 0.85 && (isTight || o.speed < 2.2)) return false;
            if (o.s < needS && o.speed < 1.4) return false;
          } else if (o.mode === 'turn' && o.conn && o.conn.toEdge === next.edge && o.conn.toDir === next.dir){
            if (isShort) return false;
            if (dist2(o.x, o.z, p3.x, p3.z) < (carLen * 0.5 + (o.length3 || 3.8) * 0.5 + 0.9) ** 2) return false;
          }
        }
      }
    }
    return true;
  }

  function canEnterNode(car, node, next, inYaw){
    if (car._inNode === node) return true;
    if (car._reclaimAfter && (S ? S.simTime : 0) < car._reclaimAfter) return false;
    pruneNodeOcc(node);
    if (node.signalBroken){
      // 红绿灯失灵时失去信号灯互斥保护，只保留出口防死锁，交叉方向车辆会同时抢行酿成车祸
      return exitLaneClear(car, next);
    }
    const occ = node._occ;
    if (occ && occ.length){
      for (let i = 0; i < occ.length; i++){
        const o = occ[i];
        if (o === car) continue;
        // 仅允许互不交叉的同向跟驰或对向平行直行同时过路口，任何转向/横穿均等待清空
        const bothStraight = next.turn === 'S' && o._nodeTurn === 'S';
        const sameStream = bothStraight && o.edge === car.edge && o.dir === car.dir;
        const oppParallel = bothStraight && Math.cos(inYaw - o._nodeYaw) < -0.82;
        if (!sameStream && !oppParallel) return false;
      }
    }
    // 检查路口交叉核心区是否有正在穿行/滞留的跨向或转弯车辆（如礼让行人停在路口中央的车）
    const boxR = (node.crossR || 1.8) + (next.turn === 'U' ? 1.35 : 0.75);
    const turnBoxR = (node.crossR || 1.8) + 2.3;
    const boxR2 = boxR * boxR, turnBoxR2 = turnBoxR * turnBoxR;
    const gcx = Math.floor(node.x / 20), gcz = Math.floor(node.z / 20);
    for (let ix = gcx - 1; ix <= gcx + 1; ix++){
      const row = (ix + 2048) * 4096;
      for (let iz = gcz - 1; iz <= gcz + 1; iz++){
        const list = gapGrid.get(row + (iz + 2048));
        if (!list || !list.length) continue;
        for (let k = 0; k < list.length; k++){
          const o = list[k];
          if (o === car || !o.active || o.highway) continue;
          if (Math.abs((o.y || 0) - (car.y || 0)) > 1.6) continue;
          const d2 = dist2(o.x, o.z, node.x, node.z);
          const lim2 = o.mode === 'turn' ? turnBoxR2 : boxR2;
          if (d2 > lim2) continue;
          if (o.edge === car.edge && o.dir === car.dir) continue;
          // 1. 已经驶离本路口（正在出口车道或同边对向车道远去）的直行车不阻挡进路口（目标出口由 exitLaneClear 单独检查）
          // 2. 停在其它进口道停止线外等待本路口的未持锁车（o._inNode !== node）位于核心区外，不得与本车互相死锁
          if (o.mode === 'drive'){
            const oFromNode = o.dir > 0 ? o.edge.a : o.edge.b;
            const oToNode = o.dir > 0 ? o.edge.b : o.edge.a;
            if (oFromNode === node && (o.s > 1.8 || (o.edge === car.edge && o.dir === -car.dir && o.s > 1.0))) continue;
            if (oToNode === node && o._inNode !== node){
              const oLane = laneOf(o.edge, o.dir);
              if (oLane.total - o.s > (node.crossR || 1.8) * 0.65) continue;
              // 若本车已在短衔接段或绿灯前久等且路口无持锁车，不被未持锁的静止车互相堵死在核心区边缘
              if ((!occ || !occ.length) && (o.speed || 0) < 0.22 && ((car._jWait || 0) > 3.0 || (car.edge?.len || 99) < 12)) continue;
            }
          }
          const oppStraight = next.turn === 'S' && o.mode === 'drive' && Math.cos(inYaw - o.yaw) < -0.82;
          if (oppStraight) continue;
          return false;
        }
      }
    }
    if (!exitLaneClear(car, next)) return false;
    return true;
  }
  function leaderGap(car, list){
    const fx = car._fx !== undefined ? car._fx : Math.sin(car.yaw);
    const fz = car._fz !== undefined ? car._fz : Math.cos(car.yaw);
    const inTurn = car.mode === 'turn' && car.conn;
    let best = 999;
    for (let i = 0; i < list.length; i++){
      const o = list[i];
      if (o === car || !o.active) continue;
      if (car.highway && car.loop === o.loop){
        const ds = Math.abs(car.s - o.s);
        const loopLen = car.loop?.total || 0;
        // 机场地面环线存在自交路口：仅同一顺行段内跳过，跨分支交叉仍需 2D 礼让
        if (!car.loop?.airport || ds < 25 || ds > loopLen - 25) continue;
      }
      if (Math.abs((o.y || 0) - (car.y || 0)) > 1.75) continue;
      const dx = o.x - car.x, dz = o.z - car.z;
      if (dx * dx + dz * dz > 19 * 19) continue;
      if (!car.highway && dx*dx+dz*dz < 14*14) car._nearBodies.push(o);
      const a = o.yaw - car.yaw;
      const cosA = Math.cos(a);
      const groundAirport = (car.loop?.airport || o.loop?.airport) && (car.y || 0) < 1.8 && (o.y || 0) < 1.8;
      if ((car.highway || o.highway) && !groundAirport){
        if (cosA < .78) continue;
      } else if (inTurn){
        // 已进入路口转弯的车跟驰目标出口同向车及路口内其他转弯车，忽略停止线外对向等待车；
        // 掉头时 conn.toDir === -car.dir，绝不能跳过目标车道来车！
        const toEdge = car.conn.toEdge, toDir = car.conn.toDir;
        if (o.edge === toEdge && o.dir === -toDir && o.mode === 'drive') continue;
        if (car.conn.turn !== 'U' && o.edge === car.edge && o.dir === -car.dir && o.mode === 'drive') continue;
        if ((car.stuckT || 0) > 1.4 && (o.speed || 0) < 0.25 && !(o.edge === toEdge && o.dir === toDir && o.mode === 'drive')) continue;
        if (cosA < 0.35 && o.mode !== 'turn' && !(o.edge === toEdge && o.dir === toDir)) continue;
      } else {
        // 同一条道路的对向直行车辆各走半幅（含弯道），不互相拦停；不同道路的锐角 Y 岔仍保留碰撞判断
        if (o.mode === 'drive' && car.edge === o.edge && car.dir === -o.dir && cosA < -0.25) continue;
        if (o.mode === 'drive' && cosA < -0.92){
          if (car.edge && o.edge && car.edge.roadId && car.edge.roadId === o.edge.roadId){
            const latCheck = Math.abs(dx * -fz + dz * fx);
            if (latCheck > 0.42 * (car.width3 + o.width3)) continue;
          }
        }
      }
      const fwd = dx * fx + dz * fz;
      const sameStream = !car.highway && !o.highway && o.mode === 'drive' && car.mode === 'drive' && o.edge === car.edge && o.dir === car.dir;
      const minFwd = sameStream ? 0.05 : Math.min(-0.15, -((o.length3 || 3.8) * 0.16));
      if (fwd <= minFwd || fwd > 17) continue;
      const lat = Math.abs(dx * -fz + dz * fx);
      const s = Math.abs(Math.sin(a)), c = Math.abs(cosA);
      const oHalfLat = 0.5 * (c * o.width3 + s * o.length3);
      const oHalfFwd = 0.5 * (c * o.length3 + s * o.width3);
      if (lat > 0.5 * car.width3 + oHalfLat + 0.10) continue;
      const gap = fwd - 0.5 * car.length3 - oHalfFwd;
      if (car.highway || o.highway){
        // 高速合流/匝道汇入优先级：当两车同时落入彼此前方判定区（并排或斜向重叠）时，
        // 严格反对称判定领先者先驶离、后车让行；齐平时主线优先，其次按稳定 id 决胜，杜绝高速路口互锁。
        const oFx = o._fx !== undefined ? o._fx : Math.sin(o.yaw);
        const oFz = o._fz !== undefined ? o._fz : Math.cos(o.yaw);
        const oFwd = -dx * oFx - dz * oFz;
        if (oFwd > -0.25){
          const leadDiff = oFwd - fwd;
          if (leadDiff > 0.15) continue;
          if (leadDiff >= -0.15){
            const cPri = car.highway ? (!car.loop?.local && !car.loop?.airport ? 2 : 1) : 0;
            const oPri = o.highway ? (!o.loop?.local && !o.loop?.airport ? 2 : 1) : 0;
            if (cPri > oPri || (cPri === oPri && car.id > o.id)) continue;
          }
        }
      } else if (!sameStream){
        // 非同车道交叉/汇流/并排破局：
        // 1. 对方已经落在己方车头之后（fwd <= 0.2 且 oFwd > 0.25）时己方先走；
        // 2. 正在驶离路口且前方无目标路口的直行车，绝不因斜岔/邻边停在路口前的车（o.speed < 0.35 && o.next）而卡死；
        // 3. 双方都进入彼此前方或卡死停住时，按严格反对称优先级（弯内 > 正在离路口 > 持锁 > 领先 > id大）放行一方。
        const oFx = o._fx !== undefined ? o._fx : Math.sin(o.yaw);
        const oFz = o._fz !== undefined ? o._fz : Math.cos(o.yaw);
        const oFwd = -dx * oFx - dz * oFz;
        if (fwd <= 0.2 && oFwd > 0.25) continue;
        const carExiting = car.mode === 'drive' && !car.next && car.s < 18;
        const oWaiting = o.mode === 'drive' && !!o.next && !o._inNode && (o.speed || 0) < 0.35;
        if (carExiting && oWaiting && (cosA < -0.25 || gap < 0.5)) continue;
        if (cosA < 0.55 && car._inNode && !o._inNode && (gap > 0.35 || ((car.speed || 0) < 0.35 && (o.speed || 0) < 0.35))) continue;
        if (oFwd > minFwd && (gap > 0.35 || ((car.speed || 0) < 0.35 && (o.speed || 0) < 0.35))){
          const cPri = (car.mode === 'turn' ? 8 : 0) + (carExiting ? 4 : 0) + (car._inNode ? 2 : 0);
          const oPri = (o.mode === 'turn' ? 8 : 0) + (o.mode === 'drive' && !o.next && o.s < 18 ? 4 : 0) + (o._inNode ? 2 : 0);
          if (cPri > oPri) continue;
          if (cPri === oPri){
            if (oFwd > fwd + 0.20) continue;
            if (Math.abs(oFwd - fwd) <= 0.20 && car.id > o.id) continue;
          }
        }
      }
      if (gap < best) best = gap;
    }
    return best;
  }
  // 路口转弯期间也要能刹停，且单帧位移绝不超过剩余净距。
  function vehicleGap(car){
    let gap = car.gap == null ? 999 : car.gap;
    // 转弯和直行用同一组车身投影礼让直播车。
    if (!car.highway && car.y < 1.8 && state.cars.length){
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const halfLen = (car.length3 || 4.0) * 0.5;
      for (let si = 0; si < state.cars.length; si++){
        const sc = state.cars[si];
        if (!sc || !sc._storyCar) continue;
        const dx = sc.x / 40 - car.x, dz = sc.y / 40 - car.z;
        if (dx * dx + dz * dz > 225) continue;
        const ahead = dx * fx + dz * fz;
        const side = Math.abs(dx * fz - dz * fx);
        const scYaw = sc.turnYaw ?? (Math.PI / 2 - (sc.dir || 0) * Math.PI / 2);
        const scCos = Math.abs(Math.cos(scYaw - car.yaw)), scSin = Math.abs(Math.sin(scYaw - car.yaw));
        const scLen = (sc.w || 166) / 40, scWid = (sc.h || 72) / 40;
        const scHalfLat = 0.5 * (scCos * scWid + scSin * scLen);
        const scHalfFwd = 0.5 * (scCos * scLen + scSin * scWid);
        if (ahead > 0.2 && side < (car.width3 || 1.7) * 0.5 + scHalfLat + 0.28){
          const gStory = ahead - halfLen - scHalfFwd;
          if (gStory < gap) gap = Math.max(0, gStory);
        }
      }
    }
    return gap;
  }
  function turnSpeed(car,dt,desired){
    const gap=vehicleGap(car);
    let limit = Math.max(0, (gap - .34) * 2.2);
    if (dt > 0) limit = Math.min(limit, Math.max(0, gap - .20) / dt);
    const want = car.speed > desired ? Math.max(desired, car.speed - 13.5 * dt) : Math.min(desired, car.speed + 5.6 * dt);
    return Math.min(want, limit);
  }
  function hazardAheadOnLane(edge, dir, s, carLen = 3.8){
    const hs = edge._hazards;
    if (!hs || !hs.length) return null;
    const halfLen = (carLen || 3.8) * 0.5;
    let best = null, bestDist = Infinity;
    for (let i = 0; i < hs.length; i++){
      const h = hs[i];
      const hsPos = dir > 0 ? h.sF : h.sB;
      const distAhead = hsPos - h.r - halfLen - s;
      // 尚未越过事故区且前方即将进入
      if (hsPos + h.r * 0.4 > s && distAhead < 20 && distAhead < bestDist){
        bestDist = distAhead;
        best = { dist: distAhead, stopS: Math.max(0.4, hsPos - h.r - halfLen - 0.8), r: h.r, x: h.x, z: h.z };
      }
    }
    return best;
  }
  function signalGreenPoly(node, edge, dir){
    if (edge.cls === 'highway' || edge.cls === 'expressway') return true;
    if (!node.edges || node.edges.length <= 2) return true;
    const lane = laneOf(edge, dir);
    const p = polyAt(lane.pts, lane.cum, lane.total - 0.02, _pC);
    const ns = Math.abs(p.dz) >= Math.abs(p.dx);
    const hotRush = S.planRush && node.edges.some(e => e._hot);
    return RoadSignals.green(S.simTime, node, ns, hotRush);
  }
  return {airportStop,releaseNode,hasExitedNode,claimNode,exitLaneClear,canEnterNode,leaderGap,turnSpeed,vehicleGap,hazardAheadOnLane,signalGreenPoly};
}
