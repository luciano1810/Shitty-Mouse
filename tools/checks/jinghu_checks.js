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
    for(const q of [p.elevator,p.stairs])for(let j=0;j<2;j++)for(let i=0;i<q.w;i++){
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
  function walk(dx,dz,frames){
    rat.ang=Math.atan2(dz,dx);
    for(let i=0;i<frames;i++){
      rat.vx=dx*2.4*TILE;rat.vy=dz*2.4*TILE;
      CONTACT3.move(rat,rat.vx/60,rat.vy/60,11);
      CITYGAME.update(.016);
    }
    rat.vx=rat.vy=0;
  }
  function* route(){
    VisualSettings.setHour(14.5);
    CITYGAME.goto(606,470);
    for(const [kind,x,z,r,b] of JinghuSite.plots){
      const f=CITY3D.fillAt(x,z);
      check(f?.jinghu&&f.kind===kind&&f.painted===(r-x+1)*(b-z+1),'planned lot '+kind+' '+x+','+z);
    }
    const plaza=CITY3D.fillAt(605,474);
    check(plaza?.forecourt===stadium,'south forecourt');
    for(let z=467;z<=482;z++)check(!CITY3D.isReserved(605,z),'clear approach '+z);
    yield* view('stadium',650,61,512,617,6,447,54);
    const facade=[];
    JINGHU.root(stadium).traverse(o=>{if(o.name?.includes('镜 湖')||o.name?.includes('镜   湖'))facade.push(o.name);});
    check(facade.filter(x=>x.replace(/\s/g,'')==='镜湖足球场').length===2,'two Chinese facade signs');
    yield* view('plaza',614,24,500,602,0,474,49);
    yield* view('arrival',605.48,1.68,479.5,605.5,5,455,76);
    yield* view('shore',676,21,426,655,1,416,62);
    yield* view('underpass',632,2,472,639,3,441,72);
    for(const l of [0,1,2]){
      const p=enter(stadium,l);
      check(p.activities.length>=3,'equipment '+l);
      if(l===0){
        stand(605.5,454);
        yield* view('lobby',605.55,1.76,454.71,602,1.61,435,76);
      }else if(l===1){
        stand(605.5,449);
        yield* view('training',605,4.91,451,618,4.7,446,78);
      }else{
        stand(640,442);
        yield* view('gallery',635,8.18,439,648,8.05,444,79);
      }
    }
    stand(654.45,454.25);
    walk(0,1,40);
    check(G.inBuilding?.id===garage&&G.inBuilding.level===2&&rat.y/TILE>455.4,'walk into P3');
    walk(0,-1,40);
    check(G.inBuilding?.id===stadium&&rat.y/TILE<454.7,'walk out of P3');
    for(let l=0;l<4;l++){
      const p=enter(garage,l);
      if(l<3)check(p.objs.some(o=>o.kind==='car'),'parking '+l);
      if(l===2){
        stand(654.5,465);
        yield* view('parking',654.51,8.02,465.22,652,7.74,455,77);
      }
    }
    const fanCount=()=>G.npcs.filter(n=>n.eventNpc?.seatAnchor).length;
    const phase=(name,count,ball)=>{
      const stats=JinghuMatch.stats();
      check(stats.phase===name&&stats.players===count&&stats.ball===ball,
        'expected '+name+' got '+JSON.stringify(stats));
    };
    VisualSettings.setHour(10);
    enter(stadium,3);
    stand(...JinghuForm.world(-1,0));
    yield* view('empty',612,21.1,462,608,11.5,440,78);
    phase('empty',0,false);
    check(!fanCount(),'no crowd between bookings');
    enter(stadium,2);
    VisualSettings.setHour(15.01);
    yield;
    enter(stadium,3);
    stand(...JinghuForm.world(-1,0));
    yield* view('football',612,21.1,462,608,11.5,440,78);
    phase('first',10,true);
    check(JinghuMatch.stats().playing&&G.npcs.filter(n=>n.matchTeam!=null).length===10,'two five-a-side squads');
    check(fanCount()>=30,'spectators in the stands');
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
      enter(stadium,2);
      CityTime.advance(60*cycle);
      VisualSettings.setHour(9.25);
      yield;
      enter(stadium,3);
      stand(...JinghuForm.world(-1,0));
      yield* view('drills',612,21.1,462,608,11.5,440,78);
      phase('training',5,true);
      check(G.npcs.filter(n=>n.matchTeam===0).length===5&&!G.npcs.some(n=>n.matchTeam===1),'home squad only');
      check(!fanCount()&&!JinghuMatch.stats().playing,'training without spectators or scores');
      enter(stadium,2);
      CityTime.advance(2*60*cycle);
      VisualSettings.setHour(19.12);
      yield;
      enter(stadium,3);
      yield;
      phase('first',10,true);
    }
    const [x,z]=JinghuForm.world(0,18.2);
    check(CONTACT3.footing(x,z,0)>1.2,'stand stair elevation');
    const [a,b]=JinghuForm.world(21.86,0);
    stand(a,b,-JinghuForm.angle);
    const game=CITYGAME.current().plan,goal=game.objs.find(o=>o.jinghu==='goalE');
    check(JINGHU.nearby(game).some(t=>t.ref.fixture===goal)&&JINGHU.use(goal)&&goal.broken,'tear net');
    CITYGAME.update(.016);
    check(!JinghuMatch.stats().playing&&!JinghuMatch.stats().ball,'torn net stops match');
    check(!JINGHU.root(stadium).getObjectByName('镜湖足球场 / goalE').visible,'damaged net hidden');
    enter(stadium,2);
    check(enter(stadium,3).objs.find(o=>o.jinghu==='goalE').broken,'damage persists');
    VisualSettings.setHour(14.65);
    CITYGAME.goto(757,402);
    yield* view('music',750,27,433,772,5,402,53);
    stand(757.41,402.11,0);
    walk(1,0,36);
    check(G.inBuilding?.id===music&&rat.x/TILE>758.34,'west entrance');
    walk(-1,0,36);
    check(!G.inBuilding&&rat.x/TILE<757.9,'west exit');
    enter(music,0);stand(764,402);
    yield* view('foyer',760.5,1.67,402,779,1.42,403,78);
    const stalls=enter(music,1);
    stand(773,404.5,-Math.PI/2);
    yield* view('auditorium',773,6.12,408.81,773,4.55,396.8,78);
    check(Math.abs(CONTACT3.footing(773,397.7,0)-.54)<.03,'stage elevation');
    check(stalls.musicSeats.length===176&&stalls.musicSeats.filter(s=>s.story).length===5,'concert seat reservation');
    check(G.npcs.some(n=>n.eventNpc?.seatAnchor),'afternoon audience');
    check(enter(music,2).musicSeats.length===24,'boxes');
    stand(762,405);
    yield* view('boxes',763.37,8.25,406.7,776,5.2,396,80);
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
