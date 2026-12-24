// 碰撞立即生效，通行格只合并同一层本次受损的矩形。null 表示整层重算。
const DamagedPassages=(()=>{
  const changes=new Map();
  let next=0;
  function dirtyFloor(floor,x0,y0,x1=x0,y1=y0){
    if(x0==null){changes.set(floor,null);return;}
    if(!changes.has(floor))changes.set(floor,[]);
    changes.get(floor)?.push([x0,y0,x1,y1]);
  }
  function update(){
    if(!changes.size||G.t<next||G.inBuilding)return;
    for(const [floor,rects] of changes){
      if(rects)expandFree(floor,rects);
      else refreshFree(floor);
    }
    changes.clear();next=G.t+1.25;
  }
  return {dirtyFloor,update,reset(){changes.clear();next=0;}};
})();
