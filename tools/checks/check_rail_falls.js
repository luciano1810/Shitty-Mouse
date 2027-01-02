// 用实际旅客、车厢变换和骨骼顶点检查，避免仅验证角色脚点没有出界。
(()=>{
  'use strict';
  const {carFloor,poleU,poleV}=RailSection.carriage,{platform}=RailSection.profile;
  const line={id:'test',at:(u,v=0)=>({x:u,y:0,z:v,dx:1,dz:0})};
  const st={s:0,hallHeight:5,hallLeft:-14,hallRight:6,orient:1,seats:new Map(),
    platformSpace:CONTACT3.localSpace(),hallSpace:CONTACT3.localSpace()};
  const leg={st,line,side:1},car=new THREE.Group();
  car.fittings={};
  const train={cycle:2,leg,legs:[leg],line,dir:1,eta:40,speed:18,cars:[car]};
  const crowd=BAYCOMMUTERS.create({
    stops:[st],trains:[train],sideOf:RailTrain.sideOf,service:(st,side)=>side>0?leg:null,
    pos:(st,u,v,y)=>({...line.at(u,v),y}),stairPoint:(st,u,v)=>({...line.at(u,v),y:st.hallHeight}),
    ...RailSection.station,spacing:RailSection.profile.spacing,dwell:RailService.dwell,headway:RailService.headway
  });
  const v=new THREE.Vector3(),inv=new THREE.Matrix4();
  function penetratesCabin(){
    const x=Math.abs(v.x),z=Math.abs(v.z),h=v.y-carFloor;
    return h<-.008||x>3.31||z>.955||Math.hypot(x-poleU,z-poleV)<.022||
      x>1.07&&x<3.2&&h<.5&&z>(h<.4?.695:.558);
  }
  function measure(mesh,fps,step,scale){
    const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
    const other=new THREE.Vector3();
    const bones=mesh.skeleton.bones.map(b=>new THREE.Matrix4().multiplyMatrices(inv,b.matrixWorld));
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(bones[skinIndex.getX(i)]);
      const weight=skinWeight.array[4*i+1];
      if(weight)v.lerp(other.fromBufferAttribute(position,i).applyMatrix4(bones[skinIndex.getY(i)]),weight/255);
      if(penetratesCabin()){
        assert.fail(`乘客身体穿入车厢构件（${fps} 帧，第 ${step} 步，体型 ${scale}）`+[v.x,v.y-carFloor,v.z].map(q=>q.toFixed(3)));
      }
    }
  }
  const matrix=new THREE.Matrix4(),base=new THREE.Matrix4();
  function measureParts(model,tag){
    model.group.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.geometry.attributes.position.count===4)return; // 地面阴影
      const pos=mesh.geometry.attributes.position;
      base.multiplyMatrices(inv,mesh.matrixWorld);
      for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
        if(mesh.isInstancedMesh){mesh.getMatrixAt(i,matrix);matrix.premultiply(base);}
        else matrix.copy(base);
        for(let j=0;j<pos.count;j++){
          v.fromBufferAttribute(pos,j).applyMatrix4(matrix);
          if(penetratesCabin())
            assert.fail(tag+' '+(mesh.name||mesh.parent.name)+' 配件穿入车厢构件 '+[v.x,v.y-carFloor,v.z].map(q=>q.toFixed(3)));
        }
      }
    });
  }
  // 远景进入互动范围时应保留人物引用，且不修改交互名单。
  {
    const near=[],far=[],visible=railCrowdModels(near,far);
    const eye=new THREE.PerspectiveCamera(55,1,.1,160);
    const p={actor:{x:0,y:-800},x:0,y:0,z:-20};
    far.push(p);
    assert.equal(visible(eye)[0],p.actor);
    assert.equal(near.length,0);
    near.push(far.pop().actor);
    assert.deepEqual(visible(eye),[p.actor]);
  }
  // 用不同体型检查带包落座和扶杆换重心。车厢内测量完整蒙皮、鞋底及手提物。
  const shifts=[];
  for(const sit of [0,1])for(const [seed,scale,girth,top,prop] of [
    [237,.78,.78,'hoodie','backpack'],[873,1.11,1.23,'suit','briefcase'],
    [17,1.11,1.35,'coat','shopping'],[771,.88,1.1,'raincoat','cane'],
    [99,1.11,1.35,'raincoat','deliverybox'],[829,1,1,'shirt','none']
  ]){
    const z=sit?-.635:prop==='deliverybox'?-.43:-.56;
    const n={state:'walk',rail:true,aisle:true,railCar:car,vehicleSeat:{vehicle:car},railRest:true,
      seatMix:sit,brace:1-sit,poleX:poleU-.65,poleZ:-poleV-z,walkSpeed:0,x:rat.x,y:rat.y};
    const h=RIGHUMAN.create({seed,scale,girth,top,prop,hand:'left',hatKind:prop==='deliverybox'?'helmet':null});
    const mesh=h.group.getObjectByName('human:body');
    h.group.position.set(sit?-1.86:.65,carFloor,z);
    for(let j=0;j<80;j++){
      n.surge=j<32?0:Math.sin((j-32)*.16);
      h.update(n,1/60);
      if(j<32||j%6)continue;
      h.group.updateMatrixWorld(true);
      measure(mesh,60,j,scale);
      measureParts(h,prop+(sit?' 坐姿':' 扶杆'));
      if(!sit){
        const hand=h.joints.arms[1].fingers.getWorldPosition(v);
        assert.ok(Math.hypot(hand.x-poleU,hand.z+poleV)<.073,'换重心时不能松开扶杆');
      }
    }
    if(!sit)shifts.push(h.joints.upper.position.x);
    h.dispose();
  }
  assert.ok(Math.max(...shifts)-Math.min(...shifts)>.025,'车厢内要保留不同的支撑脚');
  for(const fps of [30,60,15])for(const [x,z,vx,vz,scale,prop] of [
    [.65,-.56,6,-8,1.11],[-1.75,.1,-9,1,1],[2.65,-.13,6,-4,.78],[0,0,.02,9,1.11],
    [-2.6,.12,-7,5,1.08,'phone'],[1.9,-.28,-6,-4,.92,'cup'],[-.7,.43,4,-8,1,'suit'],
    [-.82,.26,-7,2,1.11,'impact'],[1.94,.08,-8,-5,.86,'impact']
  ]){
    car.position.set(0,0,0);car.rotation.set(0,0,0,'YXZ');
    crowd.reset();crowd.update(0);
    const p=crowd.people.find(q=>q.car===car&&q.actor.vehicleSeat.seat===2),n=p.actor;
    Object.assign(p,{localX:x,localZ:z});
    Object.assign(n,{aisle:true,brace:1,poleX:.385,poleZ:.02,ang:Math.PI/2});
    n.look.scale=scale;
    const model=RIGHUMAN.create(n.look),mesh=model.group.getObjectByName('human:body');
    const dt=1/fps;
    for(let j=0;j<fps*.5;j++)model.update(n,dt);
    if(prop==='impact')Object.assign(n,{state:'downed',downT:1.9,vx:vx*TILE,vy:vz*TILE,t:0});
    else{
      beginHumanSlip(n,1.9,vx*TILE,vz*TILE);
      n.flop=prop?{time:G.t,[prop]:true}:{time:G.t};
    }
    CabinSlip.begin(p);
    let moved=false,flat=false;
    for(let j=0;j<6*fps&&n.railFall;j++){
      G.t+=dt;n.t+=dt;
      car.position.x+=18*dt;car.rotation.set(.12*Math.sin(5*j*dt),1.02*j*dt,.09*Math.sin(3*j*dt),'YXZ');
      crowd.update(dt);BAYCOMMUTERS.locateActor(p);
      n.ang=Math.PI/2-p.yaw;n.walkSpeed=p.pace*TILE;n.brace=p.brace;
      n.vx=Math.sin(p.yaw)*n.walkSpeed;n.vy=Math.cos(p.yaw)*n.walkSpeed;
      model.update(n,dt);
      model.group.position.set(n.x/TILE,n.deckY,n.y/TILE);
      VehicleFrame.face(model.group,car,p.yaw);
      model.group.updateMatrixWorld(true);car.updateMatrixWorld(true);
      inv.copy(car.matrixWorld).invert();
      measure(mesh,fps,j,scale);
      measureParts(model,(prop||'乘客')+' '+j+'/'+fps);
      if(n.railFall?.body){
        moved||=Math.hypot(p.localX-x,p.localZ-z)>.06;
        flat||=model.joints.head.getWorldPosition(v).applyMatrix4(inv).y<carFloor+.45;
      }
    }
    assert.ok(moved&&flat&&!n.railFall&&p.actor===n&&p.car===car,'滑行、倒地和起身后应保留原乘客');
    model.dispose();
  }
  crowd.reset();crowd.update(0);
  const p=crowd.people.find(q=>q.car===car&&q.actor.vehicleSeat.seat===2),n=p.actor;
  Object.assign(n,{state:'downed',downT:1.05,vx:0,vy:140});
  CabinSlip.begin(p);
  Object.assign(train,{stop:st,open:true,left:8});
  crowd.update(.2);
  assert.ok(p.car===car&&!p.st&&n.railFall,'车门打开不能把倒地者移到站台');
  for(let j=0;j<120&&p.car;j++)crowd.update(1/30);
  assert.ok(!p.car&&p.st===st&&p.actor===n,'赶得上开门时，起身后应正常下车');

  // 两种站型均从黄线边向轨道滑。停靠列车是实体车壁，空轨道允许跌落和爬回。
  for(const island of [false,true])for(const stopped of [false,true]){
    st.island=island;
    const z=island?3.13:3.19;
    const actor=spawnNPC('commuter',0,0),q={x:0,y:platform,z,st,actor};
    Object.assign(actor,{rail:true,state:'slip',slipT:1.9,slipVx:0,slipVy:island?240:-240,t:0});
    const falls=platformSlip({trainAt:()=>stopped?{v:0}:null});
    falls.begin(q,line);
    let lowest=q.y;
    for(let i=0;i<90&&actor.railFall;i++){
      falls.update(q,.1);
      lowest=Math.min(lowest,q.y);
    }
    assert.ok(stopped?lowest===platform:lowest<.2,'站台边缘的支撑与实际列车不符');
    assert.ok(!actor.railFall&&Math.abs(q.z-z)<.001&&q.y===platform,'必须回到原候车位置');
  }

  // B08: 车厢内立杆旁失足与归位不得穿入车体/立杆/座椅，且站台空中受撞若 w < edge 应落入轨道。
  {
    car.position.set(0,0,0);car.rotation.set(0,0,0,'YXZ');
    train.stop=null;train.open=false;train.left=0;
    crowd.reset();crowd.update(0);
    const cp=crowd.people.find(q=>q.car===car&&q.actor.vehicleSeat),cn=cp?.actor;
    assert.ok(cp&&cn,'应有车厢乘客用于测试立杆旁滑倒');
    Object.assign(cp,{localX:poleU,localZ:poleV});
    Object.assign(cn,{state:'slip',slipT:1.2,slipVx:0,slipVy:5*TILE,t:0});
    CabinSlip.begin(cp);
    for(let i=0;i<180&&cn.railFall;i++){
      crowd.update(1/30);
      assert.ok(Math.abs(cp.localX)<=3.31&&Math.abs(cp.localZ)<=.95,'车厢立杆旁滑倒不得越界');
      if(cn.railFall?.phase==='return'){
        const r={x:cp.localX,z:cp.localZ};
        assert.ok(!RailCabin.space(car).blocked(r.x,r.z,.05),
          '归位步进不应穿入扶杆或座椅');
      }
    }
    assert.ok(!cn.railFall,'乘客应能绕过立杆并完成归位');
    // 站台受撞腾空若仍处于轨道上方（w < edge），落地应进入 track 阶段而非吸附站台高度。
    st.island=false;
    const ta=spawnNPC('commuter',0,0),tq={x:0,y:platform,z:2.9,st,actor:ta};
    Object.assign(ta,{rail:true,state:'slip',slipT:1.5,slipVx:0,slipVy:-200,t:0});
    const falls=platformSlip({trainAt:()=>({v:12,dx:1,dz:0}),stopMeeting:()=>{},impact:()=>{}});
    falls.begin(tq,line);
    assert.ok(ta.railFall,'滑倒乘客必须进入站台模拟');
    {
      Object.assign(ta.railFall,{phase:'air',w:1.5,dw:0,du:0,flight:.05,time:0});
      ta.launched={vx:0,vy:0,z:.2,vz:-4,spin:0,rot:0,t:.04};
      falls.update(tq,.02);
      assert.equal(ta.railFall.phase,'track','轨道上方空中落地不应吸附回站台高度');
    }
  }

  // 取行驶车厢上的真实猫模型，将身体、尾巴和四肢顶点变回车厢坐标。
  for(const fps of [15,30,60])for(const [breed,u,w,angle] of [
    ['orange',0,.1,.43],['kitten',1.3,0,Math.PI/2],['fat',1.6,0,0],
    ['black',-1.7,-.1,-.49],['tabby',2.5,.08,1.28],['white',-.4,.45,-1.3],['gray',-2.6,0,.1]
  ]){
    car.position.set(0,0,0);car.rotation.set(0,0,0,'YXZ');
    const zone={mode:'car',key:car,y:carFloor,car,train,u:0,v:0,
      point:()=>({x:u,z:w,y:carFloor})};
    const cats=stationCats({huntLimit:()=>1},{active:()=>true,catZone:()=>zone},{capturing:()=>false});
    rat.x=rat.y=0;
    const cat=cats.ensureStoryOrangeCat();
    cat.id=breed;cat.def=CATS[breed];cat.ang=angle;
    const model=RIGCAT.create(cat),dt=1/fps;
    startCatSlide(cat,1,8*TILE,5*TILE);
    let moved=false;
    for(let j=0;j<fps-1;j++){
      const t=j*dt;
      G.t+=dt;
      car.position.x=12*t;car.rotation.set(.09*Math.sin(4*t),.8*t,.07*Math.sin(3*t),'YXZ');
      const hero=RailTrain.world(car,0,carFloor,0);
      rat.x=hero.x*TILE;rat.y=hero.z*TILE;zone.y=hero.y;
      cats.update(dt);
      model.update(cat,dt);
      model.group.position.set(cat.x/TILE,cat.deckY,cat.y/TILE);
      VehicleFrame.face(model.group,car,Math.PI/2-cat.ang);
      model.group.updateMatrixWorld(true);car.updateMatrixWorld(true);
      inv.copy(car.matrixWorld).invert();
      measureParts(model,breed+' '+j+'/'+fps);
      const local=cat.stepOn.local;
      moved||=Math.hypot(local.x-u,local.z-w)>.08;
      assert.ok(Math.abs(cat.ang+car.rotation.y-angle)<1e-6&&cat.railCar===car);
    }
    assert.ok(moved,'猫应在车厢内实际滑动');
    cats.clearStoryOrangeCat();model.dispose();
  }
})();
