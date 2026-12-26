// 米制局部包围盒。角色的站位随道具一起旋转，整组通过才占用地点。
const SpawnArea=(()=>{
  function footprint(model,people=[]){
    const b={...model,model};
    for(const p of people){
      const x=p.dx||0,z=p.dz||0;
      b.left=Math.min(b.left,x-.27);b.right=Math.max(b.right,x+.27);
      b.back=Math.min(b.back,z-.27);b.front=Math.max(b.front,z+.27);
      b.top=Math.max(b.top,1.9);
    }
    return b;
  }

  function bounds(b,x,z,yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const cx=(b.left+b.right)/2,cz=(b.front+b.back)/2;
    const wx=x+cx*c+cz*s,wz=z+cz*c-cx*s;
    const w=(b.right-b.left)/2,d=(b.front-b.back)/2;
    const rx=Math.abs(c)*w+Math.abs(s)*d+.17,rz=Math.abs(s)*w+Math.abs(c)*d+.17;
    return {x0:wx-rx,x1:wx+rx,z0:wz-rz,z1:wz+rz,top:b.top};
  }

  function distanceSq({x0,x1,z0,z1},x,z){
    const dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1);
    return dx*dx+dz*dz;
  }

  function free(box,viewer,margin,base,query){
    const {x0,x1,z0,z1}=box;
    if(distanceSq(box,viewer.x,viewer.z)<margin*margin||query.visible(box,base))return false;
    // 逐格核对占地，斜向道路再检查实际覆盖范围，不能只检查中心点。
    for(let z=Math.floor(z0);z<=z1;z++)for(let x=Math.floor(x0);x<=x1;x++){
      if(!query.cell(x,z))return false;
      const left=Math.max(x,x0),right=Math.min(x+1,x1);
      const back=Math.max(z,z0),front=Math.min(z+1,z1);
      if(!query.open((left+right)/2,(back+front)/2,base,Math.hypot(right-left,front-back)*.5))return false;
    }
    return true;
  }

  return {footprint,bounds,distanceSq,free};
})();
