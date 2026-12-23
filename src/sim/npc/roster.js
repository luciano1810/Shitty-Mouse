// 列表随当前空间或班次持有，不建立全城常驻人口副本。跨域移交保留对象本身。
const NpcRoster=(()=>{
  function remove(list,n){
    const index=list.indexOf(n);
    if(index<0)return false;
    list.splice(index,1);
    return true;
  }
  function join(list,n){
    if(!list.includes(n))list.push(n);
  }
  function nearby(x,y,radius,local,...groups){
    const result=[];
    for(const group of groups)for(const actor of group){
      if(local(actor)&&Math.hypot(x-actor.x,y-actor.y)<=radius)result.push(actor);
    }
    return result;
  }
  function able(n){
    return !n.burning&&!n.onFire&&n.state!=='slip'&&n.state!=='downed'&&n.state!=='poopBuried';
  }
  function canBoard(n){
    return !n.dead&&!n.launched&&!n.railFall&&able(n)&&n.state!=='poopFaint'&&n.state!=='burn';
  }
  return {join,remove,nearby,able,canBoard};
})();
