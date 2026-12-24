// 临时角色不占通勤时刻表的座位。失衡后由同一套车厢、站台运动接管。
function boardRailGuest(n,owner,offset){
  n.rail=true;n.aisle=!!owner.car;
  n.railCar=owner.car;n.railStation=owner.car?null:owner.st;
  const p={actor:n,st:n.railStation,car:n.railCar};
  if(p.car){
    Passengers.board(n,p.car,null);
    p.localX=offset.dx;p.localZ=offset.dz;
    p.angle=n.ang+p.car.rotation.y;
  }
  return p;
}

function followRailGuest(p,dt){
  const n=p.actor,fall=n.railFall;
  const offset=n.eventNpc.followOffset;
  if(fall){
    if(fall.phase==='return'){
      const q=CabinSlip.rejoin(p,offset.dx,offset.dz,dt);
      const d=Math.hypot(q.x-p.localX,q.z-p.localZ);
      humanStride(n,d,dt);
      n.walkSpeed=dt?d*TILE/dt:0;
      p.localX=q.x;p.localZ=q.z;
    }else CabinSlip.advance(p,dt);
  }
  const at=RailTrain.world(p.car,p.localX,RailSection.carriage.carFloor,p.localZ);
  n.x=at.x*TILE;n.y=at.z*TILE;n.deckY=at.y;
  n.ang=(n.railFall?Math.PI/2-fall.yaw:p.angle)-p.car.rotation.y;
}
