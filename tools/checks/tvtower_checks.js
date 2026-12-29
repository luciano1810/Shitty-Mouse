// Only appended to the disposable native project by check_tvtower.py.
(()=>{
  const id='bld-downtown-010',heights=[.13,5.4,11.4,137,141.5,146];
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
  // 原图是正投影，实机相机保留透视。按原图的朝向、瞄准点和目标面高度取景。
  function* elevation(name,y,yaw,pitch,span,d){
    const r=d*Math.cos(pitch);
    yield* view(name,[727+r*Math.sin(yaw),y+d*Math.sin(pitch),196+r*Math.cos(yaw)],
      [727,y,196],360/Math.PI*Math.atan(span/(2*d)));
  }
  const fixtures=level=>R3.scene.getObjectByName('cityact:indoor')?.children.find(
    g=>g.name.startsWith('cityact:indoor:'+id+'|'+level+'|')&&g.visible&&g.parent.visible);
  const model=n=>ActorModels.tracked.npcs.get(n)?.group;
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
    if(to===1||to===0){
      walk(1,0,22);
      for(let i=0;i<124;i++)CITYGAME.updateVertical(.05);
      const car=CITYGAME.liftState();
      check(rat.x/TILE>g.x+1&&car.canChoose&&car.open===1,'hold door at side of car',to,car,rat.x/TILE);
      walk(-1,0,22);
    }
    check(CITYGAME.enterFloor(to),'choose floor',to);
    const start=[rat.x,rat.y],origin=CITYGAME.floorBaseY(),dir=Math.sign(heights[to]-origin);
    C3.yaw=dir>0?Math.PI:0;C3.pitch=.16;C3.snap();
    let lastEye,shift=0,ready;
    let last=origin,maxShift=0,backslide=0;
    // Native rendering advances in 33 ms frames, isolated movement in 50 ms steps.
    for(let i=0;i<250&&G.inBuilding.riding;i++){
      if(to===1||to===3)yield;
      else CITYGAME.updateVertical(.05);
      C3.update(.05);
      if(CITYGAME.liftState()?.phase==='open'&&G.inBuilding.level===to&&CITYGAME.liftState().open===0&&!ready){
        yield;
        ready=fixtures(to);
        check(ready&&G.npcs.some(n=>model(n)?.visible),'landing ready behind closed car door',to);
      }
      if(CITYGAME.liftState()?.phase==='move'){
        const eye=C3.walkFrame();
        if(lastEye)shift=Math.max(shift,Math.abs(eye.height-lastEye.height),Math.abs(eye.range-lastEye.range));
        lastEye=eye;
      }
      const y=CITYGAME.floorBaseY();
      backslide=Math.max(backslide,(last-y)*dir);
      maxShift=Math.max(maxShift,Math.hypot(rat.x-start[0],rat.y-start[1])/TILE);
      last=y;
    }
    check(maxShift<.01&&backslide<.001,'continuous car and level transfer',to,maxShift,backslide);
    check(lastEye&&shift<.055,'steady chase camera in motion',to,shift);
    if(to===1||to===3)check(ready&&ready===fixtures(to),'same fixtures through door opening',to);
    check(at(to),'lift arrival',to,CITYGAME.floorBaseY(),CITYGAME.liftState());
    walk(0,1,Math.round((g.front+1.35-rat.y/TILE)/.05));
    check(rat.y/TILE>g.front+1.1&&!CITYGAME.onStairs(),'clear lift door',to,rat.y/TILE);
    walk(0,-1,18);
    check(Math.abs(rat.x/TILE-g.x)<.08&&!CITYGAME.onStairs(),'no stair snap returning to lift',to);
    walk(0,1,18);
  }
  function* climb(dir,continuous=false){
    const s=LANDING3.segment(CITYGAME.current().plan,CITYGAME.current().plan.flight,dir);
    const from=G.inBuilding.level,dest=from+dir,pairs=Math.min(from,dest)===2?28:1;
    check((s.landings||1)===pairs,'stair landing count',from,dest,s.landings);
    if((from===0||from===5)&&!continuous){
      stand(s.x+dir*s.mid,s.front+.46,-Math.PI/2);
      walk(0,-1,24);
      check(!CITYGAME.onStairs()&&rat.y/TILE>=s.front,'closed end of stair',from,rat.y/TILE);
    }
    if(continuous){
      yield* corridor(0,1,Math.round((s.front+.46-rat.y/TILE)/.05));
      yield* corridor(-1,0,Math.round((rat.x/TILE-s.x+dir*s.mid)/.05));
      check(Math.abs(rat.x/TILE-s.x+dir*s.mid)<.11&&Math.abs(rat.y/TILE-s.front-.46)<.11,
        'street to stair entirely on foot',rat.x/TILE,rat.y/TILE);
    }else stand(s.x-dir*s.mid,s.front+.46,-Math.PI/2);
    let backslide=0,jump=0,delta=0;
    const source=G.npcs.find(n=>!n.dead&&model(n)?.visible),src=model(source);
    const startGroup=fixtures(from);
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
    const edge=CITYGAME.stairPlan();
    const dstGroup=fixtures(dest),state=WorldManager.roomActors(id,dest);
    const target=state?.npcs.find(n=>!n.dead&&model(n)?.visible);
    const dst=model(target);
    check(edge?.level===dest&&dst&&src&&model(source)===src&&src.visible&&startGroup&&
      startGroup===fixtures(from)&&dstGroup,'both levels visible before landing',from,dest,!!src,!!dst,!!startGroup,!!dstGroup);
    for(let i=0;i<pairs;i++){
      if(!until(0,-1,()=>rat.y/TILE<s.turn-.41)||
         !until(dir,0,()=>dir*(rat.x/TILE-s.x)>s.mid-.05)||
         !until(0,1,()=>rat.y/TILE>(i===pairs-1?s.front:s.toe+.48))||
         i<pairs-1&&!until(-dir,0,()=>dir*(rat.x/TILE-s.x)<-s.mid+.05)){
        check(false,'stair turn',i,rat.x/TILE,rat.y/TILE,CITYGAME.floorBaseY());break;
      }
      if(i===9&&CITYGAME.onStairs()){
        C3.yaw=0;C3.pitch=.13;
        yield* view(dir>0?'play_stairs':'play_down');
      }
    }
    yield;
    check(dst&&G.npcs.includes(target)&&model(target)===dst&&dst.visible&&fixtures(dest)===dstGroup,
      'same people and devices after stair landing',from,dest);
    check(at(dest)&&jump<.09&&backslide<.001&&delta<.115,'continuous stair ascent or descent',from,dest,jump,backslide,delta,CITYGAME.floorBaseY());
    if(!at(dest))CITYGAME.enterBuilding(id,dest);
  }
  // Sample actual collision bodies, including mounted equipment and rounded walls.
  function systems(level,p){
    const people=RoomShifts.current()?.members||[];
    const names=people.map(n=>n.kindName);
    check(people.length===[9,9,6,6,14,5][level]&&new Set(people).size===people.length&&
      people.every(n=>n.def&&n.persona&&n.look.sig&&n.dutyHours),'regular NPCs and shifts',level,names);
    check(G.npcs.every(n=>people.includes(n)||n.eventNpc?.roster===G.npcs)&&new Set(G.npcs).size===G.npcs.length,
      'one active NPC roster',level);
    if([0,3,4,5].includes(level))check(people.some(n=>!n.floorRole&&n.carries),'ordinary visitors',level);
    if(level===4){
      const counts=list=>[list.filter(n=>n.floorRole).length,list.filter(n=>n.post?.seat?.sip).length];
      for(const [minute,staff,guests] of [[524,0,0],[525,2,2],[720,4,6],[801,4,6],[802,4,7],[900,4,5],[1020,4,7],
                                          [1200,3,5],[1319,2,2],[1320,0,0],[1439,0,0]]){
        const actual=counts(people.filter(n=>RoomShifts.during(n.dutyHours,minute)));
        check(actual[0]===staff&&actual[1]===guests,'tea house shift',minute,actual);
      }
      const staff=G.npcs.filter(n=>n.floorRole),guests=G.npcs.filter(n=>n.post?.seat?.sip);
      const active=people.filter(n=>RoomShifts.during(n.dutyHours));
      check(active.length===G.npcs.length&&active.every(n=>G.npcs.includes(n)),
        'every scheduled actor present exactly once',CityTime.clock(),counts(active),counts(G.npcs));
      check(['茶艺师','收银员','领位员','服务员'].every(job=>staff.some(n=>n.kindName===job))&&
        guests.length===counts(active)[1]&&new Set(guests.map(n=>n.post.seat.obj)).size===guests.length&&
        guests.every(n=>n.post.table&&n.look.officeCup&&n.look.cupStyle==='tea'),
        'live staff and assigned seats',CityTime.clock(),counts(G.npcs));
      console.log('TV tea',CityTime.clock(),'staff',staff.length,'customers',guests.length);
    }
    const furniture=p.objs.filter(o=>o.fixtureName);
    const missing=furniture.filter(o=>!o.wreckKey||!o.breakable||o.family!=='room'||!o.fragments?.length||
      !o.roomBounds||o!==p.slots[o.roomSlot]||!o.occupiedCells).map(o=>o.fixtureName);
    check(furniture.length&&new Set(furniture.map(o=>o.wreckKey)).size===furniture.length&&!missing.length,
      'room assets with physical and rendered parts',level,missing);
    for(const n of people)if(n.post?.seat){
      const {obj,wreckKey}=n.post.seat,table=n.post.table;
      check(obj&&obj===p.slots[obj.roomSlot]&&obj.wreckKey===wreckKey&&(!table||p.slots[table.roomSlot]===table),
        'seat and work surface rebound after floor change',level,n.kindName);
    }
    const targets=CITYACT.listIndoor(p);
    for(const a of p.activities){
      const hit=targets.filter(t=>t.ref.variant.key===a.theme&&Math.hypot(t.x/TILE-p.x0-a.cx,t.y/TILE-p.y0-a.cy)<.01);
      check(hit.length===1&&hit[0].ref.__act&&hit[0].ref.wreckKey&&hit[0].ref.pivot?.parent,'mounted activity',level,a.theme);
      if(a.form)check(hit[0]?.ref.form===a.form,'activity uses intended model',level,a.form);
    }
    const sources=CITYGAME.current().citySources;
    check(sources.length===[1,9,6,0,2,0][level]&&sources.every(r=>r.obj===p.slots[r.slot]&&r.wreckKey===r.obj.wreckKey),
      'searchable room inventory',level,sources.map(r=>r.label));
    const props=TideDynamics.nearProps(727,heights[level],196,15,id+':'+level);
    check(props.length===CITY3D.getBuilding(id).floors[level].loose.length&&props.every(o=>o.family==='loose'&&o.jolt),
      'physical loose items from floor inventory',level,props.map(o=>o.kind));
    console.log('TV systems',level+1,'roster',people.length,'present',G.npcs.length,'furniture',furniture.length,
      'activities',p.activities.length,'sources',sources.length,'loose',props.length);
  }
  function routes(level){
    const p=CITYGAME.current().plan;
    systems(level,p);
    const points=[
      [[8.3,-.5],[-6,0],[1,-6.4]],
      [[-3.22,-7.535],[-7.495,-4.846],[3.61,-6.8],[6.94,1.95],[0,6.5]],
      [[-5,0],[0,7.9],[0,-7.9],[5,0]],
      [[4.53,5.24],[-5.12,0],[3.92,6.64]],
      [[-5.8,.35],[4.45,2],[0,-5]],
      [[0,7],[-7,0],[7,0]]
    ][level];
    const n=101,cells=new Uint8Array(n*111),q=[];
    for(let j=0;j<111;j++)for(let i=0;i<n;i++){
      const x=717+i/5,z=185+j/5;
      if(TVTowerPlan.contains(level,x,z)&&!CONTACT3.blocked(x*TILE,z*TILE,.176*TILE,0,.249))cells[j*n+i]=1;
    }
    const start=Math.round((p.lift.front+.6-185)*5)*n+Math.round((p.lift.x-717)*5);
    if(cells[start]){q.push(start);cells[start]=2;}
    for(let j=0;j<q.length;j++){
      const k=q[j];
      for(const i of [k+1,k-1,k+n,k-n])if(cells[i]===1){cells[i]=2;q.push(i);}
    }
    const reached=(x,z,r)=>q.some(k=>Math.hypot(k%n/5-10-x,Math.floor(k/n)/5-11-z)<r);
    for(const [x,z] of points)check(reached(x,z,.42),'connected to lift',level,x,z);
    for(const a of p.activities)check(reached(p.x0+a.cx-727,p.y0+a.cy-196,1),'activity access',level,a.theme);
    // 逐件核验真实游戏碰撞，包括房间外的独立设备、移动门扇和演播台边缘。
    const touched=new Set();
    for(const f of p.fittings){
      if(f.slot==null||touched.has(f.slot))continue;
      const shape=ContactMath.shape(null,f.x,f.z,f.w,f.d,f.low,f.h,f.yaw,f.round);
      if(q.some(k=>ContactMath.distanceSq(shape,717+k%n/5,185+Math.floor(k/n)/5)<.64**2))touched.add(f.slot);
    }
    for(const o of p.objs)if(o.fixtureName)check(touched.has(o.roomSlot),'physical route to fixture',level,o.fixtureName);
    for(const [key,t] of Object.entries(p.towerSeats)){
      check(!CONTACT3.blocked((t.x+t.dx)*TILE,(t.z+t.dz)*TILE,11,0,1.65),'unobstructed seat exit',level,key);
    }
    console.log('TV floor',level+1,'connected samples',q.length,'seats',Object.keys(p.towerSeats).length);
  }
  function occupant(name,keyY,keyReach){
    const key=G.inBuilding.level+':'+name;
    const actor=G.npcs.find(n=>n.post?.seat?.obj?.seat===key);
    const seat=actor?.post?.seat;
    check(actor&&actor.seatMix>.6&&Math.hypot(actor.x-seat.x,actor.y-seat.y)<.1*TILE&&
      (!keyY||seat.keyY===keyY&&seat.keyReach===keyReach),'seated at assigned desk',key,actor?.seatMix,seat?.keyY);
  }
  function landing(x,z,height){
    stand(x,z);
    const footing=CONTACT3.footing(x,z,0);
    rat.jumpY=height-footing+.13;rat.jumpVy=-.9;
    for(let i=0;i<15;i++)updateJump(.016);
    check(rat.onPlatform&&Math.abs(footing+rat.jumpY-height)<.006,'land on top of furniture',x,z,footing,rat.jumpY,height);
    playerSupport();rat.jumpY=rat.jumpVy=0;
  }
  function terrace(){
    const blocked=[],hidden=[],open=[],noView=[];
    for(let i=0;i<96;i++){
      const a=(i+.5)*Math.PI/48,pt=r=>new THREE.Vector3(727+Math.cos(a)*r,147.54,196+Math.sin(a)*r);
      const hit=r=>CONTACT3.blocked(pt(r).x*TILE,pt(r).z*TILE,5,0,.249);
      if(CONTACT3.cameraFraction(pt(6.77),pt(8.25),146,.025)<1)hidden.push(i);
      if(hit(7.4))blocked.push(i);
      if(!hit(7.8))open.push(i);
      stand(pt(7.4).x,pt(7.4).z,a);
      if(Interactions.scan()?.t.kind!=='roofView')noView.push(i);
    }
    check(!hidden.length,'view above parapet',hidden);
    check(!blocked.length,'approach parapet',blocked);
    check(!open.length,'parapet stops walking',open);
    check(!noView.length,'entire perimeter offers panorama',noView);
    console.log('TV terrace 96 directions',hidden.length,blocked.length,open.length,noView.length);
  }
  // 普通楼的临街层没有常驻大堂。门外快递员只登记在街面名单上。
  function* doorwayView(){
    const b=CITY3D.getBuilding('bld-downtown-008');
    const {cx,cz,nx,nz}=BuildingDoors.threshold(b);
    const hour=CityTime.hour,camera=Tide.inspectionCamera,preview=Tide.editorPreview;
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    VisualSettings.setHour(14);
    CITYGAME.goto(b.entrance.x,b.entrance.y);
    check(!b.liveInterior&&CITYGAME.enterBuilding(b,0),'ordinary street-level lobby',b.id);
    stand(cx-.65*nx,cz-.65*nz,Math.atan2(nz,nx));
    CITYGAME.openLobbyDoor();
    const street=WorldManager.streetActors().npcs;
    const x=cx+1.6*nx,z=cz+1.6*nz;
    const n=spawnNPC('courier',x-.5,z-.5,{seed:813});
    n.ang=Math.atan2(-nz,-nx)+.35;
    n.post={type:'queue',x:n.x,y:n.y,ang:n.ang,clock:0,duration:5};
    n.restT=2;
    street.push(n);
    try{
      for(let i=0;i<10;i++)yield;
      yield* view('doorway_view',[cx-1.35*nx,CITYGAME.floorBaseY()+.91,cz-1.35*nz],
        [x,CITYGAME.groundYAt(n.x,n.y)+.95,z],58);
      const group=model(n),body=group?.getObjectByName('human:body');
      check(G.inBuilding?.id===b.id&&CITYGAME.doorState().k===1&&!G.npcs.includes(n)&&
        group?.visible&&body?.isSkinnedMesh&&body.visible&&(!body.geometry.lods||(body._boxFlags&2)),
        'street rig visible through open lobby door',b.id,CITYGAME.doorState(),body?._boxFlags);
    }finally{
      NpcRoster.remove(street,n);
      CITYGAME.leaveBuilding();
      Tide.inspectionCamera=camera;Tide.editorPreview=preview;
      VisualSettings.setHour(hour);
    }
  }
  function skyline(inland,lake=false){
    const cam=R3.camera,pos=new THREE.Vector3(),matrix=new THREE.Matrix4();
    const frustum=new THREE.Frustum().setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const groups=CITYGAME.groups();
    check(cam.far>=Math.hypot(CITY3D.COLS,CITY3D.ROWS),'city diagonal within far plane',cam.far);
    check(groups.newBay.visible&&groups.newBay.userData.mall.visible&&WANXINLI.root.visible&&
      JINGHU.root(JinghuSite.stadium).visible,'outdoor landmarks retained from tower');
    const ids=SceneSubmit.submittedBatches();
    const sent=o=>o?._tideBatch?.some(batch=>ids.has(batch.id));
    const drawn=o=>sent(o)||o?._lodBands?.some(sent)||o?._tideSplit?.cells.some(sent);
    const box=new THREE.Box3();
    const inFrame=({mesh,m})=>{
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      // Use the authored pose. A mistakenly zeroed instance must still be checked.
      box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.fromArray(m));
      return frustum.intersectsBox(box);
    };
    const instanceSent=(mesh,index)=>sent(mesh)||(mesh._windowBands||mesh._lodBands)?.some(band=>
      sent(band)&&band.index.subarray(0,band.count).includes(index));
    const panes=new Set(),facades=[0,0,0];
    function inspectFacade(b){
      facades[b.lod]++;
      if(!b.lod)return;
      const m=(b.lod===1?b.lod1:b.farBatch.mesh).material;
      const variants=[...m._tideMats?.values()||[]];
      check(m.tideSurface?.facade && !m.map && !m.emissiveMap && !m.transparent && m.depthWrite &&
        variants.length && variants.every(v=>!(v.flags&1)&&v.prev[3]===1&&v.prev[23]>=8&&
          v.prev[32]===0&&v.prev[33]===0),'opaque untextured facade',b.id,b.lod);
      if(lake){
        // Report the upper shoreline so a flagged facade can be traced from the capture.
        const ndc=pos.clone().project(cam);
        if(ndc.y>.72)console.log('TV shoreline',b.id,'LOD',b.lod,'at',
          Math.round((ndc.x+1)*1360),Math.round((1-ndc.y)*850));
      }
    }
    let distant=0,streets=0,blocks=0,rows=0,tiers=0;
    for(const raw of CITY3D.allBuildings){
      pos.set(raw.x0+raw.w/2,raw.height/2,raw.y0+raw.d/2);
      if(!frustum.containsPoint(pos)||CITYBREACH.ruined(raw.id))continue;
      const far=pos.distanceTo(cam.position)>=480;
      const b=CB3.buildingAt(raw.id);
      if(b&&!b.replaced){
        blocks++;
        inspectFacade(b);
        if(far)distant++;
        if(!far&&b.lod!==2){
          check(b.group.visible&&(b.lod===1?drawn(b.lod1):b.lod0.visible&&b.shell.visible),'local building',b.id);
          continue;
        }
        const {mesh}=b.farBatch;
        mesh.getMatrixAt(b.bodySlot,matrix);
        check(b.lod===2&&instanceSent(mesh,b.bodySlot)&&matrix.determinant()>0&&b.crownVisible,'far building and roof',b.id);
        // 楼底和楼冠同时出现也可能漏掉中间的退台。逐段核对实际送出的
        // 实例槽位；用原始设计矩阵判定入镜范围，避免零矩阵蒙混过关。
        let top=matrix.elements[13]+matrix.elements[5];
        for(const part of b.farParts||[]){
          const expected=part.matrix.elements;
          const onScreen=inFrame({mesh,m:expected});
          mesh.getMatrixAt(part.slot,matrix);
          const m=matrix.elements;
          check(matrix.determinant()>0&&Math.abs(m[13]-top)<.001&&
            Math.abs(m[5]-expected[5])<.001&&(!onScreen||instanceSent(mesh,part.slot)),
            'continuous far storeys',b.id,part.slot);
          top=m[13]+m[5];
          if(onScreen)tiers++;
        }
      }else{
        const shell=CBAY.shellFor(raw.id);
        if(!shell||shell.replaced||shell.ruined)continue;
        // At the lower screen edge the upper storeys can be visible with
        // the entire ground-floor storefront already below the viewport.
        const parts=shell.filter(p=>p.mesh.userData.buildingShell&&!p.broken&&!p.owner?.broken&&inFrame(p));
        check(parts.length&&parts.every(({mesh,index})=>{
          if(mesh.material.tideSurface?.window)panes.add(mesh);
          mesh.getMatrixAt(index,matrix);
          return index<mesh.count&&Math.abs(matrix.determinant())>0&&instanceSent(mesh,index);
        }),'street shell submitted for parcel',raw.id);
        rows++;
        if(far)streets++;
      }
    }
    if(lake){
      for(const key of ['cg:15,7','cg:16,7']){
        const block=groups.green.getObjectByName(key);
        for(const name of key==='cg:15,7'?['cg:solid','cg:water','cg:mark']:['cg:solid','cg:mark'])
          check(drawn(block?.getObjectByName(name)),'lake facilities submitted on first turn',key,name);
      }
      check(groups.works.children.some(g=>g._cullSphere&&g.children.some(drawn)),'parking and service lots submitted');
      check(groups.roads.children.some(g=>g.name.startsWith('cityroads:chunk:')&&g.children.some(drawn)),'overpass details submitted');
    }
    for(const mesh of panes){
      const variants=[...mesh.material._tideMats.values()];
      const latest=Math.max(...variants.map(v=>v.last));
      check(variants.length&&variants.every(v=>v.last!==latest||(!(v.flags&1)&&v.prev[3]===1)),
        'opaque street glass from tower',mesh.name);
    }
    console.log('TV facade counts',facades[0],'near',facades[1],'mid',facades[2],'far');
    console.log('TV survey',panes.size,'street glass batches',blocks,'buildings',rows,'row houses',distant+streets,'beyond 480m',tiers,'upper tiers',ids.size,'batches');
    if(inland)check(distant>0&&streets>0,'inland buildings and row houses beyond 480 m',distant,streets);
  }
  function* edge(panoramaOnly=false){
    if(panoramaOnly){
      G.evt=null;G.evtNext=999;
      CITYGAME.goto(737,195);
    }
    VisualSettings.setHour(15);
    CITYGAME.enterBuilding(id,5);
    PlayInput.clear();C3.yaw=Math.PI/2;C3.pitch=.19;
    const tap=key=>{PlayInput.key(key,true);PlayInput.key(key,false);};
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    stand(719.9,196,Math.PI);
    for(let i=0;i<12;i++)yield;
    tap('KeyE');
    for(let i=0;i<18||i<135&&UI3.note();i++)yield;
    check(G.inBuilding?.roofView&&R3.camera.position.x<718,'west panorama points inland');
    skyline(true);
    yield 'play_city_view';
    if(panoramaOnly){
      VisualSettings.setHour(22);
      for(let i=0;i<6;i++)yield;
      skyline(true);
      yield 'play_city_night';
      VisualSettings.setHour(15);
    }
    tap('KeyE');
    for(let i=0;i<10;i++)yield;
    C3.yaw=Math.PI;C3.pitch=.19;
    stand(727,203.1,Math.PI/2);
    for(let i=0;i<12;i++)yield;
    tap('KeyE');
    for(let i=0;i<22;i++)yield;
    check(G.inBuilding?.roofView&&R3.camera.position.z>205,'south panorama at the lake railing');
    C3.yaw=Math.PI+.5;C3.pitch=.775;
    yield;
    skyline(false,true);
    yield 'play_lake_view';
    if(panoramaOnly){
      VisualSettings.setHour(22);
      for(let i=0;i<6;i++)yield;
      check(DAY3.view.lamps>.99&&G.inBuilding?.roofView,'night lighting from the lake railing');
      yield 'play_lake_night';
      VisualSettings.setHour(15);
    }
    C3.pitch=1.12;
    for(let i=0;i<4;i++)yield;
    skyline(false);
    yield 'play_lake_down';
    tap('KeyE');
    for(let i=0;i<10;i++)yield;
    C3.yaw=-Math.PI/2;C3.pitch=.19;
    stand(733.3,196,0);
    check(!ROOFS3.entry(),'no skyline interaction away from railing');
    stand(734.1,196,0);
    yield* view('play_edge');
    const x=rat.x,z=rat.y;
    tap('KeyE');
    for(let i=0;i<17;i++)yield;
    const cam=R3.camera.position;
    check(G.inBuilding?.roofView&&cam.x>736&&cam.y>147&&Math.hypot(rat.x-x,rat.y-z)<.015*TILE,
      'look over railing from stationary player',cam.x,cam.y,rat.x/TILE,rat.y/TILE);
    skyline(false);
    yield 'play_view';
    tap('KeyE');
    check(!G.inBuilding?.roofView,'E closes panorama');
    if(panoramaOnly)return;
    tap('KeyE');tap('Escape');
    check(!G.inBuilding?.roofView&&!G3.paused,'escape returns to game');
    tap('KeyE');
    PlayInput.key('KeyW',true);
    for(let i=0;i<20&&!G.fall;i++)yield;
    check(at(5)&&!G.inBuilding.roofView&&rat.x>x+.12*TILE&&!G.fall,'walk exits view and stops at rail',rat.x/TILE);
    guarded=false;rat.inv=0;
    tap('Space');
    let step=0,last=rat.x;
    for(let i=0;i<26&&!G.fall;i++){
      yield;
      step=Math.max(step,Math.abs(rat.x-last)/TILE);last=rat.x;
    }
    PlayInput.key('KeyW',false);
    check(G.fall?.cause==='fall'&&G.fall.height>146&&!G.inBuilding&&!G.over&&step<.35,
      'jump clears rail continuously',rat.x/TILE,step,G.fall?.height);
    const start=G.fall?.height;
    let mid=false,ticks=0,drop=0;
    while(G.fall&&ticks++<330){
      const prev=G.fall.height;
      yield;
      if(!G.fall)break;
      step=Math.max(step,Math.abs(rat.x-last)/TILE);last=rat.x;
      drop=Math.max(drop,prev-G.fall.height);
      if(!mid&&G.fall.height<114){
        check(G.fall.height>110&&!G.over&&rat.x/TILE>736.8,'alive outside tower in midair',G.fall.height,rat.x/TILE);
        mid=true;yield 'play_fall';
      }
    }
    check(mid&&step<.35&&drop<1.6&&G.over&&G.lives===0&&G.deathBy==='fall'&&!G.fall,
      'continuous descent and fatal impact',step,drop,ticks,G.deathBy);
    console.log('TV landing',start,'m',ticks,'frames max horizontal step',step,'max drop',drop,'outcome',G.deathBy);
  }
  function* route(){
    PlayInput.clear();G.evt=null;G.evtNext=999;
    // The city runs at two game minutes per second. Keep the studio visit inside the joint broadcast.
    VisualSettings.setHour(12.5);
    const b=CITY3D.getBuilding(id);
    check(b.tvTower&&b.name==='中央电视塔'&&b.height===199&&b.floors.length===6,'landmark identity');
    const bounds=new THREE.Box3().setFromObject(TVTOWER.root);
    check(Math.abs(bounds.max.y-199)<.002&&bounds.min.x>=717&&bounds.max.x<=737&&
      bounds.min.z>=185&&bounds.max.z<=207,'built silhouette and parcel',bounds.min,bounds.max);
    check(!CB3.buildingAt(id),'no old office block');
    CITYGAME.goto(737,195);stand(737.5,195.5);
    yield* elevation('match_home',97.5,.96,.188,221,345);
    yield* elevation('match_crown',163,.89,.15,92,137);
    yield* elevation('match_street',10,1.08,.32,34,22);
    yield* view('skyline',[840,112,321],[727,99,196],67);
    yield* view('crown',[751,156,218],[727,142.3,196],45);
    yield* view('street',[744,2.72,198.5],[736,2.35,195.4],68);
    const arrivals=WorldManager.concourse()?.state.npcs.slice()||[];
    check(arrivals.length>=2,'live visitors before threshold',arrivals.length);
    const guide=arrivals.find(n=>n.post?.points?.some(p=>p.entryDoorId===id));
    stand(738.05,194.26);
    let wentOut=false,returned=false,step=0;
    for(let i=0;guide&&i<439&&!returned;i++){
      const x=guide.x,z=guide.y;
      yield;
      step=Math.max(step,Math.hypot(guide.x-x,guide.y-z)/TILE);
      if(!wentOut&&guide.x/TILE>737.04){
        wentOut=true;
        const talk=interactables().find(t=>t.ref===guide&&t.talk);
        check(!G.npcs.includes(guide)&&WorldManager.contactNpcs().filter(n=>n===guide).length===1&&
          talk&&Interactions.valid(talk)&&CityFixtures.talk(guide),'guide answers on street without duplication');
        yield* view('guide',[741.6,2.07,197.87],[736.18,1.71,195.57],65);
      }
      if(wentOut&&guide.x/TILE<735.55)returned=true;
    }
    check(wentOut&&returned&&step<.26,'guide walks out to bus stop and back',wentOut,returned,step,
      guide?.x/TILE,guide?.y/TILE,guide?.post?.index,guide?.state,CITYGAME.doorState());
    stand(737.5,195.5);
    yield;
    const door=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref?.building?.id===id);
    check(door&&CITYGAME.useTarget(door),'east street door');
    for(let i=0;i<18;i++)yield;
    const foyer=fixtures(0),guideModel=model(guide);
    yield* corridor(-1,0,48);
    check(foyer&&foyer===fixtures(0)&&guideModel&&model(guide)===guideModel,'keep door preview on entry');
    check(at(0)&&rat.x/TILE<735.7,'walk across east threshold',rat.x/TILE);
    check(arrivals.some(n=>G.npcs.includes(n))&&G.npcs.includes(guide)&&guide.asked===1,'same people after crossing');
    yield* view('exit',[731.85,1.52,195.55],[736.09,2.55,195.37],70);
    yield* corridor(1,0,48);
    check(foyer&&foyer===fixtures(0)&&guideModel&&model(guide)===guideModel,'keep foyer when returning to street');
    check(!G.inBuilding&&rat.x/TILE>737,'return to pavement',rat.x/TILE);
    yield* corridor(-1,0,48);
    yield* view('lobby',[735.57,2.2,196.3],[728.8,1.66,191.1],81);
    check(at(0)&&rat.x/TILE<736,'second entry through open doorway',rat.x/TILE);
    yield* view('landing',[726.4,1.44,203.36],[727,1.31,198.57],72);
    routes(0);
    Tide.inspectionCamera=null;Tide.editorPreview=false;C3.yaw=0;C3.pitch=.16;
    yield* corridor(-1,0,Math.round((rat.x/TILE-731.1)/.05));
    yield* climb(1,true);
    const rig=CITYGAME.elevatorRig(),lg=CITYGAME.current().plan.lift;
    check(Math.abs(rig.group.position.y-heights[0])<.01,'empty lift stays on 1F');
    stand(lg.x,lg.front+.51,-Math.PI/2);
    check(CITYGAME.useLift(),'call empty car to 2F');
    let mid=false;
    for(let i=0;i<122&&CITYGAME.liftState()?.phase!=='open';i++){
      CITYGAME.updateVertical(.025);
      const y=rig.group.position.y;
      if(y>.3&&y<5.3)mid=true;
    }
    check(mid&&Math.abs(rig.group.position.y-heights[1])<.01,'empty car moves before doors open');
    yield* climb(-1);
    const stair=CITYGAME.current().plan.flight;
    stand(stair.x+stair.mid,stair.front+.46,-Math.PI/2);
    walk(0,-1,24);
    check(!CITYGAME.onStairs()&&rat.y/TILE>=stair.front,'ground floor down stair sealed');
    yield* ride(1);
    yield* view('studio',[730.07,7.36,186.61],[730.63,7.37,191.57],82);
    check(G.npcs.length>=2,'working newsroom',G.npcs.length);
    console.log('TV newsroom at',CityTime.clock());
    occupant('vision',1.073,.535);occupant('sound',1.073,.535);
    occupant('anchor');occupant('reporter');occupant('booth',.848,.545);
    yield* view('booth',[730.88,7.24,198.57],[734.76,6.96,196.25],77);
    yield* view('behind',[727.75,6.29,191.38],[731.14,6.31,191.1],75);
    yield* view('newsroom',[727,7.82,200.39],[727,6.36,204.31],90);
    const blocked=(x,z)=>CONTACT3.blocked((727+x)*TILE,(196+z)*TILE,5,0,.249);
    check(!CONTACT3.sight(726.4*TILE,185.54*TILE,727.6*TILE,185.54*TILE),'studio glass meets north window');
    for(const s of [-1,1]){
      check(blocked(8.91*s,-3.46)&&!blocked(7.78*s,-3.46),'open studio portal sealed at perimeter',s);
    }
    check(blocked(6.93,-4.52)&&!blocked(7.78,-4.52),'acoustic trim and clear aisle');
    check(blocked(9.1,-.53)&&blocked(9.1,2.55)&&!blocked(6.18,2.03),'recording booth entry only on west');
    landing(730.61,190.281,1.1225);
    landing(729.894,191.21,.752);
    landing(725.65,202.47,.52);
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    stand(730.61,188.38,Math.PI/2);
    C3.yaw=Math.PI;C3.pitch=.21;
    let previous=0,highest=0,maxStep=0;
    for(let i=0;i<21;i++){
      walk(0,1,1);
      const rise=CONTACT3.footing(rat.x/TILE,rat.y/TILE,0);
      maxStep=Math.max(maxStep,Math.abs(previous-rise));highest=Math.max(highest,rise);previous=rise;
      C3.update(.025);
    }
    check(highest>.24&&maxStep<.08,'sloped stage lip',highest,maxStep,rat.y/TILE);
    yield* view('play_stage');
    check(R3.camera.position.y>5.4+highest,'camera remains above the stage',R3.camera.position.y);
    const scope=id+':1';
    const units=()=>CITYPARTS.dynamicSolids().filter(o=>o.scope===scope&&o.wreckKey);
    check(units().length===2,'one mixer and copier',units().map(o=>o.wreckKey));
    routes(1);
    yield* climb(1);
    yield* climb(-1);
    yield* ride(2);
    check(!units().length,'studio releases dynamic colliders');
    yield* view('edit',[731.83,13.4,196.29],[732.87,12.54,191.85],73);
    yield* view('console',[732.55,13.075,194.28],[733.29,12.66,191.82],62);
    yield* view('archives',[728.56,13.15,189.29],[726.17,12.60,186.83],58);
    routes(2);
    occupant('edit3',.944,.594);
    yield* climb(1);
    yield* climb(-1);
    yield* ride(3);
    yield* view('lift_4f',[727.48,138.44,201.94],[726.92,138.28,198.64],80);
    yield* view('gallery',[726.87,139.21,201.96],[732.22,138,200.37],78);
    yield* view('scope',[732.8,138.55,196.23],[734.72,138.04,197.36],67);
    yield* view('model_hall',[720.3,138.73,198.64],[720.45,138,195.9],65);
    yield* view('city_model',[720.12,139.36,197.46],[719.96,138.04,196],61);
    yield* view('city_close',[720.02,138.46,196.42],[719.81,138.055,195.84],52);
    yield* view('city_plan',[719.96,140.1,196.18],[719.96,138.04,196],64);
    landing(719.96,196,1.04);
    routes(3);
    yield* climb(1);
    yield* climb(-1);
    yield* ride(4);
    check(G.npcs.length>=2,'tea room in use',G.npcs.length);
    yield* view('tea',[731.37,142.98,194.24],[730.43,142.3,201.95],80);
    yield* view('cafe',[720.42,143.45,192.53],[722.64,142.6,196.03],76);
    yield* view('tea_service',[719.57,143.15,196.38],[723.51,142.96,196],69);
    yield* view('tea_counter',[720.71,142.95,194.85],[723.38,143.02,196.03],65);
    yield* view('tea_pair',[734.08,142.96,198.41],[732.78,142.39,200.2],62);
    yield* view('tea_detail',[731.97,143.04,201.14],[732.78,142.34,200.20],52);
    yield* view('tea_north',[727.13,143.23,189.67],[727,143.32,192.91],61);
    const seat=CITYGAME.current().plan.towerSeats.tea137in;
    landing(seat.x,seat.z,.522);
    routes(4);
    yield* climb(1);
    yield* climb(-1);
    yield* ride(5);
    yield* view('terrace',[735,151.52,206],[727,146.95,199.08],68);
    yield* view('bench',[732.49,147.58,199.69],[727,146.5,200.68],69);
    yield* view('panorama',[719.76,147.68,195.11],[627,86,180],74);
    routes(5);terrace();
    yield* ride(0);
    check(at(0),'express return from 146 m');
    CITYGAME.leaveBuilding();
    const ch=Chapter3CBD;
    TideStory.state.chapter=3;
    CITYGAME.goto(ch.PLAZA.x,ch.PLAZA.z);
    StoryKit.update(.033);
    check(ch.use(ch.offer()),'activate chapter 3 plaza');
    CITYGAME.enterBuilding(b,1);
    StoryKit.update(.033);
    const {x,z,subX,subZ}=StoryRoutes.position(ch.SITES.tower);
    check(units().length===2,'no duplicate equipment after return');
    const cast=G.npcs.filter(n=>n.eventNpc);
    check(cast.length===6&&cast.filter(n=>n.eventNpc.ai==='story_guard').length===2&&
      cast.filter(n=>n.eventNpc.ai==='photographer').length===3&&cast.some(n=>n.eventNpc.ai==='boss_lecture')&&
      cast.every(n=>EventNPCs.actors(n.eventNpc.owner).includes(n)),'chapter roster',cast.map(n=>n.eventNpc.ai));
    const banana=G.foods.find(f=>f.type==='banana'&&Math.abs(f.x/TILE-subX+1.04)<.02);
    const durian=G.foods.find(f=>f.type==='durian'&&Math.abs(f.x/TILE-x-1.6)<.02);
    check(banana&&durian&&ItemStore.take(banana),'take story food through inventory');
    const ctl=CITYGAME.current().citySources[0],stock=ctl?.stock;
    if(ctl)ctl.stock--;
    CITYGAME.leaveBuilding();StoryKit.update(.033);
    CITYGAME.enterBuilding(id,1);StoryKit.update(.033);
    check(cast.every(n=>G.npcs.includes(n)&&n.eventNpc?.roster===G.npcs)&&G.npcs.filter(n=>n.eventNpc).length===6,
      'same chapter NPCs on return');
    check(G.foods.includes(durian)&&!G.foods.some(f=>f.type==='banana'&&Math.abs(f.x/TILE-subX+1.04)<.02),
      'no respawn of taken food');
    check(ctl&&CITYGAME.current().citySources.includes(ctl)&&ctl.stock===stock-1,'preserve stock across floors');
    stand(x,z-1.16,Math.PI/2);
    check(ch.offer()?.kind==='ch3Tower','direct red switch before copier',ch.offer()?.kind);
    yield* view('live',[723.53,8.19,186.64],[723.44,7.32,191.13],66);
    C3.yaw=Math.PI;C3.pitch=.17;
    yield* view('play_studio');
    stand(subX-1.12,subZ,0);
    const copy=ch.offer();
    check(copy?.kind==='ch3TowerCopy'&&ch.use(copy)&&ch.towerPaper,'optional copier stun',copy?.kind);
    yield* view('copier',[723.42,8.48,186.76],[720.56,6.66,191.13],71);
    stand(x,z-1.16,Math.PI/2);
    const desk=ch.offer();
    check(desk?.kind==='ch3Tower'&&ch.use(desk)&&ch.towerDone,'switch live feed',desk?.kind);
    yield* view('pirate',[723.53,8.19,186.64],[723.44,7.32,191.13],66);
    check(!TVTOWER.parts.live.visible&&TVTOWER.parts.pirate.visible,'monitor follows quest');
    CITYGAME.leaveBuilding();
    CITYGAME.enterBuilding(id,1);
    yield;
    check(ch.towerDone&&TVTOWER.parts.pirate.visible&&units().length===2,'re-enter after broadcast');
    CITYGAME.leaveBuilding();
    VisualSettings.setHour(23);
    CITYGAME.enterBuilding(id,4);
    yield* view('tea_closed',[719.57,143.15,196.38],[723.51,142.96,196],69);
    check(!G.npcs.length&&RoomShifts.current().members.length===14,'tea house closed overnight',G.npcs.map(n=>n.kindName));
    console.log('TV tea',CityTime.clock(),'after close',G.npcs.length);
    CITYGAME.leaveBuilding();
    VisualSettings.setHour(17);
    CITYGAME.enterBuilding(id,4);
    const guest=G.npcs.find(n=>n.post?.seat?.obj.seat==='4:tea286in');
    let guestStep=0;
    for(let i=0;guest&&i<126&&guest.seatMix<.9;i++){
      const x=guest.x,z=guest.y;
      yield;
      guestStep=Math.max(guestStep,Math.hypot(guest.x-x,guest.y-z)/TILE);
    }
    check(guest&&guestStep<.12,'late guest walks into seat',guestStep);
    yield* view('late_tea',[726.35,143.04,192.15],[729.23,142.41,189.65],68);
    occupant('tea286in');
    const customers=G.npcs.filter(n=>n.post?.seat?.sip);
    check(customers.length===7&&G.npcs.filter(n=>n.floorRole).length===4,'afternoon tea crowd',G.npcs.map(n=>n.kindName));
    console.log('TV tea',CityTime.clock(),'staff',G.npcs.filter(n=>n.floorRole).length,'customers',customers.length);
    let drank=false;
    for(let i=0;i<225&&!drank;i++){
      drank=customers.some(n=>n.look.officeCup&&n.cup&&n.activity==='sip');
      if(!drank)yield;
    }
    check(drank&&!customers.some(n=>n.activity==='meal'),'guests use cup and sip animation',customers.map(n=>[n.activity,n.cup]));
    const teaChair=guest?.post?.seat?.obj;
    check(teaChair&&CITYDAMAGE.damage(teaChair,99,true,false),'destroy an occupied chair');
    for(let i=0;i<10;i++)yield;
    check(guest&&!guest.post?.seat&&!guest.seatMix&&!guest.cup,'seat releases guest and cup');
    check(teaChair?.broken&&teaChair.fragments.every(a=>fragmentBuffer(a).every(v=>v===0))&&
      !TideIndoorSystems.supportAt(teaChair.centerX,teaChair.centerZ,heights[4],.522,-.2),
      'destroyed chair has no geometry or landing support');
    CITYGAME.leaveBuilding();
    VisualSettings.setHour(21);
    yield* elevation('match_sky',141.5,.77,.29,29,57);
    yield* view('night',[761,151,217],[727,143.9,196],45);
    yield* view('night_skyline',[840,112,321],[727,99,196],67);
    // Damage tests last so the gallery records the intact tower.
    CITYGAME.enterBuilding(id,1);
    stand(727,201);
    const plan=CITYGAME.current().plan,staff=G.npcs.find(n=>n.post?.seat?.obj?.seat==='1:vision');
    const chair=plan.slots[plan.towerSeats.vision.slot],deskUnit=staff?.post?.table;
    check(staff&&deskUnit&&CITYDAMAGE.damage(chair,99,true,false),'break operator seat');
    for(let i=0;i<10;i++)yield;
    check(staff&&staff.floorRole&&!staff.post?.seat&&!staff.seatMix&&!deskUnit.broken,'operator remains without phantom seat');
    check(!!CITYDAMAGE.addFloorBreach(id,1,subX,subZ,.6),'breach below copier');
    yield;
    check(!TVTOWER.parts.copier.visible&&units().length===1,'no floating copier or contacts',units().length);
    check(!!CITYDAMAGE.addFloorBreach(id,1,730.61,189.47,.6),'breach in raised stage');
    yield;
    check(CONTACT3.footing(730.61,189.47,0)===0,'no tread above hole');
    CITYGAME.leaveBuilding();
    yield;
    check(!TVTOWER.parts.copier.visible,'exterior respects missing equipment');
    CITYGAME.enterBuilding(id,1);
    yield;
    check(!TVTOWER.parts.copier.visible&&units().length===1,'copier loss persists after re-entry',units().length);
    const reloaded=CITYGAME.current().plan;
    check(reloaded.slots[chair.roomSlot].broken&&CITYDAMAGE.destroyed(chair.wreckKey)&&
      !CONTACT3.blocked(chair.centerX*TILE,chair.centerZ*TILE,4,0,.25),'chair damage persists without stale contacts');
    CITYGAME.leaveBuilding();
    yield* doorwayView();
    VisualSettings.setHour(14);
    const row=CITY3D.buildings.map(b=>CB3.buildingAt(b.id)).find(b=>
      b?.generatedRoof&&b.district==='residential-mid'&&b.floorCount>=4);
    if(row)yield* view('roofscape',[row.cx+16,row.height+42,row.cz+21],[row.cx,row.height-2,row.cz],58);
    yield* edge();
  }
  Tide.inspect=(_,panoramaOnly)=>{
    if(guarded)rat.inv=60;
    try{
      it??=panoramaOnly?edge(true):route();
      const result=it.next();shot=result.value||'';finished=result.done;
    }catch(e){
      errors.push(e.message+' '+String(e.stack).slice(0,570));finished=true;shot='';
    }
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished,roofView:!!G.inBuilding?.roofView});
})();
