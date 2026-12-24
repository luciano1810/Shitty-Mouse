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
  function measure(mesh,fps,step,scale){
    const {position,skinIndex}=mesh.geometry.attributes;
    const bones=mesh.skeleton.bones.map(b=>new THREE.Matrix4().multiplyMatrices(inv,b.matrixWorld));
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(bones[skinIndex.getX(i)]);
      const x=Math.abs(v.x),z=Math.abs(v.z),h=v.y-carFloor;
      if(h<-.008||x>3.31||z>.955||Math.hypot(x-poleU,z-poleV)<.022||
         x>1.07&&x<3.2&&h<.5&&z>(h<.4?.695:.558)){
        assert.fail(`乘客身体穿入车厢构件（${fps} 帧，第 ${step} 步，体型 ${scale}）`+[x,h,z].map(q=>q.toFixed(3)));
      }
    }
  }
  for(const fps of [30,60,15])for(const [x,z,vx,vz,scale] of [[.65,-.56,6,-8,1.11],[-1.75,.1,-9,1,1],[2.65,-.13,6,-4,.78],[0,0,.02,9,1.11]]){
    car.position.set(0,0,0);car.rotation.set(0,0,0,'YXZ');
    crowd.reset();crowd.update(0);
    const p=crowd.people.find(q=>q.car===car&&q.actor.vehicleSeat.seat===2),n=p.actor;
    Object.assign(p,{localX:x,localZ:z});
    Object.assign(n,{aisle:true,brace:1,poleX:.385,poleZ:.02,ang:Math.PI/2});
    n.look.scale=scale;
    const model=RIGHUMAN.create(n.look),mesh=model.group.getObjectByName('human:body');
    const dt=1/fps;
    for(let j=0;j<fps*.5;j++)model.update(n,dt);
    Object.assign(n,{state:'slip',slipT:1.9,slipVx:vx*TILE,slipVy:vz*TILE,flop:{time:G.t},t:0});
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
})();
