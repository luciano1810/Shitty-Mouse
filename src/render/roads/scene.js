// 铺装和桥面按实际顶面索引，灯具、标线和护栏保留独立的细节距离。
function roadScene(city,plan,stats,barriers,cityPart,decks,collapsePier){
  const CHUNK=32;
  const root=new THREE.Group();
  root.name='cityroads20';
  const chunkList=[];
  const topRanges=[];
  function indexTops(geo,surface,first,end,road){
    topRanges.push({geo,surface,first,end,id:road?.id??null});
    RoadSurface.indexTriangles(Treads.triangles(geo),first,end,road);
  }
  const palette=roadPalette();
  const materials=roadMaterials();
  const batches=roadBatches(city,plan,chunkList,stats,barriers,indexTops,cityPart,CHUNK,materials);
  const terrain=roadTerrain(city,plan,stats,indexTops,palette,materials,batches);
  const strips=roadStrips(batches);
  const paths=roadPaths(city,plan,stats,palette,batches,strips);
  const crosswalks=roadCrosswalks(city,plan,stats,strips);
  const streets=roadStreets(city,plan,stats,decks,palette,batches,strips,paths);
  const decksKit=roadRibbons(city,plan,decks,palette,batches,strips);
  const signs=roadSigns(plan,stats,CHUNK,palette,materials,batches,decksKit);
  const supports=roadSupports(plan,stats,collapsePier,palette,batches,decksKit,signs);
  const highways=roadHighways(plan,stats,decksKit,signs,supports);
  const chunks=roadChunks(root,chunkList,stats,materials,batches);
  const {mats}=materials;
  const {baseGroup, finishStreetSurfaces}=batches;
  const {buildBase, buildCoarse}=terrain;
  const {buildEntrancePaths, buildSeamAprons, markQuayEnds}=paths;
  const {buildPolyCrosswalks}=crosswalks;
  const {buildStreets}=streets;
  const {buildSignAtlas}=signs;
  const {buildHighways}=highways;
  const {buildGlow, finalizeChunks}=chunks;
  buildBase();
  buildSignAtlas();
  plan.indexOverhead();
  buildHighways();
  plan.indexStreetFaces();
  buildPolyCrosswalks();
  buildStreets();
  buildEntrancePaths();
  markQuayEnds();
  buildSeamAprons();
  finishStreetSurfaces();
  const coarseMesh=buildCoarse();
  root.add(baseGroup,coarseMesh);
  finalizeChunks();
  const glowMesh=buildGlow();
  const background=baseGroup.children.length+1+(glowMesh?1:0);
  const viewDist=66,bridgeDist=172;
  let lastCamX=0,lastCamZ=0,visTimer=0;
  function updateVisibility(px,pz,wave){
    const moved=Math.hypot(px-lastCamX,pz-lastCamZ);
    if(moved<1.6&&visTimer<.16&&wave===sweeping)return;
    lastCamX=px;lastCamZ=pz;visTimer=0;sweeping=wave;
    let vis = 0, dc = 0;
    for (const ch of chunkList){
      if (!ch.group) continue;
      const dx=(ch.cx+.5)*CHUNK-px,dz=(ch.cz+.5)*CHUNK-pz;
      const limit=Math.max(ch.hasBridge?bridgeDist:viewDist,wave?258:0)+(ch.visible?18:0);
      const v=dx*dx+dz*dz<=limit*limit;
      ch.visible = v;
      ch.group.visible = v;
      if (v){ vis++; dc += ch.meshes.length; }
    }
    stats.visibleChunks=vis;
    stats.drawCalls=dc+background;
  }
  let sweeping;
  updateVisibility(0,0,false);
  function update(dt,camera,state){
    const env=DAY3.view;
    const gain=Math.max(env.lamps,Math.max(0,env.cloud-.76)*1.6);
    mats.glow.opacity=.92*gain;
    if(glowMesh)glowMesh.visible=gain>.005;
    mats.mark.color.setScalar(.72-.34*env.night);
    visTimer+=dt;
    updateVisibility(camera.x,camera.z,!!state.wave);
  }
  function visitTops(visit){
    for(const r of topRanges)visit(r.geo,r.surface,r.first,r.end,r.id);
  }
  stats.chunks=chunkList.length;
  stats.meshes=chunkList.reduce((n,ch)=>n+ch.meshes.length,0);
  stats.viewDistance=viewDist;
  stats.bridgeDistance=bridgeDist;
  return {root,update,visitTops};
}
