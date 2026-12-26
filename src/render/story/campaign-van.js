const CampaignVan = (() => {
  'use strict';
  const PI=Math.PI;
  // 两侧与尾门共用一张画布，文字始终朝外，追车时也能看到任务标识。
  function campaignPanelMaterial(){
    const cv=inkCanvas(768,256);
    const ctx=cv.getContext('2d');
    ctx.fillStyle='#fff5d9';
    ctx.fillRect(0,0,768,256);
    ctx.fillStyle='#bd2825';
    ctx.fillRect(246,0,522,256);
    ctx.fillStyle='#ffd04b';
    ctx.fillRect(246,0,12,256);
    const circle=(x,y,r,color)=>{
      ctx.fillStyle=color;
      ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
    };
    const ink='#192b39';
    circle(120,134,49,ink);
    circle(82,98,26,ink);
    circle(158,98,26,ink);
    for(const x of [104,136])circle(x,132,6,'#fff5d9');
    circle(120,155,8,'#ffac80');
    ctx.strokeStyle='#da3025';ctx.lineWidth=17;
    ctx.beginPath();ctx.arc(120,128,94,0,2*PI);ctx.stroke();
    ctx.beginPath();ctx.moveTo(54,62);ctx.lineTo(186,194);ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#ffdf80';ctx.font='bold 48px sans-serif';
    ctx.fillText('潮 湾 保 险',513,41);
    ctx.fillStyle='#fff9eb';ctx.font='900 148px sans-serif';
    ctx.fillText('零鼠患',513,154);
    return StoryProps.placard(cv);
  }

  function fitBroadcastKit(body,roof){
    const kit=[],glow=[];
    const navy='#1c303f',cream='#fff4d8',red='#d62c25',steel='#a6b4b8';
    const part=(w,h,d,c,x,y,z,r=.012)=>RIG.addPart(kit,FORM3.bevel(w,h,d,r),c,x,y,z);
    const poster=campaignPanelMaterial();
    // 货斗防滑筋顶面位于车宽的 .5955 倍处。踏垫顶面与乘员共用一个局部锚点。
    const deck=.5955*1.66,platform={dx:0,dz:-4.15*.275,y:deck+.031};
    part(1.16,.027,1.25,navy,0,deck+.013,platform.dz);
    for(let j=-4;j<=4;j++)part(1.12,.005,.024,'#384849',0,platform.y-.0025,platform.dz+.128*j,.002);
    for(const side of [-1,1]){
      for(const t of [-1.71,-.72])part(.046,.195,.045,steel,side*.74,1.597,t);
      part(.053,.054,1.04,steel,side*.74,1.69,-1.215);
      part(.069,.071,.39,navy,side*.74,1.69,-1.215);
    }
    const panel=(x,z,yaw)=>{
      // 纵向和横向的套件缩放不同，按世界尺寸内接同一张 3:1 海报。
      const sx=yaw===PI?body.scale.x:body.scale.z,sy=body.scale.y;
      const height=Math.min(1.38*sx/3,.46*sy);
      const face=new THREE.Mesh(new THREE.PlaneGeometry(3*height/sx,height/sy),poster);
      face.position.set(x,1.245,z);
      face.rotation.y=yaw;
      body.add(face);
    };
    // 货斗围板下沿咬合原车护边，留出中间的广播员站位。
    for(const s of [-1,1]){
      part(.084,.54,1.54,navy,s*.756,1.245,-1.19,.025);
      panel(s*.801,-1.19,s*PI/2);
      part(.09,.035,1.53,steel,s*.756,1.515,-1.19);
      for(const z of [-1.92,-.46]){
        part(.096,.57,.054,cream,s*.756,1.247,z);
        for(const y of [1.06,1.44])RIG.addPart(kit,RIG.cylG(.015,.015,.012),navy,s*.806,y,z,0,0,PI/2);
      }
      // 腰线收在轮拱之间，避免切过轮胎。
      part(.106,.156,1.72,red,s*.784,.694,0);
      part(.108,.042,1.72,cream,s*.785,.788,0);
      for(let i=0;i<3;i++)RIG.addPart(kit,RIG.boxG(.014,.13,.076),cream,s*.841,.694,.38+i*.15,-.42);
    }
    part(1.51,.54,.082,navy,0,1.245,-1.948,.024);
    panel(0,-1.992,PI);
    part(1.5,.035,.086,steel,0,1.515,-1.948);

    // +Z 为车头。双横梁架在驾驶室顶，号筒由外壳、内壁和中心相位塞组成。
    for(const z of [-.05,.45]){
      for(const s of [-1,1])part(.12,.09,.115,navy,s*.447,roof+.022,z);
      part(1.15,.054,.09,steel,0,roof+.08,z);
    }
    const hornY=roof+.407;
    const shell=points=>new THREE.LatheGeometry(points.map(([r,z])=>new THREE.Vector2(r,z)),24);
    const outer=shell([[.089,0],[.108,.18],[.152,.32],[.267,.5]]);
    const inner=shell([[.254,.5],[.136,.32],[.092,.18],[.073,0]]);
    for(const s of [-1,1]){
      const x=s*.319;
      part(.12,.055,.62,navy,x,roof+.123,.2);
      part(.079,.21,.105,steel,x,roof+.239,.104);
      const axial=(geo,c,z)=>RIG.addPart(kit,geo,c,x,hornY,z,PI/2);
      axial(RIG.cylG(.12,.104,.21,14),navy,-.014);
      axial(RIG.cylG(.126,.126,.048,14),red,.052);
      axial(outer,cream,.086);
      axial(inner,'#774036',.086);
      axial(RIG.cylG(.047,.067,.35,14),navy,.26);
      axial(RIG.cylG(.03,.048,.046,14),steel,.456);
      RIG.addPart(kit,RIG.torusG(.26,.023,8,24),red,x,hornY,.586);
    }
    // 前檐分段灯条，中央灯沿用巡游和翻车的闪烁时序。
    part(1.09,.06,.14,navy,0,roof+.027,.672);
    for(const s of [-1,1])for(let i=0;i<3;i++){
      RIG.addPart(glow,FORM3.bevel(.124,.074,.115,.016),i===1?'#fff3b4':'#ff791a',s*(.18+i*.137),roof+.092,.672);
    }
    const vanStrobe=new THREE.Mesh(FORM3.bevel(.2,.076,.118,.016),new THREE.MeshBasicMaterial({color:0xff4422}));
    vanStrobe.position.set(0,roof+.093,.672);
    const trim=new THREE.Mesh(RoadModels.bakeTrim(kit),RoadModels.vehicleFinish());
    trim.castShadow=trim.receiveShadow=true;
    body.add(trim,new THREE.Mesh(RIG.bake(glow),RIG.matGlow()),vanStrobe);
    const vanWaveRing=new THREE.Mesh(
      new THREE.RingGeometry(.35,.41,40),
      new THREE.MeshBasicMaterial({color:0xffe46b,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false})
    );
    vanWaveRing.rotation.x=-PI/2;
    vanWaveRing.position.set(0,hornY,.63);
    body.add(vanWaveRing);
    return {vanStrobe,vanWaveRing,platform};
  }
  function build(car){
    const root=new THREE.Group();
    root.name='story:ch2_propaganda_van';
    const base=RoadModels.vehicleMesh(car.kind,car.color,{len:car.w/TILE,wid:car.h/TILE});
    root.add(base);
    const {mount,wheelMesh,wheel,roof}=base.userData;
    // 广告套件按车身局部尺寸装配，驾驶室上方的号筒也计入净高。
    const kit=new THREE.Group();
    kit.scale.set(car.h/TILE/1.70,car.h/TILE/1.66,car.w/TILE/4.15);
    root.add(kit);
    const {vanStrobe,vanWaveRing,platform}=fitBroadcastKit(kit,roof/kit.scale.y);
    platform.y*=kit.scale.y;
    platform.dz*=kit.scale.z;
    car.lane.height3=roof+.69*kit.scale.y;
    vanWaveRing.userData.effect=true;
    root.position.set(car.x/TILE,car.deckY,car.y/TILE);
    root.rotation.y=car.yaw;
    R3.add(root);
    function drive(now,roll,steer){
      if(wheelMesh)RoadModels.writeWheels(wheelMesh,wheel,roll,steer);
      vanStrobe.material.color.setHex(Math.sin(now*12)>0?0xff3822:0xffe44d);
      const u=now*1.15%1;
      vanWaveRing.visible=true;
      vanWaveRing.scale.setScalar(.8+u*4.2);
      vanWaveRing.material.opacity=(1-u)*.65;
    }
    function wreck(now){
      vanWaveRing.visible=false;
      vanStrobe.visible=Math.sin(now*3)>.5;
    }
    return {root,mount,wheel,drive,wreck,platform};
  }

  return {build};
})();
