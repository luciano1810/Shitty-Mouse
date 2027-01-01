// 同一栋普通楼的三种细节等级共享楼体、门洞和损毁状态。
function standardExteriors(city,details,syncOpenings){
  const state={
    chunks:new Map(),byId:new Map(),buildings:[],opaque:[],signAtlases:[],billAtlases:[],
    indoorId:null,time:0,chunkT:0,details,detailDirty:true,shadowDirty:false,
    lastCamX:0,lastCamZ:0,lastCamY:0,lastLevel:-1,farDirty:false
  };
  const options=facadeOptions();
  const geometry=facadeGeometry(options);
  const lettering=facadeLettering();
  const materials=facadeMaterials(state);
  const glazing=facadeGlazing(options,geometry);
  const panels=facadePanels(geometry);
  const entries=facadeEntries(state,geometry,panels);
  const facilities=facadeFacilities(geometry,glazing);
  const fronts=facadeFronts(geometry,panels,entries,facilities);
  const equipment=facadeEquipment(geometry);
  const crowns=facadeCrowns(geometry,panels,equipment);
  const terraces=facadeTerraces(options,geometry,equipment);
  const features=facadeFeatures(options,geometry,panels,equipment);
  const roofs=facadeRoofs(geometry,equipment,crowns,terraces,features);
  const galleries=facadeGalleries(geometry,panels,fronts);
  const detail=facadeDetail(state,syncOpenings,geometry,glazing,panels,facilities,fronts,roofs,galleries);
  const mid=facadeMid(state,geometry,materials,crowns,roofs);
  const blocks=facadeBlocks(state,mid);
  const far=facadeFar(state,materials,geometry,features,roofs);
  const shadows=facadeShadows(state,geometry);
  const levels=facadeLevels(state,options,detail,far);
  const lamps=facadeLamps(state);
  const selection=facadeSelection(state,detail,far,levels,lamps);
  const {CHUNK}=options;
  const {makeBillboardAtlases, makeSignAtlases}=lettering;
  const {makeMaterials}=materials;
  const {buildLOD0}=detail;
  const {makeBuildingGroup, makeChunk}=blocks;
  const {buildFarInstances, flushSkyline, setFarMatrix}=far;
  const {buildCasters, prepareShadows}=shadows;
  const {buildingAt, prewarm, setIndoor, update}=selection;
  function build(){
    if(state.root)return state.root;
    state.root = new THREE.Group();
    state.root.name = 'CB3-city-buildings';
    state.root.matrixAutoUpdate = false;
    state.root.updateMatrix();

    state.buildings=FacadeLayout.buildings(city);
    assignOfficeCrowns(state.buildings);
    const selectFacade=facadeProfiles();
    for(const b of state.buildings){
      // 专属建筑不在这个列表内。通用外壳中的预设高楼、展馆、中庭和楼冠也保留原样。
      b.exposure=StreetExposure.survey(city,b.raw);
      b.farCap=skylineFeature(b);
      b.generatedRoof=!b.farCap&&!b.landmark&&!b.highrise&&!b.raw.liveInterior&&!b.raw.complex;
      if(b.generatedRoof&&b.tiers.length===1&&b.kind!=='parking'&&b.kind!=='factory'&&
        b.style.roof!=='saw'&&!b.raw.planningHall&&!b.raw.legacy&&!b.raw.marketShop)
        b.relief=selectFacade(b.raw);
      b.lod=1;
      b.flickers=[];
      b.signCount=0;
    }
    roofs.assign(state.buildings);
    state.signAtlases = makeSignAtlases(state.buildings);
    state.billAtlases = makeBillboardAtlases(state.buildings);
    state.mats = makeMaterials();

    for (const b of state.buildings){
      state.byId.set(b.id, b);
      const ck = makeChunk(Math.floor(b.cx / CHUNK), Math.floor(b.cz / CHUNK));
      b.chunk = ck;
      ck.buildings.push(b);
      const g = makeBuildingGroup(b);
      ck.group.add(g);
    }
    for (const ck of state.chunks.values()){
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, hMax = 4;
      for (const b of ck.buildings){
        if (b.x0 - 3 < x0) x0 = b.x0 - 3;
        if (b.z0 - 3 < z0) z0 = b.z0 - 3;
        if (b.x1c + 3 > x1) x1 = b.x1c + 3;
        if (b.z1c + 3 > z1) z1 = b.z1c + 3;
        if (b.height + 16 > hMax) hMax = b.height + 16;
      }
      if (x0 <= x1){
        const cx = (x0 + x1) * 0.5, cy = hMax * 0.5, cz = (z0 + z1) * 0.5;
        const r = Math.hypot(x1 - cx, cy, z1 - cz) + 2;
        ck.group._cullSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r);
      }
    }

    buildFarInstances();
    buildCasters();
    return state.root;
  }
  function ruin(id,on){
    const b=buildingAt(id);
    if(!b)return;
    b.ruined=on;
    b.group.visible=!on&&!b.replaced;
    if(on)setFarMatrix(b,false);
    flushSkyline();
    state.shadowDirty=state.detailDirty=true;
  }
  function setReplaced(ids){
    const next=new Set(ids);
    for(const b of state.buildings){
      const hide=next.has(b.id);
      if(!!b.replaced===hide)continue;
      b.replaced=hide;
      if(hide){
        b.group.visible=false;
        setFarMatrix(b,false);
      }
    }
    flushSkyline();
    state.shadowDirty=state.detailDirty=true;
  }
  function falling(b,on){
    b.collapsing=on;
    state.shadowDirty=state.detailDirty=true;
    const chunk=b.chunk;
    chunk.falling=Math.max(0,(chunk.falling||0)+(on?1:-1));
    // 楼冠横向移出原地块时，不能再用直立建筑的分块包围球裁掉它。
    chunk.group._moving=chunk.falling>0;
  }
  function prepareCover(view){
    if(!state.root?.visible)return;
    for(let p=state.root.parent;p;p=p.parent)if(!p.visible)return;
    for(const b of state.opaque){
      if(b.indoor||b.collapsing||b.ruined||b.replaced)continue;
      if(b._farActive){
        const mesh=b.farBatch.mesh;
        if(b.farCover&&mesh.visible&&!BuildingCuts.pierced(mesh))
          VISIBILITY3.wall(b.farCover);
        continue;
      }
      if(!b.group.visible||!b.chunk.visible)continue;
      if(b.lod===0){
        const m=b.frameWall;
        if(!b.streetPanels||!m?.visible||!b.lod0.visible||!b.shell.visible||!m.material.visible||
          m.material.transparent||m.geometry.attributes.position.version||BuildingCuts.pierced(m))continue;
        for(const panel of b.streetPanels)VISIBILITY3.wall(panel.box,panel.nx,panel.nz);
        continue;
      }
      if(b.lod!==1||!b.lod1.visible||BuildingCuts.pierced(b.lod1))continue;
      // 大批次横跨画面边界时，边界外的墙也能证实整块都被挡住。
      if(view.intersectsBox(b.opaqueTier))VISIBILITY3.block(b.opaqueTier);
      else VISIBILITY3.wall(b.opaqueTier);
    }
  }
  return {build,update,setIndoor,falling,prepareCover,prepareShadows,prewarm,buildingAt,ruin,setReplaced,
    windowRows(id,level){
      const b=buildingAt(id);
      if(!b||b.replaced||b.ruined||b.kind==='parking'||b.raw.planningHall)return;
      if(!b.lod0Built){buildLOD0(b);state.detailDirty=true;}
      return b.shell.windowView?.rows.filter(row=>row.level===level);
    },
    rooftop(id){
      const b=buildingAt(id);
      if(!b || b.replaced || b.ruined || b.raw.complex)return null;
      if(!b.lod0Built){buildLOD0(b);state.detailDirty=true;}
      return b.rooftop;
    },
    facadeMaterials(){
      const m=state.mats;
      return m?[m.wall,m.brick,m.glass,m.metal,m.win,m.neon,m.beacon,m.sign[0],m.bill[0],m.lod1['concrete:0']].filter(Boolean):[];
    }
  };
}
