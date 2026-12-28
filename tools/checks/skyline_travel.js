// 已装配当层时检查。坐标直接从建筑稿推导，避免楼梯模型和碰撞同时转错方向仍通过。
function checkSkylineTravel(p,check){
  const b=CITY3D.getBuilding(p.buildingId),i=p.level;
  const expect=(ok,label)=>check(!!ok,p.skyline+' F'+(i+1)+' '+label);
  const clear=(x,z)=>!CONTACT3.blocked(x*TILE,z*TILE,7,0,.34);
  const close=(a,b)=>Math.abs(a-b)<.0001;
  const known=(x,z)=>({x:x+p.site.x,z:z+p.site.z});
  const room=CITYGAME.current().built.group;
  expect(p.skyLifts.length===p.design.cores.length,'lift count');
  expect(p.skyOpenings.length===p.design.cores.length*(i?2:1),'floor openings');
  if(!i){
    const entry=BuildingDoors.threshold(b),door=p.design.entry[0],side=known(door.x,door.z);
    expect(close(entry.cx-entry.nx*.39,side.x)&&close(entry.cz-entry.nz*.39,side.z),'facade threshold');
    expect(clear(p.exit.x,p.exit.y),'clear entrance');
  }
  for(const [wing,core] of p.design.cores.entries()){
    const g=p.skyLifts[wing],s=wing?p.arrivalFlight:p.flight,top=wing?22:p.storeys-1;
    const at=(u,v)=>known(core.x+core.c*u-core.s*v,core.z+core.s*u+core.c*v);
    const cabin=at(-1.52,0),landing=at(-1.52,1.66),mouth=at(2.04,1.66);
    expect(close(g.x,cabin.x)&&close(g.z,cabin.z),'lift centre '+wing);
    expect(LANDING3.atDoor(g,landing.x,landing.z)&&clear(landing.x,landing.z),'lift approach '+wing);
    expect(room.getObjectByName(g.shell),'landing doors '+wing);
    expect(HERO3.roster.every(hero=>LANDING3.aboard(g,cabin.x,cabin.z,0,hero.body)),'car clearance '+wing);
    const local=LANDING3.local(s,mouth.x,mouth.z);
    expect(close(local.x,s.x-1.66)&&close(local.z,s.front+.38),'stair approach '+wing);
    expect(clear(mouth.x,mouth.z),'stair aisle '+wing);
    const rear=at(-1.52,-1.01);
    expect(!clear(rear.x,rear.z),'lift shaft wall '+wing);
    for(const dir of [1,-1]){
      const active=dir>0?i<top:i>0;
      const flight=LANDING3.segment(p,s,dir),lane=at(2.04,dir*s.mid);
      expect(!!flight===active,'flight limits '+wing+'/'+dir);
      expect(clear(lane.x,lane.z),'stair landing '+wing+'/'+dir);
      if(!active)continue;
      const rise=Math.abs(b.floors[i+dir].y-b.floors[i].y);
      expect(close(flight.rise,rise),'actual stair height '+wing+'/'+dir);
      const name=(dir===1?'ci3:stairs-up':'ci3:stairs-down')+(wing?':arrivals':'');
      expect(room.getObjectByName(name)?.visible,'actual stair flight '+wing+'/'+dir);
      const throat=at(1.66,dir*s.mid);
      expect(clear(throat.x,throat.z),'clear stair throat '+wing+'/'+dir);
      expect(BuildingDamage.landing(p,wing?'arrivalStairs':'stairs',dir),'landing intact');
    }
  }
}

// 单独检查各段实际通行。仅在每项开头放到测试起点，过门、转弯、上下梯和进出轿厢全部走引擎。
function checkSkylineTrip(b,check){
  const tag=b.name+' ',expect=(ok,label)=>{check(!!ok,tag+label);return !!ok;};
  const here=()=>CITYGAME.current()?.plan;
  const at=level=>G.inBuilding?.id===b.id&&G.inBuilding.level===level&&!G.inBuilding.riding&&
    Math.abs(CITYGAME.floorBaseY()-b.floors[level].y)<.001;
  function stand(x,z,dx,dz){
    rat.x=x*TILE;rat.y=z*TILE;rat.ang=Math.atan2(dz,dx);
    rat.vx=rat.vy=rat.jumpY=rat.jumpVy=rat.dashT=0;
    rat.path=[];CONTACT3.facing(null);
  }
  function step(dx,dz,door=false){
    const x=rat.x,z=rat.y,y=CITYGAME.floorBaseY();
    rat.ang=Math.atan2(dz,dx);
    rat.vx=dx*TILE*2;rat.vy=dz*TILE*2;
    if(!CITYGAME.moveVertical(.025))CONTACT3.move(rat,rat.vx*.025,rat.vy*.025,11);
    if(door)CITYGAME.update(.025);
    else CITYGAME.updateVertical(.025);
    rat.vx=rat.vy=0;
    if(Math.hypot(rat.x-x,rat.y-z)>.105*TILE||Math.abs(CITYGAME.floorBaseY()-y)>.085)
      expect(false,'unexpected position jump');
  }
  function climb(wing,dir){
    const p=here(),s=wing?p.arrivalFlight:p.flight,dest=p.level+dir;
    const {c,s:sin}=s.frame;
    const start=LANDING3.world(s,s.x-1.66,s.front+.38);
    stand(start.x,start.z,c,sin);
    function until(u,v,done){
      for(let i=0;i<68;i++){
        if(done(LANDING3.local(s,rat.x/TILE,rat.y/TILE)))return true;
        step(u*c-v*sin,u*sin+v*c);
      }
      return false;
    }
    const ok=until(1,0,q=>q.x>s.x-dir*s.mid-.03)&&until(0,-1,()=>CITYGAME.onStairs())&&
      until(0,-1,q=>q.z<s.turn-.26)&&until(dir,0,q=>dir*(q.x-s.x)>s.mid-.03)&&
      until(0,1,()=>at(dest));
    return expect(ok,'walk stairs wing '+wing+' to '+(dest+1)+'F');
  }
  function ride(wing,to){
    const g=here().skyLifts[wing],{c,s}=g.frame;
    const start=LANDING3.world(g,g.x,g.front+.52);
    stand(start.x,start.z,s,-c);
    CITYGAME.updateVertical(.025);
    if(!expect(here().lift===g&&CITYGAME.useLift(),'call lift '+wing))return false;
    for(let i=0;i<110&&CITYGAME.liftState()?.phase!=='open';i++)CITYGAME.updateVertical(.05);
    for(let i=0;i<31;i++)step(s,-c);
    if(!expect(CITYGAME.liftState()?.canChoose,'board lift '+wing))return false;
    if(wing)expect(!CITYGAME.enterFloor(23),'south car cannot pass through its roof');
    if(!expect(CITYGAME.enterFloor(to),'select '+(to+1)+'F'))return false;
    const x=rat.x,z=rat.y,sign=Math.sign(to-G.inBuilding.level);
    let continuous=true;
    for(let i=0;i<155&&G.inBuilding.riding;i++){
      const y=CITYGAME.floorBaseY();
      CITYGAME.updateVertical(.05);
      if((CITYGAME.floorBaseY()-y)*sign<-.001||Math.hypot(rat.x-x,rat.y-z)>.01)continuous=false;
    }
    if(!expect(continuous&&at(to)&&here().lift.wing===wing,'arrive in same shaft '+wing))return false;
    for(let i=0;i<31;i++)step(-s,c);
    return expect(LANDING3.atDoor(g,rat.x/TILE,rat.y/TILE),'leave car '+wing);
  }
  const {cx,cz,nx,nz}=BuildingDoors.threshold(b);
  if(G.inBuilding)CITYGAME.leaveBuilding();
  stand(cx+nx*.9,cz+nz*.9,-nx,-nz);
  CITYGAME.update(.025);
  const door=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref.building.id===b.id);
  if(!expect(door&&(CITYGAME.doorState().target||CITYGAME.useTarget(door)),'operate street door'))return;
  for(let i=0;i<9;i++)CITYGAME.update(.05);
  const preview=CITYGAME.previewPlan();
  for(let i=0;i<35;i++)step(-nx,-nz,true);
  if(!expect(at(0)&&preview===here(),'walk into same lobby'))return;
  for(const [wing,e] of here().skyElevators.entries()){
    if(!climb(wing,1)||!climb(wing,-1)||!ride(wing,e.last)||!ride(wing,0))return;
  }
  stand(cx-nx*.84,cz-nz*.84,nx,nz);
  CITYGAME.update(.025);
  CITYGAME.openLobbyDoor();
  for(let i=0;i<9;i++)CITYGAME.update(.05);
  for(let i=0;i<32;i++)step(nx,nz,true);
  expect(!G.inBuilding&&((rat.x/TILE-cx)*nx+(rat.y/TILE-cz)*nz)>.45,'walk back outside');
}
