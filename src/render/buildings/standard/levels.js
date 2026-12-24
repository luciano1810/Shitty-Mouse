function facadeLevels(state,options,detail,far){
  const {CHUNK, detailCap, lodRanges}=options;
  const {buildLOD0}=detail;
  const {flushSkyline, setFarMatrix}=far;
  const {pointRectDist} = FacadeShape;
  function pointToChunk(c, x, z){
    const x0 = c.gx * CHUNK, z0 = c.gz * CHUNK;
    return pointRectDist(x, z, x0, z0, x0 + CHUNK, z0 + CHUNK);
  }
  function applyLOD(b, lod){
    if (lod === 0 && !b.lod0Built){
      lod = 1;
      state.details.request(b);
    }
    if (lod === 0){
      b.lod0.visible = true;
      b.shell.visible = !b.indoor;
      b.roof.visible = true;
      b.lod1.visible = false;
    } else if (lod === 1){
      if (b.lod0) b.lod0.visible = false;
      b.lod1.visible = true;
    } else {
      if (b.lod0) b.lod0.visible = false;
      b.lod1.visible = false;
    }
    b.lod = lod;
  }

  function updateVisibility(camX, camZ, sweepRange=0, camY=0){
    const [lodNear, lodMid, chunkView] = lodRanges(camY);
    for (const c of state.chunks.values()){
      const vis = pointToChunk(c, camX, camZ) <= (sweepRange || chunkView);
      c.visible = vis;
      c.group.visible = vis;
    }
    state.near=lodNear;
    const lod0Cands = [];
    for (const b of state.buildings){
      if ((b.ruined && !b.collapsing) || b.replaced){
        b.group.visible = false;
        setFarMatrix(b,false);
        continue;
      }
      if (!b.chunk.visible){
        b.group.visible = false;
        const farD = pointRectDist(camX, camZ, b.x0, b.z0, b.x1c, b.z1c);
        b._dist = farD;
        const showSkyline = !b.indoor && farD <= Math.max(435, sweepRange);
        setFarMatrix(b,showSkyline);
        continue;
      }
      b.group.visible = true;
      const d = pointRectDist(camX, camZ, b.x0, b.z0, b.x1c, b.z1c);
      b._dist = d;
      let lod;
      if (b.indoor){
        lod = 0;
      } else if (sweepRange || b.collapsing){
        // 远景共用的方盒不会跟随每栋楼的变换，保留有立面且可倾倒的楼体。
        if (!b.lod0Built && d <= lodNear + 8) state.details.request(b);
        lod = b.lod0Built && d < lodNear ? 0 : 1;
      } else if (!b.lod0Built){
        lod = d <= lodMid ? 1 : 2;
        if (d <= lodNear + 8) state.details.request(b);
      } else {
        lod = b.lod;
        if (lod === 0){
          if (d > lodNear + 7) lod = d <= lodMid + 8 ? 1 : 2;
        } else if (lod === 1){
          if (d <= lodNear - 4) lod = 0;
          else if (d > lodMid + 8) lod = 2;
        } else {
          if (d <= lodMid - 8) lod = d <= lodNear - 4 ? 0 : 1;
        }
      }
      const wasLod0 = b.lod === 0;
      applyLOD(b, lod);
      if (b.lod === 0 && !b.indoor){
        b._lod0Score = b._dist - (wasLod0 ? 4 : 0);
        lod0Cands.push(b);
      }
      setFarMatrix(b,b.lod===2);
    }
    /* LOD0 预算：超出上限时把最远的降回 LOD1（室内建筑始终保留完整外壳） */
    const cap=detailCap();
    if (lod0Cands.length > cap){
      lod0Cands.sort(function(a, b){ return (a._lod0Score) - (b._lod0Score); });
      for (let i = cap; i < lod0Cands.length; i++){
        const b = lod0Cands[i];
        applyLOD(b, 1);
      }
    }
    flushSkyline();
    state.chunkT = state.time;
  }

  function scheduleDetail(){
    const b=state.details.next(state.near);
    if(!b)return;
    buildLOD0(b);
    // 站在屋檐下不移动时，也要重新选择刚完成的近景。
    if(b._dist<=state.near)state.detailDirty=true;
  }
  return {applyLOD, scheduleDetail, updateVisibility};
}
