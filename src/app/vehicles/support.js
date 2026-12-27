// 车顶支撑和车底互动只遍历一份车辆清单。所有姿态使用米制坐标，
// 仅在读写旧城对象、剧情车辆和玩家位置时换算像素。
const RidingSurface=(()=>{
  function street(){
    return (!G.inBuilding||G.inBuilding.building.policeStation&&G.inBuilding.level===0&&!G.inBuilding.riding)&&!G.floor&&!G.inHole&&!G.fall&&!BAYRAIL.active();
  }
  function nearby(wx,wz,base,visit){
    const scope=WorldManager.layer();
    if(!G.inBuilding){
      CL3.nearCars(wx,wz,7.5,(c,mesh)=>{
        if(!c.active||c.drop>0||c.effect?.tow||c.effect?.towed)return;
        visit('traffic',c,c.effect?.rest||VehicleSupport.road(c),mesh,c.type,c.scale||1,c.effect);
      });
      for(const c of G.cars){
        if(c.dead||c.tow||c.towed||Math.abs(c.x/TILE-wx)>7.5||Math.abs(c.y/TILE-wz)>7.5)continue;
        if(c.kind==='flatbed')visit('service',c,c.pose,Flatbed.TRUCK_SPEC,c.kind,1,c);
        else visit('story',c,c.rest||VehicleSupport.story(c),{len:c.w/TILE,wid:c.h/TILE},c.kind||'sedan',1,c);
      }
      Response3.visitLoads((c,p)=>{
        if(Math.abs(p.x-wx)<7.5&&Math.abs(p.z-wz)<7.5)visit('wreck',c,p,p.from,p.from.kind,1,c);
      });
      for(const o of MAP[0].objs){
        const p=o._carPose;
        if(!p||o.broken||Math.abs(p.x-wx)>6||Math.abs(p.z-wz)>6)continue;
        visit('parkedObj',o,p,p,p.kind,1,o);
      }
    }
    if(G.inBuilding?.building?.policeStation&&!G.inBuilding.level){
      const c=POLICE_STATION.garage.unit;
      if(c&&!c.tow&&!c.towed&&!c.lost&&Math.hypot(c.x/TILE-wx,c.y/TILE-wz)<5)
        visit('story',c,c.rest||VehicleSupport.story(c),{len:c.w/TILE,wid:c.h/TILE},c.kind,1,c);
    }
    for(const o of CITYPARTS.query(wx,base-.2,wz,5.5,2.5,scope)){
      const p=o.vehiclePose;
      if(p&&!o.destroyed)visit('parkedPart',o,p,p,p.kind,1,o);
    }
    for(const w of CITYDAMAGE.parkedWrecks()){
      if(w.towed||w.tow||w.scope!==scope||Math.abs(w.x-wx)>6||Math.abs(w.z-wz)>6)continue;
      visit('wreck',w,w.rest,w,w.kind,1,w);
    }
  }
  const wreckProbe=[];
  // 侧翻车身、车板与斜板都从同一批实体截面求顶面。斜板上的落点相对铰链保存。
  // maxY 限制上方部件（如驾驶室顶）遮挡下方的车板落点。
  function section(parts,p,x,z,base,maxY=Infinity,pad=0){
    function find(margin){
      let best;
      for(const b of parts){
        if(b.high<base-.1)continue;
        let qx=x,qz=z;
        if(margin){
          const dx=x-b.x,dz=z-b.z,u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c;
          const cu=clamp(u,-b.hw,b.hw),cv=clamp(v,-b.hd,b.hd);
          if(Math.hypot(u-cu,v-cv)>margin)continue;
          qx=b.x+cu*b.c+cv*b.s;qz=b.z-cu*b.s+cv*b.c;
        }
        const dy=b.low-b.high,t=ContactMath.ray(b,qx,b.high,qz,0,dy,0,0);
        if(t===Infinity)continue;
        const y=b.high+dy*t;
        if(y>maxY||best&&y<=best.y)continue;
        best={...RigidSupport.local(b.hinge?p.ramp.hinge:p,qx,y,qz),y,hinge:b.hinge};
      }
      return best;
    }
    return find(0)||(pad?find(pad):undefined);
  }
  function carSupportAt(wx,wz,baseY,curJumpY=0,jumpVy=0,currentRide=null){
    if(!street())return null;
    let best=null;
    function consider(source,car,p,mesh,kind,scale,body){
      const riding=currentRide===car||body&&(currentRide===body||currentRide?.effect===body);
      const exploded=!!body?.exploded;
      const wreck=body?.chassis||body?.tow;
      const rampWalk=source==='service'||!!wreck;
      if(!riding&&!rampWalk&&curJumpY<=.06&&jumpVy<=0)return;
      if(!riding&&!wreck&&Math.abs(RigidSupport.top(p,wx,wz,0)-baseY)>1.35)return;
      const margin=riding?.32:jumpVy<=1.2?.22:.06;
      let q;
      if(wreck||source==='service'){
        if(wreck)VehicleSupport.wreckParts(body,wreckProbe);
        const pad=riding?.12:.04;
        q=section(wreck?wreckProbe:car.parts,p,wx,wz,baseY,baseY+curJumpY+margin,pad);
        if(!q)return;
      }else{
        q=CONTACT3.roofPoint(p,wx,wz,kind,mesh,scale,exploded);
        const pad=riding?.14:.08;
        if(Math.abs(q.lz)>mesh.len*scale*.5+pad||Math.abs(q.lx)>mesh.wid*scale*.5+pad)return;
      }
      const top=Math.max(0,q.y-baseY);
      if(curJumpY<top-margin||best&&top<=best.top)return;
      best={top,absTop:q.y,car,lx:q.lx,lz:q.lz,h:q.h,hinge:q.hinge,yaw:p.yaw,source,exploded,
        moving:source==='traffic'||source==='story'||source==='service'||source==='wreck'};
    }
    nearby(wx,wz,baseY,consider);
    return best;
  }
  // 在实际承运者更新姿态后调用，接力拖运时不重算落脚点。
  function carryRider(source){
    const s=rat.ride;
    if(!s)return;
    const carrier=(s.car.effect||s.car).tow||s.source==='wreck'||s.source==='service'?'recovery':s.source;
    if(carrier!==source)return;
    if(s.hinge&&(s.car.sliding||s.car.crashed)){
      playerSupport();
      rat.jumpVy=Math.max(rat.jumpVy||0,2.4);
      return;
    }
    const q=VehicleSupport.mounted(s);
    if(!q||G.over||!street()){
      playerSupport();
      if(s.car.effect?.crashed)rat.jumpVy=Math.max(rat.jumpVy||0,3.2);
      return;
    }
    rat.x=q.x*TILE;rat.y=q.z*TILE;
    const turn=CityMath.angleDiff(s.yaw,q.yaw);
    rat.ang-=turn;
    s.yaw=q.yaw;
    if(s.cabin){
      C3.yaw+=turn;
      s.y=q.y;
      return;
    }
    rat.jumpY=rat.carTopY=Math.max(0,q.y-playerGround());
  }
  function underCar(){
    rat.underCar=null;
    if(rat.hero==='capybara'||!street()||rat.onCar||rat.jumpY>.12)return null;
    const wx=rat.x/TILE,wz=rat.y/TILE,base=WorldManager.playerBase();
    nearby(wx,wz,base,(kind,ref,p,mesh,type,scale,body)=>{
      if(rat.underCar||body?.exploded||body?.tow)return;
      const baseY=RigidSupport.top(p,wx,wz,0);
      if(Math.abs(baseY-base)>.68)return;
      const {lx,lz}=RigidSupport.local(p,wx,baseY,wz);
      if(Math.abs(lz-(mesh.centerZ||0))>mesh.len*scale*.49||Math.abs(lx)>mesh.wid*scale*.47)return;
      const target={kind,x:p.x*TILE,y:p.z*TILE,baseY,burning:body?.burning>0};
      if(kind==='traffic'||kind==='story'||kind==='service'){
        rat.underCar={...target,car:ref,mesh,crashed:!!body?.crashed,
          sabotaged:body?.sabotageCount||0,cooldown:body?.sabotageCool||0};
      }else{
        rat.underCar={...target,obj:ref,pose:p,sabotaged:ref._sabotageCount||0,cooldown:ref._sabotageCool||0};
      }
    });
    return rat.underCar;
  }
  return {carSupportAt,carryRider,underCar};
})();
