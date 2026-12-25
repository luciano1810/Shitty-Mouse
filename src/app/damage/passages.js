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
      const slab=floor?BuildingDamage.floor(OldTownBuildings.home.id,1):null;
      refreshFree(floor,rects,slab);
    }
    changes.clear();next=G.t+1.25;
  }
  // 道路逐个登记桥脚，铁路和站厅登记承重柱中心。只撤回本次打开的格子。
  function releasePiers(feet,radius=0){
    const saved=[],grid=MAP.ground.grid;
    const margin=Math.floor(radius);
    for(const p of feet){
      const gx=Math.floor(p.x),gz=Math.floor(p.z);
      for(let z=gz-margin;z<=gz+margin;z++){
        const row=grid[z];
        for(let x=gx-margin;x<=gx+margin;x++){
          if(row?.[x]!=='V'||radius&&Math.hypot(x+.5-p.x,z+.5-p.z)>=radius)continue;
          saved.push([row,x]);row[x]='c';
          dirtyFloor(0,x,z);
        }
      }
    }
    return ()=>{
      for(const [row,x] of saved)if(row[x]==='c')row[x]='V';
    };
  }
  return {dirtyFloor,releasePiers,update,reset(){changes.clear();next=0;}};
})();
