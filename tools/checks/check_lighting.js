// node tools/checks/verify_wildlife.cjs tools/checks/check_lighting.js
(()=>{
  'use strict';
  if(!R3.scene)R3.init();
  const scene=R3.scene,v=DAY3.view,V=THREE.Vector3;
  const close=(a,b,epsilon=.0001)=>assert.ok(Math.abs(a-b)<epsilon,a+' != '+b);
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const clear={type:'clear',sky:0xabcfff,fogColor:0xbce5ff,fogDensity:.008,cloud:.04,
    indoor:false,wetness:0,windSpeed:0,windDir:{x:1,y:0}};
  function at(hour,weather=clear){
    G.weather=weather;
    VisualSettings.setHour(hour);
    DAY3.locate(null,false);
    R3.setMood(weather,0,true,0);
    R3.setFocus(10*TILE,20*TILE,4);
    const direction=sun.position.clone().sub(sun.target.position).normalize();
    assert.ok(direction.y>0 && direction.distanceTo(v.key)<1e-6,'投影方向必须跟随天空主光');
    return sun.intensity;
  }
  const noon=at(12),dayFill=v.interior;
  assert.ok(noon>0 && !v.street && !v.headlights && v.sun.y>0);
  assert.equal(LIGHT3.headlightsGain(v,-4),1,'晴天隧道仍开车灯');
  for(const hour of [6,18]){
    close(at(hour),0);
    assert.ok(v.street>0 && v.street<1,'日月交替时路灯渐亮或渐灭');
  }
  const midnight=at(0);
  assert.ok(midnight>0 && midnight<noon && v.sun.y<0 && v.street===1 && v.headlights===1);
  assert.ok(v.interior>dayFill);
  assert.ok(at(12,{...clear,type:'storm',cloud:1})<noon);
  assert.ok(v.street>0 && v.street<1 && !v.lamps,'阴天补路灯不点亮整城夜景');
  at(12);
  DAY3.locate(null,true);
  R3.setMood(clear,1/60,false,1);
  assert.equal(sun.intensity,0,'进入地下的第一帧就应切断直射光');
  assert.ok(v.interior===1 && !v.flash);
  for(const h of [2.8,4.2,6.4,13]){
    close(LIGHT3.downlight(h,.27)/Math.pow(h,LIGHT3.spotFalloff),.27);
  }

  // 从成品灯罩查找地面和高架各一盏，无需依赖某个路口的生成顺序。
  CITYDECK.build(CITY3D);
  const roads=CR3.build();
  scene.add(roads);
  CITYPARTS.commit();
  const glow=roads.getObjectByName('cityroads:lamp-glow'),pos=glow.geometry.attributes.position;
  const samples=[],walkY=roadPalette().Y_WALK;
  for(let i=0;i<pos.count && !(samples[0]&&samples[1]);i+=24){
    CR3.nearLights(pos.getX(i),pos.getZ(i),b=>{
      if(b.x<112 && b.z<108)return;
      if(Math.abs(b.ground-walkY)<.001)samples[0]??=b;
      if(b.ground>4)samples[1]??=b;
    });
  }
  assert.ok(samples[0]&&samples[1],'两种道路的灯具都应注册真实光源');
  const selected=b=>scene.children.find(l=>l.userData.emitter===b && l.intensity>0);
  const update=p=>{CR3.update(.2,p,{});SceneLights.update(0,p);};
  G.cars=[];
  G.inBuilding=null;
  G.floor=0;
  for(const b of samples){
    const p=new V(b.x,b.ground,b.z);
    const fragment=b.owner.fragments.find(f=>f.attr===pos);
    assert.ok(fragment,'灯罩与光源应共用同一可破坏实体');
    const box=new THREE.Box3().setFromArray(pos.array.subarray(fragment.first,fragment.end));
    const center=box.getCenter(new V());
    close(center.x,b.x);
    close(center.z,b.z);
    assert.ok(b.y<box.min.y && box.min.y-b.y<.1,'光心应紧贴灯罩下表面');
    at(12);
    update(p);
    assert.ok(!glow.visible && !selected(b));
    at(12,{...clear,type:'fog',fogDensity:.08});
    update(p);
    assert.ok(v.headlights>v.street && v.street>0 && glow.visible && selected(b));
    const fogPower=selected(b).intensity,fogOpacity=glow.material.opacity;
    at(22);
    update(p);
    const lamp=selected(b);
    close(fogPower/lamp.intensity,fogOpacity/glow.material.opacity);
    assert.ok(lamp.position.distanceTo(b)<.001 && lamp.userData.downBeam>0);
    assert.ok(glow.material.vertexColors && lamp.color.equals(new THREE.Color().fromArray(b.c)));
    const power=lamp.intensity;
    update(p.clone().add(new V(0,1.3,0)));
    close(selected(b).intensity,power);
    const mist=scene.getObjectByName('tide:lamp-mist'),matrix=new THREE.Matrix4();
    let anchored=false;
    for(let i=0;i<mist.count;i++){
      mist.getMatrixAt(i,matrix);
      if(new V(0,.5,0).applyMatrix4(matrix).distanceTo(b)<.001)
        anchored=new V(0,-.5,0).applyMatrix4(matrix).distanceTo(p)<.001;
    }
    assert.ok(anchored,'玩家抬升时雾锥两端仍应在灯头和路面');
    if(b===samples[0]){
      // 商场临街层并非数组的第 0 层。天气切成室内时仍应使用同一盏路灯。
      G.inBuilding={id:'lamp-check',level:2,building:{streetLevel:2}};
      at(22,{...clear,indoor:true});
      update(p);
      assert.ok(glow.visible&&selected(b),'门内应保留灯罩和路灯照明');
      close(selected(b).intensity,power);
      CITYPARTS.remove(b.owner);
      update(p);
      assert.ok(!selected(b),'门内也应看到灯柱损坏后熄灯');
      CITYPARTS.reset();
      at(12,{...clear,indoor:true});
      update(p);
      assert.ok(!glow.visible&&!selected(b),'晴天不补夜灯');
      G.inBuilding.level=1;
      at(22,{...clear,indoor:true});
      update(p);
      assert.ok(!selected(b),'地下层不分配街灯');
      G.inBuilding=null;
      at(22);
      update(p);
    }
    if(b.ground>4){
      update(new V(b.x,0,b.z));
      assert.ok(!selected(b),'桥下不应分配桥面路灯');
    }
    CITYPARTS.remove(b.owner);
    update(p);
    assert.ok(!selected(b),'破坏灯柱应同步熄灯');
    CITYPARTS.reset();
    update(p);
    assert.ok(selected(b),'修复后复用原登记的灯位');
  }

  // 同一辆车同时转弯、上坡、侧倾。独立从车身姿态计算左右灯头的世界位置。
  const car={x:178,y:3,z:210,yaw:.65,lightIndex:0},mount={side:.45,y:.61,nose:1.82};
  const lightMesh={count:1,_tideTrs:new Float32Array(9)};
  StreetMesh.setTrs(lightMesh._tideTrs,0,car.x,car.y,car.z,car.yaw,-.15,.08,1.1,1.1,1.1);
  const original=CL3.impactCars;
  CL3.impactCars=(x,y,z,r,visit)=>visit(car,{mount,lightMesh});
  try{
    SceneLights.update(0,car);
    const beams=scene.children.filter(l=>l.name==='tide:beam' && l.intensity>0);
    assert.equal(beams.length,2);
    for(const side of [-1,1]){
      const lens=new V(side*mount.side,mount.y,mount.nose).multiplyScalar(1.1)
        .applyEuler(new THREE.Euler(-.15,car.yaw,.08,'YXZ')).add(car);
      assert.ok(beams.some(l=>l.position.distanceTo(lens)<.0001),'前照灯必须跟随车身变换');
    }
    for(const effect of [{crashed:true},{exploded:true},{tow:{}},{pressedAt:0}]){
      car.effect=effect;
      SceneLights.update(0,car);
      assert.ok(beams.every(l=>!l.intensity),'事故或拖运中的车不应留下光束');
    }
  }finally{
    CL3.impactCars=original;
  }

  // 手电的轴线随手臂，切换人物可见性后不能在原地留下光源。
  const frame={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),simFloor:0,floorY:0,time:0,quality:1};
  const kit=particleKit(frame),fire=fireEffects(frame,kit),beams=beamEffects(frame,kit);
  fire.buildFire();
  beams.buildBeams();
  const owner={x:TILE,y:2*TILE,ang:0,state:'patrol',torch:1,scan:.48,walkSpeed:0};
  const model=RIGHUMAN.createOwner(owner);
  model.group.position.set(1,0,2);
  model.group.rotation.y=Math.PI/2;
  model.update(owner,1/60);
  const state={cars:[],fires:[],owners:[owner],ownerModels:new Map([[owner,model]])};
  beams.updateBeams(state);
  const spot=frame.torchLight,torch=model.group.getObjectByName('hand:torch');
  const lens=torch.localToWorld(new V(0,0,.15));
  assert.ok(spot.intensity>0 && spot.position.distanceTo(lens)<.001);
  assert.ok(spot.target.position.clone().sub(lens).normalize().dot(torch.getWorldDirection(new V()))>.999);
  model.group.visible=false;
  beams.updateBeams(state);
  assert.equal(spot.intensity,0);
  model.dispose();

  // 较近的炭化物不应抢走火光，灭火后只剩余烟。
  const cat={x:2*TILE,y:TILE,onFire:{power:1}};
  state.cats=[{x:0,y:0,charred:true},cat];
  fire.updateFires(state);
  const flame=frame.scene.children.find(l=>l.isPointLight && l.intensity>0);
  assert.ok(flame && flame.position.y>0 && flame.position.y<.34);
  close(flame.position.x,w3x(cat.x));
  cat.onFire=null;
  fire.updateFires(state);
  assert.equal(flame.intensity,0);
})();
