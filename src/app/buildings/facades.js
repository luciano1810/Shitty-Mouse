// 分块和远近景选择由渲染层负责。这里合并请求，并按本帧的距离淘汰已过期的立面。
function facadeQueue(){
  const pending=new Set();
  let cooldown=0;
  function next(range){
    if(cooldown>0)cooldown--;
    if(!pending.size)return null;
    let closest=null;
    for(const b of pending){
      if(b.ruined||b.replaced||b.lod0Built||!b.chunk.visible||b._dist>range+8){
        pending.delete(b);
      }else if(!closest||b._dist<closest._dist)closest=b;
    }
    if(!closest||cooldown&&closest._dist>=9)return null;
    pending.delete(closest);
    cooldown=2;
    return closest;
  }
  return {request:b=>pending.add(b),next,clear(){pending.clear();cooldown=0;},get size(){return pending.size;}};
}

const CB3=standardExteriors(CITY3D,facadeQueue(),(id,geometry)=>CITYBREACH.sync(id,geometry));
