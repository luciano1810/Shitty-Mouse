// 48 米一块做近景，96 米一块铺地面。喷泉使用单独的动画挂点。
function parkScene(cityRef,props,roads,cityPart){
  const marketFixtures=[],chunks=[],jetGroups=[];
  const batch={jets:[]};
  let M,group,clock=0;
  const plan=parkPlots(cityRef,props,roads);
  const kit=parkKit(cityPart,plan,batch);
  const paving=parkPaving(plan,kit,batch);
  const fixtures=parkFixtures(cityRef,props,cityPart,marketFixtures,plan,kit,paving,batch);
  const gardens=parkGardens(cityRef,roads,plan,kit,paving,fixtures,batch);
  const sports=parkSports(cityPart,plan,kit,paving,fixtures,gardens,batch);
  const arts=parkArts(plan,kit,paving,fixtures,gardens,batch);
  const markets=parkMarkets(props,plan,kit,paving,fixtures,gardens,batch);
  const {chunksFor, frame, register, roomFor, surfaceYAt}=plan;
  const {Buf, PAL, cyl}=kit;
  const {specAllotment, specCommunityGarden, specCourtyard, specPlaza, specPocketPark, specSetback,
    specSquares, specSteps}=gardens;
  const {specBasketball, specDogPark, specMaze, specPlayground, specSkate, specTennis}=sports;
  const {specArt, specFountain, specOpenCinema, specPool}=arts;
  const {arcadeLot, marketSite, specBikeshare, specCafe, specNewsstands}=markets;
  const SPEC = {
    plaza: specPlaza, squares: specSquares, steps: specSteps,
    courtyard: specCourtyard, setbackgarden: specSetback, pocketpark: specPocketPark,
    communitygarden: specCommunityGarden, allotment: specAllotment, maze: specMaze,
    dogpark: specDogPark, playground: specPlayground,
    basketball: specBasketball, tennis: specTennis, skate: specSkate,
    art: specArt, fountain: specFountain, pool: specPool, opencinema: specOpenCinema,
    tempmarket: function () { marketSite('tempmarket'); },
    market: function () { marketSite('market'); },
    nightmarket: function () { marketSite('nightmarket'); },
    cafe: specCafe, newsstands: specNewsstands, bikeshare: specBikeshare
  };
  function newBuckets() {
    return {
      solid: new Buf(false,true), metal: new Buf(), mark: new Buf(false,true),
      glow: new Buf(), add: new Buf(), water: new Buf(), mesh: new Buf()
    };
  }
  function buildMesh(geo, mat, order, name) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.renderOrder = order;
    return m;
  }
  const MAT_ORDER = { mark: -2, solid: 0, metal: 0, water: 1, mesh: 2, glow: 3, add: 4 };
  const MAT_KEY = { mark: 'flat' };

  function flushChunk(rec) {
    const grp = new THREE.Group();
    grp.name = 'cg:' + rec.cx + ',' + rec.cz;
    for (const key in rec.b) {
      const geo = rec.b[key].geo();
      if (!geo) continue;
      const mat = M[MAT_KEY[key] || key];
      const mesh = buildMesh(geo, mat, MAT_ORDER[key], 'cg:' + key);
      grp.add(mesh);
    }
    group.add(grp);
    // 静态绿地按块固定变换，独立的喷泉组仍逐帧缩放。
    grp.updateMatrixWorld(true);
    grp.matrixWorldAutoUpdate = false;
    // A large market or garden can straddle a chunk boundary. Visibility
    // follows its actual footprint so the stalls are visible on approach.
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const f of rec.items){
      x0=Math.min(x0,f.x0);x1=Math.max(x1,f.x1+1);
      z0=Math.min(z0,f.y0);z1=Math.max(z1,f.y1+1);
    }
    if(Number.isFinite(x0)){
      grp._cullSphere=new THREE.Sphere(
        new THREE.Vector3((x0+x1)*.5,8,(z0+z1)*.5),
        Math.hypot((x1-x0)*.5,18,(z1-z0)*.5)+4
      );
      grp._cullCast=false;
    }
    chunks.push({group:grp,x0,x1,z0,z1});
  }

  function buildJets() {
    if (!batch.jets.length) return;
    const byFid = new Map();
    for (let i = 0; i < batch.jets.length; i++) {
      const j = batch.jets[i];
      let arr = byFid.get(j.fid);
      if (!arr) { arr = []; byFid.set(j.fid, arr); }
      arr.push(j);
    }
    byFid.forEach(function (arr) {
      let gx = 0, gz = 0, gy = 1e9;
      for (let i = 0; i < arr.length; i++) { gx += arr[i].x; gz += arr[i].z; gy = Math.min(gy, arr[i].y); }
      gx /= arr.length; gz /= arr.length;
      const groups = [[], []];
      for (let i = 0; i < arr.length; i++) groups[i % 2].push(arr[i]);
      for (let k = 0; k < 2; k++) {
        if (!groups[k].length) continue;
        const b = new Buf();b.local=true;
        for (let i = 0; i < groups[k].length; i++) {
          const j = groups[k][i];
          /* 局部坐标：柱底在 0，向上 h */
          cyl(b, j.x - gx, j.z - gz, j.r * 1.1, j.r * 0.35, 0, j.h, [0.25, 0.55, 0.7], 5);
        }
        const geo = b.geo();
        if (!geo) continue;
        const mesh = buildMesh(geo, M.add, 5, 'cg:jet');
        const g = new THREE.Group();
        g.position.set(gx, gy, gz);
        g.add(mesh);
        group.add(g);
        jetGroups.push({ owner:arr[0].owner, group: g, phase: arr[0].phase + k * 1.7, x: gx, z: gz, amp: 0.18 + k * 0.05 });
      }
    });
  }

  function build(){
    M=parkMaterials();
    group=new THREE.Group();
    group.name='citygreen3d';
    const paintBuckets=new Map();
    for(const rec of chunksFor(SPEC)){
      const key=(rec.cx>>1)+'|'+(rec.cz>>1);
      if(!paintBuckets.has(key))paintBuckets.set(key,new Buf(true));
      batch.paint=paintBuckets.get(key);
      batch.detail=rec.b=newBuckets();
      for(const f of rec.items){
        batch.random=CityMath.mulberry32(f.seed||1);
        batch.plot=frame(f);
        batch.plot.accent??=PAL.paveWarm;
        if(batch.plot.arcade)arcadeLot(f);
        else SPEC[f.kind](f);
        register(f);
      }
      flushChunk(rec);
    }
    batch.detail=batch.paint=batch.plot=null;
    /* 分块地贴：按 96×96m 空间分格视锥剔除，远景仍然完整保留 */
    const paintMesh=new THREE.Group();
    paintMesh.name = 'cg:paint';
    paintMesh.matrixAutoUpdate = false;
    paintMesh.updateMatrix();
    for (const [pkey, pb] of paintBuckets) {
      const pgeo = pb.geo();
      if (!pgeo) continue;
      const pm = buildMesh(pgeo, M.paint, -3, 'cg:paint:' + pkey);
      pm.castShadow = false;
      pm.receiveShadow = true;
      paintMesh.add(pm);
    }
    if (paintMesh.children.length) group.add(paintMesh);
    buildJets();
    props.setMarketFixtures(marketFixtures);
    group.matrixAutoUpdate = false;
    group.updateMatrix();
    batch.jets.length=0;
    return group;
  }
  function update(dt,eye){
    clock+=dt;
    const t = clock;
    /* 串灯 / 霓虹呼吸 */
    const glowPulse = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(t * 1.6));
    M.glow.color.setScalar(glowPulse);
    M.add.opacity=(.55+.05*Math.sin(t*1.1+.6))*(DAY3.view.lamps);
    /* 水面轻微呼吸 */
    M.water.opacity = 0.79 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.9));
    /* 水柱上下起伏 */
    for (let i = 0; i < jetGroups.length; i++) {
      const jg = jetGroups[i];
      const s = 0.72 + jg.amp * (0.5 + 0.5 * Math.sin(t * 2.1 + jg.phase));
      jg.group.scale.set(1, s, 1);
    }
    /* 分块可见性：细节只留近景，远景只剩全局地贴 */
    const R2=46*46;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const dx=Math.max(c.x0-eye.x,0,eye.x-c.x1),dz=Math.max(c.z0-eye.z,0,eye.z-c.z1);
      const vis = dx * dx + dz * dz < R2;
      if (c.group.visible !== vis) c.group.visible = vis;
    }
    for (let i = 0; i < jetGroups.length; i++) {
      const jg = jetGroups[i];
      const dx = jg.x - eye.x, dz = jg.z - eye.z;
      jg.group.visible = !jg.owner.broken && dx * dx + dz * dz < 105 * 105;
    }
  }
  return {KINDS:Object.keys(SPEC),build,update,surfaceYAt,roomFor};
}
