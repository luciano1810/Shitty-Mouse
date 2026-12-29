// Loaded only in the disposable project created by check_stations.py.
(()=>{
  let count=0,it,finished=false,shot='',status='';
  const errors=[];
  const check=(ok,label)=>{
    count++;
    if(!ok)errors.push(status+' / '+label);
  };
  const coords=(hub,a,b,y)=>{
    const p=CITY3D.entryPoint(hub,a,b);
    return [p.x,y,p.z];
  };
  function* view(id,eye,target,fov=54){
    const cam=new THREE.PerspectiveCamera(fov,1.6,.045,1400);
    cam.position.set(...eye);cam.lookAt(...target);cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;Tide.editorPreview=true;
    for(let i=0;i<5;i++)yield;
    yield id;
    Tide.inspectionCamera=null;Tide.editorPreview=false;
  }
  function walk(hub){
    const {session,access,cabins,frame}=Tide.stationTest;
    const cab=cabins.get(hub.id),{facing:f,stairSide:k}=hub;
    function start(b){
      session.active=session.previousView=null;
      const q=CITY3D.entryPoint(hub,3.22,b);
      rat.x=q.x*TILE;rat.y=q.z*TILE;rat.ang=Math.atan2(-f.z,-f.x);
      check(access.stepInside(hub,rat,true)&&session.active?.mode==='lobby','enter at b='+b);
    }
    function go(a,b){
      const s=session.active;
      if(!s)return;
      const dx=a-s.a,dz=b-s.b,n=Math.ceil(Math.hypot(dx,dz)/.052);
      rat.ang=Math.atan2(f.z*dx+k*f.x*dz,f.x*dx-k*f.z*dz);
      for(let i=0;i<n&&session.active;i++)access.entryMove(s,(f.x*dx-k*f.z*dz)/n,(f.z*dx+k*f.x*dz)/n);
      check(Math.hypot(a-s.a,b-s.b)<.017,'path to '+a+','+b+' reached '+s.a+','+s.b);
    }
    start(0);go(.25,0);
    check(session.active&&access.interior(session.active),'open elevator reached');
    go(2.74,0);
    start(2.22);
    const camera=new THREE.PerspectiveCamera(58,1.6,.045,1400);
    const sweep=()=>{
      const s=session.active;
      if(s?.mode!=='flight'){check(false,'entered a stair flight');return;}
      const [x,,z]=coords(hub,s.a,s.b,0);
      for(let i=0;i<16;i++){
        const yaw=i*Math.PI/8;
        const rig={yaw,walkFrame:()=>({range:3.9,height:i%2?4.1:1.07,aim:.25,ahead:.27})};
        frame(camera,.04,rig,()=>{});
        const q=camera.position,p=CITY3D.entryLocal(hub,q.x,q.z);
        const da=q.x-x,db=q.z-z;
        check(da*Math.sin(yaw)+db*Math.cos(yaw)>.0001&&Math.abs(da*Math.cos(yaw)-db*Math.sin(yaw))<.001,
          'camera free at '+i);
        check(Math.abs(p.a)<1.49&&p.b<8.135&&q.y<hub.accessLevels.at(-1).y+3.08,'camera inside enclosure '+i);
      }
    };
    for(const dir of [-1,1]){
      if(!cab.levels[cab.ground+dir])continue;
      const trip=d=>{
        go(d*.77,2.22);
        go(d*.77,4.77);sweep();
        go(d*.77,7.3);sweep();
        go(-d*.77,7.3);
        go(-d*.77,4.77);sweep();
        go(-d*.77,2.22);
      };
      let end=cab.ground;
      do{
        trip(dir);end+=dir;
        check(session.active?.level===end&&session.active.mode==='lobby','arrived at landing '+end);
      }while(!cab.levels[end].id);
      for(let i=end;i!==cab.ground;i-=dir)trip(-dir);
      check(session.active?.level===cab.ground,'back to street');
    }
    go(3.22,2.22);
    session.active=session.previousView=null;
    const dest=cab.levels.findIndex((t,i)=>i!==cab.ground&&t.id);
    check(cab.go(dest),'lift departure');
    for(let i=0;i<12;i++)cab.tick(.05,true);
    check(hub._frontSpace.blocked(1.392,0,.06,.37),'closed door blocks');
    for(let i=0;i<200&&cab.phase!=='open';i++)cab.tick(.05,true);
    check(cab.level===dest&&cab.phase==='open','lift arrives');
    cab.reset();
    check(!hub._frontSpace.blocked(1.392,0,.06,.37),'open door clears');
  }
  function damage(hub){
    const old=hub.id==='old',a=old?1.95:4.14,b=old?3.75:3.445;
    const p=CITY3D.entryPoint(hub,a,b);
    const owners=()=>CONTACT3.nearOwners(p.x,.22,p.z,.057,.4);
    const post=hub._entryBearings.find(o=>owners().has(o));
    const blocked=()=>hub._frontSpace.blocked(a,b,.06,.39);
    check(post&&blocked(),'physical bearing in both spaces');
    if(!post)return;
    const zero=o=>o.fragments.every(f=>f.attr.array.subarray(f.first,f.end).every(x=>!x));
    check(CITYPARTS.remove(post)&&post.broken&&zero(post)&&!owners().has(post)&&!blocked(),'destroyed bearing clears both spaces');

    const wall=hub._entryParts.find(o=>o.type==='stationWall'&&o.box&&o.box.y0<.16&&o.box.y1>2&&
      o.fragments.some(q=>q.end-q.first>60));
    check(!!wall,'breakable enclosure');
    if(wall)check(CITYPARTS.remove(wall)&&zero(wall),'wall removed');
    const map=hub._entryParts.find(o=>o.type==='stationSign'&&o.box?.y0<1.2);
    check(map?.fragments.length>1&&CITYPARTS.remove(map)&&zero(map),'map and frame share damage');
    // Station shells are fixed assets. They restore on a new game, unlike serviceable equipment.
    return ()=>{
      check(!post.broken&&!zero(post)&&owners().has(post)&&blocked(),'reset restores bearing');
      check(wall&&!wall.broken&&!zero(wall)&&map&&!map.broken&&!zero(map),'reset restores sign and enclosure');
    };
  }
  function arcade(st,env){
    const hands=env.stationHands||[];
    check(hands.length===4&&new Set(hands.map(h=>h.owner)).size===2,'both clock faces');
    if(!hands.length)return;
    for(const {mesh,pivot,axis,gear} of hands){
      const angle=2*Math.PI*env.stationMinute/(gear==='hour'?720:60);
      const up=new THREE.Vector3(0,1,0).transformDirection(mesh.matrix);
      check(Math.abs(up.y-Math.cos(angle))<.00001&&Math.abs(up.z+axis.x*Math.sin(angle))<.00001,
        gear+' reads city time from the street');
      check(pivot.clone().applyMatrix4(mesh.matrix).distanceTo(pivot)<.00001,gear+' fixed pivot');
    }
    const owner=hands[0].owner;
    const intact=h=>h.mesh.geometry.attributes.position.array.some(v=>v!==0);
    check(CITYPARTS.remove(owner)&&hands.every(h=>intact(h)===(h.owner!==owner)),'clock breaks with its own gable');
    const line=CITY3D.stationIndex.lineOf(st);
    const at=(u,v)=>{
      const p=line.at(st.s+u,v);
      return CONTACT3.nearOwners(p.x,.23,p.z,.036,.362);
    };
    const base=at(6,8.22),pier=st._parts.find(o=>o.type==='stationWall'&&base.has(o));
    check(pier&&!at(6.54,8.22).has(pier),'arcade has a solid pier and an open recess');
    if(pier)check(CITYPARTS.remove(pier)&&!at(6,8.22).has(pier),'broken pier clears the pavement');
    return ()=>{
      check(hands.every(intact),'clock hands restored');
      check(pier&&at(6,8.22).has(pier),'arcade pier restored');
    };
  }
  function wayfinding(env){
    const signs=[];
    const add=(title,p,dx,dz,w,h,offset)=>{
      const length=Math.hypot(dx,dz);
      dx/=length;dz/=length;
      signs.push({title,x:p.x+dx*offset,y:p.y,z:p.z+dz*offset,dx,dz,w,h});
    };
    for(const [title,sub,p,dx,dz,w,h] of Tide.stationPanels){
      add(typeof title==='function'?'artwork':title,p,dx,dz,w,h,.038);
      check(![title,sub].some(t=>/到达站厅|转弯继续|折返线|上行站厅|下行站厅/.test(typeof t==='string'?t:'')),
        'specific destination '+title);
    }
    const ids=new Set(),departures=new Set();
    let inlayCount=0;
    env.root.traverse(m=>{
      if(m.name?.startsWith('bay:stationInlay-')){
        ids.add(m.name.split(':')[1].slice('stationInlay-'.length));
        inlayCount+=m.count;
      }
      if(!/^station:.*:(departure|arrival):/.test(m.name))return;
      const {width,height}=m.geometry.parameters;
      add(m.name,m.position,Math.sin(m.rotation.y),Math.cos(m.rotation.y),width,height,0);
      if(m.name.includes(':departure:')){
        check(!departures.has(m.name),'single hall display '+m.name);
        departures.add(m.name);
        const st=CITY3D.stationIndex.levels.get(m.name.split(':')[1]);
        const gate=st.gates.find(g=>g.side===Number(m.name.split(':')[3]));
        const q=StationInterior.display(gate);
        const track=CITY3D.stationIndex.lineOf(st).at(st.s+q.u,q.d);
        check(Math.hypot(m.position.x-track.x+.049*track.dx,m.position.z-track.z+.049*track.dz)<.001,
          m.name+' fixed to the gate bracket');
        check(q.y-height*.5-.035>2.1&&Math.abs(q.d)+width*.5+.035<7,
          m.name+' head clearance and exit margin');
        if(gate.aisle)check(q.y+height*.5+.035<2.832,m.name+' below the bridge light');
        const cosine=-(track.dx*Math.sin(m.rotation.y)+track.dz*Math.cos(m.rotation.y));
        check(cosine>.999999,m.name+' aligned with the local bracket tangent');
      }
    });
    check(inlayCount===CITY3D.stationIndex.entries.length,'one landing detail per entrance');
    check(ids.size===17&&env.stationInlays.size===17,'17 installed interior finishes');
    for(const hub of CITY3D.stationIndex.entries){
      const t=StationInterior.theme(hub);
      check(ids.has(t.id)&&env.stationInlays.get(t.id).geometry.attributes.position.array.every(Number.isFinite),
        'wall relief for '+hub.id);
    }
    check(departures.size>=20&&signs.length>100,'live boards and wayfinding captured');
    // Intersect upright panel rectangles in world space, including slanted platforms.
    for(let i=0;i<signs.length;i++)for(let j=0;j<i;j++){
      const a=signs[i],b=signs[j],x=b.x-a.x,z=b.z-a.z;
      if(Math.abs(a.y-b.y)>(a.h+b.h)*.5-.02||Math.hypot(x,z)>(a.w+b.w)*.5+.1)continue;
      const det=a.dx*b.dz-a.dz*b.dx;
      const depthA=a.dx*x+a.dz*z,depthB=b.dx*x+b.dz*z;
      const hit=Math.abs(det)<.015?
        Math.abs(depthA)<.062&&Math.abs(a.dz*x-a.dx*z)<(a.w+b.w)*.5-.016:
        Math.abs(depthB/det)<a.w*.5-.01&&Math.abs(depthA/det)<b.w*.5-.01;
      check(!hit,a.title+' / '+b.title+' intersect at '+[a.x,a.y,a.z].map(v=>v.toFixed(2)));
    }
    console.log('站内导向检查',signs.length,'个牌面，',departures.size,'块站厅到站屏');
  }
  function* route(){
    const {hubs,platforms}=CITY3D.stationIndex;
    const {session}=Tide.stationTest;
    const meshes=[],restores=[];
    status='wayfinding';
    wayfinding(session.env);
    session.env.root.traverse(o=>{if(o.isMesh&&/^station:.*:(entry|platform):/.test(o.name))meshes.push(o);});
    check(Object.keys(StationDraft.themes).length===13,'13 distinct themes');
    for(const m of meshes){
      check(m.geometry.attributes.position.array.every(Number.isFinite)&&!m.material.transparent&&m.material.depthWrite,m.name);
    }
    for(const hub of hubs.values()){
      status=hub.id;
      const entry=meshes.filter(m=>m.name.startsWith('station:'+hub.id+':entry:'));
      const track=meshes.filter(m=>m.name.startsWith('station:'+hub.id+':platform:'));
      const standard=CITY3D.catalog.byId.get(hub.buildingId).production==='standard';
      if(!standard){check(!entry.length&&!track.length,'integrated station preserved');continue;}
      check(entry.length>=3&&hub._entryBearings.length===4,'live entrance and four bearings');
      const st=platforms(hub).find(t=>!t.underground);
      check(st?track.length>=3:!track.length,'correct platform type');
      if(!hub._frontSpace)continue;
      for(const m of [...entry,...track]){
        const parts=entry.includes(m)?[...hub._entryParts,hub._entryPanels]:[...st._parts,st._shellPanels];
        let total=0;
        for(const o of new Set(parts))for(const cut of o.fragments)if(cut.attr===m.geometry.attributes.position)total+=cut.end-cut.first;
        check(total===m.geometry.attributes.position.array.length,'every vertex bound to a damage owner '+m.name);
      }
      walk(hub);
      if(hub.id==='market'){
        const hour=CityTime.hour;
        CityTime.setHour(11.35);
        yield;
        check(session.env.stationMinute===681,'station clock follows a time change to 11:21');
        restores.push([hub,arcade(st,session.env)]);
        CityTime.setHour(hour);
      }
      restores.push([hub,damage(hub)]);
      yield;
    }
    CITYPARTS.reset();
    for(const [hub,restored] of restores){status=hub.id;restored?.();}
    if(Tide.stationTest.capture)yield* pictures(hubs,platforms);
    status='collapse';
    const h=hubs.get('old');
    for(const o of h._entryBearings)CITYPARTS.remove(o);
    check(h._entryRuined&&h._entryParts.every(o=>o.broken)&&h._entryPanels.broken,'four bearings trigger entry collapse');
    check(!h._frontSpace.blocked(1.95,3.75,.06,.39)&&!h._frontSpace.blocked(-1.53,4.53,.05,.55),'collapse leaves no wall or pier collider');
  }
  function* pictures(hubs,platforms){
    for(let i=0;i<54;i++)yield;
    for(const id of ['old','bay','cape','market','docks','sail-west','sail','tide','banyan','harbor','village','north','mirror']){
      status=id;
      const h=hubs.get(id),p=(...a)=>coords(h,...a);
      const st=platforms(h).find(t=>!t.underground);
      if(id==='old')yield* view(id,p(8.73,2.28,2.86),p(1.88,2.95,2.52),60);
      else if(id==='harbor'||id==='docks')yield* view(id,p(8.4,3.7,2.05),p(1.7,2.91,2.19),62);
      else yield* view(id,p(11.45,6.78,3.24),p(1.83,2.88,2.25),49);
      if(id==='market')yield* view('market-rail',p(16,20,20),p(-8,6,4.5),54);
      else if(st)yield* view(id+'-rail',p(37,18,st.hallHeight+10),p(-7,1,st.hallHeight-2),45);
      if(id==='village'){
        yield* view('village-clock',p(15,9,19.4),p(0,2.22,15.6),48);
        yield* view('village-quay',p(27,-15,22.8),p(-9,1,14.8),45);
        yield* view('village-steps',p(.77,3.51,.91),p(.77,7.62,2.87),68);
      }
      if(id==='old'){
        yield* view('old-street',p(7.69,6.55,1.15),p(2.99,1.72,2.12),65);
        yield* view('old-map',p(3.9,5.52,1.62),p(1.73,5.5,1.63),50);
        const l=h.accessLevels,n=l.findIndex(t=>t.id==='street'),mid=(l[n-1].y+l[n].y)/2;
        yield* view('old-stairs',p(-.77,7.61,mid+.59),p(-.77,3.08,.5),67);
      }
    }
  }
  Tide.inspect=()=>{
    rat.inv=60;
    try{
      it??=route();
      const r=it.next();shot=r.value||'';finished=r.done;
    }catch(e){errors.push(status+' / '+e.message+' '+String(e.stack).slice(0,800));finished=true;shot='';}
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished});
})();
