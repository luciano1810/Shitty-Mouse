// Native walkthrough. Only the starting street position uses the editor's relocation command.
(()=>{
  const id=PlanningHall.id,errors=[];
  let count=0,it,finished=false,shot='';
  const check=(ok,reason,...detail)=>{
    ++count;
    if(!ok)errors.push('gallery '+reason+' '+JSON.stringify(detail));
    return ok;
  };
  const px=()=>rat.x/TILE,pz=()=>rat.y/TILE;
  const model=n=>ActorModels.tracked.npcs.get(n)?.group;
  const devices=i=>R3.scene.getObjectByName('cityact:indoor')?.children.find(
    g=>g.name.startsWith('cityact:indoor:'+id+'|'+i+'|')&&g.visible&&g.parent.visible);
  const here=i=>G.inBuilding?.id===id&&G.inBuilding.level===i&&!G.inBuilding.riding&&
    Math.abs(CITYGAME.floorBaseY()-3.2*i)<.01;
  function step(dx,dz,door=false){
    const x=px(),z=pz(),y=CITYGAME.floorBaseY();
    rat.ang=Math.atan2(dz,dx);
    rat.vx=dx*2*TILE;rat.vy=dz*2*TILE;
    if(!CITYGAME.moveVertical(.025))CONTACT3.move(rat,rat.vx*.025,rat.vy*.025,11);
    if(door)CITYGAME.update(.025);
    rat.vx=rat.vy=0;
    return [Math.hypot(px()-x,pz()-z),CITYGAME.floorBaseY()-y];
  }
  function* walk(axis,goal,door=false){
    const pos=axis==='x'?px:pz,dir=Math.sign(goal-pos());
    let maxStep=0;
    for(let j=0;j<360&&dir*(goal-pos())>.024;j++){
      const [dist]=step(axis==='x'?dir:0,axis==='x'?0:dir,door);
      maxStep=Math.max(maxStep,dist);
      if(j%8===7)yield;
    }
    return check(Math.abs(pos()-goal)<.075&&maxStep<.115,'walk',axis,goal,px(),pz(),maxStep);
  }
  function* ascend(i){
    const p=CITYGAME.current().plan,s=p.flight;
    if(!(yield* walk('z',s.front+.54))||!(yield* walk('x',s.x-s.mid)))return false;
    const first=devices(i),start=G.npcs.find(n=>model(n)?.visible),src=model(start);
    let jump=0,drop=0,skip=0;
    const go=(dx,dz,until)=>{
      for(let k=0;k<108&&!until();k++){
        const [d,v]=step(dx,dz);
        jump=Math.max(jump,Math.abs(v));drop=Math.max(drop,-v);skip=Math.max(skip,d);
      }
      return until();
    };
    if(!check(go(0,-1,()=>CITYGAME.onStairs()),'enter stair',i,px(),pz()))return false;
    yield;yield;yield;
    const next=devices(i+1),peers=WorldManager.roomActors(id,i+1)?.npcs||[];
    const peer=peers.find(n=>model(n)?.visible),dst=model(peer);
    check(CITYGAME.stairPlan()?.level===i+1&&src&&model(start)===src&&src.visible&&first&&
      devices(i)===first&&next&&dst,'adjacent levels before turn',i,!!src,!!first,!!next,!!dst);
    if(!check(go(0,-1,()=>pz()<s.turn-.41)&&go(1,0,()=>px()-s.x>s.mid-.05)&&go(0,1,()=>pz()>s.front),
        'turn on half landing',i,px(),pz()))return false;
    yield;yield;
    check(dst&&G.npcs.includes(peer)&&model(peer)===dst&&dst.visible&&devices(i+1)===next,
      'same visitor and equipment at landing',i);
    console.log('GALLERY stair',i+1,'to',i+2,'max step',skip,'rise',jump,'drop',drop);
    return check(here(i+1)&&jump<.09&&drop<.001&&skip<.115,'continuous climb',i,skip,jump,drop);
  }
  // Read the same world X/Z and room-local Y ranges used by damage and repair.
  // The label meshes have their own spaces, so only query painted parts.
  function atDetail(owner,x,y,z,r){
    x+=owner.x+owner.w/2;y+=.055;z+=owner.y+owner.h/2;
    for(const {attr,first,end,color} of owner.fragments){
      if(!color)continue;
      const a=attr.array;
      for(let j=first;j<end;j+=3){
        if(Math.abs(a[j]-x)<r&&Math.abs(a[j+1]-y)<r&&Math.abs(a[j+2]-z)<r)return true;
      }
    }
    return false;
  }
  function inspectDetail(i,o){
    if(i===0)for(const side of [-1,1])
      check(atDetail(o,side*1.344,1.159,.611,.008),'ferry mast',side);
    if(i===1){
      const strip=CITY3D.site.runway;
      const points=CITY3D.landforms.flatMap(t=>t.points);
      const extent=j=>points.reduce(([a,b],p)=>[Math.min(a,p[j]),Math.max(b,p[j])],[-70,0]);
      const [l,r]=extent(0),[n,s]=extent(1);
      const k=Math.min((o.w-.41)/(r-l),(o.h-.41)/(s-n));
      const angle=Math.atan2(strip.b[1]-strip.a[1],strip.b[0]-strip.a[0]);
      const dx=.007*Math.cos(angle)-.021*Math.sin(angle),dz=.007*Math.sin(angle)+.021*Math.cos(angle);
      for(const t of [.023,.977]){
        const [x,z]=strip.a.map((a,j)=>(a*(1-t)+strip.b[j]*t)*k);
        check(atDetail(o,x-(l+r)*k/2+dx,.8665,z-(n+s)*k/2+dz,.0005),'runway threshold',t);
      }
    }
    if(i===2)for(let j=-2;j<=2;j++)
      check(atDetail(o,j*.695-.355+.212+.049,1.194,.16,.0115),'wheel of coach',j);
    if(i===3)for(const v of [-.782,0,.782])
      check(atDetail(o,.34,.923,v+.0795,.002),'canal handrail',v);
  }
  function inspectFloor(i){
    const p=CITYGAME.current().plan,objects=p.objs.filter(o=>o.galleryTitle);
    const roster=RoomShifts.current()?.members||[],targets=CITYACT.listIndoor(p);
    const exhibit=objects.find(o=>o.diorama);
    check(p.programLabel===PlanningHall.halls[i]&&exhibit?.diorama===['harbour','bay','rail','district'][i],
      'floor identity',i,p.programLabel,exhibit?.diorama);
    check(objects.length===[7,4,7,9][i]&&objects.every(o=>o.wreckKey&&o.breakable&&o.family==='room'&&
      o.fragments?.length&&o.roomBounds&&p.slots[o.roomSlot]===o),'furniture and damage bindings',i,
      objects.filter(o=>!o.fragments?.length||!o.roomBounds).map(o=>o.kind));
    check(CONTACT3.blocked((exhibit.x+exhibit.w*.5)*TILE,(exhibit.y+exhibit.h*.5)*TILE,10,0,.24),
      'solid plinth',i);
    inspectDetail(i,exhibit);
    check(!R3.scene.getObjectByName('地标机关 · dino_stand'),'no unrelated landmark',i);
    check(p.activities.length===4&&p.activities.every(a=>targets.some(t=>t.ref.form==='gallery'&&
      t.ref.variant.key===a.theme&&t.ref.wreckKey&&t.ref.pivot?.parent&&
      Math.hypot(t.x/TILE-p.x0-a.cx,t.y/TILE-p.y0-a.cy)<.001)),'four mounted activities',i);
    check(roster.length===[4,4,3,4][i]&&roster.every(n=>n.shiftDoor&&RoomShifts.during(n.dutyHours,720)&&
      !RoomShifts.during(n.dutyHours,1300)),'staff and visitor roster',i,roster.map(n=>n.kindName));
    if(i===3)check(roster.filter(n=>n.post?.seat?.obj?.kind==='chair'&&n.post.table?.kind==='desk'&&
      n.post.task==='edit'&&n.post.seat.obj===p.slots[n.post.seat.obj.roomSlot]).length===2,
      'designer workstations',roster.map(n=>[n.kindName,n.post?.seat?.obj?.kind]));
    if(i===3)for(const n of roster.filter(n=>n.post?.task==='edit')){
      const {table,seat}=n.post;
      const u=seat.obj.x+.5-table.x-table.w/2;
      const v=seat.obj.y+.5-table.y-table.h/2-seat.keyReach;
      for(const s of [-1,1])check(atDetail(table,u+s*.107,seat.keyY-.055,v,.021),
        'designer can reach keyboard',u,v,s);
    }
    const props=TideDynamics.nearProps(712,p.floorY,524,15,id+':'+i);
    check(props.length===1&&props[0].family==='loose','inventory',i,props.length);
    console.log('GALLERY floor',i+1,p.programLabel,'objects',objects.length,'roster',roster.map(n=>n.kindName).join('/'),
      'activities',p.activities.length,'loose',props.length);
  }
  function* route(){
    PlayInput.clear();G.evt=null;G.evtNext=999;
    VisualSettings.setHour(12.5);
    const b=CITY3D.getBuilding(id);
    check(b.planningHall&&b.liveInterior&&b.w===16&&b.d===12&&b.height===12.8&&b.x0===704&&b.y0===518,
      'building and location');
    const west=CITY3D.getBuilding(HospitalPlan.wing);
    check(west?.hospitalWest&&west.x0===696&&west.y0===543&&west.w===18&&west.d===19,'old lot to hospital');
    CITYGAME.goto(710,530);rat.ang=-Math.PI/2;C3.snap();
    for(let i=0;i<18;i++)yield;
    const door=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref?.building?.id===id);
    if(!check(door&&CITYGAME.useTarget(door),'open south door',px(),pz()))return;
    for(let i=0;i<20;i++)yield;
    const foyer=devices(0),people=WorldManager.concourse()?.state?.npcs||[];
    if(!(yield* walk('z',528.7,true))||!check(here(0),'walk into gallery',px(),pz()))return;
    check(foyer&&foyer===devices(0)&&people.some(n=>G.npcs.includes(n)),'keep lobby through doorway',!!foyer,people.length);
    for(let i=0;i<4;i++){
      for(let j=0;j<5;j++)yield;
      inspectFloor(i);
      for(const j of [i-1,i+1])if(j>=0&&j<4){
        const view=R3.scene.getObjectByName('wreck:room:'+id+':'+j);
        check(view&&view.visible&&view.getObjectByName('ci3:furniture-group'),'stair view is furnished',i,j);
      }
      if(i===3){
        const cam=new THREE.PerspectiveCamera(58,1.5,.055,1200);
        cam.position.set(712.1,11.44,523.65);cam.lookAt(715.51,10.73,519.39);cam.updateMatrixWorld(true);
        Tide.inspectionCamera=cam;Tide.editorPreview=true;
        for(let k=0;k<9;k++)yield;
        yield 'studio';
        Tide.inspectionCamera=null;Tide.editorPreview=false;C3.snap();
      }
      if(i<3&&!(yield* ascend(i)))return;
    }
    const g=CITYGAME.current().plan.lift;
    if(!(yield* walk('z',522.65))||!(yield* walk('x',g.x))||!(yield* walk('z',g.front+.49)))return;
    if(!check(CITYGAME.useLift(),'call lift'))return;
    for(let i=0;i<190&&CITYGAME.liftState()?.phase!=='open';i++)CITYGAME.updateVertical(.05);
    if(!(yield* walk('z',g.z))||!check(CITYGAME.liftState()?.canChoose&&CITYGAME.enterFloor(0),'board lift'))return;
    let last=CITYGAME.floorBaseY(),rise=0,shift=0;
    const start=[px(),pz()];
    for(let i=0;i<260&&G.inBuilding.riding;i++){
      CITYGAME.updateVertical(.05);
      const y=CITYGAME.floorBaseY();
      rise=Math.max(rise,y-last);last=y;
      shift=Math.max(shift,Math.hypot(px()-start[0],pz()-start[1]));
      if(i%9===2)yield;
    }
    if(!check(here(0)&&rise<.001&&shift<.01,'lift descent',last,rise,shift))return;
    if(!(yield* walk('z',522.65))||!(yield* walk('x',710.5))||!(yield* walk('z',529.46,true)))return;
    for(let i=0;i<16;i++)yield;
    if(!CITYGAME.doorState().target){
      const gate=CITYGAME.interactables().find(t=>t.kind==='exit'||t.kind==='building');
      if(gate)CITYGAME.useTarget(gate);
    }
    yield* walk('z',530.78,true);
    check(!G.inBuilding,'return to the street',px(),pz());
  }
  Tide.inspect=()=>{
    rat.inv=90;
    try{it??=route();const state=it.next();finished=state.done;shot=state.value||'';}
    catch(e){errors.push(String(e)+' '+String(e.stack).slice(0,460));finished=true;}
  };
  Tide.readback=()=>({count,errors:errors.splice(0),finished,shot});
})();
