const npcNeighbours=new Map();
const npcBySeed=new Map();
const _npcBucketPool = [];
const _stinkyNpcs = [];
let _indexedPeople, _npcIndexLen = -1;
function indexPedestrians(burning){
  const tick = (G._npcTick || 0);
  const fullRebuild = _indexedPeople !== G.npcs || ((tick & 1) === 0) || (G.npcs.length !== _npcIndexLen);
  _indexedPeople = G.npcs;
  _npcIndexLen = G.npcs.length;
  if (fullRebuild){
    for (const b of npcNeighbours.values()){ b.length = 0; _npcBucketPool.push(b); }
    npcNeighbours.clear();
    npcBySeed.clear();
  }
  _stinkyNpcs.length = 0;
  const rx = rat.x, ry = rat.y, maxD2 = (135 * TILE) * (135 * TILE), nowT = G.t;
  for (let i = 0; i < G.npcs.length; i++){
    const n = G.npcs[i];
    if(n.dead || n.launched)continue;
    if (n.burning || n.onFire) burning.push(n);
    if ((n.poopCoat || 0) >= 0.7 && (n.poopShameUntil || 0) > nowT) _stinkyNpcs.push(n);
    if (!fullRebuild) continue;
    const dx = n.x - rx, dy = n.y - ry;
    if (dx * dx + dy * dy > maxD2) continue;
    npcBySeed.set(n.seed,n);
    const key=Math.floor(n.x/80)+Math.floor(n.y/80)*4096;
    let bucket=npcNeighbours.get(key);
    if(!bucket){
      bucket=_npcBucketPool.length?_npcBucketPool.pop():[];
      npcNeighbours.set(key,bucket);
    }
    bucket.push(n);
  }
}
