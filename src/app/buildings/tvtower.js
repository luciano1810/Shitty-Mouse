// One permanent shell. Only the active studio owns physical story equipment.
const TVTOWER=(()=>{
  const floors=[['lobby'],['news','studio','desk','copier','paper','sheets','live','pirate'],
    ['edit'],['deck','lookout'],['cafe','tea'],['roof','terrace']];
  let model,owner,paperStart;
  const devices=[['desk','main','counter'],['copier','copier','copier']];
  const layers=level=>model?floors[level].map(k=>model.parts[k]):[];
  function reset(){
    owner=null;
    paperStart=null;
    if(model)for(const [key] of devices)model.parts[key].rotation.set(0,0,0);
  }
  let eastWall;
  function prepareCover(eye,view){
    if(!model||G.inBuilding||!eye?.isPerspectiveCamera||eye.position.y>6)return;
    const {cx,cz}=TVTowerPlan;
    if(Math.abs(eye.position.x-cx)>42||Math.abs(eye.position.z-cz)>42)return;
    const lobby=model.parts.lobby;
    for(let p=lobby;p;p=p.parent)if(!p.visible)return;
    for(const m of lobby.children)if(m._kitBaked&&(!m.visible||!m.material.visible||BuildingCuts.pierced(m)))return;
    // Solid east cheek of the central lift, inside the visible .04 m skin.
    eastWall??=new THREE.Box3(new THREE.Vector3(cx+2.976,.15,cz-2.97),
      new THREE.Vector3(cx+2.994,5.02,cz+2.97));
    if(view.intersectsBox(eastWall))VISIBILITY3.detailWall(eastWall);
  }
  function build(){
    model=tvTowerBuilding(CITY3D);
    reset();
    const {id,cx,cz}=TVTowerPlan;
    for(const q of TVTowerPlan.panels(0)){
      const panel={get broken(){return BuildingDamage.ruined(id)||BuildingDamage.open(id,0,q.x,q.z);}};
      CONTACT3.cityPart(q.cx,q.cz,q.w,.125,0,5.04,q.yaw,false,panel);
    }
    const frame={get broken(){return BuildingDamage.ruined(id);}};
    for(const [z,reach] of [[-2.735,.45],[1.394,.71]])
      CONTACT3.cityPart(cx+9.02+reach/2,cz+z,reach,.165,0,5.04,0,false,frame);
    for(const [z,d] of [[-1.89,1.57],[.75,1.35]])CONTACT3.cityPart(cx+9.14,cz+z,.078,d,0,3,0,false,frame);
    return model.root;
  }
  function bindFurniture(plan){
    const meshes=model.furnishings[plan.level];
    for(const o of plan.objs){
      if(!o.fixtureName)continue;
      const mesh=meshes.get(o.fixtureName);
      if(o.broken){CITYPARTS.remove(mesh);continue;}
      o.residentGeometry=mesh;
      o.fragments=mesh.fragments;
      o.group=mesh.group;
    }
  }
  function activate(plan,active){
    if(!model||plan.level!==1)return;
    if(active){
      if(owner===plan)return;
      owner=plan;
      for(const [key,id,type] of devices){
        const group=model.parts[key];
        group.rotation.set(0,0,0);
        StoryKit.equipment(Chapter3CBD.SITES.tower,id,group,type,plan.floorY,model.equipment[key]);
      }
    }else if(owner===plan){
      for(const [key] of devices)CITYPARTS.unregisterGroup(model.parts[key]);
      owner=null;
    }
  }
  function update(eye){
    if(!model)return;
    const {parts,root}=model,{id,cx,cz}=TVTowerPlan;
    root.visible=!CITYBREACH.ruined(id);
    if(!root.visible)return;
    const indoor=G.inBuilding?.id===id,dist=Math.hypot(eye.x-cx,eye.z-cz);
    const light=(DAY3.view?.lamps||0)*clamp((dist-10)/16,0,1);
    for(const m of model.windows)m.material.emissiveIntensity=light*.41;
    // Keep the silhouette at skyline distance. Window fittings, the newsroom
    // and individual tea settings are only submitted near their own storeys.
    const low=indoor||dist<110&&eye.y<65;
    const high=indoor||dist<125&&eye.y>70;
    parts.lobby.visible=parts.news.visible=parts.edit.visible=dist<235||indoor;
    parts.studio.visible=low;
    parts.live.visible=low&&!Chapter3CBD.towerDone;
    parts.pirate.visible=low&&Chapter3CBD.towerDone;
    // 设备所在楼板损毁时，同步撤销实体和外景，离开再回来也保持损毁状态。
    for(const [key,name] of devices){
      const group=parts[key],intact=StoryKit.equipmentIntact(Chapter3CBD.SITES.tower,name);
      if(!owner)group.visible=low&&intact;
      else if(!intact&&group.visible){
        CITYPARTS.unregisterGroup(group);
        group.visible=false;
      }
    }
    parts.sheets.visible=low&&Chapter3CBD.towerCopyDone;
    parts.paper.visible=low&&Chapter3CBD.towerPaper;
    if(parts.paper.visible){
      paperStart??=G.t;
      const t=G.t-paperStart;
      // 纸团绕地面支点收拢。平移支点会让最后几张纸钻到门厅天花下。
      parts.paper.position.y=TVTowerPlan.heights[1]+.03;
      parts.paper.rotation.y=Math.sin(t*3.8)*.22;
      parts.paper.scale.y=.18+.82*Math.min(1,t*4)*Math.max(.08,1-(t-1.55)*1.11);
    }else paperStart=null;
    parts.lookout.visible=parts.tea.visible=parts.terrace.visible=high;
  }
  return {get root(){return model?.root;},get parts(){return model?.parts;},layers,build,prepareCover,reset,bindFurniture,activate,update};
})();
