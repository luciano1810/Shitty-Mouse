// 两个倾斜截面的外包盒命中后，再比较真实接触面。三角形上的高度差是线性的，
// 在水平投影交集的顶点取最大值即可，顶点来自原三角形或两条投影边的交点。
const ContactFacets=(()=>{
  const {min,max,abs}=Math;
  function project(box){
    if(box.projected)return box.projected;
    const {pose,scale,faces}=box;
    const list=[];
    for(const face of faces){
      const points=face.map(v=>RigidSupport.point(pose,v.x*scale.sx,v.y*scale.sy,v.z*scale.sz));
      const a=points[0];
      for(let i=2;i<points.length;i++){
        const b=points[i-1],c=points[i];
        list.push({v:[a,b,c],x0:min(a.x,b.x,c.x),x1:max(a.x,b.x,c.x),
          z0:min(a.z,b.z,c.z),z1:max(a.z,b.z,c.z),low:min(a.y,b.y,c.y),high:max(a.y,b.y,c.y)});
      }
    }
    return box.projected=list;
  }
  // 将一个面的顶点投到另一个面上。垂直面由边相交处理。
  function vertices(points,[a,b,c],sign,lift){
    const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z;
    const det=bx*cz-bz*cx;
    if(abs(det)<1e-12)return lift;
    for(const p of points){
      const x=p.x-a.x,z=p.z-a.z;
      const u=(x*cz-z*cx)/det,v=(z*bx-x*bz)/det;
      if(u>=0&&v>=0&&u+v<=1)lift=max(lift,sign*(a.y+u*(b.y-a.y)+v*(c.y-a.y)-p.y));
    }
    return lift;
  }
  function edges(top,base,lift){
    let a=top[2];
    for(const b of top){
      const dx=b.x-a.x,dz=b.z-a.z;
      let c=base[2];
      for(const d of base){
        const rx=d.x-c.x,rz=d.z-c.z,det=dx*rz-dz*rx;
        if(abs(det)>1e-12){
          const x=c.x-a.x,z=c.z-a.z;
          const t=(x*rz-z*rx)/det,s=(x*dz-z*dx)/det;
          if(t>=0&&t<=1&&s>=0&&s<=1)lift=max(lift,c.y+s*(d.y-c.y)-a.y-t*(b.y-a.y));
        }
        c=d;
      }
      a=b;
    }
    return lift;
  }
  function lift(upper,lower,best){
    const top=project(upper),base=project(lower);
    for(const a of top){
      if(lower.high-a.low<=best)continue;
      for(const b of base){
        if(b.high-a.low<=best||b.x0>a.x1||a.x0>b.x1||b.z0>a.z1||a.z0>b.z1)continue;
        best=vertices(a.v,b.v,1,best);
        best=vertices(b.v,a.v,-1,best);
        best=edges(a.v,b.v,best);
      }
    }
    return best;
  }
  return {lift};
})();
