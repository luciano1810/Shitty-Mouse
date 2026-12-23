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
  // 打滑的角色仍可按角色自身规则恢复。行动、维修和登乘要等滑行结束。
  function incapacitated(n){
    return !!(n.dead||n.launched||n.railFall||n.burning||n.onFire||
      n.state==='downed'||n.state==='burn'||n.state==='poopBuried'||n.state==='poopFaint');
  }
  function mobile(n){
    return !incapacitated(n)&&n.state!=='slip';
  }
  return {join,remove,nearby,incapacitated,mobile};
})();
