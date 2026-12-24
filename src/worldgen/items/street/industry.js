function streetIndustry(city,items,catalog,curbs,sites){
  const {COLS, ROWS, charAt, east, hash2, inNew, south}=catalog;
  const {alongRotAt, randRot}=curbs;
  const {tryPlace, tryPlaceCenter}=sites;
  function placeIndustrialSetPieces(){
    const c = city;
    let cranes = 0, silos = 0, rails = 0;
    for (let z = Math.floor(south(286)); z < ROWS - 3; z += 8){
      for (let x = 2; x < COLS - 9; x += 8){
        const d = c.districtAt(x + 4, z + 3);
        if (!d || d.kind !== 'industrial') continue;
        const h = hash2(x * 0.37 + 11.7, z * 0.71 + 5.1);
        if (h < 0.055 && cranes < 16){
          if (tryPlace('crane', x, z, 0, { allow: 'g' })){ cranes++; continue; }
        }
        if (h > 0.055 && h < 0.105 && silos < 14){
          if (tryPlace('siloPipe', x + 1, z, 0, { allow: 'g' })){ silos++; continue; }
        }
        if (h > 0.105 && h < 0.17 && rails < 14){
          if (tryPlace('railCar', x, z, 0, { allow: 'g', rail: true })){ rails++; continue; }
        }
      }
    }
    /* 滨水龙门吊 + 货运 */
    for (let z = 20; z < ROWS - 10; z += 46){
      const d = c.districtAt(east(430), z);
      if (!d || d.kind !== 'waterfront') continue;
      for (let k = 0; k < 3; k++){
        const x = Math.floor(east(408 + hash2(z, k) * 46));
        if (tryPlace('crane', x, z + k * 3, 0, { allow: 'c' })) break;
      }
    }
  }

  function placeWaterfrontBollards(){
    const c = city;
    /* 水边系缆桩：贴着水岸的 c/y 格 */
    for (let z = 1; z < ROWS - 1; z++){
      for (let x = 1; x < COLS - 1; x++){
        if (charAt(x, z) !== 'w2') continue;
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const dd of dirs){
          const tx = x + dd[0], tz = z + dd[1];
          if (!inNew(tx, tz)) continue;
          const ch = charAt(tx, tz);
          if (ch !== 'c' && ch !== 'y') continue;
          if (hash2(tx * 1.31, tz * 2.17) > 0.32) continue;
          tryPlace('bollard', tx, tz, randRot(tx * 3 + tz), { allow: 'cy' });
        }
      }
    }
    /* 码头货箱 / 油桶带 */
    let n = 0;
    for (let z = 16; z < ROWS - 8; z += 11){
      for (let x = Math.floor(east(398)); x < COLS - 7; x += 11){
        const d = c.districtAt(x + 3, z + 2);
        if (!d || d.kind !== 'waterfront') continue;
        const h = hash2(x * 0.53, z * 0.29 + 8.1);
        if (h < 0.12){
          if (tryPlace('container', x, z, 0, { allow: 'c' })) n++;
        } else if (h < 0.20){
          tryPlace('barrel', x, z, randRot(x + z), { allow: 'c' });
        }
        if (n > 14) break;
      }
    }
  }

  function placeScaffolds(){
    const c = city;
    let n = 0;
    for (const b of c.buildings){
      if (n >= 26) break;
      if (!b || b.airport || !['downtown','commercial','residential','civic'].includes(c.districtAt(b.x0,b.y0)?.kind)) continue;
      if (!b.floors || b.floors.length < 3) continue;
      if (hash2(b.x0 * 0.91 + 4.4, b.y0 * 1.17 + 2.2) > 0.24) continue;
      const sides = [];
      if (b.entrance && b.entrance.dir) sides.push(b.entrance.dir);
      for (const s of ['S', 'N', 'E', 'W']) if (sides.indexOf(s) < 0) sides.push(s);
      /* 入口所在边放最后；优先背面/侧面 */
      sides.reverse();
      for (const side of sides){
        let x0 = 0, z0 = 0, rot = 0;
        if (side === 'S'){ x0 = b.x0 + 1; z0 = b.y1 + 1; rot = 0; }
        else if (side === 'N'){ x0 = b.x0 + 1; z0 = b.y0 - 1; rot = 0; }
        else if (side === 'E'){ x0 = b.x1 + 1; z0 = b.y0 + 1; rot = Math.PI / 2; }
        else { x0 = b.x0 - 1; z0 = b.y0 + 1; rot = Math.PI / 2; }
        const span = (side === 'S' || side === 'N') ? (b.x1 - b.x0 - 2) : (b.y1 - b.y0 - 2);
        if (span < 4) continue;
        const off = Math.floor(hash2(x0 + n, z0 + 1.7) * (span - 3));
        const ax = (side === 'S' || side === 'N') ? x0 + off : x0;
        const az = (side === 'S' || side === 'N') ? z0 : z0 + off;
        if (tryPlace('constructionScaffold', ax, az, rot, { allow: 'yczgao' })){ n++; break; }
      }
    }
  }

  /* 工地整套：塔吊 + 围挡 + 材料堆 + 锥桶/警示牌。
     放在随机街具之前，保证大件有完整空地。 */
  function placeConstructionSet(){
    const c = city;
    for (const f of c.fillers){
      if (f.kind !== 'construction' || f.under) continue;
      const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
      tryPlaceCenter('crane', cx, cz, 0, { allow: 'ycga' });
      const hoard = [
        { x: f.x0 + 1.6, z: f.y0 + 0.6, rot: 0 },
        { x: f.x0 + 1.6, z: f.y1 + 0.6, rot: 0 },
        { x: f.x0 + 0.6, z: f.y0 + 1.6, rot: Math.PI / 2 }
      ];
      for (const p of hoard) tryPlaceCenter('hoarding', p.x, p.z, p.rot, { allow: 'ycga' });
      tryPlaceCenter('materialPile', f.x1 - 1.6, f.y0 + 1.3, randRot(f.seed), { allow: 'ycga' });
      tryPlaceCenter('warningSign', f.x0 + 0.6, f.y1 + 0.5, 0, { allow: 'ycga' });
      for (let k = 0; k < 4; k++){
        tryPlaceCenter('trafficCone', f.x0 + 1.2 + k * 2.2, f.y1 + 0.5, 0, { allow: 'ycga' });
      }
    }
  }

  /* 工地大件兜底：城市不一定抽到 construction filler，就沿已有脚手架 /
     卸货区 / 露天仓储补围挡与材料堆，并在工业 'g' 空地上补一台塔吊。 */
  function placeConstructionExtras(){
    const c = city;
    const has = t => items.some(it => it.type === t);
    const scaffolds = [];
    for (const it of items) if (it.type === 'constructionScaffold') scaffolds.push(it);
    let hp = 0, mp = 0;
    for (const s of scaffolds){
      for (const off of [[2.3, 0.2], [0.2, 2.0], [-2.0, 0.2], [0.2, -2.0]]){
        const x = s.x + off[0], z = s.z + off[1];
        if (hp < 5 && tryPlaceCenter('hoarding', x, z, alongRotAt(x, z), { allow: 'ycga' })) hp++;
        if (mp < 5 && tryPlaceCenter('materialPile', x + 0.8, z + 0.8, randRot(s.seed), { allow: 'ycga' })) mp++;
      }
      if (hp >= 5 && mp >= 5) break;
    }
    if (!has('hoarding') || !has('materialPile') || !has('crane')){
      for (const f of c.fillers){
        if (['loading', 'openstorage', 'containeryard', 'wastetransfer'].indexOf(f.kind) < 0) continue;
        const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
        if (!has('crane') && f.w >= 7 && f.h >= 5) tryPlaceCenter('crane', cx, cz, 0, { allow: 'ycga' });
        if (!has('hoarding')) tryPlaceCenter('hoarding', f.x0 + 1.6, f.y0 + 0.6, 0, { allow: 'ycga' });
        if (!has('materialPile')) tryPlaceCenter('materialPile', f.x1 - 1.6, cz, randRot(f.seed), { allow: 'ycga' });
        if (!has('pipeRack') && f.w >= 5 && f.h >= 2){
          tryPlaceCenter('pipeRack', cx, cz, 0, { allow: 'ycga' });
          tryPlaceCenter('pipeRack', cx, f.y0 + 1, 0, { allow: 'ycga' });
        }
        if (has('hoarding') && has('materialPile') && has('crane') && has('pipeRack')) return;
      }
    }
    if (!has('crane')){
      for (let z = 4; z < ROWS - 8 && !has('crane'); z += 9){
        for (let x = 4; x < COLS - 12 && !has('crane'); x += 9){
          const d = c.districtAt(x, z);
          if (!d || d.kind !== 'industrial') continue;
          const ch = charAt(x, z);
          if (ch !== 'g' && ch !== 'c' && ch !== 'a') continue;
          tryPlaceCenter('crane', x + 3.5, z + 1.5, 0, { allow: 'ycga' });
        }
      }
    }
    if (!has('pipeRack')){
      for (let z = 4; z < ROWS - 4 && !has('pipeRack'); z += 7){
        for (let x = 4; x < COLS - 7 && !has('pipeRack'); x += 7){
          const d = c.districtAt(x, z);
          if (!d || d.kind !== 'industrial') continue;
          const ch = charAt(x, z);
          if (ch !== 'g' && ch !== 'c' && ch !== 'a') continue;
          tryPlaceCenter('pipeRack', x + 2.5, z + 1, 0, { allow: 'ycga' });
        }
      }
    }
    /* 铁路侧线 / 堆场兜底：保证 railCar / siloPipe / pipeRack 至少各 1 件 */
    if (!has('railCar') || !has('siloPipe') || !has('pipeRack') || !has('crane')){
      const yards = ['railsiding', 'openstorage', 'containeryard', 'loading', 'wastetransfer'];
      for (const f of c.fillers){
        if (yards.indexOf(f.kind) < 0) continue;
        const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
        if (!has('railCar') && f.w >= 8 && f.h >= 2){
          tryPlaceCenter('railCar', cx, cz, 0, { allow: 'ycga', rail: true });
          tryPlaceCenter('railCar', cx, cz, Math.PI / 2, { allow: 'ycga', rail: true });
        }
        if (!has('siloPipe') && f.w >= 3 && f.h >= 3) tryPlaceCenter('siloPipe', cx, cz, 0, { allow: 'ycga' });
        if (!has('pipeRack') && f.w >= 5 && f.h >= 2){
          tryPlaceCenter('pipeRack', cx, cz, 0, { allow: 'ycga' });
          tryPlaceCenter('pipeRack', cx, cz, Math.PI / 2, { allow: 'ycga' });
        }
        if (!has('crane') && f.w >= 7 && f.h >= 5) tryPlaceCenter('crane', cx, cz, 0, { allow: 'ycga' });
        if (has('railCar') && has('siloPipe') && has('pipeRack') && has('crane')) break;
      }
    }
    /* 工业区任意 filler 兜底：只保 siloPipe 这类容易抽不到的窄高件 */
    if (!has('siloPipe')){
      for (const f of c.fillers){
        if (f.w < 3 || f.h < 3) continue;
        const cx = (f.x0 + f.x1 + 1) / 2, cz = (f.y0 + f.y1 + 1) / 2;
        const d = c.districtAt(cx, cz);
        if (!d || d.kind !== 'industrial') continue;
        tryPlaceCenter('siloPipe', cx, cz, 0, { allow: 'ycga', rail: true });
        if (!has('siloPipe')) tryPlaceCenter('siloPipe', f.x0 + 1.5, f.y0 + 1.5, 0, { allow: 'ycga', rail: true });
        if (!has('siloPipe')) tryPlaceCenter('siloPipe', f.x1 - 1.5, f.y1 - 1.5, 0, { allow: 'ycga', rail: true });
        if (has('siloPipe')) break;
      }
    }
  }
  return {placeConstructionExtras, placeConstructionSet, placeIndustrialSetPieces, placeScaffolds,
    placeWaterfrontBollards};
}
