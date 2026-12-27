// 生成坐标使用原游戏像素，路面和模型查询统一在米制下进行。
const SpawnSites=(()=>{
  const {bounds,free,distanceSq}=SpawnArea;
  const road=(x,z)=>isRoadCell(Math.floor(x),Math.floor(z))||CR3.carriageAt(x,z);
  const walkable=(x,z,r)=>CONTACT3.ready?!CONTACT3.blocked(x*TILE,z*TILE,r,G.floor,1.65):
    !isBlockedAt(x*TILE,z*TILE,r);
  // 破口会把原有墙格改成可走地面，但这里仍是受损地块，不能用来补放街具、行人或奇遇。
  function disrupted(x,z){
    if(!BuildingDamage.states.size)return false;
    const b=CITY3D.buildingAt(x,z);
    return !!b&&(BuildingDamage.ruined(b.id)||BuildingDamage.open(b.id,0,x,z));
  }
  const street={
    visible:SpawnView.visible,
    cell:(x,z)=>SurfaceTiles.footway.has(tileFloorKind(x,z))&&!isRoadCell(x,z)&&!disrupted(x,z)&&
      !newBayRoads.site(x+.5,z+.5)&&!TIDE_SITE.sanctuary(x+.5,z+.5),
    open:(x,z,h,pad)=>safeSurface(x,z,h,'street')&&!CR3.carriageAt(x,z,-2,pad)&&!CITY3D.isSea(x,z)&&walkable(x,z,12)&&
      Math.abs(CITYGAME.groundYAt(x*TILE,z*TILE)-h)<.35
  };
  const room={
    visible:SpawnView.visible,
    cell:(x,z)=>!BLOCK.has(tileFloorKind(x,z))&&!CONTACT3.aiBlocked(x,z,G.floor),
    open:(x,z,h)=>safeSurface(x,z,h,WorldManager.layer())&&walkable(x,z,12)
  };
  const viewer=()=>({x:rat.x/TILE,z:rat.y/TILE});
  function occupied(b,h,rail){
    const inside=n=>!n.dead&&n.x/TILE>b.x0-.25&&n.x/TILE<b.x1+.25&&n.y/TILE>b.z0-.25&&n.y/TILE<b.z1+.25&&
      (rail?BAYRAIL.sameSpace(n,rail):n.floor===G.floor&&!n.rail&&Math.abs(NpcSafety.heightAt(n)-h)<1.7);
    if(rail)return BAYRAIL.somePassenger(inside)||METRO_CATS.visible().some(inside);
    return CONTACT3.ready&&CONTACT3.occupied(b,h)||G.npcs.some(inside)||G.owners.some(inside)||G.cats.some(inside);
  }
  function railSite(b,location){
    const h=location.deckY;
    if(distanceSq(b,rat.x/TILE,rat.y/TILE)<=3.2**2||SpawnView.visible(b,h)||occupied(b,h,location))return false;
    return !G.fires.some(f=>TideFire.danger(f,'metro',h)&&distanceSq(b,f.x/TILE,f.y/TILE)<=TideFire.hotRadius(f)**2);
  }
  function fits(shape,space,margin){
    const v=viewer();
    return (px,py,yaw=0)=>{
      const x=px/TILE,z=py/TILE;
      const b=bounds(shape,x,z,yaw);
      const h=space!==room?CITYGAME.groundYAt(px,py):G.floor?FLOOR1_Y:CITYGAME.floorBaseY();
      return free(b,v,margin,h,space)&&walkable(x,z,14)&&!occupied(b,h);
    };
  }
  function interior(shape){
    // 从已有房间的可行走单元选择，保留入口、楼梯、电梯和家具占地。
    const cells=MAP[0].free;
    const test=fits(shape,room,3);
    const start=Math.floor(Math.random()*cells.length);
    for(let i=0;i<Math.min(cells.length,56);i++){
      const cell=cells[(start+i)%cells.length],x=(cell.x+.5)*TILE,y=(cell.y+.5)*TILE;
      const yaw=Math.floor(Math.random()*4)*Math.PI/2;
      if(test(x,y,yaw))return {x,y,yaw};
    }
    return null;
  }
  // 先找路侧空场，再验证一段可并入的同层车道。保留正常行驶阶段的让行与事故规则。
  function pullout(shape,vehicle){
    const test=fits(shape,street,16),v=viewer();
    const clearance=Math.max(-shape.left,shape.right)+.85;
    const units=[vehicle,...(vehicle.trailers||[])];
    // 起步前按实际转向角检查每辆车的四角和中心，尾车不能穿过路边墙角或断面。
    function pass(x,z,yaw,base){
      const c=Math.cos(yaw),s=Math.sin(yaw);
      for(const unit of units){
        const {wid,len,roof,back=0}=unit;
        const cx=x-s*back,cz=z-c*back;
        const valid=(x,z)=>!CITY3D.isSea(x,z)&&safeSurface(x,z,base,'street')&&
          Math.abs(CITYGAME.groundYAt(x*TILE,z*TILE)-base)<.4;
        if(!valid(cx,cz)||!walkable(cx,cz,17))return false;
        for(const u of [-wid/2,wid/2])for(const v of [-len/2,len/2]){
          if(!valid(cx+c*u+s*v,cz+c*v-s*u))return false;
        }
        const box=bounds({left:-wid/2,right:wid/2,back:-len/2,front:len/2,top:roof},cx,cz,yaw);
        if(SpawnView.visible(box,base))return false;
        if(occupied(box,base))return false;
        const hitTraffic=other=>{
          if(!other||other.lost||other.crashed||other.active===false)return false;
          const oy=other.deckY??(other.z!=null?other.y:0);
          if(Math.abs(oy-base)>1.4)return false;
          const ox=other.z!=null?other.x:other.x/TILE;
          const oz=other.z!=null?other.z:other.y/TILE;
          return Math.hypot(ox-cx,oz-cz)<Math.max(len,wid)*.75+2.0;
        };
        if(typeof G!=='undefined'&&G.cars?.some(hitTraffic))return false;
        if(typeof CL3!=='undefined'&&CL3.nearCars){
          let busy=false;
          CL3.nearCars(cx,cz,6,o=>{if(!busy&&hitTraffic(o))busy=true;});
          if(busy)return false;
        }
      }
      return true;
    }
    function lane(x,z,yaw){
      const fx=Math.sin(yaw),fz=Math.cos(yaw);
      if(!road(x,z)||!road(x+fx*4,z+fz*4))return null;
      let edge=.5;
      while(edge<8&&road(x-fz*edge,z+fx*edge))edge+=.5;
      if(edge>=8)return null;
      const sx=x-fz*(edge+clearance),sz=z+fx*(edge+clearance);
      if(!test(sx*TILE,sz*TILE,yaw))return null;
      const side=clearance+.85,length=Math.max(5,side*2.5);
      const base=CITYGAME.groundYAt(sx*TILE,sz*TILE);
      const entry={side,length,progress:0,fromCurb:true};
      const steps=Math.ceil(length/.65);
      for(let step=1;step<=steps;step++){
        const {front,side:offset,steer}=LaneChange.step(entry,length*step/steps);
        const tx=sx+fx*front+fz*offset,tz=sz+fz*front-fx*offset;
        if(!pass(tx,tz,yaw+steer,base)||step===steps&&!road(tx,tz))return null;
      }
      return {x:sx*TILE,y:sz*TILE,yaw,entry};
    }
    const cars=[];
    CL3.impactCars(v.x,playerGround(),v.z,48,car=>{
      if(car.active&&!car.highway&&Math.hypot(car.x-v.x,car.z-v.z)>18)cars.push(car);
    });
    const start=cars.length?Math.floor(Math.random()*cars.length):0;
    for(let i=0;i<Math.min(cars.length,20);i++){
      const c=cars[(i+start)%cars.length];
      const spot=lane(c.x-Math.sin(c.yaw)*7,c.z-Math.cos(c.yaw)*7,c.yaw);
      if(spot)return spot;
    }
    for(let i=0;i<96;i++){
      const a=Math.random()*Math.PI*2,d=20+Math.random()*22;
      const x=v.x+Math.cos(a)*d,z=v.z+Math.sin(a)*d;
      if(!road(x,z))continue;
      const dir=Math.floor(Math.random()*4);
      for(let j=0;j<4;j++){
        const spot=lane(x,z,(dir+j)*Math.PI/2);
        if(spot)return spot;
      }
    }
    return null;
  }
  // 小份食物只放在能走过去、视野外且与玩家同层的地方。候选不占随机序列。
  function samples(){
    const inside=G.inBuilding||G.floor;
    const test=fits({left:-.15,right:.15,back:-.15,front:.15,top:.55},inside?room:street,3);
    const points=[];
    for(let i=0;i<16;i++){
      const angle=rat.ang+i*TAU/16;
      for(const radius of [4,6]){
        const x=rat.x+Math.cos(angle)*radius*TILE,y=rat.y+Math.sin(angle)*radius*TILE;
        if(!test(x,y)||!lineOfSight(rat.x,rat.y,x,y))continue;
        points.push({x,y});
        break;
      }
    }
    return points;
  }
  // 临时摊位和奇遇也不能占住门口或窄巷。行人和散落食物仍可正常经过。
  const eventSite={...street,cell:(x,z)=>!STREET_SPACE.passageAt(x,z)&&street.cell(x,z)};
  return {disrupted,road,interior,pullout,samples,railSite,street:shape=>fits(shape,eventSite,14),
    pedestrian:()=>fits({left:-.28,right:.28,back:-.28,front:.28,top:1.9},street,5)};
})();
