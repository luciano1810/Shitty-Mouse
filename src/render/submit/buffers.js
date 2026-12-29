// 同一个实例槽的形状、数量或属性改变后才重新上传。预热与可见帧用同一批号。
function sceneBuffers(gpu){
  const inverse=new THREE.Matrix4(),tempMatrix=new THREE.Matrix4();
  let geomSerial=0,nodeSerial=0;
  function lookup(g,key){
    return key===0?g._tideB0:key===1?g._tideB1:g._tideBuffers?.get(key);
  }
  function bufferKey(mode,slot,useColor){
    return mode*1024+slot*2+(useColor?1:0);
  }
  function unpack(attr,dims){
    if(!attr)return null;
    if(dims===3&&attr._tideTriples)return attr._tideTriples();
    if(!attr.isInterleavedBufferAttribute && attr.array instanceof Float32Array && attr.itemSize===dims)return attr.array;
    const values=new Float32Array(dims*attr.count);
    for(let j=0,k=0;j<attr.count;j++){
      values[k++]=attr.getX(j);values[k++]=attr.getY(j);
      if(dims===3)values[k++]=attr.getZ(j);
    }
    return values;
  }
  // Park finish codes are exact, unnormalised integers. The synchronous
  // bridge consumes each view before the next geometry uses this scratch.
  let uvScratch=new Float32Array(0);
  function unpackUV(attr){
    if(!attr||attr.itemSize!==2||attr.normalized||attr.isInterleavedBufferAttribute||
        !(attr.array instanceof Uint8Array))return unpack(attr,2);
    const src=attr.array;
    if(uvScratch.length<src.length)uvScratch=new Float32Array(src.length);
    uvScratch.set(src);
    return uvScratch.subarray(0,src.length);
  }
  function geometry(g,mode,slot,from,len,useColor,pass=0){
    const key=bufferKey(mode,slot,useColor);
    let b=lookup(g,key);
    // Instanced groups often share one static shape. During a single scene
    // walk only their instance streams change. Recheck the shape on the first
    // occurrence of every pass, on prewarm, and on every dynamic upload.
    if(pass&&b?.pass===pass&&!b.dynamic&&b.from===from&&b.len===len)return b.id;
    // 静态几何也能被涂黑、切除、破坏或复原。下面统一比较索引和每条属性的版本，
    // 避免位置不变时吞掉第一次颜色更新或同长度的投影索引变化。
    if(!b){
      const dict=g._tideBuffers??=new Map();
      b=dict.get(key);
      if(!b){b=gpu.track(1,{id:++geomSerial});dict.set(key,b);}
      if(key===0)g._tideB0=b;else if(key===1)g._tideB1=b;
    }
    b.pass=pass;
    const a=g.attributes;
    const pos=a.position,normal=a.normal,color=useColor?a.color:null,idx=g.index,uv=a.uv;
    const pv=pos.version??pos.data?.version,cv=color?.version??color?.data?.version;
    const uvv=uv?.version??uv?.data?.version,nv=normal?.version??normal?.data?.version,iv=idx?.version;
    const same=b.from===from&&b.len===len&&b.idx===idx&&b.iv===iv&&
      b.normal===normal&&b.p===pos&&b.color===color&&b.uv===uv;
    if(!same||pv!==b.pv||nv!==b.nv||cv!==b.cv||uvv!==b.uvv){
      const attributes=cv!==b.cv||uvv!==b.uvv;
      // The native vertex stream accepts RGB. Preserve the fourth component
      // of non-textured feathered overlays in a reusable auxiliary UV.
      let coords=(!same||!b.dynamic||attributes)?unpackUV(uv):null;
      if(!uv&&color?.itemSize===4){
        if(b.fade?.length!==color.count*2)b.fade=new Float32Array(color.count*2);
        coords=b.fade;
        if(!same||cv!==b.cv)for(let i=0;i<color.count;i++)coords[2*i+1]=color.getW(i);
      }
      if(same&&b.dynamic&&mode===0&&!a.tip&&!a.skinIndex&&(!normal||b.hasNormal)){
        __bridge(12,b.id,pv!==b.pv?unpack(pos,3):null,nv!==b.nv?unpack(normal,3):null,
          attributes?unpack(color,3):null,attributes?coords:null);
        b.pv=pv;b.nv=nv;b.cv=cv;b.uvv=uvv;return b.id;
      }
      if(same&&b.dynamic&&!a.tip&&nv===b.nv&&__bridge(11,b.id,pv!==b.pv?unpack(pos,3):null,
          attributes?unpack(color,3):null,attributes?coords:null)){
        b.pv=pv;b.cv=cv;b.uvv=uvv;return b.id;
      }
      // A rejected patch or a newly skinned/tipped stream needs a full upload.
      if(uv&&!coords)coords=unpackUV(uv);
      let p=unpack(pos,3);
      if(a.tip&&normal){
        const tip=a.tip.array;p=p.slice();
        for(let i=0;i<p.length;i+=3){
          const k=tip[i];
          const nx=normal.array[i],ny=normal.array[i+1],nz=normal.array[i+2];
          // Project fur flow onto the tangent plane so hairs wrap smoothly around the rump instead of poking radially out.
          const fx=0,fy=-.24,fz=-1;
          const d=fx*nx+fy*ny+fz*nz;
          const tx=fx-d*nx,ty=fy-d*ny,tz=fz-d*nz;
          const tl=Math.hypot(tx,ty,tz)||1;
          const lift=k*.26,lay=k*.78/tl;
          p[i]+=nx*lift+tx*lay+tip[i+1]*.45;
          p[i+1]+=ny*lift+ty*lay;
          p[i+2]+=nz*lift+tz*lay;
        }
      }
      const nArr=unpack(normal,3);
      const hasNormal=!!(nArr&&nArr.length===p.length);
      const dynamic=!!(b.dynamic||same||pv||nv||cv||uvv||
        pos.usage===THREE.DynamicDrawUsage||normal?.usage===THREE.DynamicDrawUsage||color?.usage===THREE.DynamicDrawUsage);
      const t0=gpu.nowCamera?performance.now():0;
      __bridge(1,b.id,mode,p,nArr,unpack(color,3),coords,idx?.array||null,from,len,
        idx?.array?.BYTES_PER_ELEMENT||0,+dynamic,a.skinIndex?.array||null,a.skinWeight?.array||null,a.tangent?.array||null);
      if(t0)gpu.coldUploadMs+=performance.now()-t0;
      Object.assign(b,{p:pos,pv,color,cv,uv,uvv,normal,nv,idx,iv,len,from,dynamic,hasNormal});
    }
    return b.id;
  }

  function prefix(a,n){
    return a&&a.length>n?a.subarray(0,n):a||null;
  }
  function batch(o,g,slot,mesh,instCount,matrices,colors,channels){
    const slots=o._tideBatch??=[];
    const e=slots[slot]??=gpu.track(4,{id:++nodeSerial});
    if(!instCount)return e;
    const wheels=o._tideWheels&&o._tideWheelCars>0;
    const version=wheels?o._tideWheelsVer:
      ((o._tideTrs?o._tideTrsVer:o.instanceMatrix?.version)||0)
      +(o.instanceColor?.version||0)+(g.attributes.aFade?.version||0);
    if(!o.isPoints&&e.version===version&&e.instCount===instCount&&e.mesh===mesh)return e;
    if(wheels){
      const cars=o._tideWheelCars;
      __bridge(14,e.id,mesh,cars,prefix(o._tideWheels,cars*16),instCount);
    }else{
      const trs=o._tideTrs;
      __bridge(trs?13:4,e.id,mesh,instCount,prefix(trs||matrices,instCount*(trs?9:16)),
        prefix(colors,instCount*channels),channels,prefix(g.attributes.aFade?.array,instCount));
    }
    e.version=version;e.instCount=instCount;e.mesh=mesh;
    return e;
  }
  function pose(o,e){
    const {bones,boneInverses}=o.skeleton;
    if(!bones.length)return;
    const src=o._tidePoseSrc;
    if(src&&e.pose&&e.poseVer===src._poseVer)return;
    if(e.pose?.length!==bones.length*16)e.pose=new Float32Array(bones.length*16);
    inverse.copy(o.matrixWorld).invert();
    for(let i=0;i<bones.length;i++){
      tempMatrix.multiplyMatrices(inverse,bones[i].matrixWorld).multiply(boneInverses[i]).multiply(o.bindMatrix);
      tempMatrix.toArray(e.pose,16*i);
    }
    __bridge(10,e.id,e.pose);
    if(src)e.poseVer=src._poseVer;
  }
  return {batch,geometry,pose};
}
