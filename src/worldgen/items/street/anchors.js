function streetAnchors(items,catalog,sites){
  const {INTERACTIVE}=catalog;
  const {anchorFor}=sites;
  let interactCache = null;
  // The street renderer only owns items. The activity planners also need
  // the real stall footprints and counter owners built by the green layer.
  let playableItems = null;
  function collectInteractables(){
    if (interactCache) return interactCache;
    const out = [];
    const usedIds = new Set();
    for (const it of playableItems||items){
      const cfg=INTERACTIVE[it.type];
      if (!cfg) continue;
      const p = it.anchor || anchorFor(it, cfg);
      if (!p) continue;
      let id = 'cp3:' + it.type + ':' + Math.round(it.x * 10) + ':' + Math.round(it.z * 10);
      if (usedIds.has(id)){
        let k = 2;
        while (usedIds.has(id + '#' + k)) k++;
        id += '#' + k;
      }
      usedIds.add(id);
      out.push({
        id: id, type: it.type, action: cfg.action, label: it.marketStock?.label||cfg.label,
        x: p.x, z: p.z, wx: p.x * TILE, wz: p.z * TILE,
        cx:it.x, cz:it.z, width:it.fw, depth:it.fd, owner:it, get destroyed(){return !!it.broken;},
        radius: cfg.radius, district: it.district, kind: it.kind, rot: it.rot || 0
      });
    }
    interactCache = out;
    return out;
  }
  function setMarketFixtures(fixtures){
    playableItems=items.concat(fixtures);
    interactCache=null;
  }
  function allItems(){return playableItems||items;}
  return {allItems, collectInteractables, setMarketFixtures};
}
