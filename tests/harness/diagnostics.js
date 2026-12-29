// Editor only. All scenarios use the game resolver, layout and interaction
// methods. The macOS release excludes both the commands and these scripts.
(()=>{
  Tide.strictVerify=true;
  let location='home', indicators={}, held=null;
  let benchState={scenario:'',route:[],wp:0,dist:0,lastX:0,lastZ:0,sDist:0,carIdx:0};
  const t=TIDE_SITE.terminal;
  function aim(angle,pitch=.32){
    rat.ang=angle;rat.vx=rat.vy=0;
    C3.yaw=-angle-Math.PI*.5;C3.pitch=pitch;C3.snap();
  }
  function place(u,v,ang=-Math.PI/2){
    PlayInput.clear();
    const [x,z]=TIDE_FRAME.inside()?[t.x0+u,t.y0+v]:TIDE_SITE.world(u,v);
    rat.x=x*TILE;rat.y=z*TILE;
    if(!TIDE_FRAME.inside())ang+=t.yaw;
    rat.vx=rat.vy=0;rat.inv=999;rat.dashT=0;rat.deck=null;aim(ang);
  }
  function scene(id){
    location=id;
    Tide.inspectionCamera=null;
    G.evtNext=999;rat.inv=999;
    PlayInput.clear();
    VisualSettings.configure({level:2,dynamic:false,cycle:0,scale:1});
    VisualSettings.setHour(id.startsWith('nightRain')?21:9);
    WX.set(id.startsWith('nightRain')||id==='oldstreet'?'rain':'clear',{instant:true});
    if(id==='home')CITYGAME.goto(22,16);
    if(id==='stairs')CITYGAME.goto(HX(5),HY(13));
    if(id==='seafront')CITYGAME.goto(...TIDE_SITE.quay(949,402));
    if(id==='oldstreet')CITYGAME.goto(46,31);
    if(id==='downtown'||id.startsWith('nightRain')){
      const b=CITY3D.getBuilding('bld-downtown-001');
      CITYGAME.goto(b.entrance.x-1,b.entrance.y);
    }
    if(id==='qilou'){
      const square=CITY3D.fillers.find(f=>f.marketCourt&&f.kind.includes('market'));
      CITYGAME.goto(square.marketEntry[0]-.5,square.marketEntry[1]-.5);
      aim(Math.atan2(square.y0+square.h*.5-square.marketEntry[1],square.x0+square.w*.5-square.marketEntry[0]),.15);
    }
    if(id==='mall')CITYGAME.enterBuilding('bld-downtown-016',0);
    if(id==='harbour')CITYGAME.goto(1290,628);
    if(id==='harbourMall')CITYGAME.enterBuilding('marina-tod',0);
    if(id==='skyGarden'){
      CITYGAME.enterBuilding('marina-tod',3);
      rat.x=1304.5*TILE;rat.y=634.2*TILE;
    }
    if(id==='airport')TIDE_FRAME.start();
    if(id==='terminal'||id==='boarding'||id==='station'){
      TIDE_FRAME.start();
      CITYGAME.enterBuilding(t.id,1);
      if(id==='station')place(61.5,18.45,0);
      else place(id==='terminal'?23:38,id==='terminal'?17:39);
    }
    if(id==='runway'){
      const [x,z]=TIDE_SITE.axis(194,34);CITYGAME.goto(x,z);
    }
    if(id==='nightRain6'){
      while(G.pursuit.next){
        if(!PURSUIT.record('broken','building'))break;
      }
    }
    aim(id==='airport'?Math.PI/2+t.yaw:-Math.PI/2,id==='airport'?.204:.36);
    if(id==='stairs')lens('stairs');
    if(id==='station')lens('toTrain');
    if(id==='seafront')lens('marina');
  }
  function use(kind,gate){
    const targets=interactables().filter(a=>a.ref?.airport&&a.ref.service===kind&&(!gate||a.ref.gate===gate)&&Interactions.reachable(a));
    const nearest=targets.sort((a,b)=>Math.hypot(a.x-rat.x,a.y-rat.y)-Math.hypot(b.x-rat.x,b.y-rat.y))[0];
    const state=TIDE_AIRPORT.state(),calls=state.calls;
    if(nearest)CITYGAME.useTarget(nearest);
    indicators.action={kind,found:!!nearest,ok:state.calls===calls+1&&state.last===kind};
  }
  // Use the collision solver on every 4 cm advance, including the turn
  // inside the bridge and the cabin aisle between the seat pairs.
  function walk(u,v){
    const target=()=>TIDE_FRAME.inside()?[u+t.x0,v+t.y0]:TIDE_SITE.world(u,v);
    let best=Infinity,stuck=0;
    const mover=()=>{const [x,z]=target();return Math.hypot(x-rat.x/TILE,z-rat.y/TILE);};
    for(let i=0;i<1700&&mover()>.035;i++){
      const [x,z]=target(),a=Math.atan2(z-rat.y/TILE,x-rat.x/TILE);
      rat.ang=a;rat.vx=Math.cos(a)*120;rat.vy=Math.sin(a)*120;
      if(rat.deck)CITYDECK.move(rat,.014);
      else CONTACT3.move(rat,rat.vx*.014,rat.vy*.014,11);
      TIDE_AIRPORT.step(.014);
      const d=mover();
      stuck=d>best-.001?stuck+1:0;
      if(stuck>=7)break;
      best=Math.min(best,d);
    }
    rat.vx=rat.vy=0;
    const at=TIDE_FRAME.inside()?[rat.x/TILE-t.x0,rat.y/TILE-t.y0]:TIDE_SITE.local(rat.x/TILE,rat.y/TILE);
    const result={u,v,reached:mover()<.072,at:at.map(x=>+x.toFixed(3))};
    indicators.walk=result;
    return result;
  }
  function travel(id,back){
    const g=TIDE_T1.gates[id-1],steps=[[g.x,44],[g.x,60.5],[g.axis,60.5],[g.axis,68.5],[g.axis,81.32]];
    if(back)steps.reverse();
    const results=[];
    if(back)steps.push([g.x,39.7]);
    for(const p of steps){
      const to=walk(...p);results.push(to);
      if(!to.reached)break;
    }
    indicators.travel={ok:results.every(r=>r.reached),results,id,back};
    aim(back?-Math.PI*.5:Math.PI*.5,.245);
  }
  function stairs(){
    const s=CITYGAME.current()?.plan?.flight;
    if(!s){indicators.stairs={ok:false,error:'no flight'};return;}
    const from=G.inBuilding.level,dir=from===1?-1:1,dx=dir*s.mid;
    place(s.x-dx-t.x0,s.front+.087-t.y0);
    const go=(x,y,n,stop)=>{
      for(let k=0;k<n&&!stop();k++){
        rat.ang=Math.atan2(y,x);rat.vx=2.17*x*TILE;rat.vy=2.17*y*TILE;
        CITYGAME.moveVertical(1/30);
      }
    };
    // Start at the lip. Approach is normally processed by the movement tick.
    rat.y=(s.front+.022)*TILE;
    go(0,-1,160,()=>rat.y/TILE<s.back+.39);
    const midway=CITYGAME.floorBaseY();
    go(dir,0,60,()=>dir*(rat.x/TILE-s.x)>=s.mid-.035);
    go(0,1,160,()=>!CITYGAME.onStairs());
    const to=G.inBuilding.level;
    indicators.stairs={ok:to===from+dir&&Math.abs(midway-2.4)<.06,midway,from,to};
    aim(Math.PI/2);
  }
  function visualAudit(){
    const roads=CR3.stats(),life=CL3.debug();
    const coast=waterfrontPlan(CITY3D);
    const slips=moorings(CITY3D,coast.isWater);
    const boats=slips.length>0&&slips.every((b,i)=>{
      const ship=CWATER.group.getObjectByName('cwater:boat:'+(i+1));
      if(!ship)return false;
      const c=Math.cos(ship.rotation.y),s=Math.sin(ship.rotation.y);
      for(const u of [-b.L/2,0,b.L/2])for(const v of [-b.B/2,0,b.B/2]){
        const x=ship.position.x+u*c+v*s,z=ship.position.z-u*s+v*c;
        if(!coast.isWater(Math.floor(x),Math.floor(z)))return false;
      }
      return true;
    });
    const {market:apron}=STREET_SPACE,mid=(apron.y0+apron.y1+1)*.5;
    let market=true;
    for(let z=Math.floor(mid-8);z<=mid+8;z++)for(let x=apron.x1;x<coast.waterRects[2].x0;x++){
      if(!coast.WALKABLE[coast.cellAt(x,z)])market=false;
    }
    const routes=CITY3D.highwayRoutes.filter(h=>h.airport);
    const items=CP3.items;
    const lots=CITY3D.fillers.filter(f=>CG3.KINDS.includes(f.kind)&&!STREET_SPACE.reservedLot(f)).length;
    const arcadeCounters=CP3.interactables().filter(o=>o.owner.marketStock).length;
    indicators.network={
      quays:roads.quayEnds,loading:roads.quayLoading,pickup:roads.quayPickup,
      props:items.length,types:new Set(items.map(it=>it.type)).size,interactables:CP3.interactables().length,
      lots,greenTypes:CG3.KINDS.length,arcadeCounters,
      width:roads.cityCols,paths:roads.entrancePaths,cells:roads.entranceCells,crossings:roads.crosswalks,
      joins:CBAY.shoreJoins,stations:CITY3D.stations.length,lines:CITY3D.railways.length,
      loops:routes.map(h=>h.id),vehicles:life.carAll.length,boats,market,
      terminal:CITY3D.getBuilding(t.id)?.id,flags:roads.warnings
    };
  }
  // Editor cameras exercise the actual meshes, including the station sill,
  // door opening, road decks and pavement. Never replace the player's camera.
  function lens(mode){
    const inRoom=TIDE_FRAME.inside();
    const local=(u,v,h)=>{
      const [x,z]=inRoom?[t.x0+u,t.y0+v]:TIDE_SITE.world(u,v);
      return new THREE.Vector3(x,h,z);
    };
    const poses={
      stairs:[new THREE.Vector3(HX(6.1),1.38,HY(14.6)),new THREE.Vector3(HX(3.5),1.26,HY(12.9)),62],
      toTrain:[local(60.25,17.53,6.34),local(71.6,18.81,6.23),67],
      toDepartures:[local(71.12,18.62,6.28),local(54.25,18,6.26),65],
      mainHall:[local(50.26,15.15,6.48),local(26.3,12.05,6.86),64],
      stationRoof:[local(118,-46,41),local(56,16,4.65),53],
      apron:[local(-26,113,52),local(35.5,37,4.2),55],
      marina:[new THREE.Vector3(913+TIDE_SITE.moveX,98,493+TIDE_SITE.moveZ),new THREE.Vector3(960+TIDE_SITE.moveX,0,350+TIDE_SITE.moveZ),56]
    };
    if(!poses[mode]){Tide.inspectionCamera=null;return;}
    const [eye,point,fov]=poses[mode],cam=R3.camera.clone();
    cam.position.copy(eye);cam.lookAt(point);cam.fov=fov;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;
  }
  // --verify --destruction. Drive real objects and retain only scalar
  // observations so no scene, model or gameplay fixture is cloned into JSON.
  function demolition(step){
    const data=indicators.demolition??={};
    function view(x,z,dx,dy,dz,fov=55){
      const cam=R3.camera.clone();
      cam.position.set(x+dx,dy,z+dz);cam.lookAt(x,1.34,z);
      cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      Tide.inspectionCamera=cam;
    }
    const b=CITY3D.getBuilding('bld-downtown-001');
    const p={x:b.x0+4.5,z:b.y0-.34,y:.48,base:0,scope:'street'};
    const yard=()=>MAP.ground.objs.find(o=>o.kind==='barrel'&&o.x===12&&o.y===20);
    if(step==='yard'){
      scene('home');CITYGAME.goto(17,21);aim(Math.PI);
      // Stay over the road, below the terrace and clear of the shop opposite.
      view(14.94,20.6,.84,2.53,4.26,66);
      const car=MAP.ground.objs.find(o=>o.kind==='parkedcar');
      data.noAccident=!!car&&!CITYDAMAGE.damage(car,99,true,false)&&!car.broken&&G.carCrashes===0;
      const f={x:15.3,z:20.5,base:0,scope:'street'};
      const a=TideFire.light(f,21,true),upper=TideFire.light({...f,base:5},21,true);
      data.water=TideFire.douse(f.x,0,f.z,.25,f.scope)===1 && a.life===0 && upper.life>0 &&
        !TideFire.light(f,21,true);
      TideFire.douse(f.x,5,f.z,.25,f.scope);
      // Place a spreading flame beyond direct burn range of the wooden desk.
      // The yard explosion is independent and never crosses the bedroom wall.
      TideFire.light({x:7.5,z:11.4,base:0,scope:'street'},28,true);
      data.propagated=false;
      data.drums=TideDynamics.nearProps(15,0,20,4,'street').filter(o=>o.kind==='drum').length;
    }else if(step==='ignite'){
      const o=yard();
      const before=G.pursuit.loss;
      data.chipped=!CITYDAMAGE.damage(o,2,false,true)&&o.hp===2;
      data.fractured=CITYDAMAGE.damage(o,2,false,true)&&o.broken;
      const paid=G.pursuit.loss;
      data.paidOnce=paid>before&&!CITYDAMAGE.damage(o,99,true,true)&&G.pursuit.loss===paid;
    }else if(step==='fire'){
      data.chained=G.blasts.filter(q=>q.from==='car').map(q=>[q.x/TILE,q.y/TILE,q.t]);
      data.fronts=G.fires.length;data.broken=G.broken;data.walls=G.wallsBroken;
      data.loss=G.pursuit.loss;
      data.sum=Object.values(G.pursuit.ledger).reduce((sum,q)=>sum+q.amount,0);
    }else if(step==='lot'){
      const cars=MAP.ground.objs.filter(o=>o.kind==='parkedcar'&&!o.broken);
      const source=cars.find(a=>cars.some(o=>o!==a&&Math.hypot(o.x-a.x,o.y-a.y)<=5.5))||cars[0];
      const x=source.x+source.w/2,z=source.y+source.h/2;
      CITYGAME.goto(x,z+3);rat.inv=999;
      view(x,z,5.4,4.6,9.8);data.lot=[x,z];
      data.parked=CITYDAMAGE.damage(source,99,true,true);
    }else if(step==='wall'){
      CITYGAME.goto(p.x,p.z-2);rat.inv=999;
      view(p.x+.36,p.z,-2.18,1.65,-1.88,76);
      const at={...p,x:b.x0+2.5};
      data.heat=[1,2,3].map(()=>CITYBREACH.heat(at,.6,true,2));
      data.impact=CITYBREACH.impact(p,1.4,true,3);
      data.localHole=CITYBREACH.entrances(b.id).length;
    }else if(step==='fall'){
      for(const z of CITYBREACH.bearingStatus(b).zones){
        const [lvStr,coord]=z.cells[0].split(':');
        const [tx,tz]=coord.split(',').map(Number);
        CITYBREACH.hit(b,tx,tz,30,true,true,Number(lvStr),true);
      }
      data.delayed=!CITYBREACH.ruined(b.id)&&CITYBREACH.stats().unstable>0;
    }else if(step==='ruin'){
      data.ruin=CITYBREACH.ruined(b.id)&&MAP.ground.grid[b.y0][b.x0+4]!=='#';
      const after=G.pursuit.loss;
      data.noRepeat=!CITYBREACH.impact(p,1.4,true,3)&&G.pursuit.loss===after;
    }else if(step==='boat'){
      const {x,z}=CWATER.group.getObjectByName('cwater:boat:1').position;
      CITYGAME.goto(x,z);rat.inv=999;view(x,z,-4,3,8);
      const o=CITYPARTS.query(x,-.55,z,.48,2).find(q=>q.family==='boat');
      data.boat=!!o&&CITYDAMAGE.damage(o,99,false,true);
    }else if(step==='plane'){
      TIDE_FRAME.start();place(TIDE_T1.gates[0].axis+3,59);
      const [x,z]=TIDE_SITE.world(TIDE_T1.gates[0].axis,69-9.57);
      const jet=CITYPARTS.query(x,.04,z,.8,1.7).find(q=>q.type==='aircraft');
      data.plane=!!jet&&CITYDAMAGE.damage(jet,99,false,true,{x,z,y:.47,base:.04,scope:'street'});
      view(x,z,5.2,4,9.4);
    }else if(step==='parts'){
      const x=rat.x/TILE,z=rat.y/TILE;
      TideDynamics.emit('wreck_train',{x,y:1.12,z,base:0},16,3.8);
    }else if(step==='clean'){
      data.clean=!yard().broken&&!G.fires.length&&!G.blasts.length&&!CITYDAMAGE.stats().waiting&&
        !CITYBREACH.ruined(b.id)&&TideDynamics.nearProps(15,0,20,4,'street').filter(o=>o.kind==='drum').length===2;
      Tide.inspectionCamera=null;
    }
  }
  // 在完整碰撞场景上走查岗位。只移动主角，不生成或挪动执勤者。
  function patrol(role){
    CITYGAME.goto(49,32);
    if(!indicators.posts){
      const byId=new Map(),count={},areas={};
      for(let z=CITY3D.fringe.top;z<ROWS+50;z+=50)for(let x=CITY3D.fringe.left;x<COLS+50;x+=50){
        for(const post of PATROL_POSTS.near(x,z))byId.set(post.id,post);
      }
      for(const q of byId.values()){
        if(!PATROL_POSTS.allowed(q.role,q.x,q.z) || TIDE_SITE.airfield(q.x,q.z) ||
            CITY3D.overheadAt(q.x,q.z) || STREET_SPACE.clearway(q.x,q.z))throw Error(q.id);
        count[q.role]=(count[q.role]||0)+1;
        areas[q.area]=(areas[q.area]||0)+1;
      }
      indicators.posts={count,areas};
    }
    const q=PATROL_POSTS.near(49,40).find(p=>p.role===role);
    if(!q)throw Error('Missing old town post '+role);
    CITYGAME.goto(q.x-.5,q.z-.5);
    while(G.pursuit.level<PATROL3.roles[role].level){
      if(!PURSUIT.record('broken','building'))throw Error('Cannot raise pursuit level');
    }
    aim(0);
  }
  // Physical transfer from the station path through both automatic doors
  // and back. No exit action is triggered at any of the four thresholds.
  function marinaWalk(){
    const x=TIDE_SITE.marina.axis,[tx,tz]=TIDE_FERRY.place(0);
    const log=[],results={ok:true,log},dt=.016;
    PlayInput.clear();Tide.inspectionCamera=null;
    // Carry on from the R/A lift discharge, without teleporting to the street.
    const m=TIDE_MARINA_FORM;
    results.origin=[rat.x/TILE,rat.y/TILE];
    results.atStation=m.inWing(...results.origin)&&!BAYRAIL.active()&&!G.inBuilding;
    const move=(toX,toZ,inside)=>{
      if(!results.ok)return;
      let stuck=0,i=0,remain=Infinity,peak=0;
      for(;i<1300;i++){
        const u=toX-rat.x/TILE,v=toZ-rat.y/TILE,r=Math.hypot(u,v);
        if(r<.04)break;
        if(r>=remain-.0001)stuck++;else stuck=0;
        if(stuck>=26)break;
        const y=CITYGAME.floorBaseY()+CONTACT3.heightAt(rat.x/TILE,rat.y/TILE);
        remain=r;rat.ang=Math.atan2(v,u);
        rat.vx=3.51*TILE*u/r;rat.vy=3.51*TILE*v/r;
        CONTACT3.move(rat,rat.vx*dt,rat.vy*dt,11);
        TIDE_MARINA.step(dt);
        const now=CITYGAME.floorBaseY()+CONTACT3.heightAt(rat.x/TILE,rat.y/TILE);
        peak=Math.max(peak,Math.abs(y-now));
      }
      const p=[+(rat.x/TILE).toFixed(3),+(rat.y/TILE).toFixed(3)];
      results.ok=Math.hypot(toX-p[0],toZ-p[1])<.066&&
        (inside?G.inBuilding?.id==='marina-tod'&&G.inBuilding.level===0:!G.inBuilding);
      log.push({target:[toX,toZ],at:p,steps:i,peak:+peak.toFixed(4),indoor:!!G.inBuilding});
      if(!results.ok){
        // A paused walk spans many metres in one update. Keep the original
        // failure and report both static shapes and people occupying the path.
        const [u,v]=p,near=(a,b)=>Math.hypot(a-u,b-v)<1.4;
        const name=o=>o?.kind||o?.type||o?.role||o?.name||o?.id||'';
        const point=o=>[name(o),o.x/TILE,o.y/TILE];
        const here=[G.npcs,G.owners,G.items,G.pursuit?.units,G.cars,G.cats].flatMap(list=>
          (list||[]).filter(o=>near(o.x/TILE,o.y/TILE)).map(point));
        const base=CITYGAME.floorBaseY()+CONTACT3.heightAt(u,v);
        const shapes=CONTACT3.physicalScene(u,v,1,base,name,[]).filter(b=>b[1]-b[4]/2<base+.6);
        const owners=Array.from(CONTACT3.nearOwners(u,base,v,1,.6),name);
        results.blocker={at:p,here,shapes,owners};
        console.log('Harbour walk obstruction',JSON.stringify(results.blocker));
      }
    };
    // Walk the signed inbound/outbound lanes. Also check the centre stripe
    // and both lanes for obstructions, before and after loading the shops.
    const inbound=x+m.aisleOffset,outbound=x-m.aisleOffset;
    results.aisleSamples=0;results.blocked=[];
    const survey=()=>{
      if(G.inBuilding){results.blocked.push('wrong level');return;}
      for(const a of [outbound,x,inbound])for(let z=619;z<=634;z+=.25){
        results.aisleSamples++;
        if(CONTACT3.blocked(a*TILE,z*TILE,.25*TILE,0,.45))results.blocked.push([a,z]);
      }
    };
    survey();
    for(const p of [[x,615.82],[inbound,619],[inbound,633],[x,634.25],[x,638.35,1],[x,655.5,1],[x,664.5,1],
      [1296.5,664.5,1],[1296.5,666.48,1]])move(...p);
    results.counter=CITYGAME.interactables().some(t=>t.kind==='marinaService'&&t.ref.action==='ticket'&&Interactions.reachable(t));
    for(const p of [[1296.5,664.5,1],[x,664.5,1],[x,673.5,1],[x,678.8],[tx,685.35],[tx,tz]])move(...p);
    results.ferry=Math.hypot(rat.x/TILE-tx,rat.y/TILE-tz)<.35&&!G.inBuilding;
    if(results.ferry){
      // Wait for a docked interval. Apply normal ground/deck velocity over the
      // moving boarding ramp, then walk back down. Never assign a deck pose.
      const stamp=G.t;
      G.t=stamp-stamp%TIDE_FERRY.period+6;
      TIDE_FERRY.tick(0);
      for(const s of [1,-1]){
        for(let n=0;n<135;n++){
          rat.vx=0;rat.vy=3*s*TILE;
          if(!TIDE_FERRY.move(rat,dt))CONTACT3.move(rat,0,rat.vy*dt,11);
          if(s===1&&TIDE_FERRY.riding()&&TIDE_FERRY.passenger().v<1.57)break;
          if(s<0&&!TIDE_FERRY.riding())break;
        }
        if(s>0)results.boarded=TIDE_FERRY.riding()&&TIDE_FERRY.passenger().v<1.57;
        else results.returned=!TIDE_FERRY.riding();
      }
      G.t=stamp;TIDE_FERRY.tick(0);
    }
    for(const p of [[tx,685.35],[x,678.8],[x,673.45,1],[x,638.36,1],[x,634.25]])move(...p);
    survey();
    for(const p of [[outbound,633],[outbound,619],[x,615.6],[m.streetX,615.6],[m.streetX,608.91],[m.streetX,610.6],[m.streetX,614.9],[x,614.9]])move(...p);
    rat.vx=rat.vy=0;
    results.step=Math.max(...log.map(o=>o.peak));
    indicators.harbourWalk=results;
  }
  function marinaRain(){
    const m=TIDE_MARINA_FORM;
    const n={x:m.streetX*TILE,look:{hasUmb:true},floor:0,umb:0,umbFlipped:0,wet:0,
      snow:0,shiver:0,cover:0,squint:0,windLean:0,state:'walk'};
    const umbrellas=[m.streetZ-2,m.streetZ+3,m.streetZ-2].map(z=>{
      n.y=z*TILE;npcWeather(n,.4);
      return n.umb>.35;
    });
    return {umbrellas,openInside:G.npcs.filter(a=>a.umb>.35&&
      TIDE_MARINA.inHall(a.x/TILE,a.y/TILE)&&!a.floor&&!a.dead).length};
  }
  function marinaEnclosure(){
    // Shoot the baked world geometry. An indoor tag without walls or a
    // canopy that stops short of the last platform segment must fail.
    const m=TIDE_MARINA_FORM,f=m.facing;
    const shell=R3.scene.getObjectByName('双线列车门廊  ·  帆影汇北立面');
    const roof=R3.scene.getObjectByName('帆影码头站 · 双翼采光顶');
    const probes={side:0,end:0,roof:0,train:0,errors:[]};
    if(!shell||!roof){probes.errors.push('missing station envelope');return probes;}
    const ray=new THREE.Raycaster();
    for(const g of [shell,roof])g.updateWorldMatrix(true,true);
    function test(name,g,a,b,y,da,db,dy,far,expect=true){
      const [x,z]=m.trackWorld(a,b);
      ray.set(new THREE.Vector3(x,y,z),new THREE.Vector3(f.x*da-f.z*db,dy,f.z*da+f.x*db));
      ray.far=far;
      const hits=ray.intersectObject(g,true);
      probes[name]++;
      if((hits.length>0)!==expect)probes.errors.push([name,a,b,y,hits.length]);
    }
    for(const s of [-1,1]){
      const y=s>0?13.35:9.55;
      for(const b of [-18.91,-15.8,-8.26,-1.87,2.98,7.95,12.22,18.91])
        for(const h of [1.37,3.41,6.87,8.92])
          test('side',shell,s*18.57,b,y+h,s,0,0,1.39);
      for(const d of [-1,1]){
        for(const c of [-7.524,-5.71,-3.86,3.86,5.71,7.524])
          for(const h of [1.48,2.77,6.66,8.84])
            test('end',shell,s*m.trackOffset+c,18.22*d,y+h,0,d,0,1.66);
        for(const c of [-2.56,-1.36,0,1.36,2.56]){
          for(const h of [.26,2.1,3.23,4.44])test('train',shell,s*m.trackOffset+c,18.25*d,y+h,0,d,0,1.96,false);
          test('end',shell,s*m.trackOffset+c,18.22*d,y+6.59,0,d,0,1.66);
        }
      }
      for(const a of [3.7,6.83,10.4,13.29,17.78,18.94])
        for(const b of [-19.22,-14.7,-8.38,-3.16,.178,6.17,11.94,18.08,19.14])
          test('roof',roof,s*a,b,y+1.2,0,0,1,17.5);
    }
    probes.ok=!probes.errors.length;
    return probes;
  }
  function marinaGarden(){
    // Only the initial placement is scripted. Return to the same office
    // through the physical doors, using the movement and service resolvers.
    const m=TIDE_MARINA_FORM,a=m.axis,b=m.y0;
    if(G.inBuilding?.id!==m.id||G.inBuilding.level!==3)CITYGAME.enterBuilding(m.id,3);
    rat.x=a*TILE;rat.y=(b+8.5)*TILE;rat.vx=rat.vy=0;
    const out={ok:true,path:[],errors:[],feeds:[],roof:[]};
    const fail=(label,data)=>{out.ok=false;out.errors.push([label,data]);};
    const checkWay=(x,z,reverse)=>{
      CITYUI.setWaypoint(x,z,'验收',m.id,3);
      const path=CITYUI.getWaypoint()?.path||[];
      if(path.length<4||!path.some(([x,z])=>z===636&&Math.abs(x-1304.5)<.1)||
        !path.some(([x,z])=>z===620&&Math.abs(x-1310)<.1))fail('map',path);
      out[reverse?'back':'there']=path;
      CITYUI.clearWaypoint();
    };
    function walk(x,z){
      let d=999,n=0,stuck=0;
      while(n++<500){
        const dx=x-rat.x/TILE,dz=z-rat.y/TILE,r=Math.hypot(dx,dz);
        if(r<.034)break;
        stuck=d-r<.0001?stuck+1:0;
        if(stuck>36)break;
        d=r;rat.ang=Math.atan2(dz,dx);
        const stride=Math.min(r,.052);
        rat.vx=dx*stride*TILE/(r*.016);rat.vy=dz*stride*TILE/(r*.016);
        TIDE_MARINA.step(.016);
        CONTACT3.move(rat,rat.vx*.016,rat.vy*.016,11);
      }
      rat.vx=rat.vy=0;
      const X=rat.x/TILE,Z=rat.y/TILE;
      out.path.push([+X.toFixed(3),+Z.toFixed(3)]);
      out.roof.push(TIDE_MARINA.shelter(X,Z));
      if(Math.hypot(x-X,z-Z)>.053||G.inBuilding?.level!==3||
          G.inBuilding.id!==m.id||Math.abs(CITYGAME.floorBaseY()-m.storey*3)>.02)
        fail('blocked '+x+','+z,out.path.at(-1));
    }
    const observe=code=>{
      const t=CITYGAME.interactables().find(q=>q.kind==='marinaService'&&q.ref.line?.code===code&&Interactions.reachable(q));
      const v=TIDE_MARINA_GLASSHOUSE;
      if(!t||!CITYGAME.useTarget(t)||v.watching()!==code){fail('screen '+code,t?.label||'none');return;}
      const cam=R3.camera.clone();
      v.camera(cam);
      const line=t.ref.line,stop=line.stations.find(p=>p.hubId==='marina');
      const dir=t.ref.owner.railDir,board=BAYRAIL.departure(stop,dir);
      const a=line.at(stop.s),off=(cam.position.z-a.z)*a.dx-(cam.position.x-a.x)*a.dz;
      const valid=cam.position.y>11&&t.ref.owner.fragments.length>0;
      const side=code==='A'?-1:1;
      if(!board||board.destination!==t.ref.dest||board.side!==side||
          board.label.includes('不载客')||off*side<3.5||off*side>7.5)
        fail('boarding side '+code,{board,off});
      if(!valid||!CITYGAME.useTarget(t)||v.watching())fail('return '+code,cam.position.y);
      out.feeds.push({code,platform:board?.platform,sign:board?.label,height:cam.position.y,offset:off});
    };
    checkWay(1310,620,false);
    const door=(m.gardenGate[0]+m.gardenGate[1])/2;
    const route=[[a,b+2.54],[door,b+2.54],[door,b-.37],...m.gardenStops];
    for(const p of route)walk(...p);
    observe('A');checkWay(a,b+8.5,true);
    walk(1309.451,624.89);walk(1311.73,626.46);observe('R');
    walk(1308.58,626.46);
    for(const p of route.reverse().slice(1))walk(...p);
    walk(a,b+8.5);
    if(out.roof.some(v=>!v)||TIDE_MARINA.shelter(1320,655)!==false)fail('roof',out.roof);
    indicators.harbourGarden=out;
  }
  function marinaArcade(){
    const m=TIDE_MARINA_FORM,refs=TIDE_MARINA_ARCADE.services();
    const report={actions:[],ok:true,errors:[]};
    const problems=(...why)=>{report.ok=false;report.errors.push(why);};
    // Start from the transit lift rather than placing inside the counter.
    // Probe the same public face the floor atlas sends the player to.
    for(const ref of refs){
      const x=ref.x+ref.front*(ref.hx+.79),z=ref.z;
      rat.x=x*TILE;rat.y=z*TILE;rat.vx=rat.vy=0;
      TIDE_MARINA.step(.016);
      const t=CITYGAME.interactables().find(a=>a.kind==='marinaService'&&a.ref===ref&&Interactions.reachable(a));
      const sight=t&&CONTACT3.sight(rat.x,rat.y,t.x,t.y,ref.owner);
      const ok=!!(t&&sight&&CITYGAME.useTarget(t));
      if(!ok||!TIDE_MARINA.shelter(x,z))problems('front',ref.label,x,z,!!sight);
      report.actions.push([ref.action,ref.dest||'',ok]);
      if(ref.action==='biscuit'&&!TIDE_MARINA_FERRY.use(t).includes('再等'))problems('biscuit stock');
      if(ref.action==='departure'){
        if(CITYUI.getWaypoint()?.name!=='帆影码头站 · 轨道电梯')problems('rail pin');
        const st=ref.line.stations.find(s=>s.hubId==='marina');
        const trip=BAYRAIL.departure(st,ref.owner.railDir);
        if(trip?.destination!==ref.dest||trip.label.includes('不载客'))problems('wrong direction',ref.dest,trip);
        (report.signs??=[]).push(trip?.label);
      }
    }
    CITYUI.clearWaypoint();
    const machine=refs.find(r=>r.line?.code==='A');
    const seat=refs.find(r=>r.action==='wait'&&r.x<m.axis);
    if(!seat||!machine||refs.length!==10)problems('north inventory',refs.length);
    else{
      const mark=()=>{
        const furniture=CITYUI.room()?.marina?.northFurniture||[];
        return furniture.filter(i=>i.tag==='rail'||i.tag==='bench').length;
      };
      report.mapBefore=mark();
      for(const r of [seat,machine]){
        rat.x=(r.x+r.front*(r.hx+.79))*TILE;rat.y=r.z*TILE;
        if(!r.owner.fragments.length)problems('unbound fixture',r.label);
        CITYDAMAGE.damage(r.owner,18,false,true);
        if(!r.owner.broken||TIDE_MARINA_FERRY.nearby()?.ref.owner===r.owner)problems('broken service',r.label);
      }
      report.mapAfter=mark();
      if(report.mapBefore!==5||report.mapAfter!==3)problems('floor markers');
    }
    rat.x=m.axis*TILE;rat.y=626*TILE;rat.inv=999;
    indicators.harbourArcade=report;
  }
  function marinaView(id){
    observedCounter=null;Tide.inspectionCamera=null;PlayInput.clear();
    const m=TIDE_SITE.marina;
    const views={
      harbour_air:[-1,1290,680,[1350,60,717],[1288,7,642],51],
      harbour_front:[-1,1295,616,[1299.8,2.22,620.6],[1286,3.26,614.8],66],
      harbour_court:[-1,1289,623,[1289.57,1.745,616.71],[1293.22,2.89,634.87],62],
      harbour_kiosks:[-1,1289.4,623.88,[1289.96,1.706,620.196],[1293.14,1.847,628.534],68],
      harbour_info:[-1,1286.9,624.17,[1289.456,1.759,627.883],[1284.54,1.43,624.193],63],
      harbour_sidewalk:[-1,1290,621.54,[1288.57,2.13,633.887],[1289.86,2.601,615.37],65],
      harbour_ticket:[0,1296.5,665.6,[1292.447,1.55,662.6],[1299.4,1.314,667.25],63],
      harbour_lounge:[0,1304.4,663.6,[1303.46,1.77,663],[1315.58,1.59,670.09],63],
      harbour_sea:[-1,1289,687,[1250,17.85,719],[1290.5,6.9,661],56],
      harbour_platform:[-1,1294,607,[1331.83,34.52,561.92],[1288.44,7.54,628.28],53],
      harbour_r_platform:[-1,1284,591,[1284.622,11.60,590.104],[1275.796,11.76,602.022],66],
      harbour_a_platform:[-1,1282,628,[1281.744,15.42,627.858],[1290.36,15.58,617.32],65],
      harbour_r_upper:[-1,1276,600,[1276.266,16.6,599.712],[1282.14,16.69,610.73],68],
      harbour_a_upper:[-1,1301,619,[1301.356,20.38,618.542],[1289.224,20.54,617.668],68],
      harbour_gable:[-1,1298,602,[1320.3,20.82,582.77],[1294.5,12.178,600.65],62],
      harbour_rain:[-1,1289.5,626.5,[1289.02,1.732,631.237],[1291.96,3.412,611.72],65],
      harbour_entry:[-1,1289.5,631.9,[1287.93,1.67,628.23],[1290.8,2.95,641],66],
      harbour_ship:[-1,1288.15,681.01,[1285.76,1.86,675.57],[1290.3,1.97,685.6],64],
      harbour_pier:[-1,1289,687,[1277.18,5.65,703],[1292.4,3.76,679.4],64],
      harbour_lobby:[0,1289.5,643,[1288.82,1.44,636.93],[1292.56,1.44,653.5],65],
      harbour_atrium:[0,1292,653,[1291.17,1.54,650.16],[1301.47,3.13,655.98],67],
      harbour_shops:[1,1291,652,[1288.31,4.76,651.51],[1306.74,4.87,646],64],
      harbour_dining:[2,1289.5,644,[1288.6,7.89,650.36],[1305.5,7.95,645.1],62],
      harbour_concourse:[2,1289.5,636.81,[1289.52,7.85,639.88],[1289.52,8.2,611],63],
      harbour_hall:[2,1289.5,637.4,[1291,7.79,631.3],[1286.7,7.83,618],62],
      harbour_terrace:[3,1315.4,654.5,[1314.84,11.23,654.64],[1327.5,11.65,665.6],64],
      harbour_garden:[3,1304.5,634.8,[1304.38,11.14,635.2],[1308.33,12.27,624],67],
      harbour_glass:[3,1308.42,627.8,[1309.33,11.34,627.05],[1307.29,12.47,619.55],68],
      harbour_garden_air:[-1,1317,634,[1347,36.22,621.49],[1296.58,11.99,632.57],54],
      harbour_dining_seats:[2,1316.66,654.38,[1310.07,7.94,656.48],[1323.04,7.32,653.51],63],
      harbour_bookshop:[2,1289.5,637,[1288.73,7.84,625.3],[1282.81,7.75,621.16],65],
      harbour_office:[3,1275.5,658.5,[1278.43,11.15,657.63],[1271.94,10.87,664.4],65],
      harbour_meeting:[4,1277.5,658.5,[1280.14,14.41,657.52],[1268,14,664],64]
    };
    if(id==='walk'){marinaWalk();return;}
    if(id==='gardenTest'){marinaGarden();return;}
    if(id==='foyer'){
      CITYGAME.goto(1289,624);
      rat.x=m.axis*TILE;rat.y=623.51*TILE;rat.inv=999;aim(-Math.PI/2);
      return;
    }
    if(id==='arcadeTest'){marinaArcade();return;}
    if(id==='liveStart'||id==='liveRed'){
      if(G.inBuilding?.id!==m.id||G.inBuilding.level!==3)CITYGAME.enterBuilding(m.id,3);
      const [x,z]=id==='liveRed'?[1312.18,626.45]:[1310,620.1];
      rat.x=x*TILE;rat.y=z*TILE;rat.inv=999;aim(-Math.PI/2);
      return;
    }
    if(id==='openGardenMap'){
      CITYGAME.enterBuilding(m.id,3);
      rat.x=m.axis*TILE;rat.y=645*TILE;rat.vx=rat.vy=0;
      CITYUI.setWaypoint(1310,620,'观车台',m.id,3);
      return;
    }
    if(id==='harbour_rain')WX.set('rain',{instant:true});
    if(id==='harbour_r_platform')WX.set('clear',{instant:true});
    if(id==='service'){
      const records=[];
      function probe(x,z){
        rat.x=x*TILE;rat.y=z*TILE;
        rat.vx=rat.vy=0;
        const target=CITYGAME.interactables().find(t=>t.kind==='marinaService'&&Interactions.reachable(t));
        records.push({x,z,action:target?.ref.action||'',destination:target?.ref.dest||'',
          used:!!(target&&CITYGAME.useTarget(target))});
      }
      CITYGAME.enterBuilding(m.id,0);
      for(const [x,z] of [[1296.5,666.5],[1301.5,666.5],[1308,665.5],[1276.5,655.5]])probe(x,z);
      const s=TIDE_MARINA_FERRY.stats(),staff=G.npcs.filter(n=>n.ferryDesk).length;
      const seated=()=>G.npcs.filter(n=>{
        const seat=n.post?.seat;
        return seat?.marina&&n.seatMix===1&&Math.hypot(n.x-seat.x,n.y-seat.y)<1&&
          CITYGAME.current().plan.objs.some(o=>o.seed===seat.seed&&!o.broken&&(o.marinaService==='wait'||o.kind==='diningtable'));
      }).length;
      const waiting=seated();
      CITYGAME.enterBuilding(m.id,2);
      for(const x of [1294.5,1295.5,1296.5])probe(x,638.5);
      CITYUI.clearWaypoint();
      indicators.harbourService={records,screens:s.screens,seats:s.seats,staff,waiting,diners:seated(),
        ok:records.map(a=>a.action).join(',')==='ticket,check,wait,rail,rail,rail,rail'&&
          records.every(a=>a.used)&&new Set(records.slice(4).map(t=>t.destination)).size===3};
      return;
    }
    if(id==='damage'){
      CITYGAME.goto(1284,676);
      const q=TIDE_MARINA.panels(0,1284.5,675,1.5)[0]?.o;
      const before=G.pursuit.loss;
      if(q)CITYDAMAGE.damage(q,14,false,true);
      const state=TIDE_MARINA.stats();
      indicators.harbourDamage={broken:q?.broken||false,open:state.open,panes:state.panes,
        holes:state.entries,claim:G.pursuit.loss-before};
      return;
    }
    const [lv,x,z,a,b,fov]=views[id];
    if(lv<0)CITYGAME.goto(x-.5,z-.5);
    else{
      if(G.inBuilding?.id!==m.id||G.inBuilding.level!==lv)CITYGAME.enterBuilding(m.id,lv);
      rat.x=x*TILE;rat.y=z*TILE;rat.vx=rat.vy=0;
    }
    rat.inv=999;aim(Math.atan2(b[2]-a[2],b[0]-a[0]));
    const cam=R3.camera.clone();cam.position.set(...a);cam.lookAt(...b);cam.fov=fov;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);Tide.inspectionCamera=cam;
    const p=CITYGAME.current()?.plan;
    if(id==='harbour_platform')indicators.harbourEnclosure=marinaEnclosure();
    indicators.harbourView={id,level:lv,actual:G.inBuilding?.level??-1,
      shell:TIDE_MARINA.stats(),shops:p?.shops?.length||0,objects:p?.objs?.length||0,program:p?.program||''};
  }
  function inspectRoom(id,level,focus){
    Tide.inspectionCamera=null;
    if(!CITYGAME.enterBuilding(id,level))throw Error('Cannot enter '+id+' '+level);
    const p=CITYGAME.current().plan,base=p.floorY;
    const clear=(x,y)=>x>=0&&y>=0&&x<p.w&&y<p.h&&!'#XV~'.includes(p.grid[y|0][x|0]);
    const fixtures=p.objs.filter(o=>o.kind===focus);
    let best;
    for(const o of (fixtures.length?fixtures:p.objs.filter(o=>o.solid&&!o.core))){
      const mx=o.x-p.x0+o.w*.5,my=o.y-p.y0+o.h*.5;
      for(let a=0;a<32;a++){
        const step=a*Math.PI/16,dx=Math.cos(step),dy=Math.sin(step);
        let last=0;
        for(let i=.25;i<9;i+=.25){
          const x=mx+dx*i,y=my+dy*i;
          if(!clear(x,y)){
            if(x>=o.x-p.x0&&x<o.x-p.x0+o.w&&y>=o.y-p.y0&&y<o.y-p.y0+o.h)continue;
            break;
          }
          if(clear(x+dy*.34,y-dx*.34)&&clear(x-dy*.34,y+dx*.34))last=i;
        }
        if(last<2.5)continue;
        const d=Math.min(6.4,last-.57),x=mx+dx*d,z=my+dy*d;
        let score=d+Math.abs(dx*dy)*2.1;
        for(const it of p.objs){
          const tx=it.x-p.x0+it.w/2-x,tz=it.y-p.y0+it.h/2-z;
          const ahead=-dx*tx-dy*tz,offset=Math.abs(tx*dy-tz*dx);
          if(ahead>2&&ahead<9&&offset<ahead*.6&&!it.core)score+=.12;
        }
        if(!best||score>best.score)best={score,x,z,mx,my,dx,dy,kind:o.kind};
      }
    }
    const occupied=p.objs.filter(o=>o.solid).length;
    indicators.visit={id,level,program:p.program,w:p.w,h:p.h,objects:occupied,view:best?.kind||''};
    if(!best)return;
    const {x,z,mx,my,dx,dy}=best;
    const cam=R3.camera.clone();
    const y=base+1.81;
    cam.position.set(p.x0+x,y,p.y0+z);
    cam.lookAt(p.x0+mx+dx*.85,base+.89,p.y0+my+dy*.85);
    cam.fov=64;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;
    const gx=Math.floor(x-dx*1.75),gy=Math.floor(z-dy*1.75);
    if(clear(gx,gy)){
      rat.x=(p.x0+gx+.5)*TILE;rat.y=(p.y0+gy+.5)*TILE;
      rat.inv=999;aim(Math.atan2(-dy,-dx));
    }
  }
  let observedCounter=null;
  function inspectMarket(view){
    const site=CITY3D.fillers.find(f=>f.marketCourt&&f.kind==='nightmarket')||
      CITY3D.fillers.find(f=>f.marketCourt&&f.kind.includes('market'));
    if(!site)throw Error('No street-facing market');
    const b=CITY3D.getBuilding('arcade-001');
    const x=site.x0+site.w*.5,z=site.y0+site.h*.5;
    const cam=R3.camera.clone();
    PlayInput.clear();Tide.inspectionCamera=null;
    if(view==='counter'){
      const counters=CP3.interactables().filter(o=>o.owner?.marketStock&&!o.owner.broken);
      const ref=counters.sort((a,b)=>Math.hypot(a.cx-x,a.cz-z)-Math.hypot(b.cx-x,b.cz-z))[0];
      if(!ref)throw Error('No market inventory');
      CITYGAME.goto(ref.x-.5,ref.z-.5);
      const origin=[rat.x/TILE,rat.y/TILE];
      const attrs=new Set(ref.owner.fragments.map(f=>f.attr));
      const meshes=[];
      CITYGAME.groups().green.traverse(m=>{
        if(m.isMesh&&attrs.has(m.geometry.attributes.position))meshes.push(m);
      });
      observedCounter={owner:ref.owner,meshes};
      indicators.counter={total:counters.length,label:ref.owner.marketStock.label,
        reach:Math.hypot(rat.x/TILE-ref.x,rat.y/TILE-ref.z),targets:interactables().filter(a=>Interactions.reachable(a)).map(a=>a.label||a.kind).slice(0,12)};
      const ax=ref.cx-origin[0],az=ref.cz-origin[1];
      aim(Math.atan2(az,ax));
      cam.position.set(origin[0]-ax*.72,1.64,origin[1]-az*.72);
      cam.lookAt(ref.cx,1.16,ref.cz);cam.fov=72;
    }else if(view==='promenade'){
      const e=CITY3D.stations.find(s=>s.id==='market').entrance;
      const axis=e.x+.5;
      CITYGAME.goto(e.x,-10);
      cam.position.set(axis+10,39,-47);cam.lookAt(axis,.25,-5);cam.fov=63;
    }else if(view==='front'){
      const e=b.entrance,dx=e.dir==='E'?1:e.dir==='W'?-1:0,dz=e.dir==='S'?1:e.dir==='N'?-1:0;
      CITYGAME.goto(e.x+dx*2,e.y+dz*2);
      cam.position.set(e.x+.5+dx*5.65-dz*6.4,2.03,e.y+.5+dz*5.65+dx*6.4);
      cam.lookAt(e.x+.5,2.44,e.y+.5);cam.fov=65;
    }else{
      CITYGAME.goto(site.marketEntry[0]-.5,site.marketEntry[1]-.5);
      cam.position.set(x+7,29,z+16);cam.lookAt(x,0,z);cam.fov=59;
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;
  }
  // Compare the emitted triangles with the player's query, independent of
  // route control points. Another visible layer can legitimately cover a face.
  function auditPavement(){
    const c=CITY3D,at=(x,z)=>CITYGAME.groundYAt(x*TILE,z*TILE);
    const out={tops:0,street:0,deck:0,bridges:0,overpasses:0,underLots:0,
      maxBurial:0,missing:0,bad:0,samples:[],terminal:[],materials:{}};
    const check=(x,z,y,observed,label,tolerance=.0045)=>{
      const gap=observed==null?1:y-observed;
      if(observed==null)out.missing++;
      if(gap>out.maxBurial){
        out.maxBurial=gap;out.worst={x,z,y,observed,label};
      }
      if(gap<=tolerance)return;
      if(out.samples.length<10)out.samples.push({x,z,y,observed,label});
      out.bad++;
    };
    CR3.visitTops((geo,material,first,end,deckId)=>{
      const p=geo.attributes.position.array,n=geo.attributes.normal.array,idx=geo.index.array;
      const label=(deckId?'deck/':'street/')+material;
      let used=0;
      for(let i=first;i<end;i+=3){
        const a=idx[i]*3,b=idx[i+1]*3,d=idx[i+2]*3;
        if(n[a+1]<.5)continue;
        out.tops++;
        // Cover every batch plus a deterministic selection of the densest strips.
        if(used && out.tops%13!==0)continue;
        const area=(p[b]-p[a])*(p[d+2]-p[a+2])-(p[b+2]-p[a+2])*(p[d]-p[a]);
        if(Math.abs(area)<1e-9)continue;
        const mix=k=>(p[a+k]*3+p[b+k]*4+p[d+k]*5)/12;
        const x=mix(0),y=mix(1),z=mix(2);
        used++;
        if(deckId!=null){
          out.deck++;
          check(x,z,y,CR3.deckYAt(deckId,x,z),label+'/'+deckId);
        }else{
          out.street++;
          check(x,z,y,at(x,z),label);
        }
      }
      out.materials[label]=(out.materials[label]||0)+used;
    });
    for(const b of c.bridges){
      const step=b.length/Math.ceil(b.length/1.38);
      for(let i=0;i<Math.round(b.length/step);i++){
        const s=(i+.5)*step,y=(b.height(s-step/2-.016)+b.height(s+step/2+.016))/2;
        for(const side of [-1,1])for(const off of [-.7,.075,.85]){
          if(off>0 && Math.min(s,b.length-s)<RoadDesign.bridgeJoint(b))continue;
          const {x,z}=b.point(s,side*(b.roadWidth/2+off));
          out.bridges++;
          check(x,z,y+(off<0?0:off<.142?.113:.105),at(x,z),b.id);
        }
      }
    }
    for(const f of c.fillers)if(f.under){
      for(let z=f.y0+.5;z<f.y1+1;z++)for(let x=f.x0+.5;x<f.x1+1;x++){
        const h=CW3.surfaceYAt(x,z)??CG3.surfaceYAt(x,z);
        if(h==null)continue;
        out.underLots++;
        check(x,z,h,at(x,z),f.kind);
      }
    }
    for(const h of c.highways)for(const p of h.points){
      if(p.y<3.9)continue;
      const street=at(p.x,p.z);
      if(c.isSea(p.x,p.z)||c.bridgeAt(p.x,p.z)||c.worksite.contains(p.x,p.z,2.1))continue;
      const deck=CR3.deckYAt(h,p.x,p.z);
      if(deck==null)continue;
      out.overpasses++;
      if(street>=deck-.2){
        out.bad++;
        if(out.samples.length<10)out.samples.push({x:p.x,z:p.z,street,deck,unexpected:h.id});
      }
    }
    for(const [u,v,y] of [[-3,20.5,.1125],[-.825,20.5,.06425],[-.165,20.5,.02565],
      [-10,19.05,.035],[-10,19.366,.032],[26.5,-7.5,.0415]]){
      const [x,z]=TIDE_SITE.world(u,v),actual=at(x,z);
      const upper=u===-3?CITYDECK.curb(x,z)?.y:null;
      out.terminal.push({u,v,y,actual,upper});
      if(Math.abs(y-actual)>.001||u===-3&&Math.abs((upper||0)-t.storey)>.001)out.bad++;
    }
    indicators.paving=out;
  }

  const roadPoint=(r,offset)=>{
    const edges=[];
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(len<.1)continue;
      for(let s=.5;s<len;s+=1.5){
        const x=a.x+dx*s/len,z=a.z+dz*s/len;
        edges.push({x,z,nx:dz/len,nz:-dx/len,turn:Math.abs(dx*dz)/(len*len)});
      }
    }
    const at=(x,z)=>CR3.pavingYAt(x,z);
    // Pick an actual exposed kerb, not a dropped crossing or a parcel entrance.
    edges.sort((a,b)=>b.turn-a.turn||Math.abs(a.z-offset)-Math.abs(b.z-offset));
    for(const e of edges)for(const sign of [1,-1]){
      const nx=e.nx*sign,nz=e.nz*sign,probe=d=>at(e.x+d*nx,e.z+d*nz);
      let lo=r.width/2-.45,hi=r.width/2+.85;
      if(!(probe(lo)>0&&probe(lo)<.06&&probe(hi)>.105))continue;
      for(let j=0;j<12;j++){
        const d=(hi+lo)/2;
        if(probe(d)>.09)hi=d;else lo=d;
      }
      if(probe(hi-.14)>.06||probe(hi+.14)<.1)continue;
      const x=e.x+(hi-.032)*nx,z=e.z+(hi-.032)*nz;
      if(CITY3D.buildingAt(x,z)||CITY3D.isSea(x,z))continue;
      return {x,z,ang:Math.atan2(nz,nx)};
    }
    throw Error('No exposed kerb on '+r.id);
  };
  let roadView=null;
  function inspectStreet(id){
    const c=CITY3D;
    PlayInput.clear();Tide.inspectionCamera=null;observedCounter=null;
    if(G.inBuilding)CITYGAME.leaveBuilding();
    if(id==='road_curb')auditPavement();
    let point,deck=null,zoom=1;
    if(id==='road_curb'||id==='market_bend'){
      const r=c.roads.find(r=>r.id===(id==='road_curb'?'art-core-ns':'market-square'));
      point=roadPoint(r,r.y0+47);
      if(id==='market_bend')point.ang+=.54;
    }else if(id==='bridge_walk'){
      const b=c.bridges[0],p=b.point(b.start+14.8,b.roadWidth*.5+.78);
      point={...p,ang:Math.atan2(b.dz,b.dx)};
    }else if(id==='road_underpass'){
      const lot=c.fillers.find(f=>f.under&&f.kind==='underparking')||c.fillers.find(f=>f.under);
      if(lot)point={x:lot.x0+1.2,z:lot.y0+1.25,ang:-.25};
      else{
        const top=c.highways.find(h=>h.kind==='deck').points.find(p=>p.y>4&&c.landAt(p.x,p.z));
        point={x:top.x,z:top.z,ang:.5};
      }
      zoom=1.5;
    }else if(id==='road_ramp'){
      const h=c.highways.find(h=>(h.access||h.landing)&&h.points.some(p=>p.y>=1.4&&p.y<2.1));
      const i=h.points.findIndex(p=>p.y>=1.4&&p.y<2.1),p=h.points[i],q=h.points[i+1];
      const tx=(q.x-p.x)/(q.s-p.s),tz=(q.z-p.z)/(q.s-p.s);
      deck={h,x:p.x,z:p.z,tx,tz,s:p.s,y:CR3.deckYAt(h,p.x,p.z)??p.y,lateral:0};
      point={x:p.x,z:p.z,ang:Math.atan2(tz,tx)};
    }else{
      const [x,z]=TIDE_SITE.world(id==='t1_paving'?-3:-.825,20.5);
      point={x,z,ang:t.yaw};
    }
    const {x,z,ang}=point;
    CITYGAME.goto(x-.5,z-.5);
    rat.x=x*TILE;rat.y=z*TILE;rat.inv=999;rat.deck=deck;rat.dashT=0;
    aim(ang,.28);WX.set('clear',{instant:true});VisualSettings.setHour(10);
    const cam=R3.camera.clone(),dx=Math.cos(ang),dz=Math.sin(ang);
    const y=deck?.y??playerGround();
    cam.near=.025;
    cam.position.set(x+zoom*(.36*dx-1.24*dz),y+.46*zoom,z+zoom*(.36*dz+1.24*dx));
    cam.lookAt(x-.065*dx,y+.133,z-.065*dz);cam.fov=32;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;
    roadView={id,x,z,y,deck:deck?.h?.id};
  }

  // Measure the real animated pads and tail after the simulation frame. This
  // checks every vertex, not just the reduced set used by the live solver.
  function streetClearance(root){
    const q=new THREE.Vector3(),gaps=[];
    let worst=0,count=0,tail=0,coat=0;
    root.updateWorldMatrix(true,true);
    root.traverseVisible(o=>{
      const isTail=o.name==='rat:tail',isSkin=o.name.endsWith(':coat')||o.name.endsWith(':face');
      if(!o.geometry||(!o.userData.sole&&!isTail&&!isSkin))return;
      const pos=o.geometry.attributes.position.array;
      let gap=Infinity;
      for(let i=0;i<pos.length;i+=3){
        q.fromArray(pos,i).applyMatrix4(o.matrixWorld);
        if(q.y>root.position.y+.21)continue;
        const h=rat.deck?(CR3.deckYAt(rat.deck.h,q.x,q.z)??rat.deck.y):
          Math.max(CITYGAME.groundYAt(q.x*TILE,q.z*TILE),CONTACT3.footing(q.x,q.z,0));
        gap=Math.min(gap,q.y-h);count++;
      }
      if(isTail)tail=Math.max(0,-gap);
      else if(isSkin)coat=Math.max(coat,-gap);
      else{gaps.push(gap);worst=Math.max(worst,-gap);}
    });
    return {count,gaps,tail,worst,coat};
  }
  function measureStreet(){
    const root=R3.scene.getObjectByName('player:'+rat.hero);
    indicators.ground={...roadView,player:root.position.y,visible:root.visible,
      ...streetClearance(root),displaced:Math.hypot(rat.x/TILE-roadView.x,rat.y/TILE-roadView.z)};
  }
  // Drive the actual rigs past the same kerb in opposite directions without
  // changing the player's saved hero, map position, or live scene objects.
  function streetSweep(){
    const prev=rat.hero;
    const out=indicators.crossings=[];
    const line=roadPoint(CITY3D.roads.find(r=>r.id==='art-core-ns'),72);
    try{
      for(const id of ['rat','hamster','capybara']){
        const model=playerModel(id),root=model.group;
        rat.hero=id;
        const info={id,poses:0,vertices:0,feet:0,coat:0,tail:0,worst:0,case:null};
        for(const turn of [0,Math.PI+.44]){
          const ang=line.ang+turn,dx=Math.cos(ang),dz=Math.sin(ang);
          for(let i=-7;i<=7;i++){
            const x=line.x+dx*(i*.054+.015),z=line.z+dz*(i*.054+.015);
            const pose={x:x*TILE,y:z*TILE,vx:dx*94,vy:dz*94,ang};
            root.position.set(x,CITYGAME.groundYAt(pose.x,pose.y),z);
            root.rotation.set(0,Math.PI/2-ang,0);
            model.update(pose,.023);
            CONTACT3.fitStreet(root,model.feet);
            model.fitTail?.(CONTACT3.fitTail);
            const m=streetClearance(root);
            info.poses++;info.vertices+=m.count;
            info.feet=Math.max(info.feet,m.worst);
            info.coat=Math.max(info.coat,m.coat);
            info.tail=Math.max(info.tail,m.tail);
            const max=Math.max(info.feet,info.coat,info.tail);
            if(max>info.worst){info.worst=max;info.case={turn,i,x,z,...m};}
          }
        }
        model.dispose();out.push(info);
      }
    }finally{rat.hero=prev;}
  }

  // Realistic gameplay benchmark driver: continuous large-scale traversal,
  // streaming/loading transitions, chain explosions/breaches/collapse, and
  // night-rain level-6 pursuit chaos. Uses real simulation & rendering paths.
  function benchRoadPoints(ids, reverseFlags=[]){
    const pts=[];
    for(let i=0;i<ids.length;i++){
      const r=CITY3D.roads.find(q=>q.id===ids[i])||CITY3D.highways.find(q=>q.id===ids[i]);
      if(!r?.points?.length)continue;
      const arr=reverseFlags[i]?r.points.slice().reverse():r.points;
      for(const p of arr)pts.push([p.x,p.z??p.y]);
    }
    return pts;
  }
  function benchSamplePolyline(pts, s){
    if(!pts.length)return null;
    let acc=0;
    for(let i=1;i<pts.length;i++){
      const [x0,z0]=pts[i-1],[x1,z1]=pts[i];
      const seg=Math.hypot(x1-x0,z1-z0);
      if(seg<.01)continue;
      if(acc+seg>=s){
        const u=(s-acc)/seg;
        return {x:x0+(x1-x0)*u,z:z0+(z1-z0)*u,ang:Math.atan2(z1-z0,x1-x0)};
      }
      acc+=seg;
    }
    const n=pts.length;
    const [x0,z0]=pts[Math.max(0,n-2)],[x1,z1]=pts[n-1];
    return {x:x1,z:z1,ang:Math.atan2(z1-z0,x1-x0)};
  }
  function benchResetCommon(hour, weather){
    Tide.inspectionCamera=null;
    PlayInput.clear();
    if(G.inBuilding)CITYGAME.leaveBuilding();
    VisualSettings.configure({level:2,dynamic:false,cycle:0,scale:1});
    VisualSettings.setHour(hour);
    WX.set(weather,{instant:true});
    G.evtNext=999;rat.inv=999;rat.stamina=CFG.staminaMax;rat.dashT=0;rat.deck=null;
  }
  function benchBlastNear(x, z){
    // Prefer real parked cars or props; always trigger real explosion + fire + Jolt shards.
    const cars=(MAP.ground?.objs||[]).filter(o=>o.kind==='parkedcar'&&!o.broken);
    let best=null,bd=1e9;
    for(const c of cars){
      const cx=c.x+(c.w||1)/2,cz=c.y+(c.h||1)/2,d=Math.hypot(cx-x,cz-z);
      if(d<bd&&d<28){bd=d;best=c;}
    }
    if(best){CITYDAMAGE.damage(best,99,true,true);return;}
    TideFire.light({x,z,base:0,scope:'street'},24,true);
    TideDynamics.emit('blast',{x,y:.6,z,base:0},18,4.2);
    FINISH3.shock(x,.6,z,11,4.0);
  }
  // 走实际承重区破坏路径，让半栋受损和重返废墟共享本局状态。
  function breakZone(b,zone){
    for(const cell of zone.cells){
      const [tx,tz]=cell.split(':')[1].split(',').map(Number);
      CITYBREACH.hit(b,tx,tz,99,false,true,0,true);
    }
  }
  function benchStart(name){
    location=name;
    Tide.prof.reset();
    benchState={scenario:name,route:[],wp:0,dist:0,lastX:rat.x/TILE,lastZ:rat.y/TILE,sDist:0,carIdx:0};
    if(name==='newbay_transfer'){
      benchResetCommon(10,'clear');
      CITYGAME.goto(615,193);CITYGAME.enterBuilding('xinwancheng',0);
      aim(-Math.PI/2,.15);
    }else if(name==='marina'){
      benchResetCommon(15.4,'clear');
      CITYGAME.goto(1289,623);aim(1.24,.19);
    }else if(name==='partial'){
      benchResetCommon(11,'clear');
      const b=CITY3D.getBuilding('bld-commercial-061');
      CITYGAME.goto(b.entrance.x-1,b.entrance.y);
      CITYGAME.enterBuilding(b.id,1);
      const safe=MAP[0].free.find(p=>p.x<b.x0+9&&p.y<b.y0+10);
      rat.x=(safe.x+.5)*TILE;rat.y=(safe.y+.5)*TILE;playerSupport();rat.jumpY=rat.jumpVy=0;
      aim(Math.atan2(b.y1-safe.y,b.x1-safe.x),.28);
    }else if(name==='revisit'){
      benchResetCommon(11,'clear');
      const b=CITY3D.getBuilding('bld-commercial-061');
      CITYGAME.goto(b.x1-4,b.y1+3.5);
      for(const zone of CITYBREACH.bearingStatus(b).zones)breakZone(b,zone);
      aim(-2,.12);
    }else if(name==='traverse_oldtown'){
      benchResetCommon(10,'clear');
      CITYGAME.goto(22,23.5);
      const sq=CITY3D.fillers.find(f=>f.marketCourt&&f.kind.includes('market'));
      const r1=benchRoadPoints(['st-north-ew']);
      const pts=[[46,23.5],[72,23.5],[98,23.5],[124,23.5],[140,23.5]];
      if(sq)pts.push([sq.marketEntry[0]-.5,sq.marketEntry[1]-.5]);
      if(r1.length)pts.push(...r1.filter(p=>p[0]>140&&p[0]<280));
      benchState.route=pts;
      aim(0,.24);
    }else if(name==='city_blast'){
      benchResetCommon(11,'clear');
      // Enter the actual junction from Dongbu Ave and turn west onto Gangcheng Ave.
      const [[x]]=benchRoadPoints(['art-core-ns']);
      const central=benchRoadPoints(['art-central']);
      const i=central.findIndex(p=>p[0]>=x);
      const [x0,z0]=central[i-1],[x1,z1]=central[i];
      const z=z0+(z1-z0)*(x-x0)/(x1-x0);
      const pts=[[x,z-90]];
      for(let k=0;k<=12;k++){
        const a=k*Math.PI/24;
        pts.push([x-6+6*Math.cos(a),z-6+6*Math.sin(a)]);
      }
      pts.push([x-100,z]);
      benchState.route=pts;
      CITYGAME.goto(...pts[0]);
      aim(Math.PI/2,.20);
    }else if(name==='traverse_downtown'){
      benchResetCommon(11,'clear');
      const rCore=benchRoadPoints(['art-core-ns']);
      const rCent=benchRoadPoints(['art-central']);
      const rRiv=benchRoadPoints(['art-river']);
      const pts=[];
      if(rCore.length)pts.push(...rCore);
      if(rCent.length)pts.push(...rCent.filter(p=>p[0]>=200));
      if(rRiv.length)pts.push(...rRiv.slice().reverse());
      if(!pts.length){
        const b=CITY3D.getBuilding('bld-downtown-001');
        pts.push([b.entrance.x-1,b.entrance.y],[b.entrance.x+160,b.entrance.y],[b.entrance.x+160,b.entrance.y+120]);
      }
      benchState.route=pts;
      const p0=benchSamplePolyline(pts,0);
      CITYGAME.goto(p0.x,p0.z);
      aim(p0.ang,.20);
    }else if(name==='streaming_load'){
      benchResetCommon(10,'clear');
      const b=CITY3D.getBuilding('bld-downtown-001');
      CITYGAME.goto(b.entrance.x-1,b.entrance.y);
      aim(-Math.PI*.5,.28);
    }else if(name==='explosion_chain'){
      benchResetCommon(10,'clear');
      // Restore clean world yard props if already wrecked in an earlier run.
      scene('home');
      CITYGAME.goto(17,21);
      aim(Math.PI,.22);
    }else if(name==='night_rain_pursuit'){
      benchResetCommon(21,'rain');
      const rCore=benchRoadPoints(['art-core-ns']);
      const b=CITY3D.getBuilding('bld-downtown-001');
      const fallbackX=b?b.entrance.x-1:542,fallbackZ=b?b.entrance.y:270;
      benchState.route=rCore.length?rCore:[[fallbackX,fallbackZ],[fallbackX,fallbackZ-180]];
      const p0=benchSamplePolyline(benchState.route,0);
      CITYGAME.goto(p0.x,p0.z);
      while(G.pursuit.next){
        if(!PURSUIT.record('broken','building'))break;
      }
      aim(p0.ang,.24);
    }else if(name==='harbour_coast'){
      benchResetCommon(15.4,'clear');
      CITYGAME.goto(1290,628);
      benchState.route=[[1290,628],[1290,678],[1270,678],[1255,645],[1290,618]];
      aim(Math.PI*.5,.22);
    }
    benchState.lastX=rat.x/TILE;benchState.lastZ=rat.y/TILE;
  }
  function benchStep(name, f, total){
    rat.inv=999;rat.stamina=CFG.staminaMax;G.evtNext=999;
    const rx=rat.x/TILE,rz=rat.y/TILE;
    const stepD=Math.hypot(rx-benchState.lastX,rz-benchState.lastZ);
    if(stepD<20)benchState.dist+=stepD;
    benchState.lastX=rx;benchState.lastZ=rz;
    const frac=total>0?f/total:0;
    if(name==='newbay_transfer'){
      C3.yaw+=.017;
      if(f===Math.floor(total*.58)) {
        CITYGAME.leaveBuilding();
        CITYGAME.goto(615,193);aim(Math.PI*.46,.14);
      }
    }else if(name==='marina'){
      if(f===Math.floor(total*.49)){
        CITYGAME.enterBuilding('marina-tod',0);
        rat.x=1296.5*TILE;rat.y=665.6*TILE;aim(-Math.PI/2,.14);
      }else C3.yaw+=.011;
    }else if(name==='partial'){
      const b=CITY3D.getBuilding('bld-commercial-061');
      if(f===Math.floor(total*.18)){
        const corner=CITYBREACH.bearingStatus(b).zones.find(z=>z.id==='se');
        breakZone(b,corner);
      }
      if(f===Math.floor(total*.62)){
        rat.x=(b.x1-3.5)*TILE;rat.y=(b.y1-3.5)*TILE;StructuralFalls.update();aim(-2.3,.075);
      }
      C3.yaw+=.004*Math.sin(.06*f);
    }else if(name==='revisit'){
      const b=CITY3D.getBuilding('bld-commercial-061');
      if(f===Math.floor(total*.52)){CITYGAME.goto(22,21);aim(0,.18);}
      if(f===Math.floor(total*.65)){CITYGAME.goto(b.x1-5,b.y1+1);aim(-1.97,.105);}
      C3.yaw+=.007*Math.sin(f*.06);
    }else if(name==='traverse_oldtown'){
      // Real sprint + continuous waypoint steering with camera look sweeps.
      const pts=benchState.route;
      if(pts.length){
        while(benchState.wp<pts.length-1){
          const [tx,tz]=pts[benchState.wp];
          if(Math.hypot(tx-rx,tz-rz)<3.0)benchState.wp++;
          else break;
        }
        const [tx,tz]=pts[benchState.wp];
        const baseAng=Math.atan2(tz-rz,tx-rx);
        const sweep=.32*Math.sin(f*.065);
        C3.yaw=-baseAng-Math.PI*.5+sweep;
        C3.pitch=.24+.06*Math.sin(f*.04);
      }
    }else if(name==='traverse_downtown'||name==='city_blast'){
      // High-speed continuous city-wide traversal along real arterial roads (~34 m/s)
      // so the benchmark crosses 10+ dense city blocks and streams meshes/Jolt continuously.
      const speed=(name==='city_blast'?30:34)/60;
      benchState.sDist+=speed;
      const sample=benchSamplePolyline(benchState.route,benchState.sDist);
      if(sample){
        const nx=sample.x*TILE,nz=sample.z*TILE;
        rat.vx=0;rat.vy=0;
        rat.x=nx;rat.y=nz;rat.ang=sample.ang;
        const sweep=.42*Math.sin(f*.055);
        C3.yaw=-sample.ang-Math.PI*.5+sweep;
        C3.pitch=.20+.08*Math.sin(f*.035);
        if(name==='city_blast'&&(f===60||f===165||f===270)){
          // Same damage, shockwave, Jolt debris and fire path as a detonating vehicle.
          const p=benchSamplePolyline(benchState.route,benchState.sDist+7);
          const at={x:p.x,z:p.z,y:.6,base:0,scope:'street'};
          Detonation.chain({p:at,vehicle:true,fromRat:true});
          TideFire.light(at,24,true);
        }
      }
    }else if(name==='streaming_load'){
      // Rapid realistic indoor/outdoor & cross-district loading transitions.
      const p1=Math.floor(total*.10),p2=Math.floor(total*.26),p3=Math.floor(total*.40),
            p4=Math.floor(total*.55),p5=Math.floor(total*.68),p6=Math.floor(total*.82),p7=Math.floor(total*.91);
      if(f===p1){CITYGAME.enterBuilding('bld-downtown-016',0);aim(0,.26);}
      else if(f===p2){if(G.inBuilding)CITYGAME.leaveBuilding();CITYGAME.goto(1290,628);aim(Math.PI*.5,.24);}
      else if(f===p3){CITYGAME.enterBuilding('marina-tod',0);aim(Math.PI*.5,.24);}
      else if(f===p4){CITYGAME.enterBuilding('marina-tod',3);rat.x=1304.5*TILE;rat.y=634.2*TILE;aim(-Math.PI*.4,.22);}
      else if(f===p5){if(G.inBuilding)CITYGAME.leaveBuilding();TIDE_FRAME.start();aim(Math.PI/2+t.yaw,.204);}
      else if(f===p6){CITYGAME.enterBuilding(t.id,1);place(23,17);aim(-Math.PI*.5,.28);}
      else if(f===p7){if(G.inBuilding)CITYGAME.leaveBuilding();const [ax,az]=TIDE_SITE.axis(194,34);CITYGAME.goto(ax,az);aim(.59,.195);}
      else{
        // Continuously turn camera and walk between transitions to stress streaming!
        C3.yaw+=.048;
      }
    }else if(name==='explosion_chain'){
      const pCar=Math.floor(total*.42),pWall=Math.floor(total*.58),pFall=Math.floor(total*.72);
      if(f===6){
        const barrel=MAP.ground?.objs?.find(o=>o.kind==='barrel'&&!o.broken);
        if(barrel){CITYDAMAGE.damage(barrel,2,false,true);CITYDAMAGE.damage(barrel,2,false,true);}
        else benchBlastNear(15,20.5);
      }else if(f===pCar){
        const b=CITY3D.getBuilding('bld-downtown-001');
        if(b){
          CITYGAME.goto(b.x0+4.5,b.y0-5.5);
          aim(Math.PI*.5,.22);
          benchBlastNear(b.x0+4.5,b.y0-1.0);
        }
      }else if(f===pWall){
        const b=CITY3D.getBuilding('bld-downtown-001');
        if(b){
          const p={x:b.x0+4.5,z:b.y0-.34,y:.48,base:0,scope:'street'};
          CITYBREACH.impact(p,1.4,true,3);
          CITYBREACH.heat({x:b.x0+2.5,z:b.y0-.34,y:.48,base:0,scope:'street'},.6,true,2);
          TideFire.light({x:b.x0+4.5,z:b.y0-.8,base:0,scope:'street'},24,true);
          TideDynamics.emit('blast',{x:b.x0+4.5,y:.8,z:b.y0-.6,base:0},22,4.6);
        }
      }else if(f===pFall){
        const b=CITY3D.getBuilding('bld-downtown-001');
        if(b&&!CITYBREACH.ruined(b.id)){
          for(const z of CITYBREACH.bearingStatus(b).zones){
            const [lvStr,coord]=z.cells[0].split(':');
            const [tx,tz]=coord.split(',').map(Number);
            CITYBREACH.hit(b,tx,tz,30,true,true,Number(lvStr),true);
          }
        }
      }
      // Smoothly sweep camera across blasts, flames, smoke plumes and falling debris.
      C3.yaw+=.022*Math.cos(f*.045);
      C3.pitch=.22+.06*Math.sin(f*.03);
    }else if(name==='night_rain_pursuit'){
      // Sprint continuously through downtown at night in rain under Pursuit Level 6 + street blasts.
      const speed=18.0/60.0;
      benchState.sDist+=speed;
      const sample=benchSamplePolyline(benchState.route,benchState.sDist);
      if(sample){
        const nx=sample.x*TILE,nz=sample.z*TILE;
        rat.vx=0;rat.vy=0;
        rat.x=nx;rat.y=nz;rat.ang=sample.ang;
        C3.yaw=-sample.ang-Math.PI*.5+.36*Math.sin(f*.06);
        C3.pitch=.23+.05*Math.sin(f*.04);
      }else{
        C3.yaw+=.035;
      }
      if(f===Math.floor(total*.22)||f===Math.floor(total*.58)){
        benchBlastNear(rat.x/TILE+Math.cos(rat.ang)*6,rat.y/TILE+Math.sin(rat.ang)*6);
      }
    }else if(name==='harbour_coast'){
      const pAir=Math.floor(total*.55);
      if(f===pAir){
        TIDE_FRAME.start();
        const [ax,az]=TIDE_SITE.axis(194,34);
        CITYGAME.goto(ax,az);
        aim(.59,.195);
      }else if(f<pAir){
        const speed=14.0/60.0;
        benchState.sDist+=speed;
        const sample=benchSamplePolyline(benchState.route,benchState.sDist);
        if(sample){
          rat.x=sample.x*TILE;rat.y=sample.z*TILE;rat.ang=sample.ang;
          C3.yaw=-sample.ang-Math.PI*.5+.48*Math.sin(f*.055);
          C3.pitch=.21+.05*Math.sin(f*.04);
        }
      }else{
        // Sweep across airport apron & runway.
        const [ax,az]=TIDE_SITE.axis(194+(f-pAir)*.9,34+Math.sin(f*.05)*4);
        rat.x=ax*TILE;rat.y=az*TILE;
        C3.yaw=.59+Math.PI*2*((f-pAir)/Math.max(1,total-pAir));
        C3.pitch=.195;
      }
    }
  }
  function bench(action, a, b, c){
    if(action==='init'){
      Tide.strictVerify=false;
      Tide.benchMode=true;
    }else if(action==='start'){
      benchStart(a);
    }else if(action==='step'){
      benchStep(a,b,c);
    }else if(action==='end'){
      PlayInput.clear();
      Tide.inspectionCamera=null;
    }
  }

  Tide.pavementFixture={roadPoint,inspectStreet,audit:()=>indicators.paving};
  function inspect(mode,v,b,c){
    if(mode==='bench')bench(v,b,c,arguments[4]);
    else if(mode==='demolition')demolition(v);
    else if(mode==='harbour')marinaView(v);
    else if(mode==='room')inspectRoom(v,b,c);
    else if(mode==='pavement')inspectStreet(v);
    else if(mode==='soles')measureStreet();
    else if(mode==='crossings')streetSweep();
    else if(mode==='market')inspectMarket(v);
    else if(mode==='patrol')patrol(v);
    else if(mode==='scene')scene(v);
    else if(mode==='lens')lens(v);
    else if(mode==='turn')C3.yaw=v;
    else if(mode==='weather'){VisualSettings.setHour(b);WX.set(v,{instant:true});}
    else if(mode==='view'){C3.yaw=v;C3.pitch=b;C3.snap();}
    else if(mode==='quay'){CITYGAME.goto(...TIDE_SITE.quay(v,b));C3.yaw=c||0;C3.snap();}
    else if(mode==='street'){CITYGAME.goto(v,b);C3.yaw=c||0;C3.snap();}
    else if(mode==='ball'){CITYGAME.goto(22.8,15.15);aim(-Math.PI/2);}
    else if(mode==='forecourt')TIDE_FRAME.start();
    else if(mode==='enter')indicators.entry=CITYGAME.enterBuilding(v,b||0);
    else if(mode==='smash')TideDynamics.emit('glass',{x:22.5,y:.93,z:15.42,base:0,dx:.3,dz:.9},22,1);
    else if(mode==='safe'){rat.inv=999;G.evtNext=999;PlayInput.clear();VisualSettings.configure({level:2,dynamic:false,cycle:0,scale:1});VisualSettings.setHour(10);}
    else if(mode==='uiLedger'){
      for(const key of ['poops','carSlips','carCrashes','catSlips','wallsBroken','npcSlips','npcStartles'])PURSUIT.record(key);
      if(v==='large')for(let i=0;i<16;i++)PURSUIT.record('carCrashes');
      rat.stamina=CFG.staminaMax*.88;
      rat.gut=CFG.gutMax*.63;
    }
    else if(mode==='close')gameOver(v||'cat');
    else if(mode==='rail')indicators[v]=Tide.railExercise(v);
    else if(mode==='airport')place(v,b,c);
    else if(mode==='service')use(v,b);
    else if(mode==='walk')walk(v,b);
    else if(mode==='travel')travel(v,b);
    else if(mode==='stair')stairs();
    else if(mode==='audit')visualAudit();
    else if(mode==='curb'){
      TIDE_FRAME.start();place(-.86,20.5,0);
      if(v)rat.deck=CITYDECK.curb(rat.x/TILE,rat.y/TILE);
      aim(0);
    }else if(mode==='kick'){
      const o=TideDynamics.target();
      if(o?.ref)TideDynamics.kick(o.ref);
      held=o?.ref;indicators.kick=held?[held.x,held.y,held.z]:null;
    }else if(mode==='damage'){
      const p=CITYGAME.current()?.plan;
      const target=p?.objs.find(o=>o.terminal==='planter'&&!o.broken);
      if(!target){indicators.damage={ok:false};return;}
      const score=G.pursuit.loss;
      const next=CITYDAMAGE.damage(target,1,false,true);
      const before=target.hp;
      CITYDAMAGE.damage(target,20,false,true);
      const copy=CITYDAMAGE.roomPlan(FloorPlans.generate(CITY3D.getBuilding(t.id),p.level));
      indicators.damage={ok:!next&&before>0&&target.broken&&G.pursuit.loss>score&&
        !!copy.objs.find(o=>o.wreckKey===target.wreckKey&&o.broken),lost:target.wreckKey,points:G.pursuit.loss-score};
    }else if(mode==='terminalDamage'){
      const [x,z]=TIDE_SITE.world(39.5,.015);
      const panel=CITYPARTS.query(x,.5,z,.15,1).find(o=>o.family==='curtain'&&o.tx===t.x0+39);
      const old=G.pursuit.loss;
      if(panel)CITYDAMAGE.damage(panel,9,false,true);
      const [a,b]=TIDE_SITE.world(TIDE_T1.gates[1].x,50.45);
      const support=CITYPARTS.query(a,.25,b,.085,1).find(o=>o.type==='jetbridge');
      if(support)CITYDAMAGE.damage(support,11,false,true);
      const [tx,tz]=TIDE_SITE.world(t.w+.646,t.stationV-1.884);
      const reader=CITYPARTS.query(tx,t.storey,tz,.08,.97,'metro').find(o=>o.type==='doorKiosk');
      const before=BAYRAIL.terminalOpen(t.stationV);
      if(reader)CITYDAMAGE.damage(reader,19,false,true);
      indicators.structure={reader:!!reader?.broken,stop:before&&!BAYRAIL.terminalOpen(t.stationV),panel:!!panel?.broken,opening:TIDE_AIRPORT.aperture(39.5,.14,0),
        door:CITYBREACH.open(t.id,0,t.x0+39,t.y0),closed:!TIDE_STRUCTURE.available('02'),
        other:TIDE_STRUCTURE.available('01'),loss:G.pursuit.loss-old};
    }else if(mode==='frontage'){
      const building=CITY3D.getBuilding('bld-downtown-001');
      const {x0,y0}=building;
      const k=shake=>CITYBREACH.hit(building,x0,y0+3,shake,false,true,0);
      k(100);
      indicators.breach=CITYBREACH.open(building.id,0,x0,y0+3);
    }
  }
  Tide.inspect=(mode,v,b,c,d)=>{
    try{inspect(mode,v,b,c,d);}
    catch(e){indicators.error=mode+' '+e+' '+e.stack;console.error(indicators.error);}
  };
  Tide.readback=()=>{
    const playing=G3.started&&G.pursuit;
    if(!playing)return {location};
    const demolition=indicators.demolition;
    if(demolition && !demolition.propagated){
      demolition.propagated=G.fires.some(f=>f.fromRat&&f.generation>0&&
        f.x/TILE>=6&&f.x/TILE<=8&&f.y/TILE>=9&&f.y/TILE<=10);
    }
    if(Tide.benchMode){
      Tide.prof.n++;
      return {location,times:Tide.envTimings,benchDist:+benchState.dist.toFixed(1),
        prof:Tide.prof.report(),triangles:R3.renderer.info.render.triangles,triSample:Tide.lastTriSample||{},
        building:CITYGAME.current()?.building?.id??'',level:CITYGAME.current()?.level??-1,
        physics:TideDynamics.stats(),damage:CITYDAMAGE.stats(),
        fires:G.fires.length,blasts:G.blasts.length};
    }
    const a=TIDE_AIRPORT.state();
    const ground=CONTACT3.footing(rat.x/TILE,rat.y/TILE,G.floor);
    const where=G.inBuilding?.id===t.id;
    if(observedCounter&&Tide.inspectionCamera&&!G.inBuilding){
      const {owner,meshes}=observedCounter;
      const a=owner.box,cam=Tide.inspectionCamera;
      const target=new THREE.Box3(new THREE.Vector3(a.x0,a.y0,a.z0),new THREE.Vector3(a.x1,a.y1,a.z1));
      const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      indicators.counter.inFrame=frustum.intersectsBox(target);
      indicators.counter.visible=meshes.filter(m=>{
        for(let o=m;o;o=o.parent)if(!o.visible)return false;
        return m.material.visible&&m.geometry.attributes.position.count>0;
      }).length;
    }
    return {location,building:CITYGAME.current()?.building?.id??'',level:CITYGAME.current()?.level??-1,
      graphics:{fx:Graphics.fx,weather:WX3.stats().quality,fur:Tide.fur,range:Graphics.shadowRange,
        dynamic:VisualSettings.config.dynamic,finishes:Tide.frameFinishes},
      indicators,marinaInside:WX3.stats().indoor,climateInside:!!G.weather?.indoor,
      hallRain:indicators.harbourView?.id==='harbour_rain'?marinaRain():null,
      harbourCrowd:TIDE_MARINA_VISITORS.stats(),watching:TIDE_MARINA_GLASSHOUSE.watching(),
      times:Tide.envTimings,current:CityTime.hour,door:CITYGAME.doorState(),
      hero:rat.hero,gut:rat.gut,poops:G.poops.length,evt:G.evt?.id,
      dash:rat.dashT,levelP:playing.level,loss:playing.loss,weather:G.weather.type,
      cats:G.cats?.length,units:playing.units?.length,ledger:playing.ledger,
      patrol:playing.units.filter(u=>u.duty).map(u=>u.role),
      staff:G.npcs.filter(n=>n.airportStaff&&!n.dead).length,
      intercept:G.npcs.filter(n=>n.airportStaff&&n.intercept).length,
      physics:TideDynamics.stats(),interact:Tide.focus?.label,
      thrown:held?[held.x,held.y,held.z]:null,flight:where?CITYGAME.current().plan.flight?.rise:null,
      worldY:CITYGAME.floorBaseY()+ground,lift:CITYGAME.liftState(),deck:rat.deck?.h?.id??'',
      doorways:[0,1,2].map(i=>TIDE_AIRPORT.opening(i)),spawn:TIDE_FRAME.spawn(),damage:CITYDAMAGE.stats(),
      pass:{walkGate:a.walkGate,last:a.last,bag:a.checkedBag,boarded:a.inCabin,
        seat:a.seat,cabin:a.inCabin,visits:a.flyers,claimed:[...a.claimed]},field:TIDE_AIRFIELD.state(),
      trains:CITY3D.railways.filter(l=>BAYTRACK.fault(l)).map(l=>l.id)};
  };
})();
