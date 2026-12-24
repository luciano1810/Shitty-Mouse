// Editor only. Use production room instancing, contact indexing, draw queue and
// shaders. Hold the view still while changing a single material input at a time.
(()=>{
  const draw=SceneSubmit.draw;
  const errors=[];
  let count=0,stage,plan,target,materials,night;
  const lens=new THREE.PerspectiveCamera(42,1.6,.02,150);
  function expect(ok,what){if(ok)count++;else errors.push(what);}
  function backdrop(wall=-.4){
    stage=new THREE.Scene();
    for(const [x,y,z,w,h,d,color] of [[1,-.06,0,50,.12,50,0xdbcfb6],[1,3,wall,50,6,.1,0x859896]]){
      const box=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color}));
      box.position.set(x,y,z);box.receiveShadow=true;stage.add(box);
    }
  }
  function roomSet(program,objs){
    const kit=interiorKit(CONTACT3,OldFixtures.kit.partFinish);
    const room=roomFurniture(kit,OldFixtures,CONTACT3,roomProps(kit));
    plan={program,objs};
    CONTACT3.beginRoom(plan);
    const build=room.buildFurnitureSteps(plan,{geos:[],texs:[],mats:[]});
    let step;
    do step=build.next();while(!step.done);
    backdrop();
    stage.add(step.value);
  }
  function build(retail){
    roomSet(retail?'retail':'storage',[0,3].map(x=>({kind:'shelf',x,y:0,w:2,h:1})));
    target=stage.getObjectByName('rack');
    if(!retail)return;
    materials=target.material.map(m=>({m,map:m.map,core:{...m.tideSurface}}));
  }
  function damage(){
    const [a,b]=plan.objs;
    const blocked=x=>CONTACT3.roomBlocked(plan,x,.51,.08);
    expect(blocked(1)&&blocked(4)&&!blocked(2.5),'shelf contacts including the aisle');
    expect(target.count===2&&target.geometry.groups.length>=3,'one instanced frame with multiple material slots');
    const key=o=>o.fragments.map(f=>Array.from(fragmentBuffer(f)).join(',')).join('/');
    const original=key(a),neighbour=key(b);
    const jar=a.fragments.find(f=>f.geometry?.name==='berry');
    const drawer=OldFixtures.anim(a),z=fragmentBuffer(jar)[14];
    drawer.set(1);
    expect(Math.abs(fragmentBuffer(jar)[14]-z-.354)<.0001&&key(b)===neighbour,'pull a single product, retaining its neighbour');
    drawer.set(0);
    expect(Math.abs(fragmentBuffer(jar)[14]-z)<.0001,'release the product back into its own slot');
    expect(CITYPARTS.extractShards(a).length>1,'shards from the loaded geometry');
    CITYPARTS.deform(a,{x:1,y:1,z:.5,dx:1,dz:0},.7,true);
    expect(key(a)!==original&&key(b)===neighbour,'dent confined to the struck shelf');
    drawer.set(.5);
    CITYPARTS.remove(a,true);
    drawer.set(0);
    expect(a.fragments.every(f=>!fragmentBuffer(f).some(Boolean))&&!blocked(1)&&blocked(4)&&key(b)===neighbour,
      'all parts vanish, neighbour retains its contents and contact');
    build(true);
    expect(key(plan.objs[0])===original&&blocked(1),'fresh room restores intact geometry from the shared template');
  }
  function furnishings(name){
    if(name==='dining'){
      roomSet('home',[
        {kind:'diningtable',x:0,y:1,w:2,h:2},
        {kind:'counter',x:-1,y:0,w:3,h:1},
        {kind:'desk',x:2,y:0,w:2,h:1}
      ]);
      const table=plan.objs[0];
      expect(table.fragments.filter(f=>f.geometry?.name==='ashChair').length===4&&
        !CONTACT3.roomBlocked(plan,1,2,.14)&&CONTACT3.roomBlocked(plan,.136,1.624,.042),
        'open under dining table, legs block movement, four seats belong to table');
      lens.position.set(2.91,1.35,4.34);lens.lookAt(1,.571,1.75);
    }else if(name==='office'){
      roomSet('office',[
        {kind:'workstation',x:0,y:0,w:2,h:1,front:1},
        {kind:'files',x:2,y:0,w:1,h:1,front:1,seed:11},
        {kind:'chair',x:1,y:1,w:1,h:1,seatX:1,seatZ:1.19,flip:true,desk:0}
      ]);
      lens.position.set(2.33,1.76,2.34);lens.lookAt(1.2,.947,.664);
    }else{
      const [desk,files,seat]=plan.objs;
      const leg=()=>CONTACT3.roomBlocked(plan,1.183,1.378,.041);
      const roll=seat.fragments.find(f=>f.geometry?.name==='casterChair');
      expect(fragmentBuffer(roll)[10]<-.99&&leg()&&!CONTACT3.roomBlocked(plan,1,1.19,.068),
        'office chair faces desk, casters touch floor and leave a gap between them');
      const ride=moveRoomFurniture(plan,seat,1,1.19,Math.PI);
      ride.move(3,2,Math.PI/2);
      expect(!leg()&&CONTACT3.roomBlocked(plan,3.179,2.183,.04)&&Math.abs(placedBuffer(roll)[12]-3)<.001,
        'slide and rotate caster contact and render instance across grid cells');
      ride.release();
      CITYPARTS.remove(desk,true);
      expect(desk.fragments.every(f=>!fragmentBuffer(f).some(Boolean))&&fragmentBuffer(roll)[10]<-.99&&leg()&&
        files.fragments.every(f=>fragmentBuffer(f).some(Boolean)),'workstation body and monitor leave together, seat and files remain');
      roomSet('home',[{kind:'chair',x:0,y:0,w:1,h:1}]);
      lens.position.set(1.19,.751,1.61);lens.lookAt(.5,.461,.5);
    }
  }
  function groceries(){
    backdrop();
    const cold=OldFixtures.template('freezer',4,1,false,true);
    const counter=OldFixtures.template('counter2',3,1,false,true);
    cold.position.set(0,0,.48);counter.position.set(-.33,0,2.7);
    stage.add(cold,counter);
    lens.position.set(2.6,2.1,4.97);
    lens.lookAt(0,.63,1.83);
    expect(cold.getObjectByName('iceBox')&&counter.getObjectByName('till'),'cold case and checkout from old-town recipes');
  }
  let solids;
  function storefront(name){
    const original=name==='store-old',outside=name==='store';
    const frames=[],l=0,i=4;
    const {s,x,z}=newBayShops.store(l,i);
    const y=newBayFrame.heights[l+2]+.038;
    stage=new THREE.Scene();
    const k=new TIDE_KIT.Kit(stage,0);
    Tide.prefs.classicModels=original;
    BAY_INTERIORS.shop(k,l,i,(...args)=>frames.push(args));
    Tide.prefs.classicModels=false;
    k.finish();
    if(original)solids=JSON.stringify(frames);
    else expect(JSON.stringify(frames)===solids,'shop window, aisle and vending device clearance unchanged');
    const local=(u,h,v)=>new THREE.Vector3(x+s*v,y+h,z-s*u);
    lens.position.copy(outside?local(-1.39,1.53,10.49):local(.35,1.43,4.86));
    lens.lookAt(outside?local(.13,1.59,4.41):local(0,1.02,-.56));
  }
  function windowDisplay(){
    const b=CITY3D.getBuilding(TIDE_MARINA_FORM.id);
    const p=RoomDamage.roomPlan(FloorPlans.generate(b,0));
    stage=new THREE.Scene();
    stage.add(CI3.build(b,p).group);
    const glass=[...p.panels.values()].find(o=>o.fragments.some(f=>f.geometry?.name==='glider'));
    const x=glass.tx+.5,z=glass.tz+.5;
    lens.position.set(x+.6,p.floorY+1.34,z+2.78);
    lens.lookAt(x,p.floorY+1.07,z);
    expect(glass.fragments.some(f=>f.geometry?.name==='paneRail'),'vitrine hardware belongs to the transparent panel');
  }
  let pair;
  function ratStudy(name){
    if(!pair){
      pair=[true,false].map(classic=>{
        Tide.prefs.classicModels=classic;
        const rig=playerModel('rat'),find=n=>rig.group.getObjectByName(n);
        return {rig,joints:[...rig.feet.soles,find('rat:coat'),find('rat:face'),find('jaw'),find('nose')]};
      });
      const body=pair[1].rig.feet.shell[0];
      expect(body.geometry.lods.length===3&&body.material[0].tideSurface.family===SURFACE3.codes.fur,
        'rat material uses the original weather response and three surface levels');
    }
    const pose=name.slice(4);
    if(pose!=='old'&&pose!=='close'){
      const input={x:rat.x,y:rat.y,vx:pose==='run'?224:0,vy:0,ang:0,slipT:pose==='slip'?.24:0};
      const origin=new THREE.Vector3(rat.x/TILE,CITYGAME.groundYAt(rat.x,rat.y),rat.y/TILE);
      const frames={idle:27,duck:21,leap:25,run:22,slip:32,lookAround:46};
      const rest=new THREE.Vector3(),now=new THREE.Vector3();
      let drift=0,outline=0;
      for(const {rig} of pair)rig.preview(pose);
      for(let i=0;i<frames[pose];i++){
        for(const {rig} of pair){
          const root=rig.group;
          root.position.copy(origin);root.rotation.set(0,0,0);
          rig.update(input,1/60);
          CONTACT3.fitStreet(root,rig.feet);
          rig.fitTail(CONTACT3.fitTail);
          root.position.sub(origin);
          root.updateMatrixWorld(true);
        }
        const [before,after]=pair;
        for(let j=0;j<before.joints.length;j++){
          rest.setFromMatrixPosition(before.joints[j].matrixWorld);
          now.setFromMatrixPosition(after.joints[j].matrixWorld);
          drift=Math.max(drift,now.distanceTo(rest));
        }
      }
      const boxes=pair.map(({rig})=>{
        const bb=new THREE.Box3(),p=new THREE.Vector3();
        for(const o of rig.feet.shell){
          const a=o.geometry.attributes.position;
          for(let i=0;i<a.count;i++)bb.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld));
        }
        return bb;
      });
      for(const v of ['min','max'])outline=Math.max(outline,boxes[0][v].distanceTo(boxes[1][v]));
      expect(drift<.001&&outline<.001,pose+' joint and support envelope drift '+drift+' / '+outline);
      console.log('rat '+pose+' joint and silhouette delta in mm '+(drift*1000).toFixed(3)+' '+(outline*1000).toFixed(3));
    }
    backdrop(-1.2);
    const side=pose==='run'||pose==='leap';
    const group=pair[pose==='old'?0:1].rig.group;
    stage.add(group);
    if(pose==='close'){
      lens.position.set(.273,.19,.443);
      lens.lookAt(0,.138,.161);
    }else{
      lens.position.set(...(side?[1.13,.31,.139]:[.511,.271,.491]));
      lens.lookAt(0,side?.151:.123,side?-.117:.026);
    }
  }
  function uniform(name){
    backdrop(-1.4);
    const shop=name==='outfit';
    const id=shop?'cap':'helmet';
    const look={seed:23,shirt:shop?'#3b766d':'#243858',top:shop?'apron':'jacket',
      hatKind:id,hat:shop?'#1f6151':'#f6b62c'};
    const a=RIGHUMAN.create(look),b=RIGHUMAN.create(look);
    const wear=actor=>actor.group.getObjectByName(id);
    const shell=actor=>wear(actor).material[wear(actor).geometry.groups[0].materialIndex];
    const standing={state:'walk',walkSpeed:0};
    for(let i=0;i<36;i++)a.update(standing,1/60);
    stage.add(a.group);
    expect(wear(a).parent===a.joints.head&&(!shop||a.group.getObjectByName('workApron').parent===a.joints.upper),
      id+' and clothes mounted on original joints');
    const original=shell(a).color.clone();
    b.update({...standing,charred:true},1/60);
    expect(wear(a).geometry===wear(b).geometry&&shell(b).color.r<original.r*.2&&shell(a).color.equals(original),
      id+' burn state stays on the wearer');
    let freed=0;
    const released=()=>freed++;
    for(const item of [wear(a).geometry,shell(a),shell(b)])item.addEventListener('dispose',released);
    b.dispose();
    expect(freed===1,id+' releases only the individual material');
    for(const item of [wear(a).geometry,shell(a),shell(b)])item.removeEventListener('dispose',released);
    lens.position.set(...(shop?[.52,1.46,1.46]:[-.32,1.81,.67]));
    lens.lookAt(0,shop?1.406:1.61,0);
  }
  function doorStudy(){
    backdrop(-1.6);
    const rig=entryDoor();
    stage.add(rig.group);
    const shop=CITY3D.allBuildings.find(b=>BuildingDoors.doorSpec(b).style==='cafe_french');
    rig.place(shop,0,0,0,1);
    rig.leafOwner={broken:false};
    rig.pose(.36);
    const plate=rig.group.getObjectByName('greeting'),pane=rig.colliders[0];
    const p=plate.parent.localToWorld(new THREE.Vector3(plate.position.x,0,0));
    expect(pane.visible&&pane.dyaw>0&&Math.hypot(pane.lx-p.x,pane.lz-p.z)<.001,
      'plate swings on the same hinge as the door collider');
    rig.leafOwner.broken=true;
    rig.pose(.36);
    expect(!plate.parent.visible&&rig.colliders.every(c=>!c.visible),'hardware removed with broken leaves');
    rig.leafOwner.broken=false;
    rig.pose(.36);
    lens.position.set(-.75,1.49,2.07);lens.lookAt(-.19,1.26,-.18);
  }
  let pane;
  function oldWindow(name){
    stage=R3.scene;
    const frames=stage.getObjectByName('bayWindow');
    const data=frames.instanceMatrix.array.subarray(16);
    if(name==='sash'){
      const x=data[12],y=data[13],z=data[14],nx=data[8],nz=data[10];
      W3.nearWindows(x,z,it=>{
        if(Math.hypot(it.wx-x,it.wz-z)<.001)pane=it;
      });
      lens.position.set(x+nx*1.79+nz*.28,y+.15,z+nz*1.79-nx*.28);
      lens.lookAt(x,y-.06,z);
      return;
    }
    W3.blast(pane.wx,pane.wz,.25,1,G.t);
    const glass=stage.getObjectByName('w3:windowBroken');
    const glassVisible=()=>glass.instanceMatrix.array[pane.idx*16+5]!==0;
    expect(pane.shattered&&glassVisible()&&data[5]!==0,'broken glass retains frame');
    MAP[0].grid[pane.y][pane.x]='y';
    W3.invalidateWalls();W3.sync(0);
    expect(!glassVisible()&&!data.subarray(0,16).some(Boolean)&&data.subarray(16).some(Boolean),
      'wall breach clears the frame, sill and broken glass but not neighbouring frames');
  }
  function pavement(){
    backdrop(-1.65);
    for(const [kind,w,x,z] of [['bench',2,-.24,0],['trash',1,1.274,.02],
      ['hydrant',1,2.061,.32],['tree',1,-1.694,-.44]]){
      const g=OldFixtures.template(kind,w,1,true);
      g.position.set(x,0,z);stage.add(g);
    }
    lens.position.set(2.39,1.08,3.62);
    lens.lookAt(.45,.735,0);
    // 镜头移动时档内数量保持不变，成员交换。侧边已拆除的实例不可再次出现。
    const part=KerbModels.model('standpipe');
    const row=new THREE.InstancedMesh(part.geometry,part.material,3);
    for(let i=0;i<3;i++){
      row.setMatrixAt(i,new THREE.Matrix4().makeTranslation(i*42,0,0));
      row.setColorAt(i,new THREE.Color().setRGB(1,i/2,0));
    }
    const tier=x=>{
      const eye=lens.clone();
      eye.position.set(x,.4,1.02);
      let shown=0,near;
      ModelProjection.draw(row,eye,(mesh,g,b)=>{
        shown+=b.count;
        if(g===part.geometry)near=b;
      });
      return shown===2&&near.instanceMatrix.array[12]===x&&near.instanceColor.array[1]===x/84;
    };
    row.setMatrixAt(2,new THREE.Matrix4().makeScale(0,0,0));
    expect(tier(0)&&tier(42)&&tier(0),'unchanged counts, new members keep correct tint, pose and damaged slot');
  }
  function wheels(name){
    backdrop(-3.3);
    const spec={R:.332,tire:.223,track:.76,axles:[-1.12,-.43,1.133]};
    const p={x:.1,y:.361,z:.161,yaw:-.47,slope:.12,roll:-.177},scale=1.06,turn=-.27,roll=1.61;
    lens.position.set(3.82,1.16,2.57);lens.lookAt(.15,.69,.03);
    if(name==='axles-batch'){
      const batch=trafficWheels(stage,1);
      batch.begin();
      batch.add(lens,spec,p.x,p.y,p.z,p.yaw,p.slope,p.roll,scale,roll,turn);
      batch.finish();
    }else{
      const m=RoadModels.wheelBatch(spec.axles.length*2);
      RoadModels.writeWheels(m,spec,roll,turn);
      m.castShadow=false;
      m.scale.setScalar(scale);
      ImpactModels.place(m,p);
      stage.add(m);
    }
  }
  function sprinkler(){
    backdrop(-3.95);
    const a=WorldScene.makeWaterTruckMesh(),b=WorldScene.makeWaterTruckMesh();
    const {wheelMesh,wheel}=a.truck.userData;
    a.rollWheels(wheel.R*Math.PI/2);
    expect(wheelMesh.count===wheel.axles.length*2&&Math.abs(wheelMesh.instanceMatrix.array[5])<.001&&
      b.truck.userData.wheelMesh.instanceMatrix.array[5]>.1,'original wheel batch spins independently on each sprinkler');
    a.spray.visible=false;stage.add(a);
    lens.position.set(-3.82,1.32,4.08);lens.lookAt(0,.86,.391);
  }
  function scooter(name){
    backdrop(-2.3);
    const fallen=name==='scooter-fallen';
    const bike=makeEbikeMesh(fallen?'blue':'yellow');
    const spec=RoadFleet.dimensions.ebike;
    const shell=ImpactModels.hull(bike);
    const p={};
    stage.add(bike);
    if(fallen){
      bike.lid.rotation.x=-1.65;
      let gap=0;
      for(const roll of [0,.33,.68,1.04,1.245,1.42]){
        VehicleSupport.lean(p,0,0,0,roll,spec,shell,()=>0);
        ImpactModels.place(bike,p);
        bike.updateMatrixWorld(true);
        const v=new THREE.Vector3();
        let min=Infinity;
        bike.traverse(m=>{
          if(!m.isMesh)return;
          const a=m.geometry.attributes.position;
          for(let i=0;i<a.count;i++)min=Math.min(min,v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).y);
        });
        gap=Math.max(gap,Math.abs(min));
      }
      expect(gap<.005,'scooter chassis, tyres and open lid stay on the ground, max error '+gap);
      lens.position.set(-1.43,1.44,2.13);lens.lookAt(0,.194,0);
      return;
    }
    const human=RIGHUMAN.create({seed:42,shirt:'#ffc333',hatKind:'helmet',hat:'#ffc333',top:'jacket',phone:true,scale:.98});
    stage.add(human.group);
    const n={},eb={type:'ebike',rider:n,roadPose:p,heading:0};
    const point=new THREE.Vector3();
    let miss=0;
    for(const bank of [.18,0]){
      VehicleSupport.lean(p,0,0,0,bank,spec,shell,(x,z)=>bank*z+.12*Math.abs(bank));
      ImpactModels.place(bike,p);
      DeliveryRide.board(eb,n,TILE);
      for(let i=0;i<30;i++)human.update(n,1/60);
      human.group.position.set(n.x/TILE,n.vehicleSeat.y,n.y/TILE);
      VehicleFrame.face(human.group,bike,eb.heading);
      const {legs,leftElbow,rightElbow}=human.joints;
      const {grip,foot}=spec.saddle;
      for(const [i,elbow] of [leftElbow,rightElbow].entries()){
        bike.worldToLocal(elbow.localToWorld(point.set(0,-.3,.07)));
        miss=Math.max(miss,Math.hypot(Math.abs(point.x)-grip.x,point.y-grip.y,point.z-grip.z));
        bike.worldToLocal(legs[i].ankle.localToWorld(point.set(0,-.085,0)));
        miss=Math.max(miss,Math.hypot(point.y-foot.y,point.z-foot.z));
      }
    }
    expect(miss<.006,'slope, bank, rider grips and footrest, max error '+miss);
    lens.position.set(2.87,1.298,2.073);lens.lookAt(0,.875,0);
  }
  function sample(name){
    if(name==='pavement')return pavement();
    if(name.startsWith('axles-'))return wheels(name);
    if(name==='sprinkler')return sprinkler();
    if(name==='scooter'||name==='scooter-fallen')return scooter(name);
    if(name==='outfit'||name==='helmet')return uniform(name);
    if(name==='tea-door')return doorStudy();
    if(name==='sash'||name==='sash-open')return oldWindow(name);
    if(name.startsWith('rat-'))return ratStudy(name);

    if(['dining','office','chair'].includes(name))return furnishings(name);
    if(name==='groceries')return groceries();
    if(name.startsWith('store'))return storefront(name);
    if(name==='vitrine')return windowDisplay();
    if(name==='shelf-old'||name==='shelf')build(name==='shelf');
    if(name==='slots'){
      expect(target._tideBatch.length===target.geometry.groups.length&&
        target._tideBatch.every(e=>e.instCount===2),'each material slot actually submitted for both instances');
      const tiers=new Set();
      for(const d of [2.5,12,70]){
        lens.position.set(1,1,d);
        ModelProjection.draw(target,lens,(mesh,geometry)=>tiers.add(geometry));
      }
      expect(tiers.size===target.geometry.lods.length,'projected size selects all shelf levels');
      damage();
      return;
    }
    night=name==='shelf-night';
    const close=name.startsWith('detail');
    lens.position.set(...(close?[1.32,1.055,1.57]:[1.94,1.27,3.26]));
    lens.lookAt(1,close?.993:.85,.58);
    if(!materials)return;
    for(const {m,map,core} of materials){
      m.map=name==='detail-no-color'?null:map;
      m.tideSurface={...core};
      if(name==='detail-no-normal'||name==='detail-cel')m.tideSurface.normal=0;
      if(name==='detail-no-roughness'||name==='detail-cel')m.tideSurface.rough=0;
      if(name==='detail-no-ao'||name==='detail-cel')m.tideSurface.ao=0;
      m.needsUpdate=true;
    }
  }
  SceneSubmit.draw=(...args)=>{
    if(!stage)return draw(...args);
    draw(stage,lens);
    Object.assign(Tide.lighting,{dir:[-.76,.48,.43],light:night?.12:1.95,
      day:night?0:1,night:night?1:0,cloud:0,wet:0,flash:0,room:.68,
      ambient:night?[.2,.32,.47]:[.84,.73,.60],hemi:night?[.19,.32,.56]:[.86,.89,.97],
      lights:night?[[1,1.55,1,.97,.73,.45,1.35,3,0,0,0,0]]:[]});
  };
  Tide.inspect=name=>{
    try{sample(name);}
    catch(e){errors.push(name+' '+e.message+' '+e.stack);}
  };
  Tide.readback=()=>({count,errors:errors.splice(0)});
})();
