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
      for(const m of [b.paintMesh,b.trimMesh,b.lightMesh]){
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

  // 同车型占满车池时，远档车身、轮组与灯光也应覆盖最后一个实例。
  state.cars=Array.from({length:MAX_CARS},(_,i)=>({...car,x:i%30-15,z:-260-Math.floor(i/30)}));
  write(1/60);
  assert.equal(bands[2].paintMesh.count,MAX_CARS);
  assert.equal(state.cars.at(-1).lightIndex,MAX_CARS-1);
  assert.equal(bands[2].lightMesh._tideTrs[(MAX_CARS-1)*9+2],state.cars.at(-1).z);
  assert.equal(wheels[2].count,4*MAX_CARS);
  assert.equal(wheels[2]._tideWheels[(MAX_CARS-1)*16+2],state.cars.at(-1).z);
})();
