// 候车点和长椅由城市布局决定，运行时只按设施状态筛掉损坏点位。
function streetSites(city, net, {ground, roomFor, space, rng, OPEN_Y}) {
  const PI=Math.PI;
  const {polyAt, buildWalkPaths}=LaneGraph;
  const {clamp, dist2, lerp}=CityMath;
  const {WALK_Y, MAX_STOPS}=StreetCapacity;
  const groundRows=city._ground || city.minimapData().groundRows;
  function makePath(pts){
    const n = pts.length;
    const cum = [0];
    let total = 0;
    for (let i = 0; i < n; i++){
      const a = pts[i], b = pts[(i + 1) % n];
      total += Math.hypot(b.x - a.x, b.z - a.z);
      cum.push(total);
    }
    return { pts: pts, cum: cum, total: total, n: n };
  }

  function groundCharAt(x, z){
    const {COLS:cols, ROWS:rws}=city;
    const tx = Math.floor(x), tz = Math.floor(z);
    if (tx<0 || tz<0)return city.fringe?.cell(tx,tz)||null;
    if (tx >= cols || tz >= rws) return null;
    if(tx<=city.LEGACY?.x1 && tz<=city.LEGACY?.y1)return ground.grid?.[tz]?.[tx]||null;
    const row = groundRows[tz];
    if (row == null) return null;
    return typeof row === 'string' ? row.charAt(tx) : row[tx];
  }

  /* =========================================================
     6b. 场所锚点：市场 / 公园长椅 / 公交站 / 工地 / 码头
     ---------------------------------------------------------
     只读 CITY3D.fillers，把「人应该在哪」变成锚点；
     运行时人物仍然走 CL3 的人行道折线，不从锚点凭空出现。
     ========================================================= */
  /* 东港鱼市临水步道由 CWATER 独占布景，任何本模块落点都避开 */
  function standingRoom(x,z,r=.32){
    if(city.site&&newBayRoads.noFoot(x,z))return false;
    if(space.inMarket(x,z)||space.clearway(x,z))return false;
    if(city.worksite?.contains(x,z,1)||city.worksite?.access(x,z))return false;
    return roomFor(x,z,r);
  }
  function districtKindAt(x, z){
    const d = city.districtAt(x, z);
    return (d && d.kind) || 'downtown';
  }
  function openAt(x, z){
    if (!standingRoom(x,z)) return false;
    const ch = groundCharAt(x, z);
    return ch === 'c' || ch === 'z' || ch === 'y';
  }
  function workAt(x, z){
    if (!standingRoom(x,z)) return false;
    const ch = groundCharAt(x, z);
    return ch === 'c' || ch === 'z' || ch === 'y' || ch === 'g' || ch === 'a';
  }
  function segClear(x0, z0, x1, z1, fn){
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(d / 1.2));
    for (let i = 0; i <= steps; i++){
      const t = i / steps;
      if (!fn(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
    }
    return true;
  }
  function insetLoop(x0, y0, x1, y1, inset, closed){
    const ax0 = x0 + inset, ax1 = x1 - inset, az0 = y0 + inset, az1 = y1 - inset;
    if (ax1 - ax0 < 0.7 || az1 - az0 < 0.7) return null;
    const pts = [
      { x: ax0, z: az0 }, { x: ax1, z: az0 },
      { x: ax1, z: az1 }, { x: ax0, z: az1 }
    ];
    for (let i = 0; i < pts.length; i++){
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (!segClear(a.x, a.z, b.x, b.z, openAt)) return null;
    }
    const p = makePath(pts);
    p.closed = true;
    return p;
  }
  function lineLoop(x0, z0, x1, z1){
    if (!segClear(x0, z0, x1, z1, openAt)) return null;
    const p = makePath([{ x: x0, z: z0 }, { x: x1, z: z1 }]);
    p.closed = false;
    return p;
  }
  function lineLoopWork(x0, z0, x1, z1){
    if (!segClear(x0, z0, x1, z1, workAt)) return null;
    const p = makePath([{ x: x0, z: z0 }, { x: x1, z: z1 }]);
    p.closed = false;
    return p;
  }

  function buildPlaceAnchors(city){
    const out = [];
    const fillers = (city && city.fillers) || [];
    let n = 0;
    function push(a){
      if (!standingRoom(a.x,a.z,a.bench?1.1:.34)) return;
      a.id = a.id || ('pa-' + (++n));
      a.district = a.district || districtKindAt(a.x, a.z);
      if (a.y == null){
        a.y = city.walkHeightAt(a.x,a.z) || OPEN_Y;
        if (!(a.y > 0.02)) a.y = OPEN_Y;
      }
      out.push(a);
    }

    for (let fi = 0; fi < fillers.length; fi++){
      const f = fillers[fi];
      if (!f || f.under || f.kind === 'pier' || space.reservedLot(f)) continue;
      const x0 = f.x0, y0 = f.y0, x1 = f.x1, y1 = f.y1;
      const cx = (x0 + x1) * 0.5, cz = (y0 + y1) * 0.5;
      const kind = f.kind;

      if (kind === 'market' || kind === 'nightmarket' || kind === 'tempmarket' || kind === 'fishmarket'){
        const ax0 = x0 + 1.05, ax1 = x1 - 1.05, az0 = y0 + 1.05, az1 = y1 - 1.05;
        if (ax1 - ax0 < 1.0 || az1 - az0 < 1.0) continue;
        const alongX = (ax1 - ax0) >= (az1 - az0);
        const count = kind === 'nightmarket' ? 4 : (kind === 'fishmarket' ? 4 : 3);
        for (let i = 0; i < count; i++){
          const t = (i + 0.5) / count;
          const edge = i % 2 ? 0.18 : 0.82;
          const x = alongX ? lerp(ax0, ax1, t) : lerp(ax0, ax1, edge);
          const z = alongX ? lerp(az0, az1, edge) : lerp(az0, az1, t);
          if (!openAt(x, z)) continue;
          const faceX = alongX ? 0 : (edge < 0.5 ? 1 : -1);
          const faceZ = alongX ? (edge < 0.5 ? 1 : -1) : 0;
          push({
            type: kind === 'fishmarket' ? 'fish' : (kind === 'nightmarket' ? 'night' : 'market'),
            postType: i === 0 ? 'vendor' : 'browse',
            identity: kind === 'fishmarket' ? (i < 2 ? 'fisher' : 'shopper') : (i === 0 ? 'shopper' : (i === 1 ? 'tourist' : 'resident')),
            x: x, z: z, yaw: Math.atan2(faceX, faceZ),
            phone: i === count - 1 && kind !== 'fishmarket',
            crate: kind === 'fishmarket' && i < 2,
            pose: 'stand', fillerId: f.id, loop: null
          });
        }
        /* 店前人行道上站 4 个顾客：从街上看过去就是市场人流，且不会藏进摊位 */
        const wp = nearestWalkPathTo(cx, cz, 28);
        if (wp){
          const rp = polyAt(wp.path.pts, wp.path.cum, wp.s);
          const tx = rp.dx || 0, tz = rp.dz || 1;
          for (let i = 0; i < 4; i++){
            const off = (i - 1.5) * 1.05;
            const x = rp.x + tx * off;
            const z = rp.z + tz * off;
            if (!openAt(x, z)) continue;
            push({
              type: kind === 'fishmarket' ? 'fish' : (kind === 'nightmarket' ? 'night' : 'market'),
              postType: 'browse', identity: i === 3 ? 'child' : (i === 1 ? 'tourist' : 'shopper'),
              x: x, z: z, yaw: Math.atan2(cx - x, cz - z), pose: 'stand',
              phone: i === 2, pet: i === 3, crate: false, fillerId: f.id, loop: null,
              front: true
            });
          }
        }
        /* 摊位前的空地再放 4 个人：从高处/街上看都是真实的人流 */
        if (wp){
          const rp0 = polyAt(wp.path.pts, wp.path.cum, wp.s);
          const baseAng = Math.atan2(rp0.z - cz, rp0.x - cx);
          const BAD = { cafe: 1, newsstands: 1, bikeshare: 1, art: 1, fountain: 1, pool: 1, playground: 1, dogpark: 1, parking: 1, loading: 1 };
          const picked = [];
          for (let k = 0; k < 4; k++){
            const ang = baseAng + (-1.25 + k * 0.83);
            const rad = 4.2;
            const x = cx + Math.cos(ang) * rad;
            const z = cz + Math.sin(ang) * rad;
            if (!openAt(x, z)) continue;
            if (x >= x0 && x <= x1 + 1 && z >= y0 && z <= y1 + 1) continue;
            const fl = city.fillAt ? city.fillAt(Math.floor(x), Math.floor(z)) : null;
            if (fl && BAD[fl.kind]) continue;
            let tooClose = false;
            for (let q = 0; q < picked.length; q++) if (dist2(picked[q].x, picked[q].z, x, z) < 1.2 * 1.2) tooClose = true;
            if (tooClose) continue;
            picked.push({ x: x, z: z });
            push({
              type: kind === 'fishmarket' ? 'fish' : (kind === 'nightmarket' ? 'night' : 'market'),
              postType: 'browse', identity: k === 2 ? 'child' : (k === 1 ? 'tourist' : 'shopper'),
              x: x, z: z, yaw: Math.atan2(cx - x, cz - z), pose: 'stand',
              phone: k === 3, pet: k === 2, crate: false, fillerId: f.id, loop: null,
              front: true
            });
          }
        }
        if (kind === 'fishmarket' && alongX && ax1 - ax0 > 5){
          const p = lineLoop(ax0 + 0.6, cz + 0.9, ax1 - 0.6, cz + 0.9);
          if (p) push({
            type: 'wharf', postType: 'carry', identity: 'fisher',
            x: p.pts[0].x, z: p.pts[0].z, yaw: 0, pose: 'carry', crate: true,
            fillerId: f.id, loop: p
          });
        }
        continue;
      }

      if (kind === 'busterminal'){
        const ax0 = x0 + 1.0, ax1 = x1 - 1.0, az0 = y0 + 1.0, az1 = y1 - 1.0;
        if (ax1 - ax0 < 1.6 || az1 - az0 < 1.2) continue;
        const alongX = (ax1 - ax0) >= (az1 - az0);
        for (let i = 0; i < 4; i++){
          const t = (i + 0.5) / 4;
          const x = alongX ? lerp(ax0, ax1, t) : cx;
          const z = alongX ? cz : lerp(az0, az1, t);
          if (!workAt(x, z)) continue;
          push({
            type: 'bus', postType: 'queue', identity: i % 2 ? 'office' : 'shopper',
            x: x, z: z, yaw: alongX ? 0 : PI * 0.5, phone: true, pose: 'stand',
            fillerId: f.id, loop: null
          });
        }
        continue;
      }

      if (kind === 'construction'){
        const ax0 = x0 + 0.8, ax1 = x1 - 0.8, az0 = y0 + 0.8, az1 = y1 - 0.8;
        const mx = (ax0 + ax1) * 0.5;
        for (let i = 0; i < 3; i++){
          const x = clamp(mx + (i - 1) * 0.95, ax0, ax1);
          const z = clamp(az1 - 0.4, az0, az1);
          if (!workAt(x, z)) continue;
          const loop = i === 1 ? lineLoopWork(clamp(x - 1.2, ax0, ax1), z, clamp(x + 1.2, ax0, ax1), z) : null;
          push({
            type: 'site', postType: i === 2 ? 'vendor' : (i === 1 ? 'carry' : 'work'),
            identity: 'worker', x: x, z: z, yaw: PI, pose: 'stand',
            crate: i === 1, phone: i === 2, fillerId: f.id, loop: loop
          });
        }
        continue;
      }

      if (kind === 'containeryard' || kind === 'loading' || kind === 'wastetransfer'){
        const ax0 = x0 + 0.9, ax1 = x1 - 0.9, az0 = y0 + 0.9, az1 = y1 - 0.9;
        if (ax1 - ax0 < 1.0 || az1 - az0 < 0.9) continue;
        const mx = (ax0 + ax1) * 0.5;
        const mz = (az0 + az1) * 0.5;
        const loop = lineLoopWork(clamp(mx - 1.1, ax0, ax1), mz, clamp(mx + 1.1, ax0, ax1), mz);
        for (let i = 0; i < 2; i++){
          const x = clamp(mx + (i ? 0.55 : -0.55), ax0, ax1);
          const z = clamp(az1 - 0.3, az0, az1);
          if (!workAt(x, z)) continue;
          push({
            type: 'site', postType: i === 0 ? 'work' : (loop ? 'carry' : 'vendor'),
            identity: 'worker', x: x, z: z, yaw: PI, pose: 'stand',
            crate: i === 1, phone: i === 1 && !loop, fillerId: f.id,
            loop: i === 1 ? loop : null
          });
        }
        continue;
      }

      if (kind === 'dock' || kind === 'boardwalk' || kind === 'openstorage'){
        const ax0 = x0 + 1.0, ax1 = x1 - 1.0, az0 = y0 + 1.0, az1 = y1 - 1.0;
        if (ax1 - ax0 < 1.4 || az1 - az0 < 1.0) continue;
        const alongX = (ax1 - ax0) >= (az1 - az0);
        const cx2 = (ax0 + ax1) * 0.5, cz2 = (az0 + az1) * 0.5;
        const loop = alongX
          ? lineLoopWork(ax0 + 0.6, cz2, ax1 - 0.6, cz2)
          : lineLoopWork(cx2, az0 + 0.6, cx2, az1 - 0.6);
        if (!loop) continue;
        push({
          type: kind === 'boardwalk' ? 'boardwalk' : 'wharf',
          postType: 'carry', identity: 'fisher', x: loop.pts[0].x, z: loop.pts[0].z,
          yaw: 0, pose: 'carry', crate: true, fillerId: f.id, loop: loop
        });
        continue;
      }

      if (kind === 'pocketpark' || kind === 'setbackgarden' || kind === 'courtyard'){
        if (x1 - x0 < 3.2 || y1 - y0 < 3.2) continue;
        const sx = clamp(cx, x0 + 1.2, x1 - 1.2);
        const sz = y0 + 0.82;
        if (openAt(sx, sz)){
          push({
            type: 'park', postType: 'sit', identity: rng() < 0.55 ? 'resident' : 'office',
            x: sx, z: sz, yaw: 0, pose: 'sit', phone: rng() < 0.45,
            fillerId: f.id, loop: null,
            bench: { x: sx, z: sz + 0.02, yaw: 0 }
          });
        }
        const loop = insetLoop(x0, y0, x1, y1, 1.15, true);
        if (loop && (x1 - x0) * (y1 - y0) > 26){
          push({
            type: 'park', postType: 'stroll', identity: rng() < 0.5 ? 'resident' : 'tourist',
            x: loop.pts[0].x, z: loop.pts[0].z, yaw: 0, pose: 'stand',
            fillerId: f.id, loop: loop
          });
        }
        continue;
      }

      if (kind === 'playground' || kind === 'dogpark'){
        const loop = insetLoop(x0, y0, x1, y1, 1.2, true);
        if (!loop) continue;
        push({
          type: kind === 'playground' ? 'playground' : 'dogpark',
          postType: 'play', identity: 'child',
          x: loop.pts[0].x, z: loop.pts[0].z, yaw: 0, pose: 'stand',
          pet: true, fillerId: f.id, loop: loop
        });
        if (kind === 'playground' && x1 - x0 > 5 && y1 - y0 > 5){
          const px = clamp(cx + (x1 - x0) * 0.28, x0 + 0.8, x1 - 0.8);
          const pz = clamp(y1 - 0.85, y0 + 0.8, y1 - 0.8);
          if (openAt(px, pz)){
            push({
              type: 'playground', postType: 'parent', identity: 'resident',
              x: px, z: pz,
              yaw: PI, pose: 'stand', phone: true, fillerId: f.id, loop: null
            });
          }
        }
      }
    }
    return out;
  }

  function buildBusStops(city){
    const out = [];
    const paths = walkPaths;
    function farEnough(x, z){ return out.every(function(s){ return dist2(s.x, s.z, x, z) > 52 * 52; }); }
    for (let i = 0; i < paths.length && out.length < MAX_STOPS; i++){
      const path = paths[i];
      if (!path || path.cls !== 'arterial' || path.total < 36) continue;
      for (let k = 0; k < 2 && out.length < MAX_STOPS; k++){
        const s = path.total * (k === 0 ? 0.30 : 0.66);
        const p = polyAt(path.pts, path.cum, s);
        if (!openAt(p.x, p.z) || !farEnough(p.x, p.z)) continue;
        const dx = p.dx * (path.side || 1), dz = p.dz * (path.side || 1);
        out.push({
          id: 'bs-' + (out.length + 1), x: p.x, z: p.z, y: p.y != null ? p.y : WALK_Y,
          yaw: Math.atan2(dz, -dx), side: path.side || 1, path: path, s: s,
          roadId: path.roadId, district: districtKindAt(p.x, p.z),
          glow: 0, arrival: 0, cooldown: 0
        });
      }
    }
    if (!out.length){
      const f = (city.fillers || []).filter(function(q){ return q.kind === 'busterminal'; })[0];
      if (f && standingRoom((f.x0+f.x1)*.5,f.y1+.7)) out.push({
        id: 'bs-1', x: (f.x0 + f.x1) * 0.5, z: f.y1 + 0.7, y: WALK_Y,
        yaw: PI, side: 1, path: null, s: 0, roadId: null,
        district: districtKindAt(f.x0, f.y0), glow: 0, arrival: 0, cooldown: 0
      });
    }
    // 预索引每条边附近的公交站，避免公交车每帧遍历全城站点
    if (net && net.edges && out.length){
      for (let i = 0; i < net.edges.length; i++){
        const e = net.edges[i];
        let near = null;
        for (let k = 0; k < out.length; k++){
          const st = out[k];
          if (st.roadId && e.roadId && st.roadId === e.roadId){
            if (dist2(e.midX, e.midZ, st.x, st.z) <= (e.len * 0.5 + 10) ** 2){
              if (!near) near = [];
              near.push(st);
            }
          } else if (dist2(e.midX, e.midZ, st.x, st.z) <= (e.len * 0.5 + 8) ** 2){
            if (!near) near = [];
            near.push(st);
          }
        }
        e._busStops = near;
      }
    }
    return out;
  }

  function busQueueAnchors(stopBroken){
    const out = [];
    const stops = busStops;
    for (let i = 0; i < stops.length; i++){
      const st = stops[i];
      if (!st.path || stopBroken(st)) continue;
      const tx = Math.sin(st.yaw + PI * 0.5), tz = Math.cos(st.yaw + PI * 0.5);
      for (let k = 0; k < 3; k++){
        const off = (k - 1) * 1.0;
        const x = st.x + tx * off, z = st.z + tz * off;
        if (!openAt(x, z)) continue;
        out.push({
          id: st.id + '-' + k, type: 'bus', postType: 'queue',
          identity: k === 1 ? 'shopper' : (k === 2 ? 'office' : 'tourist'),
          x: x, z: z, y: st.y, yaw: st.yaw, pose: 'stand', phone: true,
          district: st.district, loop: null, stop: st
        });
      }
    }
    return out;
  }

  function nearestWalkPathTo(x, z, maxD){
    let best = null, bestD = maxD * maxD;
    const paths = walkPaths;
    for (let i = 0; i < paths.length; i++){
      const path = paths[i];
      const pts = path.pts;
      for (let k = 0; k < pts.length; k += 1){
        const d = dist2(pts[k].x, pts[k].z, x, z);
        if (d < bestD){ bestD = d; best = { path: path, s: path.cum[k], dist: Math.sqrt(d) }; }
      }
    }
    return best;
  }
  const walkPaths=buildWalkPaths(city,net.lines,groundCharAt,city.COLS,ground.objs);
  const anchors=buildPlaceAnchors(city);
  const busStops=buildBusStops(city);
  function identify(o,type){
    o.wreckKey=type+':'+o.x.toFixed(3)+':'+o.z.toFixed(3);
  }
  for(const a of anchors)if(a.bench)identify(a.bench,'bench');
  for(const s of busStops)identify(s,'busstop');
  return {walkPaths, anchors, busStops, districtKindAt, busQueueAnchors};
}
