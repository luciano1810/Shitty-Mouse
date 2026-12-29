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
  assert.ok(Capture.catchCat(cat));
  Capture.update(.46);
  close(C3.dist,dist,'抓捕推近不覆盖设置');
  C3.wheel(100);
  Capture.releaseCaptor(cat);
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
  const rig=chaseCamera({
    contacts:{ready:false,active:()=>false,clearance:()=>Infinity},
    ground:()=>base,layerHeight:()=>base,ceiling:()=>top,ownSpace:()=>false,
    carried:()=>false,sewer:{active:()=>false},fraction:()=>1,aim(){},finish(){}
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
})();
