function streetJunctions(city,catalog,curbs,sites){
  const {hash2, inNew}=catalog;
  const {distSeg, faceRotAt, nearestRoadPoint, roadRects}=curbs;
  const {tryPlaceCenter}=sites;
  const intersections=[];
  /* ---------------- 结构化的街道 / 工业布置 ---------------- */
  function segHit(a, b){
    const rX = a.bx - a.ax, rZ = a.bz - a.az;
    const sX = b.bx - b.ax, sZ = b.bz - b.az;
    const den = rX * sZ - rZ * sX;
    if (Math.abs(den) < 1e-7) return null;
    const t = ((b.ax - a.ax) * sZ - (b.az - a.az) * sX) / den;
    const u = ((b.ax - a.ax) * rZ - (b.az - a.az) * rX) / den;
    // A crossing may also be a control point on both streets. Intersections
    // are deduplicated by location below, including shared segment ends.
    if (t < -1e-7 || t > 1+1e-7 || u < -1e-7 || u > 1+1e-7) return null;
    return { x: a.ax + rX * t, z: a.az + rZ * t };
  }

  function computeIntersections(){
    const seen = new Map(), projection = {};
    function add(x, z, idA, idB){
      if (!inNew(x, z)) return;
      const k = Math.round(x / 5) + ':' + Math.round(z / 5);
      let j = seen.get(k);
      if (!j){
        j = { x: x, z: z, cx: x, cz: z, roads: [], half: 0 };
        seen.set(k, j);
        intersections.push(j);
      }
      if (j.roads.indexOf(idA) < 0) j.roads.push(idA);
      if (j.roads.indexOf(idB) < 0) j.roads.push(idB);
    }
    for (let i = 0; i < roadRects.length; i++){
      const a = roadRects[i];
      if (a.elevated) continue;
      for (let j = i + 1; j < roadRects.length; j++){
        const b = roadRects[j];
        if (b.elevated) continue;
        // 除中心线交点外还要保留两端按路宽吸附的丁字路口。
        const reach = (a.width + b.width) / 2 + .8;
        const pad = reach + 1e-7;
        if (a.x1 + pad < b.x0 || b.x1 + pad < a.x0 ||
            a.y1 + pad < b.y0 || b.y1 + pad < a.y0) continue;
        for (const sa of a.segs){
          // 长路的包围盒可能覆盖整个街区，中心线只需检查经过另一条路的段。
          if (Math.max(sa.ax,sa.bx) < b.x0 || Math.min(sa.ax,sa.bx) > b.x1 ||
              Math.max(sa.az,sa.bz) < b.y0 || Math.min(sa.az,sa.bz) > b.y1) continue;
          for (const sb of b.segs){
            const hit = segHit(sa, sb);
            if (hit) add(hit.x, hit.z, a.id, b.id);
          }
        }
        /* T 形 / 端点接入 / 曲线汇入：端点落在另一条路的宽度带内 */
        for (const ep of [a.pts[0], a.pts[a.pts.length - 1]]){
          for (const sb of b.segs){
            const q = distSeg(ep.x, ep.z, sb, projection);
            if (q.d <= reach) add(q.x, q.z, a.id, b.id);
          }
        }
        for (const ep of [b.pts[0], b.pts[b.pts.length - 1]]){
          for (const sa of a.segs){
            const q = distSeg(ep.x, ep.z, sa, projection);
            if (q.d <= reach) add(q.x, q.z, a.id, b.id);
          }
        }
      }
    }
    for (const j of intersections){
      let half = 1.5;
      for (const r of roadRects){
        if (j.roads.indexOf(r.id) >= 0) half = Math.max(half, r.width / 2);
      }
      j.half = half;
      j.x = j.cx; j.z = j.cz;
    }
  }

  function nearIntersection(x, z, r){
    const rr = r == null ? 2.2 : r;
    for (let i = 0; i < intersections.length; i++){
      const it = intersections[i];
      const dx = x - it.x, dz = z - it.z;
      if (dx * dx + dz * dz <= rr * rr) return true;
    }
    return false;
  }

  function placeIntersectionFurniture(){
    const c = city;
    for (let i = 0; i < intersections.length; i++){
      const it = intersections[i];
      const d = c.districtAt(it.x, it.z);
      if (!d || d.kind === 'oldtown') continue;
      const gate = hash2(it.x * 0.73 + i * 2.1, it.z * 0.41 + 3.3);
      const limit = (d.kind === 'downtown' || d.kind === 'commercial') ? 0.78 : 0.52;
      if (gate > limit) continue;
      const nr = nearestRoadPoint(it.x, it.z);
      if (!nr) continue;
      const baseAng = Math.atan2(nr.tangent.z, nr.tangent.x);
      const nearA = it.half + 1.75;
      const nearB = it.half + 2.75;
      let placed = null, placedAng = 0;
      for (const R of [nearA, nearB]){
        for (const k of [0, 1, 2, 3]){
          const ang = baseAng + Math.PI * 0.25 + k * Math.PI * 0.5;
          const px = it.x + Math.cos(ang) * R;
          const pz = it.z + Math.sin(ang) * R;
          if (!inNew(Math.floor(px), Math.floor(pz))) continue;
          const rot = Math.atan2(-(it.z - pz), it.x - px);
          const light=tryPlaceCenter('trafficlight',px,pz,rot,{allow:'yczgao'});
          if(light){
            light.junction={x:it.x,z:it.z};
            placed = { x: px, z: pz }; placedAng = ang; break;
          }
        }
        if (placed) break;
      }
      if (!placed) continue;
      const oppAng = placedAng + Math.PI;
      const ox = it.x + Math.cos(oppAng) * (it.half + 2.2);
      const oz = it.z + Math.sin(oppAng) * (it.half + 2.2);
      const rot2 = Math.atan2(it.x - ox, it.z - oz);
      tryPlaceCenter('crosswalkSign', ox, oz, rot2, { allow: 'yczgao' });
    }
  }

  function placeCrosswalkSigns(){
    const c = city;
    for (let i = 0; i < intersections.length; i++){
      const it = intersections[i];
      const d = c.districtAt(it.x, it.z);
      if (!d || d.kind === 'oldtown') continue;
      if (hash2(it.x * 0.91 + i * 1.3, it.z * 0.57 + 7.1) > 0.78) continue;
      const nr = nearestRoadPoint(it.x, it.z);
      if (!nr) continue;
      const baseAng = Math.atan2(nr.tangent.z, nr.tangent.x);
      let done = false;
      for (const R of [it.half + 1.55, it.half + 2.35]){
        for (let k = 0; k < 4; k++){
          const ang = baseAng + Math.PI * 0.25 + k * Math.PI * 0.5;
          const px = it.x + Math.cos(ang) * R;
          const pz = it.z + Math.sin(ang) * R;
          if (tryPlaceCenter('crosswalkSign', px, pz, faceRotAt(px, pz), { allow: 'yczgao' })){ done = true; break; }
        }
        if (done) break;
      }
    }
  }
  return {computeIntersections, nearIntersection, placeCrosswalkSigns, placeIntersectionFurniture};
}
