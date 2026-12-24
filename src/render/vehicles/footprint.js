// 取车体和饰件的实际下缘，沿车长、车宽分格，保留各格最低顶点。
// 同一车型只读一次几何，颜色和批次不影响车架支撑。
const chassisFootprint=(()=>{
  const shapes=new WeakMap();
  return function(geo){
    let result=shapes.get(geo.paint);
    if(result)return result;
    const cells=new Map();
    for(const part of [geo.paint,geo.trim]){
      const pos=part.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        const cell=Math.floor((x/geo.wid+.5)*6)+32*Math.floor((z/geo.len+.5)*16);
        const last=cells.get(cell);
        if(!last||last.y>y)cells.set(cell,{x,y,z});
      }
    }
    result=[...cells.values()];
    shapes.set(geo.paint,result);
    return result;
  };
})();
