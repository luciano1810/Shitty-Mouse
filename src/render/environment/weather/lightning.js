// 世界雷柱与画面内的分叉、地面预警和闪光都使用模拟层发来的落点。
function lightningLayers(frame){
  const MAX_BOLT_SEG = 420;
  const MAX_BOLT_VIS = 4;
  let warningOn = false;
  const MAX_SBOLT_SEG = 120;
  /* ---------- 预警 / 补光 ---------- */
  let warnRing = null, warnMat = null;
  let warnDisc = null, warnDiscMat = null;
  let warnLight = null;
  let flashPlate = null, flashMat = null;
  let world,screen,activeBolts=0,activeScreenBolts=0,lastId=0;
  // 两组折线保留不同的坐标系和闪动节奏，分配、寿命与提交共用同一个池。
  function boltLayer(cap,limit,order,opacity){
    const geo=new THREE.BufferGeometry();
    const pos=new THREE.BufferAttribute(new Float32Array(cap*6),3);
    const col=new THREE.BufferAttribute(new Float32Array(cap*6),3);
    geo.setAttribute('position',pos.setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color',col.setUsage(THREE.DynamicDrawUsage));
    const material=new THREE.LineBasicMaterial({
      vertexColors:true,transparent:true,opacity,depthTest:false,depthWrite:false,
      blending:THREE.AdditiveBlending,fog:false
    });
    const mesh=new THREE.LineSegments(geo,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=order;
    frame.scene.add(mesh);
    const live=[],pool=[];
    function begin(life){
      const item=live.length===limit?live.shift():pool.pop()||{
        segs:new Float32Array(cap*6),cols:new Float32Array(cap*6)
      };
      item.n=0;item.life=life;
      live.push(item);
      return item;
    }
    function reset(){
      while(live.length)pool.push(live.pop());
      geo.setDrawRange(0,0);
      mesh.visible=false;
    }
    function update(dt,alpha){
      for(let i=live.length-1;i>=0;i--){
        live[i].life-=dt;
        if(live[i].life<=0)pool.push(live.splice(i,1)[0]);
      }
      let n=0;
      for(const b of live){
        const count=Math.min(b.n,cap-n);
        pos.array.set(b.segs.subarray(0,count*6),n*6);
        col.array.set(b.cols.subarray(0,count*6),n*6);
        n+=count;
        if(n===cap)break;
      }
      geo.setDrawRange(0,n*2);
      mesh.visible=n>0;
      if(n){
        pos.needsUpdate=col.needsUpdate=true;
        material.opacity=alpha;
      }
      return n;
    }
    reset();
    return {mesh,begin,reset,update};
  }
  function buildWarning(){
    warnMat = new THREE.MeshBasicMaterial({
      color: 0xffd9a0, transparent: true, opacity: 0.7,
      depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    warnRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 28), warnMat);
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.renderOrder = 25;
    warnRing.visible = false;
    frame.scene.add(warnRing);

    warnDiscMat = new THREE.MeshBasicMaterial({
      map: frame.textures.texDot, color: 0xffc878, transparent: true, opacity: 0.28,
      depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    warnDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), warnDiscMat);
    warnDisc.rotation.x = -Math.PI / 2;
    warnDisc.renderOrder = 24;
    warnDisc.visible = false;
    frame.scene.add(warnDisc);

    warnLight = new THREE.PointLight(0xffcf88, 0, 4.8, 2);
    warnLight.userData.downBeam=1.33;
    frame.scene.add(warnLight);
  }

  function buildFlash(){
    flashMat = new THREE.MeshBasicMaterial({
      color: 0xdfeaff, transparent: true, opacity: 0,
      depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    flashPlate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flashMat);
    flashPlate.renderOrder = 999;
    flashPlate.visible = false;
    flashPlate.frustumCulled = false;
    frame.scene.add(flashPlate);
  }

  function build(){
    world=boltLayer(MAX_BOLT_SEG,MAX_BOLT_VIS,30,.95);
    screen=boltLayer(MAX_SBOLT_SEG,3,1002,.98);
    buildWarning();
    buildFlash();
  }
  function reset(){
    lastId=activeBolts=activeScreenBolts=frame.flashAmt=0;
    world.reset();
    screen.reset();
    warningOn=warnRing.visible=warnDisc.visible=flashPlate.visible=false;
    warnLight.intensity=0;
  }
  function pushSeg(state,x1,y1,z1,x2,y2,z2,c){
    const {segs:posArr,cols:colArr}=state;
    if(state.n*6>=posArr.length)return;
    const j = state.n * 6;
    posArr[j] = x1; posArr[j+1] = y1; posArr[j+2] = z1;
    posArr[j+3] = x2; posArr[j+4] = y2; posArr[j+5] = z2;
    colArr[j] = c; colArr[j+1] = c * 1.05; colArr[j+2] = c * 1.15;
    colArr[j+3] = c * 0.9; colArr[j+4] = c; colArr[j+5] = c * 1.1;
    state.n++;
  }

  function buildBolt(b){
    const rng=CityMath.lcg(b.seed||b.x*2654435761||1);
    const x0=w3x(b.x),z0=w3z(b.y);
    const baseY=b.floor===1?FLOOR1_Y+.02:.035;
    const topY = 23 + rng() * 5;
    const state=world.begin(.42);

    let x = x0 + (rng() - 0.5) * 4.2;
    let y = topY;
    let z = z0 + (rng() - 0.5) * 4.2;
    const steps = 13 + ((rng() * 5) | 0);
    let zig = rng() < 0.5 ? -1 : 1;

    for (let i = 0; i < steps; i++){
      const t = (i + 1) / steps;
      zig = -zig;
      const jitter = zig * (0.75 + rng() * 1.9) * (1 - t * 0.62);
      const nx = x0 + jitter + (rng() - 0.5) * 0.5;
      const nz = z0 + (rng() - 0.5) * (1.8 * (1 - t) + 0.22);
      const ny = topY + (baseY - topY) * t;
      pushSeg(state, x, y, z, nx, ny, nz, 1.0);
      /* 多叠两条微偏移，绕过 WebGL 固定 1px 线宽，远看像一道有厚度的雷柱 */
      pushSeg(state, x + 0.09, y, z + 0.09, nx + 0.09, ny, nz + 0.09, 0.62);
      pushSeg(state, x - 0.09, y, z - 0.09, nx - 0.09, ny, nz - 0.09, 0.62);

      /* 分叉：主折线中段分出 2–4 段短枝 */
      if ((i === 3 || i === 6 || i === 9) && rng() < 0.8){
        let bx = nx, by = ny, bz = nz;
        const dir = rng() * Math.PI * 2;
        const bn = 3 + ((rng() * 3) | 0);
        for (let k = 0; k < bn; k++){
          const px = bx, py = by, pz = bz;
          bx += Math.cos(dir) * (0.55 + rng() * 1.1);
          bz += Math.sin(dir) * (0.55 + rng() * 1.1);
          by -= (by - baseY) * (0.18 + rng() * 0.12) + rng() * 0.35;
          if (by < baseY + 0.2) by = baseY + 0.2;
          pushSeg(state, px, py, pz, bx, by, bz, 0.72);
        }
      }

      x = nx; y = ny; z = nz;
    }
    /* 收尾：保证主雷柱落到地面 */
    pushSeg(state, x, y, z, x0, baseY, z0, 0.85);
  }
  function buildScreenBolt(b){
    const rng=CityMath.lcg(((b.seed||1)^0x9e3779b9)||1);
    const state=screen.begin(.38);

    let x = (rng() - 0.5) * 0.42;
    let y = 0.72;
    const steps = 8 + ((rng() * 4) | 0);
    let zig = rng() < 0.5 ? -1 : 1;
    for (let i = 0; i < steps; i++){
      zig = -zig;
      const t = (i + 1) / steps;
      const nx = x + zig * (0.035 + rng() * 0.06);
      const ny = 0.72 - t * 1.02;
      pushSeg(state, x, y, 0, nx, ny, 0, 1.0);
      pushSeg(state, x + 0.006, y, 0, nx + 0.006, ny, 0, 0.62);
      if ((i === 2 || i === 4) && rng() < 0.9){
        let bx = nx, by = ny;
        const dir = rng() < 0.5 ? -1 : 1;
        const bn = 3 + ((rng() * 3) | 0);
        for (let k = 0; k < bn; k++){
          const px = bx, py = by;
          bx += dir * (0.02 + rng() * 0.045);
          by -= 0.035 + rng() * 0.05;
          pushSeg(state, px, py, 0, bx, by, 0, 0.55);
        }
      }
      x = nx; y = ny;
    }
  }
  /* =========================================================
     预警 / 全屏补光
     ========================================================= */
  function updateWarning(st){
    const w = st.warning;
    warningOn = !!w && !frame.indoor;
    if (!warningOn){
      warnRing.visible = false;
      warnDisc.visible = false;
      warnLight.intensity = 0;
      return;
    }

    const p=1-CityMath.clamp01(w.t/w.total);
    const x=w3x(w.x),z=w3z(w.y);
    const y = (w.floor === 1 ? FLOOR1_Y : 0)+.035;

    warnRing.visible = true;
    warnRing.position.set(x, y, z);
    const rs = 0.85 + p * 2.15;
    warnRing.scale.set(rs, rs, 1);
    warnMat.opacity = 0.45 + 0.40 * Math.abs(Math.sin(frame.time * 28));

    warnDisc.visible = true;
    warnDisc.position.set(x, y - 0.002, z);
    const ds = 3.4 + p * 2.4;
    warnDisc.scale.set(ds, ds, 1);
    warnDiscMat.opacity = 0.22 + 0.20 * (1 - p);

    warnLight.visible = true;
    warnLight.position.set(x, y + 0.8, z);
    warnLight.intensity = .54 + .38 * Math.abs(Math.sin(frame.time * 28));
  }

  function updateFlash(dt,flash){
    if (flash > 0.82 && frame.flashAmt < 0.55){
      frame.flashAmt = Math.max(frame.flashAmt, flash * 0.95);
    }
    frame.flashAmt = Math.max(0, frame.flashAmt - dt * 3.0);

    const on = frame.flashAmt > 0.004 && !frame.indoor;
    flashPlate.visible = on;
    if (!on) return;
    ScreenProjection.layer(flashPlate,frame.camera,.6,1.04*1.04);
    flashMat.opacity = frame.flashAmt * 0.10;
  }
  function update(st,dt,flash){
    // 雷击按递增编号发布，同一次雷击跨多帧也只建一次折线。
    for(const b of st.bolts){
      if(b.id<=lastId)continue;
      lastId=b.id;
      buildBolt(b);
      buildScreenBolt(b);
      frame.flashAmt=1;
    }
    activeBolts=world.update(dt,.72+.28*Math.sin(frame.time*72));
    activeScreenBolts=screen.update(dt,.82+.18*Math.sin(frame.time*90));
    if(activeScreenBolts)ScreenProjection.layer(screen.mesh,frame.camera,.82);
    updateWarning(st);
    updateFlash(dt,flash);
  }
  function stats(){
    return {
      bolts: activeBolts,
      boltCap: MAX_BOLT_SEG,
      screenBolts: activeScreenBolts,
      warning: warningOn ? 1 : 0,
      flash: +frame.flashAmt.toFixed(2)
    };
  }
  return {stats,build,reset,update};
}
