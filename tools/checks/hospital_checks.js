// Only loaded by check_hospital.py in an isolated copy. Set up each approach,
// then use real door, collision, stair, room, lift and cargo paths.
(()=>{
  const {id,wing,levels,main,outpatient,emergency,bridge}=HospitalPlan;
  const errors=[];
  let it,count=0,finished=false,shot='';
  const at=(key,i)=>G.inBuilding?.id===key&&G.inBuilding.level===i&&
    !G.inBuilding.riding&&Math.abs(CITYGAME.floorBaseY()-levels[i])<.001;
  const check=(ok,label,...context)=>{
    count++;
    if(!ok)errors.push(label+' '+JSON.stringify(context));
  };
  const pos=()=>[rat.x/TILE,rat.y/TILE,CITYGAME.floorBaseY()];
  const current=()=>CITYGAME.current()?.plan;
  function stand(x,z,ang=Math.PI/2){
    rat.x=x*TILE;rat.y=z*TILE;rat.ang=ang;
    rat.vx=rat.vy=rat.jumpY=rat.jumpVy=rat.dashT=0;
    rat.path=[];C3.snap();
  }
  function* settle(n=4){for(let i=0;i<n;i++)yield;}
  function* view(name,a,b,fov=60,section=false){
    if(a){
      const cam=new THREE.PerspectiveCamera(fov,1.6,section?150:.05,section?340:1600);
      cam.position.set(a[0]+718,a[1],a[2]+556);
      cam.lookAt(b[0]+718,b[1],b[2]+556);
      cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;Tide.editorPreview=true;
    }else{
      Tide.inspectionCamera=null;Tide.editorPreview=false;C3.snap();
    }
    yield* settle(8);
    yield name;
    Tide.inspectionCamera=null;Tide.editorPreview=false;
  }
  function* exterior(name,yaw,angle,y,span,d){
    const r=d*Math.cos(angle);
    yield* view(name,[r*Math.sin(yaw),y+d*Math.sin(angle),r*Math.cos(yaw)-.6],[0,y,-.6],
      360/Math.PI*Math.atan(span/(2*d)));
  }
  let step=0,vertical=0;
  function walk(dx,dz,steps,update=false){
    rat.ang=Math.atan2(dz,dx);
    for(let j=0;j<steps;j++){
      const [x,z,y]=pos();
      rat.vx=dx*2*TILE;rat.vy=dz*2*TILE;
      if(!CITYGAME.moveVertical(.025))CONTACT3.move(rat,rat.vx*.025,rat.vy*.025,11);
      if(update)CITYGAME.update(.025);
      step=Math.max(step,Math.hypot(rat.x/TILE-x,rat.y/TILE-z));
      vertical=Math.max(vertical,Math.abs(y-CITYGAME.floorBaseY()));
    }
    rat.vx=rat.vy=0;
  }
  const fixtureGroup=(id,level)=>R3.scene.getObjectByName('cityact:indoor')?.children.find(
    g=>g.name.startsWith('cityact:indoor:'+id+'|'+level+'|')&&g.visible&&g.parent.visible);
  const loose=(key,i)=>TideDynamics.nearProps(key===wing?705:728,levels[i],554,21,key+':'+i);
  function inventory(){
    const p=current();
    if(!p){check(false,'missing active floor');return;}
    const key=p.buildingId,i=p.level;
    const list=CITYACT.listIndoor(p);
    const source=CITYGAME.current().citySources;
    check(p.activities.every(a=>list.some(t=>t.ref.variant?.key===a.theme&&t.ref.pivot?.parent&&
      t.ref.resident&&t.ref.host?.fixtureName===a.fixtureName&&
      Math.abs(t.x/TILE-p.x0-a.cx)<.01&&Math.abs(t.y/TILE-p.y0-a.cy)<.01)),'activity equipment',key,i);
    check(!p.ceiling||source.length&&source.every(s=>s.obj===p.slots[s.slot]&&s.wreckKey===s.obj.wreckKey),
      'searchable stock',key,i,source.length);
    check(!p.ceiling||G.npcs.length>0,'occupied level',key,i);
    check(loose(key,i).length>=CITY3D.getBuilding(key).floors[i].loose.length,'cargo ready',key,i);
    check(!TideIndoorSystems.activeLandmark()?.mesh,'no generic cabinet in the middle of the ward',key,i);
  }
  function* gate(g){
    CITYGAME.goto(g.x,g.z-2);
    stand(g.cx,g.cz-1.09);
    check(Math.abs(playerGround()-levels[0])<.001,'level entrance pavement',g.id,g.cx,playerGround());
    yield* settle();
    if(g.main){
      const door=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref?.building?.id===g.id);
      check(door&&CITYGAME.useTarget(door),'open north entrance',g.id,CITYGAME.doorState());
      yield* settle(15);
    }
    const peek=WorldManager.concourse(),before=fixtureGroup(g.id,0);
    const who=peek?.state.npcs.slice()||[];
    check(peek?.plan.buildingId===g.id&&who.length>0&&before,'equipped entrance preview',g.id,who.length);
    step=0;
    walk(0,1,36,true);
    yield* settle(2);
    check(at(g.id,0)&&step<.105&&Math.abs(rat.x/TILE-g.cx)<.12&&rat.y/TILE>g.cz+.5,'threshold in',g.id,g.cx,step,pos());
    check(before&&before===fixtureGroup(g.id,0)&&who.some(n=>G.npcs.includes(n)),'same machines and roster through door',g.id);
    inventory();
    if(g===main){
      C3.yaw=Math.PI;C3.pitch=.21;
      yield* view('play_entrance');
    }
    walk(0,-1,42,true);
    yield* settle(2);
    check(!G.inBuilding&&step<.105,'threshold out',g.id,step,pos());
  }
  function* lift(to){
    const g=current().lift,key=current().buildingId;
    stand(g.x,g.front+g.face*.46);
    check(CITYGAME.useLift(),'call lift',key,to,CITYGAME.liftState());
    for(let j=0;j<160&&CITYGAME.liftState()?.phase!=='open';j++)CITYGAME.updateVertical(.05);
    walk(0,-g.face,Math.round(Math.abs(rat.y/TILE-g.z)/.05));
    check(CITYGAME.liftState()?.canChoose,'board cabin',key,to,pos(),CITYGAME.liftState());
    check(CITYGAME.enterFloor(to),'select floor',key,to);
    const [x,z,h]=pos(),dir=Math.sign(levels[to]-h);
    C3.yaw=0;C3.pitch=.16;C3.snap();
    let last=h,drift=0,reversal=0,max=0,ready=null,eye,shift=0;
    for(let j=0;j<260&&G.inBuilding.riding;j++){
      CITYGAME.updateVertical(.025);
      C3.update(.025);
      if(CITYGAME.liftState()?.phase==='move'){
        const next=C3.walkFrame();
        if(eye)shift=Math.max(shift,Math.abs(next.height-eye.height),Math.abs(next.range-eye.range));
        eye=next;
      }
      const v=CITYGAME.floorBaseY();
      drift=Math.max(drift,Math.hypot(rat.x/TILE-x,rat.y/TILE-z));
      reversal=Math.max(reversal,dir*(last-v));max=Math.max(max,Math.abs(v-last));last=v;
      if(G.inBuilding.level===to&&CITYGAME.liftState()?.open===0&&!ready){
        yield;
        ready=fixtureGroup(key,to);
      }else if(j%12===0)yield;
    }
    check(at(key,to)&&drift<.03&&reversal<.002&&max<.86,'continuous lift',key,to,drift,reversal,max,pos());
    check(eye&&shift<.055,'steady follow camera inside lift',key,to,shift);
    if(!at(key,to)){CITYGAME.enterBuilding(key,to);yield;return;}
    check(ready&&ready===fixtureGroup(key,to),'same equipment before and after car opens',key,to);
    inventory();
    walk(0,g.face,Math.round((g.deep+.48)/.05));
    check((rat.y/TILE-g.front)*g.face>.33,'walk out of lift',key,to,pos());
  }
  function* stairs(dir,roof=false){
    const p=current(),key=p.buildingId,to=p.level+dir;
    const s=LANDING3.segment(p,roof?p.arrivalFlight:p.flight,dir);
    const face=s.mirror?-1:1,front=LANDING3.world(s,s.x,s.front).z;
    stand(s.x-dir*s.mid,front+face*.43);
    step=vertical=0;
    function until(x,z,done){
      for(let i=0;i<110&&!done();i++)walk(x,z,1);
      return done();
    }
    const started=until(0,-face,()=>CITYGAME.onStairs());
    check(started,'enter stairs',key,to,pos());
    if(started){
      yield* settle(3);
      const dest=WorldManager.roomActors(key,to),peer=fixtureGroup(key,to);
      const person=dest?.npcs[0],obj=HOSPITAL.at(key).furnishings[to].values().next().value;
      const loc=()=>LANDING3.local(s,rat.x/TILE,rat.y/TILE);
      const ok=until(0,-face,()=>loc().z<s.turn-.39)&&
        until(dir,0,()=>dir*(loc().x-s.x)>s.mid-.046)&&until(0,face,()=>loc().z>s.front);
      yield* settle(2);
      check(ok&&at(key,to)&&step<.112&&vertical<.105,'walk both flights',key,to,step,vertical,pos());
      if(at(key,to))inventory();
      if(to!==9){
        check(!person||G.npcs.includes(person),'roster handoff',key,to);
        check(obj&&current()?.objs.some(o=>o.residentGeometry===obj),'furniture handoff',key,to);
        check(peer&&peer===fixtureGroup(key,to),'device handoff',key,to);
      }
    }
    if(!at(key,to))CITYGAME.enterBuilding(key,to);
  }
  function* cross(){
    const p=current(),i=p.level,key=p.adjoining,dir=p.hospitalWest?1:-1;
    const peek=WorldManager.concourse();
    const cargo=loose(key,i);
    const before=fixtureGroup(key,i),people=peek?.state.npcs.slice()||[];
    stand(bridge.x-dir*2.82,bridge.z);
    step=vertical=0;
    for(let n=0;n<29;n++){
      walk(dir,0,4,true);
      if(n%4===1)yield;
    }
    yield* settle(2);
    check(at(key,i)&&dir*(rat.x/TILE-bridge.x)>2.55&&step<.11&&vertical<.001,
      'walk bridge with no reposition',key,i,step,vertical,pos());
    check(peek?.plan===current()&&before&&before===fixtureGroup(key,i)&&
      people.some(o=>G.npcs.includes(o)),'same room, objects and NPCs across bridge',key,i,people.length,!!before);
    check(cargo.length&&cargo.every(o=>loose(key,i).includes(o)),'resident cargo through bridge',key,i,cargo.length);
    if(at(key,i))inventory();
    if(!at(key,i))CITYGAME.enterBuilding(key,i);
  }
  // Use the booklet's exact floor cameras. Hide only the other storeys and
  // shell, keeping native room, bridge, elevator and staircase batches in place.
  function* sections(){
    const save=new Map();
    const show=(o,on)=>{if(!save.has(o))save.set(o,o.visible);o.visible=on;};
    for(let i=0;i<levels.length;i++){
      for(const key of [id,wing]){
        const m=HOSPITAL.at(key);
        for(const [name,g] of Object.entries(m.parts)){
          const on=!name.startsWith('ceiling')&&+name.slice(-1)===i&&(!name.startsWith('skin')||i===4||i===9);
          // The game toggles bridge and entrance parents on every frame.
          if(name.startsWith('B'))for(const child of g.children)show(child,on);
          else show(g,on);
        }
        for(const [j,c] of m.cores.entries())show(c.group,j===i);
        for(const child of m.door.children)show(child,false);
      }
      const [x,y,z,yaw,pitch,span]=i===9?[10.16,39,1,2.532,.89,29]:
        [i<=4?0:10.12,levels[i]+.82,i<=4?0:1,i<=4?2.78:2.83,.919,i<=4?41:34];
      const r=212*Math.cos(pitch);
      yield* view('plan-'+(i+1),[x+r*Math.sin(yaw),y+212*Math.sin(pitch),z+r*Math.cos(yaw)],
        [x,y,z],360/Math.PI*Math.atan(span/424),true);
    }
    for(const [o,v] of save)o.visible=v;
  }
  function* route(){
    PlayInput.clear();G.evt=null;G.evtNext=999;VisualSettings.setHour(12.5);
    const city=CITY3D,mainBuilding=city.getBuilding(id);
    check(mainBuilding.name==='中央医院'&&city.getBuilding(PlanningHall.id).y1===529,'existing institutions');
    const root=HOSPITAL.at(id).root,box=new THREE.Box3().setFromObject(root);
    check(Math.abs(box.max.y-41.533)<.005,'windsock elevation',box.max);
    check(!CB3.buildingAt(id)&&!CB3.buildingAt(wing),'no duplicate standard shells');
    for(const key of [id,wing]){
      const b=city.getBuilding(key),model=HOSPITAL.at(key);
      for(let i=0;i<b.floors.length;i++){
        const p=FloorPlans.generate(b,i),net=RoomLayout.connectivity(p);
        check(p.floorY===levels[i]&&net.reached()===net.free&&net.free>110,'connected floor',key,i,net.free);
        check(p.objs.filter(o=>o.fixtureName).every(o=>model.furnishings[i].get(o.fixtureName)?.fragments.length)&&
          p.objs.filter(o=>o.fixtureName).length===model.furnishings[i].size,'one fixture per owner',key,i);
        check(p.activities.length===(p.ceiling?4:0),'device count',key,i);
        for(const d of p.activities){
          let distance=Infinity;
          for(let v=0;v<p.h;v++)for(let u=0;u<p.w;u++){
            if(net.seen[net.cell(u,v)])distance=Math.min(distance,Math.hypot(u+.5-d.cx,v+.5-d.cy));
          }
          check(distance<2.5&&model.furnishings[i].has(d.fixtureName),'reachable device',key,i,d.theme,distance);
        }
      }
    }
    CITYGAME.goto(727,542);stand(727.5,542.6);
    yield* exterior('home',2.51,.373,17,60,192);
    yield* exterior('aerial',2.19,.751,13,67,136);
    yield* exterior('seaside',-.57,.256,16.31,59,160);
    VisualSettings.setHour(21);yield* exterior('night',2.51,.373,17,60,192);VisualSettings.setHour(12.5);
    yield* view('north',[6.82,2.17,-16.35],[6.44,2.45,-9.96],84);
    if(Tide.captureSections)yield* sections();
    const bed=DistrictPlay.props().find(o=>o.kind==='hospitalBed'&&Math.abs(o.x/TILE-727.5)<.1);
    check(bed&&Math.abs(bed.y/TILE-540.1)<.1,'original gurney trigger',bed?.x/TILE,bed?.y/TILE);
    if(bed){
      stand(bed.x/TILE,bed.y/TILE+.84,-Math.PI/2);
      check(DistrictPlay.use({ref:bed})&&bed.cool>G.t,'kick empty stretcher');
    }
    CITYGAME.goto(715,544);stand(715,545);
    walk(0,1,275);
    check(rat.y/TILE>558,'continuous alley below four bridges',pos());
    yield* gate(main);
    yield* gate(emergency);
    yield* gate(outpatient);
    CITYGAME.enterBuilding(wing,0);yield* settle();
    yield* view('west',[-10.87,2.67,-9.47],[-14.18,1.13,-3.87],71);
    yield* lift(1);
    yield* view('clinic',[-6.35,7.43,-2.94],[-15.3,6.86,-6.19],66);
    yield* stairs(1);
    yield* view('ct',[-14.16,11.57,-4.88],[-15.927,10.903,-.603],57);
    yield* stairs(1);
    const surgery=current();
    check(at(wing,3)&&surgery.ceiling&&surgery.objs.filter(o=>o.fixtureName?.startsWith('operating-table/')).length===2,
      'two operating theatres');
    yield* view('theatres',[-6.28,15.56,-2.13],[-13.68,15.73,-5.11],74);
    yield* view('surgery',[-15.23,15.59,-5.65],[-16.66,15.44,-8.53],77);
    yield* view('surgery2',[-11.65,15.82,-6.08],[-9.09,15.16,-8.31],82);
    yield* view('prep',[-13.99,15.54,-4.37],[-16.76,15.08,.43],69);
    for(const x of [-16.67,-9.33]){
      stand(718+x,551.5,-Math.PI/2);
      step=0;
      walk(0,-1,37);
      check(at(wing,3)&&rat.y/TILE<549.77&&step<.105,'walk through surgery door',x,pos(),step);
      walk(0,1,37);
      check(at(wing,3)&&rat.y/TILE>551.4&&step<.105,'leave operating room',x,pos(),step);
    }
    yield* stairs(1);
    yield* view('garden',[-6.33,19.62,-3.51],[-15.63,19.373,-4.654],60);
    yield* view('skywalk',[.037,19.61,-3.83],[-7.33,19.29,-3.98],70);
    yield* cross();yield* cross();
    yield* stairs(-1);
    yield* lift(4);
    yield* lift(3);
    yield* stairs(-1);
    yield* lift(0);
    CITYGAME.enterBuilding(id,0);yield* settle();
    yield* view('er',[2.97,1.71,-5.15],[2.31,1.31,-1.76],76);
    yield* view('hall',[9.58,1.716,-9.527],[9.5,2.136,-2.878],65);
    yield* view('lobby',[19.27,2.19,2.33],[10,1.45,7.31],66);
    const ev=WorldEncounters.debugSpawn('indoor_hospital_needle',{x:733.11*TILE,y:553.673*TILE});
    check(ev?.npcs?.length===2&&ev.mesh.children.length===0&&
      ev.npcs.every(n=>n.eventNpc?.roster===G.npcs)&&WorldEncounters.use({ref:ev})&&ev.disrupted,'needle chase and permanent column');
    yield* stairs(1);
    yield* view('core',[7.11,7.11,-2.93],[11.55,6.61,.11],86);
    yield* view('consult',[4.59,7.03,4.59],[3.3,6.58,7.71],75);
    yield* view('board',[13.98,7.19,-9.51],[15.92,7.43,-5.4],67);
    yield* view('flight',[15.69,7.47,-3.36],[13.94,7.34,1.27],71);
    yield* view('link',[.97,7.14,-3.86],[-7.26,7.04,-3.86],60);
    for(let n=1;n<=3;n++){
      if(n>1)yield* stairs(1);
      if(n===2)yield* view('lab',[1.3,11.4,-2.44],[10.16,10.79,-5.11],70);
      if(n===3)yield* view('day',[8.1,15.73,-2.23],[3.17,14.7,-9.31],65);
      yield* cross();yield* cross();
    }
    yield* lift(5);
    yield* view('room',[9.927,23.783,4.373],[10.342,23.298,8.311],78);
    const ward=current();
    check(ward.objs.filter(o=>o.kind==='bed').length===6,'six beds on double ward');
    stand(726.96,561.82);
    const spill=TideIndoorSystems.offer();
    check(spill?.ref.hook?.action==='medical_spill'&&TideIndoorSystems.use(spill),'ward disinfectant spill');
    yield* stairs(1);
    yield* view('quiet',[14.648,27.753,4.612],[15.987,27.36,8.714],71);
    yield* stairs(1);
    yield* view('care',[3.887,31.781,4.63],[4.946,31.385,8.737],70);
    yield* lift(8);
    yield* view('single',[9.383,35.729,4.499],[10.514,35.317,8.614],69);
    yield* stairs(1,true);
    yield* view('roof',[20.99,53.56,-16.78],[10.83,38.2,1.87],52);
    yield* view('plant',[10.36,40.72,2.82],[9.53,39.74,-6.72],76);
    stand(734.6,550.11);
    const alarm=ROOFS3.entry();
    check(alarm?.ref.kind==='signal','original helipad alarm');
    if(alarm?.ref.kind==='signal'){ROOFS3.use(alarm);check(!ROOFS3.entry(),'alarm cooldown');}
    yield* stairs(-1,true);
    yield* lift(4);
    yield* view('lounge',[3.33,19.73,2.23],[10.19,19.21,6.18],72);
    yield* view('terrace',[1.07,19.95,-7.49],[9.84,19.16,-9.32],69);
    for(const [x,dir] of [[718.98,-1],[737.52,1]]){
      stand(x-dir*1.1,557.4,dir<0?Math.PI:0);
      step=0;walk(dir,0,44);
      check((rat.x/TILE-x)*dir>.87&&step<.105,'clear terrace doorway',dir,pos(),step);
      walk(-dir,0,44);
      check((rat.x/TILE-x)*dir<-.87&&at(id,4),'back from terrace',dir,pos());
    }
    yield* lift(1);
    yield* stairs(-1);
    yield* lift(1);
    yield* lift(0);
    yield* settle(4);
    const store=TideIndoorSystems.activeLandmark();
    if(store)stand(store.wx,store.wz-.92);
    const action=TideIndoorSystems.offer();
    check(store?.fixture&&!store.mesh&&action?.ref===store&&TideIndoorSystems.use(action)&&store.used,'dust and displaced stock');
    const seat=current().objs.find(o=>o.kind==='bench'&&!o.broken);
    check(seat&&CITYDAMAGE.damage(seat,99,true,false),'bench damage');
    CITYGAME.leaveBuilding();yield* settle();
    CITYGAME.enterBuilding(id,0);yield* settle();
    check(seat&&current().slots[seat.roomSlot].broken&&CITYDAMAGE.destroyed(seat.wreckKey)&&
      !CONTACT3.blocked(seat.centerX*TILE,seat.centerZ*TILE,4,0,.25),'broken seat remains gone');
  }
  Tide.inspect=()=>{
    rat.inv=60;
    try{
      it??=route();
      const result=it.next();shot=result.value||'';finished=result.done;
    }catch(e){
      errors.push(e.message+' '+String(e.stack).slice(0,850));finished=true;shot='';
    }
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished});
})();
