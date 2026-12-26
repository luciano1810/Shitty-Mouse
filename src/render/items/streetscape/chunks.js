function fixtureChunks(signal,items,catalog,signs,kit){
  const {CHUNK, COLS, propHeight}=catalog;
  const {buildTextures}=signs;
  const {BUILDERS, ChunkBuilder}=kit;
  const VIEW_DIST = 90;
  const VIS_INTERVAL = 0.16;
  const ANIM_INTERVAL = 0.10;      // 10 Hz，灯泡呼吸 / 广告牌滚动
  let root = null;
  let mats,TEX;
  const chunkList=[],poolData=[];
  let poolMesh=null,poolMat=null;
  const POOL_FADE_START = 58, POOL_FADE_END = 118;

  let time = 0;
  let animAcc = 0;
  let visTimer = 0;
  let lastCamX = 1e9, lastCamZ = 1e9;

  const _frustum = new THREE.Frustum();
  const _projScreen = new THREE.Matrix4();
  const _sphere = new THREE.Sphere(new THREE.Vector3(), 23);
  /* ---------------- 场景构建 ---------------- */
  function makeMaterials(){
    const t=TEX=buildTextures();
    const std = (rough, metal, flat) => new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: rough, metalness: metal, flatShading: !!flat
    });
    return {
      solid: std(0.80, 0.16, false),
      metal: std(0.46, 0.58, false),
      foliage: std(.94,.02,false),
      glass: new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.18, metalness: 0.12,
        transparent: true, opacity: 0.42, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false
      }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      sign: new THREE.MeshBasicMaterial({
        map: t.sign, vertexColors: true, side: THREE.DoubleSide, toneMapped: false
      }),
      bb0: new THREE.MeshBasicMaterial({ map: t.billboard0, side: THREE.DoubleSide, toneMapped: false }),
      bb1: new THREE.MeshBasicMaterial({ map: t.billboard1, side: THREE.DoubleSide, toneMapped: false }),
      neon: new THREE.MeshBasicMaterial({
        map: t.neon, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.FrontSide, toneMapped: false
      }),
      pool: new THREE.MeshBasicMaterial({
        map: t.pool, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, vertexColors: true, toneMapped: false,
        opacity: 0.86
      })
    };
  }

  function buildChunks(){
    const builders=new Map();
    for(const it of items){
      const cx=Math.floor(it.x/CHUNK),cz=Math.floor(it.z/CHUNK);
      const key=cx+cz*Math.ceil(COLS/CHUNK);
      if(!builders.has(key))builders.set(key,{cx,cz,owners:[]});
      builders.get(key).owners.push(it);
    }
    for(const {cx,cz,owners} of builders.values()){
      const b=new ChunkBuilder(cx,cz);
      for(const it of owners){
        it.family='props';
        it.fragments=[];
        b.begin(it);
        BUILDERS[it.type](b,it);
      }
      const {group,bulbs}=b.finalize(mats);
      group.visible=false;
      root.add(group);
      chunkList.push({cx,cz,group,visible:false,bulbMesh:bulbs,bulbData:b.bulbs});
      for(const p of b.poolData)poolData.push(p);
      // 物件交互边界来自占地规划。高处的灯光和悬臂不额外扩大路面上的占地。
      for(const it of owners)CITYPARTS.bounds(it,it.x,it.gy,it.z,it.fw,propHeight(it.type),it.fd);
    }
    buildPoolMesh();
  }

  /* 全城光池合成 1 个 InstancedMesh：加色圆片，y≥0.045，按镜头距离逐片淡出。
     这样地块再多也只有 1 个 draw call，且远处光池不会糊成一片。 */
  function buildPoolMesh(){
    if (!poolData.length) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    poolMat = new THREE.MeshBasicMaterial({
      map: TEX.pool, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false, opacity: 0.62
    });
    const im = new THREE.InstancedMesh(geo, poolMat, poolData.length);
    im.name = 'cp3:pools';
    im.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const dummy = new THREE.Object3D();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0, 'YXZ'));
    const c = new THREE.Color();
    for (let i = 0; i < poolData.length; i++){
      const p=poolData[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.quaternion.copy(q);
      dummy.scale.set(p.r * 2, p.r * 2, 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      c.setRGB(p.c[0], p.c[1], p.c[2]);
      im.setColorAt(i, c);
      CITYPARTS.bind(p.owner,im.instanceMatrix,i*16,(i+1)*16);
    }
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor.needsUpdate=true;
    im.frustumCulled = false;
    im.renderOrder = 3;
    root.add(im);
    poolMesh = im;
  }
  /* ---------------- 可见性 / 动画 ---------------- */
  function updateVisibility(camX, camZ, state){
    const cam=state.camera;
    cam.updateMatrixWorld();
    _projScreen.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreen);
    const streetRange = state?.wave ? 175 : VIEW_DIST;
    const vd2 = streetRange * streetRange;
    const retain2 = (streetRange + 6) ** 2;
    for (let i = 0; i < chunkList.length; i++){
      const ch = chunkList[i];
      const cx = ch.cx * CHUNK + CHUNK / 2, cz = ch.cz * CHUNK + CHUNK / 2;
      const dx = Math.max(0, Math.abs(camX - cx) - CHUNK / 2);
      const dz = Math.max(0, Math.abs(camZ - cz) - CHUNK / 2);
      // 出界多保留几格，避免在街角来回移动时反复闪现。
      let vis = dx * dx + dz * dz <= (ch.visible ? retain2 : vd2);
      if (vis){
        _sphere.center.set(cx, 8, cz);
        _sphere.radius = 24;
        vis = _frustum.intersectsSphere(_sphere);
      }
      ch.group.visible=vis;
      ch.visible = vis;
    }
    lastCamX = camX; lastCamZ = camZ;
  }

  function billboardOffset(t, phase, cycle){
    const x = (t + phase) / cycle;
    const idx = Math.floor(x), f = x - idx;
    const slide = CityMath.smooth01((f - 0.90) / 0.10);
    return ((idx + slide) * 0.25) % 1;
  }

  function animate(speed){
    const lamps=DAY3.view.street;
    if(poolMat)poolMat.opacity=(Tide.rtLighting?.085:.25)*lamps;
    mats.glow.color.setScalar(.48+.8*lamps);
    time += speed;
    TEX.billboard0.offset.y = billboardOffset(time, 0.0, 4.8);
    TEX.billboard1.offset.y = billboardOffset(time, 1.7, 5.5);
    mats.neon.opacity = (.24+.76*lamps)*(.93+.07*Math.sin(time*3.1));
    const c = new THREE.Color();
    for (let i = 0; i < chunkList.length; i++){
      const ch = chunkList[i];
      if (!ch.visible) continue;
      if(ch.bulbMesh){
        const arr = ch.bulbData;
        for (let j = 0; j < arr.length; j++){
          const bl = arr[j];
          if (bl.signal != null){
            const active=bl.active=signal(bl.owner,bl.axis===0)===bl.signal;
            const k = active ? 1.35 : 0.08;
            c.setRGB(bl.c[0] * k, bl.c[1] * k, bl.c[2] * k);
          } else {
            const pulse = (.28+.94*lamps)*(.88+.12*Math.sin(time*1.55+bl.phase));
            c.setRGB(bl.c[0] * pulse, bl.c[1] * pulse, bl.c[2] * pulse);
          }
          ch.bulbMesh.setColorAt(j, c);
        }
        ch.bulbMesh.instanceColor.needsUpdate = true;
      }
    }
    if(poolMesh){
      const cx = lastCamX, cz = lastCamZ;
      const f0 = POOL_FADE_START, f1 = POOL_FADE_END;
      for (let i = 0; i < poolData.length; i++){
        const p = poolData[i];
        const dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        let f = 1;
        if (d2 > f0 * f0){
          const d = Math.sqrt(d2);
          f = d >= f1 ? 0 : 1 - (d - f0) / (f1 - f0);
        }
        const pulse = 0.93 + 0.07 * Math.sin(time * 0.9 + i * 0.73);
        c.setRGB(p.c[0] * f * pulse, p.c[1] * f * pulse, p.c[2] * f * pulse);
        poolMesh.setColorAt(i, c);
      }
      poolMesh.instanceColor.needsUpdate = true;
    }
  }

  function render(){
    mats = makeMaterials();
    SURFACE3.group(mats,{solid:'mixedProp',metal:'metal',foliage:'foliage',glass:'glass'});
    root = new THREE.Group();
    root.name = 'cp3:root';
    root.matrixAutoUpdate = false;
    buildChunks();
    return root;
  }

  function update(dt,state){
    const {x:camX,z:camZ}=state.camera.position;
    dt=Math.min(dt,.1);
    visTimer += dt;
    const moved = Math.abs(camX - lastCamX) + Math.abs(camZ - lastCamZ);
    if (visTimer >= VIS_INTERVAL || moved > 4){
      visTimer = 0;
      updateVisibility(camX, camZ, state);
    }
    animAcc += dt;
    if (animAcc >= ANIM_INTERVAL){
      const s = animAcc;
      animAcc = 0;
      animate(s);
    }
  }
  function nearLights(x,z,visit){
      for(const ch of chunkList){
        // 镜头背后的灯也能照到前景。转动镜头时不能让路面跟着明灭。
        if(Math.abs((ch.cx+.5)*CHUNK-x)>CHUNK*.5+16 ||
           Math.abs((ch.cz+.5)*CHUNK-z)>CHUNK*.5+16)continue;
        for(const b of ch.bulbData){
          if(Math.abs(b.x-x)>=14||Math.abs(b.z-z)>=14)continue;
          if(b.signal!=null&&signal(b.owner,b.axis===0)!==b.signal)continue;
          visit(b,b.owner);
        }
      }
    }
  return {nearLights, render, update};
}
