// Only appended to the disposable native project by check_police.py.
(()=>{
  const {id,heights}=PolicePlan;
  const errors=[];
  let count=0,shot='',finished=false,it;
  function check(ok,label,...detail){
    count++;
    if(!ok)errors.push(label+' '+JSON.stringify(detail));
  }
  function stand(x,z,angle=Math.PI){
    rat.x=x*TILE;rat.y=z*TILE;rat.ang=angle;
    rat.vx=rat.vy=rat.jumpY=rat.jumpVy=rat.dashT=0;
    rat.path=[];C3.snap();
  }
  function walk(dx,dz,n,doors=false){
    rat.ang=Math.atan2(dz,dx);
    for(let i=0;i<n;i++){
      rat.vx=dx*2*TILE;rat.vy=dz*2*TILE;
      if(!CITYGAME.moveVertical(.025))
        CONTACT3.move(rat,rat.vx*.025,rat.vy*.025,11);
      if(doors)CITYGAME.update(.025);
    }
    rat.vx=rat.vy=0;
  }
  const at=level=>G.inBuilding?.id===id&&G.inBuilding.level===level&&
    !G.inBuilding.riding&&Math.abs(CITYGAME.floorBaseY()-heights[level])<.01;
  function* view(name,a,b,fov=60){
    if(a){
      const cam=new THREE.PerspectiveCamera(fov,1.6,.08,1200);
      cam.position.set(...a);cam.lookAt(...b);cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;Tide.editorPreview=true;
    }else{
      Tide.inspectionCamera=null;Tide.editorPreview=false;C3.snap();
    }
    for(let i=0;i<7;i++)yield;
    yield name;
  }
  function* corridor(dx,dz,n){
    let max=0;
    for(let i=0;i<n;i++){
      const x=rat.x,z=rat.y;
      walk(dx,dz,1,true);
      if(i%4===3)yield;
      max=Math.max(max,Math.hypot(rat.x-x,rat.y-z)/TILE);
    }
    check(max<.115,'no horizontal relocation in corridor or doorway',max,rat.x/TILE,rat.y/TILE);
  }
  function* ride(to){
    const g=CITYGAME.current().plan.lift;
    stand(g.x,g.front+.48,-Math.PI/2);
    check(CITYGAME.useLift(),'call passenger lift',to);
    for(let i=0;i<100&&CITYGAME.liftState()?.phase!=='open';i++)CITYGAME.updateVertical(.05);
    walk(0,-1,Math.round((rat.y/TILE-g.z)/.05));
    check(CITYGAME.liftState()?.canChoose,'board car',to,CITYGAME.liftState(),rat.x/TILE,rat.y/TILE);

    const start=[rat.x,rat.y],origin=CITYGAME.floorBaseY();
    check(CITYGAME.enterFloor(to),'select destination',to);
    let y=origin,step=0,slip=0;
    // Each yield advances exactly one native tick. Do not mix simulation and render timesteps.
    for(let i=0;i<260&&G.inBuilding.riding;i++){
      yield;
      step=Math.max(step,Math.abs(CITYGAME.floorBaseY()-y));
      slip=Math.max(slip,Math.hypot(rat.x-start[0],rat.y-start[1])/TILE);
      y=CITYGAME.floorBaseY();

    }
    check(at(to)&&step<.46&&slip<.01,'continuous lift ride',to,y,step,slip);
    walk(0,1,Math.round((g.front+1.24-rat.y/TILE)/.05));
    check(rat.y/TILE>g.front+1&&!CITYGAME.onStairs(),'clear lift door',to,rat.y/TILE);
  }
  function* climb(dir){
    const p=CITYGAME.current().plan,s=LANDING3.segment(p,p.flight,dir);
    const from=G.inBuilding.level,dest=from+dir;
    stand(s.x-dir*s.mid,s.front+.46,-Math.PI/2);
    let backslide=0,jump=0,delta=0;
    const until=(dx,dz,done)=>{
      for(let i=0;i<175&&!done();i++){
        const h=CITYGAME.floorBaseY(),x=rat.x,z=rat.y;
        walk(dx,dz,1);
        delta=Math.max(delta,Math.hypot(rat.x-x,rat.y-z)/TILE);
        const rise=dir*(CITYGAME.floorBaseY()-h);
        jump=Math.max(jump,Math.abs(rise));backslide=Math.max(backslide,-rise);
      }
      return done();
    };
    until(0,-1,()=>CITYGAME.onStairs());
    yield;yield;

    check(CITYGAME.stairPlan()?.level===dest,'next floor visible before landing',from,dest);
    const turn=until(0,-1,()=>rat.y/TILE<s.turn-.41)&&
      until(dir,0,()=>dir*(rat.x/TILE-s.x)>s.mid-.05)&&until(0,1,()=>rat.y/TILE>s.front);
    yield;
    check(turn&&at(dest)&&jump<.09&&backslide<.001&&delta<.115,
      'continuous return stair',from,dest,jump,backslide,delta,CITYGAME.floorBaseY(),rat.x/TILE,rat.y/TILE);
    if(!at(dest))CITYGAME.enterBuilding(id,dest);
  }
  function floor(i){
    const p=CITYGAME.current().plan,people=RoomShifts.current()?.members||[];
    const fixtures=p.objs.filter(o=>o.fixtureName);
    check(at(i)&&p.policeStation&&fixtures.length>=14&&fixtures.every(o=>o.residentGeometry&&o.fragments?.length),
      'furniture uses the resident model',i,fixtures.length,fixtures.filter(o=>!o.fragments?.length).map(o=>o.fixtureName));
    check(people.length>=2&&people.every(n=>n.persona&&n.def&&n.dutyHours&&n.look.sig),
      'city NPCs with job schedules',i,people.map(n=>n.kindName));
    if(i===2){
      const consoles=fixtures.filter(o=>/^radio-\d+$/.test(o.fixtureName));
      const seated=people.filter(n=>n.post?.seat&&n.post.task==='edit');
      check(consoles.length===15&&seated.length===7,'three rows of five, seven operators',consoles.length,seated.length);
    }
    return p;
  }
  function action(name,x,z){
    stand(x,z,-Math.PI/2);
    const t=TideIndoorSystems.offer();
    check(t?.ref?.o?.fixtureName===name&&TideIndoorSystems.use(t),'use fixture',name,t?.label);
  }
  function vehicle(i){
    const owner=POLICE_STATION.vehicles[i],{x,y,z,number}=owner.vehiclePose;
    stand(x,z+2.84,-Math.PI/2);
    walk(0,-1,56,true);
    check(Math.abs(rat.y/TILE-z)<.16,'walk from bumper under car',number,rat.y/TILE);
    const roof=RidingSurface.carSupportAt(x,z,y,2,-1),t=TrafficContact.underCarOffer();
    check(roof?.car===owner&&roof.top>1&&t?.ref.obj===owner&&t.ref.kind==='parkedPart',
      'registered parked car, accessible roof and underbody',number,roof?.top,t?.label,owner.scope,WorldManager.layer());
    check(t&&TrafficContact.sabotageUnderCar(t.ref)&&owner._sabotageCount===1,'vehicle wiring',number);
  }
  function wrecks(){
    for(const o of POLICE_STATION.vehicles){
      const pos=o.vehiclePose;
      if(G.pursuit)check(!CITYDAMAGE.damage(o,99,true,false)&&!o.broken,
        'environment damage preserves parked vehicles',pos.number);
      check(CITYDAMAGE.damage(o,99,false,true)&&o.broken&&CITYDAMAGE.parkedWrecks().some(w=>
        Math.abs(w.x-pos.x)<.001&&Math.abs(w.z-pos.z)<.001&&Math.abs(w.base-pos.y)<.001&&w.scope===o.scope),
        'vehicle converted to wreck in original space',pos.number,o.scope,o.broken,
        CITYDAMAGE.parkedWrecks().map(w=>[w.x,w.z,w.scope]));
    }
  }
  function* planView(level){
    // 和图册相同的方位、仰角和可见宽度。只在检查用相机下临时移开楼盖与围护。
    const root=POLICE_STATION.root,restore=[];
    const hide=g=>{if(g.visible){g.visible=false;restore.push(g);}};
    for(const g of root.children){
      const name=g.name.split(' / ').at(-1);
      if(name==='floor'+level||name==='lift'+level||!level&&['wash0','wash1','fleet'].includes(name))continue;
      if(['westLeaf','eastLeaf'].includes(name)||name.startsWith('lift'))g.children.forEach(hide);
      else hide(g);
    }
    if(!level)hide(POLICE_STATION.vehicles[0].group);
    const a=-.21,h=1.06,d=76,t=[511.6,heights[level]+.97,732.359];
    const eye=[t[0]+d*Math.sin(a)*Math.cos(h),t[1]+d*Math.sin(h),t[2]+d*Math.cos(a)*Math.cos(h)];
    yield* view('floor'+(level+1),eye,t,2*Math.atan(47.38/3.2/d)*180/Math.PI);
    for(const g of restore)g.visible=true;
  }
  function* patrol(){
    const cars=POLICE_STATION.vehicles,p=G.pursuit;
    for(const o of cars){
      const children=o.group.children,{number}=o.vehiclePose;
      const tires=children.filter(n=>n.name==='车轮'),lamps=children.filter(n=>n.name==='出警闪灯');
      const reverse=children.find(n=>n.name==='倒车灯');
      const {R,track,axles}=RoadFleet.patrol.wheel;
      check(tires.length===4&&tires.every(m=>axles.includes(m.position.z)&&Math.abs(m.position.x)===track&&
        m.position.y===R&&m.scale.y===R),'patrol tires match road contacts',number);
      check(children.filter(n=>n.name==='海·'+number+'警').length===2,'paired cruiser plates',number);
      for(const time of [0,.21]){
        o.animate({responding:true,steer:.2,wheelRoll:1},time);
        check(lamps.length===2&&lamps[time?1:0].visible&&!lamps[time?0:1].visible&&!reverse.visible&&
          tires.every(m=>m.rotation.y===(m.position.z>0?.2:0)),'front steering and alternate strobes',number,time);
      }
      o.animate({phase:'park'},1);
      check(reverse.visible&&lamps.every(n=>!n.visible),'backup lamps only',number);
      o.animate(null,0);
      check(!reverse.visible,'parked backup lamps off',number);
    }
    const past=cars.map(o=>({...o.vehiclePose})),paths=cars.map(()=>new Set());
    const state=()=>cars.map(o=>{
      const c=o.unit,l=c?.lane;
      return c?[c.number,c.phase,c.x/TILE,c.y/TILE,c.speed/TILE,l?.mode,l?.edge.id,l?.dir,l?.s,l?.gap,
        l?.trip.targetEdge.id,l?.trip.sF,l?.trip.sB,c.progress,c.wait,c.yaw,l?.stuckT,l?.next?.turn,l?._nearBodies?.map(b=>[b.id,b.x,b.z,b.speed])]:[o.vehiclePose.number,'bay'];
    });
    let jump=0,duplicate=false;
    function track(){
      for(const [i,o] of cars.entries()){
        const c=o.unit,g=o.group;
        const q=c?{x:c.x/TILE,z:c.y/TILE}:o.vehiclePose;
        if(c){
          paths[i].add(c.phase);
          if(!o._hidden||!G.cars.includes(c)||g.parent!==R3.scene||!g.visible||
            G.cars.filter(b=>b.number===c.number).length!==1)duplicate=true;
        }
        jump=Math.max(jump,Math.hypot(q.x-past[i].x,q.z-past[i].z));
        past[i]=q;
      }
    }
    function* movingView(...args){
      for(const frame of view(...args)){yield frame;track();}
    }
    function cool(){
      p.markUntil=0;p.region.seen=false;p.response=null;
      RegionalHeat.advance(p,36,G.t);
      p.region.memory=0;
    }
    stand(524.5,746.5);
    yield;yield;
    PursuitRegions.record(p,50000,null,false,'broken');
    p.markUntil=G.t+85;
    for(let i=0;i<42;i++){yield;track();}
    check(p.level===2&&cars[0].unit?.phase==='exit'&&!cars[1].unit,'first call releases only 031',state(),p.level);
    PursuitRegions.record(p,130000,null,false,'broken');
    for(let i=0;i<83;i++){yield;track();}
    check(cars[1].unit?.phase==='exit','escalation dispatches 028 through garage',state(),p.level);
    const wide=[490.5,14.8,768.5],center=[498,1.35,749];
    yield* movingView('depart',wide,center,45);
    for(let i=0;i<1100&&!cars.every(o=>o.unit?.phase==='search');i++){yield;track();}
    check(cars.every(o=>o.unit?.phase==='search'&&o.unit.lane?.edge.roadId===PolicePlan.drive.road&&
      o.unit.wheelRoll>20&&o.unit.speed===0),'both cruisers follow traffic lanes to report',state());
    yield* movingView('respond',[513.25,6.36,764.74],[517.6,1,753.6],48);
    const goal=cars[0].unit?.goal;
    rat.hidden=2;
    stand(510,748.5);
    for(let i=0;i<14;i++){yield;track();}
    check(goal&&cars[0].unit?.goal===goal,'hidden player movement does not update a report',state());
    cool();
    const returning=G.t,history=[];
    let reversing=false;
    // 允许在远端路口等信号、依次掉头，再让前车先倒入前场。两车停好立即结束。
    for(let i=0;i<2800&&cars.some(o=>o.unit);i++){
      yield;
      track();
      if(i%180===0)history.push([Math.round(G.t-returning),...cars.map(({unit:c})=>
        c?[c.phase,Math.round(c.x/TILE),Math.round(c.y/TILE),Math.round(c.speed/TILE),Math.round(c.wait||0)]:'bay')]);
      if(!reversing&&cars.some(o=>o.unit?.phase==='park'&&o.unit.y/TILE<753)){
        reversing=true;
        yield* movingView('reverse',wide,center,45);
      }
    }
    rat.hidden=0;
    if(cars.some(o=>o.unit)){
      const users=streetParticipants()(),people=G.npcs.concat(G.cats,G.owners,PATROL3.policeList(),p.units);
      for(const {unit:c} of cars){
        if(!c)continue;
        const nearby=users.filter(a=>trafficGap([a],c.x,c.y,c.deckY,Math.cos(c.ang),Math.sin(c.ang),c.w,c.h,c.speed)<3*TILE);
        console.log('return',c.number,JSON.stringify(nearby.map(a=>{
          const n=people.find(n=>n.x===a.x&&n.y===a.y);
          return [a.x/TILE,a.y/TILE,a.radius,a.vx,a.vy,n?.role||n?.kind,n?.state,n?.duty?.id];
        })));
      }
    }
    check(!duplicate&&jump<.64,'continuous travel, no duplicates or teleport',jump,duplicate,state());
    for(const [i,o] of cars.entries()){
      const g=o.group,b=o.vehiclePose;
      check(!o.unit&&!o._hidden&&g.visible&&g.parent===o.bay&&!G.cars.some(c=>c.number===b.number)&&
        Math.hypot(g.position.x-b.x,g.position.y-b.y,g.position.z-b.z,g.rotation.y-b.yaw)<.0001&&
        ['exit','pursue','search','return','park'].every(k=>paths[i].has(k)),
        'assigned bay and heading restored',b.number,[...paths[i]],state(),history);
    }
    yield* view('parked',wide,center,45);
  }
  function* route(){
    PlayInput.clear();G.evt=null;G.evtNext=999;VisualSettings.setHour(12.5);
    const b=CITY3D.getBuilding(id);
    check(b?.policeStation&&b.floors.length===4&&b.name==='清岬警察局'&&
      PolicePlan.replaces.every(k=>!CITY3D.getBuilding(k)),'precinct replaces only the three infill houses');
    const box=new THREE.Box3().setFromObject(POLICE_STATION.root);
    check(Math.abs(box.max.y-24.8)<.01&&box.min.x>=488.99&&box.max.x<=538.01,'station envelope',box.min,box.max);
    CITYGAME.goto(512,742);stand(512,741,-Math.PI/2);
    for(let i=0;i<22;i++)yield;
    yield* view('front',[475,26.5,798],[512,7.17,734.77],32.8);
    yield* view('drive',[493.5,19,763],[497,.14,748.5],48);
    yield* view('street',[518,3.36,758.4],[511.2,7.03,738.4],55);
    yield* view('island',[508,38,798],[513,6,734],40);
    for(const x of [492,495.83,497.8,499.825,502.5]){
      let prev=.136,largest=0,last;
      for(let i=0;i<=89;i++){
        last=CITY3D.walkHeightAt(x,752.96+i*.05);
        largest=Math.max(largest,last==null?1:Math.abs(last-prev));
        prev=last;
      }
      check(largest<.025&&last<.09,'unbroken slope into real road',x,largest,last);
    }
    for(const x of [495.83,499.825]){
      // 从公路北缘起步。出勤通道内允许路人经过，另外逐点查固定障碍。
      let blocked=[];
      for(let z=745.6;z<(x<497?756.14:755.16);z+=.16){
        const y=CITY3D.walkHeightAt(x,z);
        if(CONTACT3.blocked(x*TILE,z*TILE,7,0,.249))blocked.push([z,y]);
      }
      check(!blocked.length,'no obstacles in vehicle lanes',x,blocked.slice(0,2));
      stand(x,x<497?756.53:755.48,-Math.PI/2);
      yield* corridor(0,-1,220);
      check(rat.y/TILE<747.9&&!G.inBuilding,'pavement to vehicle bays',x,rat.x/TILE,rat.y/TILE);
    }
    yield* patrol();
    vehicle(0);
    for(const x of [497.18,501.26]){
      stand(x,740.72,-Math.PI/2);
      for(let i=0;i<7;i++)yield;
      yield* corridor(0,-1,47);
      check(at(0)&&rat.y/TILE<738.7,'walk through garage',x,rat.x/TILE,rat.y/TILE,CITYGAME.doorState());
      if(x>500&&at(0)){
        yield* view('garage',[496.6,2.46,732.61],[499.7,1.14,738.87],67);
        vehicle(1);stand(x,738.42,Math.PI/2);
      }
      yield* corridor(0,1,48);
      check(!G.inBuilding,'walk out of garage',x,rat.y/TILE);
    }
    stand(512,741,-Math.PI/2);
    yield;yield;
    const door=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref?.building?.id===id);
    check(door&&CITYGAME.useTarget(door),'open main entrance',CITYGAME.doorState());
    for(let i=0;i<14;i++)yield;
    yield* corridor(0,-1,46);
    check(at(0)&&rat.y/TILE<739,'cross south door',rat.y/TILE);
    if(!at(0))CITYGAME.enterBuilding(id,0);
    floor(0);
    yield* planView(0);
    yield* view('lobby',[511.01,1.78,739.16],[514.178,1.966,732.16],49.3);
    action('ticket',506.329,736.68);
    action('service',514.6,735.36);
    yield* climb(1);
    floor(1);
    yield* planView(1);
    yield* view('case',[501.814,7.453,737.553],[497.29,5.926,730.174],57);
    action('camera',522.2,737.3);
    check(POLICE_STATION.photo===1,'take photograph');
    stand(522.2,732.329,Math.PI/2);rat.jumpY=.894;
    const remote=TideIndoorSystems.offer();
    check(remote?.ref.o.fixtureName==='stool'&&TideIndoorSystems.use(remote),'shutter while on stool',remote?.label);
    check(POLICE_STATION.photo===2,'wetland record');
    check(!CITYGAME.current().plan.objs.some(o=>o.fixtureName==='photo'&&Televisions.available(o)),'dedicated photo display, no other television captions');
    yield* view('photo');
    check(Math.abs(rat.jumpY-.894)<.04,'physical seat supports mouse',rat.jumpY);
    yield* climb(1);
    floor(2);
    yield* planView(2);
    yield* view('dispatch',[519.12,11.67,737.576],[520.531,11.004,728.018],46);
    yield* climb(1);
    const terrace=floor(3);
    yield* planView(3);
    stand(522.6,733.95,0);
    yield* corridor(1,0,65);
    check(rat.x/TILE>525.55,'walk onto terrace',rat.x/TILE);
    yield* view('watch',[524.924,16.484,735.7],[527.734,14.221,726.252],57);
    for(const o of terrace.objs.filter(q=>q.kind==='scope')){
      stand(o.centerX,o.centerZ+.82,-Math.PI/2);
      check(ROOFS3.entry()?.kind==='roofView','terrace scopes',o.centerX);
    }
    yield* climb(-1);
    yield* ride(0);
    yield* ride(3);
    const chair=terrace.objs.find(o=>o.fixtureName==='desk-0-seat');
    check(chair&&CITYDAMAGE.damage(chair,99,true,false)&&chair.broken,'physical chair destruction');
    wrecks();
    stand(526.6,725.55,-Math.PI/2);
    walk(0,-1,23);
    check(rat.y/TILE>724.82,'terrace rail holds',rat.y/TILE);
    rat.jumpY=1.32;
    walk(0,-1,19);
    if(G.inBuilding)CITYGAME.jumpOffRoof();
    check(!G.inBuilding&&G.fall?.height>14,'clear railing into a real fall',rat.y/TILE,G.fall?.height);
  }
  Tide.inspect=()=>{
    rat.inv=60;
    try{
      it??=route();
      const result=it.next();shot=result.value||'';finished=result.done;
    }catch(e){
      errors.push(e.message+' '+String(e.stack).slice(0,720));finished=true;shot='';
    }
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished});
})();
