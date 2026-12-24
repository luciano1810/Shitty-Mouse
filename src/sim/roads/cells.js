// 网格坐标始终用米。查询结果只供本次遍历使用，连续帧复用桶和相邻桶列表。
function trafficCells(side){
  const bins=new Map(),used=[],near=[];
  function clear(){
    for(const group of used)group.length=0;
    used.length=0;
  }
  function add(x,z,member){
    const key=Math.floor(x/side)*4096+Math.floor(z/side);
    let group=bins.get(key);
    if(!group)bins.set(key,group=[]);
    if(!group.length)used.push(group);
    group.push(member);
  }
  function around(x,z){
    const k=Math.floor(x/side)*4096+Math.floor(z/side);
    near.length=0;
    for(let i=-4096;i<=4096;i+=4096)for(let j=-1;j<=1;j++){
      const group=bins.get(k+i+j);
      if(group?.length)near.push(group);
    }
    return near;
  }
  return {add,clear,around};
}
