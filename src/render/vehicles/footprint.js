// 在每个小格保留朝下和斜向的支撑点。最低顶点随车架侧倾或接触斜坡而变化。
// 同一车型只读一次几何，颜色和批次不影响车架支撑。
const chassisFootprint=(()=>{
  const shapes=new WeakMap();
  return function(geo){
    let result=shapes.get(geo.paint);
    if(result)return result;
    const cells=new Map();
    let roof=-Infinity;
    const normals=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    for(const part of [geo.paint,geo.trim]){
      const pos=part.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        roof=Math.max(roof,y);
        const cell=Math.floor((x/geo.wid+.5)*6)+32*Math.floor((z/geo.len+.5)*16);
        let supports=cells.get(cell);
        if(!supports)cells.set(cell,supports=[]);
        let point;
        for(let k=0;k<normals.length;k++){
          const [dx,dz]=normals[k],last=supports[k];
          if(!last||(y-last.y)+dx*(x-last.x)+dz*(z-last.z)<-1e-6)
            supports[k]=point??={x,y,z};
        }
      }
    }
    result={points:[...new Set([...cells.values()].flat())],roof};
    shapes.set(geo.paint,result);
    return result;
  };
})();

// 开到坑沿时，前后悬、保险杠或油箱可能先于轮胎承重。仅在车下有断面时取样。
function vehicleFootprint(model,wheels,scale=1){
  const geo={paint:model.paintMesh.geometry,trim:model.trimMesh.geometry,wid:model.wid,len:model.len};
  const points=wheels.slice();
  for(const q of chassisFootprint(geo).points){
    if(q.y>=.6)continue;
    points.push({x:q.x*scale,y:q.y*scale,z:q.z*scale});
  }
  return points;
}
