// Normalise each segment once, keeping the existing ground, ramp and overhead layers.
function roadPlan(city,stats,surface){
  const {ARRIVAL_STREETS, ARRIVAL_Y, BANK_LIMIT, CLASS_ORDER, COLS_DEF, DECK_T, EPS, KIND_STYLE, NEW_X, NEW_Y, PAINT_LIFT, ROWS_DEF, classOf, classStyle, deckMinimum, newClassStats} = RoadDesign;
  const {CAR, RESERVED, WALK, carriageAt, footprint, indexFace, rectFace, streetFaces} = surface;
  const {clamp,lerp,num}=CityMath;
  let COLS = COLS_DEF, ROWS = ROWS_DEF;
  let roadMask = null, walkMask = null, buildingMask = null, districtGrid = null;
  let districtList = [];
  let roadParts = [], rawRoadCount = 0, highwayList = [], interchangeList = [];
  let polyRoads = [], polyRoadMask = null, polyWalkMask = null, gridRoadMask = null, polyIxList = [];

  function isNewCell(x, z){ return x >= NEW_X || z >= NEW_Y; }

  function cityDims(c){
    let cols = num(c.COLS, 0);
    let rows = num(c.ROWS, 0);
    if (!cols && c.bounds){ cols = num(c.bounds.w, 0); rows = num(c.bounds.h, 0); }
    if (!cols && c.LEGACY){ cols = num(c.LEGACY.w, COLS_DEF); rows = num(c.LEGACY.h, ROWS_DEF); }
    // 该宽度也是 CITY3D 各个栅格的行跨度。扩岛后仍裁到 1024 会读到上一行的地块。
    return [Math.max(Math.round(cols || COLS_DEF), NEW_X + 8),
            Math.max(Math.round(rows || ROWS_DEF), NEW_Y + 8)];
  }

  function normRoad(r, i){
    if (!r || r.legacy) return null;
    let x0 = num(r.x0, r.x);
    let x1 = num(r.x1, x0);
    let z0 = num(r.y0, r.z0);
    let z1 = num(r.y1, r.z1);
    if (!isFinite(x0) || !isFinite(z0)) return null;
    if (!isFinite(x1)) x1 = x0;
    if (!isFinite(z1)) z1 = z0;
    if (x1 < x0){ const t = x0; x0 = x1; x1 = t; }
    if (z1 < z0){ const t = z0; z0 = z1; z1 = t; }
    // CITY3D 的 x0..x1 / y0..y1 是含端格索引 -> 世界边界 +1
    let ax0 = x0, ax1 = x1 + 1, az0 = z0, az1 = z1 + 1;
    let axis = r.axis === 'y' ? 'y' : (r.axis === 'x' ? 'x' : ((ax1 - ax0) >= (az1 - az0) ? 'x' : 'y'));
    let width = num(r.width, axis === 'x' ? az1 - az0 : ax1 - ax0);
    width = clamp(width, 1.4, 24);
    if (axis === 'x' && az1 - az0 < width - 0.02){
      const c = (az0 + az1) / 2; az0 = c - width / 2; az1 = c + width / 2;
    } else if (axis === 'y' && ax1 - ax0 < width - 0.02){
      const c = (ax0 + ax1) / 2; ax0 = c - width / 2; ax1 = c + width / 2;
    }
    return {
      id: r.id || ('road-' + i), name: r.name || '',
      kind: r.kind === 'avenue' ? 'avenue' : (r.kind === 'highway' ? 'highway' : 'street'),
      axis, x0: ax0, x1: ax1, z0: az0, z1: az1, width,
      span: !!r.span, legacy: false, order: i, inter: []
    };
  }

  function clipNew(r){
    const out = [];
    if (r.x1 > NEW_X + EPS){
      out.push(Object.assign({}, r, { x0: Math.max(r.x0, NEW_X) }));
    }
    const maxX = Math.min(r.x1, NEW_X);
    if (r.z1 > NEW_Y + EPS && maxX > r.x0 + EPS){
      out.push(Object.assign({}, r, { x1: maxX, z0: Math.max(r.z0, NEW_Y) }));
    }
    return out.filter(p => p.x1 - p.x0 > 0.25 && p.z1 - p.z0 > 0.25);
  }

  function roadKey(r){
    return r.axis + ':' + Math.round(r.x0 * 2) + ':' + Math.round(r.z0 * 2) + ':' + Math.round(r.x1 * 2) + ':' + Math.round(r.z1 * 2);
  }


  /* ---------- 非网格层级路网：class + points ---------- */
  function rawPolyPoints(r){
    const src = Array.isArray(r.points) ? r.points : (Array.isArray(r.path) ? r.path : (Array.isArray(r.centerline) ? r.centerline : []));
    const out = [];
    for (const p of src){
      let x, z, y;
      if (Array.isArray(p)){
        x = num(p[0], NaN); z = num(p[1], NaN); y = num(p[2], NaN);
      } else if (p && typeof p === 'object'){
        x = num(p.x, NaN);
        z = num(p.z !== undefined ? p.z : p.y, NaN);
        y = num(p.h !== undefined ? p.h : (p.elev !== undefined ? p.elev : (p.z !== undefined ? p.y : NaN)), NaN);
      }
      if (isFinite(x) && isFinite(z)) out.push({ x, z, y: isFinite(y) ? y : NaN });
    }
    return out;
  }

  function smoothPolyline(raw, yDefault, closedHint){
    if (raw.length < 2) return null;
    const closed = !!closedHint || Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].z - raw[raw.length - 1].z) < 0.6;
    const pts = raw.map(p => ({x:p.x, y:isFinite(p.y) ? p.y : yDefault, z:p.z}));
    const distance = (a,b) => {
      const x=a.x-b.x, y=a.y-b.y, z=a.z-b.z;
      return Math.sqrt(x*x+y*y+z*z);
    };
    if (closed && pts.length > 2 && distance(pts[0],pts[pts.length - 1]) > 0.01) pts.push(pts[0]);
    const sp = [pts[0]];
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1], b=pts[i], len=distance(a,b);
      if(len<0.001) continue;
      const n=Math.ceil(len/1.5);
      for(let j=1;j<=n;j++) sp.push({x:lerp(a.x,b.x,j/n),y:lerp(a.y,b.y,j/n),z:lerp(a.z,b.z,j/n)});
    }
    if(sp.length<2)return null;
    const samples = [];
    let cum = 0;
    for (let i = 0; i < sp.length; i++){
      const p = sp[i];
      const a = sp[closed && i===0 ? sp.length-2 : Math.max(0, i-1)], b = sp[closed && i===sp.length-1 ? 1 : Math.min(sp.length-1,i+1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      let tl = Math.hypot(tx, tz);
      if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
      tx /= tl; tz /= tl;
      if (i > 0) cum += Math.hypot(p.x - sp[i - 1].x, p.z - sp[i - 1].z);
      samples.push({ x: p.x, z: p.z, y: p.y, tx, tz, nx: -tz, nz: tx, d: cum });
    }
    return { samples, length: cum, closed };
  }

  function normalizePolyRoad(r, i){
    if (!r || r.legacy) return null;
    const raw = rawPolyPoints(r);
    if (raw.length < 2) return null;
    const cls = classOf(r);
    const cs = classStyle(cls);
    let width = num(r.width, NaN);
    if (!isFinite(width)){
      let sw = 0, swc = 0;
      for (const p of (r.points || [])){ const w = Array.isArray(p) ? p[3] : (p && p.w); if (isFinite(w)){ sw += +w; swc++; } }
      width = swc ? sw / swc : cs.width;
    }
    width = clamp(width, 2.2, 16);
    const yDefault = num(r.deckY, num(r.height, 0));
    let maxY = -Infinity, minY = Infinity, ySeen = false;
    for (const p of raw){ if (isFinite(p.y)){ maxY = Math.max(maxY, p.y); minY = Math.min(minY, p.y); ySeen = true; } }
    if (!ySeen){ maxY = minY = yDefault; }
    const elevated = !!(r.elevated || r.bridge || r.flyover || yDefault > 0.5 || maxY > 0.5);
    const sm = smoothPolyline(raw, yDefault, r.closed);
    if (!sm) return null;
    let district = r.district;
    if (!district){ const mid = sm.samples[Math.floor(sm.samples.length / 2)]; district = districtKindAt(mid.x, mid.z); }
    let dx = 0, dz = 0;
    for (let k = 1; k < raw.length; k++){ dx += Math.abs(raw[k].x - raw[k - 1].x); dz += Math.abs(raw[k].z - raw[k - 1].z); }
    return {
      id: r.id || ('proad-' + i), name: r.name || '', idx: i,
      class: cls, kind: cls === 'ramp' ? 'ramp' : 'deck', axis: dx >= dz ? 'x' : 'y',
      width, lanes: clamp(Math.round(num(r.lanes, cs.lanes)), 1, 8),
      walk: clamp(num(r.sidewalk, cs.walk), 0, 4),
      verge: clamp(num(r.verge, cs.verge), 0, 6),
      curb: clamp(num(r.curb, 0.18), 0.08, 0.4),
      lamps: num(r.lamps, cs.lamps),
      crossing:!!r.crossing, seam:!!r.seam, mouths:r.mouths, junctions:[], elevated, deckY: maxY, minY, maxY, district,
      points: raw, samples: sm.samples, length: sm.length, closed: sm.closed,
      inter: [], isLower: false,
      // 到达厅前的斑马线由航站楼装配，基准不能随道路数组顺序变化。
      surfaceY: city.site&&ARRIVAL_STREETS.has(r.id) ? ARRIVAL_Y : 0.028 + (i % 7) * 0.0011
    };
  }

  // 用最近线段内插里程和切向，弯道不再从最近的离散采样点向外推算。
  function projectJunction(road,x,z){
    const pts=road.samples;
    let best=Infinity,index=1,u=0;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const d2=(a.x+dx*t-x)**2+(a.z+dz*t-z)**2;
      if(d2<best){best=d2;index=i;u=t;}
    }
    const a=pts[index-1],b=pts[index],tx=lerp(a.tx,b.tx,u),tz=lerp(a.tz,b.tz,u);
    const n=Math.hypot(tx,tz)||1;
    return {road,d:lerp(a.d,b.d,u),tx:tx/n,tz:tz/n};
  }
  function junctionApproaches(roads,x,z){
    const arms=roads.map(r=>projectJunction(r,x,z));
    for(const a of arms){
      // 对向道路改名后仍共用一处过街位置。每条街只采用最接近正交的横街，
      // 优先留给能布置斑马线的道路，桥面和小巷只需在路口中断标线。
      let best=-1;
      for(const b of arms){
        if(a===b)continue;
        const A=a.road,B=b.road,sin=Math.abs(a.tx*b.tz-a.tz*b.tx);
        const wide=Math.max(A.width,B.width)>=5;
        const paint=wide&&sin>=.61&&!A.crossing&&!B.crossing&&A.class!=='local'&&B.class!=='local';
        const score=(paint?2:0)+sin;
        if(score<=best)continue;
        best=score;
        a.other=B;a.sin=sin;a.paint=paint;
        a.clearR=B.width/(2*Math.max(sin,.5))+(wide&&B.class!=='local'?2.99:.42);
      }
    }
    return arms;
  }
  function buildPolyIntersections(){
    polyIxList = [];
    const byId = new Map(polyRoads.map(r=>[r.id,r]));
    for(const it of city.intersections){
      const roads=it.roads.map(id=>byId.get(id)).filter(r=>r&&!r.elevated);
      if(roads.length<2)continue;
      const arms=junctionApproaches(roads,it.x,it.z);
      polyIxList.push({x:it.x,z:it.z,arms});
      for(const arm of arms)arm.road.junctions.push(arm);
    }
  }

  function buildPolyRoadMasks(){
    /* 共用一个带所属路段编号的掩码。-1 表示交叉处，0 表示非路面。 */
    streetFaces.clear();
    polyRoadMask = new Uint8Array(COLS * ROWS);
    polyWalkMask = new Uint8Array(COLS * ROWS);
    for (let ri = 0; ri < polyRoads.length; ri++){
      const road = polyRoads[ri];
      if(road.elevated)continue;
      const half = road.width / 2;
      const outR = half + (.2 + road.walk + road.verge);
      for (let si = 0; si < road.samples.length; si += 1){
        const p = road.samples[si];
        const rr = Math.ceil(outR + 0.5);
        const ix0 = clamp(Math.floor(p.x - rr), 0, COLS - 1), ix1 = clamp(Math.ceil(p.x + rr), 0, COLS - 1);
        const iz0 = clamp(Math.floor(p.z - rr), 0, ROWS - 1), iz1 = clamp(Math.ceil(p.z + rr), 0, ROWS - 1);
        for (let z = iz0; z <= iz1; z++) for (let x = ix0; x <= ix1; x++){
          if (x < NEW_X && z < NEW_Y) continue;
          const dx = x + 0.5 - p.x, dz = z + 0.5 - p.z;
          const d2 = dx * dx + dz * dz;
          const idx = z * COLS + x;
          if (d2 <= half * half) {
            polyRoadMask[idx]=1;
          }
          if (d2 <= outR * outR) polyWalkMask[idx] = 1;
        }
      }
    }
    let rc = 0, wc = 0;
    for (let i = 0; i < polyRoadMask.length; i++){ if (polyRoadMask[i]) rc++; else if (polyWalkMask[i]) wc++; }
    stats.polyRoadCells = rc; stats.polyWalkCells = wc;
    stats.roadCells += rc; stats.sidewalkCells += wc;
  }

  function nearOtherRoad(self,x,z,pad){
    return carriageAt(x,z,self,pad);
  }

  function inOldCity(x, z){ return x >= 0 && z >= 0 && x < NEW_X && z < NEW_Y; }

  function normalizeCity(c){
    const dims = cityDims(c);
    COLS = dims[0]; ROWS = dims[1];
    districtList = Array.isArray(c.districts) ? c.districts.slice() : [];
    districtGrid = c.districtGrid || new Uint8Array(COLS * ROWS);
    if(!c.districtGrid) for (let i = 0; i < districtList.length; i++){
      const d = districtList[i];
      const x0 = clamp(Math.floor(num(d.x0, 0)), 0, COLS), x1 = clamp(Math.ceil(num(d.x1, COLS - 1)) + 1, 0, COLS);
      const z0 = clamp(Math.floor(num(d.y0, 0)), 0, ROWS), z1 = clamp(Math.ceil(num(d.y1, ROWS - 1)) + 1, 0, ROWS);
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) districtGrid[z * COLS + x] = i + 1;
    }

    // 建筑 footprint：人行道不要铺到楼里
    buildingMask = new Uint8Array(COLS * ROWS);
    const bs = c.allBuildings || c.buildings || [];
    for (const b of bs){
      if (!b) continue;
      // T1 的 x0/y0 是室内寻址原点。街面使用斜摆后的真实占地。
      if(b.airport && b.groundCells){
        for(const [x,z] of b.groundCells)buildingMask[z*COLS+x]=1;
        continue;
      }
      const x0 = clamp(Math.floor(num(b.x0, 0)), 0, COLS), x1 = clamp(Math.ceil(num(b.x1, 0)) + 1, 0, COLS);
      const z0 = clamp(Math.floor(num(b.y0, 0)), 0, ROWS), z1 = clamp(Math.ceil(num(b.y1, 0)) + 1, 0, ROWS);
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) buildingMask[z * COLS + x] = 1;
    }

    // 道路：优先用 roads；缺失时从 roadSpans 兜底
    let rs = Array.isArray(c.roads) ? c.roads : [];
    if (c.fringe) rs=rs.concat(c.fringe.roads);
    polyRoads = [];
    for (let i = 0; i < rs.length; i++){
      if (rs[i] && !rs[i].legacy && rawPolyPoints(rs[i]).length >= 2){
        if (rs[i].elevated) continue;
        const pr = normalizePolyRoad(rs[i], i);
        if (pr){ pr.polyIndex = polyRoads.length; polyRoads.push(pr); }
      }
    }
    let norms = [];
    for (let i = 0; i < rs.length; i++){
      if (rs[i] && !rs[i].legacy && rawPolyPoints(rs[i]).length >= 2) continue;
      const n = normRoad(rs[i], i);
      if (n) norms.push(n);
    }
    buildPolyIntersections();
    rawRoadCount = norms.length + polyRoads.length;
    if (!norms.length && !polyRoads.length){
      const sx = Array.isArray(c.roadSpansX) ? c.roadSpansX : [];
      const sy = Array.isArray(c.roadSpansY) ? c.roadSpansY : [];
      let k = 0;
      for (const s of sx){
        if (!s || s.length < 2) continue;
        const a = Math.min(s[0], s[1]), b = Math.max(s[0], s[1]);
        norms.push({ id: 'sx-' + (k++), name: '', kind: 'avenue', axis: 'y', x0: a, x1: b + 1, z0: 0, z1: ROWS, width: b - a + 1, span: true, legacy: false, order: k, inter: [] });
      }
      for (const s of sy){
        if (!s || s.length < 2) continue;
        const a = Math.min(s[0], s[1]), b = Math.max(s[0], s[1]);
        norms.push({ id: 'sy-' + (k++), name: '', kind: 'avenue', axis: 'x', x0: 0, x1: COLS, z0: a, z1: b + 1, width: b - a + 1, span: true, legacy: false, order: k, inter: [] });
      }
    }

    // 去掉旧城内部 legacy 道路；所有记录裁到 L 形新区
    const seen = new Set();
    roadParts = [];
    for (const r of norms){
      if (r.legacy) continue;
      for (const p of clipNew(r)){
        const key = roadKey(p);
        if (seen.has(key)) continue;
        seen.add(key);
        p.district = districtKindAt((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2);
        p.class = r.class || (r.kind === 'avenue' ? 'arterial' : (r.kind === 'highway' ? 'highway' : 'street'));
        roadParts.push(p);
      }
    }

    // 若 city.roads 已把高速放进 class=highway/expressway，避免和 city.highways 同 id 重复
    const polyIds = new Set(polyRoads.map(r => r.id));
    highwayList = normalizeHighways(c).filter(h => !polyIds.has(h.id));
    const allDecks = highwayList.concat(polyRoads.filter(r => r.elevated));
    interchangeList = normalizeInterchanges(c, allDecks);
    stats.roads = rawRoadCount;
    stats.roadParts = roadParts.length;
    stats.highways = highwayList.filter(h => h.kind !== 'ramp').length;
    stats.ramps = highwayList.filter(h => h.kind === 'ramp').length;
    stats.interchanges = interchangeList.length;
    stats.polyRoads = polyRoads.length;
    stats.elevatedRoads = polyRoads.filter(r => r.elevated).length;
    stats.polyLength = +polyRoads.reduce((a, r) => a + r.length, 0).toFixed(1);
    stats.byClass = newClassStats();
    stats.polyIntersections = polyIxList.length;
    let totalLen = 0;
    const counted = new Set();
    for (const r of norms){
      if (counted.has(r.id)) continue;
      counted.add(r.id);
      const cls = classOf(r);
      const len = r.axis === 'x' ? Math.abs(r.x1 - r.x0) : Math.abs(r.z1 - r.z0);
      stats.byClass[cls].count++; stats.byClass[cls].length += len; totalLen += len;
    }
    for (const r of polyRoads){
      stats.byClass[r.class].count++; stats.byClass[r.class].length += r.length; totalLen += r.length;
    }
    // city.highways 也纳入 class 统计（旧数据里高速不在 roads 中）
    for (const h of highwayList){
      const cls = h.kind === 'ramp' ? 'ramp' : 'highway';
      let hl = 0;
      for (let k = 1; k < h.points.length; k++) hl += Math.hypot(h.points[k].x - h.points[k-1].x, h.points[k].z - h.points[k-1].z);
      stats.byClass[cls].count++; stats.byClass[cls].length += hl; totalLen += hl;
    }
    for (const c2 of CLASS_ORDER) stats.byClass[c2].length = +stats.byClass[c2].length.toFixed(1);
    stats.roadLength = +totalLen.toFixed(1);

    buildMasks();
    gridRoadMask = roadMask;
    buildPolyRoadMasks();
  }

  function districtIdxAt(x, z){
    if (!districtGrid) return 0;
    const ix = clamp(Math.floor(x), 0, COLS - 1), iz = clamp(Math.floor(z), 0, ROWS - 1);
    return districtGrid[iz * COLS + ix] || 0;
  }
  function districtKindAt(x, z){
    const idx = districtIdxAt(x, z);
    if (idx && districtList[idx - 1] && districtList[idx - 1].kind) return districtList[idx - 1].kind;
    return 'downtown';
  }
  function styleAt(x, z){
    return KIND_STYLE[districtKindAt(x, z)] || KIND_STYLE.downtown;
  }

  function normalizeHighways(c){
    const out = [];
    const arr = Array.isArray(c.highways) ? c.highways : [];
    for (let i = 0; i < arr.length; i++){
      const h = arr[i];
      if (!h) continue;
      let pts = Array.isArray(h.points) ? h.points : (Array.isArray(h.path) ? h.path : []);
      const pp = [];
      for (const p of pts){
        let x, z, y, w;
        if (Array.isArray(p)){ x = num(p[0], NaN); z = num(p[1], NaN); y = num(p[2], h.deckY || 6); w = num(p[3], h.width || 4); }
        else {
          x = num(p.x, NaN);
          z = num(p.z, NaN);
          y = num(p.y, h.deckY || 6);
          w = num(p.w, p.width !== undefined ? p.width : h.width || 4);
          if (!isFinite(z) && isFinite(p.y)){ z = +p.y; y = num(h.deckY, 6); }
        }
        if (isFinite(x) && isFinite(z)) pp.push({ x, z, y: clamp(y, deckMinimum(h), 80), w: clamp(w, 1.2, 14) });
      }
      if (pp.length < 2) continue;
      let dx = 0, dz = 0;
      for (let k = 1; k < pp.length; k++){ dx += Math.abs(pp[k].x - pp[k - 1].x); dz += Math.abs(pp[k].z - pp[k - 1].z); }
      out.push({
        id: h.id || ('hw-' + i), name: h.name || ('高速 ' + (i + 1)),
        kind: h.kind === 'ramp' ? 'ramp' : 'deck',
        deckY: num(h.deckY, 6), width: num(h.width, 4),
        axis: dx >= dz ? 'x' : 'y',
        points: pp, order: i, inter: [], dip: null, isLower: false,
        oneWay:h.oneWay, crossing:h.crossing, piers:h.piers, links:h.links, class:h.class, landing:h.landing, access:h.access
      });
    }
    return out;
  }

  function normalizeInterchanges(c, hws){
    let arr = Array.isArray(c.interchanges) ? c.interchanges : [];
    if (!arr.length){
      // 兜底：找两条高架在 XZ 上的交叉段
      const found = [];
      for (let i = 0; i < hws.length; i++){
        for (let j = i + 1; j < hws.length; j++){
          const pts = crossings(hws[i].points, hws[j].points);
          for (const p of pts) found.push({ id: 'ix-' + found.length, x: p.x, z: p.z, highways: [hws[i].id, hws[j].id] });
        }
      }
      arr = found;
    }
    const out = [];
    for (const it of arr){
      if (!it) continue;
      const x = num(it.x, NaN), z = num(it.z, NaN);
      if (!isFinite(x) || !isFinite(z)) continue;
      out.push({
        id: it.id || ('ix-' + out.length), x, z,
        deckY: num(it.deckY, 6),
        highways: Array.isArray(it.highways) ? it.highways.slice() : [],
        ramps: Array.isArray(it.ramps) ? it.ramps.slice() : [],
        label: it.name || '', number:it.number||''
      });
    }
    // 指定上下层：优先按实际高度（polyline points 的 y / deckY），同高再按横纵轴
    for (const ix of out){
      const hs = ix.highways.map(id => hws.find(h => h.id === id)).filter(Boolean);
      if(hs.length===1){hs[0].inter.push(ix); ix.upper=hs[0].id;}
      if (hs.length < 2) continue;
      const hh = h => num(h.maxY, num(h.deckY, 0));
      const sorted = hs.slice().sort((a, b) => hh(b) - hh(a));
      let upper = sorted[0], lower = sorted[1];
      if (Math.abs(hh(upper) - hh(lower)) < 0.2){
        upper = hs.find(h => h.axis === 'x') || hs[0];
        lower = hs.find(h => h !== upper) || hs[1];
      }
      if (upper === lower) continue;
      upper.inter.push(ix);
      lower.inter.push(ix);
      lower.isLower = true;
      ix.upper = upper.id;
      ix.lower = lower.id;
      ix.deckY = Math.max(num(ix.deckY, 6), hh(upper));
    }
    // 数据仍只有 2 个立交时，为高速补一个真实的下地出入口（synthetic，仅兜底）
    if (out.length < 3 && hws.length){
      const deck = hws.find(h => h.kind !== 'ramp') || hws[0];
      const pts = deck.points || [];
      if (pts.length){
        let x = 0; for (const p of pts) x += p.x; x /= pts.length;
        let best = null, bestD = 1e9;
        for (const r of roadParts){
          if (!r || r.axis !== 'x') continue;
          if (x < r.x0 - 2 || x > r.x1 + 2) continue;
          const z = (r.z0 + r.z1) / 2;
          let dmin = 1e9;
          for (const ix of out) dmin = Math.min(dmin, Math.hypot(ix.x - x, ix.z - z));
          if (dmin < 30) continue;
          const dz = Math.min(...pts.map(p => Math.abs(p.z - z)));
          if (dz < bestD){ bestD = dz; best = { x, z }; }
        }
        if (best && bestD < 80){
          out.push({
            id: 'ix-exit-' + (out.length + 1), x: best.x, z: best.z,
            deckY: num(deck.deckY, 6), highways: [deck.id], ramps: [],
            label: '高速下地出入口', synthetic: true, upper: deck.id
          });
          deck.inter.push(out[out.length - 1]);
        }
      }
    }
    return out;
  }

  /* 2D 线段交叉（供无 interchanges 时兜底） */
  function crossings(a, b){
    const out = [];
    for (let i = 0; i < a.length - 1; i++){
      for (let j = 0; j < b.length - 1; j++){
        const p = a[i], p2 = a[i + 1], q = b[j], q2 = b[j + 1];
        const r = [p2.x - p.x, p2.z - p.z], s = [q2.x - q.x, q2.z - q.z];
        const den = r[0] * s[1] - r[1] * s[0];
        if (Math.abs(den) < 1e-6) continue;
        const t = ((q.x - p.x) * s[1] - (q.z - p.z) * s[0]) / den;
        const u = ((q.x - p.x) * r[1] - (q.z - p.z) * r[0]) / den;
        if (t > 0.001 && t < 0.999 && u > 0.001 && u < 0.999){
          out.push({ x: p.x + r[0] * t, z: p.z + r[1] * t });
        }
      }
    }
    return out;
  }

  /* ---------- 掩码与地面 ---------- */
  function maskIndex(x, z){ return z * COLS + x; }
  function markMaskRect(mask, x0, z0, x1, z1, value){
    const ix0 = clamp(Math.floor(x0 + 0.001), 0, COLS), ix1 = clamp(Math.ceil(x1 - 0.001), 0, COLS);
    const iz0 = clamp(Math.floor(z0 + 0.001), 0, ROWS), iz1 = clamp(Math.ceil(z1 - 0.001), 0, ROWS);
    for (let z = iz0; z < iz1; z++){
      const row = z * COLS;
      for (let x = ix0; x < ix1; x++) mask[row + x] = value;
    }
  }

  function buildMasks(){
    roadMask = new Uint8Array(COLS * ROWS);
    walkMask = new Uint8Array(COLS * ROWS);
    if(!roadParts.length)return;
    for (const r of roadParts){
      markMaskRect(roadMask, r.x0, r.z0, r.x1, r.z1, 1);
    }
    // 人行道：每条路两侧各 1 格，避开路面与建筑
    for (const r of roadParts){
      if (r.width < 1.5) continue;
      const s = 1.0;
      const bands = r.axis === 'x'
        ? [[r.x0, r.x1, r.z0 - s, r.z0], [r.x0, r.x1, r.z1, r.z1 + s]]
        : [[r.x0 - s, r.x0, r.z0, r.z1], [r.x1, r.x1 + s, r.z0, r.z1]];
      for (const b of bands){
        const ix0 = clamp(Math.floor(b[0] + 0.001), 0, COLS), ix1 = clamp(Math.ceil(b[1] - 0.001), 0, COLS);
        const iz0 = clamp(Math.floor(b[2] + 0.001), 0, ROWS), iz1 = clamp(Math.ceil(b[3] - 0.001), 0, ROWS);
        for (let z = iz0; z < iz1; z++){
          for (let x = ix0; x < ix1; x++){
            if (x < NEW_X && z < NEW_Y) continue;
            const i = z * COLS + x;
            if (roadMask[i] || buildingMask[i] || walkMask[i]) continue;
            walkMask[i] = 1;
          }
        }
      }
    }
    let rc = 0, wc = 0;
    for (let i = 0; i < roadMask.length; i++){ if (roadMask[i]) rc++; if (walkMask[i]) wc++; }
    stats.roadCells = rc; stats.sidewalkCells = wc;
  }
  function shorePoint(p,off){return {x:p.x+p.nx*off,z:p.z+p.nz*off};}
  function laneFace(a,b,lo,hi){
    return footprint([shorePoint(a,lo),shorePoint(a,hi),shorePoint(b,hi),shorePoint(b,lo)]);
  }
  // 丁字口的外角沿横街切线收进，绘制的路面与两侧人行道的切口共用端点。
  function taperFor(road){
    const mouths=[];
    road.mouths?.forEach((m,k)=>{
      if(!m)return;
      const p=road.samples[k?road.samples.length-1:0],sign=k?1:-1;
      const denom=p.tx*m.tz-p.tz*m.tx;
      if(Math.abs(denom)<.38)return;
      const skew=-(p.nx*m.tz-p.nz*m.tx)/denom;
      mouths.push({d:p.d,skew,sign,run:Math.max(4,road.width*.825*Math.abs(skew))});
    });
    return (p,off)=>{
      let back=0;
      for(const m of mouths)if(m.skew*off*m.sign<0)
        back+=m.skew*off*Math.max(0,1-Math.abs(m.d-p.d)/m.run);
      return {x:p.x+p.nx*off+p.tx*back,z:p.z+p.nz*off+p.tz*back};
    };
  }
  // 只给临水尽端收边。工地、桥头和出入口同样可能没有普通横街，
  // 不能从“最后一个节点”推断是否封口。所有尺寸都从各自最后一段反量。
  const QUAY_ENDS=new Map([
    ['st-i1','loading'],['st-i3','loading'],['st-p2','loading'],['st-p6','loading'],
    // 南港二期移到西岸后，二号码头路不再是工地入口。
    ['st-i2','loading'],
    ['st-p3','pickup'],['cape-05','pickup'],['cape-l5','walk']
  ]);
  function prepareQuayEnd(road){
    const use=QUAY_ENDS.get(road.id);
    if(!use||road.closed||road.crossing||road.mouths?.[1])return;
    const pts=road.samples,tip=pts.at(-1),prev=road.points.at(-2);
    let room=Math.min(12,Math.hypot(tip.x-prev.x,tip.z-prev.z)-.5);
    for(const ix of road.junctions)room=Math.min(room,road.length-ix.d-ix.clearR-1);
    if(room<3)return;
    road.quay={use,room};
    // 把侧石内收成四分之一圆。仅重采样最后 2.5 米，不越过原路面和两边步道。
    const radius=Math.min(.48,road.width*.10);
    const at=(back,inset=0)=>({...tip,x:tip.x-tip.tx*back,z:tip.z-tip.tz*back,
      d:road.length-back,quayInset:inset});
    while(pts.length>1&&pts.at(-1).d>road.length-2.55)pts.pop();
    pts.push(at(2.5),at(1.75),at(1));
    for(let i=0;i<=6;i++){
      const angle=Math.PI*i/12;
      pts.push(at(radius*(1-Math.sin(angle)),radius*(1-Math.cos(angle))));
    }
    stats.quayEnds++;
  }
  function quayShoulder(p,side){
    if(!p.quayInset)return p;
    return {...p,x:p.x-p.nx*side*p.quayInset,z:p.z-p.nz*side*p.quayInset};
  }
  function indexStreetFaces(){
    for(const r of polyRoads){
      if(r.elevated)continue;
      prepareQuayEnd(r);
      const half=r.width/2,outer=half+(r.crossing?0:.2)+r.walk+r.verge,edge=taperFor(r);
      const pts=r.samples,last=pts.at(-1);
      if(r.seam)r.seamStart=0;
      else if(r.id.startsWith('quay-')&&
        (last.x===0&&last.z>=0&&last.z<NEW_Y||last.z===0&&last.x>=0&&last.x<NEW_X))r.seamStart=r.length;
      for(let i=0;i<pts.length;i++){
        const a=pts[i];
        const extent=half-(a.quayInset||0);
        a.left=edge(a,extent);a.right=edge(a,-extent);
        if(!i)continue;
        const b=pts[i-1];
        if(inOldCity((a.x+b.x)/2,(a.z+b.z)/2))continue;
        b.carriage=footprint([b.right,b.left,a.left,a.right]);
        indexFace(b.carriage,CAR,r.polyIndex,b,a,r.crossing ? .041 : r.surfaceY);
        if(r.walk>.04||r.verge>.04)for(const sign of [-1,1]){
          const from=quayShoulder(b,sign),to=quayShoulder(a,sign);
          indexFace(laneFace(from,to,sign*half,sign*outer),WALK,r.polyIndex,b,a);
        }
      }
    }
    for(const h of highwayList){
      if(!h.landing&&!h.access)continue;
      for(let i=1;i<h.samples.length;i++){
        const a=h.samples[i-1],b=h.samples[i];
        if(Math.min(a.y,b.y)>BANK_LIMIT)continue;
        indexFace(footprint([shorePoint(a,-a.full/2),shorePoint(a,a.full/2),
          shorePoint(b,b.full/2),shorePoint(b,-b.full/2)]),CAR,-1,a,b,Math.min(a.y,b.y));
      }
    }
    // T1 到达层的实体站台和触感边带由航站楼模块绘制。上层只保留 fy-dep 的平直桥面。
    const t=city.site?.terminal;
    if(t){
      const reserve=(u0,v0,u1,v1,h,profile=null,overlay=false)=>{
        const corners=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{
          const [x,z]=city.site.world(u,v);
          return {x,z};
        });
        const face=footprint(corners);
        if(profile)face.profile=profile;
        indexFace(face,RESERVED,-1,null,null,h,overlay);
      };
      // 先登记西门坡道，它在接送平台上挖出一条通往门槛的缓坡。
      reserve(-1.65,18.85,0,22.15,.016,(x,z)=>
        lerp(.016,.1125,clamp(-city.site.local(x,z)[0]/1.65,0,1)));
      reserve(-6.676,-1.5,-.153,t.d-.5,.1125);
      // The side door crosses into the hall a few centimetres beyond its
      // centre plane. Keep the plaza level under the whole threshold.
      reserve(25.6,-.18,27.4,.1,.0415);
      reserve(1,-14.16,t.w-5,-.04,.0415);
      for(let i=0;i<6;i++){
        const v=19.05+i*.632;
        reserve(-12.9,v-.159,-7.1,v+.159,ARRIVAL_Y+PAINT_LIFT,null,true);
      }
    }
    // 地铁明挖口和地下车站的电梯、梯井始终保留真实开口。
    const cut=city.railCut;
    if(cut)indexFace(rectFace(cut.x0,cut.z0,cut.x1,cut.z1),RESERVED,-1,null,null,null);
    if(city.site)for(const [l,t,r,b] of newBayRoads.cover)
      indexFace(rectFace(l,t,r,b),RESERVED,-1,null,null,.013);
    for(const hole of city.stationCuts||[])if(hole.points?.length===4)
      indexFace(footprint(hole.points.map(([x,z])=>({x,z}))),RESERVED,-1,null,null,null);
  }
  function surfaceCuts(bounds,owner,kind){
    const {x0,z0,x1,z1}=bounds;
    let found;
    for(let iz=Math.floor(z0/8);iz<=Math.floor(z1/8);iz++)
      for(let ix=Math.floor(x0/8);ix<=Math.floor(x1/8);ix++){
        const list=streetFaces.get(iz*2048+ix);
        if(!list)continue;
        for(const f of list){
          if(f.owner===owner||f.x0>=x1-.00001||f.x1<=x0+.00001||f.z0>=z1-.00001||f.z1<=z0+.00001)continue;
          if(kind===CAR&&f.kind!==RESERVED&&(f.kind!==CAR||f.h<bounds.h||f.h===bounds.h&&f.owner>owner))continue;
          if(kind===WALK&&f.kind===WALK&&f.owner>owner)continue;
          (found??=new Set()).add(f);
        }
      }
    return found;
  }
  // 对凸多边形作差。只递归裁切位于当前半平面内部的部分，插值保留顶点 UV 和坡高。
  function subtractFace(pieces,clip){
    const planes=clip.planes,next=[];
    for(let poly of pieces){
      let separate=false;
      for(let i=0;i<planes.length&&!separate;i+=3){
        const u=planes[i],v=planes[i+1],c=planes[i+2];
        separate=true;
        for(const p of poly)if(u*p[0]+v*p[2]+c>.000001){separate=false;break;}
      }
      if(separate){next.push(poly);continue;}
      for(let i=0;i<planes.length&&poly.length>=3;i+=3){
        const u=planes[i],v=planes[i+1],c=planes[i+2],inside=[],outside=[];
        let a=poly[poly.length-1],da=u*a[0]+v*a[2]+c;
        for(const p of poly){
          const dp=u*p[0]+v*p[2]+c;
          if(da*dp<0){
            const t=da/(da-dp),cut=a.map((d,j)=>d+(p[j]-d)*t);
            inside.push(cut);outside.push(cut);
          }
          if(dp<=0)outside.push(p);
          if(dp>=0)inside.push(p);
          a=p;da=dp;
        }
        if(outside.length>2)next.push(outside);
        poly=inside;
      }
    }
    return next;
  }
  let intersectionList = [];

  function computeIntersections(){
    const out = [], seen = new Set();
    for (let i = 0; i < roadParts.length; i++){
      const a = roadParts[i];
      for (let j = i + 1; j < roadParts.length; j++){
        const b = roadParts[j];
        if (a.axis === b.axis) continue;
        const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1);
        const z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1);
        if (x1 - x0 < 0.6 || z1 - z0 < 0.6) continue;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        const key = Math.round(cx * 2) + ':' + Math.round(cz * 2);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ x0, x1, z0, z1, cx, cz, roads: [a, b] });
      }
    }
    intersectionList = out;
    for (const r of roadParts) r.inter = [];
    for (const it of out){
      for (const r of roadParts){
        if (r.axis === 'x'){
          if (it.z1 > r.z0 + 0.1 && it.z0 < r.z1 - 0.1 && it.x1 > r.x0 && it.x0 < r.x1){
            r.inter.push([Math.max(r.x0, it.x0 - 0.8), Math.min(r.x1, it.x1 + 0.8)]);
          }
        } else {
          if (it.x1 > r.x0 + 0.1 && it.x0 < r.x1 - 0.1 && it.z1 > r.z0 && it.z0 < r.z1){
            r.inter.push([Math.max(r.z0, it.z0 - 0.8), Math.min(r.z1, it.z1 + 0.8)]);
          }
        }
      }
    }
    for (const r of roadParts){
      r.inter.sort((p, q) => p[0] - q[0]);
      const merged = [];
      for (const seg of r.inter){
        if (seg[1] - seg[0] < 0.01) continue;
        const last = merged[merged.length - 1];
        if (last && seg[0] <= last[1] + 0.01) last[1] = Math.max(last[1], seg[1]);
        else merged.push(seg.slice());
      }
      r.inter = merged;
    }
    return out;
  }
  function inGridRoad(x, z){
    const ix = Math.floor(x), iz = Math.floor(z);
    if (ix < 0 || iz < 0 || ix >= COLS || iz >= ROWS) return false;
    const m = gridRoadMask || roadMask;
    return !!(m && m[iz * COLS + ix]);
  }
  function sampleDistance(h){
    let d = 0;
    h.cum = [0];
    for (let i = 1; i < h.samples.length; i++){
      d += Math.hypot(h.samples[i].x - h.samples[i - 1].x, h.samples[i].z - h.samples[i - 1].z);
      h.cum.push(d);
    }
    h.length = d;
  }
  function sampleAt(h, d){
    const s = h.samples;
    if (!s.length) return null;
    d = clamp(d, 0, h.length);
    let lo = 0, hi = h.cum.length - 1;
    while (lo + 1 < hi){
      const mid = (lo + hi) >> 1;
      if (h.cum[mid] <= d) lo = mid; else hi = mid;
    }
    const t = (d - h.cum[lo]) / Math.max(0.0001, h.cum[hi] - h.cum[lo]);
    const a = s[lo], b = s[hi];
    return {
      x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t),
      y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t),
      full: lerp(a.full, b.full, t),
      tx: lerp(a.tx, b.tx, t), tz: lerp(a.tz, b.tz, t),
      nx: lerp(a.nx, b.nx, t), nz: lerp(a.nz, b.nz, t)
    };
  }

  function fullWidth(h, w){
    // cityplan 已确认 points[].w 是桥面总宽：deck=9，ramp 7->4；不要乘 2
    if (h.kind === 'ramp') return clamp(w, 2.6, 9);
    return clamp(w, h.landing ? 7 : 8, 10);
  }

  function buildHighwaySamples(h){
    const pts = h.points;
    const raw = [];
    for (let i = 0; i < pts.length - 1; i++){
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.ceil(len / 3));
      for (let s = 0; s < steps; s++){
        const t = s / steps;
        raw.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t) });
      }
    }
    const last = pts[pts.length - 1];
    raw.push({ x: last.x, z: last.z, y: last.y, w: last.w });
    const out = [];
    for (let i = 0; i < raw.length; i++){
      const p = raw[i];
      const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z;
      let tl = Math.hypot(tx, tz);
      if (tl < 1e-5){ tx = 1; tz = 0; tl = 1; }
      tx /= tl; tz /= tl;
      let y = p.y;
      out.push({
        x: p.x, z: p.z, y: Math.max(deckMinimum(h), y), w: p.w,
        tx, tz, nx: -tz, nz: tx,
        full: fullWidth(h, p.w)
      });
    }
    h.samples = out;
    sampleDistance(h);
    if (h.kind === 'deck'){
      for (const s of out){
        const clear = s.y - DECK_T;
        if (stats.minClearance === null || clear < stats.minClearance) stats.minClearance = clear;
      }
    }
  }

  function edgePoint(s, off){
    return { x: s.x + s.nx * off, z: s.z + s.nz * off, y: s.y };
  }
  const overhead=new Map();
  function indexOverhead(){
    function obstacle(p,half,bottom){
      if(bottom<.45)return;
      const item={x:p.x,z:p.z,half,bottom};
      for(let iz=Math.floor((p.z-half-7)/16);iz<=Math.floor((p.z+half+7)/16);iz++)
        for(let ix=Math.floor((p.x-half-7)/16);ix<=Math.floor((p.x+half+7)/16);ix++){
          const k=iz*1024+ix;
          let bin=overhead.get(k);
          if(!bin){bin=[];overhead.set(k,bin);}
          bin.push(item);
        }
    }
    for(const line of city.railways||[]){
      if(line.underground)continue;
      for(const p of line.points){
        if(p.s>line.drawEnd||p.y<=1.35)continue;
        const station=line.stations.some(s=>Math.abs(s.s-p.s)<20);
        obstacle(p,station?8.42:3.28,p.y-(station?2.03:1.78));
      }
    }
    for(const h of highwayList)for(const p of h.points)obstacle(p,p.w*.5+.25,p.y-DECK_T-.12);
  }
  function overheadBlocked(x,z,y,rise,radius=.3){
    const t=city.site?.terminal;
    if(t&&y<8.19&&y+rise>7.93){
      const [u,v]=city.site.local(x,z);
      if(u+radius>-15.67&&u-radius<0&&v+radius>-4&&v-radius<t.d+2)return true;
    }
    const bin=overhead.get(Math.floor(z/16)*1024+Math.floor(x/16));
    if(bin)for(const p of bin){
      if(p.bottom<y+.24||p.bottom>y+rise+.16)continue;
      if((p.x-x)**2+(p.z-z)**2<(p.half+radius)**2)return true;
    }
    return false;
  }

  normalizeCity(city);
  computeIntersections();
  return {COLS, ROWS, buildHighwaySamples, buildingMask, edgePoint, highwayList,
    inGridRoad, inOldCity, indexOverhead, indexStreetFaces, interchangeList, intersectionList,
    isNewCell, junctionApproaches, laneFace, maskIndex, nearOtherRoad, overheadBlocked,
    polyIxList, polyRoadMask, polyRoads, polyWalkMask, quayShoulder, rawRoadCount,
    roadMask, roadParts, sampleAt, shorePoint, styleAt, subtractFace,
    surfaceCuts, taperFor, walkMask};
}
