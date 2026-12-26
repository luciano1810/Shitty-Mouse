// 在每个小格保留朝下和斜向的支撑点。最低顶点随车架侧倾或接触斜坡而变化。
// 同一车型只读一次几何，颜色和批次不影响车架支撑。
const chassisFootprint=(()=>{
  const shapes=new WeakMap();
  // 按车宽和车长裁剪三角形。窄护栏只支撑边缘，跨过多格的底板也不会漏掉。
  function slices(poly,axis,step,visit){
    const coords=poly.map(v=>v[axis]);
    const last=Math.floor(Math.max(...coords)/step);
    for(let i=Math.floor(Math.min(...coords)/step);i<last;i++){
      const cut=(i+1)*step,left=[],right=[];
      let a=poly.at(-1);
      for(const b of poly){
        if((a[axis]<cut&&b[axis]>cut)||(a[axis]>cut&&b[axis]<cut)){
          const t=(cut-a[axis])/(b[axis]-a[axis]);
          const q={x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)};
          q[axis]=cut;
          left.push(q);right.push(q);
        }
        if(b[axis]<=cut)left.push(b);
        if(b[axis]>=cut)right.push(b);
        a=b;
      }
      visit(i,left);
      poly=right;
    }
    visit(last,poly);
  }
  function sections(geo){
    const cells=new Map();
    for(const g of [geo.paint,geo.trim]){
      const v=g.attributes.position,index=g.index?.array;
      for(let i=0;i<(index?.length??v.count);i+=3){
        const face=[0,1,2].map(j=>{
          const k=index?index[i+j]:i+j;
          return {x:v.getX(k),y:v.getY(k),z:v.getZ(k)};
        });
        slices(face,'z',geo.len/24,(row,strip)=>slices(strip,'x',geo.wid/10,(col,poly)=>{
          const key=row*256+col;
          let b=cells.get(key);
          if(!b)cells.set(key,b={faces:[],left:Infinity,right:-Infinity,low:Infinity,high:-Infinity,start:Infinity,end:-Infinity});
          if(poly.length>=3)b.faces.push(poly);
          for(const {x,y,z} of poly){
            b.left=Math.min(b.left,x);b.right=Math.max(b.right,x);
            b.low=Math.min(b.low,y);b.high=Math.max(b.high,y);
            b.start=Math.min(b.start,z);b.end=Math.max(b.end,z);
          }
        }));
      }
    }
    // 合并连续等高的平面，保留车架底面、轮缘与驾驶室的落差。
    function merge(parts,start,end,left,right){
      const out=[];
      parts.sort((a,b)=>a[left]-b[left]||a[right]-b[right]||a[start]-b[start]);
      for(const b of parts){
        const prev=out.at(-1);
        if(prev&&prev[end]===b[start]&&prev[left]===b[left]&&prev[right]===b[right]&&
           Math.abs(prev.low-b.low)<.025&&Math.abs(prev.high-b.high)<.025){
          for(const face of b.faces)prev.faces.push(face);
          prev.low=Math.min(prev.low,b.low);prev.high=Math.max(prev.high,b.high);prev[end]=b[end];
        }else out.push(b);
      }
      return out;
    }
    const parts=[...cells.values()].filter(b=>b.left<b.right&&b.start<b.end);
    return merge(merge(parts,'left','right','start','end'),'start','end','left','right');
  }
  return function(geo,wreck=false){
    let result=shapes.get(geo.paint);
    if(result){
      if(wreck&&!result.sections)result.sections=sections(geo);
      return result;
    }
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
    if(wreck)result.sections=sections(geo);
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
