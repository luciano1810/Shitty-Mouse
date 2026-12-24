// 只按投影尺寸拆分提交缓冲。源实例顺序、碰撞、损毁和拾取编号始终不动。
const ModelProjection=(()=>{
  const center=new THREE.Vector3(),world=new THREE.Matrix4();
  function level(levels,camera,x,y,z,radius){
    const eye=camera.position;
    const distance=camera.isOrthographicCamera?1:Math.max(.01,Math.sqrt((x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2));
    const pixels=innerHeight*camera.projectionMatrix.elements[5]*radius/distance;
    let i=0;
    while(pixels<levels[i].pixels)i++;
    return i;
  }
  function select(g,camera,matrix){
    const sphere=g.boundingSphere;
    center.copy(sphere.center).applyMatrix4(matrix);
    return level(g.lods,camera,center.x,center.y,center.z,sphere.radius*matrix.getMaxScaleOnAxis());
  }
  function copy(source,band){
    const {instanceMatrix,instanceColor}=source;
    const version=instanceMatrix.version+(instanceColor?.version||0);
    if(!band.changed&&band.length===band.count&&version===band.version)return;
    band.instanceMatrix??=new THREE.InstancedBufferAttribute(new Float32Array(instanceMatrix.array.length),16);
    if(instanceColor)band.instanceColor??=new THREE.InstancedBufferAttribute(new Float32Array(instanceColor.array.length),3);
    for(let i=0;i<band.count;i++){
      const j=band.index[i];
      band.instanceMatrix.copyAt(i,instanceMatrix,j);
      if(instanceColor)band.instanceColor.copyAt(i,instanceColor,j);
    }
    band.instanceMatrix.needsUpdate=true;
    if(instanceColor)band.instanceColor.needsUpdate=true;
    band.length=band.count;
    band.version=version;
    band.changed=false;
  }
  function draw(mesh,camera,submit){
    const g=mesh.geometry;
    if(!mesh.isInstancedMesh)return submit(mesh,g.lods[select(g,camera,mesh.matrixWorld)].geometry);
    const bands=mesh._lodBands??=g.lods.map(l=>({
      geometry:l.geometry,index:new Int32Array(mesh.instanceMatrix.count),count:0
    }));
    for(const b of bands)b.count=0;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,world);
      if(!world.elements[0]&&!world.elements[1]&&!world.elements[2])continue;
      const b=bands[select(g,camera,world.premultiply(mesh.matrixWorld))];
      if(b.index[b.count]!==i)b.changed=true;
      b.index[b.count++]=i;
    }
    for(const b of bands){
      if(!b.count)continue;
      // 同一档可直接提交原始缓冲。分档后只有成员或姿态变化才更新。
      if(b.count===mesh.count)return submit(mesh,b.geometry);
      copy(mesh,b);
      submit(mesh,b.geometry,b);
    }
  }
  return {level,draw};
})();
