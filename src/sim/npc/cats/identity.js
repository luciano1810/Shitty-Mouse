function catScale(id){
  if (id === 'fat') return 1.14;
  if (id === 'kitten') return 0.82;
  return 1;
}

function makeCat(id, tx, ty, floor){
  const def = CATS[id];
  const c = {
    id, def, floor,
    get railCar(){return Passengers.riding(this)??null;},
    x: tx*TILE, y: ty*TILE, vx:0, vy:0, ang:0,
    state:'patrol', stun:0, chaos:0, lost:0, alert:0,
    path:[], pathT:0, tx:tx, ty:ty, bob:Math.random()*TAU,
    stuck:0, sit:0, idx:G.pursuit ? ++G.pursuit.catSerial : id,
    slideT:0, slideVX:0, slideVY:0, slideHits:0,
    /* 猫有自己的地盘：它只在这一片转，不追到天边 */
    home: { x: tx*TILE, y: ty*TILE },
    roamR: rnd(260, 460)
  };
  return c;
}
