// 共用几何的外接尺寸、接缝和破坏归属。无需启动图形宿主。
(()=>{
  const eps=1e-5;
  function inspect(g){
    const {position,normal,color,uv}=g.attributes;
    for(const attr of [position,normal,color,uv].filter(Boolean)){
      assert.equal(attr.count,position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    if(g.index)assert.ok(g.index.array.every(i=>i<position.count));
    g.computeBoundingBox();
    return g.boundingBox.getSize(new THREE.Vector3()).toArray();
  }
  for(const size of [[.702,.094,.393],[.702,.336,.072],[.084,.47,.42],[.01,.26,.004]]){
    for(const make of [FORM3.bevel,FORM3.cushion]){
      const g=make(...size),bounds=inspect(g);
      assert.strictEqual(g,make(...size));
      assert.ok(bounds.every((v,i)=>Math.abs(v-size[i])<eps),String(bounds));
      // Count edges by position, including duplicates at the six face boundaries.
      const edges=new Map(),p=g.attributes.position;
      const keys=Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)].join(','));
      const ix=g.index.array;
      for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
        const a=keys[ix[i+j]],b=keys[ix[i+(j+1)%3]];
        assert.notEqual(a,b);
        const key=a<b?a+'/'+b:b+'/'+a;
        edges.set(key,(edges.get(key)||0)+1);
      }
      assert.ok([...edges.values()].every(count=>count===2),'软包和倒角外壳必须闭合');
    }
  }
  for(let i=0;i<3;i++){
    const levels=leafyCrown.lod(i).lods;
    for(const {geometry} of levels)inspect(geometry);
    assert.ok(levels[0].geometry.attributes.position.count>levels[1].geometry.attributes.position.count);
  }
  const build=trainCarModel({cube:new THREE.BoxGeometry(),luminous:new THREE.MeshBasicMaterial(),
    color:c=>new THREE.Color(c),carFinish:new THREE.MeshStandardMaterial()});
  const first=build(false,false,'#459251'),second=build(false,false,'#459251');
  const mesh=first.children[0],shared=second.children[0].geometry;
  inspect(shared);
  assert.strictEqual(mesh.geometry,shared);
  const seats=Object.keys(shared.userData.slots).filter(s=>s.startsWith('seat:'));
  assert.equal(seats.length,4);
  for(const slot of seats){
    const kinds=new Set();
    for(const [start,end] of shared.userData.slots[slot]){
      for(let j=start/3;j<end/3;j++)kinds.add(shared.attributes.uv.getX(j));
    }
    for(const key of ['metal','cloth','plastic'])assert.ok(kinds.has(SURFACE3.codes[key]),slot+' '+key);
    const restore=first.fittings[slot].beforeBreak();
    assert.notStrictEqual(mesh.geometry,shared);
    restore();
    assert.strictEqual(mesh.geometry,shared);
  }
})();
