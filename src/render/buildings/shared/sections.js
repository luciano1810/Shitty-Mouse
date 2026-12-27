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
    const pad=b.newBay?4:b.airport?1.65:.67;
    const cut=extent({
      x0:region.x0-(region.x0===b.x0?pad:0),z0:region.z0-(region.z0===b.y0?pad:0),
      x1:region.x1+(region.x1===b.x1+1?pad:0),z1:region.z1+(region.z1===b.y1+1?pad:0)
    },low,high);
    cut.region=region;
    cuts.push(cut);
    return cut;
  }
  // 直接拼合在常驻外景中的楼板也要扣除洞口。按受损层重建，重叠的爆破不会重复占用槽位。
  function floorCuts(group,floor,ignoreBays,thickness=.39,above=.094){
    const cuts=floor.viewCuts??=[];
    BuildingCuts.release(cuts);
    for(const r of floor.sections){
      if(r.suspended&&!(ignoreBays&&r.bay))cuts.push(extent(r,floor.base-thickness,floor.base+above,.004));
    }
    if(cuts.length)group?.traverse(mesh=>{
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
    const gallery=group.userData.gallery;
    const pitch=plan.marina?plan.storey:FloorPlans.FLOOR_H;
    if(!lost||!gallery&&!lost.removed&&!upper?.removed)return;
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
      const top=gallery&&r.bay?high+pitch+.015:high+.06;
      cuts.push(extent(r,ceiling,top,.004));
      openings.push([r.x0,r.z0,r.x1,r.z1]);
    }
    group.traverse(mesh=>{
      for(const cut of cuts)BuildingCuts.aperture(mesh,cut);
    });
    // 中庭从任意层都能看到其他层的铺装和板底。只给对应层和共用收边添加额外裁切。
    if(gallery){
      const trim=gallery.group.getObjectByName(plan.marina?'ci3:marina-sails':'ci3:atrium-trim');
      // The current gallery floor is deliberately absent from the sparse
      // adjacent-storey batches, including the top floor of the ferry hall.
      for(let i=0;i<plan.atrium.levels;i++){
        const adjacent=i===level||i===level+1;
        const floor=BuildingDamage.floor(buildingId,i);
        if(!floor?.removed)continue;
        // 角柱位于挑空内沿，楼板受损格不含挑空本身。失去整跨时同步撤掉这段柱和护栏。
        for(const bay of floor.bays){
          const roof=i+1===plan.atrium.levels;
          const cut=extent(bay,floor.base-.42,floor.base+pitch+(roof?.32:.015),.006);
          cuts.push(cut);
          trim?.traverse(m=>BuildingCuts.aperture(m,cut));
          // 远看时天窗外的顶板单独合批，没有对应的商铺层。站在顶层时由本层天花承接。
          if(roof)gallery.slabs[i+1]?.traverse(m=>BuildingCuts.aperture(m,cut));
        }
        for(const r of floor.sections){
          const low=r.suspended?floor.base-.39:floor.base+.035;
          const top=r.bay?floor.base+pitch+.015:floor.base+.094;
          if(!adjacent){
            const cut=extent(r,low,top,.004);
            cuts.push(cut);
            for(const part of [gallery.slabs[i],gallery.levels[i]])
              part?.traverse(m=>BuildingCuts.aperture(m,cut));
          }
          // 环廊收边跨过板边，两侧各有半个型材宽。整段卸下，避免留下薄片。
          const a=plan.atrium,x=plan.x0+a.x,z=plan.y0+a.y;
          if(r.bay||!i||r.x0>x+a.w+1||r.x1<x-1||r.z0>z+a.h+1||r.z1<z-1)continue;
          const edge=extent(r,floor.base-.42,floor.base+1.01,.13);
          cuts.push(edge);
          trim?.traverse(m=>BuildingCuts.aperture(m,edge));
          if(plan.marina)gallery.levels[i]?.traverse(m=>BuildingCuts.aperture(m,edge));
        }
      }
    }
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
