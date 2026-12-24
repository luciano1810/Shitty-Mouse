// 米制空间。形状与射线只读数值，contact 将最深的接触写入调用者提供的 hit。
const ContactMath=(()=>{
  const min=Math.min,max=Math.max,abs=Math.abs,clamp=(t,a,b)=>min(b,max(a,t));
  // 旋转沿 Three.js 的正 Y 轴。宽、深、中心均是建模阶段的值，不取投影后的外包矩形。
  function shape(owner,x,z,w,d,low,high,yaw,disc){
    const c=Math.cos(yaw||0),s=Math.sin(yaw||0),hw=w*.5,hd=d*.5;
    const dx=disc?hw:abs(c)*hw+abs(s)*hd,dz=disc?hw:abs(s)*hw+abs(c)*hd;
    return {x,z,hw,hd,c,s,low,high,disc,owner,x0:x-dx,x1:x+dx,z0:z-dz,z1:z+dz,seen:0};
  }

  function distanceSq(b,x,z){
    const dx=x-b.x,dz=z-b.z;
    if(b.disc){const d=max(0,Math.sqrt(dx*dx+dz*dz)-b.hw);return d*d;}
    const a=max(0,abs(dx*b.c-dz*b.s)-b.hw),v=max(0,abs(dx*b.s+dz*b.c)-b.hd);
    return a*a+v*v;
  }
  function contact(hit,b,x,z,r){
    const dx=x-b.x,dz=z-b.z;
    let u=dx*b.c-dz*b.s,v=dx*b.s+dz*b.c,depth;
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
    return hi>0?lo:Infinity;
  }

  function updateBox(list,i,x,z,w,d,yaw,low,high){
    const b=list[i]||(list[i]={});
    b.x=x;b.z=z;b.hw=w*.5;b.hd=d*.5;b.low=low;b.high=high;
    b.c=Math.cos(yaw);b.s=Math.sin(yaw);b.inclined=false;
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
  const upperSide=(b,x,z)=>faceHeight(b,x,z,false);
  function overlap(ax,az,aLen,aWid,aYaw,bx,bz,bLen,bWid,bYaw){
    const dx=bx-ax,dz=bz-az;
    const fx=Math.sin(aYaw),fz=Math.cos(aYaw),ox=Math.sin(bYaw),oz=Math.cos(bYaw);
    const c=Math.abs(fx*ox+fz*oz),s=Math.abs(fx*oz-fz*ox);
    const l=aLen*.5,w=aWid*.5,ol=bLen*.5,ow=bWid*.5;
    return l+c*ol+s*ow-Math.abs(dx*fx+dz*fz)>0 &&
           w+s*ol+c*ow-Math.abs(dx*fz-dz*fx)>0 &&
           ol+c*l+s*w-Math.abs(dx*ox+dz*oz)>0 &&
           ow+s*l+c*w-Math.abs(dx*oz-dz*ox)>0;
  }
  // 四个相交圆覆盖鼻、颈、腹和胯。各空间只负责取样高度与具体碰撞。
  function probeBody(mouse,x,z,dx,dz,probe,context,low,high,mantle=0){
    probe(x+dx*mouse.head,z+dz*mouse.head,mouse.snout,context,low,high,mantle,mouse);
    probe(x+dx*mouse.neck,z+dz*mouse.neck,mouse.shoulder,context,low,high,mantle,mouse);
    probe(x,z,mouse.waist,context,low,high,mantle,mouse);
    probe(x-dx*mouse.hip,z-dz*mouse.hip,mouse.rump,context,low,high,mantle,mouse);
  }
  return {shape,distanceSq,contact,ray,updateBox,inclinedBox,underside,upperSide,overlap,probeBody,skin:.0025};
})();
