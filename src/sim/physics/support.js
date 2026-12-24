// 米制刚体。绕 Y 转向，局部 +Z 抬高为正坡度，最后应用局部侧倾。
// 接触求解与渲染使用相同的 YXZ 旋转顺序。
const RigidSupport=(()=>{
  const {sin,cos,abs,max}=Math;
  // 把承载物上的点换算到世界坐标，供车轮、货物和碰撞形状共用。
  function point(p,u,h,v,out={}){
    const sy=sin(p.yaw),cy=cos(p.yaw),s=sin(p.slope),c=cos(p.slope);
    const sr=sin(p.roll||0),cr=cos(p.roll||0);
    const a=u*cr-h*sr,b=u*sr+h*cr,d=v*c-b*s;
    out.x=p.x+cy*a+sy*d;out.y=p.y+v*s+b*c;out.z=p.z-sy*a+cy*d;
    return out;
  }
  function local(p,x,y,z){
    const dx=x-p.x,dz=z-p.z,s=sin(p.yaw),c=cos(p.yaw);
    const u=dx*c-dz*s,d=dx*s+dz*c,dy=y-p.y;
    const pitch=p.slope||0,roll=p.roll||0;
    const b=dy*cos(pitch)-d*sin(pitch);
    return {lx:u*cos(roll)+b*sin(roll),h:b*cos(roll)-u*sin(roll),lz:d*cos(pitch)+dy*sin(pitch)};
  }
  function top(p,x,z,h){
    if(!p.slope&&!p.roll)return p.y+h;
    const dx=x-p.x,dz=z-p.z,s=sin(p.yaw),c=cos(p.yaw);
    const d=dx*s+dz*c,u=dx*c-dz*s,roll=p.roll||0;
    return p.y+((h+u*sin(roll))/cos(roll)+d*sin(p.slope||0))/cos(p.slope||0);
  }

  // 纵向各接触点要求车身不低于 h - sin(slope)*z。
  // 前后支点限制同一刚体，跨坑时留在坑沿的支点仍参与承重。
  // 正常车轮允许前后找平。翻滚中的车辆由角动量决定倾角，只解垂直承托高度。
  const fit=(p,points,sample,limit=.22)=>solve(p,points,sample,limit,0);
  const seat=(p,points,sample)=>solve(p,points,sample,0,p.slope);
  function solve(p,points,sample,limit,slope){
    const sy=sin(p.yaw),cy=cos(p.yaw),sr=sin(p.roll||0),cr=cos(p.roll||0);
    for(let k=0;k<4;k++){
      const s=sin(slope),c=cos(slope);
      let y=-Infinity,front=-Infinity,rear=-Infinity,f=0,b=0;
      for(const q of points){
        const h=q.y*cr+q.x*sr,u=q.x*cr-q.y*sr,v=q.z*c-h*s;
        const x=p.x+cy*u+sy*v,z=p.z-sy*u+cy*v;
        let ground=sample(x,z);
        if(q.radius){
          // 轮胎宽度及前后弧面，防止中心越过路肩后半个轮子扎入坑沿。
          const w=q.tire*.46,r=q.radius;
          ground=max(ground,sample(x+cy*w,z-sy*w),sample(x-cy*w,z+sy*w));
          for(const a of [-.6,.6]){
            const dx=sy*r*a,dz=cy*r*a;
            ground=max(ground,sample(x+dx,z+dz)-.2*r);
          }
          ground+=r;
        }
        const height=ground-h*c-q.z*s;
        y=max(y,height);
        if(q.z>0&&height>front){front=height;f=q.z;}
        if(q.z<0&&height>rear){rear=height;b=q.z;}
      }
      p.y=y;p.slope=slope;
      if(!limit||!f||!b||abs(front-rear)<.0001)break;
      const next=Math.asin(clamp(s+(front-rear)/(f-b),-limit,limit));
      if(abs(next-slope)<.00001)break;
      slope=next;
    }
    return p;
  }
  return {point,local,top,fit,seat};
})();
