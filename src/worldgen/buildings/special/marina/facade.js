// 幕墙保留真实曲面切线、门框断点和每层的面板号。
const MarinaFacade = (() => {
  'use strict';
  const m=TIDE_MARINA_FORM;
  function edges(level,each){
    const contour=m.contour(level);
    for(let i=0;i<contour.length;i++){
      const [ax,az]=contour[i],[bx,bz]=contour[(i+1)%contour.length];
      const len=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/len,dz=(bz-az)/len;
      const yaw=Math.atan2(-dz,dx),nx=dz,nz=-dx;
      each({ax,az,bx,bz,len,dx,dz,nx,nz,yaw});
    }
  }
  // Divide the straight portions at the exact sides of the entrance jambs.
  function spans(level,each){
    let n=0;
    edges(level,e=>{
      const {ax,az,dx,dz,nx,nz,yaw,len}=e;
      const cuts=[0,len];
      for(const g of m.gates){
        if(g.level!==level)continue;
        const u=g.x-ax,v=g.z-az,t=u*dx+v*dz;
        if(Math.abs(u*nx+v*nz)<.001&&t>0&&t<len)cuts.push(t-g.width/2,t+g.width/2);
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i+=2){
        const length=cuts[i]-cuts[i-1],count=Math.max(1,Math.round(length/(level<3?1.8:1.54)));
        for(let j=0;j<count;j++){
          const width=length/count,t=cuts[i-1]+width*(j+.5);
          each({x:ax+t*dx,z:az+t*dz,nx,nz,dx,dz,width,yaw,level,n:n++});
        }
      }
    });
  }
  function panelDistance(h,x,z){
    const u=x-h.cx,v=z-h.cz;
    return Math.hypot(u*h.nx+v*h.nz,Math.max(0,Math.abs(u*h.dx+v*h.dz)-h.w/2));
  }

  return {edges, spans, panelDistance, glassY:1.547, glassH:3.033};
})();
