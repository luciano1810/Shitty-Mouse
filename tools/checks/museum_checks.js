// Appended only to the disposable native project. Scripted starting positions isolate each route.
(()=>{
  const {id,heights,cx,cz}=MuseumPlan;
  const errors=[];
  let count=0,shot='',finished=false,it,guarded=true;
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
  function* view(name,a,b,fov=60,near=.08){
    if(a){
      const cam=new THREE.PerspectiveCamera(fov,1.6,near,1200);
      cam.position.set(...a);cam.lookAt(...b);cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;Tide.editorPreview=true;
    }else{
      Tide.inspectionCamera=null;Tide.editorPreview=false;C3.snap();
    }
    for(let i=0;i<7;i++)yield;
    yield name;
  }
  const model=n=>ActorModels.tracked.npcs.get(n)?.group;
  const xy=()=>[rat.x/TILE,rat.y/TILE];
  const hero=()=>[...xy(),WorldManager.playerBase(),G.inBuilding?.level];
  function* corridor(dx,dz,steps){
    let shift=0,rise=0;
    for(let i=0;i<steps;i++){
      const [x,z,h]=hero();
      walk(dx,dz,1,true);
      if(i%3===2)yield;
      shift=Math.max(shift,Math.hypot(rat.x/TILE-x,rat.y/TILE-z));
      rise=Math.max(rise,Math.abs(WorldManager.playerBase()-h));
    }
    check(shift<.115&&rise<.13,'threshold movement',shift,rise,hero());
  }
  function* climb(side,dir,photo){
    const from=G.inBuilding.level,to=from+dir;
    const start=side>0?0:Math.PI;
    stand(cx+side*11.59,576-dir*.612,start);
    const visible=n=>!n.dead&&model(n)?.visible;
    let drop=0,rise=0,jump=0;
    const measure=(dx,dz)=>{
      const [x,z,h]=hero();
      walk(dx,dz,1);
      const dy=dir*(WorldManager.playerBase()-h);
      drop=Math.max(drop,-dy);rise=Math.max(rise,dy);
      jump=Math.max(jump,Math.hypot(rat.x/TILE-x,rat.y/TILE-z));
    };
    const run=()=>side*(rat.x/TILE-cx);
    for(let i=0;i<18&&!CITYGAME.onStairs();i++)measure(side,0);
    yield;yield;
    const edge=CITYGAME.stairPlan(),local=G.npcs.find(visible);
    const next=WorldManager.roomActors(id,to)?.npcs.find(visible),mesh=model(next);
    check(edge?.level===to&&local&&next,'visible actors before landing',side,dir,from,hero(),!!local,!!next);
    if(!edge)throw Error('cannot board stair '+JSON.stringify([side,from,to,hero()]));
    for(let i=0;i<100&&run()<15.92;i++){
      measure(side,0);
      if(i%6===0)yield;
    }
    check(run()>=15.9,'reach half landing',side,dir,hero());
    for(let i=0;i<36&&dir*(rat.y/TILE-576)<.571;i++){
      measure(0,dir);
      if(i%6===0)yield;
    }
    if(photo){
      yield* view(side>0?'stairs':'west_stairs',[cx+side*10.91,heights[from]+2.55,575.6],
        [cx+side*15.31,heights[from]+1.88,576.11],65);
      C3.yaw=side>0?Math.PI/2:-Math.PI/2;C3.pitch=.19;
      yield* view(side>0?'play_stairs':'play_west');
      const eye=R3.camera.position;
      check(side*(eye.x-cx)<16.574&&eye.y>WorldManager.playerBase(),'follow camera stays inside the landing wall',side,hero(),eye.toArray());
      // Look back through the original problem angle and rotate past both rail ends.
      let far=0;
      for(let i=0;i<=30;i++){
        C3.yaw=side*(Math.PI/2+Math.sin(i/30*Math.PI*2)*1.06);
        yield;
        far=Math.max(far,side*(eye.x-cx));
      }
      console.log('Museum camera',side,'minimum clearance at stair wall',16.583-far);
      check(far<16.574,'continuous landing camera turn',side,far);
    }
    for(let i=0;i<100&&run()>11.92;i++){
      measure(-side,0);
      if(i%6===0)yield;
    }
    yield;yield;
    console.log('Museum stairs',side,from,to,'max step',jump,'height',rise,'backslide',drop);
    check(at(to)&&jump<.115&&rise<.1&&drop<.003,'continuous stair',side,dir,from,hero(),rise,drop,jump);
    check(next&&G.npcs.includes(next)&&model(next)===mesh&&mesh.visible,'keep destination actor',side,to);
    if(!at(to))throw Error('stair did not arrive '+JSON.stringify(hero()));
  }
  function* ride(to){
    const g=CITYGAME.current().plan.lift;
    stand(g.x,g.front-.54,Math.PI/2);
    yield;
    check(CITYGAME.useLift(),'call north-facing lift',to,hero());
    for(let i=0;i<115&&CITYGAME.liftState()?.phase!=='open';i++)yield;
    if(to===1)yield* view('lift',[g.x-.41,1.51,g.front-2.42],[g.x,1.49,g.front+.59],69);
    walk(0,1,Math.round((g.z-rat.y/TILE)/.05));
    check(CITYGAME.liftState()?.canChoose,'board car',to,hero(),CITYGAME.liftState());
    if(!CITYGAME.enterFloor(to))throw Error('lift choice '+JSON.stringify([to,hero(),CITYGAME.liftState()]));
    const [x,z,h]=hero(),dir=Math.sign(heights[to]-h);
    let prev=h,max=0,reverse=0,travel=0,ready;
    for(let i=0;i<235&&G.inBuilding.riding;i++){
      yield;
      const y=CITYGAME.floorBaseY();
      max=Math.max(max,Math.hypot(rat.x/TILE-x,rat.y/TILE-z));
      travel=Math.max(travel,Math.abs(prev-y));reverse=Math.max(reverse,dir*(prev-y));prev=y;
      const state=CITYGAME.liftState();
      if(state?.phase==='open'&&state.open===0&&G.inBuilding.level===to)
        ready=G.npcs.find(n=>model(n)?.visible)||ready;
    }
    check(at(to)&&travel<.96&&max<.011&&reverse<.001,'continuous ride',to,travel,max,reverse,hero());
    check(ready&&G.npcs.includes(ready)&&model(ready)?.visible,'destination ready behind closed doors',to);
    walk(0,-1,Math.round((rat.y/TILE-g.front+1.05)/.05));
    check(rat.y/TILE<g.front-.8&&!CITYGAME.onStairs(),'walk out of lift',to,hero());
  }
  function inspectFloor(level){
    const p=CITYGAME.current().plan;
    const hosts=p.objs.filter(o=>o.fixtureName);
    const fitted=hosts.filter(o=>o.residentGeometry&&o.fragments?.length&&!o.broken);
    check(hosts.length===fitted.length,'resident furnishings',level,hosts.length,fitted.length);
    const devices=CITYACT.listIndoor(p).filter(t=>t.ref.host);
    check(devices.length===(level?1:6)&&devices.every(t=>t.ref.resident),'operable permanent counter and cases',level,devices.length);
    check(MUSEUM.parts['fit'+(level+1)].visible&&G.npcs.length>0,'furnished and occupied',level);
    console.log('Museum floor',level+1,'hosts',hosts.length,'people',G.npcs.length,'actions',devices.length);
  }
  function* galleryViews(){
    check(MUSEUM.parts.seal.parent===MUSEUM.parts.lectern&&!MUSEUM.root.getObjectByName('国际鼠害专家团')&&
      !MUSEUM.root.getObjectByName('化石鉴定会'),'relief replaces both printed cards');
    const speaker=G.npcs.find(n=>n.eventNpc?.tag==='lectern');
    check(speaker&&Math.hypot(speaker.x-speaker.eventNpc.homeX,speaker.y-speaker.eventNpc.homeY)<.05*TILE,
      'speaker remains at microphones before disruption');
    yield* view('window',[641.87,6.47,562.64],[639.06,7.842,575.5],40.7);
    yield* view('dinosaur',[640.5,6.45,569.5],[639,7.85,575.5],86);
    yield* view('lectern',[639.23,5.59,570.02],[640.28,5.46,572.65],49);
  }
  function* cabinetViews(){
    yield* view('mouse',[653.28,10.54,573.71],[653.3,10.51,571.57],55);
    yield* view('specimen',[654,10.73,573.69],[653.8,10.667,571.57],38);
    yield* view('case',[653.44,10.06,574.32],[653.3,9.96,571.57],61);
  }
  function* route(){
    PlayInput.clear();G.evt=null;G.evtNext=999;
    VisualSettings.setHour(12.5);
    const b=CITY3D.getBuilding(id),ch=Chapter45MirrorMetro;
    TideStory.state.chapter=4;
    StoryKit.update(.033);
    check(b.name==='潮湾自然博物馆'&&b.museum&&!CB3.buildingAt(id),'one original landmark');
    check(StoryRoutes.canVisit(ch.SITES.museum),'fourth chapter reachable from outside');
    const fossil=MUSEUM.parts.skull,roof=MUSEUM.parts.roof;
    const exhibits=['whale','skull','legs','supports','spine0','spine1','spine2','spine3','spine4','mouse','roof','fit1','fit2','fit3','fit4'];
    const cold=[];
    for(const key of exhibits)MUSEUM.parts[key].traverse(m=>{
      if(m.isMesh&&(!m.userData.buildingShell||!m.geometry._tideBuffers?.size))cold.push([key,m.name]);
    });
    check(cold.length===0,'exhibits warm before first approach',cold);
    CITYGAME.goto(638,568);stand(638.5,569.69,Math.PI/2);
    const display=DistrictPlay.props().find(d=>d.kind==='dinoFossil');
    check(display?.mesh&&display.part&&Math.hypot(display.mesh.position.x-632.7,display.mesh.position.y-.1,
      display.mesh.position.z-569.32)<.001,'outdoor exhibit, one registered prop');
    yield* view('front',[636.1,3.76,559.51],[636.6,6.55,571.1],68);
    const hidden=exhibits.slice(0,9).filter(k=>!MUSEUM.parts[k].children.some(m=>m._boxFlags&2));
    check(!hidden.length,'exhibits submitted through the north glass on first approach',hidden);
    const glimpse=WorldManager.roomActors(id,1),expert=glimpse?.npcs.find(n=>n.eventNpc?.ai==='boss_lecture');
    const expertModel=model(expert),fruit=glimpse?.foods.find(f=>f.type==='durian');
    check(expert&&expertModel?.visible&&fruit&&ActorModels.tracked.foods.get(fruit)?.group.visible,'speaker and gifts seen from street');
    yield* view('facade',[639.35,9.14,559.21],[639.47,8.14,575.5],116);
    // The original plate suppresses buildings across the road. This separate comparison uses
    // only the near plane of the inspection lens. All other shots retain the normal near plane.
    yield* view('comparison',[649.64,22.5,462.8],[638.95,8.9,575.5],18.75,101.9);
    yield* view('street',[635.96,7.24,559.55],[634.43,7.58,575.5],72);
    yield* view('approach',[656.9,10.7,558.01],[645,8.13,575.4],78);
    if(Tide.museumViewsOnly){
      CITYGAME.enterBuilding(id,0);StoryKit.update(.033);
      yield* climb(1,1,true);
      yield* galleryViews();
      const ch4=Chapter45MirrorMetro;
      const {x,z}=StoryRoutes.position(ch4.SITES.museum);
      stand(x+.44,z-1.27,Math.atan2(1.27,-.44));C3.yaw=Math.PI;C3.pitch=.16;
      yield* view('play_expert');
      yield* view('button',[642.55,5.91,570.34],[641,5.64,573.4],61);
      const action=ch4.offer();
      check(action?.kind==='ch4Museum'&&ch4.use(action),'lectern still offers original action');
      for(let i=0;i<78;i++){
        yield;
        if(i===19)yield 'trigger';
      }
      check(MUSEUM.progress===1&&ch4.ch4Count===1,'original action and collapse with new lectern');
      yield* view('fallen',[641.75,7.91,569.85],[639,5.88,575],70);
      yield* climb(-1,1,true);
      yield* cabinetViews();
      return;
    }
    yield* view('sea',[612,21,613],[639,7.49,576.5],47);
    yield* view('roof',[647,54,553],[638.7,10.8,575.5],46);
    yield* view('door',[634.75,1.75,566.56],[636.8,2.03,571.4],66);
    const arrivals=WorldManager.concourse()?.state.npcs.slice()||[];
    const guide=arrivals.find(n=>n.museumGuide),entry=model(guide);
    check(guide&&entry?.visible,'same guide seen through glass',arrivals.length,CITYGAME.doorState());
    walk(0,1,29,true);
    check(!G.inBuilding&&rat.y/TILE<570.76,'closed glass stops player',hero());
    stand(638.5,569.69,Math.PI/2);yield;
    const door=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref?.building?.id===id);
    check(door&&CITYGAME.useTarget(door),'open north door',CITYGAME.doorState());
    for(let i=0;i<18;i++)yield;
    yield* corridor(0,1,46);
    if(!at(0))throw Error('north door '+JSON.stringify([hero(),CITYGAME.doorState()]));
    check(guide&&G.npcs.includes(guide)&&model(guide)===entry,'guide preserved');
    inspectFloor(0);
    check(display?.mesh.parent===R3.scene&&display.mesh.visible,'outdoor exhibit survives lobby entry');
    check(expert&&model(expert)===expertModel&&expertModel.visible,'speaker survives lobby entry');
    yield* view('lobby',[638.29,1.665,571.18],[638.12,2.24,577.87],63);
    yield* view('west',[622.23,1.49,576.61],[618.5,1.53,572.38],77);
    yield* view('east',[654.71,1.7,573.02],[658.77,1.57,575.8],73);
    yield* corridor(1,0,10);yield* corridor(0,1,251);
    check(!G.inBuilding&&rat.y/TILE>583.6,'exit to promenade on foot',hero());
    yield* corridor(0,-1,49);
    check(at(0)&&G.npcs.includes(guide),'return through south door',hero());
    if(!at(0))throw Error('south door '+JSON.stringify(hero()));
    yield* climb(1,1,true);
    inspectFloor(1);
    const actors=G.npcs.filter(n=>n.eventNpc),speaker=actors.find(n=>n.eventNpc.ai==='boss_lecture');
    check(actors.length===5&&speaker&&actors.filter(n=>n.eventNpc.ai==='photographer').length===3&&
      actors.some(n=>n.eventNpc.ai==='story_guard'),'expert, three reporters and guard',actors.map(n=>n.eventNpc.ai));
    const food=G.foods.find(f=>f.type==='banana'),gift=G.foods.find(f=>f.type==='durian');
    check(gift===fruit&&expert===speaker&&model(speaker)===expertModel,'same people and gifts from street to F2');
    check(gift&&food&&ItemStore.take(food),'preserve story gifts');
    yield* galleryViews();
    yield* climb(1,1);
    inspectFloor(2);
    const mouseCase=CITYGAME.current().plan.objs.find(o=>o.fixtureName==='case14.3');
    const mouseText=MUSEUM.root.getObjectByName('小家鼠骨架');
    check(mouseText&&mouseText.parent===mouseCase.group&&mouseCase.group.visible,'skeleton and plate share the existing glass cabinet');
    yield* cabinetViews();
    stand(649.3,572.2,Math.PI);walk(-1,0,28);
    check(rat.x/TILE>648.6&&at(2),'third-floor glass blocks the void',hero());
    yield* view('skull',[648.96,10.58,571.13],[642.01,9.17,576.01],47);
    check(WorldManager.concourse()?.state.npcs.includes(speaker)&&model(speaker)?.visible,'experts seen from overlook');
    yield* climb(1,1);
    inspectFloor(3);
    yield* view('garden',[631.34,14.69,570.78],[639.75,15.62,575.83],55);
    yield* view('tea',[623.27,14.61,570.83],[620.34,14.11,573.32],71);
    for(const dir of [-1,1])for(let i=0;i<3;i++)yield* climb(-1,dir,dir===1&&i===1);
    for(let i=0;i<3;i++)yield* climb(1,-1);
    yield* ride(1);yield* ride(3);yield* ride(0);yield* ride(1);
    const cast=G.npcs.filter(n=>n.eventNpc);
    check(cast.length===5&&actors.every(n=>cast.includes(n))&&G.foods.includes(gift)&&!G.foods.includes(food),
      'no respawn or duplicate food after 12 flights and four rides',cast.length);
    check(fossil===MUSEUM.parts.skull&&roof===MUSEUM.parts.roof,'persistent shell and exhibits');
    const {x,z}=StoryRoutes.position(ch.SITES.museum);
    stand(x+.44,z-1.27,Math.atan2(1.27,-.44));C3.yaw=Math.PI;C3.pitch=.16;
    yield* view('play_expert');
    yield* view('button',[642.55,5.91,570.34],[641,5.64,573.4],61);
    const offer=ch.offer();
    check(offer?.kind==='ch4Museum'&&ch.use(offer)&&ch.museumDone&&ch.ch4Count===1,'E on the red control',offer?.kind,hero(),ch.indoorState);
    let shift=0,apex=0;
    for(let i=0;i<83;i++){
      const [a,d]=xy();yield;
      shift=Math.max(shift,Math.hypot(rat.x/TILE-a,rat.y/TILE-d));
      apex=Math.max(apex,rat.jumpY);
      if(i===19){
        check(fossil.rotation.x>0&&MUSEUM.parts.legs.rotation.x===0,'skull tips first',MUSEUM.progress);
        yield 'trigger';
      }
      if(i===30)check(Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<.26&&Math.abs(rat.jumpY-.789)<.05,'land on button',hero(),rat.jumpY);
    }
    check(shift<.21&&apex>.88&&MUSEUM.progress===1&&!MUSEUM.parts.supports.visible,'physical leap and collapse',shift,apex,MUSEUM.progress);
    check(!ch.use(offer)&&ch.ch4Count===1,'no double award');
    yield* view('fallen',[641.75,7.91,569.85],[639,5.88,575],70);
    yield* ride(0);yield* ride(1);
    check(ch.museumDone&&MUSEUM.progress===1&&fossil.rotation.x>1.4,'persistent collapse');
    CITYGAME.leaveBuilding();VisualSettings.setHour(21);
    yield* view('night',[635.1,5.13,559.6],[638.66,6.89,572.1],68);
    yield* view('panorama',[614,26,612],[638.3,8,575.9],44);
    stand(632.7,568.18,Math.PI/2);yield;
    const prop=DistrictPlay.offer();
    check(!!display&&prop?.ref===display&&DistrictPlay.use(prop)&&display.mesh.monument.visible&&
      display.cool>G.t&&ch.ch4Count===1,'outdoor fossil impersonation keeps its independent cooldown',prop?.ref?.kind);
    yield* view('prank',[633.06,1.28,566.39],[632.7,1.03,569.32],53);
    CITYGAME.enterBuilding(ch.SITES.archive.id,1);StoryKit.update(.033);
    const target=StoryRoutes.position(ch.SITES.archive);
    stand(target.x-.65,target.z,0);
    check(ch.use(ch.offer())&&ch.ch4Count===2&&ch.stage===2&&TideStory.chapter===5,'second venue advances to ch5',ch.stage,ch.ch4Count);
    CITYGAME.leaveBuilding();StoryKit.update(.033);
    ch.reset();MUSEUM.reset();TideStory.state.chapter=4;StoryKit.update(.033);
    CITYGAME.enterBuilding(id,1);StoryKit.update(.033);
    const poop={x:x*TILE,y:z*TILE,floor:0,fromRat:true};
    G.poops.push(poop);ch.update(.033);G.poops.pop();
    check(ch.museumDone&&ch.ch4Count===1,'alternate droppings trigger');
    const plan=CITYGAME.current().plan,unit=plan.objs.find(o=>o.fixtureName==='case-14.23');
    check(CITYDAMAGE.damage(unit,99,true,false),'break display case');
    CITYGAME.leaveBuilding();CITYGAME.enterBuilding(id,1);
    check(CITYGAME.current().plan.slots[unit.roomSlot].broken&&
      !CITYACT.listIndoor(CITYGAME.current().plan).some(t=>t.ref.host?.fixtureName===unit.fixtureName),'no ghost display or action after re-entry');
    CITYGAME.leaveBuilding();CITYGAME.enterBuilding(id,2);
    const cabinet=CITYGAME.current().plan.objs.find(o=>o.fixtureName==='case14.3');
    check(CITYDAMAGE.damage(cabinet,99,true,false)&&!mouseText.parent.visible,'no hovering specimen labels');
    const ghost=MUSEUM.parts.mouse.children.some(m=>m._kitBaked&&m.geometry.attributes.position.array.some(n=>n!==0));
    check(!ghost,'no hovering mouse bones');
  }
  Tide.inspect=()=>{
    if(guarded)rat.inv=60;
    try{
      it??=route();
      const result=it.next();shot=result.value||'';finished=result.done;
    }catch(e){
      errors.push(e.message+' '+String(e.stack).slice(0,570));finished=true;shot='';
    }
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished});
})();
