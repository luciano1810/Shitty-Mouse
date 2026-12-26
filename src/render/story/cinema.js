const CinemaHall = (() => {
  'use strict';
  const PI=Math.PI;
  let ceremony;
  // The theatre doubles as a cinema. Close the shutter only for the award
  // ceremony in this room, never unregister the physical projector or seats.
  function pauseFor(stage){
    ceremony=stage;
    stage.addEventListener('removed',()=>{if(ceremony===stage)ceremony=null;});
  }
  function build(spot,now,cinDone,cinDoneAt,beforeBreak){
    const {projX,projZ,screenX,screenZ,screenW,baseY,movieW,movieH,scope}=spot;
    // 1) 独立实体放映机台（加入 CITYPARTS 室内实体碰撞箱，老鼠撞上去绝不穿模，还可直接跳上机顶！）
    const pg=new THREE.Group();
    pg.name='story:ch2_cinema_projector';
    pg.position.set(projX,baseY,projZ);
    const {parts:pParts,box:pBox,cyl:pCyl}=RIG.partList();
    pBox(0x28313b,0,0.46,0,0.84,0.92,0.66);        // 放映台底座
    pBox(0x3a4654,0,0.94,0,0.90,0.05,0.72);        // 金属台面
    pBox(0x181e26,0,1.18,0,0.52,0.40,0.56);        // 35mm 放映机机身
    pCyl(0xcbd6e0,-0.30,1.52,-0.08,0.18,0.05,0,0,PI*0.5); // 左后胶片盘
    pCyl(0xcbd6e0,-0.30,1.52,0.14,0.16,0.05,0,0,PI*0.5);  // 左前胶片盘
    pCyl(0x303a45,0,1.22,0.34,0.095,0.18,PI*0.5,0,0);     // 镜头筒（朝向 +Z 银幕）
    const pm=StoryExhibits.build('projector');
    pg.add(pm);
    const lensGlow=new THREE.Mesh(RIG.cylG(0.075,0.075,0.02,12),new THREE.MeshBasicMaterial({color:0xfff4c2}));
    lensGlow.rotation.x=PI*0.5;
    lensGlow.position.set(0,1.22,0.435);
    pg.add(lensGlow);
    R3.add(pg);
    pg.updateMatrixWorld(true);
    CITYPARTS.registerGroup(pg,{type:'kiosk',scope,layerY:baseY,pieces:pParts,wreckKey:spot.projectorKey,beforeBreak});

    // 2) 非碰撞视觉组（光束 + 正在播映的 10 米动态电影画面 + 爆米花特效，保证放映机与银幕之间 0 空气墙！）
    const g=new THREE.Group();
    g.name='story:ch2_indoor_cinema_hall';
    g.position.set(0,baseY,0);
    const maskParts=[];
    // 完整深色背框盖住原建筑 9.36×1.90 狭长白板，左右配经典影院红绒遮幅帘
    RIG.addPart(maskParts,RIG.boxG(Math.max(movieW+0.2,screenW-0.25),2.34,0.03),0x10131a,screenX,1.38,screenZ-0.165);
    const sideW=Math.max(0.25,(screenW-0.30-movieW)*0.5);
    for(const s of [-1,1]){
      const cx=screenX+s*(movieW*0.5+sideW*0.5);
      RIG.addPart(maskParts,RIG.boxG(sideW,2.38,0.08),0x6b1824,cx,1.38,screenZ-0.175);
      RIG.addPart(maskParts,RIG.boxG(0.08,2.38,0.10),0xd6a638,screenX+s*(movieW*0.5+0.04),1.38,screenZ-0.185);
    }
    const maskMesh=RIG.meshOf(maskParts,RIG.matBody());
    g.add(maskMesh);

    const canvas=inkCanvas(1920,800);
    const texture=new THREE.CanvasTexture(canvas);
    texture.encoding=THREE.sRGBEncoding;
    texture.generateMipmaps=true;
    const screenMat=new THREE.MeshBasicMaterial({map:texture});
    CinemaMovie.draw(texture,now,null,cinDone,cinDoneAt);
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(movieW,movieH),screenMat);
    screen.rotation.y=PI; // 正面朝北 (-Z) 面向观众席与放映机，2.40:1 比例完全端正不拉伸！
    screen.position.set(screenX,1.38,screenZ-0.195);
    g.add(screen);

    // 只生成光束侧面，避免端盖把银幕染白。窄端接镜头，远端按实际画幅展开。
    const position=[],index=[];
    for(const [x,y,z,w,h] of [[projX,1.22,projZ+.445,.14,.1],
        [screenX,1.38,screen.position.z-.006,movieW,movieH*.89]]){
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])position.push(x+u*w*.5,y+v*h*.5,z);
    }
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      index.push(i,j,j+4,i,j+4,i+4);
    }
    const beamMat=new THREE.MeshBasicMaterial({color:0xfff3c8,transparent:true,opacity:.06,depthWrite:false,side:THREE.DoubleSide});
    const shaft=MeshKit.geometry({position,index});
    shaft.computeVertexNormals();
    const beam=new THREE.Mesh(shaft,beamMat);
    beam.name='cinema:projection';
    g.add(beam);

    // 四瓣爆米花共用同一批次和原来的散落轨迹。
    const kernels=[],pose=new THREE.Matrix4();
    const flake=new THREE.IcosahedronGeometry(.057,0);
    for(let j=0;j<3;j++)RIG.addPart(kernels,flake,j?0xffe6a4:0xfff5cd,
      .046*Math.cos(j*2.094),j*.019-.025,.046*Math.sin(j*2.094));
    RIG.addPart(kernels,flake,0xc88c42,0,-.044,0);
    const popcorn=new THREE.InstancedMesh(RIG.bake(kernels),RIG.matBody(),22);
    popcorn.name='cinema:popcorn';
    popcorn.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    popcorn.visible=popcorn.frustumCulled=false;
    g.add(popcorn);

    R3.add(g);
    let lastTime=-99;
    function refresh(time,liveProj,done,doneAt){
      if(time-lastTime<(liveProj?.05:.10))return;
      lastTime=time;
      CinemaMovie.draw(texture,time,liveProj,done,doneAt);
    }
    function animate(time,done,doneAt){
      const lit=!(ceremony?.parent&&ceremony.visible);
      beam.visible=lensGlow.visible=screen.visible=lit;
      if(!lit){popcorn.visible=false;return;}
      const live=done&&time-doneAt<.68;
      const power=live?.89+.11*Math.cos((time-doneAt)*34):1;
      lensGlow.material.color.setRGB(power,power*.912,power*(done?.588:.765));
      pm.joints.reel1.rotation.x=time*1.95;
      pm.joints['reel-1'].rotation.x=time*1.65;
      beamMat.opacity=power*((done?.075:.055)+Math.sin(time*6)*.015);
      if(!done)return;
      const age=time-doneAt;
      popcorn.visible=age>=0&&age<3.8;
      if(!popcorn.visible)return;
      const u=age/3.8;
      for(let i=0;i<popcorn.count;i++){
        const a=i*.38,r=.5+u*(3.2+(i%4)*.8);
        const h=1.2+Math.sin(Math.min(1,u*1.35)*PI)*(1.9+(i%3)*.4)-u*1.2;
        pose.makeRotationX(i*4.21+age*(3.8+i%5)).setPosition(projX+Math.cos(a)*r,Math.max(.08,h),projZ+2+Math.sin(a)*r);
        popcorn.setMatrixAt(i,pose);
      }
      popcorn.instanceMatrix.needsUpdate=true;
    }
    function dispose(){
      releaseInk(canvas);
      StoryProps.dispose(pg);
      StoryProps.dispose(g);
      texture.dispose();
    }
    function premiere(time){
      CinemaMovie.draw(texture,time,null,true,time);
      lastTime=-99;
    }
    return {refresh,animate,premiere,dispose};
  }

  return {build,pauseFor};
})();
