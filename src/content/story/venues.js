const StoryVenue=(()=>{
  // 同一局的交互、提示和任务可达性共用完成记录。按建筑登记顺序兼容原来的名称匹配。
  function progress(sites){
    const keys=Object.keys(sites),done={};
    function reset(){
      for(const key of keys)done[key]=false;
    }
    function keyOf(b){
      if(!b)return null;
      for(const key of keys){
        const site=sites[key];
        if(b.id===site.id||b.name===site.name)return key;
      }
      return null;
    }
    function count(group=sites,available){
      let n=0;
      for(const key in group)if(done[key]||available?.(group[key]))n++;
      return n;
    }
    reset();
    return {done,reset,keyOf,count};
  }
  // 标记高度相对所在楼层，交互锚点另用世界高度。由 HUD 在投影时加一次楼面标高。
  function roomMarker({level,mainX:x,mainZ:z},site){
    return level===site.targetLevel?
      {x,z,y:1.9,label:'破坏：'+site.short,destroy:true}:{x,z,y:1.6,label:'上二楼'};
  }
  function streetMarker(target,inRail){
    if(!target)return null;
    if(inRail)return {...target,maxDist:9999,destroy:true};
    if(G.inBuilding||G.floor!==0||Math.hypot(target.x-rat.x/TILE,target.z-rat.y/TILE)>165)return null;
    return {...target,maxDist:165,destroy:true};
  }
  function spot(target){
    return target?[target.x,target.z,target.label]:null;
  }
  // 剧情布景和未加载楼层的目标检查使用同一个落点。都会广场优先选中庭之外的宽廊。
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
  const equipmentKey=(id,level,part)=>id+':'+level+':stage:'+part;
  function auditorium(plan){
    const index=plan.objs.findIndex(o=>o.kind==='cinemaScreen');
    const scr=plan.objs[index];
    const screenW=scr?Math.max(5,(scr.w||10)-.14):9.86;
    const screenX=scr?scr.x+scr.w*.5:plan.x0+plan.w*.5;
    const screenZ=scr?scr.y+.5:plan.y0+plan.h-2.5;
    const screenKey=scr&&AssetDamage.fixtureKey(plan,scr,index);
    const movieW=Math.min(5.28,Math.max(4.2,screenW-.6));
    const projectorKey=equipmentKey(plan.buildingId,plan.level,'projector');
    return {id:plan.buildingId,level:plan.level,screenKey,projectorKey,screenX,screenZ,screenW,movieW,movieH:movieW/2.4,
      projX:screenX,projZ:Math.max(plan.y0+12.2,screenZ-8)};
  }
  return {progress,roomMarker,streetMarker,spot,position,equipmentKey,auditorium};
})();
