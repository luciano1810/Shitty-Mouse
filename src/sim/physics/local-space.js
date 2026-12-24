// 站台和车厢的局部米制碰撞。角色、相机和倒地身体共用可破坏构件。
function localContactSpace(current,body){
  const {shape,contact,ray,probeBody,skin}=ContactMath;
  const min=Math.min,max=Math.max;
  const hit={x:0,z:0,depth:0};
  const list=[],p={x:0,z:0},slice={c:1,s:0};
  function box(x,z,w,d,low,high,disc=false,owner=current()){
    list.push(shape(owner,x,z,w,d,low,high,0,disc));
  }
  // 沿局部 X 的实心构件。两端标高以各自脚下的站台为基准，h 是竖直厚度。
  // 在中心记录上下沿，查询时再按坡度换算，避免把斜梁的外包框整块封死。
  function span(x0,x1,z,d,y0,y1,h,walkFrom){
    const y=(y0+y1)*.5;
    const b=shape(current(),(x0+x1)*.5,z,x1-x0,d,y-h*.5,y+h*.5,0,false);
    b.grade=(y1-y0)/(x1-x0);
    b.walkFrom=walkFrom;
    list.push(b);
  }
  function probeLocal(x,z,r,footX,y0,y1){
    for(const b of list){
      if(x<b.x0-r || x>b.x1+r || z<b.z0-r || z>b.z1+r || b.owner?.broken)continue;
      // 从梯脚正面走上踏步时，鼻尖先于脚跨过边沿。侧梁、尾巴和镜头仍按实体检测。
      if(b.walkFrom!==undefined && (b.walkFrom<0?footX<=b.walkFrom:footX>=b.walkFrom))continue;
      if(!b.grade){
        if(b.low<y1 && b.high>y0)contact(hit,b,x,z,r);
        continue;
      }
      // 仅取穿过当前身体高度区间的那段梁，沿斜梁下缘也能贴边滑行。
      const a=b.x+(y0-b.high)/b.grade,e=b.x+(y1-b.low)/b.grade;
      const left=max(b.x0,min(a,e)),right=min(b.x1,max(a,e));
      if(left>=right)continue;
      slice.x=(left+right)*.5;slice.hw=(right-left)*.5;slice.z=b.z;slice.hd=b.hd;
      contact(hit,slice,x,z,r);
    }
  }
  function fits(x,z,angle,mouse=body()){
    const a=Math.cos(angle),s=Math.sin(angle);
    hit.depth=0;
    probeBody(mouse,x,z,a,s,probeLocal,x,mouse.step,mouse.height);
    return hit.depth===0;
  }
  function clip(x,z,angle){
    for(let i=0;i<6;i++){
      if(fits(x,z,angle))break;
      x+=hit.x*(hit.depth+skin);z+=hit.z*(hit.depth+skin);
    }
    p.x=x;p.z=z;return p;
  }
  function bendLocal(x,z,r,h){
    hit.depth=0;probeLocal(x,z,r,undefined,h-r,h+r);
    p.x=x+hit.x*hit.depth;p.z=z+hit.z*hit.depth;
    return p;
  }
  // 道具按完整占地检测。装修构件和楼梯只在竖向范围重叠时占地。
  function occupied(x0,z0,x1,z1,h){
    for(const b of list){
      if(b.owner?.broken||b.x0>=x1||b.x1<=x0||b.z0>=z1||b.z1<=z0)continue;
      if(b.disc){
        const dx=max(x0-b.x,0,b.x-x1),dz=max(z0-b.z,0,b.z-z1);
        if(dx*dx+dz*dz>=b.hw*b.hw)continue;
      }
      const a=(max(b.x0,x0)-b.x)*(b.grade||0),e=(min(b.x1,x1)-b.x)*(b.grade||0);
      if(b.low+min(a,e)<h&&b.high+max(a,e)>.04)return true;
    }
    return false;
  }
  function blocked(x,z,r,h){
    hit.depth=0;probeLocal(x,z,r,undefined,.094,h);
    return hit.depth>0;
  }
  function limit(x,z,dx,dz,vertical,origin=.185,pad=.061){
    let fraction=1;
    const x0=x+min(dx,0)-pad,x1=x+max(dx,0)+pad,z0=z+min(dz,0)-pad,z1=z+max(dz,0)+pad;
    for(const b of list){
      if(x1<b.x0 || x0>b.x1 || z1<b.z0 || z0>b.z1 || b.owner?.broken)continue;
      // 将射线投到与梁同坡的坐标系里，水平构件的投影保持不变。
      const grade=b.grade||0;
      const t=ray(b,x,origin-grade*(x-b.x),z,dx,vertical-origin-grade*dx,dz,pad);
      if(t>0 && t<fraction)fraction=t;
    }
    return fraction;
  }
  return {box,span,clip,fits,bend:bendLocal,blocked,occupied,limit};
}
