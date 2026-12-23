// 内外模型的坐标系不同，裁切体使用对应模型的世界坐标。井道和楼梯间保留自身支撑。
const SectionView=(()=>{
  function extent(region,low,high,pad=0){
    const {x0,z0,x1,z1}=region;
    return BuildingCuts.box((x0+x1)/2,(z0+z1)/2,low,high,x1-x0+pad,z1-z0+pad);
  }
  function building(rec,change){
    const {b,structure}=rec,{level,region}=change;
    const cuts=rec.shellCuts??=[];
    const low=structure.floors[level].base-.26;
    const high=structure.floors[level+1]?.base??Math.max(b.height||0,low+3.2)+13;
    const column=cuts.find(c=>c.region===region);
    if(column){
      // 同一跨逐层落下只占一对裁切槽，保留动态模型中所有已绑定的网格。
      const center=column.center,extents=column.extents;
      const bottom=Math.min(low,center.y-extents.y),top=Math.max(high,center.y+extents.y);
      center.y=(bottom+top)*.5;
      extents.y=(top-bottom)*.5;
      return column;
    }
    const cut=extent({
      x0:region.x0-(region.x0===b.x0?.67:0),z0:region.z0-(region.z0===b.y0?.67:0),
      x1:region.x1+(region.x1===b.x1+1?.67:0),z1:region.z1+(region.z1===b.y1+1?.67:0)
    },low,high);
    cut.region=region;
    cuts.push(cut);
    return cut;
  }
  function room(plan,group){
    const {buildingId,level,floorY}=plan;
    const lost=BuildingDamage.floor(buildingId,level);
    const upper=BuildingDamage.floor(buildingId,level+1);
    if(!lost?.removed&&!upper?.removed)return;
    const cuts=plan.sectionCuts??=[];
    BuildingCuts.release(cuts);
    const high=upper?.base??floorY+3.6;
    for(const r of lost.sections){
      const bottom=lost.suspended?floorY-.34:floorY+.035;
      cuts.push(extent(r,bottom,r.bay?high+.015:floorY+.094,.004));
    }
    const openings=[];
    for(const r of upper?.sections||[]){
      cuts.push(extent(r,high-.61,high+.06,.004));
      openings.push([r.x0,r.z0,r.x1,r.z1]);
    }
    group.traverse(mesh=>{
      for(const cut of cuts)BuildingCuts.aperture(mesh,cut);
    });
    if(openings.length&&plan.slabs?.length){
      plan.intactSlabs??=plan.slabs;
      const slabs=[];
      for(const s of plan.intactSlabs){
        if(s.high<high-.61){slabs.push(s);continue;}
        slabPanels3(s.x-s.hw,s.z-s.hd,s.x+s.hw,s.z+s.hd,openings,
          (l,t,r,b)=>slabs.push(slabBox3(l,t,r,b,s.low,s.high)));
      }
      plan.slabs=slabs;
    }
  }
  return {building,room};
})();
