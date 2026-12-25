const TaxiParking=taxiParking({
  overlap:CONTACT3.carHit,
  bay(x,y){
    return !SpawnSites.road(x/TILE,y/TILE)&&!CITY3D.stationApproachAt(x/TILE,y/TILE)&&
      ['c','y','a','z','t'].includes(tileFloorKind(Math.floor(x/TILE),Math.floor(y/TILE)));
  },
  free:(car,x,y)=>safeSurface(x/TILE,y/TILE,car.y,'street'),
  blocked(car,c,from,to){
    const len=c.w/TILE,wid=c.h/TILE;
    if(CONTACT3.vehicleTravel(from,to,len,wid,RoadFleet.carHeight(c.kind,wid),car)<1)return true;
    for(const b of G.cars){
      if(b.tow||b.towed||Math.abs(car.y-b.deckY)>1.25)continue;
      if(ContactMath.overlap(to.x,to.z,len,wid,to.yaw,b.x/TILE,b.y/TILE,b.w/TILE,b.h/TILE,carYaw(b)))return true;
    }
    let hit=false;
    CL3.nearCars(to.x,to.z,8,(b,m)=>{
      if(b===car||Math.abs(car.y-b.y)>1.25)return;
      if(ContactMath.overlap(to.x,to.z,len,wid,to.yaw,b.x,b.z,m.len*b.scale,m.wid*b.scale,b.yaw+(b.effect?.skid||0)))hit=true;
    });
    return hit;
  },
  visible:(car,c)=>CL3.inView(car.x,car.z,car.y,c.w/(2*TILE)),
  crash:crashCar,
  arrive(c){
    CITY_NEWS.special('taxiPark',c);
    addText(c.x,c.y-38,'一次入库！','#fff1b1',19);
    AU.tone(AU.now(),590,590,.12,'sine',.055);
    AU.tone(AU.now()+.13,890,890,.2,'sine',.049);
  }
});
