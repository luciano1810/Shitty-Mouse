function cityEntrance(space,lobby){
  const {releasePreview,discardLobby,prepareLobby,showLobby,updateApertures}=lobby;
  const {doorState,opened}=space;
  const doorGap=(h,x=rat.x/TILE,z=rat.y/TILE)=>(x-h.cx)*h.nx+(z-h.cz)*h.nz;
  const doorSide=(h,x=rat.x/TILE,z=rat.y/TILE)=>(x-h.cx)*h.nz-(z-h.cz)*h.nx;

  function placeDoor(b){
    const opening=BuildingDoors.threshold(b);
    const {x,z}=opening;
    const {px,pz,nx,nz}=BuildingDoors.mounting(b);
    space.view.doorRig.place(b,px,pz,nx,nz);
    const wreckKey='door:'+b.id;
    const broken=CITYDAMAGE.destroyed(wreckKey);
    const {style,leaf}=BuildingDoors.doorSpec(b);
    const skin=style==='shutter_roll'?'doorRoll':
      style==='apt_security'||style==='industrial_steel'?'doorSteel':
      style==='glass_auto'||style==='hotel_brass'?null:'doorWood';
    // 沿用触发器的耐久、报价和接触范围。碎片单独读取门扇漆色。
    const doorSkin=skin&&{entry:skin,paint:'#'+leaf.toString(16).padStart(6,'0'),finish:skin==='doorWood'?'wood':'metal'};
    space.view.doorRig.leafOwner={x:px,z:pz,family:'entry',type:'glassDoor',wreckKey,broken,doorSkin,
      impact:space.view.doorRig.impact};
    const target=opened.has(b.id)||broken?1:0;
    Object.assign(doorState,{building:b,insideX:x,insideY:z,target,k:target,opening,breaches:[]});
  }
  function poseDoor(){
    space.view.doorRig.pose(doorState.k,!!(space.preview||space.current));
    CONTACT3.door(space.view.doorRig);
    updateApertures();
  }
  function shatterDoor(o){
    if(o!==space.view.doorRig.leafOwner || !doorState.building)return;
    Openings.shatterEntry(doorState.building);
    opened.add(doorState.building.id);
    doorState.k=doorState.target=1;
    showLobby(doorState.building);
    poseDoor();
  }
  function forgetDoor(){
    doorState.followers=null;
    discardLobby();
    releasePreview();
    Object.assign(doorState,{k:0,target:0,near:false,building:null,opening:null,breaches:[]});
    if(space.view){
      space.view.doorRig.group.visible=false;
      space.view.doorRig.leafOwner=null;
      CONTACT3.door(space.view.doorRig);
    }
  }

  // 新湾城的开敞廊和地下通道在两侧使用同一份房间，只切换碰撞地图。
  function bayPassage(){
    if(space.ride||space.climb||G.floor||rat.deck||BAYRAIL.active())return;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(rat.bayTunnel){
      if(!newBayRoads.project(x,z)){rat.bayTunnel=false;return;}
      if(x>613&&x<614&&Math.abs(z-241)<2.5&&!CITYBREACH.ruined('xinwancheng')){
        rat.bayTunnel=false;
        CITYGAME.enterBuilding('xinwancheng',1,{passage:true});
      }
    }else if(space.current?.plan.newBay&&space.current.level===1&&x<613&&x>612&&Math.abs(z-241)<2.5){
      CITYGAME.leaveBuilding({curb:true});rat.bayTunnel=true;
    }
  }
  function bayDoor(){
    const inside=space.current?.plan.newBay;
    if(rat.bayTunnel||space.ride||space.climb||G.floor||rat.deck||BAYRAIL.active()||G.inBuilding&&(!inside||space.current.level!==2))return false;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!inside&&(x<578||x>661||z<193||z>249))return false;
    const b=CITY3D.getBuilding('xinwancheng');
    if(!b||CITYBREACH.ruined(b.id))return false;
    const gates=[...CITYBREACH.entrances(b.id)];
    for(const porch of newBayArcades)gates.push(...porch.openings);
    if(!inside&&!gates.some(h=>Math.hypot(x-h.cx,z-h.cz)<8))return false;
    if(doorState.building)forgetDoor();
    if(!inside&&!showLobby(b))return false;
    const threshold=()=>CONTACT3.threshold(space.current?.plan||space.preview?.plan,gates);
    threshold();
    const crossed=gates.some(h=>{
      const gap=doorGap(h);
      // 从车站侧向走出时，落点会越过北侧门槛。
      const depth=h.nz===-1&&h.cz===203?1.7:.8;
      return Math.abs(doorSide(h))<.53&&(inside?gap>.001&&gap<.8:gap<-.001&&gap> -depth);
    });
    if(crossed){
      if(inside)CITYGAME.leaveBuilding({walk:true});
      else CITYGAME.enterBuilding(b.id,2,{walk:true});
      threshold();
    }
    return true;
  }
  function updateDoor(dt){
    if(bayDoor())return;
    const d=doorState;
    // 首层仍在视野内时，保留大堂对街面外壳的开孔。提前清除开孔会让
    // 商场的橱窗背板重新盖住平台。通行时由 updateApertures 单独停用门槛。
    if(rat.bayTunnel || G.floor || G.inBuilding?.level || TIDE_FRAME.inside() || rat.deck || BAYRAIL.active()){
      if(d.building||space.preview)forgetDoor();
      return;
    }
    let b=space.current?.building;
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!b){
      // 贴门转身时仍跟随这副门，防止相邻两户轮流抢占入口。
      const hole=CITYBREACH.nearby(x,z);
      const keep=d.building && !CITYBREACH.ruined(d.building.id) &&
        Math.abs(doorGap(d.opening))<1.29 && Math.abs(doorSide(d.opening))<.96;
      if(keep)b=d.building;
      else if(hole && Math.hypot(x-hole.cx,z-hole.cz)<1.62)b=CITY3D.getBuilding(hole.id);
      else{
        const e=CITY3D.entrancesNear(rat.x,rat.y,16*TILE)?.find(e=>e.buildingId!==TIDE_SITE.terminal.id&&!CITYBREACH.ruined(e.buildingId));
        if(e)b=e.building||CITY3D.getBuilding(e.buildingId);
        if(hole && (!b || Math.hypot(x-hole.cx,z-hole.cz)<Math.hypot(x-b.entrance.x-.5,z-b.entrance.y-.5)))
          b=CITY3D.getBuilding(hole.id);
      }
    }
    if(!b || b.airport || b.marina || b.newBay || CITYBREACH.ruined(b.id)){
      if(d.building||space.preview)forgetDoor();
      return;
    }
    if(d.building!==b){
      if(d.building && !space.view.doorRig.leafOwner?.broken)opened.delete(d.building.id);
      forgetDoor();
      placeDoor(b);
    }
    const gap=doorGap(d.opening),side=doorSide(d.opening);
    const dist=Math.hypot(gap,side);
    d.near=dist<1.82 && Math.abs(side)<1.07;
    if(!G.inBuilding && dist>5.25 && !space.view.doorRig.leafOwner.broken){
      opened.delete(b.id);d.target=0;
    }
    if(space.view.doorRig.leafOwner.broken)d.target=1;
    // 防夹：玻璃滑门不能在鼠身或尾部穿过门线时合拢。
    if(d.k>.31 && !d.target && Math.abs(gap)<.67 && Math.abs(side)<.83){
      d.target=1;opened.add(b.id);
    }
    const openSpeed=space.view.doorRig.mode==='roller'?2.65:space.view.doorRig.mode==='swing1'?3.65:3.35;
    d.k=clamp(d.k+dt*(d.target?openSpeed:-2.62),0,1);
    const breachRange=space.preview?.building===b?7.5:6.0;
    const needsView=G.inBuilding || d.k>0 && dist<6 ||
      CITYBREACH.entrances(b.id).some(h=>Math.hypot(x-h.cx,z-h.cz)<breachRange);
    if(needsView)showLobby(b);
    else if(space.preview)releasePreview(d.k===0 && dist<=5.25);
    else if(dist<(b.complex?16:13) && gap>-.6)prepareLobby(b,false);
    else if(space.staged && dist>17.5)discardLobby();
    if(space.preview){
      space.preview.built.streetView(Tide.inspectionCamera?.position||R3.camera.position);
      space.preview.built.update(dt);
    }
    space.view.doorRig.group.visible=dist<7.9 || !!G.inBuilding || space.preview?.building===b;
    poseDoor();
  }
  function doorTarget(){
    const d=doorState,b=d.building;
    if(!b || !d.near || !space.view.doorRig.group.visible || space.view.doorRig.leafOwner?.broken ||
       G.floor || rat.deck || BAYRAIL.active() || space.ride || space.climb ||
       G.inBuilding && (G.inBuilding.id!==b.id || G.inBuilding.level) || CITYBREACH.ruined(b.id))return null;
    const h=d.opening,gap=doorGap(h);
    if(Math.abs(gap)>1.82||Math.abs(doorSide(h))>1.07||d.target&&Math.abs(gap)<.69)return null;
    const facing=Math.cos(rat.ang)*h.nx+Math.sin(rat.ang)*h.nz;
    if(G.inBuilding && (d.target || Math.abs(gap)>.75) && facing<.28)return null;
    // 对准关闭的门时，路人经过门口不应抢走开门键。背向门或已开门仍按距离选择。
    // 视线检测落在玩家这一侧的拉手前，避免玻璃门板本身挡住目标。
    const offset=clamp(gap,-.31,.31),lateral=clamp(doorSide(h),-.34,.34);
    return {kind:G.inBuilding?'exit':'building',ref:{building:b},x:h.cx*TILE,y:h.cz*TILE,
      doorFocus:!d.target && (G.inBuilding?facing:-facing)>.42,
      handle:{x:(h.cx+h.nx*offset+h.nz*lateral)*TILE,y:(h.cz+h.nz*offset-h.nx*lateral)*TILE},
      r:34,label:b.name||'街屋',verb:d.target?'关门':'开门',
      hint:d.target?'门已打开，直接走过门槛':'门开后可自由进出'};
  }
  function toggleDoor(t){
    const focus=doorTarget();
    if(!focus || t.ref?.building?.id!==focus.ref.building.id || t.kind!==focus.kind)return false;
    const b=focus.ref.building,d=doorState;
    if(!d.target){
      if(!showLobby(b))return false;
      if(d.opening && d.k<.05)space.view.doorRig.swingSign=doorGap(d.opening)>=0?1:-1;
      opened.add(b.id);d.target=1;
    }else{opened.delete(b.id);d.target=0;}
    AU.emit('door',Object.assign(auXY(),{style:space.view.doorRig.style,open:!!d.target}));
    return true;
  }
  function openLobbyDoor(){
    if(!G.inBuilding || G.inBuilding.level || space.ride || space.climb || !doorState.building)return false;
    const wasShut=!doorState.target;
    opened.add(doorState.building.id);doorState.target=1;
    return wasShut;
  }
  // 门两边共享世界坐标。跟在身后的猫自己走过门槛后才交给另一侧。
  function followThroughDoor(dt){
    const d=doorState,t=d.followers;
    if(!t || !dt)return;
    const {h,from,sign}=t;
    if((h.main && d.k<.43) || space.ride || space.climb || from===G.cats || !space.current && !space.preview){
      d.followers=null;return;
    }
    for(const c of t.cats){
      const i=from.indexOf(c);
      if(i<0 || !CITYCATS.chasing(c))continue;
      const dx=(h.cx+sign*h.nx*.25)*TILE-c.x,dy=(h.cz+sign*h.nz*.25)*TILE-c.y;
      const k=Math.min(1,c.def.speed*dt/(Math.hypot(dx,dy)||1));
      c.ang=Math.atan2(dy,dx);
      CONTACT3.move(c,dx*k,dy*k,13);
      c.safeX=c.x;c.safeY=c.y;
      if(sign*doorGap(h,c.x/TILE,c.y/TILE)<=0)continue;
      from.splice(i,1);
      CITYCATS.arrive(c);
    }
    if((t.left-=dt)<=0)d.followers=null;
  }
  function tryCross(){
    const d=doorState,b=d.building;
    if(!b || space.ride || space.climb || G.inBuilding?.level || !space.preview && !space.current || CITYBREACH.ruined(b.id))return;
    const inside=!!G.inBuilding;
    function crossed(h){
      const gap=doorGap(h);
      return Math.abs(doorSide(h))<.51 && (inside?gap>.002 && gap<.9:gap<-.002 && gap>-.9);
    }
    const h=d.k>=.43 && crossed(d.opening)?d.opening:d.breaches.find(crossed);
    if(!h)return;
    if(G.pursuit){
      const cats=G.cats.filter(c=>CITYCATS.chasing(c) &&
        Math.abs(doorGap(h,c.x/TILE,c.y/TILE))<.84 && Math.abs(doorSide(h,c.x/TILE,c.y/TILE))<.43 &&
        CITYCATS.direct(c,h.cx*TILE,h.cz*TILE));
      d.followers=cats.length?{cats,h,from:G.cats,sign:inside?1:-1,left:1}:null;
    }
    if(inside)CITYGAME.leaveBuilding({walk:true});
    else CITYGAME.enterBuilding(b.id,0,{walk:true});
  }
  function readDoor(){
    const doorRig=space.view?.doorRig;
    return {
      building: doorState.building ? doorState.building.id : null,
      name: doorState.building ? doorState.building.name : '',
      k: +doorState.k.toFixed(3),
      target: doorState.target,
      near: doorState.near,
      preview:space.preview?.building.id??null,broken:!!doorRig?.leafOwner?.broken,
      inside: { x: doorState.insideX, y: doorState.insideY },
      style: doorRig?.style,
      mode: doorRig?.mode,
      visible: !!doorRig?.group.visible
    };
  }
  return {readDoor,shatterDoor,openLobbyDoor,doorTarget,toggleDoor,forgetDoor,updateDoor,
    bayPassage,followThroughDoor,tryCross};
}
