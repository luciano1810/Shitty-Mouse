function facadeFar(state,materials){
  const {lod1Tint}=materials;
  const {mixHex, shade} = ColorHex;
  const {rngFor} = FacadeSeed;
  const hidden=new THREE.Matrix4().makeScale(0,0,0),transform=new THREE.Matrix4();
  function makeFarFacadeTexture(){
    const W = 512, H = 512, cols = 8, rows = 10;
    const canvas = inkCanvas(W,H);
    const g = canvas.getContext('2d');
    const em = inkCanvas(W,H);
    const e = em.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);

    const rnd = rngFor(0x5a7f13);
    const cw = W / cols, ch = H / rows;
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, '#c2bcb0');
    wg.addColorStop(1, '#928d84');
    g.fillStyle = wg; g.fillRect(0, 0, W, H);

    for (let row = 0; row < rows; row++){
      const litFlags = [];
      for (let col = 0; col < cols; col++) litFlags.push(rnd() < 0.56);
      if (litFlags.every(Boolean)) litFlags[(rnd() * cols) | 0] = false;
      if (litFlags.every(v => !v)) litFlags[(rnd() * cols) | 0] = true;
      for (let col = 0; col < cols; col++){
        const x = col * cw, y = row * ch;
        const mx = 6, my = 6.5;
        const ww = cw - mx * 2, hh = ch - my * 2;
        const lit = litFlags[col];
        const warm = rnd() < 0.72;
        g.fillStyle = 'rgba(18,22,27,.94)';
        g.fillRect(x + mx - 2.5, y + my - 2.5, ww + 5, hh + 5);
        const gg = g.createLinearGradient(0, y + my, 0, y + my + hh);
        gg.addColorStop(0, '#2c4858');
        gg.addColorStop(1, '#0b141c');
        g.fillStyle = gg; g.fillRect(x + mx, y + my, ww, hh);
        if (lit){
          const ix = x + mx + ww * 0.16, iy = y + my + hh * 0.15;
          const iw = ww * 0.68, ih = hh * 0.68;
          const lg = g.createLinearGradient(0, iy, 0, iy + ih);
          lg.addColorStop(0, warm ? '#ffe0a6' : '#dff5ff');
          lg.addColorStop(0.55, warm ? '#db9b52' : '#96c6dc');
          lg.addColorStop(1, warm ? '#83481e' : '#4a7a96');
          g.fillStyle = lg; g.fillRect(ix, iy, iw, ih);
          const eg = e.createLinearGradient(0, iy, 0, iy + ih);
          eg.addColorStop(0, warm ? '#ffd18a' : '#d8f2ff');
          eg.addColorStop(0.55, warm ? '#e29848' : '#98cce4');
          eg.addColorStop(1, warm ? '#98531e' : '#4a80a0');
          e.fillStyle = eg; e.fillRect(ix, iy, iw, ih);
        }
        g.fillStyle = 'rgba(16,20,25,.58)';
        g.fillRect(x + cw * 0.5 - 1, y + my, 2, hh);
      }
      g.fillStyle = 'rgba(14,18,22,.42)'; g.fillRect(0, row * ch, W, 2.5);
      g.fillStyle = 'rgba(232,228,218,.14)'; g.fillRect(0, row * ch + 2.5, W, 1);
    }

    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.anisotropy = 4;
    map.repeat.set(1 / (cols * 2.2), 1 / (rows * FLOOR1_Y));
    map._releaseCanvas = true;

    const emissive = new THREE.CanvasTexture(em);
    emissive.encoding = THREE.sRGBEncoding;
    emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
    emissive.minFilter = THREE.LinearMipmapLinearFilter;
    emissive.magFilter = THREE.LinearFilter;
    emissive.anisotropy = 4;
    emissive.repeat.set(1 / (cols * 2.2), 1 / (rows * FLOOR1_Y));
    emissive._releaseCanvas = true;
    return { map, emissive };
  }

  function buildFarInstances(){
    const n = state.buildings.length;
    if (!n) return;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    // 远景建筑按世界坐标平铺窗格与层高（不随盒体拉伸），并保留楼底到楼顶的轻微天光渐变。
    const p=geo.attributes.position, tones=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const sky=p.getY(i);
      tones.set([.82+.18*sky,.85+.15*sky,.89+.11*sky],i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(tones,3));
    geo.computeBoundingSphere();
    const farTex = makeFarFacadeTexture();
    const lamps = DAY3.view.lamps;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x828282,
      map: farTex.map,
      emissiveMap: farTex.emissive,
      emissive: 0xffc886,
      emissiveIntensity: 0.92 * (0.04 + 0.96 * lamps),
      roughness: 0.76,
      metalness: 0.08,
      vertexColors: true
    });
    bodyMat.farFacade = true;
    SURFACE3.apply(bodyMat, 'plaster');
    const body = new THREE.InstancedMesh(geo, bodyMat, n);
    body.name = 'cb3-far-bodies';
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.frustumCulled = false;
    body.castShadow = false;
    body.receiveShadow = false;
    body.userData.farLOD = true;

    // 远景仍然只有两批实例。高层机房两级收分，日照方向和近景建筑一致。
    const cgeo=FORM3.loft('y',[[0,.5,.5],[.62,.5,.5],[.62,.359,.359],[1,.359,.359]],8,.14).toNonIndexed();
    cgeo.computeVertexNormals();
    const crownMat = new THREE.MeshStandardMaterial({color:0x626b72,roughness:.68,metalness:.20});
    SURFACE3.apply(crownMat, 'plaster');
    const crown = new THREE.InstancedMesh(cgeo, crownMat, n);
    crown.name = 'cb3-far-crowns';
    crown.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    crown.frustumCulled = false;
    crown.castShadow = false;
    crown.receiveShadow = false;
    crown.userData.farLOD = true;

    const col = new THREE.Color();
    const crownCol = new THREE.Color();
    for (let i = 0; i < n; i++){
      const b = state.buildings[i];
      const tint = lod1Tint(b);
      col.setHex(tint);
      body.setColorAt(i, col);
      const baseCrown = shade(tint, 0.52);
      crownCol.setHex(b.kind==='hotel' ? mixHex(baseCrown, 0xb89668, 0.35) : baseCrown);
      crown.setColorAt(i, crownCol);
      body.setMatrixAt(i,hidden);
      crown.setMatrixAt(i,hidden);
      b.farIndex=i;
      b._farActive=false;
    }
    body.visible=crown.visible=false;
    body.instanceColor.needsUpdate = true;
    crown.instanceColor.needsUpdate = true;
    state.root.add(body);
    state.root.add(crown);
    state.farBody = body;
    state.farCrown = crown;
  }

  function setFarMatrix(b,active){
    if(b._farActive===active)return;
    b._farActive=active;
    state.farActive+=active?1:-1;
    const i=b.farIndex;
    if(active){
      transform.makeScale(b.w,b.height,b.d).setPosition(b.cx,0,b.cz);
      state.farBody.setMatrixAt(i,transform);
      if(b.highrise||b.towerish){
        const h=Math.min(12,Math.max(1.2,b.height*.08));
        transform.makeScale(b.w*.56,h,b.d*.56).setPosition(b.cx,b.height,b.cz);
        state.farCrown.setMatrixAt(i,transform);
      }else state.farCrown.setMatrixAt(i,hidden);
    }else{
      state.farBody.setMatrixAt(i,hidden);
      state.farCrown.setMatrixAt(i,hidden);
    }
    state.farDirty=true;
  }
  // 远景和冠顶是独立实例批次。倒塌、进屋和替换都要同时提交两组变换。
  function flushSkyline(){
    if(!state.farDirty)return;
    for(const mesh of [state.farBody,state.farCrown]){
      mesh.visible=state.farActive>0;
      mesh.instanceMatrix.needsUpdate=true;
    }
    state.farDirty=false;
  }
  return {buildFarInstances, flushSkyline, setFarMatrix};
}
