// Loaded by check_wanxinli.py in the disposable Godot project only.
(()=>{
  const id='infill-0638',height=[.13,3.33,6.53,10.35,22.35,26.6];
  const errors=[],survey={halls:0,rows:0,drift:0,sweep:0};
  let count=0,shot='',finished=false;
  function check(ok,label,detail){
    count++;
    if(!ok)errors.push(label+(detail==null?'':' '+JSON.stringify(detail)));
  }
  function stand(x,z,yaw=Math.PI/2){
    rat.x=x*TILE;rat.y=z*TILE;rat.ang=yaw;
    rat.vx=rat.vy=rat.jumpY=rat.jumpVy=rat.dashT=0;
    rat.path=[];C3.snap();
  }
  const floor=level=>G.inBuilding?.id===id&&G.inBuilding.level===level&&
    Math.abs(CITYGAME.floorBaseY()-height[level])<.01;
  function enter(level,x,z){
    check(CITYGAME.enterBuilding(id,level)&&floor(level),'enter '+(level+1)+'F',CITYGAME.floorBaseY());
    stand(x,z);
  }
  function* view(name,[x,y,z,a,b,c,fov,near=.06]){
    const cam=new THREE.PerspectiveCamera(fov,1.6,near,1600);
    cam.position.set(x,y,z);cam.lookAt(new THREE.Vector3(a,b,c));cam.updateMatrixWorld(true);
    Tide.inspectionCamera=cam;Tide.editorPreview=true;
    for(let i=0;i<6;i++)yield;
    yield name;
  }
  function* gameplay(name){
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    C3.yaw=Math.PI;C3.pitch=.24;C3.snap();
    for(let i=0;i<9;i++)yield;
    yield 'play_'+name;
  }
  function* wait(seconds){
    const until=G.t+seconds;
    for(let i=0;i<180&&G.t<until;i++)yield;
    check(G.t>=until,'game clock advances',G.t);
  }

  // Use the native gameplay route's movement order. Only the beginning of
  // each independent approach is positioned directly, never its destination.
  function walk(dx,dz,n,update=false){
    const dt=.025;
    rat.ang=Math.atan2(dz,dx);
    let maxStep=0;
    for(let i=0;i<n;i++){
      const x=rat.x,z=rat.y,h=Tide.railState()?.y??CITYGAME.floorBaseY();
      rat.vx=dx*2*TILE;rat.vy=dz*2*TILE;
      if(!BAYRAIL.move(rat,dt)&&!CITYGAME.moveVertical(dt,{x:dx,y:dz,run:false}))
        CONTACT3.move(rat,rat.vx*dt,rat.vy*dt,11);
      if(update)CITYGAME.update(dt);
      const y=Tide.railState()?.y??CITYGAME.floorBaseY();
      maxStep=Math.max(maxStep,Math.hypot((rat.x-x)/TILE,(rat.y-z)/TILE,y-h));
    }
    rat.vx=rat.vy=0;
    return maxStep;
  }
  // Walk from the actual arrival point, including the car interior. An open
  // door fails this check if a wall, shelf or railing stops the next 3 m.
  function clearExit(level,front,kind){
    const x=rat.x/TILE,z=rat.y/TILE,steps=Math.round((front+3-z)/.05);
    check(CONTACT3.sight(rat.x,rat.y,rat.x,(front+3)*TILE),
      kind+' view from '+(level+1)+'F',{x,z,front});
    const max=walk(0,1,steps);
    check(floor(level)&&steps>0&&max<.06&&Math.abs(rat.x/TILE-x)<.03&&
      Math.abs(rat.y/TILE-z-steps*.05)<.02&&rat.y/TILE-front>2.97,
      kind+' clear exit on '+(level+1)+'F',{x,z,front,end:[rat.x/TILE,rat.y/TILE],max});
  }
  function stairs(level,dir=1){
    const s=CITYGAME.current().plan.flight;
    check(!!s,'return stair on '+(level+1)+'F');
    if(!s)return;
    stand(s.x-dir*s.mid,s.front+.46,-Math.PI/2);
    walk(0,-1,100);
    check(CITYGAME.onStairs()&&rat.y/TILE<s.turn,'reach half landing',[rat.x/TILE,rat.y/TILE]);
    walk(dir,0,26);
    for(let i=0;i<110&&CITYGAME.onStairs();i++)walk(0,1,1);
    check(!CITYGAME.onStairs()&&floor(level+dir),'arrive on '+(level+dir+1)+'F',[rat.x/TILE,rat.y/TILE,CITYGAME.floorBaseY()]);
    clearExit(level+dir,s.front,'stairs');
  }
  function passengerLift(){
    const g=CITYGAME.current().plan.lift;
    check(!!g,'passenger lift exists');
    if(!g)return;
    stand(g.x,g.front+.42,-Math.PI/2);
    check(!CITYGAME.enterFloor(3)&&CITYGAME.useLift(),'call lift from outside');
    for(let i=0;i<50&&CITYGAME.liftState()?.phase!=='open';i++)CITYGAME.updateVertical(.05);
    walk(0,-1,Math.round((g.front+.42-g.z)/.05));
    check(CITYGAME.liftState()?.canChoose,'walk aboard passenger lift',CITYGAME.liftState());
    check(!CITYGAME.enterFloor(4)&&!CITYGAME.enterFloor(5),'clock floors excluded from retail lift');
    for(const to of [3,2,1,0]){
      check(CITYGAME.enterFloor(to),'choose '+(to+1)+'F');
      for(let i=0;i<65&&G.inBuilding.riding;i++)CITYGAME.updateVertical(.05);
      check(floor(to)&&!G.inBuilding.riding,'lift arrival '+(to+1)+'F',CITYGAME.liftState());
      clearExit(to,g.front,'lift');
      if(to)walk(0,-1,Math.round((rat.y/TILE-g.z)/.05));
    }
  }
  function bridge(level,east=false){
    const line=level===3?'west-g':'west',label=line+(east?' east':' north');
    const [dx,dz]=east?[-1,0]:[0,1];
    enter(level,east?227.74:223.53,east?93.47:88.68);
    const there=walk(dx,dz,20,true),s=Tide.railState();
    check(!G.inBuilding&&s?.mode==='lobby'&&s.st.id===line&&Math.abs(s.y-height[level])<.01&&there<.12,
      'shop to station '+label,[rat.x/TILE,rat.y/TILE,s?.mode,s?.st.id,s?.y,there]);
    const back=walk(-dx,-dz,20,true);
    check(floor(level)&&!BAYRAIL.active()&&back<.12,'station to shop '+label,[rat.x/TILE,rat.y/TILE,back]);
  }
  function through(level,x,z,dx,dz,mode,name){
    enter(level,x,z);
    const forward=walk(dx,dz,20,true),s=Tide.railState();
    check(!G.inBuilding&&s?.mode===mode&&s.st.id===(level===3?'west-g':'west')&&
      Math.abs(s.y-height[level])<.015&&forward<.115,'concourse to rail '+name,
      [rat.x/TILE,rat.y/TILE,s?.mode,s?.st.id,forward]);
    const back=walk(-dx,-dz,20,true);
    check(floor(level)&&!BAYRAIL.active()&&back<.115&&Math.hypot(rat.x/TILE-x,rat.y/TILE-z)<.09,
      'return through '+name,[rat.x/TILE,rat.y/TILE,back]);
  }
  // 校验固定设施时不把路人当作墙。实走仍保留所有人物碰撞，擦肩后按当前位置转弯。
  function serviceGallery(){
    const path=[[223.53,87.7],[226.63,87.7],[226.63,86.3],[230.83,86.3],[230.83,93.45],[228.53,93.45]];
    enter(4,...path[0]);
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],dx=Math.sign(u-x),dz=Math.sign(v-z);
      const steps=Math.round(Math.hypot(u-x,v-z)/.05);
      for(let j=0;j<=steps;j++){
        const a=x+dx*j*.05,b=z+dz*j*.05;
        if(CONTACT3.blocked(a*TILE,b*TILE,.30*TILE,0,1.75)){
          check(false,'service gallery fixed obstruction',[a,b]);break;
        }
      }
      // 先沿走廊走到转弯处，再用侧移修正被行人挤出的横向偏差。全程保留实体碰撞。
      for(let j=0;j<steps+24;j++){
        const a=u-rat.x/TILE,b=v-rat.y/TILE;
        const along=dx*a+dz*b,side=dz*a-dx*b;
        if(Math.abs(along)>.025)walk(dx*Math.sign(along),dz*Math.sign(along),1,true);
        else if(Math.abs(side)>.025)walk(dz*Math.sign(side),-dx*Math.sign(side),1,true);
        else break;
      }
      check(floor(4)&&Math.hypot(u-rat.x/TILE,v-rat.y/TILE)<.04,
        'reach turn along service gallery '+i,[rat.x/TILE,rat.y/TILE]);
      if(i===3)check(rat.x/TILE>230.6&&Math.abs(rat.y/TILE-86.30)<.15,
        'walk behind service stairs to roof walk',[rat.x/TILE,rat.y/TILE]);
    }
    check(floor(4)&&Math.abs(rat.y/TILE-93.45)<.15&&Math.abs(rat.x/TILE-228.53)<.15,
      'walk outside repair shop to stair landing',[rat.x/TILE,rat.y/TILE]);
  }
  function followStep(dt=1/60){
    C3.update(dt);C3.finishFrame();
    return C3.camera.position;
  }
  function cornerViews(){
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    const yaw=C3.yaw,pitch=C3.pitch,zoom=C3.dist,shake=G.shake;
    G.shake=0;C3.setZoom(2.45);C3.pitch=.42;
    // 斜看两面墙的接缝，原俯角和抬角后的探测距离分居临界值两侧。
    for(const [level,x,z,angle] of [[0,197.07,91.13,-Math.PI/4],[1,209.92,91.09,Math.PI/4],[3,206.4,99.03,-3*Math.PI/4]]){
      enter(level,x,z);C3.yaw=angle;
      for(let i=0;i<150;i++)followStep();
      const eye=C3.camera.position.clone(),q=C3.camera.quaternion.clone();
      let jitter=0,rotation=0;
      for(let i=0;i<90;i++){
        jitter=Math.max(jitter,eye.distanceTo(followStep()));
        rotation=Math.max(rotation,1-Math.abs(q.dot(C3.camera.quaternion)));
      }
      survey.drift=Math.max(survey.drift,jitter);
      check(jitter<.004&&rotation<.00001,'steady view in corner',[level,jitter,rotation]);
      const prev=eye.clone();
      let step=0;
      for(let i=1;i<=120;i++){
        C3.yaw=angle+.21*Math.sin(i*Math.PI/60);
        const point=followStep();
        step=Math.max(step,prev.distanceTo(point));prev.copy(point);
      }
      survey.sweep=Math.max(survey.sweep,step);
      check(step<.14,'sweep across the wall joint without snapping',[level,step]);
    }
    const wall=ContactMath.shape(null,0,0,1,1,0,2,0,false);
    check(ContactMath.cameraRay(wall,.545,.31,0,-1,0,0,.065)<.045&&
      !Number.isFinite(ContactMath.cameraRay(wall,.545,.31,0,1,0,0,.065)),'lens near wall clips only toward solid');
    C3.yaw=yaw;C3.pitch=pitch;C3.setZoom(zoom);G.shake=shake;
  }
  // 面朝电梯横移到连桥、倒退入站及原路返回。用实际取景角检查，控制器的 pitch
  // 即使没被改写，也可能被另一套 lookAt 覆盖。跨界后停留，避免漏掉延迟的转向。
  function* transferViews(){
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    const yaw=C3.yaw,pitch=C3.pitch,zoom=C3.dist,shake=G.shake;
    G.shake=0;
    // 以同一站位检查手动上下限和实际机位，避免输入放宽后仍被跟拍器截断。
    enter(4,223.12,100.84);
    C3.yaw=-.08;C3.setZoom(2.45);C3.pitch=1.08;C3.snap();
    for(let i=0;i<45;i++)followStep();
    const formerHeight=C3.camera.position.y,down=C3.getSettings().invertY?-1:1;
    C3.mouseLook(0,0,0,down*500,true);
    for(let i=0;i<30;i++)followStep();
    check(C3.pitch===CameraSettings.limits.pitch[1]&&C3.camera.position.y>formerHeight+.04,
      'mouse can raise the camera above the previous limit',C3.camera.position.y-formerHeight);
    C3.pitch=-.22;
    for(let i=0;i<6;i++)C3.controllerLook(0,-down,.06);
    followStep();
    const up=new THREE.Vector3(0,0,-1).applyQuaternion(C3.camera.quaternion);
    check(C3.pitch===-.30&&up.y>.28,'stick can look higher while keeping the floor in view',up.y);
    for(const [name,level,x,z,dx,dz,n,angle,tilt,dist,mode] of [
      ['R_bridge',4,223.12,100.84,1,0,33,-.08,-.19,2.45,'lobby'],
      ['R_hall',4,223.12,100.84,0,1,16,-.08,-.19,2.45,'hall'],
      ['G_hall',3,226.51,100.46,1,0,20,-Math.PI/2,.42,1.82,'hall']
    ]){
      C3.yaw=angle;C3.pitch=tilt;C3.setZoom(dist);
      enter(level,x,z);
      for(let i=0;i<65;i++)followStep();
      if(name==='R_bridge'){
        yield 'play_5F_lift';
        G.shake=0;
      }
      const eye=C3.camera.position.clone(),q=C3.camera.quaternion.clone();
      let step=0,turn=0;
      for(const dir of [1,-1]){
        for(let i=0;i<n+30;i++){
          if(i<n)walk(dx*dir,dz*dir,1,true);
          const point=followStep(.025);
          step=Math.max(step,eye.distanceTo(point));eye.copy(point);
          turn=Math.max(turn,q.angleTo(C3.camera.quaternion));
        }
        check(dir>0?Tide.railState()?.mode===mode:floor(level),'cross and return '+name,[dir,rat.x/TILE,rat.y/TILE]);
        if(name==='R_bridge'&&dir>0)yield 'play_5F_bridge';
      }
      survey[name]={step,degrees:turn*180/Math.PI};
      check(turn<.055&&step<.18,'keep framing through '+name,survey[name]);
    }
    C3.yaw=yaw;C3.pitch=pitch;C3.setZoom(zoom);G.shake=shake;
  }
  function fareLines(){
    // 对所有实体站检查机箱和通道。共轨的不同线路只核查一次。
    CITY3D.stationIndex.stops.forEach(st=>{
      const rows=st.gates,space=st.hallSpace;
      survey.halls++;
      check(rows?.length===(st.island?1:2),'fare rows match platform layout',st.id);
      for(const g of rows||[]){
        survey.rows++;
        const sign=st.island?-1:1;
        check(g.posts?.length>=3&&g.posts.every(v=>space.blocked(g.u,v,.08,1.65)),'solid turnstiles',[st.id,g.side]);
        for(const v of st.island?[g.entry,g.exit,-g.exit]:[g.entry,g.exit]){
          const dir=v===g.entry?sign:-sign,angle=dir>0?0:Math.PI;
          let clear=true;
          for(let i=-10;i<=10;i++){
            const u=g.u+i*.095*dir;
            const pose=space.clip(u,v,angle);
            if(space.blocked(u,v,.225,1.65)||Math.hypot(pose.x-u,pose.z-v)>.005){clear=false;break;}
          }
          check(clear,'through fare lane',[st.id,g.side,v]);
        }
        const bypass=g.aisle&&RailSection.gateBypass(st);
        if(bypass){
          let clear=true;
          for(let u=bypass.turn;u<=st.exitOffset;u+=.05){
            if(space.blocked(u,bypass.v,.225,1.65)){clear=false;break;}
          }
          check(clear,'unpaid passage from offset bridge',st.id);
        }
      }
    });
    check(survey.halls>2&&survey.rows>=survey.halls,'station inventory contains fare gates');
  }
  function* gateApproach(line){
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    const green=line==='west-g',side=green?1:-1;
    const {levels,lineOf}=CITY3D.stationIndex,st=levels.get(line);
    const row=st.gates.find(g=>g.side===side);
    check(!!row,'entry aligned with mall approach',line);
    if(!row)return;
    const at=(u,v,h)=>{
      const p=lineOf(st).at(st.s+u,v);
      return [p.x,st.hallHeight+h,p.z];
    };
    const level=green?3:4;
    if(green)enter(level,226.51,100.46);
    else enter(level,220.5,100.71);
    const dx=green?1:0,dz=green?0:1;
    C3.pitch=.42;C3.yaw=green?-Math.PI/2:Math.PI;
    for(let i=0;i<75;i++)followStep();
    const prev=C3.camera.position.clone();
    let jump=0;
    for(let i=0;i<22;i++){
      walk(dx,dz,1,true);
      const pos=followStep(.025);
      jump=Math.max(jump,prev.distanceTo(pos));prev.copy(pos);
    }
    const s=Tide.railState();
    check(s?.mode==='hall'&&s.st===st&&jump<.45,'walk through shared opening with continuous view',[line,jump]);
    if(s?.mode!=='hall')return;
    survey[line]=jump;
    const doorU=s.u;
    // 沿站厅平面进入闸口，走上真实楼梯。只用玩家移动，不改站内里程。
    walk(dx,dz,Math.round(Math.abs(s.v-row.entry)/.05),true);
    const alongX=green?0:1,alongZ=green?1:0;
    walk(alongX,alongZ,Math.max(0,Math.round((row.u-3.25-s.u)/.05)),true);
    yield* view(green?'G_gates':'R_gates',[...at(row.u-4.37,side*4.23,1.73),...at(row.u+.35,side*5.59,1.32),69]);
    yield* view(green?'G_hall':'R_hall',[...at(row.u-7.52,0,2.8),...at(row.u+.4,0,1.14),100]);
    walk(alongX,alongZ,Math.round((RailSection.station.start+.43-s.u)/.05),true);
    check(s.mode==='stairs'&&s.dir===side,'walk through entry lane to stairs',[line,s.mode,s.u,s.v]);
    // 在机身与楼梯之间转入出站道，原路回到商场，下一条线从室内接着走。
    walk(-alongX,-alongZ,Math.round((s.u-row.u-1.03)/.05),true);
    walk(dx,dz,Math.round(Math.abs(s.v-row.exit)/.05),true);
    walk(-alongX,-alongZ,Math.round((s.u-doorU)/.05),true);
    check(s.mode==='hall'&&Math.abs(s.u-doorU)<.10,'walk through exit lane',[line,s.mode,s.u,s.v]);
    walk(-dx,-dz,Math.round((Math.abs(green?226.51-rat.x/TILE:100.71-rat.y/TILE))/.05),true);
    check(floor(level)&&!BAYRAIL.active(),'return to mall after exiting gates',line);
  }

  function* stationRepairs(){
    // 从商街进站后，正对西关站控制柜取景，核对实际维修人员与完工后的同一件模型。
    enter(4,220.5,100.71);
    walk(0,1,20,true);
    const s=Tide.railState(),st=s?.st;
    const panel=st?._parts.find(o=>o.type==='platformKiosk');
    check(!!panel,'west station control cabinet');
    if(!panel)return;
    const {u,v}=panel.stationEquipment,side=Math.sign(v),line=CITY3D.stationIndex.lineOf(st);
    const at=(a,b,h)=>{
      const p=line.at(st.s+a,b);
      return [p.x,p.y+RailSection.station.platformY+h,p.z];
    };
    const [x,y,z]=at(u-1.8,side*4.42,0);
    Object.assign(s,{mode:'platform',u:u-1.8,v:side*4.42,dir:side,y});
    stand(x,z);
    const shot=[...at(u-2.9,side*3.29,1.58),...at(u,v-side*.62,.91),56];
    repairing=true;
    const [cx,cy,cz]=at(u,v,0);
    check(CITYDAMAGE.damage(panel,99,false,true,{x:cx,y:cy+.6,z:cz,base:cy,scope:'metro'})&&
      BAYTRACK.hold(line),'control cabinet stops its line');
    const worker=()=>BAYRAIL.actors().people.find(n=>n.eventNpc?.tag==='stationRepair'&&n.railStation===st);
    for(let i=0;i<230&&!(panel.repairTask?.progress>.2);i++)yield;
    check(!!worker()&&panel.broken&&BAYTRACK.hold(line),'repair crew at west station');
    yield* view('R_repair',shot);
    check(ActorModels.tracked.riders.get(worker())?.group.visible,'worker model visible on the platform');
    for(let i=0;i<300&&panel.broken;i++)yield;
    check(!panel.broken&&!BAYTRACK.hold(line)&&!worker(),'cabinet restored and line running');
    yield* view('R_reopened',shot);
  }

  function terraceJump(x,z,dx,dz){
    enter(3,x,z);
    walk(dx,dz,38);
    check(!CITYGAME.jumpOffRoof()&&floor(3),'parapet holds while walking',[x,z]);
    stand(x,z,Math.atan2(dz,dx));
    playerSupport();
    check(tryJump(),'take off on terrace');
    for(let i=0;i<42&&!G.fall&&G.inBuilding;i++){
      rat.vx=dx*4.8*TILE;rat.vy=dz*4.8*TILE;
      updateJump(1/60);
      CONTACT3.move(rat,rat.vx/60,rat.vy/60,11);
      if(CITYGAME.jumpOffRoof())break;
      syncCarSupportAfterMove();
    }
    check(!G.inBuilding&&G.fall?.height>height[3]&&MAP[0]===MAP.ground,
      'jump past actual parapet',[x,z,rat.x/TILE,rat.y/TILE,rat.jumpY]);
    for(let i=0;i<140&&G.fall;i++)updateFall(1/60);
    check(!G.fall&&!G.inBuilding&&!BAYRAIL.active(),'land on the street',[x,z]);
  }
  const target=key=>CITYGAME.interactables().find(a=>a.ref?.wanxinli===key);
  function approach(key,x,z){
    stand(x,z);
    const t=target(key);
    check(t&&Interactions.reachable(t)&&CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.owner,1.03,t.anchor.h),
      'reach '+key,[rat.x/TILE,rat.y/TILE]);
    return t;
  }
  function use(key,x,z){
    const t=approach(key,x,z);
    check(t&&CITYGAME.useTarget(t)&&Number.isFinite(G.wanxinli?.hits[key]),'operate '+key);
    check(!target(key),'remove broken interaction '+key);
  }
  function* forage(key,x,z){
    stand(x,z);
    const t=CITYGAME.interactables().find(a=>a.kind==='source'&&a.ref.obj?.tray===key);
    const n=t?.ref.stock;
    check(n===3&&Interactions.reachable(t)&&CONTACT3.sight(rat.x,rat.y,t.x,t.y,t.ref.obj,1.03,t.ref.obj.anchor.y)
      &&searchSource(t.ref),'reach and open '+key);
    yield* wait(.72);
    check(t&&t.ref.stock===n-1,'normal inventory consumed '+key,t?.ref.stock);
  }

  function* workshop(){
    const desk=[221.99,24.22,86.82,220.68,23.57,85.16,57];
    enter(4,223.53,88.12);
    yield* view('5F_watches',[223.47,24.46,88.99,223.45,23.54,85.12,81]);
    yield* view('5F_workbench',desk);
    yield* view('5F_R_gate',[223.55,23.68,84.34,223.53,23.9,90.4,66]);
    yield* view('5F_R_east',[230.94,23.65,93.53,226.85,23.62,93.22,74]);
    const loss=G.pursuit.loss;
    use('watches',221.6,86.41);
    stand(223.23,87.14);
    yield* wait(.9);
    const parts=WANXINLI.parts;
    check(!parts.watches.visible&&parts.watchPieces.visible&&parts.shopOpen.visible&&
      G.pursuit.loss-loss===1600&&G.wanxinli.clockHour==null,'single workbench loss, tower still running',G.pursuit.loss-loss);
    yield* view('5F_broken',[222.98,24.54,87.66,221.33,23.02,85.81,56]);
  }
  function* route(shopOnly){
    PlayInput.clear();G.evt=null;G.evtNext=999;VisualSettings.setHour(13);
    const b=CITY3D.getBuilding(id);
    check(b?.wanxinli&&b.name==='湾心里'&&b.floors.length===6,'six-storey west arcade');
    CITYGAME.goto(203,79);stand(203.5,79.15);
    yield;
    if(shopOnly){
      yield* workshop();
      return;
    }
    const overview=[187,32,39,218,15,92,51,20];
    const dial=[221.1,30.26,75.6,223.55,30.62,85.6,48];
    const dishes=[203.37,8.86,87.56,205.47,7.43,90.05,58];
    const mechanism=[223.38,29.48,86.89,223.13,30.1,91.3,83];
    yield* view('overview',overview);
    yield* view('north',[217.3,15.6,45.2,217.8,15.8,88,58,15]);
    yield* view('arcade',[202.8,5.65,62.8,203.5,5.34,80.13,40,11.3]);
    yield* view('clock_before',dial);
    yield* view('north_door',[203.5,1.64,73.74,203.5,2.56,81,70]);
    const door=CITYGAME.interactables().find(t=>t.kind==='building'&&t.ref?.building?.id===id);
    check(door&&CITYGAME.useTarget(door),'open street door');
    yield* wait(.55);
    walk(0,1,30,true);
    check(floor(0)&&rat.y/TILE>80.35,'enter on foot',rat.y/TILE);
    walk(0,-1,30,true);
    check(!G.inBuilding&&rat.y/TILE<79.65,'exit on foot',rat.y/TILE);

    enter(0,203.5,80.5);
    check(G.npcs.some(n=>n.post?.fixture?.wanxinli==='steam'||n.post?.fixture?.wanxinli==='roll'),'market staffed');
    check(G.npcs.length>=8,'market lunch footfall',G.npcs.length);
    yield* view('1F_market',[203.5,1.87,80.72,203.5,1.31,86.6,78]);
    stand(203.5,83.57);
    yield* gameplay('market');
    yield* view('1F_steam',[205.7,1.8,80.58,207.4,1.2,82.7,60]);
    yield* view('1F_cores',[203.3,1.54,91.67,203.5,1.51,87.65,101]);
    check(!TideIndoorSystems.activeLandmark()&&!indoorRoomKind(G.inBuilding),'no generic mall attractions');
    check(TideIndoorSystems.supportAt(206.53,82.7,.13,1.01,-.4)?.top===.96,'market countertop landing');
    yield* forage('breakfast',205.827,81.66);
    approach('roll',200,81.56);approach('steam',207.4,81.56);
    for(let i=0;i<3;i++)stairs(i);
    for(let i=3;i>0;i--)stairs(i,-1);
    enter(1,203.5,80.5);
    check(G.npcs.length>=7,'print shop afternoon customers',G.npcs.length);
    yield* view('2F_court',[205.92,5.58,85.95,202.81,4.03,82.28,73]);
    yield* view('2F_print',[203.5,5.12,80.74,203.5,4.56,86.6,78]);
    yield* view('2F_press',[200.44,5.35,80.56,198.7,4.69,82.7,58]);
    approach('press',198.7,81.56);approach('ink',208.3,81.56);
    enter(2,217.6,88.25);
    check(G.npcs.some(n=>n.post?.seat?.dining),'tea guests use real seats');
    check(G.npcs.length>=13,'tea house lunchtime footfall',G.npcs.length);
    yield* view('3F_tea_house',[218.58,8.39,88.45,210.95,7.55,84.08,68]);
    yield* view('3F_plates_before',dishes);
    yield* forage('pastry',204.87,89.73);
    approach('plates',205.74,89.63);approach('cart',214.34,86.32);
    enter(3,225.42,87.95);
    yield* view('4F_tea_garden',[225.72,12.18,87.96,214.72,11.32,82.8,69]);
    yield* view('4F_G_gate',[223.55,11.68,85.46,223.53,11.9,90.4,66]);
    yield* view('4F_atrium',[206.34,12.24,86.69,203.14,9.14,83.17,72]);
    yield* view('4F_north',[227.08,12.4,87.42,235.67,11.95,85.76,79]);
    stand(214.18,100.22);
    yield* view('4F_market',[214.49,12.46,100.13,215.06,11.71,110.88,74]);
    yield* view('4F_south',[211.8,12.05,101.36,222.34,11.83,105.72,81]);
    yield* view('4F_street',[214.05,12.1,110.99,223.4,11.74,105.63,84]);
    yield* view('4F_waiting',[219.67,12.19,98.77,223.24,11.63,103.01,78]);
    yield* view('4F_link',[220.8,12.06,100.38,229.65,11.85,99.97,78]);
    yield 'plan_4F';
    const gPlan=CITYGAME.current().plan;
    check(gPlan.shopDevices.length===6&&CITYACT.listIndoor(gPlan).length>=6,'working retail fixtures in both galleries');
    check(G.npcs.length>=40,'lunch crowd in station mall',G.npcs.length);
    check(G.npcs.some(n=>n.post?.seat?.publicSeat&&!n.post.seat.dining),'use real waiting seats outside the bakery');
    const patrons=G.npcs;
    stand(214.01,90.1);
    const south=walk(0,1,205,true),east=walk(1,0,273,true);
    check(Tide.railState()?.st.id==='west-g'&&Tide.railState()?.mode==='hall'&&Math.max(south,east)<.115,
      'walk from tea garden down south arcade into G hall',[rat.x/TILE,rat.y/TILE,south,east]);
    yield* view('4F_from_train',[230.49,12.23,100.43,220.06,11.62,101.25,81]);
    const adjacent=WorldManager.concourse();
    check(adjacent&&adjacent.state.npcs===patrons&&patrons.some(n=>{
      const model=ActorModels.tracked.npcs.get(n)?.group;
      return model?.visible&&Math.abs(model.position.y-height[3])<.15&&!G.npcs.includes(n);
    }),'see the same shoppers across the G hall threshold');
    walk(-1,0,24,true);
    check(floor(3)&&G.npcs===patrons,'keep the same people when returning from the station');
    enter(3,224.02,84.08);
    approach('tea',224.02,84.08);approach('pot',218.9,87.12);
    enter(4,221.7,99.89);
    yield* view('5F_concourse',[223.96,24.41,100.96,221.1,23.44,96.49,75]);
    check(G.npcs.length>=12,'red concourse lunchtime footfall',G.npcs.length);
    check(CITYGAME.current().plan.shopDevices.length===1,'travel shop on the red platform approach');
    yield* workshop();
    yield* view('5F_passage',[224.44,23.81,87.06,230.53,23.53,86.29,75]);
    stairs(4);
    VisualSettings.setHour(13+59/60);CITYGAME.update(0);
    VisualSettings.setHour(14);CITYGAME.update(0);
    check(Number.isFinite(G.wanxinli.chimedAt)&&WANXINLI.parts.closed0.visible&&
      WANXINLI.parts.serving2.visible&&WANXINLI.parts.shopOpen.visible,'hourly chime and staggered shop hours');
    yield* wait(.12);
    check(Math.abs(WANXINLI.parts.hammer.rotation.z)>.01,'clapper swings during ordinary time signal');
    enter(5,223.34,87.22);
    yield* view('6F_before',mechanism);
    yield* view('6F_room',[226.58,29.04,86.97,222.56,29.97,91.84,76]);
    stand(223.71,90.1);
    yield* gameplay('clock');
    const parts=WANXINLI.parts,before=parts.minute.rotation.z,loss=G.pursuit.loss;
    use('weight',226.32,89.2);
    yield* wait(.91);
    check(Math.abs(parts.minute.rotation.z-before)>2&&parts.weight.position.y<27.55&&!parts.rope.visible,
      'falling weight spins the clock',[before,parts.minute.rotation.z,parts.weight.position.y]);
    use('jam',223.71,90.1);
    yield* wait(.64);
    const locked=parts.minute.rotation.z;
    use('hammer',219.27,90.54);
    yield* wait(3.2);
    yield* view('6F_after',mechanism);
    check(Math.abs(parts.minute.rotation.z-locked)<.02&&parts.jam.position.y>30&&parts.hammer.position.y<27.2,
      'gear stays locked and clapper settles',[locked,parts.minute.rotation.z,parts.hammer.position.y]);
    check(Number.isFinite(G.wanxinli?.hits.plates),'bell breaks the plates downstairs');
    check(G.pursuit.loss-loss===46100&&G.pursuit.loss===Evidence.report().accounted,
      'clock chain balances at 46100',[loss,G.pursuit.loss,Evidence.report().accounted]);
    stairs(5,-1);
    enter(2,207.4,88.1);
    yield* view('3F_plates_after',dishes);
    stand(205.74,89.63);
    check(!target('plates')&&!WANXINLI.parts.plates.visible&&WANXINLI.parts.brokenTea.visible,
      'plate damage survives floor change');
    CITYGAME.goto(203,79);
    yield* view('clock_after',dial);
    VisualSettings.setHour(20);
    yield* view('night',overview);
    check(Math.abs(WANXINLI.parts.minute.rotation.z-locked)<.02,'clock remains jammed after nightfall');

    Tide.inspectionCamera=null;Tide.editorPreview=false;
    enter(0,209,90.45);
    check(!G.npcs.some(n=>n.post?.fixture)&&G.npcs.some(n=>n.dutyHours),'night patrol after stalls close');
    yield* view('1F_closed',[203.5,1.87,80.72,203.5,1.31,86.6,78]);
    stand(205.827,81.66);
    check(CITYGAME.interactables().some(t=>t.kind==='source'&&t.ref.obj?.tray==='breakfast'&&t.ref.stock===2),
      'stock survives floor changes and closing');
    passengerLift();
    bridge(3);bridge(4);bridge(4,true);
    through(3,235.5,88.03,0,1,'hall','G north');
    through(3,228,88.03,0,1,'hall','G northwest corner');
    through(3,226.51,100.5,1,0,'hall','G west');
    through(4,220.5,100.71,0,1,'hall','R north');
    through(4,223.82,97.4,1,0,'lobby','R west');
    through(4,223.53,94.69,0,-1,'lobby','R landing');
    terraceJump(206.88,81.78,0,-1);
    terraceJump(197.76,89.53,-1,0);
    terraceJump(203.5,90.24,0,1);
    enter(3,203.5,83.2);
    for(let i=0;i<3;i++){
      check(CITYGAME.dropFloor()&&floor(2-i),'fall through shared atrium '+i);
      for(let j=0;j<120&&rat.jumpY>.2;j++)updateJump(1/60);
    }
    check(!CITYGAME.dropFloor()&&floor(0),'atrium ends inside the market');
    serviceGallery();
    VisualSettings.setHour(13);
    cornerViews();
    yield* transferViews();
    fareLines();
    yield* gateApproach('west-g');
    yield* gateApproach('west');
    yield* stationRepairs();
  }
  let play,repairing=false;
  Tide.inspect=(_,shopOnly)=>{
    rat.inv=60;
    try{
      play??=route(shopOnly);
      const result=play.next();
      shot=result.value||'';
      finished=result.done;
    }catch(e){
      errors.push(e.message+' '+String(e.stack).slice(0,480));
      finished=true;shot='';
    }
  };
  Tide.readback=()=>({count,errors:errors.splice(0),shot,finished,survey,repairing,people:G.npcs.length});
})();
