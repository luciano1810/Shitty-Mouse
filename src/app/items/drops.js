// 单次机关抛出的杂物共用物品库存、刚体上限和回收规则。
function fixtureDrops(BUDGET,nextId){
  const T=TILE,now=()=>G.t;
  const spawnedLooseKeys = []; // { key, obj, scope, born }
  function dropRealFood(x, y, type, count = 1) {
    if (!type) return 0;
    let added = 0;
    for (let i = 0; i < count && G.foods.length < 96; i++) {
      const a = (Math.atan2(rat.y - y, rat.x - x)) + (i - (count - 1) / 2) * 0.65;
      let fx = x + Math.cos(a) * (28 + i * 9);
      let fy = y + Math.sin(a) * (28 + i * 9);
      if (isBlockedAt(fx, fy, 10)) {
        fx = rat.x;
        fy = rat.y;
      }
      ItemStore.dropFood({
        x: fx, y: fy, type, floor: G.floor || 0,
        seed: Math.random() * Math.PI * 2
      });
      added++;
    }
    return added;
  }

  // 生成真正的 Jolt 物理刚体，受流式上限管控并自动回收远处未动刚体
  function spawnLoose(kind, wx, baseY, wz, scope, count = 1, scatterSpeed = 2.4) {
    const out = [];
    count=Math.min(count,BUDGET.maxSpawnedLoose);
    for (let i = 0; i < count; i++) {
      let sx = null, sz = null;
      const baseA = Math.atan2(rat.y / T - wz, rat.x / T - wx) + i * 1.1;
      for (const off of [0, 0.7, -0.7, 1.5, -1.5, Math.PI]) {
        const a = baseA + off;
        const r = 0.35 + i * 0.16;
        const tx = wx + Math.cos(a) * r;
        const tz = wz + Math.sin(a) * r;
        if (!isBlockedAt(tx * T, tz * T, 10)) {
          sx = tx; sz = tz; break;
        }
      }
      if (sx == null) continue;
      const a = Math.atan2(sz - wz, sx - wx) || (i * 2.1);
      while(spawnedLooseKeys.length>=BUDGET.maxSpawnedLoose){
        TideDynamics.release(spawnedLooseKeys.shift().obj);
      }
      const key = 'ws/' + nextId() + '/' + kind;
      const obj = TideDynamics.spawn(key, kind, sx, baseY + 0.08 + i * 0.05, sz, scope, baseY);
      if (!obj) continue;
      TideDynamics.impulse(obj, Math.cos(a) * scatterSpeed, 1.35 + Math.random() * 1.1, Math.sin(a) * scatterSpeed, 4.5);
      spawnedLooseKeys.push({ key, obj, scope, born: now() });
      out.push(obj);
    }
    return out;
  }
  function retire(){
    if (spawnedLooseKeys.length) {
      const rx = rat.x / T, rz = rat.y / T;
      for (let i = spawnedLooseKeys.length - 1; i >= 0; i--) {
        const s = spawnedLooseKeys[i];
        if (!s.obj || s.obj.broken) { spawnedLooseKeys.splice(i, 1); continue; }
        if (s.scope === 'street' && Math.hypot(s.obj.x - rx, s.obj.z - rz) > BUDGET.looseReclaimDist && now() - s.born > 25) {
          TideDynamics.release(s.obj);
          spawnedLooseKeys.splice(i, 1);
        }
      }
    }
  }

  function reset(){
    for(const s of spawnedLooseKeys)TideDynamics.release(s.obj);
    spawnedLooseKeys.length=0;
  }
  return {dropRealFood,spawnLoose,retire,reset,count:()=>spawnedLooseKeys.length};
}
