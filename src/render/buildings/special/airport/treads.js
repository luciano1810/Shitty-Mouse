function terminalTreads({deck,hall,arrivalsFloor},available){
  // Hall and cabin meshes are room-local. The sleeve is built in the
  // terminal frame at full height, so remove the storey exactly once.
  const paving=new WeakMap(),sleeves=new Map();
  function indexFloor(p,k){
    const layer=Treads.layer(p.level?(u,v)=>deck(v,u):null);
    k.finish(layer,-.028,.055);
    // Flat lettering (separate rather than baked meshes) can be the
    // highest surface underneath a paw, particularly the gate arrows.
    for(const mesh of k.root.children){
      if(!mesh.isMesh||mesh.matrixAutoUpdate||mesh._kitBaked||Math.abs(mesh.matrix.elements[13])>.055)continue;
      const geo=mesh.geometry.clone().applyMatrix4(mesh.matrix);
      if(geo.index&&geo.attributes.normal)layer.addTreads(geo,-.028,.055);
      geo.dispose();
    }
    paving.set(p,layer);
    return layer;
  }
  function indexBridge(g,k,height){
    const layer=Treads.layer((u,v)=>height+deck(v,u));
    k.finish(layer,-.029,.055);
    sleeves.set(g.id,{layer,height});
  }
  function span(p,u,v){
    if(!p.level||v<hall-.9)return null;
    const id=u<32?'01':'02';
    return sleeves.has(id)&&available(id)?sleeves.get(id):null;
  }
  function tread(p,u,v){
    const shape=p.level?deck(v,u):arrivalsFloor(u,v);
    const spanMesh=span(p,u,v);
    const deckY=spanMesh?.layer.at(u,v);
    return Math.max(shape,paving.get(p)?.at(u,v)??-Infinity,
      deckY==null?-Infinity:deckY-spanMesh.height);
  }
  function peak(p,u,v,r){
    const q=span(p,u,v);
    return Math.max(paving.get(p)?.peak(u,v,r)??-Infinity,q?q.layer.peak(u,v,r)-q.height:-Infinity);
  }
  return {indexFloor,indexBridge,tread,peak};
}
