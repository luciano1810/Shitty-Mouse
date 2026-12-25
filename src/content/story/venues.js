// 剧情布景和未加载楼层的目标检查使用同一个落点。都会广场优先选中庭之外的宽廊。
const StoryVenue=(()=>{
  function position(plan,site){
    const {x0,y0,w,h,elevator,atrium:a}=plan;
    if(site.cbd&&a){
      const x=x0+a.x+a.w*.5,south=h-a.y-a.h;
      if(a.y>=6)return {x,z:y0+Math.min(a.y-3,Math.max(4.5,a.y*.6))};
      if(south>=6)return {x,z:y0+a.y+a.h+Math.max(3.2,south*.42)};
    }
    const u=site.cbd ? .36 : .38,v=site.cbd ? .38 : .40;
    const x=x0+w*(elevator?.x>x0+w*.5?u:1-u);
    const z=y0+h*(elevator?.y>y0+h*.5?v:1-v);
    return site.copier?{x,z,subX:x-2.4,subZ:z+1.8}:{x,z};
  }
  function auditorium(plan){
    const index=plan.objs.findIndex(o=>o.kind==='cinemaScreen');
    const scr=plan.objs[index];
    const screenW=scr?Math.max(5,(scr.w||10)-.14):9.86;
    const screenX=scr?scr.x+scr.w*.5:plan.x0+plan.w*.5;
    const screenZ=scr?scr.y+.5:plan.y0+plan.h-2.5;
    const screenKey=scr&&AssetDamage.fixtureKey(plan,scr,index);
    const movieW=Math.min(5.28,Math.max(4.2,screenW-.6));
    return {id:plan.buildingId,level:plan.level,screenKey,screenX,screenZ,screenW,movieW,movieH:movieW/2.4,
      projX:screenX,projZ:Math.max(plan.y0+12.2,screenZ-8)};
  }
  return {position,auditorium};
})();
