const TaxiParking=taxiParking({
  overlap:CONTACT3.carHit,
  bay(x,y){
    return !SpawnSites.road(x/TILE,y/TILE)&&!CITY3D.stationApproachAt(x/TILE,y/TILE)&&
      ['c','y','a','z','t'].includes(tileFloorKind(Math.floor(x/TILE),Math.floor(y/TILE)));
  },
  free(car,x,y,r){
    return safeSurface(x/TILE,y/TILE,car.y,'street')&&!CONTACT3.vehicleBlocked(x,y,r,1.35,car);
  },
  blocked(car,c,x,y){
    let hit=false;
    CL3.nearCars(x/TILE,y/TILE,8,(b,m)=>{
      if(b===car||Math.abs(car.y-b.y)>1.25)return;
      if(ContactMath.overlap(x/TILE,y/TILE,c.w/TILE,c.h/TILE,car.yaw,
          b.x,b.z,m.len*b.scale,m.wid*b.scale,b.yaw+(b.effect?.skid||0)))hit=true;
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
