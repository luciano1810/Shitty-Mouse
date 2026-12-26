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
  function select(g,camera,mesh){
    const matrix=mesh.matrixWorld;
    if(mesh._kitBaked&&mesh._wbox){
      // 场馆可能横跨几十米，不能用整批中心的距离替代镜头前的构件尺寸。
      mesh._wbox.clampPoint(camera.position,center);
      return level(g.lods,camera,center.x,center.y,center.z,.5*matrix.getMaxScaleOnAxis());
    }
    const sphere=g.boundingSphere;
    center.copy(sphere.center).applyMatrix4(matrix);
    // 乘客坐稳后腿部收回，按可见身高选择截面密度。裁剪仍使用覆盖全部姿势的原球。
    const radius=mesh.isSkinnedMesh&&mesh._tidePoseSrc?.cabinSeated?Math.min(sphere.radius,.76):sphere.radius;
    return level(g.lods,camera,center.x,center.y,center.z,radius*matrix.getMaxScaleOnAxis());
  }
  function copy(source,band){
    const {instanceMatrix,instanceColor,_tideTrs:pose}=source;
    const version=(pose?source._tideTrsVer:instanceMatrix.version)+(instanceColor?.version||0);
    if(!band.changed&&band.length===band.count&&version===band.version)return;
    if(pose)band._tideTrs??=new Float32Array(pose.length);
    else band.instanceMatrix??=new THREE.InstancedBufferAttribute(new Float32Array(instanceMatrix.array.length),16);
    if(instanceColor)band.instanceColor??=new THREE.InstancedBufferAttribute(new Float32Array(instanceColor.array.length),3);
    for(let i=0;i<band.count;i++){
      const j=band.index[i];
      if(pose){
        for(let k=0;k<9;k++)band._tideTrs[9*i+k]=pose[9*j+k];
      }else band.instanceMatrix.copyAt(i,instanceMatrix,j);
      if(instanceColor)band.instanceColor.copyAt(i,instanceColor,j);
    }
    if(pose)band._tideTrsVer=(band._tideTrsVer||0)+1;
    else band.instanceMatrix.needsUpdate=true;
    if(instanceColor)band.instanceColor.needsUpdate=true;
    band.length=band.count;
    band.version=version;
    band.changed=false;
  }
  const bounds=new THREE.Sphere();
  // 只复用世界空间包围球。相机、投影、投影阴影和远近档位仍逐实例逐帧计算。
  // 拆件会更新 instanceMatrix.version，父节点移动和几何替换也要重算。
  function staticBounds(mesh){
    const attr=mesh.instanceMatrix;
    if(mesh.count<=4||attr.usage===THREE.DynamicDrawUsage)return null;
    const sphere=mesh.geometry.boundingSphere;
    let cache=mesh._lodBounds;
    if(!cache||cache.attr!==attr){
      cache=mesh._lodBounds={attr,rows:new Float64Array(attr.count*4),
        matrix:new THREE.Matrix4(),sphere:new THREE.Sphere()};
    }
    if(cache.version!==attr.version||!cache.matrix.equals(mesh.matrixWorld)||!cache.sphere.equals(sphere)){
      cache.version=attr.version;
      cache.matrix.copy(mesh.matrixWorld);
      cache.sphere.copy(sphere);
      cache.count=0;
    }
    // 距离裁剪只改变有效行数，重新显示时沿用未修改的行。
    const rows=cache.rows;
    for(let i=cache.count;i<mesh.count;i++){
      const k=i*4;
      if(!instanceSphere(mesh,i,null)){rows[k+3]=-1;continue;}
      bounds.center.toArray(rows,k);rows[k+3]=bounds.radius;
    }
    cache.count=Math.max(cache.count,mesh.count);
    return rows;
  }
  function instanceSphere(mesh,i,rows){
    if(rows){
      if(rows[4*i+3]<0)return false;
      bounds.center.fromArray(rows,i*4);
      bounds.radius=rows[4*i+3];
    }else{
      mesh.getMatrixAt(i,world);
      if(!world.elements[0]&&!world.elements[1]&&!world.elements[2])return false;
      bounds.copy(mesh.geometry.boundingSphere).applyMatrix4(world.premultiply(mesh.matrixWorld));
    }
    return true;
  }
  // 无单独远景网格的实例也能复用分档缓冲。保持物主原来的槽位和拾取编号。
  function visibleInstances(mesh,submit,visible){
    const g=mesh.geometry;
    if(!g.boundingSphere)g.computeBoundingSphere();
    let group=mesh._portalGroup;
    if(!group||group.matrix!==mesh.instanceMatrix)
      group=mesh._portalGroup={matrix:mesh.instanceMatrix,index:new Int32Array(mesh.instanceMatrix.count)};
    const rows=staticBounds(mesh);
    group.count=0;
    for(let i=0;i<mesh.count;i++){
      if(!instanceSphere(mesh,i,rows)||!visible(bounds,mesh.castShadow))continue;
      if(group.index[group.count]!==i)group.changed=true;
      group.index[group.count++]=i;
    }
    if(!group.count)return;
    if(group.count===mesh.count)return submit(mesh,g);
    copy(mesh,group);
    submit(mesh,g,group);
  }
  function draw(mesh,camera,submit,visible){
    const g=mesh.geometry;
    if(!mesh.isInstancedMesh){
      const i=select(g,camera,mesh);
      const shadowDetail=mesh._boxFlags===5&&(mesh.isSkinnedMesh||mesh._kitBaked);
      return submit(mesh,g.lods[shadowDetail?Math.max(1,i):i].geometry);
    }
    // 复用同一个 InstancedMesh 时，网格与缓冲都可能换成另一套。
    if(mesh._lodSource!==g.lods||mesh._lodMatrix!==mesh.instanceMatrix){
      mesh._lodSource=g.lods;mesh._lodMatrix=mesh.instanceMatrix;
      mesh._lodBands=null;
    }
    const bands=mesh._lodBands??=g.lods.map(l=>({
      level:l,index:new Int32Array(mesh.instanceMatrix.count),count:0
    }));
    mesh._nearInstance=false;
    for(const b of bands){b.count=0;b._nearInstance=false;}
    const pose=mesh._poseLod;
    const rows=pose?null:staticBounds(mesh);
    const minPixels=mesh._minPixels||0;
    const reach=minPixels?innerHeight*camera.projectionMatrix.elements[5]/minPixels:0;
    for(let i=0;i<mesh.count;i++){
      let b;
      if(pose){
        // 关节实例的变换在九分量流中，不能读取未写入的 instanceMatrix。
        if(mesh._tideTrs&&!mesh._tideTrs[9*i+6])continue;
        b=bands[pose[Math.floor(i/mesh._poseSize)]];
      }else{
        if(!instanceSphere(mesh,i,rows))continue;
        if(visible&&mesh.count>4&&!visible(bounds,mesh.castShadow))continue;
        const {x,y,z}=bounds.center;
        const d2=camera.position.distanceToSquared(bounds.center);
        if(minPixels&&(camera.isOrthographicCamera?1:d2)>(bounds.radius*reach)**2)continue;
        b=bands[level(g.lods,camera,x,y,z,bounds.radius)];
        if(!b._nearInstance&&d2<(14+bounds.radius)**2)
          mesh._nearInstance=b._nearInstance=true;
      }
      if(b.index[b.count]!==i)b.changed=true;
      b.index[b.count++]=i;
    }
    for(const b of bands){
      if(!b.count)continue;
      // 同一档可直接提交原始缓冲。分档后只有成员或姿态变化才更新。
      if(b.count===mesh.count)return submit(mesh,b.level.geometry);
      copy(mesh,b);
      submit(mesh,b.level.geometry,b);
    }
  }
  // A room batch is rooted at the origin even when all the furniture is
  // hundreds of metres away. Inspect the actual transforms only on cold misses.
  function nearby(mesh,camera){
    const g=mesh.geometry;
    if(!g.boundingSphere)g.computeBoundingSphere();
    const rows=staticBounds(mesh);
    for(let i=0;i<mesh.count;i++){
      if(!instanceSphere(mesh,i,rows))continue;
      if(camera.position.distanceToSquared(bounds.center)<(14+bounds.radius)**2)return true;
    }
    return false;
  }
  return {level,draw,visibleInstances,nearby};
})();
