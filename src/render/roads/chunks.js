function roadChunks(root,chunkList,stats,materials,batches){
  const {mats}=materials;
  const {glowBucket}=batches;
  function finalizeChunks(){
    const defs = [['walk',mats.walk],['paint',mats.paint],['mark',mats.mark],['sign',mats.sign]];
    for (const ch of chunkList){
      const g = new THREE.Group();
      g.name = 'cityroads:chunk:' + ch.key;
      for (const d of defs){
        const b = ch[d[0]];
        if (!b || !b.count()) continue;
        const geo = b.geometry();
        const mesh = new THREE.Mesh(geo, d[1]);
        mesh.name = g.name + ':' + d[0];
        mesh.frustumCulled = true;
        if (d[0] === 'sign') mesh.renderOrder = 1;
        mesh.receiveShadow = d[0] !== 'paint' && d[0] !== 'sign';
        g.add(mesh);
        ch.meshes.push(mesh);
        stats.triangles += geo.index.count / 3;
      }
      g.matrixAutoUpdate = false;
      g.updateMatrix();
      if (ch.meshes.length){
        const box = new THREE.Box3();
        for (let i = 0; i < ch.meshes.length; i++){
          const geo = ch.meshes[i].geometry;
          if (!geo.boundingBox) geo.computeBoundingBox();
          if (geo.boundingBox) box.union(geo.boundingBox);
          ch.meshes[i].matrixAutoUpdate = false;
          ch.meshes[i].updateMatrix();
        }
        if (!box.isEmpty()){
          g._cullSphere = box.getBoundingSphere(new THREE.Sphere());
          g._cullCast = false;
        }
        root.add(g);
      }
      ch.group = g;
    }
  }
  function buildGlow(){
    if(glowBucket.count()){
      const glowMesh = new THREE.Mesh(glowBucket.geometry(), mats.glow);
      glowMesh.name = 'cityroads:lamp-glow';
      glowMesh.frustumCulled = false;
      glowMesh.renderOrder = 3;
      root.add(glowMesh);
      stats.triangles += glowMesh.geometry.index.count / 3;
      return glowMesh;
    }
  }
  return {buildGlow, finalizeChunks};
}
