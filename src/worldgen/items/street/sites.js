function streetFixtureSites(city,roads,below,items,catalog,curbs){
  const {CHUNK_LIMITS, COLS, DEFS, INTERACTIVE, PALETTES, ROWS, charAt, chunkLimits, districtPalettes,
    hash2, idx, inDockFixtureBand, inMarketApron, inNew, limitKey, propHeight, rng}=catalog;
  const {baseYAt, nearestRoadPoint, onCarriage}=curbs;
  const occ=new Uint8Array(COLS*ROWS),entranceMask=new Uint8Array(COLS*ROWS);
  function buildEntranceMask(){
    for(const entry of city._entranceList){
      const ex=Math.floor(entry.x),ez=Math.floor(entry.y);
      for (let dz = -3; dz <= 3; dz++){
        for (let dx = -3; dx <= 3; dx++){
          const x=ex+dx,z=ez+dz;
          if (x < 0 || z < 0 || x >= COLS || z >= ROWS) continue;
          entranceMask[idx(x, z)] = 1;
        }
      }
    }
    // 骑楼同一条檐廊串联几间店面。连续留出三米，背墙和山墙保留一米，
    // 让转角商铺的橱窗、立柱和雨篷都在街具净空内。
    for(const b of city.allBuildings){
      if(b.district!=='commercial')continue;
      const dir=b.entrance?.dir;
      const x0=Math.max(0,b.x0-(dir==='W'?3:1)),x1=Math.min(COLS-1,b.x1+(dir==='E'?3:1));
      const z0=Math.max(0,b.y0-(dir==='N'?3:1)),z1=Math.min(ROWS-1,b.y1+(dir==='S'?3:1));
      for(let z=z0;z<=z1;z++)entranceMask.fill(1,idx(x0,z),idx(x1,z)+1);
    }
    // 公共步道到市集边线之间没有建筑入口，仍须为客流保留三米通道。
    for(const f of city.fillers){
      if(f.district!=='commercial'||!f.marketEntry)continue;
      const [x,z]=f.marketEntry.map(Math.floor);
      const u=clamp(x,f.x0,f.x1),v=clamp(z,f.y0,f.y1);
      const dx=Math.sign(x-u),dz=Math.sign(z-v);
      for(let j=1;j<=Math.max(Math.abs(x-u),Math.abs(z-v));j++){
        for(let i=-1;i<=1;i++){
          const a=u+j*dx+i*dz,b=v+j*dz-i*dx;
          if(inNew(a,b))entranceMask[idx(a,b)]=1;
        }
      }
    }
    // 楼梯井、底层折返平台和电梯轿厢跟随实际朝向。即使靠岸的小件
    // 可以借用栈桥铺面，也不可放进这些入口和独立楼梯的净空。
    for(const st of city.stations){
      const sx=Math.floor(st.shaft.x),sz=Math.floor(st.shaft.z);
      for(let z=Math.max(0,sz-12);z<=Math.min(ROWS-1,sz+12);z++){
        for(let x=Math.max(0,sx-12);x<=Math.min(COLS-1,sx+12);x++){
          const p=city.entryLocal(st,x+.5,z+.5);
          if(p.a>-2.66&&p.a<5.69&&p.b>-2.49&&p.b<3.99 ||
             // 侧翼图板前保留读图位置，木座前留出横向通路。
             p.a>-2.53&&p.a<3.74&&p.b>=3.99&&p.b<9.36)entranceMask[idx(x,z)]=1;
        }
      }
    }
  }

  /* 任意角度的占地检查；返回被占格索引数组，失败返回 null */
  function areaFreeRot(cx, cz, fw, fd, rot, allow, opts){
    if (fw < 0.2 || fd < 0.2) return null;
    const shore = !!(opts && opts.shore);
    const rail = !!(opts && opts.rail);
    const cos = Math.cos(rot || 0), sin = Math.sin(rot || 0);
    // 分离轴检查每个被旋转矩形覆盖的米格。只比较格心会漏掉斜牌架、
    // 亭棚和长椅的两端，甚至在灯柱恰落在两格之间时漏掉整个物件。
    const hx = (Math.abs(cos) * fw + Math.abs(sin) * fd) / 2 - .005;
    const hz = (Math.abs(sin) * fw + Math.abs(cos) * fd) / 2 - .005;
    const halfCell=.495*(Math.abs(cos)+Math.abs(sin));
    const tx0 = Math.floor(cx - hx), tx1 = Math.floor(cx + hx);
    const tz0 = Math.floor(cz - hz), tz1 = Math.floor(cz + hz);
    const cells = [];
    const c = city;
    for (let tz = tz0; tz <= tz1; tz++){
      for (let tx = tx0; tx <= tx1; tx++){
        const px = tx + 0.5, pz = tz + 0.5;
        const dx = px - cx, dz = pz - cz;
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        if (Math.abs(lx) >= fw / 2 + halfCell || Math.abs(lz) >= fd / 2 + halfCell) continue;
        if (!inNew(tx, tz)) return null;
        if (inMarketApron(tx, tz) || STREET_SPACE.clearway(tx,tz)) return null;
        const i = idx(tx, tz);
        const ch = charAt(tx, tz);
        const relax = (shore && ch === 'y') || (rail && ch === 'g');
        if (c.isReserved(tx,tz))return null;
        if (occ[i] || entranceMask[i]) return null;
        if((c.railMarginAt(tx,tz)||c.railBedAt(tx,tz))&&c.districtAt(tx,tz)?.id==='commercial')return null;
        if (!ch || allow.indexOf(ch) < 0) return null;
        if (c.buildingAt(tx, tz)) return null;
        if (onCarriage(px,pz,relax ? .03 : .38)) return null;
        cells.push(i);
      }
    }
    const cch0 = charAt(Math.floor(cx), Math.floor(cz));
    const relaxC = (shore && cch0 === 'y') || (rail && cch0 === 'g');
    if (onCarriage(cx, cz)) return null;
    const nrc = nearestRoadPoint(cx, cz);
    if (nrc && nrc.clearance < 0.34 && !relaxC) return null;
    const ccx = Math.floor(cx), ccz = Math.floor(cz);
    if (ccx < 0 || ccz < 0 || ccx >= COLS || ccz >= ROWS) return null;
    if (inMarketApron(ccx, ccz)) return null;
    if (entranceMask[idx(ccx, ccz)]) return null;
    const cch = charAt(ccx, ccz);
    if (!cch || allow.indexOf(cch) < 0) return null;
    return cells.length ? cells : null;
  }

  // 每件街具除实体占地外，需留一段能转身、看路的净空。用同一索引
  // 约束最后的空地补放过程，避免刚刚清开的路口再次被填满。
  const streetSpace=new Map();
  const streetStride=Math.ceil(COLS/8)+5;
  function reserveSpace(x,z,type,r){
    const key=Math.floor(z/8)*streetStride+Math.floor(x/8);
    if(!streetSpace.has(key))streetSpace.set(key,[]);
    streetSpace.get(key).push({x,z,type,r});
  }
  for(const [,x,z,,height] of BUS_PLAN.stops)if(!height)reserveSpace(x,z,'busPole',.6);
  const designedLots=new Set();
  const freightEquipment=new Set(['railCar','crane','container','siloPipe','pipeRack']);
  const margins={streetlamp:2.75,trafficlight:1.55,crosswalkSign:1.52,busStop:2.6,bench:1.53,
    trash:1.02,hydrant:1.1,tree:1.79,planter:1.23,bikeRack:1.46,newspaperBox:1.12,phoneBooth:1.56,
    vendingMachine:1.29,billboard:3.1,neonSign:2,foodStall:1.65,cafeTable:1.43,parkingMeter:1.45,
    wayfinding:1.6,taxiStand:2.3,parcelLocker:1.34,drawerUnit:1.12};
  const repeats={streetlamp:14,billboard:31,neonSign:15,busStop:32,taxiStand:31,wayfinding:22,
    parcelLocker:15,foodStall:14,vendingMachine:14,playground:23,sculpture:22,tree:4.6,
    bench:5.7,newspaperBox:13,phoneBooth:19,bikeRack:10,parkFence:6.8,hydrant:11};
  function streetRoom(cx,cz,type,r){
    const bx=Math.floor(cx/8),bz=Math.floor(cz/8);
    const interval=repeats[type]||0;
    const reach=Math.max(1,Math.ceil(Math.max(interval,r+4.44)/8));
    for(let v=bz-reach;v<=bz+reach;v++)for(let u=bx-reach;u<=bx+reach;u++){
      const batch=streetSpace.get(v*streetStride+u);
      if(!batch)continue;
      for(const q of batch){
        const rad=type===q.type?Math.max(interval,r+q.r):r+q.r;
        if((q.x-cx)**2+(q.z-cz)**2<rad*rad)return false;
      }
    }
    return true;
  }
  // 在现有的桥面、匝道及轨道空间索引上检查净空。边缘细杆用悬臂的
  // 长度，树木用树冠宽度，宽大图板采用实际外框而非两根立柱之间的距离。
  function overhead(x,z,y,h,r){
    if(roads.overheadBlocked(x,z,y,h,r))return true;
    return !!below(x,z,y+h+1);
  }
  function raisedPartBlocked(x,z,r){
    for(let a=0;a<8;a++){
      const px=x+r*Math.cos(a*Math.PI/4),pz=z+r*Math.sin(a*Math.PI/4);
      if(city.buildingAt(px,pz)||STREET_SPACE.clearway(px,pz)||charAt(Math.floor(px),Math.floor(pz))==='V')return true;
    }
    return false;
  }
  function tryPlaceCenter(type, cx, cz, rot, opts){
    const def = DEFS[type];
    if (!def) return null;
    rot = rot || 0;
    const allow = (opts && opts.allow) || 'yczg';
    if ((type === 'mooringBollard' || type === 'dockLight') &&
        inDockFixtureBand(Math.floor(cx), Math.floor(cz))) return null;
    const c = city,space=margins[type]||(.44+.5*Math.max(def.fw,def.fd));
    if(STREET_SPACE.clearway(cx,cz)||designedLots.has(c.fillAt(cx,cz)?.kind))return null;
    if(entranceMask[idx(Math.floor(cx),Math.floor(cz))])return null;
    if(!streetRoom(cx,cz,type,space))return null;
    const cells = areaFreeRot(cx, cz, def.fw, def.fd, rot, allow, opts);
    if (!cells) return null;
    if(type!=='trafficlight' && type!=='crosswalkSign'){
      const at=nearestRoadPoint(cx,cz);
      if(at){
        const nx=at.dx/(at.d||1),nz=at.dz/(at.d||1),cos=Math.cos(rot),sin=Math.sin(rot);
        const reach=(Math.abs(nx*cos-nz*sin)*def.fw+Math.abs(nx*sin+nz*cos)*def.fd)*.5;
        const foot=(type==='streetlamp'||type==='bollard'||type==='parkingMeter') ? .78 : 1.18;
        if(at.clearance<foot+reach)return null;
      }
    }
    if(c.worksite.contains(cx,cz,1.35)||c.worksite.access(cx,cz))return null;
    const district = c.districtAt(cx, cz);
    if (!district || district.kind === 'oldtown') return null;
    // 帆影是客运码头，东埠港和南港才安排大型货运设备。
    if(district.id==='sail-quay'&&freightEquipment.has(type))return null;
    const gy=baseYAt(cx,cz);
    const radius=type==='streetlamp'?1.37:type==='trafficlight'?2.58:
      type==='tree'?1.99:Math.hypot(def.fw,def.fd)*.5;
    if(overhead(cx,cz,gy,propHeight(type),radius))return null;
    if((type==='tree'||type==='streetlamp') && raisedPartBlocked(cx,cz,radius))return null;
    /* 桥下净空：fillers[].under 的地块，道具净高必须 < deckY-1。
       检查全部占地格，避免长条道具从低净空地跨进另一块桥下。 */
    for (const ci of cells){
      const ux = ci % COLS, uz = Math.floor(ci / COLS);
      const uf = c.fillAt(ux, uz);
      if (uf && designedLots.has(uf.kind)) return null;
      if (uf && uf.under && uf.deckY != null && propHeight(type) > uf.deckY - 1) return null;
    }
    if (CHUNK_LIMITS[type]){
      const lk = limitKey(type, cx, cz);
      if ((chunkLimits.get(lk) || 0) >= CHUNK_LIMITS[type]) return null;
    }
    const seed = Math.floor(hash2(cx * 1.37 + cz * 9.13, cx * 7.11 - cz * 3.17) * 1e6) + 1;
    const it = {
      type: type, x: cx, z: cz, gy,
      rot: rot, kind: district.kind, district: district.id,
      seed: seed, variant: Math.floor(rng(seed, 1) * 6),
      fw: def.fw, fd: def.fd, cells
    };
    it.pal = districtPalettes.get(it.district) || PALETTES[it.kind] || PALETTES.downtown;
    if(INTERACTIVE[type]){
      it.anchor=anchorFor(it,INTERACTIVE[type]);
      if(!it.anchor)return null;
    }
    for(const cell of cells)occ[cell]=1;
    if(it.anchor)occ[idx(Math.floor(it.anchor.x),Math.floor(it.anchor.z))]=1;
    if (CHUNK_LIMITS[type]){
      const lk = limitKey(type, cx, cz);
      chunkLimits.set(lk, (chunkLimits.get(lk) || 0) + 1);
    }
    reserveSpace(cx,cz,type,space);
    items.push(it);
    return it;
  }

  /* 兼容旧的“左上角格”调用：统一转成格中心 */
  function tryPlace(type, x, z, rot, opts){
    return tryPlaceCenter(type, x + 0.5, z + 0.5, rot, opts);
  }
  function anchorBlockedAt(ax, az){
    const tx = Math.floor(ax), tz = Math.floor(az);
    if (!inNew(tx, tz) || (city.isReserved(tx,tz))) return true;
    if(occ[idx(tx,tz)]||entranceMask[idx(tx,tz)]||STREET_SPACE.clearway(ax,az)||
       inMarketApron(ax,az)||designedLots.has(city.fillAt(tx,tz)?.kind))return true;
    const ch = charAt(tx, tz);
    if (!ch || !'yczgao.'.includes(ch)) return true;
    const c = city;
    if (c.buildingAt(tx, tz)) return true;
    if (onCarriage(ax,az,.30))return true;
    return false;
  }

  function anchorFor(it, cfg){
    const def = DEFS[it.type] || { fw: 1, fd: 1 };
    const reach = cfg.anchor || Math.max(0.8, Math.max(def.fw, def.fd) * 0.55 + 0.35);
    const dirs = [];
    const nr = nearestRoadPoint(it.x, it.z);
    if (nr){
      const l = Math.hypot(nr.dx, nr.dz);
      if (l > 1e-4) dirs.push([nr.dx / l, nr.dz / l]);
    }
    const fx = Math.sin(it.rot || 0), fz = Math.cos(it.rot || 0);
    dirs.unshift([fx,fz]);
    dirs.push([-fx, -fz], [fz, -fx], [-fz, fx]);
    const seen = new Set();
    for (const d of dirs){
      const k = Math.round(d[0] * 100) + ',' + Math.round(d[1] * 100);
      if (seen.has(k)) continue;
      seen.add(k);
      const proj=Math.abs(d[0]*fx+d[1]*fz)*def.fd+Math.abs(d[0]*fz-d[1]*fx)*def.fw;
      const gap=Math.max(reach,.5*proj+.34);
      for (const extra of [0, 0.55]){
        const ax = it.x + d[0] * (gap + extra);
        const az = it.z + d[1] * (gap + extra);
        if (!anchorBlockedAt(ax, az)) return { x: ax, z: az };
      }
    }
    return null;
  }
  function occupiedCell(x,z){
    if(!inNew(x,z))return true;
    const i=idx(x,z);
    return !!(occ[i]||entranceMask[i]||onCarriage(x+.5,z+.5,.23));
  }
  return {anchorFor, buildEntranceMask, designedLots, entranceMask, occ, occupiedCell, streetRoom,
    tryPlace, tryPlaceCenter};
}
