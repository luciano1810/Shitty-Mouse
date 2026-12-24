// 只读快照。统计使用与街景相同的车流、岗位和室外人口。
function cityTrafficAudit(read,VERSION){
  const {normDistrict}=RoadFlow;
  const {laneOf}=LaneGraph;
  const {dist}=CityMath;
  const {MAX_CARS,PED_CAPACITY}=StreetCapacity;
  const PI = Math.PI;
  const NEAR_R = 100;       // 近处统计半径
  const CLOSE_R = 80;       // “近处”统计半径
  const IDENTITY_LABEL = {
    office: '上班族', tourist: '游客', worker: '工人', runner: '夜跑者',
    fisher: '渔民', child: '儿童+宠物', resident: '居民', shopper: '购物者'
  };
  function countDrawCalls(S){
    if (!S || !S.group || !S.group.visible) return 0;
    let n = 0;
    S.group.traverse(function(o){
      if (o.isMesh && o.visible && o.count !== 0) n++;
    });
    return n;
  }

  function stats(){
    const S=read();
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
      drawCalls: countDrawCalls(S),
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
      const nx = n.x / TILE, nz = n.y / TILE;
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
    const S=read();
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
        const nx = n.x / TILE, nz = n.y / TILE, ny = S.city.walkHeightAt(nx, nz) || 0;
        out.pedDists.push(+dist(nx, nz, pp.x, pp.z).toFixed(1));
        const rec = { id: n.id, x: +nx.toFixed(2), y: +ny.toFixed(2), z: +nz.toFixed(2), yaw: +(PI / 2 - (n.ang || 0)).toFixed(3), identity: n.kind, kind: S.sites.districtKindAt(nx, nz), open: !!n.post?.points, wait: +(n.restT || 0).toFixed(2), postType: n.post ? n.post.type : null, routine: n.routine?.id, pose: (n.seatMix || 0) > .5 ? 'sit' : 'stand', phone: n.activity === 'phoneCheck', pet: !!n.pet, crate: !n.dropped && n.look?.prop === 'crate', arrived: true, anchorId: n.anchorId || null };
        out.pedAll.push(rec);
        if (out.peds.length < 12) out.peds.push({ id: rec.id, x: rec.x, y: rec.y, z: rec.z, yaw: rec.yaw, identity: rec.identity, kind: rec.kind, open: rec.open, wait: rec.wait });
      }
      out.pedDists.sort(function(a, b){ return a - b; });
    }
    return out;
  }
  return {stats,debug};
}
