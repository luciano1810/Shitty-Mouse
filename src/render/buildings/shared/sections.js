// 内外模型的坐标系不同，裁切体使用对应模型的世界坐标。井道和楼梯间保留自身支撑。
const SectionView=(()=>{
  function extent(region,low,high,pad=0){
    const {x0,z0,x1,z1}=region;
    return BuildingCuts.box((x0+x1)/2,(z0+z1)/2,low,high,x1-x0+pad,z1-z0+pad);
  }
  function building(rec,change){
    const {b,structure}=rec,{level,region}=change;
    const cuts=rec.shellCuts??=[];
    const atGrade=level===(b.streetLevel||0);
    const low=structure.floors[level].base+(atGrade?.052:-.32);
    const high=structure.floors[level+1]?.base??Math.max(b.height||0,low+3.2)+13;
    const column=cuts.find(c=>c.region===region);
    if(column){
      // 同一跨逐层落下只占一对裁切槽，保留动态模型中所有已绑定的网格。
      const center=column.center,extents=column.extents;
      const bottom=Math.min(low,center.y-extents.y),top=Math.max(high,center.y+extents.y);
      center.y=(bottom+top)*.5;
      extents.y=(top-bottom)*.5;
      BuildingCuts.changed(column);
      return column;
    }
    const pad=b.newBay?2.45:b.airport?1.65:.67;
    const cut=extent({
      x0:region.x0-(region.x0===b.x0?pad:0),z0:region.z0-(region.z0===b.y0?pad:0),
      x1:region.x1+(region.x1===b.x1+1?pad:0),z1:region.z1+(region.z1===b.y1+1?pad:0)
    },low,high);
    cut.region=region;
    cuts.push(cut);
    return cut;
  }
  // 直接拼合在常驻外景中的楼板也要扣除洞口。按受损层重建，重叠的爆破不会重复占用槽位。
  function floorCuts(group,floor,ignoreBays){
    const cuts=floor.viewCuts??=[];
    BuildingCuts.release(cuts);
    for(const r of floor.sections){
      if(r.suspended&&!(ignoreBays&&r.bay))cuts.push(extent(r,floor.base-.39,floor.base+.094,.004));
    }
    if(cuts.length)group.traverse(mesh=>{
      for(const cut of cuts)BuildingCuts.aperture(mesh,cut);
    });
  }
  // 从同一组局部中心投影，避免连续进出 T1 时反复旋转引入误差。
  function terminal(cuts,outside){
    for(const cut of cuts){
      const p=cut.center;
      const [x,z]=cut.local??=[p.x,p.z];
      [p.x,p.z]=outside?TerminalFrame.at(x,z):cut.local;
      p.w=6+(outside?TerminalFrame.theta:0);
      BuildingCuts.changed(cut);
    }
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
      const bottom=r.suspended?floorY-.34:floorY+.035;
      cuts.push(extent(r,bottom,r.bay?high+.015:floorY+.094,.004));
    }
    const openings=[];
    const ceiling=Math.min(plan.ceilY-.02,high-.61);
    for(const r of upper?.sections||[]){
      if(!r.suspended)continue;
      cuts.push(extent(r,ceiling,high+.06,.004));
      openings.push([r.x0,r.z0,r.x1,r.z1]);
    }
    group.traverse(mesh=>{
      for(const cut of cuts)BuildingCuts.aperture(mesh,cut);
    });
    if(openings.length&&plan.slabs?.length){
      plan.intactSlabs??=plan.slabs;
      plan.slabs=trimSlabs3(plan.intactSlabs,openings,s=>s.high>=ceiling);
    }
  }
  function terminalShell(rec,outside){
    if(!rec?.structure)return;
    terminal(rec.shellCuts||[],outside);
    for(const floor of rec.structure.floors)if(floor.viewCuts)terminal(floor.viewCuts,outside);
  }
  return {building,floorCuts,room,terminal,terminalShell};
})();
