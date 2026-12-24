// 北翼站厅、中央客运通道及南端栈桥分别有独立基础。侧厅的承重墙只支承本翼。
function marinaStructure(b){
  const {x0,y0:z0}=b,{inside,isVoid}=TIDE_MARINA_LAYOUT;
  const floors=b.floors.map((_,l)=>floorLayout(FloorPlans.generate(b,l),
    (i,j)=>inside(l,i+.5,j+.5)&&!isVoid(l,i,j)?1:0));
  // 取商铺隔墙和七米主通道外的柱列，含三层裙房、四层露台及内退办公层。
  const bays=wingBays({x0,z0,x1:b.x1+1,z1:b.y1+1},{
    n:{w:x0+21,e:x0+58,z:z0+13},s:{w:x0+21,e:x0+53,z:z0+26}
  });
  return {floors,bays};
}
