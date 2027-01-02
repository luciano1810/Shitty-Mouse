// node tools/checks/verify_wildlife.cjs tools/checks/check_traffic_lod.js
(()=>{
  'use strict';
  const {MAX_CARS}=StreetCapacity;
  const {len,wid}=RoadFleet.fleet.sedan;
  const car={active:true,type:'sedan',x:0,y:0,z:0,yaw:0,speed:9,scale:1,
    length3:len,width3:wid,colorHex:0x417f99};
  const camera=new THREE.PerspectiveCamera(55,1.6,.05,1200);
  camera.position.y=.52;
  camera.updateMatrixWorld(true);
  const clip=new THREE.Frustum(),matrix=new THREE.Matrix4(),sphere=new THREE.Sphere();
  const pool=()=>new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial(),MAX_CARS);
  const state={group:new THREE.Group(),cars:[car],camera,playerRef:{x:0,z:0},viewValid:true,
    highways:[],meshes:{carShadow:pool(),headPool:pool(),tailPool:pool()}};
  const write=trafficInstances(state,(x,z,r,y)=>{
    sphere.center.set(x,y,z);sphere.radius=r;
    return clip.intersectsSphere(sphere);
  });
  const group=new THREE.Group(),rig=commuteModels(group),now=G.t;
  const pose={x:1,y:2,z:3,yaw:.57,roll:.09,slope:.18};
  // 三档都必须保留两侧灯具，不能在切换专用上装后留下空批或失效的法线。
  for(const kind of [...Object.keys(RoadFleet.fleet),'container','bus']){
    const model=state.meshes.carGeo[kind];
    if(kind!=='bus'&&kind!=='z4'){
      // 以真实车窗顶点检查收分。按车身高度分段，避免让渲染视角掩盖向外翻的玻璃。
      const g=model.windshield.geometry;
      g.computeBoundingBox();
      const p=g.attributes.position,{min,max}=g.boundingBox,width=[0,0,0];
      for(let i=0;i<p.count;i++){
        const band=Math.min(2,Math.floor(3*(p.getY(i)-min.y)/(max.y-min.y)));
        width[band]=Math.max(width[band],Math.abs(p.getX(i)));
      }
      assert.ok(width[0]>width[1]&&width[1]>width[2],kind+' 窗台至顶边应逐层内收 '+width);
    }
    // 打滑时检查两个雨刮在扫程两端与中点均有玻璃支承，并跟随整车姿态。
    for(const phase of [-1,0,1]){
      G.t=Math.asin(phase)/17;
      assert.ok(rig.wiper(0,pose,model.len,model.wid,kind,model),kind+' 雨刮');
      const root=group.children[0],arm=root.children[0].geometry,flash=root.children[1].geometry;
      assert.equal(root.rotation.x,-pose.slope);
      assert.equal(root.rotation.z,pose.roll);
      assert.equal(arm.attributes.position.count,2*(7+8)*6,kind+' 两副雨刮');
      assert.ok(flash.attributes.position.count>0,kind+' 闪灯');
      if(kind==='z4'){
        arm.computeBoundingBox();
        assert.ok(arm.boundingBox.max.z<.15*model.len,'Z4 雨刮不应伸到机盖上方');
        flash.computeBoundingBox();
        assert.ok(flash.boundingBox.max.z<.46*model.len,'Z4 警示闪灯应位于原灯罩内');
      }
    }
    const sizes=model.bands.map(b=>{
      let triangles=0;
      for(const m of [b.paintMesh,b.trimMesh,b.lightMesh,b.windshield].filter(Boolean)){
        const g=m.geometry,p=g.attributes.position;
        assert.ok(p.count>0,m.name);
        for(const a of Object.values(g.attributes))
          assert.ok(a.count===p.count&&a.array.every(Number.isFinite),m.name);
        if(g.index)assert.ok(g.index.array.every(i=>i<p.count),m.name);
        triangles+=(g.index?.count??p.count)/3;
      }
      const lamps=b.lightMesh.geometry;
      lamps.computeBoundingBox();
      const {min,max}=lamps.boundingBox;
      assert.ok(min.x<0&&max.x>0&&min.z<-.4*model.len&&max.z>.4*model.len,kind+' 前后灯');
      if(kind==='fastback'&&b===model.bands[0]){
        assert.ok(max.z<=.496*model.len,'灯片伸出前脸');
        const p=lamps.attributes.position;
        let bridge=false,tip=false;
        for(let i=0;i<p.count;i++){
          const z=p.getZ(i)/model.len,x=Math.abs(p.getX(i))/model.wid;
          if(x<.04&&z>.46)bridge=true;
          if(x>.383&&z>.37&&z<.453)tip=true;
        }
        assert.ok(bridge&&tip,'溜背车灯带须从中线延伸到两侧前翼子板');
      }
      return triangles;
    });
    assert.ok(sizes[0]>sizes[1]&&sizes[1]>sizes[2],kind+' 三角面分档 '+sizes);
  }
  G.t=now;rig.finish(0);
  assert.ok(!group.children[0].visible,'打滑结束后隐藏动态雨刮');
  // 通过实际街道出车函数抽样，避免新增车型只在预览路线中出现。
  const city={cars:[],seeding:true,rng:()=>.5};
  const {placeStreetCar}=trafficPopulation(city,{lanes:{ROAD_CLASS_INFO:{street:{speed:10}}},releaseNode(){}});
  const edge={cls:'street',width:4,laneOff:1,len:40,b:{edges:[]}};
  edge.b.edges.push(edge);
  for(const [district,kinds] of Object.entries({oldtown:['compact','classic'],downtown:['fastback'],
    residential:['wagon'],waterfront:['offroad','camper'],industrial:['tipper','refuse']})){
    const seen=new Set();
    edge.dkind=district;
    for(let i=0;i<40;i++){
      city.rng=()=> (i+.5)/40;
      const unit=city.cars[0];
      assert.ok(placeStreetCar(unit,edge,1,20,{x:0,z:0,yaw:0}));
      assert.ok(Number.isFinite(unit.colorHex)&&RoadFlow.requiredWidth(unit.width3)<=2);
      const kind=unit.type,model=state.meshes.carGeo[kind];
      assert.ok(model,kind);
      if(RoadFleet.fleet[kind]?.cargo)assert.equal(model.wheel.axles.length,3);
      for(const seat of RoadFleet.frontSeats[kind]){
        assert.ok(seat.height>0&&Math.abs(seat.z)<model.len/2&&Math.abs(seat.x)<model.wid/2);
      }
      seen.add(kind);
    }
    for(const kind of kinds)assert.ok(seen.has(kind),district+' 缺少 '+kind);
  }
  const stock=state.group.getObjectByName('cars-z4-wipers');
  assert.equal(stock.geometry.index.count,328*3);
  car.type='z4';car.z=-4;car.roll=.08;car.slope=.09;
  clip.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  write();
  assert.equal(stock.count,1);
  car.effect={slipT:.72,skid:.21};
  write();
  const moving=state.group.getObjectByName('vehicle-wipers');
  assert.ok(moving.visible&&!stock.visible&&moving.rotation.y===.21&&moving.position.z===car.z);
  car.effect=null;write();
  assert.ok(!moving.visible&&stock.visible);
  car.type='sedan';car.roll=car.slope=0;
  const {bands}=state.meshes.carGeo.sedan;
  const wheels=MobilityModels.model('roadTyre').geometry.lods.map(({geometry})=>
    state.group.children.find(m=>m.geometry===geometry));
  const vertices=bands.map(b=>b.paintMesh.geometry.attributes.position.count);
  assert.ok(vertices[0]>vertices[1]&&vertices[1]>vertices[2],'三档车身应有独立的轮廓精度');

  // 以 800 像素高、55 度镜头为基准。重复距离分别从远端和近端进入滞回区。
  function frame(distance,body,tyre,zoom=1){
    car.z=-distance*innerHeight/800;
    camera.zoom=zoom;
    camera.updateProjectionMatrix();
    clip.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    write(1/60);
    const label=distance+'m ×'+zoom;
    assert.equal(car.lightIndex,body<0?-1:0,label+' 车灯槽位');
    for(const [i,b] of bands.entries()){
      for(const m of [b.paintMesh,b.trimMesh,b.lightMesh,b.windshield].filter(Boolean)){
        assert.equal(m.count,Number(i===body),label+' '+m.name);
        if(i===body)assert.equal(m._tideTrs[2],Math.fround(car.z),label+' 车身位置');
      }
    }
    for(const [i,m] of wheels.entries()){
      assert.equal(m.count,i===tyre?4:0,label+' 轮胎档 '+i);
      if(i===tyre)assert.equal(m._tideWheels[2],Math.fround(car.z),label+' 车轮位置');
    }
    if(body>=0)assert.equal(car.lightLevel,body,label+' 灯组与车身同档');
  }
  // 远处剔除、车身两次切档和轮胎两次切档，往返均检查是否漏画或重复提交。
  for(const sample of [
    [740,-1,-1],[640,-1,-1],[550,2,2],[260,2,2],[64,2,2],[54,1,2],
    [25,1,2],[21,0,2],[18,0,2],[16,0,1],[6,0,1],[5,0,0],
    [6,0,0],[7,0,1],[18,0,1],[21,0,2],[25,0,2],[28,1,2],
    [64,1,2],[72,2,2],[640,2,2],[740,-1,-1]
  ])frame(...sample);
  frame(28,1,2);
  frame(28,0,1,2);
  frame(-28,-1,-1);

  // 晴天、夜间、湿路和停灯切换仍各用一个实例，光斑中心距跟着车宽变化。
  const {headPool,tailPool}=state.meshes;
  DAY3.view.headlights=0;
  frame(5,0,0);
  assert.equal(headPool.count,0);
  DAY3.view.headlights=1;
  frame(5,0,0);
  assert.equal(headPool.count,1);
  assert.equal(tailPool.count,1);
  const dry=headPool._tideTrs[8];
  assert.ok(Math.abs(headPool._tideTrs[6]*.2-state.meshes.carGeo.sedan.mount.side)<1e-5);
  DAY3.view.wet=1;
  write();
  assert.ok(headPool._tideTrs[8]>dry);
  car.effect={crashed:true};
  write();
  assert.ok(!headPool.count&&!tailPool.count);
  car.effect=null;

  // 同车型占满车池时，远档车身、轮组与灯光也应覆盖最后一个实例。
  state.cars=Array.from({length:MAX_CARS},(_,i)=>({...car,x:i%30-15,z:-260-Math.floor(i/30)}));
  write(1/60);
  assert.equal(bands[2].paintMesh.count,MAX_CARS);
  assert.equal(state.cars.at(-1).lightIndex,MAX_CARS-1);
  assert.equal(bands[2].lightMesh._tideTrs[(MAX_CARS-1)*9+2],state.cars.at(-1).z);
  assert.equal(wheels[2].count,4*MAX_CARS);
  assert.equal(wheels[2]._tideWheels[(MAX_CARS-1)*16+2],state.cars.at(-1).z);
})();
