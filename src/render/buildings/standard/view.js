function facadeSelection(state,detail,far,levels,lamps){
  const {buildLOD0}=detail;
  const {flushSkyline, setFarMatrix}=far;
  const {applyLOD, scheduleDetail, updateVisibility}=levels;
  const {updateLighting}=lamps;
  const {pointRectDist} = FacadeShape;
  function update(dt,camera,st){
    state.time+=dt;
    const sweepRange=st.wave?st.camera.far*1.4:0;
    const p=sweepRange?camera:st.player,camY=camera.y;
    const lv = Graphics.level;
    const moved = Math.abs(p.x - state.lastCamX) + Math.abs(p.z - state.lastCamZ) > 2.2 || Math.abs(camY - state.lastCamY) > 2.0;
    const dmgSerial = Tide.damageSerial || 0;
    if (state.detailDirty || moved || sweepRange !== state.sweepRange || dmgSerial !== state.lastDmgSerial || lv !== state.lastLevel ||
        (state.details.size > 0 && state.time - state.chunkT > 0.28)){
      state.detailDirty=false;
      state.lastCamX = p.x;
      state.lastCamZ = p.z;
      state.lastCamY = camY;
      state.lastLevel = lv;
      state.sweepRange = sweepRange;
      state.lastDmgSerial = dmgSerial;
      updateVisibility(p.x, p.z, sweepRange, camY);
    }
    scheduleDetail();
    updateLighting(dt);
  }
  function setIndoor(want){
    if(want===state.indoorId)return;
    const old=state.byId.get(state.indoorId);
    if(old){
      old.indoor=false;
      applyLOD(old,old.lod);
    }
    state.indoorId=want;
    state.shadowDirty=state.detailDirty=true;
    const b=state.byId.get(want);
    if(!b)return;
    b.indoor=true;
    if(!b.lod0Built)buildLOD0(b);
    b.chunk.group.visible=b.group.visible=true;
    applyLOD(b,0);
    setFarMatrix(b,false);
    flushSkyline();
  }
  function prewarm(x, z, r){
    let n = 0;
    const list = [];
    for (const b of state.buildings){
      const d = pointRectDist(x, z, b.x0, b.z0, b.x1c, b.z1c);
      if (d <= r && !b.lod0Built) list.push({ b, d });
    }
    list.sort((a, b) => a.d - b.d);
    for (const it of list){
      buildLOD0(it.b);
      n++;
    }
    state.details.clear();
    return n;
  }

  function buildingAt(id){
    return id == null ? null : state.byId.get(String(id)) || null;
  }
  return {buildingAt, prewarm, setIndoor, update};
}
