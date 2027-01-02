const POLICE_STATION=(()=>{
  const {id,cx,cz}=PolicePlan;
  let model,vehicles,warm,photo=0,ticket=0,portraitUntil=0;
  const layers=level=>model?[model.parts['floor'+level],model.parts['skin'+level],model.parts['lift'+level],
    ...(!level?[model.parts.front,model.parts.westLeaf,model.parts.eastLeaf,model.parts.fleet,model.parts.wash0,model.parts.wash1]:level===3?[model.parts.roof]:[])]:[];
  const walls=()=>model?[model.parts.front,...PolicePlan.heights.map((_,i)=>model.parts['skin'+i])]:[];
  function reset(){
    PrecinctFleet.reset(vehicles);
    photo=ticket=portraitUntil=0;
    if(model)policeIdentity(model.monitor,photo);
  }
  // 停车位和停车场共用车辆归属、车顶、车底线路、损毁及救援残骸。四只车轮分别阻挡角色。
  function parked(spec,i){
    const {x,z,yaw}=spec,y=i?.206:.139,{wid,len,color,wheel}=RoadFleet.patrol;
    const owner=CITYPARTS.group('parkedcar',o=>{
      o.vehiclePose={...spec,y,wid,len,color,kind:'sedan'};
      o.parts=[];
      const piece=(u,v,w,d,low,h)=>o.parts.push([x+u*Math.cos(yaw)+v*Math.sin(yaw),
        z-u*Math.sin(yaw)+v*Math.cos(yaw),w,d,low+y,h,yaw]);
      piece(0,0,wid,len,.32,.746);
      piece(0,-.23,1.72,2.79,1.066,.639);
      for(const a of [-1,1])for(const v of wheel.axles)piece(a*wheel.track,v,.27,.734,0,wheel.R*2);
      CITYPARTS.bounds(o,x,y,z,wid,1.86,len);
    },'works',i?id+':0':'street');
    if(!i)for(const [x,z,w,d,low,h,a] of owner.parts)CONTACT3.cityPart(x,z,w,d,low,h,a,false,owner);
    return owner;
  }
  // Inscribed boxes stay clear of rounded corners, doors and glass.
  const cover=[];
  function frontCover(x,y,z,w,h,d){
    cover.push(new THREE.Box3(new THREE.Vector3(cx+x-w/2,y-h/2,cz+z-d/2),
      new THREE.Vector3(cx+x+w/2,y+h/2,cz+z+d/2)));
  }
  let apronCover;
  function prepareCover(eye,view){
    if(!model||G.inBuilding||!eye?.isPerspectiveCamera||eye.position.y>15||
       Math.abs(eye.position.x-cx)>59||Math.abs(eye.position.z-cz)>56)return;
    const front=model.parts.front;
    for(let p=front;p;p=p.parent)if(!p.visible)return;
    for(const m of front.children)if(m._kitBaked&&(!m.visible||!m.material.visible||BuildingCuts.pierced(m)))return;
    for(const b of cover)if(view.intersectsBox(b)&&!b.containsPoint(eye.position))VISIBILITY3.detailWall(b);
    VISIBILITY3.blockSlab(apronCover,view);
  }
  function build(){
    vehicles=PolicePlan.fleet.map(parked);
    model=policeBuilding(CITY3D,vehicles);
    cover.length=0;
    frontCover(-8.47,9.79,5.83,5.73,19.17,1.34);
    frontCover(-8.47,9.79,5.83,4.63,19.17,2.44);
    frontCover(.26,4.91,9.576,11.83,1.32,.51);
    for(const x of [-19.18,-15.16,-11.19])frontCover(x,2.46,5.56,.385,4.62,.61);
    for(const x of [-17.15,-13.16])frontCover(x,4.14,5.56,3.65,1.25,.45);
    for(const z of [5.768,8.985])frontCover(6.32,2.32,z,.23,4.12,.23);
    apronCover=VISIBILITY3.slab([[-5.58,4.72],[6.21,4.72],[6.21,9.69],[-5.58,9.69]]
      .map(([x,z])=>[cx+x,4.48,cz+z]));
    warm=SceneSubmit.createPrewarmer(model.root);
    slide(0,false);
    for(const group of [model.parts.wash0,model.parts.wash1]){
      CITYPARTS.registerGroup(group,{type:'door',scope:id+':0',layerY:PolicePlan.heights[0]});
    }
    for(const q of PolicePlan.panels(0)){
      const panel={family:'curtain',get broken(){return BuildingDamage.ruined(id)||BuildingDamage.open(id,0,q.x,q.z);}};
      CONTACT3.cityPart(q.cx,q.cz,q.w,q.depth,q.low,5-q.low,q.yaw,false,panel);
    }
    const yard={get broken(){return BuildingDamage.ruined(id);}};
    const fixed=(x,z,w,d,h,round=false)=>CONTACT3.cityPart(cx+x,cz+z,w,d,.1,h,0,round,yard);
    for(const x of [-20.746,-10.631])fixed(x,16.731,.46,.44,1.37);
    for(const x of [-22.55,-9.31,7.546,14.966]){
      const z=x<-10?11.43:x<0?10.837:8.042;
      fixed(x,z,2.011,2.405,.59);fixed(x,z,.23,.23,2.6,true);
    }
    for(const x of [-14.394,.788,15.984])fixed(x,-10.883,14.16,1.483,.55);
    fixed(-22.786,14.434,1.923,1.348,.55);fixed(-8.55,12.886,1.923,1.348,.55);
    fixed(-6.013,12.124,2.325,1.064,.55);fixed(11.134,7.516,4.592,.993,.55);
    for(const x of [9.942,12.337])fixed(x,8.45,2.262,.46,.55);
    for(const x of [-4.44,-3.212,1.202,2.429])fixed(x,12.43,.18,.18,.92,true);
    fixed(4.57,12.266,1.553,.436,4);
    fixed(6.32,8.985,.27,.27,4.27);fixed(6.32,5.768,.45,.44,4.28);
    for(const x of [-4.938,2.938])fixed(x,6.337,.56,.56,1.23,true);
    fixed(21.61,1.14,2.32,5.85,1.35);fixed(21.61,.56,1.85,2.9,2.49);
    fixed(21.64,-6.41,4.19,.71,1.82);
    return model.root;
  }
  // 玩家在车库内时 G.cars 是室内列表。把过门车辆在本层投影一次，沿用室外原车引用。
  const movingBoxes=[];
  function garageContacts(list,x0,z0,x1,z1,low,high){
    const c=vehicles[1].unit;
    if(!c||c.towed||c.tow||c.lost||c.y/TILE>742.2)return;
    const p=c.rest||VehicleSupport.story(c);
    if(p.x<x0-3||p.x>x1+3||p.z<z0-3||p.z>z1+3)return;
    const center={...p,y:p.y-PolicePlan.heights[0]};
    const b=VehicleSupport.bodyBox(movingBoxes,0,center,0,0,c.h/TILE,c.w/TILE,.055,1.72,c);
    if(b.high>low&&b.low<high)list.push(b);
  }
  function bindFurniture(plan){
    const list=model.furnishings[plan.level];
    for(const o of plan.objs){
      if(!o.fixtureName)continue;
      const mesh=list.get(o.fixtureName);
      if(o.broken){CITYPARTS.remove(mesh);continue;}
      Object.assign(o,{residentGeometry:mesh,fragments:mesh.fragments,group:mesh.group});
    }
  }
  // 同一设备完成拍照和档案比对。状态随本局保留，破损后不会继续弹出提示。
  function offer(ctx){
    if(G.inBuilding?.riding||CITYGAME.onStairs())return null;
    const onStool=ctx.plan.level===1&&rat.jumpY>.78&&rat.jumpY<1.03&&
      Math.hypot(rat.x/TILE-cx-9.2,rat.y/TILE-cz+1.671)<.66;
    const labels={stool:onStool?['遥控拍照','调取湿地档案','再拍一次'][photo]:null,ticket:'自助取号',info:'查询业务窗口',service:'核对叫号',
      camera:['按下快门','调取湿地档案','再拍一次'][photo],photo:['查看拍照提示','调取湿地档案','重置影像'][photo],
      chart:'查看桥南海域图','sea-table':'查看海防值班图'};
    let best,dist=1.89;
    for(const o of ctx.plan.objs){
      const key=o.fixtureName;
      if(!labels[key]||o.broken||o.thrown)continue;
      if((key==='camera'||key==='stool')&&!ctx.plan.objs.some(q=>q.fixtureName==='photo'&&!q.broken))continue;
      if(key==='stool'&&!ctx.plan.objs.some(q=>q.fixtureName==='camera'&&!q.broken))continue;
      const w=key==='service'?3.64:key==='chart'?7.36:0;
      const x=clamp(rat.x/TILE,o.centerX-w,o.centerX+w),z=o.centerZ;
      const d=Math.hypot(rat.x/TILE-x,rat.y/TILE-z);
      if(d>=dist+(key==='sea-table'?1.35:0)||key==='service'&&rat.y/TILE<z)continue;
      dist=d;
      best={kind:'indoorProgram',ref:{o,station:true},label:labels[key],button:'E',x:x*TILE,y:z*TILE,
        r:(key==='sea-table'?3.24:1.89)*TILE,anchor:{x,z,base:ctx.baseY,r:.5,h:key==='chart'?2:1.23}};
    }
    return best;
  }
  function use(ctx,target){
    const o=target.ref.o;
    if(offer(ctx)?.ref.o!==o)return false;
    const key=o.fixtureName;
    let message;
    if(key==='photo'||key==='camera'||key==='stool'){
      if(key!=='photo'||photo){
        if(key==='stool'){
          portraitUntil=G.t+3.4;
          rat.ang=Math.PI/2;
        }
        photo=(photo+1)%3;
        policeIdentity(model.monitor,photo);
        AU.tone(AU.now(),photo===1?410:670,photo===1?180:960,.115,.045);
      }
      message=['请到三脚架旁按下快门','在逃嫌疑鼠！请调取湿地档案','一级保护水鼠，请保持观察距离'][photo];
    }else if(key==='ticket'){
      ticket=ticket%99+1;
      message='A'+String(ticket).padStart(2,'0')+' 号，请到 0'+(1+(ticket-1)%3)+' 窗口';
      addNoise(6,o.centerX*TILE,o.centerZ*TILE);
    }else if(key==='service')message=ticket?'请 A'+String(ticket).padStart(2,'0')+' 号办理业务':'请先到左侧自助取号';
    else if(key==='info')message='失物招领在东侧，影像采集请上二楼';
    else if(key==='chart')message='橙点是清岬警察局，北面是青岬大桥';
    else message='观海平台在东侧，救援艇停在楼下';
    if(key!=='stool')UI3.toast(message,'info');
    return true;
  }
  // 玻璃门在远处也保留，开合和破裂均由入口系统控制。
  function slide(k,broken){
    if(!model)return;
    const {westLeaf,eastLeaf}=model.parts;
    westLeaf.visible=eastLeaf.visible=!broken;
    westLeaf.position.x=(1-k)*1.606;
    eastLeaf.position.x=-westLeaf.position.x;
  }
  function update(eye,dt){
    if(!model)return;
    model.root.visible=!CITYBREACH.ruined(id);
    if(!model.root.visible)return;
    if(warm&&Math.hypot(rat.x/TILE-cx,rat.y/TILE-cz)<106&&warm(1.7))warm=null;
    const door=CITYGAME.doorState();
    slide(door.building===id?door.k:0,door.building===id?door.broken:CITYDAMAGE.destroyed('door:'+id));
    const p=G.inBuilding?.id===id?CITYGAME.current()?.plan:null;
    const away=!p||p.liftAway||Math.abs(CITYGAME.elevatorRig().group.position.y-p.floorY)>2.55;
    for(let i=0;i<4;i++)model.parts['lift'+i].visible=away||p.level!==i;
    for(let k=0;k<2;k++){
      const door=model.parts['wash'+k],x=cx+10.061+2.531*k;
      const near=p?.level===0&&Math.abs(rat.x/TILE-x)<.85&&Math.abs(rat.y/TILE-cz+5.216)<1.48;
      door.position.x+=clamp((near?1.16:0)-door.position.x,-dt*3,dt*5);
    }
    const light=(DAY3.view?.lamps||0)*clamp((Math.hypot(eye.x-cx,eye.z-cz)-18)/20,0,1);
    for(const m of model.windows)m.material.emissiveIntensity=light*.39;
  }
  // 在照相凳上使用遥控快门。保持玩家实体和位置，跳下或走开立即退出取景。
  function posing(){
    if(G.t>=portraitUntil)return false;
    if(G.inBuilding?.id===id&&G.inBuilding.level===1&&rat.jumpY>=.78&&rat.jumpY<=1.03&&
       Math.hypot(rat.x/TILE-cx-9.2,rat.y/TILE-cz+1.671)<=.66&&!Capture.active())return true;
    portraitUntil=0;
    return false;
  }
  function portrait(camera){
    if(!posing())return;
    // 与设计稿的 66.5° 取景范围一致，按玩家视野设置调整镜头距离。
    const distance=Math.tan(66.5*Math.PI/360)/Math.tan(camera.fov*Math.PI/360);
    camera.position.set(cx+11.728-.087*distance,6.729+.115*distance,cz-2.08+3.868*distance);
    camera.lookAt(cx+11.728,6.729,cz-2.08);
    camera.updateMatrixWorld();
  }
  return {build,prepareCover,reset,update,portrait,posing,offer,use,get photo(){return photo;},garageContacts,bindFurniture,layers,walls,get root(){return model?.root;},
    get garage(){return vehicles?.[1];},get vehicles(){return vehicles;}};
})();
