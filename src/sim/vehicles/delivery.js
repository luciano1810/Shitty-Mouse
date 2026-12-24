// 电动车的车主在翻车时保留。只有报废、回收或人员退场才解除归属。
const DeliveryRide=(()=>{
  function bike(rider){
    const vehicle=Passengers.riding(rider);
    return vehicle?.type==='ebike'?vehicle:null;
  }
  function sync(eb,unit){
    const r=eb.rider,yaw=eb.heading;
    const mount=r.vehicleSeat,{hip,z}=mount.seat;
    RigidSupport.point(eb.roadPose,0,hip-Passengers.seatedHip,z,mount);
    r.x=mount.x*unit;
    r.y=mount.z*unit;
    r.ang=Math.PI/2-yaw;
    r.vx=r.vy=r.walkSpeed=0;
    r.seatMix=1;
    r.state='walk';r.activity=null;
  }
  function board(eb,r,unit){
    Passengers.board(r,eb,RoadFleet.dimensions.ebike.saddle);
    r.returnBike=null;
    sync(eb,unit);
  }
  function fall(eb){
    const r=eb.rider;
    Passengers.leave(r);
    r.returnBike=eb;
  }
  function usable(eb,n){
    return eb.rider===n && !eb.destroyed && !eb.retired;
  }
  function resume(eb,n,now,unit){
    if(!usable(eb,n)||!eb.righted)return false;
    eb.crashed=false;
    eb.resumed=true;
    eb.fromRat=false;
    eb.curSpeed=Math.min(eb.speed,5.5);
    eb.expire=Math.max(eb.expire,now+30);
    board(eb,n,unit);
    return true;
  }
  return {bike,sync,board,fall,usable,resume};
})();

// 让行、侧移与路口决策只读当前路况。模拟坐标为像素，路网坐标为米。
function deliveryRoute(T,isRoad,openSpot,npcPassable){
  const P=Math.PI;
  function pickEbikeTurn(eb,step){
    // 近处和沿途都要能通过，避免隔着路障选中另一侧的空地。
    const near=Math.min(step/T,.2);
    for(const off of [.45,-.45,P/2,-P/2,P]){
      const yaw=eb.yaw+off,dx=Math.sin(yaw)*T,dy=Math.cos(yaw)*T;
      if(off!==P&&!isRoad((eb.x+dx*2.4)/T,(eb.y+dy*2.4)/T))continue;
      if(!openSpot(eb.x+near*dx,eb.y+near*dy,12,eb))continue;
      let clear=true;
      for(let i=1;i<=8;i++){
        if(!openSpot(eb.x+dx*i*.3,eb.y+dy*i*.3,12,eb)){clear=false;break;}
      }
      if(clear)return yaw;
    }
    return null;
  }
  // 以原行驶方向为基准检查侧移和回正后的路段。贴住车头时允许向外脱离。
  function ebikePathClear(eb,cars,side,forward,road,startSide=0){
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    const count=Math.ceil(Math.hypot(side,forward)/.25);
    for(let i=1;i<=count;i++){
      const x=startSide+side*i/count,z=forward*i/count;
      const tx=eb.x/T+x*fz+z*fx,tz=eb.y/T-x*fx+z*fz;
      if((road&&!isRoad(tx,tz))||!openSpot(tx*T,tz*T,12,eb))return false;
      for(const c of cars){
        if(Math.abs(c.side-x)>=c.width||Math.abs(c.front-z)>=c.length)continue;
        if((c.side-startSide)*side+c.front*forward>1e-6)return false;
      }
    }
    return true;
  }
  function yieldEbike(eb,cars,blocker,t){
    eb.mergeAt=0;eb.nextRoute=t+1.8;
    const away=blocker.side>.01?-1:1;
    // 1. 优先在路面绕行避让
    for(const sign of [away,-away]){
      const side=blocker.side+sign*(blocker.width+.35);
      if(!ebikePathClear(eb,cars,side,0,true)||!ebikePathClear(eb,cars,0,2,true,side))continue;
      eb.pass={yaw:eb.yaw,left:Math.abs(side),road:true};
      eb.turnYaw=eb.yaw+sign*P/2;
      return;
    }
    // 2. 窄路两侧无路面余量时，借路肩/人行道侧让，避免被前后汽车夹在路中央僵死
    for(const sign of [away,-away]){
      const side=blocker.side+sign*(blocker.width+.35);
      if(!ebikePathClear(eb,cars,side,0,false)||!ebikePathClear(eb,cars,0,2,false,side))continue;
      eb.pass={yaw:eb.yaw,left:Math.abs(side),road:false};
      eb.turnYaw=eb.yaw+sign*P/2;
      return;
    }
    if(ebikePathClear(eb,cars,0,-2.4,false))eb.turnYaw=eb.yaw+P;
    else{
      // 3. 后方也被跟车堵住无法掉头时，直接找侧向可通行空位退出车道
      for(const sign of [away,-away]){
        if(ebikePathClear(eb,cars,sign*2.0,0,false)){
          eb.pass={yaw:eb.yaw,left:2.0,road:false};
          eb.turnYaw=eb.yaw+sign*P/2;
          return;
        }
      }
      eb.retryAt=t+.35;
    }
  }
  function rideClear(eb,cars,side,front,seconds,shoulder,fromCurb=false){
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    const x=eb.x/T+side*fz+front*fx,z=eb.y/T-side*fx+front*fz;
    if(!fromCurb&&!isRoad(x,z)){
      if(!shoulder||(!isRoad(x+fz,z-fx)&&!isRoad(x-fz,z+fx))||!npcPassable(x*T,z*T,12,eb))return false;
    }else if(!openSpot(x*T,z*T,12,eb))return false;
    for(const c of cars){
      if(Math.abs(c.side+c.vSide*seconds-side)<c.width&&
         Math.abs(c.front+c.vFront*seconds-front)<c.length)return false;
    }
    return true;
  }
  function chooseRide(eb,cars,blocker,t){
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    const road=(side,front)=>isRoad(eb.x/T+side*fz+front*fx,eb.y/T-side*fx+front*fz);
    const offRoad=!road(0,0);
    if(offRoad&&!eb.mergeAt){eb.nextRoute=t+.25;return;}
    const left=road(4,0)&&road(2,0)&&!road(4,-4);
    const right=road(-4,0)&&road(-2,0)&&!road(-4,-4);
    const junction=!offRoad&&(left||right),entering=junction&&!eb.junction;
    eb.junction=junction;
    eb.nextRoute=t+.12;
    const end=!road(0,2);
    if(junction&&(end||entering&&Math.random()<(eb.reckless?.68:.42))){
      const first=Math.random()<.5?1:-1;
      for(const sign of [first,-first]){
        if(!(sign>0?left:right)||!ebikePathClear(eb,cars,sign*4,0,true))continue;
        eb.turnYaw=eb.yaw+sign*P/2;
        eb.mergeAt=0;eb.nextRoute=t+1.15;
        return;
      }
    }
    if(junction||end&&!offRoad)return;
    const merge=offRoad||eb.mergeAt>0;
    if(merge&&t<eb.mergeAt)return;
    const overtake=blocker&&blocker.along>.7&&blocker.vFront>.4&&blocker.vFront<eb.speed*.85;
    if(!merge&&!overtake&&Math.random()>(eb.reckless?.14:.055))return;
    const first=merge?(offRoad&&road(1,0)?1:-1):overtake?(blocker.side>0?-1:1):Math.random()<.5?1:-1;
    const shoulder=offRoad||!merge&&eb.reckless&&Math.random()<.35;
    const length=eb.reckless?3:4;
    for(const sign of merge?[first]:[first,-first]){
      for(const width of [2.4,1.8,1.2,.75]){
        const side=sign*width;
        if(merge&&!road(side,length))continue;
        if(overtake&&Math.abs(side-blocker.side)<blocker.width)continue;
        let clear=true;
        for(let i=1;i<=20;i++){
          const front=length*i/16,offset=LaneChange.offset(side,Math.min(1,i/16));
          if(!rideClear(eb,cars,offset,front,front/eb.speed,shoulder)){clear=false;break;}
        }
        if(!clear)continue;
        eb.route={side,length,progress:0,shoulder};
        const needsMerge=(!merge&&sign>0)||!road(side,length);
        eb.mergeAt=needsMerge?t+length/eb.speed+.65:0;
        return;
      }
    }
    if(merge&&road(0,0)&&!road(-.75,0))eb.mergeAt=0;
  }
  return {pickEbikeTurn,ebikePathClear,yieldEbike,rideClear,chooseRide};
}
