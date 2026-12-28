// Keep the original coordinate system in both the model index and the context scene.
module.exports=function survey(city,designs){
  const select=new Set(designs.map(d=>d[0]));
  const sites=designs.map(([id,key,title,view,text,palette])=>{
    const b=city.getBuilding(id);
    const {w,d,name,height,floorCount:floors,floorHeight:step,x0,y0,entrance}=b;
    const x=x0+w/2,z=y0+d/2,dir=entrance.dir;
    const approach=[entrance.x+.5,entrance.y+.5];
    // The relief on the navigation table is sampled from the same island as the parcel.
    const coast=key==='marine'?city.landforms.find(l=>l.id==='sail').points.filter((p,i)=>i%5===0):undefined;
    return {id,key,name,title,text,view,palette,w,d,x,z,dir,approach,coast,chart:SkylinePlan.get(b).site.chart,neighbours:SkylinePlan.get(b).site.neighbours,
      door:'NS'.includes(dir)?approach[0]-x:approach[1]-z,
      district:city.districts.find(q=>q.id===b.district).name,
      street:city.distanceToRoad(...approach).road.name,
      levels:b.floors.map(({label,tenant,program,y})=>({label,tenant,program,y:+y.toFixed(2)})),
      roof:+height.toFixed(2),floors,step};
  });
  const plots=city.allBuildings.filter(b=>!select.has(b.id)).map(b=>[
    b.x0+b.w/2,b.y0+b.d/2,b.w,b.d,b.height,
    b.tvTower?'tv':b.footprint.length>4?b.footprint.map(p=>[p.x,p.z]):null
  ]);
  const green=city.fillers.filter(p=>/garden|park|green|grove|wood/.test(p.kind)&&p.area>=18&&!p.under)
    .map(p=>[p.x0+p.w/2,p.y0+p.h/2,p.w,p.h]);
  // Remove only redundant collinear points. Preserve every ramp transition and bend.
  function path(road,elevated){
    const result=[];
    for(const p of road.points){
      const y=elevated?p.y:0;
      const pt=[p.x,p.z,y];
      const a=result.at(-2),b=result.at(-1);
      if(a){
        const t=Math.hypot(...b.map((v,i)=>v-a[i]))/Math.hypot(...pt.map((v,i)=>v-a[i]));
        if(t>0&&t<1&&pt.every((v,i)=>Math.abs(b[i]-a[i]-t*(v-a[i]))<.0001))result.pop();
      }
      result.push(pt);
    }
    if(road.closed)result.push(result[0]);
    return [road.width||4.15,result];
  }
  const context={plots,green,land:city.landforms.map(l=>l.points),water:city.lagoons.map(l=>l.points),
    streets:city.roads.map(r=>path(r,false)),decks:city.highways.map(r=>path(r,true)),
    rail:city.railways.map(r=>path(r,true))};
  return {sites,context};
};
