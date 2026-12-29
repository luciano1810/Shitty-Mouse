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
  function cacheRow(mesh,i,cache){
    const k=i*4,rows=cache.rows;
    mesh.getMatrixAt(i,world);
    if(!world.elements[0]&&!world.elements[1]&&!world.elements[2]){
      rows[k+3]=-1;
      return;
    }
    bounds.copy(cache.sphere).applyMatrix4(world.premultiply(cache.matrix));
    bounds.center.toArray(rows,k);
    rows[k+3]=bounds.radius;
  }
  // 单栋楼切换、损毁时只改它的实例。缓存与上次写入完全衔接才做局部刷新。
  // 未登记的写入、替换数组、移动整批物体仍由 staticBounds 全量刷新。
  function setStaticMatrix(mesh,slot,matrix){
    mesh.setMatrixAt(slot,matrix);
    const attr=mesh.instanceMatrix,cache=mesh._lodBounds;
    attr.needsUpdate=true;
    if(!cache||cache.attr!==attr||cache.version+1!==attr.version)return;
    if(slot<cache.count)cacheRow(mesh,slot,cache);
    cache.version=attr.version;
  }
  // 只复用世界空间包围球。相机、投影、投影阴影和远近档位仍逐实例逐帧计算。
  // 拆件会更新 instanceMatrix.version，父节点移动和几何替换也要重算。
  function staticBounds(mesh){
    const attr=mesh.instanceMatrix;
    if(attr.usage===THREE.DynamicDrawUsage)return null;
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
    for(let i=cache.count;i<mesh.count;i++)cacheRow(mesh,i,cache);
    cache.count=Math.max(cache.count,mesh.count);
    return cache.rows;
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
  // 室外静态实例直接读世界包围球，用本帧六个平面（包括天气远面）筛选。
  // 视野外仍可能投下阴影的实例继续走原有投影测试。小批次保留全部有效行。
  function projectRows(rows,count,bands,camera,inView,cast,visible){
    const eye=camera.position,focal=innerHeight*camera.projectionMatrix.elements[5];
    const single=bands.length===1,ortho=camera.isOrthographicCamera;
    for(let i=0,k=0;i<count;i++,k+=4){
      const r=rows[k+3];
      if(r<0)continue;
      const x=rows[k],y=rows[k+1],z=rows[k+2];
      if(count>4&&!inView(x,y,z,-r)){
        if(!cast)continue;
        bounds.center.set(x,y,z);
        bounds.radius=r;
        if(!visible(bounds,true))continue;
      }
      let j=0;
      if(!single){
        const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
        const pixels=focal*r/(ortho?1:Math.max(.01,Math.sqrt(dx*dx+dy*dy+dz*dz)));
        while(pixels<bands[j].level.pixels)j++;
      }
      const b=bands[j];
      if(b.index[b.count]!==i)b.changed=true;
      b.index[b.count++]=i;
    }
  }
  function draw(mesh,camera,submit,visible,inView){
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
    for(const b of bands)b.count=0;
    const pose=mesh._poseLod;
    const rows=pose?null:staticBounds(mesh);
    // Small batches still bypass per-instance culling, even with cached spheres.
    if(rows&&(mesh.count<=4||inView&&visible))
      projectRows(rows,mesh.count,bands,camera,inView,mesh.castShadow,visible);
    else for(let i=0;i<mesh.count;i++){
      let b;
      if(pose){
        // 关节实例的变换在九分量流中，不能读取未写入的 instanceMatrix。
        if(mesh._tideTrs&&!mesh._tideTrs[9*i+6])continue;
        b=bands[pose[Math.floor(i/mesh._poseSize)]];
      }else{
        if(!instanceSphere(mesh,i,rows))continue;
        if(visible&&mesh.count>4&&!visible(bounds,mesh.castShadow))continue;
        const {x,y,z}=bounds.center;
        b=bands[level(g.lods,camera,x,y,z,bounds.radius)];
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
  // 远街区整批走不透明通道。只有靠近的合批需要分窗，保留源实例编号与破坏遮罩。
  const block=new THREE.Box3();
  function windows(mesh,camera,submit,visible){
    const g=mesh.geometry,eye=camera.position,limit=mesh.material.tideSurface.window.opaque;
    if(mesh._windowBounds&&!mesh.instanceMatrix.version&&!visible&&block.copy(mesh._windowBounds).applyMatrix4(mesh.matrixWorld).distanceToPoint(eye)>=limit)
      return submit(mesh,g,mesh,2);
    if(!g.boundingSphere)g.computeBoundingSphere();
    const rows=staticBounds(mesh);
    const bands=mesh._windowBands??=[0,2].map(pass=>({pass,index:new Int32Array(mesh.instanceMatrix.count)}));
    for(const b of bands)b.count=0;
    for(let i=0;i<mesh.count;i++){
      if(!instanceSphere(mesh,i,rows)||visible&&!visible(bounds,false))continue;
      const r=limit+bounds.radius;
      const b=bands[+(eye.distanceToSquared(bounds.center)>=r*r)];
      if(b.index[b.count]!==i)b.changed=true;
      b.index[b.count++]=i;
    }
    for(const b of bands){
      if(!b.count)continue;
      if(b.count===mesh.count)return submit(mesh,g,mesh,b.pass);
      copy(mesh,b);
      submit(mesh,g,b,b.pass);
    }
  }
  return {level,draw,visibleInstances,windows,setStaticMatrix};
})();
