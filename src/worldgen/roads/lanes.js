// 折线、直街、匝道和接机路共用节点、车道偏移与路口里程。
const LaneGraph = (() => {
  'use strict';
  const PI = Math.PI;
  const {clamp, dist2, hashStr, lerp, num, smooth01, wrap} = CityMath;
  /* =========================================================
     4b. 通用折线路网（新城市：roads[].class + points）
     ---------------------------------------------------------
     新总规取消等距网格：每条路是 points 折线，可能带 class/width。
     这里把折线按真实交点切段，生成节点/边/左右车道偏移线；
     旧数据（axis + x0..y1）会先合成两点折线，同样走这套图。
     ========================================================= */
  const ROAD_CLASS_INFO = {
    highway:    { speed: 22.0, weight: 3.4, lane: 1.35, truck: 0.34, lanes: 4, width: 11, walk: 0.0, verge: 0.0, elevated: true },
    expressway: { speed: 18.0, weight: 2.6, lane: 1.10, truck: 0.28, lanes: 4, width: 9,  walk: 0.0, verge: 0.0, elevated: true },
    arterial:   { speed: 11.8, weight: 1.9, lane: 0.95, truck: 0.13, lanes: 4, width: 7,  walk: 1.1, verge: 1.2, elevated: false },
    street:     { speed: 7.5,  weight: 1.0, lane: 0.62, truck: 0.07, lanes: 2, width: 4,  walk: 0.9, verge: 0.55, elevated: false },
    local:      { speed: 5.8,  weight: 0.62, lane: 0.50, truck: 0.06, lanes: 2, width: 3,  walk: 0.7, verge: 0.30, elevated: false },
    ramp:       { speed: 9.5,  weight: 0.35, lane: 0.60, truck: 0.08, lanes: 2, width: 5,  walk: 0.1, verge: 0.0, elevated: true }
  };
  const ROAD_CLASS_ALIAS = {
    highway: 'highway', freeway: 'highway', motorway: 'highway', trunk: 'expressway',
    expressway: 'expressway', 'express-way': 'expressway',
    arterial: 'arterial', avenue: 'arterial', primary: 'arterial', main: 'arterial', major: 'arterial', boulevard: 'arterial',
    street: 'street', secondary: 'street', collector: 'street', residential: 'street', road: 'street',
    local: 'local', lane: 'local', service: 'local', alley: 'local', access: 'local',
    ramp: 'ramp', slip: 'ramp',
    '高速': 'highway', '高速路': 'highway', '快速路': 'expressway', '快速': 'expressway',
    '主干道': 'arterial', '主干路': 'arterial', '主干': 'arterial', '大道': 'arterial',
    '次干道': 'street', '次干路': 'street', '支路': 'local', '街': 'street', '街道': 'street'
  };
  function roadClassOf(r){
    const v = String((r && (r.class || r.roadClass || r.kind)) || 'local').toLowerCase();
    return ROAD_CLASS_ALIAS[v] || 'local';
  }

  function parseRoadPoints(r,keepSurvey=false){
    const raw = r && (r.points || r.path || r.centerline || r.pts || r.line);
    const pts = [];
    if (Array.isArray(raw)){
      for (let i = 0; i < raw.length; i++){
        const p = raw[i];
        let x = NaN, z = NaN, y = NaN;
        if (Array.isArray(p)){
          x = +p[0];
          z = +p[1];
          y = p.length >= 3 ? +p[2] : NaN;
        } else if (p){
          x = +p.x;
          z = (p.z != null ? +p.z : +p.y);
          y = (p.h != null ? +p.h : (p.elev != null ? +p.elev : (p.z != null ? +p.y : NaN)));
        }
        if (isFinite(x) && isFinite(z)){
          pts.push({
            x: keepSurvey?x:Math.round(x * 100) / 100,
            z: keepSurvey?z:Math.round(z * 100) / 100,
            y: isFinite(y) ? y : null
          });
        }
      }
    }
    if (!pts.length && r && isFinite(r.x0) && isFinite(r.y0)){
      const x0 = +r.x0, x1 = isFinite(r.x1) ? +r.x1 : x0;
      const y0 = +r.y0, y1 = isFinite(r.y1) ? +r.y1 : y0;
      const yy = num(r.deckY, 0);
      if (r.axis === 'y'){
        const cx = (x0 + x1 + 1) / 2;
        pts.push({ x: cx, z: y0, y: yy }, { x: cx, z: y1 + 1, y: yy });
      } else if (r.axis === 'x'){
        const cz = (y0 + y1 + 1) / 2;
        pts.push({ x: x0, z: cz, y: yy }, { x: x1 + 1, z: cz, y: yy });
      } else {
        pts.push({ x: x0, z: y0, y: yy }, { x: x1 + 1, z: y1 + 1, y: yy });
      }
    }
    if (!pts.length) return pts;
    if (r.units==='px'){
      for (let i = 0; i < pts.length; i++){ pts[i].x /= 40; pts[i].z /= 40; }
    }
    const out = [];
    for (let i = 0; i < pts.length; i++){
      const p = pts[i];
      const q = out[out.length - 1];
      if (q && Math.abs(p.x - q.x) < 1e-4 && Math.abs(p.z - q.z) < 1e-4) continue;
      out.push(p);
    }
    return out;
  }

  function resampleLine(pts, step){
    if (!pts || pts.length < 2) return pts ? pts.slice() : [];
    const out = [{ x: pts[0].x, z: pts[0].z, y: pts[0].y }];
    let prev = pts[0];
    for (let i = 1; i < pts.length; i++){
      const b = pts[i];
      const dx = b.x - prev.x, dz = b.z - prev.z;
      const len = Math.hypot(dx, dz);
      if (len > step + 1e-6){
        const n = Math.floor(len / step);
        for (let k = 1; k <= n; k++){
          const d = k * step;
          if (d >= len - 0.02) break;
          const t = d / len;
          let yy = null;
          if (prev.y != null && b.y != null) yy = lerp(prev.y, b.y, t);
          else if (prev.y != null) yy = prev.y;
          else if (b.y != null) yy = b.y;
          out.push({ x: prev.x + dx * t, z: prev.z + dz * t, y: yy });
        }
      }
      out.push({ x: b.x, z: b.z, y: b.y });
      prev = b;
    }
    return out;
  }
  function cumLine(pts){
    const cum = [0];
    let total = 0;
    for (let i = 1; i < pts.length; i++){
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      cum.push(total);
    }
    return { cum: cum, total: total };
  }

  function polyAt(pts, cum, s, out){
    const n = pts.length;
    out = out || {};
    if (n === 0) return out;
    if (n === 1){ out.x = pts[0].x; out.z = pts[0].z; out.dx = 0; out.dz = 1; out.yaw = 0; return out; }
    const total = cum[n - 1];
    s = clamp(s, 0, total);
    let i=0,end=n-1;
    while(i+1<end){
      const middle=(i+end)>>1;
      if(cum[middle]<s)i=middle;
      else end=middle;
    }
    const a = pts[i], b = pts[i + 1];
    const seg = cum[i + 1] - cum[i] || 1;
    const t = clamp((s - cum[i]) / seg, 0, 1);
    out.x = lerp(a.x, b.x, t);
    out.z = lerp(a.z, b.z, t);
    if (a.y != null && b.y != null) out.y = lerp(a.y, b.y, t);
    else if (a.y != null) out.y = a.y;
    else if (b.y != null) out.y = b.y;
    else out.y = 0;
    let dx = b.x - a.x, dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    out.dx = dx / l; out.dz = dz / l;
    out.yaw = Math.atan2(out.dx, out.dz);
    return out;
  }

  function segInt(ax, az, bx, bz, cx, cz, dx, dz){
    const rx = bx - ax, rz = bz - az;
    const sx = dx - cx, sz = dz - cz;
    const den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-9) return null;
    const qx = cx - ax, qz = cz - az;
    const t = (qx * sz - qz * sx) / den;
    const u = (qx * rz - qz * rx) / den;
    if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) return null;
    return { t: clamp(t, 0, 1), u: clamp(u, 0, 1), x: ax + rx * t, z: az + rz * t };
  }

  function offsetLine(pts, off){
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++){
      let tx, tz;
      if (i === 0){ tx = pts[1].x - pts[0].x; tz = pts[1].z - pts[0].z; }
      else if (i === n - 1){ tx = pts[n - 1].x - pts[n - 2].x; tz = pts[n - 1].z - pts[n - 2].z; }
      else { tx = pts[i + 1].x - pts[i - 1].x; tz = pts[i + 1].z - pts[i - 1].z; }
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      out.push({ x: pts[i].x - tz * off, z: pts[i].z + tx * off, y: pts[i].y });
    }
    return out;
  }

  function makeLane(pts, off){
    const o = offsetLine(pts, off);
    const c = cumLine(o);
    return { pts: o, cum: c.cum, total: c.total };
  }

  function sliceLine(line, t0, t1){
    const pts = line.pts, cum = line.cum;
    const a = polyAt(pts, cum, t0);
    const b = polyAt(pts, cum, t1);
    const out = [{ x: a.x, z: a.z, y: a.y }];
    for (let i = 0; i < pts.length; i++){
      if (cum[i] > t0 + 0.01 && cum[i] < t1 - 0.01) out.push({ x: pts[i].x, z: pts[i].z, y: pts[i].y });
    }
    out.push({ x: b.x, z: b.z, y: b.y });
    const clean = [];
    for (let i = 0; i < out.length; i++){
      const p = out[i], q = clean[clean.length - 1];
      if (q && Math.abs(p.x - q.x) < 1e-4 && Math.abs(p.z - q.z) < 1e-4) continue;
      clean.push(p);
    }
    return clean;
  }

  function projectOnLine(line, tx, tz){
    const pts = line.pts, cum = line.cum;
    let best = null, bestD = 1e9;
    for (let i = 0; i < pts.length - 1; i++){
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = cum[i + 1] - cum[i] || 1;
      let u = ((tx - a.x) * dx + (tz - a.z) * dz) / (len * len);
      u = clamp(u, 0, 1);
      const x = a.x + dx * u, z = a.z + dz * u;
      const d = dist2(x, z, tx, tz);
      if (d < bestD){
        bestD = d;
        best = { t: cum[i] + u * len, x: x, z: z, dist: Math.sqrt(d) };
      }
    }
    return best;
  }

  // 接机路与市区共用外侧车道。给出租车和后视镜留出离路缘的净距。
  function arrivalsOffset(width){ return width*.5-1.04; }

  function buildPolyNetwork(city){
    // 西北海堤环路有独立的行车断面，短巷只接步行图。
    // 旧城直街也并入同一张车流路网，不再单独维护一套网格车流。
    const coast=(city.fringe?.roads||[]).filter(r=>r.lanes>1);
    const roads = (city.drivingRoads||city.roads).concat(coast);
    const legacyX = (city.LEGACY && city.LEGACY.x1) || 98;
    const legacyY = (city.LEGACY && city.LEGACY.y1) || 93;
    const _pA = {};
    const lines = [];
    for (let i = 0; i < roads.length; i++){
      const r = roads[i];
      if (!r) continue;
      // 白帆岛横街端点取自环岛路弯道内插。对弯道与端点各自按厘米取整，
      // 会让码头街、水手街差几毫米才碰到中线，车流在路口前掉头。
      const raw = parseRoadPoints(r,city.site?.terminal && r.id?.startsWith('sail-'));
      if (raw.length < 2) continue;
      /* 旧城街巷保留完整折线；新城按 L 形裁剪：只保留 x>=99 或 z>=94 的连续段。 */
      const runs = [];
      let run = [];
      const coastal=coast.includes(r);
      if (r.legacy) {
        runs.push(raw.slice());
      } else {
        for (let k = 0; k < raw.length; k++){
          const p = raw[k];
          const inNew = coastal || p.x >= legacyX + 1 - 1e-6 || p.z >= legacyY + 1 - 1e-6;
          if (inNew) run.push(p);
          else {
            if (run.length >= 2) runs.push(run);
            run = [];
          }
        }
        if (run.length >= 2) runs.push(run);
      }
      const hasPointY = raw.some(function(p){ return p.y != null; });

      const cls = roadClassOf(r);
      const info = ROAD_CLASS_INFO[cls] || ROAD_CLASS_INFO.local;
      const hasPts = !!(r.points || r.path || r.centerline || r.pts || r.line);

      /* 若 city.roads 已把城市高架放进 highway/expressway，并且与 city.highways 同 id，
         就交给高架闭环，避免同一条桥面跑两套车 */
      if (hasPts && info.elevated && city.highways && city.highways.length){
        let dup = false;
        for (let h = 0; h < city.highways.length; h++){
          if (city.highways[h] && r.id && city.highways[h].id === r.id){ dup = true; break; }
        }
        if (dup) continue;
      }

      let width = num(r.width, NaN);
      if (!isFinite(width) && hasPts && Array.isArray(r.points)){
        let sw = 0, swc = 0;
        for (let k = 0; k < r.points.length; k++){
          const pp = r.points[k];
          const w = Array.isArray(pp) ? pp[3] : (pp && pp.w);
          if (isFinite(w)){ sw += +w; swc++; }
        }
        if (swc) width = sw / swc;
      }
      if (!isFinite(width)) width = hasPts ? info.width : 3;
      width = clamp(width, 2.2, 16);
      const lanes = clamp(Math.round(num(r.lanes, info.lanes)), 1, 8);
      const walk = clamp(num(r.sidewalk, info.walk), 0, 4);
      const verge = clamp(num(r.verge, info.verge), 0, 6);
      let lineY = num(r.deckY, num(r.height, 0));
      let maxPy = -1e9;
      for (let k = 0; k < raw.length; k++) if (raw[k].y != null) maxPy = Math.max(maxPy, raw[k].y);
      const elevated = !!(r.elevated || r.bridge || r.flyover || lineY > 0.5 || maxPy > 0.5);
      // 两股相向车流始终各占半幅，单车道支路按其可用宽度限车型。
      const laneOff=clamp(width/(2*Math.max(2,lanes)),Math.min(.756,width*.25),width*.25);
      const walkOff = (!hasPts) ? (width * 0.5 + 0.5) : (walk > 0.02 ? (width * 0.5 + (r.crossing?verge:.2) + walk * 0.5) : 0);

      for (let k = 0; k < runs.length; k++){
        const dense = resampleLine(runs[k], 1.6);
        if (dense.length < 2) continue;
        if (!hasPointY && lineY > 0.5){
          for (let q = 0; q < dense.length; q++) dense[q].y = lineY;
        }
        const c = cumLine(dense);
        if (c.total < 2.0) continue;
        const mid = polyAt(dense, c.cum, c.total * 0.5);
        const d = city.districtAt ? city.districtAt(mid.x, mid.z) : null;
        lines.push({
          id: r.id || ('road-' + i), name: r.name || '', cls: cls, width: width, laneOff: laneOff,
          lanes: lanes, walk: walk, verge: verge, walkOff: walkOff, elevated: elevated,
          pts: dense, cum: c.cum, len: c.total, y: lineY, legacy: !!r.legacy,
          dkind: (d && d.kind) || 'downtown',
          district: (d && d.id) || null, region: (d && d.region) || 'mainland',
          weight: info.weight, index: lines.length
        });
      }
    }
    if (!lines.length) return { mode: 'poly', lines: [], edges: [], nodes: [], edgeCum: 0, segments: 0, intersections: 0 };

    /* ---- 线段空间索引 ---- */
    const segs = [];
    for (let li = 0; li < lines.length; li++){
      const L = lines[li];
      for (let i = 0; i < L.pts.length - 1; i++){
        const a = L.pts[i], b = L.pts[i + 1];
        const len = L.cum[i + 1] - L.cum[i];
        segs.push({
          li: li, i: i, ax: a.x, az: a.z, bx: b.x, bz: b.z, len: len,
          ay: a.y, by: b.y,
          minx: Math.min(a.x, b.x), maxx: Math.max(a.x, b.x),
          minz: Math.min(a.z, b.z), maxz: Math.max(a.z, b.z)
        });
      }
    }
    const CELL = 12;
    const grid = new Map();
    function gkey(cx, cz){ return cx + ',' + cz; }
    for (let si = 0; si < segs.length; si++){
      const s = segs[si];
      const cx0 = Math.floor(s.minx / CELL), cx1 = Math.floor(s.maxx / CELL);
      const cz0 = Math.floor(s.minz / CELL), cz1 = Math.floor(s.maxz / CELL);
      for (let cx = cx0; cx <= cx1; cx++){
        for (let cz = cz0; cz <= cz1; cz++){
          const k = gkey(cx, cz);
          let arr = grid.get(k);
          if (!arr){ arr = []; grid.set(k, arr); }
          arr.push(si);
        }
      }
    }

    /* ---- 折线交点：先按道路对分组，再聚类 ---- */
    const pairMap = new Map();
    const seenSegPair = new Set();
    for (const arr of grid.values()){
      for (let i = 0; i < arr.length; i++){
        const si = arr[i], A = segs[si];
        for (let j = i + 1; j < arr.length; j++){
          const sj = arr[j], B = segs[sj];
          if (A.li === B.li) continue;
          const spk = (si < sj ? si + ':' + sj : sj + ':' + si);
          if (seenSegPair.has(spk)) continue;
          seenSegPair.add(spk);
          const hit = segInt(A.ax, A.az, A.bx, A.bz, B.ax, B.az, B.bx, B.bz);
          if (!hit) continue;
          /* 不同标高的路（高架 x 地面）不在平面交点连通 */
          const ay0 = A.ay != null ? A.ay : 0, ay1 = A.by != null ? A.by : 0;
          const by0 = B.ay != null ? B.ay : 0, by1 = B.by != null ? B.by : 0;
          const yA = lerp(ay0, ay1, hit.t);
          const yB = lerp(by0, by1, hit.u);
          if (Math.abs(yA - yB) > 1.6) continue;
          const li = Math.min(A.li, B.li), lj = Math.max(A.li, B.li);
          const first = A.li < B.li ? A : B, second = A.li < B.li ? B : A;
          const dFirst = lines[first.li].cum[first.i] + hit[first === A ? 't' : 'u'] * first.len;
          const dSecond = lines[second.li].cum[second.i] + hit[second === A ? 't' : 'u'] * second.len;
          const key = li + ':' + lj;
          let rec = pairMap.get(key);
          if (!rec){ rec = { li: li, lj: lj, hits: [] }; pairMap.set(key, rec); }
          rec.hits.push({ x: hit.x, z: hit.z, dA: dFirst, dB: dSecond });
        }
      }
    }

    /* ---- 每条路的切点（t 为沿线距离） ---- */
    let clusterCount = 0;
    const splits = lines.map(function(L){
      return [
        { t: 0, x: L.pts[0].x, z: L.pts[0].z },
        { t: L.len, x: L.pts[L.pts.length - 1].x, z: L.pts[L.pts.length - 1].z }
      ];
    });

    for (const rec of pairMap.values()){
      const A = lines[rec.li], B = lines[rec.lj];
      const hits = rec.hits.slice().sort(function(a, b){ return a.dA - b.dA; });
      const clusters = [];
      for (let i = 0; i < hits.length; i++){
        const h = hits[i];
        const last = clusters[clusters.length - 1];
        if (last && Math.abs(h.dA - last.dA) < 4 && Math.abs(h.dB - last.dB) < 4){
          last.x += h.x; last.z += h.z; last.dA += h.dA; last.dB += h.dB; last.n++;
        } else {
          clusters.push({ x: h.x, z: h.z, dA: h.dA, dB: h.dB, n: 1 });
        }
      }
      for (let i = 0; i < clusters.length; i++){
        const c = clusters[i];
        clusterCount++;
        let px = c.x / c.n, pz = c.z / c.n;
        let dA = c.dA / c.n, dB = c.dB / c.n;

        /* 靠近端点时吸附到端点，保证 T 字路口共用同一点 */
        const ea0 = dist2(px, pz, A.pts[0].x, A.pts[0].z);
        const ea1 = dist2(px, pz, A.pts[A.pts.length - 1].x, A.pts[A.pts.length - 1].z);
        const eb0 = dist2(px, pz, B.pts[0].x, B.pts[0].z);
        const eb1 = dist2(px, pz, B.pts[B.pts.length - 1].x, B.pts[B.pts.length - 1].z);
        let snap = null;
        const near = 1.6 * 1.6;
        if (ea0 <= near) snap = A.pts[0];
        else if (ea1 <= near) snap = A.pts[A.pts.length - 1];
        else if (eb0 <= near) snap = B.pts[0];
        else if (eb1 <= near) snap = B.pts[B.pts.length - 1];
        if (snap){
          px = snap.x; pz = snap.z;
          const pa = projectOnLine(A, px, pz);
          const pb = projectOnLine(B, px, pz);
          if (pa) dA = pa.t;
          if (pb) dB = pb.t;
        }
        splits[rec.li].push({ t: dA, x: px, z: pz });
        splits[rec.lj].push({ t: dB, x: px, z: pz });
      }
    }

    /* ---- 节点 ---- */
    const nodes = [];
    const nodeByKey = new Map();
    function nkey(x, z){ return Math.round(x * 2) + ',' + Math.round(z * 2); }
    function ensureNode(x, z){
      const k = nkey(x, z);
      let n = nodeByKey.get(k);
      if (!n){
        n = {
          id: nodes.length, x: x, z: z, key: k, edges: [],
          sigOff: (hashStr('sig|' + x.toFixed(1) + '|' + z.toFixed(1)) % 10000) / 10000 * RoadSignals.cycle
        };
        nodes.push(n);
        nodeByKey.set(k, n);
      }
      return n;
    }

    /* ---- 切段成边 ---- */
    const edges = [];
    for (let li = 0; li < lines.length; li++){
      const L = lines[li];
      // 保留两侧步行线和横街切点。接客环及回程匝道由机场闭环单向运营，
      // 不向地面车辆提供反向车道，也不在上匝道的坡脚生成掉头点。
      if(city.site?.terminal && (L.id==='air-curb'||L.id==='sail-09'))continue;
      const sp = splits[li].slice().sort(function(a, b){ return a.t - b.t; });
      const clean = [];
      for (let i = 0; i < sp.length; i++){
        const s = sp[i];
        const last = clean[clean.length - 1];
        if (last && Math.abs(s.t - last.t) < 1.2){
          if (s.t < last.t){ last.t = s.t; last.x = s.x; last.z = s.z; }
          continue;
        }
        clean.push({ t: clamp(s.t, 0, L.len), x: s.x, z: s.z });
      }
      if (!clean.length || clean[0].t > 0.01) clean.unshift({ t: 0, x: L.pts[0].x, z: L.pts[0].z });
      if (clean[clean.length - 1].t < L.len - 0.01) clean.push({ t: L.len, x: L.pts[L.pts.length - 1].x, z: L.pts[L.pts.length - 1].z });

      for (let k = 0; k < clean.length - 1; k++){
        const s0 = clean[k], s1 = clean[k + 1];
        if (s1.t - s0.t < 0.8) continue;
        const sub = sliceLine(L, s0.t, s1.t);
        if (sub.length < 2) continue;
        const a = ensureNode(s0.x, s0.z);
        const b = ensureNode(s1.x, s1.z);
        if (a === b) continue;
        const c = cumLine(sub);
        if (c.total < 0.8) continue;
        const mid = polyAt(sub, c.cum, c.total * 0.5);
        const d = city.districtAt ? city.districtAt(mid.x, mid.z) : null;
        const dkind = (d && d.kind) || L.dkind;
        // 外侧车道只改变中心线位置，限宽仍取每一条标线车道的宽度。
        const lateral=L.id==='air-arrive'?arrivalsOffset(L.width):L.laneOff;
        const laneF = makeLane(sub, lateral);
        const rev = sub.slice().reverse();
        const laneB = makeLane(rev, lateral);
        if (laneF.total < 0.6 || laneB.total < 0.6) continue;
        const edge = {
          id: edges.length, a: a, b: b, pts: sub, cum: c.cum, len: c.total,
          midX: mid.x, midZ: mid.z,
          cls: L.cls, width: L.width, laneOff: L.laneOff, roadId: L.id, name: L.name,
          dkind: dkind, district: (d && d.id) || L.district || null, region: (d && d.region) || L.region || 'mainland',
          y: L.y, laneF: laneF, laneB: laneB,
          weight: (L.width<3.4?.55:1) * (ROAD_CLASS_INFO[L.cls] || ROAD_CLASS_INFO.street).weight * ({ downtown: 1.55, commercial: 1.35, residential: 0.9, civic: 0.95, industrial: 1.0, waterfront: 1.1, oldtown: 1.1, energy: 0.7, sanctuary: 0.6 }[dkind] || 1)
        };
        edges.push(edge);
        a.edges.push(edge);
        b.edges.push(edge);
      }
    }

    let edgeCum = 0;
    for (let i = 0; i < edges.length; i++){ edgeCum += edges[i].weight; edges[i].cum = edgeCum; }
    for (let i = 0; i < nodes.length; i++){
      const n = nodes[i];
      let maxW = 3;
      for (let k = 0; k < n.edges.length; k++) if (n.edges[k].width > maxW) maxW = n.edges[k].width;
      // 计算路口非共线道路的最小夹角正弦（保留锐角 Y 形分岔，仅排除反向直通共线）
      let minSin = 1;
      if (n.edges.length >= 3){
        const dirs = [];
        for (let k = 0; k < n.edges.length; k++){
          const e = n.edges[k];
          const lane = e.a === n ? e.laneF : e.laneB;
          const p = polyAt(lane.pts, lane.cum, Math.min(0.1, lane.total * 0.5), _pA);
          dirs.push({ dx: p.dx, dz: p.dz, w: e.width || 3 });
        }
        for (let a = 0; a < dirs.length; a++){
          for (let b = a + 1; b < dirs.length; b++){
            const dot = dirs[a].dx * dirs[b].dx + dirs[a].dz * dirs[b].dz;
            const sinA = Math.abs(dirs[a].dx * dirs[b].dz - dirs[a].dz * dirs[b].dx);
            if (dot < -0.75 && sinA < 0.35) continue;
            const effSin = Math.max(0.28, sinA);
            if (effSin < minSin) minSin = effSin;
          }
        }
      }
      const skewExtra = minSin < 0.90 ? Math.min(4.8, maxW * 0.55 * (1 / minSin - 1)) : 0;
      // crossR: 路口实际交叉核心半径；clearR: 停止线距中心距离（窄路防长车右转前悬扫刮，锐角 Y 岔适度留距且不把停止线推到十多米外导致互锁）
      n.crossR = maxW * 0.5 + 0.25 + Math.min(2.0, skewExtra * 0.42);
      const baseClear = Math.max(maxW <= 3.5 ? 4.95 : 5.10, maxW * 0.5 + 1.35);
      n.clearR = Math.max(n.crossR + 0.85, baseClear) + skewExtra * 0.72;
      n._occ = [];
    }
    // 相邻极近路口（边长 < 13m 的短衔接段）同步绿灯相位，避免上下游红绿灯永不重叠导致死锁
    for (let pass = 0; pass < 2; pass++){
      for (let i = 0; i < edges.length; i++){
        const e = edges[i];
        if (e.len < 13 && e.a.edges.length >= 3 && e.b.edges.length >= 3){
          e.b.sigOff = e.a.sigOff;
        }
      }
    }

    return {
      mode: 'poly', lines: lines, edges: edges, nodes: nodes, edgeCum: edgeCum,
      segments: segs.length, intersections: clusterCount
    };
  }

  function laneOf(edge, dir){ return dir > 0 ? edge.laneF : edge.laneB; }
  function lanePos(edge, dir, s, out){ return polyAt(laneOf(edge, dir).pts, laneOf(edge, dir).cum, s, out); }
  /* =========================================================
     5. 人行道街区环线 / 广场小环线
     ========================================================= */
  /* 新路网：沿 roads[].points 两侧偏移出人行道折线，按地面字符切成可走段 */
  function buildWalkPaths(city, lines, groundCharAt, cols, objects){
    const out = [];
    // 老城区核心（LEGACY）由 buildNPCs() 统一提供真实 G.npcs（远景通过 peopleToDraw() 复用本层实例绘制），
    // 不再在老城旧路上叠加第二套 CL3 背景行人；仅补全老城外缘海堤单车道人行道。
    lines=lines.filter(L=>!L.legacy).slice();
    for(const r of (city.fringe?.roads||[]).filter(q=>q.lanes===1)){
      lines.push({id:r.id,cls:r.class,dkind:'oldtown',width:r.width,
        walkOff:r.width*.5+.5,pts:resampleLine(parseRoadPoints(r),.72)});
    }
    // The foot network follows the plazas and the upper sides of the ramps.
    // Do not generate a pavement by offsetting a buried vehicle centreline.
    const bay=city.site && newBayRoads;
    if(bay)for(const [i,points] of bay.walks.entries()){
      const pts=resampleLine(points.map(([x,z])=>({x,z,y:0})),.7),c=cumLine(pts);
      out.push({pts,cum:c.cum,total:c.total,closed:false,kind:'downtown',cls:'footway',roadId:'bay-walk-'+i,side:0});
    }
    const furniture=new Set();
    for(const o of objects){
      if(o.floor || o.broken || o.kind==='parkingline')continue;
      for(let z=o.y;z<o.y+o.h;z++)for(let x=o.x;x<o.x+o.w;x++)furniture.add(z*cols+x);
    }
    for (let li = 0; li < lines.length; li++){
      const L = lines[li];
      if (L.cls === 'highway' || L.cls === 'expressway' || L.cls === 'ramp' || L.elevated || !L.walkOff) continue;
      for (let side = -1; side <= 1; side += 2){
        const off = side * L.walkOff;
        const pts = offsetLine(L.pts, off);
        let run = [];
        let crossRun = 0;
        const flush = function(){
          while (run.length && run[0].cross) run.shift();
          while (run.length && run[run.length - 1].cross) run.pop();
          if (run.length >= 4){
            const c = cumLine(run);
            if (c.total >= 6.0){
              const clean = [];
              for (let k = 0; k < run.length; k++){
                const p = run[k], q = clean[clean.length - 1];
                if (q && Math.abs(p.x - q.x) < 1e-3 && Math.abs(p.z - q.z) < 1e-3) continue;
                clean.push({ x: p.x, z: p.z });
              }
              if (clean.length >= 3){
                const cc = cumLine(clean);
                out.push({
                  pts: clean, cum: cc.cum, total: cc.total, closed: false,
                  kind: L.dkind, cls: L.cls, roadId: L.id, side: side
                });
              }
            }
          }
          run = [];
          crossRun = 0;
        };
        for (let i = 0; i < pts.length; i++){
          const p = pts[i];
          const ch = groundCharAt(p.x, p.z);
          if(bay&&(bay.replaced(L.id,L.pts[i].x,L.pts[i].z)||bay.noFoot(p.x,p.z))){flush();continue;}
          const furnished=p.x>=0&&p.z>=0&&furniture.has(Math.floor(p.z)*cols+Math.floor(p.x));
          const valid = !furnished && (ch === 'y' || ch === 'c' || ch === 'z');
          const cross = ch === '=';
          if (valid){
            run.push({ x: p.x, z: p.z, cross: false });
            crossRun = 0;
          } else if (cross && crossRun < Math.min(12, L.width + 5)){
            run.push({ x: p.x, z: p.z, cross: true });
            crossRun++;
          } else {
            flush();
          }
        }
        flush();
      }
    }
    return out;
  }
  /* =========================================================
     6. 高架闭环（两条车道 + 端部掉头，全部在 deckY 上）
     ========================================================= */
  // 按车行顺序定位接机路的三个路口。中间路口去程向南、回程向西，
  // 在同一条闭环上经过两次，必须各自保留里程并共享同一个信号节点。
  function arrivalsPath(city,route,pullIn,nodes){
    const road=id=>city.roads.find(r=>r.id===id);
    const approach=road('air-arrive'),curb=road('air-curb'),slip=road('sail-09');
    if(!approach||!curb||!slip)return null;
    const anchors=[approach.points[0],curb.points.at(-1),approach.points.at(-1),
      curb.points.at(-1),slip.points.at(-1)];
    const pts=route.points.slice(),marks=[],gates=[];
    let at=0;
    for(const p of anchors){
      while(at<pts.length && dist2(pts[at].x,pts[at].z,p.x,p.z)>.03**2)at++;
      if(at===pts.length)return null;
      marks.push(at++);
    }
    for(const index of marks.slice(0,4)){
      const p=pts[index],a=pts[index-1],b=pts[index+1];
      const node=nodes.find(n=>dist2(n.x,n.z,p.x,p.z)<.1**2);
      if(!node)continue;
      node.airportSignal=true;
      gates.push({node,index,axis:Math.abs(b.z-a.z)>Math.abs(b.x-a.x)?'y':'x'});
    }
    // 在单车道坡脚内先向右移半米，落地后逐渐并入接机路的外侧车道。
    // 回程在坡脚前收回匝道中心。只偏移车辆，保留路面和桥墩的测量线。
    const [landing,,entry,leaving,end]=marks,offset=arrivalsOffset(approach.width);
    const lengths=cumLine(pts.slice(0,end+1)).cum;
    const ramp=.54,side=slip.width*.25;
    for(let i=1;i<end;i++){
      const d=lengths[i]-lengths[landing];
      if(d<=-9)continue;
      let lateral=d<0?ramp*smooth01(1+d/9):lerp(ramp,offset,smooth01(d/11));
      lateral=lerp(lateral,pullIn,smooth01((lengths[i]-lengths[entry]+6)/12));
      lateral=lerp(lateral,side,smooth01((lengths[i]-lengths[leaving]+5)/10));
      lateral*=smooth01((lengths[end]-lengths[i])/11);
      const a=route.points[i-1],b=route.points[i+1],p=pts[i];
      const dx=b.x-a.x,dz=b.z-a.z,k=lateral/(Math.hypot(dx,dz)||1);
      pts[i]={...p,x:p.x-dz*k,z:p.z+dx*k};
    }
    return {pts,gates};
  }

  function buildHighwayLoops(city, nodes){
    if(city.highwayRoutes && city.highwayRoutes.length){
      const bay=city.site?.terminal&&TIDE_INTERCHANGE.berth;
      const pullIn=bay && Math.min(bay.pullIn,bay.walkU-bay.lane-1.03);
      let front=null;
      if(bay){
        const [x,z]=city.site.world(bay.lane+pullIn,bay.door);
        front={x,z};
      }
      const routes = city.highwayRoutes.map(function(line){
        // 同一排航站楼门对应两层路缘。沿接客侧车道靠边，进出时逐渐并回循迹线。
        const curb=line.airport && front;
        const arrivals=curb && line.sections?.includes('air-arrive') && arrivalsPath(city,line,pullIn,nodes);
        const pts=arrivals?arrivals.pts:curb?line.points.map(p=>{
          if(dist2(p.x,p.z,front.x,front.z)>22*22)return p;
          const [u,v]=city.site.local(p.x,p.z);
          if(Math.abs(u-bay.lane)>1)return p;
          const t=clamp((21-Math.abs(v-bay.door))/9,0,1);
          if(!t)return p;
          const [x,z]=city.site.world(u+pullIn*t*t*(3-2*t),v);
          return {...p,x,z};
        }):line.points;
        const cum=[0];
        let total=0,curbS=null,nearest=Infinity;
        for(let i=0;i<pts.length;i++){
          const a=pts[i],b=pts[(i+1)%pts.length];
          if(curb){
            const d=dist2(a.x,a.z,front.x,front.z);
            if(d<nearest){nearest=d;curbS=total;}
          }
          total+=Math.hypot(a.x-b.x,a.z-b.z);
          cum.push(total);
        }
        const gates=arrivals?.gates;
        if(gates)for(const gate of gates)gate.s=cum[gate.index];
        const path={pts,cum,total,n:pts.length};
        return {id:line.id,name:line.name,pts,cum,total,n:pts.length,through:true,path,y:pts[0].y,
          airport:!!curb,local:!!(line.access && line.access.length),curbS,curb,gates};
      });
      // 补齐西侧落地高架（港城高架西段与西港接线/南港高架西段）双向贯通高速引流线，消除老城南侧高架无车空档
      const hMap = new Map(((city && city.highways) || []).map(h => [h.id, h]));
      const buildOpenCorridor = (id, name, specs) => {
        if (!specs.every(s => hMap.has(s[0]))) return null;
        const nearestIdx = (arr, x, z) => {
          let bi = 0, bd = 1e9;
          for (let i = 0; i < arr.length; i++){
            const d = Math.hypot(arr[i].x - x, arr[i].z - z);
            if (d < bd){ bd = d; bi = i; }
          }
          return bi;
        };
        const offPt = (arr, i, off) => {
          const a = arr[Math.max(0, i - 1)], b = arr[Math.min(arr.length - 1, i + 1)];
          const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
          return { x: arr[i].x - (dz / l) * off, z: arr[i].z + (dx / l) * off, y: arr[i].y };
        };
        const pts = [];
        for (let k = 0; k < specs.length; k++){
          const [hid, dir, sPt, ePt] = specs[k];
          const h = hMap.get(hid), arr = h.points;
          const up = k > 0 ? hMap.get(specs[k - 1][0]) : null;
          const down = k + 1 < specs.length ? hMap.get(specs[k + 1][0]) : null;
          let first = sPt ? nearestIdx(arr, sPt[0], sPt[1]) : (dir > 0 ? 0 : arr.length - 1);
          let last = ePt ? nearestIdx(arr, ePt[0], ePt[1]) : (dir > 0 ? arr.length - 1 : 0);
          if (!h.oneWay){
            if (up && up.oneWay && sPt){
              const upDir = specs[k - 1][1];
              const p0 = up.points[upDir === 1 ? up.points.length - 1 : 0];
              first = nearestIdx(arr, p0.x, p0.z);
            }
            if (down && down.oneWay && ePt){
              const dnDir = specs[k + 1][1];
              const p1 = down.points[dnDir === 1 ? 0 : down.points.length - 1];
              last = nearestIdx(arr, p1.x, p1.z);
            }
          }
          for (let i = first; i >= 0 && i < arr.length; i += dir){
            const p = offPt(arr, i, h.oneWay ? 0 : dir * (arr[i].w || h.width || 8.6) * 0.347);
            const q = pts[pts.length - 1];
            if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 0.35) pts.push(p);
            if (i === last) break;
          }
        }
        if (pts.length < 4) return null;
        const cum = [0];
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++){
          total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
          cum.push(total);
        }
        return { id, name, pts, cum, total, n: pts.length, through: true, open: true,
          path: { pts, cum, total, n: pts.length }, y: pts[0].y || 0, airport: false, local: true };
      };
      const out = routes;
      const westToPort = buildOpenCorridor('west-to-port', '港城西引线南行', [
        ['hw-cross', 1, null, [221, 333]],
        ['market-ws', 1],
        ['hw-west', -1, [286, 393], [286, 457]],
        ['port-nw', 1],
        ['hw-south', 1, [239, 533], null],
        ['ramp-port', 1]
      ]);
      const portToWest = buildOpenCorridor('port-to-west', '西港北行引线', [
        ['ramp-port', -1],
        ['hw-south', -1],
        ['hw-east', -1],
        ['hw-west', -1, null, [287, 274]],
        ['market-nw', 1],
        ['hw-cross', -1, [251, 327], null]
      ]);
      if (westToPort) out.push(westToPort);
      if (portToWest) out.push(portToWest);
      return out;
    }
    const decks = [];
    const hs = (city && city.highways) || [];
    for (let i = 0; i < hs.length; i++){
      const h = hs[i];
      if (!h || h.kind !== 'deck' || !h.points || h.points.length < 2) continue;
      const pts = [];
      for (let k = 0; k < h.points.length; k++){
        const p = h.points[k];
        const x = num(p.x, NaN), z = num(p.z, NaN);
        if (!isFinite(x) || !isFinite(z)) continue;
        if (pts.length && Math.hypot(pts[pts.length - 1].x - x, pts[pts.length - 1].z - z) < 0.5) continue;
        pts.push({ x: x, z: z });
      }
      if (pts.length < 2) continue;
      const OFF = 2.35;
      const loopPts = [];
      let slowStart = 0, slowEnd = 0;

      /* 正向：沿折线右侧车道 */
      for (let k = 0; k < pts.length - 1; k++){
        const a = pts[k], b = pts[k + 1];
        let dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len; dz /= len;
        const nx = -dz * OFF, nz = dx * OFF;
        loopPts.push({ x: a.x + nx, z: a.z + nz });
        loopPts.push({ x: b.x + nx, z: b.z + nz });
      }
      /* 末端掉头：从右车道弯到左车道，向终点外鼓 0.7×OFF */
      {
        const a = pts[pts.length - 2], b = pts[pts.length - 1];
        let dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len; dz /= len;
        const nx = -dz * OFF, nz = dx * OFF;
        const endSlow0 = loopPts.length;
        for (let k = 1; k <= 7; k++){
          const ang = PI * k / 8;
          loopPts.push({
            x: b.x + nx * Math.cos(ang) + dx * OFF * 0.72 * Math.sin(ang),
            z: b.z + nz * Math.cos(ang) + dz * OFF * 0.72 * Math.sin(ang)
          });
        }
        slowStart = endSlow0 - 1;
        slowEnd = loopPts.length;
      }
      /* 反向：沿折线左侧车道 */
      for (let k = pts.length - 2; k >= 0; k--){
        const a = pts[k + 1], b = pts[k];
        let dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len; dz /= len;
        const nx = -dz * OFF, nz = dx * OFF;
        loopPts.push({ x: a.x + nx, z: a.z + nz });
        loopPts.push({ x: b.x + nx, z: b.z + nz });
      }
      /* 起点掉头：回到正向车道 */
      {
        const a = pts[0], b = pts[1];
        let dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len; dz /= len;
        const nx = -dz * OFF, nz = dx * OFF;
        for (let k = 1; k <= 7; k++){
          const ang = PI * k / 8;
          loopPts.push({
            x: a.x - nx * Math.cos(ang) - dx * OFF * 0.72 * Math.sin(ang),
            z: a.z - nz * Math.cos(ang) - dz * OFF * 0.72 * Math.sin(ang)
          });
        }
      }
      /* 去掉相邻重复点，建累计长度 */
      const clean = [];
      for (let k = 0; k < loopPts.length; k++){
        const p = loopPts[k];
        const q = clean[clean.length - 1];
        if (q && Math.hypot(p.x - q.x, p.z - q.z) < 0.05) continue;
        clean.push(p);
      }
      const first = clean[0], last = clean[clean.length - 1];
      if (Math.hypot(first.x - last.x, first.z - last.z) < 0.15) clean.pop();

      const cum = [0];
      let total = 0;
      for (let k = 0; k < clean.length; k++){
        const a = clean[k], b = clean[(k + 1) % clean.length];
        total += Math.hypot(b.x - a.x, b.z - a.z);
        cum.push(total);
      }
      const loop = {
        pts: clean, cum: cum, total: total, n: clean.length,
        y: num(h.deckY, 6),
        id: h.id, name: h.name || h.id,
        slowStart: slowStart, slowEnd: slowEnd
      };
      loop.path = { pts: clean, cum: cum, total: total, n: clean.length };
      decks.push(loop);
    }
    return decks;
  }

  function highwayAt(loop, s, out){
    if (loop.open){
      s = clamp(s, 0, loop.total);
      let i = 0, hi = loop.n - 1;
      while (hi > i + 1){
        const mid = (i + hi) >> 1;
        if (loop.cum[mid] <= s) i = mid; else hi = mid;
      }
      const a = loop.pts[i], b = loop.pts[Math.min(i + 1, loop.n - 1)];
      const segLen = loop.cum[i + 1] - loop.cum[i] || 1;
      const t = clamp((s - loop.cum[i]) / segLen, 0, 1);
      out = out || {};
      out.x = lerp(a.x, b.x, t);
      out.z = lerp(a.z, b.z, t);
      if (a.y != null && b.y != null) out.y = lerp(a.y, b.y, t);
      else if (a.y != null) out.y = a.y;
      else if (b.y != null) out.y = b.y;
      else out.y = 0;
      let dx = b.x - a.x, dz = b.z - a.z;
      const l = Math.hypot(dx, dz) || 1;
      out.dx = dx / l; out.dz = dz / l;
      out.yaw = Math.atan2(out.dx, out.dz);
      out.seg = i;
      return out;
    }
    s = wrap(s, loop.total);
    let i = 0;
    let hi=loop.n;
    while(hi>i+1){
      const mid=(i+hi)>>1;
      if(loop.cum[mid]<=s)i=mid;else hi=mid;
    }
    const a = loop.pts[i], b = loop.pts[(i + 1) % loop.n];
    const segLen = loop.cum[i + 1] - loop.cum[i] || 1;
    const t = clamp((s - loop.cum[i]) / segLen, 0, 1);
    out = out || {};
    out.x = lerp(a.x, b.x, t);
    out.z = lerp(a.z, b.z, t);
    if (a.y != null && b.y != null) out.y = lerp(a.y, b.y, t);
    else if (a.y != null) out.y = a.y;
    else if (b.y != null) out.y = b.y;
    else out.y = 0;
    let dx = b.x - a.x, dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    out.dx = dx / l; out.dz = dz / l;
    out.yaw = Math.atan2(out.dx, out.dz);
    out.seg = i;
    return out;
  }

  return {ROAD_CLASS_INFO, buildHighwayLoops, buildPolyNetwork, buildWalkPaths, highwayAt, laneOf, lanePos, polyAt, projectOnLine};
})();
