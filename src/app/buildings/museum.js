const MUSEUM=(()=>{
  let model,owner,started,progress=0,door=0,leap=0,lectern;
  const {id,cx,cz,gates}=MuseumPlan;
  const exhibits=['fossil','lectern','supports','legs','skull','spine0','spine1','spine2','spine3','spine4'];
  function layers(level){
    if(!model)return [];
    const extras=level===0?['doors','whale']:level===1?exhibits:level===2?['mouse']:level===3?['roof']:[];
    return ['floor'+(level+1),'landing'+level,'fit'+(level+1),'wall'+(level+1),...extras].map(k=>model.parts[k]);
  }
  function walls(){
    return model?['wall1','wall2','wall3','wall4','skin'].map(k=>model.parts[k]):[];
  }
  function slide(k,broken){
    if(!model)return;
    door=k;
    for(const s of [-1,1]){
      const m=model.parts['slide'+s];
      m.position.x=s*k*(gates[0].width/2-.96);
      m.visible=!broken;
    }
  }
  function reset(){
    owner=null;lectern=null;started=null;progress=leap=0;slide(0,false);
    if(model){
      model.parts.lectern.rotation.set(0,0,0);
      model.parts.lectern.visible=true;
      model.fall(0);
    }
  }
  function build(){
    model=museumBuilding();
    reset();
    const frame={get broken(){return BuildingDamage.ruined(id);}};
    for(const q of MuseumPlan.panels(0)){
      const pane={get broken(){return frame.broken||BuildingDamage.open(id,0,q.x,q.z);}};
      CONTACT3.cityPart(q.cx,q.cz,q.w,.111,0,4.52,q.yaw,false,pane);
    }
    // 低檐外缘沿设计稿的内外两圈分三道取样，步道和两处入口的净高仍由原剖面决定。
    const ring=MuseumPlan.ring;
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length,lo=Math.min(model.levels[i][0],model.levels[j][0]);
      if(lo>2.75)continue;
      const [x,z]=ring[i],[a,v]=ring[j],yaw=-Math.atan2(v-z,a-x);
      const width=Math.hypot(a-x,v-z)+.038;
      for(let k=0;k<=6;k++){
        const u=k/6;
        CONTACT3.cityPart(cx+(x+a)*.5*(.997-.053*u),cz+(z+v)*.5*(.992-.121*u),width,.274,lo,4.59-lo,yaw,false,frame);
      }
    }
    for(const gate of gates)for(const s of [-1,1]){
      CONTACT3.cityPart(gate.cx+s*(gate.width/2-.48),gate.cz,.99,.13,0,3.19,0,false,frame);
      CONTACT3.cityPart(gate.cx+s*gate.width/2,gate.cz,.155,.33,0,4.36,0,false,frame);
    }
    for(const [x,z] of MuseumPlan.art)CONTACT3.cityPart(cx+x,cz+z,1.28,1.28,0,1.71,0,true,frame);
    for(const [x,z] of MuseumPlan.lamps)CONTACT3.cityPart(cx+x,cz+z,.18,.18,0,.81,0,true,frame);
    for(const [x,z,a] of MuseumPlan.beds)for(let i=-6;i<=6;i++){
      const u=i/6.5;
      CONTACT3.cityPart(cx+x+u*(a+.07),cz+z,(a+.07)/6.5+.01,1.68*Math.sqrt(1-u*u),0,.54,0,false,frame);
    }
    // 长期保留电梯井，只有开门的楼层用活动轿门接管同一副厅门的位置。
    const b=CITY3D.getBuilding(id);
    model.landings=b.floors.map((f,l)=>{
      CI3.museumLights(model.root,FloorPlans.generate(b,l),cx,cz);
      return model.parts['landing'+l];
    });
    return model.root;
  }
  function bindFurniture(plan){
    const list=model.furnishings[plan.level];
    for(const o of plan.objs){
      if(!o.fixtureName)continue;
      const mesh=list.get(o.fixtureName);
      if(o.broken){CITYPARTS.remove(mesh);continue;}
      o.residentGeometry=mesh;o.fragments=mesh.fragments;o.group=mesh.group;
    }
    plan.folded=progress>=.36;
  }
  function activate(plan,active){
    if(!model||plan.level!==1)return;
    const main=model.parts.lectern;
    if(active){
      if(owner===plan)return;
      owner=plan;
      main.rotation.set(0,0,0);
      lectern=StoryKit.equipment(Chapter45MirrorMetro.SITES.museum,'main',main,'counter',plan.floorY,model.equipment);
      poseContacts();
    }else if(owner===plan){
      CITYPARTS.unregisterGroup(main);
      owner=lectern=null;leap=0;
    }
  }
  function poseContacts(){
    if(!owner)return;
    owner.folded=progress>=.36;
    model.contactPose(owner);
    const cap=lectern?.contacts.find(p=>p.disc&&Math.abs(p.hw-.21)<.003);
    if(cap){
      cap.high=.868-.079*clamp((progress-.245)*19,0,1);
      cap.low=cap.high-.136;
    }
  }
  function pounce(){
    if(!owner||!lectern||G.inBuilding?.riding||rat.jumpVy>.1||rat.jumpY>1.25)return;
    // 不写玩家坐标。起跳和随后的落脚均由正常重力、墙面、台面与胶囊碰撞处理。
    playerSupport();
    rat.jumpBuf=rat.dashT=rat.glideT=0;
    rat.jumpVy=rat.jumpY>.65?3.98:6.74;
    leap=.565;
  }
  function steer(dt){
    if(leap<=0||dt<=0)return;
    if(!owner||G.inBuilding.riding||G.fall){leap=0;return;}
    const dx=(cx+MuseumPlan.button[0])*TILE-rat.x,dz=(cz+MuseumPlan.button[1])*TILE-rat.y;
    const scale=Math.max(.05,leap,Math.hypot(dx,dz)/(6.35*TILE));
    rat.vx=dx/scale;rat.vy=dz/scale;
    if(Math.hypot(dx,dz)>1)rat.ang=Math.atan2(dz,dx);
    leap=Math.max(0,leap-dt);
    if(!leap)rat.vx=rat.vy=0;
  }
  function update(eye,dt){
    if(!model)return;
    const {root,parts}=model;
    root.visible=!CITYBREACH.ruined(id);
    if(!root.visible)return;
    const here=G.inBuilding?.id===id;
    const light=(DAY3.view?.lamps||0)*clamp((Math.hypot(eye.x-cx,eye.z-cz)-10)/16,0,1);
    for(const m of model.glass){
      m.emissiveIntensity=light*.32;
      const day=here?.225:m.dayOpacity;
      m.opacity=day+(.21-day)*(DAY3.view?.lamps||0);
    }
    const floor=here?CITYGAME.current()?.plan:null;
    for(const [i,landing] of model.landings.entries())
      landing.visible=i!==floor?.level||!!floor.liftAway||
        Math.abs(CITYGAME.elevatorRig().group.position.y-floor.floorY)>2.55;
    const stage=Chapter45MirrorMetro;
    const intact=StoryKit.equipmentIntact(stage.SITES.museum,'main');
    if(!intact&&parts.lectern.visible)CITYPARTS.unregisterGroup(parts.lectern);
    parts.lectern.visible=intact;
    if((stage.museumDone||!intact)&&progress<1){
      started??=G.t;
      progress=clamp((G.t-started)/1.93,0,1);
      model.fall(progress);
      poseContacts();
    }
    if(CITYGAME.doorState().building!==id&&door){
      const broken=CITYDAMAGE.destroyed('door:'+id);
      slide(broken?1:Math.max(0,door-2.62*dt),broken);
    }
  }
  return {get root(){return model?.root;},get parts(){return model?.parts;},get progress(){return progress;},
    build,reset,bindFurniture,activate,update,slide,layers,walls,pounce,steer};
})();
