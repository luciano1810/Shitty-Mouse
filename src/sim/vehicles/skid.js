const SLIP_DECAY = 0.62;
const SLIP_FLOOR = 0.03;

function initialCarSlipChance(p){
  const base = (G.pursuit ? 0.40 : 0.35) + (p.runny || 0) * 0.25 + (p.smear || 0) * 0.05;
  if (p.type === 'banana') return clamp(base + 0.15, 0.55, 0.85);
  return clamp(base, 0.40, 0.70);
}

// 车身可能同时跨过同一条喷迹上的多个点。按车辆和本局排便序号去重，
// 失效的旧迹也不能挡住车轮接触下一摊。
function canSkidOn(vehicle,p){
  if(p.debris||p.expired||p.flat||p.leak||p.grip<=0||p.carCool>G.t||p.slipChance<SLIP_FLOOR)return false;
  if(G.pursuit && !p.fromRat)return false;
  return !((G.pursuit||G).skidTrails?.get(vehicle)?.get(p.trailGroup)>G.t);
}
