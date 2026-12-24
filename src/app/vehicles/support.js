// 车顶支撑和车底互动只遍历一份车辆清单。所有姿态使用米制坐标，
// 仅在读写旧城对象、剧情车辆和玩家位置时换算像素。
const RidingSurface=(()=>{
  function street(){
    return !G.inBuilding&&!G.floor&&!G.inHole&&!G.inPipe&&!G.fall&&!BAYRAIL.active();
  }
  function nearby(wx,wz,base,visit){
    CL3.nearCars(wx,wz,7.5,(c,mesh)=>{
      if(!c.active||c.drop>0||c.effect?.tow||c.effect?.towed)return;
      visit('traffic',c,c.effect?.rest||VehicleSupport.road(c),mesh,c.type,c.scale||1,c.effect);
    });
    for(const c of G.cars){
      if(c.dead||c.tow||c.towed)continue;
      visit('story',c,VehicleSupport.story(c),{len:c.w/TILE,wid:c.h/TILE},c.kind||'sedan',1,c);
    }
    for(const o of MAP[0].objs){
      const p=o._carPose;
      if(!p||o.broken||Math.abs(p.x-wx)>6||Math.abs(p.z-wz)>6)continue;
      visit('parkedObj',o,p,p,p.kind,1,o);
    }
    for(const o of CITYPARTS.query(wx,base-.2,wz,5.5,2.5,'street')){
      const p=o.vehiclePose;
      if(p&&!o.destroyed)visit('parkedPart',o,p,p,p.kind,1,o);
    }
    for(const w of CITYDAMAGE.parkedWrecks()){
      if(w.towed||w.tow||w.scope!=='street'||Math.abs(w.x-wx)>6||Math.abs(w.z-wz)>6)continue;
      visit('wreck',w,w.rest,w,w.kind,1,w);
    }
  }
  function carSupportAt(wx,wz,baseY,curJumpY=0,jumpVy=0,currentRide=null){
    if(!street())return null;
    let best=null;
    function consider(source,car,p,mesh,kind,scale,body){
      const riding=currentRide===car,exploded=!!body?.exploded;
      if(!riding&&(curJumpY<=.06&&jumpVy<=0||Math.abs(VehicleSupport.top(p,wx,wz,0)-baseY)>1.35))return;
      const q=CONTACT3.roofPoint(p,wx,wz,kind,mesh,scale,exploded);
      const pad=riding?.14:.08;
      if(Math.abs(q.lz)>mesh.len*scale*.5+pad||Math.abs(q.lx)>mesh.wid*scale*.5+pad)return;
      const top=Math.max(0,q.y-baseY);
      const margin=riding?.32:jumpVy<=1.2?.22:.06;
      if(curJumpY<top-margin||best&&top<=best.top)return;
      best={top,absTop:q.y,car,lx:q.lx,lz:q.lz,h:q.h,worldSpace:source==='traffic',
        moving:source==='traffic'||source==='story'};
    }
    nearby(wx,wz,baseY,consider);
    Response3.visitLoads((body,p)=>consider('cargo',body,p,p.from,p.from.kind,1,body));
    return best;
  }
  // 移动车辆完成路面取高后再带动乘客，避免姿态比车轮晚一帧。
  function carryRider(car,old){
    if(rat.rideCar!==car)return;
    if(!car.active||car.drop>0||car.effect?.exploded||car.effect?.tow||G.over||!street()){
      playerSupport();
      if(car.effect?.crashed)rat.jumpVy=Math.max(rat.jumpVy||0,3.2);
      return;
    }
    const local=VehicleSupport.local(old,rat.x/TILE,playerGround()+rat.jumpY,rat.y/TILE);
    const pose=VehicleSupport.road(car);
    const q=VehicleSupport.point(pose,local.lx,local.h,local.lz);
    rat.x=q.x*TILE;rat.y=q.z*TILE;
    const turn=pose.yaw-old.yaw;
    rat.ang-=Math.atan2(Math.sin(turn),Math.cos(turn));
    if(rat.onCar&&rat.jumpVy<=.1)rat.jumpY=rat.carTopY=Math.max(0,q.y-playerGround());
    rat._carCarried=true;
  }
  function underCar(){
    rat.underCar=null;
    if(rat.hero==='capybara'||!street()||rat.onCar||rat.jumpY>.12)return null;
    const wx=rat.x/TILE,wz=rat.y/TILE,base=playerGround();
    nearby(wx,wz,base,(kind,ref,p,mesh,type,scale,body)=>{
      if(rat.underCar||body?.exploded)return;
      const baseY=VehicleSupport.top(p,wx,wz,0);
      if(Math.abs(baseY-base)>.68)return;
      const {lx,lz}=VehicleSupport.local(p,wx,baseY,wz);
      if(Math.abs(lz)>mesh.len*scale*.49||Math.abs(lx)>mesh.wid*scale*.47)return;
      const target={kind,x:p.x*TILE,y:p.z*TILE,baseY,burning:body?.burning>0};
      if(kind==='traffic'||kind==='story'){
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
