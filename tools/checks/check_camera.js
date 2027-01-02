// 同时检查设置、最终视线和承载面。只比较 C3.pitch 无法发现渲染时的二次覆盖。
(()=>{
  const dt=1/60;
  const tick=(...commands)=>tideTick(dt,JSON.stringify(commands));
  const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-5,label+' '+a+' / '+b);
  tideBoot();
  tick(['camera','pitch',.53],['start','home']);
  close(C3.pitch,.53,'老宅开局俯角');
  C3.setSettings({sens:1.5,invertY:true});
  const yaw=C3.yaw;
  for(const [type,x,y] of [['down',900,300],['move',910,320],['up',910,320]])
    Tide.command(['pointer','pointer'+type,0,x,y,0,0,1]);
  close(C3.yaw,yaw-.09,'右手触屏灵敏度');
  close(C3.pitch,.41,'触屏反转');
  C3.controllerLook(0,1,.05);
  close(C3.pitch,.41-1.52*.05*1.5,'手柄反转');
  C3.controllerCenter(rat.ang);
  close(C3.pitch,.53,'回正俯角');
  const update=C3.update;
  const steps=[];
  C3.update=t=>{steps.push(t);update(t);};
  tick(['pause',true],['camera','fov',50]);
  C3.update=update;
  assert.deepEqual(steps,[0],'暂停重绘只计算一次镜头');
  tick(['pause',false]);

  rat.inv=0;
  const cat=makeCat('orange',rat.x/TILE+.18,rat.y/TILE,G.floor);
  const dist=C3.dist;
  const model=RIGCAT.create(cat);
  ActorModels.tracked.cats.set(cat,model);
  model.group.position.set(w3x(cat.x),0,w3z(cat.y));
  cat.boxUntil=G.t+.2;
  model.update(cat,dt);
  assert.ok(Capture.catchCat(cat));
  const carton=model.group.getObjectByName('cat:carton');
  for(const step of [dt,.46]){
    G.t+=step;
    model.update(cat,step);
    Capture.update(step);
    assert.ok(carton.visible&&model.joints.headPivot.visible&&!model.joints.legMesh.visible,'叼住玩家期间纸箱持续可见');
    const pos=ActorModels.player.group.position;
    assert.ok(Math.hypot(pos.x-model.group.position.x,pos.z-model.group.position.z)>.32*model.group.scale.z);
  }
  close(C3.dist,dist,'抓捕推近不覆盖设置');
  C3.wheel(100);
  Capture.releaseCaptor(cat);
  model.update(cat,dt);
  assert.ok(!carton.visible&&model.joints.legMesh.visible,'放开玩家后已到期的箱子正常消失');
  ActorModels.tracked.cats.delete(cat);
  model.dispose();
  close(C3.dist,dist+.22,'挣脱后保留滚轮设置');
  close(Preferences.json('sm3.cam').dist,C3.dist,'保存的是玩家选择的距离');
  C3.update(dt);
  C3.reset();
  close(C3.camera.fov,50,'重开清除受击视野偏移');
  TIDE_FRAME.start();
  close(C3.pitch,.53,'机场开局俯角');

  // 固定一个无障碍场地，单独改变净高、距离和承载面。
  G.shake=0;
  const base=6,cam=new THREE.PerspectiveCamera(55,1.6,.052,100);
  let top=Infinity;
  const obstacles=[];
  const rays=contactRays({
    ready:()=>true,body:()=>HERO3.active.body,terrain:()=>0,railActive:()=>false,
    wallHeight:()=>Infinity,plan:()=>null,solidTile:()=>false,near(){},candidates:obstacles
  });
  const shelf={kind:'bookshelf'};
  const rig=chaseCamera({
    accident:()=>AccidentTime.shot(),
    contacts:{ready:false,active:o=>o===shelf,bounds:()=>null,clearance:rays.clearance},
    ground:()=>base,layerHeight:()=>base,ceiling:()=>top,ownSpace:()=>false,
    carried:()=>false,sewer:{active:()=>false},fraction:rays.cameraFraction,aim(){},finish(){}
  });
  rig.init(cam);
  rig.yaw=0;
  rig.pitch=.42;
  const pivot=new THREE.Vector3(rat.x/TILE,base+HERO3.active.eye,rat.y/TILE);
  function shot(d){
    rig.setZoom(d);rig.snap();rig.update(dt);
    close(cam.position.distanceTo(pivot),d,'无遮挡时的实际距离');
    return cam.getWorldDirection(new THREE.Vector3());
  }
  // 身后的事故要真的进入画面。结束时检查机位和视线，不能只核对设置值。
  const site={x:pivot.x,z:pivot.z+11,y:base+.65,base:WorldManager.playerBase(),scope:WorldManager.layer()};
  const aim=new THREE.Vector3(site.x,site.y,site.z);
  rig.pitch=-.15;
  rig.setZoom(2.45);rig.snap();rig.update(dt);
  const original=cam.getWorldDirection(new THREE.Vector3()),eye=cam.position.clone(),move=rig.forward();
  G.hitStop=.05;
  AccidentTime.start(site);
  assert.equal(AccidentTime.step(dt),1);
  rig.update(dt);
  close(eye.distanceTo(cam.position),0,'命中停顿先保留原视角');
  G.hitStop=0;
  for(let i=0;i<51;i++){
    const rate=AccidentTime.step(dt);
    rig.update(dt*rate);
    rig.finishFrame();
    assert.deepEqual(rig.forward(),move,'镜头转向不改变移动坐标');
    if(i===6){
      assert.ok(cam.position.distanceTo(eye)>.2&&cam.position.z>pivot.z,'平滑转入');
      AccidentTime.start({...site,x:site.x+8,z:pivot.z});
      rig.controllerLook(1,1,dt);rig.touchLook(80,80);rig.wheel(100);
      const paused=cam.position.clone();
      rig.update(0);
      close(paused.distanceTo(cam.position),0,'暂停重绘保持机位');
    }
    if(i===22){
      assert.ok(ScreenProjection.visible(cam,aim.x,aim.y,aim.z,.25),'背后事故进入中央区域');
      assert.ok(ScreenProjection.visible(cam,pivot.x,base,pivot.z),'主角仍在画面中');
      assert.ok(cam.position.z<pivot.z&&cam.position.distanceTo(pivot)>2,'保持第三人称');
      obstacles.push(ContactMath.shape(null,pivot.x,pivot.z-1,6,.3,0,4));
    }
    if(i===24){
      assert.ok(cam.position.z>pivot.z-.85,'转镜避开墙体');
      obstacles.length=0;
    }
    if(i===43)assert.ok(cam.position.distanceTo(eye)>.1&&cam.position.z>pivot.z,'平滑转回');
  }
  close(eye.distanceTo(cam.position),0,'慢镜头结束恢复位置');
  close(original.distanceTo(cam.getWorldDirection(new THREE.Vector3())),0,'慢镜头结束恢复视线');
  close(rig.dist,2.45,'临时转镜不覆盖玩家缩放');
  rig.pitch=.42;
  const forward=shot(1.4);
  top=base+4;
  close(forward.distanceTo(shot(3.6)),0,'进屋和缩放不改变视线');
  top=base+1;
  rig.update(dt);
  assert.ok(cam.position.y+ScreenProjection.lensRadius(cam)<top,'近裁面在低顶下方');
  top=Infinity;
  rat.onCar=true;rat.jumpY=5;
  rig.snap();rig.update(dt);
  const high=cam.position.y;
  close(high-pivot.y,5+3.6*Math.sin(.42),'完整跟随高台');
  rat.onCar=false;rat.jumpY+=.08;
  rig.update(dt);
  assert.ok(cam.position.y>high,'高台起跳时镜头不能向下掉');

  // 沿着无障碍的车厢过道看，车厢不应覆盖步行视线或强制拉近。
  rat.jumpY=0;
  const session={active:{mode:'train',train:{open:false},along:0,cross:0,tangent:Math.PI/2,y:base}};
  const rail=railCamera({session,city:{stationIndex:{hubOf:()=>({})}},
    inConcourse:()=>false,contactFrame:()=>null});
  for(const [pitch,d] of [[.42,2.8],[-.2,1.5]]){
    rig.pitch=pitch;rig.setZoom(d);rig.snap();rig.update(dt);
    const eye=cam.position.clone(),dir=cam.getWorldDirection(new THREE.Vector3());
    for(let i=0;i<80;i++){rig.update(dt);rail.frame(cam,dt,rig);}
    close(eye.distanceTo(cam.position),0,'车厢内缩放');
    close(dir.distanceTo(cam.getWorldDirection(new THREE.Vector3())),0,'车厢内俯仰');
  }

  // 斜退到两墙交界，停留后走出。每帧核对最终视线，覆盖极短距离的仰视。
  const direction=()=>cam.getWorldDirection(new THREE.Vector3());
  const {x,z}=pivot,edge=.18,pad=ScreenProjection.lensRadius(cam);
  obstacles.push(ContactMath.shape(null,x+edge+.5,z,1,8,0,4),
    ContactMath.shape(null,x,z+edge+.5,8,1,0,4));
  rig.yaw=Math.PI/4;
  rig.setZoom(2.45);
  for(const pitch of [.42,-.2]){
    rig.pitch=pitch;
    rat.x=(x-2)*TILE;rat.y=(z-2)*TILE;
    rig.snap();rig.update(dt);
    const dir=direction(),range=rig.walkFrame().range;
    for(let i=0;i<320;i++){
      const offset=clamp(Math.max(50-i,i-120)*.04,0,2);
      rat.x=(x-offset)*TILE;rat.y=(z-offset)*TILE;
      rig.update(dt);rig.finishFrame();
      close(dir.distanceTo(direction()),0,'进出墙角保持视线');
      assert.ok(cam.position.x+pad<=x+edge+1e-6&&cam.position.z+pad<=z+edge+1e-6,'墙角近裁面越界');
      if(i===120)assert.ok(rig.walkFrame().range<.2,'墙角收近');
    }
    assert.ok(Math.abs(rig.walkFrame().range-range)<.001,'离开墙角恢复距离');
  }
  obstacles.length=0;
  rat.x=x*TILE;rat.y=z*TILE;
  rig.pitch=.42;
  const dir=shot(2.45);
  Object.assign(shelf,{x:x+.5,y:z,w:1,h:2});
  MAP[G.floor].objs.push(shelf);
  for(let i=0;i<60;i++){
    rig.update(dt);
    close(dir.distanceTo(direction()),0,'贴近书架保持视线');
  }
  assert.ok(cam.position.x<x+.5,'镜头停在书架前方');
  MAP[G.floor].objs.pop();

  // 梯厅还会二次裁切镜头，收近第一帧也不能改俯角。
  const lobby=railCamera({
    session:{active:{mode:'lobby',st:{id:'test'},a:0,b:0,level:0,y:base}},
    city:{stationIndex:{hubOf:()=>({facing:{x:0,z:1},stairSide:1})}},
    inConcourse:()=>false,inVestibule:(s,a,b)=>Math.max(a,b)<.3,
    liftAt:()=>null,contactFrame:()=>null
  });
  rig.snap();
  for(let i=0;i<60;i++){
    rig.update(dt);lobby.frame(cam,dt,rig);
    close(dir.distanceTo(direction()),0,'梯厅墙角保持步行视线');
    assert.ok(cam.position.x<x+.3&&cam.position.z<z+.3,'梯厅镜头留在墙内');
  }

  // 路灯挡住视线时只收近。经过长椅边缘时，身体余量不能触发钻底镜头。
  rig.yaw=0;
  const street=shot(2.45);
  obstacles.push(ContactMath.shape(null,x,z+.55,.14,.14,0,3,0,true));
  for(let i=0;i<45;i++){
    rig.update(dt);rig.finishFrame();
    close(street.distanceTo(direction()),0,'贴近路灯保持视线');
    assert.ok(cam.position.z+pad<=z+.48+1e-6,'镜头穿过灯柱');
  }
  obstacles[0]=ContactMath.shape(null,x+.35,z,.5,1.6,.4,.48);
  close(rays.clearance(x,z),.4,'身体仍检查长椅边缘');
  close(street.distanceTo(shot(2.45)),0,'从长椅旁经过不压低镜头');
  rat.x=(x+.35)*TILE;
  rig.snap();rig.update(dt);
  assert.ok(cam.position.y+pad<base+.4,'钻到长椅下仍保留净空');
})();
