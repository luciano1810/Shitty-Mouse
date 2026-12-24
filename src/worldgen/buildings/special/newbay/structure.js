// 曲面商场、退台办公和地下车库共用原有边界。两条换乘道和中央扶梯有独立基础。
function newBayStructure(b){
  const entry=newBayEntry(),g=newBayGallery,m=newBayMarketSteps;
  function cell(level,x,z){
    if(level<2){
      if(!newBayRoads.underground(level,x,z))return 0;
      if(!level&&Math.abs(x-m.x)<=m.half&&z>=m.top-m.run-.4&&z<m.top+.6)return 2;
      if(level&&!newBayRoads.underground(0,x,z))return 3;
    }else if(level>=5){
      if(!newBayFrame.office(level,x,z))return 0;
      if(level===6&&Math.abs(x-newBayTree.x)<5.5&&z<226.8)return 2;
    }else{
      const dx=Math.abs(x-newBayTree.x),dz=z-newBayTree.z;
      if(!newBayShell.inside(x,z))return 0;
      if(level>2&&newBayAtrium.contains(x,z))return 0;
      if(level===2&&Math.hypot(dx,dz)<newBayTree.seat)return 2;
      if(Math.abs(dx-g.offset)<g.half+.12&&z>=g.toe-.5&&z<=g.top+.5)return 2;
      if(Math.abs(x-entry.x)<entry.w/2+.1&&Math.abs(z-entry.z)<entry.d/2+.1)return 2;
      if(level===2&&!newBayRoads.underground(1,x,z))return 3;
    }
    if(Math.abs(x-629.15)<1.45&&Math.abs(z-216.5)<1.45)return 2;
    return 1;
  }
  const floors=b.floors.map((_,level)=>{
    const plan=FloorPlans.generate(b,level);
    return floorLayout(plan,(i,j)=>cell(level,plan.x0+i+.5,plan.y0+j+.5));
  });
  const bays=new Map();
  // 西、东两翼分别止于环廊扶梯的外沿。上方两层只坐落于南翼，地下挡土墙单独承重。
  for(const side of ['w','e'])for(const end of ['n','s']){
    const edge=g.offset+g.half;
    const region={bay:true,
      x0:side==='w'?b.x0:Math.ceil(newBayTree.x+edge),
      x1:side==='e'?b.x1+1:Math.floor(newBayTree.x-edge),
      z0:end==='n'?b.y0:newBayTree.z,z1:end==='s'?b.y1+1:newBayTree.z};
    bays.set(side+end,{region:()=>region,linked:i=>i>b.streetLevel&&(i<5||end==='s')});
  }
  return {floors,bays};
}
