// 保留既有物件引用。街道和房间由世界管理切换，载具使用各自的食物列表。
const SOURCES=[];
const ItemStore=(()=>{
  const bins=new Map(),cellSize=16*TILE;
  const registeredSources=new Set(),searches=new Set();
  function registered(s){return registeredSources.has(s);}
  function resetSources(){
    registeredSources.clear();searches.clear();
    SOURCES.length=0;bins.clear();
  }
  function sourceCell(s){
    return (Math.floor(s.x/cellSize)+2048)*4096+Math.floor(s.y/cellSize)+2048;
  }
  function addSource(s){
    SOURCES.push(s);registeredSources.add(s);
    if(s.buildingId)return;
    const key=sourceCell(s);
    let list=bins.get(key);
    if(!list)bins.set(key,list=[]);
    list.push(s);
  }
  function removeSource(s){
    const i=SOURCES.indexOf(s);
    if(i<0)return;
    SOURCES.splice(i,1);registeredSources.delete(s);searches.delete(s);s.searching=0;
    if(s.buildingId)return;
    const key=sourceCell(s),list=bins.get(key);
    list.splice(list.indexOf(s),1);
    if(!list.length)bins.delete(key);
  }
  function searchable(s){
    return registered(s)&&s.stock>0&&!s.obj?.broken&&!s.owner?.broken&&!s.owner?.destroyed&&!s.owner?._hidden;
  }
  function detach(o){
    for(let i=SOURCES.length-1;i>=0;i--){
      const s=SOURCES[i];
      if(s.owner===o||s.obj===o||(o.wreckKey&&o.wreckKey===s.wreckKey)){
        s.stock=0;
        removeSource(s);
      }
    }
  }
  // 交互、购物共用同一份街面索引。室内由当前楼层提供自己的短列表。
  function outside(x,y,radius,visit){
    const ix=Math.floor(x/cellSize),iy=Math.floor(y/cellSize),r=Math.ceil(radius/cellSize);
    for(let i=ix-r;i<=ix+r;i++){
      const row=(i+2048)*4096;
      for(let j=iy-r;j<=iy+r;j++){
        const list=bins.get(row+j+2048);
        if(!list)continue;
        for(const s of list){
          if(Math.abs(s.x-x)>radius||Math.abs(s.y-y)>radius)continue;
          if(searchable(s))visit(s);
        }
      }
    }
  }
  function nearby(x,y,floor,out){
    outside(x,y,320,s=>{
      if(s.floor===floor)out.push({kind:'source',ref:s,x:s.x,y:s.y,r:34,label:s.label});
    });
  }

  function usable(it){
    return !it.broken&&it.floor===G.floor&&!(it.cd>0)&&
      (it.id!=='remote'||!!Televisions.receiver(it));
  }
  function take(o,items=G.foods,index=items.indexOf(o)){
    if(index<0||items[index]!==o)return false;
    items.splice(index,1);
    return true;
  }
  function dropFood(f,items=G.foods){
    f.born=0;f.pop=0;
    f.seed??=hash(f.x,f.y)*TAU;
    items.push(f);
    return f;
  }
  function gift(type,x,y,floor=G.floor){
    return dropFood({type,x,y,floor});
  }
  function tickFood(f,dt){
    f.born+=dt;f.pop=Math.min(1,f.pop+dt*5);
    return dist(f.x,f.y,rat.x,rat.y)<18;
  }
  function tickItems(dt){
    for(const it of G.items){
      it.cd=Math.max(0,it.cd-dt*(G.evt?.itemRate||1));
      if(it.flash>0)it.flash-=dt*2.2;
      if(it.state&&it.id!=='box'&&it.id!=='box2')it.state=0;
    }
  }
  return {registered,searches,addSource,removeSource,resetSources,searchable,outside,nearby,detach,usable,take,dropFood,gift,tickFood,tickItems};
})();
