function facadeDetail(state,syncOpenings,geometry,glazing,panels,facilities,fronts,roofs,galleries){
  const {Bucket, boxC, facadeQuad, makeMesh, prism, ringY}=geometry;
  const {addFacadeWindows}=glazing;
  const {addSignBoard}=panels;
  const {addOfficeStrips, addResidentialDetails}=facilities;
  const {addStorefront}=fronts;
  const {buildRoof}=roofs;
  const {addParkingShell, retailGallery}=galleries;
  const {shade} = ColorHex;
  const {edgeList} = FacadeShape;
  const {rngFor} = FacadeSeed;
  function buildLOD0(b){
    if (b.lod0Built) return b.lod0;
    const rng = rngFor((b.seed ^ 0xA53C9E1) >>> 0);
    const W = new Bucket(), G = new Bucket(), M = new Bucket();
    const WIN = new Bucket(), N = new Bucket(), S = new Bucket();
    const R = {
      wall: new Bucket(), metal: new Bucket(), glass: new Bucket(), neon: new Bucket(),
      sign: new Bucket(), beacon: new Bucket(), bill: new Bucket()
    };
    const roofHex = shade(b.style.base, 0.34);
    const wallTint = shade(b.style.base, b.style.facade === 'glass' ? 0.9 : 0.98);

    if(b.raw.complex){
      retailGallery(b,W,M,WIN,N,S,G,rng);
    }else if (b.kind === 'parking'){
      addParkingShell(b, W, M, N, S, rng);
    } else {
      /* 主体：每段退台一个棱柱；顶盖就是露台 */
      for (let ti = 0; ti < b.tiers.length; ti++){
        const tier = b.tiers[ti];
        const kk = 0.92 + ti * 0.045;
        prism(W, tier.poly, tier.y0, tier.y1, wallTint, kk,
          ti === b.tiers.length - 1 ? roofHex : shade(wallTint, 0.58), 0.9);
        /* 楼层檐口 / 腰线 */
        if (ti > 0 || b.tiers.length > 1){
          ringY(W, tier.poly, tier.y1 - 0.15, 0.14, 0.16, b.style.trim, 0.42);
        }
        /* 底层勒脚 */
        if (ti === 0){
          ringY(W, tier.poly, 0.02, 0.46, 0.15, shade(b.style.trim, 0.55), 0.9, b);
        }
        /* 砖混角柱 */
        if (b.style.facade === 'brick' || b.style.facade === 'concrete'){
          for (const p of tier.poly){
            boxC(W, p[0], (tier.y0 + tier.y1) * 0.5, p[1],
              0.42, tier.y1 - tier.y0 - 0.06, 0.42, b.style.trim, 0.72, 0);
          }
        }
        /* 窗格 */
        addFacadeWindows(b, WIN, W, tier, rng);
      }

      /* 写字楼竖向灯带 */
      addOfficeStrips(b,N);

      /* 底商 / 门头 / 招牌（工业/住宅走各自分支） */
      addStorefront(b, W, M, WIN, N, S, rng);

      /* 住宅阳台 + 空调 */
      if (b.cat === 'residential'){
        addResidentialDetails(b, W, M, G, rng);
      }

      /* 霓虹立面：随机横向灯带 */
      if (b.style.facade === 'neon' && b.height > 6){
        for (const tier of b.tiers){
          for (let f = tier.floor0 + 1; f < tier.floor1; f += 3){
            for (const e of edgeList(tier.poly)){
              facadeQuad(N, e.mx + e.nx * 0.07, f * FLOOR1_Y + 2.9, e.mz + e.nz * 0.07,
                e.nx, e.nz, e.len * 0.7, 0.07, null, b.style.accent, 1);
            }
          }
        }
      }
    }

    /* 屋顶体量 */
    if(!b.raw.complex)buildRoof(b, R, rng);

    /* 如果底商分支因为高度/数据没放主招牌，补一块可靠的入口牌 */
    if (b.signCount === 0 && b.signSlot){
      const e = b.entranceEdge;
      if (e){
        const px = e.x0 + e.dx * b.entranceT, pz = e.z0 + e.dz * b.entranceT;
        const y = Math.min(b.height - 0.35, 2.75);
        addSignBoard(b, W, M, S, px + e.nx * 0.1, y, pz + e.nz * 0.1,
          e.nx, e.nz, Math.min(e.len * 0.45, 5.0), 0.62, e.rot, 1);
      }
    }

    const shell = new THREE.Group();
    shell.name = 'cb3-shell:' + b.id;
    shell.matrixAutoUpdate = false;
    const roof = new THREE.Group();
    roof.name = 'cb3-roof:' + b.id;
    roof.matrixAutoUpdate = false;
    const winMesh = makeMesh(WIN, state.mats.win, 'cb3-windows:' + b.id, true);
    if (winMesh){
      shell.add(winMesh);
      if (b.flickers.length && winMesh.geometry.attributes.color){
        winMesh.geometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
      }
      for (const f of b.flickers){
        f.mesh = winMesh;
        f.attr = winMesh.geometry.attributes.color;
      }
    }
    const wallMesh = makeMesh(W, state.mats.wall, 'cb3-wall:' + b.id, false);
    if (wallMesh) shell.add(wallMesh);
    const glassMesh = makeMesh(G, state.mats.glass, 'cb3-glass:' + b.id, true);
    if (glassMesh) shell.add(glassMesh);
    const metalMesh = makeMesh(M, state.mats.metal, 'cb3-metal:' + b.id, false);
    if (metalMesh) shell.add(metalMesh);
    const neonMesh = makeMesh(N, state.mats.neon, 'cb3-neon:' + b.id, true);
    if(neonMesh){
      shell.add(neonMesh);
      // Keep lights on the same LOD and transform as the luminous strips.
      for(const args of N.diffusers||[]){
        const bar=LIGHT3.bar(neonMesh,...args);
        bar.frontage=b;
      }
    }
    if (!S.empty()){
      const sx = b.signSlot ? state.mats.sign[b.signSlot.atlasIndex] : state.mats.sign[0];
      const signMesh = makeMesh(S, sx, 'cb3-sign:' + b.id, true);
      if (signMesh) shell.add(signMesh);
    }

    const rw = makeMesh(R.wall, state.mats.wall, 'cb3-roofwall:' + b.id, false);
    if (rw) roof.add(rw);
    const rm = makeMesh(R.metal, state.mats.metal, 'cb3-roofmetal:' + b.id, false);
    if (rm) roof.add(rm);
    const rg = makeMesh(R.glass, state.mats.glass, 'cb3-roofglass:' + b.id, true);
    if (rg) roof.add(rg);
    const rn = makeMesh(R.neon, state.mats.neon, 'cb3-roofneon:' + b.id, true);
    if (rn) roof.add(rn);
    const rb = makeMesh(R.beacon, state.mats.beacon, 'cb3-roofbeacon:' + b.id, true);
    if (rb) roof.add(rb);
    if (!R.sign.empty()){
      const sx = b.signSlot ? state.mats.sign[b.signSlot.atlasIndex] : state.mats.sign[0];
      const rsm = makeMesh(R.sign, sx, 'cb3-roofsign:' + b.id, true);
      if (rsm) roof.add(rsm);
    }
    if (!R.bill.empty() && b.billSlot){
      const bm = state.mats.bill[b.billSlot.atlasIndex] || state.mats.bill[0];
      if (bm){
        const rbm = makeMesh(R.bill, bm, 'cb3-roofbill:' + b.id, true);
        if (rbm) roof.add(rbm);
      }
    }

    b.shell = shell;
    b.roof = roof;
    b.lod0 = new THREE.Group();
    b.lod0.name = 'cb3-lod0:' + b.id;
    b.lod0.matrixAutoUpdate = false;
    b.lod0.add(shell);
    b.lod0.add(roof);
    b.lod0.visible = false;
    b.group.add(b.lod0);
    // 近景是按需挂到静态建筑层上的，挂载时同步一次世界矩阵。
    b.lod0.updateMatrixWorld(true);
    b.lod0Built = true;
    syncOpenings(b.id,b.lod0);
    return b.lod0;
  }
  return {buildLOD0};
}
