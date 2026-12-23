// 从楼层模板提取结构，0 为挑空或井道，1 为楼板，2 为保留的交通核心和设备基础。
function floorLayout(plan,shape){
  const {w,h:d,x0,y0:z0,level}=plan;
  const slab=new Uint8Array(w*d);
  const a=plan.atrium;
  const cores=[plan.stairs,plan.arrivalStairs,plan.elevator].filter(Boolean);
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    const i=z*w+x;
    if(level&&a&&x>=a.x&&z>=a.y&&x<a.x+a.w&&z<a.y+a.h)continue;
    slab[i]=shape?shape(x,z):1;
    if(!slab[i])continue;
    for(const c of cores){
      if(x<c.gx||z<c.gy||x>=c.gx+c.w||z>=c.gy+c.h)continue;
      slab[i]=level?0:2;
      break;
    }
  }
  return {x0,z0,w,d,slab,level,base:plan.floorY,suspended:level>0};
}

function cornerBays(b){
  const xMid=b.x0+Math.floor(b.w/2),zMid=b.y0+Math.floor(b.d/2);
  const bays=new Map();
  for(const side of ['n','s'])for(const face of ['w','e']){
    const region={bay:true,x0:face==='w'?b.x0:xMid,x1:face==='w'?xMid:b.x1+1,
      z0:side==='n'?b.y0:zMid,z1:side==='n'?zMid:b.y1+1};
    bays.set(side+face,{region:()=>region,linked:()=>true});
  }
  return bays;
}
function buildingFrame(b){
  const floors=b.floors.map((_,i)=>floorLayout(FloorPlans.generate(b,i)));
  return {floors,bays:cornerBays(b)};
}
