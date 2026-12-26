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
    const tenant=newBayShops.store(l,i);
    BAY_INTERIORS.shop(k,l,i,(...args)=>frames.push(args),original?{...tenant,market:false}:tenant);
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
  // 这份早期轮廓只供资产取景器校对骨架。游戏不再编译、装配对照模型。
  function archivedRat(){
    const {rand,addPart,meshOf,matFur}=RIG;
    const {loft}=FORM3,S=Math.sin;
    const {sat,tint,rgb,hoodCol,hoodDeep,light,bellyTint}=RatCoat;
    const muzzleSilver=rgb('#bfc3cb'),head=[];
    const bell=(a,r)=>Math.exp(-((a/r)**2));
    const body=[];
    // 更圆润饱满的梨形身躯：宽臀软腹、厚实肩颈无缝衔接圆润头颅。
    const rows=[
      [-.226,.014,.016,0,.090],[-.220,.045,.048,0,.093],[-.207,.068,.070,0,.100],
      [-.188,.086,.086,0,.107],[-.160,.100,.098,0,.112],[-.124,.106,.102,0,.115],
      [-.088,.105,.100,0,.116],[-.048,.100,.096,0,.114],[-.012,.095,.092,0,.112],
      [.020,.091,.090,0,.112],[.050,.089,.088,0,.113],[.074,.087,.087,0,.115],
      [.094,.086,.086,0,.117],[.114,.084,.085,0,.119],[.134,.081,.083,0,.121],
      [.154,.076,.078,0,.123],[.174,.065,.067,0,.124],[.192,.044,.046,0,.125]
    ];
    addPart(body,RIG.trunk(rows,56,1,(i,x,y,j)=>{
      const grain=(rand(i*73+j*97+1)-.5)*.024;
      // 柔和圆滑的蓝灰头巾披肩（胸前微垂如小斗篷，背脊收出柔顺的蓝灰短背纹）。
      const shoulder=sat((i-10.0-.52*y+.82*bell(y+.18,.58))*1.8);
      const stripe=sat((.40+.05*S(i*1.0)+.14*bell(i-6.4,1.9)-Math.abs(x+.04*S(i*.5)))*2.4)
        *sat(y*2.8)*sat((i-3.2)*1.4);
      const hood=Math.max(stripe,shoulder*sat((y+.72)*4.5));
      const base=tint(light,bellyTint,sat((-y-.18)*1.1));
      const grey=tint(hoodCol,hoodDeep,sat(y*.55+.20));
      return tint(base,grey,hood,.98+grain+y*.028);
    },.42),'#ffffff');
    const bodyMesh=meshOf(body,matFur());
    // 圆润乖巧的花枝鼠脸颊：后颅与脸颊饱满蓬松，吻端柔和收拢出浅银白小胡须垫。
    const mask=loft('z',[
      [-.028,.066,.064,0,.002],[-.002,.079,.075,0,.006],[.026,.087,.081,0,.009],
      [.054,.090,.082,0,.011],[.080,.088,.078,0,.011],[.100,.082,.072,0,.009],
      [.116,.073,.064,0,.007],[.131,.064,.056,0,.004],[.145,.056,.048,0,.001],
      [.158,.049,.042,0,-.002],[.170,.043,.036,0,-.004],[.181,.036,.030,0,-.005],
      [.190,.028,.023,0,-.004],[.196,.019,.016,0,-.003],[.199,.011,.010,0,-.002]
    ],56,1,(i,x,y,j)=>{
      const grain=(rand(j*39+61*i+3)-.5)*.022;
      const crown=tint(hoodCol,hoodDeep,sat(y*.65+.15)*sat((10-i)*.15));
      // 吻端与胡须垫逐渐过渡为浅银白绒毛，衔接粉嫩小鼻尖。
      const snoutMix=sat((i-9.2)/4.5)*sat(.92-y*.55);
      const face=tint(crown,muzzleSilver,.82*snoutMix);
      const chin=sat((-.68-y+.08*S(i*.5))*4.2)+sat((i-11.8)/2.8)*sat((-y+.08)*2.0)*.55;
      return tint(face,light,chin,.98+grain+.035*y);
    });
    const p=mask.attributes.position;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const cheek=bell(z-.162,.026)*bell(y+.012,.024);
      const jowl=bell(z-.065,.046)*bell(y+.016,.036);
      const socket=bell(z-.115,.020)*bell(y-.028,.018);
      p.setXYZ(i,x*(1+.13*cheek+.07*jowl-.055*socket),y-.0018*cheek,z);
    }
    mask.computeVertexNormals();
    FORM3.spherize(mask,.30,.025);
    addPart(head,mask,'#ffffff');
    const headMesh=meshOf(head,matFur());
    return {bodyMesh,headMesh};
  }
  function studyRig(original){
    if(!original)return playerModel('rat');
    const mesh=FancyRatModels.mesh,{bodyMesh,headMesh}=archivedRat();
    FancyRatModels.mesh=id=>id==='hoodedCoat'?bodyMesh:id==='blueMask'?headMesh:mesh(id);
    try{return playerModel('rat');}
    finally{FancyRatModels.mesh=mesh;}
  }
  let pair;
  function ratStudy(name){
    if(!pair){
      pair=[true,false].map(classic=>{
        const rig=studyRig(classic),find=n=>rig.group.getObjectByName(n);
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
    const all=frames.instanceMatrix.array;
    let id=1;
    while(id<frames.count&&!all[id*16+5])id++;
    const data=all.subarray(id*16);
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
  // Only loaded by the disposable editor project. Isolated subjects use the
  // same material slots and draw queue. District shots use the live scene.
  let rain=false,study,block,report,tank;
  function look(eye,aim){
    lens.position.set(...eye);lens.lookAt(...aim);lens.updateMatrixWorld(true);
  }
  // The precipitation volume ordinarily follows the player. Align its
  // anchor with the detached editor lens while WX3 writes this frame only.
  const weatherUpdate=WX3.update;
  const anchor=new THREE.Vector3(),rotation=new THREE.Quaternion();
  WX3.update=(dt,state)=>{
    if(stage!==R3.scene||!Tide.editorPreview)return weatherUpdate(dt,state);
    const cam=WX3.camera();
    anchor.copy(cam.position);rotation.copy(cam.quaternion);
    cam.position.copy(lens.position);cam.quaternion.copy(lens.quaternion);
    try{return weatherUpdate(dt,state);}
    finally{cam.position.copy(anchor);cam.quaternion.copy(rotation);cam.updateMatrixWorld(true);}
  };
  const envelopeShots={
    parkade:b=>b.kind==='parking',
    arcade:b=>b.raw.complex,
    works:b=>b.kind==='factory',
    bureau:b=>b.cat==='office'&&b.tiers.length===1,
    stepback:b=>b.tiers.length>1&&!b.raw.complex,
    retail:b=>b.cat==='shop'&&!b.raw.complex
  };
  function streetFacade(name,view){
    if(view==='near'){
      block=CITY3D.allBuildings.map(raw=>CB3.buildingAt(raw.id)).filter(b=>
        b&&!b.replaced&&!b.raw.legacy&&envelopeShots[name](b))
        .sort((a,b)=>Math.abs(a.height-13)-Math.abs(b.height-13))[0];
      if(!block)throw new Error('no '+name+' building registered');
      CB3.prewarm(block.cx,block.cz,0);
      expect(block.lod0Built&&block.shell?.children.length>0,'detail at '+block.id);
      console.log('[frontage] '+name+' '+block.id+' floors='+block.floorCount+' tiers='+block.tiers.length);
    }
    if(!block)return;
    const {entranceEdge:e,front:p,cx,cz,height:h,w,d}=block;
    const eye=(x,z,r,y,u)=>[x+e.nx*r+e.nz*u,y,z+e.nz*r-e.nx*u];
    if(view==='mid'||view==='far'){
      const far=view==='far',s=Math.max(w,d,h,12);
      lens.fov=Math.min(46,(far?.26:.85)*s);
      lens.updateProjectionMatrix();
      return look(eye(cx,cz,far?282:91,(far?176:57)+h*.62,far?108:39),[cx,h*.53,cz]);
    }
    if(view==='deck'){
      if(name==='arcade')return look([cx+1,h+9,cz+4],[cx,h,cz]);
      if(name==='stepback')return look(eye(e.mx,e.mz,5,block.tiers[0].y1+4.2,4),
        [e.mx,block.tiers[0].y1,e.mz]);
      return look(eye(p.x,p.z,1.8,1.52,.19),[cx,1.39,cz]);
    }
    look(eye(p.x,p.z,6.4,2.04,2.25),[p.x,Math.min(2.64,h*.58),p.z]);
  }
  function district(name,view){
    if(G.inBuilding)CITYGAME.leaveBuilding();
    Tide.editorPreview=true;Tide.inspectionCamera=lens;
    stage=R3.scene;
    WX.set(rain?'rain':'clear',{instant:true});
    VisualSettings.setHour(night?21.35:10.7);
    if(envelopeShots[name])return streetFacade(name,view);
    const frame=(at,eye,mid,far)=>{
      look(view==='mid'?mid:view==='far'?far:eye,at);
    };
    if(name==='booth'||name==='breakfast'||name==='plaza'){
      const {x,z,foodX,foodZ}=OpeningScene.BOOTH;
      if(name==='plaza'){
        const m=OpeningScene.EAST_PLAZA;
        if(view==='near'){
          CITYGAME.goto(m.x,m.z-1.85);
          if(!R3.scene.getObjectByName('story:east_plaza_station'))
            OldTownStage.plaza(m,CITYGAME.groundYAt(m.x*TILE,m.z*TILE),()=>{});
        }
        return frame([m.x,1.16,m.z],[m.x-1.3,1.32,m.z-3.41],[m.x+3,2.42,m.z-7],[m.x+7,9,m.z-14]);
      }
      if(view==='near'){
        CITYGAME.goto(x+1.87,z-1.04);
        if(!OpeningScene.built)OpeningScene.update(0);
        const group=stage.getObjectByName('story:opening_booth');
        expect(!!group?.getObjectByName('story:opening_easel'),'active story easel');
      }
      if(name==='breakfast')return frame([foodX,.79,foodZ],[foodX+.72,1.41,foodZ-1.94],
        [foodX+1.51,1.72,foodZ-4.8],[foodX-7.3,6.1,foodZ-5.24]);
      if(view==='toppled'){
        expect(OpeningScene.built&&!OpeningScene.knocked,'first contact with the sales booth');
        OpeningScene.use({kind:'openingBooth'});
        return look([x-.36,1.49,z-3.24],[x-.52,.57,z-.39]);
      }
      if(view==='low')return look([x-.32,.317,z-2.17],[x-.37,.589,z]);
      return frame([x-.434,.688,z],[x-.65,1.158,z-2.29],[x+1.13,1.57,z-5.25],[x+7.56,6.46,z-5.42]);
    }
    if(name==='airport'){
      const at=(x,y,z)=>{const [u,v]=TIDE_SITE.world(x,z);return [u,y,v];};
      return frame(at(34,6,0),at(45,9,-23),at(59,19,-42),at(88,58,-102));
    }
    if(name==='marina'){
      const {x0:x,y0:z}=TIDE_MARINA_FORM;
      return frame([x+37,6,z+39],[x+49,5,z+55],[x+67,21,z+86],[x+95,65,z+144]);
    }
    if(name==='patrol'){
      const [x]=TIDE_SITE.plant.gate,z=149.2;
      if(view==='near'){
        tank=PURSUIT_ART.create({role:'tank'});
        tank.group.position.set(x,CITYGAME.groundYAt(x*TILE,z*TILE)+.012,z);
        stage.add(tank.group);
      }
      const firing=view==='firing';
      tank.update({ang:0,turretAng:firing?-.25:.18,trackDist:1.711,
        recoil:firing?.81:0,pitchKick:firing?.44:0,muzzleT:firing?.054:0},1/60);
      if(firing)return look([x+7.3,1.81,z+5.2],[x+.41,1.36,z+1.23]);
      return frame([x,1.23,z+.38],[x+5.03,1.29,z+6.98],[x+8,4.87,z+13],[x-15,12,z+29]);
    }
    if(name==='plant'){
      const [x,z]=TIDE_SITE.plant.gate;
      return frame([x,3.1,144],[x+6,3.43,155],[x+17,18,176],[x+64,65,211]);
    }
    if(name==='yard'){
      const {x,z}=CITY3D.worksite.gate;
      return frame([x,6,z+12],[x-5,7,z-11],[x+21,28,z-42],[x+68,63,z-89]);
    }
    if(name==='viaduct'){
      const {x,z,y}=CITY3D.highways.flatMap(h=>h.piers||[]).find(p=>p.y>=4.8&&!CITY3D.isSea(p.x,p.z));
      return frame([x,y*.64,z],[x+6,1.63,z+7],[x+20,y+9,z+21],[x-71,55,z+33]);
    }
    if(name==='coast'){
      const {x,z}=TIDE_SITE.offshore;
      return frame([x+17,1.1,130],[x+21,4.9,137],[x+32,13,153],[x+48,42,z+76]);
    }
    if(name==='bay'){
      const {x,z}=newBayTree;
      return frame([x,5,z],[x+4,4,z+13],[x+27,21,z+49],[x+87,64,z+103]);
    }
    if(name==='rail'){
      const h=CITY3D.stations.find(h=>h.id==='marina');
      const {x,z}=h;
      return frame([x,8,z],[x-19,19,z-25],[x-37,34,z-51],[x+86,69,z+92]);
    }
    if(!block){
      tank?.group.removeFromParent();
      const choices=CITY3D.allBuildings.map(b=>CB3.buildingAt(b.id)).filter(b=>
        b&&!b.raw.complex&&!b.replaced&&!b.raw.legacy&&b.cat==='residential'&&
        b.floorCount>=2&&b.w>=6&&b.d>=6&&b.poly.length===4);
      block=choices.sort((a,b)=>Math.abs(a.height-10)-Math.abs(b.height-10))[0];
      CB3.rooftop(block.id);
      const wall=block.shell.getObjectByName('cb3-wall:'+block.id);
      const glass=block.shell.getObjectByName('cb3-windows:'+block.id);
      const {position:p,normal:n}=glass.geometry.attributes;
      const V=THREE.Vector3;
      let open=0,total=0;
      for(let i=0;i<p.count;i+=4){
        const normal=new V().fromBufferAttribute(n,i);
        const center=new V().fromBufferAttribute(p,i).lerp(new V().fromBufferAttribute(p,i+2),.5);
        if(center.y<3.2)continue;
        total++;
        const ray=new THREE.Raycaster(center.addScaledVector(normal,.3),normal.negate(),0,.34);
        if(!ray.intersectObject(wall,false).length)open++;
      }
      expect(total>0&&open===total,'open window centres through the wall mesh '+open+'/'+total);
      console.log('[atelier] '+block.id+' '+open+'/'+total+' upper windows clear, wall tris '+wall.geometry.index.count/3);
    }
    const {cx:x,cz:z,x0,height:h,d,raw}=block;
    if(view==='roof')return look([x-3.14,h+2.09,z+3.34],[x-.88,h+.67,z+.26]);
    if(view==='terrace')return look([x-14,h+18,z+15],[x,h+.95,z]);
    if(view==='front'){
      const e=block.entranceEdge,p=block.front;
      return look([p.x+e.nx*8.8+e.nz*3,3.3,p.z+e.nz*8.8-e.nx*3],[p.x,3.47,p.z]);
    }
    if(view==='jamb')return look([x0-1.65,4.44,z+1.85],[x0,4.81,z]);
    if(view==='broken'||view==='inside'||view==='roomcorner'||view==='settled'){
      const j=Math.floor(z);
      if(view==='broken'){
        rat.inv=60;rat.x=(x0-1.1)*TILE;rat.y=(j+.5)*TILE;rat.hero='capybara';
        for(const a of [j,j-1]){
          let hit=false;
          for(let n=0;n<8&&!hit;n++)hit=CITYBREACH.hit(raw,raw.x0,a,8,false,true,1);
          expect(hit,'production breach '+block.id+' level 1 at '+a);
        }
        CITYBREACH.update();
      }
      if(view==='roomcorner'){
        lens.fov=72;lens.updateProjectionMatrix();
        return look([x0+1.18,4.56,j-.51],[x0+3.26,4.02,j+2.58]);
      }
      if(view==='inside'){
        lens.fov=61;lens.updateProjectionMatrix();
        return look([x0+.17,4.48,j+.11],[x0+3.46,4.11,j+.64]);
      }
      return look([x0-3.8,4.29,j+1.49],[x0+.82,4.81,j]);
    }
    if(view==='mid'||view==='far'){
      lens.fov=view==='mid'?18:13;
      lens.updateProjectionMatrix();
    }
    frame([x0,4.21,z],[x0-6.2,3.31,z+3.76],[x0-94,61,z+34],[x0-305,187,z+85]);
  }
  function proof(name,view){
    if(report)errors.push('view not submitted: '+report);
    Tide.redraw=true;
    night=view==='night';rain=view==='rain';report=name+'-'+view;
    lens.fov=42;
    lens.far=650;lens.updateProjectionMatrix();
    if(envelopeShots[name]||['booth','breakfast','plaza','airport','coast','marina','bay','rail','plant','yard','viaduct','house','patrol'].includes(name))return district(name,view);
    if(view==='near'){
      Tide.editorPreview=false;Tide.inspectionCamera=null;
      const existing={dining:2.4,groceries:3.4,store:5,pavement:4,outfit:2,scooter:2.5,'rat':.67,'sash':1};
      let depth=existing[name];
      if(depth)sample(name==='rat'?'rat-idle':name);
      else{
        backdrop(-8);
        const aim=(eye,at)=>{
          look(eye,at);
          depth=lens.position.distanceTo(new THREE.Vector3(...at));
        };
        if(name==='capybara'||name==='hamster'){
          const model=playerModel(name),group=model.group;
          stage.add(group);model.preview('idle');
          const input={x:rat.x,y:rat.y,ang:0,vx:0,vy:0};
          for(let j=0;j<22;j++)model.update(input,1/60);
          const bounds=new THREE.Box3().setFromObject(group);
          const centre=bounds.getCenter(new THREE.Vector3()),r=bounds.getSize(new THREE.Vector3()).length()*.88;
          group.position.y-=bounds.min.y;
          centre.y-=bounds.min.y;
          aim([centre.x+.99*r,centre.y+.38*r,centre.z+.86*r],centre.toArray());
        }else if(name==='tank'){
          tank=PURSUIT_ART.create({role:'tank'});
          stage.add(tank.group);
          tank.update({ang:0,turretAng:.24,trackDist:1.235},0);
          const find=n=>tank.group.getObjectByName('tank:'+n);
          for(const part of ['hull','rollers','links','armour','mantlet','tube']){
            const m=find(part);
            expect(m?.geometry.lods.length===3&&m.geometry.lods.every(level=>
              level.geometry.attributes.position.array.every(Number.isFinite)),part+' finite model with three levels');
          }
          expect(find('rollers').count===12&&find('links').count>80,'paired tracks and road wheels');
          expect(Math.abs(find('turret').rotation.y+.24)<.001,'independent tank turret');
          aim([5.18,3.22,6.77],[0,1.33,.48]);
        }else if(name.startsWith('vignette')){
          const kind=name.slice(8);
          const stand=StallModels.build(kind);
          stage.add(stand);
          if(kind==='night_stall'){
            const gas=StallModels.gas();
            gas.position.set(.76,0,-.38);stage.add(gas);
          }
          const {lods}=stand.geometry;
          expect(lods.length===3&&lods.every(l=>l.geometry.attributes.position.array.every(Number.isFinite)),
            'finite three-tier vignette '+kind);
          const counts=lods.map(l=>l.geometry.index.count/3);
          console.log('[vignette] '+kind+' '+counts.join('/'));
          const low=kind==='cargo_bay';
          aim([1.48,low?1.51:1.38,low?2.52:3.38],[0,low?.644:1.01,0]);
        }else if(name==='bedroom'){
          roomSet('home',[{kind:'bed',x:0,y:0,w:3,h:2},{kind:'nightstand',x:0,y:2,w:1,h:1},
            {kind:'wardrobe',x:3,y:0,w:2,h:1}]);
          aim([4.73,2.36,4.97],[2.07,.71,1.05]);
        }else if(name==='bath'){
          roomSet('home',[{kind:'tub',x:0,y:0,w:2,h:1},{kind:'sink',x:2,y:0,w:1,h:1},
            {kind:'washer',x:3,y:0,w:1,h:1}]);
          aim([2.99,1.57,3.59],[2.02,.52,.4]);
        }else if(name==='wreck'){
          stage=new THREE.Scene();TIDE_BROKEN_JET.prepare();
          const shell=TIDE_BROKEN_JET.designs[0].group.clone();
          stage.add(shell);aim([2.3,1.19,10.3],[0,0,4.93]);
        }else if(name==='dogs'||name==='steamer'||name==='countdown'||name==='coffee'||name==='chess'){
          const recipe={dogs:'dog_leash_tangle',steamer:'steamer_stall',countdown:'zero_days_sign',
            coffee:'coffee_relay',chess:'chess_disaster'};
          const event=DistrictScene.buildEventMesh(recipe[name]);
          stage.add(event);
          if(name==='dogs'){
            // The two original dog meshes have independent walking tracks.
            event.rope.visible=false;
            event.dogs.forEach((dog,i)=>dog.position.set(i?.27:-.27,0,i?.06:0));
            aim([.72,.48,1.32],[0,.24,0]);
          }else if(name==='countdown'){
            aim([1.11,1.69,3.23],[0,1.34,0]);
          }else if(name==='steamer')aim([1.76,1.84,2.67],[0,1,0]);
          else if(name==='chess')aim([1.32,1.89,.86],[0,.72,0]);
          else aim([.63,.85,1.07],[0,.47,0]);
        }else if(name==='pets'){
          const cat={id:'orange',idx:1,x:0,y:0,ang:0,vx:0,vy:0,state:'idle'};
          const model=RIGCAT.create(cat);
          model.update(cat,1/60);model.group.position.set(-.35,0,0);
          const bird=EncounterBirds.makeArticulatedBird('gull');
          EncounterBirds.animateBird(bird,.09,0,true);
          bird.position.set(.34,.29,0);stage.add(model.group,bird);
          aim([.67,.53,1.29],[0,.32,0]);
        }else if(name==='locker'){
          stage.add(DailyScene.makeNoonLockersMesh());
          aim([2.47,1.77,3.18],[0,1.18,0]);
        }else if(name==='gym'){
          stage.add(SatireScene.makeGymContractMesh());aim([.64,1.22,2.61],[0,.96,0]);
        }else if(name==='snacks'){
          for(const [i,id] of ['banana','ice','soda','chili'].entries()){
            const f=FoodModel.createFood(id);f.position.x=(i-1.5)*.17;stage.add(f);
          }
          aim([.26,.24,.64],[0,.08,0]);
        }else if(name==='fan'){
          stage.add(EquipmentModel.createItem({id:'fan'}).group);
          aim([.73,1.08,1.66],[0,.66,0]);
        }else if(name==='auto'){
          stage.add(RoadModels.vehicleMesh('sedan','#d88349'));
          aim([-3.77,1.96,2.63],[0,.81,0]);
        }else if(name==='truck'){
          stage.add(FlatbedModel.vehicle().group);
          aim([-6.42,3.54,7.66],[0,1.12,0]);
        }else if(name==='train'||name==='salon'){
          const car=trainCarModel({cube:new THREE.BoxGeometry(),luminous:new THREE.MeshBasicMaterial(),
            color:c=>new THREE.Color(c),carFinish:RoadModels.vehicleFinish()})(true,false,'#1c907b');
          car.userData.open(1);stage.add(car);
          if(name==='salon')aim([2.86,1.64,.01],[-1.37,1.41,0]);
          else aim([5.18,2.16,6.8],[0,1.3,0]);
        }else if(name==='jet'||name==='cabin'){
          stage=new THREE.Scene();
          const k=new TIDE_KIT.Kit(stage,0);
          if(name==='jet'){
            TIDE_JET.airframe(k);
            aim([19,5,-27],[0,1,-1]);
          }else{
            const g=TIDE_T1.gates[0],y=-TIDE_T1.drop;
            k.at(g.axis,y,71,0,()=>TIDE_JET.airframe(k,0x19787e,true));
            TIDE_JET.cabin(k,{x0:0,y0:0},g,()=>{});
            for(let row=0;row<19;row++)for(const s of [-1,1])
              k.at(g.axis+s*.945,y,63.5+row,Math.PI,()=>TIDE_FITTINGS.seat(k,row<2?0x1b666c:0x254963,true));
            aim([g.axis,1.46+y,62.55],[g.axis,1.22+y,68.4]);
          }
          k.finish();
        }else if(name==='ship'){
          stage=new THREE.Scene();
          const ship=R3.scene.getObjectByName('F · 潮声号');
          // Snapshot the vessel in its own frame without detaching it from the simulation.
          ship.updateMatrixWorld(true);
          const inv=ship.matrixWorld.clone().invert();
          ship.traverse(o=>{
            if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh)return;
            const m=new THREE.Mesh(o.geometry,o.material);
            m.matrixAutoUpdate=false;m.matrix.multiplyMatrices(inv,o.matrixWorld);
            m.matrixWorldNeedsUpdate=true;
            stage.add(m);
          });
          aim([16,7,19],[0,2.26,0]);
        }else if(name==='rack'){
          build(true);aim([4.97,1.38,3.23],[4,.89,.46]);
          CITYPARTS.remove(plan.objs[0],true);
        }else throw Error('unknown study '+name);
      }
      study={eye:lens.position.clone(),depth};
    }
    if(name==='countdown'){
      const sign=stage.children.at(-1);
      sign.zero.visible=view==='broken';sign.ok.visible=!sign.zero.visible;
    }
    if(name==='tank'){
      if(view==='links')return look([3.94,.53,1.28],[1.24,.477,.134]);
      if(view==='turret')return look([-2.14,2.99,2.69],[0,1.796,.1]);
      if(view==='rear')return look([-3.32,3.26,-4.56],[0,1.01,-.87]);
      if(view==='firing'){
        tank.update({ang:0,turretAng:-.25,trackDist:2.15,recoil:.74,pitchKick:.41,muzzleT:.083},1/60);
        expect(Math.abs(tank.group.getObjectByName('tank:barrel').position.z+.56*.74*.74)<.001,'tank recoil axis preserved');
        return look([6.84,2.49,4.73],[.2,1.4,1.05]);
      }
    }
    const factor=view==='mid'?2.35:view==='far'?5.3:1;
    if((name==='cabin'||name==='salon')&&factor>1){
      lens.fov=factor>3?97:69;lens.updateProjectionMatrix();
      lens.position.copy(study.eye);
      return;
    }
    lens.position.copy(study.eye).addScaledVector(lens.getWorldDirection(new THREE.Vector3()),study.depth*(1-factor));
  }
  function sample(name){
    if(name.startsWith('proof-'))return proof(...name.split('-').slice(1));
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
    if(stage===R3.scene&&Tide.editorPreview){
      // Free-flight normally forces LOD1 even beyond the skyline switch.
      if(block)CB3.update(0,lens.position,{player:lens.position});
      draw(...args);
    }else draw(stage,lens);
    if(report){
      const info=R3.renderer.info.render;
      console.log('[atelier] '+report+' draws='+info.calls+' tris='+info.triangles+(block?' LOD='+(block._farActive?2:block.lod):''));
      if(report==='house-inside'){
        expect(!!stage.getObjectByName('wreck:room:'+block.id+':1'),'exposed room for damaged floor');
      }
      if(stage===R3.scene&&Tide.editorPreview&&rain)console.log('[atelier] WX3 '+WX3.stats().type);
      report=null;
    }
    if(stage===R3.scene&&Tide.editorPreview)return;
    Object.assign(Tide.lighting,{dir:[-.76,.48,.43],light:night?.12:rain?.87:1.95,
      day:night?0:1,night:night?1:0,cloud:rain?1:0,wet:rain?1:0,flash:0,room:stage===R3.scene||rain?0:.68,
      ambient:night?[.2,.32,.47]:[.84,.73,.60],hemi:night?[.19,.32,.56]:[.86,.89,.97],
      lights:night?[[1,1.55,1,.97,.73,.45,1.35,3,0,0,0,0]]:[]});
  };
  Tide.inspect=name=>{
    try{sample(name);}
    catch(e){errors.push(name+' '+e.message+' '+e.stack);}
  };
  Tide.readback=()=>{
    if(report&&G.over)errors.push('round ended before '+report);
    return {count,errors:errors.splice(0)};
  };
})();
