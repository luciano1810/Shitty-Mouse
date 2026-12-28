// Only loaded in a disposable editor copy. Location changes are confined
// to this fixture. Boarding, mischief, gate crossing and settlement use
// the regular input queue and the native game loop.
(()=>{
  const checks=[],faults=[],samples={};
  const {ports,plant,yard,offshore,moveZ}=TIDE_SITE;
  const m=TIDE_FERRY;
  const close=(x,z,t=.07)=>Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<t;
  const check=(ok,name,extra='')=>{
    if(ok)checks.push(name);else faults.push(name+' '+JSON.stringify(extra).slice(0,380));
  };
  const frame=(eye,to,fov=51)=>{
    if(!eye){Tide.inspectionCamera=null;return;}
    const cam=R3.camera.clone();
    cam.position.set(...eye);cam.lookAt(...to);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;
  };
  const move=(x,z)=>{
    frame();CITYGAME.goto(x-.5,z-.5);rat.inv=500;rat.path=[];
    rat.hidden=rat.dashT=0;G.evt=null;G.evtNext=9999;G.evtT=0;
    check(close(x,z),'walkable point '+[x,z],[rat.x/TILE,rat.y/TILE]);
  };
  const ground=Tide.checkGround({move,frame,check,samples});
  Tide.jetwayGround=ground;
  function paths(){
    check(CITY3D.landforms.length===4,'city plus three islands');
    // Sample the entire footprint, not just the route's centre.
    const contacts=[];
    for(let j=0;j<=3600;j++){
      const b=m.sample(24+j*.01),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
      for(const a of [-13.15,-12.24,-9.8,0,9.8,12.24,13.15])for(const d of [-3.88,0,3.88]){
        const x=b.x+a*c+d*s,z=b.z-a*s+d*c;
        if((CITY3D.landAt(x,z)||x<0||z<0||x>=CITY3D.COLS||z>=CITY3D.ROWS)&&contacts.length<12)contacts.push([j,x,z]);
      }
    }
    check(!contacts.length,'75,621 hull samples clear of land',contacts);
    samples.hull={probes:75621,contacts:contacts.length};
    let sym=0;
    for(let j=0;j<=720;j++){
      const a=m.sample(24+j/20),b=m.sample(120-j/20);
      sym=Math.max(sym,Math.hypot(a.x-b.x,a.z-b.z));
    }
    check(sym<.00001,'return retraces seaward route',sym);
    check(m.sample(0).berth===0&&m.sample(24).berth===-1&&m.sample(60).berth===1&&m.sample(84).berth===-1&&m.sample(120).berth===0,'empty boat on fixed 120s headway');
    for(const [x,z] of [...plant.rooms,...plant.towers,...plant.domes,plant.gate])
      check(CITY3D.landAt(x,z)===CITY3D.landforms[1],'plant on Baifan '+x+' '+z);
    const shore=CITY3D.landforms[3],map=TIDE_ISLES.map();
    check(shore.name===''&&!map.houses&&!map.bells&&!map.catPaths,'no name, village or roads on chart');
    check(!/猫|CAT/i.test(ports[1].name),'no spoilers on board');
    check(!('schedule' in m||'queue' in m.status()||'use' in m||'steer' in m),'no boarding command or timetable API');
    const edge=Math.max(...CITY3D.landforms[1].points.filter(q=>q[1]<200).map(q=>q[0]));
    samples.channel=Math.round(Math.min(...shore.points.map(q=>q[0]))-edge);
    check(samples.channel>200&&offshore.z<90,'remote north-east island',samples.channel);
    check(!CITY3D.roads.some(r=>r.points.some(p=>TIDE_SITE.sanctuary(p.x,p.z??p.y))),'no roads on grass');
    samples.hill=+CITY3D.walkHeightAt(offshore.x-4,offshore.z-2).toFixed(2);
    check(samples.hill>12&&samples.hill<22&&CITY3D.walkHeightAt(offshore.x,offshore.arrival)<.1,'ground follows hill and flat landing',samples.hill);
    for(let j=-42;j<=42;j+=6){
      const z=offshore.z+j,x=offshore.x;
      check(CITY3D.landAt(x,z)===shore && Math.abs(TIDE_SITE.hillY(x,z)-CITY3D.walkHeightAt(x,z))<.001,'height sample '+j);
    }
    const open=(x,z)=>!isBlockedAt((x+.5)*TILE,(z+.5)*TILE,10)&&!CITY3D.isSea(x,z);
    function connectivity(label,targets,margin){
      const xs=targets.map(q=>Math.floor(q[0])),zs=targets.map(q=>Math.floor(q[1]));
      const x0=Math.min(...xs)-margin,x1=Math.max(...xs)+margin,z0=Math.min(...zs)-margin,z1=Math.max(...zs)+margin;
      const todo=[[xs[0],zs[0]]],walk=new Set(),seen=new Set();
      while(todo.length){
        const [x,z]=todo.pop(),key=x+z*8192;
        if(seen.has(key)||x<x0||x>x1||z<z0||z>z1)continue;
        seen.add(key);if(!open(x,z))continue;
        walk.add(key);todo.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
      }
      for(let i=0;i<targets.length;i++){
        const dx=xs[i],dz=zs[i];
        check(walk.has(dx+8192*dz),label+' connection '+i,[dx,dz,walk.size,open(dx,dz),tileFloorKind(dx,dz)]);
      }
    }
    const city=CITY3D;
    samples.coast={quays:CR3.stats().quayEnds,piers:CWATER.piers.length,walks:0,docks:0};
    check(samples.coast.quays===8&&samples.coast.piers===4,'finished quay streets and physical jetties',samples.coast);
    for(const trail of city.shoreRoutes){
      const points=trail.points.map(q=>[q.x,q.z]);
      if(trail.name==='鹭湾渔埠')points.push([points.at(-1)[0],points.at(-1)[1]+6]);
      connectivity(trail.name,points,5);
    }
    for(const f of city.fillers){
      if(f.kind!=='dock'&&f.kind!=='boardwalk')continue;
      let gap=Infinity;
      for(let z=f.y0;z<=f.y1;z++)for(let x=f.x0;x<=f.x1;x++)
        gap=Math.min(gap,city.shoreDistance[z*city.COLS+x]);
      check(gap<=(f.kind==='dock'?6:8),'wet frontage '+f.id,[f.kind,gap]);
      samples.coast[f.kind==='dock'?'docks':'walks']++;
    }
    check(samples.coast.docks>0&&samples.coast.walks>0,'quay aprons and boardwalks retained',samples.coast);
    for(const r of city.waterRects){
      let shore=false;
      for(let z=r.y0;z<=r.y1&&!shore;z++)for(let x=r.x0;x<=r.x1;x++){
        if(city._ground[z][x]!=='w2')continue;
        if(city.landAt(x-1,z)||city.landAt(x+1,z)||city.landAt(x,z-1)||city.landAt(x,z+1)){shore=true;break;}
      }
      check(shore,'harbour basin touches shore',r);
    }
    connectivity('plant',[...plant.rooms,...plant.valves.map(v=>[v[0]-1.5,v[1]]),plant.gate,plant.approach],12);
    connectivity('sand',[m.place(1),[offshore.x,offshore.arrival],[offshore.x,offshore.z]],15);
    connectivity('west yard',[[yard.pedestrian.x,yard.pedestrian.z],...yard.approach],12);
    const stop=CITY3D.stations.find(h=>h.id==='marina');
    if(stop)connectivity('passenger interchange',[[stop.entrance.x+.5,stop.entrance.y+.5],m.place(0)],28);
    else check(false,'marina stop');
    check(!CITY3D.allBuildings.some(b=>TIDE_SITE.sanctuary(b.x0,b.y0)),'no residential buildings on cat island');
    check(CITY3D.isSea(107,530+moveZ),'old south pier removed');
    check(CITY3D.landAt(yard.gate.x,yard.gate.z)===CITY3D.landforms[0],'west approach is mainland');
    samples.buildings=CITY3D.allBuildings.length;
    samples.map=[CITY3D.COLS,CITY3D.ROWS];samples.stations=CITY3D.stations.length;
  }
  function yardVisit(){
    const {root,vehicles,mast}=SITE3.state();
    check(root&&vehicles?.length>=6&&mast,'crane and complete fleet',[vehicles?.length]);
    if(!root)return;
    for(const o of vehicles){
      const a=new THREE.Vector3();o.group?.getWorldPosition(a);
      check(yard.contains(o.x0,o.z0)&&Math.abs((o.chassis.x0+o.chassis.x1)/2-o.x0)<.01,'rotated chassis '+o.type,[o.x0,o.z0]);
    }
    for(const [x,z] of [[107,394],[98,407.8],[96.8,422.9]]){
      const [u,v]=yard.local(...yard.world(x,z));
      check(Math.hypot(x-u,z-v)<1e-5,'round trip '+x);
    }
    const fixtures=DistrictPlay.props().filter(p=>['portaPotty','siteMegaphone','wetConcrete','towerCraneCtrl'].includes(p.kind));
    check(fixtures.length===4,'four yard fixtures');
    for(const p of fixtures){
      const x=p.x/TILE,z=p.y/TILE;
      const shape=new THREE.Box3().setFromObject(p.mesh,true);
      const h=SITE3.ground(p.x,p.y);
      check(h!=null&&Math.abs(shape.min.y-h)<.005,p.kind+' on finished yard surface',[shape.min.y,h]);
      const [u0,v0]=yard.local(shape.min.x,shape.min.z),[u1,v1]=yard.local(shape.max.x,shape.max.z);
      check(u1<111||u0>112.84||v1>403.9||v0<395,p.kind+' clear of pedestrian stripe',[x,z]);
      const adjacent=CITYPARTS.query(x,h+.06,z,Math.hypot(shape.max.x-x,shape.max.z-z),shape.max.y-h).filter(a=>a.family==='site'&&!a.broken&&
        a.box.x1>shape.min.x&&a.box.x0<shape.max.x&&a.box.z1>shape.min.z&&a.box.z0<shape.max.z);
      check(!adjacent.length,p.kind+' clear of machinery, stock and columns',adjacent.map(o=>o.type));
    }
    const {well,grade,stairY}=yardLayout(yard);
    const h0=stairY(...yard.world(96.8,422.9),grade);
    check(Math.abs(h0-grade-(well.x1-96.8)*yard.storey/(2*(well.x1-well.mid)))<1e-5,
      'rotated landing surface',h0);
    move(yard.pedestrian.x,yard.pedestrian.z);
    const h=yard.gate.z;
    frame([-39,25,h+34],[-80,7.7,h],52);
  }
  function loader(){
    const o=SITE3.state().vehicles.find(o=>o.type==='wheelLoader');
    if(!o)return;
    const b=o.chassis;
    // 从驾驶室侧面操作。车头一侧有随动铲斗，不能用底盘前端当作可站位置。
    move(o.x0,b.z1+.66);
    check(SITE3.operate(o),'operate the rotated loader',[b,o.z0]);
    const cause=Evidence.of(o);
    SITE3.visible({x:o.x0+500,y:1,z:o.z0});
    for(let i=0;i<213;i++)SITE3.advance(1/60);
    check(SITE3.state().root.visible&&!o.run,'distant yard remains visible while loader completes');
    const works=CITYGAME.groups().works.children.filter(g=>g._cullSphere&&g.name.startsWith('cw3:'));
    check(works.length&&works.every(g=>g.visible&&g.children.every(m=>m.visible&&!m._minPixels)),
      'industrial plots and parked vehicles retained for camera culling',works.length);
    check(cause?.count>=2&&Casebook.snapshot().challenges.find(q=>q[0]==='site')[3],'South Wharf challenge still works',cause?.count);
  }
  function dock(i){
    const p=ports[i];move(...m.place(i));rat.ang=Math.PI/2;C3.yaw=Math.PI;C3.pitch=.32;C3.snap();
    frame([p.x+21,10.2,p.z+32],[p.x,2.28,p.z+4.7],43);
  }
  function passengerShip(){
    const ship=R3.scene.getObjectByName('F · 潮声号'),plan=TIDE_VESSEL.people;
    const guests=ship?.children.filter(n=>n.name.startsWith('潮声号 · 旅客 '))||[];
    const crew=ship?.getObjectByName('潮声号 · 值班船员');
    samples.vessel={guests:guests.length,seated:plan.filter(p=>p.sit).length,crew:!!crew};
    check(ship?.visible&&guests.length===18&&guests.every(n=>n.visible&&n.children.length>0)&&crew?.visible,'passenger and crew models',samples.vessel);
    check(plan.filter(p=>p.sit).length===14&&plan.some(p=>p.level),'both decks populated');
  }
  function onboardView(name){
    const b=m.boat(),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    const point=([u,y,v])=>[b.x+c*u+s*v,b.y+y,b.z-s*u+c*v];
    const views={
      wake:[[-37,12.8,20.5],[-7,1.1,0],49],
      waterline:[[-27,2.6,-9],[-4,1.5,.7],52],
      reverse:[[36,13,-20],[6,1.4,0],52],
      side:[[18.7,6.8,-24],[0,2.41,-.3],44],
      salon:[[.79,2.32,.11],[5,2.02,-.087],69],
      roof:[[7.45,5.32,-.66],[-2.5,4.95,.13],58]
    };
    const [a,z,f]=views[name];frame(point(a),point(z),f);
  }
  function harbor(){
    const p=ports[1];
    frame([p.x+47,58,p.z+55],[p.x,4,offshore.z+9],54);
  }
  function census(){
    const residents=G.cats.filter(c=>TIDE_SITE.sanctuary(c.x/TILE,c.y/TILE)&&!c.dead);
    const other=G.npcs.concat(G.owners,G.pursuit.units).filter(n=>TIDE_SITE.sanctuary(n.x/TILE,n.y/TILE));
    const n=residents.filter(c=>Math.hypot(c.x-rat.x,c.y-rat.y)<32*TILE).length;
    check(!other.length,'no human or patrol on Cat Island',other.map(o=>[o.role||o.kind,o.kindName,o.anchorId,o.eventTemp,o.x/TILE,o.y/TILE]));
    check(n>=30,'dense feline population',[n,residents.length,G.cats.length]);
    check(TIDE_SWARM.active()&&!m.riding()&&rat.y/TILE<offshore.land&&Math.abs(rat.x/TILE-offshore.x)<3.5,'player disembarked on sand');
    check(!TIDE_ISLES.hud(),'no return/control prompt during ambush');
    check(new Set(residents.map(c=>c.area)).size===residents.length,'unique resident homes');
    check(residents.every(c=>!CITY3D.isSea(c.x/TILE,c.y/TILE)),'cats stay ashore');
    samples.cats=Math.max(samples.cats||0,n);samples.nonCats=other.length;
  }
  function encircled(){
    const pack=G.cats.filter(c=>!c.dead&&c.hunt&&Math.hypot(c.x-rat.x,c.y-rat.y)<4.55*TILE);
    const side=new Set(pack.map(c=>Math.floor(4+4*Math.atan2(c.y-rat.y,c.x-rat.x)/Math.PI)));
    samples.pack=pack.length;
    check(pack.length>=18&&side.size>=7,'attack from all directions',[pack.length,side.size]);
    check(pack.every(c=>Math.abs(c.deckY-TIDE_SITE.hillY(c.x/TILE,c.y/TILE))<.01),'paws on terrain before pounce');
  }
  function contacts(){
    const hits=G.cats.filter(c=>c.hunt&&Math.hypot(c.x-rat.x,c.y-rat.y)<.7*TILE).length;
    check(hits>=3,'several cats made contact before game over',hits);samples.contacts=hits;
  }
  function enter(i){
    const [x,z]=plant.rooms[i];
    move(x,z);
    check(!TIDE_ISLES.hud(),'no quest station or custom prompt at '+i);
    if(!i)frame([x+1.65,1.65,z+3.2],[x-2.1,.92,z-1.22],68);
    if(i===1)frame([x-.05,1.92,z+6.4],[x,.94,z-2],76);
  }
  function valve(i){
    const [x,z]=plant.valves[i];
    move(x-1.35,z);
    rat.ang=0;C3.controllerCenter(0);C3.snap();
  }
  function rotor(i){
    const [x,z]=plant.rotors[i];
    move(x+(i?-1.9:1.9),z-.2);
    rat.ang=i?0:Math.PI;C3.controllerCenter(rat.ang);C3.snap();
  }
  function panelSpot(){
    const [x,z]=plant.console;
    move(x+.25,z+1.15);
    rat.ang=-Math.PI*.5;C3.controllerCenter(rat.ang);C3.snap();
  }
  function factory(){
    const x=plant.gate[0];move(x,149);
    frame([x+44,37,192],[x+7,13,112],48);
  }
  function approach(){
    const x=plant.gate[0];move(x,148);
    frame([x-4.7,1.85,154],[x+2,6,137],66);
  }
  function depart(){
    const [x,z]=plant.gate;
    move(x,z+.53);rat.ang=Math.PI*.5;
    C3.controllerCenter(rat.ang);C3.snap();
  }
  function west(stage){
    const v=TIDE_DISTRICT.show(),wave=TIDE_DISTRICT.fx();
    const rows=CITY3D.allBuildings.filter(b=>b.x1<plant.gate[0]-20&&b.x0>plant.gate[0]-134&&b.y0>43&&b.y1<175);
    const down=rows.filter(b=>CITYBREACH.ruined(b.id));
    check(v?.opening&&rows.length>=3,'neighbouring western homes in the opening shot',rows.length);
    if(stage==='before'){
      samples.west=rows.length;
      check(!down.length&&!wave.hits.length&&!TIDE_DISTRICT.gone(),'intact roofs in opening shot');
      check(G.lives===1&&!TIDE_DISTRICT.fatal(),'alive before the front arrives');
    }else if(stage==='during'){
      const hits=wave.hits.filter(h=>rows.some(b=>h[0]>=b.x0&&h[0]<=b.x1+1&&h[1]>=b.y0&&h[1]<=b.y1+1));
      samples.westHits=hits.length;
      check(hits.length>0&&wave.front>0,'wave reaches western facades',wave.front);
      check(wave.hits.some(h=>h[3]>=24),'primary cloud and neighbourhood explosions overlap');
      check(G.lives===0&&TIDE_DISTRICT.fatal()&&!G.over,'front is fatal even with immunity, accounting continues');
      samples.survived=G.livedTime;
    }else{
      samples.westDown=down.length;
      check(TIDE_DISTRICT.gone()&&down.length===rows.length,'every western home fell before cut',[down.length,rows.length]);
      check(rows.every(b=>!CB3.buildingAt(b.id)?.group?.visible),'actual western shells hidden');
      check(rows.every(b=>!CBAY.shellFor(b.id)||CBAY.shellFor(b.id).ruined),'instanced facades also removed');
      check(samples.survived===G.livedTime,'survival timer stopped at impact');
    }
  }
  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4(),eye=new THREE.Vector3(),lotMatrix=new THREE.Matrix4();
  function skyline(name){
    const cam=R3.camera,front=TIDE_DISTRICT.fx()?.front??0;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const sample={at:+(TIDE_DISTRICT.show()?.age||0).toFixed(2),inView:0,houses:0,standing:0,moving:0,ruined:0,
      absent:[],early:[],distant:0};
    for(const b of CITY3D.allBuildings){
      const x=(b.x0+b.x1+1)*.5,z=(b.y0+b.y1+1)*.5;
      if(b.airport||b.marina)continue;
      const d=Math.hypot(Math.max(0,Math.abs(x-plant.gate[0]-8)-b.w/2),Math.max(0,Math.abs(z-111)-b.d/2));
      const down=CITYBREACH.ruined(b.id);
      if(d>front+.02&&down)sample.early.push(b.id);
      if(!frustum.containsPoint(eye.set(x,b.height*.5,z)))continue;
      sample.inView++;
      if(down){sample.ruined++;continue;}
      const row=CBAY.shellFor(b.id),part=row?.[0];
      const tower=CB3.buildingAt(b.id);
      let visible=false;
      if(b.newBay){
        const {newBay}=CITYGAME.groups(),mall=newBay.userData.mall;
        // 远处只保留外壳，近处由地上主体接管。商铺或地下停车场仍在也不能代替楼体。
        if(newBay.visible)mall.traverseVisible(m=>{
          if(m.isMesh&&(m.userData.farLOD||m.parent.name==='新湾城 · 地上主体')&&m.geometry.drawRange.count)visible=true;
        });
        if(Math.abs(mall.matrix.elements[13])>.002)sample.moving++;
      }else if(part){
        sample.houses++;
        if(Math.hypot(x-rat.x/TILE,z-rat.y/TILE)>194)sample.distant++;
        part.mesh.getMatrixAt(part.index,lotMatrix);
        visible=part.mesh.visible&&part.mesh.parent.visible&&Math.abs(lotMatrix.determinant())>.00001;
        if(Math.abs(lotMatrix.elements[13]-part.m[13])>.002)sample.moving++;
      }else if(tower?.lod===2){
        const {mesh}=tower.farBatch;
        mesh.getMatrixAt(tower.bodySlot,lotMatrix);
        visible=mesh.visible&&mesh.parent.visible&&Math.abs(lotMatrix.determinant())>.00001;
      }else if(tower){
        visible=tower.group.visible&&tower.chunk.visible&&tower.lod<=1;
        if(Math.abs(tower.group.matrix.elements[13])>.002)sample.moving++;
      }
      if(visible)sample.standing++;
      else sample.absent.push(b.id);
    }
    (samples.streets??={})[name]=sample;
    check(!sample.absent.length&&sample.standing===sample.inView-sample.ruined,name+' all visible lot centres have live geometry',sample);
    check(!sample.early.length,name+' no premature collapse',sample.early);
    if(name.endsWith('intact'))check(sample.distant>=12&&sample.standing>=25,name+' dense view beyond the player radius',sample);
    if(name.endsWith('sweep'))check(sample.moving>=2&&sample.standing>4&&sample.ruined>1,name+' falling and intact houses together',sample);
  }
  function wave(){
      const a=TIDE_DISTRICT.status(),b=Casebook.snapshot(),plant=b.challenges.find(q=>q[0]==='plant');
      check(TIDE_DISTRICT.done()&&a.total===a.count&&a.count===CITY3D.allBuildings.length,'actual full collapse',a);
      check(a.legacy&&CITY3D.allBuildings.every(b=>CITYBREACH.ruined(b.id))&&SITE3.state().collapsed,'ruins in city and worksite');
      check(plant[3]&&plant[4]&&b.history.districts.includes('plant'),'stamp recorded in this run and history',plant);
      const before=b.history.stamps;
      Casebook.event('cityWave');check(before===Casebook.snapshot().history.stamps,'no duplicate stamp');
      const p=G.pursuit,rec=Evidence.report();
      check(G.over&&G.lives===0&&G.deathBy==='nuclear'&&Tide.conclusion.entry.k==='nuclear','separate nuclear claim');
      check(Tide.conclusion.entry.t===Math.round(samples.survived)&&Tide.conclusion.entry.s===p.loss,'no survival credit for the rest of the sequence');
      check(loadClaims().filter(entry=>entry.k==='nuclear').length===1,'one nuclear entry in history');
      check(p.loss===rec.accounted&&p.loss===Object.values(p.ledger).reduce((a,b)=>a+b.amount,0),'claims and casebook reconcile',[p.loss,rec.accounted]);
      check(rec.chains.some(q=>q.kind==='cityWave'&&q.count>=a.count),'one citywide incident',rec.best?.count);
      samples.ruins=a.count;samples.zones=a.completed;samples.ledger=p.loss;
  }
  function reset(){
    const b=Casebook.snapshot(),q=b.challenges.find(row=>row[0]==='plant');
    check(!q[3]&&q[4]&&TIDE_DISTRICT.status().phase==='ready','restart preserves history only',q);
    check(!CITY3D.allBuildings.some(b=>CITYBREACH.ruined(b.id))&&!SITE3.state().collapsed,'buildings restored');
    check(G.lives===1&&!TIDE_DISTRICT.fatal()&&!TIDE_DISTRICT.fx()&&!G.over,'living player and no residual wave on restart');
    check(!m.riding()&&m.status().berth===0,'ferry reset');
  }
  // Inspect the real render camera independently of the arm controller.
  // Measure in the moving deck frame so a turn at speed can't hide contact.
  let sailing=null,lens=null;
  function startLens(){
    lens={frames:0,standing:Infinity,seated:Infinity,crew:Infinity};
  }
  function measureLens(b){
    const eye=R3.camera.position,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    const x=eye.x-b.x,z=eye.z-b.z,u=x*c-z*s,v=x*s+z*c;
    function near(key,p){
      const h=eye.y-b.y-(p.level?m.deck.roof:m.deck.y);
      const dy=Math.max(-h,h-(p.sit?1.47:1.99),0);
      lens[key]=Math.min(lens[key],Math.hypot(u-p.u,v-p.v,dy));
    }
    for(const p of TIDE_VESSEL.people)near(p.sit?'seated':'standing',p);
    near('crew',TIDE_CAPSIZE.guard());
    lens.frames++;
  }
  function finishLens(key,n){
    check(lens?.frames>n&&lens.standing>.36&&lens.seated>.30&&lens.crew>.36,
      key+' camera clears seated and standing passengers and moving crew',lens);
    samples[key]=lens;lens=null;
  }
  function monitor(){
    startLens();
    sailing={prev:null,maxStep:0,maxSlip:0,maxTurn:0,ticks:0,metres:0,walk:0,aboard:0,blocked:0};
  }
  function measure(){
    const a=m.passenger(),b=m.boat();
    if(lens&&a&&!G3.paused){
      const accident=TIDE_CAPSIZE.accident();
      if(!accident)measureLens(b);
      else if(accident.t>1.7&&!accident.charged){
        // 镜头拉开以后，船体正上方的水线应始终留在画面中部。
        const p=eye.set(b.x,0,b.z).project(R3.camera);
        lens.waterline=Math.max(lens.waterline??0,Math.abs(p.x),Math.abs(p.y));
      }
    }
    if(sailing&&!G3.paused){
      const pos={x:rat.x/TILE,z:rat.y/TILE,a:a?{u:a.u,v:a.v}:null,heading:C3.yaw};
      const s=sailing,last=s.prev;
      if(last){
        const dist=Math.hypot(last.x-pos.x,last.z-pos.z);
        s.maxStep=Math.max(s.maxStep,dist);
        s.metres+=dist;
        const angle=pos.heading-last.heading;
        s.maxTurn=Math.max(s.maxTurn,Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle))));
        if(last.a&&a){
          const step=Math.hypot(last.a.u-a.u,last.a.v-a.v);
          s.walk+=step;s.maxSlip=Math.max(s.maxSlip,step);
        }
      }
      if(a){
        s.aboard++;
        if(b.berth<0&&Math.abs(a.v)<.5&&
           m.cameraFraction({x:pos.x,y:a.y+.20,z:pos.z},R3.camera.position)<.995)s.blocked++;
      }
      if(!s.surfaceError&&((a&&(a.v>m.deck.edge-.05||s.ticks%53===0))||(last?.a&&!a))){
        try{ground.transit(a,b);}
        catch(e){s.surfaceError=e.message;check(false,'read moving surface',[e.message,e.stack]);}
      }
      s.ticks++;s.prev=pos;
    }
    return {u:a?.u??0,v:a?.v??b.z-rat.y/TILE,h:a?.y,upper:!!a?.upper,move:TIDE_CAPSIZE.underway(b),away:TIDE_CAPSIZE.away(),
      held:m.clock(G.t)-G.t,elapsed:b.elapsed,open:m.status().gangway,
      guard:TIDE_CAPSIZE.guard().phase,helm:TIDE_CAPSIZE.atHelm(a),dead:TIDE_CAPSIZE.fatal(),
      sunk:TIDE_CAPSIZE.complete(),swarm:TIDE_SWARM.active(),riding:!!a};
  }
  function landed(){
    const s=sailing;sailing=null;
    finishLens('voyageLens',1100);
    check(s.aboard>1100&&s.ticks>s.aboard&&s.metres>1200,'unbroken scheduled crossing',s);
    check(!s.blocked,'raised boarding ramp never hides the passenger',s);
    check(s.maxStep<2.8&&s.maxSlip<.24&&s.maxTurn<.31&&s.walk>6.5,'no snap, camera cut or involuntary landing',s);
    ground.land();
    delete s.prev;samples.passage=s;
  }
  function wreck(){
    check(lens.waterline<.35,'shipwreck camera keeps the waterline in frame',lens);
    finishLens('aisleLens',200);
    const entry=Casebook.snapshot().challenges.find(q=>q[0]==='shipwreck');
    check(TIDE_CAPSIZE.complete()&&TIDE_CAPSIZE.fatal()&&G.over&&G.lives===0&&G.deathBy==='shipwreck','fatal submersion');
    check(entry[3]&&entry[4]&&loadClaims().filter(q=>q.k==='shipwreck').length===1,'one maritime claim',entry);
    const book=Evidence.report();
    // 本次事故越过 15 万门槛，附加餐费和船损属于同一事件的两笔明细。
    const {broken,satire}=G.pursuit.ledger,ship=broken.lines['潮声号客轮沉没'];
    const meal=satire.lines['保险公司加班餐费'],claims=book.chains.filter(c=>c.kind==='shipwreck');
    check(ship?.count===1&&ship.amount===280000,'ferry charged once',ship);
    check(meal?.count===1&&meal.amount===Satire.priceOf('meal')[0],'single meal surcharge',meal);
    check(book.accounted===G.pursuit.loss&&claims.length===1&&claims[0].count===2&&
      claims[0].total===ship.amount+meal.amount,'one maritime chain reconciles with ledger',book.best);
    samples.wreck=G.pursuit.loss;
  }
  // A fixed lens reveals swimming textures or seams at the grid boundary.
  // Also inspect the actual shader inputs after the frame was submitted.
  function bayView(name){
    VisualSettings.configure({level:2,dynamic:false,cycle:0,scale:1});
    WX.set(name==='rain'?'rain':'clear',{instant:true});
    VisualSettings.setHour(name==='sunset'?18.52:name==='night'?22:11.5);
    if(name==='far')frame([1224,100,745],[1290,0,665],61);
    else if(name==='close')frame([1260,1.62,705],[1285,1.23,680],63);
    else if(name==='bank')frame([1261,5.6,694],[1276,0,675],58);
    else frame([1250,17.85,719],[1290.5,6.9,661],56);
  }
  function oceanCheck(name){
    const {water,sea}=CWATER.materials;
    const grid=CWATER.group.getObjectByName('cwater:swell'),on=name!=='far';
    const lens=Tide.inspectionCamera.position;
    check(grid.visible===on && (!on||Math.hypot(grid.position.x-lens.x,grid.position.z-lens.z)<.001),'water grid follows lens',name);
    check(water.tideSurface.patch===(on?0:-1),'single surface ownership',name);
    check(water.map.image.data===CITY3D.seaDepth&&water.normalMap===sea.normalMap,'shared depth and ripple data',name);
    const params=[...(on?sea:water)._tideMats.values()][0].prev;
    check(params[11]===19&&params[32]&&params[33]&&Math.abs(params[22]-G.t)<.12,'bound wave fields and clock',name);
    const cruise=name==='sailing'||name==='return';
    check(cruise?params[23]>.7:params[23]===0,'wake strength at '+name,params[23]);
    if(cruise){
      const b=m.boat(),sign=b.from?-1:1;
      check(Math.hypot(params[24]-b.x,params[25]-b.z)<.2&&
        (params[26]*Math.cos(b.yaw)-params[27]*Math.sin(b.yaw))*sign>.999,'wake tracks vessel',name);
    }
    (samples.seaViews??=[]).push([name,grid.visible,+params[23].toFixed(2)]);
  }
  const ops={bayView,oceanCheck,skyline,monitor,landed,wreck,paths,yardVisit,loader,dock,harbor,census,encircled,contacts,enter,valve,rotor,panelSpot,factory,approach,depart,west,wave,reset,passengerShip,onboardView,
    footing:ground.place,clearance:ground.inspect,traverse:ground.sweep,startLens,
    manual:()=>frame(),time:n=>{G.t=n;UI3.reset();},quitRound:()=>gameOver('cat'),
    disembark:i=>check(!m.riding()&&close(...m.place(i),1.07),'disembark at '+ports[i].name,[rat.x/TILE,rat.y/TILE]),
    emptyShip:()=>{if(!m.riding())m.reset();else check(false,'reset only while ashore');},
    cruise:()=>{const b=m.boat();check(m.riding()&&close(b.x,b.z,.31),'aboard in the moving frame',[rat.x/TILE,rat.y/TILE,b]);},
    orbit:offset=>{C3.yaw+=offset;},
    nextRound:()=>check(!TIDE_SWARM.active()&&G.lives===1&&!G.over&&TIDE_DISTRICT.status().phase==='ready','normal play on next run')};
  Tide.inspect=(op,a)=>{
    try{ops[op](a);}
    catch(e){faults.push(op+': '+e.message+' '+String(e.stack).slice(0,440));}
  };
  Tide.readback=()=>({errors:faults.splice(0),count:checks.length,samples,sea:measure(),
    live:G3.started&&G.pursuit&&G.floor===0&&TIDE_ISLES.hud()?[TIDE_ISLES.hud().kind]:[],
    focus:G3.booted?Interactions.focus?.t?.label:null,
    drops:G3.started?G.total:0,y:G3.started?ActorModels.ratPose()?.y:0});
})();
