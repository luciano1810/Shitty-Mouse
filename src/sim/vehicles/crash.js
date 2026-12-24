const CAR_HIGH_SPEED = 3.8 * TILE;
function crashVehicle(c,cause,kind){
  const isFuelTruck = kind === 'fuelTruck';
  const isVolatile = isVolatileServiceCar(c);
  const isWaterTruck = kind === 'waterTruck';
  const impactSpeed = Math.max(c.impactSpeed || 0, c.speed || 0);
  const highSpeed = impactSpeed >= CAR_HIGH_SPEED;
  const hotSkid = !!(c.chiliSlip && (!c.chiliUntil || c.chiliUntil >= G.t));
  let shouldIgnite = cause === 'boom' || cause === 'car' || cause === 'fire' || hotSkid ||
    (highSpeed && (cause === 'wall' || cause === 'offroad' || cause === 'impact'));
  if (isFuelTruck || isVolatile) shouldIgnite = true;
  if (isWaterTruck && cause !== 'boom') shouldIgnite = false;

  c.crashed = true; c.crashT = 0; c.slipT = 0;
  c.park=null;
  c.burning = 0; c.burnMax = 0; c.warned = false; c.douseT = 0;
  if (shouldIgnite){
    c.burning = isVolatile ? rnd(1.35, 2.05) : isFuelTruck ? rnd(1.8, 2.5) : cause === 'boom' ? rnd(0.85, 1.45) : cause === 'fire' ? rnd(2.2, 3.2) : rnd(2.4, 3.5);
    c.burnMax = c.burning;
  }
  return {hotSkid,shouldIgnite};
}
