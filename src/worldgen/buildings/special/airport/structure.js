// T1 以航站楼自身坐标划分。出发层的寻路图还延伸到机舱，廊桥、舷梯和飞机自有支撑。
function terminalStructure(b){
  const {x0,y0:z0}=b;
  const floors=b.floors.map((_,l)=>floorLayout(FloorPlans.generate(b,l),
    (i,j)=>j<TIDE_T1.hall?1:0));
  // 三排大厅柱所在的纵深为 4、20、38 米。南翼避开廊桥铰座与行李传送口。
  const bays=wingBays({x0,z0,x1:b.x1+1,z1:z0+TIDE_T1.hall},{
    n:{w:x0+18,e:x0+53,z:z0+12},s:{w:x0+10,e:x0+62,z:z0+29}
  });
  return {floors,bays};
}
