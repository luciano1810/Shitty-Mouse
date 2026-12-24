function streetLots(city,items,catalog,curbs,sites){
  const {COLS, DENSITY, POOLS, ROWS, charAt, hash2, idx, inNew, propHeight, rng}=catalog;
  const {alongRotAt, faceRotAt, randRot, typeRot}=curbs;
  const {designedLots, entranceMask, occ, tryPlace, tryPlaceCenter}=sites;
  /* 按区加权的随机街具 */
  const poolCache = new Map();
  function poolFor(kind, ch){
    const key = kind + '|' + ch;
    if (poolCache.has(key)) return poolCache.get(key);
    const arr = (POOLS[kind] || []).filter(p => p.chars.indexOf(ch) >= 0);
    let total = 0;
    for (const p of arr) total += p.w;
    const out = { arr: arr, total: total };
    poolCache.set(key, out);
    return out;
  }
  function pickType(pool, r){
    let acc = 0;
    for (const p of pool.arr){
      acc += p.w;
      if (r <= acc) return p.t;
    }
    return pool.arr.length ? pool.arr[pool.arr.length - 1].t : null;
  }

  const FALLBACK = {
    downtown: ['trash', 'planter', 'bollard'],
    commercial: ['trash', 'planter', 'bollard'],
    residential: ['trash', 'planter', 'bench'],
    civic: ['trash', 'planter', 'bench'],
    industrial: ['barrel', 'pallet', 'bollard'],
    waterfront: ['bollard', 'barrel', 'trash']
  };

  function placeRandomFurniture(){
    const c = city;
    for (let z = 0; z < ROWS; z++){
      for (let x = 0; x < COLS; x++){
        if (!inNew(x, z)) continue;
        const ch = charAt(x, z);
        if (ch !== 'y' && ch !== 'c' && ch !== 'z' && ch !== 'g') continue;
        const i = idx(x, z);
        if (occ[i] || entranceMask[i] || c.isReserved(x,z)) continue;
        const d = c.districtAt(x, z);
        if (!d || d.kind === 'oldtown') continue;
        const dens = DENSITY[d.kind];
        if (!dens) continue;
        const p = dens[ch];
        if (!p) continue;
        if (hash2(x * 1.13 + 7.7, z * 0.71 + 3.9) > p) continue;
        const pool = poolFor(d.kind, ch);
        if (!pool.arr.length) continue;
        const type = pickType(pool, hash2(x * 3.1 + 0.7, z * 1.7 + 8.3) * pool.total);
        if (!type) continue;
        const rot = typeRot(type, x, z, x * 13 + z * 7);
        if (tryPlace(type, x, z, rot, { allow: ch })) continue;
        const fb = FALLBACK[d.kind];
        if (fb){
          const ft = fb[Math.floor(hash2(x * 2.3, z * 4.1) * fb.length) % fb.length];
          tryPlace(ft, x, z, randRot(x + z * 3), { allow: ch });
        }
      }
    }
  }

  /* =========================================================
     1.2.0 填充物配套 / 水岸 / 桥下
     ---------------------------------------------------------
     放置顺序：岸线 → 桥下 → 每块 filler 的配套 → 空地补位。
     所有落点仍走 tryPlaceCenter（不压 '='、不挡入口 3 格、不进建筑）。
     ========================================================= */

  const FILLER_KIT = {
    market:          ['stallTable', 'trash', 'stringLight', 'crate'],
    nightmarket:     ['stallTable', 'stringLight', 'trash', 'crate', 'stringLight'],
    tempmarket:      ['stallTable', 'crate', 'stringLight', 'trash'],
    fishmarket:      ['stallTable', 'crate', 'trash', 'fishingNet'],
    pocketpark:      ['bench', 'gardenLamp', 'trash', 'bikeRack'],
    setbackgarden:   ['gardenLamp', 'bench', 'trash', 'bikeRack'],
    communitygarden: ['bench', 'gardenLamp', 'trash', 'bikeRack'],
    allotment:       ['gardenLamp', 'bench', 'trash', 'bikeRack'],
    dogpark:         ['bench', 'gardenLamp', 'trash', 'bikeRack'],
    maze:            ['gardenLamp', 'bench', 'trash', 'bikeRack'],
    opencinema:      ['bench', 'gardenLamp', 'trash', 'bikeRack'],
    playground:      ['bench', 'drinkingFountain', 'trash'],
    basketball:      ['courtBench', 'waterBucket', 'ball'],
    tennis:          ['courtBench', 'waterBucket', 'ball'],
    skate:           ['courtBench', 'waterBucket', 'ball'],
    underskate:      ['courtBench', 'waterBucket', 'ball'],
    parking:         ['lotLamp', 'parkingMeter', 'trafficCone'],
    construction:    ['hoarding', 'trafficCone', 'warningSign', 'materialPile'],
    dock:            ['mooringBollard', 'crate', 'fishingNet', 'lifeRing'],
    boardwalk:       ['mooringBollard', 'crate', 'fishingNet', 'lifeRing'],
    pier:            ['mooringBollard', 'crate', 'fishingNet', 'lifeRing'],
    plaza:           ['cafeTable', 'planter', 'newspaperBox', 'trash'],
    cafe:            ['cafeTable', 'planter', 'newspaperBox', 'trash'],
    newsstands:      ['newspaperBox', 'trash', 'bench'],
    bikeshare:       ['bikeRack', 'trash', 'newspaperBox'],
    art:             ['bench', 'planter', 'trash', 'newspaperBox'],
    fountain:        ['bench', 'planter', 'trash', 'cafeTable'],
    pool:            ['bench', 'planter', 'trash', 'cafeTable'],
    steps:           ['bench', 'planter', 'trash', 'cafeTable'],
    courtyard:       ['bench', 'planter', 'trash', 'bikeRack'],
    loading:         ['pallet', 'crate', 'trafficCone', 'barrel'],
    openstorage:     ['crate', 'barrel', 'pallet', 'trafficCone'],
    containeryard:   ['crate', 'barrel', 'pallet', 'trafficCone'],
    railsiding:      ['crate', 'barrel', 'pallet', 'trafficCone'],
    compost:         ['crate', 'barrel', 'pallet', 'warningSign'],
    wastetransfer:   ['trash', 'crate', 'trafficCone', 'warningSign'],
    substation:      ['warningSign', 'trafficCone', 'crate', 'utilityCabinet'],
    walled:          ['bench', 'planter', 'trash', 'bikeRack'],
    busterminal:     ['bench', 'trash', 'wayfinding', 'lotLamp'],
    _default:        ['trash', 'bench', 'planter']
  };
  const UNDER_KIT = ['crashBarrier', 'graffitiBoard', 'cornerLamp', 'crate', 'trafficCone'];
  const fillerCellCache = new Map();
  function fillerCells(f){
    let list = fillerCellCache.get(f.id);
    if (list) return list;
    list = [];
    for (let z = f.y0; z <= f.y1; z++){
      for (let x = f.x0; x <= f.x1; x++){
        list.push({
          x: x + 0.5, z: z + 0.5,
          edge: (x === f.x0 || x === f.x1 || z === f.y0 || z === f.y1) ? 0 : 1,
          h: hash2(x * 1.37 + f.seed * 0.0001, z * 0.91 - f.seed * 0.0002)
        });
      }
    }
    list.sort((a, b) => a.edge - b.edge || a.h - b.h);
    fillerCellCache.set(f.id, list);
    return list;
  }

  function fillerRot(type, x, z, salt){
    if (type === 'hoarding' || type === 'crashBarrier' || type === 'graffitiBoard' ||
        type === 'fishingNet' || type === 'parkFence') return alongRotAt(x, z);
    if (type === 'bench' || type === 'courtBench' || type === 'stallTable' || type === 'lifeRing') return faceRotAt(x, z);
    return randRot(salt);
  }

  function placeFillerCompanions(){
    const c = city;
    const list = c.fillers;
    for (let i = 0; i < list.length; i++){
      const f = list[i];
      if(designedLots.has(f.kind)||STREET_SPACE.reservedLot(f))continue;
      const area = (f.w || 1) * (f.h || 1);
      const kit = f.under ? UNDER_KIT : (FILLER_KIT[f.kind] || FILLER_KIT._default);
      const shore = f.kind === 'dock' || f.kind === 'boardwalk' || f.kind === 'pier';
      let want = f.under ? 3 : (area <= 6 ? 1 : area <= 24 ? 2 : area <= 96 ? 3 : 4);
      if (!f.under && ['market', 'nightmarket', 'tempmarket', 'fishmarket', 'dock', 'boardwalk', 'playground'].indexOf(f.kind) >= 0) want += 2;
      const cells = fillerCells(f);
      if (!cells.length) continue;
      let placed = 0;
      const off = f.under ? 0 : Math.floor(rng(f.seed, 7) * kit.length);
      const base = Math.floor(rng(f.seed, 9) * cells.length);
      const stride = Math.max(1, Math.floor(cells.length / Math.max(1, want)));
      for (let k = 0; k < want; k++){
        const type = kit[(off + k) % kit.length];
        if (f.under && f.deckY != null && propHeight(type) > f.deckY - 1) continue;
        for (let t = 0; t < 10; t++){
          const p = cells[(base + k * stride + t * 3) % cells.length];
          if (tryPlaceCenter(type, p.x, p.z, fillerRot(type, p.x, p.z, f.seed + k), { allow: 'yczga', shore: shore })){
            placed++;
            break;
          }
        }
      }
    }
  }

  /* 岸线：沿每个 waterRects 的陆地边缘走，每 4–7 格放一件，循环
     防撞轮胎 / 系缆桩 / 货箱 / 渔具 / 救生圈；每 3 个锚点补一盏码头灯。 */
  function placeWaterEdgeSets(){
    const c = city;
    const cycle = ['tireBumper', 'mooringBollard', 'crate', 'fishingNet', 'lifeRing'];
    let seq = 0;
    for (const r of c.waterRects){
      const per = [];
      for (let x = r.x0; x <= r.x1; x++) per.push({ x: x, z: r.y0 - 1, ix: 0, iz: -1 });
      for (let z = r.y0; z <= r.y1; z++) per.push({ x: r.x1 + 1, z: z, ix: 1, iz: 0 });
      for (let x = r.x1; x >= r.x0; x--) per.push({ x: x, z: r.y1 + 1, ix: 0, iz: 1 });
      for (let z = r.y1; z >= r.y0; z--) per.push({ x: r.x0 - 1, z: z, ix: -1, iz: 0 });
      const land = per.filter(p => {
        if (!inNew(p.x, p.z)) return false;
        const ch = charAt(p.x, p.z);
        if (ch !== 'y' && ch !== 'c' && ch !== 'g' && ch !== 'a' && ch !== 'z') return false;
        return charAt(p.x - p.ix, p.z - p.iz) === 'w2';
      });
      if (!land.length) continue;
      const cx = (r.x0 + r.x1 + 1) / 2, cz = (r.y0 + r.y1 + 1) / 2;
      let s = 0;
      while (s < land.length){
        const cell = land[s];
        const type = cycle[seq % cycle.length];
        seq++;
        const rot = Math.atan2(cx - cell.x - 0.5, cz - cell.z - 0.5);
        let placed = false;
        const cands = [
          { x: cell.x + 0.5, z: cell.z + 0.5 },
          { x: cell.x + 0.5 + cell.ix * 0.9, z: cell.z + 0.5 + cell.iz * 0.9 },
          { x: cell.x + 0.5 + cell.ix * 1.8, z: cell.z + 0.5 + cell.iz * 1.8 },
          { x: cell.x + 0.5 - cell.ix * 0.6, z: cell.z + 0.5 - cell.iz * 0.6 }
        ];
        for (const p of cands){
          if (tryPlaceCenter(type, p.x, p.z, rot, { allow: 'ycga', shore: true })){ placed = true; break; }
        }
        if (placed && seq % 3 === 0){
          const lx = cell.x + 0.5 + cell.ix * 0.9, lz = cell.z + 0.5 + cell.iz * 0.9;
          tryPlaceCenter('dockLight', lx, lz, rot, { allow: 'ycga', shore: true });
        }
        s += 4 + Math.floor(hash2(r.x0 + s * 0.7, r.y0 - s * 1.3) * 4);
      }
    }
  }

  /* 高架桥下：沿 deck 中心线采样，在桥面投影内、靠桥墩一侧放
     防撞墩 + 涂鸦板 + 暗角灯；这些件净高都 < 2.3m，低于 deckY-1。 */
  function placeUnderDeckSets(){
    const c = city;
    let n = 0;
    for (const h of c.highways){
      if (h.kind !== 'deck' || !h.points || h.points.length < 12) continue;
      const pts = h.points;
      for (let i = 10; i < pts.length - 10 && n < 42; i += 16){
        const p = pts[i], q = pts[Math.min(i + 2, pts.length - 1)];
        let dx = q.x - p.x, dz = q.z - p.z;
        const L = Math.hypot(dx, dz) || 1;
        dx /= L; dz /= L;
        const nx = -dz, nz = dx, half = (p.w || 8) * 0.5;
        if ((p.y || 0) < 3.8) continue;
        const rot = Math.atan2(dx, dz);
        const offs = [-(half - 1.0), half - 1.0, -(half - 2.2), half - 2.2];
        for (const off of offs){
          if (Math.abs(off) > half - 0.4) continue;
          const px = p.x + nx * off, pz = p.z + nz * off;
          const tx = Math.floor(px), tz = Math.floor(pz);
          if (!inNew(tx, tz)) continue;
          const ch = charAt(tx, tz);
          if (ch !== 'c' && ch !== 'a' && ch !== 'y' && ch !== 'g' && ch !== 'z') continue;
          if (tryPlaceCenter('crashBarrier', px, pz, rot + Math.PI / 2, { allow: 'ycga' })){
            tryPlaceCenter('graffitiBoard', px + nx * 1.5, pz + nz * 1.5, rot, { allow: 'ycga' });
            tryPlaceCenter('cornerLamp', px - dx * 1.3, pz - dz * 1.3, rot, { allow: 'ycga' });
            n++;
            break;
          }
        }
      }
    }
  }

  const CLUSTER_THEMES = {
    pocket: [['tree', 0, 0], ['bench', 2, 0], ['planter', -2, 0], ['parkFence', 0, 2], ['trash', 2, 2]],
    plaza:  [['planter', -2, 0], ['bench', 2, 0], ['cafeTable', 0, 2], ['sculpture', 0, -2], ['wayfinding', 2, -2]],
    market: [['foodStall', 0, 0], ['cafeTable', 3, 0], ['planter', -2, 1], ['trash', 2, -2], ['neonSign', -2, -2]],
    garden: [['planter', -2, 0], ['planter', 2, 0], ['planter', 0, 2], ['tree', 0, 0], ['parkFence', 0, -2]],
    play:   [['playground', 0, 0], ['bench', 4, 0], ['planter', -2, 1], ['trash', 3, 2]],
    build:  [['trafficCone', -2, 1], ['pallet', 2, 1], ['barrel', -2, -1], ['utilityCabinet', 2, -1], ['drawerUnit', 0, 2]],
    park:   [['parkingMeter', -2, 0], ['parkingMeter', 2, 0], ['bollard', -2, 2], ['bollard', 2, 2], ['wayfinding', 0, -2]]
  };
  function themeFor(kind, r){
    if (kind === 'industrial') return r < 0.45 ? 'build' : (r < 0.72 ? 'park' : 'pocket');
    if (kind === 'waterfront') return r < 0.35 ? 'market' : (r < 0.62 ? 'park' : 'pocket');
    if (kind === 'residential') return r < 0.40 ? 'play' : (r < 0.70 ? 'garden' : 'pocket');
    if (kind === 'civic') return r < 0.45 ? 'plaza' : (r < 0.72 ? 'garden' : 'pocket');
    if (kind === 'commercial') return r < 0.42 ? 'market' : (r < 0.70 ? 'plaza' : 'pocket');
    return r < 0.42 ? 'plaza' : (r < 0.70 ? 'market' : 'pocket');
  }
  function clusterRot(type, px, pz, seed){
    if (type === 'bench' || type === 'bikeRack' || type === 'pallet' || type === 'parkFence') return alongRotAt(px, pz);
    if (type === 'vendingMachine' || type === 'neonSign' || type === 'wayfinding' || type === 'foodStall' || type === 'cafeTable' || type === 'parkingMeter' || type === 'taxiStand') return faceRotAt(px, pz);
    return randRot(seed);
  }
  function placeClusterAt(cx, cz, theme){
    const list = CLUSTER_THEMES[theme] || CLUSTER_THEMES.pocket;
    let placed = 0;
    for (let i = 0; i < list.length; i++){
      const t = list[i][0], px = cx + list[i][1], pz = cz + list[i][2];
      const rot = clusterRot(t, px, pz, cx * 13 + cz * 7 + i);
      const it = tryPlaceCenter(t, px, pz, rot, { allow: 'cozgay.' });
      if(it)placed++;
    }
    return placed;
  }
  function markNearMask(m, x, z, r){
    const x0 = Math.max(0, x - r), x1 = Math.min(COLS - 1, x + r);
    const z0 = Math.max(0, z - r), z1 = Math.min(ROWS - 1, z + r);
    for (let zz = z0; zz <= z1; zz++){
      const row = zz * COLS;
      for (let xx = x0; xx <= x1; xx++) m[row + xx] = 1;
    }
  }

  function fillVacancies(){
    const c = city;
    let added = 0;
    // 分摊补植和小集市名额，避免逐行扫描时在抵达两个岛之前就耗尽。
    const land=(c.districts).reduce((n,d)=>n+(d.kind==='oldtown'?0:d.area||0),0);
    const perDistrict=new Map();
    const nearMask = new Uint8Array(COLS * ROWS);
    for (const it of items) markNearMask(nearMask, Math.floor(it.x), Math.floor(it.z), 6);
    /* 1) 纯空地按 7 格网格补口袋公园/市集/施工/停车/花园 */
    for (let z = 4; z < ROWS - 4; z += 7){
      for (let x = 4; x < COLS - 4; x += 7){
        if (!inNew(x, z)) continue;
        const ch = charAt(x, z);
        if (ch !== 'c' && ch !== 'o' && ch !== '.') continue;
        if (nearMask[idx(x, z)]) continue;
        const d = c.districtAt(x, z);
        if (!d || d.kind === 'oldtown') continue;
        const count=perDistrict.get(d.id)||0;
        if(count>=Math.max(15,Math.floor(1000*d.area/land)))continue;
        const theme = themeFor(d.kind, hash2(x * 0.71 + 2.3, z * 0.43 + 9.1));
        const r = placeClusterAt(x + 0.5, z + 0.5, theme);
        if (r){
          added += r;
          perDistrict.set(d.id,count+r);
          markNearMask(nearMask, x, z, 6);
        }
        if (added > 1100) break;
      }
      if (added > 1100) break;
    }
  }
  return {fillVacancies, placeFillerCompanions, placeRandomFurniture, placeUnderDeckSets,
    placeWaterEdgeSets};
}
