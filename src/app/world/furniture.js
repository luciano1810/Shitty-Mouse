// 图纸里的办公椅和同层其他家具共用顶点缓冲。只移动本椅的顶点、法线和跳跃支撑面。
// 受损系统仍可通过 held 读写椅子静止时的形状，停止滑行不能把已损毁的椅子画回来。
function moveSkylineChair(plan,o){
  const ranges=o.fragments.map(a=>{
    a.held=fragmentBuffer(a).slice();
    return {a,normal:a.normal?.array.slice(a.first,a.end)};
  });
  const fittings=[];
  plan.fittings=plan.fittings.map(f=>{
    if(f.slot!==o.roomSlot)return f;
    const part={...f};
    fittings.push({part,x:f.x,z:f.z,yaw:f.yaw});
    return part;
  });
  return transform=>{
    const e=transform?.elements;
    for(const {a,normal} of ranges){
      if(!o.broken){
        const src=a.held,dst=placedBuffer(a);
        const normals=normal&&a.normal.array.subarray(a.first,a.end);
        if(e){
          for(let i=0;i<src.length;i+=3){
            dst[i]=e[0]*src[i]+e[8]*src[i+2]+e[12];
            dst[i+1]=src[i+1];
            dst[i+2]=e[2]*src[i]+e[10]*src[i+2]+e[14];
            if(normals){
              normals[i]=e[0]*normal[i]+e[8]*normal[i+2];
              normals[i+2]=e[2]*normal[i]+e[10]*normal[i+2];
            }
          }
        }else{
          dst.set(src);
          if(normals)normals.set(normal);
        }
        a.attr.needsUpdate=true;
        if(normals)a.normal.needsUpdate=true;
      }
      if(!e)a.held=null;
    }
    for(const {part,x,z,yaw} of fittings){
      part.x=e?e[0]*x+e[8]*z+e[12]:x;
      part.z=e?e[2]*x+e[10]*z+e[14]:z;
      part.yaw=yaw+(e?Math.atan2(e[8],e[0]):0);
    }
  };
}

// 演出期间只使用一份实例变换，碰撞、碎片和绘制都在物件当前的位置。
function moveRoomFurniture(plan,o,x,z,yaw){
  const view=plan.skyline?moveSkylineChair(plan,o):CITYPARTS.animateInstances(o);
  const contact=CONTACT3.room(plan).motion(o);
  const origin=new THREE.Matrix4().makeRotationY(yaw).setPosition(x,0,z).invert();
  const delta=new THREE.Matrix4();
  function move(x,z,angle){
    delta.makeRotationY(angle).setPosition(x,0,z).multiply(origin);
    view(delta);
    contact(delta.elements);
  }
  function release(){
    view(null);
    if(!o.broken)contact(delta.identity().elements);
  }
  return {move,release};
}
