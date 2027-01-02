// views civic-bays=12 civic-counter=12 civic-steps-night=12 civic-garden=12
// views civic-clinic=12 civic-portico-rain=12 civic-pad=12 civic-beacon-night=12
// views civic-machinery=12 civic-desk=12 civic-lockers=12 civic-tower=12
routes.civic=angle=>{
  switchFloor(0);
  const precinct=[513,734],clinic=[718,556],plant=[TIDE_SITE.plant.gate[0],0];
  const [[cx,cz],eye,target,fov]=({
    bays:[precinct,[-20.1,1.23,13.45],[-14.5,2.47,5.38],58],
    counter:[precinct,[7.52,.91,10.48],[11.92,1.17,7.21],61],
    steps:[precinct,[3.28,1.23,13.64],[-1,2.01,5.41],60],
    garden:[precinct,[-17.7,1.06,-12.9],[-10.28,1.22,-10.34],54],
    clinic:[clinic,[4.69,1.16,-16.47],[9.21,2.03,-10.13],61],
    portico:[clinic,[12.79,.79,-14.49],[16.13,1.41,-10.71],61],
    pad:[clinic,[3.06,45.6,-7.28],[10.6,38.7,1.88],64],
    beacon:[clinic,[24,29,-26],[13,27,-9],64],
    machinery:[[1104+TIDE_SITE.moveX,134],[3.48,2.71,4.29],[-1,.96,.03],62],
    desk:[plant,[1.97,1.34,134.8],[4.17,1.14,132.48],62],
    lockers:[plant,[-1.97,.79,135.04],[-4.28,1.06,137.96],59],
    tower:[plant,[8.41,4.52,153.1],[0,12.6,112],66]
  })[angle];
  const at=([x,y,z])=>[cx+x,y,cz+z];
  const [x,,z]=at(eye);
  CITYGAME.goto(x,z);
  Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,inv:100});
  look(at(eye),at(target),fov);
  note('civic',{eye:at(eye),aim:at(target)});
};
