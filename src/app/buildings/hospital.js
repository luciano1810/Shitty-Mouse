// 医院主体、连廊和两套核心筒常驻。进入、回望、换层都复用原网格。
const HOSPITAL=(()=>{
  let models;
  const at=id=>models?.get(id);
  // Use only the first real floor above the street. Inscribe the slab
  // inside the rounded perimeter, leaving stair and lift shafts open.
  function prepareCover(eye,view){
    if(!models||G.inBuilding||!eye?.isPerspectiveCamera||eye.position.y>5)return;
    const {cx,cz,levels,west,east}=HospitalPlan;
    if(Math.abs(eye.position.x-cx)>48||Math.abs(eye.position.z-cz)>43)return;
    for(const m of models.values()){
      const w=m.b.hospitalWest,group=m.parts[w?'W1':'E1'];
      if(!m.root.visible||!group?.visible||!m.root.parent||BuildingDamage.ruined(m.b.id))continue;
      if(group.children.some(o=>o._kitBaked&&(!o.visible||!o.material.visible||BuildingCuts.pierced(o))))continue;
      if(!m.floorCover){
        m.floorCover=[];
        const [x,z,width,d,r]=w?west:east;
        const a=width/2-r*.31-.13,b=d/2-r*.31-.13,y=levels[1]-.14;
        const holes=HospitalPlan.cuts(w,1).map(([l,,h])=>[l[0]-.04,l[1]-.04,h[0]+.04,h[1]+.04]);
        slabPanels3(x-a,z-b,x+a,z+b,holes,(l,t,u,v)=>{
          m.floorCover.push(VISIBILITY3.slab([[cx+l,y,cz+t],[cx+u,y,cz+t],[cx+u,y,cz+v],[cx+l,y,cz+v]]));
        });
      }
      for(const slab of m.floorCover)VISIBILITY3.blockSlab(slab,view);
    }
  }
  function mount(city,id){
    models??=hospitalBuilding(city,CI3.hospitalCore);
    const model=at(id),w=model.b.hospitalWest;
    const owner={get broken(){return BuildingDamage.ruined(id);}};
    for(const q of HospitalPlan.panels(w,0)){
      const panel={get broken(){return owner.broken||BuildingDamage.open(id,0,q.x,q.z);}};
      CONTACT3.cityPart(q.cx,q.cz,q.w,.105,0,5.04,q.yaw,false,panel);
    }
    const add=(x,z,width,d,low,h,yaw=0,round=false)=>CONTACT3.cityPart(x,z,width,d,low,h,yaw,round,owner);
    hospitalFront(w,add);
    const {cx,cz}=HospitalPlan;
    for(const x of w?[-18.33,-9.42]:[1.3,6.02,13.38,17.91])
      add(cx+x,cz-(w?11.02:11.37),.35,.35,0,5.15,0,true);
    for(const [x,z,width] of w?[[-17.81,-10.8,2.2],[-8.49,-10.65,2.81]]:[[15.73,-11.42,3.77],[19.1,-10.41,1.47]])
      add(cx+x,cz+z,width,.95,0,.65);
    return model.root;
  }
  function bindFurniture(p){
    const m=at(p.buildingId);
    p.slabs.push(...m.cores[p.level].slabs);
    const meshes=m.furnishings[p.level];
    for(const o of p.objs){
      if(!o.fixtureName)continue;
      const mesh=meshes.get(o.fixtureName);
      if(o.broken){CITYPARTS.remove(mesh);continue;}
      o.residentGeometry=mesh;
      o.fragments=mesh.fragments;
      o.group=mesh.group;
    }
  }
  function update(eye){
    if(!models)return;
    const current=CITYGAME.current(),door=CITYGAME.doorState();
    for(const [id,m] of models){
      m.root.visible=!CITYBREACH.ruined(id);
      if(!m.root.visible)continue;
      const dist=Math.hypot(eye.x-m.b.cx,eye.z-m.b.cy);
      const light=(DAY3.view?.lamps||0)*clamp((dist-12)/19,0,1);
      for(const {node,warm} of m.windows)node.material.emissiveIntensity=light*(warm?.51:.058);
      m.door.visible=!(door.visible&&door.building===id)&&!CITYDAMAGE.destroyed('door:'+id);
      for(const [i,core] of m.cores.entries()){
        const here=current?.building.id===id&&current.level===i;
        if(core.doors)core.doors.visible=!here||current.built.group.getObjectByName('ci3:lift-shell')?.visible;
      }
      if(m.theatres.length){
        const team=WorldManager.roomActors(id,3)?.npcs;
        for(const [index,sign] of m.theatres.entries()){
          const busy=team?.some(n=>n.post?.theatre===index&&n.post.type==='surgeon'&&HospitalCare.attending(n));
          sign.active.visible=!!busy;
          sign.idle.visible=!busy;
        }
      }
      if(!m.b.hospitalWest)for(let i=1;i<=HospitalPlan.gardenLevel;i++)
        m.parts['B'+i].visible=!CITYBREACH.ruined(HospitalPlan.wing);
    }
  }
  function walls(id){
    const out=[];
    for(const [tag,g] of Object.entries(at(id)?.parts||{}))
      if(tag.startsWith('skin'))g.traverse(m=>{if(m.isMesh)out.push(m);});
    return out;
  }
  return {east:(scene,city)=>mount(city,HospitalPlan.id),west:(scene,city)=>mount(city,HospitalPlan.wing),
    at,walls,bindFurniture,update,prepareCover};
})();

