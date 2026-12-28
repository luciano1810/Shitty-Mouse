function fixtureTransforms({pieces,record,fixtures,sliders,project}){
  const {updateBox}=ContactMath;
  const {min,abs}=Math;
  // 模型坐标的变换矩阵和几何半径。侧放的筒按实际水平投影处理。
  function capture(owner,m,rad=0){
    if(!owner || typeof owner!=='object')return;
    const e=m.elements, k=rad||.5;
    const hy=abs(e[1])*k+abs(e[5])*.5+abs(e[9])*k;
    if(e[13]-hy>2.75)return;
    const tilted=abs(e[1])+abs(e[9])>1e-5;
    if(tilted){
      // 斜梁、楼梯扶手按高度分段，斜梁下方仍允许钻行。
      const wx=(abs(e[0])+abs(e[8]))*k*2+abs(e[4]);
      const wz=(abs(e[2])+abs(e[10]))*k*2+abs(e[6]);
      const axis=abs(e[1])>abs(e[9])?0:8;
      const a=abs(e[axis+1])>abs(e[5])?axis:4;
      const n=rad?1:min(24,Math.ceil(min(abs(e[a+1]),Math.hypot(e[a],e[a+2]))/.12))||1;
      const cut=1-1/n,reach=hy-abs(e[a+1])*cut*.5;
      for(let i=0;i<n;i++){
        const t=(i+.5)/n-.5,y=e[13]+t*e[a+1];
        record(owner,e[12]+t*e[a],e[14]+t*e[a+2],wx-abs(e[a])*cut,wz-abs(e[a+2])*cut,y-reach,y+reach);
      }
      return;
    }
    const w=Math.hypot(e[0],e[2])*k*2, d=Math.hypot(e[8],e[10])*k*2;
    record(owner,e[12],e[14],w,d,e[13]-hy,e[13]+hy,Math.atan2(-e[2],e[0]),!!rad && abs(w-d)<.02);
  }
  const proxy=new THREE.Matrix4();
  function captureModel(owner,source,matrix){
    for(const [u,v,w,a,b,c,kind] of source.boxes){
      proxy.makeScale(a,b,c).setPosition(u,v,w).premultiply(matrix);
      capture(owner,proxy,kind==='disc'?.5:0);
    }
  }
  function hinge(owner,pivot){
    const box=new THREE.Box3();
    for(const mesh of pivot.children){
      if(!mesh.isMesh)continue;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox);
    }
    if(box.isEmpty())return;
    const du=(box.min.x+box.max.x)/2,dv=(box.min.z+box.max.z)/2;
    let list=pieces.get(owner);
    if(!list)pieces.set(owner,list=[]);
    list.push({x:pivot.position.x+du,z:pivot.position.z+dv,w:box.max.x-box.min.x,
      d:box.max.z-box.min.z,low:pivot.position.y+box.min.y,high:pivot.position.y+box.max.y,
      pivotX:pivot.position.x,pivotZ:pivot.position.z,yawAt:()=>pivot.rotation.y,du,dv,yaw:0,disc:false});
  }
  // 仅在摊位、单车和路障发生动画时更新分桶。倒地后的姿态保持到恢复结束。
  const pivotWorld=new THREE.Matrix4();
  function syncFixture(rec,restOnFloor=false){
    const f=fixtures.get(rec),pivot=rec.pivot;
    if(!f || !pivot || !rec.group)return;
    const moving=pivot.rotation.x!==0 || pivot.rotation.y!==0 || pivot.rotation.z!==0 ||
      pivot.position.lengthSq()>0;
    if(!moving&&!f.moving)return;
    f.moving=moving;
    rec.group.updateMatrix();pivot.updateMatrix();
    const e=pivotWorld.multiplyMatrices(rec.group.matrix,pivot.matrix).elements;
    let floor=Infinity;
    for(let i=0;i<f.shapes.length;i++){
      const b=f.shapes[i],p=f.partsLocal[i];
      f.layer.release(b);
      const y=(p.low+p.high)/2;
      project(b,e,e[0]*p.x+e[4]*y+e[8]*p.z+e[12],
        e[1]*p.x+e[5]*y+e[9]*p.z+e[13]-(rec.indoor?rec.baseY:0),
        e[2]*p.x+e[6]*y+e[10]*p.z+e[14],p.w/2,(p.high-p.low)/2,p.d/2,Math.cos(p.yaw),Math.sin(p.yaw));
      b.disc=p.disc && abs(e[4])+abs(e[6])<.001;
      floor=min(floor,b.low);
    }
    const lift=moving && (restOnFloor || floor<f.base) ? f.base-floor:0;
    pivot.position.y+=lift;
    for(const b of f.shapes){
      b.low+=lift;b.high+=lift;
      f.layer.add(ContactMath.extents(b));
    }
  }
  function door(rig){
    if(!rig?.group.visible){sliders.length=0;return;}
    const group=rig.group,yaw=group.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw);
    let i=0;
    if(!rig.building?.museum)for(const sign of [-1,1]){
      const off=sign*(rig.W/2-.05);
      const setback=rig.building?.skyline?.155:0;
      updateBox(sliders,i++,group.position.x+c*off-s*setback,group.position.z-s*off-c*setback,
        .10,setback?.43:.12,yaw,0,rig.H);
    }
    const frame=i;
    for(const col of rig.colliders){
      if(!col.visible)continue;
      updateBox(sliders,i++,group.position.x+c*col.lx+s*col.lz,group.position.z-s*col.lx+c*col.lz,
        col.w,col.d,yaw+col.dyaw,col.low,col.high);
    }
    for(let j=0;j<i;j++)sliders[j].owner=j<frame?null:rig.leafOwner;
    sliders.length=i;
  }
  return {capture, captureModel, hinge, syncFixture, door};
}
