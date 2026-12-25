// 保持绘制顺序。物理、计费和命中来自模拟，各个效果池只更新自身生命周期。
const FX3=(()=>{
  const frame={
    scene:null,camera:null,ready:false,time:0,floorY:0,simFloor:0,
    flashAmt:0,quality:1,fpsEma:60,torchLight:null,blastLight:null
  };
  const kit=particleKit(frame);
  const fire=fireEffects(frame,kit);
  const hits=hitEffects(frame,kit);
  const beams=beamEffects(frame,kit);
  const labels=textEffects(frame,kit);
  let qualityCap=1,fpsAcc=0,fpsN=0,badT=0,goodT=0;
  /* =========================================================
     屏幕闪白（爆炸）
     ========================================================= */
  let flashPlate = null;
  function buildFlash(){
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd7a8, transparent: true, opacity: 0,
      depthTest: false, depthWrite: false, fog: false
    });
    flashPlate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    flashPlate.position.set(0, 0, -0.5);
    flashPlate.renderOrder = 999;
    frame.camera.add(flashPlate);
    if (frame.camera.parent !== frame.scene) frame.scene.add(frame.camera);
  }

  function updateFlash(dt){
    frame.flashAmt = Math.max(frame.flashAmt, G.flash);
    frame.flashAmt = Math.max(0, frame.flashAmt - dt * 2.2);
    if (!flashPlate) return;
    const fov = frame.camera.fov * Math.PI / 180;
    const h = 2 * Math.tan(fov / 2) * 0.5;
    flashPlate.scale.set(h * frame.camera.aspect * 1.02, h * 1.02, 1);
    flashPlate.material.opacity = clamp(frame.flashAmt * 0.38, 0, 0.5);
    flashPlate.visible = frame.flashAmt > 0.005;
  }
  function init(sc, cam){
    if (frame.ready) return api;
    frame.scene = sc; frame.camera = cam;
    fire.buildFire();
    hits.buildHits();
    beams.buildBeams();
    hits.buildRings();
    labels.buildTexts();
    buildFlash();
    fire.buildChaosFx();
    frame.ready = true;
    return api;
  }
  function flash(amount){
    frame.flashAmt = Math.max(frame.flashAmt, clamp(amount || 0, 0, 1));
  }
  function setQuality(q){
    frame.quality = qualityCap = clamp(q || 1, 0.5, 1);
  }

  function update(dt, state){
    if (!frame.ready || !frame.camera) return;
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    frame.time += dt;

    // 城市各层都使用模拟层 0，世界高度随电梯和楼梯单独变化。
    frame.simFloor = state.floor === 1 ? 1 : 0;
    frame.floorY = state.roomY ?? (frame.simFloor ? FLOOR1_Y : 0);
    fire.updateFires(state);
    beams.updateBeams(state);
    fire.updateSimParts(state, dt);
    hits.updateHits(dt);
    hits.updateRings(state, dt);
    fire.updateChaos(dt, state);
    labels.updateTexts(state, dt);
    updateFlash(dt);
    kit.project();
    /* ---------- 自动降级 ---------- */
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 0.5){
      const fps = fpsN / fpsAcc;
      frame.fpsEma += (fps - frame.fpsEma) * 0.35;
      fpsAcc = 0; fpsN = 0;
      if (frame.fpsEma < 30){
        badT += 0.5; goodT = 0;
        if (badT >= 1.5 && frame.quality > 0.61){ frame.quality = frame.quality > 0.85 ? 0.78 : 0.61; badT = 0; }
      } else if (frame.fpsEma > 52){
        goodT += 0.5; badT = 0;
        if (goodT >= 8 && frame.quality < qualityCap){ frame.quality = Math.min(qualityCap, frame.quality + 0.15); goodT = 0; }
      } else {
        badT = Math.max(0, badT - 0.25);
        goodT = 0;
      }
    }
  }

  function resetStats(){
    hits.resetStats();
    fire.resetStats();
  }
  function reset(){
    frame.flashAmt=0;
    if(flashPlate)flashPlate.visible=false;
    kit.reset();
    fire.reset();
    hits.reset();
    labels.reset();
    beams.reset();
  }
  function stats(){
    const hit=hits.stats();
    return {...fire.stats(),...beams.stats(),...labels.stats(),hit,rings:hit.rings.n,
      caps:{...fire.caps,...hits.caps},quality:api.quality,fps:Math.round(frame.fpsEma)};
  }
  const api={
    init,update,reset,flash,stats,resetStats,setQuality,
    get quality(){return +frame.quality.toFixed(2);},
    camera:()=>frame.camera,ready:()=>frame.ready,
    hit:hits.hit,hitSpec:hits.hitSpec,hitDebug:hits.hitDebug,ring:hits.ring,text:labels.text,
    burst:fire.burst,spray:fire.spray,blast:fire.blast,extinguished:fire.extinguished,chaosStats:fire.chaosStatsNow
  };
  return api;
})();
