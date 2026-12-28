// The same room catalogue serves the offline viewer, the floor index and the GLB package.
module.exports=function schedule(site,plans){
  const floorPlan=require('./layout.cjs');
  const round=value=>+value.toFixed(2);
  const measure=poly=>Math.abs(poly.reduce((sum,[x,z],i)=>{
    const [a,b]=poly[(i+1)%poly.length];return sum+x*b-z*a;
  },0))*.5;
  return plans.map((plan,index)=>{
    const p=floorPlan(site,index,plan);
    const rooms=p.zones.map(m=>({
      name:m.number?'客房 '+m.number+(m.twin?' 双床':' 大床'):m.name,
      kind:m.type,centre:[round(m.x),round(m.z)],width:round(m.w),depth:round(m.d),rotation:m.a,
      door:Number.isFinite(m.door)?[round(m.x+m.c*m.door-m.s*m.d/2),round(m.z+m.s*m.door+m.c*m.d/2)]:undefined
    }));
    return {level:index+1,elevation:p.floor.y,title:p.name,
      floorArea:round(plan.parts.reduce((sum,part)=>sum+measure(part.loop),0)),rooms,note:p.note};
  });
};
