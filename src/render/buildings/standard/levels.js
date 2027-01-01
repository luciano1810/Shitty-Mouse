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
    if((b.lod===0)!==(lod===0)&&b.kind!=='parking')BreachTrim.shell(b.raw,lod===0,b.shell);
    // Near the player the solid hull would seal every real opening. Reuse
    // the detailed shell for the closest addresses, with distance hysteresis.
    const frameCast=lod===0&&!!b.frameWall&&b._dist<(b.frameCast?22:17);
    if(b.frameCast!==frameCast||b.lod!==lod&&(b.collapsing||b.group._cullCast||BuildingCuts.pierced(b.lod1)))
      state.shadowDirty=true;
    b.frameCast=frameCast;
    b.lod = lod;
  }

  function updateVisibility(camX, camZ, sweep=false, camY=0){
    const ranges=lodRanges(camY);
    const rampView=newBayRoads.roadView(camX,camY,camZ);
    const [lodNear,lodMid,chunkView]=rampView?[Math.min(28,ranges[0]),Math.min(96,ranges[1]),ranges[2]]:ranges;
    for (const c of state.chunks.values()){
      // 分块只管理单楼模型与近处投影。远景实例在分块之外，由最终镜头逐栋裁剪。
      const vis = !!c.falling || pointToChunk(c, camX, camZ) <= chunkView;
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
        // 快速移开相机时也注销近处窗景，重新进入区块再按距离选档。
        if(b.lod!==2&&!b.indoor)applyLOD(b,2);
        b.group.visible = false;
        b._dist = pointRectDist(camX, camZ, b.x0, b.z0, b.x1c, b.z1c);
        setFarMatrix(b,!b.indoor);
        continue;
      }
      b.group.visible = true;
      const d=Math.hypot(pointRectDist(camX,camZ,b.x0,b.z0,b.x1c,b.z1c),Math.max(0,camY-b.height-6));
      b._dist = d;
      let lod;
      // 玻璃背后的展厅、屋顶花园和两块馆牌是一体的。隔街或在高架上也不换成空壳。
      if(b.raw.planningHall&&(b.indoor||d<94)){
        if(!b.lod0Built)buildLOD0(b);
        applyLOD(b,0);
        setFarMatrix(b,false);
        continue;
      }
      if (b.indoor){
        lod = 0;
      } else if (b.collapsing || (sweep && d <= lodMid + 8)){
        // 正在倾倒的楼体始终保留独立变换。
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
      if(lod===0&&!b.indoor){
        // 同档预算内优先保留有实际破口的临街首层，不提高近景楼数上限。
        b._lod0Score=d-(b.lod===0?4:0)-(d<=19&&BreachTrim.groundOpen(b.raw)?9:0);
        lod0Cands.push(b);
        continue;
      }
      applyLOD(b,lod);
      setFarMatrix(b,b.lod===2);
    }
    // 先选楼再更新破口、入口与可见组。近身立面保留完整洞口，远处大楼受面数预算约束。
    const cap=rampView?Math.min(detailCap(),3):detailCap();
    let remaining=cap*54000;
    lod0Cands.sort((a,b)=>a._lod0Score-b._lod0Score);
    for(const [i,b] of lod0Cands.entries()){
      const detailed=i<cap&&(i===0||b._dist<=13||b.shellTriangles<=remaining);
      if(detailed)remaining-=b.shellTriangles;
      applyLOD(b,detailed?0:1);
      setFarMatrix(b,false);
    }
    state.opaque.length=0;
    for(const b of state.buildings){
      // 各档只登记当前确实存在的墙。远处街区之间也可相互遮挡。
      if(b._farActive){
        if(b.farCover&&camY<=14)state.opaque.push(b);
      }else if(b.group.visible&&(b.lod===1?b.opaqueTier:b.lod===0&&b.streetPanels)){
        state.opaque.push(b);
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
