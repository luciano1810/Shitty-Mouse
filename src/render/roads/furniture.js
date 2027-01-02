function streetFurniture(S, contact) {
  const {MAX_BENCH, MAX_CARS, MAX_STOPS, PED_CAPACITY, WALK_Y} = StreetCapacity;
  const {PI, boxGeo, busSignTexture, cylGeo, mergeGeos, radialTex} = StreetMesh;
  const Y_AXIS=new THREE.Vector3(0,1,0),_qYaw=new THREE.Quaternion();
  const _v=new THREE.Vector3(),_sv=new THREE.Vector3(),_m=new THREE.Matrix4();
  const _colArrival = () => (_colArrival._c ??= new THREE.Color(0x8fffe0));
  const _colIdleSign = () => (_colIdleSign._c ??= new THREE.Color(0xffd68a));
  S.arrivals=busStationBoards(S);
  function writeStreetFurniture(forceStatic){
    S.arrivals(forceStatic);
    const m = S.meshes;
    let brokenBench = 0, brokenStop = 0, anyArrival = false;
    for (let i = 0; i < S.benches.length && i < MAX_BENCH; i++) if (S.benches[i].broken) brokenBench++;
    for (let i = 0; i < S.sites.busStops.length && i < MAX_STOPS; i++){
      if (S.sites.busStops[i].broken) brokenStop++;
      else if (S.sites.busStops[i].arrival > 0) anyArrival = true;
    }
    const staticKey = (S._benchGen || 0) + ':' + S.benches.length + ':' + brokenBench + ':' + S.sites.busStops.length + ':' + brokenStop;
    const rebuildStatic = forceStatic || S._furnKey !== staticKey;
    if (rebuildStatic){
      S._furnKey = staticKey;
      contact.streetFurniture(S.benches,m.pedGeo.benchParts,S.sites.busStops,MAX_BENCH,MAX_STOPS,WALK_Y);
      let bi = 0;
      for (let i = 0; i < S.benches.length && bi < MAX_BENCH; i++){
        const b = S.benches[i];
        if(b.broken)continue;
        _qYaw.setFromAxisAngle(Y_AXIS, b.yaw || 0);
        _v.set(b.x, b.y != null ? b.y : 0.15, b.z);
        _sv.set(1, 1, 1);
        _m.compose(_v, _qYaw, _sv);
        m.benchMesh.setMatrixAt(bi++, _m);
      }
      m.benchMesh.count = bi;
      m.benchMesh.visible = bi > 0;
      m.benchMesh.instanceMatrix.needsUpdate = true;

      let si = 0;
      for (let i = 0; i < S.sites.busStops.length && si < MAX_STOPS; i++){
        const st = S.sites.busStops[i];
        if(st.broken)continue;
        st.poleShape=m.busPoleMesh.geometry;
        _qYaw.setFromAxisAngle(Y_AXIS, st.yaw || 0);
        _v.set(st.x, st.y || WALK_Y, st.z);
        _sv.set(1, 1, 1);
        _m.compose(_v, _qYaw, _sv);
        m.busPoleMesh.setMatrixAt(si, _m);
        m.busSignMesh.setMatrixAt(si, _m);
        m.busSignFace.setMatrixAt(si, _m);
        si++;
      }
      m.busPoleMesh.count = si; m.busPoleMesh.visible = si > 0;
      m.busSignMesh.count = si; m.busSignMesh.visible = si > 0;
      m.busSignFace.count = si; m.busSignFace.visible = si > 0;
      m.busPoleMesh.instanceMatrix.needsUpdate = true;
      m.busSignMesh.instanceMatrix.needsUpdate = true;
      m.busSignFace.instanceMatrix.needsUpdate = true;
    }

    S._furnTick = (S._furnTick || 0) + 1;
    if (!rebuildStatic && !anyArrival && (S._furnTick & 7) !== 1) return;
    let si = 0, alerts = 0;
    for (let i = 0; i < S.sites.busStops.length && si < MAX_STOPS; i++){
      const st = S.sites.busStops[i];
      if(st.broken)continue;
      if (st.arrival > 0){
        m.busSignMesh.setColorAt(si, _colArrival());
      } else {
        m.busSignMesh.setColorAt(si++, _colIdleSign());
        continue;
      }
      // Ground marker belongs only to the bus arrival cue.
      m.busPoolMesh.setColorAt(alerts, _colArrival());
      const pulse = 1.4 + Math.min(1, st.arrival) * 1.8;
      _qYaw.setFromAxisAngle(Y_AXIS, st.yaw || 0);
      _v.set(st.x, (st.y || WALK_Y) + 0.006, st.z);
      _sv.set(pulse, 1, pulse);
      _m.compose(_v, _qYaw, _sv);
      m.busPoolMesh.setMatrixAt(alerts++, _m);
      si++;
    }
    m.busPoolMesh.count = alerts; m.busPoolMesh.visible = alerts > 0;
    if (m.busSignMesh.instanceColor) m.busSignMesh.instanceColor.needsUpdate = true;
    m.busPoolMesh.instanceMatrix.needsUpdate = true;
    if (m.busPoolMesh.instanceColor) m.busPoolMesh.instanceColor.needsUpdate = true;
  }
  function buildStreetFurniture(group){
    const geos = S.meshes.pedGeo;
    const benchMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.075});
    SURFACE3.apply(benchMat,'mixedProp',true);
    const benchMesh = new THREE.InstancedMesh(geos.bench, benchMat, MAX_BENCH);
    benchMesh.name = 'life-bench';
    benchMesh.castShadow=benchMesh.receiveShadow=true;
    benchMesh.frustumCulled = false;
    benchMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    benchMesh.count = 0;
    group.add(benchMesh);

    const poleParts = [
      cylGeo(.042,2.55,12,0x41474d,0,1.275,0,false),
      cylGeo(.062,.173,12,0x343943,0,.0865,0,false),
      cylGeo(.08,.034,12,0x32363f,0,.017,0,false),
      cylGeo(.044,.065,12,0xd0ac51,0,.87,0,false),
      boxGeo(.62,.38,.06,0x273f4a,0,2.34,0),
      boxGeo(.544,.273,.014,0xc8ac69,0,2.34,.034),
      boxGeo(.522,.248,.012,0x17374b,0,2.34,-.035),
      boxGeo(.631,.025,.091,0x4e6272,0,2.532,.008),
      boxGeo(.344,.051,.071,0x2c2e33,0,2.124,0),
      cylGeo(.054,.13,10,0x303e48,0,2.094,0,false),
      cylGeo(.049,.059,10,0xeab44c,0,.451,0,false),
      cylGeo(.048,.057,10,0xeab44c,0,.577,0,false),
      boxGeo(1.09,.635,.112,0x203439,0,1.607,0),
      boxGeo(1.117,.032,.148,0x426061,0,1.929,0),
      boxGeo(1.075,.019,.127,0xdab760,0,1.306,0)
    ];
    for(const side of [-1,1]){
      poleParts.push(boxGeo(1.03,.565,.008,0x16292c,0,1.607,side*.058));
      for(let i=0;i<3;i++)poleParts.push(
        boxGeo(.138,.065,.005,0xe6b640,side*-.384,1.707-i*.139,side*.064),
        boxGeo(.441,.024,.005,0x729a96,0,1.707-i*.139,side*.064));
    }
    // End clamps and a rain lip are part of the existing near sign mesh.
    for(const side of [-1,1]){
      poleParts.push(boxGeo(.025,.59,.139,0x394b50,side*.529,1.609,0));
      for(const y of [1.35,1.87]){
        poleParts.push(cylGeo(.016,.147,8,0xbab598,0,0,0,false)
          .rotateX(PI*.5).translate(side*.493,y,0));
      }
    }
    poleParts.push(boxGeo(1.108,.018,.204,0x213639,0,1.953,0));
    const poleGeo = mergeGeos(poleParts);
    const far=mergeGeos([cylGeo(.045,2.38,6,0x41474d,0,1.19,0,false),
      boxGeo(.62,.38,.06,0x273f4a,0,2.34,0),boxGeo(1.09,.635,.112,0x203439,0,1.607,0)]);
    poleGeo.computeBoundingSphere();
    poleGeo.lods=[{pixels:88,geometry:poleGeo},{pixels:0,geometry:far}];
    const poleMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.41});
    SURFACE3.apply(poleMat,'metal',true);
    const poleMesh = new THREE.InstancedMesh(poleGeo, poleMat, MAX_STOPS);
    poleMesh.name = 'busstop-pole';
    poleMesh.castShadow=poleMesh.receiveShadow=true;
    poleMesh.frustumCulled = false;
    poleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    poleMesh.count = 0;
    group.add(poleMesh);

    const signGeo=boxGeo(.503,.224,.014,0xffd68a,0,2.34,.046);
    const signMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, vertexColors: true, toneMapped: false, fog: true,
      transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const signMesh = new THREE.InstancedMesh(signGeo, signMat, MAX_STOPS);
    signMesh.name = 'busstop-sign';
    signMesh.frustumCulled = false;
    signMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    signMesh.count = 0;
    signMesh.renderOrder = 3;
    group.add(signMesh);

    const signTex = busSignTexture();
    S.textures.push(signTex);
    const faceMat = new THREE.MeshBasicMaterial({
      map: signTex, transparent: true, depthWrite: false, toneMapped: false, fog: true
    });
    const faceGeo = new THREE.PlaneGeometry(0.50, 0.22);
    faceGeo.translate(0, 2.34, 0.057);
    const faceMesh = new THREE.InstancedMesh(faceGeo, faceMat, MAX_STOPS);
    faceMesh.name = 'busstop-signface';
    faceMesh.frustumCulled = false;
    faceMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    faceMesh.count = 0;
    faceMesh.renderOrder = 4;
    group.add(faceMesh);

    const glowTex = S.textures && S.textures[1];
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0.32, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0x8fe3ff, toneMapped: false, fog: true
    });
    const poolMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), poolMat, MAX_STOPS);
    poolMesh.geometry.rotateX(-PI / 2);
    poolMesh.name = 'busstop-pool';
    poolMesh.frustumCulled = false;
    poolMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    poolMesh.count = 0;
    poolMesh.renderOrder = 2;
    group.add(poolMesh);

    return { benchMesh: benchMesh, busPoleMesh: poleMesh, busSignMesh: signMesh, busSignFace: faceMesh, busPoolMesh: poolMesh };
  }

  // 同一张贴图容纳两束光，左右峰值在车灯正下方。前灯在远端渐宽，尾灯贴近保险杠。
  function lampPool(front){
    const size=64,rgba=new Uint8Array(size*size*4);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=Math.abs((i+.5)/size-.5),z=(j+.5)/size;
      const spread=front?.102+.156*(1-z):.126;
      const dx=(x-.2)/spread,dz=(z-.5)*2;
      const falloff=Math.max(0,1-dz*dz)**2;
      const at=(j*size+i)*4;
      rgba[at]=rgba[at+1]=rgba[at+2]=255;
      rgba[at+3]=Math.round(255*falloff*Math.exp(-dx*dx)*Math.min(1,(.5-x)*12));
    }
    const tex=new THREE.DataTexture(rgba,size,size,THREE.RGBAFormat);
    tex.minFilter=THREE.LinearMipmapLinearFilter;
    tex.magFilter=THREE.LinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  }
  function buildShadowPools(group){
    const shadowTex = radialTex(64, 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
    const glowTex = radialTex(64, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');
    const headTex=lampPool(true),tailTex=lampPool(false);
    S.textures = [shadowTex, glowTex, headTex, tailTex];

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex, transparent: true, depthWrite: false, color: 0x000000, fog: true
    });
    const carShadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), shadowMat, MAX_CARS);
    carShadow.geometry.rotateX(-PI / 2);
    carShadow.name = 'car-shadow';
    carShadow.frustumCulled = false;
    carShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    carShadow.count = 0;
    carShadow.renderOrder = 1;
    group.add(carShadow);

    const pedShadow = new THREE.InstancedMesh(carShadow.geometry, shadowMat, PED_CAPACITY);
    pedShadow.name = 'ped-shadow';
    pedShadow.frustumCulled = false;
    pedShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pedShadow.count = 0;
    pedShadow.renderOrder = 1;
    group.add(pedShadow);

    const headMat = new THREE.MeshBasicMaterial({
      map: headTex, transparent: true, opacity: 0.34, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xffecd1, toneMapped: false, fog: true
    });
    const headPool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), headMat, MAX_CARS);
    headPool.geometry.rotateX(-PI / 2);
    headPool.name = 'headlight-pool';
    headPool.frustumCulled = false;
    headPool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    headPool.count = 0;
    headPool.renderOrder = 2;
    group.add(headPool);

    const tailMat = new THREE.MeshBasicMaterial({
      map: tailTex, transparent: true, opacity: 0.32, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xff2418, toneMapped: false, fog: true
    });
    const tailPool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), tailMat, MAX_CARS);
    tailPool.geometry.rotateX(-PI / 2);
    tailPool.name = 'taillight-pool';
    tailPool.frustumCulled = false;
    tailPool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    tailPool.count = 0;
    tailPool.renderOrder = 2;
    group.add(tailPool);

    return { carShadow: carShadow, pedShadow: pedShadow, headPool: headPool, tailPool: tailPool };
  }
  Object.assign(S.meshes, buildShadowPools(S.group), buildStreetFurniture(S.group));
  return writeStreetFurniture;
}
