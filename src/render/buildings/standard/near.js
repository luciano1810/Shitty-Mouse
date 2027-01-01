function facadeDetail(state,syncOpenings,geometry,glazing,panels,facilities,fronts,roofs,galleries){
  const {Bucket, facadeQuad, makeMesh, ringY}=geometry;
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
    // The shell keeps the cut mask and indoor visibility of its parent.
    W.fittings=new FixtureInstances();
    const R = {
      wall: new Bucket(), metal: new Bucket(), glass: new Bucket(), neon: new Bucket(),
      sign: new Bucket(), beacon: new Bucket(), bill: new Bucket()
    };
    const frame=facadeFrame(b,W,WIN,geometry);
    W.pane=frame.pane;
    W.opening=frame.opening;

    if(b.raw.planningHall){
      G.ground=new Bucket();
      galleries.planningGallery(b,W,M,G,N,S);
    }else if(b.raw.complex){
      retailGallery(b,W,M,N,S,G,rng);
    }else if (b.kind === 'parking'){
      addParkingShell(b, W, M, N, S, rng);
    } else {
      for(const [ti,tier] of b.tiers.entries()){
        // Follow the actual setback contour. The cornice sits below the
        // parapet and the downpipe is inset from the corner pilaster.
        for(const e of edgeList(tier.poly)){
          if(e.len<.7)continue;
          const yaw=Math.atan2(e.nx,e.nz);
          W.fittings.place(AtelierModels.model('cornice'),e.mx,tier.y1-.163,e.mz,e.len,1,1,yaw);
          if(b.cat==='residential'){
            for(let f=tier.floor0+1;f<tier.floor1;f++)
              W.fittings.place(AtelierModels.model('cornice'),e.mx,f*FLOOR1_Y-.12,e.mz,e.len,.71,.74,yaw);
          }
          if(ti===0&&e.len>4&&b.cat==='residential'&&
              (e.nx!==b.entranceEdge.nx||e.nz!==b.entranceEdge.nz)){
            const u=.39/e.len,high=tier.y1-.18;
            if(high>.3)W.fittings.place(AtelierModels.model('spout'),e.x0+e.dx*u+e.nx*.19,
              (high+.12)/2,e.z0+e.dz*u+e.nz*.19,1,high-.12,1,yaw);
          }
        }
        /* 底层勒脚 */
        if (ti === 0){
          ringY(W, tier.poly, 0.02, 0.46, 0.15, shade(b.style.trim, 0.55), 0.9, b);
        }
        /* 窗格 */
        addFacadeWindows(b, WIN, W, tier, rng, M);
      }

      if(b.relief)facadeRelief(b.raw,b.relief,(...args)=>geometry.boxC(W,...args),b);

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

    if(b.kind!=='parking'||b.raw.complex)frame.build();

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
    if(S.gallery){
      const kit=new TIDE_KIT.Kit(shell,0);
      for(const plaque of S.gallery)kit.sign(...plaque,b.raw.name,'',0,null,'#fff1c6',null);
    }
    const roof = new THREE.Group();
    roof.name = 'cb3-roof:' + b.id;
    roof.matrixAutoUpdate = false;
    const windows=opaqueDowntownWindows(b.raw)?(state.mats.solidWin??=windowGlass(WINDOW_FADE,true)):state.mats.win;
    const winMesh = makeMesh(WIN, windows, 'cb3-windows:' + b.id, true);
    if (winMesh){
      shell.add(winMesh);
      if(frame.rows.size)shell.windowView={rows:[...frame.rows.values()],pane:winMesh,tiers:b.raw.complex?null:b.tiers};
      b.flickers=b.flickers.filter(f=>!f.steady);
      if (b.flickers.length && winMesh.geometry.attributes.color){
        winMesh.geometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
      }
      for (const f of b.flickers){
        f.mesh = winMesh;
        f.attr = winMesh.geometry.attributes.color;
      }
    }
    if(b.entranceEdge){
      const {px,pz,nx,nz}=BuildingDoors.mounting(b.raw);
      const model=EntryPanels.model(b.raw);
      const mount=W.fittings.place(model,px,0,pz,1,1,1,Math.atan2(nx,nz));
      for(const {source,matrix} of model.markings)
        W.fittings.add(source,null,mount.clone().multiply(matrix));
    }
    W.fittings.finish(shell);
    // The silhouette caster is built separately. Trim is visual only.
    for(const child of shell.children)if(child.isInstancedMesh){
      child.castShadow=false;
      child.raycast=()=>{};
    }
    StreetExposure.bucket(b.exposure,W.pos,W.nor,W.col);
    StreetExposure.bucket(b.exposure,M.pos,M.nor,M.col,.68);
    const wallMesh = makeMesh(W, (b.style.facade==='brick'||b.style.facade==='stone')?state.mats.brick:state.mats.wall, 'cb3-wall:' + b.id, false);
    if (wallMesh){
      b.frameWall=wallMesh;
      shell.add(wallMesh);
    }
    const glazing=b.raw.planningHall?
      (state.mats.galleryGlass??=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.18,metalness:0,
        color:new THREE.Color(.135,.318,.406),emissive:new THREE.Color(0xef9863).convertSRGBToLinear(),
        emissiveIntensity:.33*DAY3.view.lamps,transparent:true,opacity:.62*(1-.23*DAY3.view.lamps),
        side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true})):
      (state.mats.railGlass??=windowGlass(null)); // 阳台栏板和中庭顶棚不遮蔽室内。
    const glassMesh = makeMesh(G, glazing, 'cb3-glass:' + b.id, true);
    if (glassMesh){
      if(b.raw.planningHall){
        SURFACE3.apply(glazing,'glass');
        glassMesh._facadePane=true;
      }
      shell.add(glassMesh);
    }
    if(G.ground){
      const clear=state.mats.galleryEntryGlass??=new THREE.MeshStandardMaterial({
        vertexColors:true,roughness:.18,metalness:0,transparent:true,opacity:.28*(1-.23*DAY3.view.lamps),
        side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false});
      const entry=makeMesh(G.ground,clear,'cb3-glass:gallery-entry:'+b.id,true);
      if(entry){
        SURFACE3.apply(clear,'glass');
        entry._facadePane=true;
        entry.userData.buildingShell=true;shell.add(entry);
      }
    }
    const metalMesh = makeMesh(M, state.mats.metal, 'cb3-metal:' + b.id, false);
    if (metalMesh){
      // This batch includes the real canopies, shutters and balcony rails.
      metalMesh.castShadow=true;
      shell.add(metalMesh);
    }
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

    if(b.raw.planningHall)PlanningFit.landscape(roof,b.raw,true);
    R.fittings?.finish(roof);
    for(const child of roof.children)child.raycast=()=>{};
    const rw = makeMesh(R.wall, state.mats.wall, 'cb3-roofwall:' + b.id, false);
    if (rw) roof.add(rw);
    // 墙体按开口留空，窗面和幕墙必须同帧补齐。
    for(const mesh of [wallMesh,winMesh,glassMesh,rw])if(mesh)mesh.userData.buildingShell=true;
    const rm = makeMesh(R.metal, state.mats.metal, 'cb3-roofmetal:' + b.id, false);
    // Near roof equipment and parapets project onto their own deck.
    // The ordinary building mass still uses its inexpensive shadow hull.
    if (rm){rm.castShadow=true;roof.add(rm);}
    if (rw)rw.castShadow=true;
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
    // 在装配时只统计一次静态外壳上界，包含同一构件的重复实例。
    b.shellTriangles=0;
    b.lod0.traverse(o=>{
      if(!o.isMesh)return;
      const geo=o.geometry;
      const faces=(geo.index?.count??geo.attributes.position.count)/3;
      b.shellTriangles+=faces*(o.isInstancedMesh?o.count:1);
    });
    b.lod0Built = true;
    syncOpenings(b.id,b.lod0);
    return b.lod0;
  }
  return {buildLOD0};
}
