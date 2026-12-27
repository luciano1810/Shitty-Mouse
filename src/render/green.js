// 48 米一块做近景，96 米一块铺地面。喷泉使用单独的动画挂点。
function parkScene(cityRef,props,roads,cityPart){
  const marketFixtures=[],chunks=[],jetGroups=[];
  const batch={jets:[],close:new Map()};
  // Keep leaf clusters, spokes and small fittings local to their own plot.
  // The main 48 m batches retain the silhouette beyond the close-up range.
  batch.fine=(x,z)=>{
    const i=Math.floor(x/12),j=Math.floor(z/12),key=i+j*2048;
    let item=batch.close.get(key);
    if(!item){item={buf:new kit.Buf(false,true)};batch.close.set(key,item);}
    return item.buf;
  };
  // 细节按最大可见范围入桶，使用成品包围球而非地块原点。镜头越界或换区
  // 时旧桶也要更新一次，重叠部分仍保留 11/14 米的进入和离开阈值。
  const closeBins=new Map(),empty=[];
  let close=empty;
  function indexDetail(mesh){
    const {center,radius}=mesh.geometry.boundingSphere,r=radius+14;
    for(let i=Math.floor((center.x-r)/48);i<=Math.floor((center.x+r)/48);i++)
      for(let j=Math.floor((center.z-r)/48);j<=Math.floor((center.z+r)/48);j++){
        const key=i+j*2048;
        let bin=closeBins.get(key);
        if(!bin)closeBins.set(key,bin=[]);
        bin.push(mesh);
      }
  }
  function showDetails(bin,eye){
    for(const mesh of bin){
      const sphere=mesh.geometry.boundingSphere;
      const r=sphere.radius+(mesh.visible?14:11);
      mesh.visible=sphere.center.distanceToSquared(eye)<r*r;
    }
  }
  let M,group,clock=0;
  const plan=parkPlots(cityRef,props,roads);
  const kit=parkKit(cityPart,plan,batch);
  const paving=parkPaving(plan,kit,batch);
  const fixtures=parkFixtures(cityRef,props,cityPart,marketFixtures,plan,kit,paving,batch);
  const gardens=parkGardens(cityRef,roads,plan,kit,paving,fixtures,batch);
  const sports=parkSports(cityPart,plan,kit,paving,fixtures,gardens,batch);
  const specPlayground=parkPlayground(plan,kit,paving,fixtures,gardens,batch);
  const arts=parkArts(plan,kit,paving,fixtures,gardens,batch);
  const markets=parkMarkets(props,plan,kit,paving,fixtures,gardens,batch);
  const {chunksFor, frame, register, roomFor, surfaceYAt}=plan;
  const {Buf, PAL, cyl}=kit;
  const {specAllotment, specCommunityGarden, specCourtyard, specPlaza, specPocketPark, specSetback,
    specSquares, specSteps}=gardens;
  const {specBasketball, specDogPark, specMaze, specSkate, specTennis}=sports;
  const {specArt, specFountain, specOpenCinema, specPool}=arts;
  const {arcadeLot, marketSite, specBikeshare, specCafe, specNewsstands}=markets;
  const SPEC = {
    plaza: ()=>specPlaza(markets.arcadeCounter), squares: specSquares, steps: specSteps,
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
      if(rec.forecourt&&(key==='solid'||key==='mark'))mesh.userData.farLOD=true;
      grp.add(mesh);
    }
    batch.fittings?.finish(grp);
    batch.fittings=null;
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
    chunks.push({group:grp,x0,x1,z0,z1,reach:rec.forecourt?128:46});
  }

  // 每个出水口以自身标高为缩放原点。侧喷两端落在水面，主喷口固定在上盘。
  function buildJets(){
    for(const j of batch.jets){
      const jet=(b,y,phase)=>{
        const mesh=buildMesh(b.geo(),M.water,1,'cg:jet');
        mesh.matrixAutoUpdate=true;
        mesh.position.set(j.x,y,j.z);
        group.add(mesh);
        jetGroups.push({owner:j.owner,group:mesh,phase,x:j.x,z:j.z,amp:.28});
      };
      const blue=[.071,.538,.78],white=[.71,.94,1];
      // 沿抛物线的切线转动截面；主喷散开成水滴，外围水束完整落入涟漪。
      function stream(buf,a,start,end,rise,radius,stop=1){
        const c=Math.cos(a),s=Math.sin(a),run=end-start;
        let prev;
        for(let i=0;i<=10;i++){
          const t=i/10*stop,r=start+run*t,y=4*rise*t*(1-t),w=radius*(1-.47*t);
          const dy=4*rise*(1-2*t),len=Math.hypot(dy,run),ring=[];
          for(let l=0;l<5;l++){
            const b=TAU*l/5,d=w*Math.sin(b)/len,h=w*Math.cos(b);
            ring.push([(r-d*dy)*c-h*s,y+d*run,(r-d*dy)*s+h*c]);
          }
          if(prev)for(let l=0;l<5;l++){
            const n=(l+1)%5;
            kit.quad(buf,prev[l],ring[l],ring[n],prev[n],l===1?white:blue);
          }
          prev=ring;
        }
        if(stop<1)for(let i=1;i<=4;i++){
          const t=stop+(1-stop)*i/4,r=start+run*t;
          cyl(buf,r*c,r*s,.012,.005,4*rise*t*(1-t),.018+i*.007,i%2?white:blue,5);
        }
      }
      const spray=new Buf();spray.local=true;
      cyl(spray,0,0,.034,.009,0,.83,blue,8);
      cyl(spray,0,0,.013,.005,.858,.045,white,5);
      for(let k=0;k<6;k++)
        stream(spray,k*TAU/6,.029,.254+.058*(k%2),.47+.115*(k%3),.018,.62+.06*(k%3));
      jet(spray,j.nozzle,j.phase);
      if(!j.reach)continue;
      const arcs=new Buf();arcs.local=true;
      const source=Math.max(.512,j.reach-.62);
      for(let k=0;k<8;k++)
        stream(arcs,TAU*k/8,source,j.reach,.78+.12*(k%2),.028);
      jet(arcs,j.y,j.phase+1.7);
    }
  }
  function build(){
    M=parkMaterials();
    group=new THREE.Group();
    group.name='citygreen3d';
    const paintBuckets=new Map();
    for(const rec of chunksFor(SPEC)){
      const key=rec.forecourt||(rec.cx>>1)+'|'+(rec.cz>>1);
      if(!paintBuckets.has(key))paintBuckets.set(key,new Buf(true));
      batch.paint=paintBuckets.get(key);
      if(rec.forecourt)batch.paint.forecourt=true;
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
    closeBins.clear();close=empty;
    for(const item of batch.close.values()){
      const geo=item.buf.geo();
      if(!geo)continue;
      const mesh=buildMesh(geo,M.solid,0,'cg:foliage-and-fittings');
      mesh.visible=false;group.add(mesh);
      indexDetail(mesh);
    }
    batch.close.clear();
    /* 分块地贴：按 96×96m 空间分格视锥剔除，远景仍然完整保留 */
    const paintMesh=new THREE.Group();
    paintMesh.name = 'cg:paint';
    paintMesh.matrixAutoUpdate = false;
    paintMesh.updateMatrix();
    for (const [pkey, pb] of paintBuckets) {
      const pgeo = pb.geo();
      if (!pgeo) continue;
      const pm = buildMesh(pgeo, M.paint, -3, 'cg:paint:' + pkey);
      if(pb.forecourt)pm.userData.farLOD=true;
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
    const next=closeBins.get(Math.floor(eye.x/48)+Math.floor(eye.z/48)*2048)||empty;
    if(close!==next)showDetails(close,eye);
    close=next;
    showDetails(close,eye);
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const dx=Math.max(c.x0-eye.x,0,eye.x-c.x1),dz=Math.max(c.z0-eye.z,0,eye.z-c.z1);
      const vis = dx * dx + dz * dz < c.reach*c.reach;
      if (c.group.visible !== vis) c.group.visible = vis;
    }
    for (let i = 0; i < jetGroups.length; i++) {
      const jg = jetGroups[i];
      const dx = jg.x - eye.x, dz = jg.z - eye.z;
      jg.group.visible = !jg.owner.broken && dx * dx + dz * dz < 46 * 46;
    }
  }
  return {KINDS:Object.keys(SPEC),build,update,surfaceYAt,roomFor};
}
