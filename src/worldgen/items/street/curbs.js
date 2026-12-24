function streetCurbs(city,roads,catalog){
  const {COLS, ROWS, rng}=catalog;
  // 路侧设施从道路测线取弧长和切线，按路缘与通行净空留距。
  const roadGrid=new Map(),roadBlocks=[],nearestCache=new Array(2048);
  let roadQuery=0;
  const ROAD_CELL = 8;
  function makeSeg(ax, az, bx, bz){
    const dx = bx - ax, dz = bz - az;
    const len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.001) return null;
    const tx = dx / len, tz = dz / len;
    return { ax: ax, az: az, bx: bx, bz: bz, tx: tx, tz: tz, nx: -tz, nz: tx, len: len };
  }
  const WALK_DEFAULT = { highway: 0.0, expressway: 0.0, arterial: 1.1, street: 0.9, local: 0.7, ramp: 0.1 };
  function computeRoads(){
    const out=[];
    for(const r of city.roads){
      if(r.legacy)continue;
      const pts=r.points,width=clamp(r.width,1.6,30);
      const segs = [];
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++){
        const s = makeSeg(pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z);
        if (!s) continue;
        s.s0 = total;
        total += s.len;
        segs.push(s);
      }
      if (!segs.length || total < 0.5) continue;

      let minX = 1e9, minZ = 1e9, maxX = -1e9, maxZ = -1e9;
      for (const p of pts){
        if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
      }

      const cls=r.class,walk=clamp(r.walk??r.sidewalk??WALK_DEFAULT[cls]??.8,0,4);
      const elevated=r.elevated||r.bridge||r.flyover||r.deckY>.5||pts.some(p=>p.y>.5);
      const major=/highway|express|arterial|primary|trunk|avenue|main|secondary|collector|boulevard|street/.test(cls)||r.kind==='avenue';
      out.push({
        id:r.id,axis:r.axis,elevated,walk,major,
        x0: clamp(minX, 0, COLS), y0: clamp(minZ, 0, ROWS),
        x1: clamp(maxX, 0, COLS), y1: clamp(maxZ, 0, ROWS),
        width: width, pts: pts, segs: segs, total: total,
        walkable:!elevated&&!/highway|express|motorway|freeway|ramp/.test(cls)
      });
    }
    return out;
  }

  function buildRoadGrid(){
    let order = 0;
    for (const r of roadRects){
      if (r.elevated) continue;
      const pad = r.width / 2 + 2;
      let block = null;
      for (const s of r.segs){
        // 一段中心线只建一个索引对象。邻格共享访问标记和原始遍历顺序。
        const entry = {r, s, order: order++, seen: 0};
        if (!block || block.entries.length === 16){
          block = {x0:s.ax, z0:s.az, x1:s.ax, z1:s.az, entries:[]};
          roadBlocks.push(block);
        }
        block.entries.push(entry);
        block.x0 = Math.min(block.x0, s.ax, s.bx);
        block.z0 = Math.min(block.z0, s.az, s.bz);
        block.x1 = Math.max(block.x1, s.ax, s.bx);
        block.z1 = Math.max(block.z1, s.az, s.bz);
        const ax = Math.min(s.ax, s.bx) - pad, bx = Math.max(s.ax, s.bx) + pad;
        const az = Math.min(s.az, s.bz) - pad, bz = Math.max(s.az, s.bz) + pad;
        const cx0 = Math.floor(ax / ROAD_CELL), cx1 = Math.floor(bx / ROAD_CELL);
        const cz0 = Math.floor(az / ROAD_CELL), cz1 = Math.floor(bz / ROAD_CELL);
        for (let cz = cz0; cz <= cz1; cz++){
          for (let cx = cx0; cx <= cx1; cx++){
            const k = cx + ',' + cz;
            let arr = roadGrid.get(k);
            if (!arr){ arr = []; roadGrid.set(k, arr); }
            arr.push(entry);
          }
        }
      }
    }
  }

  function distSeg(px, pz, s, out){
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((px - s.ax) * dx + (pz - s.az) * dz) / l2 : 0;
    t = clamp(t, 0, 1);
    const x = s.ax + dx * t, z = s.az + dz * t;
    const ddx = px - x, ddz = pz - z;
    const q = out || {};
    q.d = Math.sqrt(ddx * ddx + ddz * ddz);
    q.x = x; q.z = z; q.t = t; q.s = s;
    return q;
  }

  // 网格已按半幅路宽再加 2 米扩边。判断占地时单格即可覆盖所有
  // 可能命中的所有路面。
  function onCarriage(px, pz, pad=.03){
    if(roads.carriageAt(px,pz))return true;
    const arr = roadGrid.get(Math.floor(px / ROAD_CELL) + ',' + Math.floor(pz / ROAD_CELL));
    if (!arr) return false;
    const q = {};
    for (const it of arr){
      if (distSeg(px, pz, it.s, q).d <= it.r.width / 2 + pad) return true;
    }
    return false;
  }
  function nearestRoadPoint(px, pz){
    // 同一候选点的朝向、边距和地面高度会重复查询。哈希只用于选槽，
    // 必须精确匹配原坐标，不能把弯道两侧的结果归并到同一格。
    const slot = (Math.floor(px * 8) + 131 * Math.floor(pz * 8)) & 2047;
    const cached=nearestCache[slot];
    if (cached && cached.x === px && cached.z === pz) return cached.value;
    const gx = Math.floor(px / ROAD_CELL), gz = Math.floor(pz / ROAD_CELL);
    const stamp = ++roadQuery, q = {};
    let best = null, d = Infinity, x, z;
    function scan(entries){
      if (!entries) return;
      for (const it of entries){
        if (it.seen === stamp) continue;
        it.seen = stamp;
        distSeg(px, pz, it.s, q);
        if (!best || q.d < d || (q.d === d && it.order < best.order)){
          best = it; d = q.d; x = q.x; z = q.z;
        }
      }
    }
    // 只在已证明未搜索区域更远时早停。每个线段的索引至少外扩了
    // 2 米，因此漏在网格外的线段到查询点的距离必大于下界。
    const edge = Math.min(px-gx*ROAD_CELL, (gx+1)*ROAD_CELL-px,
      pz-gz*ROAD_CELL, (gz+1)*ROAD_CELL-pz) + 2;
    scan(roadGrid.get(gx + ',' + gz));
    if (d >= edge){
      for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++){
        if (ox || oz) scan(roadGrid.get((gx+ox) + ',' + (gz+oz)));
      }
      // 公园、海岸或机坪中可能没有邻近道路。按原始折线的分段包围盒
      // 继续查找，不能把查不到的相邻格当作最近距离无穷大。
      if (d >= edge + ROAD_CELL) for (const b of roadBlocks){
        const limit = d + 1e-7;
        if (b.x0 > px+limit || b.x1 < px-limit || b.z0 > pz+limit || b.z1 < pz-limit) continue;
        scan(b.entries);
      }
    }
    if (!best) return null;
    const dx = x - px, dz = z - pz, road = best.r, seg = best.s;
    const value = {
      d, px:x, pz:z, dx, dz, d2: dx * dx + dz * dz, road, seg, axis:road.axis,
      tangent: {x:seg.tx, z:seg.tz}, normal: {x:seg.nx, z:seg.nz},
      clearance: d - road.width / 2
    };
    nearestCache[slot] = {x:px, z:pz, value};
    return value;
  }
  function baseYAt(cx, cz){
    // 灯座、道具本体、碰撞体共用实铺高度；规划图的门前净空也可能是平地。
    return city.walkHeightAt(cx,cz)??.013;
  }
  function faceRot(x, z){
    const n = nearestRoadPoint(x + 0.5, z + 0.5);
    if (!n || (Math.abs(n.dx) < 0.001 && Math.abs(n.dz) < 0.001)) return 0;
    return Math.atan2(n.dx, n.dz);
  }
  function armRot(x, z){
    const n = nearestRoadPoint(x + 0.5, z + 0.5);
    if (!n || (Math.abs(n.dx) < 0.001 && Math.abs(n.dz) < 0.001)) return 0;
    return Math.atan2(-n.dz, n.dx);
  }
  function alongRot(x, z){
    const n = nearestRoadPoint(x + 0.5, z + 0.5);
    if (!n) return randRot(x * 3 + z * 5);
    return Math.atan2(-n.tangent.z, n.tangent.x);
  }
  function randRot(seed){ return [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.floor(rng(seed, 2) * 4) % 4]; }

  function typeRot(type, x, z, seed){
    switch (type){
      case 'streetlamp': return armRot(x, z);
      case 'billboard': case 'neonSign': case 'phoneBooth': case 'vendingMachine':
      case 'busStop': case 'taxiStand': case 'wayfinding': case 'parkingMeter': case 'parcelLocker': case 'drawerUnit':
        return faceRot(x, z);
      case 'bench': case 'bikeRack': case 'pallet': case 'container':
      case 'railCar': case 'pipeRack': case 'parkFence':
        return alongRot(x, z);
      case 'constructionScaffold':
        return alongRot(x, z);
      default:
        return randRot(seed);
    }
  }
  function sampleRoadAt(road, s){
    if (!road || !road.segs.length) return null;
    s = clamp(s, 0, road.total);
    for (let i = 0; i < road.segs.length; i++){
      const seg = road.segs[i];
      if (s <= seg.s0 + seg.len + 0.0001){
        const t = clamp((s - seg.s0) / seg.len, 0, 1);
        return {
          x: seg.ax + (seg.bx - seg.ax) * t,
          z: seg.az + (seg.bz - seg.az) * t,
          tx: seg.tx, tz: seg.tz, nx: seg.nx, nz: seg.nz, seg: seg
        };
      }
    }
    return null;
  }

  function sidePoint(p, road, side, extra){
    const walk = road.walk != null ? road.walk : 0.8;
    const off = road.width / 2 + Math.max(0.35, walk + .32) + (extra || 0);
    return { x: p.x + p.nx * side * off, z: p.z + p.nz * side * off };
  }

  function faceRotAt(px, pz){
    const n = nearestRoadPoint(px, pz);
    if (!n || (Math.abs(n.dx) < 0.001 && Math.abs(n.dz) < 0.001)) return 0;
    return Math.atan2(n.dx, n.dz);
  }
  function alongRotAt(px, pz){
    const n = nearestRoadPoint(px, pz);
    if (!n) return 0;
    return Math.atan2(-n.tangent.z, n.tangent.x);
  }
  const roadRects=computeRoads();
  buildRoadGrid();
  return {alongRotAt, baseYAt, distSeg, faceRot, faceRotAt, nearestRoadPoint, onCarriage, randRot,
    roadRects, sampleRoadAt, sidePoint, typeRot};
}
