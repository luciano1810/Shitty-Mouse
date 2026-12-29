// 网格坐标始终用米。查询结果只供本次遍历使用，连续帧复用桶和相邻桶列表。
function trafficCells(side){
  const bins=new Map(),regions=new Map(),used=[],near=[];
  function cell(key){
    let group=bins.get(key);
    if(!group)bins.set(key,group=[]);
    return group;
  }
  function clear(){
    for(const group of used)group.length=0;
    used.length=0;
  }
  function add(x,z,member){
    const key=Math.floor(x/side)*4096+Math.floor(z/side);
    const group=cell(key);
    if(!group.length)used.push(group);
    group.push(member);
  }
  function around(x,z){
    const k=Math.floor(x/side)*4096+Math.floor(z/side);
    let adjacent=regions.get(k);
    if(!adjacent){
      // 缓存桶本身，不缓存当帧的非空结果。清空后原地重填，邻居的顺序始终一致。
      adjacent=[];
      regions.set(k,adjacent);
      for(let i=-4096;i<=4096;i+=4096)for(let j=-1;j<=1;j++)adjacent.push(cell(k+i+j));
    }
    near.length=0;
    for(let i=0;i<9;i++)if(adjacent[i].length)near.push(adjacent[i]);
    return near;
  }
  return {add,clear,around};
}
