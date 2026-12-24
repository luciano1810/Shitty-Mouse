function streetAvenues(city,catalog,curbs,sites,junctions){
  const {CHUNK, COLS, ROWS, charAt, districtStreet, hash2, idx}=catalog;
  const {faceRot, nearestRoadPoint, randRot, roadRects, sampleRoadAt, sidePoint}=curbs;
  const {designedLots, entranceMask, occ, tryPlace, tryPlaceCenter}=sites;
  const {nearIntersection}=junctions;
  function placeLampposts(){
    const c = city;
    const density = { downtown: 0.96, commercial: 0.92, residential: 0.66, civic: 0.82, industrial: 0.62, waterfront: 0.84 };
    for (let ri = 0; ri < roadRects.length; ri++){
      const r = roadRects[ri];
      if (!r.walkable || r.total < 24) continue;
      const step = r.width>=5?29:34;
      const off = 7 + hash2(ri * 1.7, 3.3) * 8;
      for (const side of [-1, 1]){
        for (let s = off+(side>0?step*.5:0); s < r.total - 5; s += step){
          const p = sampleRoadAt(r, s);
          if (!p) continue;
          const d0 = c.districtAt(p.x, p.z);
          if (!d0 || d0.kind === 'oldtown') continue;
          if (hash2(p.x * 0.71 + ri, p.z * 1.13 + side * 3.7) > (density[d0.kind] || 0.7)) continue;
          for (const extra of [0.0, 0.8, 1.5]){
            const q = sidePoint(p, r, side, extra);
            if (nearIntersection(q.x, q.z, 4.75)) continue;
            const d = c.districtAt(q.x, q.z);
            if (!d || d.kind === 'oldtown') continue;
            const rot = Math.atan2(-(p.z - q.z), p.x - q.x);
            if (tryPlaceCenter('streetlamp', q.x, q.z, rot, { allow: 'yczgao' })) break;
          }
        }
      }
    }
  }

  function placeStreetTrees(){
    const c = city;
    for (let ri = 0; ri < roadRects.length; ri++){
      const r = roadRects[ri];
      if (!r.walkable || r.total < 30) continue;
      const side = ri % 2 === 0 ? -1 : 1;
      const step = 30;
      const off = 15 + hash2(ri, 7.1) * 8;
      for (let s = off; s < r.total - 4; s += step){
        const p = sampleRoadAt(r, s);
        if (!p) continue;
        const d0 = c.districtAt(p.x, p.z);
        if (!d0 || ['residential', 'civic', 'waterfront'].indexOf(d0.kind) < 0) continue;
        if (hash2(p.x * 2.3, p.z * 1.9) > 0.82) continue;
        for (const extra of [0.9, 1.7, 2.5]){
          const q = sidePoint(p, r, side, extra);
          if (nearIntersection(q.x, q.z, 2.2)) continue;
          const rot = randRot(p.x * 5 + p.z * 3 + ri);
          if (tryPlaceCenter('tree', q.x, q.z, rot, { allow: 'yczao' })) break;
        }
      }
    }
  }

  function placeBusStops(){
    const c = city;
    for (let ri = 0; ri < roadRects.length; ri++){
      const r = roadRects[ri];
      if (!r.walkable || !r.major || r.total < 70) continue;
      for (const frac of [0.28, 0.68]){
        const s = r.total * frac + hash2(ri, frac * 100) * 8 - 4;
        const p = sampleRoadAt(r, s);
        if (!p) continue;
        const d0 = c.districtAt(p.x, p.z);
        if (!d0 || d0.kind === 'oldtown' || d0.kind === 'industrial') continue;
        const side = (ri + Math.floor(frac * 10)) % 2 === 0 ? -1 : 1;
        for (const extra of [0.55, 1.3, 2.1]){
          const q = sidePoint(p, r, side, extra);
          const rot = Math.atan2(p.x-q.x,p.z-q.z);
          if (tryPlaceCenter('busStop', q.x, q.z, rot, { allow: 'cyzao' })) break;
        }
      }
    }
  }

  /* 沿折线两侧补街具：长椅/花坛/垃圾桶/停车表/导览/霓虹等 */
  const STREET_POOL = {
    downtown: [['planter', 3], ['bench', 2], ['trash', 2], ['bollard', 2], ['bikeRack', 1.4], ['newspaperBox', 1], ['vendingMachine', 1], ['neonSign', 1.6], ['parkingMeter', 1.5], ['wayfinding', 1], ['phoneBooth', 0.35], ['parcelLocker', 1.2], ['trafficCone', 0.3]],
    commercial: [['planter', 2], ['bench', 2], ['trash', 2.2], ['bollard', 1], ['bikeRack', 1.5], ['newspaperBox', 1.4], ['vendingMachine', 1.2], ['neonSign', 2], ['parkingMeter', 1.4], ['wayfinding', 1], ['phoneBooth', 0.4], ['parcelLocker', 1.5], ['trafficCone', 0.4]],
    residential: [['tree', 3], ['planter', 2.2], ['bench', 1.5], ['trash', 1.4], ['hydrant', 0.8], ['bikeRack', 1], ['parkingMeter', 1], ['wayfinding', 0.6], ['parcelLocker', 1.0], ['trafficCone', 0.2]],
    civic: [['tree', 3], ['planter', 1.6], ['bench', 2], ['trash', 1.2], ['bollard', 1], ['bikeRack', 1], ['wayfinding', 1]],
    industrial: [['bollard', 1.6], ['trash', 0.8], ['hydrant', 0.6], ['wayfinding', 0.8], ['parkingMeter', 0.7], ['barrel', 0.7], ['trafficCone', 1.4], ['utilityCabinet', 0.9], ['drawerUnit', 0.7]],
    waterfront: [['bollard', 2.4], ['bench', 1.4], ['trash', 1.2], ['planter', 1.2], ['wayfinding', 1], ['neonSign', 0.8], ['barrel', 0.7], ['pallet', 0.5], ['trafficCone', 0.8], ['utilityCabinet', 0.8], ['drawerUnit', 0.6]]
  };
  function streetType(d, r01){
    const local=districtStreet[d.id];
    if(local && r01<.56)return local[Math.floor(local.length*r01/.56)];
    if(local)r01=(r01-.56)/.44;
    const arr = STREET_POOL[d.kind];
    if (!arr) return null;
    let total = 0;
    for (const a of arr) total += a[1];
    const target = clamp(r01, 0, 0.9999) * total;
    let acc = 0;
    for (const a of arr){ acc += a[1]; if (target <= acc) return a[0]; }
    return arr[arr.length - 1][0];
  }

  function placeStructuredStreetFurniture(){
    const c = city;
    for (let ri = 0; ri < roadRects.length; ri++){
      const r = roadRects[ri];
      if (!r.walkable || r.total < 36) continue;
      const step = r.major?24:28;
      const off = 9 + hash2(ri * 2.7, 11.1) * 9;
      for (const side of [-1, 1]){
        for (let s = off+(side>0?step*.5:0); s < r.total - 5; s += step){
          const p = sampleRoadAt(r, s);
          if (!p) continue;
          const d0 = c.districtAt(p.x, p.z);
          if (!d0 || d0.kind === 'oldtown') continue;
          const gate = hash2(p.x * 1.31 + ri * 2.3, p.z * 0.77 + side * 5.1);
          if (gate > 0.62) continue;
          const type = streetType(d0,hash2(p.x*2.7,p.z*3.1+side*1.97));
          if (!type) continue;
          for (const extra of [0.35, 1.05, 1.8]){
            const q = sidePoint(p, r, side, extra);
            if (nearIntersection(q.x, q.z, 2.3)) continue;
            const rot = Math.atan2(p.x-q.x,p.z-q.z);
            const allow = type === 'tree' ? 'ycz' : (type === 'barrel' || type === 'pallet') ? 'cg' : 'yczg';
            if (tryPlaceCenter(type, q.x, q.z, rot, { allow: allow })) break;
          }
        }
      }
    }
  }

  // 地面站口斜前方优先布置本区导览。等候点必须正对一条可上客的
  // 地面道路；按到站口的距离择优，不能沿旧地图的一个矩形集中投放。
  function placeTaxiStands(){
    const c=city;
    for(const hub of c.stations){
      if(hub.id===c.site.terminal.station)continue;
      let placed=false;
      for(const a of [6.7,9.3,12.4]){
        for(const b of [-7.2,8.4,-9.5,11.6]){
          const q=c.entryPoint(hub,a,b);
          const angle=Math.atan2(hub.entrance.x+.5-q.x,hub.entrance.y+.5-q.z);
          if(tryPlaceCenter('wayfinding',q.x,q.z,angle,{allow:'cyz'})){placed=true;break;}
        }
        if(placed)break;
      }
    }
    const ranked=new Map();
    for(const r of roadRects){
      if(!r.walkable||r.total<43||r.width<3)continue;
      for(let s=14;s<r.total-10;s+=21){
        const p=sampleRoadAt(r,s);
        if(!p||nearIntersection(p.x,p.z,r.width*.5+4))continue;
        const d=c.districtAt(p.x,p.z);
        if(!d||!['downtown','commercial','waterfront'].includes(d.kind))continue;
        let score=r.major?0:22,distance=Infinity;
        for(const hub of c.stations)
          distance=Math.min(distance,Math.hypot(hub.entrance.x+.5-p.x,hub.entrance.y+.5-p.z));
        score+=distance;
        if(!ranked.has(d.id))ranked.set(d.id,[]);
        ranked.get(d.id).push({p,r,score});
      }
    }
    for(const [id,points] of ranked){
      points.sort((a,b)=>a.score-b.score);
      let remaining=id==='downtown'||id==='commercial'?2:1;
      for(const {p,r} of points){
        for(const side of [-1,1]){
          const q=sidePoint(p,r,side,1.04);
          if(c.districtAt(q.x,q.z)?.id!==id)continue;
          if(tryPlaceCenter('taxiStand',q.x,q.z,Math.atan2(p.x-q.x,p.z-q.z),{allow:'cy'})){
            remaining--;break;
          }
        }
        if(!remaining)break;
      }
    }
  }

  function placePlaygrounds(){
    const c = city;
    let n = 0;
    const limit=new Map();
    for(let z=4;z<ROWS-6 && n<26;z+=10){
      for (let x = 4; x < COLS - 6 && n < 26; x += 10){
        const d = c.districtAt(x + 1, z + 1);
        if (!d || (d.kind !== 'residential' && d.kind !== 'civic')) continue;
        if (charAt(x + 1, z + 1) !== 'z') continue;
        if (hash2(x * 0.77 + 3.1, z * 0.31 + 9.7) > 0.18) continue;
        const count=limit.get(d.id)||0;
        if(count<4 && tryPlace('playground',x,z,0,{allow:'z'})){
          n++;limit.set(d.id,count+1);
        }
      }
    }
  }

  function placeParkFences(){
    let perChunk = new Map();
    for (let z = 1; z < ROWS - 2; z++){
      for (let x = 1; x < COLS - 2; x++){
        if (charAt(x, z) !== 'z') continue;
        const northEdge = charAt(x, z - 1) !== 'z' && charAt(x, z - 1) !== null;
        const westEdge = charAt(x - 1, z) !== 'z' && charAt(x - 1, z) !== null;
        if (!northEdge && !westEdge) continue;
        if (hash2(x * 0.53 + 8.1, z * 0.91) > 0.20) continue;
        const key = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
        const cnt = perChunk.get(key) || 0;
        if (cnt >= 2) continue;
        const rot = northEdge ? 0 : Math.PI / 2;
        if (tryPlace('parkFence', x, z, rot, { allow: 'z' })){
          perChunk.set(key, cnt + 1);
        }
      }
    }
  }

  function placeBillboards(){
    const c = city;
    let n = 0;
    const limit=new Map();
    for (let z = 3; z < ROWS - 4 && n < 42; z += 9){
      for (let x = 2; x < COLS - 4 && n < 42; x += 9){
        const d = c.districtAt(x + 1, z + 1);
        if (!d || ['downtown', 'commercial', 'waterfront'].indexOf(d.kind) < 0) continue;
        if (hash2(x * 0.93 + 2.7, z * 0.37 + 4.1) > 0.10) continue;
        const count=limit.get(d.id)||0;
        if(count>=(d.kind==='waterfront'?3:7))continue;
        const nr=nearestRoadPoint(x+.5,z+.5);
        if(!nr||nr.clearance>9||nearIntersection(x,z,9))continue;
        if(tryPlace('billboard',x,z,faceRot(x,z),{allow:'cg'})){
          n++;limit.set(d.id,count+1);
        }
      }
    }
  }

  function placeCivicSculptures(){
    const c=city;
    for(const d of c.districts){
      if(d.kind!=='civic')continue;
      let remaining=3;
      for(let z=d.y0+3;z<d.y1-1&&remaining;z+=11)
        for(let x=d.x0+3;x<d.x1-1&&remaining;x+=11){
          if(c.districtAt(x,z)?.id!==d.id||charAt(x,z)!=='z'||hash2(x*.41,z*.83)>.29)continue;
          if(tryPlace('sculpture',x,z,0,{allow:'z'}))remaining--;
        }
    }
  }

  function placeInteractivePlazas(){
    const c=city;
    // 商业街、码头优先食品车，社区优先快递柜，工业区保留饮料机。
    // 以分区边界收集候选点，按固定种子取样，避免配额全部落在北边几条街。
    const quotas={residential:[0,4,2],commercial:[3,3,3],downtown:[2,2,3],
      waterfront:[2,1,3],civic:[1,0,3],industrial:[0,1,2]};
    const types=['foodStall','parcelLocker','vendingMachine'];
    for(const d of c.districts){
      if(!quotas[d.kind])continue;
      const qty=quotas[d.kind].slice(),points=[];
      if(d.id==='cape-village')qty[0]=1;
      for(let z=d.y0+2;z<=d.y1;z+=6)for(let x=d.x0+2;x<=d.x1;x+=6){
        const ch=charAt(x,z);
        if(!ch||!'czyg'.includes(ch)||c.districtAt(x,z)?.id!==d.id||occ[idx(x,z)]||
           entranceMask[idx(x,z)]||c.isReserved(x,z)||designedLots.has(c.fillAt(x,z)?.kind))continue;
        points.push({x,z,order:hash2(x*1.13+9.1,z*.81+4.7)});
      }
      points.sort((a,b)=>a.order-b.order);
      for(const {x,z} of points){
        if(!qty.some(Boolean))break;
        const offset=Math.floor(hash2(x*2.1,z*3.3)*3);
        for(let k=0;k<3;k++){
          const i=(offset+k)%3;
          if(!qty[i])continue;
          const allow=i===0?'cz':d.kind==='industrial'?'cgy':'czy';
          if(tryPlace(types[i],x,z,faceRot(x,z),{allow})){qty[i]--;break;}
        }
      }
    }
  }
  return {placeBillboards, placeBusStops, placeCivicSculptures, placeInteractivePlazas, placeLampposts,
    placeParkFences, placePlaygrounds, placeStreetTrees, placeStructuredStreetFurniture,
    placeTaxiStands};
}
