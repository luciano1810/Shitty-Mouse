function fixtureChunks(signal,items,catalog,signs,kit){
  const {COLS,propHeight}=catalog;
  // 渲染批次覆盖四个布置网格，布置密度和各区的道具上限保持不变。
  const CHUNK=catalog.CHUNK*2;
  const {buildTextures}=signs;
  const {BUILDERS, ChunkBuilder}=kit;
  const ANIM_INTERVAL = 0.10;      // 10 Hz，灯泡呼吸 / 广告牌滚动
  let root = null;
  let mats,TEX;
  const chunkList=[],poolData=[];
  let poolMesh=null,poolMat=null;

  let time = 0;
  let animAcc = 0;
  /* ---------------- 场景构建 ---------------- */
  function makeMaterials(){
    const t=TEX=buildTextures();
    const std = (rough, metal, flat) => new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: rough, metalness: metal, flatShading: !!flat
    });
    return {
      distant:new THREE.MeshLambertMaterial({color:0xffffff}),
      bulbShape:new THREE.SphereGeometry(1,8,6),
      bulb:new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}),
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
      const chunk=b.finalize(mats);
      root.add(chunk.group);
      chunkList.push({...chunk,cx,cz,bulbData:b.bulbs,coarse:false});
      for(const p of b.poolData)poolData.push(p);
      // 物件交互边界来自占地规划。高处的灯光和悬臂不额外扩大路面上的占地。
      for(const it of owners)CITYPARTS.bounds(it,it.x,it.gy,it.z,it.fw,propHeight(it.type),it.fd);
    }
    buildPoolMesh();
  }

  // 全城光池共享实例缓冲，亮度随各灯的脉动和昼夜变化。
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
  function intact(mesh){
    const {position,color}=mesh.geometry.attributes;
    return !position.version&&!color.version;
  }
  function cull(view,camera){
    const pixels=innerHeight*.5*camera.projectionMatrix.elements[5];
    for(const ch of chunkList){
      const {bounds,group,detailed,distant}=ch;
      // 广告牌、树冠和灯泡必须跟支撑物整组切换。
      group.visible=view.intersectsBox(bounds)&&!VISIBILITY3.covered(bounds,camera,true);
      if(!group.visible)continue;
      // 小于约五像素/米才换截面。受损、修复或改色后交回原批次，避免出现完好的替身。
      const depth=camera.isOrthographicCamera?1:Math.max(1,bounds.distanceToPoint(camera.position));
      const coarse=pixels/depth<(ch.coarse?6:5)&&detailed.every(intact);
      if(coarse!==ch.coarse){
        ch.coarse=coarse;
        if(ch.bulbs)ch.bulbs.geometry=coarse?kit.bases().sphere0:mats.bulbShape;
        for(const mesh of detailed)mesh.visible=!coarse;
        for(const mesh of distant)mesh.visible=coarse;
      }
      if(!coarse||Tide.fullDetail)continue;
      // 树冠、支柱、灯座各自判断。保留所有露出的实体，不能让亮着的招牌悬空。
      for(const mesh of distant){
        const box=mesh._fixtureBounds;
        mesh.visible=!!mesh.instanceMatrix.version||view.intersectsBox(box)&&!VISIBILITY3.covered(box,camera);
      }
    }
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
      if (!ch.group.visible) continue;
      if(ch.bulbs){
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
          ch.bulbs.setColorAt(j, c);
        }
        ch.bulbs.instanceColor.needsUpdate = true;
      }
    }
    if(poolMesh){
      for (let i = 0; i < poolData.length; i++){
        const p = poolData[i];
        const pulse = 0.93 + 0.07 * Math.sin(time * 0.9 + i * 0.73);
        c.setRGB(p.c[0] * pulse, p.c[1] * pulse, p.c[2] * pulse);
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

  function update(dt){
    dt=Math.min(dt,.1);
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
  return {nearLights,render,update,cull};
}
