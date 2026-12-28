// 铺设一次，城市查询、交通与破坏都从实际的道路顶面读取。
const CR3=(()=>{
  const {carriageAt,deckYAt,walkCeiling,beginLocalHeight,streetFaces,streetHeight}=RoadSurface;
  const {NEW_X,NEW_Y,Y_BASE}=RoadDesign;
  const city=CITY3D,barriers=[];
  const stats={
    cityCols:city.COLS,cityRows:city.ROWS,piers:0,lamps:0,signs:0,drains:0,crosswalks:0,
    quayEnds:0,quayLoading:0,quayPickup:0,seamAprons:0,polyGround:0,entrancePaths:0,
    entranceCells:0,stripSkipped:0,avoidedOverlaps:0,triangles:0,minClearance:null
  };
  let scene,plan;
  function build(){
    if(scene)return scene.root;
    RoadSurface.start(newBayRoads.paving);
    plan=roadPlan(city,stats,RoadSurface);
    scene=roadScene(city,plan,stats,barriers,CONTACT3.cityPart,CITYDECK,(h,p)=>RoadDamage.collapsePier(h,p));
    return scene.root;
  }
  function breakBarrier(x,y,z,r,cut){
    let n=0;
    for(const a of barriers){
      if(!a.broken && Math.abs(a.y-y)<1 && Math.hypot(a.x-x,a.z-z)<r){
        cut(a);n++;
      }
    }
    return n;
  }
  function rawPaving(x,z){
    if(!plan||x>=city.COLS||z>=city.ROWS)return null;
    if(plan.inOldCity(x,z)){
      const inset=Math.min(x,z,NEW_X-x,NEW_Y-z);
      if(inset>=1)return null;
      return streetHeight(x,z)??Y_BASE*(1-inset);
    }
    return streetHeight(x,z);
  }
  function pavingYAt(x,z){
    const y=rawPaving(x,z);
    if(!RoadCuts.sites.length)return y;
    if(y!=null&&RoadCuts.gap(x,z,y))return null;
    const h=RoadCuts.height(x,z,y??0);
    return h===(y??0)?y:h;
  }
  return {build,carriageAt,deckYAt,walkCeiling,beginLocalHeight,rawPaving,pavingYAt,
    update:()=>scene.update(),
    cull:(view,camera)=>scene?.cull(view,camera),
    nearLights:(x,z,visit)=>scene?.nearLights(x,z,visit),
    breakBarrier,
    // 老城网格在道路模型生成前就能产生弹坑，此时没有可取样的标线。
    visitTops:visit=>scene?.visitTops(visit),
    overheadBlocked:(...args)=>!!plan&&plan.overheadBlocked(...args),
    pavingReady:()=>streetFaces.size>0,
    stats:()=>({...stats})};
})();
