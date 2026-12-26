const TaxiParking=taxiParking({
  overlap:CONTACT3.carHit,
  bay(x,y){
    return !SpawnSites.road(x/TILE,y/TILE)&&!CITY3D.stationApproachAt(x/TILE,y/TILE)&&
      ['c','y','a','z','t'].includes(tileFloorKind(Math.floor(x/TILE),Math.floor(y/TILE)));
  },
  free:(car,x,y)=>safeSurface(x/TILE,y/TILE,car.y,'street'),
  blocked(car,c,from,to){
    const len=c.w/TILE,wid=c.h/TILE;
    return !!TrafficContact.travel(car,from,to,len,wid,RoadFleet.carHeight(c.kind,wid));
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
