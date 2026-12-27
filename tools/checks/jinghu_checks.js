// 在临时原生工程中检查真实门槛、楼板、碰撞、人员与破坏持久性。
(()=>{
  const {stadium,garage,music}=JinghuSite;
  let count=0,finished=false,shot='',play;
  const errors=[];
  function check(ok,name){count++;if(!ok)errors.push(name);}
  function stand(x,z,ang=0){
    rat.x=x*TILE;rat.y=z*TILE;rat.ang=ang;
    rat.vx=rat.vy=rat.jumpY=rat.jumpVy=0;rat.path=[];C3.snap();
  }
  function enter(id,level){
    check(CITYGAME.enterBuilding(id,level)&&G.inBuilding?.id===id&&G.inBuilding.level===level,id+' / '+level);
    const p=CITYGAME.current().plan;
    for(const q of [p.elevator,p.stairs])for(let j=0;j<(id===stadium?4:2);j++)for(let i=0;i<q.w;i++){
      const x=p.x0+q.gx+i+.5,z=p.y0+q.gy+q.h+j+.5;
      check(!CONTACT3.roomBlocked(p,x,z,.19),'blocked landing '+id+' / '+level+' '+x+','+z);
    }
    return p;
  }
  function* view(name,x,y,z,a,b,c,fov=61){
    const camera=new THREE.PerspectiveCamera(fov,1.6,.05,1300);
    camera.position.set(x,y,z);camera.lookAt(new THREE.Vector3(a,b,c));camera.updateMatrixWorld(true);
    Tide.inspectionCamera=camera;Tide.editorPreview=true;
    // 室内大批角色按原生每帧预算逐个入场，俯瞰需要等新街区的贴图和地块提交。
    const settle=name==='football'?86:name==='stadium'?24:name==='drills'?20:7;
    for(let i=0;i<settle;i++)yield;
    yield name;
  }
  // 使用游戏实际跟拍取景，避免固定的验收相机掩盖钻台、穿椅和缩臂问题。
  function* follow(name,x,z,yaw,pitch=.24){
    Tide.editorPreview=false;Tide.inspectionCamera=null;
    stand(x,z,Math.atan2(-Math.cos(yaw),-Math.sin(yaw)));
    C3.yaw=yaw;C3.pitch=pitch;C3.snap();
    for(let i=0;i<14;i++)yield;
    const eye=C3.camera.position;
    check(eye.y>CITYGAME.floorBaseY()+CONTACT3.footing(eye.x,eye.z,0)+.025,name+' camera below surface');
    yield name;
  }
  function liftReturn(id){
    const g=CITYGAME.current().plan.lift;
    stand(g.x,g.front+.46,-Math.PI/2);
    check(CITYGAME.useLift(),'call '+id);
    for(let i=0;i<100&&CITYGAME.liftState()?.phase!=='open';i++)CITYGAME.updateVertical(.05);
    const approach=z=>{
      const steps=Math.round(Math.abs(z-rat.y/TILE)/.04),dir=Math.sign(z-rat.y/TILE);
      rat.ang=dir*Math.PI/2;
      let stride=0;
      for(let i=0;i<steps;i++){
        const a=rat.x,b=rat.y;
        rat.vx=0;rat.vy=dir*2.4*TILE;
        if(!CITYGAME.moveVertical(1/60))CONTACT3.move(rat,0,rat.vy/60,11);
        CITYGAME.updateVertical(1/60);
        stride=Math.max(stride,Math.hypot(a-rat.x,b-rat.y)/TILE);
      }
      rat.vy=0;
      check(stride<.085&&!CITYGAME.onStairs()&&Math.abs(rat.y/TILE-z)<.1,id+' lift threshold '+stride+' '+rat.y/TILE+' -> '+z);
    };
    approach(g.z);
    const destination=id===stadium?0:1;
    check(CITYGAME.enterFloor(destination),'board '+id);
    const x=rat.x,z=rat.y;
    for(let i=0;i<80&&G.inBuilding?.riding;i++)CITYGAME.updateVertical(.05);
    check(G.inBuilding?.level===destination&&Math.hypot(rat.x-x,rat.y-z)<.01,'continuous lift '+id);
    approach(g.front+.66);
    approach(g.z);
    check(CITYGAME.liftState()?.canChoose,'return to same car '+id);
  }
  function walk(dx,dz,frames){
    rat.ang=Math.atan2(dz,dx);
    for(let i=0;i<frames;i++){
      rat.vx=dx*2.4*TILE;rat.vy=dz*2.4*TILE;
      CONTACT3.move(rat,rat.vx/60,rat.vy/60,11);
      CITYGAME.update(.016);
    }
    rat.vx=rat.vy=0;
  }
  // 路径只在起点放置一次角色。每小步经过正式的跨层判定和身体碰撞，途中不能重定位。
  function traverse(points,name,publicOnly=false){
    let jump=0,peak=0,error='';
    for(const [x,z] of points){
      const a=rat.x/TILE,b=rat.y/TILE,d=Math.hypot(x-a,z-b);
      if(d<.001)continue;
      const frames=Math.ceil(d/.04);
      rat.ang=Math.atan2(z-b,x-a);
      rat.vx=(x-a)*TILE*60/frames;rat.vy=(z-b)*TILE*60/frames;
      for(let i=0;i<frames;i++){
        const y=CITYGAME.floorBaseY();
        if(!CITYGAME.moveVertical(1/60))CONTACT3.move(rat,rat.vx/60,rat.vy/60,11);
        CITYGAME.updateVertical(1/60);
        if(publicOnly&&G.inBuilding?.level===4&&JinghuSite.contains(JinghuForm.field,...JinghuForm.local(rat.x/TILE,rat.y/TILE)))
          error=' crossed the field';
        jump=Math.max(jump,Math.abs(CITYGAME.floorBaseY()-y));
        peak=Math.max(peak,CONTACT3.footing(rat.x/TILE,rat.y/TILE,0));
      }
      if(Math.hypot(x-rat.x/TILE,z-rat.y/TILE)>.12){
        error+=' target '+[x,z]+' reached '+[rat.x/TILE,rat.y/TILE];break;
      }
    }
    rat.vx=rat.vy=0;
    check(!error&&jump<.055,name+' jump '+jump+error);
    return peak;
  }
  // 从专梯逐格向四周探路，使用实墙接触面，连通的每一格都应留在球队区。
  // 首层只截去门外街道。三层同时要求两间更衣室、裁判室和队医室门口确实可达。
  function isolation(p,start,inside,targets){
    const queue=[start],seen=new Set(),reached=new Set();
    for(let i=0;i<queue.length;i++){
      const [x,z]=queue[i];
      if(!inside(x,z)){check(false,'public shortcut to team area '+p.label+' '+x+','+z);return;}
      targets.forEach(([a,b],k)=>{if(Math.hypot(a-x,b-z)<.27)reached.add(k);});
      for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const a=x+dx*.2,b=z+dz*.2,key=Math.round(a*5)*4096+Math.round(b*5);
        if(seen.has(key)||p.level===1&&b>=JinghuForm.squadDoor.z)continue;
        seen.add(key);
        if(!CONTACT3.roomBlocked(p,a,b,.17))queue.push([a,b]);
      }
    }
    check(queue.length>25&&reached.size===targets.length,
      'private suite connected '+p.label+' reached '+[...reached]+' of '+targets.length);
  }
  function* route(){
    VisualSettings.setHour(14.5);
    CITYGAME.goto(606,470);
    for(const [kind,x,z,r,b] of JinghuSite.plots){
      const f=CITY3D.fillAt(x,z);
      const core=(r-x+1)*(b-z+1);
      check(f?.jinghu&&f.kind===kind&&(f.forecourt?f.painted>core:f.painted===core),'planned lot '+kind+' '+x+','+z);
    }
    const plaza=CITY3D.fillAt(605,474);
    check(plaza?.forecourt===stadium&&plaza.area===777,'south forecourt follows the kerbs');
    const cells=new Set();
    for(const [left,z,w] of plaza.spans){
      for(let x=left;x<left+w;x++){
        cells.add(z*CITY3D.COLS+x);
        check(CITY3D.fillAt(x,z)===plaza&&!CITY3D.roadAt(x+.5,z+.5)?.onRoad,'forecourt boundary '+x+','+z);
      }
    }
    check(cells.size===plaza.painted&&cells.size===plaza.area,'same forecourt in map and city');
    for(let z=465;z<=482;z++)check(!CITY3D.isReserved(605,z),'clear approach '+z);
    const free=(x,z)=>!CONTACT3.blocked(x*TILE,z*TILE,.21*TILE,0,1.65);
    for(const x of [JinghuForm.squadDoor.x,605.5]){
      for(let z=465.5;z<483;z+=.5)for(const dx of [-.78,0,.78])
        check(free(x+dx,z),'plaza approach '+(x+dx)+','+z);
    }
    for(let x=582.5;x<623;x+=.5)for(const z of [474.32,475,475.68])
      check(free(x,z),'plaza crossing '+x+','+z);
    const counters=CP3.interactables().filter(it=>it.owner.marketStock&&CITY3D.fillAt(it.cx,it.cz)===plaza);
    check(counters.length===2&&new Set(counters.map(it=>it.label)).size===2,'both forecourt stalls have stock');
    for(const it of counters)check(it.action==='buyFood'&&free(it.x,it.z),'customer access '+it.label);
    check(!free(594.96,469.34)&&free(594.96,472.17),'photo plinth and standing room');
    check(!free(595.74,478.73)&&free(595.74,479.86),'walk between shelter supports');
    yield* view('stadium',650,61,512,617,6,447,54);
    const facade=[];
    JINGHU.root(stadium).getObjectByName('镜湖足球场 / hood').traverse(o=>{if(o.name)facade.push(o.name);});
    check(facade.filter(x=>x.replace(/\s/g,'')==='镜湖足球场').length===2,'two Chinese facade signs');
    yield* view('plaza',609,32,505,603,0,472,46);
    yield* view('plaza_west',598.38,1.79,475.6,594.64,2.08,468.9,68);
    yield* view('plaza_east',620.15,2.24,475.41,615.3,1.45,469.92,70);
    yield* view('plaza_shelter',590.45,1.64,474.83,596.29,1.35,479.85,68);
    yield* view('plaza_rest',610.23,2.47,474.47,614.41,1.24,479.48,69);
    yield* view('arrival',605.48,1.68,479.5,605.5,5,455,76);
    yield* view('shore',676,21,426,655,1,416,62);
    yield* view('underpass',632,2,472,639,3,441,72);
    const gate=JinghuForm.busDoor,mid=(gate.z0+gate.z1)/2;
    CITYGAME.goto(632,Math.floor(mid));stand(632.42,mid,Math.PI);
    yield* view('bus_gate',635.26,1.33,mid-.38,630.5,1.54,mid,69);
    const stop=CL3.busNetwork().stops.find(s=>s.name==='镜湖足球场'&&s.x<635);
    check(stop&&gate.z0-stop.z>.6&&mid-stop.z<3,'gate beside the bus pole');
    for(const z of [mid-1,mid,mid+1])
      check(CR3.pavingYAt(gate.x+.47,z)>.1,'paved east threshold '+z);
    check(CITYGAME.previewPlan()?.stadium,'preview from bus stop');
    walk(-1,0,49);
    check(G.inBuilding?.id===stadium&&rat.x/TILE<630.89,'bus stop to stadium');
    walk(1,0,40);
    check(!G.inBuilding&&rat.x/TILE>631.35,'stadium to bus stop');
    yield* view('parking_sign',636.2,1.35,464.5,640,2.09,464.5,67);
    {
      const F=JinghuForm,{x,z}=F.squadDoor,g=F.squadFlight;
      CITYGAME.goto(Math.floor(x),z+1);stand(x,z+1.25,-Math.PI/2);
      yield* view('team_entry',x,1.53,z+5.33,x,1.83,z-.25,64);
      walk(0,-1,47);
      check(G.inBuilding?.id===stadium&&G.inBuilding.level===1&&rat.y/TILE<z-.42,'separate team street threshold');
      if(G.inBuilding){
        isolation(CITYGAME.current().plan,g.entry,(a,b)=>a>587.5&&a<591.5&&b>442.5,[[x,z-.48]]);
        traverse([g.entry,g.door,[x,440.81]],'team entrance to private hall');
        check(G.inBuilding?.level===3&&!CITYGAME.onStairs(),'team bypasses lobby and fitness');
        yield* view('team_hall',589.49,7.95,440.89,595.14,8.1,440.95,83);
        traverse([g.door,g.entry,[x,z-.54]],'team hall to street');
        walk(0,1,48);
        check(!G.inBuilding&&rat.y/TILE>z+.67,'team street exit');
      }
    }
    for(const [i,g] of JinghuForm.entryFlights.entries()){
      const x=i?606.5:604.5;
      CITYGAME.goto(Math.floor(x),457);stand(x,457.17,-Math.PI/2);
      CITYGAME.update(.016);
      walk(0,-1,66);
      check(G.inBuilding?.id===stadium&&G.inBuilding.level===1&&rat.y/TILE<454.91,'south open door '+x);
      if(!G.inBuilding)continue;
      const path=[[x,453.64],[g.entry[0],453.64],g.entry,g.door,[g.door[0],JinghuForm.concourse.cross]];
      traverse(path,'south entrance to main concourse '+x);
      check(G.inBuilding?.level===3&&!CITYGAME.onStairs(),'street to concourse '+x);
      traverse([...path].reverse().slice(1),'main concourse to southern lobby '+x);
      walk(0,1,94);
      check(!G.inBuilding&&rat.y/TILE>456.86,'south exit '+x);
    }
    for(const l of [0,1,2]){
      const p=enter(stadium,l+1);
      check(p.activities.length>=3,'equipment '+l);
      if(l===0){
        liftReturn(stadium);enter(stadium,1);
        const ctx=CITYGAME.current(),stock=indoorStock(),hook=IndoorActivities.PROGRAM_HOOKS.lobby;
        check(!stock.nearest(ctx,hook,2.1*TILE,592*TILE,433.5*TILE)&&
          stock.nearest(ctx,hook,2.1*TILE,605.5*TILE,442.5*TILE)?.o.programFixture==='broadcast','only the service desk operates the PA');
        check(p.objs.filter(o=>o.honours).length===4&&p.objs.filter(o=>o.teamShop).length===3,'club shop and history display');
        stand(592,436.38);
        yield* view('team_store',592,1.34,436.38,592,1.3,428,72);
        yield* view('history',601,1.65,433,611,1.47,426,70);
        yield* view('west_steps',583.6,.8,452.61,583.6,1.74,448.1,74);
        stand(605.5,454);
        yield* view('lobby',605.5,1.55,455.43,605.5,1.52,437.6,80);
        yield* follow('lobby_walk',605.5,452.14,0,.14);
        yield* view('ticket',594.4,1.53,454.79,594,1.36,450,77);
        yield* view('broadcast',605.5,1.59,447.2,605.5,1.46,442,70);
        check(!CONTACT3.roomBlocked(p,605.45,451,.18),'clear sightline between express stairs');
        stand(gate.x-.62,mid);
        const east=JinghuForm.entryFlights[1];
        traverse([[613.8,mid],[613.8,453.48],east.entry,east.door,[east.door[0],JinghuForm.concourse.cross]],'bus door via east stair');
        check(G.inBuilding.level===3&&!CITYGAME.onStairs(),'bus to 3F');
      }else if(l===1){
        check(Math.abs(p.ceilY-5.862)<.002,'training ceiling follows gallery slab');
        check(p.activities.every(a=>{
          const x=p.x0+a.cx,z=p.y0+a.cy;
          return (z<436||z>=440)&&!p.galleryVoids.some(([l,t,r,b])=>x>=l&&x<=r&&z>=t&&z<=b);
        }),'clear running lanes and stair shafts');
        stand(596,441);
        yield* view('training',596,4.8,441.13,610,4.51,431,78);
        yield* view('weights',598.12,4.92,446.36,592.4,3.98,444.8,74);
        check(p.objs.filter(o=>o.sportsGym).length===14,'running and strength equipment');
      }else{
        stand(592.7,434.36);
        yield* view('home_room',592.94,8.02,434.38,589.1,7.55,432.2,80);
        stand(592.71,455.76);
        yield* view('away_room',592.88,7.93,455.82,589,7.67,457.44,80);
        stand(608,440.1);
        yield* view('cafe',608,8,440.1,607.5,7.72,435,78);
        const {west,north,south,cross}=JinghuForm.concourse;
        yield* view('concourse',600.5,7.91,442.92,617,8.14,cross,80);
        yield* view('gate_a',west,7.98,north,594,8.07,426.9,77);
        isolation(p,JinghuForm.squadFlight.door,(x,z)=>x>582.82&&x<596.5&&z>430.5&&z<459.34&&
          (x>587.5||z<438.5||z>450.5),[...p.teamRooms.map(r=>r.exit),[595.1,444],[595.1,447]]);
        check(!G.npcs.some(n=>n.matchTeam!=null),'no duplicate footballers in lockers during play');
        const posts=RoomShifts.current().members.filter(n=>!n.post&&n.cityHome).map(n=>n.cityHome);
        check(!posts.some(h=>Math.abs(h.x+.5-west)<.86&&h.y+.5>=north-.86&&h.y+.5<=south+.86),
          'west hall free of assigned standing posts');
        check(!G.npcs.some(n=>!n.post&&!n.shiftExit&&p.teamRooms.some(r=>
          n.x/TILE>r.x&&n.x/TILE<r.x+9.5&&n.y/TILE>r.z+.5&&n.y/TILE<r.z+8)),'no casual spawns in team rooms');
        stand(640,442);
        yield* view('gallery',635,8.18,439,648,8.05,444,79);
      }
    }
    const hall=CITYGAME.current(),spectators=G.npcs,fixtures=CITYACT.indoorRecs(),p3=WorldManager.concourse();
    check(p3?.room?.plan.jinghuParking&&p3.room.built.group.parent&&p3.state.npcs!==spectators,'P3 already live across the hall');
    check(fixtures.length>0,'P3 preview keeps hall fixtures');
    stand(654.45,454.25);
    yield* view('garage_link',654.44,7.7,451.87,652.5,7.64,460.1,76);
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    const previousLens=[C3.yaw,C3.pitch,C3.dist];
    const acrossDoor=side=>{
      C3.yaw=side===1?0:Math.PI;C3.pitch=.18;C3.setZoom(2.6);C3.snap();
      for(let i=0;i<5;i++){C3.update(.025);C3.finishFrame();}
      check(side*(C3.camera.position.z-JinghuSite.link.z)>1,'follow camera through P3 door '+side);
    };
    acrossDoor(1);
    walk(0,1,40);
    check(G.inBuilding?.id===garage&&G.inBuilding.level===2&&rat.y/TILE>455.4,'walk into P3');
    check(CITYGAME.current().built===p3?.room?.built&&G.npcs===p3.state.npcs,'P3 keeps the visible model and people');
    const behind=WorldManager.concourse();
    check(behind?.room?.built===hall.built&&behind.state.npcs===spectators,'hall remains live behind the player');
    check(CITYACT.indoorRecs().length>0&&CITYACT.indoorRecs()!==fixtures,'P3 uses its own fixtures');
    acrossDoor(-1);
    C3.yaw=previousLens[0];C3.pitch=previousLens[1];C3.setZoom(previousLens[2]);
    walk(0,-1,40);
    check(G.inBuilding?.id===stadium&&rat.y/TILE<454.7,'walk out of P3');
    check(CITYGAME.current().built===hall.built&&G.npcs===spectators&&CITYACT.indoorRecs()===fixtures,'hall keeps its model, people and fixtures');
    check(WorldManager.concourse()?.room?.built===p3?.room?.built,'P3 remains mounted after return');
    for(let l=0;l<4;l++){
      const p=enter(garage,l);
      if(l!==2)check(!WorldManager.concourse()?.peer,'release adjacent gallery on P level '+l);
      if(l<3)check(p.objs.some(o=>o.kind==='car'),'parking '+l);
      if(l===2){
        stand(654.5,465);
        yield* view('parking',654.51,8.02,465.22,652,7.74,455,77);
      }
    }
    {
      const F=JinghuForm,cuts=CITY3D.stationCuts.filter(h=>h.hub===stadium);
      check(cuts.length===2&&[F.lift,F.stairs].every(([x,z,u,v])=>
        cuts.some(h=>h.island>=0&&JSON.stringify(h.points)===JSON.stringify([[x,z],[u,z],[u,v],[x,v]]))),
        'shared terrain and sea cut only at stadium shafts');
      const lower=enter(stadium,0),s=lower.flight,g=lower.lift;
      check(!lower.exit&&g.fixedLanding&&lower.directoryLabels[0]==='B1'&&Math.abs(s.rise-5.68)<.001&&
        !LANDING3.segment(lower,s,-1),'B1 stair end and variable rise');
      stand(g.x,g.front+.46,-Math.PI/2);
      check(CITYGAME.useLift(),'call stadium B1');
      for(let i=0;i<100&&CITYGAME.liftState()?.phase!=='open';i++)CITYGAME.updateVertical(.05);
      stand(g.x,g.z,-Math.PI/2);
      for(const level of [1,0]){
        check(CITYGAME.enterFloor(level),'board for '+level);
        let maxStep=0,drift=0;
        for(let i=0;i<180&&CITYGAME.isRiding();i++){
          const y=CITYGAME.floorBaseY();
          CITYGAME.updateVertical(1/60);
          maxStep=Math.max(maxStep,Math.abs(CITYGAME.floorBaseY()-y));
          drift=Math.max(drift,Math.abs(CITYGAME.floorBaseY()-CITYGAME.elevatorRig().group.position.y));
        }
        const p=CITYGAME.current().plan;
        check(!CITYGAME.isRiding()&&G.inBuilding.level===level&&maxStep<.25&&drift<.001&&
          Math.abs(CITYGAME.floorBaseY()-(level?.13:-5.55))<.001&&Math.abs(rat.x/TILE-g.x)<.001&&
          Math.abs(rat.y/TILE-g.z)<.001&&(!level||Math.abs(p.flight.downFlight.rise-s.rise)<.001),
          'B1 lift continuous to '+level+' drift '+drift+' jump '+maxStep);
      }
    }
    // 进入 B1 后，在该层的实际碰撞与合批几何上检查。
    {
      const room=CITYGAME.current().plan,practice=room.objs.filter(o=>o.practice);
      for(const [name,n] of Object.entries({goal:2,end:2,side:4,cone:6,balls:1})){
        const group=practice.filter(o=>o.practice===name);
        check(group.length===n&&group.every(o=>o.fragments?.length&&o.roomBounds),'B1 equipment '+name);
      }
      check(Math.abs(CONTACT3.footing(607,439,0)-room.surfaceY-.063)<.001,'B1 turf');
      for(const t of [-1,1]){
        const x=607+t*8.67;
        for(const z of [438.5,439.5,440.5])check(!CONTACT3.roomBlocked(room,x,z,.21),'B1 open gate '+x+','+z);
        for(const z of [437.5,441.5])check(CONTACT3.roomBlocked(room,x,z,.14),'B1 sideline '+x+','+z);
        check(CONTACT3.roomBlocked(room,607,439+t*11.918,.12),'B1 end net '+t);
        check(!CONTACT3.roomBlocked(room,607,439+t*9.5,.14),'B1 open goal '+t);
        check(CONTACT3.roomBlocked(room,608.19,439+t*9.5,.1),'B1 goalpost '+t);
        check(CONTACT3.roomBlocked(room,607,439+t*10.32,.1),'B1 raked net '+t);
      }
      check(CONTACT3.roomBlocked(room,610.17,432.518,.1)&&!CONTACT3.roomBlocked(room,610.7,432.518,.1),'B1 cone footprint');
      check(!CONTACT3.roomBlocked(room,602.9,443.35,.14),'B1 flat ladder');
      check(!CONTACT3.roomBlocked(room,607,439,.28)&&!room.objs.some(o=>o.sportsGym&&o.kind==='treadmill'),'practice circle stays clear');
      yield* view('practice',600.46,room.floorY+4.53,450.45,607.7,room.floorY+.25,438.82,76);
    }
    {
      const F=JinghuForm,mid=enter(stadium,2);
      check(F.entryFlights.length===2&&mid.galleryVoids.length===3&&
        !mid.galleryFlights?.some(g=>g.cut),'training floor skips south express stairs');
      for(const g of F.expressFlights){
        const [x,z]=g.point(g.run/2);
        check(CONTACT3.roomBlocked(mid,x,z,.15)&&CONTACT3.roomBlocked(mid,x+g.rail,z,.15),
          g.name+' training deck void and guard');
      }
      for(const g of F.expressFlights){
        const low=enter(stadium,g.lower);
        check(low.galleryFlights.includes(g)&&BuildingDamage.flightOpen(stadium,g)&&
          !CONTACT3.roomBlocked(low,...g.entry,.18),g.name+' south lobby approach');
        stand(...g.entry,-Math.PI/2);
        let jump=0,midStop=false;
        function step(dir){
          const before=CITYGAME.floorBaseY();
          const x=g.dx*dir,y=g.dz*dir;
          rat.vx=x*2.4*TILE;rat.vy=y*2.4*TILE;
          if(!CITYGAME.moveVertical(1/60))CONTACT3.move(rat,rat.vx/60,rat.vy/60,11);
          CITYGAME.updateVertical(1/60);
          if(G.inBuilding.level===2)midStop=true;
          jump=Math.max(jump,Math.abs(CITYGAME.floorBaseY()-before));
        }
        const total=Math.round((g.run+1.1)/.04);
        for(let j=0;j<120;j++)step(1);
        const paused=CITYGAME.floorBaseY();
        for(let j=0;j<6;j++)step(0);
        check(CITYGAME.onStairs()&&paused>2.8&&paused<3.8&&Math.abs(CITYGAME.floorBaseY()-paused)<.001,g.name+' pause near 2F');
        for(let j=120;j<total;j++)step(1);
        const upper=CITYGAME.current().plan;
        check(upper.level===g.upper&&!CITYGAME.onStairs()&&upper.galleryFlights?.includes(g)&&
          !CONTACT3.roomBlocked(upper,...g.door,.18)&&Math.hypot(rat.x/TILE-g.door[0],rat.y/TILE-g.door[1])<.18,g.name+' reaches 3F');
        for(let j=0;j<total;j++)step(-1);
        check(G.inBuilding.level===g.lower&&!CITYGAME.onStairs()&&!midStop&&jump<.055&&
          Math.hypot(rat.x/TILE-g.entry[0],rat.y/TILE-g.entry[1])<.16,g.name+' 3F to 1F max step '+jump);
      }
    }
    // 排班只允许在指定门口和更衣区换班。两层的时间窗不能与场上名单重叠。
    {
      const F=JinghuForm;
      for(const [time,level,count] of [[13.5,1,1],[13.86,3,10],[16.55,3,10]]){
        VisualSettings.setHour(time);
        enter(stadium,level===3?2:3);enter(stadium,level);
        const team=G.npcs.filter(n=>n.matchTeam!=null);
        check(JinghuMatch.schedule().minute===CityTime.minute(),'manual seek aligned '+time);
        const at=(a,[x,z])=>a&&Math.hypot(a.x/TILE-x,a.y/TILE-z)<.01;
        check(team.length===count&&team.every(n=>{
          const outer=level===1?[F.squadDoor.x,F.squadDoor.z-.46]:F.squadFlight.door;
          const inner=level===1?F.squadFlight.entry:F.teamFlights[n.matchTeam].entry;
          return at(n.shiftDoor.arrival,time<14?outer:inner)&&at(n.shiftDoor,time<14?inner:outer);
        }),'team roster at '+time+' level '+level+' count '+team.length);
        if(time===13.86)yield* view('changing',593.05,8.12,434.65,589.95,7.7,432.47,79);
      }
      // 不推进市民避让的逐步遍历放在闭馆时，营业时的值守位和碰撞另行检查。
      VisualSettings.setHour(4);
      enter(stadium,1);enter(stadium,3);
      const {west,east,north,south,cross,transfer}=F.concourse;
      stand(...F.visitHall[0]);
      traverse(F.visitHall.slice(1),'visitor lift to north hall outside team wing');
      traverse([[east,north],[east,south],[west,south],[west,cross],[west,north],[west,cross],[transfer,cross],
        [transfer,452.5],[654.5,452.5],[654.5,454.23]],'complete 3F circuit to P3');
      check(G.inBuilding.level===3&&!CITYGAME.onStairs(),'3F circuit stays level');
      traverse([[654.5,452.5],[transfer,452.5],[transfer,442.5],[644.83,442.5]],'P3 to metro');
    }
    // 从各自的柜前通道，经独立梯段上到西门两翼，原路回到同一间更衣室。
    for(const g of JinghuForm.teamFlights){
      const p=enter(stadium,g.lower),r=p.teamRooms[g.team];
      check(p.objs.filter(o=>o.teamRack===JinghuForm.squads[g.team]).length===2,'team equipment '+g.name);
      for(let x=r.x+2.1;x>=g.entry[0];x-=.12)
        check(!CONTACT3.roomBlocked(p,x,g.entry[1],.18),'locker passage '+g.name+' '+x);
      stand(...JinghuForm.squadFlight.door);
      traverse([...r.approach.slice(1),...r.tunnel.slice(1)],'team arrival via locker to tunnel '+g.name);
      for(const sign of [1,-1]){
        const y=g.dz*sign,goal=sign===1?g.door:g.entry;
        let maxStep=0;
        rat.ang=y*Math.PI/2;
        for(let i=0;i<Math.round((g.run+1.1)/.04);i++){
          const before=CITYGAME.floorBaseY();
          rat.vx=0;rat.vy=y*2.4*TILE;
          if(!CITYGAME.moveVertical(1/60))CONTACT3.move(rat,0,rat.vy/60,11);
          CITYGAME.updateVertical(1/60);
          maxStep=Math.max(maxStep,Math.abs(CITYGAME.floorBaseY()-before));
        }
        check(G.inBuilding?.level===(sign===1?4:3)&&!CITYGAME.onStairs()&&maxStep<.055&&
          Math.hypot(rat.x/TILE-goal[0],rat.y/TILE-goal[1])<.12,'team stairs '+g.name+' '+sign+' jump '+maxStep);
      }
      traverse([...r.tunnel.slice(0,-1).reverse(),...r.approach.slice(0,-1).reverse()],'locker to dedicated stair '+g.name);
    }
    const fanCount=()=>G.npcs.filter(n=>n.eventNpc?.seatAnchor).length;
    const phase=(name,count,ball)=>{
      const stats=JinghuMatch.stats();
      check(stats.phase===name&&stats.players===count&&stats.ball===ball,
        'expected '+name+' got '+JSON.stringify(stats));
    };
    VisualSettings.setHour(10);
    enter(stadium,4);
    stand(...JinghuForm.world(-1,0));
    const carpet=JINGHU.root(stadium).getObjectByName('足球场草皮');
    check(carpet?.material?.tideSurface?.kind==='sportsTurf'&&carpet.position.y===JinghuForm.grass&&
      carpet.geometry.attributes.uv.getY(0)===JinghuForm.halfWidth,'continuous turf and painted pitch dimensions');
    yield* view('empty',620,16.7,454.48,601,11.78,441.5,78);
    const turfView=function*(name,u,h,v,x,z,fov){
      const [a,b]=JinghuForm.world(u,v),[c,d]=JinghuForm.world(x,z);
      yield* view(name,a,JinghuForm.grass+h,b,c,JinghuForm.grass,d,fov);
    };
    yield* turfView('grass_close',1.16,.49,3.97,-.42,2.26,65);
    yield* turfView('goal_area',15.67,1.28,-3.1,20.84,0,70);
    yield* view('field_access',594,14.2,445,583.5,12.1,445.5,84);
    phase('empty',0,false);
    check(!fanCount(),'no crowd between bookings');
    // 空场走过每条看台台阶。沿两条侧板的中点连线取样，角部有切向偏移。
    {
      const F=JinghuForm,p=CITYGAME.current().plan;
      function mid(f,t){
        const [u,,v]=F.row(f.a,t,0),[x,,z]=F.row(f.b,t,0);
        return F.world((u+x)/2,(v+z)/2);
      }
      const bank=F.sections.flatMap(s=>s.chairs.flat());
      check(new Set(F.fans).size===F.fans.length&&F.fans.every(f=>bank.includes(f))&&bank.length===696&&F.fans.length===76,'unique assigned seats');
      check(CONTACT3.roomBlocked(p,...F.world(0,13.58),.15),'spectator rail');
      // 三道口均须能从真实上口到达草地，参观通道两端各有四米直行净空。
      {
        const clear=(path,r=.18)=>path.slice(1).every(([x,z],i)=>{
          const [a,b]=path[i],n=Math.ceil(Math.hypot(x-a,z-b)/.07)||1;
          for(let j=0;j<=n;j++)if(CONTACT3.roomBlocked(p,a+(x-a)*j/n,b+(z-b)*j/n,r))return false;
          return true;
        });
        const toField=[[581.53,442.66],F.world(...F.visit),F.world(-21.4,F.visit[1])];
        check(clear([[581.7,440.05],[581.7,444.05],...toField]),'4F lift approach and visitor gate');
        const {x,mid,front}=p.flight,down=x+mid;
        check(clear([[down,front+.08],[down,front+4.08],[down,front+.61],[581.53,front+.61],...toField]),
          '4F stair approach and visitor gate');
        for(const g of F.teamFlights){
          const s=g.team?1:-1,v=s*4.25;
          check(clear([g.door,F.world(-23.52,v),F.world(-21.41,v)],.24),'team pitch route '+g.name);
          check([[-23.65,3.35],[-28,8.52],[-23.4,8.52]].every(([u,b])=>CONTACT3.roomBlocked(p,...F.world(u,s*b),.07)),
            'separate team, visitors and spectators '+g.name);
        }
        check(F.fenceHeight<.9&&F.stand.handrail<.9,'low sightline through stand aisles');
        for(const [[x,z],[u,v],h=F.fenceHeight] of F.fence){
          const d=Math.hypot(u-x,v-z);
          function across(t,dy=-.16){
            const [a,b]=F.world((x+u)/2+t*(v-z)/d,(z+v)/2+t*(x-u)/d);
            return {x:a,y:p.floorY+h+dy,z:b};
          }
          check(CONTACT3.cameraFraction(across(-.13),across(.13),p.floorY,.005)<.99,
            'solid rail at '+[x,z,u,v].join(','));
          if(d>6)check(CONTACT3.cameraFraction(across(-.13,.15),across(.13,.15),p.floorY,.005)>.99,
            'no invisible extension above rail '+[x,z,u,v].join(','));
        }
      }
      check(F.sections.length===14&&F.aisles.length===17,'shared stand aisles');
      for(const sector of F.sections){
        const sealed=Array.from({length:sector.rows},(_,k)=>mid(sector,(k+.5)/sector.rows))
          .every(([x,z])=>CONTACT3.roomBlocked(p,x,z,.1));
        check(sealed,'solid seating rows '+sector.id);
      }
      for(const f of F.aisles){
        const {height,steps}=f;
        for(let i=0;i<steps;i++){
          const [x,z]=mid(f,(f.treads[i]+f.treads[i+1])/2);
          check(Math.abs(CONTACT3.footing(x,z,0)-(i+1)*height/steps)<.001&&
            !CONTACT3.roomBlocked(p,x,z,.09),'stand '+F.aisles.indexOf(f)+' tread '+i);
        }
        const [x,z]=mid(f,-.36/f.depth),[u,v]=mid(f,f.stop),dx=(u-x)/90,dz=(v-z)/90;
        stand(x,z,Math.atan2(dz,dx));
        let top=0,last=CONTACT3.footing(x,z,0),jump=0;
        for(const s of [1,-1]){
          rat.ang=Math.atan2(s*dz,s*dx);
          for(let i=0;i<90;i++){
            CONTACT3.move(rat,s*dx*TILE,s*dz*TILE,11);
            const y=CONTACT3.footing(rat.x/TILE,rat.y/TILE,0);
            top=Math.max(top,y);jump=Math.max(jump,Math.abs(y-last));last=y;
          }
        }
        check(Math.abs(top-height)<.001&&last<.04&&jump<=height/steps+.001,'walk stand '+F.aisles.indexOf(f)+' peak '+top+' jump '+jump+' end '+last);
      }
      for(const s of [-1,1]){
        check(CONTACT3.roomBlocked(p,...F.world(12.319*s,F.benchZ+.035),.14),'touchline cooler '+s);
        const at=u=>{const [x,z]=F.world(s*u,14.31);return {x:x*TILE,y:z*TILE};};
        check(npcClearPath(at(.5),at(20.7),11*1.04),'spectator path behind touchline bench '+s);
      }
      check(F.fans.every(f=>!CONTACT3.roomBlocked(p,...f.aisle,.25)),'clear spectator assembly points');
      // 每区从末排走下台阶，经边线和角厅到下层环廊，再按原路返回。
      const used=new Set();
      for(const sector of F.sections){
        const {gate,access,accessPath,id}=sector;
        const path=[...gate.lobby,...accessPath];
        stand(...path.at(-1));
        traverse([...path].reverse().slice(1),'sector '+id+' down to 3F junction',true);
        const hall=G.inBuilding?.level===3&&!CITYGAME.onStairs();
        if(hall)used.add(gate);
        check(hall,'sector '+id+' to '+gate.name);
        if(!hall){enter(stadium,4);continue;}
        const peak=traverse(path.slice(1),'3F junction to sector '+id,true);
        check(G.inBuilding?.level===4&&!CITYGAME.onStairs()&&Math.abs(peak-access.height)<.001,'return to '+id+' peak '+peak);
        if(G.inBuilding?.level!==4||CITYGAME.onStairs())enter(stadium,4);
      }
      check(used.size===4,'all corner gates serve seating');
      const gate=F.gates.at(-1);
      yield* view('corner_gate',...tripod(gate.run+.95,1.4,14.3),...tripod(3,0,10.9),75);
      function tripod(s,off,y){
        const [x,z]=gate.point(s,off);
        return [x,y,z];
      }
      stand(...gate.door);
      const stride=dir=>{
        const x=gate.dx*dir,y=gate.dz*dir;
        rat.vx=x*2.4*TILE;rat.vy=y*2.4*TILE;
        if(!CITYGAME.moveVertical(1/60))CONTACT3.move(rat,x*.04*TILE,y*.04*TILE,11);
      };
      for(let i=0;i<100;i++)stride(-1);
      const paused=CITYGAME.floorBaseY();
      for(let i=0;i<8;i++)stride(0);
      check(CITYGAME.onStairs()&&Math.abs(CITYGAME.floorBaseY()-paused)<.001,'pause on corner stairs');
      for(let i=0;i<106;i++)stride(1);
      check(!CITYGAME.onStairs()&&G.inBuilding?.level===4,'reverse halfway to the concourse');
      const corner=F.sections.find(f=>f.id==='A3').access;
      yield* follow('corner_steps',...mid(corner,.65),corner.yaw);
    }
    enter(stadium,3);
    VisualSettings.setHour(15.01);
    yield;
    enter(stadium,4);
    stand(...JinghuForm.world(-1,0));
    yield* view('football',620,16.7,454.48,601,11.78,441.5,78);
    yield* view('field_west',625.3,14.93,437.13,583.86,13.46,445.3,67);
    yield* view('seating',607,12.56,451.44,617,13.05,458.39,72);
    yield* view('bowl',611,47.9,452.35,609.5,11.3,442.5,67);
    phase('first',10,true);
    check(JinghuMatch.stats().playing&&G.npcs.filter(n=>n.matchTeam!=null).length===10,'two five-a-side squads');
    check(fanCount()>=30,'spectators in the stands');
    {
      const people=G.npcs,team=people.filter(n=>n.matchTeam!=null),crowd=people.filter(n=>n.eventNpc?.seatAnchor);
      check(team.every(n=>{
        const [x,z]=JinghuForm.teamFlights[n.matchTeam].door;
        return RoomShifts.current().members.includes(n)&&n.shiftDoor?.points?.length>=3&&
          n.shiftDoor.x===x*TILE&&n.shiftDoor.y===z*TILE;
      }),'footballers use shift roster and dedicated team passage');
      check(crowd.every(n=>n.eventNpc.roster===people&&JinghuForm.fans.includes(n.eventNpc.seatAnchor.row)),'fans belong to pitch and assigned seats');
      const fan=crowd[0];
      if(fan){
        EventNPCs.disrupt(fan.eventNpc.owner);
        CITYGAME.update(.016);
        check(!fan.eventNpc?.seated&&fan.shiftExit?.points?.length>=3,'disrupted spectator routed via corner stairs');
      }
      CITYGAME.goto(606,471);
      WorldManager.refreshConcourse();
      const field=WorldManager.concourse();
      check(field?.plan.program==='pitch'&&field.state.npcs===people&&!G.npcs.some(n=>people.includes(n)),'elevated exterior view uses actual pitch roster');
      check(team.every(n=>field?.state.npcs.includes(n))&&fan?.shiftExit&&!fan?.eventNpc?.seated,'no exterior clones or lost departure');
      enter(stadium,4);
      stand(...JinghuForm.world(-1,0));
      check(G.npcs===people&&team.every(n=>G.npcs.includes(n))&&!fan?.eventNpc?.seated,'pitch handoff preserves actors and disruption');
    }
    yield* view('board',593.1,12.94,442.51,585,14.93,445.4,65);
    VisualSettings.setHour(15.36);
    yield;
    phase('half',10,false);
    check(!JinghuMatch.stats().playing&&fanCount()>=30,'half time');
    VisualSettings.setHour(15.57);
    yield;
    phase('second',10,true);
    const cycle=CityTime.settings.cycle;
    check(JinghuMatch.schedule(1141,3).phase==='first','night fixture');
    check(JinghuMatch.schedule(550,6).kind==='rest','rest day');
    if(cycle){
      // 受惊时离开球场，次日的单队训练不应保留客队，也不应影响下一场出勤。
      npcPanic(G.npcs.find(n=>n.matchTeam===1),1,false);
      enter(stadium,3);
      CityTime.advance(60*cycle);
      VisualSettings.setHour(9.25);
      yield;
      enter(stadium,4);
      stand(...JinghuForm.world(-1,0));
      yield* view('drills',620,16.7,454.48,601,11.78,441.5,78);
      phase('training',5,true);
      check(G.npcs.filter(n=>n.matchTeam===0).length===5&&!G.npcs.some(n=>n.matchTeam===1),'home squad only');
      check(!fanCount()&&!JinghuMatch.stats().playing,'training without spectators or scores');
      enter(stadium,3);
      CityTime.advance(2*60*cycle);
      VisualSettings.setHour(19.12);
      yield;
      enter(stadium,4);
      yield;
      phase('first',10,true);
      check(fanCount()>=30,'night fixture crowd returns');
    }
    const [x,z]=JinghuForm.world(0,18.2);
    check(CONTACT3.footing(x,z,0)>1.2,'stand stair elevation');
    yield* follow('stand_steps',x,z,JinghuForm.angle);
    const [a,b]=JinghuForm.world(21.86,0);
    stand(a,b,-JinghuForm.angle);
    const game=CITYGAME.current().plan,goal=game.objs.find(o=>o.jinghu==='goalE');
    check(JINGHU.nearby(game).some(t=>t.ref.fixture===goal)&&JINGHU.use(goal)&&goal.broken,'tear net');
    CITYGAME.update(.016);
    check(!JinghuMatch.stats().playing&&!JinghuMatch.stats().ball,'torn net stops match');
    check(!JINGHU.root(stadium).getObjectByName('镜湖足球场 / goalE').visible,'damaged net hidden');
    enter(stadium,3);
    check(enter(stadium,4).objs.find(o=>o.jinghu==='goalE').broken,'damage persists');
    VisualSettings.setHour(14.65);
    CITYGAME.goto(757,402);
    yield* view('music',750,27,433,772,5,402,53);
    stand(757.41,402.11,0);
    walk(1,0,36);
    check(G.inBuilding?.id===music&&rat.x/TILE>758.34,'west entrance');
    walk(-1,0,36);
    check(!G.inBuilding&&rat.x/TILE<757.9,'west exit');
    enter(music,0);
    {
      const hall=CITYGAME.current(),p=hall.plan;
      check(!p.objs.some(o=>o.kind==='shelf')&&!hall.citySources.some(src=>src.obj?.foyer),
        'no grocery stock behind playbills or in theatre desks');
      for(const key of ['archive','cloakRail','celloCase','folioCase']){
        const o=p.objs.find(v=>v.foyer===key);
        check(o?.roomBounds&&o.fragments?.length&&CONTACT3.roomBlocked(p,o.x+o.w/2,o.y+.5,.09),
          'theatre furniture '+key);
      }
      const belts=p.musicFittings.filter(o=>o.type==='belt');
      check(belts.length===5,'foyer queues');
      for(const {x,z,d} of belts){
        check(!CONTACT3.blocked(x*TILE,z*TILE,.12*TILE,0,.34)&&
          CONTACT3.blocked(x*TILE,z*TILE,.12*TILE,0,1.65),'queue belt clearance '+x);
        for(const s of [-1,1])
          check(CONTACT3.roomBlocked(p,x,z+s*(d/2-.028),.08),'queue post '+x+' / '+s);
      }
      const {x,z}=belts[0];
      stand(x-.52,z,0);
      for(let j=0;j<26;j++)CONTACT3.move(rat,.04*TILE,0,11);
      check(rat.x/TILE>x+.41,'mouse can cross below belt');
    }
    stand(764,402);
    yield* view('foyer',760.5,1.67,402,779,1.42,403,78);
    yield* view('foyer_exit',773.5,1.32,397.2,773.5,1.63,392,73);
    liftReturn(music);
    const stalls=enter(music,1);
    stand(773,404.5,-Math.PI/2);
    yield* view('auditorium',773,6.12,408.81,773,4.55,396.8,78);
    check(Math.abs(CONTACT3.footing(773,397.7,0)-.54)<.03,'stage elevation');
    check(stalls.musicSeats.length===140&&stalls.musicSeats.filter(s=>s.story).length===5,'concert seat reservation');
    check(G.npcs.some(n=>n.eventNpc?.seatAnchor),'afternoon audience');
    stand(771.2,408.74);
    walk(1,0,28);
    check(rat.x/TILE<771.77&&CONTACT3.footing(rat.x/TILE,rat.y/TILE,0)<.04,'no sideways snap up rear stairs');
    stand(773,409.77);
    let jump=0,last=CONTACT3.footing(773,409.77,0);
    for(let i=0;i<46;i++){
      walk(0,-1,1);
      const y=CONTACT3.footing(rat.x/TILE,rat.y/TILE,0);
      jump=Math.max(jump,Math.abs(y-last));last=y;
    }
    check(last>.62&&jump<=.13,'rear risers '+jump+' final '+last);
    yield* follow('aisle',773,406.55,0,.21);
    yield* follow('rear_steps',773,409.98,-.5,.24);
    yield* follow('stage',774.32,397.77,Math.PI,.23);
    // 实际绕过平台，中途折返时恢复挑空远景。到达后继续使用途中看到的同一批听众。
    for(const dir of [1,-1,1]){
      const here=CITYGAME.current(),f=here.plan.flight,layer=here.built.group.userData.musicPeer;
      const x=f.x-dir*f.mid,u=f.x+dir*f.mid,z=f.front+.39,t=f.turn-.46;
      stand(x,z,-Math.PI/2);
      traverse([[x,f.front-1.24]],'start concert stairs');
      check(CITYGAME.onStairs()&&layer&&!layer.visible,'hide duplicate concert geometry');
      traverse([[x,z]],'reverse concert stairs');
      check(!CITYGAME.onStairs()&&layer?.visible&&CITYGAME.current()===here,'restore concert gallery after turn');
      traverse([[x,t],[u,t]],'turn at concert landing');
      const preview=WorldManager.concourse();
      check(preview?.complete&&preview.plan===CITYGAME.stairPlan()&&preview.state.npcs.length>0,'live audience at landing');
      traverse([[u,z]],'finish concert stairs');
      check(!CITYGAME.onStairs()&&G.inBuilding.level===here.level+dir&&preview?.state.npcs===G.npcs&&
        CITYGAME.current().built.group.userData.musicPeer?.visible,'concert hall handoff '+dir);
    }
    check(CITYGAME.current().plan.musicSeats.length===24,'boxes');
    {
      const boxes=CITYGAME.current().plan,below=FloorPlans.generate(CITY3D.getBuilding(music),1);
      const [west,north,east,south]=boxes.court,soffit=boxes.floorY+boxes.surfaceY-boxes.deckDepth;
      for(const {type,x,z,w,d,low,h} of below.musicFittings){
        if(below.floorY+low+h<=soffit+.001)continue;
        check(x-w/2>=west&&x+w/2<=east&&z-d/2>=north&&z+d/2<=south,'2F fitting through boxes '+type+' '+x+','+z);
      }
      // 截图所在的东北梯井后侧及其西侧镜像位置，沿窗转身后完整走过原来的吸声木墙。
      for(const side of [-1,1]){
        const x=773+side*10.4,z=392.61;
        check(!CONTACT3.roomBlocked(boxes,x,z,.18),'level 3 clear behind core '+side);
        yield* follow(side<0?'box_lift_rear':'box_stair_rear',x,z,Math.PI,.11);
        const eye=C3.camera.position;
        check(eye.z>392.19&&eye.y>boxes.floorY+boxes.surfaceY+.04,'lens stays inside north facade '+side);
        const foot=boxes.floorY+boxes.surfaceY;
        check(CONTACT3.cameraFraction({x,y:foot+.48,z},{x,y:foot-.42,z},boxes.floorY,.025)<.6,
          'box floor stops lens behind core '+side);
        walk(side,0,57);
        check(side*(rat.x/TILE-x)>2&&G.inBuilding?.level===2,'cross level 3 north corridor '+side);
      }
      yield* follow('box_east_gallery',787.41,403.12,Math.PI/2,.18);
      check(C3.camera.position.x<787.81,'lens inside east facade');
      yield* follow('box_south_gallery',773,411.45,0,.18);
      check(C3.camera.position.z<411.81,'lens inside south facade');
    }
    stand(762,405);
    yield* view('boxes',763.37,8.25,406.7,776,5.2,396,80);
    const hub=CITY3D.stationIndex.hubs.get('mirror'),H=hub.hallHeight;
    const line=CITY3D.stationIndex.lineOf(hub);
    CITYGAME.goto(hub.entrance.x,hub.entrance.y);
    for(const e of Object.values(hub.branches)){
      const [x0,z0]=e.route[0],p=line.at(hub.s-1,-5);
      yield* view('portal_'+e.branch,p.x,H+.74,p.z,x0,H+1.12,z0,84);
      const foot=CITY3D.entryPoint(e,-.75,1.88),back=CITY3D.entryPoint(e,-.75,5.47);
      check(NearbyGround.openCutAt(back.x,back.z),'no floating street details '+e.branch);
      yield* view('base_'+e.branch,foot.x,H+.55,foot.z,back.x,H+.44,back.z,85);
    }
    CITYGAME.goto(757,402);
    yield* view('stair_cut',753.88,1.14,401.83,753.88,-.85,405.88,73);
    CITYGAME.goto(605,466);
    Tide.editorPreview=false;Tide.inspectionCamera=null;
  }
  Tide.inspect=()=>{
    rat.inv=90;
    try{
      play??=route();
      const result=play.next();
      shot=result.value||'';finished=result.done;
    }catch(e){errors.push(e.message+' '+String(e.stack).slice(0,520));finished=true;shot='';}
  };
  Tide.readback=()=>({count,errors:errors.splice(0),finished,shot,people:G.npcs.length});
})();
