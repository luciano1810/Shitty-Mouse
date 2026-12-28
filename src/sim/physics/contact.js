// 米制空间。形状与射线只读数值，contact 将最深的接触写入调用者提供的 hit。
const ContactMath=(()=>{
  const min=Math.min,max=Math.max,abs=Math.abs,clamp=(t,a,b)=>min(b,max(a,t));
  // 旋转沿 Three.js 的正 Y 轴。宽、深、中心均是建模阶段的值，不取投影后的外包矩形。
  function shape(owner,x,z,w,d,low,high,yaw,disc){
    return extents({x,z,hw:w*.5,hd:d*.5,c:Math.cos(yaw||0),s:Math.sin(yaw||0),low,high,disc,owner,seen:0});
  }
  function extents(b){
    const {x,z,hw,hd,c,s,disc}=b;
    const dx=disc?hw:abs(c)*hw+abs(s)*hd,dz=disc?hw:abs(s)*hw+abs(c)*hd;
    b.x0=x-dx;b.x1=x+dx;b.z0=z-dz;b.z1=z+dz;
    return b;
  }

  // 一个横截面到下一个横截面之间是上沿倾斜的梯形柱。分桶用外包盒，
  // 近处取真实斜边，避免在断口空处踩到外包盒或被相机射线挡住。
  function wedge(o,start,end){
    const {c,s}=o.solidShape,left=min(start.left,end.left),right=max(start.right,end.right);
    const u=(left+right)*.5,v=(start.v+end.v)*.5,d=end.v-start.v;
    const b=shape(o,o.x+u*c+v*s,o.z-u*s+v*c,right-left,d,o.low,max(start.y,end.y),o.yaw,false);
    b.section=[start.left-u,start.right-u,end.right-u,end.left-u];
    b.midY=(start.y+end.y)*.5;
    b.rise=(end.y-start.y)/d;
    return b;
  }
  // 最近点可在斜边的投影上，也可在断角处。内部取离开实体的最短方向。
  function edgeDistance(b,u,v,hit,r){
    const p=b.section;
    let gap=-Infinity,best=Infinity,outX,outZ,dx,dz;
    for(let i=0;i<4;i++){
      const x=p[i],z=i<2?-b.hd:b.hd;
      const a=p[(i+1)%4]-x,t=i===1?2*b.hd:i===3?-2*b.hd:0;
      const len=a*a+t*t,inv=1/Math.sqrt(len),du=u-x,dv=v-z;
      const normal=(du*t-dv*a)*inv;
      if(normal>gap){gap=normal;outX=t*inv;outZ=-a*inv;}
      const k=clamp((du*a+dv*t)/len,0,1),x1=du-k*a,z1=dv-k*t,d2=x1*x1+z1*z1;
      if(d2<best){best=d2;dx=x1;dz=z1;}
    }
    // 相邻踏步分别变换到局部坐标后，同一条边可能相差几个浮点尾数。
    if(!hit)return gap<=1e-7?0:best;
    if(gap>1e-7){
      gap=Math.sqrt(best);
      outX=dx/gap;outZ=dz/gap;
    }
    if(r-gap<=hit.depth)return;
    hit.x=outX*b.c+outZ*b.s;hit.z=outZ*b.c-outX*b.s;
    hit.depth=r-gap;hit.shape=b;
  }
  function distanceSq(b,x,z){
    const dx=x-b.x,dz=z-b.z;
    if(b.disc){const d=max(0,Math.sqrt(dx*dx+dz*dz)-b.hw);return d*d;}
    if(b.section)return edgeDistance(b,dx*b.c-dz*b.s,dx*b.s+dz*b.c);
    const a=max(0,abs(dx*b.c-dz*b.s)-b.hw),v=max(0,abs(dx*b.s+dz*b.c)-b.hd);
    return a*a+v*v;
  }
  function contact(hit,b,x,z,r){
    const dx=x-b.x,dz=z-b.z;
    let u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c,depth;
    if(b.section)return edgeDistance(b,u,v,hit,r);
    if(b.disc){
      const d2=u*u+v*v;
      if(d2>=(r+b.hw)*(r+b.hw))return;
      const len=Math.sqrt(d2);
      depth=r+b.hw-len;
      if(len<1e-7){u=1;v=0;}else{u/=len;v/=len;}
    }else{
      const du=u-clamp(u,-b.hw,b.hw),dv=v-clamp(v,-b.hd,b.hd);
      const d2=du*du+dv*dv;
      if(d2>=r*r)return;
      if(d2>1e-14){
        const len=Math.sqrt(d2);
        depth=r-len;u=du/len;v=dv/len;
      }else if(b.hw-abs(u)<b.hd-abs(v)){
        depth=r+b.hw-abs(u);u=u<0?-1:1;v=0;
      }else{
        depth=r+b.hd-abs(v);u=0;v=v<0?-1:1;
      }
    }
    if(depth<=hit.depth)return;
    hit.x=u*b.c+v*b.s;hit.z=v*b.c-u*b.s;
    hit.depth=depth;hit.shape=b;
    if(b.tile){hit.tx=b.owner?.tx??Math.floor(b.x);hit.tz=b.owner?.tz??Math.floor(b.z);}
  }

  // 射线和旋转包围盒的三轴区间相交。镜头留出近平面厚度，支持跨越矮物。
  function ray(b,x,y,z,dx,dy,dz,pad){
    let lo=0,hi=1;
    if(b.disc){
      const u=x-b.x,v=z-b.z,r=b.hw+pad;
      const a=dx*dx+dz*dz,beta=u*dx+v*dz,c=u*u+v*v-r*r;
      if(a<1e-10){if(c>0)return Infinity;}
      else{
        const d=beta*beta-a*c;
        if(d<0)return Infinity;
        lo=max(lo,(-beta-Math.sqrt(d))/a);hi=min(hi,(-beta+Math.sqrt(d))/a);
        if(lo>hi)return Infinity;
      }
    }
    let u=(x-b.x)*b.c-(z-b.z)*b.s,vz=(x-b.x)*b.s+(z-b.z)*b.c;
    let du=dx*b.c-dz*b.s,dvZ=dx*b.s+dz*b.c;
    let hw=b.hw,hd=b.hd,low=b.low,high=b.high;
    if(b.inclined){
      // 射线还原到物件的局部空间。宽相的竖向包围范围不能用作实际表面。
      const h=y-b.cy,t=h*b.cp-vz*b.sp,dt=dy*b.cp-dvZ*b.sp;
      vz=vz*b.cp+h*b.sp;dvZ=dvZ*b.cp+dy*b.sp;
      y=t*b.cr-u*b.sr;dy=dt*b.cr-du*b.sr;
      u=u*b.cr+t*b.sr;du=du*b.cr+dt*b.sr;
      hw=b.rx;hd=b.rz;low=-b.ry;high=b.ry;
    }
    for(let i=b.disc?2:0;i<3;i++){
      const v=i===0?u:i===1?vz:y;
      const dv=i===0?du:i===1?dvZ:dy;
      const a=(i===0?-hw:i===1?-hd:low)-pad;
      const e=(i===0?hw:i===1?hd:high)+pad;
      if(abs(dv)<1e-8){if(v<a||v>e)return Infinity;continue;}
      let t0=(a-v)/dv,t1=(e-v)/dv;
      if(t0>t1){const t=t0;t0=t1;t1=t;}
      lo=max(lo,t0);hi=min(hi,t1);
      if(lo>hi)return Infinity;
    }
    if(b.section){
      // 盒内再裁左右斜边与顶面，边线在局部 Z 上为一次函数。
      const p=b.section;
      for(let i=0;i<3;i++){
        const left=i===0,side=left?-1:1;
        const a=left?-p[0]:p[1],e=left?-p[3]:p[2];
        const k=i===2?b.rise:(e-a)/(2*hd),mid=i===2?b.midY:(e+a)*.5;
        const offset=(i===2?y:side*u)-mid-k*vz-pad*Math.hypot(1,k);
        const change=(i===2?dy:side*du)-k*dvZ;
        if(abs(change)<1e-8){if(offset>0)return Infinity;continue;}
        if(change>0)hi=min(hi,-offset/change);
        else lo=max(lo,-offset/change);
        if(lo>hi)return Infinity;
      }
    }
    return hi>0?lo:Infinity;
  }

  // 转角处，跟随点可能只在镜头的安全边距内。朝外时允许脱离，朝内时仍要截在实面前。
  function cameraRay(b,x,y,z,dx,dy,dz,pad){
    const hit=ray(b,x,y,z,dx,dy,dz,pad);
    if(hit!==0||!pad)return hit;
    const surface=ray(b,x,y,z,dx,dy,dz,0);
    return surface>0&&surface<=1?surface*.25:Infinity;
  }

  function updateBox(list,i,x,z,w,d,yaw,low,high){
    const b=list[i]||(list[i]={});
    b.x=x;b.z=z;b.hw=w*.5;b.hd=d*.5;b.low=low;b.high=high;
    b.c=Math.cos(yaw);b.s=Math.sin(yaw);b.inclined=false;
    if(b.faces)b.faces=b.projected=b.pose=b.scale=null;
    return b;
  }
  // 宽相保留旋转后的外接尺寸。净空、顶面和射线再按接触点取局部截面。
  function inclinedBox(list,i,center,w,h,d,yaw,pitch,roll){
    const {x,y,z}=center;
    const rx=w*.5,ry=h*.5,rz=d*.5;
    if(!pitch&&!roll)return updateBox(list,i,x,z,w,d,yaw,y-ry,y+ry);
    const sp=Math.sin(pitch),cp=Math.cos(pitch),sr=Math.sin(roll),cr=Math.cos(roll);
    const rise=rx*abs(sr)+ry*abs(cr);
    const halfY=rz*abs(sp)+rise*abs(cp);
    const b=updateBox(list,i,x,z,2*(rx*abs(cr)+ry*abs(sr)),2*(rz*abs(cp)+rise*abs(sp)),yaw,y-halfY,y+halfY);
    b.inclined=true;b.cy=y;b.rx=rx;b.ry=ry;b.rz=rz;
    b.sp=sp;b.cp=cp;b.sr=sr;b.cr=cr;
    return b;
  }
  // 竖线可能先碰到端面或侧板。用三轴射线求真实截面，车厢接近横躺时也适用。
  // 探针圆周擦边、中心在外时保留外包高度，交给水平接触处理。
  function faceHeight(b,x,z,bottom){
    const start=bottom?b.low:b.high;
    if(!b.inclined)return start;
    const dy=bottom?b.high-b.low:b.low-b.high;
    const t=ray(b,x,start,z,0,dy,0,0);
    return t===Infinity?start:start+t*dy;
  }
  const underside=(b,x,z)=>faceHeight(b,x,z,true);
  const upperSide=(b,x,z)=>b.section?
    b.midY+b.rise*clamp((x-b.x)*b.s+(z-b.z)*b.c,-b.hd,b.hd):faceHeight(b,x,z,false);
  // 各行是局部轴在世界空间的方向及半长，车厢挡雨与堆叠碰撞共用。
  function boxAxes(b){
    const {s,c}=b;
    if(!b.inclined)return [[c,0,-s,b.hw],[0,1,0,(b.high-b.low)*.5],[s,0,c,b.hd]];
    const {sp,cp,sr,cr}=b;
    return [[c*cr-s*sp*sr,cp*sr,-s*cr-c*sp*sr,b.rx],
      [-c*sr-s*sp*cr,cp*cr,s*sr-c*sp*cr,b.ry],[s*cp,sp,c*cp,b.rz]];
  }
  // 两个倾斜盒沿竖直方向相对移动。每个分离轴给出一个允许相交的位移区间，
  // 取交集的上端即为上盒刚好抵住下盒的升程。投影错开时没有承托。
  function verticalLift(upper,lower,best=-Infinity){
    if(footprintDepth(upper.x,upper.z,upper.hd,upper.hw,upper.s,upper.c,lower)<0)return -Infinity;
    if(upper.faces&&lower.faces)return ContactFacets.lift(upper,lower,best);
    const a=boxAxes(upper),b=boxAxes(lower);
    const dx=upper.x-lower.x,dy=(upper.high+upper.low-lower.high-lower.low)*.5,dz=upper.z-lower.z;
    let lo=-Infinity,hi=Infinity;
    function axis(x,y,z){
      const d=dx*x+dy*y+dz*z;
      let r=0;
      for(const [u,v,w,h] of a)r+=h*abs(u*x+v*y+w*z);
      for(const [u,v,w,h] of b)r+=h*abs(u*x+v*y+w*z);
      if(abs(y)<1e-9)return abs(d)<=r+1e-10;
      const mid=-d/y,span=r/abs(y);
      lo=max(lo,mid-span);hi=min(hi,mid+span);
      return lo<=hi;
    }
    for(const v of a)if(!axis(...v))return -Infinity;
    for(const v of b)if(!axis(...v))return -Infinity;
    for(const [x,y,z] of a)for(const [u,v,w] of b)
      if(!axis(y*w-z*v,z*u-x*w,x*v-y*u))return -Infinity;
    return hi;
  }
  // 从最靠近的上下截面开始。剩下的高度上界已低于当前接触点时，不用再投影网格。
  function stackLift(top,base){
    top.sort((a,b)=>a.low-b.low);
    base.sort((a,b)=>b.high-a.high);
    let best=-Infinity;
    for(const a of top){
      if(base[0].high-a.low<=best)break;
      for(const b of base){
        if(b.high-a.low<=best)break;
        best=max(best,verticalLift(a,b,best));
      }
    }
    return best;
  }
  // 分离轴投影。正数是最小穿入量，负数是分离距离，单位由传入的坐标决定。
  function axisDepth(dx,dz,l,w,fx,fz,ol,ow,ox,oz){
    const c=abs(fx*ox+fz*oz),s=abs(fx*oz-fz*ox);
    return min(l+c*ol+s*ow-abs(dx*fx+dz*fz),
      w+s*ol+c*ow-abs(dx*fz-dz*fx),
      ol+c*l+s*w-abs(dx*ox+dz*oz),
      ow+s*l+c*w-abs(dx*oz-dz*ox));
  }
  function boxDepth(ax,az,aLen,aWid,aYaw,bx,bz,bLen,bWid,bYaw){
    return axisDepth(bx-ax,bz-az,aLen*.5,aWid*.5,Math.sin(aYaw),Math.cos(aYaw),
      bLen*.5,bWid*.5,Math.sin(bYaw),Math.cos(bYaw));
  }
  function overlap(ax,az,aLen,aWid,aYaw,bx,bz,bLen,bWid,bYaw){
    return boxDepth(ax,az,aLen,aWid,aYaw,bx,bz,bLen,bWid,bYaw)>0;
  }
  function footprintDepth(x,z,hl,hw,s,c,b){
    const dx=b.x-x,dz=b.z-z;
    if(!b.disc)return axisDepth(dx,dz,hl,hw,s,c,b.hd,b.hw,b.s,b.c);
    const u=abs(dx*c-dz*s)-hw,v=abs(dx*s+dz*c)-hl;
    return b.hw-(u>0&&v>0?Math.hypot(u,v):max(u,v));
  }
  // 站内、路侧和室内的整组占地检查。窄墙或立柱即使落在格心之间也要挡住生成。
  function occupied(boxes,x0,z0,x1,z1,low,high){
    const x=(x0+x1)*.5,z=(z0+z1)*.5;
    for(const b of boxes){
      if(b.owner?.broken||b.owner?.cameraOnly)continue;
      const a=b.grade?(max(b.x0,x0)-b.x)*b.grade:0;
      const e=b.grade?(min(b.x1,x1)-b.x)*b.grade:0;
      if(b.low+min(a,e)>=high||b.high+max(a,e)<=low)continue;
      if(footprintDepth(x,z,(z1-z0)*.5,(x1-x0)*.5,0,1,b)>0)return true;
    }
    return false;
  }
  // 四个相交圆覆盖鼻、颈、腹和胯。各空间只负责取样高度与具体碰撞。
  function probeBody(mouse,x,z,dx,dz,probe,context,low,high,mantle=0){
    probe(x+dx*mouse.head,z+dz*mouse.head,mouse.snout,context,low,high,mantle,mouse);
    probe(x+dx*mouse.neck,z+dz*mouse.neck,mouse.shoulder,context,low,high,mantle,mouse);
    probe(x,z,mouse.waist,context,low,high,mantle,mouse);
    probe(x-dx*mouse.hip,z-dz*mouse.hip,mouse.rump,context,low,high,mantle,mouse);
  }
  return {shape,extents,wedge,distanceSq,contact,ray,cameraRay,updateBox,inclinedBox,underside,upperSide,boxAxes,verticalLift,stackLift,boxDepth,footprintDepth,overlap,occupied,probeBody,skin:.0025};
})();
