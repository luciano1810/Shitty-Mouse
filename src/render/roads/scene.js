// 铺装和桥面按实际顶面索引。灯具近照查询与道路渲染分块相互独立。
function roadScene(city,plan,stats,barriers,cityPart,decks,collapsePier){
  const CHUNK=64,LAMP_CELL=32;
  const root=new THREE.Group();
  root.name='cityroads20';
  const chunkList=[];
  const topRanges=[];
  function indexTops(geo,surface,first,end,road){
    topRanges.push({geo,surface,first,end,id:road?.id??null});
    RoadSurface.indexTriangles(Treads.triangles(geo),first,end,road);
  }
  // 以灯头而非灯杆分格。查询只读相邻格，镜头外的近灯也能照进画面。
  const lampCells=new Map();
  const lampKey=(i,j)=>i+','+j;
  function indexLamp(b){
    const key=lampKey(Math.floor(b.x/LAMP_CELL),Math.floor(b.z/LAMP_CELL));
    let cell=lampCells.get(key);
    if(!cell)lampCells.set(key,cell=[]);
    cell.push(b);
  }
  function nearLights(x,z,visit){
    const r=16;
    for(let j=Math.floor((z-r)/LAMP_CELL);j<=Math.floor((z+r)/LAMP_CELL);j++)
      for(let i=Math.floor((x-r)/LAMP_CELL);i<=Math.floor((x+r)/LAMP_CELL);i++){
        const cell=lampCells.get(lampKey(i,j));
        if(!cell)continue;
        for(const b of cell){
          if(b.owner?.broken || b.owner?._hidden || (b.x-x)**2+(b.z-z)**2>r*r)continue;
          visit(b);
        }
      }
  }
  const palette=roadPalette();
  const materials=roadMaterials();
  const batches=roadBatches(city,plan,chunkList,stats,barriers,indexTops,cityPart,CHUNK,materials,indexLamp);
  const terrain=roadTerrain(city,plan,indexTops,palette,materials,batches);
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
  // Unnamed foundation/plaza patches and the distant map lie immediately
  // below the atrium floor. The building's support cuts also pierce them.
  root.userData.gradeCover=[coarseMesh,...baseGroup.children.filter(m=>m.isMesh&&!m.name)];
  finalizeChunks();
  const glowMesh=buildGlow();
  const background=baseGroup.children.length+1+(glowMesh?1:0);
  function cull(view,camera){
    let vis = 0, dc = 0;
    for (const ch of chunkList){
      if(!ch.bounds)continue;
      ch.group.visible=view.intersectsBox(ch.bounds)&&!VISIBILITY3.covered(ch.bounds,camera);
      if(ch.group.visible){vis++;dc+=ch.meshes.length;}
    }
    stats.visibleChunks=vis;
    stats.drawCalls=dc+background;
  }
  function update(){
    const env=DAY3.view;
    const gain=env.street;
    mats.glow.opacity=.92*gain;
    if(glowMesh)glowMesh.visible=gain>.005;
    mats.mark.color.setScalar(.72-.34*env.night);
  }
  function visitTops(visit){
    for(const r of topRanges)visit(r.geo,r.surface,r.first,r.end,r.id);
  }
  stats.chunks=chunkList.length;
  stats.meshes=chunkList.reduce((n,ch)=>n+ch.meshes.length,0);
  return {root,update,cull,visitTops,nearLights};
}
