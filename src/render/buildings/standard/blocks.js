function facadeBlocks(state,mid){
  const {buildLOD1}=mid;
  function chunkKey(x, z){ return (x | 0) + ',' + (z | 0); }

  function makeChunk(gx, gz){
    const key = chunkKey(gx, gz);
    let c = state.chunks.get(key);
    if (c) return c;
    const g = new THREE.Group();
    g.name = 'cb3-chunk:' + key;
    g.matrixAutoUpdate = false;
    g.updateMatrix();
    g.visible = false;
    state.root.add(g);
    c = { key, gx, gz, group: g, buildings: [], visible: false };
    state.chunks.set(key, c);
    return c;
  }

  function makeBuildingGroup(b){
    const g = new THREE.Group();
    g.name = 'cb3-building:' + b.id;
    g.matrixAutoUpdate = false;
    g.updateMatrix();
    g.userData.cb3 = true;
    g.userData.buildingId = b.id;
    g.userData.name = b.name;
    g.userData.kind = b.kind;
    g.userData.district = b.district;
    const bcx = (b.x0 + b.x1c) * 0.5, bcy = (b.height + 14) * 0.5, bcz = (b.z0 + b.z1c) * 0.5;
    const br = Math.hypot((b.x1c - b.x0) * 0.5 + 3, bcy, (b.z1c - b.z0) * 0.5 + 3) + 2;
    g._cullSphere = new THREE.Sphere(new THREE.Vector3(bcx, bcy, bcz), br);
    g._cullCast = false;
    g._cb3Building = b;
    b.group = g;
    b.lod1 = buildLOD1(b);
    if (b.lod1) g.add(b.lod1);
    return g;
  }
  return {makeBuildingGroup, makeChunk};
}
