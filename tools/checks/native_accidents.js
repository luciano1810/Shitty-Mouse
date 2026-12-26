// Rendered continuation of the response scenario. Only loaded in the disposable project.
function nativeAccidents(check,move){
  let truck,cargo,release,line,point,positions;
  function view(x,y,z,dx,dz,d,h){
    const cam=new THREE.PerspectiveCamera(59,1.6,.045,1600);
    cam.position.set(x-dz*d,y+h,z+dx*d);
    cam.lookAt(new THREE.Vector3(x,y,z));
    cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;
  }
  function loaded(wreck){
    cargo=wreck;
    truck=G.cars.find(c=>c.kind==='flatbed'&&!c.crashed);
    const p=truck.pose;
    view(p.x,p.y+.8,p.z,Math.sin(p.yaw),Math.cos(p.yaw),9,6);
    const under=RigidSupport.point(p,0,0,0);
    const x=rat.x/TILE,z=rat.y/TILE;
    move(under.x,under.z);rat.jumpY=rat.jumpVy=0;
    const offer=TrafficContact.underCarOffer();
    check(offer?.ref.car===truck&&TrafficContact.sabotageUnderCar(offer.ref)&&truck.brakeCut&&!truck.brakeFailed,
      'cut the stopped loaded truck through its actual underbody interaction');
    move(x,z);
  }
  function recoveryPhase(){
    if(!truck)return '';
    if(!truck.hitKind&&(truck.crashed||truck.burning>0||truck.exploded))return 'premature';
    if(truck.exploded)return 'blast';
    if(truck.hitKind&&truck.burning>0)return 'burning';
    return truck.sliding?'sliding':'loaded';
  }
  function slipping(){
    check(truck.brakeFailed&&truck.sliding&&!truck.burning&&!truck.crashed&&cargo.tow?.align===1,
      'loaded truck slides without fire until contact');
    // Replay the same right-hand spin that left the two damaged bodies intersecting.
    truck.side=1;truck.spinYaw=2.25;
    const {x,y,z,yaw}=cargo.tow;
    release={x,y,z};
    view(x,y,z,Math.sin(yaw),Math.cos(yaw),1.5,13);
  }
  function struck(){
    check(truck.crashed&&truck.burning>0&&truck.hitKind,'actual collision precedes truck fire');
    console.log('First ignition at',truck.hitKind,'after skid seconds',truck.t);
  }
  function clearance(stage){
    const base=CITYDAMAGE.parkedWrecks().find(w=>w.kind==='flatbed'&&w.exploded);
    const p=cargo.tow||cargo.rest;
    const result=wreckContact(cargo,base,stage==='rest');
    check(result.hits===0,'no wreck mesh penetration at '+stage,result);
    if(stage==='rest')check(result.gapBelow>0&&result.gapBelow<=.001,'settled shells meet within 1 mm',result);
    console.log('Wreck contact',stage,JSON.stringify(result),'height',p.y,'base',base.rest.y,'pitch',p.slope,base.rest.slope);
    return base;
  }
  function dropped(){
    const p=cargo.rest;
    const fall=release.y-p.y,shift=Math.hypot(p.x-release.x,p.z-release.z);
    check(truck.exploded&&!G.cars.includes(truck)&&!cargo.towed&&!cargo.tow,'retire tractor, keep original load');
    const base=clearance('rest');
    check(shift<.1&&cargo.underWreck===base,'original release point and actual lower support',{shift,fall});
    console.log('Recovery load drop',fall,'horizontal drift',shift);
    const nose=RigidSupport.point(p,0,.22,cargo.len*.34);
    view(nose.x,nose.y,nose.z,-Math.sin(p.yaw),-Math.cos(p.yaw),3.5,.58);
    truck=cargo=release=null;
  }
  function breakSpan(){
    for(let i=0;i<900;i++){
      for(const t of BAYRAIL.trains()){
        const l=CITY3D.stationIndex.lines.get(t.line);
        if(l.underground||t.stop||t.speed<8)continue;
        const s=t.s+24*t.dir;
        if(s<(l.portal||0)+10||s>l.drawEnd-10||l.stations.some(a=>Math.abs(a.s-s)<26))continue;
        const p=l.at(s);
        if(p.y<3.8||[-16,0,16,32].some(d=>{
          const q=l.at(s+d*t.dir);
          return CITY3D.isSea(q.x,q.z)||CITY3D.buildingAt(Math.floor(q.x),Math.floor(q.z));
        }))continue;
        line=l.id;point=p;
        CITYGAME.goto(p.x+8,p.z+8);rat.inv=60;
        view(p.x,p.y*.55,p.z,p.dx,p.dz,28,23);
        const cause=Evidence.begin('impact','炸断高架桥');
        check(Evidence.within(cause,()=>BAYTRACK.collapseSpan(l,s,6.8,{fromRat:true})),'break ahead of live train');
        return;
      }
      // Seek the first open land span on the operating timetable before the accident.
      G.t+=.1;
      BAYRAIL.update(.1,{player:{x:rat.x/TILE,z:rat.y/TILE},paused:false});
    }
    check(false,'running train above land');
  }
  function contacts(){
    const hits=[];
    CONTACT3.vehicles.collect(hits,[],-1000,-1000,1500,1500,-100,100);
    return hits.filter(b=>b.carRef?.train);
  }
  function wrecks(){
    const cars=[];
    R3.scene.traverse(o=>{if(o.userData?.derailed)cars.push(o);});
    return cars;
  }
  function landed(){
    const stats=CITYIMPACT.stats(),models=wrecks(),boxes=contacts();
    console.log('Viaduct',line,'gaps',BAYTRACK.stats().viaductGaps,JSON.stringify(stats),'carriages',models.length,'contacts',boxes.length);
    check(BAYTRACK.stats().gapPlunges===1&&!BAYTRACK.running(line)&&stats.derailed===3&&stats.restingTrains===3,
      'loss of service and three settled carriages',stats);
    check(models.length===3&&models.every(o=>o.visible&&o.children.length>=4)&&boxes.length===3,
      'carriages retain original shells and contacts');
    const {belly,roof}=RailSection.carriage;
    check(models.every(o=>{
      o.updateMatrixWorld(true);
      const c=new THREE.Vector3(0,(belly+roof)*.5,0).applyMatrix4(o.matrixWorld);
      return boxes.some(b=>Math.hypot(c.x-b.x,c.y-(b.low+b.high)*.5,c.z-b.z)<.002);
    }),'carriage mesh centers agree with tilted collision boxes');
    if(positions)check(models.every(o=>positions.get(o)?.distanceTo(o.position)<.01),
      'same wrecks at original landing positions after revisit');
    else positions=new Map(models.map(o=>[o,o.position.clone()]));
    check(!BAYRAIL.passengers().some(p=>p.visible&&models.some(o=>o.name===p.car)),
      'no standing passengers on overturned cars');
    check(G.pursuit.loss===Evidence.report().accounted,'accident loss reconciles');
  }
  function streetView(){
    const {x,z,dx,dz}=point;
    view(x,2.3,z,dx,dz,17,3.8);
  }
  function inside(){
    Tide.inspectionCamera=null;
    check(CITYGAME.enterBuilding('xinwancheng',5),'interior after accident');
  }
  function outside(){
    check(!BAYTRACK.running(line)&&wrecks().every(o=>!o.visible),'wrecks hidden indoors, outage retained');
    check(CITYGAME.leaveBuilding(),'exit after accident');
    const {x,y,z,dx,dz}=point;
    CITYGAME.goto(x+8,z+8);
    view(x,y*.55,z,dx,dz,28,23);
  }
  function settle(){
    Tide.inspectionCamera=null;
    gameOver('cat');
  }
  function reopened(){
    positions=null;
    check(BAYTRACK.running(line)&&!BAYTRACK.stats().viaductGaps&&!wrecks().length&&!contacts().length,
      'restart clears wreck models, contacts, gaps and outage together');
  }
  return {loaded,recoveryPhase,
    tests:{slipping,struck,clearance,dropped,breakSpan,landed,streetView,inside,outside,settle,reopened}};
}
